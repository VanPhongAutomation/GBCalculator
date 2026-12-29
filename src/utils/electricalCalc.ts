// Electrical Engineering Calculation Engine (VI / EN)
// 1. S, P, Q Power & Current (1-phase, 3-phase, DC)
// 2. Line / Phase Voltage & Current (Star Y / Delta Δ + Y-Δ motor starting)
// 3. Cable Cross-Section & Voltage Drop (IEC 60364-5-52 / TCVN)
// 4. Circuit Breaker (MCB/MCCB) Selection by Current & Load Type (Resistive, Inductive, Capacitive)
// 5. Practical Electrician Extras: Power Factor Capacitor Bank (kVAr), Ohm's Law Solver, Motor RPM/Torque, Energy Cost

export type ElectricalSubTab = 'power' | 'star-delta' | 'cable' | 'cb' | 'extras';
export type PhaseSystem = '1ph' | '3ph' | 'dc';
export type PowerSolveMode = 'from-ui' | 'from-p' | 'from-pq';
export type ConnectionType = 'star' | 'delta';
export type ConductorMaterial = 'cu' | 'al';
export type InsulationType = 'pvc70' | 'xlpe90';
export type LoadType = 'resistive' | 'inductive-dol' | 'inductive-vfd' | 'capacitive';

export const SQRT3 = Math.sqrt(3);

/* ============================================================================
   1. POWER CALCULATOR (S, P, Q, I, cosφ)
   ============================================================================ */

export interface PowerResult {
  valid: boolean;
  system: PhaseSystem;
  voltageV: number;
  currentA: number;
  pWatts: number;
  qVar: number;
  sVa: number;
  cosPhi: number;
  sinPhi: number;
  tanPhi: number;
  angleDeg: number;
  inputPowerWatts: number; // electrical input power (when efficiency < 100%)
  efficiencyPct: number;
}

export function calculatePower(params: {
  system: PhaseSystem;
  mode: PowerSolveMode;
  voltageV: number;
  currentA: number;
  pKw: number;
  qKvar: number;
  cosPhi: number;
  efficiencyPct: number;
}): PowerResult {
  const { system, mode, voltageV, currentA, pKw, qKvar, efficiencyPct } = params;
  const eff = Math.max(1, Math.min(100, Number.isFinite(efficiencyPct) ? efficiencyPct : 100));
  const effRatio = eff / 100;
  const pf = system === 'dc' ? 1 : Math.max(0.01, Math.min(1, Number.isFinite(params.cosPhi) ? params.cosPhi : 0.85));
  const phaseFactor = system === '3ph' ? SQRT3 : 1;

  const invalid: PowerResult = {
    valid: false,
    system,
    voltageV,
    currentA: NaN,
    pWatts: NaN,
    qVar: NaN,
    sVa: NaN,
    cosPhi: pf,
    sinPhi: NaN,
    tanPhi: NaN,
    angleDeg: NaN,
    inputPowerWatts: NaN,
    efficiencyPct: eff,
  };

  if (!Number.isFinite(voltageV) || voltageV <= 0) return invalid;

  if (mode === 'from-ui') {
    if (!Number.isFinite(currentA) || currentA < 0) return invalid;
    const sVa = phaseFactor * voltageV * currentA;
    const sinPhi = system === 'dc' ? 0 : Math.sqrt(Math.max(0, 1 - pf * pf));
    const inputPowerWatts = sVa * pf;
    const pWatts = inputPowerWatts * effRatio;
    const qVar = system === 'dc' ? 0 : sVa * sinPhi;
    const angleDeg = system === 'dc' ? 0 : (Math.acos(pf) * 180) / Math.PI;
    return {
      valid: true,
      system,
      voltageV,
      currentA,
      pWatts,
      qVar,
      sVa,
      cosPhi: pf,
      sinPhi,
      tanPhi: pf > 0 ? sinPhi / pf : 0,
      angleDeg,
      inputPowerWatts,
      efficiencyPct: eff,
    };
  }

  if (mode === 'from-p') {
    if (!Number.isFinite(pKw) || pKw < 0) return invalid;
    const pWatts = pKw * 1000;
    const inputPowerWatts = pWatts / effRatio;
    const sVa = inputPowerWatts / pf;
    const sinPhi = system === 'dc' ? 0 : Math.sqrt(Math.max(0, 1 - pf * pf));
    const qVar = system === 'dc' ? 0 : sVa * sinPhi;
    const calcCurrent = sVa / (phaseFactor * voltageV);
    const angleDeg = system === 'dc' ? 0 : (Math.acos(pf) * 180) / Math.PI;
    return {
      valid: true,
      system,
      voltageV,
      currentA: calcCurrent,
      pWatts,
      qVar,
      sVa,
      cosPhi: pf,
      sinPhi,
      tanPhi: pf > 0 ? sinPhi / pf : 0,
      angleDeg,
      inputPowerWatts,
      efficiencyPct: eff,
    };
  }

  // mode === 'from-pq'
  if (!Number.isFinite(pKw) || pKw < 0 || !Number.isFinite(qKvar) || qKvar < 0) return invalid;
  const pWatts = pKw * 1000;
  const qVar = system === 'dc' ? 0 : qKvar * 1000;
  const sVa = Math.hypot(pWatts, qVar);
  const calcPf = sVa > 0 ? pWatts / sVa : 1;
  const sinPhi = sVa > 0 ? qVar / sVa : 0;
  const calcCurrent = sVa / (phaseFactor * voltageV);
  const angleDeg = sVa > 0 ? (Math.atan2(qVar, pWatts) * 180) / Math.PI : 0;
  return {
    valid: true,
    system,
    voltageV,
    currentA: calcCurrent,
    pWatts,
    qVar,
    sVa,
    cosPhi: calcPf,
    sinPhi,
    tanPhi: calcPf > 0 ? sinPhi / calcPf : 0,
    angleDeg,
    inputPowerWatts: pWatts,
    efficiencyPct: 100,
  };
}

