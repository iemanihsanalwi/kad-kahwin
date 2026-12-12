import { getFontEmbedCSS, toCanvas } from 'html-to-image';
import { jsPDF } from 'jspdf';

export type ExportImageFormat = 'png' | 'jpeg';
export type ExportPdfFormat = '9x16' | 'a6';

export interface CapturedFrame {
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

export async function prepareFontEmbedCss(overlayEl: HTMLElement): Promise<string | undefined> {
  try {
    return await getFontEmbedCSS(overlayEl);
  } catch {
    return undefined;
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuatkan imej latar adegan.'));
    img.src = src;
  });
}

export async function captureSceneComposite(
  sceneSrc: string,
  overlayEl: HTMLElement,
  format: ExportImageFormat = 'png',
  fontEmbedCSS?: string,
): Promise<string> {
  const targetWidth = 1080;
  const targetHeight = 1920;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = targetWidth;
  outCanvas.height = targetHeight;

  const ctx = outCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Pelayar tidak menyokong penjanaan imej.');
  }

  const bgImage = await loadImage(sceneSrc);

  ctx.fillStyle = '#FAF9F7';
  ctx.fillRect(0, 0, targetWidth, targetHeight);

  // Draw background image with exact object-fit: cover math
  const srcRatio = bgImage.naturalWidth / Math.max(1, bgImage.naturalHeight);
  const dstRatio = targetWidth / targetHeight;
  let drawW = targetWidth;
  let drawH = targetHeight;
  let drawX = 0;
  let drawY = 0;

  if (srcRatio > dstRatio) {
    drawW = targetHeight * srcRatio;
    drawX = (targetWidth - drawW) / 2;
  } else if (srcRatio < dstRatio) {
    drawH = targetWidth / srcRatio;
    drawY = (targetHeight - drawH) / 2;
  }

  ctx.drawImage(bgImage, drawX, drawY, drawW, drawH);

  const overlayCanvas = await toCanvas(overlayEl, {
    width: overlayEl.clientWidth || 360,
    height: overlayEl.clientHeight || 640,
    pixelRatio: 3,
    backgroundColor: 'transparent',
    cacheBust: false,
    fontEmbedCSS,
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
      const fitWidth = (pageHeight * 9) / 16;
      const offsetX = (pageWidth - fitWidth) / 2;
      doc.addImage(frame.dataUrl, imgType, offsetX, 0, fitWidth, pageHeight, undefined, 'FAST');
    }
  });

  const suffix = paper === 'a6' ? 'A6' : '9x16';
  doc.save(`Kad-Kahwin-${coupleLabel}-${suffix}.pdf`);
}
