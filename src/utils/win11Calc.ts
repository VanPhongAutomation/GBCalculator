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

// ============================================================
// SAFE RECURSIVE-DESCENT KEYBOARD EXPRESSION EVALUATOR
// Supports: + - * / ^ ( ) [ ] unary +/-, postfix %, implicit multiply 2(3+4),
// constants (pi, e), and functions (sqrt, abs, sin, cos, tan, log, ln, floor, ceil)
// ============================================================

type ExprToken =
  | { type: 'num'; value: number }
  | { type: 'id'; name: string }
  | { type: 'op'; op: '+' | '-' | '*' | '/' | '^' | '%' }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'comma' };

function tokenizeExpression(raw: string): ExprToken[] | null {
  // Normalize common Unicode math symbols & spaces
  const s = raw
    .replace(/,/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/[−–—]/g, '-')
    .replace(/π/g, 'pi')
    .replace(/\[/g, '(')
    .replace(/\]/g, ')');

  const tokens: ExprToken[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    // Number literal (supports decimals & scientific notation like 1.5e-3)
    if (/[0-9.]/.test(ch)) {
      let start = i;
      let sawDot = false;
      while (i < s.length && (/[0-9]/.test(s[i]) || (s[i] === '.' && !sawDot))) {
        if (s[i] === '.') sawDot = true;
        i++;
      }
      if (i < s.length && (s[i] === 'e' || s[i] === 'E')) {
        const expStart = i;
        let j = i + 1;
        if (j < s.length && (s[j] === '+' || s[j] === '-')) j++;
        let hasDigits = false;
        while (j < s.length && /[0-9]/.test(s[j])) {
          hasDigits = true;
          j++;
        }
        if (hasDigits) i = j;
        else i = expStart;
      }
      const numStr = s.slice(start, i);
      const val = Number(numStr);
      if (numStr === '.' || Number.isNaN(val)) return null;
      tokens.push({ type: 'num', value: val });
      continue;
    }

    // Identifier (function name or constant)
    if (/[a-zA-Z]/.test(ch)) {
      const start = i;
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) i++;
      const name = s.slice(start, i).toLowerCase();
      if (name === 'mod') {
        tokens.push({ type: 'op', op: '%' });
      } else {
        tokens.push({ type: 'id', name });
      }
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^' || ch === '%') {
      tokens.push({ type: 'op', op: ch });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen' });
      i++;
      continue;
    }

    return null; // Unknown character
  }

  // Insert implicit multiplication: e.g. 2(3+4), (2+3)(4+5), 2pi, )2
  const expanded: ExprToken[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = expanded[expanded.length - 1];
    if (prev) {
      const prevEndsAtom =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'id' && (prev.name === 'pi' || prev.name === 'e'));
      const curStartsAtom = cur.type === 'lparen' || cur.type === 'id' || cur.type === 'num';
      if (prevEndsAtom && curStartsAtom) {
        expanded.push({ type: 'op', op: '*' });
      }
    }
    expanded.push(cur);
  }

  return expanded;
}

