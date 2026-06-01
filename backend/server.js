const express = require('express');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// ── Provider Routers ──────────────────────────────────────────────────────────
const totoRoutes = require('./routes/toto');
const vivaroRoutes = require('./routes/vivaro');
const fonbetRoutes = require('./routes/fonbet');
const adjarabetRoutes = require('./routes/adjarabet');
const betssonRoutes = require('./routes/betsson');
const betliveRoutes = require('./routes/betlive');
const tipsportRoutes = require('./routes/tipsport');
const pinnacleRoutes = require('./routes/pinnacle');
const surebetsRoutes = require('./routes/surebets');

app.use('/api/toto', totoRoutes);
app.use('/api/vivaro', vivaroRoutes);
app.use('/api/fonbet', fonbetRoutes);
app.use('/api/adjarabet', adjarabetRoutes);
app.use('/api/betsson', betssonRoutes);
app.use('/api/betlive', betliveRoutes);
app.use('/api/tipsport', tipsportRoutes);
app.use('/api/pinnacle', pinnacleRoutes);
app.use('/api/surebets', surebetsRoutes);

// ── Provider Registry (used by frontend to list available providers) ──────────
app.get('/api/providers', (req, res) => {
    res.json([
        {
            id: 'toto',
            name: 'Totogaming',
            description: 'Armenian sports betting provider with live & pre-match markets',
            color: '#3b82f6',
            accentColor: '#1d4ed8',
            logoText: 'TOTO',
            active: true,
        },
        {
            id: 'vivaro',
            name: 'Vivaro',
            description: 'Armenian sports betting provider (Vbet)',
            color: '#e6004b',
            accentColor: '#b3003b',
            logoText: 'VIVARO',
            active: true,
        },
        {
            id: 'fonbet',
            name: 'Fonbet',
            description: 'Belarus/Global sports betting provider with wide markets',
            color: '#f44336',
            accentColor: '#d32f2f',
            logoText: 'FON',
            active: true,
        },
        {
            id: 'adjarabet',
            name: 'Adjarabet',
            description: 'Georgian/Armenian sports betting provider',
            color: '#8b5cf6',
            accentColor: '#6d28d9',
            logoText: 'ADJARA',
            active: true,
        },
        {
            id: 'betsson',
            name: 'Betsson',
            description: 'Premium sports betting provider with Swedish heritage and competitive odds',
            color: '#f97316',
            accentColor: '#ea580c',
            logoText: 'BETSSON',
            active: true,
        },
        {
            id: 'betlive',
            name: 'Betlive',
            description: 'Premium Georgian sports betting provider with massive pre-match markets coverage',
            color: '#10b981',
            accentColor: '#059669',
            logoText: 'BETLIVE',
            active: true,
        },
        {
            id: 'tipsport',
            name: 'Tipsport',
            description: 'Leading Czech sports betting provider with premium deep blue styling and full live & pre-match odds coverage',
            color: '#0059a3',
            accentColor: '#004884',
            logoText: 'TIPSPORT',
            active: true,
        },
        {
            id: 'pinnacle',
            name: 'Pinnacle',
            description: 'World-renowned professional sports betting provider with high limits and decimal odds conversion',
            color: '#ff7300',
            accentColor: '#e66400',
            logoText: 'PINNACLE',
            active: true,
        }
    ]);
});

app.listen(3001, () => {
    console.log('🚀 Backend running on http://localhost:3001');
    console.log('📦 Providers: Totogaming → /api/toto/*');
});
