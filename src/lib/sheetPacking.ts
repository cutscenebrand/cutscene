import { SHEET_GAP_MM, StickerSafeArea } from "../constants/sheetBuilder";

export interface SelectedStickerItem {
  id: string; // unique instance id for placed item
  productId: string;
  title: string;
  imageUrl: string;
  widthMm: number;
  heightMm: number;
}

export interface PlacedStickerInstance {
  instanceId: string;
  productId: string;
  title: string;
  imageUrl: string;
  widthMm: number; // placed bounding width
  heightMm: number; // placed bounding height
  xMm: number; // relative to safeArea.x
  yMm: number; // relative to safeArea.y
  rotated?: boolean;
}

export interface PackingResult {
  placed: PlacedStickerInstance[];
  unplaced: { productId: string; title: string; count: number }[];
  fitsCompletely: boolean;
}

interface FreeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

enum HeuristicRule {
  BestShortSideFit = "BSSF",
  BestLongSideFit = "BLSF",
  BestAreaFit = "BAF",
  BottomLeft = "BL",
}

type SortStrategy = "area" | "maxDim" | "shortSide" | "height" | "width" | "perimeter";

/**
 * High-performance 2D Bin-Packer using the Maximal Rectangles (MaxRects) algorithm
 * with 90° rotation and multi-heuristic position finding.
 */
class MaxRectsBinPacker {
  private binWidth: number;
  private binHeight: number;
  private gap: number;
  private allowRotation: boolean;
  private freeRectangles: FreeRect[] = [];

  constructor(binWidth: number, binHeight: number, gap: number = 1.5, allowRotation: boolean = true) {
    this.binWidth = binWidth;
    this.binHeight = binHeight;
    this.gap = gap;
    this.allowRotation = allowRotation;
    this.freeRectangles = [{ x: 0, y: 0, width: binWidth, height: binHeight }];
  }

  public pack(
    items: SelectedStickerItem[],
    heuristic: HeuristicRule
  ): PlacedStickerInstance[] {
    const placed: PlacedStickerInstance[] = [];

    for (const item of items) {
      const best = this.findBestPosition(item.widthMm, item.heightMm, heuristic);

      if (best.rect) {
        this.placeRect(best.rect);
        placed.push({
          instanceId: item.id,
          productId: item.productId,
          title: item.title,
          imageUrl: item.imageUrl,
          widthMm: best.width,
          heightMm: best.height,
          xMm: best.rect.x,
          yMm: best.rect.y,
          rotated: best.rotated,
        });
      }
    }

    return placed;
  }

  private findBestPosition(
    width: number,
    height: number,
    heuristic: HeuristicRule
  ): { rect: FreeRect | null; width: number; height: number; rotated: boolean } {
    let bestRect: FreeRect | null = null;
    let bestWidth = width;
    let bestHeight = height;
    let bestRotated = false;

    let bestPrimaryScore = Infinity;
    let bestSecondaryScore = Infinity;

    for (const free of this.freeRectangles) {
      // Strongly prefer top-most (y close to 0) and left-most (x close to 0) positions
      const topLeftPenalty = free.y * 0.001 + free.x * 0.0001;

      // 1. Try Normal Orientation
      if (width <= free.width && height <= free.height) {
        const scores = this.calculateScore(free, width, height, heuristic);
        const primary = scores.primary + topLeftPenalty;

        if (
          primary < bestPrimaryScore ||
          (Math.abs(primary - bestPrimaryScore) < 0.000001 && scores.secondary < bestSecondaryScore)
        ) {
          bestPrimaryScore = primary;
          bestSecondaryScore = scores.secondary;
          bestRect = { x: free.x, y: free.y, width, height };
          bestWidth = width;
          bestHeight = height;
          bestRotated = false;
        }
      }

      // 2. Try Rotated Orientation (90 deg)
      if (this.allowRotation && height <= free.width && width <= free.height) {
        const scores = this.calculateScore(free, height, width, heuristic);
        // Minor penalty to prefer non-rotated orientation if fit quality is equal
        const primaryRotated = scores.primary + topLeftPenalty + 0.005;

        if (
          primaryRotated < bestPrimaryScore ||
          (Math.abs(primaryRotated - bestPrimaryScore) < 0.000001 && scores.secondary < bestSecondaryScore)
        ) {
          bestPrimaryScore = primaryRotated;
          bestSecondaryScore = scores.secondary;
          bestRect = { x: free.x, y: free.y, width: height, height: width };
          bestWidth = height;
          bestHeight = width;
          bestRotated = true;
        }
      }
    }

    return { rect: bestRect, width: bestWidth, height: bestHeight, rotated: bestRotated };
  }

