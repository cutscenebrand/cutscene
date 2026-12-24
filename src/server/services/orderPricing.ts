import { db } from "../db";
import { readPublicSettings } from "../controllers/settingsController";
import { SHIPPING_RATES } from "../../constants/shipping";
import { posterPrice } from "../../constants/pricing";
import { resolveSheetTemplates } from "../../constants/sheetBuilder";
import { BUNDLES_DATA, NOTEBOOK_50_SHEETS_EXTRA } from "../../constants/bundles";
import {
  isNotebookProduct,
  getOriginalNotebookPrice,
  getPromotionalNotebookPrice,
  MIN_NOTEBOOK_OFFER_QTY,
} from "../../utils/notebookOffer";

export const FREE_POSTER_ID = "free-eid-poster";
export const CUSTOM_SHEET_ID = "custom-sticker-sheet";

/** An order the customer has to change. The message is shown to them as is. */
export class OrderError extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, any> = {}) {
    super(message);
  }
}

const text = (value: any, max: number) => String(value ?? "").trim().slice(0, max);

const parse = (value: any): any => {
  if (value && typeof value === "object") return value;
  try { return JSON.parse(String(value)); } catch (e) { return null; }
};

export function cleanShipping(raw: any) {
  const shipping = {
    fullName: text(raw?.fullName, 120),
    phone: text(raw?.phone, 20),
    governorate: text(raw?.governorate, 60),
    city: text(raw?.city, 120),
    address: text(raw?.address, 500),
    postalCode: text(raw?.postalCode, 20) || null,
    country: "Egypt",
  };
  if (!shipping.fullName || !shipping.city || !shipping.address) throw new OrderError("بيانات الشحن ناقصة.");
  if (!/^\d{11}$/.test(shipping.phone)) throw new OrderError("رقم الموبايل لازم يكون 11 رقم.");
  if (!Object.hasOwn(SHIPPING_RATES, shipping.governorate)) throw new OrderError("اختار المحافظة من القائمة.");
  return shipping;
}

function priceBundle(prodId: string, customText: any) {
  const payload = parse(customText);
  const bundle = BUNDLES_DATA.find((b) => b.id === payload?.bundleId);
  if (!bundle || !Array.isArray(payload.items)) {
    throw new OrderError("بيانات البندل ناقصة. شيله من السلة واختاره من جديد.");
  }

  let price = bundle.bundlePrice;
  // Names and sizes come from our own list, so the order can't claim more than what was paid for.
  const items = bundle.steps.map((step) => {
    const chosen = payload.items.find((i: any) => i?.stepId === step.id);
    if (!chosen) throw new OrderError(`البندل ناقصه: ${step.titleAr}`);
    let sizeLabel = step.sizeLabel;
    if (step.type === "notebook") {
      const is50 = String(chosen.sizeLabel || "").includes("50 ورقة");
      if (is50) price += NOTEBOOK_50_SHEETS_EXTRA;
      sizeLabel = `${step.sizeLabel} (${is50 ? "50 ورقة" : "25 ورقة"})`;
    }
    return {
      stepId: step.id,
      stepTitle: step.titleAr,
      sizeLabel,
      title: text(chosen.title, 200),
      image: text(chosen.image, 1000),
      customTextData: chosen.customTextData || null,
    };
  });

  return {
    product: `bundle-${bundle.id}`,
    title: bundle.name,
    price,
    customText: JSON.stringify({
      isBundle: true,
      bundleId: bundle.id,
      bundleTitle: bundle.name,
      items,
      summaryText: `محتويات البندل المختارة بالتفصيل:\n${items.map((i) => `• ${i.sizeLabel}: ${i.title}`).join("\n")}`,
    }),
  };
}

