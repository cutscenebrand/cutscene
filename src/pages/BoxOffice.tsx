import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { CinematicLoader } from "../components/CinematicLoader";
import { BOX_OFFICE } from "../constants/boxOffice";
import { useSettings } from "../context/SettingsContext";
import { apiFetch } from "../lib/api";
import { cn, getDirectDriveLink } from "../lib/utils";
import { filmLink } from "../worlds/worlds";

/** Every shelf has one of the brand's colours. */
const LOOKS = ["bg-brand-dark text-white", "bg-brand-primary text-white", "bg-brand-light text-brand-dark"];
/** How the posters of a shelf lie: like tickets fanned out in a hand. */
const FAN = ["-rotate-10 -translate-x-[62%] group-hover:-rotate-16 group-hover:-translate-x-[78%]", "z-10 -translate-y-3 group-hover:-translate-y-6", "rotate-10 translate-x-[62%] group-hover:rotate-16 group-hover:translate-x-[78%]"];
const LOST = "/placeholder-product.svg";
const Poster = ({ url, alt = "", width, className }: { url?: string; alt?: string; width: string; className?: string }) => (
  <img src={url ? getDirectDriveLink(url, width) : LOST} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={(e) => { if (!e.currentTarget.src.endsWith(LOST)) e.currentTarget.src = LOST; }} className={className} />
);

export function BoxOffice() {
  const { settings } = useSettings();
  const [films, setFilms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useSearchParams();
  const shelf = BOX_OFFICE.find((s) => s.id === search.get("category"));

  useEffect(() => {
    apiFetch("/api/collections").then((data) => setFilms(Array.isArray(data) ? data : [])).catch((error) => console.error("Failed to fetch collections:", error)).finally(() => setLoading(false));
  }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [shelf?.id]);

  const of = (id: string) => films.filter((f) => f.category === id && f.status !== "coming_soon");
  if (loading) return <div className="grid min-h-[70vh] place-items-center"><CinematicLoader size="lg" label="Box Office Opening" /></div>;

  if (shelf) return (
    <div className="space-y-8 pb-12 pt-4 md:space-y-12 md:pt-8">
      <div className="flex items-center gap-4 md:gap-6">
        <button onClick={() => setSearch({})} aria-label="رجوع لكل الأقسام" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-brand-card text-brand-dark transition-colors duration-200 hover:bg-brand-dark hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary md:h-14 md:w-14"><ArrowLeft className="h-6 w-6" /></button>
        <div>
          <h1 className="font-brand text-4xl font-black uppercase italic leading-none tracking-tighter text-brand-dark md:text-7xl">{shelf.title}</h1>
          <p dir="rtl" className="mt-2 text-left text-sm font-bold text-brand-dark/70 md:text-lg">{of(shelf.id).length} عالم تدخله</p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 md:gap-6 lg:grid-cols-4">
        {of(shelf.id).map((film) => (
          <Link key={film.id} to={filmLink(film.name)} className="group relative aspect-[2/3] overflow-hidden rounded-[1.25rem] bg-brand-dark focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-primary md:rounded-[1.75rem]">
            <Poster url={film.poster_url} width="w700" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none" />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-dark via-brand-dark/75 to-transparent p-4 pt-20 md:p-6 md:pt-28">
              <h2 className="font-brand text-lg font-black uppercase italic leading-tight tracking-tight text-white md:text-3xl">{film.name}</h2>
              <span dir="rtl" className="mt-2 inline-flex items-center gap-2 text-sm font-bold text-brand-light md:text-base">ادخل العالم <ArrowLeft className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-1" /></span>
            </div>
          </Link>
        ))}
      </div>
      {!of(shelf.id).length && <p dir="rtl" className="py-24 text-center text-lg font-bold text-brand-dark/70">لسه مفيش أفلام في القسم ده، جاية قريب.</p>}
    </div>
  );

  return (
    <div className="space-y-8 pb-12 pt-6 md:space-y-14 md:pt-10">
      <div className="text-center">
        <h1 className="font-brand text-5xl font-black uppercase italic tracking-tighter text-brand-dark md:text-8xl">Box <span className="text-brand-primary">Office</span></h1>
        <p dir="rtl" className="mt-4 text-base font-semibold text-brand-dark/70 md:text-xl">اختار نوعك، وادخل عالم الفيلم اللي بتحبه</p>
      </div>
      <div className="grid gap-4 md:grid-cols-3 md:gap-6">
        {BOX_OFFICE.map((slot, i) => {
          const own = of(slot.id), chosen = [settings.categoryImages?.[slot.image]].find((x) => x && x.length > 5 && !x.includes("images.unsplash.com")), posters = own.filter((f) => f.poster_url).slice(0, 3);
          return (
            <button key={slot.id} onClick={() => setSearch({ category: slot.id })}
              className={cn("group relative flex min-h-56 flex-col justify-end overflow-hidden rounded-[1.75rem] p-6 text-left focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-brand-primary md:min-h-[36rem] md:rounded-[2.5rem] md:p-9", LOOKS[i % LOOKS.length])}>
              {chosen
                ? <><Poster url={chosen} width="w1000" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105 motion-reduce:transition-none" /><span className="absolute inset-0 bg-gradient-to-t from-brand-dark via-brand-dark/30 to-transparent" /></>
                : <span className="absolute inset-y-0 right-0 grid w-1/2 place-items-center md:inset-x-0 md:bottom-40 md:w-auto">
                    {(posters.length === 3 ? posters : posters.slice(0, 1)).map((f, k, all) => <Poster key={f.id} url={f.poster_url} width="w500" className={cn("col-start-1 row-start-1 aspect-[2/3] w-20 rounded-xl object-cover shadow-xl transition-transform duration-500 ease-out motion-reduce:transition-none md:w-40 md:rounded-2xl lg:w-44", FAN[all.length === 3 ? k : 1])} />)}
                  </span>}
              <span className={cn("relative block", chosen && "text-white")}>
                <span className="block font-brand text-4xl font-black uppercase italic leading-none tracking-tighter md:text-5xl lg:text-6xl">{slot.title}</span>
                <span dir="rtl" className="mt-3 flex w-fit items-center gap-2 text-base font-bold md:text-lg">{slot.subtitle}<span className="opacity-80">({own.length})</span> <ArrowLeft className="h-5 w-5 transition-transform duration-200 group-hover:-translate-x-1" /></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
