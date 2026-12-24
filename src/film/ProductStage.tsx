import { Component, Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { getImageUrl } from "../lib/utils";
import { Cut } from "../live/Cut";
import type { PieceKind } from "../worlds/WorldScene";
import { canRender3D, type FilmSceneProps, type FilmState } from "./FilmStage";

/** If the 3D fails for any reason, the photo takes its place. */
export class Safe extends Component<{ onFail: () => void; children: ReactNode }> {
  declare props: { onFail: () => void; children: ReactNode };
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("The product's stage stopped:", error); this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Below this width the buy panel sits under the picture instead of beside it. */
const BESIDE = 1024;
/** How hard one press of an arrow pushes: just enough for half a turn. */
const HALF_TURN = Math.PI * 2.2;

/** One product, alone on the shop's one colour. A drag turns it around, a tap opens the photo. */
export function ProductStage({ kind, picture, photo, title, size = 1, onZoom, children }: {
  kind: PieceKind;
  /** The cut-out picture the solid product is made from. */
  picture: string;
  /** Another photo of it, shown as a photo in front of the place. */
  photo?: string;
  title: string;
  /** Real size of a poster compared with the largest one. */
  size?: number;
  onZoom: () => void;
  children?: ReactNode;
}) {
  const [able] = useState(canRender3D), [broken, setBroken] = useState(false), [ready, setReady] = useState(false), [hung, setHung] = useState(false), [visible, setVisible] = useState(true), [shift, setShift] = useState(0);
  const box = useRef<HTMLDivElement>(null), spin = useRef({ angle: 0, speed: 0, held: false });
  const film = useRef<FilmState>({ target: 1, now: 1, pointer: { x: 0, y: 0 }, open: false, auto: false });
  const live = able && !broken;

  const Scene = useMemo(() => lazy(async () => {
    const [{ default: Any }, { default: set }] = await Promise.all([import("../worlds/WorldScene"), import("../worlds/sets/studio")]);
    return { default: ({ picture, size, shift, ...props }: FilmSceneProps & { picture: string; size: number; shift: number }) => <Any {...props} set={set} pieces={[{ picture, kind }]} solo={{ shift, spin, size, onPiece: setHung }} onOpen={() => {}} /> };
  }), [kind]);

  // The product stands in the middle of what the panel leaves free.
  useEffect(() => {
    const fit = () => { const wide = window.innerWidth; setShift(wide < BESIDE ? 0 : Math.min(wide * 0.42, 540) / 2 / wide); };
    fit();
    window.addEventListener("resize", fit);
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    seen.observe(box.current!);
    return () => { window.removeEventListener("resize", fit); seen.disconnect(); };
  }, []);

  const grip = useRef<{ x: number; y: number; at: number; time: number; moved: boolean } | null>(null);
  const push = (way: number) => { spin.current.speed += way * HALF_TURN; };
  const middle = { left: `${(0.5 - shift) * 100}%` };

  return (
    <div
      ref={box}
      data-open={!live || ready}
      className="absolute inset-0 bg-brand-light touch-pan-y select-none overflow-hidden lg:cursor-grab lg:active:cursor-grabbing"
      onPointerDown={(e) => { if ((e.target as Element).closest("button, a")) return; grip.current = { x: e.clientX, y: e.clientY, at: e.clientX, time: performance.now(), moved: false }; spin.current.held = true; spin.current.speed = 0; e.currentTarget.setPointerCapture(e.pointerId); }}
      onPointerMove={(e) => {
        film.current.pointer = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 };
        const g = grip.current;
        if (!g) return;
        const now = performance.now(), step = (e.clientX - g.at) * 0.011;
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 8) g.moved = true;
        spin.current.angle += step; spin.current.speed = Math.max(-14, Math.min(14, step / Math.max(0.008, (now - g.time) / 1000)));
        g.at = e.clientX; g.time = now;
      }}
      onPointerUp={() => { const g = grip.current; grip.current = null; spin.current.held = false; if (!g) return; if (!g.moved) onZoom(); if (performance.now() - g.time > 90) spin.current.speed = 0; }}
      onPointerCancel={() => { grip.current = null; spin.current.held = false; }}
    >
      {live && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`}>
          <Safe onFail={() => setBroken(true)}>
            <Suspense fallback={null}><Scene film={film} playing={visible} onReady={() => { film.current.open = true; setReady(true); }} picture={picture} size={size} shift={shift} /></Suspense>
          </Safe>
        </div>
      )}
      {/* The stage is never empty: a still picture is there at once, and stays if the solid piece never comes. */}
      {(photo || !live || !hung) && (
        <div className="absolute inset-y-0 grid w-full -translate-x-1/2 place-items-center px-6 pt-24 pb-14 lg:w-[56%] lg:pb-24" style={middle}>
          {photo ? <img src={getImageUrl(photo, "w1000")} alt={title} draggable={false} referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.src = "/placeholder-product.svg"; }} className="max-h-full max-w-full rounded-2xl bg-white object-contain p-2 shadow-2xl" />
            : <Cut kind={kind} picture={picture} />}
        </div>
      )}
      <div dir="ltr" className="absolute bottom-10 z-10 flex -translate-x-1/2 items-center gap-2 lg:bottom-8" style={middle}>
        {live && !photo && <button onClick={() => push(-1)} aria-label="لفّ القطعة شمال" className="stage-button"><ChevronLeft className="h-6 w-6" /></button>}
        <button onClick={onZoom} aria-label="كبّر الصورة" className="stage-button"><ZoomIn className="h-5 w-5" /></button>
        {live && !photo && <button onClick={() => push(1)} aria-label="لفّ القطعة يمين" className="stage-button"><ChevronRight className="h-6 w-6" /></button>}
      </div>
      {children}
    </div>
  );
}
