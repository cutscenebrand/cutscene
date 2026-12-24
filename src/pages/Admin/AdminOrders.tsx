import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check as Tick, ChevronDown, MessageCircle, Phone, Send, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { ItemContents, ItemPicture, bundleOf } from "../../components/OrderItems";
import { SheetPreview } from "../../components/SheetPreview";
import { parseSheetData } from "../../components/StickerSheetThumbnail";
import { apiFetch } from "../../lib/api";
import { cn, getImageUrl } from "../../lib/utils";
import { STATUSES, statusOf } from "../../constants/orderStatus";
import { Nothing, Page, SearchBox, Tabs, Waiting, btn, day, egp, field } from "./ui";

interface Line { product: { id?: string; title: string; images: { main: string } }; size: string; color?: string; quantity: number; price: number; custom_text?: string }
interface Order { id: string; user: { name: string; phone: string }; items: Line[]; total_amount: number; promo_code?: string; coupon_code?: string; status: string; deposit_paid?: number; created_at: string; address: string; city: string; governorate: string }

const codeOf = (id: string) => id.slice(-6).toUpperCase();
const asItem = (line: Line) => ({ productId: line.product?.id, title: line.product?.title, image: line.product?.images?.main, size: line.size, color: line.color, quantity: line.quantity, price: line.price, customText: line.custom_text });

/** The first words to a customer, ready to send. */
function message(order: Order) {
  const lines = order.items.map((line) => {
    const pieces = bundleOf(asItem(line)), sheet = parseSheetData(line.custom_text);
    const more = pieces ? `\n  ${pieces.map((p) => p.title).join("، ")}` : sheet ? `\n  استيكرات: ${sheet.placements!.map((p) => p.title).filter(Boolean).join("، ")}` : "";
    return `• ${line.product.title} (${line.size}${line.color ? `، ${line.color}` : ""}) × ${line.quantity}${more}`;
  });
  return `أهلًا ${order.user?.name || ""}، معاك Cutscene.

أوردرك رقم #${codeOf(order.id)}:
${lines.join("\n")}

الإجمالي: ${egp(order.total_amount)}
العنوان: ${order.address}، ${order.city}، ${order.governorate}

حابين نأكد الأوردر مع حضرتك، ونثبّته بمقدم 150 جنيه. لو في أي تعديل إحنا معاك.`;
}

