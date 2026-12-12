import { CalendarDays, Gift, MapPin, MessageCircleHeart, Phone } from 'lucide-react';

export type DockTabId = 'lokasi' | 'aturcara' | 'rsvp' | 'salamkaut' | 'hubungi';

interface BottomDockProps {
  activeTab: DockTabId | null;
  onSelectTab: (tab: DockTabId) => void;
  setTabRef: (tab: DockTabId, el: HTMLButtonElement | null) => void;
}

const DOCK_ITEMS: ReadonlyArray<{
  id: DockTabId;
  label: string;
  Icon: typeof MapPin;
}> = [
  { id: 'lokasi', label: 'Lokasi', Icon: MapPin },
  { id: 'aturcara', label: 'Jadual', Icon: CalendarDays },
  { id: 'rsvp', label: 'RSVP', Icon: MessageCircleHeart },
  { id: 'salamkaut', label: 'Hadiah', Icon: Gift },
  { id: 'hubungi', label: 'Hubungi', Icon: Phone },
];

export function BottomDock({ activeTab, onSelectTab, setTabRef }: BottomDockProps) {
  return (
    <nav
      id="bottom-dock-nav"
      aria-label="Menu navigasi kad jemputan"
      className="frosted-chrome pointer-events-auto absolute bottom-0 left-0 right-0 z-40 border-t border-ui-border px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))]"
    >
      <div className="grid grid-cols-5 gap-2">
        {DOCK_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              id={`dock-tab-${id}`}
              ref={(el) => setTabRef(id, el)}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-haspopup="dialog"
              aria-expanded={isActive}
              aria-controls={isActive ? 'dock-drawer-panel' : undefined}
              className={`focus-ring flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-lg px-0.5 py-1.5 font-sans text-micro transition cursor-pointer ${
                isActive
                  ? 'bg-plum text-white font-semibold shadow-[0_2px_8px_rgba(109,29,70,0.28)]'
                  : 'text-charcoal font-medium hover:bg-plum/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap leading-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
