import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { DEFAULT_SHEET_TEMPLATES, type StickerSheetTemplate } from "../../constants/sheetBuilder";
import { useSettings } from "../../context/SettingsContext";
import { cn, getImageUrl } from "../../lib/utils";
import { Check, Label, Page, PictureField, Sheet, btn, egp, field } from "./ui";

const PAPER = [{ name: "A5", widthMm: 148, heightMm: 210, edge: 10 }, { name: "A4", widthMm: 210, heightMm: 297, edge: 12 }, { name: "A3", widthMm: 297, heightMm: 420, edge: 15 }];
const inside = (w: number, h: number, edge: number) => ({ x: edge, y: edge, width: w - edge * 2, height: h - edge * 2 });

/** The sheet as it is printed: the paper, its picture, and the part the stickers may use. */
function Paper({ sheet, className }: { sheet: StickerSheetTemplate; className?: string }) {
  const { widthMm: w, heightMm: h, safeArea: s } = sheet, part = (n: number, of: number) => `${(n / of) * 100}%`;
  return (
    <div dir="ltr" className={cn("relative mx-auto overflow-hidden bg-white shadow-[0_2px_10px_rgba(27,39,45,0.2)]", className)} style={{ aspectRatio: `${w} / ${h}`, maxWidth: "100%" }}>
      {sheet.imageUrl && <img src={getImageUrl(sheet.imageUrl)} alt="" referrerPolicy="no-referrer" className="absolute inset-0 h-full w-full object-cover" />}
      <div className="absolute border-2 border-dashed border-brand-primary bg-brand-primary/10" style={{ left: part(s.x, w), top: part(s.y, h), width: part(s.width, w), height: part(s.height, h) }} />
    </div>
  );
}

