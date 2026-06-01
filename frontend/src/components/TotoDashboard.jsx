import React, { useState, useEffect } from 'react';
import { Globe, ChevronLeft } from 'lucide-react';
import Sidebar from './Sidebar';
import LiveOddsPanel from './LiveOddsPanel';

export default function TotoDashboard({ providerId, onBack }) {
  const getInitialState = (key, defaultVal) => {
    const params = new URLSearchParams(window.location.search);
    return params.has(key) ? params.get(key) : defaultVal;
  };

  const [selectedEventId, setSelectedEventId] = useState(getInitialState('event', null) ? parseInt(getInitialState('event', null)) : null);
  const [selectedEventName, setSelectedEventName] = useState('');
  const [language, setLanguage] = useState(parseInt(getInitialState('lang', '2')));
  const [viewMode, setViewMode] = useState(getInitialState('mode', 'live'));

  const PROVIDER_API_BASE = `http://localhost:3001/api/${providerId}`;

  useEffect(() => {
    // Betsson, Tipsport, and Pinnacle only support English (2)
    if ((providerId === 'betsson' || providerId === 'tipsport' || providerId === 'pinnacle') && language !== 2) {
      setLanguage(2);
    }
    // Fonbet and Betlive do not support Armenian (3). Fallback to English (2)
    else if ((providerId === 'fonbet' || providerId === 'betlive') && language === 3) {
      setLanguage(2);
    }
  }, [providerId, language]);

  useEffect(() => {
    // Dynamically apply provider branding colors to the dashboard CSS custom properties
    const colors = {
      toto: { accent: '#3b82f6', glow: 'rgba(59, 130, 246, 0.4)' },
      vivaro: { accent: '#e6004b', glow: 'rgba(230, 0, 75, 0.4)' },
      fonbet: { accent: '#f44336', glow: 'rgba(244, 67, 54, 0.4)' },
      adjarabet: { accent: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.4)' },
      betsson: { accent: '#f97316', glow: 'rgba(249, 115, 22, 0.4)' },
      betlive: { accent: '#10b981', glow: 'rgba(16, 185, 129, 0.4)' },
      tipsport: { accent: '#0059a3', glow: 'rgba(0, 89, 163, 0.4)' },
      pinnacle: { accent: '#ff7300', glow: 'rgba(255, 115, 0, 0.4)' }
    };

    const theme = colors[providerId] || colors.toto;
    document.documentElement.style.setProperty('--accent', theme.accent);
    document.documentElement.style.setProperty('--accent-glow', theme.glow);

    return () => {
      document.documentElement.style.removeProperty('--accent');
      document.documentElement.style.removeProperty('--accent-glow');
    };
  }, [providerId]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    params.set('provider', providerId);
    params.set('mode', viewMode);
    params.set('lang', language);
    if (selectedEventId) {
      params.set('event', selectedEventId);
    } else {
      params.delete('event');
    }
    
    // Preserve expanded state if it exists
    const currentExpanded = new URLSearchParams(window.location.search).get('expanded');
    if (currentExpanded) {
      params.set('expanded', currentExpanded);
    }

    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', newUrl);
  }, [viewMode, language, selectedEventId, providerId]);

  const handleSelectEvent = (id, name) => {
    setSelectedEventId(id);
    setSelectedEventName(name);
  };

  const providerNames = {
    toto: 'Totogaming',
    vivaro: 'Vivaro (Vbet)',
    fonbet: 'Fonbet',
    adjarabet: 'Adjarabet',
    betsson: 'Betsson',
    betlive: 'Betlive',
    tipsport: 'Tipsport',
    pinnacle: 'Pinnacle'
  };

  return (
    <div className="app-container">
      <div className="sidebar-container">
        {/* Top bar */}
        <div className="top-bar">
          <button className="back-btn" onClick={onBack} title="Back to providers">
            <ChevronLeft size={16} />
            <span>Providers</span>
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} color="var(--accent)" />
            {(providerId === 'betsson' || providerId === 'tipsport' || providerId === 'pinnacle') ? (
              <span className="lang-text" style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: '600' }}>English</span>
            ) : (
              <select
                className="lang-select"
                value={(providerId === 'fonbet' || providerId === 'betlive') && language === 3 ? 2 : language}
                onChange={e => {
                  const newLang = Number(e.target.value);
                  setLanguage(newLang);
                }}
              >
                <option value={2}>English</option>
                <option value={1}>Русский</option>
                {providerId !== 'fonbet' && providerId !== 'betlive' && <option value={3}>Հայերեն</option>}
              </select>
            )}
          </div>
        </div>

        {/* Active Bookmaker Header Banner */}
        <div className="provider-header" style={{
          padding: '20px 24px 4px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: 'none'
        }}>
          <h1 style={{
            fontSize: '1.4rem',
            fontWeight: '900',
            textTransform: 'uppercase',
            letterSpacing: '-0.02em',
            color: 'var(--accent)',
            margin: 0
          }}>
            {providerNames[providerId] || providerId}
          </h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {providerId === 'pinnacle' && (
              <div style={{
                fontSize: '0.65rem',
                color: '#ff7300',
                fontWeight: '800',
                background: 'rgba(255, 115, 0, 0.12)',
                padding: '3px 8px',
                borderRadius: '4px',
                border: '1px solid rgba(255, 115, 0, 0.4)',
                letterSpacing: '0.05em'
              }}>
                VPN REQUIRED
              </div>
            )}
            <div style={{
              fontSize: '0.65rem',
              color: 'var(--text-muted)',
              fontWeight: '700',
              background: 'rgba(255, 255, 255, 0.04)',
              padding: '3px 8px',
              borderRadius: '4px',
              border: '1px solid var(--border-color)',
              letterSpacing: '0.05em'
            }}>
              BOOKMAKER
            </div>
          </div>
        </div>

        {/* Live / Pre-match tabs */}
        <div className="view-mode-tabs">
          <button
            className={`tab-btn ${viewMode === 'live' ? 'active' : ''}`}
            onClick={() => { setViewMode('live'); setSelectedEventId(null); }}
          >
            Live
          </button>
          <button
            className={`tab-btn ${viewMode === 'prematch' ? 'active' : ''}`}
            onClick={() => { setViewMode('prematch'); setSelectedEventId(null); }}
          >
            Pre-Match
          </button>
        </div>

        <Sidebar
          onSelectEvent={handleSelectEvent}
          language={language}
          viewMode={viewMode}
          apiBase={PROVIDER_API_BASE}
        />
      </div>

      <LiveOddsPanel
        eventId={selectedEventId}
        eventName={selectedEventName}
        language={language}
        viewMode={viewMode}
        apiBase={PROVIDER_API_BASE}
      />
    </div>
  );
}
