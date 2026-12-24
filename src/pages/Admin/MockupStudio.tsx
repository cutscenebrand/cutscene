import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeftRight, Box, Check, ImagePlus, Loader2, Trash2, UploadCloud, Wand2 } from "lucide-react";
import toast from "react-hot-toast";
import { KINDS, type ProductKind } from "../../constants/productKinds";
import { Live } from "../../live/Live";
import type { LiveKind } from "../../live/engine";
import { apiFetch } from "../../lib/api";
import { uploadImage } from "../../lib/upload";
import { cn } from "../../lib/utils";
import { PLACE, cutOut, readPicture, smallCopy, toFile, wearIt, type Cloth, type Place } from "../../mockup/compose";
import { pairUp, type Side } from "../../mockup/files";

const TABS: { id: ProductKind; label: string; hint: string; word: string; live: LiveKind }[] = [
  { id: "tshirt", label: "تيشيرت", hint: "ارفع التصميم بس، وهو يتركّب على التيشيرت", word: "T-Shirt", live: "garment" },
  { id: "hoodie", label: "هودي", hint: "ارفع التصميم بس، وهو يتركّب على الهودي", word: "Hoodie", live: "garment" },
  { id: "poster", label: "بوستر", hint: "ارفع البوستر نفسه من غير برواز، والموقع بيبروزه", word: "Poster", live: "poster" },
  { id: "notebook", label: "نوت بوك", hint: "ارفع صورة الغلاف، ومعاها صورة الورقة من جوه لو عايز", word: "Notebook", live: "notebook" },
  { id: "sticker", label: "استيكر", hint: "ارفع الاستيكر، والخلفية السادة بتتشال لوحدها", word: "Sticker", live: "sticker" },
];
const SIDES: Record<"wear" | "book", Record<Side, string>> = { wear: { a: "قدام", b: "ورا" }, book: { a: "الغلاف", b: "الورقة من جوه" } };
const isWear = (kind: ProductKind): kind is "tshirt" | "hoodie" => kind === "tshirt" || kind === "hoodie";
const hasTwo = (kind: ProductKind) => isWear(kind) || kind === "notebook";

interface Design { file: File; small: HTMLCanvasElement }
interface Item {
  id: string; kind: ProductKind; cloth: Cloth; title: string; film: string; price: number; cut: boolean;
  a?: Design; b?: Design; at: Record<Side, Place>;
  state: "ready" | "working" | "done" | "failed"; note?: string; productId?: string;
}
interface Film { id: string; name: string }

/** The design as it will be printed: at full size for the shop, small for the screen. */
async function designOf(file: File, kind: ProductKind, cut: boolean, most: number) {
  const picture = await readPicture(file, most);
  return cut && (isWear(kind) || kind === "sticker") ? cutOut(picture) : picture;
}

/** The finished pictures of a product, most important side first. */
async function picturesOf(item: Item): Promise<Blob[]> {
  const full = async (side: Side) => (item[side] ? designOf(item[side]!.file, item.kind, item.cut, 1800) : null);
  if (isWear(item.kind)) {
    const kind = item.kind, side = async (s: Side) => toFile(await wearIt(kind, item.cloth, s, await full(s), item.at[s]));
    // Like his own hoodie photos: the big print on the back comes first, and the front is behind it.
    if (kind === "hoodie") return item.b ? [await side("b"), await side("a")] : [await side("a"), await side("b")];
    return item.a && item.b ? [await side("a"), await side("b")] : [await side(item.a ? "a" : "b")];
  }
  const files: Blob[] = [];
  for (const s of ["a", "b"] as const) { const picture = await full(s); if (picture) files.push(await toFile(picture)); }
  return files;
}

function Preview({ item, side }: { item: Item; side: Side }) {
  const ref = useRef<HTMLCanvasElement>(null), design = item[side], place = item.at[side];
  useEffect(() => {
    let gone = false;
    (async () => {
      const made = isWear(item.kind) ? await wearIt(item.kind, item.cloth, side, design?.small ?? null, place, 480) : design?.small;
      const to = ref.current;
      if (gone || !to || !made) return;
      to.width = made.width; to.height = made.height;
      to.getContext("2d")!.drawImage(made, 0, 0);
    })().catch((error) => toast.error(error.message));
    return () => { gone = true; };
  }, [design, place, item.kind, item.cloth, side]);
  return <canvas ref={ref} className={cn("max-h-full max-w-full", item.kind === "poster" && "border-[6px] border-brand-dark", item.kind === "notebook" && "rounded-md shadow-md")} />;
}

