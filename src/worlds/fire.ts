import * as THREE from "three";
import { NOISE, noiseMap } from "../film/snow";
import type { Site, V3 } from "./site";

/** A drawn flame that always faces the camera, with sparks. `tall` is its height. */
export function flame(site: Site, at: V3, tall: number, colors: [deep: string, mid: string, hot: string] = ["#e2471b", "#ff9a2e", "#fff0c2"]) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { time: { value: 0 }, noiseMap: { value: noiseMap }, deep: { value: new THREE.Color(colors[0]) }, mid: { value: new THREE.Color(colors[1]) }, hot: { value: new THREE.Color(colors[2]) }, tall: { value: tall }, seed: { value: at[0] * 3.1 + at[2] } },
    vertexShader: `varying vec2 vUv; uniform float tall; void main() { vUv = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vec3 side = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0]));
      gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + side * position.x * tall * 0.8 + vec3(0.0, (position.y + 0.42) * tall, 0.0), 1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform float time, seed; uniform vec3 deep, mid, hot; ${NOISE}
      void main() { vec2 p = vec2(vUv.x - 0.5, vUv.y); float t = time * 1.5 + seed;
        float n = noise2(vec2(p.x * 4.0 + seed, p.y * 3.0 - t * 1.6)) * 0.65 + noise2(vec2(p.x * 9.0, p.y * 7.0 - t * 2.9)) * 0.35;
        p.x += (n - 0.5) * 0.34 * p.y;
        float wide = 0.3 * pow(max(0.0, 1.0 - p.y), 0.75) * smoothstep(-0.08, 0.16, p.y) + 0.015;
        float body = 1.0 - smoothstep(wide * 0.25, wide, abs(p.x)); body *= smoothstep(0.0, 0.5, body + n * 1.1 - p.y * 1.05);
        float heat = body * (1.25 - p.y);
        vec3 c = mix(deep, mid, smoothstep(0.15, 0.55, heat)); c = mix(c, hot, smoothstep(0.55, 1.0, heat));
        vec2 g = vec2(vUv.x * 9.0 + seed, vUv.y * 6.0 - time * (1.1 + hash2(vec2(floor(vUv.x * 9.0 + seed), 1.0)))); float pick = hash2(floor(g));
        float spark = step(0.86, pick) * smoothstep(0.16, 0.0, length(fract(g) - 0.5)) * smoothstep(0.42, 0.1, abs(vUv.x - 0.5)) * (1.0 - vUv.y);
        float a = max(smoothstep(0.02, 0.35, body), spark);
        gl_FragColor = vec4(mix(c, hot, spark) * (1.0 + heat * 0.9 + spark), a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); mesh.position.set(...at); mesh.frustumCulled = false; mesh.renderOrder = 4;
  site.add(mesh); site.tick(({ t }) => { m.uniforms.time.value = t; });
}
