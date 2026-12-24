import * as THREE from "three";
import { ATLAS, RANGE, type House, type Surface } from "./house";

/** How the cinema's surfaces look under the light worked out for them. One small shader does all of them, so a phone draws the whole building easily. */
const base = `${import.meta.env.BASE_URL}film/cinema/`;

interface Look { color: string; map?: "marble" | "carpet" | "asphalt"; /** Metres one picture covers. */ size?: number; rough: number; metal?: number; /** Soft shine of cloth seen from the side. */ sheen?: number; /** A mirror for whatever stands on it. */ mirror?: number }
const LOOKS: Record<Surface, Look> = {
  facade: { color: "#2c4a70", rough: 0.42 }, rib: { color: "#3f6596", rough: 0.36 }, brass: { color: "#dcbc84", rough: 0.24, metal: 1 }, soffit: { color: "#dfe7ec", rough: 0.35 },
  paving: { color: "#76838c", map: "asphalt", size: 1.9, rough: 0.5, mirror: 0.75 }, asphalt: { color: "#4d5a63", map: "asphalt", size: 4.2, rough: 0.62, mirror: 1 },
  carpet: { color: "#ffffff", map: "carpet", size: 1.15, rough: 1, sheen: 0.35 }, marble: { color: "#c6d6e2", map: "marble", size: 2.6, rough: 0.1, mirror: 1 },
  lacquer: { color: "#29435c", rough: 0.26 }, panel: { color: "#4b7bb8", rough: 0.9, sheen: 0.3 }, ceiling: { color: "#3b4d5b", rough: 0.6 }, tray: { color: "#f2ead9", rough: 0.9 },
  velvet: { color: "#2f6fe0", rough: 1, sheen: 1.1 }, hall: { color: "#22303c", rough: 0.9 }, acoustic: { color: "#31506f", rough: 1, sheen: 0.4 }, black: { color: "#0c1216", rough: 0.35 },
};

/** Shared by everything: the colours of the four sets of lamps right now, the room seen in shiny things, the picture in the floor. */
export const makeAir = () => ({
  lamps: { value: [new THREE.Color("#ffd3a0"), new THREE.Color("#3a86ff"), new THREE.Color("#a8c8ff"), new THREE.Color("#ffffff")] },
  light: { value: null as THREE.Texture | null }, room: { value: null as THREE.Texture | null }, mirror: { value: null as THREE.Texture | null }, over: { value: new THREE.Matrix4() },
  haze: { value: new THREE.Color("#0c1a2c") }, thick: { value: 0.012 }, time: { value: 0 }, /** How far the lens is open. */ gain: { value: 2 },
});
export type Air = ReturnType<typeof makeAir>;

const LIT = `uniform vec3 lamps[4];
  vec3 lit(vec4 l) { l = l * l * ${RANGE.toFixed(1)}; return lamps[0] * l.r + lamps[1] * l.g + lamps[2] * l.b + lamps[3] * l.a; }`;

