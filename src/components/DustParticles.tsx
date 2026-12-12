import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const DUST_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute float aSpeed;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    vec3 pos = position;
    // Continuous gentle upward drift wrapping seamlessly in vertical range [-3.2, 3.2]
    float yShift = mod(pos.y + uTime * aSpeed + 3.2, 6.4) - 3.2;
    pos.y = yShift;
    pos.x += sin(uTime * 0.45 + aPhase) * 0.14;
    pos.z += cos(uTime * 0.35 + aPhase * 1.3) * 0.06;

    // Fade gently at top & bottom boundaries
    float edgeFade = smoothstep(-3.2, -2.2, pos.y) * (1.0 - smoothstep(2.2, 3.2, pos.y));
    float twinkle = 0.55 + 0.45 * sin(uTime * 1.4 + aPhase * 2.0);
    vAlpha = edgeFade * twinkle * 0.52;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aScale * uPixelRatio * (18.0 / max(-mvPosition.z, 1.0));
  }
`;

const DUST_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 centered = gl_PointCoord - 0.5;
    float d = length(centered) * 2.0;
    if (d > 1.0) discard;

    float glow = pow(1.0 - d, 2.1);
    gl_FragColor = vec4(vColor, glow * vAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function pseudoRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function DustParticles({ count = 72 }: { count?: number }) {
  const gl = useThree((state) => state.gl);
  const elapsedRef = useRef(0);

  const { geometry, material } = useMemo(() => {
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const scales = new Float32Array(count);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);
    const colors = new Float32Array(count * 3);

    const palette = [
      new THREE.Color('#C59B48'), // warm antique gold
      new THREE.Color('#D8BC7A'), // soft champagne ivory
      new THREE.Color('#9F5A7B'), // faint dusty plum shimmer
    ];

    for (let i = 0; i < count; i++) {
      const rx = pseudoRandom(i * 3 + 1);
      const ry = pseudoRandom(i * 3 + 2);
      const rz = pseudoRandom(i * 3 + 3);

      positions[i * 3] = (rx - 0.5) * 3.4;
      positions[i * 3 + 1] = (ry - 0.5) * 6.4;
      positions[i * 3 + 2] = 0.25 + (rz - 0.5) * 0.25;

      scales[i] = 1.6 + pseudoRandom(i * 7 + 4) * 3.2;
      speeds[i] = 0.06 + pseudoRandom(i * 7 + 5) * 0.1;
      phases[i] = pseudoRandom(i * 7 + 6) * Math.PI * 2;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }

    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geom.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
    geom.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geom.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: gl.getPixelRatio() },
      },
      vertexShader: DUST_VERTEX_SHADER,
      fragmentShader: DUST_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });

    return { geometry: geom, material: mat };
  }, [count, gl]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((_, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    material.uniforms.uTime.value = elapsedRef.current;
    material.uniforms.uPixelRatio.value = gl.getPixelRatio();
  });

  return <points geometry={geometry} material={material} />;
}
