import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Thermometer,
  Gauge,
  Banknote,
  Droplets,
  SlidersHorizontal,
  Zap,
  RefreshCw,
  Copy,
  Check,
  Globe,
  WifiOff,
} from 'lucide-react';
import { DewpointPanel } from './DewpointPanel';
import { ScalePanel } from './ScalePanel';
import { ElectricalPanel } from './ElectricalPanel';
import {
  CURRENCIES,
  DYNAMIC_CATEGORIES,
  STATIC_CATEGORIES,
  convertCurrency,
  convertUnitValue,
  fetchLiveExchangeRates,
  formatConvertedNumber,
  formatCurrencyAmount,
  formatRawInputNumber,
  loadCachedRates,
  type CachedExchangeRates,
  type ConverterSection,
  type UnitCategory,
} from '../utils/unitConverter';
import { useI18n } from '../i18n/I18nContext';
import './ConverterTab.css';

export const ConverterTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [section, setSection] = useState<ConverterSection>('static');

  // Selected category per physical section
  const [staticCatId, setStaticCatId] = useState<string>('temperature');
  const [dynamicCatId, setDynamicCatId] = useState<string>('speed');

  // Unit converter state (bidirectional)
  const [fromUnitId, setFromUnitId] = useState<string>('c');
  const [toUnitId, setToUnitId] = useState<string>('f');
  const [fromInput, setFromInput] = useState<string>('25');
  const [toInput, setToInput] = useState<string>('77');
  const [activeSide, setActiveSide] = useState<'from' | 'to'>('from');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Currency converter state (default VND -> USD)
  const [fxData, setFxData] = useState<CachedExchangeRates>(() => loadCachedRates());
  const [fxLoading, setFxLoading] = useState<boolean>(false);
  const [fxError, setFxError] = useState<string | null>(null);
  const [fromCur, setFromCur] = useState<string>('VND');
  const [toCur, setToCur] = useState<string>('USD');
  const [fromCurInput, setFromCurInput] = useState<string>('1000000');
  const [toCurInput, setToCurInput] = useState<string>(() => {
    const initial = loadCachedRates();
    const res = convertCurrency(1000000, 'VND', 'USD', initial.rates);
    return Number.isFinite(res) ? String(Number(res.toFixed(4))) : '';
  });

  const activeCategories = section === 'static' ? STATIC_CATEGORIES : DYNAMIC_CATEGORIES;
  const activeCategory: UnitCategory = useMemo(() => {
    const id = section === 'static' ? staticCatId : dynamicCatId;
    return activeCategories.find((c) => c.id === id) ?? activeCategories[0];
  }, [section, staticCatId, dynamicCatId, activeCategories]);

  const applyCategoryDefaults = (cat: UnitCategory) => {
    setFromUnitId(cat.defaultFrom);
    setToUnitId(cat.defaultTo);
    setFromInput(cat.defaultValue);
    setActiveSide('from');
    const num = Number(cat.defaultValue);
    const converted = convertUnitValue(cat, num, cat.defaultFrom, cat.defaultTo);
    setToInput(formatRawInputNumber(converted));
  };

  const handleSectionChange = (next: ConverterSection) => {
    setSection(next);
    if (next === 'static') {
      const cat = STATIC_CATEGORIES.find((c) => c.id === staticCatId) ?? STATIC_CATEGORIES[0];
      applyCategoryDefaults(cat);
    } else if (next === 'dynamic') {
      const cat = DYNAMIC_CATEGORIES.find((c) => c.id === dynamicCatId) ?? DYNAMIC_CATEGORIES[0];
      applyCategoryDefaults(cat);
    }
  };

  const handleSelectCategory = (cat: UnitCategory) => {
    if (section === 'static') setStaticCatId(cat.id);
    else setDynamicCatId(cat.id);
    applyCategoryDefaults(cat);
  };

  // Physical unit bidirectional handlers
  const parseNumeric = (text: string): number => {
    const clean = text.replace(/,/g, '').trim();
    if (!clean || clean === '-' || clean === '.') return NaN;
    return Number(clean);
  };

  const handleFromUnitInput = (val: string) => {
    setFromInput(val);
    setActiveSide('from');
    const num = parseNumeric(val);
    if (Number.isNaN(num)) {
      setToInput('');
      return;
    }
    const res = convertUnitValue(activeCategory, num, fromUnitId, toUnitId);
    setToInput(formatRawInputNumber(res));
  };

  const handleToUnitInput = (val: string) => {
    setToInput(val);
    setActiveSide('to');
    const num = parseNumeric(val);
    if (Number.isNaN(num)) {
      setFromInput('');
      return;
    }
    const res = convertUnitValue(activeCategory, num, toUnitId, fromUnitId);
    setFromInput(formatRawInputNumber(res));
  };

  const handleFromUnitSelect = (nextFrom: string) => {
    setFromUnitId(nextFrom);
    const num = parseNumeric(fromInput);
    if (!Number.isNaN(num)) {
      const res = convertUnitValue(activeCategory, num, nextFrom, toUnitId);
      setToInput(formatRawInputNumber(res));
    }
  };

  const handleToUnitSelect = (nextTo: string) => {
    setToUnitId(nextTo);
    const num = parseNumeric(fromInput);
    if (!Number.isNaN(num)) {
      const res = convertUnitValue(activeCategory, num, fromUnitId, nextTo);
      setToInput(formatRawInputNumber(res));
    }
  };

  const handleSwapPhysicalUnits = () => {
    const prevFrom = fromUnitId;
    const prevTo = toUnitId;
    setFromUnitId(prevTo);
    setToUnitId(prevFrom);
    const num = parseNumeric(fromInput);
    if (!Number.isNaN(num)) {
      const res = convertUnitValue(activeCategory, num, prevTo, prevFrom);
      setToInput(formatRawInputNumber(res));
    }
  };

  const handleApplyUnitPreset = (value: string, unitId: string) => {
    setFromUnitId(unitId);
    setFromInput(value);
    setActiveSide('from');
    const targetId =
      unitId === toUnitId
        ? activeCategory.units.find((u) => u.id !== unitId)?.id ?? toUnitId
        : toUnitId;
    setToUnitId(targetId);
    const res = convertUnitValue(activeCategory, Number(value), unitId, targetId);
    setToInput(formatRawInputNumber(res));
  };

  // Currency bidirectional handlers
  const syncCurrencyFrom = (valText: string, fCode: string, tCode: string, rates = fxData.rates) => {
    setFromCurInput(valText);
    const num = parseNumeric(valText);
    if (Number.isNaN(num)) {
      setToCurInput('');
      return;
    }
    const res = convertCurrency(num, fCode, tCode, rates);
    const meta = CURRENCIES.find((c) => c.code === tCode);
    const precision = Math.abs(res) < 1 && res !== 0 ? 6 : Math.max(meta?.decimals ?? 2, 2);
    setToCurInput(Number.isFinite(res) ? String(Number(res.toFixed(precision))) : '');
  };

  const syncCurrencyTo = (valText: string, fCode: string, tCode: string, rates = fxData.rates) => {
    setToCurInput(valText);
    const num = parseNumeric(valText);
    if (Number.isNaN(num)) {
      setFromCurInput('');
      return;
    }
    const res = convertCurrency(num, tCode, fCode, rates);
    const meta = CURRENCIES.find((c) => c.code === fCode);
    const precision = Math.abs(res) < 1 && res !== 0 ? 6 : Math.max(meta?.decimals ?? 2, 2);
    setFromCurInput(Number.isFinite(res) ? String(Number(res.toFixed(precision))) : '');
  };

  const handleSwapCurrency = () => {
    const nextFrom = toCur;
    const nextTo = fromCur;
    setFromCur(nextFrom);
    setToCur(nextTo);
    syncCurrencyFrom(fromCurInput, nextFrom, nextTo);
  };

  const handleQuickCurrencyPair = (fCode: string, tCode: string, defaultAmt: string) => {
    setFromCur(fCode);
    setToCur(tCode);
    syncCurrencyFrom(defaultAmt, fCode, tCode);
  };

  const handleFetchLiveRates = async () => {
    setFxLoading(true);
    setFxError(null);
    try {
      const live = await fetchLiveExchangeRates();
      setFxData(live);
      syncCurrencyFrom(fromCurInput, fromCur, toCur, live.rates);
    } catch {
      setFxError(
        vi
          ? 'Không thể tải tỉ giá trực tuyến. Vui lòng kiểm tra kết nối Internet và thử lại.'
          : 'Unable to fetch live exchange rates. Please check your Internet connection and try again.'
      );
    } finally {
      setFxLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1300);
    } catch {
      // ignore
    }
  };

  // Current physical unit summary & all-unit table
  const fromUnitObj =
    activeCategory.units.find((u) => u.id === fromUnitId) ?? activeCategory.units[0];
  const toUnitObj =
    activeCategory.units.find((u) => u.id === toUnitId) ?? activeCategory.units[1] ?? activeCategory.units[0];

  const physicalBaseNum = useMemo(() => {
    const rawNum = activeSide === 'from' ? parseNumeric(fromInput) : parseNumeric(toInput);
    const srcId = activeSide === 'from' ? fromUnitId : toUnitId;
    if (Number.isNaN(rawNum)) return NaN;
    const srcUnit = activeCategory.units.find((u) => u.id === srcId);
    return srcUnit ? srcUnit.toBase(rawNum) : NaN;
  }, [activeCategory, activeSide, fromInput, toInput, fromUnitId, toUnitId]);

  const unitOneRatio = useMemo(() => {
    const val = convertUnitValue(activeCategory, 1, fromUnitId, toUnitId);
    return `1 ${fromUnitObj.symbol} = ${formatConvertedNumber(val)} ${toUnitObj.symbol}`;
  }, [activeCategory, fromUnitId, toUnitId, fromUnitObj.symbol, toUnitObj.symbol]);

  // Currency summary & all-currency table
  const fromCurMeta = CURRENCIES.find((c) => c.code === fromCur) ?? CURRENCIES[0];
  const toCurMeta = CURRENCIES.find((c) => c.code === toCur) ?? CURRENCIES[1];
  const parsedCurAmount = parseNumeric(fromCurInput);
  const directFxRate = convertCurrency(1, fromCur, toCur, fxData.rates);
  const inverseFxRate = convertCurrency(1, toCur, fromCur, fxData.rates);

  const formattedUpdatedAt = useMemo(() => {
    if (!fxData.updatedAt) return null;
    try {
      return new Date(fxData.updatedAt).toLocaleString(vi ? 'vi-VN' : 'en-US', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return fxData.updatedAt;
    }
  }, [fxData.updatedAt, vi]);

  return (
    <div className="converter-tab">
      {/* Top Section Switcher: Static / Dynamic / Currency */}
      <div className="card converter-top-bar">
        <div
          className="section-tabs"
          role="tablist"
          aria-label={vi ? 'Chọn nhóm quy đổi' : 'Select converter category group'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'static'}
            className={`section-tab-btn${section === 'static' ? ' active' : ''}`}
            onClick={() => handleSectionChange('static')}
          >
            <Thermometer size={16} />
            <span>{vi ? 'Đo lường tĩnh' : 'Static Units'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'dynamic'}
            className={`section-tab-btn${section === 'dynamic' ? ' active' : ''}`}
            onClick={() => handleSectionChange('dynamic')}
          >
            <Gauge size={16} />
            <span>{vi ? 'Đo lường động' : 'Dynamic Units'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'currency'}
            className={`section-tab-btn${section === 'currency' ? ' active' : ''}`}
            onClick={() => handleSectionChange('currency')}
          >
            <Banknote size={16} />
            <span>{vi ? 'Tiền tệ (VND ⇄ USD)' : 'Currency (VND ⇄ USD)'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'dewpoint'}
            className={`section-tab-btn${section === 'dewpoint' ? ' active' : ''}`}
            onClick={() => handleSectionChange('dewpoint')}
            data-testid="converter-dewpoint-tab"
          >
            <Droplets size={16} />
            <span>{vi ? 'Điểm sương (Dewpoint)' : 'Dewpoint Calculator'}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'scale'}
            className={`section-tab-btn${section === 'scale' ? ' active' : ''}`}
            onClick={() => handleSectionChange('scale')}
            data-testid="converter-scale-tab"
          >
            <SlidersHorizontal size={16} />
            <span>Scale (Raw ⇄ Real)</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={section === 'electrical'}
            className={`section-tab-btn${section === 'electrical' ? ' active' : ''}`}
            onClick={() => handleSectionChange('electrical')}
            data-testid="converter-electrical-tab"
          >
            <Zap size={16} />
            <span>{vi ? 'Tính toán Điện' : 'Electrical'}</span>
          </button>
        </div>

        <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
          {section === 'static'
            ? vi
              ? 'Nhiệt độ · Áp suất · Chiều dài · Thể tích · Khối lượng · Diện tích'
              : 'Temperature · Pressure · Length · Volume · Mass · Area'
            : section === 'dynamic'
              ? vi
                ? 'Tốc độ · Lưu lượng · Tốc độ quay · Công suất · Gia tốc'
                : 'Speed · Volumetric/Mass Flow · RPM/Hz · Power · Acceleration'
              : section === 'dewpoint'
                ? vi
                  ? 'Điểm sương · Áp suất hơi · Độ ẩm tuyệt đối · ppmv / ppmw · Bảng tra màu'
                  : 'Dewpoint · Vapour Pressure · Absolute Humidity · ppmv / ppmw · Comfort Chart'
                : section === 'scale'
                  ? vi
                    ? 'Min/Max Raw ⇄ Min/Max Real · Analog PLC · 4–20 mA · 0–10 V · Bảng kiểm chuẩn'
                    : 'Min/Max Raw ⇄ Min/Max Real · PLC Analog · 4–20 mA · 0–10 V · Calibration Table'
                  : section === 'electrical'
                    ? vi
                      ? 'Công suất S/P/Q · Dây/Pha (Y–Δ) · Tiết diện dây & Sụt áp · Chọn CB · Tụ bù & Ohm'
                      : 'S/P/Q Power · Star–Delta · Cable & Voltage Drop · CB Selection · PF Bank & Ohm'
                    : vi
                      ? 'Quy đổi 16 ngoại tệ phổ biến · Cập nhật tỉ giá trực tiếp từ Internet'
                      : '16 popular currencies · On-demand live Internet exchange rates'}
        </span>
      </div>

      {section === 'dewpoint' ? (
        <DewpointPanel />
      ) : section === 'scale' ? (
        <ScalePanel />
      ) : section === 'electrical' ? (
        <ElectricalPanel />
      ) : section !== 'currency' ? (
        <>
          {/* Category Selector Strip */}
          <div className="category-strip" role="tablist">
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeCategory.id === cat.id}
                className={`category-chip${activeCategory.id === cat.id ? ' active' : ''}`}
                onClick={() => handleSelectCategory(cat)}
              >
                {vi ? cat.nameVi : cat.nameEn}
              </button>
            ))}
          </div>

          {/* Bidirectional Physical Unit Converter Card */}
          <div className="card converter-hero-card">
            <div className="converter-hero-head">
              <div className="converter-title-block">
                <h2 className="converter-title">
                  {vi ? activeCategory.nameVi : activeCategory.nameEn}
                </h2>
                <span className="converter-formula-pill">{unitOneRatio}</span>
              </div>

              <div className="converter-presets-row">
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {vi ? 'Mẫu nhanh:' : 'Quick:'}
                </span>
                {activeCategory.presets.map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="preset-chip"
                    onClick={() => handleApplyUnitPreset(p.value, p.unitId)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="converter-pair-grid">
              {/* From Unit */}
              <div className="converter-pane">
                <div className="converter-pane-top">
                  <span className="converter-pane-label">{vi ? 'Từ đơn vị' : 'From'}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: '4px 7px' }}
                    onClick={() => handleCopy('from-u', fromInput)}
                    title={vi ? 'Sao chép giá trị' : 'Copy value'}
                  >
                    {copiedId === 'from-u' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>

                <select
                  className="converter-unit-select"
                  value={fromUnitId}
                  onChange={(e) => handleFromUnitSelect(e.target.value)}
                  aria-label={vi ? 'Chọn đơn vị nguồn' : 'Select source unit'}
                >
                  {activeCategory.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {vi ? u.nameVi : u.nameEn} ({u.symbol})
                    </option>
                  ))}
                </select>

                <div className="converter-input-wrap">
                  <input
                    type="text"
                    inputMode="decimal"
                    className="converter-num-input"
                    value={fromInput}
                    onChange={(e) => handleFromUnitInput(e.target.value)}
                    placeholder="0"
                    aria-label={vi ? 'Giá trị nguồn' : 'Source value'}
                  />
                  <span className="converter-symbol-tag">{fromUnitObj.symbol}</span>
                </div>
              </div>

              {/* Swap Button */}
              <button
                type="button"
                className="converter-swap-btn"
                onClick={handleSwapPhysicalUnits}
                title={vi ? 'Đảo chiều đơn vị' : 'Swap units'}
                aria-label={vi ? 'Đảo chiều đơn vị' : 'Swap units'}
              >
                <ArrowLeftRight size={19} />
              </button>

              {/* To Unit */}
              <div className="converter-pane">
                <div className="converter-pane-top">
                  <span className="converter-pane-label">{vi ? 'Sang đơn vị' : 'To'}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: '4px 7px' }}
                    onClick={() => handleCopy('to-u', toInput)}
                    title={vi ? 'Sao chép kết quả' : 'Copy result'}
                  >
                    {copiedId === 'to-u' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>

                <select
                  className="converter-unit-select"
                  value={toUnitId}
                  onChange={(e) => handleToUnitSelect(e.target.value)}
                  aria-label={vi ? 'Chọn đơn vị đích' : 'Select target unit'}
                >
                  {activeCategory.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {vi ? u.nameVi : u.nameEn} ({u.symbol})
                    </option>
                  ))}
                </select>

                <div className="converter-input-wrap">
                  <input
                    type="text"
                    inputMode="decimal"
                    className="converter-num-input"
                    value={toInput}
                    onChange={(e) => handleToUnitInput(e.target.value)}
                    placeholder="0"
                    aria-label={vi ? 'Giá trị đích' : 'Target value'}
                  />
                  <span className="converter-symbol-tag">{toUnitObj.symbol}</span>
                </div>
              </div>
            </div>
          </div>

          {/* All Units Simultaneous Readout */}
          <div className="card all-units-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>
                {vi
                  ? `Quy đổi đồng thời tất cả đơn vị ${activeCategory.nameVi}`
                  : `All ${activeCategory.nameEn} Equivalents`}
              </strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {vi ? 'Click vào bất kỳ thẻ nào để chọn làm đơn vị đích' : 'Click any card to select as target unit'}
              </span>
            </div>

            <div className="all-units-grid">
              {activeCategory.units.map((u) => {
                const converted = Number.isNaN(physicalBaseNum) ? NaN : u.fromBase(physicalBaseNum);
                const isSource = u.id === fromUnitId;
                const isTarget = u.id === toUnitId;
                return (
                  <button
                    key={u.id}
                    type="button"
                    className={`unit-result-tile${isSource ? ' is-source' : ''}${
                      isTarget ? ' is-target' : ''
                    }`}
                    onClick={() => handleToUnitSelect(u.id)}
                  >
                    <div className="unit-tile-head">
                      <span>{vi ? u.nameVi : u.nameEn}</span>
                      <span className="mono">{u.symbol}</span>
                    </div>
                    <div className="unit-tile-val">{formatConvertedNumber(converted)}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        /* ============================================================
           CURRENCY CONVERTER SECTION (DEFAULT VND <-> USD + LIVE CHECK)
           ============================================================ */
        <>
          <div className="card converter-hero-card">
            {/* Live Internet Rate Check Bar */}
            <div className="fx-status-bar">
              <div className="fx-status-left">
                <span className={`fx-badge ${fxData.isLive ? 'live' : 'offline'}`}>
                  {fxData.isLive ? <Globe size={13} /> : <WifiOff size={13} />}
                  <span>
                    {fxData.isLive
                      ? vi
                        ? `Tỉ giá Internet (${fxData.source})`
                        : `Live Internet (${fxData.source})`
                      : vi
                        ? 'Tỉ giá tham khảo (offline)'
                        : 'Offline reference rates'}
                  </span>
                </span>
                {formattedUpdatedAt && (
                  <span>
                    {vi ? 'Cập nhật:' : 'Updated:'} <strong>{formattedUpdatedAt}</strong>
                  </span>
                )}
                <span className="mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
                  1 {toCur === 'USD' || fromCur === 'USD' ? 'USD' : fromCur} ={' '}
                  {toCur === 'USD' || fromCur === 'USD'
                    ? `${formatCurrencyAmount(fxData.rates.VND, 'VND')} VND`
                    : `${formatCurrencyAmount(directFxRate, toCur)} ${toCur}`}
                </span>
              </div>

              <button
                type="button"
                className="primary-btn"
                onClick={handleFetchLiveRates}
                disabled={fxLoading}
                data-testid="fx-check-btn"
              >
                <RefreshCw size={15} className={fxLoading ? 'icon-spin' : ''} />
                <span>
                  {fxLoading
                    ? vi
                      ? 'Đang lấy tỉ giá...'
                      : 'Fetching rates...'
                    : vi
                      ? 'Check tỉ giá Internet'
                      : 'Check Live Rates'}
                </span>
              </button>
            </div>

            {fxError && <div className="fx-error-msg">{fxError}</div>}

            {/* Quick Currency Pair Shortcuts */}
            <div className="converter-hero-head">
              <div className="converter-presets-row">
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {vi ? 'Cặp phổ biến:' : 'Popular pairs:'}
                </span>
                {[
                  { f: 'VND', t: 'USD', amt: '1000000', label: 'VND → USD' },
                  { f: 'USD', t: 'VND', amt: '100', label: 'USD → VND' },
                  { f: 'VND', t: 'EUR', amt: '1000000', label: 'VND → EUR' },
                  { f: 'VND', t: 'JPY', amt: '1000000', label: 'VND → JPY' },
                  { f: 'VND', t: 'KRW', amt: '1000000', label: 'VND → KRW' },
                  { f: 'VND', t: 'CNY', amt: '1000000', label: 'VND → CNY' },
                ].map((pair) => (
                  <button
                    key={pair.label}
                    type="button"
                    className="preset-chip"
                    onClick={() => handleQuickCurrencyPair(pair.f, pair.t, pair.amt)}
                  >
                    {pair.label}
                  </button>
                ))}
              </div>

              <div className="converter-presets-row">
                <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
                  {vi ? 'Số tiền nhanh:' : 'Quick amount:'}
                </span>
                {(fromCur === 'VND'
                  ? [
                      { label: '100K', val: '100000' },
                      { label: '500K', val: '500000' },
                      { label: '1M', val: '1000000' },
                      { label: '10M', val: '10000000' },
                      { label: '100M', val: '100000000' },
                    ]
                  : [
                      { label: '10', val: '10' },
                      { label: '100', val: '100' },
                      { label: '500', val: '500' },
                      { label: '1,000', val: '1000' },
                      { label: '10,000', val: '10000' },
                    ]
                ).map((amt) => (
                  <button
                    key={amt.label}
                    type="button"
                    className="preset-chip"
                    onClick={() => syncCurrencyFrom(amt.val, fromCur, toCur)}
                  >
                    {amt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bidirectional Currency Pair */}
            <div className="converter-pair-grid">
              {/* From Currency */}
              <div className="converter-pane">
                <div className="converter-pane-top">
                  <span className="converter-pane-label">{vi ? 'Từ tiền tệ' : 'From'}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: '4px 7px' }}
                    onClick={() => handleCopy('from-c', fromCurInput)}
                    title={vi ? 'Sao chép' : 'Copy'}
                  >
                    {copiedId === 'from-c' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>

                <select
                  className="converter-unit-select"
                  value={fromCur}
                  onChange={(e) => {
                    const next = e.target.value;
                    setFromCur(next);
                    syncCurrencyFrom(fromCurInput, next, toCur);
                  }}
                  aria-label={vi ? 'Chọn tiền tệ nguồn' : 'Select source currency'}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code} — {vi ? c.nameVi : c.nameEn}
                    </option>
                  ))}
                </select>

                <div className="converter-input-wrap">
                  <input
                    type="text"
                    inputMode="decimal"
                    className="converter-num-input"
                    value={fromCurInput}
                    onChange={(e) => syncCurrencyFrom(e.target.value, fromCur, toCur)}
                    placeholder="0"
                    aria-label={vi ? 'Số tiền nguồn' : 'Source amount'}
                  />
                  <span className="converter-symbol-tag">
                    {fromCurMeta.code} ({fromCurMeta.symbol})
                  </span>
                </div>
              </div>

              {/* Swap Currency Button */}
              <button
                type="button"
                className="converter-swap-btn"
                onClick={handleSwapCurrency}
                title={vi ? 'Đảo chiều tiền tệ (VND ⇄ USD)' : 'Swap currencies'}
                aria-label={vi ? 'Đảo chiều tiền tệ' : 'Swap currencies'}
              >
                <ArrowLeftRight size={19} />
              </button>

              {/* To Currency */}
              <div className="converter-pane">
                <div className="converter-pane-top">
                  <span className="converter-pane-label">{vi ? 'Sang tiền tệ' : 'To'}</span>
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: '4px 7px' }}
                    onClick={() => handleCopy('to-c', toCurInput)}
                    title={vi ? 'Sao chép kết quả' : 'Copy result'}
                  >
                    {copiedId === 'to-c' ? <Check size={13} /> : <Copy size={13} />}
                  </button>
                </div>

                <select
                  className="converter-unit-select"
                  value={toCur}
                  onChange={(e) => {
                    const next = e.target.value;
                    setToCur(next);
                    syncCurrencyFrom(fromCurInput, fromCur, next);
                  }}
                  aria-label={vi ? 'Chọn tiền tệ đích' : 'Select target currency'}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code} — {vi ? c.nameVi : c.nameEn}
                    </option>
                  ))}
                </select>

                <div className="converter-input-wrap">
                  <input
                    type="text"
                    inputMode="decimal"
                    className="converter-num-input"
                    value={toCurInput}
                    onChange={(e) => syncCurrencyTo(e.target.value, fromCur, toCur)}
                    placeholder="0"
                    aria-label={vi ? 'Số tiền đích' : 'Target amount'}
                  />
                  <span className="converter-symbol-tag">
                    {toCurMeta.code} ({toCurMeta.symbol})
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <span className="converter-formula-pill">
                1 {fromCur} = {formatCurrencyAmount(directFxRate, toCur)} {toCur}
              </span>
              <span className="converter-formula-pill">
                1 {toCur} = {formatCurrencyAmount(inverseFxRate, fromCur)} {fromCur}
              </span>
            </div>
          </div>

          {/* All 16 Currencies Comparison Grid */}
          <div className="card all-units-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>
                {vi
                  ? `Bảng quy đổi nhanh từ ${formatCurrencyAmount(parsedCurAmount, fromCur)} ${fromCur}`
                  : `Quick Equivalents for ${formatCurrencyAmount(parsedCurAmount, fromCur)} ${fromCur}`}
              </strong>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {vi ? 'Click vào ngoại tệ bất kỳ để chọn làm tiền tệ đích' : 'Click any currency to set as target'}
              </span>
            </div>

            <div className="all-units-grid">
              {CURRENCIES.map((c) => {
                const converted = convertCurrency(parsedCurAmount, fromCur, c.code, fxData.rates);
                const perUnitVnd = convertCurrency(1, c.code, 'VND', fxData.rates);
                const isSource = c.code === fromCur;
                const isTarget = c.code === toCur;
                return (
                  <button
                    key={c.code}
                    type="button"
                    className={`unit-result-tile${isSource ? ' is-source' : ''}${
                      isTarget ? ' is-target' : ''
                    }`}
                    onClick={() => {
                      setToCur(c.code);
                      syncCurrencyFrom(fromCurInput, fromCur, c.code);
                    }}
                  >
                    <div className="unit-tile-head">
                      <span>
                        {c.flag} {c.code}
                      </span>
                      <span style={{ fontWeight: 500, opacity: 0.85 }}>
                        {vi ? c.nameVi : c.nameEn}
                      </span>
                    </div>
                    <div className="unit-tile-val">
                      {c.symbol} {formatCurrencyAmount(converted, c.code)}
                    </div>
                    {c.code !== 'VND' && (
                      <div className="unit-tile-sub">
                        1 {c.code} ≈ {formatCurrencyAmount(perUnitVnd, 'VND')} ₫
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
