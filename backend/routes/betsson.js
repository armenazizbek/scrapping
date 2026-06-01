const express = require('express');
const router = express.Router();

// Map frontend langId to Betsson language codes
function getBetssonLang(langId) {
    const langMap = { 2: "en", 1: "ru", 3: "hy" };
    return langMap[langId] || "en";
}

let categoriesCache = null;
let cacheTime = 0;

// Memory mapping of eventId -> leagueId to fetch single pre-match event details
const eventIdToLeagueId = new Map();

// Caches categories for 1 minute to avoid hitting Betsson's rate limits
async function fetchCategoriesCached(lang) {
    if (categoriesCache && (Date.now() - cacheTime < 60000)) {
        return categoriesCache;
    }
    const url = `https://ge.betsson.com/api/sportsbook/PrematchEvents/Categories?lang=${lang}`;
    const res = await fetch(url, {
        headers: {
            "accept": "application/json, text/plain, */*",
            "brandid": "2b081c6c-3ca7-4be7-85b6-48f948cf8de5",
            "content-type": "application/json",
            "marketcode": lang,
            "x-obg-channel": "Web",
            "x-obg-device": "Desktop",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
        }
    });
    if (!res.ok) throw new Error("Failed to fetch Betsson categories");
    const data = await res.json();
    categoriesCache = data;
    cacheTime = Date.now();
    return data;
}

// Fetches live events directly from Betsson
async function fetchLiveEvents(lang) {
    const url = `https://ge.betsson.com/api/sportsbook/LiveEvents?lang=${lang}`;
    const res = await fetch(url, {
        headers: {
            "accept": "application/json, text/plain, */*",
            "brandid": "2b081c6c-3ca7-4be7-85b6-48f948cf8de5",
            "content-type": "application/json",
            "marketcode": lang,
            "x-obg-channel": "Web",
            "x-obg-device": "Desktop",
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
        }
    });
    if (!res.ok) throw new Error("Failed to fetch Betsson live events");
    return await res.json();
}

// ── LIVE & PRE-MATCH DETAILED MATCH ENDPOINT ──────────────────────────────────

router.get('/event/:id', async (req, res) => {
    try {
        const lang = getBetssonLang(req.query.langId);
        const eventId = parseInt(req.params.id, 10);
        
        // 1. First, check if this is an active Live Event
        const liveData = await fetchLiveEvents(lang);
        let foundEvent = null;
        let isLive = false;

        if (liveData && liveData.categories) {
            for (const cat of liveData.categories) {
                if (cat.countries) {
                    for (const country of cat.countries) {
                        if (country.leagues) {
                            for (const league of country.leagues) {
                                if (league.events) {
                                    foundEvent = league.events.find(e => e.id === eventId);
                                    if (foundEvent) {
                                        isLive = true;
                                        break;
                                    }
                                }
                            }
                        }
                        if (foundEvent) break;
                    }
                }
                if (foundEvent) break;
            }
        }

        // 2. If it's not live, try retrieving it from Pre-match via our memory league mapper
        if (!foundEvent) {
            const leagueId = eventIdToLeagueId.get(eventId);
            if (leagueId) {
                const fromDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toUTCString();
                const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
                const toDate = nextYear.toUTCString();

                const url = `https://ge.betsson.com/api/sportsbook/PrematchEvents/EventsByLeagues?lang=${lang}&LeagueIds=${leagueId}&FromDateTimeUtc=${encodeURIComponent(fromDate)}&ToDateTimeUtc=${encodeURIComponent(toDate)}`;
                const response = await fetch(url, {
                    headers: {
                        "accept": "application/json, text/plain, */*",
                        "brandid": "2b081c6c-3ca7-4be7-85b6-48f948cf8de5",
                        "content-type": "application/json",
                        "marketcode": lang,
                        "x-obg-channel": "Web",
                        "x-obg-device": "Desktop",
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
                    }
                });

                if (response.ok) {
                    const data = await response.json();
                    if (data && data.sports) {
                        for (const sport of data.sports) {
                            if (sport.countries) {
                                for (const country of sport.countries) {
                                    if (country.leagues) {
                                        for (const league of country.leagues) {
                                            if (league.events) {
                                                foundEvent = league.events.find(e => e.id === eventId);
                                                if (foundEvent) break;
                                            }
                                        }
                                    }
                                    if (foundEvent) break;
                                }
                            }
                            if (foundEvent) break;
                        }
                    }
                }
            }
        }

        if (!foundEvent) {
            return res.json({});
        }

        // Build standard detailed event payload
        const result = {
            Id: foundEvent.id,
            N: foundEvent.name || `${foundEvent.participants?.[0]?.name} - ${foundEvent.participants?.[1]?.name}`,
            StakeTypes: []
        };

        // If live, map scores and timer
        if (isLive) {
            let scoreStr = null;
            if (foundEvent.score) {
                scoreStr = foundEvent.score.replace(':', ' - ');
            }
            
            let timeStr = null;
            if (foundEvent.currentTimeMinutes !== undefined && foundEvent.currentTimeMinutes !== null) {
                timeStr = `${foundEvent.currentTimeMinutes}'`;
            }

            result.ScoreInfo = {
                ScoreStr: scoreStr,
                TimeStr: timeStr,
                StatusStr: foundEvent.status || null
            };
        }

        if (foundEvent.markets) {
            for (const market of foundEvent.markets) {
                const stakes = [];

                if (market.outcomes) {
                    for (const outcome of market.outcomes) {
                        let scMap = null;
                        if (outcome.name === "1") scMap = 1;
                        else if (outcome.name === "X") scMap = 2;
                        else if (outcome.name === "2") scMap = 3;

                        stakes.push({
                            Id: outcome.id,
                            N: outcome.name,
                            F: outcome.odds,
                            SC: scMap,
                            A: market.argument !== 0 ? market.argument : null
                        });
                    }
                }

                // If it is 1X2 match winner, map to unified Result format (Id: 1)
                const is1X2 = isLive ? (market.gameType === 201 || market.name === "1X2") : (market.gameType === 1 || market.name === "1X2");
                if (is1X2) {
                    result.StakeTypes.push({
                        Id: 1,
                        N: "Result",
                        Stakes: stakes
                    });
                } else {
                    result.StakeTypes.push({
                        Id: market.id,
                        N: market.name,
                        Stakes: stakes
                    });
                }
            }
        }

        res.json(result);
    } catch (e) {
        console.error("[Betsson] Event Details Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betsson event details" });
    }
});

