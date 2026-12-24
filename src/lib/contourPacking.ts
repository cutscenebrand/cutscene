/**
 * Contour & Alpha-Mask Aware Sticker Packing Engine
 * Performs true irregular shape nesting, contour dilation with exact gap distance,
 * and automatic DPI & dimension extraction from image metadata.
 */

export interface ImageDimensionInfo {
  pixelWidth: number;
  pixelHeight: number;
  detectedDpi: number;
  widthCm: number;
  heightCm: number;
  aspectRatio: number;
  hasAlpha: boolean;
  trimmedBounds?: { x: number; y: number; width: number; height: number };
  trimmedDataUrl?: string;
}

export interface ContourStickerItem {
  id: string;
  productId: string;
  title: string;
  imageUrl: string;
  widthMm: number;
  heightMm: number;
  // Pre-extracted or on-the-fly alpha mask
  alphaMask?: Uint8Array; // 1D boolean array (wGrid x hGrid)
  maskWidth?: number; // in grid cells
  maskHeight?: number; // in grid cells
  resolutionMm?: number; // mm per grid cell
}

export interface ContourPlacedSticker {
  instanceId: string;
  productId: string;
  title: string;
  imageUrl: string;
  widthMm: number;
  heightMm: number;
  xMm: number;
  yMm: number;
  rotationDeg: number; // 0, 90, 180, 270
  rotated?: boolean;
}

export interface ContourPackingResult {
  placed: ContourPlacedSticker[];
  unplaced: { productId: string; title: string; count: number }[];
  fitsCompletely: boolean;
  densityPercentage: number;
  timeMs: number;
}

/**
 * Parses binary buffer of a file to extract DPI from PNG pHYs chunk or JPEG JFIF/EXIF
 */
export function extractDpiFromBuffer(buffer: ArrayBuffer): number | null {
  try {
    const view = new DataView(buffer);
    const len = buffer.byteLength;

    // Check PNG signature: 89 50 4E 47 0D 0A 1A 0A
    if (len >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
      let offset = 8;
      while (offset + 8 <= len) {
        const chunkLen = view.getUint32(offset);
        const chunkType = String.fromCharCode(
          view.getUint8(offset + 4),
          view.getUint8(offset + 5),
          view.getUint8(offset + 6),
          view.getUint8(offset + 7)
        );

        if (chunkType === "pHYs" && chunkLen >= 9) {
          const ppuX = view.getUint32(offset + 8);
          const unit = view.getUint8(offset + 16);
          if (unit === 1 && ppuX > 0) {
            // Unit 1 is pixels per meter (ppm)
            const dpi = Math.round(ppuX * 0.0254);
            if (dpi > 20 && dpi < 2400) return dpi;
          }
        }

        if (chunkType === "IEND") break;
        offset += 12 + chunkLen;
      }
    }

    // Check JPEG signature: FF D8 FF
    if (len >= 4 && view.getUint8(0) === 0xff && view.getUint8(1) === 0xd8) {
      let offset = 2;
      while (offset + 4 <= len) {
        if (view.getUint8(offset) !== 0xff) {
          offset++;
          continue;
        }
        const marker = view.getUint8(offset + 1);
        const segmentLen = view.getUint16(offset + 2);

        // APP0 marker (JFIF)
        if (marker === 0xe0 && segmentLen >= 14) {
          const identifier = String.fromCharCode(
            view.getUint8(offset + 4),
            view.getUint8(offset + 5),
            view.getUint8(offset + 6),
            view.getUint8(offset + 7)
          );
          if (identifier.startsWith("JFIF")) {
            const units = view.getUint8(offset + 11);
            const xDensity = view.getUint16(offset + 12);
            if (units === 1 && xDensity > 0) {
              // units 1 = dots per inch
              return xDensity;
            } else if (units === 2 && xDensity > 0) {
              // units 2 = dots per cm
              return Math.round(xDensity * 2.54);
            }
          }
        }

        if (marker === 0xda) break; // Start of Scan
        offset += 2 + segmentLen;
      }
    }
  } catch (err) {
    console.warn("Could not parse DPI header:", err);
  }
  return null;
}

/**
 * Analyzes an image file or dataUrl:
 * - Detects DPI metadata or defaults to 300 DPI
 * - Computes real-world width and height in centimeters
 * - Trims empty transparent border margins to get exact physical artwork size
 */
