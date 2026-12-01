import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Check,
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  bitwiseNot,
  clampToWidth,
  decodeBcd,
  encodeFloat16,
  encodeFloat32,
  encodeFloat64,
  formatAsciiBytes,
  formatBinary,
  formatHex,
  formatOctal,
  getBit,
  getBitRole,
  getBytesMSBFirst,
  getIeeeBreakdown,
  getMask,
  parseBcdInput,
  parseBinInput,
  parseFloatInput,
  parseHexInput,
  parseOctInput,
  parseSignedDecInput,
  parseUnsignedDecInput,
  reverseBits,
  rotateLeft,
  rotateRight,
  setByte,
  shiftLeft,
  shiftRightLogical,
  swapAllBytes,
  swapBytesInWords,
  swapDWords,
  swapNibbles,
  swapWordPairsInDWords,
  swapWords,
  toSignedDecimal,
  toggleBit,
  type BitWidth,
} from '../utils/bitInspector';
import { useI18n } from '../i18n/I18nContext';
import './BitInspectorTab.css';

type EditField = 'hex' | 'oct' | 'bin' | 'decU' | 'decS' | 'bcd' | 'float';

export const BitInspectorTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';
  const [width, setWidth] = useState<BitWidth>(32);
  // Default to IEEE-754 Float32 for 3.1415927 (0x40490FDB) — rich, immediately recognizable!
  const [value, setValue] = useState<bigint>(0x40490fdbn);
  const [ieeeOverlay, setIeeeOverlay] = useState<boolean>(true);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Active text editing state so users can type smoothly without cursor jumps
  const [editingField, setEditingField] = useState<EditField | null>(null);
  const [draftText, setDraftText] = useState<string>('');
  const [draftInvalid, setDraftInvalid] = useState<boolean>(false);

  const clamped = clampToWidth(value, width);
  const bytesMSB = useMemo(() => getBytesMSBFirst(clamped, width), [clamped, width]);
  const ieee = useMemo(() => getIeeeBreakdown(clamped, width), [clamped, width]);
  const bcd = useMemo(() => decodeBcd(clamped, width), [clamped, width]);

  const hexText = formatHex(clamped, width, true);
  const octText = formatOctal(clamped, width);
  const binText = formatBinary(clamped, width, true);
  const decUText = clamped.toString(10);
  const decSText = toSignedDecimal(clamped, width).toString(10);
  const bcdText = bcd.valid
    ? bcd.groupedDigits
    : `${bcd.groupedDigits} (${vi ? 'Không hợp lệ: A–F' : 'Invalid: A–F'})`;
  const floatText = ieee
    ? ieee.formattedValue
    : vi
      ? 'N/A (chỉ 16/32/64-bit)'
      : 'N/A (16/32/64-bit only)';
  const asciiText = formatAsciiBytes(clamped, width);

  const handleWidthChange = (nextWidth: BitWidth) => {
    setWidth(nextWidth);
    setValue((v) => clampToWidth(v, nextWidth));
    setEditingField(null);
    setDraftInvalid(false);
  };

  const applyTransform = (fn: (v: bigint, w: BitWidth) => bigint) => {
    setValue((v) => fn(clampToWidth(v, width), width));
    setEditingField(null);
    setDraftInvalid(false);
  };

  const handleFieldFocus = (field: EditField, currentVal: string) => {
    setEditingField(field);
    if (field === 'bcd') {
      setDraftText(bcd.valid ? bcd.paddedDigits : '');
    } else {
      setDraftText(currentVal);
    }
    setDraftInvalid(false);
  };

  const handleFieldChange = (field: EditField, text: string) => {
    setDraftText(text);
    let parsed: bigint | null = null;
    if (field === 'hex') parsed = parseHexInput(text, width);
    else if (field === 'oct') parsed = parseOctInput(text, width);
    else if (field === 'bin') parsed = parseBinInput(text, width);
    else if (field === 'decU') parsed = parseUnsignedDecInput(text, width);
    else if (field === 'decS') parsed = parseSignedDecInput(text, width);
    else if (field === 'bcd') parsed = parseBcdInput(text, width);
    else if (field === 'float') parsed = parseFloatInput(text, width);

    if (parsed !== null) {
      setValue(parsed);
      setDraftInvalid(false);
    } else {
      setDraftInvalid(true);
    }
  };

  const handleFieldBlur = () => {
    setEditingField(null);
    setDraftInvalid(false);
  };

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1300);
    } catch {
      // ignore clipboard errors
    }
  };

  const loadPreset = (preset: 'pi' | 'seq' | 'bcd' | 'neg1' | 'deadbeef' | 'maxint') => {
    setEditingField(null);
    setDraftInvalid(false);
    if (preset === 'pi') {
      if (width === 16) setValue(encodeFloat16(Math.PI));
      else if (width === 32) setValue(encodeFloat32(Math.PI));
      else if (width === 64) setValue(encodeFloat64(Math.PI));
      else setValue(3n);
    } else if (preset === 'seq') {
      if (width === 8) setValue(0x12n);
      else if (width === 16) setValue(0x1234n);
      else if (width === 32) setValue(0x12345678n);
      else setValue(0x0123456789abcdefn);
    } else if (preset === 'bcd') {
      if (width === 8) setValue(0x59n);
      else if (width === 16) setValue(0x2026n);
      else if (width === 32) setValue(0x20261201n);
      else setValue(0x2026120110513900n);
    } else if (preset === 'neg1') {
      setValue(getMask(width));
    } else if (preset === 'deadbeef') {
      if (width === 8) setValue(0xefn);
      else if (width === 16) setValue(0xbeefn);
      else if (width === 32) setValue(0xdeadbeefn);
      else setValue(0xdeadbeefcafebaben);
    } else if (preset === 'maxint') {
      setValue((1n << BigInt(width - 1)) - 1n);
    }
  };

  // Endianness / Modbus Swap Preview Rows
  const swapPreviews = useMemo(() => {
    if (width === 8) {
      return [
        {
          name: 'Original (8-bit)',
          val: clamped,
        },
        {
          name: 'Swap Nibbles',
          val: swapNibbles(clamped, 8),
        },
        {
          name: 'Reverse Bits',
          val: reverseBits(clamped, 8),
        },
      ];
    }
    if (width === 16) {
      return [
        { name: 'Big-Endian (AB)', val: clamped },
        { name: 'Swap Byte / LE (BA)', val: swapAllBytes(clamped, 16) },
      ];
    }
    if (width === 32) {
      return [
        { name: 'Big-Endian (ABCD)', val: clamped },
        { name: 'Little-Endian (DCBA)', val: swapAllBytes(clamped, 32) },
        { name: 'Byte Swap (BADC)', val: swapBytesInWords(clamped, 32) },
        { name: 'Word Swap (CDAB)', val: swapWords(clamped, 32) },
      ];
    }
    // 64-bit
    return [
      { name: 'Big-Endian (B7..B0)', val: clamped },
      { name: 'Swap All Bytes (LE)', val: swapAllBytes(clamped, 64) },
      { name: 'Swap Bytes in Words', val: swapBytesInWords(clamped, 64) },
      { name: 'Swap 16-bit Words', val: swapWords(clamped, 64) },
      { name: 'Swap 32-bit DWords', val: swapDWords(clamped, 64) },
    ];
  }, [clamped, width]);

  const numBytes = width / 8;

  return (
    <div className="bit-tab">
      {/* Top Toolbar: Width Selector + Presets + IEEE Overlay */}
      <div className="card bit-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
            {vi ? 'Độ rộng dữ liệu:' : 'Bit Width:'}
          </span>
          <div
            className="pill-group"
            role="group"
            aria-label={vi ? 'Chọn độ rộng bit' : 'Select bit width'}
          >
            {([8, 16, 32, 64] as BitWidth[]).map((w) => (
              <button
                key={w}
                type="button"
                className={`pill-btn${width === w ? ' active' : ''}`}
                onClick={() => handleWidthChange(w)}
              >
                {w}-bit ({w / 8}B)
              </button>
            ))}
          </div>

          {width >= 16 && (
            <button
              type="button"
              className={`icon-btn${ieeeOverlay ? ' active' : ''}`}
              onClick={() => setIeeeOverlay((v) => !v)}
              title={
                vi
                  ? 'Tô màu vùng Sign / Exponent / Mantissa theo chuẩn IEEE-754'
                  : 'Color-code IEEE-754 Sign / Exponent / Mantissa bit fields'
              }
            >
              <Sparkles size={14} />
              <span>{vi ? 'Màu IEEE-754' : 'IEEE-754 Colors'}</span>
            </button>
          )}
        </div>

        <div className="bit-presets">
          <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>
            {vi ? 'Mẫu thử:' : 'Presets:'}
          </span>
          {width >= 16 && (
            <button type="button" className="preset-chip" onClick={() => loadPreset('pi')}>
              π (Float)
            </button>
          )}
          <button type="button" className="preset-chip" onClick={() => loadPreset('seq')}>
            {width === 8
              ? '0x12'
              : width === 16
                ? '0x1234'
                : width === 32
                  ? '0x12345678'
                  : '0x0123...CDEF'}
          </button>
          <button type="button" className="preset-chip" onClick={() => loadPreset('bcd')}>
            {width === 8
              ? 'BCD 59'
              : width === 16
                ? 'BCD 2026'
                : width === 32
                  ? 'BCD 20261201'
                  : 'BCD 16-digit'}
          </button>
          <button type="button" className="preset-chip" onClick={() => loadPreset('deadbeef')}>
            {width === 8
              ? '0xEF'
              : width === 16
                ? '0xBEEF'
                : width === 32
                  ? '0xDEADBEEF'
                  : '0xDEADBEEF...'}
          </button>
          <button type="button" className="preset-chip" onClick={() => loadPreset('maxint')}>
            INT_MAX
          </button>
          <button type="button" className="preset-chip" onClick={() => loadPreset('neg1')}>
            -1 (All 1)
          </button>
          <button
            type="button"
            className="preset-chip"
            onClick={() => {
              setValue(0n);
              setEditingField(null);
            }}
          >
            <Trash2 size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} />
            Zero
          </button>
        </div>
      </div>

      {/* Interactive Byte & Bit Matrix */}
      <div className="card bit-matrix-card">
        <div className="bit-matrix-header">
          <div>
            <strong style={{ fontSize: 15 }}>
              {vi
                ? `Sơ đồ sắp xếp Byte & Bit (${width}-bit · MSB → LSB)`
                : `Byte & Bit Layout (${width}-bit · MSB → LSB)`}
            </strong>
            <span style={{ marginLeft: 10, fontSize: 12.5, color: 'var(--text-muted)' }}>
              {vi
                ? 'Click trực tiếp vào từng ô bit để đảo giá trị 0 ↔ 1'
                : 'Click any bit cell to toggle 0 ↔ 1'}
            </span>
          </div>

          {ieeeOverlay && width >= 16 && (
            <div className="ieee-legend">
              <span>
                <i className="legend-dot sign" />
                Sign (1 bit)
              </span>
              <span>
                <i className="legend-dot exp" />
                Exponent ({width === 16 ? 5 : width === 32 ? 8 : 11} bit)
              </span>
              <span>
                <i className="legend-dot mantissa" />
                Mantissa ({width === 16 ? 10 : width === 32 ? 23 : 52} bit)
              </span>
            </div>
          )}
        </div>

        <div className="bytes-scroll-shell">
          <div className={`bytes-grid width-${width}`}>
            {bytesMSB.map((byteVal, idxFromMSB) => {
              const byteIdx = numBytes - 1 - idxFromMSB; // 0 = LSB byte, numBytes-1 = MSB byte
              const highNibble = (byteVal >>> 4) & 0xf;
              const lowNibble = byteVal & 0xf;
              const startBit = byteIdx * 8;

              return (
                <div key={byteIdx} className="byte-block">
                  <div className="byte-block-head">
                    <div
                      className="byte-label"
                      title={`Byte ${byteIdx} — Bit [${startBit + 7}:${startBit}]`}
                    >
                      <span>B{byteIdx}</span>
                      <span className="byte-hex-badge">
                        {byteVal.toString(16).toUpperCase().padStart(2, '0')}
                      </span>
                    </div>

                    <div className="byte-quick-btns">
                      <button
                        type="button"
                        className="byte-mini-btn"
                        title={`Đặt Byte ${byteIdx} = 0x00`}
                        onClick={() => setValue((v) => setByte(v, byteIdx, 0x00, width))}
                      >
                        0
                      </button>
                      <button
                        type="button"
                        className="byte-mini-btn"
                        title={`Đặt Byte ${byteIdx} = 0xFF`}
                        onClick={() => setValue((v) => setByte(v, byteIdx, 0xff, width))}
                      >
                        F
                      </button>
                      <button
                        type="button"
                        className="byte-mini-btn"
                        title={`Đảo bit Byte ${byteIdx}`}
                        onClick={() =>
                          setValue((v) => setByte(v, byteIdx, ~byteVal & 0xff, width))
                        }
                      >
                        ~
                      </button>
                    </div>
                  </div>

                <div className="nibbles-row">
                  {/* High Nibble (bits 7..4 of byte) */}
                  <div className="nibble-group">
                    <div className="nibble-bits">
                      {[7, 6, 5, 4].map((offset) => {
                        const bitIdx = startBit + offset;
                        const bit = getBit(clamped, bitIdx);
                        const role = ieeeOverlay ? getBitRole(bitIdx, width) : 'normal';
                        return (
                          <button
                            key={bitIdx}
                            type="button"
                            className={`bit-cell${bit === 1 ? ' is-one' : ''}${
                              role !== 'normal' ? ` ieee-${role}` : ''
                            }`}
                            onClick={() => setValue((v) => toggleBit(v, bitIdx, width))}
                            aria-label={`Bit ${bitIdx}, giá trị ${bit}`}
                            aria-pressed={bit === 1}
                          >
                            <span className="bit-val">{bit}</span>
                            <span className="bit-idx">{bitIdx}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="nibble-hex-foot">
                      {highNibble.toString(16).toUpperCase()}
                    </div>
                  </div>

                  {/* Low Nibble (bits 3..0 of byte) */}
                  <div className="nibble-group">
                    <div className="nibble-bits">
                      {[3, 2, 1, 0].map((offset) => {
                        const bitIdx = startBit + offset;
                        const bit = getBit(clamped, bitIdx);
                        const role = ieeeOverlay ? getBitRole(bitIdx, width) : 'normal';
                        return (
                          <button
                            key={bitIdx}
                            type="button"
                            className={`bit-cell${bit === 1 ? ' is-one' : ''}${
                              role !== 'normal' ? ` ieee-${role}` : ''
                            }`}
                            onClick={() => setValue((v) => toggleBit(v, bitIdx, width))}
                            aria-label={`Bit ${bitIdx}, giá trị ${bit}`}
                            aria-pressed={bit === 1}
                          >
                            <span className="bit-val">{bit}</span>
                            <span className="bit-idx">{bitIdx}</span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="nibble-hex-foot">
                      {lowNibble.toString(16).toUpperCase()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* Swap Byte / Swap Word / Bitwise Toolbar */}
      <div className="card ops-card">
        <div className="ops-group-row">
          <span className="ops-group-title">Swap Byte / Word</span>

          <button
            type="button"
            className="swap-btn highlight"
            disabled={width < 16}
            onClick={() => applyTransform(swapAllBytes)}
            title="Đảo thứ tự toàn bộ Byte (Big-Endian ↔ Little-Endian: 12 34 56 78 → 78 56 34 12)"
          >
            <ArrowLeftRight size={14} />
            <span>Swap All Bytes (Endian)</span>
          </button>

          <button
            type="button"
            className="swap-btn highlight"
            disabled={width < 16}
            onClick={() => applyTransform(swapBytesInWords)}
            title="Hoán đổi từng cặp Byte trong mỗi Word 16-bit (BADC: 12 34 56 78 → 34 12 78 56)"
          >
            <ArrowLeftRight size={14} />
            <span>Swap Byte (BADC)</span>
          </button>

          <button
            type="button"
            className="swap-btn highlight"
            disabled={width < 32}
            onClick={() => applyTransform(swapWords)}
            title="Hoán đổi các Word 16-bit (CDAB: 12 34 56 78 → 56 78 12 34)"
          >
            <ArrowLeftRight size={14} />
            <span>Swap Word 16-bit (CDAB)</span>
          </button>

          {width === 64 && (
            <>
              <button
                type="button"
                className="swap-btn highlight"
                onClick={() => applyTransform(swapWordPairsInDWords)}
                title="Đảo cặp Word 16-bit bên trong mỗi DWord 32-bit"
              >
                <ArrowLeftRight size={14} />
                <span>Swap Word / DWord</span>
              </button>
              <button
                type="button"
                className="swap-btn highlight"
                onClick={() => applyTransform(swapDWords)}
                title="Hoán đổi 2 DWord 32-bit (High32 ↔ Low32)"
              >
                <ArrowLeftRight size={14} />
                <span>Swap DWord 32-bit</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="swap-btn"
            onClick={() => applyTransform(swapNibbles)}
            title="Hoán đổi 4-bit cao & 4-bit thấp trong từng Byte"
          >
            <span>Swap Nibbles</span>
          </button>

          <button
            type="button"
            className="swap-btn"
            onClick={() => applyTransform(reverseBits)}
            title="Đảo ngược thứ tự toàn bộ bit (MSB ↔ LSB)"
          >
            <FlipHorizontal2 size={14} />
            <span>Reverse Bits</span>
          </button>
        </div>

        <div className="ops-group-row">
          <span className="ops-group-title">{vi ? 'Phép toán Bit' : 'Bitwise Ops'}</span>
          <button type="button" className="swap-btn" onClick={() => applyTransform(bitwiseNot)}>
            NOT (~)
          </button>
          <button
            type="button"
            className="swap-btn"
            onClick={() => applyTransform((v, w) => clampToWidth(-toSignedDecimal(v, w), w))}
          >
            Two&apos;s Comp (−x)
          </button>
          <button type="button" className="swap-btn" onClick={() => applyTransform(shiftLeft)}>
            <ChevronLeft size={14} /> SHL (&lt;&lt; 1)
          </button>
          <button
            type="button"
            className="swap-btn"
            onClick={() => applyTransform(shiftRightLogical)}
          >
            SHR (&gt;&gt; 1) <ChevronRight size={14} />
          </button>
          <button type="button" className="swap-btn" onClick={() => applyTransform(rotateLeft)}>
            <RotateCcw size={13} /> ROL
          </button>
          <button type="button" className="swap-btn" onClick={() => applyTransform(rotateRight)}>
            <RotateCw size={13} /> ROR
          </button>
        </div>
      </div>

      {/* Bottom Split: Editable Multi-Base Readouts + Live Byte-Order / Swap Preview */}
      <div className="inspector-bottom-grid">
        <div className="card bases-card">
          <strong style={{ fontSize: 15 }}>
            {vi
              ? 'Biểu diễn dữ liệu (nhập trực tiếp để đổi bit)'
              : 'Data Representations (edit directly to update bits)'}
          </strong>

          {(
            [
              { key: 'hex' as const, label: vi ? 'HEX (Hệ 16)' : 'HEX (Base 16)', val: hexText },
              { key: 'decS' as const, label: vi ? 'DEC (Có dấu)' : 'DEC (Signed)', val: decSText },
              {
                key: 'decU' as const,
                label: vi ? 'DEC (Không dấu)' : 'DEC (Unsigned)',
                val: decUText,
              },
              {
                key: 'bcd' as const,
                label: vi ? `BCD (${width / 4} chữ số)` : `BCD (${width / 4} digits)`,
                val: bcdText,
                invalidState: !bcd.valid,
              },
              { key: 'oct' as const, label: vi ? 'OCT (Hệ 8)' : 'OCT (Base 8)', val: octText },
              { key: 'bin' as const, label: vi ? 'BIN (Hệ 2)' : 'BIN (Base 2)', val: binText },
              {
                key: 'float' as const,
                label:
                  width === 16
                    ? 'FLOAT16 (Half)'
                    : width === 32
                      ? 'FLOAT32 (Single)'
                      : width === 64
                        ? 'FLOAT64 (Double)'
                        : 'FLOAT (IEEE-754)',
                val: floatText,
                disabled: width === 8,
              },
            ] as {
              key: EditField;
              label: string;
              val: string;
              disabled?: boolean;
              invalidState?: boolean;
            }[]
          ).map((row) => {
            const isEditing = editingField === row.key;
            return (
              <div key={row.key} className="base-field">
                <label className="base-label" htmlFor={`bit-input-${row.key}`}>
                  {row.label}
                </label>
                <input
                  id={`bit-input-${row.key}`}
                  type="text"
                  className={`base-input${isEditing && draftInvalid ? ' invalid' : ''}`}
                  style={
                    !isEditing && row.invalidState
                      ? { color: 'var(--danger)' }
                      : undefined
                  }
                  value={isEditing ? draftText : row.val}
                  disabled={row.disabled}
                  onFocus={() => handleFieldFocus(row.key, row.val)}
                  onChange={(e) => handleFieldChange(row.key, e.target.value)}
                  onBlur={handleFieldBlur}
                  spellCheck={false}
                  placeholder={
                    row.key === 'bcd'
                      ? vi
                        ? `Nhập tối đa ${width / 4} chữ số 0-9`
                        : `Enter up to ${width / 4} digits (0-9)`
                      : undefined
                  }
                />
                <button
                  type="button"
                  className="icon-btn"
                  disabled={row.disabled}
                  onClick={() =>
                    copyValue(row.key, row.key === 'bcd' && bcd.valid ? bcd.paddedDigits : row.val)
                  }
                  title={vi ? `Sao chép ${row.label}` : `Copy ${row.label}`}
                >
                  {copiedKey === row.key ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
            );
          })}

          <div className="base-field">
            <span className="base-label">ASCII Bytes</span>
            <div
              className="base-input"
              style={{ opacity: 0.85, letterSpacing: '0.12em' }}
              title={
                vi
                  ? 'Ký tự ASCII in được (32..126) từ MSB đến LSB'
                  : 'Printable ASCII characters (32..126) from MSB to LSB'
              }
            >
              {asciiText}
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => copyValue('ascii', asciiText)}
              title={vi ? 'Sao chép ASCII' : 'Copy ASCII'}
            >
              {copiedKey === 'ascii' ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>

          {ieee && (
            <div className="ieee-summary-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                <strong>
                  {vi ? `Giải mã ${ieee.kind} (IEEE-754)` : `${ieee.kind} Decode (IEEE-754)`}
                </strong>
                <span className="mono" style={{ color: 'var(--accent)', fontWeight: 700 }}>
                  {ieee.classification}
                </span>
              </div>
              <div className="ieee-parts">
                <span className="ieee-pill sign">
                  Sign: {ieee.signBit} ({ieee.signBit === 0 ? '+' : '−'})
                </span>
                <span className="ieee-pill exp">
                  Exp: {ieee.exponentRaw} (2^{ieee.exponentUnbiased}, bias {ieee.exponentBias})
                </span>
                <span className="ieee-pill mantissa">Mantissa: {ieee.mantissaHex}</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Live Byte-Order / Modbus Swap Comparison & Memory Layout */}
        <div className="card endian-card">
          <strong style={{ fontSize: 15 }}>
            {vi
              ? 'Kiểm tra nhanh thứ tự Byte / Word (Swap Preview)'
              : 'Live Byte / Word Order Comparison (Swap Preview)'}
          </strong>

          <div style={{ overflowX: 'auto' }}>
            <table className="endian-table">
              <thead>
                <tr>
                  <th>{vi ? 'Định dạng' : 'Format'}</th>
                  <th>HEX</th>
                  <th>{width >= 16 ? 'Float / Int / BCD' : 'Signed / Unsigned'}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {swapPreviews.map((row, idx) => {
                  const rowIeee = getIeeeBreakdown(row.val, width);
                  const rowSigned = toSignedDecimal(row.val, width).toString();
                  const rowBcd = decodeBcd(row.val, width);
                  return (
                    <tr key={idx}>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{row.name}</td>
                      <td className="mono" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                        {formatHex(row.val, width, true)}
                      </td>
                      <td className="mono" style={{ fontSize: 11.5 }}>
                        {rowIeee ? (
                          <div>
                            <div>F: {rowIeee.formattedValue}</div>
                            <div style={{ color: 'var(--text-muted)' }}>I: {rowSigned}</div>
                            {rowBcd.valid && (
                              <div style={{ color: 'var(--success)' }}>
                                BCD: {rowBcd.numericValue}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div>
                              {rowSigned} / {row.val.toString()}
                            </div>
                            {rowBcd.valid && (
                              <div style={{ color: 'var(--success)' }}>
                                BCD: {rowBcd.numericValue}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td>
                        {idx > 0 && (
                          <button
                            type="button"
                            className="preset-chip"
                            onClick={() => {
                              setValue(row.val);
                              setEditingField(null);
                            }}
                          >
                            {vi ? 'Áp dụng' : 'Apply'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: 4 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
              {vi
                ? 'Sắp xếp trong bộ nhớ — Little-Endian (Địa chỉ +0 = LSB)'
                : 'Memory Layout — Little-Endian (Offset +0 = LSB)'}
            </div>
            <div className="mem-bytes-strip">
              {[...bytesMSB].reverse().map((b, offset) => (
                <div key={offset} className="mem-byte-chip">
                  <span className="mem-byte-addr">+{offset}</span>
                  <span className="mem-byte-val">
                    {b.toString(16).toUpperCase().padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
              {vi
                ? 'Sắp xếp trong bộ nhớ — Big-Endian (Địa chỉ +0 = MSB)'
                : 'Memory Layout — Big-Endian (Offset +0 = MSB)'}
            </div>
            <div className="mem-bytes-strip">
              {bytesMSB.map((b, offset) => (
                <div key={offset} className="mem-byte-chip">
                  <span className="mem-byte-addr">+{offset}</span>
                  <span className="mem-byte-val">
                    {b.toString(16).toUpperCase().padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
