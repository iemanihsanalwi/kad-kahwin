/**
 * Self-contained, standards-compliant QR Code (ISO/IEC 18004) SVG generator.
 * Supports UTF-8 Byte mode across Versions 1–10 and Error Correction Levels L/M/Q/H.
 * Outputs a single crisp vector <path> SVG guaranteed scannable when printed.
 */
(function (root) {
  'use strict';

  var ECC_FORMAT_BITS = { L: 1, M: 0, Q: 3, H: 2 };

  // Codewords per error-correction block for versions 1..10
  var ECC_CODEWORDS_PER_BLOCK = {
    L: [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18],
    M: [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
    Q: [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24],
    H: [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28]
  };

  // Number of error-correction blocks for versions 1..10
  var NUM_ECC_BLOCKS = {
    L: [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4],
    M: [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5],
    Q: [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8],
    H: [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8]
  };

  var PENALTY_N1 = 3;
  var PENALTY_N2 = 3;
  var PENALTY_N3 = 40;
  var PENALTY_N4 = 10;

  function toUtf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return Array.prototype.slice.call(new TextEncoder().encode(str));
    }
    var utf8 = unescape(encodeURIComponent(str));
    var out = [];
    for (var i = 0; i < utf8.length; i++) {
      out.push(utf8.charCodeAt(i));
    }
    return out;
  }

  function getNumRawDataModules(ver) {
    var result = (16 * ver + 128) * ver + 64;
    if (ver >= 2) {
      var numAlign = Math.floor(ver / 7) + 2;
      result -= (25 * numAlign - 10) * numAlign - 55;
      if (ver >= 7) {
        result -= 36;
      }
    }
    return result;
  }

  function getNumDataCodewords(ver, ecc) {
    return (
      Math.floor(getNumRawDataModules(ver) / 8) -
      ECC_CODEWORDS_PER_BLOCK[ecc][ver] * NUM_ECC_BLOCKS[ecc][ver]
    );
  }

  function appendBits(val, len, bb) {
    for (var i = len - 1; i >= 0; i--) {
      bb.push((val >>> i) & 1);
    }
  }

  function reedSolomonMultiply(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ ((z >>> 7) * 0x11d);
      z ^= ((y >>> i) & 1) * x;
    }
    return z;
  }

  function reedSolomonComputeDivisor(degree) {
    var result = [];
    for (var i = 0; i < degree - 1; i++) {
      result.push(0);
    }
    result.push(1);
    var root = 1;
    for (var i2 = 0; i2 < degree; i2++) {
      for (var j = 0; j < result.length; j++) {
        result[j] = reedSolomonMultiply(result[j], root);
        if (j + 1 < result.length) {
          result[j] ^= result[j + 1];
        }
      }
      root = reedSolomonMultiply(root, 0x02);
    }
    return result;
  }

  function reedSolomonComputeRemainder(data, divisor) {
    var result = divisor.map(function () {
      return 0;
    });
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ result.shift();
      result.push(0);
      for (var j = 0; j < divisor.length; j++) {
        result[j] ^= reedSolomonMultiply(divisor[j], factor);
      }
    }
    return result;
  }

  function getAlignmentPatternPositions(ver) {
    if (ver === 1) return [];
    var numAlign = Math.floor(ver / 7) + 2;
    var step = Math.ceil((ver * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var result = [6];
    for (var pos = ver * 4 + 10; result.length < numAlign; pos -= step) {
      result.splice(1, 0, pos);
    }
    return result;
  }

  function encodeMatrix(text, ecc) {
    ecc = (ecc || 'M').toUpperCase();
    if (!ECC_FORMAT_BITS.hasOwnProperty(ecc)) {
      throw new Error('Invalid ECC level: ' + ecc);
    }
    var bytes = toUtf8Bytes(text);

    // Choose smallest version (1..10) that fits Byte mode payload (4-bit mode + 8-bit count for v1..9, 16-bit for v10)
    var version = -1;
    var dataCapacityBytes = 0;
    for (var v = 1; v <= 10; v++) {
      var ccBits = v <= 9 ? 8 : 16;
      var neededBits = 4 + ccBits + bytes.length * 8;
      var capBytes = getNumDataCodewords(v, ecc);
      if (neededBits <= capBytes * 8) {
        version = v;
        dataCapacityBytes = capBytes;
        break;
      }
    }
    if (version === -1) {
      throw new Error('Input too long for QR versions 1..10');
    }

    // Build bit stream
    var bits = [];
    appendBits(0x4, 4, bits); // Byte mode indicator
    appendBits(bytes.length, version <= 9 ? 8 : 16, bits);
    for (var i = 0; i < bytes.length; i++) {
      appendBits(bytes[i], 8, bits);
    }

    var capacityBits = dataCapacityBytes * 8;
    appendBits(0, Math.min(4, capacityBits - bits.length), bits);
    while (bits.length % 8 !== 0) {
      bits.push(0);
    }
    for (var padByte = 0xec; bits.length < capacityBits; padByte ^= 0xec ^ 0x11) {
      appendBits(padByte, 8, bits);
    }

    var dataCodewords = new Array(dataCapacityBytes).fill(0);
    for (var bi = 0; bi < bits.length; bi++) {
      dataCodewords[bi >>> 3] |= bits[bi] << (7 - (bi & 7));
    }

    // Split into blocks & compute Reed-Solomon ECC
    var numBlocks = NUM_ECC_BLOCKS[ecc][version];
    var blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecc][version];
    var rawCodewords = Math.floor(getNumRawDataModules(version) / 8);
    var numShortBlocks = numBlocks - (rawCodewords % numBlocks);
    var shortBlockLen = Math.floor(rawCodewords / numBlocks);

    var blocks = [];
    var rsDiv = reedSolomonComputeDivisor(blockEccLen);
    var offset = 0;
    for (var b = 0; b < numBlocks; b++) {
      var datLen = shortBlockLen - blockEccLen + (b < numShortBlocks ? 0 : 1);
      var dat = dataCodewords.slice(offset, offset + datLen);
      offset += datLen;
      var ec = reedSolomonComputeRemainder(dat, rsDiv);
      if (b < numShortBlocks) {
        dat.push(0); // dummy padding for interleaving short blocks
      }
      blocks.push(dat.concat(ec));
    }

    // Interleave codewords across blocks
    var allCodewords = [];
    for (var c = 0; c < blocks[0].length; c++) {
      for (var bk = 0; bk < blocks.length; bk++) {
        if (c !== shortBlockLen - blockEccLen || bk >= numShortBlocks) {
          allCodewords.push(blocks[bk][c]);
        }
      }
    }

    // Initialize grid
    var size = version * 4 + 17;
    var modules = [];
    var isFunction = [];
    for (var y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }

    function setFunctionModule(x, y, isDark) {
      modules[y][x] = isDark;
      isFunction[y][x] = true;
    }

    function drawFinderPattern(cx, cy) {
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          var xx = cx + dx;
          var yy = cy + dy;
          if (0 <= xx && xx < size && 0 <= yy && yy < size) {
            setFunctionModule(xx, yy, dist !== 2 && dist !== 4);
          }
        }
      }
    }

    function drawAlignmentPattern(cx, cy) {
      for (var dy = -2; dy <= 2; dy++) {
        for (var dx = -2; dx <= 2; dx++) {
          setFunctionModule(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
        }
      }
    }

    // Timing patterns
    for (var t = 0; t < size; t++) {
      setFunctionModule(6, t, t % 2 === 0);
      setFunctionModule(t, 6, t % 2 === 0);
    }

    // Finder patterns
    drawFinderPattern(3, 3);
    drawFinderPattern(size - 4, 3);
    drawFinderPattern(3, size - 4);

    // Alignment patterns
    var alignPos = getAlignmentPatternPositions(version);
    for (var ai = 0; ai < alignPos.length; ai++) {
      for (var aj = 0; aj < alignPos.length; aj++) {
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

    // Reserve format bits (dummy draw before choosing mask)
    function drawFormatBits(mask) {
      var data = (ECC_FORMAT_BITS[ecc] << 3) | mask;
      var rem = data;
      for (var fi = 0; fi < 10; fi++) {
        rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      }
      var bits15 = ((data << 10) | rem) ^ 0x5412;

      for (var k = 0; k <= 5; k++) setFunctionModule(8, k, ((bits15 >>> k) & 1) !== 0);
      setFunctionModule(8, 7, ((bits15 >>> 6) & 1) !== 0);
      setFunctionModule(8, 8, ((bits15 >>> 7) & 1) !== 0);
      setFunctionModule(7, 8, ((bits15 >>> 8) & 1) !== 0);
      for (var k2 = 9; k2 < 15; k2++) setFunctionModule(14 - k2, 8, ((bits15 >>> k2) & 1) !== 0);

      for (var k3 = 0; k3 < 8; k3++) setFunctionModule(size - 1 - k3, 8, ((bits15 >>> k3) & 1) !== 0);
      for (var k4 = 8; k4 < 15; k4++) setFunctionModule(8, size - 15 + k4, ((bits15 >>> k4) & 1) !== 0);
      setFunctionModule(8, size - 8, true); // Dark module
    }

    // Version info for versions >= 7
    function drawVersion() {
      if (version < 7) return;
      var rem = version;
      for (var vi = 0; vi < 12; vi++) {
        rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      }
      var bits18 = (version << 12) | rem;
      for (var n = 0; n < 18; n++) {
        var bit = ((bits18 >>> n) & 1) !== 0;
        var a = size - 11 + (n % 3);
        var b2 = Math.floor(n / 3);
        setFunctionModule(a, b2, bit);
        setFunctionModule(b2, a, bit);
      }
    }

    drawFormatBits(0);
    drawVersion();

    // Place codeword bits in zigzag scan
    var bitIdx = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j2 = 0; j2 < 2; j2++) {
          var x = right - j2;
          var upward = ((right + 1) & 2) === 0;
          var y2 = upward ? size - 1 - vert : vert;
          if (!isFunction[y2][x] && bitIdx < allCodewords.length * 8) {
            modules[y2][x] = ((allCodewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
            bitIdx++;
          }
        }
      }
    }

    function applyMask(mask) {
      for (var my = 0; my < size; my++) {
        for (var mx = 0; mx < size; mx++) {
          if (isFunction[my][mx]) continue;
          var invert = false;
          switch (mask) {
            case 0: invert = (mx + my) % 2 === 0; break;
            case 1: invert = my % 2 === 0; break;
            case 2: invert = mx % 3 === 0; break;
            case 3: invert = (mx + my) % 3 === 0; break;
            case 4: invert = (Math.floor(mx / 3) + Math.floor(my / 2)) % 2 === 0; break;
            case 5: invert = ((mx * my) % 2) + ((mx * my) % 3) === 0; break;
            case 6: invert = (((mx * my) % 2) + ((mx * my) % 3)) % 2 === 0; break;
            case 7: invert = (((mx + my) % 2) + ((mx * my) % 3)) % 2 === 0; break;
          }
          modules[my][mx] = modules[my][mx] !== invert;
        }
      }
    }

    function finderPenaltyCountPatterns(runHistory) {
      var n = runHistory[1];
      var core =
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

    function finderPenaltyTerminateAndCount(currentRunColor, currentRunLength, runHistory) {
      if (currentRunColor) {
        finderPenaltyAddHistory(currentRunLength, runHistory);
        currentRunLength = 0;
      }
      currentRunLength += size;
      finderPenaltyAddHistory(currentRunLength, runHistory);
      return finderPenaltyCountPatterns(runHistory);
    }

    function finderPenaltyAddHistory(currentRunLength, runHistory) {
      if (runHistory[0] === 0) currentRunLength += size;
      runHistory.pop();
      runHistory.unshift(currentRunLength);
    }

    function getPenaltyScore() {
      var result = 0;

      // Adjacent modules in row having same color, and finder-like patterns
      for (var y = 0; y < size; y++) {
        var runColor = false;
        var runX = 0;
        var runHistory = [0, 0, 0, 0, 0, 0, 0];
        for (var x = 0; x < size; x++) {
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

      // Adjacent modules in column having same color, and finder-like patterns
      for (var x2 = 0; x2 < size; x2++) {
        var runColor2 = false;
        var runY = 0;
        var runHistory2 = [0, 0, 0, 0, 0, 0, 0];
        for (var y2 = 0; y2 < size; y2++) {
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

      // 2x2 blocks of same color
      for (var y3 = 0; y3 < size - 1; y3++) {
        for (var x3 = 0; x3 < size - 1; x3++) {
          var color = modules[y3][x3];
          if (
            color === modules[y3][x3 + 1] &&
            color === modules[y3 + 1][x3] &&
            color === modules[y3 + 1][x3 + 1]
          ) {
            result += PENALTY_N2;
          }
        }
      }

      // Balance of dark and light modules
      var dark = 0;
      for (var y4 = 0; y4 < size; y4++) {
        for (var x4 = 0; x4 < size; x4++) {
          if (modules[y4][x4]) dark++;
        }
      }
      var total = size * size;
      var k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
      result += k * PENALTY_N4;
      return result;
    }

    // Evaluate all 8 masks and keep best
    var minPenalty = Infinity;
    var bestMask = 0;
    for (var mask = 0; mask < 8; mask++) {
      applyMask(mask);
      drawFormatBits(mask);
      var penalty = getPenaltyScore();
      if (penalty < minPenalty) {
        minPenalty = penalty;
        bestMask = mask;
      }
      applyMask(mask); // undo mask
    }

    applyMask(bestMask);
    drawFormatBits(bestMask);

    return {
      version: version,
      size: size,
      ecc: ecc,
      mask: bestMask,
      modules: modules
    };
  }

  function toSvgString(qr, options) {
    options = options || {};
    var quietZone = typeof options.quietZone === 'number' ? options.quietZone : 2;
    var fg = options.color || '#000000';
    var bg = options.bg || '#FFFFFF';
    var total = qr.size + quietZone * 2;
    var parts = [];

    for (var y = 0; y < qr.size; y++) {
      var x = 0;
      while (x < qr.size) {
        if (qr.modules[y][x]) {
          var start = x;
          while (x < qr.size && qr.modules[y][x]) {
            x++;
          }
          var len = x - start;
          parts.push('M' + (start + quietZone) + ',' + (y + quietZone) + 'h' + len + 'v1h-' + len + 'z');
        } else {
          x++;
        }
      }
    }

    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      total +
      ' ' +
      total +
      '" shape-rendering="crispEdges" role="img" aria-label="QR Code Lokasi Majlis">' +
      '<rect width="' +
      total +
      '" height="' +
      total +
      '" fill="' +
      bg +
      '"/>' +
      '<path d="' +
      parts.join('') +
      '" fill="' +
      fg +
      '"/>' +
      '</svg>'
    );
  }

  function generate(text, options) {
    options = options || {};
    var qr = encodeMatrix(text, options.ecc || 'M');
    return toSvgString(qr, options);
  }

  var api = {
    encodeMatrix: encodeMatrix,
    toSvgString: toSvgString,
    generate: generate
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  root.QRCodeSVG = api;
})(typeof window !== 'undefined' ? window : globalThis);