export async function analyzeAndTrimImage(
  fileOrDataUrl: File | string,
  fallbackDpi: number = 300
): Promise<ImageDimensionInfo> {
  let dataUrl = "";
  let detectedDpi = fallbackDpi;

  if (fileOrDataUrl instanceof File) {
    const buffer = await fileOrDataUrl.arrayBuffer();
    const metaDpi = extractDpiFromBuffer(buffer);
    if (metaDpi && metaDpi >= 50) {
      detectedDpi = metaDpi;
    }
    dataUrl = await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(fileOrDataUrl);
    });
  } else {
    dataUrl = fileOrDataUrl;
  }

  // Load image onto HTMLImageElement
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = (e) => reject(e);
    image.src = dataUrl;
  });

  const naturalWidth = img.naturalWidth || 100;
  const naturalHeight = img.naturalHeight || 100;

  // Render to canvas to find alpha bounding box (trimming transparent whitespace)
  const canvas = document.createElement("canvas");
  canvas.width = naturalWidth;
  canvas.height = naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  let hasAlpha = false;
  let minX = naturalWidth;
  let minY = naturalHeight;
  let maxX = 0;
  let maxY = 0;

  if (ctx) {
    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, naturalWidth, naturalHeight);
    const data = imgData.data;

    for (let y = 0; y < naturalHeight; y++) {
      for (let x = 0; x < naturalWidth; x++) {
        const idx = (y * naturalWidth + x) * 4;
        const alpha = data[idx + 3];
        if (alpha < 250) hasAlpha = true;
        if (alpha > 15) { // non-transparent threshold
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
  }

  // If no transparent pixels or completely empty
  if (minX > maxX || minY > maxY) {
    minX = 0;
    minY = 0;
    maxX = naturalWidth - 1;
    maxY = naturalHeight - 1;
  }

  // Add 1px padding
  const trimW = Math.min(naturalWidth, maxX - minX + 1);
  const trimH = Math.min(naturalHeight, maxY - minY + 1);

  // Exact physical size in CM calculated from the image's DPI
  // 1 inch = 2.54 cm. widthCm = (pixels / DPI) * 2.54
  const widthCm = Number(((trimW / detectedDpi) * 2.54).toFixed(2));
  const heightCm = Number(((trimH / detectedDpi) * 2.54).toFixed(2));

  // Generate clean trimmed version if significant margin was trimmed
  let trimmedDataUrl = dataUrl;
  const marginPercentage = 1 - (trimW * trimH) / (naturalWidth * naturalHeight);
  if (hasAlpha && marginPercentage > 0.05 && ctx) {
    const trimCanvas = document.createElement("canvas");
    trimCanvas.width = trimW;
    trimCanvas.height = trimH;
    const trimCtx = trimCanvas.getContext("2d");
    if (trimCtx) {
      trimCtx.drawImage(img, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
      trimmedDataUrl = trimCanvas.toDataURL("image/png");
    }
  }

  return {
    pixelWidth: naturalWidth,
    pixelHeight: naturalHeight,
    detectedDpi,
    widthCm: Math.max(1, widthCm),
    heightCm: Math.max(1, heightCm),
    aspectRatio: trimW / trimH,
    hasAlpha,
    trimmedBounds: { x: minX, y: minY, width: trimW, height: trimH },
    trimmedDataUrl,
  };
}

/**
 * Generates an alpha contour occupancy mask for a sticker scaled to grid cells.
 * Also applies morphological dilation equal to gapMm to enforce the cutting safety margin.
 */
export async function generateStickerContourMask(
  imageUrl: string,
  widthMm: number,
  heightMm: number,
  gapMm: number,
  resolutionMm: number = 1 // 1 grid cell = 1mm
): Promise<{
  gridW: number;
  gridH: number;
  mask: Uint8Array; // 1 = solid or dilated gap buffer, 0 = empty transparent
  orientations: Array<{ rotDeg: number; cols: number; rows: number; mask: Uint8Array; rotated: boolean }>;
}> {
  const targetCols = Math.max(2, Math.round(widthMm / resolutionMm));
  const targetRows = Math.max(2, Math.round(heightMm / resolutionMm));

  const canvas = document.createElement("canvas");
  canvas.width = targetCols;
  canvas.height = targetRows;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });

  const rawMask = new Uint8Array(targetCols * targetRows);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
        i.crossOrigin = "anonymous";
      }
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = imageUrl;
    });

    if (ctx) {
      ctx.clearRect(0, 0, targetCols, targetRows);
      ctx.drawImage(img, 0, 0, targetCols, targetRows);
      const imgData = ctx.getImageData(0, 0, targetCols, targetRows);
      const data = imgData.data;

      let solidCount = 0;
      for (let r = 0; r < targetRows; r++) {
        for (let c = 0; c < targetCols; c++) {
          const idx = (r * targetCols + c) * 4;
          const alpha = data[idx + 3];
          if (alpha > 20) {
            rawMask[r * targetCols + c] = 1;
            solidCount++;
          }
        }
      }

      // If the image had no alpha at all or was pure white, fallback to full
      if (solidCount === 0) {
        rawMask.fill(1);
      }
    }
  } catch (err) {
    console.warn("Could not extract image alpha mask, falling back to bounding box:", err);
    rawMask.fill(1);
  }

  // Morphological dilation for gapMm (exact euclidean distance disk)
  const gapCells = Math.round(gapMm / resolutionMm);
  const dilatedMask = new Uint8Array(targetCols * targetRows);

  if (gapCells <= 0) {
    dilatedMask.set(rawMask);
  } else {
    for (let r = 0; r < targetRows; r++) {
      for (let c = 0; c < targetCols; c++) {
        if (rawMask[r * targetCols + c] === 1) {
          const rMin = Math.max(0, r - gapCells);
          const rMax = Math.min(targetRows - 1, r + gapCells);
          const cMin = Math.max(0, c - gapCells);
          const cMax = Math.min(targetCols - 1, c + gapCells);

          for (let dr = rMin; dr <= rMax; dr++) {
            for (let dc = cMin; dc <= cMax; dc++) {
              const distSq = (dr - r) * (dr - r) + (dc - c) * (dc - c);
              if (distSq <= gapCells * gapCells + 0.5) {
                dilatedMask[dr * targetCols + dc] = 1;
              }
            }
          }
        }
      }
    }
  }

  // Generate Rotated versions: 0°, 90°, 180°, 270°
  // 1. 0 deg (standard)
  const ori0 = {
    rotDeg: 0,
    cols: targetCols,
    rows: targetRows,
    mask: dilatedMask,
    rotated: false,
  };

  // 2. 90 deg clockwise (cols <-> rows)
  const rot90Cols = targetRows;
  const rot90Rows = targetCols;
  const mask90 = new Uint8Array(rot90Cols * rot90Rows);
  for (let r = 0; r < targetRows; r++) {
    for (let c = 0; c < targetCols; c++) {
      if (dilatedMask[r * targetCols + c] === 1) {
        const nr = c;
        const nc = targetRows - 1 - r;
        mask90[nr * rot90Cols + nc] = 1;
      }
    }
  }
  const ori90 = {
    rotDeg: 90,
    cols: rot90Cols,
    rows: rot90Rows,
    mask: mask90,
    rotated: true,
  };

  // 3. 180 deg
  const mask180 = new Uint8Array(targetCols * targetRows);
  for (let r = 0; r < targetRows; r++) {
    for (let c = 0; c < targetCols; c++) {
      if (dilatedMask[r * targetCols + c] === 1) {
        const nr = targetRows - 1 - r;
        const nc = targetCols - 1 - c;
        mask180[nr * targetCols + nc] = 1;
      }
    }
  }
  const ori180 = {
    rotDeg: 180,
    cols: targetCols,
    rows: targetRows,
    mask: mask180,
    rotated: false,
  };

  // 4. 270 deg
  const rot270Cols = targetRows;
  const rot270Rows = targetCols;
  const mask270 = new Uint8Array(rot270Cols * rot270Rows);
  for (let r = 0; r < targetRows; r++) {
    for (let c = 0; c < targetCols; c++) {
      if (dilatedMask[r * targetCols + c] === 1) {
        const nr = targetCols - 1 - c;
        const nc = r;
        mask270[nr * rot270Cols + nc] = 1;
      }
    }
  }
  const ori270 = {
    rotDeg: 270,
    cols: rot270Cols,
    rows: rot270Rows,
    mask: mask270,
    rotated: true,
  };

  return {
    gridW: targetCols,
    gridH: targetRows,
    mask: dilatedMask,
    orientations: [ori0, ori90, ori180, ori270],
  };
}

