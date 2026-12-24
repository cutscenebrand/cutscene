import { Suspense, use, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { useSettings } from "../context/SettingsContext";
import { getImageUrl } from "../lib/utils";
import { roundedShape, wallShadow } from "../live/common";
import { hanger, readGarment, wear } from "../live/garment";
import { beside, GLOW, linkOf, onNow, paintAdvert, paintPosters, type Advert } from "./adverts";
import { CUT, DOORS, NAME, PORTAL, POSTERS, STOPS } from "./cast";
import { Cinema, makeLens, type Lens } from "./Cinema";
import { buildHouse, FALL, foyerEnd, framed, ROW, ROWS, screenAt, type House, type Place } from "./house";
import { assemble, clothMaterial, fetchLook, loose, makeAir, Mirror, UNSEEN, type Air, type Kept } from "./houseLook";
import { isPhone } from "./phone";
import { Pace, PictureLoader, Ready, useAge, useHover } from "./parts";
import { Flip, LOFT, makeReel, Name, PAGE, pageAt, titleView, usePages, useTitle, type Reel } from "./Reel";
import { frontOf } from "./front";
import { TITLES } from "./titles";
import { useLetters } from "./Title3D";
import type { FilmSceneProps, FilmState } from "./FilmStage";
import { curtainOpen, depth, doorsOpen, FAR, FOV, line, MOVES, pose, tanOf } from "./walk";

const smooth = (a: number, b: number, v: number) => THREE.MathUtils.smoothstep(v, a, b), clamp = THREE.MathUtils.clamp;
const looks = new Map<boolean, Promise<Kept>>();
export const lookOf = (tall: boolean) => { if (!looks.has(tall)) { const wait = fetchLook(tall); wait.catch(() => looks.delete(tall)); looks.set(tall, wait); } return looks.get(tall)!; };
// Asked for as soon as this file arrives.
lookOf(isPhone(window.innerWidth, window.innerHeight));

/** The lamps before the house lights up: the picture shown while this loads has them like this too, and every sign dark. */
const DIM = 0.42;
type Film = MutableRefObject<FilmState>;
/** What moves in the cinema right now, worked out once a frame. */
interface Now { /** How far the glass doors stand open, where the visitor does not walk up to them. */ doors?: number; /** Power of the lamps outside, 0 to 1. */ on: number; /** How far the curtain is open. */ open: number; /** Colour and power of the picture on the screen. */ film: THREE.Color; /** Which advert every sign shows, and how far the change to the next one is. */ advert: number; change: number }
export interface Outside { house: House; air: Air; kept: Kept; now: Now; film: Film }
interface Stage extends Outside { reel: Reel }

/** How high the eyes are. The front is measured at its letters. */
const FRONT = 1.5, EYES = 1.2;

/** One walk straight on: from the street through the door, the foyer and the hall, into the screen, and there among the letters of the name. */
function Walk({ film, lens, stage, open }: { film: Film; lens: MutableRefObject<Lens>; stage: Stage; open: boolean }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), lean = useRef({ x: 0, y: 0 }), title = useTitle();
  const way = useMemo(() => {
    const { house } = stage, { tall, screen: s } = house.s, far = tall ? FAR.tall : FAR.wide, normal = tall ? FOV.tall : FOV.wide, { width: w, height: h } = size;
    // The first shot is fitted to the window: the lens is as wide as it takes, and slides so that the whole front stands clear of the header and the words.
    const front = frontOf(w, h, tall), wide = THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / (front.k * (far - FRONT))));
    return {
      z: depth(house.s, w, h), y: line([[0, EYES], [DOORS, 1.62], [PORTAL - 0.3, 1.62], [CUT - 0.02, (s.low + s.high) / 2], [NAME, (s.low + s.high) / 2]]),
      fov: line([[0, wide], [DOORS * 0.9, normal], [NAME, normal]]), aside: line([[0, w / 2 - front.x], [DOORS * 0.85, 0], [NAME, 0]]), rise: line([[0, h / 2 - (front.y - EYES * front.k)], [DOORS * 0.95, -(tall ? 0.02 : 0.05) * h], [CUT - 0.05, 0], [NAME, 0]]), normal,
    };
  }, [stage, size]);
  useFrame((_, delta) => {
    const f = film.current, dt = Math.min(delta, 0.05); f.now = THREE.MathUtils.damp(f.now, f.target, f.auto ? 7.5 : 5, dt);
    const u = f.now, l = lean.current, free = 1 - smooth(PORTAL, CUT, u), c = lens.current, { screen } = stage.house.s; l.x = THREE.MathUtils.damp(l.x, f.pointer.x, 3, dt); l.y = THREE.MathUtils.damp(l.y, f.pointer.y, 3, dt); camera.fov = way.fov(u);
    if (u < CUT) {
      camera.position.set(l.x * 0.22 * free, way.y(u) - l.y * 0.1 * free, way.z(u)); camera.rotation.set(0, -l.x * 0.035 * free, 0); camera.setViewOffset(size.width, size.height, way.aside(u), way.rise(u), size.width, size.height);
      const hall = smooth(PORTAL - 0.3, PORTAL + 0.4, u); c.bloom = THREE.MathUtils.lerp(0.62, 0.5, hall); c.vignette = 0.42; c.light.set(0, (screen.low + screen.high) / 2, screenAt(stage.house.s)); c.shafts = hall * 0.55 * stage.now.open * (1 - smooth(CUT - 0.4, CUT, u));
    } else {
      camera.clearViewOffset(); titleView(title, u, way.normal, camera); camera.updateProjectionMatrix(); const v = (u - CUT) / (NAME - CUT);
      c.bloom = 0.5 * (1 - smooth(1, 1.25, v)); c.vignette = 0.42 * (1 - smooth(0.85, 1.1, v)); c.light.set(0, LOFT, -1.5); c.shafts = 0.7 * smooth(0.12, 0.4, v) * (1 - smooth(0.9, 1.1, v));
    }
    c.focus = 1.5; c.sharp = 50;
  }, -2);
  return open && <Suspense fallback={null}><Name film={film} reel={stage.reel} title={title} /></Suspense>;
}

