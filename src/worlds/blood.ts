import * as THREE from "three";
import { between, hash, type V3 } from "./site";
import { later } from "./slices";

/** Blood as a liquid: thick in the middle, thin at its edge, wet all over. Every mark is a height field, so light finds real drops, runs and pools. */

const THIN = new THREE.Color("#c1000d"), THICK = new THREE.Color("#4a0004");
export const wet = (look: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color: "#8f0009", roughness: 0.3, specularIntensity: 0.35, clearcoat: 0.55, clearcoatRoughness: 0.05, envMapIntensity: 0.6, ...look });

/** A surface the blood lands on, 0..1 across and `tall` high, y down. */
class Field {
  readonly f: Float32Array;
  readonly H: number;
  constructor(readonly N: number, readonly tall: number) { this.H = Math.round(N * tall); this.f = new Float32Array(N * this.H); }
  /** One drop of radius `a` by `b`, its long side towards `angle`. Drops that touch run into each other. */
  drop(x: number, y: number, a: number, b = a, angle = 0, force = 1) {
    const { N, H, f } = this, cx = x * N, cy = y * N, A = (a * N) / 0.6, B = (b * N) / 0.6, R = Math.max(A, B), c = Math.cos(angle), s = Math.sin(angle);
    for (let j = Math.max(0, Math.floor(cy - R)); j < Math.min(H, cy + R + 1); j++) for (let i = Math.max(0, Math.floor(cx - R)); i < Math.min(N, cx + R + 1); i++) {
      const u = i - cx, v = j - cy, q = ((u * c + v * s) / A) ** 2 + ((v * c - u * s) / B) ** 2;
      if (q < 1) f[j * N + i] += force * (1 - q) ** 2;
    }
  }
  /** Runs down from a spot, thinning, and stops in a bead. */
  run(x: number, y: number, long: number, wide: number, k: number) {
    const steps = Math.ceil(long / (wide * 0.5)); let at = x;
    for (let i = 0; i <= steps; i++) { const t = i / steps; at += (hash(k * 7 + i) - 0.5) * wide * 0.16; this.drop(at, y + long * t, wide * (0.72 - 0.3 * t), wide * 0.9, 0, 0.6); }
    this.drop(at, y + long, wide * 0.72, wide * 1.05);
  }
  /** Something hit here: a torn middle, rays of drops flying off, and what is heavy runs down. */
  hit(x: number, y: number, size: number, k: number, lean = 0) {
    for (let i = 0; i < 22; i++) { const a = hash(k + i) * 6.28, r = size * 0.42 * hash(k + i + 50); this.drop(x + Math.cos(a) * r, y + Math.sin(a) * r, size * between(0.06, 0.16, k + i + 90), size * between(0.05, 0.11, k + i + 130), a, 0.8); }
    for (let i = 0; i < 60; i++) {
      const a = hash(k * 3 + i) * 6.28, far = size * (0.36 + 1.6 * hash(k * 5 + i) ** 1.4) * (1 + lean * Math.cos(a)), w = size * (0.012 + 0.062 * hash(k + i * 3) ** 2.4), n = 1 + Math.floor(hash(k + i * 9) ** 2 * 3);
      // The nearest drops are drawn out along their flight; the far ones are round specks.
      for (let j = 0; j < n; j++) { const d = far * (0.55 + 0.45 * ((j + 1) / n)), pull = 1 + 2.2 * hash(k + i * 11 + j) ** 2; this.drop(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.92, w * pull * (1 - 0.18 * j), w * (1 - 0.16 * j), a); }
    }
    for (let i = 0; i < 90; i++) { const a = hash(k * 13 + i) * 6.28, d = size * (0.5 + 1.9 * hash(k * 17 + i)); this.drop(x + Math.cos(a) * d, y + Math.sin(a) * d, size * between(0.004, 0.013, k + i * 5)); }
    for (let i = 0; i < 6; i++) this.run(x + size * between(-0.34, 0.34, k * 19 + i), y + size * 0.1, size * between(0.5, 2.6, k * 23 + i), size * between(0.018, 0.034, k * 29 + i), k + i * 40);
  }
  /** Thrown off a moving hand: a bowed line of drops, each pointing along it. */
  arc(x0: number, y0: number, x1: number, y1: number, bow: number, size: number, k: number) {
    for (let i = 0; i < 26; i++) {
      const t = (i + hash(k + i)) / 26, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * bow, a = Math.atan2(y1 - y0 - Math.cos(t * Math.PI) * Math.PI * bow, x1 - x0), w = size * between(0.35, 1, k * 3 + i) * (1 - t * 0.55);
      this.drop(x + (hash(k + i * 3) - 0.5) * size * 2.5, y + (hash(k + i * 5) - 0.5) * size * 2.5, w * between(1.3, 3, k + i * 7), w, a);
      if (hash(k + i * 13) > 0.72) this.run(x, y, size * between(4, 15, k + i), w * 0.6, k + i);
    }
  }
  /** A hand that held on here and slid down. `size` is the palm's width, `lean` its tilt. */
  hand(x: number, y: number, size: number, lean: number, slide: number, k: number) {
    const c = Math.cos(lean), s = Math.sin(lean), at = (u: number, v: number): [number, number] => [x + (u * c - v * s) * size, y + (u * s + v * c) * size], up = lean - Math.PI / 2;
    for (const [u, v, a, b] of [[-0.24, -0.02, 0.2, 0.3], [0.2, -0.12, 0.24, 0.2], [0.02, 0.26, 0.3, 0.16], [0.26, 0.14, 0.14, 0.2]]) this.drop(...at(u, v), a * size, b * size, lean, 0.75);
    [[-0.36, 0.92, -0.16], [-0.12, 1.12, -0.05], [0.13, 1.06, 0.06], [0.36, 0.84, 0.18], [-0.62, 0.3, -0.85]].forEach(([u, long, open], f) => {
      const v = f === 4 ? 0.12 : -0.32, a = up + open;
      for (let j = 0; j < 3; j++) { const r = long * (0.22 + 0.31 * j), [px, py] = at(u * 0.92 + Math.sin(open) * r, v - Math.cos(open) * r); this.drop(px, py, size * 0.15, size * (0.1 - j * 0.008), a, 0.85); }
      // The skin drags thin lines behind it.
      if (f < 4) for (let j = 0; j < slide * 60; j++) { const [px, py] = at(u * 0.92, 0.1); this.drop(px + (hash(k + f) - 0.5) * size * 0.1, py + size * j * 0.075, size * between(0.035, 0.075, k + f * 9 + (j >> 2)), size * 0.09, 0, 0.62 - 0.4 * (j / (slide * 60))); }
    });
  }
  /** Lies on a floor: one body with lobes, and drops around it. */
  pool(x: number, y: number, size: number, k: number) {
    for (let i = 0; i < 26; i++) { const a = hash(k + i) * 6.28, r = size * 0.62 * Math.sqrt(hash(k + i + 40)); this.drop(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, size * between(0.2, 0.42, k + i + 80), size * between(0.16, 0.3, k + i + 120), a, 0.55); }
    for (let i = 0; i < 34; i++) { const a = hash(k * 3 + i) * 6.28, d = size * (0.95 + 0.9 * hash(k * 5 + i) ** 2); this.drop(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85, size * between(0.012, 0.06, k * 7 + i)); }
  }

