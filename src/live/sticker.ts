import * as THREE from "three";
import { Spring, clamp, free, roundedShape, texture, wallShadow } from "./common";
import { stickerArt } from "./stickerArt";
import { SKY, type Kit, type LiveObject } from "./types";

export interface Vinyl {
  art: HTMLCanvasElement;
  mesh: THREE.Mesh;
  width: number;
  height: number;
  uniforms: {
    /** Direction the peel comes from, and how far in it has reached (0 flat, 1 fully off). */
    from: { value: THREE.Vector2 };
    peel: { value: number };
    roll: { value: number };
    /** Whole sticker bending in the air. */
    bend: { value: THREE.Vector2 };
  };
  dispose(): void;
}

const roll = `
  uniform vec2 from, half2, bend; uniform float peel, roll;
  // Wraps everything past the peel line around a cylinder, as vinyl does when it is pulled off.
  vec3 peeled(vec3 p, out vec3 n) {
    n = vec3(0.0, 0.0, 1.0);
    float reach = abs(from.x) * half2.x + abs(from.y) * half2.y;
    float line = reach - peel * (reach * 2.0 + 0.02), s = dot(p.xy, from) - line;
    if (s > 0.0 && peel > 0.001) {
      float a = s / roll;
      if (a < 2.5) { p.xy += from * (roll * sin(a) - s); p.z += roll * (1.0 - cos(a)); }
      else { float rest = s - 2.5 * roll; p.xy += from * (roll * sin(2.5) + rest * cos(2.5) - s); p.z += roll * (1.0 - cos(2.5)) + rest * sin(2.5); a = 2.5; }
      n = vec3(-from * sin(a), cos(a));
    }
    float d = dot(p.xy, bend);
    p.z += d * d * 0.5; n = normalize(n - vec3(bend * d, 0.0));
    return p;
  }`;

/** A glossy vinyl sticker that can be peeled from any side. */
export function buildVinyl(art: HTMLCanvasElement, kit: Kit, size: number, cast: boolean): Vinyl {
  const k = size / Math.max(art.width, art.height), width = art.width * k, height = art.height * k;
  const map = texture(art, kit.anisotropy);
  const uniforms = { from: { value: new THREE.Vector2(0.7, 0.7) }, peel: { value: 0 }, roll: { value: size * 0.11 }, bend: { value: new THREE.Vector2() } };
  const own = { ...uniforms, half2: { value: new THREE.Vector2(width / 2, height / 2) } };
  const material = new THREE.MeshStandardMaterial({ map, roughness: 0.55, metalness: 0, alphaTest: 0.04, transparent: true, side: THREE.DoubleSide, envMapIntensity: 0.35 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, { inner: { value: new THREE.Color(SKY) } });
    shader.vertexShader = `${roll}\n${shader.vertexShader}`
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal; vec3 rolled = peeled(position, objectNormal);")
      .replace("#include <begin_vertex>", "vec3 transformed = rolled;");
    shader.fragmentShader = `uniform vec3 inner;\n${shader.fragmentShader}`
      .replace("#include <map_fragment>", `#include <map_fragment>
        // The sticky side: pale, with a faint grid like backing paper.
        vec2 g = abs(fract(vMapUv * 14.0) - 0.5); float mark = smoothstep(0.46, 0.49, max(g.x, g.y));
        if (!gl_FrontFacing) diffuseColor.rgb = mix(vec3(0.97), inner, 0.25 + mark * 0.5);`)
      // A little shine, but dark ink must stay dark.
      .replace("#include <opaque_fragment>", "outgoingLight -= (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * 0.7;\n#include <opaque_fragment>");
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 34, 34), material);
  mesh.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), size);
  if (cast) {
    mesh.castShadow = true;
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
    depth.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, own);
      shader.vertexShader = `${roll}\n${shader.vertexShader}`.replace("#include <begin_vertex>", "vec3 unused; vec3 transformed = peeled(position, unused);");
    };
    mesh.customDepthMaterial = depth;
  }
  return { art, mesh, width, height, uniforms, dispose: () => { map.dispose(); mesh.customDepthMaterial?.dispose(); mesh.geometry.dispose(); material.dispose(); } };
}

