import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildLetters } from "../film/Title3D";
import { NOISE, noiseMap } from "../film/snow";
import { later } from "./slices";

/** Tools for building a film's place out of plain shapes. One unit is about 40 cm: a shirt is 2.6 wide, a door 5 tall. */

export type V3 = [number, number, number];
type Paint = THREE.ColorRepresentation;

/** What moving things in a place know about the current frame. */
export interface Moment {
  t: number;
  dt: number;
  /** Where the camera is, in scenes. */
  u: number;
  /** Seconds since the place came on screen. */
  age: number;
  px: number;
  py: number;
  camera: THREE.PerspectiveCamera;
}

export const hash = (n: number) => { const s = Math.sin(n * 91.345 + 3.7) * 47453.5453; return s - Math.floor(s); };
export const between = (a: number, b: number, n: number) => a + (b - a) * hash(n);
export const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
/** The values the noise runs between, worked out once for each size: textures ask for the same few thousands of times over. */
const grids = new Map<number, Float64Array>();
const gridOf = (p: number, q: number) => {
  let grid = grids.get(p * 4096 + q);
  if (!grid) { grid = new Float64Array(p * q); for (let b = 0; b < q; b++) for (let a = 0; a < p; a++) grid[b * p + a] = hash(a * 1.37 + b * 57.31 + p); grids.set(p * 4096 + q, grid); }
  return grid;
};
/** Even noise that repeats every `p` steps, so textures have no seams. `p` and `q` are whole numbers. */
const tiled = (x: number, y: number, p: number, q = p) => {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), grid = gridOf(p, q);
  const l = ((X % p) + p) % p, r = l + 1 === p ? 0 : l + 1, lo = (((Y % q) + q) % q) * p, hi = lo + p === p * q ? 0 : lo + p;
  return (grid[lo + l] * (1 - u) + grid[lo + r] * u) * (1 - v) + (grid[hi + l] * (1 - u) + grid[hi + r] * u) * v;
};
const cloudy = (u: number, v: number, p: number) => tiled(u * p, v * p, p) * 0.5 + tiled(u * p * 2, v * p * 2, p * 2) * 0.28 + tiled(u * p * 5, v * p * 5, p * 5) * 0.22;

/** Drops, bounces twice and settles. 1 is up in the air, 0 is standing. */
export const landing = (t: number) => {
  if (t >= 1) return 0;
  if (t <= 0) return 1;
  if (t < 0.45) return 1 - (t / 0.45) ** 2;
  const u = (t - 0.45) / 0.55;
  return Math.abs(Math.sin(u * Math.PI * 2)) * 0.13 * (1 - u) ** 2;
};

/** Large soft patches and fine grain in the place's own measure, so a wall or a road is never the same tile again and again. */
function weathered(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (shader) => {
    shader.uniforms.noiseMap = { value: noiseMap };
    shader.vertexShader = `varying vec3 vPlace;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      vec4 place = vec4(position, 1.0);
      #ifdef USE_INSTANCING
        place = instanceMatrix * place;
      #endif
      // Measured on the thing itself, so a door that opens keeps its own marks.
      vPlace = place.xyz * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));`);
    shader.fragmentShader = `varying vec3 vPlace; float vWorn; ${NOISE}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 wa = vPlace.xz + vPlace.y * vec2(0.71, 0.53), wb = vPlace.xy + vPlace.z * vec2(0.37, 0.83);
        vWorn = noise2(wa * 0.31) * 0.5 + noise2(wb * 0.83 + 7.0) * 0.32 + noise2(wa * 2.3 + 3.0) * 0.18;
        float fine = noise2(wa * 31.0) * 0.5 + noise2(wb * 37.0 + 5.0) * 0.5;
        diffuseColor.rgb *= (0.72 + 0.56 * vWorn) * mix(1.0, 0.86 + 0.28 * fine, smoothstep(16.0, 5.0, vViewPosition.z));`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor * (0.78 + 0.44 * vWorn), 0.05, 1.0);");
  };
  return m;
}

