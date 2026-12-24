import { Suspense, use, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Site } from "../worlds/site";
import { dragon, firTree, growTree, sights, type SightPlace } from "./winterSights";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Cinema, makeLens, type Lens } from "./Cinema";
import { DROP, hanger, readGarment, wear } from "../live/garment";
import type { FilmSceneProps, FilmState } from "./FilmStage";
import { stroll } from "./pace";
import { Pace, Ready, useAge, useHover, PictureLoader } from "./parts";
import { NOISE, noiseMap, snowCapped, snowMaterial } from "./snow";
import { useWords } from "./Title3D";
import { BANNERS, WALL_AT, WINTER_TITLE } from "./winter";


// Winter in the brand palette: blue shade, sky-blue air, mist, dark wood.
const BLUE = "#3a86ff", DARK = "#1b272d", SKY = "#bce0f6", WHITE = "#ffffff";

const TITLE_Z = 1, FIRST = -9, GAP = 11, WALL_Z = FIRST - BANNERS.length * GAP - 34, WALL_H = 23;
/** The sun stands low behind the wall, so everything on the way is lit from the back. */
const SUN = new THREE.Vector3(0.2, 0.27, -0.94).normalize();
const bannerZ = (i: number) => FIRST - i * GAP;
const side = (i: number) => (i % 2 ? -1 : 1);
const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b);
type Film = MutableRefObject<FilmState>;
/** Wind made by the visitor's hand: how strong it blows now and how far it has carried the snow. */
type Wind = MutableRefObject<{ force: number; carried: number; last: number }>;

const hash = (n: number) => { const s = Math.sin(n * 91.345) * 47453.5453; return s - Math.floor(s); };
const noise = (x: number, y: number) => {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), at = (a: number, b: number) => hash(a * 1.37 + b * 57.31);
  return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v;
};
/** Height of the drifts. The path down the middle is trodden flat, and the title stands on level ground. */
const snowAt = (x: number, z: number) => {
  const flat = 1 - smooth(-7, -2, z) * (1 - smooth(9, 14, Math.abs(x)));
  const away = smooth(1.6, 7, Math.abs(x)) * flat;
  return away * (0.5 + 0.45 * Math.sin(x * 0.42 + z * 0.13) + 0.35 * Math.sin(x * 0.17 - z * 0.27 + 1.3)) + Math.max(0, (Math.abs(x) - 11) / 16) ** 2 * 3.4;
};

function useFraming() {
  const aspect = useThree((s) => s.size.width / s.size.height);
  return useMemo(() => {
    const narrow = aspect < 0.85;
    const view = 2 * Math.tan(THREE.MathUtils.degToRad(21)) * aspect;
    return { narrow, back: narrow ? 9.2 : 7.8, spread: narrow ? 1.0 : 2.5, start: narrow ? 17.4 : THREE.MathUtils.clamp(15.2 / view, 10.5, 16) };
  }, [aspect]);
}