  private calculateScore(
    free: FreeRect,
    width: number,
    height: number,
    heuristic: HeuristicRule
  ): { primary: number; secondary: number } {
    const leftoverW = free.width - width;
    const leftoverH = free.height - height;

    const shortSideFit = Math.min(leftoverW, leftoverH);
    const longSideFit = Math.max(leftoverW, leftoverH);

    switch (heuristic) {
      case HeuristicRule.BestShortSideFit:
        return { primary: shortSideFit, secondary: longSideFit };
      case HeuristicRule.BestLongSideFit:
        return { primary: longSideFit, secondary: shortSideFit };
      case HeuristicRule.BestAreaFit:
        return { primary: free.width * free.height - width * height, secondary: shortSideFit };
      case HeuristicRule.BottomLeft:
        return { primary: free.y + height, secondary: free.x };
      default:
        return { primary: shortSideFit, secondary: longSideFit };
    }
  }

  private placeRect(placed: FreeRect) {
    let numRectanglesToProcess = this.freeRectangles.length;

    // Add gap padding to occupied area
    const occX = placed.x;
    const occY = placed.y;
    const occW = placed.width + this.gap;
    const occH = placed.height + this.gap;

    for (let i = 0; i < numRectanglesToProcess; i++) {
      if (this.splitFreeNode(this.freeRectangles[i], occX, occY, occW, occH)) {
        this.freeRectangles.splice(i, 1);
        --i;
        --numRectanglesToProcess;
      }
    }

    this.pruneFreeList();
  }

  private splitFreeNode(free: FreeRect, occX: number, occY: number, occW: number, occH: number): boolean {
    if (
      occX >= free.x + free.width ||
      occX + occW <= free.x ||
      occY >= free.y + free.height ||
      occY + occH <= free.y
    ) {
      return false;
    }

    // Top split
    if (occY > free.y && occY < free.y + free.height) {
      const newNode = { x: free.x, y: free.y, width: free.width, height: occY - free.y };
      this.freeRectangles.push(newNode);
    }

    // Bottom split
    if (occY + occH < free.y + free.height) {
      const newNode = {
        x: free.x,
        y: occY + occH,
        width: free.width,
        height: free.y + free.height - (occY + occH),
      };
      this.freeRectangles.push(newNode);
    }

    // Left split
    if (occX > free.x && occX < free.x + free.width) {
      const newNode = { x: free.x, y: free.y, width: occX - free.x, height: free.height };
      this.freeRectangles.push(newNode);
    }

    // Right split
    if (occX + occW < free.x + free.width) {
      const newNode = {
        x: occX + occW,
        y: free.y,
        width: free.x + free.width - (occX + occW),
        height: free.height,
      };
      this.freeRectangles.push(newNode);
    }

    return true;
  }

  private pruneFreeList() {
    for (let i = 0; i < this.freeRectangles.length; i++) {
      for (let j = i + 1; j < this.freeRectangles.length; j++) {
        if (this.isContainedIn(this.freeRectangles[i], this.freeRectangles[j])) {
          this.freeRectangles.splice(i, 1);
          --i;
          break;
        }
        if (this.isContainedIn(this.freeRectangles[j], this.freeRectangles[i])) {
          this.freeRectangles.splice(j, 1);
          --j;
        }
      }
    }
  }

  private isContainedIn(a: FreeRect, b: FreeRect): boolean {
    return (
      a.x >= b.x &&
      a.y >= b.y &&
      a.x + a.width <= b.x + b.width &&
      a.y + a.height <= b.y + b.height
    );
  }
}

function sortItems(items: SelectedStickerItem[], strategy: SortStrategy): SelectedStickerItem[] {
  const arr = [...items];
  switch (strategy) {
    case "area":
      return arr.sort((a, b) => b.widthMm * b.heightMm - a.widthMm * a.heightMm);
    case "maxDim":
      return arr.sort((a, b) => Math.max(b.widthMm, b.heightMm) - Math.max(a.widthMm, a.heightMm));
    case "shortSide":
      return arr.sort((a, b) => Math.min(b.widthMm, b.heightMm) - Math.min(a.widthMm, a.heightMm));
    case "height":
      return arr.sort((a, b) => b.heightMm - a.heightMm);
    case "width":
      return arr.sort((a, b) => b.widthMm - a.widthMm);
    case "perimeter":
      return arr.sort((a, b) => b.widthMm + b.heightMm - (a.widthMm + a.heightMm));
    default:
      return arr;
  }
}

