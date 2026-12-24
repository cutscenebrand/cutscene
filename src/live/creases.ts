import * as THREE from "three";

/** Side of one tile of creases, in centimetres of cloth. */
export const CREASE_TILE = 52;
const N = 256, CM = CREASE_TILE / N;
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Heights of cloth that has been worn, folded and hung: soft bent ridges, each with a hollow along one side. Repeats without a seam. */
function heights() {
  const h = new Float32Array(N * N);
  const press = (k: number, long: number, wide: number, tall: number, spread: number) => {
    const x0 = Math.floor(rnd(k) * N), y0 = Math.floor(rnd(k + 0.31) * N), a = (rnd(k + 0.57) - 0.5) * spread, c = Math.cos(a), s = Math.sin(a), bend = (rnd(k + 0.77) - 0.5) * 0.05, reach = Math.ceil((long * 1.1 + wide * 4) / CM);
    for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) {
      const u = (i * c + j * s) * CM, v = (-i * s + j * c) * CM, end = Math.abs(v) / long;
      if (end >= 1) continue;
      const w = wide * (0.55 + 0.75 * (0.5 + v / long / 2)), d = (u + bend * v * v) / w;
      if (Math.abs(d) > 4) continue;
      const fade = (1 - end * end) ** 2, ridge = Math.exp(-(Math.abs(d) ** 1.6)) - 0.55 * Math.exp(-(((d - 1.55) / 1.25) ** 2));
      h[(((y0 + j) & (N - 1)) * N + ((x0 + i) & (N - 1)))] += ridge * tall * fade;
    }
  };
  for (let k = 0; k < 16; k++) press(k * 3.7 + 1, 11 + rnd(k) * 9, 1.5 + rnd(k + 5) * 1.3, 0.42 + rnd(k + 9) * 0.3, 1.5);
  for (let k = 0; k < 34; k++) press(k * 5.3 + 90, 4 + rnd(k + 40) * 7, 0.55 + rnd(k + 50) * 0.6, 0.13 + rnd(k + 60) * 0.13, 2.4);
  for (let k = 0; k < 60; k++) press(k * 2.9 + 300, 1.6 + rnd(k + 70) * 3, 0.3 + rnd(k + 80) * 0.25, 0.04 + rnd(k + 85) * 0.045, 6.2);
  return h;
}

let made: { cloth: THREE.DataTexture; normal: THREE.DataTexture } | null = null;
function make() {
  if (made) return made;
  const h = heights(), cloth = new Uint8Array(N * N * 4), normal = new Uint8Array(N * N * 4), n = new THREE.Vector3(), at = (x: number, y: number) => h[(y & (N - 1)) * N + (x & (N - 1))];
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, sx = (at(x + 1, y) - at(x - 1, y)) / (2 * CM), sy = (at(x, y + 1) - at(x, y - 1)) / (2 * CM);
    cloth.set([byte(sx), byte(sy), byte(at(x, y)), 255], i);
    n.set(-sx, -sy, 1).normalize(); normal.set([byte(n.x), byte(n.y), byte(n.z), 255], i);
  }
  const map = (data: Uint8Array<ArrayBuffer>) => { const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.userData.shared = true; return t; };
  return (made = { cloth: map(cloth), normal: map(normal) });
}
/** Slope across, slope along and height, for the garments' own shader. */
export const creases = () => make().cloth;
/** The same creases as a normal map, for other cloth. Every caller gets a copy it may dispose of. */
export const creaseNormals = (across: number, along: number) => { const t = make().normal.clone(); t.repeat.set(across, along); t.needsUpdate = true; return t; };
