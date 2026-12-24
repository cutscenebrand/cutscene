import { findPrint } from "../live/crop";
import { loadPicture, pictureSrc } from "../live/pictures";
import { later } from "../worlds/slices";

/** What a drawn advert looks like. The admin picks one by its Arabic name. */
export const MOODS = { storm: "عاصفة خضرا", desert: "صحرا وشمس", space: "فضا وتلات شموس", city: "مدينة تحت المطر", fire: "نار", snow: "تلج" } as const;
export type Mood = keyof typeof MOODS;

/** One advert on the cinema's digital signs: a new film or series. */
export interface Advert { title: string; note: string; mood: Mood; /** Where a press leads. Without it: the official trailer, found on YouTube. */ link?: string; /** A picture the shop may use, shown instead of the drawing. */ image?: string; /** Last day it is shown, as 2027-01-31. */ until?: string; /** A poster of the shop: only the art, without a word on it. */ poster?: boolean }

/** The admin's own adverts that still run. */
export const onNow = (list: Advert[] | undefined) => { const today = new Date().toLocaleDateString("en-CA"); return (Array.isArray(list) ? list : []).filter((ad) => ad?.title?.trim() && !(ad.until && ad.until < today)).slice(0, 6); };

/** The newest posters in the shop, one of each film. What the owner adds is on the signs by itself. */
export function newest(products: any[], most = 12): Advert[] {
  const seen = new Set<string>(), list: Advert[] = [];
  for (const p of products) {
    const image = p.images?.main, film = String(p.franchise || "").trim(), of = (/^portraits?$/i.test(film) || !film ? String(p.title) : film).trim().toLowerCase();
    if (!p.isGallery || p.isHidden || p.collectionStatus === "coming_soon" || !image || seen.has(of)) continue;
    seen.add(of); list.push({ title: String(p.title).trim(), note: "", mood: "city", image, link: `#/product/${p.id}`, poster: true }); if (list.length === most) break;
  }
  return list;
}
export const linkOf = (ad: Advert) => (/^(https?:\/\/|#\/)/.test(ad.link ?? "") ? ad.link! : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${ad.title} official trailer`)}`);
/** The colour each advert throws into the room. */
export const GLOW: Record<Mood, string> = { storm: "#4fe08a", desert: "#ffb060", space: "#8fa6ff", city: "#6fb4ff", fire: "#ff8a4a", snow: "#cfe8ff" };

const rand = (i: number) => { const s = Math.sin(i * 91.7 + 3.1) * 43758.5453; return s - Math.floor(s); };
type G = CanvasRenderingContext2D;
const wash = (g: G, w: number, h: number, stops: string[]) => { const c = g.createLinearGradient(0, 0, 0, h); stops.forEach((s, i) => c.addColorStop(i / (stops.length - 1), s)); g.fillStyle = c; g.fillRect(0, 0, w, h); };
const orb = (g: G, x: number, y: number, r: number, inner: string, outer: string) => { const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, inner); c.addColorStop(1, outer); g.fillStyle = c; g.fillRect(x - r, y - r, r * 2, r * 2); };

/** Every background is drawn here, line by line: nothing of a film's own poster is used. `s` is the shorter side. */
const DRAW: Record<Mood, (g: G, w: number, h: number, s: number) => void> = {
  storm(g, w, h, s) {
    wash(g, w, h, ["#03130d", "#0b3a26", "#0a2119"]); orb(g, w * 0.5, h * 0.36, Math.max(w, h) * 0.55, "rgba(96,255,160,.55)", "rgba(20,90,55,0)");
    for (let i = 0; i < 46; i++) orb(g, w * rand(i), h * (rand(i + 60) * 0.8), s * (0.18 + rand(i + 9) * 0.4), i % 3 ? "rgba(4,18,13,.34)" : "rgba(120,255,180,.1)", "rgba(0,0,0,0)");
    const bolt = (x: number, y: number, a: number, long: number, wide: number, deep: number) => { g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 9; i++) { a += (rand(x + i * 7.7) - 0.5) * 1.1; x += Math.cos(a) * long; y += Math.sin(a) * long; g.lineTo(x, y); if (deep && rand(y + i) > 0.62) { g.stroke(); bolt(x, y, a + (rand(i + x) - 0.5) * 2, long * 0.6, wide * 0.5, deep - 1); g.beginPath(); g.moveTo(x, y); } } g.lineWidth = wide; g.stroke(); };
    g.strokeStyle = "#e4fff0"; g.shadowColor = "#5dffa0"; g.shadowBlur = s * 0.08; for (const [x, a] of [[0.2, 1.3], [0.78, 1.9], [0.55, 1.5]]) { g.lineWidth = s * 0.008; bolt(w * x, -4, a, h * 0.075, s * 0.008, 2); } g.shadowBlur = 0;
  },
  desert(g, w, h, s) {
    wash(g, w, h, ["#5a1d10", "#c2571b", "#ffb45c", "#ffd9a0"]); orb(g, w * 0.5, h * 0.42, s * 0.85, "rgba(255,240,200,.95)", "rgba(255,170,80,0)"); g.fillStyle = "#fff2d4"; g.beginPath(); g.arc(w * 0.5, h * 0.42, s * 0.24, 0, 7); g.fill();
    ["#d98238", "#b75a22", "#7d3414", "#3d1509"].forEach((c, i) => { const y = h * (0.56 + i * 0.115), up = h * 0.05; g.fillStyle = c; g.beginPath(); g.moveTo(0, h); g.lineTo(0, y); for (let x = 0; x <= w; x += w / 40) g.lineTo(x, y - Math.sin((x / w) * (3.4 + i * 1.3) + i * 2.1) * up - Math.sin((x / w) * 9 + i) * up * 0.18); g.lineTo(w, h); g.fill(); });
    g.fillStyle = "rgba(255,226,170,.5)"; for (let i = 0; i < 160; i++) g.fillRect(w * rand(i), h * (0.45 + rand(i + 300) * 0.5), s * 0.012 * rand(i + 9) + 1, 1.2);
  },
  space(g, w, h, s) {
    wash(g, w, h, ["#03051a", "#121a4a", "#2b1a55"]); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${0.25 + rand(i + 5) * 0.75})`; const r = 0.6 + rand(i + 40) * s * 0.004; g.fillRect(w * rand(i), h * rand(i + 700), r, r); }
    for (const [x, y, r, a, c] of [[0.24, 0.24, 0.3, "#ffe1b0", "255,150,70"], [0.72, 0.17, 0.2, "#ffd0c0", "255,90,90"], [0.56, 0.38, 0.12, "#e6ecff", "130,150,255"]] as const) { orb(g, w * x, h * y, s * r * 2.6, `rgba(${c},.75)`, `rgba(${c},0)`); g.fillStyle = a; g.beginPath(); g.arc(w * x, h * y, s * r * 0.62, 0, 7); g.fill(); }
    g.strokeStyle = "rgba(190,205,255,.35)"; g.lineWidth = s * 0.004; for (let i = 0; i < 3; i++) { g.beginPath(); g.ellipse(w * 0.5, h * 0.27, w * (0.36 + i * 0.13), h * (0.09 + i * 0.05), -0.25, 0, 7); g.stroke(); } g.fillStyle = "#070a20"; g.beginPath(); g.ellipse(w / 2, h * 1.18, w * 0.95, h * 0.42, 0, 0, 7); g.fill();
  },
  city(g, w, h, s) {
    wash(g, w, h, ["#071225", "#123468", "#0b1b38"]); for (let i = 0; i < 26; i++) { const x = (w * i) / 26, y = h * (0.28 + rand(i) * 0.36); g.fillStyle = `rgba(6,14,28,${0.55 + rand(i) * 0.4})`; g.fillRect(x, y, w / 20, h); for (let k = 0; k < 24; k++) if (rand(i * 31 + k) > 0.5) { g.fillStyle = k % 4 ? "rgba(255,214,140,.85)" : "rgba(120,190,255,.9)"; g.fillRect(x + (k % 3) * (w / 66) + 2, y + s * 0.03 + Math.floor(k / 3) * s * 0.055, w / 130, s * 0.02); } }
    for (let i = 0; i < 18; i++) orb(g, w * rand(i + 9), h * (0.5 + rand(i) * 0.5), s * (0.08 + rand(i + 4) * 0.12), ["rgba(58,134,255,.6)", "rgba(255,196,110,.5)", "rgba(188,224,246,.5)"][i % 3], "rgba(0,0,0,0)"); g.strokeStyle = "rgba(200,225,255,.22)"; g.lineWidth = 1; for (let i = 0; i < 130; i++) { const x = w * rand(i), y = h * rand(i + 99); g.beginPath(); g.moveTo(x, y); g.lineTo(x - s * 0.02, y + s * 0.13); g.stroke(); }
  },
  fire(g, w, h, s) {
    wash(g, w, h, ["#120402", "#4a1206", "#c8430f"]); for (let i = 0; i < 60; i++) orb(g, w * rand(i), h * (1.02 - rand(i + 50) * 0.45), s * (0.12 + rand(i + 3) * 0.3), i % 2 ? "rgba(255,170,50,.4)" : "rgba(255,80,20,.36)", "rgba(80,10,0,0)");
    for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(255,${150 + rand(i) * 100},90,${0.3 + rand(i + 2) * 0.7})`; const r = s * (0.003 + rand(i + 8) * 0.008); g.beginPath(); g.arc(w * rand(i + 4), h * rand(i + 77), r, 0, 7); g.fill(); }
  },
  snow(g, w, h, s) {
    wash(g, w, h, ["#0e2036", "#3d6d99", "#c9e2f2"]); ["#8db4cf", "#c4dcea", "#f3f9fd"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let k = 0; k <= 12; k++) g.lineTo((w * k) / 12, h * (0.5 + i * 0.15) - rand(k + i * 20) * h * (0.24 - i * 0.07)); g.lineTo(w, h); g.fill(); });
    g.fillStyle = "#fff"; for (let i = 0; i < 220; i++) { g.globalAlpha = 0.35 + rand(i) * 0.6; g.beginPath(); g.arc(w * rand(i + 1), h * rand(i + 400), s * (0.002 + rand(i + 6) * 0.008), 0, 7); g.fill(); } g.globalAlpha = 1;
  },
};

