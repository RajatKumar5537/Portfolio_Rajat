// Pure TypeScript QR Code generator (Byte mode, EC Level M, Versions 1-10)
// Zero external dependencies and zero network requests.

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const factor = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], factor);
    }
    poly = next;
  }
  return poly;
}

function rsEncode(data: number[], ecLen: number): number[] {
  const gen = rsGeneratorPoly(ecLen);
  const res = new Array(data.length + ecLen).fill(0);
  for (let i = 0; i < data.length; i++) res[i] = data[i];
  for (let i = 0; i < data.length; i++) {
    const coef = res[i];
    if (coef !== 0) {
      for (let j = 0; j < gen.length; j++) {
        res[i + j] ^= gfMul(gen[j], coef);
      }
    }
  }
  return res.slice(data.length);
}

// Version specs for Error Correction Level M (1..10):
// [totalDataCodewords, ecCodewordsPerBlock, group1Blocks, group1Data, group2Blocks, group2Data]
const VERSION_M_SPECS: Record<
  number,
  [number, number, number, number, number, number]
> = {
  1: [16, 10, 1, 16, 0, 0],
  2: [28, 16, 1, 28, 0, 0],
  3: [44, 26, 1, 44, 0, 0],
  4: [64, 18, 2, 32, 0, 0],
  5: [86, 24, 2, 43, 0, 0],
  6: [108, 16, 4, 27, 0, 0],
  7: [124, 18, 4, 31, 0, 0],
  8: [154, 22, 2, 38, 2, 39],
  9: [182, 22, 3, 36, 2, 37],
  10: [216, 26, 4, 43, 1, 44],
};

const ALIGNMENT_POSITIONS: Record<number, number[]> = {
  1: [],
  2: [6, 18],
  3: [6, 22],
  4: [6, 26],
  5: [6, 30],
  6: [6, 34],
  7: [6, 22, 38],
  8: [6, 24, 42],
  9: [6, 26, 46],
  10: [6, 28, 50],
};

// Format info strings for EC Level M (00) + mask 0..7 (pre-XORed with 0x5412)
const FORMAT_INFO_M = [
  0x5412 ^ 0x0000, // wait: compute via BCH(15,5) below for exactness!
];
void FORMAT_INFO_M;

function computeFormatBits(mask: number): number {
  // EC Level M = 00 (2 bits) + mask (3 bits)
  const data = (0b00 << 3) | (mask & 0b111);
  let rem = data << 10;
  const gen = 0b10100110111;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 10);
    }
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function computeVersionBits(version: number): number {
  let rem = version << 12;
  const gen = 0b1111100100101;
  for (let bit = 17; bit >= 12; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= gen << (bit - 12);
    }
  }
  return (version << 12) | rem;
}

function encodeDataBits(bytes: Uint8Array, version: number): number[] {
  const spec = VERSION_M_SPECS[version];
  const totalDataCodewords = spec[0];
  const bits: number[] = [];

  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode indicator: Byte (0100)
  pushBits(0b0100, 4);
  // Character count indicator (8 bits for versions 1..9, 16 bits for 10+)
  pushBits(bytes.length, version >= 10 ? 16 : 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  const maxBits = totalDataCodewords * 8;
  // Terminator (up to 4 zero bits)
  for (let i = 0; i < 4 && bits.length < maxBits; i++) {
    bits.push(0);
  }
  // Pad to byte boundary
  while (bits.length % 8 !== 0) {
    bits.push(0);
  }

  const codewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) {
      byte = (byte << 1) | bits[i + j];
    }
    codewords.push(byte);
  }

  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (codewords.length < totalDataCodewords) {
    codewords.push(padBytes[padIdx % 2]);
    padIdx++;
  }

  // Split into blocks and compute RS error correction
  const [, ecPerBlock, g1Count, g1Size, g2Count, g2Size] = spec;
  const dataBlocks: number[][] = [];
  const ecBlocks: number[][] = [];
  let offset = 0;

  for (let i = 0; i < g1Count; i++) {
    const block = codewords.slice(offset, offset + g1Size);
    offset += g1Size;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, ecPerBlock));
  }
  for (let i = 0; i < g2Count; i++) {
    const block = codewords.slice(offset, offset + g2Size);
    offset += g2Size;
    dataBlocks.push(block);
    ecBlocks.push(rsEncode(block, ecPerBlock));
  }

  const interleaved: number[] = [];
  const maxDataLen = Math.max(g1Size, g2Size);
  for (let i = 0; i < maxDataLen; i++) {
    for (const block of dataBlocks) {
      if (i < block.length) interleaved.push(block[i]);
    }
  }
  for (let i = 0; i < ecPerBlock; i++) {
    for (const block of ecBlocks) {
      interleaved.push(block[i]);
    }
  }

  const finalBits: number[] = [];
  for (const cw of interleaved) {
    for (let b = 7; b >= 0; b--) {
      finalBits.push((cw >> b) & 1);
    }
  }
  return finalBits;
}

