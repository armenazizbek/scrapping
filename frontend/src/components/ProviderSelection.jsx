import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Square, CheckSquare, TrendingUp, X, Activity } from 'lucide-react';

const API_BASE = 'http://localhost:3001/api';

export default function ProviderSelection({ onSelect, onFindSurebets }) {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    axios.get(`${API_BASE}/providers`)
      .then(r => setProviders(r.data))
      .catch(() => setProviders([]))
      .finally(() => setLoading(false));
  }, []);

  const handleToggleCheck = (e, providerId) => {
    e.stopPropagation(); // Stop click from triggering standard single selection dashboard
    setSelectedIds(prev => 
      prev.includes(providerId)
        ? prev.filter(id => id !== providerId)
        : [...prev, providerId]
    );
  };

  const handleClearAll = () => {
    setSelectedIds([]);
  };

  return (
    <div className="provider-page" style={{ position: 'relative', paddingBottom: selectedIds.length >= 2 ? '100px' : '40px' }}>
      <div className="provider-hero">
        <div className="provider-hero-badge">ODDS SCRAPER & SUREBETS</div>
        <h1 className="provider-hero-title">Select a Provider</h1>
        <p className="provider-hero-sub">Choose a bookmaker to explore markets, or check multiple providers to calculate guaranteed arbitrage surebets</p>
      </div>

      {loading ? (
        <div className="provider-loading">Loading providers...</div>
      ) : (
        <div className="provider-grid">
          {providers.map(provider => {
            const isChecked = selectedIds.includes(provider.id);
            return (
              <button
                key={provider.id}
                className={`provider-card ${provider.active ? '' : 'provider-card--disabled'}`}
                onClick={() => provider.active && onSelect(provider.id)}
                disabled={!provider.active}
                style={{ position: 'relative' }}
              >
                {/* Checkbox Overlay for active providers */}
                {provider.active && (
                  <div 
                    onClick={(e) => handleToggleCheck(e, provider.id)}
                    style={{
                      position: 'absolute',
                      right: '16px',
                      top: '16px',
                      zIndex: 10,
                      cursor: 'pointer',
                      color: isChecked ? '#10b981' : 'rgba(255,255,255,0.2)',
                      transition: 'all 0.2s',
                      background: isChecked ? 'rgba(16, 185, 129, 0.1)' : 'transparent',
                      borderRadius: '6px',
                      padding: '4px'
                    }}
                    title="Select for Surebet comparison"
                  >
                    {isChecked ? <CheckSquare size={20} /> : <Square size={20} />}
                  </div>
                )}

                <div
                  className="provider-card-glow"
                  style={{ background: `radial-gradient(circle at 50% 0%, ${provider.color}33, transparent 70%)` }}
                />
                <div className="provider-card-logo" style={{ color: provider.color }}>
                  {provider.logoText}
                </div>
                <div className="provider-card-name">{provider.name}</div>
                <div className="provider-card-desc">{provider.description}</div>
                
                {provider.active && (
                  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '4px' }}>
                    <div className="provider-card-badge" style={{ background: `${provider.color}22`, color: provider.color, borderColor: `${provider.color}55`, marginTop: 0 }}>
                      LIVE
                    </div>
                    {provider.id === 'pinnacle' && (
                      <div className="provider-card-badge" style={{ background: 'rgba(249, 115, 22, 0.15)', color: '#ff7300', borderColor: 'rgba(249, 115, 22, 0.4)', marginTop: 0 }}>
                        VPN REQUIRED
                      </div>
                    )}
                  </div>
                )}
                
                {!provider.active && (
                  <div className="provider-card-badge provider-card-badge--soon">
                    COMING SOON
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Floating Action Bar for Surebets */}
      {selectedIds.length >= 2 && (
        <div style={{
          position: 'fixed',
          bottom: '24px',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 1000,
          background: 'rgba(15, 23, 42, 0.85)',
          border: '1px solid rgba(16, 185, 129, 0.4)',
          borderRadius: '16px',
          padding: '12px 24px',
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
          boxShadow: '0 20px 25px -5px rgba(0,0,0,0.5), 0 0 30px rgba(16,185,129,0.15)',
          backdropFilter: 'blur(16px)',
          animation: 'pulse 3s infinite',
          minWidth: '320px',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700', letterSpacing: '0.05em' }}>
              Surebet Pool
            </span>
            <span style={{ fontSize: '0.95rem', color: '#fff', fontWeight: '800' }}>
              {selectedIds.length} Providers Selected
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button 
              onClick={handleClearAll}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#94a3b8',
                cursor: 'pointer',
                padding: '6px',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s'
              }}
              title="Clear selection"
              onMouseOver={(e) => e.target.style.color = '#fff'}
              onMouseOut={(e) => e.target.style.color = '#94a3b8'}
            >
              <X size={18} />
            </button>

            <button 
              onClick={() => onFindSurebets(selectedIds)}
              style={{
                background: 'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                padding: '8px 18px',
                fontWeight: '700',
                fontSize: '0.9rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 4px 6px -1px rgba(16, 185, 129, 0.2)',
                transition: 'transform 0.1s'
              }}
              onMouseDown={(e) => e.target.style.transform = 'scale(0.97)'}
              onMouseUp={(e) => e.target.style.transform = 'scale(1)'}
            >
              <TrendingUp size={16} /> Compare Odds & Find Surebets
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
