import * as THREE from "three";
import { seedOf } from "./common";
import { makeBox } from "./box";
import { makeCassette } from "./cassette";
import { makeNotebook } from "./notebook";
import { posterPiece } from "./poster";
import { onStage } from "./stage";
import { makeSheet, makeStickers } from "./sticker";
import { DARK, SKY, WHITE, type Kit, type LiveObject } from "./types";
import { makeWorn } from "./worn";

export type LiveKind = "garment" | "poster" | "notebook" | "sticker" | "sheet" | "box" | "cassette";

export interface LiveSpec {
  kind: LiveKind;
  images: HTMLImageElement[];
  seed: string;
  /** Builds a scene of its own instead of one of the kinds. */
  make?: (kit: Kit) => LiveObject;
  onShown: () => void;
  onFail: () => void;
}

/** Room around each box that its object may swing out into. */
const SPILL = 1.6;
const KEEP = 44;

interface Item extends LiveSpec {
  el: HTMLElement;
  hot: HTMLElement;
  clip: HTMLElement | null;
  seen: boolean;
  object: LiveObject | null;
  /** Its shaders are built, so drawing it will not hold up the page. */
  ready: boolean;
  failed: boolean;
  shownAt: number;
  hover: number;
  left: number;
  top: number;
  vx: number;
  vy: number;
  hand: number;
  usedAt: number;
}

/** One WebGL picture for the whole store. It travels with the page and draws each product inside its own card. */
export class Engine {
  private renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  private items = new Map<HTMLElement, Item>();
  private watch: IntersectionObserver;
  private kit: Kit;
  private raf = 0;
  private last = 0;
  private awake = 0;
  /** No new object before this time, how long the last one took, and where the page was. */
  private rest = 0;
  private cost = 0;
  private lastTop = 0;
  private width = 0;
  private height = 0;
  private pad = 0;
  private dpr: number;
  private pace = { frames: 0, time: 0 };
  private mouse = { x: -1, y: -1, target: null as Element | null, speed: 0 };
  private touch = window.matchMedia("(hover: none)").matches;
  private ray = new THREE.Raycaster();
  private held: Item | null = null;
  private grip: { kind: "grab" | "tap"; x: number; y: number } | null = null;
  /** Lower edge of a bar that products slide under, if the page has one. */
  private cover = -Infinity;
  private bar: Element | null = null;
  private lookAgain = 0;
  private off = new AbortController();

