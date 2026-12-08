// Psychrometric Dew Point Calculator Engine (Magnus-Tetens / Alduchov-Eskridge + Ideal Gas Law)

export type TempUnit = 'c' | 'f' | 'k';
export type PressureUnit = 'hpa' | 'pa' | 'kpa' | 'bar' | 'psi' | 'atm' | 'mmhg';
export type AbsHumUnit = 'gm3' | 'mgm3' | 'kgm3' | 'gl' | 'grft3' | 'lbft3';
export type VolConcUnit = 'ppmv' | 'pctv' | 'ppbv';
export type WeightConcUnit = 'ppmw' | 'gkg' | 'kgkg' | 'grlb' | 'pctw';

export type ComfortLevelId =
  | 'very_dry'
  | 'dry'
  | 'comfortable'
  | 'alright'
  | 'uncomfortable'
  | 'very_uncomfortable'
  | 'oppressive';

export interface ComfortZoneMeta {
  id: ComfortLevelId;
  labelVi: string;
  labelEn: string;
  rangeC: string;
  rangeF: string;
  color: string;
  bgTint: string;
}

export const COMFORT_ZONES: ComfortZoneMeta[] = [
  {
    id: 'very_dry',
    labelVi: 'Rất khô',
    labelEn: 'Very Dry',
    rangeC: '< 5 °C',
    rangeF: '< 41 °F',
    color: '#38bdf8',
    bgTint: 'rgba(56, 189, 248, 0.22)',
  },
  {
    id: 'dry',
    labelVi: 'Khô thoáng',
    labelEn: 'Dry',
    rangeC: '5 – 10 °C',
    rangeF: '41 – 50 °F',
    color: '#06b6d4',
    bgTint: 'rgba(6, 182, 212, 0.22)',
  },
  {
    id: 'comfortable',
    labelVi: 'Thoải mái',
    labelEn: 'Comfortable',
    rangeC: '10 – 16 °C',
    rangeF: '50 – 60 °F',
    color: '#22c55e',
    bgTint: 'rgba(34, 197, 94, 0.24)',
  },
  {
    id: 'alright',
    labelVi: 'Dễ chịu (Hơi ẩm)',
    labelEn: 'Alright',
    rangeC: '16 – 18 °C',
    rangeF: '60 – 65 °F',
    color: '#a3e635',
    bgTint: 'rgba(163, 230, 53, 0.25)',
  },
  {
    id: 'uncomfortable',
    labelVi: 'Khó chịu (Oi)',
    labelEn: 'Uncomfortable',
    rangeC: '18 – 21 °C',
    rangeF: '65 – 70 °F',
    color: '#f59e0b',
    bgTint: 'rgba(245, 158, 11, 0.26)',
  },
  {
    id: 'very_uncomfortable',
    labelVi: 'Rất khó chịu',
    labelEn: 'Very Uncomfortable',
    rangeC: '21 – 24 °C',
    rangeF: '70 – 75 °F',
    color: '#f97316',
    bgTint: 'rgba(249, 115, 22, 0.28)',
  },
  {
    id: 'oppressive',
    labelVi: 'Ngột ngạt',
    labelEn: 'Oppressive',
    rangeC: '≥ 24 °C',
    rangeF: '≥ 75 °F',
    color: '#ef4444',
    bgTint: 'rgba(239, 68, 68, 0.30)',
  },
];

export function classifyDewpointComfort(dewPointC: number): ComfortZoneMeta {
  if (dewPointC < 5) return COMFORT_ZONES[0];
  if (dewPointC < 10) return COMFORT_ZONES[1];
  if (dewPointC < 16) return COMFORT_ZONES[2];
  if (dewPointC < 18) return COMFORT_ZONES[3];
  if (dewPointC < 21) return COMFORT_ZONES[4];
  if (dewPointC < 24) return COMFORT_ZONES[5];
  return COMFORT_ZONES[6];
}

// ============================================================
// UNIT CONVERSION HELPERS
// ============================================================

export function tempToC(v: number, unit: TempUnit): number {
  if (unit === 'c') return v;
  if (unit === 'f') return ((v - 32) * 5) / 9;
  return v - 273.15;
}

export function tempFromC(c: number, unit: TempUnit): number {
  if (unit === 'c') return c;
  if (unit === 'f') return (c * 9) / 5 + 32;
  return c + 273.15;
}

const PRESSURE_TO_HPA: Record<PressureUnit, number> = {
  hpa: 1,
  pa: 0.01,
  kpa: 10,
  bar: 1000,
  psi: 68.94757293168,
  atm: 1013.25,
  mmhg: 1.33322368421,
};

export function pressureToHpa(v: number, unit: PressureUnit): number {
  return v * PRESSURE_TO_HPA[unit];
}

export function pressureFromHpa(hpa: number, unit: PressureUnit): number {
  return hpa / PRESSURE_TO_HPA[unit];
}

export function absHumidityFromGm3(gm3: number, unit: AbsHumUnit): number {
  switch (unit) {
    case 'gm3':
      return gm3;
    case 'mgm3':
      return gm3 * 1000;
    case 'kgm3':
      return gm3 / 1000;
    case 'gl':
      return gm3 / 1000;
    case 'grft3':
      return gm3 * 0.436995724; // 1 g/m³ = 0.4369957 grains/ft³
    case 'lbft3':
      return gm3 * 0.00006242796;
  }
}

