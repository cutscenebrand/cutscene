import * as THREE from "three";

const SIDE = 256;
/** Random heights worked out once. Reading them back is far cheaper than computing noise for every pixel. */
export const noiseMap = (() => {
  const data = new Uint16Array(SIDE * SIDE);
  for (let i = 0; i < data.length; i++) { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; data[i] = THREE.DataUtils.toHalfFloat(v - Math.floor(v)); }
  const map = new THREE.DataTexture(data, SIDE, SIDE, THREE.RedFormat, THREE.HalfFloatType);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
})();

/** Shader helpers. Materials that use them need the `noiseMap` uniform. */
export const NOISE = `
  uniform sampler2D noiseMap;
  float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return texture2D(noiseMap, (i + f + 0.5) / 256.0).r; }`;

/** Snow lies on whatever faces up: branches, beams, the tops of letters. */
export function snowCapped(material: THREE.MeshStandardMaterial, from = 0.35, to = 0.75) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.noiseMap = { value: noiseMap };
    shader.vertexShader = `varying float vUp; varying vec3 vAt;\n${shader.vertexShader}`
      .replace("#include <defaultnormal_vertex>", "#include <defaultnormal_vertex>\n vUp = inverseTransformDirection(normalize(transformedNormal), viewMatrix).y;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n vAt = position;");
    shader.fragmentShader = `varying float vUp; varying vec3 vAt; ${NOISE}\n${shader.fragmentShader}`
      .replace("#include <color_fragment>", `#include <color_fragment>
        float cap = smoothstep(${from.toFixed(2)}, ${to.toFixed(2)}, vUp + (noise2(vAt.xz * 5.0 + vAt.y * 2.0) - 0.5) * 0.35);
        // Long grain and small dents, so wood, bark and iron are not one flat colour.
        float grained = noise2(vec2((vAt.x + vAt.z) * 19.0, vAt.y * 1.7)) * 0.6 + noise2(vec2((vAt.x - vAt.z) * 47.0, vAt.y * 4.0 + 9.0)) * 0.4;
        diffuseColor.rgb *= 0.55 + 0.95 * grained;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), cap);`)
      .replace("#include <opaque_fragment>", "outgoingLight += cap * vec3(0.10, 0.16, 0.22);\n#include <opaque_fragment>");
  };
  material.customProgramCacheKey = () => `snow-${from}-${to}`;
  return material;
}

