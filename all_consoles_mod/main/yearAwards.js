// ******************************************************************************************
// FILE: yearAwards.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
//
// The Golden Cartridge Awards in singleplayer, every PERIOD (two) years, since
// a yearly ceremony came too often to feel special. At every even displayed year the industry judges the two years just past
// (year 0 and 1 at the start of year 2, and so on) and names the Best Game
// (best review average), the Biggest Hit (highest sales projection,
// totalSalesCash, set at release so a December game competes on the same
// footing) and the Top Studio (most fans gained over the two years) among
// the player and the AI studios. The notice always lists who won each award,
// also when the player won nothing. A ceremony with an award won opens one
// decision with three prizes drawn from a pool (one prize per ceremony, none
// for an award also won at the ceremony before; see present); the choice
// itself is the point, since few of vanilla's decisions change much later in
// the game. Prizes are small: one skill
// for the whole team, the boss or one staff member, money (two months of
// running costs), fans (2 %), a topic, and now and then a finished research.
//
// Runs only with the AI studios on and outside multiplayer saves (sync
// rooms have their own "Year N in review", whose winners pick a prize from
// the same pool through roomPrize below). Ports and expansion packs never
// compete. Ties go to the player.
//
// The choice is read in a General.notificationShown wrapper from the prize
// list carried on the notification (acAward), the same way mpDeals.js reads
// its licence popups: vanilla works out the pressed button only for a
// notification with a sourceId, and no event source is registered under
// this one. Prizes store ids and are resolved when chosen.
//
// State in company.flags:
//   acAwardYear  - displayed year the awards last looked at
//   acAwardSnap  - {y, player, rivals: {id: fans}} fans at the start of
//                  year y, taken at every even year (the start of a period)
//   acAwardWins  - [{y, k}] awards the player has won; y is the first year
//                  of the period (a single year in saves from before
//                  2026-10-16, which the repeat rule reads the same way)
//   acMpAwardWins - [{y, k}] year review awards won in a multiplayer room
//
// A ceremony judges a period only when the snapshot is from its first year.
// Saves from the yearly awards keep a snapshot from their current year, so
// the first ceremony after the update never judges a year the yearly
// awards already judged; a period that started before the save was loaded
// is skipped once.

