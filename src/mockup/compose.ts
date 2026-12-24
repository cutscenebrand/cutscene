import type { Side } from "./files";

export type Cloth = "black" | "white";
/** `size` 1 fills the usual place for a print; `x` and `y` move it, as parts of the garment. */
export interface Place { size: number; x: number; y: number }
export const PLACE: Place = { size: 1, x: 0, y: 0 };

interface Blank { src: string; width: number; print: { y: number; w: number; h: number; x?: number } }
/** The owner's own garments without a print, and where his prints sit on them. Parts of the picture, `y` is the top of the print. */
const BLANKS: Record<"tshirt" | "hoodie", Record<Cloth, Record<Side, Blank>>> = {
  tshirt: {
    black: { a: { src: "/mockups/tee-black.webp", width: 1500, print: { y: 0.16, w: 0.38, h: 0.68 } }, b: { src: "/mockups/tee-black.webp", width: 1500, print: { y: 0.16, w: 0.38, h: 0.68 } } },
    white: { a: { src: "/mockups/tee-white.webp", width: 1500, print: { y: 0.16, w: 0.38, h: 0.68 } }, b: { src: "/mockups/tee-white.webp", width: 1500, print: { y: 0.16, w: 0.38, h: 0.68 } } },
  },
  hoodie: {
    black: { a: { src: "/mockups/hoodie-black-front.webp", width: 1000, print: { y: 0.43, w: 0.36, h: 0.18 } }, b: { src: "/mockups/hoodie-black-back.webp", width: 1000, print: { y: 0.35, w: 0.52, h: 0.44 } } },
    white: { a: { src: "/mockups/hoodie-white-front.webp", width: 1100, print: { y: 0.43, w: 0.32, h: 0.18 } }, b: { src: "/mockups/hoodie-white-back.webp", width: 1100, print: { y: 0.36, w: 0.42, h: 0.44 } } },
  },
};

const canvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const pen = (c: HTMLCanvasElement, read = false) => { const g = c.getContext("2d", { willReadFrequently: read })!; g.imageSmoothingQuality = "high"; return g; };

/** The picture at a workable size, upright. */
export async function readPicture(file: File, most = 1800): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => { throw new Error(`"${file.name}" مش صورة بتتفتح`); });
  const k = Math.min(1, most / Math.max(image.width, image.height)), c = canvas(image.width * k, image.height * k);
  pen(c).drawImage(image, 0, 0, c.width, c.height);
  image.close();
  return c;
}

/** Takes away the plain colour around a design, coming in from the edges, and the empty room around what is left. */
export function cutOut(source: HTMLCanvasElement): HTMLCanvasElement {
  const { width: W, height: H } = source, c = canvas(W, H), g = pen(c, true);
  g.drawImage(source, 0, 0);
  const picture = g.getImageData(0, 0, W, H), D = picture.data;
  const rim: number[] = [];
  for (let i = 0; i < 24; i++) { const x = Math.round((i / 23) * (W - 1)), y = Math.round((i / 23) * (H - 1)); rim.push(x, (H - 1) * W + x, y * W, y * W + W - 1); }
  const solid = rim.filter((p) => D[p * 4 + 3] > 240), middle = (j: number) => solid.map((p) => D[p * 4 + j]).sort((a, b) => a - b)[solid.length >> 1], paper = [0, 1, 2].map(middle);
  const far = (p: number) => Math.max(Math.abs(D[p * 4] - paper[0]), Math.abs(D[p * 4 + 1] - paper[1]), Math.abs(D[p * 4 + 2] - paper[2]));
  // Only a design lying on one plain colour has something to take away; a full picture stays as it is.
  if (solid.length === rim.length && solid.filter((p) => far(p) < 14).length > rim.length * 0.9) {
    const seen = new Uint8Array(W * H), line = new Int32Array(W * H);
    let n = 0;
    const visit = (p: number) => { if (seen[p]) return; const d = far(p); if (d < 26) { seen[p] = 1; line[n++] = p; } else if (d < 90) { seen[p] = 2; D[p * 4 + 3] = Math.round(((d - 26) / 64) * 255); } else seen[p] = 3; };
    for (let x = 0; x < W; x++) { visit(x); visit((H - 1) * W + x); }
    for (let y = 0; y < H; y++) { visit(y * W); visit(y * W + W - 1); }
    for (let i = 0; i < n; i++) { const p = line[i], x = p % W; D[p * 4 + 3] = 0; if (x) visit(p - 1); if (x < W - 1) visit(p + 1); if (p >= W) visit(p - W); if (p < W * (H - 1)) visit(p + W); }
    g.putImageData(picture, 0, 0);
  }
  let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (D[(y * W + x) * 4 + 3] > 12) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return source;
  const tight = canvas(x1 - x0 + 1, y1 - y0 + 1);
  pen(tight).drawImage(c, -x0, -y0);
  return tight;
}

