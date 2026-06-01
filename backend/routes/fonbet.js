const express = require('express');
const router = express.Router();

const FONBET_BASE_URL = 'https://line22.by0e87-resources.by/events';

// Map our frontend langId to Fonbet lang
function getFonbetLang(langId) {
    const langMap = { 2: "en", 1: "ru", 3: "hy" };
    return langMap[langId] || "en";
}

const dictCache = {};

async function getFactorsDict(lang) {
    if (dictCache[lang]) return dictCache[lang];
    
    try {
        const url = `https://line22.by0e87-resources.by/line/factorsCatalog/tables?version=0&lang=${lang}&sysId=21`;
        const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (!res.ok) throw new Error("Failed to load dictionary");
        
        const data = await res.json();
        const m = {};
        
        if (data.groups) {
            data.groups.forEach(g => {
                if (g.tables) {
                    g.tables.forEach(t => {
                        if (!t.rows || t.rows.length === 0) return;
                        const cols = t.rows[0];
                        for (let i = 1; i < t.rows.length; i++) {
                            const row = t.rows[i];
                            const rowName = row[0].name || '';
                            for (let j = 1; j < row.length; j++) {
                                if (row[j].factorId) {
                                    const colName = cols[j] ? (cols[j].name || '') : '';
                                    m[row[j].factorId] = (g.name + ' ' + rowName + ' ' + colName).trim().replace(/\s+/g, ' ');
                                }
                            }
                        }
                    });
                }
            });
        }
        
        dictCache[lang] = m;
        return m;
    } catch (e) {
        console.error("Dict fetch error:", e.message);
        return {};
    }
}

async function fetchFonbetList(lang) {
    const url = `${FONBET_BASE_URL}/list?lang=${lang}&version=0&scopeMarket=700`;
    const res = await fetch(url, {
        headers: {
            'Origin': 'https://fonbet.by',
            'Referer': 'https://fonbet.by/',
            'User-Agent': 'Mozilla/5.0'
        }
    });
    if (!res.ok) throw new Error(`Fonbet API error: ${res.statusText}`);
    return await res.json();
}

async function fetchFonbetEvent(eventId, lang) {
    const url = `https://line21.by0e87-resources.by/events/event?lang=${lang}&version=0&eventId=${eventId}&scopeMarket=700`;
    const res = await fetch(url, {
        headers: {
            'Origin': 'https://fonbet.by',
            'Referer': 'https://fonbet.by/',
            'User-Agent': 'Mozilla/5.0'
        }
    });
    if (!res.ok) throw new Error(`Fonbet API error: ${res.statusText}`);
    return await res.json();
}

function buildTree(data, placeFilter) {
    const sportsDict = {}; // id -> sport obj
    const segmentsDict = {}; // id -> segment obj

    if (data.sports) {
        for (const s of data.sports) {
            if (s.kind === 'sport') {
                sportsDict[s.id] = { Id: s.id, N: s.name, CNT: [] };
            } else if (s.kind === 'segment') {
                segmentsDict[s.id] = s;
            }
        }
    }

    const eventsBySegment = {};
    if (data.events) {
        for (const e of data.events) {
            // Filter by live/prematch and only main match level (level 1)
            if (e.place === placeFilter && e.level === 1) {
                if (!eventsBySegment[e.sportId]) {
                    eventsBySegment[e.sportId] = [];
                }
                eventsBySegment[e.sportId].push({
                    Id: e.id,
                    N: `${e.team1 || 'Team 1'} - ${e.team2 || 'Team 2'}`,
                    HT: e.team1,
                    AT: e.team2,
                    D: e.startTime * 1000
                });
            }
        }
    }

    // Map segments to their parent sports
    for (const segId in eventsBySegment) {
        const seg = segmentsDict[segId];
        if (!seg) continue;
        
        const parentSport = sportsDict[seg.parentId];
        if (!parentSport) continue;

        // Try to split name for region e.g. "England. Premier League" -> Region: "England", Comp: "Premier League"
        const parts = seg.name.split('.');
        const regionName = parts.length > 1 ? parts[0].trim() : "All";
        const compName = parts.length > 1 ? parts.slice(1).join('.').trim() : seg.name;

        // Find or create Region
        let regionObj = parentSport.CNT.find(r => r.N === regionName);
        if (!regionObj) {
            regionObj = { Id: parseInt(segId + "000"), N: regionName, CL: [] };
            parentSport.CNT.push(regionObj);
        }

        // Add Competition to Region
        regionObj.CL.push({
            Id: seg.id,
            N: compName,
            E: eventsBySegment[segId]
        });
    }

    // Return only sports that have active regions/events
    return Object.values(sportsDict).filter(s => s.CNT.length > 0);
}

