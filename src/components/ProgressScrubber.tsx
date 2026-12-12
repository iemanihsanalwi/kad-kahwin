import { useCallback, useRef } from 'react';
import { TOTAL_TIMELINE_SECONDS } from '../types/stage';

interface ProgressScrubberProps {
  barRef: React.RefObject<HTMLDivElement | null>;
  onSeek: (seconds: number) => void;
}

export function ProgressScrubber({ barRef, onSeek }: ProgressScrubberProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const seekAtClientX = useCallback(
    (clientX: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      onSeek(ratio * TOTAL_TIMELINE_SECONDS);
    },
    [onSeek],
  );

  return (
    <div
      ref={trackRef}
      role="slider"
      aria-label="Garis masa jemputan"
      aria-valuemin={0}
      aria-valuemax={TOTAL_TIMELINE_SECONDS}
      tabIndex={0}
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
      className="pointer-events-auto absolute top-0 left-0 right-0 z-30 h-4 cursor-pointer"
    >
      <div className="h-[3px] w-full bg-[#6D1D46]/15 overflow-hidden">
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-[#6D1D46]"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  );
}
