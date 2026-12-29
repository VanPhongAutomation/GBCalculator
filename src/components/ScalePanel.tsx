import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  SlidersHorizontal,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  Code2,
} from 'lucide-react';
import {
  SCALE_PRESETS,
  buildCalibrationCheckpoints,
  computeScaleMetrics,
  formatScaleDisplay,
  formatScaleInput,
  percentToBoth,
  rawToReal,
  realToRaw,
  type ScalePreset,
} from '../utils/scaleCalc';
import { useI18n } from '../i18n/I18nContext';
import './ScalePanel.css';

const SCALE_STORAGE_KEY = 'gbcalc-scale-state-v1';

function readStoredScaleState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) } as T;
  } catch {
    return fallback;
  }
}

function writeStoredScaleState<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage errors
  }
}

interface PersistedScaleState {
  minRaw: string;
  maxRaw: string;
  rawUnit: string;
  minReal: string;
  maxReal: string;
  realUnit: string;
  rawValue: string;
  clamp: boolean;
}

const DEFAULT_SCALE_STATE: PersistedScaleState = {
  minRaw: '0',
  maxRaw: '27648',
  rawUnit: 'cnt',
  minReal: '0',
  maxReal: '100',
  realUnit: '%',
  rawValue: '13824',
  clamp: false,
};

function parseNum(text: string): number {
  const clean = text.replace(/,/g, '').trim();
  if (!clean || clean === '-' || clean === '.' || clean === '-.') return NaN;
  return Number(clean);
}

