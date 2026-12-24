import { Suspense, use, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { free } from "../live/common";
import { hanger, readGarment, wear } from "../live/garment";
import { makeNotebook, PAGE_H } from "../live/notebook";
import { framed } from "../live/poster";
import { buildVinyl } from "../live/sticker";
import { stickerArt } from "../live/stickerArt";
import type { Kit } from "../live/types";
import { Cinema, makeLens, type Lens } from "./Cinema";
import type { FilmState } from "./FilmStage";
import { buildHouse } from "./house";
import { assemble, loose, makeAir, UNSEEN } from "./houseLook";
import { Framed, Front, lookOf, signLook, Works, type Outside } from "./OpeningScene";
import { Pace, Ready } from "./parts";
import { ARCH, DOORS_AT, ENTER, FIRST, MOMENT, NEXT, planNight, type Night } from "./premiere";
import { TITLES } from "./titles";
import { useLetters } from "./Title3D";

/** One of the ordered things, with its pictures already loaded. A sheet of stickers is one thing with many pictures. */
export interface Guest { title: string; count: number; kind: "garment" | "poster" | "notebook" | "sticker"; images: HTMLImageElement[] }
type Clock = MutableRefObject<number>;

const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b), BLUE = "#3a86ff", SKY = "#bce0f6", DARK = "#1b272d", GOLD = "#ffc46b";
const shader = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
/** Where the building ends and the sky begins, beside its tower. */
const roofOf = (tall: boolean) => (tall ? 8.5 : 7.5);

/** Keeps the time of the show, and moves the camera like a crane: closer to the sign first, then slowly back in front of the pieces, up and away at the end. */
function Crane({ clock, film, stage, night, lens, onEnd }: { clock: Clock; film: MutableRefObject<FilmState>; stage: Outside; night: Night; lens: MutableRefObject<Lens>; onEnd: () => void }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), told = useRef(false);
  useFrame((_, delta) => {
    if (film.current.open) clock.current += Math.min(delta, 0.05);
    const t = clock.current, s = night.shot(t); stage.now.doors = smooth(DOORS_AT, DOORS_AT + 1.5, t);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(s.half)); camera.position.set(0, s.y, s.z); camera.rotation.set(0, 0, 0);
    camera.setViewOffset(size.width, size.height, 0, (-s.mid / s.half) * (size.height / 2), size.width, size.height);
    lens.current.focus = night.near * 0.75; lens.current.sharp = 60;
    if (!told.current && t > night.end + 0.8) { told.current = true; onEnd(); }
  }, -2);
  return null;
}

