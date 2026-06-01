const express = require('express');
const router = express.Router();

// Memory caches to improve performance and keep navigation stable
const countryIdToSportId = new Map();
const eventIdToLeagueId = new Map();

const PINNACLE_HEADERS = {
    "accept": "application/json",
    "content-type": "application/json",
    "sec-ch-ua": "\"Chromium\";v=\"148\", \"Google Chrome\";v=\"148\", \"Not/A)Brand\";v=\"99\"",
    "sec-ch-ua-mobile": "?0",
    "sec-ch-ua-platform": "\"Windows\"",
    "x-api-key": "CmX2KcMrXuFmNg6YFbmTxE0y9CIrOi0R",
    "x-device-uuid": "b3a81b39-03857a13-321d57ea-62bc9d92",
    "Referer": "https://www.pinnacle.com/"
};

// American odds to Decimal odds converter
function convertAmericanToDecimal(price) {
    if (price === undefined || price === null || isNaN(price)) return null;
    let decimal;
    if (price > 0) {
        decimal = (price / 100) + 1;
    } else {
        decimal = (100 / Math.abs(price)) + 1;
    }
    return parseFloat(decimal.toFixed(2));
}

// Stable string hash generator to yield unique numerical country IDs
function getStringHash(str) {
    if (!str) return 99999;
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return Math.abs(hash % 100000);
}

// ── LIVE SPORTS TREE ──────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        console.log("[Pinnacle] Fetching live sports...");
        const sportsRes = await fetch("https://guest.api.arcadia.pinnacle.com/0.1/sports/live", {
            headers: PINNACLE_HEADERS
        });
        if (!sportsRes.ok) throw new Error(`Pinnacle live sports failed with status ${sportsRes.status}`);
        const sportsData = await sportsRes.json();

        // Get all active sports with matchups
        const activeSports = sportsData.filter(s => s.matchupCount > 0 && !s.isHidden);
        const formatted = [];

        await Promise.all(
            activeSports.map(async (sport) => {
                try {
                    const matchupsRes = await fetch(`https://guest.api.arcadia.pinnacle.com/0.1/sports/${sport.id}/matchups/live`, {
                        headers: PINNACLE_HEADERS
                    });
                    if (!matchupsRes.ok) return;
                    const matchups = await matchupsRes.json();

                    const sportObj = {
                        Id: sport.id,
                        N: sport.name,
                        CNT: []
                    };

                    matchups.forEach(matchup => {
                        if (!matchup.league || matchup.isHidden || matchup.type !== "matchup") return;

                        const countryName = matchup.league.group || "International";
                        const countryId = getStringHash(countryName);

                        // Find or create Country/Region inside Sport
                        let countryObj = sportObj.CNT.find(c => c.Id === countryId);
                        if (!countryObj) {
                            countryObj = {
                                Id: countryId,
                                N: countryName,
                                CL: []
                            };
                            sportObj.CNT.push(countryObj);
                        }

                        // Find or create League/Competition inside Country
                        let compObj = countryObj.CL.find(l => l.Id === matchup.league.id);
                        if (!compObj) {
                            compObj = {
                                Id: matchup.league.id,
                                N: matchup.league.name,
                                E: []
                            };
                            countryObj.CL.push(compObj);
                        }

                        // Parse Teams
                        const homeParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "home");
                        const awayParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "away");
                        const homeName = homeParticipant ? homeParticipant.name : "Home Team";
                        const awayName = awayParticipant ? awayParticipant.name : "Away Team";

                        // Cache eventId to leagueId
                        eventIdToLeagueId.set(matchup.id, matchup.league.id);

                        compObj.E.push({
                            Id: matchup.id,
                            N: `${homeName} - ${awayName}`,
                            HT: homeName,
                            AT: awayName
                        });
                    });

                    if (sportObj.CNT.length > 0) {
                        formatted.push(sportObj);
                    }
                } catch (err) {
                    console.error(`[Pinnacle] Failed to load live matchups for sport ${sport.id}:`, err.message);
                }
            })
        );

        // Sort for consistent rendering
        formatted.sort((a, b) => a.Id - b.Id);
        res.json(formatted);
    } catch (e) {
        console.error("[Pinnacle] Live Sports error:", e.message);
        res.status(500).json({ error: "Failed to fetch Pinnacle live sports tree" });
    }
});

