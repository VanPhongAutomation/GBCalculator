// Linear Analog / PLC Scaling Engine: Raw Unit <-> Engineering (Real) Unit

export interface ScaleConfig {
  minRaw: number;
  maxRaw: number;
  minReal: number;
  maxReal: number;
  rawUnit: string;
  realUnit: string;
  clamp: boolean;
}

export interface ScalePreset {
  id: string;
  labelVi: string;
  labelEn: string;
  minRaw: number;
  maxRaw: number;
  rawUnit: string;
  minReal: number;
  maxReal: number;
  realUnit: string;
  sampleRaw: number;
}

export interface ScaleMetrics {
  valid: boolean;
  errorType?: 'raw-span-zero' | 'real-span-zero' | 'invalid-range';
  rawSpan: number;
  realSpan: number;
  /** Real = slope * Raw + offset */
  slope: number;
  offset: number;
  /** Change in Real per 1 Raw count */
  realPerRaw: number;
  /** Change in Raw per 1 Real unit */
  rawPerReal: number;
}

export interface ScaleCheckpoint {
  percent: number;
  raw: number;
  rawRounded: number;
  real: number;
}

export const SCALE_PRESETS: ScalePreset[] = [
  {
    id: 'siemens-unipolar',
    labelVi: 'Siemens S7 (0–27648)',
    labelEn: 'Siemens S7 (0–27648)',
    minRaw: 0,
    maxRaw: 27648,
    rawUnit: 'cnt',
    minReal: 0,
    maxReal: 100,
    realUnit: '%',
    sampleRaw: 13824,
  },
  {
    id: 'siemens-bipolar',
    labelVi: 'Siemens ±27648',
    labelEn: 'Siemens ±27648',
    minRaw: -27648,
    maxRaw: 27648,
    rawUnit: 'cnt',
    minReal: -10,
    maxReal: 10,
    realUnit: 'V',
    sampleRaw: 13824,
  },
  {
    id: '4-20ma-bar',
    labelVi: '4–20 mA → 0–10 bar',
    labelEn: '4–20 mA → 0–10 bar',
    minRaw: 4,
    maxRaw: 20,
    rawUnit: 'mA',
    minReal: 0,
    maxReal: 10,
    realUnit: 'bar',
    sampleRaw: 12,
  },
  {
    id: '0-10v-temp',
    labelVi: '0–10 V → 0–100 °C',
    labelEn: '0–10 V → 0–100 °C',
    minRaw: 0,
    maxRaw: 10,
    rawUnit: 'V',
    minReal: 0,
    maxReal: 100,
    realUnit: '°C',
    sampleRaw: 5,
  },
  {
    id: '1-5v-pct',
    labelVi: '1–5 V → 0–100 %',
    labelEn: '1–5 V → 0–100 %',
    minRaw: 1,
    maxRaw: 5,
    rawUnit: 'V',
    minReal: 0,
    maxReal: 100,
    realUnit: '%',
    sampleRaw: 3,
  },
  {
    id: 'mitsu-4000',
    labelVi: 'Mitsubishi (0–4000)',
    labelEn: 'Mitsubishi (0–4000)',
    minRaw: 0,
    maxRaw: 4000,
    rawUnit: 'cnt',
    minReal: 0,
    maxReal: 100,
    realUnit: '%',
    sampleRaw: 2000,
  },
  {
    id: 'adc-12bit',
    labelVi: '12-bit (0–4095)',
    labelEn: '12-bit (0–4095)',
    minRaw: 0,
    maxRaw: 4095,
    rawUnit: 'ADC',
    minReal: 0,
    maxReal: 10,
    realUnit: 'V',
    sampleRaw: 2048,
  },
  {
    id: 'adc-15bit',
    labelVi: '15-bit (0–32767)',
    labelEn: '15-bit (0–32767)',
    minRaw: 0,
    maxRaw: 32767,
    rawUnit: 'cnt',
    minReal: 0,
    maxReal: 100,
    realUnit: '%',
    sampleRaw: 16384,
  },
  {
    id: 'adc-16bit',
    labelVi: '16-bit (0–65535)',
    labelEn: '16-bit (0–65535)',
    minRaw: 0,
    maxRaw: 65535,
    rawUnit: 'cnt',
    minReal: 0,
    maxReal: 100,
    realUnit: '%',
    sampleRaw: 32768,
  },
];

export const CALIBRATION_PERCENTS = [0, 10, 20, 25, 50, 75, 80, 90, 100] as const;

