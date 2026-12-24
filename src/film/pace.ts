/** The rhythm of a film that plays by itself. All times are in seconds. Nobody stands still in it: the walk only slows down in front of a piece. */
export interface Pace {
  /** From the first picture, through the title, to the first piece. */
  open: number;
  /** From one piece to the next. A list is a pattern that repeats. */
  step: number | number[];
  /** 1 walks at one speed all the way, 0.35 takes its time at each piece and hurries in between. */
  flow?: number;
  /** From each stop past the last piece to the next. */
  end?: number;
}

const pick = (v: number | number[], i: number) => (Array.isArray(v) ? v[i % v.length] : v);
const ease = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Turns a rhythm into scenes per second at every point of a film with `pieces` stops after the title. */
export function speedOf(pace: Pace, pieces: number) {
  const flow = pace.flow ?? 0.6;
  const step = (f: number) => flow + (1 - flow) * 2 * Math.sin(Math.PI * f) ** 2, first = (f: number) => 0.3 + ease(0, 0.5, f) * (1.3 - 0.6 * f);
  // Makes the whole way last as long as it says, whatever its shape.
  const share = (wave: (f: number) => number) => { let sum = 0; for (let i = 0; i < 200; i++) sum += 1 / wave((i + 0.5) / 200) / 200; return sum; };
  const whole = share(step), entry = share(first);
  return (at: number) => {
    const from = Math.floor(at), f = at - from;
    return from < 1 ? (entry / pace.open) * first(f) : (whole / (from >= pieces ? pace.end ?? 2.6 : pick(pace.step, from - 1))) * step(f);
  };
}

/** Where the visitor is: always moving, a little slower at each stop. The eyes go with the feet: a turn of their own makes the picture rock. */
export const stroll = (u: number) => { const i = Math.floor(u), f = u - i; return i + f * 0.75 + f * f * f * (f * (6 * f - 15) + 10) * 0.25; };