/* ============================================================================
   2. LINE / PHASE VOLTAGE & CURRENT (STAR Y / DELTA Δ)
   ============================================================================ */

export interface StarDeltaResult {
  valid: boolean;
  connection: ConnectionType;
  uLine: number;
  uPhase: number;
  iLine: number;
  iPhase: number;
  sKva: number;
  pKw: number;
  // Practical Y-Δ motor starting numbers (based on iLine as DOL rated current)
  motorPhaseCurrentA: number;
  starStartingCurrentA: number; // ~2x In (1/3 of 6x DOL)
  dolStartingCurrentA: number; // ~6x In
  contactorMainDeltaA: number; // 0.58 * In
  contactorStarA: number; // 0.33 * In
  overloadRelayBranchA: number; // 0.58 * In (when placed in phase branch)
}

export function calculateStarDelta(params: {
  connection: ConnectionType;
  uLine: number;
  iLine: number;
  cosPhi: number;
}): StarDeltaResult {
  const { connection, uLine, iLine } = params;
  const pf = Math.max(0.05, Math.min(1, Number.isFinite(params.cosPhi) ? params.cosPhi : 0.85));

  if (!Number.isFinite(uLine) || uLine < 0 || !Number.isFinite(iLine) || iLine < 0) {
    return {
      valid: false,
      connection,
      uLine: NaN,
      uPhase: NaN,
      iLine: NaN,
      iPhase: NaN,
      sKva: NaN,
      pKw: NaN,
      motorPhaseCurrentA: NaN,
      starStartingCurrentA: NaN,
      dolStartingCurrentA: NaN,
      contactorMainDeltaA: NaN,
      contactorStarA: NaN,
      overloadRelayBranchA: NaN,
    };
  }

  const uPhase = connection === 'star' ? uLine / SQRT3 : uLine;
  const iPhase = connection === 'star' ? iLine : iLine / SQRT3;
  const sKva = (SQRT3 * uLine * iLine) / 1000;
  const pKw = sKva * pf;

  return {
    valid: true,
    connection,
    uLine,
    uPhase,
    iLine,
    iPhase,
    sKva,
    pKw,
    motorPhaseCurrentA: iLine / SQRT3,
    dolStartingCurrentA: iLine * 6,
    starStartingCurrentA: iLine * 2,
    contactorMainDeltaA: iLine / SQRT3, // ≈ 0.577 * In
    contactorStarA: iLine / 3, // ≈ 0.333 * In
    overloadRelayBranchA: iLine / SQRT3,
  };
}

/* ============================================================================
   3. CABLE CROSS-SECTION & VOLTAGE DROP (IEC 60364-5-52 / TCVN)
   ============================================================================ */

export interface StandardCableRow {
  mm2: number;
  // Base ampacity at 30°C ambient, 3 loaded conductors (Method C / B2 typical industrial)
  cuPvcA: number;
  cuXlpeA: number;
  alPvcA: number;
  alXlpeA: number;
}

