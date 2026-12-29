// Static Units, Dynamic Units, and Live Internet Currency Converter Engine (VI / EN)

export type ConverterSection =
  | 'static'
  | 'dynamic'
  | 'currency'
  | 'dewpoint'
  | 'scale'
  | 'electrical';

export interface UnitDef {
  id: string;
  symbol: string;
  nameVi: string;
  nameEn: string;
  /** Convert value in this unit -> category base unit */
  toBase: (v: number) => number;
  /** Convert value in category base unit -> this unit */
  fromBase: (v: number) => number;
}

export interface UnitCategory {
  id: string;
  section: 'static' | 'dynamic';
  nameVi: string;
  nameEn: string;
  defaultFrom: string;
  defaultTo: string;
  defaultValue: string;
  presets: { label: string; value: string; unitId: string }[];
  units: UnitDef[];
}

function linear(factorToBase: number): Pick<UnitDef, 'toBase' | 'fromBase'> {
  return {
    toBase: (v) => v * factorToBase,
    fromBase: (v) => v / factorToBase,
  };
}

// ============================================================
// 1. STATIC MEASUREMENT CATEGORIES
// ============================================================

export const STATIC_CATEGORIES: UnitCategory[] = [
  {
    id: 'temperature',
    section: 'static',
    nameVi: 'Nhiệt độ',
    nameEn: 'Temperature',
    defaultFrom: 'c',
    defaultTo: 'f',
    defaultValue: '25',
    presets: [
      { label: '0 °C', value: '0', unitId: 'c' },
      { label: '25 °C', value: '25', unitId: 'c' },
      { label: '37 °C', value: '37', unitId: 'c' },
      { label: '100 °C', value: '100', unitId: 'c' },
      { label: '77 °F', value: '77', unitId: 'f' },
    ],
    // Base: Celsius
    units: [
      {
        id: 'c',
        symbol: '°C',
        nameVi: 'Độ C (Celsius)',
        nameEn: 'Celsius',
        toBase: (v) => v,
        fromBase: (v) => v,
      },
      {
        id: 'f',
        symbol: '°F',
        nameVi: 'Độ F (Fahrenheit)',
        nameEn: 'Fahrenheit',
        toBase: (v) => ((v - 32) * 5) / 9,
        fromBase: (v) => (v * 9) / 5 + 32,
      },
      {
        id: 'k',
        symbol: 'K',
        nameVi: 'Kelvin',
        nameEn: 'Kelvin',
        toBase: (v) => v - 273.15,
        fromBase: (v) => v + 273.15,
      },
      {
        id: 'r',
        symbol: '°R',
        nameVi: 'Rankine',
        nameEn: 'Rankine',
        toBase: (v) => ((v - 491.67) * 5) / 9,
        fromBase: (v) => ((v + 273.15) * 9) / 5,
      },
    ],
  },
  {
    id: 'pressure',
    section: 'static',
    nameVi: 'Áp suất',
    nameEn: 'Pressure',
    defaultFrom: 'bar',
    defaultTo: 'psi',
    defaultValue: '1',
    presets: [
      { label: '1 bar', value: '1', unitId: 'bar' },
      { label: '1 atm', value: '1', unitId: 'atm' },
      { label: '100 kPa', value: '100', unitId: 'kpa' },
      { label: '100 psi', value: '100', unitId: 'psi' },
      { label: '1 MPa', value: '1', unitId: 'mpa' },
    ],
    // Base: Pascal (Pa)
    units: [
      { id: 'pa', symbol: 'Pa', nameVi: 'Pascal', nameEn: 'Pascal', ...linear(1) },
      { id: 'kpa', symbol: 'kPa', nameVi: 'Kilopascal', nameEn: 'Kilopascal', ...linear(1e3) },
      { id: 'mpa', symbol: 'MPa', nameVi: 'Megapascal', nameEn: 'Megapascal', ...linear(1e6) },
      { id: 'bar', symbol: 'bar', nameVi: 'Bar', nameEn: 'Bar', ...linear(1e5) },
      { id: 'mbar', symbol: 'mbar', nameVi: 'Millibar', nameEn: 'Millibar', ...linear(100) },
      { id: 'psi', symbol: 'psi', nameVi: 'PSI (lbf/in²)', nameEn: 'PSI (lbf/in²)', ...linear(6894.757293168) },
      { id: 'atm', symbol: 'atm', nameVi: 'Atmosphere chuẩn', nameEn: 'Standard Atmosphere', ...linear(101325) },
      { id: 'kgfcm2', symbol: 'kgf/cm²', nameVi: 'kgf/cm² (at)', nameEn: 'kgf/cm² (Tech. Atm)', ...linear(98066.5) },
      { id: 'mmhg', symbol: 'mmHg', nameVi: 'mmHg (Torr)', nameEn: 'mmHg (Torr)', ...linear(133.322368421) },
      { id: 'mmh2o', symbol: 'mmH₂O', nameVi: 'mm cột nước', nameEn: 'mmH₂O', ...linear(9.80665) },
    ],
  },
  {
    id: 'length',
    section: 'static',
    nameVi: 'Chiều dài',
    nameEn: 'Length',
    defaultFrom: 'mm',
    defaultTo: 'in',
    defaultValue: '25.4',
    presets: [
      { label: '25.4 mm', value: '25.4', unitId: 'mm' },
      { label: '1 m', value: '1', unitId: 'm' },
      { label: '1 km', value: '1', unitId: 'km' },
      { label: '1 ft', value: '1', unitId: 'ft' },
      { label: '1 mile', value: '1', unitId: 'mi' },
    ],
    // Base: meter (m)
    units: [
      { id: 'um', symbol: 'µm', nameVi: 'Micromét', nameEn: 'Micrometer', ...linear(1e-6) },
      { id: 'mm', symbol: 'mm', nameVi: 'Milimét', nameEn: 'Millimeter', ...linear(1e-3) },
      { id: 'cm', symbol: 'cm', nameVi: 'Centimét', nameEn: 'Centimeter', ...linear(1e-2) },
      { id: 'm', symbol: 'm', nameVi: 'Mét', nameEn: 'Meter', ...linear(1) },
      { id: 'km', symbol: 'km', nameVi: 'Kilômét', nameEn: 'Kilometer', ...linear(1e3) },
      { id: 'mil', symbol: 'mil', nameVi: 'Mil (1/1000 inch)', nameEn: 'Mil / Thou', ...linear(0.0000254) },
      { id: 'in', symbol: 'in', nameVi: 'Inch', nameEn: 'Inch', ...linear(0.0254) },
      { id: 'ft', symbol: 'ft', nameVi: 'Foot (Feet)', nameEn: 'Foot', ...linear(0.3048) },
      { id: 'yd', symbol: 'yd', nameVi: 'Yard', nameEn: 'Yard', ...linear(0.9144) },
      { id: 'mi', symbol: 'mi', nameVi: 'Dặm (Mile)', nameEn: 'Mile', ...linear(1609.344) },
      { id: 'nmi', symbol: 'nmi', nameVi: 'Hải lý', nameEn: 'Nautical Mile', ...linear(1852) },
    ],
  },
  {
    id: 'volume',
    section: 'static',
    nameVi: 'Thể tích',
    nameEn: 'Volume',
    defaultFrom: 'l',
    defaultTo: 'usgal',
    defaultValue: '10',
    presets: [
      { label: '1 L', value: '1', unitId: 'l' },
      { label: '1 m³', value: '1', unitId: 'm3' },
      { label: '1 US gal', value: '1', unitId: 'usgal' },
      { label: '1 bbl', value: '1', unitId: 'bbl' },
    ],
    // Base: liter (L)
    units: [
      { id: 'ml', symbol: 'mL', nameVi: 'Mililít (cm³)', nameEn: 'Milliliter (cc)', ...linear(1e-3) },
      { id: 'l', symbol: 'L', nameVi: 'Lít (dm³)', nameEn: 'Liter', ...linear(1) },
      { id: 'm3', symbol: 'm³', nameVi: 'Mét khối', nameEn: 'Cubic Meter', ...linear(1000) },
      { id: 'usgal', symbol: 'gal (US)', nameVi: 'Gallon Mỹ', nameEn: 'US Gallon', ...linear(3.785411784) },
      { id: 'ukgal', symbol: 'gal (UK)', nameVi: 'Gallon Anh', nameEn: 'Imperial Gallon', ...linear(4.54609) },
      { id: 'floz', symbol: 'fl oz', nameVi: 'Fluid Ounce (US)', nameEn: 'US Fluid Ounce', ...linear(0.0295735295625) },
      { id: 'in3', symbol: 'in³', nameVi: 'Inch khối', nameEn: 'Cubic Inch', ...linear(0.016387064) },
      { id: 'ft3', symbol: 'ft³', nameVi: 'Foot khối', nameEn: 'Cubic Foot', ...linear(28.316846592) },
      { id: 'bbl', symbol: 'bbl', nameVi: 'Thùng dầu (Barrel)', nameEn: 'Oil Barrel', ...linear(158.987294928) },
    ],
  },
  {
    id: 'mass',
    section: 'static',
    nameVi: 'Khối lượng',
    nameEn: 'Mass / Weight',
    defaultFrom: 'kg',
    defaultTo: 'lb',
    defaultValue: '1',
    presets: [
      { label: '1 kg', value: '1', unitId: 'kg' },
      { label: '100 g', value: '100', unitId: 'g' },
      { label: '1 lb', value: '1', unitId: 'lb' },
      { label: '1 tấn', value: '1', unitId: 't' },
    ],
    // Base: kilogram (kg)
    units: [
      { id: 'mg', symbol: 'mg', nameVi: 'Miligam', nameEn: 'Milligram', ...linear(1e-6) },
      { id: 'g', symbol: 'g', nameVi: 'Gam', nameEn: 'Gram', ...linear(1e-3) },
      { id: 'kg', symbol: 'kg', nameVi: 'Kilôgam', nameEn: 'Kilogram', ...linear(1) },
      { id: 't', symbol: 't', nameVi: 'Tấn (Metric)', nameEn: 'Metric Ton', ...linear(1000) },
      { id: 'oz', symbol: 'oz', nameVi: 'Ounce', nameEn: 'Ounce', ...linear(0.028349523125) },
      { id: 'lb', symbol: 'lb', nameVi: 'Pound', nameEn: 'Pound', ...linear(0.45359237) },
      { id: 'uston', symbol: 'ton (US)', nameVi: 'Tấn Mỹ (Short ton)', nameEn: 'US Short Ton', ...linear(907.18474) },
    ],
  },
  {
    id: 'area',
    section: 'static',
    nameVi: 'Diện tích',
    nameEn: 'Area',
    defaultFrom: 'm2',
    defaultTo: 'ft2',
    defaultValue: '100',
    presets: [
      { label: '1 m²', value: '1', unitId: 'm2' },
      { label: '100 m²', value: '100', unitId: 'm2' },
      { label: '1 ha', value: '1', unitId: 'ha' },
      { label: '1 acre', value: '1', unitId: 'acre' },
    ],
    // Base: square meter (m²)
    units: [
      { id: 'mm2', symbol: 'mm²', nameVi: 'Milimét vuông', nameEn: 'Square Millimeter', ...linear(1e-6) },
      { id: 'cm2', symbol: 'cm²', nameVi: 'Centimét vuông', nameEn: 'Square Centimeter', ...linear(1e-4) },
      { id: 'm2', symbol: 'm²', nameVi: 'Mét vuông', nameEn: 'Square Meter', ...linear(1) },
      { id: 'ha', symbol: 'ha', nameVi: 'Hecta', nameEn: 'Hectare', ...linear(1e4) },
      { id: 'km2', symbol: 'km²', nameVi: 'Kilômét vuông', nameEn: 'Square Kilometer', ...linear(1e6) },
      { id: 'in2', symbol: 'in²', nameVi: 'Inch vuông', nameEn: 'Square Inch', ...linear(0.00064516) },
      { id: 'ft2', symbol: 'ft²', nameVi: 'Foot vuông', nameEn: 'Square Foot', ...linear(0.09290304) },
      { id: 'acre', symbol: 'acre', nameVi: 'Mẫu Anh (Acre)', nameEn: 'Acre', ...linear(4046.8564224) },
    ],
  },
];

