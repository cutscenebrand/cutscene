import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Cinema, makeLens, type Lens } from "../film/Cinema";
import type { FilmSceneProps, FilmState } from "../film/FilmStage";
import { stroll } from "../film/pace";
import { Pace, Ready, useHover } from "../film/parts";
import { free, texture } from "../live/common";
import { DROP, hanger, readGarment, wear } from "../live/garment";
import { makeNotebook } from "../live/notebook";
import { loadPicture, pictureSrc } from "../live/pictures";
import { makePoster } from "../live/poster";
import { makeStickers } from "../live/sticker";
import type { Kit } from "../live/types";
import { Site, smooth, type Moment, type V3 } from "./site";
import type { Shot, WorldSet } from "./types";

type Film = MutableRefObject<FilmState>;
export type PieceKind = "garment" | "poster" | "notebook" | "sticker";
export interface WorldPiece { picture: string; kind: PieceKind }

/** On a product's own page: it alone hangs in the place, and a drag turns it around. */
export interface Solo {
  /** How far the product sits from the middle, as a part of the width. */
  shift: number;
  spin: MutableRefObject<{ angle: number; speed: number; held: boolean; /** Height of the piece from its hook, once it hangs there. */ tall?: number }>;
  /** Real size of a poster compared with the usual one. */
  size?: number;
  /** Called with true once the solid piece hangs there, with false when its picture never came. */
  onPiece?: (there: boolean) => void;
}

const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** A tall window, like a phone's. The place is told first, so everything in it is measured for the same window. */
function useNarrow(set: WorldSet) { const narrow = useThree((s) => s.size.width / s.size.height < 0.85); set.fit?.(narrow); return narrow; }

/** Builds the place once and runs everything in it that moves. */
function Place({ set, n, film, mobile, solo }: { set: WorldSet; n: number; film: Film; mobile: boolean; solo?: Solo }) {
  const narrow = useNarrow(set), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, scene = useThree((s) => s.scene), gl = useThree((s) => s.gl);
  const site = useMemo(() => { const s = new Site(n, mobile, narrow); set.build(s); return s.finish(); }, [set, n, mobile, narrow]);
  useEffect(() => () => site.dispose(), [site]);

  // What shiny things reflect: the colours of this place and one bright window.
  useEffect(() => {
    const [above, below] = set.light.fill, room = new THREE.Scene(), wall = (color: THREE.ColorRepresentation, power: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    const box = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), [above, above, above, below, above, above].map((c) => wall(c, 0.6)));
    (box.material as THREE.Material[]).forEach((m) => { m.side = THREE.BackSide; });
    const lamp = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), wall(set.light.key[0], 5)); lamp.position.set(-3, 3.5, 3.5); lamp.lookAt(0, 0, 0);
    room.add(box, lamp);
    // In open air the ring of the horizon is what a windscreen shows.
    if (set.sun) { const line = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 1.5, 24, 1, true), wall(set.air.color, 1.5)); line.position.y = 0.55; room.add(line); }
    const maker = new THREE.PMREMGenerator(gl), made = maker.fromScene(room, 0.04);
    maker.dispose(); free(room);
    scene.environment = made.texture; scene.environmentIntensity = 0.35;
    return () => { scene.environment = null; made.dispose(); };
  }, [set, gl, scene]);

  const start = useRef(0);
  useFrame(({ clock }, delta) => {
    const f = film.current, dt = Math.min(delta, 0.05);
    if (f.open) start.current += dt;
    const m: Moment = { t: clock.elapsedTime, dt, u: solo ? 1 : f.now, age: solo ? 99 : start.current, px: f.pointer.x, py: f.pointer.y, camera };
    for (const run of site.ticks) run(m);
  }, -1);
  return <primitive object={site.root} />;
}

