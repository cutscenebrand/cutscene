import * as THREE from "three";
import title from "../titles/michael";
import { NOISE, noiseMap } from "../../film/snow";
import { facade, smoke } from "../props";
import { back, between, brick, drawing, facing, glow, hash, metal, plain, rough, smooth, type V3 } from "../site";
import type { WorldSet } from "../types";

/** A side street at night whose paving lights up under every step. It ends at a red curtain; the curtain opens on a stage in front of a full stadium. */
let GAP = 9, FIRST = 10;
const HOOK = 5.6, HALF = 5.4, BEAT = 60 / 117;
const side = (i: number) => (i % 2 ? 1 : -1);
const spot = (i: number, narrow: boolean): V3 => [side(i) * (narrow ? 0 : 1.2), HOOK, -FIRST - (i - 1) * GAP];
const END = (n: number) => -FIRST - (n - 1) * GAP - 16;

export default {
  title,
  // On a phone the camera stands further back, so the pieces hang further apart.
  fit(narrow) { GAP = narrow ? 11.8 : 9; FIRST = narrow ? 12 : 10; },
  air: { color: "#0d1433", near: 14, far: 64 },
  light: { fill: ["#8fa6ff", "#2a2348", 0.85], key: ["#ffffff", 4.4, [-3, 5, 8]] },
  rim: "#8fb4ff", wind: 0.3, hand: 0.8,
  lens: { blur: 0.75, sharp: 5, bloom: 0.9, vignette: 0.45, corner: new THREE.Color("#04061a") },
  spot: (i, _n, narrow) => ({ at: spot(i, narrow), turn: side(i) * -0.12 }),
  shot(i, n, narrow) {
    if (!i) { const w = narrow ? 5 : 12.2; return { eye: [0, 2.4, back(w, narrow)], aim: [0, narrow ? 3.2 : 3.5, 0] }; }
    if (i > n) return { eye: [0, 3.2, END(n) + (narrow ? 6 : 2.5)], aim: [0, narrow ? 3.5 : 3.7, END(n) - 9] };
    return facing(spot(i, narrow), narrow, { turn: side(i) * -0.12, side: side(i) * -0.12, lift: -0.15 });
  },
  via: (i, _n, narrow) => (i ? [side(i) * -2, 3.3, spot(i, narrow)[2] + 1] : [0, 3, 5]),
  build(s) {
    const { n, narrow, mobile } = s, end = END(n), long = 34 - end, mid = 20 - long / 2;
    s.sky({ high: "#0b1a5c", mid: "#1c3a9c", low: "#4a4fb8", stars: 0.9, clouds: { color: "#3a55c8", power: 0.5, speed: 0.015 } });

    // The paving: dark glass in steel frames. Every tile keeps its own light.
    const size = 1.8, cols = 6, rows = Math.ceil((14 - end) / size), steel = metal("#59627a", 0.35), frame = metal("#2a3044", 0.4), stone = rough("#4b4f63", { size: 5, bump: 3, grain: 0.5 }), wet = rough("#2c3042", { size: 7, bump: 3, roughness: 0.3, metalness: 0.2 });
    s.floor(frame, cols * size + 0.3, rows * size, [0, 0.005, 14 - (rows * size) / 2]); s.floor(wet, 26, long + 10, [0, -0.02, mid]);
    const plate = new THREE.BoxGeometry(size * 0.94, 0.1, size * 0.94), tileMap = drawing(128, 128, (g) => { const c = g.createRadialGradient(64, 64, 8, 64, 64, 92); c.addColorStop(0, "#ffffff"); c.addColorStop(0.55, "#b9b9b9"); c.addColorStop(1, "#5a5a5a"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.strokeStyle = "rgba(255,255,255,0.5)"; g.lineWidth = 3; g.strokeRect(6, 6, 116, 116); });
    const tiles = new THREE.InstancedMesh(plate, new THREE.MeshBasicMaterial({ map: tileMap, toneMapped: false }), cols * rows), o = new THREE.Object3D(), c = new THREE.Color(), dark = new THREE.Color("#0c1230"), tones = ["#ffffff", "#3a86ff", "#ffe2a0", "#bcd8ff"].map((x) => new THREE.Color(x)), lit = new Float32Array(cols * rows);
    const placeOf = (k: number): [number, number] => [((k % cols) - (cols - 1) / 2) * size, 14 - (Math.floor(k / cols) + 0.5) * size];
    for (let k = 0; k < cols * rows; k++) { const [x, z] = placeOf(k); o.position.set(x, 0.02, z); o.updateMatrix(); tiles.setMatrixAt(k, o.matrix); tiles.setColorAt(k, dark); } tiles.frustumCulled = false; s.add(tiles);
    s.tick(({ t, dt, camera }) => {
      const beat = Math.floor(t / BEAT), soft = 1 - (t / BEAT - beat) * 0.55, foot = camera.position.z - 4.4, step = beat % 2 ? 1 : -1;
      for (let k = 0; k < lit.length; k++) {
        const [x, z] = placeOf(k), near = Math.abs(z - foot + step * 0.6) < size * 0.55 && Math.abs(x - step * 0.9) < size * 0.55, ahead = z < foot + 3 && z > foot - 26, pick = ahead && hash(k * 3 + beat * 17) > 0.83;
        lit[k] = Math.max(lit[k] - dt * 1.25, near ? 1.25 : pick ? 0.8 : 0.03); c.copy(dark).lerp(tones[Math.floor(hash(k + (near ? 0 : beat)) * 4) % 4], Math.min(1, lit[k]) * (near ? 1 : 0.85)).multiplyScalar(0.7 + lit[k] * 0.75 * soft); tiles.setColorAt(k, c);
      }
      tiles.instanceColor!.needsUpdate = true;
    });

    // Both sides: brick houses, a chemist's, a record shop, a cinema; their signs in glass tubes.
    const walls = [facade({ wall: "#4d2f33", bricks: true, seed: 3, share: 0.34, lit: "#ffc87a", bay: 3.6, floor: 5.8 }), facade({ wall: "#3a3f5c", bricks: true, seed: 8, share: 0.3, lit: "#ffd9a0", bay: 3.8, floor: 6 }), facade({ wall: "#5a4a58", seed: 14, share: 0.36, lit: "#ffcf8a", bay: 3.4, floor: 5.6 })], black = plain("#12131c", { roughness: 0.5 }), brass = metal("#d8b05a", 0.3);
    const words: [string, string][] = [["RECORDS", "#ff4fa0"], ["CINEMA", "#ffcf4a"], ["CLUB 30", "#3a86ff"], ["DINER", "#ff6a3c"], ["HOTEL", "#7df0d0"], ["ARCADE", "#b58cff"]];
    const signs = words.map(([text, color]) => drawing(512, 160, (g) => { g.fillStyle = "#000"; g.fillRect(0, 0, 512, 160); g.font = "bold 92px 'Arial Rounded MT Bold', Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.shadowColor = color; g.shadowBlur = 26; g.strokeStyle = color; g.lineWidth = 9; g.strokeText(text, 256, 84, 470); g.shadowBlur = 0; g.strokeStyle = "#fff"; g.lineWidth = 2.5; g.strokeText(text, 256, 84, 470); }));
    // What stands in the shop windows, drawn: lamps above, shelves, bottles, records and a coat on a stand.
    const displays = [["#ffb866", "#5a2a14"], ["#ff8fb8", "#4a1532"], ["#8fbcff", "#16294f"]].map(([light, deep], v) => {
      const m = new THREE.MeshBasicMaterial({ toneMapped: false, map: drawing(1024, 600, (g) => {
        const back = g.createLinearGradient(0, 0, 0, 600); back.addColorStop(0, light); back.addColorStop(0.75, deep); back.addColorStop(1, "#120d14"); g.fillStyle = back; g.fillRect(0, 0, 1024, 600);
        for (let i = 0; i < 4; i++) { const x = 130 + i * 255, c = g.createRadialGradient(x, 60, 6, x, 170, 260); c.addColorStop(0, "rgba(255,248,226,.95)"); c.addColorStop(0.2, "rgba(255,236,196,.42)"); c.addColorStop(1, "rgba(255,236,196,0)"); g.fillStyle = c; g.fillRect(x - 260, 0, 520, 600); }
        const dark = (a: number) => `rgba(18,12,20,${a})`;
        for (const y of [250, 400]) { g.fillStyle = dark(0.75); g.fillRect(0, y, 1024, 12); for (let x = 14; x < 1010;) { const k = hash(x * 3 + y + v * 7), w = 16 + k * 34, h = 46 + hash(x + y + v) * 66; g.fillStyle = dark(0.42 + k * 0.4); if (v === 1) { g.beginPath(); g.arc(x + 34, y - 36, 35, 0, 7); g.fill(); g.fillStyle = light; g.beginPath(); g.arc(x + 34, y - 36, 9, 0, 7); g.fill(); x += 84; } else { g.fillRect(x, y - h, w, h); g.fillRect(x + w * 0.35, y - h - 16, w * 0.3, 18); x += w + 8 + hash(x) * 46; } } }
        g.fillStyle = dark(0.88); g.fillRect(0, 548, 1024, 52); for (const x of [250, 770]) { g.beginPath(); g.moveTo(x - 62, 300); g.quadraticCurveTo(x, 262, x + 62, 300); g.lineTo(x + 78, 500); g.lineTo(x - 78, 500); g.fill(); g.fillRect(x - 5, 230, 10, 330); }
        // The street shines back in the glass.
        g.fillStyle = "rgba(255,255,255,.07)"; for (const x of [90, 420, 800]) { g.beginPath(); g.moveTo(x, 600); g.lineTo(x + 190, 0); g.lineTo(x + 280, 0); g.lineTo(x + 90, 600); g.fill(); }
      }) }); return Object.assign(m, { ownUv: true });
    });
    let shop = 0;
    for (const d of [-1, 1]) for (let i = 0; 9 - i * 8.2 > end + 3; i++) {
      const k = i * 2 + (d > 0 ? 1 : 0), z = 9 - i * 8.2, h = between(13, 22, k + 2), face = d * (HALF + 2.4), X = d * (HALF + 5.4); s.box(walls[k % 3], [6, h - 4.6, 8], [X, 4.6 + (h - 4.6) / 2, z]); s.box(stone, [6.4, 0.5, 8.1], [X, h, z]); s.box(stone, [6.3, 0.45, 8.1], [X, 4.7, z]); s.box(black, [5.8, 4.6, 8], [X, 2.3, z]);
      // The shop window, warm behind its glass.
      s.sheet(displays[k % 3], 4.6, 2.7, [face + d * 0.01, 2.35, z + 0.9], [0, -d * Math.PI / 2, 0]); for (let q = 0; q < 4; q++) s.box(black, [0.16, 2.8, 0.1], [face - d * 0.02, 2.35, z - 1.4 + q * 1.53]); s.box(black, [0.16, 0.09, 4.7], [face - d * 0.02, 3.1, z + 0.9]); s.box(stone, [0.5, 0.9, 4.9], [face, 0.45, z + 0.9]); s.box(plain(["#7a1f2b", "#2b4f8f", "#3d5a4a"][k % 3], { roughness: 0.6 }), [0.3, 3.8, 1.5], [face + d * 0.05, 1.9, z - 2.7]); s.ball(brass, 0.09, [face - d * 0.16, 1.9, z - 2.2]);
      const map = signs[shop % 6], color = words[shop++ % 6][1], sign = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.44), new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.7, 1.7, 1.7), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false })); sign.position.set(face - d * 0.3, 5.7, z); sign.rotation.y = -d * Math.PI / 2; s.add(sign); s.box(black, [0.16, 1.5, 4.8], [face - d * 0.08, 5.7, z]); const pool = s.pool(color, 0.34, [face - d * 1.4, 0.03, z], 5, 7); s.tick(({ t }) => { const on = Math.sin(t * 31 + k) * Math.sin(t * 2.3 + k * 2) > 0.93 ? 0.35 : 1; (sign.material as THREE.MeshBasicMaterial).color.setScalar(1.7 * on); pool.value = 0.34 * on; });
    }
    for (const d of [-1, 1]) { s.box(stone, [2, 0.24, long], [d * (HALF + 1.2), 0.1, mid]); s.box(stone, [0.2, 0.3, long], [d * (HALF + 0.15), 0.12, mid]); }

    // Lamp posts that come on as you reach them, bins, a hydrant.
    const bulbs: { z: number; m: THREE.MeshBasicMaterial; p: { value: number }; q: { value: number } }[] = [];
    for (let i = 0; i <= n + 1; i++) { const d = side(i), x = d * (HALF + 0.75), z = 0.5 - i * GAP; if (z < end + 5) break; s.can(steel, 0.24, 0.7, [x, 0.55, z], undefined, 0.16, 14); s.rod(steel, 0.09, [x, 0.6, z], [x, 6.6, z], 0.07, 12); s.cable(steel, 0.06, [[x, 6.5, z], [x - d * 0.2, 7.1, z], [x - d * 0.9, 7.2, z], [x - d * 1.4, 6.95, z]], 18, 8); s.can(black, 0.46, 0.28, [x - d * 1.4, 6.8, z], undefined, 0.16, 20); const m = glow("#ffe6b8", 2.4); s.ball(m, 0.24, [x - d * 1.4, 6.6, z], [1, 0.7, 1]); bulbs.push({ z, m, p: s.beam("#ffe0a8", 0.3, [x - d * 1.4, 6.6, z], [x - d * 1.5, 0.05, z], 2.9, 0.3), q: s.pool("#ffdca0", 0.6, [x - d * 1.5, 0.09, z], 6.6) }); }
    s.tick(({ camera }) => bulbs.forEach((b) => { const on = 0.15 + 0.85 * smooth(24, 12, camera.position.z - b.z); b.m.color.set("#ffe6b8").multiplyScalar(2.4 * on); b.p.value = 0.3 * on; b.q.value = 0.6 * on; }));
    const red = plain("#b3251d", { roughness: 0.45 }); for (const [x, z] of [[HALF + 1.1, -4], [-HALF - 1.1, -15]]) { s.can(red, 0.26, 1, [x, 0.7, z], undefined, 0.24, 18); s.ball(red, 0.27, [x, 1.25, z]); s.can(red, 0.12, 0.8, [x, 0.95, z], [0, 0, Math.PI / 2]); s.can(red, 0.36, 0.12, [x, 0.3, z]); }

    // A soft white spotlight finds every piece.
    for (let i = 1; i <= n; i++) { const [x, y, z] = spot(i, narrow); s.beam("#dfeaff", 0.2, [x * 0.4, 13, z - 2.4], [x, 0.1, z - 0.6], 2.6, 0.3); s.pool("#cfe0ff", 0.55, [x, 0.12, z - 0.6], 6, 5); s.box(steel, [HALF * 2 + 4, 0.09, 0.09], [0, y + 1.3, z]); s.box(steel, [HALF * 2 + 4, 0.09, 0.09], [0, y + 1.75, z]); for (let q = -9; q < 9; q++) s.rod(steel, 0.025, [q * 0.82, y + 1.3, z], [(q + 1) * 0.82, y + (q % 2 ? 1.3 : 1.75), z]); s.rod(steel, 0.02, [x, y, z], [x, y + 1.3, z]); }

    // The curtain. It parts in two waves, and behind it are the lights, the stage and the people.
    const velvet = new THREE.MeshStandardMaterial({ color: "#a80f1c", roughness: 0.85, side: THREE.DoubleSide, emissive: "#3a0308", emissiveIntensity: 0.6 }), W = HALF + 3, halves = [-1, 1].map((d) => { const g = new THREE.PlaneGeometry(W, 13, 90, 10).translate(0, 6.5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / 13; p.setZ(i, Math.sin(x * 5.2) * 0.3 * (1.15 - y * 0.4) + Math.sin(x * 11 + 1) * 0.07); } g.computeVertexNormals(); const m = new THREE.Mesh(g, velvet); m.castShadow = m.receiveShadow = true; m.position.set(d * W / 2, 0, end + 4); s.add(m); return { m, d }; });
    s.tick(({ u, t }) => { const k = smooth(n + 0.12, n + 0.75, u); halves.forEach(({ m, d }) => { m.scale.x = 1 - k * 0.78; m.position.x = d * (W / 2 + k * W * 0.4); m.rotation.y = Math.sin(t * 0.9 + d) * 0.015; }); });
    s.box(plain("#6d0a14", { roughness: 0.8 }), [W * 2 + 1, 2.2, 0.5], [0, 12.4, end + 4.5]); s.rod(brass, 0.1, [-W, 11.3, end + 4.8], [W, 11.3, end + 4.8]); for (let q = -14; q <= 14; q++) s.ball(brass, 0.14, [q * 0.58, 11.15, end + 4.8], [0.7, 1.4, 0.7]);

    // The stage: boards that shine, a stand with a hat on it, one white glove, and a thousand small lights.
    const boards = plain("#0b0e1c", { roughness: 0.16, metalness: 0.4 }); s.box(boards, [30, 0.5, 13], [0, -0.13, end - 3]); for (let q = -7; q <= 7; q++) s.box(glow(q % 2 ? "#3a86ff" : "#ffffff", 1.5), [1.5, 0.14, 0.1], [q * 1.85, 0.05, end - 9.45]);
    const Z = end - 6, chrome = metal("#d5dbe6", 0.16), felt = plain("#15151b", { roughness: 0.75 }); s.can(chrome, 0.75, 0.1, [0, 0.18, Z], undefined, 0.68, 32); s.rod(chrome, 0.05, [0, 0.2, Z], [0, 3.5, Z], 0.04, 12);
    s.put(felt, new THREE.LatheGeometry([[0, 0.62], [0.2, 0.66], [0.4, 0.6], [0.47, 0.42], [0.5, 0.06], [0.54, 0], [0.86, -0.02], [0.93, 0.06], [0.9, 0], [0.52, -0.06]].map(([a, b]) => new THREE.Vector2(a, b)), 48), [0, 3.52, Z], [0.16, 0.3, -0.12], [1, 1, 1.12]); s.can(plain("#05060a", { roughness: 0.35 }), 0.515, 0.16, [0.01, 3.66, Z], [0.16, 0.3, -0.12], 0.5, 44);
    const glitter = new THREE.MeshPhysicalMaterial({ color: "#f4f7ff", roughness: 0.25, metalness: 0.35, emissive: "#7f9ad8", emissiveIntensity: 0.4 }), glove = s.part((p) => { p.ball(glitter, 0.26, [0, 0, 0], [0.95, 1.12, 0.5]); for (let q = 0; q < 4; q++) { const x = (q - 1.5) * 0.125, h = 0.4 - Math.abs(q - 1.4) * 0.05; p.rod(glitter, 0.066, [x, -0.16, 0], [x * 1.25, -0.3 - h, 0.05], 0.056, 12); p.ball(glitter, 0.057, [x * 1.25, -0.3 - h, 0.05]); } p.rod(glitter, 0.07, [0.18, 0.04, 0], [0.42, -0.26, 0.06], 0.058, 12); p.ball(glitter, 0.06, [0.42, -0.26, 0.06]); p.can(glitter, 0.2, 0.3, [0, 0.34, 0], undefined, 0.23, 24); for (let q = 0; q < 90; q++) { const a = hash(q) * 6.3, r = Math.sqrt(hash(q + 9)) * 0.23, y = between(-0.25, 0.45, q + 4); p.ball(glow("#ffffff", 1.5), 0.011, [Math.cos(a) * r, y, 0.13 * Math.sqrt(Math.max(0, 1 - (r / 0.27) ** 2)) + 0.012]); } }, [0.52, 2.55, Z + 0.12]); glove.rotation.z = 0.1; s.rod(chrome, 0.03, [0, 3.05, Z], [0.52, 3.0, Z + 0.1], 0.03, 8);
    s.beam("#ffffff", 0.6, [0, 15, Z - 2], [0, 0.1, Z], 2.5, 0.3); s.pool("#ffffff", 1.1, [0, 0.2, Z], 7.4); const key = s.lamp("#ffffff", 0, [0, 7, Z + 2.5], 14), sweep = Array.from({ length: mobile ? 5 : 9 }, (_, i) => { const x = (i - (mobile ? 2 : 4)) * (mobile ? 5 : 3.2), g = new THREE.Group(); g.position.set(x, 0.3, end - 12); s.add(g); const p = s.beam(i % 2 ? "#3a86ff" : "#dbe8ff", 0.5, [0, 0, 0], [0, 26, 0], 2.8, 0.14); g.add(s.root.children[s.root.children.length - 1]); return { g, p, i }; });
    s.tick(({ t, u }) => { const k = smooth(n + 0.2, n + 0.7, u); key.intensity = 42 * k; sweep.forEach(({ g, p, i }) => { g.rotation.z = Math.sin(t * 0.7 + i * 0.7) * 0.42; g.rotation.x = 0.16 + Math.cos(t * 0.5 + i) * 0.12; p.value = 0.55 * k; }); });
    const crowd = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { time: { value: 0 }, power: { value: 0 }, noiseMap: { value: noiseMap } }, vertexShader: `attribute float seed; varying float vA; varying vec3 vC; uniform float time, power; ${NOISE.includes("varying") ? "" : ""} void main() { vec3 p = position; p.y += sin(time * 6.13 + seed * 4.0) * 0.16; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; float flash = step(0.985, fract(sin(floor(time * 3.0 + seed * 9.0) * 12.9 + seed * 78.2) * 4375.5)); vA = power * (0.35 + 0.65 * fract(seed * 7.7) + flash * 2.5); vC = mix(vec3(0.75, 0.86, 1.0), vec3(1.0, 0.86, 0.62), step(0.7, fract(seed * 3.3))); gl_PointSize = (90.0 + flash * 260.0) / -m.z; }`, fragmentShader: "varying float vA; varying vec3 vC; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * vA * pow(max(0.0, 1.0 - d), 1.6) * 1.6, 1.0);\n#include <colorspace_fragment>\n}" });
    const people = mobile ? 900 : 2200, pos = new Float32Array(people * 3), seed = new Float32Array(people); for (let i = 0; i < people; i++) { const row = Math.floor(hash(i) * 22), a = (hash(i + 5000) - 0.5) * 2.1, r = 13 + row * 1.7; pos.set([Math.sin(a) * r, -1.6 + Math.max(0, row - 4) * 0.78 + hash(i + 900) * 0.35, end - 8 - Math.cos(a) * r], i * 3); seed[i] = hash(i + 77); } const points = new THREE.BufferGeometry(); points.setAttribute("position", new THREE.BufferAttribute(pos, 3)); points.setAttribute("seed", new THREE.BufferAttribute(seed, 1)); const cloud = new THREE.Points(points, crowd); cloud.frustumCulled = false; cloud.renderOrder = 3; s.add(cloud);
    s.box(glow("#080d26", 1, { fog: false }), [90, 50, 0.2], [0, 12, end - 48]); s.tick(({ t, u }) => { crowd.uniforms.time.value = t; crowd.uniforms.power.value = smooth(n + 0.15, n + 0.6, u); cloud.visible = u > n + 0.1; });
    for (const x of [-6, 0, 6]) smoke(s, [x, 0.1, end - 7.6], { count: mobile ? 4 : 6, tall: 3, wide: 5, lean: 1.2, speed: 0.09, color: "#9db8ff", opacity: 0.3, power: (u) => smooth(n + 0.2, n + 0.6, u) });

    // The name in one line of gold, inside a frame of running bulbs.
    const gold = new THREE.MeshStandardMaterial({ color: "#ffd98a", metalness: 0.75, roughness: 0.24, emissive: "#d08a24", emissiveIntensity: 0.8 }), lift = (u: number) => smooth(0.12, 0.55, u) * 13, w = narrow ? 5 : 12.2, y = narrow ? 1.9 : 2.5;
    s.title(title, [gold, metal("#9a6a22", 0.35)], { at: [0, y, 0], width: w * 0.94, deep: 0.8, gap: 18, tight: 0.7, enter: (letter, order, age, { t, u }) => { const k = Math.max(0, 1 - Math.max(0, age - 0.15 - order * 0.7) / 0.5); letter.visible = k < 1; letter.rotation.y = k * 3.1; letter.position.y = letter.userData.y + Math.max(0, Math.sin((t / BEAT) * Math.PI - order * 5)) * 0.05 + lift(u); } });
    const top = y + (narrow ? 4.0 : 2.75), foot = y - 0.7, half = w / 2 + (narrow ? 0.05 : 0.55), at: V3[] = [], pitch = narrow ? 0.38 : 0.46; for (let x = -half; x <= half + 0.01; x += pitch) at.push([x, top, -0.5]); for (let q = top - pitch; q > foot; q -= pitch) at.push([half, q, -0.5]); for (let x = half; x >= -half - 0.01; x -= pitch) at.push([x, foot, -0.5]); for (let q = foot + pitch; q < top; q += pitch) at.push([-half, q, -0.5]);
    const sign = s.part((p) => { p.box(black, [half * 2 + 0.5, top - foot + 0.5, 0.24], [0, (top + foot) / 2, -0.72]); for (const q of [top + 0.28, foot - 0.28]) p.box(brass, [half * 2 + 0.7, 0.08, 0.4], [0, q, -0.6]); for (const q of [-half - 0.3, half + 0.3]) { p.box(brass, [0.08, top - foot + 0.6, 0.4], [q, (top + foot) / 2, -0.6]); p.rod(steel, 0.05, [q * 0.7, top + 0.3, -0.7], [q * 0.7, top + 14, -0.7]); } });
    const ring = s.crowd(new THREE.MeshBasicMaterial({ toneMapped: false }), new THREE.SphereGeometry(0.095, 12, 8), at.length, (i) => ({ at: at[i], color: "#ffd98a" })), hot = new THREE.Color("#ffd48a"); s.tick(({ t, u }) => { sign.visible = ring.visible = u < 1.6; if (u > 1.6) return; sign.position.y = ring.position.y = lift(u); const step = Math.floor(t / (BEAT / 2)); for (let i = 0; i < at.length; i++) ring.setColorAt(i, c.copy(hot).multiplyScalar((i + step) % 3 === 0 ? 2.8 : 0.45)); ring.instanceColor!.needsUpdate = true; });
    s.motes({ count: 220, color: "#cfdcff", size: 0.03, drift: [0.1, 0.1, 0.05] });
  },
} satisfies WorldSet;
