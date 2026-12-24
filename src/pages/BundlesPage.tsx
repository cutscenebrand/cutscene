import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Package, 
  Sparkles, 
  Check, 
  ArrowLeft, 
  ArrowRight, 
  Star, 
  Flame, 
  Layers, 
  Image as ImageIcon, 
  BookOpen, 
  Ticket, 
  Gift, 
  Info, 
  ShoppingCart, 
  X, 
  Search, 
  CheckCircle2, 
  RotateCcw,
  QrCode
} from "lucide-react";
import { useCart } from "../context/CartContext";
import { getImageUrl, cn } from "../lib/utils";
import { apiFetch } from "../lib/api";
import { CreateYourSheet } from "./CreateYourSheet";
import { StickerSheetThumbnail } from "../components/StickerSheetThumbnail";
import toast from "react-hot-toast";

interface BundleDefinition {
  id: string;
  title: string;
  subtitle: string;
  originalPrice: number;
  bundlePrice: number;
  savings: number;
  badge: string;
  badgeColor: string;
  isPopular?: boolean;
  contentsList: string[];
  targetAudience: string[];
  highlights?: string[];
  whyPopular?: string[];
  steps: {
    id: string;
    titleAr: string;
    type: "poster_20_30" | "poster_40_60" | "notebook" | "sticker_sheet_a5" | "sticker_sheet_a4";
    sizeLabel: string;
    icon: any;
    description: string;
  }[];
}

const BUNDLES_DATA: BundleDefinition[] = [
  {
    id: "starter-pack",
    title: "STARTER PACK",
    subtitle: "YOUR FIRST CUTSCENE COLLECTION",
    originalPrice: 80,
    bundlePrice: 69,
    savings: 11,
    badge: "حزمة البداية 🎁",
    badgeColor: "bg-blue-500/10 text-blue-600 border-blue-500/20",
    contentsList: [
      "Notebook A5 (نوتبوك أنيق)",
      "Sticker Sheet A5 (شيت استيكرات A5)",
      "Exclusive Thank You Card (بطاقة شكراً بتصميم حصري)"
    ],
    targetAudience: [
      "أول مرة يجرب منتجات Cutscene",
      "هدية بسيطة ومميزة لأصدقائك",
      "لمحبي الاستيكرات والنوتبوك اليومي"
    ],
    steps: [
      {
        id: "notebook",
        titleAr: "اختر غلاف النوتبوك A5",
        type: "notebook",
        sizeLabel: "A5 Notebook",
        icon: BookOpen,
        description: "اختر غلاف النوتبوك المفضل لديك من مجموعتنا السينمائية"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A5",
        type: "sticker_sheet_a5",
        sizeLabel: "A5 Sticker Sheet",
        icon: Ticket,
        description: "اختر شيت الاستيكرات المقاوم للماء بتصاميمك المفضلة"
      }
    ]
  },
  {
    id: "hero-pack",
    title: "HERO PACK",
    subtitle: "MOST POPULAR • YOUR FIRST CUTSCENE COLLECTION",
    originalPrice: 250,
    bundlePrice: 219,
    savings: 31,
    badge: "الأكثر مبيعاً 🔥",
    badgeColor: "bg-amber-500 text-black border-amber-400 font-black",
    isPopular: true,
    contentsList: [
      "Poster 20×30 cm (بوستر فني جداري)",
      "Notebook A5 (نوتبوك سينمائي فاخر)",
      "Sticker Sheet A4 (شيت استيكرات A4 كبير)",
      "Exclusive Thank You Card (بطاقة شكراً بتصميم حصري)"
    ],
    targetAudience: [
      "أفضل اختيار لمعظم العملاء والسينمائيين",
      "أول Collection متكاملة وعصرية من Cutscene",
      "يجمع بين الديكور (البوستر) والاستخدام اليومي (النوتبوك) والتخصيص (الاستيكرات)"
    ],
    whyPopular: [
      "أعلى قيمة مقابل السعر وتوفير ملحوظ",
      "يحتوي على أكثر المنتجات طلباً في المتجر",
      "مصمم ليكون أفضل مدخل متكامل لعالم Cutscene"
    ],
    steps: [
      {
        id: "poster_20_30",
        titleAr: "اختر البوستر الفني (20×30 سم)",
        type: "poster_20_30",
        sizeLabel: "20×30 cm Poster",
        icon: ImageIcon,
        description: "اختر بوستر الفيلم أو المسلسل المفضل لديك لغرفتك"
      },
      {
        id: "notebook",
        titleAr: "اختر غلاف النوتبوك A5",
        type: "notebook",
        sizeLabel: "A5 Notebook",
        icon: BookOpen,
        description: "اختر تصميم النوتبوك السينمائي المفضل"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A4",
        type: "sticker_sheet_a4",
        sizeLabel: "A4 Sticker Sheet",
        icon: Ticket,
        description: "اختر شيت الاستيكرات مقاس A4 الكبير المليء بالتصاميم"
      }
    ]
  },
  {
    id: "premium-pack",
    title: "PREMIUM PACK",
    subtitle: "THE ULTIMATE COLLECTION",
    originalPrice: 500,
    bundlePrice: 379,
    savings: 121,
    badge: "المجموعة الفاخرة 👑",
    badgeColor: "bg-purple-500/10 text-purple-600 border-purple-500/20",
    contentsList: [
      "Poster 40×60 cm (بوستر فني كبير جداً)",
      "Poster 20×30 cm (بوستر فني مقاس وسط)",
      "Notebook A5 (نوتبوك فاخر)",
      "Sticker Sheet A4 (شيت استيكرات A4 كبير)",
      "Exclusive Thank You Card (بطاقة شكراً بتصميم حصري)"
    ],
    targetAudience: [
      "لمحبي جمع المنتجات الكاملة لعالمهم السينمائي المفضل",
      "من يرغب في الحصول على التجربة الكاملة والـ VIP من Cutscene",
      "أفضل اختيار للهدايا الفخمة والمجموعات المتميزة"
    ],
    highlights: [
      "بوستران بمقاسين مختلفين (40×60 و 20×30) لديكور مميز",
      "مزيج بين المنتجات الديكورية والعملية اليومية",
      "أكبر نسبة توفير وقيمة مضافة (توفير 121 ج.م!)"
    ],
    steps: [
      {
        id: "poster_40_60",
        titleAr: "اختر البوستر الفني الكبير (40×60 سم)",
        type: "poster_40_60",
        sizeLabel: "40×60 cm Large Poster",
        icon: ImageIcon,
        description: "اختر البوستر الفني المقاس الكبير 40×60 لغرفتك"
      },
      {
        id: "poster_20_30",
        titleAr: "اختر البوستر الفني الوسط (20×30 سم)",
        type: "poster_20_30",
        sizeLabel: "20×30 cm Poster",
        icon: ImageIcon,
        description: "اختر البوستر الفني الثاني مقاس 20×30 سم"
      },
      {
        id: "notebook",
        titleAr: "اختر غلاف النوتبوك A5",
        type: "notebook",
        sizeLabel: "A5 Notebook",
        icon: BookOpen,
        description: "اختر تصميم النوتبوك السينمائي المفضل"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A4",
        type: "sticker_sheet_a4",
        sizeLabel: "A4 Sticker Sheet",
        icon: Ticket,
        description: "اختر شيت الاستيكرات مقاس A4 الكبير"
      }
    ]
  }
];