  material(paint: (f: Field) => void, strength: number, look: THREE.MeshPhysicalMaterialParameters = {}) {
    const { N, H, f } = this, high = new Float32Array(N * H), color = new Uint8Array(N * H * 4), normal = new Uint8Array(N * H * 4), c = new THREE.Color();
    // Its colour depends on the depth alone, so it is worked out for 256 depths and not for every point.
    const ink = new Uint8Array(256 * 3); for (let i = 0; i < 256; i++) { c.copy(THIN).lerp(THICK, Math.min(1, (i / 255) * 0.95)).convertLinearToSRGB(); ink.set([c.r * 255, c.g * 255, c.b * 255], i * 3); }
    const self = this, work = function* () {
    paint(self); yield;
    for (let i = 0; i < f.length; i++) { const v = Math.min(1, Math.max(0, (f[i] - 0.36) / 0.8)); high[i] = Math.sqrt(1 - (1 - v) ** 2); }
    for (let y = 0; y < H; y++) { if (y % 8 === 0) yield; for (let x = 0; x < N; x++) {
      const i = y * N + x, o = ((H - 1 - y) * N + x) * 4, h = high[i], px = strength * N * 0.012, dx = (high[y * N + Math.min(N - 1, x + 1)] - high[y * N + Math.max(0, x - 1)]) * px, dy = (high[Math.min(H - 1, y + 1) * N + x] - high[Math.max(0, y - 1) * N + x]) * px, l = Math.sqrt(dx * dx + dy * dy + 1), q = Math.round(h * 255) * 3;
      color[o] = ink[q]; color[o + 1] = ink[q + 1]; color[o + 2] = ink[q + 2]; color[o + 3] = 255 * THREE.MathUtils.smoothstep(f[i], 0.32, 0.42) * (0.86 + 0.14 * h);
      normal[o] = (-dx / l) * 127 + 128; normal[o + 1] = (dy / l) * 127 + 128; normal[o + 2] = (1 / l) * 127 + 128; normal[o + 3] = 255;
    } }
    m.map!.needsUpdate = m.normalMap!.needsUpdate = true;
    };
    const map = (data: Uint8Array, space: THREE.ColorSpace) => { const t = new THREE.DataTexture(data, N, H); t.colorSpace = space; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const m = wet({ color: "#ffffff", map: map(color, THREE.SRGBColorSpace), normalMap: map(normal, THREE.NoColorSpace), transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...look });
    (m as any).ownUv = true;
    later(work());
    return m;
  }
}
/** Paints one picture of blood and returns it as a wet surface. */
export const stain = (N: number, tall: number, paint: (f: Field) => void, strength = 1, look?: THREE.MeshPhysicalMaterialParameters) => new Field(N, tall).material(paint, strength, look);

/** A solid letter with blood poured over it. `flow` goes from 0, clean, to 1. Runs keep to their place in the world, so they cross from letter to letter. */
export function poured(clean: THREE.ColorRepresentation, top: number, foot: number) {
  const material = new THREE.MeshPhysicalMaterial({ color: clean, roughness: 0.24, specularIntensity: 0.5, clearcoat: 0.55, clearcoatRoughness: 0.06, envMapIntensity: 0.7 }), flow = { value: 0 };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { flow, reach: { value: new THREE.Vector2(top, top - foot) }, thin: { value: THIN }, thick: { value: THICK } });
    shader.vertexShader = shader.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vAt; uniform float flow; uniform vec2 reach; uniform vec3 thin, thick;
      float pick(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
      /** Distance into the runs of one width: each lane has one, with its own length and a bead at its end. */
      float runs(vec2 p, float lane, float seed, float share) {
        float best = 9.0, id = floor(p.x / lane);
        for (float k = -1.0; k <= 1.0; k++) {
          float n = id + k, r = pick(n + seed), x = (n + 0.5 + 0.55 * (pick(n * 1.7 + seed) - 0.5)) * lane, late = pick(n * 2.3 + seed) * 0.45;
          float w = lane * (0.16 + 0.17 * pick(n * 3.1 + seed)), l = reach.y * (share + (1.1 - share) * r) * smoothstep(late, 1.0, flow);
          float y = clamp(p.y, 0.0, l), wide = w * (1.0 - 0.35 * y / max(l, 0.01)) + w * 0.45 * smoothstep(l - w * 3.0, l, y);
          best = min(best, length(vec2(p.x - x - 0.03 * sin(p.y * 3.0 + n), p.y - y)) - wide);
        }
        return best;
      }
      float join(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
      /** How deep the blood is here. */
      float depth() {
        vec2 p = vec2(vAt.x + vAt.z * 0.35, reach.x - vAt.y);
        float coat = p.y - reach.y * 0.4 * smoothstep(0.0, 0.5, flow) + 0.12 * sin(p.x * 2.3) + 0.07 * sin(p.x * 5.1 + 1.0) + (1.0 - smoothstep(0.0, 0.06, flow)) * 9.0;
        return -join(join(coat, runs(p, 0.46, 3.0, 0.45), 0.16), runs(p, 0.21, 17.0, 0.3), 0.09);
      }`)
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat deep = depth(), bloody = smoothstep(-0.006, 0.012, deep), body = sqrt(clamp(deep / 0.13, 0.0, 1.0));\ndiffuseColor.rgb = mix(diffuseColor.rgb, mix(thin, thick, body * 0.8), bloody);")
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.3, bloody);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        { float up = body * 0.075 + 0.012 * sin(vAt.x * 7.0 + sin(vAt.y * 4.0)) * bloody; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), a = cross(sy, normal), b = cross(normal, sx); float det = dot(sx, a); normal = normalize(abs(det) * normal - sign(det) * (dFdx(up) * a + dFdy(up) * b)); }`)
      .replace("#include <clearcoat_normal_fragment_begin>", "vec3 clearcoatNormal = normal;");
  };
  return { material, flow };
}

