// ******************************************************************************************
// FILE: greatUnlock.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// The Great Unlock: an event chain for 2026 and the years after, the size of
// the 1983 crash chain. Pirates beat PC copy protection in March 2026, the
// PlayStation 5 and the Switch 2 were opened in September and October, and AI
// coding agents let hobbyists decompile console games and rebuild them as
// native PC ports in weeks. The main thread is the rebuilding of old games:
// a free native version of an old console game makes the studio's own port
// or remake of it worth less, and ports and remakes are a large part of the
// late game (ports 18-22 % of the games from year 20 in the statistics).
//
// Steps (displayed dates, scaled with the game length like every date):
//   A  30/6/4  PC copy protection falls (news). With pirate mode on, a game
//              with PC among its platforms counts as having outdated
//              protection until V7.
//   B  30/8/3  Publishers drop copy protection (decision, pirate mode only):
//              drop it (+1 % fans now, +0.5 % per release, games count as
//              unprotected until one ships with V7) or keep it.
//   C  30/10/2 Newspaper front page "The Locks Are Off". From here V6 and
//              older count as outdated on every platform.
//   D  C + 3 weeks, when the studio has a console game at least five years
//              old: fans rebuilt one of our games (decision). The answer
//              becomes the studio's stance for every later rebuild:
//              stop (legal fees and fans each time), let it be (ports and
//              remakes of rebuilt games sell 25 % less) or make it official
//              (their ports cost half, finish sooner and sell 10 % less).
//              Later rebuilds come about once a year, twice a year after J.
//   E  31/1/2  The platforms pick sides (news): Sony and Nintendo platforms
//              cost 20 % more to develop for; ports to PC and to Microsoft,
//              Valve and Apple platforms cost 30 % less and finish sooner.
//              Games only on Sony and Nintendo platforms count as protected
//              again with V6.
//   F  31/3/2  Copy Protection V7 (news, pirate mode only). V7 needs V6 at
//              level 3 and counts as excellent until J.
//   G  32/2/1  Our hit, rebuilt (decision; again from 34/8/1): sue (4 % of
//              cash, a ruling after 8 weeks, even odds), ignore it (the game
//              counts as rebuilt, -15 % of its remaining sales) or make an
//              official remake (half of the next remake's cost comes back).
//   J  33/12/1 The pirates catch up. V7 becomes acceptable at best, so
//              excellent cannot be reached again. With pirate mode on a
//              decision: lock everything down, make buying easier than
//              copying, or let it be; the answer decides how much the new
//              piracy channels take (+1-2 pp on every game, +3-5 pp in full
//              pirate mode) and how often big games leak before launch.
//   I  34/3/1  The new normal: sums up the studio's answers, and the stance
//              on fan rebuilds can be changed once.
//
// A save that reaches several dates at once gets the steps GAP weeks apart.
// Piracy is changed through hooks in code_after.js (the piracyCalc wrapper),
// development costs through partners.js (withPrices), ports through port.js
// and remakes through remakes.js. Randomness uses company.getRandom.

