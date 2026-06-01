const express = require('express');
const router = express.Router();

const ADJARA_BASE = 'https://sportsbook.adjarabet.am/sportsbook/rest/v2';

// Map frontend langId to Adjarabet language codes
function getAdjarabetLang(langId) {
    const langMap = { 2: "en", 1: "ru", 3: "hy" };
    return langMap[langId] || "en";
}

const COMMON_HEADERS = {
    'Origin': 'https://sports.adjarabet.am',
    'Referer': 'https://sports.adjarabet.am/',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
};

async function fetchTree(lang) {
    const res = await fetch(`${ADJARA_BASE}/tree/?ln=${lang}`, { headers: COMMON_HEADERS });
    if (!res.ok) throw new Error("Failed to fetch Adjarabet tree");
    return await res.json();
}

async function fetchMatchesByLeague(leagueId, lang) {
    const res = await fetch(`${ADJARA_BASE}/matches/?marketGroup=basic&leagueId=${leagueId}&ln=${lang}`, { headers: COMMON_HEADERS });
    if (!res.ok) throw new Error("Failed to fetch Adjarabet matches for league");
    return await res.json();
}

async function fetchMatchEvent(eventId, lang) {
    const res = await fetch(`${ADJARA_BASE}/matches/${eventId}/?ln=${lang}`, { headers: COMMON_HEADERS });
    if (!res.ok) throw new Error("Failed to fetch Adjarabet event");
    return await res.json();
}

// ---------------------------
// LIVE ENDPOINTS
// ---------------------------
router.get('/sports', async (req, res) => {
    try {
        const lang = getAdjarabetLang(req.query.langId);
        const tree = await fetchTree(lang);
        const formattedTree = [];
        const leaguesToFetch = [];

        // 1. Build the skeleton structure and collect all leagues that have live matches
        for (const sport of tree) {
            if (!sport.inPlayMatchCount || sport.inPlayMatchCount === 0) continue;
            
            const sportObj = { Id: sport.id, N: sport.name, CNT: [] };
            
            if (sport.categories) {
                for (const cat of sport.categories) {
                    if (!cat.inPlayMatchCount || cat.inPlayMatchCount === 0) continue;
                    
                    const regionObj = { Id: cat.id, N: cat.name, CL: [] };
                    
                    if (cat.leagues) {
                        for (const league of cat.leagues) {
                            if (!league.inPlayMatchCount || league.inPlayMatchCount === 0) continue;
                            
                            const compObj = { Id: league.id, N: league.name, E: [] };
                            regionObj.CL.push(compObj);
                            
                            leaguesToFetch.push({
                                leagueId: league.id,
                                compObj: compObj
                            });
                        }
                    }
                    if (regionObj.CL.length > 0) {
                        sportObj.CNT.push(regionObj);
                    }
                }
            }
            if (sportObj.CNT.length > 0) {
                formattedTree.push(sportObj);
            }
        }

        // 2. Fetch all matches in parallel
        await Promise.all(
            leaguesToFetch.map(async (item) => {
                try {
                    const matches = await fetchMatchesByLeague(item.leagueId, lang);
                    const liveMatches = matches.filter(m => m.providerStatus !== 'not_started');
                    for (const m of liveMatches) {
                        item.compObj.E.push({
                            Id: m.id,
                            N: m.name || m.defaultName,
                            D: m.startDate
                        });
                    }
                } catch (e) {
                    console.error(`Error fetching league ${item.leagueId} matches:`, e.message);
                }
            })
        );

        // 3. Prune empty leagues, regions, and sports (those that ended up having 0 live events)
        const prunedTree = [];
        for (const sport of formattedTree) {
            const prunedCNT = [];
            for (const region of sport.CNT) {
                const prunedCL = region.CL.filter(league => league.E.length > 0);
                if (prunedCL.length > 0) {
                    prunedCNT.push({ ...region, CL: prunedCL });
                }
            }
            if (prunedCNT.length > 0) {
                prunedTree.push({ ...sport, CNT: prunedCNT });
            }
        }

        res.json(prunedTree);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch Adjarabet live sports" });
    }
});

router.get('/event/:id', async (req, res) => {
    try {
        const lang = getAdjarabetLang(req.query.langId);
        const eventId = req.params.id;
        const data = await fetchMatchEvent(eventId, lang);

        if (!data || !data.id) return res.json({});

        const result = {
            Id: data.id,
            N: data.name || data.defaultName,
            StakeTypes: []
        };

        if (data.odds && Array.isArray(data.odds)) {
            for (const m of data.odds) {
                const marketObj = {
                    Id: m.id,
                    N: m.name,
                    Stakes: []
                };

                if (m.outcomes && Array.isArray(m.outcomes)) {
                    for (const o of m.outcomes) {
                        let outcomeName = o.outcome;
                        
                        // Replace placeholders like {$competitor1}
                        if (outcomeName.includes('{$competitor1}') && data.competitors && data.competitors[0]) {
                            outcomeName = outcomeName.replace('{$competitor1}', data.competitors[0].name);
                        }
                        if (outcomeName.includes('{$competitor2}') && data.competitors && data.competitors[1]) {
                            outcomeName = outcomeName.replace('{$competitor2}', data.competitors[1].name);
                        }
                        
                        // Replace specifiers like {total}, {+hcp}, {-hcp}, {{+hcp}}
                        if (m.specifiers) {
                            outcomeName = outcomeName.replace(/\{+([+-]?)([a-zA-Z0-9_]+)\}+/g, (match, sign, key) => {
                                let valStr = m.specifiers[key];
                                if (valStr !== undefined) {
                                    let val = parseFloat(valStr);
                                    if (sign === '-') val = -val;
                                    
                                    if (sign && val > 0) return '+' + val;
                                    return val.toString();
                                }
                                return match;
                            });
                        }

                        let baseValue = null;
                        if (m.specifiers && m.specifiers.total) {
                            baseValue = m.specifiers.total;
                        } else if (m.specifiers && m.specifiers.hcp) {
                            baseValue = m.specifiers.hcp;
                        }

                        marketObj.Stakes.push({
                            Id: o.id,
                            N: outcomeName,
                            F: o.oddValue,
                            A: baseValue
                        });
                    }
                }
                
                if (marketObj.Stakes.length > 0) {
                    result.StakeTypes.push(marketObj);
                }
            }
        }

        res.json(result);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch Adjarabet event" });
    }
});