export function volConcFromPpmv(ppmv: number, unit: VolConcUnit): number {
  if (unit === 'ppmv') return ppmv;
  if (unit === 'pctv') return ppmv / 1e4;
  return ppmv * 1000; // ppbv
}

export function weightConcFromPpmw(ppmw: number, unit: WeightConcUnit): number {
  switch (unit) {
    case 'ppmw':
      return ppmw;
    case 'gkg':
      return ppmw / 1000; // 1 g/kg = 1000 ppmw
    case 'kgkg':
      return ppmw / 1e6;
    case 'grlb':
      return (ppmw / 1000) * 7.0; // 1 g/kg = 7 grains/lb
    case 'pctw':
      return ppmw / 1e4;
  }
}

// ============================================================
// CORE PSYCHROMETRIC CALCULATION
// ============================================================

// Magnus-Tetens (Alduchov & Eskridge 1996) constants over liquid water
const MAGNUS_A = 6.1094; // hPa
const MAGNUS_B = 17.625;
const MAGNUS_C = 243.04; // °C

// Over ice (Frost Point when Td < 0 °C)
const ICE_B = 22.46;
const ICE_C = 272.62;

// Molecular weight ratio water / dry air = 18.01528 / 28.9647
const MW_RATIO = 0.62198;

export interface DewpointResult {
  valid: boolean;
  tempC: number;
  rhPercent: number;
  pressureHpa: number;
  /** Dew point in °C */
  dewPointC: number;
  /** Frost point in °C (meaningful when dewPointC < 0) */
  frostPointC: number;
  /** Saturation vapour pressure e_s in hPa */
  satVapourPressureHpa: number;
  /** Actual vapour pressure e_a in hPa */
  actualVapourPressureHpa: number;
  /** Vapour pressure deficit (e_s - e_a) in hPa */
  vpdHpa: number;
  /** Absolute humidity in g/m³ */
  absoluteHumidityGm3: number;
  /** Moisture volume concentration in ppm_v */
  moistureVolPpmv: number;
  /** Moisture weight concentration in ppm_w (mg water / kg dry air) */
  moistureWeightPpmw: number;
  /** Comfort classification */
  comfort: ComfortZoneMeta;
}

export function calculateDewpoint(
  tempC: number,
  rhPercent: number,
  pressureHpa = 1013.25
): DewpointResult | null {
  if (
    !Number.isFinite(tempC) ||
    !Number.isFinite(rhPercent) ||
    !Number.isFinite(pressureHpa) ||
    rhPercent <= 0 ||
    rhPercent > 100 ||
    tempC < -80 ||
    tempC > 150 ||
    pressureHpa <= 0
  ) {
    return null;
  }

  // 1. Saturation Vapour Pressure e_s [hPa]
  const satVapourPressureHpa = MAGNUS_A * Math.exp((MAGNUS_B * tempC) / (MAGNUS_C + tempC));

  // 2. Actual Vapour Pressure e_a [hPa]
  const actualVapourPressureHpa = (rhPercent / 100) * satVapourPressureHpa;
  const vpdHpa = Math.max(0, satVapourPressureHpa - actualVapourPressureHpa);

  // 3. Dew Point Temperature Td [°C]
  const gamma = Math.log(rhPercent / 100) + (MAGNUS_B * tempC) / (MAGNUS_C + tempC);
  const dewPointC = (MAGNUS_C * gamma) / (MAGNUS_B - gamma);

  // Frost Point Tf [°C]
  const gammaIce = Math.log(actualVapourPressureHpa / 6.112);
  const frostPointC = (ICE_C * gammaIce) / (ICE_B - gammaIce);

  // 4. Absolute Humidity [g/m³]: AH = (e_a [Pa] * 2.16679) / T[K]
  const tempK = tempC + 273.15;
  const eaPa = actualVapourPressureHpa * 100;
  const absoluteHumidityGm3 = (2.16679 * eaPa) / tempK;

  // 5. Moisture Volume Concentration [ppm_v]
  const moistureVolPpmv = (actualVapourPressureHpa / pressureHpa) * 1e6;

  // 6. Moisture Weight Concentration [ppm_w] (mg/kg dry air)
  const dryAirPressureHpa = Math.max(1e-6, pressureHpa - actualVapourPressureHpa);
  const moistureWeightPpmw = MW_RATIO * (actualVapourPressureHpa / dryAirPressureHpa) * 1e6;

  return {
    valid: true,
    tempC,
    rhPercent,
    pressureHpa,
    dewPointC,
    frostPointC,
    satVapourPressureHpa,
    actualVapourPressureHpa,
    vpdHpa,
    absoluteHumidityGm3,
    moistureVolPpmv,
    moistureWeightPpmw,
    comfort: classifyDewpointComfort(dewPointC),
  };
}

export function formatDewNum(val: number, maxDecimals = 2): string {
  if (!Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  if (abs === 0) return '0';
  if (abs >= 1e7 || (abs > 0 && abs < 1e-4)) {
    return val.toExponential(4).replace(/\.?0+e/, 'e');
  }
  const decimals = abs >= 1000 ? Math.min(maxDecimals, 1) : abs < 1 ? Math.max(maxDecimals, 4) : maxDecimals;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(val);
}

// Reference Chart axes (Temperature °C rows × RH % columns)
export const CHART_TEMPS_C = [10, 15, 20, 22, 24, 26, 28, 30, 32, 35, 40, 45] as const;
export const CHART_RHS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;