function CameraRig({ film, lens, wind }: { film: Film; lens: MutableRefObject<Lens>; wind: Wind }) {
  const camera = useThree((s) => s.camera);
  const { narrow, back, spread, start } = useFraming();
  const look = useMemo(() => new THREE.Vector3(), []), gate = useMemo(() => new THREE.Vector3(0, 2.6, WALL_Z + 3), []), lean = useRef({ x: 0, y: 0 }), age = useAge(film), body = useRef<THREE.Vector3 | null>(null), eyes = useRef<THREE.Vector3 | null>(null);
  useFrame(({ clock }, delta) => {
    const f = film.current, dt = Math.min(delta, 0.05);
    f.now = THREE.MathUtils.damp(f.now, f.target, 4.5, dt);
    lean.current.x = THREE.MathUtils.damp(lean.current.x, f.pointer.x, 3, dt);
    lean.current.y = THREE.MathUtils.damp(lean.current.y, f.pointer.y, 3, dt);
    const w = wind.current, moved = THREE.MathUtils.clamp((f.pointer.x - w.last) / Math.max(dt, 0.008), -6, 6);
    w.last = f.pointer.x;
    w.force = THREE.MathUtils.damp(w.force, moved * 0.3, Math.abs(moved) > 0.2 ? 9 : 1.6, dt);
    w.carried += w.force * dt * 5;

    const u = f.now, e = stroll(u);
    // Scene 0 stands before the title, 1 to 6 before each banner, then the wall.
    const eye = (n: number): [number, number, number] =>
      n <= 0 ? [0, narrow ? 1.5 : 1.05, TITLE_Z + start]
        : n <= BANNERS.length ? [side(n - 1) * spread * (narrow ? 0.45 : -0.12), 2.05, bannerZ(n - 1) + back]
          : [0, 2.2, WALL_Z + (narrow ? 43 : 44)];
    const aim = (n: number): [number, number, number] =>
      n <= 0 ? [0, narrow ? -0.4 : 0.95, TITLE_Z]
        : n <= BANNERS.length ? [side(n - 1) * spread * (narrow ? 1 : 0.3), narrow ? 1.75 : 2.2, bannerZ(n - 1)]
          : [0, narrow ? 13 : 11.5, WALL_Z];
    const a = Math.min(Math.floor(e), WALL_AT), k = Math.min(1, e - a), from = eye(a), to = eye(Math.min(a + 1, WALL_AT)), la = aim(a), lb = aim(Math.min(a + 1, WALL_AT));
    camera.position.set(THREE.MathUtils.lerp(from[0], to[0], k), THREE.MathUtils.lerp(from[1], to[1], k), THREE.MathUtils.lerp(from[2], to[2], k));
    look.set(THREE.MathUtils.lerp(la[0], lb[0], k), THREE.MathUtils.lerp(la[1], lb[1], k), THREE.MathUtils.lerp(la[2], lb[2], k));

    // A body has weight: it takes corners round.
    const b = (body.current ??= camera.position.clone());
    b.x = THREE.MathUtils.damp(b.x, camera.position.x, 5, dt); b.y = THREE.MathUtils.damp(b.y, camera.position.y, 5, dt); b.z = THREE.MathUtils.damp(b.z, camera.position.z, 5, dt); camera.position.copy(b);
    look.copy((eyes.current ??= look.clone()).lerp(look, 1 - Math.exp(-5 * dt)));

    // The first seconds: down from the sky to the title.
    const late = (1 - Math.min(1, age(delta) / 2.6)) ** 3 * (1 - smooth(0, 0.4, u));
    camera.position.y += late * 5; camera.position.z += late * 7; look.y += late * 3;

    // The end: straight at the gate, and through it.
    const walk = smooth(WALL_AT + 0.1, WALL_AT + 1.05, u);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, WALL_Z + 6, walk);
    look.lerp(gate, smooth(WALL_AT + 0.05, WALL_AT + 0.6, u));

    camera.position.y += Math.sin(clock.elapsedTime * 0.8) * 0.01 - lean.current.y * 0.18;
    camera.position.x += lean.current.x * 0.35;
    camera.lookAt(look);

    const l = lens.current, atWall = smooth(BANNERS.length + 0.4, WALL_AT + 0.2, u);
    l.focus = u < 0.6 ? start : back; l.sharp = THREE.MathUtils.lerp(u < 0.6 ? 9 : 4.2, 60, atWall); l.blur = narrow ? 0 : 0.85 * (1 - atWall);
    l.light.copy(SUN).multiplyScalar(90).add(camera.position).lerp(gate, atWall);
    l.shafts = THREE.MathUtils.lerp(0.85, 0.8 + walk * 0.8, atWall); l.bloom = 0.55 + atWall * 0.4 + walk * 1.2;
  }, -2);
  return null;
}