// Conservative practical IEC 60364-5-52 reference ampacities (30°C, enclosed/tray typical)
export const STANDARD_CABLES: StandardCableRow[] = [
  { mm2: 1.5, cuPvcA: 15.5, cuXlpeA: 19.5, alPvcA: 12, alXlpeA: 15 },
  { mm2: 2.5, cuPvcA: 21, cuXlpeA: 27, alPvcA: 16.5, alXlpeA: 21 },
  { mm2: 4, cuPvcA: 28, cuXlpeA: 36, alPvcA: 22, alXlpeA: 28 },
  { mm2: 6, cuPvcA: 36, cuXlpeA: 46, alPvcA: 28, alXlpeA: 36 },
  { mm2: 10, cuPvcA: 50, cuXlpeA: 63, alPvcA: 39, alXlpeA: 49 },
  { mm2: 16, cuPvcA: 68, cuXlpeA: 85, alPvcA: 53, alXlpeA: 66 },
  { mm2: 25, cuPvcA: 89, cuXlpeA: 112, alPvcA: 70, alXlpeA: 87 },
  { mm2: 35, cuPvcA: 110, cuXlpeA: 138, alPvcA: 86, alXlpeA: 107 },
  { mm2: 50, cuPvcA: 134, cuXlpeA: 168, alPvcA: 104, alXlpeA: 131 },
  { mm2: 70, cuPvcA: 171, cuXlpeA: 213, alPvcA: 133, alXlpeA: 166 },
  { mm2: 95, cuPvcA: 207, cuXlpeA: 258, alPvcA: 161, alXlpeA: 201 },
  { mm2: 120, cuPvcA: 239, cuXlpeA: 299, alPvcA: 186, alXlpeA: 233 },
  { mm2: 150, cuPvcA: 275, cuXlpeA: 344, alPvcA: 214, alXlpeA: 268 },
  { mm2: 185, cuPvcA: 314, cuXlpeA: 392, alPvcA: 245, alXlpeA: 306 },
  { mm2: 240, cuPvcA: 370, cuXlpeA: 461, alPvcA: 288, alXlpeA: 360 },
  { mm2: 300, cuPvcA: 426, cuXlpeA: 530, alPvcA: 332, alXlpeA: 413 },
];

export const AMBIENT_DERATING: Record<InsulationType, { tempC: number; factor: number }[]> = {
  pvc70: [
    { tempC: 25, factor: 1.06 },
    { tempC: 30, factor: 1.0 },
    { tempC: 35, factor: 0.94 },
    { tempC: 40, factor: 0.87 },
    { tempC: 45, factor: 0.79 },
    { tempC: 50, factor: 0.71 },
  ],
  xlpe90: [
    { tempC: 25, factor: 1.04 },
    { tempC: 30, factor: 1.0 },
    { tempC: 35, factor: 0.96 },
    { tempC: 40, factor: 0.91 },
    { tempC: 45, factor: 0.87 },
    { tempC: 50, factor: 0.82 },
  ],
};

// Resistivity at operating temperature (Ω·mm²/m)
export function getConductorResistivity(
  material: ConductorMaterial,
  insulation: InsulationType
): number {
  if (material === 'cu') {
    return insulation === 'xlpe90' ? 0.0225 : 0.021;
  }
  return insulation === 'xlpe90' ? 0.036 : 0.034;
}

export function getBaseAmpacity(
  row: StandardCableRow,
  material: ConductorMaterial,
  insulation: InsulationType,
  system: PhaseSystem
): number {
  let base =
    material === 'cu'
      ? insulation === 'xlpe90'
        ? row.cuXlpeA
        : row.cuPvcA
      : insulation === 'xlpe90'
        ? row.alXlpeA
        : row.alPvcA;
  // 2 loaded conductors (1ph / DC) carry ~10% more current than 3 loaded conductors
  if (system !== '3ph') {
    base = Math.round(base * 1.1 * 10) / 10;
  }
  return base;
}

export interface CableSizingResult {
  valid: boolean;
  currentA: number;
  requiredAmpacityA: number;
  minSectionByDropMm2: number;
  recommendedMm2: number;
  recommendedAmpacityA: number;
  actualDropV: number;
  actualDropPct: number;
  powerLossW: number;
  currentDensityAMm2: number;
  dropOk: boolean;
  exceedsMaxStandard: boolean;
  resistivity: number;
  kTotal: number;
}

