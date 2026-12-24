import { useEffect, useState, type FormEvent } from "react";
import { Copy, Loader2, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { cn } from "../../lib/utils";
import { Check, Label, Nothing, Page, Panel, Waiting, btn, day, egp, field } from "./ui";

type Kind = "percentage" | "fixed" | "free_shipping" | "b2g1";
interface Coupon { id: string; code: string; kind: Kind; value: number; min: number; active: boolean; once: boolean; used: number; expiry: string }
const KIND: Record<Kind, string> = { percentage: "نسبة من السعر", fixed: "مبلغ ثابت", free_shipping: "شحن مجاني", b2g1: "اشتري 2 والتالتة هدية" };
const worth = (c: Coupon) => (c.kind === "percentage" ? `خصم ${c.value}%` : c.kind === "fixed" ? `خصم ${egp(c.value)}` : KIND[c.kind]);
const EMPTY = { code: "", kind: "percentage" as Kind, value: "", min: "", once: true, expiry: "" };

export function CouponsManager() {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null), [form, setForm] = useState(EMPTY), [busy, setBusy] = useState("");
  const load = () => apiFetch("/api/admin/coupons").then((all: any[]) => setCoupons(all.map((c) => ({ id: c.id, code: c.code, kind: c.discount_type, value: Number(c.discount_value), min: Number(c.min_purchase || 0), active: Boolean(c.is_active), once: Boolean(c.is_single_use), used: Number(c.used_count || 0), expiry: c.expiry_date })))).catch((error) => { toast.error(error.message); setCoupons((c) => c ?? []); });
  useEffect(() => { load(); }, []);
  const act = async (id: string, work: () => Promise<unknown>, done: string) => { setBusy(id); try { await work(); toast.success(done); await load(); return true; } catch (error: any) { toast.error(error.message || "ما اتحفظش، جرّب تاني"); } finally { setBusy(""); } };
  const needsValue = form.kind === "percentage" || form.kind === "fixed", set = (to: Partial<typeof EMPTY>) => setForm({ ...form, ...to });

  const create = async (e: FormEvent) => {
    e.preventDefault();
    const value = Number(form.value);
    if (needsValue && !(value > 0)) { toast.error("اكتب قيمة الخصم"); return; }
    if (form.kind === "percentage" && value > 100) { toast.error("النسبة لازم تكون لحد 100"); return; }
    const saved = await act("new", () => apiFetch("/api/admin/coupons", { method: "POST", body: { code: form.code.trim().toUpperCase(), discountType: form.kind, discountValue: needsValue ? value : 0, minPurchase: Number(form.min) || 0, isSingleUse: form.once, expiryDate: form.expiry ? new Date(form.expiry).toISOString() : undefined } }), "الكود جاهز");
    if (saved) setForm(EMPTY);
  };
  if (!coupons) return <Waiting />;

  return (
    <Page title="كوبونات الخصم" note={`${coupons.filter((c) => c.active).length} كود شغال دلوقتي`}>
      <div className="grid items-start gap-6 xl:grid-cols-[22rem_1fr]">
        <Panel title="كود جديد">
          <form onSubmit={create} className="space-y-4">
            <Label text="الكود"><input required dir="ltr" value={form.code} onChange={(e) => set({ code: e.target.value.toUpperCase() })} placeholder="MOVIE20" className={field} /></Label>
            <Label text="نوع الخصم"><select value={form.kind} onChange={(e) => set({ kind: e.target.value as Kind })} className={field}>{Object.entries(KIND).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></Label>
            {needsValue && <Label text={form.kind === "percentage" ? "النسبة %" : "المبلغ بالجنيه"}><input type="number" min={1} max={form.kind === "percentage" ? 100 : undefined} required value={form.value} onChange={(e) => set({ value: e.target.value })} className={field} /></Label>}
            <Label text="أقل قيمة للأوردر" hint="سيبها فاضية لو من غير حد"><input type="number" min={0} value={form.min} onChange={(e) => set({ min: e.target.value })} className={field} /></Label>
            <Label text="بينتهي إمتى" hint="سيبها فاضية لو مفتوح"><input type="datetime-local" value={form.expiry} onChange={(e) => set({ expiry: e.target.value })} className={field} /></Label>
            <Check text="يتستخدم مرة واحدة بس" on={form.once} set={(once) => set({ once })} />
            <button disabled={busy === "new"} className={cn(btn.main, "w-full")}>{busy === "new" && <Loader2 className="h-5 w-5 animate-spin" />}اعمل الكود</button>
          </form>
        </Panel>
        {coupons.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {coupons.map((c) => (
              <li key={c.id} className={cn("rounded-3xl p-5", c.active ? "bg-brand-light" : "bg-brand-card")}>
                <div className="flex items-start justify-between gap-2"><h2 dir="ltr" className="break-all text-2xl font-black">{c.code}</h2><button onClick={() => navigator.clipboard.writeText(c.code).then(() => toast.success("الكود اتنسخ"), () => {})} aria-label={`انسخ ${c.code}`} className={btn.icon}><Copy className="h-4 w-4" /></button></div>
                <p className="mt-1 text-lg font-black text-ink-700">{worth(c)}</p>
                <p className="mt-2 text-base font-medium text-brand-dark/85">{[c.min > 0 && `من ${egp(c.min)}`, c.once ? "مرة واحدة" : "أكتر من مرة", `اتستخدم ${c.used}`, c.expiry && `لحد ${day(c.expiry)}`].filter(Boolean).join(" · ")}</p>
                <div className="mt-4 flex gap-2">
                  <button disabled={busy === c.id} onClick={() => act(c.id, () => apiFetch(`/api/admin/coupons/${c.id}/toggle`, { method: "PUT" }), c.active ? "الكود اتوقف" : "الكود شغال")} className={cn(btn.soft, "bg-white")}>{c.active ? "وقّفه" : "شغّله"}</button>
                  <button disabled={busy === c.id} aria-label={`امسح ${c.code}`} onClick={() => window.confirm(`تمسح كود ${c.code}؟`) && act(c.id, () => apiFetch(`/api/admin/coupons/${c.id}`, { method: "DELETE" }), "الكود اتمسح")} className={cn(btn.icon, "mr-auto hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button>
                </div>
              </li>
            ))}
          </ul>
        ) : <Nothing>لسه مفيش كوبونات</Nothing>}
      </div>
    </Page>
  );
}
