// Standards-compliant client-side QR Code engine (8 content types, SVG/PNG, Round dots)

import QRCode from 'qrcode';

export type QrContentType =
  | 'link'
  | 'text'
  | 'wifi'
  | 'email'
  | 'phone'
  | 'sms'
  | 'vcard'
  | 'location';

export type QrEccLevel = 'L' | 'M' | 'Q' | 'H';
export type WifiSecurity = 'WPA' | 'WEP' | 'nopass';

export interface QrFieldsState {
  // Link
  url: string;
  // Text
  text: string;
  // Wi-Fi
  wifiSsid: string;
  wifiPassword: string;
  wifiSecurity: WifiSecurity;
  wifiHidden: boolean;
  // Email
  emailTo: string;
  emailSubject: string;
  emailBody: string;
  // Phone
  phone: string;
  // SMS
  smsPhone: string;
  smsMessage: string;
  // Contact (vCard 3.0)
  firstName: string;
  lastName: string;
  org: string;
  jobTitle: string;
  contactPhone: string;
  contactEmail: string;
  contactWebsite: string;
  // Location
  latitude: string;
  longitude: string;
}

export const DEFAULT_QR_FIELDS: QrFieldsState = {
  url: 'https://example.com',
  text: 'Everything runs in your browser.',
  wifiSsid: 'Home Wi-Fi',
  wifiPassword: '',
  wifiSecurity: 'WPA',
  wifiHidden: false,
  emailTo: '',
  emailSubject: '',
  emailBody: '',
  phone: '+84 912 345 678',
  smsPhone: '+84 912 345 678',
  smsMessage: '',
  firstName: 'An',
  lastName: 'Nguyen',
  org: '',
  jobTitle: '',
  contactPhone: '+84 912 345 678',
  contactEmail: '',
  contactWebsite: 'https://example.com',
  latitude: '21.0285',
  longitude: '105.8542',
};

