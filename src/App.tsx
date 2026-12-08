import React, { useEffect, useState } from 'react';
import {
  Calculator,
  Binary,
  GraduationCap,
  Sun,
  Moon,
  Grid2x2,
  ArrowLeftRight,
  QrCode,
} from 'lucide-react';
import { I18nProvider, useI18n } from './i18n/I18nContext';
import { SorobanTab } from './components/SorobanTab';
import { PracticeTab } from './components/PracticeTab';
import { Win11CalculatorTab } from './components/Win11CalculatorTab';
import { BitInspectorTab } from './components/BitInspectorTab';
import { ConverterTab } from './components/ConverterTab';
import { QrGeneratorTab } from './components/QrGeneratorTab';

type AppTab = 'soroban' | 'practice' | 'calculator' | 'bits' | 'converter' | 'qr';

const AppContent: React.FC = () => {
  const { lang, setLang } = useI18n();
  const [activeTab, setActiveTab] = useState<AppTab>('soroban');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('gbcalc-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage issues
    }
    return 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('gbcalc-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const navItems: { id: AppTab; label: string; icon: React.ReactNode }[] = [
    {
      id: 'soroban',
      label: lang === 'vi' ? 'Bàn tính Soroban' : 'Soroban Abacus',
      icon: <Grid2x2 size={16} />,
    },
    {
      id: 'practice',
      label: lang === 'vi' ? 'Bài tập Soroban' : 'Soroban Practice',
      icon: <GraduationCap size={16} />,
    },
    {
      id: 'calculator',
      label: 'Win11 Calculator',
      icon: <Calculator size={16} />,
    },
    {
      id: 'bits',
      label: 'Bit Inspector',
      icon: <Binary size={16} />,
    },
    {
      id: 'converter',
      label: lang === 'vi' ? 'Converter' : 'Converter',
      icon: <ArrowLeftRight size={16} />,
    },
    {
      id: 'qr',
      label: 'QR Code',
      icon: <QrCode size={16} />,
    },
  ];

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-logo" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="2" y="3" width="20" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
                <line x1="2" y1="9" x2="22" y2="9" stroke="currentColor" strokeWidth="2" />
                <line x1="8" y1="3" x2="8" y2="21" stroke="currentColor" strokeWidth="1.6" />
                <line x1="16" y1="3" x2="16" y2="21" stroke="currentColor" strokeWidth="1.6" />
                <circle cx="8" cy="6" r="1.8" fill="currentColor" />
                <circle cx="16" cy="13" r="1.8" fill="currentColor" />
                <circle cx="8" cy="16" r="1.8" fill="currentColor" />
              </svg>
            </div>
            <div>
              <div className="brand-title">GBCalculator</div>
              <div className="brand-sub">
                {lang === 'vi'
                  ? 'Soroban 23 Cột · Win11 Calc · Bit Inspector'
                  : '23-Col Soroban · Win11 Calc · Bit Inspector'}
              </div>
            </div>
          </div>

          <nav
            className="main-nav"
            role="tablist"
            aria-label={lang === 'vi' ? 'Điều hướng chính' : 'Main navigation'}
          >
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activeTab === item.id}
                className={`nav-tab${activeTab === item.id ? ' active' : ''}`}
                onClick={() => setActiveTab(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="header-actions">
            <div
              className="pill-group"
              role="group"
              aria-label={lang === 'vi' ? 'Chọn ngôn ngữ' : 'Select language'}
              style={{ padding: 3 }}
            >
              <button
                type="button"
                className={`pill-btn${lang === 'vi' ? ' active' : ''}`}
                onClick={() => setLang('vi')}
                style={{ padding: '4px 9px', fontSize: 12 }}
                title="Tiếng Việt"
              >
                VI
              </button>
              <button
                type="button"
                className={`pill-btn${lang === 'en' ? ' active' : ''}`}
                onClick={() => setLang('en')}
                style={{ padding: '4px 9px', fontSize: 12 }}
                title="English"
              >
                EN
              </button>
            </div>

            <button
              type="button"
              className="icon-btn"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              title={
                lang === 'vi'
                  ? theme === 'dark'
                    ? 'Chuyển giao diện Sáng'
                    : 'Chuyển giao diện Tối'
                  : theme === 'dark'
                    ? 'Switch to Light theme'
                    : 'Switch to Dark theme'
              }
              aria-label={lang === 'vi' ? 'Chuyển đổi giao diện Sáng/Tối' : 'Toggle Light/Dark theme'}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'soroban' && <SorobanTab />}
        {activeTab === 'practice' && <PracticeTab />}
        {activeTab === 'calculator' && <Win11CalculatorTab />}
        {activeTab === 'bits' && <BitInspectorTab />}
        {activeTab === 'converter' && <ConverterTab />}
        {activeTab === 'qr' && <QrGeneratorTab />}
      </main>
    </div>
  );
};

export function App() {
  return (
    <I18nProvider>
      <AppContent />
    </I18nProvider>
  );
}

export default App;
