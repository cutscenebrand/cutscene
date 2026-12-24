import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { CinematicLoader } from "../components/CinematicLoader";
import { ProductCard } from "../components/ProductCard";
import { useUserBehavior } from "../hooks/useUserBehavior";
import { apiFetch } from "../lib/api";
import { getImageUrl } from "../lib/utils";
import { filmLink } from "../worlds/worlds";

const IDEAS = ["هودي", "بوستر", "نوت بوك", "استيكر"];
const ask = (words: string) => `/search?q=${encodeURIComponent(words)}`;

export function SearchResults() {
  const [params] = useSearchParams(), query = params.get("q") || "", navigate = useNavigate(), { trackSearch } = useUserBehavior();
  const [words, setWords] = useState(query), [found, setFound] = useState<{ products: any[]; films: any[] } | null>(null), [films, setFilms] = useState<any[]>([]), [failed, setFailed] = useState(false);
  useEffect(() => setWords(query), [query]);
  useEffect(() => { apiFetch("/api/collections").then(setFilms).catch(() => {}); }, []);
  useEffect(() => {
    let live = true; setFailed(false); setFound(null);
    if (query) apiFetch(`/api/products/search?q=${encodeURIComponent(query)}`).then((d) => live && setFound({ products: d.products || [], films: d.collections || [] })).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [query]);
  const go = (e: FormEvent) => { e.preventDefault(); const q = words.trim(); if (q) { trackSearch(q); navigate(ask(q)); } };
  const none = found && !found.products.length && !found.films.length, worlds = found?.films.length ? found.films : !query || none ? films.slice(0, 6) : [];

  return (
    <div dir="rtl" className="space-y-10 py-8 text-right md:space-y-14 md:py-14">
      <div>
        <h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">{query ? <>نتايج <bdi className="break-words text-brand-primary">{query}</bdi></> : <>بتدور على <span className="text-brand-primary">إيه؟</span></>}</h1>
        <form role="search" onSubmit={go} className="relative mt-6 max-w-3xl"><input type="search" value={words} onChange={(e) => setWords(e.target.value)} aria-label="دور في المتجر" placeholder="فيلم، مسلسل، أو منتج" className="order-field py-5 pl-28 text-lg" /><button className="absolute left-2 top-1/2 inline-flex h-13 -translate-y-1/2 items-center gap-2 rounded-xl bg-brand-primary px-5 text-lg font-black text-white transition-colors hover:bg-brand-dark"><Search className="h-5 w-5" /> دور</button></form>
        <p className="mt-4 flex flex-wrap items-center gap-2">{IDEAS.map((idea) => <Link key={idea} to={ask(idea)} className="flex h-11 items-center rounded-full bg-brand-card px-5 text-base font-bold transition-colors hover:bg-brand-light">{idea}</Link>)}</p>
      </div>
      {query && !found && !failed && <div className="grid place-items-center py-20"><CinematicLoader size="lg" /></div>}
      {(failed || none) && <p role="status" className="rounded-[2rem] bg-brand-card px-6 py-10 text-xl font-bold leading-relaxed">{failed ? "البحث واقف دلوقتي. جرّب كمان شوية" : <>مفيش حاجة باسم <bdi>{query}</bdi>. جرّب كلمة أقصر، أو ادخل عالم من دول</>}</p>}
      {worlds.length > 0 && <section><h2 className="mb-5 font-brand text-3xl font-black md:text-4xl">{found?.films.length ? "عوالم لقيناها" : "ادخل عالم"}</h2><ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-6">{worlds.map((film) => <li key={film.id}><Link to={filmLink(film.name)} className="group block"><span className="block aspect-[2/3] overflow-hidden rounded-2xl bg-brand-card"><img src={getImageUrl(film.poster_url, "w600")} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /></span><bdi className="mt-2 block text-lg font-black transition-colors group-hover:text-ink-700">{film.name}</bdi></Link></li>)}</ul></section>}
      {found && found.products.length > 0 && <section><h2 className="mb-5 font-brand text-3xl font-black md:text-4xl">{found.products.length} منتج</h2><div className="store-wall grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">{found.products.map((product, i) => <ProductCard key={product.id} product={product} priority={i < 4} />)}</div></section>}
    </div>
  );
}