/** Runs the lamps, the signs' clock and the curtain, and draws the picture in the floor. */
export function Works({ stage, scale }: { stage: Outside; scale: number }) {
  const { film, air, now, house } = stage, gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), age = useAge(film), done = useRef(false);
  const mirror = useMemo(() => new Mirror(air, Math.round(size.width * scale), Math.round(size.height * scale)), [air, size.width, size.height, scale]); useEffect(() => () => mirror.dispose(), [mirror]);
  const cube = useMemo(() => { const t = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); return { t, camera: new THREE.CubeCamera(0.1, 60, t) }; }, []); useEffect(() => () => cube.t.dispose(), [cube]);
  const end = foyerEnd(house.s), own = useMemo(() => air.lamps.value.map((c) => c.clone()), [air]);
  useEffect(() => { camera.layers.enable(UNSEEN); }, [camera]);
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime, seconds = age(delta), u = film.current.now, flick = (from: number) => { const k = clamp((seconds - from) / 0.55, 0, 1); return k <= 0 ? 0 : k >= 1 ? 1 : Math.sin(k * 41) * Math.sin(k * 17) > 0.1 - k ? 1 : 0.12; };
    air.gain.value = THREE.MathUtils.lerp(2.3, 2.6, smooth(0.6, 1.2, u)) + smooth(PORTAL - 0.6, PORTAL + 0.1, u) * 3.4; air.time.value = t; now.on = DIM + (1 - DIM) * smooth(0.05, 0.9, seconds); now.open = curtainOpen(u);
    const [lamps, neon, signs, screen] = air.lamps.value; lamps.copy(own[0]).multiplyScalar(now.on * 1.25); neon.copy(own[1]).multiplyScalar(1.5 * (0.25 + 0.75 * flick(0.35))); signs.multiplyScalar(1); screen.copy(now.film).multiplyScalar(now.open);
    if (!done.current && air.light.value) {
      // Once, from the middle of the foyer: what brass, glass and polished walls will show.
      done.current = true; const was = gl.getRenderTarget(), kept = [lamps.clone(), neon.clone()]; lamps.copy(own[0]).multiplyScalar(1.25); neon.copy(own[1]).multiplyScalar(1.5);
      cube.camera.position.set(0, 1.7, end * 0.45); scene.add(cube.camera); cube.camera.layers.enable(UNSEEN); cube.camera.update(gl, scene); scene.remove(cube.camera); air.room.value = cube.t.texture; lamps.copy(kept[0]); neon.copy(kept[1]); gl.setRenderTarget(was);
    }
    if (camera.position.z > end + 0.3) mirror.draw(gl, scene, camera);
  }, -1);
  return null;
}

/** The first seconds and every later change of a sign, in the colours of the film it shows. */
const SHOWN = 3.4;
export const signLook = (now: { value: number }) => ({ now, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `varying vec2 vUv; uniform sampler2D a, b; uniform float k, power; uniform vec2 dots;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    // The picture changes in blocks, as on a real digital sign, with a bright edge running along.
    vec2 block = floor(vUv * dots / 6.0); float wait = vUv.x * 0.62 + hash(block) * 0.3, turned = step(wait, k * 1.02), edge = smoothstep(0.09, 0.0, abs(wait - k * 1.02)) * step(0.001, k) * step(k, 0.999);
    vec3 c = mix(texture2D(a, vUv).rgb, texture2D(b, vUv).rgb, turned) + edge * vec3(0.25, 0.5, 1.0) * 0.8;
    // Close up it is made of small lamps; from afar they run together.
    vec2 g = vUv * dots, w = fwidth(g); float near = smoothstep(0.55, 0.16, max(w.x, w.y)), lamp = smoothstep(0.52, 0.2, length(fract(g) - 0.5)); c *= mix(1.0, 0.35 + lamp * 1.15, near);
    gl_FragColor = vec4(c * power, 1.0);
    #include <colorspace_fragment>
  }` });