export const ScalePanel: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const saved = useMemo(
    () => readStoredScaleState<PersistedScaleState>(SCALE_STORAGE_KEY, DEFAULT_SCALE_STATE),
    []
  );

  // Range inputs
  const [minRawInput, setMinRawInput] = useState<string>(saved.minRaw);
  const [maxRawInput, setMaxRawInput] = useState<string>(saved.maxRaw);
  const [rawUnit, setRawUnit] = useState<string>(saved.rawUnit);

  const [minRealInput, setMinRealInput] = useState<string>(saved.minReal);
  const [maxRealInput, setMaxRealInput] = useState<string>(saved.maxReal);
  const [realUnit, setRealUnit] = useState<string>(saved.realUnit);

  const [clamp, setClamp] = useState<boolean>(saved.clamp);

  // Bidirectional value inputs
  const [rawInput, setRawInput] = useState<string>(saved.rawValue);
  const [realInput, setRealInput] = useState<string>(() => {
    const res = rawToReal(
      parseNum(saved.rawValue),
      parseNum(saved.minRaw),
      parseNum(saved.maxRaw),
      parseNum(saved.minReal),
      parseNum(saved.maxReal),
      saved.clamp
    );
    return formatScaleInput(res.real);
  });
  const [percentInput, setPercentInput] = useState<string>(() => {
    const res = rawToReal(
      parseNum(saved.rawValue),
      parseNum(saved.minRaw),
      parseNum(saved.maxRaw),
      parseNum(saved.minReal),
      parseNum(saved.maxReal),
      saved.clamp
    );
    return Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '';
  });
  const [activeSide, setActiveSide] = useState<'raw' | 'real' | 'percent'>('raw');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const minRaw = parseNum(minRawInput);
  const maxRaw = parseNum(maxRawInput);
  const minReal = parseNum(minRealInput);
  const maxReal = parseNum(maxRealInput);

  const metrics = useMemo(
    () => computeScaleMetrics(minRaw, maxRaw, minReal, maxReal),
    [minRaw, maxRaw, minReal, maxReal]
  );

  // Persist user configuration to localStorage
  useEffect(() => {
    writeStoredScaleState(SCALE_STORAGE_KEY, {
      minRaw: minRawInput,
      maxRaw: maxRawInput,
      rawUnit,
      minReal: minRealInput,
      maxReal: maxRealInput,
      realUnit,
      rawValue: rawInput,
      clamp,
    } satisfies PersistedScaleState);
  }, [minRawInput, maxRawInput, rawUnit, minRealInput, maxRealInput, realUnit, rawInput, clamp]);

  // Recompute dependent side whenever range bounds or clamp change
  const recomputeFromCurrent = (
    nextMinRaw: number,
    nextMaxRaw: number,
    nextMinReal: number,
    nextMaxReal: number,
    nextClamp: boolean,
    side = activeSide,
    curRawText = rawInput,
    curRealText = realInput,
    curPctText = percentInput
  ) => {
    if (side === 'raw') {
      const r = parseNum(curRawText);
      const res = rawToReal(r, nextMinRaw, nextMaxRaw, nextMinReal, nextMaxReal, nextClamp);
      setRealInput(formatScaleInput(res.real));
      setPercentInput(Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '');
    } else if (side === 'real') {
      const y = parseNum(curRealText);
      const res = realToRaw(y, nextMinRaw, nextMaxRaw, nextMinReal, nextMaxReal, nextClamp);
      setRawInput(formatScaleInput(res.raw));
      setPercentInput(Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '');
    } else {
      const p = parseNum(curPctText);
      const res = percentToBoth(p, nextMinRaw, nextMaxRaw, nextMinReal, nextMaxReal, nextClamp);
      setRawInput(formatScaleInput(res.raw));
      setRealInput(formatScaleInput(res.real));
    }
  };

  const handleRangeChange = (
    field: 'minRaw' | 'maxRaw' | 'minReal' | 'maxReal',
    value: string
  ) => {
    const nextMinRaw = field === 'minRaw' ? parseNum(value) : minRaw;
    const nextMaxRaw = field === 'maxRaw' ? parseNum(value) : maxRaw;
    const nextMinReal = field === 'minReal' ? parseNum(value) : minReal;
    const nextMaxReal = field === 'maxReal' ? parseNum(value) : maxReal;

    if (field === 'minRaw') setMinRawInput(value);
    else if (field === 'maxRaw') setMaxRawInput(value);
    else if (field === 'minReal') setMinRealInput(value);
    else setMaxRealInput(value);

    recomputeFromCurrent(nextMinRaw, nextMaxRaw, nextMinReal, nextMaxReal, clamp);
  };

  const handleToggleClamp = (nextClamp: boolean) => {
    setClamp(nextClamp);
    recomputeFromCurrent(minRaw, maxRaw, minReal, maxReal, nextClamp);
  };

  const handleRawChange = (val: string) => {
    setRawInput(val);
    setActiveSide('raw');
    const r = parseNum(val);
    if (Number.isNaN(r) || !metrics.valid) {
      setRealInput('');
      setPercentInput('');
      return;
    }
    const res = rawToReal(r, minRaw, maxRaw, minReal, maxReal, clamp);
    setRealInput(formatScaleInput(res.real));
    setPercentInput(Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '');
  };

  const handleRealChange = (val: string) => {
    setRealInput(val);
    setActiveSide('real');
    const y = parseNum(val);
    if (Number.isNaN(y) || !metrics.valid) {
      setRawInput('');
      setPercentInput('');
      return;
    }
    const res = realToRaw(y, minRaw, maxRaw, minReal, maxReal, clamp);
    setRawInput(formatScaleInput(res.raw));
    setPercentInput(Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '');
  };

  const handlePercentChange = (val: string) => {
    setPercentInput(val);
    setActiveSide('percent');
    const p = parseNum(val);
    if (Number.isNaN(p) || !metrics.valid) {
      setRawInput('');
      setRealInput('');
      return;
    }
    const res = percentToBoth(p, minRaw, maxRaw, minReal, maxReal, clamp);
    setRawInput(formatScaleInput(res.raw));
    setRealInput(formatScaleInput(res.real));
  };

  const handleApplyPreset = (preset: ScalePreset) => {
    setMinRawInput(String(preset.minRaw));
    setMaxRawInput(String(preset.maxRaw));
    setRawUnit(preset.rawUnit);
    setMinRealInput(String(preset.minReal));
    setMaxRealInput(String(preset.maxReal));
    setRealUnit(preset.realUnit);
    const sampleStr = String(preset.sampleRaw);
    setRawInput(sampleStr);
    setActiveSide('raw');
    const res = rawToReal(
      preset.sampleRaw,
      preset.minRaw,
      preset.maxRaw,
      preset.minReal,
      preset.maxReal,
      clamp
    );
    setRealInput(formatScaleInput(res.real));
    setPercentInput(Number.isFinite(res.percent) ? String(Number(res.percent.toFixed(2))) : '');
  };

  const handleSwapRanges = () => {
    const nextMinRaw = minRealInput;
    const nextMaxRaw = maxRealInput;
    const nextRawUnit = realUnit;
    const nextMinReal = minRawInput;
    const nextMaxReal = maxRawInput;
    const nextRealUnit = rawUnit;

    setMinRawInput(nextMinRaw);
    setMaxRawInput(nextMaxRaw);
    setRawUnit(nextRawUnit);
    setMinRealInput(nextMinReal);
    setMaxRealInput(nextMaxReal);
    setRealUnit(nextRealUnit);

    const prevReal = realInput;
    const prevRaw = rawInput;
    setRawInput(prevReal);
    setRealInput(prevRaw);
    setActiveSide('raw');
  };

  const handleResetDefault = () => {
    handleApplyPreset(SCALE_PRESETS[0]);
    setClamp(false);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1300);
    } catch {
      // ignore clipboard errors
    }
  };

  const currentRawNum = parseNum(rawInput);
  const currentPercent = parseNum(percentInput);
  const sliderPercent = Number.isFinite(currentPercent)
    ? Math.max(0, Math.min(100, currentPercent))
    : 0;

  const rangeStatus: 'in' | 'under' | 'over' | 'none' = !Number.isFinite(currentPercent)
    ? 'none'
    : currentPercent < -1e-9
      ? 'under'
      : currentPercent > 100 + 1e-9
        ? 'over'
        : 'in';

  const checkpoints = useMemo(() => {
    if (!metrics.valid) return [];
    return buildCalibrationCheckpoints(minRaw, maxRaw, minReal, maxReal);
  }, [metrics.valid, minRaw, maxRaw, minReal, maxReal]);

  const linearEquationText = useMemo(() => {
    if (!metrics.valid) return '—';
    const mStr = formatScaleDisplay(metrics.slope, 6);
    const bAbs = Math.abs(metrics.offset);
    const bStr = formatScaleDisplay(bAbs, 4);
    const sign = metrics.offset >= 0 ? '+' : '−';
    return Math.abs(metrics.offset) < 1e-12
      ? `Real = ${mStr} × Raw`
      : `Real = ${mStr} × Raw ${sign} ${bStr}`;
  }, [metrics]);

  const plcStFormula = useMemo(() => {
    if (!metrics.valid) return '';
    return `rReal := ${minReal} + (rRaw - ${minRaw}) * (${maxReal} - ${minReal}) / (${maxRaw} - ${minRaw});`;
  }, [metrics.valid, minRaw, maxRaw, minReal, maxReal]);

  const rawLabel = rawUnit.trim() || 'Raw';
  const realLabel = realUnit.trim() || 'EU';

  return (
    <div className="scale-root" data-testid="scale-panel">
      {/* Range Configuration + Presets Card */}
      <div className="card scale-config-card">
        <div className="scale-card-head">
          <div className="scale-title-wrap">
            <strong className="scale-heading">
              <SlidersHorizontal size={17} style={{ color: 'var(--accent)' }} />
              <span>
                {vi
                  ? 'Thiết lập dải Scale (Raw Unit ⇄ Engineering Unit)'
                  : 'Linear Scale Range (Raw Unit ⇄ Engineering Unit)'}
              </span>
            </strong>
            <span className="scale-subtitle">
              {vi
                ? 'Quy đổi tuyến tính tín hiệu Analog / PLC (ADC, 4–20 mA, 0–10 V ↔ giá trị kỹ thuật thực)'
                : 'Linear scaling for Analog / PLC signals (ADC counts, 4–20 mA, 0–10 V ↔ engineering units)'}
            </span>
          </div>

          <div className="scale-head-actions">
            <label className="scale-clamp-toggle">
              <input
                type="checkbox"
                checked={clamp}
                onChange={(e) => handleToggleClamp(e.target.checked)}
                data-testid="scale-clamp-toggle"
              />
              <span>{vi ? 'Giới hạn trong dải (Clamp)' : 'Clamp to Min–Max'}</span>
            </label>

            <button
              type="button"
              className="icon-btn"
              onClick={handleSwapRanges}
              title={vi ? 'Hoán đổi dải Raw và Real' : 'Swap Raw and Real ranges'}
            >
              <ArrowLeftRight size={14} />
              <span>{vi ? 'Đảo dải' : 'Swap'}</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={handleResetDefault}
              title={vi ? 'Đặt về mặc định Siemens 0–27648' : 'Reset to default Siemens 0–27648'}
            >
              <RotateCcw size={14} />
            </button>
          </div>
        </div>

        {/* Presets Strip */}
        <div className="converter-presets-row">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
            {vi ? 'Mẫu PLC / Tín hiệu:' : 'PLC / Signal Presets:'}
          </span>
          {SCALE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-chip"
              onClick={() => handleApplyPreset(preset)}
            >
              {vi ? preset.labelVi : preset.labelEn}
            </button>
          ))}
        </div>

        {/* Min/Max Range Grid */}
        <div className="scale-range-grid">
          {/* Raw Unit Range Box */}
          <div className="scale-range-box">
            <div className="scale-range-box-head">
              <span className="scale-badge raw">RAW UNIT</span>
              <div className="scale-unit-inline">
                <label htmlFor="scale-raw-unit">{vi ? 'Đơn vị:' : 'Unit:'}</label>
                <input
                  id="scale-raw-unit"
                  type="text"
                  className="scale-unit-input"
                  value={rawUnit}
                  onChange={(e) => setRawUnit(e.target.value)}
                  placeholder="cnt / mA / V"
                  maxLength={14}
                />
              </div>
            </div>

            <div className="scale-minmax-row">
              <div className="scale-field">
                <label htmlFor="scale-min-raw">Min Raw</label>
                <input
                  id="scale-min-raw"
                  type="text"
                  inputMode="decimal"
                  className="scale-small-input"
                  value={minRawInput}
                  onChange={(e) => handleRangeChange('minRaw', e.target.value)}
                  data-testid="scale-min-raw"
                />
              </div>

              <div className="scale-field">
                <label htmlFor="scale-max-raw">Max Raw</label>
                <input
                  id="scale-max-raw"
                  type="text"
                  inputMode="decimal"
                  className="scale-small-input"
                  value={maxRawInput}
                  onChange={(e) => handleRangeChange('maxRaw', e.target.value)}
                  data-testid="scale-max-raw"
                />
              </div>
            </div>
          </div>

          {/* Engineering Unit (Real) Range Box */}
          <div className="scale-range-box">
            <div className="scale-range-box-head">
              <span className="scale-badge real">ENGINEERING UNIT (REAL)</span>
              <div className="scale-unit-inline">
                <label htmlFor="scale-real-unit">{vi ? 'Đơn vị:' : 'Unit:'}</label>
                <input
                  id="scale-real-unit"
                  type="text"
                  className="scale-unit-input"
                  value={realUnit}
                  onChange={(e) => setRealUnit(e.target.value)}
                  placeholder="°C / bar / %"
                  maxLength={14}
                />
              </div>
            </div>

            <div className="scale-minmax-row">
              <div className="scale-field">
                <label htmlFor="scale-min-real">Min Real</label>
                <input
                  id="scale-min-real"
                  type="text"
                  inputMode="decimal"
                  className="scale-small-input"
                  value={minRealInput}
                  onChange={(e) => handleRangeChange('minReal', e.target.value)}
                  data-testid="scale-min-real"
                />
              </div>

              <div className="scale-field">
                <label htmlFor="scale-max-real">Max Real</label>
                <input
                  id="scale-max-real"
                  type="text"
                  inputMode="decimal"
                  className="scale-small-input"
                  value={maxRealInput}
                  onChange={(e) => handleRangeChange('maxReal', e.target.value)}
                  data-testid="scale-max-real"
                />
              </div>
            </div>
          </div>
        </div>

        {!metrics.valid && (
          <div className="scale-error-banner" role="alert">
            <AlertTriangle size={15} />
            <span>
              {metrics.errorType === 'raw-span-zero'
                ? vi
                  ? 'Min Raw và Max Raw không được bằng nhau (tránh chia cho 0).'
                  : 'Min Raw and Max Raw must not be equal (division by zero).'
                : metrics.errorType === 'real-span-zero'
                  ? vi
                    ? 'Min Real và Max Real không được bằng nhau.'
                    : 'Min Real and Max Real must not be equal.'
                  : vi
                    ? 'Vui lòng nhập đầy đủ số hợp lệ cho Min/Max Raw và Min/Max Real.'
                    : 'Please enter valid numbers for Min/Max Raw and Min/Max Real.'}
            </span>
          </div>
        )}
      </div>

      {/* Bidirectional Live Converter Card */}
      <div className="card converter-hero-card">
        <div className="converter-hero-head">
          <div className="converter-title-block">
            <h2 className="converter-title">
              {vi ? 'Tính toán chuyển đổi 2 chiều' : 'Bidirectional Scaling Calculator'}
            </h2>
            <span className="converter-formula-pill">{linearEquationText}</span>
          </div>

          {rangeStatus !== 'none' && (
            <span className={`scale-status-pill ${rangeStatus}`}>
              {rangeStatus === 'in' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              <span>
                {rangeStatus === 'in'
                  ? vi
                    ? `Trong dải (${formatScaleDisplay(currentPercent, 2)}%)`
                    : `In Range (${formatScaleDisplay(currentPercent, 2)}%)`
                  : rangeStatus === 'under'
                    ? vi
                      ? `Dưới ngưỡng Min (${formatScaleDisplay(currentPercent, 2)}%)`
                      : `Under-range (${formatScaleDisplay(currentPercent, 2)}%)`
                    : vi
                      ? `Vượt ngưỡng Max (${formatScaleDisplay(currentPercent, 2)}%)`
                      : `Over-range (${formatScaleDisplay(currentPercent, 2)}%)`}
                {clamp && rangeStatus !== 'in' ? (vi ? ' · Đã Clamp' : ' · Clamped') : ''}
              </span>
            </span>
          )}
        </div>

        <div className="converter-pair-grid">
          {/* Raw Input Pane */}
          <div className="converter-pane">
            <div className="converter-pane-top">
              <span className="converter-pane-label">
                {vi ? 'Giá trị thô (Raw Value)' : 'Raw Value (Raw Unit)'}
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {Number.isFinite(currentRawNum) && !Number.isInteger(currentRawNum) && (
                  <button
                    type="button"
                    className="preset-chip"
                    onClick={() => handleCopy('raw-int', String(Math.round(currentRawNum)))}
                    title={vi ? 'Sao chép giá trị nguyên làm tròn cho thanh ghi PLC' : 'Copy rounded integer for PLC register'}
                  >
                    {copiedId === 'raw-int'
                      ? vi
                        ? 'Đã copy Int'
                        : 'Copied Int'
                      : `Int: ${Math.round(currentRawNum)}`}
                  </button>
                )}
                <button
                  type="button"
                  className="icon-btn"
                  style={{ padding: '4px 7px' }}
                  onClick={() => handleCopy('raw-val', rawInput)}
                  title={vi ? 'Sao chép giá trị Raw' : 'Copy Raw value'}
                >
                  {copiedId === 'raw-val' ? <Check size={13} /> : <Copy size={13} />}
                </button>
              </div>
            </div>

            <div className="converter-input-wrap">
              <input
                type="text"
                inputMode="decimal"
                className="converter-num-input"
                value={rawInput}
                onChange={(e) => handleRawChange(e.target.value)}
                placeholder={minRawInput || '0'}
                aria-label={vi ? 'Giá trị Raw' : 'Raw value'}
                data-testid="scale-raw-input"
              />
              <span className="converter-symbol-tag">{rawLabel}</span>
            </div>

            <div className="scale-pane-meta mono">
              <span>
                {vi ? 'Dải:' : 'Range:'} {formatScaleDisplay(minRaw, 4)} → {formatScaleDisplay(maxRaw, 4)} {rawLabel}
              </span>
            </div>
          </div>

          {/* Center Bidirectional Indicator */}
          <div className="scale-dir-badge" aria-hidden="true">
            <ArrowLeftRight size={19} />
          </div>

          {/* Real / Engineering Input Pane */}
          <div className="converter-pane">
            <div className="converter-pane-top">
              <span className="converter-pane-label">
                {vi ? 'Giá trị thực (Engineering Value)' : 'Real Value (Engineering Unit)'}
              </span>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '4px 7px' }}
                onClick={() => handleCopy('real-val', realInput)}
                title={vi ? 'Sao chép giá trị Thực' : 'Copy Engineering value'}
              >
                {copiedId === 'real-val' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>

            <div className="converter-input-wrap">
              <input
                type="text"
                inputMode="decimal"
                className="converter-num-input"
                value={realInput}
                onChange={(e) => handleRealChange(e.target.value)}
                placeholder={minRealInput || '0'}
                aria-label={vi ? 'Giá trị thực Engineering' : 'Engineering value'}
                data-testid="scale-real-input"
              />
              <span className="converter-symbol-tag">{realLabel}</span>
            </div>

            <div className="scale-pane-meta mono">
              <span>
                {vi ? 'Dải:' : 'Range:'} {formatScaleDisplay(minReal, 4)} → {formatScaleDisplay(maxReal, 4)} {realLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Interactive Percentage Bar & Slider */}
        <div className="scale-percent-bar">
          <div className="scale-percent-head">
            <span className="scale-percent-label">
              {vi ? 'Tỷ lệ phần trăm dải đo (NORM_X)' : 'Normalized Range Percentage (NORM_X)'}
            </span>
            <div className="scale-percent-input-group">
              <input
                type="text"
                inputMode="decimal"
                className="scale-pct-input mono"
                value={percentInput}
                onChange={(e) => handlePercentChange(e.target.value)}
                aria-label={vi ? 'Phần trăm dải đo' : 'Range percentage'}
                data-testid="scale-percent-input"
              />
              <span className="mono" style={{ fontWeight: 700, color: 'var(--accent)' }}>
                %
              </span>
            </div>
          </div>

          <input
            type="range"
            className="scale-slider"
            min={0}
            max={100}
            step={0.5}
            disabled={!metrics.valid}
            value={sliderPercent}
            onChange={(e) => handlePercentChange(e.target.value)}
            aria-label={vi ? 'Thanh trượt phần trăm dải đo' : 'Range percentage slider'}
          />

          <div className="scale-slider-ticks mono">
            {[0, 25, 50, 75, 100].map((tick) => (
              <button
                key={tick}
                type="button"
                className="scale-tick-btn"
                onClick={() => handlePercentChange(String(tick))}
              >
                {tick}%
              </button>
            ))}
          </div>
        </div>

        {/* Metrics & PLC Structured Text Formula Row */}
        {metrics.valid && (
          <div className="scale-metrics-grid">
            <div className="scale-metric-tile">
              <span className="scale-metric-label">{vi ? 'Hệ số góc (Slope m)' : 'Slope (m)'}</span>
              <strong className="mono">{formatScaleDisplay(metrics.slope, 6)}</strong>
            </div>
            <div className="scale-metric-tile">
              <span className="scale-metric-label">{vi ? 'Độ lệch (Offset b)' : 'Offset (b)'}</span>
              <strong className="mono">{formatScaleDisplay(metrics.offset, 4)}</strong>
            </div>
            <div className="scale-metric-tile">
              <span className="scale-metric-label">
                {vi ? `Độ phân giải (1 ${rawLabel})` : `Resolution (1 ${rawLabel})`}
              </span>
              <strong className="mono">
                {formatScaleDisplay(metrics.realPerRaw, 6)} {realLabel}
              </strong>
            </div>
            <div className="scale-metric-tile">
              <span className="scale-metric-label">
                {vi ? `Số bước / 1 ${realLabel}` : `Counts / 1 ${realLabel}`}
              </span>
              <strong className="mono">
                {formatScaleDisplay(metrics.rawPerReal, 4)} {rawLabel}
              </strong>
            </div>
          </div>
        )}

        {metrics.valid && (
          <div className="scale-code-bar">
            <div className="scale-code-left">
              <Code2 size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />
              <code className="mono">{plcStFormula}</code>
            </div>
            <button
              type="button"
              className="icon-btn"
              style={{ padding: '5px 9px', fontSize: 12 }}
              onClick={() => handleCopy('st-code', plcStFormula)}
            >
              {copiedId === 'st-code' ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedId === 'st-code' ? (vi ? 'Đã chép' : 'Copied') : 'Copy ST'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Calibration Checkpoints Table */}
      {metrics.valid && (
        <div className="card scale-table-card">
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 14.5 }}>
              {vi
                ? 'Bảng điểm kiểm chuẩn nhanh (Calibration Checkpoints)'
                : 'Quick Calibration Checkpoints'}
            </strong>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
              {vi
                ? 'Click vào bất kỳ mốc % nào để nạp trực tiếp vào ô tính'
                : 'Click any row to load into the live calculator'}
            </span>
          </div>

          <div className="scale-table-wrap">
            <table className="scale-table">
              <thead>
                <tr>
                  <th>%</th>
                  <th>Raw ({rawLabel})</th>
                  <th>Raw (Int)</th>
                  <th>Real ({realLabel})</th>
                </tr>
              </thead>
              <tbody>
                {checkpoints.map((cp) => {
                  const isActive =
                    Number.isFinite(currentPercent) && Math.abs(currentPercent - cp.percent) < 0.05;
                  return (
                    <tr
                      key={cp.percent}
                      className={isActive ? 'active' : undefined}
                      onClick={() => handlePercentChange(String(cp.percent))}
                    >
                      <td className="mono">{cp.percent}%</td>
                      <td className="mono">{formatScaleDisplay(cp.raw, 4)}</td>
                      <td className="mono">{cp.rawRounded.toLocaleString('en-US')}</td>
                      <td className="mono scale-real-cell">
                        {formatScaleDisplay(cp.real, 4)} {realLabel}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
