// ******************************************************************************************
// FILE: luck.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   A hidden luck level from 1 to 5 that tilts chances, fines and payouts in
//   events. 3 is neutral; 1 is a studio far ahead of the field (worse luck),
//   5 a studio that is struggling (better luck). The level is worked out at
//   each new displayed year from three signals and moves at most one step a
//   year. Nothing on screen shows it.
//
//   The tables below are per level (index 0 unused):
//     ODDS  added to a chance the player wins a decision, held within 5-95%
//     RISK  multiplies the chance of something bad happening
//     GOOD  multiplies the chance of something good happening
//     COST  multiplies fines, settlements, legal fees and damages
//     PAY   multiplies payouts to the player
//     TILT  exponent that moves a random roll toward one end of its range
//
//   Untouched: review scores and sales, the bank, the shared multiplayer
//   simulation (rivals.js rand()), trends, bidding wars, contracts,
//   negotiated prices and prices the player compares over time.
// ******************************************************************************************

(function () {
    "use strict";
    var A = window.ACM = window.ACM || {};
    var L = A.luck = A.luck || {};

    var ODDS = [0, -0.15, -0.07, 0, 0.07, 0.15];
    var RISK = [1, 1.4, 1.2, 1, 0.8, 0.6];
    var GOOD = [1, 0.75, 0.9, 1, 1.1, 1.25];
    var COST = [1, 1.25, 1.1, 1, 0.9, 0.75];
    var PAY = [1, 0.85, 0.93, 1, 1.07, 1.15];
    var TILT = [1, 1.6, 1.25, 1, 1.25, 1.6];

    // The level is first worked out at the start of this displayed year.
    var FIRST_YEAR = 2;
    // Games signal: average score of the latest GAME_COUNT new games.
    var GAME_COUNT = 3, GAMES_HIGH = 8.5, GAMES_LOW = 6;
    // AI signal: the player's fans against the largest and the median
    // living studio (the same ratio rivals.js uses for "far ahead"). The
    // studios start with fans and a new studio has none, so a typical player
    // is behind the median studio until about year 9 (statistics: year 3,
    // 2,460 fans against 15,033): "behind" counts from AI_BEHIND_FROM,
    // "far ahead" from the start.
    var AI_LEAD = 2, AI_BEHIND_FROM = 10;
    // Money signal: cash at the start of each displayed year in the
    // singleplayer statistics, in thousands: [25th percentile, 75th
    // percentile]. Years 1-9 from saves on 7.0 or later (2026-10-30, 95-161
    // saves a year: 7.0 starts with more cash and cheaper design choices),
    // years 10-46 from 532 saves on earlier versions (2026-10-25). Later
    // years grow the last row by CASH_GROWTH a year.
    var CASH = [null,
        [257, 638], [318, 959], [360, 1550], [496, 2291], [954, 5222],
        [1290, 9463], [2626, 14375], [2367, 20155], [3445, 25822], [5328, 34167],
        [6495, 44901], [8243, 48826], [8742, 54897], [11492, 54940], [13445, 58262],
        [14329, 64381], [18778, 78769], [19594, 85000], [29287, 105787], [32898, 137325],
        [42009, 176033], [51652, 195810], [68943, 227291], [68975, 266275], [80315, 314618],
        [100309, 329377], [102808, 411138], [144976, 488639], [167737, 625572], [208968, 754715],
        [237308, 890745], [275304, 856423], [312736, 989385], [349757, 1142123], [399610, 1311377],
        [469802, 1562814], [516064, 1691550], [575939, 1915984], [657378, 2043391], [664241, 2066658],
        [776045, 2309818], [936116, 2767424], [1102070, 3115704], [1202094, 3079759], [1300090, 3259531],
        [1315334, 3528417]];
    var CASH_GROWTH = 1.08;

    function companyOf(c) {
        if (c) return c;
        try { return (typeof GameManager !== "undefined" && GameManager.company) || null; } catch (e) { return null; }
    }
    function level(c) {
        c = companyOf(c);
        var st = c && c.flags && c.flags.acLuck;
        var l = st && st.lvl;
        return l >= 1 && l <= 5 ? l : 3;
    }
    function clamp01(r) { return r < 0 ? 0 : r > 0.999999 ? 0.999999 : r; }

    // Chance the player wins a decision. A chance outside 5-95% is never
    // pulled toward that band, only held there when luck moves it.
    function win(p, c) {
        var d = ODDS[level(c)];
        if (!d || !(p >= 0)) return p;
        return Math.max(Math.min(p, 0.05), Math.min(Math.max(p, 0.95), p + d));
    }
    function scaled(p, f) {
        if (f === 1 || !(p >= 0)) return p;
        return Math.min(Math.max(p, 0.95), p * f);
    }
    function bad(p, c) { return scaled(p, RISK[level(c)]); }
    function good(p, c) { return scaled(p, GOOD[level(c)]); }
    function roundTo(x, step) { return step ? Math.round(x / step) * step : x; }
    function cost(x, c, step) { var f = COST[level(c)]; return f === 1 || !(x > 0) ? x : roundTo(x * f, step); }
    function pay(x, c, step) { var f = PAY[level(c)]; return f === 1 || !(x > 0) ? x : roundTo(x * f, step); }
    // r in [0, 1). goodHigh: a high roll is good for the player. Bad luck
    // moves the roll toward the bad end, good luck toward the good end; the
    // ends of the range stay where they are.
    function roll(r, goodHigh, c) {
        var l = level(c), k = TILT[l];
        if (k === 1 || !(r >= 0)) return r;
        var high = (l > 3) === !!goodHigh;
        return high ? 1 - Math.pow(1 - r, k) : Math.pow(r, k);
    }
    // A roll r that wins when r >= 1 - p (goodHigh) or r < p (good low),
    // moved so the player wins with win(p) instead of p.
    function shiftWin(r, p, goodHigh, c) {
        var d = win(p, c) - p;
        if (!d) return r;
        return clamp01(goodHigh ? r + d : r - d);
    }

    // Runs fn with the company's getRandom passing each draw through
    // plan[i] (a function of the draw, or null). The game's own generator is
    // still called once per draw, so a seeded save replays the same stream.
    function withRandom(c, plan, fn) {
        if (!c || typeof c.getRandom !== "function" || level(c) === 3) return fn();
        var own = Object.prototype.hasOwnProperty.call(c, "getRandom");
        var prev = c.getRandom, i = 0;
        c.getRandom = function () {
            var r = prev.apply(c, arguments);
            var t = plan[i++];
            if (typeof t !== "function") return r;
            try { return clamp01(t(r)); } catch (e) { return r; }
        };
        try { return fn(); }
        finally { if (own) c.getRandom = prev; else delete c.getRandom; }
    }

    // ── The level ───────────────────────────────────────────────────
    function displayedYear(c) {
        try { return c.getCurrentDate().year; } catch (e) { return 0; }
    }
    function avgScore(g) {
        try { if (A.getAverageGameScore) return A.getAverageGameScore(g); } catch (e) {}
        return g && g.score || 0;
    }
    function gamesSignal(c) {
        var log = c.gameLog || [], picked = [];
        for (var i = log.length - 1; i >= 0 && picked.length < GAME_COUNT; i--) {
            var g = log[i], f = g && g.flags || {};
            // Franchises' branch and label games are another team's work.
            if (!g || f.portOf || f.isRemake || f.isExtensionPack || f.frmBranch || f.frmPublished) continue;
            picked.push(avgScore(g));
        }
        if (!picked.length) return 0;
        var sum = 0;
        for (var j = 0; j < picked.length; j++) sum += picked[j];
        var avg = sum / picked.length;
        return avg >= GAMES_HIGH ? 1 : avg < GAMES_LOW ? -1 : 0;
    }
    function aiSignal(c, y) {
        var all = [];
        try { all = typeof window.acGetRivals === "function" ? window.acGetRivals() || [] : []; } catch (e) { all = []; }
        var fans = [];
        for (var i = 0; i < all.length; i++) {
            var r = all[i];
            if (r && r.introFired && !r.bankrupt && !r.acquired) fans.push(r.fans || 0);
        }
        if (!fans.length) return 0;
        fans.sort(function (a, b) { return a - b; });
        var top = fans[fans.length - 1];
        var mid = fans.length % 2 ? fans[(fans.length - 1) / 2] : (fans[fans.length / 2 - 1] + fans[fans.length / 2]) / 2;
        var mine = c.fans || 0;
        if (top > 0 && mine >= AI_LEAD * top) return 1;
        if (mine < mid && !(y < AI_BEHIND_FROM)) return -1;
        return 0;
    }
    function cashBand(y) {
        if (y < 1) return null;
        if (y < CASH.length) return [CASH[y][0] * 1E3, CASH[y][1] * 1E3];
        var last = CASH[CASH.length - 1], g = Math.pow(CASH_GROWTH, y - (CASH.length - 1));
        return [last[0] * 1E3 * g, last[1] * 1E3 * g];
    }
    function moneySignal(c, y, st) {
        var band = cashBand(y), cash = c.cash || 0;
        if (st.red || cash < 0) return -1;
        if (!band) return 0;
        if (cash > band[1]) return 1;
        if (cash < band[0]) return -1;
        return 0;
    }
    function targetOf(sum) {
        return sum >= 2 ? 1 : sum === 1 ? 2 : sum === 0 ? 3 : sum === -1 ? 4 : 5;
    }

    function stateOf(c) {
        if (!c.flags) c.flags = {};
        var st = c.flags.acLuck;
        if (!st || typeof st !== "object") st = c.flags.acLuck = { lvl: 3, y: displayedYear(c), red: false };
        return st;
    }
    // Called at each week. A new displayed year moves the level one step
    // toward the target the three signals give.
    function update(c) {
        c = companyOf(c);
        if (!c) return;
        var st = stateOf(c), y = displayedYear(c);
        if ((c.cash || 0) < 0 && y === st.y) st.red = true;
        if (y === st.y) return;
        if (y > st.y && y >= FIRST_YEAR) {
            var s = [gamesSignal(c), aiSignal(c, y), moneySignal(c, y, st)];
            var target = targetOf(s[0] + s[1] + s[2]);
            var was = st.lvl >= 1 && st.lvl <= 5 ? st.lvl : 3;
            st.lvl = target > was ? was + 1 : target < was ? was - 1 : was;
            st.t = target;
            st.s = s.join(",");
            try { if (A.devLog) A.devLog.log("luck", { year: y, level: st.lvl, target: target, signals: st.s, cash: Math.round(c.cash || 0) }); } catch (e) {}
        }
        st.y = y;
        st.red = (c.cash || 0) < 0;
    }

    // ── The game's own events ───────────────────────────────────────
    // The game formats an amount into the text when the notice is made; the
    // scaled amount replaces each formatted occurrence that is not part of a
    // longer number.
    function swapIn(s, from, to) {
        if (typeof s !== "string" || !from || from === to) return s;
        var out = "", i = 0, at;
        while ((at = s.indexOf(from, i)) >= 0) {
            var before = at > 0 ? s.charAt(at - 1) : "", after = s.charAt(at + from.length);
            out += s.slice(i, at);
            out += /[0-9.,]/.test(before) || /[0-9]/.test(after) ? from : to;
            i = at + from.length;
        }
        return out + s.slice(i);
    }
    function swapMoney(n, from, to, fmt) {
        if (!n || from === to) return n;
        var a, b;
        try { a = fmt(from); b = fmt(to); } catch (e) { return n; }
        if (a === b) return n;
        n.text = swapIn(n.text, a, b);
        if (typeof n.buttonText === "string") n.buttonText = swapIn(n.buttonText, a, b);
        if (n.options) for (var i = 0; i < n.options.length; i++) n.options[i] = swapIn(n.options[i], a, b);
        return n;
    }
    function shortNum(x) { return UI.getShortNumberString(x); }
    function longNum(x) { return UI.getLongNumberString(x); }
    // Runs fn with company.adjustCash replacing an amount equal to `from`.
    function withCash(c, from, to, fn) {
        if (!c || from === to || typeof c.adjustCash !== "function") return fn();
        var own = Object.prototype.hasOwnProperty.call(c, "adjustCash");
        var prev = c.adjustCash;
        c.adjustCash = function (amount, label) {
            return prev.call(c, amount === from ? to : amount, label);
        };
        try { return fn(); }
        finally { if (own) c.adjustCash = prev; else delete c.adjustCash; }
    }
    function wrap(obj, key, tag, make) {
        if (!obj || typeof obj[key] !== "function" || obj[key][tag]) return;
        var orig = obj[key], w = make(orig);
        for (var p in orig) if (Object.prototype.hasOwnProperty.call(orig, p)) w[p] = orig[p];
        w[tag] = true;
        obj[key] = w;
    }

    var BAD_EVENTS = { scam1: 1, patchRequired: 1, creditCard: 1, patentTroll: 1, industrialSabotage: 1 };
    var GOOD_EVENTS = { hobbyComputerClub: 1, localNewsPaper: 1, productPlacement1: 1, piracy1: 1, womenInTech: 1 };

    function installVanilla() {
        if (typeof DecisionNotifications === "undefined") return;
        var D = DecisionNotifications;

        // The game picks one random event among the eligible ones with a
        // single draw; luck weighs the bad and the good ones.
        wrap(D, "getRandomEvents", "_acLuck", function (orig) {
            return function (co) {
                var c = co || companyOf();
                if (level(c) === 3 || typeof Array.prototype.pickRandom !== "function") return orig.apply(this, arguments);
                var pick = Array.prototype.pickRandom;
                Array.prototype.pickRandom = function (src) {
                    var list = this;
                    if (src || !list.length || !GameManager.company) return pick.apply(list, arguments);
                    for (var i = 0; i < list.length; i++) if (!list[i] || !list[i].isRandomEvent) return pick.apply(list, arguments);
                    var w = [], total = 0, l = level(GameManager.company);
                    for (var j = 0; j < list.length; j++) {
                        var id = list[j].id, f = BAD_EVENTS[id] ? RISK[l] : GOOD_EVENTS[id] ? GOOD[l] : 1;
                        w.push(f); total += f;
                    }
                    var r = GameManager.company.getRandom() * total;
                    for (var k = 0; k < list.length; k++) { r -= w[k]; if (r < 0) return list[k]; }
                    return list[list.length - 1];
                };
                try { return orig.apply(this, arguments); }
                finally { Array.prototype.pickRandom = pick; }
            };
        });

        var pt = D.patentTroll;
        if (pt) {
            wrap(pt, "getNotification", "_acLuck", function (orig) {
                return function (c) {
                    var n = orig.apply(this, arguments);
                    try {
                        var f = c.flags.lastPatentTroll, was = f && f.cost;
                        if (was > 0 && level(c) !== 3) {
                            var now = Math.floor(cost(was, c));
                            f.cost = now;
                            swapMoney(n, was, now, shortNum);
                            swapMoney(n, Math.floor(was / 2), Math.floor(now / 2), shortNum);
                        }
                    } catch (e) {}
                    return n;
                };
            });
            wrap(pt, "complete", "_acLuck", function (orig) {
                return function (a) {
                    var self = this, args = arguments, c = companyOf();
                    var chance = c && c.flags && c.flags.lastPatentTroll && c.flags.lastPatentTroll.fanChance || 50;
                    var plan = a === 1 ? [function (r) { return shiftWin(r, 0.5, true, c); }]
                        : a === 2 ? [function (r) { return shiftWin(r, chance / 100, false, c); }, function (r) { return roll(r, true, c); }]
                        : [];
                    return withRandom(c, plan, function () { return orig.apply(self, args); });
                };
            });
        }

        var scam = D.scam1;
        if (scam) {
            wrap(scam, "getNotification", "_acLuck", function (orig) {
                return function (c) {
                    var n = orig.apply(this, arguments);
                    try {
                        var now = Math.round(cost(12E4, c, 1E3));
                        c.flags.acLuckScam = now;
                        swapMoney(n, 12E4, now, shortNum);
                    } catch (e) {}
                    return n;
                };
            });
            wrap(scam, "complete", "_acLuck", function (orig) {
                return function () {
                    var self = this, args = arguments, c = companyOf();
                    var now = c && c.flags && c.flags.acLuckScam;
                    return withCash(c, -12E4, now > 0 ? -now : -12E4, function () { return orig.apply(self, args); });
                };
            });
        }

        var card = D.creditCard;
        if (card) {
            wrap(card, "getNotification", "_acLuck", function (orig) {
                return function (c) {
                    var n = orig.apply(this, arguments);
                    try {
                        var was = c.flags.creditCardDamages;
                        if (was > 0 && level(c) !== 3) {
                            var now = cost(was, c);
                            c.flags.creditCardDamages = now;
                            swapMoney(n, was, now, longNum);
                        }
                    } catch (e) {}
                    return n;
                };
            });
        }

        var patch = D.patchRequired;
        if (patch) {
            wrap(patch, "getNotification", "_acLuck", function (orig) {
                return function (c) {
                    var self = this, args = arguments;
                    var n = withRandom(c, [null, function (r) { return roll(r, false, c); }], function () { return orig.apply(self, args); });
                    try {
                        var pd = c.flags.patchData;
                        if (pd && pd.patchCost > 0) pd.patchCost = cost(pd.patchCost, c, 1E4);
                    } catch (e) {}
                    return n;
                };
            });
        }

        var infCb = D.infringmentCallback;
        if (infCb) {
            wrap(infCb, "complete", "_acLuck", function (orig) {
                return function () {
                    var self = this, args = arguments, c = companyOf();
                    var stopped = !!(c && c.flags && c.flags.infringment);
                    return withRandom(c, [function (r) { return roll(r, !stopped, c); }], function () { return orig.apply(self, args); });
                };
            });
        }

        var pir = D.piracy1;
        if (pir) {
            wrap(pir, "complete", "_acLuck", function (orig) {
                return function (a) {
                    var self = this, args = arguments, c = companyOf();
                    var plan = a === 0
                        ? [function (r) { return roll(r, false, c); }, function (r) { return roll(r, true, c); }]
                        : [function (r) { return roll(r, true, c); }];
                    return withRandom(c, plan, function () { return orig.apply(self, args); });
                };
            });
        }

        var pp = D.productPlacement;
        if (pp && pp.id === "productPlacement1") {
            wrap(pp, "getNotification", "_acLuck", function (orig) {
                return function (c) {
                    var n = orig.apply(this, arguments);
                    try {
                        var now = Math.round(pay(2E5, c, 1E3));
                        c.flags.acLuckPlacement = now;
                        swapMoney(n, 2E5, now, shortNum);
                    } catch (e) {}
                    return n;
                };
            });
            wrap(pp, "complete", "_acLuck", function (orig) {
                return function () {
                    var self = this, args = arguments, c = companyOf();
                    var now = c && c.flags && c.flags.acLuckPlacement;
                    return withCash(c, 2E5, now > 0 ? now : 2E5, function () { return orig.apply(self, args); });
                };
            });
        }

        var q1 = D.gameInterviewQ1;
        if (q1) {
            wrap(q1, "complete", "_acLuck", function (orig) {
                return function () {
                    var self = this, args = arguments, c = companyOf();
                    return withRandom(c, [function (r) { return roll(r, true, c); }], function () { return orig.apply(self, args); });
                };
            });
        }
        var q2 = D.gameInterviewQ2;
        if (q2) {
            wrap(q2, "complete", "_acLuck", function (orig) {
                return function () {
                    var self = this, args = arguments, c = companyOf();
                    var up = function (r) { return roll(r, true, c); };
                    return withRandom(c, [null, up, up], function () { return orig.apply(self, args); });
                };
            });
        }
    }

    L.level = level;
    L.win = win;
    L.bad = bad;
    L.good = good;
    L.cost = cost;
    L.pay = pay;
    L.roll = roll;
    L.shiftWin = shiftWin;
    L.withRandom = withRandom;
    L.update = update;
    L.state = function (c) { c = companyOf(c); return c ? stateOf(c) : null; };
    L.signals = function (c) {
        c = companyOf(c);
        if (!c) return null;
        var st = stateOf(c);
        var y = displayedYear(c);
        return { games: gamesSignal(c), ai: aiSignal(c, y), money: moneySignal(c, y, st) };
    };
    L.cashBand = cashBand;
    L.TABLES = { ODDS: ODDS, RISK: RISK, GOOD: GOOD, COST: COST, PAY: PAY, TILT: TILT };
    L.installVanilla = installVanilla;

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { update(); } catch (e) {} });
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { try { installVanilla(); } catch (e) {} });
    }
})();
