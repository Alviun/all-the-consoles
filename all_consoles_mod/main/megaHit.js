// ******************************************************************************************
// FILE: megaHit.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
//
// The mega-hit: late in the game another studio releases the next part of
// one of the best-selling series ever made, and for ten weeks players have
// little time for anything else. Four invented games (HITS), one per save.
//
// Dates. The release week F is drawn once per save from one of two windows
// on the scaled calendar (WINDOWS: 25/1/1-29/12/4 with 70 %, 35/1/1-39/12/4
// with 30 %), so in every game length it falls in the last sixth of the
// scored game or after it, and the years 30-34 with the RAM crisis and the
// Great Unlock stay free. 55 % of the hits are delayed at least once and
// 25 % twice, 16-28 weeks each; F is the final date, so the delays never
// move the release out of its window. The announcement comes 48 weeks before
// the first promised date and each delay 14-20 weeks before the date it
// replaces, so every delay is known before the decision below can come.
//
// The draw comes from a seed: the room code in a multiplayer room, so every
// studio in the room (same game length) gets the hit on the same week and
// shared AI studios stay identical, otherwise a random string kept in the
// save. The plan is made at displayed year PLAN_YEAR, before any window; a
// save that reaches that point after F never gets the hit.
//
// Effect. Overlap with the hit = OVERLAP_FLOOR + (1 - OVERLAP_FLOOR) x genre
// x audience (GENRE_W, the better of the two genres; AUD_W). The floor means
// every game loses something, since everyone plays the hit.
//  - A game released 0-3 weeks after F sells CUT.release x overlap less,
//    falling linearly to nothing at week 10; it wins CUT.fans of that share
//    fewer fans.
//  - A game already on sale at F loses CUT.onSale x overlap of its remaining
//    sales, and half that share of its remaining fans.
//  - Expansion packs and MMOs are left out; ports and remakes count.
// The two largest platforms (not PC) the hit comes out on get a platform
// seller entry of +3 % market, ramped in over 10 weeks and kept like every
// entry in that list, inside the 5 % cap that AI and multiplayer studios
// share.
//
// Decision. Once per game, for a medium or bigger game whose overlap is at
// least CLASH.minOverlap, in its last development stage between CLASH.before
// weeks before F and CLASH.after weeks after it:
//  0 Hold our launch: hype by size at once (HOLD_HYPE) and a promise to
//    release at F + 10 or later. Vanilla's bug fixing lasts until the player
//    presses Finish, so the team keeps fixing bugs meanwhile. Releasing
//    earlier breaks the promise: the hype is taken back before the sales are
//    counted, fans drop BROKEN_FANS, and the cut applies.
//  1 Launch on schedule: nothing changes.
//  2 Counter-campaign: CLASH.campaignShare of the average revenue of the
//    studio's last three games of the same size (at least CLASH.campaignMin);
//    halves the cut for that game.
//
// AI studios: their Action and Adventure games released in the ten weeks
// after F earn less by the same rule (rivals.js asks rivalCut), with the
// audience counted as full. With shared studios the plan comes from the
// room's own seed, never from the save's state, so every studio in the
// room cuts the same releases.

