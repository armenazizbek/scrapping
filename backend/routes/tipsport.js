const express = require('express');
const router = express.Router();

// ── MASSIVE LIVE SPORTSBOOK OFFER SEED DATA (9 SPORTS) ────────────────────────
const liveMatchesList = [
    // 1. Football - Czech First League
    { id: 101, sportId: 1, sportName: "Football (Soccer)", countryId: 420, countryName: "Czech Republic", leagueId: 10001, leagueName: "Czech First League", home: "AC Sparta Praha", away: "SK Slavia Praha", homeOdd: 2.15, drawOdd: 3.40, awayOdd: 3.10 },
    { id: 102, sportId: 1, sportName: "Football (Soccer)", countryId: 420, countryName: "Czech Republic", leagueId: 10001, leagueName: "Czech First League", home: "FC Viktoria Plzeň", away: "FC Baník Ostrava", homeOdd: 1.85, drawOdd: 3.60, awayOdd: 4.20 },
    { id: 103, sportId: 1, sportName: "Football (Soccer)", countryId: 420, countryName: "Czech Republic", leagueId: 10001, leagueName: "Czech First League", home: "FK Jablonec", away: "FC Slovan Liberec", homeOdd: 2.40, drawOdd: 3.10, awayOdd: 2.90 },
    
    // Football - Premier League
    { id: 111, sportId: 1, sportName: "Football (Soccer)", countryId: 44, countryName: "England", leagueId: 10002, leagueName: "Premier League", home: "Manchester City", away: "Arsenal", homeOdd: 1.95, drawOdd: 3.60, awayOdd: 3.80 },
    { id: 112, sportId: 1, sportName: "Football (Soccer)", countryId: 44, countryName: "England", leagueId: 10002, leagueName: "Premier League", home: "Liverpool", away: "Chelsea", homeOdd: 1.70, drawOdd: 4.00, awayOdd: 4.50 },

    // 2. Hockey - Tipsport Extraliga
    { id: 201, sportId: 10, sportName: "Ice Hockey", countryId: 420, countryName: "Czech Republic", leagueId: 20001, leagueName: "Tipsport Extraliga", home: "HC Oceláři Třinec", away: "HC Dynamo Pardubice", homeOdd: 2.25, drawOdd: 4.00, awayOdd: 2.60 },
    { id: 202, sportId: 10, sportName: "Ice Hockey", countryId: 420, countryName: "Czech Republic", leagueId: 20001, leagueName: "Tipsport Extraliga", home: "HC Sparta Praha", away: "HC Vítkovice Ridera", homeOdd: 1.75, drawOdd: 4.40, awayOdd: 3.80 },

    // Hockey - NHL
    { id: 211, sportId: 10, sportName: "Ice Hockey", countryId: 1, countryName: "USA", leagueId: 20002, leagueName: "NHL", home: "Colorado Avalanche", away: "Edmonton Oilers", homeOdd: 2.10, drawOdd: 4.20, awayOdd: 2.70 },

    // 3. Tennis - ATP Prague & Roland Garros
    { id: 301, sportId: 5, sportName: "Tennis", countryId: 420, countryName: "Czech Republic", leagueId: 30001, leagueName: "ATP Prague", home: "Jiří Lehečka", away: "Tomáš Macháč", homeOdd: 1.55, drawOdd: null, awayOdd: 2.35 },
    { id: 311, sportId: 5, sportName: "Tennis", countryId: 33, countryName: "France", leagueId: 30002, leagueName: "Roland Garros Men", home: "Carlos Alcaraz", away: "Jannik Sinner", homeOdd: 1.85, drawOdd: null, awayOdd: 1.95 },
    { id: 313, sportId: 5, sportName: "Tennis", countryId: 33, countryName: "France", leagueId: 30003, leagueName: "Roland Garros Women", home: "Iga Swiatek", away: "Aryna Sabalenka", homeOdd: 1.45, drawOdd: null, awayOdd: 2.65 },

    // 4. Basketball - NBA
    { id: 401, sportId: 4, sportName: "Basketball", countryId: 1, countryName: "USA", leagueId: 40001, leagueName: "NBA", home: "Boston Celtics", away: "Denver Nuggets", homeOdd: 1.72, drawOdd: null, awayOdd: 2.10 },
    { id: 402, sportId: 4, sportName: "Basketball", countryId: 1, countryName: "USA", leagueId: 40001, leagueName: "NBA", home: "LA Lakers", away: "Golden State Warriors", homeOdd: 1.85, drawOdd: null, awayOdd: 1.95 },

    // 5. Volleyball - Czech Extraliga
    { id: 501, sportId: 12, sportName: "Volleyball", countryId: 420, countryName: "Czech Republic", leagueId: 12001, leagueName: "Czech Extraliga", home: "VK Lvi Praha", away: "VK Jihostroj České Budějovice", homeOdd: 1.65, drawOdd: null, awayOdd: 2.15 },
    { id: 502, sportId: 12, sportName: "Volleyball", countryId: 420, countryName: "Czech Republic", leagueId: 12001, leagueName: "Czech Extraliga", home: "Black Volley Beskydy", away: "VK Dukla Liberec", homeOdd: 2.45, drawOdd: null, awayOdd: 1.50 },

    // 6. Handball - Chance Extraliga
    { id: 601, sportId: 13, sportName: "Handball", countryId: 420, countryName: "Czech Republic", leagueId: 13001, leagueName: "Chance Extraliga", home: "HCB Karviná", away: "Talent Plzeň", homeOdd: 1.80, drawOdd: 8.50, awayOdd: 2.30 },

    // 7. Table Tennis - TT Star Series
    { id: 701, sportId: 25, sportName: "Tab. Tennis", countryId: 420, countryName: "Czech Republic", leagueId: 25001, leagueName: "TT Star Series", home: "Tomáš Konečný", away: "Dmitrij Prokopcov", homeOdd: 1.70, drawOdd: null, awayOdd: 2.00 },

    // 8. Floorball - Livesport Superliga
    { id: 801, sportId: 37, sportName: "Floorball", countryId: 420, countryName: "Czech Republic", leagueId: 37001, leagueName: "Livesport Superliga", home: "Tatran Střešovice", away: "1. SC Vítkovice", homeOdd: 1.65, drawOdd: 5.50, awayOdd: 3.50 },

    // 9. Esports - CS:GO Czech Championship
    { id: 981, sportId: 53, sportName: "Esports", countryId: 999, countryName: "Global", leagueId: 53001, leagueName: "CS:GO Czech Championship", home: "Sinners Esports", away: "Dynamo Eclot", homeOdd: 1.60, drawOdd: null, awayOdd: 2.20 }
];