export function calculateVoltageDrop(params: {
  system: PhaseSystem;
  currentA: number;
  lengthM: number;
  sectionMm2: number;
  voltageV: number;
  cosPhi: number;
  material: ConductorMaterial;
  insulation: InsulationType;
}): { dropV: number; dropPct: number; powerLossW: number } {
  const { system, currentA, lengthM, sectionMm2, voltageV, material, insulation } = params;
  const pf = system === 'dc' ? 1 : Math.max(0.1, Math.min(1, params.cosPhi));
  const rho = getConductorResistivity(material, insulation);
  const loopFactor = system === '3ph' ? SQRT3 : 2;
  // Inductive reactance approximation for larger AC cables (~0.08 mΩ/m)
  const reactancePerM = system === 'dc' ? 0 : 0.00008;
  const sinPhi = Math.sqrt(Math.max(0, 1 - pf * pf));
  const rPerM = rho / sectionMm2;
  const dropV = loopFactor * lengthM * currentA * (rPerM * pf + reactancePerM * sinPhi);
  const dropPct = voltageV > 0 ? (dropV / voltageV) * 100 : NaN;
  const conductorCount = system === '3ph' ? 3 : 2;
  const powerLossW = conductorCount * currentA * currentA * (rPerM * lengthM);
  return { dropV, dropPct, powerLossW };
}

export function calculateCableSizing(params: {
  system: PhaseSystem;
  currentA: number;
  voltageV: number;
  lengthM: number;
  cosPhi: number;
  maxDropPct: number;
  material: ConductorMaterial;
  insulation: InsulationType;
  ambientFactor: number;
  groupFactor: number;
}): CableSizingResult {
  const {
    system,
    currentA,
    voltageV,
    lengthM,
    maxDropPct,
    material,
    insulation,
    ambientFactor,
    groupFactor,
  } = params;
  const pf = system === 'dc' ? 1 : Math.max(0.1, Math.min(1, params.cosPhi));
  const kTotal = Math.max(0.2, ambientFactor * groupFactor);
  const rho = getConductorResistivity(material, insulation);

  const invalid: CableSizingResult = {
    valid: false,
    currentA: NaN,
    requiredAmpacityA: NaN,
    minSectionByDropMm2: NaN,
    recommendedMm2: NaN,
    recommendedAmpacityA: NaN,
    actualDropV: NaN,
    actualDropPct: NaN,
    powerLossW: NaN,
    currentDensityAMm2: NaN,
    dropOk: false,
    exceedsMaxStandard: false,
    resistivity: rho,
    kTotal,
  };

  if (
    !Number.isFinite(currentA) ||
    currentA <= 0 ||
    !Number.isFinite(voltageV) ||
    voltageV <= 0 ||
    !Number.isFinite(lengthM) ||
    lengthM < 0 ||
    !Number.isFinite(maxDropPct) ||
    maxDropPct <= 0
  ) {
    return invalid;
  }

  const requiredAmpacityA = currentA / kTotal;
  const maxDropV = (voltageV * maxDropPct) / 100;
  const loopFactor = system === '3ph' ? SQRT3 : 2;
  const minSectionByDropMm2 =
    lengthM > 0 && maxDropV > 0 ? (loopFactor * rho * lengthM * currentA * pf) / maxDropV : 0;

  let chosen: StandardCableRow | null = null;
  for (const row of STANDARD_CABLES) {
    const deratedIz = getBaseAmpacity(row, material, insulation, system) * kTotal;
    const dropCheck = calculateVoltageDrop({
      system,
      currentA,
      lengthM,
      sectionMm2: row.mm2,
      voltageV,
      cosPhi: pf,
      material,
      insulation,
    });
    if (deratedIz >= currentA && dropCheck.dropPct <= maxDropPct + 1e-9) {
      chosen = row;
      break;
    }
  }

  const exceedsMaxStandard = chosen === null;
  const finalRow = chosen ?? STANDARD_CABLES[STANDARD_CABLES.length - 1];
  const recommendedAmpacityA = getBaseAmpacity(finalRow, material, insulation, system) * kTotal;
  const actual = calculateVoltageDrop({
    system,
    currentA,
    lengthM,
    sectionMm2: finalRow.mm2,
    voltageV,
    cosPhi: pf,
    material,
    insulation,
  });

  return {
    valid: true,
    currentA,
    requiredAmpacityA,
    minSectionByDropMm2,
    recommendedMm2: finalRow.mm2,
    recommendedAmpacityA,
    actualDropV: actual.dropV,
    actualDropPct: actual.dropPct,
    powerLossW: actual.powerLossW,
    currentDensityAMm2: currentA / finalRow.mm2,
    dropOk: actual.dropPct <= maxDropPct + 1e-9 && recommendedAmpacityA >= currentA,
    exceedsMaxStandard,
    resistivity: rho,
    kTotal,
  };
}

