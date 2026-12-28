// ******************************************************************************************
// FILE: reviewInsights.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Reviews and game reports that say more often why a game scored what it did.
//
// The scores look random or unexplained to many players, but the score follows
// fixed rules: vanilla's Reviews.rateGame divides the game's quality by a bar
// set by the studio's best game so far, and the quality depends on the
// design/technology balance for the genre, the focus areas, the topic and
// genre combination, platform and audience fit, bugs, repeats, sequels, the
// engine, trends and the hardware spread of a multi-platform release; size
// caps and three hidden pulls act on scores of 9 or more. Vanilla's reviewers
// name a reason only now and then (each picks a specific line with 20 %
// probability, and only in one direction).
//
// When a game is reviewed this file replays the same arithmetic (the closure-
// local parts of codeNw.js are copied, the global helpers are called), keeps
// the result on the game as game.flags.acWhy, and uses it twice, without new
// windows, buttons or notifications:
//   - one reviewer sometimes names the biggest reason (vanilla's own line
//     where one exists, so the game's translations apply);
//   - the game report adds a line about the focus areas and sometimes one or
//     two lessons after vanilla's own insights, continuing their numbering.
// The wrapper is installed at mod.allLoaded, outside every other rateGame
// patch, so it reads the bar before vanilla moves it and sees the final score.

