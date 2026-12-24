import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, RotateCcw } from "lucide-react";
import { useNotebookOffer } from "../hooks/useNotebookOffer";
import { cn } from "../lib/utils";
import { useLiveScene, wakeLive } from "../live/Live";
import { loadPicture, pictureSrc } from "../live/pictures";
import type { DeskControl } from "../live/desk";
import type { Kit, LiveObject } from "../live/types";


const genre = (product: any, ...words: string[]) => [product.title, ...(product.genres ?? [])].some((v) => words.some((w) => String(v || "").toLowerCase().includes(w)));
/** One of each film in turn, so the table is not all from one. */
const mixed = (list: any[]) => {
  const films = new Map<string, any[]>();
  for (const p of list) { const f = String(p.collectionId ?? p.collection_id ?? p.franchise ?? ""); films.set(f, [...(films.get(f) ?? []), p]); }
  const rows = [...films.values()], out: any[] = [];
  for (let i = 0; out.length < list.length; i++) for (const row of rows) if (row[i]) out.push(row[i]);
  return out;
};
const room = window.matchMedia("(min-width: 1024px)"), watchRoom = (tell: () => void) => { room.addEventListener("change", tell); return () => room.removeEventListener("change", tell); };
const mainPicture = (product: any) => product.images?.main || product.image || "";

interface Cover { name: string; src: string }

/** A small blue cutting table, on computers only: open the notebook, page through it, and stick the stickers on it. Only the shop's own notebooks and stickers lie here; without a notebook there is no table. */
export function CuttingTable({ products, className }: { products: any[]; className?: string }) {
  const covers = useMemo<Cover[]>(() => mixed(products.filter((p) => genre(p, "notebook", "نوت بوك") && mainPicture(p))).slice(0, 6).map((p) => ({ name: p.title, src: pictureSrc(mainPicture(p), 600, true) })), [products]);
  const prints = useMemo(() => [...new Set(mixed(products.filter((p) => genre(p, "sticker", "استيكر") && mainPicture(p))).map((p) => pictureSrc(mainPicture(p), 600)))].slice(0, 6), [products]);
  const wide = useSyncExternalStore(watchRoom, () => room.matches);
  return wide && covers.length ? <Table covers={covers} prints={prints} className={className} /> : null;
}

function Table({ covers, prints, className }: { covers: Cover[]; prints: string[]; className?: string }) {
  const { isActive, minQuantity, prices } = useNotebookOffer();

  const control = useRef<DeskControl>({ setCover() {}, next() {}, close() {} });
  const [make, setMake] = useState<((kit: Kit) => LiveObject) | null>(null);
  const [cover, setCover] = useState(0);
  const [turned, setTurned] = useState(0);
  const { ref, able, shown } = useLiveScene(make);

  // Pictures first, then the table is built with everything on it.
  useEffect(() => {
    if (!able) return;
    let gone = false;
    setCover(0); setTurned(0);
    const watch = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting) return;
      watch.disconnect();
      const [{ makeDesk }, first, ...rest] = await Promise.all([import("../live/desk"), loadPicture(covers[0].src).catch(() => null), ...prints.map((src) => loadPicture(src).catch(() => null))]);
      if (gone || !first) return;
      const stickers = rest.filter((image) => image !== null);
      control.current.onTurn = (at) => !gone && setTurned(at);
      setMake(() => (kit: Kit) => makeDesk(kit, first, stickers, control.current));
    }, { rootMargin: "80% 0px" });
    watch.observe(ref.current!);
    return () => { gone = true; watch.disconnect(); };
  }, [able, covers, prints, ref]);

  const choose = async (i: number) => {
    setCover(i);
    const image = await loadPicture(covers[i].src).catch(() => null);
    if (image) { control.current.setCover(image); wakeLive(); }
  };

  return (
    <section dir="rtl" aria-label="النوت بوك والاستيكرات" className={cn("cutting-table", className)}>
      <div ref={ref} data-live-area className={cn("absolute inset-0", shown && "cursor-grab active:cursor-grabbing")}>
        {!able && <img referrerPolicy="no-referrer" src={covers[cover].src} alt={covers[cover].name} className="mr-[55%] mt-8 aspect-[148/210] w-44 -rotate-3 rounded-lg object-cover shadow-xl" />}
      </div>
      <div className="pointer-events-none relative z-30 flex h-full w-[42%] flex-col justify-center gap-3 pr-10">
        <h2 className="font-brand text-3xl font-black leading-tight">{prints.length ? "افتح واقلب والزق" : "افتح واقلب"}</h2>
        <p className="max-w-80 font-semibold leading-relaxed">{prints.length ? "دوس على النوت بوك يفتح، واسحب أي استيكر والزقه عليه." : "دوس على النوت بوك يفتح، واقلب صفحاته."}</p>
        <div className="pointer-events-auto mt-1 flex flex-wrap items-center gap-2">
          <Link to="/shop?category=notebooks" className="inline-flex h-11 items-center gap-2 rounded-full bg-brand-dark px-5 text-sm font-bold text-white transition-colors hover:bg-white hover:text-brand-dark">نوت بوك من {isActive ? prices.sheets25.promo : prices.sheets25.original} ج.م <ArrowLeft className="h-4 w-4" /></Link>
          {able && shown && <button onClick={() => { control.current.next(); wakeLive(); }} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-brand-dark transition-colors hover:bg-brand-dark hover:text-white"><BookOpen className="h-4 w-4" />{turned === 0 ? "افتح" : "اقلب الصفحة"}</button>}
          {able && turned > 0 && <button onClick={() => { control.current.close(); wakeLive(); }} aria-label="اقفل النوت بوك" title="اقفل" className="grid h-11 w-11 place-items-center rounded-full bg-white/20 transition-colors hover:bg-white hover:text-brand-dark"><RotateCcw className="h-4 w-4" /></button>}
        </div>
        {isActive && <p className="text-sm font-bold">السعر ده عند طلب {minQuantity} أو أكتر</p>}
        {(shown || !able) && covers.length > 1 && (
          <div role="radiogroup" aria-label="غلاف النوت بوك" className="pointer-events-auto mt-1 flex gap-2">
            {covers.map((c, i) => (
              <button key={c.src} role="radio" aria-checked={i === cover} aria-label={c.name} onClick={() => choose(i)}
                className={cn("h-12 w-9 overflow-hidden rounded-md outline-2 outline-offset-2 transition-colors duration-200", i === cover ? "outline-white" : "outline-transparent hover:outline-white/60 focus-visible:outline-white")}>
                <img src={c.src} alt="" crossOrigin="anonymous" referrerPolicy="no-referrer" className="h-full w-full scale-[1.35] object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
