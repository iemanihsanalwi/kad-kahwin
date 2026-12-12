import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ClipboardList,
  Download,
  FileText,
  Images,
  Lock,
  LogOut,
  Printer,
  QrCode,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { WeddingConfig } from '../types/config';
import { SCENE_ASSETS, SCENE_CHAPTERS } from '../types/stage';
import { AdminRsvpPanel } from '../components/AdminRsvpPanel';
import { StationeryStage } from '../components/StationeryStage';
import { SceneOverlays } from '../components/SceneOverlays';
import { generateQrSvgSafe } from '../lib/qr';
import {
  captureSceneComposite,
  downloadDataUrl,
  exportMultiPagePdf,
  prepareFontEmbedCss,
  waitForRenderSettle,
  type CapturedFrame,
  type ExportImageFormat,
  type ExportPdfFormat,
} from '../lib/exporter';

type AdminSection = 'rsvp' | 'eksport';

interface AdminStudioProps {
  config: WeddingConfig;
}

export default function AdminStudio({ config }: AdminStudioProps) {
  const [unlocked, setUnlocked] = useState<boolean | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [activeSection, setActiveSection] = useState<AdminSection>('rsvp');
  const [stageReady, setStageReady] = useState(false);
  const [activeKeyframeIdx, setActiveKeyframeIdx] = useState(0);
  const [imageFormat, setImageFormat] = useState<ExportImageFormat>('png');
  const [pdfFormat, setPdfFormat] = useState<ExportPdfFormat>('9x16');
  const [qrOverrideUrl, setQrOverrideUrl] = useState('');
  const [qrOverrideImage, setQrOverrideImage] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const overlayRef = useRef<HTMLDivElement | null>(null);
  const sectionTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleUnauthorized = useCallback(() => {
    setUnlocked(false);
  }, []);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = `Panel Admin · ${config.couple.shortName1} & ${config.couple.shortName2}`;
    return () => {
      document.title = prevTitle;
    };
  }, [config.couple.shortName1, config.couple.shortName2]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/session', { credentials: 'same-origin', cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : { authenticated: false }))
      .then((data: { authenticated?: boolean }) => {
        if (active) setUnlocked(Boolean(data?.authenticated));
      })
      .catch(() => {
        if (active) setUnlocked(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const qrValidationError = useMemo(() => {
    if (!qrOverrideUrl.trim() || qrOverrideImage) return null;
    return generateQrSvgSafe(qrOverrideUrl.trim()).error;
  }, [qrOverrideUrl, qrOverrideImage]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authBusy) return;
    const candidate = pinInput.trim();
    if (!candidate) {
      setPinError('Sila masukkan kod PIN admin.');
      return;
    }

    setAuthBusy(true);
    setPinError('');
    try {
      const res = await fetch('/api/admin/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ pin: candidate }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        authenticated?: boolean;
        error?: string;
      };
      if (res.ok && data.authenticated) {
        setUnlocked(true);
        setPinInput('');
        setPinError('');
      } else {
        setPinError(data.error || 'Kod PIN tidak sah. Sila cuba lagi.');
      }
    } catch {
      setPinError('Tidak dapat menyemak PIN. Sila pastikan pelayan Cloudflare aktif.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLock = async () => {
    if (busyLabel || authBusy) return;
    setAuthBusy(true);
    try {
      await fetch('/api/admin/session', {
        method: 'DELETE',
        credentials: 'same-origin',
      });
    } catch {
      // Proceed resetting client state cleanly
    } finally {
      setAuthBusy(false);
      setUnlocked(false);
      setStageReady(false);
      setPinInput('');
      setPinError('');
      setStatusMessage(null);
      setExportError(null);
    }
  };

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQrOverrideImage(reader.result);
        setActiveKeyframeIdx(4);
        setExportError(null);
        setStatusMessage('Imej QR tersuai dimuatkan sementara sahaja dan tidak disimpan.');
      }
    };
    reader.onerror = () => {
      setExportError('Gagal membaca fail imej QR yang dipilih.');
    };
    reader.readAsDataURL(file);
  };

  const handleResetQr = () => {
    setQrOverrideUrl('');
    setQrOverrideImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setExportError(null);
    setStatusMessage('Kod QR dikembalikan ke pautan lokasi asal.');
  };

  const captureKeyframe = async (
    index: number,
    format: ExportImageFormat,
    fontEmbedCSS?: string,
  ): Promise<CapturedFrame> => {
    const overlayEl = overlayRef.current;
    if (!overlayEl) {
      throw new Error('Pratonton belum siap dimuatkan. Sila tunggu sebentar.');
    }
    setActiveKeyframeIdx(index);
    await waitForRenderSettle();
    const sceneSrc = SCENE_ASSETS[index] ?? SCENE_ASSETS[0];
    const dataUrl = await captureSceneComposite(sceneSrc, overlayEl, format, fontEmbedCSS);
    return { dataUrl };
  };

  const handleExportSingle = async () => {
    if (busyLabel) return;
    try {
      const ch = SCENE_CHAPTERS[activeKeyframeIdx];
      setBusyLabel(`Menjana Adegan ${ch.index} (${ch.label})...`);
      setStatusMessage(null);
      setExportError(null);
      const overlayEl = overlayRef.current;
      const fontEmbedCSS = overlayEl ? await prepareFontEmbedCss(overlayEl) : undefined;
      const frame = await captureKeyframe(activeKeyframeIdx, imageFormat, fontEmbedCSS);
      const ext = imageFormat === 'jpeg' ? 'jpg' : 'png';
      downloadDataUrl(frame.dataUrl, `kad-${ch.index}-${ch.id}-1080x1920.${ext}`);
      setStatusMessage(`Berjaya muat turun Adegan ${ch.index} (${ch.label}) pada saiz 1080×1920.`);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal menjana imej.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExportAllImages = async () => {
    if (busyLabel) return;
    const startIdx = activeKeyframeIdx;
    try {
      setStatusMessage(null);
      setExportError(null);
      const overlayEl = overlayRef.current;
      const fontEmbedCSS = overlayEl ? await prepareFontEmbedCss(overlayEl) : undefined;
      const ext = imageFormat === 'jpeg' ? 'jpg' : 'png';
      for (const ch of SCENE_CHAPTERS) {
        setBusyLabel(`Menjana imej ${ch.index + 1}/6: ${ch.label}...`);
        const frame = await captureKeyframe(ch.index, imageFormat, fontEmbedCSS);
        downloadDataUrl(frame.dataUrl, `kad-${ch.index}-${ch.id}-1080x1920.${ext}`);
      }
      setActiveKeyframeIdx(startIdx);
      setStatusMessage('Kesemua 6 kad (1080×1920) berjaya dimuat turun.');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal menjana kesemua imej.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExportPdf = async () => {
    if (busyLabel) return;
    const startIdx = activeKeyframeIdx;
    try {
      setStatusMessage(null);
      setExportError(null);
      const overlayEl = overlayRef.current;
      const fontEmbedCSS = overlayEl ? await prepareFontEmbedCss(overlayEl) : undefined;
      const frames: CapturedFrame[] = [];
      for (const ch of SCENE_CHAPTERS) {
        setBusyLabel(`Menjana halaman PDF ${ch.index + 1}/6: ${ch.label}...`);
        const frame = await captureKeyframe(ch.index, 'jpeg', fontEmbedCSS);
        frames.push(frame);
      }
      setBusyLabel('Menjana PDF 6 halaman...');
      exportMultiPagePdf(
        frames,
        pdfFormat,
        `${config.couple.shortName1}-${config.couple.shortName2}`,
      );
      setActiveKeyframeIdx(startIdx);
      setStatusMessage(
        pdfFormat === 'a6'
          ? 'PDF A6 (105×148mm, bingkai gading) berjaya dijana.'
          : 'PDF 9:16 Digital (108×192mm) berjaya dijana.',
      );
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Gagal menjana PDF.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (busyLabel) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIdx = (index + 1) % SCENE_CHAPTERS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIdx = (index - 1 + SCENE_CHAPTERS.length) % SCENE_CHAPTERS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = SCENE_CHAPTERS.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      setActiveKeyframeIdx(nextIdx);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  if (unlocked === null) {
    return (
      <div className="min-h-screen bg-studio-bg flex items-center justify-center p-5">
        <div
          role="status"
          aria-live="polite"
          className="frosted-chrome rounded-2xl border border-ui-border px-6 py-5 font-sans text-caption text-charcoal shadow-[0_14px_34px_rgba(34,24,28,0.14)]"
        >
          Menyemak sesi admin...
        </div>
      </div>
    );
  }

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-studio-bg flex items-center justify-center p-5">
        <a
          href="#admin-pin-input"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-plum focus:px-4 focus:py-2.5 focus:font-sans focus:text-caption focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-plum"
        >
          Langkau ke borang PIN
        </a>
        <main className="w-full max-w-sm">
          <form
            onSubmit={handleUnlock}
            aria-label="Log masuk Panel Admin"
            className="frosted-chrome w-full rounded-2xl border border-ui-border p-6 shadow-[0_14px_34px_rgba(34,24,28,0.14)]"
          >
            <div className="flex items-center gap-3 text-plum">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-plum/10">
                <Lock className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <h1 className="m-0 font-serif-card text-title font-bold">
                  Panel Admin
                </h1>
                <p className="m-0 font-sans text-micro text-muted">
                  {config.couple.shortName1} &amp; {config.couple.shortName2} · {config.siteUrl}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <label
                htmlFor="admin-pin-input"
                className="block font-sans text-micro font-semibold text-charcoal mb-1.5"
              >
                Masukkan PIN Admin
              </label>
              <input
                id="admin-pin-input"
                type="password"
                inputMode="numeric"
                autoFocus
                disabled={authBusy}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="••••••"
                aria-invalid={Boolean(pinError)}
                aria-describedby="admin-pin-note admin-pin-error"
                className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-white px-3.5 py-2.5 font-sans text-body tracking-[0.2em] text-charcoal placeholder:text-placeholder focus:border-plum disabled:opacity-50"
              />
              <p id="admin-pin-note" className="mt-1.5 mb-0 font-sans text-micro text-muted">
                Pengesahan PIN disemak oleh pelayan Cloudflare.
              </p>
              <div
                id="admin-pin-error"
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                className="mt-1.5 min-h-[1rem] font-sans text-micro font-semibold text-plum"
              >
                {pinError}
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="focus-ring mt-3 min-h-[44px] w-full rounded-lg bg-plum font-sans text-caption font-semibold text-white shadow-[0_2px_6px_rgba(109,29,70,0.25)] transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {authBusy ? 'Menyemak PIN...' : 'Buka Panel Admin'}
            </button>

            <div className="mt-4 flex items-center justify-between gap-2 font-sans text-micro text-muted">
              <a
                href="/"
                className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 hover:text-plum"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kad Digital</span>
              </a>
              <a
                href="/print/"
                className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2 hover:text-plum"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Kad Fizikal A6</span>
              </a>
            </div>
          </form>
        </main>
      </div>
    );
  }

  const activeChapter = SCENE_CHAPTERS[activeKeyframeIdx] ?? SCENE_CHAPTERS[0];

  const handleSectionChange = (section: AdminSection) => {
    if (busyLabel || section === activeSection) return;
    if (section === 'rsvp') {
      setStageReady(false);
    }
    setActiveSection(section);
  };

  const handleSectionKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (busyLabel) return;
    const sections: AdminSection[] = ['rsvp', 'eksport'];
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      nextIdx = (index + 1) % sections.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = sections.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      handleSectionChange(sections[nextIdx]);
      sectionTabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <div className="min-h-screen bg-studio-bg text-charcoal">
      <a
        href={activeSection === 'rsvp' ? '#admin-rsvp-main' : '#admin-export-main'}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-plum focus:px-4 focus:py-2.5 focus:font-sans focus:text-caption focus:font-semibold focus:text-white focus:outline-2 focus:outline-offset-2 focus:outline-plum"
      >
        Langkau ke kandungan admin
      </a>

      {/* Header Toolbar */}
      <header className="frosted-chrome sticky top-0 z-40 border-b border-ui-border px-4 py-2.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="m-0 font-serif-card text-title font-bold text-plum">
              {config.event.title} · {config.couple.shortName1} &amp; {config.couple.shortName2}
            </h1>
            <div className="font-sans text-micro text-muted">
              {activeSection === 'rsvp'
                ? 'Rekod Kehadiran Tetamu (Cloudflare D1)'
                : 'Studio Eksport 1080×1920 & PDF 6 Halaman'}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Bahagian panel admin"
              className="inline-flex flex-wrap gap-2 rounded-xl border border-ui-border bg-[#F2EFEA] p-1"
            >
              <button
                id="admin-tab-rsvp"
                ref={(el) => {
                  sectionTabRefs.current[0] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activeSection === 'rsvp'}
                aria-controls="admin-rsvp-main"
                tabIndex={activeSection === 'rsvp' ? 0 : -1}
                disabled={Boolean(busyLabel)}
                onKeyDown={(e) => handleSectionKeyDown(e, 0)}
                onClick={() => handleSectionChange('rsvp')}
                className={`focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 font-sans text-micro transition cursor-pointer disabled:opacity-50 ${
                  activeSection === 'rsvp'
                    ? 'bg-plum text-white font-semibold'
                    : 'text-charcoal font-medium hover:bg-plum/10'
                }`}
              >
                <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Senarai RSVP</span>
              </button>
              <button
                id="admin-tab-eksport"
                ref={(el) => {
                  sectionTabRefs.current[1] = el;
                }}
                type="button"
                role="tab"
                aria-selected={activeSection === 'eksport'}
                aria-controls="admin-export-main"
                tabIndex={activeSection === 'eksport' ? 0 : -1}
                disabled={Boolean(busyLabel)}
                onKeyDown={(e) => handleSectionKeyDown(e, 1)}
                onClick={() => handleSectionChange('eksport')}
                className={`focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 font-sans text-micro transition cursor-pointer disabled:opacity-50 ${
                  activeSection === 'eksport'
                    ? 'bg-plum text-white font-semibold'
                    : 'text-charcoal font-medium hover:bg-plum/10'
                }`}
              >
                <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Studio Eksport</span>
              </button>
            </div>

            <a
              href="/"
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3 font-sans text-micro font-medium text-charcoal hover:border-plum hover:text-plum"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kad Digital</span>
            </a>

            <a
              href="/print/"
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3 font-sans text-micro font-medium text-charcoal hover:border-plum hover:text-plum"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kad Fizikal A6</span>
            </a>

            <button
              type="button"
              disabled={Boolean(busyLabel) || authBusy}
              onClick={() => void handleLock()}
              className="focus-ring inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ui-border bg-white px-3 font-sans text-micro font-medium text-charcoal hover:border-plum hover:text-plum cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Kunci Semula</span>
            </button>
          </div>
        </div>

        {activeSection === 'eksport' && (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <div
              role="tablist"
              aria-label="Pilih adegan kad"
              className="inline-flex flex-wrap gap-2 rounded-xl border border-ui-border bg-[#F2EFEA] p-1"
            >
              {SCENE_CHAPTERS.map((ch, idx) => {
                const isActive = activeKeyframeIdx === ch.index;
                return (
                  <button
                    key={ch.id}
                    id={`scene-tab-${ch.index}`}
                    ref={(el) => {
                      tabRefs.current[idx] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls="admin-stage-panel"
                    tabIndex={isActive ? 0 : -1}
                    disabled={Boolean(busyLabel)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    onClick={() => setActiveKeyframeIdx(ch.index)}
                    className={`focus-ring min-h-[44px] rounded-lg px-3 font-sans text-micro transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      isActive
                        ? 'bg-plum text-white font-semibold'
                        : 'text-charcoal font-medium hover:bg-plum/10'
                    }`}
                  >
                    {ch.index}. {ch.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {activeSection === 'rsvp' ? (
        <main
          id="admin-rsvp-main"
          role="tabpanel"
          aria-labelledby="admin-tab-rsvp"
          tabIndex={-1}
          className="focus-ring"
        >
          <AdminRsvpPanel
            coupleSlug={`${config.couple.shortName1}-${config.couple.shortName2}`}
            onUnauthorized={handleUnauthorized}
          />
        </main>
      ) : (
        <main
          id="admin-export-main"
          role="tabpanel"
          aria-labelledby="admin-tab-eksport"
          tabIndex={-1}
          className="focus-ring mx-auto max-w-5xl px-4 py-7 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8 items-start justify-items-center"
        >
        {/* Exact 360x640 (9:16) Compositing Stage */}
        <div className="flex flex-col items-center gap-2">
          <div className="font-sans text-micro font-semibold tracking-[0.04em] text-studio-caption text-center">
            Pratonton 9:16 · Adegan {activeChapter.index}: {activeChapter.label} (Eksport 1080×1920)
          </div>
          <div
            id="admin-stage-panel"
            role="tabpanel"
            aria-labelledby={`scene-tab-${activeChapter.index}`}
            tabIndex={0}
            className="focus-ring stage-frame relative w-[296px] h-[526px] min-[400px]:w-[360px] min-[400px]:h-[640px] overflow-hidden rounded-[2px]"
          >
            <div className="relative w-[360px] h-[640px] origin-top-left scale-[0.822222] min-[400px]:scale-100">
              <StationeryStage
                activeScene={activeChapter.index}
                nextScene={activeChapter.index}
                dissolveProgress={0}
                isPlaying={false}
                reducedMotion
                isExportMode
                onActiveLoaded={() => setStageReady(true)}
              />
              <SceneOverlays
                config={config}
                activeScene={activeChapter.index}
                currentTime={activeChapter.keyframeTime}
                reducedMotion
                containerRef={overlayRef}
                qrOverrideUrl={qrOverrideUrl}
                qrOverrideImage={qrOverrideImage}
                isExportMode
              />
            </div>
          </div>
        </div>

        {/* Export & Override Controls */}
        <div className="w-full max-w-md space-y-4">
          {/* Panel 1: Image Export */}
          <section aria-labelledby="panel-image-title" className="frosted-chrome rounded-xl border border-ui-border p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="panel-image-title" className="m-0 font-serif-card text-title font-bold text-plum">
                1. Eksport Imej (1080×1920)
              </h2>
              <div className="inline-flex gap-2 rounded-lg border border-ui-border bg-[#F2EFEA] p-1">
                {(['png', 'jpeg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    aria-pressed={imageFormat === fmt}
                    disabled={Boolean(busyLabel)}
                    onClick={() => setImageFormat(fmt)}
                    className={`focus-ring min-h-[44px] min-w-[52px] rounded-[6px] px-3 font-sans text-micro font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      imageFormat === fmt ? 'bg-plum text-white' : 'text-charcoal'
                    }`}
                  >
                    {fmt === 'png' ? 'PNG' : 'JPEG'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                disabled={Boolean(busyLabel) || !stageReady}
                onClick={handleExportSingle}
                className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-plum bg-white px-3.5 font-sans text-caption font-semibold text-plum transition hover:bg-plum/5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Muat Turun Adegan {activeKeyframeIdx}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyLabel) || !stageReady}
                onClick={handleExportAllImages}
                className="focus-ring inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-plum px-3.5 font-sans text-caption font-semibold text-white shadow-[0_2px_6px_rgba(109,29,70,0.25)] transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <Images className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Muat Turun Semua (6)</span>
              </button>
            </div>
          </section>

          {/* Panel 2: PDF Export */}
          <section aria-labelledby="panel-pdf-title" className="frosted-chrome rounded-xl border border-ui-border p-4 space-y-3">
            <h2 id="panel-pdf-title" className="m-0 font-serif-card text-title font-bold text-plum">
              2. Eksport PDF (6 Halaman)
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={pdfFormat === '9x16'}
                disabled={Boolean(busyLabel)}
                onClick={() => setPdfFormat('9x16')}
                className={`focus-ring min-h-[44px] rounded-lg border px-3 py-2 font-sans text-micro font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  pdfFormat === '9x16'
                    ? 'border-plum bg-plum/10 text-plum'
                    : 'border-ui-border bg-white text-charcoal'
                }`}
              >
                9:16 Digital (108×192mm)
              </button>
              <button
                type="button"
                aria-pressed={pdfFormat === 'a6'}
                disabled={Boolean(busyLabel)}
                onClick={() => setPdfFormat('a6')}
                className={`focus-ring min-h-[44px] rounded-lg border px-3 py-2 font-sans text-micro font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  pdfFormat === 'a6'
                    ? 'border-plum bg-plum/10 text-plum'
                    : 'border-ui-border bg-white text-charcoal'
                }`}
              >
                A6 Cetak (105×148mm · bingkai gading)
              </button>
            </div>

            <button
              type="button"
              disabled={Boolean(busyLabel) || !stageReady}
              onClick={handleExportPdf}
              className="focus-ring flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-olive px-4 font-sans text-caption font-semibold text-white shadow-[0_2px_8px_rgba(61,74,38,0.25)] transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Jana &amp; Muat Turun PDF (6 Halaman)</span>
            </button>
          </section>

          {/* Panel 3: Custom QR Preview */}
          <section aria-labelledby="panel-qr-title" className="frosted-chrome rounded-xl border border-ui-border p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-olive">
                <QrCode className="w-4 h-4 shrink-0" aria-hidden="true" />
                <h2 id="panel-qr-title" className="m-0 font-serif-card text-title font-bold">
                  3. Pratonton QR Tersuai (Adegan 4)
                </h2>
              </div>
              {(qrOverrideUrl || qrOverrideImage) && (
                <button
                  type="button"
                  disabled={Boolean(busyLabel)}
                  onClick={handleResetQr}
                  className="focus-ring inline-flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 font-sans text-micro font-semibold text-plum hover:bg-plum/10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Set Semula</span>
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="qr-override-url"
                className="block font-sans text-micro font-semibold text-charcoal mb-1"
              >
                Ganti Pautan Lokasi (Kod QR dikemas kini serta-merta)
              </label>
              <input
                id="qr-override-url"
                type="url"
                disabled={Boolean(busyLabel)}
                value={qrOverrideUrl}
                onChange={(e) => {
                  setQrOverrideUrl(e.target.value);
                  setActiveKeyframeIdx(4);
                }}
                placeholder={config.event.locationUrl}
                aria-invalid={Boolean(qrValidationError)}
                aria-describedby="qr-url-validation"
                className="focus-ring min-h-[44px] w-full rounded-lg border border-ui-border bg-white px-3 py-2 font-sans text-caption text-charcoal placeholder:text-placeholder focus:border-plum disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <div
                id="qr-url-validation"
                role="alert"
                aria-live="assertive"
                aria-atomic="true"
                className="mt-1 min-h-[1rem] font-sans text-micro font-semibold text-plum"
              >
                {qrValidationError ?? ''}
              </div>
            </div>

            <div>
              <span
                id="qr-override-file-heading"
                className="block font-sans text-micro font-semibold text-charcoal mb-1.5"
              >
                Atau Muat Naik Imej QR Tersuai (Sementara sahaja — tidak disimpan)
              </span>
              <label
                htmlFor="qr-override-file"
                className={`has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-plum flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-dashed border-plum/60 bg-white px-3 py-2.5 font-sans text-caption font-medium text-plum hover:bg-plum/5 ${
                  busyLabel ? 'opacity-50 pointer-events-none cursor-not-allowed' : 'cursor-pointer'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{qrOverrideImage ? 'Tukar Imej QR Tersuai' : 'Pilih Fail PNG / SVG / JPEG'}</span>
                <input
                  ref={fileInputRef}
                  id="qr-override-file"
                  type="file"
                  accept="image/*"
                  disabled={Boolean(busyLabel)}
                  aria-describedby="qr-override-file-heading"
                  onChange={handleQrFileUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </section>

          {/* Persistent Live Status & Error Regions */}
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className={
              busyLabel || statusMessage
                ? 'rounded-xl border border-ui-border bg-white px-4 py-3 font-sans text-caption text-charcoal'
                : 'sr-only'
            }
          >
            {busyLabel ?? statusMessage ?? ''}
          </div>

          <div
            role="alert"
            aria-live="assertive"
            aria-atomic="true"
            className={
              exportError
                ? 'rounded-xl border border-plum bg-white px-4 py-3 font-sans text-caption font-semibold text-plum'
                : 'sr-only'
            }
          >
            {exportError ?? ''}
          </div>
        </div>
      </main>
      )}
    </div>
  );
}
