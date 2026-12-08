import React, { useMemo, useState } from 'react';
import { Copy, Check, Droplets, BookOpen } from 'lucide-react';
import {
  CHART_RHS,
  CHART_TEMPS_C,
  COMFORT_ZONES,
  absHumidityFromGm3,
  calculateDewpoint,
  formatDewNum,
  pressureFromHpa,
  pressureToHpa,
  tempFromC,
  tempToC,
  volConcFromPpmv,
  weightConcFromPpmw,
  type AbsHumUnit,
  type PressureUnit,
  type TempUnit,
  type VolConcUnit,
  type WeightConcUnit,
} from '../utils/dewpointCalc';
import { useI18n } from '../i18n/I18nContext';
import './DewpointPanel.css';

export const DewpointPanel: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  // User inputs
  const [tempInput, setTempInput] = useState<string>('25');
  const [tempUnit, setTempUnit] = useState<TempUnit>('c');
  const [rhInput, setRhInput] = useState<string>('60');
  const [pressInput, setPressInput] = useState<string>('1013.25');
  const [pressUnit, setPressUnit] = useState<PressureUnit>('hpa');

  // Output unit dropdowns (independent per parameter)
  const [dewUnit, setDewUnit] = useState<TempUnit>('c');
  const [eaUnit, setEaUnit] = useState<PressureUnit>('hpa');
  const [esUnit, setEsUnit] = useState<PressureUnit>('hpa');
  const [ahUnit, setAhUnit] = useState<AbsHumUnit>('gm3');
  const [volUnit, setVolUnit] = useState<VolConcUnit>('ppmv');
  const [wtUnit, setWtUnit] = useState<WeightConcUnit>('ppmw');

  // Chart temperature display unit
  const [chartUnit, setChartUnit] = useState<'c' | 'f'>('c');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsedTempC = useMemo(() => {
    const n = Number(tempInput.replace(/,/g, '').trim());
    return Number.isFinite(n) ? tempToC(n, tempUnit) : NaN;
  }, [tempInput, tempUnit]);

  const parsedRh = useMemo(() => {
    const n = Number(rhInput.replace(/,/g, '').trim());
    return Number.isFinite(n) ? n : NaN;
  }, [rhInput]);

  const parsedPressHpa = useMemo(() => {
    const n = Number(pressInput.replace(/,/g, '').trim());
    return Number.isFinite(n) ? pressureToHpa(n, pressUnit) : NaN;
  }, [pressInput, pressUnit]);

  const result = useMemo(
    () => calculateDewpoint(parsedTempC, parsedRh, parsedPressHpa),
    [parsedTempC, parsedRh, parsedPressHpa]
  );

  const handleTempUnitSwitch = (nextUnit: TempUnit) => {
    const cur = Number(tempInput.replace(/,/g, '').trim());
    setTempUnit(nextUnit);
    if (Number.isFinite(cur)) {
      const c = tempToC(cur, tempUnit);
      setTempInput(String(Number(tempFromC(c, nextUnit).toFixed(2))));
    }
  };

  const handlePressUnitSwitch = (nextUnit: PressureUnit) => {
    const cur = Number(pressInput.replace(/,/g, '').trim());
    setPressUnit(nextUnit);
    if (Number.isFinite(cur)) {
      const hpa = pressureToHpa(cur, pressUnit);
      setPressInput(String(Number(pressureFromHpa(hpa, nextUnit).toPrecision(6))));
    }
  };

  const applyPreset = (tC: number, rh: number, pHpa = 1013.25) => {
    setTempInput(String(Number(tempFromC(tC, tempUnit).toFixed(2))));
    setRhInput(String(rh));
    setPressInput(String(Number(pressureFromHpa(pHpa, pressUnit).toPrecision(6))));
  };

  const copyVal = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1300);
    } catch {
      // ignore
    }
  };

  // Precomputed Dewpoint chart rows
  const chartData = useMemo(() => {
    return CHART_TEMPS_C.map((tC) => ({
      tC,
      cells: CHART_RHS.map((rh) => {
        const res = calculateDewpoint(tC, rh, 1013.25)!;
        return {
          rh,
          dewC: res.dewPointC,
          comfort: res.comfort,
        };
      }),
    }));
  }, []);

  // Highlight closest chart cell to current (T, RH)
  const closestChartCell = useMemo(() => {
    if (!result) return null;
    let bestT: number = CHART_TEMPS_C[0];
    let bestTDiff = Infinity;
    for (const t of CHART_TEMPS_C) {
      const d = Math.abs(t - result.tempC);
      if (d < bestTDiff) {
        bestTDiff = d;
        bestT = t;
      }
    }
    let bestRh: number = CHART_RHS[0];
    let bestRhDiff = Infinity;
    for (const r of CHART_RHS) {
      const d = Math.abs(r - result.rhPercent);
      if (d < bestRhDiff) {
        bestRhDiff = d;
        bestRh = r;
      }
    }
    return { tC: bestT, rh: bestRh };
  }, [result]);

  const dewVal = result ? tempFromC(result.dewPointC, dewUnit) : NaN;
  const frostVal = result ? tempFromC(result.frostPointC, dewUnit) : NaN;
  const eaVal = result ? pressureFromHpa(result.actualVapourPressureHpa, eaUnit) : NaN;
  const esVal = result ? pressureFromHpa(result.satVapourPressureHpa, esUnit) : NaN;
  const vpdVal = result ? pressureFromHpa(result.vpdHpa, eaUnit) : NaN;
  const ahVal = result ? absHumidityFromGm3(result.absoluteHumidityGm3, ahUnit) : NaN;
  const volVal = result ? volConcFromPpmv(result.moistureVolPpmv, volUnit) : NaN;
  const wtVal = result ? weightConcFromPpmw(result.moistureWeightPpmw, wtUnit) : NaN;

  const tempUnitSym = (u: TempUnit) => (u === 'c' ? '°C' : u === 'f' ? '°F' : 'K');
  const pressUnitSym = (u: PressureUnit) =>
    u === 'hpa'
      ? 'hPa'
      : u === 'pa'
        ? 'Pa'
        : u === 'kpa'
          ? 'kPa'
          : u === 'mmhg'
            ? 'mmHg'
            : u;

  return (
    <div className="dew-root">
      {/* Top Split: Inputs + Hero Dewpoint Output */}
      <div className="dew-top-grid">
        <div className="card dew-inputs-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <Droplets size={17} style={{ color: 'var(--accent)' }} />
              <span>{vi ? 'Thông số đầu vào' : 'Input Conditions'}</span>
            </strong>
            <div className="converter-presets-row">
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {vi ? 'Mẫu nhanh:' : 'Presets:'}
              </span>
              {[
                { label: '22°C · 45%', t: 22, rh: 45, p: 1013.25 },
                { label: '25°C · 60%', t: 25, rh: 60, p: 1013.25 },
                { label: '32°C · 80%', t: 32, rh: 80, p: 1013.25 },
                { label: vi ? 'Khí nén 7 bar' : '7 bar Air', t: 25, rh: 20, p: 7000 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className="preset-chip"
                  onClick={() => applyPreset(p.t, p.rh, p.p)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="dew-inputs-grid">
            {/* Temperature */}
            <div className="dew-input-group">
              <label className="dew-input-label" htmlFor="dew-temp-input">
                <span>{vi ? 'Nhiệt độ (T)' : 'Temperature (T)'}</span>
                <span className="mono" style={{ opacity: 0.7 }}>
                  {Number.isFinite(parsedTempC) ? `${parsedTempC.toFixed(1)} °C` : '—'}
                </span>
              </label>
              <div className="dew-input-row">
                <input
                  id="dew-temp-input"
                  type="text"
                  inputMode="decimal"
                  className="dew-num-input"
                  value={tempInput}
                  onChange={(e) => setTempInput(e.target.value)}
                  data-testid="dew-temp-input"
                />
                <select
                  className="dew-unit-select"
                  value={tempUnit}
                  onChange={(e) => handleTempUnitSwitch(e.target.value as TempUnit)}
                  aria-label="Temperature unit"
                >
                  <option value="c">°C</option>
                  <option value="f">°F</option>
                  <option value="k">K</option>
                </select>
              </div>
              <input
                type="range"
                className="dew-slider"
                min={-20}
                max={60}
                step={0.5}
                value={Number.isFinite(parsedTempC) ? Math.max(-20, Math.min(60, parsedTempC)) : 25}
                onChange={(e) =>
                  setTempInput(String(Number(tempFromC(Number(e.target.value), tempUnit).toFixed(1))))
                }
                aria-label="Temperature slider"
              />
            </div>

            {/* Relative Humidity */}
            <div className="dew-input-group">
              <label className="dew-input-label" htmlFor="dew-rh-input">
                <span>{vi ? 'Độ ẩm tương đối (RH)' : 'Relative Humidity (RH)'}</span>
                <span className="mono" style={{ opacity: 0.7 }}>
                  0.1 – 100%
                </span>
              </label>
              <div className="dew-input-row">
                <input
                  id="dew-rh-input"
                  type="text"
                  inputMode="decimal"
                  className="dew-num-input"
                  value={rhInput}
                  onChange={(e) => setRhInput(e.target.value)}
                  data-testid="dew-rh-input"
                />
                <span className="converter-symbol-tag">% RH</span>
              </div>
              <input
                type="range"
                className="dew-slider"
                min={1}
                max={100}
                step={1}
                value={Number.isFinite(parsedRh) ? Math.max(1, Math.min(100, parsedRh)) : 60}
                onChange={(e) => setRhInput(e.target.value)}
                aria-label="Relative humidity slider"
              />
            </div>

            {/* Total / Ambient Pressure */}
            <div className="dew-input-group">
              <label className="dew-input-label" htmlFor="dew-press-input">
                <span>{vi ? 'Áp suất tổng (P)' : 'Total Pressure (P)'}</span>
                <span className="mono" style={{ opacity: 0.7 }}>
                  {vi ? 'Cho ppmv/ppmw' : 'For ppmv/ppmw'}
                </span>
              </label>
              <div className="dew-input-row">
                <input
                  id="dew-press-input"
                  type="text"
                  inputMode="decimal"
                  className="dew-num-input"
                  value={pressInput}
                  onChange={(e) => setPressInput(e.target.value)}
                  data-testid="dew-press-input"
                />
                <select
                  className="dew-unit-select"
                  value={pressUnit}
                  onChange={(e) => handlePressUnitSwitch(e.target.value as PressureUnit)}
                  aria-label="Pressure unit"
                >
                  <option value="hpa">hPa</option>
                  <option value="kpa">kPa</option>
                  <option value="bar">bar</option>
                  <option value="pa">Pa</option>
                  <option value="psi">psi</option>
                  <option value="atm">atm</option>
                  <option value="mmhg">mmHg</option>
                </select>
              </div>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {vi ? 'Mặc định: 1013.25 hPa (1 atm)' : 'Default: 1013.25 hPa (1 atm)'}
              </span>
            </div>
          </div>
        </div>

        {/* Hero Dewpoint Card */}
        <div
          className="card dew-hero-card"
          style={
            result
              ? {
                  borderColor: result.comfort.color,
                  boxShadow: `inset 0 0 0 1px ${result.comfort.bgTint}`,
                }
              : undefined
          }
        >
          <div className="dew-hero-top">
            <span style={{ fontSize: 12.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-muted)' }}>
              {vi ? 'Nhiệt độ Điểm sương (Dew Point)' : 'Dew Point Temperature'}
            </span>
            <select
              className="dew-unit-select"
              value={dewUnit}
              onChange={(e) => setDewUnit(e.target.value as TempUnit)}
              aria-label="Dewpoint output unit"
              data-testid="dew-hero-unit"
            >
              <option value="c">°C</option>
              <option value="f">°F</option>
              <option value="k">K</option>
            </select>
          </div>

          <div className="dew-hero-value" data-testid="dew-hero-value">
            {result ? `${formatDewNum(dewVal, 2)} ${tempUnitSym(dewUnit)}` : '—'}
          </div>

          {result ? (
            <>
              <div
                className="dew-comfort-pill"
                style={{
                  background: result.comfort.bgTint,
                  color: result.comfort.color,
                  border: `1px solid ${result.comfort.color}`,
                }}
                data-testid="dew-comfort-badge"
              >
                <span
                  className="dew-comfort-dot"
                  style={{ background: result.comfort.color }}
                />
                <span>
                  {vi ? result.comfort.labelVi : result.comfort.labelEn} ({result.comfort.rangeC})
                </span>
              </div>

              <div className="dew-hero-sub">
                <div>
                  {vi ? 'Độ chênh nhiệt độ (T − Td): ' : 'Dewpoint Spread (T − Td): '}
                  <strong className="mono">
                    {formatDewNum(result.tempC - result.dewPointC, 2)} °C
                  </strong>
                </div>
                <div>
                  {vi ? 'Thiếu hụt áp suất hơi (VPD): ' : 'Vapour Pressure Deficit (VPD): '}
                  <strong className="mono">
                    {formatDewNum(vpdVal, 2)} {pressUnitSym(eaUnit)}
                  </strong>
                </div>
                {result.dewPointC < 0 && (
                  <div style={{ color: 'var(--info)' }}>
                    {vi ? 'Điểm đóng băng (Frost Point): ' : 'Frost Point (over ice): '}
                    <strong className="mono">
                      {formatDewNum(frostVal, 2)} {tempUnitSym(dewUnit)}
                    </strong>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div style={{ fontSize: 13, color: 'var(--danger)' }}>
              {vi
                ? 'Vui lòng nhập nhiệt độ (−80..150 °C), độ ẩm (0.1..100%) và áp suất > 0.'
                : 'Enter valid temperature (−80..150 °C), RH (0.1..100%), and pressure > 0.'}
            </div>
          )}
        </div>
      </div>

      {/* 6 Psychrometric Calculated Parameters with Unit Dropdowns */}
      <div className="dew-metrics-grid">
        {/* 1. Dew Point */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">{vi ? 'Điểm sương (Dew Point)' : 'Dew Point'}</div>
              <div className="dew-metric-sub">T_d</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-td">
              {formatDewNum(dewVal, 2)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={dewUnit}
                onChange={(e) => setDewUnit(e.target.value as TempUnit)}
                aria-label="Dew Point unit"
              >
                <option value="c">°C</option>
                <option value="f">°F</option>
                <option value="k">K</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('td', `${formatDewNum(dewVal, 2)} ${tempUnitSym(dewUnit)}`)}
              >
                {copiedKey === 'td' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* 2. Actual Vapour Pressure */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">
                {vi ? 'Áp suất hơi thực tế' : 'Actual Vapour Pressure'}
              </div>
              <div className="dew-metric-sub">Actual Vapour Pressure (e_a)</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-ea">
              {formatDewNum(eaVal, 3)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={eaUnit}
                onChange={(e) => setEaUnit(e.target.value as PressureUnit)}
                aria-label="Actual Vapour Pressure unit"
                data-testid="dew-ea-unit"
              >
                <option value="hpa">hPa (mbar)</option>
                <option value="pa">Pa</option>
                <option value="kpa">kPa</option>
                <option value="bar">bar</option>
                <option value="psi">psi</option>
                <option value="atm">atm</option>
                <option value="mmhg">mmHg</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('ea', `${formatDewNum(eaVal, 3)} ${eaUnit}`)}
              >
                {copiedKey === 'ea' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* 3. Saturation Vapour Pressure */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">
                {vi ? 'Áp suất hơi bão hòa' : 'Saturation Vapour Pressure'}
              </div>
              <div className="dew-metric-sub">Saturation Vapour Pressure (e_s)</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-es">
              {formatDewNum(esVal, 3)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={esUnit}
                onChange={(e) => setEsUnit(e.target.value as PressureUnit)}
                aria-label="Saturation Vapour Pressure unit"
                data-testid="dew-es-unit"
              >
                <option value="hpa">hPa (mbar)</option>
                <option value="pa">Pa</option>
                <option value="kpa">kPa</option>
                <option value="bar">bar</option>
                <option value="psi">psi</option>
                <option value="atm">atm</option>
                <option value="mmhg">mmHg</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('es', `${formatDewNum(esVal, 3)} ${esUnit}`)}
              >
                {copiedKey === 'es' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* 4. Absolute Humidity */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">
                {vi ? 'Độ ẩm tuyệt đối' : 'Absolute Humidity'}
              </div>
              <div className="dew-metric-sub">Absolute Humidity (AH)</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-ah">
              {formatDewNum(ahVal, 3)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={ahUnit}
                onChange={(e) => setAhUnit(e.target.value as AbsHumUnit)}
                aria-label="Absolute Humidity unit"
                data-testid="dew-ah-unit"
              >
                <option value="gm3">g/m³</option>
                <option value="mgm3">mg/m³</option>
                <option value="kgm3">kg/m³</option>
                <option value="gl">g/L</option>
                <option value="grft3">gr/ft³</option>
                <option value="lbft3">lb/ft³</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('ah', `${formatDewNum(ahVal, 3)} ${ahUnit}`)}
              >
                {copiedKey === 'ah' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* 5. Moisture Volume Concentration */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">
                {vi ? 'Nồng độ ẩm theo thể tích' : 'Moisture Volume Concentration'}
              </div>
              <div className="dew-metric-sub">Moisture Volume Concentration (C_v)</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-vol">
              {formatDewNum(volVal, 2)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={volUnit}
                onChange={(e) => setVolUnit(e.target.value as VolConcUnit)}
                aria-label="Moisture Volume Concentration unit"
                data-testid="dew-vol-unit"
              >
                <option value="ppmv">ppm_v</option>
                <option value="pctv">% vol</option>
                <option value="ppbv">ppb_v</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('vol', `${formatDewNum(volVal, 2)} ${volUnit}`)}
              >
                {copiedKey === 'vol' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>

        {/* 6. Moisture Weight Concentration */}
        <div className="card dew-metric-card">
          <div className="dew-metric-head">
            <div>
              <div className="dew-metric-title">
                {vi ? 'Nồng độ ẩm theo khối lượng' : 'Moisture Weight Concentration'}
              </div>
              <div className="dew-metric-sub">Moisture Weight Concentration / Mixing Ratio (C_w)</div>
            </div>
          </div>
          <div className="dew-metric-body">
            <span className="dew-metric-val" data-testid="dew-out-wt">
              {formatDewNum(wtVal, 2)}
            </span>
            <div className="dew-metric-controls">
              <select
                className="dew-unit-select"
                value={wtUnit}
                onChange={(e) => setWtUnit(e.target.value as WeightConcUnit)}
                aria-label="Moisture Weight Concentration unit"
                data-testid="dew-wt-unit"
              >
                <option value="ppmw">ppm_w (mg/kg)</option>
                <option value="gkg">g/kg (dry air)</option>
                <option value="kgkg">kg/kg</option>
                <option value="grlb">gr/lb</option>
                <option value="pctw">% wt</option>
              </select>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '6px 7px' }}
                onClick={() => copyVal('wt', `${formatDewNum(wtVal, 2)} ${wtUnit}`)}
              >
                {copiedKey === 'wt' ? <Check size={13} /> : <Copy size={13} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Color-Coded Temperature × RH → Dewpoint Reference Chart */}
      <div className="card dew-chart-card">
        <div className="dew-chart-head">
          <div>
            <strong style={{ fontSize: 15 }}>
              {vi
                ? 'Bảng tra Nhiệt độ × Độ ẩm tương đối → Điểm sương (Dew Point Chart)'
                : 'Temperature × Relative Humidity → Dew Point Comfort Chart'}
            </strong>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {vi
                ? 'Click trực tiếp vào bất kỳ ô nào trên bảng để nạp Nhiệt độ & Độ ẩm lên bộ tính'
                : 'Click any cell in the chart to load that Temperature & RH directly into the calculator'}
            </div>
          </div>

          <div className="pill-group" role="group" aria-label="Chart temperature unit">
            <button
              type="button"
              className={`pill-btn${chartUnit === 'c' ? ' active' : ''}`}
              onClick={() => setChartUnit('c')}
            >
              °C
            </button>
            <button
              type="button"
              className={`pill-btn${chartUnit === 'f' ? ' active' : ''}`}
              onClick={() => setChartUnit('f')}
            >
              °F
            </button>
          </div>
        </div>

        {/* Color Legend */}
        <div className="dew-legend" data-testid="dew-comfort-legend">
          {COMFORT_ZONES.map((z) => (
            <span
              key={z.id}
              className="dew-legend-item"
              style={{ background: z.bgTint, borderColor: z.color }}
            >
              <span className="dew-comfort-dot" style={{ background: z.color }} />
              <span>
                {vi ? z.labelVi : z.labelEn}{' '}
                <span className="mono" style={{ opacity: 0.8 }}>
                  ({chartUnit === 'c' ? z.rangeC : z.rangeF})
                </span>
              </span>
            </span>
          ))}
        </div>

        <div className="dew-table-wrap">
          <table className="dew-chart-table" data-testid="dew-chart-table">
            <thead>
              <tr>
                <th>{vi ? `T (${chartUnit === 'c' ? '°C' : '°F'}) \\ RH` : `T (${chartUnit === 'c' ? '°C' : '°F'}) \\ RH`}</th>
                {CHART_RHS.map((rh) => (
                  <th key={rh}>{rh}%</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chartData.map((row) => (
                <tr key={row.tC}>
                  <td className="dew-chart-row-head">
                    {chartUnit === 'c'
                      ? `${row.tC} °C`
                      : `${Math.round(tempFromC(row.tC, 'f'))} °F`}
                  </td>
                  {row.cells.map((cell) => {
                    const displayVal =
                      chartUnit === 'c'
                        ? cell.dewC.toFixed(1)
                        : tempFromC(cell.dewC, 'f').toFixed(0);
                    const isActive =
                      closestChartCell?.tC === row.tC && closestChartCell?.rh === cell.rh;
                    return (
                      <td key={cell.rh}>
                        <button
                          type="button"
                          className={`dew-chart-cell-btn${isActive ? ' is-active-cell' : ''}`}
                          style={{ background: cell.comfort.bgTint }}
                          onClick={() => applyPreset(row.tC, cell.rh, parsedPressHpa || 1013.25)}
                          title={`${row.tC}°C, ${cell.rh}% RH → Td = ${cell.dewC.toFixed(1)}°C (${
                            vi ? cell.comfort.labelVi : cell.comfort.labelEn
                          })`}
                        >
                          {displayVal}°
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Short Theory & Formula Explanation */}
      <div className="card dew-theory-card">
        <strong style={{ fontSize: 15, display: 'inline-flex', alignItems: 'center', gap: 7 }}>
          <BookOpen size={16} style={{ color: 'var(--accent)' }} />
          <span>
            {vi
              ? 'Lý thuyết ngắn gọn & Công thức tính Điểm sương (Dew Point)'
              : 'Dew Point Theory & Psychrometric Formulas'}
          </span>
        </strong>

        <div className="dew-theory-grid">
          <div className="dew-theory-text">
            {vi ? (
              <>
                <p style={{ margin: 0 }}>
                  <strong>Điểm sương (Dew Point, T_d)</strong> là nhiệt độ mà tại đó không khí ẩm
                  (ở áp suất và hàm lượng hơi nước không đổi) đạt trạng thái bão hòa (<strong>100% RH</strong>)
                  và hơi nước bắt đầu ngưng tụ thành giọt sương.
                </p>
                <p style={{ margin: 0 }}>
                  Khác với độ ẩm tương đối (phụ thuộc vào nhiệt độ hiện tại), điểm sương phản ánh
                  trực tiếp <strong>lượng hơi nước thực tế</strong> trong không khí — do đó là chỉ số
                  chuẩn để đánh giá mức độ tiện nghi (HVAC), phòng chống đọng sương trên tủ điện/bề mặt
                  lạnh, và kiểm soát chất lượng máy sấy khí nén công nghiệp.
                </p>
                <p style={{ margin: 0 }}>
                  Khi nhiệt độ không khí <strong>T</strong> tiến gần về <strong>T_d</strong> (độ chênh
                  T − T_d → 0), nguy cơ đọng sương và ăn mòn tăng cao. Nếu <strong>T_d &lt; 0 °C</strong>,
                  hơi nước sẽ đóng băng trực tiếp thành sương giá (<em>Frost Point</em>).
                </p>
              </>
            ) : (
              <>
                <p style={{ margin: 0 }}>
                  <strong>Dew Point (T_d)</strong> is the temperature to which moist air must be
                  cooled at constant pressure and water-vapour content to reach saturation (
                  <strong>100% RH</strong>), at which point water vapour begins to condense into liquid dew.
                </p>
                <p style={{ margin: 0 }}>
                  Unlike relative humidity (which shifts with air temperature), dew point directly
                  reflects the <strong>actual moisture content</strong> of air — making it the standard
                  metric for HVAC human comfort, preventing condensation on electrical panels/cold pipes,
                  and monitoring industrial compressed-air dryers.
                </p>
                <p style={{ margin: 0 }}>
                  When ambient temperature <strong>T</strong> approaches <strong>T_d</strong> (spread
                  T − T_d → 0), condensation occurs. When <strong>T_d &lt; 0 °C</strong>, water vapour
                  deposits directly as ice crystals (<em>Frost Point</em>).
                </p>
              </>
            )}
          </div>

          <div className="dew-formula-list">
            <div className="dew-formula-item">
              <span className="dew-formula-name">
                1. {vi ? 'Áp suất hơi bão hòa (Magnus-Tetens, Alduchov & Eskridge)' : 'Saturation Vapour Pressure (Magnus-Tetens)'}
              </span>
              <span className="dew-formula-expr">
                e_s(T) = 6.1094 × exp( (17.625 × T) / (243.04 + T) )  [hPa]
              </span>
            </div>

            <div className="dew-formula-item">
              <span className="dew-formula-name">
                2. {vi ? 'Áp suất hơi thực tế' : 'Actual Vapour Pressure'}
              </span>
              <span className="dew-formula-expr">
                e_a = (RH / 100) × e_s(T)  [hPa]
              </span>
            </div>

            <div className="dew-formula-item">
              <span className="dew-formula-name">
                3. {vi ? 'Nhiệt độ Điểm sương (Nghịch đảo Magnus)' : 'Dew Point Temperature (Inverse Magnus)'}
              </span>
              <span className="dew-formula-expr">
                γ = ln(RH / 100) + (17.625 × T) / (243.04 + T)  ⇒  T_d = (243.04 × γ) / (17.625 − γ)  [°C]
              </span>
            </div>

            <div className="dew-formula-item">
              <span className="dew-formula-name">
                4. {vi ? 'Độ ẩm tuyệt đối (Khí lý tưởng)' : 'Absolute Humidity (Ideal Gas Law)'}
              </span>
              <span className="dew-formula-expr">
                AH = (2.16679 × e_a [Pa]) / (T + 273.15)  [g/m³]
              </span>
            </div>

            <div className="dew-formula-item">
              <span className="dew-formula-name">
                5. {vi ? 'Nồng độ ẩm theo thể tích & theo khối lượng' : 'Moisture Volume & Weight Concentration'}
              </span>
              <span className="dew-formula-expr">
                ppm_v = (e_a / P) × 10⁶  |  ppm_w = 0.62198 × (e_a / (P − e_a)) × 10⁶
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