/** Works out what an order costs from our own data. Prices sent by the browser are never used. */
export async function priceOrder(items: any[], promoCode: string | null, governorate: string | null) {
  if (!Array.isArray(items) || items.length === 0) throw new OrderError("السلة فاضية.");
  if (items.length > 100) throw new OrderError("السلة فيها عناصر أكتر من المسموح.");

  const settings = await readPublicSettings();
  const lines = items.map((item) => ({
    ...item,
    product: String(item?.product || item?.productId || item?.id || ""),
    quantity: Math.min(100, Math.max(1, Math.floor(Number(item?.quantity)) || 1)),
  }));

  const ids = [...new Set(lines.map((l) => l.product).filter((id) => id && id !== FREE_POSTER_ID && !id.startsWith("bundle-")))];
  const products = new Map<string, any>();
  if (ids.length > 0) {
    const result = await db.execute({
      sql: `SELECT p.id, p.title, p.price, p.genres, p.image_main, p.is_gallery, p.is_sheet_builder_product, c.category AS collection_category
            FROM products p LEFT JOIN collections c ON p.collection_id = c.id
            WHERE p.id IN (${ids.map(() => "?").join(",")})`,
      args: ids,
    });
    for (const row of result.rows) products.set(String(row.id), { ...row, genres: parse(row.genres) || [] });
  }

  const isNotebook = (id: string) => {
    const p = products.get(id);
    return !!p && !p.is_gallery && isNotebookProduct({ title: p.title, genres: p.genres, collection_category: p.collection_category });
  };
  const notebookCount = lines.reduce((sum, l) => sum + (isNotebook(l.product) ? l.quantity : 0), 0);
  const notebookOffer = settings.notebook_offer_enabled === undefined || Boolean(settings.notebook_offer_enabled);
  const giftOffer = Boolean(settings.free_poster_offer_enabled || settings.eid_offer_enabled);

  const processedItems: any[] = [];
  // One entry per line the browser sent, so the cart can correct what it shows. null means the line was dropped.
  const prices: (number | null)[] = [];
  let giftUsed = false;

  for (const line of lines) {
    const id = line.product;
    let priced: any;

    if (id === FREE_POSTER_ID) {
      if (!giftOffer || giftUsed) { prices.push(null); continue; }
      giftUsed = true;
      priced = { title: text(line.title, 200) || "بوستر هدية", price: 0, quantity: 1 };
    } else if (id.startsWith("bundle-")) {
      priced = priceBundle(id, line.customText);
    } else {
      const product = products.get(id);
      const sheet = id === CUSTOM_SHEET_ID || product?.is_sheet_builder_product ? parse(line.customText) : null;

      if (sheet?.templateId) {
        const template = resolveSheetTemplates(settings).find((t) => t.id === sheet.templateId);
        if (!template) throw new OrderError("مقاس الشيت اللي في السلة مبقاش متاح. شيله وصممه من جديد.");
        priced = {
          title: `شيت استيكرات مخصص (${template.name})`,
          price: Number(template.pricePerSheet) || Number(product?.price) || 100,
          size: `${template.widthMm}x${template.heightMm}mm`,
          customText: JSON.stringify({ ...sheet, templateName: template.name }),
        };
      } else if (product && id !== CUSTOM_SHEET_ID) {
        const price = product.is_gallery
          ? posterPrice(line.size)
          : isNotebook(id)
          ? (notebookOffer && notebookCount >= MIN_NOTEBOOK_OFFER_QTY ? getPromotionalNotebookPrice(line.size) : getOriginalNotebookPrice(line.size))
          : Number(product.price);
        priced = { title: product.title, price };
      } else {
        throw new OrderError(`"${text(line.title, 80) || "منتج"}" مبقاش متاح. شيله من السلة وكمّل الطلب.`);
      }
    }

    if (!Number.isFinite(priced.price) || priced.price < 0) throw new OrderError("فيه منتج سعره مش مظبوط. كلمنا عشان نصلحه.");
    const done = { ...line, ...priced };
    done.productId = done.product;
    prices.push(done.price);
    processedItems.push(done);
  }

  if (!processedItems.some((i) => i.product !== FREE_POSTER_ID)) throw new OrderError("السلة فاضية.");

  const subtotal = processedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
  let discountAmount = 0;
  let isFreeShipping = false;
  let couponApplied = false;

  if (promoCode) {
    const result = await db.execute({ sql: "SELECT * FROM coupons WHERE UPPER(code) = UPPER(?)", args: [String(promoCode)] });
    const coupon = result.rows[0];
    const usable = coupon
      && String(Number(coupon.is_active)) === "1"
      && !(coupon.expiry_date && new Date(coupon.expiry_date) < new Date())
      && subtotal >= Number(coupon.min_purchase || 0);

    if (usable) {
      couponApplied = true;
      const value = Math.max(0, Number(coupon.discount_value) || 0);
      if (coupon.discount_type === "percentage") discountAmount = (subtotal * value) / 100;
      else if (coupon.discount_type === "fixed") discountAmount = value;
      else if (coupon.discount_type === "free_shipping") isFreeShipping = true;
      else if (coupon.discount_type === "b2g1") {
        // The gift poster doesn't count as one of the three.
        const units = processedItems.filter((i) => i.product !== FREE_POSTER_ID).flatMap((i) => Array(i.quantity).fill(i.price)).sort((a, b) => a - b);
        discountAmount = units.slice(0, Math.floor(units.length / 3)).reduce((sum, p) => sum + p, 0);
      }
      discountAmount = Math.min(discountAmount, subtotal);
    }
  }

  const shippingCost = governorate && !isFreeShipping ? SHIPPING_RATES[governorate] || 0 : 0;
  return { subtotal, discountAmount, shippingCost, finalTotal: subtotal - discountAmount + shippingCost, processedItems, prices, couponApplied };
}
