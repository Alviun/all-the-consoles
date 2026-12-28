// ******************************************************************************************
// FILE: modMaker.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// Mod Maker, the part without a window (modMakerUI.js draws it): players make
// their own consoles, topics and events in the game and get an ordinary mod.
//
// One made mod is one folder in the game's own mods folder:
//   package.json   what the game's mod list reads
//   main.js        the finished mod: runtime() below plus its data
//   images/        the pictures, resized to what the game shows
//   image.png      the picture in the mod list and on the Workshop
// The project itself, read back when the mod is opened again, is the file
// <folder>.modmaker.json beside the folder: the game's uploader packs the
// whole folder, and unfinished drafts do not belong on the Workshop.
// The folder is outside this mod, so an update of All the Consoles never
// touches it, and the finished mod needs nothing but the game's own mod API.
//
// Dates are the game's own Y/M/W on the 30-year calendar, which the game
// stretches for longer games like every platform's dates. Market size, the
// curve and the prices follow from units sold, date and tech level with the
// same model as the mod's own consoles (_scripts/generatePlatformValues.js,
// licenceFor and rebalanceModCosts in code_after.js).
//
// Package ids are random ("modmaker-" + 12 hex digits) and never contain what
// the player typed: the ids of active mods are part of the statistics.

(function () {
    "use strict";

    window.ACM = window.ACM || {};
    var EXT = ".modmaker.json", PREFIX = "modmaker-", FORMAT = 2;
    var NEVER = "260/12/4";
    var MAX_CONSOLES = 60, MAX_EVENTS = 200, MAX_TOPICS = 60, MAX_ANSWERS = 3, MAX_EFFECTS = 5, MAX_IFS = 4;
    var GENRES = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"];
    // When an event comes: on a date, in a random week between two, as soon as
    // its conditions fit, some months after one of the mod's consoles, or only
    // when an answer to another event leads to it.
    var WHENS = ["date", "random", "fits", "console", "after"];
    // Conditions and the kind of value each takes.
    var IFS = { fans: "num", cash: "num", cashMax: "num", games: "num", rating: "rating", staff: "num", office: "office", genre: "genre", topic: "topic", console: "console", making: "", selling: "" };

    function nodeFs() { try { return require("fs"); } catch (e) { return null; } }
    function nodePath() { try { return require("path"); } catch (e) { return null; } }

    // ── Dates ───────────────────────────────────────────────────────────────
    // The date calculator's anchors: game week against real day.
    var RAW_ANCHORS = [
        ["0/1/1", 1980, 7, 1], ["1/1/1", 1982, 1, 1], ["2/1/2", 1983, 7, 15], ["3/2/3", 1986, 10, 20], ["3/9/2", 1989, 4, 21], ["4/2/4", 1989, 10, 29],
        ["5/2/4", 1990, 10, 6], ["5/12/4", 1991, 8, 23], ["7/7/1", 1994, 12, 3], ["9/2/1", 1996, 6, 23], ["10/8/3", 1998, 11, 27], ["11/5/2", 2000, 3, 4],
        ["11/12/4", 2001, 11, 15], ["12/12/1", 2002, 5, 3], ["13/8/4", 2004, 11, 21], ["14/3/4", 2004, 12, 12], ["16/8/4", 2005, 11, 22], ["17/4/4", 2006, 12, 8],
        ["17/12/4", 2007, 3, 23], ["18/9/1", 2007, 6, 29], ["19/7/4", 2010, 4, 3], ["20/10/4", 2012, 10, 26], ["20/12/4", 2012, 11, 18], ["22/10/4", 2013, 6, 25],
        ["23/8/4", 2013, 11, 22], ["23/10/4", 2014, 2, 22], ["25/3/1", 2017, 3, 3], ["27/8/4", 2020, 11, 10], ["27/10/4", 2020, 11, 12]
    ];
    // Weeks from 1/1/1 on the 30-year calendar; year 0 is negative.
    function wk(d) {
        var p = String(d).split("/");
        return (parseInt(p[0], 10) - 1) * 48 + (parseInt(p[1], 10) - 1) * 4 + (parseInt(p[2], 10) - 1);
    }
    function dateOf(w) {
        var y = Math.floor(w / 48) + 1, rem = w - (y - 1) * 48;
        return y + "/" + (Math.floor(rem / 4) + 1) + "/" + ((rem % 4) + 1);
    }
    var ANCH = RAW_ANCHORS.map(function (a) { return { w: wk(a[0]), d: Date.UTC(a[1], a[2] - 1, a[3]) / 86400000 }; });
    var LAST = ANCH[ANCH.length - 1], FUTURE_WEEKS_PER_DAY = 24 / 365.2425;
    function weekToDays(w) {
        if (w <= ANCH[0].w) return ANCH[0].d;
        if (w >= LAST.w) return LAST.d + (w - LAST.w) / FUTURE_WEEKS_PER_DAY;
        for (var i = 0; i < ANCH.length - 1; i++) {
            if (w <= ANCH[i + 1].w) return ANCH[i].d + (w - ANCH[i].w) / (ANCH[i + 1].w - ANCH[i].w) * (ANCH[i + 1].d - ANCH[i].d);
        }
        return LAST.d;
    }
    function daysToWeek(d) {
        if (d <= ANCH[0].d) return ANCH[0].w;
        if (d >= LAST.d) return LAST.w + (d - LAST.d) * FUTURE_WEEKS_PER_DAY;
        for (var i = 0; i < ANCH.length - 1; i++) {
            if (d < ANCH[i + 1].d) return ANCH[i].w + (d - ANCH[i].d) / (ANCH[i + 1].d - ANCH[i].d) * (ANCH[i + 1].w - ANCH[i].w);
        }
        return LAST.w;
    }
    function weekToYear(w) { return 1970 + weekToDays(w) / 365.2425; }
    // { y, m } of the real month a game date stands for.
    function realMonth(dateStr) {
        var d = new Date(Math.round(weekToDays(wk(dateStr))) * 86400000);
        return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1 };
    }
    function validDate(d) {
        var m = /^(\d{1,3})\/(\d{1,2})\/(\d)$/.exec(String(d || ""));
        return !!m && +m[2] >= 1 && +m[2] <= 12 && +m[3] >= 1 && +m[3] <= 4;
    }

    // ── Market model ────────────────────────────────────────────────────────
    // [real launch year, market value, lifetime units] of each generation's leader.
    var LEADERS = [
        [1977.7, 0.473, 30000000], [1982.6, 0.455, 12682000], [1983.5, 0.802, 61910000], [1989.3, 1.05, 74630000], [1991.6, 1.109, 49100000],
        [1994.9, 1.26, 102490000], [2000.2, 2.64, 160000000], [2004.9, 3.973, 112650000], [2006.9, 3.94, 101630000], [2014.1, 6.33, 117000000],
        [2017.2, 6.6, 159500000], [2020.9, 7.26, 115000000]
    ];
    var FLOOR = 0.008, START_RATIO = 0.65, KP_AT = [0.3, 0.6], KP_CAP_YEARS = [2.5, 5], KP_LEVEL = [0.84, 0.95];
    var GAME_END_W = 34 * 48;
    // Same table as _techBaseCosts in code_after.js.
    var TECH_BASE = [0, 2000, 5000, 12000, 25000, 40000, 65000, 100000, 150000];

    function leaderAt(y, idx, growth) {
        var A = LEADERS, last = A[A.length - 1];
        if (y <= A[0][0]) return A[0][idx];
        if (y >= last[0]) return last[idx] * Math.pow(growth, y - last[0]);
        for (var i = 0; i < A.length - 1; i++) {
            if (y <= A[i + 1][0]) {
                var t = (y - A[i][0]) / (A[i + 1][0] - A[i][0]);
                return Math.exp(Math.log(A[i][idx]) + t * (Math.log(A[i + 1][idx]) - Math.log(A[i][idx])));
            }
        }
        return last[idx];
    }
    function r3(x) { return Math.round(x * 1000) / 1000; }

    // The numbers the game needs for a console: start and end of its market
    // curve, the points between, licence and development cost.
    function valuesOf(c) {
        var pubW = wk(c.pub), never = !c.ret, retW = never ? 260 * 48 : wk(c.ret);
        var y = weekToYear(pubW), E = leaderAt(y, 1, 1.01), S = leaderAt(y, 2, 1);
        var max = Math.min(E, Math.max(FLOOR, E * Math.min(1, Math.sqrt(c.units / S))));
        var start = START_RATIO * max;
        var endW = !never ? retW : pubW < GAME_END_W - 48 ? GAME_END_W : pubW + 240;
        var kps = [], startY = weekToYear(pubW), life = weekToYear(endW) - startY, lastW = pubW + 1;
        if (life > 1) {
            for (var i = 0; i < KP_AT.length; i++) {
                var w = Math.round(daysToWeek(weekToDays(pubW) + Math.min(KP_AT[i] * life, KP_CAP_YEARS[i]) * 365.2425));
                if (w > lastW && w < endW) { kps.push({ date: dateOf(w), amount: r3(start + (max - start) * KP_LEVEL[i]) }); lastW = w; }
            }
        }
        if (never) kps.push({ date: dateOf(endW), amount: r3(max) });
        var out = { startAmount: r3(start), unitsSold: r3(max), marketKeyPoints: kps, leader: E, leaderUnits: S };
        out.developmentCosts = Math.max(500, Math.round((out.unitsSold * 22000 + TECH_BASE[c.tl]) / 500) * 500);
        out.licencePrize = licenceOf(c, out);
        // A newer model costs what its tech level does; the licence stays.
        if (c.model) out.modelCosts = Math.max(500, Math.round((out.unitsSold * 22000 + TECH_BASE[c.model.tl]) / 500) * 500);
        return out;
    }
    function platformShape(c, v) {
        return { id: c.id, published: c.pub, platformRetireDate: c.ret || NEVER, startAmount: v.startAmount, unitsSold: v.unitsSold, marketKeyPoints: v.marketKeyPoints, techLevel: c.tl };
    }
    function licenceOf(c, v) {
        try {
            if (typeof ACM.licenceFor === "function") {
                var n = ACM.licenceFor(platformShape(c, v));
                if (typeof n === "number" && isFinite(n) && n > 0) return n;
            }
        } catch (e) {}
        return Math.max(500, Math.round(v.unitsSold * 45000 / 500) * 500);
    }
    // A platform's market value in a week of the 30-year calendar, as the
    // game's getMarketSizeForWeek without its 5e6 factor.
    function curveAt(p, w) {
        var pub = wk(p.published), ret = wk(p.platformRetireDate);
        if (!(w >= pub && w < ret)) return 0;
        var pts = [{ w: pub, a: p.startAmount }];
        (p.marketKeyPoints || []).forEach(function (k) { var kw = wk(k.date); if (kw > pts[pts.length - 1].w && kw < ret) pts.push({ w: kw, a: k.amount }); });
        pts.push({ w: ret, a: p.unitsSold });
        for (var i = 0; i < pts.length - 1; i++) {
            if (w <= pts[i + 1].w) return pts[i].a + (pts[i + 1].a - pts[i].a) * (w - pts[i].w) / (pts[i + 1].w - pts[i].w);
        }
        return p.unitsSold;
    }
    function knownPlatforms() {
        var list = ACM._allPlatformsSnapshot || (typeof Platforms !== "undefined" && Platforms.allPlatforms) || [];
        return list.filter(function (p) { return p && !p.isCustom && !p.acPeerOwner && validDate(p.published) && validDate(p.platformRetireDate); });
    }
    // What the window tells the player about a console: its prices, its best
    // share of the market and whether anything about it stands out.
    function factsOf(c) {
        var v = valuesOf(c), pubW = wk(c.pub), endW = c.ret ? wk(c.ret) : pubW + 480;
        var me = platformShape(c, v), others = knownPlatforms().filter(function (p) { return p.id !== c.id; });
        var share = 0, topTech = 0, topName = "";
        for (var i = 0; i <= 8; i++) {
            var w = Math.min(endW - 1, Math.round(pubW + (endW - pubW) * i / 8)), mine = curveAt(me, w), sum = mine;
            others.forEach(function (p) { sum += curveAt(p, w); });
            if (sum > 0) share = Math.max(share, mine / sum * 100);
        }
        others.forEach(function (p) {
            if (curveAt(p, pubW) > 0 && p.id !== "PC" && (p.techLevel || 0) > topTech) { topTech = p.techLevel; topName = p.name; }
        });
        var genres = c.genres.reduce(function (a, b) { return a + b; }, 0);
        var verdict = "ok";
        if (topTech && c.tl > topTech + 1) verdict = "tech";
        else if (c.units > v.leaderUnits) verdict = "leader";
        else if (genres > 5.65) verdict = "genres";
        return { values: v, share: share, verdict: verdict, topTech: topTech, topName: topName };
    }

    // A topic the game's own come close to: up to three genres it fits fully.
    function topicVerdict(t) { return t.genres.filter(function (g) { return g >= 0.95; }).length > 3 ? "genres" : "ok"; }
    // Topics and consoles a condition can name: the game's own, which are there
    // with and without this mod.
    function gameTopics() {
        var ok = ACM.vanillaTopicIds || {};
        try { return Topics.topics.filter(function (t) { return t && ok[t.id]; }).map(function (t) { return { id: t.id, name: t.name }; }); } catch (e) { return []; }
    }
    function gameConsoles() {
        var ok = ACM._vanillaPlatformIds || [];
        return knownPlatforms().filter(function (p) { return ok.indexOf(p.id) >= 0; }).map(function (p) { return { id: p.id, name: p.name }; });
    }

    // ── Projects ────────────────────────────────────────────────────────────
    function hex(n) {
        var s = "";
        while (s.length < n) s += Math.floor(Math.random() * 16).toString(16);
        return s;
    }
    // 8-4-4-4-12: the mod gives platforms with such an id its licence prices.
    function guid() { return hex(8) + "-" + hex(4) + "-" + hex(4) + "-" + hex(4) + "-" + hex(12); }
    function str(v, max) { return typeof v === "string" ? v.replace(/\r\n?/g, "\n").substr(0, max) : ""; }
    function clampNum(v, lo, hi, def) { v = +v; return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def; }
    function weights(a, n) {
        var out = [];
        for (var i = 0; i < n; i++) out.push(Math.round(clampNum(a && a[i], 0.6, 1, 0.8) * 10) / 10);
        return out;
    }
    function imageName(v) { return /^[a-z0-9_]{1,40}\.png$/.test(String(v || "")) ? String(v) : ""; }

    // A number the way people write it: 5000000, 5 000 000, 5,000,000,
    // 5.000.000, 5'000'000, 50,00,000, 5M, 1.5 million, 1,5 Mio., 500 tys.,
    // 5e6, 500\u4e07. Null when there is no number in it. A single point or comma
    // before exactly three digits separates thousands, except with "million"
    // after it (1.234M).
    var SIZES = [
        [1e9, "b bn bln bil billion billions mrd mld md mia milliard milliards milliarde milliarden miljard miljarder miliard miliardy miliard\u016f milyar bi bilh\u00e3o bilh\u00f5es milm milmillones \u043c\u043b\u0440\u0434 \u043c\u0438\u043b\u043b\u0438\u0430\u0440\u0434 \u043c\u0438\u043b\u043b\u0438\u0430\u0440\u0434\u0430 \u043c\u0438\u043b\u043b\u0438\u0430\u0440\u0434\u043e\u0432"],
        [1e6, "m mm mn mln mil mill mio million millions millionen miljon miljoner milion miliony milion\u00f3w milion\u016f mill\u00f3n millon millones milh\u00e3o milhao milh\u00f5es milhoes mi milyon \u043c \u043c\u043b\u043d \u043c\u0438\u043b\u043b\u0438\u043e\u043d \u043c\u0438\u043b\u043b\u0438\u043e\u043d\u0430 \u043c\u0438\u043b\u043b\u0438\u043e\u043d\u043e\u0432"],
        [1e3, "k t tk tys tysi\u0105ce tysi\u0119cy tus tusen tsd tausend thousand thousands mille tis tis\u00edc tis\u00edce bin \u043a \u0442 \u0442\u044b\u0441 \u0442\u044b\u0441\u044f\u0447 \u0442\u044b\u0441\u044f\u0447\u0430 \u0442\u044b\u0441\u044f\u0447\u0438"]
    ];
    var HAN = [["\u5343\u4e07", 1e7], ["\u767e\u4e07", 1e6], ["\u5341\u4e07", 1e5], ["\u5341\u4ebf", 1e9], ["\u4ebf", 1e8], ["\u5104", 1e8], ["\u4e07", 1e4], ["\u842c", 1e4], ["\u5343", 1e3]];
    var ABOUT = /^(?:ca|circa|about|around|approx|over|c|[~\u2248$\u20ac\u00a3=:<>. ])*$/;
    function sizeOf(rest) {
        for (var h = 0; h < HAN.length; h++) if (rest.indexOf(HAN[h][0]) === 0) return HAN[h][1];
        // The words before anything else that follows, without points: the
        // first one, and the first two as one ("mil M").
        var w = rest.replace(/\./g, " ").trim().split(/[^a-z\u00c0-\u024f\u0400-\u04ff]+/), one = w[0], two = w[0] + (w[1] || ""), size = 0, i;
        if (!one) return 1;
        // How the game itself shortens numbers in this language: T is a
        // thousand in German, B in Turkish.
        [["{0}K", 1e3], ["{0}M", 1e6], ["{0}B", 1e9]].forEach(function (u) {
            var own = "";
            try { own = u[0].localize().replace("{0}", "").toLowerCase().replace(/[\s\u00a0.]/g, ""); } catch (e) {}
            if (own && (own === two || own === one) && !(size && own === one)) size = u[1];
        });
        if (size) return size;
        var thousand = false;
        try { thousand = /^(es|pt)/.test(GameManager.getPreferredLanguage()); } catch (e2) {}
        if (one === "mil" && thousand && w[1] !== "m" && !/^mill/.test(w[1] || "")) return 1e3;
        for (i = 0; i < SIZES.length; i++) if ((" " + SIZES[i][1] + " ").indexOf(" " + two + " ") >= 0 && w[1]) return SIZES[i][0];
        for (i = 0; i < SIZES.length; i++) if ((" " + SIZES[i][1] + " ").indexOf(" " + one + " ") >= 0) return SIZES[i][0];
        return 1;
    }
    function readNumber(text) {
        var t = String(text === null || text === undefined ? "" : text).toLowerCase()
            .replace(/[\uff10-\uff19]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xfee0); })
            .replace(/\uff0c/g, ",").replace(/\uff0e/g, ".").replace(/[\u2212\u2013\u2014]/g, "-").replace(/[\s\u00a0\u2000-\u200b\u202f\u3000]+/g, " ").trim();
        var m = /^([^\d,+\-]*?)([+\-]?) ?(\d[\d.,'\u2019`\u00b4_ ]*|[.,]\d+)(.*)$/.exec(t);
        if (!m || !ABOUT.test(m[1])) return null;
        var s = m[3].replace(/['\u2019`\u00b4_ ]/g, "").replace(/[.,]+$/, ""), rest = m[4].trim(), size = 1, e = /^e\+?(\d{1,2})(?!\d)/.exec(rest);
        if (e) { size = Math.pow(10, +e[1]); rest = rest.slice(e[0].length); } else size = sizeOf(rest);
        var marks = s.match(/[.,]/g) || [], last = Math.max(s.lastIndexOf("."), s.lastIndexOf(",")), n;
        if (!marks.length) n = +s;
        else {
            var kinds = s.indexOf(".") >= 0 && s.indexOf(",") >= 0, groups = /^\d{1,3}([.,]\d{3})+$/.test(s);
            var more = marks.filter(function (c) { return c === s.charAt(last); }).length > 1;
            if (more || (groups && s.charAt(0) !== "0" && (kinds ? size === 1 : size < 1e6))) n = +s.replace(/[.,]/g, "");
            else n = +(s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1));
        }
        return isFinite(n) ? parseFloat((n * size * (m[2] === "-" ? -1 : 1)).toPrecision(14)) : null;
    }

    // Units sold starts empty: a number already there was taken for one the
    // console needs.
    function newConsole() {
        return { id: guid(), name: "", company: "", img: "", imgName: "", pub: "5/1/1", ret: "9/1/1", units: 0, tl: 3, genres: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8], audience: [0.8, 0.8, 0.8], news: "", farewell: "", model: null };
    }
    // The model starts halfway through the console's life, one step up.
    function newModel(c) {
        var pub = wk(c.pub), end = c.ret ? wk(c.ret) : pub + 240;
        return { date: dateOf(Math.min(wk("50/12/4"), Math.max(pub + 4, Math.round((pub + end) / 2)))), img: "", imgName: "", tl: Math.min(8, c.tl + 1) };
    }
    function newTopic() { return { id: PREFIX + "topic-" + hex(12), name: "", img: "", imgName: "", genres: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8], audience: [0.8, 0.8, 0.8] }; }
    // What an answer brings. next is the id of the event it leads to, wait the
    // months until then.
    function newOutcome() { return { fx: [], reply: "", next: "", wait: 3 }; }
    // An answer is an outcome with a text; bad is the other outcome when it can
    // go wrong, chance the percentage it goes well.
    function newAnswer() { var a = newOutcome(); a.text = ""; a.chance = 60; a.bad = null; return a; }
    function newEvent() {
        return { id: PREFIX + "event-" + hex(12), title: "", text: "", img: "", imgName: "", when: "date", date: "5/1/1", until: "10/1/1", cid: "", months: 6, ifs: [], answers: [newAnswer()] };
    }
    // Finished events to start from. Each shows another side of what an event
    // can do; the texts are keys, translated when the example is taken.
    var EXAMPLES = [
        [{ title: "A Streamer Plays Our Game", text: "Someone with a huge audience is playing our game live right now, and the chat is full of questions.",
            when: "random", date: "20/1/1", until: "30/1/1", ifs: [["selling", ""]], answers: [
                { text: "Join the chat", chance: 70, fx: [["sales", 20], ["fansPct", 2]], reply: "We stayed for three hours, and the chat loved it.",
                    bad: { fx: [["sales", -10]], reply: "Someone asked about the ending. We answered, and now everybody knows it." } },
                { text: "Let them play in peace", fx: [["sales", 5]] }] }],
        [{ title: "A Pile of Bugs", text: "The testers have found a whole new pile of bugs. The team can stay late and clear them out, or we can hope that nobody notices.",
            when: "random", date: "2/1/1", until: "20/1/1", ifs: [["making", ""]], answers: [
                { text: "Stay late", chance: 70, fx: [["bugs", -20]], reply: "The office smells of cold pizza, but the list is empty.",
                    bad: { fx: [["bugs", 10]], reply: "Tired people make new mistakes." } },
                { text: "Nobody will notice", fx: [["bugs", 15]] }] }],
        [{ title: "A Letter from a Fan", text: "A fan has sent us twelve pages about the game they have always wanted to play. We have never made anything like it.",
            when: "random", date: "2/1/1", until: "10/1/1", ifs: [], answers: [
                { text: "Read every page", fx: [["topic", ""]], reply: "By page nine we were taking notes." },
                { text: "Send a signed poster", fx: [["fansPct", 2]], reply: "The poster is on the wall, and all their friends have seen it." }] }],
        [{ title: "A Suitcase Full of Money", text: "A stranger puts a suitcase on the desk. It is full of money, and there are no papers to sign. We only have to pay it back in a year, with a little extra.",
            when: "random", date: "3/1/1", until: "7/1/1", ifs: [["cashMax", 500000]], answers: [
                { text: "Take the money", fx: [["cash", 100000]], next: 1, wait: 12 },
                { text: "Close the suitcase", fx: [], reply: "The stranger shrugs and walks out." }] },
        { title: "The Suitcase Is Back", text: "The same stranger, the same suitcase. This time it is empty, and it is not supposed to stay that way.",
            when: "after", date: "3/1/1", until: "7/1/1", ifs: [], answers: [
                { text: "Fill it", fx: [["cash", -130000]] },
                { text: "Pretend nobody is home", chance: 40, fx: [], reply: "After an hour the footsteps go away.",
                    bad: { fx: [["cash", -200000], ["fansPct", -3]], reply: "The stranger knocks harder, and a newspaper hears it." } }] }],
        [{ title: "The Power Goes Out", text: "The lights went out in the middle of the afternoon, and nobody had saved.",
            when: "random", date: "1/6/1", until: "12/1/1", ifs: [["making", ""]], answers: [
                { text: "Do it all over again", fx: [["design", -8], ["tech", -8]] },
                { text: "Call in an expert", fx: [["cash", -25000]], reply: "A patient person with a small screwdriver saved almost everything." }] }]
    ];
    // The events of an example, ready to go into a project. say translates.
    function example(n, say) {
        function out(m, o) {
            m.fx = (o.fx || []).map(function (f) { return { k: f[0], v: f[1] }; });
            m.reply = o.reply ? say(o.reply) : ""; m.wait = o.wait || 3;
            return m;
        }
        var list = EXAMPLES[n].map(function (x) {
            var e = newEvent();
            e.title = say(x.title); e.text = say(x.text); e.when = x.when; e.date = x.date; e.until = x.until;
            e.ifs = x.ifs.map(function (c) { return { k: c[0], v: c[1] }; });
            e.answers = x.answers.map(function (a) {
                var m = out(newAnswer(), a);
                m.text = say(a.text); m.chance = a.chance || 60;
                if (a.bad) m.bad = out(newOutcome(), a.bad);
                return m;
            });
            return e;
        });
        EXAMPLES[n].forEach(function (x, i) { x.answers.forEach(function (a, j) { if (a.next) list[i].answers[j].next = list[a.next].id; }); });
        return list;
    }
    // "Name (copy)", then "Name (copy) 2": a name nothing in the list has,
    // no longer than a name may be. One without a name stays without.
    function copyName(kind, x, list, say) {
        var key = kind === "event" ? "title" : "name", max = { console: 60, topic: 40, event: 80 }[kind], cut = x[key].trim(), n = 1, out = "";
        function make() { return say("{0} (copy)").replace("{0}", function () { return cut; }) + (n > 1 ? " " + n : ""); }
        if (!cut) return "";
        for (; n < 1000; n++) {
            while ((out = make()).length > max && cut) cut = cut.slice(0, -1).trim();
            if (!list.some(function (q) { return sameName(q[key], out); })) break;
        }
        return out;
    }
    // One more of the same in the same project, with an id of its own.
    function twin(kind, x, name) {
        var c = JSON.parse(JSON.stringify(x)), was = x.id;
        c.id = kind === "console" ? guid() : PREFIX + kind + "-" + hex(12);
        c[kind === "event" ? "title" : "name"] = name;
        if (kind === "event") outcomes(c).forEach(function (o) { if (o.next === was) o.next = c.id; });
        return c;
    }
    function newProject(name, author) {
        return { v: FORMAT, id: PREFIX + hex(12), name: name || "", author: author || "", description: "", version: "1.0.0", edited: Date.now(), ws: "", consoles: [], topics: [], events: [] };
    }
    // Everything in a project that can carry a picture.
    function pictured(p) {
        var out = [];
        p.consoles.forEach(function (c) { out.push(c); if (c.model) out.push(c.model); });
        return out.concat(p.topics, p.events);
    }
    // TAG shows topics in a wide frame, so a topic's picture has a wide twin.
    function wideName(name) { return name.replace(/^pic_/, "wide_"); }
    function picturesIn(p) {
        var used = {};
        pictured(p).forEach(function (x) { if (x.img) used[x.img] = true; });
        p.topics.forEach(function (t) { if (t.img) used[wideName(t.img)] = true; });
        return used;
    }
    var OWN_PICTURE = /^(pic|wide)_[0-9a-f]{10}\.png$/;
    function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
    function outcomes(e) {
        var out = [];
        e.answers.forEach(function (a) { out.push(a); if (a.bad) out.push(a.bad); });
        return out;
    }
    // The events with an answer that leads to e; one that leads back to itself
    // does not count.
    function leadersOf(p, e) { return p.events.filter(function (x) { return x !== e && outcomes(x).some(function (o) { return o.next === e.id; }); }); }
    // An item is gone: whatever pointed at it lets go.
    function unlink(p, id) {
        p.events.forEach(function (e) {
            if (e.cid === id) e.cid = "";
            e.ifs = e.ifs.filter(function (c) { return c.v !== id; });
            outcomes(e).forEach(function (o) {
                if (o.next === id) o.next = "";
                o.fx = o.fx.filter(function (f) { return f.v !== id; });
            });
        });
    }

    // What an answer can change: the lowest and highest value, the one a new
    // effect starts at, and the condition without which it may find nothing to
    // change. A topic's value is its id, empty for one drawn when it happens.
    var FX = {
        cash: { lo: -1e10, hi: 1e10, start: 10000 }, fans: { lo: -1e9, hi: 1e9, start: 500 }, fansPct: { lo: -100, hi: 1000, start: 2, pct: true },
        rp: { lo: -10000, hi: 10000, start: 10 }, topic: { topic: true, start: "" },
        hype: { lo: -1000, hi: 1000, start: 20, needs: "making" }, bugs: { lo: -1000, hi: 1000, start: 10, needs: "making" },
        design: { lo: -90, hi: 200, start: 10, pct: true, needs: "making" }, tech: { lo: -90, hi: 200, start: 10, pct: true, needs: "making" },
        sales: { lo: -100, hi: 300, start: 20, pct: true, needs: "selling" }
    };
    // An effect of the expected shape, or null.
    function cleanEffect(f) {
        if (!f || !FX.hasOwnProperty(f.k)) return null;
        var t = FX[f.k];
        if (t.topic) return { k: f.k, v: /^[\w '&.-]{1,60}$/.test(String(f.v || "")) ? String(f.v) : "" };
        return { k: f.k, v: clampNum(f.v, t.lo, t.hi, 0) };
    }
    function cleanOutcome(m, o) {
        m.reply = str(o.reply, 800);
        m.next = /^modmaker-event-[0-9a-f]{12}$/.test(o.next) ? o.next : "";
        m.wait = Math.round(clampNum(o.wait, 0, 120, 3));
        m.fx = (Array.isArray(o.fx) ? o.fx : []).slice(0, MAX_EFFECTS).map(cleanEffect).filter(Boolean);
        return m;
    }
    // A condition of the expected shape, or null.
    function cleanIf(c) {
        if (!c || !IFS.hasOwnProperty(c.k)) return null;
        var t = IFS[c.k], v = c.v;
        if (t === "num") v = Math.round(clampNum(v, 0, 1e12, 0));
        else if (t === "rating") v = Math.round(clampNum(v, 1, 10, 8));
        else if (t === "office") v = Math.round(clampNum(v, 2, 4, 2));
        else if (t === "genre") v = GENRES.indexOf(v) >= 0 ? v : GENRES[0];
        else if (t === "") v = "";
        else if (!/^[\w '&.-]{1,60}$/.test(String(v || ""))) return null;
        return { k: c.k, v: v };
    }
    // Whatever stands in the file, the window and the generator get a project
    // of the expected shape.
    function clean(p) {
        if (!p || typeof p !== "object" || typeof p.id !== "string" || p.id.indexOf(PREFIX) !== 0) return null;
        var out = newProject(str(p.name, 60), str(p.author, 60));
        out.id = p.id.replace(/[^a-z0-9-]/g, "");
        out.description = str(p.description, 2000);
        out.version = /^\d+\.\d+\.\d+$/.test(p.version) ? p.version : "1.0.0";
        out.edited = clampNum(p.edited, 0, 1e14, 0);
        out.ws = /^\d{1,20}$/.test(p.ws) ? p.ws : "";
        (Array.isArray(p.consoles) ? p.consoles : []).slice(0, MAX_CONSOLES).forEach(function (c) {
            if (!c || typeof c !== "object") return;
            var n = newConsole();
            if (/^[0-9a-f-]{36}$/.test(c.id)) n.id = c.id;
            n.name = str(c.name, 60); n.company = str(c.company, 60); n.img = imageName(c.img); n.imgName = str(c.imgName, 120);
            if (validDate(c.pub)) n.pub = c.pub;
            n.ret = c.ret === "" ? "" : validDate(c.ret) ? c.ret : n.ret;
            n.units = +c.units > 0 ? Math.round(clampNum(c.units, 1000, 1e9, 0)) : 0;
            n.tl = Math.round(clampNum(c.tl, 1, 8, 3));
            n.genres = weights(c.genres, 6); n.audience = weights(c.audience, 3);
            n.news = str(c.news, 1500); n.farewell = str(c.farewell, 1500);
            if (c.model && typeof c.model === "object") {
                n.model = newModel(n);
                if (validDate(c.model.date)) n.model.date = c.model.date;
                n.model.img = imageName(c.model.img); n.model.imgName = str(c.model.imgName, 120);
                n.model.tl = Math.round(clampNum(c.model.tl, 1, 8, n.tl));
            }
            out.consoles.push(n);
        });
        (Array.isArray(p.topics) ? p.topics : []).slice(0, MAX_TOPICS).forEach(function (t) {
            if (!t || typeof t !== "object") return;
            var n = newTopic();
            if (/^modmaker-topic-[0-9a-f]{12}$/.test(t.id)) n.id = t.id;
            n.name = str(t.name, 40); n.img = imageName(t.img); n.imgName = str(t.imgName, 120);
            n.genres = weights(t.genres, 6); n.audience = weights(t.audience, 3);
            out.topics.push(n);
        });
        (Array.isArray(p.events) ? p.events : []).slice(0, MAX_EVENTS).forEach(function (e) {
            if (!e || typeof e !== "object") return;
            var n = newEvent();
            if (/^modmaker-event-[0-9a-f]{12}$/.test(e.id)) n.id = e.id;
            n.title = str(e.title, 80); n.text = str(e.text, 1500); n.img = imageName(e.img); n.imgName = str(e.imgName, 120);
            n.when = WHENS.indexOf(e.when) >= 0 ? e.when : "date";
            if (validDate(e.date)) n.date = e.date;
            if (validDate(e.until)) n.until = e.until;
            n.cid = /^[0-9a-f-]{36}$/.test(e.cid) ? e.cid : "";
            n.months = Math.round(clampNum(e.months, 0, 240, 6));
            n.ifs = (Array.isArray(e.ifs) ? e.ifs : []).map(cleanIf).filter(Boolean).slice(0, MAX_IFS);
            var list = (Array.isArray(e.answers) ? e.answers : []).slice(0, MAX_ANSWERS).map(function (a) {
                var m = newAnswer();
                if (!a || typeof a !== "object") return m;
                cleanOutcome(m, a);
                m.text = str(a.text, 60);
                m.chance = Math.round(clampNum(a.chance, 1, 99, 60));
                if (a.bad && typeof a.bad === "object") m.bad = cleanOutcome(newOutcome(), a.bad);
                return m;
            });
            if (list.length) n.answers = list;
            out.events.push(n);
        });
        // Links to what the file does not hold.
        out.events.forEach(function (e) {
            if (e.cid && !byId(out.consoles, e.cid)) e.cid = "";
            e.ifs = e.ifs.filter(function (c) { return !(/^modmaker-topic-/.test(c.v) && !byId(out.topics, c.v)) && !(/^[0-9a-f-]{36}$/.test(c.v) && !byId(out.consoles, c.v)); });
            outcomes(e).forEach(function (o) {
                if (o.next && !byId(out.events, o.next)) o.next = "";
                o.fx = o.fx.filter(function (f) { return !(/^modmaker-topic-/.test(f.v) && !byId(out.topics, f.v)); });
            });
        });
        return out;
    }

    function sameName(a, b) { return oneLine(a).toLowerCase() === oneLine(b).toLowerCase(); }
    function modelFits(c) { return wk(c.model.date) >= wk(c.pub) + 4 && (!c.ret || wk(c.model.date) < wk(c.ret)); }
    // What keeps an event out by itself, whatever leads to it.
    function eventStops(x, p) {
        var stop = [];
        if (!x.title.trim()) stop.push("Give the event a title.");
        if (!x.text.trim()) stop.push("Write what the event says.");
        if (x.when === "random" && wk(x.until) < wk(x.date) + 4) stop.push("The last date must be at least a month after the first.");
        if (x.when === "fits" && !x.ifs.length) stop.push("Add at least one condition.");
        if (x.when === "console") {
            var from = p && byId(p.consoles, x.cid);
            if (!from) stop.push("Choose which console it follows.");
            else if (problemsOf("console", from, p).stop.length) stop.push("The console it follows is not finished yet.");
        }
        if (p && x.ifs.some(function (q) {
            var c = q.k === "console" && byId(p.consoles, q.v), t = q.k === "topic" && byId(p.topics, q.v);
            return (c && problemsOf("console", c, p).stop.length) || (t && problemsOf("topic", t, p).stop.length);
        })) stop.push("A console or topic in its conditions is not finished yet.");
        if (x.answers.length > 1 && x.answers.some(function (a) { return !a.text.trim(); })) stop.push("Every answer needs a text.");
        return stop;
    }
    // Finished events lead here from one that comes by itself.
    function reached(p, e) {
        var seen = [e];
        for (var i = 0; i < seen.length; i++) {
            var from = leadersOf(p, seen[i]);
            for (var j = 0; j < from.length; j++) {
                if (seen.indexOf(from[j]) >= 0 || eventStops(from[j], p).length) continue;
                if (from[j].when !== "after") return true;
                seen.push(from[j]);
            }
        }
        return false;
    }
    // What keeps an item out of the finished mod, as text keys, and what is
    // only worth knowing. The project itself is always saved.
    function problemsOf(kind, x, p) {
        var stop = [], note = [];
        if (kind === "console") {
            if (!x.name.trim()) stop.push("Give the console a name.");
            if (!x.units) stop.push("Say how many units it sold, for example 5,000,000 or 5M.");
            if (x.ret && wk(x.ret) < wk(x.pub) + 8) stop.push("It must be on the market for at least two months.");
            var taken = x.name.trim() && (knownPlatforms().some(function (q) { return q.id !== x.id && sameName(q.name, x.name); }) ||
                (p && p.consoles.some(function (q) { return q !== x && sameName(q.name, x.name); })));
            if (taken) note.push("There is already a console with this name.");
            // Only the model is left out: a console that vanishes from a mod
            // takes the saves that use it with it.
            if (x.model && !modelFits(x)) note.push("The new model must come out after the console and before it leaves.");
        } else if (kind === "topic") {
            if (!x.name.trim()) stop.push("Give the topic a name.");
            else {
                // The game turns a second topic with the same name down. One
                // from a made mod that runs right now only gets a note: it can
                // be the mod this one is a copy of, or its own older version.
                var all = [], text = "There is already a topic with this name.";
                try { all = Topics.topics; } catch (e) {}
                all = all.filter(function (q) { return q && q.id !== x.id && sameName(q.name, x.name); });
                if (all.some(function (q) { return String(q.id).indexOf(PREFIX) !== 0; }) || (p && p.topics.slice(0, p.topics.indexOf(x) < 0 ? p.topics.length : p.topics.indexOf(x)).some(function (q) { return sameName(q.name, x.name); }))) stop.push(text);
                else if (all.length) note.push(text);
            }
        } else {
            stop = eventStops(x, p);
            if (x.when === "after" && p && !leadersOf(p, x).length) stop.push("No answer leads to this event yet.");
            else if (x.when === "after" && p && !reached(p, x)) stop.push("The events that lead here cannot happen yet.");
            // The event itself works, only the link is left out.
            if (p && outcomes(x).some(function (o) { var t = o.next && byId(p.events, o.next); return t && t !== x && eventStops(t, p).length; })) note.push("An event it leads to is not finished yet.");
            if (p && outcomes(x).some(function (o) { return o.fx.some(function (f) { var t = f.k === "topic" && f.v && byId(p.topics, f.v); return t && problemsOf("topic", t, p).stop.length; }); })) note.push("A topic it teaches is not finished yet.");
        }
        return { stop: stop, note: note };
    }

    // ── The finished mod ────────────────────────────────────────────────────
    // Curly braces mean something in the game's texts ("{Reviews}" as a title
    // opens the review window) and some lists show names as HTML.
    function plain(s) { return String(s || "").replace(/\{/g, "(").replace(/\}/g, ")").replace(/</g, "‹").replace(/>/g, "›").trim(); }

    // A name: the game reads the one a player picked back from its button,
    // where spaces in a row are one.
    function oneLine(s) { return plain(s).replace(/\s+/g, " "); }
    // A topic's name also goes through the game's String.replace, where "$&"
    // and the like stand for something else, and is read back as HTML, where
    // "&copy" becomes a sign.
    var HTML_SIGN = /&(?=#|[a-z]+;|amp|lt|gt|quot|copy|reg|not|para|sect|deg|times|micro|cent|pound|yen|curren|shy|uml|eth|thorn|nbsp|divide|middot)/gi;
    function topicName(s) { return oneLine(s).replace(/\$(?=[$&'`\d])/g, "\uff04").replace(HTML_SIGN, "\uff06"); }

    // This function is not called here. Its source is written into the made
    // mod's main.js and called there with the mod's data, so it may use only
    // the game and its mod API.
    /* jshint -W098 */
    function runtime(D) {
        "use strict";
        function fileUrl(p) {
            p = String(p).replace(/\\/g, "/");
            var drive = /^([A-Za-z]:)(.*)$/.exec(p);
            if (!drive && p.charAt(0) !== "/") return p;
            return "file://" + (drive ? "/" + drive[1] : "") + (drive ? drive[2] : p).split("/").map(encodeURIComponent).join("/");
        }
        var root = GDT.getRelativePath();
        try {
            for (var i = 0; i < ModSupport.availableMods.length; i++) {
                if (ModSupport.availableMods[i].id === D.id && ModSupport.availableMods[i].folder) root = ModSupport.availableMods[i].folder;
            }
        } catch (e) {}
        root = fileUrl(root);
        function picture(name) { return name ? root + "/images/" + name : "./images/mod-image.png"; }

        // The game starts in year 1. All the Consoles adds a year 0; without
        // it, what belongs there comes at the start instead.
        var yearZero = false;
        try { yearZero = JSON.parse(DataStore.getValue("enabledMods")).indexOf("allconsoles2026") >= 0; } catch (e2) {}
        function inYearZero(d) { return d.charAt(0) === "0"; }
        function start(d, first) { return inYearZero(d) && !yearZero ? first : d; }

        var upgrades = [];
        D.consoles.forEach(function (c) {
            try {
                if (!yearZero && inYearZero(c.platformRetireDate)) return;
                var p = {}, skip = { img: 1, startYear1: 1, model: 1, news: 1, farewell: 1 };
                for (var k in c) if (c.hasOwnProperty(k) && !skip[k]) p[k] = c[k];
                p.iconUri = picture(c.img);
                p.acMaker = true;
                if (inYearZero(c.published) && !yearZero) {
                    p.published = "1/1/1";
                    p.startAmount = c.startYear1;
                    p.marketKeyPoints = c.marketKeyPoints.filter(function (q) { return !inYearZero(q.date); });
                }
                // The mod API turns year 0 down until All the Consoles has loaded.
                if (inYearZero(p.published) && !Checks.checkDate._acPrologue) Platforms.allPlatforms.push(p);
                else GDT.addPlatform(p);
                // The player's own news texts: All the Consoles puts them in the
                // game's release and closing notices, without it they come as
                // news of their own in the same week. What is out from the very
                // first week gets no notice from the game.
                if (yearZero && p.published !== "0/1/1") { if (c.news) p.acReleaseText = c.news; }
                else news(c, c.news, p.published, "news");
                if (yearZero) { if (c.farewell) p.acRetireText = c.farewell; }
                else news(c, c.farewell, c.platformRetireDate, "farewell");
                // Read by All the Consoles: the licence stays the first
                // model's, and older games keep the tech level of their time.
                if (c.model) p.acModel = { date: c.model.date, techLevel: c.model.tl, was: c.techLevel };
                if (c.model) upgrades.push({ p: p, date: c.model.date, now: { iconUri: c.model.img ? picture(c.model.img) : p.iconUri, techLevel: c.model.tl, developmentCosts: c.model.costs },
                    was: { iconUri: p.iconUri, techLevel: p.techLevel, developmentCosts: p.developmentCosts } });
            } catch (e) { try { Logger.LogModError("Mod Maker console", e, "Mod Maker console"); } catch (e2) {} }
        });
        function news(c, text, date, kind) {
            if (!text) return;
            GDT.addEvent({
                id: "modmaker-" + kind + "-" + c.id, maxTriggers: 1,
                trigger: function (company) {
                    try { var now = Math.floor(company.currentWeek), a = General.getWeekFromDateString(date); return now >= a && now < a + 4; } catch (e) { return false; }
                },
                getNotification: function () { return new Notification({ header: c.name, text: text, type: "AutoPopup", image: picture(kind === "farewell" && c.model && c.model.img ? c.model.img : c.img), acMaker: true, _acDescApplied: true, _acImgStamped: true }); }
            });
        }
        // The newer model from its date on. The game's platforms are shared by
        // every save, so a loaded save gets the model of its own week.
        function models() {
            var co = GameManager.company;
            if (!co) return;
            upgrades.forEach(function (u) {
                var set = Math.floor(co.currentWeek) >= General.getWeekFromDateString(u.date) ? u.now : u.was;
                for (var k in set) if (set[k] !== undefined && u.p[k] !== set[k]) u.p[k] = set[k];
            });
        }
        if (upgrades.length) [GDT.eventKeys.saves.loaded, GDT.eventKeys.saves.newGame, GDT.eventKeys.gameplay.weekProceeded].forEach(function (key) {
            GDT.on(key, function () { try { models(); } catch (e) {} });
        });

        if (D.topics.length) GDT.addTopics(D.topics.map(function (t) {
            var o = { id: t.id, name: t.name, genreWeightings: t.genreWeightings, audienceWeightings: t.audienceWeightings, iconUrl: picture(t.img) };
            // Read by All the Consoles for TAG's wider frames.
            if (t.img) { o.tagIconUrl = picture(t.wide); o.tagIconSqUrl = o.iconUrl; }
            return o;
        }));

        D.events.forEach(function (ev) {
            var from = start(ev.date, "1/1/2"), to = ev.until ? start(ev.until, "1/2/1") : null, YEAR = 48, NEXT = "-next", DONE = "-done";
            function week(d) { return General.getWeekFromDateString(d); }
            // Still on sale, with something left to earn.
            function sells(g) { return !!g && !g.soldOut && g.totalSalesCash > (g.currentSalesCash || 0); }
            // Every condition holds right now.
            function fits(co) {
                var log = co.gameLog || [];
                return ev.ifs.every(function (c) {
                    switch (c.k) {
                        case "fans": return (co.fans || 0) >= c.v;
                        case "cash": return co.cash >= c.v;
                        case "cashMax": return co.cash <= c.v;
                        case "games": return log.length >= c.v;
                        // As the reviews show it: a game at 9.5 can have four tens.
                        case "rating": return log.some(function (g) {
                            var r = g.reviews || [], sum = 0;
                            r.forEach(function (x) { sum += x.score; });
                            return (r.length ? sum / r.length : g.score) >= c.v;
                        });
                        case "staff": return co.staff.length >= c.v;
                        case "office": return co.currentLevel >= c.v;
                        case "genre": return log.some(function (g) { return (g.genre && g.genre.id === c.v) || (g.secondGenre && g.secondGenre.id === c.v); });
                        case "topic": return log.some(function (g) { return g.topic && g.topic.id === c.v; });
                        case "console": return log.some(function (g) { return (g.platforms || []).some(function (p) { return p && p.id === c.v; }); });
                        case "making": return !!co.currentGame;
                        case "selling": return log.some(sells);
                    }
                    return true;
                });
            }
            // An event comes by itself once, and each time an answer leads to
            // it. It waits at most a year for its conditions, so a save from
            // long after its date does not get it; one without a date waits as
            // long as it takes.
            function due(co) {
                var now = Math.floor(co.currentWeek), led = co.flags[ev.id + NEXT];
                if (typeof led === "number" && now < led + YEAR) return now >= led;
                if (co.flags[ev.id + DONE] || ev.when === "after") return false;
                if (ev.cid && !Platforms.allPlatforms.some(function (p) { return p.id === ev.cid; })) return false;
                var a = week(from);
                if (ev.when === "fits") return now >= a;
                if (!to) return now >= a && now < a + YEAR;
                // A random one is drawn the first time it is asked and kept in
                // the save as how far into the time that is left, and when it
                // was drawn. Not as a week: the first time is before the player
                // has chosen the game's length, which moves both dates.
                var b = Math.max(a, week(to)), drawn = co.flags[ev.id];
                if (now > b + YEAR) return false;
                if (!drawn) {
                    if (now > b) return false;
                    drawn = co.flags[ev.id] = [Math.random(), now];
                }
                var low = Math.min(b, Math.max(a, drawn[1]));
                return now >= low + Math.floor(drawn[0] * (b - low + 1));
            }
            function apply(co, f) {
                var game = co.currentGame;
                if (f.k === "cash") co.adjustCash(f.v, ev.title);
                else if (f.k === "fans") co.adjustFans(f.v);
                else if (f.k === "fansPct") co.adjustFans(Math.round((co.fans || 0) * f.v / 100));
                else if (f.k === "hype") { if (game) game.hypePoints = Math.max(0, (game.hypePoints || 0) + f.v); }
                else if (f.k === "rp") { co.researchPoints = Math.max(0, (co.researchPoints || 0) + f.v); points(); }
                else if (f.k === "bugs") { if (game) {
                    // While the game is being polished, fixed bugs still on
                    // their way to the counter are taken from it when they land.
                    var least = game.flags && game.flags.releaseReady ? Math.min(game.bugs || 0, GameManager.spawnedPoints || 0) : 0;
                    game.bugs = Math.max(least, (game.bugs || 0) + f.v); points();
                } }
                else if (f.k === "design" || f.k === "tech") {
                    var key = f.k === "design" ? "designPoints" : "technologyPoints";
                    if (game && game[key] > 0) { game[key] = Math.round(game[key] * (1 + f.v / 100)); points(); }
                }
                // What is left to earn, not what has been earned. The game
                // pays it out along its own curve.
                else if (f.k === "sales") (co.gameLog || []).filter(sells).forEach(function (g) {
                    var flags = g.flags || {}, had = g.currentSalesCash || 0, was = g.totalSalesCash, part = 1 + f.v / 100, held = flags.acKillerApp, lost = flags.acPeerH2H;
                    // An MMO never runs out by itself: with nothing left it
                    // goes the way of the game's own "Take off market".
                    if (flags.mmo && part <= 0) { flags.saleCancelled = true; return; }
                    // The coming week is drawn already and is paid in any case.
                    g.totalSalesCash = Math.floor(Math.max(Math.min(was, had + (g.nextSalesCash || 0) / (flags.royaltyRate || 1)), had + (was - had) * part));
                    // All the Consoles pays a part of some games' sales later,
                    // and counts a loss against another studio from its first sum.
                    if (held && held.s && held.P > held.rel) held.P = held.rel + Math.floor((held.P - held.rel) * part);
                    if (lost && lost.base && lost.base.cash > 0) lost.base.cash = Math.round(lost.base.cash * g.totalSalesCash / was);
                });
                else if (f.k === "topic") learn(co, f.v);
            }
            function points() { try { VisualsManager.updatePoints(); } catch (e) {} }
            // A topic the studio does not have: this one, or one of those the
            // game would offer next. One that is being researched is left
            // alone, or it would have been paid for in vain.
            function learn(co, id) {
                var busy = GameManager.currentResearches || [], list;
                function free(t) {
                    return !!t && !co.topics.some(function (x) { return x && x.id === t.id; }) && !busy.some(function (r) { return r && r.topicId === t.id; });
                }
                list = (id ? Topics.topics.filter(function (t) { return t.id === id; }) : General.getTopicsAvailableForResearch(co) || []).filter(free);
                if (!list.length) return;
                var t = list[Math.min(list.length - 1, Math.floor(roll(co) * list.length))];
                co.topics.push(t);
                // The game's own words, which it has in every language.
                told.push(new Notification({
                    header: "Research complete".localize("heading"), text: "You have successfully researched a new topic: '{0}'.".localize().format(t.name),
                    image: t.iconUrl || "./images/topic icons/icon_topic_" + String(t.id).toLowerCase() + ".png",
                    type: "AutoPopup", acMaker: true, _acDescApplied: true, _acImgStamped: true
                }));
            }
            function roll(co) { return co.getRandom ? co.getRandom() : Math.random(); }
            var told = [];
            function notice(text, extra) {
                // AutoPopup: an event the message settings could send to the
                // side list would be dismissed there without its effects.
                // The other three keep All the Consoles from reading the
                // text as platform news.
                var n = { header: ev.title, text: text, type: "AutoPopup", acMaker: true, _acDescApplied: true, _acImgStamped: true };
                if (ev.img) n.image = picture(ev.img);
                for (var k in extra) if (extra.hasOwnProperty(k)) n[k] = extra[k];
                return new Notification(n);
            }
            GDT.addEvent({
                id: ev.id,
                trigger: function (company) { try { return !!company && due(company) && fits(company); } catch (e) { return false; } },
                getNotification: function (company) {
                    // Asked for once each time the event happens.
                    var co = company || GameManager.company;
                    co.flags[ev.id + DONE] = 1;
                    delete co.flags[ev.id + NEXT];
                    var labels = ev.answers.map(function (a) { return a.text; });
                    return notice(ev.text, labels.length > 1 ? { sourceId: ev.id, options: labels } : { sourceId: ev.id, buttonText: labels[0] || "OK".localize() });
                },
                complete: function (index) {
                    var co = GameManager.company, a = ev.answers[ev.answers.length === 1 ? 0 : index];
                    if (!co || !a) return;
                    var o = a;
                    if (a.bad && roll(co) * 100 >= a.chance) o = a.bad;
                    told = [];
                    o.fx.forEach(function (f) { try { apply(co, f); } catch (e) {} });
                    // One that has happened before comes back after a month at
                    // the earliest, so no circle of events holds the player.
                    if (o.next) co.flags[o.next + NEXT] = Math.floor(co.currentWeek) + Math.max(o.wait * 4, co.flags[o.next + DONE] ? 4 : 0);
                    if (o.reply) co.activeNotifications.addRange(notice(o.reply, {}).split());
                    if (told.length) co.activeNotifications.addRange(told);
                }
            });
        });
    }
    /* jshint +W098 */

    // JSON that survives any encoding the script tag might guess.
    function asciiJson(o) {
        return JSON.stringify(o, null, 1).replace(/[\u007f-\uffff]/g, function (ch) { return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4); });
    }
    function finished(p) {
        var data = { id: p.id, consoles: [], topics: [], events: [] }, left = 0;
        p.consoles.forEach(function (c) {
            if (problemsOf("console", c, p).stop.length) { left++; return; }
            var v = valuesOf(c), shape = platformShape(c, v);
            var o = {
                id: c.id, name: oneLine(c.name), company: oneLine(c.company) || oneLine(p.author) || "-",
                startAmount: v.startAmount, unitsSold: v.unitsSold, marketKeyPoints: v.marketKeyPoints,
                licencePrize: v.licencePrize, developmentCosts: v.developmentCosts,
                published: c.pub, platformRetireDate: c.ret || NEVER,
                genreWeightings: c.genres.slice(), audienceWeightings: c.audience.slice(), techLevel: c.tl,
                img: c.img, startYear1: wk(c.pub) < 0 ? r3(curveAt(shape, 0) || v.startAmount) : v.startAmount
            };
            if (c.news.trim()) o.news = plain(c.news);
            if (c.farewell.trim() && c.ret) o.farewell = plain(c.farewell);
            if (c.model && modelFits(c)) o.model = { date: c.model.date, img: c.model.img, tl: c.model.tl, costs: v.modelCosts };
            data.consoles.push(o);
        });
        p.topics.forEach(function (t) {
            if (problemsOf("topic", t, p).stop.length) { left++; return; }
            data.topics.push({ id: t.id, name: topicName(t.name), img: t.img, wide: t.img ? wideName(t.img) : "", genreWeightings: t.genres.slice(), audienceWeightings: t.audience.slice() });
        });
        var good = {};
        p.events.forEach(function (e) { good[e.id] = !problemsOf("event", e, p).stop.length; });
        function brings(o) {
            var out = { reply: plain(o.reply), fx: o.fx.filter(function (f) { return f.v || f.k === "topic"; }).map(function (f) { return { k: f.k, v: FX[f.k].topic || FX[f.k].pct ? f.v : Math.round(f.v) }; }) };
            if (o.next && good[o.next]) { out.next = o.next; out.wait = o.wait; }
            return out;
        }
        p.events.forEach(function (e) {
            if (!good[e.id]) { left++; return; }
            var o = { id: e.id, title: plain(e.title), text: plain(e.text), img: e.img, when: e.when, date: e.date, ifs: e.ifs.map(function (c) { return { k: c.k, v: c.v }; }), answers: e.answers.map(function (a) {
                var out = brings(a);
                out.text = plain(a.text);
                if (a.bad) { out.chance = a.chance; out.bad = brings(a.bad); }
                return out;
            }) };
            if (e.when === "random") o.until = e.until;
            // Counted on the 30-year calendar, so longer games stretch it as
            // they stretch the console's own dates.
            if (e.when === "console") { o.cid = e.cid; o.date = dateOf(wk(byId(p.consoles, e.cid).pub) + e.months * 4); }
            data.events.push(o);
        });
        return { data: data, left: left };
    }
    function mainJs(p, data) {
        return "// Made with the Mod Maker in All the Consoles. Open the mod there to change it:\n" +
            "// everything written here by hand is replaced the next time it is saved.\n" +
            "(" + runtime.toString() + ")(" + asciiJson(data) + ");\n";
    }
    function packageJson(p) {
        return {
            id: p.id, name: p.name.trim() || "Mod", version: p.version, author: p.author.trim() || "-", url: "",
            description: p.description.trim() || p.name.trim() || "Mod", main: "./main.js",
            dependencies: { "gdt-modAPI": "0.1.x" }, image: "image.png"
        };
    }

    // ── Files ───────────────────────────────────────────────────────────────
    // The folder ModSupport.init reads mods from.
    function modsDir() {
        if (ACM.modMaker && ACM.modMaker.dirOverride) return ACM.modMaker.dirOverride;
        var path = nodePath(), cwd = path.dirname(process.execPath), mac = "/Contents/Frameworks/node-webkit", at = cwd.lastIndexOf(mac);
        if (at > -1) cwd = cwd.substr(0, at) + "/Contents/Resources/app.nw";
        return path.join(cwd, "mods");
    }
    function bytes(base64) { var B = typeof Buffer !== "undefined" ? Buffer : require("buffer").Buffer; return new B(base64, "base64"); }
    function ensureDir(d) { var fs = nodeFs(); if (!fs.existsSync(d)) fs.mkdirSync(d); }
    // Written beside the old file first: an interrupted write leaves the old one.
    function writeFile(file, data) {
        var fs = nodeFs(), tmp = file + ".tmp";
        fs.writeFileSync(tmp, data);
        try { fs.renameSync(tmp, file); }
        catch (e) { fs.writeFileSync(file, data); try { fs.unlinkSync(tmp); } catch (e2) {} }
    }
    function fileUrl(p) {
        p = String(p).replace(/\\/g, "/");
        var drive = /^([A-Za-z]:)(.*)$/.exec(p);
        return "file://" + (drive ? "/" + drive[1] : "") + (drive ? drive[2] : p).split("/").map(encodeURIComponent).join("/");
    }
    function folderName(name) {
        var s = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").substr(0, 32);
        return "modmaker_" + (s ? s + "_" : "") + hex(4);
    }
    // Pictures picked since the last save, by file name, as data URLs.
    function pending(p) { if (!p._pics) hide(p, "_pics", {}); return p._pics; }
    function hide(p, key, value) { Object.defineProperty(p, key, { value: value, writable: true, configurable: true, enumerable: false }); }
    function pictureUrl(p, name) {
        if (!name) return "";
        var d = pending(p)[name];
        return d || (p._dir ? fileUrl(nodePath().join(p._dir, "images", name)) : "");
    }

    function projectFile(dir) { return dir + EXT; }
    function readProject(dir) {
        var fs = nodeFs(), path = nodePath(), p = null;
        try { p = clean(JSON.parse(String(fs.readFileSync(projectFile(dir), "utf8")).replace(/^\ufeff/, ""))); } catch (e) { p = null; }
        if (!p) return null;
        hide(p, "_dir", dir);
        pictured(p).forEach(function (x) {
            if (x.img && !fs.existsSync(path.join(dir, "images", x.img))) { x.img = ""; x.imgName = ""; }
        });
        return p;
    }
    // Every made mod, the last edited first. A project that cannot be read is
    // listed too, so it does not vanish silently.
    function list() {
        var fs = nodeFs(), path = nodePath(), out = [], names = [];
        try { names = fs.readdirSync(modsDir()); } catch (e) {}
        names.forEach(function (n) {
            if (n.length <= EXT.length || n.slice(-EXT.length) !== EXT) return;
            n = n.slice(0, -EXT.length);
            var dir = path.join(modsDir(), n), p = readProject(dir);
            out.push(p ? { dir: dir, project: p } : { dir: dir, project: null, name: n });
        });
        made = out.length;
        return out.sort(function (a, b) { return ((b.project && b.project.edited) || 0) - ((a.project && a.project.edited) || 0); });
    }
    var made = 0;

    // The entry the game's mod list reads, so a mod saved now is in the list
    // without a restart.
    function register(p) {
        try {
            var mods = ModSupport.availableMods, pack = packageJson(p), mine = null;
            for (var i = 0; i < mods.length; i++) if (mods[i] && mods[i].id === p.id) mine = mods[i];
            if (mine && mine.isWorkshop) return;
            if (!mine) { mine = { active: false }; mods.push(mine); }
            for (var k in pack) if (pack.hasOwnProperty(k)) mine[k] = pack[k];
            mine.folder = String(p._dir).replace(/\\/g, "/");
            mine.image = nodeFs().existsSync(nodePath().join(p._dir, "image.png")) ? mine.folder + "/image.png" : "./images/mod-image.png";
        } catch (e) {}
    }

    // Saves the project and the finished mod. Returns "" or what went wrong.
    function save(p) {
        var fs = nodeFs(), path = nodePath();
        try {
            if (!fs) return "no file access";
            ensureDir(modsDir());
            if (!p._dir) {
                var dir;
                do { dir = path.join(modsDir(), folderName(p.name)); } while (fs.existsSync(dir) || fs.existsSync(projectFile(dir)));
                hide(p, "_dir", dir);
            }
            ensureDir(p._dir);
            // The game prefers the Workshop copy when both have the same
            // version, so a mod opened again gets a new one with its first save.
            if (!p._bumped) {
                if (fs.existsSync(projectFile(p._dir))) {
                    var v = p.version.split(".");
                    p.version = v[0] + "." + v[1] + "." + (+v[2] + 1);
                }
                hide(p, "_bumped", true);
            }
            // An upload that finished while the mod was open here has noted its
            // Workshop item in the file.
            if (!p.ws) { var onDisk = readProject(p._dir); if (onDisk) p.ws = onDisk.ws; }
            p.edited = Date.now();
            var pics = pending(p), dirPics = path.join(p._dir, "images"), used = picturesIn(p);
            for (var name in pics) {
                if (!pics.hasOwnProperty(name) || !used[name]) continue;
                ensureDir(dirPics);
                writeFile(path.join(dirPics, name), bytes(pics[name].split(",")[1]));
            }
            writeFile(projectFile(p._dir), JSON.stringify(p, null, 1));
            var fin = finished(p);
            writeFile(path.join(p._dir, "main.js"), mainJs(p, fin.data));
            writeFile(path.join(p._dir, "package.json"), JSON.stringify(packageJson(p), null, 4));
            hide(p, "_left", fin.left);
            hide(p, "_pics", {});
            // The running game shows the pictures it started with.
            if (!runsNow(p.id)) tidy(p);
            register(p);
            return "";
        } catch (e) { return String((e && e.message) || e); }
    }

    function runsNow(id) { try { return ModSupport.currentMods.indexOf(id) >= 0; } catch (e) { return false; } }
    // Removes pictures nothing uses any more; only names this file gives.
    function tidy(p) {
        var fs = nodeFs(), path = nodePath(), dir = path.join(p._dir, "images"), used = picturesIn(p);
        try {
            if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(function (f) {
                if (OWN_PICTURE.test(f) && !used[f]) try { fs.unlinkSync(path.join(dir, f)); } catch (e) {}
            });
        } catch (e2) {}
    }

    function copy(p, name) {
        var c = clean(JSON.parse(JSON.stringify(p))), fs = nodeFs(), path = nodePath();
        c.id = PREFIX + hex(12); c.name = name; c.version = "1.0.0"; c.ws = "";
        // New ids, and everything that pointed at the old ones follows.
        var ids = {};
        c.consoles.forEach(function (x) { x.id = ids[x.id] = guid(); });
        c.topics.forEach(function (x) { x.id = ids[x.id] = PREFIX + "topic-" + hex(12); });
        c.events.forEach(function (x) { x.id = ids[x.id] = PREFIX + "event-" + hex(12); });
        c.events.forEach(function (e) {
            if (e.cid) e.cid = ids[e.cid] || "";
            e.ifs.forEach(function (q) { if (ids[q.v]) q.v = ids[q.v]; });
            outcomes(e).forEach(function (o) {
                if (o.next) o.next = ids[o.next] || "";
                o.fx.forEach(function (f) { if (ids[f.v]) f.v = ids[f.v]; });
            });
        });
        function bring(name) { pending(c)[name] = "data:image/png;base64," + fs.readFileSync(path.join(p._dir, "images", name)).toString("base64"); }
        pictured(c).forEach(function (x) {
            if (!x.img) return;
            try { bring(x.img); } catch (e) { x.img = ""; x.imgName = ""; }
        });
        c.topics.forEach(function (t) { if (t.img) try { bring(wideName(t.img)); } catch (e) {} });
        return c;
    }

    // Removes only the files this file writes; anything else a player put in
    // the folder stays, and with it the folder.
    function remove(dir, id) {
        var fs = nodeFs(), path = nodePath(), pics = path.join(dir, "images");
        function drop(f) { try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch (e) {} }
        try {
            if (!fs.existsSync(projectFile(dir))) return "not a made mod";
            if (id) {
                var mods = ModSupport.availableMods;
                for (var i = mods.length - 1; i >= 0; i--) if (mods[i] && mods[i].id === id && !mods[i].isWorkshop) { ModSupport.disableMod(mods[i]); mods.splice(i, 1); }
                // The game's save looks every running mod up in the list.
                var run = ModSupport.currentMods || [];
                for (var j = run.length - 1; j >= 0; j--) if (run[j] === id) run.splice(j, 1);
            }
            if (fs.existsSync(pics)) {
                fs.readdirSync(pics).forEach(function (f) { if (OWN_PICTURE.test(f)) drop(path.join(pics, f)); });
                try { fs.rmdirSync(pics); } catch (e2) {}
            }
            // image-Thumbnail.png is the game's uploader's.
            if (fs.existsSync(dir)) fs.readdirSync(dir).forEach(function (f) { if (/^(main\.js|package\.json|image(-Thumbnail)*\.png)(\.tmp)?$/.test(f)) drop(path.join(dir, f)); });
            try { fs.rmdirSync(dir); } catch (e3) {}
            if (fs.existsSync(path.join(dir, "package.json"))) return "the files are in use";
            drop(projectFile(dir));
            return fs.existsSync(projectFile(dir)) ? "the files are in use" : "";
        } catch (e) { return String((e && e.message) || e); }
    }

    // ── Pictures ────────────────────────────────────────────────────────────
    var PIC = 256;
    // Reads a picture from disk and fits it into 256 × 256 with a transparent
    // surround, the size of the mod's own pictures. Read as bytes first: a
    // picture loaded from another folder's file:// address would lock the
    // canvas against toDataURL.
    // wide: a topic's picture, which also gets TAG's wide twin.
    function importPicture(p, file, cb, wide) {
        var type = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", bmp: "bmp", webp: "webp" }[String(file).toLowerCase().split(".").pop()];
        if (!type) { cb("type"); return; }
        var data;
        try { data = "data:image/" + type + ";base64," + nodeFs().readFileSync(file).toString("base64"); } catch (e) { cb("read"); return; }
        var img = new Image();
        img.onload = function () {
            try {
                var c = document.createElement("canvas"), g = c.getContext("2d");
                c.width = c.height = PIC;
                var src = shrink(img, PIC), f = Math.min(PIC / src.width, PIC / src.height, 4), w = Math.max(1, Math.round(src.width * f)), h = Math.max(1, Math.round(src.height * f));
                g.drawImage(src, Math.round((PIC - w) / 2), Math.round((PIC - h) / 2), w, h);
                var name = "pic_" + hex(10) + ".png";
                pending(p)[name] = c.toDataURL("image/png");
                if (wide) pending(p)[wideName(name)] = wideTwin(img);
                cb("", name);
            } catch (e) { cb("read"); }
        };
        img.onerror = function () { cb("read"); };
        img.src = data;
    }
    // 236 × 138, TAG's frame in its topic picker: the picture fills it with its
    // middle; one that is much taller than the frame, or see-through, stands
    // whole on a plain ground instead.
    var WIDE_W = 236, WIDE_H = 138;
    function wideTwin(img) {
        var c = document.createElement("canvas"), g = c.getContext("2d");
        c.width = WIDE_W; c.height = WIDE_H;
        var src = shrink(img, WIDE_W), clear = false;
        try { g.drawImage(src, 0, 0, 1, 1); clear = g.getImageData(0, 0, 1, 1).data[3] < 250; g.clearRect(0, 0, 1, 1); } catch (e) {}
        var fill = !clear && src.width >= src.height * 0.9;
        var f = fill ? Math.max(WIDE_W / src.width, WIDE_H / src.height) : Math.min(WIDE_W / src.width, WIDE_H / src.height) * 0.94;
        if (!fill) { var gr = g.createLinearGradient(0, 0, 0, WIDE_H); gr.addColorStop(0, "#e9f1f5"); gr.addColorStop(1, "#b9c9d2"); g.fillStyle = gr; g.fillRect(0, 0, WIDE_W, WIDE_H); }
        g.drawImage(src, (WIDE_W - src.width * f) / 2, (WIDE_H - src.height * f) / 2, src.width * f, src.height * f);
        return c.toDataURL("image/png");
    }
    // Halves a large picture step by step: one big step skips pixels.
    function shrink(img, target) {
        var cur = img, w = img.width, h = img.height;
        while (Math.max(w, h) > target * 2) {
            var c = document.createElement("canvas");
            c.width = w = Math.max(1, Math.round(w / 2)); c.height = h = Math.max(1, Math.round(h / 2));
            c.getContext("2d").drawImage(cur, 0, 0, w, h);
            cur = c;
        }
        return cur;
    }

    // The mod's own picture: its first console or event picture and its name
    // on the game's orange rays. Always calls back.
    function drawCover(p, cb) {
        var done = false, S = 512, first = "";
        pictured(p).some(function (x) { first = x.img ? pictureUrl(p, x.img) : ""; return !!first; });
        function finish(img) {
            if (done) return;
            done = true;
            try {
                var c = document.createElement("canvas"), g = c.getContext("2d"), i;
                c.width = c.height = S;
                g.fillStyle = "#f7941d"; g.fillRect(0, 0, S, S);
                g.fillStyle = "#fbb040";
                for (i = 0; i < 12; i++) {
                    var a = i * Math.PI / 6;
                    g.beginPath(); g.moveTo(S / 2, S * 0.45);
                    g.lineTo(S / 2 + Math.cos(a) * S * 1.5, S * 0.45 + Math.sin(a) * S * 1.5);
                    g.lineTo(S / 2 + Math.cos(a + Math.PI / 12) * S * 1.5, S * 0.45 + Math.sin(a + Math.PI / 12) * S * 1.5);
                    g.closePath(); g.fill();
                }
                if (img) g.drawImage(img, S * 0.16, S * 0.05, S * 0.68, S * 0.68);
                var text = p.name.trim() || "Mod", size = 76, font = function () { g.font = "bold " + size + "px 'Segoe UI', 'Open Sans', sans-serif"; };
                font();
                while (size > 26 && g.measureText(text).width > S * 0.9) { size -= 2; font(); }
                while (text.length > 4 && g.measureText(text).width > S * 0.9) text = text.substr(0, text.length - 2) + "…";
                g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
                var ty = img ? S * 0.86 : S * 0.5;
                g.lineWidth = Math.max(8, size / 6); g.strokeStyle = "#7a3a00"; g.strokeText(text, S / 2, ty);
                g.fillStyle = "#ffffff"; g.fillText(text, S / 2, ty);
                writeFile(nodePath().join(p._dir, "image.png"), bytes(c.toDataURL("image/png").split(",")[1]));
                register(p);
            } catch (e) {}
            if (cb) cb();
        }
        if (!first) { finish(null); return; }
        // From bytes, for the same reason as importPicture.
        try {
            if (first.indexOf("data:") !== 0) {
                var name = decodeURIComponent(first.split("/").pop());
                first = "data:image/png;base64," + nodeFs().readFileSync(nodePath().join(p._dir, "images", name)).toString("base64");
            }
        } catch (e) { finish(null); return; }
        var im = new Image();
        im.onload = function () { finish(im); };
        im.onerror = function () { finish(null); };
        im.src = first;
        setTimeout(function () { finish(null); }, 4000);
    }

    // ── Trying it and the Workshop ──────────────────────────────────────────
    function entryOf(p) {
        for (var i = 0; i < ModSupport.availableMods.length; i++) if (ModSupport.availableMods[i].id === p.id) return ModSupport.availableMods[i];
        return null;
    }
    function isOn(p) { var m = entryOf(p); return !!(m && m.active); }
    function turnOn(p) {
        var m = entryOf(p);
        if (!m) { register(p); m = entryOf(p); }
        if (m) ModSupport.enableMod(m);
        return !!(m && m.active);
    }
    function canUpload() {
        try { return GameFlags.IS_STEAM === true && typeof Greenworks !== "undefined" && !!Greenworks.available; } catch (e) { return false; }
    }
    // The game's upload form takes its folder from a file field, which a page
    // cannot fill. As a text field it can hold the path, and the form reads it
    // the same way; the field turns back when the mods window closes, or when
    // the player presses the form's own browse button.
    function fillFileField(sel, value) {
        var el = $("#modsPanel").find(sel)[0];
        if (!el) return;
        function back() {
            clearInterval(t);
            el.removeEventListener("click", browse, true);
            el.value = ""; el.readOnly = false; el.type = "file";
        }
        function browse(e) { e.preventDefault(); e.stopPropagation(); back(); el.click(); }
        el.type = "text"; el.readOnly = true; el.value = value;
        $(el).trigger("change");
        el.addEventListener("click", browse, true);
        var seen = Date.now(), t = setInterval(function () {
            var panel = document.getElementById("modsPanel");
            if (panel && (panel.offsetWidth || panel.offsetHeight)) { seen = Date.now(); return; }
            if (Date.now() - seen >= 1500) back();
        }, 500);
    }
    function sameItem(a, b) {
        a = Number(a); b = Number(b);
        // Greenworks returns ids above 2^31 as signed 32-bit numbers.
        if (a < 0) a += 4294967296;
        if (b < 0) b += 4294967296;
        return a > 0 && a === b;
    }
    // Opens the game's own upload page with everything filled in. Publishing
    // stays the player's own click there. A mod that was published before goes
    // to the update page with its item picked; lost() is called when the
    // player's list on the Workshop has come and the item is not in it.
    function openUpload(p, lost) {
        var folder = String(p._dir).replace(/\\/g, "/"), cover = folder + "/image.png", $panel = $("#modsPanel");
        UI.toggleModsPanel();
        if (!p.ws) {
            $panel.find("#modsPanelButtonUpload").click();
            fillFileField("#ugcModFolder", folder);
            fillFileField("#ugcModImage", cover);
            return;
        }
        $panel.find("#modsPanelButtonUpdate").click();
        var t0 = Date.now(), t = setInterval(function () {
            var li = null, waiting = "Please wait...".localize(), $all = $panel.find("#ugcMods li"), come = $all.length > 0;
            $all.each(function () {
                if (sameItem($(this).attr("wsId"), p.ws)) li = this;
                if (!$(this).attr("wsId") && $(this).text() === waiting) come = false;
            });
            if (!$panel.is(":visible")) { clearInterval(t); return; }
            if (!li && !come && Date.now() - t0 < 60000) return;
            clearInterval(t);
            if (!li) { if (come && lost) lost(); return; }
            $(li).click();
            $panel.find("#ugcModTitleUpd").val(p.name.trim());
            if (p.description.trim()) $panel.find("#ugcModDescUpd").val(p.description.trim());
            fillFileField("#ugcModFolderUpd", folder);
            fillFileField("#ugcModImageUpd", cover);
        }, 300);
    }
    // ── What the statistics say ─────────────────────────────────────────────
    // playStats.js sends these for a player who shares statistics: how often
    // the Mod Maker was used, and how many of each kind of thing were made
    // with it. Numbers only, never a name, a text, a picture or an item.
    var USE = "modmaker-use";
    function useStore() { try { return GDT.getDataStore("allconsoles2026").settings; } catch (e) { return null; } }
    // what: open, tries, uploads, updates or ex0 ... (a ready-made event taken);
    // "" only says that something was made or changed.
    function noteUse(what) {
        var s = useStore();
        if (!s) return;
        var u = s[USE] && typeof s[USE] === "object" ? s[USE] : (s[USE] = {});
        if (what) u[what] = (u[what] || 0) + 1;
        u.t = Date.now();
        try { DataStore.saveSettings(); } catch (e) {}
    }
    // When it was last used, so that a report goes out for it (0 = never).
    function usedAt() { var s = useStore(); return (s && s[USE] && s[USE].t) || 0; }
    function usage() {
        var s = useStore(), u = (s && s[USE]) || {}, o = { open: u.open || 0, tries: u.tries || 0, uploads: u.uploads || 0, updates: u.updates || 0,
            mods: 0, shared: 0, on: 0, consoles: 0, topics: 0, events: 0, left: 0, models: 0, pics: 0, leads: 0, wrong: 0, fx: {}, ifs: {}, when: {}, ex: {} };
        function one(t, k) { t[k] = (t[k] || 0) + 1; }
        for (var i = 0; i < EXAMPLES.length; i++) if (u["ex" + i]) o.ex["e" + i] = u["ex" + i];
        list().forEach(function (x) {
            var p = x.project;
            if (!p) return;
            o.mods++;
            if (p.ws) o.shared++;
            if (isOn(p)) o.on++;
            o.consoles += p.consoles.length; o.topics += p.topics.length; o.events += p.events.length;
            o.left += finished(p).left;
            o.pics += pictured(p).filter(function (q) { return q.img; }).length;
            p.consoles.forEach(function (c) { if (c.model) o.models++; });
            p.events.forEach(function (e) {
                one(o.when, e.when);
                e.ifs.forEach(function (q) { one(o.ifs, q.k); });
                var out = outcomes(e);
                if (out.some(function (q) { return q.next; })) o.leads++;
                if (e.answers.some(function (a) { return a.bad; })) o.wrong++;
                out.forEach(function (q) { q.fx.forEach(function (f) { one(o.fx, f.k); }); });
            });
        });
        return o;
    }

    // Remembers which Workshop item a made mod became.
    function noteUpload(folder, id) {
        try {
            var dir = nodePath().resolve(String(folder)), p = readProject(dir), n = Number(id);
            if (!p || !n) return;
            if (n < 0) n += 4294967296;
            p.ws = String(n);
            writeFile(projectFile(dir), JSON.stringify(p, null, 1));
            noteUse("uploads");
        } catch (e) {}
    }
    // The item is gone from the Workshop: the next upload makes a new one.
    function forgetUpload(p) {
        p.ws = "";
        try { writeFile(projectFile(p._dir), JSON.stringify(p, null, 1)); } catch (e) {}
    }
    function wrapPublish() {
        if (typeof Greenworks === "undefined" || !Greenworks || typeof Greenworks.createArchiveAndPublish !== "function" || Greenworks.createArchiveAndPublish._acMm) return;
        var orig = Greenworks.createArchiveAndPublish;
        var w = function (a, status, ok) {
            var folder = a && a.folder;
            return orig.call(this, a, status, function (r) {
                noteUpload(folder, r && r.id);
                if (ok) return ok.apply(this, arguments);
            });
        };
        w._acMm = true;
        Greenworks.createArchiveAndPublish = w;
        // A made mod's update, for the statistics.
        var update = Greenworks.createArchiveAndPublishUpdate;
        if (typeof update !== "function") return;
        Greenworks.createArchiveAndPublishUpdate = function (a, status, ok) {
            var made = !!(a && a.folder && readProject(nodePath().resolve(String(a.folder))));
            return update.call(this, a, status, function () {
                if (made) noteUse("updates");
                if (ok) return ok.apply(this, arguments);
            });
        };
    }

    // The game's Steam library returns an item's number as a signed 32-bit
    // integer and reads the number it is given as text. An item above 2^31,
    // as every new one is, then comes back as "-429644012", which is no item:
    // the update changes nothing and still ends with "Update done", and the
    // item's page does not open. The number is written out before each call.
    function itemId(v) { var n = Number(v); return n < 0 && n >= -2147483648 ? String(n + 4294967296) : v; }
    function wrapItemIds() {
        if (typeof Greenworks === "undefined" || !Greenworks) return;
        ["createArchiveAndPublishUpdate", "showOverlay", "unsubscribe"].forEach(function (name) {
            var orig = Greenworks[name];
            if (typeof orig !== "function" || orig._acItemId) return;
            var w = function (a) {
                var args = Array.prototype.slice.call(arguments);
                if (args.length) {
                    if (a && typeof a === "object") { args[0] = $.extend({}, a, { pid: itemId(a.pid) }); }
                    else args[0] = itemId(a);
                }
                return orig.apply(this, args);
            };
            w._acItemId = true;
            Greenworks[name] = w;
        });
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { wrapPublish(); wrapItemIds(); try { list().forEach(function (x) { if (x.project) tidy(x.project); }); } catch (e) {} });
    }

    ACM.modMaker = {
        PREFIX: PREFIX, FX: FX, IFS: IFS, WHENS: WHENS, MAX_CONSOLES: MAX_CONSOLES, MAX_EVENTS: MAX_EVENTS, MAX_TOPICS: MAX_TOPICS, MAX_ANSWERS: MAX_ANSWERS, MAX_EFFECTS: MAX_EFFECTS, MAX_IFS: MAX_IFS,
        wk: wk, dateOf: dateOf, realMonth: realMonth, valuesOf: valuesOf, factsOf: factsOf, problemsOf: problemsOf,
        newProject: newProject, newConsole: newConsole, newModel: newModel, newTopic: newTopic, newEvent: newEvent, newAnswer: newAnswer, newOutcome: newOutcome, clean: clean, EXAMPLES: EXAMPLES, example: example, twin: twin, copyName: copyName,
        readNumber: readNumber, topicVerdict: topicVerdict, gameTopics: gameTopics, gameConsoles: gameConsoles, pictured: pictured, leadersOf: leadersOf, unlink: unlink, byId: byId,
        list: list, readProject: readProject, save: save, copy: copy, remove: remove, finished: finished, modsDir: modsDir,
        importPicture: importPicture, pictureUrl: pictureUrl, drawCover: drawCover,
        isOn: isOn, turnOn: turnOn, canUpload: canUpload, openUpload: openUpload, noteUpload: noteUpload, forgetUpload: forgetUpload, wrapPublish: wrapPublish, wrapItemIds: wrapItemIds, itemId: itemId, noteUse: noteUse, usedAt: usedAt, usage: usage,
        count: function () { return made; }
    };
})();