/** The digital sign over the door: it opens the night, names the customer, then every piece that comes out. */
function Board({ stage, clock, night, name, guests }: { stage: Outside; clock: Clock; night: Night; name: string; guests: Guest[] }) {
  const p = stage.house.boards[0], gl = useThree((s) => s.gl), made = useMemo(() => {
    const h = 176, w = Math.round((h * p.w) / p.h), paint = (big: string, small = "", back = "#0c1826") => {
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!; g.fillStyle = back; g.fillRect(0, 0, w, h); g.textBaseline = "middle"; g.textAlign = "left"; g.direction = /[\u0600-\u06ff]/.test(big) ? "rtl" : "ltr";
      const font = (s: number, weight = 900) => { g.font = `${weight} ${s}px Alexandria, system-ui, sans-serif`; }, gap = small ? 34 : 0; let text = big, s = 108; font(s * 0.62, 700); const less = small ? g.measureText(small).width : 0; font(s);
      const room = w - 90, wide = g.measureText(text).width + gap + less, k = Math.min(1, room / wide); s *= k; if (s < 58) { s = 58; font(s); while (text.length > 4 && g.measureText(text).width > room) text = `${text.replace(/…$/, "").slice(0, -1).trimEnd()}…`; }
      font(s); const W = g.measureText(text).width, L = less * (s / 108), all = W + (small ? gap * k + L : 0), y = h / 2 + s * 0.05; let x = (w - all) / 2;
      g.fillStyle = "#fff"; g.fillText(text, x, y); if (small) { x += W + gap * k; font(s * 0.62, 700); g.fillStyle = SKY; g.fillText(small, x, y); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; gl.initTexture(t); return t;
    };
    const faces: [number, THREE.Texture][] = [[-1, paint("الليلة العرض الأول", "", "#2467dd")], [2.1, paint(name, "بطولة")], ...guests.map((g, i): [number, THREE.Texture] => [FIRST + i * NEXT + 1.5, paint(g.count > 1 ? `${g.title} ×${g.count}` : g.title)]), [night.end + 1, paint(`ألف مبروك يا ${name}`, "", "#2467dd")]];
    const look = signLook({ value: 0 }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.ShaderMaterial({ vertexShader: look.vertexShader, fragmentShader: look.fragmentShader, uniforms: { a: { value: faces[0][1] }, b: { value: faces[0][1] }, k: { value: 0 }, power: { value: 0 }, dots: { value: new THREE.Vector2(Math.round(p.w * 64), Math.round(p.h * 64)) } } })); mesh.position.set(...p.at);
    return { faces, mesh };
  }, [p, gl, name, guests, night]);
  useEffect(() => () => { made.faces.forEach(([, t]) => t.dispose()); made.mesh.geometry.dispose(); made.mesh.material.dispose(); }, [made]);
  useFrame(() => { const t = clock.current, u = made.mesh.material.uniforms, i = made.faces.filter(([at]) => t >= at).length - 1; u.a.value = made.faces[Math.max(0, i - 1)][1]; u.b.value = made.faces[i][1]; u.k.value = i ? Math.min(1, (t - made.faces[i][0]) / 0.8) : 1; u.power.value = 1.1 * smooth(0.3, 1, t); });
  return <primitive object={made.mesh} />;
}

const MOVING = "varying float v; uniform float time; void main() { float run = 0.5 + 0.5 * cos(float(gl_InstanceID) * 1.0472 - time * 4.0); v = 0.8 + 1.9 * pow(run, 3.0); gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }";
/** The arch: a blue frame with bulbs running round it, the shop's light blue inside, the shop's name on its back. */
function useArch(time: { value: number }) {
  const words = useLetters(TITLES.brand, 3);
  return useMemo(() => {
    const { w, h, foot } = ARCH, outline = (inset: number) => { const s = new THREE.Shape(), x = w / 2 - inset, top = h - inset, side = h - 0.56, low = foot + inset; s.moveTo(-x, low); s.lineTo(x, low); s.lineTo(x, side); s.absellipse(0, side, x, top - side, 0, Math.PI, false, 0); s.lineTo(-x, low); return s; };
    const ring = outline(0); ring.holes.push(new THREE.Path(outline(0.1).getPoints(20)));
    const frame = new THREE.ExtrudeGeometry(ring, { depth: 0.14, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.07), plate = new THREE.ShapeGeometry(outline(0.09), 20);
    const blue = new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.5 }), face = new THREE.MeshBasicMaterial({ color: SKY }), back = new THREE.MeshBasicMaterial({ color: "#2c6fe0" }), white = new THREE.MeshBasicMaterial({ color: "#fff" }), dark = new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.5 }), glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(SKY).multiplyScalar(1.5) });
    const bulb = new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: MOVING, fragmentShader: "varying float v; void main() { gl_FragColor = vec4(vec3(1.0, 0.78, 0.46) * v, 1.0);\n#include <colorspace_fragment>\n}" }), ball = new THREE.SphereGeometry(0.023, 8, 6), at = outline(0.05).getSpacedPoints(42).slice(0, -1);
    const base = new THREE.CylinderGeometry(0.6, 0.66, foot - 0.02, 40).translate(0, foot / 2, 0), hoop = new THREE.TorusGeometry(0.645, 0.012, 6, 60).rotateX(Math.PI / 2).translate(0, 0.045, 0), shade = new THREE.CircleGeometry(1.15, 32).rotateX(-Math.PI / 2).translate(0, 0.022, 0);
    const under = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec2 q; void main() { q = position.xz / 1.15; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 q; void main() { gl_FragColor = vec4(0.02, 0.05, 0.1, 0.62 * smoothstep(1.0, 0.45, length(q))); }" });
    const build = () => {
      const root = new THREE.Group(), add = (g: THREE.BufferGeometry, m: THREE.Material) => { const mesh = new THREE.Mesh(g, m); root.add(mesh); return mesh; }, m = new THREE.Matrix4();
      add(shade, under).layers.set(UNSEEN); add(base, dark); add(hoop, glow); add(frame, blue); add(plate, face).position.z = 0.02; const rear = add(plate, back); rear.rotation.y = Math.PI; rear.position.z = -0.02;
      for (const turn of [0, Math.PI]) { const bulbs = new THREE.InstancedMesh(ball, bulb, at.length); at.forEach((p, i) => bulbs.setMatrixAt(i, m.makeTranslation(p.x, p.y, 0.085))); bulbs.rotation.y = turn; bulbs.frustumCulled = false; root.add(bulbs); }
      const name = new THREE.Group(), k = 0.98 / Math.max(...words.map((o) => o.width)); words.forEach((word, i) => word.letters.forEach((l) => { const o = new THREE.Mesh(l.geometry, white); o.position.set((l.x - word.width / 2) * k, i ? -0.3 : 0.02, 0); o.scale.set(k, k, k * 0.12); name.add(o); })); name.position.set(0, 1.3, -0.06); name.rotation.y = Math.PI; root.add(name);
      return root;
    };
    return { build, dispose: () => { [frame, plate, ball, base, hoop, shade].forEach((g) => g.dispose()); [blue, face, back, white, dark, glow, bulb, under].forEach((m) => m.dispose()); } };
  }, [words, time]);
}