/** Blood stopped in mid-air: strands that thin out and break into drops along the way they were thrown. */
export function splash(points: V3[], size: number, k: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), out: { geometry: THREE.BufferGeometry; at: V3; turn?: V3 }[] = [], z = new THREE.Vector3(0, 0, 1);
  const lobe = (at: THREE.Vector3, along: THREE.Vector3, r: number, long: number, n: number) => {
    const g = new THREE.SphereGeometry(r, ...(r < size * 0.1 ? [8, 6] : r < size * 0.22 ? [12, 10] : [18, 16]) as [number, number]).rotateX(Math.PI / 2), p = g.attributes.position, v = new THREE.Vector3();
    // Round in front, drawn to a tail behind.
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const t = v.z / r, slim = t < 0 ? (1 - Math.min(1, -t)) ** (0.5 + 0.2 * (long - 1)) / Math.sqrt(Math.max(1e-4, 1 - t * t)) : 1, w = slim * (1 + 0.05 * Math.sin(n)); v.x *= w; v.y *= w * (1 - 0.1 * Math.sin(n * 3)); v.z *= t < 0 ? long : 1; p.setXYZ(i, v.x, v.y, v.z); }
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(z, along)); g.computeVertexNormals();
    out.push({ geometry: g, at: [at.x, at.y, at.z] });
  };
  for (let s = 0; s < 4; s++) {
    const end = between(0.16, 0.34, k + s), steps = 60, off = (t: number) => new THREE.Vector3(Math.sin(t * 5 + s * 2.1 + k), Math.cos(t * 4 + s * 2.4 + k), Math.sin(t * 6 + s)).multiplyScalar(size * 1.5 * t);
    const line = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => { const t = (i / 13) * end; return curve.getPoint(t).add(off(t)); })), g = new THREE.TubeGeometry(line, steps, 1, 10), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) { const t = i / steps, r = size * (s ? 0.26 : 0.4) * Math.max(0, 1 - t) ** 0.55 * (0.5 + 0.5 * Math.abs(Math.sin(t * 9 + s * 1.7 + k))) * Math.min(1, t * 9 + 0.02); line.getPointAt(t, c); for (let j = 0; j <= 10; j++) { const q = i * 11 + j; v.fromBufferAttribute(p, q).sub(c).multiplyScalar(r).add(c); p.setXYZ(q, v.x, v.y, v.z); } }
    g.computeVertexNormals(); out.push({ geometry: g, at: [0, 0, 0] });
  }
  for (let i = 0; i < 150; i++) { const t = Math.min(1, 0.1 + 0.92 * hash(k * 3 + i)), wide = size * (1.4 + 7 * t), at = curve.getPoint(t).add(new THREE.Vector3(hash(k + i * 3) - 0.5, hash(k + i * 5) - 0.5, hash(k + i * 7) - 0.5).multiplyScalar(wide)), r = size * (0.05 + 0.44 * hash(k * 5 + i) ** 4); lobe(at, curve.getTangent(t), r, between(1, 1.9, k + i * 11), i); }
  return out;
}