const blanks = new Map<string, Promise<HTMLImageElement>>();
const blankOf = (src: string) => {
  if (!blanks.has(src)) blanks.set(src, new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => { blanks.delete(src); reject(new Error("صورة القطعة السادة ما اتحملتش")); }; image.src = src; }));
  return blanks.get(src)!;
};

/** The design printed on the garment. The cloth's own light and folds show through the print. */
export async function wearIt(kind: "tshirt" | "hoodie", cloth: Cloth, side: Side, design: HTMLCanvasElement | null, place: Place, wide?: number): Promise<HTMLCanvasElement> {
  const blank = BLANKS[kind][cloth][side], image = await blankOf(blank.src), W = wide ?? blank.width, H = Math.round((W * image.height) / image.width);
  const c = canvas(W, H), g = pen(c);
  g.drawImage(image, 0, 0, W, H);
  if (!design) return c;
  const room = blank.print, k = Math.min((room.w * W) / design.width, (room.h * H) / design.height) * place.size, w = design.width * k, h = design.height * k;
  // A small print hangs from the top of its place; on the chest of a hoodie it sits in the middle of it.
  const x = (0.5 + place.x) * W - w / 2, y = (room.y + place.y) * H + (kind === "hoodie" && side === "a" ? (room.h * H - h) / 2 : 0);
  const print = canvas(W, H), p = pen(print);
  p.drawImage(design, x, y, w, h);
  p.globalCompositeOperation = "source-atop";
  p.globalAlpha = cloth === "white" ? 0.55 : 0.12;
  if (cloth === "white") { p.globalCompositeOperation = "multiply"; p.drawImage(image, 0, 0, W, H); p.globalAlpha = 1; p.globalCompositeOperation = "destination-in"; p.drawImage(design, x, y, w, h); }
  else p.drawImage(image, 0, 0, W, H);
  // Nothing is printed on the air next to the garment.
  p.globalAlpha = 1; p.globalCompositeOperation = "destination-in"; p.drawImage(image, 0, 0, W, H);
  g.drawImage(print, 0, 0);
  return c;
}

/** Light enough for the server (5 MB) and for phones. */
export async function toFile(source: HTMLCanvasElement, most = 1600): Promise<Blob> {
  const k = Math.min(1, most / Math.max(source.width, source.height));
  let c = source;
  if (k < 1) { c = canvas(source.width * k, source.height * k); pen(c).drawImage(source, 0, 0, c.width, c.height); }
  for (const quality of [0.92, 0.85, 0.7]) { const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", quality)); if (blob && blob.size < 4.5 * 1024 * 1024) return blob; }
  throw new Error("الصورة كبيرة أوي");
}

/** A small flat copy, for naming the design from its picture. */
export function smallCopy(source: HTMLCanvasElement, ground: string): string {
  const k = Math.min(1, 640 / Math.max(source.width, source.height)), c = canvas(source.width * k, source.height * k), g = pen(c);
  g.fillStyle = ground; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(source, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}
