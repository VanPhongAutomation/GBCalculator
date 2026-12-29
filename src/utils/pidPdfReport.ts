// 100% Offline Multi-Page A4 PDF Report Generator for PLC PID Tuner
// Renders crisp 2x A4 pages via HTML5 Canvas (preserving full Vietnamese Be Vietnam Pro & JetBrains Mono fonts)
// and wraps them into a valid PDF 1.4 binary with zero external dependencies.

import {
  formatPidNum,
  type ClosedLoopSimResult,
  type FopdtRule,
  type PidActionDirection,
  type PidControllerType,
  type PidIdMethod,
  type PidParams,
  type ProcessPreset,
  type SimPoint,
  type UltimateRule,
} from './pidTuner.ts';

export interface PidReportData {
  lang: 'vi' | 'en';
  loopTag: string;
  generatedAt: Date;
  preset: ProcessPreset;
  idMethod: PidIdMethod;
  ctrlType: PidControllerType;
  direction: PidActionDirection;
  fopdtRule: FopdtRule;
  ultRule: UltimateRule;
  lambdaFactor: number;
  gainK: number;
  deadTimeL: number;
  timeConstT: number;
  sampleTimeS: number;
  ku: number;
  tu: number;
  activePid: PidParams;
  stepSp: number;
  disturbancePct: number;
  noisePct: number;
  stepSim: ClosedLoopSimResult;
  liveSeries: SimPoint[];
  manualFeedback: boolean;
  liveSp: number;
  liveManualPv: number;
  showPidTerms: boolean;
  stCode: string;
}

