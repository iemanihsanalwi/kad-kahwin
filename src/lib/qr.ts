/**
 * Self-contained, standards-compliant QR Code (ISO/IEC 18004) SVG generator.
 * Ported directly from the physical card qr.js engine.
 * Supports UTF-8 Byte mode across Versions 1–10 and Error Correction Levels L/M/Q/H.
 * Outputs a single crisp vector <path> SVG guaranteed scannable on screen and in print.
 */

export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrSvgOptions {
  ecc?: QrEccLevel;
  quietZone?: number;
  color?: string;
  bg?: string;
}

export interface QrMatrix {
  version: number;
  size: number;
  ecc: QrEccLevel;
  mask: number;
  modules: boolean[][];
}

const ECC_FORMAT_BITS: Record<QrEccLevel, number> = { L: 1, M: 0, Q: 3, H: 2 };

const ECC_CODEWORDS_PER_BLOCK: Record<QrEccLevel, number[]> = {
  L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
  M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
  Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
  H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28],
};

const NUM_ECC_BLOCKS: Record<QrEccLevel, number[]> = {
  L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
  M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
  Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
  H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8],
};

const PENALTY_N1 = 3;
const PENALTY_N2 = 3;
const PENALTY_N3 = 40;
const PENALTY_N4 = 10;

function toUtf8Bytes(str: string): number[] {
  return Array.from(new TextEncoder().encode(str));
}

function getNumRawDataModules(ver: number): number {
  let result = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const numAlign = Math.floor(ver / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (ver >= 7) {
      result -= 36;
    }
  }
  return result;
}

function getNumDataCodewords(ver: number, ecc: QrEccLevel): number {
  return (
    Math.floor(getNumRawDataModules(ver) / 8) -
    ECC_CODEWORDS_PER_BLOCK[ecc][ver] * NUM_ECC_BLOCKS[ecc][ver]
  );
}

function appendBits(val: number, len: number, bb: number[]): void {
  for (let i = len - 1; i >= 0; i--) {
    bb.push((val >>> i) & 1);
  }
}

function reedSolomonMultiply(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

function reedSolomonComputeDivisor(degree: number): number[] {
  const result: number[] = [];
  for (let i = 0; i < degree - 1; i++) {
    result.push(0);
  }
  result.push(1);
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = reedSolomonMultiply(result[j], root);
      if (j + 1 < result.length) {
        result[j] ^= result[j + 1];
      }
    }
    root = reedSolomonMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonComputeRemainder(data: number[], divisor: number[]): number[] {
  const result = divisor.map(() => 0);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ (result.shift() ?? 0);
    result.push(0);
    for (let j = 0; j < divisor.length; j++) {
      result[j] ^= reedSolomonMultiply(divisor[j], factor);
    }
  }
  return result;
}

function getAlignmentPatternPositions(ver: number): number[] {
  if (ver === 1) return [];
  const numAlign = Math.floor(ver / 7) + 2;
  const step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
  const result = [6];
  for (let pos = ver * 4 + 10; result.length < numAlign; pos -= step) {
    result.splice(1, 0, pos);
  }
  return result;
}