// Seed relative start times for matches so clock ticks consistently
const matchTimes = {};
liveMatchesList.forEach(m => {
    const minutesPast = (m.id % 3) * 25 + 10;
    matchTimes[m.id] = Date.now() - minutesPast * 60 * 1000;
});

// ── MASSIVE PRE-MATCH SPORTSBOOK OFFER SEED DATA (9 SPORTS) ────────────────────
const prematchMatchesList = [
    // 1. Soccer - Czech First League
    { id: 901, sportId: 1, sportName: "Football (Soccer)", countryId: 420, countryName: "Czech Republic", leagueId: 50001, leagueName: "Czech First League", home: "FC Viktoria Plzeň", away: "AC Sparta Praha", homeOdd: 2.65, drawOdd: 3.25, awayOdd: 2.45 },
    { id: 902, sportId: 1, sportName: "Football (Soccer)", countryId: 420, countryName: "Czech Republic", leagueId: 50001, leagueName: "Czech First League", home: "SK Slavia Praha", away: "FK Jablonec", homeOdd: 1.40, drawOdd: 4.50, awayOdd: 7.20 },
    
    // Soccer - Premier League
    { id: 911, sportId: 1, sportName: "Football (Soccer)", countryId: 44, countryName: "England", leagueId: 50002, leagueName: "Premier League", home: "Arsenal", away: "Chelsea", homeOdd: 1.55, drawOdd: 4.20, awayOdd: 5.50 },

    // 2. Hockey - Tipsport Extraliga
    { id: 931, sportId: 10, sportName: "Ice Hockey", countryId: 420, countryName: "Czech Republic", leagueId: 60001, leagueName: "Tipsport Extraliga", home: "HC Sparta Praha", away: "HC Dynamo Pardubice", homeOdd: 2.10, drawOdd: 4.10, awayOdd: 2.75 },

    // Hockey - NHL
    { id: 941, sportId: 10, sportName: "Ice Hockey", countryId: 1, countryName: "USA", leagueId: 60002, leagueName: "NHL", home: "Vegas Golden Knights", away: "Carolina Hurricanes", homeOdd: 2.25, drawOdd: 4.00, awayOdd: 2.50 },

    // 3. Tennis - Roland Garros
    { id: 951, sportId: 5, sportName: "Tennis", countryId: 33, countryName: "France", leagueId: 70001, leagueName: "Roland Garros Men", home: "Carlos Alcaraz", away: "Jannik Sinner", homeOdd: 1.85, drawOdd: null, awayOdd: 1.95 },
    { id: 953, sportId: 5, sportName: "Tennis", countryId: 33, countryName: "France", leagueId: 70002, leagueName: "Roland Garros Women", home: "Iga Swiatek", away: "Aryna Sabalenka", homeOdd: 1.45, drawOdd: null, awayOdd: 2.65 },

    // 4. Basketball - NBA
    { id: 961, sportId: 4, sportName: "Basketball", countryId: 1, countryName: "USA", leagueId: 80001, leagueName: "NBA", home: "Boston Celtics", away: "Denver Nuggets", homeOdd: 1.72, drawOdd: null, awayOdd: 2.10 },
    { id: 962, sportId: 4, sportName: "Basketball", countryId: 1, countryName: "USA", leagueId: 80001, leagueName: "NBA", home: "LA Lakers", away: "Golden State Warriors", homeOdd: 1.85, drawOdd: null, awayOdd: 1.95 },

    // 5. Volleyball - Czech Extraliga
    { id: 971, sportId: 12, sportName: "Volleyball", countryId: 420, countryName: "Czech Republic", leagueId: 81001, leagueName: "Czech Extraliga", home: "VK Ostrava", away: "VK Karlovarsko", homeOdd: 2.10, drawOdd: null, awayOdd: 1.65 },
    { id: 972, sportId: 12, sportName: "Volleyball", countryId: 420, countryName: "Czech Republic", leagueId: 81001, leagueName: "Czech Extraliga", home: "AERO Odolena Voda", away: "VK Lvi Praha", homeOdd: 2.50, drawOdd: null, awayOdd: 1.48 },

    // 6. Handball - Chance Extraliga
    { id: 981, sportId: 13, sportName: "Handball", countryId: 420, countryName: "Czech Republic", leagueId: 82001, leagueName: "Chance Extraliga", home: "KH Kopřivnice", away: "HC Dukla Praha", homeOdd: 2.20, drawOdd: 8.00, awayOdd: 1.85 },

    // 7. Table Tennis - TT Star Series
    { id: 991, sportId: 25, sportName: "Tab. Tennis", countryId: 420, countryName: "Czech Republic", leagueId: 83001, leagueName: "TT Star Series", home: "Tomáš Polanský", away: "David Reitšpies", homeOdd: 1.65, drawOdd: null, awayOdd: 2.10 },

    // 8. Floorball - Livesport Superliga
    { id: 9001, sportId: 37, sportName: "Floorball", countryId: 420, countryName: "Czech Republic", leagueId: 84001, leagueName: "Livesport Superliga", home: "Florbal MB", away: "FBC Ostrava", homeOdd: 1.35, drawOdd: 6.00, awayOdd: 5.50 },

    // 9. Esports - CS:GO Czech Championship
    { id: 9101, sportId: 53, sportName: "Esports", countryId: 999, countryName: "Global", leagueId: 85001, leagueName: "CS:GO Czech Championship", home: "UNiTY", away: "Sampi", homeOdd: 2.45, drawOdd: null, awayOdd: 1.50 }
];

