/**
 * Makes the sound of the opening from its motion: every sound belongs to one thing that moves on the screen, is as loud as that moves fast, and stands where it is. Whatever stands still is silent.
 * node scripts/cinema/sound.ts <out.wav> [tall]     Run it for both shapes after any change in src/film/walk.ts, timing.ts or house.ts, then encode them as public/film/cinema/sound.aac and sound-tall.aac.
 */
import fs from "fs";
import { buildHouse } from "../../src/film/house.ts";
import { CUT, FILM_END, NAME, secondsAt, WHITE } from "../../src/film/timing.ts";
import { curtainOpen, depth, doorsOpen, drawnBack, FOV, intoLetter, letterOff, pageRate, pagesAt, pose, tanOf } from "../../src/film/walk.ts";

const tall = process.argv[3] === "tall", [WIDE, HIGH] = tall ? [390, 844] : [1440, 810];
const RATE = 48000, TAIL = 2.6, LONG = secondsAt(FILM_END) + TAIL, N = Math.ceil(LONG * RATE), { sin, exp, PI, max, min, abs, pow, tanh } = Math, TAU = PI * 2;
type Bus = [Float32Array, Float32Array];
const bus = (): Bus => [new Float32Array(N), new Float32Array(N)], dry = bus(), /** Sent to the long room. */ far = bus();
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, hiss = () => rnd() * 2 - 1;
const clamp = (v: number, a = 0, b = 1) => max(a, min(b, v)), step = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** A filter whose pitch may change with every sample. Returns low, band and high. */
function filter() { let a = 0, b = 0; return (x: number, hz: number, q = 0.7) => { const g = Math.tan(PI * min(hz, 21000) / RATE), k = 1 / q, h = (x - (g + k) * a - b) / (1 + g * (g + k)), band = g * h + a, low = g * band + b; a = g * h + band; b = g * band + low; return [low, band * k, h] as const; }; }

/** Writes a sound from `at` seconds on. `pan` goes from -1 (left) to 1, `room` is how much of it the hall answers. */
function put(at: number, seconds: number, gain: number, make: (t: number, k: number) => number, { pan = 0 as number | ((k: number) => number), room = 0.2, to = dry } = {}) {
  const from = Math.round(at * RATE), n = Math.round(seconds * RATE);
  for (let i = 0; i < n; i++) {
    const s = from + i; if (s < 0) { make(i / RATE, i / n); continue; } if (s >= N) break;
    const k = i / n, v = make(i / RATE, k) * gain * min(1, (n - i) / 200), p = typeof pan === "number" ? pan : pan(k), l = Math.cos((p + 1) * PI / 4) * 1.414, r = sin((p + 1) * PI / 4) * 1.414;
    to[0][s] += v * l; to[1][s] += v * r; far[0][s] += v * l * room; far[1][s] += v * r * room;
  }
}


// ---- What moves, a thousand times a second
const house = buildHouse(tall), z = depth(house.s, WIDE, HIGH), shape = WIDE / HIGH, tan = tanOf(tall ? FOV.tall : FOV.wide), FINE = 1000, steps = Math.ceil(LONG * FINE) + 2;
const place = new Float32Array(steps); { let u = 0; for (let i = 0; i < steps; i++) { while (u < FILM_END && secondsAt(u) < i / FINE) u += 0.0005; place[i] = u; } }
const at = secondsAt, v = (k: number) => at(CUT + (NAME - CUT) * k), inName = (u: number) => (u - CUT) / (NAME - CUT);
/** How fast a value of the show changes, per second. */
const speedOf = (value: (u: number) => number) => { const out = new Float32Array(steps); for (let i = 1; i < steps - 1; i++) out[i] = abs(value(place[i + 1]) - value(place[i - 1])) * FINE / 2; return smoothed(out); };
/** Without the little steps of the table. */
const smoothed = (x: Float32Array, n = 15) => { const out = new Float32Array(steps); let sum = 0; for (let i = 0; i < steps + n; i++) { sum += x[min(steps - 1, i)] - (i > 2 * n ? x[i - 2 * n - 1] : 0); if (i >= n) out[i - n] = sum / (2 * n + 1); } return out; };
const read = (x: Float32Array, t: number) => { const i = max(0, min(steps - 2, t * FINE)), n = Math.floor(i); return mix(x[n], x[n + 1], i - n); };

