// ******************************************************************************************
// FILE: engineDesignFit.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Fit between a game and its design options (rules in engineDesignData.js).
//
// Three kinds of rule per topic, genre, size, audience and era:
//   expected   missing it costs 0.1 (small) or 0.2 (medium and larger),
//              at most 0.4 per game; counts only when the option can be
//              made: unlocked, its technology researched (even if the
//              chosen engine lacks it) and possible on the platforms; a
//              higher option of the same family meets it
//   especially fitting   +0.1, at most +0.3
//   out of place         -0.1, at most -0.2
// The delta goes onto game.score after the game rates it (as Tech Match
// does) and onto game.flags.acFit; reviewInsights.js names the biggest
// cause in a review line.
//
// Learning follows the game's own hints for the focus areas: a game report
// teaches one unknown rule for that kind of game (a missed expected option
// first, with a 10 % chance of a second), and a review that names a rule
// (reviewInsights.js) teaches that rule. What is learned is kept
// in company.knowledge.acFit and in the player's knowledge between games,
// and shown in the stage lists as +++, ++ or --- while hints are on.
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};
    function ED() { return A.engineDesign; }
    function D() { return A.engineDesignData; }

    var CAP = { expPer: { small: 0.1, other: 0.2 }, expMax: -0.4, egg: 0.1, eggMax: 0.3, mis: -0.1, misMax: -0.2 };

    function genreId(g) { return g && (g.id || g.name); }

    function atOrAfter(co, date) {
        var ed = ED();
        return ed ? ed.atOrAfter(co, date) : false;
    }

    // Every rule that applies to a game: {key, kind, ref, scope}.
    function rulesFor(game, co) {
        var d = D(), out = [];
        if (!d || !game) return out;
        var add = function (scope, block) {
            if (!block) return;
            ["exp", "egg", "mis"].forEach(function (kind) {
                (block[kind] || []).forEach(function (ref) { out.push({ key: scope + "|" + kind + "|" + ref, kind: kind, ref: ref, scope: scope }); });
            });
        };
        if (game.topic) add("t:" + game.topic.id, d.FIT_TOPICS[game.topic.id]);
        var genres = [genreId(game.genre), genreId(game.secondGenre)].filter(function (x) { return x; });
        genres.forEach(function (g) { add("g:" + g, d.FIT_GENRES[g]); });
        if (game.gameSize && game.gameSize !== "small" && genres.some(function (g) { return d.FIT_SAVE_GENRES.indexOf(g) >= 0; })) {
            add("s:long", { exp: ["saveSystem"] });
        }
        if ((game.gameSize === "large" || game.gameSize === "aaa") && atOrAfter(co, d.DATES.x360)) add("s:big", { exp: ["achievements"] });
        if (game.targetAudience === "young") add("a:young", { egg: ["cartoonOrPixel"] });
        if (atOrAfter(co, d.FIT_FMV_UNTIL)) add("e:late", { mis: ["fmv"] });
        var pc = A.platformCaps;
        if (pc && typeof pc.gameRules === "function") {
            try { pc.gameRules(game).forEach(function (r) { add(r.scope, r.block); }); } catch (e) {}
        }
        return out;
    }

    function inFamilyAbove(game, item) {
        if (!item || !item.acFamily || !game.features) return false;
        for (var i = 0; i < game.features.length; i++) {
            var f = game.features[i];
            if (f && f !== item && f.acFamily === item.acFamily && (f.v || 0) > (item.v || 0)) return true;
        }
        return false;
    }

    // loose: a higher option of the same family counts too. Only an
    // expected rule is met that way; an especially fitting or out of place
    // option is that option itself.
    function has(game, ref, loose) {
        var ed = ED(), d = D();
        if (!ed || !game) return false;
        if (ref.indexOf("tier:") === 0) return ed.engineHas(game.engine, ref.slice(5));
        if (ref === "gfx:text") return ed.gfxOf(game).dim === "text";
        if (d.FIT_GROUPS[ref]) return d.FIT_GROUPS[ref].some(function (k) { return has(game, k, loose); });
        var it = ed.item(ref);
        if (!it || !game.features) return false;
        return game.features.indexOf(it) >= 0 || (!!loose && inFamilyAbove(game, it));
    }

    // An engine holding every step and add-on the studio has researched.
    function researchedEngine(co) {
        var parts = [];
        var rc = (co && co.researchCompleted) || [];
        var ed = ED();
        for (var i = 0; i < rc.length; i++) if (rc[i] && (ed.isTier(rc[i]) || ed.isAddon(rc[i]))) parts.push(rc[i]);
        return { id: "researched", parts: parts };
    }

    function possible(co, game, ref) {
        var ed = ED(), d = D();
        if (ref.indexOf("tier:") === 0 || ref === "gfx:text") return true;
        if (d.FIT_GROUPS[ref]) return d.FIT_GROUPS[ref].some(function (k) { return possible(co, game, k); });
        var it = ed.item(ref);
        if (!it || !co || co.researchCompleted.indexOf(it) < 0) return false;
        return ed.missing(it, game, researchedEngine(co)).length === 0;
    }

    function evaluate(game, co) {
        var res = { exp: [], egg: [], mis: [], d: 0 };
        if (!game || !co) return res;
        var rules = rulesFor(game, co);
        for (var i = 0; i < rules.length; i++) {
            var r = rules[i];
            if (r.kind === "exp") { if (possible(co, game, r.ref) && !has(game, r.ref, true)) res.exp.push(r); }
            else if (has(game, r.ref)) res[r.kind].push(r);
        }
        var per = game.gameSize === "small" ? CAP.expPer.small : CAP.expPer.other;
        res.dExp = Math.max(CAP.expMax, -per * res.exp.length);
        res.dEgg = Math.min(CAP.eggMax, CAP.egg * res.egg.length);
        res.dMis = Math.max(CAP.misMax, CAP.mis * res.mis.length);
        res.d = res.dExp + res.dEgg + res.dMis;
        return res;
    }

    // ── Knowledge ─────────────────────────────────────────────────────────────
    function playerKnowledge() {
        try {
            var o = {};
            Knowledge.usePlayerKnowledge(o);
            return o.knowledge || null;
        } catch (e) { return null; }
    }

    function knownList(store) {
        if (!store) return null;
        if (!store.acFit) store.acFit = [];
        return store.acFit;
    }

    function isKnown(co, key) {
        var l = co && co.knowledge ? co.knowledge.acFit : null;
        return !!(l && l.indexOf(key) >= 0);
    }

    function learn(co, key) {
        if (!co || !co.knowledge) return false;
        var mine = knownList(co.knowledge);
        if (mine.indexOf(key) >= 0) return false;
        mine.push(key);
        var pk = knownList(playerKnowledge());
        if (pk && pk !== mine && pk.indexOf(key) < 0) pk.push(key);
        return true;
    }

    function savePlayer() {
        try { Knowledge.savePlayerKnowledge(); } catch (e) {}
    }

    // mid: the group's form inside a sentence. Option and step names are
    // labels and stay as they are.
    function refName(ref, mid) {
        var ed = ED(), d = D();
        if (d.FIT_GROUPS[ref]) return ((mid && d.FIT_GROUP_MID && d.FIT_GROUP_MID[ref]) || d.FIT_GROUP_NAME[ref]).localize();
        if (ref === "gfx:text") { var t = Research.getAllItems().filter(function (x) { return x.id === "Text Based"; })[0]; return t ? t.name : "Text"; }
        if (ref.indexOf("tier:") === 0) { var ti = ed.item(ref.slice(5)); return ti ? ti.name : ref; }
        var it = ed.item(ref);
        return it ? it.name : ref;
    }

    var WEIGHT_WORD = { exp: 1, egg: 0.9, mis: 0.6 };
    function reportLine(rule) {
        return "{0} seems to be {1} for this type of game.".localize().format(refName(rule.ref),
            Knowledge.getMissionWeightingDisplayText(WEIGHT_WORD[rule.kind], true));
    }

    // ── Hints in the stage lists ──────────────────────────────────────────────
    var HINT = { exp: "+++", egg: "++", mis: "---" };
    var HINT_TIP = {
        exp: "Expected in this kind of game: leaving it out costs in reviews.",
        egg: "Fits this kind of game especially well.",
        mis: "Out of place in this kind of game."
    };

    // The learned rule that covers a design option in the game, if any.
    function hintFor(item, game, co) {
        if (!item || !item.acDesign || !co) return null;
        try { if (!GameManager.areHintsEnabled()) return null; } catch (e) {}
        var d = D(), rules = rulesFor(game, co);
        for (var i = 0; i < rules.length; i++) {
            var r = rules[i];
            var covers = r.ref === item.acDesign || (d.FIT_GROUPS[r.ref] && d.FIT_GROUPS[r.ref].indexOf(item.acDesign) >= 0);
            if (covers && isKnown(co, r.key)) return { text: HINT[r.kind], tip: HINT_TIP[r.kind].localize(), kind: r.kind };
        }
        return null;
    }

    // ── Hooks ─────────────────────────────────────────────────────────────────
    function installRate() {
        if (typeof Reviews === "undefined" || !A.patch) return;
        A.patch(Reviews, "rateGame", function (original, co) {
            // Cleared first, so a patch running inside this one (the
            // brackets fix in code_after.js) never reads an earlier rating's
            // delta as part of this score.
            try { if (co && co.currentGame && co.currentGame.flags) delete co.currentGame.flags.acFit; } catch (e0) {}
            var reviews = original(co);
            try {
                var ed = ED(), game = co && co.currentGame;
                if (!ed || !game || !ed.edActive(game) || (game.flags && game.flags.isExtensionPack)) return reviews;
                var res = evaluate(game, co);
                // d is what the score really moved: the 1-10 clamp can eat
                // part of the delta, and reviewInsights.js and the brackets
                // fix subtract d to get the score before the fit.
                var moved = 0;
                if (res.d && typeof game.score === "number" && !isNaN(game.score)) {
                    var before = game.score;
                    game.score = Math.min(10, Math.max(1, before + res.d));
                    moved = game.score - before;
                }
                game.flags.acFit = {
                    d: Math.round(moved * 100) / 100,
                    exp: res.exp.map(function (r) { return r.key; }),
                    egg: res.egg.map(function (r) { return r.key; }),
                    mis: res.mis.map(function (r) { return r.key; }),
                    dExp: res.dExp, dEgg: res.dEgg, dMis: res.dMis
                };
            } catch (e) {}
            return reviews;
        }, "acFit");
    }

    function installReport() {
        if (typeof UI === "undefined" || typeof UI.showPostMortemComplete !== "function" || UI.showPostMortemComplete._acFit) return;
        var orig = UI.showPostMortemComplete;
        var w = function (notification) {
            var co = GameManager.company, g = null, from = co && co.notifications ? co.notifications.length : 0;
            try { g = co && notification ? co.getGameById(notification.text) : null; } catch (e0) {}
            var res = orig.apply(this, arguments);
            try { teach(co, g, from); } catch (e) {}
            return res;
        };
        w._acFit = true;
        UI.showPostMortemComplete = w;
    }

    // A rule is learned only where the player is told: the report's line
    // or a review that names it. Without the report on screen nothing is
    // learned, so the next report of the game can still teach.
    function teach(co, g, from) {
        var ed = ED(), ri = A.reviewInsights;
        if (!ed || !g || !g.flags || !g.flags.acFit || g.flags.acFitTaught || !ri || !ri.findReport) return;
        var n = ri.findReport(co, g, from);
        if (!n) return;
        g.flags.acFitTaught = true;
        var rules = rulesFor(g, co).filter(function (r) { return !isKnown(co, r.key); });
        if (!rules.length) return;
        var pick = [];
        var missed = rules.filter(function (r) { return g.flags.acFit.exp.indexOf(r.key) >= 0; });
        pick.push(missed.length ? missed[0] : rules[Math.floor(co.getRandom() * rules.length)]);
        var rest = rules.filter(function (r) { return pick.indexOf(r) < 0; });
        if (rest.length && co.getRandom() < ACM.luck.good(0.1, co)) pick.push(rest[Math.floor(co.getRandom() * rest.length)]);
        var lines = [];
        pick.forEach(function (r) { if (learn(co, r.key)) lines.push(reportLine(r)); });
        if (!lines.length) return;
        savePlayer();
        ri.appendNumbered(n, lines);
    }

    // reviewInsights.js calls this when a review line names a fit rule.
    function reviewNamed(co, key) {
        if (!key || !co) return false;
        if (!learn(co, String(key))) return false;
        savePlayer();
        return true;
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        installRate();
        GDT.on(GDT.eventKeys.mod.allLoaded, installReport);
    }

    A.engineDesignFit = {
        CAP: CAP,
        rulesFor: rulesFor,
        has: has,
        possible: possible,
        evaluate: evaluate,
        isKnown: isKnown,
        learn: learn,
        hintFor: hintFor,
        refName: refName,
        reportLine: reportLine,
        teach: teach,
        reviewNamed: reviewNamed
    };
})();
