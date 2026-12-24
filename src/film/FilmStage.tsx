import { Component, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type CSSProperties, type MutableRefObject, type ReactNode } from "react";
import { Pause, Play, SkipForward, Volume2, VolumeX } from "lucide-react";
import { cn } from "../lib/utils";
import { useBleed } from "./bleed";
import { FOOT, FOOT_BAR } from "./phone";
import { useScore, type Sound } from "./score";

export interface FilmState {
  /** Where the scroll is, in scenes. */
  target: number;
  /** Where the camera is, in scenes. Follows the scroll smoothly. */
  now: number;
  pointer: { x: number; y: number };
  /** True once the scene is on screen, so its opening moves are not missed. */
  open: boolean;
  /** True while the film plays by itself: the camera keeps to the beat more tightly than under a hand. */
  auto: boolean;
}

export interface FilmSceneProps {
  film: MutableRefObject<FilmState>;
  /** False while the film is off screen, so nothing is drawn. */
  playing: boolean;
  /** Room the words need at the bottom of a phone, in pixels. */
  foot?: number;
  onReady: () => void;
}

/** Scenes per second when the film plays by itself, unless the film sets its own rhythm. */
const PLAY_SPEED = 0.55;
/** When the film moves on from the opening shot, in milliseconds. The shot itself moves from its first frame. */
const OPENING = 400;
/** How long after the visitor's last touch the film goes on by itself, in milliseconds. */
const REST = 3000;
/** How much of the first screen of the page rises over the film's white ending. */
const OVERLAP = 38;

let webgl: boolean | undefined;
/** Trying it out is slow on weak phones, so a yes is remembered for the visit. */
const hasWebGL = () => {
  try {
    if (sessionStorage.getItem("cutscene_3d")) return true;
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    if (gl) sessionStorage.setItem("cutscene_3d", "1");
    return Boolean(gl);
  } catch {
    return false;
  }
};
export const canRender3D = () => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if ((navigator as any).connection?.saveData) return false;
  return (webgl ??= hasWebGL());
};

