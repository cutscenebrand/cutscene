import * as THREE from "three";
import title from "../titles/breaking-bad";
import { firTree, sights } from "../../film/winterSights";
import { snowCapped, snowMaterial } from "../../film/snow";
import { between, hash, smooth, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** The snow walk of the Game of Thrones page, cut down to one place: where a single banner hangs, on that product's own page. */
const DARK = "#1b272d", HOOK = 4.55;
const ground = (x: number, z: number) => smooth(1.8, 7, Math.abs(x)) * (0.5 + 0.45 * Math.sin(x * 0.42 + z * 0.13) + 0.35 * Math.sin(x * 0.17 - z * 0.27 + 1.3)) + Math.max(0, (Math.abs(x) - 11) / 16) ** 2 * 3.4;
const jag = (x: number, r: number) => { const at = (k: number) => { const i = Math.floor(k), f = k - i, s = f * f * (3 - 2 * f); return hash(i + r * 31) * (1 - s) + hash(i + 1 + r * 31) * s; }; return at(x * 0.055 + 40) * 0.62 + at(x * 0.16 + 80) * 0.27 + at(x * 0.5 + 160) * 0.11; };

function mountains(s: Site) {
  const group = new THREE.Group(), foot = new THREE.Color("#bce0f6");
  [[88, 14, 0.3], [78, 10, 0.46], [66, 6, 0.64]].forEach(([far, tall, blue], r) => {
    const p: number[] = [], c: number[] = [], index: number[] = [], n = 260, top = new THREE.Color("#bce0f6").lerp(new THREE.Color("#3a86ff"), blue);
    for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * 220; p.push(x, 1.5 + jag(x, r) * tall, -far, x, -3, -far); c.push(top.r, top.g, top.b, foot.r, foot.g, foot.b); if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); g.setIndex(index);
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); mesh.frustumCulled = false; group.add(mesh);
  });
  s.add(group); s.tick(({ camera }) => group.position.set(camera.position.x * 0.8, 0, camera.position.z));
}

export default {
  title,
  air: { color: "#bce0f6", near: 16, far: 78 },
  light: { fill: ["#ffffff", "#9cc6f4", 1.35], key: ["#ffffff", 5, [-6, 9, 6]] },
  sun: ["#fffaf0", 4.6, [0.3, 0.46, -0.84]],
  rim: "#ffffff", wind: 1, hand: 0.7,
  lens: { blur: 0.75, sharp: 4.4, bloom: 0.55, vignette: 0.3, shafts: 0.6, light: new THREE.Vector3(18, 26, -88) },
  spot: () => ({ at: [0, HOOK, -9], size: 0.94 }),
  shot: (_i, _n, narrow) => ({ eye: [0, 2.3, -9 + (narrow ? 9.6 : 7.8)], aim: [0, 2.7, -9] }),
  build(s) {
    s.sky({ high: "#3a86ff", mid: "#8fc0fb", low: "#dff1fd", sun: { at: [0.2, 0.27, -0.94], color: "#ffffff", size: 0.045, halo: 0.8 }, clouds: { color: "#ffffff", power: 0.7, speed: 0.012 } });
    mountains(s);
    const g = new THREE.PlaneGeometry(110, 110, 110, 110).rotateX(-Math.PI / 2).translate(0, 0, -38), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals();
    const field = new THREE.Mesh(g, snowMaterial()); field.receiveShadow = true; s.add(field);

    // The post it hangs from: a cross of old wood with iron on it.
    const wood = snowCapped(new THREE.MeshStandardMaterial({ color: DARK, roughness: 1 })), iron = snowCapped(new THREE.MeshStandardMaterial({ color: "#33434d", roughness: 0.4, metalness: 0.55 }), 0.55, 0.85);
    s.rod(wood, 0.15, [2.35, -0.3, -9.35], [2.25, 6.1, -9.35], 0.11, 10); s.rod(wood, 0.1, [2.75, 5.05, -9.3], [-1.9, 5.2, -9.3], 0.08, 9); s.rod(wood, 0.06, [2.28, 3.9, -9.35], [1.2, 5.08, -9.32], 0.05, 8);
    for (const x of [2.3, 0, -1.6]) s.put(iron, new THREE.TorusGeometry(0.13, 0.03, 8, 18), [x, 5.12 + x * -0.02, -9.3], [0, Math.PI / 2, 0]); s.rod(iron, 0.02, [0, 5.05, -9.3], [0, HOOK + 0.06, -9.02]);

    // Around it, further off: everything the walk passes.
    sights(s, [{ at: [-4.6, 0, -11.5], turn: 0.5 }, { at: [6.8, 0, -17], turn: -0.4 }, { at: [-8.6, 0, -20], turn: 0.5 }, { at: [5.2, 0, -25], turn: -0.35 }, { at: [-15, 0, -31], turn: 0.4 }, { at: [14, 0, -33], turn: -0.4 }, { at: [-4, 0, -42], turn: 0.1 }, { at: [20, 0, -44], turn: -0.3 }], ground);
    const firs = [1, 2, 3].map((k) => firTree(k)), count = s.mobile ? 30 : 60;
    const needles = snowCapped(new THREE.MeshStandardMaterial({ color: "#22424f", roughness: 1, side: THREE.DoubleSide }), 0.25, 0.62);
    firs.forEach((fir, k) => s.crowd(needles, fir, Math.floor(count / 3), (i) => { const q = i * 3 + k, d = q % 2 ? 1 : -1, z = between(-14, -62, q + 2), x = d * between(9, 30, q + 9); return { at: [x, ground(x, z) - 0.15, z], turn: [0, hash(q) * 6, 0], size: between(0.8, 1.6, q + 5) }; }));
    s.flakes("ash", { count: s.mobile ? 160 : 340, size: [0.07, 0.07], colors: ["#ffffff", "#eaf5ff"], fall: [0.5, -1.0, 0.25] });
    s.motes({ count: s.mobile ? 240 : 520, color: "#ffffff", size: 0.05, drift: [0.35, -0.35, 0.1] });
  },
} satisfies WorldSet;
