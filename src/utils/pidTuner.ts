// Industrial PLC PID Auto-Tuning, Format Conversion & Real-Time Simulation Engine (VI / EN)

export type PidControllerType = 'P' | 'PI' | 'PID';
export type PidActionDirection = 'reverse' | 'direct'; // reverse = heating/filling (e = SP-PV), direct = cooling (e = PV-SP)
export type PidIdMethod = 'fopdt' | 'ultimate';
export type FopdtRule = 'imc' | 'zn' | 'cohen-coon' | 'tyreus-luyben';
export type UltimateRule = 'zn-classic' | 'zn-some-overshoot' | 'zn-no-overshoot' | 'tyreus-luyben';

export interface ProcessPreset {
  id: 'temperature' | 'pressure' | 'flowrate' | 'level' | 'speed';
  nameVi: string;
  nameEn: string;
  descVi: string;
  descEn: string;
  unit: string;
  pvMin: number;
  pvMax: number;
  ambientPv: number;
  defaultSp: number;
  /** Process gain K in (PV unit / % OP) */
  gainK: number;
  /** Dead time L in seconds */
  deadTimeL: number;
  /** Time constant T (tau) in seconds */
  timeConstT: number;
  /** Recommended PLC cyclic interrupt sample time Ts (seconds) */
  sampleTimeS: number;
  /** Closed-loop simulation horizon (seconds) */
  simDurationS: number;
  recommendedType: PidControllerType;
  recommendedRule: FopdtRule;
  recommendedLambdaFactor: number;
  plcNoteVi: string;
  plcNoteEn: string;
}

export const PROCESS_PRESETS: ProcessPreset[] = [
  {
    id: 'temperature',
    nameVi: 'Nhiệt độ (Temperature)',
    nameEn: 'Temperature',
    descVi: 'Lò sấy, gia nhiệt, kho lạnh, chiller — hỗ trợ dải âm (−100 đến +300 °C)',
    descEn: 'Oven, heater, cold storage, chiller — supports negative range (−100 to +300 °C)',
    unit: '°C',
    pvMin: -100,
    pvMax: 300,
    ambientPv: 25,
    defaultSp: 120,
    gainK: 1.8,
    deadTimeL: 12,
    timeConstT: 90,
    sampleTimeS: 1.0,
    simDurationS: 420,
    recommendedType: 'PID',
    recommendedRule: 'imc',
    recommendedLambdaFactor: 1.0,
    plcNoteVi: 'Gia nhiệt chọn Nghịch (Reverse), Kho lạnh/Chiller âm chọn Thuận (Direct). Ts = 500–1000ms.',
    plcNoteEn: 'Use Reverse for heating, Direct for sub-zero cooling/chiller. Ts = 500–1000ms.',
  },
  {
    id: 'pressure',
    nameVi: 'Áp suất (Pressure)',
    nameEn: 'Pressure',
    descVi: 'Đường ống khí nén, bơm tăng áp, nồi hơi — phản ứng nhanh',
    descEn: 'Compressed air header, booster pump — fast response',
    unit: 'bar',
    pvMin: 0,
    pvMax: 10,
    ambientPv: 0,
    defaultSp: 6.0,
    gainK: 0.12,
    deadTimeL: 0.8,
    timeConstT: 6.0,
    sampleTimeS: 0.1,
    simDurationS: 45,
    recommendedType: 'PI',
    recommendedRule: 'imc',
    recommendedLambdaFactor: 1.1,
    plcNoteVi: 'Ưu tiên PI (hoặc D nhỏ có lọc nhiễu), chu kỳ lấy mẫu 50–100ms.',
    plcNoteEn: 'Prefer PI (or filtered small D), Ts = 50–100ms.',
  },
  {
    id: 'flowrate',
    nameVi: 'Lưu lượng (Flowrate)',
    nameEn: 'Flowrate',
    descVi: 'Van điều khiển tuyến tính, bơm biến tần — rất nhanh, hay có nhiễu',
    descEn: 'Control valve, VFD pump — very fast, noisy sensor',
    unit: 'm³/h',
    pvMin: 0,
    pvMax: 100,
    ambientPv: 0,
    defaultSp: 55,
    gainK: 0.9,
    deadTimeL: 0.3,
    timeConstT: 2.0,
    sampleTimeS: 0.05,
    simDurationS: 20,
    recommendedType: 'PI',
    recommendedRule: 'imc',
    recommendedLambdaFactor: 1.4,
    plcNoteVi: 'Dùng PI (không dùng D vì tín hiệu lưu lượng thường nhiễu cao), Ts = 20–50ms.',
    plcNoteEn: 'Use PI only (avoid D due to flow sensor noise), Ts = 20–50ms.',
  },
  {
    id: 'level',
    nameVi: 'Mức bồn (Level)',
    nameEn: 'Tank Level',
    descVi: 'Bồn chứa nước, hóa chất, bể trung gian — biến thiên chậm, cần êm',
    descEn: 'Water/chemical tank — slow response, smooth control preferred',
    unit: '%',
    pvMin: 0,
    pvMax: 100,
    ambientPv: 20,
    defaultSp: 65,
    gainK: 1.0,
    deadTimeL: 2.0,
    timeConstT: 40,
    sampleTimeS: 0.5,
    simDurationS: 220,
    recommendedType: 'PI',
    recommendedRule: 'imc',
    recommendedLambdaFactor: 1.3,
    plcNoteVi: 'Dùng PI êm (Lambda lớn) để tránh van đóng mở liên tục gây búa nước.',
    plcNoteEn: 'Use smooth PI (larger Lambda) to prevent valve hunting.',
  },
  {
    id: 'speed',
    nameVi: 'Tốc độ (Speed / VFD)',
    nameEn: 'Motor Speed (VFD)',
    descVi: 'Động cơ biến tần, băng tải, trục quay — đáp ứng cực nhanh',
    descEn: 'VFD motor, conveyor, spindle — ultra-fast dynamics',
    unit: 'RPM',
    pvMin: 0,
    pvMax: 1500,
    ambientPv: 0,
    defaultSp: 1000,
    gainK: 15,
    deadTimeL: 0.05,
    timeConstT: 0.6,
    sampleTimeS: 0.02,
    simDurationS: 6,
    recommendedType: 'PI',
    recommendedRule: 'imc',
    recommendedLambdaFactor: 1.0,
    plcNoteVi: 'Dùng PI tốc độ cao, chu kỳ lấy mẫu 10–20ms.',
    plcNoteEn: 'Fast PI loop with Ts = 10–20ms.',
  },
];