// ── PRE-MATCH SPORTS TREE ─────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        console.log("[Pinnacle] Fetching prematch sports...");
        const sportsRes = await fetch("https://guest.api.arcadia.pinnacle.com/0.1/sports", {
            headers: PINNACLE_HEADERS
        });
        if (!sportsRes.ok) throw new Error(`Pinnacle prematch sports failed with status ${sportsRes.status}`);
        const sportsData = await sportsRes.json();

        // Get all active sports categories
        const activeSports = sportsData.filter(s => s.matchupCount > 0 && !s.isHidden);
        const formatted = [];

        await Promise.all(
            activeSports.map(async (sport) => {
                try {
                    const leaguesRes = await fetch(`https://guest.api.arcadia.pinnacle.com/0.1/sports/${sport.id}/leagues`, {
                        headers: PINNACLE_HEADERS
                    });
                    if (!leaguesRes.ok) return;
                    const leagues = await leaguesRes.json();

                    const sportObj = {
                        SID: sport.id,
                        SN: sport.name,
                        Groups: []
                    };

                    const seenGroups = new Set();
                    leagues.forEach(league => {
                        if (league.matchupCount <= 0 || league.isHidden) return;

                        const groupName = league.group || "International";
                        const groupId = getStringHash(groupName);

                        if (!seenGroups.has(groupId)) {
                            seenGroups.add(groupId);
                            sportObj.Groups.push({
                                Id: groupId,
                                Name: groupName
                            });

                            // Map groupId to sportId in memory
                            countryIdToSportId.set(groupId, sport.id);
                        }
                    });

                    if (sportObj.Groups.length > 0) {
                        formatted.push(sportObj);
                    }
                } catch (err) {
                    console.error(`[Pinnacle] Failed to load leagues for prematch sport ${sport.id}:`, err.message);
                }
            })
        );

        formatted.sort((a, b) => a.SID - b.SID);
        res.json(formatted);
    } catch (e) {
        console.error("[Pinnacle] Prematch Sports error:", e.message);
        res.status(500).json({ error: "Failed to fetch Pinnacle prematch sports" });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const countryId = parseInt(req.params.id, 10);
        const sportId = countryIdToSportId.get(countryId);
        if (!sportId) {
            return res.json([]);
        }

        const leaguesRes = await fetch(`https://guest.api.arcadia.pinnacle.com/0.1/sports/${sportId}/leagues`, {
            headers: PINNACLE_HEADERS
        });
        if (!leaguesRes.ok) throw new Error("Failed to fetch leagues for group");
        const leagues = await leaguesRes.json();

        const tournaments = leagues
            .filter(league => league.matchupCount > 0 && !league.isHidden && getStringHash(league.group || "International") === countryId)
            .map(league => ({
                TournamentId: league.id,
                TournamentName: league.name
            }));

        res.json(tournaments);
    } catch (e) {
        console.error("[Pinnacle] Prematch Group Leagues error:", e.message);
        res.status(500).json({ error: "Failed to fetch Pinnacle tournaments" });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const leagueId = parseInt(req.params.id, 10);

        // Fetch matchups and straight markets for the league concurrently to minimize latency
        const [matchupsRes, marketsRes] = await Promise.all([
            fetch(`https://guest.api.arcadia.pinnacle.com/0.1/leagues/${leagueId}/matchups`, { headers: PINNACLE_HEADERS }),
            fetch(`https://guest.api.arcadia.pinnacle.com/0.1/leagues/${leagueId}/markets/straight`, { headers: PINNACLE_HEADERS })
        ]);

        if (!matchupsRes.ok) throw new Error(`Matchups fetch failed with status ${matchupsRes.status}`);
        const matchups = await matchupsRes.json();

        let marketsList = [];
        if (marketsRes.ok) {
            marketsList = await marketsRes.json();
        }

        const eventsList = [];

        matchups.forEach(matchup => {
            if (matchup.isHidden || matchup.type !== "matchup") return;

            // Map eventId to leagueId
            eventIdToLeagueId.set(matchup.id, leagueId);

            // Group straight markets for this matchup
            const matchupMarkets = marketsList.filter(m => m.matchupId === matchup.id);
            const moneylineMarket = matchupMarkets.find(m => m.type === "moneyline" && m.period === 0);

            const stakes = [];
            if (moneylineMarket && moneylineMarket.prices) {
                const homePrice = moneylineMarket.prices.find(p => p.designation === "home")?.price;
                const drawPrice = moneylineMarket.prices.find(p => p.designation === "draw")?.price;
                const awayPrice = moneylineMarket.prices.find(p => p.designation === "away")?.price;

                if (homePrice !== undefined) stakes.push({ Id: matchup.id * 10 + 1, SC: 1, F: convertAmericanToDecimal(homePrice) });
                if (drawPrice !== undefined) stakes.push({ Id: matchup.id * 10 + 2, SC: 2, F: convertAmericanToDecimal(drawPrice) });
                if (awayPrice !== undefined) stakes.push({ Id: matchup.id * 10 + 3, SC: 3, F: convertAmericanToDecimal(awayPrice) });
            }

            const homeParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "home");
            const awayParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "away");
            const homeName = homeParticipant ? homeParticipant.name : "Home Team";
            const awayName = awayParticipant ? awayParticipant.name : "Away Team";

            eventsList.push({
                Id: matchup.id,
                N: `${homeName} - ${awayName}`,
                D: matchup.startTime ? Date.parse(matchup.startTime) : Date.now(),
                StakeTypes: stakes.length > 0 ? [{
                    Id: 1,
                    N: "Result",
                    Stakes: stakes
                }] : []
            });
        });

        res.json({ events: eventsList });
    } catch (e) {
        console.error("[Pinnacle] Prematch Matches error:", e.message);
        res.status(500).json({ error: "Failed to fetch Pinnacle league matches" });
    }
});

