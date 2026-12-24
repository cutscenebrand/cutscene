import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { canRender3D } from "../film/FilmStage";
import { isPhone } from "../film/phone";
import type { Guest } from "../film/PremiereScene";
import { Safe } from "../film/ProductStage";
import { apiFetch } from "../lib/api";
import { loadPicture, pictureSrc } from "../live/pictures";
import { kindOf } from "../worlds/worlds";
import { OrderStage, bundleOf, kindOfItem, pictureOf } from "./OrderItems";
import { parseSheetData } from "./StickerSheetThumbnail";

const PAPER = ["#ffffff", "#bce0f6", "#3a86ff", "#1b272d", "#eceef0"];

/** Paper falling over the whole window: strips, squares and little cinema tickets. */
function Paper({ after, many = 1 }: { /** Milliseconds. */ after: number; many?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const canvas = ref.current!, g = canvas.getContext("2d")!, sharp = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    canvas.width = W * sharp; canvas.height = H * sharp; g.scale(sharp, sharp);
    const bits = Array.from({ length: Math.round((W < 700 ? 90 : 170) * many) }, (_, i) => {
      const left = i % 2 === 0, speed = 0.55 + Math.random() * 0.75;
      return { x: left ? -10 : W + 10, y: H * 0.62, vx: (left ? 1 : -1) * W * speed * (W < 700 ? 0.95 : 0.6), vy: -H * (0.9 + Math.random() * 0.75), size: 6 + Math.random() * 7, kind: i % 5, color: PAPER[i % PAPER.length], turn: Math.random() * 6, spin: (Math.random() - 0.5) * 9, flip: Math.random() * 6, sway: Math.random() * 6 };
    });
    let frame = 0, last = 0, age = 0;
    const draw = (now: number) => {
      const dt = last ? Math.min(0.04, (now - last) / 1000) : 0; last = now; age += dt;
      g.clearRect(0, 0, W, H);
      let left = false;
      for (const b of bits) {
        b.vx *= Math.exp(-1.9 * dt); b.vy += H * 1.5 * dt; b.vy = Math.min(b.vy, H * 0.26);
        b.x += (b.vx + Math.sin(age * 2 + b.sway) * 28) * dt; b.y += b.vy * dt; b.turn += b.spin * dt; b.flip += 5 * dt;
        if (b.y > H + 20) continue;
        left = true;
        g.save(); g.translate(b.x, b.y); g.rotate(b.turn); g.scale(1, Math.cos(b.flip)); g.fillStyle = b.color;
        if (b.kind === 0) { const w = b.size * 2.3, h = b.size * 1.25; const r = h * 0.24; g.beginPath(); g.moveTo(-w / 2, -h / 2); g.lineTo(w / 2, -h / 2); g.arc(w / 2, 0, r, -Math.PI / 2, Math.PI / 2, true); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2, h / 2); g.arc(-w / 2, 0, r, Math.PI / 2, -Math.PI / 2, true); g.closePath(); g.fill(); }
        else g.fillRect(-b.size / 2, -b.size / 4, b.size, b.kind < 3 ? b.size / 2 : b.size);
        g.restore();
      }
      if (left && age < 9) frame = requestAnimationFrame(draw); else g.clearRect(0, 0, W, H);
    };
    const wait = setTimeout(() => { frame = requestAnimationFrame(draw); }, after);
    return () => { clearTimeout(wait); cancelAnimationFrame(frame); };
  }, [after, many]);
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-[60] h-full w-full" />;
}

const idOf = (picture: string) => picture.match(/[?&]id=([\w-]+)|\/d\/([\w-]+)/)?.slice(1).find(Boolean) ?? picture;
interface Ordered { title: string; count: number; kind: Guest["kind"]; pictures: string[] }
/** Everything in the order that can come out on the carpet, each thing once: what is in a bundle by itself, a sheet of stickers together. */
function orderedOf(items: any[], products: any[]): Ordered[] {
  const byId = new Map(products.map((p) => [p.id, p])), byPicture = new Map(products.map((p) => [idOf(p.images?.main || p.image || ""), p])), list: Ordered[] = [];
  const put = (piece: any, title: string, count: number) => {
    const sheet = parseSheetData(piece.customText);
    if (sheet) { const pictures = [...new Set((sheet.placements ?? []).map((q) => q.imageUrl).filter(Boolean))].slice(0, 6); if (pictures.length) list.push({ title, count, kind: "sticker", pictures }); return; }
    const picture = pictureOf(piece); if (!picture) return;
    const product = byId.get(piece.productId) ?? byPicture.get(idOf(picture)), size = String(piece.size ?? ""), kind = /\d\s*[*x×]\s*\d/.test(size) ? "poster" : product ? kindOf(product) : kindOfItem({ ...piece, customText: "" });
    if (kind !== "garment" && kind !== "poster" && kind !== "notebook" && kind !== "sticker") return;
    const same = list.find((x) => x.pictures[0] === picture && x.kind === kind); if (same) same.count += count; else list.push({ title, count, kind, pictures: [picture] });
  };
  for (const item of items) { const count = Number(item.quantity) || 1, inside = bundleOf(item); if (inside) inside.forEach((x) => put({ image: x.image, size: x.sizeLabel, customText: x.customTextData }, String(x.title ?? "").trim(), count)); else put(item, String(item.title ?? "").trim(), count); }
  return list;
}

