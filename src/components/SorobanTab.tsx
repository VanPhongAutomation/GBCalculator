import React, { useEffect, useState } from 'react';
import {
  RotateCcw,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  Undo2,
  Copy,
  Check,
  Smartphone,
  Hash,
  ArrowRightToLine,
} from 'lucide-react';
import {
  DEFAULT_UNIT_INDEX,
  cloneSoroban,
  createEmptySoroban,
  numberStringToSoroban,
  sorobanToFormattedString,
  sorobanToRawString,
  type SorobanColumnState,
} from '../utils/sorobanMath';
import { playResetSweep } from '../utils/sound';
import { useI18n } from '../i18n/I18nContext';
import { SorobanBoard, type WoodTheme } from './SorobanBoard';

export const SorobanTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [columns, setColumns] = useState<SorobanColumnState[]>(() => createEmptySoroban());
  const [history, setHistory] = useState<SorobanColumnState[][]>([]);
  const [unitIndex, setUnitIndex] = useState<number>(DEFAULT_UNIT_INDEX);
  const [woodTheme, setWoodTheme] = useState<WoodTheme>('ivory-dark');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [showValue, setShowValue] = useState<boolean>(true);
  const [showDigits, setShowDigits] = useState<boolean>(true);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [inputVal, setInputVal] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [dismissRotateTip, setDismissRotateTip] = useState<boolean>(false);

  const formattedValue = sorobanToFormattedString(columns, unitIndex);
  const rawValue = sorobanToRawString(columns, unitIndex);

  const handleColumnsChange = (next: SorobanColumnState[]) => {
    setHistory((prev) => [...prev.slice(-39), cloneSoroban(columns)]);
    setColumns(next);
  };

  const handleReset = () => {
    setHistory((prev) => [...prev.slice(-39), cloneSoroban(columns)]);
    setColumns(createEmptySoroban());
    if (soundEnabled) playResetSweep();
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setColumns(prev);
  };

  const handleLoadNumber = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputVal.trim()) return;
    const loaded = numberStringToSoroban(inputVal, unitIndex);
    setHistory((prev) => [...prev.slice(-39), cloneSoroban(columns)]);
    setColumns(loaded);
    if (soundEnabled) playResetSweep();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        if (fullscreen) {
          setFullscreen(false);
        } else {
          handleReset();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const toolbar = (
    <div className="card soroban-top-bar">
      <div className="soroban-readout-block">
        <div>
          <div className="soroban-readout-label">
            {vi
              ? `Giá trị bàn tính (Cột đơn vị: #${unitIndex + 1})`
              : `Abacus Value (Unit Column: #${unitIndex + 1})`}
          </div>
          {showValue ? (
            <div className="soroban-readout-value" data-testid="soroban-value">
              {formattedValue}
            </div>
          ) : (
            <div className="soroban-readout-hidden">••••••</div>
          )}
        </div>
        {showValue && (
          <button
            type="button"
            className="icon-btn"
            onClick={handleCopy}
            title={vi ? 'Sao chép giá trị' : 'Copy value'}
          >
            {copied ? <Check size={15} /> : <Copy size={15} />}
          </button>
        )}
      </div>

      <div className="soroban-controls-row">
        <form className="soroban-load-form" onSubmit={handleLoadNumber}>
          <input
            type="text"
            className="soroban-load-input"
            placeholder={vi ? 'Nhập số (vd: 1234.5)' : 'Enter number (e.g. 1234.5)'}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            aria-label={vi ? 'Nhập số để hiển thị lên bàn tính' : 'Enter number to set on abacus'}
          />
          <button
            type="submit"
            className="icon-btn"
            title={vi ? 'Đặt số lên bàn tính' : 'Set number on abacus'}
          >
            <ArrowRightToLine size={15} />
            <span>{vi ? 'Đặt số' : 'Set'}</span>
          </button>
        </form>

        <div
          className="pill-group"
          role="group"
          aria-label={vi ? 'Chọn giao diện bàn tính' : 'Select abacus theme'}
        >
          {(
            [
              { id: 'ivory-dark', label: vi ? 'Trắng · Tối' : 'White · Dark' },
              { id: 'walnut', label: vi ? 'Óc chó' : 'Walnut' },
              { id: 'hinoki', label: 'Hinoki' },
              { id: 'ebony', label: vi ? 'Gỗ Mun' : 'Ebony' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              className={`pill-btn${woodTheme === t.id ? ' active' : ''}`}
              onClick={() => setWoodTheme(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={`icon-btn${showDigits ? ' active' : ''}`}
          onClick={() => setShowDigits((v) => !v)}
          title={vi ? 'Hiện / ẩn số trên từng cột' : 'Show / hide column digits'}
        >
          <Hash size={15} />
        </button>

        <button
          type="button"
          className={`icon-btn${showValue ? ' active' : ''}`}
          onClick={() => setShowValue((v) => !v)}
          title={
            vi
              ? 'Hiện / ẩn giá trị tổng (ẩn để luyện tính nhẩm)'
              : 'Show / hide total readout (hide for mental practice)'
          }
        >
          {showValue ? <Eye size={15} /> : <EyeOff size={15} />}
        </button>

        <button
          type="button"
          className={`icon-btn${soundEnabled ? ' active' : ''}`}
          onClick={() => setSoundEnabled((v) => !v)}
          title={vi ? 'Bật / tắt âm thanh gạt hạt gỗ' : 'Toggle bead click sound'}
        >
          {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={handleUndo}
          disabled={history.length === 0}
          style={{ opacity: history.length === 0 ? 0.45 : 1 }}
          title={vi ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
        >
          <Undo2 size={15} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={() => setFullscreen((v) => !v)}
          title={
            vi
              ? fullscreen
                ? 'Thu nhỏ (Esc)'
                : 'Toàn màn hình (tối ưu xoay ngang điện thoại)'
              : fullscreen
                ? 'Exit Fullscreen (Esc)'
                : 'Fullscreen (ideal for landscape phones)'
          }
        >
          {fullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        </button>

        <button type="button" className="primary-btn" onClick={handleReset}>
          <RotateCcw size={15} />
          <span>{vi ? 'Gạt về 0' : 'Reset 0'}</span>
        </button>
      </div>
    </div>
  );

  const board = (
    <SorobanBoard
      columns={columns}
      onChange={handleColumnsChange}
      unitIndex={unitIndex}
      onUnitIndexChange={setUnitIndex}
      woodTheme={woodTheme}
      soundEnabled={soundEnabled}
      showDigits={showDigits}
    />
  );

  if (fullscreen) {
    return (
      <div className="soroban-fullscreen-overlay">
        {toolbar}
        {board}
      </div>
    );
  }

  return (
    <div className="soroban-tab">
      {!dismissRotateTip && (
        <div className="soroban-hint-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Smartphone size={18} style={{ flexShrink: 0, transform: 'rotate(90deg)' }} />
            <span>
              {vi ? (
                <>
                  Mẹo: Xoay ngang điện thoại hoặc nhấn nút <strong>Toàn màn hình</strong> để thao
                  tác đủ 23 cột mượt nhất!
                </>
              ) : (
                <>
                  Tip: Rotate your phone to landscape or tap <strong>Fullscreen</strong> for the
                  smoothest 23-column experience!
                </>
              )}
            </span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => setDismissRotateTip(true)}
            style={{ padding: '4px 8px', fontSize: 12 }}
          >
            {vi ? 'Đóng' : 'Close'}
          </button>
        </div>
      )}

      {toolbar}

      {board}

      <div className="soroban-tips-grid">
        <div className="card soroban-tip-card">
          <div className="soroban-tip-title">
            {vi ? 'Tiêu chuẩn Nhật Bản 23 cột' : 'Standard 23-Column Japanese Soroban'}
          </div>
          <div className="soroban-tip-desc">
            {vi
              ? 'Mỗi cột gồm 1 hạt Trời (= 5) phía trên và 4 hạt Đất (= 1) phía dưới, với 7 chấm định vị cách đều mỗi 3 cột (cột 3, 6, 9, 12, 15, 18, 21).'
              : 'Each rod has 1 Heaven bead (= 5) above and 4 Earth beads (= 1) below, with 7 standard unit dots spaced every 3 rods (columns 3, 6, 9, 12, 15, 18, 21).'}
          </div>
        </div>
        <div className="card soroban-tip-card">
          <div className="soroban-tip-title">
            {vi ? 'Thao tác chạm & vuốt tự nhiên' : 'Natural Click & Swipe Physics'}
          </div>
          <div className="soroban-tip-desc">
            {vi
              ? 'Click hoặc vuốt lên/xuống trực tiếp vào bất kỳ hạt nào — các hạt nằm giữa sẽ tự động trượt theo đúng vật lý bàn tính thật.'
              : 'Click or swipe up/down on any bead — beads between your finger and the beam slide smoothly together just like a real physical Soroban.'}
          </div>
        </div>
        <div className="card soroban-tip-card">
          <div className="soroban-tip-title">
            {vi ? 'Chọn vị trí dấu thập phân linh hoạt' : 'Flexible Decimal / Unit Column'}
          </div>
          <div className="soroban-tip-desc">
            {vi ? (
              <>
                Nhấn trực tiếp vào bất kỳ chấm nào trên thanh ngang (xà tính) để đổi{' '}
                <strong>Cột hàng đơn vị (ĐV)</strong> khi tính số nguyên lớn hoặc số thập phân.
              </>
            ) : (
              <>
                Click directly on any position along the reckoning beam to move the{' '}
                <strong>Unit Column (U)</strong> for large integers or decimal calculations.
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
