import React, { useState, useEffect, useRef } from "react";
import { Page, Tabs, btn } from "./ui";
import { 
  Layers, 
  Upload, 
  Plus, 
  Trash2, 
  RotateCw, 
  Download, 
  Sparkles, 
  Search, 
  Image as ImageIcon, 
  RefreshCw, 
  Sliders, 
  Copy, 
  Square,
  Scissors,
  ZoomIn,
  ZoomOut,
  FolderOpen,
  Info,
  CheckCircle2,
  Cpu,
  Maximize2
} from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../../lib/api";
import { getImageUrl } from "../../lib/utils";
import { 
  analyzeAndTrimImage, 
  packStickersWithContourNesting, 
  ContourStickerItem,
  ContourPlacedSticker
} from "../../lib/contourPacking";
import { packCustomStickersIntoSheet, SelectedStickerItem } from "../../lib/sheetPacking";

interface CustomUploadedImage {
  id: string;
  title: string;
  imageUrl: string;
  widthCm: number;
  heightCm: number;
  quantity: number;
  aspectRatio: number;
  pixelWidth: number;
  pixelHeight: number;
  detectedDpi: number;
  hasAlpha: boolean;
}

interface StoreProduct {
  id: string;
  title: string;
  price: number;
  genres: string[];
  images: { main: string };
  stickerSize?: { widthCm: number; heightCm: number } | null;
}

interface SheetPreset {
  id: string;
  name: string;
  widthMm: number;
  heightMm: number;
  description: string;
}

const PRESET_SHEETS: SheetPreset[] = [
  { id: "A4", name: "A4 Standard (21 × 29.7 سم)", widthMm: 210, heightMm: 297, description: "المقاس الأكثر شيوعاً للطباعة والمطابع" },
  { id: "A3", name: "A3 Big Sheet (29.7 × 42 سم)", widthMm: 297, heightMm: 420, description: "شيت كبير للطباعة الرقمية وكميات أكبر" },
  { id: "A5", name: "A5 Compact (14.8 × 21 سم)", widthMm: 148, heightMm: 210, description: "مقاس مدمج خفيف" },
  { id: "A6", name: "A6 Mini (10.5 × 14.8 سم)", widthMm: 105, heightMm: 148, description: "مقاس بطاقة / ميني شيت" },
  { id: "SRA3", name: "Super A3 / 13×19\" (33 × 48 سم)", widthMm: 330, heightMm: 480, description: "مقاس المطابع الرقمية الاحترافي (Konica / Xerox)" },
  { id: "Square20", name: "مربع 20 × 20 سم", widthMm: 200, heightMm: 200, description: "شيت مربع متناسق" },
  { id: "Square30", name: "مربع 30 × 30 سم", widthMm: 300, heightMm: 300, description: "شيت مربع كبير 30×30 سم" },
  { id: "Poster5070", name: "شيت رول 50 × 70 سم", widthMm: 500, heightMm: 700, description: "شيت عملاق لرولات البلوتر" },
  { id: "Custom", name: "مقاس من عندك", widthMm: 210, heightMm: 297, description: "تحديد الطول والعرض بالسنتيمتر بحرية تامة" },
];

/**
 * Inserts a standard PNG pHYs (physical pixel density) metadata chunk
 * so Photoshop, Illustrator, and plotter cutting software open the file at exact 300 DPI
 */
function addDpiToPngBlob(blob: Blob, dpi: number = 300): Promise<Blob> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const buffer = reader.result as ArrayBuffer;
        const view = new DataView(buffer);
        // Check PNG signature: 89 50 4E 47 0D 0A 1A 0A
        if (view.getUint32(0) !== 0x89504e47 || view.getUint32(4) !== 0x0d0a1a0a) {
          resolve(blob);
          return;
        }

        const ppm = Math.round(dpi / 0.0254); // 300 DPI = 11811 pixels/meter
        const physChunk = new Uint8Array(4 + 4 + 9 + 4); // 21 bytes
        const physView = new DataView(physChunk.buffer);

        // Chunk length: 9 bytes
        physView.setUint32(0, 9);
        // Chunk type: pHYs (112, 72, 89, 115)
        physChunk[4] = 112;
        physChunk[5] = 72;
        physChunk[6] = 89;
        physChunk[7] = 115;
        // Pixels per meter X & Y
        physView.setUint32(8, ppm);
        physView.setUint32(12, ppm);
        // Unit: 1 (meter)
        physChunk[16] = 1;

        // Calculate CRC32 of type + data
        let crc = 0xffffffff;
        for (let i = 4; i < 17; i++) {
          crc ^= physChunk[i];
          for (let j = 0; j < 8; j++) {
            crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320);
          }
        }
        physView.setUint32(17, (crc ^ 0xffffffff) >>> 0);

        // Find IHDR end offset
        const ihdrDataLen = view.getUint32(8);
        const insertPos = 8 + 4 + 4 + ihdrDataLen + 4;

        const originalBytes = new Uint8Array(buffer);
        const newBytes = new Uint8Array(originalBytes.length + physChunk.length);

        newBytes.set(originalBytes.subarray(0, insertPos), 0);
        newBytes.set(physChunk, insertPos);
        newBytes.set(originalBytes.subarray(insertPos), insertPos + physChunk.length);

        resolve(new Blob([newBytes], { type: "image/png" }));
      } catch (e) {
        console.warn("Could not inject pHYs DPI metadata:", e);
        resolve(blob);
      }
    };
    reader.onerror = () => resolve(blob);
    reader.readAsArrayBuffer(blob);
  });
}

