import { useCallback, useEffect, useRef, useState } from 'react';
import {
  SCENE_CHAPTERS,
  TOTAL_TIMELINE_SECONDS,
  computeSceneStateAtTime,
} from '../types/stage';

interface UseStageTimelineOptions {
  pausedExternally?: boolean;
  reducedMotion?: boolean;
  ready?: boolean;
  progressFillRef?: React.RefObject<HTMLDivElement | null>;
  sliderRef?: React.RefObject<HTMLDivElement | null>;
}

export interface StageTimelineState {
  currentTime: number;
  activeScene: number;
  nextScene: number;
  dissolveProgress: number;
  isPlaying: boolean;
  isCompleted: boolean;
  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  seek: (seconds: number, keepPaused?: boolean) => void;
  goToScene: (sceneIndex: number) => void;
  replay: () => void;
}

export function useStageTimeline({
  pausedExternally = false,
  reducedMotion = false,
  ready = true,
  progressFillRef,
  sliderRef,
}: UseStageTimelineOptions): StageTimelineState {
  const [isPlaying, setIsPlaying] = useState<boolean>(() => !reducedMotion);
  const [currentTime, setCurrentTime] = useState<number>(0);

  const timeRef = useRef<number>(0);
  const lastWholeSecRef = useRef<number>(-1);
  const lastRenderTimeRef = useRef<number>(0);

  const syncDomIndicators = useCallback(
    (sec: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_TIMELINE_SECONDS, sec));
      if (progressFillRef?.current) {
        progressFillRef.current.style.transform = `scaleX(${clamped / TOTAL_TIMELINE_SECONDS})`;
      }
      const wholeSec = Math.round(clamped);
      if (sliderRef?.current && wholeSec !== lastWholeSecRef.current) {
        lastWholeSecRef.current = wholeSec;
        const { activeScene } = computeSceneStateAtTime(clamped);
        const chapter = SCENE_CHAPTERS[activeScene] ?? SCENE_CHAPTERS[0];
        sliderRef.current.setAttribute('aria-valuenow', String(wholeSec));
        sliderRef.current.setAttribute(
          'aria-valuetext',
          `${wholeSec} saat daripada ${TOTAL_TIMELINE_SECONDS} saat, ${chapter.label}`,
        );
      }
    },
    [progressFillRef, sliderRef],
  );

  // Stop autoplay automatically if user enables reduced-motion at runtime
  useEffect(() => {
    if (reducedMotion) {
      setIsPlaying(false);
    }
  }, [reducedMotion]);

  // Initial sync once mounted
  useEffect(() => {
    syncDomIndicators(timeRef.current);
  }, [syncDomIndicators]);

  useEffect(() => {
    const canAdvance = ready && isPlaying && !pausedExternally && !reducedMotion;
    if (!canAdvance) return;

    let rafId = 0;
    let lastTimestamp = performance.now();

    const tick = (now: number) => {
      if (document.hidden) {
        lastTimestamp = now;
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTimestamp) / 1000, 0.1);
      lastTimestamp = now;

      const next = Math.min(TOTAL_TIMELINE_SECONDS, timeRef.current + dt);
      timeRef.current = next;
      syncDomIndicators(next);

      const prevState = computeSceneStateAtTime(lastRenderTimeRef.current);
      const nextState = computeSceneStateAtTime(next);
      const sceneChanged =
        prevState.activeScene !== nextState.activeScene ||
        prevState.nextScene !== nextState.nextScene;
      const dissolving = nextState.dissolveProgress > 0;
      const elapsedEnough = Math.abs(next - lastRenderTimeRef.current) >= 0.12;

      if (sceneChanged || dissolving || elapsedEnough || next >= TOTAL_TIMELINE_SECONDS) {
        lastRenderTimeRef.current = next;
        setCurrentTime(next);
      }

      if (next >= TOTAL_TIMELINE_SECONDS) {
        setIsPlaying(false);
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [ready, isPlaying, pausedExternally, reducedMotion, syncDomIndicators]);

  const seek = useCallback(
    (seconds: number, keepPaused?: boolean) => {
      const clamped = Math.max(0, Math.min(TOTAL_TIMELINE_SECONDS, seconds));
      timeRef.current = clamped;
      lastRenderTimeRef.current = clamped;
      lastWholeSecRef.current = -1;
      syncDomIndicators(clamped);
      setCurrentTime(clamped);
      if (keepPaused === true || clamped >= TOTAL_TIMELINE_SECONDS) {
        setIsPlaying(false);
      } else if (keepPaused === false && !reducedMotion) {
        setIsPlaying(true);
      }
    },
    [reducedMotion, syncDomIndicators],
  );

  const goToScene = useCallback(
    (sceneIndex: number) => {
      const idx = Math.max(0, Math.min(SCENE_CHAPTERS.length - 1, sceneIndex));
      const target = SCENE_CHAPTERS[idx].keyframeTime;
      seek(target);
    },
    [seek],
  );

  const play = useCallback(() => {
    if (reducedMotion) return;
    if (timeRef.current >= TOTAL_TIMELINE_SECONDS) {
      timeRef.current = 0;
      lastRenderTimeRef.current = 0;
      setCurrentTime(0);
    }
    setIsPlaying(true);
  }, [reducedMotion]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      pause();
    } else {
      play();
    }
  }, [isPlaying, pause, play]);

  const replay = useCallback(() => {
    timeRef.current = 0;
    lastRenderTimeRef.current = 0;
    lastWholeSecRef.current = -1;
    syncDomIndicators(0);
    setCurrentTime(0);
    setIsPlaying(!reducedMotion);
  }, [reducedMotion, syncDomIndicators]);

  const { activeScene, nextScene, dissolveProgress } = computeSceneStateAtTime(currentTime);
  const isCompleted = currentTime >= TOTAL_TIMELINE_SECONDS - 0.05;

  return {
    currentTime,
    activeScene,
    nextScene,
    dissolveProgress,
    isPlaying: isPlaying && !pausedExternally && !reducedMotion,
    isCompleted,
    play,
    pause,
    togglePlay,
    seek,
    goToScene,
    replay,
  };
}