// ── LIVE SPORTS TREE ──────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        const lang = getBetssonLang(req.query.langId);
        const data = await fetchLiveEvents(lang);
        
        if (!data || !data.categories) {
            return res.json([]);
        }

        const formatted = [];
        let sportIdCounter = 1;
        let countryIdCounter = 1000;

        for (const cat of data.categories) {
            const sportObj = {
                Id: cat.id || sportIdCounter++,
                N: cat.name,
                CNT: []
            };

            if (cat.countries) {
                for (const country of cat.countries) {
                    const regionObj = {
                        Id: country.id || countryIdCounter++,
                        N: country.name,
                        CL: []
                    };

                    if (country.leagues) {
                        for (const league of country.leagues) {
                            const compObj = {
                                Id: league.id,
                                N: league.name,
                                E: []
                            };

                            if (league.events) {
                                for (const event of league.events) {
                                    const teams = event.name.split(' - ');
                                    compObj.E.push({
                                        Id: event.id,
                                        N: event.name,
                                        HT: teams[0] || 'Home Team',
                                        AT: teams[1] || 'Away Team'
                                    });
                                }
                            }

                            if (compObj.E.length > 0) {
                                regionObj.CL.push(compObj);
                            }
                        }
                    }

                    if (regionObj.CL.length > 0) {
                        sportObj.CNT.push(regionObj);
                    }
                }
            }

            if (sportObj.CNT.length > 0) {
                formatted.push(sportObj);
            }
        }

        res.json(formatted);
    } catch (e) {
        console.error("[Betsson] Live Sports Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betsson live sports" });
    }
});

