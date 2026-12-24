/** Part of a picture, each value from 0 to 1. */
export interface Crop { x: number; y: number; w: number; h: number }

const W = 180;
/** The print in the photos with the pale wall. */
const PALE: Crop = { x: 0.22, y: 0.116, w: 0.552, h: 0.79 };

/**
 * Poster photos show a black frame on a dark wall under a lamp. Finds the print inside the frame.
 * Returns null when the photo is something else, and then the whole photo is used.
 */
export function findPrint(image: CanvasImageSource & { width: number; height: number }): Crop | null {
  const H = Math.round((W * image.height) / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, 0, 0, W, H);
  const px = g.getImageData(0, 0, W, H).data;
  const light = (x: number, y: number) => { const i = (y * W + x) * 4; return Math.max(px[i], px[i + 1], px[i + 2]); };
  const mean = (x0: number, x1: number, y0: number, y1: number) => {
    let sum = 0, n = 0;
    for (let y = Math.max(0, y0 | 0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(W, x1); x++) { sum += light(x, y); n++; }
    return sum / Math.max(1, n);
  };
  const column = (x: number) => mean(x, x + 1, H * 0.38, H * 0.58), row = (y: number) => mean(W * 0.34, W * 0.66, y, y + 1);

  // The other photo the shop uses: the frame stands on the floor against a pale wall, always in the same place.
  if (Math.abs(image.width / image.height - 1) < 0.02 && mean(W * 0.86, W * 0.96, H * 0.2, H * 0.8) > 110 && mean(W * 0.03, W * 0.07, H * 0.12, H * 0.4) > 90) {
    let side = Math.round(W * 0.9), over = Math.round(H * 0.03);
    while (side > W * 0.7 && column(side) > 70) side--;
    while (over < H * 0.2 && row(over) > row(1) * 0.62) over++;
    const right = side / W, top = over / H;
    if (Math.abs(right - 0.797) < 0.03 && Math.abs(top - 0.1) < 0.03) return PALE;
  }

  // Walk in from the wall on both sides until it turns much darker: the outside of the frame.
  const edge = (from: number, step: number, limit: number, value: (i: number) => number) => {
    for (let i = from; i !== limit; i += step) {
      const wall = (value(i - step * 5) + value(i - step * 4) + value(i - step * 3)) / 3, here = (value(i + step) + value(i + step * 2)) / 2;
      if (wall > 12 && here < wall * 0.58) return i;
    }
    return -1;
  };
  const left = edge(Math.round(W * 0.1), 1, Math.round(W * 0.42), column), right = edge(Math.round(W * 0.9), -1, Math.round(W * 0.58), column);
  const top = edge(Math.round(H * 0.1), 1, Math.round(H * 0.45), row);
  if (left < 0 || right < 0 || top < 0) return null;
  const width = right - left;
  if (width < W * 0.3 || Math.abs((left + right) / 2 - W / 2) > W * 0.06) return null;

  // The frame's sides are black all the way down; under it the wall's shadow is a little lighter.
  const side = Math.max(1, Math.round(width * 0.03));
  const band = (y: number) => (mean(left + 1, left + 1 + side, y, y + 1) + mean(right - side, right, y, y + 1)) / 2;
  const outside = (y: number) => (mean(left - 8, left - 3, y, y + 1) + mean(right + 4, right + 9, y, y + 1)) / 2;
  let bottom = -1;
  for (let y = Math.round(top + width * 1.1); y < Math.min(H - 4, top + width * 1.75); y++) {
    if (band(y + 2) > outside(y + 2) * 0.62 && band(y + 3) > outside(y + 3) * 0.62) { bottom = y; break; }
  }
  if (bottom < 0) bottom = Math.round(top + width * 1.4);

  const inset = width * 0.075;
  const x = left + inset, y = top + inset * 1.25, w = width - inset * 2;
  let h = bottom - top - inset * 2.2;
  // Even, dark rows at the foot are still the frame and its shadow, not the print.
  const even = (at: number) => {
    let sum = 0, square = 0, n = 0;
    for (let i = Math.round(x + w * 0.08); i < x + w * 0.92; i++) { const v = light(i, Math.round(at)); sum += v; square += v * v; n++; }
    return sum / n < 60 && Math.sqrt(Math.max(0, square / n - (sum / n) ** 2)) < 7;
  };
  const least = h * 0.76;
  while (h > least && (even(y + h) || even(y + h - 1))) h--;
  if (h / w < 1.1 || h / w > 1.75) return null;
  return trim(image, { x: x / W, y: y / H, w: w / W, h: h / H });
}

/** Cuts off what is left of the photo's own frame and mat: strips along a side that change only slowly from end to end. */
function trim(image: CanvasImageSource & { width: number; height: number }, crop: Crop): Crop {
  // A little of the surroundings comes along, so a print that was cut too tightly gets its edge back.
  const more = 0.035, box = { x: crop.x - crop.w * more, y: crop.y - crop.h * more, w: crop.w * (1 + more * 2), h: crop.h * (1 + more * 2) };
  const N = 240, M = Math.round((N * box.h * image.height) / (box.w * image.width)), canvas = document.createElement("canvas");
  canvas.width = N; canvas.height = M;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, box.x * image.width, box.y * image.height, box.w * image.width, box.h * image.height, 0, 0, N, M);
  const px = g.getImageData(0, 0, N, M).data;
  const step = (a: number, b: number) => Math.abs(px[a * 4] - px[b * 4]) + Math.abs(px[a * 4 + 1] - px[b * 4 + 1]) + Math.abs(px[a * 4 + 2] - px[b * 4 + 2]);
  /** Share of a line that is smooth along its own length. */
  const calm = (length: number, at: (i: number) => number) => { let n = 0, all = 0; for (let i = Math.round(length * 0.08); i < length * 0.92 - 3; i += 2) { all++; if (step(at(i), at(i + 3)) < 17) n++; } return n / all; };
  /** How different two neighbouring lines are, all along: the border between mat and print. */
  const jump = (length: number, at: (i: number) => number, next: (i: number) => number) => { const v: number[] = []; for (let i = Math.round(length * 0.08); i < length * 0.92; i += 2) v.push(step(at(i), next(i))); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.35)]; };
  const side = (length: number, depth: number, at: (d: number, i: number) => number) => {
    const reach = Math.round(depth * 0.13);
    let cut = 0;
    for (let d = 0; d < reach; d++) if (calm(length, (i) => at(d, i)) > 0.9 && jump(length, (i) => at(d, i), (i) => at(d + 2, i)) > 11) cut = d + 2;
    return cut;
  };
  const usual = (depth: number) => Math.round(depth * (more / (1 + more * 2)));
  const l = side(M, N, (d, i) => i * N + d) || usual(N), r = side(M, N, (d, i) => i * N + N - 1 - d) || usual(N), t = side(N, M, (d, i) => d * N + i) || usual(M), found = side(N, M, (d, i) => (M - 1 - d) * N + i), b = found || usual(M);
  const cut = { x: box.x + (l / N) * box.w, y: box.y + (t / M) * box.h, w: box.w * (1 - (l + r) / N), h: box.h * (1 - (t + b) / M) };
  return foot(image, cut, found > 0);
}