export function AdminSheetBuilder() {
  // 1. Sheet Dimensions & Setup State
  const [selectedPreset, setSelectedPreset] = useState<string>("A4");
  const [sheetWidthMm, setSheetWidthMm] = useState<number>(210);
  const [sheetHeightMm, setSheetHeightMm] = useState<number>(297);
  
  // Clean string inputs for editing dimensions without jumping
  const [widthCmInput, setWidthCmInput] = useState<string>("21");
  const [heightCmInput, setHeightCmInput] = useState<string>("29.7");

  const [orientation, setOrientation] = useState<"portrait" | "landscape">("portrait");
  const [marginMm, setMarginMm] = useState<number>(3);
  
  // Exact 2mm (0.2cm) default gap
  const [gapMm, setGapMm] = useState<number>(2);
  const [allowRotation, setAllowRotation] = useState<boolean>(true);
  const [exportDpi, setExportDpi] = useState<number>(300);

  // Packing Algorithm Mode: "contour" (True alpha shape nesting) vs "bounding_box" (MaxRects)
  const [packingMode, setPackingMode] = useState<"contour" | "bounding_box">("contour");
  const [isProcessingPacking, setIsProcessingPacking] = useState<boolean>(false);

  // 2. Canvas Appearance & View
  const [canvasBg, setCanvasBg] = useState<"transparent" | "white" | "dark">("transparent");
  const [zoomLevel, setZoomLevel] = useState<number>(1);

  // 3. Uploaded Images State
  const [uploadedImages, setUploadedImages] = useState<CustomUploadedImage[]>([]);
  const [dimensionDetectionMode, setDimensionDetectionMode] = useState<"auto_dpi" | "custom">("auto_dpi");
  const [customUploadWidthCm, setCustomUploadWidthCm] = useState<number>(5);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 4. Store Products State
  const [storeProducts, setStoreProducts] = useState<StoreProduct[]>([]);
  const [storeSearch, setStoreSearch] = useState<string>("");

  // 5. Active Canvas Placed Stickers
  const [placedStickers, setPlacedStickers] = useState<ContourPlacedSticker[]>([]);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"uploads" | "dimensions" | "store" | "layers">("uploads");

  // Dragging State on Canvas
  const canvasRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number; stickerX: number; stickerY: number } | null>(null);

  // Fetch store products on mount
  useEffect(() => {
    fetchStoreProducts();
  }, []);

  const fetchStoreProducts = async () => {
    try {
      const data = await apiFetch("/api/products");
      const stickers = data.filter((p: any) => {
        if (p.id === "custom-sticker-sheet") return false;
        const isSticker = Array.isArray(p.genres)
          ? p.genres.some((g: string) => g.toLowerCase().includes("sticker") || g.includes("استيكر"))
          : typeof p.genres === "string" && (p.genres.toLowerCase().includes("sticker") || p.genres.includes("استيكر"));
        return isSticker || p.stickerSize;
      });
      setStoreProducts(stickers.length > 0 ? stickers : data);
    } catch (err) {
      console.warn("Could not load store products for sheet builder:", err);
    }
  };

  // Preset Selection Handler
  const handleSelectPreset = (presetId: string) => {
    setSelectedPreset(presetId);
    const found = PRESET_SHEETS.find((p) => p.id === presetId);
    if (found && presetId !== "Custom") {
      let w = found.widthMm;
      let h = found.heightMm;
      if (orientation === "landscape" && w < h) {
        setSheetWidthMm(h);
        setSheetHeightMm(w);
        setWidthCmInput((h / 10).toString());
        setHeightCmInput((w / 10).toString());
      } else if (orientation === "portrait" && w > h) {
        setSheetWidthMm(h);
        setSheetHeightMm(w);
        setWidthCmInput((h / 10).toString());
        setHeightCmInput((w / 10).toString());
      } else {
        setSheetWidthMm(w);
        setSheetHeightMm(h);
        setWidthCmInput((w / 10).toString());
        setHeightCmInput((h / 10).toString());
      }
    }
  };

  // Custom Width Input Change
  const handleWidthChange = (valStr: string) => {
    setWidthCmInput(valStr);
    setSelectedPreset("Custom");
    const num = parseFloat(valStr);
    if (!isNaN(num) && num > 0) {
      setSheetWidthMm(Math.round(num * 10));
    }
  };

  // Custom Height Input Change
  const handleHeightChange = (valStr: string) => {
    setHeightCmInput(valStr);
    setSelectedPreset("Custom");
    const num = parseFloat(valStr);
    if (!isNaN(num) && num > 0) {
      setSheetHeightMm(Math.round(num * 10));
    }
  };

  // Orientation Toggle Handler
  const toggleOrientation = (newOrientation: "portrait" | "landscape") => {
    if (orientation === newOrientation) return;
    setOrientation(newOrientation);
    const curW = sheetWidthMm;
    const curH = sheetHeightMm;
    if ((newOrientation === "landscape" && curW < curH) || (newOrientation === "portrait" && curW > curH)) {
      setSheetWidthMm(curH);
      setSheetHeightMm(curW);
      setWidthCmInput((curH / 10).toString());
      setHeightCmInput((curW / 10).toString());
    }
  };

  // Handle File Uploads with Automatic Physical Print Size & DPI Detection
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement> | React.DragEvent) => {
    let files: File[] = [];
    if ("dataTransfer" in e) {
      files = Array.from(e.dataTransfer.files);
    } else if (e.target.files) {
      files = Array.from(e.target.files);
    }

    if (files.length === 0) return;

    const imageFiles = files.filter((f) => f.type.startsWith("image/"));
    if (imageFiles.length === 0) {
      toast.error("يرجى اختيار ملفات صور صالحة (PNG, JPG, SVG, WebP)");
      return;
    }

    const toastId = toast.loading(`جاري فحص ${imageFiles.length} صورة واستخراج المقاسات الحقيقية والتفريغ...`);

    const newUploads: CustomUploadedImage[] = [];

    for (const file of imageFiles) {
      try {
        const info = await analyzeAndTrimImage(file, 300);

        let finalWidthCm = info.widthCm;
        let finalHeightCm = info.heightCm;

        // If custom mode is forced
        if (dimensionDetectionMode === "custom") {
          finalWidthCm = customUploadWidthCm;
          finalHeightCm = Number((customUploadWidthCm / info.aspectRatio).toFixed(2));
        }

        newUploads.push({
          id: `upload-${Date.now()}-${Math.random().toString(36).substr(2, 6)}`,
          title: file.name.replace(/\.[^/.]+$/, ""),
          imageUrl: info.trimmedDataUrl || URL.createObjectURL(file),
          widthCm: finalWidthCm,
          heightCm: finalHeightCm,
          quantity: 1,
          aspectRatio: info.aspectRatio,
          pixelWidth: info.pixelWidth,
          pixelHeight: info.pixelHeight,
          detectedDpi: info.detectedDpi,
          hasAlpha: info.hasAlpha,
        });
      } catch (err) {
        console.error("Error analyzing image:", err);
      }
    }

    toast.dismiss(toastId);

    if (newUploads.length > 0) {
      setUploadedImages((prev) => [...newUploads, ...prev]);
      toast.success(`تم استخراج مقاسات وتفريغ ${newUploads.length} صورة بنجاح!`);
      setActiveTab("uploads");
    }
  };

  // Add individual uploaded image to placed stickers
  const handleAddUploadedToSheet = (item: CustomUploadedImage) => {
    const widthMm = item.widthCm * 10;
    const heightMm = item.heightCm * 10;

    const newInstances: ContourPlacedSticker[] = [];
    for (let i = 0; i < item.quantity; i++) {
      const offset = (placedStickers.length + i) * 8;
      newInstances.push({
        instanceId: `inst-${item.id}-${i}-${Date.now()}`,
        productId: item.id,
        title: item.title,
        imageUrl: item.imageUrl,
        widthMm,
        heightMm,
        xMm: Math.min(marginMm + offset, Math.max(0, sheetWidthMm - marginMm - widthMm)),
        yMm: Math.min(marginMm + offset, Math.max(0, sheetHeightMm - marginMm - heightMm)),
        rotationDeg: 0,
        rotated: false,
      });
    }

    setPlacedStickers((prev) => [...prev, ...newInstances]);
    setSelectedInstanceId(newInstances[0]?.instanceId || null);
    toast.success(`تمت إضافة ${item.quantity} من "${item.title}" إلى الشيت`);
  };

  // Pack All Uploaded Images with Contour Alpha Nesting & Exact 2mm Gap
  const handlePackAllUploads = async () => {
    if (uploadedImages.length === 0) {
      toast.error("يرجى رفع صور أولاً ليتم تجميعها وترتيبها!");
      return;
    }

    setIsProcessingPacking(true);
    const toastId = toast.loading("بيترصوا", { id: "pack-contour" });

    try {
      const itemsToPack: ContourStickerItem[] = [];
      uploadedImages.forEach((img) => {
        for (let i = 0; i < img.quantity; i++) {
          itemsToPack.push({
            id: `inst-${img.id}-${i}-${Math.random().toString(36).substr(2, 6)}`,
            productId: img.id,
            title: img.title,
            imageUrl: img.imageUrl,
            widthMm: img.widthCm * 10,
            heightMm: img.heightCm * 10,
          });
        }
      });

      const safeArea = {
        x: marginMm,
        y: marginMm,
        width: Math.max(10, sheetWidthMm - marginMm * 2),
        height: Math.max(10, sheetHeightMm - marginMm * 2),
      };

      if (packingMode === "contour") {
        // True Alpha Contour & Irregular Shape Nesting
        const result = await packStickersWithContourNesting(itemsToPack, safeArea, gapMm, allowRotation, 1);
        setPlacedStickers(result.placed);

        toast.dismiss(toastId);
        if (result.fitsCompletely) {
          toast.success(`${result.placed.length} استيكر على الورقة`);
        } else {
          const unplacedTotal = result.unplaced.reduce((acc, u) => acc + u.count, 0);
          toast.error(`امتلأ الشيت! تم وضع ${result.placed.length} استيكر، ولم يتسع لـ ${unplacedTotal} استيكر.`);
        }
      } else {
        // MaxRects Bounding Box Mode
        const legacyItems: SelectedStickerItem[] = itemsToPack.map((p) => ({
          id: p.id,
          productId: p.productId,
          title: p.title,
          imageUrl: p.imageUrl,
          widthMm: p.widthMm,
          heightMm: p.heightMm,
        }));
        const result = packCustomStickersIntoSheet(legacyItems, safeArea, gapMm, allowRotation);
        setPlacedStickers(
          result.placed.map((p) => ({
            ...p,
            rotationDeg: p.rotated ? 90 : 0,
          }))
        );
        toast.dismiss(toastId);
        toast.success(`تم ترتيب ${result.placed.length} استيكر بنجاح!`);
      }
    } catch (err) {
      console.error("Packing error:", err);
      toast.dismiss(toastId);
      toast.error("حدث خطأ أثناء الترتيب.");
    } finally {
      setIsProcessingPacking(false);
    }
  };

  // Add store product to placed stickers
  const handleAddStoreProduct = (prod: StoreProduct) => {
    const widthMm = (prod.stickerSize?.widthCm || 5) * 10;
    const heightMm = (prod.stickerSize?.heightCm || 5) * 10;

    const offset = placedStickers.length * 8;
    const newInstance: ContourPlacedSticker = {
      instanceId: `inst-${prod.id}-${Date.now()}`,
      productId: prod.id,
      title: prod.title,
      imageUrl: prod.images?.main || "",
      widthMm,
      heightMm,
      xMm: Math.min(marginMm + offset, Math.max(0, sheetWidthMm - marginMm - widthMm)),
      yMm: Math.min(marginMm + offset, Math.max(0, sheetHeightMm - marginMm - heightMm)),
      rotationDeg: 0,
      rotated: false,
    };

    setPlacedStickers((prev) => [...prev, newInstance]);
    setSelectedInstanceId(newInstance.instanceId);
    toast.success(`تمت إضافة "${prod.title}"`);
  };

  // Execute Automated Smart Bin-Packing (ترتيب ذكي فوري)
  const handleAutoPack = async () => {
    if (placedStickers.length === 0 && uploadedImages.length === 0) {
      toast.error("لا توجد استيكرات لترتيبها! قم برفع صور أو اختيار استيكرات أولاً.");
      return;
    }

    setIsProcessingPacking(true);
    const toastId = toast.loading("بيترصوا", { id: "autopack" });

    try {
      let itemsToPack: ContourStickerItem[] = [];

      if (placedStickers.length > 0) {
        itemsToPack = placedStickers.map((p) => ({
          id: p.instanceId,
          productId: p.productId,
          title: p.title,
          imageUrl: p.imageUrl,
          widthMm: p.rotated ? p.heightMm : p.widthMm,
          heightMm: p.rotated ? p.widthMm : p.heightMm,
        }));
      } else {
        uploadedImages.forEach((img) => {
          for (let i = 0; i < img.quantity; i++) {
            itemsToPack.push({
              id: `inst-${img.id}-${i}-${Math.random().toString(36).substr(2, 5)}`,
              productId: img.id,
              title: img.title,
              imageUrl: img.imageUrl,
              widthMm: img.widthCm * 10,
              heightMm: img.heightCm * 10,
            });
          }
        });
      }

      const safeArea = {
        x: marginMm,
        y: marginMm,
        width: Math.max(10, sheetWidthMm - marginMm * 2),
        height: Math.max(10, sheetHeightMm - marginMm * 2),
      };

      if (packingMode === "contour") {
        const result = await packStickersWithContourNesting(itemsToPack, safeArea, gapMm, allowRotation, 1);
        setPlacedStickers(result.placed);

        toast.dismiss(toastId);
        if (result.fitsCompletely) {
          toast.success(`${result.placed.length} استيكر على الورقة`);
        } else {
          const unplacedTotal = result.unplaced.reduce((acc, u) => acc + u.count, 0);
          toast.error(`الشيت اتملى! تم وضع ${result.placed.length} استيكر، ولم يتسع لـ ${unplacedTotal} استيكر.`);
        }
      } else {
        const legacyItems: SelectedStickerItem[] = itemsToPack.map((p) => ({
          id: p.id,
          productId: p.productId,
          title: p.title,
          imageUrl: p.imageUrl,
          widthMm: p.widthMm,
          heightMm: p.heightMm,
        }));
        const result = packCustomStickersIntoSheet(legacyItems, safeArea, gapMm, allowRotation);
        setPlacedStickers(
          result.placed.map((p) => ({
            ...p,
            rotationDeg: p.rotated ? 90 : 0,
          }))
        );
        toast.dismiss(toastId);
        toast.success(`تم ترتيب ${result.placed.length} استيكر بنجاح!`);
      }
    } catch (err) {
      console.error(err);
      toast.dismiss(toastId);
      toast.error("حدث خطأ أثناء الترتيب.");
    } finally {
      setIsProcessingPacking(false);
    }
  };

  // Smart Fill Sheet (تعبئة الشيت بالكامل بتكرار الاستيكرات المحددة مع التعشيق المنحني)
  const handleFillSheetCompletely = async () => {
    if (placedStickers.length === 0 && uploadedImages.length === 0) {
      toast.error("أضف استيكر واحد على الأقل ليتم تكراره وملء الشيت به!");
      return;
    }

    setIsProcessingPacking(true);
    const toastId = toast.loading("الورقة بتتملي", { id: "fill-sheet" });

    try {
      const pool = placedStickers.length > 0
        ? placedStickers.map((p) => ({
            productId: p.productId,
            title: p.title,
            imageUrl: p.imageUrl,
            widthMm: p.rotated ? p.heightMm : p.widthMm,
            heightMm: p.rotated ? p.widthMm : p.heightMm,
          }))
        : uploadedImages.map((u) => ({
            productId: u.id,
            title: u.title,
            imageUrl: u.imageUrl,
            widthMm: u.widthCm * 10,
            heightMm: u.heightCm * 10,
          }));

      const safeArea = {
        x: marginMm,
        y: marginMm,
        width: Math.max(10, sheetWidthMm - marginMm * 2),
        height: Math.max(10, sheetHeightMm - marginMm * 2),
      };

      const totalSheetAreaMm2 = safeArea.width * safeArea.height;
      let avgStickerArea = pool.reduce((acc, cur) => acc + cur.widthMm * cur.heightMm, 0) / pool.length;
      if (avgStickerArea <= 0) avgStickerArea = 2500;

      const estimatedCount = Math.min(180, Math.ceil((totalSheetAreaMm2 * 1.5) / avgStickerArea));

      const instancesToPack: ContourStickerItem[] = [];
      for (let i = 0; i < estimatedCount; i++) {
        const template = pool[i % pool.length];
        instancesToPack.push({
          id: `fill-inst-${i}-${Math.random().toString(36).substr(2, 6)}`,
          productId: template.productId,
          title: template.title,
          imageUrl: template.imageUrl,
          widthMm: template.widthMm,
          heightMm: template.heightMm,
        });
      }

      if (packingMode === "contour") {
        const result = await packStickersWithContourNesting(instancesToPack, safeArea, gapMm, allowRotation, 1);
        setPlacedStickers(result.placed);
        toast.dismiss(toastId);
        toast.success(`الورقة فيها ${result.placed.length} استيكر`);
      } else {
        const legacyItems: SelectedStickerItem[] = instancesToPack.map((p) => ({
          id: p.id,
          productId: p.productId,
          title: p.title,
          imageUrl: p.imageUrl,
          widthMm: p.widthMm,
          heightMm: p.heightMm,
        }));
        const result = packCustomStickersIntoSheet(legacyItems, safeArea, gapMm, allowRotation);
        setPlacedStickers(
          result.placed.map((p) => ({
            ...p,
            rotationDeg: p.rotated ? 90 : 0,
          }))
        );
        toast.dismiss(toastId);
        toast.success(`الورقة فيها ${result.placed.length} استيكر`);
      }
    } catch (err) {
      console.error(err);
      toast.dismiss(toastId);
      toast.error("حدث خطأ أثناء ملء الشيت.");
    } finally {
      setIsProcessingPacking(false);
    }
  };

  // Selected Sticker Manipulation Handlers
  const selectedSticker = placedStickers.find((s) => s.instanceId === selectedInstanceId);

  const handleRotateSelected = () => {
    if (!selectedInstanceId) return;
    setPlacedStickers((prev) =>
      prev.map((s) => {
        if (s.instanceId === selectedInstanceId) {
          const nextRot = (s.rotationDeg + 90) % 360;
          return {
            ...s,
            widthMm: s.heightMm,
            heightMm: s.widthMm,
            rotationDeg: nextRot,
            rotated: !s.rotated,
          };
        }
        return s;
      })
    );
  };

  const handleDuplicateSelected = () => {
    if (!selectedSticker) return;
    const newInstance: ContourPlacedSticker = {
      ...selectedSticker,
      instanceId: `inst-${selectedSticker.productId}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      xMm: Math.min(selectedSticker.xMm + 10, sheetWidthMm - selectedSticker.widthMm),
      yMm: Math.min(selectedSticker.yMm + 10, sheetHeightMm - selectedSticker.heightMm),
    };
    setPlacedStickers((prev) => [...prev, newInstance]);
    setSelectedInstanceId(newInstance.instanceId);
    toast.success("تم تكرار الاستيكر");
  };

  const handleDeleteSelected = () => {
    if (!selectedInstanceId) return;
    setPlacedStickers((prev) => prev.filter((s) => s.instanceId !== selectedInstanceId));
    setSelectedInstanceId(null);
    toast.success("تم حذف الاستيكر");
  };

  const handleScaleAll = (factor: number) => {
    if (placedStickers.length === 0) return;
    setPlacedStickers((prev) =>
      prev.map((s) => ({
        ...s,
        widthMm: Number((s.widthMm * factor).toFixed(1)),
        heightMm: Number((s.heightMm * factor).toFixed(1)),
      }))
    );
    toast.success(`تم ${factor > 1 ? "تكبير" : "تصغير"} جميع الاستيكرات بنسبة ${(Math.abs(factor - 1) * 100).toFixed(0)}%`);
  };

  const handleClearAll = () => {
    if (placedStickers.length === 0) return;
    if (window.confirm("هل أنت متأكد من مسح جميع الاستيكرات من الشيت؟")) {
      setPlacedStickers([]);
      setSelectedInstanceId(null);
      toast.success("تم تفريغ الشيت بالكامل");
    }
  };

  // Canvas Mouse & Touch Dragging Handlers
  const handleStickerMouseDown = (e: React.MouseEvent, instanceId: string) => {
    e.stopPropagation();
    setSelectedInstanceId(instanceId);
    setIsDragging(true);

    const target = placedStickers.find((s) => s.instanceId === instanceId);
    if (target) {
      setDragStart({
        x: e.clientX,
        y: e.clientY,
        stickerX: target.xMm,
        stickerY: target.yMm,
      });
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !dragStart || !selectedInstanceId || !canvasRef.current) return;

    const rect = canvasRef.current.getBoundingClientRect();
    const pxPerMm = rect.width / sheetWidthMm;

    const deltaX = (e.clientX - dragStart.x) / pxPerMm;
    const deltaY = (e.clientY - dragStart.y) / pxPerMm;

    setPlacedStickers((prev) =>
      prev.map((s) => {
        if (s.instanceId === selectedInstanceId) {
          const newX = Math.max(marginMm, Math.min(sheetWidthMm - marginMm - s.widthMm, dragStart.stickerX + deltaX));
          const newY = Math.max(marginMm, Math.min(sheetHeightMm - marginMm - s.heightMm, dragStart.stickerY + deltaY));
          return {
            ...s,
            xMm: Number(newX.toFixed(1)),
            yMm: Number(newY.toFixed(1)),
          };
        }
        return s;
      })
    );
  };

  const handleCanvasMouseUp = () => {
    setIsDragging(false);
    setDragStart(null);
  };

  // Helper to load image for Canvas API
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = src;
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
    });
  };

  // True 300 DPI Ultra High-Resolution Export Handler
  const handleExportPNG = async (isTransparent: boolean = true) => {
    if (placedStickers.length === 0) {
      toast.error("لا توجد استيكرات في الشيت لتصديرها.");
      return;
    }

    const toastId = toast.loading("الملف بيتجهز", { id: "export-sheet" });

    try {
      const pxPerMm = exportDpi / 25.4;
      const targetWidthPx = Math.round(sheetWidthMm * pxPerMm);
      const targetHeightPx = Math.round(sheetHeightMm * pxPerMm);

      const canvas = document.createElement("canvas");
      canvas.width = targetWidthPx;
      canvas.height = targetHeightPx;
      const ctx = canvas.getContext("2d");

      if (!ctx) throw new Error("Could not create 2D canvas context");

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // 1. Background
      if (!isTransparent) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      // 2. Draw stickers
      for (const sticker of placedStickers) {
        const xPx = sticker.xMm * pxPerMm;
        const yPx = sticker.yMm * pxPerMm;
        const wPx = sticker.widthMm * pxPerMm;
        const hPx = sticker.heightMm * pxPerMm;

        try {
          let stickerImgSrc = sticker.imageUrl;
          if (stickerImgSrc.startsWith("http") && !stickerImgSrc.includes(window.location.host)) {
            stickerImgSrc = `/api/proxy-image?url=${encodeURIComponent(stickerImgSrc)}`;
          }

          const img = await loadImage(stickerImgSrc);
          const naturalAspect = (img.naturalWidth || 1) / (img.naturalHeight || 1);

          if (sticker.rotationDeg === 90 || sticker.rotationDeg === 270 || sticker.rotated) {
            const rotAngle = (sticker.rotationDeg || 90) * (Math.PI / 180);
            const targetRatio = hPx / wPx;
            let drawW = hPx;
            let drawH = wPx;

            if (naturalAspect > targetRatio) {
              drawW = hPx;
              drawH = hPx / naturalAspect;
            } else {
              drawH = wPx;
              drawW = wPx * naturalAspect;
            }

            const cx = xPx + wPx / 2;
            const cy = yPx + hPx / 2;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(rotAngle);
            ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          } else {
            const targetRatio = wPx / hPx;
            let drawW = wPx;
            let drawH = hPx;

            if (naturalAspect > targetRatio) {
              drawW = wPx;
              drawH = wPx / naturalAspect;
            } else {
              drawH = hPx;
              drawW = hPx * naturalAspect;
            }

            const offsetX = xPx + (wPx - drawW) / 2;
            const offsetY = yPx + (hPx - drawH) / 2;

            ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
          }
        } catch (imgErr) {
          console.error("Error drawing sticker image to export canvas:", imgErr);
        }
      }

      // 3. Convert to Blob and Inject 300 DPI pHYs Metadata
      canvas.toBlob(async (rawBlob) => {
        if (!rawBlob) throw new Error("Could not convert canvas to Blob");
        
        const dpiBlob = await addDpiToPngBlob(rawBlob, exportDpi);
        const downloadUrl = URL.createObjectURL(dpiBlob);
        
        const link = document.createElement("a");
        link.href = downloadUrl;
        const bgSuffix = isTransparent ? "transparent" : "white-bg";
        link.download = `cutscene-sheet-${(sheetWidthMm/10).toFixed(1)}x${(sheetHeightMm/10).toFixed(1)}cm-${exportDpi}dpi-${bgSuffix}-${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(downloadUrl);

        toast.dismiss(toastId);
        toast.success("الملف نزل عندك");
      }, "image/png");
    } catch (err) {
      console.error("Export error:", err);
      toast.dismiss(toastId);
      toast.error("حدث خطأ أثناء تصدير الشيت.");
    }
  };

  // Space Utilization Calculation
  const totalSheetAreaMm2 = sheetWidthMm * sheetHeightMm;
  const usedStickersAreaMm2 = placedStickers.reduce((acc, s) => acc + s.widthMm * s.heightMm, 0);
  const utilizationPercentage = totalSheetAreaMm2 > 0 ? Math.min(100, Math.round((usedStickersAreaMm2 / totalSheetAreaMm2) * 100)) : 0;

  // Pixels calculation for 300 DPI preview
  const printPixelsW = Math.round(sheetWidthMm * (exportDpi / 25.4));
  const printPixelsH = Math.round(sheetHeightMm * (exportDpi / 25.4));

  return (
    <div className="select-none" onMouseUp={handleCanvasMouseUp}>
    <Page title="تجميع شيت استيكرات" note="ارفع الاستيكرات وهي بتترص لوحدها على ورقة الطباعة" actions={<><button onClick={() => handleExportPNG(true)} className={btn.main}><Download className="h-5 w-5" /> نزّل من غير خلفية</button><button onClick={() => handleExportPNG(false)} className={btn.soft}>نزّل بخلفية بيضا</button></>}>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">{[["المقاس", `${(sheetWidthMm / 10).toFixed(1)} × ${(sheetHeightMm / 10).toFixed(1)} سم`], ["دقة الطباعة", `${printPixelsW} × ${printPixelsH}`], ["بين الاستيكرات", `${gapMm} مم`], ["المستغل من الورقة", `${utilizationPercentage}%`]].map(([name, value]) => <div key={name} className="rounded-2xl bg-brand-card px-4 py-3"><dt className="text-base font-medium">{name}</dt><dd className="mt-0.5 text-lg font-black tabular-nums md:text-xl"><bdi>{value}</bdi></dd></div>)}</dl>

      {/* Main Workspace Layout (Sidebar + Interactive Canvas) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Controls, Presets, Uploads, Products */}
        <div className="xl:col-span-4 space-y-4">
          {/* Navigation Tabs for Sidebar */}
          <Tabs<typeof activeTab> at={activeTab} set={setActiveTab} tabs={[{ id: "uploads", label: "ارفع", count: uploadedImages.length }, { id: "store", label: "من المتجر" }, { id: "dimensions", label: "المقاس" }, { id: "layers", label: "على الورقة", count: placedStickers.length }]} />

          {/* TAB 1: UPLOAD & AUTO RECOGNITION */}
          {activeTab === "uploads" && (
            <div className="bg-white p-5 rounded-3xl border border-brand-card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-brand-dark flex items-center gap-2">
                    <Upload className="h-4 w-4 text-brand-primary" />
                    <span>ارفع الاستيكرات</span>
                  </h3>
                  <p className="text-sm text-brand-dark/75 mt-0.5">
                    المقاس بيتقري من كل صورة
                  </p>
                </div>
                {uploadedImages.length > 0 && (
                  <button
                    onClick={() => {
                      if (window.confirm("مسح قائمة الصور المرفوعة؟")) setUploadedImages([]);
                    }}
                    className="text-sm text-red-500 hover:underline font-bold"
                  >
                    مسح الكل
                  </button>
                )}
              </div>

              {/* Dimension Detection Mode Toggle */}
              <div className="p-3 bg-brand-light rounded-2xl border border-brand-light space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-brand-dark flex items-center gap-1">
                    <Cpu className="h-3.5 w-3.5 text-ink-700" />
                    <span>مقاس الاستيكر</span>
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={() => setDimensionDetectionMode("auto_dpi")}
                    className={`py-1.5 px-2 rounded-xl text-sm font-bold transition-colors flex flex-col items-center justify-center text-center ${
                      dimensionDetectionMode === "auto_dpi"
                        ? "bg-brand-primary text-white font-black"
                        : "bg-white border border-brand-light text-brand-dark hover:bg-brand-light"
                    }`}
                  >
                    <span>مقاس الصورة</span>
                    <span className="text-sm opacity-80">من بيانات الصورة نفسها</span>
                  </button>
                  <button
                    onClick={() => setDimensionDetectionMode("custom")}
                    className={`py-1.5 px-2 rounded-xl text-sm font-bold transition-colors flex flex-col items-center justify-center text-center ${
                      dimensionDetectionMode === "custom"
                        ? "bg-brand-primary text-white font-black"
                        : "bg-white border border-brand-light text-brand-dark hover:bg-brand-light"
                    }`}
                  >
                    <span>مقاس موحد لكل الصور</span>
                    <span className="text-sm opacity-80">({customUploadWidthCm} سم)</span>
                  </button>
                </div>
                {dimensionDetectionMode === "custom" && (
                  <div className="pt-1 flex items-center gap-2">
                    <span className="text-sm text-brand-dark font-bold">العرض الموحد:</span>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      step="0.5"
                      value={customUploadWidthCm}
                      onChange={(e) => setCustomUploadWidthCm(Math.max(1, Number(e.target.value)))}
                      className="w-16 bg-white border border-brand-light rounded px-2 py-0.5 text-sm font-bold text-center"
                    />
                    <span className="text-sm text-brand-dark/75">سم (مع الحفاظ على نسبة الطول)</span>
                  </div>
                )}
              </div>

              {/* Action Button: Auto-Pack All Uploads to Sheet with Contour Nesting */}
              {uploadedImages.length > 0 && (
                <button
                  disabled={isProcessingPacking}
                  onClick={handlePackAllUploads}
                  className="w-full py-3.5 px-4 bg-brand-primary hover:opacity-95 text-white rounded-2xl text-sm font-black flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-98 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4 animate-spin-slow" />
                  <span>حطهم كلهم على الورقة</span>
                </button>
              )}

              {/* Dropzone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFileUpload(e);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-brand-card hover:border-brand-primary rounded-2xl p-6 text-center bg-brand-card hover:bg-brand-primary/5 transition-colors cursor-pointer group"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileUpload}
                />
                <div className="h-12 w-12 rounded-full bg-brand-primary/10 text-brand-primary flex items-center justify-center mx-auto mb-2 transition-transform">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-brand-dark mb-1">
                  اضغط لاختيار الصور أو اسحبها وأفلتها هنا
                </p>
                <p className="text-sm text-brand-dark/75">
                  يدعم صور PNG مفرغة، JPG، SVG و WebP بأي مقاسات
                </p>
              </div>

              {/* Uploaded Images List with Detected Physical Sizes */}
              {uploadedImages.length > 0 && (
                <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                  <div className="flex items-center justify-between text-sm font-bold text-brand-dark/75">
                    <span>الصور المحفوظة بالمقاسات الفعلية ({uploadedImages.length})</span>
                    <span>العدد الإجمالي: {uploadedImages.reduce((acc, u) => acc + u.quantity, 0)}</span>
                  </div>

                  {uploadedImages.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 bg-brand-card rounded-2xl border border-brand-card flex items-center gap-3 hover:bg-brand-card transition-colors"
                    >
                      <div className="h-14 w-14 rounded-xl bg-white border border-brand-card p-1 flex items-center justify-center flex-shrink-0 overflow-hidden relative">
                        <img referrerPolicy="no-referrer"
                          src={item.imageUrl}
                          alt={item.title}
                          className="max-h-full max-w-full object-contain"
                        />
                        {item.hasAlpha && (
                          <span className="absolute bottom-0.5 right-0.5 bg-brand-primary text-white text-sm font-bold px-1 rounded">
                            مفرغة
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <p className="text-sm font-bold text-brand-dark truncate">{item.title}</p>
                        
                        {/* Detected DPI / Pixel Badge */}
                        <div className="flex items-center gap-1.5 text-sm text-brand-dark/75">
                          <span className="bg-brand-card px-1.5 py-0.2 rounded">
                            {item.pixelWidth}×{item.pixelHeight}px
                          </span>
                          <span className="bg-brand-light text-ink-700 px-1.5 py-0.2 rounded font-bold">
                            {item.detectedDpi} DPI
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-sm">
                          {/* Dimensions in cm */}
                          <div className="flex items-center gap-1 bg-white border border-brand-card px-1.5 py-0.5 rounded-lg">
                            <input
                              type="number"
                              min="0.5"
                              max="100"
                              step="0.1"
                              value={item.widthCm}
                              onChange={(e) => {
                                const newW = parseFloat(e.target.value) || 1;
                                setUploadedImages((prev) =>
                                  prev.map((u) => (u.id === item.id ? { ...u, widthCm: newW } : u))
                                );
                              }}
                              className="w-12 text-center font-bold text-sm outline-none"
                            />
                            <span className="text-brand-dark/75 font-bold">×</span>
                            <input
                              type="number"
                              min="0.5"
                              max="100"
                              step="0.1"
                              value={item.heightCm}
                              onChange={(e) => {
                                const newH = parseFloat(e.target.value) || 1;
                                setUploadedImages((prev) =>
                                  prev.map((u) => (u.id === item.id ? { ...u, heightCm: newH } : u))
                                );
                              }}
                              className="w-12 text-center font-bold text-sm outline-none"
                            />
                            <span className="text-sm text-brand-dark/75 font-black">سم</span>
                          </div>

                          {/* Quantity */}
                          <div className="flex items-center gap-1 bg-white border border-brand-card rounded-lg p-0.5 mr-auto">
                            <button
                              onClick={() => {
                                setUploadedImages((prev) =>
                                  prev.map((u) =>
                                    u.id === item.id ? { ...u, quantity: Math.max(1, u.quantity - 1) } : u
                                  )
                                );
                              }}
                              className="h-5 w-5 flex items-center justify-center text-brand-dark/75 hover:bg-brand-card rounded"
                            >
                              -
                            </button>
                            <span className="text-sm font-bold px-1.5">{item.quantity}</span>
                            <button
                              onClick={() => {
                                setUploadedImages((prev) =>
                                  prev.map((u) => (u.id === item.id ? { ...u, quantity: u.quantity + 1 } : u))
                                );
                              }}
                              className="h-5 w-5 flex items-center justify-center text-brand-dark/75 hover:bg-brand-card rounded"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1">
                        <button
                          onClick={() => handleAddUploadedToSheet(item)}
                          className="p-2 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 transition-colors text-sm font-bold flex items-center gap-1"
                          title="إضافة إلى الشيت"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>إضافة</span>
                        </button>
                        <button
                          onClick={() => setUploadedImages((prev) => prev.filter((u) => u.id !== item.id))}
                          className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors self-center"
                          title="حذف"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: DIMENSIONS & SHEET SETUP */}
          {activeTab === "dimensions" && (
            <div className="bg-white p-5 rounded-3xl border border-brand-card space-y-5">
              <div>
                <h3 className="text-sm font-black text-brand-dark flex items-center gap-2 mb-3">
                  <Square className="h-4 w-4 text-brand-primary" />
                  <span>اختر المقاس القياسي أو اكتب مقاسك بالسنتيمتر:</span>
                </h3>

                {/* Preset Chips */}
                <div className="grid grid-cols-2 gap-2">
                  {PRESET_SHEETS.map((preset) => (
                    <button
                      key={preset.id}
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`p-2.5 rounded-xl border text-right transition-colors flex flex-col gap-0.5 cursor-pointer ${
                        selectedPreset === preset.id
                          ? "border-brand-primary bg-brand-primary/5 text-brand-primary ring-2 ring-brand-primary/20 font-black"
                          : "border-brand-card hover:border-brand-card text-brand-dark bg-white"
                      }`}
                    >
                      <span className="font-bold text-sm">{preset.name}</span>
                      <span className="text-sm text-brand-dark/75 line-clamp-1">{preset.description}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Custom Width & Height Inputs (in cm) */}
              <div className="p-4 bg-brand-card rounded-2xl border border-brand-card space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-brand-dark">أبعاد الشيت (اكتب أي مقاس تريده بالسنتيمتر):</span>
                  <div className="flex items-center gap-1 bg-white border border-brand-card rounded-lg p-0.5">
                    <button
                      onClick={() => toggleOrientation("portrait")}
                      className={`px-2.5 py-1 rounded text-sm font-bold transition-colors ${
                        orientation === "portrait" ? "bg-brand-primary text-white" : "text-brand-dark/75 hover:text-brand-dark"
                      }`}
                    >
                      بالطول
                    </button>
                    <button
                      onClick={() => toggleOrientation("landscape")}
                      className={`px-2.5 py-1 rounded text-sm font-bold transition-colors ${
                        orientation === "landscape" ? "bg-brand-primary text-white" : "text-brand-dark/75 hover:text-brand-dark"
                      }`}
                    >
                      بالعرض
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-bold text-brand-dark mb-1">
                      العرض
                    </label>
                    <div className="flex items-center rounded-xl border border-brand-card bg-white overflow-hidden focus-within:ring-2 focus-within:ring-brand-primary/20 focus-within:border-brand-primary">
                      <input
                        type="number"
                        min="1"
                        max="500"
                        step="0.1"
                        dir="ltr"
                        placeholder="21"
                        value={widthCmInput}
                        onChange={(e) => handleWidthChange(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-black text-brand-dark bg-transparent outline-none"
                      />
                      <span className="px-3 py-2 bg-brand-card text-sm text-brand-dark/75 font-bold border-r border-brand-card select-none">
                        سم
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-brand-dark mb-1">
                      الطول
                    </label>
                    <div className="flex items-center rounded-xl border border-brand-card bg-white overflow-hidden focus-within:ring-2 focus-within:ring-brand-primary/20 focus-within:border-brand-primary">
                      <input
                        type="number"
                        min="1"
                        max="500"
                        step="0.1"
                        dir="ltr"
                        placeholder="29.7"
                        value={heightCmInput}
                        onChange={(e) => handleHeightChange(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-black text-brand-dark bg-transparent outline-none"
                      />
                      <span className="px-3 py-2 bg-brand-card text-sm text-brand-dark/75 font-bold border-r border-brand-card select-none">
                        سم
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Margins, Gaps & Contour Settings */}
              <div className="space-y-4 pt-1">
                {/* ALGORITHM NESTING MODE */}
                <div className="p-3.5 rounded-2xl bg-brand-light border border-brand-light space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-brand-dark flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-ink-700" />
                      <span>طريقة الرص</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setPackingMode("contour")}
                      className={`p-2 rounded-xl text-sm font-bold transition-colors flex flex-col text-right ${
                        packingMode === "contour"
                          ? "bg-brand-primary text-white font-black"
                          : "bg-white border border-brand-light text-brand-dark hover:bg-brand-light"
                      }`}
                    >
                      <span>حسب شكل الاستيكر</span>
                      <span className="text-sm opacity-80">يدخل في الزوايا والكيرفات المفرغة</span>
                    </button>
                    <button
                      onClick={() => setPackingMode("bounding_box")}
                      className={`p-2 rounded-xl text-sm font-bold transition-colors flex flex-col text-right ${
                        packingMode === "bounding_box"
                          ? "bg-brand-primary text-white font-black"
                          : "bg-white border border-brand-light text-brand-dark hover:bg-brand-light"
                      }`}
                    >
                      <span>ترتيب مستطيلات قياسي</span>
                      <span className="text-sm opacity-80">يعامل الصورة كمستطيل كامل</span>
                    </button>
                  </div>
                </div>

                {/* EXACT GAP SETTING (2mm = 0.2cm default) */}
                <div className="p-3.5 rounded-2xl bg-brand-light border border-brand-light space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-bold text-brand-dark flex items-center gap-1.5">
                      <Scissors className="h-3.5 w-3.5 text-ink-700" />
                      <span>المسافة بين الاستيكرات</span>
                    </label>
                    <span className="text-sm font-black text-ink-700 bg-white px-2 py-0.5 rounded-md border border-brand-light">
                      {gapMm} مم = {(gapMm / 10).toFixed(1)} سم
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { label: "0 مم", val: 0 },
                      { label: "1 مم", val: 1 },
                      { label: "2 مم (0.2 سم) ", val: 2 },
                      { label: "3 مم", val: 3 },
                    ].map((g) => (
                      <button
                        key={g.val}
                        onClick={() => setGapMm(g.val)}
                        className={`py-1.5 px-2 rounded-lg text-sm font-bold transition-colors ${
                          gapMm === g.val
                            ? "bg-brand-primary text-white"
                            : "bg-white border border-brand-light text-brand-dark hover:bg-brand-light"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <span className="text-sm text-brand-dark/75">أو تخصيص دقيق بالملي:</span>
                    <input
                      type="number"
                      min="0"
                      max="20"
                      step="0.5"
                      value={gapMm}
                      onChange={(e) => setGapMm(Math.max(0, Number(e.target.value)))}
                      className="w-20 bg-white border border-brand-light rounded-lg px-2 py-1 text-sm font-bold text-center outline-none"
                    />
                    <span className="text-sm text-brand-dark/75">مم</span>
                  </div>
                </div>

                {/* Margins */}
                <div>
                  <label className="block text-sm font-bold text-brand-dark mb-1">
                    المسافة من حرف الورقة
                  </label>
                  <select
                    value={marginMm}
                    onChange={(e) => setMarginMm(Number(e.target.value))}
                    className="w-full bg-brand-card border border-brand-card rounded-xl px-3 py-2 text-sm font-bold text-brand-dark outline-none"
                  >
                    <option value={0}>0 مم (بدون هوامش)</option>
                    <option value={2}>2 مم (هامش ضيق)</option>
                    <option value={3}>3 مم (قياسي للقص 0.3 سم)</option>
                    <option value={5}>5 مم (هامش عريض 0.5 سم)</option>
                    <option value={10}>10 مم (1 سم كامل)</option>
                  </select>
                </div>

                {/* 90 Rotation Option */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-brand-card border border-brand-card">
                  <label htmlFor="allowRotation" className="text-sm font-bold text-brand-dark cursor-pointer flex flex-col">
                    <span>لف الاستيكر لو ده هيوفر مكان</span>
                    <span className="text-sm text-brand-dark/75 font-normal">يسمح بتدوير الاستيكر لملء الانحناءات والفراغات بأعلى كثافة</span>
                  </label>
                  <input
                    type="checkbox"
                    id="allowRotation"
                    checked={allowRotation}
                    onChange={(e) => setAllowRotation(e.target.checked)}
                    className="h-5 w-5 rounded border-brand-card text-brand-primary focus:ring-brand-primary cursor-pointer"
                  />
                </div>

                {/* DPI Setting */}
                <div className="p-3 rounded-xl bg-brand-card border border-brand-card flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold text-brand-dark block">دقة الطباعة</span>
                    <span className="text-sm text-brand-dark/75">300 هي المعتمدة عند المطابع</span>
                  </div>
                  <div className="flex items-center gap-1 bg-white border border-brand-card p-0.5 rounded-lg">
                    <button
                      onClick={() => setExportDpi(300)}
                      className={`px-2.5 py-1 rounded text-sm font-bold transition-colors ${
                        exportDpi === 300 ? "bg-brand-primary text-white" : "text-brand-dark/75"
                      }`}
                    >
                      300 DPI 
                    </button>
                    <button
                      onClick={() => setExportDpi(600)}
                      className={`px-2.5 py-1 rounded text-sm font-bold transition-colors ${
                        exportDpi === 600 ? "bg-brand-primary text-white" : "text-brand-dark/75"
                      }`}
                    >
                      600 DPI
                    </button>
                  </div>
                </div>
              </div>

              {/* Canvas Background & View Style */}
              <div className="pt-2 border-t border-brand-card space-y-2">
                <span className="text-sm font-bold text-brand-dark block">شكل الخلفية هنا</span>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setCanvasBg("transparent")}
                    className={`py-2 px-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      canvasBg === "transparent"
                        ? "border-brand-primary bg-brand-primary/10 text-brand-primary font-black"
                        : "border-brand-card bg-brand-card text-brand-dark/75 hover:bg-brand-card"
                    }`}
                  >
                    <span>شفاف</span>
                  </button>
                  <button
                    onClick={() => setCanvasBg("white")}
                    className={`py-2 px-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      canvasBg === "white"
                        ? "border-brand-primary bg-brand-primary/10 text-brand-primary font-black"
                        : "border-brand-card bg-brand-card text-brand-dark/75 hover:bg-brand-card"
                    }`}
                  >
                    <span>أبيض ناصع</span>
                  </button>
                  <button
                    onClick={() => setCanvasBg("dark")}
                    className={`py-2 px-2.5 rounded-xl border text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
                      canvasBg === "dark"
                        ? "border-brand-primary bg-brand-primary/10 text-brand-primary font-black"
                        : "border-brand-card bg-brand-card text-brand-dark/75 hover:bg-brand-card"
                    }`}
                  >
                    <span>داكن متباين</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: STORE PRODUCTS */}
          {activeTab === "store" && (
            <div className="bg-white p-5 rounded-3xl border border-brand-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-brand-dark flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-brand-primary" />
                  <span>استيكرات المتجر:</span>
                </h3>
                <span className="text-sm text-brand-dark/75 font-bold">{storeProducts.length} استيكر</span>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute right-3 top-2.5 h-4 w-4 text-brand-dark/75" />
                <input
                  type="text"
                  placeholder="ابحث عن استيكر بالاسم..."
                  value={storeSearch}
                  onChange={(e) => setStoreSearch(e.target.value)}
                  className="w-full bg-brand-card border border-brand-card rounded-xl pr-9 pl-3 py-2 text-sm font-bold text-brand-dark outline-none focus:ring-2 focus:ring-brand-primary/20"
                />
              </div>

              {/* Products List */}
              <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                {storeProducts
                  .filter((p) => (storeSearch ? p.title.toLowerCase().includes(storeSearch.toLowerCase()) : true))
                  .slice(0, 30)
                  .map((prod) => (
                    <div
                      key={prod.id}
                      className="p-2.5 bg-brand-card rounded-2xl border border-brand-card flex items-center gap-3 hover:bg-brand-card transition-colors"
                    >
                      <div className="h-12 w-12 rounded-xl bg-white border border-brand-card p-1 flex items-center justify-center flex-shrink-0">
                        <img referrerPolicy="no-referrer"
                          src={getImageUrl(prod.images?.main)}
                          alt={prod.title}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-brand-dark truncate">{prod.title}</p>
                        <p className="text-sm text-brand-dark/75 font-bold">
                          {prod.stickerSize?.widthCm || 5} × {prod.stickerSize?.heightCm || 5} سم
                        </p>
                      </div>

                      <button
                        onClick={() => handleAddStoreProduct(prod)}
                        className="px-3 py-1.5 bg-brand-primary text-white rounded-xl hover:bg-brand-primary/90 text-sm font-bold flex items-center gap-1"
                      >
                        <Plus className="h-3 w-3" />
                        <span>إضافة</span>
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 4: LAYERS / PLACED STICKERS */}
          {activeTab === "layers" && (
            <div className="bg-white p-5 rounded-3xl border border-brand-card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-brand-dark flex items-center gap-2">
                  <Layers className="h-4 w-4 text-brand-primary" />
                  <span>الاستيكرات الموضوعة بالشيت ({placedStickers.length}):</span>
                </h3>
                {placedStickers.length > 0 && (
                  <button onClick={handleClearAll} className="text-sm text-red-500 font-bold hover:underline">
                    تفريغ الشيت
                  </button>
                )}
              </div>

              {placedStickers.length === 0 ? (
                <div className="text-center py-10 text-brand-dark/75 text-sm">
                  لا توجد استيكرات في الشيت حتى الآن.
                </div>
              ) : (
                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {placedStickers.map((sticker, idx) => {
                    const isSelected = sticker.instanceId === selectedInstanceId;
                    return (
                      <div
                        key={sticker.instanceId}
                        onClick={() => setSelectedInstanceId(sticker.instanceId)}
                        className={`p-2.5 rounded-2xl border flex items-center gap-3 transition-colors cursor-pointer ${
                          isSelected
                            ? "border-brand-primary bg-brand-primary/5 ring-1 ring-brand-primary/30"
                            : "border-brand-card bg-brand-card hover:bg-brand-card"
                        }`}
                      >
                        <span className="text-sm font-black text-brand-dark/75 w-4 text-center">{idx + 1}</span>
                        <div className="h-10 w-10 rounded-lg bg-white border border-brand-card p-0.5 flex items-center justify-center flex-shrink-0">
                          <img referrerPolicy="no-referrer"
                            src={getImageUrl(sticker.imageUrl)}
                            alt={sticker.title}
                            className="max-h-full max-w-full object-contain"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-brand-dark truncate">{sticker.title}</p>
                          <p className="text-sm text-brand-dark/75 font-bold">
                            {(sticker.widthMm / 10).toFixed(1)} × {(sticker.heightMm / 10).toFixed(1)} سم
                            {sticker.rotated && " (مدور 90°)"}
                          </p>
                        </div>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setPlacedStickers((prev) => prev.filter((s) => s.instanceId !== sticker.instanceId));
                          }}
                          className="p-1.5 text-brand-dark/75 hover:text-red-500 rounded-lg"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Section: Toolbar & Visual Sticker Sheet Canvas */}
        <div className="xl:col-span-8 space-y-4">
          {/* Main Action Bar */}
          <div className="bg-white p-3.5 rounded-3xl border border-brand-card flex flex-wrap items-center justify-between gap-3">
            {/* Auto Actions (Packing, Fill, Clear) */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={isProcessingPacking}
                onClick={handleAutoPack}
                className="flex items-center gap-2 px-4 py-2.5 bg-brand-primary text-white rounded-xl text-sm font-black hover:opacity-95 transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
                title="رص الاستيكرات حسب شكلها"
              >
                <Sparkles className="h-4 w-4 animate-spin-slow" />
                <span>رصّهم لوحدك</span>
              </button>

              <button
                disabled={isProcessingPacking}
                onClick={handleFillSheetCompletely}
                className="flex items-center gap-2 px-3.5 py-2.5 bg-brand-primary hover:bg-brand-primary text-white rounded-xl text-sm font-black transition-colors cursor-pointer active:scale-95 disabled:opacity-50"
                title="تكرار الاستيكرات حتى امتلاء كامل مساحة الشيت"
              >
                <RefreshCw className="h-4 w-4" />
                <span>املا الورقة</span>
              </button>

              <div className="h-6 w-px bg-brand-card hidden sm:block"></div>

              {/* Scaling All */}
              <button
                onClick={() => handleScaleAll(1.1)}
                className="px-2.5 py-2 bg-brand-card hover:bg-brand-card text-brand-dark rounded-xl text-sm font-bold transition-colors"
                title="تكبير جميع الاستيكرات 10%"
              >
                +10% تكبير
              </button>
              <button
                onClick={() => handleScaleAll(0.9)}
                className="px-2.5 py-2 bg-brand-card hover:bg-brand-card text-brand-dark rounded-xl text-sm font-bold transition-colors"
                title="تصغير جميع الاستيكرات 10%"
              >
                -10% تصغير
              </button>

              <button
                onClick={handleClearAll}
                className="p-2 text-brand-dark/75 hover:text-red-500 hover:bg-red-50 rounded-xl transition-colors"
                title="تفريغ الشيت"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {/* Canvas Zoom & View Controls */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 bg-brand-card rounded-xl p-1">
                <button
                  onClick={() => setZoomLevel((z) => Math.max(0.4, Number((z - 0.1).toFixed(1))))}
                  className="p-1 hover:bg-white rounded text-brand-dark/75"
                  title="تصغير المعاينة"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-black px-1 text-brand-dark">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  onClick={() => setZoomLevel((z) => Math.min(2.5, Number((z + 0.1).toFixed(1))))}
                  className="p-1 hover:bg-white rounded text-brand-dark/75"
                  title="تكبير المعاينة"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => setZoomLevel(1)}
                  className="px-1.5 py-0.5 text-sm font-bold text-brand-dark/75 hover:text-brand-primary"
                >
                  100%
                </button>
              </div>
            </div>
          </div>

          {/* Selected Item Floating Sub-Toolbar */}
          {selectedSticker && (
            <div className="bg-brand-primary/10 border border-brand-primary/20 p-2.5 rounded-2xl flex items-center justify-between gap-3 text-sm font-bold animate-in fade-in">
              <div className="flex items-center gap-2">
                <span className="text-brand-primary font-black">العنصر المحدد:</span>
                <span className="text-brand-dark truncate max-w-[150px]">{selectedSticker.title}</span>
                <span className="text-brand-dark/75">({(selectedSticker.widthMm/10).toFixed(1)} × {(selectedSticker.heightMm/10).toFixed(1)} سم)</span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleRotateSelected}
                  className="px-2.5 py-1 bg-white hover:bg-brand-card text-brand-dark rounded-lg border border-brand-card flex items-center gap-1 text-sm"
                >
                  <RotateCw className="h-3 w-3" />
                  <span>تدوير 90°</span>
                </button>
                <button
                  onClick={handleDuplicateSelected}
                  className="px-2.5 py-1 bg-white hover:bg-brand-card text-brand-dark rounded-lg border border-brand-card flex items-center gap-1 text-sm"
                >
                  <Copy className="h-3 w-3" />
                  <span>تكرار</span>
                </button>
                <button
                  onClick={handleDeleteSelected}
                  className="px-2.5 py-1 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg border border-red-200 flex items-center gap-1 text-sm"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>حذف</span>
                </button>
              </div>
            </div>
          )}

          {/* Visual Interactive Canvas Area */}
          <div className="bg-brand-card p-6 rounded-3xl border border-brand-card shadow-inner flex items-center justify-center overflow-auto min-h-[560px]">
            <div
              style={{
                transform: `scale(${zoomLevel})`,
                transformOrigin: "center center",
                transition: "transform 0.15s ease",
              }}
              className="relative rounded-sm transition-colors"
            >
              {/* The Active Sheet Plane */}
              <div
                ref={canvasRef}
                onMouseMove={handleCanvasMouseMove}
                onClick={() => setSelectedInstanceId(null)}
                style={{
                  width: `${sheetWidthMm * 2.2}px`,
                  height: `${sheetHeightMm * 2.2}px`,
                  position: "relative",
                  boxSizing: "border-box",
                }}
                className={`transition-colors duration-200 overflow-hidden select-none border-2 border-dashed border-gray-400/70 ${
                  canvasBg === "transparent"
                    ? "bg-[linear-gradient(45deg,#e5e7eb_25%,transparent_25%),linear-gradient(-45deg,#e5e7eb_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e5e7eb_75%),linear-gradient(-45deg,transparent_75%,#e5e7eb_75%)] bg-[size:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] bg-white"
                    : canvasBg === "white"
                    ? "bg-white"
                    : "bg-slate-900"
                }`}
              >
                {/* Print Margin Guideline */}
                {marginMm > 0 && (
                  <div
                    style={{
                      position: "absolute",
                      left: `${marginMm * 2.2}px`,
                      top: `${marginMm * 2.2}px`,
                      width: `${(sheetWidthMm - marginMm * 2) * 2.2}px`,
                      height: `${(sheetHeightMm - marginMm * 2) * 2.2}px`,
                      border: "1px dashed rgba(59, 130, 246, 0.4)",
                      pointerEvents: "none",
                    }}
                  />
                )}

                {/* Placed Stickers on Canvas */}
                {placedStickers.map((sticker) => {
                  const isSelected = sticker.instanceId === selectedInstanceId;
                  const leftPx = sticker.xMm * 2.2;
                  const topPx = sticker.yMm * 2.2;
                  const widthPx = sticker.widthMm * 2.2;
                  const heightPx = sticker.heightMm * 2.2;
                  const isRotatedQuarter = sticker.rotationDeg === 90 || sticker.rotationDeg === 270;

                  return (
                    <div
                      key={sticker.instanceId}
                      onMouseDown={(e) => handleStickerMouseDown(e, sticker.instanceId)}
                      style={{
                        position: "absolute",
                        left: `${leftPx}px`,
                        top: `${topPx}px`,
                        width: `${widthPx}px`,
                        height: `${heightPx}px`,
                        cursor: isDragging && isSelected ? "grabbing" : "grab",
                        zIndex: isSelected ? 30 : 10,
                      }}
                      className={`group select-none flex items-center justify-center p-0.5 transition-shadow ${
                        isSelected
                          ? "ring-2 ring-brand-primary bg-brand-primary/10 rounded-sm"
                          : "hover:ring-1 hover:ring-brand-primary"
                      }`}
                    >
                      <img referrerPolicy="no-referrer"
                        src={getImageUrl(sticker.imageUrl)}
                        alt={sticker.title}
                        draggable={false}
                        style={{
                          width: isRotatedQuarter ? `${heightPx}px` : `${widthPx}px`,
                          height: isRotatedQuarter ? `${widthPx}px` : `${heightPx}px`,
                          transform: sticker.rotationDeg ? `rotate(${sticker.rotationDeg}deg)` : "none",
                        }}
                        className="object-contain pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.15)] max-w-none max-h-none"
                      />

                      {/* Dimension tag on hover */}
                      <span className="opacity-0 group-hover:opacity-100 absolute -bottom-5 bg-brand-dark text-white text-sm font-bold px-1.5 py-0.5 rounded shadow pointer-events-none whitespace-nowrap transition-opacity">
                        {(sticker.widthMm / 10).toFixed(1)} × {(sticker.heightMm / 10).toFixed(1)} سم
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quick Helper Note */}
          <div className="bg-brand-light border border-brand-light p-4 rounded-2xl flex items-start gap-3 text-sm text-brand-dark">
            <Info className="h-5 w-5 text-ink-700 flex-shrink-0 mt-0.5" />
            <div className="space-y-1.5 leading-relaxed"><ul className="list-inside list-disc space-y-1 text-base font-medium leading-relaxed"><li>المقاس بيتقري من الصورة نفسها، والهوامش الفاضية بتتشال</li><li>الاستيكرات بتتداخل مع بعضها حسب شكلها عشان الورقة تكفي أكتر</li><li>الملف بينزل بمقاسه الحقيقي للمطبعة</li></ul>
            </div>
          </div>
        </div>
      </div>
    </Page>
    </div>
  );
}
