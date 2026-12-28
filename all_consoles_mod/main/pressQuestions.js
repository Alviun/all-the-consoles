// ******************************************************************************************
// FILE: pressQuestions.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// The press around vanilla's Media Enquiry (made rarer by lateEvents.js).
//
// 1. Outlets. Vanilla picks the caller from ten magazines, TV shows from
//    displayed year 10 and blogs from year 16, but its source list calls
//    f.concat(d) and f.concat(k) without keeping the result, so only the
//    magazines ever called. The wrapped list returns all three as intended
//    (vanilla's TV shows and blogs are copied here, since the closure keeps
//    them out of reach) and adds a tabloid from year 1, podcasts from year
//    23 (2004) and streamers from year 29 (2011). OUTLET_TOUGH sets how often
//    each kind asks a tough follow-up question; the tabloid asks most.
//
// 2. Tough follow-up questions. A week after an agreed interview, the outlet
//    may ask one question about the studio's situation:
//      bugs      the previous game shipped with many bugs (ratio of bugs to
//                design and technology BUGGY_RATIO or more);
//      exclusive the game is on one platform of a known maker;
//      crunch    staff are CRUNCH_OVERDUE weeks or more past their vacation;
//      rival     an AI studio released a game in the same genre in the last
//                RIVAL_WINDOW weeks, scored SEQUEL_MIN or more;
//      date      the game's progress allows an estimate of its release;
//      sequel    the game is a sequel to a game scored SEQUEL_MIN or more.
//    The bold answer adds BOLD_HYPE and is a promise the press checks:
//    a clean launch (bug ratio CLEAN_RATIO or less), no port to another
//    maker's platform for EXCLUSIVE_WEEKS after release, a better score than
//    the rival's game, release by the named date, a score at least the
//    original's. Kept: KEPT_FANS (HARD_KEPT_FANS for the rival and sequel
//    promises); broken: BROKEN_FANS and, for a promise about the game
//    itself, BROKEN_SALES of its sales. The measured answer changes nothing.
//    Crunch has no measured answer: denying it is checked after
//    CRUNCH_CHECK weeks (a staffer still CRUNCH_STILL weeks past their
//    vacation is a scandal, CRUNCH_SCANDAL of the fans), promising time off
//    after CRUNCH_TIMEOFF weeks (every staffer named then must have had one).
//
// Frequency: TOUGH.chance times the outlet's toughness per agreed interview,
// at most TOUGH.max, only when a question fits, at least TOUGH.gapYears
// between two questions and TOUGH.repeatYears before the same question
// comes back. With about 0.45 interviews a year, 95 % of them agreed, and an
// average chance near 0.38 over the outlets of any era, that is about one
// tough question every six or seven years.
//
// State: company.flags.acPressQs = { q: the queued question, asked:
// {question: year}, lastYear, promises: [...] }; game.flags.acDevSeen =
// {w, p} (week and progress when the game was first seen, for the date
// estimate) and acPressCut (a broken date promise cuts the game's sales at
// release). Randomness uses company.getRandom.