// ============================================================
// 2. DYNAMIC MEASUREMENT CATEGORIES
// ============================================================

export const DYNAMIC_CATEGORIES: UnitCategory[] = [
  {
    id: 'speed',
    section: 'dynamic',
    nameVi: 'Tốc độ',
    nameEn: 'Speed',
    defaultFrom: 'kmh',
    defaultTo: 'ms',
    defaultValue: '60',
    presets: [
      { label: '1 m/s', value: '1', unitId: 'ms' },
      { label: '60 km/h', value: '60', unitId: 'kmh' },
      { label: '100 km/h', value: '100', unitId: 'kmh' },
      { label: '60 mph', value: '60', unitId: 'mph' },
      { label: '1 Mach', value: '1', unitId: 'mach' },
    ],
    // Base: m/s
    units: [
      { id: 'ms', symbol: 'm/s', nameVi: 'Mét / giây', nameEn: 'Meters / second', ...linear(1) },
      { id: 'kmh', symbol: 'km/h', nameVi: 'Kilômét / giờ', nameEn: 'Kilometers / hour', ...linear(1 / 3.6) },
      { id: 'mph', symbol: 'mph', nameVi: 'Dặm / giờ', nameEn: 'Miles / hour', ...linear(0.44704) },
      { id: 'fts', symbol: 'ft/s', nameVi: 'Foot / giây', nameEn: 'Feet / second', ...linear(0.3048) },
      { id: 'mmin', symbol: 'm/min', nameVi: 'Mét / phút', nameEn: 'Meters / minute', ...linear(1 / 60) },
      { id: 'knot', symbol: 'kt', nameVi: 'Hải lý / giờ (Knot)', nameEn: 'Knot', ...linear(1852 / 3600) },
      { id: 'mach', symbol: 'Mach', nameVi: 'Mach (chuẩn 20°C)', nameEn: 'Mach (std 20°C)', ...linear(343) },
    ],
  },
  {
    id: 'vol_flow',
    section: 'dynamic',
    nameVi: 'Lưu lượng thể tích',
    nameEn: 'Volumetric Flow',
    defaultFrom: 'lpm',
    defaultTo: 'm3h',
    defaultValue: '100',
    presets: [
      { label: '10 L/min', value: '10', unitId: 'lpm' },
      { label: '100 L/min', value: '100', unitId: 'lpm' },
      { label: '1 m³/h', value: '1', unitId: 'm3h' },
      { label: '10 GPM', value: '10', unitId: 'gpm' },
      { label: '100 CFM', value: '100', unitId: 'cfm' },
    ],
    // Base: L/min (LPM)
    units: [
      { id: 'mlmin', symbol: 'mL/min', nameVi: 'Mililít / phút', nameEn: 'Milliliters / min', ...linear(1e-3) },
      { id: 'lpm', symbol: 'L/min', nameVi: 'Lít / phút (LPM)', nameEn: 'Liters / min (LPM)', ...linear(1) },
      { id: 'lps', symbol: 'L/s', nameVi: 'Lít / giây', nameEn: 'Liters / second', ...linear(60) },
      { id: 'lph', symbol: 'L/h', nameVi: 'Lít / giờ', nameEn: 'Liters / hour', ...linear(1 / 60) },
      { id: 'm3h', symbol: 'm³/h', nameVi: 'Mét khối / giờ', nameEn: 'Cubic meters / hour', ...linear(1000 / 60) },
      { id: 'm3min', symbol: 'm³/min', nameVi: 'Mét khối / phút', nameEn: 'Cubic meters / min', ...linear(1000) },
      { id: 'm3s', symbol: 'm³/s', nameVi: 'Mét khối / giây', nameEn: 'Cubic meters / sec', ...linear(60000) },
      { id: 'gpm', symbol: 'GPM (US)', nameVi: 'Gallon Mỹ / phút', nameEn: 'US Gallons / min', ...linear(3.785411784) },
      { id: 'cfm', symbol: 'CFM', nameVi: 'Foot khối / phút', nameEn: 'Cubic feet / min', ...linear(28.316846592) },
    ],
  },
  {
    id: 'mass_flow',
    section: 'dynamic',
    nameVi: 'Lưu lượng khối lượng',
    nameEn: 'Mass Flow',
    defaultFrom: 'kgh',
    defaultTo: 'kgs',
    defaultValue: '3600',
    presets: [
      { label: '1 kg/s', value: '1', unitId: 'kgs' },
      { label: '100 kg/h', value: '100', unitId: 'kgh' },
      { label: '1 t/h', value: '1', unitId: 'th' },
      { label: '100 lb/h', value: '100', unitId: 'lbh' },
    ],
    // Base: kg/s
    units: [
      { id: 'gs', symbol: 'g/s', nameVi: 'Gam / giây', nameEn: 'Grams / second', ...linear(1e-3) },
      { id: 'kgs', symbol: 'kg/s', nameVi: 'Kilôgam / giây', nameEn: 'Kilograms / second', ...linear(1) },
      { id: 'kgmin', symbol: 'kg/min', nameVi: 'Kilôgam / phút', nameEn: 'Kilograms / minute', ...linear(1 / 60) },
      { id: 'kgh', symbol: 'kg/h', nameVi: 'Kilôgam / giờ', nameEn: 'Kilograms / hour', ...linear(1 / 3600) },
      { id: 'th', symbol: 't/h', nameVi: 'Tấn / giờ', nameEn: 'Metric tons / hour', ...linear(1000 / 3600) },
      { id: 'lbmin', symbol: 'lb/min', nameVi: 'Pound / phút', nameEn: 'Pounds / minute', ...linear(0.45359237 / 60) },
      { id: 'lbh', symbol: 'lb/h', nameVi: 'Pound / giờ', nameEn: 'Pounds / hour', ...linear(0.45359237 / 3600) },
    ],
  },
  {
    id: 'rotation',
    section: 'dynamic',
    nameVi: 'Tốc độ quay / Tần số',
    nameEn: 'Rotation / Frequency',
    defaultFrom: 'rpm',
    defaultTo: 'hz',
    defaultValue: '1500',
    presets: [
      { label: '50 Hz', value: '50', unitId: 'hz' },
      { label: '60 Hz', value: '60', unitId: 'hz' },
      { label: '1500 RPM', value: '1500', unitId: 'rpm' },
      { label: '3000 RPM', value: '3000', unitId: 'rpm' },
    ],
    // Base: Hz (rev/s)
    units: [
      { id: 'hz', symbol: 'Hz', nameVi: 'Hertz (vòng/giây)', nameEn: 'Hertz (rev/s)', ...linear(1) },
      { id: 'khz', symbol: 'kHz', nameVi: 'Kilohertz', nameEn: 'Kilohertz', ...linear(1000) },
      { id: 'rpm', symbol: 'RPM', nameVi: 'Vòng / phút (RPM)', nameEn: 'Revolutions / min', ...linear(1 / 60) },
      { id: 'rads', symbol: 'rad/s', nameVi: 'Radian / giây', nameEn: 'Radians / second', ...linear(1 / (2 * Math.PI)) },
      { id: 'degs', symbol: 'deg/s', nameVi: 'Độ / giây', nameEn: 'Degrees / second', ...linear(1 / 360) },
    ],
  },
  {
    id: 'power',
    section: 'dynamic',
    nameVi: 'Công suất',
    nameEn: 'Power',
    defaultFrom: 'kw',
    defaultTo: 'hp',
    defaultValue: '7.5',
    presets: [
      { label: '1 kW', value: '1', unitId: 'kw' },
      { label: '7.5 kW', value: '7.5', unitId: 'kw' },
      { label: '1 HP', value: '1', unitId: 'hp' },
      { label: '9000 BTU/h', value: '9000', unitId: 'btuh' },
    ],
    // Base: Watt (W)
    units: [
      { id: 'w', symbol: 'W', nameVi: 'Watt', nameEn: 'Watt', ...linear(1) },
      { id: 'kw', symbol: 'kW', nameVi: 'Kilowatt', nameEn: 'Kilowatt', ...linear(1e3) },
      { id: 'mw', symbol: 'MW', nameVi: 'Megawatt', nameEn: 'Megawatt', ...linear(1e6) },
      { id: 'hp', symbol: 'HP', nameVi: 'Mã lực cơ học (HP)', nameEn: 'Mechanical Horsepower', ...linear(745.699871582) },
      { id: 'ps', symbol: 'PS', nameVi: 'Mã lực hệ mét (PS/CV)', nameEn: 'Metric Horsepower (PS)', ...linear(735.49875) },
      { id: 'btuh', symbol: 'BTU/h', nameVi: 'BTU / giờ', nameEn: 'BTU / hour', ...linear(0.29307107) },
      { id: 'kcalh', symbol: 'kcal/h', nameVi: 'Kilocalo / giờ', nameEn: 'kcal / hour', ...linear(1.163) },
    ],
  },
  {
    id: 'acceleration',
    section: 'dynamic',
    nameVi: 'Gia tốc',
    nameEn: 'Acceleration',
    defaultFrom: 'ms2',
    defaultTo: 'g',
    defaultValue: '9.80665',
    presets: [
      { label: '1 g', value: '1', unitId: 'g' },
      { label: '9.81 m/s²', value: '9.81', unitId: 'ms2' },
      { label: '100 Gal', value: '100', unitId: 'gal' },
    ],
    // Base: m/s²
    units: [
      { id: 'ms2', symbol: 'm/s²', nameVi: 'Mét / giây²', nameEn: 'Meters / s²', ...linear(1) },
      { id: 'g', symbol: 'g', nameVi: 'Gia tốc trọng trường (g)', nameEn: 'Standard Gravity (g)', ...linear(9.80665) },
      { id: 'fts2', symbol: 'ft/s²', nameVi: 'Foot / giây²', nameEn: 'Feet / s²', ...linear(0.3048) },
      { id: 'gal', symbol: 'Gal', nameVi: 'Gal (cm/s²)', nameEn: 'Gal (cm/s²)', ...linear(0.01) },
    ],
  },
];

