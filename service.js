require('dotenv').config();
const axios = require('axios');

const FETCH_URL = process.env.FETCH_URL || 'https://sportiframe.totogaming.am/3e9d6926-00ec-41e2-9f23-e13b7ebd9cf0/live/getliveevents?sportId=1&checkIsActiveAndBetStatus=false&stakeTypes=1&stakeTypes=702&stakeTypes=37&stakeTypes=3&stakeTypes=2533&stakeTypes=313639&stakeTypes=2&stakeTypes=2532&stakeTypes=313638&langId=3&partnerId=555&countryCode=AM';
const POLL_INTERVAL = process.env.POLL_INTERVAL ? parseInt(process.env.POLL_INTERVAL, 10) : 5000;

const headers = {
    'Accept': '*/*',
    'Accept-Encoding': 'gzip, deflate, br, zstd',
    'Accept-Language': 'en,en-US;q=0.9',
    'Cache-Control': 'no-cache',
    'Origin': 'https://sportiframe.totogaming.am',
    'Pragma': 'no-cache',
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36',
    'Referer': 'https://sportiframe.totogaming.am/'
};

function decryptPayload(buffer) {
    if (buffer.length < 10) return '';
    
    let startIndex = -1;
    let key = -1;
    
    for (let i = 0; i < Math.min(buffer.length - 5, 10); i++) {
        const potentialKey = buffer[i] ^ 123; // '{'
        
        if (
            (buffer[i+1] ^ potentialKey) === 34 && // '"'
            (buffer[i+2] ^ potentialKey) === 73 && // 'I'
            (buffer[i+3] ^ potentialKey) === 100 && // 'd'
            (buffer[i+4] ^ potentialKey) === 34    // '"'
        ) {
            startIndex = i;
            key = potentialKey;
            break;
        }
    }
    
    if (startIndex === -1) {
        throw new Error("Could not find JSON payload signature (`{\"Id\":`) in the buffer.");
    }
    
    const outBuffer = Buffer.alloc(buffer.length - startIndex);
    
    for (let i = startIndex; i < buffer.length; i++) {
        outBuffer[i - startIndex] = buffer[i] ^ key;
    }
    
    return outBuffer.toString('utf-8');
}

function extractMatchesAndOdds(data) {
    const results = [];
    if (!data) return results;

    function getMatchName(match) {
        if (match.EHT && match.EAT) return `${match.EHT} - ${match.EAT}`;
        if (match.HT && match.AT) return `${match.HT} - ${match.AT}`;
        return match.EN || match.N || `Match ${match.Id}`;
    }

    // SCENARIO 1: It's a single detailed match (getevent API)
    if (data.HT || data.EHT || data.M || data.StakeTypes || (data.Id && data.N && !data.CNT && !data.CL)) {
        if (data.StakeTypes && Array.isArray(data.StakeTypes)) {
            // Loop over EVERY betting market (e.g., Match Winner, Total Over/Under, Handicap)
            data.StakeTypes.forEach(market => {
                if (market.Stakes && Array.isArray(market.Stakes)) {
                    // Loop over every possible selection and its odds
                    market.Stakes.forEach(stake => {
                        results.push({
                            Match: getMatchName(data),
                            Market: market.N,     // Market Name
                            Selection: stake.N,   // Specific Bet (e.g. "W1", "Over 2.5")
                            Odds: stake.F         // Factor/Coefficient
                        });
                    });
                }
            });
        }
        return results;
    }

    // SCENARIO 2: It's the directory of all sports (getliveevents API)
    function findOdds(matchObj) {
        let homeOdds = null, awayOdds = null, drawOdds = null;
        function traverse(obj) {
            if (!obj || typeof obj !== 'object') return;
            if (Array.isArray(obj)) {
                obj.forEach(traverse);
                return;
            }
            if (obj.G !== undefined && typeof obj.N === 'string') {
                const name = obj.N.toUpperCase().trim();
                if ((name === 'W1' || name === '1' || name === 'HOME') && !homeOdds) homeOdds = obj.G;
                if ((name === 'W2' || name === '2' || name === 'AWAY') && !awayOdds) awayOdds = obj.G;
                if ((name === 'X' || name === 'DRAW') && !drawOdds) drawOdds = obj.G;
            }
            for (const key in obj) {
                traverse(obj[key]);
            }
        }
        traverse(matchObj);
        return { homeOdds, drawOdds, awayOdds };
    }

    const sports = Array.isArray(data) ? data : [data];
    sports.forEach(sport => {
        if (!sport.CNT) return;
        sport.CNT.forEach(country => {
            if (!country.CL) return;
            country.CL.forEach(league => {
                if (!league.E) return;
                league.E.forEach(match => {
                    const odds = findOdds(match);
                    results.push({
                        Match: getMatchName(match),
                        League: league.EN || league.N || 'Unknown',
                        Home: odds.homeOdds,
                        Draw: odds.drawOdds,
                        Away: odds.awayOdds
                    });
                });
            });
        });
    });

    return results;
}

function safeParseJSON(str) {
    try {
        return JSON.parse(str);
    } catch (error) {
        const match = error.message.match(/position (\d+)/);
        if (match && error.message.includes('after JSON')) {
            const pos = parseInt(match[1], 10);
            const cleanStr = str.substring(0, pos);
            try {
                return JSON.parse(cleanStr);
            } catch (innerError) {
                throw error;
            }
        }
        throw error;
    }
}

async function pollData() {
    console.log(`\n[${new Date().toISOString()}] Fetching data from API...`);
    try {
        const response = await axios.get(FETCH_URL, { headers, responseType: 'arraybuffer' });
        
        const rawBuffer = response.data;
        const decryptedJsonString = decryptPayload(rawBuffer);
        
        const safeString = decryptedJsonString.replace(/[\u0000-\u001F]/g, '');
        
        const parsedData = safeParseJSON(safeString);
        const matches = extractMatchesAndOdds(parsedData);
        
        if (matches.length > 0) {
            // Display ALL extracted market odds without slicing
            console.table(matches);
            console.log(`✅ Extracted ${matches.length} total odds selections.`);
        } else {
            console.log('No matches found in the payload.');
        }
        
    } catch (error) {
        if (error.response) {
            console.error(`HTTP Error: ${error.response.status} ${error.response.statusText}`);
        } else if (error instanceof SyntaxError) {
            console.error('Decryption failed, could not parse JSON. Check character encoding.', error.message);
        } else {
            console.error('Fetch Error:', error.message);
        }
    }
}

pollData();
setInterval(pollData, POLL_INTERVAL);
