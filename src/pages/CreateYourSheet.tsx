import React, { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Layers, Plus, Minus, Wand2, ShoppingBag, Trash2, RotateCcw, AlertTriangle, Sparkles, Search, Filter, Grid, Check, X, Download } from "lucide-react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../lib/api";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { useAuth } from "../context/AuthContext";
import { DEFAULT_SHEET_TEMPLATES, StickerSheetTemplate } from "../constants/sheetBuilder";
import { packStickersIntoSheet, PlacedStickerInstance } from "../lib/sheetPacking";
import { getImageUrl } from "../lib/utils";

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
  const navigate = useNavigate();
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
  const [unplacedInfo, setUnplacedInfo] = useState<{ title: string; count: number }[]>([]);
  const [selectedStickerInstanceId, setSelectedStickerInstanceId] = useState<string | null>(null);

  // Mobile Workspace Navigation state ("stickers" | "preview")
  const [mobileTab, setMobileTab] = useState<"stickers" | "preview">("stickers");

  // Track window size for high-fidelity responsive scaling
  const [viewportWidth, setViewportWidth] = useState<number>(typeof window !== "undefined" ? window.innerWidth : 365);
  useEffect(() => {
    const handleResize = () => setViewportWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Store Stickers Modal state
  const [isStoreModalOpen, setIsStoreModalOpen] = useState(false);
  const [modalSearch, setModalSearch] = useState("");
  const [modalCategory, setModalCategory] = useState<string>("All");

  useEffect(() => {
    if (isStoreModalOpen) {
      document.body.classList.add("hide-bottom-nav");
    } else {
      document.body.classList.remove("hide-bottom-nav");
    }
    return () => {
      document.body.classList.remove("hide-bottom-nav");
    };
  }, [isStoreModalOpen]);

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
      toast.error("فشل في تحميل الاستيكرات المتاحة");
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

  // Run Bin-Packing Auto Arrange
  const handleAutoArrange = () => {
    const selectedItems = Object.entries(selectedQuantities)
      .map(([pId, qty]) => {
        const prod = allProducts.find((p) => p.id === pId) || stickerProducts.find((p) => p.id === pId);
        return { product: prod, quantity: qty };
      })
      .filter((item) => item.product);

    if (selectedItems.length === 0) {
      toast.error("اختر استيكرات الأول عشان ترتبها جوة الشيت!");
      return;
    }

    const result = packStickersIntoSheet(selectedItems, activeTemplate.safeArea);
    setPlacedStickers(result.placed);
    setUnplacedInfo(result.unplaced);

    if (!result.fitsCompletely) {
      toast.error("الاستيكرات كتيرة على القالب المحدد! بعض الاستيكرات لم تتسع.");
    } else {
      toast.success("تم ترتيب الاستيكرات تلقائياً بنجاح! 🎉");
    }
    setMobileTab("preview");
  };

  // Generate an automated random packing of stickers to fill the sheet perfectly
  const handleRandomFill = () => {
    if (stickerProducts.length === 0) {
      toast.error("لا توجد استيكرات متوفرة للاختيار العشوائي!");
      return;
    }

    // Filter out stickers deleted/excluded by the user
    const availableProducts = stickerProducts.filter((p) => !excludedProductIds.includes(p.id));
    const candidateProducts = availableProducts.length > 0 ? availableProducts : stickerProducts;

    const toastId = toast.loading("جاري ابتكار شيت استيكرات عشوائي مميز...", { id: "random-pack" });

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
      toast.error("حدث خطأ في توليد الشيت العشوائي، يرجى المحاولة مرة أخرى.");
      return;
    }

    setSelectedQuantities(bestQuantities);
    setPlacedStickers(bestPlacedStickers);
    setUnplacedInfo([]);

    toast.dismiss(toastId);
    toast.success(`تم ابتكار شيت عشوائي أسطوري بـ ${bestPlacedStickers.length} استيكر متناسق! 🥳🎉`);
    setMobileTab("preview");
  };

  // Automatically fill the sheet with ONLY the user's selected/basket stickers, distributing them evenly
  const handleAutoFill = () => {
    // Find product IDs from selectedQuantities where qty > 0
    const chosenProductIds = Object.keys(selectedQuantities).filter(id => selectedQuantities[id] > 0);

    if (chosenProductIds.length === 0) {
      toast.error("اختر استيكر واحد على الأقل أولاً (اضغط على +) لتعبئة الورقة تلقائياً بتشكيلتك!");
      return;
    }

    const toastId = toast.loading("جاري تعبئة الورقة تلقائياً وتوزيع استيكراتك المختارة بالتساوي...", { id: "auto-fill" });

    // Look up the actual products for these IDs
    const chosenProducts = chosenProductIds.map(id => {
      return allProducts.find(p => p.id === id) || stickerProducts.find(p => p.id === id);
    }).filter((p): p is StickerProduct => !!p);

    if (chosenProducts.length === 0) {
      toast.dismiss(toastId);
      toast.error("حدث خطأ، لم نتمكن من العثور على الاستيكرات التي قمت باختيارها.");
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
      toast.error("لم نتمكن من ملء الشيت تلقائياً. يرجى محاولة اختيار استيكرات بأحجام أصغر.");
      return;
    }

    // Determine if any of the user's originally selected items couldn't fit
    const bestPlacedCountMap: Record<string, number> = {};
    bestPlacedStickers.forEach(p => {
      bestPlacedCountMap[p.productId] = (bestPlacedCountMap[p.productId] || 0) + 1;
    });

    const finalUnplaced: { productId: string; title: string; count: number }[] = [];
    chosenProducts.forEach(p => {
      const originalQty = selectedQuantities[p.id] || 0;
      const placedQty = bestPlacedCountMap[p.id] || 0;
      if (placedQty < originalQty) {
        finalUnplaced.push({
          productId: p.id,
          title: p.title,
          count: originalQty - placedQty
        });
      }
    });

    // Set final states
    setSelectedQuantities(bestQuantities);
    setPlacedStickers(bestPlacedStickers);
    setUnplacedInfo(finalUnplaced);

    toast.dismiss(toastId);
    toast.success(`تم ملء الشيت وتوزيع استيكراتك تلقائياً بـ ${bestPlacedStickers.length} استيكر! 🎉`);
    setMobileTab("preview");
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

    const toastId = toast.loading("جاري توليد الشيت بجودة فائقة للطباعة، يرجى الانتظار...");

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
          
          toast.success("تم توليد وتحميل الشيت بنجاح! 🎉", { id: toastId });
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

    const toastId = toast.loading("جاري استخراج وتوليد صور الاستيكرات فقط (PNG شفاف)...", { id: "download-stickers-only" });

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
          
          toast.success("تم تنزيل صور الاستيكرات (PNG شفاف) بنجاح! 🎉", { id: toastId });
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
      toast.error("الشيت فاضي! رتب الاستيكرات الأول عشان تضيف الشيت للسلّة.");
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
      })),
    });

    if (isBundleMode && onConfirmForBundle) {
      onConfirmForBundle({
        title: `شيت استيكرات مخصص (${activeTemplate.name})`,
        customTextData,
        imageUrl: activeTemplate.imageUrl || placedStickers[0]?.imageUrl || "https://via.placeholder.com/300?text=Custom+Sheet",
        placementCount: placedStickers.length,
        templateName: activeTemplate.name
      });
      toast.success("تم اعتماد شيت الاستيكرات المخصص للبندل بنجاح! 🎨");
      return;
    }

    addToCart({
      productId,
      title: `شيت استيكرات مخصص (${activeTemplate.name})`,
      price,
      size: `${activeTemplate.widthMm}x${activeTemplate.heightMm}mm`,
      quantity: 1,
      image: activeTemplate.imageUrl || placedStickers[0]?.imageUrl || "https://via.placeholder.com/300?text=Custom+Sheet",
      customText: customTextData,
    });
    toast.success("تم إضافـة شيت الاستيكرات المخصص لسلّـة المشتريات! 🛒");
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

  // Compute Canvas Aspect Ratio Style dynamically based on screen width
  const isMobileViewport = viewportWidth < 1024;
  const canvasHeightPx = isMobileViewport ? Math.min(360, viewportWidth - 60) : 460;
  const canvasWidthPx = Math.round((templateWMm / templateHMm) * canvasHeightPx);

  return (
    <div className="min-h-screen bg-gray-50 py-4 px-3 sm:py-8 sm:px-6 lg:px-8 font-sans">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        {/* Banner Header */}
        <div className="rounded-2xl sm:rounded-3xl bg-brand-dark p-4 sm:p-8 text-white relative overflow-hidden shadow-xl border border-gray-800">
          <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-brand-primary/20 rounded-full blur-3xl pointer-events-none"></div>
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4 sm:gap-6">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-brand-primary/20 text-brand-primary border border-brand-primary/30 text-[10px] sm:text-xs font-bold mb-2 sm:mb-3">
                <Sparkles className="h-3.5 w-3.5" />
                Sticker Sheet Builder ✂️
              </div>
              <h1 className="font-brand text-xl sm:text-3xl sm:text-4xl font-black uppercase tracking-tight text-white italic">
                اعمل شيت الاستيكرات بتاعك بنفسك
              </h1>
              <p className="text-gray-400 text-xs sm:text-sm mt-1 sm:mt-2 max-w-xl leading-relaxed">
                اختر القالب اللي يناسبك، ثم ضيف استيكراتك المفضلـة من المتجر ورتبهم تلقائياً أو بإيدك!
              </p>
            </div>

            <div className="flex flex-row md:flex-col items-center md:items-end justify-between md:justify-center bg-white/5 p-3 sm:p-4 rounded-xl sm:rounded-2xl border border-white/10 backdrop-blur-sm min-w-full md:min-w-[200px]">
              <span className="text-[10px] sm:text-xs text-gray-400 uppercase tracking-widest font-bold">سعر القالب المختار</span>
              <span className="text-xl sm:text-3xl font-black text-brand-primary font-mono">
                {(activeTemplate.pricePerSheet || 100).toLocaleString("ar-EG")} ج.م
              </span>
            </div>
          </div>
        </div>

        {/* Template Switcher Bar */}
        <div className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm space-y-3 sm:space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs sm:text-sm font-black uppercase tracking-wider text-brand-dark flex items-center gap-1.5 sm:gap-2">
              <Layers className="h-4 sm:h-5 w-4 sm:w-5 text-brand-primary" />
              اختر قالب شيت الاستيكرات (Select Template)
            </h2>
            <span className="text-[10px] sm:text-xs text-gray-400 font-mono">
              قوالب مخصصة: {availableTemplates.length}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
            {availableTemplates.map((tpl) => {
              const isSelected = tpl.id === selectedTemplateId;
              return (
                <div
                  key={tpl.id}
                  onClick={() => {
                    setSelectedTemplateId(tpl.id);
                    setPlacedStickers([]);
                  }}
                  className={`p-3 sm:p-4 rounded-xl sm:rounded-2xl border transition-all cursor-pointer flex flex-col justify-between space-y-1 sm:space-y-2 ${
                    isSelected
                      ? "border-brand-primary bg-brand-primary/5 ring-2 ring-brand-primary/20 shadow-md"
                      : "border-gray-200 hover:border-gray-300 bg-gray-50/50"
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="font-bold text-xs sm:text-sm text-brand-dark truncate">{tpl.name}</span>
                    <span className="text-[9px] sm:text-xs font-black font-mono text-emerald-600 bg-emerald-50 px-1.5 sm:px-2 py-0.5 rounded-full w-fit">
                      {tpl.pricePerSheet} ج.م
                    </span>
                  </div>

                  <p className="text-[10px] sm:text-xs text-gray-500 font-mono">
                    {tpl.widthMm} × {tpl.heightMm} mm
                  </p>

                  {tpl.description && (
                    <p className="text-[10px] sm:text-[11px] text-gray-400 line-clamp-1">{tpl.description}</p>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Mobile Tab Switcher (Segmented Control) */}
        <div className="block lg:hidden bg-gray-100 p-1.5 rounded-2xl border border-gray-200/60 shadow-inner flex relative">
          <button
            type="button"
            onClick={() => setMobileTab("stickers")}
            className={`flex-1 py-3 text-xs font-black rounded-xl transition-all duration-300 flex items-center justify-center gap-2 relative z-10 ${
              mobileTab === "stickers"
                ? "text-brand-primary bg-white shadow-sm border border-gray-200/40"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Grid className="h-4 w-4" />
            ١. اختيار الاستيكرات ({totalSelectedCount})
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("preview")}
            className={`flex-1 py-3 text-xs font-black rounded-xl transition-all duration-300 flex items-center justify-center gap-2 relative z-10 ${
              mobileTab === "preview"
                ? "text-brand-primary bg-white shadow-sm border border-gray-200/40"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Sparkles className="h-4 w-4" />
            ٢. المعاينة والترتيب ({placedStickers.length})
          </button>
        </div>

        {/* Main Grid: Left Selector, Right Live Editor Stage */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Step 1: Sticker Selector */}
          <div className={`lg:col-span-6 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm space-y-5 sm:space-y-6 ${mobileTab === "stickers" ? "block" : "hidden lg:block"}`}>
            <div className="flex items-center justify-between border-b border-gray-100 pb-4">
              <div>
                <h2 className="text-lg font-black uppercase tracking-wider text-brand-dark flex items-center gap-2">
                  <Grid className="h-5 w-5 text-brand-primary" />
                  ١. اختار الاستيكرات
                </h2>
                <p className="text-xs text-brand-dark/60 mt-0.5">
                  تصفح استيكرات المتجر أو حدد العدد للشيت
                </p>
              </div>

              <span className="text-xs font-bold bg-brand-primary/10 text-brand-primary px-3 py-1.5 rounded-full">
                إجمالي الاستيكرات: {totalSelectedCount}
              </span>
            </div>

            {/* Prominent Store Stickers Modal Launcher Button */}
            <button
              type="button"
              onClick={() => setIsStoreModalOpen(true)}
              className="w-full py-3 sm:py-4 px-4 sm:px-6 rounded-2xl bg-gradient-to-r from-brand-dark to-gray-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 sm:gap-3 shadow-lg hover:brightness-110 transition-all border border-gray-700"
            >
              <Plus className="h-4 sm:h-5 w-4 sm:w-5 text-brand-primary shrink-0" />
              <span>تصفح وإضافة استيكرات من المتجر 🛒</span>
            </button>

            {/* Selected Stickers Tray */}
            {loading ? (
              <div className="py-20 text-center text-gray-400 font-bold">جاري تحميل الاستيكرات...</div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-600 uppercase">قائمة الاستيكرات المختارة</span>
                  {totalSelectedCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedQuantities({});
                        setPlacedStickers([]);
                        toast.success("تم تفريغ قائمة الاستيكرات المختارة");
                      }}
                      className="text-[11px] font-bold text-red-500 hover:underline flex items-center gap-1"
                    >
                      <Trash2 className="h-3 w-3" />
                      إزالة الكل
                    </button>
                  )}
                </div>

                {chosenStickers.length === 0 ? (
                  <div className="py-8 text-center border-2 border-dashed border-gray-200 rounded-3xl bg-gray-50 flex flex-col items-center justify-center p-6 space-y-2">
                    <ShoppingBag className="h-10 w-10 text-gray-300 stroke-[1.5]" />
                    <p className="text-xs font-bold text-gray-600">لم تختر أي استيكرات بعد</p>
                    <p className="text-[10px] text-gray-400 text-center max-w-[240px]">
                      اضغط على زرار تصفح الاستيكرات بالأعلى لتبدأ في تصميم شيت الاستيكرات الخاص بك!
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Compact List Row Layout for Mobile Screens (Avoids scroll and cutoffs, fits perfectly!) */}
                    <div className="space-y-2 max-h-[340px] overflow-y-auto p-1 custom-scrollbar block md:hidden">
                      {chosenStickers.map((product) => {
                        const qty = selectedQuantities[product.id] || 0;
                        const wCm = product.stickerSize?.widthCm || 5;
                        const hCm = product.stickerSize?.heightCm || 5;

                        return (
                          <div
                            key={product.id}
                            className="rounded-xl border border-brand-primary/20 bg-brand-primary/[0.02] p-2.5 flex items-center justify-between gap-3 relative"
                          >
                            {/* Thumbnail */}
                            <div className="h-12 w-12 rounded-lg bg-gray-50 border border-gray-100 overflow-hidden relative shrink-0">
                              <img
                                src={getImageUrl(product.images.main, "w100")}
                                alt={product.title}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute bottom-0 right-0 bg-black/85 text-white text-[8px] font-mono px-1 py-0.5 rounded font-black leading-none">
                                {wCm}x{hCm}
                              </span>
                            </div>

                            {/* Info */}
                            <div className="flex-1 min-w-0 text-left">
                              <h3 className="text-xs font-black text-brand-dark truncate">{product.title}</h3>
                              <p className="text-[10px] text-gray-400 font-mono">الكمية بالشيت: {qty}</p>
                            </div>

                            {/* Controls */}
                            <div className="flex items-center gap-2">
                              <div className="flex items-center bg-gray-100 rounded-xl p-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(product.id, -1)}
                                  className="h-6 w-6 rounded-lg bg-white shadow-sm flex items-center justify-center text-brand-dark active:scale-95"
                                >
                                  <Minus className="h-2.5 w-2.5" />
                                </button>
                                <span className="text-xs font-black px-2.5 font-mono text-brand-dark leading-none">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(product.id, 1)}
                                  className="h-6 w-6 rounded-lg bg-brand-primary text-white shadow-sm flex items-center justify-center active:scale-95"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                </button>
                              </div>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => {
                                  setExcludedProductIds((prev) => (prev.includes(product.id) ? prev : [...prev, product.id]));
                                  setSelectedQuantities((prev) => {
                                    const updated = { ...prev };
                                    delete updated[product.id];
                                    return updated;
                                  });
                                  setPlacedStickers((prevPlaced) => prevPlaced.filter((s) => s.productId !== product.id));
                                  toast.success(`تم حذف ${product.title} من الشيت`);
                                }}
                                className="p-1.5 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 transition-colors"
                                title="حذف بالكامل"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Classic Grid Card Layout for Desktop/Tablet Screens */}
                    <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto p-1 custom-scrollbar">
                      {chosenStickers.map((product) => {
                        const qty = selectedQuantities[product.id] || 0;
                        const wCm = product.stickerSize?.widthCm || 5;
                        const hCm = product.stickerSize?.heightCm || 5;

                        return (
                          <div
                            key={product.id}
                            className="rounded-2xl border p-3 flex flex-col justify-between transition-all duration-200 border-brand-primary bg-brand-primary/5 shadow-md relative group"
                          >
                            {/* Complete Delete Button */}
                            <button
                              type="button"
                              onClick={() => {
                                setExcludedProductIds((prev) => (prev.includes(product.id) ? prev : [...prev, product.id]));
                                setSelectedQuantities((prev) => {
                                  const updated = { ...prev };
                                  delete updated[product.id];
                                  return updated;
                                });
                                // Also remove all placed instances from sheet
                                setPlacedStickers((prevPlaced) => prevPlaced.filter((s) => s.productId !== product.id));
                                toast.success(`تم حذف ${product.title} من الشيت`);
                              }}
                              className="absolute top-2 left-2 z-10 h-7 w-7 rounded-full bg-white/95 text-red-500 hover:bg-red-50 hover:text-red-700 shadow-sm border border-gray-100 flex items-center justify-center transition-colors"
                              title="حذف الاستيكر بالكامل"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>

                            <div className="aspect-square relative rounded-xl overflow-hidden bg-gray-100 mb-2 border border-gray-100">
                              <img
                                src={getImageUrl(product.images.main, "w200")}
                                alt={product.title}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute bottom-1 right-1 bg-black/80 text-white text-[9px] font-mono px-1.5 py-0.5 rounded font-bold">
                                {wCm}x{hCm} cm
                              </span>
                            </div>

                            <div className="space-y-1">
                              <h3 className="text-xs font-bold text-brand-dark line-clamp-1">{product.title}</h3>

                              {/* Quantity Controls */}
                              <div className="flex items-center justify-between bg-gray-100 rounded-xl p-1">
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(product.id, -1)}
                                  className="h-7 w-7 rounded-lg bg-white shadow-sm flex items-center justify-center text-brand-dark hover:bg-gray-200"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <span className="text-xs font-black font-mono text-brand-dark">{qty}</span>
                                <button
                                  type="button"
                                  onClick={() => handleQuantityChange(product.id, 1)}
                                  className="h-7 w-7 rounded-lg bg-brand-primary text-white shadow-sm flex items-center justify-center hover:bg-brand-light"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Auto Arrange Action Button & Random Select */}
            <div className="pt-4 border-t border-gray-100 flex flex-col gap-3">
              <button
                type="button"
                onClick={handleAutoArrange}
                disabled={totalSelectedCount === 0}
                className="w-full rounded-2xl bg-brand-primary py-4 text-sm font-black uppercase tracking-wider text-white hover:bg-brand-light transition-all flex items-center justify-center gap-2 shadow-lg shadow-brand-primary/20 disabled:opacity-50"
              >
                <Wand2 className="h-5 w-5" />
                رتب الاستيكرات تلقائياً على الورقة (Auto-Arrange)
              </button>

              <button
                type="button"
                onClick={handleAutoFill}
                disabled={totalSelectedCount === 0}
                className="w-full rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 py-4 text-sm font-black uppercase tracking-wider text-white hover:brightness-110 transition-all flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 disabled:opacity-50"
              >
                <Grid className="h-5 w-5 text-cyan-100" />
                الملء التلقائي بالاستيكرات المحددة (Auto-Fill)
              </button>

              <button
                type="button"
                onClick={handleRandomFill}
                className="w-full rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 py-4 text-sm font-black uppercase tracking-wider text-white hover:brightness-110 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-500/20"
              >
                <Sparkles className="h-5 w-5 animate-pulse text-yellow-300" />
                شيت استيكرات عشوائي بالكامل! (Lucky Random Sheet)
              </button>

              {excludedProductIds.length > 0 && (
                <div className="flex items-center justify-between text-[11px] font-bold text-amber-800 bg-amber-50 px-3 py-2 rounded-xl border border-amber-200">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    <span className="truncate">تم استبعاد {excludedProductIds.length} استيكر تم مسحها سابقاً</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setExcludedProductIds([]);
                      toast.success("تم إتاحة جميع الاستيكرات المحذوفة للاختيار العشوائي مجدداً!");
                    }}
                    className="text-brand-primary underline hover:text-brand-dark shrink-0 ml-2 font-black cursor-pointer"
                  >
                    إعادة الإتاحة 🔄
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Step 2: Interactive Editor Stage */}
          <div className={`lg:col-span-6 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-gray-100 shadow-sm space-y-5 sm:space-y-6 flex flex-col items-center ${mobileTab === "preview" ? "block" : "hidden lg:block"}`}>
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-100 pb-4 gap-3">
              <div>
                <h2 className="text-lg font-black uppercase tracking-wider text-brand-dark flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-brand-primary" />
                  ٢. معاينة وترتيب الشيت ({activeTemplate.name})
                </h2>
                <p className="text-xs text-brand-dark/60 mt-0.5">
                  اضغط على زرار "رتب الاستيكرات تلقائياً" لتوزيعها داخل الحدود الخضراء
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 self-end sm:self-auto">
                {isAdmin && placedStickers.length > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={handleDownloadSheetImage}
                      className="text-xs font-black text-brand-primary hover:text-brand-light flex items-center gap-1.5 bg-brand-primary/10 hover:bg-brand-primary/15 px-3 py-2 rounded-2xl transition-all shadow-sm border border-brand-primary/20"
                      title="تحميل الشيت عالي الجودة بالخلفية للطباعة"
                    >
                      <Download className="h-4 w-4" />
                      تحميل الشيت بالكامل
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadStickersOnlyImage}
                      className="text-xs font-black text-emerald-700 hover:text-emerald-800 flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 px-3 py-2 rounded-2xl transition-all shadow-sm border border-emerald-200"
                      title="تحميل صور الاستيكرات فقط بدون خلفية (PNG شفاف)"
                    >
                      <Download className="h-4 w-4 text-emerald-600" />
                      تحميل الاستيكرات فقط (PNG)
                    </button>
                  </>
                )}

                {placedStickers.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setPlacedStickers([])}
                    className="text-xs font-bold text-red-600 hover:underline flex items-center gap-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    مسح الورقة
                  </button>
                )}
              </div>
            </div>

            {/* Overflow warnings */}
            {unplacedInfo.length > 0 && (
              <div className="w-full p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                <p className="font-bold flex items-center gap-1">
                  <AlertTriangle className="h-4 w-4 text-amber-600" />
                  استيكرات لم تتسع في الورقة الحالية:
                </p>
                <ul className="list-disc list-inside text-[11px]">
                  {unplacedInfo.map((u, i) => (
                    <li key={i}>
                      {u.title}: باقي {u.count} قطعة
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Dynamic Template Canvas Container */}
            <div
              className="relative bg-white rounded-2xl border-2 border-gray-200 shadow-2xl overflow-hidden touch-pan-y transition-all"
              onClick={() => setSelectedStickerInstanceId(null)}
              style={{
                width: `${canvasWidthPx}px`,
                height: `${canvasHeightPx}px`,
                backgroundImage: activeTemplate.imageUrl ? `url(${getImageUrl(activeTemplate.imageUrl)})` : undefined,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            >
              {!activeTemplate.imageUrl && (
                <div className="absolute inset-0 bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center pointer-events-none">
                  <span className="text-[10px] text-gray-400 font-mono">
                    {activeTemplate.name} Container ({templateWMm}x{templateHMm} mm)
                  </span>
                </div>
              )}

              {/* Safe Area Rectangle */}
              <div
                className="absolute border border-dashed border-emerald-500/60 bg-emerald-500/5 rounded-lg pointer-events-none"
                style={{
                  left: `${safeAreaLeftPct}%`,
                  top: `${safeAreaTopPct}%`,
                  width: `${safeAreaWidthPct}%`,
                  height: `${safeAreaHeightPct}%`,
                }}
              ></div>

              {/* Placed Stickers on Canvas */}
              {placedStickers.map((sticker) => {
                const stickerLeftMm = activeTemplate.safeArea.x + sticker.xMm;
                const stickerTopMm = activeTemplate.safeArea.y + sticker.yMm;

                const leftPct = (stickerLeftMm / templateWMm) * 100;
                const topPct = (stickerTopMm / templateHMm) * 100;
                const widthPct = (sticker.widthMm / templateWMm) * 100;
                const heightPct = (sticker.heightMm / templateHMm) * 100;

                const isSelected = selectedStickerInstanceId === sticker.instanceId;

                return (
                  <div
                    key={sticker.instanceId}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedStickerInstanceId(sticker.instanceId);
                    }}
                    className={`absolute group transition-all flex items-center justify-center overflow-visible cursor-pointer z-10 ${
                      isSelected
                        ? "ring-2 ring-brand-primary bg-brand-primary/10 shadow-lg"
                        : "hover:ring-1 hover:ring-brand-primary"
                    }`}
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: `${widthPct}%`,
                      height: `${heightPct}%`,
                    }}
                  >
                    <img
                      src={getImageUrl(sticker.imageUrl, "w200")}
                      alt={sticker.title}
                      className="pointer-events-none transition-transform duration-300 shrink-0"
                      style={
                        sticker.rotated
                          ? {
                              width: `${(sticker.heightMm / sticker.widthMm) * 100}%`,
                              height: `${(sticker.widthMm / sticker.heightMm) * 100}%`,
                              maxWidth: "none",
                              maxHeight: "none",
                              transform: "rotate(90deg)",
                              objectFit: "contain",
                            }
                          : {
                              width: "100%",
                              height: "100%",
                              maxWidth: "none",
                              maxHeight: "none",
                              objectFit: "contain",
                            }
                      }
                      referrerPolicy="no-referrer"
                    />

                    {/* Delete button (only visible when the sticker is clicked/selected) */}
                    {isSelected && (
                      <button
                        type="button"
                        onClick={(e) => handleRemovePlacedItem(sticker.instanceId, e)}
                        className="absolute -top-3.5 -right-3.5 h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-red-600 text-white flex items-center justify-center transition-all shadow-lg z-20 active:scale-95"
                        title="حذف الاستيكر"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Quick Actions for Sheet Layout (Now highly accessible right beneath the Canvas) */}
            <div className="w-full grid grid-cols-3 gap-2 pt-2">
              <button
                type="button"
                onClick={handleAutoArrange}
                disabled={totalSelectedCount === 0}
                className="py-3 px-1.5 rounded-xl bg-brand-primary text-white text-[11px] font-black flex flex-col items-center justify-center gap-1.5 shadow-md shadow-brand-primary/10 disabled:opacity-50 transition-all hover:bg-brand-light active:scale-95"
              >
                <Wand2 className="h-4 w-4" />
                رتب تلقائياً
              </button>

              <button
                type="button"
                onClick={handleAutoFill}
                disabled={totalSelectedCount === 0}
                className="py-3 px-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-[11px] font-black flex flex-col items-center justify-center gap-1.5 shadow-md shadow-cyan-500/10 disabled:opacity-50 transition-all hover:brightness-110 active:scale-95"
              >
                <Grid className="h-4 w-4 text-cyan-100" />
                تعبئة الورقة
              </button>

              <button
                type="button"
                onClick={handleRandomFill}
                className="py-3 px-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white text-[11px] font-black flex flex-col items-center justify-center gap-1.5 shadow-md shadow-indigo-500/10 transition-all hover:brightness-110 active:scale-95"
              >
                <Sparkles className="h-4 w-4 text-yellow-300 animate-pulse" />
                شيت عشوائي
              </button>
            </div>

            {/* Final Add to Cart Button */}
            <div className="w-full pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleAddToCart}
                disabled={placedStickers.length === 0}
                className="w-full rounded-2xl bg-brand-primary py-4 text-base font-black uppercase tracking-wider text-white hover:bg-brand-light transition-all flex items-center justify-center gap-2 shadow-xl shadow-brand-primary/25 disabled:opacity-50"
              >
                {isBundleMode ? (
                  <>
                    <Check className="h-5 w-5" />
                    اعتماد شيت الاستيكرات للبندل ✔
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-5 w-5" />
                    أضف الشيت لسلّة المشتريات ({(activeTemplate.pricePerSheet || 100).toLocaleString("ar-EG")} ج.م)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Store Stickers Browser Modal */}
      {isStoreModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl my-2 sm:my-8 max-h-[90vh] sm:max-h-[85vh] md:max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-3 shrink-0 gap-3">
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-black text-brand-dark flex items-center gap-1.5 sm:gap-2">
                  <Grid className="h-5 w-5 sm:h-6 sm:w-6 text-brand-primary shrink-0" />
                  <span className="truncate">اختر استيكرات من المتجر لشيتك</span>
                </h2>
                <p className="text-[10px] sm:text-xs text-gray-500 mt-0.5 sm:mt-1 truncate">
                  تصفح جميع التصاميم المتوفرة على الموقع وضيفهم للشيت مباشرةً
                </p>
              </div>

              <button
                onClick={() => setIsStoreModalOpen(false)}
                className="p-1.5 sm:p-2 rounded-full hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-all shrink-0"
              >
                <X className="h-5 w-5 sm:h-6 sm:w-6" />
              </button>
            </div>

            {/* Filters Bar */}
            <div className="py-3 border-b border-gray-50 space-y-2.5 sm:space-y-3 shrink-0">
              <div className="relative">
                <Search className="absolute right-3.5 top-3 sm:top-3.5 h-4 w-4 text-gray-400" />
                <input
                  type="text"
                  value={modalSearch}
                  onChange={(e) => setModalSearch(e.target.value)}
                  placeholder="ابحث باسم الاستيكر، الفيلم، أو الأنيمي..."
                  className="w-full pl-4 pr-10 py-2.5 sm:py-3 rounded-xl sm:rounded-2xl border border-gray-200 bg-gray-50 text-xs sm:text-sm text-brand-dark focus:border-brand-primary focus:outline-none"
                />
              </div>

              {allCategories.length > 0 && (
                <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  <button
                    onClick={() => setModalCategory("All")}
                    className={`px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap transition-all ${
                      modalCategory === "All"
                        ? "bg-brand-primary text-white shadow-md shadow-brand-primary/20"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    الكل ({stickerProducts.filter(p => p.id !== "custom-sticker-sheet").length})
                  </button>
                  {allCategories.map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setModalCategory(cat)}
                      className={`px-3 py-1.5 rounded-full text-[10px] sm:text-xs font-bold whitespace-nowrap transition-all ${
                        modalCategory === cat
                          ? "bg-brand-primary text-white shadow-md shadow-brand-primary/20"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Products Grid */}
            <div className="flex-1 overflow-y-auto min-h-0 py-3 p-1 custom-scrollbar">
              {modalFilteredProducts.length === 0 ? (
                <div className="py-20 text-center text-gray-400 font-bold text-xs sm:text-sm">لا توجد استيكرات تطابق بحثك</div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                  {modalFilteredProducts.map((product) => {
                    const qty = selectedQuantities[product.id] || 0;
                    const wCm = product.stickerSize?.widthCm || 5;
                    const hCm = product.stickerSize?.heightCm || 5;

                    return (
                      <div
                        key={product.id}
                        className={`rounded-xl sm:rounded-2xl border p-2 sm:p-3 flex flex-col justify-between transition-all ${
                          qty > 0 ? "border-brand-primary bg-brand-primary/5 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300"
                        }`}
                      >
                        <div className="aspect-square relative rounded-lg sm:rounded-xl overflow-hidden bg-gray-100 mb-2 border border-gray-100">
                          <img
                            src={getImageUrl(product.images.main, "w200")}
                            alt={product.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <span className="absolute bottom-1 right-1 bg-black/80 text-[8px] sm:text-[9px] font-mono px-1 sm:px-1.5 py-0.5 rounded font-bold text-white">
                            {wCm}x{hCm} cm
                          </span>
                        </div>

                        <div className="space-y-1.5 sm:space-y-2">
                          <h3 className="text-[10px] sm:text-xs font-bold text-brand-dark line-clamp-1">{product.title}</h3>

                          {/* Quantity Controls */}
                          <div className="flex items-center justify-between bg-gray-100 rounded-lg sm:rounded-xl p-0.5 sm:p-1">
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(product.id, -1)}
                              className="h-6 w-6 sm:h-7 sm:w-7 rounded-md sm:rounded-lg bg-white shadow-sm flex items-center justify-center text-brand-dark hover:bg-gray-200 active:scale-95 transition-transform"
                            >
                              <Minus className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                            </button>
                            <span className="text-[10px] sm:text-xs font-black font-mono text-brand-dark">{qty}</span>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(product.id, 1)}
                              className="h-6 w-6 sm:h-7 sm:w-7 rounded-md sm:rounded-lg bg-brand-primary text-white shadow-sm flex items-center justify-center hover:bg-brand-light active:scale-95 transition-transform"
                            >
                              <Plus className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Modal Bottom Footer */}
            <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
              <span className="text-xs sm:text-sm font-bold text-gray-600 text-center sm:text-left">
                إجمالي الاستيكرات المحددة للشيت: <span className="text-brand-primary font-mono text-sm sm:text-base font-black">{totalSelectedCount}</span>
              </span>

              <button
                type="button"
                onClick={() => setIsStoreModalOpen(false)}
                className="w-full sm:w-auto py-3 px-6 sm:px-8 rounded-xl sm:rounded-2xl bg-brand-primary font-black text-xs sm:text-sm text-white hover:bg-brand-light shadow-lg shadow-brand-primary/20 flex items-center justify-center gap-1.5 sm:gap-2 transition-all active:scale-95"
              >
                <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                تم الاختيار (الانتقال للترتيب)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

