import * as THREE from "three";
import { NOISE, noiseMap } from "../film/snow";
import type { Site } from "./site";

const read = (data: ArrayBuffer) => {
  const size = new DataView(data).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), base = 4 + size, g = new THREE.BufferGeometry();
  const part = <T>(name: string, Kind: { new (b: ArrayBuffer, o: number, n: number): T }) => new Kind(data, base + head.parts[name][0], head.parts[name][1]);
  const packed = part("position", Uint16Array), at = new Float32Array(packed.length); for (let i = 0; i < at.length; i++) at[i] = head.lo[i % 3] + (packed[i] / 65535) * (head.hi[i % 3] - head.lo[i % 3]);
  g.setAttribute("position", new THREE.BufferAttribute(at, 3)); g.setAttribute("normal", new THREE.BufferAttribute(part("normal", Int8Array), 3, true)); g.setAttribute("tone", new THREE.BufferAttribute(part("color", Uint8Array), 4, true));
  g.setIndex(new THREE.BufferAttribute(head.wide ? part("index", Uint32Array) : part("index", Uint16Array), 1)); return g;
};
let file: Promise<THREE.BufferGeometry> | null = null;

/** Living flesh grown around a hole, with roots that climb away from it. Its opening is 1.95 wide and 2.28 tall from the middle, and it breathes. */
export function fleshGate(s: Site) {
  const time = { value: 0 }, m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 }), box = s.add(new THREE.Group());
  m.onBeforeCompile = (shader) => {
    shader.uniforms.time = time; shader.uniforms.noiseMap = { value: noiseMap };
    shader.vertexShader = `attribute vec4 tone; varying vec4 vTone; varying vec3 vRest; uniform float time;\n${shader.vertexShader}`.replace("#include <begin_vertex>", `#include <begin_vertex>
      vTone = tone; vRest = position; float e = length(position.xy / vec2(1.95, 2.28)), a = atan(position.y, position.x);
      transformed += normal * (0.035 * sin(time * 1.9 - e * 5.0) + 0.02 * sin(a * 5.0 + time * 1.3)) * smoothstep(2.1, 1.0, e);`);
    shader.fragmentShader = `varying vec4 vTone; varying vec3 vRest; uniform float time; ${NOISE}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb *= vTone.rgb * vTone.rgb * (0.8 + 0.4 * noise2(vRest.xy * 9.0 + vRest.z * 5.0));")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vTone.a;")
      // Light runs along the flesh from the hole outwards, like a pulse.
      .replace("#include <emissivemap_fragment>", `{ float e = length(vRest.xy / vec2(1.95, 2.28)), beat = pow(0.5 + 0.5 * sin(time * 1.9 - e * 5.0), 3.0), vein = smoothstep(0.56, 0.72, noise2(vRest.xy * 7.0 + 3.0));
        totalEmissiveRadiance += vec3(1.0, 0.07, 0.03) * (smoothstep(1.13, 0.86, e) * (0.5 + 0.7 * beat) + vein * beat * 0.35 * smoothstep(1.9, 1.0, e)); }`);
  };
  file ??= fetch(`/models/${s.mobile ? "gate-far" : "gate"}.bin`).then((r) => { if (!r.ok) throw new Error("No gate"); return r.arrayBuffer(); }).then(read);
  file.then((g) => { const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; box.add(mesh); }, () => { file = null; });
  s.tick(({ t }) => { time.value = t; });
  return box;
}

/** The skin across a gate: thin, wet and lit from behind. At `open` 0 it is whole, at 1 it has torn away. */
export function membrane(s: Site, w: number, h: number) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, uniforms: { time: { value: 0 }, open: { value: 0 }, noiseMap: { value: noiseMap } },
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec2 vUv; uniform float time, open; ${NOISE}
      float cloud(vec2 p) { return noise2(p) * 0.55 + noise2(p * 2.3 + 7.0) * 0.3 + noise2(p * 5.1 + 3.0) * 0.15; }
      void main() { vec2 p = (vUv - 0.5) * 2.0; float r = length(p), a = atan(p.y, p.x); if (r > 1.0) discard;
        float tear = r * 0.62 + abs(noise2(vec2(cos(a), sin(a)) * 3.1 + 9.0) - 0.5) * 0.9 + cloud(p * 4.0) * 0.28 - open * 1.6 + 0.02; if (tear < 0.0) discard;
        float vein = abs(cloud(p * 2.6 + vec2(0.0, time * 0.04)) - 0.5), fine = abs(cloud(p * 6.5 + 20.0) - 0.5), beat = 0.5 + 0.5 * sin(time * 1.9 - r * 4.0);
        float dark = max(smoothstep(0.045, 0.0, vein), 0.6 * smoothstep(0.03, 0.0, fine)), glow = cloud(p * 1.7 + vec2(time * 0.07, -time * 0.05));
        vec3 c = mix(vec3(0.24, 0.012, 0.018), vec3(1.15, 0.16, 0.05), smoothstep(0.35, 0.75, glow) * (0.65 + 0.35 * beat) * (1.0 - r * 0.45)); c = mix(c, vec3(0.05, 0.002, 0.008), dark * 0.85);
        float rim = smoothstep(0.09, 0.0, tear) * step(0.001, open); c += vec3(2.6, 0.7, 0.2) * rim;
        gl_FragColor = vec4(c, mix(0.8, 0.97, max(dark, rim)) * (1.0 - smoothstep(0.88, 1.05, open)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = s.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), m)); s.tick(({ t }) => { m.uniforms.time.value = t; mesh.visible = m.uniforms.open.value < 1; });
  return { mesh, open: m.uniforms.open as { value: number } };
}
