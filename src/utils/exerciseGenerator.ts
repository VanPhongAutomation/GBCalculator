// Soroban Exercise Generator (6 levels, integer -> advanced decimal) & Bilingual Tutorials (VI / EN)

import type { Locale } from '../i18n/I18nContext';
import { formatNumberWithCommas } from './sorobanMath';

export type OperationType = 'add' | 'sub' | 'mul' | 'div';
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5 | 6;

export interface LevelMeta {
  level: DifficultyLevel;
  name: string;
  shortDesc: string;
  isDecimal: boolean;
}

export const LEVELS_BY_LANG: Record<Locale, LevelMeta[]> = {
  vi: [
    { level: 1, name: 'Cấp 1 · Cơ bản', shortDesc: '1 chữ số, số nguyên', isDecimal: false },
    { level: 2, name: 'Cấp 2 · Sơ cấp', shortDesc: '2 chữ số, số nguyên', isDecimal: false },
    { level: 3, name: 'Cấp 3 · Trung cấp', shortDesc: '2–3 chữ số, số nguyên', isDecimal: false },
    { level: 4, name: 'Cấp 4 · Nâng cao', shortDesc: '3–4 chữ số, số nguyên lớn', isDecimal: false },
    { level: 5, name: 'Cấp 5 · Thập phân', shortDesc: 'Số thập phân (1–2 chữ số)', isDecimal: true },
    { level: 6, name: 'Cấp 6 · Chuyên gia', shortDesc: 'Nhiều chữ số & thập phân', isDecimal: true },
  ],
  en: [
    { level: 1, name: 'Level 1 · Beginner', shortDesc: '1-digit integers', isDecimal: false },
    { level: 2, name: 'Level 2 · Basic', shortDesc: '2-digit integers', isDecimal: false },
    { level: 3, name: 'Level 3 · Intermediate', shortDesc: '2–3 digit integers', isDecimal: false },
    { level: 4, name: 'Level 4 · Advanced', shortDesc: '3–4 digit large integers', isDecimal: false },
    { level: 5, name: 'Level 5 · Decimals', shortDesc: 'Decimals (1–2 places)', isDecimal: true },
    { level: 6, name: 'Level 6 · Expert', shortDesc: 'Multi-digit & decimals', isDecimal: true },
  ],
};