(function () {
    "use strict";

    var IMG = allconsoles2026_modPath + "/images/notifications/journalist.png";
    var ID = {
        bugs: "allconsoles2026-press-bugs",
        exclusive: "allconsoles2026-press-exclusive",
        crunch: "allconsoles2026-press-crunch",
        rival: "allconsoles2026-press-rival",
        date: "allconsoles2026-press-date",
        sequel: "allconsoles2026-press-sequel"
    };

    var TOUGH = { chance: 0.35, max: 0.8, gapYears: 3, repeatYears: 12, delay: 1, expire: 12, shownExpire: 48 };
    var OUTLET_TOUGH = { magazine: 1, "TV show": 1, blog: 1.3, tabloid: 2.2, podcast: 1.2, stream: 0.7 };
    var BOLD_HYPE = { small: 15, medium: 25, large: 40, aaa: 60 };
    var KEPT_FANS = 0.01, HARD_KEPT_FANS = 0.015, BROKEN_FANS = 0.02, BROKEN_SALES = 0.05;
    var BUGGY_RATIO = 0.05, CLEAN_RATIO = 0.02, BUGGY_RECENT = 96;
    var EXCLUSIVE_WEEKS = 96, EXCLUSIVE_PTS = 4, EXCLUSIVE_BROKEN_PTS = 6, MAX_PTS = 120;
    var CRUNCH_OVERDUE = 4, CRUNCH_CHECK = 12, CRUNCH_STILL = 8, CRUNCH_SCANDAL = 0.03, CRUNCH_HYPE = 0.2, CRUNCH_TIMEOFF = 8;
    var RIVAL_WINDOW = 24, SEQUEL_MIN = 6;
    var DATE_SEEN_MAX = 0.15, DATE_P_MIN = 0.25, DATE_P_MAX = 0.85, DATE_GAIN = 0.1, DATE_BUFFER = 0.25, DATE_MIN_BUFFER = 4;

    // Vanilla's TV shows and blogs (SalesEvents, codeNw.js).
    var VANILLA_TV = [
        { name: "Planet GG", author: "Steve O'Connell" }, { name: "Planet GG", author: "Jason Ray" },
        { name: "Planet GG", author: "Steph Benhexen" }, { name: "Don't Cheat!", author: "Nicole Kolt" },
        { name: "Y-Play", author: "Adam Hessler" }, { name: "Y-Play", author: "Morgan Net" },
        { name: "Y-Play", author: "Jessie Nobot" }, { name: "Game Red", author: "Geoff Keyley" }
    ];
    var VANILLA_BLOG = [
        { name: "Rock, Paper, Shogun", author: "Alex Seer" }, { name: "Rock, Paper, Shogun", author: "James Rosenol" },
        { name: "Gamedroid", author: "Vanier Gonza" }, { name: "Kottago", author: "Stephen Tort" },
        { name: "GameRye", author: "Patrick Toint" }
    ];
    VANILLA_TV.forEach(function (s) { s.type = "TV show"; });
    VANILLA_BLOG.forEach(function (s) { s.type = "blog"; });
    var EXTRA_OUTLETS = [
        { from: 1, list: [{ name: "The Byte Inquirer", author: "Rex Malone", type: "tabloid" }] },
        { from: 23, list: [{ name: "Two Joysticks Podcast", author: "Mira Kowalski", type: "podcast" },
                           { name: "Save State Talk", author: "Theo Marsh", type: "podcast" }] },
        { from: 29, list: [{ name: "TurboTurnip", author: "Nell Ashby", type: "stream" },
                           { name: "ByteSizedBea", author: "Bea Lindqvist", type: "stream" }] }
    ];
    var LEAD = {
        magazine: "One more question before we go to print.",
        "TV show": "One last question, and we are still on air.",
        blog: "Our readers left a question in the comments, and it is a good one.",
        tabloid: "Our readers want the real story, so let's not waste time.",
        podcast: "Before we wrap up the episode, one more question.",
        stream: "Chat has a question for you, and they are not letting it go."
    };

    function company() { try { return (typeof GameManager !== "undefined" && GameManager.company) || null; } catch (e) { return null; } }
    function flags(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function st(co) {
        var f = flags(co);
        if (!f.acPressQs || typeof f.acPressQs !== "object") f.acPressQs = {};
        var s = f.acPressQs;
        if (!s.asked || typeof s.asked !== "object") s.asked = {};
        if (!Array.isArray(s.promises)) s.promises = [];
        return s;
    }
    function yearOf(co) { try { return co.getCurrentDate().year; } catch (e) { return 0; } }
    function weekNow(co) { return Math.floor((co && co.currentWeek) || 0); }
    // The language's own digit grouping (Spanish writes 1.234).
    function thou(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    function round1(v) { return Math.round(v * 10) / 10; }
    // The language's own decimal mark (Spanish writes 8,5).
    function dec(v) { return String(v).replace(".", ".".localize("decimal separator")); }
    function scoreOf(g) {
        try { if (window.ACM && ACM.getAverageGameScore) return ACM.getAverageGameScore(g) || g.score || 0; } catch (e) {}
        return (g && g.score) || 0;
    }
    function fansBy(co, frac) {
        var n = Math.floor((co.fans || 0) * Math.abs(frac));
        if (n > 0) co.adjustFans(frac < 0 ? -n : n);
        return n;
    }
    function isOriginal(g) { return !!g && !(g.flags && (g.flags.portOf || g.flags.isExtensionPack)); }
    function inLog(co, id) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === id) return log[i];
        return null;
    }
    function bugRatio(g) {
        var td = (g.designPoints || 0) + (g.technologyPoints || 0);
        return td > 0 ? Math.max(0, g.bugs || 0) / td : 1;
    }
    function progress() { try { return GameManager.getCurrentGameProgress() || 0; } catch (e) { return 0; } }
    function overdueWeeks(s) {
        if (!s || !s.flags || typeof s.flags.nextVacation !== "number") return 0;
        var ms = GameManager.gameTime - s.flags.nextVacation;
        return ms > 0 ? Math.floor(ms / (GameManager.SECONDS_PER_WEEK * 1000)) : 0;
    }
    function staffOf(co) { return (co.staff || []).filter(function (s) { return s && s.slot !== 0 && s.id !== 0; }); }
    function onVacation(s) {
        try { return typeof CharacterState !== "undefined" && s.state === CharacterState.Vacation; } catch (e) { return false; }
    }
    function dateText(co, week) { try { var d = co.getDate(week); return "Y{0} M{1}".localize("date display").format(d.year, d.month); } catch (e) { return ""; } }
    function portingResearched(co) {
        return (co.researchCompleted || []).some(function (r) { return r === "gamePorting_UME" || (r && r.id === "gamePorting_UME"); });
    }
    function partners() { return (window.ACM && ACM.partners) || null; }
    function addPartnerPoints(key, d) {
        try {
            var P = partners(), s = P && P.state();
            if (!s || !s.pts) return;
            s.pts[key] = Math.max(0, Math.min(MAX_PTS, (s.pts[key] || 0) + d));
        } catch (e) {}
    }

    // ── 1. Outlets ──────────────────────────────────────────────────────
    function installOutlets() {
        var SE = window.SalesEvents;
        if (!SE || typeof SE.getPossibleSources !== "function" || SE.getPossibleSources._acPress) return;
        var orig = SE.getPossibleSources;
        var wrapped = function (co) {
            var base = orig.apply(this, arguments);
            var list = Array.isArray(base) ? base.slice() : [];
            try {
                var y = yearOf(co || company());
                var has = function (t) { return list.some(function (s) { return s && s.type === t; }); };
                if (y >= 10 && !has("TV show")) list = list.concat(VANILLA_TV);
                if (y >= 16 && !has("blog")) list = list.concat(VANILLA_BLOG);
                EXTRA_OUTLETS.forEach(function (e) { if (y >= e.from) list = list.concat(e.list); });
            } catch (e) {}
            return list.length ? list : base;
        };
        wrapped._acPress = true;
        SE.getPossibleSources = wrapped;
    }

    // ── 2. Questions ────────────────────────────────────────────────────
    // Each question builds its Notification in place, with the id and the
    // buttons written out, so _scripts/genEventLabels.js can read the labels.
    function intro(p) { var src = p.src || {}; return src.author + ":\n" + (LEAD[src.type] || LEAD.magazine).localize() + " "; }
    function outlet(p) { return (p.src && p.src.name) || "The press".localize(); }
    function mark(n) { n._acDescApplied = true; return n; }
    function report(co, header, text, popup) {
        var n = new Notification({ header: header, text: text, image: IMG, type: popup ? "CompanyMilestones" : "SalesReports" });
        n._acDescApplied = true;
        co.notifications.push(n);
        return n;
    }
    function boldHype(g) {
        var h = BOLD_HYPE[g.gameSize] || BOLD_HYPE.small;
        if (typeof g.hypePoints === "number") g.hypePoints += h;
        return h;
    }
    function promise(co, g, p, k, extra) {
        var pr = { k: k, q: p.k, gid: g.id, title: g.title, src: (p.src && p.src.name) || "The press".localize(), w: weekNow(co) };
        for (var key in extra) if (extra.hasOwnProperty(key)) pr[key] = extra[key];
        st(co).promises.push(pr);
        return pr;
    }
    function cutSales(g) {
        if (!g || typeof g.totalSalesCash !== "number" || !isFinite(g.totalSalesCash)) return false;
        g.totalSalesCash = Math.floor(g.totalSalesCash * (1 - BROKEN_SALES));
        return true;
    }
    function kept(co, pr, frac, text) {
        var n = fansBy(co, frac);
        return report(co, pr.src, text + "\n\n" + "+{0} fans".localize().format(thou(n)), false);
    }
    function broken(co, pr, text, g) {
        var n = fansBy(co, -BROKEN_FANS), cut = g ? cutSales(g) : false;
        return report(co, pr.src, text + "\n\n" + (cut ? "-{0} fans, -{1}% sales".localize().format(thou(n), Math.round(BROKEN_SALES * 100)) : "-{0} fans".localize().format(thou(n))), true);
    }

    var QUESTIONS = [
        {
            key: "bugs", id: ID.bugs,
            fits: function (co, g) {
                var log = co.gameLog || [], prev = null;
                for (var i = log.length - 1; i >= 0; i--) if (isOriginal(log[i])) { prev = log[i]; break; }
                if (!prev || bugRatio(prev) < BUGGY_RATIO) return null;
                if (typeof prev.releaseWeek === "number" && weekNow(co) - prev.releaseWeek > BUGGY_RECENT) return null;
                return { prev: prev.title };
            },
            ask: function (co, g, p) {
                return mark(new Notification({ sourceId: "allconsoles2026-press-bugs", header: outlet(p), image: IMG,
                    text: intro(p) + "{0} shipped with a lot of bugs, and players have not forgotten. Will {1} be any different?".localize().format(p.d.prev, g.title),
                    options: ["Promise a clean launch".localize(), "We're working on it".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a !== 0) return;
                boldHype(g);
                promise(co, g, p, "bugs", {});
            }
        },
        {
            key: "exclusive", id: ID.exclusive,
            fits: function (co, g) {
                var P = partners();
                if (!P || !P.makerOf || !g.platforms || g.platforms.length !== 1 || !isOriginal(g)) return null;
                if (!portingResearched(co) && yearOf(co) < 17) return null;
                var m = P.makerOf(g.platforms[0]);
                return m ? { pn: g.platforms[0].name, mk: m.key, mn: m.name } : null;
            },
            ask: function (co, g, p) {
                return mark(new Notification({ sourceId: "allconsoles2026-press-exclusive", header: outlet(p), image: IMG,
                    text: intro(p) + "{0} is coming to the {1} only. Will it stay that way, or is a port to other platforms already planned?".localize().format(g.title, p.d.pn),
                    options: ["Promise it stays exclusive".localize(), "Never say never".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a !== 0) return;
                boldHype(g);
                promise(co, g, p, "exclusive", { pn: p.d.pn, mk: p.d.mk, mn: p.d.mn, rel: null });
            }
        },
        {
            key: "crunch", id: ID.crunch,
            fits: function (co, g) {
                var list = staffOf(co).filter(function (s) { return overdueWeeks(s) >= CRUNCH_OVERDUE; })
                    .map(function (s) { return { id: s.id, nv: s.flags.nextVacation }; });
                return list.length ? { staff: list } : null;
            },
            ask: function (co, g, p) {
                return mark(new Notification({ sourceId: "allconsoles2026-press-crunch", header: outlet(p), image: IMG,
                    text: intro(p) + "People who used to work at {0} say the team behind {1} has not had a day off in months. Is {0} a crunch studio?".localize().format(co.name, g.title),
                    options: ["Deny it".localize(), "Promise time off".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a === 0) promise(co, g, p, "crunchDeny", { due: weekNow(co) + CRUNCH_CHECK });
                else if (a === 1) promise(co, g, p, "crunchOff", { due: weekNow(co) + CRUNCH_TIMEOFF, staff: p.d.staff });
            }
        },
        {
            key: "rival", id: ID.rival,
            fits: function (co, g) {
                var genre = g.genre && g.genre.id, w = weekNow(co), y = yearOf(co);
                if (!genre || typeof window.acGetRivals !== "function") return null;
                var best = null, bestR = null;
                (window.acGetRivals() || []).forEach(function (r) {
                    if (!r || r.bankrupt || (typeof r.isActive === "function" && !r.isActive(y))) return;
                    var log = r.gameLog || [];
                    for (var i = 0; i < log.length; i++) {
                        var e = log[i];
                        if (!e || e.week == null) continue;
                        if (w - e.week > RIVAL_WINDOW) break;
                        if (w < e.week || e.genre !== genre || !(e.score >= SEQUEL_MIN)) continue;
                        if (!best || e.score > best.score) { best = e; bestR = r; }
                    }
                });
                return best ? { rn: bestR.name, rg: best.title, rs: round1(best.score) } : null;
            },
            ask: function (co, g, p) {
                var genre = (g.genre && g.genre.name) || "";
                return mark(new Notification({ sourceId: "allconsoles2026-press-rival", header: outlet(p), image: IMG,
                    text: intro(p) + (!genre ? "{0} has just released {1}, a game like {3}, and critics gave it {4}. Will {3} be better?".localize()
                        : /^([AEIOU]|RPG|MMO)/i.test(genre) ? "{0} has just released {1}, an {2} game like {3}, and critics gave it {4}. Will {3} be better?".localize()
                        : "{0} has just released {1}, a {2} game like {3}, and critics gave it {4}. Will {3} be better?".localize()).format(p.d.rn, p.d.rg, genre, g.title, dec(p.d.rs)),
                    options: ["We'll beat them".localize(), "There's room for both".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a !== 0) return;
                boldHype(g);
                promise(co, g, p, "rival", { rn: p.d.rn, rg: p.d.rg, rs: p.d.rs });
            }
        },
        {
            key: "date", id: ID.date,
            fits: function (co, g) {
                var seen = g.flags && g.flags.acDevSeen, w = weekNow(co), pr = progress();
                if (!seen || !(seen.p <= DATE_SEEN_MAX) || pr < DATE_P_MIN || pr > DATE_P_MAX) return null;
                var gained = pr - seen.p, elapsed = w - seen.w;
                if (gained < DATE_GAIN || elapsed < 2) return null;
                var rem = (1 - pr) * elapsed / gained;
                var due = w + TOUGH.delay + Math.ceil(rem + Math.max(DATE_MIN_BUFFER, rem * DATE_BUFFER));
                return { dw: due };
            },
            ask: function (co, g, p) {
                return mark(new Notification({ sourceId: "allconsoles2026-press-date", header: outlet(p), image: IMG,
                    text: intro(p) + "Everyone wants to know when {0} comes out. Can you give our readers a date? Naming one would mean promising {0} by {1}.".localize().format(g.title, dateText(co, p.d.dw)),
                    options: ["Name a release date".localize(), "When it's done".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a !== 0) return;
                boldHype(g);
                promise(co, g, p, "date", { dw: p.d.dw, dt: dateText(co, p.d.dw) });
            }
        },
        {
            key: "sequel", id: ID.sequel,
            fits: function (co, g) {
                if (g.sequelTo == null || !isOriginal(g)) return null;
                var orig = null;
                try { orig = co.getGameById(g.sequelTo); } catch (e) {}
                if (!orig) return null;
                var os = scoreOf(orig);
                return os >= SEQUEL_MIN ? { ot: orig.title, os: round1(os) } : null;
            },
            ask: function (co, g, p) {
                return mark(new Notification({ sourceId: "allconsoles2026-press-sequel", header: outlet(p), image: IMG,
                    text: intro(p) + "{0} scored {1}. Is {2} going to be better?".localize().format(p.d.ot, dec(p.d.os), g.title),
                    options: ["Promise it's better".localize(), "It's a different game".localize()] }));
            },
            answer: function (co, g, p, a) {
                if (a !== 0) return;
                boldHype(g);
                promise(co, g, p, "sequel", { ot: p.d.ot, os: p.d.os });
            }
        }
    ];
    var BY_KEY = {};
    QUESTIONS.forEach(function (q) { BY_KEY[q.key] = q; });

    function openPromise(s, key) { return s.promises.some(function (pr) { return pr && pr.q === key; }); }

    // After an agreed interview: maybe queue one question for next week.
    function queueQuestion(co) {
        if (!co || !co.currentGame) return null;
        var s = st(co), g = co.currentGame, y = yearOf(co);
        if (s.q) return null;
        if (typeof s.lastYear === "number" && y - s.lastYear < TOUGH.gapYears) return null;
        var src = (co.flags && co.flags.interviewSource) || {};
        var chance = ACM.luck.bad(Math.min(TOUGH.max, TOUGH.chance * (OUTLET_TOUGH[src.type] || 1)), co);
        if (co.getRandom() >= chance) return null;
        var fit = [];
        QUESTIONS.forEach(function (q) {
            var last = s.asked[q.key];
            if (typeof last === "number" && y - last < TOUGH.repeatYears) return;
            if (openPromise(s, q.key)) return;
            var d = null;
            try { d = q.fits(co, g); } catch (e) { d = null; }
            if (d) fit.push({ q: q, d: d });
        });
        if (!fit.length) return null;
        var pick = fit[Math.min(fit.length - 1, Math.floor(co.getRandom() * fit.length))];
        s.q = { k: pick.q.key, gid: g.id, title: g.title, at: weekNow(co) + TOUGH.delay, d: pick.d,
                src: { name: src.name || "The press".localize(), author: src.author || "A reporter".localize(), type: src.type || "magazine" } };
        return s.q;
    }

    function installInterview() {
        var D = window.DecisionNotifications, ev = D && D.gameinterview;
        if (!ev || typeof ev.complete !== "function" || ev.complete._acTough) return;
        var orig = ev.complete;
        var wrapped = function (decision) {
            var r = orig.apply(this, arguments);
            try { if (decision === 0) queueQuestion(GameManager.company); } catch (e) {}
            return r;
        };
        wrapped._acTough = true;
        if (orig._acPress) wrapped._acPress = true;
        ev.complete = wrapped;
    }

    QUESTIONS.forEach(function (q) {
        GDT.addEvent({
            id: q.id,
            trigger: function (co) {
                try {
                    var s = st(co), p = s.q;
                    if (!p || p.k !== q.key || p.shown) return false;
                    var w = weekNow(co);
                    if (!co.currentGame || co.currentGame.id !== p.gid || w > p.at + TOUGH.expire) { delete s.q; return false; }
                    return w >= p.at;
                } catch (e) { return false; }
            },
            getNotification: function (co) {
                var s = st(co), p = s.q, y = yearOf(co);
                p.shown = true;
                s.asked[q.key] = y;
                s.lastYear = y;
                return q.ask(co, co.currentGame, p);
            },
            complete: function (a) {
                var co = company();
                if (!co) return;
                var s = st(co), p = s.q;
                if (!p || p.k !== q.key) return;
                delete s.q;
                var g = co.currentGame;
                if (!g || g.id !== p.gid) return;
                try { q.answer(co, g, p, a); } catch (e) {}
            }
        });
    });

    // ── Promises ────────────────────────────────────────────────────────
    function settleAtRelease(co, pr, g) {
        var s = scoreOf(g);
        switch (pr.k) {
            case "bugs":
                if (bugRatio(g) <= CLEAN_RATIO) kept(co, pr, KEPT_FANS, "When {0} spoke to us about {1}, they promised a clean launch. They kept their word: {1} shipped in great shape, and players noticed.".localize().format(co.name, g.title));
                else broken(co, pr, "When {0} spoke to us about {1}, they promised a clean launch. {1} shipped with plenty of bugs anyway, and that quote is now in every review.".localize().format(co.name, g.title), g);
                return true;
            case "rival":
                if (s > pr.rs) kept(co, pr, HARD_KEPT_FANS, "{0} told us {1} would beat {2}'s {3}. It did: {1} reviewed better, and readers are talking about the rivalry.".localize().format(co.name, g.title, pr.rn, pr.rg));
                else broken(co, pr, "{0} told us {1} would beat {2}'s {3}. It did not, and {2} has not let anyone forget it.".localize().format(co.name, g.title, pr.rn, pr.rg), g);
                return true;
            case "sequel":
                if (s + 1e-9 >= pr.os) kept(co, pr, HARD_KEPT_FANS, "{0} promised us that {1} would be better than {2}. The reviews agree.".localize().format(co.name, g.title, pr.ot));
                else broken(co, pr, "{0} promised us that {1} would be better than {2}. The reviews do not agree, and fans of {2} are saying so loudly.".localize().format(co.name, g.title, pr.ot), g);
                return true;
            case "date":
                kept(co, pr, KEPT_FANS, "{0} promised us {1} by {2}, and it arrived on time.".localize().format(co.name, g.title, pr.dt));
                return true;
            case "exclusive":
                pr.rel = weekNow(co);
                return false;
        }
        return false;
    }

    function onRelease(co, g) {
        if (!co || !g) return;
        if (!g.flags) g.flags = {};
        var s = st(co), keep = [], portOf = g.flags.portOf;
        s.promises.forEach(function (pr) {
            var done = false;
            try {
                if (pr.gid === g.id) done = settleAtRelease(co, pr, g);
                else if (pr.k === "exclusive" && portOf != null && portOf === pr.gid) {
                    var P = partners(), plat = g.platforms && g.platforms[0];
                    var m = P && P.makerOf ? P.makerOf(plat) : null;
                    if (!m || m.key !== pr.mk) {
                        addPartnerPoints(pr.mk, -EXCLUSIVE_BROKEN_PTS);
                        broken(co, pr, (plat && plat.name
                            ? "{0} told us {1} would stay on the {2}. Now it is out on the {3} as well, and neither {4} nor the fans who believed them are pleased.".localize()
                            : "{0} told us {1} would stay on the {2}. Now it is out on the other platforms as well, and neither {4} nor the fans who believed them are pleased.".localize())
                            .format(co.name, pr.title, pr.pn, plat && plat.name, pr.mn), null);
                        done = true;
                    }
                }
            } catch (e) { done = true; }
            if (!done) keep.push(pr);
        });
        s.promises = keep;
        if (g.flags.acPressCut && !g.flags.acPressCutDone) {
            g.flags.acPressCutDone = true;
            cutSales(g);
        }
    }

    // Returns true when the promise is settled or no longer applies.
    function tickPromise(co, pr, w) {
        var cur = co.currentGame && co.currentGame.id === pr.gid ? co.currentGame : null;
        switch (pr.k) {
            case "bugs": case "rival": case "sequel":
                return !cur;
            case "date":
                if (!cur) return true;
                if (w <= pr.dw) return false;
                if (!cur.flags) cur.flags = {};
                cur.flags.acPressCut = true;
                broken(co, pr, "{0} promised us {1} by {2}. That date has passed, the game is still not out, and fans are asking what else they were told.".localize().format(co.name, pr.title, pr.dt), null);
                return true;
            case "exclusive":
                if (pr.rel == null) {
                    if (cur) return false;
                    var rg = inLog(co, pr.gid);
                    if (!rg) return true;
                    pr.rel = typeof rg.releaseWeek === "number" ? rg.releaseWeek : w;
                }
                if (w < pr.rel + EXCLUSIVE_WEEKS) return false;
                addPartnerPoints(pr.mk, EXCLUSIVE_PTS);
                kept(co, pr, KEPT_FANS, "Two years ago {0} told us {1} would stay on the {2}, and it has. {3} has taken note.".localize().format(co.name, pr.title, pr.pn, pr.mn));
                return true;
            case "crunchDeny":
                if (w < pr.due) return false;
                var still = staffOf(co).some(function (s) { return !onVacation(s) && overdueWeeks(s) >= CRUNCH_STILL; });
                if (still) {
                    var n = fansBy(co, -CRUNCH_SCANDAL);
                    var hg = co.currentGame, hypeLost = 0;
                    if (hg && typeof hg.hypePoints === "number" && hg.hypePoints > 0) {
                        hypeLost = Math.round(hg.hypePoints * CRUNCH_HYPE);
                        hg.hypePoints -= hypeLost;
                    }
                    report(co, pr.src, "{0} told us there was no crunch on {1}. Three months later, members of the team are still working without a break, and the story has spread far beyond our readers.".localize().format(co.name, pr.title) + "\n\n" +
                        (hypeLost > 0 ? "-{0} fans, -{1} hype".localize().format(thou(n), hypeLost) : "-{0} fans".localize().format(thou(n))), true);
                }
                return true;
            case "crunchOff":
                if (w < pr.due) return false;
                var staff = staffOf(co), named = 0, rested = 0;
                (pr.staff || []).forEach(function (rec) {
                    var s = null;
                    for (var i = 0; i < staff.length; i++) if (staff[i].id === rec.id) { s = staff[i]; break; }
                    if (!s) return;
                    named++;
                    if (onVacation(s) || (s.flags && typeof s.flags.nextVacation === "number" && s.flags.nextVacation > rec.nv)) rested++;
                });
                if (!named) return true;
                if (rested === named) kept(co, pr, KEPT_FANS, "{0} promised us that the team behind {1} would get time off. They did, and the team says so too.".localize().format(co.name, pr.title));
                else broken(co, pr, "{0} promised us that the team behind {1} would get time off. Two months later, they are still waiting for it.".localize().format(co.name, pr.title), null);
                return true;
        }
        return true;
    }

    function tick(co) {
        if (!co) return;
        var w = weekNow(co), g = co.currentGame;
        if (g) {
            if (!g.flags) g.flags = {};
            if (!g.flags.acDevSeen) g.flags.acDevSeen = { w: w, p: Math.round(progress() * 1000) / 1000 };
        }
        var s = st(co);
        if (s.q && s.q.shown && w > s.q.at + TOUGH.shownExpire) delete s.q;
        var keep = [];
        s.promises.forEach(function (pr) {
            var done = true;
            try { done = !pr || tickPromise(co, pr, w); } catch (e) { done = true; }
            if (!done) keep.push(pr);
        });
        s.promises = keep;
    }

    installOutlets();
    installInterview();
    GDT.on(GDT.eventKeys.mod.allLoaded, function () { installOutlets(); installInterview(); });
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { tick(company()); } catch (e) {} });
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try { onRelease((e && e.company) || company(), e && e.game); } catch (err) {}
    });

    window.ACM = window.ACM || {};
    ACM.pressQuestions = {
        ID: ID, TOUGH: TOUGH, OUTLET_TOUGH: OUTLET_TOUGH, BOLD_HYPE: BOLD_HYPE, QUESTIONS: BY_KEY,
        EXTRA_OUTLETS: EXTRA_OUTLETS, state: function (co) { return st(co || company()); },
        queueQuestion: queueQuestion, onRelease: onRelease, tick: tick, bugRatio: bugRatio,
        installOutlets: installOutlets, installInterview: installInterview
    };
})();
