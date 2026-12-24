import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { apiFetch } from "../lib/api";
import { filmLink, kindOf, worldOf } from "../worlds/worlds";
import { ProductCard } from "./ProductCard";
import { ProductSkeleton } from "./ProductSkeleton";

/** One large piece and four around it. */
const SHOWN = 5;
const filmOf = (p: any): string => worldOf(p)?.name ?? String(p.franchise || p.collection_name || "").trim();
const spread = (id: string) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

/** Pieces to go with this one: the same film first, one of every kind before a second of any, then what is closest to it. */
function goesWith(product: any, all: any[]) {
  const film = filmOf(product), kind = kindOf(product), genres: string[] = product.genres ?? [];
  const pool = all.filter((p) => p.id !== product.id && !p.isHidden && !p.isComingSoon && (p.images?.main || p.image) && (p.isGallery || Number(p.price) > 0))
    .map((p) => ({ p, kind: kindOf(p), same: Boolean(film) && filmOf(p) === film, near: (p.genres ?? []).filter((g: string) => genres.includes(g)).length, turn: spread(product.id + p.id) }))
    .sort((a, b) => Number(b.same) - Number(a.same) || b.near - a.near || a.turn - b.turn);
  const taken: typeof pool = [], count = (k: string) => taken.filter((t) => t.kind === k).length;
  for (const group of [pool.filter((x) => x.same), pool.filter((x) => !x.same)]) {
    const left = [...group];
    while (left.length && taken.length < SHOWN) {
      const least = Math.min(...left.map((x) => count(x.kind) + (x.kind === kind ? 0.5 : 0)));
      taken.push(...left.splice(left.findIndex((x) => count(x.kind) + (x.kind === kind ? 0.5 : 0) === least), 1));
    }
  }
  // Something to wear makes the best large picture.
  const lead = Math.max(0, taken.findIndex((x) => x.kind === "garment" && x.same));
  taken.unshift(...taken.splice(lead, 1));
  return { film: taken.filter((x) => x.same).length >= 3 ? film : "", products: taken.map((x) => x.p) };
}

export function ProductRecommendations({ product }: { product: any }) {
  const [found, setFound] = useState<ReturnType<typeof goesWith> | null>(null);
  useEffect(() => {
    let live = true;
    apiFetch("/api/products").then((all: any) => live && setFound(goesWith(product, Array.isArray(all) ? all : all.products ?? []))).catch(() => live && setFound({ film: "", products: [] }));
    return () => { live = false; };
  }, [product]);
  if (found && !found.products.length) return null;

  return (
    <section dir="rtl" className="@container text-right">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 md:mb-8">
        <h2 className="font-brand text-3xl font-black leading-tight text-brand-dark md:text-5xl md:leading-tight">{found?.film ? <>كمّل عالم <bdi className="text-brand-primary">{found.film}</bdi></> : "هتعجبك كمان"}</h2>
        <Link to={found?.film ? filmLink(found.film) : "/shop"} className="inline-flex h-12 items-center gap-2 rounded-full bg-brand-dark px-6 font-bold text-white transition-colors hover:bg-brand-primary">{found?.film ? "ادخل العالم" : "كل المنتجات"} <ArrowLeft className="h-4 w-4" /></Link>
      </div>
      <div dir="ltr" className="store-wall grid grid-cols-2 @2xl:grid-cols-4">
        {found ? found.products.map((p, i) => <div key={p.id} className={i ? "" : "col-span-2 @2xl:row-span-2"}><ProductCard product={{ ...p, image: p.images?.main || p.image }} big={!i} /></div>)
          : Array.from({ length: SHOWN }, (_, i) => <div key={i} className={i ? "" : "col-span-2 @2xl:row-span-2"}><ProductSkeleton /></div>)}
      </div>
    </section>
  );
}
