import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CUT, NAME, picture, WHITE } from "./cast";
import type { FilmState } from "./FilmStage";
import { PictureLoader } from "./parts";
import { isPhone } from "./phone";
import { TITLES } from "./titles";
import { useLetters } from "./Title3D";
import { drawnBack, intoLetter, letterOff, pageRate, pagesAt } from "./walk";

/**
 * The film on the cinema's screen: the shop's own posters and worlds flip past like the pages of a book, faster and faster,
 * until they fill the window. Then the letters of the shop's name stand up out of them, still full of flipping pages,
 * while the visitor draws back from between the letters, and one after another they turn white on the brand's blue.
 */
/** The sheet of pages: columns and rows. */
const GRID = [7, 4], PAGES = GRID[0] * GRID[1];
/** The name stands far above the cinema, out of everything's way. */
export const LOFT = 300;
const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b), { lerp, clamp } = THREE.MathUtils;

export const usePages = () => { const map = useLoader(PictureLoader, picture("cinema/pages")); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map; };
/** Shared by everything that shows pages: how many have gone by, and how the window is divided. */
export const makeReel = () => ({ phase: { value: 0 }, haste: { value: 0 }, view: { value: new THREE.Vector2(1, 1) }, /** Pages beside each other in the window, and the shape of each. */ across: { value: 1 }, shape: { value: 0.66 } });
export type Reel = ReturnType<typeof makeReel>;
/** Which page a lane shows. Neighbours never show the same one. */
export const pageAt = (n: number, lane: number) => (n * 5 + lane * 11) % PAGES;

/** One lane of pages, each hinged at its top and lifted off the next. `q` counts pages: whole numbers are their middles. */
export const PAGE = `uniform sampler2D pages; uniform float phase, haste, across, shape; uniform vec2 view;
  vec3 page(float c, vec2 p, float asp, vec2 dx, vec2 dy) {
    float r = ${(2 / 3).toFixed(4)}; vec2 z = asp > r ? vec2(1.0, r / asp) : vec2(asp / r, 1.0); p = clamp((p - 0.5) * z + vec2(0.5, 0.5 + (1.0 - z.y) * 0.16), 0.012, 0.988);
    vec2 g = vec2(${GRID[0]}.0, ${GRID[1]}.0), at = vec2(mod(c, g.x), g.y - 1.0 - floor(c / g.x)); return textureGrad(pages, (at + p) / g, dx * z / g, dy * z / g).rgb; }
  vec3 riffle(vec2 q, float asp, float lane0) {
    vec2 dx = dFdx(q), dy = dFdy(q), tile = floor(q + 0.5), p = q - tile + 0.5; float lane = mod(lane0 + tile.x * 3.0 + tile.y * 7.0, 28.0), t = phase + fract(lane * 0.37), n = floor(t), f = t - n;
    float old = mod(n * 5.0 + lane * 11.0, 28.0), next = mod((n + 1.0) * 5.0 + lane * 11.0, 28.0), m = smoothstep(0.12, 0.98, f), e = m * 1.06 + sin(p.x * 3.1416) * 0.07 * m * (1.0 - m) * 4.0; vec3 c;
    if (p.y < e) { c = page(next, p, asp, dx, dy); c *= 1.0 - 0.72 * exp(-(e - p.y) * 7.0) * (1.0 - m) - 0.22 * (1.0 - m); }
    else {
      // The lifted page: squeezed towards its hinge, wider where it comes near, bright along the curl.
      float y = (p.y - e) / max(1.0 - e, 0.02), near = (1.0 - y) * m, grain = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))); vec2 o = vec2((p.x - 0.5) * (1.0 - 0.22 * near) + 0.5, y); vec2 dys = dy / max(1.0 - e, 0.12), blur = vec2(0.0, 0.045 * haste);
      c = (page(old, o + blur * (grain - 1.5) * 0.67, asp, dx, dys) + page(old, o + blur * (grain - 0.5) * 0.67, asp, dx, dys) + page(old, o + blur * (grain + 0.5) * 0.67, asp, dx, dys)) / 3.0; c *= 1.0 - 0.45 * m * y; c += vec3(0.75, 0.87, 1.0) * exp(-y * 16.0) * m * 0.16;
    }
    // A thin dark gap between two lanes.
    vec2 w = fwidth(q) * 1.6; vec2 gap = smoothstep(vec2(0.0), w, p) * smoothstep(vec2(0.0), w, 1.0 - p); return c * gap.x; }
  vec2 inWindow() { return (gl_FragCoord.xy / view - 0.5) * vec2(across, 1.0) + vec2(mod(across + 1.0, 2.0) * 0.5, 0.0); }`;