function CameraRig({ set, n, after, film, lens, solo }: { set: WorldSet; n: number; after: number; film: Film; lens: MutableRefObject<Lens>; solo?: Solo }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera, size = useThree((s) => s.size), narrow = useNarrow(set);
  const lean = useRef({ x: 0, y: 0, age: 0, last: 0, speed: 0, tall: 0, eye: null as V3 | null, aim: null as V3 | null }), aim = useMemo(() => new THREE.Vector3(), []), base = useMemo(() => makeLens({ contact: 0.85, ...set.lens }), [set]);
  const shots = useMemo(() => Array.from({ length: n + 2 + after }, (_, i) => {
    const shot = set.shot(i, n, narrow);
    // Alone on its page, the product is in the middle of the picture and a step nearer: nothing is written over it.
    if (solo && i === 1) { const spot = set.spot(1, n, narrow), s = spot.size ?? 1, aim: V3 = [spot.at[0], spot.at[1] - (spot.flip ? -1.6 : 1.62) * s, spot.at[2]]; return { ...shot, aim, eye: mix(shot.eye, aim, narrow ? 0.24 : 0.04), via: undefined }; }
    // Seen a little from the side, but half as much as the picture was composed for: the side changes with every piece.
    const eye: V3 = solo || i < 1 || i > n ? shot.eye : [(shot.eye[0] + shot.aim[0]) / 2, shot.eye[1], shot.eye[2]];
    return { ...shot, eye, via: set.via?.(i, n, narrow) };
  }).map((shot, i, all) => {
    // Pieces hang left and right in turn. The walk passes close by them, almost straight and level: wide bends around each one would rock the picture.
    if (solo || i < 1 || i > n) return shot;
    const next = all[i + 1];
    if (shot.via && next) { const middle = mix(shot.eye, next.eye, 0.5); return { ...shot, via: [THREE.MathUtils.lerp(middle[0], shot.via[0], 0.3), middle[1], shot.via[2]] as V3 }; }
    if (i < 2 || i > n - 1 || all[i - 1].via) return shot;
    const middle = (part: "eye" | "aim") => mix(all[i - 1][part], next[part], 0.5);
    return { ...shot, eye: mix(shot.eye, middle("eye"), 0.4), aim: mix(shot.aim, middle("aim"), narrow ? 0.12 : 0.25) };
  }), [set, n, after, narrow, Boolean(solo)]), last = n + 1 + after;

  // On a product page the panel covers one side, so the picture's middle moves to the other.
  useEffect(() => {
    if (solo?.shift) camera.setViewOffset(size.width, size.height, solo.shift * size.width, 0, size.width, size.height); else camera.clearViewOffset();
  }, [camera, size, solo?.shift]);

  useFrame(({ clock }, delta) => {
    const f = film.current, dt = Math.min(delta, 0.05), l = lean.current;
    f.now = solo ? 1 : THREE.MathUtils.damp(f.now, f.target, f.auto ? 6 : 4.5, dt);
    l.x = THREE.MathUtils.damp(l.x, f.pointer.x, 3, dt); l.y = THREE.MathUtils.damp(l.y, f.pointer.y, 3, dt);
    if (f.open) l.age += dt;

    const u = Math.min(f.now, last - 0.001), e = stroll(u), i = Math.min(Math.floor(e), last - 1), k = e - i, a = shots[i], b = shots[i + 1];
    let eye = a.via ? mix(mix(a.eye, a.via, k), mix(a.via, b.eye, k), k) : mix(a.eye, b.eye, k);
    const at = mix(a.aim, b.aim, k), roll = THREE.MathUtils.lerp(a.roll ?? 0, b.roll ?? 0, k);
    // Past the last shot the camera keeps walking on.
    const on = Math.max(0, f.now - last);
    if (on) eye = mix(eye, at, on * 0.8);
    // Comes in from further back at the start. On a phone it stands far back already, and one more step would be behind the wall.
    const late = (1 - Math.min(1, l.age / (solo ? 1.6 : 2))) ** 3 * (solo ? 1 : 1 - smooth(0, 0.4, f.now));
    if (late) eye = mix(eye, at, -late * (solo ? 0.3 : narrow ? set.pull ?? 0.12 : 0.45));
    // A long hoodie and a small poster are both held in the middle, and long things from a step further.
    if (solo) {
      const spot = set.spot(1, n, narrow), usual = 1.62 * (spot.size ?? 1), tall = solo.spin.current.tall ?? usual * 2;
      l.tall = l.tall ? THREE.MathUtils.damp(l.tall, tall, 5, dt) : tall;
      const dy = (usual - l.tall / 2) * (spot.flip ? -1 : 1), far = Math.max(0, l.tall - 3.5) * (narrow ? 0.14 : 0.09);
      at[1] += dy; eye = mix([eye[0], eye[1] + dy, eye[2]], at, -far);
    }

    // A body has weight: it takes corners round.
    if (!solo) { l.eye = l.eye ? eye.map((v, q) => THREE.MathUtils.damp(l.eye![q], v, 5, dt)) as V3 : eye; eye = [...l.eye]; l.aim = l.aim ? at.map((v, q) => THREE.MathUtils.damp(l.aim![q], v, 5, dt)) as V3 : at; }

    const hand = (set.hand ?? 1) * 0.4, t = clock.elapsedTime, d = Math.hypot(eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]) * 0.035;
    camera.position.set(eye[0] + l.x * d + (Math.sin(t * 0.7) + Math.sin(t * 1.9) * 0.4) * 0.025 * hand, eye[1] - l.y * d * 0.6 + (Math.sin(t * 0.9 + 2) + Math.sin(t * 2.3) * 0.4) * 0.022 * hand + late * 0.6, eye[2]);
    aim.set(...(solo ? at : l.aim!));
    camera.lookAt(aim);
    camera.rotateZ(roll + Math.sin(t * 0.6) * 0.003 * hand);

    const lensNow = lens.current;
    Object.assign(lensNow, base);
    lensNow.focus = aim.distanceTo(camera.position); lensNow.sharp = base.sharp * (i === 0 ? 1.6 : e > n + 1.5 ? 2.2 : 1); lensNow.blur = narrow ? 0 : base.blur;
  }, -2);
  return null;
}

