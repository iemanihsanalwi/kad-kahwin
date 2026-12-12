import { Volume2, VolumeX } from 'lucide-react';

interface AudioToggleProps {
  isPlaying: boolean;
  isMuted: boolean;
  isAvailable: boolean;
  onToggle: () => void;
}

export function AudioToggle({ isPlaying, isMuted, isAvailable, onToggle }: AudioToggleProps) {
  if (!isAvailable) return null;

  const active = isPlaying && !isMuted;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={active ? 'Senyapkan muzik latar' : 'Mainkan muzik latar'}
      title={active ? 'Senyapkan muzik' : 'Mainkan muzik'}
      className="frosted-chrome pointer-events-auto absolute top-4 right-3.5 z-30 flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-[#6D1D46] shadow-[0_4px_14px_rgba(34,24,28,0.12)] transition hover:brightness-95 active:scale-95 cursor-pointer"
    >
      {active ? (
        <>
          <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
            <span className="eq-bar w-[2px] h-full rounded-full bg-[#6D1D46]" />
            <span className="eq-bar w-[2px] h-full rounded-full bg-[#6D1D46]" />
            <span className="eq-bar w-[2px] h-full rounded-full bg-[#6D1D46]" />
          </span>
          <Volume2 className="w-3.5 h-3.5" />
        </>
      ) : (
        <VolumeX className="w-3.5 h-3.5 opacity-75" />
      )}
    </button>
  );
}
