// ******************************************************************************************
// FILE: engineLicences.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Engine licences: buying another studio's engine and selling the studio's
// own (engineDesign.js has the tracks and steps).
//
// Studio engines: every AI studio has a named engine. A new version follows
// each hardware generation after a delay set by the studio's personality,
// and its steps are those of the era at that point (blockbuster studios
// adopt first and have the best graphics, quality studios ship the most
// mature engine). Nothing is saved: an engine follows from the date and the
// studio. With the AI studios switched off, a fictional middleware vendor
// sells its engine instead, so a licence can always be bought.
//
// Buying: the engine joins company.engines with acLicensed. It cannot be
// rebuilt, keeps the maturity it had when bought, and each game with it
// pays a fee by size (in the game concept, in place of the technology's
// cost) and a royalty on what the game earns (charged weekly).
//
// Selling: with the SDK add-on in Tools, an AI studio whose own engine is
// clearly weaker may ask to license the studio's engine (at most one offer
// at a time and one a year per studio). Its games with the engine get a
// score bonus by the gap between the engines (at most +0.5) and pay a
// royalty on their earnings; rivals.js asks rivalEntry() when a game is
// made and calls onRivalRelease() when it ships.
//
// Multiplayer: another studio in the room licenses an engine by request
// (see "Multiplayer" below).
//
// State: company.flags.acEngLic { sold: {rivalId: {...}}, offer, offerYear,
// paid, earned, and for the room req, ans, owe, booked, prompted };
// game.flags.acLic on games made with a licensed engine.
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};

    var VENDOR = { id: "ironclad", studio: "Ironclad Middleware", engine: "Ironclad Engine", style: "vendor" };
    var ENGINE_NAMES = {
        pinnacle: "Summit Engine", aurora: "Lumen Engine", velocisoft: "Velocity Engine", neonbyte: "Neon Core",
        apex: "Apex Forge", starfall: "Stardust Engine", royalroost: "Roost Engine"
    };

    // Era levels: the area level the steps of an engine built then reach.
    var ERA = ["0/1/1", "1/1/1", "3/3/1", "5/5/3", "8/8/2", "12/4/1", "14/5/3", "19/6/4", "23/9/3"];
    // Hardware generations; a studio builds a new version some time after each.
    var GENS = ["0/1/1", "2/1/2", "4/2/4", "7/7/1", "11/5/2", "16/8/4", "23/10/4", "27/10/4", "30/11/3"];
    // When each graphics step became the norm.
    var GFX = {
        "2d": ["0/1/1", "2/1/2", "3/3/1", "4/2/4", "5/12/4", "7/7/1", "18/12/3", "23/9/3"],
        "3d": ["1/1/1", "3/3/1", "6/3/1", "7/7/1", "16/8/4", "23/10/4", "27/10/4", "30/11/3"]
    };
    // lag: weeks after a generation before the new version; tech/gfx: steps
    // behind the era; mat: maturity bonus; pct: royalty asked.
    var STYLE = {
        blockbuster: { lag: 48, tech: 0, gfx: 0, mat: 0, pct: 0.12 },
        quality: { lag: 96, tech: 0, gfx: -1, mat: 1, pct: 0.10 },
        quantity: { lag: 96, tech: -1, gfx: -1, mat: 0, pct: 0.06 },
        niche: { lag: 144, tech: -1, gfx: -1, mat: 0, pct: 0.08 },
        vendor: { lag: 72, tech: 0, gfx: 0, mat: 1, pct: 0.08 }
    };
    var PAID_TRACKS = ["audio", "ai", "physics", "world", "net"];
    var ALL_TRACKS = ["audio", "ai", "physics", "world", "net", "tools"];
    var DRM_V = [2, 4, 6, 8, 10, 12];

    // A fee is the technology's cost to a studio that had it, plus a margin.
    var FEE = { mul: 1.5, min: 4000 };
    var SELL = {
        minGap: 3, weekly: 1 / 24, newerGap: 2, lapseWeeks: 12,
        feeShare: 0.4, feeMin: 50000, feeMax: 5000000,
        bonusPer: 0.1, bonusMax: 0.5,
        pctBase: 0.04, pctPer: 0.02, pctMin: 0.06, pctMax: 0.15
    };
    var SELL_ID = "allconsoles2026-ed-licence-sale";

    function ED() { return A.engineDesign; }
    function DATA() { return A.engineDesignData; }
    function company() { try { return GameManager.company; } catch (e) { return null; } }
    function short(n) { try { return UI.getShortNumberString(n); } catch (e) { return String(Math.round(n)); } }
    function esc(s) {
        return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }
    function q(s) { return String.fromCharCode(8220) + s + String.fromCharCode(8221); }

    function st(co) {
        if (!co.flags) co.flags = {};
        var s = co.flags.acEngLic;
        if (!s || typeof s !== "object") s = co.flags.acEngLic = {};
        if (!s.sold) s.sold = {};
        if (!s.offerYear) s.offerYear = {};
        if (typeof s.paid !== "number") s.paid = 0;
        if (typeof s.earned !== "number") s.earned = 0;
        return s;
    }

    // ── Dates ─────────────────────────────────────────────────────────────────
    var weekCache = { key: null, map: {} };
    function weekOf(date) {
        var mod = 1, pro = 0;
        try { mod = GameManager.flags.gameLengthModifier || 1; } catch (e) {}
        try { pro = A.getPrologueWeeks ? A.getPrologueWeeks() : 0; } catch (e2) {}
        var key = mod + "|" + pro;
        if (weekCache.key !== key) { weekCache.key = key; weekCache.map = {}; }
        if (!(date in weekCache.map)) {
            var w = 0;
            try { w = General.getWeekFromDateString(date); } catch (e3) { w = 0; }
            weekCache.map[date] = w;
        }
        return weekCache.map[date];
    }
    function lengthMod() { try { return GameManager.flags.gameLengthModifier || 1; } catch (e) { return 1; } }
    function yearAt(co, week) {
        try { return co.getDate(week).year; } catch (e) { return 1; }
    }
    function currentYear(co) {
        try { return co.getCurrentDate().year; } catch (e) { return 1; }
    }

    // ── Studio engines ────────────────────────────────────────────────────────
    function countPassed(list, week) {
        var n = 0;
        for (var i = 0; i < list.length; i++) if (weekOf(list[i]) <= week) n++;
        return n;
    }

    // Index of the version a studio runs at a week (0 = the founding one).
    function versionIndex(style, week) {
        var lag = Math.round(style.lag * lengthMod()), v = 0;
        for (var i = 1; i < GENS.length; i++) if (weekOf(GENS[i]) + lag <= week) v = i;
        return v;
    }
    function versionWeek(style, v) {
        return v === 0 ? weekOf(GENS[0]) : weekOf(GENS[v]) + Math.round(style.lag * lengthMod());
    }

    function trackItem(trackId, idx) {
        var D = DATA(), ed = ED();
        if (!D || !ed) return null;
        for (var i = 0; i < D.TRACKS.length; i++) {
            if (D.TRACKS[i].id !== trackId) continue;
            var t = D.TRACKS[i].tiers[idx];
            return t ? ed.item(trackId + ":" + t.key) : null;
        }
        return null;
    }

    function drmItem(co, week) {
        if (typeof Research === "undefined" || !Research.DRMItems) return null;
        var idx = Math.floor(yearAt(co, week) / (5 / lengthMod()));
        idx = Math.max(0, Math.min(DRM_V.length - 1, idx));
        for (var i = 0; i < Research.DRMItems.length; i++) if (Research.DRMItems[i] && Research.DRMItems[i].v === DRM_V[idx]) return Research.DRMItems[i];
        return null;
    }

    // The parts of the engine a style builds at a week: the highest step of
    // each track the era's level reaches, the era's graphics, and the era's
    // copy protection.
    function buildParts(co, style, at) {
        var D = DATA(), ed = ED();
        var parts = [];
        if (!D || !ed) return parts;
        var level = Math.max(0, countPassed(ERA, at) - 1 + style.tech);
        for (var t = 0; t < D.TRACKS.length; t++) {
            var track = D.TRACKS[t];
            if (ALL_TRACKS.indexOf(track.id) < 0) continue;
            var best = 0;
            for (var k = 0; k < track.tiers.length; k++) {
                var tier = track.tiers[k];
                if (tier.level > level) continue;
                if (tier.from && weekOf(tier.from) > at) continue;
                if (tier.id && !ed.item(track.id + ":" + tier.key)) continue;
                best = k;
            }
            var it = best > 0 ? ed.item(track.id + ":" + track.tiers[best].key) : null;
            if (it) parts.push(it);
        }
        for (var dim in GFX) {
            if (!GFX.hasOwnProperty(dim)) continue;
            var g = countPassed(GFX[dim], at) - 1;
            if (g < 0) continue;
            g = Math.max(0, g + style.gfx);
            var ladder = D.GRAPHICS[dim] || [];
            for (var s = Math.min(g, ladder.length - 1); s >= 0; s--) {
                var gi = ed.item("gfx:" + ladder[s].key);
                if (gi && !(ladder[s].from && weekOf(ladder[s].from) > at)) { parts.push(gi); break; }
            }
        }
        var drm = drmItem(co, at);
        if (drm) parts.push(drm);
        return parts;
    }

    // How strong an engine is, for comparing two: the track steps plus the
    // best graphics (a 3D step counts one more than the same 2D step).
    function strength(engine) {
        var ed = ED();
        if (!ed || !engine || !engine.parts) return 0;
        var s = 0;
        for (var i = 0; i < ALL_TRACKS.length; i++) s += ed.tierIndex(engine, ALL_TRACKS[i]);
        var g = 0;
        for (var p = 0; p < engine.parts.length; p++) {
            var it = engine.parts[p];
            if (!it || it.group !== "graphic-type" || typeof it.acGfxStep !== "number") continue;
            g = Math.max(g, it.acGfxDim === "3d" ? it.acGfxStep + 1 : it.acGfxStep);
        }
        return s + g;
    }

    function maturityFor(co, styleKey, rival, vWeek) {
        var ed = ED(), M = ed ? ed.MATURITY : null, idx = 2;
        if (!M) return idx;
        var games = 0;
        if (rival && rival.gameLog) {
            for (var i = 0; i < rival.gameLog.length; i++) {
                var e = rival.gameLog[i];
                if (e && typeof e.week === "number" && e.week >= vWeek) games++;
            }
            for (var k = 0; k < M.length; k++) if (games >= M[k].games) idx = k;
        } else {
            idx = 2 + Math.floor(Math.max(0, (co.currentWeek || 0) - vWeek) / 96);
        }
        idx += (STYLE[styleKey] || STYLE.vendor).mat;
        return Math.max(2, Math.min(M.length - 1, idx));
    }

    function engineName(id, rival) {
        if (ENGINE_NAMES[id]) return ENGINE_NAMES[id];
        var first = rival && rival.name ? String(rival.name).split(" ")[0] : "Studio";
        return first + " Engine";
    }

    // A studio's engine at a week. founded: the week the studio started (its
    // first version is numbered 1).
    function studioEngine(co, src, week) {
        var style = STYLE[src.style] || STYLE.vendor;
        var v = versionIndex(style, week);
        var v0 = versionIndex(style, src.founded || 0);
        var at = versionWeek(style, v);
        var parts = buildParts(co, style, at);
        var num = v - v0 + 1;
        var base = src.engine;
        var eng = {
            src: src.src, id: src.id, studio: src.studio, style: src.style, rival: src.rival || null,
            base: base, name: num > 1 ? base + " " + num : base, ver: v, vWeek: at, parts: parts
        };
        eng.str = strength(eng);
        eng.mat = maturityFor(co, src.style, src.rival, at);
        eng.pct = style.pct;
        return eng;
    }

    function rivalList() {
        try { return typeof window.acGetRivals === "function" ? window.acGetRivals() || [] : []; } catch (e) { return []; }
    }
    function liveRival(r, year) {
        if (!r || !r.introFired || r.bankrupt || r.acquired || r.windDown) return false;
        try { if (typeof r.isActive === "function" && !r.isActive(year)) return false; } catch (e) {}
        return true;
    }
    function rivalById(id) {
        var rs = rivalList();
        for (var i = 0; i < rs.length; i++) if (rs[i] && rs[i].id === id) return rs[i];
        return null;
    }
    function rivalSource(r) {
        return { src: "rival", id: r.id, studio: r.name, engine: engineName(r.id, r), style: r.personality || "quality", rival: r,
            founded: weekOf(Math.max(0, r.activeFrom || 0) + "/1/1") };
    }
    function vendorSource() {
        return { src: "vendor", id: VENDOR.id, studio: VENDOR.studio, engine: VENDOR.engine, style: VENDOR.style, founded: 0 };
    }

    function aiOn() {
        try { return typeof A.rivalsEnabled === "function" ? !!A.rivalsEnabled() : rivalList().length > 0; } catch (e) { return false; }
    }

    // The engines that can be licensed now.
    function offers(co) {
        var out = [], week = Math.floor(co.currentWeek || 0), year = currentYear(co);
        if (aiOn()) {
            rivalList().forEach(function (r) { if (liveRival(r, year)) out.push(studioEngine(co, rivalSource(r), week)); });
        }
        if (!out.length) out.push(studioEngine(co, vendorSource(), week));
        out.sort(function (a, b) { return b.str - a.str; });
        return out;
    }

    function owned(co, eng) {
        var list = co.engines || [];
        for (var i = 0; i < list.length; i++) {
            var L = list[i] && list[i].acLicensed;
            if (L && L.src === eng.src && L.id === eng.id && L.ver === eng.ver) return list[i];
        }
        return null;
    }

    // ── Fees ──────────────────────────────────────────────────────────────────
    // What a game pays per licensed engine: the development cost of the
    // engine's Audio, AI, Physics, World and Networking steps for the game's
    // size and platforms, times FEE.mul, at least FEE.min times the size.
    function feeFor(game, engine) {
        var ed = ED(), L = engine && engine.acLicensed;
        if (!ed || !L || !game) return 0;
        var size = 1, multi = 1;
        try { size = General.getGameSizeDurationFactor(game.gameSize || "small"); } catch (e) {}
        try { if (game.platforms && game.platforms.length > 1) multi = General.getMultiPlatformCostFactor(game); } catch (e2) {}
        var cost = 0;
        for (var i = 0; i < PAID_TRACKS.length; i++) {
            var idx = ed.tierIndex(engine, PAID_TRACKS[i]);
            if (idx < 1) continue;
            var it = trackItem(PAID_TRACKS[i], idx);
            if (it) { try { cost += Research.getDevCost(it, game); } catch (e3) {} }
        }
        // With the licensor gone, a game pays what its own engine would.
        if (L.gone) return cost;
        var floor = FEE.min * size * multi;
        return Math.round(Math.max(floor, cost * FEE.mul) / 1000) * 1000;
    }
    function feeSmall(engine) {
        return feeFor({ gameSize: "small", platforms: [{}] }, engine);
    }

    // ── Buying ────────────────────────────────────────────────────────────────
    function partTech(parts) {
        var best = 0;
        for (var i = 0; i < parts.length; i++) if (parts[i] && typeof parts[i].techLevel === "number" && parts[i].techLevel > best) best = parts[i].techLevel;
        return best || 1;
    }

    // The game finds the engine picked in the game concept by its name (the
    // first engine with the button's text), so a licence named like an
    // engine the studio already has could never be used: it gets the
    // licensor's name after it, or a number.
    function freeName(co, name, studio, self) {
        name = String(name || "").trim();
        var taken = function (n) {
            var list = co.engines || [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i] !== self && String(list[i].name || "").trim() === n) return true;
            return false;
        };
        if (!taken(name)) return name;
        var withStudio = studio ? name + " (" + studio + ")" : name;
        if (!taken(withStudio)) return withStudio;
        for (var k = 2; k < 100; k++) if (!taken(withStudio + " " + k)) return withStudio + " " + k;
        return withStudio;
    }

    // Saves from before the rule: a licence that shares an earlier engine's
    // name is renamed so that it can be picked.
    function fixNames(co) {
        var list = (co && co.engines) || [];
        for (var i = 0; i < list.length; i++) {
            var e = list[i], L = e && e.acLicensed;
            if (!L) continue;
            var clash = false, n = String(e.name || "").trim();
            for (var j = 0; j < i; j++) if (list[j] && String(list[j].name || "").trim() === n) clash = true;
            if (clash) e.name = freeName(co, n, L.studio, e);
        }
    }

    function buy(co, eng) {
        if (!co || !eng || owned(co, eng)) return null;
        var ed = ED();
        var e = {
            id: co.engines.length + 1,
            name: freeName(co, eng.name, eng.studio, null),
            parts: eng.parts.slice(),
            techLevel: partTech(eng.parts),
            costs: 0,
            releaseWeek: Math.floor(co.currentWeek || 0),
            // The game's Old Engine request lists engines that are not sold.
            isSold: true,
            acEd: ed ? ed.VERSION : 1,
            acLicensed: { src: eng.src, id: eng.id, studio: eng.studio, ver: eng.ver, mat: eng.mat, pct: eng.pct, str: eng.str, week: Math.floor(co.currentWeek || 0) }
        };
        co.engines.push(e);
        return e;
    }

    // ── Games made with a licensed engine ─────────────────────────────────────
    // An AI studio shared by a multiplayer room gets the money at New Year,
    // in every game in the room (rivals.js ACM.rivalShare.credit).
    function payStudio(r, amount) {
        try { if (A.rivalShare && A.rivalShare.credit(r.id, amount)) return; } catch (e) {}
        r.revenue = (r.revenue || 0) + amount;
    }
    // Selling an engine to an AI studio changes that studio's games, so it
    // is left out while the studios are shared with a room.
    function shared() {
        try { return !!(A.rivalShare && A.rivalShare.on()); } catch (e) { return false; }
    }
    function licensor(L) {
        if (!L || L.src !== "rival") return null;
        var r = rivalById(L.id);
        return r && !r.bankrupt && !r.acquired ? r : null;
    }

    // Once development has started (the concept charged the fee and noted
    // it in acLicFee), the game records the licence; a studio licensor gets
    // the fee. A port skips the concept, so it paid no fee and credits none;
    // it still pays the royalty on what it earns. A game another mod made
    // without the concept (Franchises' branch and label games take the
    // studio's newest engine) owes nothing.
    function stamp(co, g) {
        if (!g || !g.engine || !g.engine.acLicensed || !g.flags || g.flags.acLic) return;
        if (typeof g.flags.acLicFee !== "number" && !g.flags.portOf) return;
        var L = g.engine.acLicensed;
        var fee = typeof g.flags.acLicFee === "number" ? g.flags.acLicFee : 0;
        if (L.gone) { g.flags.acLic = { src: L.src, id: L.id, name: g.engine.name, pct: 0, fee: 0, base: 0, paid: 0, closed: true, gone: true }; return; }
        g.flags.acLic = { src: L.src, id: L.id, name: g.engine.name, pct: L.pct || 0, fee: fee, base: 0, paid: 0 };
        var r = licensor(L);
        if (r && fee > 0) payStudio(r, fee);
        owe(co, L, fee);
    }

    function royalties(co) {
        var s = st(co), log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i], L = g && g.flags && g.flags.acLic;
            if (!L || L.closed) continue;
            var rev = g.revenue || 0, delta = rev - (L.base || 0);
            if (delta > 0 && L.pct > 0) {
                var pay = Math.round(delta * L.pct);
                if (pay > 0) {
                    co.adjustCash(-pay, "{0} royalties".localize().format(L.name));
                    L.paid = (L.paid || 0) + pay;
                    s.paid += pay;
                    var r = L.src === "rival" ? rivalById(L.id) : null;
                    if (r && !r.bankrupt && !r.acquired) payStudio(r, pay);
                    owe(co, L, pay);
                }
            }
            L.base = rev;
            if (g.soldOut) L.closed = true;
        }
    }

    // A licensor that no longer exists can take no fee or royalty: a studio
    // that went bankrupt, closed or was bought (by the player too), or a
    // studio that left the multiplayer room, or the player leaving it. The
    // licence then ends for good; the engine stays.
    function licensorGone(co, L) {
        if (!L) return false;
        if (L.src === "rival") {
            var r = rivalById(L.id);
            // The AI studios switched off freezes them; it ends nothing.
            if (!r) return aiOn();
            return !!(r.bankrupt || r.acquired || r.windDown);
        }
        if (L.src === "peer") {
            if (!(co.flags && co.flags.acMp)) return true;
            var m = mp(), joined = false;
            try { joined = !!m && m.status().state === "joined"; } catch (e) {}
            if (!joined) return false;
            return !peersById()[String(L.id).split(":")[0]];
        }
        return false;
    }

    function checkGone(co) {
        var wk = Math.floor(co.currentWeek || 0);
        (co.engines || []).forEach(function (e) {
            var L = e && e.acLicensed;
            if (!L || L.gone || !licensorGone(co, L)) return;
            L.gone = wk || 1;
            (co.gameLog || []).forEach(function (g) {
                var gl = g && g.flags && g.flags.acLic;
                if (gl && !gl.closed && gl.src === L.src && gl.id === L.id) { gl.closed = true; gl.gone = true; }
            });
            notice(co, "Licence for " + e.name, "{0} is no longer there to collect for {1}. The licence has ended: you keep the engine, pay no more royalties, and each game made with it now costs only its technology, as your own engines do.".localize().format(L.studio || "The studio".localize(), e.name));
        });
    }

    // ── Selling to AI studios ─────────────────────────────────────────────────
    function hasSdk(engine) {
        var parts = engine && engine.parts;
        if (!parts) return false;
        for (var i = 0; i < parts.length; i++) if (parts[i] && parts[i].id === "SDK") return true;
        return false;
    }

    function bestSdkEngine(co) {
        var best = null, bs = -1;
        (co.engines || []).forEach(function (e) {
            if (!e || e.acLicensed || !hasSdk(e)) return;
            var s = strength(e);
            if (s > bs) { bs = s; best = e; }
        });
        return best ? { engine: best, str: bs } : null;
    }

    function engineById(co, id) {
        var list = co.engines || [];
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
        return null;
    }

    function saleTerms(engine, gap) {
        var fee = Math.round(Math.min(SELL.feeMax, Math.max(SELL.feeMin, (engine.costs || 0) * SELL.feeShare)) / 10000) * 10000;
        var pct = Math.min(SELL.pctMax, Math.max(SELL.pctMin, SELL.pctBase + SELL.pctPer * gap));
        return { fee: fee, pct: Math.round(pct * 100) / 100 };
    }

    function armSale(co) {
        if (!aiOn() || shared()) return;
        var s = st(co);
        var now = Math.floor(co.currentWeek || 0);
        if (s.offer && (s.offer.st === "armed" || s.offer.st === "offered")) {
            // An offer whose notice never came (dropped by a notification
            // guard, or a save from between the two) would block all later ones.
            if (now - (s.offer.offeredAt || s.offer.at || 0) < SELL.lapseWeeks) return;
            s.offer.st = "lost";
        }
        var mine = bestSdkEngine(co);
        if (!mine || Math.random() >= ACM.luck.good(SELL.weekly, co)) return;
        var week = Math.floor(co.currentWeek || 0), year = currentYear(co), pick = null, gap = 0;
        rivalList().forEach(function (r) {
            if (!liveRival(r, year) || s.offerYear[r.id] === year) return;
            var sold = s.sold[r.id];
            if (sold && !sold.over && engineById(co, sold.eng) && mine.str < sold.str + SELL.newerGap) return;
            var g = mine.str - studioEngine(co, rivalSource(r), week).str;
            if (g >= SELL.minGap && g > gap) { gap = g; pick = r; }
        });
        if (!pick) return;
        var terms = saleTerms(mine.engine, gap);
        s.offer = { st: "armed", rival: pick.id, eng: mine.engine.id, name: mine.engine.name, str: mine.str, fee: ACM.luck.pay(terms.fee, co, 1000), pct: terms.pct, at: week };
        s.offerYear[pick.id] = year;
    }

    var saleEvent = {
        id: SELL_ID,
        isRandom: false,
        maxTriggers: 9999,
        trigger: function (co) {
            var s = co && co.flags && co.flags.acEngLic, o = s && s.offer;
            if (!o || o.st !== "armed") return false;
            var r = rivalById(o.rival);
            if (!aiOn() || !r || r.bankrupt || r.acquired || !engineById(co, o.eng)) { o.st = "lost"; return false; }
            o.st = "offered";
            o.offeredAt = Math.floor(co.currentWeek || 0);
            return true;
        },
        getNotification: function (co) {
            var o = co.flags.acEngLic.offer, r = rivalById(o.rival);
            var studio = r ? r.name : "A studio".localize();
            var n = new Notification({
                sourceId: SELL_ID,
                header: studio + " wants to license " + o.name,
                text: "{0} has asked to license {1} for its next games. It offers a fee of {2} cr. now and {3}% of what its games with the engine earn.\n\nThe money is welcome, but {0}'s games will be better for it, and their history will say they were made with {1}.".localize().format(studio, o.name, short(o.fee), Math.round(o.pct * 100)),
                image: r ? "acrival:" + r.id : undefined,
                options: ["License it ({0} cr.)".localize().format(short(o.fee)), "Decline".localize("decision action button")]
            });
            n._acDescApplied = true;
            return n;
        },
        complete: function (decision) {
            var co = company(), s = co && st(co), o = s && s.offer;
            if (!o || o.st !== "offered") return;
            if (decision !== 0) { o.st = "declined"; return; }
            var r = rivalById(o.rival);
            if (!r || r.bankrupt || r.acquired) { o.st = "lost"; return; }
            co.adjustCash(o.fee, "Engine licence: {0}".localize().format(o.name));
            r.revenue = (r.revenue || 0) - o.fee;
            s.earned += o.fee;
            s.sold[r.id] = { eng: o.eng, name: o.name, str: o.str, pct: o.pct, week: Math.floor(co.currentWeek || 0), earned: o.fee, games: 0, over: false };
            o.st = "sold";
        }
    };

    // rivals.js, when a studio makes a live game: the engine it licensed
    // from the player and the score bonus, while the licence beats the
    // studio's own engine.
    function rivalEntry(rivalId) {
        var co = company();
        if (!co || !co.flags || !co.flags.acEngLic || shared()) return null;
        var sold = co.flags.acEngLic.sold && co.flags.acEngLic.sold[rivalId];
        if (!sold || sold.over || !engineById(co, sold.eng)) return null;
        var r = rivalById(rivalId);
        if (!r) return null;
        var own = studioEngine(co, rivalSource(r), Math.floor(co.currentWeek || 0)).str;
        var gap = sold.str - own;
        if (gap <= 0) { sold.over = true; return null; }
        return { name: sold.name, bonus: Math.min(SELL.bonusMax, SELL.bonusPer * gap) };
    }

    // rivals.js, when the game ships: the royalty on what it earned.
    function onRivalRelease(r, e) {
        var co = company();
        if (!co || !r || !e || !e.madeWith) return;
        var s = st(co), sold = s.sold[r.id];
        if (!sold || sold.name !== e.madeWith) return;
        var pay = Math.round(Math.max(0, e.revenueGained || 0) * (sold.pct || 0));
        if (pay > 0) {
            co.adjustCash(pay, "{0} royalties".localize().format(sold.name));
            r.revenue = (r.revenue || 0) - pay;
            sold.earned = (sold.earned || 0) + pay;
            s.earned += pay;
        }
        sold.games = (sold.games || 0) + 1;
        if (sold.games === 1) {
            var n = new Notification({
                header: r.name + " ships " + e.title,
                text: "{0}, the first game {1} made with {2}, is out. Reviews average {3}. Our royalty from it: {4} cr.".localize().format(q(e.title), r.name, sold.name, Number(e.score || 0).toFixed(1).replace(".", ".".localize("decimal separator")), short(pay)),
                type: "SalesReports",
                image: "acrival:" + r.id
            });
            n._acDescApplied = true;
            co.notifications.push(n);
        }
    }

    // ── Multiplayer ───────────────────────────────────────────────────────────
    // Another studio in the room licenses an engine by request, as a
    // friend's console (mpDeals.js): the owner accepts the standard royalty,
    // asks for PEER.askFactor times as much, or declines. Each studio's
    // licensable engines (with the SDK add-on) go out in its snapshot ("el")
    // with their parts, so the others can see what they would get. Money
    // moves by ledger: the licensee pays fees and royalties in its own game
    // and lists the running total per engine ("eowe"); the owner books what
    // is new once. Requests ("ereq") and answers ("eans") travel the same
    // way, so neither side has to be online when the other acts.
    var PEER = { pct: 0.10, askFactor: 2, lapseWeeks: 12, listMax: 20 };
    var MP_SOURCE = "acMpEngLicence";
    var MP_IMG = (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/engine_code.png";
    function mp() { return A.mp || null; }
    function myId() { var m = mp(); try { return m ? (m.status().id || "") : ""; } catch (e) { return ""; } }
    function peersById() {
        var m = mp(), out = {};
        if (!m) return out;
        try { (m.getPeers() || []).forEach(function (p) { if (p && p.id) out[p.id] = p; }); } catch (e) {}
        return out;
    }
    function pst(p) { return (p && p.state) || {}; }
    function sendNow() { try { var m = mp(); if (m && m.sendStateNow) m.sendStateNow(); } catch (e) {} }
    function mpState(co) {
        var s = st(co);
        if (!s.req) s.req = {};
        if (!s.ans) s.ans = {};
        if (!s.owe) s.owe = {};
        if (!s.booked) s.booked = {};
        if (!s.prompted) s.prompted = {};
        return s;
    }
    function peerPct(p) { return Math.round(Math.min(0.5, (p || PEER.pct) * PEER.askFactor) * 100) / 100; }
    function partsOf(ids) {
        var out = [], all = [];
        try { all = Research.getAllItems(); } catch (e) {}
        (ids || []).forEach(function (id) {
            for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) { out.push(all[i]); return; }
        });
        return out;
    }
    function notice(co, header, text, type) {
        try {
            var n = new Notification({ header: header, text: text, type: type || "Default" });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }
    function decide(co, header, text, options, data) {
        try {
            var n = new Notification({ header: header, text: text, type: "Events", options: options, sourceId: MP_SOURCE, image: MP_IMG });
            n.acEngLic = data;
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }

    function mpPart(co) {
        var s = mpState(co), ed = ED(), out = { el: [], ereq: [], eans: [], eowe: [] };
        (co.engines || []).forEach(function (e) {
            if (!e || e.acLicensed || !hasSdk(e)) return;
            out.el.push({ id: e.id, n: e.name, p: e.parts.map(function (x) { return x && x.id; }), mat: ed ? ed.maturityIndex(e, co) : 2, str: strength(e) });
        });
        out.el = out.el.slice(-6);
        for (var rid in s.req) if (s.req.hasOwnProperty(rid)) { var r = s.req[rid]; out.ereq.push({ id: rid, o: r.o, e: r.e, st: r.st, t: r.t || 0 }); }
        for (var ak in s.ans) if (s.ans.hasOwnProperty(ak)) { var a = s.ans[ak]; out.eans.push({ b: a.b, id: a.id, st: a.st, pct: a.pct, t: a.t || 0 }); }
        for (var ok in s.owe) if (s.owe.hasOwnProperty(ok)) { var w = s.owe[ok]; out.eowe.push({ o: w.o, e: w.e, a: Math.round(w.a || 0) }); }
        var byT = function (x, y) { return y.t - x.t; };
        out.ereq = out.ereq.sort(byT).slice(0, PEER.listMax);
        out.eans = out.eans.sort(byT).slice(0, PEER.listMax);
        return out;
    }

    function peerEngine(p, engineId) {
        var el = pst(p).el || [];
        for (var i = 0; i < el.length; i++) if (el[i] && el[i].id === engineId) return el[i];
        return null;
    }
    function peerAsSource(p, pe) {
        var parts = partsOf(pe.p);
        var ed = ED(), M = ed ? ed.MATURITY : [];
        return { src: "peer", id: p.id + ":" + pe.id, studio: p.name, name: pe.n, ver: pe.id, parts: parts,
            mat: Math.max(2, Math.min(M.length ? M.length - 1 : 4, pe.mat || 0)), pct: PEER.pct, str: pe.str || strength({ parts: parts }), peer: p.id, engineId: pe.id };
    }
    function openReq(co, peerId, engineId) {
        var s = mpState(co), best = null;
        for (var id in s.req) {
            if (!s.req.hasOwnProperty(id)) continue;
            var r = s.req[id];
            if (r.o === peerId && r.e === engineId && (!best || (r.t || 0) > (best.r.t || 0))) best = { id: id, r: r };
        }
        return best;
    }

    // Licensee: sends a request. Returns "" or why it could not be sent.
    function requestPeer(peerId, engineId) {
        var co = company();
        if (!co) return "No company.".localize();
        var p = peersById()[peerId], pe = p && peerEngine(p, engineId);
        if (!pe) return "";
        if (owned(co, peerAsSource(p, pe))) return "";
        var cur = openReq(co, peerId, engineId);
        if (cur && (cur.r.st === "pending" || cur.r.st === "ask")) return "A request for this engine is already open.".localize();
        var id = "e" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
        mpState(co).req[id] = { o: peerId, on: p.name, e: engineId, n: pe.n, at: Math.floor(co.currentWeek || 0), t: Date.now(), st: "pending" };
        sendNow();
        return "";
    }

    function buyPeer(co, r, pct) {
        var p = peersById()[r.o], pe = p && peerEngine(p, r.e);
        if (!pe) return false;
        var src = peerAsSource(p, pe);
        src.pct = pct;
        return !!(owned(co, src) || buy(co, src));
    }

    function settlePeerReqs(co, peers, joinedNow) {
        var me = myId(), s = mpState(co), wk = Math.floor(co.currentWeek || 0), changed = false;
        if (!me) return;
        for (var id in s.req) {
            if (!s.req.hasOwnProperty(id) || s.req[id].st !== "pending") continue;
            var r = s.req[id], p = peers[r.o];
            if (!p) {
                // Only the room's own list says an owner has left; while
                // connecting after a load the list is still empty.
                if (!joinedNow) continue;
                r.st = "lapsed"; changed = true; notice(co, "Licence for " + r.n, "{0} has left the room, so the request to license {1} is closed.".localize().format(r.on, r.n)); continue;
            }
            var ans = null, list = pst(p).eans || [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].b === me && list[i].id === id) { ans = list[i]; break; }
            if (!ans) {
                if (wk - (r.at || 0) >= PEER.lapseWeeks) { r.st = "lapsed"; changed = true; notice(co, "Licence for " + r.n, "{0} has not answered the request to license {1}. You can send a new one from Engine licences.".localize().format(r.on, r.n)); }
                continue;
            }
            changed = true;
            if (ans.st === "ok") {
                if (buyPeer(co, r, ans.pct)) { r.st = "paid"; notice(co, "Licence for " + r.n, "{0} has accepted. {1} is now among your engines, at {2}% royalty.".localize().format(r.on, r.n, Math.round(ans.pct * 100))); }
                else { r.st = "lapsed"; notice(co, "Licence for " + r.n, "{0} has accepted, but {1} is no longer offered.".localize().format(r.on, r.n)); }
            } else if (ans.st === "ask") {
                r.st = "ask"; r.ask = ans.pct;
                decide(co, "Licence for " + r.n, "{0} asks {1}% of what each game earns for a licence to {2}, instead of the standard {3}%.".localize().format(r.on, Math.round(ans.pct * 100), r.n, Math.round(PEER.pct * 100)),
                    ["Accept ({0}% royalty)".localize().format(Math.round(ans.pct * 100)), "Decline".localize()], { k: "counter", id: id });
            } else {
                r.st = "no";
                notice(co, "Licence for " + r.n, "{0} has declined the request to license {1}.".localize().format(r.on, r.n));
            }
        }
        if (changed) sendNow();
    }

    function answerPeerReqs(co, peers) {
        var me = myId(), s = mpState(co);
        if (!me) return;
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var p = peers[pid], list = pst(p).ereq || [];
            for (var j = 0; j < list.length; j++) {
                var rq = list[j];
                if (!rq || rq.o !== me) continue;
                var eng = engineById(co, rq.e);
                if (!eng || eng.acLicensed) continue;
                var key = pid + "|" + rq.id, a = s.ans[key];
                if (rq.st === "pending" && !a && !s.prompted[key]) {
                    s.prompted[key] = 1;
                    var fee = feeSmall({ parts: eng.parts, acLicensed: {} });
                    decide(co, "Engine licence request",
                        "{0} wants to license {1}. The standard terms are {2} cr. per small game and {3}% of what each game earns.".localize().format(p.name, eng.name, short(fee), Math.round(PEER.pct * 100)),
                        ["Accept ({0}% royalty)".localize().format(Math.round(PEER.pct * 100)), "Ask for {0}%".localize().format(Math.round(peerPct(PEER.pct) * 100)), "Decline".localize()],
                        { k: "req", b: pid, bn: p.name, id: rq.id, en: eng.name });
                } else if (rq.st === "refused" && a && a.st === "ask" && !a.told) {
                    a.told = 1;
                    notice(co, p.name + " turned down your price", "{0} did not accept {1}% royalty for {2}. They can send a new request.".localize().format(p.name, Math.round(a.pct * 100), eng.name));
                }
            }
        }
    }

    function onPeerChoice(data, idx) {
        var co = company();
        if (!co || !data) return;
        var s = mpState(co);
        if (data.k === "req") {
            var p = peersById()[data.b], open = false, list = p ? (pst(p).ereq || []) : [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === data.id && list[i].st === "pending") open = true;
            if (!open) { notice(co, "Engine licence request", "{0}'s request to license {1} is no longer open.".localize().format(data.bn, data.en)); return; }
            var a = { b: data.b, id: data.id, t: Date.now(), st: "no", pct: 0 };
            if (idx === 0) { a.st = "ok"; a.pct = PEER.pct; }
            else if (idx === 1) { a.st = "ask"; a.pct = peerPct(PEER.pct); }
            s.ans[data.b + "|" + data.id] = a;
            sendNow();
        } else if (data.k === "counter") {
            var r = s.req[data.id];
            if (!r || r.st !== "ask") return;
            if (idx === 0 && buyPeer(co, r, r.ask)) {
                r.st = "paid";
                notice(co, "Licence for " + r.n, "{0} is now among your engines, at {1}% royalty.".localize().format(r.n, Math.round(r.ask * 100)));
            } else r.st = "refused";
            sendNow();
        }
    }

    // Owner: books what each licensee owes, once.
    function bookPeers(co, peers) {
        var me = myId(), s = mpState(co);
        if (!me) return;
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var p = peers[pid], list = pst(p).eowe || [];
            for (var i = 0; i < list.length; i++) {
                var w = list[i];
                if (!w || w.o !== me) continue;
                var eng = engineById(co, w.e), key = pid + ":" + w.e;
                var b = s.booked[key] || (s.booked[key] = { pn: p.name, en: eng ? eng.name : "", a: 0 });
                b.pn = p.name;
                var delta = Math.round((w.a || 0) - (b.a || 0));
                if (delta <= 0) continue;
                var first = !(b.a > 0);
                co.adjustCash(delta, "{0} royalties".localize().format(b.en || p.name));
                b.a = w.a;
                s.earned += delta;
                if (first) notice(co, p.name + " licenses " + (b.en || "your engine".localize()), (b.en ? "{0} has started a game with {1}. Fees and royalties from it come to your studio.".localize().format(p.name, b.en) : "{0} has started a game with your engine. Fees and royalties from it come to your studio.".localize().format(p.name)), "SalesReports");
            }
        }
    }

    function owe(co, L, amount) {
        if (!L || L.src !== "peer" || !(amount > 0)) return;
        var s = mpState(co), w = s.owe[L.id];
        if (!w) {
            var parts = String(L.id).split(":");
            w = s.owe[L.id] = { o: parts[0], e: Number(parts.slice(1).join(":")), a: 0 };
        }
        w.a = (w.a || 0) + amount;
    }

    function mpTick() {
        var co = company(), m = mp();
        if (!co || !m) return;
        var joinedNow = false;
        try { joinedNow = m.status().state === "joined"; } catch (e0) {}
        if (!joinedNow && !(m.hasPeers && m.hasPeers())) return;
        var peers = peersById();
        try { settlePeerReqs(co, peers, joinedNow); } catch (e1) {}
        try { answerPeerReqs(co, peers); } catch (e2) {}
        try { bookPeers(co, peers); } catch (e3) {}
    }
    var mpTimer = null;
    function scheduleMpTick() {
        if (mpTimer) return;
        mpTimer = setTimeout(function () { mpTimer = null; mpTick(); }, 300);
    }

    function installMp() {
        if (typeof General === "undefined" || typeof General.notificationShown !== "function" || General.notificationShown._acEngLic) return;
        var orig = General.notificationShown;
        // mod.allLoaded can fire more than once and the mod's other files wrap
        // this function too, so a second wrapper of this file can sit inside
        // the first; only the outermost one answers.
        General.notificationShown = function (n, idx) {
            if (_shownDepth) return orig.apply(this, arguments);
            _shownDepth++;
            try {
                var r = orig.apply(this, arguments);
                try { if (n && n.acEngLic && idx !== undefined) onPeerChoice(n.acEngLic, idx); } catch (e) {}
                return r;
            } finally { _shownDepth--; }
        };
        General.notificationShown._acEngLic = true;
    }
    var _shownDepth = 0;
    if (typeof setInterval !== "undefined") {
        var mpHook = setInterval(function () {
            var m = mp();
            if (!m || typeof m.addPart !== "function") return;
            clearInterval(mpHook);
            m.addPart(function (co) { return mpPart(co); });
            if (typeof m.onChange === "function") m.onChange(scheduleMpTick);
        }, 200);
    }

    // Engines other studios in the room offer, for the window.
    function peerOffers(co) {
        var out = [], me = myId(), peers = peersById();
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            (pst(peers[pid]).el || []).forEach(function (pe) { if (pe && pe.id) out.push(peerAsSource(peers[pid], pe)); });
        }
        return out;
    }

    // ── Weekly ────────────────────────────────────────────────────────────────
    function onWeek(co) {
        co = co || company();
        if (!co) return;
        try { checkGone(co); } catch (e0) {}
        try { stamp(co, co.currentGame); } catch (e1) {}
        try { royalties(co); } catch (e2) {}
        try { armSale(co); } catch (e3) {}
        try { mpTick(); } catch (e4) {}
    }

    function onRelease(e) {
        var co = (e && e.company) || company();
        try { stamp(co, e && e.game); } catch (err) {}
    }

    // ── Vanilla checks that count the studio's own engines ─────────────────────
    // The patent troll accuses the newest engine and the sub-licensing
    // project needs ten engines built; licensed engines are neither.
    function withOwnEngines(co, fn) {
        var all = co && co.engines;
        if (!all || !all.some(function (e) { return e && e.acLicensed; })) return fn();
        co.engines = all.filter(function (e) { return e && !e.acLicensed; });
        try { return fn(); } finally { co.engines = all; }
    }

    function installGuards() {
        try {
            var pt = typeof DecisionNotifications !== "undefined" && DecisionNotifications.patentTroll;
            if (pt && !pt._acLic) {
                var t0 = pt.trigger, n0 = pt.getNotification;
                if (typeof t0 === "function") pt.trigger = function (co) { var self = this, args = arguments; return withOwnEngines(co, function () { return t0.apply(self, args); }); };
                if (typeof n0 === "function") pt.getNotification = function (co) { var self = this, args = arguments; return withOwnEngines(co, function () { return n0.apply(self, args); }); };
                pt._acLic = true;
            }
        } catch (e) {}
        try {
            var sp = typeof Research !== "undefined" && Research.sublicenseEngines;
            if (sp && typeof sp.canResearch === "function" && !sp.canResearch._acLic) {
                var c0 = sp.canResearch;
                sp.canResearch = function (co) { var self = this, args = arguments; return withOwnEngines(co || company(), function () { return c0.apply(self, args); }); };
                sp.canResearch._acLic = true;
            }
        } catch (e2) {}
    }

    // ── Window ────────────────────────────────────────────────────────────────
    var $dlg = null;
    var MAT_LABEL = { "new": "New engine", tested: "Tested engine", proven: "Proven engine", mature: "Mature engine", veteran: "Veteran engine" };
    var TRACK_LABEL = { audio: "Audio", ai: "AI", physics: "Physics", world: "World", net: "Networking", tools: "Tools" };

    (function loadCSS() {
        if (typeof document === "undefined" || typeof allconsoles2026_modPath === "undefined") return;
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/engineLicences.css";
        document.head.appendChild(link);
    })();

    function specLine(parts) {
        var ed = ED(), D = DATA(), out = [];
        if (!ed || !D) return "";
        var gfx = [];
        parts.forEach(function (p) { if (p && p.group === "graphic-type") gfx.push(p.name); });
        if (gfx.length) out.push("Graphics".localize() + ": " + gfx.join(", "));
        var eng = { parts: parts };
        ALL_TRACKS.forEach(function (t) {
            var idx = ed.tierIndex(eng, t), name = null;
            for (var i = 0; i < D.TRACKS.length; i++) {
                if (D.TRACKS[i].id !== t) continue;
                var tier = D.TRACKS[i].tiers[idx];
                var it = idx > 0 ? trackItem(t, idx) : null;
                name = it ? it.name : tier ? String(tier.name).localize() : null;
            }
            if (name) out.push(TRACK_LABEL[t].localize() + ": " + name);
        });
        return out.join("  ·  ");
    }

    function matLabel(idx) {
        var ed = ED(), m = ed && ed.MATURITY[idx];
        return m ? MAT_LABEL[m.key].localize() : "";
    }

    function offerRow(co, eng, action, i) {
        var right;
        if (owned(co, eng)) right = '<span class="acElOwned">' + esc("Licensed".localize()) + "</span>";
        else if (action === "buy") right = '<button class="acElBuy acElBtn baseButton orangeButton btn-tm-action" data-idx="' + i + '">' + esc("License".localize()) + "</button>";
        else {
            var cur = openReq(co, eng.peer, eng.engineId), rs = cur ? cur.r.st : "";
            if (rs === "pending") right = '<span class="acElOwned">' + esc("Waiting for {0}".localize().format(eng.studio)) + "</span>";
            else if (rs === "ask") right = '<span class="acElOwned">' + esc("{0} asks {1}%. Answer in the notice.".localize().format(eng.studio, Math.round((cur.r.ask || 0) * 100))) + "</span>";
            else right = '<button class="acElReq acElBtn baseButton orangeButton btn-tm-action" data-idx="' + i + '">' + esc("Request licence".localize()) + "</button>";
        }
        return '<div class="acElRow">' +
            '<div class="acElRowHead"><span class="acElName">' + esc(eng.name) + '</span><span class="acElStudio">' + esc(eng.studio) + '</span>' +
            '<span class="acElMat">' + esc(matLabel(eng.mat)) + "</span></div>" +
            '<div class="acElSpec">' + esc(specLine(eng.parts)) + "</div>" +
            '<div class="acElTerms"><span>' + esc("{0} per small game, more for larger ones".localize().format(short(feeSmall({ parts: eng.parts, acLicensed: {} }))) + "  ·  " +
                "{0}% royalty".localize().format(Math.round(eng.pct * 100))) + "</span>" + right + "</div></div>";
    }

    function render() {
        var co = company();
        if (!$dlg || !co) return;
        var s = mpState(co);
        var html = '<div class="acElSummary">' + esc("Royalties paid: {0} cr.  ·  Royalties earned: {1} cr.".localize().format(short(s.paid), short(s.earned))) + "</div>";
        html += '<div class="acElHead">' + esc("Engines for licence".localize()) + '</div><div class="acElList">';
        var list = offers(co), peerList = peerOffers(co);
        list.forEach(function (eng, i) { html += offerRow(co, eng, "buy", i); });
        html += "</div>";
        if (peerList.length) {
            html += '<div class="acElHead">' + esc("From studios in the room".localize()) + '</div><div class="acElList">';
            peerList.forEach(function (eng, i) { html += offerRow(co, eng, "request", i); });
            html += "</div>";
        }
        var soldRows = [];
        var soldRow = function (engine, studio, status, games, earned) {
            soldRows.push('<div class="acElRow acElSoldRow"><div class="acElRowHead"><span class="acElName">' + esc(engine) + '</span><span class="acElStudio">' +
                esc(studio) + '</span></div><div class="acElSpec">' + esc(status + (games !== null ? "  ·  " + "Games: {0}".localize().format(games) : "") + "  ·  " +
                "Earned: {0} cr.".localize().format(short(earned || 0))) + "</div></div>");
        };
        for (var k in s.sold) {
            if (!s.sold.hasOwnProperty(k)) continue;
            var sd = s.sold[k], r = rivalById(k);
            soldRow(sd.name, r ? r.name : k, sd.over ? "No longer in use".localize() : "{0}% royalty".localize().format(Math.round((sd.pct || 0) * 100)), sd.games || 0, sd.earned);
        }
        for (var b in s.booked) {
            if (!s.booked.hasOwnProperty(b) || !(s.booked[b].a > 0)) continue;
            soldRow(s.booked[b].en, s.booked[b].pn, "Studio in the room".localize(), null, s.booked[b].a);
        }
        if (soldRows.length) html += '<div class="acElHead">' + esc("Licensed to other studios".localize()) + '</div><div class="acElList acElSold">' + soldRows.join("") + "</div>";
        html += '<div class="acElHint">' + esc("A licensed engine is ready to use and already mature, but it cannot be rebuilt. Every game made with it pays the fee and a share of what it earns.".localize()) + "</div>";
        html += '<div class="acElHint">' + esc("With the SDK add-on in Tools, other studios may ask to license your engine.".localize()) + "</div>";
        $dlg.find(".acElBody").html(html);
        $dlg.find(".acElBuy").on("click", function () {
            var eng = list[Number($(this).attr("data-idx"))];
            if (!eng) return;
            try { buy(co, eng); } catch (e) {}
            try { Sound.click(); } catch (e2) {}
            render();
        });
        $dlg.find(".acElReq").on("click", function () {
            var eng = peerList[Number($(this).attr("data-idx"))];
            if (!eng) return;
            var why = requestPeer(eng.peer, eng.engineId);
            try { Sound.click(); } catch (e3) {}
            render();
            if (why) $dlg.find(".acElSummary").text(why);
        });
    }

    function show() {
        var co = company();
        if (!co || $dlg) return;
        if (ED()) { try { ED().build(); } catch (e0) {} }
        $dlg = $('<div id="acEngineLicencesWindow" class="windowBorder" style="display:none"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + esc("Engine licences".localize()) + "</div>");
        $dlg.append('<div class="acElBody"></div>');
        $("body").append($dlg);
        render();
        try { GameManager.pause(true); } catch (e) {}
        $dlg.gdDialog({ popout: true, close: true, zIndex: 7400, onClose: function () {
            if ($dlg) $dlg.remove();
            $dlg = null;
            try { GameManager.resume(true); } catch (e2) {}
        } });
        try { if (A.applyUiScaleToDialog) A.applyUiScaleToDialog($dlg); } catch (eU) {}
    }
    window.acShowEngineLicences = show;

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        try { GDT.addEvent(saleEvent); } catch (e) {}
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { installGuards(); installMp(); });
        // The game fires weekProceeded with { company }, not the company.
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function (ev) { onWeek(ev && ev.company); });
        GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, onRelease);
        GDT.on(GDT.eventKeys.saves.loaded, function () { try { fixNames(company()); } catch (e) {} });
    }

    A.engineLicences = {
        VENDOR: VENDOR, STYLE: STYLE, FEE: FEE, SELL: SELL, SELL_ID: SELL_ID, ENGINE_NAMES: ENGINE_NAMES,
        studioEngine: studioEngine, rivalSource: rivalSource, vendorSource: vendorSource,
        offers: offers, owned: owned, buy: buy, strength: strength, fixNames: fixNames,
        feeFor: feeFor, feeSmall: feeSmall, stamp: stamp, royalties: royalties,
        armSale: armSale, saleEvent: saleEvent, rivalEntry: rivalEntry, onRivalRelease: onRivalRelease,
        onWeek: onWeek, withOwnEngines: withOwnEngines, installGuards: installGuards, state: function () { var co = company(); return co ? st(co) : null; },
        PEER: PEER, MP_SOURCE: MP_SOURCE, mpPart: mpPart, peerOffers: peerOffers, requestPeer: requestPeer, mpTick: mpTick, onPeerChoice: onPeerChoice,
        show: show
    };
})();