/** Which of the posters stand on a sign when it is the turn of `i`. */
const onSign = (all: Advert[], p: Place, i: number) => Array.from({ length: beside(p.w, p.h) }, (_, k) => all[(i * 2 + k) % all.length]);
/** Until the shop has answered the signs stay dark. */
const DARK_SIGNS: Advert[] = [{ title: "", note: "", mood: "city", poster: true, link: "#/shop" }];
/** Signs change between this many pictures. */
const TURNS = 6;

function Signs({ stage, ads: all, onAdvert }: { stage: Stage; ads: Advert[]; onAdvert: (ad: Advert) => void }) {
  const ads = useMemo(() => all.slice(0, TURNS), [all]);
  const hover = useHover(), { house, now, air } = stage, gl = useThree((s) => s.gl);
  const places = useMemo(() => [...house.boards.map((p, i) => ({ p, own: i === house.boards.length - 1, nudge: i })), ...house.signs.map((p, i) => ({ p, own: false, nudge: i + 1 }))], [house]);
  const made = useMemo(() => {
    // Signs of one shape share their pictures.
    const kinds = new Map<string, THREE.CanvasTexture[]>(), art = (p: Place, list: Advert[]) => {
      const key = (p.w / p.h).toFixed(1) + list.length + list[0].title; if (!kinds.has(key)) kinds.set(key, list.map((ad, i) => { const canvas = document.createElement("canvas"), tall = p.h > p.w, h = tall ? 960 : p.w / p.h > 5 ? 192 : 340; canvas.height = h; canvas.width = Math.round((h * p.w) / p.h); const g = canvas.getContext("2d")!; g.fillStyle = "#0c1826"; g.fillRect(0, 0, canvas.width, h); const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; (ad.poster ? paintPosters(canvas, onSign(all, p, i).flatMap((one) => one.image ?? [])) : paintAdvert(canvas, ad, ad.image && getImageUrl(ad.image, "w1200"))).then(() => { t.needsUpdate = true; }); return t; })); return kinds.get(key)!;
    };
    const meshes = places.map(({ p, own, nudge }) => {
      const maps = art(p, own ? [{ title: "القاعة 1", note: "العرض هيبدأ دلوقتي", mood: "city" }] : ads), look = signLook({ value: 0 }), dots = new THREE.Vector2(Math.round(p.w * 64), Math.round(p.h * 64));
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.ShaderMaterial({ vertexShader: look.vertexShader, fragmentShader: look.fragmentShader, uniforms: { a: { value: maps[0] }, b: { value: maps[0] }, k: { value: 0 }, power: { value: 1.12 }, dots: { value: dots } } })); mesh.position.set(...p.at); mesh.rotation.y = p.turn; return { mesh, maps, nudge, p, own };
    });
    return { meshes, all: [...kinds.values()].flat() };
  }, [places, ads, all]);
  useEffect(() => () => { made.meshes.forEach(({ mesh }) => { mesh.geometry.dispose(); mesh.material.dispose(); }); made.all.forEach((t) => t.dispose()); }, [made]);
  const from = useMemo(() => ads.map((ad) => new THREE.Color(GLOW[ad.mood] ?? "#a8c8ff").lerp(new THREE.Color("#cfe0ff"), 0.35)), [ads]), sent = useRef(0);
  useFrame(({ clock }) => {
    if (sent.current < made.all.length) gl.initTexture(made.all[sent.current++]);
    const t = clock.elapsedTime / SHOWN; now.advert = Math.floor(t); now.change = ads.length > 1 ? smooth(0.8, 1, t - now.advert) : 0;
    for (const { mesh, maps, nudge } of made.meshes) { const u = mesh.material.uniforms, i = now.advert + nudge; u.a.value = maps[i % maps.length]; u.b.value = maps[(i + 1) % maps.length]; u.k.value = maps.length > 1 ? now.change : 0; u.power.value = 1.12 * ((now.on - DIM) / (1 - DIM)); }
    air.lamps.value[2].copy(from[now.advert % from.length]).lerp(from[(now.advert + 1) % from.length], now.change).multiplyScalar(1.15 * now.on);
  });
  return <>{made.meshes.map(({ mesh, nudge, p, own }, i) => <primitive key={i} object={mesh} {...hover} onClick={(e: any) => { e.stopPropagation(); if (own) return; const at = (now.advert + nudge + (now.change > 0.5 ? 1 : 0)) % ads.length, row = ads[at].poster ? onSign(all, p, at) : [ads[at]]; onAdvert(row[Math.min(row.length - 1, Math.floor(e.uv.x * row.length))]); }} />)}</>;
}

