import { useEffect, useRef, useState } from "react";
import { ProductCard } from "../components/ProductCard";
import { ProductSkeleton } from "../components/ProductSkeleton";
import { motion } from "motion/react";
import { Film, Loader2, Sparkles, Clapperboard, Shirt, Ticket, Coffee, GlassWater, Gift, BookOpen } from "lucide-react";
import { cn } from "../lib/utils";
import { apiFetch } from "../lib/api";
import { useNavigationType, useSearchParams } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { useMusic } from "../context/MusicContext";
import { NotebookOfferBanner } from "../components/NotebookOfferBanner";
import { BundlesBanner, LiveBanner } from "../components/BundlesBanner";
import { CuttingTable } from "../components/CuttingTable";
import { sectionScene } from "../components/StoreSections";
import { Live } from "../live/Live";
import type { LiveKind } from "../live/engine";
import { useNotebookOffer } from "../hooks/useNotebookOffer";
import { worldNamed } from "../worlds/worlds";
import { isClothing, isMood } from "../utils/clothing";

const CATEGORY_MAP: Record<string, { en: string; ar: string; icon: any }> = {
  "all": { en: "All Scenes", ar: "الكل", icon: Clapperboard },
  "bundles": { en: "Bundles & Packs", ar: "البندلز", icon: Gift },
  "posters": { en: "Posters", ar: "بوسترات", icon: Sparkles },
  "portraits": { en: "Posters", ar: "بوسترات", icon: Sparkles },
  "tshirts": { en: "T-Shirts & Hoodies", ar: "تيشيرتات وهوديز", icon: Shirt },
  "stickers": { en: "Stickers", ar: "استيكرات", icon: Ticket },
  "notebooks": { en: "Notebooks", ar: "نوت بوك", icon: BookOpen },
  "notebook": { en: "Notebooks", ar: "نوت بوك", icon: BookOpen },
  "mugs": { en: "Mugs", ar: "مجات", icon: Coffee },
  "water bottles": { en: "Water Bottles", ar: "حافظات مياه", icon: GlassWater },
  "wristbands": { en: "Wristbands", ar: "حظاظات", icon: Gift },
};

const getCategoryDetails = (cat: string) => {
  const normalized = cat.toLowerCase();
  if (CATEGORY_MAP[normalized]) return CATEGORY_MAP[normalized];
  return {
    en: cat.charAt(0).toUpperCase() + cat.slice(1),
    ar: cat,
    icon: Film
  };
};

/** How many products come at a time, and how many each list was showing when it was left. */
const PART = 24, SEEN = new Map<string, number>();

const filmTitle = (name: string) => worldNamed(name)?.name ?? name;