function OrderCard({ order, busy, onStatus, onDeposit, onDelete }: { order: Order; busy: boolean; onStatus: (status: string) => void; onDeposit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false), status = statusOf(order.status), paid = Number(order.deposit_paid) === 1, phone = (order.user?.phone ?? "").replace(/\D/g, ""), coupon = order.promo_code || order.coupon_code;
  const whats = `https://wa.me/${/^01\d{9}$/.test(phone) ? `2${phone}` : phone}?text=${encodeURIComponent(message(order))}`;
  return (
    <li className={cn("rounded-3xl border-2 bg-white p-4 md:p-6", status === STATUSES[0] ? "border-brand-primary" : "border-brand-card", busy && "opacity-60")}>
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1 basis-64">
          <p className="flex flex-wrap items-baseline gap-x-3 text-sm font-bold text-brand-dark/75"><bdi dir="ltr" className="text-lg font-black text-brand-primary">#{codeOf(order.id)}</bdi>{day(order.created_at, true)}</p>
          <h2 className="mt-1 text-xl font-black"><bdi>{order.user?.name || "من غير اسم"}</bdi></h2>
          <p className="mt-1 text-base font-medium leading-relaxed text-brand-dark/85">{[order.governorate, order.city, order.address].filter(Boolean).join("، ")}</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex">{order.items.slice(0, 4).map((line, i) => <ItemPicture key={i} item={asItem(line)} className={cn("h-20 w-16 rounded-xl border-2 border-white", i > 0 && "-mr-4")} />)}</div>
          <div><p className="text-2xl font-black tabular-nums">{egp(order.total_amount)}</p><p className="text-sm font-bold text-brand-dark/75">{order.items.reduce((n, l) => n + l.quantity, 0)} قطعة{coupon && <> · كود <bdi>{coupon}</bdi></>}</p></div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <select value={status} disabled={busy} onChange={(e) => onStatus(e.target.value)} aria-label="حالة الأوردر" className={cn(field, "w-auto min-w-52 max-sm:w-full", status === STATUSES[0] && "bg-brand-light")}>{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
        <button onClick={onDeposit} disabled={busy} aria-pressed={paid} className={cn(btn.soft, "h-12", paid && "bg-brand-primary text-white hover:bg-brand-dark")}>{paid && <Tick className="h-4 w-4" strokeWidth={3} />}{paid ? "المقدم اتدفع" : "المقدم لسه"}</button>
        {phone && <><a href={whats} target="_blank" rel="noopener noreferrer" className={cn(btn.soft, "h-12 bg-brand-dark text-white hover:bg-brand-primary")}><MessageCircle className="h-4 w-4" /> واتساب</a><a href={`tel:${phone}`} className={cn(btn.soft, "h-12 tabular-nums")}><Phone className="h-4 w-4" /><bdi className="max-sm:hidden">{order.user.phone}</bdi><span className="sm:hidden">اتصل</span></a></>}
        <button onClick={() => setOpen(!open)} aria-expanded={open} className={cn(btn.soft, "h-12 sm:mr-auto")}>التفاصيل <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} /></button>
        <button onClick={onDelete} disabled={busy} aria-label={`امسح الأوردر ${codeOf(order.id)}`} className={cn(btn.icon, "hover:bg-red-50 hover:text-red-700 max-sm:mr-auto")}><Trash2 className="h-5 w-5" /></button>
      </div>

      {open && (
        <ul className="mt-5 divide-y-2 divide-brand-card border-t-2 border-brand-card">
          {order.items.map((line, i) => {
            const item = asItem(line), pieces = bundleOf(item), sheets = [{ text: line.custom_text, size: line.size }, ...(pieces ?? []).map((p) => ({ text: p.customTextData, size: p.sizeLabel }))].filter((s) => parseSheetData(s.text));
            return (
              <li key={i} className="py-5">
                <div className="flex items-start gap-4">
                  <ItemPicture item={item} className="h-28 w-22" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-lg font-black"><bdi>{line.product?.title}</bdi></h3>
                    <p className="text-base font-bold text-brand-dark/80">{line.quantity} × <bdi>{line.size}</bdi>{line.color && <> · <bdi>{line.color}</bdi></>} · {egp(line.price)}</p>
                    <p className="mt-1 flex flex-wrap gap-x-4 text-sm font-bold text-ink-700">{line.product?.id && <Link to={`/product/${line.product.id}`} className="hover:underline">افتح المنتج</Link>}{item.image && <a href={getImageUrl(item.image, "w2000")} target="_blank" rel="noopener noreferrer" className="hover:underline">الصورة بالحجم الكبير</a>}</p>
                  </div>
                </div>
                <ItemContents item={item} />
                {pieces && <p className="mt-2 flex flex-wrap gap-x-4 text-sm font-bold text-ink-700">{pieces.filter((p) => p.image).map((p, k) => <a key={k} href={getImageUrl(p.image, "w2000")} target="_blank" rel="noopener noreferrer" className="hover:underline">صورة <bdi>{p.title}</bdi></a>)}</p>}
                {sheets.map((s, k) => <div key={k} className="mt-3 max-w-md"><SheetPreview size={s.size} customText={s.text!} showDownloadButton /></div>)}
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [words, setWords] = useState("");
  const [tab, setTab] = useState("all");
  const [busy, setBusy] = useState("");

  useEffect(() => { apiFetch("/api/admin/orders").then(setOrders).catch((error) => { toast.error(error.message); setOrders([]); }); }, []);

  const act = async (id: string, work: () => Promise<unknown>, then: (all: Order[]) => Order[], done: string) => {
    setBusy(id);
    try { await work(); setOrders((all) => then(all ?? [])); toast.success(done); } catch (error: any) { toast.error(error.message || "ما اتحفظش، جرّب تاني"); } finally { setBusy(""); }
  };
  const edit = (id: string, to: Partial<Order>) => (all: Order[]) => all.map((o) => (o.id === id ? { ...o, ...to } : o));

  const shown = useMemo(() => {
    const q = words.trim().toLowerCase();
    return (orders ?? []).filter((o) => (tab === "all" || statusOf(o.status) === tab) && (!q || [o.id, o.user?.name, o.user?.phone, o.address, o.city, o.governorate].some((v) => String(v ?? "").toLowerCase().includes(q))));
  }, [orders, words, tab]);
  if (!orders) return <Waiting />;

  return (
    <Page title="الأوردرات" note={`${orders.filter((o) => statusOf(o.status) === STATUSES[0]).length} مستنيين تأكيدك`} actions={<Link to="/telegram-app" className={btn.soft}><Send className="h-4 w-4" /> صفحة التليجرام</Link>}>
      <div className="space-y-3">
        <SearchBox value={words} set={setWords} hint="اسم، موبايل، رقم أوردر، أو عنوان" />
        <Tabs at={tab} set={setTab} tabs={[{ id: "all", label: "الكل", count: orders.length }, ...STATUSES.map((s) => ({ id: s, label: s === STATUSES[0] ? "مستني تأكيد" : s, count: orders.filter((o) => statusOf(o.status) === s).length }))]} />
      </div>
      {shown.length ? (
        <ul className="space-y-4">
          {shown.map((order) => <OrderCard key={order.id} order={order} busy={busy === order.id}
            onStatus={(status) => act(order.id, () => apiFetch(`/api/admin/orders/${order.id}/status`, { method: "PUT", body: { status } }), edit(order.id, { status }), `بقى: ${status}`)}
            onDeposit={() => { const paid = Number(order.deposit_paid) === 1 ? 0 : 1; act(order.id, () => apiFetch(`/api/telegram/orders/${order.id}/deposit`, { method: "PUT", body: { deposit_paid: paid } }), edit(order.id, { deposit_paid: paid }), paid ? "المقدم اتسجّل" : "المقدم اتشال"); }}
            onDelete={() => { if (window.confirm(`تمسح أوردر ${order.user?.name ?? ""} نهائي؟ مش هينفع يرجع تاني.`)) act(order.id, () => apiFetch(`/api/admin/orders/${order.id}`, { method: "DELETE" }), (all) => all.filter((o) => o.id !== order.id), "الأوردر اتمسح"); }} />)}
        </ul>
      ) : <Nothing>{words || tab !== "all" ? "مفيش أوردر بالمواصفات دي" : "لسه مفيش أوردرات"}</Nothing>}
    </Page>
  );
}
