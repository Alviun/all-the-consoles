// ******************************************************************************************
// FILE: reportReminder.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
//
// Reminds a player who stopped making game reports. A report is the game's
// own way to learn which topic and genre fit, which areas matter and (since
// 7.0) which design options a kind of game expects, and a released game can
// only get one until the end of the year after its release
// (Game.canDoPostMortem: release year > current year - 2).
//
// The game report tip in events.js (allconsoles2026-game-report-tip) is the
// first nudge, eight weeks after the third game. After it, when the last
// three released games (no ports, no expansion packs) have no report, this
// notice names the reportable game whose window closes first, shows how to
// make a report (a picture of the menu and the picker in the game's
// language) and offers "Show me" or "Stop reminding me". It comes between
// games, when the founder or a staff member is free, at most once per
// displayed year and three times per save. "Show me" starts nothing: the
// next time the office menu opens, its "Generate game report..." item pulses,
// and the game picker opens on the named game, until a report is started or
// the window has passed. Under TAG the menu has no report item, so the
// text, the picture and the pulse follow TAG's path instead: Game History,
// the game's row, and TAG's "Generate Report" button. While a mod that shows
// every weight is active (cheat, hint and advisor mods), neither the tip nor
// this reminder appears.
//
// State in company.flags.acReportNag: {shown, lastYear, stop, highlight}
// (highlight = the named game's id while "Show me" is active).

