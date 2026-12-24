import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Check, Loader2, X } from "lucide-react";
import toast from "react-hot-toast";
import { ItemContents, ItemPicture, OrderTicket, Steps, egp } from "../components/OrderItems";
import { normalizeEgyptianPhone } from "../utils/phone";
import { GOVERNORATES, SHIPPING_RATES } from "../constants/shipping";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { trackEvent } from "../lib/analytics";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";

const EMPTY = { fullName: "", phone: "", governorate: "", city: "", address: "" };
type Details = typeof EMPTY;
/** What was typed so far stays for this visit, so a closed tab or a look back at the shop costs nothing. */
const DRAFT = "cutscene_checkout";
const draft = (): Partial<Details> => { try { return JSON.parse(sessionStorage.getItem(DRAFT) || "{}"); } catch { return {}; } };

export function Checkout() {
  const { settings } = useSettings();
  const {
    items,
    totalPrice,
    discountAmount,
    finalPrice,
    isFreeShipping,
    appliedCoupon,
    applyCoupon,
    selectedFreePoster,
    setSelectedFreePoster,
    clearCart,
    syncPrices,
  } = useCart();
  const { token, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    // Add free poster if selected
    const gaItems = items.map((item: any) => ({
      id: item.productId || item.id,
      title: item.title,
      price: item.price,
      quantity: item.quantity,
      category: item.category || 'Apparel'
    }));

    if (selectedFreePoster) {
      gaItems.push({
        id: selectedFreePoster.id,
        title: `🎁 ${selectedFreePoster.title} (Gift)`,
        price: 0,
        quantity: 1,
        category: 'Gift / Poster'
      });
    }

    trackEvent('checkout_started', undefined, user?.id, {
      items: gaItems,
      value: finalPrice
    });
  }, [user?.id, items, finalPrice, selectedFreePoster]);

  const [formData, setFormData] = useState<Details>(() => ({ ...EMPTY, fullName: user?.name || "", ...draft() }));
  const [errors, setErrors] = useState<Partial<Details>>({});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { try { sessionStorage.setItem(DRAFT, JSON.stringify(formData)); } catch { /* private window */ } }, [formData]);
  const set = (field: keyof Details, value: string) => { setFormData((d) => ({ ...d, [field]: value })); setErrors((e) => ({ ...e, [field]: undefined })); };

  const [couponCode, setCouponCode] = useState("");
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);

  const shippingCost = useMemo(() => {
    if (!formData.governorate || isFreeShipping) return 0;
    return SHIPPING_RATES[formData.governorate] || 0;
  }, [formData.governorate, isFreeShipping]);

  const finalTotal = finalPrice + shippingCost;

  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleApplyCoupon = async () => {
    if (!couponCode.trim()) return;
    setIsValidatingCoupon(true);
    try {
      const data = await apiFetch("/api/coupons/validate", {
        method: "POST",
        body: { code: couponCode, cartTotal: totalPrice },
      });
      applyCoupon({
        code: data.code,
        discountType: data.discountType,
        discountValue: data.discountValue,
      });
      toast.success(data.message || "تم تفعيل كود الخصم!");
      setCouponCode("");
    } catch (err: any) {
      toast.error(err.message || "كود خصم غير صالح");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    applyCoupon(null);
    toast.success("تم إزالة كود الخصم");
  };

  const validatePhone = (phone: string) => {
    const cleaned = normalizeEgyptianPhone(phone);
    return /^01[0125]\d{8}$/.test(cleaned) || /^\d{11}$/.test(cleaned);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!items || items.length === 0) {
      toast.error("سلة المشتريات فارغة!");
      return;
    }
    const cleanPhone = normalizeEgyptianPhone(formData.phone), wrong: Partial<Details> = {};
    if (!formData.fullName.trim()) wrong.fullName = "اكتب اسمك";
    if (!validatePhone(cleanPhone)) wrong.phone = "اكتب رقم موبايل مصري من 11 رقم";
    if (!formData.governorate) wrong.governorate = "اختار محافظتك";
    if (!formData.city.trim()) wrong.city = "اكتب المدينة أو المنطقة";
    if (!formData.address.trim()) wrong.address = "اكتب الشارع ورقم المبنى";
    setErrors(wrong);
    const first = Object.keys(wrong)[0];
    if (first) { form.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }
    setIsSubmitting(true);

    try {
      let payloadItems = items.map((i) => ({
        product: i.productId,
        title: i.title,
        size: i.size,
        color: i.color,
        quantity: i.quantity,
        price: i.price,
        customText: i.customText,
        image: i.image,
      }));

      let successItems = [...items];
      if ((settings?.free_poster_offer_enabled || settings?.eid_offer_enabled) && selectedFreePoster) {
           const freePosterItem = {
              productId: "free-eid-poster",
              title: `🎁 ${selectedFreePoster.title} (Gift)`,
              size: "Standard",
              color: null,
              quantity: 1,
              price: 0,
              customText: `Selected Poster: ${selectedFreePoster.title}`,
              image: selectedFreePoster.images?.main || selectedFreePoster.image_main
           };
           payloadItems.push({
              product: freePosterItem.productId,
              title: freePosterItem.title,
              size: freePosterItem.size,
              color: freePosterItem.color,
              quantity: freePosterItem.quantity,
              price: freePosterItem.price,
              customText: freePosterItem.customText,
              image: freePosterItem.image,
           });
           successItems.push(freePosterItem);
      }

      const orderData = {
        items: payloadItems,
        shippingDetails: { 
          ...formData, 
          phone: cleanPhone,
          shippingCost 
        },
        totalAmount: finalTotal,
        discountAmount,
        couponCode: appliedCoupon?.code || null,
        status: "Processing",
        paymentMethod: "COD",
      };

      const data = await apiFetch("/api/orders", {
        method: "POST",
        body: orderData,
      });

      clearCart();
      setSelectedFreePoster(null);
      try {
        localStorage.removeItem("cutscene_free_poster");
      } catch (e) {}
      try { sessionStorage.removeItem(DRAFT); } catch { /* private window */ }

      // Navigate to success page with order details
      navigate("/order-success", {
        state: {
          order: {
            id: data.orderId,
            items: successItems,
            totalAmount: data.totalAmount ?? finalTotal,
            discountAmount: data.discountAmount ?? discountAmount,
            promoCode: appliedCoupon?.code,
            customer: formData.fullName.trim(),
            governorate: formData.governorate,
            shippingCost,
          },
        },
      });
    } catch (err: any) {
      console.error("Order submission failed:", err);
      if (err.data?.code === "PRICE_CHANGED") {
        syncPrices(err.data.prices || []);
        if (!err.data.couponApplied) applyCoupon(null);
      }
      // Anything without a message from the server means the order never reached it.
      toast.error(err.data?.message || "طلبك لسه ما اتسجلش، مقدرناش نوصل للسيرفر. جرّب تاني بعد شوية.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const gift = (settings?.free_poster_offer_enabled || settings?.eid_offer_enabled) && selectedFreePoster;
  const pieces = items.reduce((n, i) => n + i.quantity, 0) + (gift ? 1 : 0);
  const field = (name: keyof Details, label: string, input: (props: any) => React.ReactNode) => (
    <div>
      <label htmlFor={name} className="mb-2 block text-base font-bold">{label}</label>
      {input({ id: name, name, value: formData[name], "aria-invalid": Boolean(errors[name]), "aria-describedby": errors[name] ? `${name}-error` : undefined, onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(name, e.target.value), className: "order-field" })}
      {errors[name] && <p id={`${name}-error`} className="mt-2 text-sm font-bold text-red-700">{errors[name]}</p>}
    </div>
  );
  const confirm = (className: string) => (
    <button form="checkout-form" type="submit" disabled={isSubmitting} className={cn("items-center justify-center gap-3 rounded-full bg-brand-primary font-black text-white transition-colors hover:bg-brand-dark disabled:opacity-70", className)}>
      {isSubmitting ? <><Loader2 className="h-5 w-5 animate-spin" /> بنسجّل الأوردر</> : <>أكّد الأوردر <ArrowLeft className="h-5 w-5" /></>}
    </button>
  );

  if (!items.length) return (
    <div dir="rtl" className="grid min-h-[60vh] place-items-center text-center">
      <div><h1 className="font-brand text-3xl font-black md:text-5xl">مفيش حاجة في السلة</h1><Link to="/shop" className="mt-8 inline-flex h-14 items-center rounded-full bg-brand-primary px-8 text-base font-black text-white hover:bg-brand-dark">ادخل المتجر</Link></div>
    </div>
  );

  return (
    <div dir="rtl" className="space-y-8 pb-24 pt-4 md:space-y-12 md:pt-8 lg:pb-0">
      <div className="space-y-6 text-center">
        <Steps at={1} />
        <h1 className="font-brand text-4xl font-black md:text-6xl">نبعت الأوردر <span className="text-brand-primary">فين؟</span></h1>
      </div>

      <div className="grid items-start gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-12">
        <form ref={form} onSubmit={handleSubmit} id="checkout-form" noValidate className="space-y-6">
          <div className="grid gap-5 md:grid-cols-2 md:gap-6">
            {field("fullName", "الاسم بالكامل", (p) => <input {...p} type="text" autoComplete="name" placeholder="أدخل اسمك بالكامل" />)}
            {field("phone", "رقم الموبايل", (p) => <input {...p} type="tel" inputMode="numeric" autoComplete="tel" dir="ltr" placeholder="01xxxxxxxxx" className="order-field text-right" onChange={(e) => set("phone", normalizeEgyptianPhone(e.target.value).slice(0, 11))} />)}
            {field("governorate", "المحافظة", (p) => (
              <select {...p} autoComplete="address-level1">
                <option value="">اختر المحافظة</option>
                {GOVERNORATES.map((gov) => <option key={gov} value={gov}>{gov}{!isFreeShipping && SHIPPING_RATES[gov] ? ` (شحن ${SHIPPING_RATES[gov]} ج.م)` : ""}</option>)}
              </select>
            ))}
            {field("city", "المدينة أو المنطقة", (p) => <input {...p} type="text" autoComplete="address-level2" placeholder="أدخل اسم المدينة" />)}
          </div>
          {field("address", "العنوان بالتفصيل", (p) => <textarea {...p} rows={3} autoComplete="street-address" placeholder="الشارع، رقم المبنى، الدور، وأي علامة مميزة" className="order-field resize-none" />)}

          <div className="rounded-3xl bg-brand-light p-5 md:p-6">
            <h2 className="text-lg font-black">قبل ما تأكد</h2>
            <p className="mt-2 text-base font-medium leading-relaxed">هنكلمك بعد الأوردر على طول عشان <strong className="font-black">مقدم 150 جنيه</strong> من الإجمالي، وده اللي بيثبّت الحجز. الباقي بتدفعه لما الأوردر يوصلك.</p>
          </div>

          <div>
            <h2 className="mb-4 font-brand text-2xl font-black">أوردرك</h2>
            <ul className="divide-y-2 divide-brand-card rounded-3xl border-2 border-brand-card px-4 md:px-5">
              {items.map((item) => (
                <li key={[item.productId, item.size, item.color, item.customText].join("|")} className="py-4">
                  <div className="flex items-center gap-4">
                    <ItemPicture item={item} className="h-20 w-16" />
                    <div className="min-w-0 flex-1"><h3 dir="auto" className="truncate text-base font-black">{item.title}</h3><p className="text-sm font-bold text-brand-dark/70">{item.quantity} × <bdi>{item.size}</bdi>{item.color && <> · <bdi>{item.color}</bdi></>}</p></div>
                    <p className="shrink-0 text-base font-black tabular-nums">{egp(item.price * item.quantity)}</p>
                  </div>
                  <ItemContents item={item} />
                </li>
              ))}
              {gift && <li className="flex items-center gap-4 py-4"><ItemPicture item={{ ...selectedFreePoster, productId: "free-eid-poster", image: selectedFreePoster.images?.main || selectedFreePoster.image_main }} className="h-20 w-16" /><h3 dir="auto" className="min-w-0 flex-1 truncate text-base font-black">{selectedFreePoster.title}</h3><p className="shrink-0 text-base font-black text-ink-700">هدية</p></li>}
            </ul>
          </div>
        </form>

        <aside className="space-y-5 lg:sticky lg:top-28">
          <OrderTicket name={formData.fullName} place={[formData.governorate, formData.city].filter(Boolean).join("، ")} pieces={pieces} total={finalTotal} />

          <div className="rounded-3xl bg-brand-card p-6">
            {appliedCoupon ? (
              <div className="flex items-center gap-3"><Check className="h-5 w-5 text-brand-primary" strokeWidth={3} /><p className="flex-1 text-base font-bold">كود <bdi className="font-black">{appliedCoupon.code}</bdi> شغال</p><button type="button" onClick={handleRemoveCoupon} aria-label="شيل الكود" className="grid h-11 w-11 place-items-center rounded-full bg-white hover:bg-brand-light"><X className="h-4 w-4" /></button></div>
            ) : (
              <div className="flex gap-2">
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleApplyCoupon(); } }} aria-label="كود الخصم" placeholder="عندك كود خصم؟" className="order-field min-w-0 flex-1 bg-white" />
                <button type="button" onClick={handleApplyCoupon} disabled={!couponCode.trim() || isValidatingCoupon} className="grid w-24 shrink-0 place-items-center rounded-2xl bg-brand-dark text-base font-black text-white transition-colors hover:bg-brand-primary disabled:bg-white disabled:text-brand-dark/60">{isValidatingCoupon ? <Loader2 className="h-5 w-5 animate-spin" /> : "تفعيل"}</button>
              </div>
            )}
            <dl className="mt-6 space-y-3 text-base font-bold">
              <div className="flex justify-between gap-4"><dt className="text-brand-dark/75">المنتجات</dt><dd className="tabular-nums">{egp(totalPrice)}</dd></div>
              {discountAmount > 0 && appliedCoupon && <div className="flex justify-between gap-4 text-ink-700"><dt>الخصم</dt><dd className="tabular-nums">- {egp(discountAmount)}</dd></div>}
              <div className="flex justify-between gap-4"><dt className="text-brand-dark/75">الشحن</dt><dd className="tabular-nums">{isFreeShipping ? "مجاني" : formData.governorate ? egp(shippingCost) : "اختار المحافظة"}</dd></div>
              <div className="flex items-baseline justify-between gap-4 border-t-2 border-dashed border-brand-dark/20 pt-5"><dt className="text-lg">الإجمالي</dt><dd className="font-brand text-3xl font-black tabular-nums md:text-4xl">{egp(finalTotal)}</dd></div>
            </dl>
            {confirm("mt-6 hidden h-16 w-full text-lg lg:flex")}
          </div>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 rounded-t-3xl bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(27,39,45,0.14)] lg:hidden">
        <p className="shrink-0 text-xl font-black tabular-nums">{egp(finalTotal)}</p>
        {confirm("flex h-14 flex-1 text-base")}
      </div>
    </div>
  );
}