function createMatrix(version: number) {
  const size = version * 4 + 17;
  const grid: (boolean | null)[][] = Array.from({ length: size }, () =>
    Array(size).fill(null)
  );
  const reserved: boolean[][] = Array.from({ length: size }, () =>
    Array(size).fill(false)
  );

  const setModule = (r: number, c: number, val: boolean, isReserved = true) => {
    if (r < 0 || c < 0 || r >= size || c >= size) return;
    grid[r][c] = val;
    if (isReserved) reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let r = -1; r <= 7; r++) {
      for (let c = -1; c <= 7; c++) {
        const rr = top + r;
        const cc = left + c;
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) continue;
        const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
        const isBorder = r === 0 || r === 6 || c === 0 || c === 6;
        const isCenter = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        setModule(rr, cc, inOuter && (isBorder || isCenter), true);
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    const val = i % 2 === 0;
    if (!reserved[6][i]) setModule(6, i, val, true);
    if (!reserved[i][6]) setModule(i, 6, val, true);
  }

  // Alignment patterns
  const alignCoords = ALIGNMENT_POSITIONS[version] || [];
  for (const rCenter of alignCoords) {
    for (const cCenter of alignCoords) {
      if (reserved[rCenter][cCenter]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const isEdge = Math.abs(dr) === 2 || Math.abs(dc) === 2;
          const isDot = dr === 0 && dc === 0;
          setModule(rCenter + dr, cCenter + dc, isEdge || isDot, true);
        }
      }
    }
  }

  // Dark module
  setModule(4 * version + 9, 8, true, true);

  // Reserve format info areas
  for (let i = 0; i < 9; i++) {
    if (!reserved[8][i]) reserved[8][i] = true;
    if (!reserved[i][8]) reserved[i][8] = true;
  }
  for (let i = 0; i < 8; i++) {
    if (!reserved[8][size - 1 - i]) reserved[8][size - 1 - i] = true;
    if (!reserved[size - 1 - i][8]) reserved[size - 1 - i][8] = true;
  }

  // Version info (version >= 7)
  if (version >= 7) {
    const vBits = computeVersionBits(version);
    for (let i = 0; i < 18; i++) {
      const bit = ((vBits >> i) & 1) === 1;
      const r = Math.floor(i / 3);
      const c = size - 11 + (i % 3);
      setModule(r, c, bit, true);
      setModule(c, r, bit, true);
    }
  }

  return { size, grid, reserved };
}

function applyFormatInfo(
  grid: boolean[][],
  size: number,
  mask: number
) {
  const fmt = computeFormatBits(mask);
  for (let i = 0; i < 15; i++) {
    const bit = ((fmt >> i) & 1) === 1;
    // Vertical
    if (i < 6) {
      grid[i][8] = bit;
    } else if (i < 8) {
      grid[i + 1][8] = bit;
    } else {
      grid[size - 15 + i][8] = bit;
    }
    // Horizontal
    if (i < 8) {
      grid[8][size - 1 - i] = bit;
    } else if (i < 9) {
      grid[8][15 - i] = bit;
    } else {
      grid[8][15 - i - 1] = bit;
    }
  }
}

function maskPredicate(mask: number, r: number, c: number): boolean {
  switch (mask) {
    case 0:
      return (r + c) % 2 === 0;
    case 1:
      return r % 2 === 0;
    case 2:
      return c % 3 === 0;
    case 3:
      return (r + c) % 3 === 0;
    case 4:
      return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5:
      return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6:
      return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    default:
      return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
  }
}

function penaltyScore(grid: boolean[][], size: number): number {
  let score = 0;
  // Rule 1: 5+ consecutive same color in row/col
  for (let r = 0; r < size; r++) {
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (grid[r][c] === grid[r][c - 1]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (grid[r][c] === grid[r - 1][c]) {
        run++;
        if (run === 5) score += 3;
        else if (run > 5) score += 1;
      } else {
        run = 1;
      }
    }
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = grid[r][c];
      if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) {
        score += 3;
      }
    }
  }
  return score;
}

export function generateQrMatrix(text: string): boolean[][] {
  const bytes = new TextEncoder().encode(text);

  let chosenVersion = 1;
  for (let v = 1; v <= 10; v++) {
    const headerBits = v >= 10 ? 20 : 12;
    const totalBitsNeeded = headerBits + bytes.length * 8;
    if (totalBitsNeeded <= VERSION_M_SPECS[v][0] * 8) {
      chosenVersion = v;
      break;
    }
    chosenVersion = v;
  }

  const bits = encodeDataBits(bytes, chosenVersion);
  const { size, grid, reserved } = createMatrix(chosenVersion);

  // Place data bits in zig-zag
  let bitIdx = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let i = 0; i < size; i++) {
      const r = upward ? size - 1 - i : i;
      for (const c of [right, right - 1]) {
        if (!reserved[r][c]) {
          grid[r][c] = bitIdx < bits.length ? bits[bitIdx++] === 1 : false;
        }
      }
    }
    upward = !upward;
  }

  let bestMask = 0;
  let bestScore = Infinity;
  let bestGrid: boolean[][] = [];

  for (let mask = 0; mask < 8; mask++) {
    const candidate: boolean[][] = grid.map((row, r) =>
      row.map((cell, c) => {
        const val = Boolean(cell);
        if (reserved[r][c]) return val;
        return maskPredicate(mask, r, c) ? !val : val;
      })
    );
    applyFormatInfo(candidate, size, mask);
    const s = penaltyScore(candidate, size);
    if (s < bestScore) {
      bestScore = s;
      bestMask = mask;
      bestGrid = candidate;
    }
  }

  void bestMask;
  return bestGrid;
}
