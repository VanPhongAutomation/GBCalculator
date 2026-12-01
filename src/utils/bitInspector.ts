// Exact 8/16/32/64-bit BigInt + IEEE-754 Float16/32/64 + Byte/Word Swap Engine

export type BitWidth = 8 | 16 | 32 | 64;

export function getMask(width: BitWidth): bigint {
  return (1n << BigInt(width)) - 1n;
}

export function clampToWidth(val: bigint, width: BitWidth): bigint {
  return val & getMask(width);
}

export function getBit(val: bigint, bitIndex: number): 0 | 1 {
  return ((val >> BigInt(bitIndex)) & 1n) === 1n ? 1 : 0;
}

export function toggleBit(val: bigint, bitIndex: number, width: BitWidth): bigint {
  return clampToWidth(val ^ (1n << BigInt(bitIndex)), width);
}

export function setByte(val: bigint, byteIndex: number, byteVal: number, width: BitWidth): bigint {
  const shift = BigInt(byteIndex * 8);
  const cleared = val & ~(0xffn << shift);
  return clampToWidth(cleared | (BigInt(byteVal & 0xff) << shift), width);
}

export function getBytesMSBFirst(val: bigint, width: BitWidth): number[] {
  const numBytes = width / 8;
  const bytes: number[] = [];
  for (let i = numBytes - 1; i >= 0; i--) {
    bytes.push(Number((val >> BigInt(i * 8)) & 0xffn));
  }
  return bytes;
}

export function fromBytesMSBFirst(bytes: number[], width: BitWidth): bigint {
  let acc = 0n;
  for (const b of bytes) {
    acc = (acc << 8n) | BigInt(b & 0xff);
  }
  return clampToWidth(acc, width);
}

// Signed Two's Complement conversion
export function toSignedDecimal(val: bigint, width: BitWidth): bigint {
  const clamped = clampToWidth(val, width);
  const signBit = 1n << BigInt(width - 1);
  if ((clamped & signBit) !== 0n) {
    return clamped - (1n << BigInt(width));
  }
  return clamped;
}

export function fromSignedDecimal(signed: bigint, width: BitWidth): bigint {
  const mask = getMask(width);
  return signed & mask;
}

// Formatting in Hex, Octal, Binary
export function formatHex(val: bigint, width: BitWidth, spaced = true): string {
  const hexDigits = width / 4;
  const raw = clampToWidth(val, width).toString(16).toUpperCase().padStart(hexDigits, '0');
  if (!spaced) return raw;
  return raw.match(/.{1,2}/g)?.join(' ') ?? raw;
}

export function formatOctal(val: bigint, width: BitWidth): string {
  return clampToWidth(val, width).toString(8);
}

export function formatBinary(val: bigint, width: BitWidth, grouped = true): string {
  const raw = clampToWidth(val, width).toString(2).padStart(width, '0');
  if (!grouped) return raw;
  return raw.match(/.{1,4}/g)?.join(' ') ?? raw;
}

export function formatAsciiBytes(val: bigint, width: BitWidth): string {
  return getBytesMSBFirst(val, width)
    .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : '·'))
    .join('');
}

// ============================================================
// PACKED BCD (BINARY-CODED DECIMAL) ENCODING & DECODING
// ============================================================

export interface BcdResult {
  valid: boolean;
  /** Full fixed-width digit string (e.g. "00123456"), using '?' for invalid nibbles (A..F) */
  paddedDigits: string;
  /** Space-grouped per byte (2 digits per byte), e.g. "12 34 56 78" */
  groupedDigits: string;
  /** Numeric decimal value when valid (leading zeros trimmed), or null if invalid */
  numericValue: string | null;
  /** Indices of invalid nibbles (0 = LSB nibble) */
  invalidNibbles: number[];
}

export function decodeBcd(val: bigint, width: BitWidth): BcdResult {
  const clamped = clampToWidth(val, width);
  const numNibbles = width / 4;
  const digits: string[] = [];
  const invalidNibbles: number[] = [];

  for (let i = numNibbles - 1; i >= 0; i--) {
    const nib = Number((clamped >> BigInt(i * 4)) & 0xfn);
    if (nib <= 9) {
      digits.push(String(nib));
    } else {
      digits.push('?');
      invalidNibbles.push(i);
    }
  }

  const paddedDigits = digits.join('');
  const groupedDigits = paddedDigits.match(/.{1,2}/g)?.join(' ') ?? paddedDigits;
  const valid = invalidNibbles.length === 0;
  const numericValue = valid ? paddedDigits.replace(/^0+/, '') || '0' : null;

  return {
    valid,
    paddedDigits,
    groupedDigits,
    numericValue,
    invalidNibbles,
  };
}