/** Air and cloth moved by something: the faster it goes, the louder and the brighter. `body` is how much of it is low. */
function moved(speed: Float32Array, most: number, gain: number, low: number, high: number, { pan, body = 0.5, flap = 0, room = 0.12, curve = 1.5 }: { pan?: Float32Array; body?: number; flap?: number; room?: number; curve?: number } = {}) {
  const f = filter(), g = filter(), h = filter(); let from = 0, to = steps - 1, w = rnd() * TAU, drift = 0; while (from < steps && speed[from] < most * 0.02) from++; while (to > from && speed[to] < most * 0.02) to--; if (from >= to) return;
  put(from / FINE, (to - from) / FINE, gain, (t) => { const k = clamp(read(speed, from / FINE + t) / most), e = pow(k, curve), hz = low * pow(high / low, k), x = hiss(); drift = drift * 0.9997 + hiss() * 0.03; w += TAU * (3 + 6 * k) * max(0, 1 + drift) / RATE; const beat = 1 - flap + flap * pow(0.5 + 0.5 * sin(w), 2) * 1.6; return (f(x, hz, 0.9)[1] * 0.8 + g(x, hz * 0.35, 0.7)[0] * body + h(x, hz * 2.4, 0.7)[1] * 0.18) * e * beat; }, { pan: pan ? (k) => read(pan, (from + (to - from) * k) / FINE) : 0, room });
}

const log: string[] = [];
// The first steps towards the house.
{ const s = speedOf(z), first = s.map((x, i) => x * step(0, 0.5, i / FINE) * (1 - step(0.7, 1.9, i / FINE))); moved(first, max(...first), 0.16, 140, 420, { body: 1, curve: 1.2 }); }
// Two leaves of glass slide into the walls.
{ const s = speedOf((u) => doorsOpen(z(u))), most = max(...s), open = place.map((u) => doorsOpen(z(u))); log.push(`doors ${(s.indexOf(most) / FINE).toFixed(2)}`); for (const side of [-1, 1]) moved(s, most, 0.42, 240, 760, { pan: open.map((x) => side * (0.15 + 0.6 * x)), body: 0.9, room: 0.25, curve: 1.1 }); }

// Each piece: how far its four corners travel over the screen. Shirts are cloth, posters are board and glass, and every one has its own weight.
const WEIGHT = [0.8, 1.12, 1, 1.3, 0.72, 0.92, 1.2, 1.42, 0.62], sweeps: { speed: Float32Array; pan: Float32Array }[] = house.pieces.map((p, n) => {
  const speed = new Float32Array(steps), pan = new Float32Array(steps); let was: number[] | null = null;
  for (let i = 0; i < steps; i++) {
    const cz = z(place[i]), d = cz - p.z; if (place[i] >= CUT || d > 9 || d < -0.5) { was = null; pan[i] = i ? pan[i - 1] : 0; continue; }
    const q = pose(house, n, shape, 0, d), now: number[] = []; let seen = false, x = 0;
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const far = cz - (q.z - sin(q.turn) * a * p.w / 2), X = (q.x + Math.cos(q.turn) * a * p.w / 2) / (max(far, 0.05) * tan * shape), Y = (q.y + b * p.h / 2 - 1.62) / (max(far, 0.05) * tan); if (abs(X) < 1 && far > 0.05) seen = true; const cx = clamp(X, -1.1, 1.1), cy = clamp(Y, -1.1, 1.1); now.push(cx * shape, cy); x += cx / 4; }
    if (was && seen) { let sum = 0; for (let j = 0; j < 8; j += 2) sum += Math.hypot(now[j] - was[j], now[j + 1] - was[j + 1]); speed[i] = sum / 4 * FINE; } was = now; pan[i] = x * 0.85;
  }
  return { speed: smoothed(speed, 25), pan: smoothed(pan, 25) };
});
/** Slow drifting makes no sound. */
const IDLE = tall ? 0.35 : 0.5, most = max(...sweeps.map((s) => max(...s.speed))) - IDLE;
sweeps.forEach(({ speed, pan }, n) => { let left = 0; /** What has gone past the ear dies away behind it instead of being cut off. */ const s = speed.map((x) => (left = max(max(0, x - IDLE), left * (1 - 1 / (0.07 * FINE))))), top = max(...s); log.push(`${n + 1}: ${(s.indexOf(top) / FINE).toFixed(2)}s x${(top / most).toFixed(2)}`); const cloth = n % 2 === 0, w = WEIGHT[n]; moved(s, mix(top, most, 0.25), cloth ? 1.15 : 0.8, (cloth ? 230 : 420) * w, (cloth ? 1150 : 2300) * w, { pan, body: cloth ? 0.9 : 0.45, flap: cloth ? 0.3 : 0, room: 0.16, curve: 1.25 }); });

