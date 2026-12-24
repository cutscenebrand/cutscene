import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { STATUSES, statusOf } from "../constants/orderStatus";
import { apiFetch } from "../lib/api";
import { cn } from "../lib/utils";
import { ItemContents, ItemPicture, bundleOf, egp } from "./OrderItems";

const ROAD = STATUSES.slice(0, 5), CANCELLED = STATUSES[5];
const date = (value: string) => { const d = new Date(/Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`); return Number.isNaN(+d) ? "" : d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long", year: "numeric" }); };
const asItem = (line: any) => ({ productId: line.product_id, title: line.product?.title || (String(line.product_id).startsWith("bundle-") ? "بندل" : line.product_id === "free-eid-poster" ? "بوستر هدية" : "منتج"), image: line.product?.images?.main || "", size: line.size, price: line.price, quantity: line.quantity, customText: line.custom_text });

/** The customer's own orders, each with how far it has come. */
export function OrderList() {
  const [orders, setOrders] = useState<any[] | null>(null), [failed, setFailed] = useState(false), [busy, setBusy] = useState("");
  useEffect(() => { apiFetch("/api/orders/my-orders").then(setOrders).catch(() => setFailed(true)); }, []);
  const cancel = async (id: string) => {
    if (!window.confirm("تلغي الأوردر ده؟")) return;
    setBusy(id);
    try { await apiFetch(`/api/orders/${id}/cancel`, { method: "PUT" }); toast.success("الأوردر اتلغى"); setOrders((all) => all!.map((o) => (o.id === id ? { ...o, status: CANCELLED } : o))); }
    catch (error: any) { toast.error(error.message); } finally { setBusy(""); }
  };

  if (failed) return <p role="alert" className="rounded-[2rem] bg-brand-card px-6 py-10 text-lg font-bold">أوردراتك ما ظهرتش. حدّث الصفحة وجرّب تاني</p>;
  if (!orders) return <div className="grid place-items-center py-20"><Loader2 className="h-10 w-10 animate-spin text-brand-primary" /></div>;
  if (!orders.length) return <div className="rounded-[2rem] bg-brand-card px-6 py-12 text-center"><p className="text-xl font-bold leading-relaxed">لسه ما عملتش أوردر. فيلمك المفضل مستنيك</p><Link to="/box-office" className="film-button mt-6 justify-center bg-brand-primary text-white hover:bg-brand-dark">ادخل البوكس أوفيس</Link></div>;

  return (
    <ul className="space-y-5">
      {orders.map((order) => {
        const status = statusOf(order.status), at = ROAD.indexOf(status);
        return (
          <li key={order.id} className="rounded-[2rem] bg-white p-5 ring-2 ring-brand-card md:p-8">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div><h3 className={cn("text-2xl font-black", status === CANCELLED && "text-brand-dark/75")}>{status}</h3><p className="mt-1 text-base font-medium text-brand-dark/80">{date(order.created_at)}، رقم <bdi dir="ltr" className="font-bold">#{String(order.id).slice(-8).toUpperCase()}</bdi></p></div>
              <p className="text-2xl font-black tabular-nums text-ink-700">{egp(order.total_amount)}</p>
            </div>
            {at >= 0 && <ol aria-label="الأوردر وصل لفين" className="mt-5 flex gap-1.5">{ROAD.map((step, i) => <li key={step} aria-current={i === at ? "step" : undefined} className={cn("h-2 flex-1 rounded-full", i <= at ? "bg-brand-primary" : "bg-brand-card")}><span className="sr-only">{step}</span></li>)}</ol>}
            <ul className="mt-6 space-y-4">{order.items.map((line: any, i: number) => { const item = asItem(line), inside = bundleOf(item); return <li key={i} className="flex items-start gap-4"><ItemPicture item={inside ? { image: inside[0]?.image, size: inside[0]?.sizeLabel } : item} className="h-24 w-20" /><div className="min-w-0 flex-1"><bdi className="block text-lg font-black leading-snug">{item.title}</bdi><p className="mt-1 text-base font-medium text-brand-dark/80">{[!inside && <bdi key="s" dir="ltr">{item.size}</bdi>, line.color, item.quantity > 1 && `${item.quantity} قطع`].filter(Boolean).map((part, k) => <span key={k}>{k > 0 && "، "}{part}</span>)}</p><ItemContents item={item} /></div></li>; })}</ul>
            {at === 0 && <button onClick={() => cancel(order.id)} disabled={busy === order.id} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-red-50 px-5 text-base font-bold text-red-700 transition-colors hover:bg-red-700 hover:text-white disabled:opacity-60">{busy === order.id && <Loader2 className="h-4 w-4 animate-spin" />}الغي الأوردر</button>}
          </li>
        );
      })}
    </ul>
  );
}