export function convertUnitValue(
  category: UnitCategory,
  value: number,
  fromId: string,
  toId: string
): number {
  const fromUnit = category.units.find((u) => u.id === fromId);
  const toUnit = category.units.find((u) => u.id === toId);
  if (!fromUnit || !toUnit || !Number.isFinite(value)) return NaN;
  if (fromId === toId) return value;
  const base = fromUnit.toBase(value);
  return toUnit.fromBase(base);
}

export function formatConvertedNumber(val: number): string {
  if (!Number.isFinite(val)) return '—';
  if (val === 0) return '0';
  const abs = Math.abs(val);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-6)) {
    return val.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const rounded = Number(val.toPrecision(10));
  const str = String(rounded);
  if (str.includes('e') || str.includes('E')) return str;
  const isNeg = str.startsWith('-');
  const unsigned = isNeg ? str.slice(1) : str;
  const [intPart, fracPart] = unsigned.split('.');
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return fracPart !== undefined
    ? `${isNeg ? '-' : ''}${grouped}.${fracPart}`
    : `${isNeg ? '-' : ''}${grouped}`;
}

export function formatRawInputNumber(val: number): string {
  if (!Number.isFinite(val)) return '';
  if (val === 0) return '0';
  return String(Number(val.toPrecision(10)));
}

