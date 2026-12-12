import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  MapPin,
  MessageCircle,
  Navigation,
  PhoneCall,
  Send,
  X,
} from 'lucide-react';
import type { WeddingConfig } from '../types/config';
import type { DockTabId } from './BottomDock';
import { generateQrSvgSafe } from '../lib/qr';

interface DockDrawersProps {
  activeTab: DockTabId | null;
  config: WeddingConfig;
  onClose: () => void;
  restoreFocusTo: () => void;
}

const DRAWER_TITLES: Record<DockTabId, string> = {
  lokasi: 'Lokasi Majlis',
  aturcara: 'Jadual & Kod Pakaian',
  rsvp: 'Pengesahan Kehadiran',
  salamkaut: 'Salam Kaut & Cadangan Hadiah',
  hubungi: 'Hubungi Keluarga',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'textarea:not([disabled])',
  'select:not([disabled])',
  'iframe',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

export function DockDrawers({
  activeTab,
  config,
  onClose,
  restoreFocusTo,
}: DockDrawersProps) {
  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<'Hadir' | 'Tidak Hadir'>('Hadir');
  const [pax, setPax] = useState(2);
  const [ucapan, setUcapan] = useState('');
  const [recipientWa, setRecipientWa] = useState(
    () => config.contacts[1]?.whatsapp || config.contacts[0]?.whatsapp || '',
  );
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevTabRef = useRef<DockTabId | null>(null);

  const qrResult = useMemo(
    () =>
      generateQrSvgSafe(config.event.locationUrl, {
        ecc: 'M',
        quietZone: 2,
        color: '#000000',
        bg: '#FFFFFF',
      }),
    [config.event.locationUrl],
  );

  // Sync default WhatsApp recipient when config loads
  useEffect(() => {
    if (!config.contacts.some((c) => c.whatsapp === recipientWa)) {
      setRecipientWa(config.contacts[1]?.whatsapp || config.contacts[0]?.whatsapp || '');
    }
  }, [config.contacts, recipientWa]);

  // Manage modal focus lifecycle: move focus into dialog on open and on direct tab switch, restore on close
  useEffect(() => {
    if (activeTab && prevTabRef.current !== activeTab) {
      window.requestAnimationFrame(() => {
        closeBtnRef.current?.focus({ preventScroll: true });
      });
    } else if (!activeTab && prevTabRef.current) {
      window.requestAnimationFrame(() => {
        restoreFocusTo();
      });
    }
    prevTabRef.current = activeTab;
  }, [activeTab, restoreFocusTo]);

  // Keyboard Escape close + Tab/Shift+Tab focus trap
  useEffect(() => {
    if (!activeTab) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
      ).filter((el) => el.offsetParent !== null || el === document.activeElement);

      if (focusables.length === 0) {
        e.preventDefault();
        panelRef.current.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  const buildWhatsappHref = () => {
    const cleanName = guestName.trim() || 'Tetamu Jemputan';
    const lines = [
      `Assalamualaikum, saya *${cleanName}* ingin mengesahkan kehadiran ke Majlis ${config.event.title} ${config.couple.shortName1} & ${config.couple.shortName2}:`,
      `- Status: *${attendance}*`,
      ...(attendance === 'Hadir' ? [`- Bilangan Tetamu: *${pax} orang*`] : []),
      ...(ucapan.trim() ? [`- Ucapan: ${ucapan.trim()}`] : []),
    ];
    return `https://wa.me/${recipientWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(config.salamKaut.accountNumber);
      setCopyStatus('copied');
      window.setTimeout(() => setCopyStatus('idle'), 2500);
    } catch {
      try {
        const temp = document.createElement('textarea');
        temp.value = config.salamKaut.accountNumber;
        temp.setAttribute('readonly', '');
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(temp);
        setCopyStatus(ok ? 'copied' : 'error');
        if (ok) window.setTimeout(() => setCopyStatus('idle'), 2500);
      } catch {
        setCopyStatus('error');
      }
    }
  };

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex flex-col justify-end bg-black/35 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        id="dock-drawer-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dock-drawer-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[82%] mb-[calc(var(--dock-height)+env(safe-area-inset-bottom))] rounded-t-2xl border-t border-ui-border bg-card-bg text-charcoal shadow-[0_-12px_32px_rgba(34,24,28,0.18)] flex flex-col overflow-hidden outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-studio-border bg-white/85 px-4 py-3">
          <div>
            <h2 id="dock-drawer-title" className="m-0 font-serif-card text-title font-bold text-plum">
              {DRAWER_TITLES[activeTab]}
            </h2>
            <p className="m-0 font-sans text-micro text-muted">
              {config.couple.shortName1} &amp; {config.couple.shortName2} · {config.event.frontDate}
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="focus-ring flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-ui-border bg-white text-charcoal transition hover:bg-plum/10 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="drawer-scroll overflow-y-auto px-4 py-4 space-y-4">
          {activeTab === 'lokasi' && (
            <>
              <div className="relative h-44 w-full overflow-hidden rounded-xl border border-ui-border bg-white">
                {/* Styled fallback visible while map loads or if embed is blocked */}
                <div className="absolute inset-0 flex flex-col items-center justify-center px-4 text-center bg-card-bg">
                  <MapPin className="w-6 h-6 text-plum mb-1.5" aria-hidden="true" />
                  <div className="font-serif-card text-subhead font-bold text-charcoal">
                    {config.event.venueName}
                  </div>
                  <p className="mt-1 mb-0 font-body-card text-caption text-muted max-w-[260px]">
                    Gunakan butang Google Maps atau Waze di bawah jika peta interaktif tidak dipaparkan.
                  </p>
                </div>
                <iframe
                  title={`Peta Lokasi ${config.event.venueName}`}
                  src={config.event.googleMapsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="relative z-10 h-full w-full border-0"
                />
              </div>

              <div className="rounded-xl border border-ui-border bg-white p-3.5">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-plum mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="font-serif-card text-subhead font-bold text-charcoal">
                      {config.event.venueName}
                    </div>
                    <p className="mt-0.5 mb-0 font-body-card text-caption text-muted">
                      {config.event.venueAddress}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={config.event.locationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Buka Google Maps di tab baharu"
                    className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-plum px-3 font-sans text-caption font-semibold text-white transition hover:brightness-110"
                  >
                    <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Google Maps</span>
                  </a>
                  <a
                    href={config.event.wazeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Buka Waze di tab baharu"
                    className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-plum bg-white px-3 font-sans text-caption font-semibold text-plum transition hover:bg-plum/5"
                  >
                    <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Waze</span>
                  </a>
                </div>
              </div>

              <div className="rounded-xl bg-plum p-3.5 text-white flex items-center gap-3.5">
                <div className="h-[82px] w-[82px] shrink-0 rounded-[4px] bg-white p-1.5 flex items-center justify-center">
                  {qrResult.svg ? (
                    <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: qrResult.svg }} />
                  ) : (
                    <span className="font-sans text-micro text-plum">QR tidak sah</span>
                  )}
                </div>
                <div>
                  <div className="font-serif-card italic text-subhead font-medium">
                    Imbas Lokasi Majlis
                  </div>
                  <p className="mt-1 mb-0 font-body-card text-micro text-white/90">
                    Imbas kod QR ini menggunakan kamera telefon untuk terus ke lokasi majlis di Google Maps.
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'aturcara' && (
            <>
              <div className="rounded-xl border border-ui-border bg-white p-3.5 space-y-3">
                <div className="font-sans text-micro font-semibold text-plum">
                  Jadual Majlis · {config.event.backDate}
                </div>
                {config.schedule.length === 0 ? (
                  <p className="m-0 font-body-card text-caption text-muted">
                    Tiada atur cara tersenarai buat masa ini.
                  </p>
                ) : (
                  config.schedule.map((item) => (
                    <div
                      key={item.time}
                      className="flex items-start gap-3 border-t border-studio-border pt-2.5 first:border-t-0 first:pt-0"
                    >
                      <span className="shrink-0 rounded-full bg-plum/10 px-2.5 py-1 font-sans text-micro font-semibold text-plum">
                        {item.time}
                      </span>
                      <div>
                        <div className="font-serif-card text-subhead font-bold text-charcoal">
                          {item.title}
                        </div>
                        <p className="m-0 font-body-card text-caption text-muted">
                          {item.note}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-ui-border bg-white p-3.5">
                <div className="font-sans text-micro font-semibold text-olive">
                  Tema &amp; Kod Pakaian
                </div>
                <p className="mt-1 mb-3 font-body-card text-caption text-charcoal">
                  {config.dressCode.note}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {config.dressCode.swatches.map((swatch) => (
                    <div key={swatch.hex} className="flex flex-col items-center gap-1.5">
                      <span
                        className="h-10 w-full rounded-lg border border-ui-border"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="font-sans text-micro font-medium text-charcoal text-center">
                        {swatch.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'rsvp' && (
            <div className="rounded-xl border border-ui-border bg-white p-3.5 space-y-3.5">
              <div>
                <label
                  htmlFor="rsvp-guest-name"
                  className="block font-sans text-micro font-semibold text-charcoal mb-1"
                >
                  Nama Tetamu
                </label>
                <input
                  id="rsvp-guest-name"
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Encik Ahmad & Keluarga"
                  className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-card-bg px-3 py-2 font-body-card text-ui text-charcoal placeholder:text-placeholder focus:border-plum"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['Hadir', 'Tidak Hadir'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={attendance === status}
                    onClick={() => setAttendance(status)}
                    className={`focus-ring min-h-[44px] rounded-lg border font-sans text-caption font-semibold transition cursor-pointer ${
                      attendance === status
                        ? 'border-plum bg-plum text-white'
                        : 'border-ui-border bg-card-bg text-charcoal'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              {attendance === 'Hadir' && (
                <div>
                  <span
                    id="rsvp-pax-label"
                    className="block font-sans text-micro font-semibold text-charcoal mb-1.5"
                  >
                    Bilangan Tetamu
                  </span>
                  <div role="group" aria-labelledby="rsvp-pax-label" className="grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        aria-pressed={pax === num}
                        onClick={() => setPax(num)}
                        className={`focus-ring min-h-[44px] rounded-lg border font-sans text-ui font-semibold transition cursor-pointer ${
                          pax === num
                            ? 'border-olive bg-olive text-white'
                            : 'border-ui-border bg-card-bg text-charcoal'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="rsvp-ucapan"
                  className="block font-sans text-micro font-semibold text-charcoal mb-1"
                >
                  Ucapan Ringkas
                </label>
                <textarea
                  id="rsvp-ucapan"
                  rows={2}
                  value={ucapan}
                  onChange={(e) => setUcapan(e.target.value)}
                  placeholder="Selamat pengantin baru, semoga kekal bahagia hingga ke Jannah."
                  className="focus-ring min-h-[56px] w-full rounded-lg border border-ui-border bg-card-bg px-3 py-2 font-body-card text-caption text-charcoal placeholder:text-placeholder focus:border-plum"
                />
              </div>

              <div>
                <span
                  id="rsvp-recipient-label"
                  className="block font-sans text-micro font-semibold text-charcoal mb-1.5"
                >
                  Hantar Kepada (WhatsApp)
                </span>
                {config.contacts.length === 0 ? (
                  <p className="m-0 font-body-card text-caption text-muted">
                    Tiada kenalan dikonfigurasikan.
                  </p>
                ) : (
                  <div
                    role="group"
                    aria-labelledby="rsvp-recipient-label"
                    className="grid grid-cols-1 gap-2"
                  >
                    {config.contacts.map((person) => (
                      <button
                        key={person.whatsapp}
                        type="button"
                        aria-pressed={recipientWa === person.whatsapp}
                        onClick={() => setRecipientWa(person.whatsapp)}
                        className={`focus-ring min-h-[44px] rounded-lg border px-3 py-2 text-left font-sans text-caption font-semibold transition cursor-pointer ${
                          recipientWa === person.whatsapp
                            ? 'border-plum bg-plum/10 text-plum'
                            : 'border-ui-border bg-card-bg text-charcoal'
                        }`}
                      >
                        {person.name} · {person.phone}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <a
                href={buildWhatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Hantar RSVP melalui WhatsApp di tab baharu"
                className="focus-ring flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-plum px-4 font-sans text-caption font-semibold text-white shadow-[0_4px_12px_rgba(109,29,70,0.25)] transition hover:brightness-110"
              >
                <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Hantar RSVP melalui WhatsApp</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}

          {activeTab === 'salamkaut' && (
            <>
              <div className="rounded-xl bg-plum p-4 text-white shadow-[0_8px_20px_rgba(109,29,70,0.22)]">
                <div className="font-sans text-micro font-semibold text-white/85">
                  {config.salamKaut.bankName}
                </div>
                <div className="mt-1 font-serif-card text-title font-bold tracking-[0.04em]">
                  {config.salamKaut.accountNumber}
                </div>
                <div className="mt-0.5 font-body-card text-caption text-white/90">
                  {config.salamKaut.accountHolder}
                </div>

                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="focus-ring mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-white px-4 font-sans text-micro font-semibold text-plum transition hover:bg-card-bg cursor-pointer"
                >
                  {copyStatus === 'copied' ? (
                    <>
                      <Check className="w-4 h-4 text-olive" aria-hidden="true" />
                      <span>Nombor Akaun Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" aria-hidden="true" />
                      <span>Salin Nombor Akaun</span>
                    </>
                  )}
                </button>

                <div role="status" aria-live="polite" aria-atomic="true" className="mt-2 font-sans text-micro text-white/90">
                  {copyStatus === 'copied' ? 'Nombor akaun berjaya disalin ke papan keratan.' : ''}
                </div>
                <div role="alert" aria-live="assertive" aria-atomic="true" className="font-sans text-micro text-white">
                  {copyStatus === 'error'
                    ? 'Tidak dapat menyalin secara automatik. Sila salin nombor di atas secara manual.'
                    : ''}
                </div>
              </div>

              <div className="rounded-xl border border-ui-border bg-white p-3.5 space-y-2.5">
                <div className="font-sans text-micro font-semibold text-olive">
                  Cadangan Hadiah
                </div>
                {config.wishlist.length === 0 ? (
                  <p className="m-0 font-body-card text-caption text-muted">
                    Tiada cadangan hadiah tersenarai buat masa ini.
                  </p>
                ) : (
                  config.wishlist.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-lg border border-studio-border bg-card-bg px-3 py-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif-card text-subhead font-bold text-charcoal">
                          {item.title}
                        </span>
                        <span className="shrink-0 rounded-full bg-olive/10 px-2 py-0.5 font-sans text-micro font-semibold text-olive">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-0.5 mb-0 font-body-card text-micro text-muted">
                        {item.note}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </>
          )}

          {activeTab === 'hubungi' && (
            <div className="space-y-2.5">
              {config.contacts.length === 0 ? (
                <div className="rounded-xl border border-ui-border bg-white p-4 text-center font-body-card text-caption text-muted">
                  Tiada maklumat keluarga tersenarai.
                </div>
              ) : (
                config.contacts.map((contact) => (
                  <div
                    key={contact.name}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ui-border bg-white px-3.5 py-3"
                  >
                    <div>
                      <div className="font-serif-card text-subhead font-bold text-charcoal">
                        {contact.name}
                      </div>
                      <div className="font-sans text-caption text-muted">{contact.phone}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://wa.me/${contact.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${contact.name} di tab baharu`}
                        className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-olive px-3 font-sans text-micro font-semibold text-white transition hover:brightness-110"
                      >
                        <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>WhatsApp</span>
                      </a>
                      <a
                        href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                        aria-label={`Panggil ${contact.name}`}
                        className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-plum bg-white px-3 font-sans text-micro font-semibold text-plum transition hover:bg-plum/5"
                      >
                        <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Panggil</span>
                      </a>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
