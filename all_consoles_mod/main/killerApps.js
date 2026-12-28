// ******************************************************************************************
// FILE: killerApps.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// Killer apps on small platforms. An exclusive with a good review average on
// a platform under 6 percent of the market makes the platform itself grow:
// people buy the hardware for the game. The growth is added on top of the
// platform's own market curve, builds over about half a year and stays until
// the platform retires, so the platform's size never goes down.
//
// Sales: vanilla computes a game's whole sale at release from the market at
// release and pays it out falling from the first week. A killer app also
// sells to the new owners (ATTACH times as often as to the old ones), and the
// bigger the growth is next to the platform's own size, the more of its
// launch sale arrives as the platform grows. A big hit therefore sells more
// each week for months before it falls.
//
// State: company.flags.acKillerApps = {platformId: [{g, w, a}]} (game, release
// week, growth in market units) and game.flags.acKillerApp on the game. The
// platform objects are rebuilt from their definitions on every load and are
// shared by every save, so nothing is written to them.
(function () {
    "use strict";
    window.ACM = window.ACM || {};

    // Growth as a share of the biggest platform that takes the game's size:
    // 7.5 % at a review average of 9, doubling with every half point (10 gives
    // 30 %, 11/10 about 42 %), faded in from 7 so there is no step.
    var BASE = 0.075, FROM = 7;
    var SIZE = { small: 0.6, medium: 0.8, large: 0.9, aaa: 1 };
    // Full growth under 3 % share, less up to 6 %, none from 6 % (the mod's
    // niche threshold). The share counts earlier growth, so a platform that
    // has grown from hits gets less from the next and stops at 6 %.
    var NICHE = 6, FULL = 3;
    var ROLL_LOW = 0.8, ROLL_SPAN = 0.4;
    // Growth after t weeks: 1 - exp(-(t / RAMP)^2); half at about 15 weeks.
    var RAMP = 18;
    // Weeks after release when what is left of the held sale is paid.
    var END = 60;
    // The people who buy the platform for the game buy it this many times as
    // often as the platform's other owners.
    var ATTACH = 2;
    // Share of the launch sale held back and paid as the platform grows:
    // none while the growth is under a quarter of the platform's own size,
    // HOLD from three quarters.
    var HOLD = 0.75, HOLD_FROM = 0.25, HOLD_FULL = 0.75;
    // The news story: only for growth of at least a quarter of the platform,
    // this many weeks after release.
    var NOTICE_FROM = 0.25, NOTICE_WEEK = 8;
    // Vanilla's reach factor per game size (Sales.calculateSales).
    var REACH = { small: 1, medium: 2, large: 2.2, aaa: 2.5 };

    var clamp = function (x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; };
    var growthPct = function (score) {
        if (!(score > FROM)) return 0;
        return BASE * Math.pow(4, score - 9) * Math.min(1, score - FROM);
    };
    var ramp = function (t) {
        if (!(t > 0)) return 0;
        var x = t / RAMP;
        return 1 - Math.exp(-x * x);
    };
    var retireWeek = function (p) {
        try { var r = Platforms.getRetireDate(p); return typeof r === "number" ? r : Infinity; } catch (e) { return Infinity; }
    };
    var supports = function (p, size) {
        try { return Platforms.doesPlatformSupportGameSize(p, size) !== false; } catch (e) { return true; }
    };
    var marketAt = function (p, week, co) {
        try { var v = Platforms.getMarketSizeForWeek(p, week, co); return v > 0 ? v : 0; } catch (e) { return 0; }
    };

    // What a release would do, without drawing any random number: used both
    // when the game is released and by the platform seller boost
    // (code_after.js), which the growth replaces, in whichever order the two
    // release handlers run.
    function plan(co, game) {
        if (!co || !game || !game.flags) return null;
        if (game.flags.isExtensionPack || game.flags.portOf || game.flags.mmo) return null;
        if (!game.platforms || game.platforms.length !== 1) return null;
        var p = game.platforms[0];
        if (!p || p.id == null || p.isCustom || p.acPeerOwner) return null;
        var score = ACM.getAverageGameScore ? ACM.getAverageGameScore(game) : game.score;
        var pct = growthPct(score);
        if (!(pct > 0)) return null;
        var week = typeof game.releaseWeek === "number" ? game.releaseWeek : Math.floor(co.currentWeek);
        var on = Platforms.getPlatformsOnMarket(co) || [];
        var vanilla = ACM.getVanillaMarketSize || Platforms.getMarketSizeForWeek;
        var own = marketAt(p, week, co), total = 0, big = 0, seen = false;
        for (var i = 0; i < on.length; i++) {
            var q = on[i];
            if (!q) continue;
            if (q === p || q.id === p.id) { seen = true; total += own; }
            else total += marketAt(q, week, co);
            if (q.isCustom || q.acPeerOwner || !supports(q, game.gameSize)) continue;
            var v = 0;
            try { v = vanilla.call(Platforms, q, week, co) || 0; } catch (e) { }
            if (v > big) big = v;
        }
        if (!seen) total += own;
        if (!(own > 0) || !(total > 0) || !(big > 0)) return null;
        var share = own / total * 100;
        var fade = clamp((NICHE - share) / (NICHE - FULL), 0, 1);
        if (!(fade > 0)) return null;
        return { platform: p, score: score, pct: pct, share: share, fade: fade, own: own, big: big, week: week,
            base: big * pct * (SIZE[game.gameSize] || 1) * fade };
    }

    // The extra sale to the new owners, with vanilla's own sales formula
    // (Sales.calculateSales) for a single platform: reach = market x size
    // factor x score curve x audience fit, units = reach x (0.8 x score / 10 +
    // 0.2 x random), less piracy.
    function extraCash(co, game, p, growth) {
        var d = clamp(typeof game.score === "number" ? game.score : 1, 1, 10);
        var year = co.getCurrentDate().year;
        var v, r = 1;
        if (d <= 9) { v = Math.pow(d, 3) / 100 * 0.2; if (co.currentLevel === 4) r = 1.25; }
        else { v = Math.pow(d, 3) / (100 - 35 * (d - 9)); r = year < 6 ? 0.65 : co.currentLevel === 4 ? 0.35 : 0.5; }
        v = v * r / 15 * 0.2 + 0.008;
        try { v *= Platforms.getAudienceWeighting([p], game.targetAudience); } catch (e) { }
        var reach = growth * (REACH[game.gameSize] || 1) * v * ATTACH;
        if (game.flags.royaltyRate) reach *= 10;
        var units = Math.floor(0.8 * reach * d / 10 + 0.2 * reach * co.getRandom());
        var pr = game.flags.piracyRate;
        if (typeof pr === "number" && pr > 0) units = Math.floor(units * (1 - Math.min(pr, 100) / 100));
        var price = game.unitPrice;
        if (!(price > 0)) { try { price = Sales.getUnitPrice(game); } catch (e) { price = 0; } }
        var cash = units * price;
        return cash > 0 && isFinite(cash) ? Math.floor(cash) : 0;
    }

    function onRelease(e) {
        try {
            var co = e && e.company, game = e && e.game;
            var pl = plan(co, game);
            if (!pl) return;
            var growth = Math.round(pl.base * (ROLL_LOW + ROLL_SPAN * co.getRandom()));
            if (!(growth > 0)) return;
            if (!co.flags.acKillerApps) co.flags.acKillerApps = {};
            var list = co.flags.acKillerApps[pl.platform.id] || (co.flags.acKillerApps[pl.platform.id] = []);
            list.push({ g: game.id, w: pl.week, a: growth });
            var ratio = growth / pl.own;
            game.flags.acKillerApp = {
                p: pl.platform.id, w: pl.week, a: growth,
                r: Math.round(ratio * 1000) / 1000,
                h: Math.round(HOLD * clamp((ratio - HOLD_FROM) / (HOLD_FULL - HOLD_FROM), 0, 1) * 1000) / 1000,
                x: extraCash(co, game, pl.platform, growth)
            };
        } catch (err) {
            if (ACM.logDebug) ACM.logDebug("killerApps", "release: " + (err && err.message));
        }
    }

    // ── The platform grows ──
    // Added on top of every market size the game reads for this company
    // (picker, market share charts, sales of later games, the AI studios that
    // read it), while the platform is on the market. Calls for another company
    // or a fake one (the sales graph) see their own flags, which have none.
    function liftAt(p, week, co) {
        var map = co && co.flags && co.flags.acKillerApps;
        var list = map && p && p.id != null ? map[p.id] : null;
        if (!list || !list.length) return 0;
        var add = 0;
        for (var i = 0; i < list.length; i++) {
            var e = list[i];
            if (e && week > e.w) add += (e.a || 0) * ramp(week - e.w);
        }
        return add;
    }
    // Both wrappers are installed once, marked on Platforms and Sales:
    // mod.allLoaded comes again with other mods, and by then another file
    // (perf.js) may have wrapped the function outside this one, so a mark on
    // the function itself would not be seen and the growth would be added
    // twice.
    function wrapMarket() {
        var orig = Platforms.getMarketSizeForWeek;
        if (typeof orig !== "function" || Platforms._acKillerAppWrapped) return;
        Platforms._acKillerAppWrapped = true;
        var w = function (a, c, f) {
            var v = orig.apply(this, arguments);
            try {
                if (!(v > 0)) return v;
                var co = f || (typeof GameManager !== "undefined" ? GameManager.company : null);
                if (!co || !co.flags || !co.flags.acKillerApps || !a || a.id == null || !co.flags.acKillerApps[a.id]) return v;
                if (c >= retireWeek(a)) return v;
                return v + liftAt(a, c, co);
            } catch (e) { return v; }
        };
        for (var k in orig) if (orig.hasOwnProperty(k)) w[k] = orig[k];
        w._acKillerApp = true;
        Platforms.getMarketSizeForWeek = w;
    }

    // ── The game sells to the new owners ──
    // P = the held part of the launch sale + the extra sale. P is added to
    // totalSalesCash at the first sales week and paid out along the growth
    // curve, all of it by END. Vanilla's getIncome runs on the rest (the free
    // part) with what is still pending taken out of the total, so its payout
    // and its thresholds work on that part only, and the game is never sold
    // out while anything is pending. All amounts are whole credits, as
    // vanilla's are.
    function sleeperIncome(self, orig, args, co, game, k) {
        if (!k.s) {
            k.s = 1;
            k.t0 = Math.floor(game.totalSalesCash || 0);
            k.P = Math.floor((k.h || 0) * k.t0) + Math.floor(k.x || 0);
            k.rel = 0;
            game.totalSalesCash = (game.totalSalesCash || 0) + Math.floor(k.x || 0);
        }
        var t = Math.floor(co.currentWeek) - game.releaseWeek;
        var due = 0;
        if (k.rel < k.P) {
            var target = t >= END ? k.P : Math.min(k.P, Math.floor(k.P * ramp(t)));
            if (target > k.rel) due = target - k.rel;
        }
        var saved = game.totalSalesCash, free = 0;
        game.totalSalesCash = saved - (k.P - k.rel);
        try {
            if (game.totalSalesCash > (game.currentSalesCash || 0)) free = orig.apply(self, args);
        } finally {
            game.totalSalesCash = saved;
        }
        if (!(free > 0)) free = 0;
        // Vanilla's sellGame ends the sale (totalSalesCash = currentSalesCash)
        // in a week whose whole-credit income is 0, so a week that would pay
        // nothing while something is pending pays what is left.
        if (k.rel + due < k.P && Math.floor((free + due) * (game.flags.royaltyRate || 1)) < 1) due = k.P - k.rel;
        k.rel += due;
        return free + due;
    }
    function wrapIncome() {
        var orig = Sales.getIncome;
        if (typeof orig !== "function" || Sales._acKillerAppWrapped) return;
        Sales._acKillerAppWrapped = true;
        var w = function (a, b) {
            var k = b && b.flags && b.flags.acKillerApp;
            if (!k || b.flags.mmo || !a || (!(k.h > 0) && !(k.x > 0))) return orig.apply(this, arguments);
            try { return sleeperIncome(this, orig, arguments, a, b, k); }
            catch (e) { return orig.apply(this, arguments); }
        };
        for (var p in orig) if (orig.hasOwnProperty(p)) w[p] = orig[p];
        w._acKillerApp = true;
        Sales.getIncome = w;
    }

    // ── The news ──
    var findPlatform = function (id) {
        var all = Platforms.allPlatforms || [];
        for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) return all[i];
        return null;
    };
    function noticeText(game, p, ratio) {
        var x = 1 + ratio, text;
        if (x < 1.85) text = "Stores cannot keep the {0} on the shelves, and most buyers walk out with {1}. {2} has stepped up production, and the {0} is now expected to grow by about {3}% over the coming months. Every new owner is someone who may buy {1}, and our next games for the {0} as well.".localize();
        else if (x < 2.5) text = "Stores cannot keep the {0} on the shelves, and most buyers walk out with {1}. {2} has stepped up production, and the {0} is now expected to roughly double in size over the coming months. Every new owner is someone who may buy {1}, and our next games for the {0} as well.".localize();
        else text = "Stores cannot keep the {0} on the shelves, and most buyers walk out with {1}. {2} has stepped up production, and the {0} is now expected to grow to about {3} times its size over the coming months. Every new owner is someone who may buy {1}, and our next games for the {0} as well.".localize();
        var amount = x < 1.85 ? Math.round(ratio * 20) * 5 : Math.round(x);
        return text.format(p.name, game.title, p.company || "The manufacturer".localize(), amount);
    }
    function onWeek(co) {
        try {
            if (!co || !co.gameLog || !co.flags || !co.flags.acKillerApps) return;
            var now = Math.floor(co.currentWeek);
            for (var i = co.gameLog.length - 1, n = 0; i >= 0 && n < 12; i--, n++) {
                var game = co.gameLog[i], k = game && game.flags && game.flags.acKillerApp;
                if (!k || k.nt || !(k.r >= NOTICE_FROM)) continue;
                if (now - game.releaseWeek < NOTICE_WEEK) continue;
                k.nt = 1;
                var p = findPlatform(k.p);
                if (!p || now >= retireWeek(p)) continue;
                var n2 = new Notification({
                    header: "{0} flies off the shelves".localize().format(p.name),
                    text: noticeText(game, p, k.r),
                    type: NotificationType.IndustryNews,
                    image: ACM.platformImageNow ? ACM.platformImageNow(p, co.currentWeek) : p.iconUri
                });
                n2._acDescApplied = true;
                co.notifications.push(n2);
            }
        } catch (err) {
            if (ACM.logDebug) ACM.logDebug("killerApps", "notice: " + (err && err.message));
        }
    }

    var installed = false;
    function install() {
        if (typeof Platforms === "undefined" || typeof Sales === "undefined") return;
        wrapMarket();
        wrapIncome();
        if (installed) return;
        installed = true;
        GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, onRelease);
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function (e) {
            onWeek(e && e.company ? e.company : (typeof GameManager !== "undefined" ? GameManager.company : null));
        });
    }
    // At mod.allLoaded, so the market wrapper sits outside the platform seller
    // boost and ACM.getVanillaMarketSize stays the curve without growth.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);

    ACM.killerApp = {
        plan: plan,
        growthPct: growthPct,
        ramp: ramp,
        liftAt: liftAt,
        extraCash: extraCash,
        replacesSeller: function (co, game) { try { return !!plan(co, game); } catch (e) { return false; } },
        onRelease: onRelease,
        onWeek: onWeek,
        install: install,
        K: { BASE: BASE, FROM: FROM, SIZE: SIZE, NICHE: NICHE, FULL: FULL, ROLL_LOW: ROLL_LOW, ROLL_SPAN: ROLL_SPAN,
             RAMP: RAMP, END: END, ATTACH: ATTACH, HOLD: HOLD, HOLD_FROM: HOLD_FROM, HOLD_FULL: HOLD_FULL,
             NOTICE_FROM: NOTICE_FROM, NOTICE_WEEK: NOTICE_WEEK }
    };
})();