// ============================================================
// 3. CURRENCY CONVERTER + LIVE INTERNET RATE FETCHER
// ============================================================

export interface CurrencyMeta {
  code: string;
  symbol: string;
  flag: string;
  nameVi: string;
  nameEn: string;
  decimals: number;
}

export const CURRENCIES: CurrencyMeta[] = [
  { code: 'VND', symbol: '₫', flag: '🇻🇳', nameVi: 'Việt Nam Đồng', nameEn: 'Vietnamese Dong', decimals: 0 },
  { code: 'USD', symbol: '$', flag: '🇺🇸', nameVi: 'Đô la Mỹ', nameEn: 'US Dollar', decimals: 2 },
  { code: 'EUR', symbol: '€', flag: '🇪🇺', nameVi: 'Euro', nameEn: 'Euro', decimals: 2 },
  { code: 'JPY', symbol: '¥', flag: '🇯🇵', nameVi: 'Yên Nhật', nameEn: 'Japanese Yen', decimals: 0 },
  { code: 'GBP', symbol: '£', flag: '🇬🇧', nameVi: 'Bảng Anh', nameEn: 'British Pound', decimals: 2 },
  { code: 'KRW', symbol: '₩', flag: '🇰🇷', nameVi: 'Won Hàn Quốc', nameEn: 'South Korean Won', decimals: 0 },
  { code: 'CNY', symbol: '¥', flag: '🇨🇳', nameVi: 'Nhân dân tệ', nameEn: 'Chinese Yuan', decimals: 2 },
  { code: 'SGD', symbol: 'S$', flag: '🇸🇬', nameVi: 'Đô la Singapore', nameEn: 'Singapore Dollar', decimals: 2 },
  { code: 'AUD', symbol: 'A$', flag: '🇦🇺', nameVi: 'Đô la Úc', nameEn: 'Australian Dollar', decimals: 2 },
  { code: 'CAD', symbol: 'C$', flag: '🇨🇦', nameVi: 'Đô la Canada', nameEn: 'Canadian Dollar', decimals: 2 },
  { code: 'CHF', symbol: 'CHF', flag: '🇨🇭', nameVi: 'Franc Thụy Sĩ', nameEn: 'Swiss Franc', decimals: 2 },
  { code: 'THB', symbol: '฿', flag: '🇹🇭', nameVi: 'Baht Thái Lan', nameEn: 'Thai Baht', decimals: 2 },
  { code: 'TWD', symbol: 'NT$', flag: '🇹🇼', nameVi: 'Đài tệ mới', nameEn: 'New Taiwan Dollar', decimals: 2 },
  { code: 'HKD', symbol: 'HK$', flag: '🇭🇰', nameVi: 'Đô la Hồng Kông', nameEn: 'Hong Kong Dollar', decimals: 2 },
  { code: 'MYR', symbol: 'RM', flag: '🇲🇾', nameVi: 'Ringgit Malaysia', nameEn: 'Malaysian Ringgit', decimals: 2 },
  { code: 'INR', symbol: '₹', flag: '🇮🇳', nameVi: 'Rupee Ấn Độ', nameEn: 'Indian Rupee', decimals: 2 },
];

