import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { POSTERS, picture } from "../film/cast";
import { cn } from "../lib/utils";
import { isClothing } from "../utils/clothing";
import { Live } from "../live/Live";
import type { LiveKind } from "../live/engine";
import { BOX_PICTURES } from "./HeroBanner";

export interface StoreSection { id: string; link: string; titleAr: string; titleEn: string; descAr: string; descEn: string; badgeAr: string; badgeEn: string }

const mainPicture = (p: any): string => p.images?.main || p.image || "";
const of = (products: any[], ...words: string[]) => products.filter((p) => mainPicture(p) && p.genres?.some((g: string) => words.some((w) => String(g).toLowerCase().includes(w)))).map(mainPicture);

const ON_DARK = "bg-brand-dark text-white", ON_BLUE = "bg-brand-primary text-white", ON_SKY = "bg-brand-light text-brand-dark", ON_MIST = "bg-brand-card text-brand-dark";
const COLOURS: Record<string, string> = { bundles: ON_DARK, stickers: ON_SKY, notebooks: ON_BLUE, "create-your-sheet": ON_MIST, posters: ON_DARK, tshirts: ON_SKY };

/** What stands in each section: only pictures the shop has uploaded. A section without any shows its words alone. */
export function sectionScene(id: string, products: any[]): { kind: LiveKind; pictures: string[] } | null {
  const own = (...words: string[]) => of(products, ...words);
  switch (id) {
    case "bundles": return { kind: "box", pictures: BOX_PICTURES };
    case "stickers": case "create-your-sheet": { const p = own("sticker", "استيكر"); return p.length ? { kind: id === "stickers" ? "sticker" : "sheet", pictures: p.slice(0, id === "stickers" ? 3 : 6) } : null; }
    case "notebook": case "notebooks": { const p = own("notebook", "نوت بوك"); return p.length ? { kind: "notebook", pictures: p.slice(0, 1) } : null; }
    case "posters": case "portraits": { const p = products.filter((x) => x.isGallery && mainPicture(x)).map(mainPicture); return { kind: "poster", pictures: p.length ? p.slice(0, 3) : POSTERS.slice(0, 3).map((x) => x.image) }; }
    case "tshirts": return { kind: "garment", pictures: [products.filter((p) => isClothing(p) && mainPicture(p)).map(mainPicture)[0] ?? picture("spider")] };
    default: return null;
  }
}

export function StoreSections({ sections, products }: { sections: StoreSection[]; products: any[] }) {
  const list = useMemo(() => sections.map((s) => ({ ...s, scene: sectionScene(s.id, products) })), [sections, products]);
  return (
    <div className="grid grid-cols-2 gap-3 md:gap-6">
      {list.map(({ scene, ...s }, i) => {
        const wide = list.length % 2 === 1 && i === list.length - 1;
        const pieces = scene?.kind === "poster" ? scene.pictures.slice(0, wide ? 3 : 1).map((p) => [p]) : scene ? [scene.pictures] : [];
        return (
          <Link key={s.id} to={s.link} data-live-area data-live-clip
            className={cn("group relative flex flex-col overflow-hidden rounded-[1.5rem] transition-colors duration-300 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-primary md:rounded-[2.25rem]", scene ? "md:min-h-[25rem]" : "md:min-h-[17rem]", COLOURS[s.id] ?? ON_MIST, wide && "col-span-2")}>
            {scene && <div className={cn("flex h-44 md:absolute md:inset-y-0 md:right-0 md:h-auto", wide ? "h-60 md:w-[62%]" : "md:w-[54%]")}>
              {pieces.map((p, k) => <Live key={k} kind={scene.kind} pictures={p} seed={s.id + k} className={cn("h-full flex-1", k === 2 && "max-md:hidden")} />)}
            </div>}
            <div className="relative z-30 mt-auto space-y-2 p-4 md:space-y-3 md:p-9">
              <h3 className="font-brand text-base font-black leading-snug md:max-w-[15rem] md:text-3xl md:leading-[1.35]">{s.titleAr}</h3>
              <p className="text-xs font-bold opacity-75 md:text-sm">{s.titleEn}</p>
              <p dir="rtl" className="hidden max-w-[17rem] text-right text-sm font-medium leading-relaxed md:block">{s.descAr}</p>
            </div>
            <span className="absolute left-9 top-12 z-30 hidden items-center gap-2 rounded-full bg-white py-2 pl-4 pr-3 text-sm font-bold text-brand-dark md:flex">{s.badgeAr} <ArrowUpRight className="h-4 w-4 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></span>
          </Link>
        );
      })}
    </div>
  );
}
