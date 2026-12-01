// Windows 11 Calculator math helpers, formatting, and scientific expression evaluator

export type CalcMode = 'standard' | 'scientific';
export type AngleUnit = 'DEG' | 'RAD' | 'GRAD';

export interface HistoryItem {
  id: string;
  expression: string;
  result: string;
  numericValue: number;
}

export interface MemoryItem {
  id: string;
  value: number;
}

export function cleanNumber(n: number): number {
  if (!Number.isFinite(n)) return n;
  if (Object.is(n, -0) || n === 0) return 0;
  // Eliminate classic IEEE-754 display noise (e.g. 0.1 + 0.2 -> 0.3)
  return Number(n.toPrecision(15));
}

export function formatCalcDisplay(raw: string, forceFE = false): string {
  if (
    raw === 'Cannot divide by zero' ||
    raw === 'Invalid input' ||
    raw === 'Overflow' ||
    raw === 'Result is undefined'
  ) {
    return raw;
  }

  // If user is currently typing a decimal ending in '.' or trailing zeros like "12.00"
  if (!forceFE && (raw.endsWith('.') || (raw.includes('.') && !raw.includes('e')))) {
    const isNeg = raw.startsWith('-');
    const unsigned = isNeg ? raw.slice(1) : raw;
    const [intPart, fracPart] = unsigned.split('.');
    const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `${isNeg ? '-' : ''}${grouped}.${fracPart}`;
  }

  const num = Number(raw);
  if (!Number.isFinite(num)) return 'Overflow';

  if (forceFE) {
    return formatScientificNotation(num);
  }

  const abs = Math.abs(num);
  if (abs !== 0 && (abs >= 1e16 || abs < 1e-12)) {
    return formatScientificNotation(num);
  }

  const cleaned = cleanNumber(num);
  const str = String(cleaned);
  if (str.includes('e') || str.includes('E')) {
    return formatScientificNotation(cleaned);
  }

  const isNeg = str.startsWith('-');
  const unsigned = isNeg ? str.slice(1) : str;
  const [intPart, fracPart] = unsigned.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fracPart !== undefined
    ? `${isNeg ? '-' : ''}${grouped}.${fracPart}`
    : `${isNeg ? '-' : ''}${grouped}`;
}

function formatScientificNotation(n: number): string {
  const s = cleanNumber(n).toExponential();
  const [mantissa, exp] = s.split('e');
  const cleanMantissa = mantissa.includes('.')
    ? mantissa.replace(/0+$/, '').replace(/\.$/, '')
    : mantissa;
  return `${cleanMantissa}.e${exp}`.replace('..e', '.e');
}

export function toRadians(x: number, unit: AngleUnit): number {
  if (unit === 'DEG') return (x * Math.PI) / 180;
  if (unit === 'GRAD') return (x * Math.PI) / 200;
  return x;
}

export function fromRadians(rad: number, unit: AngleUnit): number {
  if (unit === 'DEG') return (rad * 180) / Math.PI;
  if (unit === 'GRAD') return (rad * 200) / Math.PI;
  return rad;
}

export function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n)) {
    return Number.NaN;
  }
  if (n > 170) return Number.POSITIVE_INFINITY;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function toDMS(deg: number): number {
  const sign = deg < 0 ? -1 : 1;
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = (mFloat - m) * 60;
  return sign * (d + m / 100 + s / 10000);
}

export function fromDMS(dms: number): number {
  const sign = dms < 0 ? -1 : 1;
  const abs = Math.abs(dms);
  const d = Math.floor(abs);
  const rem1 = (abs - d) * 100;
  const m = Math.floor(rem1 + 1e-9);
  const s = (rem1 - m) * 100;
  return sign * (d + m / 60 + s / 3600);
}

export type BinaryOp = '+' | '−' | '×' | '÷' | 'mod' | '^' | 'yroot' | 'logy';