/** The first name, whole: عبد الرحمن is not عبد. */
const firstName = (full: string) => { const words = full.trim().split(/\s+/), two = /^(عبد|أبو|ابو|أم|ام|نور|abd|abdel|abdul|abo|abou|abu|el|al)$/i.test(words[0]) && words[1]; return two ? `${words[0]} ${words[1]}` : words[0]; };
/** As many as can be seen well beside each other at the end. */
const MOST = { tall: 4, wide: 6 };

/** The customer's own opening night in front of the cinema: their name on the sign, what they bought coming out on the carpet piece by piece, and fireworks at the end. Without a sound. */
export function Premiere({ customer, items }: { customer: string; items: any[] }) {
  const [able] = useState(canRender3D), name = firstName(customer) || "نجمنا", box = useRef<HTMLElement>(null), [tall, setTall] = useState<boolean | null>(null);
  const [guests, setGuests] = useState<Guest[] | null>(null), [broken, setBroken] = useState(!able), [open, setOpen] = useState(false), [seen, setSeen] = useState(true), [end, setEnd] = useState(false);
  const Scene = useMemo(() => lazy(() => import("../film/PremiereScene")), []);

  useEffect(() => {
    if (!able) return;
    const r = box.current!.getBoundingClientRect(), upright = isPhone(r.width, r.height); setTall(upright);
    let live = true;
    (async () => {
      const [all] = await Promise.all([apiFetch("/api/products").catch(() => []), document.fonts.load("900 40px Alexandria", "كت Cut").catch(() => []), import("../film/PremiereScene").catch(() => {})]) as [any, ...unknown[]];
      const wanted = orderedOf(items, Array.isArray(all) ? all : all.products ?? []).slice(0, upright ? MOST.tall : MOST.wide);
      const late = new Promise<null>((go) => setTimeout(() => go(null), 9000)), ready = await Promise.all(wanted.map(async ({ pictures, kind, ...x }): Promise<Guest | null> => {
        const solid = kind === "poster" || kind === "notebook", images = (await Promise.all(pictures.map((p) => Promise.race([loadPicture(pictureSrc(p, 1000, solid)), late]).catch(() => null)))).filter((i) => i !== null);
        return images.length ? { ...x, kind, images } : null;
      }));
      if (!live) return;
      const there = ready.filter((g) => g !== null); if (there.length) setGuests(there); else setBroken(true);
    })();
    return () => { live = false; };
  }, [able, items]);
  useEffect(() => { const watch = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 }); watch.observe(box.current!); return () => watch.disconnect(); }, []);
  // A phone turned on its side has another building, so the night starts again.
  useEffect(() => { const turn = () => { const b = box.current!; setTall((was) => (was === null ? was : isPhone(b.clientWidth, b.clientHeight))); }; window.addEventListener("resize", turn); return () => window.removeEventListener("resize", turn); }, []);

  return (
    <section ref={box} aria-label={`العرض الأول لأوردر ${name}`} className={broken ? "premiere" : "premiere premiere-night"}>
      {broken ? <>
        <div aria-hidden className="premiere-halo" />
        <div className="premiere-sign"><p className="text-base font-bold md:text-xl">الليلة العرض الأول، بطولة</p><p className="max-w-full truncate font-brand text-5xl font-black leading-[1.35] md:text-7xl md:leading-[1.3]"><bdi>{name}</bdi></p></div>
        <div className="relative px-5 md:px-14"><OrderStage items={items} /></div>
        <Paper after={500} />
      </> : <>
        <p className="absolute inset-0 grid place-items-center text-lg font-bold text-brand-light md:text-2xl">بنجهّز العرض الأول بتاعك…</p>
        <div className="absolute inset-0 transition-opacity duration-700" style={{ opacity: open ? 1 : 0 }}>
          {guests && tall !== null && <Safe onFail={() => setBroken(true)}><Suspense fallback={null}><Scene key={String(tall)} name={name} guests={guests} tall={tall} playing={seen || !open} onReady={() => setOpen(true)} onEnd={() => setEnd(true)} /></Suspense></Safe>}
        </div>
        {end && seen && <Paper after={600} />}
      </>}
    </section>
  );
}