// The curtain runs open to both sides.
{ const s = speedOf(curtainOpen), most = max(...s), open = place.map(curtainOpen); log.push(`curtain ${(s.indexOf(most) / FINE).toFixed(2)}`); for (const side of [-1, 1]) moved(s, most, 0.55, 320, 1500, { pan: open.map((x) => side * (0.1 + 0.75 * x)), flap: 0.22, body: 0.7, room: 0.3, curve: 1.1 }); }

// The middle row of pages on the screen: one sheet turns, one sheet is heard, and it lands when the picture lands.
{ let last = 0, count = 0; const turn = (i: number) => pagesAt(place[i], tall); for (let i = 1; i < steps && place[i] < CUT + 0.3; i++) {
  const n = Math.floor(turn(i) - 0.86); if (n === last) continue; last = n; const u = place[i], loud = curtainOpen(u) * (1 - 0.55 * step(CUT, CUT + 0.3, u)) * (0.75 + 0.25 * rnd()); if (loud < 0.15) continue; count++;
  // It bends for as long as it is seen to.
  const long = 0.5 / pageRate(u, tall), f = filter(), g = filter(), hz = 1250 + rnd() * 900, seconds = long + 0.05; put(i / FINE - long, seconds, 0.55 * loud, (t) => { const k = t / long, x = hiss(); return k < 1 ? f(x, hz * (0.8 + k), 0.9)[1] * pow(k, 2.2) * 0.5 : (g(x, hz * 1.25, 0.8)[1] + x * 0.03) * exp(-(t - long) / 0.011) * 1.15; }, { pan: (rnd() - 0.5) * 0.3, room: 0.12 }); }
  log.push(`pages ${count}`); }

/** A deep, short blow without a tone after it. */
const blow = (t0: number, gain: number, hz: number, fall: number, room: number) => { let ph = 0; const f = filter(); put(t0, fall * 7, gain, (t) => { ph += TAU * (hz + hz * 2.2 * exp(-t / 0.03)) / RATE; return tanh(sin(ph) * exp(-t / fall) * 1.6) * 0.85 + f(hiss(), 200 + 1500 * exp(-t / 0.04), 0.7)[0] * exp(-t / 0.05) * 0.7; }, { room }); };
// Into the screen, and back from between the letters: as fast as the eye draws away from them.
blow(at(CUT), 0.55, 48, 0.24, 0.3); { const s = speedOf((u) => (u < CUT ? 0 : drawnBack(inName(u)))).map((x, i) => (i / FINE < at(CUT) + 0.02 ? 0 : x * step(at(CUT), at(CUT) + 0.12, i / FINE))); moved(s, max(...s), 0.55, 160, 1100, { body: 0.9, room: 0.25, curve: 1.7 }); }
// Letter after letter comes to rest in its line, softly, the last one a little firmer.
for (let i = 0; i < 8; i++) { let k = 0; while (letterOff(k, i) > 0.04) k += 0.001; const f = filter(), g = filter(), hz = [520, 610, 470, 690, 560, 740, 500, 380][i], end = i === 7; put(v(k), 0.12, end ? 0.95 : 0.6, (t) => { const x = hiss(); return f(x, hz, 3)[1] * exp(-t / (end ? 0.022 : 0.011)) + g(x, hz * 4.2, 1.2)[1] * exp(-t / 0.004) * 0.35; }, { pan: (i - 3.5) / 5, room: 0.2 }); if (!i || end) log.push(`letter ${v(k).toFixed(2)}`); }
// The name stands. The one big moment.
blow(at(NAME), 0.85, 44, 0.42, 0.5);
// Through the letter: slowly, then all at once, and it opens into the light.
{ const near = (u: number) => Math.log(mix(12, 0.14, 1 - (1 - intoLetter(u, WHITE)) ** 1.6)), s = speedOf(near), most = max(...s); log.push(`through ${(s.indexOf(most) / FINE).toFixed(2)}`); moved(s, most, 0.75, 170, 1900, { body: 0.8, room: 0.35, curve: 1.2 }); }