// ---------------------------
// PREMATCH ENDPOINTS
// ---------------------------
router.get('/prematch/sports', async (req, res) => {
    try {
        const lang = getAdjarabetLang(req.query.langId);
        const tree = await fetchTree(lang);
        const formattedSports = [];

        for (const sport of tree) {
            // Prematch matches: matches that are not inPlay
            const prematchCount = sport.matchCount - (sport.inPlayMatchCount || 0);
            if (prematchCount <= 0) continue;
            
            const sportObj = {
                SID: sport.id,
                SN: sport.name,
                Groups: []
            };
            
            if (sport.categories) {
                for (const cat of sport.categories) {
                    const catPrematch = cat.matchCount - (cat.inPlayMatchCount || 0);
                    if (catPrematch > 0) {
                        sportObj.Groups.push({ Id: cat.id, Name: cat.name, _CL: cat.leagues });
                    }
                }
            }
            
            formattedSports.push(sportObj);
        }
        res.json(formattedSports);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch Adjarabet prematch sports" });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const lang = getAdjarabetLang(req.query.langId);
        const sportId = parseInt(req.params.id, 10);
        const tree = await fetchTree(lang);
        const sport = tree.find(s => s.id === sportId);
        
        if (!sport || !sport.categories) return res.json([]);
        
        const regions = [];
        // The dashboard asks for regions for the given group.
        // Wait! The frontend requests /prematch/group/<groupId> not sportId!
        // `groupId` in frontend is `group.Id` (which is the Region/Category ID).
        // Let's find the specific category across the entire tree, or just use the category ID.
        // The URL is /prematch/group/:id.
        const catId = parseInt(req.params.id, 10);
        let category = null;
        for (const s of tree) {
            if (s.categories) {
                category = s.categories.find(c => c.id === catId);
                if (category) break;
            }
        }
        
        if (!category || !category.leagues) return res.json([]);
        
        const competitions = [];
        for (const league of category.leagues) {
            const lPrematch = league.matchCount - (league.inPlayMatchCount || 0);
            if (lPrematch <= 0) continue;
            
            competitions.push({
                TournamentId: league.id,
                TournamentName: league.name
            });
        }
        
        res.json(competitions);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch Adjarabet prematch regions" });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const lang = getAdjarabetLang(req.query.langId);
        const leagueId = parseInt(req.params.id, 10);
        const matches = await fetchMatchesByLeague(leagueId, lang);
        
        const result = [];
        // Only return prematch events
        const prematchMatches = matches.filter(m => m.providerStatus === 'not_started');
        
        // Wait, for prematch/tournament/:id, our frontend expects events and their basic odds
        // But the matches endpoint provides `odds` array for each match! We can map them directly here without extra requests.
        for (const data of prematchMatches) {
            const eventObj = {
                Id: data.id,
                N: data.name || data.defaultName,
                D: data.startDate,
                StakeTypes: []
            };
            
            if (data.odds && Array.isArray(data.odds)) {
                for (const m of data.odds) {
                    const marketObj = {
                        Id: m.id,
                        N: m.name,
                        Stakes: []
                    };

                    if (m.outcomes && Array.isArray(m.outcomes)) {
                        for (const o of m.outcomes) {
                            let outcomeName = o.outcome;
                            if (outcomeName.includes('{$competitor1}') && data.competitors && data.competitors[0]) {
                                outcomeName = outcomeName.replace('{$competitor1}', data.competitors[0].name);
                            }
                            if (outcomeName.includes('{$competitor2}') && data.competitors && data.competitors[1]) {
                                outcomeName = outcomeName.replace('{$competitor2}', data.competitors[1].name);
                            }
                            
                            // Replace specifiers like {total}, {+hcp}, {-hcp}, {{+hcp}}
                            if (m.specifiers) {
                                outcomeName = outcomeName.replace(/\{+([+-]?)([a-zA-Z0-9_]+)\}+/g, (match, sign, key) => {
                                    let valStr = m.specifiers[key];
                                    if (valStr !== undefined) {
                                        let val = parseFloat(valStr);
                                        if (sign === '-') val = -val;
                                        
                                        if (sign && val > 0) return '+' + val;
                                        return val.toString();
                                    }
                                    return match;
                                });
                            }
                            
                            let baseValue = null;
                            if (m.specifiers && m.specifiers.total) {
                                baseValue = m.specifiers.total;
                            } else if (m.specifiers && m.specifiers.hcp) {
                                baseValue = m.specifiers.hcp;
                            }

                            marketObj.Stakes.push({
                                Id: o.id,
                                N: outcomeName,
                                F: o.oddValue,
                                A: baseValue
                            });
                        }
                    }
                    if (marketObj.Stakes.length > 0) {
                        eventObj.StakeTypes.push(marketObj);
                    }
                }
            }
            result.push(eventObj);
        }
        
        res.json(result);
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Failed to fetch Adjarabet prematch events" });
    }
});

module.exports = router;