export function parseBcdInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/[\s,_]/g, '');
  if (!clean) return 0n;
  if (!/^\d+$/.test(clean)) return null;
  const maxDigits = width / 4;
  if (clean.length > maxDigits) return null;

  let acc = 0n;
  for (const ch of clean) {
    acc = (acc << 4n) | BigInt(Number(ch));
  }
  return clampToWidth(acc, width);
}

// ============================================================
// IEEE-754 FLOAT16, FLOAT32, FLOAT64 ENCODING & DECODING
// ============================================================

export interface Ieee754Breakdown {
  kind: 'Float16' | 'Float32' | 'Float64';
  signBit: 0 | 1;
  exponentBits: number;
  exponentBias: number;
  exponentRaw: number;
  exponentUnbiased: number;
  mantissaBits: number;
  mantissaHex: string;
  value: number;
  formattedValue: string;
  classification: 'Normal' | 'Subnormal' | 'Zero' | '+Infinity' | '-Infinity' | 'NaN';
}

export function decodeFloat16(u16: number): Ieee754Breakdown {
  const sign = ((u16 >> 15) & 1) as 0 | 1;
  const exp = (u16 >> 10) & 0x1f;
  const frac = u16 & 0x3ff;
  const bias = 15;

  let value = 0;
  let classification: Ieee754Breakdown['classification'] = 'Normal';

  if (exp === 0) {
    if (frac === 0) {
      value = sign ? -0 : 0;
      classification = 'Zero';
    } else {
      value = (sign ? -1 : 1) * Math.pow(2, -14) * (frac / 1024);
      classification = 'Subnormal';
    }
  } else if (exp === 31) {
    if (frac === 0) {
      value = sign ? -Infinity : Infinity;
      classification = sign ? '-Infinity' : '+Infinity';
    } else {
      value = NaN;
      classification = 'NaN';
    }
  } else {
    value = (sign ? -1 : 1) * Math.pow(2, exp - bias) * (1 + frac / 1024);
  }

  return {
    kind: 'Float16',
    signBit: sign,
    exponentBits: 5,
    exponentBias: bias,
    exponentRaw: exp,
    exponentUnbiased: exp === 0 ? 1 - bias : exp - bias,
    mantissaBits: 10,
    mantissaHex: `0x${frac.toString(16).toUpperCase().padStart(3, '0')}`,
    value,
    formattedValue: formatFloatValue(value, 6),
    classification,
  };
}

export function encodeFloat16(num: number): bigint {
  if (Number.isNaN(num)) return 0x7e00n;
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, num, false);
  const f32 = view.getUint32(0, false);

  const sign = (f32 >>> 16) & 0x8000;
  let exp = ((f32 >>> 23) & 0xff) - 127 + 15;
  let frac = (f32 >>> 13) & 0x3ff;

  if (exp <= 0) {
    if (exp < -10) return BigInt(sign);
    frac = ((f32 & 0x7fffff) | 0x800000) >>> (14 - exp);
    return BigInt(sign | frac);
  }
  if (exp >= 31) {
    return BigInt(sign | 0x7c00);
  }
  return BigInt(sign | (exp << 10) | frac);
}

export function decodeFloat32(val: bigint): Ieee754Breakdown {
  const u32 = Number(clampToWidth(val, 32));
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setUint32(0, u32, false);
  const value = view.getFloat32(0, false);

  const sign = ((u32 >>> 31) & 1) as 0 | 1;
  const exp = (u32 >>> 23) & 0xff;
  const frac = u32 & 0x7fffff;
  const bias = 127;

  let classification: Ieee754Breakdown['classification'] = 'Normal';
  if (exp === 0) classification = frac === 0 ? 'Zero' : 'Subnormal';
  else if (exp === 255) {
    classification = frac === 0 ? (sign ? '-Infinity' : '+Infinity') : 'NaN';
  }

  return {
    kind: 'Float32',
    signBit: sign,
    exponentBits: 8,
    exponentBias: bias,
    exponentRaw: exp,
    exponentUnbiased: exp === 0 ? 1 - bias : exp - bias,
    mantissaBits: 23,
    mantissaHex: `0x${frac.toString(16).toUpperCase().padStart(6, '0')}`,
    value,
    formattedValue: formatFloatValue(value, 8),
    classification,
  };
}

export function encodeFloat32(num: number): bigint {
  const buf = new ArrayBuffer(4);
  const view = new DataView(buf);
  view.setFloat32(0, num, false);
  return BigInt(view.getUint32(0, false));
}

