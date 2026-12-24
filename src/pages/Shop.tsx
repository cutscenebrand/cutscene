import { useState, useEffect } from "react";
import { ProductCard } from "../components/ProductCard";
import { ProductSkeleton } from "../components/ProductSkeleton";
import { motion } from "motion/react";
import { Film, Loader2, Sparkles, Clapperboard, Shirt, Ticket, Coffee, GlassWater, Gift, HelpCircle, BookOpen } from "lucide-react";
import { cn } from "../lib/utils";
import { apiFetch } from "../lib/api";
import { useSearchParams, Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { useMusic } from "../context/MusicContext";
import { ThemeEffect, InlineQuote } from "../components/effects/ThemeEffect";
import { NotebookOfferBanner } from "../components/NotebookOfferBanner";
import { useNotebookOffer } from "../hooks/useNotebookOffer";

const CATEGORY_MAP: Record<string, { en: string; ar: string; icon: any }> = {
  "all": { en: "All Scenes", ar: "الكل", icon: Clapperboard },
  "bundles": { en: "Bundles & Packs", ar: "البندلات والتوفير 🎁", icon: Gift },
  "posters": { en: "Posters", ar: "بوسترات", icon: Sparkles },
  "portraits": { en: "Posters", ar: "بوسترات", icon: Sparkles },
  "tshirts": { en: "T-Shirts & Hoodies", ar: "تيشيرتات وهوديز", icon: Shirt },
  "stickers": { en: "Stickers", ar: "استيكرات", icon: Ticket },
  "notebooks": { en: "Notebooks", ar: "نوت بوك 🔥", icon: BookOpen },
  "notebook": { en: "Notebooks", ar: "نوت بوك 🔥", icon: BookOpen },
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
    icon: HelpCircle
  };
};

