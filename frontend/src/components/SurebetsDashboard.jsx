import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { ChevronLeft, DollarSign, Percent, TrendingUp, ShieldAlert, Award } from 'lucide-react';

const API_BASE = 'http://localhost:3001/api';

export default function SurebetsDashboard({ selectedProviders, onBack }) {
  const [surebets, setSurebets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalBet, setTotalBet] = useState(1000);

  useEffect(() => {
    const providersQuery = selectedProviders.join(',');
    axios.get(`${API_BASE}/surebets?providers=${providersQuery}`)
      .then(res => {
        setSurebets(res.data);
        setError(null);
      })
      .catch(() => {
        setError("Failed to calculate arbitrage opportunities.");
      })
      .finally(() => {
        setLoading(false);
      });
  }, [selectedProviders]);

  const providerColors = {
    toto: '#3b82f6',
    vivaro: '#e6004b',
    fonbet: '#f44336',
    adjarabet: '#8b5cf6',
    betsson: '#f97316',
    betlive: '#10b981',
    tipsport: '#0059a3',
    pinnacle: '#ff7300'
  };

  return (
    <div className="provider-page" style={{ maxWidth: '1000px', margin: '0 auto', padding: '40px 20px' }}>
      {/* Hero Header */}
      <div className="provider-hero" style={{ marginBottom: '30px', width: '100%' }}>
        {/* Back Button Aligned to Left */}
        <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '24px', width: '100%' }}>
          <button 
            onClick={onBack} 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.1)',
              color: '#94a3b8',
              padding: '8px 16px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '0.9rem',
              transition: 'all 0.2s'
            }}
            onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.08)'; e.currentTarget.style.color = '#fff'; }}
            onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = '#94a3b8'; }}
          >
            <ChevronLeft size={16} /> Back to Providers
          </button>
        </div>
        
        <h1 className="provider-hero-title">Surebet Finder</h1>
        <p className="provider-hero-sub">Explore guaranteed profit opportunities by comparing live odds across your selected bookmakers</p>
      </div>

      {/* Input panel for investment amount */}
      <div style={{
        background: 'var(--bg-panel)',
        border: '1px solid var(--border-color)',
        borderRadius: '16px',
        padding: '24px',
        marginBottom: '32px',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '20px',
        backdropFilter: 'blur(10px)'
      }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h3 style={{ margin: 0, color: '#fff', fontSize: '1.1rem', fontWeight: '700' }}>Surebet Investment</h3>
          <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>Set your total stakes to distribute across bookmakers</span>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
          <span style={{ position: 'absolute', left: '16px', color: '#94a3b8', fontWeight: '700' }}>$</span>
          <input 
            type="number" 
            value={totalBet} 
            onChange={(e) => setTotalBet(Math.max(10, Number(e.target.value)))}
            style={{
              background: 'rgba(255,255,255,0.03)',
              border: '2px solid var(--border-color)',
              borderRadius: '12px',
              padding: '12px 16px 12px 32px',
              color: '#fff',
              fontSize: '1.25rem',
              fontWeight: '800',
              width: '180px',
              outline: 'none',
              transition: 'border-color 0.2s',
              textAlign: 'right'
            }}
            onFocus={(e) => e.target.style.borderColor = 'var(--accent)'}
            onBlur={(e) => e.target.style.borderColor = 'var(--border-color)'}
          />
        </div>
      </div>

      {/* Main Results Grid */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
          <div className="spinner" style={{ margin: '0 auto 20px', borderTopColor: '#10b981', boxShadow: '0 0 20px rgba(16, 185, 129, 0.3)' }}></div>
          <p style={{ fontWeight: '500' }}>Calculating surebets...</p>
        </div>
      ) : error ? (
        <div style={{ textAlign: 'center', padding: '40px', color: '#ef4444', background: 'rgba(239, 68, 68, 0.05)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.1)' }}>
          <ShieldAlert size={36} style={{ marginBottom: '12px' }} />
          <p style={{ fontWeight: '600', margin: 0 }}>{error}</p>
        </div>
      ) : surebets.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '60px 20px',
          background: 'var(--bg-panel)',
          border: '1px solid var(--border-color)',
          borderRadius: '16px',
          color: '#94a3b8'
        }}>
          <ShieldAlert size={48} style={{ color: '#f59e0b', marginBottom: '16px' }} />
          <h3 style={{ color: '#fff', margin: '0 0 8px 0', fontSize: '1.2rem', fontWeight: '700' }}>No Arbitrage Detected</h3>
          <p style={{ margin: 0, fontSize: '0.95rem' }}>No surebets found with the selected providers. Try checking more providers to increase matching pools!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {surebets.map((sb) => {
            const guaranteedReturn = totalBet * (1 + sb.profitPct / 100);
            const guaranteedProfit = guaranteedReturn - totalBet;

            return (
              <div 
                key={sb.id} 
                className="market-card" 
                style={{
                  background: 'var(--bg-panel)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '16px',
                  padding: '24px',
                  boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.2)',
                  transition: 'transform 0.2s',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                {/* Glowing Side Indicator */}
                <div style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: '4px',
                  background: 'linear-gradient(180deg, #10b981 0%, #059669 100%)'
                }}/>

                {/* Card Header */}
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  flexWrap: 'wrap',
                  gap: '16px',
                  borderBottom: '1px solid var(--border-color)',
                  paddingBottom: '16px',
                  marginBottom: '20px'
                }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <span style={{
                        background: 'rgba(255,255,255,0.06)',
                        color: '#cbd5e1',
                        padding: '4px 10px',
                        borderRadius: '20px',
                        fontSize: '0.75rem',
                        fontWeight: '700',
                        textTransform: 'uppercase',
                        border: '1px solid rgba(255,255,255,0.08)'
                      }}>
                        {sb.sport}
                      </span>
                      <span style={{ fontSize: '0.85rem', color: '#94a3b8' }}>{sb.league}</span>
                    </div>
                    <h2 style={{ margin: 0, color: '#fff', fontSize: '1.25rem', fontWeight: '800', letterSpacing: '-0.01em' }}>
                      {sb.teams}
                    </h2>
                  </div>

                  {/* Profit Badge */}
                  <div style={{
                    background: 'rgba(16, 185, 129, 0.12)',
                    border: '1px solid rgba(16, 185, 129, 0.3)',
                    color: '#10b981',
                    borderRadius: '12px',
                    padding: '8px 16px',
                    textAlign: 'right'
                  }}>
                    <div style={{ fontSize: '0.7rem', fontWeight: '700', textTransform: 'uppercase', color: '#34d399', marginBottom: '2px' }}>
                      Profit Margin
                    </div>
                    <div style={{ fontSize: '1.4rem', fontWeight: '900', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <TrendingUp size={18} /> +{sb.profitPct}%
                    </div>
                  </div>
                </div>

                {/* Symmetrical Provider Rows */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginBottom: '24px' }}>
                  {sb.outcomes.map((outcome, idx) => {
                    const stake = totalBet / (outcome.odds * sb.impliedIndex);
                    const payout = stake * outcome.odds;
                    const accentColor = providerColors[outcome.providerId] || '#3b82f6';

                    return (
                      <div 
                        key={idx} 
                        style={{
                          background: 'rgba(255, 255, 255, 0.02)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '12px',
                          padding: '16px 20px',
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                          alignItems: 'center',
                          gap: '16px'
                        }}
                      >
                        {/* Bookmaker Brand Tag */}
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>
                            Bookmaker
                          </div>
                          <span style={{
                            color: accentColor,
                            fontWeight: '900',
                            fontSize: '1.05rem',
                            letterSpacing: '0.02em',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}>
                            <Award size={14} color={accentColor} />
                            {outcome.providerName.toUpperCase()}
                          </span>
                        </div>

                        {/* Bet Selection */}
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>
                            Selection
                          </div>
                          <span style={{ color: '#e2e8f0', fontWeight: '700', fontSize: '0.95rem' }}>
                            {outcome.selection}
                          </span>
                        </div>

                        {/* Odds Value */}
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>
                            Odds
                          </div>
                          <span style={{
                            background: `${accentColor}18`,
                            color: accentColor,
                            padding: '4px 10px',
                            borderRadius: '6px',
                            fontWeight: '800',
                            fontSize: '0.95rem',
                            border: `1px solid ${accentColor}33`,
                            display: 'inline-block'
                          }}>
                            {outcome.odds.toFixed(2)}
                          </span>
                        </div>

                        {/* Stake calculation */}
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#34d399', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>
                            How Much to Bet
                          </div>
                          <span style={{ color: '#fff', fontWeight: '800', fontSize: '1.1rem', color: '#10b981' }}>
                            ${stake.toFixed(2)}
                          </span>
                        </div>

                        {/* Payout guarantee */}
                        <div>
                          <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700', marginBottom: '4px' }}>
                            Payout Guarantee
                          </div>
                          <span style={{ color: '#fff', fontWeight: '700', fontSize: '0.95rem' }}>
                            ${payout.toFixed(2)}
                          </span>
                        </div>

                      </div>
                    );
                  })}
                </div>

                {/* Surebet Card Footer - Guaranteed Earnings breakdown */}
                <div style={{
                  background: 'rgba(255,255,255,0.02)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '16px 24px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '16px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#94a3b8' }}>
                    <ShieldAlert size={16} color="#10b981" />
                    <span style={{ fontSize: '0.85rem', fontWeight: '500' }}>Guaranteed Surebet Profit Locked</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: '700' }}>
                        Total Payout
                      </div>
                      <div style={{ fontSize: '1.2rem', fontWeight: '800', color: '#fff' }}>
                        ${guaranteedReturn.toFixed(2)}
                      </div>
                    </div>
                    
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '0.7rem', color: '#34d399', textTransform: 'uppercase', fontWeight: '700' }}>
                        Guaranteed Profit
                      </div>
                      <div style={{ fontSize: '1.2rem', fontWeight: '900', color: '#10b981' }}>
                        +${guaranteedProfit.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