/** A sheet's stickers beside each other: how many in a row, for this many. */
const spread = (n: number) => { const across = n < 2 ? 1 : 2, rows = Math.ceil(n / across), room = 1.72 / rows; return { size: Math.min(n < 2 ? 1.6 : 0.6, room * 0.94), at: (i: number): [number, number] => [n < 2 || (i === n - 1 && n % 2) ? 0 : i % 2 ? 0.31 : -0.31, 1.17 + ((rows - 1) / 2 - Math.floor(i / across)) * room] }; };
/** The product itself, as the shop builds it, in the middle of its arch. */
function dress(guest: Guest, kit: Kit): { root: THREE.Object3D; move: (moment: number, t: number, dt: number, turn: number) => void; dispose: () => void } {
  const root = new THREE.Group(), image = guest.images[0], garment = guest.kind === "garment" ? readGarment(image) : null;
  if (garment) {
    const worn = wear(image, garment, kit.anisotropy), hung = new THREE.Group(), k = Math.min(1.22 / worn.width, 1.62 / worn.height), peg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.4 }));
    worn.root.position.y = -0.3; hung.add(worn.root, hanger(garment)); hung.scale.setScalar(k); const top = Math.min(2.02, 1.17 + (worn.height * k) / 2 + 0.3 * k); hung.position.set(0, top, 0.13); peg.position.set(0, top + 0.085 * k, 0.1); root.add(hung, peg);
    return { root, move: (_, t) => { hung.rotation.z = Math.sin(t * 1.3) * 0.018; }, dispose: () => { worn.dispose(); free(root); } };
  }
  if (guest.kind === "notebook") {
    const book = makeNotebook(image, kit, 0.5, true, guest.images); root.add(book.root); root.scale.setScalar(0.7); const hold = new THREE.Group(); hold.add(root); root.position.set(0, 1.12, 0.1);
    // Its cover lifts by itself while it is alone in front.
    return { root: hold, move: (moment, t, dt) => { book.move({ hover: moment * 0.3, px: 0, py: 0.4, vx: 0, vy: 0, hand: 0, time: t, dt, age: 9 }); book.root.position.y = PAGE_H / 2 + 0.06; }, dispose: () => { book.dispose(); free(hold); } };
  }
  if (guest.kind === "sticker") {
    const plan = spread(guest.images.length), all = guest.images.map((one, i) => { const art = stickerArt(one), v = buildVinyl(art, kit, Math.min(plan.size, (1.12 * Math.max(art.width, art.height)) / art.width), false), [x, y] = plan.at(i); v.mesh.position.set(x, y, 0.045 + i * 0.002); v.uniforms.from.value.set(i % 2 ? -0.62 : 0.62, 0.78).normalize(); root.add(v.mesh); return v; });
    // They come half stuck on, and are pressed flat in front of the visitor.
    return { root, move: (moment, _, dt) => { all.forEach((v, i) => { const p = v.uniforms.peel; p.value = THREE.MathUtils.damp(p.value, moment > 0.5 || root.userData.done ? 0 : 0.42, 2.6 - i * 0.2, dt); }); if (moment > 0.5) root.userData.done = true; }, dispose: () => all.forEach((v) => v.dispose()) };
  }
  const { body, w, h, map, shine } = framed(image, kit), k = Math.min(1.16 / (w + 0.24), 1.74 / (h + 0.24)); body.scale.setScalar(k); body.position.set(0, 1.18, 0.05); root.add(body);
  return { root, move: (_, _t, _dt, turn) => { shine.value = turn * 0.9; }, dispose: () => { map.dispose(); free(body); } };
}

function Stars({ guests, night, clock, mobile, time }: { guests: Guest[]; night: Night; clock: Clock; mobile: boolean; time: { value: number } }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), arch = useArch(time), made = useMemo(() => {
    const kit: Kit = { environment: scene.environment!, anisotropy: Math.min(8, gl.capabilities.getMaxAnisotropy()), mobile };
    return guests.map((g) => { const root = arch.build(), piece = dress(g, kit); root.add(piece.root); root.traverse((o) => { o.castShadow = false; const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m?.map) gl.initTexture(m.map); }); return { root, piece }; });
  }, [guests, arch, gl, scene, mobile]);
  useEffect(() => () => made.forEach((m) => m.piece.dispose()), [made]); useEffect(() => () => arch.dispose(), [arch]);
  useFrame((_, delta) => { const t = clock.current, dt = Math.min(delta, 0.033); made.forEach(({ root, piece }, i) => { const s = night.star(i, t); root.visible = s.shown; root.position.set(s.x, 0.015, s.z); root.rotation.y = s.turn; if (s.shown) piece.move(s.moment, t, dt, s.turn); }); }, -1.5);
  return <>{made.map((m, i) => <primitive key={i} object={m.root} />)}</>;
}