/** Air: brand blue overhead, pale at the horizon, a white sun low behind the hills. */
function Sky() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { high: { value: new THREE.Color(BLUE) }, low: { value: new THREE.Color(SKY) }, sun: { value: SUN }, time: { value: 0 }, noiseMap: { value: noiseMap } },
    vertexShader: "varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }",
    fragmentShader: `varying vec3 d; uniform vec3 high, low, sun; uniform float time; ${NOISE}
      void main() { vec3 n = normalize(d); float s = max(dot(n, sun), 0.0);
        vec3 c = mix(low, high, smoothstep(0.0, 0.52, n.y - s * s * 0.1));
        vec2 p = n.xz / max(n.y + 0.12, 0.05) * vec2(0.8, 1.6) + vec2(time * 0.012, 0.0);
        float cloud = smoothstep(0.42, 0.95, noise2(p) * 0.6 + noise2(p * 2.7 + 4.0) * 0.4) * smoothstep(0.02, 0.2, n.y);
        c = mix(c, vec3(0.8, 0.92, 1.0), cloud * 0.6);
        c = mix(c, vec3(1.0), min(1.0, pow(s, 22.0) * 0.4 + pow(s, 120.0) * 0.5));
        c += smoothstep(0.9975, 0.9988, s) * 4.0 + pow(s, 500.0) * 1.2;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), []);
  useFrame(({ clock }) => { material.uniforms.time.value = clock.elapsedTime; });
  return <mesh material={material} frustumCulled={false} renderOrder={-1}><sphereGeometry args={[50, 32, 24]} /></mesh>;
}

/** Three far ranges, each paler than the one before it. They keep their distance as you walk. */
function Mountains() {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const ranges = useMemo(() => [[92, 13, 0.3], [80, 9.5, 0.46], [68, 6, 0.64]].map(([far, tall, blue], r) => {
    const p: number[] = [], c: number[] = [], index: number[] = [], n = 220, top = new THREE.Color(SKY).lerp(new THREE.Color(BLUE), blue), foot = new THREE.Color(SKY);
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * 210, jag = noise(x * 0.055 + r * 9, r) * 0.62 + noise(x * 0.16 + r * 5, 4) * 0.27 + noise(x * 0.5, r + 8) * 0.11;
      p.push(x, 2 + jag * tall * (0.75 + 0.5 * Math.min(1, Math.abs(x) / 50)), -far, x, -3, -far);
      c.push(top.r, top.g, top.b, foot.r, foot.g, foot.b);
      if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
    g.setIndex(index);
    return g;
  }), []);
  useFrame(() => { group.current?.position.set(camera.position.x * 0.8, 0, camera.position.z); });
  return <group ref={group}>{ranges.map((g, i) => <mesh key={i} geometry={g} frustumCulled={false}><meshBasicMaterial vertexColors fog={false} side={THREE.DoubleSide} /></mesh>)}</group>;
}

function Snowfield() {
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(110, 160, 110, 160).rotateX(-Math.PI / 2).translate(0, 0, -42);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, snowAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    return g;
  }, []);
  const material = useMemo(snowMaterial, []);
  return <mesh geometry={geometry} material={material} receiveShadow />;
}

/** Snow blown along the ground in thin veils. */
function Drift({ film, wind }: { film: Film; wind: Wind }) {
  const group = useRef<THREE.Group>(null);
  const camera = useThree((s) => s.camera);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, carried: { value: 0 }, power: { value: 0 }, noiseMap: { value: noiseMap } },
    vertexShader: "varying vec2 vUv; varying vec3 at; varying float vFar; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); at = w.xyz; vec4 m = viewMatrix * w; vFar = -m.z; gl_Position = projectionMatrix * m; }",
    fragmentShader: `varying vec2 vUv; varying vec3 at; varying float vFar; uniform float time, carried, power; ${NOISE}
      void main() { vec2 p = vec2(at.x * 0.22 + time * 0.55 - carried * 0.2 + at.z, at.y * 0.9 - time * 0.07);
        float n = noise2(p) * 0.6 + noise2(p * vec2(2.3, 2.9) + 7.0) * 0.4;
        float a = smoothstep(0.42, 0.9, n) * pow(clamp(1.0 - vUv.y, 0.0, 1.0), 1.6) * smoothstep(0.0, 0.06, vUv.y) * smoothstep(5.0, 9.0, vFar) * smoothstep(0.0, 0.15, vUv.x) * smoothstep(1.0, 0.85, vUv.x);
        gl_FragColor = vec4(1.0, 1.0, 1.0, a * power); }`,
  }), []);
  useFrame(({ clock }) => {
    material.uniforms.time.value = clock.elapsedTime; material.uniforms.carried.value = wind.current.carried;
    material.uniforms.power.value = 0.2 + 0.6 * smooth(0.3, 0.9, film.current.now); // the title stays clear of it
    group.current?.children.forEach((veil, i) => { veil.position.z = Math.floor(camera.position.z / 9 - 0.6 - i) * 9 + 2; });
  });
  return <group ref={group}>{[0, 1, 2].map((i) => <mesh key={i} material={material} position-y={1.25} renderOrder={4}><planeGeometry args={[44, 2.9]} /></mesh>)}</group>;
}

const arch = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h); s.absarc(0, h, w, Math.PI, 0, true); s.lineTo(w, 0); return s; };

/** The wall: a cliff of old ice, blue in its cracks and white on its ledges. The light is on the other side of the gate. */
function IceWall({ film }: { film: Film }) {
  const camera = useThree((s) => s.camera);
  const group = useRef<THREE.Group>(null), bars = useRef<THREE.Group>(null);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(180, WALL_H, 300, 84), p = g.attributes.position, c = new Float32Array(p.count * 3);
    const deep = new THREE.Color(BLUE), mid = new THREE.Color("#8fc0fb"), pale = new THREE.Color("#eef7ff"), color = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), up = (p.getY(i) + WALL_H / 2) / WALL_H, y = up * WALL_H;
      const flute = 1 - Math.abs(Math.sin(x * 0.34 + noise(x * 0.12, 2) * 5 + noise(x * 0.3, y * 0.05) * 1.6));
      const slab = noise(x * 0.16, y * 0.07 + 20), chips = noise(x * 0.95, y * 0.34);
      const ledge = noise(x * 0.22 + 40, Math.floor(y / 4.6 + noise(x * 0.13, 9) * 2)) ;
      const near = 1 - smooth(4.2, 9, Math.hypot(x, Math.max(0, y - 2) * 0.8));
      const relief = flute * 1.9 + slab * 4 + chips * 0.9 + ledge * 1.6;
      p.setXYZ(i, x, y + (up === 1 ? noise(x * 0.4, 3) * 3.4 - 1.4 : 0), THREE.MathUtils.lerp(relief - up * 2.4, 3, near));
      const open = THREE.MathUtils.clamp((relief - 1.6) / 5.2, 0, 1);
      color.copy(deep).lerp(mid, smooth(0, 0.42, open)).lerp(pale, smooth(0.38, 0.95, open) * 0.85).lerp(pale, up ** 3 * 0.5);
      c.set([color.r, color.g, color.b], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  const ice = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, transparent: true, fog: false });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.mist = { value: new THREE.Color(SKY) };
      shader.uniforms.noiseMap = { value: noiseMap };
      shader.vertexShader = `varying vec3 vWorld;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n vWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
      shader.fragmentShader = `varying vec3 vWorld; uniform vec3 mist; ${NOISE}
        float face(vec2 p) { float n = noise2(p * vec2(1.5, 0.3)) * 0.8 + noise2(p * vec2(4.2, 0.9) + 3.0) * 0.32 + noise2(p * vec2(9.0, 5.0)) * 0.08; return n; }
        // Broken faces: every block of ice leans its own way.
        vec2 lean(vec2 p, float n) { vec2 c = floor(p + noise2(p * 0.6 + n) * 1.3); return vec2(hash2(c + n), hash2(c + n + 17.0)) - 0.5; }
        ${shader.fragmentShader}`
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          float f0 = face(vWorld.xy); vec3 dent = vec3(face(vWorld.xy + vec2(0.05, 0.0)) - f0, face(vWorld.xy + vec2(0.0, 0.05)) - f0, 0.0) / 0.05;
          dent.xy += lean(vWorld.xy * vec2(0.42, 0.15), 1.0) * 1.9 + lean(vWorld.xy * vec2(1.1, 0.42), 5.0) * 1.1;
          normal = normalize(normal - (viewMatrix * vec4(dent, 0.0)).xyz * 0.42);
          float up = inverseTransformDirection(normal, viewMatrix).y;`)
        .replace("#include <opaque_fragment>", `
          outgoingLight = mix(outgoingLight, vec3(0.96, 0.99, 1.0), smoothstep(0.3, 0.62, up) * 0.85);
          outgoingLight = mix(outgoingLight, mist, 0.16 + 0.55 * exp(-max(vWorld.y, 0.0) * 0.32));
          #include <opaque_fragment>`);
    };
    return m;
  }, []);
  const parts = useMemo(() => {
    const ring = arch(3.5, 4.0); ring.holes.push(arch(2.6, 3.7));
    const iron: THREE.BufferGeometry[] = [];
    for (let x = -2.2; x <= 2.21; x += 0.55) iron.push(new THREE.BoxGeometry(0.1, 7, 0.1).translate(x, 3.5, 0), new THREE.ConeGeometry(0.09, 0.3, 4).rotateX(Math.PI).translate(x, -0.12, 0));
    for (let y = 0.6; y < 6.6; y += 0.85) iron.push(new THREE.BoxGeometry(5, 0.1, 0.13).translate(0, y, 0));
    return { ring: new THREE.ExtrudeGeometry(ring, { depth: 1.1, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 1 }), hole: new THREE.ShapeGeometry(arch(2.7, 3.75), 20), bars: mergeGeometries(iron.map((g) => g.index ? g.toNonIndexed() : g)) };
  }, []);
  const wood = useMemo(() => snowCapped(new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.9, fog: false })), []);
  // The bars slide up behind the arch.
  const lintel = useMemo(() => [new THREE.Plane(new THREE.Vector3(0, -1, 0), 5.9)], []);
  const light = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.8, 3), fog: false, toneMapped: false }), []);
  useFrame(() => {
    if (!group.current || !bars.current) return;
    const away = camera.position.z - WALL_Z;
    group.current.visible = away < 66;
    // Comes out of the mist.
    ice.opacity = 1 - smooth(47, 65, away);
    bars.current.parent!.visible = away < 60;
    bars.current.position.y = 0.2 + smooth(WALL_AT + 0.05, WALL_AT + 0.75, film.current.now) * 6.4;
  });
  return (
    <group ref={group} position={[0, -0.4, WALL_Z]}>
      <mesh geometry={geometry} material={ice} />
      <group>
        <mesh geometry={parts.hole} material={light} position={[0, 0.2, 3.1]} />
        <mesh geometry={parts.ring} material={wood} position={[0, 0.2, 3.2]} />
        <group ref={bars}><mesh geometry={parts.bars} position={[0, 0, 3.5]}><meshBasicMaterial color={DARK} fog={false} clippingPlanes={lintel} /></mesh></group>
      </group>
    </group>
  );
}