export function surfaceMaterial(look: Look, air: Air, pictures: Record<string, THREE.Texture>) {
  const floor = look.mirror !== undefined, wet = look.map === "asphalt";
  return new THREE.ShaderMaterial({
    side: look.sheen ? THREE.DoubleSide : THREE.FrontSide,
    uniforms: { ...air, color: { value: new THREE.Color(look.color) }, rough: { value: look.rough }, metal: { value: look.metal ?? 0 }, sheen: { value: look.sheen ?? 0 }, shine: { value: look.mirror ?? 0 }, map: { value: look.map ? pictures[look.map] : null }, size: { value: look.size ?? 1 } },
    vertexShader: `attribute vec2 luv; attribute vec4 own; varying vec3 vP, vN; varying vec2 vUv, vL; varying vec4 vOwn;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; vL = luv; vOwn = own; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN; varying vec2 vUv, vL; varying vec4 vOwn; uniform sampler2D light, map, mirror; uniform samplerCube room; uniform mat4 over; uniform vec3 color, haze; uniform float rough, metal, sheen, shine, size, thick, gain;
      ${LIT}
      void main() {
        vec3 E = lit(vL.x < 0.0 ? vOwn : texture2D(light, vL)), N = normalize(vN), V = cameraPosition - vP; float far = length(V); V /= far; if (dot(N, V) < 0.0) N = -N;
        vec3 body = color; float soft = rough, gloss = 1.0;
        ${look.map && !wet ? "body *= texture2D(map, vUv / size).rgb;" : ""}
        ${wet ? "vec3 t = texture2D(map, vUv / size).rgb, t2 = texture2D(map, vUv / size * 0.37 + 0.3).rgb; float w = smoothstep(0.35, 0.75, t2.b * 0.7 + t.b * 0.45); body *= mix(t.r, t.r * 0.35, w); soft = mix(rough, 0.05, w); gloss = mix(0.32, 1.0, w);" : ""}
        float side = max(dot(N, V), 0.0), rim = pow(1.0 - side, 5.0); vec3 F0 = mix(vec3(0.045), body, metal);
        vec3 F = F0 + (max(vec3(1.0 - soft * 0.75), F0) - F0) * rim, seen;
        ${floor ? `
          // The floor shows what stands on it, more and more blurred away from its foot.
          vec4 q = over * vec4(vP, 1.0); vec2 at = q.xy / q.w; ${wet ? "at += (t.rg - 0.5) * vec2(0.008, 0.05) * (1.4 - w);" : "at += (texture2D(map, vUv / size * 3.1).rg - 0.2) * 0.004;"}
          float lod = ${wet ? "mix(4.0, 0.7, w)" : "0.9"}; seen = textureLod(mirror, at, lod).rgb * 0.46 + (textureLod(mirror, at + vec2(0.0, 0.012 + soft * 0.03), lod + 0.6).rgb + textureLod(mirror, at - vec2(0.0, 0.012 + soft * 0.03), lod + 0.6).rgb) * 0.27;
          F = max(F, vec3(0.1)) * shine * gloss * 1.35;` : `
          // Everything else sees the foyer as it was when the doors opened.
          vec3 R = reflect(-V, N); seen = textureLod(room, vec3(R.x, R.y, R.z), 0.5 + sqrt(soft) * 5.5).rgb; seen *= mix(0.12, 1.0, smoothstep(0.02, 0.6, dot(E, vec3(0.33)))); seen *= 1.0 + metal * 1.6; if (soft > 0.8) seen *= 0.25;`}
        vec3 c = (body * (1.0 - metal * 0.8) * E * 0.42 + body * E * sheen * pow(1.0 - side, 2.5)) * gain; c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.35) + seen * F;
        c = mix(c, haze, 1.0 - exp(-max(far - 3.0, 0.0) * thick));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** Cloth and seats that are not part of the building: lit by the film in front of them and the lamps above. */
export const clothMaterial = (air: Air, color: string, o: { vertex: string; head?: string; uniforms?: Record<string, THREE.IUniform>; instanced?: boolean; sheen?: number }) => new THREE.ShaderMaterial({
  side: THREE.DoubleSide, uniforms: { ...air, color: { value: new THREE.Color(color) }, film: { value: new THREE.Vector3() }, sheen: { value: o.sheen ?? 0.7 }, ...o.uniforms },
  vertexShader: `varying vec3 vP, vN; varying float vDeep, vFoot; ${o.head ?? ""} void main() { vec3 p = position, n = normal; vDeep = 1.0; vFoot = 0.0; ${o.vertex} vec4 w = modelMatrix * ${o.instanced ? "instanceMatrix * " : ""}vec4(p, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * ${o.instanced ? "mat3(instanceMatrix) * " : ""}n; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `varying vec3 vP, vN; varying float vDeep, vFoot; uniform vec3 color, film, haze; uniform float sheen, thick, gain; ${LIT.replace(/vec3 lit[\s\S]*/, "")}
    void main() { vec3 N = normalize(vN), V = cameraPosition - vP, L = film - vP; float far = length(V), d = length(L); V /= far; L /= d; if (dot(N, V) < 0.0) N = -N; float side = max(dot(N, V), 0.0);
      float front = max(dot(N, L) * 0.75 + 0.25, 0.0) * 42.0 / (d * d + 26.0), edge = pow(1.0 - side, 3.0) * smoothstep(-0.2, 0.6, dot(-V, L)) * 1.6;
      vec3 E = lamps[3] * (front + edge * 14.0 / (d + 6.0)) + lamps[0] * (0.05 + 0.09 * max(N.y, 0.0) + vFoot);
      vec3 c = color * E * vDeep * (0.42 + sheen * pow(1.0 - side, 2.0)) * gain * 0.7; c = c / (1.0 + max(c.r, max(c.g, c.b)) * 0.35); c = mix(c, haze, 1.0 - exp(-max(far - 3.0, 0.0) * thick)); gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

const bitmap = async (name: string) => createImageBitmap(await (await fetch(base + name)).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });

/** Fetches the kept light and the floor pictures. */
export async function fetchLook(tall: boolean) {
  const name = tall ? "tall" : "wide", [strip, own, ...floors] = await Promise.all([bitmap(`${name}.webp`), fetch(`${base}${name}.bin`).then((r) => { if (!r.ok) throw new Error(`No light for the cinema: ${r.status}`); return r.arrayBuffer(); }), ...["marble", "carpet", "asphalt"].map((n) => bitmap(`${n}.webp`))]);
  // Four grey pictures under each other become the four channels of one.
  const W = strip.width, H = strip.height / 4, canvas = document.createElement("canvas"); canvas.width = W; canvas.height = strip.height; const g = canvas.getContext("2d", { willReadFrequently: true })!; g.drawImage(strip, 0, 0);
  const px = g.getImageData(0, 0, W, strip.height).data, all = new Uint8Array(W * H * 4); for (let c = 0; c < 4; c++) for (let i = 0, from = c * W * H * 4; i < W * H; i++) all[i * 4 + c] = px[from + i * 4];
  const light = new THREE.DataTexture(all, W, H, THREE.RGBAFormat); light.minFilter = light.magFilter = THREE.LinearFilter; light.needsUpdate = true;
  const pictures: Record<string, THREE.Texture> = {}; ["marble", "carpet", "asphalt"].forEach((n, i) => { const t = new THREE.Texture(floors[i]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = true; t.anisotropy = 8; if (n !== "asphalt") t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; pictures[n] = t; });
  return { light, height: H, own: new Uint8Array(own), pictures };
}
export type Kept = Awaited<ReturnType<typeof fetchLook>>;

/** A brass or dark piece that moves: its light is a fixed amount of each set of lamps. */
export function loose(geometry: THREE.BufferGeometry, surface: Surface, air: Air, pictures: Record<string, THREE.Texture>, light: [number, number, number, number]) {
  const n = geometry.attributes.position.count, own = new Uint8Array(n * 4); for (let i = 0; i < n; i++) own.set(light, i * 4);
  geometry.setAttribute("own", new THREE.BufferAttribute(own, 4, true)); geometry.setAttribute("luv", new THREE.Float32BufferAttribute(new Float32Array(n * 2).fill(-1), 2)); return new THREE.Mesh(geometry, surfaceMaterial(LOOKS[surface], air, pictures));
}

const FLOORS: Surface[] = ["asphalt", "paving", "marble"];
/** Layer of things the floor does not show: the floor itself. */
export const UNSEEN = 1;

/** Turns the building into one mesh for each surface. */
export function assemble(house: House, kept: Kept, air: Air) {
  const height = house.pack(), root = new THREE.Group(); air.light.value = kept.light;
  if (height !== kept.height) console.error("The cinema has changed since its light was worked out. Run scripts/cinema/bake.ts.");
  const parts = new Map<Surface, { p: number[]; n: number[]; uv: number[]; luv: number[]; own: number[]; index: number[] }>(), part = (s: Surface) => { if (!parts.has(s)) parts.set(s, { p: [], n: [], uv: [], luv: [], own: [], index: [] }); return parts.get(s)!; };
  for (const q of house.quads) {
    const a = part(q.surface), at = a.p.length / 3, [ux, uy, uz] = q.u, [vx, vy, vz] = q.v, n = new THREE.Vector3(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx).normalize(), [x, y, w, h] = q.box, flat = Math.abs(n.y) > 0.9;
    for (const [f, g] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const px = q.o[0] + ux * f + vx * g, py = q.o[1] + uy * f + vy * g, pz = q.o[2] + uz * f + vz * g; a.p.push(px, py, pz); a.n.push(n.x, n.y, n.z); if (flat) a.uv.push(px, pz); else a.uv.push(q.w * f, q.h * g); a.luv.push((x + 0.5 + f * (w - 1)) / ATLAS, (y + 0.5 + g * (h - 1)) / height); a.own.push(0, 0, 0, 0); }
    a.index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  let from = 0;
  for (const { surface, geometry } of house.solids) {
    const a = part(surface), at = a.p.length / 3, p = geometry.attributes.position, n = geometry.attributes.normal;
    for (let i = 0; i < p.count; i++) { a.p.push(p.getX(i), p.getY(i), p.getZ(i)); a.n.push(n.getX(i), n.getY(i), n.getZ(i)); a.uv.push(0, 0); a.luv.push(-1, -1); for (let c = 0; c < 4; c++) a.own.push(kept.own[(from + i) * 4 + c]); }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) a.index.push(at + geometry.index.getX(i)); else for (let i = 0; i < p.count; i++) a.index.push(at + i);
    from += p.count; geometry.dispose();
  }
  for (const [surface, a] of parts) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(a.p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(a.n, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(a.uv, 2)); g.setAttribute("luv", new THREE.Float32BufferAttribute(a.luv, 2)); g.setAttribute("own", new THREE.BufferAttribute(Uint8Array.from(a.own), 4, true)); g.setIndex(a.index);
    const mesh = new THREE.Mesh(g, surfaceMaterial(LOOKS[surface], air, kept.pictures)); mesh.name = surface; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; if (FLOORS.includes(surface)) mesh.layers.set(UNSEEN); root.add(mesh);
  }
  return root;
}

/** The world upside down, for shiny floors at height 0. */
export class Mirror {
  target: THREE.WebGLRenderTarget; private eye = new THREE.PerspectiveCamera(); private down = new THREE.Matrix4().makeScale(1, -1, 1); private turn = new THREE.Matrix4().makeScale(-1, 1, 1); private half = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  constructor(private air: Air, w: number, h: number) { this.target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false; }
  draw(gl: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const { eye, air } = this; camera.updateMatrixWorld();
    // Seen from under the floor, then turned left to right so every shape keeps its front.
    eye.matrixWorld.multiplyMatrices(this.down, camera.matrixWorld); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.projectionMatrix.multiplyMatrices(this.turn, camera.projectionMatrix); eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    air.over.value.copy(this.half).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    const was = gl.getRenderTarget(); air.mirror.value = null; gl.setRenderTarget(this.target); gl.clear(); gl.render(scene, eye); gl.setRenderTarget(was); air.mirror.value = this.target.texture;
  }
  dispose() { this.target.dispose(); }
}
