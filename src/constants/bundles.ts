// Read by the bundles page and by the server when it prices an order.
export const NOTEBOOK_50_SHEETS_EXTRA = 15;

export interface BundleDefinition {
  id: string;
  title: string;
  /** What customers read. */
  name: string;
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
    description: string;
  }[];
}

export const BUNDLES_DATA: BundleDefinition[] = [
  {
    id: "starter-pack",
    title: "STARTER PACK",
    name: "بندل البداية",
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
        description: "اختر غلاف النوتبوك المفضل لديك من مجموعتنا السينمائية"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A5",
        type: "sticker_sheet_a5",
        sizeLabel: "A5 Sticker Sheet",
        description: "اختر شيت الاستيكرات المقاوم للماء بتصاميمك المفضلة"
      }
    ]
  },
  {
    id: "hero-pack",
    title: "HERO PACK",
    name: "بندل البطل",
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
        description: "اختر بوستر الفيلم أو المسلسل المفضل لديك لغرفتك"
      },
      {
        id: "notebook",
        titleAr: "اختر غلاف النوتبوك A5",
        type: "notebook",
        sizeLabel: "A5 Notebook",
        description: "اختر تصميم النوتبوك السينمائي المفضل"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A4",
        type: "sticker_sheet_a4",
        sizeLabel: "A4 Sticker Sheet",
        description: "اختر شيت الاستيكرات مقاس A4 الكبير المليء بالتصاميم"
      }
    ]
  },
  {
    id: "premium-pack",
    title: "PREMIUM PACK",
    name: "البندل الكبير",
    subtitle: "THE ULTIMATE COLLECTION",
    originalPrice: 500,
    bundlePrice: 379,
    savings: 121,
    badge: "المجموعة الفاخرة 👑",
    badgeColor: "bg-ink-500/10 text-ink-600 border-ink-500/20",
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
        description: "اختر البوستر الفني المقاس الكبير 40×60 لغرفتك"
      },
      {
        id: "poster_20_30",
        titleAr: "اختر البوستر الفني الوسط (20×30 سم)",
        type: "poster_20_30",
        sizeLabel: "20×30 cm Poster",
        description: "اختر البوستر الفني الثاني مقاس 20×30 سم"
      },
      {
        id: "notebook",
        titleAr: "اختر غلاف النوتبوك A5",
        type: "notebook",
        sizeLabel: "A5 Notebook",
        description: "اختر تصميم النوتبوك السينمائي المفضل"
      },
      {
        id: "sticker_sheet",
        titleAr: "اختر شيت الاستيكرات A4",
        type: "sticker_sheet_a4",
        sizeLabel: "A4 Sticker Sheet",
        description: "اختر شيت الاستيكرات مقاس A4 الكبير"
      }
    ]
  }
];
