import { STATUSES, statusOf } from "../../constants/orderStatus";
import { Response } from "express";
import { AuthRequest } from "../middleware/authMiddleware";
import { db } from "../db";
import Stripe from "stripe";
import crypto from "crypto";
import { getImageUrl } from "../../lib/utils";
import { priceOrder, cleanShipping, OrderError } from "../services/orderPricing";

let stripeClient: Stripe | null = null;

function getStripe(): Stripe {
  if (!stripeClient) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key || key.trim() === "" || key === "sk_test_fallback") {
      throw new Error("STRIPE_SECRET_KEY environment variable is required to process payments.");
    }
    stripeClient = new Stripe(key, {
      apiVersion: "2023-10-16" as any,
    });
  }
  return stripeClient;
}



export const createPaymentIntent = async (req: AuthRequest, res: Response) => {
  try {
    const { items, promoCode, shippingDetails } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: "No items in the cart." });
    }

    const { finalTotal } = await priceOrder(items, promoCode || null, shippingDetails?.governorate || null);

    if (finalTotal <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    const paymentIntent = await getStripe().paymentIntents.create({
      amount: Math.round(finalTotal * 100), // Convert to cents
      currency: "usd",
      metadata: {
        userId: req.user?.id || "guest",
        promoCode: promoCode || "none",
      },
    });

    res.json({ clientSecret: paymentIntent.client_secret });
  } catch (error: any) {
    if (error instanceof OrderError) return res.status(error.status).json({ message: error.message });
    console.error("Stripe payment intent error:", error);
    res.status(500).json({ message: error.message || "Failed to create payment intent" });
  }
};