/* ============================================================================
   1. TUNING CALCULATORS (FOPDT OPEN-LOOP & Z-N ULTIMATE CLOSED-LOOP)
   ============================================================================ */

export interface PidParams {
  valid: boolean;
  /** Standard ISA Proportional Gain (% OP / PV unit) */
  kp: number;
  /** Integral Time Ti (seconds). 0 or Infinity means integral disabled */
  ti: number;
  /** Derivative Time Td (seconds). 0 means derivative disabled */
  td: number;
  /** Parallel Ki = Kp / Ti */
  ki: number;
  /** Parallel Kd = Kp * Td */
  kd: number;
  /** Proportional Band PB% = 100 / Kp (for temperature controllers) */
  pbPercent: number;
  /** Reset rate in repeats/min = 60 / Ti */
  resetRatePerMin: number;
  /** Effective closed-loop time constant lambda (if IMC) */
  lambdaS?: number;
}

export function buildPidParams(kp: number, ti: number, td: number, lambdaS?: number): PidParams {
  if (!Number.isFinite(kp) || kp <= 0) {
    return {
      valid: false,
      kp: NaN,
      ti: NaN,
      td: NaN,
      ki: NaN,
      kd: NaN,
      pbPercent: NaN,
      resetRatePerMin: NaN,
    };
  }
  const safeTi = Number.isFinite(ti) && ti > 0 ? ti : 0;
  const safeTd = Number.isFinite(td) && td > 0 ? td : 0;
  const ki = safeTi > 0 ? kp / safeTi : 0;
  const kd = kp * safeTd;
  const pbPercent = 100 / kp;
  const resetRatePerMin = safeTi > 0 ? 60 / safeTi : 0;
  return {
    valid: true,
    kp,
    ti: safeTi,
    td: safeTd,
    ki,
    kd,
    pbPercent,
    resetRatePerMin,
    lambdaS,
  };
}