export function encodeQrMatrix(text: string, ecc: QrEccLevel = 'M'): QrMatrix {
  const bytes = toUtf8Bytes(text);

  let version = -1;
  let dataCapacityBytes = 0;
  for (let v = 1; v <= 10; v++) {
    const ccBits = v <= 9 ? 8 : 16;
    const neededBits = 4 + ccBits + bytes.length * 8;
    const capBytes = getNumDataCodewords(v, ecc);
    if (neededBits <= capBytes * 8) {
      version = v;
      dataCapacityBytes = capBytes;
      break;
    }
  }
  if (version === -1) {
    throw new Error('Input too long for QR versions 1..10');
  }

  const bits: number[] = [];
  appendBits(0x4, 4, bits);
  appendBits(bytes.length, version <= 9 ? 8 : 16, bits);
  for (let i = 0; i < bytes.length; i++) {
    appendBits(bytes[i], 8, bits);
  }

  const capacityBits = dataCapacityBytes * 8;
  appendBits(0, Math.min(4, capacityBits - bits.length), bits);
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }
  for (let padByte = 0xec; bits.length < capacityBits; padByte ^= 0xec ^ 0x11) {
    appendBits(padByte, 8, bits);
  }

  const dataCodewords = new Array<number>(dataCapacityBytes).fill(0);
  for (let bi = 0; bi < bits.length; bi++) {
    dataCodewords[bi >>> 3] |= bits[bi] << (7 - (bi & 7));
  }

  const numBlocks = NUM_ECC_BLOCKS[ecc][version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecc][version];
  const rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);

  const blocks: number[][] = [];
  const rsDiv = reedSolomonComputeDivisor(blockEccLen);
  let offset = 0;
  for (let b = 0; b < numBlocks; b++) {
    const datLen = shortBlockLen - blockEccLen + (b < numShortBlocks ? 0 : 1);
    const dat = dataCodewords.slice(offset, offset + datLen);
    offset += datLen;
    const ec = reedSolomonComputeRemainder(dat, rsDiv);
    if (b < numShortBlocks) {
      dat.push(0);
    }
    blocks.push(dat.concat(ec));
  }

  const allCodewords: number[] = [];
  for (let c = 0; c < blocks[0].length; c++) {
    for (let bk = 0; bk < blocks.length; bk++) {
      if (c !== shortBlockLen - blockEccLen || bk >= numShortBlocks) {
        allCodewords.push(blocks[bk][c]);
      }
    }
  }

  const size = version * 4 + 17;
  const modules: boolean[][] = [];
  const isFunction: boolean[][] = [];
  for (let y = 0; y < size; y++) {
    modules.push(new Array<boolean>(size).fill(false));
    isFunction.push(new Array<boolean>(size).fill(false));
  }

  function setFunctionModule(x: number, y: number, isDark: boolean): void {
    modules[y][x] = isDark;
    isFunction[y][x] = true;
  }

  function drawFinderPattern(cx: number, cy: number): void {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy));
        const xx = cx + dx;
        const yy = cy + dy;
        if (0 <= xx && xx < size && 0 <= yy && yy < size) {
          setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
        }
      }
    }
  }

  function drawAlignmentPattern(cx: number, cy: number): void {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        setFunctionModule(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
      }
    }
  }

  for (let t = 0; t < size; t++) {
    setFunctionModule(6, t, t % 2 === 0);
    setFunctionModule(t, 6, t % 2 === 0);
  }

  drawFinderPattern(3, 3);
  drawFinderPattern(size - 4, 3);
  drawFinderPattern(3, size - 4);

  const alignPos = getAlignmentPatternPositions(version);
  for (let ai = 0; ai < alignPos.length; ai++) {
    for (let aj = 0; aj < alignPos.length; aj++) {
      if (
        !(
          (ai === 0 && aj === 0) ||
          (ai === 0 && aj === alignPos.length - 1) ||
          (ai === alignPos.length - 1 && aj === 0)
        )
      ) {
        drawAlignmentPattern(alignPos[ai], alignPos[aj]);
      }
    }
  }

  function drawFormatBits(mask: number): void {
    const data = (ECC_FORMAT_BITS[ecc] << 3) | mask;
    let rem = data;
    for (let fi = 0; fi < 10; fi++) {
      rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    }
    const bits15 = ((data << 10) | rem) ^ 0x5412;

    for (let k = 0; k <= 5; k++) setFunctionModule(8, k, ((bits15 >>> k) & 1) !== 0);
    setFunctionModule(8, 7, ((bits15 >>> 6) & 1) !== 0);
    setFunctionModule(8, 8, ((bits15 >>> 7) & 1) !== 0);
    setFunctionModule(7, 8, ((bits15 >>> 8) & 1) !== 0);
    for (let k2 = 9; k2 < 15; k2++) setFunctionModule(14 - k2, 8, ((bits15 >>> k2) & 1) !== 0);

    for (let k3 = 0; k3 < 8; k3++) setFunctionModule(size - 1 - k3, 8, ((bits15 >>> k3) & 1) !== 0);
    for (let k4 = 8; k4 < 15; k4++) setFunctionModule(8, size - 15 + k4, ((bits15 >>> k4) & 1) !== 0);
    setFunctionModule(8, size - 8, true);
  }

  function drawVersion(): void {
    if (version < 7) return;
    let rem = version;
    for (let vi = 0; vi < 12; vi++) {
      rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
    }
    const bits18 = (version << 12) | rem;
    for (let n = 0; n < 18; n++) {
      const bit = ((bits18 >>> n) & 1) !== 0;
      const a = size - 11 + (n % 3);
      const b2 = Math.floor(n / 3);
      setFunctionModule(a, b2, bit);
      setFunctionModule(b2, a, bit);
    }
  }

  drawFormatBits(0);
  drawVersion();

  let bitIdx = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < size; vert++) {
      for (let j2 = 0; j2 < 2; j2++) {
        const x = right - j2;
        const upward = ((right + 1) & 2) === 0;
        const y2 = upward ? size - 1 - vert : vert;
        if (!isFunction[y2][x] && bitIdx < allCodewords.length * 8) {
          modules[y2][x] = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
          bitIdx++;
        }
      }
    }
  }

  function applyMask(mask: number): void {
    for (let my = 0; my < size; my++) {
      for (let mx = 0; mx < size; mx++) {
        if (isFunction[my][mx]) continue;
        let invert = false;
        switch (mask) {
          case 0:
            invert = (mx + my) % 2 === 0;
            break;
          case 1:
            invert = my % 2 === 0;
            break;
          case 2:
            invert = mx % 3 === 0;
            break;
          case 3:
            invert = (mx + my) % 3 === 0;
            break;
          case 4:
            invert = (Math.floor(mx / 3) + Math.floor(my / 2)) % 2 === 0;
            break;
          case 5:
            invert = ((mx * my) % 2) + ((mx * my) % 3) === 0;
            break;
          case 6:
            invert = (((mx * my) % 2) + ((mx * my) % 3)) % 2 === 0;
            break;
          case 7:
            invert = (((mx + my) % 2) + ((mx * my) % 3)) % 2 === 0;
            break;
        }
        modules[my][mx] = modules[my][mx] !== invert;
      }
    }
  }

  function finderPenaltyCountPatterns(runHistory: number[]): number {
    const n = runHistory[1];
    const core =
      n > 0 &&
      runHistory[2] === n &&
      runHistory[3] === n * 3 &&
      runHistory[4] === n &&
      runHistory[5] === n;
    return (
      (core && runHistory[0] >= n * 4 && runHistory[6] >= n ? 1 : 0) +
      (core && runHistory[6] >= n * 4 && runHistory[0] >= n ? 1 : 0)
    );
  }

  function finderPenaltyAddHistory(currentRunLength: number, runHistory: number[]): void {
    if (runHistory[0] === 0) currentRunLength += size;
    runHistory.pop();
    runHistory.unshift(currentRunLength);
  }

  function finderPenaltyTerminateAndCount(
    currentRunColor: boolean,
    currentRunLength: number,
    runHistory: number[],
  ): number {
    if (currentRunColor) {
      finderPenaltyAddHistory(currentRunLength, runHistory);
      currentRunLength = 0;
    }
    currentRunLength += size;
    finderPenaltyAddHistory(currentRunLength, runHistory);
    return finderPenaltyCountPatterns(runHistory);
  }

  function getPenaltyScore(): number {
    let result = 0;

    for (let y = 0; y < size; y++) {
      let runColor = false;
      let runX = 0;
      const runHistory = [0, 0, 0, 0, 0, 0, 0];
      for (let x = 0; x < size; x++) {
        if (modules[y][x] === runColor) {
          runX++;
          if (runX === 5) result += PENALTY_N1;
          else if (runX > 5) result++;
        } else {
          finderPenaltyAddHistory(runX, runHistory);
          if (!runColor) result += finderPenaltyCountPatterns(runHistory) * PENALTY_N3;
          runColor = modules[y][x];
          runX = 1;
        }
      }
      result += finderPenaltyTerminateAndCount(runColor, runX, runHistory) * PENALTY_N3;
    }

    for (let x2 = 0; x2 < size; x2++) {
      let runColor2 = false;
      let runY = 0;
      const runHistory2 = [0, 0, 0, 0, 0, 0, 0];
      for (let y2 = 0; y2 < size; y2++) {
        if (modules[y2][x2] === runColor2) {
          runY++;
          if (runY === 5) result += PENALTY_N1;
          else if (runY > 5) result++;
        } else {
          finderPenaltyAddHistory(runY, runHistory2);
          if (!runColor2) result += finderPenaltyCountPatterns(runHistory2) * PENALTY_N3;
          runColor2 = modules[y2][x2];
          runY = 1;
        }
      }
      result += finderPenaltyTerminateAndCount(runColor2, runY, runHistory2) * PENALTY_N3;
    }

    for (let y3 = 0; y3 < size - 1; y3++) {
      for (let x3 = 0; x3 < size - 1; x3++) {
        const color = modules[y3][x3];
        if (
          color === modules[y3][x3 + 1] &&
          color === modules[y3 + 1][x3] &&
          color === modules[y3 + 1][x3 + 1]
        ) {
          result += PENALTY_N2;
        }
      }
    }

    let dark = 0;
    for (let y4 = 0; y4 < size; y4++) {
      for (let x4 = 0; x4 < size; x4++) {
        if (modules[y4][x4]) dark++;
      }
    }
    const total = size * size;
    const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
    result += k * PENALTY_N4;
    return result;
  }

  let minPenalty = Infinity;
  let bestMask = 0;
  for (let mask = 0; mask < 8; mask++) {
    applyMask(mask);
    drawFormatBits(mask);
    const penalty = getPenaltyScore();
    if (penalty < minPenalty) {
      minPenalty = penalty;
      bestMask = mask;
    }
    applyMask(mask);
  }

  applyMask(bestMask);
  drawFormatBits(bestMask);

  return {
    version,
    size,
    ecc,
    mask: bestMask,
    modules,
  };
}