/** Bare trees near the path and firs behind them, a few shapes planted many times. */
function Trees({ count, mobile }: { count: number; mobile: boolean }) {
  const shapes = useMemo(() => [...[1, 2, 3].map((seed) => growTree(seed, { depth: mobile ? 4 : 5 })), firTree(1), firTree(2)], [mobile]);
  const materials = useMemo(() => [snowCapped(new THREE.MeshStandardMaterial({ color: DARK, roughness: 1 }), 0.3, 0.6), snowCapped(new THREE.MeshStandardMaterial({ color: "#22424f", roughness: 1, side: THREE.DoubleSide }), 0.25, 0.62)], []);
  const each = Math.ceil(count / shapes.length);
  const refs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    refs.current.forEach((mesh, s) => {
      if (!mesh) return;
      const fir = s > 2;
      for (let i = 0; i < each; i++) {
        const n = s * 50 + i * 7, z = 3 - ((i + hash(n)) / each) * 92, x = (hash(n + 1) < 0.5 ? -1 : 1) * ((fir ? 12.5 : 7.2) + hash(n + 2) ** 1.5 * 24), size = fir ? 0.8 + hash(n + 3) * 1.15 : 0.7 + hash(n + 3) * 0.8;
        m.compose(new THREE.Vector3(x, snowAt(x, z) - 0.2, z), q.setFromAxisAngle(up, hash(n + 4) * 6.28), new THREE.Vector3(size, size * (0.9 + hash(n + 5) * 0.4), size));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    });
  }, [each, shapes]);
  return <>{shapes.map((g, s) => <instancedMesh key={s} ref={(el) => { refs.current[s] = el; }} args={[g, materials[s > 2 ? 1 : 0], each]} castShadow frustumCulled={false} />)}</>;
}

