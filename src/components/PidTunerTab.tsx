import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Thermometer,
  Gauge,
  Waves,
  Droplet,
  Sliders,
  Play,
  Pause,
  RotateCcw,
  Copy,
  Check,
  Code2,
  Zap,
  AlertTriangle,
  Sparkles,
  FileDown,
} from 'lucide-react';
import {
  PROCESS_PRESETS,
  buildPidParams,
  formatPidNum,
  generatePlcPidStCode,
  simulateClosedLoopStep,
  stepDiscretePid,
  tuneFromFopdt,
  tuneFromUltimate,
  type DiscretePidState,
  type FopdtRule,
  type PidActionDirection,
  type PidControllerType,
  type PidIdMethod,
  type ProcessPreset,
  type SimPoint,
  type UltimateRule,
} from '../utils/pidTuner';
import { generatePidReportPdfBlob } from '../utils/pidPdfReport';
import { useI18n } from '../i18n/I18nContext';
import './PidTunerTab.css';

function downloadPdfBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const DEFAULT_TAGS: Record<ProcessPreset['id'], string> = {
  temperature: 'TIC-101',
  pressure: 'PIC-101',
  flowrate: 'FIC-101',
  level: 'LIC-101',
  speed: 'SIC-101',
};

function parseNum(text: string): number {
  const clean = text.replace(/,/g, '').trim();
  if (!clean || clean === '-' || clean === '.' || clean === '-.') return NaN;
  return Number(clean);
}

const LIVE_HISTORY_LEN = 140;

