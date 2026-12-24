import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Copy, Eye, EyeOff, ImagePlus, Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import { KINDS } from "../../constants/productKinds";
import { apiFetch } from "../../lib/api";
import { uploadImage } from "../../lib/upload";
import { cn, getImageUrl } from "../../lib/utils";
import { Check, Label, Nothing, Page, Panel, PictureField, SearchBox, Tabs, Waiting, btn, count, egp, field } from "./ui";

interface Color { name: string; image: string; secondaryImage?: string }
interface Film { id: string; name: string; has_sub_collections?: boolean; sub_collections?: string[] }
interface Bts { title: string; description: string; imageUrl: string }
interface Draft {
  id?: string; title: string; description: string; price: number; genres: string; images: { main: string; trailer: string; additional: string[] }; hasColorVariants: boolean; colors: Color[];
  inventory: { S: number; M: number; L: number }; availableSizes: string[]; isBoxOfficeHit: boolean; isGallery: boolean; franchise: string; collectionId: string; subCollection: string; season: string;
  isComingSoon: boolean; isHidden: boolean; btsContent: Bts; stickerWidthCm: number; stickerHeightCm: number; isSheetBuilderProduct: boolean;
}

const TYPES: [string, string][] = [["T-Shirts", "تيشيرت"], ["Hoodies", "هودي"], ["Posters", "بوستر"], ["Notebooks", "نوت بوك"], ["Stickers", "استيكر"], ["Mugs", "مج"], ["Water Bottles", "زجاجة مياه"], ["Wristbands", "حظاظة"]];
const SIZES = ["S", "M", "L", "XL", "XXL", "3XL"], WORN = ["T-Shirts", "Hoodies"];
/** His own words about the clothes; the other kinds start without a description. */
const about = (type: string) => WORN.includes(type) ? `عيش دور الـ Main Character

جبنالك ${type === "Hoodies" ? "الهودي" : "التيشيرت"} اللي تصميمه مستوحى من أشهر الأفلام والمسلسلات اللي كلنا بنحبها، ومركزين على أعلى جودة ممكنة.

قطن مصري 100%، ناعم ومريح، ومش بيوبر مهما غسلته ولبسته.` : "";
const typeOf = (p: any) => (p.isGallery ? "Posters" : TYPES.find(([id]) => p.genres?.includes(id))?.[0] ?? "other");
const NEW: Draft = { title: "", description: about("T-Shirts"), price: 499, genres: "T-Shirts", images: { main: "", trailer: "", additional: [] }, hasColorVariants: false, colors: [], inventory: { S: 100, M: 100, L: 100 }, availableSizes: KINDS.tshirt.sizes, isBoxOfficeHit: false, isGallery: false, franchise: "", collectionId: "", subCollection: "", season: "all-season", isComingSoon: false, isHidden: false, btsContent: { title: "", description: "", imageUrl: "" }, stickerWidthCm: 0, stickerHeightCm: 0, isSheetBuilderProduct: false };
const draftOf = (p: any): Draft => ({
  id: p.id, title: p.title, description: p.description ?? "", price: Number(p.price) || 0, genres: (p.genres ?? []).join(", "), images: { main: p.images?.main ?? "", trailer: p.images?.trailer ?? "", additional: p.images?.additional ?? [] },
  hasColorVariants: Boolean(p.hasColorVariants), colors: p.colors ?? [], inventory: { S: p.inventory?.S ?? 0, M: p.inventory?.M ?? 0, L: p.inventory?.L ?? 0 }, availableSizes: p.availableSizes ?? [], isBoxOfficeHit: Boolean(p.isBoxOfficeHit), isGallery: Boolean(p.isGallery),
  franchise: p.franchise ?? "", collectionId: p.collectionId ?? "", subCollection: p.subCollection ?? "", season: p.season ?? "all-season", isComingSoon: Boolean(p.isComingSoon), isHidden: Boolean(p.isHidden),
  btsContent: { title: "", description: "", imageUrl: "", ...(p.btsContent ?? {}) }, stickerWidthCm: p.stickerSize?.widthCm ?? 0, stickerHeightCm: p.stickerSize?.heightCm ?? 0, isSheetBuilderProduct: Boolean(p.isSheetBuilderProduct),
});
const bodyOf = ({ id, ...d }: Draft) => ({ ...d, genres: d.genres.split(/[,،]/).map((g) => g.trim()).filter(Boolean), price: Number(d.price) || 0, stickerWidthCm: d.stickerWidthCm || null, stickerHeightCm: d.stickerHeightCm || null });