/** Something to see at every stop, on the other side of the path from its banner, and the dragon over all of it. */
function Sights({ film, mobile }: { film: Film; mobile: boolean }) {
  const { narrow } = useFraming(), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, light = useRef<THREE.PointLight>(null);
  const places = useMemo(() => BANNERS.map((_, i): SightPlace => { const s = side(i), x = -s * (narrow ? 3.4 : 3.3), z = bannerZ(i) - (narrow ? 3.2 : s < 0 ? 4 : 2.2); return { at: [x, 0, z], turn: s * 0.42 }; }), [narrow]);
  const site = useMemo(() => {
    const s = new Site(BANNERS.length, mobile, narrow), { brazier } = sights(s, places, snowAt);
    for (const x of [-5.4, 5.4]) brazier([x, snowAt(x, WALL_Z + 7), WALL_Z + 7], 1.6, 2.2);
    return s.finish();
  }, [places, mobile, narrow]);
  const beast = useMemo(dragon, []);
  useEffect(() => () => site.dispose(), [site]);
  useEffect(() => () => { beast.geometry.dispose(); beast.material.dispose(); }, [beast]);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime, u = film.current.now, m = { t, dt: delta, u, age: t, px: 0, py: 0, camera };
    for (const run of site.ticks) run(m);
    beast.material.uniforms.time.value = t;
    // Long passes over the path, from behind the hills on one side to the other.
    const k = ((t + 5) / 15) % 2, way = k < 1 ? 1 : -1, f = k % 1, a = (f - 0.5) * 2;
    beast.position.set(way * a * 34, 12.5 - Math.cos(a * 1.4) * 2.2 + Math.sin(t * 1.3) * 0.25, camera.position.z - 34 + a * a * 9);
    beast.rotation.set(0, way * (-Math.PI / 2) + a * 0.35, way * Math.sin(a * 2) * 0.22); beast.scale.setScalar(1.15);
    // One warm light stands at whichever fire is nearest.
    const l = light.current; if (!l) return;
    const i = THREE.MathUtils.clamp(Math.round(u) - 1, 0, BANNERS.length - 1), fire = [0, 1, 4].includes(i), p = places[i].at;
    l.position.set(p[0], 2.1, p[2] + 0.4); l.intensity = THREE.MathUtils.damp(l.intensity, fire ? 16 + Math.sin(t * 11) * 2 + Math.sin(t * 17.3) * 1.6 : 0, 5, Math.min(delta, 0.05));
  });
  return <><primitive object={site.root} /><primitive object={beast} /><pointLight ref={light} color="#ff9440" intensity={0} distance={9} decay={1.7} /></>;
}

