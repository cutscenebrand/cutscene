import * as THREE from "three";

/**
 * The Cutscene cinema: street, foyer and hall, in metres. The visitor walks towards -z.
 * Only the building itself is here, without anything that needs a browser: the light on it is worked out once by
 * scripts/cinema/bake.ts and kept in public/film/cinema. Run that again after any change in this file.
 */
export type P3 = [number, number, number];
/** Four sets of lamps, each with a colour of its own while the film runs: warm bulbs, blue neon, digital signs, the film on the screen. */
export const LAMPS = 0, NEON = 1, SIGNS = 2, FILM = 3;
/** Brightest light the kept picture can hold. */
export const RANGE = 5;

/** How much light each surface throws back while the light is worked out. */
export const BOUNCE = { facade: 0.2, rib: 0.24, brass: 0.45, soffit: 0.6, paving: 0.2, asphalt: 0.06, carpet: 0.2, marble: 0.1, lacquer: 0.14, panel: 0.22, ceiling: 0.4, tray: 0.8, velvet: 0.14, hall: 0.09, acoustic: 0.14, black: 0.03 };
export type Surface = keyof typeof BOUNCE;

export interface Quad { surface: Surface; o: P3; u: P3; v: P3; w: number; h: number; /** Where its light is kept: x, y, width, height in points. */ box: [number, number, number, number]; dense: number }
export interface Solid { surface: Surface; geometry: THREE.BufferGeometry }
export interface Lamp { group: number; power: number; o: P3; u: P3; v: P3 }
/** Where something hangs. `turn` is around the upright, 0 faces the street. */
export interface Place { at: P3; turn: number; w: number; h: number }

export const ATLAS = 512;
const GUTTER = 1;

/** Everything that differs between an upright phone and a wide window. */
export const sizes = (tall: boolean) => ({
  tall,
  /** Half the marquee, half the door. */
  marquee: tall ? 2.95 : 5.4, door: tall ? 1.35 : 1.75,
  /** Half the foyer at its narrowest, how far the display walls step back, one bay, and how many. */
  half: tall ? 1.95 : 2.6, step: tall ? 0 : 1.5, bay: tall ? 2.35 : 3.1, bays: tall ? 8 : 6,
  high: 3.9, start: -1.5,
  /** Half the way into the hall. */
  portal: tall ? 1.2 : 1.5,
  hall: { half: tall ? 5.4 : 9.4, deep: 20, top: 6.6, low: -2.2 },
  /** The screen: half its width, its foot and its top. */
  screen: tall ? { half: 4.1, low: -0.75, high: 4.35 } : { half: 6.6, low: -0.75, high: 4.85 },
});
export type Sizes = ReturnType<typeof sizes>;
export const foyerEnd = (s: Sizes) => s.start - s.bays * s.bay - 1.3;
export const screenAt = (s: Sizes) => foyerEnd(s) - s.hall.deep + 0.7;
/** The hall's floor goes down in steps towards the screen. */ 
export const ROW = 1.12, FALL = 0.17, FIRST_ROW = 2.6, ROWS = 11;

export class House {
  quads: Quad[] = []; solids: Solid[] = []; lamps: Lamp[] = []; /** Only throws shadows while the light is worked out. */ blocks: { o: P3; u: P3; v: P3 }[] = [];
  bulbs: P3[] = []; /** The posters outside. */ posters: Place[] = []; /** What hangs along the way inside, by turns a garment and a poster: how far in, on which side, and its size. */ pieces: { z: number; side: number; w: number; h: number; y: number }[] = []; signs: Place[] = []; boards: Place[] = []; tubes: { at: P3; size: P3; turn: number }[] = [];
  readonly s: Sizes;
  constructor(s: Sizes) { this.s = s; }

