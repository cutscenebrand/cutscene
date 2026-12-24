import { line } from "./walk";

/** The opening night of an order, worked out from the time alone, in metres and seconds. The cinema's front stands at z = 0 and the street runs towards +z. */
const clamp = (v: number) => Math.max(0, Math.min(1, v)), ease = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The lit arch every piece rides in, with its foot. */
export const ARCH = { w: 1.5, h: 2.35, foot: 0.12 };
/** When the doors open, when the first piece starts, how long each comes, shows itself and leaves, and the time from one to the next. */
export const DOORS_AT = 3.4, FIRST = 4.2, ENTER = 3.6, MOMENT = 1.9, LEAVE = 1.6, NEXT = 5;
const DEEP = -7, SPACE = 1.62;

/** How each piece comes out, no two alike: how far aside and how far turned, when it is `k` of its way. */
const COMING: ((k: number) => [aside: number, turn: number])[] = [
  (k) => [0, (1 - k) * Math.PI * 2],
  (k) => [Math.sin(k * Math.PI * 2) * 0.3, Math.sin(k * Math.PI * 2) * 0.55],
  (k) => [0, Math.PI * (1 - ease((k - 0.66) / 0.34))],
  (k) => [Math.sin(k * Math.PI) * -0.38, (1 - k) * -1.35],
  (k) => [0, (1 - k) ** 1.4 * -Math.PI * 4],
  (k) => [Math.sin(k * Math.PI) * 0.38, Math.sin(k * Math.PI * 3) * 0.4 * (1 - k)],
];

export interface Shot { z: number; y: number; /** Half the height of the picture, and its middle, both seen from one metre. */ half: number; mid: number }
export interface Star { shown: boolean; x: number; z: number; turn: number; /** 0 to 1 while it is alone in front. */ moment: number }

export function planNight(n: number, aspect: number, tall: boolean) {
  const board = tall ? 2.95 : 5.4, half = tall ? 0.554 : 0.4245, wide = half * aspect;
  // First the whole sign, then room for one piece from head to foot, at the end all of them and the sky.
  const z0 = Math.min(14, 2.5 + (board * 1.03) / wide), near = Math.max(1.86 / half, 1.14 / wide), end = FIRST + (n - 1) * NEXT + ENTER + MOMENT + (n === 1 ? 2.4 : 0);
  const half1 = tall ? 0.6 : 0.62, far = Math.max(tall ? 6.4 : 5, (n * SPACE * 0.5 + 0.1) / (half1 * aspect)), z1 = Math.max(z0 + 3, 7.5 + far), y0 = 1.9, y1 = 2.2, low = (y: number, d: number) => -y / d - 0.05;
  const keys = { z: line([[0, z0], [FIRST, z0 + 0.35], [end, z0 + 1], [end + 3.6, z1]]), y: line([[0, y0], [end, y0], [end + 3.6, y1]]), half: line([[0, half], [end, half], [end + 3.6, half1]]), mid: line([[0, ((tall ? 5.6 : 5) - y0) / (z0 - 2.2)], [1.6, ((tall ? 5.6 : 5) - y0) / (z0 - 2.2)], [FIRST + 1.6, low(y0, near) + half], [end, low(y0, near) + half], [end + 3.6, low(y1, far) + half1]]) };
  const shot = (t: number): Shot => ({ z: keys.z(t), y: keys.y(t), half: keys.half(t), mid: keys.mid(t) });
  // The last piece stays where it is and takes the middle. The others come back from the sides to their places, right to left.
  const middle = n >> 1, slot = (i: number) => (i === n - 1 ? middle : i < middle ? i : i + 1), placeOf = (i: number) => ((n - 1) / 2 - slot(i)) * SPACE;
  const star = (i: number, t: number): Star => {
    const s = t - FIRST - i * NEXT, last = i === n - 1, side = i % 2 ? 1 : -1, here = shot(t).z - near, back = (t - end - 0.5 - (last ? 0 : 0.9)) / 2.6, sway = 0.1 * Math.sin(t * 0.7 + i * 1.9);
    if (s < 0) return { shown: false, x: 0, z: DEEP, turn: 0, moment: 0 };
    if (back > 0) { const k = 1 - (1 - clamp(back)) ** 3, x = placeOf(i), from = last ? 0 : x + (x > 0 || (x === 0 && side > 0) ? 1 : -1) * (n * SPACE * 0.5 + 2.4); return { shown: true, x: mix(from, x, k), z: last ? mix(here, z1 - far, k) : z1 - far, turn: (1 - k) * (Math.PI * 2 * (x > 0 ? 1 : -1) + (last ? 0.3 * Math.sin((s - ENTER) * 1.5) : 0)) + sway * k, moment: 0 }; }
    if (s < ENTER) { const k = ease(s / ENTER), [x, turn] = COMING[i % COMING.length](k); return { shown: true, x, z: mix(DEEP, here, k), turn, moment: ease((s - ENTER + 0.5) / 0.5) }; }
    // It keeps turning gently while it is looked at.
    const alone = s - ENTER, gone = last ? 0 : ease((alone - MOMENT) / LEAVE);
    return { shown: gone < 1, x: side * gone * (near * wide + 1.4), z: here + gone * 0.3, turn: 0.3 * Math.sin(alone * 1.5) * (1 - gone) + side * gone * 0.9, moment: 1 - gone };
  };
  return { near, end, shot, star, /** Where the pieces stand at the end. */ row: z1 - far, last: shot(end + 4), wide };
}
export type Night = ReturnType<typeof planNight>;
