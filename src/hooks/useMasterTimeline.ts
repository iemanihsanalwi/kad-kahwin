import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { TOTAL_TIMELINE_SECONDS, type StageMotionState } from '../types/stage';

interface UseMasterTimelineOptions {
  containerRef: React.RefObject<HTMLDivElement | null>;
  motionStateRef: React.MutableRefObject<StageMotionState>;
  progressBarRef?: React.RefObject<HTMLDivElement | null>;
  autoPlay?: boolean;
  ready?: boolean;
  onCompleteChange?: (completed: boolean) => void;
}

export interface MasterTimelineControls {
  seek: (seconds: number, paused?: boolean) => void;
  replay: () => void;
  pause: () => void;
  play: () => void;
  getTime: () => number;
}

const DISSOLVE_WINDOWS: ReadonlyArray<{ start: number; end: number; from: number; to: number }> = [
  { start: 5.0, end: 6.0, from: 0, to: 1 },
  { start: 13.0, end: 14.0, from: 1, to: 2 },
  { start: 21.0, end: 22.0, from: 2, to: 3 },
  { start: 29.0, end: 30.0, from: 3, to: 4 },
  { start: 37.0, end: 38.0, from: 4, to: 5 },
];

function sineInOut(t: number): number {
  return 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)));
}

export function syncShaderStateFromTime(t: number, motion: StageMotionState): void {
  for (const w of DISSOLVE_WINDOWS) {
    if (t >= w.start && t < w.end) {
      motion.sceneIndex = w.from;
      motion.nextSceneIndex = w.to;
      motion.dissolveProgress = sineInOut((t - w.start) / (w.end - w.start));
      return;
    }
  }

  let idx = 5;
  if (t < 5.0) idx = 0;
  else if (t < 13.0) idx = 1;
  else if (t < 21.0) idx = 2;
  else if (t < 29.0) idx = 3;
  else if (t < 37.0) idx = 4;

  motion.sceneIndex = idx;
  motion.nextSceneIndex = Math.min(5, idx + 1);
  motion.dissolveProgress = 0;
}

