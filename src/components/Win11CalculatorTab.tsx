import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Delete,
  History,
  Trash2,
  ChevronDown,
  X,
  Keyboard,
} from 'lucide-react';
import {
  applyBinaryOp,
  cleanNumber,
  evaluateExpressionString,
  evaluateSciTokens,
  factorial,
  formatCalcDisplay,
  formatOpSymbol,
  fromDMS,
  fromRadians,
  toDMS,
  toRadians,
  tokensToExprString,
  type AngleUnit,
  type BinaryOp,
  type CalcMode,
  type HistoryItem,
  type MemoryItem,
  type SciToken,
} from '../utils/win11Calc';
import { useI18n } from '../i18n/I18nContext';
import './Win11Calculator.css';

const ERRORS = new Set([
  'Cannot divide by zero',
  'Invalid input',
  'Overflow',
  'Result is undefined',
]);

export const Win11CalculatorTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';
  const [mode, setMode] = useState<CalcMode>('standard');
  const [angleUnit, setAngleUnit] = useState<AngleUnit>('DEG');
  const [forceFE, setForceFE] = useState<boolean>(false);
  const [secondFn, setSecondFn] = useState<boolean>(false);
  const [trigSecond, setTrigSecond] = useState<boolean>(false);
  const [trigHyp, setTrigHyp] = useState<boolean>(false);
  const [openPopover, setOpenPopover] = useState<'trig' | 'fn' | null>(null);

  // Core display & expression state
  const [display, setDisplay] = useState<string>('0');
  const [exprLine, setExprLine] = useState<string>('');
  const [resetOnNextDigit, setResetOnNextDigit] = useState<boolean>(false);
  const [justEvaluated, setJustEvaluated] = useState<boolean>(false);

  // Standard mode accumulator
  const [stdAcc, setStdAcc] = useState<number | null>(null);
  const [stdOp, setStdOp] = useState<BinaryOp | null>(null);
  const [lastRepeat, setLastRepeat] = useState<{ op: BinaryOp; rhs: number } | null>(null);

  // Scientific mode expression token stream
  const [sciTokens, setSciTokens] = useState<SciToken[]>([]);
  const [openParens, setOpenParens] = useState<number>(0);

  // Quick keyboard expression bar state
  const [quickExpr, setQuickExpr] = useState<string>('');

  // History & Memory
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [memory, setMemory] = useState<MemoryItem[]>([]);
  const [sideTab, setSideTab] = useState<'history' | 'memory'>('history');
  const [mobileSheetOpen, setMobileSheetOpen] = useState<boolean>(false);

  const quickEval = useMemo(() => {
    if (!quickExpr.trim()) return null;
    return evaluateExpressionString(quickExpr, angleUnit);
  }, [quickExpr, angleUnit]);

  const handleQuickExprSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = quickExpr.trim();
    if (!trimmed) return;
    const evaluated = evaluateExpressionString(trimmed, angleUnit);
    if (evaluated.error !== null) {
      setExprLine(trimmed);
      setDisplay(
        ERRORS.has(evaluated.error) ? evaluated.error : 'Invalid input'
      );
      setResetOnNextDigit(true);
      setJustEvaluated(true);
      return;
    }

    const prettyExpr = `${trimmed} =`;
    setExprLine(prettyExpr);
    setDisplay(String(evaluated.value));
    pushHistory(prettyExpr, evaluated.value);
    setStdAcc(null);
    setStdOp(null);
    setSciTokens([]);
    setOpenParens(0);
    setResetOnNextDigit(true);
    setJustEvaluated(true);
  };

  const isError = ERRORS.has(display);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutsideClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const currentVal = (): number => {
    const v = Number(display);
    return Number.isFinite(v) ? v : 0;
  };

  const pushHistory = (expression: string, resultNum: number) => {
    const resStr = String(cleanNumber(resultNum));
    setHistory((prev) => [
      {
        id: `${Date.now()}-${Math.random()}`,
        expression,
        result: formatCalcDisplay(resStr, forceFE),
        numericValue: cleanNumber(resultNum),
      },
      ...prev.slice(0, 49),
    ]);
  };

  const clearAll = () => {
    setDisplay('0');
    setExprLine('');
    setResetOnNextDigit(false);
    setJustEvaluated(false);
    setStdAcc(null);
    setStdOp(null);
    setLastRepeat(null);
    setSciTokens([]);
    setOpenParens(0);
  };

  const clearEntry = () => {
    if (isError || justEvaluated) {
      clearAll();
      return;
    }
    setDisplay('0');
    setResetOnNextDigit(false);
  };

  const inputDigit = (d: string) => {
    if (isError) {
      clearAll();
      setDisplay(d);
      return;
    }
    if (justEvaluated) {
      setExprLine('');
      setJustEvaluated(false);
      setSciTokens([]);
      setOpenParens(0);
      setStdAcc(null);
      setStdOp(null);
      setDisplay(d);
      setResetOnNextDigit(false);
      return;
    }
    if (resetOnNextDigit || display === '0') {
      setDisplay(d);
      setResetOnNextDigit(false);
    } else if (display.replace(/[-.]/g, '').length < 16) {
      setDisplay(display + d);
    }
  };

  const inputDecimal = () => {
    if (isError || justEvaluated) {
      clearAll();
      setDisplay('0.');
      return;
    }
    if (resetOnNextDigit) {
      setDisplay('0.');
      setResetOnNextDigit(false);
      return;
    }
    if (!display.includes('.') && !display.includes('e')) {
      setDisplay(display + '.');
    }
  };

  const backspace = () => {
    if (isError) {
      clearAll();
      return;
    }
    if (resetOnNextDigit || justEvaluated) return;
    if (display.length <= 1 || (display.length === 2 && display.startsWith('-'))) {
      setDisplay('0');
    } else {
      setDisplay(display.slice(0, -1));
    }
  };

  const negate = () => {
    if (isError) return;
    if (display === '0') return;
    setDisplay(display.startsWith('-') ? display.slice(1) : '-' + display);
  };

  const inputConstant = (val: number) => {
    if (isError || justEvaluated) {
      setExprLine('');
      setJustEvaluated(false);
      setSciTokens([]);
      setOpenParens(0);
    }
    setDisplay(String(cleanNumber(val)));
    setResetOnNextDigit(true);
  };

  // Binary operator handling (differs cleanly between Standard & Scientific!)
  const handleBinaryOp = (op: BinaryOp) => {
    if (isError) return;
    const cur = currentVal();

    if (mode === 'standard') {
      if (stdAcc !== null && stdOp !== null && !resetOnNextDigit) {
        const res = applyBinaryOp(stdAcc, stdOp, cur);
        if (typeof res === 'string') {
          setDisplay(res);
          setStdAcc(null);
          setStdOp(null);
          return;
        }
        setStdAcc(res);
        setStdOp(op);
        setDisplay(String(res));
        setExprLine(`${formatCalcDisplay(String(res), forceFE)} ${formatOpSymbol(op)}`);
      } else {
        setStdAcc(cur);
        setStdOp(op);
        setExprLine(`${formatCalcDisplay(String(cur), forceFE)} ${formatOpSymbol(op)}`);
      }
      setResetOnNextDigit(true);
      setJustEvaluated(false);
      return;
    }

    // Scientific Mode: build token list with precedence
    let nextTokens = justEvaluated ? [] : sciTokens.slice();
    const lastTok = nextTokens[nextTokens.length - 1];

    if (resetOnNextDigit && lastTok && lastTok.type === 'op') {
      nextTokens[nextTokens.length - 1] = { type: 'op', op };
    } else if (lastTok && lastTok.type === 'rparen') {
      nextTokens.push({ type: 'op', op });
    } else {
      nextTokens.push({ type: 'num', value: cur });
      nextTokens.push({ type: 'op', op });
    }

    setSciTokens(nextTokens);
    setExprLine(tokensToExprString(nextTokens));
    setResetOnNextDigit(true);
    setJustEvaluated(false);
  };

  const handleEquals = () => {
    if (isError) {
      clearAll();
      return;
    }

    const cur = currentVal();

    if (mode === 'standard') {
      if (stdOp !== null && stdAcc !== null) {
        const res = applyBinaryOp(stdAcc, stdOp, cur);
        const fullExpr = `${formatCalcDisplay(String(stdAcc), forceFE)} ${formatOpSymbol(
          stdOp
        )} ${formatCalcDisplay(String(cur), forceFE)} =`;
        setExprLine(fullExpr);
        if (typeof res === 'string') {
          setDisplay(res);
        } else {
          setDisplay(String(res));
          pushHistory(fullExpr, res);
          setLastRepeat({ op: stdOp, rhs: cur });
        }
        setStdAcc(null);
        setStdOp(null);
        setResetOnNextDigit(true);
        setJustEvaluated(true);
      } else if (justEvaluated && lastRepeat) {
        const res = applyBinaryOp(cur, lastRepeat.op, lastRepeat.rhs);
        const fullExpr = `${formatCalcDisplay(String(cur), forceFE)} ${formatOpSymbol(
          lastRepeat.op
        )} ${formatCalcDisplay(String(lastRepeat.rhs), forceFE)} =`;
        setExprLine(fullExpr);
        if (typeof res === 'string') {
          setDisplay(res);
        } else {
          setDisplay(String(res));
          pushHistory(fullExpr, res);
        }
        setResetOnNextDigit(true);
      } else {
        const fullExpr = `${formatCalcDisplay(String(cur), forceFE)} =`;
        setExprLine(fullExpr);
        setResetOnNextDigit(true);
        setJustEvaluated(true);
      }
      return;
    }

    // Scientific Mode evaluation
    let evalTokens = sciTokens.slice();
    const lastTok = evalTokens[evalTokens.length - 1];

    if (evalTokens.length === 0) {
      if (justEvaluated && lastRepeat) {
        const res = applyBinaryOp(cur, lastRepeat.op, lastRepeat.rhs);
        const fullExpr = `${formatCalcDisplay(String(cur), forceFE)} ${formatOpSymbol(
          lastRepeat.op
        )} ${formatCalcDisplay(String(lastRepeat.rhs), forceFE)} =`;
        setExprLine(fullExpr);
        if (typeof res === 'string') {
          setDisplay(res);
        } else {
          setDisplay(String(res));
          pushHistory(fullExpr, res);
        }
        return;
      }
      setExprLine(`${formatCalcDisplay(String(cur), forceFE)} =`);
      setJustEvaluated(true);
      setResetOnNextDigit(true);
      return;
    }

    if (!lastTok || lastTok.type === 'op' || lastTok.type === 'lparen') {
      evalTokens.push({ type: 'num', value: cur });
    }
    // Auto-close any open parentheses like Windows 11 Calculator
    for (let i = 0; i < openParens; i++) {
      evalTokens.push({ type: 'rparen' });
    }

    // Track last binary op for repeat '='
    if (evalTokens.length >= 2) {
      const maybeRhs = evalTokens[evalTokens.length - 1];
      const maybeOp = evalTokens[evalTokens.length - 2];
      if (maybeRhs.type === 'num' && maybeOp.type === 'op') {
        setLastRepeat({ op: maybeOp.op, rhs: maybeRhs.value });
      }
    }

    const fullExpr = `${tokensToExprString(evalTokens)} =`;
    const res = evaluateSciTokens(evalTokens);
    setExprLine(fullExpr);
    setSciTokens([]);
    setOpenParens(0);
    setResetOnNextDigit(true);
    setJustEvaluated(true);

    if (typeof res === 'string') {
      setDisplay(res);
    } else {
      setDisplay(String(res));
      pushHistory(fullExpr, res);
    }
  };

  // Percent key (exact Windows 11 Standard behavior)
  const handlePercent = () => {
    if (isError) return;
    const cur = currentVal();
    if (stdAcc === null || stdOp === null) {
      setDisplay('0');
      setExprLine('0');
      setResetOnNextDigit(true);
      return;
    }
    const pctVal =
      stdOp === '+' || stdOp === '−' ? cleanNumber((stdAcc * cur) / 100) : cleanNumber(cur / 100);
    setDisplay(String(pctVal));
    setExprLine(
      `${formatCalcDisplay(String(stdAcc), forceFE)} ${formatOpSymbol(stdOp)} ${formatCalcDisplay(
        String(pctVal),
        forceFE
      )}`
    );
    setResetOnNextDigit(true);
  };

  // Unary scientific / standard functions
  const applyUnary = (
    fnName: string,
    compute: (x: number) => number | string
  ) => {
    if (isError) return;
    const cur = currentVal();
    const res = compute(cur);
    const label = `${fnName}(${formatCalcDisplay(String(cur), forceFE)})`;

    if (typeof res === 'string') {
      setDisplay(res);
      setExprLine(label);
      return;
    }
    if (!Number.isFinite(res) || Number.isNaN(res)) {
      setDisplay('Invalid input');
      setExprLine(label);
      return;
    }

    const cleaned = cleanNumber(res);
    setDisplay(String(cleaned));
    if (mode === 'standard') {
      if (stdAcc !== null && stdOp !== null) {
        setExprLine(
          `${formatCalcDisplay(String(stdAcc), forceFE)} ${formatOpSymbol(stdOp)} ${label}`
        );
      } else {
        setExprLine(label);
      }
    } else {
      const prefix = sciTokens.length > 0 ? `${tokensToExprString(sciTokens)} ` : '';
      setExprLine(`${prefix}${label}`);
    }
    setResetOnNextDigit(true);
    setOpenPopover(null);
  };

  // Parentheses (Scientific)
  const handleOpenParen = () => {
    if (isError) clearAll();
    const nextTokens = justEvaluated ? [] : sciTokens.slice();
    const lastTok = nextTokens[nextTokens.length - 1];
    if (lastTok && (lastTok.type === 'rparen' || lastTok.type === 'num')) {
      nextTokens.push({ type: 'op', op: '×' });
    }
    nextTokens.push({ type: 'lparen' });
    setSciTokens(nextTokens);
    setOpenParens((p) => p + 1);
    setExprLine(tokensToExprString(nextTokens));
    setDisplay('0');
    setResetOnNextDigit(true);
    setJustEvaluated(false);
  };

  const handleCloseParen = () => {
    if (isError || openParens <= 0) return;
    const nextTokens = sciTokens.slice();
    const lastTok = nextTokens[nextTokens.length - 1];
    if (!lastTok || lastTok.type === 'op' || lastTok.type === 'lparen') {
      nextTokens.push({ type: 'num', value: currentVal() });
    }
    nextTokens.push({ type: 'rparen' });
    setSciTokens(nextTokens);
    setOpenParens((p) => Math.max(0, p - 1));
    setExprLine(tokensToExprString(nextTokens));
    setResetOnNextDigit(true);
  };

  // Trig helper
  const runTrig = (base: 'sin' | 'cos' | 'tan' | 'sec' | 'csc' | 'cot') => {
    const inv = trigSecond;
    const hyp = trigHyp;
    const label = `${base}${hyp ? 'h' : ''}${inv ? '⁻¹' : ''}`;

    applyUnary(label, (x) => {
      if (!inv && !hyp) {
        const r = toRadians(x, angleUnit);
        if (base === 'sin') return Math.abs(Math.sin(r)) < 1e-15 ? 0 : Math.sin(r);
        if (base === 'cos') return Math.abs(Math.cos(r)) < 1e-15 ? 0 : Math.cos(r);
        if (base === 'tan') {
          if (Math.abs(Math.cos(r)) < 1e-15) return 'Invalid input';
          return Math.tan(r);
        }
        if (base === 'sec') {
          if (Math.abs(Math.cos(r)) < 1e-15) return 'Invalid input';
          return 1 / Math.cos(r);
        }
        if (base === 'csc') {
          if (Math.abs(Math.sin(r)) < 1e-15) return 'Invalid input';
          return 1 / Math.sin(r);
        }
        if (Math.abs(Math.sin(r)) < 1e-15) return 'Invalid input';
        return Math.cos(r) / Math.sin(r);
      }

      if (inv && !hyp) {
        let rad = Number.NaN;
        if (base === 'sin') rad = Math.asin(x);
        else if (base === 'cos') rad = Math.acos(x);
        else if (base === 'tan') rad = Math.atan(x);
        else if (base === 'sec') rad = Math.acos(1 / x);
        else if (base === 'csc') rad = Math.asin(1 / x);
        else rad = Math.atan(1 / x);
        if (Number.isNaN(rad)) return 'Invalid input';
        return fromRadians(rad, angleUnit);
      }

      if (!inv && hyp) {
        if (base === 'sin') return Math.sinh(x);
        if (base === 'cos') return Math.cosh(x);
        if (base === 'tan') return Math.tanh(x);
        if (base === 'sec') return 1 / Math.cosh(x);
        if (base === 'csc') return x === 0 ? 'Invalid input' : 1 / Math.sinh(x);
        return x === 0 ? 'Invalid input' : Math.cosh(x) / Math.sinh(x);
      }

      // inv && hyp
      if (base === 'sin') return Math.asinh(x);
      if (base === 'cos') return Math.acosh(x);
      if (base === 'tan') return Math.atanh(x);
      if (base === 'sec') return Math.acosh(1 / x);
      if (base === 'csc') return x === 0 ? 'Invalid input' : Math.asinh(1 / x);
      return Math.atanh(1 / x);
    });
  };

  // Memory operations (Win11 multi-slot stack)
  const memStore = () => {
    if (isError) return;
    setMemory((prev) => [{ id: `${Date.now()}-${Math.random()}`, value: currentVal() }, ...prev]);
    setResetOnNextDigit(true);
  };

  const memClearAll = () => setMemory([]);

  const memRecall = () => {
    if (memory.length === 0) return;
    setDisplay(String(cleanNumber(memory[0].value)));
    setResetOnNextDigit(true);
  };

  const memAddTop = (deltaSign: 1 | -1) => {
    if (isError) return;
    const val = currentVal() * deltaSign;
    setMemory((prev) => {
      if (prev.length === 0) {
        return [{ id: `${Date.now()}`, value: cleanNumber(val) }];
      }
      const next = prev.slice();
      next[0] = { ...next[0], value: cleanNumber(next[0].value + val) };
      return next;
    });
    setResetOnNextDigit(true);
  };

  const memItemUpdate = (id: string, action: 'clear' | 'add' | 'sub') => {
    if (action === 'clear') {
      setMemory((prev) => prev.filter((m) => m.id !== id));
      return;
    }
    const cur = currentVal();
    setMemory((prev) =>
      prev.map((m) =>
        m.id === id
          ? { ...m, value: cleanNumber(m.value + (action === 'add' ? cur : -cur)) }
          : m
      )
    );
  };

  // Keyboard support matching Windows 11 Calculator
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        inputDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        inputDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        handleBinaryOp('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleBinaryOp('−');
      } else if (e.key === '*') {
        e.preventDefault();
        handleBinaryOp('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleBinaryOp('÷');
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearAll();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        clearEntry();
      } else if (e.key === '%' && mode === 'standard') {
        e.preventDefault();
        handlePercent();
      } else if (e.key === 'F9') {
        e.preventDefault();
        negate();
      } else if (e.key === '(' && mode === 'scientific') {
        e.preventDefault();
        handleOpenParen();
      } else if (e.key === ')' && mode === 'scientific') {
        e.preventDefault();
        handleCloseParen();
      } else if (e.key === '^' && mode === 'scientific') {
        e.preventDefault();
        handleBinaryOp('^');
      } else if (e.key.toLowerCase() === 'q') {
        e.preventDefault();
        applyUnary('sqr', (x) => x * x);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        applyUnary('1/', (x) => (x === 0 ? 'Cannot divide by zero' : 1 / x));
      } else if (e.key === '@') {
        e.preventDefault();
        applyUnary('√', (x) => (x < 0 ? 'Invalid input' : Math.sqrt(x)));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const rawFormatted = formatCalcDisplay(display, forceFE);
  const formattedDisplay = vi
    ? rawFormatted === 'Cannot divide by zero'
      ? 'Không thể chia cho 0'
      : rawFormatted === 'Invalid input'
        ? 'Đầu vào không hợp lệ'
        : rawFormatted === 'Overflow'
          ? 'Tràn số'
          : rawFormatted === 'Result is undefined'
            ? 'Kết quả không xác định'
            : rawFormatted
    : rawFormatted;
  const displaySizeClass =
    formattedDisplay.length > 16 ? 'size-sm' : formattedDisplay.length > 11 ? 'size-md' : '';

  const sidePanelContent = (
    <>
      <div className="win11-side-tabs">
        <button
          type="button"
          className={`win11-side-tab${sideTab === 'history' ? ' active' : ''}`}
          onClick={() => setSideTab('history')}
        >
          {vi ? 'Lịch sử' : 'History'}
        </button>
        <button
          type="button"
          className={`win11-side-tab${sideTab === 'memory' ? ' active' : ''}`}
          onClick={() => setSideTab('memory')}
        >
          {vi ? 'Bộ nhớ' : 'Memory'}
        </button>
      </div>

      <div className="win11-side-body">
        {sideTab === 'history' ? (
          history.length === 0 ? (
            <div className="win11-side-empty">
              {vi ? 'Chưa có lịch sử tính toán.' : "There's no history yet."}
            </div>
          ) : (
            history.map((item) => (
              <button
                key={item.id}
                type="button"
                className="win11-hist-item"
                onClick={() => {
                  setDisplay(String(item.numericValue));
                  setExprLine(item.expression);
                  setResetOnNextDigit(true);
                  setMobileSheetOpen(false);
                }}
              >
                <div className="win11-hist-expr">{item.expression}</div>
                <div className="win11-hist-res">{item.result}</div>
              </button>
            ))
          )
        ) : memory.length === 0 ? (
          <div className="win11-side-empty">
            {vi ? 'Chưa có giá trị nào trong bộ nhớ.' : "There's nothing saved in memory."}
          </div>
        ) : (
          memory.map((m) => (
            <div key={m.id} className="win11-mem-item">
              <div
                className="win11-mem-val"
                onClick={() => {
                  setDisplay(String(m.value));
                  setResetOnNextDigit(true);
                  setMobileSheetOpen(false);
                }}
              >
                {formatCalcDisplay(String(m.value), forceFE)}
              </div>
              <div className="win11-mem-actions">
                <button
                  type="button"
                  className="win11-mem-mini"
                  onClick={() => memItemUpdate(m.id, 'clear')}
                >
                  MC
                </button>
                <button
                  type="button"
                  className="win11-mem-mini"
                  onClick={() => memItemUpdate(m.id, 'add')}
                >
                  M+
                </button>
                <button
                  type="button"
                  className="win11-mem-mini"
                  onClick={() => memItemUpdate(m.id, 'sub')}
                >
                  M-
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {((sideTab === 'history' && history.length > 0) ||
        (sideTab === 'memory' && memory.length > 0)) && (
        <div className="win11-side-footer">
          <button
            type="button"
            className="win11-icon-btn"
            onClick={() => (sideTab === 'history' ? setHistory([]) : memClearAll())}
            title={
              vi
                ? sideTab === 'history'
                  ? 'Xóa toàn bộ lịch sử'
                  : 'Xóa toàn bộ bộ nhớ'
                : sideTab === 'history'
                  ? 'Clear all history'
                  : 'Clear all memory'
            }
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="win11-wrapper">
      <div className="win11-window" role="application" aria-label="Windows 11 Calculator">
        {/* Main Calculator Column */}
        <div className="win11-main">
          <div className="win11-topbar">
            <div className="win11-mode-left">
              <span className="win11-mode-title">
                {mode === 'standard'
                  ? vi
                    ? 'Tiêu chuẩn'
                    : 'Standard'
                  : vi
                    ? 'Khoa học'
                    : 'Scientific'}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <div className="win11-mode-pills">
                <button
                  type="button"
                  className={`win11-mode-pill${mode === 'standard' ? ' active' : ''}`}
                  onClick={() => {
                    setMode('standard');
                    setOpenPopover(null);
                  }}
                >
                  {vi ? 'Tiêu chuẩn' : 'Standard'}
                </button>
                <button
                  type="button"
                  className={`win11-mode-pill${mode === 'scientific' ? ' active' : ''}`}
                  onClick={() => setMode('scientific')}
                >
                  {vi ? 'Khoa học' : 'Scientific'}
                </button>
              </div>

              <button
                type="button"
                className="win11-icon-btn win11-mobile-only"
                onClick={() => setMobileSheetOpen((v) => !v)}
                title={vi ? 'Lịch sử & Bộ nhớ' : 'History & Memory'}
              >
                {mobileSheetOpen ? <X size={18} /> : <History size={18} />}
              </button>
            </div>
          </div>

          {/* Numeric Display */}
          <div className="win11-display">
            <div className="win11-expr" data-testid="calc-expr">
              {exprLine}
            </div>
            <div className={`win11-value ${displaySizeClass}`} data-testid="calc-display">
              {formattedDisplay}
            </div>
          </div>

          {/* Quick Keyboard Formula Input Bar */}
          <form className="win11-quick-form" onSubmit={handleQuickExprSubmit}>
            <div className="win11-quick-row">
              <span className="win11-quick-icon" title={vi ? 'Nhập nhanh biểu thức' : 'Quick formula input'}>
                <Keyboard size={15} />
              </span>
              <input
                type="text"
                className="win11-quick-input"
                value={quickExpr}
                onChange={(e) => setQuickExpr(e.target.value)}
                placeholder={
                  vi
                    ? 'Gõ biểu thức nhanh: (125 + 75) * 3 / 4, 2^8, sqrt(144)...'
                    : 'Type formula: (125 + 75) * 3 / 4, 2^8, sqrt(144)...'
                }
                aria-label={vi ? 'Ô nhập nhanh biểu thức toán học' : 'Quick math expression input'}
                data-testid="calc-quick-input"
                spellCheck={false}
              />
              {quickEval && quickEval.value !== null && (
                <span className="win11-quick-preview" data-testid="calc-quick-preview">
                  = {formatCalcDisplay(String(quickEval.value), forceFE)}
                </span>
              )}
              {quickEval && quickEval.error !== null && (
                <span className="win11-quick-preview err" title={quickEval.error}>
                  !
                </span>
              )}
              {quickExpr && (
                <button
                  type="button"
                  className="win11-quick-clear"
                  onClick={() => setQuickExpr('')}
                  title={vi ? 'Xóa biểu thức' : 'Clear expression'}
                  aria-label={vi ? 'Xóa biểu thức' : 'Clear expression'}
                >
                  <X size={14} />
                </button>
              )}
              <button
                type="submit"
                className="win11-quick-submit"
                data-testid="calc-quick-submit"
                title={vi ? 'Tính kết quả (Enter)' : 'Evaluate (Enter)'}
              >
                =
              </button>
            </div>
            <div className="win11-quick-hint">
              {vi
                ? 'Hỗ trợ: + - * / ^ ( ) %, sqrt(), sin(), cos(), tan(), log(), ln(), pi, e · Nhấn Enter để tính & lưu lịch sử'
                : 'Supports: + - * / ^ ( ) %, sqrt(), sin(), cos(), tan(), log(), ln(), pi, e · Press Enter to calculate & save history'}
            </div>
          </form>

          {/* Scientific Angle & F-E Strip */}
          {mode === 'scientific' && (
            <div className="win11-sci-strip">
              <button
                type="button"
                className="win11-flat-btn"
                onClick={() =>
                  setAngleUnit((u) => (u === 'DEG' ? 'RAD' : u === 'RAD' ? 'GRAD' : 'DEG'))
                }
              >
                {angleUnit}
              </button>
              <button
                type="button"
                className={`win11-flat-btn${forceFE ? ' toggled' : ''}`}
                onClick={() => setForceFE((v) => !v)}
              >
                F-E
              </button>
            </div>
          )}

          {/* Memory Bar */}
          <div className="win11-mem-bar">
            <button
              type="button"
              className="win11-flat-btn"
              disabled={memory.length === 0}
              onClick={memClearAll}
            >
              MC
            </button>
            <button
              type="button"
              className="win11-flat-btn"
              disabled={memory.length === 0}
              onClick={memRecall}
            >
              MR
            </button>
            <button type="button" className="win11-flat-btn" onClick={() => memAddTop(1)}>
              M+
            </button>
            <button type="button" className="win11-flat-btn" onClick={() => memAddTop(-1)}>
              M-
            </button>
            <button type="button" className="win11-flat-btn" onClick={memStore}>
              MS
            </button>
            <button
              type="button"
              className="win11-flat-btn"
              disabled={memory.length === 0}
              onClick={() => {
                setSideTab('memory');
                setMobileSheetOpen(true);
              }}
            >
              M▾
            </button>
          </div>

          {/* Scientific Trigonometry / Function Dropdowns */}
          {mode === 'scientific' && (
            <div className="win11-dropdown-row" ref={popoverRef}>
              <button
                type="button"
                className="win11-dropdown-trigger"
                onClick={() => setOpenPopover((p) => (p === 'trig' ? null : 'trig'))}
              >
                <span>⊿ {vi ? 'Lượng giác' : 'Trigonometry'}</span>
                <ChevronDown size={14} />
              </button>
              <button
                type="button"
                className="win11-dropdown-trigger"
                onClick={() => setOpenPopover((p) => (p === 'fn' ? null : 'fn'))}
              >
                <span>ƒ {vi ? 'Hàm' : 'Function'}</span>
                <ChevronDown size={14} />
              </button>

              {openPopover === 'trig' && (
                <div className="win11-popover">
                  <button
                    type="button"
                    className={`w11-btn${trigSecond ? ' toggled' : ''}`}
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => setTrigSecond((v) => !v)}
                  >
                    2nd
                  </button>
                  {(['sin', 'cos', 'tan'] as const).map((fn) => (
                    <button
                      key={fn}
                      type="button"
                      className="w11-btn"
                      style={{ height: 38, fontSize: 13 }}
                      onClick={() => runTrig(fn)}
                    >
                      {fn}
                      {trigHyp ? 'h' : ''}
                      {trigSecond ? '⁻¹' : ''}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`w11-btn${trigHyp ? ' toggled' : ''}`}
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => setTrigHyp((v) => !v)}
                  >
                    hyp
                  </button>
                  {(['sec', 'csc', 'cot'] as const).map((fn) => (
                    <button
                      key={fn}
                      type="button"
                      className="w11-btn"
                      style={{ height: 38, fontSize: 13 }}
                      onClick={() => runTrig(fn)}
                    >
                      {fn}
                      {trigHyp ? 'h' : ''}
                      {trigSecond ? '⁻¹' : ''}
                    </button>
                  ))}
                </div>
              )}

              {openPopover === 'fn' && (
                <div className="win11-popover fn-pop">
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => applyUnary('abs', (x) => Math.abs(x))}
                  >
                    |x|
                  </button>
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => applyUnary('floor', (x) => Math.floor(x))}
                  >
                    ⌊x⌋
                  </button>
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => applyUnary('ceil', (x) => Math.ceil(x))}
                  >
                    ⌈x⌉
                  </button>
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => {
                      inputConstant(Math.random());
                      setOpenPopover(null);
                    }}
                  >
                    rand
                  </button>
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => applyUnary('dms', toDMS)}
                  >
                    →dms
                  </button>
                  <button
                    type="button"
                    className="w11-btn"
                    style={{ height: 38, fontSize: 13 }}
                    onClick={() => applyUnary('degrees', fromDMS)}
                  >
                    →deg
                  </button>
                </div>
              )}
            </div>
          )}

          {/* KEYPAD */}
          {mode === 'standard' ? (
            <div className="win11-keypad standard">
              <button type="button" className="w11-btn" onClick={handlePercent}>
                %
              </button>
              <button type="button" className="w11-btn" onClick={clearEntry}>
                CE
              </button>
              <button type="button" className="w11-btn" onClick={clearAll}>
                C
              </button>
              <button type="button" className="w11-btn" onClick={backspace} aria-label="Backspace">
                <Delete size={18} />
              </button>

              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  applyUnary('1/', (x) => (x === 0 ? 'Cannot divide by zero' : 1 / x))
                }
              >
                ¹⁄ₓ
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() => applyUnary('sqr', (x) => x * x)}
              >
                x²
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() => applyUnary('√', (x) => (x < 0 ? 'Invalid input' : Math.sqrt(x)))}
              >
                ²√x
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('÷')}>
                ÷
              </button>

              <button type="button" className="w11-btn num" onClick={() => inputDigit('7')}>
                7
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('8')}>
                8
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('9')}>
                9
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('×')}>
                ×
              </button>

              <button type="button" className="w11-btn num" onClick={() => inputDigit('4')}>
                4
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('5')}>
                5
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('6')}>
                6
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('−')}>
                −
              </button>

              <button type="button" className="w11-btn num" onClick={() => inputDigit('1')}>
                1
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('2')}>
                2
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('3')}>
                3
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('+')}>
                +
              </button>

              <button type="button" className="w11-btn num" onClick={negate}>
                +/−
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('0')}>
                0
              </button>
              <button type="button" className="w11-btn num" onClick={inputDecimal}>
                .
              </button>
              <button type="button" className="w11-btn eq" onClick={handleEquals}>
                =
              </button>
            </div>
          ) : (
            <div className="win11-keypad scientific">
              {/* Row 1 */}
              <button
                type="button"
                className={`w11-btn${secondFn ? ' toggled' : ''}`}
                onClick={() => setSecondFn((v) => !v)}
              >
                2ⁿᵈ
              </button>
              <button type="button" className="w11-btn" onClick={() => inputConstant(Math.PI)}>
                π
              </button>
              <button type="button" className="w11-btn" onClick={() => inputConstant(Math.E)}>
                e
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={display === '0' ? clearAll : clearEntry}
              >
                {display === '0' ? 'C' : 'CE'}
              </button>
              <button type="button" className="w11-btn" onClick={backspace} aria-label="Backspace">
                <Delete size={17} />
              </button>

              {/* Row 2 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  secondFn
                    ? applyUnary('cube', (x) => x * x * x)
                    : applyUnary('sqr', (x) => x * x)
                }
              >
                {secondFn ? 'x³' : 'x²'}
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  applyUnary('1/', (x) => (x === 0 ? 'Cannot divide by zero' : 1 / x))
                }
              >
                ¹⁄ₓ
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() => applyUnary('abs', (x) => Math.abs(x))}
              >
                |x|
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() => setForceFE((v) => !v)}
              >
                exp
              </button>
              <button type="button" className="w11-btn" onClick={() => handleBinaryOp('mod')}>
                mod
              </button>

              {/* Row 3 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  secondFn
                    ? applyUnary('cuberoot', (x) => Math.cbrt(x))
                    : applyUnary('√', (x) => (x < 0 ? 'Invalid input' : Math.sqrt(x)))
                }
              >
                {secondFn ? '³√x' : '²√x'}
              </button>
              <button type="button" className="w11-btn" onClick={handleOpenParen}>
                (
                {openParens > 0 && <span className="w11-paren-badge">{openParens}</span>}
              </button>
              <button type="button" className="w11-btn" onClick={handleCloseParen}>
                )
              </button>
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  applyUnary('fact', (x) => {
                    const f = factorial(x);
                    if (Number.isNaN(f)) return 'Invalid input';
                    if (!Number.isFinite(f)) return 'Overflow';
                    return f;
                  })
                }
              >
                n!
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('÷')}>
                ÷
              </button>

              {/* Row 4 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() => handleBinaryOp(secondFn ? 'yroot' : '^')}
              >
                {secondFn ? 'ʸ√x' : 'xʸ'}
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('7')}>
                7
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('8')}>
                8
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('9')}>
                9
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('×')}>
                ×
              </button>

              {/* Row 5 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  secondFn
                    ? applyUnary('2^', (x) => Math.pow(2, x))
                    : applyUnary('10^', (x) => Math.pow(10, x))
                }
              >
                {secondFn ? '2ˣ' : '10ˣ'}
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('4')}>
                4
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('5')}>
                5
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('6')}>
                6
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('−')}>
                −
              </button>

              {/* Row 6 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  secondFn
                    ? handleBinaryOp('logy')
                    : applyUnary('log', (x) => (x <= 0 ? 'Invalid input' : Math.log10(x)))
                }
              >
                {secondFn ? 'logᵧx' : 'log'}
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('1')}>
                1
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('2')}>
                2
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('3')}>
                3
              </button>
              <button type="button" className="w11-btn op" onClick={() => handleBinaryOp('+')}>
                +
              </button>

              {/* Row 7 */}
              <button
                type="button"
                className="w11-btn"
                onClick={() =>
                  secondFn
                    ? applyUnary('e^', (x) => Math.exp(x))
                    : applyUnary('ln', (x) => (x <= 0 ? 'Invalid input' : Math.log(x)))
                }
              >
                {secondFn ? 'eˣ' : 'ln'}
              </button>
              <button type="button" className="w11-btn num" onClick={negate}>
                +/−
              </button>
              <button type="button" className="w11-btn num" onClick={() => inputDigit('0')}>
                0
              </button>
              <button type="button" className="w11-btn num" onClick={inputDecimal}>
                .
              </button>
              <button type="button" className="w11-btn eq" onClick={handleEquals}>
                =
              </button>
            </div>
          )}

          {/* Mobile History/Memory Drawer */}
          {mobileSheetOpen && <div className="win11-mobile-sheet">{sidePanelContent}</div>}
        </div>

        {/* Desktop Side Panel */}
        <aside className="win11-side">{sidePanelContent}</aside>
      </div>
    </div>
  );
};