export function BundlesPage() {
  const [searchParams] = useSearchParams();
  const { addToCart } = useCart();

  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Wizard state
  const [activeBundle, setActiveBundle] = useState<BundleDefinition | null>(null);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [selectedItems, setSelectedItems] = useState<Record<string, any>>({});
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const [showNotebookSheetsStep, setShowNotebookSheetsStep] = useState(false);

  // Sheet Builder Customizer Modal state inside Bundle Wizard
  const [isSheetCustomizerOpen, setIsSheetCustomizerOpen] = useState(false);
  const [sheetCustomizerSize, setSheetCustomizerSize] = useState<"A4" | "A5">("A4");

  // Dynamic prices calculation for active bundle
  let extraNotebookPrice = 0;
  if (activeBundle) {
    const notebookStep = activeBundle.steps.find(s => s.type === "notebook");
    if (notebookStep) {
      const notebookSelection = selectedItems[notebookStep.id];
      if (notebookSelection && notebookSelection.extraPrice) {
        extraNotebookPrice = notebookSelection.extraPrice;
      }
    }
  }
  const dynamicBundlePrice = activeBundle ? (activeBundle.bundlePrice + extraNotebookPrice) : 0;
  const dynamicOriginalPrice = activeBundle ? (activeBundle.originalPrice + extraNotebookPrice) : 0;
  const dynamicSavings = dynamicOriginalPrice - dynamicBundlePrice;

  useEffect(() => {
    fetchProducts();
  }, []);

  // Open modal if pack param is present in URL (e.g., /bundles?pack=hero-pack)
  useEffect(() => {
    const packParam = searchParams.get("pack");
    if (packParam) {
      const found = BUNDLES_DATA.find(b => b.id === packParam);
      if (found) {
        startCustomizing(found);
      }
    }
  }, [searchParams]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/products");
      if (Array.isArray(res)) {
        setProducts(res);
      } else if (res && Array.isArray(res.products)) {
        setProducts(res.products);
      }
    } catch (err) {
      console.error("Failed to load products for bundle builder:", err);
    } finally {
      setLoading(false);
    }
  };

  const startCustomizing = (bundle: BundleDefinition) => {
    setActiveBundle(bundle);
    setCurrentStepIndex(0);
    setSelectedItems({});
    setProductSearchQuery("");
    setShowNotebookSheetsStep(false);
  };

  const closeWizard = () => {
    setActiveBundle(null);
    setCurrentStepIndex(0);
    setSelectedItems({});
    setShowNotebookSheetsStep(false);
  };

  // Helper to get available products for current step in wizard
  const getStepProducts = (stepType: string) => {
    if (!products.length) return [];
    
    let filtered = products;

    if (stepType === "poster_20_30" || stepType === "poster_40_60") {
      filtered = products.filter(p => p.isGallery || (p.genres && p.genres.some((g: string) => g.toLowerCase().includes("poster") || g.toLowerCase().includes("gallery"))));
      // If gallery products are empty, fallback to all products
      if (filtered.length === 0) filtered = products;
    } else if (stepType === "notebook") {
      filtered = products.filter(p => !p.isGallery && (
        p.genres?.some((g: string) => g.toLowerCase().includes("notebook") || g.toLowerCase().includes("نوت") || g.toLowerCase().includes("دفتر")) ||
        p.title?.toLowerCase().includes("notebook") || p.title?.toLowerCase().includes("نوت")
      ));
      if (filtered.length === 0) filtered = products.filter(p => !p.isGallery);
    } else if (stepType.startsWith("sticker_sheet")) {
      filtered = products.filter(p => (
        p.genres?.some((g: string) => g.toLowerCase().includes("sticker") || g.toLowerCase().includes("sheet") || g.toLowerCase().includes("استيكر")) ||
        p.title?.toLowerCase().includes("sheet") || p.title?.toLowerCase().includes("شيت")
      ));
      if (filtered.length === 0) filtered = products;
    }

    if (productSearchQuery.trim()) {
      const q = productSearchQuery.toLowerCase();
      filtered = filtered.filter(p => 
        p.title?.toLowerCase().includes(q) || 
        p.universe?.toLowerCase().includes(q) ||
        p.movie?.toLowerCase().includes(q)
      );
    }

    return filtered;
  };

  const handleSelectItem = (stepId: string, item: any) => {
    const isNotebookStep = activeBundle?.steps.find(s => s.id === stepId)?.type === "notebook";
    const existing = selectedItems[stepId];
    
    const itemWithDefaults = isNotebookStep 
      ? { 
          ...item, 
          selectedSheets: existing?.selectedSheets || "25 ورقة", 
          extraPrice: existing?.extraPrice || 0 
        }
      : item;

    setSelectedItems(prev => ({
      ...prev,
      [stepId]: itemWithDefaults
    }));
  };

  const handleAddBundleToCart = () => {
    if (!activeBundle) return;

    // Check if all steps are selected
    const unselectedStep = activeBundle.steps.find(s => !selectedItems[s.id]);
    if (unselectedStep) {
      toast.error(`برجاء اختيار ${unselectedStep.titleAr} أولاً`);
      return;
    }

    // Build detailed structured bundle payload with images for cart, checkout, admin, and telegram
    const bundleItemsData = activeBundle.steps.map(step => {
      const item = selectedItems[step.id];
      const img = item ? (item.images?.main || item.image || item.imageUrl || "") : "";
      return {
        stepId: step.id,
        stepTitle: step.titleAr,
        sizeLabel: step.type === "notebook" ? `${step.sizeLabel} (${item?.selectedSheets || "25 ورقة"})` : step.sizeLabel,
        title: item?.title || 'افتراضي',
        image: img,
        customTextData: item?.customTextData || null
      };
    });

    // Build readable summary lines for customText fallback
    const itemsSummary: string[] = activeBundle.steps.map(step => {
      const item = selectedItems[step.id];
      if (!item) return `• ${step.sizeLabel}: لم يتم الاختيار`;

      if (step.type === "notebook") {
        return `• ${step.sizeLabel}: ${item.title || 'نوتبوك'} (${item.selectedSheets || "25 ورقة"})`;
      }

      if (item.customTextData) {
        try {
          const parsed = JSON.parse(item.customTextData);
          const placements = parsed.placements || [];
          const stickerNames = placements.map((p: any) => p.title).filter(Boolean);
          const counts: Record<string, number> = {};
          stickerNames.forEach((name: string) => {
            counts[name] = (counts[name] || 0) + 1;
          });
          const formattedStickers = Object.entries(counts)
            .map(([name, count]) => (count > 1 ? `${name} (x${count})` : name))
            .join(' + ');

          return `• ${step.sizeLabel}: ${item.title || 'شيت استيكرات مخصص'} [الاستيكرات: ${formattedStickers || 'بدون استيكرات'}]`;
        } catch (e) {
          return `• ${step.sizeLabel}: ${item.title || 'شيت استيكرات مخصص'}`;
        }
      }

      return `• ${step.sizeLabel}: ${item.title || 'افتراضي'}`;
    });

    itemsSummary.push("• بطاقة شكراً بتصميم حصري (تأتي مجاناً)");
    itemsSummary.push("• QR Code محتوى حصري والـ Wallpapers داخل التغليف");

    const bundleCustomPayload = {
      isBundle: true,
      bundleId: activeBundle.id,
      bundleTitle: activeBundle.title,
      items: bundleItemsData,
      summaryText: `محتويات البندل المختارة بالتفصيل:\n${itemsSummary.join('\n')}`
    };

    const bundleItem = {
      productId: `bundle-${activeBundle.id}-${Date.now()}`,
      title: `Cutscene Bundle: ${activeBundle.title}`,
      price: dynamicBundlePrice,
      size: activeBundle.id === "starter-pack" ? "A5 Collection Set" : activeBundle.id === "hero-pack" ? "Hero Collection Set" : "Premium VIP Set",
      color: "Cutscene Collection",
      quantity: 1,
      image: getImageUrl(selectedItems[activeBundle.steps[0].id]?.images?.main || selectedItems[activeBundle.steps[0].id]?.image || ""),
      customText: JSON.stringify(bundleCustomPayload)
    };

    addToCart(bundleItem);

    toast.success(`تمت إضافة ${activeBundle.title} بالكامل إلى السلة بنجاح! 🎁`, {
      duration: 4000,
      icon: '🎉'
    });

    closeWizard();
  };

  return (
    <div className="min-h-screen bg-gray-50/50 pb-24 pt-6 px-3 sm:px-6 dir-rtl" dir="rtl">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header Section */}
        <div className="text-center space-y-3 pt-2">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 border border-purple-500/20 text-purple-600 text-xs font-black uppercase tracking-widest shadow-sm">
            <Gift className="h-4 w-4 animate-bounce" />
            <span>CUTSCENE COLLECTIONS • مجموعات التوفير</span>
          </div>
          
          <h1 className="font-['Cairo','Alexandria',sans-serif] not-italic text-3xl sm:text-5xl font-black tracking-tight text-brand-dark" style={{ fontStyle: 'normal' }}>
            اختر البندل <span className="text-purple-600 underline decoration-4 underline-offset-[8px]">المناسب لك</span>
          </h1>
          
          <p className="text-gray-600 text-xs sm:text-base font-semibold max-w-2xl mx-auto leading-relaxed">
            اختر البندل المناسب لاحتياجك، ثم قم بتخصيص واختيار كل منتج داخله (البوستر، النوتبوك، والاستيكرات) خطوة بخطوة مع توفير حصري هائل!
          </p>
        </div>

        {/* Global Features Banner */}
        <div className="bg-gradient-to-r from-brand-dark via-gray-900 to-brand-dark rounded-3xl p-4 sm:p-6 text-white shadow-xl border border-white/10 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-right">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-500/30 text-purple-300 shrink-0 hidden sm:flex">
              <QrCode className="h-8 w-8" />
            </div>
            <div>
              <h3 className="font-brand text-base sm:text-lg font-bold text-white flex items-center gap-2 justify-center md:justify-start">
                <Sparkles className="h-4 w-4 text-purple-400" />
                مميزات إضافية مع جميع البندلات 🎁
              </h3>
              <p className="text-xs sm:text-sm text-gray-300 mt-1">
                تأتي جميع المجموعات مع <strong>Thank You Card بتصميم حصري</strong> + <strong>كود QR داخل التغليف</strong> للوصول لخلفيات الموبايل واللابتوب.
              </p>
            </div>
          </div>
          
          <div className="shrink-0">
            <span className="px-4 py-2 rounded-2xl bg-white/10 border border-white/15 text-xs font-mono font-bold text-purple-300 backdrop-blur-md">
              Free Wallpapers & Gift Cards
            </span>
          </div>
        </div>

        {/* Bundles Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8 pt-2">
          {BUNDLES_DATA.map((bundle) => {
            return (
              <div
                key={bundle.id}
                className={`relative rounded-3xl bg-white border transition-all duration-300 flex flex-col justify-between overflow-hidden shadow-sm hover:shadow-2xl hover:-translate-y-1 ${
                  bundle.isPopular 
                    ? "border-amber-400 ring-2 ring-amber-400/30 shadow-amber-500/10" 
                    : "border-gray-200 hover:border-purple-300"
                }`}
              >
                {/* Popular Highlight Top Ribbon */}
                {bundle.isPopular && (
                  <div className="bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 py-1.5 px-4 text-center text-xs font-black text-black uppercase tracking-widest flex items-center justify-center gap-2 shadow-sm">
                    <Flame className="h-4 w-4 fill-black" />
                    <span>MOST POPULAR • الأكثر مبيعاً في المتجر</span>
                  </div>
                )}

                <div className="p-5 sm:p-7 space-y-6">
                  {/* Card Header */}
                  <div className="space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className={`px-3 py-1 rounded-full text-[11px] font-bold border ${bundle.badgeColor}`}>
                        {bundle.badge}
                      </span>
                      <span className="text-[10px] font-mono uppercase font-bold text-gray-400 tracking-wider">
                        {bundle.subtitle}
                      </span>
                    </div>

                    <h2 className="font-brand text-2xl sm:text-3xl font-black uppercase tracking-tight text-brand-dark">
                      {bundle.title}
                    </h2>
                  </div>

                  {/* Pricing Box */}
                  <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100 space-y-2">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs text-gray-500 font-bold">سعر البندل الحصري:</span>
                      <div className="text-right">
                        <span className="text-2xl sm:text-3xl font-black text-brand-primary font-mono leading-none">
                          {bundle.bundlePrice} <span className="text-xs">ج.م</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-1 border-t border-gray-200/60">
                      <span className="text-gray-400 line-through font-mono">
                        السعر الأصلي: {bundle.originalPrice} ج.م
                      </span>
                      <span className="bg-emerald-500/10 text-emerald-700 font-black px-2.5 py-0.5 rounded-full border border-emerald-500/20">
                        توفير {bundle.savings} ج.م 🔥
                      </span>
                    </div>
                  </div>

                  {/* Contents List */}
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-black uppercase text-gray-700 tracking-wider flex items-center gap-1.5">
                      <Package className="h-4 w-4 text-purple-600" />
                      محتويات البندل:
                    </h4>
                    <ul className="space-y-1.5">
                      {bundle.contentsList.map((item, idx) => (
                        <li key={idx} className="text-xs sm:text-sm text-gray-700 flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                          <span className="font-semibold">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Target Audience */}
                  <div className="space-y-2 pt-2 border-t border-gray-100">
                    <h4 className="text-xs font-black uppercase text-gray-700 tracking-wider flex items-center gap-1.5">
                      <Info className="h-4 w-4 text-blue-500" />
                      مناسب لمين؟
                    </h4>
                    <ul className="space-y-1">
                      {bundle.targetAudience.map((target, idx) => (
                        <li key={idx} className="text-xs text-gray-600 flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-400 shrink-0" />
                          <span>{target}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Why Popular / Highlights if any */}
                  {bundle.whyPopular && (
                    <div className="space-y-1.5 bg-amber-50/70 p-3 rounded-2xl border border-amber-200/60 text-xs text-amber-900">
                      <span className="font-black block text-[11px] uppercase text-amber-800">لماذا هو الأكثر مبيعاً؟</span>
                      <ul className="space-y-1 list-disc list-inside text-[11px]">
                        {bundle.whyPopular.map((wp, idx) => (
                          <li key={idx}>{wp}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Bottom Action Button */}
                <div className="p-5 sm:p-7 pt-0">
                  <button
                    onClick={() => startCustomizing(bundle)}
                    className={`w-full py-4 rounded-2xl font-black uppercase text-sm sm:text-base tracking-wider transition-all duration-300 flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-95 ${
                      bundle.isPopular
                        ? "bg-gradient-to-r from-amber-500 to-amber-600 text-black hover:brightness-110 shadow-amber-500/25"
                        : "bg-brand-dark text-white hover:bg-brand-primary shadow-brand-dark/20"
                    }`}
                  >
                    <Sparkles className="h-5 w-5" />
                    <span>تخصيص واختيار المنتجات</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interactive Bundle Customization Wizard Modal */}
      <AnimatePresence>
        {activeBundle && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-2 sm:p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white rounded-3xl border border-gray-200 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-brand-dark"
            >
              {/* Wizard Modal Top Header */}
              <div className="bg-gradient-to-r from-brand-dark via-gray-900 to-brand-dark p-4 sm:p-6 text-white flex items-center justify-between border-b border-gray-800">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-black uppercase tracking-wider">
                      {activeBundle.title} Builder
                    </span>
                    <span className="text-xs text-emerald-400 font-mono font-bold">
                      {dynamicBundlePrice} ج.م (توفير {dynamicSavings} ج.م)
                    </span>
                  </div>
                  <h3 className="text-base sm:text-xl font-black font-brand text-white">
                    {currentStepIndex < activeBundle.steps.length 
                      ? activeBundle.steps[currentStepIndex].titleAr 
                      : "مراجعة وتأكيد البندل بالكامل 🎁"}
                  </h3>
                </div>

                <button
                  onClick={closeWizard}
                  className="p-2 rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-colors"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Steps Progress Indicator */}
              <div className="bg-gray-100 p-3 sm:p-4 border-b border-gray-200">
                <div className="flex items-center justify-between max-w-xl mx-auto gap-2">
                  {activeBundle.steps.map((step, idx) => {
                    const isCompleted = !!selectedItems[step.id];
                    const isCurrent = currentStepIndex === idx;

                    return (
                      <React.Fragment key={step.id}>
                        <button
                          onClick={() => {
                            setCurrentStepIndex(idx);
                            setShowNotebookSheetsStep(false);
                          }}
                          className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl text-xs font-bold transition-all ${
                            isCurrent
                              ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                              : isCompleted
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-white text-gray-500 border border-gray-200"
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <span className="w-4 h-4 rounded-full bg-gray-200 text-gray-700 text-[10px] flex items-center justify-center font-mono">
                              {idx + 1}
                            </span>
                          )}
                          <span className="hidden sm:inline">{step.sizeLabel}</span>
                        </button>
                        
                        {idx < activeBundle.steps.length - 1 && (
                          <div className={`h-0.5 flex-1 rounded ${idx < currentStepIndex ? "bg-emerald-500" : "bg-gray-300"}`} />
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Summary Review Step Dot */}
                  <button
                    onClick={() => {
                      setCurrentStepIndex(activeBundle.steps.length);
                      setShowNotebookSheetsStep(false);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl text-xs font-bold transition-all ${
                      currentStepIndex === activeBundle.steps.length
                        ? "bg-brand-primary text-white shadow-md"
                        : "bg-white text-gray-500 border border-gray-200"
                    }`}
                  >
                    <Gift className="h-3.5 w-3.5" />
                    <span>الملخص</span>
                  </button>
                </div>
              </div>

              {/* Step Content Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
                {currentStepIndex < activeBundle.steps.length ? (
                  // Selection View
                  <div className="space-y-4">
                    {activeBundle.steps[currentStepIndex].type.startsWith("sticker_sheet") ? (
                      (() => {
                        const currentStep = activeBundle.steps[currentStepIndex];
                        const isA4 = currentStep.type === "sticker_sheet_a4";
                        const targetSize: "A4" | "A5" = isA4 ? "A4" : "A5";
                        const currentSelection = selectedItems[currentStep.id];

                        return (
                          <div className="space-y-6 py-4 max-w-2xl mx-auto text-brand-dark">
                            <div className="bg-gradient-to-r from-purple-950 via-gray-900 to-brand-dark p-6 sm:p-8 rounded-3xl text-white shadow-xl border border-purple-800/50 space-y-4 text-center sm:text-right">
                              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 text-xs font-bold">
                                <Sparkles className="h-4 w-4 text-purple-400" />
                                <span>Sticker Sheet Builder • صمم شيت استيكرات {targetSize}</span>
                              </div>
                              
                              <h3 className="font-brand text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">
                                اصنع شيت الاستيكرات الخاص بك بمقاس {targetSize}
                              </h3>
                              
                              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                                في هذه الخطوة، يتم فتح أداة تصميم الشيت مخصصة بمقاس <strong>{targetSize}</strong>. اختر الاستيكرات التي تفضلها من الكتالوج ورتبهم على الورقة بنفسك لتخصيص البندل بالكامل!
                              </p>

                              <div className="pt-2">
                                <button
                                  onClick={() => {
                                    setSheetCustomizerSize(targetSize);
                                    setIsSheetCustomizerOpen(true);
                                  }}
                                  className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-gradient-to-r from-purple-500 to-pink-600 text-white font-black text-sm sm:text-base hover:brightness-110 transition-all shadow-lg shadow-purple-500/30 flex items-center justify-center gap-2.5 mx-auto sm:mx-0 active:scale-95"
                                >
                                  <Ticket className="h-5 w-5" />
                                  <span>{currentSelection ? `تعديل تصميم شيت ${targetSize} ✏` : `🎨 ابدأ تصميم واختيار استيكرات شيت ${targetSize} الآن`}</span>
                                </button>
                              </div>
                            </div>

                            {currentSelection ? (
                              <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-5 space-y-4 shadow-sm">
                                <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                                  <div className="flex items-center gap-3">
                                    <div className="w-16 h-20 rounded-xl overflow-hidden bg-white border border-emerald-300 shrink-0 shadow-md">
                                      <StickerSheetThumbnail
                                        customText={currentSelection.customTextData}
                                        fallbackImage={currentSelection.image}
                                        size={targetSize === "A4" ? "210x297mm" : "148x210mm"}
                                        className="w-full h-full"
                                      />
                                    </div>
                                    <div className="space-y-1">
                                      <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs">
                                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                        <span>تم تجهيز واعتماد الشيت المخصص بنجاح</span>
                                      </div>
                                      <h4 className="font-bold text-sm text-emerald-950">
                                        {currentSelection.title || `شيت استيكرات مخصص ${targetSize}`}
                                      </h4>
                                      <p className="text-xs text-emerald-700 font-semibold">
                                        تم وضع {currentSelection.placementCount || 'عدة'} استيكرات مخصصة على الشيت ✔
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    onClick={() => {
                                      setSheetCustomizerSize(targetSize);
                                      setIsSheetCustomizerOpen(true);
                                    }}
                                    className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors shrink-0 shadow-sm"
                                  >
                                    تعديل أو تغيير الاستيكرات ✏
                                  </button>
                                </div>

                                {/* List placed stickers chips */}
                                {(() => {
                                  if (!currentSelection.customTextData) return null;
                                  try {
                                    const parsed = JSON.parse(currentSelection.customTextData);
                                    const placements = parsed.placements || [];
                                    if (!placements.length) return null;
                                    return (
                                      <div className="pt-3 border-t border-emerald-200/60 space-y-2">
                                        <span className="text-xs font-bold text-emerald-900 block">
                                          🏷️ الاستيكرات الموضوعة على الشيت ({placements.length}):
                                        </span>
                                        <div className="flex flex-wrap gap-1.5">
                                          {placements.map((p: any, idx: number) => (
                                            <span key={idx} className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-[11px] font-semibold flex items-center gap-1.5 shadow-xs">
                                              {p.imageUrl && (
                                                <img src={getImageUrl(p.imageUrl, "w100")} alt="" className="w-4 h-4 rounded object-cover" />
                                              )}
                                              <span>{p.title || `استيكر ${idx+1}`}</span>
                                            </span>
                                          ))}
                                        </div>
                                      </div>
                                    );
                                  } catch (e) {
                                    return null;
                                  }
                                })()}
                              </div>
                            ) : (
                              <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-xs text-amber-900 flex items-center gap-3">
                                <Info className="h-5 w-5 text-amber-600 shrink-0" />
                                <span>برجاء الضغط على زر "تصميم واختيار استيكرات شيت {targetSize}" لأول مرة لتحديد الاستيكرات ورسومات الشيت الخاصة بك.</span>
                              </div>
                            )}
                          </div>
                        );
                      })()
                    ) : (
                      <>
                        {activeBundle.steps[currentStepIndex].type === "notebook" && showNotebookSheetsStep ? (
                          <div className="space-y-6 max-w-xl mx-auto py-6" dir="rtl">
                            <div className="text-center space-y-2">
                              <div className="inline-flex items-center justify-center p-3.5 bg-purple-100 text-purple-700 rounded-full mb-2">
                                <BookOpen className="h-6 w-6" />
                              </div>
                              <h3 className="font-brand text-2xl font-black text-gray-900">تخصيص النوتبوك (Select Sheets Count)</h3>
                              <p className="text-sm text-gray-600">اختر عدد الأوراق المناسب لتصميم النوتبوك الذي حددته</p>
                            </div>

                            {(() => {
                              const currentStepId = activeBundle.steps[currentStepIndex].id;
                              const selection = selectedItems[currentStepId];
                              if (!selection) return null;
                              const selectedSheets = selection.selectedSheets || "25 ورقة";
                              
                              return (
                                <div className="space-y-6">
                                  <div className="bg-purple-50/70 border border-purple-200 rounded-3xl p-5 flex items-center gap-4">
                                    <img 
                                      src={getImageUrl(selection.images?.main || selection.image || "")} 
                                      className="w-16 h-24 rounded-2xl object-cover border border-purple-100 shadow-md" 
                                      referrerPolicy="no-referrer"
                                    />
                                    <div className="text-right space-y-1">
                                      <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider bg-purple-100 px-2.5 py-0.5 rounded-full">تم اختيار الغلاف بنجاح</span>
                                      <h4 className="font-brand font-black text-base text-purple-950 mt-1">{selection.title}</h4>
                                      <p className="text-xs text-purple-700 font-medium">الآن، حدد حجم/عدد الأوراق المناسب لتجهيزه لك:</p>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {[
                                      { label: "25 ورقة", desc: "مناسب للملاحظات السريعة والرسم الخفيف", priceText: "سعر البندل العادي", extra: 0 },
                                      { label: "50 ورقة", desc: "ضعف عدد الأوراق لرسومات وكتابات أكثر", priceText: "+15 ج.م فقط", extra: 15 }
                                    ].map((opt) => {
                                      const isSheetsSelected = selectedSheets === opt.label;
                                      return (
                                        <button
                                          key={opt.label}
                                          onClick={() => {
                                            setSelectedItems(prev => ({
                                              ...prev,
                                              [currentStepId]: {
                                                ...prev[currentStepId],
                                                selectedSheets: opt.label,
                                                extraPrice: opt.extra
                                              }
                                            }));
                                          }}
                                          className={cn(
                                            "p-5 rounded-2xl border-2 transition-all flex flex-col text-right gap-2 cursor-pointer",
                                            isSheetsSelected
                                              ? "border-purple-600 bg-purple-50/30 shadow-md"
                                              : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50/50"
                                          )}
                                        >
                                          <div className="flex items-center justify-between w-full">
                                            <span className="font-brand font-black text-lg text-purple-950">{opt.label}</span>
                                            <span className={cn(
                                              "text-xs px-3 py-1 rounded-full font-bold",
                                              isSheetsSelected ? "bg-purple-600 text-white" : "bg-purple-100 text-purple-800"
                                            )}>{opt.priceText}</span>
                                          </div>
                                          <p className="text-xs text-gray-500 leading-relaxed">{opt.desc}</p>
                                        </button>
                                      );
                                    })}
                                  </div>

                                  <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-100">
                                    <button
                                      onClick={() => setShowNotebookSheetsStep(false)}
                                      className="px-5 py-3 rounded-xl border border-gray-200 text-gray-600 text-xs font-bold hover:bg-gray-50 transition-colors"
                                    >
                                      الرجوع لتغيير الغلاف
                                    </button>
                                    <button
                                      onClick={() => {
                                        setShowNotebookSheetsStep(false);
                                        setCurrentStepIndex(prev => prev + 1);
                                      }}
                                      className="px-6 py-3 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700 transition-colors shadow-md shadow-purple-600/10 flex items-center gap-1.5"
                                    >
                                      <span>تأكيد واستمرار</span>
                                      <ArrowLeft className="h-4 w-4" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          <>
                            {/* Search bar inside wizard */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                              <p className="text-xs sm:text-sm text-gray-600 font-semibold">
                                {activeBundle.steps[currentStepIndex].description}
                              </p>

                              <div className="relative w-full sm:w-64">
                                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                <input
                                  type="text"
                                  placeholder="ابحث عن التصميم..."
                                  value={productSearchQuery}
                                  onChange={(e) => setProductSearchQuery(e.target.value)}
                                  className="w-full rounded-xl bg-gray-50 border border-gray-200 py-2 pr-9 pl-3 text-xs text-gray-800 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                />
                              </div>
                            </div>

                            {/* Products Grid */}
                        {loading ? (
                          <div className="text-center py-12 text-gray-500 font-bold">جاري تحميل المنتجات المتاحة...</div>
                        ) : getStepProducts(activeBundle.steps[currentStepIndex].type).length === 0 ? (
                          <div className="text-center py-12 bg-gray-50 rounded-2xl border border-dashed border-gray-300 text-gray-500">
                            لم نجد منتجات طابقت بحثك في هذه الفئة. جرب البحث بكلمات أخرى.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                            {getStepProducts(activeBundle.steps[currentStepIndex].type).map((product) => {
                              const currentStepId = activeBundle.steps[currentStepIndex].id;
                              const isSelected = selectedItems[currentStepId]?.id === product.id;
                              const imgUrl = getImageUrl(product.images?.main || product.image || "", "w300");

                              return (
                                <div
                                  key={product.id}
                                  onClick={() => handleSelectItem(currentStepId, product)}
                                  className={`group relative rounded-2xl border p-2.5 sm:p-3 flex flex-col justify-between cursor-pointer transition-all duration-200 overflow-hidden ${
                                    isSelected
                                      ? "border-emerald-500 bg-emerald-50/30 ring-2 ring-emerald-500/30 shadow-md"
                                      : "border-gray-200 hover:border-purple-300 hover:shadow-md bg-white"
                                  }`}
                                >
                                  {/* Selection Badge */}
                                  {isSelected && (
                                    <div className="absolute top-2 left-2 z-10 bg-emerald-500 text-white p-1 rounded-full shadow-md">
                                      <Check className="h-4 w-4" />
                                    </div>
                                  )}

                                  {/* Image Container */}
                                  <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-gray-100 mb-2">
                                    <img
                                      src={imgUrl}
                                      alt={product.title}
                                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      referrerPolicy="no-referrer"
                                    />
                                  </div>

                                  {/* Title */}
                                  <div className="space-y-1">
                                    <h4 className="font-bold text-xs sm:text-sm text-gray-900 line-clamp-1 group-hover:text-purple-600 transition-colors">
                                      {product.title}
                                    </h4>
                                    {product.universe && (
                                      <p className="text-[10px] text-gray-500 font-mono truncate">
                                        {product.universe}
                                      </p>
                                    )}
                                  </div>

                                  {/* Select Button */}
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleSelectItem(currentStepId, product);
                                    }}
                                    className={`w-full mt-3 py-2 rounded-xl text-xs font-bold transition-all ${
                                      isSelected
                                        ? "bg-emerald-600 text-white"
                                        : "bg-gray-100 text-gray-700 hover:bg-purple-600 hover:text-white"
                                    }`}
                                  >
                                    {isSelected ? "تم الاختيار ✔" : "اختر هذا التصميم"}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}
                  </>
                )}
                  </div>
                ) : (
                  // Final Review & Summary Step
                  <div className="space-y-6 max-w-2xl mx-auto py-2">
                    <div className="text-center space-y-1">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-700 text-xs font-bold border border-emerald-500/20">
                        <CheckCircle2 className="h-4 w-4" />
                        مراجعة جميع منتجات البندل
                      </div>
                      <h3 className="font-brand text-2xl font-black text-brand-dark">
                        تأكيد محتويات {activeBundle.title}
                      </h3>
                    </div>

                    {/* Summary Cards of chosen items */}
                    <div className="space-y-3">
                      {activeBundle.steps.map((step) => {
                        const item = selectedItems[step.id];
                        const imgUrl = item ? getImageUrl(item.images?.main || item.image || "", "w200") : "";
                        const isStickerSheetStep = step.type.startsWith("sticker_sheet");

                        return (
                          <div key={step.id} className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-200">
                            <div className="h-20 w-16 rounded-xl overflow-hidden bg-white border border-gray-200 shrink-0 shadow-sm flex items-center justify-center">
                              {item?.customTextData ? (
                                <StickerSheetThumbnail
                                  customText={item.customTextData}
                                  fallbackImage={item.image}
                                  size={step.type === "sticker_sheet_a4" ? "210x297mm" : "148x210mm"}
                                  className="w-full h-full"
                                />
                              ) : imgUrl ? (
                                <img src={imgUrl} alt={item?.title} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400">
                                  <ImageIcon className="h-6 w-6" />
                                </div>
                              )}
                            </div>

                            <div className="flex-1 min-w-0 space-y-1">
                              <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block">
                                {step.titleAr}
                              </span>
                              <h4 className="font-bold text-sm text-gray-900 truncate">
                                {item ? item.title : "لم يتم الاختيار بعد"}
                              </h4>
                              <p className="text-xs text-gray-500 font-mono">{step.sizeLabel}</p>

                              {/* If sticker sheet step, render list of chosen stickers */}
                              {isStickerSheetStep && item?.customTextData && (() => {
                                try {
                                  const parsed = JSON.parse(item.customTextData);
                                  const placements = parsed.placements || [];
                                  if (!placements.length) return null;
                                  return (
                                    <div className="pt-1 flex flex-wrap gap-1">
                                      {placements.map((p: any, idx: number) => (
                                        <span key={idx} className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 text-[10px] font-bold border border-purple-200/60">
                                          {p.title || `استيكر ${idx+1}`}
                                        </span>
                                      ))}
                                    </div>
                                  );
                                } catch (e) {
                                  return null;
                                }
                              })()}
                            </div>

                            <button
                              onClick={() => {
                                const idx = activeBundle.steps.findIndex(s => s.id === step.id);
                                if (idx !== -1) setCurrentStepIndex(idx);
                              }}
                              className="text-xs font-bold text-purple-600 hover:underline px-2 py-1 shrink-0"
                            >
                              تغيير ✏
                            </button>
                          </div>
                        );
                      })}

                      {/* Included Thank You Card */}
                      <div className="flex items-center gap-4 bg-purple-50/70 p-3.5 rounded-2xl border border-purple-200 text-purple-950">
                        <div className="h-12 w-12 rounded-xl bg-purple-100 flex items-center justify-center text-purple-600 shrink-0 font-bold">
                          🎁
                        </div>
                        <div className="flex-1">
                          <h4 className="font-bold text-xs sm:text-sm text-purple-900">
                            بطاقة شكراً بتصميم حصري + QR Code الخلفيات (مجاناً)
                          </h4>
                          <p className="text-[11px] text-purple-700">تأتي تلقائياً داخل التغليف مع كل البندلات</p>
                        </div>
                      </div>
                    </div>

                    {/* Final Price Breakdown */}
                    <div className="bg-gradient-to-br from-brand-dark to-gray-900 text-white rounded-3xl p-5 border border-gray-800 space-y-3">
                      <div className="flex items-center justify-between text-xs text-gray-300">
                        <span>إجمالي القيمة الفردية للمنتجات:</span>
                        <span className="line-through font-mono text-gray-400">{dynamicOriginalPrice} ج.م</span>
                      </div>
                      <div className="flex items-center justify-between text-sm font-bold text-emerald-400">
                        <span>التوفير الحقيقي مع البندل:</span>
                        <span className="bg-emerald-500/20 px-3 py-1 rounded-full border border-emerald-500/30">
                          توفير {dynamicSavings} ج.م 🔥
                        </span>
                      </div>
                      <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                        <span className="font-brand text-lg font-bold">سعر البندل النهائي:</span>
                        <span className="text-3xl font-black font-mono text-brand-primary">
                          {dynamicBundlePrice} <span className="text-xs">ج.م</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Wizard Footer Controls */}
              <div className="bg-gray-50 p-4 border-t border-gray-200 flex items-center justify-between gap-3">
                <button
                  onClick={() => {
                    if (showNotebookSheetsStep) {
                      setShowNotebookSheetsStep(false);
                    } else if (currentStepIndex > 0) {
                      setCurrentStepIndex(prev => prev - 1);
                      setShowNotebookSheetsStep(false);
                    } else {
                      closeWizard();
                    }
                  }}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-bold text-xs sm:text-sm hover:bg-gray-100 transition-colors flex items-center gap-1.5"
                >
                  <ArrowRight className="h-4 w-4" />
                  <span>{(currentStepIndex === 0 && !showNotebookSheetsStep) ? "إلغاء" : "السابق"}</span>
                </button>

                {currentStepIndex < activeBundle.steps.length ? (
                  <button
                    disabled={!selectedItems[activeBundle.steps[currentStepIndex].id]}
                    onClick={() => {
                      const currentStep = activeBundle.steps[currentStepIndex];
                      if (currentStep.type === "notebook" && !showNotebookSheetsStep) {
                        setShowNotebookSheetsStep(true);
                      } else {
                        setShowNotebookSheetsStep(false);
                        setCurrentStepIndex(prev => prev + 1);
                      }
                    }}
                    className="px-6 py-2.5 rounded-xl bg-purple-600 text-white font-bold text-xs sm:text-sm hover:bg-purple-700 disabled:opacity-50 transition-all flex items-center gap-1.5 shadow-md shadow-purple-600/20"
                  >
                    <span>التالي</span>
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={handleAddBundleToCart}
                    className="px-8 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-sm sm:text-base hover:brightness-110 transition-all shadow-lg shadow-emerald-500/25 flex items-center gap-2"
                  >
                    <ShoppingCart className="h-5 w-5" />
                    <span>إضافة البندل بالكامل إلى السلة ({dynamicBundlePrice} ج.م)</span>
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Interactive Sheet Customizer Overlay for Bundle */}
      <AnimatePresence>
        {isSheetCustomizerOpen && (
          <div className="fixed inset-0 z-[120] bg-white overflow-y-auto" dir="rtl">
            <div className="bg-brand-dark text-white px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between sticky top-0 z-50 border-b border-gray-800 shadow-md">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  <Ticket className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base text-white">
                    تخصيص شيت الاستيكرات للبندل (مقاس {sheetCustomizerSize})
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    اختر الاستيكرات ورتبها على Canvas الورقة بمقاس {sheetCustomizerSize} ثم اضغط اعتماد للبندل
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsSheetCustomizerOpen(false)}
                className="p-2 rounded-full bg-white/10 text-white/70 hover:bg-white/20 hover:text-white transition-colors"
                title="إغلاق المصمم"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-2 sm:p-4">
              <CreateYourSheet
                initialTargetSize={sheetCustomizerSize}
                isBundleMode={true}
                onConfirmForBundle={(customSheetData) => {
                  if (activeBundle) {
                    const currentStepId = activeBundle.steps[currentStepIndex].id;
                    handleSelectItem(currentStepId, {
                      id: `custom-sheet-${Date.now()}`,
                      title: customSheetData.title,
                      image: customSheetData.imageUrl,
                      customTextData: customSheetData.customTextData,
                      placementCount: customSheetData.placementCount,
                      templateName: customSheetData.templateName
                    });
                  }
                  setIsSheetCustomizerOpen(false);
                }}
              />
            </div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