export function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialFranchise = searchParams.get("franchise");
  const category = searchParams.get("category");
  const { settings } = useSettings();
  const { setTrack } = useMusic();

  const [products, setProducts] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFranchise, setSelectedFranchise] = useState<string | null>(
    initialFranchise,
  );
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

  // Update URL when franchise changes
  useEffect(() => {
    const params: any = {};
    if (selectedFranchise) params.franchise = selectedFranchise;
    if (category) params.category = category;
    setSearchParams(params);
  }, [selectedFranchise, setSearchParams, category]);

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

  // Add clothes (T-Shirts) if they exist
  if (
    products.some(
      (p) =>
        !p.isGallery &&
        !p.isHidden &&
        (!p.genres ||
          p.genres.length === 0 ||
          p.genres.some(
            (g) =>
              g.toLowerCase() === "t-shirts" ||
              g.toLowerCase() === "tshirts" ||
              g.toLowerCase() === "hoodies"
          ))
    )
  ) {
    categoryTabs.push("tshirts");
  }

  // Add other dynamic categories (like Stickers, Mugs, Water Bottles, Wristbands)
  activeProductCategories.forEach((cat) => {
    const normalized = cat.toLowerCase();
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
          return products.some((p) => p.franchise === col.name && !p.isGallery && !p.isHidden && (!p.genres || p.genres.length === 0 || p.genres.some(g => g.toLowerCase() === "tshirts" || g.toLowerCase() === "t-shirts" || g.toLowerCase() === "hoodies")));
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
          categoryMatch = !p.isGallery && (!p.genres || p.genres.length === 0 || p.genres.some(g => g.toLowerCase() === "tshirts" || g.toLowerCase() === "t-shirts" || g.toLowerCase() === "hoodies" || g.toLowerCase() === "t-shirt" || g.toLowerCase() === "hoodie"));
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
  const pageTitle =
    category === "portraits" || category === "posters"
      ? "The Gallery"
      : category === "tshirts"
        ? "Now Showing"
        : details
          ? details.en
          : "The Shop";
  const pageSubtitle =
    category === "portraits" || category === "posters"
      ? "Limited edition cinematic posters for your sanctuary."
      : category === "tshirts"
        ? "Find your cinematic fit by vibe or universe."
        : details
          ? `Premium custom-crafted ${details.en.toLowerCase()} for your collection.`
          : "Find your cinematic fit by vibe or universe.";

  return (
    <>
      <ThemeEffect franchise={selectedFranchise} />
      <div
        className={cn(
          "space-y-12 pb-24 min-h-screen p-6 relative z-10 transition-colors duration-500",
          selectedFranchise ? "bg-transparent" : "bg-white text-brand-dark",
        )}
      >
        {!selectedFranchise && (
          <div className="flex flex-col items-center text-center space-y-4 pt-12 md:pt-20">
            <h1 className="font-brand text-5xl md:text-8xl font-black italic tracking-tighter text-brand-dark">
              THE{" "}
              <span className="text-brand-primary underline decoration-8 underline-offset-[12px]">
                STAGE
              </span>
            </h1>
            <p className="text-[10px] md:text-sm font-black uppercase tracking-[0.6em] text-brand-dark/20 ml-[0.6em]">
              Premium Original Wear & Cinema Art
            </p>
          </div>
        )}

        <div
          className={cn(
            "flex items-center gap-3 border-b pb-6 transition-colors duration-500",
            selectedFranchise ? "border-white/5" : "border-gray-100",
          )}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-primary/10 text-brand-primary">
            {category === "portraits" ? (
              <Sparkles className="h-6 w-6" />
            ) : (
              <Film className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="font-brand text-4xl font-black uppercase tracking-tight text-brand-dark italic">
              {pageTitle}
            </h1>
            <p className="text-brand-dark/60 text-sm uppercase tracking-widest">
              {pageSubtitle}
            </p>
          </div>
        </div>

        {loading ? (
          <div className="space-y-10">
            {/* Skeletons Grid */}
            <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 pt-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <ProductSkeleton key={i} />
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Filters */}
            <div className="flex flex-col gap-8">
              {/* Shop by Universe */}
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-brand-dark">
                  <Clapperboard className="h-5 w-5 text-brand-primary" />
                  <h2 className="font-brand text-xl font-black uppercase tracking-widest italic">
                    {category === "portraits"
                      ? "Browse Gallery by Universe"
                      : "Shop by Universe"}
                  </h2>
                </div>
                <div className="flex overflow-x-auto no-scrollbar gap-3 md:gap-4 pb-4 -mx-6 px-6 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap">
                  <button
                    onClick={() => setSelectedFranchise(null)}
                    className={cn(
                      "shrink-0 rounded-full px-6 py-3 md:px-8 md:py-3.5 text-[10px] md:text-sm font-black uppercase tracking-[0.2em] italic whitespace-nowrap transition-all duration-500",
                      selectedFranchise === null
                        ? selectedFranchise
                          ? "bg-white text-brand-dark shadow-xl scale-105"
                          : "bg-brand-dark text-white shadow-xl scale-105"
                        : selectedFranchise
                          ? "bg-white/10 text-white/40 border border-white/5 backdrop-blur-md hover:bg-white/20 hover:text-white"
                          : "bg-black/5 text-brand-dark/40 border border-black/5 hover:bg-black/10 hover:text-brand-dark/60",
                    )}
                  >
                    {category === "portraits" ? "All Posters" : "All Universes"}
                  </button>
                  {allFranchises.map((franchise) => (
                    <button
                      key={franchise as string}
                      onClick={() => {
                        setSelectedFranchise(franchise as string);
                        setSelectedSubCollection(null);
                      }}
                      className={cn(
                        "shrink-0 rounded-full px-6 py-3 md:px-8 md:py-3.5 text-[10px] md:text-sm font-black uppercase tracking-[0.2em] italic whitespace-nowrap transition-all duration-500",
                        selectedFranchise === franchise
                          ? selectedFranchise
                            ? "bg-white text-brand-dark shadow-xl scale-105 ring-2 ring-brand-primary/50"
                            : "bg-brand-dark text-white shadow-xl scale-105 ring-2 ring-brand-primary/50"
                          : selectedFranchise
                            ? "bg-white/10 text-white/40 border border-white/5 backdrop-blur-md hover:bg-white/20 hover:text-white"
                            : "bg-black/5 text-brand-dark/40 border border-black/5 hover:bg-black/10 hover:text-brand-dark/60",
                      )}
                    >
                      {franchise as string}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub-Collections Filter */}
            {subCollections.length > 0 && (
              <div className="pt-4 border-t border-gray-100">
                <div className="flex overflow-x-auto no-scrollbar gap-2 md:gap-3 pb-2 -mx-6 px-6 sm:mx-0 sm:px-0 sm:pb-0 sm:flex-wrap flex-nowrap shrink-0 items-center">
                  <button
                    onClick={() => setSelectedSubCollection(null)}
                    className={cn(
                      "shrink-0 rounded-full px-4 py-2 md:px-5 md:py-2.5 text-[10px] md:text-xs font-black uppercase tracking-widest transition-all",
                      selectedSubCollection === null
                        ? "bg-brand-primary text-white shadow-md"
                        : "bg-gray-100 text-brand-dark/60 shadow-sm hover:bg-gray-200",
                    )}
                  >
                    All {selectedFranchise}
                  </button>
                  {subCollections.map((sub: string) => (
                    <button
                      key={sub}
                      onClick={() => setSelectedSubCollection(sub)}
                      className={cn(
                        "shrink-0 rounded-full px-4 py-2 md:px-5 md:py-2.5 text-[10px] md:text-xs font-black uppercase tracking-widest transition-all",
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

            {/* Inline Quote */}
            <InlineQuote franchise={selectedFranchise} />

            {/* Dynamic Cinematic Category Carousel */}
            <div className="flex flex-col items-center gap-4 py-8 border-t border-gray-100 dark:border-white/5">
              <p className="text-[10px] font-black uppercase tracking-[0.3em] text-brand-dark/40 dark:text-white/40">
                Browse by Category / تصفح حسب التصنيف
              </p>
              <div className="relative w-full overflow-hidden">
                {/* Left/Right soft edge-fade indicator overlays on mobile */}
                <div className="absolute left-0 top-0 bottom-4 w-6 bg-gradient-to-r from-white dark:from-brand-dark to-transparent pointer-events-none z-20 md:hidden" />
                <div className="absolute right-0 top-0 bottom-4 w-6 bg-gradient-to-l from-white dark:from-brand-dark to-transparent pointer-events-none z-20 md:hidden" />

                <div className="flex overflow-x-auto no-scrollbar gap-3 md:gap-4 pb-4 -mx-6 px-6 md:mx-0 md:px-0 w-full justify-start md:justify-center scroll-smooth snap-x snap-mandatory">
                  {categoryTabs.map((catKey) => {
                    const details = getCategoryDetails(catKey);
                    const Icon = details.icon;
                    const isTabActive = (category || "all").toLowerCase() === catKey.toLowerCase() || (catKey === "posters" && category === "portraits");

                    return (
                      <button
                        key={catKey}
                        onClick={() => {
                          const params: any = {};
                          if (selectedFranchise) params.franchise = selectedFranchise;
                          if (catKey !== "all") params.category = catKey;
                          setSearchParams(params);
                        }}
                        className={cn(
                          "relative shrink-0 rounded-2xl px-4 py-3 flex flex-col items-center justify-center gap-1.5 min-w-[115px] h-[88px] md:min-w-[130px] md:h-[102px] transition-all duration-500 shadow-sm border snap-align-start",
                          isTabActive
                            ? selectedFranchise
                              ? "bg-white text-brand-dark border-white scale-105 shadow-lg shadow-white/15"
                              : "bg-brand-dark text-white border-brand-dark scale-105 shadow-lg shadow-brand-dark/15"
                            : selectedFranchise
                              ? "bg-white/5 text-white/50 border-white/5 hover:bg-white/10 hover:text-white"
                              : "bg-gray-50/80 text-brand-dark/50 border-gray-100/80 hover:bg-gray-100 hover:text-brand-dark/80"
                        )}
                      >
                        {isTabActive && (
                          <motion.div
                            layoutId="activeCategoryTab"
                            className={cn(
                              "absolute inset-0 rounded-2xl -z-10",
                              selectedFranchise ? "bg-white" : "bg-brand-dark"
                            )}
                            transition={{
                              type: "spring",
                              bounce: 0.15,
                              duration: 0.5,
                            }}
                          />
                        )}
                        <Icon className={cn(
                          "h-5.5 w-5.5 transition-transform duration-300 group-hover:scale-110",
                          isTabActive
                            ? "text-brand-primary"
                            : selectedFranchise
                              ? "text-white/35"
                              : "text-brand-dark/35"
                        )} />
                        <div className="text-center w-full px-1">
                          <span className="block text-[9.5px] md:text-xs font-black uppercase tracking-wider whitespace-nowrap truncate">
                            {details.en}
                          </span>
                          <span className="block text-[8.5px] md:text-[9.5px] font-bold opacity-70 mt-0.5 whitespace-nowrap truncate font-brand">
                            {details.ar}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Cutscene Collections / Bundles Special Banner */}
            {((category || "").toLowerCase() === "bundles" || !category) && (
              <div className="rounded-3xl bg-gradient-to-r from-purple-950 via-gray-900 to-purple-950 p-6 md:p-8 text-white relative overflow-hidden shadow-xl border border-purple-800/50 my-4">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                  <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold mb-3">
                      <Gift className="h-4 w-4" />
                      CUTSCENE BUNDLES 🎁
                    </div>
                    <h3 className="font-brand text-2xl md:text-3xl font-black uppercase tracking-tight italic">
                      مجموعات البندلات والتوفير الحصري (Starter, Hero, Premium)
                    </h3>
                    <p className="text-gray-300 text-xs md:text-sm mt-1">
                      وفر أكثر وخصص محتويات البندل بنفسك (البوستر، النوتبوك، والاستيكرات) خطوة بخطوة.
                    </p>
                  </div>
                  <Link
                    to="/bundles"
                    className="shrink-0 rounded-2xl bg-gradient-to-r from-purple-600 to-pink-600 px-6 py-3.5 text-xs font-black uppercase tracking-widest text-white hover:brightness-110 transition-all flex items-center justify-center gap-2 shadow-lg shadow-purple-600/30"
                  >
                    استكشف البندلات وخصص مجموعتك 🎁
                  </Link>
                </div>
              </div>
            )}

            {/* Create Your Sheet Special Banner */}
            {((category || "").toLowerCase() === "stickers" || !category) && (
              <div className="rounded-3xl bg-gradient-to-r from-brand-dark via-gray-900 to-brand-dark p-6 md:p-8 text-white relative overflow-hidden shadow-xl border border-gray-800 my-4">
                <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                  <div>
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/20 text-brand-primary border border-brand-primary/30 text-xs font-bold mb-3">
                      <Sparkles className="h-4 w-4" />
                      جديد Cutscene ✂️
                    </div>
                    <h3 className="font-brand text-2xl md:text-3xl font-black uppercase tracking-tight italic">
                      مش عايز تتعب في الترتيب؟ اعمل شيتك بنفسك دلوقتي!
                    </h3>
                    <p className="text-gray-400 text-xs md:text-sm mt-1">
                      اختار الاستيكرات المفضلـة ليك، ورتبها بنفسك أو سيب نظام الترتيب التلقائي الذكي يجهزلك أروع شيت.
                    </p>
                  </div>
                  <Link
                    to="/create-your-sheet"
                    className="shrink-0 rounded-2xl bg-brand-primary px-6 py-3.5 text-xs font-black uppercase tracking-widest text-white hover:bg-brand-light transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-primary/30"
                  >
                    اصنع شيتك الآن ✂️
                  </Link>
                </div>
              </div>
            )}

            {/* Notebook Special 1-Week Offer Banner */}
            {((category || "").toLowerCase() === "notebooks" || (category || "").toLowerCase() === "notebook") && (
              <div className="my-4">
                <NotebookOfferBanner />
              </div>
            )}

            {/* Products Grid */}
            <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4 pt-4 border-t border-gray-100">
              {filteredProducts.length > 0 ? (
                filteredProducts.map((product, i) => (
                  <motion.div
                    key={product.id}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.3, delay: i * 0.05 }}
                  >
                    <ProductCard product={product} priority={i < 4} />
                  </motion.div>
                ))
              ) : (
                <div className="col-span-full py-12 text-center text-brand-dark/50">
                  <p className="text-sm uppercase tracking-widest font-bold">
                    {category === "portraits"
                      ? "No posters found in this universe yet."
                      : "No products found matching these filters."}
                  </p>
                  <button
                    onClick={() => {
                      setSelectedFranchise(null);
                      setSearchParams({});
                    }}
                    className="mt-4 text-brand-primary hover:underline text-xs font-bold uppercase tracking-widest"
                  >
                    {category === "portraits"
                      ? "Show All Posters"
                      : "Clear Filters"}
                  </button>
                </div>
              )}
            </div>

            {/* Coming Soon Section */}
            {comingSoonCollections.length > 0 && (
              <div className="pt-24 border-t border-gray-100">
                <div className="flex flex-col items-center text-center mb-16">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    whileInView={{ scale: 1, opacity: 1 }}
                    viewport={{ once: true }}
                    className="mb-4 flex items-center gap-2 px-4 py-1 rounded-full bg-amber-500/10 text-amber-600 border border-amber-500/20"
                  >
                    <Clapperboard className="h-4 w-4" />
                    <span className="text-[10px] font-black uppercase tracking-[0.3em]">
                      Production Phase
                    </span>
                  </motion.div>
                  <h2 className="font-brand text-5xl md:text-7xl font-black uppercase tracking-tighter italic text-brand-dark mb-4">
                    Coming <span className="text-amber-500">Soon</span>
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
                            <p className="text-white/60 text-[10px] uppercase tracking-widest font-bold max-w-xs line-clamp-2 mb-6 hidden group-hover:block transition-all">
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
                                className="h-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.8)]"
                              />
                            </div>
                            <span className="text-[9px] font-black uppercase tracking-[0.2em] text-amber-500 drop-shadow-md">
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
