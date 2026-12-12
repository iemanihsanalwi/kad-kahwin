import { useMemo } from 'react';
import { MapPin, RotateCcw } from 'lucide-react';
import type { WeddingConfig } from '../types/config';
import { generateQrSvg } from '../lib/qr';

interface SceneOverlaysProps {
  config: WeddingConfig;
  containerRef: React.RefObject<HTMLDivElement | null>;
  qrOverrideUrl?: string;
  qrOverrideImage?: string | null;
  isExportMode?: boolean;
  onReplay?: () => void;
}

function splitDoaLines(doa: string): string[] {
  const ending = "Amin Ya Rabbal 'Alamin.";
  const body = doa.replace(ending, '').trim();
  const clauses = body
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part, idx, arr) => (idx < arr.length - 1 ? `${part},` : part));
  return [...clauses, ending];
}

export function SceneOverlays({
  config,
  containerRef,
  qrOverrideUrl,
  qrOverrideImage,
  isExportMode = false,
  onReplay,
}: SceneOverlaysProps) {
  const effectiveLocationUrl = (qrOverrideUrl?.trim() || config.event.locationUrl).trim();

  const qrSvg = useMemo(
    () =>
      generateQrSvg(effectiveLocationUrl, {
        ecc: 'M',
        quietZone: 2,
        color: '#000000',
        bg: '#FFFFFF',
      }),
    [effectiveLocationUrl],
  );

  const doaLines = useMemo(() => splitDoaLines(config.blessings.doa), [config.blessings.doa]);

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none"
    >
      {/* Scene 0 (0.0s – 6.0s): Closed Envelope Intro */}
      <section
        data-scene="0"
        aria-label="Pembukaan Sampul"
        className={`absolute inset-x-0 flex flex-col items-center justify-center px-6 text-center opacity-0 ${
          isExportMode ? 'top-[69%] bottom-[8%]' : 'top-[69%] bottom-[74px]'
        }`}
      >
        <div data-s0-el className="font-serif-card italic font-semibold text-[16.5px] tracking-[0.04em] text-[#3D4A26]">
          {config.event.title}
        </div>
        <div
          data-s0-el
          className="font-script text-[44px] leading-[1.08] text-[#3D4A26] mt-1 px-2"
        >
          {config.couple.shortName1} &amp; {config.couple.shortName2}
        </div>
      </section>

      {/* Scene 1 (6.0s – 14.0s): Main Cover Reveal (Right-center negative space) */}
      <section
        data-scene="1"
        aria-label="Muka Hadapan Kad"
        className={`absolute flex flex-col items-center justify-between text-center opacity-0 ${
          isExportMode
            ? 'top-[33%] right-[4%] bottom-[7%] left-[47%]'
            : 'top-[33%] right-[4%] bottom-[76px] left-[47%]'
        }`}
      >
        <div
          data-s1-el
          className="font-serif-card italic font-semibold text-[18px] leading-[1.15] tracking-[0.03em] text-[#3D4A26]"
        >
          {config.event.title}
        </div>

        <div data-s1-el className="flex flex-col items-center -mt-1">
          <div className="font-script text-[52px] leading-[1.02] text-[#3D4A26] px-1">
            {config.couple.shortName1}
          </div>
          <div className="font-serif-card italic font-medium text-[16px] text-[#3D4A26] my-0.5">
            dan
          </div>
          <div className="font-script text-[52px] leading-[1.02] text-[#3D4A26] px-1">
            {config.couple.shortName2}
          </div>
        </div>

        <div data-s1-el className="flex flex-col items-center">
          <div className="font-serif-card font-semibold text-[15.5px] tracking-[0.06em] text-[#2B2B2B]">
            {config.event.frontDay}
          </div>
          <div className="font-serif-card font-semibold text-[16.5px] tracking-[0.05em] text-[#2B2B2B] mt-0.5">
            {config.event.frontDate}
          </div>
        </div>

        <div data-s1-el className="flex flex-col items-center max-w-[190px]">
          <p className="font-serif-card italic font-medium text-[12.5px] leading-[1.35] text-[#2B2B2B] m-0">
            {config.quote.text}
          </p>
          <div className="font-serif-card font-semibold text-[10.5px] tracking-[0.04em] text-[#3D4A26] mt-1">
            {config.quote.ref}
          </div>
        </div>
      </section>

      {/* Scene 2 (14.0s – 22.0s): Greeting, Parents & Guest Pill */}
      <section
        data-scene="2"
        aria-label="Ucapan & Tuan Rumah"
        className={`absolute inset-x-0 flex flex-col items-center justify-center px-7 text-center opacity-0 ${
          isExportMode ? 'top-[34%] bottom-[6%]' : 'top-[34%] bottom-[72px]'
        }`}
      >
        <div
          data-s2-el
          className="font-serif-card font-bold text-[16.5px] leading-[1.24] text-[#2B2B2B]"
        >
          Assalamualaikum WBT
          <br />
          dan Salam Sejahtera
        </div>

        <div
          data-s2-el
          className="font-serif-card font-bold text-[18px] leading-[1.25] tracking-[0.025em] text-[#2B2B2B] mt-5"
        >
          <div>{config.hosts.parent1}</div>
          <div className="text-[14px] my-0.5">&amp;</div>
          <div>{config.hosts.parent2}</div>
        </div>

        <div
          data-s2-el
          className="font-body-card font-normal text-[12px] leading-[1.48] text-[#2B2B2B] mt-5 max-w-[260px]"
        >
          Menjemput yang berbahagia
          <br />
          Dato&apos; / Datin / Tuan / Puan / Encik / Cik
        </div>

        <div
          data-s2-pill
          className="guest-pill my-4 origin-center"
          aria-hidden="true"
        />

        <div
          data-s2-el
          className="font-body-card font-normal text-[12.2px] leading-[1.4] text-[#2B2B2B]"
        >
          serta keluarga ke majlis perkahwinan {config.hosts.relationship} kami
        </div>
      </section>

      {/* Scene 3 (22.0s – 30.0s): Bride & Groom Full Names */}
      <section
        data-scene="3"
        aria-label="Nama Pengantin"
        className="absolute inset-x-0 top-[22%] bottom-[22%] flex flex-col items-center justify-center px-5 text-center opacity-0"
      >
        <div
          data-s3-el
          className="font-script text-[33px] leading-[1.14] text-[#3D4A26] whitespace-nowrap px-1"
        >
          {config.couple.fullName1}
        </div>

        <div
          data-s3-el
          className="font-serif-card italic font-medium text-[15px] text-[#2B2B2B] my-2.5"
        >
          dengan pilihan hatinya
        </div>

        <div
          data-s3-el
          className="font-script text-[33px] leading-[1.14] text-[#3D4A26] whitespace-nowrap px-1"
        >
          {config.couple.fullName2}
        </div>

        <div
          data-s3-line
          className="w-24 h-[1px] bg-[#6D1D46]/45 my-5 origin-center"
        />

        <div
          data-s3-el
          className="font-serif-card font-semibold text-[14.5px] tracking-[0.03em] text-[#2B2B2B]"
        >
          {config.event.backDate} • {config.event.backTime}
        </div>
      </section>

      {/* Scene 4 (30.0s – 38.0s): Info Card, Venue & Scannable QR */}
      <section
        data-scene="4"
        aria-label="Maklumat Majlis dan QR Lokasi"
        className={`absolute inset-x-0 flex flex-col items-center justify-center pl-9 pr-5 text-center opacity-0 ${
          isExportMode ? 'top-0 bottom-0' : 'top-0 bottom-[68px]'
        }`}
      >
        <div data-s4-card className="info-card">
          <div className="info-qr-col">
            <div className="qr-frame">
              {qrOverrideImage ? (
                <img src={qrOverrideImage} alt="QR Code Lokasi Majlis" />
              ) : (
                <div
                  className="w-full h-full"
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              )}
            </div>
            <div className="qr-caption">Scan Lokasi Majlis</div>
          </div>

          <div className="info-details-col">
            <div className="info-label">Tarikh &amp; Masa :</div>
            <div className="info-value">
              <div>{config.event.backDate}</div>
              <div>{config.event.backTime}</div>
            </div>

            <div className="info-divider" />

            <div className="info-label">Lokasi Majlis :</div>
            <div className="info-value">
              <div className="font-semibold">{config.event.venueName}</div>
              <div>{config.event.venueAddress}</div>
            </div>
          </div>
        </div>

        <div data-s4-el className="mt-5 flex flex-col items-center">
          <div className="font-sans-ui font-semibold text-[11px] tracking-[0.04em] text-[#6D1D46] mb-1.5">
            Hubungi :
          </div>
          <div className="flex flex-col items-center gap-0.5">
            {config.contacts.map((contact) => (
              <div
                key={contact.name}
                className="font-serif-card font-semibold text-[14px] leading-[1.3] text-[#2B2B2B] whitespace-nowrap"
              >
                {contact.name} {contact.phone}
              </div>
            ))}
          </div>
        </div>

        {!isExportMode && (
          <div data-s4-cta className="mt-4">
            <a
              href={effectiveLocationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#6D1D46] px-4 py-2 font-sans-ui text-[11.5px] font-semibold text-white shadow-[0_4px_12px_rgba(109,29,70,0.28)] transition hover:brightness-110 active:scale-95"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Buka Google Maps</span>
            </a>
          </div>
        )}
      </section>

      {/* Scene 5 (38.0s – 45.0s): Quranic Verse & Closing Doa */}
      <section
        data-scene="5"
        aria-label="Doa dan Penutup"
        className="absolute inset-x-0 top-[8%] bottom-[29%] flex flex-col items-center justify-center px-7 text-center opacity-0"
      >
        <div data-s5-el className="flex flex-col items-center max-w-[285px]">
          <p className="font-serif-card italic font-medium text-[15.5px] leading-[1.35] text-[#2B2B2B] m-0">
            {config.quote.text}
          </p>
          <div className="font-serif-card font-semibold text-[12px] tracking-[0.04em] text-[#3D4A26] mt-1">
            {config.quote.ref}
          </div>
        </div>

        <div className="w-16 h-[1px] bg-[#6D1D46]/35 my-4" data-s5-el />

        <div className="font-body-card italic text-[12.5px] leading-[1.62] text-[#2B2B2B] max-w-[295px] space-y-0.5">
          {doaLines.map((line, index) => (
            <p
              key={line}
              data-s5-line
              className={
                index === doaLines.length - 1
                  ? 'm-0 pt-1 font-semibold not-italic text-[#3D4A26]'
                  : 'm-0'
              }
            >
              {line}
            </p>
          ))}
        </div>

        <div
          data-s5-sig
          className="font-script text-[38px] leading-[1.1] text-[#3D4A26] mt-5 px-2"
        >
          {config.couple.shortName1} &amp; {config.couple.shortName2}
        </div>

        {!isExportMode && (
          <div data-s5-replay className="mt-4">
            <button
              type="button"
              onClick={onReplay}
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-[#6D1D46] px-4 py-2 font-sans-ui text-[11.5px] font-semibold text-white shadow-[0_4px_14px_rgba(109,29,70,0.3)] transition hover:brightness-110 active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Main Semula</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