export function useMasterTimeline({
  containerRef,
  motionStateRef,
  progressBarRef,
  autoPlay = true,
  ready = true,
  onCompleteChange,
}: UseMasterTimelineOptions): MasterTimelineControls {
  const tlRef = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root || !ready) return;

    const motion = motionStateRef.current;

    const ctx = gsap.context(() => {
      const q = gsap.utils.selector(root);

      const scenes = [0, 1, 2, 3, 4, 5]
        .map((i) => q(`[data-scene="${i}"]`)[0])
        .filter((el): el is HTMLElement => Boolean(el));

      const s0Els = q('[data-s0-el]');
      const s1Els = q('[data-s1-el]');
      const s2Els = q('[data-s2-el]');
      const s2Pill = q('[data-s2-pill]');
      const s3Els = q('[data-s3-el]');
      const s3Line = q('[data-s3-line]');
      const s4Card = q('[data-s4-card]');
      const s4Els = q('[data-s4-el]');
      const s4Cta = q('[data-s4-cta]');
      const s5Els = q('[data-s5-el]');
      const s5Lines = q('[data-s5-line]');
      const s5Sig = q('[data-s5-sig]');
      const s5Replay = q('[data-s5-replay]');

      const allFadeEls = [
        ...s0Els,
        ...s1Els,
        ...s2Els,
        ...s3Els,
        ...s4Card,
        ...s4Els,
        ...s4Cta,
        ...s5Els,
        ...s5Lines,
        ...s5Sig,
        ...s5Replay,
      ];

      const allScaleLines = [...s2Pill, ...s3Line];

      if (scenes.length > 0) gsap.set(scenes, { autoAlpha: 0 });
      if (allFadeEls.length > 0) gsap.set(allFadeEls, { autoAlpha: 0, y: 12 });
      if (allScaleLines.length > 0) gsap.set(allScaleLines, { autoAlpha: 0, scaleX: 0 });

      const tl = gsap.timeline({
        paused: !autoPlay,
        defaults: { ease: 'power2.out' },
        onUpdate: () => {
          const t = tl.time();
          syncShaderStateFromTime(t, motion);
          if (progressBarRef?.current) {
            progressBarRef.current.style.transform = `scaleX(${Math.min(1, t / TOTAL_TIMELINE_SECONDS)})`;
          }
          onCompleteChange?.(t >= TOTAL_TIMELINE_SECONDS - 0.05);
        },
        onComplete: () => {
          syncShaderStateFromTime(TOTAL_TIMELINE_SECONDS, motion);
          onCompleteChange?.(true);
        },
      });

      // ================================================================
      // SCENE 0 (0.0s – 6.0s): Closed Envelope Intro
      // ================================================================
      tl.set(motion, { cameraZ: 5.2 }, 0);
      if (scenes[0]) tl.set(scenes[0], { autoAlpha: 1 }, 0);
      tl.to(motion, { cameraZ: 4.75, duration: 5.2, ease: 'power1.inOut' }, 0);

      if (s0Els.length > 0) {
        tl.to(s0Els, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.15 }, 0.75);
        tl.to(s0Els, { autoAlpha: 0, y: -8, duration: 0.65, ease: 'power2.in' }, 4.75);
      }
      if (scenes[0]) tl.set(scenes[0], { autoAlpha: 0 }, 5.5);

      // ================================================================
      // SCENE 1 (6.0s – 14.0s): Main Cover Reveal
      // ================================================================
      tl.set(motion, { cameraZ: 5.0 }, 5.98);
      if (scenes[1]) tl.set(scenes[1], { autoAlpha: 1 }, 6.0);
      tl.to(motion, { cameraZ: 4.88, duration: 7.5, ease: 'sine.inOut' }, 6.0);

      if (s1Els.length > 0) {
        tl.to(s1Els, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.28 }, 6.2);
        tl.to(s1Els, { autoAlpha: 0, y: -6, duration: 0.7, ease: 'power2.in' }, 12.8);
      }
      if (scenes[1]) tl.set(scenes[1], { autoAlpha: 0 }, 13.6);

      // ================================================================
      // SCENE 2 (14.0s – 22.0s): Greeting, Parents & Guest Pill
      // ================================================================
      tl.set(motion, { cameraZ: 5.05 }, 13.98);
      if (scenes[2]) tl.set(scenes[2], { autoAlpha: 1 }, 14.0);
      tl.to(motion, { cameraZ: 4.90, duration: 7.5, ease: 'sine.inOut' }, 14.0);

      if (s2Els[0]) tl.to(s2Els[0], { autoAlpha: 1, y: 0, duration: 0.8 }, 14.2);
      if (s2Els[1]) tl.to(s2Els[1], { autoAlpha: 1, y: 0, duration: 0.85 }, 14.6);
      if (s2Els[2]) tl.to(s2Els[2], { autoAlpha: 1, y: 0, duration: 0.75 }, 15.05);
      if (s2Pill.length > 0) tl.to(s2Pill, { autoAlpha: 1, scaleX: 1, duration: 0.75, ease: 'power3.out' }, 15.45);
      if (s2Els[3]) tl.to(s2Els[3], { autoAlpha: 1, y: 0, duration: 0.75 }, 15.85);

      const s2Exit = [...s2Els, ...s2Pill];
      if (s2Exit.length > 0) {
        tl.to(s2Exit, { autoAlpha: 0, y: -6, duration: 0.7, ease: 'power2.in' }, 20.8);
      }
      if (scenes[2]) tl.set(scenes[2], { autoAlpha: 0 }, 21.6);

      // ================================================================
      // SCENE 3 (22.0s – 30.0s): Bride & Groom Full Names
      // ================================================================
      tl.set(motion, { cameraZ: 5.05 }, 21.98);
      if (scenes[3]) tl.set(scenes[3], { autoAlpha: 1 }, 22.0);
      tl.to(motion, { cameraZ: 4.84, duration: 7.5, ease: 'sine.inOut' }, 22.0);

      if (s3Els[0]) tl.to(s3Els[0], { autoAlpha: 1, y: 0, duration: 0.9 }, 22.25);
      if (s3Els[1]) tl.to(s3Els[1], { autoAlpha: 1, y: 0, duration: 0.75 }, 22.75);
      if (s3Els[2]) tl.to(s3Els[2], { autoAlpha: 1, y: 0, duration: 0.9 }, 23.15);
      if (s3Line.length > 0) tl.to(s3Line, { autoAlpha: 1, scaleX: 1, duration: 0.65 }, 23.65);
      if (s3Els[3]) tl.to(s3Els[3], { autoAlpha: 1, y: 0, duration: 0.75 }, 23.95);

      const s3Exit = [...s3Els, ...s3Line];
      if (s3Exit.length > 0) {
        tl.to(s3Exit, { autoAlpha: 0, y: -6, duration: 0.7, ease: 'power2.in' }, 28.8);
      }
      if (scenes[3]) tl.set(scenes[3], { autoAlpha: 0 }, 29.6);

      // ================================================================
      // SCENE 4 (30.0s – 38.0s): Info Card, Venue & Scannable QR
      // ================================================================
      tl.set(motion, { cameraZ: 5.02 }, 29.98);
      if (scenes[4]) tl.set(scenes[4], { autoAlpha: 1 }, 30.0);
      tl.to(motion, { cameraZ: 4.92, duration: 7.5, ease: 'sine.inOut' }, 30.0);

      if (s4Card.length > 0) tl.to(s4Card, { autoAlpha: 1, y: 0, duration: 0.95 }, 30.2);
      if (s4Els.length > 0) tl.to(s4Els, { autoAlpha: 1, y: 0, duration: 0.8 }, 30.85);
      if (s4Cta.length > 0) tl.to(s4Cta, { autoAlpha: 1, y: 0, duration: 0.7 }, 31.3);

      const s4Exit = [...s4Card, ...s4Els, ...s4Cta];
      if (s4Exit.length > 0) {
        tl.to(s4Exit, { autoAlpha: 0, y: -6, duration: 0.7, ease: 'power2.in' }, 36.8);
      }
      if (scenes[4]) tl.set(scenes[4], { autoAlpha: 0 }, 37.6);

      // ================================================================
      // SCENE 5 (38.0s – 45.0s): Quranic Verse & Closing Doa
      // ================================================================
      tl.set(motion, { cameraZ: 5.04 }, 37.98);
      if (scenes[5]) tl.set(scenes[5], { autoAlpha: 1 }, 38.0);
      tl.to(motion, { cameraZ: 4.88, duration: 7.0, ease: 'sine.inOut' }, 38.0);

      if (s5Els.length > 0) tl.to(s5Els, { autoAlpha: 1, y: 0, duration: 0.85, stagger: 0.22 }, 38.2);
      if (s5Lines.length > 0) tl.to(s5Lines, { autoAlpha: 1, y: 0, duration: 0.75, stagger: 0.32 }, 38.9);
      if (s5Sig.length > 0) tl.to(s5Sig, { autoAlpha: 1, y: 0, duration: 0.9 }, 41.6);
      if (s5Replay.length > 0) tl.to(s5Replay, { autoAlpha: 1, y: 0, duration: 0.6 }, 44.3);

      tl.to({}, { duration: 0.1 }, TOTAL_TIMELINE_SECONDS - 0.1);

      syncShaderStateFromTime(tl.time(), motion);
      tlRef.current = tl;
    }, containerRef);

    return () => {
      tlRef.current = null;
      ctx.revert();
    };
  }, [containerRef, motionStateRef, progressBarRef, autoPlay, ready, onCompleteChange]);

  const seek = useCallback(
    (seconds: number, paused?: boolean) => {
      const tl = tlRef.current;
      if (!tl) return;
      const clamped = Math.max(0, Math.min(TOTAL_TIMELINE_SECONDS, seconds));
      tl.seek(clamped, false);
      syncShaderStateFromTime(clamped, motionStateRef.current);
      if (progressBarRef?.current) {
        progressBarRef.current.style.transform = `scaleX(${Math.min(1, clamped / TOTAL_TIMELINE_SECONDS)})`;
      }
      if (paused === true) {
        tl.pause();
      } else if (paused === false) {
        tl.play();
      }
    },
    [motionStateRef, progressBarRef],
  );

  const replay = useCallback(() => {
    const tl = tlRef.current;
    if (!tl) return;
    onCompleteChange?.(false);
    syncShaderStateFromTime(0, motionStateRef.current);
    tl.restart();
  }, [motionStateRef, onCompleteChange]);

  const pause = useCallback(() => {
    tlRef.current?.pause();
  }, []);

  const play = useCallback(() => {
    tlRef.current?.play();
  }, []);

  const getTime = useCallback(() => {
    return tlRef.current?.time() ?? 0;
  }, []);

  return { seek, replay, pause, play, getTime };
}
