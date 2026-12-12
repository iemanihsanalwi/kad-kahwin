import { CalendarDays, Gift, MapPin, MessageCircleHeart, Phone } from 'lucide-react';

export type DockTabId = 'lokasi' | 'aturcara' | 'rsvp' | 'salamkaut' | 'hubungi';

interface BottomDockProps {
  activeTab: DockTabId | null;
  onSelectTab: (tab: DockTabId) => void;
}

const DOCK_ITEMS: ReadonlyArray<{
  id: DockTabId;
  label: string;
  Icon: typeof MapPin;
}> = [
  { id: 'lokasi', label: 'Lokasi', Icon: MapPin },
  { id: 'aturcara', label: 'Atur Cara', Icon: CalendarDays },
  { id: 'rsvp', label: 'RSVP', Icon: MessageCircleHeart },
  { id: 'salamkaut', label: 'Salam Kaut', Icon: Gift },
  { id: 'hubungi', label: 'Hubungi', Icon: Phone },
];

export function BottomDock({ activeTab, onSelectTab }: BottomDockProps) {
  return (
    <nav
      aria-label="Menu navigasi kad jemputan"
      className="frosted-chrome pointer-events-auto absolute bottom-0 left-0 right-0 z-40 border-t px-1.5 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-5 gap-1">
        {DOCK_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-pressed={isActive}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 px-1 font-sans-ui text-[10px] font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-[#6D1D46] text-white font-semibold shadow-[0_2px_8px_rgba(109,29,70,0.28)]'
                  : 'text-[#2B2B2B] hover:bg-[#6D1D46]/8'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