(function () {
    "use strict";

    var ID = { clash: "allconsoles2026-megahit-clash" };
    var IMG = allconsoles2026_modPath + "/images/notifications/", CLASH_IMG = "megahit_clash.png";
    var HITS = [
        { studio: "Ironsail Studios", title: "Harbor Kings VI", prev: "Harbor Kings V", img: "megahit_harbor.png" },
        { studio: "Northgate Interactive", title: "Velvet City VI", prev: "Velvet City V", img: "megahit_velvet.png" },
        { studio: "Blackmoor Games", title: "Crown Street VI", prev: "Crown Street V", img: "megahit_crown.png" },
        { studio: "Duskfell Studios", title: "Foggy Hearth 3", prev: "Foggy Hearth 2", img: "megahit_foggy.png" }
    ];
    var WINDOWS = [{ from: "25/1/1", to: "29/12/4", p: 0.7 }, { from: "35/1/1", to: "39/12/4", p: 0.3 }];
    var PLAN_YEAR = 15;
    var DELAY = { one: 0.55, two: 0.25, min: 16, max: 28, newsMin: 14, newsMax: 20 };
    var ANNOUNCE_WEEKS = 48, SHADOW_WEEKS = 10, FULL_WEEKS = 4;
    var CUT = { release: 0.35, onSale: 0.25, fans: 0.5 };
    var GENRE_W = { Action: 1, Adventure: 0.5, RPG: 0.5, Simulation: 0.25, Strategy: 0.25, Casual: 0 };
    var GENRE_OTHER = 0.5;
    var AUD_W = { mature: 1, everyone: 0.6, young: 0.2 };
    var OVERLAP_FLOOR = 0.15;
    var CLASH = { before: 12, after: 6, minOverlap: 0.3, stage3Log: 7, campaignShare: 0.08, campaignMin: 250000 };
    var CAMPAIGN_FALLBACK = { medium: 15e6, large: 58e6, aaa: 179e6 };
    var HOLD_HYPE = { small: 15, medium: 25, large: 40, aaa: 60 };
    var BROKEN_FANS = 0.02;
    var SELLER = { target: 0.03, cap: 0.05, weeks: 10, count: 2 };

    function flags(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function state(co) { return co && co.flags ? co.flags.acMegaHit || null : null; }
    function yearOf(co) { try { return co.getCurrentDate().year; } catch (e) { return 0; } }
    function weekOf(s) { return General.getWeekFromDateString(s); }
    function nowWeek(co) { return Math.floor((co && co.currentWeek) || 0); }
    function money(v) { return UI.getShortNumberString(v); }
    function round50k(v) { return Math.round(v / 5E4) * 5E4; }
    function thou(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    function dateLabel(co, wk) {
        try { var d = co.getDate(wk); return "Y{0} M{1} W{2}".localize("date display").format(d.year, d.month, d.week); } catch (e) { return ""; }
    }
    // img: the picture's file name, a hit's own or CLASH_IMG.
    function notice(header, text, img, type) {
        var n = new Notification({ header: header, text: text, image: IMG + img, type: type || "Default" });
        n._acDescApplied = true;
        return n;
    }

    // ── Seed and plan ───────────────────────────────────────────────────
    var imul = Math.imul || function (a, b) {
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    };
    function hashStr(s) {
        var h = 2166136261;
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = imul(h, 16777619); }
        h ^= h >>> 16; h = imul(h, 2246822507); h ^= h >>> 13; h = imul(h, 3266489909); h ^= h >>> 16;
        return h >>> 0;
    }
    function rngFrom(seed) {
        var a = hashStr(String(seed));
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            var t = imul(a ^ (a >>> 15), 1 | a);
            t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function newSeed(co) {
        var room = co && co.flags && co.flags.acMp && co.flags.acMp.room;
        if (room) return "room:" + String(room).toUpperCase();
        return "save:" + Math.floor(Math.random() * 2147483647).toString(36) + Math.floor(Math.random() * 2147483647).toString(36);
    }

    // The plan follows from the seed and the save's calendar alone, so it is
    // never stored: an older version, another game length or a reload all
    // read the same plan for the same seed.
    var _planKey = null, _plan = null;
    function planFor(seed) {
        var key = seed + "|" + weekOf(WINDOWS[0].from) + "|" + weekOf(WINDOWS[1].from);
        if (key === _planKey && _plan) return _plan;
        var r = rngFrom(seed);
        var hit = HITS[Math.floor(r() * HITS.length)];
        var win = r() < WINDOWS[0].p ? 0 : 1;
        var w0 = weekOf(WINDOWS[win].from), w1 = weekOf(WINDOWS[win].to);
        var F = w0 + Math.floor(r() * (w1 - w0 + 1));
        var x = r(), n = x < DELAY.two ? 2 : x < DELAY.one ? 1 : 0;
        // Both delays are drawn every time, so the stream is the same however many are used.
        var len = [], lead = [];
        for (var i = 0; i < 2; i++) {
            len.push(DELAY.min + Math.floor(r() * (DELAY.max - DELAY.min + 1)));
            lead.push(DELAY.newsMin + Math.floor(r() * (DELAY.newsMax - DELAY.newsMin + 1)));
        }
        var O = F;
        for (var j = 0; j < n; j++) O -= len[j];
        var dates = [O], delays = [];
        for (var k = 0; k < n; k++) {
            dates.push(dates[k] + len[k]);
            delays.push({ at: dates[k] - lead[k], to: dates[k + 1] });
        }
        _planKey = key;
        _plan = { hit: hit, window: win, F: F, first: O, announceAt: O - ANNOUNCE_WEEKS, delays: delays, end: F + SHADOW_WEEKS };
        return _plan;
    }
    // A probe can set a plan for the session; it is never saved.
    var _testPlan = null;
    function planOf(co) {
        if (_testPlan) return _testPlan;
        var st = state(co);
        if (!st || !st.seed || st.skip) return null;
        try { return planFor(st.seed); } catch (e) { return null; }
    }

    // ── Overlap and cuts ────────────────────────────────────────────────
    function genreKey(gr) {
        try { if (window.ACM && ACM.genreKey) return ACM.genreKey(gr); } catch (e) {}
        return gr ? (gr.id || gr.name || "") : "";
    }
    function genreWeight(key) {
        if (!key) return -1;
        return GENRE_W.hasOwnProperty(key) ? GENRE_W[key] : GENRE_OTHER;
    }
    function overlap(g) {
        if (!g) return OVERLAP_FLOOR;
        var gw = Math.max(genreWeight(genreKey(g.genre)), genreWeight(genreKey(g.secondGenre)));
        if (gw < 0) gw = GENRE_OTHER;
        var aw = AUD_W.hasOwnProperty(g.targetAudience) ? AUD_W[g.targetAudience] : AUD_W.everyone;
        return OVERLAP_FLOOR + (1 - OVERLAP_FLOOR) * gw * aw;
    }
    // Share of the full shadow left d weeks after the hit's release: full
    // for weeks 0 to FULL_WEEKS - 1, then falling linearly to 0 at week
    // SHADOW_WEEKS.
    function shadowAt(d) {
        if (d < 0 || d >= SHADOW_WEEKS) return 0;
        if (d < FULL_WEEKS) return 1;
        return (SHADOW_WEEKS - d) / (SHADOW_WEEKS - FULL_WEEKS + 1);
    }
    function counts(g) {
        return !!(g && g.flags && !g.flags.isExtensionPack && !g.flags.mmo);
    }
    function releaseCutFor(g, releaseWeek, F) {
        var c = CUT.release * overlap(g) * shadowAt(releaseWeek - F);
        if (g.flags && g.flags.acMegaCampaign) c *= 0.5;
        return c;
    }
    function pct(c) { return Math.max(1, Math.round(c * 100)); }

    // ── News ────────────────────────────────────────────────────────────
    function announce(co, p, st) {
        var wk = nowWeek(co), done = 0;
        // A save that gets the news late announces the date that holds now.
        while (done < p.delays.length && p.delays[done].at <= wk) done++;
        st.dn = done;
        var date = done ? p.delays[done - 1].to : p.first;
        var h = p.hit;
        co.notifications.push(notice("{0} Announced".format(h.title),
            "{0} has announced {1}, the next part of one of the best-selling series ever made. {2} came out about ten years ago and has sold more than 150 million copies.\n\n{1} is set to come out in {3}. Analysts expect players to have little time for anything else in the weeks after launch, and several publishers are already looking at their own release dates.".localize().format(h.studio, h.title, h.prev, dateLabel(co, date)),
            h.img, "IndustryNews"));
    }
    function delayNews(co, p, st, i) {
        var h = p.hit, d = p.delays[i];
        co.notifications.push(notice("{0} Delayed".format(h.title),
            (i === 0
                ? "{0} has delayed {1}. The new release date is {2}. The studio says the extra time will go into polish, and publishers who moved their own games out of the way are looking at the calendar again."
                : "{0} has delayed {1} once more. The new release date is {2}. The studio says the extra time will go into polish, and publishers who moved their own games out of the way are looking at the calendar again.").localize().format(h.studio, h.title, dateLabel(co, d.to)),
            h.img, "IndustryNews"));
    }
    function launchPlatforms(co, wk) {
        var list = [];
        try { list = Platforms.getPlatformsOnMarket(co) || []; } catch (e) { list = []; }
        var size = function (p) {
            try { return (ACM.getVanillaMarketSize || Platforms.getMarketSizeForWeek).call(Platforms, p, wk, co) || 0; } catch (e) { return 0; }
        };
        return list.filter(function (p) { return p && p.id !== "PC" && !p.isCustom && !p.acPeerOwner; })
            .map(function (p) { return { p: p, s: size(p) }; })
            .sort(function (a, b) { return b.s - a.s; })
            .slice(0, SELLER.count)
            .map(function (x) { return x.p; });
    }
    function registerSeller(co, plats, hit) {
        var f = flags(co);
        if (!f.platformSellerContributors) f.platformSellerContributors = {};
        if (!f.platformSellerBoosts) f.platformSellerBoosts = {};
        var added = false;
        for (var k = 0; k < plats.length; k++) {
            var p = plats[k];
            var list = f.platformSellerContributors[p.id] || (f.platformSellerContributors[p.id] = []);
            var gid = "acmegahit:" + p.id, sum = 0, dup = false;
            for (var i = 0; i < list.length; i++) {
                if (!list[i]) continue;
                if (list[i].gameId === gid) dup = true;
                if (list[i].rival) sum += list[i].target || 0;
            }
            var target = Math.min(SELLER.target, SELLER.cap - sum);
            if (dup || target < 0.001) continue;
            list.push({ gameId: gid, gameTitle: hit.title + " (" + hit.studio + ")", score: 10,
                        target: target, delivered: 0, rival: "megahit", weeks: SELLER.weeks });
            added = true;
        }
        if (added && window.ACM && ACM.armPlatformSellerRamp) ACM.armPlatformSellerRamp();
    }
    // Remaining sales and fans of a game on sale when the hit comes out.
    function cutOnSale(co, p) {
        var lines = [], log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!counts(g) || g.soldOut || g.flags.acMegaCut) continue;
            if (typeof g.releaseWeek === "number" && g.releaseWeek >= p.F) continue;
            var c = CUT.onSale * overlap(g) * (g.flags.acMegaCampaign ? 0.5 : 1);
            var cur = g.currentSalesCash || 0, total = g.totalSalesCash;
            if (typeof total !== "number" || !(total > cur)) continue;
            // A killer app (killerApps.js) pays a pending part P outside
            // vanilla's payout; it shrinks by the same share, so the cut
            // falls evenly on both parts of the remaining sales.
            var k = g.flags.acKillerApp;
            if (k && k.s && k.P > k.rel) k.P = k.rel + Math.floor((k.P - k.rel) * (1 - c));
            var newTotal = Math.floor(cur + (total - cur) * (1 - c));
            // Vanilla pays fans each week as income / totalSalesCash x
            // fansChangeTarget, so the fans still to come are target x
            // (total - cur) / total. The target is set so that, with the
            // lower total, they come to (1 - c x CUT.fans) of that.
            var fansWas = g.fansChangeTarget, fansNew = fansWas;
            if (typeof fansWas === "number" && isFinite(fansWas) && fansWas > 0 && newTotal > cur) {
                var still = fansWas * (total - cur) / total * (1 - c * CUT.fans);
                fansNew = Math.floor(still * newTotal / (newTotal - cur));
                g.fansChangeTarget = fansNew;
            }
            g.totalSalesCash = newTotal;
            // A multiplayer head-to-head loss counts later losses from its
            // numbers before the first one (multiplayer.js); they shrink by
            // the same share, so a bigger loss later does not undo this cut.
            var hh = g.flags.acPeerH2H;
            if (hh && hh.base) {
                if (typeof hh.base.cash === "number") hh.base.cash = Math.round(hh.base.cash * newTotal / total);
                if (typeof hh.base.fans === "number" && fansWas > 0) hh.base.fans = Math.round(hh.base.fans * fansNew / fansWas);
            }
            g.flags.acMegaCut = { t: p.hit.title, p: pct(c), s: 1 };
            lines.push("{0}: -{1}% of the remaining sales".localize().format(g.title, pct(c)));
        }
        return lines;
    }
    function launch(co, p) {
        var h = p.hit, wk = nowWeek(co), plats = launchPlatforms(co, wk);
        try { registerSeller(co, plats, h); } catch (e) {}
        var names = plats.map(function (x) { return x.name; });
        var where = names.length === 2 ? "{0} and {1}".localize().format(names[0], names[1]) : names[0] || "";
        var text = (where
            ? "{0} is out, and the world has stopped. {1} sold more copies of it on the first day than of any game before, on {2}. Players are taking time off work to play it, and for the next ten weeks every other game will fight for what attention is left, above all action games for adults.".localize().format(h.title, h.studio, where)
            : "{0} is out, and the world has stopped. {1} sold more copies of it on the first day than of any game before. Players are taking time off work to play it, and for the next ten weeks every other game will fight for what attention is left, above all action games for adults.".localize().format(h.title, h.studio));
        var lines = cutOnSale(co, p);
        if (lines.length) text += "\n\n" + "Our games on sale will sell less until the rush is over:".localize() + "\n" + lines.join("\n");
        co.notifications.push(notice("{0} Is Out".format(h.title), text, h.img, "IndustryNews"));
    }

    function tick(co) {
        if (!co || !co.flags) return;
        var st = state(co), wk = nowWeek(co);
        if (!st) {
            if (yearOf(co) < PLAN_YEAR) return;
            st = co.flags.acMegaHit = { seed: newSeed(co), v: 1 };
            var p0 = planOf(co);
            if (!p0 || wk >= p0.F) { st.skip = true; return; }
        }
        var p = planOf(co);
        if (!p) return;
        if (!st.a) {
            if (wk < p.announceAt) return;
            st.a = true;
            announce(co, p, st);
            return;
        }
        var dn = st.dn || 0;
        if (dn < p.delays.length && wk >= p.delays[dn].at) {
            st.dn = dn + 1;
            delayNews(co, p, st, dn);
            return;
        }
        if (!st.l && wk >= p.F) {
            st.l = true;
            launch(co, p);
            return;
        }
        if (st.l && !st.r && wk >= p.end) {
            st.r = true;
            co.notifications.push(notice("{0}: the rush is over".format(p.hit.title),
                "Ten weeks after {0}, players are coming back to other games, and sales across the market are back to normal.".localize().format(p.hit.title), p.hit.img));
        }
    }

    // ── Releases ────────────────────────────────────────────────────────
    // Before the sales are counted: a game released too early breaks the
    // promise to hold, so the hype for waiting is taken back first.
    function beforeRelease(co, g) {
        var p = planOf(co), h = g && g.flags && g.flags.acMegaHold;
        if (!p || !h || h.done) return;
        h.done = true;
        var rw = nowWeek(co) + 1;
        if (rw >= p.end) { h.kept = true; return; }
        h.broken = true;
        if (typeof g.hypePoints === "number") g.hypePoints = Math.max(0, g.hypePoints - (h.hype || 0));
        var n = Math.floor((co.fans || 0) * BROKEN_FANS);
        if (n > 0) co.adjustFans(-n);
        co.notifications.push(notice("Release Date Clash".localize(),
            "We released {0} before {1}'s rush had passed, after promising to wait. The press noticed: the hype we won by waiting is gone, and some fans feel misled.\n\n-{2} fans".localize().format(g.title, p.hit.title, thou(n)),
            CLASH_IMG, "CompanyMilestones"));
    }
    function afterRelease(co, g) {
        var p = planOf(co);
        if (!p || !counts(g) || g.flags.acMegaCut) return null;
        var rw = typeof g.releaseWeek === "number" ? g.releaseWeek : nowWeek(co) + 1;
        var h = g.flags.acMegaHold;
        if (h && h.kept && !h.told) {
            h.told = true;
            co.notifications.push(notice("Release Date Clash".localize(),
                "{0} waited until {1}'s rush had passed, as we promised, and comes out to players who have time for it again.".localize().format(g.title, p.hit.title), CLASH_IMG));
        }
        var d = rw - p.F;
        if (d < 0 || d >= SHADOW_WEEKS) return null;
        var c = releaseCutFor(g, rw, p.F);
        if (!(c > 0)) return null;
        if (typeof g.totalSalesCash === "number" && isFinite(g.totalSalesCash)) g.totalSalesCash = Math.floor(g.totalSalesCash * (1 - c));
        if (typeof g.fansChangeTarget === "number" && isFinite(g.fansChangeTarget) && g.fansChangeTarget > 0) g.fansChangeTarget = Math.floor(g.fansChangeTarget * (1 - c * CUT.fans));
        g.flags.acMegaCut = { t: p.hit.title, p: pct(c), w: d };
        var first = d === 0
            ? "{0} came out the same week as {1}. With players busy with it, {0} will sell about {2}% less and win fewer new fans."
            : d === 1
                ? "{0} came out a week after {1}. With players busy with it, {0} will sell about {2}% less and win fewer new fans."
                : "{0} came out {3} weeks after {1}. With players busy with it, {0} will sell about {2}% less and win fewer new fans.";
        var text = first.localize().format(g.title, p.hit.title, pct(c), d);
        if (g.flags.acMegaCampaign) text += " " + "Our campaign kept it in the public eye and halved the loss.".localize();
        var n = notice("In the shadow of {0}".format(p.hit.title), text, p.hit.img, "SalesReports");
        co.notifications.push(n);
        return n;
    }

    // ── The decision ────────────────────────────────────────────────────
    function campaignCost(co, g) {
        var log = co.gameLog || [], vals = [];
        for (var i = log.length - 1; i >= 0 && vals.length < 3; i--) {
            var x = log[i];
            if (!x || x.gameSize !== g.gameSize || (x.flags && (x.flags.portOf || x.flags.isExtensionPack))) continue;
            var v = (typeof x.totalSalesCash === "number" && isFinite(x.totalSalesCash)) ? x.totalSalesCash : (x.revenue || 0);
            if (v > 0) vals.push(v);
        }
        var base = CAMPAIGN_FALLBACK[g.gameSize] || CAMPAIGN_FALLBACK.medium;
        if (vals.length) { base = 0; for (var j = 0; j < vals.length; j++) base += vals[j]; base /= vals.length; }
        return Math.max(CLASH.campaignMin, round50k(CLASH.campaignShare * base));
    }
    function lastStage(g) {
        if (g.flags && (g.flags.releaseReady || g.flags.devCompleted)) return !g.flags.devCompleted;
        try { return GameManager.getDevFeatureLogCount() >= CLASH.stage3Log; } catch (e) { return false; }
    }
    function clashGame(co) {
        var p = planOf(co), g = co && co.currentGame;
        if (!p || !g || !g.flags || g.flags.acMegaAsked || !counts(g)) return null;
        if (g.gameSize !== "medium" && g.gameSize !== "large" && g.gameSize !== "aaa") return null;
        var wk = nowWeek(co);
        if (wk < p.F - CLASH.before || wk > p.F + CLASH.after) return null;
        if (overlap(g) < CLASH.minOverlap || !lastStage(g)) return null;
        return g;
    }
    var clashEvent = {
        id: ID.clash,
        isRandom: true,
        trigger: function (co) { return !!clashGame(co); },
        getNotification: function (co) {
            var p = planOf(co), g = co.currentGame, wk = nowWeek(co), h = p.hit, d = p.F - wk;
            var cost = campaignCost(co, g), hype = HOLD_HYPE[g.gameSize] || HOLD_HYPE.medium;
            g.flags.acMegaAsked = true;
            flags(co).acMegaOffer = { gid: g.id, cost: cost, hype: hype };
            var when = d > 1
                ? "{0} from {1} comes out in {2} weeks, around the time {3} is due.".localize().format(h.title, h.studio, d, g.title)
                : d === 1
                    ? "{0} from {1} comes out next week, around the time {2} is due.".localize().format(h.title, h.studio, g.title)
                    : d === 0
                        ? "{0} from {1} comes out this week, around the time {2} is due.".localize().format(h.title, h.studio, g.title)
                        : d === -1
                            ? "{0} from {1} came out a week ago, and {2} is nearly done.".localize().format(h.title, h.studio, g.title)
                            : "{0} from {1} came out {2} weeks ago, and {3} is nearly done.".localize().format(h.title, h.studio, -d, g.title);
            var text = when + " " + "Games that come out in the ten weeks after it will sell less, the more so the more they look like it: an action game for adults loses the most. If {0} came out in the first four weeks, it would sell about {1}% less.".localize().format(g.title, pct(CUT.release * overlap(g))) +
                "\n\n" + "We can hold {0} until the rush has passed ({1} or later), launch on schedule, or pay for a campaign that keeps us in the public eye and halves the loss.".localize().format(g.title, dateLabel(co, p.end));
            return new Notification({
                sourceId: "allconsoles2026-megahit-clash",
                header: "Release Date Clash".localize(),
                text: text,
                image: IMG + CLASH_IMG,
                options: ["Hold our launch".localize(), "Launch on schedule".localize(), "Counter-campaign ({0} cr.)".localize().format(money(cost))]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, f = flags(co), o = f.acMegaOffer, p = planOf(co);
            f.acMegaOffer = null;
            if (!o || !p) return;
            var g = co.currentGame;
            // A sidebar decision can be answered after the game shipped.
            if (!g || g.id !== o.gid || !g.flags) return;
            g.flags.acMegaChoice = decision;
            if (decision === 0) {
                if (typeof g.hypePoints === "number") g.hypePoints += o.hype;
                g.flags.acMegaHold = { until: p.end, hype: o.hype };
                co.notifications.push(notice("Release Date Clash".localize(),
                    "We have told the press that {0} will not come out before {1}. The team will keep fixing bugs until then. Releasing it earlier breaks the promise.".localize().format(g.title, dateLabel(co, p.end)), CLASH_IMG));
            } else if (decision === 2) {
                co.adjustCash(-o.cost, "Counter-campaign: {0}".localize().format(g.title));
                g.flags.acMegaCampaign = o.cost;
            }
        }
    };
    GDT.addEvent(clashEvent);

    // ── AI studios ──────────────────────────────────────────────────────
    // Share of an AI studio's release lost to the hit; fans lose half.
    function rivalPlan(co) {
        if (_testPlan) return _testPlan;
        try {
            var sh = co && co.flags && co.flags.acRvShare;
            if (sh && sh.seed && !sh.off && window.ACM && ACM.rivalShare && ACM.rivalShare.on()) return planFor("room:" + String(sh.seed).toUpperCase());
        } catch (e) {}
        return planOf(co);
    }
    function rivalCut(co, genre, wk) {
        if (genre !== "Action" && genre !== "Adventure") return 0;
        var p = rivalPlan(co || (typeof GameManager !== "undefined" ? GameManager.company : null));
        if (!p) return 0;
        return CUT.release * (OVERLAP_FLOOR + (1 - OVERLAP_FLOOR) * GENRE_W[genre]) * shadowAt(Math.floor(wk || 0) - p.F);
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function (e) {
        try { tick(e && e.company ? e.company : (typeof GameManager !== "undefined" ? GameManager.company : null)); } catch (err) {}
    });
    GDT.on(GDT.eventKeys.gameplay.beforeReleaseGame, function (e) {
        try { if (e && e.company && e.game) beforeRelease(e.company, e.game); } catch (err) {}
    });
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try { if (e && e.company && e.game) afterRelease(e.company, e.game); } catch (err) {}
    });

    window.ACM = window.ACM || {};
    ACM.megaHit = {
        ID: ID, HITS: HITS, WINDOWS: WINDOWS, CUT: CUT, CLASH: CLASH, HOLD_HYPE: HOLD_HYPE, DELAY: DELAY,
        planFor: planFor, plan: planOf, overlap: overlap, shadowAt: shadowAt, releaseCutFor: releaseCutFor,
        campaignCost: campaignCost, clashGame: clashGame, event: clashEvent,
        tick: tick, beforeRelease: beforeRelease, afterRelease: afterRelease, rivalCut: rivalCut,
        setTestPlan: function (p) { _testPlan = p || null; }
    };
})();