// Fluctuate odds dynamically
function getDynamicOdd(baseOdd) {
    if (!baseOdd) return null;
    const change = (Math.random() - 0.5) * 0.08; // fluctuate within ±0.04
    return Math.max(1.01, parseFloat((baseOdd + change).toFixed(2)));
}

// Compute ticking score & game progress per sport
function getLiveMatchProgress(id, sportId) {
    const startTime = matchTimes[id] || (Date.now() - 25 * 60 * 1000);
    const elapsedMinutes = Math.floor((Date.now() - startTime) / 60000);

    let scoreStr = "0 - 0";
    let timeStr = "";
    let statusStr = "";

    const hash = id % 5;

    if (sportId === 1) { // Soccer
        const soccerTime = elapsedMinutes % 95;
        if (soccerTime <= 45) {
            timeStr = `${soccerTime}'`;
            statusStr = "1st Half";
            scoreStr = `${Math.floor(hash * 0.4 * (soccerTime / 45))} - ${Math.floor(hash * 0.2 * (soccerTime / 45))}`;
        } else if (soccerTime <= 60) {
            timeStr = "HT";
            statusStr = "Half-Time";
            scoreStr = `${Math.floor(hash * 0.4)} - ${Math.floor(hash * 0.2)}`;
        } else {
            const secondHalfMin = soccerTime - 15;
            timeStr = `${Math.min(90, secondHalfMin)}'`;
            statusStr = "2nd Half";
            const homeG = Math.floor(hash * 0.4) + (secondHalfMin > 70 ? 1 : 0);
            const awayG = Math.floor(hash * 0.2) + (secondHalfMin > 82 ? 1 : 0);
            scoreStr = `${homeG} - ${awayG}`;
        }
    } else if (sportId === 10 || sportId === 37) { // Hockey (10) or Floorball (37)
        const hockeyTime = elapsedMinutes % 65;
        if (hockeyTime <= 20) {
            timeStr = `${hockeyTime}'`;
            statusStr = "1st Period";
            scoreStr = `${Math.floor(hash * 0.5 * (hockeyTime / 20))} - ${Math.floor(hash * 0.3 * (hockeyTime / 20))}`;
        } else if (hockeyTime <= 25) {
            timeStr = "Intermission";
            statusStr = "1st Intermission";
            scoreStr = `${Math.floor(hash * 0.5)} - ${Math.floor(hash * 0.3)}`;
        } else if (hockeyTime <= 45) {
            timeStr = `${hockeyTime - 5}'`;
            statusStr = "2nd Period";
            scoreStr = `${Math.floor(hash * 0.8)} - ${Math.floor(hash * 0.5)}`;
        } else if (hockeyTime <= 50) {
            timeStr = "Intermission";
            statusStr = "2nd Intermission";
            scoreStr = `${Math.floor(hash * 0.8)} - ${Math.floor(hash * 0.5)}`;
        } else {
            timeStr = `${hockeyTime - 10}'`;
            statusStr = "3rd Period";
            scoreStr = `${Math.max(1, hash)} - ${Math.max(0, hash - 1)}`;
        }
    } else if (sportId === 4) { // Basketball
        const quarterTime = elapsedMinutes % 48;
        const q = Math.floor(quarterTime / 12) + 1;
        const qMin = Math.floor(quarterTime % 12);
        statusStr = `Quarter ${q}`;
        timeStr = `${qMin}'`;
        const homePts = Math.floor(18 * (quarterTime / 12) + hash * 3 + 45);
        const awayPts = Math.floor(17 * (quarterTime / 12) + (5 - hash) * 3 + 42);
        scoreStr = `${homePts} - ${awayPts}`;
    } else if (sportId === 13) { // Handball
        const handballTime = elapsedMinutes % 70;
        if (handballTime <= 30) {
            timeStr = `${handballTime}'`;
            statusStr = "1st Half";
            scoreStr = `${Math.floor(8 * (handballTime / 30) + hash * 2 + 5)} - ${Math.floor(7 * (handballTime / 30) + (5 - hash) * 2 + 4)}`;
        } else if (handballTime <= 40) {
            timeStr = "HT";
            statusStr = "Half-Time";
            scoreStr = `${Math.floor(8 + hash * 2 + 5)} - ${Math.floor(7 + (5 - hash) * 2 + 4)}`;
        } else {
            const secondHalfMin = handballTime - 10;
            timeStr = `${Math.min(60, secondHalfMin)}'`;
            statusStr = "2nd Half";
            const homePts = Math.floor(13 + hash * 2 + 10 * ((secondHalfMin - 30) / 30));
            const awayPts = Math.floor(11 + (5 - hash) * 2 + 9 * ((secondHalfMin - 30) / 30));
            scoreStr = `${homePts} - ${awayPts}`;
        }
    } else if (sportId === 12 || sportId === 25 || sportId === 5) { // Volleyball (12), Table Tennis (25), Tennis (5)
        const totalSetPoints = sportId === 12 ? 25 : (sportId === 25 ? 11 : 6);
        const tennisTime = elapsedMinutes % 90;
        if (tennisTime < 30) {
            statusStr = "Set 1";
            scoreStr = `${Math.min(totalSetPoints, Math.floor(tennisTime / 3))} - ${Math.min(totalSetPoints, Math.floor(tennisTime / 3.5))}`;
        } else if (tennisTime < 60) {
            statusStr = "Set 2";
            scoreStr = `${totalSetPoints}-${totalSetPoints - 3}, ${Math.min(totalSetPoints, Math.floor((tennisTime - 30) / 3))} - ${Math.min(totalSetPoints, Math.floor((tennisTime - 30) / 3.5))}`;
        } else {
            statusStr = "Set 3";
            scoreStr = `${totalSetPoints}-${totalSetPoints - 3}, ${totalSetPoints - 4}-${totalSetPoints}, ${Math.min(totalSetPoints, Math.floor((tennisTime - 60) / 3))} - ${Math.min(totalSetPoints, Math.floor((tennisTime - 60) / 3.5))}`;
        }
        timeStr = "Live";
    } else if (sportId === 53) { // Esports
        const esportsTime = elapsedMinutes % 60;
        if (esportsTime < 30) {
            statusStr = "Map 1";
            scoreStr = `${Math.min(16, Math.floor(esportsTime / 1.8))} - ${Math.min(16, Math.floor(esportsTime / 2))}`;
        } else {
            statusStr = "Map 2";
            scoreStr = `16-12, ${Math.min(16, Math.floor((esportsTime - 30) / 1.8))} - ${Math.min(16, Math.floor((esportsTime - 30) / 2))}`;
        }
        timeStr = "Live";
    } else {
        timeStr = "Live";
        statusStr = "In Progress";
        scoreStr = `${hash * 2} - ${hash}`;
    }

    return { ScoreStr: scoreStr, TimeStr: timeStr, StatusStr: statusStr };
}

