import React, { useState, useEffect } from "react";
import axios from "axios";
import { Trophy, ChevronDown, ChevronRight, Activity, Map, Flag } from "lucide-react";

export default function Sidebar({ onSelectEvent, language, viewMode, apiBase }) {
  const [sports, setSports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Expanded state
  const [expanded, setExpanded] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const exp = params.get('expanded');
    if (!exp) return {};
    return exp.split(',').reduce((acc, key) => ({ ...acc, [key]: true }), {});
  });
  
  const [prematchTournaments, setPrematchTournaments] = useState({});
  const [prematchEvents, setPrematchEvents] = useState({});

  useEffect(() => {
    fetchSports();
    setPrematchTournaments({}); // Clear cached tournaments on language change
    setPrematchEvents({}); // Clear cached events on language change
  }, [language, viewMode]);

  // Sync expanded state to URL whenever it changes
  useEffect(() => {
    const activeKeys = Object.keys(expanded).filter(k => expanded[k]);
    const params = new URLSearchParams(window.location.search);
    
    if (activeKeys.length > 0) {
      params.set('expanded', activeKeys.join(','));
    } else {
      params.delete('expanded');
    }
    
    const newUrl = `${window.location.pathname}?${params.toString()}`;
    window.history.replaceState(null, '', newUrl);
  }, [expanded]);

  // Check for pre-match tournaments that need to be auto-fetched on initial load
  useEffect(() => {
    if (viewMode === 'prematch') {
      const activeKeys = Object.keys(expanded).filter(k => expanded[k]);
      activeKeys.forEach(key => {
        if (key.startsWith('group-')) {
          const groupId = key.split('-')[2];
          if (groupId && !prematchTournaments[groupId]) {
            fetchPrematchGroup(groupId);
          }
        }
        if (key.startsWith('tournament-')) {
          const tournamentId = key.split('-')[3];
          if (tournamentId && !prematchEvents[tournamentId]) {
            fetchPrematchEvents(tournamentId);
          }
        }
      });
    }
  }, [expanded, viewMode]);

  const fetchPrematchGroup = async (groupId) => {
    try {
      const res = await axios.get(`${apiBase}/prematch/group/${groupId}?langId=${language}`);
      setPrematchTournaments(prev => ({ ...prev, [groupId]: res.data }));
    } catch (e) {
      console.error(e);
    }
  };

  const fetchPrematchEvents = async (tournamentId) => {
    try {
      const res = await axios.get(`${apiBase}/prematch/tournament/${tournamentId}?langId=${language}`);
      setPrematchEvents(prev => ({ ...prev, [tournamentId]: res.data.events || [] }));
    } catch (e) {
      console.error(e);
    }
  };

  const fetchSports = async () => {
    try {
      setLoading(true);
      const endpoint = viewMode === 'live' ? '/sports' : '/prematch/sports';
      const res = await axios.get(`${apiBase}${endpoint}?langId=${language}`);
      setSports(Array.isArray(res.data) ? res.data : [res.data]);
      setError(null);
    } catch (err) {
      setError("Failed to fetch sports directory");
    } finally {
      setLoading(false);
    }
  };

  const toggleExpanded = (id, isPrematchGroup = false, groupId = null, isPrematchTournament = false, tournamentId = null) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));

    if (isPrematchGroup && !expanded[id] && !prematchTournaments[groupId]) {
        fetchPrematchGroup(groupId);
    }

    if (isPrematchTournament && !expanded[id] && !prematchEvents[tournamentId]) {
        fetchPrematchEvents(tournamentId);
    }
  };

  if (loading) return <div className="sidebar" style={{ padding: '20px' }}>Loading...</div>;
  if (error) return <div className="sidebar" style={{ padding: '20px', color: '#ef4444' }}>{error}</div>;

  return (
    <div className="sidebar">
      <div style={{ padding: '12px' }}>
        {sports.map((sport, idx) => {
          const sportId = sport.Id || sport.SID || idx;
          const sportName = sport.Name || sport.N || sport.SN || 'Unknown Sport';
          return (
          <div key={`sport-${sportId}`} className="sport-category">
            <div 
              className="sport-header"
              onClick={() => toggleExpanded(sportId)}
              style={{ display: 'flex', justifyContent: 'space-between', padding: '8px', cursor: 'pointer', background: 'rgba(255,255,255,0.05)', borderRadius: '6px', marginBottom: '4px' }}
            >
              <span className="sport-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Trophy size={16} color="var(--accent)"/>
                {sportName}
              </span>
              {expanded[sportId] ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            </div>
            
            {/* LIVE MODE HIERARCHY */}
            {expanded[sportId] && viewMode === 'live' && sport.CNT && (
              <div className="sport-regions" style={{ paddingLeft: '16px' }}>
                {sport.CNT.map(region => {
                  const regionKey = `region-${sportId}-${region.Id}`;
                  return (
                  <div key={regionKey} className="region-container">
                    <div 
                      className="region-header"
                      onClick={() => toggleExpanded(regionKey)}
                      style={{ display: 'flex', justifyContent: 'space-between', padding: '6px', cursor: 'pointer', color: '#cbd5e1' }}
                    >
                      <span className="region-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Map size={14} />
                        {region.N || region.EN}
                      </span>
                      {expanded[regionKey] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                    </div>

                    {expanded[regionKey] && region.CL && (
                      <div className="leagues-container" style={{ paddingLeft: '16px' }}>
                        {region.CL.map(league => {
                          const leagueKey = `league-${sportId}-${region.Id}-${league.Id}`;
                          return (
                          <div key={leagueKey} className="league-container">
                            <div 
                              className="league-header"
                              onClick={() => toggleExpanded(leagueKey)}
                              style={{ display: 'flex', justifyContent: 'space-between', padding: '4px', cursor: 'pointer', color: '#94a3b8' }}
                            >
                              <span className="league-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <Flag size={14} />
                                {league.N || league.EN}
                              </span>
                              {expanded[leagueKey] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            </div>

                            {expanded[leagueKey] && league.E && (
                              <div className="events-container" style={{ paddingLeft: '16px' }}>
                                {league.E.map(event => (
                                  <div 
                                    key={`event-${event.Id}`} 
                                    className="event-item"
                                    onClick={() => onSelectEvent(event.Id, event.N || event.EN)}
                                    style={{ padding: '6px', cursor: 'pointer', color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}
                                  >
                                    <Activity size={12} color="#10b981" />
                                    {event.N || event.EN || `${event.HT} - ${event.AT}`}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )})}
                      </div>
                    )}
                  </div>
                )})}
              </div>
            )}
            
            {/* PRE-MATCH MODE HIERARCHY */}
            {expanded[sportId] && viewMode === 'prematch' && sport.Groups && (
              <div className="sport-regions" style={{ paddingLeft: '16px' }}>
                {sport.Groups.map(group => {
                   const groupKey = `group-${sportId}-${group.Id}`;
                   return (
                   <div key={groupKey} className="region-container">
                     <div 
                       className="region-header"
                       onClick={() => toggleExpanded(groupKey, true, group.Id)}
                       style={{ display: 'flex', justifyContent: 'space-between', padding: '6px', cursor: 'pointer', color: '#cbd5e1' }}
                     >
                       <span className="region-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                         <Map size={14} />
                         {group.Name}
                       </span>
                       {expanded[groupKey] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                     </div>

                     {expanded[groupKey] && prematchTournaments[group.Id] && (
                        <div className="leagues-container" style={{ paddingLeft: '16px' }}>
                           {prematchTournaments[group.Id].map(tournament => {
                              const tournamentKey = `tournament-${sportId}-${group.Id}-${tournament.TournamentId}`;
                              return (
                              <div key={tournamentKey} className="league-container">
                                <div 
                                  className="league-header"
                                  onClick={() => toggleExpanded(tournamentKey, false, null, true, tournament.TournamentId)}
                                  style={{ display: 'flex', justifyContent: 'space-between', padding: '4px', cursor: 'pointer', color: '#94a3b8' }}
                                >
                                  <span className="league-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Flag size={14} color="#f59e0b" />
                                    {tournament.TournamentName}
                                  </span>
                                  {expanded[tournamentKey] ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                </div>

                                {expanded[tournamentKey] && prematchEvents[tournament.TournamentId] && (
                                  <div className="events-container" style={{ paddingLeft: '16px' }}>
                                    {prematchEvents[tournament.TournamentId].map(event => (
                                      <div 
                                        key={`event-${event.Id}`} 
                                        className="event-item"
                                        onClick={() => onSelectEvent(event.Id, event.N)}
                                        style={{ padding: '6px', cursor: 'pointer', color: '#e2e8f0', display: 'flex', alignItems: 'center', gap: '6px' }}
                                      >
                                        <Activity size={12} color="#f59e0b" />
                                        {event.N}
                                      </div>
                                    ))}
                                    {prematchEvents[tournament.TournamentId].length === 0 && (
                                      <div style={{ padding: '6px', color: '#64748b', fontSize: '0.85rem' }}>No matches found</div>
                                    )}
                                  </div>
                                )}
                              </div>
                           )})}
                        </div>
                     )}
                   </div>
                )})}
              </div>
            )}
            
          </div>
        )})}
      </div>
    </div>
  );
}
