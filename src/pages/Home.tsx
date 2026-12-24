import { ProductCard } from "../components/ProductCard";
import { ProductSkeleton } from "../components/ProductSkeleton";
import { HeroBanner } from "../components/HeroBanner";
import { PersonalizedDeals } from "../components/PersonalizedDeals";
import { motion } from "motion/react";
import { 
  Search, 
  SlidersHorizontal, 
  Star, 
  Quote, 
  ShoppingBag, 
  Gift, 
  ShieldCheck, 
  Moon,
  Shirt,
  Ticket,
  Scissors,
  Palette,
  BookOpen,
  ArrowUpRight,
  ArrowRight,
  Grid
} from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { cn, getImageUrl } from "../lib/utils";
import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { YouTubeWidget } from "../components/YouTubeWidget";
import { NotebookOfferBanner } from "../components/NotebookOfferBanner";
import { useNotebookOffer } from "../hooks/useNotebookOffer";

export function Home() {
  const { settings } = useSettings();
  const { isActive: isNotebookOfferActive } = useNotebookOffer();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const fetchData = async () => {
      try {
        const productsData = await apiFetch("/api/products");
        setProducts(productsData);
      } catch (error) {
        console.error("Failed to fetch home data:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  // Find representative images from actual live products for category card backdrops
  const tshirtImg = getImageUrl(products.find(p => 
    !p.isGallery && 
    (p.genres?.some((g: string) => 
      g.toLowerCase().includes("shirt") || 
      g.toLowerCase().includes("hoodie") || 
      g.toLowerCase().includes("cloth") ||
      g.toLowerCase().includes("tshirts")
    ))
  )?.images?.main || products.find(p => 
    !p.isGallery && 
    (p.genres?.some((g: string) => 
      g.toLowerCase().includes("shirt") || 
      g.toLowerCase().includes("hoodie")
    ))
  )?.image || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Premium Apparel</text></svg>");

  const stickerImg = getImageUrl(products.find(p => 
    p.genres?.some((g: string) => 
      g.toLowerCase().includes("sticker") || 
      g.toLowerCase().includes("sheet")
    )
  )?.images?.main || products.find(p => 
    p.genres?.some((g: string) => 
      g.toLowerCase().includes("sticker") || 
      g.toLowerCase().includes("sheet")
    )
  )?.image || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Premium Stickers</text></svg>", "w300");

  const posterImg = getImageUrl(products.find(p => p.isGallery)?.images?.main || products.find(p => p.isGallery)?.image || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Art Poster</text></svg>", "w300");

  // Create highly creative multiple product image arrays for our premium bento card collages
  const stickerProducts = (Array.isArray(products) ? products : []).filter(p => 
    p.genres?.some((g: string) => 
      g.toLowerCase().includes("sticker") || 
      g.toLowerCase().includes("sheet")
    )
  ).slice(0, 3);
  
  const stickerImages = stickerProducts.map(p => getImageUrl(p.images?.main || p.image || "", "w200")).filter(Boolean);
  while (stickerImages.length < 3) {
    stickerImages.push(
      stickerImages.length === 0 ? "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Sticker Pack</text></svg>" :
      stickerImages.length === 1 ? "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Cute Stickers</text></svg>" :
      "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Cool Stickers</text></svg>"
    );
  }

  const tshirtProducts = (Array.isArray(products) ? products : []).filter(p => 
    !p.isGallery && 
    (p.genres?.some((g: string) => 
      g.toLowerCase().includes("shirt") || 
      g.toLowerCase().includes("hoodie") || 
      g.toLowerCase().includes("cloth") ||
      g.toLowerCase().includes("tshirts")
    ))
  ).slice(0, 2);
  
  const tshirtImages = tshirtProducts.map(p => getImageUrl(p.images?.main || p.image || "")).filter(Boolean);
  while (tshirtImages.length < 2) {
    tshirtImages.push(
      tshirtImages.length === 0 ? getImageUrl("https://drive.google.com/thumbnail?id=17T_0CbPgowAPoS1PbS_PM5pecJrjlIrF&sz=600") :
      getImageUrl("https://drive.google.com/thumbnail?id=1LqcqhyD0XIpyLAkA7to79IdyN6rWdXjf&sz=600")
    );
  }

  const posterProducts = (Array.isArray(products) ? products : []).filter(p => p.isGallery).slice(0, 2);
  const posterImages = posterProducts.map(p => getImageUrl(p.images?.main || p.image || "")).filter(Boolean);
  while (posterImages.length < 2) {
    posterImages.push(
      posterImages.length === 0 ? getImageUrl("https://drive.google.com/uc?export=view&id=1DN37HNn1-L1GKkYLprm6dz7EPsciv2Mf") :
      getImageUrl("https://drive.google.com/uc?export=view&id=1elf0Smhw8xLZ8bOf9dmAjM-gDn0KCX2c")
    );
  }

  const notebookProducts = (Array.isArray(products) ? products : []).filter(p => 
    p.genres?.some((g: string) => 
      g.toLowerCase().includes("notebook") || 
      g.toLowerCase().includes("نوت بوك")
    )
  ).slice(0, 2);
  const notebookImages = notebookProducts.map(p => getImageUrl(p.images?.main || p.image || "")).filter(Boolean);
  while (notebookImages.length < 2) {
    notebookImages.push(
      notebookImages.length === 0
        ? "https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=600&q=80" // Spectacular Spider-Man Cover
        : "https://images.unsplash.com/photo-1578632767115-351597cf2477?auto=format&fit=crop&w=600&q=80" // Breathtaking Anime Cover
    );
  }

  // Curated/latest products to showcase at the bottom
  const latestProducts = (Array.isArray(products) ? products : [])
    .filter(p => p.collectionStatus !== "coming_soon")
    .slice(0, 8);

  // Load dynamic category configurations from settings and ensure "bundles" is always included
  const rawCategoriesConfig = settings?.categories_config && Array.isArray(settings.categories_config)
    ? [...settings.categories_config]
    : [
        {
          id: "bundles",
          titleAr: "مجموعات BUNDLES 🎁",
          titleEn: "Cutscene Collections",
          descAr: "مجموعات وتوفير حصري (Starter, Hero, Premium) مع تخصيص كل منتج على حدة",
          descEn: "Exclusive bundled packs with max savings & step-by-step product picking",
          isVisible: true,
          displayOrder: 0,
          badgeAr: "توفير البندلات",
          badgeEn: "Bundles & Packs"
        },
        {
          id: "stickers",
          titleAr: "متجر الاستيكرات",
          titleEn: "Stickers Store",
          descAr: "استيكرات لاصقة عالية الجودة، مقاومة للماء لشخصياتك المفضلة",
          descEn: "Collectible premium die-cut individual stickers for your gear",
          isVisible: true,
          displayOrder: 1,
          badgeAr: "مقتنيات",
          badgeEn: "Collectible"
        },
        {
          id: "notebooks",
          titleAr: "النوتبوك",
          titleEn: "Notebooks",
          descAr: "دفاتر ونوت بوكس مميزة بجودة جبارة وتصاميم سينمائية أصلية",
          descEn: "Premium cinematic notebooks and sketchbooks with amazing designs",
          isVisible: true,
          displayOrder: 2,
          badgeAr: "مفكرة متميزة",
          badgeEn: "Premium Notebook"
        },
        {
          id: "create-your-sheet",
          titleAr: "اصنع شيتك بنفسك ✂️",
          titleEn: "Make Your Sheet",
          descAr: "صمم شيت الاستيكرات الخاص بك بنفسك مع التوزيع التلقائي الذكي على الورقة",
          descEn: "Build & customize your custom sticker sheet with smart auto-fill",
          isVisible: true,
          displayOrder: 3,
          badgeAr: "مساحة الابتكار",
          badgeEn: "Creator Space"
        },
        {
          id: "posters",
          titleAr: "البوسترات الفنية",
          titleEn: "The Gallery (Posters)",
          descAr: "بوسترات حائط فنية بجودة جبارة تمنح غرفتك لمسة سينمائية فريدة",
          descEn: "Limited edition cinematic wall posters to elevate your space",
          isVisible: true,
          displayOrder: 4,
          badgeAr: "فن السينما",
          badgeEn: "Cinema Art"
        }
      ];

  if (!rawCategoriesConfig.some((c: any) => c.id === "bundles")) {
    rawCategoriesConfig.unshift({
      id: "bundles",
      titleAr: "مجموعات BUNDLES 🎁",
      titleEn: "Cutscene Collections",
      descAr: "مجموعات وتوفير حصري (Starter, Hero, Premium) مع تخصيص كل منتج على حدة",
      descEn: "Exclusive bundled packs with max savings & step-by-step product picking",
      isVisible: true,
      displayOrder: 0,
      badgeAr: "توفير البندلات",
      badgeEn: "Bundles & Packs"
    });
  }

  const dynamicCategoriesConfig = rawCategoriesConfig;

  const categoryStaticProps: Record<string, any> = {
    "tshirts": {
      icon: Shirt,
      gradient: "from-[#ff006e]/15 via-[#8338ec]/5 to-transparent",
      accentColor: "text-[#ff006e]",
      accentBg: "bg-[#ff006e]/10",
      borderColor: "border-gray-100 hover:border-[#ff006e]/40",
      shadowColor: "hover:shadow-[0_20px_40px_rgba(255,0,110,0.08)]",
      badgeBg: "bg-[#ff006e]/10 text-[#ff006e]",
      backdropImg: tshirtImg,
      link: "/shop?category=tshirts"
    },
    "stickers": {
      icon: Ticket,
      gradient: "from-amber-500/15 via-yellow-500/5 to-transparent",
      accentColor: "text-amber-500",
      accentBg: "bg-amber-500/10",
      borderColor: "border-gray-100 hover:border-amber-500/40",
      shadowColor: "hover:shadow-[0_20px_40px_rgba(245,158,11,0.08)]",
      badgeBg: "bg-amber-500/10 text-amber-500",
      backdropImg: stickerImg,
      link: "/shop?category=stickers"
    },
    "notebooks": {
      icon: BookOpen,
      gradient: isNotebookOfferActive ? "from-orange-500/20 via-amber-500/10 to-transparent" : "from-blue-500/15 via-indigo-500/5 to-transparent",
      accentColor: isNotebookOfferActive ? "text-orange-500" : "text-blue-500",
      accentBg: isNotebookOfferActive ? "bg-orange-500/10" : "bg-blue-500/10",
      borderColor: isNotebookOfferActive ? "border-orange-300 hover:border-orange-500 shadow-[0_4px_20px_rgba(249,115,22,0.15)]" : "border-gray-100 hover:border-blue-500/40",
      shadowColor: isNotebookOfferActive ? "hover:shadow-[0_20px_40px_rgba(249,115,22,0.18)]" : "hover:shadow-[0_20px_40px_rgba(59,130,246,0.08)]",
      badgeBg: isNotebookOfferActive ? "bg-orange-500 text-white animate-pulse" : "bg-blue-500/10 text-blue-500",
      badgeAr: isNotebookOfferActive ? "🔥 عرض الـ 2+ قطع (35-45 ج)" : "مفكرة متميزة",
      badgeEn: isNotebookOfferActive ? "Flash Sale" : "Premium Notebook",
      backdropImg: "https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=600&q=80",
      link: "/shop?category=notebooks"
    },
    "create-your-sheet": {
      icon: Scissors,
      gradient: "from-brand-primary/15 via-cyan-500/5 to-transparent",
      accentColor: "text-brand-primary",
      accentBg: "bg-brand-primary/10",
      borderColor: "border-brand-primary/20 hover:border-brand-primary/50",
      shadowColor: "hover:shadow-[0_20px_40px_rgba(0,180,216,0.1)]",
      badgeBg: "bg-brand-primary/10 text-brand-primary",
      backdropImg: "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='600' height='600' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23f3f4f6'/><text x='50' y='55' font-family='sans-serif' font-size='6' fill='%239ca3af' text-anchor='middle'>Design Space</text></svg>",
      isCreator: true,
      link: "/create-your-sheet"
    },
    "posters": {
      icon: Palette,
      gradient: "from-emerald-500/15 via-teal-500/5 to-transparent",
      accentColor: "text-emerald-500",
      accentBg: "bg-emerald-500/10",
      borderColor: "border-gray-100 hover:border-emerald-500/40",
      shadowColor: "hover:shadow-[0_20px_40px_rgba(16,185,129,0.08)]",
      badgeBg: "bg-emerald-500/10 text-emerald-500",
      backdropImg: posterImg,
      link: "/shop?category=portraits"
    },
    "bundles": {
      icon: Gift,
      gradient: "from-purple-600/15 via-pink-500/5 to-transparent",
      accentColor: "text-purple-600",
      accentBg: "bg-purple-500/10",
      borderColor: "border-purple-300 hover:border-purple-500",
      shadowColor: "hover:shadow-[0_20px_40px_rgba(168,85,247,0.12)]",
      badgeBg: "bg-purple-500/10 text-purple-600",
      backdropImg: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=600&q=80",
      link: "/bundles"
    }
  };

  const categoriesList = dynamicCategoriesConfig
    .filter((cat: any) => cat.isVisible)
    .sort((a: any, b: any) => a.displayOrder - b.displayOrder)
    .map((cat: any) => {
      const staticProps = categoryStaticProps[cat.id] || {
        icon: BookOpen,
        gradient: "from-gray-500/15 via-slate-500/5 to-transparent",
        accentColor: "text-gray-500",
        accentBg: "bg-gray-500/10",
        borderColor: "border-gray-100 hover:border-gray-500/40",
        shadowColor: "hover:shadow-[0_20px_40px_rgba(107,114,128,0.08)]",
        badgeBg: "bg-gray-500/10 text-gray-500",
        backdropImg: "/placeholder-product.svg",
        link: `/shop?category=${cat.id}`
      };
      return {
        ...staticProps,
        id: cat.id,
        titleAr: cat.titleAr,
        titleEn: cat.titleEn,
        descAr: cat.descAr,
        descEn: cat.descEn,
        badgeAr: cat.badgeAr || staticProps.badgeAr || "جديد",
        badgeEn: cat.badgeEn || staticProps.badgeEn || "New"
      };
    });

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="space-y-16 pb-24"
    >
      {/* Hero Banner Section */}
      <HeroBanner />

      {/* Mobile Header & Search */}
      <section className="md:hidden space-y-6 pt-4 px-2">
        <h1 className="font-brand text-4xl font-black italic tracking-tighter text-brand-dark leading-none">
          Discover
          <br />
          <span className="text-brand-primary">Universes</span>
        </h1>

        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-brand-dark/50" />
            <input
              type="text"
              placeholder="Search vibes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery) {
                  window.location.href = `/search?q=${encodeURIComponent(searchQuery)}`;
                }
              }}
              className="w-full rounded-2xl bg-gray-100 border border-gray-200 py-4 pl-12 pr-4 text-sm text-brand-dark placeholder:text-brand-dark/50 focus:outline-none focus:ring-2 focus:ring-brand-primary/50 shadow-sm transition-all"
            />
          </div>
        </div>
      </section>

      {/* Horizontal Scroller: Good Deals (Personalized) */}
      <PersonalizedDeals />

      {/* 1-Week Flash Notebook Promotion Banner */}
      <div className="px-2 md:px-0">
        <NotebookOfferBanner />
      </div>

      {/* Primary Section Gateways (Arabic and English Categories Showcase) */}
      <section className="space-y-8 px-2 md:px-0">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs font-bold uppercase tracking-widest">
            <Grid className="h-4 w-4" />
            <span>Store Sections / أقسام المتجر</span>
          </div>
          <h2 className="font-brand text-4xl md:text-5xl font-black uppercase tracking-tight italic text-brand-dark">
            Choose Your <span className="text-brand-primary underline decoration-4 underline-offset-[6px]">Vibe</span>
          </h2>
          <p className="text-brand-dark/50 text-xs md:text-sm uppercase tracking-[0.2em] font-semibold max-w-lg mx-auto">
            Explore original cinematic products or create your custom layout
          </p>
        </div>

        {/* Bento Grid layout of categories */}
        <div className="grid grid-cols-2 md:grid-cols-2 gap-4 md:gap-8 pt-4">
          {categoriesList.map((category) => {
            const Icon = category.icon;
            return (
              <Link
                key={category.id}
                to={category.link}
                className={cn(
                  "group relative overflow-hidden rounded-[24px] md:rounded-[36px] border bg-white p-4 md:p-8 flex flex-col justify-between min-h-[185px] md:min-h-[300px] transition-all duration-500 shadow-sm hover:shadow-xl hover:-translate-y-2",
                  category.borderColor,
                  category.shadowColor
                )}
              >
                {/* Visual Backdrop Overlay with Real Product Image (Very subtle background texture) */}
                {category.backdropImg && (
                  <div className="absolute inset-0 z-0 opacity-[0.03] group-hover:opacity-[0.06] transition-opacity duration-700 pointer-events-none">
                    <img 
                      src={category.backdropImg} 
                      alt="" 
                      className="w-full h-full object-cover scale-105 group-hover:scale-100 transition-all duration-700 filter saturate-[0.85]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-white via-white/50 to-transparent" />
                  </div>
                )}

                {/* Card Background Gradient */}
                <div className={cn("absolute inset-0 z-0 bg-gradient-to-br transition-all duration-500", category.gradient)} />

                {/* Header Row */}
                <div className="relative z-10 flex justify-between items-start w-full">
                  <div className="flex items-center gap-2 md:gap-3">
                    <div className={cn("p-2 md:p-3.5 rounded-xl md:rounded-2xl bg-white border border-gray-100 shadow-sm md:shadow-md transition-all duration-300 group-hover:scale-110", category.accentColor)}>
                      <Icon className="h-5 w-5 md:h-7 md:w-7" />
                    </div>
                    {/* Bilingual Badge - Desktop only */}
                    <div className="hidden md:block">
                      <span className={cn("px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest leading-none block md:inline-block", category.badgeBg)}>
                        {category.badgeAr} • {category.badgeEn}
                      </span>
                    </div>
                  </div>

                  {/* Elegant Jump Icon */}
                  <div className="h-8 w-8 md:h-11 md:w-11 rounded-full bg-gray-50 border border-gray-100 flex items-center justify-center text-brand-dark/40 group-hover:bg-brand-dark group-hover:text-white group-hover:border-brand-dark transition-all duration-300 shadow-sm">
                    <ArrowUpRight className="h-4.5 w-4.5 md:h-5.5 md:w-5.5 transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                  </div>
                </div>

                {/* Creative Floating Product Showcase (Dynamic Collage of Actual Products) */}
                {category.id === "tshirts" && (
                  <div className="absolute right-[-8px] bottom-[-8px] sm:right-1 sm:bottom-1 md:right-6 md:bottom-4 w-[84px] h-[84px] sm:w-32 sm:h-32 md:w-44 md:h-44 pointer-events-none z-10 select-none">
                    {/* First Hoodie/T-shirt mockup floating */}
                    <div className="absolute inset-0 transform -rotate-[12deg] group-hover:-rotate-[18deg] group-hover:-translate-x-3 group-hover:-translate-y-2 transition-all duration-500">
                      <img
                        src={tshirtImages[0]}
                        alt=""
                        className="w-full h-full object-contain rounded-2xl drop-shadow-[0_10px_10px_rgba(0,0,0,0.15)] md:drop-shadow-[0_15px_15px_rgba(0,0,0,0.18)] border border-white/60 bg-white/20 backdrop-blur-[2px]"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    {/* Second T-shirt image overlapping on top */}
                    <div className="absolute inset-0 transform scale-90 translate-x-6 translate-y-5 rotate-[8deg] group-hover:rotate-[15deg] group-hover:translate-x-10 group-hover:translate-y-3 transition-all duration-500">
                      <img
                        src={tshirtImages[1]}
                        alt=""
                        className="w-full h-full object-contain rounded-2xl drop-shadow-[0_12px_15px_rgba(0,0,0,0.18)] md:drop-shadow-[0_20px_25px_rgba(0,0,0,0.22)] border border-white/80 bg-white/10 backdrop-blur-[1px]"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                )}

                {category.id === "stickers" && (
                  <div className="absolute right-[-12px] bottom-[-12px] sm:right-[-5px] sm:bottom-[-5px] md:right-4 md:bottom-2 w-24 h-24 sm:w-44 sm:h-44 md:w-56 md:h-56 pointer-events-none z-10 select-none">
                    {/* Sticker 1 */}
                    <div className="absolute inset-0 transform -rotate-[18deg] scale-100 translate-x-[-12px] translate-y-[12px] group-hover:-rotate-[25deg] group-hover:-translate-x-6 transition-all duration-500">
                      <img
                        src={stickerImages[0]}
                        alt=""
                        className="w-full h-full object-contain filter drop-shadow-[0_10px_10px_rgba(0,0,0,0.15)] md:drop-shadow-[0_16px_16px_rgba(0,0,0,0.18)] border-2 md:border-4 border-white rounded-xl md:rounded-2xl bg-white"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    {/* Sticker 2 */}
                    <div className="absolute inset-0 transform rotate-[15deg] scale-95 translate-x-[18px] translate-y-[18px] group-hover:rotate-[22deg] group-hover:translate-x-10 transition-all duration-500">
                      <img
                        src={stickerImages[1]}
                        alt=""
                        className="w-full h-full object-contain filter drop-shadow-[0_12px_12px_rgba(0,0,0,0.16)] md:drop-shadow-[0_18px_18px_rgba(0,0,0,0.2)] border-2 md:border-4 border-white rounded-xl md:rounded-2xl bg-white"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    {/* Sticker 3 (Top focused) */}
                    <div className="absolute inset-0 transform -rotate-[3deg] scale-105 group-hover:scale-115 group-hover:-translate-y-4 transition-all duration-500">
                      <img
                        src={stickerImages[2]}
                        alt=""
                        className="w-full h-full object-contain filter drop-shadow-[0_14px_18px_rgba(0,0,0,0.18)] md:drop-shadow-[0_22px_26px_rgba(0,0,0,0.22)] border-2 md:border-4 border-white rounded-xl md:rounded-2xl bg-white"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                  </div>
                )}

                {category.id === "notebooks" && (
                  <div className="absolute right-[-12px] bottom-[-12px] sm:right-[-5px] sm:bottom-[-5px] md:right-4 md:bottom-2 w-[88px] h-[100px] sm:w-40 sm:h-44 md:w-56 md:h-64 pointer-events-none z-10 select-none">
                    {/* First Notebook mockup floating */}
                    <div className="absolute inset-0 transform -rotate-[12deg] group-hover:-rotate-[18deg] group-hover:-translate-x-4 group-hover:-translate-y-3 transition-all duration-500">
                      {/* Notebook body card */}
                      <div className="relative w-full h-full p-1 bg-white rounded-xl shadow-[0_15px_25px_rgba(0,0,0,0.15)] border border-gray-100 flex flex-col overflow-visible animate-float">
                        {/* Realistic Spiral loops at the top edge */}
                        <div className="absolute top-0 left-0 right-0 flex justify-around px-3 -translate-y-1.5 z-25">
                          {[...Array(9)].map((_, i) => (
                            <div key={i} className="flex flex-col items-center">
                              {/* Shiny silver metal spiral wire loop */}
                              <div className="w-[3px] h-3 sm:h-3.5 bg-gradient-to-r from-gray-500 via-gray-100 to-gray-600 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.35)]" />
                              {/* Punched hole shadow */}
                              <div className="w-1 h-1 bg-black/45 rounded-full -mt-0.5" />
                            </div>
                          ))}
                        </div>
                        {/* Cover picture */}
                        <div className="w-full h-full overflow-hidden rounded-lg bg-gray-50">
                          <img
                            src={notebookImages[0]}
                            alt=""
                            className="w-full h-full object-cover rounded-lg"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        {/* Elegant ribbon bookmark hanging out from the bottom */}
                        <div className="absolute bottom-0 right-5 w-2.5 h-6 bg-brand-primary transform translate-y-1.5 rounded-b shadow-[0_2px_4px_rgba(0,0,0,0.25)] z-20" />
                      </div>
                    </div>

                    {/* Second Notebook overlapping on top */}
                    <div className="absolute inset-0 transform scale-95 translate-x-8 translate-y-4 rotate-[8deg] group-hover:rotate-[15deg] group-hover:translate-x-12 group-hover:translate-y-2 transition-all duration-500">
                      {/* Notebook body card */}
                      <div className="relative w-full h-full p-1 bg-white rounded-xl shadow-[0_20px_35px_rgba(0,0,0,0.22)] border border-gray-200/80 flex flex-col overflow-visible">
                        {/* Realistic Spiral loops at the top edge */}
                        <div className="absolute top-0 left-0 right-0 flex justify-around px-3 -translate-y-1.5 z-25">
                          {[...Array(9)].map((_, i) => (
                            <div key={i} className="flex flex-col items-center">
                              {/* Shiny black wire loop */}
                              <div className="w-[3px] h-3 sm:h-3.5 bg-gradient-to-r from-zinc-800 via-zinc-400 to-zinc-950 rounded-full shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />
                              {/* Punched hole shadow */}
                              <div className="w-1 h-1 bg-black/50 rounded-full -mt-0.5" />
                            </div>
                          ))}
                        </div>
                        {/* Cover picture */}
                        <div className="w-full h-full overflow-hidden rounded-lg bg-gray-50">
                          <img
                            src={notebookImages[1]}
                            alt=""
                            className="w-full h-full object-cover rounded-lg"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                        {/* Elegant contrast ribbon bookmark hanging out from the bottom */}
                        <div className="absolute bottom-0 left-5 w-2.5 h-8 bg-[#ff006e] transform translate-y-2 rounded-b shadow-[0_2px_4px_rgba(0,0,0,0.25)] z-20" />
                      </div>
                    </div>
                  </div>
                )}

                {category.id === "create-your-sheet" && (
                  <div className="absolute right-[-12px] bottom-[-12px] sm:right-[-5px] sm:bottom-[-5px] md:right-4 md:bottom-2 w-24 h-24 sm:w-44 sm:h-44 md:w-56 md:h-56 pointer-events-none z-10 select-none">
                    {/* Custom Sticker Sheet Miniature mockup */}
                    <div className="absolute inset-0 transform rotate-[-6deg] group-hover:rotate-[-3deg] group-hover:-translate-y-2 transition-all duration-500 bg-white border border-gray-200 shadow-[0_8px_16px_rgba(0,0,0,0.08)] md:shadow-[0_12px_24px_rgba(0,0,0,0.1)] rounded-xl md:rounded-2xl p-1 sm:p-2 md:p-3 flex flex-col justify-between overflow-hidden">
                      {/* Grid pattern background */}
                      <div className="absolute inset-0 opacity-[0.04] md:opacity-[0.07] bg-[radial-gradient(#00b4d8_1px,transparent_1px)] [background-size:4px_4px] md:[background-size:8px_8px]" />
                      
                      {/* Safe Area lines inside mini sheet */}
                      <div className="w-full h-full border border-dashed border-brand-primary/40 rounded-lg bg-brand-primary/[0.02] p-1 sm:p-2 relative flex flex-wrap gap-1 sm:gap-2.5 md:gap-3 items-center justify-center">
                        {/* Real miniature stickers positioned on sheet */}
                        <img
                          src={stickerImages[0]}
                          alt=""
                          className="w-6.5 h-6.5 sm:w-12 sm:h-12 md:w-20 md:h-20 object-contain border border-white rounded-lg shadow-[0_2px_4px_rgba(0,0,0,0.15)] transform -rotate-[12deg]"
                          referrerPolicy="no-referrer"
                        />
                        <img
                          src={stickerImages[1]}
                          alt=""
                          className="w-6.5 h-6.5 sm:w-12 sm:h-12 md:w-20 md:h-20 object-contain border border-white rounded-lg shadow-[0_2px_4px_rgba(0,0,0,0.15)] transform rotate-[15deg]"
                          referrerPolicy="no-referrer"
                        />
                        <img
                          src={stickerImages[2]}
                          alt=""
                          className="w-6.5 h-6.5 sm:w-12 sm:h-12 md:w-20 md:h-20 object-contain border border-white rounded-lg shadow-[0_2px_4px_rgba(0,0,0,0.15)] transform -rotate-[6deg]"
                          referrerPolicy="no-referrer"
                        />
                      </div>
                    </div>
                    
                    {/* Interactive Scissors cutting action */}
                    <div className="absolute top-0.5 right-0.5 md:top-3 md:right-3 transform -rotate-[45deg] group-hover:rotate-[-60deg] transition-all duration-500 bg-brand-dark text-white p-0.5 sm:p-1 md:p-1.5 rounded-full shadow-lg border border-white/20">
                      <Scissors className="h-2 w-2 sm:h-3 sm:w-3 md:h-5 md:w-5 animate-pulse" />
                    </div>
                  </div>
                )}

                {category.id === "posters" && (
                  <div className="absolute right-[-8px] bottom-[-8px] sm:right-1 sm:bottom-1 md:right-6 md:bottom-4 w-[84px] h-[84px] sm:w-32 sm:h-32 md:w-44 md:h-44 pointer-events-none z-10 select-none">
                    {/* Background shadow board */}
                    <div className="absolute inset-0 bg-neutral-900/5 rounded-xl blur-md transform scale-95 translate-y-3" />
                    
                    {/* Poster Frame */}
                    <div className="absolute inset-0 transform rotate-[6deg] group-hover:rotate-0 group-hover:scale-105 group-hover:-translate-y-2.5 transition-all duration-500 bg-neutral-950 p-0.5 sm:p-1 md:p-1.5 shadow-[0_10px_20px_rgba(0,0,0,0.25)] md:shadow-[0_15px_30px_rgba(0,0,0,0.3)] rounded-lg border border-neutral-800">
                      <div className="w-full h-full overflow-hidden rounded relative">
                        <img
                          src={posterImages[0]}
                          alt=""
                          className="w-full h-full object-cover filter saturate-[1.1]"
                          referrerPolicy="no-referrer"
                        />
                        {/* Cinematic gradient overlay reflection */}
                        <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />
                      </div>
                    </div>
                  </div>
                )}

                {category.id === "bundles" && (
                  <div className="absolute right-[-10px] bottom-[-10px] sm:right-0 sm:bottom-0 md:right-4 md:bottom-2 w-24 h-24 sm:w-40 sm:h-40 md:w-52 md:h-52 pointer-events-none z-10 select-none">
                    {/* Gift / Bundle Box Collage */}
                    <div className="absolute inset-0 transform -rotate-[10deg] group-hover:-rotate-[16deg] group-hover:-translate-x-3 transition-all duration-500 bg-gradient-to-tr from-purple-900 via-purple-700 to-pink-600 rounded-2xl p-2 shadow-xl border border-purple-400/40 flex flex-col items-center justify-center text-white">
                      <Gift className="h-10 w-10 md:h-16 md:w-16 text-yellow-300 drop-shadow-md animate-bounce" />
                      <span className="text-[10px] md:text-xs font-black uppercase tracking-widest text-white mt-1">Pack 🎁</span>
                    </div>
                  </div>
                )}

                {/* Card Body & Title (Restricted width to guarantee text never overlaps with collages) */}
                <div className="relative z-10 space-y-1 md:space-y-4 pt-4 md:pt-8 text-left max-w-[48%] sm:max-w-[62%] md:max-w-[65%] lg:max-w-[60%]">
                  {/* Small badge for mobile to look premium and structured */}
                  <span className={cn("inline-block md:hidden px-2 py-0.5 rounded-md text-[8px] font-black tracking-wider leading-none mb-1", category.badgeBg)}>
                    {category.badgeAr}
                  </span>

                  <div className="space-y-0.5">
                    {/* Arabic Section Title (Right-to-Left feel) */}
                    <h3 className="font-brand text-sm sm:text-base md:text-3xl font-black text-brand-dark flex items-center gap-2 justify-start group-hover:text-brand-primary transition-colors duration-300">
                      {category.titleAr}
                    </h3>
                    <h4 className="text-[9px] sm:text-[10px] md:text-sm font-bold uppercase tracking-wider md:tracking-[0.15em] text-brand-dark/40">
                      {category.titleEn}
                    </h4>
                  </div>

                  {/* Descriptions - hidden on mobile to avoid overcrowding */}
                  <div className="hidden md:block space-y-1.5 border-t border-gray-100 pt-3">
                    <p className="text-brand-dark/70 text-xs font-bold leading-relaxed" style={{ direction: "rtl", textAlign: "right" }}>
                      {category.descAr}
                    </p>
                    <p className="text-brand-dark/40 text-[10px] font-medium tracking-wide">
                      {category.descEn}
                    </p>
                  </div>
                </div>

                {/* Interactive Creator Animation Indicator */}
                {category.isCreator && (
                  <div className="absolute bottom-3 left-3 md:bottom-4 md:left-8 flex items-center gap-1.5 bg-brand-primary/10 px-2 py-0.5 rounded-full border border-brand-primary/20 z-10">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-primary animate-ping" />
                    <span className="text-[8px] md:text-[10px] font-black text-brand-primary uppercase tracking-wider">NEW</span>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Bundles Callout Banner */}
      <section className="px-2 md:px-0">
        <div className="relative overflow-hidden rounded-[28px] md:rounded-[40px] bg-gradient-to-r from-purple-950 via-gray-900 to-brand-dark border border-purple-500/30 p-6 sm:p-10 text-white shadow-2xl">
          {/* Subtle Ambient Noise & Glow */}
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-64 h-64 bg-purple-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-64 h-64 bg-pink-500/20 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-6 text-center md:text-right" dir="rtl">
            <div className="space-y-3 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold">
                <Gift className="h-4 w-4 text-purple-400" />
                <span>مجموعات وتوفير حصري • BUNDLES & PACKS</span>
              </div>

              <h3 className="font-brand text-2xl sm:text-4xl font-black uppercase tracking-tight text-white leading-tight">
                وفر حتى 35% مع باقات البندل المخصصة 🎁
              </h3>

              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed font-medium">
                اختر البندل المناسب لك (Starter Pack, Hero Pack, Premium Pack)، وحدد منتجاتك واستيكراتك وشيتاتك بنفسك خطوة بخطوة مع خصومات إضافية تلقائية!
              </p>
            </div>

            <div className="shrink-0 w-full md:w-auto">
              <Link
                to="/bundles"
                className="inline-flex items-center justify-center gap-2.5 w-full md:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-purple-600 text-white font-black text-sm uppercase tracking-wider hover:brightness-110 transition-all shadow-lg shadow-purple-500/30 active:scale-95"
              >
                <span>تصفح واصنع البندل الخاص بك 🎁</span>
                <ArrowUpRight className="h-5 w-5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
      <section id="products-section" className="space-y-8 pt-6 pb-12 px-2 md:px-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-gray-100 pb-6 gap-4">
          <div className="space-y-1">
            <h2 className="font-brand text-3xl font-black tracking-tight text-brand-dark uppercase">
              Now Showing / المعروض حالياً
            </h2>
            <p className="text-brand-dark/40 text-[10px] font-bold uppercase tracking-[0.2em]">
              The latest drops from our cinematic universe
            </p>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-brand-primary hover:text-brand-dark transition-colors self-start md:self-auto"
          >
            <span>Browse Full Stage / تصفح المعرض الكامل</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:gap-4 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <ProductSkeleton key={i} />
            ))}
          </div>
        ) : latestProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="rounded-full bg-gray-100 p-6 shadow-sm mb-4">
              <Search className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-brand-dark">No products found</h3>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:gap-4 lg:grid-cols-4">
            {latestProducts.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>

      {/* Latest YouTube Video Section */}
      <section className="py-8 px-2 md:px-0">
        <div className="max-w-4xl mx-auto space-y-4">
          <div className="text-center space-y-1">
            <h2 className="font-brand text-2xl md:text-3xl font-black text-brand-dark tracking-tight">
              أحدث فيديوهات كلاكيت على يوتيوب 🎬
            </h2>
            <p className="text-xs text-brand-dark/60 font-medium">
              شاهد أحدث مراجعات السينما والأفلام والمسلسلات مباشرة من قناة كلاكيت
            </p>
          </div>
          <YouTubeWidget />
        </div>
      </section>
    </motion.div>
  );
}