function Banner({ index, film, wind, mobile, onOpen }: { index: number; film: Film; wind: Wind; mobile: boolean; onOpen: () => void }) {
  const map = useLoader(PictureLoader, BANNERS[index].image);
  const gl = useThree((s) => s.gl);
  const { spread, narrow } = useFraming();
  const hover = useHover();
  const hang = useRef<THREE.Group>(null), group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const image = map.image as HTMLImageElement, garment = readGarment(image);
    return garment && wear(image, garment, Math.min(8, gl.capabilities.getMaxAnisotropy()));
  }, [map, gl]);
  useEffect(() => () => made?.dispose(), [made]);
  const hold = useMemo(() => hanger(readGarment(map.image as HTMLImageElement), "#6b4a30", "#4a5560"), [map]);
  const wood = useMemo(() => snowCapped(new THREE.MeshStandardMaterial({ color: DARK, roughness: 1 })), []);

  const s = side(index), x = s * spread, z = bannerZ(index), ground = snowAt(x + s * 2.1, z);
  useFrame(({ clock }) => {
    if (!made || !hang.current || !group.current) return;
    const away = index + 1 - film.current.now, t = clock.elapsedTime + index * 3.7, hand = wind.current.force;
    group.current.visible = away > -1 && away < 4.2;
    // Gusts come and go, and the visitor's hand adds its own.
    const gust = 0.55 + 0.45 * Math.sin(t * 0.7) * Math.sin(t * 0.31 + 1), pull = Math.abs(hand);
    if (narrow && index === 0) hang.current.position.y = 4.25 + 9 * (1 - smooth(0.08, 0.42, film.current.now));
    hang.current.rotation.x = -0.05 - gust * 0.09 + Math.sin(t * 1.9) * 0.02;
    hang.current.rotation.z = -0.02 - gust * 0.04 + Math.sin(t * 1.3) * 0.02 + hand * 0.12;
  });

  if (!made) return null;
  const top = 4.25;
  return (
    <group ref={group} position={[x, 0, z]} rotation-y={-s * 0.3}>
      <mesh material={wood} position={[s * 2.0, ground + 2.4, 0]} castShadow><cylinderGeometry args={[0.07, 0.12, 5.6, 9]} /></mesh>
      <mesh material={wood} position={[s * 0.45, top, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.055, 0.065, 3.7, 10]} /></mesh>
      <mesh material={wood} position={[s * 1.6, top - 0.42, 0]} rotation-z={s * 0.8} castShadow><cylinderGeometry args={[0.035, 0.035, 1.15, 6]} /></mesh>
      <group ref={hang} position={[0, top, 0]} scale={narrow ? 0.88 : 1.06}>
        <primitive object={hold} />
        <primitive object={made.root} position={[0, -DROP, 0]} />
        <mesh position={[0, -0.36 - made.height / 2, 0.6]} onClick={onOpen} {...hover}><planeGeometry args={[made.width, made.height]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
      </group>
    </group>
  );
}

/** The title stands in the snow. The camera walks out between its two words. */
function Title({ film }: { film: Film }) {
  const words = useWords(WINTER_TITLE, 7);
  const { narrow } = useFraming();
  const group = useRef<THREE.Group>(null);
  const material = useMemo(() => [DARK, "#6d95bd"].map((color) => snowCapped(new THREE.MeshStandardMaterial({ color, roughness: 0.6, fog: false }), 0.4, 0.7)), []);
  const [a, b] = words, gap = 2;
  const s = narrow ? words.map((w) => 6.1 / w.width) : words.map(() => (13.4 - gap) / (a.width + b.width));
  const place = narrow ? [[-(a.width * s[0]) / 2, 0.4 + b.height * s[1]], [-(b.width * s[1]) / 2, 0]] : [[-gap / 2 - a.width * s[0], 0], [gap / 2, 0]];
  // Phones have no gap to walk through, so the letters sink into the snow.
  useFrame(() => { if (group.current) group.current.position.y = -0.1 - (narrow ? smooth(0.12, 0.6, film.current.now) * 5.5 : 0); });
  return (
    <group ref={group} position={[0, 0, TITLE_Z]}>
      {words.map((word, i) => <mesh key={i} geometry={word.geometry} material={material} position={[place[i][0], place[i][1], 0]} scale={[s[i], s[i] * (narrow ? 1 : 1.2), s[i] * 0.6]} castShadow />)}
    </group>
  );
}

