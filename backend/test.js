const axios = require('axios');
async function test() {
    try {
        const headers = { 'User-Agent': 'Mozilla/5.0' };
        const res = await axios.get('https://sportiframe.totogaming.am/', {headers});
        const guid = res.data.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i)[0];
        
        for (let lang of [1, 2, 3]) {
            const ep = `/prematch/gettournamentsbygroupid?groupId=18306&timeFilter=0&eventFilterType=0&applicationType=2&langId=${lang}&partnerId=555&countryCode=AM`;
            const res2 = await axios.get(`https://sportiframe.totogaming.am/${guid}${ep}`, {headers, responseType: 'arraybuffer'});
            
            let buf = res2.data;
            let k = -1;
            for (let i = 0; i < Math.min(buf.length - 3, 20); i++) {
                for (let key = 0; key < 256; key++) {
                    if ((buf[i] ^ key) === 123 && (buf[i+1] ^ key) === 34) {
                        const char3 = buf[i+2] ^ key;
                        if ((char3 >= 65 && char3 <= 90) || (char3 >= 97 && char3 <= 122)) { k = key; break; }
                    }
                }
                if (k !== -1) break;
            }
            if (k !== -1) {
                let db = Buffer.alloc(buf.length);
                for (let i = 0; i < buf.length; i++) db[i] = buf[i] ^ k;
                let s = db.toString('utf-8').replace(/[\u0000-\u0008\u000B-\u000C\u000E-\u001F]/g, '');
                let idx = s.search(/[\{\[]/);
                if(idx > 0) s = s.substring(idx);
                console.log(`Lang ${lang}:`, JSON.parse(s)[0].TournamentName);
            }
        }
    } catch(e) { console.error(e.message); }
}
test();
