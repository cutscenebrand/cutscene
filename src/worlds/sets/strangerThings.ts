import * as THREE from "three";
import title from "../titles/stranger-things";
import { NOISE, noiseMap } from "../../film/snow";
import { fleshGate, membrane } from "../gate";
import { back, between, drawing, facing, glow, hash, plain, rough, smooth, type Site, type V3 } from "../site";
import type { WorldSet } from "../types";

/** A wall with an alphabet and fairy lights. Through the hole in it: the same woods upside down, the lights still burning. */
let GAP = 8;
const TOP = 5.9, COLORS = ["#ff2a2a", "#ffc21a", "#2fd45c", "#2f8bff", "#ff5fd0"];
const side = (i: number) => (i % 2 ? -1 : 1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0.5 : 1.4), TOP - 0.3, -5 - i * GAP];

/** A torn hole: a circle with an uneven edge. */
const torn = (r: number, tall: number, rough: number, seed: number) => Array.from({ length: 46 }, (_, i): [number, number] => { const a = (i / 46) * Math.PI * 2, k = r * (1 - rough + rough * 2 * hash(i + seed)); return [Math.cos(a) * k, Math.sin(a) * k * tall]; });

/** The gate itself: a wound in the air, white hot in the middle, that never holds its shape. */
function rift(s: Site, at: V3, w: number, h: number) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, uniforms: { time: { value: 0 }, noiseMap: { value: noiseMap } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform float time; ${NOISE}
      float cloud(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.3 + 7.0) * 0.3 + noise2(p * 5.1 + 3.0) * 0.15; }
      void main() { vec2 p = (vUv - 0.5) * 2.0; float a = atan(p.y, p.x), r = length(p);
        float pull = cloud(vec2(cos(a), sin(a)) * 2.4 + vec2(20.0, 20.0 - time * 0.25) - p * 1.5), d = r + (pull - 0.5) * 0.42;
        float vein = smoothstep(0.42, 0.5, cloud(p * 5.0 + vec2(40.0 + time * 0.1, 40.0))) , k = 1.0 - smoothstep(0.86, 0.94, d);
        vec3 c = mix(vec3(0.10, 0.005, 0.01), vec3(1.0, 0.07, 0.03), 1.0 - smoothstep(0.62, 0.9, d)); c = mix(c, vec3(1.8, 0.5, 0.12), 1.0 - smoothstep(0.36, 0.68, d)); c = mix(c, vec3(3.4, 2.7, 1.9), 1.0 - smoothstep(0.02, 0.4, d));
        c *= mix(0.55, 1.1, vein) + (1.0 - smoothstep(0.1, 0.5, d)) * 0.4;
        gl_FragColor = vec4(c, k);
        #include <colorspace_fragment>
      }`,
  });
  (m as any).ownUv = true; s.put(m, new THREE.PlaneGeometry(w, h), at); s.tick(({ t }) => { m.uniforms.time.value = t; });
}

function vines(s: Site, material: THREE.Material, from: V3, count: number, long: number, seed: number) {
  for (let i = 0; i < count; i++) { const a = hash(seed + i) * Math.PI * 2, points: V3[] = [from]; for (let k = 1; k < 5; k++) { const r = (k / 4) * long; points.push([from[0] + Math.cos(a + k * between(-0.3, 0.3, seed + i * 5 + k)) * r, Math.max(0.03, from[1] * (1 - k / 4) + between(0, 0.25, seed + i + k * 9)), from[2] + Math.sin(a) * r * 0.8]); } s.cable(material, between(0.05, 0.13, seed + i * 3), points, 24, 5); }
}

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 8; },
  air: { color: "#160a1c", near: 7, far: 40 },
  light: { fill: ["#4a4d92", "#3d0c16", 1.25], key: ["#e6e4ff", 4.2, [3, 4, 8]] },
  rim: "#ff4a4a", wind: 0.6, hand: 1.6,
  lens: { blur: 0.8, sharp: 4.4, bloom: 1.05, vignette: 0.5, corner: new THREE.Color("#08030c"), shafts: 0.55 },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: side(i) * -0.12 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5.2 : 12.4; return { eye: [0, 2.7, back(w, narrow)], aim: [0, narrow ? 3 : 3.3, 0] }; }
    if (i > n) return { eye: [0, 2.2, -5 - n * GAP - 3], aim: [0, 3.6, -5 - (n + 2) * GAP] };
    return facing(spot(i, narrow), narrow, { turn: side(i) * -0.12, side: side(i) * -0.1 });
  },
  via: (i) => (i ? [side(i) * 1.6, 2.4, -5 - i * GAP + 4] : [0, 2.3, 3]),
  build(s) {
    const { n, narrow } = s, last = -5 - (n + 2) * GAP;
    const flesh = plain("#2a0f16", { roughness: 0.45 }), bark = rough("#1c1a26", { grain: 0.8, size: 3, bump: 12 }), dirt = rough("#1b1622", { grain: 0.7, size: 6, bump: 8, stain: "#2c1018" });
    s.sky({ high: "#0b0716", mid: "#4a0d1a", low: "#2a0a18", clouds: { color: "#a3202a", power: 0.75, speed: 0.05 } });
    s.floor(dirt, 90, 110, [0, 0, -46]);

    // The living-room wall. Its paper is printed, its letters are painted by hand, and the hole glows.
    const paper = plain("#fff", { map: drawing(256, 256, (g) => { g.fillStyle = "#a88b62"; g.fillRect(0, 0, 256, 256); g.strokeStyle = "#8b6d45"; g.fillStyle = "#74502f"; g.lineWidth = 3; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x * 64 + (y % 2) * 32 + 16, Y = y * 64 + 32; g.beginPath(); g.ellipse(X, Y, 13, 21, 0, 0, 7); g.stroke(); for (let k = 0; k < 5; k++) { g.beginPath(); g.ellipse(X + Math.cos(k * 1.26) * 7, Y + Math.sin(k * 1.26) * 7, 5, 3, k * 1.26, 0, 7); g.fill(); } } }) });
    paper.map!.wrapS = paper.map!.wrapT = THREE.RepeatWrapping; paper.map!.repeat.set(0.5, 0.5);
    const hole = torn(1.9, 1.18, 0.07, 3).map(([x, y]) => new THREE.Vector2(x, y + 2.15)), wall = new THREE.Shape([[-22, 0], [22, 0], [22, 12], [-22, 12]].map(([x, y]) => new THREE.Vector2(x, y)));
    wall.holes.push(new THREE.Path([...hole].reverse()));
    s.slab(paper, wall, 0.3, [0, 0, -1.3]);
    s.box(plain("#4b2f1c"), [18, 0.7, 0.2], [-11.2, 0.35, -0.9]); s.box(plain("#4b2f1c"), [18, 0.7, 0.2], [11.2, 0.35, -0.9]);
    const rim = new THREE.CatmullRomCurve3(hole.map((p) => new THREE.Vector3(p.x, p.y, -1)), true), lava = glow("#ff2412", 2.6);
    s.put(lava, new THREE.TubeGeometry(rim, 140, 0.05, 6, true));
    // Flesh has grown around the hole. The skin across it tears as you come near.
    const way = fleshGate(s), skin = membrane(s, 4.1, 4.75); way.position.set(0, 2.15, -0.98); skin.mesh.position.set(0, 2.15, -1.12);
    const heart = s.lamp("#ff3a1c", 14, [0, 2.2, -0.2], 7); s.tick(({ u, t }) => { skin.open.value = smooth(0.12, 0.62, u); heart.intensity = u < 1.2 ? 12 + 6 * Math.sin(t * 1.9) : 0; });

    // Fairy lights: one string over the letters, then on through the woods. They blink in turn.
    const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", bulbs: { at: V3; color: string }[] = [], wire = plain("#0e1a12"), cols = narrow ? 0 : 1;
    const sheet = drawing(1024, 256, (g) => { g.font = "bold 92px 'Comic Sans MS', cursive"; g.textAlign = "center"; g.fillStyle = "#17100b"; abc.slice(0, 16).split("").forEach((c, i) => { g.save(); g.translate(64 + (i % 8) * 128, 100 + Math.floor(i / 8) * 128); g.rotate(between(-0.12, 0.12, i)); g.fillText(c, 0, 0); g.restore(); }); });
    if (cols) for (const x of [-1, 1]) {
      const letters = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.65), new THREE.MeshStandardMaterial({ map: sheet, transparent: true, roughness: 1 })); letters.position.set(x * 6.1, 1.9, -0.97); s.add(letters);
      for (let r = 0; r < 2; r++) { const row = Array.from({ length: 9 }, (_, i): V3 => [x * 6.1 - 3.3 + i * 0.825, 2.95 - r * 0.86 + (i % 2) * 0.07, -0.9]); s.cable(wire, 0.018, row); row.forEach((at, i) => bulbs.push({ at: [at[0], at[1] - 0.08, at[2] + 0.04], color: COLORS[(i + r * 2) % 5] })); }
    }
    const string: V3[] = [[-7, 7.4, -1], [0, 7.2, -2.2]]; for (let i = 1; i <= n + 1; i++) { const [x, y, z] = i <= n ? spot(i, narrow) : [0, TOP, last]; string.push([-side(i) * 2.4, TOP + 1, z + GAP / 2], [x, y + 0.42, z]); }
    const curve = new THREE.CatmullRomCurve3(string.map((p) => new THREE.Vector3(...p))), many = 26 + n * 12;
    s.cable(wire, 0.028, string, 160, 5);
    for (let i = 0; i < many; i++) { const p = curve.getPoint((i + 0.5) / many); bulbs.push({ at: [p.x, p.y - 0.17, p.z], color: COLORS[i % 5] }); }
    const lit = s.crowd(new THREE.MeshBasicMaterial({ toneMapped: false }), new THREE.SphereGeometry(0.1, 10, 8), bulbs.length, (i) => ({ at: bulbs[i].at, size: [1, 1.45, 1], color: bulbs[i].color })), c = new THREE.Color();
    const lamps = [s.lamp("#ff2a2a", 14, [0, 5, 0], 16), s.lamp("#2f8bff", 14, [0, 5, 0], 16)];
    s.tick(({ t, u, camera }) => {
      for (let i = 0; i < bulbs.length; i++) { const on = 0.35 + 2.6 * Math.max(0, Math.sin(t * 2.2 - i * 0.75)) ** 3; lit.setColorAt(i, c.set(bulbs[i].color).multiplyScalar(on)); }
      lit.instanceColor!.needsUpdate = true;
      const z = camera.position.z - 6.4, k = Math.floor(t * 0.7);
      lamps.forEach((lamp, i) => { lamp.position.set((i ? 1 : -1) * 2.4, u < 0.5 ? 6 : 5.3, z); lamp.color.set(COLORS[(k + i * 2) % 5]); lamp.intensity = 16 * Math.sin(Math.PI * ((t * 0.7) % 1)); });
      lava.color.set("#ff2412").multiplyScalar(2.1 + Math.sin(t * 2.4) * 0.6);
    });

    // The woods on the other side.
    for (let i = 0; i < 46; i++) { const z = -3.5 - (i / 46) * (Math.abs(last) + 16), x = (i % 2 ? -1 : 1) * between(4.4, 15, i + 5), r = between(0.22, 0.5, i + 11), tilt = between(-1.1, 1.1, i + 17); s.rod(bark, r, [x, -0.2, z], [x + tilt, 15, z + tilt * 0.4], r * 0.6, 9); if (i % 2) vines(s, flesh, [x, between(0.8, 2.4, i), z], 3, 2.6, i * 11); for (let b = 0; b < 3; b++) { const y = between(4, 12, i * 3 + b), d = hash(i * 7 + b) * 6.28; s.rod(bark, r * 0.3, [x + tilt * y / 15, y, z], [x + Math.cos(d) * 2.6, y + between(0.4, 1.8, i + b), z + Math.sin(d) * 2.2], 0.03, 5); } }
    for (let i = 0; i < 12 + n * 3; i++) { const z = -4 - i * 2.6; s.cable(flesh, between(0.06, 0.16, i), [[-7, 0.05, z], [-2 + hash(i), 0.12, z + between(-1.5, 1.5, i + 2)], [2 - hash(i + 5), 0.06, z + between(-1.5, 1.5, i + 4)], [7, 0.1, z + 1]], 30, 5); }

    // The storm behind the trees, and the way out: a gate the size of a house.
    const storm = s.pool("#ff3b2e", 0.5, [0, 13, last - 9], 70, 34, [0, 0, 0]);
    s.tick(({ t }) => { const beat = Math.floor(t * 1.7); storm.value = 0.4 + (hash(beat) > 0.72 ? 1.5 * Math.max(0, 1 - ((t * 1.7) % 1) * 2.4) : 0); });
    const gate = s.part((p) => { rift(p, [0, 0, 0.1], 6.6, 11.4); }, [0, 3.7, last]);
    const mouth = fleshGate(s); mouth.position.set(0, 3.7, last + 0.25); mouth.scale.set(1.62, 2.02, 2.2);
    // Everything loose is pulled into it.
    const ember = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.05, 0), glow("#ff6a34", 2.4), 90), o = new THREE.Object3D(); ember.frustumCulled = false; s.add(ember);
    s.tick(({ t, u }) => { if (!(ember.visible = u > n - 0.6)) return; for (let i = 0; i < 90; i++) { const k = (t * between(0.1, 0.22, i) + hash(i + 3)) % 1, r = 6.5 * (1 - k) ** 1.4 + 0.3, a = hash(i + 7) * 6.28 + k * k * 3; o.position.set(Math.cos(a) * r, Math.max(0.1, 3.7 + Math.sin(a) * r * 0.9), last + 0.3 + (1 - k) * between(2, 12, i + 5)); o.scale.setScalar(Math.sin(Math.PI * k) * between(0.5, 1.4, i + 9)); o.updateMatrix(); ember.setMatrixAt(i, o.matrix); } ember.instanceMatrix.needsUpdate = true; });
    s.tick(({ t }) => gate.scale.set(1 + Math.sin(t * 1.9) * 0.03, 1 + Math.sin(t * 2.6) * 0.03, 1));
    s.lamp("#ff4a22", 60, [0, 4, last + 3], 26);

    // The name burns in red tubes above the hole.
    const neon = glow("#ff1c1c", 1.9), base = plain("#3a0508");
    s.title(title, [neon, base], { at: [0, narrow ? 4.75 : 4.95, 0], width: narrow ? 5.2 : 12.4, deep: 0.35, gap: 26, enter: (letter, order, age, { t }) => { const on = age > 0.25 + order * 1.1 && !(age < 1.9 && Math.sin(t * 60 + order * 40) > 0.6); letter.visible = on; } });
    s.motes({ count: 520, color: "#d8dcff", size: 0.055, drift: [0.12, 0.14, 0.2] });
    s.flakes("ash", { count: 160, size: [0.09, 0.09], colors: ["#b9bfe0", "#6d6f92"], fall: [0.2, -0.25, 0.3] });
  },
} satisfies WorldSet;