/** The night sky behind the building, two pairs of searchlights in it, the rest of the carpet, and the light that falls out of the open doors. */
function Outdoors({ stage, clock }: { stage: Outside; clock: Clock }) {
  const { tall } = stage.house.s, roof = roofOf(tall), made = useMemo(() => {
    const root = new THREE.Group(), time = stage.air.time, on = { value: 0 }, door = { value: 0 }, plain = "varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(80, 30).translate(0, roof + 15, 0.2), new THREE.ShaderMaterial({ uniforms: { roof: { value: roof }, time }, vertexShader: plain, fragmentShader: `varying vec3 vP; uniform float roof, time; float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() { float h = clamp((vP.y - roof) / 11.0, 0.0, 1.0); vec3 c = mix(vec3(0.016, 0.05, 0.135), vec3(0.003, 0.008, 0.024), sqrt(h)); vec2 g = vP.xy * 2.4, i = floor(g); float r = hash(i); if (r > 0.86) { vec2 q = fract(g) - 0.5 - (vec2(hash(i + 3.0), hash(i + 7.0)) - 0.5) * 0.6; c += vec3(0.75, 0.88, 1.0) * smoothstep(0.06, 0.0, length(q)) * (0.45 + 0.35 * sin(time * (0.5 + r) + r * 90.0)); } gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` })); root.add(sky);
    const beams = (tall ? [-2.9, 2.9, -5.2, 5.2] : [-4.4, 4.4, -8.6, 8.6]).map((x, i) => { const g = new THREE.PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), p = g.attributes.position; for (let k = 0; k < 4; k++) { const y = p.getY(k); p.setXYZ(k, p.getX(k) * (0.3 + y * 3.6), y * 17, 0); } const m = shader({ side: THREE.DoubleSide, uniforms: { on, roof: { value: roof } }, vertexShader: "varying float vX, vY; varying vec3 vP; void main() { vX = position.x / (0.15 + position.y / 17.0 * 1.8); vY = position.y / 17.0; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying float vX, vY; varying vec3 vP; uniform float on, roof; void main() { float a = smoothstep(1.0, 0.1, abs(vX)) * (1.0 - vY) * smoothstep(roof, roof + 0.3, vP.y); gl_FragColor = vec4(vec3(0.42, 0.66, 1.0) * a * on * 0.2, 1.0); }" }), mesh = new THREE.Mesh(g, m); mesh.position.set(x, roof - 0.4, 0.212); mesh.userData.i = i; mesh.frustumCulled = false; root.add(mesh); return mesh; });
    const edge = loose(new THREE.BoxGeometry(80, 0.22, 0.5), "brass", stage.air, stage.kept.pictures, [70, 60, 40, 0]); edge.position.set(0, roof, 0); root.add(edge);
    const half = tall ? 0.95 : 1.15, long = 16.4, runner = new THREE.PlaneGeometry(half * 2, long).rotateX(-Math.PI / 2).translate(0, 0.012, 7.6 + long / 2), uv = runner.attributes.uv, at = runner.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getX(i), at.getZ(i));
    const carpet = loose(runner, "carpet", stage.air, stage.kept.pictures, [92, 40, 40, 0]); carpet.layers.set(UNSEEN); root.add(carpet);
    const spill = new THREE.Mesh(new THREE.PlaneGeometry(9, 7).rotateX(-Math.PI / 2).translate(0, 0.024, 3.5), shader({ uniforms: { door, d: { value: stage.house.s.door } }, vertexShader: plain, fragmentShader: "varying vec3 vP; uniform float door, d; void main() { float a = smoothstep(d * (1.0 + vP.z * 0.16) * door + 0.25, d * (1.0 + vP.z * 0.16) * door - 0.35, abs(vP.x)) * smoothstep(7.0, 0.0, vP.z) * smoothstep(0.0, 0.25, vP.z); gl_FragColor = vec4(vec3(1.0, 0.80, 0.52) * a * door * 0.3, 1.0); }" })); spill.layers.set(UNSEEN); root.add(spill);
    return { root, beams, on, door };
  }, [stage, roof, tall]);
  useEffect(() => () => made.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }), [made]);
  useFrame(() => { const t = clock.current; made.on.value = smooth(0.6, 2.4, t); made.door.value = stage.now.doors ?? 0; made.beams.forEach((b, i) => { b.rotation.z = (i % 2 ? 1 : -1) * (0.12 + 0.4 * Math.sin(t * (0.34 + i * 0.05) + i * 1.7)); }); });
  return <primitive object={made.root} />;
}