export function decodeFloat64(val: bigint): Ieee754Breakdown {
  const u64 = clampToWidth(val, 64);
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setBigUint64(0, u64, false);
  const value = view.getFloat64(0, false);

  const sign = Number((u64 >> 63n) & 1n) as 0 | 1;
  const exp = Number((u64 >> 52n) & 0x7ffn);
  const frac = u64 & 0xfffffffffffffn;
  const bias = 1023;

  let classification: Ieee754Breakdown['classification'] = 'Normal';
  if (exp === 0) classification = frac === 0n ? 'Zero' : 'Subnormal';
  else if (exp === 2047) {
    classification = frac === 0n ? (sign ? '-Infinity' : '+Infinity') : 'NaN';
  }

  return {
    kind: 'Float64',
    signBit: sign,
    exponentBits: 11,
    exponentBias: bias,
    exponentRaw: exp,
    exponentUnbiased: exp === 0 ? 1 - bias : exp - bias,
    mantissaBits: 52,
    mantissaHex: `0x${frac.toString(16).toUpperCase().padStart(13, '0')}`,
    value,
    formattedValue: formatFloatValue(value, 15),
    classification,
  };
}

export function encodeFloat64(num: number): bigint {
  const buf = new ArrayBuffer(8);
  const view = new DataView(buf);
  view.setFloat64(0, num, false);
  return view.getBigUint64(0, false);
}

export function formatFloatValue(v: number, sigDigits: number): string {
  if (Number.isNaN(v)) return 'NaN';
  if (v === Infinity) return '+Infinity';
  if (v === -Infinity) return '-Infinity';
  if (Object.is(v, -0)) return '-0';
  if (v === 0) return '0';
  const abs = Math.abs(v);
  if (abs >= 1e12 || abs < 1e-6) {
    return v.toExponential(Math.min(sigDigits - 1, 10));
  }
  return String(Number(v.toPrecision(sigDigits)));
}

export function getIeeeBreakdown(val: bigint, width: BitWidth): Ieee754Breakdown | null {
  if (width === 16) return decodeFloat16(Number(clampToWidth(val, 16)));
  if (width === 32) return decodeFloat32(val);
  if (width === 64) return decodeFloat64(val);
  return null;
}

export function getBitRole(
  bitIndex: number,
  width: BitWidth
): 'sign' | 'exp' | 'mantissa' | 'normal' {
  if (width === 16) {
    if (bitIndex === 15) return 'sign';
    if (bitIndex >= 10) return 'exp';
    return 'mantissa';
  }
  if (width === 32) {
    if (bitIndex === 31) return 'sign';
    if (bitIndex >= 23) return 'exp';
    return 'mantissa';
  }
  if (width === 64) {
    if (bitIndex === 63) return 'sign';
    if (bitIndex >= 52) return 'exp';
    return 'mantissa';
  }
  return 'normal';
}

// ============================================================
// BYTE / WORD / DWORD SWAP & BITWISE OPERATIONS
// ============================================================

/** Reverse all bytes: Endianness swap (AB CD -> CD AB, 12 34 56 78 -> 78 56 34 12) */
export function swapAllBytes(val: bigint, width: BitWidth): bigint {
  if (width === 8) return clampToWidth(val, width);
  const bytes = getBytesMSBFirst(val, width);
  return fromBytesMSBFirst(bytes.reverse(), width);
}

/** Swap adjacent byte pairs within each 16-bit Word (BADC): 12 34 56 78 -> 34 12 78 56 */
export function swapBytesInWords(val: bigint, width: BitWidth): bigint {
  if (width === 8) return clampToWidth(val, width);
  const bytes = getBytesMSBFirst(val, width);
  const out = bytes.slice();
  for (let i = 0; i < out.length; i += 2) {
    const tmp = out[i];
    out[i] = out[i + 1];
    out[i + 1] = tmp;
  }
  return fromBytesMSBFirst(out, width);
}

/** Swap 16-bit Words (CDAB for 32-bit, reverse 16-bit word order for 64-bit) */
export function swapWords(val: bigint, width: BitWidth): bigint {
  if (width < 32) return clampToWidth(val, width);
  const bytes = getBytesMSBFirst(val, width);
  const words: number[][] = [];
  for (let i = 0; i < bytes.length; i += 2) {
    words.push([bytes[i], bytes[i + 1]]);
  }
  words.reverse();
  return fromBytesMSBFirst(words.flat(), width);
}