/** The snowfield: white in the sun, brand sky-blue in the shade, wind ripples, a line of footprints and glitter. */
export function snowMaterial(o: { lit?: string; shade?: string; deep?: string; feet?: boolean; glitter?: number; /** Sand: uneven colour, single grains and small stones. */ grain?: number } = {}) {
  const material = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 });
  const own = { noiseMap: { value: noiseMap }, shade: { value: new THREE.Color(o.shade ?? "#a5cbfa") }, lit: { value: new THREE.Color(o.lit ?? "#ffffff") }, deep: { value: new THREE.Color(o.deep ?? "#5e9bf5") }, steps: { value: o.feet === false ? 0 : 1 }, glitter: { value: o.glitter ?? 3 }, grain: { value: o.grain ?? 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = `varying vec3 vWorld;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\n vWorld = (modelMatrix * vec4(position, 1.0)).xyz;");
    shader.fragmentShader = `varying vec3 vWorld; uniform vec3 shade, lit, deep; uniform float steps, glitter, grain; ${NOISE}
      // Two rows of steps along the path, left and right in turn.
      float feet(vec2 p) {
        p.x -= sin(p.y * 0.16) * 0.7;
        float right = step(0.0, p.x), z = p.y / 1.35 + right * 0.5, n = floor(z);
        vec2 q = vec2(abs(p.x) - 0.2 - 0.05 * hash2(vec2(n, right)), (fract(z) - 0.5) * 1.35);
        q.x *= 1.0 + q.y * 0.9;
        // Without feet: the two ruts of a van.
        if (steps < 0.5) { float rut = abs(abs(p.x) - 1.55); return (1.0 - smoothstep(0.22, 0.42, rut)) * (0.75 + 0.25 * sin(p.y * 24.0 + abs(p.x) * 14.0)); }
        return 1.0 - smoothstep(0.55, 1.0, length(q / vec2(0.13, 0.29)));
      }
      float drift(vec2 p, float near) {
        float h = noise2(p * vec2(0.55, 1.5) + noise2(p * 0.4) * 2.0) * 0.34;
        if (near > 0.0) h += (noise2(p * vec2(2.2, 5.5)) * 0.07 + noise2(p * 13.0) * 0.016 - feet(p) * 0.16) * near;
        return h;
      }
      ${shader.fragmentShader}`
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        float away = length(vViewPosition), near = 1.0 - smoothstep(9.0, 24.0, away), e = 0.03 + away * 0.0025;
        float h0 = drift(vWorld.xz, near);
        vec3 slope = vec3(drift(vWorld.xz + vec2(e, 0.0), near) - h0, 0.0, drift(vWorld.xz + vec2(0.0, e), near) - h0) / e;
        normal = normalize(normal - (viewMatrix * vec4(slope, 0.0)).xyz * 0.55);`)
      .replace("#include <opaque_fragment>", `
        float sun = smoothstep(0.34, 0.92, dot(reflectedLight.directDiffuse, vec3(0.3333)));
        vec3 snow = mix(mix(deep, shade, smoothstep(0.05, 0.42, dot(reflectedLight.directDiffuse, vec3(0.3333)))), lit, sun);
        snow = mix(snow, deep, feet(vWorld.xz) * near * 0.5);
        if (grain > 0.0) {
          vec2 g = vWorld.xz; float close = 1.0 - smoothstep(5.0, 17.0, away);
          snow *= 1.0 + grain * ((noise2(g * 0.42) - 0.5) * 0.34 + (noise2(g * 2.7 + 5.0) - 0.5) * 0.2 + ((noise2(g * 46.0) - 0.5) * 0.42 + (noise2(g * 17.0) - 0.5) * 0.24) * close);
          vec2 q = g * 3.7 + vec2(noise2(g * 0.9), noise2(g * 0.9 + 31.0)) * 2.4, cellAt = floor(q), inCell = fract(q) - 0.5 - (vec2(hash2(cellAt + 3.0), hash2(cellAt + 9.0)) - 0.5) * 0.7; float big = hash2(cellAt + 17.0), r = 0.03 + 0.13 * hash2(cellAt + 41.0); r *= step(0.84, big);
          float d = length(inCell * vec2(1.0, 1.35)), stone = (1.0 - smoothstep(r * 0.8, r, d)) * close * step(0.001, r), under = (1.0 - smoothstep(r * 0.7, r * 1.7, length((inCell - vec2(0.05, 0.07)) * vec2(1.0, 1.35)))) * close * step(0.001, r);
          snow *= 1.0 - under * 0.42 * grain; snow = mix(snow, mix(vec3(0.5, 0.27, 0.15), vec3(0.72, 0.5, 0.33), hash2(cellAt + 29.0)) * (0.65 - inCell.y / max(r, 0.01) * 0.35) * (0.5 + 0.6 * sun), stone * grain);
        }
        // Single crystals catch the sun as the view moves.
        vec2 cell = floor(vWorld.xz * 34.0); float pick = hash2(cell);
        float flash = pow(max(0.0, sin(pick * 90.0 + dot(cameraPosition, vec3(1.7, 2.3, 3.1)) * 2.2)), 14.0);
        float dotAt = 1.0 - smoothstep(0.1, 0.42, length(fract(vWorld.xz * 34.0) - 0.5));
        snow += step(0.985, pick) * flash * dotAt * sun * near * glitter;
        outgoingLight = snow;
        #include <opaque_fragment>`);
  };
  return material;
}
