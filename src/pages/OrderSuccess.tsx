import { useLocation, Link, Navigate } from "react-router-dom";
import { trackEvent } from "../lib/analytics";
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { OrderTicket, Steps, egp } from "../components/OrderItems";
import { Premiere } from "../components/Premiere";
import { YouTubeWidget } from "../components/YouTubeWidget";

const NEXT = [
  ["هنكلمك نأكد", "مكالمة أو واتساب على الرقم اللي كتبته، عشان مقدم الـ 150 جنيه وتثبيت الأوردر."],
  ["بنجهّز حاجتك", "بنطبع ونغلّف الأوردر بتاعك قطعة قطعة."],
  ["يوصل لحد بابك", "بتستلم وتدفع باقي الحساب للمندوب."],
];

export function OrderSuccess() {
  const location = useLocation();
  const order = location.state?.order;
  const { user } = useAuth();

  useEffect(() => {
    if (order?.id) {
      const orderItems = Array.isArray(order.items) ? order.items : [];
      const totalAmount = typeof order.totalAmount === 'number' ? order.totalAmount : 0;
      
      const gaItems = orderItems.map((item: any) => ({
        id: item.productId || item.id,
        title: item.title,
        price: item.price,
        quantity: item.quantity,
        category: item.category || 'Apparel'
      }));

      // If a free poster was attached/recorded on the order
      if (order.freePoster) {
        gaItems.push({
          id: order.freePoster.id,
          title: `🎁 ${order.freePoster.title} (Gift)`,
          price: 0,
          quantity: 1,
          category: 'Gift / Poster'
        });
      }

      trackEvent('order_completed', order.id, user?.id, {
        items: gaItems,
        value: totalAmount,
        transaction_id: order.id
      });
    }
  }, [order?.id, user?.id, order]);

  if (!order) {
    return <Navigate to="/" replace />;
  }

  const code = typeof order.id === "string" ? order.id.slice(-6).toUpperCase() : "";
  const items: any[] = Array.isArray(order.items) ? order.items : [], total = Number(order.totalAmount) || 0, discount = Number(order.discountAmount) || 0;
  const pieces = items.reduce((n, item) => n + (Number(item.quantity) || 1), 0);
  const help = `https://wa.me/201018866315?text=${encodeURIComponent(`أهلًا، بسأل عن الأوردر #${code}`)}`;

  return (
    <div dir="rtl" className="space-y-8 pt-4 md:space-y-10 md:pt-0">
      <div className="space-y-4 text-center">
        <Steps at={3} />
        <h1 className="font-brand text-4xl font-black leading-snug md:text-5xl">أوردرك <span className="text-brand-primary">اتسجّل</span></h1>
        <p className="mx-auto max-w-lg text-base font-medium leading-relaxed text-brand-dark/80 md:text-lg">العرض بتاعك بدأ. احتفظ بالتذكرة، وهنكلمك نأكد معاك.</p>
      </div>

      <Premiere customer={String(order.customer ?? "")} items={items} />

      <div className="grid items-start gap-8 md:grid-cols-2 md:gap-12">
        <div className="space-y-5">
          <div className="order-printer"><OrderTicket name={order.customer} place={order.governorate} pieces={pieces} total={total} code={code} /></div>
          <ul className="divide-y-2 divide-brand-card rounded-3xl border-2 border-brand-card px-5 text-base font-bold">
            {items.map((item, i) => <li key={i} className="flex items-center justify-between gap-4 py-4"><span className="min-w-0"><bdi className="block truncate">{item.title}</bdi><span className="text-sm text-brand-dark/70">{item.quantity} × <bdi>{item.size}</bdi></span></span><span className="shrink-0 font-black tabular-nums">{item.price === 0 ? "هدية" : egp(item.price * item.quantity)}</span></li>)}
            {discount > 0 && <li className="flex justify-between gap-4 py-4 text-ink-700"><span>الخصم {order.promoCode && <bdi>({order.promoCode})</bdi>}</span><span className="tabular-nums">- {egp(discount)}</span></li>}
            {order.shippingCost > 0 && <li className="flex justify-between gap-4 py-4"><span>الشحن</span><span className="tabular-nums">{egp(order.shippingCost)}</span></li>}
          </ul>
        </div>

        <div className="space-y-8">
          <h2 className="font-brand text-3xl font-black md:text-4xl">إيه اللي جاي؟</h2>
          <ol className="space-y-6">
            {NEXT.map(([title, text], i) => <li key={title} className="flex gap-4"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-primary text-lg font-black text-white tabular-nums">{i + 1}</span><div><h3 className="text-lg font-black md:text-xl">{title}</h3><p className="mt-1 text-base font-medium leading-relaxed text-brand-dark/80">{text}</p></div></li>)}
          </ol>
          <div className="flex flex-wrap gap-3">
            <a href={help} target="_blank" rel="noopener noreferrer" className="inline-flex h-14 items-center rounded-full bg-brand-dark px-7 text-base font-black text-white transition-colors hover:bg-brand-primary">كلّمنا واتساب</a>
            <Link to="/shop" className="inline-flex h-14 items-center rounded-full bg-brand-card px-7 text-base font-black transition-colors hover:bg-brand-light">كمّل تسوق</Link>
          </div>
        </div>
      </div>

      <YouTubeWidget />
    </div>
  );
}
