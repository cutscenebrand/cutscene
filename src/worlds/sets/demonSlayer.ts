import * as THREE from "three";
import title from "../titles/demon-slayer";
import { NOISE, noiseMap } from "../../film/snow";
import { stone } from "../props";
import { back, between, cobbles, glow, hash, metal, plain, rough, smooth, timber, type V3 } from "../site";
import type { WorldSet } from "../types";

/** Stone steps climb through red gates under hanging wisteria. A blade of water winds around you, and at the top a sword waits in front of the moon. */
let GAP = 9, FIRST = 9;
const SLOPE = 0.24, WIDE = 4.6;
const side = (i: number) => (i % 2 ? 1 : -1);
const ground = (z: number) => Math.max(0, -3.5 - z) * SLOPE;
const spot = (i: number, narrow: boolean): V3 => { const z = -FIRST - (i - 1) * GAP; return [side(i) * (narrow ? 0 : 0.8), ground(z) + 5.55, z]; };
const END = (n: number) => -FIRST - (n - 1) * GAP - 15;

/** Water the way old prints draw it: bands of blue, white lines, and claws of foam on the edges. It draws itself along the way. */
function water(n: number, end: number, start: number) {
  const steps = 260, across = 14, p: number[] = [], uv: number[] = [], index: number[] = [], turns = 2.6;
  for (let i = 0; i <= steps; i++) {
    const k = i / steps, z = start + 5 - k * (start + 5 - end), a = k * turns * Math.PI * 2 + 0.6, r = 3.1 + Math.sin(k * 9) * 0.5 - smooth(0.8, 1, k) * 2.2, cy = ground(z) + 3.3, w = 0.95 * Math.sin(Math.min(1, k * 6) * Math.PI / 2) * (1 - smooth(0.88, 1, k) * 0.7);
    for (let j = 0; j <= across; j++) { const f = (j / across - 0.5) * 2, b = a + f * 0.34 * w, q = r + (1 - f * f) * 0.35; p.push(Math.cos(b) * q, cy + Math.sin(b) * q * 0.92, z + f * w * 0.9); uv.push(k * 26, j / across); if (i < steps && j < across) { const m = i * (across + 1) + j; index.push(m, m + across + 1, m + 1, m + 1, m + across + 1, m + across + 2); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, toneMapped: false, uniforms: { time: { value: 0 }, head: { value: 0 }, tail: { value: 0 }, noiseMap: { value: noiseMap } },
    vertexShader: "varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float time, head, tail; ${NOISE}
      void main() { float x = vUv.x, y = vUv.y, flow = x * 0.9 - time * 2.2, wave = noise2(vec2(flow * 0.6, y * 2.0)) * 0.24;
        float claw = noise2(vec2(flow * 2.6, 3.0)) * 0.16 + noise2(vec2(flow * 6.5, 8.0)) * 0.07, edge = min(y, 1.0 - y);
        if (edge < claw * 0.75 || x > head * 26.0 + noise2(vec2(y * 9.0, time)) * 0.8 || x < tail * 26.0) discard;
        float band = fract((y + wave) * 5.0); vec3 deep = vec3(0.01, 0.07, 0.3), blue = vec3(0.04, 0.24, 1.0), pale = vec3(0.32, 0.68, 1.0);
        vec3 c = mix(deep, blue, smoothstep(0.12, 0.6, band)); c = mix(c, pale, smoothstep(0.68, 0.9, band) * 0.8); c = mix(c, vec3(1.25), smoothstep(0.93, 0.97, band));
        c = mix(c, vec3(1.35), 1.0 - smoothstep(claw * 0.75 + 0.02, claw * 0.75 + 0.075, edge)); c *= 0.78 + 0.35 * abs(normalize(vN).z);
        gl_FragColor = vec4(c, 0.96);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; return { mesh, uniforms: m.uniforms };
}

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 9; FIRST = narrow ? 12 : 9; },
  air: { color: "#2b2f66", near: 14, far: 66 },
  light: { fill: ["#aebcff", "#4a3568", 1.15], key: ["#fff2e2", 4, [-3.5, 4.5, 8]] },
  rim: "#b9c4ff", wind: 0.7, hand: 0.9,
  lens: { blur: 0.75, sharp: 5, bloom: 0.85, vignette: 0.42, corner: new THREE.Color("#0b0d2a"), shafts: 0.4, light: new THREE.Vector3(0, 34, -90) },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: narrow ? 0 : side(i) * -0.14 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 11.6; return { eye: [0, 2.2, back(w, narrow)], aim: [0, narrow ? 3.3 : 3.4, 0] }; }
    if (i > n) { const z = END(n), y = ground(z); return { eye: [0, y + 2.2, z + (narrow ? 13 : 9.5)], aim: [0, y + 3.9, z - 4] }; }
    const [x, y, z] = spot(i, narrow), d = narrow ? 9.8 : 7.3;
    return { eye: [x * (narrow ? 1 : -0.7), y - 2.15, z + d], aim: [x * (narrow ? 1 : 0.45), y - (narrow ? 2.4 : 2.0), z] };
  },
  via: (i, _n, narrow) => { if (!i) return [0, 2.6, 4]; const [, y, z] = spot(i, narrow); return [side(i) * -1.7, y - 2.4, z + 1]; },
  holder(s) {
    const rope = plain("#d9c49a", { roughness: 1 }); s.rod(rope, 0.03, [0, 0.13, 0.03], [0, 1.15, 0]); s.put(rope, new THREE.TorusGeometry(0.05, 0.026, 8, 16), [0, 0.115, 0.03], [0, Math.PI / 2, 0]); s.ball(rope, 0.055, [0, 0.19, 0.03], [1, 0.8, 1]);
  },
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), top = ground(end);
    s.sky({ high: "#1b2b86", mid: "#4a5fd0", low: "#8d7fd6", stars: 1.1, clouds: { color: "#7a86dc", power: 0.5, speed: 0.012 } });
    const moss = rough("#4c5a4e", { grain: 0.6, size: 6, bump: 5, stain: "#34453a" }), slab = cobbles("#8d8fa3", { size: 7, roughness: 0.75 }), step = rough("#9496a8", { grain: 0.55, size: 3.4, bump: 4, stain: "#6a7468" }), red = rough("#c8301f", { grain: 0.35, size: 4, bump: 1.5, roughness: 0.5, stain: "#a02417" }), black = plain("#191719", { roughness: 0.5 }), gold = metal("#d9a94a", 0.35), bark = timber("#51424a", { size: 2.6 });

    // The hill, and steps with worn edges and a kerb.
    s.floor(slab, WIDE * 2 + 1, 26, [0, 0.01, 9]); s.floor(moss, 90, 34, [0, -0.02, 12]);
    const hill = new THREE.PlaneGeometry(90, 26 - end + 26, 60, 60).rotateX(-Math.PI / 2).translate(0, 0, (-3 + end - 30) / 2), hp = hill.attributes.position; for (let i = 0; i < hp.count; i++) { const x = hp.getX(i), z = hp.getZ(i); hp.setY(i, Math.min(ground(z), top) - 0.35 + smooth(5, 16, Math.abs(x)) * (1.5 + 1.6 * Math.sin(x * 0.4 + z * 0.23) + Math.abs(x) * 0.12)); } hill.computeVertexNormals(); s.put(moss, hill);
    const tread = 0.92; for (let i = 0; -3.5 - i * tread > end + 5.5; i++) { const z = -3.5 - (i + 0.5) * tread, y = (i + 1) * tread * SLOPE; s.box(step, [WIDE * 2, 0.5, tread + 0.08], [0, y - 0.25, z]); s.box(step, [WIDE * 2 + 0.1, 0.07, 0.16], [0, y - 0.02, z + tread / 2]); }
    for (const d of [-1, 1]) { const from: V3 = [d * (WIDE + 0.25), 0.1, -3.2], to: V3 = [d * (WIDE + 0.25), ground(end + 6) + 0.1, end + 6]; const long = Math.hypot(to[1] - from[1], to[2] - from[2]); s.box(step, [0.6, 0.7, long], [from[0], (from[1] + to[1]) / 2 + 0.1, (from[2] + to[2]) / 2], [Math.atan(SLOPE), 0, 0]); }
    s.box(slab, [15, 0.6, 15], [0, top - 0.55, end - 1.5]);

    // Red gates over the way. Every piece hangs from one of them.
    const gate = (x: number, z: number, y: number, k: number) => { const w = WIDE - 0.5, h = 7.6, arc = (wide: number, r: number, hh: number, m: THREE.Material) => { const g = new THREE.BoxGeometry(wide, hh, r, 30, 1, 1), v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setY(i, v.getY(i) + (Math.abs(v.getX(i)) / (wide / 2)) ** 3 * 0.55); g.computeVertexNormals(); return [m, g] as const; };
      for (const d of [-1, 1]) { s.rod(red, 0.36, [x + d * (w + 0.12), y - 0.3, z], [x + d * (w - 0.1), y + h, z], 0.3, 24); s.can(black, 0.43, 0.95, [x + d * (w + 0.1), y + 0.35, z], undefined, 0.41, 24); s.box(step, [1.3, 0.4, 1.3], [x + d * (w + 0.12), y - 0.05, z]); s.can(gold, 0.375, 0.08, [x + d * (w + 0.08), y + 0.88, z], undefined, 0.375, 24); }
      s.box(red, [w * 2 + 1.5, 0.42, 0.34], [x, y + h - 1.05, z]); let [m, g] = arc(w * 2 + 2.6, 0.62, 0.4, red); s.put(m, g, [x, y + h + 0.1, z]); [m, g] = arc(w * 2 + 3.1, 0.85, 0.22, black); s.put(m, g, [x, y + h + 0.42, z]); if (k % 2 === 0) { s.box(black, [0.9, 0.95, 0.14], [x, y + h - 0.46, z + 0.12]); s.box(gold, [0.98, 1.03, 0.08], [x, y + h - 0.46, z + 0.08]); } };
    for (let i = 1; i <= n; i++) { const [, , z] = spot(i, narrow); gate(0, z, ground(z), i); const z2 = z - GAP / 2; if (z2 > end + 6) gate(0, z2, ground(z2), i + 1); }
    gate(0, -2.6, 0, 1);

    // Stone lanterns with a live flame, and paper lanterns on ropes.
    const lit = glow("#ffb45a", 1.9), paper = glow("#ffd49a", 1.25);
    for (let i = 0; i <= n + 1; i++) for (const d of [-1, 1]) { const z = 0.6 - i * GAP + (d > 0 ? 0 : 3), y = Math.min(ground(z), top), x = d * (WIDE + 1.7); if (z < end + 3) continue; s.can(step, 0.6, 0.35, [x, y + 0.15, z], undefined, 0.5, 6); s.can(step, 0.26, 1.6, [x, y + 1.1, z], undefined, 0.22, 12); s.can(step, 0.3, 0.3, [x, y + 2, z], undefined, 0.62, 6); s.can(lit, 0.34, 0.62, [x, y + 2.45, z], undefined, 0.34, 6); for (let q = 0; q < 6; q++) { const a = q * 1.0472; s.box(step, [0.13, 0.7, 0.13], [x + Math.cos(a) * 0.42, y + 2.45, z + Math.sin(a) * 0.42]); } s.can(step, 0.92, 0.55, [x, y + 3.05, z], undefined, 0.14, 6); s.ball(step, 0.17, [x, y + 3.45, z]); s.pool("#ff9a3c", 0.55, [x, y + 2.45, z + 0.7], 4.6, 4.6, [0, 0, 0]); s.pool("#ff9a3c", 0.3, [x - d * 1.2, y + 0.12, z], 5, 5, [-Math.PI / 2 + Math.atan(SLOPE) * (z < -4 ? 1 : 0), 0, 0]); }
    const warm = s.lamp("#ffa04a", 26, [0, 4, 0], 14); s.tick(({ t, camera }) => { const z = camera.position.z - 7; warm.position.set(-WIDE - 0.6, Math.min(ground(z), top) + 2.8, z); warm.intensity = 24 + Math.sin(t * 11) * 2 + Math.sin(t * 27) * 1.5; });

    // Wisteria: bent trunks on both sides, and long clusters of flowers over the steps.
    const petals = new THREE.IcosahedronGeometry(0.115, 0), many = 46, bunch: number[] = [], normal: number[] = [], shade: number[] = [], c = new THREE.Color(), hi = new THREE.Color("#e6d0ff"), lo = new THREE.Color("#7a55d8");
    for (let i = 0; i < many; i++) { const k = i / many, a = i * 2.4, r = 0.3 * (1 - k) ** 0.65 * (0.7 + hash(i) * 0.5), v = petals.toNonIndexed(), q = v.attributes.position, m = v.attributes.normal, f = 1 - k * 0.45; c.copy(hi).lerp(lo, k * 0.85 + hash(i + 3) * 0.2); for (let j = 0; j < q.count; j++) { bunch.push(q.getX(j) * f + Math.cos(a) * r, q.getY(j) * f * 0.8 - k * 2.1, q.getZ(j) * f + Math.sin(a) * r); normal.push(m.getX(j), m.getY(j), m.getZ(j)); shade.push(c.r, c.g, c.b); } }
    const cluster = new THREE.BufferGeometry(); cluster.setAttribute("position", new THREE.Float32BufferAttribute(bunch, 3)); cluster.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3)); cluster.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3));
    const flower = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: "#4a2f9a", emissiveIntensity: 0.55 }), places: { at: V3; size: V3 }[] = [];
    for (let i = 0; i < Math.ceil((8 - end) / 7); i++) for (const d of [-1, 1]) {
      const z = 5 - i * 7 - (d > 0 ? 2.5 : 0), y = Math.min(ground(z), top), x = d * between(7.2, 8.6, i + d), h = between(9.6, 11.4, i * 3 + d); s.cable(bark, 0.42, [[x, y - 0.5, z], [x + d * 0.5, y + 3, z + 0.4], [x - d * 0.4, y + 6, z - 0.3], [x - d * 1.6, y + h, z]], 30, 12); s.cable(bark, 0.2, [[x + 0.3, y - 0.3, z + 0.3], [x - d * 0.4, y + 2.6, z - 0.4], [x + d * 0.4, y + 5.4, z + 0.4], [x - d * 1.4, y + h - 0.4, z]], 30, 9);
      for (let b = 0; b < 6; b++) { const reach = between(2.4, 7.4, i * 11 + b + d), dz = between(-3.4, 3.4, i * 7 + b), tip: V3 = [x - d * (1.4 + reach), y + h + between(-0.4, 1.1, i + b), z + dz]; s.cable(bark, 0.1, [[x - d * 1.5, y + h - 0.2, z], [x - d * (1.4 + reach * 0.5), y + h + 0.7, z + dz * 0.5], tip], 14, 7); for (let q = 0; q < (mobile ? 3 : 6); q++) { const f = 0.25 + (q / 6) * 0.8, Z = z + dz * f + between(-0.5, 0.5, b * 9 + q), X = x - d * (1.4 + reach * f); places.push({ at: [X, y + h + 0.45 - Math.abs(f - 0.5) * 0.6, Z], size: [between(0.9, 1.5, b + q * 3), between(0.8, Math.abs(X) < 3 ? 1.15 : 2.1, b * 5 + q), between(0.9, 1.5, b + q * 3)] }); } }
    }
    const hung = s.crowd(flower, cluster, places.length, (i) => ({ ...places[i], turn: [0, hash(i) * 6, 0] as V3 })); hung.castShadow = false;

    // Water: it starts when you pass the last piece.
    const wet = water(n, end + 3, spot(n, narrow)[2]); s.add(wet.mesh); const chill = s.lamp("#4a8cff", 0, [0, 0, 0], 16);
    s.tick(({ t, u }) => { wet.uniforms.time.value = t; const k = smooth(n + 0.05, n + 0.85, u); wet.uniforms.head.value = k * 1.05; wet.uniforms.tail.value = smooth(n + 0.6, n + 1.5, u) * 0.75; wet.mesh.visible = k > 0.001; const z = spot(n, narrow)[2] + 2 - k * 12; chill.position.set(0, ground(z) + 4, z); chill.intensity = 40 * Math.sin(Math.PI * Math.min(1, k * 1.05)); });

    // The top: the moon, and a sword standing in a rock.
    const moonMap = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false, uniforms: { noiseMap: { value: noiseMap } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `varying vec2 vUv; ${NOISE}\nvoid main() { vec2 p = (vUv - 0.5) * 2.0; float d = length(p), sea = smoothstep(0.42, 0.72, noise2(p * 2.6 + 4.0) * 0.6 + noise2(p * 6.0) * 0.3 + noise2(p * 14.0) * 0.1), disc = 1.0 - smoothstep(0.612, 0.622, d); vec3 c = mix(vec3(1.0, 0.97, 0.86), vec3(0.62, 0.65, 0.84), sea); float halo = pow(max(0.0, 1.0 - d), 2.0) * 0.8; gl_FragColor = vec4(mix(vec3(0.6, 0.66, 1.15), c, disc), max(disc, halo));\n#include <colorspace_fragment>\n}` });
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(46, 46), moonMap); moon.renderOrder = -0.5; moon.frustumCulled = false; s.add(moon); s.tick(({ camera, u }) => { const near = smooth(n + 0.1, n + 1, u); moon.position.set(camera.position.x * 0.9, camera.position.y + 13 - near * 9.5, camera.position.z - 70); moon.lookAt(camera.position); });
    const rock = stone(3).scale(2.1, 1.15, 1.7); s.put(rough("#6d7183", { grain: 0.6, size: 3, bump: 6, stain: "#47553f" }), rock, [0, top + 0.35, end - 2]);
    const steel = metal("#dfe8f5", 0.16), dusk = metal("#26303f", 0.3), wrap = plain("#22304f", { roughness: 0.9 }), pale = plain("#e9e2d2", { roughness: 0.9 });
    const sword = s.part((p) => { const blade = new THREE.Shape(); blade.moveTo(0, 0); blade.quadraticCurveTo(0.22, 2.4, 0, 5); blade.lineTo(-0.2, 5); blade.quadraticCurveTo(0.03, 2.4, -0.2, 0.25); p.slab(dusk, blade, 0.05, [0, 0, -0.025]); const edge = new THREE.Shape(); edge.moveTo(0.02, 0); edge.quadraticCurveTo(0.25, 2.4, 0.03, 5); edge.lineTo(-0.05, 5); edge.quadraticCurveTo(0.17, 2.4, -0.04, 0.05); p.slab(steel, edge, 0.035, [0, 0, -0.0175]); p.can(gold, 0.36, 0.07, [-0.09, 5.04, 0], undefined, 0.36, 28); p.can(steel, 0.15, 0.12, [-0.09, 4.95, 0], undefined, 0.15, 14); p.rod(pale, 0.115, [-0.09, 5.08, 0], [-0.2, 6.5, 0], 0.105, 14); for (let i = 0; i < 9; i++) { const y = 5.18 + i * 0.15, x = -0.095 - i * 0.0115; for (const d of [-1, 1]) p.box(wrap, [0.29, 0.055, 0.25], [x, y, 0], [0, 0, d * 0.5]); } p.ball(gold, 0.13, [-0.205, 6.53, 0], [1, 0.7, 1]); }, [0.1, top + 1.0, end - 2]); sword.rotation.set(0.05, -0.35, 0.16);
    s.pool("#9db6ff", 0.6, [0, top + 0.1, end - 1], 13, 10); for (const d of [-1, 1]) { s.can(step, 0.6, 0.35, [d * 4.6, top, end - 1], undefined, 0.5, 6); s.can(step, 0.26, 1.8, [d * 4.6, top + 1, end - 1], undefined, 0.22, 12); s.can(paper, 0.5, 0.95, [d * 4.6, top + 2.4, end - 1], undefined, 0.5, 16); s.can(black, 0.42, 0.12, [d * 4.6, top + 2.95, end - 1]); s.pool("#ffb45a", 0.5, [d * 4.6, top + 2.4, end - 0.4], 5, 5, [0, 0, 0]); }

    // The name comes in on one stroke.
    const face = plain("#d9d2c6", { roughness: 0.6 }), cut = plain("#b3141c", { roughness: 0.45 });
    s.title(title, [face, cut], { at: [0, narrow ? 1.7 : 2.1, 0], width: narrow ? 5 : 11.4, deep: 0.9, gap: 26, tight: 0.7, enter: (letter, order, age) => { const k = 1 - smooth(0, 1, (age - 0.15 - order * 0.45) / 0.22); letter.visible = k < 0.999; letter.position.x = letter.userData.x - k * 3; letter.scale.x = letter.userData.s * (1 + k * 2.5); } });
    s.flakes("petal", { count: 150, size: [0.13, 0.17], colors: ["#d9bcff", "#9a78ee"], fall: [0.35, -0.55, 0.15], box: [18, 12, 18], power: 1.1 });
    s.motes({ count: 90, color: "#ffd88a", power: 2.2, size: 0.05, drift: [0.08, 0.12, 0.05], blink: 0.9 });
  },
} satisfies WorldSet;