// ── DETAILED MATCH ENDPOINT (LIVE & PRE-MATCH) ──────────────────────────────

router.get('/event/:id', async (req, res) => {
    try {
        const eventId = parseInt(req.params.id, 10);

        const [matchupRes, marketsRes] = await Promise.all([
            fetch(`https://guest.api.arcadia.pinnacle.com/0.1/matchups/${eventId}`, { headers: PINNACLE_HEADERS }),
            fetch(`https://guest.api.arcadia.pinnacle.com/0.1/matchups/${eventId}/markets/straight`, { headers: PINNACLE_HEADERS })
        ]);

        if (!matchupRes.ok) throw new Error("Matchup not found in Pinnacle");
        const matchup = await matchupRes.json();

        let straightMarkets = [];
        if (marketsRes.ok) {
            straightMarkets = await marketsRes.json();
        }

        const homeParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "home");
        const awayParticipant = matchup.participants && matchup.participants.find(p => p.alignment === "away");
        const homeName = homeParticipant ? homeParticipant.name : "Home Team";
        const awayName = awayParticipant ? awayParticipant.name : "Away Team";

        const result = {
            Id: matchup.id,
            N: `${homeName} - ${awayName}`,
            StakeTypes: []
        };

        // Parse Live Scoreboard & Timer
        const isLive = matchup.isLive || matchup.status === "started";
        if (isLive) {
            const homeScore = homeParticipant?.state?.score;
            const awayScore = awayParticipant?.state?.score;
            let scoreStr = null;
            if (homeScore !== undefined && awayScore !== undefined) {
                scoreStr = `${homeScore} - ${awayScore}`;
            }

            const elapsedMinutes = matchup.state?.minutes;
            const elapsedPeriod = matchup.state?.state; // e.g. state: 1, 2, 3

            let statusStr = "Live";
            if (elapsedPeriod === 1) statusStr = "1st Half";
            else if (elapsedPeriod === 2) statusStr = "Half-Time";
            else if (elapsedPeriod === 3) statusStr = "2nd Half";

            result.ScoreInfo = {
                ScoreStr: scoreStr,
                TimeStr: elapsedMinutes !== undefined ? `${elapsedMinutes}'` : "Live",
                StatusStr: statusStr
            };
        }

        // Map straight markets into unified dashboard categories
        if (straightMarkets && straightMarkets.length > 0) {
            // Group by market type and point/alternate layout
            straightMarkets.forEach((market, idx) => {
                if (market.status !== "open" || !market.prices) return;

                const stakes = [];

                if (market.type === "moneyline" && market.period === 0) {
                    // Result 1X2 Market
                    const homePrice = market.prices.find(p => p.designation === "home")?.price;
                    const drawPrice = market.prices.find(p => p.designation === "draw")?.price;
                    const awayPrice = market.prices.find(p => p.designation === "away")?.price;

                    if (homePrice !== undefined) stakes.push({ Id: matchup.id * 1000 + 1, N: "1", F: convertAmericanToDecimal(homePrice), SC: 1 });
                    if (drawPrice !== undefined) stakes.push({ Id: matchup.id * 1000 + 2, N: "X", F: convertAmericanToDecimal(drawPrice), SC: 2 });
                    if (awayPrice !== undefined) stakes.push({ Id: matchup.id * 1000 + 3, N: "2", F: convertAmericanToDecimal(awayPrice), SC: 3 });

                    if (stakes.length > 0) {
                        result.StakeTypes.push({
                            Id: 1,
                            N: "Result",
                            Stakes: stakes
                        });
                    }
                } else if (market.type === "spread") {
                    // Spread (Handicap) Market
                    const homePriceObj = market.prices.find(p => p.designation === "home");
                    const awayPriceObj = market.prices.find(p => p.designation === "away");

                    if (homePriceObj && awayPriceObj) {
                        const hVal = homePriceObj.points;
                        const aVal = awayPriceObj.points;
                        const homeDec = convertAmericanToDecimal(homePriceObj.price);
                        const awayDec = convertAmericanToDecimal(awayPriceObj.price);

                        stakes.push({
                            Id: matchup.id * 1000 + 400 + idx,
                            N: `H1 (${hVal > 0 ? '+' + hVal : hVal})`,
                            F: homeDec,
                            SC: 40,
                            A: hVal.toString()
                        });
                        stakes.push({
                            Id: matchup.id * 1000 + 500 + idx,
                            N: `H2 (${aVal > 0 ? '+' + aVal : aVal})`,
                            F: awayDec,
                            SC: 41,
                            A: aVal.toString()
                        });

                        const periodSuffix = market.period > 0 ? ` [Period ${market.period}]` : "";
                        const handicapLabel = hVal !== undefined ? `Handicap (${hVal > 0 ? '+' + hVal : hVal})` : "Match Handicap";

                        result.StakeTypes.push({
                            Id: 4,
                            N: handicapLabel + periodSuffix,
                            Stakes: stakes
                        });
                    }
                } else if (market.type === "total") {
                    // Over/Under Market
                    const overObj = market.prices.find(p => p.designation === "over");
                    const underObj = market.prices.find(p => p.designation === "under");

                    if (overObj && underObj) {
                        const tVal = overObj.points;
                        const overDec = convertAmericanToDecimal(overObj.price);
                        const underDec = convertAmericanToDecimal(underObj.price);

                        stakes.push({
                            Id: matchup.id * 1000 + 600 + idx,
                            N: `Over ${tVal}`,
                            F: overDec,
                            SC: 50,
                            A: tVal.toString()
                        });
                        stakes.push({
                            Id: matchup.id * 1000 + 700 + idx,
                            N: `Under ${tVal}`,
                            F: underDec,
                            SC: 51,
                            A: tVal.toString()
                        });

                        const periodSuffix = market.period > 0 ? ` [Period ${market.period}]` : "";
                        result.StakeTypes.push({
                            Id: 5,
                            N: `Total (${tVal})` + periodSuffix,
                            Stakes: stakes
                        });
                    }
                }
            });
        }

        res.json(result);
    } catch (e) {
        console.error("[Pinnacle] Detailed event error:", e.message);
        res.status(500).json({ error: "Failed to fetch detailed event markets from Pinnacle" });
    }
});

module.exports = router;