export function applyBinaryOp(a: number, op: BinaryOp, b: number): number | string {
  switch (op) {
    case '+':
      return cleanNumber(a + b);
    case '−':
      return cleanNumber(a - b);
    case '×':
      return cleanNumber(a * b);
    case '÷':
      if (b === 0) return a === 0 ? 'Result is undefined' : 'Cannot divide by zero';
      return cleanNumber(a / b);
    case 'mod':
      if (b === 0) return 'Result is undefined';
      return cleanNumber(a % b);
    case '^': {
      const r = Math.pow(a, b);
      if (Number.isNaN(r)) return 'Invalid input';
      if (!Number.isFinite(r)) return 'Overflow';
      return cleanNumber(r);
    }
    case 'yroot': {
      if (b === 0) return 'Invalid input';
      if (a < 0 && Math.abs(b % 2) === 1) {
        return cleanNumber(-Math.pow(-a, 1 / b));
      }
      const r = Math.pow(a, 1 / b);
      if (Number.isNaN(r)) return 'Invalid input';
      return cleanNumber(r);
    }
    case 'logy': {
      if (a <= 0 || b <= 0 || b === 1) return 'Invalid input';
      const r = Math.log(a) / Math.log(b);
      if (!Number.isFinite(r)) return 'Invalid input';
      return cleanNumber(r);
    }
  }
}

export type SciToken =
  | { type: 'num'; value: number; label?: string }
  | { type: 'op'; op: BinaryOp }
  | { type: 'lparen' }
  | { type: 'rparen' };

function precedence(op: BinaryOp): number {
  if (op === '+' || op === '−') return 1;
  if (op === '×' || op === '÷' || op === 'mod') return 2;
  return 3; // ^, yroot, logy
}

// Shunting-yard evaluator for Scientific Mode with proper precedence & parentheses
export function evaluateSciTokens(tokens: SciToken[]): number | string {
  const output: (number | BinaryOp)[] = [];
  const ops: (BinaryOp | '(')[] = [];

  for (const tok of tokens) {
    if (tok.type === 'num') {
      output.push(tok.value);
    } else if (tok.type === 'lparen') {
      ops.push('(');
    } else if (tok.type === 'rparen') {
      while (ops.length > 0 && ops[ops.length - 1] !== '(') {
        output.push(ops.pop() as BinaryOp);
      }
      if (ops[ops.length - 1] === '(') ops.pop();
    } else if (tok.type === 'op') {
      const isRightAssoc = tok.op === '^';
      while (ops.length > 0) {
        const top = ops[ops.length - 1];
        if (top === '(') break;
        const pTop = precedence(top);
        const pCur = precedence(tok.op);
        if (pTop > pCur || (pTop === pCur && !isRightAssoc)) {
          output.push(ops.pop() as BinaryOp);
        } else {
          break;
        }
      }
      ops.push(tok.op);
    }
  }

  while (ops.length > 0) {
    const top = ops.pop()!;
    if (top !== '(') output.push(top);
  }

  const stack: number[] = [];
  for (const item of output) {
    if (typeof item === 'number') {
      stack.push(item);
    } else {
      const b = stack.pop();
      const a = stack.pop();
      if (a === undefined || b === undefined) return 'Invalid input';
      const res = applyBinaryOp(a, item, b);
      if (typeof res === 'string') return res;
      stack.push(res);
    }
  }

  if (stack.length === 0) return 0;
  const final = stack[stack.length - 1];
  if (!Number.isFinite(final)) return 'Overflow';
  return cleanNumber(final);
}

export function formatOpSymbol(op: BinaryOp): string {
  if (op === '^') return '^';
  if (op === 'yroot') return 'yroot';
  if (op === 'logy') return 'log base';
  return op;
}

export function tokensToExprString(tokens: SciToken[]): string {
  return tokens
    .map((t) => {
      if (t.type === 'num') return t.label ?? String(cleanNumber(t.value));
      if (t.type === 'lparen') return '(';
      if (t.type === 'rparen') return ')';
      return ` ${formatOpSymbol(t.op)} `;
    })
    .join('')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')');
}
