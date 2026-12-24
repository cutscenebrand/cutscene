import * as THREE from "three";
import { Spring, clamp, free, sketch, texture } from "./common";
import { PAGE_H, PAGE_W, RING, buildNotebook, coverArt } from "./notebook";
import { buildVinyl, type Vinyl } from "./sticker";
import { stickerArt } from "./stickerArt";
import { BLUE, DARK, MIST, SKY, WHITE, type Kit, type LiveObject } from "./types";

const LEAVES = 6, LIFT = 0.42;

/** Buttons beside the scene talk to it through this. */
export interface DeskControl {
  setCover(image: HTMLImageElement): void;
  /** Opens the cover, then turns pages. Closes after the last one. */
  next(): void;
  close(): void;
  onTurn?: (at: number) => void;
}

;

interface Piece {
  vinyl: Vinyl;
  /** Holds the sticker. Lives on the mat, or on the notebook's cover once it is stuck there. */
  hold: THREE.Group;
  home: THREE.Vector3;
  z: Spring;
  peel: Spring;
  delay: number;
  grip: THREE.Vector2;
  held: boolean;
  on: "mat" | "book";
  /** Which leaf it is stuck on: 0 is the cover. */
  leaf: number;
  goal: THREE.Vector3;
}

const pencil = () => {
  const group = new THREE.Group(), add = (r1: number, r2: number, h: number, y: number, color: string, sides: number, rough = 0.5) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, sides), new THREE.MeshStandardMaterial({ color, roughness: rough, flatShading: sides < 10 }));
    mesh.position.y = y; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
  };
  add(0.04, 0.04, 1.35, 0, DARK, 6, 0.35); add(0.04, 0.011, 0.16, -0.755, "#e9d9bd", 14, 0.8); add(0.012, 0.001, 0.05, -0.855, DARK, 10);
  add(0.042, 0.042, 0.09, 0.72, "#dfe6ea", 16, 0.2); add(0.036, 0.04, 0.09, 0.81, SKY, 16, 0.8);
  return group;
};

/** A roll of tape printed like a strip of film. */
const filmTape = () => {
  const strip = texture(sketch(1024, 96, (g) => { g.fillStyle = DARK; g.fillRect(0, 0, 1024, 96); g.fillStyle = MIST; for (let x = 0; x < 1024; x += 32) { g.beginPath(); g.roundRect(x + 7, 8, 18, 15, 4); g.roundRect(x + 7, 73, 18, 15, 4); g.fill(); } g.fillStyle = "#33464f"; for (let x = 0; x < 1024; x += 128) g.fillRect(x + 6, 32, 116, 32); }), 8);
  strip.wrapS = THREE.RepeatWrapping; strip.repeat.x = 1.5;
  const group = new THREE.Group(), outside = new THREE.MeshStandardMaterial({ map: strip, roughness: 0.4 }), side = new THREE.MeshStandardMaterial({ color: "#26343b", roughness: 0.6 }), core = new THREE.MeshStandardMaterial({ color: SKY, roughness: 0.8, side: THREE.DoubleSide });
  const ringOf = (r0: number, r1: number, m: THREE.Material, z: number) => { const mesh = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), m); mesh.position.z = z; group.add(mesh); };
  const wall = (r: number, h: number, m: THREE.Material) => { const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), m); mesh.rotation.x = Math.PI / 2; mesh.position.z = h / 2; mesh.castShadow = true; mesh.receiveShadow = true; group.add(mesh); };
  wall(0.36, 0.17, outside); ringOf(0.27, 0.36, side, 0.17); wall(0.27, 0.18, core); ringOf(0.245, 0.27, core, 0.18); wall(0.245, 0.18, core);
  return { group, strip };
};

