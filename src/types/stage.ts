export const SCENE_ASSETS = [
  '/assets/scene-0-envelope.jpeg',
  '/assets/scene-1-cover.jpeg',
  '/assets/scene-2-hosts.jpeg',
  '/assets/scene-3-couple.jpeg',
  '/assets/scene-4-venue.jpeg',
  '/assets/scene-5-closing.jpeg',
] as const;

export const TOTAL_TIMELINE_SECONDS = 45.0;

export interface SceneKeyframe {
  index: number;
  id: string;
  label: string;
  time: number;
}

export const SCENE_KEYFRAMES: readonly SceneKeyframe[] = [
  { index: 0, id: 'envelope', label: 'Envelope', time: 3.5 },
  { index: 1, id: 'cover', label: 'Cover', time: 11.0 },
  { index: 2, id: 'hosts', label: 'Hosts', time: 19.0 },
  { index: 3, id: 'couple', label: 'Couple', time: 27.0 },
  { index: 4, id: 'venue', label: 'Info & QR', time: 35.0 },
  { index: 5, id: 'closing', label: 'Closing Doa', time: 43.0 },
];

export interface StageMotionState {
  cameraZ: number;
  cameraX: number;
  cameraY: number;
  sceneIndex: number;
  nextSceneIndex: number;
  dissolveProgress: number;
}

export function createInitialMotionState(): StageMotionState {
  return {
    cameraZ: 5.2,
    cameraX: 0,
    cameraY: 0,
    sceneIndex: 0,
    nextSceneIndex: 1,
    dissolveProgress: 0,
  };
}
