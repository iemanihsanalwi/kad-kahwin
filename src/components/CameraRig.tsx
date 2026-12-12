import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { StageMotionState } from '../types/stage';

interface CameraRigProps {
  motionStateRef: React.MutableRefObject<StageMotionState>;
  disableParallax?: boolean;
}

export function CameraRig({ motionStateRef, disableParallax = false }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const gyroRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (disableParallax || typeof window === 'undefined') return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const gamma = event.gamma ?? 0; // left-right tilt [-90, 90]
      const beta = event.beta ?? 0; // front-back tilt [-180, 180]
      gyroRef.current.x = THREE.MathUtils.clamp(gamma / 45, -1, 1);
      gyroRef.current.y = THREE.MathUtils.clamp((beta - 35) / 45, -1, 1);
    };

    window.addEventListener('deviceorientation', handleOrientation, { passive: true });
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
    };
  }, [disableParallax]);

  useFrame((state, delta) => {
    const motion = motionStateRef.current;
    const dt = Math.min(delta, 0.05);

    const targetX = disableParallax
      ? motion.cameraX
      : motion.cameraX + THREE.MathUtils.clamp(state.pointer.x * 0.09 + gyroRef.current.x * 0.05, -0.12, 0.12);
    const targetY = disableParallax
      ? motion.cameraY
      : motion.cameraY + THREE.MathUtils.clamp(state.pointer.y * 0.07 - gyroRef.current.y * 0.04, -0.1, 0.1);

    camera.position.x = THREE.MathUtils.damp(camera.position.x, targetX, 4.5, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, targetY, 4.5, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, motion.cameraZ, 5.5, dt);
    camera.lookAt(0, 0, -0.5);
  });

  return null;
}