const FONT = "Alexandria, system-ui, sans-serif";
const ready = () => Promise.race([Promise.all(["900 40px Alexandria", "700 40px Alexandria"].map((f) => document.fonts.load(f, "Cut كت 1").catch(() => []))), new Promise((r) => setTimeout(r, 1500))]);
const load = (src: string) => new Promise<HTMLImageElement | null>((go) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => go(i); i.onerror = () => go(null); i.src = src; });

/** Breaks a name into the lines that let its letters be largest. */
function fit(g: G, text: string, w: number, h: number) {
  const words = text.split(/\s+/); let best = { size: 0, lines: [text] };
  for (let cut = 0; cut < 2 ** Math.min(words.length - 1, 5); cut++) {
    const lines = [words[0]]; words.slice(1).forEach((word, i) => { if (cut & (1 << i)) lines.push(word); else lines[lines.length - 1] += ` ${word}`; });
    g.font = `900 100px ${FONT}`; const size = Math.min((w / Math.max(...lines.map((l) => g.measureText(l).width))) * 100, h / (lines.length * 1.12)); if (size > best.size * 1.02) best = { size, lines };
  }
  return best;
}

interface Art { image: HTMLImageElement; x: number; y: number; w: number; h: number }
const arts = new Map<string, Promise<Art | null>>();
/** The art of a poster, cut out of the product's own photo. */
const artOf = (src: string) => { if (!arts.has(src)) arts.set(src, loadPicture(pictureSrc(src, 800, true)).then((image) => { const c = findPrint(image) ?? { x: 0, y: 0, w: 1, h: 1 }; return { image, x: c.x * image.width, y: c.y * image.height, w: c.w * image.width, h: c.h * image.height }; }).catch(() => { arts.delete(src); return null; })); return arts.get(src)!; };
/** How many posters stand beside each other on a sign: one on an upright sign, a row on a wide one. */
export const beside = (w: number, h: number) => Math.max(1, Math.round(w / h / 0.67));

