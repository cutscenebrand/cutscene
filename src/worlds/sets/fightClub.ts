import * as THREE from "three";
import title from "../titles/fight-club";
import { roundedShape } from "../../live/common";
import { back, between, brick, facing, glow, hash, metal, plain, rough, smooth, type V3 } from "../site";
import type { WorldSet } from "../types";

/** The basement of a bar: a bulb on a wire swings over every piece, and the towers outside the last window come down. */
let GAP = 8;
const HIGH = 7.2;
const side = (i: number) => (i % 2 ? -1 : 1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0.2 : 1.6), HIGH - 1.35, -3 - i * GAP];

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 8; },
  air: { color: "#14120d", near: 7, far: 40 },
  light: { fill: ["#7f8a72", "#2c2115", 0.8], key: ["#ffe7b0", 4.2, [0.5, 5.5, 6]] },
  rim: "#d8ff9a", wind: 0.3, hand: 3,
  lens: { contact: 0.7, blur: 0.7, sharp: 4.6, bloom: 0.9, vignette: 0.6, corner: new THREE.Color("#050503") },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: side(i) * -0.16 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5.1 : 9.6; return { eye: [0.6, 2.7, back(w, narrow)], aim: [0, narrow ? 2.4 : 2.7, 0], roll: 0.02 }; }
    if (i > n) return { eye: [0, 3.2, -3 - n * GAP - 4], aim: [0, 4.2, -3 - (n + 2) * GAP], roll: 0 };
    return facing(spot(i, narrow), narrow, { turn: side(i) * -0.16, side: side(i) * 0.12, lift: -0.4, roll: side(i) * 0.035 });
  },
  via: (i) => (i ? [side(i) * -1.9, 2.1, -3 - i * GAP + 3] : [3.4, 2.4, 2.4]),
  holder(s) {
    const steel = metal("#8f8a7c", 0.4);
    for (let k = 0; k < 7; k++) s.put(steel, new THREE.TorusGeometry(0.085, 0.024, 6, 12), [0, 0.12 + k * 0.145, 0], [0, k % 2 ? Math.PI / 2 : 0, 0], [0.8, 1.15, 1]);
    // The last ring holds the hook.
  },
  build(s) {
    const { n, narrow } = s, last = -3 - (n + 2) * GAP, long = Math.abs(last) + 12;
    const concrete = rough("#6d6a5e", { grain: 0.75, size: 6, bump: 8, stain: "#3f3a2e" }), wall = brick("#6b6653", "#2b281f"), wet = rough("#3a372e", { grain: 0.7, size: 7, bump: 5, roughness: 0.35, stain: "#1d1c17" }), pipe = metal("#6f5b41", 0.55), rust = rough("#7a4526", { size: 1.4, bump: 5 }), dark = plain("#17150f");
    s.floor(wet, 20, long + 20, [0, 0, -long / 2 + 9]); s.box(concrete, [20, 0.5, long + 20], [0, HIGH + 0.75, -long / 2 + 9]);
    for (const x of [-1, 1]) s.box(wall, [0.6, HIGH + 1, long + 20], [x * 7.2, HIGH / 2, -long / 2 + 9]);
    for (let i = 0; i <= n + 2; i++) {
      const z = 1.2 - i * GAP; s.box(concrete, [14.4, 0.75, 0.8], [0, HIGH + 0.2, z]);
      for (const x of [-1, 1]) { s.box(concrete, [0.95, HIGH + 0.5, 0.95], [x * 4.9, HIGH / 2, z]); s.box(plain(i % 2 ? "#8b7a2a" : "#7a2a1e", { roughness: 0.9 }), [0.98, 0.5, 0.98], [x * 4.9, 1.4, z]); s.box(concrete, [1.3, 0.35, 1.3], [x * 4.9, 0.17, z]); }
    }
    // Pipes along the ceiling, one of them leaking.
    for (const [x, y, r] of [[-5.9, 6.6, 0.2], [-5.4, 6.2, 0.12], [5.8, 6.5, 0.26], [3.1, 6.95, 0.1]] as const) { s.rod(pipe, r, [x, y, 8], [x, y, last], r, 12); for (let i = 0; i < long / 5; i++) s.can(rust, r * 1.35, 0.22, [x, y, 5 - i * 5], [Math.PI / 2, 0, 0], r * 1.35, 12); }
    for (let i = 0; i < 9 + n; i++) { const x = side(i) * 6.2, z = -2 - i * 4.6; if (i % 3 === 0) { for (let k = 0; k < 3; k++) { s.box(rust, [0.8, 4.2, 1.15], [x, 2.1, z + k * 1.2]); s.box(dark, [0.05, 0.05, 0.6], [x - side(i) * 0.42, 3.6, z + k * 1.2]); s.box(dark, [0.05, 0.05, 0.6], [x - side(i) * 0.42, 3.4, z + k * 1.2]); } } else if (i % 3 === 1) { s.can(rust, 0.62, 1.9, [x, 0.95, z], undefined, 0.62, 18); s.box(plain("#6a4d2c"), [1.4, 1.1, 1.4], [x, 0.55, z + 1.7], [0, hash(i), 0]); } else { s.box(plain("#8d8672", { roughness: 1 }), [2.6, 0.5, 1.7], [x * 0.95, 0.3, z], [0.05, between(-0.3, 0.3, i), 0.08]); } }

    // One bulb over every stop. Each swings, and the light goes with it.
    const bulb = glow("#ffd88a", 3.4), wire = plain("#0c0b08"), swing = (at: V3, k: number) => { const g = s.part((p) => { p.rod(wire, 0.02, [0, 0, 0], [0, -1.5, 0]); p.can(wire, 0.09, 0.24, [0, -1.58, 0]); p.ball(bulb, 0.17, [0, -1.82, 0], [1, 1.25, 1]); }, at); const halo = s.pool("#ffcf7a", 0.5, at, 3.4, 3.4, [0, 0, 0]), floor = s.pool("#ffd890", 0.55, [at[0], 0.03, at[2]], 7); void floor; s.tick(({ t }) => { const a = Math.sin(t * 1.7 + k) * 0.22; g.rotation.z = a; }); void halo; return g; };
    const bulbs = [swing([0, HIGH + 0.4, 2.6], 0), ...Array.from({ length: n }, (_, i) => { const [x, , z] = spot(i + 1, narrow); return swing([x + side(i + 1) * (narrow ? -1.1 : -1.9), HIGH + 0.4, z + 2.3], i + 1); })], lamp = s.lamp("#ffce7a", 40, [0, 5, 0], 15);
    s.tick(({ u, t }) => { const i = Math.min(bulbs.length - 1, Math.max(0, Math.round(u))), b = bulbs[i], a = b.rotation.z; lamp.position.set(b.position.x + Math.sin(a) * 1.9, b.position.y - 1.9, b.position.z); lamp.intensity = 26 * (Math.sin(t * 37) > 0.96 ? 0.55 : 1); });

    // The soap: a steel tub full of foam, a pink bar that comes up out of it slowly, and then the name pressed out of the bar.
    const w = narrow ? 5.1 : 9.6, h = narrow ? 4.3 : 3.9, soap = new THREE.MeshPhysicalMaterial({ color: "#f08fae", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color("#ffd3e0") }), y = narrow ? 1.0 : 1.05;
    const bar = s.part((p) => p.slab(soap, roundedShape(w, h, 0.75), 0.9, [0, h / 2, -1.55], [0, 0, 0], 0.32), [0, y, 0]);
    const inner = narrow ? 4.4 : 8.4, name = s.title(title, new THREE.MeshPhysicalMaterial({ color: "#fff1f5", roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.3 }), { at: [0, y + (narrow ? 0.75 : 1.0), -0.1], width: inner, deep: 0.42, gap: 20, tight: 0.95, lineGap: 10, enter: (letter, order, age) => { letter.position.z = -0.52 + 0.52 * smooth(0, 1, (age - 2.35 - order * 0.9) / 0.55); } });
    const tub = metal("#a3aba6", 0.32), tw = w + 1.5, front = 1.0, rear = -2.5, base = y + (narrow ? 0.75 : 1.0);
    for (const z of [front, rear]) { s.box(tub, [tw, y, 0.12], [0, y / 2, z]); s.rod(tub, 0.075, [-tw / 2, y, z], [tw / 2, y, z], 0.075, 12); for (const q of [0.3, 0.62]) s.box(tub, [tw, 0.05, 0.16], [0, y * q, z]); }
    for (const x of [-1, 1]) { s.box(tub, [0.12, y, front - rear], [x * tw / 2, y / 2, (front + rear) / 2]); s.rod(tub, 0.075, [x * tw / 2, y, front], [x * tw / 2, y, rear], 0.075, 12); s.put(tub, new THREE.TorusGeometry(0.26, 0.045, 8, 20, Math.PI), [x * (tw / 2 + 0.06), y * 0.62, -0.7], [0, Math.PI / 2, 0]); }
    s.box(new THREE.MeshPhysicalMaterial({ color: "#d9a9b8", roughness: 0.12, clearcoat: 1 }), [tw - 0.1, 0.04, front - rear - 0.1], [0, y - 0.16, (front + rear) / 2]);
    const suds = new THREE.MeshPhysicalMaterial({ color: "#ffffff", emissive: "#f3e6ea", emissiveIntensity: 0.42, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color("#ffd9e6") }), ball = new THREE.SphereGeometry(1, 12, 9), piled = s.mobile ? 420 : 1000;
    // Foam: big bubbles below, small ones on top, higher along the edges of the bar.
    s.crowd(suds, ball, piled, (i) => { const x = (hash(i) - 0.5) * (tw - 0.35), z = rear + 0.2 + hash(i + 900) * (front - rear - 0.3), by = Math.exp(-(((z + 0.55) / 0.45) ** 2)), r = (0.045 + 0.15 * hash(i + 300) ** 2.2) * (0.85 + 0.4 * by); return { at: [x, y - 0.14 + hash(i + 600) * (0.14 + 0.2 * by) + Math.sin(x * 2.1) * 0.04, z], size: [r * 1.1, r * 0.9, r] }; });
    // What still clings to the bar slides down it.
    const cling = new THREE.InstancedMesh(ball, suds, 96), o = new THREE.Object3D(); cling.frustumCulled = false; s.add(cling);
    const lift = (age: number) => { const k = Math.min(1, Math.max(0, (age - 0.25) / 2.5)); return -(h + 0.5) * (1 - k * k * k * (k * (k * 6 - 15) + 10)); };
    s.tick(({ age, u, t }) => {
      const up = lift(age) + Math.sin(t * 1.1) * 0.015; bar.visible = cling.visible = u < 1.6; bar.position.y = y + up; name.position.y = base + up; if (u >= 1.6) return;
      for (let i = 0; i < 96; i++) { const c = Math.floor(i / 6), fall = Math.max(0, age - 0.9 - hash(c + 2) * 1.6) * between(0.25, 0.75, c + 5), x = (hash(c + 11) - 0.5) * (w - 0.8) + (hash(i + 40) - 0.5) * 0.34, top = y + h - 0.1 - hash(c + 30) * h * 0.55 - fall * 0.9 + (hash(i + 70) - 0.5) * 0.26 + up, r = (0.03 + 0.07 * hash(i + 90) ** 2) * Math.max(0, 1 - Math.max(0, fall - 1.4) * 0.35); o.position.set(x, top, -0.42 + hash(i + 20) * 0.08); o.scale.setScalar(top > y - 0.2 ? r : 0); o.updateMatrix(); cling.setMatrixAt(i, o.matrix); }
      cling.instanceMatrix.needsUpdate = true;
    });
    const film = new THREE.MeshPhysicalMaterial({ color: "#ffe6f0", transparent: true, opacity: 0.28, roughness: 0.02, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.4, envMapIntensity: 4, depthWrite: false }), bubbles = Array.from({ length: 26 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(between(0.06, 0.28, i), 18, 12), film); s.add(m); return m; });
    s.tick(({ t, u }) => bubbles.forEach((b, i) => { b.visible = u < 1.4; const k = (t * between(0.05, 0.11, i + 3) + hash(i)) % 1; b.position.set((hash(i + 8) - 0.5) * w * 1.3 + Math.sin(t * 0.8 + i) * 0.25, y + k * 6, between(-1, 2.2, i + 5)); }));

    // The last window. Behind it the city, until it falls.
    s.box(wall, [5, 9, 0.8], [-6.4, 4.4, last]); s.box(wall, [5, 9, 0.8], [6.4, 4.4, last]); s.box(wall, [18, 1.7, 0.8], [0, 0.8, last]); s.box(concrete, [18, 1.6, 0.9], [0, 8.2, last]); for (const x of [-3.9, -1.3, 1.3, 3.9]) s.box(dark, [0.14, 6, 0.3], [x, 4.6, last]); for (const h2 of [3.6, 5.5]) s.box(dark, [7.8, 0.12, 0.3], [0, h2, last]);
    s.box(glow("#23405a", 1), [60, 40, 0.1], [0, 10, last - 34]); s.pool("#ff9a4a", 0.6, [0, 2, last - 33], 60, 16, [0, 0, 0]);
    const lights = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(windows()), toneMapped: false, fog: false }); lights.map!.colorSpace = THREE.SRGBColorSpace; lights.map!.wrapS = lights.map!.wrapT = THREE.RepeatWrapping; lights.map!.repeat.set(0.14, 0.14);
    const towers = Array.from({ length: 13 }, (_, i) => s.part((p) => p.box(lights, [between(2.2, 4.2, i), between(9, 21, i + 9), 3], [0, 0, 0]), [-19 + i * 3.2, 5, last - between(16, 28, i + 20)]));
    s.tick(({ u, t }) => towers.forEach((tower, i) => { const k = smooth(0, 1, (u - n - 0.25 - hash(i + 2) * 0.45) / 0.75); tower.position.y = 5 - k * k * 24; tower.rotation.z = k * (hash(i) - 0.5) * 0.5 + (k > 0 && k < 1 ? Math.sin(t * 40 + i) * 0.006 : 0); }));
    const blast = s.pool("#ffb45a", 0, [0, 2, last - 14], 40, 14, [0, 0, 0]); s.tick(({ u }) => { blast.value = 2.2 * smooth(n + 0.35, n + 0.8, u); });
    s.motes({ count: 300, color: "#ffe3a8", size: 0.035, drift: [0.08, 0.05, 0.05] });
    s.flakes("rain", { count: 40, size: [0.02, 0.4], colors: ["#cfd8c8", "#9aa694"], fall: [0, -7, 0], power: 0.7 });
  },
} satisfies WorldSet;

function windows() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!; g.fillStyle = "#0b1219"; g.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const k = hash(y * 16 + x); g.fillStyle = k > 0.55 ? (k > 0.8 ? "#ffd998" : "#b9d4e6") : "#16222c"; g.fillRect(x * 8 + 1.5, y * 8 + 2, 5, 4.5); }
  return c;
}