/** The lamp on whatever product is in front. Its shadows are the only ones drawn. */
function Key({ set, n, film, mobile, solo }: { set: WorldSet; n: number; film: Film; mobile: boolean; solo?: Solo }) {
  const light = useRef<THREE.SpotLight>(null), narrow = useNarrow(set), shadows = useThree((s) => s.gl.shadowMap), turn = useRef(0);
  const spots = useMemo(() => Array.from({ length: n + 2 }, (_, i): V3 => { if (!i) return set.shot(0, n, narrow).aim; const { at } = set.spot(Math.min(i, n), n, narrow); return [at[0], at[1] - 1.8, at[2]]; }), [set, n, narrow]);
  const [color, power, from] = set.light.key;
  useFrame(() => {
    const l = light.current;
    if (!l) return;
    shadows.autoUpdate = false; shadows.needsUpdate = turn.current++ % 2 === 0;
    const e = stroll(solo ? 1 : Math.min(film.current.now, n + 0.99)), i = Math.floor(e), p = mix(spots[i], spots[Math.min(i + 1, n + 1)], e - i);
    l.position.set(p[0] + from[0], p[1] + from[1], p[2] + from[2]);
    l.target.position.set(...p); l.target.updateMatrixWorld();
  });
  return <>
    <hemisphereLight args={set.light.fill} />
    <spotLight ref={light} color={color} intensity={solo ? Math.max(power * 1.5, 7) : power} decay={0} angle={0.62} penumbra={0.7} castShadow shadow-mapSize={mobile ? [768, 768] : [1536, 1536]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-near={2} shadow-camera-far={40} />
  </>;
}

/** The sun of an open place, low behind the walk, and soft light from the front. Its shadows follow the camera in whole steps, so their edges stay still. */
function Sun({ set, n, film, mobile }: { set: WorldSet; n: number; film: Film; mobile: boolean }) {
  const light = useRef<THREE.DirectionalLight>(null), above = useRef<THREE.HemisphereLight>(null), beside = useRef<THREE.DirectionalLight>(null), camera = useThree((s) => s.camera), shadows = useThree((s) => s.gl.shadowMap), turn = useRef(0), [color, power, from] = set.sun!;
  const way = useMemo(() => new THREE.Vector3(...from).normalize(), [from]);
  useFrame(() => {
    const l = light.current; if (!l) return;
    shadows.autoUpdate = false; shadows.needsUpdate = turn.current++ % 2 === 0;
    // Eyes get used to the dark indoors.
    const inside = smooth(n + 2.25, n + 2.85, film.current.now);
    if (above.current) above.current.intensity = set.light.fill[2] * (1 - inside * 0.62); if (beside.current) beside.current.intensity = 2.3 * (1 - inside * 0.9);
    const z = Math.round((camera.position.z - 12) * 2) / 2;
    l.position.copy(way).multiplyScalar(48); l.position.z += z; l.target.position.set(0, 0, z); l.target.updateMatrixWorld();
  });
  return <>
    <hemisphereLight ref={above} args={set.light.fill} />
    <directionalLight ref={beside} position={[-11, 6, 5.5]} intensity={2.3} />
    <directionalLight ref={light} color={color} intensity={power} castShadow shadow-mapSize={mobile ? [1024, 1024] : [2048, 2048]} shadow-radius={mobile ? 2 : 3} shadow-bias={-0.0008} shadow-normalBias={0.11}
      shadow-camera-left={-19} shadow-camera-right={19} shadow-camera-top={16} shadow-camera-bottom={-14} shadow-camera-near={2} shadow-camera-far={100} />
  </>;
}

/** One product hanging in the place: solid cloth, a framed poster, a notebook or a sticker. */
function Piece({ set, n, index, piece, film, mobile, solo, onOpen, onShown }: { set: WorldSet; n: number; index: number; piece: WorldPiece; film: Film; mobile: boolean; solo?: Solo; onOpen: () => void; onShown: (there: boolean) => void }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera), narrow = useNarrow(set), hover = useHover();
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const group = useRef<THREE.Group>(null), swing = useRef<THREE.Group>(null), turn = useRef<THREE.Group>(null);
  const spot = useMemo(() => set.spot(index, n, narrow), [set, index, n, narrow]);

  useEffect(() => {
    let gone = false;
    const solid = piece.kind === "poster" || piece.kind === "notebook";
    loadPicture(pictureSrc(piece.picture, solo ? 1800 : solid ? 1300 : 1000, solid)).then((got) => { if (!gone) setImage(got); }).catch(() => !gone && onShown(false));
    return () => { gone = true; };
  }, [piece.picture, piece.kind]);

  const made = useMemo(() => {
    if (!image) return null;
    const kit: Kit = { environment: scene.environment!, anisotropy: Math.min(8, gl.capabilities.getMaxAnisotropy()), mobile };
    const garment = piece.kind === "garment" ? readGarment(image) : null;
    if (garment) {
      const worn = wear(image, garment, kit.anisotropy), root = new THREE.Group();
      worn.root.position.y = -DROP; root.add(worn.root, hanger(garment, ...(set.hanger ?? [])));
      return { root, photo: true, tall: worn.height + DROP, wide: worn.width, move: null, dispose: () => { free(root); worn.dispose(); } };
    }
    const object = piece.kind === "sticker" ? makeStickers([image], kit, 0.5) : piece.kind === "notebook" ? makeNotebook(image, kit, 0.4) : makePoster(image, kit, 0.4);
    // The place has real shadows, so the painted one on the wall goes.
    (piece.kind === "sticker" ? object.root.children[0].children : object.root.children)[0].visible = false;
    if (piece.kind === "sticker") object.root.position.y = -1.9;
    object.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !((o as THREE.Mesh).material as THREE.Material).transparent) o.castShadow = true; });
    return { root: object.root, photo: false, tall: object.height, wide: object.width - 0.4, move: object.move, dispose: object.dispose };
  }, [image, piece.kind, set, gl, scene, mobile]);
  useEffect(() => { if (made) onShown(true); return () => made?.dispose(); }, [made]);

  const held = useMemo(() => { if (!set.holder || piece.kind !== "garment") return null; const s = new Site(n, mobile, narrow); set.holder(s, index); return s.finish(); }, [set, index, n, mobile, narrow, piece.kind]);
  useEffect(() => () => held?.dispose(), [held]);

  const m = useRef({ angle: 0, speed: 0, last: 0, hand: 0, side: 0 }), right = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, delta) => {
    if (!group.current || !swing.current || !turn.current) return;
    const f = film.current, dt = Math.min(delta, 0.033), at = stroll(Math.min(f.now, n + 0.99)), away = index - at, s = m.current, wind = set.wind ?? 0.5;
    group.current.visible = solo ? true : away > -1.05 && away < 3.2;
    if (!group.current.visible) return;
    // On a phone a piece the camera walks past would fill the whole screen, so it makes way.
    if (narrow && !solo) {
      const past = smooth(0.3, 0.75, -away);
      group.current.position.set(...spot.at);
      if (past) {
        right.setFromMatrixColumn(camera.matrixWorld, 0);
        if (!s.side) s.side = right.dot(group.current.position) < right.dot(camera.position) ? -1 : 1;
        group.current.position.addScaledVector(right, s.side * past * 3.2);
      } else s.side = 0;
    }
    const pace = THREE.MathUtils.clamp((at - s.last) / Math.max(dt, 0.001), -2.5, 2.5); s.last = at;
    const hand = THREE.MathUtils.clamp((f.pointer.x - s.hand) / Math.max(dt, 0.008), -5, 5) * (Math.abs(away) < 0.4 ? 1 : 0); s.hand = f.pointer.x;
    const t = clock.elapsedTime + index * 7, gust = Math.sin(t * 0.8) * Math.sin(t * 0.37 + 1) * wind;
    s.speed += (-24 * s.angle - 2.4 * s.speed + pace * 1.6 + hand * 2.4 + gust * 2.2) * dt;
    s.angle += s.speed * dt;
    swing.current.rotation.z = s.angle * 0.5; swing.current.rotation.x = -Math.abs(gust) * 0.05;
    made?.move?.({ hover: Math.abs(away) < 0.5 ? 0.25 : 0, px: f.pointer.x, py: f.pointer.y, vx: 0, vy: 0, hand: 0, time: t, dt, age: 9 });
    let spin = 0;
    if (solo) { const o = solo.spin.current; if (!o.held) { o.angle += o.speed * dt; o.speed *= Math.exp(-2.2 * dt); if (Math.abs(o.speed) < 0.25) { const rest = Math.round(o.angle / Math.PI) * Math.PI; o.angle = THREE.MathUtils.damp(o.angle, rest, 1.6, dt); } } spin = o.angle; }
    // A photo has no sides, so it only leans a little.
    turn.current.rotation.y = f.pointer.x * 0.22 + Math.sin(t * 0.6) * 0.05 + (made?.photo ? Math.sin(spin) * 0.6 : spin);
  });

  const grown = useRef(solo?.size ?? 1);
  useFrame((_, delta) => { if (!solo || !swing.current) return; grown.current = THREE.MathUtils.damp(grown.current, solo.size ?? 1, 6, Math.min(delta, 0.05)); swing.current.scale.setScalar(grown.current); solo.spin.current.tall = made ? made.tall * scale * (solo.size ?? 1) : undefined; });
  // On a phone a long hoodie would hang down behind its own name and price.
  const fit = made?.photo && narrow && !solo ? Math.min(1, 3.2 / made.tall) : 1;
  const scale = (spot.size ?? 1) * (piece.kind === "sticker" ? 1.1 : piece.kind === "poster" && narrow && !solo ? 0.86 : 1);
  return (
    <group ref={group} position={spot.at} rotation-y={spot.turn ?? 0} scale={scale}>
      {held && <primitive object={held.root} />}
      <group ref={swing}>
        <group ref={turn} rotation-z={spot.flip ? Math.PI : 0} scale={fit}>{made && <primitive object={made.root} />}</group>
        {made && !solo && (
          <mesh position={[0, (spot.flip ? 1 : -1) * made.tall / 2, 0.6]} onClick={onOpen} {...hover}><planeGeometry args={[made.wide, made.tall]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
        )}
      </group>
    </group>
  );
}

