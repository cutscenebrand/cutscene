import * as THREE from "three";
import { drawCover } from "./cover";
import { Hanging, Spring, clamp, free, shared, sketch, texture, wallShadow } from "./common";
import { BLUE, DARK, MIST, SKY, type Kit, type LiveObject } from "./types";

/** A5, where 1 is 10 cm. The wire runs along the top edge. */
export const PAGE_W = 1.48, PAGE_H = 2.1;
export const RING = 0.115;
const CORNER = 0.07, HOLES = 22;

const rowsOf = (rows: number) => {
  const s: number[] = [];
  for (let i = 0; i <= rows; i++) s.push((i / rows) * (PAGE_H - CORNER));
  for (let i = 1; i <= 5; i++) s.push(PAGE_H - CORNER + CORNER * Math.sin((i / 5) * (Math.PI / 2)));
  return s;
};

/** One leaf held by the wire. It bends along its length, and has real thickness. */
class Leaf {
  geometry = new THREE.BufferGeometry();
  private rows: number[];
  private half: number[];
  private position: Float32Array;
  private normal: Float32Array;
  constructor(rows: number, private thick: number, private offset: number) {
    this.rows = rowsOf(rows);
    this.half = this.rows.map((s) => { const d = Math.max(0, s - (PAGE_H - CORNER)); return PAGE_W / 2 - CORNER + Math.sqrt(Math.max(0, CORNER * CORNER - d * d)); });
    const n = this.rows.length;
    // For every row: front left/right, back left/right, and both side walls.
    this.position = new Float32Array(n * 8 * 3);
    this.normal = new Float32Array(n * 8 * 3);
    const uv = new Float32Array(n * 8 * 2), index: number[] = [];
    this.rows.forEach((s, j) => {
      const v = 1 - s / PAGE_H, a = 0.5 - this.half[j] / PAGE_W, b = 1 - a;
      [a, b, a, b, a, a, b, b].forEach((u, k) => { uv[(j * 8 + k) * 2] = u; uv[(j * 8 + k) * 2 + 1] = v; });
      if (j === n - 1) return;
      const p = j * 8, q = p + 8;
      index.push(p, q, p + 1, p + 1, q, q + 1, p + 2, p + 3, q + 2, p + 3, q + 3, q + 2, p + 4, p + 5, q + 4, p + 5, q + 5, q + 4, p + 6, q + 6, p + 7, p + 7, q + 6, q + 7);
    });
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.position, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("normal", new THREE.BufferAttribute(this.normal, 3).setUsage(THREE.DynamicDrawUsage));
    this.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    this.geometry.setIndex(index);
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
  }
  /** `angle(k)`: direction of the leaf at k (0 at the wire, 1 at the free edge). 0 lies on the front, PI is turned over the top. */
  shape(angle: (k: number) => number) {
    const { position: P, normal: N, rows, half } = this, first = angle(0);
    let y = -Math.cos(first) * RING, z = Math.sin(first) * RING, last = 0;
    rows.forEach((s, j) => {
      const a = angle(s / PAGE_H), ds = s - last;
      last = s;
      y -= Math.cos(a) * ds; z += Math.sin(a) * ds;
      const ny = Math.sin(a), nz = Math.cos(a), h = half[j];
      const fy = y + ny * this.offset, fz = z + nz * this.offset, by = fy - ny * this.thick, bz = fz - nz * this.thick;
      const put = (k: number, px: number, py: number, pz: number, qx: number, qy: number, qz: number) => {
        const i = (j * 8 + k) * 3;
        P[i] = px; P[i + 1] = py; P[i + 2] = pz; N[i] = qx; N[i + 1] = qy; N[i + 2] = qz;
      };
      put(0, -h, fy, fz, 0, ny, nz); put(1, h, fy, fz, 0, ny, nz);
      put(2, -h, by, bz, 0, -ny, -nz); put(3, h, by, bz, 0, -ny, -nz);
      put(4, -h, fy, fz, -1, 0, 0); put(5, -h, by, bz, -1, 0, 0);
      put(6, h, fy, fz, 1, 0, 0); put(7, h, by, bz, 1, 0, 0);
    });
    this.geometry.getAttribute("position").needsUpdate = true;
    this.geometry.getAttribute("normal").needsUpdate = true;
  }
}

const punch = (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = "rgba(15, 23, 27, 0.85)";
  const step = w / HOLES, s = w * 0.017;
  for (let i = 0; i < HOLES; i++) { g.beginPath(); g.roundRect(step * (i + 0.5) - s / 2, h * 0.013, s, s * 1.25, s * 0.2); g.fill(); }
};

