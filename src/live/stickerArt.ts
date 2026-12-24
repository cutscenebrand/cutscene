import { sketch } from "./sketch";

const GRID = 230;

/** Distance from every cell to the nearest cell that is on. */
const spread = (on: Uint8Array, W: number, H: number) => {
  const d = new Float32Array(W * H), at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? 1e4 : d[y * W + x]);
  for (let i = 0; i < d.length; i++) d[i] = on[i] ? 0 : 1e4;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.414, at(x + 1, y - 1) + 1.414); }
  for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) { const i = y * W + x; if (d[i]) d[i] = Math.min(d[i], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.414, at(x - 1, y + 1) + 1.414); }
  return d;
};

/** Everything that can be reached from the picture's border without crossing the drawing. */
const flood = (open: (i: number, from: number) => boolean, W: number, H: number) => {
  const seen = new Uint8Array(W * H), stack: number[] = [];
  const visit = (i: number, from: number) => { if (!seen[i] && open(i, from)) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { visit(x, x); visit((H - 1) * W + x, (H - 1) * W + x); }
  for (let y = 0; y < H; y++) { visit(y * W, y * W); visit(y * W + W - 1, y * W + W - 1); }
  while (stack.length) { const i = stack.pop()!, x = i % W; if (x) visit(i - 1, i); if (x < W - 1) visit(i + 1, i); if (i >= W) visit(i - W, i); if (i < W * (H - 1)) visit(i + W, i); }
  return seen;
};

/**
 * Turns a picture into a die-cut sticker: the drawing with a white border around it.
 * A cut-out picture stays exactly as it is. Drawings on a plain background get a white border, and photos get round corners too.
 */
export function stickerArt(image: CanvasImageSource & { width: number; height: number }): HTMLCanvasElement {
  const sw = image.width, sh = image.height;
  const pad = 20, k = (GRID - pad * 2) / Math.max(sw, sh), W = Math.round(sw * k) + pad * 2, H = Math.round(sh * k) + pad * 2;
  const small = sketch(W, H, (g) => g.drawImage(image, pad, pad, sw * k, sh * k), true);
  const px = small.getContext("2d")!.getImageData(0, 0, W, H).data, n = W * H, ink = new Uint8Array(n);
  const inside = (i: number) => { const x = i % W, y = (i / W) | 0; return x >= pad && y >= pad && x < W - pad && y < H - pad; };
  let clear = 0;
  for (let i = 0; i < n; i++) if (inside(i) && px[i * 4 + 3] < 40) clear++;

  // Already cut out: it is the finished sticker, with the edge its maker gave it.
  if (clear > n * 0.02) {
    let l = W, t = H, r = 0, b = 0;
    for (let i = 0; i < n; i++) if (px[i * 4 + 3] > 40) { const x = i % W, y = (i / W) | 0; l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y); }
    l = Math.max(pad, l - 1); t = Math.max(pad, t - 1); r = Math.min(W - pad, r + 2); b = Math.min(H - pad, b + 2);
    const grow = 560 / Math.max(r - l, b - t), w = Math.round((r - l) * grow), h = Math.round((b - t) * grow);
    return sketch(w, h, (g) => { g.imageSmoothingQuality = "high"; g.drawImage(image, (l - pad) / k, (t - pad) / k, (r - l) / k, (b - t) / k, 0, 0, w, h); });
  }
  {
    const far = (i: number, j: number) => Math.abs(px[i * 4] - px[j * 4]) + Math.abs(px[i * 4 + 1] - px[j * 4 + 1]) + Math.abs(px[i * 4 + 2] - px[j * 4 + 2]);
    const corners = [[pad + 2, pad + 2], [W - pad - 3, pad + 2], [pad + 2, H - pad - 3], [W - pad - 3, H - pad - 3]].map(([x, y]) => y * W + x);
    if (corners.every((c) => far(c, corners[0]) < 45)) {
      const out = flood((i) => !inside(i) || far(i, corners[0]) < 60, W, H);
      for (let i = 0; i < n; i++) ink[i] = out[i] ? 0 : 1;
    } else {
      const r = 14;
      for (let i = 0; i < n; i++) { const x = i % W, y = (i / W) | 0, qx = Math.max(pad + r - x, x - (W - pad - 1 - r), 0), qy = Math.max(pad + r - y, y - (H - pad - 1 - r), 0); ink[i] = inside(i) && Math.hypot(qx, qy) <= r ? 1 : 0; }
    }
  }

  // Join parts that lie close together, fill the holes, then draw the white border around the result.
  const near = spread(ink, W, H), body = new Uint8Array(n);
  for (let i = 0; i < n; i++) body[i] = near[i] <= 4 ? 1 : 0;
  const out = flood((i) => !body[i], W, H);
  for (let i = 0; i < n; i++) body[i] = out[i] ? 0 : 1;
  const away = spread(body, W, H), border = 6;
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const mask = (limit: number) => sketch(W, H, (g) => {
    const data = g.createImageData(W, H);
    for (let i = 0; i < n; i++) {
      const a = Math.min(1, Math.max(0, limit - away[i] + 0.5));
      data.data.set([255, 255, 255, a * 255], i * 4);
      if (a > 0.5 && limit > 1) { const x = i % W, y = (i / W) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    }
    g.putImageData(data, 0, 0);
  });
  const white = mask(border), shape = mask(0.6);
  x0 -= 2; y0 -= 2; x1 += 3; y1 += 3;
  const scale = 560 / Math.max(x1 - x0, y1 - y0), cw = Math.round((x1 - x0) * scale), ch = Math.round((y1 - y0) * scale);
  const print = sketch(cw, ch, (g) => {
    g.imageSmoothingQuality = "high";
    g.drawImage(image, (pad - x0) * scale, (pad - y0) * scale, sw * k * scale, sh * k * scale);
    g.globalCompositeOperation = "destination-in";
    g.drawImage(shape, -x0 * scale, -y0 * scale, W * scale, H * scale);
  });
  return sketch(cw, ch, (g) => {
    g.imageSmoothingQuality = "high";
    g.drawImage(white, -x0 * scale, -y0 * scale, W * scale, H * scale);
    g.drawImage(print, 0, 0);
  });
}