export function computeScaleMetrics(
  minRaw: number,
  maxRaw: number,
  minReal: number,
  maxReal: number
): ScaleMetrics {
  if (
    !Number.isFinite(minRaw) ||
    !Number.isFinite(maxRaw) ||
    !Number.isFinite(minReal) ||
    !Number.isFinite(maxReal)
  ) {
    return {
      valid: false,
      errorType: 'invalid-range',
      rawSpan: NaN,
      realSpan: NaN,
      slope: NaN,
      offset: NaN,
      realPerRaw: NaN,
      rawPerReal: NaN,
    };
  }

  const rawSpan = maxRaw - minRaw;
  const realSpan = maxReal - minReal;

  if (rawSpan === 0) {
    return {
      valid: false,
      errorType: 'raw-span-zero',
      rawSpan: 0,
      realSpan,
      slope: NaN,
      offset: NaN,
      realPerRaw: NaN,
      rawPerReal: NaN,
    };
  }

  if (realSpan === 0) {
    return {
      valid: false,
      errorType: 'real-span-zero',
      rawSpan,
      realSpan: 0,
      slope: 0,
      offset: minReal,
      realPerRaw: 0,
      rawPerReal: NaN,
    };
  }

  const slope = realSpan / rawSpan;
  const offset = minReal - slope * minRaw;

  return {
    valid: true,
    rawSpan,
    realSpan,
    slope,
    offset,
    realPerRaw: slope,
    rawPerReal: rawSpan / realSpan,
  };
}

export function clampNormalized(t: number): number {
  return Math.max(0, Math.min(1, t));
}

export function rawToReal(
  raw: number,
  minRaw: number,
  maxRaw: number,
  minReal: number,
  maxReal: number,
  clamp = false
): { real: number; percent: number; clamped: boolean } {
  const rawSpan = maxRaw - minRaw;
  if (!Number.isFinite(raw) || rawSpan === 0) {
    return { real: NaN, percent: NaN, clamped: false };
  }
  const rawNorm = (raw - minRaw) / rawSpan;
  const effectiveNorm = clamp ? clampNormalized(rawNorm) : rawNorm;
  const real = minReal + effectiveNorm * (maxReal - minReal);
  return {
    real,
    percent: rawNorm * 100,
    clamped: clamp && effectiveNorm !== rawNorm,
  };
}

export function realToRaw(
  real: number,
  minRaw: number,
  maxRaw: number,
  minReal: number,
  maxReal: number,
  clamp = false
): { raw: number; percent: number; clamped: boolean } {
  const realSpan = maxReal - minReal;
  if (!Number.isFinite(real) || realSpan === 0) {
    return { raw: NaN, percent: NaN, clamped: false };
  }
  const realNorm = (real - minReal) / realSpan;
  const effectiveNorm = clamp ? clampNormalized(realNorm) : realNorm;
  const raw = minRaw + effectiveNorm * (maxRaw - minRaw);
  return {
    raw,
    percent: realNorm * 100,
    clamped: clamp && effectiveNorm !== realNorm,
  };
}

export function percentToBoth(
  percent: number,
  minRaw: number,
  maxRaw: number,
  minReal: number,
  maxReal: number,
  clamp = false
): { raw: number; real: number } {
  if (!Number.isFinite(percent)) {
    return { raw: NaN, real: NaN };
  }
  const norm = clamp ? clampNormalized(percent / 100) : percent / 100;
  return {
    raw: minRaw + norm * (maxRaw - minRaw),
    real: minReal + norm * (maxReal - minReal),
  };
}

export function buildCalibrationCheckpoints(
  minRaw: number,
  maxRaw: number,
  minReal: number,
  maxReal: number
): ScaleCheckpoint[] {
  return CALIBRATION_PERCENTS.map((percent) => {
    const t = percent / 100;
    const raw = minRaw + t * (maxRaw - minRaw);
    const real = minReal + t * (maxReal - minReal);
    return {
      percent,
      raw,
      rawRounded: Math.round(raw),
      real,
    };
  });
}

export function formatScaleInput(val: number): string {
  if (!Number.isFinite(val)) return '';
  if (Object.is(val, -0) || Math.abs(val) < 1e-12) return '0';
  return String(Number(val.toPrecision(10)));
}

export function formatScaleDisplay(val: number, maxDecimals = 4): string {
  if (!Number.isFinite(val)) return '—';
  if (Object.is(val, -0) || Math.abs(val) < 1e-12) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e9 || (abs > 0 && abs < 1e-5)) {
    return val.toExponential(4);
  }
  const rounded = Number(val.toFixed(maxDecimals));
  return rounded.toLocaleString('en-US', {
    maximumFractionDigits: maxDecimals,
  });
}
