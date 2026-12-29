import React, { useMemo, useState } from 'react';
import {
  Zap,
  GitBranch,
  Cable,
  ShieldCheck,
  Wrench,
  Copy,
  Check,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';
import {
  AMBIENT_DERATING,
  LOAD_TYPE_PROFILES,
  SQRT3,
  STANDARD_CABLES,
  calculateCableSizing,
  calculateCapacitorBank,
  calculateEnergyCost,
  calculateMotorSpeedTorque,
  calculatePower,
  calculateStarDelta,
  calculateVoltageDrop,
  formatElecNum,
  getBaseAmpacity,
  selectCircuitBreaker,
  solveOhmsLaw,
  type ConductorMaterial,
  type ConnectionType,
  type ElectricalSubTab,
  type InsulationType,
  type LoadType,
  type OhmPair,
  type PhaseSystem,
  type PowerSolveMode,
} from '../utils/electricalCalc';
import { useI18n } from '../i18n/I18nContext';
import './ElectricalPanel.css';

function parseNum(text: string): number {
  const clean = text.replace(/,/g, '').trim();
  if (!clean || clean === '-' || clean === '.' || clean === '-.') return NaN;
  return Number(clean);
}

export const ElectricalPanel: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [subTab, setSubTab] = useState<ElectricalSubTab>('power');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1300);
    } catch {
      // ignore clipboard errors
    }
  };

  /* ------------------------------------------------------------------------
     1. POWER (S, P, Q) STATE
     ------------------------------------------------------------------------ */
  const [pwrSystem, setPwrSystem] = useState<PhaseSystem>('3ph');
  const [pwrMode, setPwrMode] = useState<PowerSolveMode>('from-ui');
  const [pwrVoltage, setPwrVoltage] = useState<string>('380');
  const [pwrCurrent, setPwrCurrent] = useState<string>('20');
  const [pwrPKw, setPwrPKw] = useState<string>('11');
  const [pwrQKvar, setPwrQKvar] = useState<string>('6.8');
  const [pwrCosPhi, setPwrCosPhi] = useState<string>('0.85');
  const [pwrEff, setPwrEff] = useState<string>('100');

  const pwrRes = useMemo(
    () =>
      calculatePower({
        system: pwrSystem,
        mode: pwrMode,
        voltageV: parseNum(pwrVoltage),
        currentA: parseNum(pwrCurrent),
        pKw: parseNum(pwrPKw),
        qKvar: parseNum(pwrQKvar),
        cosPhi: parseNum(pwrCosPhi),
        efficiencyPct: parseNum(pwrEff),
      }),
    [pwrSystem, pwrMode, pwrVoltage, pwrCurrent, pwrPKw, pwrQKvar, pwrCosPhi, pwrEff]
  );

  /* ------------------------------------------------------------------------
     2. STAR (Y) / DELTA (Δ) LINE & PHASE STATE
     ------------------------------------------------------------------------ */
  const [sdConn, setSdConn] = useState<ConnectionType>('star');
  const [sdULine, setSdULine] = useState<string>('380');
  const [sdUPhase, setSdUPhase] = useState<string>('219.39');
  const [sdILine, setSdILine] = useState<string>('22');
  const [sdIPhase, setSdIPhase] = useState<string>('22');
  const [sdCosPhi, setSdCosPhi] = useState<string>('0.85');

  const syncSdConn = (nextConn: ConnectionType, curULine = sdULine, curILine = sdILine) => {
    setSdConn(nextConn);
    const uL = parseNum(curULine);
    const iL = parseNum(curILine);
    if (Number.isFinite(uL)) {
      const uP = nextConn === 'star' ? uL / SQRT3 : uL;
      setSdUPhase(String(Number(uP.toFixed(2))));
    }
    if (Number.isFinite(iL)) {
      const iP = nextConn === 'star' ? iL : iL / SQRT3;
      setSdIPhase(String(Number(iP.toFixed(2))));
    }
  };

  const handleSdULine = (val: string) => {
    setSdULine(val);
    const uL = parseNum(val);
    if (!Number.isFinite(uL)) {
      setSdUPhase('');
      return;
    }
    const uP = sdConn === 'star' ? uL / SQRT3 : uL;
    setSdUPhase(String(Number(uP.toFixed(2))));
  };

  const handleSdUPhase = (val: string) => {
    setSdUPhase(val);
    const uP = parseNum(val);
    if (!Number.isFinite(uP)) {
      setSdULine('');
      return;
    }
    const uL = sdConn === 'star' ? uP * SQRT3 : uP;
    setSdULine(String(Number(uL.toFixed(2))));
  };

  const handleSdILine = (val: string) => {
    setSdILine(val);
    const iL = parseNum(val);
    if (!Number.isFinite(iL)) {
      setSdIPhase('');
      return;
    }
    const iP = sdConn === 'star' ? iL : iL / SQRT3;
    setSdIPhase(String(Number(iP.toFixed(2))));
  };

  const handleSdIPhase = (val: string) => {
    setSdIPhase(val);
    const iP = parseNum(val);
    if (!Number.isFinite(iP)) {
      setSdILine('');
      return;
    }
    const iL = sdConn === 'star' ? iP : iP * SQRT3;
    setSdILine(String(Number(iL.toFixed(2))));
  };

  const sdRes = useMemo(
    () =>
      calculateStarDelta({
        connection: sdConn,
        uLine: parseNum(sdULine),
        iLine: parseNum(sdILine),
        cosPhi: parseNum(sdCosPhi),
      }),
    [sdConn, sdULine, sdILine, sdCosPhi]
  );

  /* ------------------------------------------------------------------------
     3. CABLE CROSS-SECTION & VOLTAGE DROP STATE
     ------------------------------------------------------------------------ */
  const [cabSystem, setCabSystem] = useState<PhaseSystem>('3ph');
  const [cabInputBy, setCabInputBy] = useState<'current' | 'power'>('current');
  const [cabCurrent, setCabCurrent] = useState<string>('32');
  const [cabPowerKw, setCabPowerKw] = useState<string>('15');
  const [cabVoltage, setCabVoltage] = useState<string>('380');
  const [cabCosPhi, setCabCosPhi] = useState<string>('0.85');
  const [cabLength, setCabLength] = useState<string>('50');
  const [cabMaxDrop, setCabMaxDrop] = useState<string>('3');
  const [cabMaterial, setCabMaterial] = useState<ConductorMaterial>('cu');
  const [cabInsulation, setCabInsulation] = useState<InsulationType>('pvc70');
  const [cabAmbientTemp, setCabAmbientTemp] = useState<number>(30);
  const [cabGroupFactor, setCabGroupFactor] = useState<number>(1.0);

  const cabEffectiveCurrent = useMemo(() => {
    if (cabInputBy === 'current') return parseNum(cabCurrent);
    const pKw = parseNum(cabPowerKw);
    const u = parseNum(cabVoltage);
    const pf = cabSystem === 'dc' ? 1 : Math.max(0.1, Math.min(1, parseNum(cabCosPhi) || 0.85));
    if (!Number.isFinite(pKw) || !Number.isFinite(u) || u <= 0) return NaN;
    const factor = cabSystem === '3ph' ? SQRT3 : 1;
    return (pKw * 1000) / (factor * u * pf);
  }, [cabInputBy, cabCurrent, cabPowerKw, cabVoltage, cabCosPhi, cabSystem]);

  const cabAmbientFactor = useMemo(() => {
    const row = AMBIENT_DERATING[cabInsulation].find((x) => x.tempC === cabAmbientTemp);
    return row?.factor ?? 1.0;
  }, [cabInsulation, cabAmbientTemp]);

  const cabRes = useMemo(
    () =>
      calculateCableSizing({
        system: cabSystem,
        currentA: cabEffectiveCurrent,
        voltageV: parseNum(cabVoltage),
        lengthM: parseNum(cabLength),
        cosPhi: parseNum(cabCosPhi),
        maxDropPct: parseNum(cabMaxDrop),
        material: cabMaterial,
        insulation: cabInsulation,
        ambientFactor: cabAmbientFactor,
        groupFactor: cabGroupFactor,
      }),
    [
      cabSystem,
      cabEffectiveCurrent,
      cabVoltage,
      cabLength,
      cabCosPhi,
      cabMaxDrop,
      cabMaterial,
      cabInsulation,
      cabAmbientFactor,
      cabGroupFactor,
    ]
  );

  /* ------------------------------------------------------------------------
     4. CB SELECTION STATE
     ------------------------------------------------------------------------ */
  const [cbSystem, setCbSystem] = useState<PhaseSystem>('3ph');
  const [cbInputBy, setCbInputBy] = useState<'current' | 'power'>('current');
  const [cbCurrent, setCbCurrent] = useState<string>('22');
  const [cbPowerKw, setCbPowerKw] = useState<string>('11');
  const [cbVoltage, setCbVoltage] = useState<string>('380');
  const [cbCosPhi, setCbCosPhi] = useState<string>('0.85');
  const [cbEff, setCbEff] = useState<string>('90');
  const [cbLoadType, setCbLoadType] = useState<LoadType>('inductive-dol');
  const [cbUseCustomFactor, setCbUseCustomFactor] = useState<boolean>(false);
  const [cbCustomFactor, setCbCustomFactor] = useState<string>('1.6');

  const cbEffectiveCurrent = useMemo(() => {
    if (cbInputBy === 'current') return parseNum(cbCurrent);
    const pKw = parseNum(cbPowerKw);
    const u = parseNum(cbVoltage);
    const pf = cbSystem === 'dc' ? 1 : Math.max(0.1, Math.min(1, parseNum(cbCosPhi) || 0.85));
    const eff = Math.max(10, Math.min(100, parseNum(cbEff) || 100)) / 100;
    if (!Number.isFinite(pKw) || !Number.isFinite(u) || u <= 0) return NaN;
    const factor = cbSystem === '3ph' ? SQRT3 : 1;
    return (pKw * 1000) / (factor * u * pf * eff);
  }, [cbInputBy, cbCurrent, cbPowerKw, cbVoltage, cbCosPhi, cbEff, cbSystem]);

  const cbRes = useMemo(
    () =>
      selectCircuitBreaker({
        system: cbSystem,
        loadCurrentA: cbEffectiveCurrent,
        loadType: cbLoadType,
        customFactor: cbUseCustomFactor ? parseNum(cbCustomFactor) : undefined,
      }),
    [cbSystem, cbEffectiveCurrent, cbLoadType, cbUseCustomFactor, cbCustomFactor]
  );

  /* ------------------------------------------------------------------------
     5. ELECTRICIAN EXTRAS STATE
     ------------------------------------------------------------------------ */
  // 5A. Capacitor Bank (cosφ correction)
  const [capPKw, setCapPKw] = useState<string>('100');
  const [capPf1, setCapPf1] = useState<string>('0.72');
  const [capPf2, setCapPf2] = useState<string>('0.95');
  const [capU, setCapU] = useState<string>('380');
  const [capFreq, setCapFreq] = useState<string>('50');
  const capRes = useMemo(
    () =>
      calculateCapacitorBank({
        pKw: parseNum(capPKw),
        cosPhi1: parseNum(capPf1),
        cosPhi2: parseNum(capPf2),
        voltageV: parseNum(capU),
        freqHz: parseNum(capFreq),
      }),
    [capPKw, capPf1, capPf2, capU, capFreq]
  );

  // 5B. Ohm's Law Solver
  const [ohmPair, setOhmPair] = useState<OhmPair>('ur');
  const [ohmValA, setOhmValA] = useState<string>('24');
  const [ohmValB, setOhmValB] = useState<string>('120');
  const ohmRes = useMemo(
    () => solveOhmsLaw(ohmPair, parseNum(ohmValA), parseNum(ohmValB)),
    [ohmPair, ohmValA, ohmValB]
  );

  // 5C. Motor RPM & Torque
  const [motFreq, setMotFreq] = useState<string>('50');
  const [motPoles, setMotPoles] = useState<number>(4);
  const [motSlip, setMotSlip] = useState<string>('3.5');
  const [motPowerKw, setMotPowerKw] = useState<string>('7.5');
  const motRes = useMemo(
    () =>
      calculateMotorSpeedTorque({
        freqHz: parseNum(motFreq),
        poles: motPoles,
        slipPct: parseNum(motSlip),
        powerKw: parseNum(motPowerKw),
      }),
    [motFreq, motPoles, motSlip, motPowerKw]
  );

  // 5D. Energy Cost Estimator
  const [enPowerKw, setEnPowerKw] = useState<string>('2.2');
  const [enHours, setEnHours] = useState<string>('8');
  const [enDays, setEnDays] = useState<string>('26');
  const [enPrice, setEnPrice] = useState<string>('2500');
  const enRes = useMemo(
    () =>
      calculateEnergyCost({
        powerKw: parseNum(enPowerKw),
        hoursPerDay: parseNum(enHours),
        daysPerMonth: parseNum(enDays),
        unitPriceVnd: parseNum(enPrice),
      }),
    [enPowerKw, enHours, enDays, enPrice]
  );

  const subTabs: { id: ElectricalSubTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'power',
      label: vi ? 'Công suất S, P, Q' : 'Power (S, P, Q)',
      icon: <Zap size={15} />,
    },
    {
      id: 'star-delta',
      label: vi ? 'Dây / Pha (Y–Δ)' : 'Line / Phase (Y–Δ)',
      icon: <GitBranch size={15} />,
    },
    {
      id: 'cable',
      label: vi ? 'Tiết diện dây & Sụt áp' : 'Cable & Voltage Drop',
      icon: <Cable size={15} />,
    },
    {
      id: 'cb',
      label: vi ? 'Chọn CB (Trở/Cảm/Dung)' : 'CB Selection',
      icon: <ShieldCheck size={15} />,
    },
    {
      id: 'extras',
      label: vi ? 'Tiện ích nghề điện' : 'Electrician Extras',
      icon: <Wrench size={15} />,
    },
  ];

  // Dynamic Power Triangle SVG geometry
  const triangleSvg = useMemo(() => {
    const baseLen = 170;
    const angleRad = pwrRes.valid ? (pwrRes.angleDeg * Math.PI) / 180 : Math.PI / 6;
    const clampedRad = Math.max(0.08, Math.min(1.42, angleRad));
    const px = 30 + baseLen * Math.cos(clampedRad);
    const py = 128 - baseLen * Math.sin(clampedRad);
    return { x0: 30, y0: 128, x1: px, y1: py };
  }, [pwrRes]);

  const ohmLabels: Record<OhmPair, [string, string]> = {
    ui: ['U (V)', 'I (A)'],
    ur: ['U (V)', 'R (Ω)'],
    ir: ['I (A)', 'R (Ω)'],
    up: ['U (V)', 'P (W)'],
    ip: ['I (A)', 'P (W)'],
    rp: ['R (Ω)', 'P (W)'],
  };

  return (
    <div className="elec-root" data-testid="electrical-panel">
      {/* Sub-navigation strip */}
      <div className="elec-subnav" role="tablist">
        {subTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={subTab === t.id}
            className={`elec-subtab-btn${subTab === t.id ? ' active' : ''}`}
            onClick={() => setSubTab(t.id)}
            data-testid={`elec-subtab-${t.id}`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* ====================================================================
          SUB-TAB 1: POWER (S, P, Q)
          ==================================================================== */}
      {subTab === 'power' && (
        <div className="elec-section-stack">
          <div className="card elec-card">
            <div className="elec-card-head">
              <div>
                <h2 className="elec-title">
                  {vi
                    ? 'Tính toán công suất Biểu kiến (S), Tác dụng (P), Phản kháng (Q)'
                    : 'Apparent (S), Active (P) & Reactive (Q) Power Calculator'}
                </h2>
                <span className="elec-subtitle">
                  {vi
                    ? 'Hỗ trợ hệ 1 pha, 3 pha và 1 chiều (DC) — tính theo U, I hoặc công suất P, Q'
                    : 'Supports 1-phase, 3-phase AC & DC — solve from U/I, P, or P/Q'}
                </span>
              </div>

              <div className="elec-pill-row">
                {(
                  [
                    { id: '1ph', label: vi ? '1 Pha (AC)' : '1-Phase' },
                    { id: '3ph', label: vi ? '3 Pha (AC)' : '3-Phase' },
                    { id: 'dc', label: 'DC' },
                  ] as { id: PhaseSystem; label: string }[]
                ).map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    className={`category-chip${pwrSystem === sys.id ? ' active' : ''}`}
                    onClick={() => {
                      setPwrSystem(sys.id);
                      if (sys.id === '1ph') setPwrVoltage('220');
                      else if (sys.id === '3ph') setPwrVoltage('380');
                      else setPwrVoltage('24');
                    }}
                  >
                    {sys.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Solve Mode & Quick Voltage Presets */}
            <div className="elec-controls-bar">
              <div className="elec-pill-row">
                <span className="elec-inline-label">{vi ? 'Chế độ tính:' : 'Solve from:'}</span>
                {(
                  [
                    { id: 'from-ui', label: vi ? 'Từ U, I, cosφ → S, P, Q' : 'U, I, cosφ → S, P, Q' },
                    { id: 'from-p', label: vi ? 'Từ P (kW) → I, S, Q' : 'P (kW) → I, S, Q' },
                    { id: 'from-pq', label: vi ? 'Từ P & Q → S, cosφ, I' : 'P & Q → S, cosφ, I' },
                  ] as { id: PowerSolveMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className={`preset-chip${pwrMode === m.id ? ' active' : ''}`}
                    onClick={() => setPwrMode(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="elec-pill-row">
                <span className="elec-inline-label">{vi ? 'Điện áp mẫu:' : 'Voltages:'}</span>
                {[
                  { label: '24V DC', u: '24', s: 'dc' as PhaseSystem },
                  { label: '220V 1Φ', u: '220', s: '1ph' as PhaseSystem },
                  { label: '380V 3Φ', u: '380', s: '3ph' as PhaseSystem },
                  { label: '400V 3Φ', u: '400', s: '3ph' as PhaseSystem },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className="preset-chip"
                    onClick={() => {
                      setPwrSystem(p.s);
                      setPwrVoltage(p.u);
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Inputs Grid */}
            <div className="elec-form-grid">
              <div className="elec-field">
                <label htmlFor="pwr-u">{vi ? 'Điện áp U (V)' : 'Voltage U (V)'}</label>
                <input
                  id="pwr-u"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={pwrVoltage}
                  onChange={(e) => setPwrVoltage(e.target.value)}
                />
              </div>

              {pwrMode === 'from-ui' && (
                <div className="elec-field">
                  <label htmlFor="pwr-i">{vi ? 'Dòng điện I (A)' : 'Current I (A)'}</label>
                  <input
                    id="pwr-i"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={pwrCurrent}
                    onChange={(e) => setPwrCurrent(e.target.value)}
                  />
                </div>
              )}

              {(pwrMode === 'from-p' || pwrMode === 'from-pq') && (
                <div className="elec-field">
                  <label htmlFor="pwr-p">{vi ? 'Công suất tác dụng P (kW)' : 'Active Power P (kW)'}</label>
                  <input
                    id="pwr-p"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={pwrPKw}
                    onChange={(e) => setPwrPKw(e.target.value)}
                  />
                </div>
              )}

              {pwrMode === 'from-pq' && pwrSystem !== 'dc' && (
                <div className="elec-field">
                  <label htmlFor="pwr-q">
                    {vi ? 'Công suất phản kháng Q (kVAr)' : 'Reactive Power Q (kVAr)'}
                  </label>
                  <input
                    id="pwr-q"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={pwrQKvar}
                    onChange={(e) => setPwrQKvar(e.target.value)}
                  />
                </div>
              )}

              {pwrMode !== 'from-pq' && pwrSystem !== 'dc' && (
                <div className="elec-field">
                  <label htmlFor="pwr-pf">
                    {vi ? 'Hệ số công suất cos φ (0.01–1)' : 'Power Factor cos φ (0.01–1)'}
                  </label>
                  <input
                    id="pwr-pf"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={pwrCosPhi}
                    onChange={(e) => setPwrCosPhi(e.target.value)}
                  />
                </div>
              )}

              {pwrMode !== 'from-pq' && (
                <div className="elec-field">
                  <label htmlFor="pwr-eff">
                    {vi ? 'Hiệu suất động cơ/tải η (%)' : 'Efficiency η (%)'}
                  </label>
                  <input
                    id="pwr-eff"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={pwrEff}
                    onChange={(e) => setPwrEff(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Results + Power Triangle */}
          <div className="elec-two-col">
            <div className="card elec-card">
              <strong style={{ fontSize: 14.5 }}>
                {vi ? 'Kết quả công suất S, P, Q & Dòng điện' : 'Power & Current Readout'}
              </strong>
              <div className="elec-kpi-grid">
                <div className="elec-kpi highlight">
                  <div className="elec-kpi-top">
                    <span>{vi ? 'Công suất tác dụng (P)' : 'Active Power (P)'}</span>
                    <button
                      type="button"
                      className="icon-btn elec-mini-copy"
                      onClick={() => handleCopy('p-kw', formatElecNum(pwrRes.pWatts / 1000, 3))}
                    >
                      {copiedId === 'p-kw' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(pwrRes.pWatts / 1000, 3)} <small>kW</small>
                  </div>
                  <div className="elec-kpi-sub mono">{formatElecNum(pwrRes.pWatts, 1)} W</div>
                </div>

                <div className="elec-kpi">
                  <div className="elec-kpi-top">
                    <span>{vi ? 'Công suất biểu kiến (S)' : 'Apparent Power (S)'}</span>
                    <button
                      type="button"
                      className="icon-btn elec-mini-copy"
                      onClick={() => handleCopy('s-kva', formatElecNum(pwrRes.sVa / 1000, 3))}
                    >
                      {copiedId === 's-kva' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(pwrRes.sVa / 1000, 3)} <small>kVA</small>
                  </div>
                  <div className="elec-kpi-sub mono">{formatElecNum(pwrRes.sVa, 1)} VA</div>
                </div>

                <div className="elec-kpi">
                  <div className="elec-kpi-top">
                    <span>{vi ? 'Công suất phản kháng (Q)' : 'Reactive Power (Q)'}</span>
                    <button
                      type="button"
                      className="icon-btn elec-mini-copy"
                      onClick={() => handleCopy('q-kvar', formatElecNum(pwrRes.qVar / 1000, 3))}
                    >
                      {copiedId === 'q-kvar' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(pwrRes.qVar / 1000, 3)} <small>kVAr</small>
                  </div>
                  <div className="elec-kpi-sub mono">{formatElecNum(pwrRes.qVar, 1)} VAr</div>
                </div>

                <div className="elec-kpi accent-info">
                  <div className="elec-kpi-top">
                    <span>{vi ? 'Dòng điện (I)' : 'Line Current (I)'}</span>
                    <button
                      type="button"
                      className="icon-btn elec-mini-copy"
                      onClick={() => handleCopy('pwr-i', formatElecNum(pwrRes.currentA, 2))}
                    >
                      {copiedId === 'pwr-i' ? <Check size={12} /> : <Copy size={12} />}
                    </button>
                  </div>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(pwrRes.currentA, 2)} <small>A</small>
                  </div>
                  <div className="elec-kpi-sub mono">
                    cosφ = {formatElecNum(pwrRes.cosPhi, 3)} · φ = {formatElecNum(pwrRes.angleDeg, 1)}°
                  </div>
                </div>
              </div>
            </div>

            <div className="card elec-card">
              <strong style={{ fontSize: 14.5 }}>
                {vi ? 'Tam giác công suất & Công thức' : 'Power Triangle & Formulas'}
              </strong>
              <div className="elec-diagram-box">
                <svg viewBox="0 0 260 150" className="elec-svg" aria-label="Power triangle">
                  <line
                    x1={triangleSvg.x0}
                    y1={triangleSvg.y0}
                    x2={triangleSvg.x1}
                    y2={triangleSvg.y0}
                    stroke="var(--accent)"
                    strokeWidth="3"
                  />
                  <line
                    x1={triangleSvg.x1}
                    y1={triangleSvg.y0}
                    x2={triangleSvg.x1}
                    y2={triangleSvg.y1}
                    stroke="var(--info)"
                    strokeWidth="3"
                  />
                  <line
                    x1={triangleSvg.x0}
                    y1={triangleSvg.y0}
                    x2={triangleSvg.x1}
                    y2={triangleSvg.y1}
                    stroke="var(--success)"
                    strokeWidth="3"
                  />
                  <text
                    x={(triangleSvg.x0 + triangleSvg.x1) / 2}
                    y={triangleSvg.y0 + 16}
                    textAnchor="middle"
                    fill="var(--accent)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    P = {formatElecNum(pwrRes.pWatts / 1000, 2)} kW
                  </text>
                  <text
                    x={triangleSvg.x1 + 8}
                    y={(triangleSvg.y0 + triangleSvg.y1) / 2 + 4}
                    fill="var(--info)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    Q = {formatElecNum(pwrRes.qVar / 1000, 2)} kVAr
                  </text>
                  <text
                    x={(triangleSvg.x0 + triangleSvg.x1) / 2 - 12}
                    y={(triangleSvg.y0 + triangleSvg.y1) / 2 - 8}
                    textAnchor="middle"
                    fill="var(--success)"
                    fontSize="11"
                    fontWeight="700"
                  >
                    S = {formatElecNum(pwrRes.sVa / 1000, 2)} kVA
                  </text>
                  <text
                    x={triangleSvg.x0 + 24}
                    y={triangleSvg.y0 - 7}
                    fill="var(--text-secondary)"
                    fontSize="10.5"
                    fontWeight="600"
                  >
                    φ={formatElecNum(pwrRes.angleDeg, 1)}°
                  </text>
                </svg>
              </div>
              <div className="elec-formula-list mono">
                {pwrSystem === '3ph' ? (
                  <>
                    <div>S = √3 · U · I</div>
                    <div>P = √3 · U · I · cos φ · η</div>
                    <div>Q = √3 · U · I · sin φ = √(S² − P²)</div>
                  </>
                ) : pwrSystem === '1ph' ? (
                  <>
                    <div>S = U · I</div>
                    <div>P = U · I · cos φ · η</div>
                    <div>Q = U · I · sin φ = √(S² − P²)</div>
                  </>
                ) : (
                  <>
                    <div>P = U · I · η (DC: cos φ = 1, Q = 0)</div>
                    <div>I = P / (U · η)</div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: LINE / PHASE VOLTAGE & CURRENT (STAR Y / DELTA Δ)
          ==================================================================== */}
      {subTab === 'star-delta' && (
        <div className="elec-section-stack">
          <div className="card elec-card">
            <div className="elec-card-head">
              <div>
                <h2 className="elec-title">
                  {vi
                    ? 'Tính điện áp & dòng điện Dây / Pha (Đấu Sao Y — Tam giác Δ)'
                    : '3-Phase Line / Phase Voltage & Current (Star Y — Delta Δ)'}
                </h2>
                <span className="elec-subtitle">
                  {vi
                    ? 'Nhập trực tiếp giá trị Dây hoặc Pha để quy đổi 2 chiều tức thì'
                    : 'Enter either Line or Phase values for instant bidirectional conversion'}
                </span>
              </div>

              <div className="elec-pill-row">
                <button
                  type="button"
                  className={`category-chip${sdConn === 'star' ? ' active' : ''}`}
                  onClick={() => syncSdConn('star')}
                >
                  {vi ? 'Đấu Sao (Y)' : 'Star (Y)'}
                </button>
                <button
                  type="button"
                  className={`category-chip${sdConn === 'delta' ? ' active' : ''}`}
                  onClick={() => syncSdConn('delta')}
                >
                  {vi ? 'Đấu Tam giác (Δ)' : 'Delta (Δ)'}
                </button>
              </div>
            </div>

            <div className="elec-pill-row">
              <span className="elec-inline-label">{vi ? 'Lưới điện chuẩn:' : 'Standard Grids:'}</span>
              {[
                { label: '380V / 220V', u: '380' },
                { label: '400V / 230V', u: '400' },
                { label: '440V / 254V', u: '440' },
                { label: '660V / 380V', u: '660' },
              ].map((g) => (
                <button
                  key={g.label}
                  type="button"
                  className="preset-chip"
                  onClick={() => handleSdULine(g.u)}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="elec-two-col">
              {/* Voltage Pair */}
              <div className="elec-box">
                <div className="elec-box-head">
                  <strong>{vi ? 'Điện áp Dây ⇄ Pha' : 'Line ⇄ Phase Voltage'}</strong>
                  <span className="converter-formula-pill">
                    {sdConn === 'star' ? 'Ud = √3 · Up' : 'Ud = Up'}
                  </span>
                </div>
                <div className="elec-pair-inputs">
                  <div className="elec-field">
                    <label htmlFor="sd-ul">{vi ? 'Điện áp dây Ud (V)' : 'Line Voltage UL (V)'}</label>
                    <input
                      id="sd-ul"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={sdULine}
                      onChange={(e) => handleSdULine(e.target.value)}
                    />
                  </div>
                  <div className="elec-field">
                    <label htmlFor="sd-up">{vi ? 'Điện áp pha Up (V)' : 'Phase Voltage UPh (V)'}</label>
                    <input
                      id="sd-up"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={sdUPhase}
                      onChange={(e) => handleSdUPhase(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Current Pair */}
              <div className="elec-box">
                <div className="elec-box-head">
                  <strong>{vi ? 'Dòng điện Dây ⇄ Pha' : 'Line ⇄ Phase Current'}</strong>
                  <span className="converter-formula-pill">
                    {sdConn === 'star' ? 'Id = Ip' : 'Id = √3 · Ip'}
                  </span>
                </div>
                <div className="elec-pair-inputs">
                  <div className="elec-field">
                    <label htmlFor="sd-il">{vi ? 'Dòng điện dây Id (A)' : 'Line Current IL (A)'}</label>
                    <input
                      id="sd-il"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={sdILine}
                      onChange={(e) => handleSdILine(e.target.value)}
                    />
                  </div>
                  <div className="elec-field">
                    <label htmlFor="sd-ip">{vi ? 'Dòng điện pha Ip (A)' : 'Phase Current IPh (A)'}</label>
                    <input
                      id="sd-ip"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={sdIPhase}
                      onChange={(e) => handleSdIPhase(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="elec-form-grid" style={{ maxWidth: 260 }}>
              <div className="elec-field">
                <label htmlFor="sd-pf">cos φ</label>
                <input
                  id="sd-pf"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={sdCosPhi}
                  onChange={(e) => setSdCosPhi(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Practical Star-Delta Motor Starter Sizing Card */}
          <div className="card elec-card">
            <strong style={{ fontSize: 14.5 }}>
              {vi
                ? 'Thông số mạch khởi động Sao – Tam giác (Y/Δ) theo dòng định mức Id'
                : 'Practical Star–Delta (Y/Δ) Motor Starter Reference (based on IL)'}
            </strong>
            <div className="elec-kpi-grid four">
              <div className="elec-kpi">
                <span className="elec-kpi-top">{vi ? 'Công suất 3 pha (P / S)' : '3-Phase Power'}</span>
                <div className="elec-kpi-val mono">
                  {formatElecNum(sdRes.pKw, 2)} <small>kW</small>
                </div>
                <div className="elec-kpi-sub mono">S = {formatElecNum(sdRes.sKva, 2)} kVA</div>
              </div>

              <div className="elec-kpi">
                <span className="elec-kpi-top">
                  {vi ? 'Khởi động trực tiếp (DOL ~6×In)' : 'DOL Start (~6×In)'}
                </span>
                <div className="elec-kpi-val mono">
                  {formatElecNum(sdRes.dolStartingCurrentA, 1)} <small>A</small>
                </div>
                <div className="elec-kpi-sub">
                  {vi ? 'Dòng mở máy đỉnh' : 'Peak direct inrush'}
                </div>
              </div>

              <div className="elec-kpi highlight">
                <span className="elec-kpi-top">
                  {vi ? 'Khởi động Sao (Y = 1/3 DOL)' : 'Star Start (1/3 DOL)'}
                </span>
                <div className="elec-kpi-val mono">
                  {formatElecNum(sdRes.starStartingCurrentA, 1)} <small>A</small>
                </div>
                <div className="elec-kpi-sub">
                  {vi ? 'Giảm 3 lần dòng & mô-men' : '3× lower current & torque'}
                </div>
              </div>

              <div className="elec-kpi accent-info">
                <span className="elec-kpi-top">
                  {vi ? 'Chọn Contactor & Rơ-le nhiệt' : 'Contactor & Overload'}
                </span>
                <div className="elec-kpi-val mono">
                  {formatElecNum(sdRes.contactorMainDeltaA, 1)} <small>A</small>
                </div>
                <div className="elec-kpi-sub mono">
                  KM_Chính/Δ ≥ {formatElecNum(sdRes.contactorMainDeltaA, 1)}A · KM_Y ≥{' '}
                  {formatElecNum(sdRes.contactorStarA, 1)}A
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 3: CABLE CROSS-SECTION & VOLTAGE DROP
          ==================================================================== */}
      {subTab === 'cable' && (
        <div className="elec-section-stack">
          <div className="card elec-card">
            <div className="elec-card-head">
              <div>
                <h2 className="elec-title">
                  {vi
                    ? 'Tính toán tiết diện dây dẫn & Kiểm tra sụt áp (IEC / TCVN)'
                    : 'Cable Cross-Section & Voltage Drop Calculator (IEC 60364)'}
                </h2>
                <span className="elec-subtitle">
                  {vi
                    ? 'Tự động chọn tiết diện chuẩn thỏa mãn đồng thời dòng phát nóng cho phép (Iz) và độ sụt áp (ΔU%)'
                    : 'Automatically selects standard cable size meeting both derated ampacity (Iz) and voltage drop (ΔU%)'}
                </span>
              </div>

              <div className="elec-pill-row">
                {(
                  [
                    { id: '1ph', label: vi ? '1 Pha' : '1-Phase' },
                    { id: '3ph', label: vi ? '3 Pha' : '3-Phase' },
                    { id: 'dc', label: 'DC' },
                  ] as { id: PhaseSystem; label: string }[]
                ).map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    className={`category-chip${cabSystem === sys.id ? ' active' : ''}`}
                    onClick={() => {
                      setCabSystem(sys.id);
                      if (sys.id === '1ph') setCabVoltage('220');
                      else if (sys.id === '3ph') setCabVoltage('380');
                      else setCabVoltage('24');
                    }}
                  >
                    {sys.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="elec-controls-bar">
              <div className="elec-pill-row">
                <span className="elec-inline-label">{vi ? 'Nhập theo:' : 'Input by:'}</span>
                <button
                  type="button"
                  className={`preset-chip${cabInputBy === 'current' ? ' active' : ''}`}
                  onClick={() => setCabInputBy('current')}
                >
                  {vi ? 'Dòng điện I (A)' : 'Current I (A)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${cabInputBy === 'power' ? ' active' : ''}`}
                  onClick={() => setCabInputBy('power')}
                >
                  {vi ? 'Công suất P (kW)' : 'Power P (kW)'}
                </button>
              </div>

              <div className="elec-pill-row">
                <span className="elec-inline-label">{vi ? 'ΔU% chuẩn:' : 'Max ΔU%:'}</span>
                {[
                  { label: vi ? '3% (Chiếu sáng)' : '3% (Lighting)', v: '3' },
                  { label: vi ? '5% (Động lực)' : '5% (Motor/Power)', v: '5' },
                ].map((d) => (
                  <button
                    key={d.v}
                    type="button"
                    className={`preset-chip${cabMaxDrop === d.v ? ' active' : ''}`}
                    onClick={() => setCabMaxDrop(d.v)}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="elec-form-grid">
              {cabInputBy === 'current' ? (
                <div className="elec-field">
                  <label htmlFor="cab-i">{vi ? 'Dòng tải I (A)' : 'Load Current I (A)'}</label>
                  <input
                    id="cab-i"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={cabCurrent}
                    onChange={(e) => setCabCurrent(e.target.value)}
                  />
                </div>
              ) : (
                <div className="elec-field">
                  <label htmlFor="cab-p">
                    {vi ? 'Công suất tải P (kW)' : 'Load Power P (kW)'} (I ≈{' '}
                    {formatElecNum(cabEffectiveCurrent, 1)} A)
                  </label>
                  <input
                    id="cab-p"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={cabPowerKw}
                    onChange={(e) => setCabPowerKw(e.target.value)}
                  />
                </div>
              )}

              <div className="elec-field">
                <label htmlFor="cab-u">{vi ? 'Điện áp U (V)' : 'Voltage U (V)'}</label>
                <input
                  id="cab-u"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={cabVoltage}
                  onChange={(e) => setCabVoltage(e.target.value)}
                />
              </div>

              <div className="elec-field">
                <label htmlFor="cab-len">{vi ? 'Chiều dài tuyến L (m)' : 'One-way Length L (m)'}</label>
                <input
                  id="cab-len"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={cabLength}
                  onChange={(e) => setCabLength(e.target.value)}
                />
              </div>

              <div className="elec-field">
                <label htmlFor="cab-drop">{vi ? 'Sụt áp cho phép ΔU (%)' : 'Max Voltage Drop (%)'}</label>
                <input
                  id="cab-drop"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={cabMaxDrop}
                  onChange={(e) => setCabMaxDrop(e.target.value)}
                />
              </div>

              <div className="elec-field">
                <label htmlFor="cab-mat">{vi ? 'Lõi dẫn điện' : 'Conductor Material'}</label>
                <select
                  id="cab-mat"
                  className="converter-unit-select"
                  value={cabMaterial}
                  onChange={(e) => setCabMaterial(e.target.value as ConductorMaterial)}
                >
                  <option value="cu">{vi ? 'Đồng (Cu)' : 'Copper (Cu)'}</option>
                  <option value="al">{vi ? 'Nhôm (Al)' : 'Aluminum (Al)'}</option>
                </select>
              </div>

              <div className="elec-field">
                <label htmlFor="cab-ins">{vi ? 'Cách điện' : 'Insulation'}</label>
                <select
                  id="cab-ins"
                  className="converter-unit-select"
                  value={cabInsulation}
                  onChange={(e) => setCabInsulation(e.target.value as InsulationType)}
                >
                  <option value="pvc70">PVC (70°C)</option>
                  <option value="xlpe90">XLPE (90°C)</option>
                </select>
              </div>

              <div className="elec-field">
                <label htmlFor="cab-temp">
                  {vi ? 'Nhiệt độ môi trường' : 'Ambient Temp'} (k₁={cabAmbientFactor})
                </label>
                <select
                  id="cab-temp"
                  className="converter-unit-select"
                  value={cabAmbientTemp}
                  onChange={(e) => setCabAmbientTemp(Number(e.target.value))}
                >
                  {AMBIENT_DERATING[cabInsulation].map((t) => (
                    <option key={t.tempC} value={t.tempC}>
                      {t.tempC}°C (k = {t.factor})
                    </option>
                  ))}
                </select>
              </div>

              <div className="elec-field">
                <label htmlFor="cab-grp">{vi ? 'Hệ số đi chung nhóm (k₂)' : 'Grouping Factor (k₂)'}</label>
                <select
                  id="cab-grp"
                  className="converter-unit-select"
                  value={cabGroupFactor}
                  onChange={(e) => setCabGroupFactor(Number(e.target.value))}
                >
                  <option value={1.0}>{vi ? '1 mạch độc lập (1.00)' : '1 circuit (1.00)'}</option>
                  <option value={0.8}>{vi ? '2 mạch đi chung (0.80)' : '2 circuits (0.80)'}</option>
                  <option value={0.7}>{vi ? '3 mạch đi chung (0.70)' : '3 circuits (0.70)'}</option>
                  <option value={0.65}>{vi ? '4–5 mạch đi chung (0.65)' : '4–5 circuits (0.65)'}</option>
                  <option value={0.57}>{vi ? '6+ mạch đi chung (0.57)' : '6+ circuits (0.57)'}</option>
                </select>
              </div>

              {cabSystem !== 'dc' && (
                <div className="elec-field">
                  <label htmlFor="cab-pf">cos φ</label>
                  <input
                    id="cab-pf"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={cabCosPhi}
                    onChange={(e) => setCabCosPhi(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Cable Sizing Results */}
          {cabRes.valid && (
            <div className="card elec-card">
              <div className="elec-card-head">
                <strong style={{ fontSize: 15 }}>
                  {vi ? 'Tiết diện dây dẫn khuyến nghị' : 'Recommended Cable Cross-Section'}
                </strong>
                <span className={`elec-badge-status ${cabRes.dropOk ? 'ok' : 'warn'}`}>
                  {cabRes.dropOk ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
                  <span>
                    {cabRes.exceedsMaxStandard
                      ? vi
                        ? 'Vượt 300 mm² — cần đi song song nhiều sợi'
                        : 'Exceeds 300 mm² — use parallel runs'
                      : vi
                        ? 'Đạt cả dòng tải Iz và sụt áp ΔU%'
                        : 'Meets both Iz ampacity & ΔU% limit'}
                  </span>
                </span>
              </div>

              <div className="elec-kpi-grid four">
                <div className="elec-kpi highlight">
                  <span className="elec-kpi-top">{vi ? 'Chọn dây chuẩn' : 'Recommended Size'}</span>
                  <div className="elec-kpi-val mono">
                    {cabRes.recommendedMm2} <small>mm²</small>
                  </div>
                  <div className="elec-kpi-sub">
                    {cabMaterial.toUpperCase()} / {cabInsulation === 'pvc70' ? 'PVC' : 'XLPE'} · Iz ={' '}
                    {formatElecNum(cabRes.recommendedAmpacityA, 1)} A
                  </div>
                </div>

                <div className="elec-kpi">
                  <span className="elec-kpi-top">{vi ? 'Độ sụt áp thực tế' : 'Actual Voltage Drop'}</span>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(cabRes.actualDropPct, 2)} <small>%</small>
                  </div>
                  <div className="elec-kpi-sub mono">
                    ΔU = {formatElecNum(cabRes.actualDropV, 2)} V (Min S theo ΔU:{' '}
                    {formatElecNum(cabRes.minSectionByDropMm2, 2)} mm²)
                  </div>
                </div>

                <div className="elec-kpi">
                  <span className="elec-kpi-top">{vi ? 'Mật độ dòng điện (J)' : 'Current Density (J)'}</span>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(cabRes.currentDensityAMm2, 2)} <small>A/mm²</small>
                  </div>
                  <div className="elec-kpi-sub mono">
                    I_tính = {formatElecNum(cabRes.currentA, 1)} A (k = {formatElecNum(cabRes.kTotal, 2)})
                  </div>
                </div>

                <div className="elec-kpi accent-info">
                  <span className="elec-kpi-top">{vi ? 'Tổn thất trên dây' : 'Cable Power Loss'}</span>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(cabRes.powerLossW, 1)} <small>W</small>
                  </div>
                  <div className="elec-kpi-sub mono">ρ = {cabRes.resistivity} Ω·mm²/m</div>
                </div>
              </div>

              {/* Compact Standard Cable Comparison Table */}
              <div className="elec-table-wrap">
                <table className="elec-table">
                  <thead>
                    <tr>
                      <th>{vi ? 'Tiết diện (mm²)' : 'Size (mm²)'}</th>
                      <th>{vi ? 'Dòng cho phép Iz (A)' : 'Derated Iz (A)'}</th>
                      <th>ΔU (V)</th>
                      <th>ΔU (%)</th>
                      <th>{vi ? 'Đánh giá' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {STANDARD_CABLES.map((row) => {
                      const iz = getBaseAmpacity(row, cabMaterial, cabInsulation, cabSystem) * cabRes.kTotal;
                      const drop = calculateVoltageDrop({
                        system: cabSystem,
                        currentA: cabRes.currentA,
                        lengthM: parseNum(cabLength),
                        sectionMm2: row.mm2,
                        voltageV: parseNum(cabVoltage),
                        cosPhi: parseNum(cabCosPhi) || 0.85,
                        material: cabMaterial,
                        insulation: cabInsulation,
                      });
                      const ok = iz >= cabRes.currentA && drop.dropPct <= (parseNum(cabMaxDrop) || 3) + 1e-9;
                      const isRec = row.mm2 === cabRes.recommendedMm2 && !cabRes.exceedsMaxStandard;
                      return (
                        <tr key={row.mm2} className={isRec ? 'active' : undefined}>
                          <td className="mono" style={{ fontWeight: isRec ? 700 : 500 }}>
                            {row.mm2} mm² {isRec ? (vi ? '★ Đề xuất' : '★ Rec') : ''}
                          </td>
                          <td className="mono">{formatElecNum(iz, 1)} A</td>
                          <td className="mono">{formatElecNum(drop.dropV, 2)} V</td>
                          <td className="mono">{formatElecNum(drop.dropPct, 2)}%</td>
                          <td>
                            <span className={`elec-mini-tag ${ok ? 'ok' : 'no'}`}>
                              {ok ? (vi ? 'Đạt' : 'OK') : vi ? 'Không đạt' : 'Fail'}
                            </span>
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
      )}

      {/* ====================================================================
          SUB-TAB 4: CIRCUIT BREAKER (CB) SELECTION BY LOAD TYPE
          ==================================================================== */}
      {subTab === 'cb' && (
        <div className="elec-section-stack">
          <div className="card elec-card">
            <div className="elec-card-head">
              <div>
                <h2 className="elec-title">
                  {vi
                    ? 'Lựa chọn CB (MCB / MCCB) theo dòng điện & Loại tải'
                    : 'Circuit Breaker (MCB / MCCB) Selection by Current & Load Type'}
                </h2>
                <span className="elec-subtitle">
                  {vi
                    ? 'Phân biệt chính xác hệ số an toàn và đường cong cắt cho tải Trở, tải Cảm (DOL/VFD) và tải Dung'
                    : 'Selects rating, safety factor & trip curve (B/C/D) for Resistive, Inductive (DOL/VFD) & Capacitive loads'}
                </span>
              </div>

              <div className="elec-pill-row">
                {(
                  [
                    { id: '1ph', label: vi ? '1 Pha' : '1-Phase' },
                    { id: '3ph', label: vi ? '3 Pha' : '3-Phase' },
                    { id: 'dc', label: 'DC' },
                  ] as { id: PhaseSystem; label: string }[]
                ).map((sys) => (
                  <button
                    key={sys.id}
                    type="button"
                    className={`category-chip${cbSystem === sys.id ? ' active' : ''}`}
                    onClick={() => {
                      setCbSystem(sys.id);
                      if (sys.id === '1ph') setCbVoltage('220');
                      else if (sys.id === '3ph') setCbVoltage('380');
                      else setCbVoltage('24');
                    }}
                  >
                    {sys.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Load Type Selector Cards */}
            <div className="elec-load-grid">
              {(Object.keys(LOAD_TYPE_PROFILES) as LoadType[]).map((lt) => {
                const p = LOAD_TYPE_PROFILES[lt];
                const active = cbLoadType === lt;
                return (
                  <button
                    key={lt}
                    type="button"
                    className={`elec-load-card${active ? ' active' : ''}`}
                    onClick={() => {
                      setCbLoadType(lt);
                      setCbCustomFactor(String(p.defaultFactor));
                    }}
                    data-testid={`cb-load-${lt}`}
                  >
                    <div className="elec-load-head">
                      <strong>{vi ? p.nameVi : p.nameEn}</strong>
                      <span className="mono elec-factor-pill">Ks = {p.defaultFactor}×</span>
                    </div>
                    <p className="elec-load-desc">{vi ? p.examplesVi : p.examplesEn}</p>
                    <span className="mono elec-curve-chip">{p.tripCurve}</span>
                  </button>
                );
              })}
            </div>

            {/* Current or Power Input */}
            <div className="elec-controls-bar">
              <div className="elec-pill-row">
                <span className="elec-inline-label">{vi ? 'Nhập theo:' : 'Input by:'}</span>
                <button
                  type="button"
                  className={`preset-chip${cbInputBy === 'current' ? ' active' : ''}`}
                  onClick={() => setCbInputBy('current')}
                >
                  {vi ? 'Dòng tải Ib (A)' : 'Load Current Ib (A)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${cbInputBy === 'power' ? ' active' : ''}`}
                  onClick={() => setCbInputBy('power')}
                >
                  {vi ? 'Công suất P (kW)' : 'Power P (kW)'}
                </button>
              </div>

              <label className="scale-clamp-toggle">
                <input
                  type="checkbox"
                  checked={cbUseCustomFactor}
                  onChange={(e) => setCbUseCustomFactor(e.target.checked)}
                />
                <span>{vi ? 'Tùy chỉnh hệ số Ks' : 'Custom Safety Factor Ks'}</span>
              </label>
            </div>

            <div className="elec-form-grid">
              {cbInputBy === 'current' ? (
                <div className="elec-field">
                  <label htmlFor="cb-i">{vi ? 'Dòng làm việc Ib (A)' : 'Load Current Ib (A)'}</label>
                  <input
                    id="cb-i"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={cbCurrent}
                    onChange={(e) => setCbCurrent(e.target.value)}
                  />
                </div>
              ) : (
                <>
                  <div className="elec-field">
                    <label htmlFor="cb-p">{vi ? 'Công suất tải P (kW)' : 'Load Power P (kW)'}</label>
                    <input
                      id="cb-p"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={cbPowerKw}
                      onChange={(e) => setCbPowerKw(e.target.value)}
                    />
                  </div>
                  <div className="elec-field">
                    <label htmlFor="cb-u">{vi ? 'Điện áp U (V)' : 'Voltage U (V)'}</label>
                    <input
                      id="cb-u"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={cbVoltage}
                      onChange={(e) => setCbVoltage(e.target.value)}
                    />
                  </div>
                  {cbSystem !== 'dc' && (
                    <div className="elec-field">
                      <label htmlFor="cb-pf">cos φ</label>
                      <input
                        id="cb-pf"
                        type="text"
                        inputMode="decimal"
                        className="elec-input"
                        value={cbCosPhi}
                        onChange={(e) => setCbCosPhi(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="elec-field">
                    <label htmlFor="cb-eff">{vi ? 'Hiệu suất η (%)' : 'Efficiency η (%)'}</label>
                    <input
                      id="cb-eff"
                      type="text"
                      inputMode="decimal"
                      className="elec-input"
                      value={cbEff}
                      onChange={(e) => setCbEff(e.target.value)}
                    />
                  </div>
                </>
              )}

              {cbUseCustomFactor && (
                <div className="elec-field">
                  <label htmlFor="cb-ks">
                    {vi ? 'Hệ số an toàn Ks (≥ 1.0)' : 'Safety Factor Ks (≥ 1.0)'}
                  </label>
                  <input
                    id="cb-ks"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={cbCustomFactor}
                    onChange={(e) => setCbCustomFactor(e.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* CB Selection Result */}
          {cbRes.valid && (
            <div className="card elec-card">
              <strong style={{ fontSize: 15 }}>
                {vi ? 'Đề xuất thiết bị đóng cắt (CB)' : 'Recommended Circuit Breaker'}
              </strong>

              <div className="elec-kpi-grid four">
                <div className="elec-kpi highlight">
                  <span className="elec-kpi-top">{vi ? 'Chọn CB định mức' : 'Selected CB Rating'}</span>
                  <div className="elec-kpi-val mono">
                    {cbRes.breakerType} {cbRes.selectedRatingA} <small>A</small>
                  </div>
                  <div className="elec-kpi-sub">
                    {vi ? 'Số cực:' : 'Poles:'} <strong>{cbRes.polesRecommended}</strong>
                    {cbRes.nextHigherRatingA ? ` · Dự phòng: ${cbRes.nextHigherRatingA}A` : ''}
                  </div>
                </div>

                <div className="elec-kpi">
                  <span className="elec-kpi-top">{vi ? 'Dòng tính toán tối thiểu' : 'Min Required I_CB'}</span>
                  <div className="elec-kpi-val mono">
                    {formatElecNum(cbRes.minCbCurrentA, 2)} <small>A</small>
                  </div>
                  <div className="elec-kpi-sub mono">
                    Ib ({formatElecNum(cbRes.loadCurrentA, 2)}A) × {cbRes.factor}
                  </div>
                </div>

                <div className="elec-kpi accent-info">
                  <span className="elec-kpi-top">{vi ? 'Đường cong cắt' : 'Trip Curve'}</span>
                  <div className="elec-kpi-val" style={{ fontSize: 16 }}>
                    {cbRes.profile.tripCurve}
                  </div>
                  <div className="elec-kpi-sub">
                    {vi ? cbRes.profile.tripCurveDescVi : cbRes.profile.tripCurveDescEn}
                  </div>
                </div>

                <div className="elec-kpi">
                  <span className="elec-kpi-top">
                    {vi ? 'Dây đồng tối thiểu (Iz ≥ In)' : 'Min Cu Cable (Iz ≥ In)'}
                  </span>
                  <div className="elec-kpi-val mono">
                    ≥ {cbRes.minCopperWireMm2} <small>mm²</small>
                  </div>
                  <div className="elec-kpi-sub">
                    {vi ? 'Phối hợp bảo vệ Ib ≤ In ≤ Iz' : 'Coordination rule: Ib ≤ In ≤ Iz'}
                  </div>
                </div>
              </div>

              <div className="elec-formula-note">
                <BookOpen size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <div>
                  <strong>{vi ? 'Công thức áp dụng:' : 'Applied Formula:'}</strong>{' '}
                  <span className="mono">{vi ? cbRes.profile.formulaVi : cbRes.profile.formulaEn}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 5: PRACTICAL ELECTRICIAN EXTRAS
          ==================================================================== */}
      {subTab === 'extras' && (
        <div className="elec-extras-grid">
          {/* 5A. Capacitor Bank (cosφ correction) */}
          <div className="card elec-card">
            <h3 className="elec-title">
              {vi ? '1. Tính Tụ bù công suất phản kháng (cos φ)' : '1. Power Factor Capacitor Bank (kVAr)'}
            </h3>
            <span className="elec-subtitle">
              {vi
                ? 'Q_bù = P · (tan φ₁ − tan φ₂) — Nâng cos φ ≥ 0.95 tránh phạt EVN & giảm dòng lưới'
                : 'Q = P · (tan φ₁ − tan φ₂) — Improve PF to reduce line current & avoid utility penalties'}
            </span>
            <div className="elec-form-grid compact">
              <div className="elec-field">
                <label htmlFor="cap-p">P (kW)</label>
                <input
                  id="cap-p"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={capPKw}
                  onChange={(e) => setCapPKw(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="cap-pf1">{vi ? 'cos φ₁ (hiện tại)' : 'Current cos φ₁'}</label>
                <input
                  id="cap-pf1"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={capPf1}
                  onChange={(e) => setCapPf1(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="cap-pf2">{vi ? 'cos φ₂ (mục tiêu)' : 'Target cos φ₂'}</label>
                <input
                  id="cap-pf2"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={capPf2}
                  onChange={(e) => setCapPf2(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="cap-u">U 3Φ (V) / f (Hz)</label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input
                    id="cap-u"
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    value={capU}
                    onChange={(e) => setCapU(e.target.value)}
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    className="elec-input"
                    style={{ width: 72 }}
                    value={capFreq}
                    onChange={(e) => setCapFreq(e.target.value)}
                    aria-label="Frequency Hz"
                  />
                </div>
              </div>
            </div>
            {capRes.valid ? (
              <div className="elec-mini-results">
                <div>
                  <span>{vi ? 'Dung lượng tụ bù cần:' : 'Required Q_c:'}</span>
                  <strong className="mono accent">{formatElecNum(capRes.qRequiredKvar, 2)} kVAr</strong>
                </div>
                <div>
                  <span>{vi ? 'Gợi ý bộ tụ / CB tụ (1.5×Ic):' : 'Suggested Bank / CB:'}</span>
                  <strong className="mono">
                    {capRes.suggestedSteps} · CB {capRes.recommendedCbA}A (Ic={formatElecNum(capRes.capacitorCurrentA, 1)}A)
                  </strong>
                </div>
                <div>
                  <span>{vi ? 'Giảm dòng & tổn thất dây:' : 'Line Current / Loss Saved:'}</span>
                  <strong className="mono">
                    {formatElecNum(capRes.currentBeforeA, 1)}A → {formatElecNum(capRes.currentAfterA, 1)}A (−
                    {formatElecNum(capRes.currentReductionPct, 1)}% I, −{formatElecNum(capRes.lineLossReductionPct, 1)}% P_loss)
                  </strong>
                </div>
                <div>
                  <span>{vi ? 'Điện dung mỗi nhánh Δ:' : 'Capacitance per Δ leg:'}</span>
                  <strong className="mono">{formatElecNum(capRes.capacitanceUfPerPhaseDelta, 1)} µF</strong>
                </div>
              </div>
            ) : (
              <div className="elec-inline-warn">
                {vi ? 'Cần nhập 0.1 < cos φ₁ < cos φ₂ ≤ 1.' : 'Requires 0.1 < cos φ₁ < cos φ₂ ≤ 1.'}
              </div>
            )}
          </div>

          {/* 5B. Ohm's Law Solver */}
          <div className="card elec-card">
            <h3 className="elec-title">
              {vi ? '2. Định luật Ohm & Công suất (U – I – R – P)' : "2. Ohm's Law Solver (U – I – R – P)"}
            </h3>
            <span className="elec-subtitle">
              {vi ? 'Chọn 2 đại lượng đã biết để giải 2 đại lượng còn lại' : 'Pick any 2 known values to solve the other 2'}
            </span>
            <div className="elec-pill-row">
              {(['ui', 'ur', 'ir', 'up', 'ip', 'rp'] as OhmPair[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={`preset-chip${ohmPair === p ? ' active' : ''}`}
                  onClick={() => setOhmPair(p)}
                >
                  {ohmLabels[p][0].split(' ')[0]} & {ohmLabels[p][1].split(' ')[0]}
                </button>
              ))}
            </div>
            <div className="elec-form-grid compact">
              <div className="elec-field">
                <label htmlFor="ohm-a">{ohmLabels[ohmPair][0]}</label>
                <input
                  id="ohm-a"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={ohmValA}
                  onChange={(e) => setOhmValA(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="ohm-b">{ohmLabels[ohmPair][1]}</label>
                <input
                  id="ohm-b"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={ohmValB}
                  onChange={(e) => setOhmValB(e.target.value)}
                />
              </div>
            </div>
            {ohmRes.valid && (
              <div className="elec-mini-results">
                <div>
                  <span>U (Voltage):</span>
                  <strong className="mono">{formatElecNum(ohmRes.u, 4)} V</strong>
                </div>
                <div>
                  <span>I (Current):</span>
                  <strong className="mono">{formatElecNum(ohmRes.i, 4)} A ({formatElecNum(ohmRes.i * 1000, 1)} mA)</strong>
                </div>
                <div>
                  <span>R (Resistance):</span>
                  <strong className="mono">{formatElecNum(ohmRes.r, 4)} Ω</strong>
                </div>
                <div>
                  <span>P (Power):</span>
                  <strong className="mono accent">{formatElecNum(ohmRes.p, 4)} W</strong>
                </div>
              </div>
            )}
          </div>

          {/* 5C. 3-Phase Motor RPM, Slip & Torque (VFD) */}
          <div className="card elec-card">
            <h3 className="elec-title">
              {vi ? '3. Tốc độ & Mô-men Động cơ 3 pha (VFD / Biến tần)' : '3. Induction Motor RPM & Torque (VFD)'}
            </h3>
            <span className="elec-subtitle">
              {vi
                ? 'n_s = 120·f / 2p · n = n_s(1−s) · T = 9550·P / n (N·m)'
                : 'n_s = 120·f / poles · n = n_s(1−s) · T = 9550·P / n (N·m)'}
            </span>
            <div className="elec-form-grid compact">
              <div className="elec-field">
                <label htmlFor="mot-f">{vi ? 'Tần số f (Hz)' : 'Frequency f (Hz)'}</label>
                <input
                  id="mot-f"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={motFreq}
                  onChange={(e) => setMotFreq(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="mot-poles">{vi ? 'Số cực (2p)' : 'Poles (2p)'}</label>
                <select
                  id="mot-poles"
                  className="converter-unit-select"
                  value={motPoles}
                  onChange={(e) => setMotPoles(Number(e.target.value))}
                >
                  <option value={2}>2 {vi ? 'cực (~3000 RPM)' : 'poles'}</option>
                  <option value={4}>4 {vi ? 'cực (~1500 RPM)' : 'poles'}</option>
                  <option value={6}>6 {vi ? 'cực (~1000 RPM)' : 'poles'}</option>
                  <option value={8}>8 {vi ? 'cực (~750 RPM)' : 'poles'}</option>
                </select>
              </div>
              <div className="elec-field">
                <label htmlFor="mot-slip">{vi ? 'Hệ số trượt s (%)' : 'Slip s (%)'}</label>
                <input
                  id="mot-slip"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={motSlip}
                  onChange={(e) => setMotSlip(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="mot-p">{vi ? 'Công suất trục P (kW)' : 'Shaft Power P (kW)'}</label>
                <input
                  id="mot-p"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={motPowerKw}
                  onChange={(e) => setMotPowerKw(e.target.value)}
                />
              </div>
            </div>
            {motRes.valid && (
              <div className="elec-mini-results">
                <div>
                  <span>{vi ? 'Tốc độ đồng bộ (n_s):' : 'Synchronous Speed:'}</span>
                  <strong className="mono">{formatElecNum(motRes.syncRpm, 1)} RPM</strong>
                </div>
                <div>
                  <span>{vi ? 'Tốc độ thực (n):' : 'Actual Rotor Speed:'}</span>
                  <strong className="mono accent">{formatElecNum(motRes.actualRpm, 1)} RPM</strong>
                </div>
                <div>
                  <span>{vi ? 'Mô-men xoắn (T):' : 'Rated Torque (T):'}</span>
                  <strong className="mono">{formatElecNum(motRes.torqueNm, 2)} N·m</strong>
                </div>
                <div>
                  <span>{vi ? 'Vận tốc góc (ω):' : 'Angular Velocity (ω):'}</span>
                  <strong className="mono">{formatElecNum(motRes.angularVelRadS, 2)} rad/s</strong>
                </div>
              </div>
            )}
          </div>

          {/* 5D. Energy Consumption & Cost */}
          <div className="card elec-card">
            <h3 className="elec-title">
              {vi ? '4. Ước tính Điện năng tiêu thụ & Tiền điện' : '4. Energy Consumption & Cost Estimator'}
            </h3>
            <span className="elec-subtitle">
              {vi
                ? 'Tính nhanh sản lượng kWh và chi phí vận hành thiết bị theo ngày / tháng / năm'
                : 'Quick kWh & operating cost breakdown per day, month, and year'}
            </span>
            <div className="elec-form-grid compact">
              <div className="elec-field">
                <label htmlFor="en-p">{vi ? 'Công suất P (kW)' : 'Power P (kW)'}</label>
                <input
                  id="en-p"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={enPowerKw}
                  onChange={(e) => setEnPowerKw(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="en-h">{vi ? 'Giờ chạy / ngày' : 'Hours / day'}</label>
                <input
                  id="en-h"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={enHours}
                  onChange={(e) => setEnHours(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="en-d">{vi ? 'Ngày / tháng' : 'Days / month'}</label>
                <input
                  id="en-d"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={enDays}
                  onChange={(e) => setEnDays(e.target.value)}
                />
              </div>
              <div className="elec-field">
                <label htmlFor="en-price">{vi ? 'Đơn giá (VND/kWh)' : 'Price (VND/kWh)'}</label>
                <input
                  id="en-price"
                  type="text"
                  inputMode="decimal"
                  className="elec-input"
                  value={enPrice}
                  onChange={(e) => setEnPrice(e.target.value)}
                />
              </div>
            </div>
            {enRes.valid && (
              <div className="elec-mini-results">
                <div>
                  <span>{vi ? 'Mỗi ngày:' : 'Per Day:'}</span>
                  <strong className="mono">
                    {formatElecNum(enRes.kwhPerDay, 2)} kWh ({formatElecNum(enRes.costPerDay, 0)} ₫)
                  </strong>
                </div>
                <div>
                  <span>{vi ? 'Mỗi tháng:' : 'Per Month:'}</span>
                  <strong className="mono accent">
                    {formatElecNum(enRes.kwhPerMonth, 1)} kWh ({formatElecNum(enRes.costPerMonth, 0)} ₫)
                  </strong>
                </div>
                <div>
                  <span>{vi ? 'Mỗi năm:' : 'Per Year:'}</span>
                  <strong className="mono">
                    {formatElecNum(enRes.kwhPerYear, 1)} kWh ({formatElecNum(enRes.costPerYear, 0)} ₫)
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
