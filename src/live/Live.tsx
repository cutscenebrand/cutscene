import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { canRender3D } from "../film/FilmStage";
import { cn } from "../lib/utils";
import type { Engine, LiveKind, LiveSpec } from "./engine";
import { flatPiece } from "./flat";
import { loadPicture, pictureSrc } from "./pictures";
import type { Kit, LiveObject } from "./types";

let engine: Promise<Engine> | null = null;
const start = () => {
  if (engine) return engine;
  const begun = engine = import("./engine").then(({ Engine }) => {
    const layer = document.querySelector<HTMLElement>(".live-layer");
    if (!layer) throw new Error("The store's 3D layer is not on the page");
    return new Engine(layer, again);
  });
  // One failed start must not leave the shop flat for the whole visit.
  begun.catch(() => { if (engine === begun) engine = null; });
  return begun;
};
start.reset = () => { engine?.then((e) => e.dispose()).catch(() => {}); engine = null; };

/** Browsers take the 3D away when they are short of memory. Then everything is drawn again, up to a limit in case it keeps happening. */
let round = 0;
const waiting = new Set<() => void>();
const again = () => { if (round < 5) setTimeout(() => { start.reset(); round++; waiting.forEach((tell) => tell()); }, 1000); };
const useRound = () => useSyncExternalStore((tell) => { waiting.add(tell); return () => waiting.delete(tell); }, () => round);

/** The sheet of glass over the page that all products are drawn on. Goes once inside the page shell. */
export function LiveLayer() {
  useEffect(() => start.reset, []);
  return <div aria-hidden className="live-layer" />;
}

const near = (el: Element, then: () => void) => {
  let timer = 0;
  // Building the first product stops everything for a moment, so it waits until a film above has ended.
  const go = () => { if (document.body.classList.contains("in-film")) timer = window.setTimeout(go, 100); else then(); };
  const watch = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { watch.disconnect(); go(); } }, { rootMargin: "50% 100px" });
  watch.observe(el);
  return () => { watch.disconnect(); clearTimeout(timer); };
};

export interface LiveProps {
  kind: LiveKind;
  /** Picture links as they are stored with the products. */
  pictures: string[];
  alt?: string;
  className?: string;
  /** Same seed, same way of hanging. */
  seed?: string;
  onReady?: () => void;
}

/** A poster or notebook without 3D: still cut out of its photo, never the photo with its wall. */
function Flat({ kind, picture, onFail }: { kind: "poster" | "notebook"; picture: string; onFail: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let gone = false;
    flatPiece(kind, picture).then((art) => { if (!gone && art) ref.current!.replaceChildren(art); }).catch(() => !gone && onFail());
    return () => { gone = true; };
  }, [kind, picture]);
  return <div ref={ref} className="live-flat" />;
}

/** A product as a solid thing in its card. */
export function Live({ kind, pictures, alt = "", className, seed, onReady }: LiveProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [able] = useState(canRender3D), turn = useRound();
  const [state, setState] = useState<"wait" | "flat" | "live">("wait");
  /** 0: the picture as loaded, 1: asked for again in the plain way, 2: given up. */
  const [plan, setPlan] = useState(0);
  const key = pictures.join(" "), solid = kind === "poster" || kind === "notebook";
  const size = kind === "poster" ? 1000 : kind === "notebook" ? 900 : 600, src = pictures[0] ? pictureSrc(pictures[0], size, solid) : "";

  useEffect(() => {
    let gone = false, leave: (() => void) | undefined;
    setState((was) => (was === "flat" ? was : "wait")); setPlan(0);
    const stop = near(ref.current!, async () => {
      const load = (p: string) => loadPicture(pictureSrc(p, size, solid)), sides = (kind === "garment" || kind === "notebook") && pictures.length > 1;
      const got = await Promise.allSettled((sides ? pictures.slice(0, 1) : pictures).map(load));
      if (gone) return;
      const images = got.flatMap((g) => (g.status === "fulfilled" ? [g.value] : []));
      // The back of a garment, or a notebook's inner page, may come later. Only when its first photo is missing does the shop wait for it.
      if (sides) { const other = load(pictures[1]).then((image) => { images.push(image); wakeLive(); }, () => {}); if (!images.length) { await other; if (gone) return; } }
      onReady?.();
      if (!images.length && pictures.length) { setPlan(1); setState("flat"); return; }
      if (!able) { setState("flat"); return; }
      try {
        const run = await start();
        // The box may already have left the page a moment before this is cleaned up.
        if (gone || !ref.current) return;
        leave = run.add(ref.current!, { kind, images, seed: seed ?? key, onShown: () => !gone && setState("live"), onFail: () => !gone && setState("flat") });
      } catch (error) {
        console.error("The store stays flat:", error);
        setState("flat");
      }
    });
    return () => { gone = true; stop(); leave?.(); };
  }, [kind, key, able, turn]);

  return (
    <div ref={ref} className={cn("relative", className)} role={alt ? "img" : undefined} aria-label={alt || undefined}>
      {state === "flat" && pictures.length > 0 && (kind === "poster" || kind === "notebook") && !plan ? <Flat kind={kind} picture={pictures[0]} onFail={() => setPlan(1)} /> : state === "flat" && pictures.length > 0 && (
        <img src={plan === 2 || !src ? "/placeholder-product.svg" : src} alt="" crossOrigin={plan ? undefined : "anonymous"} referrerPolicy="no-referrer" onError={() => setPlan(2)}
          className="absolute inset-0 h-full w-full object-contain p-[8%]" />
      )}
    </div>
  );
}

/** A large scene with things to play with, drawn on the same layer. */
export function useLiveScene(make: ((kit: Kit) => LiveObject) | null) {
  const ref = useRef<HTMLDivElement>(null);
  const [able] = useState(canRender3D), turn = useRound();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!make || !able) return;
    let gone = false, leave: (() => void) | undefined;
    const stop = near(ref.current!, () => {
      start().then((run) => {
        if (gone || !ref.current) return;
        const spec: LiveSpec = { kind: "box", images: [], seed: "scene", make, onShown: () => !gone && setShown(true), onFail: () => !gone && setShown(false) };
        leave = run.add(ref.current!, spec);
      }).catch((error) => console.error("The scene stays flat:", error));
    });
    return () => { gone = true; stop(); leave?.(); setShown(false); };
  }, [make, able, turn]);
  return { ref, able, shown };
}
/** Lets a scene ask for frames when a button outside it changes something. */
export const wakeLive = () => { engine?.then((e) => e.wake(1.5)).catch(() => {}); };
/** The solid product inside a card, cut out as a picture. Nothing when the shop is flat. */
export const liftLive = async (area: Element) => { try { return (await engine)?.lift(area) ?? null; } catch { return null; } };
