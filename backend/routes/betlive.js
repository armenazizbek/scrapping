const express = require('express');
const router = express.Router();

// Map frontend langId to Betlive language codes:
// languageId=1 is English, languageId=3 is Russian, fallback to 1 (English)
function getBetliveLang(langId) {
    const langMap = { 
        2: 1, // English -> 1
        1: 3, // Russian -> 3
        3: 1  // Armenian fallback to English -> 1
    };
    return langMap[langId] || 1;
}

// Replicate the high-fidelity browser headers & cookies from Betlive frontend for reliability
function getBetliveHeaders() {
    return {
        "accept": "application/json, text/plain, */*",
        "accept-language": "en,en-US;q=0.9,ru;q=0.8,und;q=0.7,hy;q=0.6",
        "priority": "u=1, i",
        "sec-ch-ua": "\"Chromium\";v=\"148\", \"Google Chrome\";v=\"148\", \"Not/A)Brand\";v=\"99\"",
        "sec-ch-ua-mobile": "?0",
        "sec-ch-ua-platform": "\"Windows\"",
        "sec-fetch-dest": "empty",
        "sec-fetch-mode": "cors",
        "sec-fetch-site": "same-origin",
        "cookie": "_gcl_au=1.1.2043791985.1780336043; _hjSessionUser_2885533=eyJpZCI6IjJhOTI1MjBkLTgyMjEtNTZhYS1iMmRjLTBjMDY0YWViNWRmYSIsImNyZWF0ZWQiOjE3ODAzMzYwNDM2NDYsImV4aXN0aW5nIjp0cnVlfQ==; _hjSession_2885533=eyJpZCI6ImYxOGZmM2Y5LTQ5YjEtNDY1NS05MTI4LWExZDJhM2ExM2U5YSIsImMiOjE3ODAzMzYwNDM2NDYsInMiOjEsInIiOjEsInNiIjowLCJzciI6MCwic2UiOjAsImZzIjoxLCJzcCI6MH0=; bl.connect.sid=s%3A7t5AzkUM6wwYaDML1G9cgft35MuDHaBr.T9nEzKALUsQ9bffOSTHT9weRh23JnZeZZB2fYlrumt4; _gid=GA1.2.793361004.1780336046; intercom-id-i9zfswli=a29e1bbb-3ed0-477d-8311-7c5c85c25d00; intercom-session-i9zfswli=; intercom-device-id-i9zfswli=4441e18e-b2b6-4e54-b546-fe3f2eab5adb; _ga=GA1.1.818996203.1780336044; mode=socket; __cflb=0H28unVAihnQBbE8naFgK7yMDkjsABqB2uExUR2qsdF; _ga_TKXYHG19VL=GS2.1.s1780336043$o1$g1$t1780336964$j60$l0$h1327705402",
        "Referer": "https://sportnew.betlive.com/ru-RU/live/eventview/-1",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36"
    };
}

// Memory mapping of countryId -> sportId to fetch leagues for a country
const countryIdToSportId = new Map();

// Memory mapping of eventId -> leagueId to fetch single event details
const eventIdToLeagueId = new Map();

// Convert Microsoft .NET DateTime Ticks (100ns units since 0001-01-01) to JS Milliseconds
function convertNetTicksToMs(ticks) {
    if (!ticks) return Date.now();
    const ticksOffset = 621355968000000000;
    return (ticks - ticksOffset) / 10000;
}

// Extract score from Betlive statistics
function getBetliveScore(statistics) {
    if (!statistics || !statistics.scores || statistics.scores.length === 0) return null;
    const matchScore = statistics.scores.find(s => s.scopeTypeId === 8);
    if (matchScore) {
        return `${matchScore.homeTeamScore} - ${matchScore.awayTeamScore}`;
    }
    const lastScore = statistics.scores[statistics.scores.length - 1];
    return `${lastScore.homeTeamScore} - ${lastScore.awayTeamScore}`;
}

// Fetches live events directly from Betlive
async function fetchLiveEvents(lang) {
    const url = `https://sportnew.betlive.com/api/event/getActiveLiveShortCategories?languageId=${lang}`;
    const res = await fetch(url, {
        headers: getBetliveHeaders()
    });
    if (!res.ok) throw new Error("Failed to fetch Betlive live events");
    return await res.json();
}

// ── LIVE & PRE-MATCH DETAILED MATCH ENDPOINT ──────────────────────────────────

