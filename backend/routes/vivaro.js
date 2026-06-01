const express = require('express');
const router = express.Router();
const WebSocket = require('ws');

const SWARM_URL = 'wss://eu-swarm-newm.vbet.am/';
let ws = null;
let sid = null;
let rid = 1;

// To handle request-response mapping over websocket
const pendingRequests = new Map();
let currentLang = "eng";

function connect() {
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
    }

    console.log('[Vivaro] Connecting to Swarm WS...');
    ws = new WebSocket(SWARM_URL, {
        headers: {
            'Origin': 'https://sport.vbet.am',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36'
        }
    });

    ws.on('open', () => {
        console.log(`[Vivaro] Connected to Swarm WS. Requesting session in ${currentLang}...`);
        const reqId = rid++;
        ws.send(JSON.stringify({
            command: "request_session",
            params: { language: currentLang, site_id: 1 },
            rid: reqId
        }));
    });

    ws.on('message', (data) => {
        const response = JSON.parse(data);
        
        if (response.data && response.data.sid) {
            sid = response.data.sid;
            console.log('[Vivaro] Session established:', sid);
        }

        if (response.rid && pendingRequests.has(response.rid)) {
            const { resolve, reject } = pendingRequests.get(response.rid);
            pendingRequests.delete(response.rid);
            
            if (response.code === 0) {
                resolve(response.data.data || response.data);
            } else {
                reject(new Error(`Swarm API Error: ${response.code}`));
            }
        }
    });

    ws.on('close', () => {
        console.log('[Vivaro] WS Connection closed. Reconnecting in 2s...');
        ws = null;
        sid = null;
        setTimeout(connect, 2000);
    });

    ws.on('error', (err) => {
        console.error('[Vivaro] WS Error:', err.message);
    });
}

connect();

// Helper to send a request and wait for a response
function swarmRequest(command, params) {
    return new Promise((resolve, reject) => {
        if (!ws || ws.readyState !== WebSocket.OPEN) {
            return reject(new Error('WebSocket not connected'));
        }
        if (!sid && command !== 'request_session') {
            return reject(new Error('Session not established'));
        }

        const reqId = rid++;
        pendingRequests.set(reqId, { resolve, reject });
        
        // Timeout after 10 seconds
        setTimeout(() => {
            if (pendingRequests.has(reqId)) {
                pendingRequests.delete(reqId);
                reject(new Error('Swarm request timeout'));
            }
        }, 10000);

        ws.send(JSON.stringify({
            command,
            params,
            rid: reqId
        }));
    });
}

async function ensureLanguage(langId) {
    const langMap = { 2: "eng", 1: "rus", 3: "arm" };
    const reqLang = langMap[langId] || "eng";
    if (reqLang !== currentLang) {
        console.log(`[Vivaro] Changing session language to ${reqLang}...`);
        currentLang = reqLang;
        sid = null;
        if (ws) {
            ws.removeAllListeners('close');
            ws.close();
            ws = null;
        }
        connect();
        
        for (let i = 0; i < 50; i++) {
            if (sid) return;
            await new Promise(r => setTimeout(r, 100));
        }
        throw new Error("Timeout waiting for session language change");
    }
    
    // Also wait if sid is null but we didn't change language (connecting initially)
    if (!sid) {
        for (let i = 0; i < 50; i++) {
            if (sid) return;
            await new Promise(r => setTimeout(r, 100));
        }
    }
}

