import * as THREE from 'three';

export const STATIONERY_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSceneIndex;

  varying vec2 vUv;
  varying float vBreeze;

  void main() {
    vUv = uv;

    // Keep the center safe zone stationary so HTML typography never warps against art
    vec2 centered = uv - 0.5;
    float radial = length(centered * vec2(1.15, 0.92));
    float edgeMask = smoothstep(0.28, 0.58, radial);

    // Disable vertex wave on the rigid closed envelope (Scene 0)
    float activeWave = step(0.5, uSceneIndex);

    float waveA = sin(uv.y * 5.2 + uTime * 1.15) * cos(uv.x * 4.0 + uTime * 0.85);
    float waveB = sin(uv.x * 6.5 - uTime * 0.9 + uv.y * 2.5) * 0.5;
    float displacement = (waveA + waveB) * 0.022 * edgeMask * activeWave;

    vec3 pos = position;
    pos.z += displacement;
    pos.x += sin(uv.y * 3.0 + uTime * 0.9) * 0.008 * edgeMask * activeWave;
    pos.y += cos(uv.x * 3.2 + uTime * 0.8) * 0.006 * edgeMask * activeWave;

    vBreeze = displacement;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

export const STATIONERY_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uTexCurrent;
  uniform sampler2D uTexNext;
  uniform float uProgress;
  uniform float uTime;
  uniform float uSceneIndex;
  uniform float uTexAspect;
  uniform float uPlaneAspect;
  uniform vec2 uPointer;

  varying vec2 vUv;
  varying float vBreeze;

  // Hash & 2D value noise for cotton paper watercolor grain
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float paperFbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      v += amp * valueNoise(p);
      p = p * 2.07 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }

  // Object-fit cover UV mapping (9:16 artwork onto plane aspect)
  vec2 coverUv(vec2 uv) {
    vec2 res = uv;
    if (uPlaneAspect > uTexAspect) {
      float scale = uTexAspect / uPlaneAspect;
      res.y = (uv.y - 0.5) * scale + 0.5;
    } else {
      float scale = uPlaneAspect / uTexAspect;
      res.x = (uv.x - 0.5) * scale + 0.5;
    }
    return clamp(res, 0.001, 0.999);
  }

  // Subtle silk specular sheen on plum-magenta satin ribbon areas
  vec3 applySatinSheen(vec3 col, vec2 uv, float breeze) {
    float plumSignal = smoothstep(0.05, 0.22, col.r - col.g) * smoothstep(0.02, 0.16, col.b - col.g);
    float sweep = sin((uv.x * 3.4 - uv.y * 2.8) + uTime * 0.75 + uPointer.x * 1.4);
    float highlight = smoothstep(0.45, 0.98, sweep) * 0.075 * plumSignal;
    float foldGlow = clamp(breeze * 2.5, -0.02, 0.03) * plumSignal;
    return col + vec3(0.96, 0.80, 0.88) * (highlight + foldGlow);
  }

  // Antique brass wax-seal shimmer in Scene 0
  vec3 applyWaxSealShimmer(vec3 col, vec2 uv, float sceneIdx, float progress) {
    float isEnvelope = (1.0 - smoothstep(0.0, 0.65, sceneIdx)) * (1.0 - progress);
    if (isEnvelope <= 0.001) return col;
    float d = length((uv - vec2(0.50, 0.465)) * vec2(1.0, 1.65));
    float sealMask = 1.0 - smoothstep(0.07, 0.145, d);
    float glintBand = sin((uv.x - uv.y) * 14.0 - uTime * 1.55);
    float glint = smoothstep(0.72, 1.0, glintBand) * 0.11 * sealMask * isEnvelope;
    return col + vec3(0.95, 0.86, 0.62) * glint;
  }

  void main() {
    vec2 uv = coverUv(vUv);

    vec3 currCol = texture(uTexCurrent, uv).rgb;
    vec3 nextCol = texture(uTexNext, uv).rgb;

    currCol = applySatinSheen(currCol, uv, vBreeze);
    currCol = applyWaxSealShimmer(currCol, uv, uSceneIndex, uProgress);
    nextCol = applySatinSheen(nextCol, uv, vBreeze);

    // Procedural watercolor cotton-paper fiber dissolve
    float macroNoise = paperFbm(uv * vec2(5.0, 8.5));
    float microTooth = valueNoise(uv * vec2(55.0, 95.0)) * 0.18;
    float radial = length((uv - 0.5) * vec2(1.1, 0.85)) * 0.16;
    float dissolveField = clamp(macroNoise * 0.78 + microTooth + radial * 0.35, 0.0, 1.0);

    float p = clamp(uProgress, 0.0, 1.0);
    float feather = 0.22;
    float threshold = p * (1.0 + feather * 2.0) - feather;
    float blend = smoothstep(threshold - feather, threshold + feather, 1.0 - dissolveField);
    // Ensure exact endpoints at p=0 and p=1
    blend = mix(blend, 1.0, smoothstep(0.985, 1.0, p));
    blend *= smoothstep(0.0, 0.015, p);

    vec3 finalCol = mix(currCol, nextCol, blend);

    // Delicate wet-watercolor edge bloom along transition front
    float edgeBand = smoothstep(0.0, 0.45, blend) * (1.0 - smoothstep(0.55, 1.0, blend));
    float activeTransition = step(0.001, p) * (1.0 - step(0.999, p));
    finalCol = mix(finalCol, finalCol * vec3(0.985, 0.965, 0.975), edgeBand * 0.32 * activeTransition);

    gl_FragColor = vec4(finalCol, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createStationeryMaterial(initialTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTexCurrent: { value: initialTex },
      uTexNext: { value: initialTex },
      uProgress: { value: 0 },
      uTime: { value: 0 },
      uSceneIndex: { value: 0 },
      uTexAspect: { value: 1530 / 2720 },
      uPlaneAspect: { value: 9 / 16 },
      uPointer: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: STATIONERY_VERTEX_SHADER,
    fragmentShader: STATIONERY_FRAGMENT_SHADER,
    depthWrite: true,
    depthTest: true,
  });
}