/** Falling snow in one draw: the flakes wrap around the camera, so the storm never ends. */
function Snow({ count, wind }: { count: number; wind: Wind }) {
  const camera = useThree((s) => s.camera);
  const dpr = useThree((s) => s.viewport.dpr);
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3), r = new Float32Array(count);
    for (let i = 0; i < count; i++) { p.set([hash(i) * 26, hash(i + 0.31) * 14, hash(i + 0.73) * 26], i * 3); r[i] = hash(i + 0.17); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("rand", new THREE.BufferAttribute(r, 1));
    return g;
  }, [count]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, carried: { value: 0 }, eye: { value: new THREE.Vector3() }, dpr: { value: 1 } },
    vertexShader: `attribute float rand; uniform float time, dpr, carried; uniform vec3 eye; varying float vA, vSoft; const vec3 box = vec3(26.0, 14.0, 26.0);
      void main() {
        vec3 p = position + vec3(-2.6, -1.7 - rand * 1.6, 0.9) * time;
        p.x += sin(time * (0.8 + rand) + rand * 40.0) * 0.5 + carried * (0.6 + rand);
        p = mod(p - eye + box * 0.5, box) - box * 0.5 + eye;
        vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m;
        float near = 1.0 - smoothstep(0.8, 3.4, -m.z); vSoft = mix(0.35, 0.0, near);
        vA = smoothstep(0.25, 0.9, -m.z) * (1.0 - smoothstep(9.0, 13.0, -m.z)) * mix(0.6 + 0.4 * rand, 0.34, near);
        gl_PointSize = clamp((26.0 + 62.0 * rand * rand * rand) / -m.z, 1.6, 64.0) * dpr; }`,
    // Flakes close to the lens are out of focus: large, pale discs.
    fragmentShader: "varying float vA, vSoft; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(1.0, 1.0, 1.0, smoothstep(1.0, 0.75 - vSoft * 1.6, d) * vA); }",
  }), []);
  useFrame(({ clock }) => { const u = material.uniforms; u.time.value = clock.elapsedTime; u.carried.value = wind.current.carried; u.eye.value.copy(camera.position); u.dpr.value = dpr; });
  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}