/** The name over the door, bulbs that run along every edge, blue tubes, and two glass doors that slide into the walls. */
export function Front({ stage }: { stage: Outside }) {
  const { house, air, kept, now, film } = stage, { tall, door: D } = house.s, words = useLetters(TITLES.brand, tall ? 5 : 8), age = useAge(film), leaves = useRef<THREE.Group>(null), camera = useThree((s) => s.camera);
  const made = useMemo(() => {
    const group = new THREE.Group(), side = new THREE.MeshBasicMaterial({ color: "#1d56c4" }), faces: THREE.MeshBasicMaterial[] = [], gap = 26, wide = tall ? 4.9 : 9.2, long = tall ? Math.max(...words.map((w) => w.width)) : words[0].width + words[1].width + gap, k = wide / long;
    words.forEach((word, i) => { const x = tall ? (-word.width * k) / 2 : (-long * k) / 2 + (i ? words[0].width + gap : 0) * k, y = 5.02 + (tall && !i ? words[1].height * k + 0.2 : 0); for (const letter of word.letters) { const face = new THREE.MeshBasicMaterial({ color: "#fff" }), mesh = new THREE.Mesh(letter.geometry, [face, side]); faces.push(face); mesh.position.set(x + letter.x * k, y + 0.3, 1.75); mesh.scale.set(k, k, k * 1.1); group.add(mesh); } });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(wide, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: "#5d4a2a" })); bar.position.set(0, 5.22, 1.6); group.add(bar);
    // Tubes of neon: white in the middle, blue around it once the lens has seen it.
    const neon = new THREE.MeshBasicMaterial({ color: "#3a86ff" }), tubes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), neon, house.tubes.length), m = new THREE.Matrix4(); house.tubes.forEach((t, i) => tubes.setMatrixAt(i, m.makeScale(...t.size).setPosition(...t.at))); tubes.frustumCulled = false; group.add(tubes);
    const bulb = new THREE.ShaderMaterial({ uniforms: { time: air.time, on: { value: 1 } }, vertexShader: "varying float v; uniform float time, on; void main() { float n = float(gl_InstanceID); vec4 w = instanceMatrix * vec4(position, 1.0); float run = w.z > 0.3 ? 0.5 + 0.5 * cos(n * 1.0472 - time * 5.0) : 0.5 + 0.5 * cos(w.z * 1.3 + time * 2.6); v = on * (0.75 + 2.6 * pow(run, 3.0)); gl_Position = projectionMatrix * viewMatrix * w; }", fragmentShader: "varying float v; void main() { gl_FragColor = vec4(vec3(1.0, 0.74, 0.4) * v, 1.0);\n#include <colorspace_fragment>\n}" });
    const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 8, 6), bulb, house.bulbs.length); house.bulbs.forEach((b, i) => bulbs.setMatrixAt(i, m.makeTranslation(...b))); bulbs.frustumCulled = false; group.add(bulbs);
    const door = (s: number) => { const pivot = new THREE.Group(), box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x * -s, y, z), H = 2.84, frame = mergeGeometries([box(0.08, H, 0.06, 0.04, H / 2), box(0.08, H, 0.06, D - 0.05, H / 2), box(D, 0.09, 0.06, D / 2, H - 0.05), box(D, 0.24, 0.06, D / 2, 0.13), box(D, 0.05, 0.05, D / 2, 1.08), new THREE.CylinderGeometry(0.022, 0.022, 0.85, 12).translate((D - 0.2) * -s, 1.2, 0.09)])!;
      pivot.add(loose(frame, "brass", air, kept.pictures, [150, 60, 60, 0])); const glass = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.1, H - 0.1).translate((D / 2) * -s, H / 2, 0), new THREE.MeshBasicMaterial({ color: "#9fc4ff", transparent: true, opacity: 0.03, side: THREE.DoubleSide, depthWrite: false })); pivot.add(glass); pivot.position.set(s * D, 0.02, -0.09); return pivot; };
    return { group, faces, neon, bulb, doors: [door(-1), door(1)] };
  }, [words, house, air, kept, tall, D]);
  useFrame((_, delta) => {
    const seconds = age(delta), blink = (from: number) => { const k = (seconds - from) / 0.5; return k <= 0 ? 0.32 : k >= 1 ? 1 : Math.sin(k * 37 + from * 9) > -0.2 + k ? 0.45 : 1; };
    made.faces.forEach((f, i) => f.color.setScalar(1.28 * blink(0.12 + i * 0.09))); made.neon.color.set("#4f96ff").multiplyScalar(2.6 * (seconds > 0.5 ? 1 : 0.25)); made.bulb.uniforms.on.value = now.on;
    const open = now.doors ?? doorsOpen(camera.position.z); made.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * D * (1 + open); d.visible = open < 1; });
  });
  return <><primitive object={made.group} /><group ref={leaves}>{made.doors.map((d, i) => <primitive key={i} object={d} />)}</group></>;
}