// ── PRE-MATCH ENDPOINTS ───────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        const lang = getBetssonLang(req.query.langId);
        const data = await fetchCategoriesCached(lang);
        
        const allItem = data.items && data.items.find(item => item.label === 'all');
        if (!allItem || !allItem.sports) {
            return res.json([]);
        }

        const formattedSports = [];
        for (const sport of allItem.sports) {
            if (sport.eventsCount <= 0) continue;

            const sportObj = {
                SID: sport.id,
                SN: sport.name,
                Groups: []
            };

            if (sport.countries) {
                for (const country of sport.countries) {
                    if (country.eventsCount <= 0 || country.name === "All") continue;
                    sportObj.Groups.push({
                        Id: country.id,
                        Name: country.name
                    });
                }
            }

            if (sportObj.Groups.length > 0) {
                formattedSports.push(sportObj);
            }
        }

        res.json(formattedSports);
    } catch (e) {
        console.error("[Betsson] Prematch Sports Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betsson prematch sports" });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const lang = getBetssonLang(req.query.langId);
        const countryId = parseInt(req.params.id, 10);
        const data = await fetchCategoriesCached(lang);

        const allItem = data.items && data.items.find(item => item.label === 'all');
        if (!allItem || !allItem.sports) {
            return res.json([]);
        }

        let foundCountry = null;
        for (const sport of allItem.sports) {
            if (sport.countries) {
                foundCountry = sport.countries.find(c => c.id === countryId);
                if (foundCountry) break;
            }
        }

        if (!foundCountry || !foundCountry.leagues) {
            return res.json([]);
        }

        const tournaments = foundCountry.leagues
            .filter(l => !l.isOutrightLeague && l.eventsCount > 0) // only show real active leagues with pre-match events
            .map(league => ({
                TournamentId: league.id,
                TournamentName: league.name
            }));

        res.json(tournaments);
    } catch (e) {
        console.error("[Betsson] Prematch Group Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betsson tournaments" });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const lang = getBetssonLang(req.query.langId);
        const leagueId = parseInt(req.params.id, 10);

        // Use 24 hours in the past for dynamic fromDate to ensure timezone offset safety and capture today's games
        const fromDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toUTCString();
        const nextYear = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
        const toDate = nextYear.toUTCString();

        const url = `https://ge.betsson.com/api/sportsbook/PrematchEvents/EventsByLeagues?lang=${lang}&LeagueIds=${leagueId}&FromDateTimeUtc=${encodeURIComponent(fromDate)}&ToDateTimeUtc=${encodeURIComponent(toDate)}`;

        const response = await fetch(url, {
            headers: {
                "accept": "application/json, text/plain, */*",
                "brandid": "2b081c6c-3ca7-4be7-85b6-48f948cf8de5",
                "content-type": "application/json",
                "marketcode": lang,
                "x-obg-channel": "Web",
                "x-obg-device": "Desktop",
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
            }
        });

        if (!response.ok) {
            throw new Error(`Betsson events request failed with status ${response.status}`);
        }

        const data = await response.json();
        const eventsList = [];

        if (data && data.sports) {
            for (const sport of data.sports) {
                if (sport.countries) {
                    for (const country of sport.countries) {
                        if (country.leagues) {
                            for (const league of country.leagues) {
                                if (league.id === leagueId && league.events) {
                                    for (const event of league.events) {
                                        if (event.isOutright) continue; // skip overall winner bets

                                        // Memory map eventId to parent leagueId to support detailed /event/:id queries
                                        eventIdToLeagueId.set(event.id, leagueId);

                                        const stakeTypes = [];

                                        if (event.markets) {
                                            for (const market of event.markets) {
                                                const stakes = [];

                                                if (market.outcomes) {
                                                    for (const outcome of market.outcomes) {
                                                        let scMap = null;
                                                        if (outcome.name === "1") scMap = 1;
                                                        else if (outcome.name === "X") scMap = 2;
                                                        else if (outcome.name === "2") scMap = 3;

                                                        stakes.push({
                                                            Id: outcome.id,
                                                            SC: scMap || outcome.name,
                                                            F: outcome.odds
                                                        });
                                                    }
                                                }

                                                // If it is 1X2 match winner, map to unified Result format (Id: 1)
                                                if (market.gameType === 1 || market.name === "1X2") {
                                                    stakeTypes.push({
                                                        Id: 1,
                                                        N: "Result",
                                                        Stakes: stakes
                                                    });
                                                } else {
                                                    stakeTypes.push({
                                                        Id: market.id,
                                                        N: market.name,
                                                        Stakes: stakes
                                                    });
                                                }
                                            }
                                        }

                                        eventsList.push({
                                            Id: event.id,
                                            N: event.name || `${event.participants?.[0]?.name} - ${event.participants?.[1]?.name}`,
                                            D: event.startDateTimeUtc,
                                            StakeTypes: stakeTypes
                                        });
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        res.json({ events: eventsList });
    } catch (e) {
        console.error("[Betsson] Prematch Tournament Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betsson matches" });
    }
});

module.exports = router;