function Form({ start, films, onClose, onSaved }: { start: Draft; films: Film[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [d, setD] = useState(start), [busy, setBusy] = useState(false), [adding, setAdding] = useState(false);
  const set = (to: Partial<Draft>) => setD((was) => ({ ...was, ...to })), known = TYPES.some(([id]) => id === d.genres), film = films.find((f) => f.id === d.collectionId), sized = !d.isGallery && (WORN.includes(d.genres) || !known);
  const leave = () => { if (JSON.stringify(d) === JSON.stringify(start) || window.confirm("في تعديلات ما اتحفظتش. تقفل؟")) onClose(); };
  const pickType = (type: string) => {
    if (type === "other") { set({ genres: "", isGallery: false }); return; }
    const usual = Object.values(KINDS).find((k) => k.genre === type), fresh = !d.id && (!d.description || d.description === about(d.genres));
    set({ genres: type, isGallery: type === "Posters", availableSizes: WORN.includes(type) ? (d.availableSizes.some((s) => SIZES.includes(s)) ? d.availableSizes : usual!.sizes) : usual?.sizes ?? [], ...(!d.id && usual && { price: usual.price }), ...(fresh && { description: about(type) }) });
  };
  const save = async (asNew: boolean) => {
    if (!d.title.trim() || !d.images.main) { toast.error(!d.title.trim() ? "اكتب اسم المنتج" : "ضيف صورة المنتج"); return; }
    if (d.genres === "Stickers" && !d.isSheetBuilderProduct && !(d.stickerWidthCm > 0 && d.stickerHeightCm > 0)) { toast.error("اكتب عرض وطول الاستيكر بالسنتيمتر"); return; }
    setBusy(true);
    try {
      const id = asNew ? undefined : d.id;
      await apiFetch(id ? `/api/admin/products/${id}` : "/api/admin/products", { method: id ? "PUT" : "POST", body: bodyOf(d) });
      toast.success(id ? "التعديل اتحفظ" : "المنتج اتضاف");
      await onSaved(); onClose();
    } catch (error: any) { toast.error(error.message || "ما اتحفظش، جرّب تاني"); setBusy(false); }
  };
  const more = async (files: FileList | null) => {
    if (!files?.length) return;
    setAdding(true);
    for (const file of [...files]) try { const link = await uploadImage(file, file.name); setD((was) => ({ ...was, images: { ...was.images, additional: [...was.images.additional, link] } })); } catch (error: any) { toast.error(error.message); }
    setAdding(false);
  };
  const color = (i: number, to: Partial<Color>) => setD((was) => ({ ...was, colors: was.colors.map((c, k) => (k === i ? { ...c, ...to } : c)) }));

  return (
    <Page title={d.id ? "تعديل منتج" : "منتج جديد"} actions={<button onClick={leave} className={btn.soft}><ArrowRight className="h-4 w-4" /> ارجع للمنتجات</button>}>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); save(false); }} className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <Panel className="space-y-5">
            <Label text="الاسم"><input dir="auto" value={d.title} onChange={(e) => set({ title: e.target.value })} className={field} /></Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Label text="النوع"><select value={d.isGallery && !known ? "Posters" : known ? d.genres : "other"} onChange={(e) => pickType(e.target.value)} className={field}>{TYPES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}<option value="other">حاجة تانية</option></select></Label>
              {d.isGallery ? <Label text="السعر" hint="سعر البوسترات ثابت: 20×30 بـ 150 و 40×60 بـ 250"><input disabled value="150 أو 250 حسب المقاس" className={field} /></Label> : <Label text="السعر بالجنيه"><input type="number" min={0} value={d.price || ""} onChange={(e) => set({ price: Number(e.target.value) })} className={field} /></Label>}
            </div>
            {!known && !d.isGallery && <Label text="اكتب النوع" hint="لو أكتر من واحد افصل بينهم بفاصلة"><input value={d.genres} onChange={(e) => set({ genres: e.target.value })} className={field} /></Label>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Label text="الفيلم"><select value={d.collectionId} onChange={(e) => set({ collectionId: e.target.value, franchise: films.find((f) => f.id === e.target.value)?.name ?? "", subCollection: "" })} className={field}><option value="">من غير فيلم</option>{films.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Label>
              {film?.has_sub_collections && <Label text="الجزء"><select value={d.subCollection} onChange={(e) => set({ subCollection: e.target.value })} className={field}><option value="">كل الأجزاء</option>{film.sub_collections?.map((s) => <option key={s}>{s}</option>)}</select></Label>}
              {sized && <Label text="الموسم"><select value={d.season} onChange={(e) => set({ season: e.target.value })} className={field}><option value="all-season">كل السنة</option><option value="summer">صيفي</option><option value="winter">شتوي</option></select></Label>}
            </div>
            {d.genres === "Stickers" && <>
              {!d.isSheetBuilderProduct && <div className="grid grid-cols-2 gap-4"><Label text="العرض (سم)"><input type="number" min={0.1} step={0.1} value={d.stickerWidthCm || ""} onChange={(e) => set({ stickerWidthCm: Number(e.target.value) })} className={field} /></Label><Label text="الطول (سم)"><input type="number" min={0.1} step={0.1} value={d.stickerHeightCm || ""} onChange={(e) => set({ stickerHeightCm: Number(e.target.value) })} className={field} /></Label></div>}
              <Check text="ده منتج الشيت نفسه اللي العميل بيعمله (واحد بس في المتجر)" on={d.isSheetBuilderProduct} set={(isSheetBuilderProduct) => set({ isSheetBuilderProduct })} />
            </>}
            {sized && <fieldset><legend className="mb-1.5 text-base font-bold">المقاسات</legend><div className="flex flex-wrap gap-2">{SIZES.map((s) => { const on = d.availableSizes.includes(s); return <button key={s} type="button" aria-pressed={on} onClick={() => set({ availableSizes: on ? d.availableSizes.filter((x) => x !== s) : SIZES.filter((x) => x === s || d.availableSizes.includes(x)) })} className={cn("h-11 min-w-14 rounded-full px-4 text-base font-black transition-colors", on ? "bg-brand-primary text-white" : "bg-brand-card hover:bg-brand-light")}>{s}</button>; })}</div></fieldset>}
            <Label text="الوصف"><textarea rows={6} value={d.description} onChange={(e) => set({ description: e.target.value })} className={field} /></Label>
          </Panel>
          <Panel title="ألوان تانية">
            <Check text="المنتج ليه أكتر من لون" on={d.hasColorVariants} set={(on) => set({ hasColorVariants: on, colors: on && !d.colors.length ? [{ name: "أسود", image: "" }, { name: "أبيض", image: "" }] : d.colors })} />
            {d.hasColorVariants && <div className="mt-4 space-y-4">{d.colors.map((c, i) => (
              <div key={i} className="space-y-4 rounded-2xl border-2 border-brand-card p-4">
                <div className="flex gap-2"><input value={c.name} onChange={(e) => color(i, { name: e.target.value })} aria-label="اسم اللون" placeholder="اسم اللون" className={field} /><button type="button" onClick={() => set({ colors: d.colors.filter((_, k) => k !== i) })} aria-label={`شيل ${c.name}`} className={cn(btn.icon, "hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button></div>
                <div className="grid gap-4 md:grid-cols-2"><PictureField text="صورة اللون" value={c.image} set={(image) => color(i, { image })} /><PictureField text="الصورة التانية" value={c.secondaryImage ?? ""} set={(secondaryImage) => color(i, { secondaryImage })} /></div>
              </div>
            ))}<button type="button" onClick={() => set({ colors: [...d.colors, { name: "", image: "" }] })} className={btn.soft}><Plus className="h-4 w-4" /> لون كمان</button></div>}
          </Panel>
          <details className="rounded-3xl border-2 border-brand-card p-4 md:p-6"><summary className="cursor-pointer text-xl font-black">كواليس التصميم (اختياري)</summary><div className="mt-5 space-y-4">
            <Label text="العنوان"><input value={d.btsContent.title} onChange={(e) => set({ btsContent: { ...d.btsContent, title: e.target.value } })} className={field} /></Label>
            <Label text="الحكاية"><textarea rows={3} value={d.btsContent.description} onChange={(e) => set({ btsContent: { ...d.btsContent, description: e.target.value } })} className={field} /></Label>
            <PictureField text="صورة الكواليس" value={d.btsContent.imageUrl} set={(imageUrl) => set({ btsContent: { ...d.btsContent, imageUrl } })} />
          </div></details>
        </div>

        <div className="space-y-6 xl:sticky xl:top-24">
          <Panel title="الصور" className="space-y-5">
            <PictureField text="الصورة الأساسية" value={d.images.main} set={(main) => setD((w) => ({ ...w, images: { ...w.images, main } }))} />
            <PictureField text={d.genres === "Notebooks" ? "الورقة من جوه" : "الضهر أو الصورة التانية"} value={d.images.trailer} set={(trailer) => setD((w) => ({ ...w, images: { ...w.images, trailer } }))} />
            <div><p className="mb-1.5 text-base font-bold">صور زيادة</p><div className="flex flex-wrap gap-2">
              {d.images.additional.map((link, i) => <span key={link + i} className="relative h-24 w-20 overflow-hidden rounded-xl bg-brand-card"><img src={getImageUrl(link, "w300")} alt="" referrerPolicy="no-referrer" className="h-full w-full object-contain" /><button type="button" onClick={() => setD((w) => ({ ...w, images: { ...w.images, additional: w.images.additional.filter((_, k) => k !== i) } }))} aria-label="شيل الصورة" className="absolute left-1 top-1 grid h-8 w-8 place-items-center rounded-full bg-white"><X className="h-4 w-4" /></button></span>)}
              <label className="grid h-24 w-20 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-brand-dark/25 bg-brand-card hover:border-brand-primary">{adding ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}<input type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { more(e.target.files); e.target.value = ""; }} /></label>
            </div></div>
          </Panel>
          <Panel>
            <Check text="مخفي من المتجر" on={d.isHidden} set={(isHidden) => set({ isHidden })} />
            <Check text="قريبًا" on={d.isComingSoon} set={(isComingSoon) => set({ isComingSoon })} />
            <Check text="من الأكتر مبيعًا (Box Office Hit)" on={d.isBoxOfficeHit} set={(isBoxOfficeHit) => set({ isBoxOfficeHit })} />
            <div className="mt-4 flex flex-wrap gap-2"><button disabled={busy || adding} className={cn(btn.main, "flex-1")}>{busy && <Loader2 className="h-5 w-5 animate-spin" />}{d.id ? "احفظ التعديل" : "ضيف المنتج"}</button>{d.id && <button type="button" disabled={busy || adding} onClick={() => save(true)} className={cn(btn.soft, "h-12")}>احفظه كمنتج جديد</button>}</div>
          </Panel>
        </div>
      </form>
    </Page>
  );
}

const STEP = 60;

export function ProductManager() {
  const [products, setProducts] = useState<any[] | null>(null), [films, setFilms] = useState<Film[]>([]), [draft, setDraft] = useState<Draft | null>(null);
  const [words, setWords] = useState(""), [state, setState] = useState<"all" | "live" | "hidden">("all"), [type, setType] = useState("all"), [picked, setPicked] = useState<Set<string>>(new Set()), [busy, setBusy] = useState(false), [most, setMost] = useState(STEP);
  const load = () => apiFetch("/api/admin/products").then(setProducts).catch((error) => { toast.error(error.message); setProducts((p) => p ?? []); });
  useEffect(() => { load(); apiFetch("/api/collections").then(setFilms).catch(() => {}); }, []);
  useEffect(() => setMost(STEP), [words, state, type]);

  const shown = useMemo(() => { const q = words.trim().toLowerCase(); return (products ?? []).filter((p) => (state === "all" || Boolean(p.isHidden) === (state === "hidden")) && (type === "all" || typeOf(p) === type) && (!q || `${p.title} ${p.franchise ?? ""}`.toLowerCase().includes(q))); }, [products, words, state, type]);
  if (!products) return <Waiting />;
  if (draft) return <Form start={draft} films={films} onClose={() => { setDraft(null); window.scrollTo(0, 0); }} onSaved={load} />;

  const open = (to: Draft) => { setDraft(to); window.scrollTo(0, 0); };
  const act = async (work: () => Promise<unknown>, done: string) => { setBusy(true); try { await work(); toast.success(done); setPicked(new Set()); } catch (error: any) { toast.error(/order history/.test(error.message) ? "المنتج ده اتطلب قبل كده، فمينفعش يتمسح. اخفيه بدل المسح" : error.message || "ما اتحفظش، جرّب تاني"); } await load(); setBusy(false); };
  const hide = (p: any) => act(() => apiFetch(`/api/admin/products/${p.id}/toggle-archive`, { method: "PUT", body: { isHidden: !p.isHidden } }), p.isHidden ? "المنتج ظهر في المتجر" : "المنتج اتخفى");
  const remove = (p: any) => window.confirm(`تمسح ${p.title} نهائي؟ مش هيرجع تاني.`) && act(() => apiFetch(`/api/admin/products/${p.id}`, { method: "DELETE" }), "المنتج اتمسح");
  const chosen = products.filter((p) => picked.has(p.id)), pick = (id: string) => setPicked((was) => { const to = new Set(was); to.has(id) ? to.delete(id) : to.add(id); return to; });
  const showAll = (isHidden: boolean) => act(async () => { for (const p of chosen) if (Boolean(p.isHidden) !== isHidden) await apiFetch(`/api/admin/products/${p.id}/toggle-archive`, { method: "PUT", body: { isHidden } }); }, isHidden ? "اتخفوا من المتجر" : "ظهروا في المتجر");
  const label = (p: any) => TYPES.find(([id]) => id === typeOf(p))?.[1] ?? p.genres?.join("، ");

  return (
    <Page title="المنتجات" note={`${count(products.filter((p) => !p.isHidden).length)} ظاهرين في المتجر`} actions={<><Link to="/admin/mockups" className={cn(btn.soft, "h-12")}>ارفع كتير مرة واحدة</Link><button onClick={() => open(NEW)} className={btn.main}><Plus className="h-5 w-5" /> منتج جديد</button></>}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-3"><SearchBox value={words} set={setWords} hint="اسم المنتج أو الفيلم" /><select value={type} onChange={(e) => setType(e.target.value)} aria-label="نوع المنتج" className={cn(field, "w-auto max-md:w-full")}><option value="all">كل الأنواع</option>{TYPES.filter(([id]) => products.some((p) => typeOf(p) === id)).map(([id, name]) => <option key={id} value={id}>{name}</option>)}<option value="other">حاجات تانية</option></select></div>
        <Tabs<"all" | "live" | "hidden"> at={state} set={setState} tabs={[{ id: "all", label: "الكل", count: products.length }, { id: "live", label: "ظاهر", count: products.filter((p) => !p.isHidden).length }, { id: "hidden", label: "مخفي", count: products.filter((p) => p.isHidden).length }]} />
      </div>
      <div className="flex min-h-12 flex-wrap items-center gap-3">
        <Check text={picked.size ? `${picked.size} متحددين` : `حدد الـ ${shown.length}`} on={shown.length > 0 && shown.every((p) => picked.has(p.id))} set={(on) => setPicked(on ? new Set(shown.map((p) => p.id)) : new Set())} />
        {picked.size > 0 && <><button disabled={busy} onClick={() => showAll(false)} className={btn.soft}>أظهرهم</button><button disabled={busy} onClick={() => showAll(true)} className={btn.soft}>اخفيهم</button><button disabled={busy} onClick={() => window.confirm(`تمسح ${picked.size} منتج نهائي؟ مش هيرجعوا تاني.`) && act(async () => { const kept: string[] = []; for (const p of chosen) await apiFetch(`/api/admin/products/${p.id}`, { method: "DELETE" }).catch(() => kept.push(p.title)); if (kept.length) throw new Error(`${kept.length} ما اتمسحوش، غالبًا عليهم أوردرات: ${kept.slice(0, 3).join("، ")}`); }, "اتمسحوا")} className={btn.danger}>امسحهم</button>{busy && <Loader2 className="h-5 w-5 animate-spin text-brand-primary" />}</>}
      </div>
      {shown.length ? (
        <ul className="divide-y-2 divide-brand-card rounded-3xl border-2 border-brand-card px-3 md:px-5">
          {shown.slice(0, most).map((p) => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3">
              <input type="checkbox" checked={picked.has(p.id)} onChange={() => pick(p.id)} aria-label={`حدد ${p.title}`} className="h-5 w-5 accent-brand-primary" />
              <button onClick={() => open(draftOf(p))} className="flex min-w-0 flex-1 basis-56 items-center gap-4 text-right">
                <span className="grid h-20 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-brand-card">{p.images?.main && <img src={getImageUrl(p.images.main, "w200")} alt="" loading="lazy" referrerPolicy="no-referrer" className={cn("h-full w-full object-contain", p.isHidden && "opacity-40")} />}</span>
                <span className="min-w-0"><bdi className="block truncate text-lg font-black">{p.title}</bdi><span className="block truncate text-base font-medium text-brand-dark/80">{[label(p), p.franchise || p.collection?.name].filter(Boolean).join(" · ")}</span>{(p.isHidden || p.isComingSoon) && <span className="text-sm font-bold text-ink-700">{[p.isHidden && "مخفي", p.isComingSoon && "قريبًا"].filter(Boolean).join(" · ")}</span>}</span>
              </button>
              <p className="w-28 text-lg font-black tabular-nums max-md:pr-9">{p.isGallery ? "من 150 ج.م" : egp(p.price)}</p>
              <div className="flex max-md:mr-auto">
                <button onClick={() => open(draftOf(p))} aria-label={`عدّل ${p.title}`} title="تعديل" className={btn.icon}><Pencil className="h-5 w-5" /></button>
                <button onClick={() => open({ ...draftOf(p), id: undefined, title: `${p.title} 2` })} aria-label={`كرّر ${p.title}`} title="نسخة منه" className={btn.icon}><Copy className="h-5 w-5" /></button>
                <button disabled={busy} onClick={() => hide(p)} aria-label={`${p.isHidden ? "أظهر" : "اخفي"} ${p.title}`} title={p.isHidden ? "أظهره" : "اخفيه"} className={btn.icon}>{p.isHidden ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
                <button disabled={busy} onClick={() => remove(p)} aria-label={`امسح ${p.title}`} title="امسحه" className={cn(btn.icon, "hover:bg-red-50 hover:text-red-700")}><Trash2 className="h-5 w-5" /></button>
              </div>
            </li>
          ))}
        </ul>
      ) : <Nothing>مفيش منتجات بالمواصفات دي</Nothing>}
      {shown.length > most && <button onClick={() => setMost(most + STEP)} className={btn.soft}>هات كمان ({shown.length - most})</button>}
    </Page>
  );
}
