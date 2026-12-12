import { Volume2, VolumeX } from 'lucide-react';

interface AudioToggleProps {
  isPlaying: boolean;
  isAvailable: boolean;
  onToggle: () => void;
}

export function AudioToggle({ isPlaying, isAvailable, onToggle }: AudioToggleProps) {
  if (!isAvailable) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isPlaying ? 'Senyapkan muzik latar' : 'Mainkan muzik latar'}
      title={isPlaying ? 'Senyapkan muzik' : 'Mainkan muzik'}
      className="focus-ring pointer-events-auto flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-full px-2 text-plum transition hover:bg-plum/10 active:scale-95 cursor-pointer"
    >
      {isPlaying ? (
        <>
          <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
            <span className="eq-bar w-[2px] h-full rounded-full bg-plum" />
            <span className="eq-bar w-[2px] h-full rounded-full bg-plum" />
            <span className="eq-bar w-[2px] h-full rounded-full bg-plum" />
          </span>
          <Volume2 className="w-4 h-4" aria-hidden="true" />
        </>
      ) : (
        <VolumeX className="w-4 h-4" aria-hidden="true" />
      )}
    </button>
  );
}