export function tuneFromFopdt(params: {
  gainK: number;
  deadTimeL: number;
  timeConstT: number;
  controllerType: PidControllerType;
  rule: FopdtRule;
  lambdaFactor?: number;
}): PidParams {
  const { gainK, deadTimeL, timeConstT, controllerType, rule } = params;
  if (
    !Number.isFinite(gainK) ||
    gainK <= 0 ||
    !Number.isFinite(deadTimeL) ||
    deadTimeL <= 0 ||
    !Number.isFinite(timeConstT) ||
    timeConstT <= 0
  ) {
    return buildPidParams(NaN, NaN, NaN);
  }

  const K = gainK;
  const L = deadTimeL;
  const T = timeConstT;
  const r = L / T; // controllability ratio

  if (rule === 'imc') {
    const mult =
      params.lambdaFactor !== undefined && Number.isFinite(params.lambdaFactor)
        ? Math.max(0.3, Math.min(5, params.lambdaFactor))
        : 1.0;
    const baseLambda = Math.max(0.8 * L, 0.25 * T);
    const lambda = baseLambda * mult;

    if (controllerType === 'P') {
      const kp = T / (K * (lambda + L));
      return buildPidParams(kp, 0, 0, lambda);
    }
    if (controllerType === 'PI') {
      // Skogestad SIMC PI rule
      const kp = T / (K * (lambda + L));
      const ti = Math.min(T, 4 * (lambda + L));
      return buildPidParams(kp, ti, 0, lambda);
    }
    // IMC PID rule
    const kp = (T + 0.5 * L) / (K * (lambda + 0.5 * L));
    const ti = T + 0.5 * L;
    const td = (T * L) / (2 * T + L);
    return buildPidParams(kp, ti, td, lambda);
  }

  if (rule === 'zn') {
    if (controllerType === 'P') {
      return buildPidParams(T / (K * L), 0, 0);
    }
    if (controllerType === 'PI') {
      return buildPidParams((0.9 * T) / (K * L), 3.33 * L, 0);
    }
    return buildPidParams((1.2 * T) / (K * L), 2.0 * L, 0.5 * L);
  }

  if (rule === 'cohen-coon') {
    if (controllerType === 'P') {
      const kp = (1 / (K * r)) * (1 + r / 3);
      return buildPidParams(kp, 0, 0);
    }
    if (controllerType === 'PI') {
      const kp = (1 / (K * r)) * (0.9 + r / 12);
      const ti = L * ((30 + 3 * r) / (9 + 20 * r));
      return buildPidParams(kp, ti, 0);
    }
    const kp = (1 / (K * r)) * (4 / 3 + r / 4);
    const ti = L * ((32 + 6 * r) / (13 + 8 * r));
    const td = L * (4 / (11 + 2 * r));
    return buildPidParams(kp, ti, td);
  }

  // tyreus-luyben open-loop damped approximation
  if (controllerType === 'P') {
    return buildPidParams((0.5 * T) / (K * L), 0, 0);
  }
  if (controllerType === 'PI') {
    return buildPidParams((0.65 * T) / (K * L), 4.2 * L, 0);
  }
  return buildPidParams((0.85 * T) / (K * L), 2.6 * L, 0.4 * L);
}