/** If the 3D fails for any reason, the still opening stays and the page goes on. */
class Safe extends Component<{ onFail: () => void; children: ReactNode }> {
  declare props: { onFail: () => void; children: ReactNode };
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error: unknown) { console.error("Film stopped:", error); this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** A full-window 3D film moved by the scroll, with a player bar. Always plays by itself, unless the visitor paused it. Turns white at the end and hands over to the page below. */
export function FilmStage({ label, length, whiteFrom, chapters, sceneAt, speedAt, stillFor = 0, Scene, still, intro, caption, onSkip, className, sound }: {
  label: string;
  /** Total length in scenes. */
  length: number;
  whiteFrom: number;
  chapters: { at: number; label: string }[];
  sceneAt: (at: number) => number;
  /** Rhythm of the film: scenes per second at each point. */
  speedAt?: (at: number) => number;
  /** The plain picture makes the entrance, and the 3D takes over after this many milliseconds. 0 waits on the bare colour. */
  stillFor?: number;
  Scene: ComponentType<FilmSceneProps>;
  still: ReactNode;
  /** `listen` is there while the browser holds the sound back: it starts the show over, with its sound. */
  intro: (play: (() => void) | null, listen: (() => void) | null) => ReactNode;
  caption: (scene: number) => ReactNode;
  onSkip: () => void;
  className: string;
  sound?: Sound;
}) {
  const [moving] = useState(canRender3D);
  const [broken, setBroken] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(0);
  const section = useRef<HTMLElement>(null), progress = useRef<HTMLDivElement>(null), white = useRef<HTMLDivElement>(null), opening = useRef<HTMLDivElement>(null);
  const film = useRef<FilmState>({ target: 0, now: 0, pointer: { x: 0, y: 0 }, open: false, auto: false });
  const live = moving && !broken;
  /** Stopped with the pause button: it stays so until someone presses play. */
  const [held, setHeld] = useState(false);
  const score = useScore(live ? sound : undefined, ready), waiting = score.state === "waiting", silent = useRef(false);
  silent.current = waiting;
  const started = useRef(false);
  const bleed = useBleed(section);
  const finish = useRef(onSkip);
  finish.current = onSkip;
  const scene = sceneAt(at), ended = at > whiteFrom;

  // Measured only when the size changes: asking for it on every scroll makes the browser lay out the whole page again.
  const distance = useRef(1);
  const reach = useCallback(() => distance.current, []);
  useLayoutEffect(() => {
    const measure = () => { distance.current = Math.max(1, section.current!.offsetHeight - window.innerHeight); };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(section.current!);
    window.addEventListener("resize", measure);
    return () => { watch.disconnect(); window.removeEventListener("resize", measure); };
  }, [live]);
  const goTo = useCallback((to: number, behavior: ScrollBehavior = "smooth") => window.scrollTo({ top: (to / length) * reach(), behavior }), [length, reach]);

  useEffect(() => {
    if (!live) return;
    let shown = -1;
    const read = () => {
      const now = Math.min(1, Math.max(0, window.scrollY / reach())) * length;
      film.current.target = now;
      if (sceneAt(now) !== shown || now > whiteFrom) { shown = sceneAt(now); setAt(now); }
      if (progress.current) progress.current.style.transform = `scaleX(${now / length})`;
      if (white.current) white.current.style.opacity = String(Math.min(1, Math.max(0, (now - whiteFrom) / 0.18)));
      if (opening.current) {
        const gone = Math.min(1, Math.max(0, (now - 0.08) / 0.3));
        opening.current.style.opacity = String(1 - gone);
        opening.current.style.transform = `translateY(${gone * -28}px)`;
        opening.current.style.visibility = gone === 1 ? "hidden" : "";
      }
    };
    read();
    film.current.now = film.current.target;
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    seen.observe(section.current!);
    return () => { window.removeEventListener("scroll", read); window.removeEventListener("resize", read); seen.disconnect(); };
  }, [live, length, whiteFrom, sceneAt, reach]);

  // While the show is on, the bottom bar and the "back to top" button wait outside.
  useLayoutEffect(() => {
    document.body.classList.toggle("in-film", live && visible && !ended);
    return () => document.body.classList.remove("in-film");
  }, [live, visible, ended]);
  const born = useRef(performance.now()), foot = live ? FOOT : FOOT_BAR;

  // Starts by itself after the opening shot, and goes on by itself once a visitor who took over has let go.
  useEffect(() => {
    if (!live || !ready || !visible || playing || held) return;
    let timer = 0;
    // Not under an open menu or window, and not while someone is typing.
    const free = () => film.current.target < whiteFrom && !document.activeElement?.matches("input, textarea, select") && section.current!.contains(document.elementFromPoint(window.innerWidth / 2, window.innerHeight / 2));
    const wait = (time: number) => { clearTimeout(timer); timer = window.setTimeout(() => (free() ? setPlaying(true) : wait(REST)), time); };
    const events = ["scroll", "wheel", "touchstart", "touchmove", "keydown", "pointerdown"], again = () => wait(REST);
    wait(started.current ? REST : OPENING);
    events.forEach((name) => window.addEventListener(name, again, { passive: true }));
    return () => { clearTimeout(timer); events.forEach((name) => window.removeEventListener(name, again)); };
  }, [live, ready, visible, playing, held, whiteFrom]);

  // Plays like a video until the visitor takes over.
  useEffect(() => {
    film.current.auto = playing;
    if (!playing) return;
    started.current = true;
    let frame = 0, last = performance.now(), now = film.current.target, over = false;
    const run = (time: number) => {
      // Nobody waits on the white screen at the end.
      now += Math.min(0.05, (time - last) / 1000) * (now > whiteFrom + 0.18 ? 1.5 : speedAt?.(now) ?? PLAY_SPEED);
      last = time;
      goTo(Math.min(now, length), "auto");
      if (sound && now < whiteFrom) score.player.current?.follow(sound.secondsAt(now));
      if (now < length) frame = requestAnimationFrame(run); else { over = true; setPlaying(false); finish.current(); }
    };
    frame = requestAnimationFrame(run);
    const stop = () => setPlaying(false);
    const key = (e: KeyboardEvent) => { if (!["Tab", "Enter", " "].includes(e.key)) stop(); };
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("touchmove", stop, { passive: true });
    window.addEventListener("keydown", key);
    // The first touch while the sound waits only lets it in.
    // A press anywhere but on the pause button, "skip" and the scroll bar included, hands the page back.
    const press = (e: PointerEvent) => { const on = e.target as Element; if (!on.closest?.("[data-play]") && !(silent.current && section.current?.contains(on) && !on.closest("a, button"))) stop(); };
    window.addEventListener("pointerdown", press);
    return () => { if (over) score.player.current?.leave(); else score.player.current?.rest(); cancelAnimationFrame(frame); window.removeEventListener("wheel", stop); window.removeEventListener("touchmove", stop); window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", press); };
  }, [playing, length, whiteFrom, goTo, speedAt, sound, score.player]);

  /** From the first moment again, with sound. */
  const listen = () => { score.toggle(true); goTo(0, "auto"); film.current.target = film.current.now = 0; setHeld(false); setPlaying(false); requestAnimationFrame(() => requestAnimationFrame(() => setPlaying(true))); };

  return (
    <section
      ref={section}
      dir="rtl"
      aria-label={label}
      data-open={!live || ready}
      className={cn("relative", className)}
      style={{
        height: live ? `calc(${length} * var(--film-scene) + 100svh)` : "100svh",
        marginBottom: live ? `-${OVERLAP}svh` : undefined,
        ...bleed,
        "--foot": `${foot}px`,
      } as CSSProperties}
      onPointerMove={(e) => { film.current.pointer = { x: (e.clientX / window.innerWidth) * 2 - 1, y: (e.clientY / window.innerHeight) * 2 - 1 }; }}
    >
      <div className="sticky top-0 h-[100svh] min-h-[300px] overflow-hidden">
        {(!live || stillFor > 0) && <div className="absolute inset-0" aria-hidden>{still}</div>}
        {live && (
          <div className={cn("absolute inset-0 transition-opacity duration-300", ready ? "opacity-100" : "opacity-0")}>
            <Safe onFail={() => setBroken(true)}>
              <Suspense fallback={null}><Scene film={film} playing={visible} foot={foot} onReady={() => setTimeout(() => { film.current.open = true; setReady(true); }, Math.max(0, born.current + stillFor - performance.now()))} /></Suspense>
            </Safe>
          </div>
        )}
        <div ref={opening} className="film-caption film-intro pointer-events-none">{intro(live && held ? () => { setHeld(false); setPlaying(true); } : null, waiting ? listen : null)}</div>
        {live && scene > 0 && !ended && <div key={scene}>{caption(scene)}</div>}
        {live && (
          <div className={cn("film-player transition-opacity duration-300", ended && "pointer-events-none opacity-0", scene === 0 && "max-md:pointer-events-none max-md:opacity-0")}>
            <button data-play onClick={() => { setHeld(playing); setPlaying(!playing); }} aria-label={playing ? "وقّف العرض" : "شغّل العرض"} className="film-control">
              {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
            </button>
            {score.state && (waiting && scene > 0
              ? <button data-play onClick={listen} className="film-control w-auto gap-2 bg-white px-4 text-sm font-bold text-brand-dark hover:bg-brand-primary hover:text-white"><Volume2 className="h-4 w-4" /><span className="max-[359px]:sr-only"><span className="max-sm:sr-only">شغّل </span>بالصوت</span></button>
              : <button data-play onClick={() => (waiting ? listen() : score.toggle(score.state === "off"))} aria-label={score.state === "on" ? "اقفل الصوت" : "شغّل الصوت"} className="film-control">{score.state === "on" ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}</button>)}
            <div className="relative h-8 flex-1">
              <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 overflow-hidden rounded-full bg-current/35">
                <div ref={progress} className="h-full w-full origin-right bg-current" style={{ transform: "scaleX(0)" }} />
              </div>
              {chapters.map((chapter) => (
                <button key={chapter.at} onClick={() => { setPlaying(false); goTo(chapter.at); }} aria-label={chapter.label} title={chapter.label}
                  className="group absolute top-0 grid h-8 w-8 translate-x-1/2 place-items-center" style={{ right: `${(chapter.at / length) * 100}%` }}>
                  <span className="h-3 w-1 rounded-full bg-current transition-transform group-hover:scale-y-150" />
                </button>
              ))}
            </div>
            <button onClick={onSkip} className="film-control w-auto gap-2 px-4 text-sm font-bold">تخطّي <SkipForward className="h-4 w-4 -scale-x-100 fill-current" /></button>
          </div>
        )}
        <div ref={white} className="pointer-events-none absolute inset-0 bg-white opacity-0" />
      </div>
    </section>
  );
}

/** Posters are priced by size, so their own price is empty in the catalogue. */
export const priceText = (product: any) => (product.isGallery ? "150 - 250 ج.م" : `${Number(product.price).toLocaleString("en-US")} ج.م`);

/** The live product behind a picture in a scene. Titles repeat in the catalogue, pictures do not. */
export const productByPicture = (products: any[], drive: string) => products.find((p) => String(p.images?.main || "").includes(drive));
