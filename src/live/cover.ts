import { sketch } from "./sketch";

type Picture = CanvasImageSource & { width: number; height: number };
export interface Box { x: number; y: number; w: number; h: number }

/** Height of a notebook's cover for each unit of its width. */
const TALL = 1.416;
/** How far the notebook's soft shadow reaches past its left and lower side, for a photo one unit wide. */
const SHADE = { left: 0.029, below: 0.029 };
const known = new WeakMap<object, Box | null>();

/**
 * The shop photographs its notebooks lying on a plain wall. This finds the printed cover in such a photo:
 * coming from outside, the first line that changes along all of its length is the notebook (or its shadow).
 * Null when the picture is the bare design.
 */
export function findCover(image: Picture): Box | null {
  if (known.has(image)) return known.get(image)!;
  const N = 500, H = Math.round((N * image.height) / image.width);
  const px = sketch(N, H, (g) => g.drawImage(image, 0, 0, N, H)).getContext("2d")!.getImageData(0, 0, N, H).data;
  const far = (x: number, y: number, u: number, v: number) => { const a = (Math.round(y) * N + x) * 4, b = (Math.round(v) * N + u) * 4; return Math.abs(px[a] - px[b]) + Math.abs(px[a + 1] - px[b + 1]) + Math.abs(px[a + 2] - px[b + 2]); };
  const keep = (box: Box | null) => { known.set(image, box); return box; };
  const steps = Array.from({ length: 70 }, (_, i) => (i + 0.5) / 70);
  const upright = (x: number) => steps.filter((t) => { const y = H * (0.2 + t * 0.64); return far(x - 2, y, x + 1, y) > 14; }).length > 63;
  const level = (y: number) => steps.filter((t) => { const x = Math.round(N * (0.27 + t * 0.46)); return far(x, y - 2, x, y + 1) > 14; }).length > 63;

  let left = 8, right = N - 8, low = H - 6;
  while (left < N * 0.4 && !upright(left)) left++;
  while (right > N * 0.6 && !upright(right)) right--;
  while (low > H * 0.7 && !level(low)) low--;
  if (left < 14 || right > N - 14 || left >= N * 0.4 || right <= N * 0.6 || low <= H * 0.7) return keep(null);
  const x = left + SHADE.left * N, w = right - 4 - x, h = w * TALL, y = low - SHADE.below * N - h, k = image.width / N;
  return keep(y < 0 ? null : { x: x * k, y: y * k, w: w * k, h: h * k });
}

/** Paints the design of a notebook, and only the design, over the given area. */
export function drawCover(g: CanvasRenderingContext2D, image: Picture, W: number, H: number) {
  const box = findCover(image);
  if (!box) { const k = Math.max(W / image.width, H / image.height), w = image.width * k, h = image.height * k; g.drawImage(image, (W - w) / 2, (H - h) / 2, w, h); return; }
  // The photo already has a wire over the top of the cover. That strip gets the soft colours of what lies right under it, for the new wire.
  const strip = 0.052, s = H * strip;
  g.drawImage(image, box.x, box.y + box.h * strip, box.w, box.h * (1 - strip), 0, s, W, H - s);
  const soft = sketch(14, 1, (c) => { c.imageSmoothingQuality = "high"; c.drawImage(image, box.x, box.y + box.h * strip, box.w, box.h * 0.03, 0, 0, 14, 1); });
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high"; g.drawImage(soft, 0.5, 0, 13, 1, 0, 0, W, s + 1); g.restore();
}
