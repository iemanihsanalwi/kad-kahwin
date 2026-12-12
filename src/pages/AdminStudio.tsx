import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  Images,
  Lock,
  Printer,
  QrCode,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { WeddingConfig } from '../types/config';
import {
  SCENE_KEYFRAMES,
  createInitialMotionState,
  type StageMotionState,
} from '../types/stage';
import { StageCanvas } from '../components/StageCanvas';
import { SceneOverlays } from '../components/SceneOverlays';
import { useMasterTimeline } from '../hooks/useMasterTimeline';
import {
  captureCompositeFrame,
  downloadDataUrl,
  exportMultiPagePdf,
  waitForRenderSettle,
  type CapturedFrame,
  type ExportImageFormat,
  type ExportPdfFormat,
} from '../lib/exporter';

const SESSION_KEY = 'kad_admin_unlocked';

interface AdminStudioProps {
  config: WeddingConfig;
}

export default function AdminStudio({ config }: AdminStudioProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [stageReady, setStageReady] = useState(false);
  const [activeKeyframeIdx, setActiveKeyframeIdx] = useState(0);
  const [imageFormat, setImageFormat] = useState<ExportImageFormat>('png');
  const [pdfFormat, setPdfFormat] = useState<ExportPdfFormat>('9x16');
  const [qrOverrideUrl, setQrOverrideUrl] = useState('');
  const [qrOverrideImage, setQrOverrideImage] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const motionStateRef = useRef<StageMotionState>(createInitialMotionState());
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const { seek } = useMasterTimeline({
    containerRef: overlayRef,
    motionStateRef,
    autoPlay: false,
    ready: unlocked && stageReady,
  });

  useEffect(() => {
    if (!unlocked || !stageReady) return;
    const kf = SCENE_KEYFRAMES[activeKeyframeIdx] ?? SCENE_KEYFRAMES[0];
    seek(kf.time, true);
  }, [unlocked, stageReady, activeKeyframeIdx, seek]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === config.admin.pin) {
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        // Ignore storage errors in private contexts
      }
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Kod PIN tidak sah. Sila cuba lagi.');
    }
  };

  const handleCanvasCreated = useCallback((canvas: HTMLCanvasElement) => {
    webglCanvasRef.current = canvas;
  }, []);

  const handleStageReady = useCallback(() => {
    setStageReady(true);
  }, []);

  const handleQrFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setQrOverrideImage(reader.result);
        setStatusMessage('Imej QR tersuai dimuatkan dalam memori pelayar.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetQr = () => {
    setQrOverrideUrl('');
    setQrOverrideImage(null);
    setStatusMessage('Kod QR dikembalikan ke URL asal dalam wedding.config.json.');
  };

  const captureKeyframe = async (index: number, format: ExportImageFormat): Promise<CapturedFrame> => {
    const webglCanvas = webglCanvasRef.current;
    const overlayEl = overlayRef.current;
    if (!webglCanvas || !overlayEl) {
      throw new Error('Kanvas WebGL belum bersedia.');
    }
    const kf = SCENE_KEYFRAMES[index];
    setActiveKeyframeIdx(index);
    seek(kf.time, true);
    await waitForRenderSettle();
    const dataUrl = await captureCompositeFrame(webglCanvas, overlayEl, format);
    return { id: kf.id, label: kf.label, dataUrl };
  };

  const handleExportSingle = async () => {
    if (busyLabel) return;
    try {
      const kf = SCENE_KEYFRAMES[activeKeyframeIdx];
      setBusyLabel(`Menjana ${kf.label} (1080×1920)...`);
      setStatusMessage(null);
      const frame = await captureKeyframe(activeKeyframeIdx, imageFormat);
      const ext = imageFormat === 'jpeg' ? 'jpg' : 'png';
      downloadDataUrl(frame.dataUrl, `kad-${kf.index}-${kf.id}-1080x1920.${ext}`);
      setStatusMessage(`Berjaya muat turun Scene ${kf.index} (${kf.label}) pada 1080×1920.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal menjana imej.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExportAllImages = async () => {
    if (busyLabel) return;
    const startIdx = activeKeyframeIdx;
    try {
      setStatusMessage(null);
      const ext = imageFormat === 'jpeg' ? 'jpg' : 'png';
      for (const kf of SCENE_KEYFRAMES) {
        setBusyLabel(`Menjana ${kf.index + 1}/6: ${kf.label}...`);
        const frame = await captureKeyframe(kf.index, imageFormat);
        downloadDataUrl(frame.dataUrl, `kad-${kf.index}-${kf.id}-1080x1920.${ext}`);
      }
      setActiveKeyframeIdx(startIdx);
      setStatusMessage('Kesemua 6 kad (1080×1920) berjaya dimuat turun.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal menjana kesemua imej.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExportPdf = async () => {
    if (busyLabel) return;
    const startIdx = activeKeyframeIdx;
    try {
      setStatusMessage(null);
      const frames: CapturedFrame[] = [];
      for (const kf of SCENE_KEYFRAMES) {
        setBusyLabel(`Komposit PDF ${kf.index + 1}/6: ${kf.label}...`);
        const frame = await captureKeyframe(kf.index, 'jpeg');
        frames.push(frame);
      }
      setBusyLabel('Menjana PDF berbilang muka surat...');
      exportMultiPagePdf(
        frames,
        pdfFormat,
        `${config.couple.shortName1}-${config.couple.shortName2}`,
      );
      setActiveKeyframeIdx(startIdx);
      setStatusMessage(
        `PDF ${pdfFormat === 'a6' ? 'A6 (105×148mm)' : '9:16 Digital (108×192mm)'} berjaya dijana.`,
      );
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Gagal menjana PDF.');
    } finally {
      setBusyLabel(null);
    }
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-[#EAE7E2] flex items-center justify-center p-5">
        <form
          onSubmit={handleUnlock}
          className="frosted-chrome w-full max-w-sm rounded-2xl border p-6 shadow-[0_14px_34px_rgba(34,24,28,0.14)]"
        >
          <div className="flex items-center gap-2.5 text-[#6D1D46]">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6D1D46]/10">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h1 className="m-0 font-serif-card text-[20px] font-bold">
                Studio Eksport Admin
              </h1>
              <p className="m-0 font-sans-ui text-[11px] text-[#5C5750]">
                {config.couple.shortName1} &amp; {config.couple.shortName2} · {config.siteUrl}
              </p>
            </div>
          </div>

          <div className="mt-5">
            <label
              htmlFor="admin-pin-input"
              className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1.5"
            >
              Masukkan PIN Admin
            </label>
            <input
              id="admin-pin-input"
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••••"
              className="w-full rounded-lg border border-[#D4CFC7] bg-white px-3.5 py-2.5 font-sans-ui text-[14px] tracking-[0.2em] text-[#2B2B2B] focus:border-[#6D1D46] focus:outline-none"
            />
            {pinError && (
              <p className="mt-1.5 mb-0 font-sans-ui text-[11px] font-medium text-[#6D1D46]">
                {pinError}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="mt-4 w-full rounded-lg bg-[#6D1D46] py-2.5 font-sans-ui text-[12px] font-semibold text-white shadow-[0_2px_6px_rgba(109,29,70,0.25)] transition hover:brightness-110 cursor-pointer"
          >
            Buka Studio Eksport
          </button>

          <div className="mt-4 flex items-center justify-between text-[11px] font-sans-ui text-[#5C5750]">
            <a href="/" className="inline-flex items-center gap-1 hover:text-[#6D1D46]">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kad Digital</span>
            </a>
            <a href="/print/" className="inline-flex items-center gap-1 hover:text-[#6D1D46]">
              <Printer className="w-3.5 h-3.5" />
              <span>Kad Fizikal A6</span>
            </a>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#EAE7E2] text-[#2B2B2B]">
      {/* Toolbar matching physical card .toolbar & .mode-group */}
      <header className="frosted-chrome sticky top-0 z-50 border-b px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-serif-card text-[18px] font-bold text-[#6D1D46]">
            {config.event.title} · {config.couple.shortName1} &amp; {config.couple.shortName2}
          </div>
          <div className="font-sans-ui text-[11px] text-[#5C5750]">
            Studio Eksport 1080×1920 &amp; PDF Berbilang Muka Surat
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Pilih adegan kad"
            className="inline-flex flex-wrap gap-0.5 rounded-lg border border-[#D4CFC7] bg-[#F2EFEA] p-[3px]"
          >
            {SCENE_KEYFRAMES.map((kf) => {
              const isActive = activeKeyframeIdx === kf.index;
              return (
                <button
                  key={kf.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  disabled={Boolean(busyLabel)}
                  onClick={() => setActiveKeyframeIdx(kf.index)}
                  className={`rounded-[6px] px-2.5 py-1.5 font-sans-ui text-[11px] transition cursor-pointer ${
                    isActive
                      ? 'bg-[#6D1D46] text-white font-semibold'
                      : 'text-[#2B2B2B] font-medium hover:bg-[#6D1D46]/8'
                  }`}
                >
                  {kf.index}. {kf.label}
                </button>
              );
            })}
          </div>

          <a
            href="/"
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC7] bg-white px-3 py-1.5 font-sans-ui text-[11px] font-medium text-[#2B2B2B] hover:border-[#6D1D46] hover:text-[#6D1D46]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kad Digital</span>
          </a>

          <a
            href="/print/"
            className="inline-flex items-center gap-1 rounded-lg border border-[#D4CFC7] bg-white px-3 py-1.5 font-sans-ui text-[11px] font-medium text-[#2B2B2B] hover:border-[#6D1D46] hover:text-[#6D1D46]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>A6 Print</span>
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-7 grid grid-cols-1 lg:grid-cols-[auto_1fr] gap-8 items-start justify-items-center">
        {/* Exact 360x640 (9:16) Compositing Stage */}
        <div className="flex flex-col items-center gap-2">
          <div className="font-sans-ui text-[11px] font-semibold tracking-[0.06em] text-[#6B655E]">
            Pratonton Komposit 9:16 · t = {SCENE_KEYFRAMES[activeKeyframeIdx]?.time.toFixed(1)}s (Eksport 1080×1920)
          </div>
          <div className="stage-frame relative w-[360px] h-[640px] overflow-hidden rounded-[2px]">
            <StageCanvas
              motionStateRef={motionStateRef}
              onReady={handleStageReady}
              onCanvasCreated={handleCanvasCreated}
              dpr={3}
              disableParallax
              enablePostprocessing={false}
            />
            <SceneOverlays
              config={config}
              containerRef={overlayRef}
              qrOverrideUrl={qrOverrideUrl}
              qrOverrideImage={qrOverrideImage}
              isExportMode
            />
          </div>
        </div>

        {/* Export & Override Controls */}
        <div className="w-full max-w-md space-y-4">
          {/* Image Export Panel */}
          <section className="frosted-chrome rounded-xl border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="m-0 font-serif-card text-[18px] font-bold text-[#6D1D46]">
                1. Eksport Imej (1080×1920)
              </h2>
              <div className="inline-flex rounded-lg border border-[#D4CFC7] bg-[#F2EFEA] p-[2px]">
                {(['png', 'jpeg'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setImageFormat(fmt)}
                    className={`rounded-[6px] px-2.5 py-1 font-sans-ui text-[10.5px] font-semibold cursor-pointer ${
                      imageFormat === fmt ? 'bg-[#6D1D46] text-white' : 'text-[#2B2B2B]'
                    }`}
                  >
                    {fmt === 'png' ? 'PNG' : 'JPEG'}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyLabel) || !stageReady}
                onClick={handleExportSingle}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#6D1D46] bg-white px-3.5 py-2.5 font-sans-ui text-[11.5px] font-semibold text-[#6D1D46] transition hover:bg-[#6D1D46]/5 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Muat Turun Scene {activeKeyframeIdx}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(busyLabel) || !stageReady}
                onClick={handleExportAllImages}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6D1D46] px-3.5 py-2.5 font-sans-ui text-[11.5px] font-semibold text-white shadow-[0_2px_6px_rgba(109,29,70,0.25)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
              >
                <Images className="w-3.5 h-3.5" />
                <span>Muat Turun Semua (6)</span>
              </button>
            </div>
          </section>

          {/* PDF Export Panel */}
          <section className="frosted-chrome rounded-xl border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="m-0 font-serif-card text-[18px] font-bold text-[#6D1D46]">
                2. Eksport PDF Berbilang Muka Surat
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPdfFormat('9x16')}
                className={`rounded-lg border px-3 py-2 font-sans-ui text-[11px] font-semibold cursor-pointer ${
                  pdfFormat === '9x16'
                    ? 'border-[#6D1D46] bg-[#6D1D46]/10 text-[#6D1D46]'
                    : 'border-[#D4CFC7] bg-white text-[#2B2B2B]'
                }`}
              >
                9:16 Digital E-Card
              </button>
              <button
                type="button"
                onClick={() => setPdfFormat('a6')}
                className={`rounded-lg border px-3 py-2 font-sans-ui text-[11px] font-semibold cursor-pointer ${
                  pdfFormat === 'a6'
                    ? 'border-[#6D1D46] bg-[#6D1D46]/10 text-[#6D1D46]'
                    : 'border-[#D4CFC7] bg-white text-[#2B2B2B]'
                }`}
              >
                A6 Cetak (105×148mm)
              </button>
            </div>

            <button
              type="button"
              disabled={Boolean(busyLabel) || !stageReady}
              onClick={handleExportPdf}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#3D4A26] px-4 py-2.5 font-sans-ui text-[12px] font-semibold text-white shadow-[0_2px_8px_rgba(61,74,38,0.25)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              <FileText className="w-4 h-4" />
              <span>Jana &amp; Muat Turun PDF (6 Halaman)</span>
            </button>
          </section>

          {/* Custom QR / URL Override Panel */}
          <section className="frosted-chrome rounded-xl border p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[#3D4A26]">
                <QrCode className="w-4 h-4" />
                <h2 className="m-0 font-serif-card text-[18px] font-bold">
                  3. Pratonton QR Tersuai (Scene 4)
                </h2>
              </div>
              {(qrOverrideUrl || qrOverrideImage) && (
                <button
                  type="button"
                  onClick={handleResetQr}
                  className="inline-flex items-center gap-1 font-sans-ui text-[10.5px] font-semibold text-[#6D1D46] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Set Semula</span>
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="qr-override-url"
                className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1"
              >
                Ganti Pautan Lokasi (Penjana QR Vektor Langsung)
              </label>
              <input
                id="qr-override-url"
                type="url"
                value={qrOverrideUrl}
                onChange={(e) => {
                  setQrOverrideUrl(e.target.value);
                  setActiveKeyframeIdx(4);
                }}
                placeholder={config.event.locationUrl}
                className="w-full rounded-lg border border-[#D4CFC7] bg-white px-3 py-2 font-sans-ui text-[11.5px] text-[#2B2B2B] focus:border-[#6D1D46] focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-sans-ui text-[11px] font-semibold text-[#2B2B2B] mb-1">
                Atau Muat Naik Imej QR Tersuai (Memori Pelayar)
              </label>
              <label className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-[#6D1D46]/50 bg-white px-3 py-2.5 font-sans-ui text-[11.5px] font-medium text-[#6D1D46] hover:bg-[#6D1D46]/5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{qrOverrideImage ? 'Tukar Imej QR Tersuai' : 'Pilih Fail PNG / SVG / JPG'}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleQrFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </section>

          {(busyLabel || statusMessage) && (
            <div className="rounded-xl border border-[#D4CFC7] bg-white px-4 py-3 font-sans-ui text-[11.5px] text-[#2B2B2B]">
              {busyLabel ?? statusMessage}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