/** A small lit plate with the product's name and price, once the shop has answered. */
function Plate({ at, turn, text }: { at: [number, number, number]; turn: number; text: () => [string, string] | null }) {
  const mesh = useRef<THREE.Mesh>(null), waited = useRef(0), map = useMemo(() => { const c = document.createElement("canvas"); c.width = 640; c.height = 150; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }, []); useEffect(() => () => map.dispose(), [map]);
  useFrame(() => {
    if (mesh.current!.visible || ++waited.current % 20 !== 1) return; const words = text(); if (!words || !document.fonts.check("800 40px Alexandria")) { if (words && waited.current > 200) waited.current = 1; if (!words || waited.current < 200) return; }
    const c = map.image as HTMLCanvasElement, g = c.getContext("2d")!; g.fillStyle = "#0f1a20"; g.fillRect(0, 0, 640, 150); g.fillStyle = "#e2b66c"; g.fillRect(0, 0, 640, 5); g.fillRect(0, 145, 640, 5); g.textBaseline = "middle"; g.fillStyle = "#fff";
    let s = 46; g.font = `800 ${s}px Alexandria, sans-serif`; const room = 312, w = g.measureText(words[0]).width; if (w > room) s = Math.max(28, (s * room) / w); g.font = `800 ${s}px Alexandria, sans-serif`; let name = words[0]; while (g.measureText(name).width > room && name.length > 4) name = `${name.slice(0, -2).trimEnd()}…`; g.textAlign = "left"; g.fillText(name, 26, 78);
    g.textAlign = "right"; g.direction = "rtl"; g.textAlign = "left"; g.font = "800 38px Alexandria, sans-serif"; g.fillStyle = "#bce0f6"; const p = g.measureText(words[1]).width; g.direction = "rtl"; g.textAlign = "right"; g.fillText(words[1], 614, 78, Math.min(p, 236)); map.needsUpdate = true; mesh.current!.visible = true;
  });
  return <mesh ref={mesh} position={at} rotation-y={turn} visible={false}><planeGeometry args={[0.96, 0.225]} /><meshBasicMaterial map={map} /></mesh>;
}

/** A poster outside, in its case beside the door: the art itself, exactly as it is. */
export function Framed({ place, index, onOpen }: { place: Place; index: number; onOpen: () => void }) {
  return <group position={place.at} rotation-y={place.turn}><Art index={index} w={place.w} h={place.h} onOpen={onOpen} /></group>;
}
function Art({ index, w, h, onOpen }: { index: number; w: number; h: number; onOpen: () => void }) {
  const map = useLoader(PictureLoader, POSTERS[index].image), hover = useHover(), gl = useThree((s) => s.gl), image = map.image as HTMLImageElement; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  // The frame's shape is fixed, so a poster of another shape keeps all of itself on a dark mount.
  const k = Math.min(w / image.width, h / image.height); useMemo(() => gl.initTexture(map), [gl, map]);
  return <mesh onClick={(e) => { e.stopPropagation(); onOpen(); }} {...hover}><planeGeometry args={[image.width * k, image.height * k]} /><meshBasicMaterial map={map} /></mesh>;
}

/** One piece of the show in its brass frame, hung in the way of the eye. It faces the visitor once it has come, and moves aside for them. */
function Piece({ index, stage, text, children }: { index: number; stage: Stage; text: () => [string, string] | null; children: ReactNode }) {
  const group = useRef<THREE.Group>(null), { width, height } = useThree((s) => s.size), { air, kept, house } = stage, { w, h, z, y } = house.pieces[index];
  const made = useMemo(() => {
    const plain = (g: THREE.BufferGeometry) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute("uv"); return f; }, wire = house.s.high + 0.5 - y - h / 2;
    const brass = loose(mergeGeometries([framed(w, h, 0.075, 0.1), ...[-1, 1].map((q) => new THREE.CylinderGeometry(0.009, 0.009, wire, 6).translate(q * w * 0.4, h / 2 + wire / 2, 0))].map(plain))!, "brass", air, kept.pictures, [118, 60, 60, 0]), board = loose(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05).translate(0, 0, -0.026), "black", air, kept.pictures, [120, 60, 60, 0]); return [brass, board];
  }, [w, h, y, house, air, kept]);
  useEffect(() => () => made.forEach((m) => { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }), [made]);
  useFrame(({ camera }) => { const g = group.current!, d = camera.position.z - z, p = pose(house, index, width / height, camera.position.x, d); g.visible = d > -0.5 && d < 40; g.position.set(p.x, p.y, p.z); g.rotation.y = p.turn; }, -1.5);
  return <group ref={group} position={[0, y, z]}>{made.map((m, i) => <primitive key={i} object={m} />)}<group position-z={0.012}>{children}</group><Plate at={[0, -h / 2 - 0.22, 0.03]} turn={0} text={text} /></group>;
}

