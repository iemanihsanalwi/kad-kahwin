import { toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';

export type ExportImageFormat = 'png' | 'jpeg';
export type ExportPdfFormat = '9x16' | 'a6';

export interface CapturedFrame {
  label: string;
  id: string;
  dataUrl: string;
}

function nextAnimationFrame(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

export async function waitForRenderSettle(): Promise<void> {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  await nextAnimationFrame();
  await nextAnimationFrame();
}

export async function captureCompositeFrame(
  webglCanvas: HTMLCanvasElement,
  overlayEl: HTMLElement,
  format: ExportImageFormat = 'png',
): Promise<string> {
  await waitForRenderSettle();

  const targetWidth = 1080;
  const targetHeight = 1920;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetWidth;
  outCanvas.height = targetHeight;

  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable');
  }

  ctx.fillStyle = '#FAF9F7';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(webglCanvas, 0, 0, targetWidth, targetHeight);

  const overlayCanvas = await toCanvas(overlayEl, {
    width: overlayEl.clientWidth || 360,
    height: overlayEl.clientHeight || 640,
    pixelRatio: 3,
    backgroundColor: 'transparent',
    cacheBust: false,
  });

  ctx.drawImage(overlayCanvas, 0, 0, targetWidth, targetHeight);

  if (format === 'jpeg') {
    return outCanvas.toDataURL('image/jpeg', 0.94);
  }
  return outCanvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportMultiPagePdf(
  frames: CapturedFrame[],
  paper: ExportPdfFormat,
  coupleLabel = 'Alya-Ieman',
): void {
  if (frames.length === 0) return;

  const pageWidth = paper === 'a6' ? 105 : 108;
  const pageHeight = paper === 'a6' ? 148 : 192;

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pageWidth, pageHeight],
    compress: true,
  });

  frames.forEach((frame, index) => {
    if (index > 0) {
      doc.addPage([pageWidth, pageHeight], 'portrait');
    }

    doc.setFillColor(250, 249, 247);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    const imgType = frame.dataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';

    if (paper === '9x16') {
      doc.addImage(frame.dataUrl, imgType, 0, 0, pageWidth, pageHeight, undefined, 'FAST');
    } else {
      // Fit 9:16 cleanly inside A6 (105x148mm) with zero distortion on #FAF9F7 cotton paper
      const fitWidth = (pageHeight * 9) / 16; // 83.25mm
      const offsetX = (pageWidth - fitWidth) / 2;
      doc.addImage(frame.dataUrl, imgType, offsetX, 0, fitWidth, pageHeight, undefined, 'FAST');
    }
  });

  const suffix = paper === 'a6' ? 'A6' : '9x16';
  doc.save(`Kad-Kahwin-${coupleLabel}-${suffix}.pdf`);
}