export function tuneFromUltimate(params: {
  ku: number;
  tu: number;
  controllerType: PidControllerType;
  rule: UltimateRule;
}): PidParams {
  const { ku, tu, controllerType, rule } = params;
  if (!Number.isFinite(ku) || ku <= 0 || !Number.isFinite(tu) || tu <= 0) {
    return buildPidParams(NaN, NaN, NaN);
  }

  if (controllerType === 'P') {
    return buildPidParams(0.5 * ku, 0, 0);
  }

  if (controllerType === 'PI') {
    if (rule === 'tyreus-luyben') {
      return buildPidParams(ku / 3.2, 2.2 * tu, 0);
    }
    return buildPidParams(0.45 * ku, tu / 1.2, 0);
  }

  // PID
  switch (rule) {
    case 'zn-classic':
      return buildPidParams(0.6 * ku, 0.5 * tu, 0.125 * tu);
    case 'zn-some-overshoot':
      return buildPidParams(0.33 * ku, 0.5 * tu, 0.33 * tu);
    case 'zn-no-overshoot':
      return buildPidParams(0.2 * ku, 0.5 * tu, 0.33 * tu);
    case 'tyreus-luyben':
      return buildPidParams(ku / 2.2, 2.2 * tu, tu / 6.3);
  }
}

/* ============================================================================
   2. DISCRETE PID STEPPER (ANTI-WINDUP + DERIVATIVE FILTER)
   ============================================================================ */

export interface DiscretePidState {
  integralTerm: number; // stored directly in OP% units for bumpless tuning changes
  prevPv: number;
  dFiltered: number;
  prevOp: number;
}

export interface DiscretePidStepResult {
  op: number;
  pTerm: number;
  iTerm: number;
  dTerm: number;
  error: number;
  saturated: boolean;
  nextState: DiscretePidState;
}

export function stepDiscretePid(params: {
  sp: number;
  pv: number;
  kp: number;
  ti: number;
  td: number;
  dt: number;
  direction: PidActionDirection;
  opMin?: number;
  opMax?: number;
  bias?: number;
  state: DiscretePidState;
}): DiscretePidStepResult {
  const { sp, pv, kp, ti, td, dt, direction, state } = params;
  const opMin = params.opMin ?? 0;
  const opMax = params.opMax ?? 100;
  const bias = params.bias ?? 0;

  const sign = direction === 'reverse' ? 1 : -1;
  const error = sign * (sp - pv);
  const pTerm = kp * error;

  // Derivative on measurement (avoids derivative kick on SP step), with N=10 first-order filter
  let dFiltered = state.dFiltered;
  if (td > 0 && dt > 0) {
    const tauD = td / 10;
    const rawD = -sign * kp * td * ((pv - state.prevPv) / dt);
    const alpha = dt / (tauD + dt);
    dFiltered = state.dFiltered + alpha * (rawD - state.dFiltered);
  } else {
    dFiltered = 0;
  }

  // Tentative integral update with conditional clamping Anti-Windup
  let nextIntegral = state.integralTerm;
  const candidateDi = ti > 0 && dt > 0 ? (kp / ti) * error * dt : 0;
  const preSum = bias + pTerm + state.integralTerm + candidateDi + dFiltered;

  const saturatingHigh = preSum > opMax && error > 0;
  const saturatingLow = preSum < opMin && error < 0;

  if (ti > 0 && !saturatingHigh && !saturatingLow) {
    nextIntegral = state.integralTerm + candidateDi;
    // Keep integral itself within reasonable physical bounds
    nextIntegral = Math.max(opMin - bias - 20, Math.min(opMax - bias + 20, nextIntegral));
  } else if (ti <= 0) {
    nextIntegral = 0;
  }

  const unclampedOp = bias + pTerm + nextIntegral + dFiltered;
  const op = Math.max(opMin, Math.min(opMax, unclampedOp));
  const saturated = op !== unclampedOp || saturatingHigh || saturatingLow;

  return {
    op,
    pTerm,
    iTerm: nextIntegral,
    dTerm: dFiltered,
    error,
    saturated,
    nextState: {
      integralTerm: nextIntegral,
      prevPv: pv,
      dFiltered,
      prevOp: op,
    },
  };
}

/* ============================================================================
   3. CLOSED-LOOP FOPDT STEP & DISTURBANCE SIMULATOR
   ============================================================================ */

export interface SimPoint {
  t: number;
  sp: number;
  pv: number;
  op: number;
  pTerm: number;
  iTerm: number;
  dTerm: number;
}

export interface ClosedLoopSimResult {
  points: SimPoint[];
  overshootPct: number;
  riseTimeS: number | null;
  settlingTimeS: number | null;
  steadyStateError: number;
  peakPv: number;
  iae: number;
}