export function SheetTemplateManager() {
  const { settings, updateSettings } = useSettings();
  const [sheets, setSheets] = useState<StickerSheetTemplate[]>(DEFAULT_SHEET_TEMPLATES), [draft, setDraft] = useState<StickerSheetTemplate | null>(null), [busy, setBusy] = useState(false);
  useEffect(() => { if (settings.stickerSheetTemplates?.length) setSheets(settings.stickerSheetTemplates); }, [settings]);

  const save = async (list: StickerSheetTemplate[], done: string) => {
    const first = list.find((t) => t.isDefault)?.id ?? list[0].id, next = list.map((t) => ({ ...t, isDefault: t.id === first }));
    setBusy(true);
    try { await updateSettings({ stickerSheetTemplates: next }); toast.success(done); return true; } catch (error: any) { toast.error(error.message || "ما اتحفظش، جرّب تاني"); } finally { setBusy(false); }
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const { x, y, width, height } = draft.safeArea;
    if (x + width > draft.widthMm || y + height > draft.heightMm) { toast.error("مساحة الاستيكرات أكبر من الورقة"); return; }
    const others = sheets.map((t) => (draft.isDefault ? { ...t, isDefault: false } : t)), known = sheets.some((t) => t.id === draft.id);
    if (await save(known ? others.map((t) => (t.id === draft.id ? draft : t)) : [...others, draft], "الشيت اتحفظ")) setDraft(null);
  };
  const set = (to: Partial<StickerSheetTemplate>) => setDraft((d) => d && { ...d, ...to });
  const number = (text: string, value: number, change: (n: number) => void) => <Label text={text}><input type="number" min={0} required value={value || ""} onChange={(e) => change(Number(e.target.value))} className={field} /></Label>;

  return (
    <Page title="قوالب الشيت" note="الورق اللي العميل بيختار منه وهو بيعمل شيت استيكرات" actions={<><Link to="/admin/sheet-builder" className={cn(btn.soft, "h-12")}>استوديو الشيت</Link><button onClick={() => setDraft({ id: `template-${Date.now()}`, name: "", widthMm: 148, heightMm: 210, imageUrl: "", safeArea: inside(148, 210, 10), pricePerSheet: 100, description: "", isDefault: false })} className={btn.main}><Plus className="h-5 w-5" /> قالب جديد</button></>}>
      <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {sheets.map((t) => (
          <li key={t.id} className="flex flex-col rounded-3xl bg-brand-card p-5">
            <div className="grid h-64 place-items-center"><Paper sheet={t} className="h-64" /></div>
            <h2 className="mt-5 text-xl font-black">{t.name}</h2>
            <p className="mt-1 text-base font-bold text-brand-dark/80"><bdi dir="ltr">{t.widthMm} × {t.heightMm}</bdi> مم · {egp(t.pricePerSheet)}</p>
            <div className="mt-4 flex items-center gap-2">
              <button disabled={busy || t.isDefault} onClick={() => save(sheets.map((x) => ({ ...x, isDefault: x.id === t.id })), "بقى هو الأساسي")} className={cn(btn.soft, t.isDefault ? "bg-brand-primary text-white disabled:opacity-100" : "bg-white")}>{t.isDefault ? "الأساسي" : "خليه الأساسي"}</button>
              <button onClick={() => setDraft({ ...t, safeArea: { ...t.safeArea } })} aria-label={`عدّل ${t.name}`} className={cn(btn.icon, "mr-auto")}><Pencil className="h-5 w-5" /></button>
              <button disabled={busy || sheets.length < 2} onClick={() => window.confirm(`تمسح ${t.name}؟`) && save(sheets.filter((x) => x.id !== t.id), "القالب اتمسح")} aria-label={`امسح ${t.name}`} className={cn(btn.icon, "hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button>
            </div>
          </li>
        ))}
      </ul>

      {draft && (
        <Sheet title={sheets.some((t) => t.id === draft.id) ? "تعديل القالب" : "قالب جديد"} onClose={() => setDraft(null)}>
          <form onSubmit={submit} className="space-y-5">
            <div className="grid place-items-center rounded-2xl bg-brand-card p-4"><Paper sheet={draft} className="h-52" /></div>
            <Label text="الاسم"><input required value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="شيت A4" className={field} /></Label>
            <div className="flex flex-wrap gap-2">{PAPER.map((p) => <button key={p.name} type="button" onClick={() => set({ widthMm: p.widthMm, heightMm: p.heightMm, safeArea: inside(p.widthMm, p.heightMm, p.edge) })} aria-pressed={draft.widthMm === p.widthMm && draft.heightMm === p.heightMm} className={cn(btn.soft, draft.widthMm === p.widthMm && draft.heightMm === p.heightMm && "bg-brand-dark text-white hover:bg-brand-dark")}>{p.name}</button>)}</div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{number("العرض (مم)", draft.widthMm, (widthMm) => set({ widthMm }))}{number("الطول (مم)", draft.heightMm, (heightMm) => set({ heightMm }))}{number("السعر بالجنيه", draft.pricePerSheet, (pricePerSheet) => set({ pricePerSheet }))}</div>
            <PictureField tall text="خلفية الورقة" value={draft.imageUrl} set={(imageUrl) => set({ imageUrl })} />
            <fieldset><legend className="mb-3 text-lg font-black">المساحة اللي الاستيكرات تتحط فيها (مم)</legend><div className="grid grid-cols-2 gap-4 sm:grid-cols-4">{number("من الشمال", draft.safeArea.x, (x) => set({ safeArea: { ...draft.safeArea, x } }))}{number("من فوق", draft.safeArea.y, (y) => set({ safeArea: { ...draft.safeArea, y } }))}{number("عرضها", draft.safeArea.width, (width) => set({ safeArea: { ...draft.safeArea, width } }))}{number("طولها", draft.safeArea.height, (height) => set({ safeArea: { ...draft.safeArea, height } }))}</div></fieldset>
            <Label text="كلام للعميل"><input value={draft.description || ""} onChange={(e) => set({ description: e.target.value })} className={field} /></Label>
            <Check text="ده القالب الأساسي" on={Boolean(draft.isDefault)} set={(isDefault) => set({ isDefault })} />
            <button disabled={busy} className={cn(btn.main, "w-full")}>{busy && <Loader2 className="h-5 w-5 animate-spin" />}احفظ القالب</button>
          </form>
        </Sheet>
      )}
    </Page>
  );
}
