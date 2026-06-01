import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Activity, Radio } from "lucide-react";

const FlashOdd = ({ value }) => {
  const [flash, setFlash] = useState("");
  const numValue = typeof value === 'string' ? parseFloat(value) : Number(value);
  const prevValueRef = useRef(numValue);

  useEffect(() => {
    if (!isNaN(numValue) && !isNaN(prevValueRef.current)) {
      if (numValue > prevValueRef.current) {
        setFlash("flash-up");
      } else if (numValue < prevValueRef.current) {
        setFlash("flash-down");
      }
    }
    const timer = setTimeout(() => setFlash(""), 800);
    prevValueRef.current = numValue;
    return () => clearTimeout(timer);
  }, [numValue]);

  if (value === undefined || value === null || isNaN(numValue)) {
    return <span className="odds-value">-</span>;
  }

  return <span className={`odds-value ${flash}`}>{numValue.toFixed(2)}</span>;
};

export default function LiveOddsPanel({ eventId, eventName, language, viewMode, apiBase }) {
  const [dataPayload, setDataPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!eventId) return;

    // Reset loading state and clear old event's data immediately to trigger loader
    setLoading(true);
    setDataPayload(null);

    const fetchOdds = async () => {
      try {
        // Fetch single event details for both live and pre-match modes
        const res = await axios.get(`${apiBase}/event/${eventId}?langId=${language}`);
        setDataPayload(res.data);
        setError(null);
        setLoading(false);
      } catch (err) {
        setError("Failed to fetch odds");
        setLoading(false);
      }
    };

    fetchOdds();
    
    // Live polls every 1s, Prematch every 5s
    const pollInterval = viewMode === 'live' ? 1000 : 5000;
    const intervalId = setInterval(fetchOdds, pollInterval);
    return () => clearInterval(intervalId);
    
  }, [eventId, language, viewMode]);

  if (!eventId) {
    return (
      <div className="main-panel empty-state">
        <Activity size={48} color="var(--border-color)" />
        <p>Select a match in the left sidebar to view active markets and odds</p>
      </div>
    );
  }

  if (loading && !dataPayload) {
    return (
      <div className="main-panel">
        <div className="spinner-container">
          <div className="spinner"></div>
          <p style={{ marginTop: '8px', fontSize: '0.95rem', fontWeight: '500' }}>Loading odds...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return <div className="main-panel" style={{ padding: '30px', color: '#ef4444' }}>{error}</div>;
  }

  // Unpack single-element arrays to support providers whose detail endpoints return an array (e.g. Totogaming)
  const liveData = (Array.isArray(dataPayload) && dataPayload.length === 1)
    ? dataPayload[0]
    : dataPayload;

  // Check if we received a single event's detailed markets
  const isSingleEvent = liveData && !Array.isArray(liveData) && (liveData.Id || liveData.StakeTypes);

  // === RENDER DETAILED MARKETS FOR SINGLE EVENT (LIVE OR PRE-MATCH) ===
  if (isSingleEvent) {
    const markets = {};

    if (liveData && liveData.StakeTypes) {
        liveData.StakeTypes.forEach(market => {
            const marketName = market.N || market.EN || "Market";
            if (!markets[marketName]) markets[marketName] = [];
            
            if (market.Stakes) {
                market.Stakes.forEach(stake => {
                    let stakeName = stake.N || stake.EN || stake.SC?.toString() || "?";
                    if (stake.A) stakeName += ` (${stake.A})`;
                    
                    markets[marketName].push({
                        id: stake.Id,
                        name: stakeName,
                        val: stake.F
                    });
                });
            }
        });
    }

    return (
      <div className="main-panel">
        <div className="panel-header">
          <h2>{eventName || liveData.N}</h2>
          {viewMode === 'live' ? (
            <div className="live-badge">
              <Radio size={14} /> LIVE
            </div>
          ) : (
            <div className="prematch-badge" style={{ background: 'var(--accent)', padding: '6px 12px', borderRadius: '6px', fontSize: '0.85rem', fontWeight: 'bold', border: '1px solid rgba(255,255,255,0.1)' }}>
              PRE-MATCH
            </div>
          )}
        </div>

        {viewMode === 'live' && liveData.ScoreInfo && (
          <div className="scoreboard-panel" style={{
            background: 'linear-gradient(135deg, var(--card-bg) 0%, rgba(30, 41, 59, 0.5) 100%)',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '24px',
            margin: '0 20px 20px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
          }}>
            {liveData.ScoreInfo.ScoreStr && (
              <div className="scoreboard-score" style={{
                fontSize: '36px',
                fontWeight: '800',
                letterSpacing: '2px',
                color: '#fff',
                marginBottom: '8px'
              }}>
                {liveData.ScoreInfo.ScoreStr}
              </div>
            )}
            
            {(liveData.ScoreInfo.TimeStr || liveData.ScoreInfo.StatusStr) && (
              <div className="scoreboard-meta" style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(16, 185, 129, 0.15)',
                color: '#10b981',
                padding: '6px 12px',
                borderRadius: '20px',
                fontSize: '14px',
                fontWeight: '600'
              }}>
                {liveData.ScoreInfo.TimeStr && <span className="scoreboard-time">{liveData.ScoreInfo.TimeStr}</span>}
                {liveData.ScoreInfo.TimeStr && liveData.ScoreInfo.StatusStr && <span style={{ opacity: 0.5 }}>•</span>}
                {liveData.ScoreInfo.StatusStr && <span className="scoreboard-status">{liveData.ScoreInfo.StatusStr}</span>}
              </div>
            )}
          </div>
        )}

        <div className="markets-grid">
          {Object.entries(markets).map(([marketName, stakes]) => (
            <div key={marketName} className="market-card">
              <h3 className="market-title">{marketName}</h3>
              <div className="odds-row">
                {stakes.map((stake, stakeIdx) => (
                  <div key={stake.id || stakeIdx} className="odds-btn">
                    <span className="odds-label">{stake.name}</span>
                    <FlashOdd value={stake.val} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // === FALLBACK RENDER PREMATCH TOURNAMENT (FOR COMPATIBILITY WITH OTHER ARRAYS) ===
  const events = Array.isArray(dataPayload) ? dataPayload : [];

  return (
    <div className="main-panel">
      <div className="panel-header">
        <h2>{eventName}</h2>
        <div className="prematch-badge" style={{ background: '#3b82f6', padding: '4px 8px', borderRadius: '4px', fontSize: '12px', fontWeight: 'bold' }}>
          PRE-MATCH
        </div>
      </div>

      <div className="events-list" style={{ padding: '20px', overflowY: 'auto' }}>
        {events.map((event, eventIdx) => {
          if (!event) return null;
          const eventId = event.Id || event.id || eventIdx;
          const mainMarket = (event.StakeTypes || []).find(m => m.Id === 1 || m.N === "Result" || m.N === "Match Result");
          const stakes = mainMarket ? mainMarket.Stakes : [];
          
          const home = stakes.find(s => s.SC === 1 || s.name === "1" || s.N === "1")?.F || null;
          const draw = stakes.find(s => s.SC === 2 || s.name === "X" || s.N === "X" || s.name === "x")?.F || null;
          const away = stakes.find(s => s.SC === 3 || s.name === "2" || s.N === "2")?.F || null;

          return (
            <div key={eventId} className="market-card" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '16px' }}>{event.N || event.EN}</h3>
                <span style={{ fontSize: '12px', color: '#94a3b8' }}>{event.D ? new Date(event.D).toLocaleString() : ''}</span>
              </div>
              
              <div className="odds-row" style={{ minWidth: '250px' }}>
                <div className="odds-btn" style={{ flex: 1 }}>
                  <span className="odds-label">1</span>
                  {home ? <FlashOdd value={home} /> : '-'}
                </div>
                <div className="odds-btn" style={{ flex: 1 }}>
                  <span className="odds-label">X</span>
                  {draw ? <FlashOdd value={draw} /> : '-'}
                </div>
                <div className="odds-btn" style={{ flex: 1 }}>
                  <span className="odds-label">2</span>
                  {away ? <FlashOdd value={away} /> : '-'}
                </div>
              </div>
            </div>
          );
        })}
        {events.length === 0 && <div style={{ color: '#94a3b8' }}>No matches found for this tournament.</div>}
      </div>
    </div>
  );
}
