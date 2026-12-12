export const SCENE_ASSETS = [
  '/assets/scene-0-envelope.webp',
  '/assets/scene-1-cover.webp',
  '/assets/scene-2-hosts.webp',
  '/assets/scene-3-couple.webp',
  '/assets/scene-4-venue.webp',
  '/assets/scene-5-closing.webp',
] as const;

export const TOTAL_TIMELINE_SECONDS = 45.0;

export interface SceneChapter {
  index: number;
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  keyframeTime: number;
}

export const SCENE_CHAPTERS: readonly SceneChapter[] = [
  { index: 0, id: 'envelope', label: 'Sampul', startTime: 0, endTime: 6, keyframeTime: 3.5 },
  { index: 1, id: 'cover', label: 'Hadapan', startTime: 6, endTime: 14, keyframeTime: 11.0 },
  { index: 2, id: 'hosts', label: 'Keluarga', startTime: 14, endTime: 22, keyframeTime: 19.0 },
  { index: 3, id: 'couple', label: 'Pengantin', startTime: 22, endTime: 30, keyframeTime: 27.0 },
  { index: 4, id: 'venue', label: 'Lokasi', startTime: 30, endTime: 38, keyframeTime: 35.0 },
  { index: 5, id: 'closing', label: 'Doa', startTime: 38, endTime: 45, keyframeTime: 43.0 },
];

export const DISSOLVE_WINDOWS: ReadonlyArray<{
  start: number;
  end: number;
  from: number;
  to: number;
}> = [
  { start: 5.0, end: 6.0, from: 0, to: 1 },
  { start: 13.0, end: 14.0, from: 1, to: 2 },
  { start: 21.0, end: 22.0, from: 2, to: 3 },
  { start: 29.0, end: 30.0, from: 3, to: 4 },
  { start: 37.0, end: 38.0, from: 4, to: 5 },
];

export function computeSceneStateAtTime(t: number): {
  activeScene: number;
  nextScene: number;
  dissolveProgress: number;
} {
  for (const w of DISSOLVE_WINDOWS) {
    if (t >= w.start && t < w.end) {
      const linear = Math.max(0, Math.min(1, (t - w.start) / (w.end - w.start)));
      const eased = 0.5 - 0.5 * Math.cos(Math.PI * linear);
      return {
        activeScene: w.from,
        nextScene: w.to,
        dissolveProgress: eased,
      };
    }
  }

  let activeScene = 5;
  if (t < 6.0) activeScene = 0;
  else if (t < 14.0) activeScene = 1;
  else if (t < 22.0) activeScene = 2;
  else if (t < 30.0) activeScene = 3;
  else if (t < 38.0) activeScene = 4;

  return {
    activeScene,
    nextScene: Math.min(5, activeScene + 1),
    dissolveProgress: 0,
  };
}
