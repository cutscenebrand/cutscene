import * as THREE from "three";
import { drawing, glow, hash, metal, plain, planks, rough, timber, type Site, type V3 } from "./site";

/** Clear glass: you see through its middle, and its edges catch the light. */
export function glassware() {
  const m = new THREE.MeshStandardMaterial({ color: "#dff1fb", roughness: 0.05, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", "float rimmed = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 2.2); diffuseColor.a = 0.07 + 0.75 * rimmed + min(0.6, dot(reflectedLight.directSpecular, vec3(0.6)));\n#include <opaque_fragment>"); };
  return m;
}
/** Deep in the middle, bright where light comes out at its edges. */
export const liquid = (color: string, shine: string) => {
  const m = new THREE.MeshStandardMaterial({ color, emissive: shine, emissiveIntensity: 0.3, roughness: 0.08, transparent: true, opacity: 0.88 });
  m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", "float edgeLight = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 1.6); outgoingLight *= mix(0.62, 1.7, edgeLight);\n#include <opaque_fragment>"); };
  return m;
};
export const blueGlass = () => new THREE.MeshPhysicalMaterial({ color: "#6cc4ff", emissive: "#1e7bff", emissiveIntensity: 0.5, roughness: 0.06, clearcoat: 1, flatShading: true });

const FLOOR = 0.7, TOP = 1.58, IN = 1.03;
/** Own picture coordinates instead of the place's running ones. */
const own = <T extends THREE.Material>(m: T) => Object.assign(m, { ownUv: true });