/** The same thing the customer will see, turning and all. */
function InShop({ item }: { item: Item }) {
  const [links, setLinks] = useState<string[]>([]);
  useEffect(() => {
    let gone = false, made: string[] = [];
    picturesOf(item).then((files) => { if (gone) return; made = files.map((f) => URL.createObjectURL(f)); setLinks(made); }).catch((error) => toast.error(error.message));
    return () => { gone = true; made.forEach((link) => URL.revokeObjectURL(link)); };
  }, [item.a, item.b, item.at, item.cloth, item.cut]);
  return links.length ? <Live kind={TABS.find((t) => t.id === item.kind)!.live} pictures={links} seed={item.id} className="h-full w-full" /> : <Loader2 className="m-auto h-6 w-6 animate-spin text-brand-primary" />;
}

const input = "h-12 w-full rounded-xl border-2 border-transparent bg-brand-card px-4 text-base font-bold outline-none transition-colors placeholder:font-medium placeholder:text-brand-dark/60 focus:border-brand-primary focus:bg-white";

function Card({ item, films, missing, onChange, onPicture, onRemove }: { item: Item; films: Film[]; missing: boolean; onChange: (to: Partial<Item>) => void; onPicture: (side: Side, file: File) => void; onRemove: () => void }) {
  const [solid, setSolid] = useState(false), [side, setSide] = useState<Side>(item.a ? "a" : "b");
  const names = SIDES[isWear(item.kind) ? "wear" : "book"], two = hasTwo(item.kind), done = item.state === "done", busy = item.state === "working", at = item.at[side];
  const move = (to: Partial<Place>) => onChange({ at: { ...item.at, [side]: { ...at, ...to } } });
  return (
    <li data-studio-card className={cn("flex flex-col gap-4 rounded-3xl border-2 bg-white p-4", missing ? "border-red-600" : done ? "border-brand-primary" : "border-brand-card")}>
      <div data-live-area className="relative flex h-72 gap-2 rounded-2xl bg-brand-light p-3">
        {solid ? <InShop item={item} /> : (two ? (["a", "b"] as const) : (["a"] as const)).map((s) => (
          <div key={s} className="relative flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">{item[s] || isWear(item.kind) ? <Preview item={item} side={s} /> : <p className="text-sm font-bold text-brand-dark/70">سطور عادية</p>}</div>
            {two && !done && (
              <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold transition-colors hover:bg-brand-dark hover:text-white">
                {!item[s] && <ImagePlus className="h-4 w-4" />}{item[s] ? names[s] : `ضيف ${names[s]}`}
                <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) onPicture(s, file); e.target.value = ""; }} />
              </label>
            )}
          </div>
        ))}
        {busy && <div className="absolute inset-0 z-30 grid place-items-center rounded-2xl bg-white/80"><Loader2 className="h-8 w-8 animate-spin text-brand-primary" /></div>}
      </div>

      {done ? (
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-primary text-white"><Check className="h-5 w-5" strokeWidth={3} /></span>
          <p className="min-w-0 flex-1"><bdi className="block truncate text-base font-black">{item.title}</bdi><Link to={`/product/${item.productId}`} className="text-sm font-bold text-ink-700 hover:underline">شوفه في المتجر</Link></p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={() => setSolid(!solid)} aria-pressed={solid} className={cn("inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold transition-colors", solid ? "bg-brand-primary text-white" : "bg-brand-card hover:bg-brand-light")}><Box className="h-4 w-4" /> زي العميل</button>
            {two && <button onClick={() => { onChange({ a: item.b, b: item.a, at: { a: item.at.b, b: item.at.a } }); setSide(side === "a" ? "b" : "a"); }} className="inline-flex h-10 items-center gap-2 rounded-full bg-brand-card px-4 text-sm font-bold transition-colors hover:bg-brand-light"><ArrowLeftRight className="h-4 w-4" /> بدّل</button>}
            {isWear(item.kind) && (["black", "white"] as const).map((c) => <button key={c} onClick={() => onChange({ cloth: c })} aria-pressed={item.cloth === c} aria-label={c === "black" ? "أسود" : "أبيض"} className={cn("h-10 w-10 rounded-full border-4", c === "black" ? "bg-[#111]" : "bg-white", item.cloth === c ? "border-brand-primary" : "border-brand-card")} />)}
            <button onClick={onRemove} aria-label="شيل المنتج" className="mr-auto grid h-10 w-10 place-items-center rounded-full text-brand-dark/60 transition-colors hover:bg-red-50 hover:text-red-700"><Trash2 className="h-5 w-5" /></button>
          </div>

          {isWear(item.kind) && item[side] && (
            <div className="space-y-2 rounded-2xl bg-brand-card p-4 text-sm font-bold">
              {item.a && item.b && <div className="flex gap-2">{(["a", "b"] as const).map((s) => <button key={s} onClick={() => setSide(s)} className={cn("h-9 flex-1 rounded-full", side === s ? "bg-brand-dark text-white" : "bg-white")}>{names[s]}</button>)}</div>}
              <label className="flex items-center gap-3"><span className="w-24 shrink-0">المقاس</span><input type="range" min={0.35} max={item.kind === "hoodie" && side === "a" ? 2.4 : 1.4} step={0.01} value={at.size} onChange={(e) => move({ size: +e.target.value })} className="flex-1 accent-brand-primary" /></label>
              <label className="flex items-center gap-3"><span className="w-24 shrink-0">فوق وتحت</span><input type="range" min={-0.15} max={0.25} step={0.005} value={at.y} onChange={(e) => move({ y: +e.target.value })} className="flex-1 accent-brand-primary" /></label>
              <label className="flex items-center gap-3"><span className="w-24 shrink-0">يمين وشمال</span><input type="range" min={-0.15} max={0.15} step={0.005} value={-at.x} onChange={(e) => move({ x: -e.target.value })} className="flex-1 accent-brand-primary" /></label>
            </div>
          )}

          <input value={item.title} onChange={(e) => onChange({ title: e.target.value })} aria-label="اسم المنتج" aria-invalid={missing} placeholder="اسم المنتج" dir="auto" className={input} />
          <div className="grid grid-cols-[1fr_6.5rem] gap-2">
            <select value={item.film} onChange={(e) => onChange({ film: e.target.value })} aria-label="الفيلم" className={input}><option value="">من غير فيلم</option>{films.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}</select>
            <input type="number" min={1} value={item.price || ""} onChange={(e) => onChange({ price: Number(e.target.value) })} aria-label="السعر" className={cn(input, "text-center tabular-nums")} />
          </div>
          {item.note && <p className="text-sm font-bold text-red-700">{item.note}</p>}
        </>
      )}
    </li>
  );
}

