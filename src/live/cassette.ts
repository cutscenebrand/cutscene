import * as THREE from "three";
import { Spring, free, roundedShape, sketch, texture } from "./common";
import { BLUE, DARK, MIST, SKY, WHITE, type Kit, type LiveObject } from "./types";

const W = 3, H = 1.66, D = 0.4;

/** The game's video tape. Its reels run while someone is looking at it. */
export function makeCassette(kit: Kit): LiveObject {
  const root = new THREE.Group(), tape = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: "#2a3b44", roughness: 0.55 }), dark = new THREE.MeshStandardMaterial({ color: "#0f171b", roughness: 0.8 });
  const shell = new THREE.Mesh(new THREE.ExtrudeGeometry(roundedShape(W, H, 0.08), { depth: D - 0.06, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 }), body);
  shell.position.z = -D / 2 + 0.03; tape.add(shell);

  const label = texture(sketch(1200, 640, (g) => {
    g.fillStyle = MIST; g.fillRect(0, 0, 1200, 640);
    g.fillStyle = BLUE; g.fillRect(0, 0, 1200, 178);
    g.fillStyle = WHITE; g.font = "italic 900 128px Alexandria, Outfit, sans-serif"; g.textBaseline = "middle"; g.fillText("cutscene", 48, 94);
    g.fillStyle = DARK; g.font = "800 58px Alexandria, Outfit, sans-serif"; g.textAlign = "right"; g.fillText("VHS", 1150, 94);
    g.fillStyle = SKY; g.fillRect(0, 560, 1200, 80);
  }), kit.anisotropy);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.86, H * 0.8), new THREE.MeshStandardMaterial({ map: label, roughness: 0.7 }));
  face.position.z = D / 2 + 0.004; tape.add(face);
  const plate = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(1.92, 0.62, 0.1), 8), dark);
  plate.position.set(0, -0.12, D / 2 + 0.008); tape.add(plate);

  const reels = [-0.58, 0.58].map((x, i) => {
    const reel = new THREE.Group(), film = new THREE.Mesh(new THREE.CircleGeometry(i ? 0.29 : 0.24, 40), new THREE.MeshStandardMaterial({ color: "#46352c", roughness: 0.35 })), hub = new THREE.Mesh(new THREE.CircleGeometry(0.17, 32), new THREE.MeshStandardMaterial({ color: WHITE, roughness: 0.6 })), hole = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24), dark);
    film.position.z = 0.002; hub.position.z = 0.004; hole.position.z = 0.006; reel.add(film, hub, hole);
    for (let k = 0; k < 6; k++) { const tooth = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.06), dark); tooth.position.set(Math.cos((k * Math.PI) / 3) * 0.13, Math.sin((k * Math.PI) / 3) * 0.13, 0.006); tooth.rotation.z = (k * Math.PI) / 3 - Math.PI / 2; reel.add(tooth); }
    reel.position.set(x, -0.12, D / 2 + 0.01); tape.add(reel);
    return reel;
  });
  const glass = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(1.92, 0.62, 0.1), 8), new THREE.MeshStandardMaterial({ color: WHITE, transparent: true, opacity: 0.14, roughness: 0.05, metalness: 0.2 }));
  glass.position.set(0, -0.12, D / 2 + 0.03); tape.add(glass);
  root.add(tape);

  const yaw = new Spring(0.9, 34, 6.5), pitch = new Spring(0.1, 34, 6.5), lift = new Spring(0, 46, 9);
  return {
    root, width: 3.5, height: 2.7,
    move(pose) {
      const ty = -0.42 + pose.hover * (0.42 + pose.px * 0.55) + pose.vx * 0.1, tx = 0.16 - pose.hover * pose.py * 0.3 + pose.vy * 0.06;
      tape.rotation.set(pitch.step(tx, pose.dt), yaw.step(ty, pose.dt), -0.09);
      tape.position.z = lift.step(pose.hover, pose.dt) * 0.45;
      reels.forEach((r, i) => { r.rotation.z -= pose.dt * pose.hover * (i ? 2.6 : 3.2); });
      return yaw.moving(ty) || pitch.moving(tx) || lift.moving(pose.hover) || pose.hover > 0.02;
    },
    dispose: () => free(root, [label]),
  };
}
