import { lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Play } from "lucide-react";
import { ProductCard } from "../components/ProductCard";
import { ProductSkeleton } from "../components/ProductSkeleton";
import { useMusic } from "../context/MusicContext";
import { FilmStage, canRender3D, priceText, productByPicture, type FilmSceneProps } from "../film/FilmStage";
import { useBleed } from "../film/bleed";
import { sinceBoot, useBootOver } from "../film/boot";
import { speedOf } from "../film/pace";
import { BANNERS } from "../film/winter";
import { apiFetch } from "../lib/api";
import { cn, getImageUrl } from "../lib/utils";
import { WORLDS, kindOf, worldNamed, worldOf, type World } from "../worlds/worlds";

const WinterScene = lazy(() => import("../film/WinterScene"));

/** How many pieces the show stops at. The rest hang on the wall below it. */
const STOPS = 6;
const isPoster = (p: any) => Boolean(p.isGallery) || (kindOf(p) === "garment" && Number(p.price) < 300);
const isHoodie = (p: any) => kindOf(p) === "garment" && !isPoster(p) && Number(p.price) >= 550;
const KINDS = [
  { id: "all", label: "الكل", test: () => true },
  { id: "tees", label: "تيشيرتات", test: (p: any) => kindOf(p) === "garment" && !isPoster(p) && !isHoodie(p) },
  { id: "hoodies", label: "هوديز", test: isHoodie },
  { id: "posters", label: "بوسترات", test: isPoster },
  { id: "notebooks", label: "نوت بوك", test: (p: any) => kindOf(p) === "notebook" },
  { id: "stickers", label: "استيكرات", test: (p: any) => kindOf(p) === "sticker" },
];
const mainPicture = (p: any) => p?.images?.main || p?.image || "";

/** Garments first, one of each design, then posters. */
function cast(products: any[], world: World) {
  if (world.id === "game-of-thrones") return BANNERS.map((b) => productByPicture(products, b.drive)).filter(Boolean);
  const seen = new Set<string>(), once = products.filter((p) => { const key = mainPicture(p); return key && !seen.has(key) && seen.add(key); });
  const wear = once.filter((p) => kindOf(p) === "garment" && !isPoster(p)), rest = once.filter((p) => !wear.includes(p));
  const picked = [...wear, ...rest].slice(0, STOPS);
  return picked;
}

/** The first frame of the show as a picture, there at once. The 3D takes over from exactly this spot. */
function FirstFrame({ id, born }: { id: string; born: number }) {
  // The camera settles from the first moment on, also when this picture is put up a second time.
  const [animationDelay] = useState(() => `${born - performance.now()}ms`);
  return <picture><source media="(max-aspect-ratio: 85/100)" srcSet={`/worlds/${id}.webp`} /><img src={`/worlds/${id}-wide.webp`} alt="" fetchPriority="high" style={{ animationDelay }} className="world-first absolute inset-0 h-full w-full object-cover" /></picture>;
}
/** The moment before its products are known. */
function Air({ children }: { children: React.ReactNode }) { const box = useRef<HTMLDivElement>(null), bleed = useBleed(box); useLayoutEffect(() => { document.body.classList.toggle("in-film", canRender3D()); return () => document.body.classList.remove("in-film"); }, []); return <div ref={box} data-open="false" className="relative overflow-hidden bg-(--world)" style={{ height: "100svh", ...bleed }}>{children}</div>; }

export function FilmWorld() {
  const { film } = useParams();
  const world = WORLDS.find((w) => w.id === film);
  return world ? <Place key={world.id} world={world} /> : <Navigate to="/box-office" replace />;
}