/** Ravens circling over the path, wings beating in the shader. */
function Ravens({ count }: { count: number }) {
  const camera = useThree((s) => s.camera);
  const geometry = useMemo(() => {
    const p: number[] = [], id: number[] = [], wing: number[] = [];
    // One bird: a slim body and two wings of two triangles each. "wing" is how far a point sits from the body.
    const bird = [[0, 0, -0.42, 0], [-0.07, 0, 0.1, 0], [0.07, 0, 0.1, 0], [-0.07, 0, 0.1, 0], [0, 0, 0.5, 0], [0.07, 0, 0.1, 0]];
    for (const s of [-1, 1]) bird.push([0, 0, -0.2, 0], [0.5 * s, 0, -0.16, 0.5 * s], [0, 0, 0.18, 0], [0.5 * s, 0, -0.16, 0.5 * s], [1.05 * s, 0, 0.12, 1.05 * s], [0, 0, 0.18, 0]);
    for (let b = 0; b < count; b++) for (const v of bird) { p.push(v[0], v[1], v[2]); wing.push(v[3]); id.push(b); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute("wing", new THREE.Float32BufferAttribute(wing, 1));
    g.setAttribute("bird", new THREE.Float32BufferAttribute(id, 1));
    return g;
  }, [count]);
  const material = useMemo(() => new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { time: { value: 0 }, eyeZ: { value: 0 }, dark: { value: new THREE.Color(DARK) }, air: { value: new THREE.Color(SKY) } },
    vertexShader: `attribute float wing, bird; uniform float time, eyeZ; varying float vFar;
      void main() {
        float r = fract(sin(bird * 78.233) * 43758.5), q = fract(sin(bird * 12.989) * 24634.6);
        float speed = 0.22 + r * 0.16, a = time * speed * (q > 0.5 ? 1.0 : -1.0) + bird * 1.7, radius = 7.0 + q * 9.0;
        float beat = sin(time * (7.0 + r * 3.0) + bird * 2.0) * smoothstep(-0.4, 0.5, sin(time * 0.7 + bird));
        vec3 p = position * (0.55 + r * 0.35); p.y += abs(wing) * beat * 0.55;
        float turn = q > 0.5 ? -a : -a + 3.14159; float c = cos(turn), s = sin(turn);
        p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        p += vec3(cos(a) * radius, 7.0 + r * 5.0 + sin(time * 0.5 + bird) * 0.6, sin(a) * radius + eyeZ - 15.0);
        vec4 m = viewMatrix * vec4(p, 1.0); vFar = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: "varying float vFar; uniform vec3 dark, air; void main() { gl_FragColor = vec4(mix(dark, air, smoothstep(14.0, 46.0, vFar) * 0.75), 1.0);\n#include <colorspace_fragment>\n}",
  }), []);
  useFrame(({ clock }) => { material.uniforms.time.value = clock.elapsedTime; material.uniforms.eyeZ.value = camera.position.z; });
  return <mesh geometry={geometry} material={material} frustumCulled={false} />;
}

function Sun({ mobile }: { mobile: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null);
  const camera = useThree((s) => s.camera), shadows = useThree((s) => s.gl.shadowMap);
  const turn = useRef(0);
  useFrame(() => {
    // Shadows are drawn on every third frame: only cloth moves in them, and slowly.
    shadows.autoUpdate = false;
    shadows.needsUpdate = turn.current++ % 3 === 0;
    const l = light.current;
    if (!l) return;
    const z = Math.round((camera.position.z - 13) * 2) / 2;
    l.position.copy(SUN).multiplyScalar(48); l.position.z += z;
    l.target.position.set(0, 0, z);
    l.target.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[WHITE, "#8fbcff", 1.25]} />
      <directionalLight position={[-11, 6, 5.5]} intensity={2.3} />
      <directionalLight ref={light} intensity={7} castShadow shadow-mapSize={mobile ? [1024, 1024] : [2048, 2048]} shadow-radius={mobile ? 2 : 3.5} shadow-bias={-0.0006} shadow-normalBias={0.05}
        shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={13} shadow-camera-bottom={-9} shadow-camera-near={2} shadow-camera-far={96} />
    </>
  );
}

export default function WinterScene({ film, playing, onReady, onOpen }: FilmSceneProps & { onOpen: (index: number) => void }) {
  const mobile = useMemo(() => window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches, []);
  const [dpr, setDpr] = useState<number | [number, number]>(mobile ? [1, 1.5] : [1, 1.5]);
  const lens = useRef(makeLens({ contact: 0.7, vignette: 0.42, corner: new THREE.Color(BLUE) })), wind = useRef({ force: 0, carried: 0, last: 0 });
  return (
    <Canvas flat dpr={dpr} shadows="percentage" frameloop={playing ? "always" : "never"} camera={{ fov: 42, near: 0.1, far: 170, position: [0, 1.7, 11] }}
      gl={{ antialias: false, powerPreference: "high-performance" }} onCreated={({ gl }) => { gl.localClippingEnabled = true; }} style={{ touchAction: "pan-y" }} aria-hidden>
      <fog attach="fog" args={["#c9e5f9", 16, 74]} />
      <CameraRig film={film} lens={lens} wind={wind} />
      <Sun mobile={mobile} />
      <Sky />
      <Mountains />
      <Snowfield />
      <IceWall film={film} />
      <Trees count={mobile ? 50 : 110} mobile={mobile} />
      <Sights film={film} mobile={mobile} />
      <Title film={film} />
      <Ravens count={mobile ? 7 : 13} />
      <Drift film={film} wind={wind} />
      <Snow count={mobile ? 900 : 2600} wind={wind} />
      <Cinema lens={lens} samples={mobile ? 2 : 4} />
      <Pace onSlow={setDpr} />
      <Suspense fallback={null}><Banner index={0} film={film} wind={wind} mobile={mobile} onOpen={() => onOpen(0)} /><Ready onReady={onReady} /></Suspense>
      {BANNERS.slice(1).map((banner, i) => <Suspense key={banner.image} fallback={null}><Banner index={i + 1} film={film} wind={wind} mobile={mobile} onOpen={() => onOpen(i + 1)} /></Suspense>)}
    </Canvas>
  );
}