/**
 * High-Density Alpha-Contour Nesting Packer
 * Arranges irregular shaped stickers by analyzing their exact transparent curves and nesting them tightly
 * with the specified millimeter gap.
 */
export async function packStickersWithContourNesting(
  items: ContourStickerItem[],
  safeArea: { x: number; y: number; width: number; height: number },
  gapMm: number = 2,
  allowRotation: boolean = true,
  resolutionMm: number = 1
): Promise<ContourPackingResult> {
  const startTime = performance.now();

  const sheetCols = Math.floor(safeArea.width / resolutionMm);
  const sheetRows = Math.floor(safeArea.height / resolutionMm);

  // 2D Sheet Occupancy Grid: 0 = Empty, 1 = Occupied
  const sheetGrid = new Uint8Array(sheetCols * sheetRows);

  // Extract / cache masks for all distinct items
  const maskCache = new Map<string, Awaited<ReturnType<typeof generateStickerContourMask>>>();

  for (const item of items) {
    const key = `${item.productId}-${item.widthMm}x${item.heightMm}-${gapMm}`;
    if (!maskCache.has(key)) {
      const maskData = await generateStickerContourMask(
        item.imageUrl,
        item.widthMm,
        item.heightMm,
        gapMm,
        resolutionMm
      );
      maskCache.set(key, maskData);
    }
  }

  // Sort items: complex, larger area items first for optimal nested packing
  const sortedItems = [...items].sort((a, b) => {
    const areaA = a.widthMm * a.heightMm;
    const areaB = b.widthMm * b.heightMm;
    return areaB - areaA;
  });

  const placed: ContourPlacedSticker[] = [];
  const unplacedMap = new Map<string, { title: string; count: number }>();

  // Attempt placement of each item
  for (const item of sortedItems) {
    const key = `${item.productId}-${item.widthMm}x${item.heightMm}-${gapMm}`;
    const maskData = maskCache.get(key)!;

    const availableOrientations = allowRotation
      ? maskData.orientations
      : [maskData.orientations[0]];

    let bestScore = Number.MAX_VALUE;
    let bestPos: { col: number; row: number; orientation: (typeof availableOrientations)[0] } | null = null;

    for (const ori of availableOrientations) {
      if (ori.cols > sheetCols || ori.rows > sheetRows) continue;

      const maxR = sheetRows - ori.rows;
      const maxC = sheetCols - ori.cols;

      // Scan positions using gravity heuristic with curved interlocking contact bonus
      for (let r = 0; r <= maxR; r += 1) {
        for (let c = 0; c <= maxC; c += 1) {
          let collides = false;
          let contactEdges = 0;

          for (let mr = 0; mr < ori.rows; mr++) {
            const sheetRowOffset = (r + mr) * sheetCols;
            const maskRowOffset = mr * ori.cols;

            for (let mc = 0; mc < ori.cols; mc++) {
              if (ori.mask[maskRowOffset + mc] === 1) {
                const sheetIdx = sheetRowOffset + (c + mc);
                if (sheetGrid[sheetIdx] === 1) {
                  collides = true;
                  break;
                }

                // Check boundary contact / adjacent filled cell bonus for nesting tightness
                const isLeftEdge = c + mc === 0 || sheetGrid[sheetIdx - 1] === 1;
                const isTopEdge = r + mr === 0 || sheetGrid[sheetIdx - sheetCols] === 1;
                if (isLeftEdge) contactEdges += 1;
                if (isTopEdge) contactEdges += 1;
              }
            }
            if (collides) break;
          }

          if (!collides) {
            // Placement Score: Gravity towards top-left, strong reward for interlocking contours
            const posScore = r * sheetCols + c * 1.2 - contactEdges * 2.5;

            if (posScore < bestScore) {
              bestScore = posScore;
              bestPos = { col: c, row: r, orientation: ori };
            }
          }
        }
      }
    }

    if (bestPos) {
      const { col, row, orientation: ori } = bestPos;

      // Stamp mask into sheetGrid
      for (let mr = 0; mr < ori.rows; mr++) {
        const sheetRowOffset = (row + mr) * sheetCols;
        const maskRowOffset = mr * ori.cols;
        for (let mc = 0; mc < ori.cols; mc++) {
          if (ori.mask[maskRowOffset + mc] === 1) {
            sheetGrid[sheetRowOffset + (col + mc)] = 1;
          }
        }
      }

      const xMm = safeArea.x + col * resolutionMm;
      const yMm = safeArea.y + row * resolutionMm;
      const widthMm = ori.cols * resolutionMm;
      const heightMm = ori.rows * resolutionMm;

      placed.push({
        instanceId: item.id || `placed-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        productId: item.productId,
        title: item.title,
        imageUrl: item.imageUrl,
        widthMm,
        heightMm,
        xMm: Number(xMm.toFixed(1)),
        yMm: Number(yMm.toFixed(1)),
        rotationDeg: ori.rotDeg,
        rotated: ori.rotated,
      });
    } else {
      const existing = unplacedMap.get(item.productId) || { title: item.title, count: 0 };
      existing.count += 1;
      unplacedMap.set(item.productId, existing);
    }
  }

  const unplaced = Array.from(unplacedMap.entries()).map(([productId, val]) => ({
    productId,
    title: val.title,
    count: val.count,
  }));

  const totalSheetArea = safeArea.width * safeArea.height;
  const usedArea = placed.reduce((acc, p) => acc + p.widthMm * p.heightMm, 0);
  const densityPercentage = totalSheetArea > 0 ? Math.min(100, Math.round((usedArea / totalSheetArea) * 100)) : 0;

  const endTime = performance.now();

  return {
    placed,
    unplaced,
    fitsCompletely: unplaced.length === 0,
    densityPercentage,
    timeMs: Math.round(endTime - startTime),
  };
}