/** The inside of the camper, in metres and in the camper's own directions: a kitchen turned into a laboratory. `extra` hangs more things in it. */
export function lab(s: Site, extra: (inside: Site) => void) {
  return s.part((p) => {
    const wall = planks("#9b7450", { size: 1.5, boards: 7 }), wood = timber("#70492b", { size: 1.4 }), roof = rough("#d8caa6", { size: 2.4, grain: 0.25, bump: 0.5, stain: "#b39a6c" }), steel = rough("#cdd3d4", { size: 0.9, grain: 0.14, bump: 0.12, stain: "#b2babc", roughness: 0.3, metalness: 0.4 }), iron = metal("#59605f", 0.5), black = plain("#17191a", { roughness: 0.6 }), white = plain("#e9e6dc", { roughness: 0.5 });
    const glass = glassware(), blue = liquid("#3f9dff", "#1c6cf0"), amber = liquid("#e39a2c", "#a04c06"), crystal = blueGlass(), flame = glow("#4aa2ff", 2.2, { transparent: true, opacity: 0.85 }), rubber = plain("#c0562c", { roughness: 0.55 });
    const tiles = drawing(256, 256, (g) => { for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { g.fillStyle = (a + b) % 2 ? "#c9b88d" : "#7d5a3b"; g.fillRect(a * 64, b * 64, 64, 64); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(48,32,18,${hash(i) * 0.16})`; g.fillRect(hash(i + 3) * 256, hash(i + 5) * 256, 2 + hash(i + 7) * 12, 1 + hash(i + 9) * 4); } });
    tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping; tiles.repeat.set(1 / 0.9, 1 / 0.9);
    const lino = new THREE.MeshStandardMaterial({ map: tiles, roughness: 0.42 });

    // The room itself.
    p.sheet(lino, 7.4, 1.76, [-0.22, FLOOR, 0], [-Math.PI / 2, 0, 0]); p.box(steel, [0.86, 0.02, 0.24], [0.95, FLOOR - 0.008, 0.97]); p.sheet(roof, 7.4, 2.1, [-0.22, 2.9, 0], [Math.PI / 2, 0, 0]); p.sheet(wall, 2.1, 2.3, [-3.92, 1.8, 0], [0, Math.PI / 2, 0]);
    p.sheet(wall, 7.4, 2.24, [-0.22, 1.8, -IN]);
    for (const [a, b, y, h] of [[-3.95, 0.52, 1.8, 2.24], [1.38, 3.48, 1.8, 2.24], [0.5, 1.4, 2.78, 0.26]]) p.sheet(wall, b - a, h, [(a + b) / 2, y, IN], [0, Math.PI, 0]);
    for (const x of [-2.55, -0.35, 1.65]) p.box(wood, [0.05, 0.035, 2.05], [x, 2.88, 0]);

    // Daylight behind the curtains.
    const day = own(new THREE.MeshBasicMaterial({ toneMapped: false, color: new THREE.Color(1.55, 1.5, 1.35), map: drawing(256, 160, (g) => {
      const sky = g.createLinearGradient(0, 0, 0, 160); sky.addColorStop(0, "#fffdf2"); sky.addColorStop(0.62, "#ffe9b8"); sky.addColorStop(0.66, "#eeb45f"); sky.addColorStop(1, "#d9903f"); g.fillStyle = sky; g.fillRect(0, 0, 256, 160);
      for (const [a, b] of [[0, 74], [182, 256]]) for (let x = a; x < b; x += 3) { const v = 0.55 + 0.3 * Math.sin(x * 0.42) + hash(x) * 0.08; g.fillStyle = `rgba(${190 * v},${92 * v},${34 * v},0.93)`; g.fillRect(x, 0, 3, 160); }
    }) }));
    for (const z of [-1, 1]) for (const [x, y, w, h] of [[-3, 1.98, 0.9, 0.55], [-1, 1.98, 1.25, 0.62], ...(z < 0 ? [[0.9, 1.98, 1, 0.62]] : []), [2.75, 1.95, 0.95, 0.66]]) {
      const turn: V3 = [0, z > 0 ? Math.PI : 0, 0]; p.sheet(day, w, h, [x, y, z * (IN - 0.012)], turn);
      for (const d of [-1, 1]) { p.box(steel, [w + 0.09, 0.045, 0.05], [x, y + (d * (h + 0.045)) / 2, z * (IN - 0.02)]); p.box(steel, [0.045, h, 0.05], [x + (d * (w + 0.045)) / 2, y, z * (IN - 0.02)]); }
    }

    // Steel worktops on old kitchen cupboards.
    const bench = (a: number, b: number, z: number) => {
      const w = b - a, x = (a + b) / 2, face = z - Math.sign(z) * 0.27, doors = Math.round(w / 0.55), each = w / doors;
      p.box(steel, [w + 0.04, 0.035, 0.6], [x, TOP, z]); p.box(wood, [w, TOP - FLOOR - 0.1, 0.38], [x, (TOP + FLOOR) / 2 + 0.03, z - Math.sign(z) * 0.07]); p.box(black, [w, 0.1, 0.32], [x, FLOOR + 0.05, z - Math.sign(z) * 0.06]);
      for (let k = 0; k < doors; k++) { const at = a + each * (k + 0.5); p.box(wood, [each - 0.03, 0.52, 0.025], [at, FLOOR + 0.4, face]); p.box(wood, [each - 0.03, 0.13, 0.025], [at, TOP - 0.11, face]); p.box(steel, [0.11, 0.014, 0.02], [at, TOP - 0.11, face - Math.sign(z) * 0.02]); p.box(steel, [0.014, 0.11, 0.02], [at + each * 0.36, FLOOR + 0.55, face - Math.sign(z) * 0.02]); }
    };
    bench(-3.3, 1.95, -0.75); bench(-3.3, 0.28, 0.75);

    /** A round flask on a stand over a small fire. */
    const flask = (x: number, z: number, r: number, neck: number, fill: number, juice: THREE.Material, fire = true) => {
      const y = TOP + 0.2 + r, bottom = Math.PI * (1 - fill), level = -r * 0.93 * Math.cos(Math.PI * fill);
      p.put(glass, new THREE.SphereGeometry(r, 26, 18), [x, y, z]); p.can(glass, r * 0.24, neck, [x, y + r + neck / 2 - 0.01, z], undefined, r * 0.24, 18); p.put(glass, new THREE.TorusGeometry(r * 0.26, 0.007, 6, 18), [x, y + r + neck - 0.01, z], [Math.PI / 2, 0, 0]);
      p.put(juice, new THREE.SphereGeometry(r * 0.93, 26, 14, 0, 6.2832, bottom, Math.PI - bottom), [x, y, z]); p.put(juice, new THREE.CircleGeometry(r * 0.93 * Math.sin(Math.PI * fill), 26), [x, y + level, z], [-Math.PI / 2, 0, 0]);
      p.put(iron, new THREE.TorusGeometry(r * 0.66, 0.008, 6, 22), [x, y - r * 0.76, z], [Math.PI / 2, 0, 0]); for (const a of [0.5, 2.6, 4.7]) p.rod(iron, 0.007, [x + Math.cos(a) * r * 0.66, y - r * 0.76, z + Math.sin(a) * r * 0.66], [x + Math.cos(a) * r * 0.95, TOP + 0.015, z + Math.sin(a) * r * 0.95]);
      if (fire) { p.can(iron, 0.035, 0.02, [x, TOP + 0.028, z]); p.can(steel, 0.012, 0.1, [x, TOP + 0.08, z]); p.can(flame, 0.014, 0.075, [x, TOP + 0.165, z], undefined, 0.001, 10); }
      return [x, y + r + neck, z] as V3;
    };
    const beaker = (x: number, z: number, r: number, h: number, juice?: THREE.Material, level = 0.5, y = TOP + 0.018) => { p.put(glass, new THREE.CylinderGeometry(r, r, h, 22, 1, true), [x, y + h / 2, z]); p.put(glass, new THREE.TorusGeometry(r, 0.004, 5, 22), [x, y + h, z], [Math.PI / 2, 0, 0]); if (juice) p.can(juice, r * 0.93, h * level, [x, y + (h * level) / 2 + 0.004, z], undefined, r * 0.93, 22); };
    const tray = (x: number, z: number, w: number, d: number, y: number, count: number, seed: number) => {
      p.box(steel, [w, 0.012, d], [x, y, z]); for (const q of [-1, 1]) { p.box(steel, [w, 0.035, 0.01], [x, y + 0.015, z + (q * d) / 2]); p.box(steel, [0.01, 0.035, d], [x + (q * w) / 2, y + 0.015, z]); }
      p.crowd(crystal, new THREE.OctahedronGeometry(0.036, 0), p.mobile ? Math.round(count * 0.6) : count, (k) => { const a = hash(k + seed) - 0.5, b = hash(k * 1.7 + seed + 9) - 0.5, up = Math.max(0, 1 - Math.hypot(a, b) * 2.1); return { at: [x + a * w * 0.8, y + 0.028 + up * 0.09 * hash(k + 4), z + b * d * 0.74], turn: [hash(k) * 6, hash(k + 1) * 6, hash(k + 2) * 6], size: [0.5 + hash(k + 5), 0.45 + hash(k + 6) * 0.7, 0.5 + hash(k + 8) * 1.1] }; });
    };

    // Across from the door: the still. Vapour goes up from one flask, cools in the tube and drips into the other.
    const from = flask(0.42, -0.74, 0.17, 0.22, 0.52, blue), to = flask(1.32, -0.74, 0.12, 0.12, 0.36, blue, false);
    p.cable(glass, 0.02, [from, [from[0] + 0.05, from[1] + 0.09, from[2]], [from[0] + 0.16, from[1] + 0.08, from[2]]], 14, 10); p.rod(glass, 0.042, [from[0] + 0.14, from[1] + 0.09, from[2]], [to[0] - 0.12, to[1] + 0.12, to[2]], 0.042, 16); p.rod(blue, 0.012, [from[0] + 0.14, from[1] + 0.09, from[2]], [to[0] - 0.12, to[1] + 0.12, to[2]]); p.cable(glass, 0.018, [[to[0] - 0.12, to[1] + 0.12, to[2]], [to[0] - 0.02, to[1] + 0.09, to[2]], to], 12, 10);
    p.cable(rubber, 0.012, [[from[0] + 0.24, from[1] + 0.06, -0.71], [0.7, 2.12, -0.8], [0.62, 1.86, -0.93], [0.64, TOP + 0.05, -0.95], [0.9, TOP + 0.03, -0.96], [1.1, TOP + 0.03, -0.95]], 40, 8);
    p.can(iron, 0.009, 0.75, [0.86, TOP + 0.38, -0.9]); p.box(iron, [0.2, 0.02, 0.14], [0.86, TOP + 0.03, -0.88]); p.rod(iron, 0.008, [0.86, 2.09, -0.9], [0.86, 2.09, -0.74]);
    tray(0.86, -0.56, 0.42, 0.22, TOP + 0.03, 130, 3); beaker(1.62, -0.66, 0.055, 0.15, amber); beaker(1.75, -0.8, 0.045, 0.2, blue, 0.35); beaker(0.12, -0.6, 0.05, 0.13, blue, 0.6);

    // Further down on both sides.
    flask(-0.55, -0.78, 0.15, 0.2, 0.45, amber); flask(-1.25, -0.74, 0.19, 0.26, 0.56, blue); flask(-2.35, -0.78, 0.16, 0.2, 0.5, blue); flask(-0.35, 0.8, 0.14, 0.2, 0.5, blue); flask(-1.75, 0.78, 0.18, 0.24, 0.42, amber);
    [[-0.2, -0.62, 1], [-0.88, -0.62, 0], [-1.62, -0.62, 1], [-1.9, -0.82, 0], [-2.75, -0.64, 1], [0.05, 0.66, 0], [-0.7, 0.64, 1], [-1.3, 0.66, 1], [-2.2, 0.64, 0]].forEach(([x, z, kind], k) => beaker(x, z, 0.04 + hash(k) * 0.025, 0.1 + hash(k + 3) * 0.12, kind ? blue : amber, 0.3 + hash(k + 7) * 0.5));
    tray(-0.98, 0.74, 0.5, 0.36, TOP + 0.03, 170, 11); tray(-2.6, 0.74, 0.6, 0.4, TOP + 0.03, 190, 23);
    // A steel pot with a hose to the roof, a scale, and tins.
    p.can(steel, 0.15, 0.3, [-1.95, TOP + 0.17, -0.72], undefined, 0.15, 28); p.put(steel, new THREE.SphereGeometry(0.15, 24, 10, 0, 6.2832, 0, 1.57), [-1.95, TOP + 0.32, -0.72], undefined, [1, 0.45, 1]);
    p.put(metal("#aeb4b5", 0.42), (() => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.95, TOP + 0.36, -0.72], [-1.93, 2.3, -0.66], [-1.6, 2.6, -0.5], [-1.2, 2.88, -0.4]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 130, 0.06, 14), v = g.attributes.position, path = g.parameters.path as THREE.Curve<THREE.Vector3>, c = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i <= 130; i++) { path.getPointAt(i / 130, c); for (let k = 0; k <= 14; k++) { const n = i * 15 + k; q.fromBufferAttribute(v, n).sub(c).multiplyScalar(i % 2 ? 1 : 0.86).add(c); v.setXYZ(n, q.x, q.y, q.z); } } g.computeVertexNormals(); return g; })());
    p.box(white, [0.24, 0.06, 0.24], [-0.05, TOP + 0.05, 0.84]); p.can(steel, 0.09, 0.012, [-0.05, TOP + 0.09, 0.84]);
    // Shelves between the windows.
    const label = ["#e9e6dc", "#c0562c", "#3a86ff", "#d6a53a", "#5d7a55"].map((c) => plain(c, { roughness: 0.55 }));
    for (const [x, z] of [[-2.08, -1], [-0.02, -1], [-2.08, 1]]) for (const y of [2.02, 2.36]) { p.box(wood, [0.78, 0.025, 0.2], [x, y, z * 0.92]); for (let k = 0; k < 5; k++) { const h = 0.1 + hash(k + x * 9 + y) * 0.13, r = 0.04 + hash(k + y * 5) * 0.022, at = x - 0.31 + k * 0.155, m = label[Math.floor(hash(k * 3 + x + y * 7 + z) * 5)]; if (hash(k + y + x) > 0.4) { p.can(m, r, h, [at, y + 0.013 + h / 2, z * 0.92], undefined, r, 18); p.can(black, r * 0.7, 0.025, [at, y + 0.025 + h, z * 0.92], undefined, r * 0.7, 16); } else beaker(at, z * 0.92, r, h, hash(k) > 0.5 ? blue : amber, 0.7, y + 0.013); } }
    // Gas bottles and tubs at the far end, a tray of the finished thing in front of them.
    for (const [x, z] of [[-3.65, -0.32], [-3.65, 0.36]]) { p.can(white, 0.15, 0.62, [x, FLOOR + 0.33, z], undefined, 0.15, 26); p.put(white, new THREE.SphereGeometry(0.15, 24, 10, 0, 6.2832, 0, 1.57), [x, FLOOR + 0.64, z], undefined, [1, 0.6, 1]); p.can(iron, 0.05, 0.1, [x, FLOOR + 0.77, z]); }
    const tub = plain("#2f74e0", { roughness: 0.45 }); p.can(tub, 0.17, 0.34, [-2.95, FLOOR + 0.17, 0.18], undefined, 0.2, 28); p.can(plain("#e8edf2"), 0.205, 0.03, [-2.95, FLOOR + 0.355, 0.18], undefined, 0.205, 28);
    // A breathing mask on a hook, by the still.
    p.ball(rubber, 0.085, [-0.35, 2.28, -0.95], [1, 1.1, 0.7]); for (const d of [-1, 1]) p.can(black, 0.04, 0.05, [-0.35 + d * 0.085, 2.24, -0.89], [1.2, d * 0.7, 0], 0.036, 18); p.cable(black, 0.006, [[-0.43, 2.31, -0.95], [-0.35, 2.52, -0.99], [-0.27, 2.31, -0.95]], 16, 5);
    // Two lamps along the ceiling.
    const tube = glow("#fff2d0", 2.4); for (const x of [-2.2, 0.2]) { p.box(white, [1.1, 0.03, 0.14], [x, 2.875, 0]); p.can(tube, 0.018, 1.02, [x, 2.845, 0], [0, 0, Math.PI / 2]); }
    extra(p);
  });
}