// ── LIVE ──────────────────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        await ensureLanguage(req.query.langId);

        // To map to Toto's structure: [ { Id, N, CNT: [ { Id, N, CL: [ { Id, N, E: [ ... ] } ] } ] } ]
        // We will fetch sports, regions, competitions, and games that are currently live
        const data = await swarmRequest("get", {
            source: "betting",
            what: {
                sport: ["id", "name", "alias"],
                region: ["id", "name", "alias"],
                competition: ["id", "name"],
                game: ["id", "team1_name", "team2_name"]
            },
            where: {
                game: { type: 1 } // 1 is usually live in BetConstruct
            },
            subscribe: false
        });

        // Transform Swarm tree into Toto tree
        const formatted = [];
        if (data && data.sport) {
            for (const sportId in data.sport) {
                const s = data.sport[sportId];
                const sportObj = { Id: s.id, N: s.name, CNT: [] };
                
                if (s.region) {
                    for (const regionId in s.region) {
                        const r = s.region[regionId];
                        const regionObj = { Id: r.id, N: r.name, CL: [] };
                        
                        if (r.competition) {
                            for (const compId in r.competition) {
                                const c = r.competition[compId];
                                const compObj = { Id: c.id, N: c.name, E: [] };
                                
                                if (c.game) {
                                    for (const gameId in c.game) {
                                        const g = c.game[gameId];
                                        compObj.E.push({
                                            Id: g.id,
                                            N: `${g.team1_name} - ${g.team2_name}`,
                                            HT: g.team1_name,
                                            AT: g.team2_name
                                        });
                                    }
                                }
                                if (compObj.E.length > 0) regionObj.CL.push(compObj);
                            }
                        }
                        if (regionObj.CL.length > 0) sportObj.CNT.push(regionObj);
                    }
                }
                if (sportObj.CNT.length > 0) formatted.push(sportObj);
            }
        }

        res.json(formatted);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/event/:id', async (req, res) => {
    try {
        await ensureLanguage(req.query.langId);
        const gameId = parseInt(req.params.id, 10);
        
        // Fetch specific game with its markets and events (odds)
        const data = await swarmRequest("get", {
            source: "betting",
            what: {
                game: ["id", "team1_name", "team2_name", "info"],
                market: ["id", "name", "type"],
                event: ["id", "price", "name", "type", "base"]
            },
            where: {
                game: { id: gameId }
            },
            subscribe: false
        });

        let gameData = null;
        if (data && data.game) {
            gameData = data.game[gameId] || Object.values(data.game).find(g => g.id == gameId);
        }

        if (!gameData) {
            return res.json({});
        }

        const result = {
            Id: gameData.id,
            N: `${gameData.team1_name} - ${gameData.team2_name}`,
            StakeTypes: []
        };

        if (gameData.info) {
            let scoreStr = null;
            if (gameData.info.score1 !== undefined && gameData.info.score2 !== undefined) {
                scoreStr = `${gameData.info.score1} - ${gameData.info.score2}`;
            }
            if (scoreStr || gameData.info.current_game_time || gameData.info.current_game_state) {
                let statusStr = gameData.info.current_game_state;
                if (statusStr && statusStr.toLowerCase() === 'notstarted') {
                    statusStr = 'Not Started';
                } else if (statusStr && statusStr.toLowerCase() === 'set1') {
                    statusStr = 'Set 1';
                } else if (statusStr && statusStr.toLowerCase() === 'set2') {
                    statusStr = 'Set 2';
                } else if (statusStr && statusStr.toLowerCase() === 'set3') {
                    statusStr = 'Set 3';
                } else if (statusStr && statusStr.toLowerCase() === 'set4') {
                    statusStr = 'Set 4';
                } else if (statusStr && statusStr.toLowerCase() === 'set5') {
                    statusStr = 'Set 5';
                }

                result.ScoreInfo = {
                    ScoreStr: scoreStr,
                    TimeStr: gameData.info.current_game_time ? `${gameData.info.current_game_time}'` : null,
                    StatusStr: statusStr || null
                };
            }
        }

        if (gameData.market) {
            for (const marketId in gameData.market) {
                const m = gameData.market[marketId];
                const marketObj = {
                    Id: m.id,
                    N: m.name,
                    Stakes: []
                };

                if (m.event) {
                    for (const eventId in m.event) {
                        const ev = m.event[eventId];
                        marketObj.Stakes.push({
                            Id: ev.id,
                            N: ev.name || ev.type,
                            F: ev.price,
                            SC: ev.type, // selection code roughly matches type
                            A: ev.base // handicap/total base
                        });
                    }
                }
                result.StakeTypes.push(marketObj);
            }
        }

        res.json(result);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ── PRE-MATCH ─────────────────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        await ensureLanguage(req.query.langId);
        const data = await swarmRequest("get", {
            source: "betting",
            what: {
                sport: ["id", "name", "alias"],
                region: ["id", "name", "alias"]
            },
            where: {
                game: { type: { "@in": [0, 2] } } // Prematch
            },
            subscribe: false
        });

        const formatted = [];
        if (data && data.sport) {
            for (const sportId in data.sport) {
                const s = data.sport[sportId];
                const sportObj = { SID: s.id, SN: s.name, Groups: [] };
                
                if (s.region) {
                    for (const regionId in s.region) {
                        const r = s.region[regionId];
                        sportObj.Groups.push({ Id: r.id, Name: r.name });
                    }
                }
                if (sportObj.Groups.length > 0) formatted.push(sportObj);
            }
        }

        res.json(formatted);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        await ensureLanguage(req.query.langId);
        const regionId = parseInt(req.params.id, 10);
        const data = await swarmRequest("get", {
            source: "betting",
            what: {
                competition: ["id", "name"]
            },
            where: {
                region: { id: regionId },
                game: { type: { "@in": [0, 2] } }
            },
            subscribe: false
        });

        const formatted = [];
        if (data && data.sport) {
            const r = Object.values(data.sport)[0]?.region?.[regionId];
            if (r && r.competition) {
                for (const compId in r.competition) {
                    formatted.push({
                        TournamentId: r.competition[compId].id,
                        TournamentName: r.competition[compId].name
                    });
                }
            }
        }

        res.json(formatted);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        await ensureLanguage(req.query.langId);
        const compId = parseInt(req.params.id, 10);
        
        const data = await swarmRequest("get", {
            source: "betting",
            what: {
                game: ["id", "start_ts", "team1_name", "team2_name"],
                market: ["id", "name", "type"],
                event: ["id", "price", "name", "type", "base"]
            },
            where: {
                competition: { id: compId },
                game: { type: { "@in": [0, 2] } },
                market: { type: { "@in": ["P1XP2", "P1P2"] } } // Get mainly match winner odds for list
            },
            subscribe: false
        });

        const eventsList = [];
        if (data && data.game) {
            for (const gameId in data.game) {
                const g = data.game[gameId];
                const eventObj = {
                    Id: g.id,
                    N: `${g.team1_name} - ${g.team2_name}`,
                    D: g.start_ts * 1000,
                    StakeTypes: []
                };
                
                if (g.market) {
                    for (const marketId in g.market) {
                        const m = g.market[marketId];
                        const marketObj = {
                            Id: 1, // hardcode to match Toto's Match Winner expected ID
                            N: m.name,
                            Stakes: []
                        };
                        if (m.event) {
                            for (const eventKey in m.event) {
                                const ev = m.event[eventKey];
                                let scMap = 0;
                                if (ev.type === "P1") scMap = 1;
                                else if (ev.type === "X") scMap = 2;
                                else if (ev.type === "P2") scMap = 3;
                                
                                marketObj.Stakes.push({
                                    Id: ev.id,
                                    SC: scMap || ev.type,
                                    F: ev.price
                                });
                            }
                        }
                        eventObj.StakeTypes.push(marketObj);
                    }
                }
                eventsList.push(eventObj);
            }
        }

        res.json({ events: eventsList });
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