(function () {
    "use strict";

    var IMG = allconsoles2026_modPath + "/images/notifications/";
    var ID = {
        a: "allconsoles2026-unlock-pc-falls",
        b: "allconsoles2026-unlock-drop-drm",
        c: "allconsoles2026-unlock-paper",
        d: "allconsoles2026-unlock-fan-rebuild",
        rebuild: "allconsoles2026-unlock-rebuild",
        e: "allconsoles2026-unlock-sides",
        f: "allconsoles2026-unlock-v7",
        g: "allconsoles2026-unlock-hit-rebuilt",
        gRuling: "allconsoles2026-unlock-hit-ruling",
        j: "allconsoles2026-unlock-pirates",
        i: "allconsoles2026-unlock-new-normal"
    };
    var DATE = { a: "30/6/4", b: "30/8/3", c: "30/10/2", e: "31/1/2", f: "31/3/2", g1: "32/2/1", j: "33/12/1", i: "34/3/1", g2: "34/8/1" };
    // Each step comes after the one before it: a save that reaches several
    // dates at once (an old save, a long game) gets them GAP weeks apart.
    var ORDER = [["a", null], ["b", "a"], ["c", "b"], ["e", "c"], ["f", "e"], ["g1", "f"], ["j", "g1"], ["i", "j"], ["g2", "i"]];
    var GAP = 6;
    var D_DELAY = 3;
    var REBUILD_AGE = 240;
    var REBUILD_GAP = 48, REBUILD_GAP_LATE = 24;
    var FIRST_REBUILD_PLATFORMS = ["PlayStation 4", "PlayStation 5", "Nintendo Switch", "Nintendo Switch 2", "Xbox 360"];
    var CLOSED = ["sony", "nintendo"], OPEN = ["microsoft", "valve", "apple"];
    var DEV_CLOSED = 1.2;
    var PORT_OPEN_COST = 0.7, PORT_OPEN_SPEED = 0.85;
    var PORT_OFFICIAL_COST = 0.5, PORT_OFFICIAL_SPEED = 0.7;
    var SALES = { let: 0.75, official: 0.9 };
    var LEAK_CHANCE = 0.10;
    var PARTNER_MAX = 120;
    // Prices of the paid answers: a share of the cash and a floor. At the
    // median studio's cash in years 30-34 (about 318M at year 30) they come to
    // 1-4 %, the range of the other late events' prices (4-5 %).
    var COST = {
        takedown: [0.02, 500000],   // D: take the first rebuild down
        rebuild: [0.01, 200000],    // each later rebuild under the stop stance
        sue: [0.04, 2000000],       // G: sue the team behind the rebuild
        lock: [0.03, 2000000],      // J: lock everything down
        meet: [0.015, 1000000]      // J: make buying easier
    };
    var V7_V = 14;
    // Vanilla's piracy shares by score (Sales.calculatePiracyPenalty): no or
    // outdated protection, and current protection.
    var VAN_NONE = [0.95, 0.9, 0.85, 0.8, 0.75, 0.8, 0.85, 0.9, 0.9, 0.92];
    var VAN_CURRENT = [0.05, 0.05, 0.05, 0.1, 0.1, 0.15, 0.2, 0.25, 0.25, 0.3];

    function flags(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function st(co) { var f = flags(co); if (!f.acUnlock || typeof f.acUnlock !== "object") f.acUnlock = {}; return f.acUnlock; }
    function week(s) { return General.getWeekFromDateString(s); }
    function now(co) { return Math.floor(co.currentWeek || 0); }
    function pirate(co) { return !!(co && co.flags && co.flags.pirateMode); }
    function light(co) { return !!(co && co.flags && co.flags.realisticPiracy); }
    function rnd(co) { return (co && typeof co.getRandom === "function") ? co.getRandom() : Math.random(); }
    function round50k(v) { return Math.round(v / 5E4) * 5E4; }
    function money(v) { return UI.getShortNumberString(v); }
    // The language's own digit grouping (Spanish writes 1.234).
    function thou(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    function cashOf(co) { return Math.max(0, co.cash || 0); }
    // Luck (luck.js) moves the legal and takedown prices, not the price of
    // making buying easier, which is an investment.
    function costOf(co, key) {
        var v = Math.max(COST[key][1], round50k(COST[key][0] * cashOf(co)));
        return key === "meet" ? v : Math.max(5E4, round50k(ACM.luck.cost(v, co)));
    }
    function salesOf(g) {
        return (typeof g.totalSalesCash === "number" && isFinite(g.totalSalesCash)) ? g.totalSalesCash : (g.revenue || 0);
    }
    function scoreOf(g) {
        try { if (window.ACM && ACM.getAverageGameScore) return ACM.getAverageGameScore(g) || g.score || 0; } catch (e) {}
        return g.score || 0;
    }
    function gameById(co, id) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === id) return log[i];
        return null;
    }
    function fansBy(co, frac) {
        var n = Math.floor((co.fans || 0) * Math.abs(frac));
        if (n > 0) co.adjustFans(frac < 0 ? -n : n);
        return n;
    }
    // Keeps the sales already made and takes a share of what is still to come.
    function cutRemaining(g, frac) {
        if (!g || g.soldOut) return false;
        var cur = g.currentSalesCash || 0, total = g.totalSalesCash;
        if (typeof total !== "number" || !(total > cur)) return false;
        g.totalSalesCash = Math.floor(cur + (total - cur) * (1 - frac));
        return true;
    }
    function notice(header, text, image, type) {
        var n = new Notification({ header: header, text: text, image: image, type: type || "IndustryNews" });
        n._acDescApplied = true;
        return n;
    }
    function push(co, n) { co.notifications.push(n); return n; }

    // ── Platforms ──────────────────────────────────────────────────────
    function isPC(p) { return !!(p && (p.id === "PC" || p.name === "PC")); }
    function makerKey(p) {
        try { var m = window.ACM && ACM.partners && ACM.partners.makerOf(p); return m ? m.key : null; } catch (e) { return null; }
    }
    function isClosed(p) { return CLOSED.indexOf(makerKey(p)) >= 0; }
    function isOpen(p) { return isPC(p) || OPEN.indexOf(makerKey(p)) >= 0; }
    function closedOnly(g) {
        var ps = (g && g.platforms) || [], n = 0;
        for (var i = 0; i < ps.length; i++) { if (!ps[i]) continue; if (!isClosed(ps[i])) return false; n++; }
        return n > 0;
    }
    function hasPC(g) {
        var ps = (g && g.platforms) || [];
        for (var i = 0; i < ps.length; i++) if (isPC(ps[i])) return true;
        return false;
    }
    function consolePlatform(g) {
        var ps = (g && g.platforms) || [];
        for (var i = 0; i < ps.length; i++) if (ps[i] && !isPC(ps[i])) return ps[i];
        return null;
    }
    function partnerPoints(map) {
        try {
            var s = window.ACM && ACM.partners && ACM.partners.state();
            if (!s || !s.pts) return;
            for (var k in map) if (map.hasOwnProperty(k)) s.pts[k] = Math.max(0, Math.min(PARTNER_MAX, (s.pts[k] || 0) + map[k]));
        } catch (e) {}
    }

    // ── Chain timing ───────────────────────────────────────────────────
    function prevOf(key) {
        for (var i = 0; i < ORDER.length; i++) if (ORDER[i][0] === key) return ORDER[i][1];
        return null;
    }
    function due(co, key) {
        var s = st(co);
        if (s[key]) return false;
        var prev = prevOf(key);
        if (prev && !s[prev]) return false;
        var wk = co.currentWeek || 0;
        if (wk < week(DATE[key])) return false;
        if (prev && wk < s[prev] + GAP) return false;
        return true;
    }
    // Marks a step that does not apply to this save, so the chain goes on.
    function skip(co, key) { var s = st(co); s[key] = now(co); s[key + "Skip"] = true; }

    // ── Fan rebuilds ───────────────────────────────────────────────────
    function rebuildCandidates(co) {
        var log = co.gameLog || [], wk = co.currentWeek || 0, out = [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.flags || g.flags.acRebuilt) continue;
            if (g.flags.portOf || g.flags.isRemake || g.flags.isExtensionPack || g.flags.mmo) continue;
            if (typeof g.releaseWeek !== "number" || wk - g.releaseWeek < REBUILD_AGE) continue;
            if (!consolePlatform(g)) continue;
            out.push(g);
        }
        // Fans rebuild the games they love: a score of 8 or more, or one of
        // the three best sellers among the candidates.
        var bySales = out.slice().sort(function (x, y) { return salesOf(y) - salesOf(x); });
        var top = bySales.slice(0, 3);
        return bySales.filter(function (g) { return scoreOf(g) >= 8 || top.indexOf(g) >= 0; });
    }
    function pickRebuild(co, first) {
        var list = rebuildCandidates(co);
        if (!list.length) return null;
        if (first) {
            for (var i = 0; i < list.length; i++) {
                var ps = list[i].platforms || [];
                for (var j = 0; j < ps.length; j++) if (ps[j] && FIRST_REBUILD_PLATFORMS.indexOf(ps[j].name) >= 0) return list[i];
            }
        }
        return list[0];
    }
    function markRebuilt(co, g, how) {
        if (!g) return;
        if (!g.flags) g.flags = {};
        var prev = g.flags.acRebuilt;
        g.flags.acRebuilt = { w: now(co), how: how, half: !!(prev && prev.half) };
    }
    function rebuiltHow(g) { return (g && g.flags && g.flags.acRebuilt && g.flags.acRebuilt.how) || null; }
    function nextRebuildIn(co) {
        var s = st(co), base = s.j ? REBUILD_GAP_LATE : REBUILD_GAP;
        return base - 4 + Math.floor(rnd(co) * 9);
    }

    // ── Piracy (called from the piracyCalc wrapper in code_after.js) ───
    function drmOf(g) {
        var fs = (g && g.features) || [];
        for (var i = 0; i < fs.length; i++) if (fs[i] && fs[i].category === "DRM") return fs[i];
        return null;
    }
    function vanillaExpected() {
        var co = GameManager.company, y = 0;
        try { y = co.getCurrentDate().year; } catch (e) {}
        var mod = (GameManager.flags && GameManager.flags.gameLengthModifier) || 1;
        return Math.max(0, Math.min(5, Math.floor(y / (5 / mod))));
    }
    // The tier the market expects (V1 = 0 ... V7 = 6); null keeps vanilla.
    // Between C and J it lies between V6 and V7: V6 is outdated, V7 ahead.
    function expectedTier(co, g) {
        var s = st(co);
        if (s.j) return 6;
        if (s.c) return (s.e && closedOnly(g)) ? null : 5.5;
        if (s.a && hasPC(g)) return 5.5;
        return null;
    }
    function setStrength(co, g, score, result, strength) {
        var di = Math.max(1, Math.min(10, Math.round(score || 1))) - 1;
        var k = strength === 0 ? VAN_NONE[di] : strength === 1 ? VAN_CURRENT[di] : strength === -1 ? VAN_NONE[di] - 0.3 : VAN_CURRENT[di] - 0.1;
        if (strength <= 0) k -= 0.1 * rnd(co);
        var sign = (typeof Math.randomSign === "function") ? Math.randomSign() : (rnd(co) < 0.5 ? -1 : 1);
        k += 0.05 * rnd(co) * sign;
        result.piracyFactor = Math.max(0, Math.min(0.98, k));
        g.flags.drmStrength = strength;
    }
    function retier(co, g, score, result) {
        if (!result || !g || !g.flags || !pirate(co)) return;
        var s = st(co), drm = drmOf(g);
        // A studio that dropped its copy protection ships every game without
        // it until one comes out with V7.
        if (s.drop && (!drm || drm.v < V7_V)) {
            if (g.flags.drmStrength !== 0) setStrength(co, g, score, result, 0);
            return;
        }
        if (!drm || typeof drm.v !== "number") return;
        var e = expectedTier(co, g);
        // Vanilla finds V7's v in no list and reads it as outdated.
        if (e === null) { if (drm.v < V7_V) return; e = vanillaExpected(); }
        var diff = e - (drm.v / 2 - 1);
        var strength = diff === 0 ? 1 : diff > 0 ? -1 : 2;
        if (strength !== g.flags.drmStrength || drm.v >= V7_V) setStrength(co, g, score, result, strength);
    }
    function jWeight(co) {
        var s = st(co);
        if (!s.j || s.jSkip) return 0;
        return s.jc === 0 ? 0 : s.jc === 1 ? 0.5 : 1;
    }
    function extra(co, g, result) {
        if (!result || !g || !g.flags || !pirate(co) || typeof result.piracyFactor !== "number") return;
        var w = jWeight(co);
        if (w <= 0) return;
        var add = light(co) ? 0.01 + 0.01 * rnd(co) : 0.03 + 0.02 * rnd(co);
        result.piracyFactor = Math.min(0.98, result.piracyFactor + add * w);
        if (g.flags.acUnlockLeak === undefined && (g.gameSize === "large" || g.gameSize === "aaa") && !g.flags.portOf) {
            g.flags.acUnlockLeak = rnd(co) < ACM.luck.bad(LEAK_CHANCE * w, co);
        }
    }

    // ── Costs (partners.js, port.js, remakes.js) ───────────────────────
    function devFactor(co, p) { return (co && st(co).e && isClosed(p)) ? DEV_CLOSED : 1; }
    function portCostFactor(src, target) {
        var co = GameManager.company, f = 1;
        if (!co) return 1;
        if (st(co).e && target && isOpen(target)) f *= PORT_OPEN_COST;
        if (rebuiltHow(src) === "official") f *= PORT_OFFICIAL_COST;
        return f;
    }
    function portSpeedFactor(src, target) {
        var co = GameManager.company, f = 1;
        if (!co) return 1;
        if (st(co).e && target && isOpen(target)) f *= PORT_OPEN_SPEED;
        if (rebuiltHow(src) === "official") f *= PORT_OFFICIAL_SPEED;
        return f;
    }
    function rebuiltSalesFactor(orig) { return SALES[rebuiltHow(orig)] || 1; }

    // ── V7 ─────────────────────────────────────────────────────────────
    var V7 = {
        id: "DRMV7",
        name: "Copy Protection V{0}".localize().format(7),
        v: V7_V,
        canResearch: function (co) {
            try { return !!(co.flags.pirateMode && st(co).f && !st(co).fSkip && LevelCalculator.getFeatureLevel(co, "DRMV6") > 2); } catch (e) { return false; }
        },
        category: "DRM",
        categoryDisplayName: "DRM".localize(),
        group: "drm",
        showXPGain: true
    };
    (function addV7() {
        if (typeof Research === "undefined" || !Research.DRMItems) return;
        for (var i = 0; i < Research.DRMItems.length; i++) if (Research.DRMItems[i] && Research.DRMItems[i].id === V7.id) return;
        Research.DRMItems.push(V7);
        Research.DRMV7 = V7;
    })();

    // ── A. PC copy protection falls ────────────────────────────────────
    var aEvent = {
        id: ID.a,
        trigger: function (co) { return due(co, "a"); },
        getNotification: function (co) {
            st(co).a = now(co);
            var text = "The copy protection nearly every big PC game relies on has been beaten. A handful of crackers found a way around it this spring, and within weeks there was not a single uncracked release left. Publishers who paid for the protection are asking what they paid for.".localize();
            if (pirate(co)) text += "\n\n" + "From now on, our games on PC count as having outdated copy protection until something stronger appears.".localize();
            return notice("PC Copy Protection Falls".localize(), text, IMG + "unlock_a.png");
        }
    };

    // ── B. Drop the copy protection? ───────────────────────────────────
    var bEvent = {
        id: ID.b,
        trigger: function (co) {
            if (!due(co, "b")) return false;
            if (!pirate(co)) { skip(co, "b"); return false; }
            return true;
        },
        getNotification: function (co) {
            st(co).b = now(co);
            return new Notification({
                sourceId: ID.b,
                header: "Drop the Copy Protection?".localize(),
                text: "Two well-known studios have removed the copy protection from their games, saying it only slowed the games down for the players who paid. Our producer wants to know if we should do the same.\n\nWithout protection, every pirate gets our games for free, but players have been loud about rewarding the studios that trust them.".localize(),
                image: IMG + "unlock_b.png",
                options: ["Drop it from our games".localize(), "Keep it and wait".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, s = st(co);
            if (s.bc !== undefined) return;
            s.bc = decision;
            if (decision !== 0) return;
            s.drop = true;
            var gained = fansBy(co, 0.01);
            push(co, notice("No More Copy Protection".localize(),
                "Our games ship without copy protection from now on. Players have welcomed the news, and every release without it wins us a little goodwill. This lasts until we ship a game with a newer copy protection.\n\n+{0} fans".localize().format(thou(gained)),
                IMG + "unlock_b.png", "GameReports"));
        }
    };

    // ── C. The newspaper ───────────────────────────────────────────────
    var cEvent = {
        id: ID.c,
        trigger: function (co) {
            if (!due(co, "c")) return false;
            var s = st(co);
            s.c = now(co);
            try {
                showSuperEvent({
                    image: IMG + "unlock_c_press.jpg",
                    header: "THE LOCKS ARE OFF",
                    dateline: "OCTOBER 2026",
                    deck: "Consoles are cracked open as AI tools rebuild old games for any machine".localize(),
                    imageCaption: "A hobbyist's desk, where old games become new ports.".localize(),
                    price: "4 DOLLARS",
                    text: "In a few weeks this autumn, the walls around the game consoles came down. A browser exploit opened the PlayStation 5 for anyone on an older firmware, a hole in the Nintendo Switch 2 was found with the help of an AI model, and Microsoft has set up a team to study what the flood of fan ports means for the Xbox.\n\nThe bigger story is what is happening to old games. With AI coding agents, hobbyists turn a console game back into source code and rebuild it as a native PC version in weeks instead of years. One fan port of a Zelda game was playable a week after its project began, and a single developer with a team of AI agents rebuilt a famous shooter in three months.\n\nPublishers are sending takedown notices faster than ever, and the projects keep coming back. Nobody knows yet what a game is worth once anyone can rebuild it for any machine.".localize(),
                    buttonText: "Brace for it.",
                    mood: "negative"
                });
            } catch (e) {}
            var text = "The industry is still taking in what happened this autumn. Fans will start rebuilding older console games for PC, ours included, and we will have to decide how to answer when they do.".localize();
            if (pirate(co)) text += "\n\n" + "Copy protection V6 and older now counts as outdated on every platform until a stronger one appears.".localize();
            push(co, notice("After the Unlock".localize(), text, IMG + "unlock_c.png", "GameReports"));
            return false;
        },
        getNotification: function () { return new Notification({ header: "Unlock", text: ".", buttonText: "OK" }); }
    };

    // ── D. Fans rebuilt our game ───────────────────────────────────────
    var dEvent = {
        id: ID.d,
        trigger: function (co) {
            var s = st(co);
            if (!s.c || s.d || s.dq || (co.currentWeek || 0) < s.c + D_DELAY) return false;
            return !!pickRebuild(co, true);
        },
        getNotification: function (co) {
            var s = st(co), g = pickRebuild(co, true), p = consolePlatform(g);
            s.dq = { gid: g.id, legal: costOf(co, "takedown") };
            return new Notification({
                sourceId: ID.d,
                header: "Fans Rebuilt Our Game".localize(),
                text: (p
                    ? "A group of fans has rebuilt {0} from its {1} version and released it as a native PC game, free for anyone who owns the original. It runs better than anything we ever shipped, and the forums are full of thanks to the modders.\n\nIt will not be the last time. How does our studio answer?".localize()
                    : "A group of fans has rebuilt {0} from its console version and released it as a native PC game, free for anyone who owns the original. It runs better than anything we ever shipped, and the forums are full of thanks to the modders.\n\nIt will not be the last time. How does our studio answer?".localize())
                    .format(g.title, p && p.name),
                image: IMG + "unlock_d.png",
                options: ["Stop it with lawyers ({0} cr.)".localize().format(money(s.dq.legal)), "Let it be".localize(), "Make it official".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, s = st(co), q = s.dq;
            if (!q || s.d) return;
            s.d = now(co);
            s.dq = null;
            s.stance = decision === 0 ? "stop" : decision === 1 ? "let" : "official";
            s.nextRebuild = now(co) + nextRebuildIn(co);
            var g = gameById(co, q.gid), title = g ? g.title : "the game".localize();
            markRebuilt(co, g, s.stance);
            if (decision === 0) {
                co.adjustCash(-q.legal, "Takedown: {0}".localize().format(title));
                var lost = fansBy(co, -0.015);
                partnerPoints({ sony: 4, nintendo: 4 });
                push(co, notice("Rebuild Taken Down".localize(),
                    "Our lawyers have had the rebuild of {0} taken offline. Sony and Nintendo have thanked us for standing with them, but many players are angry, and copies keep turning up. Every new fan rebuild of our games will cost us legal fees too.\n\n-{1} cr., -{2} fans".localize().format(title, money(q.legal), thou(lost)),
                    IMG + "unlock_d.png", "GameReports"));
            } else if (decision === 1) {
                var g1 = fansBy(co, 0.01);
                push(co, notice("We Let It Be".localize(),
                    "We have said nothing, and the rebuild of {0} has spread. Players are grateful, but many now own a free PC version, so ports and remakes of games the fans rebuild will sell 25% less.\n\n+{1} fans".localize().format(title, thou(g1)),
                    IMG + "unlock_d.png", "GameReports"));
            } else {
                var g2 = fansBy(co, 0.02);
                partnerPoints({ microsoft: 4, valve: 2, sony: -4, nintendo: -4 });
                push(co, notice("Rebuild Made Official".localize(),
                    "We have hired the modders behind the rebuild of {0} to finish it with us. Microsoft has welcomed the decision, while Sony and Nintendo are less pleased. Ports of games the fans rebuild now cost us half as much and finish sooner, though they sell 10% less, since players already have a version.\n\n+{1} fans".localize().format(title, thou(g2)),
                    IMG + "unlock_d.png", "GameReports"));
            }
        }
    };

    // ── Later fan rebuilds ─────────────────────────────────────────────
    var rebuildEvent = {
        id: ID.rebuild,
        trigger: function (co) {
            var s = st(co);
            if (!s.d || !s.stance || !s.nextRebuild || (co.currentWeek || 0) < s.nextRebuild) return false;
            var pick = pickRebuild(co, false);
            if (!pick) { s.nextRebuild = now(co) + 12; return false; }
            s.pick = pick.id;
            return true;
        },
        getNotification: function (co) {
            var s = st(co), g = gameById(co, s.pick) || pickRebuild(co, false), text;
            s.nextRebuild = now(co) + nextRebuildIn(co);
            s.pick = null;
            s.rebuilds = (s.rebuilds || 0) + 1;
            markRebuilt(co, g, s.stance);
            if (s.stance === "stop") {
                var legal = costOf(co, "rebuild");
                co.adjustCash(-legal, "Takedown: {0}".localize().format(g.title));
                var lost = fansBy(co, -0.005);
                text = "Fans have rebuilt {0} as a native PC game. As before, our lawyers had it taken down, at a cost.\n\n-{1} cr., -{2} fans".localize().format(g.title, money(legal), thou(lost));
            } else if (s.stance === "let") {
                text = "Fans have rebuilt {0} as a native PC game, and it is spreading freely. Ports and remakes of it will now sell 25% less.".localize().format(g.title);
            } else {
                var gained = fansBy(co, 0.003);
                text = "Fans have rebuilt {0} as a native PC game, and our team has helped them along. A port of it will cost half as much and sell 10% less.\n\n+{1} fans".localize().format(g.title, thou(gained));
            }
            return notice("Another Fan Rebuild".localize(), text, IMG + "unlock_d.png", "GameReports");
        }
    };

    // ── E. The platforms pick sides ────────────────────────────────────
    var eEvent = {
        id: ID.e,
        trigger: function (co) { return due(co, "e"); },
        getNotification: function (co) {
            st(co).e = now(co);
            var text = "The console makers have answered the Unlock in two very different ways. Sony and Nintendo are closing their doors with new firmware, online checks and stricter certification, which makes developing for their platforms 20% more expensive. Microsoft, Valve and Apple are opening theirs, with tools that make it easier to bring games to PC, Xbox, Steam and Mac.\n\nPorts to PC and to Microsoft, Valve and Apple platforms now cost 30% less and finish sooner.".localize();
            if (pirate(co)) text += " " + "Games released only on Sony and Nintendo platforms count as protected again with copy protection V6.".localize();
            return notice("The Platforms Pick Sides".localize(), text, IMG + "unlock_e.png");
        }
    };

    // ── F. Copy Protection V7 ──────────────────────────────────────────
    var fEvent = {
        id: ID.f,
        trigger: function (co) {
            if (!due(co, "f")) return false;
            if (!pirate(co)) { skip(co, "f"); return false; }
            return true;
        },
        getNotification: function (co) {
            st(co).f = now(co);
            return notice("A New Copy Protection".localize(),
                "A security company has released a new generation of copy protection, built for a world where any console can be opened. It is expensive and heavy, but for now nobody has broken it.\n\nCopy Protection V7 can now be researched once Copy Protection V6 has reached level 3. Games with it count as having excellent protection.".localize(),
                IMG + "unlock_f.png");
        }
    };

    // ── G. Our hit, rebuilt ────────────────────────────────────────────
    function hitTarget(co) {
        var log = co.gameLog || [], best = null;
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.flags || g.flags.acRebuilt || g.flags.portOf || g.flags.isExtensionPack || g.flags.mmo) continue;
            if (g.gameSize !== "large" && g.gameSize !== "aaa") continue;
            if (!best || salesOf(g) > salesOf(best)) best = g;
        }
        return best;
    }
    function gTrigger(key) {
        return function (co) {
            if (!due(co, key)) return false;
            var s = st(co);
            if (s.gq) return false;
            if (!hitTarget(co)) { skip(co, key); return false; }
            return true;
        };
    }
    function gNotification(key) {
        return function (co) {
            var s = st(co), g = hitTarget(co);
            s[key] = now(co);
            s.gq = { key: key, gid: g.id, legal: costOf(co, "sue") };
            return new Notification({
                sourceId: ID.g,
                header: "Our Hit, Rebuilt".localize(),
                text: "{0} has been rebuilt from scratch by a team of hobbyists and their AI agents, and the result is spreading across the internet for free. It plays almost exactly like our game, without the price tag.\n\nWe can sue the people behind it, ignore it, or turn it into an official remake with their help.".localize().format(g.title),
                image: IMG + "unlock_g.png",
                options: ["Sue them ({0} cr.)".localize().format(money(s.gq.legal)), "Ignore it".localize(), "Make an official remake".localize()]
            });
        };
    }
    var gEvent1 = { id: ID.g, trigger: gTrigger("g1"), getNotification: gNotification("g1"), complete: gComplete };
    var gEvent2 = { id: ID.g + "-2", trigger: gTrigger("g2"), getNotification: gNotification("g2"), complete: gComplete };
    function gComplete(decision) {
        var co = GameManager.company, s = st(co), q = s.gq;
        if (!q || q.answered) return;
        q.answered = true;
        q.choice = decision;
        s[q.key + "c"] = decision;
        var g = gameById(co, q.gid), title = g ? g.title : "the game".localize();
        if (decision === 0) {
            co.adjustCash(-q.legal, "Lawsuit: {0}".localize().format(title));
            q.ruleAt = now(co) + 8;
            push(co, notice("Lawsuit Filed".localize(),
                "Our lawyers have filed suit against the team behind the rebuild of {0}. A ruling is expected in about two months.\n\n-{1} cr.".localize().format(title, money(q.legal)),
                IMG + "unlock_g.png", "GameReports"));
            return;
        }
        s.gq = null;
        if (decision === 1) {
            markRebuilt(co, g, "let");
            var cut = cutRemaining(g, 0.15);
            push(co, notice("Rebuild Ignored".localize(),
                "We have let the rebuild of {0} be. Many players who would have bought the game are playing the free version instead, and a port or remake of it will sell 25% less.".localize().format(title) + (cut ? "\n\n" + "-15% of the remaining sales".localize() : ""),
                IMG + "unlock_g.png", "GameReports"));
        } else {
            markRebuilt(co, g, "official");
            if (g) g.flags.acRebuilt.half = true;
            var gained = fansBy(co, 0.01);
            push(co, notice("An Official Remake".localize(),
                "We have reached out to the team behind the rebuild of {0}, and they will help us turn it into an official remake. Their work will cover half the cost of our next remake of the game, and players have praised the move.\n\n+{1} fans".localize().format(title, thou(gained)),
                IMG + "unlock_g.png", "GameReports"));
        }
    }
    var gRulingEvent = {
        id: ID.gRuling,
        trigger: function (co) {
            var q = st(co).gq;
            return !!(q && q.ruleAt && !q.ruled && (co.currentWeek || 0) >= q.ruleAt);
        },
        getNotification: function (co) {
            var s = st(co), q = s.gq, g = gameById(co, q.gid), title = g ? g.title : "the game".localize(), text;
            q.ruled = true;
            s.gq = null;
            if (rnd(co) < ACM.luck.win(0.5, co)) {
                s[q.key + "won"] = true;
                text = "The court has sided with us. The rebuild of {0} must be taken down, and the team behind it has agreed to stop. The legal fees were the only cost.".localize().format(title);
            } else {
                s[q.key + "won"] = false;
                markRebuilt(co, g, "let");
                var cut = cutRemaining(g, 0.10);
                var lost = fansBy(co, -0.02);
                text = "The court has ruled that the rebuild of {0} ships none of our files and may stay online, since players need their own copy of the game to run it. The case made headlines, mostly unflattering ones, and a port or remake of the game will now sell 25% less.".localize().format(title) + "\n\n" +
                    (cut ? "-10% of the remaining sales, -{0} fans".localize() : "-{0} fans".localize()).format(thou(lost));
            }
            return notice("Court Ruling".localize(), text, IMG + "unlock_g.png", "CompanyMilestones");
        }
    };

    // ── J. The pirates catch up ────────────────────────────────────────
    var J_TEXT = "The new copy protection has fallen too. Cracked versions of big PC games now appear on launch day, fans rebuild console games for other machines within months, and early builds leak from testers, partners and studios alike. No copy protection lasts anymore.";
    var jEvent = {
        id: ID.j,
        trigger: function (co) { return due(co, "j"); },
        getNotification: function (co) {
            var s = st(co);
            s.j = now(co);
            if (!pirate(co)) {
                s.jNews = true;
                return notice("The Pirates Catch Up".localize(), J_TEXT.localize() + "\n\n" + "Fan rebuilds of older games will come twice as often from now on.".localize(), IMG + "unlock_j.png");
            }
            s.jq = { lock: costOf(co, "lock"), meet: costOf(co, "meet") };
            return new Notification({
                sourceId: ID.j,
                header: "The Pirates Catch Up".localize(),
                text: J_TEXT.localize() + " " + "From now on, even Copy Protection V7 is acceptable at best.".localize() + "\n\n" + "How do we protect our games from here?".localize(),
                image: IMG + "unlock_j.png",
                options: ["Lock everything down ({0} cr.)".localize().format(money(s.jq.lock)), "Make buying easier ({0} cr.)".localize().format(money(s.jq.meet)), "Let it be".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, s = st(co), q = s.jq;
            if (!q || s.jc !== undefined) return;
            s.jc = decision;
            s.jq = null;
            if (decision === 0) {
                co.adjustCash(-q.lock, "Online checks".localize());
                var lost = fansBy(co, -0.01);
                push(co, notice("Locked Down".localize(),
                    "Every game we release now checks in with our servers, and builds never leave the office. It cost us, and some players dislike the online checks, but our new games are as safe as any.\n\n-{0} cr., -{1} fans".localize().format(money(q.lock), thou(lost)),
                    IMG + "unlock_j.png", "GameReports"));
            } else if (decision === 1) {
                co.adjustCash(-q.meet, "Storefront deals".localize());
                var gained = fansBy(co, 0.01);
                push(co, notice("Easier to Buy".localize(),
                    "We now release our games everywhere at once, at lower prices and with regular sales. Piracy and leaks are still a problem, but less of one, and players have noticed.\n\n-{0} cr., +{1} fans".localize().format(money(q.meet), thou(gained)),
                    IMG + "unlock_j.png", "GameReports"));
            } else {
                push(co, notice("Piracy Accepted".localize(),
                    "We have decided not to fight a battle nobody can win. Our games will be pirated more than ever, and big releases may leak before launch, but the money stays in the studio.".localize(),
                    IMG + "unlock_j.png", "GameReports"));
            }
        }
    };

    // ── I. The new normal ──────────────────────────────────────────────
    var STANCE_LABEL = { stop: "Fight rebuilds with lawyers", let: "Let rebuilds be", official: "Make rebuilds official" };
    var STANCE_ASK = {
        stop: "When fans rebuild our games, we fight them with lawyers. Do we keep it that way?",
        let: "When fans rebuild our games, we let them be. Do we keep it that way?",
        official: "When fans rebuild our games, we make them official. Do we keep it that way?"
    };
    var STANCES = ["stop", "let", "official"];
    function tally(co) {
        var s = st(co), open = 0, stop = 0;
        if (s.bc === 0) open++;
        if (s.stance === "let" || s.stance === "official") open++;
        if (s.stance === "stop") stop++;
        ["g1c", "g2c"].forEach(function (k) { if (s[k] === 0) stop++; else if (s[k] === 1 || s[k] === 2) open++; });
        if (s.jc === 0) stop++; else if (s.jc === 1 || s.jc === 2) open++;
        return { open: open, stop: stop };
    }
    function shippedV7(co) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) { var d = drmOf(log[i]); if (d && d.v >= V7_V) return true; }
        return false;
    }
    var iEvent = {
        id: ID.i,
        trigger: function (co) { return due(co, "i"); },
        getNotification: function (co) {
            var s = st(co), t = tally(co), text;
            s.i = now(co);
            text = "A few years after the Unlock, the industry has settled into a new shape. Consoles still sell, but every big game is cracked within weeks, old games live on in fan rebuilds on every machine, and players expect to find them there.".localize() + "\n\n";
            if (pirate(co) && shippedV7(co)) text += "Our copy protection held as long as any could.".localize() + " ";
            if (t.open >= 3 && t.open > t.stop) {
                s.iFans = fansBy(co, 0.02);
                text += "Players see our studio as one that stood on their side, and they have not forgotten it.\n\n+{0} fans".localize().format(thou(s.iFans));
            } else if (t.stop >= 2 && t.stop > t.open) {
                s.iFans = -fansBy(co, -0.01);
                text += "Players remember our lawsuits, and some still bring them up whenever we announce a game.\n\n{0} fans".localize().format(thou(s.iFans));
            } else {
                text += "We came through it without making many friends or enemies.".localize();
            }
            if (!s.stance) return notice("The New Normal".localize(), text, IMG + "unlock_i.png");
            var others = STANCES.filter(function (k) { return k !== s.stance; });
            s.iq = { others: others };
            return new Notification({
                sourceId: ID.i,
                header: "The New Normal".localize(),
                text: text + "\n\n" + STANCE_ASK[s.stance].localize(),
                image: IMG + "unlock_i.png",
                options: ["Keep our stance".localize(), STANCE_LABEL[others[0]].localize(), STANCE_LABEL[others[1]].localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, s = st(co), q = s.iq;
            if (!q || s.ic !== undefined) return;
            s.ic = decision;
            s.iq = null;
            if (decision === 1 || decision === 2) {
                s.stanceWas = s.stance;
                s.stance = q.others[decision - 1];
            }
        }
    };

    // ── Releases ───────────────────────────────────────────────────────
    function onRelease(co, g) {
        if (!co || !g || !g.flags) return;
        var s = st(co);
        // The dropped copy protection: goodwill per release, until a game
        // ships with V7.
        if (s.drop && pirate(co) && !g.flags.isExtensionPack) {
            var d = drmOf(g);
            if (d && d.v >= V7_V) {
                s.drop = false;
                push(co, notice("Copy Protection Is Back".localize(),
                    "{0} ships with Copy Protection V7, so our games are no longer free of copy protection.".localize().format(g.title), IMG + "unlock_f.png", "GameReports"));
            } else if (!g.flags.acDropFans) {
                g.flags.acDropFans = fansBy(co, 0.005) || 1;
            }
        }
        if (g.flags.acUnlockLeak && !g.flags.acUnlockLeakTold) {
            g.flags.acUnlockLeakTold = true;
            push(co, notice("An Early Build Leaked".localize(),
                "Weeks before {0} came out, an early build leaked and spread across the piracy sites. It will be pirated twice as much as usual.".localize().format(g.title),
                IMG + "unlock_j.png", "GameReports"));
        }
        // An official remake: the rebuild team did half the work.
        if (g.flags.isRemake && g.sequelTo != null && !g.flags.acRebuildRefund) {
            var orig = gameById(co, g.sequelTo);
            if (orig && orig.flags && orig.flags.acRebuilt && orig.flags.acRebuilt.half) {
                orig.flags.acRebuilt.half = false;
                var back = Math.round(Math.max(0, g.costs || 0) * 0.5);
                g.flags.acRebuildRefund = back || 1;
                if (back > 0) {
                    co.adjustCash(back, "Remake: {0}".localize().format(orig.title));
                    push(co, notice("The Rebuild Pays Off".localize(),
                        "The fan team behind the rebuild of {0} did half of the work on our remake, and half of its cost has come back to us.\n\n+{1} cr.".localize().format(orig.title, money(back)),
                        IMG + "unlock_g.png", "GameReports"));
                }
            }
        }
    }

    [aEvent, bEvent, cEvent, dEvent, rebuildEvent, eEvent, fEvent, gEvent1, gEvent2, gRulingEvent, jEvent, iEvent].forEach(function (e) { GDT.addEvent(e); });

    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try { onRelease(e && e.company, e && e.game); } catch (err) {}
    });

    window.ACM = window.ACM || {};
    ACM.greatUnlock = {
        ID: ID, DATE: DATE, ORDER: ORDER, GAP: GAP, V7: V7, SALES: SALES, COST: COST, costOf: costOf,
        state: function (co) { co = co || GameManager.company; return co ? st(co) : null; },
        due: due, retier: retier, extra: extra, expectedTier: expectedTier,
        devFactor: devFactor, portCostFactor: portCostFactor, portSpeedFactor: portSpeedFactor, rebuiltSalesFactor: rebuiltSalesFactor,
        rebuildCandidates: rebuildCandidates, pickRebuild: pickRebuild, markRebuilt: markRebuilt, hitTarget: hitTarget,
        onRelease: onRelease, tally: tally,
        events: { a: aEvent, b: bEvent, c: cEvent, d: dEvent, rebuild: rebuildEvent, e: eEvent, f: fEvent, g1: gEvent1, g2: gEvent2, gRuling: gRulingEvent, j: jEvent, i: iEvent }
    };
})();