export const createOrder = async (req: AuthRequest, res: Response) => {
  try {
    const { items, paymentIntentId } = req.body;
    let couponCode = req.body.couponCode || null;
    const shippingDetails = cleanShipping(req.body.shippingDetails);
    let userId = req.user?.id;

    if (!items || items.length === 0) {
      return res.status(400).json({ message: "No items in the cart." });
    }

    // Recompute order totals server-side
    const serverCalc = await priceOrder(items, couponCode, shippingDetails.governorate);

    // Never charge more than the total the customer saw. The cart takes the new prices and they confirm again.
    const shownTotal = Number(req.body.totalAmount);
    if (Number.isFinite(shownTotal) && serverCalc.finalTotal - shownTotal > 1) {
      throw new OrderError("الأسعار اتغيرت من ساعة ما ضفت المنتجات. راجع الإجمالي الجديد وأكد الطلب تاني.", 409, {
        code: "PRICE_CHANGED",
        prices: serverCalc.prices,
        couponApplied: serverCalc.couponApplied,
      });
    }
    if (!serverCalc.couponApplied) couponCode = null;

    // Verify payment intent with Stripe ONLY if paymentIntentId is provided
    if (paymentIntentId) {
      const paymentIntent = await getStripe().paymentIntents.retrieve(paymentIntentId);
      if (paymentIntent.status !== "succeeded") {
        return res.status(400).json({ message: "Payment not successful." });
      }

      // Check for price/payment discrepancy
      const expectedAmountCents = Math.round(serverCalc.finalTotal * 100);
      const toleranceCents = 10; // 10 cents tolerance
      if (Math.abs(paymentIntent.amount - expectedAmountCents) > toleranceCents) {
        console.error(`❌ Discrepancy! Charged: ${paymentIntent.amount}, Expected: ${expectedAmountCents}`);
        return res.status(400).json({ message: "Payment amount mismatch." });
      }
    }

    // Use a transaction for order creation and inventory update
    const transaction = await db.transaction("write");
    try {
      const calcInTx = serverCalc;

      // Verify or resolve user to strictly prevent FOREIGN KEY constraint violations
      let resolvedUserId = userId;
      if (resolvedUserId) {
        const userCheck = await transaction.execute({
          sql: "SELECT id FROM users WHERE id = ?",
          args: [resolvedUserId],
        });
        if (userCheck.rows.length === 0) {
          // Token user not found in DB by id - check by phone
          const targetPhone = shippingDetails.phone || `user_${String(resolvedUserId).slice(0, 8)}`;
          const phoneCheck = await transaction.execute({
            sql: "SELECT id FROM users WHERE phone = ?",
            args: [targetPhone],
          });
          if (phoneCheck.rows.length > 0) {
            resolvedUserId = phoneCheck.rows[0].id;
          } else {
            // Insert user safely
            try {
              await transaction.execute({
                sql: `INSERT OR IGNORE INTO users (id, phone, password, name, role) VALUES (?, ?, ?, ?, ?)`,
                args: [resolvedUserId, targetPhone, "guest_password", shippingDetails.fullName || "Customer", "customer"],
              });
            } catch (insErr) {
              resolvedUserId = crypto.randomUUID();
              await transaction.execute({
                sql: `INSERT INTO users (id, phone, password, name, role) VALUES (?, ?, ?, ?, ?)`,
                args: [resolvedUserId, `guest_${Date.now()}_${Math.floor(Math.random() * 1000)}`, "guest_password", shippingDetails.fullName || "Customer", "guest"],
              });
            }
          }
        }
      } else {
        // Guest user
        const guestPhone = shippingDetails.phone || `guest_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const guestResult = await transaction.execute({
          sql: "SELECT id FROM users WHERE phone = ?",
          args: [guestPhone],
        });

        if (guestResult.rows.length > 0) {
          resolvedUserId = guestResult.rows[0].id;
        } else {
          resolvedUserId = crypto.randomUUID();
          await transaction.execute({
            sql: `INSERT INTO users (id, phone, password, name, role) VALUES (?, ?, ?, ?, ?)`,
            args: [resolvedUserId, guestPhone, "guest_password", shippingDetails.fullName || "Guest", "guest"],
          });
        }
      }

      const orderId = crypto.randomUUID();
      const barcodeUrl = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${orderId}`;

      try {
        await transaction.execute({
          sql: `INSERT INTO orders (
            id, user_id, full_name, phone, governorate, address, city, postal_code, country, 
            total_amount, discount_amount, promo_code, barcode_url, payment_intent_id,
            status, payment_method
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            orderId, 
            resolvedUserId, 
            shippingDetails.fullName || "Customer", 
            shippingDetails.phone || null, 
            shippingDetails.governorate || null, 
            shippingDetails.address || "", 
            shippingDetails.city || shippingDetails.governorate || "Cairo", 
            shippingDetails.postalCode || null, 
            shippingDetails.country || "Egypt",
            calcInTx.finalTotal, 
            calcInTx.discountAmount, 
            couponCode || null, 
            barcodeUrl, 
            paymentIntentId || null,
            "Processing",
            "COD"
          ],
        });
      } catch (orderInsertErr) {
        console.warn("Retrying order insert with fallback columns...", orderInsertErr);
        await transaction.execute({
          sql: `INSERT INTO orders (
            id, user_id, full_name, phone, governorate, address, city, postal_code, country, 
            total_amount, discount_amount, promo_code, barcode_url, payment_intent_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            orderId, 
            resolvedUserId, 
            shippingDetails.fullName || "Customer", 
            shippingDetails.phone || null, 
            shippingDetails.governorate || null, 
            shippingDetails.address || "", 
            shippingDetails.city || shippingDetails.governorate || "Cairo", 
            shippingDetails.postalCode || null, 
            shippingDetails.country || "Egypt",
            calcInTx.finalTotal, 
            calcInTx.discountAmount, 
            couponCode || null, 
            barcodeUrl, 
            paymentIntentId || null
          ],
        });
      }

      // Fetch product titles and create items for notification
      const orderItemsWithTitles = [];
      for (const item of calcInTx.processedItems) {
        const itemId = crypto.randomUUID();
        const itemQty = Number(item.quantity) || 1;
        const itemPrice = Number(item.price) || 0;
        const itemSize = item.size || "Standard";
        const itemColor = item.color || null;
        const prodId = String(item.product || item.productId || item.id || "custom-product");
        const itemCustomText = typeof item.customText === "object" ? JSON.stringify(item.customText) : (item.customText || null);

        // Ensure product exists in DB before inserting into order_items to satisfy foreign key
        let productData: any = null;
        try {
          const prodCheck = await transaction.execute({
            sql: "SELECT id, title, image_main FROM products WHERE id = ?",
            args: [prodId]
          });
          productData = prodCheck.rows[0];
        } catch (e) {}

        // Only bundles, custom sheets and the gift poster get here: priceOrder already refused unknown products.
        // They need a row for the foreign key, hidden so it never shows up in the store.
        if (!productData) {
          await transaction.execute({
            sql: `INSERT OR IGNORE INTO products (id, title, description, price, image_main, is_hidden) VALUES (?, ?, ?, ?, '', 1)`,
            args: [prodId, item.title, "عنصر داخلي للطلبات", itemPrice],
          });
          productData = { id: prodId, title: item.title, image_main: "" };
        }

        try {
          await transaction.execute({
            sql: `INSERT INTO order_items (id, order_id, product_id, size, color, quantity, price, custom_text) 
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            args: [itemId, orderId, prodId, itemSize, itemColor, itemQty, itemPrice, itemCustomText],
          });
        } catch (itemInsertErr) {
          console.warn("Retrying order_items insert with fallback schema...", itemInsertErr);
          try {
            await transaction.execute({
              sql: `INSERT INTO order_items (id, order_id, product_id, size, quantity, price, custom_text) 
                    VALUES (?, ?, ?, ?, ?, ?, ?)`,
              args: [itemId, orderId, prodId, itemSize, itemQty, itemPrice, itemCustomText],
            });
          } catch (err2) {
            await transaction.execute({
              sql: `INSERT INTO order_items (id, order_id, product_id, size, quantity, price) 
                    VALUES (?, ?, ?, ?, ?, ?)`,
              args: [itemId, orderId, prodId, itemSize, itemQty, itemPrice],
            });
          }
        }

        orderItemsWithTitles.push({
          ...item,
          item_id: itemId,
          product_id: productData?.id || item.product,
          product_title: productData?.title || item.title || "Unknown Product",
          product_image: productData?.image_main || item.image || ""
        });
      }

      // Award points to user (1 point per $1 spent) - only for non-guest users
      if (userId && !userId.toString().includes("guest") && req.user?.id) {
        const pointsEarned = Math.floor(calcInTx.finalTotal);
        try {
          await transaction.execute({
            sql: "UPDATE users SET points = points + ? WHERE id = ?",
            args: [pointsEarned, userId]
          });
        } catch (e) {
          // Ignore if points column doesn't exist
        }
      }

      // Commit transaction first so order is 100% saved
      await transaction.commit();

      // If a coupon was applied, increment its used_count and auto-deactivate if single use
      if (couponCode) {
        try {
          await db.execute({
            sql: `UPDATE coupons 
                  SET used_count = COALESCE(used_count, 0) + 1,
                      is_active = CASE WHEN is_single_use = 1 THEN 0 ELSE is_active END
                  WHERE code = ?`,
            args: [couponCode.toUpperCase()]
          });
        } catch (couponUpdateErr) {
          console.warn("Could not update coupon usage count:", couponUpdateErr);
        }
      }

      // Send Telegram Notification asynchronously in background (never blocks order response)
      (async () => {
        try {
          const { sendTelegramNotification } = await import("../services/telegramService");
          const e = (s: any) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
          
          const siteBaseUrl = process.env.APP_URL || process.env.VITE_API_URL || "https://cutscene.ai.studio";
          
          const itemsList = orderItemsWithTitles.map((i: any, index: number) => {
            const productUrl = `${siteBaseUrl}/product/${i.product_id}`;
            let imgUrl = getImageUrl(i.product_image);
            let previewLink = "";
            let customDetailsText = "";

            if (i.customText) {
              const trimmed = String(i.customText).trim();
              if (trimmed.startsWith("{") || trimmed.includes('"isBundle"') || trimmed.includes('"placements"')) {
                try {
                  const parsed = JSON.parse(trimmed);

                  if (parsed.isBundle && Array.isArray(parsed.items)) {
                    const bundleSubItems = parsed.items.map((sub: any, subIdx: number) => {
                      let subImgLink = "";
                      if (sub.image) {
                        const fullSubImg = getImageUrl(sub.image);
                        subImgLink = `\n     🖼️ <a href="${e(fullSubImg)}">رابط صورة المنتج (${e(sub.title)})</a>`;
                      }
                      let stickerInfo = "";
                      if (sub.customTextData) {
                        try {
                          const stData = JSON.parse(sub.customTextData);
                          if (stData.placements?.length) {
                            const stNames = stData.placements.map((p: any, stIdx: number) => {
                              let pImgLink = "";
                              if (p.imageUrl) {
                                pImgLink = ` <a href="${e(getImageUrl(p.imageUrl))}">[🖼️ صورة]</a>`;
                              }
                              return `\n       • ${stIdx + 1}. ${e(p.title || 'استيكر')}${pImgLink}`;
                            }).join('');
                            stickerInfo = `\n     🏷️ <b>الاستيكرات الموضوعة:</b>${stNames}`;
                          }
                        } catch (e) {}
                      }
                      return `  ▫️ <b>[${subIdx + 1}] ${e(sub.stepTitle || sub.sizeLabel)}:</b> ${e(sub.title)}${subImgLink}${stickerInfo}`;
                    }).join('\n');

                    customDetailsText = `\n📦 <b>محتويات البندل التفصيلية بالصور (${parsed.items.length} قطع):</b>\n${bundleSubItems}`;
                  } else if (parsed.placements && Array.isArray(parsed.placements)) {
                    const stickersList = parsed.placements
                      .map((p: any, idx: number) => {
                        let pImgLink = "";
                        if (p.imageUrl) {
                          pImgLink = ` 🖼️ <a href="${e(getImageUrl(p.imageUrl))}">[عرض الصورة]</a>`;
                        }
                        return `   ▫️ ${idx + 1}. ${e(p.title || 'استيكر')} (${e(p.widthMm || '')}x${e(p.heightMm || '')}mm)${pImgLink}`;
                      })
                      .join('\n');
                    customDetailsText = `\n🎨 <b>الاستيكرات الموضوعة على الشيت (${e(parsed.templateName || i.size)}):</b>\n${stickersList}`;
                    const previewUrl = `${siteBaseUrl}/api/orders/preview-sheet/${i.item_id}`;
                    previewLink = `\n🖼️ <a href="${previewUrl}">معاينة وتنزيل صورة الشيت المطبوع High-Res</a>`;
                  }
                } catch (err) {
                  customDetailsText = `\n📌 <b>تفاصيل التخصيص:</b>\n${e(trimmed)}`;
                }
              } else {
                customDetailsText = `\n📌 <b>تفاصيل واختيارات المنتج/البندل:</b>\n${e(trimmed)}`;
              }
            }

            const safeImgUrl = String(imgUrl || 'https://via.placeholder.com/150').replace(/"/g, '&quot;');
            const safeProductUrl = String(productUrl || '#').replace(/"/g, '&quot;');
            
            return `🎬 <b>[${index + 1}] ${e(i.quantity)}x ${e(i.product_title)}</b>
📐 المقاس/النوع: ${e(i.size) || 'Standard'}
💵 السعر: ${e(i.price)} ج.م
🔗 <a href="${safeImgUrl}">صورة المنتج الرئيسية</a> | 🔗 <a href="${safeProductUrl}">صفحة المنتج بالموقع</a>${previewLink}${customDetailsText}`;
          }).join('\n\n━━━━━━━━━━━━━━━━━━━━\n\n');

          const promoInfo = couponCode ? `\n🎟️ <b>كود الخصم المستعمل:</b> <code>${e(couponCode)}</code> (-${calcInTx.discountAmount} ج.م)` : '';
          const shippingInfo = calcInTx.shippingCost > 0 ? `\n🚚 <b>مصاريف الشحن:</b> ${calcInTx.shippingCost} ج.م` : '\n🚚 <b>الشحن:</b> مجاني 🎉';

          const message = `
🌟 <b>طلب جديد من المتجر (Cutscene Order)</b> 🌟
<b>رقم الطلب:</b> <code>#${orderId.slice(-10).toUpperCase()}</code> (ID: <code>${orderId}</code>)

👤 <b>بيانات العميل والشحن:</b>
👤 الإسم: <b>${e(shippingDetails.fullName)}</b>
📱 رقم الموبايل: <code>${e(shippingDetails.phone)}</code>
📍 المحافظة: <b>${e(shippingDetails.governorate) || 'N/A'}</b>
🌆 المدينة: ${e(shippingDetails.city)}
🏠 العنوان التفصيلي: ${e(shippingDetails.address)}

📦 <b>محتويات الطلب التفصيلية (${orderItemsWithTitles.length} عنصر):</b>

${itemsList}

💵 <b>المبلغ الأساسي:</b> ${calcInTx.subtotal} ج.م${promoInfo}${shippingInfo}
💰 <b>المبلغ الإجمالي النهائي: ${calcInTx.finalTotal} ج.م</b>
`.trim();
          
          await sendTelegramNotification(message, shippingDetails.phone);
        } catch (tgError) {
          console.error("Telegram notification failed (non-critical background):", tgError);
        }
      })();

      res.status(201).json({
        message: "Order confirmed.",
        orderId,
        barcodeUrl,
        totalAmount: calcInTx.finalTotal,
        discountAmount: calcInTx.discountAmount,
      });
    } catch (err: any) {
      await transaction.rollback();
      console.error("Order transaction error:", err);
      return res.status(400).json({ message: err.message || "Failed to process order." });
    }
  } catch (error) {
    if (error instanceof OrderError) {
      return res.status(error.status).json({ message: error.message, ...error.extra });
    }
    console.error("Order creation error:", error);
    res.status(500).json({ message: "Failed to process order." });
  }
};

export const getMyOrders = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const ordersResult = await db.execute({
      sql: "SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC",
      args: [userId],
    });

    const orders = [];
    for (const order of ordersResult.rows) {
      const itemsResult = await db.execute({
        sql: `
          SELECT oi.*, p.title as product_title, p.image_main as product_image
          FROM order_items oi
          LEFT JOIN products p ON oi.product_id = p.id
          WHERE oi.order_id = ?
        `,
        args: [order.id],
      });

      orders.push({
        ...order,
        items: itemsResult.rows.map(item => ({
          ...item,
          custom_text: item.custom_text,
          color: item.color,
          product: {
            title: item.product_title,
            images: { main: item.product_image }
          }
        }))
      });
    }

    res.json(orders);
  } catch (error) {
    console.error("Fetch orders error:", error);
    res.status(500).json({ message: "Failed to fetch orders." });
  }
};

export const cancelOrder = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    const orderId = req.params.id;

    const orderResult = await db.execute({
      sql: "SELECT * FROM orders WHERE id = ? AND user_id = ?",
      args: [orderId, userId],
    });

    if (orderResult.rows.length === 0) {
      return res.status(404).json({ message: "Order not found." });
    }

    const order = orderResult.rows[0];
    if (statusOf(String(order.status)) !== STATUSES[0]) {
      return res.status(400).json({ message: "الأوردر دخل التحضير. كلمنا على واتساب ونشوف الحل" });
    }

    await db.execute({
      sql: "UPDATE orders SET status = 'ملغي', updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [orderId],
    });

    res.json({ message: "Order cancelled successfully." });
  } catch (error) {
    console.error("Cancel order error:", error);
    res.status(500).json({ message: "Failed to cancel order." });
  }
};

// Order data comes from the public, so nothing from it goes into the page unescaped.
const num = (value: any, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback);
const safeUrl = (value: string) => {
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
  if (!/^(https?:\/\/|\/)/i.test(value)) return "";
  return value.replace(/[^\w\-.~:/?#@!$&*+,;=%]/g, (c) => c.charCodeAt(0) < 128 ? "%" + c.charCodeAt(0).toString(16).padStart(2, "0") : encodeURIComponent(c));
};

export const previewSheet = async (req: AuthRequest, res: Response) => {
  try {
    const { itemId } = req.params;
    const itemResult = await db.execute({
      sql: "SELECT * FROM order_items WHERE id = ?",
      args: [itemId],
    });

    if (itemResult.rows.length === 0) {
      return res.status(404).send("Item not found");
    }

    const item = itemResult.rows[0];
    if (!item.custom_text || !item.custom_text.includes("placements")) {
      return res.status(400).send("Not a custom sheet");
    }

    const sheetData = JSON.parse(item.custom_text);
    const area = sheetData.safeArea || {};
    const safeArea = { x: num(area.x, 10), y: num(area.y, 10), width: num(area.width, 128), height: num(area.height, 190) };
    
    // Parse size from item.size (e.g. "210x297mm") or default to A5
    const sizeMatch = item.size ? item.size.match(/(\d+)x(\d+)mm/i) : null;
    const sheetWidthMm = sizeMatch ? parseInt(sizeMatch[1]) : 148;
    const sheetHeightMm = sizeMatch ? parseInt(sizeMatch[2]) : 210;

    const safeAreaLeftPct = (safeArea.x / sheetWidthMm) * 100;
    const safeAreaTopPct = (safeArea.y / sheetHeightMm) * 100;
    const safeAreaWidthPct = (safeArea.width / sheetWidthMm) * 100;
    const safeAreaHeightPct = (safeArea.height / sheetHeightMm) * 100;

    const bgImg = safeUrl(getImageUrl(String(sheetData.templateImageUrl || "")));

    let stickersHtml = "";
    if (sheetData.placements) {
      sheetData.placements.forEach((p: any) => {
        const stickerLeftMm = safeArea.x + num(p.xMm);
        const stickerTopMm = safeArea.y + num(p.yMm);
        
        const leftPct = (stickerLeftMm / sheetWidthMm) * 100;
        const topPct = (stickerTopMm / sheetHeightMm) * 100;
        const widthPct = (num(p.widthMm) / sheetWidthMm) * 100;
        const heightPct = (num(p.heightMm) / sheetHeightMm) * 100;

        stickersHtml += `
          <div style="position: absolute; left: ${leftPct}%; top: ${topPct}%; width: ${widthPct}%; height: ${heightPct}%; z-index: 10;">
            <img src="${safeUrl(getImageUrl(String(p.imageUrl || "")))}" alt="sticker" style="width: 100%; height: 100%; object-fit: fill;" />
          </div>
        `;
      });
    }

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Sheet Preview</title>
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { margin: 0; padding: 20px; background: #111; display: flex; justify-content: center; align-items: center; min-height: 100vh; }
          .sheet-container {
            position: relative;
            background-color: white;
            background-image: url('${bgImg}');
            background-size: cover;
            background-position: center;
            width: 100%;
            max-width: 600px;
            aspect-ratio: ${sheetWidthMm} / ${sheetHeightMm};
            box-shadow: 0 10px 30px rgba(0,0,0,0.5);
            overflow: hidden;
          }
        </style>
      </head>
      <body>
        <div class="sheet-container">
          ${stickersHtml}
        </div>
      </body>
      </html>
    `;

    res.setHeader('Content-Type', 'text/html');
    res.setHeader('Content-Security-Policy', "default-src 'none'; img-src * data:; style-src 'unsafe-inline'");
    res.send(html);
  } catch (error) {
    console.error("Preview sheet error:", error);
    res.status(500).send("Error generating preview");
  }
};