/** The corners of a worn box, as signs, and the face each belongs to. They are the same for every size, so they are found once. */
const WORN = (() => {
  const b = 0.1, half = [1, 1, 1], at: number[] = [], faces: number[] = [];
  // Each corner has three points, one on every face that meets there.
  const point = (s: number[], face: number) => { at.push(...s); faces.push(face); };
  const tri = (list: [number[], number][], out: number[]) => {
    const spot = ([s, face]: [number[], number]) => half.map((v, i) => s[i] * (i === face ? v : v - b)), [a, c, e] = list.map(spot);
    const u = c.map((v, i) => v - a[i]), v = e.map((x, i) => x - a[i]), way = (u[1] * v[2] - u[2] * v[1]) * out[0] + (u[2] * v[0] - u[0] * v[2]) * out[1] + (u[0] * v[1] - u[1] * v[0]) * out[2];
    for (const [s, face] of way > 0 ? list : [list[0], list[2], list[1]]) point(s, face);
  };
  const quad = (a: [number[], number], c: [number[], number], e: [number[], number], f: [number[], number], out: number[]) => { tri([a, c, e], out); tri([a, e, f], out); };
  const sign = (i: number, a: number, j: number, c: number, k: number, e: number) => { const s = [0, 0, 0]; s[i] = a; s[j] = c; s[k] = e; return s; };
  for (let i = 0; i < 3; i++) {
    const j = (i + 1) % 3, k = (i + 2) % 3;
    for (const a of [-1, 1]) {
      quad([sign(i, a, j, -1, k, -1), i], [sign(i, a, j, 1, k, -1), i], [sign(i, a, j, 1, k, 1), i], [sign(i, a, j, -1, k, 1), i], sign(i, a, j, 0, k, 0));
      for (const c of [-1, 1]) { const lo = sign(i, a, j, c, k, -1), hi = sign(i, a, j, c, k, 1); quad([lo, i], [hi, i], [hi, j], [lo, j], sign(i, a, j, c, k, 0)); }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z]; tri([[s, 0], [s, 1], [s, 2]], s); }
  return { at, faces };
})();
/** A box whose edges are a little worn, so they catch the light. */
function worn(w: number, h: number, d: number) {
  const b = Math.min(0.05, Math.min(w, h, d) * 0.16), half = [w / 2, h / 2, d / 2], { at, faces } = WORN, p = new Float32Array(at.length), n = new Float32Array(at.length);
  for (let i = 0; i < at.length; i++) { const face = faces[(i / 3) | 0] === i % 3; p[i] = at[i] * (half[i % 3] - (face ? 0 : b)); n[i] = face ? at[i] : 0; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.BufferAttribute(n, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(faces.length * 2), 2));
  return g;
}

/** Linear light to the 0..255 of a screen, looked up instead of worked out for every point. */
const SCREEN = Float32Array.from({ length: 4097 }, (_, i) => { const v = i / 4096; return 255 * (v < 0.0031308 ? v * 12.92 : 1.055 * v ** 0.41666 - 0.055); });
const toScreen = (v: number) => SCREEN[v > 1 ? 4096 : v > 0 ? (v * 4096 + 0.5) | 0 : 0];

/** Paints a repeating surface: `at` gives brightness (1 = the colour itself) and height for each point. `size` is how many units one repeat covers. */
function surface(size: number, at: (u: number, v: number) => [light: number, height: number], look: THREE.MeshStandardMaterialParameters, bump: number, second?: { color: Paint; at: (u: number, v: number) => number }) {
  const N = 256, base = new THREE.Color(look.color ?? "#fff"), other = new THREE.Color(second?.color ?? "#fff");
  const sheet = () => { const canvas = document.createElement("canvas"); canvas.width = canvas.height = N; const g = canvas.getContext("2d")!; return { canvas, g, data: g.createImageData(N, N) }; };
  const color = sheet(), height = sheet(), a = color.data.data, b = height.data.data;
  const map = [color, height].map((s) => { const t = new THREE.CanvasTexture(s.canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / size, 1 / size); t.anisotropy = 4; return t; });
  map[0].colorSpace = THREE.SRGBColorSpace;
  later((function* () {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const u = x / N, v = y / N, i = (y * N + x) * 4, [light, h] = at(u, v), k = second ? Math.min(1, Math.max(0, second.at(u, v))) : 0;
        a[i] = toScreen((base.r + (other.r - base.r) * k) * light); a[i + 1] = toScreen((base.g + (other.g - base.g) * k) * light); a[i + 2] = toScreen((base.b + (other.b - base.b) * k) * light);
        b[i] = b[i + 1] = b[i + 2] = h * 255; a[i + 3] = b[i + 3] = 255;
      }
      if (y % 8 === 7) yield;
    }
    [color, height].forEach((s, i) => { s.g.putImageData(s.data, 0, 0); map[i].needsUpdate = true; });
  })());
  return weathered(new THREE.MeshStandardMaterial({ roughness: 0.92, ...look, color: "#fff", map: map[0], bumpMap: map[1], bumpScale: bump }));
}