/** Runs the pages: slowly while the curtain opens, quickest when they fill the window, calmer inside the letters. */
export function Flip({ film, reel }: { film: MutableRefObject<FilmState>; reel: Reel }) {
  const gl = useThree((s) => s.gl), size = useThree((s) => s.size);
  useFrame(() => {
    const u = film.current.now, tall = isPhone(size.width, size.height), rate = pageRate(u, tall);
    // From the place in the show, not from a clock: only so does every page fall with its sound.
    reel.phase.value = pagesAt(u, tall) % PAGES; reel.haste.value = clamp((rate - 1.5) / 2.4, 0, 1); gl.getDrawingBufferSize(reel.view.value);
    reel.across.value = Math.max(1, Math.round(size.width / size.height / 0.62)); reel.shape.value = size.width / size.height / reel.across.value;
  }, -3);
  return null;
}

/** Where the name stands and how it is approached. All in metres around the middle of the name. */
export function useTitle() {
  const { width, height } = useThree((s) => s.size), tall = width / height < 0.85, words = useLetters(TITLES.brand, tall ? 8 : 10);
  return useMemo(() => {
    const gap = 26, rows = tall ? 2 : 1, long = tall ? Math.max(...words.map((w) => w.width)) : words[0].width + gap + words[1].width, k = 10 / long, high = words[0].height * rows + (rows - 1) * 20;
    const letters = words.flatMap((word, i) => word.letters.map((l) => { l.geometry.computeBoundingBox(); const box = l.geometry.boundingBox!; return { geometry: l.geometry, x: (tall ? -word.width / 2 : i ? words[0].width + gap - long / 2 : -long / 2) + l.x, y: tall && !i ? high / 2 - word.height : -high / 2, w: box.max.x - box.min.x, h: box.max.y - box.min.y, mid: (box.max.y + box.min.y) / 2 }; }));
    /** How far away the whole name can be read with this lens. */
    const away = (fov: number) => { const t = 2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)); return Math.max(10 / (t * (width / height) * (tall ? 0.82 : 0.66)), (high * k) / (t * 0.5)); };
    const stem = letters[2];
    return { tall, k, letters, high: high * k, away, stem: [stem.x * k, (stem.y + stem.h * 0.42) * k] };
  }, [words, tall, width, height]);
}
export type Title = ReturnType<typeof useTitle>;

/** From between the first letters, back and round to the front in one arc, then into the stem of the T. */
export function titleView(title: Title, u: number, fov: number, camera: THREE.PerspectiveCamera) {
  const e = drawnBack((u - CUT) / (NAME - CUT)), D = title.away(fov), from = title.tall ? 3 : 1.9, d = from * (D / from) ** e, a = (1 - e) * (title.tall ? -0.72 : -0.95), into = intoLetter(u, WHITE);
  const x = lerp(title.tall ? -1.6 : -3.3, 0, e), y = lerp(title.tall ? 1 : 0, 0, e), far = lerp(d, 0.14, 1 - (1 - into) ** 1.6);
  camera.position.set(lerp(x + Math.sin(a) * d, title.stem[0], smooth(0, 0.7, into)), LOFT + lerp(y - (1 - e) * 0.45, title.stem[1], smooth(0, 0.7, into)), Math.cos(a) * far); camera.rotation.set((1 - e) * 0.16, a, 0, "YXZ");
}

