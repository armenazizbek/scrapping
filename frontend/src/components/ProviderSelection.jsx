import React, { useState, useEffect } from 'react';
import axios from 'axios';

const API_BASE = 'http://localhost:3001/api';

export default function ProviderSelection({ onSelect }) {
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get(`${API_BASE}/providers`)
      .then(r => setProviders(r.data))
      .catch(() => setProviders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="provider-page">
      <div className="provider-hero">
        <div className="provider-hero-badge">ODDS SCRAPER</div>
        <h1 className="provider-hero-title">Select a Provider</h1>
        <p className="provider-hero-sub">Choose a bookmaker to explore live and pre-match betting markets</p>
      </div>

      {loading ? (
        <div className="provider-loading">Loading providers...</div>
      ) : (
        <div className="provider-grid">
          {providers.map(provider => (
            <button
              key={provider.id}
              className={`provider-card ${provider.active ? '' : 'provider-card--disabled'}`}
              onClick={() => provider.active && onSelect(provider.id)}
              disabled={!provider.active}
            >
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
          ))}

        </div>
      )}
    </div>
  );
}
