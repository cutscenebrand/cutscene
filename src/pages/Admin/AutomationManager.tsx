import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import toast from "react-hot-toast";
import { KINDS, type ProductKind } from "../../constants/productKinds";
import { apiFetch } from "../../lib/api";
import { cn, getDirectDriveLink, getImageUrl } from "../../lib/utils";
import { Label, Nothing, Page, Panel, btn, field } from "./ui";

interface Item { title: string; image: string; w: number; h: number }
const NAMES: Record<ProductKind, string> = { sticker: "استيكر", poster: "بوستر", tshirt: "تيشيرت", hoodie: "هودي", notebook: "نوت بوك" };

/** Many Drive links at once: each file becomes one product of the same kind. */
export function AutomationManager() {
  const [links, setLinks] = useState(""), [items, setItems] = useState<Item[]>([]), [films, setFilms] = useState<any[]>([]), [busy, setBusy] = useState("");
  const [kind, setKind] = useState<ProductKind>("sticker"), [price, setPrice] = useState(KINDS.sticker.price), [film, setFilm] = useState(""), [part, setPart] = useState(""), [size, setSize] = useState({ w: 5, h: 5 });
  useEffect(() => { apiFetch("/api/collections").then(setFilms).catch(() => toast.error("قايمة الأفلام ما اتحملتش")); }, []);
  const world = films.find((f) => f.id === film), edit = (i: number, to: Partial<Item>) => setItems((all) => all.map((x, k) => (k === i ? { ...x, ...to } : x)));

  const read = async () => {
    const urls = [...new Set(links.match(/https:\/\/drive\.google\.com\/[^\s,"]+/g) ?? [])];
    if (!urls.length) { toast.error("مفيش لينك درايف في الكلام ده"); return; }
    setBusy("read");
    try {
      const { results } = await apiFetch("/api/admin/automation/fetch-titles", { method: "POST", body: { urls } }), good = results.filter((r: any) => !r.error);
      setItems(good.map((r: any) => ({ title: r.title.replace(/\.(png|jpe?g|webp)$/i, "").trim(), image: getDirectDriveLink(r.url) || r.url, ...size })));
      if (good.length < results.length) toast.error(`${results.length - good.length} لينك مش مظبوط. لازم يكون لينك ملف مش فولدر`);
    } catch (error: any) { toast.error(error.message || "ما قدرناش نقرا اللينكات"); } finally { setBusy(""); }
  };
  const save = async () => {
    if (items.some((x) => !x.title.trim())) { toast.error("في منتج من غير اسم"); return; }
    if (kind === "sticker" && items.some((x) => !(x.w > 0 && x.h > 0))) { toast.error("اكتب مقاس كل استيكر"); return; }
    setBusy("save");
    const left: Item[] = [], sort = KINDS[kind]; let why = "";
    for (const x of items) try {
      await apiFetch("/api/admin/products", { method: "POST", body: { title: x.title.trim(), description: "", price, genres: [sort.genre], images: { main: x.image, trailer: "", additional: [] }, inventory: { S: 100, M: 100, L: 100 }, availableSizes: sort.sizes, isGallery: Boolean(sort.gallery), franchise: world?.name ?? null, collectionId: film || null, subCollection: part || null, season: "all-season", stickerWidthCm: kind === "sticker" ? x.w : null, stickerHeightCm: kind === "sticker" ? x.h : null } });
    } catch (error: any) { left.push(x); why ||= error.message; }
    if (items.length > left.length) toast.success(`${items.length - left.length} منتج نزلوا المتجر`);
    if (left.length) toast.error(`${left.length} ما اتحفظوش: ${why}`); else setLinks("");
    setItems(left); setBusy("");
  };

  return (
    <Page title="منتجات من درايف" note="لينكات كتير مرة واحدة، وكل ملف يبقى منتج" actions={<Link to="/admin/mockups" className={btn.soft}>الصور على جهازك؟ افتح الاستوديو</Link>}>
      <div className="grid items-start gap-6 xl:grid-cols-[24rem_1fr]">
        <div className="space-y-6">
          <Panel title="اللينكات"><textarea dir="ltr" rows={7} value={links} onChange={(e) => setLinks(e.target.value)} aria-label="لينكات درايف" placeholder="https://drive.google.com/file/d/..." className={cn(field, "text-sm")} /><p className="mt-2 text-base font-medium text-brand-dark/80">لينك في كل سطر، والملف يكون متاح لأي حد معاه اللينك</p><button onClick={read} disabled={!links.trim() || Boolean(busy)} className={cn(btn.main, "mt-4 w-full")}>{busy === "read" && <Loader2 className="h-5 w-5 animate-spin" />}اقرا اللينكات</button></Panel>
          <Panel title="كلهم إيه؟" className="space-y-4">
            <div className="flex flex-wrap gap-2">{(Object.keys(NAMES) as ProductKind[]).map((k) => <button key={k} onClick={() => { setKind(k); setPrice(KINDS[k].price); }} aria-pressed={kind === k} className={cn(btn.soft, kind === k && "bg-brand-dark text-white hover:bg-brand-dark")}>{NAMES[k]}</button>)}</div>
            {kind === "poster" ? <p className="text-base font-bold">سعر البوسترات ثابت: 150 و 250 حسب المقاس</p> : <Label text="السعر بالجنيه"><input type="number" min={0} value={price || ""} onChange={(e) => setPrice(Number(e.target.value))} className={field} /></Label>}
            <Label text="الفيلم"><select value={film} onChange={(e) => { setFilm(e.target.value); setPart(""); }} className={field}><option value="">من غير فيلم</option>{films.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Label>
            {world?.has_sub_collections && <Label text="الجزء"><select value={part} onChange={(e) => setPart(e.target.value)} className={field}><option value="">كل الأجزاء</option>{world.sub_collections?.map((s: string) => <option key={s}>{s}</option>)}</select></Label>}
            {kind === "sticker" && <><div className="grid grid-cols-2 gap-4"><Label text="العرض (سم)"><input type="number" min={0.1} step={0.1} value={size.w || ""} onChange={(e) => setSize({ ...size, w: Number(e.target.value) })} className={field} /></Label><Label text="الطول (سم)"><input type="number" min={0.1} step={0.1} value={size.h || ""} onChange={(e) => setSize({ ...size, h: Number(e.target.value) })} className={field} /></Label></div>{items.length > 0 && <button onClick={() => setItems(items.map((x) => ({ ...x, ...size })))} className={cn(btn.soft, "w-full")}>المقاس ده لكل الاستيكرات</button>}</>}
          </Panel>
        </div>
        {items.length ? (
          <Panel title={`${items.length} منتج جاهز للمراجعة`}>
            <ul className="divide-y-2 divide-brand-card">{items.map((x, i) => (
              <li key={x.image} className="flex items-center gap-4 py-4">
                <img src={getImageUrl(x.image, "w300")} alt="" referrerPolicy="no-referrer" className="h-24 w-20 shrink-0 rounded-xl bg-brand-card object-contain" />
                <div className="min-w-0 flex-1 space-y-2"><input value={x.title} onChange={(e) => edit(i, { title: e.target.value })} aria-label="اسم المنتج" className={field} />{kind === "sticker" && <div className="flex items-center gap-2 text-base font-bold"><input type="number" min={0.1} step={0.1} value={x.w || ""} onChange={(e) => edit(i, { w: Number(e.target.value) })} aria-label="العرض" className={cn(field, "w-20")} />×<input type="number" min={0.1} step={0.1} value={x.h || ""} onChange={(e) => edit(i, { h: Number(e.target.value) })} aria-label="الطول" className={cn(field, "w-20")} />سم</div>}</div>
                <button onClick={() => setItems(items.filter((_, k) => k !== i))} aria-label={`شيل ${x.title}`} className={btn.icon}><X className="h-5 w-5" /></button>
              </li>
            ))}</ul>
            <button onClick={save} disabled={Boolean(busy)} className={cn(btn.main, "mt-4 w-full")}>{busy === "save" && <Loader2 className="h-5 w-5 animate-spin" />}نزّلهم المتجر</button>
          </Panel>
        ) : <Nothing>حط اللينكات واقراها، والمنتجات تظهر هنا تراجع أسماءها</Nothing>}
      </div>
    </Page>
  );
}