// Fallback baseline rates relative to 1 USD (used before user clicks "Check live rates")
export const FALLBACK_USD_RATES: Record<string, number> = {
  USD: 1,
  VND: 25450,
  EUR: 0.92,
  JPY: 151.5,
  GBP: 0.785,
  KRW: 1385,
  CNY: 7.24,
  SGD: 1.34,
  AUD: 1.53,
  CAD: 1.39,
  CHF: 0.88,
  THB: 34.4,
  TWD: 32.3,
  HKD: 7.78,
  MYR: 4.42,
  INR: 84.3,
};

export interface CachedExchangeRates {
  rates: Record<string, number>;
  updatedAt: string | null;
  source: string;
  isLive: boolean;
}

const RATES_CACHE_KEY = 'gbcalc-fx-rates-v1';

export function loadCachedRates(): CachedExchangeRates {
  try {
    const raw = localStorage.getItem(RATES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CachedExchangeRates;
      if (parsed && parsed.rates && typeof parsed.rates.VND === 'number') {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    rates: FALLBACK_USD_RATES,
    updatedAt: null,
    source: 'Offline baseline',
    isLive: false,
  };
}

export function saveCachedRates(data: CachedExchangeRates): void {
  try {
    localStorage.setItem(RATES_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

/** Fetch live exchange rates from public CORS-enabled endpoints (base USD) */
export async function fetchLiveExchangeRates(): Promise<CachedExchangeRates> {
  const endpoints = [
    {
      url: 'https://open.er-api.com/v6/latest/USD',
      source: 'open.er-api.com',
      parse: (json: Record<string, unknown>) => ({
        rates: json.rates as Record<string, number> | undefined,
        time:
          typeof json.time_last_update_utc === 'string'
            ? new Date(json.time_last_update_utc).toISOString()
            : new Date().toISOString(),
      }),
    },
    {
      url: 'https://api.exchangerate-api.com/v4/latest/USD',
      source: 'exchangerate-api.com',
      parse: (json: Record<string, unknown>) => ({
        rates: json.rates as Record<string, number> | undefined,
        time: new Date().toISOString(),
      }),
    },
  ];

  let lastErr: unknown = null;
  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 9000);
      const resp = await fetch(ep.url, { signal: controller.signal });
      clearTimeout(timer);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as Record<string, unknown>;
      const parsed = ep.parse(json);
      if (parsed.rates && typeof parsed.rates.VND === 'number') {
        const merged: Record<string, number> = { ...FALLBACK_USD_RATES };
        for (const c of CURRENCIES) {
          if (typeof parsed.rates[c.code] === 'number') {
            merged[c.code] = parsed.rates[c.code];
          }
        }
        const result: CachedExchangeRates = {
          rates: merged,
          updatedAt: parsed.time,
          source: ep.source,
          isLive: true,
        };
        saveCachedRates(result);
        return result;
      }
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Failed to fetch exchange rates');
}

export function convertCurrency(
  amount: number,
  fromCode: string,
  toCode: string,
  rates: Record<string, number>
): number {
  const rFrom = rates[fromCode];
  const rTo = rates[toCode];
  if (!Number.isFinite(amount) || !rFrom || !rTo) return NaN;
  if (fromCode === toCode) return amount;
  return (amount / rFrom) * rTo;
}

export function formatCurrencyAmount(val: number, code: string): string {
  if (!Number.isFinite(val)) return '—';
  const meta = CURRENCIES.find((c) => c.code === code);
  const abs = Math.abs(val);
  let maxFrac = meta ? meta.decimals : 2;
  if (abs > 0 && abs < 0.01) maxFrac = 6;
  else if (abs > 0 && abs < 1) maxFrac = Math.max(maxFrac, 4);
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  }).format(val);
}