export interface SorobanProblem {
  id: string;
  operation: OperationType;
  level: DifficultyLevel;
  terms: { sign: '+' | '-'; value: string }[];
  displayExpression: string;
  answer: string;
  firstOperand: string;
  stepsVi: string[];
  stepsEn: string[];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function scaleToString(scaledInt: number, decimals: number): string {
  if (decimals <= 0) return String(scaledInt);
  const neg = scaledInt < 0;
  const absStr = String(Math.abs(scaledInt)).padStart(decimals + 1, '0');
  const intPart = absStr.slice(0, absStr.length - decimals);
  const fracPart = absStr.slice(absStr.length - decimals).replace(/0+$/, '');
  const sign = neg ? '-' : '';
  return fracPart ? `${sign}${intPart}.${fracPart}` : `${sign}${intPart}`;
}

export function normalizeNumericAnswer(raw: string): string | null {
  const cleaned = raw.trim().replace(/,/g, '').replace(/\s+/g, '');
  if (!cleaned || !/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return null;
  const neg = cleaned.startsWith('-');
  const unsigned = cleaned.replace(/^[+-]/, '');
  const [rawInt = '0', rawFrac = ''] = unsigned.split('.');
  const intPart = rawInt.replace(/^0+/, '') || '0';
  const fracPart = rawFrac.replace(/0+$/, '');
  if (intPart === '0' && !fracPart) return '0';
  return `${neg ? '-' : ''}${intPart}${fracPart ? '.' + fracPart : ''}`;
}

function generateAddition(level: DifficultyLevel): SorobanProblem {
  const configs: Record<
    DifficultyLevel,
    { count: number; min: number; max: number; decimals: number }
  > = {
    1: { count: 3, min: 1, max: 9, decimals: 0 },
    2: { count: 4, min: 10, max: 99, decimals: 0 },
    3: { count: 5, min: 25, max: 499, decimals: 0 },
    4: { count: 5, min: 150, max: 4999, decimals: 0 },
    5: { count: 4, min: 15, max: 995, decimals: 1 },
    6: { count: 5, min: 125, max: 49995, decimals: 2 },
  };

  const cfg = configs[level];
  const rawTerms: number[] = [];
  for (let i = 0; i < cfg.count; i++) {
    let val = randInt(cfg.min, cfg.max);
    if (cfg.decimals > 0 && val % 10 === 0) val += randInt(1, 9);
    rawTerms.push(val);
  }

  let running = 0;
  const stepsVi: string[] = [];
  const stepsEn: string[] = [];
  const terms = rawTerms.map((t, idx) => {
    const str = scaleToString(t, cfg.decimals);
    running += t;
    const runFmt = formatNumberWithCommas(scaleToString(running, cfg.decimals));
    const strFmt = formatNumberWithCommas(str);
    if (idx === 0) {
      stepsVi.push(`Đặt số đầu tiên lên bàn tính: ${strFmt}`);
      stepsEn.push(`Set the first number on the abacus: ${strFmt}`);
    } else {
      stepsVi.push(`Cộng thêm ${strFmt} → tổng tạm = ${runFmt}`);
      stepsEn.push(`Add ${strFmt} → running total = ${runFmt}`);
    }
    return { sign: '+' as const, value: str };
  });

  const answer = scaleToString(running, cfg.decimals);
  return {
    id: `add-${Date.now()}-${Math.random()}`,
    operation: 'add',
    level,
    terms,
    displayExpression: terms.map((t) => formatNumberWithCommas(t.value)).join(' + '),
    answer,
    firstOperand: terms[0].value,
    stepsVi,
    stepsEn,
  };
}

function generateSubtraction(level: DifficultyLevel): SorobanProblem {
  const configs: Record<
    DifficultyLevel,
    { count: number; min: number; max: number; decimals: number }
  > = {
    1: { count: 2, min: 1, max: 9, decimals: 0 },
    2: { count: 3, min: 10, max: 99, decimals: 0 },
    3: { count: 4, min: 20, max: 499, decimals: 0 },
    4: { count: 4, min: 120, max: 4999, decimals: 0 },
    5: { count: 3, min: 25, max: 985, decimals: 1 },
    6: { count: 4, min: 250, max: 45995, decimals: 2 },
  };

  const cfg = configs[level];
  const terms: { sign: '+' | '-'; value: string }[] = [];
  const stepsVi: string[] = [];
  const stepsEn: string[] = [];

  let startVal = randInt(Math.floor(cfg.max * 0.6), cfg.max);
  if (cfg.decimals > 0 && startVal % 10 === 0) startVal += randInt(1, 9);
  if (level === 1) startVal = randInt(5, 9);

  let running = startVal;
  const startStr = scaleToString(startVal, cfg.decimals);
  terms.push({ sign: '+', value: startStr });
  stepsVi.push(`Đặt số bị trừ lên bàn tính: ${formatNumberWithCommas(startStr)}`);
  stepsEn.push(`Set the starting minuend on the abacus: ${formatNumberWithCommas(startStr)}`);

  for (let i = 1; i < cfg.count; i++) {
    const shouldSub = i === 1 || running > cfg.min * 2 || Math.random() < 0.72;
    if (shouldSub && running > cfg.min) {
      const maxSub = Math.min(cfg.max, Math.max(cfg.min, Math.floor(running * 0.85)));
      let subVal = randInt(cfg.min, maxSub);
      if (subVal > running) subVal = Math.max(1, running - 1);
      if (cfg.decimals > 0 && subVal % 10 === 0 && subVal + 1 <= running) subVal += 1;
      running -= subVal;
      const str = scaleToString(subVal, cfg.decimals);
      const runFmt = formatNumberWithCommas(scaleToString(running, cfg.decimals));
      terms.push({ sign: '-', value: str });
      stepsVi.push(`Trừ đi ${formatNumberWithCommas(str)} → còn lại = ${runFmt}`);
      stepsEn.push(`Subtract ${formatNumberWithCommas(str)} → remaining = ${runFmt}`);
    } else {
      let addVal = randInt(cfg.min, cfg.max);
      if (cfg.decimals > 0 && addVal % 10 === 0) addVal += randInt(1, 9);
      running += addVal;
      const str = scaleToString(addVal, cfg.decimals);
      const runFmt = formatNumberWithCommas(scaleToString(running, cfg.decimals));
      terms.push({ sign: '+', value: str });
      stepsVi.push(`Cộng thêm ${formatNumberWithCommas(str)} → kết quả tạm = ${runFmt}`);
      stepsEn.push(`Add ${formatNumberWithCommas(str)} → subtotal = ${runFmt}`);
    }
  }

  const answer = scaleToString(running, cfg.decimals);
  const expr = terms
    .map((t, i) =>
      i === 0
        ? formatNumberWithCommas(t.value)
        : `${t.sign === '-' ? '−' : '+'} ${formatNumberWithCommas(t.value)}`
    )
    .join(' ');

  return {
    id: `sub-${Date.now()}-${Math.random()}`,
    operation: 'sub',
    level,
    terms,
    displayExpression: expr,
    answer,
    firstOperand: terms[0].value,
    stepsVi,
    stepsEn,
  };
}

function generateMultiplication(level: DifficultyLevel): SorobanProblem {
  let aInt = 0;
  let bInt = 0;
  let aDec = 0;
  let bDec = 0;

  switch (level) {
    case 1:
      aInt = randInt(2, 9);
      bInt = randInt(2, 9);
      break;
    case 2:
      aInt = randInt(12, 98);
      bInt = randInt(2, 9);
      break;
    case 3:
      aInt = randInt(12, 98);
      bInt = randInt(12, 98);
      break;
    case 4:
      aInt = randInt(123, 987);
      bInt = randInt(12, 98);
      break;
    case 5:
      aInt = randInt(12, 985);
      bInt = randInt(12, 95);
      aDec = 1;
      bDec = 1;
      if (aInt % 10 === 0) aInt += 3;
      if (bInt % 10 === 0) bInt += 4;
      break;
    case 6:
      aInt = randInt(125, 9875);
      bInt = randInt(125, 985);
      aDec = 2;
      bDec = 1;
      if (aInt % 10 === 0) aInt += 7;
      if (bInt % 10 === 0) bInt += 3;
      break;
  }

  const aStr = scaleToString(aInt, aDec);
  const bStr = scaleToString(bInt, bDec);
  const prodInt = aInt * bInt;
  const totalDec = aDec + bDec;
  const answer = scaleToString(prodInt, totalDec);

  const bDigits = String(bInt).split('').map(Number);
  const stepsVi: string[] = [
    `Phép tính: ${formatNumberWithCommas(aStr)} × ${formatNumberWithCommas(bStr)}`,
  ];
  const stepsEn: string[] = [
    `Operation: ${formatNumberWithCommas(aStr)} × ${formatNumberWithCommas(bStr)}`,
  ];

  if (totalDec > 0) {
    stepsVi.push(
      `Bỏ qua dấu thập phân để nhân ${formatNumberWithCommas(String(aInt))} × ${formatNumberWithCommas(
        String(bInt)
      )}, sau đó dịch dấu thập phân sang trái ${totalDec} chữ số.`
    );
    stepsEn.push(
      `Multiply as integers ${formatNumberWithCommas(String(aInt))} × ${formatNumberWithCommas(
        String(bInt)
      )}, then shift the decimal point left by ${totalDec} places.`
    );
  }

  bDigits.forEach((digit, idx) => {
    const placePow = bDigits.length - 1 - idx;
    const partial = aInt * digit * Math.pow(10, placePow);
    stepsVi.push(
      `Nhân ${formatNumberWithCommas(String(aInt))} × ${digit}${
        placePow > 0 ? ` (hàng 10^${placePow})` : ''
      } = ${formatNumberWithCommas(String(partial))}`
    );
    stepsEn.push(
      `Multiply ${formatNumberWithCommas(String(aInt))} × ${digit}${
        placePow > 0 ? ` (place 10^${placePow})` : ''
      } = ${formatNumberWithCommas(String(partial))}`
    );
  });

  stepsVi.push(`Cộng các tích riêng trên bàn tính → Kết quả = ${formatNumberWithCommas(answer)}`);
  stepsEn.push(`Accumulate partial products on the Soroban → Result = ${formatNumberWithCommas(answer)}`);

  return {
    id: `mul-${Date.now()}-${Math.random()}`,
    operation: 'mul',
    level,
    terms: [
      { sign: '+', value: aStr },
      { sign: '+', value: bStr },
    ],
    displayExpression: `${formatNumberWithCommas(aStr)} × ${formatNumberWithCommas(bStr)}`,
    answer,
    firstOperand: aStr,
    stepsVi,
    stepsEn,
  };
}

function generateDivision(level: DifficultyLevel): SorobanProblem {
  let qInt = 0;
  let dInt = 0;
  let qDec = 0;
  let dDec = 0;

  switch (level) {
    case 1:
      dInt = randInt(2, 9);
      qInt = randInt(2, 9);
      break;
    case 2:
      dInt = randInt(2, 9);
      qInt = randInt(11, 98);
      break;
    case 3:
      dInt = randInt(11, 49);
      qInt = randInt(12, 95);
      break;
    case 4:
      dInt = randInt(15, 98);
      qInt = randInt(105, 895);
      break;
    case 5:
      dInt = randInt(2, 16);
      qInt = randInt(15, 485);
      qDec = 1;
      if (qInt % 10 === 0) qInt += 5;
      break;
    case 6:
      dInt = randInt(12, 85);
      dDec = 1;
      if (dInt % 10 === 0) dInt += 5;
      qInt = randInt(125, 2985);
      qDec = 2;
      if (qInt % 10 === 0) qInt += 4;
      break;
  }

  const dividendInt = qInt * dInt;
  const dividendDec = qDec + dDec;

  const dividendStr = scaleToString(dividendInt, dividendDec);
  const divisorStr = scaleToString(dInt, dDec);
  const answer = scaleToString(qInt, qDec);

  const stepsVi: string[] = [
    `Đặt số bị chia ${formatNumberWithCommas(dividendStr)} lên bàn tính Soroban.`,
  ];
  const stepsEn: string[] = [
    `Set the dividend ${formatNumberWithCommas(dividendStr)} on the Soroban.`,
  ];

  if (dDec > 0) {
    stepsVi.push(
      `Số chia có ${dDec} chữ số thập phân (${divisorStr}) → dịch vị trí cột đơn vị sang phải ${dDec} cột để chia cho số nguyên ${dInt}.`
    );
    stepsEn.push(
      `Divisor has ${dDec} decimal place(s) (${divisorStr}) → shift the unit column right by ${dDec} rod(s) to divide by integer ${dInt}.`
    );
  }

  stepsVi.push(
    `Ước lượng từng chữ số thương từ trái sang phải, đặt thương sang bên trái số bị chia rồi trừ dần tích (thương × ${divisorStr}).`
  );
  stepsEn.push(
    `Estimate each quotient digit from left to right, place it to the left of the dividend, and subtract (quotient × ${divisorStr}).`
  );

  stepsVi.push(
    `Kiểm tra: ${formatNumberWithCommas(answer)} × ${formatNumberWithCommas(
      divisorStr
    )} = ${formatNumberWithCommas(dividendStr)} → Thương = ${formatNumberWithCommas(answer)}`
  );
  stepsEn.push(
    `Verify: ${formatNumberWithCommas(answer)} × ${formatNumberWithCommas(
      divisorStr
    )} = ${formatNumberWithCommas(dividendStr)} → Quotient = ${formatNumberWithCommas(answer)}`
  );

  return {
    id: `div-${Date.now()}-${Math.random()}`,
    operation: 'div',
    level,
    terms: [
      { sign: '+', value: dividendStr },
      { sign: '+', value: divisorStr },
    ],
    displayExpression: `${formatNumberWithCommas(dividendStr)} ÷ ${formatNumberWithCommas(
      divisorStr
    )}`,
    answer,
    firstOperand: dividendStr,
    stepsVi,
    stepsEn,
  };
}

export function generateProblem(
  operation: OperationType,
  level: DifficultyLevel
): SorobanProblem {
  switch (operation) {
    case 'add':
      return generateAddition(level);
    case 'sub':
      return generateSubtraction(level);
    case 'mul':
      return generateMultiplication(level);
    case 'div':
      return generateDivision(level);
  }
}

// ============================================================
// INTERACTIVE TUTORIAL DATA FOR EACH OPERATION (VI & EN)
// ============================================================

export interface DemoStep {
  title: string;
  explanation: string;
  boardValue: string;
  highlightCols?: number[];
}

export interface OperationGuide {
  operation: OperationType;
  title: string;
  subtitle: string;
  principles: { heading: string; body: string }[];
  formulas?: { group: string; items: { rule: string; note: string }[] }[];
  demoTitle: string;
  demoSteps: DemoStep[];
}

const GUIDES_VI: Record<OperationType, OperationGuide> = {
  add: {
    operation: 'add',
    title: 'Hướng dẫn Phép Cộng trên Soroban',
    subtitle:
      'Gạt hạt theo chiều từ trái sang phải (hàng lớn trước, hàng đơn vị sau) bằng quy tắc Cộng trực tiếp, Bạn nhỏ (5) và Bạn lớn (10).',
    principles: [
      {
        heading: '1. Cộng trực tiếp (đủ hạt)',
        body: 'Nếu trên cột hiện tại còn đủ hạt Đất (1) hoặc hạt Trời (5) chưa dùng, chỉ cần gạt trực tiếp số hạt tương ứng về phía thanh ngang.',
      },
      {
        heading: '2. Công thức Bạn nhỏ (Bổ sung 5)',
        body: 'Khi thiếu hạt Đất nhưng hạt Trời (5) đang rảnh: gạt hạt Trời xuống (+5) đồng thời gạt bớt phần bù xuống. Ví dụ: +4 = +5 − 1.',
      },
      {
        heading: '3. Công thức Bạn lớn (Bổ sung 10)',
        body: 'Khi cả cột không đủ để cộng: cộng thêm 1 ở cột kế bên trái (+10) và trừ đi phần bù ở cột hiện tại. Ví dụ: +7 = +10 − 3.',
      },
    ],
    formulas: [
      {
        group: 'Bạn nhỏ (Tổng = 5)',
        items: [
          { rule: '+4 = +5 − 1', note: 'Gạt hạt 5 xuống, hạ 1 hạt đất' },
          { rule: '+3 = +5 − 2', note: 'Gạt hạt 5 xuống, hạ 2 hạt đất' },
          { rule: '+2 = +5 − 3', note: 'Gạt hạt 5 xuống, hạ 3 hạt đất' },
          { rule: '+1 = +5 − 4', note: 'Gạt hạt 5 xuống, hạ 4 hạt đất' },
        ],
      },
      {
        group: 'Bạn lớn (Tổng = 10)',
        items: [
          { rule: '+9 = +10 − 1', note: 'Nhớ 1 cột trái, bớt 1 cột hiện tại' },
          { rule: '+8 = +10 − 2', note: 'Nhớ 1 cột trái, bớt 2 cột hiện tại' },
          { rule: '+7 = +10 − 3', note: 'Nhớ 1 cột trái, bớt 3 cột hiện tại' },
          { rule: '+6 = +10 − 4', note: 'Nhớ 1 cột trái, bớt 4 cột hiện tại' },
          { rule: '+5 = +10 − 5', note: 'Nhớ 1 cột trái, đẩy hạt 5 lên' },
        ],
      },
      {
        group: 'Kết hợp Bạn lớn + Bạn nhỏ',
        items: [
          { rule: '+6 = +10 − 5 + 1', note: 'Khi cần +6 trên số 5, 6, 7, 8' },
          { rule: '+7 = +10 − 5 + 2', note: 'Khi cần +7 trên số 5, 6, 7' },
          { rule: '+8 = +10 − 5 + 3', note: 'Khi cần +8 trên số 5, 6' },
          { rule: '+9 = +10 − 5 + 4', note: 'Khi cần +9 trên số 5' },
        ],
      },
    ],
    demoTitle: 'Ví dụ minh họa: 34 + 28 = 62',
    demoSteps: [
      {
        title: 'Bước 0: Gạt bàn tính về 0',
        explanation: 'Tất cả hạt Trời nằm trên, hạt Đất nằm dưới. Giá trị hiện tại là 0.',
        boardValue: '0',
        highlightCols: [-1, 0],
      },
      {
        title: 'Bước 1: Đặt số 34 lên bàn tính',
        explanation: 'Gạt 3 hạt Đất ở cột chục (trái cột ĐV) và 4 hạt Đất ở cột đơn vị (ĐV).',
        boardValue: '34',
        highlightCols: [-1, 0],
      },
      {
        title: 'Bước 2: Cộng hàng chục (+20)',
        explanation:
          'Ở cột chục đang có 3, cần +2. Không đủ hạt Đất nên dùng Bạn nhỏ: +2 = +5 − 3 (gạt hạt Trời xuống, hạ 3 hạt Đất) → được 54.',
        boardValue: '54',
        highlightCols: [-1],
      },
      {
        title: 'Bước 3: Cộng hàng đơn vị (+8)',
        explanation:
          'Ở cột đơn vị đang có 4, cần +8. Dùng Bạn lớn: +8 = +10 − 2 (gạt thêm 1 ở cột chục, hạ 2 hạt Đất ở cột đơn vị) → Kết quả = 62!',
        boardValue: '62',
        highlightCols: [-1, 0],
      },
    ],
  },
  sub: {
    operation: 'sub',
    title: 'Hướng dẫn Phép Trừ trên Soroban',
    subtitle:
      'Phép trừ là thao tác ngược lại của phép cộng: luôn trừ từ hàng lớn (trái) sang hàng nhỏ (phải), kết hợp Bạn nhỏ và Bạn lớn.',
    principles: [
      {
        heading: '1. Trừ trực tiếp (đủ hạt)',
        body: 'Nếu cột hiện tại đã có đủ hạt đang áp thanh ngang, chỉ cần gạt trực tiếp số hạt đó ra xa thanh ngang.',
      },
      {
        heading: '2. Công thức Bạn nhỏ khi trừ',
        body: 'Khi thiếu hạt Đất để trừ nhưng hạt Trời (5) đang bật: đẩy hạt Trời lên (−5) và cộng bù thêm hạt Đất. Ví dụ: −3 = −5 + 2.',
      },
      {
        heading: '3. Công thức Bạn lớn khi trừ (Mượn 10)',
        body: 'Khi cột hiện tại nhỏ hơn số cần trừ: bớt 1 ở cột kế bên trái (−10) và cộng thêm phần bù vào cột hiện tại. Ví dụ: −7 = −10 + 3.',
      },
    ],
    formulas: [
      {
        group: 'Bạn nhỏ (Bổ sung 5)',
        items: [
          { rule: '−4 = −5 + 1', note: 'Đẩy hạt 5 lên, gạt 1 hạt đất lên' },
          { rule: '−3 = −5 + 2', note: 'Đẩy hạt 5 lên, gạt 2 hạt đất lên' },
          { rule: '−2 = −5 + 3', note: 'Đẩy hạt 5 lên, gạt 3 hạt đất lên' },
          { rule: '−1 = −5 + 4', note: 'Đẩy hạt 5 lên, gạt 4 hạt đất lên' },
        ],
      },
      {
        group: 'Bạn lớn (Mượn 10)',
        items: [
          { rule: '−9 = −10 + 1', note: 'Mượn 1 cột trái, cộng 1 cột hiện tại' },
          { rule: '−8 = −10 + 2', note: 'Mượn 1 cột trái, cộng 2 cột hiện tại' },
          { rule: '−7 = −10 + 3', note: 'Mượn 1 cột trái, cộng 3 cột hiện tại' },
          { rule: '−6 = −10 + 4', note: 'Mượn 1 cột trái, cộng 4 cột hiện tại' },
          { rule: '−5 = −10 + 5', note: 'Mượn 1 cột trái, gạt hạt 5 xuống' },
        ],
      },
      {
        group: 'Kết hợp khi trừ',
        items: [
          { rule: '−6 = −10 + 5 − 1', note: 'Khi trừ 6 trên số 1, 2, 3, 4' },
          { rule: '−7 = −10 + 5 − 2', note: 'Khi trừ 7 trên số 2, 3, 4' },
          { rule: '−8 = −10 + 5 − 3', note: 'Khi trừ 8 trên số 3, 4' },
          { rule: '−9 = −10 + 5 − 4', note: 'Khi trừ 9 trên số 4' },
        ],
      },
    ],
    demoTitle: 'Ví dụ minh họa: 72 − 38 = 34',
    demoSteps: [
      {
        title: 'Bước 0: Đặt số 72 lên bàn tính',
        explanation: 'Cột chục đặt 7 (hạt 5 + 2 hạt đất), cột đơn vị đặt 2.',
        boardValue: '72',
        highlightCols: [-1, 0],
      },
      {
        title: 'Bước 1: Trừ hàng chục (−30)',
        explanation:
          'Cột chục đang là 7, cần −3. Không đủ hạt Đất nên dùng Bạn nhỏ: −3 = −5 + 2 (đẩy hạt 5 lên, thêm 2 hạt đất) → còn 42.',
        boardValue: '42',
        highlightCols: [-1],
      },
      {
        title: 'Bước 2: Trừ hàng đơn vị (−8)',
        explanation:
          'Cột đơn vị đang là 2, cần −8. Dùng Bạn lớn: −8 = −10 + 2 (bớt 1 ở cột chục, thêm 2 ở cột đơn vị) → Kết quả = 34!',
        boardValue: '34',
        highlightCols: [-1, 0],
      },
    ],
  },
  mul: {
    operation: 'mul',
    title: 'Hướng dẫn Phép Nhân trên Soroban',
    subtitle:
      'Xác định trước vị trí đặt tích theo tổng số chữ số (M + N), sau đó nhân từng cặp chữ số (luôn đọc dạng 2 chữ số, vd: 2×3 = 06) và cộng dồn sang phải.',
    principles: [
      {
        heading: '1. Xác định cột bắt đầu (Quy tắc M + N)',
        body: 'Nếu số bị nhân có M chữ số và số nhân có N chữ số, tích bắt đầu từ cột thứ (M + N) tính từ cột Đơn vị sang trái. Ví dụ: 23 × 4 (2 + 1 = 3 cột → bắt đầu ở hàng trăm).',
      },
      {
        heading: '2. Luôn giữ khung 2 chữ số cho bảng cửu chương',
        body: 'Mỗi tích 1 chữ số × 1 chữ số chiếm 2 cột liền kề. Nếu kết quả < 10 (như 2 × 4 = 08), giữ cột đầu là 0 và đặt 8 ở cột kế tiếp bên phải.',
      },
      {
        heading: '3. Nhân số thập phân',
        body: 'Đếm số chữ số phần nguyên (nếu là số 0.0x thì tính âm). Tổng vị trí cột bắt đầu vẫn tuân theo đúng quy tắc cộng số chữ số nguyên!',
      },
    ],
    demoTitle: 'Ví dụ minh họa: 24 × 6 = 144',
    demoSteps: [
      {
        title: 'Bước 0: Xác định cột bắt đầu',
        explanation:
          '24 có 2 chữ số, 6 có 1 chữ số → tổng = 3 cột (hàng trăm, chục, đơn vị). Bắt đầu đặt tích từ cột hàng trăm.',
        boardValue: '0',
        highlightCols: [-2, -1, 0],
      },
      {
        title: 'Bước 1: Nhân 2 × 6 = 12 (tại cột trăm & chục)',
        explanation:
          'Đặt 12 bắt đầu từ cột trăm → 1 ở hàng trăm, 2 ở hàng chục (giá trị tạm = 120).',
        boardValue: '120',
        highlightCols: [-2, -1],
      },
      {
        title: 'Bước 2: Nhân 4 × 6 = 24 (dịch sang phải 1 cột: chục & đơn vị)',
        explanation:
          'Cộng 24 vào cột chục và đơn vị (120 + 24) → Kết quả cuối cùng = 144!',
        boardValue: '144',
        highlightCols: [-1, 0],
      },
    ],
  },
  div: {
    operation: 'div',
    title: 'Hướng dẫn Phép Chia trên Soroban',
    subtitle:
      'Đặt số bị chia lên bàn tính, ước lượng từng chữ số thương từ trái sang phải, đặt thương bên trái phần bị chia rồi trừ dần tích (Thương × Số chia).',
    principles: [
      {
        heading: '1. Quy tắc đặt vị trí chữ số thương',
        body: 'So sánh chữ số đầu của số bị chia với số chia: nếu ≥ số chia thì đặt thương cách trái 2 cột; nếu < số chia thì đặt thương ngay sát bên trái (cách 1 cột).',
      },
      {
        heading: '2. Trừ tích (Thương × Số chia)',
        body: 'Sau khi đặt 1 chữ số thương, lấy chữ số thương đó nhân lần lượt với từng chữ số của số chia rồi trừ trực tiếp vào số bị chia ngay bên phải nó.',
      },
      {
        heading: '3. Chia ra số thập phân',
        body: 'Khi đã đi qua cột hàng đơn vị mà vẫn còn dư, cứ tiếp tục ước lượng thương và viết thẳng sang các cột thập phân bên phải cột ĐV!',
      },
    ],
    demoTitle: 'Ví dụ minh họa: 156 ÷ 4 = 39',
    demoSteps: [
      {
        title: 'Bước 0: Đặt số bị chia 156',
        explanation: 'Đặt 156 lên các cột hàng trăm, chục, đơn vị. Chuẩn bị chia cho 4.',
        boardValue: '156',
        highlightCols: [-2, -1, 0],
      },
      {
        title: 'Bước 1: Lấy 15 ÷ 4 được thương 3 (dư 3)',
        explanation:
          '15 ÷ 4 = 3. Trừ 3 × 4 = 12 khỏi 15 (156 − 120 = 36). Ta ghi nhận chữ số hàng chục của thương là 3, còn lại 36.',
        boardValue: '36',
        highlightCols: [-1, 0],
      },
      {
        title: 'Bước 2: Lấy 36 ÷ 4 được thương 9 (hết dư)',
        explanation:
          '36 ÷ 4 = 9. Trừ 9 × 4 = 36 → số bị chia về 0. Ghép thương hai bước được kết quả = 39!',
        boardValue: '39',
        highlightCols: [-1, 0],
      },
    ],
  },
};

const GUIDES_EN: Record<OperationType, OperationGuide> = {
  add: {
    operation: 'add',
    title: 'How to Add on a Soroban',
    subtitle:
      'Always move beads from left to right (highest place value first) using Direct Addition, Small Friends (5-complements), and Big Friends (10-complements).',
    principles: [
      {
        heading: '1. Direct Addition (Enough Beads)',
        body: 'If the current rod has enough unused Earth beads (1) or Heaven bead (5), push them straight toward the reckoning beam.',
      },
      {
        heading: '2. Small Friends (5-Complements)',
        body: 'When Earth beads are insufficient but the Heaven bead (5) is free: bring down 5 (+5) and lower its complement. Example: +4 = +5 − 1.',
      },
      {
        heading: '3. Big Friends (10-Complements)',
        body: 'When the current rod cannot hold the sum: carry +1 to the rod on the left (+10) and subtract the 10-complement. Example: +7 = +10 − 3.',
      },
    ],
    formulas: [
      {
        group: 'Small Friends (Sum = 5)',
        items: [
          { rule: '+4 = +5 − 1', note: 'Push 5 down, lower 1 earth bead' },
          { rule: '+3 = +5 − 2', note: 'Push 5 down, lower 2 earth beads' },
          { rule: '+2 = +5 − 3', note: 'Push 5 down, lower 3 earth beads' },
          { rule: '+1 = +5 − 4', note: 'Push 5 down, lower 4 earth beads' },
        ],
      },
      {
        group: 'Big Friends (Sum = 10)',
        items: [
          { rule: '+9 = +10 − 1', note: 'Carry 1 left, subtract 1 here' },
          { rule: '+8 = +10 − 2', note: 'Carry 1 left, subtract 2 here' },
          { rule: '+7 = +10 − 3', note: 'Carry 1 left, subtract 3 here' },
          { rule: '+6 = +10 − 4', note: 'Carry 1 left, subtract 4 here' },
          { rule: '+5 = +10 − 5', note: 'Carry 1 left, push 5 bead up' },
        ],
      },
      {
        group: 'Combined Formulas (10 & 5)',
        items: [
          { rule: '+6 = +10 − 5 + 1', note: 'When adding 6 onto 5, 6, 7, 8' },
          { rule: '+7 = +10 − 5 + 2', note: 'When adding 7 onto 5, 6, 7' },
          { rule: '+8 = +10 − 5 + 3', note: 'When adding 8 onto 5, 6' },
          { rule: '+9 = +10 − 5 + 4', note: 'When adding 9 onto 5' },
        ],
      },
    ],
    demoTitle: 'Worked Example: 34 + 28 = 62',
    demoSteps: [
      {
        title: 'Step 0: Clear the Soroban to 0',
        explanation: 'All Heaven beads are up and Earth beads are down. Value is 0.',
        boardValue: '0',
        highlightCols: [-1, 0],
      },
      {
        title: 'Step 1: Set 34 on the abacus',
        explanation: 'Push 3 Earth beads on the tens rod and 4 Earth beads on the unit rod (U).',
        boardValue: '34',
        highlightCols: [-1, 0],
      },
      {
        title: 'Step 2: Add the tens (+20)',
        explanation:
          'Tens rod has 3; we need +2. Use Small Friend: +2 = +5 − 3 (push Heaven bead down, lower 3 Earth beads) → 54.',
        boardValue: '54',
        highlightCols: [-1],
      },
      {
        title: 'Step 3: Add the ones (+8)',
        explanation:
          'Unit rod has 4; we need +8. Use Big Friend: +8 = +10 − 2 (carry +1 to tens rod, lower 2 Earth beads on unit rod) → Result = 62!',
        boardValue: '62',
        highlightCols: [-1, 0],
      },
    ],
  },
  sub: {
    operation: 'sub',
    title: 'How to Subtract on a Soroban',
    subtitle:
      'Subtraction mirrors addition: work left-to-right from highest place value, applying Direct Subtraction, Small Friends, and Big Friends (borrowing 10).',
    principles: [
      {
        heading: '1. Direct Subtraction (Enough Active Beads)',
        body: 'If the current rod already has enough beads touching the beam, simply slide them away from the beam.',
      },
      {
        heading: '2. Small Friends for Subtraction',
        body: 'When Earth beads are insufficient but the Heaven bead (5) is active: lift 5 (−5) and add back the complement. Example: −3 = −5 + 2.',
      },
      {
        heading: '3. Big Friends for Subtraction (Borrow 10)',
        body: 'When the digit on the rod is smaller than what you subtract: borrow 1 from the rod to the left (−10) and add the 10-complement. Example: −7 = −10 + 3.',
      },
    ],
    formulas: [
      {
        group: 'Small Friends (5-Complements)',
        items: [
          { rule: '−4 = −5 + 1', note: 'Lift 5 up, push 1 earth bead up' },
          { rule: '−3 = −5 + 2', note: 'Lift 5 up, push 2 earth beads up' },
          { rule: '−2 = −5 + 3', note: 'Lift 5 up, push 3 earth beads up' },
          { rule: '−1 = −5 + 4', note: 'Lift 5 up, push 4 earth beads up' },
        ],
      },
      {
        group: 'Big Friends (Borrow 10)',
        items: [
          { rule: '−9 = −10 + 1', note: 'Borrow 1 left, add 1 here' },
          { rule: '−8 = −10 + 2', note: 'Borrow 1 left, add 2 here' },
          { rule: '−7 = −10 + 3', note: 'Borrow 1 left, add 3 here' },
          { rule: '−6 = −10 + 4', note: 'Borrow 1 left, add 4 here' },
          { rule: '−5 = −10 + 5', note: 'Borrow 1 left, bring 5 down' },
        ],
      },
      {
        group: 'Combined Subtraction',
        items: [
          { rule: '−6 = −10 + 5 − 1', note: 'Subtracting 6 from 1, 2, 3, 4' },
          { rule: '−7 = −10 + 5 − 2', note: 'Subtracting 7 from 2, 3, 4' },
          { rule: '−8 = −10 + 5 − 3', note: 'Subtracting 8 from 3, 4' },
          { rule: '−9 = −10 + 5 − 4', note: 'Subtracting 9 from 4' },
        ],
      },
    ],
    demoTitle: 'Worked Example: 72 − 38 = 34',
    demoSteps: [
      {
        title: 'Step 0: Set 72 on the abacus',
        explanation: 'Set 7 (5 + 2) on the tens rod and 2 on the unit rod.',
        boardValue: '72',
        highlightCols: [-1, 0],
      },
      {
        title: 'Step 1: Subtract tens (−30)',
        explanation:
          'Tens rod is 7; we need −3. Use Small Friend: −3 = −5 + 2 (lift Heaven bead, push 2 Earth beads up) → 42.',
        boardValue: '42',
        highlightCols: [-1],
      },
      {
        title: 'Step 2: Subtract ones (−8)',
        explanation:
          'Unit rod is 2; we need −8. Use Big Friend: −8 = −10 + 2 (borrow 1 from tens rod, add 2 to unit rod) → Result = 34!',
        boardValue: '34',
        highlightCols: [-1, 0],
      },
    ],
  },
  mul: {
    operation: 'mul',
    title: 'How to Multiply on a Soroban',
    subtitle:
      'Determine the starting rod using the (M + N) digit-count rule, multiply digit pairs as 2-digit products (e.g. 2×3 = 06), and accumulate from left to right.',
    principles: [
      {
        heading: '1. Find the Starting Rod (M + N Rule)',
        body: 'For an M-digit multiplicand and N-digit multiplier, start placing the product at rod (M + N) counting left from the Unit rod. E.g. 23 × 4 → 2 + 1 = 3 rods (hundreds).',
      },
      {
        heading: '2. Treat Every Single-Digit Product as 2 Digits',
        body: 'Each digit-by-digit product spans 2 adjacent rods. If the product is < 10 (e.g. 2 × 4 = 08), keep 0 on the left rod and add 8 to the next rod right.',
      },
      {
        heading: '3. Multiplying Decimals',
        body: 'Count integer digits (leading fractional zeros count as negative). Adding both counts still locates the exact starting rod relative to the Unit column!',
      },
    ],
    demoTitle: 'Worked Example: 24 × 6 = 144',
    demoSteps: [
      {
        title: 'Step 0: Locate the starting column',
        explanation:
          '24 has 2 digits and 6 has 1 digit → 2 + 1 = 3 rods (hundreds, tens, ones). Start at the hundreds rod.',
        boardValue: '0',
        highlightCols: [-2, -1, 0],
      },
      {
        title: 'Step 1: Multiply 2 × 6 = 12 (hundreds & tens)',
        explanation:
          'Place 12 starting on the hundreds rod → 1 in hundreds, 2 in tens (running total = 120).',
        boardValue: '120',
        highlightCols: [-2, -1],
      },
      {
        title: 'Step 2: Multiply 4 × 6 = 24 (shift right 1 rod: tens & ones)',
        explanation:
          'Add 24 onto the tens and unit rods (120 + 24) → Final Product = 144!',
        boardValue: '144',
        highlightCols: [-1, 0],
      },
    ],
  },
  div: {
    operation: 'div',
    title: 'How to Divide on a Soroban',
    subtitle:
      'Set the dividend on the Soroban, estimate each quotient digit left-to-right, place it to the left of the dividend, and subtract (Quotient × Divisor).',
    principles: [
      {
        heading: '1. Quotient Placement Rule',
        body: 'Compare the leading digit of the dividend with the divisor: if ≥ divisor, place the quotient 2 rods to the left; if < divisor, place it immediately 1 rod to the left.',
      },
      {
        heading: '2. Subtract (Quotient × Divisor)',
        body: 'After setting a quotient digit, multiply it by each digit of the divisor and subtract the result directly from the dividend rods to its right.',
      },
      {
        heading: '3. Decimal Quotients',
        body: 'If a remainder remains after passing the Unit rod, continue estimating quotient digits directly onto the decimal rods to the right of U!',
      },
    ],
    demoTitle: 'Worked Example: 156 ÷ 4 = 39',
    demoSteps: [
      {
        title: 'Step 0: Set dividend 156',
        explanation: 'Set 156 across hundreds, tens, and ones rods. Prepare to divide by 4.',
        boardValue: '156',
        highlightCols: [-2, -1, 0],
      },
      {
        title: 'Step 1: Divide 15 ÷ 4 = 3 (remainder 3)',
        explanation:
          '15 ÷ 4 = 3. Subtract 3 × 4 = 12 from 15 (156 − 120 = 36). Tens quotient digit is 3, leaving 36.',
        boardValue: '36',
        highlightCols: [-1, 0],
      },
      {
        title: 'Step 2: Divide 36 ÷ 4 = 9 (exact)',
        explanation:
          '36 ÷ 4 = 9. Subtract 9 × 4 = 36 → remainder is 0. Combining both digits gives Quotient = 39!',
        boardValue: '39',
        highlightCols: [-1, 0],
      },
    ],
  },
};

export function getOperationGuide(op: OperationType, lang: Locale): OperationGuide {
  return lang === 'vi' ? GUIDES_VI[op] : GUIDES_EN[op];
}