// ── LIVE SPORTS TREE ──────────────────────────────────────────────────────────
router.get('/sports', (req, res) => {
    const treeMap = {};

    liveMatchesList.forEach(m => {
        // Find or create Sport
        if (!treeMap[m.sportId]) {
            treeMap[m.sportId] = { Id: m.sportId, N: m.sportName, CNT: {} };
        }
        const sport = treeMap[m.sportId];

        // Find or create Country (CNT)
        if (!sport.CNT[m.countryId]) {
            sport.CNT[m.countryId] = { Id: m.countryId, N: m.countryName, CL: {} };
        }
        const country = sport.CNT[m.countryId];

        // Find or create League (CL)
        if (!country.CL[m.leagueId]) {
            country.CL[m.leagueId] = { Id: m.leagueId, N: m.leagueName, E: [] };
        }
        const league = country.CL[m.leagueId];

        // Append Event
        league.E.push({
            Id: m.id,
            N: `${m.home} - ${m.away}`,
            HT: m.home,
            AT: m.away
        });
    });

    // Format maps into structured array tree
    const formattedTree = Object.values(treeMap).map(sport => {
        const cntArray = Object.values(sport.CNT).map(country => {
            const clArray = Object.values(country.CL);
            return { ...country, CL: clArray };
        });
        return { ...sport, CNT: cntArray };
    });

    res.json(formattedTree);
});