const SIZE = "uniform float high; float dot2(vec4 m, float metres) { return clamp(metres * projectionMatrix[1][1] * high * 0.5 / -m.z, 1.0, 40.0); }", ROUND = "varying vec4 c; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(c.rgb * c.a * smoothstep(1.0, 0.15, d), 1.0); }";
const SHELLS = 12, TINTS = ["#ffffff", BLUE, GOLD, SKY, "#7fb2ff", "#ffe2ad"].map((c) => new THREE.Color(c));
/** Rockets behind the building, and at last the customer's name written in the sky. */
function Fireworks({ clock, night, name, tall, mobile }: { clock: Clock; night: Night; name: string; tall: boolean; mobile: boolean }) {
  const size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr), roof = roofOf(tall), { last } = night, wide = last.half * (size.width / size.height), made = useMemo(() => {
    const each = mobile ? 64 : 110, tail = mobile ? 4 : 6, n = SHELLS * each * tail, dir = new Float32Array(n * 3), info = new Float32Array(n * 3); let i = 0;
    for (let s = 0; s < SHELLS; s++) for (let e = 0; e < each; e++) { const a = Math.random() * Math.PI * 2, up = Math.random() * 2 - 1, r = Math.sqrt(1 - up * up), speed = 0.5 + Math.random() * 0.55, rnd = Math.random(); for (let q = 0; q < tail; q++, i++) { dir.set([Math.cos(a) * r * speed, up * speed, Math.sin(a) * r * speed], i * 3); info.set([s, q / tail, e === 0 ? 2 : rnd], i * 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(dir, 3)); g.setAttribute("info", new THREE.BufferAttribute(info, 3));
    const uniforms = { time: { value: 0 }, high: { value: 800 }, roof: { value: roof }, origin: { value: Array.from({ length: SHELLS }, () => new THREE.Vector3()) }, born: { value: Array(SHELLS).fill(-99) as number[] }, tint: { value: Array.from({ length: SHELLS }, () => new THREE.Color()) }, look: { value: Array.from({ length: SHELLS }, () => new THREE.Vector2(4, 0)) } };
    const points = new THREE.Points(g, shader({ uniforms, vertexShader: `attribute vec3 info; varying vec4 c; uniform float time, roof; uniform vec3 origin[${SHELLS}], tint[${SHELLS}]; uniform float born[${SHELLS}]; uniform vec2 look[${SHELLS}]; ${SIZE}
      void main() { int i = int(info.x + 0.5); vec3 o = origin[i], p; float age = time - born[i] - info.y * 0.2, a = 0.0; vec2 l = look[i];
        if (age < 0.0) { float k = clamp((age + 1.1) / 1.1, 0.0, 1.0); p = vec3(o.x + sin(k * 9.0) * 0.05, mix(roof - 0.5, o.y, 1.0 - (1.0 - k) * (1.0 - k)), o.z); a = info.z > 1.5 && age > -1.1 ? 0.9 * (1.0 - info.y) : 0.0; c = vec4(1.0, 0.8, 0.5, a); }
        else { float life = 1.7 + l.y * 1.2; vec3 d = position; if (l.y > 0.9) d = vec3(normalize(position.xy) * vec2(1.0, 0.9), 0.0); // a ring
          float e = (1.0 - exp(-2.4 * age)) / 2.4 * l.x; p = vec3(o.xy + d.xy * e, o.z); p.y -= 0.42 * age * age; float f = clamp(1.0 - age / (life * (0.75 + 0.25 * min(info.z, 1.0))), 0.0, 1.0);
          a = f * (1.0 - info.y * 0.85) * (0.75 + 0.25 * sin(time * 12.0 + info.z * 60.0)) * smoothstep(0.0, 0.12, age); c = vec4(mix(vec3(1.0), tint[i], smoothstep(0.0, 0.5, age)) * 2.3, a); }
        c.a *= smoothstep(roof, roof + 0.4, p.y); vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; if (c.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = dot2(m, 0.15 * (1.0 - info.y * 0.6)); }`, fragmentShader: ROUND })); points.frustumCulled = false; points.renderOrder = 3;
    // The name: every spark flies from the middle to its place in the writing, stays, then falls.
    const W = 640, lines = tall ? name.split(" ") : [name], H = 170 * lines.length, c = document.createElement("canvas"); c.width = W; c.height = H; const t = c.getContext("2d", { willReadFrequently: true })!, font = (s: number) => { t.font = `900 ${s}px Alexandria, system-ui, sans-serif`; }; t.textAlign = "center"; t.textBaseline = "middle"; font(120); const fit = Math.min(1, (W - 30) / Math.max(...lines.map((l) => t.measureText(l).width))); font(120 * fit); t.fillStyle = "#fff"; lines.forEach((l, i) => t.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * 150 * fit));
    const px = t.getImageData(0, 0, W, H).data, on: [number, number][] = []; let x0 = W, x1 = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (px[(y * W + x) * 4 + 3] > 130) { on.push([x, y]); x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    for (let k = on.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [on[k], on[j]] = [on[j], on[k]]; }
    const count = Math.min(on.length, mobile ? 1000 : 1500), z = 1.3, reach = last.z - z, k = Math.min((wide * reach * 1.66) / Math.max(1, x1 - x0), (last.half * reach * 0.3) / (100 * fit * (1 + (lines.length - 1) * 0.8))), spots = new Float32Array(count * 3); for (let q = 0; q < count; q++) spots.set([(on[q][0] - (x0 + x1) / 2) * k, (H / 2 - on[q][1]) * k, Math.random()], q * 3);
    const ng = new THREE.BufferGeometry(); ng.setAttribute("position", new THREE.BufferAttribute(spots, 3));
    const words = { time: uniforms.time, high: uniforms.high, born: { value: -99 }, at: { value: new THREE.Vector3(0, last.y + (last.mid + last.half * (lines.length > 1 ? 0.75 : 0.7)) * reach, z) }, dot: { value: Math.max(0.085, Math.min(0.13, k * 6)) } };
    const writing = new THREE.Points(ng, shader({ uniforms: words, vertexShader: `varying vec4 c; uniform float time, born, dot; uniform vec3 at; ${SIZE}
      void main() { float age = time - born, late = position.z * 0.25, k = 1.0 - pow(1.0 - clamp((age - late) / 1.1, 0.0, 1.0), 3.0), fall = max(age - 6.0 - position.z * 0.9, 0.0); vec3 p = at + vec3(position.xy * k, 0.0); p.x += (position.z - 0.5) * fall * 0.5; p.y -= fall * fall * 0.7;
        float a = smoothstep(0.0, 0.15, age) * (1.0 - smoothstep(0.2, 1.5, fall)); c = vec4(mix(vec3(1.0, 0.86, 0.6), mix(vec3(1.0), vec3(0.62, 0.82, 1.0), fract(position.z * 7.0)), k) * (1.25 + 0.35 * sin(time * 5.0 + position.z * 80.0)), a); vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; if (a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = dot2(m, dot); }`, fragmentShader: ROUND })); writing.frustumCulled = false; writing.renderOrder = 6;
    return { points, writing, uniforms, words };
  }, [mobile, roof, name, last, wide]);
  useEffect(() => () => [made.points, made.writing].forEach((p) => { p.geometry.dispose(); p.material.dispose(); }), [made]);
  const next = useRef({ at: 0, n: 0, name: 0 });
  useFrame(() => {
    const t = clock.current, from = t - night.end, u = made.uniforms, o = next.current; u.time.value = t; u.high.value = size.height * dpr;
    if (from < 1.6) return;
    // Rockets, then the name alone in the sky, then a salvo as it falls. After that one now and then, for as long as somebody looks.
    if (!o.name) o.name = t + 4; if (t >= o.name) { made.words.born.value = t; o.name = t + 20; }
    const written = t - made.words.born.value; if (t < o.at || o.name - t < 0.9 || (written > 0 && written < 5)) return;
    o.at = t + (written > 0 && written < 8.5 ? 0.42 : from < 5 ? 0.55 : 1.9 + Math.random()); const i = o.n++ % SHELLS, side = i % 2 ? 1 : -1, reach = last.z - 0.2, top = last.y + (last.mid + last.half) * reach, x = side * wide * reach * (0.34 + Math.random() * 0.5), big = Math.min(wide * reach * 0.9, (top - roof) * 1.15) * (0.75 + Math.random() * 0.35);
    u.origin.value[i].set(x, roof + (top - roof) * (0.45 + Math.random() * 0.4), 0.215); u.born.value[i] = t + 1.1; u.tint.value[i].copy(TINTS[o.n % TINTS.length]); u.look.value[i].set(big, o.n % 4 === 3 ? 1 : 0);
  });
  return <><primitive object={made.points} /><primitive object={made.writing} /></>;
}

const PAPERS = ["#ffffff", SKY, BLUE, "#eceef0", "#7fb2ff"].map((c) => new THREE.Color(c));
/** Fountains of cold sparks on both sides, and coloured paper shot over every piece. The paper stays on the street. */
function Party({ clock, night, guests, mobile }: { clock: Clock; night: Night; guests: number; mobile: boolean }) {
  const size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr), made = useMemo(() => {
    const n = mobile ? 220 : 420, spot = new Float32Array(n * 2 * 3), seed = new Float32Array(n * 2 * 2); for (let i = 0; i < n * 2; i++) { spot.set([i < n ? -1 : 1, Math.random(), Math.random()], i * 3); seed.set([Math.random(), Math.random()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(spot, 3)); g.setAttribute("seed", new THREE.BufferAttribute(seed, 2));
    const uniforms = { time: { value: 0 }, high: { value: 800 }, power: { value: 0 }, place: { value: new THREE.Vector3() } };
    const sparks = new THREE.Points(g, shader({ uniforms, vertexShader: `attribute vec2 seed; varying vec4 c; uniform float time, power; uniform vec3 place; ${SIZE}
      void main() { float life = 0.75 + seed.y * 0.45, age = fract(time / life + seed.x) * life, a = position.y * 6.2832, out1 = 0.12 + position.z * 0.55; vec3 p = vec3(position.x * place.x, 0.06, place.z); p += vec3(cos(a) * out1, 5.6 * (0.75 + 0.3 * seed.y), sin(a) * out1 * 0.5) * age; p.y -= 4.9 * age * age; p.y = max(p.y, 0.03);
        float f = 1.0 - age / life; c = vec4(mix(vec3(1.0, 0.55, 0.2), vec3(1.0, 0.9, 0.7), f) * 1.5, f * step(seed.x * 0.98 + 0.01, power)); vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; if (c.a < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = dot2(m, 0.05); }`, fragmentShader: ROUND })); sparks.frustumCulled = false; sparks.renderOrder = 5;
    const paper = Array.from({ length: guests + 2 }, (_, wave) => {
      const count = mobile ? 130 : 240, geo = new THREE.InstancedBufferGeometry(), card = new THREE.PlaneGeometry(0.06, 0.1); geo.index = card.index; geo.attributes.position = card.attributes.position; geo.instanceCount = count;
      const from = new Float32Array(count * 3), go = new Float32Array(count * 3), tint = new Float32Array(count * 3), turn = new Float32Array(count * 3), end = wave >= guests, at = end ? 0 : FIRST + wave * NEXT + ENTER - 0.35, z = end ? night.row - 0.7 : night.shot(at + 0.5).z - night.near - 0.9, half = end ? night.last.half * 1.1 * 5 : 1.75;
      for (let i = 0; i < count; i++) { const side = i % 2 ? 1 : -1, high = Math.random(); from.set([side * (end ? 1.5 + Math.random() * half : half), 0.15, z + (Math.random() - 0.5) * 0.5], i * 3); go.set([side * (0.5 - Math.random() * 2.3), (end ? 7 : 4.4) + high * (end ? 5 : 3), (Math.random() - 0.62) * 2.2], i * 3); PAPERS[i % 5].toArray(tint, i * 3); turn.set([Math.random() * 6.3, 3 + Math.random() * 5, Math.random() * 6.3], i * 3); }
      geo.setAttribute("from", new THREE.InstancedBufferAttribute(from, 3)); geo.setAttribute("go", new THREE.InstancedBufferAttribute(go, 3)); geo.setAttribute("tint", new THREE.InstancedBufferAttribute(tint, 3)); geo.setAttribute("turning", new THREE.InstancedBufferAttribute(turn, 3));
      const born = end ? night.end + 1.4 + (wave - guests) * 4.2 : at, m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { time: uniforms.time, born: { value: born } }, vertexShader: `attribute vec3 from, go, tint, turning; varying vec3 c; uniform float time, born; mat2 spin(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
        void main() { float age = max(time - born, 0.0), e = (1.0 - exp(-2.6 * age)) / 2.6; vec3 at = from + go * e; at.y -= 0.95 * max(age - 0.35, 0.0); float down = smoothstep(0.5, 0.02, at.y) * step(0.8, age); at.y = max(at.y, 0.03); at.xz += vec2(sin(age * 1.8 + turning.x), cos(age * 1.5 + turning.z)) * 0.14 * (1.0 - down);
          vec3 p = position; p.yz = spin(mix(turning.x + age * turning.y, 1.5708, down)) * p.yz; p.xz = spin(turning.z + age * 1.3 * (1.0 - down)) * p.xz; vec3 n = vec3(0.0, 0.0, 1.0); n.yz = spin(turning.x + age * turning.y) * n.yz; c = tint * mix(0.45 + 0.55 * abs(n.z), 0.42, down); gl_Position = projectionMatrix * viewMatrix * vec4(at + p, 1.0); if (time < born) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }`, fragmentShader: "varying vec3 c; void main() { gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n}" });
      const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; card.dispose(); return mesh;
    });
    return { sparks, paper, uniforms };
  }, [guests, mobile, night]);
  useEffect(() => () => [made.sparks, ...made.paper].forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }), [made]);
  useFrame(() => {
    const t = clock.current, u = made.uniforms, i = Math.floor((t - FIRST) / NEXT), s = t - FIRST - i * NEXT; u.time.value = t; u.high.value = size.height * dpr;
    if (t > night.end) { const k = t - night.end, wide = Math.min(night.wide * 1.2 * (night.last.z - night.row + 0.9) * 0.92, 6.5); u.power.value = smooth(2, 2.6, k) * (1 - smooth(9, 11, k)); u.place.value.set(wide, 0, night.row - 0.9); return; }
    u.power.value = i >= 0 && i < guests ? smooth(ENTER - 1, ENTER - 0.4, s) * (1 - smooth(ENTER + MOMENT - 0.7, ENTER + MOMENT, s)) : 0; u.place.value.set(Math.min(1.45, night.near * night.wide * 1.15), 0, night.shot(t).z - night.near - 0.8);
  });
  return <><primitive object={made.sparks} />{made.paper.map((m, i) => <primitive key={i} object={m} />)}</>;
}