function Place({ world }: { world: World }) {
  const [born] = useState(() => performance.now() - sinceBoot());
  useBootOver();
  const navigate = useNavigate();
  const { setTrack } = useMusic();
  const [products, setProducts] = useState<any[] | null>(null);
  const [collection, setCollection] = useState<any>(null);
  const [kind, setKind] = useState("all");
  const [part, setPart] = useState<string | null>(null);

  // The place itself does not depend on the products, so nobody waits for one before asking for the other.
  const code = useMemo(() => (world.id === "game-of-thrones" ? null : Promise.all([import("../worlds/WorldScene"), world.set()])), [world]);
  useEffect(() => {
    let gone = false;
    apiFetch("/api/products")
      .then((data) => !gone && setProducts((Array.isArray(data) ? data : []).filter((p) => worldOf(p) === world && !p.isHidden && p.collectionStatus !== "coming_soon")))
      .catch((error) => { console.error("Failed to load the film's products:", error); if (!gone) setProducts([]); });
    apiFetch("/api/collections").then((list) => !gone && setCollection((Array.isArray(list) ? list : []).find((c) => worldNamed(c.name) === world) ?? null)).catch(() => {});
    return () => { gone = true; };
  }, [world]);
  useEffect(() => { if (collection) setTrack(collection.spotify_url || null); }, [collection, setTrack]);

  const stops = useMemo(() => cast(products ?? [], world), [products, world]);
  const found = useRef(stops);
  found.current = stops;
  const Scene = useMemo(() => {
    const open = (i: number) => { const product = found.current[i]; if (product) navigate(`/product/${product.id}`); };
    if (world.id === "game-of-thrones") return (props: FilmSceneProps) => <WinterScene {...props} onOpen={open} />;
    const pieces = stops.map((p) => ({ picture: mainPicture(p), kind: isPoster(p) ? "poster" as const : kindOf(p) }));
    const WorldScene = lazy(async () => {
      const [{ default: Any }, { default: set }] = await code!;
      return { default: (props: FilmSceneProps) => <Any {...props} set={set} after={world.after} pieces={pieces} onOpen={open} /> };
    });
    return WorldScene;
  }, [world, code, stops, navigate]);

  const n = Math.max(1, stops.length), after = world.after ?? 0, end = n + after + (world.id === "game-of-thrones" ? 2.35 : 1.7), out = n + after + (world.id === "game-of-thrones" ? 1.88 : 1.3);
  const sceneAt = useCallback((at: number) => (at < 0.5 ? 0 : Math.min(n + 1, Math.round(at))), [n]);
  // Past the last stop it goes faster and faster into the light.
  const speedAt = useMemo(() => { const walk = speedOf(world.pace, n), last = n + after + 0.95; return (at: number) => walk(at) * (1 + Math.max(0, at - last) * 4); }, [world, n, after]);
  const chapters = useMemo(() => [{ at: 0, label: "البداية" }, ...stops.map((p, i) => ({ at: i + 1, label: String(p.title).trim() })), ...(after ? [{ at: n + after, label: world.inside ?? "جوه" }] : [])], [stops, after, n, world]);

  const toProducts = () => document.getElementById("film-products")?.scrollIntoView({ behavior: "smooth" });
  const all = products ?? [], parts: any[] = collection?.has_sub_collections ? collection.sub_collections ?? [] : [];
  const kinds = KINDS.filter((k) => all.some(k.test));
  const shown = all.filter(KINDS.find((k) => k.id === kind)!.test).filter((p) => !part || p.subCollection === part);
  const pill = (on: boolean) => cn("rounded-full px-5 py-2.5 text-sm font-bold transition-colors", on ? "bg-brand-dark text-white" : "bg-brand-card text-brand-dark hover:bg-brand-light");
  const deep = world.deep ?? (world.pale ? "#ffffff" : world.back);

  return (
    <>
      <div style={{ "--world": world.back } as React.CSSProperties}>
        {products === null ? <Air><FirstFrame id={world.id} born={born} /></Air> : (
          <FilmStage
            key={n} label={`عالم ${world.name}`} className={world.pale ? "bg-(--world) text-brand-dark film-on-light" : "bg-(--world) text-white"}
            length={end} whiteFrom={out} chapters={chapters} sceneAt={sceneAt} speedAt={speedAt} stillFor={1} onSkip={toProducts} Scene={Scene}
            still={<><FirstFrame id={world.id} born={born} />{!canRender3D() && <div className="relative grid h-full place-items-center pb-[20svh]">{stops[0] && <img src={world.id === "game-of-thrones" ? BANNERS[0].image : getImageUrl(mainPicture(stops[0]), "w800")} alt="" referrerPolicy="no-referrer" className="w-[min(70vw,28rem)]" />}</div>}</>}
            intro={(play) => (
              <>
                {world.deep && <div className="pointer-events-none absolute inset-x-0 -bottom-28 -z-10 h-[24rem] md:-bottom-24 md:h-[17rem]" style={{ background: `linear-gradient(to top, ${deep}, color-mix(in srgb, ${deep} 72%, transparent) 40%, transparent)` }} />}
                <div className="space-y-2">
                  <h1 dir="ltr" className={cn("font-brand text-[1.9rem] font-black leading-[1.15] text-right md:text-5xl", play && "max-md:sr-only")}>{world.name}</h1>
                  <p className="font-bold md:text-xl">{world.line}</p>
                </div>
                <div className="pointer-events-auto flex flex-wrap gap-3">
                  {play && <button onClick={play} className="film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark"><Play className="h-5 w-5 fill-current" /> ابدأ العرض</button>}
                  <button onClick={toProducts} className="film-button bg-white text-brand-dark hover:bg-brand-dark hover:text-white">شوف كل القطع</button>
                </div>
              </>
            )}
            caption={(scene) => {
              const product = stops[scene - 1];
              if (!product) return null;
              return (<>
                <div className="film-enter pointer-events-none absolute inset-x-0 bottom-0 h-[42%] md:h-[27%]" style={{ background: `linear-gradient(to top, ${deep}, color-mix(in srgb, ${deep} 70%, transparent) 36%, transparent)` }} />
                <div className="film-caption film-enter">
                  <div className="space-y-1">
                    <p dir="ltr" className="line-clamp-2 font-brand text-2xl font-black leading-tight text-right md:max-w-[46vw] md:text-4xl">{product.title.trim()}</p>
                    <p className="text-xl font-bold md:text-2xl">{priceText(product)}</p>
                  </div>
                  <Link to={`/product/${product.id}`} className="film-button bg-brand-primary text-white hover:bg-white hover:text-brand-dark">شوف القطعة <ArrowLeft className="h-5 w-5" /></Link>
                </div>
              </>);
            }}
          />
        )}
      </div>
      <section id="film-products" dir="rtl" className="relative scroll-mt-20 space-y-6 pt-16 pb-24 md:scroll-mt-24 md:space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <h2 className="font-brand text-3xl font-black text-brand-dark md:text-5xl">كل قطع <bdi>{world.name}</bdi></h2>
          <div className="flex flex-wrap gap-2">
            {kinds.length > 2 && kinds.map((k) => (
              <button key={k.id} onClick={() => setKind(k.id)} aria-pressed={kind === k.id} className={pill(kind === k.id)}>{k.label} <span className="tabular-nums">{all.filter(k.test).length}</span></button>
            ))}
            {parts.map((p) => { const name = typeof p === "string" ? p : p.name; return <button key={name} onClick={() => setPart(part === name ? null : name)} aria-pressed={part === name} className={pill(part === name)}>{name}</button>; })}
          </div>
        </div>
        <div dir="ltr" className="store-wall grid grid-cols-2 lg:grid-cols-4">
          {products === null ? Array.from({ length: 8 }, (_, i) => <ProductSkeleton key={i} />) : shown.map((product) => <ProductCard key={product.id} product={product} />)}
        </div>
        {products && !shown.length && <p className="py-10 text-center text-lg font-bold text-brand-dark">لسه مفيش قطع هنا</p>}
      </section>
    </>
  );
}
