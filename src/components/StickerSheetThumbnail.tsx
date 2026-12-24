import React from "react";
import {
  A5_WIDTH_MM,
  A5_HEIGHT_MM,
  StickerSafeArea,
} from "../constants/sheetBuilder";
import { getImageUrl } from "../lib/utils";

export interface Placement {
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

export interface SheetData {
  templateImageUrl?: string;
  safeArea?: StickerSafeArea;
  placements?: Placement[];
}

export function parseSheetData(customText?: string): SheetData | null {
  if (!customText) return null;
  const trimmed = customText.trim();
  if (!trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (
      parsed &&
      Array.isArray(parsed.placements) &&
      parsed.placements.length > 0
    ) {
      return parsed;
    }
  } catch (e) {
    return null;
  }
  return null;
}

interface StickerSheetThumbnailProps {
  customText?: string;
  fallbackImage?: string;
  alt?: string;
  className?: string;
  imageClassName?: string;
  size?: string; // e.g. "210x297mm"
}

export function StickerSheetThumbnail({
  customText,
  fallbackImage,
  alt = "Product",
  className = "w-full h-full",
  imageClassName = "w-full h-full object-cover",
  size,
}: StickerSheetThumbnailProps) {
  const sheetData = parseSheetData(customText);

  if (
    !sheetData ||
    !sheetData.placements ||
    sheetData.placements.length === 0
  ) {
    if (!fallbackImage) return null;
    return (
      <img
        src={getImageUrl(fallbackImage, "w300")}
        alt={alt}
        className={imageClassName}
        referrerPolicy="no-referrer"
      />
    );
  }

  // Parse size from prop or default to A5
  const sizeMatch = size ? size.match(/(\d+)x(\d+)mm/i) : null;
  const sheetWidthMm = sizeMatch ? parseInt(sizeMatch[1]) : A5_WIDTH_MM;
  const sheetHeightMm = sizeMatch ? parseInt(sizeMatch[2]) : A5_HEIGHT_MM;

  const safeArea = sheetData.safeArea || {
    x: 10,
    y: 10,
    width: 128,
    height: 190,
  };

  const safeAreaLeftPct = (safeArea.x / sheetWidthMm) * 100;
  const safeAreaTopPct = (safeArea.y / sheetHeightMm) * 100;
  const safeAreaWidthPct = (safeArea.width / sheetWidthMm) * 100;
  const safeAreaHeightPct = (safeArea.height / sheetHeightMm) * 100;

  // Without a template image the sheet is plain white paper.
  const bgImg = sheetData.templateImageUrl;

  return (
    <div
      className={`relative ${className} bg-white overflow-hidden`}
      style={{
        backgroundImage: bgImg ? `url(${getImageUrl(bgImg)})` : undefined,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    >
      {/* Safe Area Box */}
      <div
        className="absolute border border-dashed border-emerald-500/20 bg-emerald-500/5 pointer-events-none z-0"
        style={{
          left: `${safeAreaLeftPct}%`,
          top: `${safeAreaTopPct}%`,
          width: `${safeAreaWidthPct}%`,
          height: `${safeAreaHeightPct}%`,
        }}
      />

      {/* Placements */}
      {sheetData.placements.map((p, idx) => {
        const stickerLeftMm = safeArea.x + p.xMm;
        const stickerTopMm = safeArea.y + p.yMm;

        const leftPct = (stickerLeftMm / sheetWidthMm) * 100;
        const topPct = (stickerTopMm / sheetHeightMm) * 100;
        const widthPct = (p.widthMm / sheetWidthMm) * 100;
        const heightPct = (p.heightMm / sheetHeightMm) * 100;

        return (
          <div
            key={p.instanceId || idx}
            className="absolute pointer-events-none z-10 flex items-center justify-center overflow-visible"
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
                      objectFit: "fill",
                    }
                  : {
                      width: "100%",
                      height: "100%",
                      maxWidth: "none",
                      maxHeight: "none",
                      objectFit: "fill",
                    }
              }
              referrerPolicy="no-referrer"
            />
          </div>
        );
      })}
    </div>
  );
}
