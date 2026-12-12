import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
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
import type { RsvpAttendance, RsvpRecord } from '../types/rsvp';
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
  const [phone, setPhone] = useState('');
  const [attendance, setAttendance] = useState<RsvpAttendance>('Hadir');
  const [pax, setPax] = useState(2);
  const [ucapan, setUcapan] = useState('');
  const [websiteHp, setWebsiteHp] = useState('');
  const [rsvpSubmitting, setRsvpSubmitting] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [rsvpResult, setRsvpResult] = useState<{ updated: boolean; record: RsvpRecord } | null>(null);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');

  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const rsvpEditBtnRef = useRef<HTMLButtonElement | null>(null);
  const prevTabRef = useRef<DockTabId | null>(null);
  const prevRsvpResultRef = useRef(false);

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

  // Keep focus anchored inside dialog when RSVP switches between form and confirmation card
  useEffect(() => {
    const hasResult = Boolean(rsvpResult);
    if (activeTab === 'rsvp' && prevTabRef.current === 'rsvp' && hasResult !== prevRsvpResultRef.current) {
      window.requestAnimationFrame(() => {
        if (hasResult) {
          rsvpEditBtnRef.current?.focus({ preventScroll: true });
        } else {
          nameInputRef.current?.focus({ preventScroll: true });
        }
      });
    }
    prevRsvpResultRef.current = hasResult;
  }, [activeTab, rsvpResult]);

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
      const activeEl = document.activeElement as HTMLElement | null;
      if (!activeEl || !panelRef.current.contains(activeEl)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }
      if (e.shiftKey && activeEl === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && activeEl === last) {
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

  const isPhoneValid = (raw: string): boolean => {
    const compact = raw.trim().replace(/[\s\-().]/g, '');
    if (!/^\+?\d+$/.test(compact)) return false;
    let digits = compact.startsWith('+') ? compact.slice(1) : compact;
    if (digits.startsWith('00')) digits = digits.slice(2);
    if (digits.startsWith('0')) digits = `60${digits.slice(1)}`;
    return digits.length >= 8 && digits.length <= 15;
  };

  const handleSubmitRsvp = async (e: FormEvent) => {
    e.preventDefault();
    if (rsvpSubmitting) return;

    const cleanName = guestName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2 || cleanName.length > 100) {
      setRsvpError('Sila masukkan nama penuh anda (sekurang-kurangnya 2 aksara).');
      nameInputRef.current?.focus();
      return;
    }

    const cleanPhone = phone.trim();
    if (!cleanPhone || cleanPhone.length > 30 || !isPhoneValid(cleanPhone)) {
      setRsvpError('Sila masukkan nombor telefon yang sah (8 hingga 15 digit).');
      phoneInputRef.current?.focus();
      return;
    }

    setRsvpSubmitting(true);
    setRsvpError(null);

    try {
      const response = await fetch('/api/rsvp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          attendance,
          pax: attendance === 'Hadir' ? pax : 0,
          ucapan: ucapan.trim(),
          website: websiteHp,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        ok?: boolean;
        updated?: boolean;
        record?: RsvpRecord;
        error?: string;
      };

      if (!response.ok || !payload.ok) {
        setRsvpError(payload.error || 'Maaf, rekod RSVP gagal dihantar. Sila cuba lagi.');
        return;
      }

      const fallbackRecord: RsvpRecord = {
        id: 0,
        name: cleanName,
        phone: cleanPhone,
        attendance,
        pax: attendance === 'Hadir' ? pax : 0,
        ucapan: ucapan.trim(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      setRsvpResult({
        updated: Boolean(payload.updated),
        record: payload.record ?? fallbackRecord,
      });
    } catch {
      setRsvpError('Tidak dapat menghubungi pelayan. Sila semak sambungan internet dan cuba lagi.');
    } finally {
      setRsvpSubmitting(false);
    }
  };

  const handleResetRsvpForm = () => {
    setGuestName('');
    setPhone('');
    setAttendance('Hadir');
    setPax(2);
    setUcapan('');
    setWebsiteHp('');
    setRsvpError(null);
    setRsvpResult(null);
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
            rsvpResult ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border border-ui-border bg-white p-4 space-y-3"
              >
                <div className="flex items-start gap-2.5 text-olive">
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-serif-card text-title font-bold text-charcoal">
                      {rsvpResult.updated
                        ? 'RSVP anda telah dikemas kini.'
                        : 'Terima kasih! RSVP anda telah direkodkan.'}
                    </div>
                    <p className="mt-0.5 mb-0 font-body-card text-caption text-muted">
                      Rekod kehadiran anda telah disimpan oleh pihak tuan rumah.
                    </p>
                  </div>
                </div>

                <dl className="m-0 rounded-lg border border-studio-border bg-card-bg p-3 space-y-2 font-sans text-caption">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Nama</dt>
                    <dd className="m-0 font-semibold text-charcoal text-right">
                      {rsvpResult.record.name}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">No. Telefon</dt>
                    <dd className="m-0 font-semibold text-charcoal text-right">
                      {rsvpResult.record.phone}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted">Kehadiran</dt>
                    <dd className="m-0 font-semibold text-plum text-right">
                      {rsvpResult.record.attendance}
                    </dd>
                  </div>
                  {rsvpResult.record.attendance === 'Hadir' && (
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted">Bilangan Tetamu</dt>
                      <dd className="m-0 font-semibold text-charcoal text-right">
                        {rsvpResult.record.pax} orang
                      </dd>
                    </div>
                  )}
                  {rsvpResult.record.ucapan && (
                    <div className="border-t border-studio-border pt-2">
                      <dt className="text-muted text-micro">Ucapan</dt>
                      <dd className="m-0 mt-0.5 font-body-card text-charcoal">
                        {rsvpResult.record.ucapan}
                      </dd>
                    </div>
                  )}
                </dl>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    ref={rsvpEditBtnRef}
                    type="button"
                    onClick={() => setRsvpResult(null)}
                    className="focus-ring min-h-[44px] rounded-lg border border-plum bg-white px-3 font-sans text-caption font-semibold text-plum transition hover:bg-plum/5 cursor-pointer"
                  >
                    Kemas Kini RSVP
                  </button>
                  <button
                    type="button"
                    onClick={handleResetRsvpForm}
                    className="focus-ring min-h-[44px] rounded-lg border border-ui-border bg-card-bg px-3 font-sans text-caption font-semibold text-charcoal transition hover:border-plum hover:text-plum cursor-pointer"
                  >
                    Rekod Tetamu Lain
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmitRsvp}
                noValidate
                className="rounded-xl border border-ui-border bg-white p-3.5 space-y-3.5"
              >
                <input
                  type="text"
                  name="website"
                  value={websiteHp}
                  onChange={(e) => setWebsiteHp(e.target.value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="sr-only"
                />

                <div>
                  <label
                    htmlFor="rsvp-guest-name"
                    className="block font-sans text-micro font-semibold text-charcoal mb-1"
                  >
                    Nama Penuh *
                  </label>
                  <input
                    ref={nameInputRef}
                    id="rsvp-guest-name"
                    type="text"
                    required
                    autoComplete="name"
                    disabled={rsvpSubmitting}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Contoh: Encik Ahmad Bin Ali"
                    className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-card-bg px-3 py-2 font-body-card text-ui text-charcoal placeholder:text-placeholder focus:border-plum disabled:opacity-50"
                  />
                </div>

                <div>
                  <label
                    htmlFor="rsvp-phone"
                    className="block font-sans text-micro font-semibold text-charcoal mb-1"
                  >
                    Nombor Telefon *
                  </label>
                  <input
                    ref={phoneInputRef}
                    id="rsvp-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    disabled={rsvpSubmitting}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Contoh: 012-345 6789"
                    className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-card-bg px-3 py-2 font-body-card text-ui text-charcoal placeholder:text-placeholder focus:border-plum disabled:opacity-50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(['Hadir', 'Tidak Hadir'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      disabled={rsvpSubmitting}
                      aria-pressed={attendance === status}
                      onClick={() => setAttendance(status)}
                      className={`focus-ring min-h-[44px] rounded-lg border font-sans text-caption font-semibold transition cursor-pointer disabled:opacity-50 ${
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
                          disabled={rsvpSubmitting}
                          aria-pressed={pax === num}
                          onClick={() => setPax(num)}
                          className={`focus-ring min-h-[44px] rounded-lg border font-sans text-ui font-semibold transition cursor-pointer disabled:opacity-50 ${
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
                    maxLength={400}
                    disabled={rsvpSubmitting}
                    value={ucapan}
                    onChange={(e) => setUcapan(e.target.value)}
                    placeholder="Selamat pengantin baru, semoga kekal bahagia hingga ke Jannah."
                    className="focus-ring min-h-[56px] w-full rounded-lg border border-ui-border bg-card-bg px-3 py-2 font-body-card text-caption text-charcoal placeholder:text-placeholder focus:border-plum disabled:opacity-50"
                  />
                </div>

                <div
                  role="alert"
                  aria-live="assertive"
                  aria-atomic="true"
                  className={
                    rsvpError
                      ? 'rounded-lg border border-plum bg-plum/5 px-3 py-2 font-sans text-micro font-semibold text-plum'
                      : 'sr-only'
                  }
                >
                  {rsvpError ?? ''}
                </div>

                <button
                  type="submit"
                  disabled={rsvpSubmitting}
                  className="focus-ring flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-plum px-4 font-sans text-caption font-semibold text-white shadow-[0_4px_12px_rgba(109,29,70,0.25)] transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{rsvpSubmitting ? 'Menghantar...' : 'Hantar RSVP'}</span>
                </button>
              </form>
            )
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