// ── LIVE ──────────────────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        const lang = getFonbetLang(req.query.langId);
        const data = await fetchFonbetList(lang);
        const formatted = buildTree(data, 'live');
        res.json(formatted);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/event/:id', async (req, res) => {
    try {
        const lang = getFonbetLang(req.query.langId);
        const eventId = parseInt(req.params.id, 10);
        const data = await fetchFonbetEvent(eventId, lang);
        const dict = await getFactorsDict(lang);

        if (!data.events || data.events.length === 0) {
            return res.json({});
        }

        const ev = data.events.find(e => e.id === eventId) || data.events[0];
        const factorsData = data.customFactors && data.customFactors.find(f => f.e === eventId);

        const result = {
            Id: ev.id,
            N: `${ev.team1 || 'Team 1'} - ${ev.team2 || 'Team 2'}`,
            StakeTypes: []
        };

        if (ev.score || ev.timerSeconds !== undefined || ev.timer !== undefined) {
            let timeStr = null;
            if (ev.timerSeconds !== undefined) {
                timeStr = `${Math.floor(ev.timerSeconds / 60)}'`;
            } else if (ev.timer !== undefined) {
                timeStr = ev.timer.toString();
            }
            
            result.ScoreInfo = {
                ScoreStr: ev.score || null,
                TimeStr: timeStr,
                StatusStr: ev.timerDirection !== undefined ? 'Live' : null
            };
        }

        if (factorsData && factorsData.factors) {
            const mwMarket = { Id: 1, N: "Match Result", Stakes: [] };
            const dcMarket = { Id: 2, N: "Double Chance", Stakes: [] };
            const totals = {};
            const handicaps = {};
            const others = { Id: 999, N: "Other Markets", Stakes: [] };

            for (const f of factorsData.factors) {
                if (f.f === 921) mwMarket.Stakes.push({ Id: f.f, N: 'W1', SC: 1, F: f.v });
                else if (f.f === 922) mwMarket.Stakes.push({ Id: f.f, N: 'X', SC: 2, F: f.v });
                else if (f.f === 923) mwMarket.Stakes.push({ Id: f.f, N: 'W2', SC: 3, F: f.v });
                
                else if (f.f === 924) dcMarket.Stakes.push({ Id: f.f, N: '1X', SC: 4, F: f.v });
                else if (f.f === 925) dcMarket.Stakes.push({ Id: f.f, N: '12', SC: 5, F: f.v });
                else if (f.f === 926) dcMarket.Stakes.push({ Id: f.f, N: 'X2', SC: 6, F: f.v });
                
                else if (f.f === 930 || f.f === 931) {
                    const tName = f.pt || (f.p / 100).toString();
                    if (!totals[tName]) totals[tName] = { Id: 3000 + f.p, N: `Total ${tName}`, Stakes: [] };
                    totals[tName].Stakes.push({ Id: f.f, N: f.f === 930 ? 'Over' : 'Under', F: f.v, A: tName });
                }
                
                else if (f.f === 1569 || f.f === 1572) {
                    const hMag = Math.abs(f.p / 100).toString();
                    if (!handicaps[hMag]) handicaps[hMag] = { Id: 4000 + Math.abs(f.p), N: `Handicap ${hMag}`, Stakes: [] };
                    handicaps[hMag].Stakes.push({ Id: f.f, N: f.f === 1569 ? `H1 (${f.pt})` : `H2 (${f.pt})`, F: f.v, A: f.pt });
                }
                
                else {
                    // Group other factors if they have parameter text
                    const dictName = dict[f.f];
                    const baseName = dictName || `Option ${f.f}`;
                    const n = f.pt ? `${baseName} (${f.pt})` : baseName;
                    others.Stakes.push({ Id: f.f, N: n, F: f.v });
                }
            }

            if (mwMarket.Stakes.length > 0) {
                mwMarket.Stakes.sort((a, b) => a.SC - b.SC);
                result.StakeTypes.push(mwMarket);
            }
            if (dcMarket.Stakes.length > 0) {
                dcMarket.Stakes.sort((a, b) => a.SC - b.SC);
                result.StakeTypes.push(dcMarket);
            }
            
            Object.values(totals).forEach(t => result.StakeTypes.push(t));
            Object.values(handicaps).forEach(h => result.StakeTypes.push(h));
            
            // Only add others if there are some, optionally limit to avoid cluttering if there are too many
            if (others.Stakes.length > 0) {
                result.StakeTypes.push(others);
            }
        }

        res.json(result);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

// ── PRE-MATCH ─────────────────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        const lang = getFonbetLang(req.query.langId);
        const data = await fetchFonbetList(lang);
        const tree = buildTree(data, 'line'); // 'line' is prematch in Fonbet

        // Toto format for prematch/sports: [ { SID, SN, Groups: [ { Id, Name } ] } ]
        const formatted = tree.map(sport => {
            const sportObj = { SID: sport.Id, SN: sport.N, Groups: [] };
            for (const region of sport.CNT) {
                sportObj.Groups.push({ Id: region.Id, Name: region.N, _CL: region.CL }); // Storing CL to easily retrieve competitions later if needed
            }
            return sportObj;
        });

        res.json(formatted);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const lang = getFonbetLang(req.query.langId);
        const data = await fetchFonbetList(lang);
        const tree = buildTree(data, 'line');
        const regionId = parseInt(req.params.id, 10);

        const formatted = [];
        for (const sport of tree) {
            const region = sport.CNT.find(r => r.Id === regionId);
            if (region) {
                for (const comp of region.CL) {
                    formatted.push({
                        TournamentId: comp.Id,
                        TournamentName: comp.N
                    });
                }
                break;
            }
        }

        res.json(formatted);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const lang = getFonbetLang(req.query.langId);
        const data = await fetchFonbetList(lang);
        const dict = await getFactorsDict(lang);
        const compId = parseInt(req.params.id, 10);

        const eventsList = [];
        if (data.events) {
            // Find all events in this segment
            const compEvents = data.events.filter(e => e.place === 'line' && e.level === 1 && e.sportId === compId);
            
            for (const ev of compEvents) {
                const eventObj = {
                    Id: ev.id,
                    N: `${ev.team1 || 'Team 1'} - ${ev.team2 || 'Team 2'}`,
                    D: ev.startTime * 1000,
                    StakeTypes: []
                };

                const factorsData = data.customFactors && data.customFactors.find(f => f.e === ev.id);
                if (factorsData && factorsData.factors) {
                    const mwMarket = { Id: 1, N: "Match Result", Stakes: [] };
                    const dcMarket = { Id: 2, N: "Double Chance", Stakes: [] };
                    const totals = {};
                    const handicaps = {};
                    const others = { Id: 999, N: "Other Markets", Stakes: [] };

                    for (const f of factorsData.factors) {
                        if (f.f === 921) mwMarket.Stakes.push({ Id: f.f, N: 'W1', SC: 1, F: f.v });
                        else if (f.f === 922) mwMarket.Stakes.push({ Id: f.f, N: 'X', SC: 2, F: f.v });
                        else if (f.f === 923) mwMarket.Stakes.push({ Id: f.f, N: 'W2', SC: 3, F: f.v });
                        
                        else if (f.f === 924) dcMarket.Stakes.push({ Id: f.f, N: '1X', SC: 4, F: f.v });
                        else if (f.f === 925) dcMarket.Stakes.push({ Id: f.f, N: '12', SC: 5, F: f.v });
                        else if (f.f === 926) dcMarket.Stakes.push({ Id: f.f, N: 'X2', SC: 6, F: f.v });
                        
                        else if (f.f === 930 || f.f === 931) {
                            const tName = f.pt || (f.p / 100).toString();
                            if (!totals[tName]) totals[tName] = { Id: 3000 + f.p, N: `Total ${tName}`, Stakes: [] };
                            totals[tName].Stakes.push({ Id: f.f, N: f.f === 930 ? 'Over' : 'Under', F: f.v, A: tName });
                        }
                        
                        else if (f.f === 1569 || f.f === 1572) {
                            const hMag = Math.abs(f.p / 100).toString();
                            if (!handicaps[hMag]) handicaps[hMag] = { Id: 4000 + Math.abs(f.p), N: `Handicap ${hMag}`, Stakes: [] };
                            handicaps[hMag].Stakes.push({ Id: f.f, N: f.f === 1569 ? `H1 (${f.pt})` : `H2 (${f.pt})`, F: f.v, A: f.pt });
                        }
                        
                        else {
                            const dictName = dict[f.f];
                            const baseName = dictName || `Option ${f.f}`;
                            const n = f.pt ? `${baseName} (${f.pt})` : baseName;
                            others.Stakes.push({ Id: f.f, N: n, F: f.v });
                        }
                    }

                    if (mwMarket.Stakes.length > 0) {
                        mwMarket.Stakes.sort((a, b) => a.SC - b.SC);
                        eventObj.StakeTypes.push(mwMarket);
                    }
                    if (dcMarket.Stakes.length > 0) {
                        dcMarket.Stakes.sort((a, b) => a.SC - b.SC);
                        eventObj.StakeTypes.push(dcMarket);
                    }
                    Object.values(totals).forEach(t => eventObj.StakeTypes.push(t));
                    Object.values(handicaps).forEach(h => eventObj.StakeTypes.push(h));
                    if (others.Stakes.length > 0) {
                        eventObj.StakeTypes.push(others);
                    }
                }
                
                eventsList.push(eventObj);
            }
        }

        res.json({ events: eventsList });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
