import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImagePlus, Loader2, Search, X } from "lucide-react";
import toast from "react-hot-toast";
import { uploadImage } from "../../lib/upload";
import { cn, getDirectDriveLink, getImageUrl } from "../../lib/utils";

/** The few pieces every page of the dashboard is made of. */
export const field = "min-h-12 w-full rounded-xl border-2 border-transparent bg-brand-card px-4 py-2.5 text-base font-bold text-brand-dark outline-none transition-colors placeholder:font-medium placeholder:text-brand-dark/60 focus:border-brand-primary focus:bg-white disabled:opacity-60";
export const btn = {
  main: "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand-primary px-6 text-base font-black text-white transition-colors hover:bg-brand-dark disabled:opacity-60",
  soft: "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-brand-card px-5 text-sm font-black text-brand-dark transition-colors hover:bg-brand-light disabled:opacity-60",
  danger: "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-red-50 px-5 text-sm font-black text-red-700 transition-colors hover:bg-red-700 hover:text-white disabled:opacity-60",
  icon: "grid h-11 w-11 shrink-0 place-items-center rounded-full text-brand-dark/75 transition-colors hover:bg-brand-light hover:text-brand-dark disabled:opacity-50",
};
export const egp = (value: number) => `${Math.round(value || 0).toLocaleString("en-US")} ج.م`;
export const count = (value: number) => Number(value || 0).toLocaleString("en-US");
/** The database keeps UTC without saying so. */
export const day = (value: string, time = false) => {
  const date = new Date(/Z|[+-]\d\d:?\d\d$/.test(value) ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(+date) ? value : date.toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric", ...(time && { hour: "numeric", minute: "2-digit" }) });
};

export function Page({ title, note, actions, children }: { title: string; note?: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <div dir="rtl" className="space-y-6 pb-16 text-right md:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="font-brand text-3xl font-black md:text-4xl">{title}</h1>{note && <p className="mt-2 text-base font-medium text-brand-dark/75">{note}</p>}</div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export const Panel = ({ title, children, className }: { title?: string; children: ReactNode; className?: string }) => <section className={cn("rounded-3xl border-2 border-brand-card bg-white p-4 md:p-6", className)}>{title && <h2 className="mb-5 text-xl font-black">{title}</h2>}{children}</section>;
export const Waiting = () => <div className="grid min-h-[50vh] place-items-center"><Loader2 className="h-10 w-10 animate-spin text-brand-primary" /></div>;
export const Nothing = ({ children }: { children: ReactNode }) => <p className="rounded-3xl bg-brand-card px-6 py-16 text-center text-lg font-bold text-brand-dark/75">{children}</p>;
export const Label = ({ text, hint, children, className }: { text: string; hint?: string; children: ReactNode; className?: string }) => <label className={cn("block", className)}><span className="mb-1.5 block text-base font-bold">{text}</span>{children}{hint && <span className="mt-1.5 block text-sm font-medium text-brand-dark/75">{hint}</span>}</label>;
export const Check = ({ text, on, set }: { text: string; on: boolean; set: (on: boolean) => void }) => <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-bold"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-5 w-5 shrink-0 accent-brand-primary" />{text}</label>;

export const SearchBox = ({ value, set, hint }: { value: string; set: (words: string) => void; hint: string }) => <div className="relative w-full md:max-w-md"><Search className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-dark/60" /><input value={value} onChange={(e) => set(e.target.value)} placeholder={hint} aria-label={hint} className={cn(field, "pr-12")} /></div>;

export function Tabs<T extends string>({ tabs, at, set }: { tabs: { id: T; label: string; count?: number }[]; at: T; set: (id: T) => void }) {
  return <div className="flex flex-wrap gap-2">{tabs.map((t) => <button key={t.id} type="button" onClick={() => set(t.id)} aria-pressed={at === t.id} className={cn("h-11 rounded-full px-4 text-sm font-black transition-colors", at === t.id ? "bg-brand-dark text-white" : "bg-brand-card hover:bg-brand-light")}>{t.label}{t.count !== undefined && <span className={cn("mr-2 tabular-nums", at === t.id ? "text-white/80" : "text-brand-dark/70")}>{count(t.count)}</span>}</button>)}</div>;
}

/** A window over the page, closed with Escape or by touching outside it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const close = useRef(onClose); close.current = onClose;
  useEffect(() => { const key = (e: KeyboardEvent) => e.key === "Escape" && close.current(); window.addEventListener("keydown", key); return () => window.removeEventListener("keydown", key); }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div className="absolute inset-0 bg-brand-dark/70" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className="relative flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl bg-white sm:rounded-3xl">
        <div className="flex items-center justify-between gap-4 p-5 md:px-7"><h2 className="text-2xl font-black">{title}</h2><button type="button" onClick={onClose} aria-label="إغلاق" className={cn(btn.icon, "bg-brand-card")}><X className="h-5 w-5" /></button></div>
        <div className="overflow-y-auto px-5 pb-6 md:px-7">{children}</div>
      </div>
    </div>
  );
}

/** A picture from this device or from a link, with a look at it. */
export function PictureField({ text, value, set, tall }: { text: string; value: string; set: (link: string) => void; tall?: boolean }) {
  const [busy, setBusy] = useState(false), [lost, setLost] = useState(false);
  useEffect(() => setLost(false), [value]);
  const take = async (file?: File) => { if (!file) return; setBusy(true); try { set(await uploadImage(file, file.name)); } catch (error: any) { toast.error(error.message); } finally { setBusy(false); } };
  return (
    <div>
      <p className="mb-1.5 text-base font-bold">{text}</p>
      <div className="flex gap-3">
        <label className={cn("grid shrink-0 cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-brand-dark/25 bg-brand-card transition-colors hover:border-brand-primary", tall ? "h-36 w-26" : "h-28 w-28")}>
          {busy ? <Loader2 className="h-6 w-6 animate-spin text-brand-primary" /> : value && !lost ? <img src={getImageUrl(value, "w400")} alt="" referrerPolicy="no-referrer" onError={() => setLost(true)} className="h-full w-full object-contain" /> : <ImagePlus className="h-6 w-6 text-brand-dark/60" />}
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={busy} onChange={(e) => { take(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <div className="min-w-0 flex-1 space-y-2">
          <input dir="ltr" value={value} onChange={(e) => set(getDirectDriveLink(e.target.value.trim()))} placeholder="أو حط لينك الصورة" aria-label={`لينك ${text}`} className={cn(field, "text-sm")} />
          {lost && <p className="text-sm font-bold text-red-700">الصورة مش بتفتح. لو من درايف خليها متاحة لأي حد معاه اللينك</p>}
          {value && <button type="button" onClick={() => set("")} className="text-sm font-bold text-red-700 hover:underline">شيل الصورة</button>}
        </div>
      </div>
    </div>
  );
}

/** One accent, longest first: how much of each thing. */
export function Bars({ rows, unit, empty = "لسه مفيش بيانات" }: { rows: { name: string; value: number }[]; unit?: (n: number) => string; empty?: string }) {
  const most = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <p className="py-6 text-base font-medium text-brand-dark/75">{empty}</p>;
  return <ol className="space-y-4">{rows.map((r, i) => <li key={r.name + i}><div className="mb-1.5 flex justify-between gap-4 text-base font-bold"><bdi className="truncate">{r.name}</bdi><span className="shrink-0 tabular-nums">{unit ? unit(r.value) : count(r.value)}</span></div><div className="h-2 rounded-full bg-brand-card"><div className={cn("h-full rounded-full", i ? "bg-ink-300" : "bg-brand-primary")} style={{ width: `${(r.value / most) * 100}%` }} /></div></li>)}</ol>;
}