type Look = Omit<THREE.MeshStandardMaterialParameters, "color">;
/** Plaster, concrete, sand, asphalt. `grain` is how uneven the colour is; `stain` adds large patches of a second colour. */
export const rough = (color: Paint, { grain = 0.4, size = 6, bump = 2, stain, ...look }: Look & { grain?: number; size?: number; bump?: number; stain?: Paint } = {}) =>
  surface(size, (u, v) => { const n = cloudy(u, v, 6), fine = tiled(u * 90, v * 90, 90); return [1 - grain * 0.55 + grain * (n * 0.8 + fine * 0.3), n * 0.6 + fine * 0.4]; }, { color, ...look }, bump,
    stain === undefined ? undefined : { color: stain, at: (u, v) => THREE.MathUtils.smoothstep(cloudy(u + 0.37, v + 0.11, 4), 0.46, 0.66) });

export const brick = (color: Paint, mortar: Paint, { size = 3.2, ...look }: Look & { size?: number } = {}) => {
  const rows = 12, cols = 4, gap = 0.06;
  const cell = (u: number, v: number) => { const y = v * rows, row = Math.floor(y), x = u * cols + (row % 2) * 0.5, col = Math.floor(x) % cols; return { fx: x - Math.floor(x), fy: y - row, id: row * 31 + col }; };
  const joint = (u: number, v: number) => { const { fx, fy } = cell(u, v), wob = tiled(u * 40, v * 40, 40) * 0.05; const e = Math.min(Math.min(fx, 1 - fx) * 2.6, Math.min(fy, 1 - fy)) - wob; return 1 - THREE.MathUtils.smoothstep(e, gap * 0.4, gap * 1.8); };
  return surface(size, (u, v) => { const { id } = cell(u, v), n = cloudy(u, v, 9); return [0.62 + hash(id) * 0.42 + n * 0.28 - 0.1, (1 - joint(u, v)) * 0.75 + n * 0.25]; }, { color, ...look }, 5, { color: mortar, at: joint });
};

export const planks = (color: Paint, { size = 3, boards = 4, ...look }: Look & { size?: number; boards?: number } = {}) =>
  surface(size, (u, v) => {
    const x = u * boards, b = Math.floor(x), f = x - b, grain = tiled(u * 60 + tiled(u * 6, v * 2, 6, 2) * 5, v * 3, 60, 3), edge = THREE.MathUtils.smoothstep(Math.min(f, 1 - f), 0, 0.035);
    return [(0.6 + hash(b + 5) * 0.3 + grain * 0.3) * (0.35 + 0.65 * edge), edge * 0.7 + grain * 0.3];
  }, { color, roughness: 0.75, ...look }, 3);

/** Old timber: long grain, dark cracks and a few knots. The grain runs along y of a shape. */
export const timber = (color: Paint, { size = 2.4, ...look }: Look & { size?: number } = {}) =>
  surface(size, (u, v) => {
    const bend = tiled(u * 5, v * 2, 5, 2) * 0.16, fibre = tiled((u + bend) * 70, v * 3, 70, 3), wide = tiled((u + bend) * 16, v * 2, 16, 2), crack = THREE.MathUtils.smoothstep(tiled((u + bend * 0.5) * 34 + 9, v * 2 + 3, 34, 2), 0.8, 0.92);
    return [(0.62 + fibre * 0.42 + wide * 0.4) * (1 - crack * 0.6), (fibre * 0.5 + wide * 0.5) * (1 - crack)];
  }, { color, roughness: 0.88, ...look }, 5);

export const cobbles = (color: Paint, { size = 5, ...look }: Look & { size?: number } = {}) => {
  const n = 9;
  return surface(size, (u, v) => {
    let first = 9, second = 9, id = 0;
    const x = u * n, y = v * n, X = Math.floor(x), Y = Math.floor(y);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = (X + i + n) % n, b = (Y + j + n) % n, k = a * 17 + b * 131, d = Math.hypot(X + i + 0.5 + (hash(k) - 0.5) * 0.7 - x, Y + j + 0.5 + (hash(k + 9) - 0.5) * 0.7 - y);
      if (d < first) { second = first; first = d; id = k; } else if (d < second) second = d;
    }
    const stone = THREE.MathUtils.smoothstep(second - first, 0.03, 0.3);
    return [(0.35 + 0.65 * stone) * (0.7 + hash(id + 3) * 0.45), stone];
  }, { color, ...look }, 6);
};

