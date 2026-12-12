import { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import type { WeddingConfig } from '../types/config';
import { generateQrSvgSafe } from '../lib/qr';

interface SceneOverlaysProps {
  config: WeddingConfig;
  activeScene: number;
  currentTime: number;
  reducedMotion?: boolean;
  containerRef?: React.RefObject<HTMLDivElement | null>;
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
  activeScene,
  currentTime,
  reducedMotion = false,
  containerRef,
  qrOverrideUrl,
  qrOverrideImage,
  isExportMode = false,
  onReplay,
}: SceneOverlaysProps) {
  const effectiveLocationUrl = (qrOverrideUrl?.trim() || config.event.locationUrl).trim();

  const qrResult = useMemo(
    () =>
      generateQrSvgSafe(effectiveLocationUrl, {
        ecc: 'M',
        quietZone: 2,
        color: '#000000',
        bg: '#FFFFFF',
      }),
    [effectiveLocationUrl],
  );

  const doaLines = useMemo(() => splitDoaLines(config.blessings.doa), [config.blessings.doa]);

  const isImmediate = isExportMode || reducedMotion;
  const s0Visible = activeScene === 0 && (isImmediate || currentTime >= 0.65);

  const sectionAnimClass = isImmediate
    ? ''
    : 'transition-all duration-500 ease-out';

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-10 overflow-hidden select-none"
    >
      {!isExportMode && (
        <h1 className="sr-only">
          {config.event.title} · {config.couple.shortName1} &amp; {config.couple.shortName2}
        </h1>
      )}

      {/* Scene 0: Closed Envelope Intro */}
      <section
        data-scene="0"
        aria-label="Pembukaan Sampul"
        hidden={activeScene !== 0}
        aria-hidden={activeScene !== 0}
        className={`absolute inset-x-0 flex flex-col items-center justify-center px-6 text-center ${sectionAnimClass} ${
          isExportMode ? 'top-[69%] bottom-[8%]' : 'top-[69%] bottom-[74px]'
        } ${s0Visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
      >
        <div className="font-serif-card italic font-semibold text-subhead tracking-[0.04em] text-olive">
          {config.event.title}
        </div>
        <div className="font-script text-display text-olive mt-1 px-2">
          {config.couple.shortName1} &amp; {config.couple.shortName2}
        </div>
      </section>

      {/* Scene 1: Main Cover Reveal (Right-center negative space) */}
      <section
        data-scene="1"
        aria-label="Muka Hadapan Kad"
        hidden={activeScene !== 1}
        aria-hidden={activeScene !== 1}
        className={`absolute flex flex-col items-center justify-between text-center ${sectionAnimClass} ${
          isExportMode
            ? 'top-[33%] right-[4%] bottom-[7%] left-[47%]'
            : 'top-[33%] right-[4%] bottom-[76px] left-[47%]'
        } ${activeScene === 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
      >
        <div className="font-serif-card italic font-semibold text-title tracking-[0.03em] text-olive">
          {config.event.title}
        </div>

        <div className="flex flex-col items-center -mt-1">
          <div className="font-script text-hero text-olive px-1">
            {config.couple.shortName1}
          </div>
          <div className="font-serif-card italic font-medium text-subhead text-olive my-0.5">
            dan
          </div>
          <div className="font-script text-hero text-olive px-1">
            {config.couple.shortName2}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="font-serif-card font-semibold text-subhead tracking-[0.06em] text-charcoal">
            {config.event.frontDay}
          </div>
          <div className="font-serif-card font-semibold text-subhead tracking-[0.05em] text-charcoal mt-0.5">
            {config.event.frontDate}
          </div>
        </div>

        <div className="flex flex-col items-center max-w-[190px]">
          <p className="font-serif-card italic font-medium text-caption text-charcoal m-0">
            {config.quote.text}
          </p>
          <div className="font-serif-card font-semibold text-micro tracking-[0.04em] text-olive mt-1">
            {config.quote.ref}
          </div>
        </div>
      </section>

      {/* Scene 2: Greeting, Parents & Guest Pill */}
      <section
        data-scene="2"
        aria-label="Ucapan & Tuan Rumah"
        hidden={activeScene !== 2}
        aria-hidden={activeScene !== 2}
        className={`absolute inset-x-0 flex flex-col items-center justify-center px-6 text-center ${sectionAnimClass} ${
          isExportMode ? 'top-[34%] bottom-[6%]' : 'top-[34%] bottom-[72px]'
        } ${activeScene === 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
      >
        <div className="font-serif-card font-bold text-subhead text-charcoal">
          Assalamualaikum WBT
          <br />
          dan Salam Sejahtera
        </div>

        <div className="font-serif-card font-bold text-title tracking-[0.02em] text-charcoal mt-4">
          <div>{config.hosts.parent1}</div>
          <div className="text-body my-0.5">&amp;</div>
          <div>{config.hosts.parent2}</div>
        </div>

        <div className="font-body-card font-normal text-caption text-charcoal mt-4 max-w-[260px]">
          Menjemput yang berbahagia
          <br />
          Dato&apos; / Datin / Tuan / Puan / Encik / Cik
        </div>

        <div className="guest-pill my-3.5" aria-hidden="true" />

        <div className="font-body-card font-normal text-caption text-charcoal">
          serta keluarga ke majlis perkahwinan {config.hosts.relationship} kami
        </div>
      </section>

      {/* Scene 3: Bride & Groom Full Names */}
      <section
        data-scene="3"
        aria-label="Nama Pengantin"
        hidden={activeScene !== 3}
        aria-hidden={activeScene !== 3}
        className={`absolute inset-x-0 top-[22%] bottom-[22%] flex flex-col items-center justify-center px-4 text-center ${sectionAnimClass} ${
          activeScene === 3 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="font-script text-display text-olive min-[360px]:whitespace-nowrap px-1">
          {config.couple.fullName1}
        </div>

        <div className="font-serif-card italic font-medium text-subhead text-charcoal my-2">
          dengan pilihan hatinya
        </div>

        <div className="font-script text-display text-olive min-[360px]:whitespace-nowrap px-1">
          {config.couple.fullName2}
        </div>

        <div className="w-24 h-[1px] bg-plum/45 my-4" aria-hidden="true" />

        <div className="font-serif-card font-semibold text-body tracking-[0.03em] text-charcoal">
          {config.event.backDate} · {config.event.backTime}
        </div>
      </section>

      {/* Scene 4: Info Card, Venue & Scannable QR (symmetrically centered) */}
      <section
        data-scene="4"
        aria-label="Maklumat Majlis dan QR Lokasi"
        hidden={activeScene !== 4}
        aria-hidden={activeScene !== 4}
        className={`absolute inset-x-0 flex flex-col items-center justify-center px-5 text-center ${sectionAnimClass} ${
          isExportMode ? 'top-0 bottom-0' : 'top-[54px] bottom-[70px]'
        } ${activeScene === 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'}`}
      >
        <div className="info-card">
          <div className="info-qr-col">
            <div className="qr-frame">
              {qrOverrideImage ? (
                <img src={qrOverrideImage} alt="Kod QR Lokasi Majlis" />
              ) : qrResult.svg ? (
                <div
                  className="w-full h-full"
                  dangerouslySetInnerHTML={{ __html: qrResult.svg }}
                />
              ) : (
                <span className="font-sans text-micro text-plum text-center px-1">
                  QR tidak sah
                </span>
              )}
            </div>
            <div className="qr-caption">Imbas Lokasi Majlis</div>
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

        <div className="mt-5 flex flex-col items-center">
          <div className="font-sans font-semibold text-micro tracking-[0.04em] text-plum mb-1.5">
            Hubungi :
          </div>
          <div className="flex flex-col items-center gap-0.5">
            {config.contacts.map((contact) => (
              <div
                key={contact.name}
                className="font-serif-card font-semibold text-body text-charcoal whitespace-nowrap"
              >
                {contact.name} {contact.phone}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scene 5: Quranic Verse & Closing Doa */}
      <section
        data-scene="5"
        aria-label="Doa dan Penutup"
        hidden={activeScene !== 5}
        aria-hidden={activeScene !== 5}
        className={`absolute inset-x-0 top-[10%] bottom-[29%] flex flex-col items-center justify-center px-6 text-center ${sectionAnimClass} ${
          activeScene === 5 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
        }`}
      >
        <div className="flex flex-col items-center max-w-[290px]">
          <p className="font-serif-card italic font-medium text-subhead text-charcoal m-0">
            {config.quote.text}
          </p>
          <div className="font-serif-card font-semibold text-caption tracking-[0.04em] text-olive mt-1">
            {config.quote.ref}
          </div>
        </div>

        <div className="w-16 h-[1px] bg-plum/35 my-3.5" aria-hidden="true" />

        <div className="font-body-card italic text-caption leading-[1.6] text-charcoal max-w-[295px] space-y-0.5">
          {doaLines.map((line, index) => (
            <p
              key={line}
              className={
                index === doaLines.length - 1
                  ? 'm-0 pt-1 font-semibold not-italic text-olive'
                  : 'm-0'
              }
            >
              {line}
            </p>
          ))}
        </div>

        <div className="font-script text-display text-olive mt-4 px-2">
          {config.couple.shortName1} &amp; {config.couple.shortName2}
        </div>

        {!isExportMode && (
          <div className="mt-4">
            <button
              type="button"
              onClick={onReplay}
              className="focus-ring pointer-events-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-plum px-5 font-sans text-caption font-semibold text-white shadow-[0_4px_14px_rgba(109,29,70,0.3)] transition hover:brightness-110 active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Main Semula</span>
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
