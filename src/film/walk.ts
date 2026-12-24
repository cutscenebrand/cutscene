import { COMES, CUT, DOORS, FILM_END, NAME, PORTAL, speedAt, STANDS } from "./timing.ts";
import { foyerEnd, type House, screenAt, type Sizes } from "./house.ts";

/** Everything that moves in the opening, worked out from the place in the show alone. The picture and scripts/cinema/sound.ts both read it, so they cannot drift apart. */
const mix = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const FOV = { wide: 46, tall: 58 }, /** How far from its front the building is first seen. */ FAR = { wide: 14.2, tall: 13.6 };
export const tanOf = (fov: number) => Math.tan((fov * Math.PI) / 360);

/** A line through points that never turns back between them: [at, value]. */
export function line(keys: [number, number][]) {
  const n = keys.length, d = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0])), m = keys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (x: number) => {
    if (x <= keys[0][0]) return keys[0][1]; if (x >= keys[n - 1][0]) return keys[n - 1][1]; let i = 0; while (x > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (x - keys[i][0]) / h, t2 = t * t, t3 = t2 * t; return keys[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + keys[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

/** How far down the way the visitor is, in a window of this size. */
export function depth(s: Sizes, w: number, h: number) {
  const { screen, tall } = s, end = foyerEnd(s), far = screenAt(s), fills = Math.min((screen.high - screen.low) / 2, (screen.half * h) / w) / tanOf(tall ? FOV.tall : FOV.wide);
  return line([[0, tall ? FAR.tall : FAR.wide], [DOORS, 2.2], [PORTAL, end + 0.4], [CUT, far + fills * 0.96], [NAME, far + 0.5]]);
}
/** How far the glass doors stand open, and the curtain. */
export const doorsOpen = (z: number) => 1 - smooth(3.4, 8.4, z), curtainOpen = (u: number) => smooth(PORTAL - 0.3, PORTAL + 0.35, u);

/** How each piece in the foyer enters and leaves, no two alike. */
interface Move { /** Swings in on its outer edge like a door, from this angle. */ door?: number; /** Comes across from the other side, 1 is all the way. */ cross?: number; /** Let down from the ceiling. */ down?: number; /** Turns around itself, by this angle. */ spin?: number; /** Waits further back, in metres. */ back?: number; /** Leaves upwards. */ lift?: number; /** Turns away as it leaves. */ away?: number }
export const MOVES: Move[] = [{ door: 1.45 }, { cross: 1 }, { down: 1, away: 0.8 }, { spin: Math.PI * 2 }, { back: 1.2, lift: 1 }, { door: -1.45 }, { down: 1, spin: 1.5 }, { cross: 1, spin: -Math.PI * 2 }, { cross: 0.5, back: 1.2, away: 0.9 }];
/** Where piece `n` hangs and how it is turned, seen from `d` metres in front of it. It faces the visitor once it has come, and moves aside for them. */
export function pose(house: House, n: number, shape: number, camX: number, d: number) {
  const { w, h, side, z, y } = house.pieces[n], { tall, high } = house.s, { door = 0, cross = 0, down = 0, spin = 0, back = 0, lift = 0, away = 0 } = MOVES[n];
  // As far to the side as this window can show the whole piece from `near` metres.
  const past = w / 2 + 0.92, near = tall ? 4.3 : 3.1, seen = Math.max(0.16, Math.min(past, near * tanOf(tall ? FOV.tall : FOV.wide) * shape - w / 2 - 0.1));
  const coming = smooth(STANDS, COMES, d), going = 1 - smooth(0.1, near * 0.6, d), hinge = door * coming * side, room = high - y - h / 2 - 0.12, x = side * mix(past, seen, smooth(near * 0.3, near * 1.05, d)), face = Math.max(-0.6, Math.min(0.6, Math.atan2(camX - x, Math.max(d, 0.8)) * 0.85));
  return { x: x * (1 - 2 * cross * coming) + side * (w / 2) * (1 - Math.cos(hinge)), y: y + room * (down * coming + lift * going), z: z - back * coming + side * (w / 2) * Math.sin(hinge), turn: face * (1 - coming) + hinge + side * (spin * coming + away * going) };
}

/** How many pages have gone by on the screen: slowly while the curtain opens, quickest when they fill the window, calmer inside the letters. */
export const pageRate = (u: number, tall: boolean) => mix(mix(1.5, tall ? 3.5 : 4.3, smooth(PORTAL, CUT - 0.05, u)), 2.6, smooth(CUT + 0.25, NAME, u));
const STEP = 0.005, turned = [false, true].map((tall) => { const sum = [0]; for (let u = 0; u < FILM_END + 0.1; u += STEP) sum.push(sum[sum.length - 1] + (pageRate(u + STEP / 2, tall) * STEP) / speedAt(u + STEP / 2)); return sum; });
export const pagesAt = (u: number, tall: boolean) => { const sum = turned[Number(tall)], i = Math.max(0, Math.min(sum.length - 1.001, u / STEP)), n = Math.floor(i); return mix(sum[n], sum[n + 1], i - n); };

/** The name: how far back the visitor has drawn from between its letters, how far through the T they are, and how far letter `i` still is from its place. */
export const drawnBack = (v: number) => 1 - (1 - Math.max(0, Math.min(1, v))) ** 2.1, intoLetter = (u: number, white: number) => { const t = smooth(NAME + 0.16, white, u); return t * t * (3 - 2 * t); }, letterOff = (v: number, i: number) => 1 - smooth(0.05 + i * 0.03, 0.7 + i * 0.03, v);