  constructor(private layer: HTMLElement, onLost: () => void) {
    const mobile = window.innerWidth < 768;
    this.canvas = document.createElement("canvas");
    this.canvas.style.cssText = "position:absolute;left:0;top:0;display:block;will-change:transform";
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.autoClear = false;
    this.renderer.setClearColor(0x000000, 0);
    this.dpr = Math.min(window.devicePixelRatio || 1, mobile ? 2 : 1.75);
    layer.append(this.canvas);

    // A small photo studio: pale walls and three softboxes. It is what metal, glass and vinyl reflect.
    const studio = new THREE.Scene(), glow = (color: string, power: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide });
    studio.add(new THREE.Mesh(new THREE.BoxGeometry(12, 12, 12), new THREE.MeshBasicMaterial({ color: "#8fb2cc", side: THREE.BackSide })));
    for (const [x, y, z, w, h, p] of [[-4, 4, 4, 4, 3, 7], [5, 1, 3, 1.4, 6, 4], [0, 5.5, 0, 7, 2, 5]]) { const lamp = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow(WHITE, p)); lamp.position.set(x, y, z); lamp.lookAt(0, 0, 0); studio.add(lamp); }
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), glow(DARK, 1.6)); floor.position.y = -5.5; floor.rotation.x = -Math.PI / 2; studio.add(floor);
    const maker = new THREE.PMREMGenerator(this.renderer), environment = maker.fromScene(studio, 0.03).texture;
    maker.dispose();
    this.kit = { environment, anisotropy: Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), mobile };
    this.scene.environment = environment;
    this.scene.environmentIntensity = 0.45;
    const key = new THREE.DirectionalLight(WHITE, 2.3);
    key.position.set(-3, 5, 7);
    this.scene.add(new THREE.HemisphereLight(WHITE, SKY, 1.45), key);
    // Each product is moved just before it is drawn; the others stay as they are.
    this.scene.updateMatrixWorld(true);
    this.scene.matrixWorldAutoUpdate = false;

    this.watch = new IntersectionObserver((entries) => {
      for (const e of entries) { const item = this.items.get(e.target as HTMLElement); if (item) item.seen = e.isIntersecting; }
      this.wake();
    }, { rootMargin: "25% 60px" });

    this.canvas.addEventListener("webglcontextlost", () => { if (this.off.signal.aborted) return; this.items.forEach((i) => { i.failed = true; i.onFail(); }); cancelAnimationFrame(this.raf); onLost(); });
    const { signal } = this.off;
    window.addEventListener("scroll", () => this.wake(), { passive: true, capture: true, signal });
    window.addEventListener("resize", () => { this.fit(); this.wake(); }, { signal });
    window.addEventListener("pointermove", (e) => this.point(e), { passive: true, signal });
    window.addEventListener("pointerdown", (e) => this.grab(e), { signal });
    window.addEventListener("pointerup", () => this.letGo(), { signal });
    window.addEventListener("pointercancel", () => this.letGo(true), { signal });
    document.addEventListener("pointerleave", () => { this.mouse.target = null; this.wake(); }, { signal });
    // A finger that takes hold of something in a scene must not scroll the page as well.
    window.addEventListener("touchmove", (e) => { if (this.held && this.grip?.kind === "grab" && e.cancelable) e.preventDefault(); }, { passive: false, signal });
    this.fit();
  }

  add(el: HTMLElement, spec: LiveSpec) {
    const item: Item = {
      ...spec, el, hot: el.closest<HTMLElement>("[data-live-area]") ?? el, clip: el.closest<HTMLElement>("[data-live-clip]"),
      seen: false, object: null, ready: false, failed: false, shownAt: 0, hover: 0, left: NaN, top: 0, vx: 0, vy: 0, hand: 0, usedAt: 0,
    };
    this.items.set(el, item);
    this.watch.observe(el);
    return () => {
      this.watch.unobserve(el);
      if (this.held === item) this.held = null;
      this.drop(item);
      this.items.delete(el);
      this.wake();
    };
  }

  /** The product inside `area` as it looks now, lifted off the page, and where it is on the screen. */
  lift(area: Element) {
    const item = [...this.items.values()].find((i) => area.contains(i.el) && i.object && i.ready && !i.failed);
    if (!item) return null;
    const box = item.el.getBoundingClientRect(), { renderer, dpr, pad } = this, cover = this.cover, stage = item.object!.stage;
    if (box.width < 2 || box.top < -pad || box.bottom > window.innerHeight + pad) return null;
    this.cover = -Infinity;
    if (stage) stage.visible = false;
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    this.draw(item.object!, box);
    if (stage) stage.visible = true;
    this.cover = cover;
    const w = Math.round(box.width * dpr), h = Math.round(box.height * dpr), all = document.createElement("canvas"), g = all.getContext("2d", { willReadFrequently: true })!;
    all.width = w; all.height = h;
    g.drawImage(this.canvas, Math.round(box.left * dpr), Math.round((box.top + pad) * dpr), w, h, 0, 0, w, h);
    this.wake();
    // Only the thing itself, without the empty air around it.
    const px = g.getImageData(0, 0, w, h).data; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (px[(y * w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 8 || y1 - y0 < 8) return null;
    const art = document.createElement("canvas"); art.width = x1 - x0 + 2; art.height = y1 - y0 + 2;
    art.getContext("2d")!.drawImage(all, -x0, -y0);
    return { art, from: { left: box.left + x0 / dpr, top: box.top + y0 / dpr, width: art.width / dpr, height: art.height / dpr } };
  }

  dispose() {
    this.off.abort();
    this.watch.disconnect();
    cancelAnimationFrame(this.raf);
    this.raf = -1;
    this.items.forEach((item) => this.drop(item));
    this.items.clear();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }

  wake(seconds = 0.4) {
    this.awake = Math.max(this.awake, performance.now() + seconds * 1000);
    if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }

  private fit() {
    this.width = this.layer.clientWidth;
    this.pad = Math.round(Math.min(220, Math.max(110, window.innerHeight * 0.2)));
    this.height = window.innerHeight + this.pad * 2;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height);
  }

  private drop(item: Item) {
    if (!item.object) return;
    this.scene.remove(item.object.root);
    item.object.dispose();
    item.object = null;
    item.ready = false;
    item.shownAt = 0;
  }

  private build(item: Item) {
    const seed = seedOf(item.seed), [image] = item.images;
    try {
      let object: LiveObject | null = null;
      if (item.make) object = item.make(this.kit);
      else if (item.kind === "poster") object = onStage(posterPiece(image, this.kit), seed);
      else if (item.kind === "garment") object = makeWorn(item.images, this.kit, seed);
      else if (item.kind === "notebook") object = makeNotebook(image ?? null, this.kit, seed, true, item.images);
      else if (item.kind === "sticker") object = makeStickers(item.images, this.kit, seed);
      else if (item.kind === "sheet") object = makeSheet(item.images, this.kit, seed);
      else if (item.kind === "cassette") object = makeCassette(this.kit);
      else object = makeBox(item.images, this.kit);
      if (!object) { item.failed = true; item.onFail(); return; }
      item.object = object;
      if (!object.scene) { object.root.visible = false; this.scene.add(object.root); } else object.scene.environment = this.kit.environment;
      const go = () => { if (item.object !== object) return; item.ready = true; this.wake(); };
      this.renderer.compileAsync(object.scene ?? object.root, this.camera, object.scene ? null : this.scene).then(go, go);
    } catch (error) {
      console.error("This product stays flat:", error);
      item.failed = true;
      item.onFail();
    }
  }

  private point(e: PointerEvent) {
    const m = this.mouse;
    if (e.pointerType === "mouse") {
      m.speed = THREE.MathUtils.clamp((e.clientX - m.x) / 14, -4, 4) * (m.x < 0 ? 0 : 1);
      m.target = e.target as Element;
    }
    m.x = e.clientX; m.y = e.clientY;
    if (this.held) { this.aimRay(this.held); this.held.object?.drag?.(this.ray); this.wake(1); return; }
    for (const item of this.items.values()) if (item.seen && item.hot.contains(e.target as Node)) { this.wake(); return; }
    if ([...this.items.values()].some((i) => i.hover > 0.01)) this.wake();
  }

  private grab(e: PointerEvent) {
    this.mouse.x = e.clientX; this.mouse.y = e.clientY;
    for (const item of this.items.values()) {
      if (!item.seen || !item.object?.press || !item.el.contains(e.target as Node)) continue;
      this.aimRay(item);
      const kind = item.object.press(this.ray);
      if (kind) { this.held = item; this.grip = { kind, x: e.clientX, y: e.clientY }; this.wake(1); }
      return;
    }
  }

  private letGo(cancelled = false) {
    if (!this.held) return;
    const g = this.grip!;
    this.held.object?.release?.(!cancelled && Math.hypot(this.mouse.x - g.x, this.mouse.y - g.y) < 9);
    this.held = this.grip = null;
    this.wake(1);
  }

  private aimRay(item: Item) {
    const box = item.el.getBoundingClientRect();
    item.object!.aim!(this.camera, box.width / box.height);
    this.camera.updateMatrixWorld();
    this.ray.setFromCamera(new THREE.Vector2(((this.mouse.x - box.left) / box.width) * 2 - 1, 1 - ((this.mouse.y - box.top) / box.height) * 2), this.camera);
  }

  private frame = (now: number) => {
    this.raf = 0;
    const real = (now - this.last) / 1000, dt = Math.min(0.033, Math.max(0.001, real));
    this.last = now;
    const { canvas, renderer, pad, mouse } = this;
    const top = window.scrollY - pad;
    const seen = [...this.items.values()].filter((i) => i.seen && !i.failed);

    // One new object at a time, nearest to the middle of the screen first. Where building is slow, the page gets time to move in between, and nothing is built while it flies past.
    const waiting = seen.filter((i) => !i.object), rush = Math.abs(top - this.lastTop) / window.innerHeight / Math.max(real, 0.008);
    this.lastTop = top;
    if (waiting.length && now >= this.rest && !(this.cost > 14 && rush > 1.6)) {
      const began = performance.now();
      const middle = window.innerHeight / 2, from = (i: Item) => { const r = i.el.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - middle); };
      this.build(waiting.reduce((a, b) => (from(a) <= from(b) ? a : b)));
      this.cost = performance.now() - began;
      if (this.cost > 14) this.rest = performance.now() + Math.min(400, this.cost * 2);
      const built = [...this.items.values()].filter((i) => i.object);
      if (built.length > KEEP) built.filter((i) => !i.seen).sort((a, b) => a.usedAt - b.usedAt).slice(0, built.length - KEEP).forEach((i) => this.drop(i));
    }

    canvas.style.transform = `translate3d(0, ${top}px, 0)`;
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    if (now > this.lookAgain) { this.lookAgain = now + 400; this.bar = document.querySelector("[data-live-cover]"); }
    this.cover = this.bar?.isConnected ? this.bar.getBoundingClientRect().bottom : -Infinity;
    let moving = seen.some((i) => !i.object);
    for (const item of seen) {
      const object = item.object;
      if (!object || !item.ready) continue;
      const box = item.el.getBoundingClientRect();
      if (box.width < 2 || box.bottom < -pad || box.top > window.innerHeight + pad) { item.left = NaN; continue; }
      if (!item.shownAt) { item.shownAt = now; item.onShown(); }
      item.usedAt = now;

      // How the box itself moves on screen is what makes its product swing.
      const fresh = Number.isNaN(item.left), speed = (d: number, size: number) => THREE.MathUtils.clamp(d / size / Math.max(real, 0.008), -5, 5);
      const vx = fresh ? 0 : speed(box.left - item.left, box.width), vy = fresh ? 0 : speed(box.top - item.top, box.height);
      item.left = box.left; item.top = box.top;
      item.vx += (vx - item.vx) * 0.35; item.vy += (vy - item.vy) * 0.35;
      const px = THREE.MathUtils.clamp(((mouse.x - box.left) / box.width) * 2 - 1, -1.2, 1.2), py = THREE.MathUtils.clamp(1 - ((mouse.y - box.top) / box.height) * 2, -1.2, 1.2);
      const under = !this.touch && Boolean(mouse.target?.isConnected && item.hot.contains(mouse.target));
      // On phones the product nearest the middle of the screen takes the stage as you scroll.
      const middle = (box.top + box.height / 2) / window.innerHeight - 0.46;
      const wish = this.touch ? 1 - THREE.MathUtils.smoothstep(Math.abs(middle), 0.1, 0.27) : under ? 1 : 0;
      item.hover += (wish - item.hover) * Math.min(1, dt * 11);
      const near = !this.touch && Math.abs(px) < 1.15 && Math.abs(py) < 1.1;
      item.hand = near ? mouse.speed : 0;
      const pose = { hover: item.hover, px: this.touch ? Math.sin(now / 900) * 0.7 : px, py: this.touch ? 0 : py, vx: item.vx, vy: item.vy, hand: item.hand, time: now / 1000, dt, age: (now - item.shownAt) / 1000 };
      if (object.move(pose) || Math.abs(wish - item.hover) > 0.004 || Math.abs(item.vy) > 0.02) moving = true;
      this.draw(object, box, item.clip?.getBoundingClientRect());
    }
    mouse.speed *= 0.8;

    this.keepPace(real, seen.length);
    if (moving || now < this.awake) this.raf = requestAnimationFrame(this.frame);
  };

  private draw(object: LiveObject, box: DOMRect, clip?: DOMRect) {
    const { camera, renderer, pad, height } = this;
    const spill = object.scene ? 1 : SPILL, w = box.width * spill, h = box.height * spill;
    const x = box.left - (w - box.width) / 2, y = height - (box.bottom + pad) - (h - box.height) / 2;
    renderer.setViewport(x, y, w, h);
    const left = Math.max(x, clip?.left ?? 0, 0), right = Math.min(x + w, clip?.right ?? this.width, this.width);
    const low = Math.max(0, y), high = Math.min(height, y + h, height - pad - this.cover);
    if (right <= left || high <= low) return;
    renderer.setScissor(left, low, right - left, high - low);

    const aspect = box.width / box.height;
    if (object.scene) {
      object.aim!(camera, aspect);
      object.scene.environment = this.kit.environment;
      renderer.shadowMap.needsUpdate = true;
      renderer.render(object.scene, camera);
      return;
    }
    const view = Math.max(object.height, object.width / aspect);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan((spill * 0.5) / 2.4));
    camera.aspect = aspect;
    camera.near = 0.1; camera.far = view * 6;
    camera.position.set(0, 0, view * 2.4);
    camera.rotation.set(0, 0, 0);
    camera.updateProjectionMatrix();
    object.root.visible = true;
    object.root.updateMatrixWorld(true);
    renderer.render(this.scene, camera);
    object.root.visible = false;
  }

  /** Lowers the resolution a step when frames come late. */
  private keepPace(real: number, busy: number) {
    const p = this.pace;
    if (!busy || real > 0.2) return;
    p.frames++; p.time += real;
    if (p.frames < 90) return;
    if (p.time / p.frames > 0.0195 && this.dpr > 0.9) { this.dpr = Math.max(0.9, this.dpr * 0.84); this.fit(); }
    p.frames = p.time = 0;
  }
}