router.get('/event/:id', async (req, res) => {
    try {
        const lang = getBetliveLang(req.query.langId);
        const eventId = parseInt(req.params.id, 10);
        let leagueId = eventIdToLeagueId.get(eventId);
        let isLive = false;

        // If not in the pre-match league cache, scan active live events to find it
        if (!leagueId) {
            const liveData = await fetchLiveEvents(lang);
            if (liveData) {
                for (const sport of liveData) {
                    if (sport.children) {
                        for (const league of sport.children) {
                            if (league.events) {
                                const found = league.events.find(e => e.id === eventId);
                                if (found) {
                                    leagueId = league.id;
                                    isLive = true;
                                    break;
                                }
                            }
                        }
                    }
                    if (leagueId) break;
                }
            }
        } else {
            // Check if this cached event is currently running live in live categories
            const liveData = await fetchLiveEvents(lang).catch(() => null);
            if (liveData) {
                for (const sport of liveData) {
                    if (sport.children) {
                        const league = sport.children.find(l => l.id === leagueId);
                        if (league && league.events && league.events.find(e => e.id === eventId)) {
                            isLive = true;
                            break;
                        }
                    }
                }
            }
        }

        if (!leagueId) {
            return res.json({});
        }

        const url = `https://sportnew.betlive.com/api/event/getLeagueEvents?leagueIds=${leagueId}&time=100&page=0&take=50&languageId=${lang}`;
        const response = await fetch(url, {
            headers: getBetliveHeaders()
        });

        if (!response.ok) {
            throw new Error(`Betlive event request failed with status ${response.status}`);
        }

        const data = await response.json();
        const leagueObj = data && data.find(l => l.id === leagueId);
        const foundEvent = leagueObj && leagueObj.events && leagueObj.events.find(e => e.id === eventId);

        if (!foundEvent) {
            return res.json({});
        }

        const result = {
            Id: foundEvent.id,
            N: foundEvent.name || `${foundEvent.homeTeamName} - ${foundEvent.awayTeamName}`,
            StakeTypes: []
        };

        // Format score and timer if live
        if (isLive || foundEvent.eventType === 2) {
            let scoreStr = null;
            let timeStr = null;
            let statusStr = null;

            if (foundEvent.statistics) {
                scoreStr = getBetliveScore(foundEvent.statistics);
                statusStr = foundEvent.statistics.currentScopeName || null;
            }
            
            if (foundEvent.currentTime !== undefined && foundEvent.currentTime !== null) {
                timeStr = `${Math.floor(foundEvent.currentTime / 60)}'`;
            }

            result.ScoreInfo = {
                ScoreStr: scoreStr,
                TimeStr: timeStr,
                StatusStr: statusStr
            };
        }

        if (foundEvent.markets) {
            for (const market of foundEvent.markets) {
                const stakes = [];

                if (market.outcomes) {
                    for (const outcome of market.outcomes) {
                        let scMap = null;
                        if (outcome.outcomeId === 1 || outcome.name === "1") scMap = 1;
                        else if (outcome.outcomeId === 2 || outcome.name === "X" || outcome.name === "x") scMap = 2;
                        else if (outcome.outcomeId === 3 || outcome.name === "2") scMap = 3;

                        stakes.push({
                            Id: outcome.id,
                            N: outcome.name,
                            F: outcome.odd,
                            SC: scMap,
                            A: market.argumentString || null
                        });
                    }
                }

                // Map "Match Winner" (outcomeId 1/2/3) to standard Result market (Id: 1)
                const marketName = market.name || "";
                const is1X2 = marketName.includes("Исход") || marketName.includes("1X2") || marketName.toLowerCase().includes("winner") || market.id === 1;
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
        console.error("[Betlive] Event Details Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betlive event details" });
    }
});

// ── LIVE SPORTS TREE ──────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        const lang = getBetliveLang(req.query.langId);
        const data = await fetchLiveEvents(lang);
        
        if (!data) {
            return res.json([]);
        }

        const formatted = [];

        for (const sport of data) {
            if (sport.eventCount <= 0 || !sport.children) continue;

            const sportObj = {
                Id: sport.id,
                N: sport.name,
                CNT: []
            };

            for (const league of sport.children) {
                if (!league.events || league.events.length === 0) continue;

                for (const event of league.events) {
                    const countryName = event.sportCountryName || "Other";
                    
                    // Find or create Country/Region inside Sport
                    let countryObj = sportObj.CNT.find(c => c.N === countryName);
                    if (!countryObj) {
                        countryObj = {
                            Id: event.countryLiveOrderPriority || (sportObj.CNT.length + 5000),
                            N: countryName,
                            CL: []
                        };
                        sportObj.CNT.push(countryObj);
                    }

                    // Find or create League/Competition inside Country
                    let compObj = countryObj.CL.find(l => l.Id === league.id);
                    if (!compObj) {
                        compObj = {
                            Id: league.id,
                            N: league.name,
                            E: []
                        };
                        countryObj.CL.push(compObj);
                    }

                    // Cache eventId to leagueId map
                    eventIdToLeagueId.set(event.id, league.id);

                    // Add Event/Match
                    const teams = event.name.split(' - ');
                    compObj.E.push({
                        Id: event.id,
                        N: event.name,
                        HT: teams[0] || event.homeTeamName || 'Home Team',
                        AT: teams[1] || event.awayTeamName || 'Away Team'
                    });
                }
            }

            if (sportObj.CNT.length > 0) {
                formatted.push(sportObj);
            }
        }

        res.json(formatted);
    } catch (e) {
        console.error("[Betlive] Live Sports Tree Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betlive live sports" });
    }
});