export function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const category = searchParams.get("category");
  const { settings } = useSettings();
  const { setTrack } = useMusic();

  const [products, setProducts] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const asked = searchParams.get("franchise"), selectedFranchise: string | null = asked && (collections.find((c) => filmTitle(c.name).toLowerCase() === filmTitle(asked).toLowerCase())?.name ?? asked);
  const setSelectedFranchise = (name: string | null) => setSearchParams((now) => { if (name) now.set("franchise", name); else now.delete("franchise"); return now; });
  const [selectedSubCollection, setSelectedSubCollection] = useState<
    string | null
  >(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [productsData, collectionsData] = await Promise.all([
          apiFetch("/api/products"),
          apiFetch("/api/collections"),
        ]);
        setProducts(productsData);
        setCollections(collectionsData);
      } catch (error) {
        console.error("Failed to fetch shop data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // A long list comes in parts. Coming back from a product finds as many as before.
  const view = searchParams.toString(), back = useNavigationType() === "POP";
  const [shown, setShown] = useState(() => (back && SEEN.get(view)) || PART);
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setShown((back && SEEN.get(view)) || PART); }, [view]);
  useEffect(() => { SEEN.set(view, shown); }, [shown]);

  // On a phone the chosen film or section may be further along its row.
  useEffect(() => {
    for (const on of document.querySelectorAll('[data-row] [aria-pressed="true"]')) {
      const row = on.closest("[data-row]")!, a = on.getBoundingClientRect(), b = row.getBoundingClientRect();
      row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: "instant" });
    }
  }, [view, loading]);

  // Update music when franchise changes
  useEffect(() => {
    if (selectedFranchise && collections.length > 0) {
      const currentCollection = collections.find(
        (c) => c.name === selectedFranchise,
      );
      if (currentCollection?.spotify_url) {
        setTrack(currentCollection.spotify_url);
      } else {
        setTrack(null);
      }
    } else if (!selectedFranchise) {
      setTrack(null);
    }
  }, [selectedFranchise, collections, setTrack]);

  const availableCollections = collections.filter(
    (c) => c.status !== "coming_soon",
  );

  // Dynamically extract all unique categories (genres) from all visible products in the database
  const activeProductCategories = Array.from(
    new Set(
      (Array.isArray(products) ? products : [])
        .filter((p) => !p.isHidden)
        .flatMap((p) => p.genres || [])
        .map((g) => g?.trim())
        .filter(Boolean)
    )
  );

  // Compile the tab options dynamically
  const categoryTabs = ["all", "bundles"];

  // Add posters if they exist
  if (products.some((p) => p.isGallery && !p.isHidden)) {
    categoryTabs.push("posters");
  }

  if (products.some((p) => !p.isHidden && isClothing(p))) categoryTabs.push("tshirts");

  // Add other dynamic categories (like Stickers, Mugs, Water Bottles, Wristbands)
  activeProductCategories.forEach((cat) => {
    const normalized = cat.toLowerCase();
    if (!CATEGORY_MAP[normalized] && (isMood(cat) || !products.some((p) => !p.isHidden && !p.isGallery && p.genres?.some((g: string) => g?.trim() === cat)))) return;
    if (
      normalized !== "posters" &&
      normalized !== "portraits" &&
      normalized !== "tshirts" &&
      normalized !== "t-shirts" &&
      normalized !== "hoodies"
    ) {
      if (!categoryTabs.includes(normalized)) {
        categoryTabs.push(normalized);
      }
    }
  });

  // Filter franchises based on category if needed
  const allFranchises =
    availableCollections
      .filter((col) => {
        if (!category || category === "all") return true;
        const normalizedCategory = category.toLowerCase();
        
        if (normalizedCategory === "portraits" || normalizedCategory === "posters") {
          return products.some((p) => p.franchise === col.name && p.isGallery && !p.isHidden);
        } else if (normalizedCategory === "tshirts") {
          return products.some((p) => p.franchise === col.name && !p.isHidden && isClothing(p));
        } else {
          return products.some((p) => 
            p.franchise === col.name && 
            !p.isHidden &&
            (Array.isArray(p.genres) ? p.genres : []).some(g => g?.trim().toLowerCase() === normalizedCategory)
          );
        }
      })
      .map((c) => c.name) || [];

  const comingSoonCollections = collections.filter(
    (c) => c.status === "coming_soon",
  );

  const currentCollection = selectedFranchise
    ? collections.find((c) => c.name === selectedFranchise)
    : null;
  const subCollections = currentCollection?.has_sub_collections
    ? currentCollection.sub_collections || []
    : [];

  const filteredProducts = (Array.isArray(products) ? products : []).filter(
    (p) => {
      if (p.isHidden) return false;

      const franchiseMatch = selectedFranchise
        ? p.franchise === selectedFranchise
        : true;
      const subCollectionMatch = selectedSubCollection
        ? p.subCollection === selectedSubCollection
        : true;

      // Category filtering
      let categoryMatch = true;
      const activeCategory = category || "all";
      if (activeCategory !== "all") {
        const normalizedCategory = activeCategory.toLowerCase();
        if (normalizedCategory === "portraits" || normalizedCategory === "posters") {
          categoryMatch = p.isGallery === true;
        } else if (normalizedCategory === "tshirts") {
          categoryMatch = isClothing(p);
        } else {
          // Dynamic category match
          categoryMatch = (Array.isArray(p.genres) ? p.genres : []).some(
            (g) => g?.trim().toLowerCase() === normalizedCategory
          );
        }
      }

      // Hide products if their collection is coming_soon
      const isAvailable = p.collectionStatus !== "coming_soon";

      return (
        franchiseMatch &&
        subCollectionMatch &&
        categoryMatch &&
        isAvailable
      );
    },
  );

  const details = category ? getCategoryDetails(category) : null;
  const pageTitle = details && category !== "all" ? details.ar : selectedFranchise && filmTitle(selectedFranchise);

  return (
    <>
      <div
        className={cn(
          "space-y-12 pb-24 min-h-screen md:p-6 relative transition-colors duration-500",
          "bg-white text-brand-dark",
        )}
      >
        <div className={cn("text-center", "pt-6 md:pt-12")}>
          <h1 dir={pageTitle ? "auto" : "ltr"} className={cn("font-brand font-black text-brand-dark", pageTitle ? "text-4xl leading-snug md:text-7xl md:leading-snug" : "text-5xl uppercase italic tracking-tighter md:text-8xl")}>
            {pageTitle ?? <>The <span className="text-brand-primary underline decoration-8 underline-offset-[12px]">Stage</span></>}
          </h1>
          <p dir="rtl" className="mx-auto mt-4 max-w-xl text-base font-semibold text-brand-dark/70 md:mt-8 md:text-lg">{loading ? "لحظة واحدة" : <>{filteredProducts.length} منتج. اختار الفيلم أو القسم اللي بتحبه</>}</p>
        </div>

        {loading ? (
          <div className="space-y-10">
            {/* Skeletons Grid */}
            <div className="store-wall grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductSkeleton key={i} />
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-8 md:gap-10">
            {/* Filters */}
            <div className="flex flex-col gap-8">
              {/* Shop by Universe */}
              <div dir="rtl" className="space-y-4">
                <h2 className="flex items-center gap-2 text-xl font-black text-brand-dark"><Clapperboard className="h-5 w-5 text-brand-primary" /> اختار الفيلم</h2>
                <div data-row className="flex overflow-x-auto no-scrollbar gap-3 md:gap-4 pb-4 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap">
                  <button onClick={() => setSelectedFranchise(null)} aria-pressed={!selectedFranchise} className={cn("min-h-11 shrink-0 whitespace-nowrap rounded-full px-5 text-sm font-black transition-colors duration-200 md:px-7", !selectedFranchise ? "bg-brand-dark text-white" : "bg-brand-card text-brand-dark/80 hover:bg-brand-light hover:text-brand-dark")}>كل الأفلام</button>
                  {allFranchises.map((franchise) => (
                    <button key={franchise} dir="ltr" aria-pressed={selectedFranchise === franchise} onClick={() => { setSelectedFranchise(franchise); setSelectedSubCollection(null); }} className={cn("min-h-11 shrink-0 whitespace-nowrap rounded-full px-5 text-sm font-black transition-colors duration-200 md:px-7", selectedFranchise === franchise ? "bg-brand-dark text-white" : "bg-brand-card text-brand-dark/80 hover:bg-brand-light hover:text-brand-dark")}>{filmTitle(franchise)}</button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub-Collections Filter */}
            {subCollections.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <div className="flex overflow-x-auto no-scrollbar gap-2 md:gap-3 pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap flex-nowrap shrink-0 items-center">
                  <button
                    onClick={() => setSelectedSubCollection(null)}
                    className={cn(
                      "shrink-0 rounded-full px-5 min-h-11 text-sm font-black transition-colors",
                      selectedSubCollection === null
                        ? "bg-brand-primary text-white shadow-md"
                        : "bg-gray-100 text-brand-dark/60 shadow-sm hover:bg-gray-200",
                    )}
                  >
                    كل <bdi>{selectedFranchise}</bdi>
                  </button>
                  {subCollections.map((sub: string) => (
                    <button
                      key={sub}
                      onClick={() => setSelectedSubCollection(sub)}
                      className={cn(
                        "shrink-0 rounded-full px-5 min-h-11 text-sm font-black transition-colors",
                        selectedSubCollection === sub
                          ? "bg-brand-primary text-white shadow-md"
                          : "bg-gray-100 text-brand-dark/60 shadow-sm hover:bg-gray-200",
                      )}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Dynamic Cinematic Category Carousel */}
            <div className="flex flex-col items-center gap-2 pt-6 md:gap-4 md:py-8 border-t border-gray-100">
              <h2 dir="rtl" className="font-brand text-xl font-black text-brand-dark md:text-2xl">تصفّح حسب القسم</h2>
              <div data-live-clip className="relative w-full overflow-hidden">
                <div data-row className="flex overflow-x-auto no-scrollbar py-3">
                <div className="mx-auto flex w-max gap-3 px-2 md:gap-4">
                  {categoryTabs.map((catKey) => {
                    const details = getCategoryDetails(catKey);
                    const Icon = details.icon;
                    const scene = sectionScene(catKey, products);
                    const isTabActive = (category || "all").toLowerCase() === catKey.toLowerCase() || (catKey === "posters" && category === "portraits");

                    return (
                      <button
                        key={catKey}
                        data-live-area
                        aria-pressed={isTabActive}
                        onClick={() => {
                          const params: any = {};
                          if (selectedFranchise) params.franchise = selectedFranchise;
                          if (catKey !== "all") params.category = catKey;
                          setSearchParams(params);
                        }}
                        className={cn(
                          "relative shrink-0 rounded-2xl px-4 py-3 flex flex-col items-center justify-center gap-1.5 min-w-[8rem] md:min-w-[10rem] transition duration-500 shadow-sm border snap-align-start",
                          isTabActive ? "bg-brand-dark text-white border-brand-dark scale-105" : "bg-brand-card text-brand-dark/75 border-transparent hover:bg-brand-light hover:text-brand-dark"
                        )}
                      >
                        {isTabActive && (
                          <motion.div
                            layoutId="activeCategoryTab"
                            className="absolute inset-0 -z-10 rounded-2xl bg-brand-dark"
                            transition={{
                              type: "spring",
                              bounce: 0.15,
                              duration: 0.5,
                            }}
                          />
                        )}
                        {scene
                          ? <Live kind={scene.kind} pictures={scene.pictures.slice(0, scene.kind === "poster" ? 1 : 3)} seed={catKey} className="h-20 w-24 md:h-28 md:w-32" />
                          : <span className="grid h-20 place-items-center md:h-28"><Icon className={cn("h-10 w-10 md:h-12 md:w-12", isTabActive ? "text-brand-primary" : "text-brand-dark/60")} /></span>}
                        <div className="relative z-30 text-center w-full px-1">
                          <span className="block truncate whitespace-nowrap text-sm font-black md:text-base">{details.ar}</span>
                        </div>
                      </button>
                    );
                  })}
                </div></div>
              </div>
            </div>

            {/* The ways to build something of your own: bundles and sticker sheets */}
            {["", "bundles", "stickers"].includes((category || "").toLowerCase()) && (
              <div className={cn("grid gap-4 md:gap-6", !category && "max-md:order-last lg:grid-cols-2")}>
                {(category || "").toLowerCase() !== "stickers" && (
                  <BundlesBanner compact={!category} title="البندلز: بوستر ونوت بوك واستيكرات مع بعض" text="اختار كل قطعة في البندل بنفسك، خطوة بخطوة" action="شوف البندلز" />
                )}
                {(category || "").toLowerCase() !== "bundles" && (
                  <LiveBanner compact={!category} to="/create-your-sheet" live={sectionScene("create-your-sheet", products) as { kind: LiveKind; pictures: string[] } | null} title="مش عايز تتعب في الترتيب؟ اعمل شيتك بنفسك دلوقتي" text="اختار الاستيكرات المفضلة ليك، ورتبها بنفسك أو سيب الترتيب التلقائي يجهزلك الشيت" action="اصنع شيتك الآن" />
                )}
              </div>
            )}

            {["notebooks", "notebook", "stickers"].includes((category || "").toLowerCase()) && <CuttingTable products={products} />}

            {/* Notebook Special 1-Week Offer Banner */}
            {((category || "").toLowerCase() === "notebooks" || (category || "").toLowerCase() === "notebook") && (
              <div className="my-4">
                <NotebookOfferBanner />
              </div>
            )}

            {/* Products Grid. Bundles are put together on their own page, so an empty list says nothing here. */}
            <div hidden={(category || "").toLowerCase() === "bundles" && !filteredProducts.length} className="store-wall grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
              {filteredProducts.length > 0 ? (
                filteredProducts.slice(0, shown).map((product, i) => <ProductCard key={product.id} product={product} priority={i < 4} />)
              ) : (
                <div dir="rtl" className="col-span-full py-12 text-center">
                  <p className="text-lg font-bold text-brand-dark/80">مفيش منتجات بالاختيارات دي لسه.</p>
                  <button onClick={() => setSearchParams({})} className="film-button mt-5 bg-brand-dark text-white hover:bg-brand-primary">شيل الاختيارات</button>
                </div>
              )}
            </div>
            {filteredProducts.length > shown && (
              <button dir="rtl" onClick={() => setShown(shown + PART)} className="film-button mx-auto justify-center bg-brand-dark text-white hover:bg-brand-primary">شوف كمان <span className="tabular-nums opacity-75">({filteredProducts.length - shown})</span></button>
            )}

            {/* Coming Soon Section */}
            {comingSoonCollections.length > 0 && (
              <div className="pt-24 border-t border-gray-100">
                <div className="flex flex-col items-center text-center mb-16">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    className="mb-4 flex items-center gap-2 px-4 py-1 rounded-full bg-brand-light/50 text-brand-dark"
                  >
                    <Clapperboard className="h-4 w-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">
                      Production Phase
                    </span>
                  </motion.div>
                  <h2 className="font-brand text-5xl md:text-7xl font-black uppercase tracking-tighter italic text-brand-dark mb-4">
                    Coming <span className="text-brand-primary">Soon</span>
                  </h2>
                  <div className="h-1 w-24 bg-brand-primary rounded-full mb-6" />
                  <p className="text-brand-dark/40 text-xs md:text-sm uppercase tracking-[0.2em] font-bold max-w-md">
                    The director's cut is currently in the editing room. Get
                    ready for the next drop.
                  </p>
                </div>

                <div className="relative mt-12 mb-24">
                  {/* Film Strip Background */}
                  <div className="absolute inset-0 bg-[#2a2a2a] rounded-[3rem] -z-20" />

                  {/* Film Strip Holes (Top) */}
                  <div className="absolute -top-3 left-0 w-full flex justify-around px-4 md:px-8 pointer-events-none z-10">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div
                        key={`top-${i}`}
                        className="h-4 w-5 md:h-6 md:w-8 rounded-sm bg-white shadow-inner"
                      />
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12 py-16 md:py-20 bg-[#8c8c8c] rounded-[3rem] px-6 md:px-12 border-y-8 border-[#2a2a2a] shadow-2xl relative z-0 overflow-hidden">
                    {/* Subtle noise texture for the grey background */}
                    <div
                      className="absolute inset-0 opacity-10 pointer-events-none mix-blend-overlay"
                      style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.8' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)'/%3E%3C/svg%3E")`,
                      }}
                    ></div>

                    {comingSoonCollections.map((col, i) => (
                      <motion.div
                        key={col.id}
                        initial={{ opacity: 0, y: 30 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: i * 0.15, duration: 0.6 }}
                        className="group relative flex justify-center"
                      >
                        <div className="relative w-full max-w-[280px] aspect-[2/3] rounded-[2rem] overflow-hidden shadow-2xl bg-brand-dark border-[6px] border-white">
                          <img
                            src={col.poster_url}
                            alt={col.name}
                            className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-105 opacity-90"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                          />

                          {/* Overlay Content */}
                          <div className="absolute inset-0 flex flex-col items-center justify-end p-6 text-center bg-gradient-to-t from-black/90 via-black/40 to-transparent">
                            <h3 className="text-2xl md:text-3xl font-black uppercase tracking-tighter text-white italic mb-2 drop-shadow-lg">
                              {col.name}
                            </h3>
                            <p className="text-white/60 text-[10px] uppercase tracking-widest font-bold max-w-xs line-clamp-2 mb-6 hidden group-hover:block transition">
                              {col.description}
                            </p>

                            <div className="w-full h-1.5 bg-white/20 rounded-full overflow-hidden mb-3">
                              <motion.div
                                initial={{ width: "0%" }}
                                whileInView={{ width: "75%" }}
                                transition={{
                                  duration: 2,
                                  delay: i * 0.1 + 0.5,
                                }}
                                className="h-full bg-brand-primary"
                              />
                            </div>
                            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-white">
                              75% Rendered
                            </span>
                          </div>

                          {/* REC Indicator */}
                          <div className="absolute top-4 right-4 flex items-center gap-2 bg-black/60 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 shadow-lg">
                            <div className="h-2 w-2 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_rgba(239,68,68,0.8)]" />
                            <span className="text-[8px] font-mono font-bold tracking-widest text-white">
                              REC
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {/* Film Strip Holes (Bottom) */}
                  <div className="absolute -bottom-3 left-0 w-full flex justify-around px-4 md:px-8 pointer-events-none z-10">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <div
                        key={`bottom-${i}`}
                        className="h-4 w-5 md:h-6 md:w-8 rounded-sm bg-white shadow-inner"
                      />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