(function () {
    "use strict";

    var SOURCE = "allconsoles2026-year-award";
    var PRIZE_IMG = (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/golden_cartridge.png";
    // One skill per prize: vanilla sizes a decision button's font from the
    // label's width against 290 px (codeNw.js _showNotification), so a long
    // label ends up in tiny type (probe photo 2026-10-12).
    var TEAM_SPEED = 4;        // New workstations: Speed for everyone
    var TEAM_SKILL = 3;        // Studio retreat / Tech seminar: Design / Technology for everyone
    var MASTER_PTS = 12;       // Masterclass: one staff member's strongest skill
    var MENTOR_PTS = 10;       // Mentor: the boss's stronger of Design and Technology
    var CASH_MONTHS = 2;       // Sponsorship deal: two months of running costs
    var FANS_PCT = 0.02;       // Press tour: 2 % more fans
    var TOPIC_CHANCE = 0.6;    // a new topic among the three prizes
    var RESEARCH_CHANCE = 0.25; // a finished research among the three prizes
    var WINS_MAX = 200;
    var MIN_BUTTON_PT = 13;

    var PERIOD = 2;            // years judged by one ceremony
    var HEADER = "Golden Cartridge Awards, Years {0}-{1}";

    var LQ = String.fromCharCode(8220), RQ = String.fromCharCode(8221);
    // The keys are stored in acAwardWins and stay as they were in the yearly
    // awards (goty = Best Game, studio = Top Studio). The notice texts are
    // whole sentences in the translation tables, looked up when the notice
    // is built.
    var AWARD_PHRASE = { goty: "the Best Game award", hit: "the Biggest Hit award", studio: "the Top Studio award" };
    var NOT_AWARDED = { goty: "Best Game: not awarded", hit: "Biggest Hit: not awarded", studio: "Top Studio: not awarded" };
    var AWARD_ORDER = ["goty", "hit", "studio"];
    var STAT = {
        d: { f: "designFactor", n: "Design" }, t: { f: "technologyFactor", n: "Technology" },
        s: { f: "speedFactor", n: "Speed" }, r: { f: "researchFactor", n: "Research" }
    };
    function statColor(k) {
        try {
            if (k === "d" && typeof DESIGN_POINTS_COLOR !== "undefined") return DESIGN_POINTS_COLOR;
            if (k === "t" && typeof TECHNOLOGY_POINTS_COLOR !== "undefined") return TECHNOLOGY_POINTS_COLOR;
            if (k === "s" && typeof BUGS_COLOR !== "undefined") return BUGS_COLOR;
            if (k === "r" && typeof RESEARCH_POINTS_COLOR !== "undefined") return RESEARCH_POINTS_COLOR;
        } catch (e) {}
        return { d: "orange", t: "#00BFFF", s: "#FF6A00", r: "#006AFF" }[k];
    }

    function company() { try { return GameManager.company; } catch (e) { return null; } }
    function yearOf(co, week) {
        try {
            var d = week == null ? co.getCurrentDate() : co.getDate(week);
            return d && typeof d.year === "number" ? d.year : null;
        } catch (e) { return null; }
    }
    function rivals() {
        try { return (window.acGetRivals && window.acGetRivals()) || []; } catch (e) { return []; }
    }
    function enabled(co) {
        if (!co || !co.flags || co.flags.acMp) return false;
        try { return !ACM.rivalsEnabled || ACM.rivalsEnabled(); } catch (e) { return false; }
    }
    function avgScore(g) {
        try { if (ACM.getAverageGameScore) { var s = ACM.getAverageGameScore(g); if (typeof s === "number" && !isNaN(s)) return s; } } catch (e) {}
        return g.score || 0;
    }
    function shortNum(n) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(Math.round(n)); } catch (e) {}
        return String(Math.round(n));
    }

    // ── Contenders ────────────────────────────────────────────────────
    function gamesOfYears(co, from, to) {
        var out = [];
        var log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.flags || g.flags.isExtensionPack || g.flags.portOf) continue;
            var gy = yearOf(co, g.releaseWeek);
            if (gy === null || gy < from || gy > to) continue;
            out.push({ you: true, studio: co.name || "Studio", title: g.title, score: avgScore(g), sales: g.totalSalesCash || 0 });
        }
        var rs = rivals();
        for (var r = 0; r < rs.length; r++) {
            var rv = rs[r], gl = rv.gameLog || [];
            for (var j = 0; j < gl.length; j++) {
                var e = gl[j];
                if (!e || typeof e.week !== "number") continue;
                var y = yearOf(co, e.week);
                if (y === null) continue;
                // Newest-first log: everything older belongs to earlier years.
                if (y < from) break;
                if (y > to) continue;
                out.push({ you: false, studio: rv.name, title: e.title, score: e.score || 0, sales: e.revenueGained || 0 });
            }
        }
        return out;
    }

    function snapshot(co, Y) {
        var snap = { y: Y, player: co.fans || 0, rivals: {} };
        var rs = rivals();
        for (var i = 0; i < rs.length; i++) {
            if (rs[i] && !rs[i].bankrupt && rs[i].introFired) snap.rivals[rs[i].id] = rs[i].fans || 0;
        }
        return snap;
    }

    // Best entry by a value; the player wins a tie.
    function best(list, val) {
        var b = null;
        for (var i = 0; i < list.length; i++) {
            var v = val(list[i]);
            if (!(v > 0)) continue;
            if (!b || v > b.v || (v === b.v && list[i].you && !b.e.you)) b = { e: list[i], v: v };
        }
        return b;
    }

    // Every award gets a line: one nobody qualified for (no new games, no
    // studio gained fans) says so, so the notice always shows all three.
    function judge(co, from, to, snap) {
        var games = gamesOfYears(co, from, to), res = [];
        var g = best(games, function (x) { return x.score; });
        if (g) res.push({ k: "goty", you: g.e.you, line: "Best Game: {0} by {1} ({2})".localize().format(LQ + g.e.title + RQ, g.e.studio, ACM.dec(g.e.score.toFixed(1))) });
        var h = best(games, function (x) { return x.sales; });
        if (h) res.push({ k: "hit", you: h.e.you, line: "Biggest Hit: {0} by {1} (${2} in sales)".localize().format(LQ + h.e.title + RQ, h.e.studio, shortNum(h.e.sales)) });
        if (snap && snap.y === from) {
            var studios = [{ you: true, name: co.name || "Studio", gain: (co.fans || 0) - snap.player }];
            var rs = rivals();
            for (var i = 0; i < rs.length; i++) {
                var rv = rs[i];
                if (!rv || rv.bankrupt || !rv.introFired || typeof snap.rivals[rv.id] !== "number") continue;
                studios.push({ you: false, name: rv.name, gain: (rv.fans || 0) - snap.rivals[rv.id] });
            }
            var s = best(studios, function (x) { return x.gain; });
            if (s) res.push({ k: "studio", you: s.e.you, line: "Top Studio: {0} (+{1} fans)".localize().format(s.e.name, shortNum(s.e.gain)) });
        }
        var given = {};
        for (var r = 0; r < res.length; r++) given[res[r].k] = true;
        if (res.length) {
            for (var a = 0; a < AWARD_ORDER.length; a++) {
                if (!given[AWARD_ORDER[a]]) res.push({ k: AWARD_ORDER[a], you: false, none: true, line: NOT_AWARDED[AWARD_ORDER[a]].localize() });
            }
            res.sort(function (x, y) { return AWARD_ORDER.indexOf(x.k) - AWARD_ORDER.indexOf(y.k); });
        }
        return res;
    }

    // ── Prizes ────────────────────────────────────────────────────────
    // Same pool as the R&D theft in rivals.js: available research that is
    // not "New Topic", not a lab project and not being researched now.
    function researchPool(co) {
        if (!co || !co.availableResearch) return [];
        var big = (typeof Research !== "undefined" && Research.bigProjects) || [];
        var active = {};
        try {
            var cur = GameManager.currentResearches || [];
            for (var c = 0; c < cur.length; c++) if (cur[c] && cur[c].id != null) active[cur[c].id] = true;
        } catch (e) {}
        return co.availableResearch.filter(function (item) {
            if (!item || !item.id || item.id === "New Topic" || active[item.id]) return false;
            for (var i = 0; i < big.length; i++) if (big[i] && big[i].id === item.id) return false;
            return true;
        });
    }
    function topicPool(co) {
        try { return General.getTopicsAvailableForResearch(co) || []; } catch (e) { return []; }
    }
    function strongest(st) {
        var bestK = "d", v = -1;
        for (var k in STAT) {
            if (STAT.hasOwnProperty(k) && (st[STAT[k].f] || 0) > v) { v = st[STAT[k].f] || 0; bestK = k; }
        }
        return bestK;
    }
    function shuffle(a) {
        for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
        return a;
    }

    // Amounts are fixed when the prizes are drawn, so the button shows what
    // the choice pays.
    function cashPrize(co) {
        var m = 0;
        try { m = General.getMonthlyCosts(co) || 0; } catch (e) {}
        return ACM.luck.pay(Math.max(10000, Math.round(m * CASH_MONTHS / 1000) * 1000), co, 1000);
    }
    function fansPrize(co) {
        return Math.max(500, Math.round((co.fans || 0) * FANS_PCT / 100) * 100);
    }

    function drawPrizes(co) {
        var picks = [];
        var topics = topicPool(co);
        if (topics.length && Math.random() < ACM.luck.good(TOPIC_CHANCE, co)) picks.push({ k: "topic", id: topics[Math.floor(Math.random() * topics.length)].id });
        var res = researchPool(co);
        if (res.length && Math.random() < ACM.luck.good(RESEARCH_CHANCE, co)) picks.push({ k: "research", id: res[Math.floor(Math.random() * res.length)].id });
        var boss = (co.staff || [])[0];
        var base = [{ k: "workstations" }, { k: "retreat" }, { k: "seminar" },
            { k: "mentor", stat: boss && (boss.technologyFactor || 0) > (boss.designFactor || 0) ? "t" : "d" },
            { k: "cash", n: cashPrize(co) }, { k: "fans", n: fansPrize(co) }];
        var staff = (co.staff || []).slice(1).filter(function (s) { return !!s; });
        if (staff.length) {
            var who = staff[Math.floor(Math.random() * staff.length)];
            base.push({ k: "masterclass", id: who.id, stat: strongest(who) });
        }
        shuffle(base);
        while (picks.length < 3 && base.length) picks.push(base.shift());
        return shuffle(picks);
    }

    function prizeLabel(co, p) {
        switch (p.k) {
            case "workstations": return "New team PCs: Speed +{0}".localize().format(TEAM_SPEED);
            case "retreat": return "Team retreat: Design +{0}".localize().format(TEAM_SKILL);
            case "seminar": return "Team seminar: Technology +{0}".localize().format(TEAM_SKILL);
            case "mentor": return "Mentor for you: {0} +{1}".localize().format(STAT[p.stat === "t" ? "t" : "d"].n.localize(), MENTOR_PTS);
            case "cash": return "Sponsorship deal: {0} cr.".localize().format(shortNum(p.n));
            case "fans": return "Press tour: +{0} fans".localize().format(shortNum(p.n));
            case "masterclass":
                var st = staffById(co, p.id);
                return "Masterclass for {0}: {1} +{2}".localize().format(st ? st.name : "?", STAT[p.stat].n.localize(), MASTER_PTS);
            case "topic":
                var t = topicById(p.id);
                return "New topic: {0}".localize().format(t ? t.name : "?");
            case "research":
                var it = researchById(co, p.id);
                return "Finished research: {0}".localize().format(it ? it.name : "?");
        }
        return "?";
    }

    function staffById(co, id) {
        var s = co.staff || [];
        for (var i = 0; i < s.length; i++) if (s[i] && s[i].id === id) return s[i];
        return null;
    }
    function topicById(id) {
        var t = (typeof Topics !== "undefined" && Topics.topics) || [];
        for (var i = 0; i < t.length; i++) if (t[i] && t[i].id === id) return t[i];
        return null;
    }
    function researchById(co, id) {
        var r = researchPool(co);
        for (var i = 0; i < r.length; i++) if (r[i].id === id) return r[i];
        return null;
    }

    var _bubbles = [];
    function gain(st, k, pts) {
        st[STAT[k].f] = (st[STAT[k].f] || 0) + pts / 500;
        _bubbles.push({ staff: st, text: "+" + pts + " " + STAT[k].n.localize(), color: statColor(k) });
    }
    function flushBubbles() {
        var list = _bubbles;
        _bubbles = [];
        if (!list.length) return;
        var row = {};
        try {
            for (var i = 0; i < list.length; i++) {
                if (GameManager.company.staff.indexOf(list[i].staff) === -1) continue;
                var ov = VisualsManager.getCharacterOverlay(list[i].staff);
                if (!ov || !ov.saySomething) continue;
                var key = list[i].staff.id, n = row[key] || 0;
                row[key] = n + 1;
                ov.saySomething(list[i].text, 1000, -n * 30, list[i].color);
            }
            Sound.playSoundOnce("trainingProgress", 0.1);
        } catch (e) {}
    }

    function applyPrize(co, p) {
        var staff = (co.staff || []).filter(function (s) { return !!s; });
        // A prize that can no longer be given (the staff member left, the
        // topic or research was learned meanwhile, or the topic is being
        // researched now) becomes new workstations.
        if (p.k === "masterclass" && !staffById(co, p.id)) p = { k: "workstations" };
        if (p.k === "topic") {
            var t = topicById(p.id);
            if (!t || co.topics.indexOf(t) !== -1 || (ACM.topicInResearch && ACM.topicInResearch(t.id))) p = { k: "workstations" };
            else {
                co.topics.push(t);
                notify(co, "New topic", "The award jury's tip pays off: {0} is now available for your next game.".localize().format(LQ + t.name + RQ), "Default");
            }
        }
        if (p.k === "research") {
            var item = researchById(co, p.id);
            if (!item) p = { k: "workstations" };
            else {
                // The same steps a finished research takes in codeNw.js (and
                // the R&D theft in rivals.js).
                try { co.availableResearch.remove(item); } catch (e1) {}
                try { co.researchCompleted.push(item); } catch (e2) {}
                try { if (typeof item.complete === "function") item.complete(); } catch (e3) {}
                try { Research.checkForNewResearch(); } catch (e4) {}
                try { VisualsManager.updatePoints(); } catch (e5) {}
                try {
                    // The game's own sentence, translated in its tables.
                    var rc = new Notification({ header: "Research complete", text: "You have successfully researched '{0}'.".localize().format(item.name), type: "Others" });
                    rc.sound = "research";
                    rc.volume = 0.3;
                    rc.previewImage = "./images/notificationIcons/icon_notification_research.png";
                    co.notifications.push(rc);
                } catch (e6) {}
            }
        }
        if (p.k === "cash") co.adjustCash(p.n || 0, "Award prize".localize());
        if (p.k === "fans") co.adjustFans(p.n || 0);
        if (p.k === "workstations") for (var i = 0; i < staff.length; i++) gain(staff[i], "s", TEAM_SPEED);
        if (p.k === "retreat") for (var j = 0; j < staff.length; j++) gain(staff[j], "d", TEAM_SKILL);
        if (p.k === "seminar") for (var j2 = 0; j2 < staff.length; j2++) gain(staff[j2], "t", TEAM_SKILL);
        if (p.k === "mentor" && staff[0]) gain(staff[0], p.stat === "t" ? "t" : "d", MENTOR_PTS);
        if (p.k === "masterclass") gain(staffById(co, p.id), p.stat, MASTER_PTS);
        // The popup is still closing when the choice arrives.
        setTimeout(flushBubbles, 700);
        return p;
    }

    function ensureCss() {
        if (document.getElementById("acAwardCss")) return;
        var st = document.createElement("style");
        st.id = "acAwardCss";
        st.textContent =
            "body.acTagMod .acAwardPopup { height: auto !important; min-height: 360px; padding-bottom: 14px; }\n" +
            // The white box is the inner .windowBorder, which ended at the last button.
            "body.acTagMod .acAwardPopup .windowBorder { padding-bottom: 18px !important; }\n" +
            // display: table shrinks a stacked button to its label like TAG's
            // own buttons; display: block stretched it across the window.
            "body.acTagMod .acAwardPopup .notificationButton { display: table !important; float: none !important; width: auto !important; min-width: 62%; max-width: 86%; margin: 8px auto 0 !important; }";
        document.head.appendChild(st);
    }

    // TAG only: true when the visible choice buttons stand on more than one row.
    function tagButtonsWrap() {
        if (!/\bacTagMod\b/.test(document.body.className)) return false;
        var top = null, wraps = false;
        $(".simplemodal-data .notificationButton").each(function () {
            if (!this.offsetWidth) return;
            if (top === null) top = this.offsetTop;
            else if (Math.abs(this.offsetTop - top) > 6) wraps = true;
        });
        return wraps;
    }

    function notify(co, header, text, type, extra) {
        try {
            var o = { header: header, text: text, type: type || "Default" };
            if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
            var n = new Notification(o);
            n._acDescApplied = true;
            co.notifications.push(n);
            return n;
        } catch (e) { return null; }
    }

    // ── Ceremony ──────────────────────────────────────────────────────
    // One prize per ceremony, and none for an award the studio also won at
    // the ceremony before: simulated against the rival model, the strongest
    // late-game saves won 2.1-2.6 awards a year and at least one every year,
    // so without the limits a prize came nearly every time. A ceremony of only repeat
    // wins is a plain notice. Every win is recorded, so a streak never earns
    // a prize after its first ceremony.
    function wonIn(co, from, to) {
        var set = {}, w = co.flags.acAwardWins || [];
        for (var i = 0; i < w.length; i++) if (w[i] && w[i].y >= from && w[i].y <= to) set[w[i].k] = true;
        return set;
    }

    function joinNames(names) {
        return names.length > 1 ? "{0} and {1}".localize().format(names.slice(0, -1).join(", "), names[names.length - 1]) : names[0];
    }
    function awardList(won) {
        return joinNames(won.map(function (r) { return AWARD_PHRASE[r.k].localize(); }));
    }

    function present(co, from, to, results) {
        var won = results.filter(function (r) { return r.you; });
        var summary = "The industry has named the best of years {0} and {1}.".localize().format(from, to) + "\n\n" +
            results.map(function (r) { return r.you ? "{0} (you)".localize().format(r.line) : r.line; }).join("\n");
        var header = HEADER.replace("{0}", from).replace("{1}", to);
        if (!won.length) { notify(co, header, summary, "Default"); return; }
        var before = wonIn(co, from - PERIOD, from - 1);
        if (!co.flags.acAwardWins) co.flags.acAwardWins = [];
        for (var i = 0; i < won.length; i++) {
            co.flags.acAwardWins.push({ y: from, k: won[i].k });
            if (co.flags.acAwardWins.length > WINS_MAX) co.flags.acAwardWins.shift();
        }
        var fresh = won.filter(function (r) { return !before[r.k]; });
        if (!fresh.length) {
            notify(co, header, summary + "\n\n" + "Your studio held on to {0} from the last ceremony. A repeat win brings no new prize.".localize().format(awardList(won)), "Default");
            return;
        }
        var prizes = drawPrizes(co);
        var text = summary + "\n\n" + (won.length === 1
            ? "Your studio won {0}. Pick a prize.".localize().format(awardList(won))
            : "Your studio won {0} awards. There is one prize per ceremony: pick it.".localize().format(won.length));
        notify(co, header, text, "CompanyMilestones", {
            sourceId: SOURCE,
            image: PRIZE_IMG,
            options: prizes.map(function (p) { return prizeLabel(co, p); }),
            acAward: { y: from, k: fresh[0].k, prizes: prizes }
        });
    }

    // ── Year review prizes in New Year sync rooms ─────────────────────
    // multiplayer.js's "Year N in review" names Studio of the year, Game of
    // the year and Biggest hit among the studios in the room. A studio that
    // wins one picks a prize from the same pool, so winning the year counts
    // for something. The same rules as the ceremony above, per
    // year: one prize a year, none for an award also won the year before,
    // and none when no other studio reported the year (a studio alone in
    // the running wins by default). Wins are kept in acMpAwardWins.
    var MP_SOURCE = "allconsoles2026-mp-year-award";
    var MP_PHRASE = { goty: "the Game of the year award", hit: "the Biggest hit award", studio: "the Studio of the year award" };

    function mpAwardList(keys) {
        return joinNames(keys.map(function (k) { return MP_PHRASE[k].localize(); }));
    }

    // won: award keys this studio won for year Y; contested: at least one
    // other studio reported the year. Returns {note, extra} for the review
    // notice (extra makes it a decision), or null when nothing was won.
    function roomPrize(co, Y, won, contested) {
        if (!co || !co.flags || !won || !won.length) return null;
        won = AWARD_ORDER.filter(function (k) { return won.indexOf(k) !== -1; });
        if (!won.length) return null;
        if (!contested) return { note: "No other studio reported the year in time, so there is no prize this year.".localize() };
        var wins = co.flags.acMpAwardWins || (co.flags.acMpAwardWins = []);
        var before = {}, seen = {};
        for (var i = 0; i < wins.length; i++) {
            if (!wins[i]) continue;
            if (wins[i].y === Y - 1) before[wins[i].k] = true;
            if (wins[i].y === Y) seen[wins[i].k] = true;
        }
        for (var j = 0; j < won.length; j++) {
            if (seen[won[j]]) continue;
            wins.push({ y: Y, k: won[j] });
            if (wins.length > WINS_MAX) wins.shift();
        }
        var fresh = won.filter(function (k) { return !before[k]; });
        if (!fresh.length) return { note: "Your studio held on to {0} from last year. A repeat win brings no new prize.".localize().format(mpAwardList(won)) };
        var prizes = drawPrizes(co);
        return {
            note: won.length === 1 ? "Your studio won {0}. Pick a prize.".localize().format(mpAwardList(won))
                : "Your studio won {0} awards. There is one prize a year: pick it.".localize().format(won.length),
            extra: { sourceId: MP_SOURCE, image: PRIZE_IMG, options: prizes.map(function (p) { return prizeLabel(co, p); }), acAward: { y: Y, k: fresh[0], prizes: prizes, room: true } }
        };
    }

    function onWeek() {
        var co = company();
        if (!co || !co.flags) return;
        var Y = yearOf(co);
        if (Y === null) return;
        var last = co.flags.acAwardYear;
        if (typeof last !== "number") { co.flags.acAwardYear = Y; co.flags.acAwardSnap = snapshot(co, Y); return; }
        if (Y === last) return;
        var snap = co.flags.acAwardSnap;
        co.flags.acAwardYear = Y;
        if (Y % PERIOD === 0) co.flags.acAwardSnap = snapshot(co, Y);
        // A save loaded back across a year (or a jump of more than one year)
        // gets no awards for the gap, and a period is judged only from a
        // snapshot taken at its first year.
        if (Y !== last + 1 || Y < PERIOD || Y % PERIOD !== 0 || !enabled(co)) return;
        var from = Y - PERIOD, to = Y - 1;
        if (!snap || snap.y !== from) return;
        var results = judge(co, from, to, snap);
        if (results.length) present(co, from, to, results);
    }

    function onChoice(n, idx) {
        if (!n || !n.acAward || n.acAward.done || typeof idx !== "number") return;
        var co = company(), a = n.acAward;
        if (!co || !a.prizes || !a.prizes[idx]) return;
        a.done = true;
        a.picked = applyPrize(co, a.prizes[idx]).k;
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { onWeek(); } catch (e) {} });
    // A loaded save starts its count from the year it is in.
    GDT.on(GDT.eventKeys.saves.loaded, function () { _bubbles = []; });
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            var orig = General.notificationShown;
            if (!orig || orig._acAwards) return;
            General.notificationShown = function (n, idx) {
                var r = orig.apply(this, arguments);
                try { onChoice(n, idx); } catch (e) {}
                return r;
            };
            General.notificationShown._acAwards = true;
        } catch (e) {}
        // Vanilla shrinks a decision button's type until the label fits 290 px
        // on one line; a long staff name or research gets a floor of
        // MIN_BUTTON_PT and wraps instead.
        try {
            var origShow = UI._showNotification;
            if (!origShow || origShow._acAwards) return;
            UI._showNotification = function (n) {
                var r = origShow.apply(this, arguments);
                if (n && n.options && n.options.length > 1) {
                    var always = n.acAward || (n.acMpRivalry && n.options.length > 2);
                    var fix = function () {
                        // Any other decision gets the stacked layout only when
                        // TAG's row of buttons does not fit: the button that
                        // wrapped hung below the window's own box.
                        if (!always && !tagButtonsWrap()) return;
                        ensureCss();
                        // TAG lays the three buttons out in one row inside a
                        // 360 px window; the prize labels do not fit one row,
                        // so the award popup stacks them (yearAwards CSS below). The
                        // press quotes in multiplayer (mpRivalry.js) are as long.
                        var $pop = $(".simplemodal-data").find(".notificationTwoOptions, .notificationThreeOptions").addClass("acAwardPopup");
                        $(".simplemodal-data .notificationButton").each(function () {
                            var pt = parseFloat(this.style.fontSize);
                            if (pt && pt < MIN_BUTTON_PT) $(this).css({ "font-size": MIN_BUTTON_PT + "pt", "white-space": "normal", "height": "auto", "line-height": "1.2" });
                        });
                    };
                    try { fix(); setTimeout(fix, 0); } catch (e2) {}
                }
                return r;
            };
            UI._showNotification._acAwards = true;
        } catch (e) {}
    });

    window.ACM = window.ACM || {};
    ACM.yearAwards = {
        judge: function (from, to) { var co = company(); return co ? judge(co, from, to, co.flags && co.flags.acAwardSnap) : []; },
        drawPrizes: function () { var co = company(); return co ? drawPrizes(co) : []; },
        prizeLabel: function (p) { var co = company(); return co ? prizeLabel(co, p) : ""; },
        applyPrize: function (p) { var co = company(); return co ? applyPrize(co, p) : null; },
        present: function (from, to, results) { var co = company(); if (co) present(co, from, to, results); },
        roomPrize: roomPrize,
        onWeek: onWeek,
        source: SOURCE,
        roomSource: MP_SOURCE,
        period: PERIOD,
        header: HEADER
    };
})();