function escapeWifiValue(str: string): string {
  return str.replace(/([\\;,:"])/g, '\\$1');
}

function cleanPhoneNumber(raw: string): string {
  return raw.replace(/[\s()-]/g, '');
}

export function buildQrPayload(type: QrContentType, f: QrFieldsState): string {
  switch (type) {
    case 'link':
      return f.url.trim() || 'https://example.com';

    case 'text':
      return f.text || ' ';

    case 'wifi': {
      const sec = f.wifiSecurity === 'nopass' ? 'nopass' : f.wifiSecurity;
      const ssid = escapeWifiValue(f.wifiSsid);
      const pass = sec === 'nopass' ? '' : escapeWifiValue(f.wifiPassword);
      const hidden = f.wifiHidden ? 'H:true;' : '';
      return `WIFI:T:${sec};S:${ssid};P:${pass};${hidden};`;
    }

    case 'email': {
      const to = f.emailTo.trim();
      const params: string[] = [];
      if (f.emailSubject.trim()) params.push(`subject=${encodeURIComponent(f.emailSubject.trim())}`);
      if (f.emailBody.trim()) params.push(`body=${encodeURIComponent(f.emailBody.trim())}`);
      return `mailto:${to}${params.length > 0 ? '?' + params.join('&') : ''}`;
    }

    case 'phone':
      return `tel:${cleanPhoneNumber(f.phone)}`;

    case 'sms':
      return `SMSTO:${cleanPhoneNumber(f.smsPhone)}:${f.smsMessage}`;

    case 'vcard': {
      const first = f.firstName.trim();
      const last = f.lastName.trim();
      const fullName = [first, last].filter(Boolean).join(' ') || 'Contact';
      const lines = ['BEGIN:VCARD', 'VERSION:3.0', `N:${last};${first};;;`, `FN:${fullName}`];
      if (f.org.trim()) lines.push(`ORG:${f.org.trim()}`);
      if (f.jobTitle.trim()) lines.push(`TITLE:${f.jobTitle.trim()}`);
      if (f.contactPhone.trim()) lines.push(`TEL;TYPE=CELL:${cleanPhoneNumber(f.contactPhone)}`);
      if (f.contactEmail.trim()) lines.push(`EMAIL:${f.contactEmail.trim()}`);
      if (f.contactWebsite.trim()) lines.push(`URL:${f.contactWebsite.trim()}`);
      lines.push('END:VCARD');
      return lines.join('\n');
    }

    case 'location': {
      const lat = f.latitude.trim() || '0';
      const lng = f.longitude.trim() || '0';
      return `geo:${lat},${lng}`;
    }
  }
}

export interface QrMatrixResult {
  version: number;
  size: number;
  data: Uint8Array;
  byteLength: number;
}

export function generateQrMatrix(
  payload: string,
  ecc: QrEccLevel
): { matrix: QrMatrixResult | null; error: string | null } {
  const safePayload = payload.length > 0 ? payload : ' ';
  try {
    const qr = QRCode.create(safePayload, { errorCorrectionLevel: ecc });
    const byteLength = new TextEncoder().encode(payload).length;
    return {
      matrix: {
        version: qr.version,
        size: qr.modules.size,
        data: qr.modules.data,
        byteLength,
      },
      error: null,
    };
  } catch (err) {
    return {
      matrix: null,
      error: err instanceof Error ? err.message : 'Payload exceeds QR capacity',
    };
  }
}

export interface QrRenderOptions {
  fgColor: string;
  bgColor: string;
  quietZone: number;
  pxPerModule: number;
  roundDots: boolean;
  title?: string;
  includeTitle?: boolean;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export interface QrLayoutMetrics {
  totalWidthModules: number;
  totalHeightModules: number;
  qrOffsetYModules: number;
  titleFontModules: number;
  titleCenterYModules: number;
  hasTitle: boolean;
  cleanTitle: string;
  pixelWidth: number;
  pixelHeight: number;
}

export function computeQrLayoutMetrics(
  size: number,
  options: QrRenderOptions
): QrLayoutMetrics {
  const { quietZone, pxPerModule, includeTitle } = options;
  const cleanTitle = (options.title ?? '').trim();
  const hasTitle = Boolean(includeTitle && cleanTitle.length > 0);
  const totalWidthModules = size + quietZone * 2;

  if (!hasTitle) {
    return {
      totalWidthModules,
      totalHeightModules: totalWidthModules,
      qrOffsetYModules: 0,
      titleFontModules: 0,
      titleCenterYModules: 0,
      hasTitle: false,
      cleanTitle,
      pixelWidth: Math.round(totalWidthModules * pxPerModule),
      pixelHeight: Math.round(totalWidthModules * pxPerModule),
    };
  }

  // Scale font proportionally to QR width and shrink smoothly for longer titles
  const maxTextWidth = Math.max(8, totalWidthModules - 2.4);
  const estCharWidthRatio = 0.62;
  const idealFont = totalWidthModules * 0.085;
  const maxFitFont = maxTextWidth / Math.max(1, cleanTitle.length * estCharWidthRatio);
  const titleFontModules = Math.max(1.2, Math.min(idealFont, maxFitFont));

  const topPadding = Math.max(1.6, quietZone * 0.45);
  // Extra height above the QR quiet zone so title breathes comfortably without touching QR modules
  const extraBand = Math.max(3.4, titleFontModules * 1.65 + topPadding * 0.6);
  const qrOffsetYModules = extraBand;
  const totalHeightModules = totalWidthModules + extraBand;
  const titleCenterYModules = (extraBand + Math.min(quietZone, 2.2) * 0.65) / 2 + 0.35;

  return {
    totalWidthModules,
    totalHeightModules,
    qrOffsetYModules,
    titleFontModules,
    titleCenterYModules,
    hasTitle: true,
    cleanTitle,
    pixelWidth: Math.round(totalWidthModules * pxPerModule),
    pixelHeight: Math.round(totalHeightModules * pxPerModule),
  };
}

function isInsideFinderPattern(row: number, col: number, size: number): boolean {
  const topLeft = row < 7 && col < 7;
  const topRight = row < 7 && col >= size - 7;
  const bottomLeft = row >= size - 7 && col < 7;
  return topLeft || topRight || bottomLeft;
}

export function normalizeHexColor(val: string, fallback: string): string {
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

/** Generate a crisp standalone SVG string (supports classic square, rounded dots, and optional top Title) */
export function buildQrSvgString(matrix: QrMatrixResult, options: QrRenderOptions): string {
  const { size, data } = matrix;
  const { quietZone, roundDots } = options;
  const fg = normalizeHexColor(options.fgColor, '#111111');
  const bg = normalizeHexColor(options.bgColor, '#ffffff');
  const layout = computeQrLayoutMetrics(size, options);
  const offsetY = layout.qrOffsetYModules;

  const shapes: string[] = [];

  if (layout.hasTitle) {
    shapes.push(
      `<text x="${layout.totalWidthModules / 2}" y="${layout.titleCenterYModules.toFixed(
        2
      )}" text-anchor="middle" dominant-baseline="central" font-family="'Be Vietnam Pro', 'Segoe UI', system-ui, -apple-system, sans-serif" font-weight="700" font-size="${layout.titleFontModules.toFixed(
        3
      )}" letter-spacing="0.03em" fill="${fg}">${escapeXml(layout.cleanTitle)}</text>`
    );
  }

  if (!roundDots) {
    // Merge horizontal runs per row for ultra-clean, crisp, compact SVG
    const pathParts: string[] = [];
    for (let r = 0; r < size; r++) {
      let c = 0;
      while (c < size) {
        if (data[r * size + c]) {
          const start = c;
          while (c < size && data[r * size + c]) c++;
          const runLen = c - start;
          const x = quietZone + start;
          const y = offsetY + quietZone + r;
          pathParts.push(`M${x} ${y}h${runLen}v1h-${runLen}z`);
        } else {
          c++;
        }
      }
    }
    shapes.push(`<path d="${pathParts.join('')}" fill="${fg}" />`);
  } else {
    // Sleek rounded finder eyes (3 corners) for fast, reliable scanning
    const finderOrigins = [
      { x: quietZone, y: offsetY + quietZone },
      { x: quietZone + size - 7, y: offsetY + quietZone },
      { x: quietZone, y: offsetY + quietZone + size - 7 },
    ];
    for (const o of finderOrigins) {
      shapes.push(
        `<rect x="${o.x + 0.5}" y="${o.y + 0.5}" width="6" height="6" rx="1.6" ry="1.6" fill="none" stroke="${fg}" stroke-width="1" />`
      );
      shapes.push(
        `<rect x="${o.x + 2}" y="${o.y + 2}" width="3" height="3" rx="0.9" ry="0.9" fill="${fg}" />`
      );
    }

    // Circular data modules outside the 3 finder patterns
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!data[r * size + c]) continue;
        if (isInsideFinderPattern(r, c, size)) continue;
        const cx = quietZone + c + 0.5;
        const cy = offsetY + quietZone + r + 0.5;
        shapes.push(`<circle cx="${cx}" cy="${cy}" r="0.44" fill="${fg}" />`);
      }
    }
  }

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${layout.totalWidthModules} ${layout.totalHeightModules.toFixed(
      2
    )}" width="${layout.pixelWidth}" height="${layout.pixelHeight}" shape-rendering="${
      roundDots ? 'geometricPrecision' : 'crispEdges'
    }">`,
    `<rect width="${layout.totalWidthModules}" height="${layout.totalHeightModules.toFixed(
      2
    )}" fill="${bg}" />`,
    ...shapes,
    `</svg>`,
  ].join('');
}

/** Render QR matrix directly onto an offscreen Canvas and return a PNG Blob at exact pixel resolution */
export function renderQrToPngBlob(
  matrix: QrMatrixResult,
  options: QrRenderOptions
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const { size, data } = matrix;
    const { quietZone, pxPerModule, roundDots } = options;
    const fg = normalizeHexColor(options.fgColor, '#111111');
    const bg = normalizeHexColor(options.bgColor, '#ffffff');
    const layout = computeQrLayoutMetrics(size, options);
    const offsetY = layout.qrOffsetYModules;

    const canvas = document.createElement('canvas');
    canvas.width = layout.pixelWidth;
    canvas.height = layout.pixelHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }

    // Fill background
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, layout.pixelWidth, layout.pixelHeight);

    // Draw top Title if enabled
    if (layout.hasTitle) {
      let fontPx = layout.titleFontModules * pxPerModule;
      const fontFamily = '"Be Vietnam Pro", "Segoe UI", system-ui, -apple-system, sans-serif';
      ctx.font = `700 ${fontPx}px ${fontFamily}`;
      const maxWidthPx = layout.pixelWidth - Math.max(24, pxPerModule * 2);
      const measured = ctx.measureText(layout.cleanTitle).width;
      if (measured > maxWidthPx && measured > 0) {
        fontPx = fontPx * (maxWidthPx / measured);
        ctx.font = `700 ${fontPx}px ${fontFamily}`;
      }
      ctx.fillStyle = fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        layout.cleanTitle,
        layout.pixelWidth / 2,
        layout.titleCenterYModules * pxPerModule
      );
    }

    ctx.fillStyle = fg;

    if (!roundDots) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (data[r * size + c]) {
            ctx.fillRect(
              (quietZone + c) * pxPerModule,
              (offsetY + quietZone + r) * pxPerModule,
              pxPerModule,
              pxPerModule
            );
          }
        }
      }
    } else {
      const drawRoundedRect = (
        x: number,
        y: number,
        w: number,
        h: number,
        rad: number
      ) => {
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, rad);
      };

      const finderOrigins = [
        { x: quietZone, y: offsetY + quietZone },
        { x: quietZone + size - 7, y: offsetY + quietZone },
        { x: quietZone, y: offsetY + quietZone + size - 7 },
      ];

      ctx.strokeStyle = fg;
      ctx.lineWidth = pxPerModule;
      for (const o of finderOrigins) {
        drawRoundedRect(
          (o.x + 0.5) * pxPerModule,
          (o.y + 0.5) * pxPerModule,
          6 * pxPerModule,
          6 * pxPerModule,
          1.6 * pxPerModule
        );
        ctx.stroke();

        drawRoundedRect(
          (o.x + 2) * pxPerModule,
          (o.y + 2) * pxPerModule,
          3 * pxPerModule,
          3 * pxPerModule,
          0.9 * pxPerModule
        );
        ctx.fill();
      }

      const radius = 0.44 * pxPerModule;
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!data[r * size + c]) continue;
          if (isInsideFinderPattern(r, c, size)) continue;
          const cx = (quietZone + c + 0.5) * pxPerModule;
          const cy = (offsetY + quietZone + r + 0.5) * pxPerModule;
          ctx.beginPath();
          ctx.arc(cx, cy, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to generate PNG blob'));
    }, 'image/png');
  });
}
