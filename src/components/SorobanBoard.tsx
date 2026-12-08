import React, { useId, useRef } from 'react';
import {
  SOROBAN_COLUMNS,
  UNIT_DOT_INDICES,
  columnToDigit,
  type SorobanColumnState,
} from '../utils/sorobanMath';
import { playBeadClack } from '../utils/sound';
import { useI18n } from '../i18n/I18nContext';
import './SorobanBoard.css';

export type WoodTheme = 'ivory-dark' | 'walnut' | 'hinoki' | 'ebony';

interface SorobanBoardProps {
  columns: SorobanColumnState[];
  onChange: (next: SorobanColumnState[]) => void;
  unitIndex: number;
  onUnitIndexChange?: (index: number) => void;
  woodTheme?: WoodTheme;
  soundEnabled?: boolean;
  showDigits?: boolean;
  compact?: boolean;
  fullBleed?: boolean;
  rotated90?: boolean;
  highlightCols?: number[];
  readOnly?: boolean;
}

const UNIT_DOT_SET = new Set<number>(UNIT_DOT_INDICES);

interface DragTracker {
  colIdx: number;
  kind: 'heaven' | 'earth';
  beadIdx: number;
  startX: number;
  startY: number;
  swiped: boolean;
}

export const SorobanBoard: React.FC<SorobanBoardProps> = ({
  columns,
  onChange,
  unitIndex,
  onUnitIndexChange,
  woodTheme = 'ivory-dark',
  soundEnabled = true,
  showDigits = true,
  compact = false,
  fullBleed = false,
  rotated90 = false,
  highlightCols = [],
  readOnly = false,
}) => {
  const { lang } = useI18n();
  const uid = useId().replace(/:/g, '');
  const dragRef = useRef<DragTracker | null>(null);
  const highlightSet = new Set(highlightCols);

  const updateColumn = (
    colIdx: number,
    updater: (col: SorobanColumnState) => SorobanColumnState,
    movedCount = 1
  ) => {
    if (readOnly) return;
    const prev = columns[colIdx];
    const nextCol = updater(prev);
    if (nextCol.heaven === prev.heaven && nextCol.earth === prev.earth) return;

    const next = columns.slice();
    next[colIdx] = nextCol;
    onChange(next);

    if (soundEnabled) {
      const pitchOffset = (colIdx - Math.floor(SOROBAN_COLUMNS / 2)) * 0.45;
      playBeadClack(pitchOffset, Math.min(1.4, 0.85 + movedCount * 0.15));
    }
  };

  const toggleHeaven = (colIdx: number, forceState?: boolean) => {
    updateColumn(colIdx, (col) => ({
      ...col,
      heaven: forceState !== undefined ? forceState : !col.heaven,
    }));
  };

  // Standard physical Soroban finger action for earth beads (index 0 = top, 3 = bottom):
  // - If bead i is inactive (i >= earth): push it & all beads above it UP -> earth = i + 1
  // - If bead i is active (i < earth): push it & all beads below it DOWN -> earth = i
  const interactEarth = (colIdx: number, beadIdx: number, direction?: 'up' | 'down') => {
    const current = columns[colIdx].earth;
    let target = current;

    if (direction === 'up') {
      target = Math.max(current, beadIdx + 1);
    } else if (direction === 'down') {
      target = Math.min(current, beadIdx);
    } else {
      target = beadIdx < current ? beadIdx : beadIdx + 1;
    }

    const diff = Math.abs(target - current);
    if (diff === 0) return;

    updateColumn(
      colIdx,
      (col) => ({
        ...col,
        earth: target,
      }),
      diff
    );
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    colIdx: number,
    kind: 'heaven' | 'earth',
    beadIdx: number
  ) => {
    if (readOnly) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragRef.current = {
      colIdx,
      kind,
      beadIdx,
      startX: e.clientX,
      startY: e.clientY,
      swiped: false,
    };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const tracker = dragRef.current;
    if (!tracker || tracker.swiped) return;

    // When container is CSS-rotated 90deg clockwise (portrait phone forced landscape),
    // board visual "down" corresponds to screen LEFT (-deltaX)
    const deltaAlongRod = rotated90
      ? -(e.clientX - tracker.startX)
      : e.clientY - tracker.startY;
    if (Math.abs(deltaAlongRod) < 9) return;

    tracker.swiped = true;
    if (tracker.kind === 'heaven') {
      // Swipe down toward beam -> active (5), swipe up -> inactive (0)
      toggleHeaven(tracker.colIdx, deltaAlongRod > 0);
    } else {
      // Swipe up toward beam -> activate, swipe down -> deactivate
      interactEarth(tracker.colIdx, tracker.beadIdx, deltaAlongRod < 0 ? 'up' : 'down');
    }
  };

  const handlePointerUp = () => {
    const tracker = dragRef.current;
    dragRef.current = null;
    if (!tracker || tracker.swiped) return;

    if (tracker.kind === 'heaven') {
      toggleHeaven(tracker.colIdx);
    } else {
      interactEarth(tracker.colIdx, tracker.beadIdx);
    }
  };

  const handlePointerCancel = () => {
    dragRef.current = null;
  };

  // Theme colors for SVG bead gradients
  const beadPalette =
    woodTheme === 'hinoki'
      ? {
          topA: '#d98842',
          topB: '#b96421',
          ridge: '#f5b878',
          botA: '#8b4313',
          botB: '#592709',
          activeTopA: '#e8994f',
          activeRidge: '#ffd099',
        }
      : woodTheme === 'ebony'
        ? {
            topA: '#d89543',
            topB: '#a96722',
            ridge: '#f7c57c',
            botA: '#7a4514',
            botB: '#4a2608',
            activeTopA: '#eba953',
            activeRidge: '#ffda9e',
          }
        : {
            // walnut
            topA: '#df9952',
            topB: '#b06424',
            ridge: '#f7c88a',
            botA: '#854215',
            botB: '#4e2309',
            activeTopA: '#eea75d',
            activeRidge: '#ffdca8',
          };

  const isRoundWhite = woodTheme === 'ivory-dark';

  const renderBeadSvg = (active: boolean) => {
    if (isRoundWhite) {
      // Sleek oblate (flat-round) crisp white bead for high contrast on dark frame
      return (
        <svg
          className="soroban-bead-svg"
          viewBox="0 0 100 58"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {/* Main flat-round oblate white body */}
          <rect
            x="2"
            y="6"
            width="96"
            height="46"
            rx="23"
            ry="23"
            fill={`url(#${uid}-${active ? 'whiteAct' : 'white'})`}
            stroke={active ? '#ffffff' : 'rgba(148, 163, 184, 0.55)'}
            strokeWidth="1.6"
          />
          {/* Soft top specular sheen */}
          <ellipse
            cx="50"
            cy="18"
            rx="34"
            ry="7.5"
            fill="#ffffff"
            fillOpacity={active ? '0.92' : '0.78'}
          />
          {/* Subtle bottom ambient occlusion arc */}
          <path
            d="M 16 42 Q 50 51 84 42"
            fill="none"
            stroke="rgba(100, 116, 139, 0.32)"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </svg>
      );
    }

    return (
      <svg
        className="soroban-bead-svg"
        viewBox="0 0 100 58"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Top chamfered cone */}
        <polygon
          points="20,3 80,3 98,29 2,29"
          fill={`url(#${uid}-${active ? 'topAct' : 'top'})`}
        />
        {/* Bottom shaded cone */}
        <polygon
          points="2,29 98,29 80,55 20,55"
          fill={`url(#${uid}-bot)`}
        />
        {/* Crisp center specular ridge */}
        <line
          x1="4"
          y1="29"
          x2="96"
          y2="29"
          stroke={active ? beadPalette.activeRidge : beadPalette.ridge}
          strokeWidth="2.4"
          strokeOpacity={active ? '0.92' : '0.72'}
        />
        {/* Subtle top bevel rim */}
        <line
          x1="22"
          y1="4.5"
          x2="78"
          y2="4.5"
          stroke="#fff3df"
          strokeWidth="1.2"
          strokeOpacity="0.32"
        />
        {/* Subtle outer contour */}
        <polygon
          points="20,3 80,3 98,29 80,55 20,55 2,29"
          fill="none"
          stroke="rgba(26, 12, 4, 0.55)"
          strokeWidth="1.5"
        />
      </svg>
    );
  };

  return (
    <div className={`soroban-scroll-shell${fullBleed ? ' is-fullbleed' : ''}`}>
      <div
        className={`soroban-frame theme-${woodTheme}${compact ? ' compact' : ''}${
          fullBleed ? ' is-fullbleed' : ''
        }`}
        role="region"
        aria-label={
          lang === 'vi'
            ? 'Bàn tính Soroban tiêu chuẩn 23 cột'
            : 'Standard 23-column Japanese Soroban Abacus'
        }
      >
        {/* Shared SVG defs for crisp high-performance bead shading */}
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
          <defs>
            <linearGradient id={`${uid}-top`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={beadPalette.topA} />
              <stop offset="55%" stopColor={beadPalette.topB} />
              <stop offset="100%" stopColor={beadPalette.botA} />
            </linearGradient>
            <linearGradient id={`${uid}-topAct`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={beadPalette.activeTopA} />
              <stop offset="55%" stopColor={beadPalette.topA} />
              <stop offset="100%" stopColor={beadPalette.topB} />
            </linearGradient>
            <linearGradient id={`${uid}-bot`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={beadPalette.botA} />
              <stop offset="100%" stopColor={beadPalette.botB} />
            </linearGradient>
            <linearGradient id={`${uid}-white`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#eef2f6" />
              <stop offset="100%" stopColor="#b9c3d0" />
            </linearGradient>
            <linearGradient id={`${uid}-whiteAct`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="60%" stopColor="#f8fafc" />
              <stop offset="100%" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
        </svg>

        {showDigits && (
          <div className="soroban-digit-bar">
            {columns.map((col, idx) => {
              const digit = columnToDigit(col);
              const isUnit = idx === unitIndex;
              const isHighlighted = highlightSet.has(idx);
              return (
                <div
                  key={idx}
                  className={`soroban-digit-cell${digit > 0 ? ' non-zero' : ''}${
                    isUnit ? ' is-unit' : ''
                  }${isHighlighted ? ' is-highlighted' : ''}`}
                  title={
                    lang === 'vi'
                      ? `Cột ${idx + 1}: giá trị ${digit}${isUnit ? ' (Hàng đơn vị)' : ''}`
                      : `Column ${idx + 1}: value ${digit}${isUnit ? ' (Unit column)' : ''}`
                  }
                >
                  {digit}
                </div>
              );
            })}
          </div>
        )}

        <div className="soroban-inner">
          <div className="soroban-beam-backdrop" />
          <div className="soroban-grid">
            {columns.map((col, colIdx) => {
              const hasStandardDot = UNIT_DOT_SET.has(colIdx);
              const isUnit = colIdx === unitIndex;
              const isHighlighted = highlightSet.has(colIdx);

              // Heaven bead: inactive sits at top (2%), active sits resting on beam (104%)
              const heavenY = col.heaven ? '104%' : '4%';

              return (
                <div
                  key={colIdx}
                  className={`soroban-col${isUnit ? ' is-unit' : ''}${
                    isHighlighted ? ' is-highlighted' : ''
                  }`}
                >
                  <div className="soroban-rod" />

                  {/* Heaven Deck (1 bead = 5) */}
                  <div className="soroban-heaven">
                    <button
                      type="button"
                      className={`soroban-bead${col.heaven ? ' is-active' : ''}`}
                      style={{ transform: `translateY(${heavenY})` }}
                      onPointerDown={(e) => handlePointerDown(e, colIdx, 'heaven', 0)}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerCancel}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggleHeaven(colIdx);
                        }
                      }}
                      aria-label={
                        lang === 'vi'
                          ? `Cột ${colIdx + 1}, hạt Trời (giá trị 5), đang ${
                              col.heaven ? 'bật' : 'tắt'
                            }`
                          : `Column ${colIdx + 1}, Heaven bead (value 5), ${
                              col.heaven ? 'active' : 'inactive'
                            }`
                      }
                      aria-pressed={col.heaven}
                    >
                      {renderBeadSvg(col.heaven)}
                    </button>
                  </div>

                  {/* Reckoning Beam Cell (Click to set Unit/Decimal column) */}
                  <button
                    type="button"
                    className="soroban-beam-cell"
                    onClick={() => onUnitIndexChange?.(colIdx)}
                    title={
                      lang === 'vi'
                        ? `Nhấn để đặt Cột ${colIdx + 1} làm hàng đơn vị (vị trí dấu thập phân)`
                        : `Click to set Column ${colIdx + 1} as the Unit (decimal) column`
                    }
                    aria-label={
                      lang === 'vi'
                        ? `Đặt cột ${colIdx + 1} làm hàng đơn vị`
                        : `Set column ${colIdx + 1} as unit column`
                    }
                  >
                    {isUnit ? (
                      <span className="beam-dot is-unit-dot" />
                    ) : hasStandardDot ? (
                      <span className="beam-dot" />
                    ) : (
                      <span className="beam-dot-ghost" />
                    )}
                  </button>

                  {/* Earth Deck (4 beads = 1 each, 5 vertical slots) */}
                  <div className="soroban-earth">
                    {[0, 1, 2, 3].map((beadIdx) => {
                      const isActive = beadIdx < col.earth;
                      // Active beads occupy slots 0..earth-1 (touching beam).
                      // Inactive beads occupy slots earth+1..4 (resting at bottom).
                      const slot = isActive ? beadIdx : beadIdx + 1;
                      const yPercent = slot * 100 + (isActive ? 4 : 11);

                      return (
                        <button
                          key={beadIdx}
                          type="button"
                          className={`soroban-bead${isActive ? ' is-active' : ''}`}
                          style={{ transform: `translateY(${yPercent}%)` }}
                          onPointerDown={(e) => handlePointerDown(e, colIdx, 'earth', beadIdx)}
                          onPointerMove={handlePointerMove}
                          onPointerUp={handlePointerUp}
                          onPointerCancel={handlePointerCancel}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              interactEarth(colIdx, beadIdx);
                            }
                          }}
                          aria-label={
                            lang === 'vi'
                              ? `Cột ${colIdx + 1}, hạt Đất số ${beadIdx + 1}, đang ${
                                  isActive ? 'gạt lên' : 'hạ xuống'
                                }`
                              : `Column ${colIdx + 1}, Earth bead #${beadIdx + 1}, ${
                                  isActive ? 'active' : 'inactive'
                                }`
                          }
                          aria-pressed={isActive}
                        >
                          {renderBeadSvg(isActive)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Column numbers along lower bevel */}
        <div className="soroban-col-footer">
          {columns.map((_, idx) => {
            const isUnit = idx === unitIndex;
            const hasDot = UNIT_DOT_SET.has(idx);
            return (
              <div
                key={idx}
                className={`soroban-col-num${hasDot ? ' has-dot' : ''}${
                  isUnit ? ' is-unit' : ''
                }`}
              >
                {isUnit ? (lang === 'vi' ? 'ĐV' : 'U') : idx + 1}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
