import { useEffect, useRef, useState, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { prepare } from "./Cinema";
import type { FilmState } from "./FilmStage";

/** Shows the hand cursor over things in a scene that can be opened. */
export const useHover = () => {
  const [on, set] = useState(false);
  useEffect(() => {
    document.body.style.cursor = on ? "pointer" : "";
    return () => { document.body.style.cursor = ""; };
  }, [on]);
  return { onPointerOver: () => set(true), onPointerOut: () => set(false) };
};

/** Loads a picture and unpacks it beside the page's own work, so hanging it up does not hold a frame. */
export class PictureLoader extends THREE.TextureLoader {
  load(url: string, onLoad?: (t: THREE.Texture<HTMLImageElement>) => void, onProgress?: (e: ProgressEvent) => void, onError?: (e: unknown) => void) {
    return super.load(url, (t) => { t.image.decode().catch(() => {}).then(() => onLoad?.(t)); }, onProgress, onError);
  }
}

/** Seconds since the scene came on screen. Call it once a frame. A slow frame does not skip the opening moves. */
export const useAge = (film: MutableRefObject<FilmState>) => {
  const age = useRef(0);
  return (delta: number) => (film.current.open ? (age.current += Math.min(delta, 0.05)) : 0);
};

/** Lowers the resolution a step at a time until the scene runs smoothly on this device. */
export function Pace({ onSlow }: { onSlow: (dpr: number) => void }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const seen = useRef({ frames: 0, time: 0, steps: 0 });
  useFrame((_, delta) => {
    const s = seen.current;
    if (s.steps === 4 || delta > 0.25) return;
    s.frames++;
    if (s.frames <= 40) return; // the first frames build shaders, or new buffers after a step
    s.time += delta;
    if (s.frames < 110) return;
    const slow = s.time / 70 > 0.0178 && dpr > 0.82;
    s.frames = s.time = 0;
    if (slow) { s.steps++; onSlow(Math.max(0.82, dpr > 1.2 ? 1 : dpr * 0.86)); }
  });
  return null;
}

/** Tells the page that the first frames are on screen. Mounts only after the things beside it have loaded. */
export function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0), built = useRef(false);
  useFrame(({ gl, scene, camera }) => {
    // Prepares every material now, hidden ones too, so nothing stutters later on the walk.
    if (++frames.current === 1) prepare(gl, scene, camera).then(() => { built.current = true; frames.current = 1; });
    if (!built.current) return;
    if (frames.current === 3) onReady();
  });
  return null;
}