export function simulateClosedLoopStep(params: {
  gainK: number;
  deadTimeL: number;
  timeConstT: number;
  kp: number;
  ti: number;
  td: number;
  sampleTimeS: number;
  durationS: number;
  ambientPv: number;
  setpoint: number;
  disturbanceOpPct: number;
  noiseAmpPct: number;
  direction?: PidActionDirection;
}): ClosedLoopSimResult {
  const {
    gainK,
    deadTimeL,
    timeConstT,
    kp,
    ti,
    td,
    ambientPv,
    setpoint,
    disturbanceOpPct,
    noiseAmpPct,
  } = params;
  const direction = params.direction ?? 'reverse';

  const duration = Math.max(1, params.durationS);
  const dt = Math.max(0.005, Math.min(params.sampleTimeS, duration / 240));
  const totalSteps = Math.min(8000, Math.max(80, Math.round(duration / dt)));
  const effDt = duration / totalSteps;

  const delaySteps = Math.max(0, Math.round(deadTimeL / effDt));
  const delayBuf = new Float64Array(Math.max(1, delaySteps + 1));
  let delayHead = 0;

  let pv = ambientPv;
  let pidState: DiscretePidState = {
    integralTerm: 0,
    prevPv: ambientPv,
    dFiltered: 0,
    prevOp: 0,
  };

  const stepAtStep = Math.max(2, Math.floor(totalSteps * 0.05));
  const disturbAtStep = Math.floor(totalSteps * 0.58);
  const targetDelta = setpoint - ambientPv;
  const pvSpan = Math.max(1e-6, Math.abs(targetDelta));

  const stride = Math.max(1, Math.floor(totalSteps / 220));
  const points: SimPoint[] = [];

  let peakPv = ambientPv;
  let t10: number | null = null;
  let t90: number | null = null;
  let lastOutsideBandTime: number | null = null;
  let iae = 0;

  for (let i = 0; i <= totalSteps; i++) {
    const t = i * effDt;
    const sp = i >= stepAtStep ? setpoint : ambientPv;

    // Deterministic micro-noise so chart stays smooth without flickering on re-render
    const noise =
      noiseAmpPct > 0
        ? (noiseAmpPct / 100) *
          pvSpan *
          0.5 *
          (Math.sin(i * 1.73) * 0.6 + Math.sin(i * 4.19) * 0.4)
        : 0;
    const measuredPv = pv + noise;

    const pidStep = stepDiscretePid({
      sp,
      pv: measuredPv,
      kp: Number.isFinite(kp) ? kp : 0,
      ti: Number.isFinite(ti) ? ti : 0,
      td: Number.isFinite(td) ? td : 0,
      dt: effDt,
      direction,
      opMin: 0,
      opMax: 100,
      state: pidState,
    });
    pidState = pidStep.nextState;

    const dist = i >= disturbAtStep ? disturbanceOpPct : 0;
    const effectiveOp = pidStep.op + dist;

    // Push into dead-time buffer & pop delayed input
    delayBuf[delayHead] = effectiveOp;
    const readIdx = (delayHead + 1) % delayBuf.length;
    const delayedOp = delaySteps === 0 ? effectiveOp : delayBuf[readIdx];
    delayHead = readIdx;

    // FOPDT plant update:
    // Reverse acting (heating/filling): +OP raises PV above ambientPv
    // Direct acting (cooling/chiller):  +OP lowers PV below ambientPv (supports negative setpoints!)
    const plantSign = direction === 'reverse' ? 1 : -1;
    const pvTargetSteady = ambientPv + plantSign * gainK * delayedOp;
    const alphaPlant = effDt / (timeConstT + effDt);
    pv = pv + alphaPlant * (pvTargetSteady - pv);

    // Metrics before disturbance injection
    if (i >= stepAtStep && i < disturbAtStep) {
      const tSinceStep = (i - stepAtStep) * effDt;
      iae += Math.abs(sp - pv) * effDt;

      if (targetDelta > 0) {
        if (pv > peakPv) peakPv = pv;
        const progress = (pv - ambientPv) / targetDelta;
        if (t10 === null && progress >= 0.1) t10 = tSinceStep;
        if (t90 === null && progress >= 0.9) t90 = tSinceStep;
      } else if (targetDelta < 0) {
        if (pv < peakPv) peakPv = pv;
        const progress = (pv - ambientPv) / targetDelta;
        if (t10 === null && progress >= 0.1) t10 = tSinceStep;
        if (t90 === null && progress >= 0.9) t90 = tSinceStep;
      }

      if (Math.abs(pv - setpoint) > 0.02 * pvSpan) {
        lastOutsideBandTime = tSinceStep;
      }
    }

    if (i % stride === 0 || i === totalSteps) {
      points.push({
        t,
        sp,
        pv: measuredPv,
        op: pidStep.op,
        pTerm: pidStep.pTerm,
        iTerm: pidStep.iTerm,
        dTerm: pidStep.dTerm,
      });
    }
  }

  let overshootPct = 0;
  if (targetDelta > 0 && peakPv > setpoint) {
    overshootPct = ((peakPv - setpoint) / targetDelta) * 100;
  } else if (targetDelta < 0 && peakPv < setpoint) {
    overshootPct = ((setpoint - peakPv) / Math.abs(targetDelta)) * 100;
  }

  const riseTimeS = t10 !== null && t90 !== null ? Math.max(0, t90 - t10) : null;
  const beforeDistDuration = (disturbAtStep - stepAtStep) * effDt;
  const settlingTimeS =
    lastOutsideBandTime !== null && lastOutsideBandTime < beforeDistDuration * 0.96
      ? lastOutsideBandTime
      : null;

  // Steady-state error evaluated just before disturbance
  const preDistIdx = Math.max(0, Math.floor((points.length - 1) * 0.56));
  const steadyStateError =
    points.length > 0 ? setpoint - points[preDistIdx].pv : NaN;

  return {
    points,
    overshootPct,
    riseTimeS,
    settlingTimeS,
    steadyStateError,
    peakPv,
    iae,
  };
}