function evaluatePackingResult(
  placed: PlacedStickerInstance[],
  totalCount: number,
  gap: number,
  safeArea: StickerSafeArea
): number {
  const placedCount = placed.length;
  const unplacedCount = totalCount - placedCount;

  let maxX = 0;
  let maxY = 0;
  let totalY = 0;
  let rotatedCount = 0;

  placed.forEach((p) => {
    if (p.xMm + p.widthMm > maxX) maxX = p.xMm + p.widthMm;
    if (p.yMm + p.heightMm > maxY) maxY = p.yMm + p.heightMm;
    totalY += p.yMm;
    if (p.rotated) rotatedCount += 1;
  });

  const boundingArea = maxX * maxY;

  return (
    placedCount * 10_000_000 -
    unplacedCount * 1_000_000 +
    gap * 10_000 -
    boundingArea * 0.1 -
    totalY * 0.1 -
    rotatedCount * 0.01
  );
}

/**
 * Multi-Pass Tournament Bin-Packing Engine for direct SelectedStickerItem instances.
 */
export function packCustomStickersIntoSheet(
  instances: SelectedStickerItem[],
  safeArea: StickerSafeArea,
  defaultGapMm: number = SHEET_GAP_MM,
  allowRotation: boolean = true
): PackingResult {
  if (instances.length === 0) {
    return { placed: [], unplaced: [], fitsCompletely: true };
  }

  const gapsToTry = [defaultGapMm, 1.5, 1.0, 0.5];
  const sortStrategies: SortStrategy[] = ["maxDim", "area", "shortSide", "height", "width", "perimeter"];
  const heuristics: HeuristicRule[] = [
    HeuristicRule.BestShortSideFit,
    HeuristicRule.BestLongSideFit,
    HeuristicRule.BestAreaFit,
    HeuristicRule.BottomLeft,
  ];

  let bestPlaced: PlacedStickerInstance[] = [];
  let bestScore = -Infinity;

  for (const gap of gapsToTry) {
    for (const sortStrat of sortStrategies) {
      for (const heuristic of heuristics) {
        const sorted = sortItems(instances, sortStrat);

        if (allowRotation) {
          const packerRotated = new MaxRectsBinPacker(safeArea.width, safeArea.height, gap, true);
          const placedRotated = packerRotated.pack(sorted, heuristic);

          const scoreRotated = evaluatePackingResult(placedRotated, instances.length, gap, safeArea);
          if (scoreRotated > bestScore) {
            bestScore = scoreRotated;
            bestPlaced = placedRotated;
          }
        }

        const packerNoRot = new MaxRectsBinPacker(safeArea.width, safeArea.height, gap, false);
        const placedNoRot = packerNoRot.pack(sorted, heuristic);

        const scoreNoRot = evaluatePackingResult(placedNoRot, instances.length, gap, safeArea);
        if (scoreNoRot > bestScore) {
          bestScore = scoreNoRot;
          bestPlaced = placedNoRot;
        }

        if (bestPlaced.length === instances.length && gap === defaultGapMm) {
          break;
        }
      }
      if (bestPlaced.length === instances.length && gap === defaultGapMm) break;
    }
    if (bestPlaced.length === instances.length) break;
  }

  const placedIds = new Set(bestPlaced.map((p) => p.instanceId));
  const unplacedMap: Map<string, { title: string; count: number }> = new Map();

  instances.forEach((inst) => {
    if (!placedIds.has(inst.id)) {
      const existing = unplacedMap.get(inst.productId) || { title: inst.title, count: 0 };
      existing.count += 1;
      unplacedMap.set(inst.productId, existing);
    }
  });

  const unplaced = Array.from(unplacedMap.entries()).map(([productId, val]) => ({
    productId,
    title: val.title,
    count: val.count,
  }));

  return {
    placed: bestPlaced,
    unplaced,
    fitsCompletely: unplaced.length === 0,
  };
}

/**
 * Multi-Pass Tournament Bin-Packing Engine to arrange stickers inside safeArea optimally.
 */
export function packStickersIntoSheet(
  rawItems: { product: any; quantity: number }[],
  safeArea: StickerSafeArea,
  defaultGapMm: number = SHEET_GAP_MM
): PackingResult {
  const instances: SelectedStickerItem[] = [];

  rawItems.forEach((item) => {
    const wCm = item.product.stickerSize?.widthCm || 5;
    const hCm = item.product.stickerSize?.heightCm || 5;
    const widthMm = wCm * 10;
    const heightMm = hCm * 10;

    for (let i = 0; i < item.quantity; i++) {
      instances.push({
        id: `${item.product.id}-${i}-${Math.random().toString(36).substr(2, 5)}`,
        productId: item.product.id,
        title: item.product.title,
        imageUrl: item.product.images?.main || "",
        widthMm,
        heightMm,
      });
    }
  });

  return packCustomStickersIntoSheet(instances, safeArea, defaultGapMm, true);
}