  /** A flat piece from corner `o` along `u` and `v`; it faces u x v. */
  quad(surface: Surface, o: P3, u: P3, v: P3, dense = 10) { this.quads.push({ surface, o, u, v, w: Math.hypot(...u), h: Math.hypot(...v), box: [0, 0, 0, 0], dense }); }
  /** An upright wall from (ax, az) to (bx, bz). Going right it faces the street. */
  wall(surface: Surface, a: [number, number], b: [number, number], low: number, high: number, dense?: number) { this.quad(surface, [a[0], low, a[1]], [b[0] - a[0], 0, b[1] - a[1]], [0, high - low, 0], dense); }
  floor(surface: Surface, x0: number, x1: number, z0: number, z1: number, y = 0, dense?: number) { this.quad(surface, [x0, y, Math.max(z0, z1)], [x1 - x0, 0, 0], [0, 0, -Math.abs(z1 - z0)], dense); }
  roof(surface: Surface, x0: number, x1: number, z0: number, z1: number, y: number, dense?: number) { this.quad(surface, [x0, y, Math.min(z0, z1)], [x1 - x0, 0, 0], [0, 0, Math.abs(z1 - z0)], dense); }
  /** A box around its middle. `faces` leaves out sides nobody sees: l r b t (bottom, top) f k (front, back). */
  box(surface: Surface, [w, h, d]: P3, at: P3, turn = 0, faces = "lrbtfk", dense = 8) {
    const c = Math.cos(turn), s = Math.sin(turn), X: P3 = [c, 0, -s], Z: P3 = [s, 0, c], go = (x: number, y: number, z: number): P3 => [at[0] + X[0] * x + Z[0] * z, at[1] + y, at[2] + X[2] * x + Z[2] * z], times = (v: P3, k: number): P3 => [v[0] * k, v[1] * k, v[2] * k];
    const x = w / 2, y = h / 2, z = d / 2, side: Record<string, [P3, P3, P3]> = {
      f: [go(-x, -y, z), times(X, w), [0, h, 0]], k: [go(x, -y, -z), times(X, -w), [0, h, 0]], r: [go(x, -y, z), times(Z, -d), [0, h, 0]], l: [go(-x, -y, -z), times(Z, d), [0, h, 0]],
      t: [go(-x, y, z), times(X, w), times(Z, -d)], b: [go(-x, -y, -z), times(X, w), times(Z, d)],
    };
    for (const f of faces) this.quad(surface, ...side[f], dense);
  }
  solid(surface: Surface, geometry: THREE.BufferGeometry, at: P3 = [0, 0, 0], turn = 0) { this.solids.push({ surface, geometry: geometry.rotateY(turn).translate(...at) }); }
  lamp(group: number, power: number, o: P3, u: P3, v: P3) { this.lamps.push({ group, power, o, u, v }); }
  /** A lamp looking down, up, or along `turn`. */
  down(group: number, power: number, at: P3, w: number, d: number) { this.lamp(group, power, [at[0] - w / 2, at[1], at[2] - d / 2], [w, 0, 0], [0, 0, d]); }
  up(group: number, power: number, at: P3, w: number, d: number) { this.lamp(group, power, [at[0] - w / 2, at[1], at[2] + d / 2], [w, 0, 0], [0, 0, -d]); }
  face(group: number, power: number, at: P3, turn: number, w: number, h: number) { const c = Math.cos(turn), s = Math.sin(turn); this.lamp(group, power, [at[0] - (c * w) / 2, at[1] - h / 2, at[2] + (s * w) / 2], [c * w, 0, -s * w], [0, h, 0]); }

  /** Gives every piece its place in the light picture, tall ones first in rows. Returns the picture's height. */
  pack() {
    const list = this.quads.map((q) => { const w = Math.max(2, Math.min(ATLAS - 2 * GUTTER, Math.round(q.w * q.dense) + 1)), h = Math.max(2, Math.min(480, Math.round(q.h * q.dense) + 1)); return { q, w, h }; }).sort((a, b) => b.h - a.h || b.w - a.w);
    let x = 0, y = 0, row = 0;
    for (const { q, w, h } of list) { if (x + w + 2 * GUTTER > ATLAS) { x = 0; y += row; row = 0; } q.box = [x + GUTTER, y + GUTTER, w, h]; x += w + 2 * GUTTER; row = Math.max(row, h + 2 * GUTTER); }
    return Math.ceil((y + row) / 4) * 4;
  }
}