/** Swap adjacent 16-bit Word pairs inside each 32-bit DWord (for 64-bit: W3 W2 W1 W0 -> W2 W3 W0 W1) */
export function swapWordPairsInDWords(val: bigint, width: BitWidth): bigint {
  if (width < 32) return clampToWidth(val, width);
  const bytes = getBytesMSBFirst(val, width);
  const out = bytes.slice();
  for (let i = 0; i < out.length; i += 4) {
    // [b0, b1, b2, b3] -> [b2, b3, b0, b1]
    const b0 = out[i];
    const b1 = out[i + 1];
    out[i] = out[i + 2];
    out[i + 1] = out[i + 3];
    out[i + 2] = b0;
    out[i + 3] = b1;
  }
  return fromBytesMSBFirst(out, width);
}

/** Swap 32-bit DWords (for 64-bit: DW1 DW0 -> DW0 DW1) */
export function swapDWords(val: bigint, width: BitWidth): bigint {
  if (width < 64) return clampToWidth(val, width);
  const bytes = getBytesMSBFirst(val, 64);
  return fromBytesMSBFirst([...bytes.slice(4, 8), ...bytes.slice(0, 4)], 64);
}

/** Swap nibbles inside every byte (0x1A -> 0xA1) */
export function swapNibbles(val: bigint, width: BitWidth): bigint {
  const bytes = getBytesMSBFirst(val, width).map((b) => ((b & 0x0f) << 4) | ((b & 0xf0) >>> 4));
  return fromBytesMSBFirst(bytes, width);
}

/** Reverse all bits MSB <-> LSB */
export function reverseBits(val: bigint, width: BitWidth): bigint {
  let out = 0n;
  for (let i = 0; i < width; i++) {
    if (((val >> BigInt(i)) & 1n) === 1n) {
      out |= 1n << BigInt(width - 1 - i);
    }
  }
  return out;
}

export function bitwiseNot(val: bigint, width: BitWidth): bigint {
  return clampToWidth(~val, width);
}

export function shiftLeft(val: bigint, width: BitWidth): bigint {
  return clampToWidth(val << 1n, width);
}

export function shiftRightLogical(val: bigint, width: BitWidth): bigint {
  return clampToWidth(val, width) >> 1n;
}

export function rotateLeft(val: bigint, width: BitWidth): bigint {
  const clamped = clampToWidth(val, width);
  const msb = (clamped >> BigInt(width - 1)) & 1n;
  return clampToWidth((clamped << 1n) | msb, width);
}

export function rotateRight(val: bigint, width: BitWidth): bigint {
  const clamped = clampToWidth(val, width);
  const lsb = clamped & 1n;
  return clampToWidth((clamped >> 1n) | (lsb << BigInt(width - 1)), width);
}

// Parsing helpers from text inputs
export function parseHexInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/^0x/i, '').replace(/[\s_]/g, '');
  if (!clean) return 0n;
  if (!/^[0-9a-fA-F]+$/.test(clean)) return null;
  try {
    return clampToWidth(BigInt('0x' + clean), width);
  } catch {
    return null;
  }
}

export function parseOctInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/^0o/i, '').replace(/[\s_]/g, '');
  if (!clean) return 0n;
  if (!/^[0-7]+$/.test(clean)) return null;
  try {
    return clampToWidth(BigInt('0o' + clean), width);
  } catch {
    return null;
  }
}

export function parseBinInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/^0b/i, '').replace(/[\s_]/g, '');
  if (!clean) return 0n;
  if (!/^[01]+$/.test(clean)) return null;
  try {
    return clampToWidth(BigInt('0b' + clean), width);
  } catch {
    return null;
  }
}

export function parseUnsignedDecInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/[,\s_]/g, '');
  if (!clean) return 0n;
  if (!/^\d+$/.test(clean)) return null;
  try {
    return clampToWidth(BigInt(clean), width);
  } catch {
    return null;
  }
}

export function parseSignedDecInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim().replace(/[,\s_]/g, '');
  if (!clean || clean === '-') return null;
  if (!/^-?\d+$/.test(clean)) return null;
  try {
    return fromSignedDecimal(BigInt(clean), width);
  } catch {
    return null;
  }
}

export function parseFloatInput(text: string, width: BitWidth): bigint | null {
  const clean = text.trim();
  if (!clean) return null;
  let num: number;
  if (/^nan$/i.test(clean)) num = NaN;
  else if (/^\+?inf(inity)?$/i.test(clean)) num = Infinity;
  else if (/^-inf(inity)?$/i.test(clean)) num = -Infinity;
  else {
    num = Number(clean);
    if (Number.isNaN(num)) return null;
  }
  if (width === 16) return encodeFloat16(num);
  if (width === 32) return encodeFloat32(num);
  if (width === 64) return encodeFloat64(num);
  return null;
}