/* ============================================================================
   4. PLC STRUCTURED TEXT (ST) GENERATOR
   ============================================================================ */

export function generatePlcPidStCode(params: {
  kp: number;
  ti: number;
  td: number;
  ts: number;
  direction: PidActionDirection;
}): string {
  const kp = Number.isFinite(params.kp) ? Number(params.kp.toFixed(4)) : 1.0;
  const ti = Number.isFinite(params.ti) ? Number(params.ti.toFixed(3)) : 0.0;
  const td = Number.isFinite(params.td) ? Number(params.td.toFixed(3)) : 0.0;
  const ts = Number.isFinite(params.ts) ? Number(params.ts.toFixed(3)) : 0.1;
  const errExpr = params.direction === 'reverse' ? 'rSP - rPV' : 'rPV - rSP';
  const dSign = params.direction === 'reverse' ? '-' : '';

  return `// PLC Cyclic Interrupt (Ts = ${ts} s) — Standard ISA PID with Anti-Windup
rKp := ${kp}; rTi := ${ti}; rTd := ${td}; rTs := ${ts};
rErr := ${errExpr};
rP := rKp * rErr;
IF rTd > 0.0 THEN
    rAlpha := rTs / ((rTd / 10.0) + rTs);
    rD := rD + rAlpha * (${dSign}rKp * rTd * (rPV - rPrevPV) / rTs - rD);
ELSE rD := 0.0; END_IF;
rPreOut := rP + rI + rD;
IF rTi > 0.0 AND NOT ((rPreOut >= 100.0 AND rErr > 0.0) OR (rPreOut <= 0.0 AND rErr < 0.0)) THEN
    rI := rI + (rKp / rTi) * rErr * rTs;
END_IF;
rOP := LIMIT(MN := 0.0, IN := rP + rI + rD, MX := 100.0);
rPrevPV := rPV;`;
}

export function formatPidNum(val: number, maxDecimals = 3): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) < 1e-12) return '0';
  const rounded = Number(val.toFixed(maxDecimals));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}