(function () {
    "use strict";
    var ACM = window.ACM = window.ACM || {};

    var SHOW_NEG_MIN = 0.4;      // smallest loss (score points) worth a review line
    // A design-fit rule moves the score by 0.1 to 0.4, so one rule is
    // enough for its line; bigger causes still come first. The rule a line
    // names is the one the player learns (engineDesignFit.js).
    var FIT_LINE_MIN = 0.1;
    var FIT_RULE = { fitMissing: "exp", fitEgg: "egg", fitOdd: "mis" };
    var REPORT_FIRST = 0.6;      // smallest loss for a report lesson
    var REPORT_SECOND = 0.8;     // smallest loss for a second lesson
    var REPORT_SECOND_CHANCE = 0.5;
    var REPORT_REPEAT_GAP = 2;   // reports before the same lesson can come back

    // ── Review lines added by the mod (vanilla's own lines are reused where
    // one says the same thing) ──
    var LINES = {
        pointsBest: ["After {0}, we expected more.", "Solid, but it does not top {0}.", "Good, but not the step up from {0} we hoped for."],
        pointsThin: ["Competent, but thin.", "Needs more substance."],
        focusThin: ["The team's focus is spread too thin."],
        comboOdd: ["{0} and {1} do not quite fit together."],
        audienceOdd: ["{0} is a hard sell for {1} audiences."],
        engineSame: ["Runs on the same engine as {0}, and it shows."],
        engineBetter: ["A clear technical step up from {0}."],
        spread: ["The {0} version holds the others back."],
        // Only a trend that helps gets a line: a game that does not ride the
        // current trend is not worse for it, so that is no reason to name.
        trendUp: ["Arrives at just the right time."],
        platAud: ["{0} is the wrong place for {1} games."],
        capExperts: ["A game this size needs specialists behind it."],
        pullStandout: ["Very good, but nothing about it stands out."],
        pullNewTeam: ["The team still feels new to each other."],
        pullEarly: ["A promising start from a young studio."],
        raised: ["Even better than {0}."]
    };

    // ── Game report lessons ──
    var TIPS = {
        pointsBest: "Critics now measure our games against {0}, our best game so far. Scoring that high again takes more design and technology points than {0} had.",
        pointsThin: "{0} was short on design and technology points. Stronger staff, training or a better engine would raise them.",
        balanceDesign: "{0} games need more design than {1} had.",
        balanceTech: "{0} games need more technology than {1} had.",
        focus: "None of the areas that matter most for {0} games got much of our development time.",
        focusMissing: "{0} matters for {1} games, and we spent little time on it.",
        focusOdd: "{0} does little for {1} games. That time was better spent elsewhere.",
        focusGood: "Our focus on {0} suited this {1} game.",
        bugs: "Bugs cost {0} a lot. Letting the bug fixing finish before release would have helped.",
        spread: "Releasing on {0} and {1} together held {2} back: the weakest hardware sets the level.",
        platAud: "{0} players are the wrong audience for {1} games.",
        sequel: "Sequels released soon after the original score lower. Players want some time between them.",
        engine: "A sequel is expected to run on a better engine than the original.",
        capTech: "Large and AAA games need the newest graphics technology to reach the top scores.",
        capExperts: "AAA games also need specialists in the areas their genre values.",
        pullStandout: "{0} came close to a hit. A score of 9 or more needs something that stands out, like a great balance between design and technology or a strong focus on what the genre values.",
        pullEarly: "Critics hold back their highest scores for new studios. They come easier after our first hits."
    };

    function num(x) { return typeof x === "number" && isFinite(x) ? x : 0; }
    function clamp10(x) { return Math.min(10, Math.max(1, x)); }
    // The game's own Simplified Chinese table writes some placeholders with
    // full-width braces (｛0｝), which format() never fills in; they are
    // turned back into {0} before a line is filled.
    function L(s) {
        var t;
        try { t = s.localize(); } catch (e) { t = s; }
        return String(t).replace(/｛(\d+)｝/g, "{$1}");
    }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
    function round2(x) { return Math.round(x * 100) / 100; }

    function missionName(id) {
        try { var m = Missions.getMissionWithId(id); return m ? m.name : id; } catch (e) { return id; }
    }
    function genreNames(g) {
        var v = g.genre ? g.genre.name : "";
        if (g.secondGenre) v += "-" + g.secondGenre.name;
        return v;
    }
    function genreDisplay(g) {
        try { return g.getGenreDisplayName(); } catch (e) { return genreNames(g); }
    }
    function audienceLabel(a) {
        try { return General.getAudienceLabel(a); } catch (e) { return a; }
    }
    function gameById(co, id) {
        try { return id ? co.getGameById(id) : null; } catch (e) { return null; }
    }

    // Replica of the closure-local expectation bar a(company) in vanilla's
    // Reviews IIFE: 20 until a hit, then the best quality so far plus 1.15,
    // 1.2 or 1.1 times the last increase (year 6 or before, years 7-23,
    // later), ramped in over 6 + 9 x the duration factor of the hit's size.
    function barFor(co) {
        if (!co.lastTopScore) return 20;
        var y = co.getCurrentDate().year;
        var f = y <= 6 ? 1.15 : (y > 23 ? 1.1 : 1.2);
        var prev = co.previousTopScore ? co.previousTopScore : 20;
        var target = Math.floor(co.lastTopScore + co.lastTopScoreIncrease * f);
        var ramp = 6 + 9 * General.getGameSizeDurationFactor(co.lastTopScoreGameSize);
        if (!co.lastTopScoreWeek || co.currentWeek >= co.lastTopScoreWeek + ramp) return target;
        return Math.floor(prev + (target - prev) * (co.currentWeek - co.lastTopScoreWeek) / ramp);
    }

    // The game that set the current bar: the latest one that raised it
    // (stamped here, or vanilla's topScore flag on older games). A later
    // reset of the bar after three weak games means no game sets it.
    function bestGame(co) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) {
            var f = log[i] && log[i].flags;
            if (!f) continue;
            if (f.topScoreDecreased) return null;
            if (f.acSetBar || f.topScore) return log[i];
        }
        return null;
    }

    function snapshot(co) {
        var best = bestGame(co);
        return {
            bar: barFor(co),
            lastTop: num(co.lastTopScore),
            achievements: num(co.topScoreAchievements),
            year: co.getCurrentDate().year,
            bestTitle: best ? best.title : "",
            bestId: best ? best.id : ""
        };
    }

    // Replays vanilla's rateGame up to the 1-10 score (before the low-score
    // rescue, the size cap and the pulls on 9+), then estimates how many
    // score points each factor added or cost.
    function analyse(co, g, pre) {
        var flags = g.flags || {};
        var mmo = flags.mmo ? 2 : 1;
        var des = num(g.designPoints), tec = num(g.technologyPoints);
        var parts = {}, s = 0;
        var add = function (k, v) { s += v; parts[k] = (parts[k] || 0) + v; };
        var why = { v: 1, need: "", bal: 0, good: [], odd: [], miss: [], weak: "", strong: "", pa: "", pull: "", cap: "", neg: [], pos: [] };

        if (des + tec >= 30) {
            var gr = GameGenre.getGoldenRatio(g.genre, g.secondGenre);
            var rr = des * gr - tec;
            var pct = tec > des ? Math.abs(rr / tec * 100) : Math.abs(rr / des * 100);
            why.need = rr < 0 ? "design" : "tech";
            why.bal = Math.round(pct);
            if (pct <= 25) add("balance", 0.1);
            else if (pct > 50) add("balance", -0.1);
        }

        var share = function (f) {
            return f.duration / General.getGameSizeDurationFactor(g.gameSize) / General.getMultiPlatformDurationFactor(g) / (3 * Missions.BASE_DURATION);
        };
        var weight = function (f) { return Missions.getGenreWeighting(f, g); };
        var ms = (g.featureLog || []).filter(function (f) { return f && f.missionType === "mission"; });
        var good = ms.filter(function (f) { return weight(f) >= 0.9 && share(f) >= 0.4; });
        if (good.length >= 2) add("focus", 0.2); else if (good.length === 1) add("focus", 0.1); else add("focus", -0.15 * mmo);
        var odd = ms.filter(function (f) { return weight(f) < 0.8 && share(f) >= 0.4; });
        if (odd.length === 2) add("focusOdd", -0.2 * mmo); else if (odd.length === 1) add("focusOdd", -0.1 * mmo);
        var missing = ms.filter(function (f) { return weight(f) >= 0.9 && share(f) <= 0.2; });
        for (var mi = 0; mi < missing.length; mi++) add("focusMissing", -0.15 * mmo);
        why.good = good.map(function (f) { return f.id; });
        why.odd = odd.map(function (f) { return f.id; });
        why.miss = missing.map(function (f) { return f.id; });

        var l = (des + tec) / 2 / General.getGameSizePointsFactor(g);
        var combo = GameGenre.getGenreWeighting(g.topic.genreWeightings, g.genre, g.secondGenre);
        if (flags.sameGenreTopic) add("repeat", -0.4);
        var plat = Platforms.getGenreWeighting(g.platforms, g.genre, g.secondGenre);
        var aud = General.getAudienceWeighting(g.topic.audienceWeightings, g.targetAudience);
        if (flags.sequelsTooClose) add("sequel", -0.4);
        if (flags.usesSameEngineAsSequel && !flags.isExtensionPack) add("engine", -0.1);
        else if (flags.hasBetterEngineThanSequel) add("engine", 0.2);
        if (flags.mmo && combo < 1) add("mmoCombo", -0.15);

        var bugs = 1;
        if (g.bugs > 0) {
            var td = tec + des;
            var ratio = td > 0 ? Math.min(100, Math.max(0, 100 / td * g.bugs)) : 100;
            bugs = 1 - 0.8 * ratio / 100;
        }

        var spread = 1;
        if (g.platforms.length > 1) {
            var hi = g.platforms[0].techLevel;
            if (g.platforms[0].id === "PC") hi = g.platforms[1].techLevel;
            var lo = hi, hiP = null, loP = null;
            for (var pi = 0; pi < g.platforms.length; pi++) {
                var p = g.platforms[pi];
                if (!p || p.id === "PC") continue;
                if (hiP === null || p.techLevel > hiP.techLevel) hiP = p;
                if (loP === null || p.techLevel < loP.techLevel) loP = p;
                if (pi >= 1) { hi = Math.max(hi, p.techLevel); lo = Math.min(lo, p.techLevel); }
            }
            spread = 1 - (hi - lo) / 20;
            if (hiP && loP && hiP !== loP) { why.strong = hiP.name; why.weak = loP.name; }
        }

        var trend = typeof flags.trendModifier === "number" && isFinite(flags.trendModifier) ? flags.trendModifier : 1;

        l = (l + l * s) * plat;
        l *= aud;
        l *= bugs;
        l *= spread;
        l *= trend;
        var bar = pre.bar;
        var z = l / bar, zNoComp = z, compressed = false, platAud = 1;
        if (z >= 0.6 && (aud <= 0.7 || combo <= 0.7)) { z = 0.6 + (z - 0.6) / 2; compressed = true; }
        // Vanilla tests the normalized weighting (raw 0.7 or less) and then
        // multiplies by the raw one.
        if (z > 0.7) {
            for (var ai = 0; ai < g.platforms.length; ai++) {
                var pa = g.platforms[ai];
                if (Platforms.getPlatformsAudienceWeighting(pa.audienceWeightings, g.targetAudience) > 0.8) continue;
                var wa = Platforms.getPlatformsAudienceWeighting(pa.audienceWeightings, g.targetAudience, true);
                l *= wa; z = l / bar; zNoComp = z; compressed = false;
                platAud = wa; why.pa = pa.name;
                break;
            }
        }
        var zr = 10 * z;
        why.q = round2(l);
        why.bar = round2(bar);
        why.zr = round2(zr);

        // Score points each factor added (+) or cost (-) on the 1-10 scale.
        var impacts = {};
        var put = function (k, v) { if (v) impacts[k] = (impacts[k] || 0) + v; };
        var here = clamp10(zr);
        var withoutPart = function (k) { return here - clamp10(zr * (1 + s - parts[k]) / (1 + s)); };
        var withoutMult = function (m) { return m > 0 ? here - clamp10(zr / m) : 0; };
        for (var k in parts) if (parts.hasOwnProperty(k) && parts[k]) put(k, withoutPart(k));
        put("platform", withoutMult(plat));
        put("audience", withoutMult(aud));
        put("bugs", withoutMult(bugs));
        put("spread", withoutMult(spread));
        put("trend", withoutMult(trend));
        put("platAud", withoutMult(platAud));
        if (compressed) put(combo <= 0.7 ? "combo" : "audience", here - clamp10(10 * zNoComp));

        // What the score would be without the costs: the rest of the gap to
        // 10 is points the game lacked against the bar.
        var sNeg = 0;
        for (var kp in parts) if (parts.hasOwnProperty(kp) && parts[kp] < 0) sNeg += parts[kp];
        var zIdeal = zr * (1 + s - sNeg) / (1 + s);
        var mults = [plat, aud, bugs, spread, trend, platAud];
        for (var mj = 0; mj < mults.length; mj++) if (mults[mj] > 0 && mults[mj] < 1) zIdeal /= mults[mj];
        if (compressed) zIdeal *= zNoComp / z;
        var shortfall = 10 - clamp10(zIdeal);
        if (shortfall >= 1) put(pre.bestTitle ? "pointsBest" : "pointsThin", -shortfall);

        // Size cap (vanilla's closure-local f, shared with code_after.js).
        var u = 1;
        try { if (typeof ACM.replicaScoreCap === "function") u = ACM.replicaScoreCap(co, g) / 10; } catch (eU) {}
        if (!(u > 0 && u <= 1)) u = 1;
        var zCap = here * u;
        if (u < 1 && zCap < here) {
            put("cap", zCap - here);
            var tl = flags.techLevel;
            why.cap = g.gameSize === "aaa" && typeof tl === "number" && tl >= 5 ? "experts" : "tech";
        }

        // Pulls on 9+: the final score, without the mod's own additions,
        // fell short of what the rules gave.
        var fit = flags.acFit || null;
        var vanillaScore = num(g.score) - num(flags.techMatchDelta) - num(flags.lessCompetitionBoost) - (fit ? num(fit.d) : 0);
        if (flags.scoreWithoutBrackets === undefined && zCap >= 9 && vanillaScore < zCap - 0.25) {
            if (pre.achievements < 2 && pre.year < 4) why.pull = "early";
            else if (flags.newStaffIds && flags.newStaffIds.length) why.pull = "newTeam";
            else if (s < 0.1) why.pull = "standout";
            if (why.pull) put("pull", vanillaScore - zCap);
        }

        // Fit of the design options (engineDesignFit.js), already on the
        // 1-10 scale.
        if (fit) {
            put("fitMissing", num(fit.dExp));
            put("fitEgg", num(fit.dEgg));
            put("fitOdd", num(fit.dMis));
            why.fit = { exp: fit.exp.slice(0, 1), egg: fit.egg.slice(0, 1), mis: fit.mis.slice(0, 1) };
        }

        for (var key in impacts) {
            if (!impacts.hasOwnProperty(key)) continue;
            var v = round2(impacts[key]);
            if (v <= -0.05) why.neg.push([key, v]);
            else if (v >= 0.05) why.pos.push([key, v]);
        }
        why.neg.sort(function (a, b) { return a[1] - b[1]; });
        why.pos.sort(function (a, b) { return b[1] - a[1]; });
        why.neg = why.neg.slice(0, 5);
        why.pos = why.pos.slice(0, 4);
        why.s = round2(num(g.score));
        why.best = pre.bestTitle;
        return why;
    }

    // ── Review line ──
    function sequelSource(co, g) {
        var src = gameById(co, g.sequelTo);
        return src ? src.title : "";
    }
    function platformByGenre(g, worst) {
        var best = null, bestW = 0;
        for (var i = 0; i < g.platforms.length; i++) {
            var p = g.platforms[i];
            var w = Platforms.getNormGenreWeighting(p.genreWeightings, g.genre, g.secondGenre);
            if (best === null || (worst ? w < bestW : w > bestW)) { best = p; bestW = w; }
        }
        return best ? best.name : "";
    }
    function lineFor(co, g, why, key, positive) {
        var f = g.flags || {};
        switch (key) {
            case "pointsBest": return why.best ? L(pick(LINES.pointsBest)).format(why.best) : null;
            case "pointsThin": return L(pick(LINES.pointsThin));
            case "balance":
                if (positive) return L("They achieved a great balance between technology and design.");
                return why.need === "design" ? L("They should focus more on design.") : L("They should focus more on technology.");
            case "focus":
                if (positive && why.good.length) return L("Their focus on {0} served this game very well.").format(missionName(pick(why.good)));
                return positive ? null : L(pick(LINES.focusThin));
            case "focusOdd": return why.odd.length ? L("Their focus on {0} is a bit odd.").format(missionName(why.odd[0])) : null;
            case "focusMissing": return why.miss.length ? L("They shouldn't forget about {0}.").format(missionName(pick(why.miss))) : null;
            case "combo":
                var cw = GameGenre.getGenreWeighting(g.topic.genreWeightings, g.genre, g.secondGenre);
                return (cw <= 0.6 ? L("{0} and {1} is a terrible combination.") : L(pick(LINES.comboOdd))).format(g.topic.name, genreDisplay(g));
            case "audience":
                var aw = General.getAudienceWeighting(g.topic.audienceWeightings, g.targetAudience);
                return (aw <= 0.6 ? L("{0} is a horrible topic for {1} audiences.") : L(pick(LINES.audienceOdd))).format(g.topic.name, audienceLabel(g.targetAudience));
            case "repeat": return L("Another {0}/{1} game?").format(genreNames(g), g.topic.name);
            case "platform":
                return positive ? L("{0} games work well on {1}.").format(genreNames(g), platformByGenre(g, false))
                                : L("{0} games don't work well on {1}.").format(genreNames(g), platformByGenre(g, true));
            case "sequel":
                if (f.isExtensionPack) return L("Already a expansion pack?");
                var src = sequelSource(co, g);
                return src ? L("Didn't we just play {0} recently?").format(src) : null;
            case "engine":
                var src2 = sequelSource(co, g);
                if (!src2) return null;
                return L(pick(positive ? LINES.engineBetter : LINES.engineSame)).format(src2);
            case "bugs":
                var b = 1 - 0.8 * Math.min(100, Math.max(0, 100 / Math.max(1, num(g.technologyPoints) + num(g.designPoints)) * num(g.bugs))) / 100;
                return b <= 0.6 ? L("Riddled with bugs.") : L("Too many bugs.");
            case "spread": return why.weak ? L(pick(LINES.spread)).format(why.weak) : null;
            case "trend": return positive ? L(pick(LINES.trendUp)) : null;
            case "platAud": return why.pa ? L(pick(LINES.platAud)).format(why.pa, audienceLabel(g.targetAudience)) : null;
            case "cap": return why.cap === "experts" ? L(pick(LINES.capExperts)) : L("Technology is not state of the art.");
            case "pull":
                if (why.pull === "standout") return L(pick(LINES.pullStandout));
                if (why.pull === "newTeam") return L(pick(LINES.pullNewTeam));
                if (why.pull === "early") return L(pick(LINES.pullEarly));
                return null;
            case "raised": return why.prevBest ? L(pick(LINES.raised)).format(why.prevBest) : null;
            case "fitMissing": return fitLine(g, why.fit && why.fit.exp[0]);
            case "fitEgg": return fitLine(g, why.fit && why.fit.egg[0]);
            case "fitOdd": return fitLine(g, why.fit && why.fit.mis[0]);
        }
        return null;
    }

    // A fit rule's line: "scope|kind|ref" (engineDesignFit.js). The genre
    // is the rule's own, not the game's two. The "an" keys carry the same
    // translations as the "a" keys; only English needs the second article.
    function fitLine(g, key) {
        var F = ACM.engineDesignFit;
        if (!key || !F) return null;
        var p = String(key).split("|"), scope = p[0], kind = p[1], ref = p.slice(2).join("|");
        var name = F.refName(ref);
        // A platform rule (platformCaps.js: every platform of the game is
        // touch-only or a VR headset) names the game's platform.
        var plat = g.platforms && g.platforms[0];
        var what = scope.indexOf("t:") === 0 ? (g.topic ? g.topic.name : "") :
            scope.indexOf("g:") === 0 ? ruleGenreName(g, scope.slice(2)) :
            scope.indexOf("p:") === 0 ? (plat && plat.name ? String(plat.name) : "") : "";
        var an = /^([aeiou]|RPG|MMO|HTC)/i.test(what);
        if (kind === "exp") {
            var mid = F.refName(ref, true);
            return what ? L(an ? "An {0} game without {1}?" : "A {0} game without {1}?").format(what, mid) : L("A game this size without {0}?").format(mid);
        }
        if (kind === "egg") {
            if (scope === "a:young") return L("{0} suits a game for young players.").format(name);
            return what ? L(an ? "{0} fits an {1} game perfectly." : "{0} fits a {1} game perfectly.").format(name, what) : null;
        }
        if (kind === "mis") {
            if (scope === "e:late") return L("{0}, these days?").format(name);
            return what ? L(an ? "{0} in an {1} game?" : "{0} in a {1} game?").format(name, what) : null;
        }
        return null;
    }
    function ruleGenreName(g, id) {
        var gs = [g.genre, g.secondGenre];
        for (var i = 0; i < gs.length; i++) if (gs[i] && (gs[i].id === id || gs[i].name === id)) return gs[i].name;
        return genreNames(g);
    }

    // One reviewer sometimes names the biggest reason: a cost on most games,
    // praise on good ones. The line goes on the lowest review for a cost and
    // the highest for praise, never on the review Tech Match already wrote.
    // The raised bar is the biggest cost on most mid-scoring games, so its
    // line comes less often, and no reason is named two games in a row (the
    // next one takes its place).
    function previousLine(co) {
        var last = co.gameLog && co.gameLog.length ? co.gameLog[co.gameLog.length - 1] : null;
        return last && last.flags && last.flags.acWhy ? last.flags.acWhy.line || "" : "";
    }
    function addReviewLine(co, g, why, reviews) {
        if (!reviews || !reviews.length) return;
        var score = num(g.score), key = null, positive = false, chance = 0, prev = previousLine(co), line = null;
        // The biggest cost that has a line (a missing trend has none).
        if (score < 8.5) {
            for (var n = 0; n < why.neg.length && !line; n++) {
                if (why.neg[n][1] > -(FIT_RULE[why.neg[n][0]] ? FIT_LINE_MIN : SHOW_NEG_MIN)) continue;
                if (why.neg[n][0] === prev) continue;
                key = why.neg[n][0];
                line = lineFor(co, g, why, key, false);
                chance = key === "pointsBest" || key === "pointsThin" ? 0.35 : Math.min(0.75, 0.35 + 0.15 * Math.abs(why.neg[n][1]));
            }
        }
        if (!line && score >= 7.5) {
            positive = true; chance = 0.3;
            if (why.raised && why.prevBest) { key = "raised"; line = lineFor(co, g, why, key, true); }
            for (var p = 0; p < why.pos.length && !line; p++) {
                if (why.pos[p][1] < (FIT_RULE[why.pos[p][0]] ? FIT_LINE_MIN : SHOW_NEG_MIN)) continue;
                key = why.pos[p][0];
                line = lineFor(co, g, why, key, true);
            }
        }
        if (!line || Math.random() >= chance) return;
        for (var i = 0; i < reviews.length; i++) if (reviews[i] && reviews[i].message === line) return;
        var skip = ACM._techMatchReview || null, target = null;
        for (var j = 0; j < reviews.length; j++) {
            var r = reviews[j];
            if (!r || r === skip || r._acVerity) continue;
            if (positive ? r.score < 6 : r.score > 8) continue;
            if (!target || (positive ? r.score > target.score : r.score < target.score)) target = r;
        }
        if (!target) return;
        target.message = line;
        why.line = key;
    }

    // The fit rule a placed review line names is learned (engineDesignFit.js).
    function learnNamedFit(co, why) {
        var F = ACM.engineDesignFit;
        if (!why || !FIT_RULE[why.line] || !why.fit || !F || !F.reviewNamed) return false;
        var named = why.fit[FIT_RULE[why.line]];
        return !!(named && named[0] && F.reviewNamed(co, named[0]));
    }

    function install() {
        if (typeof Reviews === "undefined" || typeof Reviews.rateGame !== "function") return;
        if (Reviews.rateGame._acInsights) return;
        var orig = Reviews.rateGame;
        var run = function (co) {
            var g = co && co.currentGame, pre = null;
            ACM._techMatchReview = null;
            try { if (g && g.topic && g.genre && g.platforms && g.platforms.length) pre = snapshot(co); } catch (e0) { pre = null; }
            var reviews = orig.apply(this, arguments);
            if (!pre) return reviews;
            try {
                var why = analyse(co, g, pre);
                if (num(co.lastTopScore) > pre.lastTop) {
                    g.flags.acSetBar = true;
                    if (pre.bestTitle && pre.bestId !== g.id) { why.raised = true; why.prevBest = pre.bestTitle; }
                }
                addReviewLine(co, g, why, reviews);
                learnNamedFit(co, why);
                delete why.prevBest;
                g.flags.acWhy = why;
            } catch (e) {
                try { if (ACM.logDebug) ACM.logDebug("reviewInsights", String(e && e.stack || e)); } catch (e2) {}
            }
            return reviews;
        };
        // mod.allLoaded can fire more than once and another mod may wrap
        // rateGame in between; a second wrapper of this file then sits inside
        // the first, and only the outermost one analyses the game.
        var w = function () {
            if (_rateDepth) return orig.apply(this, arguments);
            _rateDepth++;
            try { return run.apply(this, arguments); }
            finally { _rateDepth--; }
        };
        w._acInsights = true;
        Reviews.rateGame = w;
    }
    var _rateDepth = 0;

    // ── Game report lessons ──
    function tipFor(g, why, key) {
        var title = g.title || "";
        switch (key) {
            case "pointsBest": return why.best ? L(TIPS.pointsBest).format(why.best) : null;
            case "pointsThin": return L(TIPS.pointsThin).format(title);
            case "balance": return L(why.need === "design" ? TIPS.balanceDesign : TIPS.balanceTech).format(genreDisplay(g), title);
            case "focus": return L(TIPS.focus).format(genreDisplay(g));
            case "focusMissing": return why.miss.length ? L(TIPS.focusMissing).format(missionName(why.miss[0]), genreDisplay(g)) : null;
            case "focusOdd": return why.odd.length ? L(TIPS.focusOdd).format(missionName(why.odd[0]), genreDisplay(g)) : null;
            case "bugs": return L(TIPS.bugs).format(title);
            case "spread": return why.weak && why.strong ? L(TIPS.spread).format(why.strong, why.weak, title) : null;
            case "platAud": return why.pa ? L(TIPS.platAud).format(why.pa, audienceLabel(g.targetAudience)) : null;
            case "sequel": return (g.flags && g.flags.isExtensionPack) ? null : L(TIPS.sequel);
            case "engine": return L(TIPS.engine);
            case "cap": return L(why.cap === "experts" ? TIPS.capExperts : TIPS.capTech);
            case "pull":
                if (why.pull === "standout") return L(TIPS.pullStandout).format(title);
                if (why.pull === "early") return L(TIPS.pullEarly);
                return null;   // new staff: vanilla's report already names them
        }
        return null;   // combo, audience, repeat and platform fit: vanilla's report covers them
    }

    // Every report has one line about the focus (focusTip), so the lessons
    // leave it out.
    var FOCUS_KEYS = { focus: true, focusMissing: true, focusOdd: true };
    function pickTips(co, g, why) {
        if (!why || !why.neg) return [];
        if (!co.flags) co.flags = {};
        var log = co.flags.acReportTips || [];
        var recent = log.slice(-REPORT_REPEAT_GAP).map(function (e) { return e.k; });
        var out = [];
        for (var i = 0; i < why.neg.length && out.length < 2; i++) {
            var key = why.neg[i][0], loss = -why.neg[i][1];
            if (FOCUS_KEYS[key]) continue;
            if (recent.indexOf(key) !== -1) continue;
            if (out.length === 0 && loss < REPORT_FIRST && key !== "pull") break;
            if (out.length === 1 && (loss < REPORT_SECOND || Math.random() >= REPORT_SECOND_CHANCE)) break;
            var text = tipFor(g, why, key);
            if (text) out.push({ k: key, text: text });
        }
        return out;
    }

    // The game's report among the notifications vanilla queued in this call.
    function findReport(co, g, from) {
        var header = L("Game Report");
        for (var i = co.notifications.length - 1; i >= from; i--) {
            var cand = co.notifications[i];
            if (cand && cand.header === header && typeof cand.text === "string" && cand.text.indexOf(g.title) !== -1) return cand;
        }
        return null;
    }

    // Adds lines to the report's numbered list, continuing its numbering
    // (or replacing "No new insights").
    function appendNumbered(n, lines) {
        var none = L("No new insights");
        var text = n.text, startAt = 0;
        if (text.indexOf(none) !== -1) {
            text = text.replace(none, "");
        } else {
            var re = /(^|\n)(\d+)\. /g, m, last = 0;
            while ((m = re.exec(text)) !== null) last = parseInt(m[2], 10);
            startAt = last;
        }
        for (var t = 0; t < lines.length; t++) {
            text += (startAt + t > 0 ? "[pause:500]" : "") + "\n" + (startAt + t + 1) + ". " + lines[t];
        }
        n.text = text;
    }

    // The report's line about the focus, in general words. It names only an
    // area whose importance the player knows (the report has just taught
    // what it teaches) or one a review named, so nothing new is given away:
    // too little time on an important area first, then too much on an
    // unimportant one, then the good focus. With no good focus at all the
    // line names no area.
    function focusTip(co, g, why) {
        if (!why || !why.good || !why.miss || !why.odd) return null;
        var said = (g.reviews || []).map(function (r) { return r && r.message ? String(r.message) : ""; }).join("\n");
        var known = function (id) {
            var m = null;
            try { m = Missions.getMissionWithId(id); } catch (e) {}
            if (!m) return false;
            try { if (Knowledge.hasMissionWeightingKnowledge(co, m, g, true)) return true; } catch (e2) {}
            return !!m.name && said.indexOf(m.name) !== -1;
        };
        var first = function (list) { for (var i = 0; i < list.length; i++) if (known(list[i])) return list[i]; return null; };
        var id = first(why.miss);
        if (id) return L(TIPS.focusMissing).format(missionName(id), genreDisplay(g));
        id = first(why.odd);
        if (id) return L(TIPS.focusOdd).format(missionName(id), genreDisplay(g));
        if (!why.good.length) return L(TIPS.focus).format(genreDisplay(g));
        id = first(why.good);
        return id ? L(TIPS.focusGood).format(missionName(id), genreDisplay(g)) : null;
    }

    function appendTips(co, g, from) {
        if (!co || !g || !g.flags || !g.flags.acWhy || g.flags.acWhyReported) return;
        var n = findReport(co, g, from);
        if (!n) return;
        var tips = pickTips(co, g, g.flags.acWhy);
        g.flags.acWhyReported = true;
        var focus = null;
        try { focus = focusTip(co, g, g.flags.acWhy); } catch (eF) {}
        var lines = (focus ? [focus] : []).concat(tips.map(function (t) { return t.text; }));
        if (!lines.length) return;
        appendNumbered(n, lines);
        var log = co.flags.acReportTips || [];
        for (var k = 0; k < tips.length; k++) log.push({ k: tips[k].k, g: g.id });
        co.flags.acReportTips = log.slice(-8);
    }

    // A game whose build was stolen in a break-in (code_after.js, the
    // security upgrade's follow-up): the report says so, and with a pirate
    // mode on that the pirated copies spread twice as fast.
    function appendLeak(co, g, from) {
        if (!co || !g || !g.flags || !g.flags.acLeakedBuild || g.flags.acLeakReported) return;
        var n = findReport(co, g, from);
        if (!n) return;
        g.flags.acLeakReported = true;
        var line = L("Someone broke into the office during development and a build of {0} leaked. People were passing the game around long before it was finished.").format(g.title);
        var f = co.flags || {};
        if (f.pirateMode || f.realisticPiracy) line += " " + L("After the release, pirated copies spread twice as fast.");
        appendNumbered(n, [line]);
    }

    // A game that came out in the mega-hit's shadow (megaHit.js): the
    // report says how much it lost, so the cut is never unexplained.
    function appendShadow(co, g, from) {
        var c = g && g.flags && g.flags.acMegaCut;
        if (!co || !c || g.flags.acMegaReported) return;
        var n = findReport(co, g, from);
        if (!n) return;
        g.flags.acMegaReported = true;
        appendNumbered(n, [(c.s
            ? L("{0} was on sale when {1} came out, and its remaining sales dropped by about {2}%.")
            : L("{0} came out in the shadow of {1} and sold about {2}% less than it would have.")).format(g.title, c.t, c.p)]);
    }

    function installReport() {
        if (typeof UI === "undefined" || typeof UI.showPostMortemComplete !== "function") return;
        if (UI.showPostMortemComplete._acInsights) return;
        var orig = UI.showPostMortemComplete;
        var w = function (notification) {
            var co = typeof GameManager !== "undefined" ? GameManager.company : null;
            var from = co && co.notifications ? co.notifications.length : 0, g = null;
            try { g = co && notification ? co.getGameById(notification.text) : null; } catch (e0) {}
            var res = orig.apply(this, arguments);
            try { appendTips(co, g, from); } catch (e) {}
            try { appendLeak(co, g, from); } catch (e2) {}
            try { appendShadow(co, g, from); } catch (e3) {}
            return res;
        };
        w._acInsights = true;
        UI.showPostMortemComplete = w;
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { install(); installReport(); });
    }
    ACM.reviewInsights = { analyse: analyse, snapshot: snapshot, barFor: barFor, pickTips: pickTips, tipFor: tipFor, focusTip: focusTip, lineFor: lineFor, LINES: LINES, TIPS: TIPS,
        appendLeak: appendLeak, appendShadow: appendShadow, findReport: findReport, appendNumbered: appendNumbered, addReviewLine: addReviewLine, fitLine: fitLine, learnNamedFit: learnNamedFit };
})();