/* ============================================================================
   4. CIRCUIT BREAKER (CB) SELECTION BY CURRENT & LOAD TYPE
   ============================================================================ */

export const STANDARD_CB_RATINGS = [
  6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000,
  1250, 1600,
] as const;

export interface LoadTypeProfile {
  id: LoadType;
  nameVi: string;
  nameEn: string;
  examplesVi: string;
  examplesEn: string;
  defaultFactor: number;
  factorRange: string;
  tripCurve: string;
  tripCurveDescVi: string;
  tripCurveDescEn: string;
  formulaVi: string;
  formulaEn: string;
}

export const LOAD_TYPE_PROFILES: Record<LoadType, LoadTypeProfile> = {
  resistive: {
    id: 'resistive',
    nameVi: 'Tải trở (Resistive)',
    nameEn: 'Resistive Load',
    examplesVi: 'Đèn chiếu sáng, điện trở sấy, bình nước nóng, lò nướng, ổ cắm dân dụng',
    examplesEn: 'Lighting, heaters, water heaters, ovens, general outlets',
    defaultFactor: 1.25,
    factorRange: '1.20 – 1.25',
    tripCurve: 'Type B (3–5×In) / Type C',
    tripCurveDescVi: 'Dòng khởi động thấp (~1×Ib), dùng MCB đường cong B hoặc C.',
    tripCurveDescEn: 'Low inrush (~1×Ib), use MCB Curve B or C.',
    formulaVi: 'I_CB = 1.25 × I_tải (chọn dòng định mức CB chuẩn gần nhất ≥ I_CB)',
    formulaEn: 'I_CB = 1.25 × I_load (pick next standard CB rating ≥ I_CB)',
  },
  'inductive-dol': {
    id: 'inductive-dol',
    nameVi: 'Tải cảm — Động cơ DOL',
    nameEn: 'Inductive — DOL Motor',
    examplesVi: 'Động cơ khởi động trực tiếp (DOL), bơm, quạt, máy nén khí, biến áp',
    examplesEn: 'Direct-on-line motors, pumps, fans, compressors, transformers',
    defaultFactor: 1.6,
    factorRange: '1.50 – 2.00',
    tripCurve: 'Type D (10–20×In) / MCCB / MPCB',
    tripCurveDescVi:
      'Dòng khởi động cao (5–7×Ib); nên dùng MCB Type D hoặc MCCB + Rơ-le nhiệt / MPCB (GV2/GV3).',
    tripCurveDescEn:
      'High starting surge (5–7×Ib); use MCB Type D or MCCB + Thermal Overload / MPCB.',
    formulaVi: 'I_CB = (1.5 ÷ 2.0) × I_đm (kết hợp Rơ-le nhiệt đặt 1.0–1.05 × I_đm)',
    formulaEn: 'I_CB = (1.5–2.0) × I_rated (pair with overload relay at 1.0–1.05 × I_rated)',
  },
  'inductive-vfd': {
    id: 'inductive-vfd',
    nameVi: 'Tải cảm — Qua VFD / Nhẹ',
    nameEn: 'Inductive — VFD / Soft-start',
    examplesVi: 'Động cơ chạy Biến tần (VFD), khởi động mềm, van điện từ, cuộn hút',
    examplesEn: 'VFD-driven motors, soft starters, solenoids, contactors',
    defaultFactor: 1.35,
    factorRange: '1.25 – 1.40',
    tripCurve: 'Type C (5–10×In) / MCCB',
    tripCurveDescVi: 'Biến tần đã giới hạn dòng khởi động; dùng MCB Type C hoặc MCCB.',
    tripCurveDescEn: 'VFD limits starting current; MCB Curve C or MCCB is ideal.',
    formulaVi: 'I_CB = (1.25 ÷ 1.4) × I_tải (theo dòng đầu vào định mức VFD)',
    formulaEn: 'I_CB = (1.25–1.4) × I_load (based on VFD rated input current)',
  },
  capacitive: {
    id: 'capacitive',
    nameVi: 'Tải dung (Capacitive)',
    nameEn: 'Capacitive Load',
    examplesVi: 'Tụ bù cos φ hạ thế, bộ nguồn xung công suất lớn (SMPS), UPS',
    examplesEn: 'Power factor capacitor banks, large SMPS, UPS inputs',
    defaultFactor: 1.5,
    factorRange: '1.43 – 1.60',
    tripCurve: 'Type C / Type D / MCCB',
    tripCurveDescVi:
      'Chịu dòng quá áp + sóng hài (1.3×) và dung sai điện dung (1.1×) ⇒ 1.3×1.1 = 1.43 (IEC 60831).',
    tripCurveDescEn:
      'Withstands overvoltage/harmonics (1.3×) & capacitance tolerance (1.1×) ⇒ ≥1.43×In (IEC 60831).',
    formulaVi: 'I_CB ≥ 1.43 × I_C (thực tế chọn 1.5 × I_C, ưu tiên MCCB hoặc MCB Type C/D)',
    formulaEn: 'I_CB ≥ 1.43 × I_C (practically 1.5 × I_C, MCCB or MCB Curve C/D)',
  },
};