// ── DETAILED MATCH ENDPOINT (LIVE & PRE-MATCH) ──────────────────────────────
router.get('/event/:id', (req, res) => {
    const eventId = parseInt(req.params.id, 10);
    
    // 1. Check if the match is in the live list
    let match = liveMatchesList.find(m => m.id === eventId);
    let isLive = true;

    // 2. If not live, check in pre-match
    if (!match) {
        match = prematchMatchesList.find(m => m.id === eventId);
        isLive = false;
    }

    if (!match) {
        return res.json({});
    }

    const result = {
        Id: match.id,
        N: `${match.home} - ${match.away}`,
        StakeTypes: []
    };

    if (isLive) {
        result.ScoreInfo = getLiveMatchProgress(match.id, match.sportId);
    }

    // Result Market (1X2 or 12 depending on sport)
    const resultStakes = [
        { Id: match.id * 1000 + 1, N: "1", F: getDynamicOdd(match.homeOdd), SC: 1 }
    ];
    if (match.drawOdd) {
        resultStakes.push({ Id: match.id * 1000 + 2, N: "X", F: getDynamicOdd(match.drawOdd), SC: 2 });
    }
    resultStakes.push({ Id: match.id * 1000 + 3, N: "2", F: getDynamicOdd(match.awayOdd), SC: 3 });

    result.StakeTypes.push({
        Id: 1,
        N: "Result",
        Stakes: resultStakes
    });

    const isDrawSport = !!match.drawOdd;

    if (isDrawSport) {
        // Double Chance
        result.StakeTypes.push({
            Id: 10,
            N: "Double Chance",
            Stakes: [
                { Id: match.id * 1000 + 10, N: "1X", F: getDynamicOdd(match.homeOdd * 0.65), SC: 10 },
                { Id: match.id * 1000 + 11, N: "12", F: getDynamicOdd(1.30), SC: 11 },
                { Id: match.id * 1000 + 12, N: "X2", F: getDynamicOdd(match.awayOdd * 0.65), SC: 12 }
            ]
        });

        // Total Goals/Points Over/Under
        const defaultTotal = (match.sportId === 1 || match.sportId === 37) ? "2.5" : "5.5"; 
        result.StakeTypes.push({
            Id: 2,
            N: `Total Goals (${defaultTotal})`,
            Stakes: [
                { Id: match.id * 1000 + 20, N: `Over ${defaultTotal}`, F: getDynamicOdd(1.85), SC: 20, A: defaultTotal },
                { Id: match.id * 1000 + 21, N: `Under ${defaultTotal}`, F: getDynamicOdd(1.95), SC: 21, A: defaultTotal }
            ]
        });

        // Both Teams to Score
        result.StakeTypes.push({
            Id: 3,
            N: "Both Teams To Score",
            Stakes: [
                { Id: match.id * 1000 + 30, N: "Yes", F: getDynamicOdd(1.75), SC: 30 },
                { Id: match.id * 1000 + 31, N: "No", F: getDynamicOdd(2.05), SC: 31 }
            ]
        });
    } else {
        // Drawless sports: Basketball, Tennis, Volleyball, Table Tennis, Esports
        let handVal = "1.5";
        let handName = "Handicap Sets (1.5)";
        let totalVal = "2.5";
        let totalName = "Total Sets (2.5)";

        if (match.sportId === 4) { // Basketball
            handVal = "5.5";
            handName = "Handicap Points (5.5)";
            totalVal = "210.5";
            totalName = "Total Points (210.5)";
        } else if (match.sportId === 12) { // Volleyball
            handVal = "1.5";
            handName = "Handicap Sets (1.5)";
            totalVal = "3.5";
            totalName = "Total Sets (3.5)";
        } else if (match.sportId === 25) { // Table Tennis
            handVal = "1.5";
            handName = "Handicap Games (1.5)";
            totalVal = "3.5";
            totalName = "Total Games (3.5)";
        } else if (match.sportId === 53) { // Esports
            handVal = "1.5";
            handName = "Handicap Maps (1.5)";
            totalVal = "2.5";
            totalName = "Total Maps (2.5)";
        }

        // Add Handicap
        result.StakeTypes.push({
            Id: 4,
            N: handName,
            Stakes: [
                { Id: match.id * 1000 + 40, N: `H1 (-${handVal})`, F: getDynamicOdd(1.90), SC: 40, A: `-${handVal}` },
                { Id: match.id * 1000 + 41, N: `H2 (+${handVal})`, F: getDynamicOdd(1.80), SC: 41, A: `+${handVal}` }
            ]
        });

        // Add Totals
        result.StakeTypes.push({
            Id: 5,
            N: totalName,
            Stakes: [
                { Id: match.id * 1000 + 50, N: `Over ${totalVal}`, F: getDynamicOdd(1.88), SC: 50, A: totalVal },
                { Id: match.id * 1000 + 51, N: `Under ${totalVal}`, F: getDynamicOdd(1.88), SC: 51, A: totalVal }
            ]
        });
    }

    res.json(result);
});