/** A garment on its hanger in front of the shop's light blue: the product's own photo, untouched. */
function Hung({ w, h, index, stage, onOpen }: { w: number; h: number; index: number; stage: Stage; onOpen: () => void }) {
  const map = useLoader(PictureLoader, STOPS[index].image), gl = useThree((s) => s.gl), hover = useHover(), swing = useRef<THREE.Group>(null);
  const made = useMemo(() => {
    const image = map.image as HTMLImageElement, garment = readGarment(image); if (!garment) return null; const worn = wear(image, garment, 8), root = new THREE.Group(); root.add(hanger(garment)); worn.root.position.y = -0.3; root.add(worn.root); root.traverse((o) => { o.castShadow = false; });
    // A hook and wood that need no lamps of their own.
    root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m?.isMeshStandardMaterial) (o as THREE.Mesh).material = new THREE.MeshBasicMaterial({ color: m.color.clone().multiplyScalar(0.62) }); });
    return { root, worn, rail: loose(new THREE.CylinderGeometry(0.013, 0.013, w, 10).rotateZ(Math.PI / 2), "brass", stage.air, stage.kept.pictures, [150, 40, 50, 0]) };
  }, [map, gl, w, stage]);
  useEffect(() => () => made?.worn.dispose(), [made]);
  useFrame(({ clock }) => { if (swing.current) swing.current.rotation.z = Math.sin(clock.elapsedTime * 1.1 + index * 2) * 0.012; });
  if (!made) return null; const { worn } = made, k = Math.min((w * 0.98) / worn.width, (h * 0.8) / worn.height), top = Math.min(h / 2 - 0.1, (worn.height * k) / 2 + 0.3 * k);
  return (
    <>
      <mesh onClick={(e) => { e.stopPropagation(); onOpen(); }} {...hover}><planeGeometry args={[w, h]} /><meshBasicMaterial color="#bce0f6" /></mesh>
      <primitive object={made.rail} position={[0, top, 0.09]} />
      <group ref={swing} position={[0, top, 0.09]} scale={k}><primitive object={made.root} /></group>
      <Shade width={worn.width * k} height={worn.height * k} at={[0.04, top - 0.3 * k - (worn.height * k) / 2 - 0.04, 0.004]} map={map} />
    </>
  );
}
function Shade({ width, height, at, map }: { width: number; height: number; at: [number, number, number]; map: THREE.Texture }) {
  const { mesh } = useMemo(() => { const shade = wallShadow(width, height, map); shade.power.value = 0.6; shade.mesh.renderOrder = 1; return shade; }, [width, height, map]);
  return <primitive object={mesh} position={at} />;
}

