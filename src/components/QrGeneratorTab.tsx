import React, { useMemo, useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Image as ImageIcon,
  ShieldCheck,
  ArrowLeftRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import {
  DEFAULT_QR_FIELDS,
  buildQrPayload,
  buildQrSvgString,
  computeQrLayoutMetrics,
  generateQrMatrix,
  normalizeHexColor,
  renderQrToPngBlob,
  type QrContentType,
  type QrEccLevel,
  type QrFieldsState,
  type WifiSecurity,
} from '../utils/qrGenerator';
import { useI18n } from '../i18n/I18nContext';
import './QrGeneratorTab.css';

const FG_PRESETS = ['#111111', '#0f172a', '#1d4ed8', '#b45309', '#15803d', '#be123c'];

export const QrGeneratorTab: React.FC = () => {
  const { lang } = useI18n();
  const vi = lang === 'vi';

  const [contentType, setContentType] = useState<QrContentType>('link');
  const [fields, setFields] = useState<QrFieldsState>(DEFAULT_QR_FIELDS);
  const [showWifiPass, setShowWifiPass] = useState<boolean>(false);

  // Title above QR code + option to include in exported image
  const [qrTitle, setQrTitle] = useState<string>('');
  const [includeTitleInExport, setIncludeTitleInExport] = useState<boolean>(true);

  // Style options (matching jellykit.site/tools/qr-generator/)
  const [ecc, setEcc] = useState<QrEccLevel>('M');
  const [fgColor, setFgColor] = useState<string>('#111111');
  const [bgColor, setBgColor] = useState<string>('#FFFFFF');
  const [quietZone, setQuietZone] = useState<number>(4);
  const [pxPerModule, setPxPerModule] = useState<number>(16);
  const [roundDots, setRoundDots] = useState<boolean>(false);

  const [copiedState, setCopiedState] = useState<'content' | 'png' | null>(null);

  const updateField = <K extends keyof QrFieldsState>(key: K, value: QrFieldsState[K]) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const payload = useMemo(() => buildQrPayload(contentType, fields), [contentType, fields]);

  const { matrix, error } = useMemo(() => generateQrMatrix(payload, ecc), [payload, ecc]);

  const renderOptions = useMemo(
    () => ({
      fgColor,
      bgColor,
      quietZone,
      pxPerModule,
      roundDots,
      title: qrTitle,
      includeTitle: includeTitleInExport,
    }),
    [fgColor, bgColor, quietZone, pxPerModule, roundDots, qrTitle, includeTitleInExport]
  );

  const layoutMetrics = useMemo(() => {
    if (!matrix) return null;
    return computeQrLayoutMetrics(matrix.size, renderOptions);
  }, [matrix, renderOptions]);

  const svgString = useMemo(() => {
    if (!matrix) return '';
    return buildQrSvgString(matrix, renderOptions);
  }, [matrix, renderOptions]);

  const outputPixelSizeLabel = layoutMetrics
    ? layoutMetrics.pixelWidth === layoutMetrics.pixelHeight
      ? `${layoutMetrics.pixelWidth}px`
      : `${layoutMetrics.pixelWidth}×${layoutMetrics.pixelHeight}px`
    : '0px';

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadSvg = () => {
    if (!svgString) return;
    const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    triggerDownload(blob, `qr-${contentType}.svg`);
  };

  const handleDownloadPng = async () => {
    if (!matrix || !layoutMetrics) return;
    try {
      const blob = await renderQrToPngBlob(matrix, renderOptions);
      triggerDownload(
        blob,
        `qr-${contentType}-${layoutMetrics.pixelWidth}x${layoutMetrics.pixelHeight}.png`
      );
    } catch {
      // ignore
    }
  };

  const handleCopyContent = async () => {
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedState('content');
      setTimeout(() => setCopiedState(null), 1500);
    } catch {
      // ignore
    }
  };

  const handleCopyPng = async () => {
    if (!matrix || typeof ClipboardItem === 'undefined') return;
    try {
      const blob = await renderQrToPngBlob(matrix, renderOptions);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setCopiedState('png');
      setTimeout(() => setCopiedState(null), 1500);
    } catch {
      // fallback: download if browser restricts image clipboard
      handleDownloadPng();
    }
  };

  const handleSwapColors = () => {
    const f = normalizeHexColor(fgColor, '#111111');
    const b = normalizeHexColor(bgColor, '#FFFFFF');
    setFgColor(b);
    setBgColor(f);
  };

  const contentTypes: { id: QrContentType; label: string }[] = [
    { id: 'link', label: vi ? 'Liên kết (URL)' : 'Link' },
    { id: 'text', label: vi ? 'Văn bản (Text)' : 'Text' },
    { id: 'wifi', label: 'Wi-Fi' },
    { id: 'email', label: 'Email' },
    { id: 'phone', label: vi ? 'Điện thoại (Phone)' : 'Phone' },
    { id: 'sms', label: 'SMS' },
    { id: 'vcard', label: vi ? 'Danh bạ (Contact / vCard)' : 'Contact (vCard)' },
    { id: 'location', label: vi ? 'Vị trí (Location)' : 'Location' },
  ];

  return (
    <div className="qr-tab">
      {/* Top Action & Export Bar */}
      <div className="card qr-action-bar">
        <div className="qr-title-wrap">
          <h2>{vi ? 'Tạo mã QR Code' : 'QR Code Generator'}</h2>
          <span className="qr-local-pill">
            <ShieldCheck size={13} />
            <span>{vi ? 'Chạy cục bộ' : 'Local'}</span>
          </span>
        </div>

        <div className="qr-actions-right">
          <button
            type="button"
            className="icon-btn"
            onClick={handleCopyContent}
            data-testid="qr-copy-content"
          >
            {copiedState === 'content' ? <Check size={15} /> : <Copy size={15} />}
            <span>
              {copiedState === 'content'
                ? vi
                  ? 'Đã chép'
                  : 'Copied'
                : vi
                  ? 'Chép nội dung'
                  : 'Copy content'}
            </span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={handleCopyPng}
            disabled={!matrix}
            title={vi ? 'Sao chép ảnh PNG vào clipboard' : 'Copy PNG image to clipboard'}
          >
            {copiedState === 'png' ? <Check size={15} /> : <ImageIcon size={15} />}
            <span>{copiedState === 'png' ? (vi ? 'Đã chép ảnh' : 'Copied PNG') : 'Copy PNG'}</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={handleDownloadSvg}
            disabled={!matrix}
            data-testid="qr-download-svg"
          >
            <Download size={15} />
            <span>SVG</span>
          </button>

          <button
            type="button"
            className="primary-btn"
            onClick={handleDownloadPng}
            disabled={!matrix}
            data-testid="qr-download-png"
          >
            <Download size={15} />
            <span>PNG</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workspace */}
      <div className="qr-workspace">
        {/* Left: Title Input + Live QR Preview + Payload Caption + Status Bar */}
        <div className="card qr-preview-stage">
          <div className="qr-canvas-holder">
            {/* Title Input directly above the QR image */}
            <div className="qr-title-bar">
              <div className="qr-title-input-wrap">
                <input
                  type="text"
                  className="qr-title-input"
                  value={qrTitle}
                  onChange={(e) => setQrTitle(e.target.value)}
                  placeholder={
                    vi
                      ? 'Nhập tiêu đề phía trên QR (vd: CONNECT WIFI HERE)'
                      : 'Enter QR title above image (e.g. CONNECT WIFI HERE)'
                  }
                  aria-label={vi ? 'Tiêu đề phía trên mã QR' : 'QR code title'}
                  data-testid="qr-title-input"
                />
                {qrTitle && (
                  <button
                    type="button"
                    className="icon-btn"
                    style={{ padding: '7px 10px', fontSize: 12 }}
                    onClick={() => setQrTitle('')}
                    title={vi ? 'Xóa tiêu đề' : 'Clear title'}
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="qr-title-options-row">
                <label className="qr-checkbox-label" style={{ fontSize: 12.5 }}>
                  <input
                    type="checkbox"
                    checked={includeTitleInExport}
                    onChange={(e) => setIncludeTitleInExport(e.target.checked)}
                    data-testid="qr-include-title"
                  />
                  <span>
                    {vi
                      ? 'Kèm Title khi xuất hình (SVG / PNG)'
                      : 'Include title in exported image (SVG / PNG)'}
                  </span>
                </label>

                <button
                  type="button"
                  className="preset-chip"
                  onClick={() =>
                    setQrTitle(
                      contentType === 'wifi'
                        ? 'CONNECT WIFI HERE'
                        : contentType === 'vcard'
                          ? 'SCAN TO SAVE CONTACT'
                          : 'SCAN ME'
                    )
                  }
                >
                  {vi ? 'Mẫu tiêu đề' : 'Sample title'}
                </button>
              </div>
            </div>

            {error || !matrix ? (
              <div className="qr-error-box">
                {vi
                  ? `Không thể tạo mã QR: ${error || 'Nội dung quá dài'}`
                  : `Cannot generate QR code: ${error || 'Payload too long'}`}
              </div>
            ) : (
              <>
                <div
                  className="qr-card-frame"
                  style={{ background: normalizeHexColor(bgColor, '#ffffff') }}
                  role="img"
                  aria-label={`QR code for ${payload}`}
                  data-testid="qr-preview"
                >
                  <div
                    className="qr-svg-wrap"
                    dangerouslySetInnerHTML={{ __html: svgString }}
                  />
                </div>

                <div className="qr-payload-caption" data-testid="qr-payload">
                  {payload}
                </div>
              </>
            )}
          </div>

          <div className="qr-status-bar">
            <div className="qr-metrics" data-testid="qr-metrics">
              <span className="qr-live-dot" />
              {matrix ? (
                <span>
                  Version {matrix.version} · {matrix.size}×{matrix.size}{' '}
                  {vi ? 'module' : 'modules'} · {matrix.byteLength} bytes
                </span>
              ) : (
                <span>—</span>
              )}
            </div>
            <span>
              {vi
                ? 'Chạy hoàn toàn trên trình duyệt · không tải dữ liệu lên máy chủ'
                : 'Runs in this browser · nothing uploaded'}
            </span>
          </div>
        </div>

        {/* Right: Content & Style Configuration Panels */}
        <div className="qr-config-col">
          {/* CONTENT PANEL */}
          <div className="card qr-panel">
            <div className="qr-panel-heading">
              <span>{vi ? 'Nội dung (Content)' : 'Content'}</span>
            </div>

            <div className="qr-field">
              <label className="qr-label" htmlFor="qr-type-select">
                {vi ? 'Loại nội dung' : 'Type'}
              </label>
              <select
                id="qr-type-select"
                className="qr-select"
                value={contentType}
                onChange={(e) => setContentType(e.target.value as QrContentType)}
              >
                {contentTypes.map((ct) => (
                  <option key={ct.id} value={ct.id}>
                    {ct.label}
                  </option>
                ))}
              </select>
            </div>

            {contentType === 'link' && (
              <div className="qr-field">
                <label className="qr-label" htmlFor="qr-url">
                  URL
                </label>
                <input
                  id="qr-url"
                  type="url"
                  className="qr-input mono"
                  value={fields.url}
                  onChange={(e) => updateField('url', e.target.value)}
                  placeholder="https://example.com"
                />
              </div>
            )}

            {contentType === 'text' && (
              <div className="qr-field">
                <label className="qr-label" htmlFor="qr-text">
                  {vi ? 'Văn bản' : 'Text'}
                </label>
                <textarea
                  id="qr-text"
                  className="qr-textarea"
                  value={fields.text}
                  onChange={(e) => updateField('text', e.target.value)}
                  placeholder={vi ? 'Nhập nội dung văn bản...' : 'Enter text content...'}
                />
              </div>
            )}

            {contentType === 'wifi' && (
              <>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-wifi-ssid">
                    {vi ? 'Tên mạng (SSID)' : 'Network name (SSID)'}
                  </label>
                  <input
                    id="qr-wifi-ssid"
                    type="text"
                    className="qr-input"
                    value={fields.wifiSsid}
                    onChange={(e) => updateField('wifiSsid', e.target.value)}
                    placeholder="Home Wi-Fi"
                  />
                </div>

                {fields.wifiSecurity !== 'nopass' && (
                  <div className="qr-field">
                    <label className="qr-label" htmlFor="qr-wifi-pass">
                      {vi ? 'Mật khẩu' : 'Password'}
                    </label>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        id="qr-wifi-pass"
                        type={showWifiPass ? 'text' : 'password'}
                        className="qr-input mono"
                        value={fields.wifiPassword}
                        onChange={(e) => updateField('wifiPassword', e.target.value)}
                        placeholder={vi ? 'Mật khẩu Wi-Fi' : 'Wi-Fi password'}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setShowWifiPass((v) => !v)}
                        title={vi ? 'Hiện / ẩn mật khẩu' : 'Show / hide password'}
                      >
                        {showWifiPass ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </div>
                )}

                <div className="qr-field">
                  <span className="qr-label">{vi ? 'Bảo mật' : 'Security'}</span>
                  <div className="qr-segmented cols-3" role="radiogroup">
                    {(
                      [
                        { id: 'WPA', label: 'WPA' },
                        { id: 'WEP', label: 'WEP' },
                        { id: 'nopass', label: vi ? 'Mở (Open)' : 'Open' },
                      ] as { id: WifiSecurity; label: string }[]
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        role="radio"
                        aria-checked={fields.wifiSecurity === s.id}
                        className={`qr-seg-btn${fields.wifiSecurity === s.id ? ' active' : ''}`}
                        onClick={() => updateField('wifiSecurity', s.id)}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="qr-checkbox-label">
                  <input
                    type="checkbox"
                    checked={fields.wifiHidden}
                    onChange={(e) => updateField('wifiHidden', e.target.checked)}
                  />
                  <span>{vi ? 'Mạng ẩn (Hidden network)' : 'Hidden network'}</span>
                </label>
              </>
            )}

            {contentType === 'email' && (
              <>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-email-to">
                    {vi ? 'Người nhận (To)' : 'To'}
                  </label>
                  <input
                    id="qr-email-to"
                    type="email"
                    className="qr-input"
                    value={fields.emailTo}
                    onChange={(e) => updateField('emailTo', e.target.value)}
                    placeholder="name@example.com"
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-email-sub">
                    {vi ? 'Tiêu đề (Subject)' : 'Subject'}
                  </label>
                  <input
                    id="qr-email-sub"
                    type="text"
                    className="qr-input"
                    value={fields.emailSubject}
                    onChange={(e) => updateField('emailSubject', e.target.value)}
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-email-body">
                    {vi ? 'Nội dung (Message)' : 'Message'}
                  </label>
                  <textarea
                    id="qr-email-body"
                    className="qr-textarea"
                    value={fields.emailBody}
                    onChange={(e) => updateField('emailBody', e.target.value)}
                  />
                </div>
              </>
            )}

            {contentType === 'phone' && (
              <div className="qr-field">
                <label className="qr-label" htmlFor="qr-phone">
                  {vi ? 'Số điện thoại' : 'Phone number'}
                </label>
                <input
                  id="qr-phone"
                  type="tel"
                  className="qr-input mono"
                  value={fields.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+84 912 345 678"
                />
              </div>
            )}

            {contentType === 'sms' && (
              <>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-sms-phone">
                    {vi ? 'Số điện thoại' : 'Phone number'}
                  </label>
                  <input
                    id="qr-sms-phone"
                    type="tel"
                    className="qr-input mono"
                    value={fields.smsPhone}
                    onChange={(e) => updateField('smsPhone', e.target.value)}
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-sms-msg">
                    {vi ? 'Nội dung tin nhắn' : 'Message'}
                  </label>
                  <textarea
                    id="qr-sms-msg"
                    className="qr-textarea"
                    value={fields.smsMessage}
                    onChange={(e) => updateField('smsMessage', e.target.value)}
                  />
                </div>
              </>
            )}

            {contentType === 'vcard' && (
              <>
                <div className="qr-field-row">
                  <div className="qr-field">
                    <label className="qr-label" htmlFor="qr-vc-first">
                      {vi ? 'Tên' : 'First name'}
                    </label>
                    <input
                      id="qr-vc-first"
                      type="text"
                      className="qr-input"
                      value={fields.firstName}
                      onChange={(e) => updateField('firstName', e.target.value)}
                    />
                  </div>
                  <div className="qr-field">
                    <label className="qr-label" htmlFor="qr-vc-last">
                      {vi ? 'Họ' : 'Last name'}
                    </label>
                    <input
                      id="qr-vc-last"
                      type="text"
                      className="qr-input"
                      value={fields.lastName}
                      onChange={(e) => updateField('lastName', e.target.value)}
                    />
                  </div>
                </div>
                <div className="qr-field-row">
                  <div className="qr-field">
                    <label className="qr-label" htmlFor="qr-vc-org">
                      {vi ? 'Công ty / Tổ chức' : 'Organization'}
                    </label>
                    <input
                      id="qr-vc-org"
                      type="text"
                      className="qr-input"
                      value={fields.org}
                      onChange={(e) => updateField('org', e.target.value)}
                    />
                  </div>
                  <div className="qr-field">
                    <label className="qr-label" htmlFor="qr-vc-title">
                      {vi ? 'Chức danh' : 'Job title'}
                    </label>
                    <input
                      id="qr-vc-title"
                      type="text"
                      className="qr-input"
                      value={fields.jobTitle}
                      onChange={(e) => updateField('jobTitle', e.target.value)}
                    />
                  </div>
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-vc-phone">
                    {vi ? 'Số điện thoại' : 'Phone'}
                  </label>
                  <input
                    id="qr-vc-phone"
                    type="tel"
                    className="qr-input mono"
                    value={fields.contactPhone}
                    onChange={(e) => updateField('contactPhone', e.target.value)}
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-vc-email">
                    Email
                  </label>
                  <input
                    id="qr-vc-email"
                    type="email"
                    className="qr-input"
                    value={fields.contactEmail}
                    onChange={(e) => updateField('contactEmail', e.target.value)}
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-vc-web">
                    Website
                  </label>
                  <input
                    id="qr-vc-web"
                    type="url"
                    className="qr-input mono"
                    value={fields.contactWebsite}
                    onChange={(e) => updateField('contactWebsite', e.target.value)}
                  />
                </div>
              </>
            )}

            {contentType === 'location' && (
              <div className="qr-field-row">
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-lat">
                    {vi ? 'Vĩ độ (Latitude)' : 'Latitude'}
                  </label>
                  <input
                    id="qr-lat"
                    type="text"
                    inputMode="decimal"
                    className="qr-input mono"
                    value={fields.latitude}
                    onChange={(e) => updateField('latitude', e.target.value)}
                  />
                </div>
                <div className="qr-field">
                  <label className="qr-label" htmlFor="qr-lng">
                    {vi ? 'Kinh độ (Longitude)' : 'Longitude'}
                  </label>
                  <input
                    id="qr-lng"
                    type="text"
                    inputMode="decimal"
                    className="qr-input mono"
                    value={fields.longitude}
                    onChange={(e) => updateField('longitude', e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          {/* STYLE PANEL */}
          <div className="card qr-panel">
            <div className="qr-panel-heading">
              <span>{vi ? 'Kiểu hiển thị (Style)' : 'Style'}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ padding: '3px 8px', fontSize: 11.5 }}
                onClick={handleSwapColors}
                title={vi ? 'Đảo màu tiền cảnh và màu nền' : 'Swap foreground and background colors'}
              >
                <ArrowLeftRight size={12} />
                <span>{vi ? 'Đảo màu' : 'Swap colors'}</span>
              </button>
            </div>

            {/* Error Correction */}
            <div className="qr-field">
              <span className="qr-label">
                {vi ? 'Mức sửa lỗi (Error correction)' : 'Error correction'}
              </span>
              <div className="qr-segmented" role="radiogroup" aria-label="Error correction">
                {(['L', 'M', 'Q', 'H'] as QrEccLevel[]).map((lv) => (
                  <button
                    key={lv}
                    type="button"
                    role="radio"
                    aria-checked={ecc === lv}
                    className={`qr-seg-btn${ecc === lv ? ' active' : ''}`}
                    onClick={() => setEcc(lv)}
                  >
                    {lv}
                  </button>
                ))}
              </div>
              <span className="qr-helper">
                {vi
                  ? 'Mức cao chịu hư hại/che khuất tốt hơn nhưng mật độ mã sẽ dày hơn.'
                  : 'Higher survives damage and logos, but makes a denser code.'}
              </span>
            </div>

            {/* Foreground & Background Colors */}
            <div className="qr-field-row">
              <div className="qr-field">
                <label className="qr-label" htmlFor="qr-fg-hex">
                  {vi ? 'Màu mã (Foreground)' : 'Foreground color'}
                </label>
                <div className="qr-color-row">
                  <input
                    type="color"
                    className="qr-color-swatch"
                    value={normalizeHexColor(fgColor, '#111111')}
                    onChange={(e) => setFgColor(e.target.value)}
                    aria-label={vi ? 'Chọn màu mã' : 'Foreground color picker'}
                  />
                  <input
                    id="qr-fg-hex"
                    type="text"
                    className="qr-input mono"
                    value={fgColor}
                    onChange={(e) => setFgColor(e.target.value)}
                    aria-label="Foreground hex value"
                  />
                </div>
              </div>

              <div className="qr-field">
                <label className="qr-label" htmlFor="qr-bg-hex">
                  {vi ? 'Màu nền (Background)' : 'Background color'}
                </label>
                <div className="qr-color-row">
                  <input
                    type="color"
                    className="qr-color-swatch"
                    value={normalizeHexColor(bgColor, '#ffffff')}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label={vi ? 'Chọn màu nền' : 'Background color picker'}
                  />
                  <input
                    id="qr-bg-hex"
                    type="text"
                    className="qr-input mono"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    aria-label="Background hex value"
                  />
                </div>
              </div>
            </div>

            <div className="qr-color-presets">
              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 600 }}>
                {vi ? 'Màu nhanh:' : 'Presets:'}
              </span>
              {FG_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="qr-swatch-dot"
                  style={{ background: c }}
                  onClick={() => setFgColor(c)}
                  title={c}
                  aria-label={`Set foreground color ${c}`}
                />
              ))}
            </div>

            {/* Quiet Zone Slider */}
            <div className="qr-field">
              <label className="qr-label" htmlFor="qr-quiet-zone">
                <span>{vi ? 'Viền trắng (Quiet zone)' : 'Quiet zone'}</span>
                <span className="mono">
                  {quietZone} {vi ? 'module' : 'modules'}
                </span>
              </label>
              <input
                id="qr-quiet-zone"
                type="range"
                className="qr-range"
                min={0}
                max={10}
                step={1}
                value={quietZone}
                onChange={(e) => setQuietZone(Number(e.target.value))}
              />
            </div>

            {/* PNG Size Slider */}
            <div className="qr-field">
              <label className="qr-label" htmlFor="qr-png-size">
                <span>{vi ? 'Kích thước ảnh PNG' : 'PNG size'}</span>
                <span className="mono" data-testid="qr-png-dim">
                  {outputPixelSizeLabel}
                </span>
              </label>
              <input
                id="qr-png-size"
                type="range"
                className="qr-range"
                min={4}
                max={40}
                step={1}
                value={pxPerModule}
                onChange={(e) => setPxPerModule(Number(e.target.value))}
              />
            </div>

            {/* Round Dots Checkbox */}
            <label className="qr-checkbox-label">
              <input
                type="checkbox"
                checked={roundDots}
                onChange={(e) => setRoundDots(e.target.checked)}
                data-testid="qr-round-dots"
              />
              <span>{vi ? 'Bo tròn chấm mã (Round dots)' : 'Round dots'}</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