const paper = (k = 1, more?: (g: CanvasRenderingContext2D) => void) => sketch(512 * k, 726 * k, (g) => {
  g.scale(k, k);
  g.fillStyle = "#fdfdfb"; g.fillRect(0, 0, 512, 726);
  g.strokeStyle = "#a9d3ef"; g.lineWidth = 2.2;
  for (let y = 92; y < 700; y += 24) { g.beginPath(); g.moveTo(26, y); g.lineTo(486, y); g.stroke(); }
  g.strokeStyle = "rgba(58, 134, 255, 0.55)"; g.beginPath(); g.moveTo(26, 62); g.lineTo(486, 62); g.stroke();
  punch(g, 512, 726);
  more?.(g);
});

/** The product's picture, or any artwork, filling the cover. */
export const coverArt = (image: CanvasImageSource & { width: number; height: number }) => sketch(740, 1050, (g) => {
  g.fillStyle = DARK; g.fillRect(0, 0, 740, 1050);
  drawCover(g, image, 740, 1050);
  const spine = g.createLinearGradient(0, 0, 0, 90); // the cover dips a little at the wire
  spine.addColorStop(0, "rgba(255,255,255,0.12)"); spine.addColorStop(0.7, "rgba(0,0,0,0.16)"); spine.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = spine; g.fillRect(0, 0, 740, 90);
  punch(g, 740, 1050);
});

let sheetMap: THREE.Texture, edgeMap: THREE.Texture, metal: THREE.Material, ring: THREE.BufferGeometry;

export interface Notebook {
  root: THREE.Group;
  /** The front cover, so things can be stuck on it. */
  cover: THREE.Mesh;
  leaves: number;
  setCover(art: HTMLCanvasElement): void;
  /** Draws on one page, 512 by 726 from its top left corner. Null makes it plain again. */
  draw(leaf: number, more: ((g: CanvasRenderingContext2D) => void) | null): void;
  /** Turns leaves: 1.5 means the cover is over and the first page is half way. */
  turn(value: number, reach?: number): void;
  /** Point and direction on the cover, from the wire down. Used to carry stickers. */
  thick: number;
  dispose(): void;
}

export function buildNotebook(kit: Kit, leaves: number, cast: boolean, light = 1): Notebook {
  sheetMap ??= shared(texture(paper(), 8));
  edgeMap ??= shared(texture(sketch(8, 64, (g) => { g.fillStyle = "#f4f5f4"; g.fillRect(0, 0, 8, 64); g.fillStyle = "#c9d3d8"; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 8, 1.6); }), 4));
  metal ??= shared(new THREE.MeshStandardMaterial({ color: "#3a454b", metalness: 0.7, roughness: 0.3 }));
  ring ??= shared(new THREE.TorusGeometry(RING, 0.0125, 8, 22));

  const thick = 0.17, block = thick - 0.05 - leaves * 0.0045;
  const root = new THREE.Group(), own: { dispose(): void }[] = [];
  const page = new THREE.MeshStandardMaterial({ map: sheetMap, roughness: 0.95, color: new THREE.Color().setScalar(light) });
  const inside = new THREE.MeshStandardMaterial({ color: MIST, roughness: 0.9 });
  // In the shop the photo brings its own light: the cover keeps exactly its colours.
  const coverPaint = light < 1 ? new THREE.MeshBasicMaterial({ color: DARK, toneMapped: false }) : new THREE.MeshStandardMaterial({ color: DARK, roughness: 0.75, envMapIntensity: 0.5 });

  // Everything that never moves: the back cover and the rest of the paper.
  const top = -RING, bed = (z: number, d: number, inset: number, material: THREE.Material | THREE.Material[]) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(PAGE_W - inset * 2, PAGE_H - inset, d), material);
    mesh.position.set(0, top - (PAGE_H - inset) / 2, z);
    mesh.castShadow = mesh.receiveShadow = cast;
    root.add(mesh);
  };
  const edge = new THREE.MeshStandardMaterial({ map: edgeMap, roughness: 0.95 });
  bed(-thick / 2 + 0.0125, 0.025, 0, new THREE.MeshStandardMaterial({ color: BLUE, roughness: 0.6 }));
  bed(-thick / 2 + 0.025 + block / 2, block, 0.012, [edge, edge, edge, edge, page, page]);

  // The cover has the art outside and plain card inside, so it is drawn as two materials.
  const sheets = Array.from({ length: leaves + 1 }, (_, i) => {
    const isCover = i === 0;
    const leaf = new Leaf(isCover ? 14 : 24, isCover ? 0.022 : 0.003, thick / 2 - (isCover ? 0 : 0.024 + (i - 1) * 0.0045));
    const count = leaf.geometry.index!.count, order = Array.from(leaf.geometry.index!.array as Uint16Array);
    const front: number[] = [], rest: number[] = [];
    for (let k = 0; k < count; k += 24) { front.push(...order.slice(k, k + 6)); rest.push(...order.slice(k + 6, k + 24)); }
    leaf.geometry.setIndex([...front, ...rest]);
    leaf.geometry.addGroup(0, front.length, 0); leaf.geometry.addGroup(front.length, rest.length, 1);
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(leaf.geometry, isCover ? [coverPaint, inside] : page);
    mesh.castShadow = cast; mesh.receiveShadow = cast;
    root.add(mesh);
    leaf.shape(() => 0);
    return { leaf, mesh, at: 0 };
  });

  const loops = new THREE.InstancedMesh(ring, metal, HOLES), place = new THREE.Matrix4(), face = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));
  for (let i = 0; i < HOLES; i++) loops.setMatrixAt(i, place.compose(new THREE.Vector3((-0.5 + (i + 0.5) / HOLES) * PAGE_W, 0, 0), face, new THREE.Vector3(1, 1, 1)));
  loops.castShadow = cast;
  root.add(loops);

  let art: THREE.Texture | null = null;
  const drawn = new Map<number, THREE.MeshStandardMaterial>();
  const plain = (leaf: number) => { const had = drawn.get(leaf); if (had) { had.map?.dispose(); had.dispose(); drawn.delete(leaf); } sheets[leaf].mesh.material = page; };
  return {
    root, cover: sheets[0].mesh, leaves, thick,
    setCover(canvas) {
      art?.dispose();
      art = texture(canvas, kit.anisotropy);
      coverPaint.map = art; coverPaint.color.set("#ffffff"); coverPaint.needsUpdate = true;
    },
    draw(leaf, more) {
      if (leaf < 1 || leaf >= sheets.length) return;
      plain(leaf);
      if (!more) return;
      const paint = new THREE.MeshStandardMaterial({ map: texture(paper(2, more), kit.anisotropy), roughness: 0.9 });
      drawn.set(leaf, paint); sheets[leaf].mesh.material = [paint, page];
    },
    turn(value, reach = Math.PI) {
      sheets.forEach((sheet, i) => {
        const t = clamp(value - i, 0, 1);
        if (t === sheet.at && t % 1 === 0) return;
        sheet.at = t;
        // The free edge goes first and the paper rolls after it. Card hardly bends.
        const lead = i === 0 ? 0.03 : 0.62;
        sheet.leaf.shape((k) => { const p = clamp(t * (1 + lead) - lead * (1 - k), 0, 1); return reach * p * p * (3 - 2 * p); });
      });
    },
    dispose: () => { art?.dispose(); for (const leaf of [...drawn.keys()]) plain(leaf); free(root, own); },
  };
}

