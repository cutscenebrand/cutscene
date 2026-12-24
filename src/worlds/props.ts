import * as THREE from "three";
import { NOISE, noiseMap } from "../film/snow";
import { between, drawing, hash, metal, plain, type Site, type V3 } from "./site";

/** Things that more than one film needs. */

/** A soft uneven puff of smoke. */
export const puff = () => drawing(128, 128, (g) => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(hash(i)) * 34, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, s = 14 + hash(i + 7) * 16, c = g.createRadialGradient(x, y, 0, x, y, s); c.addColorStop(0, "rgba(255,255,255,0.22)"); c.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = c; g.fillRect(0, 0, 128, 128); } });

/** Smoke or steam that climbs from a point without end. `power` says how thick it is at each moment. */
export function smoke(s: Site, at: V3, o: { count?: number; color?: string; tall?: number; wide?: number; speed?: number; lean?: number; power?: (u: number, t: number) => number; opacity?: number } = {}) {
  const map = puff(), n = o.count ?? 12, tall = o.tall ?? 7;
  const all = Array.from({ length: n }, () => { const q = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: o.color ?? "#ffffff", transparent: true, depthWrite: false, opacity: 0 })); q.renderOrder = 4; s.add(q); return q; });
  s.tick(({ t, u }) => { const power = o.power ? o.power(u, t) : 1; all.forEach((q, i) => {
    const k = (t * (o.speed ?? 0.1) + i / n) % 1, m = q.material as THREE.SpriteMaterial; q.visible = power > 0.01; if (!q.visible) return;
    q.position.set(at[0] + (hash(i + 3) - 0.5) * (o.wide ?? 0.5) + k * k * (o.lean ?? 2) + Math.sin(i * 9 + t * 0.4) * 0.3 * k, at[1] + k * tall, at[2] + Math.cos(i * 5) * k * 0.6);
    q.scale.setScalar((0.12 + k * 0.7) * tall * 0.9); m.opacity = (o.opacity ?? 0.7) * power * Math.min(1, k * 12) * (1 - k) ** 1.2; m.rotation = i + k * 1.4;
  }); });
}

/** Real-looking fire: tongues that tear off and climb. `at` is the middle of its foot. */
export function fire(s: Site, at: V3, w: number, h: number, o: { hot?: string; cool?: string; power?: number; turn?: number } = {}) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { time: { value: 0 }, noiseMap: { value: noiseMap }, hot: { value: new THREE.Color(o.hot ?? "#ffd27a") }, cool: { value: new THREE.Color(o.cool ?? "#ff4a0c") }, power: { value: o.power ?? 1.5 }, seed: { value: at[0] * 3.1 + at[2] } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform float time, power, seed; uniform vec3 hot, cool; ${NOISE}
      void main() { float y = vUv.y, x = (vUv.x - 0.5) * 2.0; x += (noise2(vec2(vUv.x * 2.0 + seed, y * 2.0 - time * 1.5)) - 0.5) * 0.7 * y;
        float n = noise2(vec2(x * 3.0 + seed, y * 2.6 - time * 2.1)) * 0.62 + noise2(vec2(x * 7.0 - seed, y * 5.5 - time * 3.6)) * 0.38;
        float body = (1.0 - x * x) * 1.15 - y * 1.25 + (n - 0.42) * 1.5 * (0.25 + y), k = smoothstep(0.05, 0.42, body) * smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.72, y + (n - 0.5) * 0.3) * smoothstep(0.0, 0.08, 0.5 - abs(vUv.x - 0.5));
        gl_FragColor = vec4(mix(cool, hot, smoothstep(0.3, 0.95, body)) * power * (0.72 + 0.56 * n) * k, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), m); mesh.position.set(...at); mesh.rotation.y = o.turn ?? 0; mesh.renderOrder = 4; s.add(mesh);
  s.tick(({ t }) => { m.uniforms.time.value = t; }); return mesh;
}