/** Any film's world, drawn from its set and its products. */
export default function WorldScene({ film, playing, onReady, set, after = 0, pieces, onOpen, solo }: FilmSceneProps & { set: WorldSet; /** Stops past the way out. */ after?: number; pieces: WorldPiece[]; onOpen: (index: number) => void; solo?: Solo }) {
  const mobile = useMemo(() => window.innerWidth < 768 || window.matchMedia("(pointer: coarse)").matches, []);
  const [dpr, setDpr] = useState<number | [number, number]>(mobile ? [1, 1.75] : [1, 1.5]);
  const [first, setFirst] = useState(false);
  const lens = useRef(makeLens(set.lens)), n = Math.max(1, pieces.length);
  // The place opens at once; a slow picture hangs itself up when it comes. A product's own page waits for its product.
  useEffect(() => { const late = setTimeout(() => setFirst(true), solo ? 5000 : 400); return () => clearTimeout(late); }, []);
  return (
    <Canvas flat dpr={dpr} shadows="percentage" frameloop={playing ? "always" : "never"} camera={{ fov: 42, near: 0.1, far: 90 }}
      gl={{ antialias: false, powerPreference: "high-performance" }} style={{ touchAction: "pan-y" }} aria-hidden>
      <color attach="background" args={[set.air.color]} />
      <fog attach="fog" args={[set.air.color, set.air.near, set.air.far]} />
      <CameraRig set={set} n={n} after={after} film={film} lens={lens} solo={solo} />
      <Cinema lens={lens} samples={mobile ? 2 : 4} />
      <Place set={set} n={n} film={film} mobile={mobile} solo={solo} />
      {set.sun ? <Sun set={set} n={n} film={film} mobile={mobile} /> : <Key set={set} n={n} film={film} mobile={mobile} solo={solo} />}
      <Pace onSlow={setDpr} />
      {pieces.map((piece, i) => <Piece key={piece.picture + i} set={set} n={n} index={i + 1} piece={piece} film={film} mobile={mobile} solo={solo} onOpen={() => onOpen(i)} onShown={(there) => { if (i) return; setFirst(true); solo?.onPiece?.(there); }} />)}
      {first && <Ready onReady={onReady} />}
    </Canvas>
  );
}
