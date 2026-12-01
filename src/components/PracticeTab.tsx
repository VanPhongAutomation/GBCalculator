import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Dices,
  CheckCircle2,
  XCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  ArrowUpFromLine,
  Download,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  LEVELS_BY_LANG,
  generateProblem,
  getOperationGuide,
  normalizeNumericAnswer,
  type DifficultyLevel,
  type OperationType,
  type SorobanProblem,
} from '../utils/exerciseGenerator';
import {
  DEFAULT_UNIT_INDEX,
  createEmptySoroban,
  formatNumberWithCommas,
  numberStringToSoroban,
  sorobanToFormattedString,
  sorobanToRawString,
  type SorobanColumnState,
} from '../utils/sorobanMath';
import { playResetSweep } from '../utils/sound';
import { useI18n } from '../i18n/I18nContext';
import { SorobanBoard } from './SorobanBoard';
import './PracticeTab.css';

interface AttemptLog {
  expr: string;
  userAnswer: string;
  correctAnswer: string;
  ok: boolean;
}

export const PracticeTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const operations: { id: OperationType; label: string; symbol: string }[] = [
    { id: 'add', label: vi ? 'Phép Cộng' : 'Addition', symbol: '+' },
    { id: 'sub', label: vi ? 'Phép Trừ' : 'Subtraction', symbol: '−' },
    { id: 'mul', label: vi ? 'Phép Nhân' : 'Multiplication', symbol: '×' },
    { id: 'div', label: vi ? 'Phép Chia' : 'Division', symbol: '÷' },
  ];

  const levels = LEVELS_BY_LANG[lang];

  const [operation, setOperation] = useState<OperationType>('add');
  const [mode, setMode] = useState<'practice' | 'guide'>('practice');
  const [level, setLevel] = useState<DifficultyLevel>(1);

  const [problem, setProblem] = useState<SorobanProblem>(() => generateProblem('add', 1));
  const [userAnswer, setUserAnswer] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'correct' | 'wrong'>('idle');
  const [showSteps, setShowSteps] = useState<boolean>(false);

  // Stats
  const [solved, setSolved] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [logs, setLogs] = useState<AttemptLog[]>([]);

  // Integrated Soroban for solving practice exercises
  const [showSoroban, setShowSoroban] = useState<boolean>(true);
  const [practiceBoard, setPracticeBoard] = useState<SorobanColumnState[]>(() =>
    createEmptySoroban()
  );
  const [unitIndex, setUnitIndex] = useState<number>(DEFAULT_UNIT_INDEX);

  // Interactive tutorial step index
  const [demoStepIdx, setDemoStepIdx] = useState<number>(0);

  const guide = getOperationGuide(operation, lang);
  const currentDemoStep = guide.demoSteps[Math.min(demoStepIdx, guide.demoSteps.length - 1)];

  const demoBoardColumns = useMemo(() => {
    return numberStringToSoroban(currentDemoStep.boardValue, DEFAULT_UNIT_INDEX);
  }, [currentDemoStep]);

  const demoHighlightCols = useMemo(() => {
    return (currentDemoStep.highlightCols || []).map((rel) => DEFAULT_UNIT_INDEX + rel);
  }, [currentDemoStep]);

  const spawnNewProblem = (nextOp: OperationType, nextLevel: DifficultyLevel) => {
    const p = generateProblem(nextOp, nextLevel);
    setProblem(p);
    setUserAnswer('');
    setStatus('idle');
    setShowSteps(false);
    setPracticeBoard(createEmptySoroban());
  };

  const handleOperationChange = (nextOp: OperationType) => {
    setOperation(nextOp);
    setDemoStepIdx(0);
    spawnNewProblem(nextOp, level);
  };

  const handleLevelChange = (nextLevel: DifficultyLevel) => {
    setLevel(nextLevel);
    spawnNewProblem(operation, nextLevel);
  };

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userAnswer.trim()) return;

    const normalizedUser = normalizeNumericAnswer(userAnswer);
    const normalizedAns = normalizeNumericAnswer(problem.answer);
    const isCorrect = normalizedUser !== null && normalizedUser === normalizedAns;

    setStatus(isCorrect ? 'correct' : 'wrong');
    if (status === 'idle') {
      setSolved((s) => s + 1);
      if (isCorrect) {
        setCorrectCount((c) => c + 1);
        setStreak((st) => {
          const next = st + 1;
          setBestStreak((b) => Math.max(b, next));
          return next;
        });
      } else {
        setStreak(0);
      }
      setLogs((prev) => [
        {
          expr: problem.displayExpression,
          userAnswer: userAnswer.trim(),
          correctAnswer: problem.answer,
          ok: isCorrect,
        },
        ...prev.slice(0, 14),
      ]);
    }
  };

  const handlePullFromSoroban = () => {
    const raw = sorobanToRawString(practiceBoard, unitIndex);
    setUserAnswer(raw);
  };

  const handleLoadFirstOperand = () => {
    setPracticeBoard(numberStringToSoroban(problem.firstOperand, unitIndex));
    playResetSweep();
  };

  const handleClearPracticeBoard = () => {
    setPracticeBoard(createEmptySoroban());
    playResetSweep();
  };

  const accuracy = solved > 0 ? Math.round((correctCount / solved) * 100) : 0;
  const activeSteps = vi ? problem.stepsVi : problem.stepsEn;

  return (
    <div className="practice-tab">
      {/* Operation & Mode selector */}
      <div className="card practice-header-bar">
        <div
          className="op-tabs"
          role="tablist"
          aria-label={vi ? 'Chọn phép tính Soroban' : 'Select Soroban operation'}
        >
          {operations.map((op) => (
            <button
              key={op.id}
              type="button"
              role="tab"
              aria-selected={operation === op.id}
              className={`op-tab-btn${operation === op.id ? ' active' : ''}`}
              onClick={() => handleOperationChange(op.id)}
            >
              <span className="op-badge">{op.symbol}</span>
              <span>{op.label}</span>
            </button>
          ))}
        </div>

        <div className="pill-group">
          <button
            type="button"
            className={`pill-btn${mode === 'practice' ? ' active' : ''}`}
            onClick={() => setMode('practice')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Dices size={14} /> {vi ? 'Luyện tập ngẫu nhiên' : 'Random Practice'}
            </span>
          </button>
          <button
            type="button"
            className={`pill-btn${mode === 'guide' ? ' active' : ''}`}
            onClick={() => setMode('guide')}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <BookOpen size={14} /> {vi ? 'Hướng dẫn cách tính' : 'How to Calculate'}
            </span>
          </button>
        </div>
      </div>

      {mode === 'guide' ? (
        <div className="guide-layout">
          <div className="card guide-hero">
            <h2>{guide.title}</h2>
            <p>{guide.subtitle}</p>
          </div>

          <div className="guide-principles">
            {guide.principles.map((p, i) => (
              <div key={i} className="card principle-card">
                <h3>{p.heading}</h3>
                <p>{p.body}</p>
              </div>
            ))}
          </div>

          {guide.formulas && (
            <div className="formula-grid">
              {guide.formulas.map((grp, i) => (
                <div key={i} className="card formula-card">
                  <h3>{grp.group}</h3>
                  <div className="formula-list">
                    {grp.items.map((item, j) => (
                      <div key={j} className="formula-row">
                        <span className="formula-rule">{item.rule}</span>
                        <span className="formula-note">{item.note}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Interactive Step-by-Step Soroban Demo */}
          <div className="card demo-card">
            <div className="demo-header">
              <div>
                <h3 style={{ margin: 0, fontSize: 16 }}>{guide.demoTitle}</h3>
                <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                  {vi ? 'Bước' : 'Step'} {demoStepIdx + 1} / {guide.demoSteps.length} ·{' '}
                  {vi ? 'Giá trị trên bàn tính:' : 'Abacus value:'}{' '}
                  <strong className="mono">{currentDemoStep.boardValue}</strong>
                </span>
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="icon-btn"
                  disabled={demoStepIdx === 0}
                  style={{ opacity: demoStepIdx === 0 ? 0.45 : 1 }}
                  onClick={() => setDemoStepIdx((i) => Math.max(0, i - 1))}
                >
                  <ChevronLeft size={15} /> {vi ? 'Bước trước' : 'Previous'}
                </button>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() =>
                    setDemoStepIdx((i) => (i + 1 < guide.demoSteps.length ? i + 1 : 0))
                  }
                >
                  {demoStepIdx + 1 < guide.demoSteps.length ? (
                    <>
                      {vi ? 'Bước tiếp' : 'Next Step'} <ChevronRight size={15} />
                    </>
                  ) : (
                    <>
                      {vi ? 'Xem lại từ đầu' : 'Restart Demo'} <RotateCcw size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="demo-step-box">
              <div className="demo-step-title">{currentDemoStep.title}</div>
              <div className="demo-step-text">{currentDemoStep.explanation}</div>
            </div>

            <SorobanBoard
              columns={demoBoardColumns}
              onChange={() => {}}
              unitIndex={DEFAULT_UNIT_INDEX}
              highlightCols={demoHighlightCols}
              compact
              readOnly
            />
          </div>
        </div>
      ) : (
        <>
          {/* 6 Difficulty Levels */}
          <div className="level-strip">
            {levels.map((lv) => (
              <button
                key={lv.level}
                type="button"
                className={`level-card-btn${level === lv.level ? ' active' : ''}`}
                onClick={() => handleLevelChange(lv.level)}
              >
                <div className="level-name">
                  <span>{lv.name}</span>
                  {lv.isDecimal && (
                    <span className="level-tag-dec">{vi ? 'Thập phân' : 'Decimal'}</span>
                  )}
                </div>
                <div className="level-desc">{lv.shortDesc}</div>
              </button>
            ))}
          </div>

          <div className="practice-grid">
            {/* Problem Card */}
            <div className="card problem-card">
              <div className="problem-meta">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="problem-chip">
                    {operations.find((o) => o.id === operation)?.label} ·{' '}
                    {vi ? `Cấp ${level}` : `Level ${level}`}
                  </span>
                  <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {levels[level - 1].shortDesc}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => setShowSteps((v) => !v)}
                  >
                    <Lightbulb size={15} />
                    <span>
                      {showSteps
                        ? vi
                          ? 'Ẩn gợi ý'
                          : 'Hide Steps'
                        : vi
                          ? 'Xem hướng dẫn'
                          : 'Show Steps'}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => spawnNewProblem(operation, level)}
                  >
                    <Dices size={15} />
                    <span>{vi ? 'Đề mới' : 'New Problem'}</span>
                  </button>
                </div>
              </div>

              <div className="problem-display-box">
                {operation === 'add' || operation === 'sub' ? (
                  <div className="problem-ledger">
                    {problem.terms.map((t, idx) => (
                      <div key={idx} className="ledger-row">
                        <span className="ledger-sign">
                          {idx === 0 ? '' : t.sign === '-' ? '−' : '+'}
                        </span>
                        <span>{formatNumberWithCommas(t.value)}</span>
                      </div>
                    ))}
                    <div className="ledger-divider" />
                  </div>
                ) : (
                  <div className="problem-expression">{problem.displayExpression} = ?</div>
                )}
              </div>

              <form className="answer-row" onSubmit={handleCheck}>
                <input
                  type="text"
                  className="answer-input"
                  placeholder={vi ? 'Nhập kết quả của bạn...' : 'Enter your answer...'}
                  value={userAnswer}
                  onChange={(e) => setUserAnswer(e.target.value)}
                  aria-label={vi ? 'Nhập đáp án bài toán' : 'Enter problem answer'}
                />
                {showSoroban && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={handlePullFromSoroban}
                    title={
                      vi
                        ? 'Lấy giá trị hiện tại trên bàn tính Soroban điền vào ô đáp án'
                        : 'Fill answer input with current Soroban value'
                    }
                  >
                    <ArrowUpFromLine size={16} />
                    <span>{vi ? 'Lấy từ bàn tính' : 'Use Soroban'}</span>
                  </button>
                )}
                <button type="submit" className="primary-btn">
                  {vi ? 'Kiểm tra' : 'Check'}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => spawnNewProblem(operation, level)}
                >
                  <span>{vi ? 'Câu tiếp' : 'Next'}</span>
                  <ArrowRight size={15} />
                </button>
              </form>

              {status !== 'idle' && (
                <div className={`feedback-banner ${status}`}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {status === 'correct' ? (
                      <>
                        <CheckCircle2 size={18} />
                        <span>
                          {vi ? 'Chính xác! Kết quả là ' : 'Correct! The answer is '}
                          <span className="mono">{formatNumberWithCommas(problem.answer)}</span>
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle size={18} />
                        <span>
                          {vi ? 'Chưa đúng! Đáp án chính xác là ' : 'Not quite! Correct answer: '}
                          <span className="mono">{formatNumberWithCommas(problem.answer)}</span>
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => spawnNewProblem(operation, level)}
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    {vi ? 'Bài tiếp theo' : 'Next Problem'} <ArrowRight size={14} />
                  </button>
                </div>
              )}

              {showSteps && (
                <div className="steps-box">
                  <h4>{vi ? 'Các bước giải trên Soroban:' : 'Step-by-step Soroban solution:'}</h4>
                  <ol className="steps-list">
                    {activeSteps.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Stats & Recent History */}
            <div className="card stats-card">
              <div style={{ fontWeight: 700, fontSize: 15 }}>
                {vi ? 'Thống kê luyện tập' : 'Practice Stats'}
              </div>
              <div className="stats-grid">
                <div className="stat-tile">
                  <div className="stat-label">{vi ? 'Đã làm' : 'Solved'}</div>
                  <div className="stat-val">{solved}</div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">{vi ? 'Chính xác' : 'Accuracy'}</div>
                  <div className="stat-val" style={{ color: 'var(--success)' }}>
                    {accuracy}%
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">{vi ? 'Chuỗi đúng' : 'Streak'}</div>
                  <div className="stat-val" style={{ color: 'var(--accent)' }}>
                    {streak}
                  </div>
                </div>
                <div className="stat-tile">
                  <div className="stat-label">{vi ? 'Kỷ lục chuỗi' : 'Best Streak'}</div>
                  <div className="stat-val">{bestStreak}</div>
                </div>
              </div>

              <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-secondary)' }}>
                {vi ? 'Lịch sử gần đây' : 'Recent History'}
              </div>
              {logs.length === 0 ? (
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  {vi
                    ? 'Hãy giải bài đầu tiên để lưu lịch sử luyện tập.'
                    : 'Solve your first exercise to track practice history.'}
                </div>
              ) : (
                <div className="history-mini-list">
                  {logs.map((item, idx) => (
                    <div key={idx} className={`history-mini-item ${item.ok ? 'ok' : 'bad'}`}>
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.expr}
                      </span>
                      <span style={{ flexShrink: 0, fontWeight: 700 }}>
                        {item.ok
                          ? `✓ ${item.correctAnswer}`
                          : `✗ ${item.userAnswer} (${item.correctAnswer})`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Integrated 23-Column Soroban right below the exercise */}
          <div className="card integrated-soroban-box">
            <div className="integrated-soroban-bar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 14 }}>
                  {vi
                    ? 'Bàn tính Soroban thực hành (23 cột)'
                    : 'Practice Soroban Abacus (23 columns)'}
                </strong>
                <span
                  className="mono"
                  style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent)' }}
                >
                  = {sorobanToFormattedString(practiceBoard, unitIndex)}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={handleLoadFirstOperand}
                  title={
                    vi
                      ? 'Đặt số hạng đầu tiên của đề bài lên bàn tính'
                      : 'Load the first operand onto the abacus'
                  }
                >
                  <Download size={14} />
                  <span>
                    {vi ? 'Đặt số đầu' : 'Load first'} ({problem.firstOperand})
                  </span>
                </button>
                <button type="button" className="icon-btn" onClick={handleClearPracticeBoard}>
                  <RotateCcw size={14} />
                  <span>{vi ? 'Về 0' : 'Reset 0'}</span>
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowSoroban((v) => !v)}
                >
                  {showSoroban ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>
                    {showSoroban
                      ? vi
                        ? 'Thu gọn'
                        : 'Collapse'
                      : vi
                        ? 'Hiện bàn tính'
                        : 'Show Abacus'}
                  </span>
                </button>
              </div>
            </div>

            {showSoroban && (
              <SorobanBoard
                columns={practiceBoard}
                onChange={setPracticeBoard}
                unitIndex={unitIndex}
                onUnitIndexChange={setUnitIndex}
                compact
              />
            )}
          </div>
        </>
      )}
    </div>
  );
};