/** The front of a tall building: rows of windows with frames and sills, a few of them lit. One repeat is 6 windows wide and 4 floors tall. */
export function facade(o: { wall: string; frame?: string; glass?: [string, string]; lit?: string; share?: number; seed?: number; bay?: number; floor?: number; bricks?: boolean; wide?: number; tall?: number }) {
  const W = 1024, H = 1024, cols = 6, rows = 4, cw = W / cols, ch = H / rows, seed = o.seed ?? 1, [top, foot] = o.glass ?? ["#8fb4dc", "#2f4257"], ww = cw * (o.wide ?? 0.52), wh = ch * (o.tall ?? 0.62);
  const paint = (light: boolean) => drawing(W, H, (g) => {
    g.fillStyle = light ? "#000" : o.wall; g.fillRect(0, 0, W, H);
    if (!light) {
      if (o.bricks) for (let y = 0; y < 64; y++) for (let x = 0; x < 40; x++) { const k = hash(x * 7 + y * 131 + seed); g.fillStyle = k > 0.5 ? `rgba(255,220,190,${(k - 0.5) * 0.22})` : `rgba(20,8,4,${(0.5 - k) * 0.42})`; g.fillRect((x + (y % 2) * 0.5) * (W / 40), y * 16, W / 40 - 2, 14); }
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${hash(i) > 0.5 ? "255,245,230" : "20,14,10"},${0.03 + hash(i + 3) * 0.05})`; g.fillRect(hash(i + 9) * W, hash(i + 17) * H, 10 + hash(i + 5) * 70, 4 + hash(i + 6) * 60); }
    }
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const k = hash(x * 13 + y * 57 + seed * 7), X = x * cw + (cw - ww) / 2, Y = y * ch + (ch - wh) / 2, on = k < (o.share ?? 0.25);
      if (light) { if (on) { const c = g.createLinearGradient(0, Y, 0, Y + wh); c.addColorStop(0, o.lit ?? "#ffd08a"); c.addColorStop(1, "#8a5a2a"); g.fillStyle = c; g.fillRect(X, Y, ww, wh); g.fillStyle = "rgba(0,0,0,0.55)"; if (k * 10 % 1 > 0.5) g.fillRect(X, Y, ww, wh * (0.15 + hash(k * 99) * 0.4)); } }
      else {
        g.fillStyle = "rgba(0,0,0,0.38)"; g.fillRect(X - 9, Y - 12, ww + 18, wh + 16); const c = g.createLinearGradient(X, Y, X + ww * 0.6, Y + wh); c.addColorStop(0, top); c.addColorStop(0.55 + hash(k * 31) * 0.3, foot); c.addColorStop(1, foot); g.fillStyle = c; g.fillRect(X, Y, ww, wh);
        g.fillStyle = "rgba(255,255,255,0.13)"; g.beginPath(); g.moveTo(X + ww * 0.1, Y + wh); g.lineTo(X + ww * 0.55, Y); g.lineTo(X + ww * 0.8, Y); g.lineTo(X + ww * 0.35, Y + wh); g.fill();
        g.fillStyle = "rgba(255,255,255,0.22)"; g.fillRect(X - 13, Y + wh, ww + 26, 9); g.fillStyle = "rgba(0,0,0,0.3)"; g.fillRect(X - 13, Y + wh + 9, ww + 26, 7);
      }
      g.fillStyle = light ? "#000" : o.frame ?? "#20262b"; g.fillRect(X + ww / 2 - 3, Y, 6, wh); g.fillRect(X, Y + wh * 0.45, ww, 6); if (!light) { g.fillRect(X - 4, Y - 4, ww + 8, 6); g.fillRect(X - 4, Y, 6, wh); g.fillRect(X + ww - 2, Y, 6, wh); }
    }
  });
  const m = new THREE.MeshStandardMaterial({ map: paint(false), roughness: 0.75, emissive: "#ffffff", emissiveMap: paint(true), emissiveIntensity: 1.2 });
  for (const t of [m.map!, m.emissiveMap!]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / (6 * (o.bay ?? 5)), 1 / (4 * (o.floor ?? 7))); }
  return m;
}

/** A car seen from outside: a pressed body with arches, dark glass, wheels and lamps. It faces +x and is about 11 units long. `lamps` lights its front. */
export function car(s: Site, at: V3, turn: number, o: { paint: THREE.Material; kind?: "saloon" | "van"; lamps?: THREE.Material; flat?: boolean; open?: boolean; size?: number }) {
  const van = o.kind === "van", glass = plain("#5d7280", { roughness: 0.06, metalness: 0.92, envMapIntensity: 2.4 }), black = plain("#15171a", { roughness: 0.85 }), chrome = metal("#a9b0b4", 0.35), red = plain("#7d1712", { roughness: 0.3 }), lens = plain("#e9ece4", { roughness: 0.14, envMapIntensity: 2 });
  return s.part((p) => {
    const W = van ? 4.7 : 4.2, arch = (g: THREE.Shape, x: number) => { g.lineTo(x + 1.0, 0.75); g.absarc(x, 0.75, 0.98, 0, Math.PI, false); g.lineTo(x - 1.0, 0.75); };
    const body = new THREE.Shape(); body.moveTo(-5.4, 0.8);
    const top: [number, number][] = van ? [[-5.4, 5.4], [-5.1, 5.6], [2.2, 5.6], [3.7, 3.4], [5.2, 2.9], [5.45, 2.4], [5.45, 0.8]] : [[-5.5, 1.9], [-5.3, 2.5], [-3.2, 2.62], [2.0, 2.62], [4.9, 2.3], [5.4, 1.9], [5.45, 0.8]];
    body.moveTo(-5.4, 0.75); for (const [x, y] of top) body.lineTo(x, y); arch(body, 3.45); arch(body, -3.4); body.lineTo(-5.4, 0.75);
    p.slab(o.paint, body, W - 0.3, [0, 0, -W / 2 + 0.15], undefined, 0.15);
    p.box(black, [10.2, 0.4, W - 0.5], [0, 0.75, 0]); p.box(black, [2.1, 1.7, W - 0.7], [3.45, 1.0, 0]); p.box(black, [2.1, 1.7, W - 0.7], [-3.4, 1.0, 0]);
    if (van) {
      p.slab(glass, [[2.35, 5.3], [3.6, 3.5], [3.75, 3.5], [2.5, 5.35]], W - 0.9, [0.1, 0, -(W - 0.9) / 2]); for (const d of [-1, 1]) { p.box(glass, [1.5, 1.3, 0.06], [1.6, 4.25, d * (W / 2 + 0.02)]); p.box(black, [0.03, 4.2, 0.03], [0.6, 3.2, d * (W / 2 + 0.01)]); p.box(black, [0.35, 0.6, 0.3], [2.9, 3.7, d * (W / 2 + 0.25)]); }
    } else {
      const cabin: [number, number][] = [[-3.3, 2.55], [-2.3, 4.0], [0.9, 4.05], [2.4, 2.55]], roof: [number, number][] = [[-2.5, 3.92], [-2.1, 4.2], [0.75, 4.24], [1.1, 3.94]];
      p.slab(glass, cabin, W - 0.75, [0, 0, -(W - 0.75) / 2], undefined, 0.08); p.slab(o.paint, roof, W - 0.7, [0, 0, -(W - 0.7) / 2], undefined, 0.1);
      for (const d of [-1, 1]) { const z = d * (W / 2 - 0.27); for (const [a, b] of [[[-3.2, 2.6], [-2.25, 4.0]], [[2.35, 2.6], [0.95, 4.0]], [[-0.5, 2.6], [-0.5, 4.0]]] as [number, number][][]) p.rod(o.paint, 0.09, [a[0], a[1], z], [b[0], b[1], z]); p.box(black, [0.03, 1.5, 0.03], [-0.5, 1.9, d * (W / 2 + 0.01)]); p.box(chrome, [0.42, 0.07, 0.06], [-1.0, 2.25, d * (W / 2 + 0.03)]); p.box(chrome, [0.42, 0.07, 0.06], [0.9, 2.25, d * (W / 2 + 0.03)]); }
    }
    for (const x of [3.45, -3.4]) for (const d of [-1, 1]) { const flat = o.flat && x * d > 0 ? 0.84 : 1, z = d * (W / 2 - 0.3); p.put(black, new THREE.TorusGeometry(0.62, 0.24, 10, 26), [x, 0.86 * flat, z], undefined, [1, flat, 1.35]); p.can(chrome, 0.44, 0.2, [x, 0.86 * flat, z + d * 0.12], [Math.PI / 2, 0, 0], 0.4, 18); p.can(black, 0.13, 0.26, [x, 0.86 * flat, z + d * 0.14], [Math.PI / 2, 0, 0]); }
    p.box(chrome, [0.25, 0.32, W + 0.05], [5.58, 1.05, 0]); p.box(chrome, [0.25, 0.32, W + 0.05], [-5.6, 1.05, 0]); p.box(black, [0.12, 0.62, W * 0.5], [5.55, 1.75, 0]); for (let i = 0; i < 5; i++) p.box(chrome, [0.05, 0.04, W * 0.48], [5.62, 1.52 + i * 0.11, 0]);
    for (const d of [-1, 1]) { p.can(chrome, 0.39, 0.1, [5.54, 1.78, d * W * 0.36], [0, 0, Math.PI / 2], 0.39, 24); p.can(o.lamps ?? lens, 0.32, 0.16, [5.56, 1.78, d * W * 0.36], [0, 0, Math.PI / 2], 0.33, 20); p.box(red, [0.1, 0.4, 0.6], [-5.62, 1.9, d * W * 0.37]); }
  }, at).rotateY(turn).scale.setScalar(o.size ?? 1);
}

/** Loose stones with worn corners. */
export function stone(seed = 0) {
  const g = new THREE.IcosahedronGeometry(1, 2), v = g.attributes.position, d = new THREE.Vector3(), cuts = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(hash(i + seed) - 0.5, hash(i + seed + 20) - 0.5, hash(i + seed + 40) - 0.5).normalize());
  for (let k = 0; k < v.count; k++) { d.fromBufferAttribute(v, k).normalize(); let r = 1; for (const c of cuts) { const a = d.dot(c); if (a > 0) r = Math.min(r, between(0.72, 0.86, seed + 3) / a); } d.multiplyScalar(r); v.setXYZ(k, d.x, d.y, d.z); }
  g.computeVertexNormals(); return g;
}
