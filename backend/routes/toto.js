const express = require('express');
const axios = require('axios');
const router = express.Router();

let activeGuid = null;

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

// Autonomously scrape the GUID from the Toto iframe page
async function getGuid() {
    if (activeGuid) return activeGuid;
    try {
        const res = await axios.get('https://sportiframe.totogaming.am/', { headers });
        const guids = res.data.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi);
        if (guids && guids.length > 0) {
            activeGuid = guids[0];
            console.log('[Toto] ✅ Acquired new GUID:', activeGuid);
            return activeGuid;
        }
    } catch (e) {
        console.error('[Toto] Failed to fetch GUID:', e.message);
    }
    return null;
}

// XOR decryption engine for Toto's obfuscated payloads
function decryptPayload(buffer) {
    if (!buffer || buffer.length === 0) return null;

    let key = -1;
    for (let i = 0; i < Math.min(buffer.length - 3, 20); i++) {
        for (let k = 0; k < 256; k++) {
            if ((buffer[i] ^ k) === 123 && (buffer[i+1] ^ k) === 34) {
                const char3 = buffer[i+2] ^ k;
                if ((char3 >= 65 && char3 <= 90) || (char3 >= 97 && char3 <= 122)) {
                    key = k;
                    break;
                }
            }
        }
        if (key !== -1) break;
    }

    if (key === -1) throw new Error('Could not find XOR decryption key.');

    const decryptedBuffer = Buffer.alloc(buffer.length);
    for (let i = 0; i < buffer.length; i++) decryptedBuffer[i] = buffer[i] ^ key;

    let cleanString = decryptedBuffer.toString('utf-8').replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F]/g, '');
    const firstBracket = cleanString.search(/[\{\[]/);
    if (firstBracket > 0) cleanString = cleanString.substring(firstBracket);

    try {
        return JSON.parse(cleanString);
    } catch (e) {
        const match = e.message.match(/position (\d+)/);
        if (match) {
            try { return JSON.parse(cleanString.substring(0, parseInt(match[1], 10))); } catch {}
        }
        throw new Error('Decryption failed: ' + e.message);
    }
}

async function fetchEncryptedData(endpointUrl) {
    let guid = await getGuid();
    if (!guid) throw new Error('No GUID available');
    const url = `https://sportiframe.totogaming.am/${guid}${endpointUrl}`;
    try {
        const res = await axios.get(url, { headers, responseType: 'arraybuffer' });
        return decryptPayload(res.data);
    } catch (e) {
        if (e.response && (e.response.status === 404 || e.response.status === 403)) {
            console.log('[Toto] GUID expired, invalidating...');
            activeGuid = null;
        }
        throw e;
    }
}

const sportNames = {
    1: { 1: 'Футбол', 2: 'Football', 3: 'Ֆուտբոլ' },
    2: { 1: 'Водное поло', 2: 'Water Polo', 3: 'Ջրագնդակ' },
    3: { 1: 'Теннис', 2: 'Tennis', 3: 'Թենիս' },
    4: { 1: 'Баскетбол', 2: 'Basketball', 3: 'Բասկետբոլ' },
    5: { 1: 'Бейсбол', 2: 'Baseball', 3: 'Բեյսբոլ' },
    6: { 1: 'Американский футбол', 2: 'American Football', 3: 'Ամերիկյան ֆուտբոլ' },
    7: { 1: 'Бокс', 2: 'Boxing', 3: 'Բռնցքամարտ' },
    8: { 1: 'Гольф', 2: 'Golf', 3: 'Գոլֆ' },
    9: { 1: 'Шахматы', 2: 'Chess', 3: 'Շախمات' },
    10: { 1: 'Хоккей', 2: 'Ice Hockey', 3: 'Հոկեյ' },
    11: { 1: 'Хоккей с мячом', 2: 'Bandy', 3: 'Գնդակով հոկեյ' },
    12: { 1: 'Волейбол', 2: 'Volleyball', 3: 'Վոlеյбол' },
    13: { 1: 'Гандбол', 2: 'Handball', 3: 'Հանդбол' },
    14: { 1: 'Регби союз', 2: 'Rugby Union', 3: 'Ռегби Союз' },
    15: { 1: 'Биатлон', 2: 'Biathlon', 3: 'Բиаtлон' },
    16: { 1: 'Что? Где? Когда?', 2: 'What? Where? When?', 3: 'Ի՞նչ, Որտե՞ղ, Ե՞րբ' },
    17: { 1: 'Футзал', 2: 'Futsal', 3: 'Ֆутзал' },
    18: { 1: 'Формула', 2: 'Formula', 3: 'Ֆорmuла' },
    19: { 1: 'Снукер', 2: 'Snooker', 3: 'Снukер' },
    20: { 1: 'Дартс', 2: 'Darts', 3: 'Дарtс' },
    21: { 1: 'Хоккей на траве', 2: 'Field Hockey', 3: 'Հоkеý Хоти Вра' },
    22: { 1: 'Пляжный футбол', 2: 'Beach Football', 3: 'Лоğафи Фуtбол' },
    23: { 1: 'Керлинг', 2: 'Curling', 3: 'Кéрlinг' },
    24: { 1: 'Спортивные и социальные мероприятия', 2: 'Sports and social events', 3: 'Сporтaýин ев Сocialakan Иrad' },
    25: { 1: 'Настольный теннис', 2: 'Table Tennis', 3: 'Сеğани Тенис' },
    26: { 1: 'Пляжный волейбол', 2: 'Beach Volleyball', 3: 'Лоğафи Волейбол' },
    27: { 1: 'Хоккей на роликах', 2: 'Roller Hockey', 3: 'Роliков Хоkеý' },
    28: { 1: 'Евровидение', 2: 'Eurovision', 3: 'Евraтесil' },
    29: { 1: 'Бадминтон', 2: 'Badminton', 3: 'Бадминtон' },
    30: { 1: 'Регби лига', 2: 'Rugby League', 3: 'Реgби Лiga' },
    31: { 1: 'Шары', 2: 'Bowls', 3: 'Гнdeр' },
    32: { 1: 'Сквош', 2: 'Squash', 3: 'Сквош' },
    33: { 1: 'Политика', 2: 'Politics', 3: 'Поlitika' },
    34: { 1: 'Олимпийские игры', 2: 'Olympic Games', 3: 'Олimпiakan Хаğер' },
    35: { 1: 'Специальные ставки', 2: 'Special stakes', 3: 'Хatuk Хаğадрuyкner' },
    36: { 1: 'Крикет', 2: 'Cricket', 3: 'Крiкет' },
    37: { 1: 'Флорбол', 2: 'Floorball', 3: 'Флорбол' },
    38: { 1: 'Спидвей', 2: 'Speedway', 3: 'Сpидвей' },
    39: { 1: 'Австралийский футбол', 2: 'Aussie Rules', 3: 'Авstralakaн Футбол' },
    40: { 1: 'Падел', 2: 'Padel', 3: 'Падел' },
    41: { 1: 'Велоспорт', 2: 'Cycling', 3: 'Heзанвavazк' },
    42: { 1: 'Горные лыжи', 2: 'Alpine Skiing', 3: 'Леğнадаhukain Сporт' },
    43: { 1: 'Прыжки с трамплина на лыжах', 2: 'Ski Jumping', 3: 'Тğičк Траmpliniç' },
    44: { 1: 'Яхтинг', 2: 'Yachting', 3: 'Yachting' },
    45: { 1: 'Мини футбол', 2: 'Mini Football', 3: 'Мини Футбол' },
    46: { 1: 'Единоборства', 2: 'Martial Arts', 3: 'Єndhanur Менамарter' },
    47: { 1: 'Нетбол', 2: 'Netball', 3: 'Нетбол' },
    48: { 1: 'Легкая атлетика', 2: 'Athletics', 3: 'Атletika' },
    49: { 1: 'Дзюдо', 2: 'Judo', 3: 'Дзюдо' },
    50: { 1: 'Конный спорт', 2: 'Equestrian', 3: 'Дзiaспорт' },
    51: { 1: 'Софтбол', 2: 'Softball', 3: 'Sofтбол' },
    52: { 1: 'Гэльский футбол', 2: 'Gaelic Football', 3: 'Кelтakan Футбол' },
    53: { 1: 'Киберспорт', 2: 'Esports', 3: 'Кiberспорт' },
    54: { 1: 'Тяжелая атлетика', 2: 'Weightlifting', 3: 'Занрамарт' },
    55: { 1: 'Покер', 2: 'Poker', 3: 'Покер' },
    56: { 1: 'Сумо', 2: 'Sumo', 3: 'Сумо' },
    57: { 1: 'Гимнастика', 2: 'Gymnastics', 3: 'Гимнасtiка' },
    58: { 1: 'Тхэквондо', 2: 'Taekwondo', 3: 'Тхэквондо' },
    59: { 1: 'Пул', 2: 'Pool', 3: 'Пул' },
    60: { 1: 'Стрельба', 2: 'Shooting', 3: 'Hğaзğutyun' }
};

// ── LIVE ──────────────────────────────────────────────────────────────────────

router.get('/sports', async (req, res) => {
    try {
        const sportIds = Object.keys(sportNames).map(Number);
        const validData = [];
        for (let i = 0; i < sportIds.length; i += 10) {
            const chunk = sportIds.slice(i, i + 10);
            const results = await Promise.all(
                chunk.map(id =>
                    fetchEncryptedData(`/live/getliveevents?sportId=${id}&checkIsActiveAndBetStatus=false&stakeTypes=1&langId=${req.query.langId || 2}&partnerId=555&countryCode=AM`)
                        .catch(() => null)
                )
            );
            const flat = results.filter(d => d).flatMap(d => Array.isArray(d) ? d : [d]);
            validData.push(...flat.filter(s => s && s.CNT && s.CNT.length > 0));
        }
        res.json(validData);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/event/:id', async (req, res) => {
    try {
        const data = await fetchEncryptedData(`/common/getevent?eventId=${req.params.id}&isLive=true&langId=${req.query.langId || 2}&partnerId=555&countryCode=AM`);
        
        if (data && data.length > 0) {
            const ev = data[0];
            let scoreStr = null;
            if (ev.HS !== undefined && ev.AS !== undefined) {
                scoreStr = `${ev.HS} - ${ev.AS}`;
            }
            if (scoreStr || ev.ES || ev.PT) {
                ev.ScoreInfo = {
                    ScoreStr: scoreStr,
                    TimeStr: ev.PT !== undefined ? `${ev.PT}'` : null,
                    StatusStr: ev.ES || null
                };
            }
        }

        res.json(data);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

// ── PRE-MATCH ─────────────────────────────────────────────────────────────────

router.get('/prematch/sports', async (req, res) => {
    try {
        const sportIds = Object.keys(sportNames).map(Number);
        const validData = [];
        for (let i = 0; i < sportIds.length; i += 10) {
            const chunk = sportIds.slice(i, i + 10);
            const results = await Promise.all(
                chunk.map(async id => {
                    const data = await fetchEncryptedData(`/prematch/getgroups?sportId=${id}&timeFilter=0&eventFilterType=0&applicationType=2&langId=${req.query.langId || 2}&partnerId=555&countryCode=AM`)
                        .catch(() => null);
                    if (data && data.GroupsByTournaments && data.GroupsByTournaments.length > 0) {
                        const lang = Number(req.query.langId) || 2;
                        return { SID: id, SN: sportNames[id][lang] || sportNames[id][2], Groups: data.GroupsByTournaments };
                    }
                    return null;
                })
            );
            validData.push(...results.filter(d => d));
        }
        res.json(validData);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/group/:id', async (req, res) => {
    try {
        const data = await fetchEncryptedData(`/prematch/gettournamentsbygroupid?groupId=${req.params.id}&timeFilter=0&eventFilterType=0&applicationType=2&langId=${req.query.langId || 2}&partnerId=555`);
        res.json(data);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

router.get('/prematch/tournament/:id', async (req, res) => {
    try {
        const data = await fetchEncryptedData(`/common/getmixedsportandeventslistwithoutright?period=0&tournamentId=${req.params.id}&stakeTypes=1&stakeTypes=702&stakeTypes=37&stakeTypes=3&stakeTypes=2533&stakeTypes=313639&stakeTypes=2&stakeTypes=2532&stakeTypes=313638&isTournament=false&includeLiveEvents=false&langId=${req.query.langId || 2}&partnerId=555&countryCode=AM`);
        res.json(data);
    } catch (e) {
        res.status(500).json({ error: e.message });
    }
});

module.exports = router;