/** Seats, the curtain, and the screen with the flipping pages on it. */
function Hall({ stage }: { stage: Stage }) {
  const { house, air, now, film, reel } = stage, { tall, hall, screen: s } = house.s, end = foyerEnd(house.s), z = screenAt(house.s), group = useRef<THREE.Group>(null), W = s.half * 2, H = s.high - s.low, pages = usePages();
  const made = useMemo(() => {
    const root = new THREE.Group(), middle = (s.low + s.high) / 2, eye = { value: new THREE.Vector3(0, middle, z) };
    // The colour each page throws into the hall.
    const hue = document.createElement("canvas"); hue.width = 7; hue.height = 4; const g = hue.getContext("2d", { willReadFrequently: true })!; g.drawImage(pages.image as HTMLImageElement, 0, 0, 7, 4); const px = g.getImageData(0, 0, 7, 4).data, glow = Array.from({ length: 28 }, (_, i) => new THREE.Color(px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255).convertSRGBToLinear());
    const art = new THREE.ShaderMaterial({ uniforms: { ...reel, pages: { value: pages }, close: { value: 0 }, on: { value: 0 } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `${PAGE} varying vec2 vUv; uniform float close, on;
      // Three pages on the screen, which become as many as the window has room for.
      void main() { vec3 c = riffle(mix((vUv - 0.5) * vec2(3.0, 1.0), inWindow(), close), mix(${(W / H / 3).toFixed(3)}, shape, close), 0.0) * on; gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), art); face.position.set(0, middle, z); root.add(face);
    // Velvet in folds, wide open once the visitor is inside.
    const open = { value: 0 }, cloth = [-1, 1].map((side) => { const geo = new THREE.PlaneGeometry(1, 1, tall ? 110 : 170, 5).translate(0.5, 0.5, 0), m = clothMaterial(air, "#1f5cf0", { sheen: 0.9, uniforms: { open, film: eye, reach: { value: s.half + 0.45 }, high: { value: new THREE.Vector2(hall.low + 1.1, hall.top - hall.low - 1.1) }, side: { value: side } }, head: "uniform float open, reach, side; uniform vec2 high;",
      vertex: `float folds = ${tall ? "9.0" : "15.0"} * 6.28318, wide = reach * (1.0 - open * 0.86), ph = position.x * folds + sin(position.y * 2.0 + position.x * 9.0) * 0.35, amp = 0.075 + 0.1 * open; p = vec3(side * (reach - position.x * wide), high.x + position.y * high.y, sin(ph) * amp); float slope = cos(ph) * amp * folds / wide; n = normalize(vec3(side * slope, 0.0, 1.0)); vDeep = 0.42 + 0.58 * (0.5 + 0.5 * sin(ph)); vFoot = (0.75 + 2.6 * exp(-position.y * 3.2)) * (0.55 + 0.45 * n.x * side + 0.35 * n.z);` }), mesh = new THREE.Mesh(geo, m); mesh.position.z = z + 0.62; mesh.frustumCulled = false; root.add(mesh); return mesh; });
    // Seats: the visitor comes from behind, so their backs catch the picture along the edge.
    const pad = (w: number, h: number, d: number, r: number) => new THREE.ExtrudeGeometry(roundedShape(w, h, r), { depth: d, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d / 2), plain = (g: THREE.BufferGeometry) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute("uv"); return f; };
    const seat = mergeGeometries([pad(0.5, 0.66, 0.08, 0.13).rotateX(0.16).translate(0, 0.74, 0.16), pad(0.48, 0.42, 0.09, 0.08).rotateX(Math.PI / 2 - 0.08).translate(0, 0.43, -0.12), new THREE.BoxGeometry(0.06, 0.05, 0.4).translate(-0.29, 0.62, -0.06), new THREE.BoxGeometry(0.06, 0.05, 0.4).translate(0.29, 0.62, -0.06), new THREE.BoxGeometry(0.04, 0.6, 0.12).translate(-0.29, 0.3, 0), new THREE.BoxGeometry(0.04, 0.6, 0.12).translate(0.29, 0.3, 0)].map(plain))!;
    const list: [number, number, number][] = []; for (let i = 0; i < ROWS; i++) for (const k of [-1, 1]) for (let x = 1.32; x < hall.half - 0.75; x += 0.62) list.push([k * x, -i * FALL, end - 1.4 - i * ROW - 0.5]);
    const seats = new THREE.InstancedMesh(seat, clothMaterial(air, "#2a63cf", { vertex: "", instanced: true, sheen: 0.5, uniforms: { film: eye } }), list.length), m = new THREE.Matrix4(); list.forEach((p, i) => seats.setMatrixAt(i, m.makeRotationY(-Math.atan2(p[0], p[2] - z) * 0.35).setPosition(...p))); seats.frustumCulled = false; root.add(seats);
    // The beam from the projector, with dust drifting through it.
    const src = [0, hall.top - 0.9, end - 0.5], c = [[-s.half, s.low], [s.half, s.low], [s.half, s.high], [-s.half, s.high]], pts: number[] = [], far: number[] = []; for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pts.push(...src, a[0], a[1], z, b[0], b[1], z); far.push(0, 0, 1, 0, 1, 1); }
    const beamGeo = new THREE.BufferGeometry(); beamGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); beamGeo.setAttribute("uv", new THREE.Float32BufferAttribute(far, 2));
    const beam = new THREE.Mesh(beamGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tint: { value: new THREE.Color() }, time: air.time }, vertexShader: "varying vec3 vP; varying float vF; void main() { vF = uv.x; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec3 vP; varying float vF; uniform vec3 tint; uniform float time; void main() { float d = 0.65 + 0.35 * sin(vP.x * 2.1 + time * 0.5) * sin(vP.y * 2.7 - time * 0.3 + vP.z * 0.4); gl_FragColor = vec4(tint * d * (1.0 - vF * 0.72) * smoothstep(1.0, 7.0, distance(vP, cameraPosition)) * 0.009, 1.0);\n#include <colorspace_fragment>\n}" })); beam.renderOrder = 5; beam.frustumCulled = false; root.add(beam);
    return { root, art, open, beam, glow };
  }, [pages, reel, house, air, tall, hall, s, end, z, W, H]);
  useEffect(() => () => made.root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }), [made]);
  const seen = useMemo(() => new THREE.Color(), []);
  useFrame((_, delta) => {
    const u = film.current.now, a = made.art.uniforms, n = Math.floor(reel.phase.value); a.close.value = smooth(CUT - 0.5, CUT - 0.03, u); a.on.value = 0.12 + 0.95 * now.open; made.open.value = now.open;
    seen.setRGB(0, 0, 0); for (const lane of [0, 3, 25]) seen.add(made.glow[pageAt(n, lane)]); seen.multiplyScalar(1.25 * (0.55 + 0.4 / Math.max(seen.r, seen.g, seen.b, 0.05))); now.film.lerp(seen, 1 - Math.exp(-Math.min(delta, 0.05) * 7));
    made.beam.material.uniforms.tint.value.copy(now.film).multiplyScalar(now.open * (1 - smooth(CUT - 0.45, CUT - 0.1, u))); made.beam.visible = now.open > 0.01; group.current!.visible = u > DOORS * 0.4 && u < CUT;
  });
  return <group ref={group}><primitive object={made.root} /></group>;
}

/** Dust in the light, all the way along. */
function Dust({ count }: { count: number }) {
  const camera = useThree((s) => s.camera), made = useMemo(() => {
    const g = new THREE.BufferGeometry(), p = new Float32Array(count * 3); for (let i = 0; i < count; i++) p.set([(Math.random() - 0.5) * 7, Math.random() * 4.2 - 0.2, Math.random() * 12], i * 3); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    return { g, m: new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 }, origin: { value: 0 } }, vertexShader: "uniform float time, origin; varying float vA; void main() { vec3 p = position; p.z = origin - 0.6 - mod(p.z + origin + time * 0.05, 12.0); p.x += sin(time * 0.2 + p.y * 3.0) * 0.3; p.y += sin(time * 0.3 + position.x * 2.0) * 0.2; vec4 m = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; vA = smoothstep(0.5, 2.0, -m.z) * smoothstep(12.0, 7.0, -m.z) * (0.2 + 0.25 * sin(time + position.x * 9.0)); gl_PointSize = clamp(16.0 / -m.z, 1.2, 6.0); }", fragmentShader: "varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.0, 0.9, 0.76) * smoothstep(1.0, 0.1, d) * max(vA, 0.0), 1.0); }" }) };
  }, [count]);
  useFrame(({ clock }) => { made.m.uniforms.time.value = clock.elapsedTime; made.m.uniforms.origin.value = camera.position.z; });
  return <points geometry={made.g} material={made.m} frustumCulled={false} renderOrder={5} />;
}

export type Label = [name: string, price: string] | null;
interface Doors { /** The shop's newest posters, once they are known. */ posters: () => Advert[]; stopLabel: (i: number) => Label; posterLabel: (i: number) => Label; onOpenStop: (i: number) => void; onOpenPoster: (i: number) => void }

function House3D({ film, tall, mobile, lens, ads, onSlow, onReady, onAdvert, ...doors }: Omit<Doors, "posters"> & { onSlow: (dpr: number) => void; film: Film; tall: boolean; mobile: boolean; lens: MutableRefObject<Lens>; ads: Advert[]; onReady: () => void; onAdvert: (ad: Advert) => void }) {
  const kept = use(lookOf(tall)), [open, setOpen] = useState(false), [many, setMany] = useState(0);
  const stage = useMemo<Stage>(() => ({ house: buildHouse(tall), air: makeAir(), kept, film, reel: makeReel(), now: { on: 1, open: 0, film: new THREE.Color("#fff"), advert: 0, change: 0 } }), [tall, kept, film]), root = useMemo(() => assemble(stage.house, kept, stage.air), [stage, kept]);
  useEffect(() => () => root.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); }), [root]);
  const { posters, pieces } = stage.house, total = pieces.length;
  // Whatever hangs inside comes one at a time, so the start stays light.
  useEffect(() => { if (open && many < total) { const next = setTimeout(() => setMany(many + 1), 160); return () => clearTimeout(next); } }, [open, many, total]);
  return (
    <>
      <Flip film={film} reel={stage.reel} /><Walk film={film} lens={lens} stage={stage} open={open} /><Works stage={stage} scale={mobile ? 0.62 : 0.6} />
      <primitive object={root} /><Front stage={stage} /><Signs stage={stage} ads={ads} onAdvert={onAdvert} /><Dust count={mobile ? 60 : 130} />
      <Suspense fallback={null}>{posters.map((place, i) => <Framed key={i} place={place} index={i} onOpen={() => doors.onOpenPoster(i)} />)}<Ready onReady={() => { setOpen(true); onReady(); }} /></Suspense>
      {/* By turns a garment and one of the posters that do not hang outside. */}
      {pieces.slice(0, many).map((piece, n) => { const i = n >> 1, worn = n % 2 === 0; return <Suspense key={n} fallback={null}><Piece index={n} stage={stage} text={() => (worn ? doors.stopLabel(i) : doors.posterLabel(4 + i))}>{worn ? <Hung w={piece.w} h={piece.h} index={i} stage={stage} onOpen={() => doors.onOpenStop(i)} /> : [0, Math.PI].map((turn) => (turn && !MOVES[n].spin ? null : <group key={turn} rotation-y={turn} position-z={turn ? -0.08 : 0}><Art w={piece.w} h={piece.h} index={4 + i} onOpen={() => doors.onOpenPoster(4 + i)} /></group>))}</Piece></Suspense>; })}
      {/* Loading is no reason to draw less sharply. */}
      {many === total && <Pace onSlow={onSlow} />}
      {open && <Suspense fallback={null}><Hall stage={stage} /></Suspense>}
    </>
  );
}

export default function OpeningScene({ film, playing, onReady, posters, ...doors }: FilmSceneProps & Doors) {
  const [tall] = useState(() => isPhone(window.innerWidth, window.innerHeight)), mobile = useMemo(() => window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches, []);
  const { settings } = useSettings(), key = JSON.stringify(settings.cinema_ads ?? null), own = useMemo(() => onNow(settings.cinema_ads), [key]);
  const [shop, setShop] = useState(posters), ads = own.length ? own : shop.length ? shop : DARK_SIGNS;
  useEffect(() => { if (shop.length) return; const ask = setInterval(() => { const list = posters(); if (list.length) setShop(list); }, 200); return () => clearInterval(ask); }, [shop, posters]);
  const [dpr, setDpr] = useState<number | [number, number]>(mobile ? [1, 1.75] : [1, 1.5]), lens = useRef(makeLens({ corner: new THREE.Color("#0a1420") }));
  return (
    <Canvas flat dpr={dpr} frameloop={playing ? "always" : "never"} camera={{ fov: tall ? FOV.tall : FOV.wide, near: 0.08, far: 90, position: [0, 1.4, 14] }} gl={{ antialias: false, powerPreference: "high-performance" }} style={{ touchAction: "pan-y" }} aria-hidden>
      <color attach="background" args={["#0a1626"]} /><Cinema lens={lens} samples={mobile ? 2 : 4} />
      <Suspense fallback={null}><House3D key={String(tall)} film={film} tall={tall} mobile={mobile} lens={lens} ads={ads} onSlow={setDpr} onReady={onReady} onAdvert={(ad) => { const to = linkOf(ad); if (to.startsWith("#")) location.hash = to.slice(1); else window.open(to, "_blank", "noopener"); }} {...doors} /></Suspense>
    </Canvas>
  );
}
