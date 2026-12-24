import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { settled } from "../worlds/slices";

/** What the lens does in the current shot. Scenes change it as the camera moves. */
export interface Lens {
  /** Distance that is in focus, how far around it stays sharp, and how strong the blur gets (0 to 1). */
  focus: number;
  sharp: number;
  blur: number;
  /** Where the light shafts come from. */
  light: THREE.Vector3;
  shafts: number;
  bloom: number;
  vignette: number;
  /** Soft shade where things meet: under a barrel, in a corner, between two boards. 0 is off, 1 is strong. */
  contact: number;
  /** What the corners darken towards. */
  corner: THREE.Color;
}

export const makeLens = (own: Partial<Lens> = {}): Lens => ({ focus: 8, sharp: 4, blur: 0, light: new THREE.Vector3(0, 0, -50), shafts: 0, bloom: 0.8, vignette: 0.25, contact: 0, corner: new THREE.Color("#1b272d"), ...own });

const vertex = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const pass = (fragment: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader: `varying vec2 vUv;\n${fragment}`, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

const depthOf = `uniform sampler2D depth; uniform float near, far, focus, sharp;
  float distanceAt(vec2 uv) { return near * far / (far - texture2D(depth, uv).x * (far - near)); }
  float coc(vec2 uv) { return smoothstep(sharp * 0.5, sharp * 3.0, abs(distanceAt(uv) - focus)); }`;

/** Pictures that wait for their shaders. */
const busy = new WeakMap<THREE.WebGLRenderer, number>();
/** Builds the shaders of everything in `what` beside the page's own work, and waits for textures that are still being painted. Until they are done nothing is drawn, so the first picture never freezes the page. */
export function prepare(gl: THREE.WebGLRenderer, what: THREE.Object3D, camera: THREE.Camera, onScreen = false) {
  busy.set(gl, (busy.get(gl) ?? 0) + 1);
  // Shaders depend on what they are drawn into.
  const was = gl.getRenderTarget(), like = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }); gl.setRenderTarget(onScreen ? null : like);
  let done: Promise<unknown>; try { done = gl.compileAsync(what, camera); } catch (error) { done = Promise.reject(error); }
  gl.setRenderTarget(was); like.dispose();
  return Promise.race([Promise.all([done.catch(() => {}), settled()]), new Promise((r) => setTimeout(r, 5000))]).then(() => { busy.set(gl, busy.get(gl)! - 1); });
}

/**
 * The camera's lens: glow around lights, shafts of light, a soft background and darker corners.
 * Only things brighter than white glow, so the brand colours stay exact. All blurs run at a quarter of the size.
 */
