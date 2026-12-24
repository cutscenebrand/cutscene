import { Request, Response } from "express";
import { db } from "../db";
import { sendTelegramNotification } from "../services/telegramService";

// Helper to normalize status display in Arabic
export function formatArabicStatus(status: string): string {
  if (!status) return "في انتظار تأكيد الأوردر";
  const s = status.trim().toLowerCase();
  if (s === "pending" || s === "في انتظار تأكيد الأوردر" || s === "في انتظار التاكيد") {
    return "في انتظار تأكيد الأوردر";
  }
  if (s === "processing" || s === "in preparation" || s === "يتم التحضير" || s === "قيد التحضير") {
    return "يتم التحضير";
  }
  if (s === "prepared" || s === "ready" || s === "تم التجهيز" || s === "جاهز") {
    return "تم التجهيز";
  }
  if (s === "shipped" || s === "تم الشحن" || s === "جاري الشحن") {
    return "تم الشحن";
  }
  if (s === "delivered" || s === "تم التوصيل" || s === "تم الاستلام") {
    return "تم التوصيل";
  }
  if (s === "cancelled" || s === "ملغي" || s === "ملغى") {
    return "ملغي";
  }
  return status;
}

// GET /api/telegram/orders
export const getTelegramOrders = async (req: Request, res: Response) => {
  try {
    const ordersResult = await db.execute(`
      SELECT o.*, u.name as user_name, u.phone as user_phone_account
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
    `);

    const orders = [];
    let pendingCount = 0;
    let processingCount = 0;
    let preparedCount = 0;
    let shippedCount = 0;
    let deliveredCount = 0;
    let cancelledCount = 0;
    let depositPaidCount = 0;
    let depositUnpaidCount = 0;
    let totalRevenue = 0;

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

      const formattedStatus = formatArabicStatus(String(order.status || "pending"));
      const depositPaid = Number(order.deposit_paid || 0) === 1;

      if (formattedStatus === "في انتظار تأكيد الأوردر") pendingCount++;
      else if (formattedStatus === "يتم التحضير") processingCount++;
      else if (formattedStatus === "تم التجهيز") preparedCount++;
      else if (formattedStatus === "تم الشحن") shippedCount++;
      else if (formattedStatus === "تم التوصيل") deliveredCount++;
      else if (formattedStatus === "ملغي") cancelledCount++;

      if (depositPaid) depositPaidCount++;
      else depositUnpaidCount++;

      if (formattedStatus !== "ملغي") {
        totalRevenue += Number(order.total_amount || 0);
      }

      orders.push({
        ...order,
        status: formattedStatus,
        raw_status: order.status,
        deposit_paid: depositPaid ? 1 : 0,
        deposit_amount: Number(order.deposit_amount || 0),
        user: {
          name: String(order.full_name || order.user_name || "عميل غير معروف"),
          phone: String(order.phone || order.user_phone_account || ""),
        },
        items: itemsResult.rows.map(item => ({
          ...item,
          custom_text: item.custom_text,
          product: {
            id: item.product_id,
            title: item.product_title || "منتج",
            images: { main: item.product_image || "" }
          }
        }))
      });
    }

    res.json({
      success: true,
      stats: {
        totalOrders: orders.length,
        pendingCount,
        processingCount,
        preparedCount,
        shippedCount,
        deliveredCount,
        cancelledCount,
        depositPaidCount,
        depositUnpaidCount,
        totalRevenue
      },
      orders
    });
  } catch (error: any) {
    console.error("Error fetching telegram orders:", error);
    res.status(500).json({ success: false, message: "فشل جلب الطلبات للتليجرام." });
  }
};

