import React from "react";
import {
  A5_WIDTH_MM,
  A5_HEIGHT_MM,
  StickerSafeArea,
} from "../constants/sheetBuilder";
import { getImageUrl } from "../lib/utils";
import toast from "react-hot-toast";
import { Loader2, Download } from "lucide-react";

interface Placement {
  instanceId?: string;
  productId?: string;
  title?: string;
  imageUrl: string;
  widthMm: number;
  heightMm: number;
  xMm: number;
  yMm: number;
  rotated?: boolean;
}

interface SheetPreviewData {
  templateImageUrl?: string;
  safeArea?: StickerSafeArea;
  placements: Placement[];
}

interface SheetPreviewProps {
  data?: SheetPreviewData | null;
  customText?: string;
  className?: string;
  size?: string;
  showDownloadButton?: boolean;
}

export function SheetPreview({
  data: rawData,
  customText,
  className = "",
  size,
  showDownloadButton = false,
}: SheetPreviewProps) {
  let data: SheetPreviewData | null = rawData || null;
  const [isDownloading, setIsDownloading] = React.useState(false);

  if (!data && customText) {
    try {
      data = JSON.parse(customText);
    } catch (e) {
      data = null;
    }
  }

  if (!data || !data.placements || !Array.isArray(data.placements)) {
    return null;
  }

  const sizeMatch = size ? size.match(/(\d+)x(\d+)mm/i) : null;
  const sheetWidthMm = sizeMatch ? parseInt(sizeMatch[1]) : A5_WIDTH_MM;
  const sheetHeightMm = sizeMatch ? parseInt(sizeMatch[2]) : A5_HEIGHT_MM;
  
  // Calculate display size maintaining aspect ratio
  // Base width is 180px
  const displayWidth = 180;
  const displayHeight = (displayWidth * sheetHeightMm) / sheetWidthMm;

  const safeArea = data.safeArea || { x: 10, y: 10, width: 128, height: 190 };
  const safeAreaLeftPct = (safeArea.x / sheetWidthMm) * 100;
  const safeAreaTopPct = (safeArea.y / sheetHeightMm) * 100;
  const safeAreaWidthPct = (safeArea.width / sheetWidthMm) * 100;
  const safeAreaHeightPct = (safeArea.height / sheetHeightMm) * 100;

  const handleDownload = async (e: React.MouseEvent, includeTemplate: boolean) => {
    e.stopPropagation();
    setIsDownloading(true);
    const toastId = toast.loading(
      includeTemplate
        ? "جاري توليد الشيت بجودة فائقة للطباعة..."
        : "جاري توليد طبقة الاستيكرات فقط (شفاف)..."
    );

    try {
      const scale = 20; // 20px per mm (Ultra High-Res, e.g. A4 A5 looks flawless)
      const canvas = document.createElement("canvas");
      canvas.width = sheetWidthMm * scale;
      canvas.height = sheetHeightMm * scale;
      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Could not create canvas 2D context");
      }

      // Helper to load image
      const loadImage = (src: string): Promise<HTMLImageElement> => {
        return new Promise((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          img.src = src;
          img.onload = () => resolve(img);
          img.onerror = (err) => reject(err);
        });
      };

      // Helper to get proxied image with maximum resolution
      const getProxiedUrl = (url: string): string => {
        const fullUrl = getImageUrl(url, "s0"); // requesting original size!
        if (fullUrl.startsWith("http") && !fullUrl.includes(window.location.host)) {
          return `/api/proxy-image?url=${encodeURIComponent(fullUrl)}`;
        }
        return fullUrl;
      };

      // 1. Draw Background (only if includeTemplate is true)
      if (includeTemplate) {
        if (data?.templateImageUrl) {
          try {
            const bgImg = await loadImage(getProxiedUrl(data.templateImageUrl));
            ctx.drawImage(bgImg, 0, 0, canvas.width, canvas.height);
          } catch (bgErr) {
            console.warn("Failed to load background image, using solid white instead", bgErr);
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
          }
        } else {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      } else {
        // If template is excluded, clear background to ensure transparency
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      // 2. Draw placements
      for (const p of data.placements) {
        const stickerLeftMm = safeArea.x + p.xMm;
        const stickerTopMm = safeArea.y + p.yMm;

        const xPx = stickerLeftMm * scale;
        const yPx = stickerTopMm * scale;
        const wPx = p.widthMm * scale;
        const hPx = p.heightMm * scale;

        try {
          const stickerImg = await loadImage(getProxiedUrl(p.imageUrl));
          const imgAspect = (stickerImg.naturalWidth || stickerImg.width || 1) / (stickerImg.naturalHeight || stickerImg.height || 1);

          if (p.rotated) {
            // Rotated 90deg clockwise: bounding box on canvas is wPx x hPx.
            // When drawn rotated 90deg, stickerImg width maps to vertical axis (hPx) and height maps to horizontal axis (wPx).
            // Ideal rotated target ratio = hPx / wPx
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

            // Draw aspect-preserved image centered at origin
            ctx.drawImage(stickerImg, -drawW / 2, -drawH / 2, drawW, drawH);
            ctx.restore();
          } else {
            // Non-rotated: bounding box is wPx x hPx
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
          console.error(`Error rendering sticker ${p.title || "Sticker"}:`, stickerErr);
          // Red cross fallback
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2 * scale;
          ctx.strokeRect(xPx, yPx, wPx, hPx);
        }
      }

      // 3. Download Trigger
      canvas.toBlob((blob) => {
        if (blob) {
          const downloadUrl = URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = downloadUrl;
          const fileNameSuffix = includeTemplate ? "print-sheet" : "stickers-only-transparent";
          link.download = `cutscene-${fileNameSuffix}-${size || "custom"}-${Date.now()}.png`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
          URL.revokeObjectURL(downloadUrl);
          toast.success(
            includeTemplate
              ? "تم تنزيل الشيت بجودة فائقة بنجاح! 🎉"
              : "تم تنزيل الاستيكرات فقط (شفاف) بجودة فائقة بنجاح! 🎉",
            { id: toastId }
          );
        } else {
          throw new Error("Failed to create blob");
        }
      }, "image/png");

    } catch (err) {
      console.error("Failed to generate sheet image download:", err);
      toast.error("حدث خطأ أثناء محاولة توليد الشيت وتنزيله", { id: toastId });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className={`space-y-2 ${className}`}>
      <div className="text-xs font-black uppercase tracking-wider text-brand-primary flex items-center gap-1.5">
        <span>✂️</span> معاينة شيت الاستيكرات المخصص ({size ? size.toUpperCase() : "A5"})
      </div>
      <div
        className="relative bg-white rounded-xl border border-gray-200 shadow-md overflow-hidden"
        style={{
          width: `${displayWidth}px`,
          height: `${displayHeight}px`,
          backgroundImage: data.templateImageUrl
            ? `url(${getImageUrl(data.templateImageUrl)})`
            : undefined,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      >
        {/* Safe Area Box */}
        <div
          className="absolute border border-dashed border-emerald-500/40 bg-emerald-500/5 pointer-events-none"
          style={{
            left: `${safeAreaLeftPct}%`,
            top: `${safeAreaTopPct}%`,
            width: `${safeAreaWidthPct}%`,
            height: `${safeAreaHeightPct}%`,
          }}
        ></div>

        {/* Placements */}
        {data.placements.map((p, idx) => {
          const stickerLeftMm = safeArea.x + p.xMm;
          const stickerTopMm = safeArea.y + p.yMm;

          const leftPct = (stickerLeftMm / sheetWidthMm) * 100;
          const topPct = (stickerTopMm / sheetHeightMm) * 100;
          const widthPct = (p.widthMm / sheetWidthMm) * 100;
          const heightPct = (p.heightMm / sheetHeightMm) * 100;

          return (
            <div
              key={p.instanceId || idx}
              className="absolute pointer-events-none flex items-center justify-center overflow-visible"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
              }}
            >
              <img
                src={getImageUrl(p.imageUrl, "w200")}
                alt={p.title || "Sticker"}
                className="pointer-events-none shrink-0"
                style={
                  p.rotated
                    ? {
                        width: `${(p.heightMm / p.widthMm) * 100}%`,
                        height: `${(p.widthMm / p.heightMm) * 100}%`,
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
            </div>
          );
        })}
      </div>
      {showDownloadButton && (
        <div className="flex flex-col gap-2 w-full max-w-[180px]">
          <button
            type="button"
            onClick={(e) => handleDownload(e, true)}
            disabled={isDownloading}
            className="w-full py-2 px-3 rounded-xl bg-brand-primary text-[10px] sm:text-xs font-black text-white hover:bg-brand-light flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50 border border-brand-primary/20 shrink-0"
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Download className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isDownloading ? "جاري التوليد..." : "تحميل للطباعة بجودة فائقة 🖨️"}</span>
          </button>

          <button
            type="button"
            onClick={(e) => handleDownload(e, false)}
            disabled={isDownloading}
            className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-[10px] sm:text-xs font-black text-white flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 disabled:opacity-50 border border-emerald-700/20 shrink-0"
          >
            {isDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <Download className="h-3.5 w-3.5 shrink-0" />
            )}
            <span>{isDownloading ? "جاري التوليد..." : "تحميل الاستيكرات فقط (شفاف) ✨"}</span>
          </button>
        </div>
      )}
    </div>
  );
}