// ---- The room: every sound sent to it comes back from its walls
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const half = len >> 1, c = new Float64Array(half), s = new Float64Array(half); for (let k = 0; k < half; k++) { c[k] = Math.cos(-TAU * k / len); s[k] = sin(-TAU * k / len); } for (let i = 0; i < n; i += len) for (let k = 0; k < half; k++) { const a = i + k, b = a + half, x = re[b] * c[k] - im[b] * s[k], y = re[b] * s[k] + im[b] * c[k]; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
function answer(x: Float32Array) {
  const size = 1 << Math.ceil(Math.log2(N + RATE * 3)), a = new Float64Array(size), ai = new Float64Array(size), b = new Float64Array(size), bi = new Float64Array(size), f = filter(), low = filter(), high = filter(); for (let i = 0; i < N; i++) a[i] = high(x[i], 210, 0.7)[2];
  let power = 0; for (let i = 0; i < RATE * 2.8; i++) { const t = i / RATE; if (t < 0.018) continue; const w = low(f(hiss(), 7500 * exp(-t / 0.7) + 700, 0.6)[0], 130, 0.7)[2] * exp(-t / 0.52) * min(1, (t - 0.018) / 0.03); b[i] = w; power += w * w; }
  for (const [t, g] of [[0.021, 0.3], [0.034, -0.24], [0.047, 0.2], [0.071, -0.15]]) b[Math.round((t + rnd() * 0.004) * RATE)] += g * Math.sqrt(power) * 0.5; const even = 1 / Math.sqrt(power);
  fft(a, ai); fft(b, bi); for (let i = 0; i < size; i++) { const x1 = a[i] * b[i] - ai[i] * bi[i], y1 = a[i] * bi[i] + ai[i] * b[i]; a[i] = x1; ai[i] = -y1; } fft(a, ai); return Float32Array.from({ length: N }, (_, i) => (a[i] / size) * even);
}
const wet = far.map(answer) as Bus;

// ---- Together
const out = bus(), cut = [filter(), filter()];
for (let i = 0; i < N; i++) { const fade = min(1, (N - i) / (RATE * 1.4)); for (const c of [0, 1] as const) out[c][i] = cut[c](dry[c][i] + wet[c][i] * 0.35, 34, 0.7)[2] * fade; }
{ // A limiter that looks 4 ms ahead.
  const drive = 0.86, most = 0.86, ahead = Math.round(0.004 * RATE), need = new Float32Array(N); for (let i = 0; i < N; i++) { const p = max(abs(out[0][i]), abs(out[1][i])) * drive; need[i] = p > most ? most / p : 1; }
  let g = 1; const q: number[] = []; let first = 0; for (let i = 0; i < N; i++) { const j = i + ahead; if (j < N) { while (q.length > first && need[q[q.length - 1]] >= need[j]) q.pop(); q.push(j); } while (first < q.length && q[first] < i) first++; const goal = first < q.length ? need[q[first]] : 1; g = goal < g ? max(goal, g - (g - goal) * 0.03 - 0.0005) : g + (1 - g) * 0.0002; for (const c of out) { const x = c[i] * drive * min(g, need[i] * 1.02); c[i] = max(-0.89, min(0.89, x)); } }
}
const wav = Buffer.alloc(44 + N * 4); wav.write("RIFF", 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { wav.writeInt16LE(Math.round(out[0][i] * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(out[1][i] * 32767), 46 + i * 4); }
fs.writeFileSync(process.argv[2], wav);
console.log(`${tall ? "tall" : "wide"} ${LONG.toFixed(2)} s | ${log.join(" | ")}`);