/** Posters beside each other, each filling its part of the sign. */
export async function paintPosters(canvas: HTMLCanvasElement, sources: string[]) {
  const list = await Promise.all(sources.map(artOf)), g = canvas.getContext("2d")!, h = canvas.height, w = canvas.width / list.length, gap = list.length > 1 ? h * 0.025 : 0;
  later((function* () {
    for (const [i, art] of list.entries()) {
      if (!art) continue; const W = w - gap * 2, H = h - gap * 2, cover = Math.max(W / art.w, H / art.h), sw = W / cover, sh = H / cover;
      g.drawImage(art.image, art.x + (art.w - sw) / 2, art.y + (art.h - sh) / 2, sw, sh, i * w + gap, gap, W, H); yield;
    }
  })());
  await new Promise<void>((done) => later((function* () { done(); })()));
}

/** Draws an advert on a canvas of any shape. */
export async function paintAdvert(canvas: HTMLCanvasElement, ad: Advert, picture?: string) {
  await ready(); const art = picture ? await load(picture) : null, g = canvas.getContext("2d")!, w = canvas.width, h = canvas.height, s = Math.min(w, h), flat = w / h > 1.5;
  later((function* () {
    if (art) { const k = Math.max(w / art.width, h / art.height); wash(g, w, h, ["#0b1318", "#1b272d"]); if (flat && art.width < art.height) { g.globalAlpha = 0.5; g.drawImage(art, (w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k); g.globalAlpha = 1; const m = h / art.height; g.drawImage(art, w - art.width * m, 0, art.width * m, h); } else g.drawImage(art, (w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k); }
    else DRAW[ad.mood in DRAW ? ad.mood : "city"](g, w, h, s);
    yield;
    g.textAlign = "center"; g.textBaseline = "middle"; const name = ad.title.trim().toUpperCase();
    if (!(art && !flat)) {
      const box = flat ? { w: w * (art ? 0.6 : 0.62), h: h * 0.74 } : { w: w * 0.86, h: h * 0.34 }, { size, lines } = fit(g, name, box.w, box.h), x = flat ? w * 0.34 : w / 2, y = flat ? h / 2 : h * 0.66;
      g.font = `900 ${size}px ${FONT}`; g.shadowColor = "rgba(0,0,0,.65)"; g.shadowBlur = s * 0.06; g.fillStyle = "#fff"; lines.forEach((line, i) => g.fillText(line, x, y + (i - (lines.length - 1) / 2) * size * 1.12 + size * 0.04)); g.shadowBlur = 0;
    }
    if (ad.note?.trim()) { g.direction = "rtl"; const box = flat ? { x: w * 0.83, y: h / 2, w: w * 0.29, h: h * 0.42 } : { x: w / 2, y: h * 0.91, w: w * 0.78, h: h * 0.075 }; let size = box.h * 0.52; g.font = `700 ${size}px ${FONT}`; size *= Math.min(1, (box.w * 0.88) / g.measureText(ad.note).width); g.font = `700 ${size}px ${FONT}`; g.fillStyle = "#fff"; g.beginPath(); g.roundRect(box.x - box.w / 2, box.y - box.h / 2, box.w, box.h, box.h / 2); g.fill(); g.fillStyle = "#1b272d"; g.fillText(ad.note, box.x, box.y + size * 0.06); }
  })());
  await new Promise<void>((done) => later((function* () { done(); })()));
}
