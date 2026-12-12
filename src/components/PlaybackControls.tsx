import { useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { SCENE_CHAPTERS, TOTAL_TIMELINE_SECONDS } from '../types/stage';
import { AudioToggle } from './AudioToggle';

interface PlaybackControlsProps {
  activeScene: number;
  currentTime: number;
  isPlaying: boolean;
  reducedMotion: boolean;
  progressFillRef: React.RefObject<HTMLDivElement | null>;
  sliderRef: React.RefObject<HTMLDivElement | null>;
  onTogglePlay: () => void;
  onSeek: (seconds: number, keepPaused?: boolean) => void;
  onGoToScene: (sceneIndex: number) => void;
  audioPlaying: boolean;
  audioAvailable: boolean;
  onToggleAudio: () => void;
}

export function PlaybackControls({
  activeScene,
  currentTime,
  isPlaying,
  reducedMotion,
  progressFillRef,
  sliderRef,
  onTogglePlay,
  onSeek,
  onGoToScene,
  audioPlaying,
  audioAvailable,
  onToggleAudio,
}: PlaybackControlsProps) {
  const draggingRef = useRef(false);
  const currentChapter = SCENE_CHAPTERS[activeScene] ?? SCENE_CHAPTERS[0];

  const seekAtClientX = useCallback(
    (clientX: number) => {
      const track = sliderRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      onSeek(ratio * TOTAL_TIMELINE_SECONDS);
    },
    [onSeek, sliderRef],
  );

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    let nextTime: number | null = null;
    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        nextTime = Math.min(TOTAL_TIMELINE_SECONDS, currentTime + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        nextTime = Math.max(0, currentTime - 1);
        break;
      case 'PageUp':
        nextTime = Math.min(TOTAL_TIMELINE_SECONDS, currentTime + 5);
        break;
      case 'PageDown':
        nextTime = Math.max(0, currentTime - 5);
        break;
      case 'Home':
        nextTime = 0;
        break;
      case 'End':
        nextTime = TOTAL_TIMELINE_SECONDS;
        break;
      default:
        break;
    }
    if (nextTime !== null) {
      e.preventDefault();
      onSeek(nextTime);
    }
  };

  return (
    <header className="frosted-chrome pointer-events-auto absolute top-0 left-0 right-0 z-30 flex items-center gap-2 border-b border-ui-border px-1 py-1">
      {!reducedMotion && (
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Jeda animasi' : 'Mainkan animasi'}
          title={isPlaying ? 'Jeda' : 'Main'}
          className="focus-ring flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-plum transition hover:bg-plum/10 active:scale-95 cursor-pointer"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
      )}

      <button
        type="button"
        onClick={() => onGoToScene(Math.max(0, activeScene - 1))}
        disabled={activeScene === 0}
        aria-label="Adegan sebelumnya"
        title="Adegan sebelumnya"
        className="focus-ring flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-charcoal transition hover:bg-plum/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      {/* Interactive Timeline Slider (>=44px touch height, >=3:1 track, chapter ticks, keyboard arrows) */}
      <div
        ref={sliderRef}
        role="slider"
        tabIndex={0}
        aria-label="Garis masa jemputan"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={TOTAL_TIMELINE_SECONDS}
        aria-valuenow={Math.round(currentTime)}
        aria-valuetext={`${Math.round(currentTime)} saat daripada ${TOTAL_TIMELINE_SECONDS} saat, ${currentChapter.label}`}
        onKeyDown={handleSliderKeyDown}
        onPointerDown={(e) => {
          draggingRef.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          seekAtClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          seekAtClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          draggingRef.current = false;
          e.currentTarget.releasePointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        className="focus-ring flex min-h-[44px] flex-1 min-w-0 flex-col justify-center gap-1.5 px-1 cursor-pointer"
      >
        <div className="flex w-full items-center justify-center overflow-hidden font-sans text-micro font-semibold text-plum">
          <span className="truncate whitespace-nowrap">
            {activeScene + 1}/6 · {currentChapter.label}
          </span>
        </div>
        <div className="relative h-1.5 w-full rounded-full bg-ui-border overflow-hidden">
          <div
            ref={progressFillRef}
            className="h-full w-full origin-left bg-plum"
            style={{ transform: 'scaleX(0)' }}
          />
          {SCENE_CHAPTERS.slice(1).map((ch) => (
            <span
              key={ch.id}
              aria-hidden="true"
              className="absolute top-0 bottom-0 w-[1.5px] bg-white/90"
              style={{ left: `${(ch.startTime / TOTAL_TIMELINE_SECONDS) * 100}%` }}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onGoToScene(Math.min(SCENE_CHAPTERS.length - 1, activeScene + 1))}
        disabled={activeScene === SCENE_CHAPTERS.length - 1}
        aria-label="Adegan seterusnya"
        title="Adegan seterusnya"
        className="focus-ring flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full text-charcoal transition hover:bg-plum/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      <AudioToggle
        isPlaying={audioPlaying}
        isAvailable={audioAvailable}
        onToggle={onToggleAudio}
      />
    </header>
  );
}