export const PidTunerTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const defaultPreset = PROCESS_PRESETS[0];

  // Selected process preset
  const [presetId, setPresetId] = useState<ProcessPreset['id']>(defaultPreset.id);
  const activePreset = useMemo(
    () => PROCESS_PRESETS.find((p) => p.id === presetId) ?? defaultPreset,
    [presetId, defaultPreset]
  );

  // Identification & Tuning config
  const [idMethod, setIdMethod] = useState<PidIdMethod>('fopdt');
  const [ctrlType, setCtrlType] = useState<PidControllerType>(defaultPreset.recommendedType);
  const [direction, setDirection] = useState<PidActionDirection>('reverse');
  const [fopdtRule, setFopdtRule] = useState<FopdtRule>(defaultPreset.recommendedRule);
  const [ultRule, setUltRule] = useState<UltimateRule>('zn-classic');
  const [lambdaFactor, setLambdaFactor] = useState<number>(defaultPreset.recommendedLambdaFactor);

  // FOPDT process parameters (editable)
  const [gainKInput, setGainKInput] = useState<string>(String(defaultPreset.gainK));
  const [deadLInput, setDeadLInput] = useState<string>(String(defaultPreset.deadTimeL));
  const [timeTInput, setTimeTInput] = useState<string>(String(defaultPreset.timeConstT));
  const [tsInput, setTsInput] = useState<string>(String(defaultPreset.sampleTimeS));

  // Ultimate gain parameters
  const [kuInput, setKuInput] = useState<string>('4.5');
  const [tuInput, setTuInput] = useState<string>('32');

  // Active tuned/fine-tuned PID values
  const initialTuned = tuneFromFopdt({
    gainK: defaultPreset.gainK,
    deadTimeL: defaultPreset.deadTimeL,
    timeConstT: defaultPreset.timeConstT,
    controllerType: defaultPreset.recommendedType,
    rule: defaultPreset.recommendedRule,
    lambdaFactor: defaultPreset.recommendedLambdaFactor,
  });

  const [kp, setKp] = useState<number>(Number(initialTuned.kp.toFixed(4)));
  const [ti, setTi] = useState<number>(Number(initialTuned.ti.toFixed(3)));
  const [td, setTd] = useState<number>(Number(initialTuned.td.toFixed(3)));

  // Simulation mode: 'step' (closed-loop step response) | 'live' (real-time oscilloscope & manual PV slider)
  const [simMode, setSimMode] = useState<'step' | 'live'>('live');
  const [showPidTerms, setShowPidTerms] = useState<boolean>(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loopTag, setLoopTag] = useState<string>(DEFAULT_TAGS[defaultPreset.id]);
  const [pdfExporting, setPdfExporting] = useState<boolean>(false);
  const [pdfExported, setPdfExported] = useState<boolean>(false);

  // Closed-loop Step Response settings
  const [stepSp, setStepSp] = useState<number>(defaultPreset.defaultSp);
  const [disturbancePct, setDisturbancePct] = useState<number>(-15);
  const [noisePct, setNoisePct] = useState<number>(0);

  // Real-Time Live Oscilloscope / Manual Feedback state
  const [liveRunning, setLiveRunning] = useState<boolean>(true);
  const [manualFeedback, setManualFeedback] = useState<boolean>(true);
  const [liveSpeedMult, setLiveSpeedMult] = useState<number>(1);
  const [liveSp, setLiveSp] = useState<number>(defaultPreset.defaultSp);
  const [liveManualPv, setLiveManualPv] = useState<number>(
    Number((defaultPreset.defaultSp * 0.7).toFixed(1))
  );
  const [livePulseDist, setLivePulseDist] = useState<number>(0);
  const [liveSeries, setLiveSeries] = useState<SimPoint[]>([]);
  const [liveSaturated, setLiveSaturated] = useState<boolean>(false);

  // Refs for smooth real-time ticker without stale closures
  const liveParamsRef = useRef({
    kp,
    ti,
    td,
    direction,
    manualFeedback,
    liveSp,
    liveManualPv,
    liveSpeedMult,
    gainK: defaultPreset.gainK,
    deadL: defaultPreset.deadTimeL,
    timeT: defaultPreset.timeConstT,
    ambientPv: defaultPreset.ambientPv,
    pvMin: defaultPreset.pvMin,
    pvMax: defaultPreset.pvMax,
    sampleTimeS: defaultPreset.sampleTimeS,
    pulseDist: 0,
  });

  const liveSimRef = useRef<{
    t: number;
    pv: number;
    pidState: DiscretePidState;
    delayBuf: number[];
    pulseTicksLeft: number;
  }>({
    t: 0,
    pv: defaultPreset.defaultSp * 0.7,
    pidState: {
      integralTerm: 35,
      prevPv: defaultPreset.defaultSp * 0.7,
      dFiltered: 0,
      prevOp: 35,
    },
    delayBuf: [35],
    pulseTicksLeft: 0,
  });

  const gainK = parseNum(gainKInput);
  const deadL = parseNum(deadLInput);
  const timeT = parseNum(timeTInput);
  const sampleTs = parseNum(tsInput);
  const ku = parseNum(kuInput);
  const tu = parseNum(tuInput);

  // Keep live params ref synced
  useEffect(() => {
    liveParamsRef.current = {
      kp,
      ti,
      td,
      direction,
      manualFeedback,
      liveSp,
      liveManualPv,
      liveSpeedMult,
      gainK: Number.isFinite(gainK) && gainK > 0 ? gainK : activePreset.gainK,
      deadL: Number.isFinite(deadL) && deadL > 0 ? deadL : activePreset.deadTimeL,
      timeT: Number.isFinite(timeT) && timeT > 0 ? timeT : activePreset.timeConstT,
      ambientPv: activePreset.ambientPv,
      pvMin: activePreset.pvMin,
      pvMax: activePreset.pvMax,
      sampleTimeS: Number.isFinite(sampleTs) && sampleTs > 0 ? sampleTs : activePreset.sampleTimeS,
      pulseDist: livePulseDist,
    };
  }, [
    kp,
    ti,
    td,
    direction,
    manualFeedback,
    liveSp,
    liveManualPv,
    liveSpeedMult,
    gainK,
    deadL,
    timeT,
    sampleTs,
    activePreset,
    livePulseDist,
  ]);

  // Compute auto-tuned candidate from current identification inputs
  const autoTuned = useMemo(() => {
    if (idMethod === 'fopdt') {
      return tuneFromFopdt({
        gainK,
        deadTimeL: deadL,
        timeConstT: timeT,
        controllerType: ctrlType,
        rule: fopdtRule,
        lambdaFactor,
      });
    }
    return tuneFromUltimate({
      ku,
      tu,
      controllerType: ctrlType,
      rule: ultRule,
    });
  }, [idMethod, gainK, deadL, timeT, ctrlType, fopdtRule, lambdaFactor, ku, tu, ultRule]);

  const activePid = useMemo(() => buildPidParams(kp, ti, td), [kp, ti, td]);

  const applyTunedValues = (tuned: ReturnType<typeof buildPidParams>) => {
    if (!tuned.valid) return;
    setKp(Number(tuned.kp.toFixed(4)));
    setTi(Number(tuned.ti.toFixed(3)));
    setTd(Number(tuned.td.toFixed(3)));
  };

  const resetLiveTrend = (startPv: number, initOp = 30) => {
    liveSimRef.current = {
      t: 0,
      pv: startPv,
      pidState: {
        integralTerm: initOp,
        prevPv: startPv,
        dFiltered: 0,
        prevOp: initOp,
      },
      delayBuf: [initOp],
      pulseTicksLeft: 0,
    };
    setLivePulseDist(0);
    setLiveSeries([]);
    setLiveSaturated(false);
  };

  const handleSelectPreset = (preset: ProcessPreset) => {
    setPresetId(preset.id);
    setLoopTag(DEFAULT_TAGS[preset.id]);
    setIdMethod('fopdt');
    setGainKInput(String(preset.gainK));
    setDeadLInput(String(preset.deadTimeL));
    setTimeTInput(String(preset.timeConstT));
    setTsInput(String(preset.sampleTimeS));
    setCtrlType(preset.recommendedType);
    setFopdtRule(preset.recommendedRule);
    setLambdaFactor(preset.recommendedLambdaFactor);
    setStepSp(preset.defaultSp);
    setLiveSp(preset.defaultSp);
    const startManualPv = Number((preset.defaultSp * 0.72).toFixed(1));
    setLiveManualPv(startManualPv);

    const tuned = tuneFromFopdt({
      gainK: preset.gainK,
      deadTimeL: preset.deadTimeL,
      timeConstT: preset.timeConstT,
      controllerType: preset.recommendedType,
      rule: preset.recommendedRule,
      lambdaFactor: preset.recommendedLambdaFactor,
    });
    applyTunedValues(tuned);
    resetLiveTrend(startManualPv, 35);
  };

  // Real-time Oscilloscope interval (100ms UI tick)
  useEffect(() => {
    if (simMode !== 'live' || !liveRunning) return;

    const timer = setInterval(() => {
      const p = liveParamsRef.current;
      const sim = liveSimRef.current;

      // Simulation dt per 100ms visual tick (scaled nicely to process time scale)
      const baseDt = Math.max(0.05, Math.min(2.0, p.timeT / 30));
      const dt = baseDt * p.liveSpeedMult;
      const currentPv = p.manualFeedback ? p.liveManualPv : sim.pv;

      const stepRes = stepDiscretePid({
        sp: p.liveSp,
        pv: currentPv,
        kp: p.kp,
        ti: p.ti,
        td: p.td,
        dt,
        direction: p.direction,
        opMin: 0,
        opMax: 100,
        state: sim.pidState,
      });

      sim.pidState = stepRes.nextState;
      sim.t += dt;

      if (!p.manualFeedback) {
        // Advance FOPDT plant model
        const delayLen = Math.max(1, Math.round(p.deadL / dt));
        let pulse = 0;
        if (sim.pulseTicksLeft > 0) {
          pulse = p.pulseDist;
          sim.pulseTicksLeft -= 1;
          if (sim.pulseTicksLeft === 0) setLivePulseDist(0);
        }
        sim.delayBuf.push(stepRes.op + pulse);
        while (sim.delayBuf.length > delayLen + 1) {
          sim.delayBuf.shift();
        }
        const delayedOp = sim.delayBuf[0] ?? stepRes.op;
        const plantSign = p.direction === 'reverse' ? 1 : -1;
        const targetSteady = p.ambientPv + plantSign * p.gainK * delayedOp;
        const alphaPlant = dt / (p.timeT + dt);
        const span = Math.max(1, p.pvMax - p.pvMin);
        sim.pv = Math.max(
          p.pvMin - span * 0.15,
          Math.min(p.pvMax + span * 0.15, sim.pv + alphaPlant * (targetSteady - sim.pv))
        );
      } else {
        sim.pv = p.liveManualPv;
      }

      const nextPoint: SimPoint = {
        t: sim.t,
        sp: p.liveSp,
        pv: currentPv,
        op: stepRes.op,
        pTerm: stepRes.pTerm,
        iTerm: stepRes.iTerm,
        dTerm: stepRes.dTerm,
      };

      setLiveSaturated(stepRes.saturated);
      setLiveSeries((prev) => {
        const next = [...prev, nextPoint];
        return next.length > LIVE_HISTORY_LEN ? next.slice(next.length - LIVE_HISTORY_LEN) : next;
      });
    }, 100);

    return () => clearInterval(timer);
  }, [simMode, liveRunning]);

  // Closed-Loop Step Response simulation (memoized, instant updates)
  const stepSim = useMemo(() => {
    const safeK = Number.isFinite(gainK) && gainK > 0 ? gainK : activePreset.gainK;
    const safeL = Number.isFinite(deadL) && deadL > 0 ? deadL : activePreset.deadTimeL;
    const safeT = Number.isFinite(timeT) && timeT > 0 ? timeT : activePreset.timeConstT;
    const safeTs = Number.isFinite(sampleTs) && sampleTs > 0 ? sampleTs : activePreset.sampleTimeS;
    const duration = Math.max(10, safeT * 4.5 + safeL * 6);
    return simulateClosedLoopStep({
      gainK: safeK,
      deadTimeL: safeL,
      timeConstT: safeT,
      kp,
      ti,
      td,
      sampleTimeS: safeTs,
      durationS: duration,
      ambientPv: activePreset.ambientPv,
      setpoint: stepSp,
      disturbanceOpPct: disturbancePct,
      noiseAmpPct: noisePct,
      direction,
    });
  }, [
    gainK,
    deadL,
    timeT,
    sampleTs,
    activePreset,
    kp,
    ti,
    td,
    stepSp,
    disturbancePct,
    noisePct,
    direction,
  ]);

  const stCode = useMemo(
    () =>
      generatePlcPidStCode({
        kp,
        ti,
        td,
        ts: Number.isFinite(sampleTs) && sampleTs > 0 ? sampleTs : activePreset.sampleTimeS,
        direction,
      }),
    [kp, ti, td, sampleTs, activePreset.sampleTimeS, direction]
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1300);
    } catch {
      // ignore
    }
  };

  const handleExportPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const safeK = Number.isFinite(gainK) && gainK > 0 ? gainK : activePreset.gainK;
      const safeL = Number.isFinite(deadL) && deadL > 0 ? deadL : activePreset.deadTimeL;
      const safeT = Number.isFinite(timeT) && timeT > 0 ? timeT : activePreset.timeConstT;
      const safeTs = Number.isFinite(sampleTs) && sampleTs > 0 ? sampleTs : activePreset.sampleTimeS;

      const blob = await generatePidReportPdfBlob({
        lang,
        loopTag,
        generatedAt: new Date(),
        preset: activePreset,
        idMethod,
        ctrlType,
        direction,
        fopdtRule,
        ultRule,
        lambdaFactor,
        gainK: safeK,
        deadTimeL: safeL,
        timeConstT: safeT,
        sampleTimeS: safeTs,
        ku: Number.isFinite(ku) ? ku : 0,
        tu: Number.isFinite(tu) ? tu : 0,
        activePid,
        stepSp,
        disturbancePct,
        noisePct,
        stepSim,
        liveSeries,
        manualFeedback,
        liveSp,
        liveManualPv,
        showPidTerms,
        stCode,
      });

      const cleanTag = (loopTag.trim() || activePreset.id).replace(/[^a-zA-Z0-9_-]+/g, '-');
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadPdfBlob(blob, `PID-Report-${cleanTag}-${dateTag}.pdf`);
      setPdfExported(true);
      setTimeout(() => setPdfExported(false), 1800);
    } finally {
      setPdfExporting(false);
    }
  };

  const triggerLiveDisturbance = (deltaOp: number) => {
    setManualFeedback(false);
    setLivePulseDist(deltaOp);
    liveSimRef.current.pulseTicksLeft = 18;
  };

  const presetIcon = (id: ProcessPreset['id']) => {
    switch (id) {
      case 'temperature':
        return <Thermometer size={16} />;
      case 'pressure':
        return <Gauge size={16} />;
      case 'flowrate':
        return <Waves size={16} />;
      case 'level':
        return <Droplet size={16} />;
      case 'speed':
        return <Activity size={16} />;
    }
  };

  // Build SVG polyline path helper
  const buildPolyline = (
    pts: SimPoint[],
    yAccessor: (pt: SimPoint) => number,
    yMin: number,
    yMax: number,
    width: number,
    height: number,
    padX = 44,
    padY = 14
  ): string => {
    if (pts.length < 2) return '';
    const plotW = width - padX - 14;
    const plotH = height - padY * 2;
    const spanY = Math.max(1e-6, yMax - yMin);
    const n = pts.length - 1;
    return pts
      .map((pt, idx) => {
        const x = padX + (idx / n) * plotW;
        const clamped = Math.max(yMin, Math.min(yMax, yAccessor(pt)));
        const y = padY + plotH - ((clamped - yMin) / spanY) * plotH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const applyTempScenario = (sp: number, dir: PidActionDirection, manualPvStart: number) => {
    setDirection(dir);
    setStepSp(sp);
    setLiveSp(sp);
    setLiveManualPv(manualPvStart);
    resetLiveTrend(manualFeedback ? manualPvStart : activePreset.ambientPv, 25);
  };

  const chartPoints = simMode === 'live' ? liveSeries : stepSim.points;
  const pvMinChart = useMemo(() => {
    let lo = activePreset.pvMin;
    for (const pt of chartPoints) {
      if (pt.pv < lo) lo = pt.pv - Math.abs(pt.pv) * 0.05;
      if (pt.sp < lo) lo = pt.sp - Math.abs(pt.sp) * 0.05;
    }
    return lo;
  }, [activePreset.pvMin, chartPoints]);

  const pvMaxChart = useMemo(() => {
    let hi = activePreset.pvMax;
    for (const pt of chartPoints) {
      if (pt.pv > hi) hi = pt.pv * 1.05;
      if (pt.sp > hi) hi = pt.sp * 1.05;
    }
    return hi;
  }, [activePreset.pvMax, chartPoints]);

  const pvSpanQuick = Math.max(1, Number(((activePreset.pvMax - activePreset.pvMin) * 0.12).toFixed(1)));
  const currentActiveSp = simMode === 'live' ? liveSp : stepSp;
  const showCoolingHint =
    activePreset.id === 'temperature' &&
    direction === 'reverse' &&
    currentActiveSp < activePreset.ambientPv;

  const latestLive = liveSeries.length > 0 ? liveSeries[liveSeries.length - 1] : null;
  const kpSliderMax = Math.max(10, Number(((autoTuned.valid ? autoTuned.kp : 2) * 3.5).toFixed(2)));
  const tiSliderMax = Math.max(30, Number(((autoTuned.valid && autoTuned.ti > 0 ? autoTuned.ti : 20) * 3).toFixed(1)));
  const tdSliderMax = Math.max(10, Number(((autoTuned.valid && autoTuned.td > 0 ? autoTuned.td : 5) * 4).toFixed(1)));

  const pvStep = activePreset.pvMax <= 15 ? 0.1 : activePreset.pvMax <= 250 ? 1 : 5;

  return (
    <div className="pid-root" data-testid="pid-tuner-tab">
      {/* 1. Industrial Process Presets Bar */}
      <div className="card pid-presets-card">
        <div className="pid-section-head">
          <div>
            <h2 className="pid-title">
              <Sliders size={18} style={{ color: 'var(--accent)' }} />
              <span>
                {vi
                  ? 'Bộ tính toán & Mô phỏng PID cho PLC'
                  : 'PLC PID Auto-Tuner & Live Feedback Simulator'}
              </span>
            </h2>
            <span className="pid-subtitle">
              {vi
                ? 'Chọn nhanh bộ điều khiển mẫu theo loại quá trình công nghiệp (Nhiệt độ, Áp suất, Lưu lượng, Mức bồn, Tốc độ)'
                : 'Select an industrial process template (Temperature, Pressure, Flowrate, Level, Speed)'}
            </span>
          </div>
          <div className="pid-export-bar">
            <div className="pid-tag-wrap">
              <label htmlFor="pid-loop-tag">{vi ? 'Mã vòng:' : 'Loop Tag:'}</label>
              <input
                id="pid-loop-tag"
                type="text"
                className="pid-tag-input mono"
                value={loopTag}
                onChange={(e) => setLoopTag(e.target.value)}
                placeholder="TIC-101"
                maxLength={24}
              />
            </div>

            <button
              type="button"
              className="primary-btn"
              onClick={handleExportPdf}
              disabled={pdfExporting || !activePid.valid}
              data-testid="pid-export-pdf-btn"
              title={
                vi
                  ? 'Xuất báo cáo PDF 2 trang A4 gồm toàn bộ thông số PID, biểu đồ đáp ứng & code PLC ST'
                  : 'Export 2-page A4 PDF report with all PID parameters, response charts & PLC ST code'
              }
            >
              {pdfExported ? <Check size={15} /> : <FileDown size={15} />}
              <span>
                {pdfExporting
                  ? vi
                    ? 'Đang tạo PDF...'
                    : 'Generating PDF...'
                  : pdfExported
                    ? vi
                      ? 'Đã xuất PDF!'
                      : 'PDF Saved!'
                    : vi
                      ? 'Xuất báo cáo PDF'
                      : 'Export PDF Report'}
              </span>
            </button>
          </div>
        </div>

        <span className="converter-formula-pill">
          {vi ? activePreset.plcNoteVi : activePreset.plcNoteEn}
        </span>

        <div className="pid-preset-grid">
          {PROCESS_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`pid-preset-card${presetId === preset.id ? ' active' : ''}`}
              onClick={() => handleSelectPreset(preset)}
              data-testid={`pid-preset-${preset.id}`}
            >
              <div className="pid-preset-top">
                <span className="pid-preset-icon">{presetIcon(preset.id)}</span>
                <strong>{vi ? preset.nameVi : preset.nameEn}</strong>
              </div>
              <p className="pid-preset-desc">{vi ? preset.descVi : preset.descEn}</p>
              <div className="pid-preset-meta mono">
                K={preset.gainK} · L={preset.deadTimeL}s · T={preset.timeConstT}s · {preset.recommendedType}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* 2. Main Split Workspace: Tuning Controls + Oscilloscope / Waveform Charts */}
      <div className="pid-workspace-grid">
        {/* LEFT COLUMN: Process Identification + Tuning Rules + Manual PID Sliders */}
        <div className="pid-left-col">
          {/* Process Model & Tuning Method Card */}
          <div className="card pid-card">
            <div className="pid-card-head">
              <strong>{vi ? '1. Dò thông số PID (Auto-Tune)' : '1. PID Auto-Tuning'}</strong>
              <div className="pid-pill-row">
                <button
                  type="button"
                  className={`preset-chip${idMethod === 'fopdt' ? ' active' : ''}`}
                  onClick={() => setIdMethod('fopdt')}
                >
                  {vi ? 'Vòng hở FOPDT (K, L, T)' : 'Open-Loop FOPDT'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${idMethod === 'ultimate' ? ' active' : ''}`}
                  onClick={() => setIdMethod('ultimate')}
                >
                  {vi ? 'Vòng kín (Ku, Tu)' : 'Closed-Loop (Ku, Tu)'}
                </button>
              </div>
            </div>

            {idMethod === 'fopdt' ? (
              <div className="pid-form-grid">
                <div className="pid-field">
                  <label htmlFor="pid-k">
                    {vi ? `Độ lợi K (${activePreset.unit}/%)` : `Gain K (${activePreset.unit}/%)`}
                  </label>
                  <input
                    id="pid-k"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={gainKInput}
                    onChange={(e) => setGainKInput(e.target.value)}
                  />
                </div>
                <div className="pid-field">
                  <label htmlFor="pid-l">{vi ? 'Trễ chết L (s)' : 'Dead Time L (s)'}</label>
                  <input
                    id="pid-l"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={deadLInput}
                    onChange={(e) => setDeadLInput(e.target.value)}
                  />
                </div>
                <div className="pid-field">
                  <label htmlFor="pid-t">{vi ? 'Hằng số T (s)' : 'Time Const T (s)'}</label>
                  <input
                    id="pid-t"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={timeTInput}
                    onChange={(e) => setTimeTInput(e.target.value)}
                  />
                </div>
                <div className="pid-field">
                  <label htmlFor="pid-ts">{vi ? 'Chu kỳ PLC Ts (s)' : 'PLC Scan Ts (s)'}</label>
                  <input
                    id="pid-ts"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={tsInput}
                    onChange={(e) => setTsInput(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              <div className="pid-form-grid">
                <div className="pid-field">
                  <label htmlFor="pid-ku">{vi ? 'Độ lợi tới hạn Ku' : 'Ultimate Gain Ku'}</label>
                  <input
                    id="pid-ku"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={kuInput}
                    onChange={(e) => setKuInput(e.target.value)}
                  />
                </div>
                <div className="pid-field">
                  <label htmlFor="pid-tu">{vi ? 'Chu kỳ dao động Tu (s)' : 'Ultimate Period Tu (s)'}</label>
                  <input
                    id="pid-tu"
                    type="text"
                    inputMode="decimal"
                    className="pid-input"
                    value={tuInput}
                    onChange={(e) => setTuInput(e.target.value)}
                  />
                </div>
              </div>
            )}

            {/* Controller type & Direction */}
            <div className="pid-row-between">
              <div className="pid-pill-row">
                <span className="pid-mini-label">{vi ? 'Loại:' : 'Type:'}</span>
                {(['P', 'PI', 'PID'] as PidControllerType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    className={`category-chip${ctrlType === t ? ' active' : ''}`}
                    onClick={() => {
                      setCtrlType(t);
                      const next =
                        idMethod === 'fopdt'
                          ? tuneFromFopdt({
                              gainK,
                              deadTimeL: deadL,
                              timeConstT: timeT,
                              controllerType: t,
                              rule: fopdtRule,
                              lambdaFactor,
                            })
                          : tuneFromUltimate({ ku, tu, controllerType: t, rule: ultRule });
                      applyTunedValues(next);
                    }}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="pid-pill-row">
                <button
                  type="button"
                  className={`preset-chip${direction === 'reverse' ? ' active' : ''}`}
                  onClick={() => setDirection('reverse')}
                  title={vi ? 'Tăng OP → tăng PV (Gia nhiệt, bơm cấp)' : 'Increase OP → increase PV (Heating)'}
                >
                  {vi ? 'Nghịch (Gia nhiệt)' : 'Reverse (Heat)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${direction === 'direct' ? ' active' : ''}`}
                  onClick={() => setDirection('direct')}
                  title={vi ? 'Tăng OP → giảm PV (Làm lạnh, xả van)' : 'Increase OP → decrease PV (Cooling)'}
                >
                  {vi ? 'Thuận (Làm mát)' : 'Direct (Cool)'}
                </button>
              </div>
            </div>

            {/* Rule selector */}
            <div className="pid-pill-row">
              <span className="pid-mini-label">{vi ? 'Luật dò:' : 'Rule:'}</span>
              {idMethod === 'fopdt'
                ? (
                    [
                      { id: 'imc', label: 'IMC / Lambda' },
                      { id: 'zn', label: 'Ziegler–Nichols' },
                      { id: 'cohen-coon', label: 'Cohen–Coon' },
                      { id: 'tyreus-luyben', label: 'Tyreus–Luyben' },
                    ] as { id: FopdtRule; label: string }[]
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`preset-chip${fopdtRule === r.id ? ' active' : ''}`}
                      onClick={() => {
                        setFopdtRule(r.id);
                        const next = tuneFromFopdt({
                          gainK,
                          deadTimeL: deadL,
                          timeConstT: timeT,
                          controllerType: ctrlType,
                          rule: r.id,
                          lambdaFactor,
                        });
                        applyTunedValues(next);
                      }}
                    >
                      {r.label}
                    </button>
                  ))
                : (
                    [
                      { id: 'zn-classic', label: 'Z-N Classic' },
                      { id: 'zn-some-overshoot', label: vi ? 'Ít vọt lố' : 'Some Overshoot' },
                      { id: 'zn-no-overshoot', label: vi ? 'Không vọt lố' : 'No Overshoot' },
                      { id: 'tyreus-luyben', label: 'Tyreus–Luyben' },
                    ] as { id: UltimateRule; label: string }[]
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      className={`preset-chip${ultRule === r.id ? ' active' : ''}`}
                      onClick={() => {
                        setUltRule(r.id);
                        const next = tuneFromUltimate({
                          ku,
                          tu,
                          controllerType: ctrlType,
                          rule: r.id,
                        });
                        applyTunedValues(next);
                      }}
                    >
                      {r.label}
                    </button>
                  ))}
            </div>

            {idMethod === 'fopdt' && fopdtRule === 'imc' && (
              <div className="pid-slider-box">
                <div className="pid-row-between">
                  <span className="pid-mini-label">
                    {vi ? 'Hệ số mượt Lambda (λ):' : 'Lambda Smoothness (λ):'}
                  </span>
                  <strong className="mono" style={{ color: 'var(--accent)', fontSize: 12.5 }}>
                    {lambdaFactor.toFixed(2)}×{' '}
                    {autoTuned.lambdaS ? `(λ = ${formatPidNum(autoTuned.lambdaS, 2)} s)` : ''}
                  </strong>
                </div>
                <input
                  type="range"
                  className="pid-slider"
                  min={0.4}
                  max={3.0}
                  step={0.05}
                  value={lambdaFactor}
                  onChange={(e) => {
                    const nextL = Number(e.target.value);
                    setLambdaFactor(nextL);
                    const next = tuneFromFopdt({
                      gainK,
                      deadTimeL: deadL,
                      timeConstT: timeT,
                      controllerType: ctrlType,
                      rule: 'imc',
                      lambdaFactor: nextL,
                    });
                    applyTunedValues(next);
                  }}
                />
                <div className="pid-tick-labels">
                  <span>{vi ? 'Nhanh / Gắt' : 'Aggressive'}</span>
                  <span>{vi ? 'Cân bằng (1.0×)' : 'Balanced (1.0×)'}</span>
                  <span>{vi ? 'Êm / Ít vọt lố' : 'Smooth'}</span>
                </div>
              </div>
            )}

            <button
              type="button"
              className="primary-btn"
              onClick={() => applyTunedValues(autoTuned)}
              disabled={!autoTuned.valid}
              style={{ width: '100%' }}
            >
              <Sparkles size={15} />
              <span>
                {vi
                  ? `Áp dụng bộ thông số dò (Kp=${formatPidNum(autoTuned.kp, 3)}, Ti=${formatPidNum(autoTuned.ti, 2)}s, Td=${formatPidNum(autoTuned.td, 2)}s)`
                  : `Apply Auto-Tune (Kp=${formatPidNum(autoTuned.kp, 3)}, Ti=${formatPidNum(autoTuned.ti, 2)}s, Td=${formatPidNum(autoTuned.td, 2)}s)`}
              </span>
            </button>
          </div>

          {/* Fine-Tune PID Sliders Card */}
          <div className="card pid-card">
            <div className="pid-card-head">
              <strong>
                {vi ? '2. Tinh chỉnh tay Kp, Ti, Td (Live)' : '2. Live Manual Fine-Tune (Kp, Ti, Td)'}
              </strong>
              <span className="pid-mini-label">{vi ? 'Tác động tức thì lên sóng' : 'Updates waves live'}</span>
            </div>

            <div className="pid-tune-sliders">
              {/* Kp */}
              <div className="pid-slider-row">
                <div className="pid-row-between">
                  <label htmlFor="tune-kp">
                    <strong>Kp</strong>{' '}
                    <span className="pid-mini-label">({vi ? 'Độ lợi tỷ lệ' : 'Proportional Gain'})</span>
                  </label>
                  <input
                    id="tune-kp"
                    type="number"
                    step="0.05"
                    min="0"
                    className="pid-num-badge mono"
                    value={kp}
                    onChange={(e) => setKp(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <input
                  type="range"
                  className="pid-slider"
                  min={0}
                  max={kpSliderMax}
                  step={kpSliderMax / 200}
                  value={Math.min(kpSliderMax, kp)}
                  onChange={(e) => setKp(Number(Number(e.target.value).toFixed(3)))}
                />
              </div>

              {/* Ti */}
              <div className="pid-slider-row">
                <div className="pid-row-between">
                  <label htmlFor="tune-ti">
                    <strong>Ti (s)</strong>{' '}
                    <span className="pid-mini-label">
                      ({vi ? 'Thời gian tích phân, 0 = tắt I' : 'Integral time, 0 = off'})
                    </span>
                  </label>
                  <input
                    id="tune-ti"
                    type="number"
                    step="0.5"
                    min="0"
                    className="pid-num-badge mono"
                    value={ti}
                    onChange={(e) => setTi(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <input
                  type="range"
                  className="pid-slider"
                  min={0}
                  max={tiSliderMax}
                  step={tiSliderMax / 200}
                  value={Math.min(tiSliderMax, ti)}
                  onChange={(e) => setTi(Number(Number(e.target.value).toFixed(2)))}
                />
              </div>

              {/* Td */}
              <div className="pid-slider-row">
                <div className="pid-row-between">
                  <label htmlFor="tune-td">
                    <strong>Td (s)</strong>{' '}
                    <span className="pid-mini-label">
                      ({vi ? 'Thời gian vi phân, 0 = tắt D' : 'Derivative time, 0 = off'})
                    </span>
                  </label>
                  <input
                    id="tune-td"
                    type="number"
                    step="0.1"
                    min="0"
                    className="pid-num-badge mono"
                    value={td}
                    onChange={(e) => setTd(Math.max(0, Number(e.target.value) || 0))}
                  />
                </div>
                <input
                  type="range"
                  className="pid-slider"
                  min={0}
                  max={tdSliderMax}
                  step={tdSliderMax / 200}
                  value={Math.min(tdSliderMax, td)}
                  onChange={(e) => setTd(Number(Number(e.target.value).toFixed(2)))}
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Dual-Mode Oscilloscope & Interactive Feedback Sliders */}
        <div className="pid-right-col">
          <div className="card pid-card pid-scope-card">
            <div className="pid-card-head">
              <div className="pid-pill-row">
                <button
                  type="button"
                  className={`section-tab-btn${simMode === 'live' ? ' active' : ''}`}
                  style={{ padding: '7px 12px', fontSize: 13 }}
                  onClick={() => setSimMode('live')}
                  data-testid="pid-mode-live"
                >
                  <Activity size={15} />
                  <span>{vi ? 'Sóng trực tiếp & Giả lập PV' : 'Live Trend & Manual PV'}</span>
                </button>
                <button
                  type="button"
                  className={`section-tab-btn${simMode === 'step' ? ' active' : ''}`}
                  style={{ padding: '7px 12px', fontSize: 13 }}
                  onClick={() => setSimMode('step')}
                  data-testid="pid-mode-step"
                >
                  <Zap size={15} />
                  <span>{vi ? 'Đáp ứng bậc thang (Step)' : 'Closed-Loop Step'}</span>
                </button>
              </div>

              <div className="pid-pill-row">
                <label className="scale-clamp-toggle" style={{ padding: '5px 9px', fontSize: 12 }}>
                  <input
                    type="checkbox"
                    checked={showPidTerms}
                    onChange={(e) => setShowPidTerms(e.target.checked)}
                  />
                  <span>{vi ? 'Hiện P / I / D' : 'Show P / I / D'}</span>
                </label>

                {simMode === 'live' && (
                  <>
                    <button
                      type="button"
                      className={`icon-btn${liveRunning ? ' active' : ''}`}
                      style={{ padding: '6px 10px' }}
                      onClick={() => setLiveRunning((r) => !r)}
                    >
                      {liveRunning ? <Pause size={14} /> : <Play size={14} />}
                      <span>{liveRunning ? (vi ? 'Tạm dừng' : 'Pause') : (vi ? 'Chạy' : 'Run')}</span>
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ padding: '6px 9px' }}
                      onClick={() => resetLiveTrend(manualFeedback ? liveManualPv : activePreset.ambientPv, 30)}
                      title={vi ? 'Xóa sóng & reset tích phân' : 'Reset trend & integral'}
                    >
                      <RotateCcw size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Temperature Sub-Zero / Cooling & Heating Scenarios */}
            {activePreset.id === 'temperature' && (
              <div className="pid-pill-row">
                <span className="pid-mini-label">{vi ? 'Kịch bản nhiệt độ:' : 'Temp Scenarios:'}</span>
                <button
                  type="button"
                  className={`preset-chip${direction === 'direct' && currentActiveSp === -40 ? ' active' : ''}`}
                  onClick={() => applyTempScenario(-40, 'direct', -10)}
                >
                  {vi ? 'Cấp đông (−40 °C)' : 'Deep Freeze (−40 °C)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${direction === 'direct' && currentActiveSp === -20 ? ' active' : ''}`}
                  onClick={() => applyTempScenario(-20, 'direct', 5)}
                >
                  {vi ? 'Kho lạnh (−20 °C)' : 'Cold Room (−20 °C)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${direction === 'direct' && currentActiveSp === 7 ? ' active' : ''}`}
                  onClick={() => applyTempScenario(7, 'direct', 18)}
                >
                  {vi ? 'Chiller (+7 °C)' : 'Chiller (+7 °C)'}
                </button>
                <button
                  type="button"
                  className={`preset-chip${direction === 'reverse' && currentActiveSp === 120 ? ' active' : ''}`}
                  onClick={() => applyTempScenario(120, 'reverse', 85)}
                >
                  {vi ? 'Lò sấy (+120 °C)' : 'Oven (+120 °C)'}
                </button>
              </div>
            )}

            {showCoolingHint && (
              <div className="pid-cooling-hint">
                <span>
                  {vi
                    ? `SP (${formatPidNum(currentActiveSp, 1)} °C) thấp hơn nhiệt độ môi trường (${activePreset.ambientPv} °C) — nên chọn chiều Thuận (Làm mát) để điều khiển làm lạnh.`
                    : `SP (${formatPidNum(currentActiveSp, 1)} °C) is below ambient (${activePreset.ambientPv} °C) — switch to Direct (Cooling) action.`}
                </span>
                <button
                  type="button"
                  className="preset-chip active"
                  onClick={() => setDirection('direct')}
                >
                  {vi ? 'Chuyển sang Làm mát (Direct)' : 'Switch to Direct (Cool)'}
                </button>
              </div>
            )}

            {/* Interactive Feedback & Setpoint Controls */}
            {simMode === 'live' ? (
              <div className="pid-live-controls">
                <div className="pid-row-between">
                  <label className="pid-manual-switch">
                    <input
                      type="checkbox"
                      checked={manualFeedback}
                      onChange={(e) => setManualFeedback(e.target.checked)}
                      data-testid="pid-manual-feedback-toggle"
                    />
                    <span>
                      {vi
                        ? 'Giả lập tín hiệu Feedback (PV) bằng thanh trượt tay'
                        : 'Simulate Feedback (PV) with Manual Slider'}
                    </span>
                  </label>

                  <div className="pid-pill-row">
                    <span className="pid-mini-label">{vi ? 'Tốc độ:' : 'Speed:'}</span>
                    {[1, 2, 5].map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        className={`preset-chip${liveSpeedMult === sp ? ' active' : ''}`}
                        onClick={() => setLiveSpeedMult(sp)}
                      >
                        {sp}×
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pid-live-sliders-grid">
                  {/* Setpoint Slider + Direct Negative/Positive Numeric Input */}
                  <div className="pid-live-slider-card sp">
                    <div className="pid-row-between">
                      <span>{vi ? 'Giá trị đặt (Setpoint — SP)' : 'Setpoint (SP)'}</span>
                      <div className="pid-val-input-group">
                        <input
                          type="number"
                          step={pvStep}
                          min={activePreset.pvMin}
                          max={activePreset.pvMax}
                          className="pid-inline-num mono"
                          value={liveSp}
                          onChange={(e) => {
                            const n = Number(e.target.value);
                            if (Number.isFinite(n)) setLiveSp(n);
                          }}
                          aria-label="Live Setpoint value"
                          data-testid="pid-live-sp-number"
                        />
                        <span className="mono">{activePreset.unit}</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      className="pid-slider"
                      min={activePreset.pvMin}
                      max={activePreset.pvMax}
                      step={pvStep}
                      value={Math.max(activePreset.pvMin, Math.min(activePreset.pvMax, liveSp))}
                      onChange={(e) => setLiveSp(Number(e.target.value))}
                      data-testid="pid-live-sp-slider"
                    />
                  </div>

                  {/* Manual Feedback PV Slider + Direct Numeric Input */}
                  <div className={`pid-live-slider-card pv${manualFeedback ? '' : ' disabled'}`}>
                    <div className="pid-row-between">
                      <span>
                        {manualFeedback
                          ? vi
                            ? 'Tín hiệu Feedback giả lập (PV)'
                            : 'Simulated Feedback Signal (PV)'
                          : vi
                            ? 'Feedback PV (tự động từ mô hình)'
                            : 'Feedback PV (auto from plant)'}
                      </span>
                      <div className="pid-val-input-group">
                        {manualFeedback ? (
                          <input
                            type="number"
                            step={pvStep}
                            min={activePreset.pvMin}
                            max={activePreset.pvMax}
                            className="pid-inline-num mono"
                            value={liveManualPv}
                            onChange={(e) => {
                              const n = Number(e.target.value);
                              if (Number.isFinite(n)) setLiveManualPv(n);
                            }}
                            aria-label="Live Manual PV value"
                            data-testid="pid-live-pv-number"
                          />
                        ) : (
                          <strong className="mono">
                            {formatPidNum(latestLive?.pv ?? liveManualPv, 2)}
                          </strong>
                        )}
                        <span className="mono">{activePreset.unit}</span>
                      </div>
                    </div>
                    <input
                      type="range"
                      className="pid-slider"
                      min={activePreset.pvMin}
                      max={activePreset.pvMax}
                      step={pvStep}
                      disabled={!manualFeedback}
                      value={Math.max(
                        activePreset.pvMin,
                        Math.min(
                          activePreset.pvMax,
                          manualFeedback ? liveManualPv : latestLive?.pv ?? liveManualPv
                        )
                      )}
                      onChange={(e) => setLiveManualPv(Number(e.target.value))}
                      data-testid="pid-live-pv-slider"
                    />
                  </div>
                </div>

                {/* Quick feedback step & disturbance buttons */}
                <div className="pid-pill-row">
                  {manualFeedback ? (
                    <>
                      <span className="pid-mini-label">{vi ? 'Thử nhanh Feedback:' : 'Quick PV Test:'}</span>
                      <button
                        type="button"
                        className="preset-chip"
                        onClick={() =>
                          setLiveManualPv(
                            Math.max(activePreset.pvMin, Number((liveSp - pvSpanQuick).toFixed(1)))
                          )
                        }
                      >
                        PV = SP − {pvSpanQuick}
                      </button>
                      <button
                        type="button"
                        className="preset-chip"
                        onClick={() => setLiveManualPv(liveSp)}
                      >
                        PV = SP (Err=0)
                      </button>
                      <button
                        type="button"
                        className="preset-chip"
                        onClick={() =>
                          setLiveManualPv(
                            Math.min(activePreset.pvMax, Number((liveSp + pvSpanQuick).toFixed(1)))
                          )
                        }
                      >
                        PV = SP + {pvSpanQuick}
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="pid-mini-label">{vi ? 'Gây nhiễu tải tức thời:' : 'Inject Load Disturbance:'}</span>
                      <button
                        type="button"
                        className="preset-chip"
                        onClick={() => triggerLiveDisturbance(-18)}
                      >
                        {vi ? 'Sụt tải −18% OP' : 'Load Drop −18%'}
                      </button>
                      <button
                        type="button"
                        className="preset-chip"
                        onClick={() => triggerLiveDisturbance(18)}
                      >
                        {vi ? 'Tăng tải +18% OP' : 'Load Surge +18%'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : (
              /* Closed-Loop Step Response Sliders */
              <div className="pid-step-controls">
                <div className="pid-live-slider-card sp">
                  <div className="pid-row-between">
                    <span>Setpoint (SP)</span>
                    <div className="pid-val-input-group">
                      <input
                        type="number"
                        step={pvStep}
                        min={activePreset.pvMin}
                        max={activePreset.pvMax}
                        className="pid-inline-num mono"
                        value={stepSp}
                        onChange={(e) => {
                          const n = Number(e.target.value);
                          if (Number.isFinite(n)) setStepSp(n);
                        }}
                        aria-label="Step Setpoint value"
                        data-testid="pid-step-sp-number"
                      />
                      <span className="mono">{activePreset.unit}</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    className="pid-slider"
                    min={activePreset.pvMin}
                    max={activePreset.pvMax}
                    step={pvStep}
                    value={Math.max(activePreset.pvMin, Math.min(activePreset.pvMax, stepSp))}
                    onChange={(e) => setStepSp(Number(e.target.value))}
                  />
                </div>
                <div className="pid-live-slider-card">
                  <div className="pid-row-between">
                    <span>{vi ? 'Nhiễu tải tại 58% T' : 'Load Disturbance @ 58%'}</span>
                    <strong className="mono">{disturbancePct > 0 ? `+${disturbancePct}` : disturbancePct}%</strong>
                  </div>
                  <input
                    type="range"
                    className="pid-slider"
                    min={-30}
                    max={30}
                    step={5}
                    value={disturbancePct}
                    onChange={(e) => setDisturbancePct(Number(e.target.value))}
                  />
                </div>
                <div className="pid-live-slider-card">
                  <div className="pid-row-between">
                    <span>{vi ? 'Nhiễu cảm biến' : 'Sensor Noise'}</span>
                    <strong className="mono">{noisePct}%</strong>
                  </div>
                  <input
                    type="range"
                    className="pid-slider"
                    min={0}
                    max={5}
                    step={0.5}
                    value={noisePct}
                    onChange={(e) => setNoisePct(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            {/* UPPER CHART: SP & PV Trend */}
            <div className="pid-chart-panel">
              <div className="pid-chart-legend">
                <span className="pid-leg-item">
                  <i className="pid-dot sp" /> SP ({activePreset.unit})
                </span>
                <span className="pid-leg-item">
                  <i className="pid-dot pv" /> PV / Feedback ({activePreset.unit})
                </span>
                {simMode === 'live' && latestLive && (
                  <span className="mono pid-live-readout">
                    Err = {formatPidNum(latestLive.sp - latestLive.pv, 2)} {activePreset.unit}
                  </span>
                )}
              </div>

              <svg viewBox="0 0 680 185" className="pid-svg-chart" aria-label="SP and PV trend chart">
                {/* Horizontal grid lines */}
                {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                  const y = 14 + (185 - 28) * (1 - f);
                  const val = pvMinChart + f * (pvMaxChart - pvMinChart);
                  return (
                    <g key={f}>
                      <line
                        x1="44"
                        y1={y}
                        x2="666"
                        y2={y}
                        stroke="var(--border-subtle)"
                        strokeDasharray="3 3"
                      />
                      <text x="40" y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                        {formatPidNum(val, pvMaxChart <= 15 ? 1 : 0)}
                      </text>
                    </g>
                  );
                })}
                {/* Zero reference line when chart spans negative to positive */}
                {pvMinChart < 0 && pvMaxChart > 0 && (() => {
                  const zeroY =
                    14 +
                    (185 - 28) * (1 - (0 - pvMinChart) / Math.max(1e-6, pvMaxChart - pvMinChart));
                  return (
                    <line
                      x1="44"
                      y1={zeroY}
                      x2="666"
                      y2={zeroY}
                      stroke="var(--text-muted)"
                      strokeWidth="1.2"
                      opacity="0.65"
                    />
                  );
                })()}
                <polyline
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                  points={buildPolyline(chartPoints, (p) => p.sp, pvMinChart, pvMaxChart, 680, 185)}
                />
                <polyline
                  fill="none"
                  stroke="#38bdf8"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  points={buildPolyline(chartPoints, (p) => p.pv, pvMinChart, pvMaxChart, 680, 185)}
                />
              </svg>
            </div>

            {/* LOWER CHART: Output OP (0–100%) + P, I, D Component Waves */}
            <div className="pid-chart-panel">
              <div className="pid-chart-legend">
                <span className="pid-leg-item">
                  <i className="pid-dot op" /> OP Output (0–100%)
                </span>
                {showPidTerms && (
                  <>
                    <span className="pid-leg-item">
                      <i className="pid-dot p" /> P
                    </span>
                    <span className="pid-leg-item">
                      <i className="pid-dot i" /> I
                    </span>
                    <span className="pid-leg-item">
                      <i className="pid-dot d" /> D
                    </span>
                  </>
                )}
                {simMode === 'live' && latestLive && (
                  <span className="mono pid-live-readout">
                    OP = <strong>{formatPidNum(latestLive.op, 1)}%</strong>{' '}
                    (P:{formatPidNum(latestLive.pTerm, 1)} | I:{formatPidNum(latestLive.iTerm, 1)} | D:
                    {formatPidNum(latestLive.dTerm, 1)})
                    {liveSaturated && (
                      <span className="pid-sat-badge">
                        <AlertTriangle size={11} /> Anti-Windup
                      </span>
                    )}
                  </span>
                )}
              </div>

              <svg viewBox="0 0 680 165" className="pid-svg-chart" aria-label="PID output waveform chart">
                {[0, 25, 50, 75, 100].map((pct) => {
                  const y = 14 + (165 - 28) * (1 - pct / 100);
                  return (
                    <g key={pct}>
                      <line
                        x1="44"
                        y1={y}
                        x2="666"
                        y2={y}
                        stroke="var(--border-subtle)"
                        strokeDasharray="3 3"
                      />
                      <text x="40" y={y + 3.5} textAnchor="end" fontSize="10" fill="var(--text-muted)">
                        {pct}%
                      </text>
                    </g>
                  );
                })}
                {showPidTerms && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#a78bfa"
                      strokeWidth="1.4"
                      opacity="0.85"
                      points={buildPolyline(chartPoints, (p) => p.pTerm, 0, 100, 680, 165)}
                    />
                    <polyline
                      fill="none"
                      stroke="#fb923c"
                      strokeWidth="1.4"
                      opacity="0.85"
                      points={buildPolyline(chartPoints, (p) => p.iTerm, 0, 100, 680, 165)}
                    />
                    <polyline
                      fill="none"
                      stroke="#f472b6"
                      strokeWidth="1.4"
                      opacity="0.85"
                      points={buildPolyline(chartPoints, (p) => p.dTerm, 0, 100, 680, 165)}
                    />
                  </>
                )}
                <polyline
                  fill="none"
                  stroke="#22c55e"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                  points={buildPolyline(chartPoints, (p) => p.op, 0, 100, 680, 165)}
                />
              </svg>
            </div>

            {/* Performance KPIs Row (for Step Mode) */}
            {simMode === 'step' && (
              <div className="pid-kpi-row">
                <div className="pid-kpi-box">
                  <span>{vi ? 'Độ vọt lố (Overshoot)' : 'Overshoot'}</span>
                  <strong className="mono">{formatPidNum(stepSim.overshootPct, 1)}%</strong>
                </div>
                <div className="pid-kpi-box">
                  <span>{vi ? 'Thời gian lên (10→90%)' : 'Rise Time (10→90%)'}</span>
                  <strong className="mono">
                    {stepSim.riseTimeS !== null ? `${formatPidNum(stepSim.riseTimeS, 2)} s` : '—'}
                  </strong>
                </div>
                <div className="pid-kpi-box">
                  <span>{vi ? 'Thời gian xác lập (±2%)' : 'Settling Time (±2%)'}</span>
                  <strong className="mono">
                    {stepSim.settlingTimeS !== null ? `${formatPidNum(stepSim.settlingTimeS, 2)} s` : '—'}
                  </strong>
                </div>
                <div className="pid-kpi-box">
                  <span>{vi ? 'Sai số xác lập' : 'Steady-State Err'}</span>
                  <strong className="mono">
                    {formatPidNum(stepSim.steadyStateError, 2)} {activePreset.unit}
                  </strong>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 3. PLC Format Conversion & Structured Text (ST) Export */}
      <div className="card pid-card">
        <div className="pid-card-head">
          <strong>
            {vi
              ? 'Quy đổi chuẩn thông số giữa các hãng PLC & Đồng hồ nhiệt'
              : 'PLC & Temperature Controller Format Conversion'}
          </strong>
          <button
            type="button"
            className="icon-btn"
            style={{ padding: '5px 10px', fontSize: 12.5 }}
            onClick={() => handleCopy('st-pid', stCode)}
          >
            {copiedId === 'st-pid' ? <Check size={14} /> : <Copy size={14} />}
            <span>{copiedId === 'st-pid' ? (vi ? 'Đã copy ST' : 'Copied ST') : 'Copy PLC ST Code'}</span>
          </button>
        </div>

        <div className="pid-formats-grid">
          <div className="pid-format-tile">
            <span className="pid-format-badge">ISA STANDARD — Siemens / Mitsubishi / Omron</span>
            <div className="pid-format-vals mono">
              <span>Kp = <strong>{formatPidNum(activePid.kp, 4)}</strong></span>
              <span>Ti = <strong>{formatPidNum(activePid.ti, 3)} s</strong></span>
              <span>Td = <strong>{formatPidNum(activePid.td, 3)} s</strong></span>
            </div>
          </div>

          <div className="pid-format-tile">
            <span className="pid-format-badge">PARALLEL — Rockwell / Codesys / MCU</span>
            <div className="pid-format-vals mono">
              <span>Kp = <strong>{formatPidNum(activePid.kp, 4)}</strong></span>
              <span>Ki = <strong>{formatPidNum(activePid.ki, 5)} /s</strong></span>
              <span>Kd = <strong>{formatPidNum(activePid.kd, 4)} s</strong></span>
            </div>
          </div>

          <div className="pid-format-tile">
            <span className="pid-format-badge">TEMP CONTROLLER — Omron E5CC / Autonics / Delta</span>
            <div className="pid-format-vals mono">
              <span>PB = <strong>{formatPidNum(activePid.pbPercent, 2)} %</strong></span>
              <span>Reset = <strong>{formatPidNum(activePid.resetRatePerMin, 2)} rep/m</strong></span>
              <span>Td = <strong>{formatPidNum(activePid.td, 2)} s</strong></span>
            </div>
          </div>
        </div>

        <div className="pid-st-block">
          <div className="pid-st-head">
            <Code2 size={15} style={{ color: 'var(--accent)' }} />
            <span>
              {vi
                ? 'Code mẫu PLC Structured Text (ST) — sẵn Anti-Windup & Lọc vi phân trên PV'
                : 'PLC Structured Text (ST) Snippet — Anti-Windup & Derivative-on-PV'}
            </span>
          </div>
          <pre className="pid-st-pre mono">{stCode}</pre>
        </div>
      </div>
    </div>
  );
};