export function Cinema({ lens, samples }: { lens: MutableRefObject<Lens>; samples: number }) {
  const gl = useThree((s) => s.gl), scene = useThree((s) => s.scene), camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size), dpr = useThree((s) => s.viewport.dpr);

  const film = useMemo(() => {
    const w = Math.max(4, Math.round(size.width * dpr)), h = Math.max(4, Math.round(size.height * dpr));
    const full = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples });
    full.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const small = () => new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), { type: THREE.HalfFloatType, depthBuffer: false });
    const half = () => new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: THREE.UnsignedByteType, depthBuffer: false });
    const shade = half(), shaded = half(), lights = small(), glow = small(), spare = small(), shafts = small(), soft = small();
    const pixel = new THREE.Vector2(1 / lights.width, 1 / lights.height);

    const depthUniforms = { depth: { value: full.depthTexture }, near: { value: 0.1 }, far: { value: 100 }, focus: { value: 8 }, sharp: { value: 4 } };
    const bright = pass(`uniform sampler2D map; uniform vec2 pixel;
      void main() { vec3 c = vec3(0.0);
        for (int i = 0; i < 4; i++) c += min(max(texture2D(map, vUv + pixel * 0.25 * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0)).rgb - 1.0, 0.0), 5.0);
        gl_FragColor = vec4(c * 0.25, 1.0); }`, { map: { value: full.texture }, pixel: { value: pixel } });
    const behind = pass(`uniform sampler2D map; uniform vec2 pixel; ${depthOf}
      void main() { vec4 c = vec4(0.0);
        for (int i = 0; i < 4; i++) { vec2 uv = vUv + pixel * 0.25 * vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0); float k = coc(uv) + 0.002; c += vec4(min(texture2D(map, uv).rgb, 2.0) * k, k); }
        gl_FragColor = c * 0.25; }`, { map: { value: full.texture }, pixel: { value: pixel }, ...depthUniforms });
    const blur = pass(`uniform sampler2D map; uniform vec2 step;
      void main() { vec4 c = texture2D(map, vUv) * 0.1964;
        c += (texture2D(map, vUv + step * 1.41) + texture2D(map, vUv - step * 1.41)) * 0.2969;
        c += (texture2D(map, vUv + step * 3.29) + texture2D(map, vUv - step * 3.29)) * 0.0945;
        c += (texture2D(map, vUv + step * 5.18) + texture2D(map, vUv - step * 5.18)) * 0.0104;
        gl_FragColor = c; }`, { map: { value: null }, step: { value: new THREE.Vector2() } });
    const rays = pass(`uniform sampler2D map; uniform vec2 light;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() { vec2 way = (light - vUv) / 30.0, uv = vUv + way * hash(gl_FragCoord.xy); vec3 c = vec3(0.0); float k = 1.0;
        for (int i = 0; i < 30; i++) { c += texture2D(map, uv).rgb * k; uv += way; k *= 0.955; }
        gl_FragColor = vec4(c / 30.0, 1.0); }`, { map: { value: lights.texture }, light: { value: new THREE.Vector2() } });
    // How closed in every point is, found from the depth alone: eight looks around it in a spiral.
    const touch = pass(`uniform vec2 size, lens; ${depthOf}
      vec3 at(vec2 uv) { float d = distanceAt(uv); return vec3((uv * 2.0 - 1.0) * lens * d, -d); }
      void main() {
        vec3 p = at(vUv); if (-p.z > 34.0) { gl_FragColor = vec4(1.0); return; }
        // The nearer neighbour on each side tells how the surface lies, so edges stay clean.
        vec2 e = 1.0 / size; vec3 r = at(vUv + vec2(e.x, 0.0)) - p, l = p - at(vUv - vec2(e.x, 0.0)), u = at(vUv + vec2(0.0, e.y)) - p, d = p - at(vUv - vec2(0.0, e.y));
        vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(d.z) ? u : d));
        float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832, dark = 0.0;
        for (int i = 0; i < 8; i++) {
          float k = (float(i) + 0.5) / 8.0, a = turn + float(i) * 2.4; vec2 way = vec2(cos(a), sin(a)) * 1.5 * k / (lens * -p.z) * 0.5;
          vec3 v = at(clamp(vUv + way, 0.001, 0.999)) - p; float far = length(v);
          dark += max(dot(v, n) / max(far, 0.001) - 0.12, 0.0) * smoothstep(2.4, 0.7, far);
        }
        gl_FragColor = vec4(vec3(clamp(1.0 - dark / 8.0 * 3.8, 0.0, 1.0)), 1.0); }`, { size: { value: new THREE.Vector2(shade.width, shade.height) }, lens: { value: new THREE.Vector2() }, ...depthUniforms });
    // Smooths the shade without letting it run over the edge of a thing.
    const settle = pass(`uniform sampler2D map; uniform vec2 step; ${depthOf}
      void main() { float d = distanceAt(vUv), sum = 0.0, all = 0.0;
        for (int i = -3; i <= 3; i++) { vec2 uv = vUv + step * float(i); float k = exp(-float(i * i) * 0.16) * smoothstep(0.09, 0.02, abs(distanceAt(uv) - d) / d) + 0.0001; sum += texture2D(map, uv).r * k; all += k; }
        gl_FragColor = vec4(vec3(sum / all), 1.0); }`, { map: { value: null }, step: { value: new THREE.Vector2() }, ...depthUniforms });
    const last = pass(`uniform sampler2D map, glow, shafts, soft, shade; uniform float contact, blur, bloom, beam, vignette, time, ratio; uniform vec3 dark; ${depthOf}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        if (blur > 0.01) { vec4 s = texture2D(soft, vUv); c = mix(c, s.rgb / max(s.a, 0.001), coc(vUv) * blur); }
        // Lamps and fire are never shaded, and far things lose it in the air.
        if (contact > 0.01) { float s = (1.0 - texture2D(shade, vUv).r) * contact * (1.0 - smoothstep(0.85, 1.25, max(c.r, max(c.g, c.b)))) * (1.0 - smoothstep(12.0, 32.0, distanceAt(vUv))); c *= mix(vec3(1.0), vec3(0.16, 0.13, 0.15), s); }
        float top = max(max(c.r, c.g), max(c.b, 1.0)); 
        // Fire and lamps burn out to pale yellow, neon and daylight to white.
        c = mix(c / top, mix(vec3(1.0), vec3(1.0, 0.84, 0.42), clamp((c.g - c.b) / top * 7.0, 0.0, 1.0)), 0.75 * (1.0 - exp(-0.45 * (top - 1.0))));
        vec3 l = texture2D(glow, vUv).rgb * bloom * mix(0.12, 1.0, smoothstep(focus * 1.12, focus * 1.9, distanceAt(vUv))); // a bright sky must not stain the product in front of it
        // Shafts fill the air behind the subject and barely touch the subject itself.
        if (beam > 0.01) l += texture2D(shafts, vUv).rgb * beam * mix(0.08, 1.0, smoothstep(focus * 1.05, focus * 3.0, distanceAt(vUv)));
        // Cold light leans to blue so blue air stays blue; warm light keeps its own colour, or fire turns green.
        float m = max(l.r, max(l.g, l.b)); vec3 warm = l / max(m, 0.0001) * (1.0 - exp(-m)), cold = 1.0 - exp(-l * vec3(0.78, 0.95, 1.08));
        c += (1.0 - c) * mix(cold, warm, smoothstep(0.0, 0.12, (l.r - l.b) / max(m, 0.0001)));
        vec2 q = (vUv - 0.5) * vec2(mix(1.0, ratio, 0.35), 1.0);
        c = mix(c, c * dark, smoothstep(0.32, 0.95, length(q)) * vignette);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (hash(vUv + fract(time)) - 0.5) / 200.0; // keeps skies from showing steps; too fine to be seen on black cloth
      }`, {
      map: { value: full.texture }, glow: { value: glow.texture }, shafts: { value: shafts.texture }, soft: { value: soft.texture }, shade: { value: shaded.texture }, contact: { value: 0 },
      blur: { value: 0 }, bloom: { value: 0 }, beam: { value: 0 }, vignette: { value: 0 }, time: { value: 0 }, ratio: { value: w / h }, dark: { value: new THREE.Color() }, ...depthUniforms,
    });
    return { full, shade, shaded, touch, settle, lights, glow, spare, shafts, soft, pixel, depthUniforms, bright, behind, blur, rays, last, quad: new FullScreenQuad() };
  }, [size.width, size.height, dpr, samples]);

  useEffect(() => () => {
    film.full.depthTexture?.dispose();
    [film.full, film.shade, film.shaded, film.touch, film.settle, film.lights, film.glow, film.spare, film.shafts, film.soft, film.bright, film.behind, film.blur, film.rays, film.last, film.quad].forEach((x) => x.dispose());
  }, [film]);

  const place = useMemo(() => new THREE.Vector3(), []), cold = useRef(true);
  useFrame(({ clock }) => {
    if (cold.current) {
      cold.current = false; gl.debug.checkShaderErrors = import.meta.env.DEV; prepare(gl, scene, camera);
      const flat = new THREE.PlaneGeometry(2, 2), passes = new THREE.Group(); passes.add(...[film.bright, film.behind, film.blur, film.rays, film.touch, film.settle].map((m) => new THREE.Mesh(flat, m))); prepare(gl, passes, camera); prepare(gl, new THREE.Mesh(flat, film.last), camera, true);
    }
    if (busy.get(gl)) return;
    const { full, lights, glow, spare, shafts, soft, pixel, depthUniforms: d, quad } = film, l = lens.current;
    const draw = (material: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = material; gl.setRenderTarget(to); quad.render(gl); };
    const smear = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget, reach: number) => {
      film.blur.uniforms.map.value = from.texture; film.blur.uniforms.step.value.set(pixel.x * reach, 0); draw(film.blur, spare);
      film.blur.uniforms.map.value = spare.texture; film.blur.uniforms.step.value.set(0, pixel.y * reach); draw(film.blur, to);
    };
    gl.setRenderTarget(full);
    gl.render(scene, camera);

    d.near.value = camera.near; d.far.value = camera.far; d.focus.value = l.focus; d.sharp.value = l.sharp;
    draw(film.bright, lights);
    smear(lights, glow, 1);
    smear(glow, glow, 2.6);
    if (l.blur > 0.01) { draw(film.behind, soft); smear(soft, soft, 0.9); }

    if (l.contact > 0.01) {
      const { shade, shaded, touch, settle } = film, up = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      touch.uniforms.lens.value.set(up * camera.aspect, up); draw(touch, shaded);
      settle.uniforms.map.value = shaded.texture; settle.uniforms.step.value.set(1 / shade.width, 0); draw(settle, shade);
      settle.uniforms.map.value = shade.texture; settle.uniforms.step.value.set(0, 1 / shade.height); draw(settle, shaded);
    }

    // Shafts fade out when their light leaves the picture.
    place.copy(l.light).project(camera);
    const off = Math.max(Math.abs(place.x), Math.abs(place.y)), seen = place.z < 1 ? 1 - THREE.MathUtils.smoothstep(off, 1, 1.7) : 0;
    const beam = l.shafts * seen;
    if (beam > 0.01) { film.rays.uniforms.light.value.set(place.x * 0.5 + 0.5, place.y * 0.5 + 0.5); draw(film.rays, shafts); smear(shafts, shafts, 0.8); }

    const u = film.last.uniforms;
    u.blur.value = l.blur; u.bloom.value = l.bloom; u.beam.value = beam; u.contact.value = l.contact; u.vignette.value = l.vignette; u.dark.value = l.corner; u.time.value = clock.elapsedTime % 10;
    draw(film.last, null);
  }, 1);
  return null;
}