export function qrMatrixToSvg(qr: QrMatrix, options: QrSvgOptions = {}): string {
  const quietZone = typeof options.quietZone === 'number' ? options.quietZone : 2;
  const fg = options.color ?? '#000000';
  const bg = options.bg ?? '#FFFFFF';
  const total = qr.size + quietZone * 2;
  const parts: string[] = [];

  for (let y = 0; y < qr.size; y++) {
    let x = 0;
    while (x < qr.size) {
      if (qr.modules[y][x]) {
        const start = x;
        while (x < qr.size && qr.modules[y][x]) {
          x++;
        }
        const len = x - start;
        parts.push(`M${start + quietZone},${y + quietZone}h${len}v1h-${len}z`);
      } else {
        x++;
      }
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="Kod QR Lokasi Majlis">` +
    `<rect width="${total}" height="${total}" fill="${bg}"/>` +
    `<path d="${parts.join('')}" fill="${fg}"/>` +
    `</svg>`
  );
}

export function generateQrSvg(text: string, options: QrSvgOptions = {}): string {
  const safeText = text.trim() || 'https://majlisalya.iemanalya.com';
  const qr = encodeQrMatrix(safeText, options.ecc ?? 'M');
  return qrMatrixToSvg(qr, options);
}

export function generateQrSvgSafe(
  text: string,
  options: QrSvgOptions = {},
): { svg: string | null; error: string | null } {
  try {
    return { svg: generateQrSvg(text, options), error: null };
  } catch {
    return {
      svg: null,
      error: 'Pautan terlalu panjang untuk dijana sebagai kod QR.',
    };
  }
}