// ── PRE-MATCH ENDPOINTS ───────────────────────────────────────────────────────
router.get('/prematch/sports', (req, res) => {
    const sportsMap = {};

    prematchMatchesList.forEach(m => {
        if (!sportsMap[m.sportId]) {
            sportsMap[m.sportId] = { SID: m.sportId, SN: m.sportName, GroupsMap: {} };
        }
        const sport = sportsMap[m.sportId];

        if (!sport.GroupsMap[m.countryId]) {
            sport.GroupsMap[m.countryId] = { Id: m.countryId, Name: m.countryName };
        }
    });

    const formattedSports = Object.values(sportsMap).map(sport => {
        const groupsArray = Object.values(sport.GroupsMap);
        return {
            SID: sport.SID,
            SN: sport.SN,
            Groups: groupsArray
        };
    });

    res.json(formattedSports);
});

router.get('/prematch/group/:id', (req, res) => {
    const countryId = parseInt(req.params.id, 10);
    const uniqueLeagues = [];
    const seenLeagues = new Set();

    prematchMatchesList.forEach(m => {
        if (m.countryId === countryId && !seenLeagues.has(m.leagueId)) {
            seenLeagues.add(m.leagueId);
            uniqueLeagues.push({
                TournamentId: m.leagueId,
                TournamentName: m.leagueName
            });
        }
    });

    res.json(uniqueLeagues);
});

router.get('/prematch/tournament/:id', (req, res) => {
    const leagueId = parseInt(req.params.id, 10);
    const eventsList = [];

    const matches = prematchMatchesList.filter(m => m.leagueId === leagueId);
    
    matches.forEach(m => {
        const stakes = [
            { Id: m.id * 10 + 1, SC: 1, F: m.homeOdd }
        ];
        if (m.drawOdd) {
            stakes.push({ Id: m.id * 10 + 2, SC: 2, F: m.drawOdd });
        }
        stakes.push({ Id: m.id * 10 + 3, SC: 3, F: m.awayOdd });

        eventsList.push({
            Id: m.id,
            N: `${m.home} - ${m.away}`,
            D: Date.now() + 24 * 60 * 60 * 1000 + (m.id % 5) * 12 * 60 * 60 * 1000, 
            StakeTypes: [{
                Id: 1,
                N: "Result",
                Stakes: stakes
            }]
        });
    });

    res.json({ events: eventsList });
});

module.exports = router;