export interface CbSelectionResult {
  valid: boolean;
  loadCurrentA: number;
  factor: number;
  minCbCurrentA: number;
  selectedRatingA: number;
  nextHigherRatingA: number | null;
  breakerType: 'MCB' | 'MCCB' | 'ACB';
  polesRecommended: string;
  profile: LoadTypeProfile;
  minCopperWireMm2: number;
  exceedsMaxRating: boolean;
}

export function selectCircuitBreaker(params: {
  system: PhaseSystem;
  loadCurrentA: number;
  loadType: LoadType;
  customFactor?: number;
}): CbSelectionResult {
  const { system, loadCurrentA, loadType, customFactor } = params;
  const profile = LOAD_TYPE_PROFILES[loadType];
  const factor =
    customFactor !== undefined && Number.isFinite(customFactor) && customFactor >= 1
      ? customFactor
      : profile.defaultFactor;

  if (!Number.isFinite(loadCurrentA) || loadCurrentA <= 0) {
    return {
      valid: false,
      loadCurrentA: NaN,
      factor,
      minCbCurrentA: NaN,
      selectedRatingA: NaN,
      nextHigherRatingA: null,
      breakerType: 'MCB',
      polesRecommended: system === '3ph' ? '3P / 4P' : '1P+N / 2P',
      profile,
      minCopperWireMm2: NaN,
      exceedsMaxRating: false,
    };
  }

  const minCbCurrentA = loadCurrentA * factor;
  const idx = STANDARD_CB_RATINGS.findIndex((r) => r >= minCbCurrentA - 1e-9);
  const exceedsMaxRating = idx === -1;
  const selectedRatingA = exceedsMaxRating
    ? STANDARD_CB_RATINGS[STANDARD_CB_RATINGS.length - 1]
    : STANDARD_CB_RATINGS[idx];
  const nextHigherRatingA =
    !exceedsMaxRating && idx + 1 < STANDARD_CB_RATINGS.length
      ? STANDARD_CB_RATINGS[idx + 1]
      : null;

  const breakerType: 'MCB' | 'MCCB' | 'ACB' =
    selectedRatingA <= 63 ? 'MCB' : selectedRatingA <= 800 ? 'MCCB' : 'ACB';

  const polesRecommended =
    system === '3ph'
      ? loadType === 'capacitive' || loadType === 'inductive-dol'
        ? '3P'
        : '3P / 3P+N / 4P'
      : system === 'dc'
        ? '2P DC'
        : '1P+N / 2P';

  // Coordination: Iz (cable) >= In (CB rating) using Cu PVC baseline
  const matchingCable =
    STANDARD_CABLES.find((row) => getBaseAmpacity(row, 'cu', 'pvc70', system) >= selectedRatingA) ??
    STANDARD_CABLES[STANDARD_CABLES.length - 1];

  return {
    valid: true,
    loadCurrentA,
    factor,
    minCbCurrentA,
    selectedRatingA,
    nextHigherRatingA,
    breakerType,
    polesRecommended,
    profile,
    minCopperWireMm2: matchingCable.mm2,
    exceedsMaxRating,
  };
}

/* ============================================================================
   5. EXTRA ELECTRICIAN TOOLS
   ============================================================================ */