// ── PRE-MATCH ENDPOINTS ───────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        const lang = getBetliveLang(req.query.langId);
        const sportsUrl = `https://sportnew.betlive.com/api/category/getSportCategories?time=100&languageId=${lang}`;
        const response = await fetch(sportsUrl, {
            headers: getBetliveHeaders()
        });

        if (!response.ok) throw new Error("Failed to fetch Betlive sports categories");
        const sportsData = await response.json();

        // Map sports and their countries in parallel to keep loading time low
        const formattedSports = await Promise.all(
            sportsData.map(async (sport) => {
                if (sport.eventCount <= 0) return null;

                try {
                    const countriesUrl = `https://sportnew.betlive.com/api/category/getCountryCategories?time=100&sportId=${sport.id}&languageId=${lang}`;
                    const countriesRes = await fetch(countriesUrl, {
                        headers: getBetliveHeaders()
                    });
                    if (!countriesRes.ok) return null;
                    const countriesData = await countriesRes.json();

                    const groups = [];
                    for (const country of countriesData) {
                        if (country.eventCount <= 0) continue;
                        
                        // Map countryId to sportId in memory
                        countryIdToSportId.set(country.id, sport.id);
                        
                        groups.push({
                            Id: country.id,
                            Name: country.name
                        });
                    }

                    if (groups.length > 0) {
                        return {
                            SID: sport.id,
                            SN: sport.name,
                            Groups: groups
                        };
                    }
                } catch (e) {
                    console.error(`[Betlive] Sports mapping failed for sport ${sport.id}:`, e.message);
                }
                return null;
            })
        );

        res.json(formattedSports.filter(s => s));
    } catch (e) {
        console.error("[Betlive] Prematch Sports Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betlive prematch sports" });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const lang = getBetliveLang(req.query.langId);
        const countryId = parseInt(req.params.id, 10);
        const sportId = countryIdToSportId.get(countryId);

        if (!sportId) {
            return res.json([]);
        }

        const url = `https://sportnew.betlive.com/api/category/getCountryCategories?time=100&sportId=${sportId}&languageId=${lang}`;
        const response = await fetch(url, {
            headers: getBetliveHeaders()
        });

        if (!response.ok) throw new Error("Failed to fetch Betlive leagues");
        const countriesData = await response.json();

        const countryObj = countriesData.find(c => c.id === countryId);
        if (!countryObj || !countryObj.children) {
            return res.json([]);
        }

        const tournaments = countryObj.children
            .filter(l => l.eventCount > 0) // only active leagues
            .map(league => ({
                TournamentId: league.id,
                TournamentName: league.name
            }));

        res.json(tournaments);
    } catch (e) {
        console.error("[Betlive] Prematch Group Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betlive tournaments" });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const lang = getBetliveLang(req.query.langId);
        const leagueId = parseInt(req.params.id, 10);

        const url = `https://sportnew.betlive.com/api/event/getLeagueEvents?leagueIds=${leagueId}&time=100&page=0&take=50&languageId=${lang}`;
        const response = await fetch(url, {
            headers: getBetliveHeaders()
        });

        if (!response.ok) {
            throw new Error(`Betlive events request failed with status ${response.status}`);
        }

        const data = await response.json();
        const leagueObj = data && data.find(l => l.id === leagueId);
        const eventsList = [];

        if (leagueObj && leagueObj.events) {
            for (const event of leagueObj.events) {
                // Map eventId to parent leagueId in memory
                eventIdToLeagueId.set(event.id, leagueId);

                const stakeTypes = [];

                if (event.markets) {
                    for (const market of event.markets) {
                        const stakes = [];

                        if (market.outcomes) {
                            for (const outcome of market.outcomes) {
                                let scMap = null;
                                if (outcome.outcomeId === 1 || outcome.name === "1") scMap = 1;
                                else if (outcome.outcomeId === 2 || outcome.name === "X" || outcome.name === "x") scMap = 2;
                                else if (outcome.outcomeId === 3 || outcome.name === "2") scMap = 3;

                                stakes.push({
                                    Id: outcome.id,
                                    SC: scMap || outcome.name,
                                    F: outcome.odd
                                });
                            }
                        }

                        // Map "Match Winner" (outcomeId 1/2/3) to standard Result market (Id: 1)
                        const marketName = market.name || "";
                        const is1X2 = marketName.includes("Исход") || marketName.includes("1X2") || marketName.toLowerCase().includes("winner") || market.id === 1;
                        if (is1X2) {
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
                    N: event.name || `${event.homeTeamName} - ${event.awayTeamName}`,
                    D: convertNetTicksToMs(event.startDate),
                    StakeTypes: stakeTypes
                });
            }
        }

        res.json({ events: eventsList });
    } catch (e) {
        console.error("[Betlive] Prematch Tournament Error:", e.message);
        res.status(500).json({ error: "Failed to fetch Betlive matches" });
    }
});

module.exports = router;