function Evening({ name, guests, tall, mobile, film, lens, onSlow, onReady, onEnd }: { name: string; guests: Guest[]; tall: boolean; mobile: boolean; film: MutableRefObject<FilmState>; lens: MutableRefObject<Lens>; onSlow: (dpr: number) => void; onReady: () => void; onEnd: () => void }) {
  const kept = use(lookOf(tall)), size = useThree((s) => s.size), clock = useRef(0), night = useMemo(() => planNight(guests.length, size.width / size.height, tall), [guests, size, tall]);
  const stage = useMemo<Outside>(() => ({ house: buildHouse(tall), air: makeAir(), kept, film, now: { doors: 0, on: 1, open: 0, film: new THREE.Color("#fff"), advert: 0, change: 0 } }), [tall, kept, film]), root = useMemo(() => assemble(stage.house, kept, stage.air), [stage, kept]);
  useEffect(() => () => root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }), [root]);
  return (
    <>
      <Crane clock={clock} film={film} stage={stage} night={night} lens={lens} onEnd={onEnd} /><Works stage={stage} scale={mobile ? 0.55 : 0.6} />
      <ambientLight intensity={0.86} /><directionalLight position={[-2, 5, 9]} intensity={0.75} />
      <primitive object={root} /><Front stage={stage} /><Outdoors stage={stage} clock={clock} /><Board stage={stage} clock={clock} night={night} name={name} guests={guests} />
      <Stars guests={guests} night={night} clock={clock} mobile={mobile} time={stage.air.time} /><Party clock={clock} night={night} guests={guests.length} mobile={mobile} /><Fireworks clock={clock} night={night} name={name} tall={tall} mobile={mobile} />
      <Suspense fallback={null}>{stage.house.posters.map((place, i) => <Framed key={i} place={place} index={i} onOpen={() => {}} />)}<Ready onReady={onReady} /></Suspense><Pace onSlow={onSlow} />
    </>
  );
}

