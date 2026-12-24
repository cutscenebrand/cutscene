import React, { useState, useEffect, useRef } from "react";
import { Check, Download, LayoutGrid, Minus, RotateCcw, Search, ShoppingBag, Shuffle, Trash2, Wand2 } from "lucide-react";
import toast from "react-hot-toast";
import { apiFetch } from "../lib/api";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { useAuth } from "../context/AuthContext";
import { DEFAULT_SHEET_TEMPLATES, StickerSheetTemplate } from "../constants/sheetBuilder";
import { packStickersIntoSheet, PlacedStickerInstance } from "../lib/sheetPacking";
import { cn, getImageUrl } from "../lib/utils";
import { egp } from "../components/OrderItems";
import { CinematicLoader } from "../components/CinematicLoader";

const TOOL = "inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-base font-bold transition-colors hover:bg-brand-dark hover:text-white disabled:opacity-60";
/** Saved names carry their English twin in brackets. */
const plain = (name: string) => name.replace(/\s*\([^)]*[A-Za-z]{3}[^)]*\)/g, "");

interface StickerProduct {
  id: string;
  title: string;
  price: number;
  genres: string[];
  images: { main: string };
  stickerSize?: { widthCm: number; heightCm: number } | null;
  isSheetBuilderProduct?: boolean;
}

export interface CreateYourSheetProps {
  initialTargetSize?: "A4" | "A5" | "A3";
  onConfirmForBundle?: (customSheetData: {
    title: string;
    customTextData: string;
    imageUrl: string;
    placementCount: number;
    templateName: string;
  }) => void;
  isBundleMode?: boolean;
}