/** One or more stickers stuck on the wall. Look at them and they peel off. */
export function makeStickers(images: HTMLImageElement[], kit: Kit, seed: number): LiveObject {
  const root = new THREE.Group(), many = images.length > 1;
  const spots = many ? [[-0.72, 0.42, 0.16], [0.66, 0.2, -0.14], [-0.1, -0.72, -0.05]] : [[0, 0, (seed - 0.5) * 0.16]];
  const all = images.slice(0, 3).map((image, i) => {
    const vinyl = buildVinyl(stickerArt(image), kit, many ? 1.75 : 2.5, false);
    const [x, y, turn] = spots[i], hold = new THREE.Group();
    const shadow = wallShadow(vinyl.width, vinyl.height, (vinyl.mesh.material as THREE.MeshStandardMaterial).map!);
    hold.position.set(x, y, 0.02 + i * 0.05); hold.rotation.z = turn;
    vinyl.mesh.position.z = 0.02;
    shadow.mesh.position.set(0.03, -0.04, -0.01); shadow.mesh.renderOrder = i; vinyl.mesh.renderOrder = i;
    hold.add(shadow.mesh, vinyl.mesh);
    root.add(hold);
    const s = (seed * 7 + i * 0.37) % 1;
    vinyl.uniforms.from.value.set(s > 0.5 ? 0.62 : -0.62, 0.78).normalize();
    return { vinyl, hold, shadow, peel: new Spring(1, 20 - i * 3, 7), rest: 0.13 + s * 0.05 };
  });
  const sway = { x: new Spring(0, 60, 11), y: new Spring(0, 60, 11) };
  return {
    root, width: many ? 3.3 : 2.9, height: many ? 3.2 : 2.9,
    move(pose) {
      let moving = false;
      const tx = pose.hover * pose.px * 0.4, ty = pose.hover * pose.py * -0.3;
      root.rotation.y = sway.x.step(tx, pose.dt); root.rotation.x = sway.y.step(ty, pose.dt);
      const wave = Math.min(0.14, Math.abs(pose.vy) * 0.05);
      all.forEach((s, i) => {
        const wish = s.rest + wave + pose.hover * (0.33 + i * 0.05);
        const p = clamp(s.peel.step(pose.age < i * 0.12 ? 1 : wish, pose.dt), 0, 1);
        s.vinyl.uniforms.peel.value = p;
        s.shadow.soft.value = 0.14 + p * 0.3; s.shadow.power.value = 0.4;
        s.shadow.mesh.position.set(0.03 + p * 0.1, -0.04 - p * 0.14, -0.01);
        moving ||= s.peel.moving(wish);
      });
      return moving || sway.x.moving(tx) || sway.y.moving(ty);
    },
    dispose: () => { all.forEach((s) => s.vinyl.dispose()); free(root); },
  };
}

/** A sheet of stickers on the wall. Look at it and one lifts off. */
export function makeSheet(images: HTMLImageElement[], kit: Kit, seed: number): LiveObject {
  const root = new THREE.Group(), page = new THREE.Group(), W = 2, H = 2.75;
  const paper = new THREE.Mesh(new THREE.ShapeGeometry(roundedShape(W, H, 0.12), 8), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.55 }));
  const shadow = wallShadow(W, H);
  shadow.mesh.position.set(0.16, -0.2, -0.7);
  page.add(paper);
  const spots = [[-0.48, 0.86, 0.08], [0.5, 0.8, -0.1], [-0.46, 0, -0.06], [0.48, -0.08, 0.12], [-0.5, -0.88, 0.1], [0.46, -0.9, -0.06]];
  const all = spots.map(([x, y, turn], i) => {
    const vinyl = buildVinyl(stickerArt(images[i % images.length]), kit, 0.86, false), hold = new THREE.Group();
    hold.position.set(x, y, 0.01 + i * 0.004); hold.rotation.z = turn; hold.add(vinyl.mesh);
    vinyl.uniforms.from.value.set(i % 2 ? 0.7 : -0.7, 0.72).normalize(); vinyl.mesh.renderOrder = i;
    page.add(hold);
    return { vinyl, hold, rest: turn, up: new Spring(0, 26, 7) };
  });
  root.add(shadow.mesh, page);
  const lean = { x: new Spring(0, 50, 10), y: new Spring(0, 50, 10) }, star = 3;
  return {
    root, width: W + 0.7, height: H + 0.6,
    move(pose) {
      const tx = (seed - 0.5) * 0.3 + pose.hover * pose.px * 0.45 + pose.vx * 0.05, ty = pose.hover * pose.py * -0.3 + pose.vy * 0.05;
      page.rotation.y = lean.x.step(tx, pose.dt); page.rotation.x = lean.y.step(ty, pose.dt);
      let moving = lean.x.moving(tx) || lean.y.moving(ty);
      all.forEach((s, i) => {
        const wish = i === star ? pose.hover : pose.hover * 0.1, at = s.up.step(wish, pose.dt);
        s.vinyl.uniforms.peel.value = clamp(i === star ? at * 0.34 : at, 0, 0.6);
        if (i === star) { s.hold.position.z = 0.02 + Math.max(0, at) * 0.7; s.hold.rotation.z = s.rest - at * 0.25; s.vinyl.mesh.renderOrder = 9; }
        moving ||= s.up.moving(wish);
      });
      return moving;
    },
    dispose: () => { all.forEach((s) => s.vinyl.dispose()); free(root); },
  };
}
