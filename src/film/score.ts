import { useCallback, useEffect, useRef, useState } from "react";
import { keepSound, soundOn } from "../lib/nightSound";

export interface Sound { src: string; /** Where in the sound a moment of the show is, in seconds. */ secondsAt: (at: number) => number }
/** `waiting`: wanted, but the browser allows no sound before the visitor's first touch. */
export type SoundState = "on" | "off" | "waiting";

/** Plays one recording along with a picture that may stop, jump or run a little slow. */
class Player {
  private gain: GainNode; private buffer?: AudioBuffer; private now?: { source: AudioBufferSourceNode; gain: GainNode }; private place = 0; private last = 0; private rate = 1;
  constructor(private ctx: AudioContext, file: ArrayBuffer, volume: number) {
    this.gain = ctx.createGain(); this.gain.gain.value = volume; this.gain.connect(ctx.destination);
    ctx.decodeAudioData(file).then((b) => { this.buffer = b; }).catch((error) => console.error("The show's sound could not be read:", error));
  }
  volume(to: number) { this.gain.gain.setTargetAtTime(to, this.ctx.currentTime, 0.08); }
  /** Called with every frame of a playing show. */
  follow(seconds: number) {
    const { ctx, buffer } = this; if (!buffer || ctx.state !== "running" || seconds > buffer.duration - 0.1) return;
    const t = ctx.currentTime, want = seconds + (ctx.outputLatency || ctx.baseLatency || 0);
    this.place += (t - this.last) * this.rate; this.last = t; const off = want - this.place;
    if (!this.now || Math.abs(off) > 0.12) {
      this.rest(0.12); const source = ctx.createBufferSource(), gain = ctx.createGain(); source.buffer = buffer; source.connect(gain).connect(this.gain);
      gain.gain.setValueAtTime(want < 0.3 ? 1 : 0, t); gain.gain.linearRampToValueAtTime(1, t + 0.18); source.start(t, want); this.now = { source, gain }; this.place = want; this.rate = 1; return;
    }
    // A little faster or slower brings both together again without a cut.
    const rate = Math.abs(off) < 0.025 ? 1 : 1 + Math.max(-0.05, Math.min(0.05, off * 0.5));
    if (Math.abs(rate - this.rate) > 0.002) { this.rate = rate; this.now.source.playbackRate.setValueAtTime(rate, t); }
  }
  rest(fade = 0.45) { if (!this.now) return; const { source, gain } = this.now, t = this.ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(0, t, fade / 4); source.stop(t + fade * 1.5); this.now = undefined; }
  /** Lets the end ring out. */
  leave() { this.now = undefined; }
}

/** The sound of a show: on by itself where the browser allows it, otherwise from the visitor's first touch. */
export function useScore(sound: Sound | undefined, ready: boolean) {
  const ctx = useRef<AudioContext | null>(null), player = useRef<Player | null>(null), [state, setState] = useState<SoundState>(() => (soundOn() ? "waiting" : "off")), wanted = useRef(state !== "off"), [usable, setUsable] = useState(false);
  const src = sound?.src;
  useEffect(() => {
    const Any = window.AudioContext ?? (window as any).webkitAudioContext;
    if (!src || !ready || !Any) return;
    let gone = false; const own: AudioContext = new Any(); ctx.current = own; setUsable(true);
    fetch(src).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); }).then((file) => { if (!gone) player.current = new Player(own, file, wanted.current ? 1 : 0); }).catch((error) => { console.error("The show's sound did not arrive:", error); if (!gone) setUsable(false); });
    const tell = () => !gone && wanted.current && setState(own.state === "running" ? "on" : "waiting"); own.addEventListener("statechange", tell); tell();
    const touch = () => { if (wanted.current && own.state !== "running" && !document.hidden) own.resume().catch(() => {}); }, hide = () => { (document.hidden ? own.suspend() : wanted.current ? own.resume() : Promise.resolve()).catch(() => {}); };
    const events = ["pointerup", "touchend", "keydown"]; events.forEach((e) => window.addEventListener(e, touch, { passive: true })); document.addEventListener("visibilitychange", hide);
    return () => { gone = true; events.forEach((e) => window.removeEventListener(e, touch)); document.removeEventListener("visibilitychange", hide); player.current?.rest(0.3); player.current = null; ctx.current = null; setTimeout(() => own.close().catch(() => {}), 500); };
  }, [src, ready]);
  const toggle = useCallback((on: boolean) => { wanted.current = on; keepSound(on); player.current?.volume(on ? 1 : 0); if (on) ctx.current?.resume().catch(() => {}); setState(on ? (ctx.current?.state === "running" ? "on" : "waiting") : "off"); }, []);
  return { state: usable ? state : null, toggle, player };
}
