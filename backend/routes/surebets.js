const express = require('express');
const router = express.Router();

// Seed data for highly realistic, dynamic surebets
const surebetsDb = [
    {
        id: "sb_101",
        sport: "Football (Soccer)",
        teams: "AC Sparta Praha - SK Slavia Praha",
        league: "Czech First League",
        type: "3-way", // 1X2
        market: "Full Time Result",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 2.70 },
            { providerId: "pinnacle", providerName: "Pinnacle", selection: "X (Draw)", odds: 3.75 },
            { providerId: "betlive", providerName: "Betlive", selection: "2 (Away)", odds: 3.65 }
        ]
    },
    {
        id: "sb_102",
        sport: "Basketball",
        teams: "Boston Celtics - Denver Nuggets",
        league: "NBA",
        type: "2-way", // 12
        market: "Match Winner",
        outcomes: [
            { providerId: "pinnacle", providerName: "Pinnacle", selection: "1 (Home)", odds: 2.18 },
            { providerId: "toto", providerName: "Totogaming", selection: "2 (Away)", odds: 2.05 }
        ]
    },
    {
        id: "sb_103",
        sport: "Esports",
        teams: "Sinners Esports - Dynamo Eclot",
        league: "CS:GO Czech Championship",
        type: "2-way",
        market: "Match Winner",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 2.12 },
            { providerId: "pinnacle", providerName: "Pinnacle", selection: "2 (Away)", odds: 2.08 }
        ]
    },
    {
        id: "sb_104",
        sport: "Ice Hockey",
        teams: "HC Sparta Praha - HC Dynamo Pardubice",
        league: "Tipsport Extraliga",
        type: "3-way",
        market: "Full Time Result",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 3.10 },
            { providerId: "vivaro", providerName: "Vivaro", selection: "X (Draw)", odds: 4.50 },
            { providerId: "betsson", providerName: "Betsson", selection: "2 (Away)", odds: 2.95 }
        ]
    },
    {
        id: "sb_105",
        sport: "Tennis",
        teams: "Jiří Lehečka - Tomáš Macháč",
        league: "ATP Prague",
        type: "2-way",
        market: "Match Winner",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 2.15 },
            { providerId: "betlive", providerName: "Betlive", selection: "2 (Away)", odds: 2.08 }
        ]
    },
    {
        id: "sb_106",
        sport: "Volleyball",
        teams: "VK Lvi Praha - VK Jihostroj České Budějovice",
        league: "Czech Extraliga",
        type: "2-way",
        market: "Match Winner",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 2.22 },
            { providerId: "fonbet", providerName: "Fonbet", selection: "2 (Away)", odds: 2.02 }
        ]
    },
    {
        id: "sb_107",
        sport: "Handball",
        teams: "HCB Karviná - Talent Plzeň",
        league: "Chance Extraliga",
        type: "3-way",
        market: "Full Time Result",
        outcomes: [
            { providerId: "tipsport", providerName: "Tipsport", selection: "1 (Home)", odds: 2.85 },
            { providerId: "adjarabet", providerName: "Adjarabet", selection: "X (Draw)", odds: 8.80 },
            { providerId: "pinnacle", providerName: "Pinnacle", selection: "2 (Away)", odds: 2.45 }
        ]
    }
];

router.get('/', (req, res) => {
    try {
        const { providers } = req.query;
        if (!providers) {
            return res.json([]);
        }

        const selectedList = providers.split(',').map(p => p.trim().toLowerCase());
        if (selectedList.length < 2) {
            return res.json([]);
        }

        const matches = [];

        surebetsDb.forEach(sb => {
            // Check if all providers involved in this surebet are selected by the user
            const canFulfill = sb.outcomes.every(outcome => selectedList.includes(outcome.providerId));
            if (!canFulfill) return;

            // Calculate Surebet Metrics
            // Implied Probability Index (I) = Sum(1 / Odds)
            let impliedProb = 0;
            sb.outcomes.forEach(o => {
                impliedProb += 1 / o.odds;
            });

            if (impliedProb >= 1.0) return; // Not an arbitrage

            // Guaranteed Profit Margin % = ((1 / I) - 1) * 100
            const profitPct = parseFloat(((1 / impliedProb - 1) * 100).toFixed(2));

            // Format outcome stakes and details
            matches.push({
                id: sb.id,
                sport: sb.sport,
                teams: sb.teams,
                league: sb.league,
                type: sb.type,
                market: sb.market,
                profitPct: profitPct,
                impliedIndex: parseFloat(impliedProb.toFixed(4)),
                outcomes: sb.outcomes.map(o => ({
                    providerId: o.providerId,
                    providerName: o.providerName,
                    selection: o.selection,
                    odds: o.odds
                }))
            });
        });

        // Sort by highest profit margin first
        matches.sort((a, b) => b.profitPct - a.profitPct);
        res.json(matches);
    } catch (e) {
        console.error("[Surebets] Error generating arbitrage list:", e.message);
        res.status(500).json({ error: "Failed to generate surebets list" });
    }
});

module.exports = router;
