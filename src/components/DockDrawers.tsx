import { useMemo, useState } from 'react';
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
import { generateQrSvg } from '../lib/qr';

interface DockDrawersProps {
  activeTab: DockTabId | null;
  config: WeddingConfig;
  onClose: () => void;
}

const DRAWER_TITLES: Record<DockTabId, string> = {
  lokasi: 'Lokasi Majlis',
  aturcara: 'Atur Cara & Tema',
  rsvp: 'Pengesahan Kehadiran',
  salamkaut: 'Salam Kaut & Wishlist',
  hubungi: 'Hubungi Keluarga',
};

export function DockDrawers({ activeTab, config, onClose }: DockDrawersProps) {
  const [guestName, setGuestName] = useState('');
  const [attendance, setAttendance] = useState<'Hadir' | 'Tidak Hadir'>('Hadir');
  const [pax, setPax] = useState(2);
  const [ucapan, setUcapan] = useState('');
  const [recipientWa, setRecipientWa] = useState('60146945188');
  const [copiedAcc, setCopiedAcc] = useState(false);

  const qrSvg = useMemo(
    () =>
      generateQrSvg(config.event.locationUrl, {
        ecc: 'M',
        quietZone: 2,
        color: '#000000',
        bg: '#FFFFFF',
      }),
    [config.event.locationUrl],
  );

  if (!activeTab) return null;

  const rsvpRecipients = config.contacts.filter(
    (c) => c.whatsapp === '60146945188' || c.whatsapp === '60104330520',
  );

  const buildWhatsappHref = () => {
    const cleanName = guestName.trim() || 'Tetamu Jemputan';
    const lines = [
      `Assalamualaikum, saya *${cleanName}* ingin mengesahkan kehadiran ke Majlis Walimatul Urus ${config.couple.shortName1} & ${config.couple.shortName2}:`,
      `• Status: *${attendance}*`,
      ...(attendance === 'Hadir' ? [`• Bilangan Tetamu: *${pax} orang*`] : []),
      ...(ucapan.trim() ? [`• Ucapan: ${ucapan.trim()}`] : []),
    ];
    return `https://wa.me/${recipientWa}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleCopyAccount = async () => {
    try {
      await navigator.clipboard.writeText(config.salamKaut.accountNumber);
      setCopiedAcc(true);
      window.setTimeout(() => setCopiedAcc(false), 2200);
    } catch {
      setCopiedAcc(false);
    }
  };

  return (
    <div
      className="pointer-events-auto absolute inset-0 z-30 flex flex-col justify-end bg-black/30 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={DRAWER_TITLES[activeTab]}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[82%] mb-[62px] rounded-t-2xl border-t border-[#D4CFC7] bg-[#FAF9F7] text-[#2B2B2B] shadow-[0_-12px_32px_rgba(34,24,28,0.18)] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D4CFC7] bg-white/80 px-4 py-3">
          <div>
            <h2 className="m-0 font-serif-card text-[19px] font-bold text-[#6D1D46]">
              {DRAWER_TITLES[activeTab]}
            </h2>
            <p className="m-0 font-sans-ui text-[10.5px] text-[#5C5750]">
              {config.couple.shortName1} &amp; {config.couple.shortName2} · {config.event.frontDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-[#D4CFC7] bg-white text-[#2B2B2B] transition hover:bg-[#6D1D46]/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="drawer-scroll overflow-y-auto px-4 py-4 space-y-4">
          {activeTab === 'lokasi' && (
            <>
              <div className="overflow-hidden rounded-xl border border-[#D4CFC7] bg-white">
                <iframe
                  title="Peta Lokasi Dataran Pachitan"
                  src={config.event.googleMapsEmbedUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-44 w-full border-0"
                />
              </div>

              <div className="rounded-xl border border-[#D4CFC7] bg-white p-3.5">
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#6D1D46] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-serif-card text-[16px] font-bold text-[#2B2B2B]">
                      {config.event.venueName}
                    </div>
                    <p className="mt-0.5 mb-0 font-body-card text-[12px] leading-relaxed text-[#5C5750]">
                      {config.event.venueAddress}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <a
                    href={config.event.locationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6D1D46] px-3 py-2.5 font-sans-ui text-[11.5px] font-semibold text-white transition hover:brightness-110"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Google Maps</span>
                  </a>
                  <a
                    href={config.event.wazeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#6D1D46] bg-white px-3 py-2.5 font-sans-ui text-[11.5px] font-semibold text-[#6D1D46] transition hover:bg-[#6D1D46]/5"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Waze</span>
                  </a>
                </div>
              </div>

              <div className="rounded-xl bg-[#6D1D46] p-3.5 text-white flex items-center gap-3.5">
                <div className="h-[82px] w-[82px] shrink-0 rounded-[4px] bg-white p-1.5">
                  <div className="w-full h-full" dangerouslySetInnerHTML={{ __html: qrSvg }} />
                </div>
                <div>
                  <div className="font-serif-card italic text-[15px] font-medium">
                    Scan Lokasi Majlis
                  </div>
                  <p className="mt-1 mb-0 font-body-card text-[11px] leading-relaxed text-white/85">
                    Imbas kod QR ini menggunakan kamera telefon untuk terus ke lokasi majlis di Google Maps.
                  </p>
                </div>
              </div>
            </>
          )}

          {activeTab === 'aturcara' && (
            <>
              <div className="rounded-xl border border-[#D4CFC7] bg-white p-3.5 space-y-3">
                <div className="font-sans-ui text-[11px] font-semibold text-[#6D1D46]">
                  Jadual Majlis · {config.event.backDate}
                </div>
                {config.schedule.map((item) => (
                  <div
                    key={item.time}
                    className="flex items-start gap-3 border-t border-[#EAE7E2] pt-2.5 first:border-t-0 first:pt-0"
                  >
                    <span className="shrink-0 rounded-full bg-[#6D1D46]/10 px-2.5 py-1 font-sans-ui text-[10.5px] font-semibold text-[#6D1D46]">
                      {item.time}
                    </span>
                    <div>
                      <div className="font-serif-card text-[16px] font-bold text-[#2B2B2B]">
                        {item.title}
                      </div>
                      <p className="m-0 font-body-card text-[11.5px] text-[#5C5750]">
                        {item.note}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-[#D4CFC7] bg-white p-3.5">
                <div className="font-sans-ui text-[11px] font-semibold text-[#3D4A26]">
                  Tema &amp; Kod Pakaian
                </div>
                <p className="mt-1 mb-3 font-body-card text-[12px] text-[#2B2B2B]">
                  {config.dressCode.note}
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {config.dressCode.swatches.map((swatch) => (
                    <div key={swatch.hex} className="flex flex-col items-center gap-1.5">
                      <span
                        className="h-10 w-full rounded-lg border border-[#D4CFC7]"
                        style={{ backgroundColor: swatch.hex }}
                      />
                      <span className="font-sans-ui text-[10px] font-medium text-[#2B2B2B]">
                        {swatch.name}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'rsvp' && (
            <div className="rounded-xl border border-[#D4CFC7] bg-white p-3.5 space-y-3">
              <div>
                <label className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1">
                  Nama Tetamu
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Contoh: Encik Ahmad & Keluarga"
                  className="w-full rounded-lg border border-[#D4CFC7] bg-[#FAF9F7] px-3 py-2 font-body-card text-[12.5px] text-[#2B2B2B] focus:border-[#6D1D46] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(['Hadir', 'Tidak Hadir'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setAttendance(status)}
                    className={`rounded-lg border py-2 font-sans-ui text-[11.5px] font-semibold transition cursor-pointer ${
                      attendance === status
                        ? 'border-[#6D1D46] bg-[#6D1D46] text-white'
                        : 'border-[#D4CFC7] bg-[#FAF9F7] text-[#2B2B2B]'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>

              {attendance === 'Hadir' && (
                <div>
                  <label className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1">
                    Bilangan Tetamu (Pax)
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        type="button"
                        onClick={() => setPax(num)}
                        className={`rounded-lg border py-1.5 font-sans-ui text-[12px] font-semibold transition cursor-pointer ${
                          pax === num
                            ? 'border-[#3D4A26] bg-[#3D4A26] text-white'
                            : 'border-[#D4CFC7] bg-[#FAF9F7] text-[#2B2B2B]'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1">
                  Ucapan Ringkas
                </label>
                <textarea
                  rows={2}
                  value={ucapan}
                  onChange={(e) => setUcapan(e.target.value)}
                  placeholder="Selamat pengantin baru, semoga kekal bahagia hingga ke Jannah."
                  className="w-full rounded-lg border border-[#D4CFC7] bg-[#FAF9F7] px-3 py-2 font-body-card text-[12px] text-[#2B2B2B] focus:border-[#6D1D46] focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1">
                  Hantar Kepada
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {rsvpRecipients.map((person) => (
                    <button
                      key={person.whatsapp}
                      type="button"
                      onClick={() => setRecipientWa(person.whatsapp)}
                      className={`rounded-lg border px-2.5 py-2 font-sans-ui text-[11px] font-semibold transition cursor-pointer ${
                        recipientWa === person.whatsapp
                          ? 'border-[#6D1D46] bg-[#6D1D46]/10 text-[#6D1D46]'
                          : 'border-[#D4CFC7] bg-[#FAF9F7] text-[#2B2B2B]'
                      }`}
                    >
                      {person.name} ({person.phone})
                    </button>
                  ))}
                </div>
              </div>

              <a
                href={buildWhatsappHref()}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#6D1D46] px-4 py-2.5 font-sans-ui text-[12px] font-semibold text-white shadow-[0_4px_12px_rgba(109,29,70,0.25)] transition hover:brightness-110"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Hantar RSVP via WhatsApp</span>
              </a>
            </div>
          )}

          {activeTab === 'salamkaut' && (
            <>
              <div className="rounded-xl bg-[#6D1D46] p-4 text-white shadow-[0_8px_20px_rgba(109,29,70,0.22)]">
                <div className="font-sans-ui text-[10.5px] font-semibold text-white/80">
                  {config.salamKaut.bankName}
                </div>
                <div className="mt-1 font-serif-card text-[22px] font-bold tracking-[0.04em]">
                  {config.salamKaut.accountNumber}
                </div>
                <div className="mt-0.5 font-body-card text-[12px] text-white/90">
                  {config.salamKaut.accountHolder}
                </div>

                <button
                  type="button"
                  onClick={handleCopyAccount}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 font-sans-ui text-[11px] font-semibold text-[#6D1D46] transition hover:bg-[#FAF9F7] cursor-pointer"
                >
                  {copiedAcc ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#3D4A26]" />
                      <span>Nombor Akaun Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin Nombor Akaun</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-xl border border-[#D4CFC7] bg-white p-3.5 space-y-2.5">
                <div className="font-sans-ui text-[11px] font-semibold text-[#3D4A26]">
                  Cadangan Hadiah (Wishlist)
                </div>
                {config.wishlist.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-lg border border-[#EAE7E2] bg-[#FAF9F7] px-3 py-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-serif-card text-[15px] font-bold text-[#2B2B2B]">
                        {item.title}
                      </span>
                      <span className="shrink-0 rounded-full bg-[#3D4A26]/10 px-2 py-0.5 font-sans-ui text-[9.5px] font-semibold text-[#3D4A26]">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-0.5 mb-0 font-body-card text-[11px] text-[#5C5750]">
                      {item.note}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeTab === 'hubungi' && (
            <div className="space-y-2.5">
              {config.contacts.map((contact) => (
                <div
                  key={contact.name}
                  className="flex items-center justify-between rounded-xl border border-[#D4CFC7] bg-white px-3.5 py-3"
                >
                  <div>
                    <div className="font-serif-card text-[17px] font-bold text-[#2B2B2B]">
                      {contact.name}
                    </div>
                    <div className="font-sans-ui text-[11.5px] text-[#5C5750]">{contact.phone}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={`https://wa.me/${contact.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-[#3D4A26] px-2.5 py-2 font-sans-ui text-[11px] font-semibold text-white transition hover:brightness-110"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#6D1D46] bg-white px-2.5 py-2 font-sans-ui text-[11px] font-semibold text-[#6D1D46] transition hover:bg-[#6D1D46]/5"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Panggil</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