// PUT /api/telegram/orders/:id/status
export const updateTelegramOrderStatus = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!status) {
      return res.status(400).json({ success: false, message: "حالة الأوردر مطلوبة" });
    }

    const formattedStatus = formatArabicStatus(status);

    const result = await db.execute({
      sql: "UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [formattedStatus, id],
    });

    if (result.rowsAffected === 0) {
      return res.status(404).json({ success: false, message: "الأوردر غير موجود" });
    }

    // Fetch updated order info for notification
    const orderRes = await db.execute({
      sql: "SELECT * FROM orders WHERE id = ?",
      args: [id]
    });

    if (orderRes.rows.length > 0) {
      const order = orderRes.rows[0];
      const depositText = Number(order.deposit_paid || 0) === 1 
        ? "✅ تم دفع الديبوزيت" 
        : "❌ لم يدفع الديبوزيت";

      const notifyMsg = [
        `🔄 <b>تحديث حالة الأوردر من برنامج التليجرام</b>`,
        `📦 <b>رقم الطلب:</b> <code>#${id.substring(0, 8)}</code>`,
        `👤 <b>العميل:</b> ${order.full_name || 'غير معروف'}`,
        `📞 <b>الهاتف:</b> <code>${order.phone || 'غير مدخل'}</code>`,
        `📍 <b>المحافظة:</b> ${order.governorate || 'غير محددة'}`,
        `🏷️ <b>الحالة الجديدة:</b> <b>${formattedStatus}</b>`,
        `💳 <b>حالة الديبوزيت:</b> ${depositText}`,
        `💰 <b>الإجمالي:</b> ${order.total_amount} ج.م`,
      ].join("\n");

      // Notify Telegram channel background
      sendTelegramNotification(notifyMsg, String(order.phone || "")).catch(err => console.error("TG notify err:", err));
    }

    res.json({ success: true, id, status: formattedStatus });
  } catch (error: any) {
    console.error("Error updating order status from Telegram API:", error);
    res.status(500).json({ success: false, message: "فشل تحديث حالة الأوردر." });
  }
};

// PUT /api/telegram/orders/:id/deposit
export const updateTelegramOrderDeposit = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { deposit_paid, deposit_amount } = req.body;

    const isPaid = deposit_paid === true || Number(deposit_paid) === 1 ? 1 : 0;
    const amount = Number(deposit_amount) || 0;

    const result = await db.execute({
      sql: "UPDATE orders SET deposit_paid = ?, deposit_amount = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      args: [isPaid, amount, id],
    });

    if (result.rowsAffected === 0) {
      return res.status(404).json({ success: false, message: "الأوردر غير موجود" });
    }

    // Fetch updated order for notify
    const orderRes = await db.execute({
      sql: "SELECT * FROM orders WHERE id = ?",
      args: [id]
    });

    if (orderRes.rows.length > 0) {
      const order = orderRes.rows[0];
      const depositStatusStr = isPaid === 1 ? "✅ تم دفع الديبوزيت" : "❌ لم يتم دفع الديبوزيت";

      const notifyMsg = [
        `💳 <b>تحديث حالة العربون/الديبوزيت</b>`,
        `📦 <b>رقم الطلب:</b> <code>#${id.substring(0, 8)}</code>`,
        `👤 <b>العميل:</b> ${order.full_name || 'غير معروف'}`,
        `📞 <b>الهاتف:</b> <code>${order.phone || 'غير مدخل'}</code>`,
        `⚡ <b>حالة الديبوزيت:</b> <b>${depositStatusStr}</b>`,
        amount > 0 ? `💵 <b>مبلغ الديبوزيت:</b> ${amount} ج.م` : "",
        `🏷️ <b>حالة الطلب الحالية:</b> ${formatArabicStatus(String(order.status || ""))}`,
      ].filter(Boolean).join("\n");

      sendTelegramNotification(notifyMsg, String(order.phone || "")).catch(err => console.error("TG deposit notify err:", err));
    }

    res.json({ success: true, id, deposit_paid: isPaid, deposit_amount: amount });
  } catch (error: any) {
    console.error("Error updating order deposit from Telegram API:", error);
    res.status(500).json({ success: false, message: "فشل تحديث حالة الديبوزيت." });
  }
};