/** Half a round pillar with hollows running down it. */
const fluted = (r: number, h: number, flutes: number) => {
  const outline: THREE.Vector2[] = [], n = flutes * 6;
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI, k = r - Math.abs(Math.sin((i / n) * flutes * Math.PI)) * r * 0.13; outline.push(new THREE.Vector2(Math.cos(a) * k, Math.sin(a) * k)); }
  const p: number[] = [], index: number[] = [], rows = 7;
  for (let j = 0; j <= rows; j++) for (const q of outline) p.push(q.x, (h * j) / rows, q.y);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
};
/** Heavy cloth hanging in folds, `w` wide, gathered towards its middle at `tie`. */
const drape = (w: number, h: number, folds: number, tie: number) => {
  const nx = folds * 7, ny = 16, g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i) + 0.5, d = (y * h - tie) / (y * h > tie ? h - tie : tie), hold = 1 - 0.62 * Math.exp(-d * d * 5);
    p.setXYZ(i, x * w * hold, y * h, Math.sin((x + 0.5) * folds * Math.PI * 2) * 0.075 * (0.55 + 0.45 * hold) + 0.09);
  }
  g.computeVertexNormals(); return g;
};
/** A frame of four mitred bars with a rounded profile, facing the street. */
export const framed = (w: number, h: number, bar: number, deep: number) => {
  const profile = [[0, 0], [0, 0.55], [0.18, 0.92], [0.5, 1], [0.8, 0.8], [1, 0.35], [1, 0]], p: number[] = [], index: number[] = [], corner = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  corner.forEach((_, side) => {
    const base = p.length / 3;
    for (const c of [corner[side], corner[(side + 1) % 4]]) for (const [out, up] of profile) p.push(c[0] * (w / 2 + out * bar), c[1] * (h / 2 + out * bar), up * deep);
    for (let i = 0; i < profile.length - 1; i++) { const a = base + i, b = a + profile.length; index.push(a, a + 1, b, a + 1, b + 1, b); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index);
  const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
};

export function buildHouse(tall: boolean): House {
  const s = sizes(tall), H = new House(s), { marquee: M, door: D, half: X, step: S, bay: B, bays: N, high: C, start: Z0 } = s, out = X + S, end = foyerEnd(s), wide = tall ? 9 : 30, roof = tall ? 11 : 16;

  // ---- The street, and the front of the house.
  H.floor("asphalt", -wide, wide, 24, 4.4, 0, 5); H.floor("paving", -wide, wide, 4.4, 0, 0, 9);
  H.wall("facade", [-wide, 0], [-D - 0.25, 0], 0, roof, 6); H.wall("facade", [D + 0.25, 0], [wide, 0], 0, roof, 6); H.wall("facade", [-D - 0.25, 0], [D + 0.25, 0], 3.1, roof, 6);
  const tower = tall ? 1.15 : 2.1;
  for (let x = tower + 1.1; x < wide - 0.3; x += 0.46) for (const k of [-1, 1]) { const low = x < M + 0.2 ? 5.05 : x < M + 2.6 ? 0 : 0; if (low || x > M + 2.3) H.solid("rib", fluted(0.17, roof - 0.6 - low, 1), [k * x, low, 0]); }
  // A stepped tower behind the name, each step edged with neon.
  for (const [w, d, h] of [[tower + 0.85, 0.22, 9.3], [tower + 0.42, 0.44, 10.1], [tower, 0.66, 10.9]]) {
    H.box("facade", [w * 2, h - 4.9, d], [0, (h + 4.9) / 2, d / 2], 0, "lrtf", 7);
    for (const k of [-1, 1]) { H.tubes.push({ at: [k * (w - 0.05), (h + 4.9) / 2, d + 0.03], size: [0.035, h - 5.1, 0.035], turn: 0 }); H.face(NEON, 3.4, [k * (w + 0.05), (h + 4.9) / 2, d - 0.06], k * 1.2, 0.09, h - 5.1); }
  }
  // The marquee over the door: a digital board in front, bulbs all along its edges and underneath.
  const my = 4.25, mh = 1.3, md = 2.5;
  H.box("facade", [M * 2, mh, md], [0, my, md / 2], 0, "lrt", 7); H.wall("black", [-M, md], [M, md], my - mh / 2, my + mh / 2, 5); H.roof("soffit", -M, M, 0, md, my - mh / 2, 9);
  for (const y of [my - mh / 2 - 0.04, my + mh / 2 + 0.04]) { H.box("brass", [M * 2 + 0.16, 0.1, 0.1], [0, y, md + 0.05], 0, "lrbtf", 8); for (const k of [-1, 1]) H.box("brass", [0.1, 0.1, md], [k * (M + 0.05), y, md / 2], 0, "lrbtf", 8); }
  for (const k of [-1, 1]) { H.box("brass", [0.1, mh, 0.1], [k * (M + 0.02), my, md + 0.03], 0, "lrf"); H.face(NEON, 1.5, [k * (M + 0.03), my, md / 2], k * Math.PI / 2, md - 0.4, 0.12); H.tubes.push({ at: [k * (M + 0.03), my, md / 2], size: [0.03, 0.05, md - 0.4], turn: 0 }); }
  const step = tall ? 0.295 : 0.36, across = Math.floor((M * 2) / step);
  for (let i = 0; i <= across; i++) for (const y of [my - mh / 2 + 0.07, my + mh / 2 - 0.07]) H.bulbs.push([-M + 0.06 + (i * (M * 2 - 0.12)) / across, y, md + 0.05]);
  for (let x = -M + 0.35; x <= M - 0.3; x += tall ? 0.52 : 0.6) for (let z = 0.4; z < md; z += 0.55) H.bulbs.push([x, my - mh / 2 - 0.03, z]);
  H.boards.push({ at: [0, my, md + 0.035], turn: 0, w: M * 2 - 0.3, h: mh - 0.3 });
  H.down(LAMPS, 2.9, [0, my - mh / 2 - 0.02, md / 2], M * 2 - 0.4, md - 0.4); H.face(SIGNS, 2.2, [0, my, md + 0.06], 0, M * 2 - 0.3, mh - 0.3); H.face(LAMPS, 0.8, [0, my, md + 0.07], 0, M * 2, mh);
  // The name stands on the marquee and lights the wall behind it.
  H.face(LAMPS, 0.9, [0, 6.1, 1.25], Math.PI, tall ? 4.6 : 8.4, tall ? 1.9 : 1.1);
  // The way in: a brass surround, posters in lit cases on both sides, a rope along the carpet.
  for (const k of [-1, 1]) {
    H.box("brass", [0.25, 3.1, 0.5], [k * (D + 0.125), 1.55, 0], 0, "lrf", 10); H.solid("brass", new THREE.CylinderGeometry(0.05, 0.05, 3.05, 14, 6), [k * (D + 0.02), 1.55, 0.27]);
    const x = k * (D + (tall ? 0.98 : 1.55)), w = tall ? 0.82 : 1.2, h = w * 1.42; H.posters.push({ at: [x, 1.72, 0.11], turn: 0, w, h }); H.box("black", [w + 0.14, h + 0.14, 0.1], [x, 1.72, 0.05], 0, "lrbtf"); H.solid("brass", framed(w + 0.02, h + 0.02, 0.07, 0.09), [x, 1.72, 0.09]);
    if (!tall) { H.posters.push({ at: [x + k * 1.75, 1.72, 0.11], turn: 0, w, h }); H.box("black", [w + 0.14, h + 0.14, 0.1], [x + k * 1.75, 1.72, 0.05], 0, "lrbtf"); H.solid("brass", framed(w + 0.02, h + 0.02, 0.07, 0.09), [x + k * 1.75, 1.72, 0.09]); }
    const post = (z: number) => { H.solid("brass", new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.17, 0.02], [0.06, 0.05], [0.026, 0.1], [0.026, 0.88], [0.05, 0.9], [0.05, 0.93], [0.02, 0.95], [0.052, 1.0], [0, 1.05]].map(([r, y]) => new THREE.Vector2(r, y)), 16), [k * (D - 0.12), 0, z]); };
    const zs = [1.0, 2.75, 4.5, 6.25]; zs.forEach(post);
    zs.slice(1).forEach((z, i) => { const x = k * (D - 0.12), a = zs[i]; H.solid("velvet", new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0.9, a), new THREE.Vector3(x, 0.42, (a + z) / 2), new THREE.Vector3(x, 0.9, z)), 18, 0.03, 8)); });
  }
  H.box("brass", [D * 2 + 0.5, 0.22, 0.5], [0, 3.0, 0], 0, "bf", 10);
  // Carpet all the way from the street to the hall.
  const runner = tall ? 0.95 : 1.15; H.floor("carpet", -runner, runner, 7.6, 0, 0.014, 11);

  // ---- The foyer.
  H.floor("marble", -out, -runner, 0, end, 0, 12); H.floor("marble", runner, out, 0, end, 0, 12); H.floor("carpet", -runner, runner, 0, end, 0.014, 12);
  for (const k of [-1, 1]) { H.floor("brass", k * runner - 0.02, k * runner + 0.02, 0, end, 0.018, 6);
    const wall = (a: [number, number], b: [number, number], low: number, high: number, surface: Surface = "lacquer", dense?: number) => (k > 0 ? H.wall(surface, b, a, low, high, dense) : H.wall(surface, a, b, low, high, dense));
    // The inner side of the front, and the first corner.
    H.quad("lacquer", [k > 0 ? out : -D - 0.25, 0, -0.25], [-(out - D - 0.25), 0, 0], [0, C, 0], 8); wall([k * out, -0.25], [k * out, Z0], 0, C, "lacquer", 10);
    if (S) { for (let i = 0; i < N; i++) {
      // Each display wall is turned towards whoever comes in, and is lit from behind the one before it.
      const z = Z0 - i * B, a: [number, number] = [k * out, z], b: [number, number] = [k * X, z - B], turn = Math.atan2(-k * B, S), cx = k * (X + S / 2), cz = z - B / 2, nx = Math.sin(turn), nz = Math.cos(turn), on = (x: number, y: number, d: number): P3 => [cx + Math.cos(turn) * x + nx * d, y, cz - Math.sin(turn) * x + nz * d], long = Math.hypot(S, B);
      wall(a, b, 0, C, "lacquer", 15); H.wall("lacquer", k > 0 ? [k * X, z - B] : [k * out, z - B], k > 0 ? [k * out, z - B] : [k * X, z - B], 0, C, 4);
      H.box("brass", [long, 0.16, 0.03], on(0, 0.08, 0.015), turn, "tf", 8); H.box("brass", [long, 0.03, 0.03], on(0, 3.42, 0.015), turn, "btf", 8);
      H.solid("brass", new THREE.CylinderGeometry(0.045, 0.045, C, 14, 8), [k * X, C / 2, z - B]);
      H.face(NEON, 5.2, [k * (out - 0.09), C / 2, z - 0.05], turn, 0.1, C - 0.5); H.tubes.push({ at: [k * (out - 0.09), C / 2, z - 0.06], size: [0.035, C - 0.4, 0.035], turn: 0 });
      if ((k > 0 ? i % 3 !== 1 : i % 3 !== 2)) { const w = 2.3, h = 2.5; H.box("panel", [w, h, 0.02], on(0, 1.85, 0.01), turn, "f", 15); H.solid("brass", framed(w, h, 0.035, 0.05), on(0, 1.85, 0), turn); }
      else {
        const w = 1.5, h = 2.66, y = 1.75; H.signs.push({ at: on(0, y, 0.075), turn, w, h }); H.box("black", [w + 0.09, h + 0.09, 0.07], on(0, y, 0.035), turn, "lrbtf", 6); H.face(SIGNS, 1.5, on(0, y, 0.1), turn, w, h);
      }
    } } else {
      // A narrow foyer: flat walls with pillars and lamps, and everything hangs in the way of the eye.
      for (let i = 0; i < N; i++) {
        const z = Z0 - i * B, turn = (-k * Math.PI) / 2;
        wall([k * out, z], [k * out, z - B], 0, C, "lacquer", 13);
        H.box("panel", [B - 0.75, 2.5, 0.03], [k * (out - 0.015), 1.85, z - B / 2], turn, "lrbtf", 13); H.solid("brass", framed(B - 0.75, 2.5, 0.035, 0.05), [k * out, 1.85, z - B / 2], turn);
        H.solid("rib", fluted(0.15, C, 5), [k * out, 0, z - B], turn); H.box("brass", [0.4, 0.2, 0.2], [k * (out - 0.08), 0.1, z - B], turn, "lrtf", 8); H.box("brass", [0.4, 0.12, 0.2], [k * (out - 0.08), 3.5, z - B], turn, "lrbtf", 8);
        H.tubes.push({ at: [k * (out - 0.05), 1.85, z - 0.24], size: [0.035, 2.5, 0.035], turn: 0 }); H.face(NEON, 3.6, [k * (out - 0.07), 1.85, z - 0.24], turn, 0.08, 2.5);
      }
    }
    wall([k * out, Z0 - N * B], [k * out, end], 0, C, "lacquer", 9);
    // The ceiling: a low rim, and a bright tray above it lit from lamps nobody sees.
    H.roof("ceiling", k > 0 ? 1.15 : -out, k > 0 ? out : -1.15, -0.25, end, C, 9); H.wall("tray", k > 0 ? [1.5, end] : [-1.5, -0.25], k > 0 ? [1.5, -0.25] : [-1.5, end], C + 0.06, C + 0.62, 9); H.wall("brass", k > 0 ? [1.15, end] : [-1.15, -0.25], k > 0 ? [1.15, -0.25] : [-1.15, end], C - 0.02, C + 0.1, 5);
    H.floor("tray", k > 0 ? 1.15 : -1.5, k > 0 ? 1.5 : -1.15, -0.25, end, C + 0.08, 4); H.up(LAMPS, 3.4, [k * 1.34, C + 0.1, (end - 0.25) / 2], 0.14, -end - 0.6);
    for (let z = -0.6; z > end + 0.2; z -= tall ? 0.34 : 0.3) H.bulbs.push([k * 1.19, C - 0.045, z]);
    H.down(LAMPS, 1.5, [k * 1.19, C - 0.06, (end - 0.25) / 2], 0.07, -end - 0.6);
  }
  H.roof("tray", -1.5, 1.5, -0.25, end, C + 0.62, 8);
  // Digital boards across the way, above the heads.
  for (const f of tall ? [0.2, 0.62] : [0.3, 0.72]) { const w = tall ? 1.9 : 2.5, h = tall ? 0.72 : 0.86, z = Z0 - N * B * f, y = tall ? 3.28 : 3.3; H.boards.push({ at: [0, y, z + 0.06], turn: 0, w, h }); H.box("black", [w + 0.08, h + 0.08, 0.1], [0, y, z], 0, "lrbtfk", 6); H.face(SIGNS, 1.6, [0, y, z + 0.08], 0, w, h); for (const k of [-1, 1]) H.solid("brass", new THREE.CylinderGeometry(0.014, 0.014, 0.9, 8), [k * w * 0.4, y + h / 2 + 0.45, z]); }
  // The pieces hang in the way of the eye, left and right by turns. They move, so only their lamps are here.
  for (let i = 0; i < 9; i++) { const side = i % 2 ? -1 : 1, z = Z0 - 0.7 - i * 1.98, w = tall ? 1.15 : 1.44; H.pieces.push({ z, side, w, h: w * 1.42, y: tall ? 1.72 : 1.76 }); H.down(LAMPS, 5, [side * (tall ? 0.7 : 1.5), C - 0.05, z + 0.7], 0.3, 0.3); }

  // ---- The way into the hall, between two heavy curtains.
  const Q = s.portal, T = 3.05;
  for (const k of [-1, 1]) { H.wall("lacquer", k > 0 ? [Q, end] : [-out, end], k > 0 ? [out, end] : [-Q, end], 0, C, 11); H.box("brass", [0.14, T, 0.4], [k * (Q + 0.07), T / 2, end], 0, "lrf", 9); H.solid("velvet", drape(tall ? 0.95 : 1.15, T - 0.05, 6, 1.15), [k * (Q + (tall ? 0.1 : 0.28)), 0, end + 0.16]); H.solid("brass", new THREE.TorusGeometry(0.2, 0.022, 8, 24).rotateX(Math.PI / 2).scale(1.05, 1, 0.75), [k * (Q + (tall ? 0.1 : 0.28)), 1.15, end + 0.24]); }
  H.wall("lacquer", [-Q, end], [Q, end], T, C, 11); H.box("brass", [Q * 2 + 0.4, 0.14, 0.4], [0, T + 0.03, end], 0, "bf", 9);
  H.boards.push({ at: [0, 3.48, end + 0.06], turn: 0, w: tall ? 1.9 : 2.6, h: 0.5 }); H.box("black", [tall ? 1.98 : 2.68, 0.58, 0.05], [0, 3.48, end + 0.025], 0, "lrbtf", 6); H.face(SIGNS, 1.6, [0, 3.48, end + 0.08], 0, tall ? 1.9 : 2.6, 0.5);

  // ---- The hall.
  const h = s.hall, back = end - 0.2, front = end - h.deep, sc = s.screen, aisle = 0.95;
  H.quad("hall", [-Q, h.low, back], [-(h.half - Q), 0, 0], [0, h.top - h.low, 0], 4); H.quad("hall", [h.half, h.low, back], [-(h.half - Q), 0, 0], [0, h.top - h.low, 0], 4); H.quad("hall", [Q, T, back], [-Q * 2, 0, 0], [0, h.top - T, 0], 4);
  H.wall("hall", [-h.half, front], [h.half, front], h.low, h.top, 5); H.roof("hall", -h.half, h.half, back, front, h.top, 4);
  for (const k of [-1, 1]) {
    H.wall("hall", k > 0 ? [h.half, front] : [-h.half, back], k > 0 ? [h.half, back] : [-h.half, front], h.low, h.top, 5);
    for (let i = 0; i < 6; i++) { const z = back - 1.7 - i * 3.0; H.box("acoustic", [2.35, 3.9, 0.16], [k * (h.half - 0.08), 2.35, z], (-k * Math.PI) / 2, "lrbtf", 6);
      // Lamps between the panels, shining up and down the wall.
      const lz = z - 1.5; if (i < 5) { H.solid("brass", new THREE.CylinderGeometry(0.11, 0.07, 0.42, 14, 1, true), [k * (h.half - 0.16), 2.4, lz]); H.up(LAMPS, 11, [k * (h.half - 0.17), 2.63, lz], 0.15, 0.15); H.down(LAMPS, 11, [k * (h.half - 0.17), 2.17, lz], 0.15, 0.15); } }
  }
  // Steps with a strip of light in each, seats on both sides of the aisle.
  H.floor("carpet", -h.half, h.half, back + 0.2, back - 1.2, 0, 6);
  for (let i = 0; i <= ROWS; i++) { const y = -i * FALL, z = back - 1.2 - i * ROW, last = i === ROWS; H.floor("carpet", -h.half, h.half, z, last ? front : z - ROW, y, 6); if (!last) { for (const k of [-1, 1]) { H.face(LAMPS, 3, [k * aisle * 0.92, y + 0.05, z - ROW / 2], k * -Math.PI / 2, 0.3, 0.035); H.blocks.push({ o: [k > 0 ? aisle + 0.2 : -h.half + 0.5, y, z - 0.35], u: [h.half - aisle - 0.7, 0, 0], v: [0, 0.95, -0.2] }); } } }
  H.box("black", [sc.half * 2 + 0.5, sc.high - sc.low + 0.5, 0.1], [0, (sc.low + sc.high) / 2, screenAt(s) - 0.08], 0, "f", 3);
  H.face(FILM, 2.4, [0, (sc.low + sc.high) / 2, screenAt(s)], 0, sc.half * 2, sc.high - sc.low);
  // A stage under the screen, with its own row of lamps on the curtain.
  H.box("lacquer", [sc.half * 2 + 1.6, 0.85, 1.1], [0, h.low + 0.73, screenAt(s) + 0.5], 0, "lrtf", 6); H.up(LAMPS, 2.2, [0, h.low + 1.2, screenAt(s) + 0.95], sc.half * 2 + 1, 0.1);
  return H;
}