// 5A. Power Factor Correction (Capacitor Bank kVAr)
export interface CapacitorBankResult {
  valid: boolean;
  qRequiredKvar: number;
  tanPhi1: number;
  tanPhi2: number;
  capacitorCurrentA: number;
  recommendedCbA: number;
  currentBeforeA: number;
  currentAfterA: number;
  currentReductionPct: number;
  lineLossReductionPct: number;
  capacitanceUfPerPhaseDelta: number;
  suggestedSteps: string;
}

export function calculateCapacitorBank(params: {
  pKw: number;
  cosPhi1: number;
  cosPhi2: number;
  voltageV: number;
  freqHz: number;
}): CapacitorBankResult {
  const { pKw, cosPhi1, cosPhi2, voltageV, freqHz } = params;
  const invalid: CapacitorBankResult = {
    valid: false,
    qRequiredKvar: NaN,
    tanPhi1: NaN,
    tanPhi2: NaN,
    capacitorCurrentA: NaN,
    recommendedCbA: NaN,
    currentBeforeA: NaN,
    currentAfterA: NaN,
    currentReductionPct: NaN,
    lineLossReductionPct: NaN,
    capacitanceUfPerPhaseDelta: NaN,
    suggestedSteps: '—',
  };

  if (
    !Number.isFinite(pKw) ||
    pKw <= 0 ||
    !Number.isFinite(cosPhi1) ||
    cosPhi1 <= 0.1 ||
    cosPhi1 >= 1 ||
    !Number.isFinite(cosPhi2) ||
    cosPhi2 <= cosPhi1 ||
    cosPhi2 > 1 ||
    !Number.isFinite(voltageV) ||
    voltageV <= 0 ||
    !Number.isFinite(freqHz) ||
    freqHz <= 0
  ) {
    return invalid;
  }

  const tanPhi1 = Math.tan(Math.acos(cosPhi1));
  const tanPhi2 = Math.tan(Math.acos(cosPhi2));
  const qRequiredKvar = pKw * (tanPhi1 - tanPhi2);
  const capacitorCurrentA = (qRequiredKvar * 1000) / (SQRT3 * voltageV);
  const cbSel = selectCircuitBreaker({
    system: '3ph',
    loadCurrentA: capacitorCurrentA,
    loadType: 'capacitive',
  });
  const currentBeforeA = (pKw * 1000) / (SQRT3 * voltageV * cosPhi1);
  const currentAfterA = (pKw * 1000) / (SQRT3 * voltageV * cosPhi2);
  const currentReductionPct = ((currentBeforeA - currentAfterA) / currentBeforeA) * 100;
  const lineLossReductionPct = (1 - Math.pow(cosPhi1 / cosPhi2, 2)) * 100;

  // Delta-connected 3-phase capacitor bank: Q = 3 * (2*pi*f*C) * U_L^2
  const capacitanceF = (qRequiredKvar * 1000) / (3 * 2 * Math.PI * freqHz * voltageV * voltageV);
  const capacitanceUfPerPhaseDelta = capacitanceF * 1e6;

  // Practical step suggestion (standard 5, 10, 15, 20, 25, 30, 50 kVAr cans)
  const roundedKvar = Math.ceil(qRequiredKvar / 5) * 5;
  let suggestedSteps = `${roundedKvar} kVAr`;
  if (roundedKvar <= 30) {
    suggestedSteps = `${roundedKvar} kVAr (${Math.max(1, roundedKvar / 5)} × 5 kVAr)`;
  } else if (roundedKvar <= 100) {
    const n10 = Math.ceil(roundedKvar / 10);
    suggestedSteps = `${n10 * 10} kVAr (${n10} × 10 kVAr)`;
  } else {
    const n25 = Math.ceil(roundedKvar / 25);
    suggestedSteps = `${n25 * 25} kVAr (${n25} × 25 kVAr)`;
  }

  return {
    valid: true,
    qRequiredKvar,
    tanPhi1,
    tanPhi2,
    capacitorCurrentA,
    recommendedCbA: cbSel.selectedRatingA,
    currentBeforeA,
    currentAfterA,
    currentReductionPct,
    lineLossReductionPct,
    capacitanceUfPerPhaseDelta,
    suggestedSteps,
  };
}

// 5B. Ohm's Law Solver (any 2 of U, I, R, P)
export type OhmPair = 'ui' | 'ur' | 'ir' | 'up' | 'ip' | 'rp';