export function MockupStudio() {
  const [films, setFilms] = useState<Film[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [kind, setKind] = useState<ProductKind>("tshirt");
  const [cloth, setCloth] = useState<Cloth>("black");
  const [film, setFilm] = useState("");
  const [prices, setPrices] = useState<Record<ProductKind, number>>(() => Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.price])) as Record<ProductKind, number>);
  const [every2, setEvery2] = useState(false);
  const [cut, setCut] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState(0);
  const [work, setWork] = useState<"" | "naming" | "saving">("");
  const [checked, setChecked] = useState(false);
  const tab = TABS.find((t) => t.id === kind)!, left = items.filter((i) => i.state !== "done"), nameless = left.filter((i) => !i.title.trim());
  const names = useMemo(() => films.map((f) => f.name), [films]);

  useEffect(() => { apiFetch("/api/collections").then((all: any) => setFilms((Array.isArray(all) ? all : []).map((c: any) => ({ id: c.id, name: c.name })))).catch(() => toast.error("قايمة الأفلام ما اتحملتش")); }, []);
  // Leaving by accident would throw the pile away.
  useEffect(() => { if (!left.length) return; const stay = (e: BeforeUnloadEvent) => e.preventDefault(); window.addEventListener("beforeunload", stay); return () => window.removeEventListener("beforeunload", stay); }, [left.length]);

  const change = (id: string, to: Partial<Item>) => setItems((all) => all.map((i) => (i.id === id ? { ...i, ...to } : i)));

  const take = async (list: FileList | File[]) => {
    const files = [...list].filter((f) => /^image\/(png|jpeg|webp)$/.test(f.type)), skipped = [...list].length - files.length;
    if (skipped) toast.error(`${skipped} ملف مش صورة PNG أو JPG أو WEBP`);
    if (!files.length) return;
    const pairs = pairUp(files, kind, names, every2 && hasTwo(kind));
    setReading((n) => n + pairs.length);
    for (const pair of pairs) {
      try {
        const small = async (file?: File): Promise<Design | undefined> => (file ? { file, small: await designOf(file, kind, cut, 700) } : undefined);
        let a = await small(pair.a), b = await small(pair.b);
        // One picture without a word about its side: a hoodie's big print goes on the back, as in his own photos.
        if (kind === "hoodie" && a && !b && !/قدام|وش|front/i.test(a.file.name)) { b = a; a = undefined; }
        setItems((all) => [...all, { id: crypto.randomUUID(), kind, cloth, cut, title: pair.title, film: pair.film || film, price: prices[kind], a, b, at: { a: PLACE, b: PLACE }, state: "ready" }]);
      } catch (error: any) { toast.error(error.message); }
      setReading((n) => n - 1);
    }
  };

  const swapPicture = async (item: Item, side: Side, file: File) => {
    try { change(item.id, { [side]: { file, small: await designOf(file, item.kind, item.cut, 700) }, at: { ...item.at, [side]: PLACE } }); } catch (error: any) { toast.error(error.message); }
  };

  /** Names from the picture itself; whatever that cannot name gets its film and a number. */
  const nameAll = async () => {
    setWork("naming");
    let helper = true, byHand = 0;
    const used = new Set(items.map((i) => i.title.trim().toLowerCase()).filter(Boolean));
    for (const item of nameless) {
      let title = "", place = item.film;
      const design = (item.b && isWear(item.kind) ? item.b : item.a ?? item.b)!;
      if (helper) try {
        const found = await apiFetch("/api/ai/suggest-name", { method: "POST", body: { image: smallCopy(design.small, item.cloth === "white" ? "#ffffff" : "#111111"), films: names } });
        title = found.title; place ||= found.film;
      } catch (error: any) { helper = false; toast.error(`${error.message}. الأسامي هتبقى باسم الفيلم ورقم`); }
      if (!title || used.has(title.toLowerCase())) {
        const base = title || `${place || "Cutscene"} ${TABS.find((t) => t.id === item.kind)!.word}`;
        let n = title ? 2 : 1;
        while (used.has(`${base} ${n}`.toLowerCase())) n++;
        title = `${base} ${n}`; byHand++;
      }
      used.add(title.toLowerCase());
      change(item.id, { title, film: place });
    }
    setWork("");
    if (helper) toast.success(byHand ? "الأسامي جاهزة، راجع اللي آخرها رقم" : "الأسامي جاهزة، راجعها");
  };

  const save = async () => {
    setChecked(true);
    if (nameless.length) { toast.error(`${nameless.length} منتج لسه من غير اسم`); document.querySelector('[data-studio-card] [aria-invalid="true"]')?.scrollIntoView({ block: "center", behavior: "smooth" }); return; }
    if (left.some((i) => !(i.price > 0))) { toast.error("في منتج سعره مش مكتوب"); return; }
    setWork("saving");
    let made = 0;
    for (const item of left) {
      change(item.id, { state: "working", note: undefined });
      try {
        const [main, second] = await Promise.all((await picturesOf(item)).map((file, i) => uploadImage(file, `${item.kind}-${i}.webp`)));
        const about = KINDS[item.kind], home = films.find((f) => f.name === item.film), shape = item.kind === "sticker" && item.a ? item.a.small.width / item.a.small.height : 1;
        const product = await apiFetch("/api/admin/products", { method: "POST", body: {
          title: item.title.trim(), description: "", price: item.price, genres: [about.genre], images: { main, trailer: second ?? null, additional: [] }, colors: [], hasColorVariants: false,
          inventory: { S: 100, M: 100, L: 100 }, availableSizes: about.sizes, isHidden: hidden, isGallery: Boolean(about.gallery), franchise: home?.name ?? null, collectionId: home?.id ?? null, season: "all-season",
          ...(item.kind === "sticker" && { stickerWidthCm: shape >= 1 ? 5 : +(5 * shape).toFixed(1), stickerHeightCm: shape >= 1 ? +(5 / shape).toFixed(1) : 5 }),
        } });
        change(item.id, { state: "done", productId: product.id }); made++;
      } catch (error: any) { change(item.id, { state: "failed", note: `ما اتحفظش: ${error.message}` }); }
    }
    setWork("");
    if (made) toast.success(`${made} منتج ${hidden ? "اتحفظوا مخفيين" : "نزلوا المتجر"}`);
  };

  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base font-bold"><input type="checkbox" checked={on} onChange={(e) => set(e.target.checked)} className="h-5 w-5 accent-brand-primary" />{label}</label>;

  return (
    <div dir="rtl" className="space-y-6 pb-28 text-right md:space-y-8">
      <div>
        <h1 className="font-brand text-3xl font-black md:text-4xl">استوديو الموك أب</h1>
        <p className="mt-2 text-base font-medium text-brand-dark/75">ارمي الصور كلها مرة واحدة، وكل صورة تطلع منتج جاهز.</p>
      </div>

      <div className="grid gap-6 rounded-3xl bg-brand-card p-4 md:p-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <div role="tablist" aria-label="نوع المنتج" className="flex flex-wrap gap-2">
            {TABS.map((t) => <button key={t.id} role="tab" aria-selected={kind === t.id} onClick={() => setKind(t.id)} className={cn("h-12 rounded-full px-5 text-base font-black transition-colors", kind === t.id ? "bg-brand-primary text-white" : "bg-white hover:bg-brand-light")}>{t.label}</button>)}
          </div>
          <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
            className={cn("grid min-h-56 cursor-pointer place-items-center rounded-3xl border-3 border-dashed p-6 text-center transition-colors", over ? "border-brand-primary bg-brand-light" : "border-brand-dark/25 bg-white hover:border-brand-primary")}>
            <span>
              {reading ? <Loader2 className="mx-auto h-10 w-10 animate-spin text-brand-primary" /> : <UploadCloud className="mx-auto h-10 w-10 text-brand-primary" />}
              <span className="mt-3 block text-xl font-black">{reading ? `بنجهّز ${reading}` : "ارمي الصور هنا أو دوس"}</span>
              <span className="mt-1 block text-base font-medium text-brand-dark/75">{tab.hint}</span>
            </span>
            <input data-studio-files type="file" multiple accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { if (e.target.files) take([...e.target.files]); e.target.value = ""; }} />
          </label>
        </div>

        <div className="space-y-4">
          {isWear(kind) && <div className="flex items-center gap-3"><span className="text-base font-bold">اللون</span>{(["black", "white"] as const).map((c) => <button key={c} onClick={() => setCloth(c)} aria-pressed={cloth === c} className={cn("h-11 rounded-full px-5 text-sm font-black", cloth === c ? "bg-brand-dark text-white" : "bg-white")}>{c === "black" ? "أسود" : "أبيض"}</button>)}</div>}
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <label className="text-sm font-bold">الفيلم<select value={film} onChange={(e) => setFilm(e.target.value)} className={cn(input, "mt-1 bg-white")}><option value="">من اسم الملف</option>{films.map((f) => <option key={f.id} value={f.name}>{f.name}</option>)}</select></label>
            <label className="text-sm font-bold">السعر<input type="number" min={1} value={prices[kind] || ""} onChange={(e) => setPrices({ ...prices, [kind]: Number(e.target.value) })} className={cn(input, "mt-1 bg-white text-center tabular-nums")} /></label>
          </div>
          <div>
            {hasTwo(kind) && toggle("كل صورتين ورا بعض منتج واحد", every2, setEvery2)}
            {(isWear(kind) || kind === "sticker") && toggle("شيل الخلفية السادة من التصميم", cut, setCut)}
            {toggle("احفظهم مخفيين، وأنا أظهرهم بعدين", hidden, setHidden)}
          </div>
          {hasTwo(kind) && <p className="text-sm font-medium leading-relaxed text-brand-dark/80">{kind === "notebook" ? <>لو سمّيت الملفين <bdi dir="ltr" className="font-bold">wolf cover.png</bdi> و <bdi dir="ltr" className="font-bold">wolf page.png</bdi> هيتجمّعوا لوحدهم.</> : <>لو سمّيت الملفين <bdi dir="ltr" className="font-bold">wolf front.png</bdi> و <bdi dir="ltr" className="font-bold">wolf back.png</bdi> هيتجمّعوا لوحدهم.</>}</p>}
        </div>
      </div>

      {items.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {items.map((item) => <Card key={item.id} item={item} films={films} missing={checked && item.state !== "done" && !item.title.trim()} onChange={(to) => change(item.id, to)} onPicture={(side, file) => swapPicture(item, side, file)} onRemove={() => setItems((all) => all.filter((i) => i.id !== item.id))} />)}
        </ul>
      )}

      {left.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center gap-3 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(27,39,45,0.14)] lg:right-72">
          <p className="mr-2 text-base font-black tabular-nums max-sm:hidden">{left.length} جاهزين</p>
          <button onClick={nameAll} disabled={Boolean(work) || !nameless.length} className="mr-auto inline-flex h-13 items-center gap-2 rounded-full bg-brand-card px-5 text-base font-black transition-colors hover:bg-brand-light disabled:opacity-50">{work === "naming" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Wand2 className="h-5 w-5" />} سمّيهم{nameless.length > 0 && ` (${nameless.length})`}</button>
          <button onClick={save} disabled={Boolean(work) || reading > 0} className="inline-flex h-13 items-center gap-2 rounded-full bg-brand-primary px-7 text-base font-black text-white transition-colors hover:bg-brand-dark disabled:opacity-60">{work === "saving" && <Loader2 className="h-5 w-5 animate-spin" />}{hidden ? "احفظهم مخفيين" : "نزّلهم المتجر"}</button>
        </div>
      )}
    </div>
  );
}
