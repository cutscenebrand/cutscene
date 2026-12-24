import * as THREE from "three";
import { Spring, clamp, free } from "./common";
import { readGarment, wear, type Worn } from "./garment";
import type { Kit, LiveObject } from "./types";

/** One standard for the whole shop: every t-shirt is this wide and every hoodie this tall, however much air its photo has around it. */
const TEE_WIDE = 3.05, HOODIE_TALL = 3.2, ROOM = { w: 3.4, h: 3.55 };

/** A garment from its own photos, untouched. It drops in, swings with the page, and turns round to show its other side. Null when a photo has a background. */
export function makeWorn(images: HTMLImageElement[], kit: Kit, seed: number): LiveObject | null {
  const cut = (image: HTMLImageElement) => {
    const garment = readGarment(image);
    if (!garment) return null;
    const worn = wear(image, garment, kit.anisotropy);
    const size = garment.cut === "tee" ? TEE_WIDE / worn.width : Math.min(HOODIE_TALL / worn.height, ROOM.w / worn.width);
    worn.root.scale.setScalar(size);
    worn.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m) m.side = THREE.FrontSide; });
    return { worn, top: (worn.height * size) / 2 };
  };
  const first = images[0] && cut(images[0]);
  if (!first) return null;
  const all: { worn: Worn; top: number }[] = [], root = new THREE.Group(), swing = new THREE.Group(), turn = new THREE.Group(), hang = 1.9;
  const add = (side: { worn: Worn; top: number }) => { const face = new THREE.Group(); face.rotation.y = all.length * Math.PI; side.worn.root.position.y = side.top - hang; face.add(side.worn.root); turn.add(face); all.push(side); };
  add(first);
  swing.position.y = hang; swing.add(turn); root.add(swing);

  let seen = 1, two = false;
  const drop = new Spring(1.3, 60, 9), near = new Spring(0, 70, 13), side = new Spring((seed - 0.5) * 0.4, 44, 5), tilt = new Spring(0, 44, 6), face = new Spring(seed > 0.5 ? 1.1 : -1.1, 34, 8.5);
  return {
    root, width: ROOM.w, height: ROOM.h,
    move(pose) {
      // The photo of the other side comes a little later than the first.
      if (images.length > seen) { seen = images.length; const other = cut(images[1]); if (other) { add(other); two = true; } }
      const { dt, hover } = pose, lean = -hover * pose.py * 0.1;
      // Its other side while someone is looking; without one it only follows the hand, so the print is never seen mirrored.
      const wish = two && hover > 0.5 ? Math.PI + pose.px * 0.35 : pose.px * 0.5 * hover;
      swing.rotation.z = side.step(0, dt, clamp(-pose.vx * 5 + pose.hand * 6, -7, 7));
      swing.rotation.x = tilt.step(lean, dt, clamp(-pose.vy * 3.4, -8, 8));
      turn.rotation.y = face.step(wish, dt);
      swing.position.set(0, hang + drop.step(0, dt), near.step(hover, dt) * 0.4);
      return side.moving(0) || tilt.moving(lean) || face.moving(wish, 0.004) || near.moving(hover) || drop.moving(0);
    },
    dispose: () => { all.forEach((s) => s.worn.dispose()); free(root); },
  };
}