export function CreateYourSheet({ initialTargetSize, onConfirmForBundle, isBundleMode }: CreateYourSheetProps = {}) {
  const { addToCart } = useCart();
  const { settings } = useSettings();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [allProducts, setAllProducts] = useState<StickerProduct[]>([]);
  const [stickerProducts, setStickerProducts] = useState<StickerProduct[]>([]);
  const [sheetBuilderProduct, setSheetBuilderProduct] = useState<StickerProduct | null>(null);
  const [loading, setLoading] = useState(true);

  // Template Selection
  const availableTemplates: StickerSheetTemplate[] =
    settings?.stickerSheetTemplates && settings.stickerSheetTemplates.length > 0
      ? settings.stickerSheetTemplates
      : DEFAULT_SHEET_TEMPLATES;

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  useEffect(() => {
    if (availableTemplates.length > 0) {
      if (initialTargetSize) {
        const matching = availableTemplates.find((t) =>
          t.name.toUpperCase().includes(initialTargetSize.toUpperCase()) ||
          (initialTargetSize === "A4" && t.widthMm === 210) ||
          (initialTargetSize === "A5" && t.widthMm === 148) ||
          (initialTargetSize === "A3" && t.widthMm === 297)
        );
        if (matching) {
          setSelectedTemplateId(matching.id);
          return;
        }
      }
      if (!selectedTemplateId) {
        const def = availableTemplates.find((t) => t.isDefault) || availableTemplates[0];
        setSelectedTemplateId(def.id);
      }
    }
  }, [availableTemplates, selectedTemplateId, initialTargetSize]);

  const activeTemplate =
    availableTemplates.find((t) => t.id === selectedTemplateId) || availableTemplates[0] || DEFAULT_SHEET_TEMPLATES[0];

  // Selected sticker quantities map: productId -> quantity
  const [selectedQuantities, setSelectedQuantities] = useState<Record<string, number>>({});

  // Excluded sticker product IDs (deleted by user so they won't re-appear in random fill)
  const [excludedProductIds, setExcludedProductIds] = useState<string[]>([]);

  // Canvas Placed Stickers
  const [placedStickers, setPlacedStickers] = useState<PlacedStickerInstance[]>([]);
  const [selectedStickerInstanceId, setSelectedStickerInstanceId] = useState<string | null>(null);



  const [modalSearch, setModalSearch] = useState("");
  const [modalCategory, setModalCategory] = useState<string>("All");


  useEffect(() => {
    fetchStickerProducts();
  }, []);

  const fetchStickerProducts = async () => {
    try {
      const data = await apiFetch("/api/products");
      
      // All products suitable for stickers
      setAllProducts(data);

      // Find sticker products explicitly tagged or all products if needed
      const stickerProds = data.filter((p: any) => {
        if (p.id === "custom-sticker-sheet") return false;
        const isStickerCategory = Array.isArray(p.genres)
          ? p.genres.some((g: string) => g.toLowerCase().includes("sticker") || g.includes("استيكر"))
          : typeof p.genres === "string" && (p.genres.toLowerCase().includes("sticker") || p.genres.includes("استيكر"));
        return isStickerCategory || p.stickerSize;
      });

      // If no explicitly tagged sticker products, fallback to all non-container products
      const finalStickersList = stickerProds.length > 0 ? stickerProds : data.filter((p: any) => p.id !== "custom-sticker-sheet");

      const containerProd = data.find((p: any) => p.id === "custom-sticker-sheet" || p.isSheetBuilderProduct);

      setStickerProducts(finalStickersList);
      if (containerProd) {
        setSheetBuilderProduct(containerProd);
      }
    } catch (err: any) {
      toast.error("الاستيكرات ما ظهرتش. حدّث الصفحة");
    } finally {
      setLoading(false);
    }
  };

  const handleQuantityChange = (productId: string, delta: number) => {
    if (delta > 0) {
      // Re-enable sticker for random fill if manually selected/incremented
      setExcludedProductIds((prev) => prev.filter((id) => id !== productId));
    }
    setSelectedQuantities((prev) => {
      const current = prev[productId] || 0;
      const next = Math.max(0, current + delta);
      const updated = { ...prev };
      if (next === 0) {
        delete updated[productId];
        // Mark as excluded so random fills won't re-pick it
        setExcludedProductIds((prevEx) => (prevEx.includes(productId) ? prevEx : [...prevEx, productId]));
        // Remove all placed instances of this product from the sheet
        setPlacedStickers((prevPlaced) => prevPlaced.filter((s) => s.productId !== productId));
      } else {
        updated[productId] = next;
        // If next is less than current, keep at most `next` placed instances
        if (next < current) {
          setPlacedStickers((prevPlaced) => {
            let count = 0;
            return prevPlaced.filter((s) => {
              if (s.productId === productId) {
                count++;
                return count <= next;
              }
              return true;
            });
          });
        }
      }
      return updated;
    });
  };

  const itemsOf = (quantities: Record<string, number>) => Object.entries(quantities).map(([id, quantity]) => ({ product: allProducts.find((p) => p.id === id) || stickerProducts.find((p) => p.id === id), quantity })).filter((item) => item.product);

  /** One more of a sticker goes straight onto the sheet, or nothing changes when it doesn't fit. */
  const addSticker = (id: string) => {
    const next = { ...selectedQuantities, [id]: (selectedQuantities[id] || 0) + 1 };
    const result = packStickersIntoSheet(itemsOf(next) as any, activeTemplate.safeArea);
    if (!result.fitsCompletely) { toast.error("الشيت اتملى. شيل حاجة أو اختار مقاس أكبر", { id: "sheet-full" }); return; }
    setExcludedProductIds((prev) => prev.filter((x) => x !== id));
    setSelectedQuantities(next); setPlacedStickers(result.placed);
  };
  const tidy = () => setPlacedStickers(packStickersIntoSheet(itemsOf(selectedQuantities) as any, activeTemplate.safeArea).placed);
  const clear = () => { setSelectedQuantities({}); setPlacedStickers([]); setSelectedStickerInstanceId(null); };

  // Generate an automated random packing of stickers to fill the sheet perfectly
  const handleRandomFill = () => {
    if (stickerProducts.length === 0) {
      toast.error("مفيش استيكرات دلوقتي");
      return;
    }

    // Filter out stickers deleted/excluded by the user
    const availableProducts = stickerProducts.filter((p) => !excludedProductIds.includes(p.id));
    const candidateProducts = availableProducts.length > 0 ? availableProducts : stickerProducts;

    const toastId = toast.loading("بنختارلك", { id: "random-pack" });

    const safeArea = activeTemplate.safeArea;
    const safeAreaArea = safeArea.width * safeArea.height; // in mm^2

    let bestPlacedCount = -1;
    let bestQuantities: Record<string, number> = {};
    let bestPlacedStickers: any[] = [];

    // Run 5 random trials using candidateProducts
    for (let trial = 0; trial < 5; trial++) {
      const quantitiesMap: Record<string, number> = {};

      // Initialize quantities to 0 for candidate products
      candidateProducts.forEach(p => {
        quantitiesMap[p.id] = 0;
      });

      // Shuffled list of candidate products to prioritize unique stickers first
      const shuffledProducts = [...candidateProducts].sort(() => 0.5 - Math.random());
      
      // Target area: we want to overfill slightly so the bin-packer packs tightly
      const targetArea = safeAreaArea * (1.1 + Math.random() * 0.25); // 110% to 135% fill

      let currentArea = 0;

      // First pass: Add exactly 1 copy of each candidate sticker product
      for (const prod of shuffledProducts) {
        if (currentArea >= targetArea) break;
        quantitiesMap[prod.id] = 1;
        const wCm = prod.stickerSize?.widthCm || 5;
        const hCm = prod.stickerSize?.heightCm || 5;
        const stickerAreaMm2 = (wCm * 10) * (hCm * 10);
        currentArea += stickerAreaMm2;
      }

      // Second pass: If space permits, allow duplicates
      if (currentArea < targetArea) {
        const maxQtyPerSticker = Math.floor(Math.random() * 3) + 2; // 2, 3, or 4 copies max
        let iterations = 0;

        while (currentArea < targetArea && iterations < 500) {
          iterations++;
          const randomProduct = shuffledProducts[Math.floor(Math.random() * shuffledProducts.length)];
          const currentQty = quantitiesMap[randomProduct.id];

          if (currentQty < maxQtyPerSticker) {
            quantitiesMap[randomProduct.id] = currentQty + 1;
            const wCm = randomProduct.stickerSize?.widthCm || 5;
            const hCm = randomProduct.stickerSize?.heightCm || 5;
            const stickerAreaMm2 = (wCm * 10) * (hCm * 10);
            currentArea += stickerAreaMm2;
          }

          const allAtMax = shuffledProducts.every(p => quantitiesMap[p.id] >= maxQtyPerSticker);
          if (allAtMax) break;
        }
      }

      // Format selection for the bin-packer
      const rawItems = candidateProducts
        .map(p => ({ product: p, quantity: quantitiesMap[p.id] }))
        .filter(item => item.quantity > 0);

      const result = packStickersIntoSheet(rawItems, safeArea);
      const placedCount = result.placed.length;

      if (placedCount > bestPlacedCount) {
        bestPlacedCount = placedCount;
        bestPlacedStickers = result.placed;
        
        const actualQuantities: Record<string, number> = {};
        result.placed.forEach(p => {
          actualQuantities[p.productId] = (actualQuantities[p.productId] || 0) + 1;
        });
        bestQuantities = actualQuantities;
      }
    }

    if (bestPlacedStickers.length === 0) {
      toast.dismiss(toastId);
      toast.error("ما ظبطتش. جرّب تاني");
      return;
    }

    setSelectedQuantities(bestQuantities);
    setPlacedStickers(bestPlacedStickers);

    toast.dismiss(toastId);
    toast.success(`الشيت فيه ${bestPlacedStickers.length} استيكر`);
  };

  // Automatically fill the sheet with ONLY the user's selected/basket stickers, distributing them evenly
  const handleAutoFill = () => {
    // Find product IDs from selectedQuantities where qty > 0
    const chosenProductIds = Object.keys(selectedQuantities).filter(id => selectedQuantities[id] > 0);

    if (chosenProductIds.length === 0) {
      toast.error("اختار استيكر واحد الأول");
      return;
    }

    const toastId = toast.loading("بنملا الشيت", { id: "auto-fill" });

    // Look up the actual products for these IDs
    const chosenProducts = chosenProductIds.map(id => {
      return allProducts.find(p => p.id === id) || stickerProducts.find(p => p.id === id);
    }).filter((p): p is StickerProduct => !!p);

    if (chosenProducts.length === 0) {
      toast.dismiss(toastId);
      toast.error("ما ظبطتش. اختار الاستيكرات تاني");
      return;
    }

    const safeArea = activeTemplate.safeArea;
    const safeAreaArea = safeArea.width * safeArea.height; // in mm^2

    let bestPlacedCount = -1;
    let bestQuantities: Record<string, number> = {};
    let bestPlacedStickers: PlacedStickerInstance[] = [];

    // Run 5 trials with randomized prioritization order to find the highest-density layout
    for (let trial = 0; trial < 5; trial++) {
      const quantitiesMap: Record<string, number> = {};
      // Initialize with user's already chosen/selected quantities so we NEVER decrease them
      chosenProducts.forEach(p => { 
        quantitiesMap[p.id] = selectedQuantities[p.id] || 0; 
      });

      // Calculate initial area based on the user's selected quantities
      let currentArea = 0;
      chosenProducts.forEach(p => {
        const qty = quantitiesMap[p.id];
        const wCm = p.stickerSize?.widthCm || 5;
        const hCm = p.stickerSize?.heightCm || 5;
        const stickerAreaMm2 = (wCm * 10) * (hCm * 10);
        currentArea += stickerAreaMm2 * qty;
      });

      const shuffledChosen = [...chosenProducts].sort(() => 0.5 - Math.random());
      
      // Target area: overfill slightly so bin packer packs tightly
      const targetArea = safeAreaArea * 1.35;
      let addedCount = 0;

      // Distribute additional stickers evenly round-robin
      while (currentArea < targetArea && addedCount < 150) {
        let addedInThisRound = false;
        for (const prod of shuffledChosen) {
          if (currentArea >= targetArea) break;
          
          quantitiesMap[prod.id] = (quantitiesMap[prod.id] || 0) + 1;
          const wCm = prod.stickerSize?.widthCm || 5;
          const hCm = prod.stickerSize?.heightCm || 5;
          const stickerAreaMm2 = (wCm * 10) * (hCm * 10);
          currentArea += stickerAreaMm2;
          addedCount++;
          addedInThisRound = true;
        }
        if (!addedInThisRound) break;
      }

      // Pack the sheet
      const rawItems = chosenProducts.map(p => ({
        product: p,
        quantity: quantitiesMap[p.id]
      })).filter(item => item.quantity > 0);

      const result = packStickersIntoSheet(rawItems, safeArea);
      const placedCount = result.placed.length;

      if (placedCount > bestPlacedCount) {
        bestPlacedCount = placedCount;
        bestPlacedStickers = result.placed;
        
        // Count placed quantities
        const actualQuantities: Record<string, number> = {};
        
        // Map containing how many were actually placed in this layout
        const placedCountMap: Record<string, number> = {};
        result.placed.forEach(p => {
          placedCountMap[p.productId] = (placedCountMap[p.productId] || 0) + 1;
        });

        // Enforce that final quantity for each chosen product is at least its original quantity
        chosenProducts.forEach(p => {
          const originalQty = selectedQuantities[p.id] || 0;
          const placedQty = placedCountMap[p.id] || 0;
          actualQuantities[p.id] = Math.max(originalQty, placedQty);
        });

        // Initialize any other products not in chosen list to 0 in case they existed
        Object.keys(selectedQuantities).forEach(id => {
          if (!(id in actualQuantities)) {
            actualQuantities[id] = 0;
          }
        });

        bestQuantities = actualQuantities;
      }
    }

    if (bestPlacedStickers.length === 0) {
      toast.dismiss(toastId);
      toast.error("الاستيكرات أكبر من الشيت. اختار أصغر");
      return;
    }

    // Set final states
    setSelectedQuantities(bestQuantities);
    setPlacedStickers(bestPlacedStickers);

    toast.dismiss(toastId);
    toast.success(`الشيت فيه ${bestPlacedStickers.length} استيكر`);
  };

  const handleRemovePlacedItem = (instanceId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const targetSticker = placedStickers.find((s) => s.instanceId === instanceId);
    if (targetSticker) {
      const prodId = targetSticker.productId;
      setExcludedProductIds((prev) => (prev.includes(prodId) ? prev : [...prev, prodId]));

      // Update selectedQuantities for this product
      setSelectedQuantities((prev) => {
        const current = prev[prodId] || 0;
        const updated = { ...prev };
        if (current <= 1) {
          delete updated[prodId];
        } else {
          updated[prodId] = current - 1;
        }
        return updated;
      });
    }

    setPlacedStickers((prev) => prev.filter((s) => s.instanceId !== instanceId));
    if (selectedStickerInstanceId === instanceId) {
      setSelectedStickerInstanceId(null);
    }
  };

  // Helper to load image safely for canvas with CORS
  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.src = src;
      img.onload = () => resolve(img);
      img.onerror = (err) => reject(err);
    });
  };

  // Resolve url and wrap with proxy if external to avoid CORS/tainted canvas
  const getProxiedImageUrl = (url: string, size: string = "s0"): string => {
    const fullUrl = getImageUrl(url, size);
    if (fullUrl.startsWith("http") && !fullUrl.includes(window.location.host)) {
      return `/api/proxy-image?url=${encodeURIComponent(fullUrl)}`;
    }
    return fullUrl;
  };

  // Download high-resolution sheet with template and stickers (Admin only)
  const handleDownloadSheetImage = async () => {
    if (!isAdmin) {
      toast.error("هذه الخاصية متاحة للأدمن فقط!");
      return;
    }

    if (placedStickers.length === 0) {
      toast.error("لا توجد استيكرات مرتبة على الشيت حالياً لتحميلها.");
      return;
    }

    const toastId = toast.loading("بنجهز الشيت للطباعة");

    try {
      const scale = 20; // 20px per mm (Ultra High-Res: A4 210x297 = 4200x5940 pixels, print-ready!)
      const templateWMm = activeTemplate.widthMm;
      const templateHMm = activeTemplate.heightMm;

      const canvas = document.createElement("canvas");
      canvas.width = templateWMm * scale;
      canvas.height = templateHMm * scale;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Could not create canvas 2D context");
      }

      // 1. Draw Template Background
      if (activeTemplate.imageUrl) {
        try {
          const bgImg = await loadImage(getProxiedImageUrl(activeTemplate.imageUrl, "s0"));
          ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
        } catch (bgErr) {
          console.warn("Failed to load background image, using solid white instead", bgErr);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      } else {
        // Fallback: draw solid off-white background with a subtle border
        ctx.fillStyle = "#fcfdfd";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        ctx.strokeStyle = "#e2e8f0";
        ctx.lineWidth = 1 * scale;
        ctx.strokeRect(0, 0, canvas.width, canvas.height);
      }

      // 2. Draw Safe Area Guide (optional, let's keep it clean or draw it with low opacity so printing is perfect)
      // Since it's for print, we shouldn't draw the safe area, or we can make it a very thin transparent line.
      // Let's not draw safe area or guide border to keep the downloaded template fully professional and print-ready.

      // 3. Draw each placed sticker
      for (const sticker of placedStickers) {
        // Position inside the template: safeArea.x + sticker.xMm
        const stickerLeftMm = activeTemplate.safeArea.x + sticker.xMm;
        const stickerTopMm = activeTemplate.safeArea.y + sticker.yMm;

        const xPx = stickerLeftMm * scale;
        const yPx = stickerTopMm * scale;
        const wPx = sticker.widthMm * scale;
        const hPx = sticker.heightMm * scale;

        try {
          const stickerImg = await loadImage(getProxiedImageUrl(sticker.imageUrl, "s0"));
          const imgAspect = (stickerImg.naturalWidth || stickerImg.width || 1) / (stickerImg.naturalHeight || stickerImg.height || 1);

          if (sticker.rotated) {
            const targetRatio = hPx / wPx;
            let drawW = hPx;
            let drawH = wPx;

            if (imgAspect > targetRatio) {
              drawW = hPx;
              drawH = hPx / imgAspect;
            } else {
              drawH = wPx;
              drawW = wPx * imgAspect;
            }

            const cx = xPx + wPx / 2;
            const cy = yPx + hPx / 2;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 2); // 90 degrees clockwise

            ctx.drawImage(stickerImg, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          } else {
            const targetRatio = wPx / hPx;
            let drawW = wPx;
            let drawH = hPx;

            if (imgAspect > targetRatio) {
              drawW = wPx;
              drawH = wPx / imgAspect;
            } else {
              drawH = hPx;
              drawW = hPx * imgAspect;
            }

            const offsetX = xPx + (wPx - drawW) / 2;
            const offsetY = yPx + (hPx - drawH) / 2;

            ctx.drawImage(stickerImg, offsetX, offsetY, drawW, drawH);
          }
        } catch (stickerErr) {
          console.error(`Error rendering sticker ${sticker.title}:`, stickerErr);
          // Red cross placeholder if sticker image fails to load
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2 * scale;
          ctx.strokeRect(xPx, yPx, wPx, hPx);
          ctx.beginPath();
          ctx.moveTo(xPx, yPx);
          ctx.lineTo(xPx + wPx, yPx + hPx);
          ctx.moveTo(xPx + wPx, yPx);
          ctx.lineTo(xPx, yPx + hPx);
          ctx.stroke();
        }
      }

      // 4. Download Trigger
      canvas.toBlob((blob) => {
        if (blob) {
          const downloadUrl = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = downloadUrl;
          link.download = `cutscene-sheet-${activeTemplate.id}-${Date.now()}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(downloadUrl);
          
          toast.success("الشيت نزل عندك", { id: toastId });
        } else {
          throw new Error("Failed to create blob");
        }
      }, "image/png");

    } catch (err) {
      console.error("Failed to generate sheet image download:", err);
      toast.error("حدث خطأ أثناء محاولة توليد الشيت وتنزيله", { id: toastId });
    }
  };

  // Download high-resolution stickers only without background template (Admin only)
  const handleDownloadStickersOnlyImage = async () => {
    if (!isAdmin) {
      toast.error("هذه الخاصية متاحة للأدمن فقط!");
      return;
    }

    if (placedStickers.length === 0) {
      toast.error("لا توجد استيكرات مرتبة على الشيت حالياً لتحميلها.");
      return;
    }

    const toastId = toast.loading("بنجهز الاستيكرات", { id: "download-stickers-only" });

    try {
      const scale = 20; // 20px per mm (Ultra High-Res)
      const templateWMm = activeTemplate.widthMm;
      const templateHMm = activeTemplate.heightMm;

      const canvas = document.createElement("canvas");
      canvas.width = templateWMm * scale;
      canvas.height = templateHMm * scale;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Could not create canvas 2D context");
      }

      // Transparent background - clear rect
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Draw each placed sticker
      for (const sticker of placedStickers) {
        const stickerLeftMm = activeTemplate.safeArea.x + sticker.xMm;
        const stickerTopMm = activeTemplate.safeArea.y + sticker.yMm;

        const xPx = stickerLeftMm * scale;
        const yPx = stickerTopMm * scale;
        const wPx = sticker.widthMm * scale;
        const hPx = sticker.heightMm * scale;

        try {
          const stickerImg = await loadImage(getProxiedImageUrl(sticker.imageUrl, "s0"));
          const imgAspect = (stickerImg.naturalWidth || stickerImg.width || 1) / (stickerImg.naturalHeight || stickerImg.height || 1);

          if (sticker.rotated) {
            const targetRatio = hPx / wPx;
            let drawW = hPx;
            let drawH = wPx;

            if (imgAspect > targetRatio) {
              drawW = hPx;
              drawH = hPx / imgAspect;
            } else {
              drawH = wPx;
              drawW = wPx * imgAspect;
            }

            const cx = xPx + wPx / 2;
            const cy = yPx + hPx / 2;

            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(Math.PI / 2);

            ctx.drawImage(stickerImg, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          } else {
            const targetRatio = wPx / hPx;
            let drawW = wPx;
            let drawH = hPx;

            if (imgAspect > targetRatio) {
              drawW = wPx;
              drawH = wPx / imgAspect;
            } else {
              drawH = hPx;
              drawW = hPx * imgAspect;
            }

            const offsetX = xPx + (wPx - drawW) / 2;
            const offsetY = yPx + (hPx - drawH) / 2;

            ctx.drawImage(stickerImg, offsetX, offsetY, drawW, drawH);
          }
        } catch (stickerErr) {
          console.error(`Error rendering sticker ${sticker.title}:`, stickerErr);
        }
      }

      // Download Trigger
      canvas.toBlob((blob) => {
        if (blob) {
          const downloadUrl = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = downloadUrl;
          link.download = `cutscene-stickers-only-${activeTemplate.id}-${Date.now()}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(downloadUrl);
          
          toast.success("الاستيكرات نزلت عندك", { id: toastId });
        } else {
          throw new Error("Failed to create blob");
        }
      }, "image/png");

    } catch (err) {
      console.error("Failed to generate stickers-only download:", err);
      toast.error("حدث خطأ أثناء محاولة تنزيل الاستيكرات", { id: toastId });
    }
  };

  // Add Custom Sheet to Cart
  const handleAddToCart = () => {
    if (placedStickers.length === 0) {
      toast.error("الشيت فاضي. اختار استيكرات الأول");
      return;
    }

    const price = activeTemplate.pricePerSheet || sheetBuilderProduct?.price || 100;
    const productId = sheetBuilderProduct?.id || "custom-sticker-sheet";

    const customTextData = JSON.stringify({
      templateId: activeTemplate.id,
      templateName: activeTemplate.name,
      templateImageUrl: activeTemplate.imageUrl,
      safeArea: activeTemplate.safeArea,
      placements: placedStickers.map((s) => ({
        instanceId: s.instanceId,
        productId: s.productId,
        title: s.title,
        imageUrl: s.imageUrl,
        widthMm: s.widthMm,
        heightMm: s.heightMm,
        xMm: s.xMm,
        yMm: s.yMm,
        rotated: s.rotated,
      })),
    });

    if (isBundleMode && onConfirmForBundle) {
      onConfirmForBundle({
        title: `شيت استيكرات من تصميمك، ${plain(activeTemplate.name)}`,
        customTextData,
        imageUrl: activeTemplate.imageUrl || placedStickers[0]?.imageUrl || "/placeholder-product.svg",
        placementCount: placedStickers.length,
        templateName: activeTemplate.name
      });
      toast.success("الشيت جاهز في البندل");
      return;
    }

    addToCart({
      productId,
      title: `شيت استيكرات من تصميمك، ${plain(activeTemplate.name)}`,
      price,
      size: `${activeTemplate.widthMm}x${activeTemplate.heightMm}mm`,
      quantity: 1,
      image: activeTemplate.imageUrl || placedStickers[0]?.imageUrl || "/placeholder-product.svg",
      customText: customTextData,
    });
    toast.success("الشيت في السلة");
  };

  const totalSelectedCount = Object.values(selectedQuantities).reduce((a, b) => a + b, 0);
  const chosenStickers = stickerProducts.filter((product) => (selectedQuantities[product.id] || 0) > 0);

  // Filter products for Store Modal
  const modalFilteredProducts = stickerProducts.filter((product) => {
    if (product.id === "custom-sticker-sheet") return false;

    const matchesSearch =
      !modalSearch.trim() || product.title.toLowerCase().includes(modalSearch.toLowerCase());

    const matchesCategory =
      modalCategory === "All" ||
      (Array.isArray(product.genres)
        ? product.genres.includes(modalCategory)
        : product.genres === modalCategory);

    return matchesSearch && matchesCategory;
  });

  // Unique categories list for modal filter tabs
  const allCategories = Array.from(
    new Set(stickerProducts.flatMap((p) => (Array.isArray(p.genres) ? p.genres : [p.genres])).filter(Boolean))
  );

  // Conversion for preview percentages
  const templateWMm = activeTemplate.widthMm || 148;
  const templateHMm = activeTemplate.heightMm || 210;

  const safeAreaLeftPct = (activeTemplate.safeArea.x / templateWMm) * 100;
  const safeAreaTopPct = (activeTemplate.safeArea.y / templateHMm) * 100;
  const safeAreaWidthPct = (activeTemplate.safeArea.width / templateWMm) * 100;
  const safeAreaHeightPct = (activeTemplate.safeArea.height / templateHMm) * 100;


  const price = activeTemplate.pricePerSheet || sheetBuilderProduct?.price || 100;
  const mainButton = (extra: string) => (
    <button type="button" onClick={handleAddToCart} disabled={!placedStickers.length} className={cn("film-button justify-center bg-brand-primary text-lg text-white hover:bg-brand-dark disabled:opacity-50", extra)}>
      {isBundleMode ? <><Check className="h-5 w-5" /> حطه في البندل</> : <><ShoppingBag className="h-5 w-5" /> حطه في السلة، {egp(price)}</>}
    </button>
  );

  return (
    <div dir="rtl" className={cn("text-right", isBundleMode ? "mx-auto max-w-7xl p-4 md:p-6" : "py-4 md:py-10")}>
      {!isBundleMode && <div className="mb-6 md:mb-10"><h1 className="font-brand text-4xl font-black leading-snug md:text-6xl md:leading-snug">اصنع <span className="text-brand-primary">شيتك</span></h1><p className="mt-2 text-lg font-medium leading-relaxed text-brand-dark/85 md:text-xl">دوس على أي استيكر وهينزل على الورقة على طول</p></div>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-10">
        {/* The sheet stays in sight while the stickers are being picked. */}
        <div className={cn("sticky z-30 max-lg:-mx-4 max-lg:border-b-2 max-lg:border-brand-card max-lg:bg-white max-lg:px-4 max-lg:pb-4 max-lg:pt-3", isBundleMode ? "top-0 lg:top-4" : "top-[4.5rem] lg:top-28")}>
          <div className="flex items-center justify-center gap-4 rounded-[2rem] bg-brand-light p-4 max-lg:rounded-3xl lg:flex-col lg:p-8">
            <div onClick={() => setSelectedStickerInstanceId(null)} className="relative h-52 shrink-0 rounded-lg bg-white bg-cover bg-center shadow-xl lg:h-[27rem]" style={{ aspectRatio: `${templateWMm} / ${templateHMm}`, backgroundImage: activeTemplate.imageUrl ? `url(${getImageUrl(activeTemplate.imageUrl)})` : undefined }}>
              <div aria-hidden className="absolute rounded border-2 border-dashed border-brand-primary/45" style={{ left: `${safeAreaLeftPct}%`, top: `${safeAreaTopPct}%`, width: `${safeAreaWidthPct}%`, height: `${safeAreaHeightPct}%` }} />
              {!placedStickers.length && <p className="absolute inset-0 grid place-items-center px-6 text-center text-base font-bold leading-relaxed text-brand-dark/75 lg:text-xl">ورقتك فاضية</p>}
              {placedStickers.map((sticker) => {
                const chosen = selectedStickerInstanceId === sticker.instanceId, turned = sticker.rotated ? { width: `${(sticker.heightMm / sticker.widthMm) * 100}%`, height: `${(sticker.widthMm / sticker.heightMm) * 100}%`, transform: "rotate(90deg)" } : { width: "100%", height: "100%" };
                return (
                  <div key={sticker.instanceId} onClick={(e) => { e.stopPropagation(); setSelectedStickerInstanceId(chosen ? null : sticker.instanceId); }} className={cn("sheet-land absolute flex cursor-pointer items-center justify-center", chosen && "z-10 rounded outline-3 outline-brand-primary")} style={{ left: `${((activeTemplate.safeArea.x + sticker.xMm) / templateWMm) * 100}%`, top: `${((activeTemplate.safeArea.y + sticker.yMm) / templateHMm) * 100}%`, width: `${(sticker.widthMm / templateWMm) * 100}%`, height: `${(sticker.heightMm / templateHMm) * 100}%` }}>
                    <img src={getImageUrl(sticker.imageUrl, "w200")} alt={sticker.title} referrerPolicy="no-referrer" className="pointer-events-none max-h-none max-w-none shrink-0 object-contain" style={turned} />
                    {chosen && <button type="button" onClick={(e) => handleRemovePlacedItem(sticker.instanceId, e)} aria-label="شيل الاستيكر ده" className="absolute left-1/2 top-1/2 grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-red-700 text-white"><Trash2 className="h-5 w-5" /></button>}
                  </div>
                );
              })}
            </div>
            <div className="min-w-0 flex-1 lg:w-full lg:flex-none">
              <p className="mb-3 text-lg font-black lg:text-center lg:text-xl">{placedStickers.length ? <><span className="tabular-nums">{placedStickers.length}</span> استيكر</> : "ابدأ من هنا"}</p>
              <div className="flex flex-wrap gap-2 lg:justify-center">
                <button type="button" onClick={handleRandomFill} disabled={loading} className={TOOL}><Shuffle className="h-4 w-4" /> فاجئني</button>
                {placedStickers.length > 0 && <><button type="button" onClick={handleAutoFill} className={TOOL}><LayoutGrid className="h-4 w-4" /> املاه</button><button type="button" onClick={tidy} className={cn(TOOL, "max-lg:hidden")}><Wand2 className="h-4 w-4" /> رتبه</button><button type="button" onClick={clear} className={TOOL}><RotateCcw className="h-4 w-4" /> فضّيه</button></>}
              </div>
            </div>
          </div>
          {mainButton("mt-4 w-full max-lg:hidden")}
          {isAdmin && placedStickers.length > 0 && <div className="mt-3 flex flex-wrap gap-2 max-lg:hidden"><button type="button" onClick={handleDownloadSheetImage} className={TOOL}><Download className="h-4 w-4" /> نزّل الشيت للطباعة</button><button type="button" onClick={handleDownloadStickersOnlyImage} className={TOOL}><Download className="h-4 w-4" /> الاستيكرات من غير الورقة</button></div>}
        </div>

        <div className="min-w-0 space-y-6">
          {!isBundleMode && <fieldset><legend className="mb-3 text-xl font-black">مقاس الورقة</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{availableTemplates.map((tpl) => { const on = tpl.id === activeTemplate.id; return <button key={tpl.id} type="button" aria-pressed={on} onClick={() => { setSelectedTemplateId(tpl.id); clear(); }} className={cn("rounded-2xl px-4 py-3 text-right transition-colors", on ? "bg-brand-dark text-white" : "bg-brand-card hover:bg-brand-light")}><span className="block text-lg font-black">{plain(tpl.name)}</span><span className="mt-0.5 block text-base font-medium">{tpl.widthMm / 10} في {tpl.heightMm / 10} سم</span><span className="mt-1 block text-lg font-black tabular-nums">{egp(tpl.pricePerSheet)}</span></button>; })}</div></fieldset>}
          <div>
            <h2 className="mb-3 text-xl font-black">اختار الاستيكرات</h2>
            <label className="relative block"><Search className="absolute right-4 top-1/2 h-5 w-5 -translate-y-1/2 text-brand-dark/70" /><input type="search" value={modalSearch} onChange={(e) => setModalSearch(e.target.value)} aria-label="دور على استيكر" placeholder="دور بالاسم" className="order-field pr-12" /></label>
            {allCategories.length > 1 && <div className="mt-3 flex gap-2 overflow-x-auto pb-1">{["All", ...allCategories].map((cat) => <button key={cat} type="button" aria-pressed={modalCategory === cat} onClick={() => setModalCategory(cat)} className={cn("h-11 shrink-0 rounded-full px-5 text-base font-bold transition-colors", modalCategory === cat ? "bg-brand-dark text-white" : "bg-brand-card hover:bg-brand-light")}>{cat === "All" ? "الكل" : <bdi>{cat}</bdi>}</button>)}</div>}
          </div>
          {loading ? <div className="grid place-items-center py-16"><CinematicLoader size="md" /></div>
            : !modalFilteredProducts.length ? <p className="rounded-3xl bg-brand-card px-6 py-12 text-center text-lg font-bold">مفيش استيكر بالاسم ده</p>
            : <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:gap-3">{modalFilteredProducts.map((product) => { const many = selectedQuantities[product.id] || 0, size = product.stickerSize ?? { widthCm: 5, heightCm: 5 }; return (
              <li key={product.id} className={cn("relative rounded-2xl transition-colors", many ? "bg-brand-light" : "bg-brand-card")}>
                <button type="button" onClick={() => addSticker(product.id)} aria-label={`حط ${product.title} على الشيت`} className="block w-full rounded-2xl p-2 text-right focus-visible:outline-3 focus-visible:outline-brand-primary md:p-3"><img src={getImageUrl(product.images.main, "w200")} alt="" loading="lazy" referrerPolicy="no-referrer" className="aspect-square w-full object-contain transition-transform duration-200 hover:scale-105" /><bdi className="mt-2 block truncate text-sm font-bold md:text-base">{product.title}</bdi><span className="block text-sm font-medium text-brand-dark/80">{size.widthCm} في {size.heightCm} سم</span></button>
                {many > 0 && <><span className="absolute right-2 top-2 grid h-8 min-w-8 place-items-center rounded-full bg-brand-primary px-2 text-base font-black tabular-nums text-white">{many}</span><button type="button" onClick={() => handleQuantityChange(product.id, -1)} aria-label={`شيل واحد من ${product.title}`} className="absolute left-1 top-1 grid h-10 w-10 place-items-center rounded-full bg-white text-brand-dark"><Minus className="h-5 w-5" /></button></>}
              </li>
            ); })}</ul>}
        </div>
      </div>
      <div className={cn("sticky z-40 mt-6 lg:hidden", isBundleMode ? "bottom-4" : "bottom-28", !placedStickers.length && "hidden")}>{mainButton("w-full shadow-xl")}</div>
    </div>
  );
}
