import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { SCENE_ASSETS, type StageMotionState } from '../types/stage';
import { createStationeryMaterial } from '../shaders/stationeryShader';

interface StationeryPlaneProps {
  motionStateRef: React.MutableRefObject<StageMotionState>;
  onReady?: () => void;
}

export function StationeryPlane({ motionStateRef, onReady }: StationeryPlaneProps) {
  const textures = useTexture([...SCENE_ASSETS]) as THREE.Texture[];
  const viewport = useThree((state) => state.viewport);
  const elapsedRef = useRef(0);

  useEffect(() => {
    textures.forEach((tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
    });
    onReady?.();
  }, [textures, onReady]);

  const material = useMemo(() => createStationeryMaterial(textures[0]), [textures]);

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  // Calculate frustum size at z = -0.5 relative to camera z = 5.0 with 1.07x overscan
  const planeMetrics = useMemo(() => {
    const camZ = 5.0;
    const planeZ = -0.5;
    const distScale = (camZ - planeZ) / camZ;
    const overscan = 1.07;
    const width = viewport.width * distScale * overscan;
    const height = viewport.height * distScale * overscan;
    return {
      width,
      height,
      aspect: width / Math.max(height, 0.001),
    };
  }, [viewport.width, viewport.height]);

  useFrame((state, delta) => {
    elapsedRef.current += Math.min(delta, 0.05);
    const motion = motionStateRef.current;
    const currIdx = Math.max(0, Math.min(textures.length - 1, motion.sceneIndex));
    const nextIdx = Math.max(0, Math.min(textures.length - 1, motion.nextSceneIndex));

    material.uniforms.uTexCurrent.value = textures[currIdx];
    material.uniforms.uTexNext.value = textures[nextIdx];
    material.uniforms.uProgress.value = motion.dissolveProgress;
    material.uniforms.uSceneIndex.value = currIdx;
    material.uniforms.uTime.value = elapsedRef.current;
    material.uniforms.uPlaneAspect.value = planeMetrics.aspect;
    material.uniforms.uPointer.value.set(state.pointer.x, state.pointer.y);
  });

  return (
    <mesh position={[0, 0, -0.5]} material={material}>
      <planeGeometry args={[planeMetrics.width, planeMetrics.height, 64, 96]} />
    </mesh>
  );
}