/** A notebook hanging on the rail. Look at it and it opens. */
export function makeNotebook(image: HTMLImageElement | null, kit: Kit, seed: number, stands = false, inner: HTMLImageElement[] = []): LiveObject {
  const book = buildNotebook(kit, 3, false, stands ? 0.8 : 1);
  if (image) book.setCover(coverArt(image));
  const root = new THREE.Group(), swing = new THREE.Group(), turn = new THREE.Group();
  const drop = stands ? 0 : 0.42;
  const wire = new THREE.MeshStandardMaterial({ color: MIST, metalness: 0.6, roughness: 0.35 });
  if (!stands) for (const x of [-0.42, 0.42]) {
    const string = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, drop, 6), wire);
    string.position.set(x, -drop / 2, 0);
    turn.add(string);
  }
  book.root.position.y = -drop;
  turn.add(book.root);
  swing.add(turn);
  const shadow = wallShadow(PAGE_W + 0.05, PAGE_H + 0.05);
  // The shadow comes first: a film's world hides the first child, because it has real shadows.
  root.add(shadow.mesh, swing);
  shadow.mesh.visible = !stands;

  const hang = new Hanging(seed, 0.7, 0.6), open = new Spring(0, 26, 7.5);
  // The owner's own inner page, which may come a little later than the cover.
  let printed = false;
  const print = () => { const page = inner[1]; if (printed || !page) return; printed = true; if (page.width < page.height * 0.85) for (const leaf of [1, 2]) book.draw(leaf, (g) => { g.drawImage(page, 0, 0, 512, 726); punch(g, 512, 726); }); };
  return {
    root, width: PAGE_W + 0.75, height: drop + PAGE_H + RING + (stands ? 0.5 : 0.45),
    move(pose) {
      print();
      const moving = hang.step(swing, turn, pose), near = hang.near.value;
      if (stands) root.position.y = PAGE_H / 2;
      const wish = pose.hover * (1.25 + pose.py * 0.75), at = Math.max(0, open.step(wish, pose.dt));
      // Lifts like a hand under the corner, far enough to see the paper and not so far that the cover is gone.
      book.turn(Math.min(at, 1) * 0.31 + Math.max(0, at - 1) * 0.08, Math.PI * 0.86);
      turn.rotation.x = -near * 0.1;
      shadow.mesh.position.set(0.12 + near * 0.12, -drop - RING - PAGE_H / 2 - 0.12 - near * 0.12, -0.45);
      shadow.mesh.scale.x = Math.max(0.2, Math.abs(Math.cos(turn.rotation.y)));
      shadow.power.value = 0.42 - near * 0.1;
      return moving || open.moving(wish);
    },
    dispose: () => { book.dispose(); free(root); },
  };
}