/** The customer's own opening night in front of the cinema. It makes no sound. */
export default function PremiereScene({ name, guests, tall, playing, onReady, onEnd }: { name: string; guests: Guest[]; tall: boolean; playing: boolean; onReady: () => void; onEnd: () => void }) {
  const mobile = useMemo(() => window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches, []), [dpr, setDpr] = useState<number | [number, number]>(mobile ? [1, 1.75] : [1, 1.5]);
  const film = useRef<FilmState>({ target: 0, now: 0, pointer: { x: 0, y: 0 }, open: false, auto: true }), lens = useRef(makeLens({ corner: new THREE.Color("#0a1420"), bloom: 0.6, vignette: 0.3 }));
  return (
    <Canvas flat dpr={dpr} frameloop={playing ? "always" : "never"} camera={{ fov: 46, near: 0.08, far: 90, position: [0, 2, 12] }} gl={{ antialias: false, powerPreference: "high-performance" }} style={{ touchAction: "pan-y" }} aria-hidden>
      <color attach="background" args={["#0a1626"]} /><Cinema lens={lens} samples={mobile ? 2 : 4} />
      <Suspense fallback={null}><Evening name={name} guests={guests} tall={tall} mobile={mobile} film={film} lens={lens} onSlow={setDpr} onReady={() => { film.current.open = true; onReady(); }} onEnd={onEnd} /></Suspense>
    </Canvas>
  );
}
