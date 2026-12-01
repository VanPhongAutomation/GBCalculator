// Standard 23-column Japanese Soroban math & representation utilities

export const SOROBAN_COLUMNS = 23;

// Standard 23-column Japanese Soroban has 7 unit marker dots spaced every 3 rods,
// symmetrically centered on the 12th rod (index 11):
// 1-indexed columns: 3, 6, 9, 12, 15, 18, 21 -> 0-indexed: 2, 5, 8, 11, 14, 17, 20
export const UNIT_DOT_INDICES = [2, 5, 8, 11, 14, 17, 20] as const;

// Default unit (ones) column: 15th column (index 14) -> 15 integer digits + 8 decimal digits
export const DEFAULT_UNIT_INDEX = 14;

export interface SorobanColumnState {
  heaven: boolean; // true = down (5), false = up (0)
  earth: number;   // 0..4 beads pushed up to the reckoning beam
}

export function createEmptySoroban(): SorobanColumnState[] {
  return Array.from({ length: SOROBAN_COLUMNS }, () => ({
    heaven: false,
    earth: 0,
  }));
}

export function columnToDigit(col: SorobanColumnState): number {
  return (col.heaven ? 5 : 0) + Math.max(0, Math.min(4, col.earth));
}

export function digitToColumn(digit: number): SorobanColumnState {
  const clamped = Math.max(0, Math.min(9, Math.floor(digit)));
  return {
    heaven: clamped >= 5,
    earth: clamped % 5,
  };
}

export function cloneSoroban(cols: SorobanColumnState[]): SorobanColumnState[] {
  return cols.map((c) => ({ heaven: c.heaven, earth: c.earth }));
}

export function sorobanToRawString(
  cols: SorobanColumnState[],
  unitIndex: number
): string {
  const digits = cols.map(columnToDigit);
  const intDigits = digits.slice(0, unitIndex + 1).join('');
  const fracDigits = digits.slice(unitIndex + 1).join('');

  const cleanInt = intDigits.replace(/^0+/, '') || '0';
  const cleanFrac = fracDigits.replace(/0+$/, '');

  return cleanFrac.length > 0 ? `${cleanInt}.${cleanFrac}` : cleanInt;
}

export function formatNumberWithCommas(raw: string): string {
  const isNeg = raw.startsWith('-');
  const unsigned = isNeg ? raw.slice(1) : raw;
  const [intPart, fracPart] = unsigned.split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const signed = isNeg ? `-${formattedInt}` : formattedInt;
  return fracPart !== undefined ? `${signed}.${fracPart}` : signed;
}

export function sorobanToFormattedString(
  cols: SorobanColumnState[],
  unitIndex: number
): string {
  return formatNumberWithCommas(sorobanToRawString(cols, unitIndex));
}

export function numberStringToSoroban(
  input: string,
  unitIndex: number
): SorobanColumnState[] {
  const cols = createEmptySoroban();
  const cleaned = input.replace(/,/g, '').replace(/\s+/g, '').replace(/^[+-]/, '');
  if (!cleaned || !/^\d*(\.\d*)?$/.test(cleaned)) {
    return cols;
  }

  const [rawInt = '0', rawFrac = ''] = cleaned.split('.');
  const intPart = rawInt.replace(/^0+/, '') || '0';

  // Place integer digits from unitIndex going left
  for (let i = 0; i < intPart.length; i++) {
    const digitChar = intPart[intPart.length - 1 - i];
    const colIdx = unitIndex - i;
    if (colIdx >= 0 && colIdx < SOROBAN_COLUMNS) {
      cols[colIdx] = digitToColumn(Number(digitChar));
    }
  }

  // Place fractional digits from unitIndex + 1 going right
  for (let i = 0; i < rawFrac.length; i++) {
    const colIdx = unitIndex + 1 + i;
    if (colIdx >= 0 && colIdx < SOROBAN_COLUMNS) {
      cols[colIdx] = digitToColumn(Number(rawFrac[i]));
    }
  }

  return cols;
}

export function getPlaceLabel(colIndex: number, unitIndex: number): string {
  const power = unitIndex - colIndex;
  if (power === 0) return '1';
  if (power === 1) return '10';
  if (power === 2) return '10²';
  if (power === 3) return '10³';
  if (power > 3) return `10^${power}`;
  return `10^${power}`;
}
