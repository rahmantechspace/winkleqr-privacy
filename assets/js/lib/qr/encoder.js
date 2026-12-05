// QR Code Model 2 encoder (ISO/IEC 18004), versions 1-40, all four error correction levels.
//
// Pure functions, no DOM: the same file runs in the browser and under `node --test`.
// The structure follows the reference algorithm closely (data segment -> codewords -> Reed-Solomon ->
// interleave -> place -> mask) so each step can be checked against the spec on its own.

/** Error correction levels. `bits` is the 2-bit value written into the format information. */
export const Ecc = Object.freeze({
  L: { ordinal: 0, bits: 1, name: 'L' }, // ~7% of codewords can be restored
  M: { ordinal: 1, bits: 0, name: 'M' }, // ~15%
  Q: { ordinal: 2, bits: 3, name: 'Q' }, // ~25%
  H: { ordinal: 3, bits: 2, name: 'H' }, // ~30%
});

export const MIN_VERSION = 1;
export const MAX_VERSION = 40;

// Error correction codewords per block, indexed [ecc.ordinal][version]. Index 0 is padding.
const ECC_CODEWORDS_PER_BLOCK = [
  [-1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
  [-1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
  [-1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
];

// Number of error correction blocks, indexed [ecc.ordinal][version].
const NUM_ERROR_CORRECTION_BLOCKS = [
  [-1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  [-1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  [-1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
];

const ALPHANUMERIC_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

/** Data modes. `charCountBits` is the length-field width for versions 1-9, 10-26 and 27-40. */
const Mode = Object.freeze({
  NUMERIC: { indicator: 0x1, charCountBits: [10, 12, 14] },
  ALPHANUMERIC: { indicator: 0x2, charCountBits: [9, 11, 13] },
  BYTE: { indicator: 0x4, charCountBits: [8, 16, 16] },
});

export class QrCapacityError extends Error {
  constructor(message) {
    super(message);
    this.name = 'QrCapacityError';
  }
}

/**
 * Encodes text as a QR code.
 *
 * @param {string} text Any Unicode text. Digits-only and uppercase-alphanumeric input get the denser modes;
 *   everything else is stored as UTF-8 bytes, which every modern scanner reads.
 * @param {object} [options]
 * @param {keyof Ecc | typeof Ecc.M} [options.ecc='M'] Error correction level.
 * @param {number} [options.minVersion=1] Smallest symbol to use (bigger symbols are chosen when needed).
 * @param {number} [options.mask] Force a mask 0-7; by default the lowest-penalty mask is picked.
 * @returns {{version: number, size: number, ecc: string, mask: number, modules: Uint8Array[]}}
 *   `modules[y][x]` is 1 for a dark module. The quiet zone is not included.
 * @throws {QrCapacityError} when the text is too long for a version 40 symbol at this level.
 */
export function encodeText(text, options = {}) {
  const ecc = resolveEcc(options.ecc ?? 'M');
  const minVersion = options.minVersion ?? MIN_VERSION;
  if (!Number.isInteger(minVersion) || minVersion < MIN_VERSION || minVersion > MAX_VERSION) {
    throw new RangeError(`minVersion must be ${MIN_VERSION}-${MAX_VERSION}`);
  }
  if (options.mask !== undefined && !(Number.isInteger(options.mask) && options.mask >= 0 && options.mask <= 7)) {
    throw new RangeError('mask must be an integer 0-7');
  }

  const segment = makeSegment(String(text));
  const version = chooseVersion(segment, ecc, minVersion);
  const dataCodewords = buildDataCodewords(segment, version, ecc);
  const allCodewords = addEccAndInterleave(dataCodewords, version, ecc);
  return buildSymbol(allCodewords, version, ecc, options.mask);
}

/** The largest number of UTF-8 bytes that fit at a level, handy for form hints. */
export function maxByteCapacity(ecc = 'M') {
  const level = resolveEcc(ecc);
  const bits = numDataCodewords(MAX_VERSION, level) * 8 - 4 - Mode.BYTE.charCountBits[2];
  return Math.floor(bits / 8);
}

// ---------------------------------------------------------------------------------------------
// Data segment
// ---------------------------------------------------------------------------------------------

function resolveEcc(ecc) {
  if (typeof ecc === 'string' && Ecc[ecc.toUpperCase()]) return Ecc[ecc.toUpperCase()];
  if (Object.values(Ecc).includes(ecc)) return ecc;
  throw new RangeError(`Unknown error correction level: ${ecc}`);
}

/** Picks the densest single mode that can represent the whole text, and produces its bit stream. */
function makeSegment(text) {
  if (/^[0-9]*$/.test(text)) {
    const bits = new BitBuffer();
    for (let i = 0; i < text.length; i += 3) {
      const group = text.substring(i, i + 3);
      bits.append(Number(group), group.length * 3 + 1); // 3 digits -> 10 bits, 2 -> 7, 1 -> 4
    }
    return { mode: Mode.NUMERIC, numChars: text.length, bits };
  }
  if ([...text].every((c) => ALPHANUMERIC_CHARSET.includes(c))) {
    const bits = new BitBuffer();
    let i = 0;
    for (; i + 1 < text.length; i += 2) {
      bits.append(ALPHANUMERIC_CHARSET.indexOf(text[i]) * 45 + ALPHANUMERIC_CHARSET.indexOf(text[i + 1]), 11);
    }
    if (i < text.length) bits.append(ALPHANUMERIC_CHARSET.indexOf(text[i]), 6);
    return { mode: Mode.ALPHANUMERIC, numChars: text.length, bits };
  }
  const bytes = new TextEncoder().encode(text);
  const bits = new BitBuffer();
  for (const b of bytes) bits.append(b, 8);
  return { mode: Mode.BYTE, numChars: bytes.length, bits };
}

function charCountBits(mode, version) {
  return mode.charCountBits[version <= 9 ? 0 : version <= 26 ? 1 : 2];
}

function segmentBitLength(segment, version) {
  const ccBits = charCountBits(segment.mode, version);
  if (segment.numChars >= 1 << ccBits) return Infinity; // length field would overflow
  return 4 + ccBits + segment.bits.length;
}

function chooseVersion(segment, ecc, minVersion) {
  for (let version = minVersion; version <= MAX_VERSION; version++) {
    if (segmentBitLength(segment, version) <= numDataCodewords(version, ecc) * 8) return version;
  }
  throw new QrCapacityError(
    `Too much data for a QR code at level ${ecc.name}: at most ${maxByteCapacity(ecc)} bytes of text fit.`,
  );
}

/** Header + data + terminator + byte padding, as an array of data codewords (bytes). */
function buildDataCodewords(segment, version, ecc) {
  const capacityBits = numDataCodewords(version, ecc) * 8;
  const bits = new BitBuffer();
  bits.append(segment.mode.indicator, 4);
  bits.append(segment.numChars, charCountBits(segment.mode, version));
  bits.appendBuffer(segment.bits);

  bits.append(0, Math.min(4, capacityBits - bits.length)); // terminator
  bits.append(0, (8 - (bits.length % 8)) % 8); // up to a byte boundary
  for (let pad = 0xec; bits.length < capacityBits; pad ^= 0xec ^ 0x11) bits.append(pad, 8);

  const codewords = new Array(bits.length / 8).fill(0);
  bits.bits.forEach((bit, i) => {
    codewords[i >>> 3] |= bit << (7 - (i & 7));
  });
  return codewords;
}

// ---------------------------------------------------------------------------------------------
// Capacity helpers
// ---------------------------------------------------------------------------------------------

/** Modules available for data + ECC after all function patterns (and version info) are placed. */
export function numRawDataModules(version) {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const numAlign = Math.floor(version / 7) + 2;
    result -= (25 * numAlign - 10) * numAlign - 55;
    if (version >= 7) result -= 36;
  }
  return result;
}

export function numDataCodewords(version, ecc) {
  return (
    Math.floor(numRawDataModules(version) / 8) -
    ECC_CODEWORDS_PER_BLOCK[ecc.ordinal][version] * NUM_ERROR_CORRECTION_BLOCKS[ecc.ordinal][version]
  );
}

// ---------------------------------------------------------------------------------------------
// Reed-Solomon error correction over GF(2^8) with the QR polynomial x^8 + x^4 + x^3 + x^2 + 1
// ---------------------------------------------------------------------------------------------

function addEccAndInterleave(data, version, ecc) {
  const numBlocks = NUM_ERROR_CORRECTION_BLOCKS[ecc.ordinal][version];
  const blockEccLen = ECC_CODEWORDS_PER_BLOCK[ecc.ordinal][version];
  const rawCodewords = Math.floor(numRawDataModules(version) / 8);
  const numShortBlocks = numBlocks - (rawCodewords % numBlocks);
  const shortBlockLen = Math.floor(rawCodewords / numBlocks);

  const divisor = reedSolomonDivisor(blockEccLen);
  const blocks = [];
  for (let i = 0, k = 0; i < numBlocks; i++) {
    const dat = data.slice(k, k + shortBlockLen - blockEccLen + (i < numShortBlocks ? 0 : 1));
    k += dat.length;
    const eccBytes = reedSolomonRemainder(dat, divisor);
    if (i < numShortBlocks) dat.push(0); // placeholder so all blocks line up; skipped when interleaving
    blocks.push(dat.concat(eccBytes));
  }

  const result = [];
  for (let i = 0; i < blocks[0].length; i++) {
    blocks.forEach((block, j) => {
      if (i !== shortBlockLen - blockEccLen || j >= numShortBlocks) result.push(block[i]);
    });
  }
  return result;
}

function reedSolomonDivisor(degree) {
  const result = new Array(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < result.length; j++) {
      result[j] = gfMultiply(result[j], root);
      if (j + 1 < result.length) result[j] ^= result[j + 1];
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonRemainder(data, divisor) {
  const result = divisor.map(() => 0);
  for (const b of data) {
    const factor = b ^ result.shift();
    result.push(0);
    divisor.forEach((coef, i) => {
      result[i] ^= gfMultiply(coef, factor);
    });
  }
  return result;
}

function gfMultiply(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
}

// ---------------------------------------------------------------------------------------------
// Module placement
// ---------------------------------------------------------------------------------------------

function buildSymbol(codewords, version, ecc, forcedMask) {
  const size = version * 4 + 17;
  const grid = new Grid(size);
  drawFunctionPatterns(grid, version, ecc);
  drawCodewords(grid, codewords);

  let mask = forcedMask;
  if (mask === undefined) {
    let bestPenalty = Infinity;
    for (let candidate = 0; candidate < 8; candidate++) {
      applyMask(grid, candidate);
      drawFormatBits(grid, ecc, candidate);
      const penalty = penaltyScore(grid);
      if (penalty < bestPenalty) {
        bestPenalty = penalty;
        mask = candidate;
      }
      applyMask(grid, candidate); // XOR again to undo
    }
  }
  applyMask(grid, mask);
  drawFormatBits(grid, ecc, mask);

  return { version, size, ecc: ecc.name, mask, modules: grid.modules };
}

class Grid {
  constructor(size) {
    this.size = size;
    this.modules = Array.from({ length: size }, () => new Uint8Array(size));
    this.isFunction = Array.from({ length: size }, () => new Uint8Array(size));
  }

  setFunction(x, y, dark) {
    this.modules[y][x] = dark ? 1 : 0;
    this.isFunction[y][x] = 1;
  }
}

function drawFunctionPatterns(grid, version, ecc) {
  const { size } = grid;
  for (let i = 0; i < size; i++) {
    grid.setFunction(6, i, i % 2 === 0);
    grid.setFunction(i, 6, i % 2 === 0);
  }

  drawFinderPattern(grid, 3, 3);
  drawFinderPattern(grid, size - 4, 3);
  drawFinderPattern(grid, 3, size - 4);

  const positions = alignmentPatternPositions(version);
  const last = positions.length - 1;
  positions.forEach((x, i) => {
    positions.forEach((y, j) => {
      const overlapsFinder = (i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0);
      if (!overlapsFinder) drawAlignmentPattern(grid, x, y);
    });
  });

  drawFormatBits(grid, ecc, 0); // reserves the area; rewritten once the mask is known
  drawVersionBits(grid, version);
}

function drawFinderPattern(grid, cx, cy) {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || x >= grid.size || y < 0 || y >= grid.size) continue;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      grid.setFunction(x, y, dist !== 2 && dist !== 4); // 4 is the white separator
    }
  }
}

function drawAlignmentPattern(grid, cx, cy) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      grid.setFunction(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
  }
}

/** Centre coordinates of the alignment patterns along one axis, ascending. */
export function alignmentPatternPositions(version) {
  if (version === 1) return [];
  const numAlign = Math.floor(version / 7) + 2;
  const step = Math.floor((version * 8 + numAlign * 3 + 5) / (numAlign * 4 - 4)) * 2;
  const result = [6];
  for (let pos = version * 4 + 17 - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
  return result;
}

function drawFormatBits(grid, ecc, mask) {
  const data = (ecc.bits << 3) | mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const bits = ((data << 10) | rem) ^ 0x5412;
  const bit = (i) => ((bits >>> i) & 1) === 1;
  const { size } = grid;

  // Around the top-left finder.
  for (let i = 0; i <= 5; i++) grid.setFunction(8, i, bit(i));
  grid.setFunction(8, 7, bit(6));
  grid.setFunction(8, 8, bit(7));
  grid.setFunction(7, 8, bit(8));
  for (let i = 9; i < 15; i++) grid.setFunction(14 - i, 8, bit(i));

  // The redundant copy split between the other two finders.
  for (let i = 0; i < 8; i++) grid.setFunction(size - 1 - i, 8, bit(i));
  for (let i = 8; i < 15; i++) grid.setFunction(8, size - 15 + i, bit(i));
  grid.setFunction(8, size - 8, true); // the "dark module", always set
}

function drawVersionBits(grid, version) {
  if (version < 7) return;
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  const bits = (version << 12) | rem;
  for (let i = 0; i < 18; i++) {
    const dark = ((bits >>> i) & 1) === 1;
    const a = grid.size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    grid.setFunction(a, b, dark);
    grid.setFunction(b, a, dark);
  }
}

/** Zig-zags two columns at a time from the bottom-right, skipping function modules and the timing column. */
function drawCodewords(grid, codewords) {
  const { size } = grid;
  const totalBits = codewords.length * 8;
  let i = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++) {
      const y = upward ? size - 1 - vert : vert;
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        if (grid.isFunction[y][x] || i >= totalBits) continue;
        grid.modules[y][x] = (codewords[i >>> 3] >>> (7 - (i & 7))) & 1;
        i++;
      }
    }
  }
}

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function applyMask(grid, mask) {
  const invert = MASKS[mask];
  for (let y = 0; y < grid.size; y++) {
    for (let x = 0; x < grid.size; x++) {
      if (!grid.isFunction[y][x] && invert(x, y)) grid.modules[y][x] ^= 1;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Mask penalty (spec section 7.8.3). Lower is better; it only affects which mask is chosen.
// ---------------------------------------------------------------------------------------------

const FINDER_LIKE_A = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
const FINDER_LIKE_B = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];

export function penaltyScore(grid) {
  const { size, modules } = grid;
  const at = (x, y, vertical) => (vertical ? modules[x][y] : modules[y][x]);
  let penalty = 0;

  for (const vertical of [false, true]) {
    for (let y = 0; y < size; y++) {
      // Rule 1: five or more same-coloured modules in a row.
      let run = 1;
      for (let x = 1; x <= size; x++) {
        if (x < size && at(x, y, vertical) === at(x - 1, y, vertical)) {
          run++;
        } else {
          if (run >= 5) penalty += 3 + (run - 5);
          run = 1;
        }
      }
      // Rule 3: patterns that look like a finder (1:1:3:1:1 with four light modules on one side).
      for (let x = 0; x + 11 <= size; x++) {
        let matchA = true;
        let matchB = true;
        for (let k = 0; k < 11 && (matchA || matchB); k++) {
          const m = at(x + k, y, vertical);
          if (m !== FINDER_LIKE_A[k]) matchA = false;
          if (m !== FINDER_LIKE_B[k]) matchB = false;
        }
        if (matchA) penalty += 40;
        if (matchB) penalty += 40;
      }
    }
  }

  // Rule 2: 2x2 blocks of one colour.
  for (let y = 0; y + 1 < size; y++) {
    for (let x = 0; x + 1 < size; x++) {
      const c = modules[y][x];
      if (c === modules[y][x + 1] && c === modules[y + 1][x] && c === modules[y + 1][x + 1]) penalty += 3;
    }
  }

  // Rule 4: dark/light balance, 10 points per 5% away from half.
  let dark = 0;
  for (const row of modules) for (const m of row) dark += m;
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  penalty += Math.max(0, k) * 10;

  return penalty;
}

// ---------------------------------------------------------------------------------------------

class BitBuffer {
  constructor() {
    this.bits = [];
  }

  get length() {
    return this.bits.length;
  }

  append(value, count) {
    if (count < 0 || count > 31 || value >>> count !== 0) throw new RangeError('Value out of range');
    for (let i = count - 1; i >= 0; i--) this.bits.push((value >>> i) & 1);
  }

  appendBuffer(other) {
    for (const b of other.bits) this.bits.push(b);
  }
}