/** The name itself, the pages behind it and the ones that fly into it. */
export function Name({ film, reel, title }: { film: MutableRefObject<FilmState>; reel: Reel; title: Title }) {
  const pages = usePages(), gl = useThree((s) => s.gl), camera = useThree((s) => s.camera), group = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const own = { ...reel, pages: { value: pages }, dim: { value: 0 }, own: { value: 0 }, blue: { value: 0 }, sweep: { value: -9 }, glow: { value: 0 } }, root = new THREE.Group();
    const back = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: own, vertexShader: "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: `${PAGE} uniform float dim, blue, glow; void main() {
      vec2 s = (gl_FragCoord.xy / view - 0.5) * vec2(view.x / view.y, 1.0); float r = length(s * vec2(0.8, 1.25)); vec3 c = dim < 0.995 ? riffle(inWindow(), shape, 0.0) : vec3(0.0);
      c = mix(c, vec3(0.0044, 0.0137, 0.0296) + vec3(0.02, 0.13, 0.6) * exp(-r * r * 6.0) * 0.4, dim) + vec3(0.16, 0.45, 1.0) * exp(-r * r * 26.0) * glow;
      // The brand's blue opens from the middle outwards.
      gl_FragColor = vec4(mix(c, vec3(0.0423, 0.2384, 1.0), smoothstep(0.0, 0.45, blue * 2.0 - r)), 1.0);
      #include <colorspace_fragment>
    }` })); back.frustumCulled = false; back.renderOrder = -10; root.add(back);
    const side = new THREE.ShaderMaterial({ uniforms: own, vertexShader: "varying vec3 vN, vP; void main() { vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `varying vec3 vN, vP; uniform float dim, glow, blue; void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vP); float rim = pow(1.0 - abs(dot(N, V)), 3.0), lamp = 0.35 + 0.4 * max(N.y, 0.0) + 0.35 * abs(N.x);
      gl_FragColor = vec4(mix(vec3(0.0123, 0.0931, 0.552), vec3(0.0423, 0.2384, 1.0), 0.3) * lamp * (1.1 + glow) + vec3(0.3, 0.55, 1.0) * rim * 0.35, 1.0);
      #include <colorspace_fragment>
    }` });
    const letters = title.letters.map((l, i) => {
      const face = new THREE.ShaderMaterial({ uniforms: { ...own, lane: { value: 1 + i * 5 }, mid: { value: new THREE.Vector2(0, l.mid) }, box: { value: new THREE.Vector2(l.w * 1.05, l.h * 1.05) }, place: { value: l.x * title.k } }, vertexShader: "varying vec3 vP, vW; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: `${PAGE} varying vec3 vP, vW; uniform float own, lane, sweep, dim; uniform vec2 mid, box; void main() {
        vec2 q = mix(inWindow(), (vP.xy - mid) / box, own); vec3 c = riffle(q, mix(shape, box.x / box.y, own), own > 0.03 ? lane : 0.0) * (1.0 + 0.45 * dim);
        // A band of light runs along the name and leaves the letters white.
        float at = vW.x + (vW.y - ${LOFT}.0) * 0.45 - sweep; c = mix(vec3(1.0), c, smoothstep(-0.5, 0.15, at)) + vec3(0.55, 0.78, 1.0) * exp(-at * at * 9.0) * 1.1; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
      const mesh = new THREE.Mesh(l.geometry, [face, side]); mesh.scale.setScalar(title.k); mesh.frustumCulled = false; root.add(mesh); return { mesh, face, l, deep: [2, -2.2, 0.8, -3.4, 1.6, -1.2, 2.4, -2.4][i % 8] * (title.tall ? 0.5 : 1) };
    });
    // Loose pages, thrown from beside the visitor into the letters.
    const COUNT = title.tall ? 26 : 46, quad = new THREE.PlaneGeometry(1, 1.5), cloud = new THREE.InstancedBufferGeometry(); cloud.index = quad.index; cloud.attributes = { ...quad.attributes }; const a: number[] = [], b: number[] = [], rand = (n: number) => { const s = Math.sin(n * 91.7) * 43758.5; return s - Math.floor(s); };
    for (let i = 0; i < COUNT; i++) { const l = title.letters[i % title.letters.length], turn = rand(i) * 6.283; a.push(l.x * title.k + (rand(i + 40) - 0.5) * l.w * title.k * 0.6, (l.y + l.h * (0.25 + 0.5 * rand(i + 80))) * title.k, Math.cos(turn), Math.sin(turn)); b.push((i * 11) % PAGES, 0.04 + 0.3 * rand(i + 120), 1.6 + 2.6 * rand(i + 160), (rand(i + 200) - 0.5) * 5); }
    cloud.setAttribute("a", new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); cloud.setAttribute("b", new THREE.InstancedBufferAttribute(new Float32Array(b), 4)); cloud.instanceCount = COUNT;
    const thrown = { v: { value: 0 }, away: { value: 10 } }, loose = new THREE.Mesh(cloud, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...own, ...thrown }, vertexShader: `attribute vec4 a, b; uniform float v, away; varying vec2 vUv; varying float vC, vK; void main() {
      float t = clamp((v - b.y) / 0.38, 0.0, 1.0), k = t * t * (3.0 - 2.0 * t), left = 1.0 - k, s = mix(0.95, 0.2, k) * step(0.001, t) * step(t, 0.999), r = left * b.w; vUv = uv; vC = b.x; vK = k;
      vec3 p = vec3(position.xy * s, 0.0); p.xz = mat2(cos(r), -sin(r), sin(r), cos(r)) * p.xz; p.xy = mat2(cos(r * 0.4), -sin(r * 0.4), sin(r * 0.4), cos(r * 0.4)) * p.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p + vec3(a.xy + a.zw * vec2(1.35, 1.0) * b.z * left, away * 1.05 * left * left - 0.12), 1.0); }`, fragmentShader: `${PAGE} varying vec2 vUv; varying float vC, vK; uniform float dim; void main() { vec2 o = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y); gl_FragColor = vec4(page(vC, o, 0.6667, dFdx(o), dFdy(o)) * (0.8 + 0.4 * vK), 1.0);
      #include <colorspace_fragment>
    }` })); loose.frustumCulled = false; root.add(loose);
    return { root, own, letters, thrown, loose, side, back };
  }, [title, pages, reel]);
  useEffect(() => {
    // Built beside the page's own work, long before the name is needed.
    const was = gl.getRenderTarget(), like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); gl.setRenderTarget(like); gl.compileAsync(made.root, camera).catch(() => {}); gl.setRenderTarget(was); like.dispose(); gl.initTexture(pages);
    return () => { made.letters.forEach((l) => l.face.dispose()); made.side.dispose(); [made.loose, made.back].forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }); };
  }, [made, gl, camera, pages]);
  useFrame(({ camera }) => {
    const u = film.current.now, v = (u - CUT) / (NAME - CUT), o = made.own; group.current!.visible = u >= CUT; if (u < CUT) return;
    o.dim.value = smooth(0.02, 0.3, v); o.own.value = smooth(0.06, 0.42, v); o.glow.value = 1.15 * smooth(0.15, 0.6, v) * (1 - smooth(0.92, 1.12, v)); o.sweep.value = lerp(-8, 8, smooth(0.7, 1.12, v)); o.blue.value = smooth(0.86, 1.2, v);
    made.thrown.v.value = v; made.thrown.away.value = title.away((camera as THREE.PerspectiveCamera).fov); made.loose.visible = v < 0.98;
    // The letters start one behind another and slide into one line.
    made.letters.forEach(({ mesh, l, deep }, i) => { const k = letterOff(v, i); mesh.position.set(l.x * title.k, l.y * title.k, deep * k); });
  });
  return <group ref={group} position={[0, LOFT, 0]} visible={false}><primitive object={made.root} /></group>;
}