export const plain = (color: Paint, look: Look = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...look });
export const metal = (color: Paint, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.85 });
/** Shines by itself. Anything over 1 glows in the lens. */
export const glow = (color: Paint, power = 1, look: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), toneMapped: false, ...look });
/** A flat picture drawn by hand: signs, screens, labels. */
export const drawing = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h; paint(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return map;
};

const FLAKE = { petal: 0, paper: 1, rain: 2, ash: 3 };

const turned = new THREE.Matrix4(), angles = new THREE.Euler();
export class Site {
  root = new THREE.Group();
  ticks: ((m: Moment) => void)[] = [];
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();

  /** `n` is how many products hang here. */
  constructor(readonly n: number, readonly mobile: boolean, readonly narrow: boolean) {}

  /** Adds a shape to the place. Everything of one material becomes a single mesh in the end. */
  put(material: THREE.Material, geometry: THREE.BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: number | V3 = 1) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    // A place is thousands of these, so sizes, textures and turns are worked out in one pass over the bare numbers.
    const [sx, sy, sz] = typeof size === "number" ? [size, size, size] : size, p = g.attributes.position.array, n = g.attributes.normal.array;
    const own = (material as THREE.MeshStandardMaterial).map && !(material as any).ownUv ? new Float32Array((p.length / 3) * 2) : null;
    const e = turned.makeRotationFromEuler(angles.set(...turn, "YXZ")).elements, even = sx === sy && sy === sz && sx > 0;
    for (let i = 0, j = 0; i < p.length; i += 3, j += 2) {
      const x = p[i] * sx, y = p[i + 1] * sy, z = p[i + 2] * sz; let a = n[i], b = n[i + 1], c = n[i + 2];
      if (!even) { a /= sx; b /= sy; c /= sz; const l = Math.sqrt(a * a + b * b + c * c) || 1; a /= l; b /= l; c /= l; }
      if (own) {
        // Texture runs over every side at its true size.
        const A = Math.abs(a), B = Math.abs(b), C = Math.abs(c), side = A > B && A > C;
        own[j] = side ? z : x; own[j + 1] = !side && B > C ? z : y;
      }
      p[i] = e[0] * x + e[4] * y + e[8] * z + at[0]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + at[1]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + at[2];
      n[i] = e[0] * a + e[4] * b + e[8] * c; n[i + 1] = e[1] * a + e[5] * b + e[9] * c; n[i + 2] = e[2] * a + e[6] * b + e[10] * c;
    }
    if (own) g.setAttribute("uv", new THREE.BufferAttribute(own, 2));
    for (const name of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(name) && !(name === "color" && material.vertexColors)) g.deleteAttribute(name);
    this.parts.has(material) ? this.parts.get(material)!.push(g) : this.parts.set(material, [g]);
  }
  box(m: THREE.Material, size: V3, at: V3, turn?: V3) {
    // Drawings keep their own corners, and what shines by itself has no edge to show.
    const solid = (m as THREE.MeshStandardMaterial).isMeshStandardMaterial && !m.transparent && !(m as any).ownUv && Math.min(...size) > 0.05;
    this.put(m, solid ? worn(...size) : new THREE.BoxGeometry(...size), at, turn);
  }
  sheet(m: THREE.Material, w: number, h: number, at: V3, turn?: V3) { this.put(m, new THREE.PlaneGeometry(w, h), at, turn); }
  floor(m: THREE.Material, w: number, d: number, at: V3) { this.sheet(m, w, d, at, [-Math.PI / 2, 0, 0]); }
  ball(m: THREE.Material, r: number, at: V3, size: V3 = [1, 1, 1], turn?: V3) { this.put(m, new THREE.SphereGeometry(r, 20, 14), at, turn, size); }
  can(m: THREE.Material, r: number, h: number, at: V3, turn?: V3, top = r, sides = 16) { this.put(m, new THREE.CylinderGeometry(top, r, h, sides), at, turn); }
  /** A rod from one point to another. */
  rod(m: THREE.Material, r: number, from: V3, to: V3, end = r, sides = 7) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), g = new THREE.CylinderGeometry(end, r, d.length(), sides);
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), "YXZ");
    this.put(m, g.translate(0, d.length() / 2, 0), from, [e.x, e.y, e.z]);
  }
  /** A cable hanging through points. */
  cable(m: THREE.Material, r: number, points: V3[], steps = 40, sides = 6) { this.put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, sides)); }
  /** A flat outline with thickness. */
  slab(m: THREE.Material, outline: THREE.Shape | [number, number][], depth: number, at: V3, turn?: V3, bevel = 0) {
    const shape = Array.isArray(outline) ? new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))) : outline;
    this.put(m, new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }), at, turn);
  }

  /** A group of its own, for things that move. */
  part(build: (s: Site) => void, at: V3 = [0, 0, 0]) {
    const s = new Site(this.n, this.mobile, this.narrow);
    s.ticks = this.ticks;
    build(s);
    s.finish();
    s.root.position.set(...at);
    this.root.add(s.root);
    return s.root;
  }
  tick(run: (m: Moment) => void) { this.ticks.push(run); }
  add<T extends THREE.Object3D>(thing: T, at?: V3) { if (at) thing.position.set(...at); this.root.add(thing); return thing; }
  lamp(color: Paint, power: number, at: V3, reach = 0) { return this.add(new THREE.PointLight(color, power, reach, 1.6), at); }

  /** The film's name in solid letters. `userData[word]` of the result says where each word stands: middle, foot, width, height. Words sit side by side, or on lines of their own on phones. `at` is the middle of its foot. */
  title(outlines: readonly string[], material: THREE.Material | THREE.Material[], o: {
    at: V3; width: number; turn?: number; lines?: number[][]; gap?: number; deep?: number; lineGap?: number; tight?: number;
    enter?: (letter: THREE.Mesh, order: number, age: number, m: Moment) => void;
  }) {
    const words = outlines.map((outline) => buildLetters(outline, this.mobile ? 4 : 7)), group = new THREE.Group(), all: THREE.Mesh[] = [];
    const lines = o.lines ?? (this.narrow ? words.map((_, i) => [i]) : [words.map((_, i) => i)]), gap = o.gap ?? 30;
    let y = 0;
    [...lines].reverse().forEach((line) => {
      const lengthwise = line.reduce((sum, w) => sum + words[w].width, 0) + gap * (line.length - 1), s = Math.min(o.width / lengthwise, (o.width * (o.tight ?? 0.42)) / 70);
      let x = (-lengthwise * s) / 2;
      for (const w of line) {
        group.userData[w] = { x: x + (words[w].width * s) / 2, y, w: words[w].width * s, h: words[w].height * s };
        const foot = y + Math.min(0, words[w].low + 3) * s;
        for (const letter of words[w].letters) {
          const mesh = new THREE.Mesh(letter.geometry, material);
          mesh.position.set(x + letter.x * s, foot, 0); mesh.scale.set(s, s, s * (o.deep ?? 1)); mesh.castShadow = mesh.receiveShadow = true;
          mesh.userData = { x: mesh.position.x, y: foot, s, word: w };
          group.add(mesh); all.push(mesh);
        }
        x += (words[w].width + gap) * s;
      }
      y += (Math.max(...line.map((w) => words[w].height)) + (o.lineGap ?? 14)) * s;
    });
    group.position.set(...o.at); group.rotation.y = o.turn ?? 0;
    all.sort((a, b) => a.userData.x - b.userData.x);
    const enter = o.enter ?? ((letter, order, age) => { const up = landing((age - 0.15 - order * 0.55) / 0.85); letter.position.y = letter.userData.y + up * 9; letter.rotation.z = up * 0.3; });
    this.tick((m) => { if (group.visible = m.u < 1.6) all.forEach((letter, i) => enter(letter, i / Math.max(1, all.length - 1), m.age, m)); });
    this.root.add(group);
    return group;
  }

  /** The sky all around: three colours from high to low, a sun or moon, stars and slow clouds. */
  sky(o: { high: Paint; mid: Paint; low: Paint; sun?: { at: V3; color: Paint; size: number; halo?: number }; stars?: number; clouds?: { color: Paint; power: number; speed?: number }; turn?: number }) {
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
      uniforms: {
        high: { value: new THREE.Color(o.high) }, mid: { value: new THREE.Color(o.mid) }, low: { value: new THREE.Color(o.low) }, noiseMap: { value: noiseMap }, time: { value: 0 },
        sun: { value: new THREE.Vector3(...(o.sun?.at ?? [0, -1, 0])).normalize() }, sunColor: { value: new THREE.Color(o.sun?.color ?? "#000") }, sunSize: { value: o.sun ? Math.cos(o.sun.size) : 2 }, halo: { value: o.sun?.halo ?? 0.4 },
        stars: { value: o.stars ?? 0 }, cloudColor: { value: new THREE.Color(o.clouds?.color ?? "#fff") }, clouds: { value: o.clouds?.power ?? 0 }, speed: { value: o.clouds?.speed ?? 0.02 },
      },
      vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }",
      fragmentShader: `varying vec3 d; uniform vec3 high, mid, low, sun, sunColor, cloudColor; uniform float time, sunSize, halo, stars, clouds, speed; ${NOISE}
        void main() { vec3 n = normalize(d); float s = max(dot(n, sun), 0.0);
          vec3 c = mix(low, mid, smoothstep(-0.02, 0.2, n.y)); c = mix(c, high, smoothstep(0.16, 0.7, n.y));
          vec2 cell = floor(n.xy / (abs(n.z) + 0.4) * 90.0); float pick = hash2(cell + 7.0); vec2 f = fract(n.xy / (abs(n.z) + 0.4) * 90.0) - 0.5;
          c += step(0.965, pick) * smoothstep(0.22, 0.0, length(f)) * stars * smoothstep(0.05, 0.4, n.y) * (0.6 + 0.4 * sin(time * 2.0 + pick * 900.0));
          float disc = smoothstep(sunSize, sunSize + (1.0 - sunSize) * 0.18, s);
          c += sunColor * (disc + halo * (pow(s, 60.0) * 0.5 + pow(s, 8.0) * 0.22));
          vec2 p = n.xz / max(n.y + 0.14, 0.05) * vec2(0.7, 1.3) + vec2(time * speed, 0.0);
          float k = smoothstep(0.38, 0.92, noise2(p) * 0.55 + noise2(p * 2.6 + 4.0) * 0.3 + noise2(p * 6.0) * 0.15) * smoothstep(0.0, 0.16, n.y);
          gl_FragColor = vec4(mix(c, cloudColor, k * clouds), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.tick(({ t }) => { m.uniforms.time.value = t; });
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 24), m);
    mesh.frustumCulled = false; mesh.renderOrder = -1;
    this.tick(({ camera }) => mesh.position.copy(camera.position));
    this.root.add(mesh);
  }

  /** Things that fall and tumble all around the camera without end: petals, banknotes, rain, ash. */
  flakes(kind: keyof typeof FLAKE, o: { count: number; size: [number, number]; colors: [Paint, Paint]; fall: V3; box?: V3; power?: number; map?: THREE.Texture }) {
    const count = Math.round(o.count * (this.mobile ? 0.5 : 1)), g = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(...o.size, kind === "paper" ? 4 : 1, 1), seed = new Float32Array(count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = hash(i * 1.7 + 0.3);
    g.index = plane.index; g.setAttribute("position", plane.attributes.position); g.setAttribute("uv", plane.attributes.uv);
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4)); g.instanceCount = count;
    const m = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: kind === "paper", toneMapped: false,
      uniforms: { time: { value: 0 }, eye: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...(o.box ?? [22, 13, 22])) }, fall: { value: new THREE.Vector3(...o.fall) }, a: { value: new THREE.Color(o.colors[0]) }, b: { value: new THREE.Color(o.colors[1]) }, power: { value: o.power ?? 1 }, map: { value: o.map ?? null } },
      vertexShader: `attribute vec4 seed; uniform float time; uniform vec3 eye, box, fall; varying vec2 vUv; varying float vMix, vLit, vFar;
        void main() { vUv = uv; vMix = seed.w; vec3 p = seed.xyz * box + fall * (0.6 + seed.w * 0.8) * time; vec3 q = position;
        ${kind === "rain" ? "vLit = 1.0; vec3 side = normalize(cross(fall, vec3(0.0, 0.0, 1.0))); q = side * position.x + normalize(fall) * position.y;" : `
          p.x += sin(time * (0.7 + seed.x) + seed.y * 40.0) * 0.5; p.z += cos(time * (0.5 + seed.z) + seed.x * 40.0) * 0.4;
          ${kind === "paper" ? "q.z += sin(uv.x * 3.14159) * 0.06 * sin(time * 2.0 + seed.x * 9.0);" : ""}
          float r = time * (0.8 + seed.y * 1.6) + seed.z * 40.0, w = time * (0.5 + seed.x) + seed.w * 40.0;
          q.yz = mat2(cos(r), -sin(r), sin(r), cos(r)) * q.yz; q.xz = mat2(cos(w), -sin(w), sin(w), cos(w)) * q.xz; vLit = 0.72 + 0.28 * cos(r) * cos(w);`}
          p = mod(p - eye + box * 0.5, box) - box * 0.5 + eye + q; vec4 m = viewMatrix * vec4(p, 1.0); vFar = -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vUv; varying float vMix, vLit, vFar; uniform vec3 a, b; uniform float power; uniform sampler2D map;
        void main() { vec3 c = mix(a, b, vMix); float k = 1.0; vec2 q = vUv - 0.5;
          ${kind === "petal" ? "k = 1.0 - smoothstep(0.4, 0.5, length(q * vec2(1.0 + (vUv.y - 0.5) * 0.9, 1.0))); c *= 0.8 + 0.3 * vUv.y;" : kind === "rain" ? "k = (1.0 - abs(q.x) * 2.0) * vUv.y * (1.0 - vUv.y) * 2.4;" : kind === "ash" ? "k = 1.0 - smoothstep(0.25, 0.5, length(q) + sin(vUv.x * 20.0 + vMix * 30.0) * 0.06);" : "c *= texture2D(map, vUv).rgb;"}
          k *= smoothstep(0.4, 1.4, vFar) * (1.0 - smoothstep(9.0, 11.5, vFar)); if (k < 0.02) discard;
          gl_FragColor = vec4(c * vLit * power, ${kind === "paper" ? "1.0" : "k"});
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5;
    this.tick(({ t, camera }) => { m.uniforms.time.value = t; m.uniforms.eye.value.copy(camera.position); });
    this.root.add(mesh);
  }

  /** Fine specks in the air: dust, spores, sparks. */
  motes(o: { count: number; color: Paint; size?: number; drift?: V3; power?: number; box?: V3; blink?: number }) {
    const count = Math.round(o.count * (this.mobile ? 0.5 : 1)), p = new Float32Array(count * 3), g = new THREE.BufferGeometry();
    for (let i = 0; i < p.length; i++) p[i] = hash(i * 2.3 + 0.9);
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, blending: (o.power ?? 1) > 1 ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { time: { value: 0 }, eye: { value: new THREE.Vector3() }, box: { value: new THREE.Vector3(...(o.box ?? [18, 10, 18])) }, drift: { value: new THREE.Vector3(...(o.drift ?? [0.1, 0.06, 0.05])) }, color: { value: new THREE.Color(o.color).multiplyScalar(o.power ?? 1) }, size: { value: (o.size ?? 0.05) * 520 }, blink: { value: o.blink ?? 0 } },
      vertexShader: `uniform float time, size, blink; uniform vec3 eye, box, drift; varying float vA;
        void main() { float r = fract(position.x * 37.3 + position.z * 11.7); vec3 p = position * box + drift * (0.5 + r) * time;
          p += vec3(sin(time * (0.4 + r) + r * 60.0), cos(time * (0.3 + r) + r * 40.0), sin(time * 0.5 + r * 20.0)) * 0.35;
          p = mod(p - eye + box * 0.5, box) - box * 0.5 + eye; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
          vA = smoothstep(0.4, 1.8, -m.z) * (1.0 - smoothstep(7.0, 9.0, -m.z)) * (0.35 + 0.65 * r) * (1.0 - blink * (0.5 + 0.5 * sin(time * (3.0 + r * 5.0) + r * 90.0)));
          gl_PointSize = clamp(size * (0.4 + r * r) / -m.z, 1.5, 40.0); }`,
      fragmentShader: "varying float vA; uniform vec3 color; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(color, smoothstep(1.0, 0.15, d) * vA);\n#include <colorspace_fragment>\n}",
    });
    const mesh = new THREE.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
    this.tick(({ t, camera }) => { m.uniforms.time.value = t; m.uniforms.eye.value.copy(camera.position); });
    this.root.add(mesh);
  }

  /** A beam of light through dusty air, from a lamp to where it falls. Returns its strength, to flicker or switch off. */
  beam(color: Paint, power: number, from: V3, to: V3, radius: number, start = 0.12) {
    const a = new THREE.Vector3(...from), d = new THREE.Vector3(...to).sub(a), lengthwise = d.length(), g = new THREE.CylinderGeometry(start, radius, lengthwise, 28, 1, true).translate(0, -lengthwise / 2, 0);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { color: { value: new THREE.Color(color) }, power: { value: power }, lengthwise: { value: lengthwise } },
      vertexShader: "varying vec3 n, v; varying float vDown; uniform float lengthwise; void main() { vDown = -position.y / lengthwise; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; v = -m.xyz; gl_Position = projectionMatrix * m; }",
      fragmentShader: "varying vec3 n, v; varying float vDown; uniform vec3 color; uniform float power; void main() { float side = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(color * power * pow(max(side, 0.0001), 2.2) * pow(max(1.0 - vDown, 0.0), 1.3), 1.0);\n#include <colorspace_fragment>\n}",
    });
    const mesh = new THREE.Mesh(g, m); mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize()); mesh.renderOrder = 4;
    this.root.add(mesh);
    return m.uniforms.power as { value: number };
  }

  /** A soft patch of light, on a floor by default. */
  pool(color: Paint, power: number, at: V3, w: number, h = w, turn: V3 = [-Math.PI / 2, 0, 0]) {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { color: { value: new THREE.Color(color) }, power: { value: power } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "varying vec2 vUv; uniform vec3 color; uniform float power; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(color * power * pow(max(0.0, 1.0 - d), 2.0), 1.0);\n#include <colorspace_fragment>\n}",
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(...at); mesh.rotation.set(...turn, "YXZ"); mesh.renderOrder = 3;
    this.root.add(mesh);
    return m.uniforms.power as { value: number };
  }

  /** Many copies of one shape in a single draw. `place` returns where copy `i` stands. */
  crowd(material: THREE.Material, geometry: THREE.BufferGeometry, count: number, place: (i: number) => { at: V3; turn?: V3; size?: number | V3; color?: Paint }) {
    const mesh = new THREE.InstancedMesh(geometry, material, count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const { at, turn = [0, 0, 0], size = 1, color } = place(i);
      mesh.setMatrixAt(i, m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...turn, "YXZ")), typeof size === "number" ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)));
      if (color !== undefined) mesh.setColorAt(i, c.set(color));
    }
    mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = !(material instanceof THREE.MeshBasicMaterial);
    this.root.add(mesh);
    return mesh;
  }

  finish() {
    this.parts.forEach((list, material) => {
      if (!(material as any).isShaderMaterial && !(material as THREE.MeshStandardMaterial).map && !(material as THREE.MeshStandardMaterial).normalMap) list.forEach((g) => g.deleteAttribute("uv"));
      const mesh = new THREE.Mesh(mergeGeometries(list), material), lit = !(material instanceof THREE.MeshBasicMaterial) && !(material instanceof THREE.ShaderMaterial);
      mesh.castShadow = lit && !material.transparent; mesh.receiveShadow = lit;
      list.forEach((g) => g.dispose());
      this.root.add(mesh);
    });
    this.parts.clear();
    return this;
  }

  dispose() {
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      for (const m of [mesh.material].flat()) if (m) { for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose(); m.dispose(); }
      (o as any).shadow?.map?.dispose();
    });
  }
}

/** A shot that looks straight at a hanging product. `side` walks around it, `lift` raises the eye, `far` steps back. */
export const facing = (at: V3, narrow: boolean, o: { turn?: number; side?: number; lift?: number; far?: number; roll?: number } = {}) => {
  const d = (narrow ? 9.8 : 7.1) * (o.far ?? 1), a = (o.turn ?? 0) + (o.side ?? 0);
  return { eye: [at[0] + Math.sin(a) * d, at[1] - 1.8 + (o.lift ?? 0), at[2] + Math.cos(a) * d] as V3, aim: [at[0], at[1] - (narrow ? 2.45 : 2.0), at[2]] as V3, roll: o.roll };
};
/** How far back the camera stands to see something `width` wide. */
export const back = (width: number, narrow: boolean) => width / (narrow ? 0.31 : 0.98);