export interface OhmResult {
  valid: boolean;
  u: number;
  i: number;
  r: number;
  p: number;
}

export function solveOhmsLaw(pair: OhmPair, a: number, b: number): OhmResult {
  const invalid: OhmResult = { valid: false, u: NaN, i: NaN, r: NaN, p: NaN };
  if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) return invalid;

  switch (pair) {
    case 'ui': // a=U, b=I
      return { valid: true, u: a, i: b, r: a / b, p: a * b };
    case 'ur': // a=U, b=R
      return { valid: true, u: a, i: a / b, r: b, p: (a * a) / b };
    case 'ir': // a=I, b=R
      return { valid: true, u: a * b, i: a, r: b, p: a * a * b };
    case 'up': // a=U, b=P
      return { valid: true, u: a, i: b / a, r: (a * a) / b, p: b };
    case 'ip': // a=I, b=P
      return { valid: true, u: b / a, i: a, r: b / (a * a), p: b };
    case 'rp': // a=R, b=P
      return { valid: true, u: Math.sqrt(b * a), i: Math.sqrt(b / a), r: a, p: b };
  }
}

// 5C. 3-Phase Induction Motor RPM, Slip & Torque (VFD)
export interface MotorSpeedResult {
  valid: boolean;
  syncRpm: number;
  actualRpm: number;
  torqueNm: number;
  angularVelRadS: number;
}

export function calculateMotorSpeedTorque(params: {
  freqHz: number;
  poles: number;
  slipPct: number;
  powerKw: number;
}): MotorSpeedResult {
  const { freqHz, poles, slipPct, powerKw } = params;
  if (
    !Number.isFinite(freqHz) ||
    freqHz <= 0 ||
    !Number.isFinite(poles) ||
    poles < 2 ||
    !Number.isFinite(slipPct) ||
    slipPct < 0 ||
    slipPct >= 100 ||
    !Number.isFinite(powerKw) ||
    powerKw <= 0
  ) {
    return { valid: false, syncRpm: NaN, actualRpm: NaN, torqueNm: NaN, angularVelRadS: NaN };
  }
  const syncRpm = (120 * freqHz) / poles;
  const actualRpm = syncRpm * (1 - slipPct / 100);
  const torqueNm = actualRpm > 0 ? (9550 * powerKw) / actualRpm : NaN;
  const angularVelRadS = (2 * Math.PI * actualRpm) / 60;
  return { valid: true, syncRpm, actualRpm, torqueNm, angularVelRadS };
}

// 5D. Energy Consumption & Electricity Cost Estimator
export interface EnergyCostResult {
  valid: boolean;
  kwhPerDay: number;
  kwhPerMonth: number;
  kwhPerYear: number;
  costPerDay: number;
  costPerMonth: number;
  costPerYear: number;
}

export function calculateEnergyCost(params: {
  powerKw: number;
  hoursPerDay: number;
  daysPerMonth: number;
  unitPriceVnd: number;
}): EnergyCostResult {
  const { powerKw, hoursPerDay, daysPerMonth, unitPriceVnd } = params;
  if (
    !Number.isFinite(powerKw) ||
    powerKw < 0 ||
    !Number.isFinite(hoursPerDay) ||
    hoursPerDay < 0 ||
    !Number.isFinite(daysPerMonth) ||
    daysPerMonth < 0 ||
    !Number.isFinite(unitPriceVnd) ||
    unitPriceVnd < 0
  ) {
    return {
      valid: false,
      kwhPerDay: NaN,
      kwhPerMonth: NaN,
      kwhPerYear: NaN,
      costPerDay: NaN,
      costPerMonth: NaN,
      costPerYear: NaN,
    };
  }
  const kwhPerDay = powerKw * hoursPerDay;
  const kwhPerMonth = kwhPerDay * daysPerMonth;
  const kwhPerYear = kwhPerMonth * 12;
  return {
    valid: true,
    kwhPerDay,
    kwhPerMonth,
    kwhPerYear,
    costPerDay: kwhPerDay * unitPriceVnd,
    costPerMonth: kwhPerMonth * unitPriceVnd,
    costPerYear: kwhPerYear * unitPriceVnd,
  };
}

export function formatElecNum(val: number, maxDecimals = 3): string {
  if (!Number.isFinite(val)) return '—';
  if (Math.abs(val) < 1e-12) return '0';
  const rounded = Number(val.toFixed(maxDecimals));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}
