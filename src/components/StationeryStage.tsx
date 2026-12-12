import { useEffect, useRef, useState } from 'react';
import { SCENE_ASSETS } from '../types/stage';

interface StationeryStageProps {
  activeScene: number;
  nextScene: number;
  dissolveProgress: number;
  isPlaying: boolean;
  reducedMotion: boolean;
  isExportMode?: boolean;
  onActiveLoaded?: () => void;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  speed: number;
  phase: number;
  color: string;
}

function createMotes(count: number): DustMote[] {
  const palette = [
    'rgba(197, 155, 72, 0.42)',
    'rgba(216, 188, 122, 0.36)',
    'rgba(159, 90, 123, 0.28)',
  ];
  const motes: DustMote[] = [];
  for (let i = 0; i < count; i++) {
    const s1 = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
    const s2 = Math.sin((i + 17) * 93.9898 + 19.133) * 24634.6345;
    const rx = s1 - Math.floor(s1);
    const ry = s2 - Math.floor(s2);
    motes.push({
      x: rx,
      y: ry,
      r: 1.1 + (i % 3) * 0.7,
      speed: 0.012 + (i % 5) * 0.004,
      phase: rx * Math.PI * 2,
      color: palette[i % palette.length],
    });
  }
  return motes;
}

export function StationeryStage({
  activeScene,
  nextScene,
  dissolveProgress,
  isPlaying,
  reducedMotion,
  isExportMode = false,
  onActiveLoaded,
}: StationeryStageProps) {
  const [loadedMap, setLoadedMap] = useState<Record<number, boolean>>({});
  const [errorMap, setErrorMap] = useState<Record<number, boolean>>({});
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motesRef = useRef<DustMote[]>(createMotes(30));

  const currSrc = SCENE_ASSETS[activeScene] ?? SCENE_ASSETS[0];
  const nextSrc = SCENE_ASSETS[nextScene] ?? currSrc;
  const showNext = dissolveProgress > 0.001 && nextScene !== activeScene;
  const activeReady = Boolean(loadedMap[activeScene]);
  const activeFailed = Boolean(errorMap[activeScene]);

  // Prefetch ONLY the immediately upcoming scene once current scene is ready and actively playing
  useEffect(() => {
    if (isExportMode || reducedMotion || !isPlaying || !activeReady) return;
    const upcomingIndex = Math.min(SCENE_ASSETS.length - 1, activeScene + 1);
    if (upcomingIndex === activeScene || loadedMap[upcomingIndex] || errorMap[upcomingIndex]) return;
    const img = new Image();
    img.src = SCENE_ASSETS[upcomingIndex];
    img.onload = () => {
      setLoadedMap((prev) => (prev[upcomingIndex] ? prev : { ...prev, [upcomingIndex]: true }));
    };
    img.onerror = () => {
      setErrorMap((prev) => (prev[upcomingIndex] ? prev : { ...prev, [upcomingIndex]: true }));
    };
  }, [activeScene, activeReady, isPlaying, reducedMotion, isExportMode, loadedMap, errorMap]);

  // Demand-driven 2D dust motes: zero GPU/CPU work when paused, hidden, reduced-motion, or exporting
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || isExportMode || reducedMotion || !isPlaying) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const syncSize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = parent.clientWidth || 390;
      const h = parent.clientHeight || 844;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
    };

    syncSize();

    const drawFrame = (now: number) => {
      if (document.hidden) {
        lastTs = now;
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      syncSize();
      const dt = Math.min((now - lastTs) / 1000, 0.08);
      lastTs = now;
      elapsed += dt;

      const w = canvas.width;
      const h = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      ctx.clearRect(0, 0, w, h);
      for (const m of motesRef.current) {
        const yFrac = (((m.y - elapsed * m.speed) % 1) + 1) % 1;
        const xFrac = m.x + Math.sin(elapsed * 0.65 + m.phase) * 0.018;
        const px = xFrac * w;
        const py = yFrac * h;
        const edgeFade = Math.min(1, Math.min(yFrac, 1 - yFrac) * 6);
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 1.6 + m.phase);
        ctx.globalAlpha = edgeFade * twinkle;
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(px, py, m.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [isPlaying, reducedMotion, isExportMode]);

  const handleImageLoad = (idx: number) => {
    setLoadedMap((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
    if (idx === activeScene) {
      onActiveLoaded?.();
    }
  };

  const handleImageError = (idx: number) => {
    setErrorMap((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
    if (idx === activeScene) {
      // Unblock overlays and controls on ivory cotton paper fallback if an image fails to load
      onActiveLoaded?.();
    }
  };

  const activeScale = isExportMode || reducedMotion ? 1 : isPlaying ? 1.025 : 1.01;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-card-bg select-none">
      {/* Loading state while active scene WebP decodes */}
      {!activeReady && !activeFailed && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-card-bg px-6 text-center"
        >
          <div className="h-8 w-8 rounded-full border-2 border-plum/30 border-t-plum animate-spin motion-reduce:animate-none" />
          <p className="mt-3 mb-0 font-serif-card text-subhead text-plum">
            Memuatkan kad jemputan...
          </p>
        </div>
      )}

      {/* Current Scene Backdrop (hidden safely if failed so plain #FAF9F7 paper remains legible) */}
      {!activeFailed && (
        <img
          src={currSrc}
          alt=""
          aria-hidden="true"
          decoding="async"
          fetchPriority={activeScene === 0 ? 'high' : 'auto'}
          onLoad={() => handleImageLoad(activeScene)}
          onError={() => handleImageError(activeScene)}
          className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-1000 ease-out motion-reduce:transition-none"
          style={{
            transform: `scale(${activeScale})`,
            opacity: showNext ? 1 - dissolveProgress * 0.25 : 1,
          }}
        />
      )}

      {/* Incoming Watercolor Cross-Dissolve Scene */}
      {showNext && !errorMap[nextScene] && (
        <img
          src={nextSrc}
          alt=""
          aria-hidden="true"
          decoding="async"
          onLoad={() => handleImageLoad(nextScene)}
          onError={() => handleImageError(nextScene)}
          className="absolute inset-0 h-full w-full object-cover object-center"
          style={{
            opacity: dissolveProgress,
            transform:
              isExportMode || reducedMotion
                ? 'scale(1)'
                : `scale(${1.02 - dissolveProgress * 0.015})`,
          }}
        />
      )}

      {/* Subtle Satin Ribbon Specular Sheen */}
      {!isExportMode && !reducedMotion && !activeFailed && (
        <div
          aria-hidden="true"
          className={`scene-sheen absolute -inset-x-1/2 -inset-y-1/4 ${
            isPlaying ? '' : 'scene-sheen-paused opacity-0'
          }`}
        />
      )}

      {/* Demand-Driven Gold Dust Canvas */}
      {!isExportMode && !reducedMotion && (
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      )}
    </div>
  );
}