/** The glass catches the light in one thin line where the print ends. A dark print is as dark as its frame, so this line is what tells them apart. */
function foot(image: CanvasImageSource & { width: number; height: number }, crop: Crop, bordered: boolean): Crop {
  const from = crop.y + crop.h * 0.84, high = Math.min(0.99 - from, crop.h * 0.44), N = 300, M = Math.round(high * image.height), canvas = document.createElement("canvas");
  if (M < 20) return crop;
  canvas.width = N; canvas.height = M;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(image, (crop.x + crop.w * 0.06) * image.width, from * image.height, crop.w * 0.88 * image.width, high * image.height, 0, 0, N, M);
  const px = g.getImageData(0, 0, N, M).data, light = (x: number, y: number) => { const i = (y * N + x) * 4; return px[i] + px[i + 1] + px[i + 2]; };
  let best = 0, at = -1;
  for (let y = 5; y < M - 6; y++) {
    let n = 0;
    for (let x = 0; x < N; x++) { const here = light(x, y); if (here > light(x, y - 5) + 18 && here > light(x, y + 5) + 18) n++; }
    if (n > best) { best = n; at = y; }
  }
  const end = from + (at - 2) / image.height;
  if (best < N * 0.8 || end < crop.y + crop.h * 0.98) return crop;
  // Below a border there may be an empty mat, which stays out, or more of the print, with words or shapes on it.
  if (bordered) {
    let marks = 0, all = 0;
    for (let y = Math.round((crop.y + crop.h - from) * image.height) + 5; y < at - 6; y += 2) for (let x = 0; x < N - 2; x++) { all++; if (Math.abs(light(x, y) - light(x + 2, y)) > 60) marks++; }
    if (marks < all * 0.01) return crop;
  }
  return { ...crop, h: end - crop.y };
}