(function () {
    "use strict";

    var EVENT_ID = "allconsoles2026-report-reminder";
    var NAG = { games: 3, maxShown: 3, weeksAfterTip: 24 };
    // Languages with their own picture; the others show the English one.
    var IMG_LANGS = ["en", "de", "fr", "es", "ptbr", "pl", "ru", "tr", "zhcn", "cs"];
    // Mods that show the weights a report would teach but have neither "cheat"
    // nor "hint" in their id. NOT_HELPERS have "hint" in the id but teach
    // nothing: one draws the audience hints the player already knows as icons,
    // the other labels a slider "+++" by its height alone, whatever the area
    // is worth (as "tariq-advanced-game-helper" does, which matches no rule).
    var HELPER_MODS = ["Ultimate_QOL", "always-perfect-10", "EasiestMoneyEver", "game-consultant"];
    var NOT_HELPERS = ["TargetAudienceHintIcons", "mogeekan.sliderhints"];

    function state(co) {
        if (!co.flags) co.flags = {};
        if (!co.flags.acReportNag) co.flags.acReportNag = { shown: 0, lastYear: null, stop: false, highlight: null };
        return co.flags.acReportNag;
    }
    function lang() {
        try { return String(GameManager.getPreferredLanguage() || "en"); } catch (e) { return "en"; }
    }
    function isTag() { return typeof tagMod !== "undefined" && !!tagMod; }
    function imagePath() {
        var l = lang();
        if (IMG_LANGS.indexOf(l) < 0) l = "en";
        return allconsoles2026_modPath + "/images/notifications/game_report_how_" + l + (isTag() ? "_tag" : "") + ".png";
    }
    // TAG takes "Generate game report..." out of the office menu (its
    // contextmenu.js) and puts a "Generate Report" button in its Game
    // History window instead, so under TAG the path runs through Game History.
    function menuLabel() { return isTag() ? "Game History".localize() : "Generate game report...".localize("menu item"); }

    // A cheat or hint mod already tells the player what the reports would.
    function helperModActive() {
        try {
            var list = (typeof ModSupport !== "undefined" && ModSupport.availableMods) || [];
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                if (!m || !m.active || !m.id || NOT_HELPERS.indexOf(m.id) >= 0) continue;
                if (/cheat|hint/i.test(m.id) || HELPER_MODS.indexOf(m.id) >= 0) return true;
            }
        } catch (e) {}
        return false;
    }

    function originals(co) {
        return (co.gameLog || []).filter(function (g) { return g && g.flags && !g.flags.isExtensionPack && !g.flags.portOf; });
    }
    function reportRunning(co, g) {
        return (co.staff || []).some(function (s) { return s && s.flags && s.flags.postMortemGameId === g.id; });
    }
    function reported(co, g) { return !!(g.flags && g.flags.postMortemCompleted) || reportRunning(co, g); }
    function lastUnreported(co) {
        var o = originals(co);
        if (o.length < NAG.games) return false;
        for (var i = o.length - NAG.games; i < o.length; i++) if (reported(co, o[i])) return false;
        return true;
    }
    function reportable(co, g) {
        try { return !!g && typeof g.canDoPostMortem === "function" && g.canDoPostMortem(); } catch (e) { return false; }
    }
    // The reportable game whose window closes first.
    function target(co) {
        var best = null, o = originals(co);
        for (var i = 0; i < o.length; i++) {
            var g = o[i];
            if (!reportable(co, g)) continue;
            if (!best || g.releaseWeek < best.releaseWeek) best = g;
        }
        return best;
    }
    function lastYearOf(co, g) {
        try { return co.getDate(g.releaseWeek).year + 1; } catch (e) { return null; }
    }
    function yearNow(co) {
        try { return co.getCurrentDate().year; } catch (e) { return null; }
    }
    // Between games: no game or engine in development, and someone who can
    // take the report (the menu item is offered to a person who is not
    // researching, training or on vacation).
    function someoneFree(co) {
        try {
            if (!GameManager.isIdle() || GameManager.currentEngineDev) return false;
            return (co.staff || []).some(function (s) { return s && s.state === CharacterState.Idle; });
        } catch (e) { return false; }
    }
    function tipDone(co) {
        var f = co.flags || {};
        if (f.gameReportTipSkipped) return true;
        if (!f.gameReportTipFired) return false;
        return co.currentWeek >= (f.gameReportTipWeek || 0) + 8 + NAG.weeksAfterTip;
    }

    function due(co) {
        if (!co || !co.flags) return false;
        var s = state(co);
        if (s.stop || s.shown >= NAG.maxShown) return false;
        if (s.lastYear !== null && s.lastYear === yearNow(co)) return false;
        if (!tipDone(co) || !lastUnreported(co)) return false;
        if (!target(co) || !someoneFree(co)) return false;
        return !helperModActive();
    }

    function buildNotice(co) {
        var s = state(co), g = target(co);
        if (!g) return null;
        s.shown++;
        s.lastYear = yearNow(co);
        s.pending = g.id;
        var office = (co.currentLevel || 1) > 1, tmpl;
        if (isTag()) tmpl = office
            ? "Your last three games did not get a game report. A report on {0} gives research points and shows what worked: which topic and genre fit together, which areas mattered most and which design options this kind of game expects.\n\n{0} can get a report until the end of year {1}. Click an empty spot on the office floor, pick {2}, choose {0} and press {3}."
            : "Your last three games did not get a game report. A report on {0} gives research points and shows what worked: which topic and genre fit together, which areas mattered most and which design options this kind of game expects.\n\n{0} can get a report until the end of year {1}. Click anywhere in the garage, pick {2}, choose {0} and press {3}.";
        else tmpl = office
            ? "Your last three games did not get a game report. A report on {0} gives research points and shows what worked: which topic and genre fit together, which areas mattered most and which design options this kind of game expects.\n\n{0} can get a report until the end of year {1}. Click yourself or a free staff member, pick {2} and select {0}."
            : "Your last three games did not get a game report. A report on {0} gives research points and shows what worked: which topic and genre fit together, which areas mattered most and which design options this kind of game expects.\n\n{0} can get a report until the end of year {1}. Click anywhere in the garage, pick {2} and select {0}.";
        var text = tmpl.localize().format(g.title, lastYearOf(co, g), menuLabel(), "Generate Report".localize());
        return new Notification({
            sourceId: EVENT_ID,
            header: "Game Reports",
            text: text,
            image: imagePath(),
            options: ["Show me".localize(), "Stop reminding me".localize()]
        });
    }

    GDT.addEvent({
        id: EVENT_ID,
        isRandom: true,
        trigger: function (co) { try { return due(co); } catch (e) { return false; } },
        getNotification: function (co) { return buildNotice(co); },
        complete: function (decision) {
            var co = GameManager.company;
            if (!co) return;
            var s = state(co);
            if (decision === 0) s.highlight = s.pending || null;
            else if (decision === 1) { s.stop = true; s.highlight = null; }
            s.pending = null;
        }
    });

    // "Show me" lasts until a report is started or the window has passed.
    function highlightGame(co) {
        var s = co && co.flags && co.flags.acReportNag;
        if (!s || !s.highlight) return null;
        var g = null;
        try { g = co.getGameById(s.highlight); } catch (e) {}
        if (!g || reported(co, g) || !reportable(co, g)) { s.highlight = null; return null; }
        return g;
    }
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try { highlightGame(GameManager.company); } catch (e) {}
    });

    // A pulsing red frame around an element, faded in and out. TAG's buttons
    // clip their content (overflow: hidden), so there the frame sits inside the edge.
    function pulse(el) {
        if (!el.length || el.find(".acReportPulse").length) return;
        if (el.css("position") === "static") el.css("position", "relative");
        var off = el.css("overflow") === "visible" ? "-4px" : "0";
        var ring = $("<div class='acReportPulse'></div>").css({
            position: "absolute", left: off, top: off, right: off, bottom: off,
            border: "3px solid #D32F2F", "border-radius": $("body").hasClass("acTagMod") ? "5px" : "0", "pointer-events": "none",
            "box-sizing": "border-box"
        });
        el.append(ring);
        try {
            var tw = TweenMax.to(ring[0], 0.55, { opacity: 0.2, yoyo: true, repeat: -1,
                onRepeat: function () { if (!document.body.contains(ring[0])) tw.kill(); } });
        } catch (e) {}
    }
    function markMenu() {
        var co = GameManager.company;
        if (!highlightGame(co)) return;
        var label = menuLabel();
        $("#contextMenu .contextMenuItem, #contextMenu .btn-tm-icon").each(function () {
            var el = $(this);
            if ($.trim(el.find(".label").text() || el.text()) === label) pulse(el);
        });
    }

    // The picker opens on the named game: vanilla's slider moves to its card;
    // TAG's list selects its row and its "Generate Report" button pulses.
    function focusPicker(g) {
        var title = g.title, tries = 0;
        var step = function () {
            try {
                var rows = $(".tm-modal-side-panel-left .tm-game-list .btn-tm-list-select");
                if (rows.length) {
                    var row = rows.filter(function () { return $.trim($(this).find(".tm-game-item-title").text()) === title; }).first();
                    if (row.length) {
                        row.trigger("click");
                        setTimeout(function () { try { pulse($(".tm-game-info-actions .btn-generate-report:visible").first()); } catch (e2) {} }, 120);
                        return;
                    }
                }
                var sl = $("#gameHistoryDialog .royalSlider").data("royalSlider");
                if (sl && sl._slides) {
                    for (var i = 0; i < sl._slides.length; i++) {
                        if ($.trim($(sl._slides[i].content).find(".gameDetailsTitle").first().text()) === title) { sl.goTo(i); return; }
                    }
                }
            } catch (e) {}
            if (++tries < 10) setTimeout(step, 80);
        };
        setTimeout(step, 80);
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            var origMenu = UI.showContextMenu;
            if (origMenu && !origMenu._acReportNag) {
                UI.showContextMenu = function () {
                    var r = origMenu.apply(this, arguments);
                    try { markMenu(); setTimeout(function () { try { markMenu(); } catch (e2) {} }, 0); } catch (e) {}
                    return r;
                };
                UI.showContextMenu._acReportNag = true;
                for (var k in origMenu) if (origMenu.hasOwnProperty(k) && k !== "_acReportNag") UI.showContextMenu[k] = origMenu[k];
            }
        } catch (e) {}
        try {
            var origHist = UI.showGameHistory;
            if (origHist && !origHist._acReportNag) {
                UI.showGameHistory = function (cb, sequel, report) {
                    var r = origHist.apply(this, arguments);
                    try {
                        // Vanilla's report picker, or TAG's Game History (where its report button is).
                        if (report || isTag()) { var g = highlightGame(GameManager.company); if (g) focusPicker(g); }
                    } catch (e) {}
                    return r;
                };
                UI.showGameHistory._acReportNag = true;
                for (var k2 in origHist) if (origHist.hasOwnProperty(k2) && k2 !== "_acReportNag") UI.showGameHistory[k2] = origHist[k2];
            }
        } catch (e) {}
    });

    window.ACM = window.ACM || {};
    ACM.reportReminder = {
        imagePath: imagePath,
        due: function () { return due(GameManager.company); },
        target: function () { return target(GameManager.company); },
        lastUnreported: function () { return lastUnreported(GameManager.company); },
        notice: function () { return buildNotice(GameManager.company); },
        highlightGame: function () { return highlightGame(GameManager.company); },
        markMenu: markMenu,
        helperModActive: helperModActive,
        NAG: NAG
    };
})();
