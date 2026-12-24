import { ProductCard } from "../components/ProductCard";
import { ProductSkeleton } from "../components/ProductSkeleton";
import { HeroBanner } from "../components/HeroBanner";
import { OpeningFilm } from "../film/OpeningFilm";
import { PersonalizedDeals } from "../components/PersonalizedDeals";
import { motion } from "motion/react";
import { ArrowLeft, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import { Link, useNavigate } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { YouTubeWidget } from "../components/YouTubeWidget";
import { NotebookOfferBanner } from "../components/NotebookOfferBanner";
import { BundlesBanner } from "../components/BundlesBanner";
import { CuttingTable } from "../components/CuttingTable";
import { StoreSections } from "../components/StoreSections";
import { useNotebookOffer } from "../hooks/useNotebookOffer";

export function Home() {
  const { settings } = useSettings(), navigate = useNavigate();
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
          titleAr: "البندلز",
          titleEn: "Cutscene Collections",
          descAr: "بوستر ونوت بوك واستيكرات مع بعض، وكل قطعة على ذوقك",
          descEn: "Exclusive bundled packs with max savings & step-by-step product picking",
          isVisible: true,
          displayOrder: 0,
          badgeAr: "البندلز",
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
          titleAr: "اصنع شيتك بنفسك",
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
      titleAr: "البندلز",
      titleEn: "Cutscene Collections",
      descAr: "بوستر ونوت بوك واستيكرات مع بعض، وكل قطعة على ذوقك",
      descEn: "Exclusive bundled packs with max savings & step-by-step product picking",
      isVisible: true,
      displayOrder: 0,
      badgeAr: "البندلز",
      badgeEn: "Bundles & Packs"
    });
  }

  const dynamicCategoriesConfig = rawCategoriesConfig;

  const LINKS: Record<string, string> = { "create-your-sheet": "/create-your-sheet", posters: "/shop?category=portraits", bundles: "/bundles" };

  const categoriesList = dynamicCategoriesConfig
    .filter((cat: any) => cat.isVisible)
    .sort((a: any, b: any) => a.displayOrder - b.displayOrder)
    .map((cat: any) => {
      const offer = cat.id === "notebooks" && isNotebookOfferActive;
      return {
        id: cat.id,
        link: LINKS[cat.id] || `/shop?category=${cat.id}`,
        titleAr: String(cat.titleAr ?? "").replace(/\p{Extended_Pictographic}\uFE0F?/gu, "").trim(),
        titleEn: cat.titleEn,
        descAr: cat.descAr,
        descEn: cat.descEn,
        badgeAr: offer ? "عرض 2 أو أكتر: 35 - 45 ج" : cat.badgeAr || "جديد",
        badgeEn: offer ? "Flash Sale" : cat.badgeEn || "New"
      };
    });

  return (
    <>
    <OpeningFilm products={products} onSkip={() => document.getElementById("store")?.scrollIntoView({ behavior: "smooth" })} />
    <motion.div
      id="store"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      className="relative scroll-mt-24 space-y-16 pt-10 pb-24"
    >
      {/* Hero Banner Section */}
      <HeroBanner />

      {/* Search, on phones */}
      <form dir="rtl" role="search" className="relative px-2 md:hidden" onSubmit={(e) => { e.preventDefault(); const q = searchQuery.trim(); if (q) navigate(`/search?q=${encodeURIComponent(q)}`); }}>
        <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} aria-label="دور في المتجر" placeholder="فيلم، مسلسل، أو منتج" className="order-field py-4 pl-24 text-base" />
        <button className="absolute left-4 top-1/2 inline-flex h-11 -translate-y-1/2 items-center gap-1.5 rounded-xl bg-brand-primary px-4 text-base font-black text-white"><Search className="h-4 w-4" /> دور</button>
      </form>

      {/* Horizontal Scroller: Good Deals (Personalized) */}
      <PersonalizedDeals />

      <CuttingTable products={products} />

      <div className="px-2 md:px-0">
        <NotebookOfferBanner />
      </div>

      {/* Primary Section Gateways (Arabic and English Categories Showcase) */}
      <section className="space-y-8 px-2 md:px-0">
        <div className="text-center space-y-2">
          <h2 dir="rtl" className="font-brand text-3xl font-black leading-snug text-brand-dark md:text-5xl md:leading-snug">أقسام <span className="text-brand-primary">المتجر</span></h2>
        </div>

        <StoreSections sections={categoriesList} products={products} />
      </section>

      {/* Featured Bundles Callout Banner */}
      <section className="px-2 md:px-0">
        <BundlesBanner title="وفر حتى 35% مع البندلز" text="اختر البندل المناسب لك (Starter Pack, Hero Pack, Premium Pack)، وحدد منتجاتك واستيكراتك وشيتاتك بنفسك خطوة بخطوة" action="تصفح واصنع البندل الخاص بك" />
      </section>
      <section id="products-section" className="space-y-8 pt-6 pb-12 px-2 md:px-0">
        <div dir="rtl" className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-6">
          <h2 className="font-brand text-3xl font-black text-brand-dark md:text-4xl">المعروض حالياً</h2>
          <Link to="/shop" className="inline-flex min-h-11 items-center gap-2 text-base font-black text-ink-700 transition-colors hover:text-brand-dark">شوف المتجر كله <ArrowLeft className="h-5 w-5" /></Link>
        </div>

        {loading ? (
          <div className="store-wall grid grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
              <ProductSkeleton key={i} />
            ))}
          </div>
        ) : latestProducts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="rounded-full bg-gray-100 p-6 shadow-sm mb-4">
              <Search className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-xl font-bold text-brand-dark">مفيش منتجات دلوقتي</h3>
          </div>
        ) : (
          <div className="store-wall grid grid-cols-2 lg:grid-cols-4">
            {latestProducts.map((product, i) => (
              <ProductCard key={product.id} product={product} priority={i < 4} />
            ))}
          </div>
        )}
      </section>

      <YouTubeWidget />
    </motion.div>
    </>
  );
}
