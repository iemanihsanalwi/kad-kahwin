import { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Preload } from '@react-three/drei';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import type { StageMotionState } from '../types/stage';
import { CameraRig } from './CameraRig';
import { StationeryPlane } from './StationeryPlane';
import { DustParticles } from './DustParticles';

interface StageCanvasProps {
  motionStateRef: React.MutableRefObject<StageMotionState>;
  onReady?: () => void;
  onCanvasCreated?: (canvas: HTMLCanvasElement) => void;
  dpr?: number | [number, number];
  disableParallax?: boolean;
  enablePostprocessing?: boolean;
}

export function StageCanvas({
  motionStateRef,
  onReady,
  onCanvasCreated,
  dpr = [1, 2],
  disableParallax = false,
  enablePostprocessing = true,
}: StageCanvasProps) {
  return (
    <Canvas
      flat
      dpr={dpr}
      gl={{
        preserveDrawingBuffer: true,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      }}
      camera={{ position: [0, 0, 5], fov: 45, near: 0.1, far: 50 }}
      onCreated={(state) => {
        onCanvasCreated?.(state.gl.domElement);
      }}
    >
      <color attach="background" args={['#FAF9F7']} />
      <Suspense fallback={null}>
        <CameraRig motionStateRef={motionStateRef} disableParallax={disableParallax} />
        <StationeryPlane motionStateRef={motionStateRef} onReady={onReady} />
        <DustParticles />
        <Preload all />
        {enablePostprocessing ? (
          <EffectComposer multisampling={0}>
            <Bloom mipmapBlur luminanceThreshold={0.96} luminanceSmoothing={0.2} intensity={0.12} />
          </EffectComposer>
        ) : null}
      </Suspense>
    </Canvas>
  );
}
