export const A5_WIDTH_MM = 148;
export const A5_HEIGHT_MM = 210;
export const SHEET_GAP_MM = 2;

export interface StickerSafeArea {
  x: number;      // mm from left
  y: number;      // mm from top
  width: number;  // mm width
  height: number; // mm height
}

export interface StickerSheetTemplate {
  id: string;
  name: string;           // e.g. "A5 Standard Sheet", "A4 Large Sheet"
  widthMm: number;        // e.g. 148 mm
  heightMm: number;       // e.g. 210 mm
  imageUrl: string;
  safeArea: StickerSafeArea;
  pricePerSheet: number;  // e.g. 100 EGP
  description?: string;
  isDefault?: boolean;
}

export const DEFAULT_SHEET_TEMPLATES: StickerSheetTemplate[] = [
  {
    id: "template-a5-standard",
    name: "شيت A5 قياسي (A5 Standard Sheet)",
    widthMm: 148,
    heightMm: 210,
    imageUrl: "",
    safeArea: {
      x: 10,
      y: 10,
      width: 128,
      height: 190,
    },
    pricePerSheet: 100,
    description: "شيت استيكرات مقاس A5 أبعاد 148 × 210 مم",
    isDefault: true,
  },
  {
    id: "template-a4-mega",
    name: "شيت A4 ضخم (A4 Mega Sheet)",
    widthMm: 210,
    heightMm: 297,
    imageUrl: "",
    safeArea: {
      x: 12,
      y: 12,
      width: 186,
      height: 273,
    },
    pricePerSheet: 180,
    description: "شيت استيكرات كبير مقاس A4 يتسع لعدد أكبر من الاستيكرات",
    isDefault: false,
  },
  {
    id: "template-a3-ultra",
    name: "شيت A3 فائق الضخامة (A3 Ultra Sheet)",
    widthMm: 297,
    heightMm: 420,
    imageUrl: "",
    safeArea: {
      x: 15,
      y: 15,
      width: 267,
      height: 390,
    },
    pricePerSheet: 320,
    description: "شيت استيكرات فائق الضخامة مقاس A3 يتسع لكمية هائلة من الاستيكرات",
    isDefault: false,
  },
];

export const DEFAULT_SHEET_TEMPLATE: StickerSheetTemplate = DEFAULT_SHEET_TEMPLATES[0];