/** The cutting table: a notebook you can open and page through, and stickers to peel and stick on it. */
export function makeDesk(kit: Kit, cover: HTMLImageElement, prints: HTMLImageElement[], control: DeskControl): LiveObject {
  const scene = new THREE.Scene(), root = scene;
  scene.environmentIntensity = 0.1;
  const key = new THREE.DirectionalLight(WHITE, 2.5), aimAt = new THREE.Vector3();
  key.position.set(-2.6, 2.8, 5.2); key.castShadow = true;
  key.shadow.mapSize.setScalar(kit.mobile ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -4.2, right: 4.2, top: 3.4, bottom: -3.4, near: 1, far: 12 });
  key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.012; key.shadow.intensity = 0.62;
  scene.add(new THREE.HemisphereLight(WHITE, SKY, 1.6), key, key.target);

  // The mat itself is the section's own background, with its round corners. Only the shadows are drawn here.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.ShadowMaterial({ color: "#0b2a5e", opacity: 0.55, transparent: true }));
  shade.receiveShadow = true; shade.position.z = 0.001;
  scene.add(shade);

  const book = buildNotebook(kit, LEAVES, true), stand = new THREE.Group();
  book.setCover(coverArt(cover));
  book.root.position.set(0, PAGE_H / 2, book.thick / 2);
  stand.add(book.root);
  scene.add(stand);

  const tool = pencil(), tape = filmTape();
  tool.position.z = 0.045; scene.add(tool, tape.group);

  const pieces: Piece[] = prints.map((image, i) => {
    const vinyl = buildVinyl(stickerArt(image), kit, i % 3 === 1 ? 0.86 : 0.78, true), hold = new THREE.Group();
    vinyl.mesh.receiveShadow = true;
    hold.add(vinyl.mesh); scene.add(hold);
    vinyl.uniforms.from.value.set(i % 2 ? 0.7 : -0.7, 0.72).normalize();
    return { vinyl, hold, home: new THREE.Vector3(), z: new Spring(3.2, 60, 11), peel: new Spring(0.35, 60, 12), delay: 0.5 + i * 0.11, grip: new THREE.Vector2(), held: false, on: "mat", leaf: 0, goal: new THREE.Vector3() };
  });

  // Two arrangements: wide screens leave the right side to the words, phones stack everything.
  let layout = "";
  const beside = (aspect: number) => aspect > 1.15;
  const arrange = (aspect: number) => {
    const next = beside(aspect) ? "wide" : "tall";
    if (next === layout) return;
    layout = next;
    const wide = next === "wide";
    stand.position.set(wide ? -0.72 : 0, wide ? -0.12 : -0.3, 0);
    stand.rotation.z = wide ? 0.09 : 0.05;
    const spots = wide ? [[-2.05, 0.86, 0.14], [-2.5, -0.04, -0.1], [0.68, 0.86, -0.12], [0.92, 0.04, 0.1], [-2.2, -0.86, 0.12], [0.76, -0.76, -0.1]]
      : [[-0.92, 1.36, 0.14], [0.02, 1.5, -0.08], [0.94, 1.34, 0.12], [-0.94, -1.72, -0.12], [0.04, -1.8, 0.08], [0.98, -1.68, -0.12]];
    pieces.forEach((p, i) => {
      const [x, y, r] = spots[i % spots.length];
      p.home.set(x, y, r);
      if (p.on === "mat" && !p.held) { p.hold.position.x = x; p.hold.position.y = y; p.hold.rotation.z = r; }
    });
    tool.position.set(wide ? -1.62 : 1.02, wide ? -0.02 : 0.1, 0.045); tool.rotation.z = wide ? -0.1 : 0.2;
    tape.group.position.set(wide ? -3.05 : -1.12, wide ? 1.05 : 0.62, 0); tape.group.visible = wide;
  };

  const turned = new Spring(0, 9, 5.6), drop = new Spring(2.6, 70, 9.5), lean = { x: new Spring(0, 40, 11), y: new Spring(0, 40, 11) };
  let wish = 0;
  const go = (to: number) => { wish = to; control.onTurn?.(to); };
  control.setCover = (image) => { book.setCover(coverArt(image)); go(0); drop.speed = 5.5; };
  control.next = () => go(wish >= LEAVES ? 0 : wish + 1);
  control.close = () => go(0);

  // A page curls as it turns, so its stickers are drawn on the paper while it is not lying open.
  const drawn = new Set<number>();
  const settle = (at: number) => {
    for (let leaf = 1; leaf <= LEAVES; leaf++) {
      const own = pieces.filter((p) => p.on === "book" && p.leaf === leaf && !p.held), away = own.length > 0 && Math.abs(at - leaf) > 0.004;
      if (away === drawn.has(leaf)) continue;
      if (away) drawn.add(leaf); else drawn.delete(leaf);
      book.draw(leaf, away ? (g) => own.forEach(({ hold, vinyl }) => {
        const k = 512 / PAGE_W;
        g.save(); g.translate((hold.position.x + PAGE_W / 2) * k, (PAGE_H / 2 - RING - hold.position.y) * k); g.rotate(-hold.rotation.z);
        g.drawImage(vinyl.art, -vinyl.width / 2 * k, -vinyl.height / 2 * k, vinyl.width * k, vinyl.height * k); g.restore();
      }) : null);
    }
  };

  let held: Piece | null = null, pressed: "book" | null = null, order = 0;
  const flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), hit = new THREE.Vector3(), local = new THREE.Vector3(), last = new THREE.Vector3();
  const bookAt = (point: THREE.Vector3) => { local.copy(point); stand.worldToLocal(local); return Math.abs(local.x) < PAGE_W / 2 && Math.abs(local.y) < PAGE_H / 2 + 0.05; };
  /** Where a sticker lies when it is on that leaf. */
  const top = (leaf: number) => (leaf ? book.thick - 0.016 - (leaf - 1) * 0.0045 : book.thick + 0.013);
  const lyingOpen = () => Math.abs(turned.value - wish) < 0.06;

  return {
    root, scene, width: 1, height: 1,
    aim(camera, aspect) {
      arrange(aspect);
      const wide = beside(aspect);
      // Wide: the table is seen from the chair. Tall: from closer above.
      const open = clamp(turned.value, 0, 1), need = (wide ? Math.max(3.6, 6.4 / aspect) : Math.max(4.95, 2.9 / aspect)) * (1 + open * (wide ? 0.36 : 0.3));
      camera.fov = 30; camera.aspect = aspect; camera.near = 0.5; camera.far = 40;
      const far = need / (2 * Math.tan(THREE.MathUtils.degToRad(15))), tip = wide ? 0.52 : 0.36, cx = wide ? 0.35 : 0, cy = (wide ? 0.06 : 0.02) + open * (wide ? 0.6 : 0.62);
      aimAt.set(cx, cy, 0);
      camera.position.set(cx + Math.sin(lean.x.value) * far, cy - Math.sin(tip + lean.y.value) * far, Math.cos(tip + lean.y.value) * far);
      camera.up.set(0, 1, 0);
      camera.lookAt(aimAt);
      camera.updateProjectionMatrix();
    },
    press(ray) {
      held = null; pressed = null;
      const open = turned.value > 0.4;
      const found = ray.intersectObjects(pieces.filter((p) => p.hold.visible && (p.on === "mat" || (p.leaf === wish && lyingOpen()))).map((p) => p.vinyl.mesh), false)[0];
      const piece = found && pieces.find((p) => p.vinyl.mesh === found.object);
      if (piece) {
        held = piece; piece.held = true;
        // Peel from the side that was touched.
        const at = piece.vinyl.mesh.worldToLocal(found.point.clone());
        const side = new THREE.Vector2(at.x, at.y);
        if (side.length() < 0.08) side.set(0.6, -0.6);
        piece.vinyl.uniforms.from.value.copy(side.normalize());
        if (piece.on === "book") { scene.attach(piece.hold); piece.on = "mat"; }
        ray.ray.intersectPlane(flat, hit);
        piece.grip.set(piece.hold.position.x - hit.x, piece.hold.position.y - hit.y);
        piece.goal.set(piece.hold.position.x, piece.hold.position.y, 0); last.copy(piece.goal);
        order++; piece.vinyl.mesh.renderOrder = order;
        return "grab";
      }
      if (ray.ray.intersectPlane(flat, hit) && (bookAt(hit) || (open && (hit.y -= PAGE_H, bookAt(hit))))) { pressed = "book"; return "tap"; }
      return false;
    },
    drag(ray) {
      if (!held || !ray.ray.intersectPlane(flat, hit)) return;
      held.goal.set(clamp(hit.x + held.grip.x, -3.8, 2.6), clamp(hit.y + held.grip.y + 0.1, -2.2, 2.2), 0);
    },
    release(tapped) {
      if (pressed === "book" && tapped) control.next();
      pressed = null;
      if (!held) return;
      const piece = held;
      piece.held = false; held = null;
      if (lyingOpen() && bookAt(piece.hold.position)) {
        // Stuck on the cover or on the open page: it now belongs to that leaf and turns with it.
        piece.on = "book"; piece.leaf = wish;
        stand.attach(piece.hold);
        piece.hold.rotation.set(0, 0, piece.hold.rotation.z);
      }
    },
    move(pose) {
      const { dt, age } = pose;
      let moving = false;
      const lx = pose.hover * pose.px * 0.05, ly = pose.hover * pose.py * 0.035;
      lean.x.step(lx, dt); lean.y.step(ly, dt);
      moving ||= lean.x.moving(lx, 0.0006) || lean.y.moving(ly, 0.0006);

      // The notebook lands on the table, then the stickers are slapped down around it.
      stand.position.z = Math.max(0, drop.step(0, dt));
      if (stand.position.z === 0 && drop.speed < 0) drop.speed *= -0.22;
      const at = clamp(turned.step(wish, dt), 0, LEAVES);
      book.turn(at); settle(at);
      moving ||= drop.moving(0, 0.004) || turned.moving(wish);

      const over = at > 0.02;
      pieces.forEach((p, i) => {
        if (p.held) {
          const before = p.hold.position.clone();
          p.hold.position.x += (p.goal.x - p.hold.position.x) * Math.min(1, dt * 22);
          p.hold.position.y += (p.goal.y - p.hold.position.y) * Math.min(1, dt * 22);
          const vx = (p.hold.position.x - before.x) / dt, vy = (p.hold.position.y - before.y) / dt;
          // The free vinyl trails behind the hand.
          const b = p.vinyl.uniforms.bend.value;
          b.x += (clamp(vx * 0.16, -0.8, 0.8) - b.x) * 0.2; b.y += (clamp(vy * 0.16, -0.8, 0.8) - b.y) * 0.2;
          p.hold.rotation.z += (clamp(-vx * 0.05, -0.25, 0.25) + p.home.z * 0.5 - p.hold.rotation.z) * 0.12;
          const pulled = p.hold.position.distanceTo(last);
          p.peel.step(clamp(0.22 + pulled * 0.5, 0, 0.3) , dt);
          p.hold.position.z = p.z.step(LIFT, dt);
          moving = true;
        } else {
          const stuck = p.on === "book", base = (stuck ? top(p.leaf) : 0.004) + i * (stuck && p.leaf ? 0.0006 : 0.0012);
          const b = p.vinyl.uniforms.bend.value; b.multiplyScalar(0.8);
          const landed = age > p.delay || stuck;
          const goal = landed ? base : 3.2;
          p.hold.position.z = Math.max(base, p.z.step(goal, dt));
          if (p.hold.position.z === base && p.z.speed < 0) p.z.speed *= -0.12;
          // Corners stay a little loose, so they invite a hand.
          const loose = !landed ? 0.35 : stuck ? 0.03 : 0.09 + (i % 3) * 0.02;
          p.peel.step(loose, dt);
          moving ||= p.z.moving(goal, 0.004) || p.peel.moving(loose) || !landed || b.lengthSq() > 0.001;
        }
        p.vinyl.uniforms.peel.value = clamp(p.peel.value, 0, 1);
        p.hold.visible = p.hold.position.z < 3.1 && !(p.on === "book" && p.leaf > 0 && drawn.has(p.leaf));
        // On the cover it turns over the wire together with the card.
        if (p.on === "book" && !p.leaf && !p.held) {
          const t = clamp(at, 0, 1), turn = Math.PI * t * t * (3 - 2 * t);
          p.vinyl.mesh.parent !== p.hold && p.hold.add(p.vinyl.mesh);
          if (over) {
            const hinge = PAGE_H / 2, y = p.hold.position.y - hinge, z = p.hold.position.z - book.thick / 2;
            p.vinyl.mesh.rotation.x = 0;
            const q = p.hold.rotation.z, c = Math.cos(turn), s = Math.sin(turn);
            const ny = y * c + z * s - y, nz = -y * s + z * c - z;
            p.hold.matrixAutoUpdate = false;
            p.hold.matrix.makeRotationX(-turn).multiply(new THREE.Matrix4().makeRotationZ(q)).setPosition(p.hold.position.x, p.hold.position.y + ny, p.hold.position.z + nz);
            p.hold.matrixWorldNeedsUpdate = true;
          } else p.hold.matrixAutoUpdate = true;
        } else p.hold.matrixAutoUpdate = true;
      });
      return moving;
    },
    dispose() { control.onTurn = undefined; book.dispose(); pieces.forEach((p) => p.vinyl.dispose()); free(scene, [tape.strip, key.shadow.map ?? { dispose() {} }]); },
  };
}