export interface JpegPageInput {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

/* ============================================================================
   1. PURE ZERO-DEPENDENCY PDF 1.4 WRITER (A4 MULTI-PAGE JPEG EMBED)
   ============================================================================ */

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * Packages one or more JPEG-encoded A4 canvases into a standards-compliant PDF 1.4 binary.
 * A4 dimensions in PDF points: 595.28 x 841.89 pt.
 */
export function buildPdfFromJpegPages(pages: JpegPageInput[]): Uint8Array {
  if (pages.length === 0) {
    throw new Error('At least one page is required to build a PDF');
  }

  const PAGE_W_PT = 595.28;
  const PAGE_H_PT = 841.89;

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For page i (0-indexed):
  //   imgObj     = 3 + i * 3
  //   contentObj = 4 + i * 3
  //   pageObj    = 5 + i * 3
  const pageObjIds = pages.map((_, i) => 5 + i * 3);
  const totalObjects = 2 + pages.length * 3;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = new Array(totalObjects + 1).fill(0);
  let bytePos = 0;

  const push = (bytes: Uint8Array) => {
    chunks.push(bytes);
    bytePos += bytes.length;
  };

  const pushStr = (s: string) => push(asciiBytes(s));

  // Header with binary marker comment
  push(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  // Object 1: Catalog
  offsets[1] = bytePos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Object 2: Pages
  offsets[2] = bytePos;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );

  // Per-page objects
  pages.forEach((page, i) => {
    const imgId = 3 + i * 3;
    const contentId = 4 + i * 3;
    const pageId = 5 + i * 3;
    const imgName = `Im${i + 1}`;

    // Image XObject
    offsets[imgId] = bytePos;
    pushStr(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${page.widthPx} /Height ${page.heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.length} >>\nstream\n`
    );
    push(page.jpegBytes);
    pushStr('\nendstream\nendobj\n');

    // Content stream drawing image full-bleed onto A4 page
    const streamStr = `q\n${PAGE_W_PT.toFixed(2)} 0 0 ${PAGE_H_PT.toFixed(2)} 0 0 cm\n/${imgName} Do\nQ\n`;
    const streamBytes = asciiBytes(streamStr);
    offsets[contentId] = bytePos;
    pushStr(`${contentId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n`);
    push(streamBytes);
    pushStr('endstream\nendobj\n');

    // Page object
    offsets[pageId] = bytePos;
    pushStr(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W_PT.toFixed(2)} ${PAGE_H_PT.toFixed(2)}] /Resources << /XObject << /${imgName} ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  });

  // Cross-reference table
  const xrefStart = bytePos;
  pushStr(`xref\n0 ${totalObjects + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id <= totalObjects; id++) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }

  // Trailer
  pushStr(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`
  );

  return concatBytes(chunks);
}

/* ============================================================================
   2. HIGH-RESOLUTION A4 CANVAS RENDERER (1654 x 2339 px @ 200 DPI)
   ============================================================================ */

const A4_W = 1654;
const A4_H = 2339;
const PAD_X = 88;
const CONTENT_W = A4_W - PAD_X * 2;

const FONT_SANS = '"Be Vietnam Pro", "Segoe UI", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", "Cascadia Code", monospace';

const COLORS = {
  bg: '#ffffff',
  surface: '#f8fafc',
  border: '#cbd5e1',
  borderLight: '#e2e8f0',
  navy: '#0f172a',
  slate: '#334155',
  muted: '#64748b',
  accent: '#d97706',
  accentBg: '#fffbeb',
  sp: '#d97706',
  pv: '#0284c7',
  op: '#16a34a',
  p: '#7c3aed',
  i: '#ea580c',
  d: '#db2777',
};

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 2
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawSectionHeading(ctx: CanvasRenderingContext2D, y: number, title: string): number {
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(PAD_X, y + 4, 8, 30);
  ctx.fillStyle = COLORS.navy;
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(title, PAD_X + 20, y);
  ctx.strokeStyle = COLORS.borderLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, y + 44);
  ctx.lineTo(PAD_X + CONTENT_W, y + 44);
  ctx.stroke();
  return y + 60;
}

function drawHeaderAndFooter(
  ctx: CanvasRenderingContext2D,
  data: PidReportData,
  pageNum: number,
  totalPages: number
): number {
  const vi = data.lang === 'vi';
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, A4_W, A4_H);

  // Top Header Banner
  drawRoundRect(ctx, PAD_X, 64, CONTENT_W, 134, 18, COLORS.navy);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(PAD_X, 64, 14, 134);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 34px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    vi ? 'BÁO CÁO TÍNH TOÁN & MÔ PHỎNG PID CHO PLC' : 'PLC PID TUNING & SIMULATION REPORT',
    PAD_X + 36,
    88
  );

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 22px ${FONT_SANS}`;
  const procName = vi ? data.preset.nameVi : data.preset.nameEn;
  const tagText = data.loopTag.trim() || 'PID-101';
  ctx.fillText(
    `${vi ? 'Mã vòng:' : 'Loop Tag:'} ${tagText}   |   ${vi ? 'Quá trình:' : 'Process:'} ${procName}   |   ${data.ctrlType} (${data.direction === 'reverse' ? (vi ? 'Nghịch / Gia nhiệt' : 'Reverse') : vi ? 'Thuận / Làm mát' : 'Direct'})`,
    PAD_X + 36,
    138
  );

  // Right timestamp pill
  const dateStr = data.generatedAt.toLocaleString(vi ? 'vi-VN' : 'en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 19px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(dateStr, PAD_X + CONTENT_W - 28, 94);
  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 20px ${FONT_MONO}`;
  ctx.fillText('GBCalculator', PAD_X + CONTENT_W - 28, 138);

  // Footer
  ctx.strokeStyle = COLORS.borderLight;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, A4_H - 86);
  ctx.lineTo(PAD_X + CONTENT_W, A4_H - 86);
  ctx.stroke();

  ctx.fillStyle = COLORS.muted;
  ctx.font = `500 19px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText(
    vi
      ? 'Xuất trực tiếp (offline) bởi GBCalculator — VanPhongAutomation'
      : 'Generated offline by GBCalculator — VanPhongAutomation',
    PAD_X,
    A4_H - 68
  );
  ctx.textAlign = 'right';
  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillText(
    `${vi ? 'Trang' : 'Page'} ${pageNum} / ${totalPages}`,
    PAD_X + CONTENT_W,
    A4_H - 68
  );

  return 224;
}

function drawDualTrendCharts(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  points: SimPoint[],
  opts: {
    unit: string;
    pvMin: number;
    pvMax: number;
    showPidTerms: boolean;
    titleTop: string;
    titleBottom: string;
    timeUnit?: string;
    vi: boolean;
  }
): number {
  const { unit, showPidTerms, titleTop, titleBottom, vi } = opts;

  let pvMin = opts.pvMin;
  let pvMax = opts.pvMax;
  for (const pt of points) {
    if (pt.pv < pvMin) pvMin = pt.pv - Math.abs(pt.pv) * 0.05;
    if (pt.sp < pvMin) pvMin = pt.sp - Math.abs(pt.sp) * 0.05;
    if (pt.pv > pvMax) pvMax = pt.pv * 1.05;
    if (pt.sp > pvMax) pvMax = pt.sp * 1.05;
  }

  const drawSingleChart = (
    boxY: number,
    boxH: number,
    title: string,
    yMin: number,
    yMax: number,
    ySuffix: string,
    series: { label: string; color: string; dashed?: boolean; width: number; get: (p: SimPoint) => number }[]
  ) => {
    drawRoundRect(ctx, PAD_X, boxY, CONTENT_W, boxH, 14, COLORS.surface, COLORS.border, 2);

    // Chart header + legend
    ctx.fillStyle = COLORS.navy;
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(title, PAD_X + 24, boxY + 18);

    let lx = PAD_X + CONTENT_W - 24;
    ctx.font = `600 18px ${FONT_SANS}`;
    ctx.textAlign = 'right';
    for (let i = series.length - 1; i >= 0; i--) {
      const s = series[i];
      const textW = ctx.measureText(s.label).width;
      ctx.fillStyle = COLORS.slate;
      ctx.fillText(s.label, lx, boxY + 21);
      lx -= textW + 10;
      ctx.fillStyle = s.color;
      ctx.fillRect(lx - 18, boxY + 28, 18, 6);
      lx -= 34;
    }

    const plotX = PAD_X + 104;
    const plotY = boxY + 62;
    const plotW = CONTENT_W - 134;
    const plotH = boxH - 104;
    const spanY = Math.max(1e-6, yMax - yMin);

    // Plot background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(plotX, plotY, plotW, plotH);
    ctx.strokeStyle = COLORS.border;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(plotX, plotY, plotW, plotH);

    // Y Grid + labels
    ctx.font = `500 17px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
      const frac = k / 4;
      const gy = plotY + plotH * (1 - frac);
      const val = yMin + frac * (yMax - yMin);
      ctx.strokeStyle = COLORS.borderLight;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(plotX, gy);
      ctx.lineTo(plotX + plotW, gy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = COLORS.muted;
      ctx.fillText(`${formatPidNum(val, yMax <= 15 && yMin >= 0 ? 1 : 0)}${ySuffix}`, plotX - 12, gy);
    }

    // Zero line when range spans negative to positive (e.g. sub-zero temperature)
    if (yMin < 0 && yMax > 0) {
      const zeroY = plotY + plotH * (1 - (0 - yMin) / spanY);
      ctx.strokeStyle = COLORS.slate;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(plotX, zeroY);
      ctx.lineTo(plotX + plotW, zeroY);
      ctx.stroke();
    }

    // X Grid + time labels
    if (points.length >= 2) {
      const t0 = points[0].t;
      const t1 = points[points.length - 1].t;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let k = 0; k <= 5; k++) {
        const frac = k / 5;
        const gx = plotX + plotW * frac;
        const tVal = t0 + frac * (t1 - t0);
        if (k > 0 && k < 5) {
          ctx.strokeStyle = COLORS.borderLight;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(gx, plotY);
          ctx.lineTo(gx, plotY + plotH);
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.fillStyle = COLORS.muted;
        ctx.fillText(`${formatPidNum(tVal, t1 - t0 < 20 ? 1 : 0)}s`, gx, plotY + plotH + 10);
      }

      // Draw traces
      const n = points.length - 1;
      for (const s of series) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(plotX, plotY, plotW, plotH);
        ctx.clip();
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.width;
        ctx.lineJoin = 'round';
        if (s.dashed) ctx.setLineDash([12, 8]);
        ctx.beginPath();
        for (let i = 0; i < points.length; i++) {
          const px = plotX + (i / n) * plotW;
          const clamped = Math.max(yMin, Math.min(yMax, s.get(points[i])));
          const py = plotY + plotH - ((clamped - yMin) / spanY) * plotH;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.fillStyle = COLORS.muted;
      ctx.font = `500 22px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        vi ? 'Chưa có đủ dữ liệu mẫu' : 'No waveform samples available',
        plotX + plotW / 2,
        plotY + plotH / 2
      );
    }
  };

  // Top chart: SP & PV
  const topH = 380;
  drawSingleChart(yStart, topH, titleTop, pvMin, pvMax, ` ${unit}`, [
    { label: `SP (${unit})`, color: COLORS.sp, dashed: true, width: 3.5, get: (p) => p.sp },
    { label: `PV (${unit})`, color: COLORS.pv, width: 4.5, get: (p) => p.pv },
  ]);

  // Bottom chart: OP & optional P, I, D
  const botY = yStart + topH + 22;
  const botH = 330;
  const opSeries: {
    label: string;
    color: string;
    dashed?: boolean;
    width: number;
    get: (p: SimPoint) => number;
  }[] = [{ label: 'OP (%)', color: COLORS.op, width: 4.5, get: (p) => p.op }];
  if (showPidTerms) {
    opSeries.push(
      { label: 'P', color: COLORS.p, width: 2.2, get: (p) => p.pTerm },
      { label: 'I', color: COLORS.i, width: 2.2, get: (p) => p.iTerm },
      { label: 'D', color: COLORS.d, width: 2.2, get: (p) => p.dTerm }
    );
  }
  drawSingleChart(botY, botH, titleBottom, 0, 100, '%', opSeries);

  return botY + botH + 26;
}

function renderPage1(data: PidReportData, totalPages: number): HTMLCanvasElement {
  const vi = data.lang === 'vi';
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d')!;

  let y = drawHeaderAndFooter(ctx, data, 1, totalPages);

  // SECTION 1: Process Identification & Tuning Setup
  y = drawSectionHeading(
    ctx,
    y,
    vi ? '1. Thông số quá trình & Phương pháp dò PID' : '1. Process Model & PID Tuning Configuration'
  );

  const ruleLabel =
    data.idMethod === 'fopdt'
      ? data.fopdtRule === 'imc'
        ? `IMC / Lambda (λ = ${data.lambdaFactor.toFixed(2)}×)`
        : data.fopdtRule === 'zn'
          ? 'Ziegler–Nichols (Open-Loop)'
          : data.fopdtRule === 'cohen-coon'
            ? 'Cohen–Coon'
            : 'Tyreus–Luyben'
      : `Ultimate Gain (${data.ultRule})`;

  const infoItems: [string, string][] =
    data.idMethod === 'fopdt'
      ? [
          [vi ? 'Phương pháp nhận dạng' : 'Identification Method', vi ? 'Đáp ứng vòng hở FOPDT (K, L, T)' : 'Open-Loop FOPDT (K, L, T)'],
          [vi ? 'Luật dò PID' : 'Tuning Rule', ruleLabel],
          [vi ? 'Độ lợi quá trình (K)' : 'Process Gain (K)', `${formatPidNum(data.gainK, 4)} ${data.preset.unit}/%`],
          [vi ? 'Trễ chết (L) / Hằng số (T)' : 'Dead Time (L) / Time Const (T)', `L = ${formatPidNum(data.deadTimeL, 3)} s   |   T = ${formatPidNum(data.timeConstT, 3)} s`],
          [vi ? 'Chu kỳ ngắt PLC (Ts)' : 'PLC Sample Time (Ts)', `${formatPidNum(data.sampleTimeS, 3)} s (${Math.round(data.sampleTimeS * 1000)} ms)`],
          [vi ? 'Dải đo PV / Điểm đặt SP' : 'PV Range / Setpoint SP', `${data.preset.pvMin}–${data.preset.pvMax} ${data.preset.unit}   |   SP = ${formatPidNum(data.stepSp, 2)} ${data.preset.unit}`],
        ]
      : [
          [vi ? 'Phương pháp nhận dạng' : 'Identification Method', vi ? 'Vòng kín Ziegler–Nichols (Ku, Tu)' : 'Closed-Loop Ultimate Gain (Ku, Tu)'],
          [vi ? 'Luật dò PID' : 'Tuning Rule', ruleLabel],
          [vi ? 'Độ lợi tới hạn (Ku)' : 'Ultimate Gain (Ku)', formatPidNum(data.ku, 4)],
          [vi ? 'Chu kỳ dao động tới hạn (Tu)' : 'Ultimate Period (Tu)', `${formatPidNum(data.tu, 3)} s`],
          [vi ? 'Chu kỳ ngắt PLC (Ts)' : 'PLC Sample Time (Ts)', `${formatPidNum(data.sampleTimeS, 3)} s`],
          [vi ? 'Dải đo PV / Điểm đặt SP' : 'PV Range / Setpoint SP', `${data.preset.pvMin}–${data.preset.pvMax} ${data.preset.unit}   |   SP = ${formatPidNum(data.stepSp, 2)} ${data.preset.unit}`],
        ];

  const colW = (CONTENT_W - 24) / 2;
  const rowH = 66;
  infoItems.forEach(([label, value], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const bx = PAD_X + col * (colW + 24);
    const by = y + row * (rowH + 12);
    drawRoundRect(ctx, bx, by, colW, rowH, 10, COLORS.surface, COLORS.borderLight, 1.5);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, bx + 18, by + 10);
    ctx.fillStyle = COLORS.navy;
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillText(value, bx + 18, by + 35);
  });
  y += Math.ceil(infoItems.length / 2) * (rowH + 12) + 18;

  // SECTION 2: Active PID Parameters (Multi-Vendor PLC Table)
  y = drawSectionHeading(
    ctx,
    y,
    vi ? '2. Bộ thông số PID áp dụng & Quy đổi chuẩn các hãng PLC' : '2. Active PID Parameters & Multi-Vendor PLC Formats'
  );

  const fmtCards = [
    {
      title: 'ISA STANDARD',
      sub: 'Siemens PID_Compact · Mitsubishi · Omron',
      vals: [
        `Kp = ${formatPidNum(data.activePid.kp, 4)}`,
        `Ti = ${formatPidNum(data.activePid.ti, 3)} s`,
        `Td = ${formatPidNum(data.activePid.td, 3)} s`,
      ],
      highlight: true,
    },
    {
      title: 'PARALLEL FORM',
      sub: 'Rockwell / Allen-Bradley · Codesys · MCU',
      vals: [
        `Kp = ${formatPidNum(data.activePid.kp, 4)}`,
        `Ki = ${formatPidNum(data.activePid.ki, 5)} /s`,
        `Kd = ${formatPidNum(data.activePid.kd, 4)} s`,
      ],
      highlight: false,
    },
    {
      title: 'TEMP CONTROLLER',
      sub: 'Omron E5CC · Autonics · Delta',
      vals: [
        `PB = ${formatPidNum(data.activePid.pbPercent, 2)} %`,
        `Reset = ${formatPidNum(data.activePid.resetRatePerMin, 2)} rep/m`,
        `Td = ${formatPidNum(data.activePid.td, 2)} s`,
      ],
      highlight: false,
    },
  ];

  const cardW = (CONTENT_W - 36) / 3;
  const cardH = 166;
  fmtCards.forEach((card, i) => {
    const cx = PAD_X + i * (cardW + 18);
    drawRoundRect(
      ctx,
      cx,
      y,
      cardW,
      cardH,
      12,
      card.highlight ? COLORS.accentBg : COLORS.surface,
      card.highlight ? COLORS.accent : COLORS.border,
      card.highlight ? 2.5 : 1.5
    );
    ctx.fillStyle = card.highlight ? COLORS.accent : COLORS.navy;
    ctx.font = `700 20px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(card.title, cx + 18, y + 14);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 15px ${FONT_SANS}`;
    ctx.fillText(card.sub, cx + 18, y + 40);

    ctx.fillStyle = COLORS.navy;
    ctx.font = `700 21px ${FONT_MONO}`;
    card.vals.forEach((v, viIdx) => {
      ctx.fillText(v, cx + 18, y + 72 + viIdx * 28);
    });
  });
  y += cardH + 28;

  // SECTION 3: Closed-Loop Step Response KPIs & High-Res Dual Charts
  y = drawSectionHeading(
    ctx,
    y,
    vi
      ? `3. Kết quả mô phỏng đáp ứng bậc thang vòng kín (Nhiễu tải: ${data.disturbancePct > 0 ? '+' : ''}${data.disturbancePct}% | Nhiễu đo: ${data.noisePct}%)`
      : `3. Closed-Loop Step & Disturbance Response (Disturbance: ${data.disturbancePct > 0 ? '+' : ''}${data.disturbancePct}% | Noise: ${data.noisePct}%)`
  );

  // 4 KPI Boxes
  const kpis: [string, string][] = [
    [vi ? 'Độ vọt lố (Overshoot)' : 'Overshoot', `${formatPidNum(data.stepSim.overshootPct, 2)} %`],
    [
      vi ? 'Thời gian lên (10→90%)' : 'Rise Time (10→90%)',
      data.stepSim.riseTimeS !== null ? `${formatPidNum(data.stepSim.riseTimeS, 2)} s` : '—',
    ],
    [
      vi ? 'Thời gian xác lập (±2%)' : 'Settling Time (±2%)',
      data.stepSim.settlingTimeS !== null ? `${formatPidNum(data.stepSim.settlingTimeS, 2)} s` : '—',
    ],
    [
      vi ? 'Sai số xác lập (Ess)' : 'Steady-State Error',
      `${formatPidNum(data.stepSim.steadyStateError, 3)} ${data.preset.unit}`,
    ],
  ];
  const kpiW = (CONTENT_W - 48) / 4;
  const kpiH = 82;
  kpis.forEach(([label, val], i) => {
    const kx = PAD_X + i * (kpiW + 16);
    drawRoundRect(ctx, kx, y, kpiW, kpiH, 10, COLORS.surface, COLORS.borderLight, 1.5);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `600 17px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, kx + 16, y + 12);
    ctx.fillStyle = COLORS.accent;
    ctx.font = `700 26px ${FONT_MONO}`;
    ctx.fillText(val, kx + 16, y + 40);
  });
  y += kpiH + 22;

  // Dual Charts (SP/PV + OP/P/I/D)
  drawDualTrendCharts(ctx, y, data.stepSim.points, {
    unit: data.preset.unit,
    pvMin: data.preset.pvMin,
    pvMax: data.preset.pvMax,
    showPidTerms: data.showPidTerms,
    titleTop: vi
      ? `Biểu đồ đáp ứng quá trình — Setpoint (SP) & Process Value (PV)`
      : `Closed-Loop Process Response — Setpoint (SP) & Process Value (PV)`,
    titleBottom: vi
      ? `Biểu đồ sóng ngõ ra bộ điều khiển — Output OP (0–100%) & Thành phần P / I / D`
      : `Controller Output Waveform — OP (0–100%) & P / I / D Components`,
    vi,
  });

  return canvas;
}

function renderPage2(data: PidReportData, totalPages: number): HTMLCanvasElement {
  const vi = data.lang === 'vi';
  const canvas = document.createElement('canvas');
  canvas.width = A4_W;
  canvas.height = A4_H;
  const ctx = canvas.getContext('2d')!;

  let y = drawHeaderAndFooter(ctx, data, 2, totalPages);

  // SECTION 4: Live Trend / Manual Feedback Waveform Capture
  const hasLive = data.liveSeries.length >= 2;
  y = drawSectionHeading(
    ctx,
    y,
    vi
      ? '4. Ảnh chụp sóng trực tiếp & Giả lập tín hiệu Feedback (Live Trend)'
      : '4. Live Oscilloscope & Simulated Feedback (PV) Waveform Capture'
  );

  if (hasLive) {
    const last = data.liveSeries[data.liveSeries.length - 1];
    const modeDesc = data.manualFeedback
      ? vi
        ? `Chế độ: Giả lập Feedback (PV) bằng thanh trượt tay   |   SP = ${formatPidNum(last.sp, 2)} ${data.preset.unit}   |   PV = ${formatPidNum(last.pv, 2)} ${data.preset.unit}   |   OP = ${formatPidNum(last.op, 1)}%`
        : `Mode: Manual Feedback (PV) Slider   |   SP = ${formatPidNum(last.sp, 2)} ${data.preset.unit}   |   PV = ${formatPidNum(last.pv, 2)} ${data.preset.unit}   |   OP = ${formatPidNum(last.op, 1)}%`
      : vi
        ? `Chế độ: Vòng kín thời gian thực   |   SP = ${formatPidNum(last.sp, 2)} ${data.preset.unit}   |   PV = ${formatPidNum(last.pv, 2)} ${data.preset.unit}   |   OP = ${formatPidNum(last.op, 1)}%`
        : `Mode: Real-Time Auto Closed-Loop   |   SP = ${formatPidNum(last.sp, 2)} ${data.preset.unit}   |   PV = ${formatPidNum(last.pv, 2)} ${data.preset.unit}   |   OP = ${formatPidNum(last.op, 1)}%`;

    drawRoundRect(ctx, PAD_X, y, CONTENT_W, 56, 10, COLORS.accentBg, COLORS.accent, 1.5);
    ctx.fillStyle = COLORS.navy;
    ctx.font = `600 20px ${FONT_MONO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(modeDesc, PAD_X + 20, y + 28);
    y += 74;

    y = drawDualTrendCharts(ctx, y, data.liveSeries, {
      unit: data.preset.unit,
      pvMin: data.preset.pvMin,
      pvMax: data.preset.pvMax,
      showPidTerms: data.showPidTerms,
      titleTop: vi
        ? 'Sóng trực tiếp — Setpoint (SP) & Tín hiệu Feedback (PV)'
        : 'Live Trend — Setpoint (SP) & Feedback Signal (PV)',
      titleBottom: vi
        ? 'Đáp ứng sóng ngõ ra thực tế — OP (0–100%) & Thành phần P / I / D'
        : 'Live Controller Output Response — OP (0–100%) & P / I / D',
      vi,
    });
  } else {
    drawRoundRect(ctx, PAD_X, y, CONTENT_W, 96, 12, COLORS.surface, COLORS.borderLight, 1.5);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 21px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      vi
        ? 'Chưa có mẫu sóng Live Trend được ghi nhận (mở tab "Sóng trực tiếp & Giả lập PV" để ghi sóng).'
        : 'No Live Trend samples recorded yet (open "Live Trend & Manual PV" mode to capture live waves).',
      PAD_X + 24,
      y + 48
    );
    y += 120;
  }

  // SECTION 5: PLC Structured Text (ST) Code Block
  y = drawSectionHeading(
    ctx,
    y,
    vi
      ? '5. Mã nguồn mẫu PLC Structured Text (ST — Anti-Windup & Lọc vi phân trên PV)'
      : '5. PLC Structured Text (ST) Implementation Snippet'
  );

  const codeLines = data.stCode.split('\n');
  const codeLineH = 30;
  const codeBoxH = codeLines.length * codeLineH + 44;
  drawRoundRect(ctx, PAD_X, y, CONTENT_W, codeBoxH, 12, '#0f172a', '#334155', 2);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = `500 19px ${FONT_MONO}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  codeLines.forEach((line, idx) => {
    ctx.fillStyle = line.trim().startsWith('//') ? '#94a3b8' : '#f8fafc';
    ctx.fillText(line, PAD_X + 26, y + 22 + idx * codeLineH);
  });
  y += codeBoxH + 34;

  // SECTION 6: Practical Recommendation & Commissioning Sign-off
  if (y + 220 < A4_H - 96) {
    y = drawSectionHeading(
      ctx,
      y,
      vi ? '6. Khuyến nghị kỹ thuật & Xác nhận nghiệm thu (FAT / SAT)' : '6. Engineering Notes & Commissioning Sign-Off'
    );

    drawRoundRect(ctx, PAD_X, y, CONTENT_W, 84, 10, COLORS.surface, COLORS.borderLight, 1.5);
    ctx.fillStyle = COLORS.slate;
    ctx.font = `600 20px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(vi ? data.preset.plcNoteVi : data.preset.plcNoteEn, PAD_X + 20, y + 18);
    ctx.fillStyle = COLORS.muted;
    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillText(
      vi
        ? 'Lưu ý: Kiểm tra giới hạn ngõ ra (0–100%), chiều tác động van/biến tần và bật chế độ Manual trước khi nạp thông số mới xuống PLC.'
        : 'Note: Verify output limits (0–100%), valve/VFD action direction, and switch loop to Manual before downloading new gains to PLC.',
      PAD_X + 20,
      y + 48
    );
    y += 104;

    // Sign-off boxes
    const signW = (CONTENT_W - 36) / 3;
    const signLabels = vi
      ? ['Kỹ sư lập trình PLC', 'Kiểm tra / Giám sát', 'Ngày nghiệm thu & Ghi chú']
      : ['Controls Engineer', 'Reviewed / Approved By', 'Commissioning Date & Remarks'];
    signLabels.forEach((lbl, i) => {
      const sx = PAD_X + i * (signW + 18);
      drawRoundRect(ctx, sx, y, signW, 118, 10, '#ffffff', COLORS.border, 1.5);
      ctx.fillStyle = COLORS.muted;
      ctx.font = `600 17px ${FONT_SANS}`;
      ctx.fillText(lbl, sx + 16, y + 14);
    });
  }

  return canvas;
}

async function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.93): Promise<Uint8Array> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  );
  if (!blob) throw new Error('Failed to encode report page to JPEG');
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

/**
 * Generates a complete 2-page A4 PDF Blob for the current PID Tuner state and waveforms.
 */
export async function generatePidReportPdfBlob(data: PidReportData): Promise<Blob> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore font readiness issues
    }
  }

  const totalPages = 2;
  const page1Canvas = renderPage1(data, totalPages);
  const page2Canvas = renderPage2(data, totalPages);

  const [jpg1, jpg2] = await Promise.all([
    canvasToJpegBytes(page1Canvas, 0.93),
    canvasToJpegBytes(page2Canvas, 0.93),
  ]);

  const pdfBytes = buildPdfFromJpegPages([
    { jpegBytes: jpg1, widthPx: A4_W, heightPx: A4_H },
    { jpegBytes: jpg2, widthPx: A4_W, heightPx: A4_H },
  ]);

  return new Blob([pdfBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
}