export function evaluateExpressionString(
  raw: string,
  angleUnit: AngleUnit = 'DEG'
): { value: number; error: null } | { value: null; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null, error: 'Empty' };

  const tokens = tokenizeExpression(trimmed);
  if (!tokens || tokens.length === 0) {
    return { value: null, error: 'Invalid syntax' };
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseAddSub = (): number | string => {
    let left = parseMulDiv();
    if (typeof left === 'string') return left;
    while (peek()?.type === 'op' && (peek() as { op: string }).op.match(/^[+-]$/)) {
      const op = (consume() as { type: 'op'; op: '+' | '-' }).op;
      const right = parseMulDiv();
      if (typeof right === 'string') return right;
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseMulDiv = (): number | string => {
    let left = parseUnary();
    if (typeof left === 'string') return left;
    while (peek()?.type === 'op' && (peek() as { op: string }).op.match(/^[*\/%]$/)) {
      const op = (consume() as { type: 'op'; op: '*' | '/' | '%' }).op;
      // Handle trailing postfix '%' like "50%" when not followed by a primary operand
      if (op === '%') {
        const next = peek();
        const isBinaryMod =
          next &&
          (next.type === 'num' ||
            next.type === 'id' ||
            next.type === 'lparen' ||
            (next.type === 'op' && (next.op === '+' || next.op === '-')));
        if (!isBinaryMod) {
          left = left / 100;
          continue;
        }
      }
      const right = parseUnary();
      if (typeof right === 'string') return right;
      if (op === '*') left = left * right;
      else if (op === '/') {
        if (right === 0) return left === 0 ? 'Result is undefined' : 'Cannot divide by zero';
        left = left / right;
      } else {
        if (right === 0) return 'Result is undefined';
        left = left % right;
      }
    }
    return left;
  };

  const parseUnary = (): number | string => {
    const tok = peek();
    if (tok?.type === 'op' && (tok.op === '+' || tok.op === '-')) {
      consume();
      const val = parseUnary();
      if (typeof val === 'string') return val;
      return tok.op === '-' ? -val : val;
    }
    return parsePower();
  };

  const parsePower = (): number | string => {
    const base = parsePrimary();
    if (typeof base === 'string') return base;
    if (peek()?.type === 'op' && (peek() as { op: string }).op === '^') {
      consume();
      const exp = parseUnary(); // right-associative: 2^3^2 = 512, 2^-3 = 0.125
      if (typeof exp === 'string') return exp;
      const r = Math.pow(base, exp);
      if (Number.isNaN(r)) return 'Invalid input';
      if (!Number.isFinite(r)) return 'Overflow';
      return r;
    }
    return base;
  };

  const parsePrimary = (): number | string => {
    const tok = peek();
    if (!tok) return 'Invalid syntax';

    if (tok.type === 'num') {
      consume();
      return tok.value;
    }

    if (tok.type === 'lparen') {
      consume();
      const inner = parseAddSub();
      if (typeof inner === 'string') return inner;
      if (peek()?.type !== 'rparen') return 'Missing )';
      consume();
      return inner;
    }

    if (tok.type === 'id') {
      consume();
      if (tok.name === 'pi') return Math.PI;
      if (tok.name === 'e') return Math.E;

      // Function call: fn(expr)
      if (peek()?.type !== 'lparen') return `Unknown token: ${tok.name}`;
      consume();
      const arg = parseAddSub();
      if (typeof arg === 'string') return arg;
      if (peek()?.type !== 'rparen') return 'Missing )';
      consume();

      switch (tok.name) {
        case 'sqrt':
          return arg < 0 ? 'Invalid input' : Math.sqrt(arg);
        case 'cbrt':
          return Math.cbrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'floor':
          return Math.floor(arg);
        case 'ceil':
          return Math.ceil(arg);
        case 'round':
          return Math.round(arg);
        case 'log':
        case 'log10':
          return arg <= 0 ? 'Invalid input' : Math.log10(arg);
        case 'ln':
          return arg <= 0 ? 'Invalid input' : Math.log(arg);
        case 'exp':
          return Math.exp(arg);
        case 'sin': {
          const v = Math.sin(toRadians(arg, angleUnit));
          return Math.abs(v) < 1e-15 ? 0 : v;
        }
        case 'cos': {
          const v = Math.cos(toRadians(arg, angleUnit));
          return Math.abs(v) < 1e-15 ? 0 : v;
        }
        case 'tan': {
          const r = toRadians(arg, angleUnit);
          if (Math.abs(Math.cos(r)) < 1e-15) return 'Invalid input';
          return Math.tan(r);
        }
        default:
          return `Unknown function: ${tok.name}`;
      }
    }

    return 'Invalid syntax';
  };

  const res = parseAddSub();
  if (typeof res === 'string') return { value: null, error: res };
  if (pos !== tokens.length) return { value: null, error: 'Invalid syntax' };
  if (!Number.isFinite(res)) return { value: null, error: 'Overflow' };
  return { value: cleanNumber(res), error: null };
}
