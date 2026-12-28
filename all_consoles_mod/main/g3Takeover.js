// ******************************************************************************************
// FILE: g3Takeover.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
//
// The end of G3. E3, the convention G3 stands for, was cancelled in 2020,
// held online only in 2021, cancelled again in 2022 and 2023, and ended for
// good in December 2023 as the big publishers moved to their own showcases.
//
// Here the studio decides the convention's fate. Half a game year before the
// G3 that matches 2020 (June 2020 is 27/5/3 by the date calculator, so the G3
// of year 27 on the 30-year calendar), the organisers ask the studio to take
// it over:
//   - Take it over: the studio hosts the convention every year and names it.
//     Each year the booth picker is replaced by one question: host it this
//     year for three times the Large Booth (4.5M) with the best spot on the
//     floor (vanilla's custom booth, stand factor 2.0, the same as the
//     game's own convention), or cancel it for good.
//   - Let it end, at the offer or in any later year: the convention is over,
//     2 % of the fans turn away, and the question never comes again. From
//     then on the only conventions are the game's own R&D project Own
//     Convention, which vanilla runs in the same yearly slot.
// In a year when Own Convention is ready, vanilla holds it in that slot and
// no booth picker is made, so no question comes that year. The AI studios'
// G3 bonus (rivals.js) is untouched: they hold their own showcases, and in a
// multiplayer room with shared AI studios one player's choice must not change
// the studios' results for the others.
//
// Vanilla (codeNw.js General.proceedOneWeek) pushes "{BoothPicker}" in month
// 5 week 1 of every year from year 8 once the studio has left the garage, and
// runs the convention (General.runConference) in month 6 week 2 when
// company.conferenceStandFactor is set. The factor is only cleared when the
// booth picker opens, so it is cleared here whenever the picker is removed.

(function () {
    "use strict";

    var ID = { offer: "allconsoles2026-g3-offer", host: "allconsoles2026-g3-host" };
    var OFFER_DATE = "26/11/1";
    var LARGE_BOOTH = 3, HOST_BOOTH = 4;
    var COST_FACTOR = 3, COST_FALLBACK = 4500000;
    var HOST_FACTOR_FALLBACK = 2;
    // Month 5 week 1 (the booth picker) to month 6 week 2 (the convention).
    var CONFERENCE_AFTER = 5;
    var CANCEL_FANS = 0.02;
    var NAME_MAX = 30;
    var DEFAULT_NAME = "G3";
    var IMG = "./images/projectIcons/superb/convention.png";

    function state(co) {
        if (!co.flags) co.flags = {};
        if (!co.flags.acG3) co.flags.acG3 = {};
        return co.flags.acG3;
    }
    function boothOf(co, id) {
        var b = co.booths || [];
        for (var i = 0; i < b.length; i++) if (b[i] && b[i].id === id) return b[i];
        return null;
    }
    function hostCost(co) {
        var b = boothOf(co, LARGE_BOOTH);
        return (b && b.cost > 0) ? b.cost * COST_FACTOR : COST_FALLBACK;
    }
    function hostFactor(co) {
        var b = boothOf(co, HOST_BOOTH);
        return (b && b.standFactor > 0) ? b.standFactor : HOST_FACTOR_FALLBACK;
    }
    function nameOf(co) { return state(co).name || DEFAULT_NAME; }
    function money(v) { return UI.getShortNumberString(v); }
    // The language's own digit grouping (Spanish writes 1.234).
    function thou(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    function disabled() { return typeof GameFlags !== "undefined" && !!GameFlags.CONFERENCE_DISABLED; }
    function share(msg, detail) {
        try { if (window.ACM && ACM.shareError) ACM.shareError({ msg: msg, url: "g3Takeover.js", line: 0, stack: detail || "" }); } catch (e) {}
    }
    function notice(header, text, type) {
        var n = new Notification({ header: header, text: text, image: IMG, type: type || "IndustryNews" });
        n._acDescApplied = true;
        return n;
    }
    // A name the player typed: one line, no braces (the name is shown through
    // format templates), at most NAME_MAX characters.
    function cleanName(s) {
        s = String(s == null ? "" : s).replace(/[\r\n\t{}]+/g, " ").replace(/\s+/g, " ").trim();
        if (s.length > NAME_MAX) s = s.substring(0, NAME_MAX).trim();
        return s || DEFAULT_NAME;
    }

    // ── Ending the convention ──────────────────────────────────────────
    function end(co, fromOffer) {
        var s = state(co), name = fromOffer ? DEFAULT_NAME : nameOf(co);
        s.st = "over";
        s.endedAt = Math.floor(co.currentWeek);
        if (s.ask) s.ask.done = true;
        var lost = Math.floor((co.fans || 0) * CANCEL_FANS);
        if (lost > 0) co.adjustFans(-lost);
        var text = fromOffer
            ? "With no one to take it over, the G3 has been cancelled for good. Fans who came every year feel let down, the press calls it the end of an era for game conventions, and many blame the studios that let it die, ours among them.".localize()
            : "{0} has cancelled {1} for good. Fans who came every year are angry, and the press calls it the end of an era for game conventions.".localize().format(co.name, name);
        text += "\n\n" + "From now on, the only conventions are the ones we stage ourselves through the R&D lab.".localize();
        if (lost > 0) text += "\n\n" + "-{0} fans".localize().format(thou(lost));
        co.notifications.push(notice("{0} is over".format(name), text));
    }

    // ── The offer ──────────────────────────────────────────────────────
    var offerEvent = {
        id: ID.offer,
        isRandom: true,
        maxTriggers: 1,
        trigger: function (co) {
            if (!co || co.currentLevel <= 1 || disabled()) return false;
            var s = state(co);
            if (s.st) return false;
            try { if (co.getCurrentDate().year <= 7) return false; } catch (e) { return false; }
            return co.currentWeek >= General.getWeekFromDateString(OFFER_DATE);
        },
        getNotification: function (co) {
            var s = state(co), cost = hostCost(co);
            s.st = "offered";
            return new Notification({
                sourceId: ID.offer,
                header: "G3 in Trouble",
                text: "The big publishers keep pulling out of the G3 to hold their own online showcases, and the organisers can no longer carry the show. They have asked {0} to take it over.\n\nWe would host it every year under a name of our own, with the best spot on the floor, for {1} cr. a year. If no one takes it over, the G3 ends for good and the fans will be disappointed.".localize().format(co.name, money(cost)),
                image: IMG,
                options: ["Take over the G3".localize(), "Let the G3 end".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company;
            if (!co) return;
            var s = state(co);
            if (s.st !== "offered") return;
            if (decision === 0) {
                s.st = "host";
                s.since = Math.floor(co.currentWeek);
                // The decision popup closes first; the name window opens after.
                setTimeout(function () { showNameDialog(co); }, 450);
            } else {
                end(co, true);
            }
        }
    };

    // ── The yearly question ────────────────────────────────────────────
    var hostEvent = {
        id: ID.host,
        isRandom: true,
        trigger: function (co) {
            if (!co) return false;
            var s = state(co), a = s.ask;
            return s.st === "host" && !!a && !a.shown && !a.done;
        },
        getNotification: function (co) {
            var s = state(co), a = s.ask, name = nameOf(co), cost = hostCost(co);
            a.shown = true;
            a.cost = cost;
            return new Notification({
                sourceId: ID.host,
                header: "{0} in four weeks".format(name),
                text: "{0} opens in four weeks. Hosting it this year costs {1} cr., and our studio gets the best spot on the floor.\n\nIf we cancel it, it is gone for good. Fans who come every year will not take it well, and only the conventions we stage ourselves through the R&D lab will remain.".localize().format(name, money(cost)),
                image: IMG,
                options: ["Host it ({0} cr.)".localize().format(money(cost)), "Cancel it for good".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company;
            if (!co) return;
            var s = state(co), a = s.ask;
            if (s.st !== "host" || !a || a.done) return;
            a.done = true;
            if (decision !== 0) { end(co, false); return; }
            var cost = a.cost || hostCost(co), wk = Math.floor(co.currentWeek);
            // A sidebar decision can be answered weeks later. A year later
            // the convention is gone; nothing is charged.
            if (wk >= a.at + 48) return;
            co.adjustCash(-cost, nameOf(co));
            co.conferenceStandFactor = hostFactor(co);
            if (!co.flags) co.flags = {};
            co.flags.isCustomConference = true;
            a.hosted = true;
            // Answered after the convention's week: vanilla's week has
            // passed, so the convention is held now.
            if (wk >= a.conf) {
                try { General.runConference(co); } catch (eRun) { share("Hosted convention could not run", String(eRun && eRun.message || eRun)); }
            }
        }
    };

    // ── The booth picker replaced ──────────────────────────────────────
    // Runs after vanilla's week, with the week vanilla processed (the
    // catch-up loop can process several weeks in one frame, and
    // company.currentWeek is already ahead then).
    function afterWeek(co, week) {
        if (!co || !co.notifications) return;
        var s = co.flags && co.flags.acG3;
        if (!s || (s.st !== "host" && s.st !== "over")) return;
        var found = false;
        for (var i = co.notifications.length - 1; i >= 0; i--) {
            var n = co.notifications[i];
            if (n && n.header === "{BoothPicker}") { co.notifications.splice(i, 1); found = true; }
        }
        if (!found) return;
        co.conferenceStandFactor = null;
        if (s.st === "host") {
            var w = Math.floor(week);
            s.ask = { at: w, conf: w + CONFERENCE_AFTER };
        }
    }

    // ── The convention under its own name ──────────────────────────────
    // The game titles the convention window "{company} Convention" for the
    // host's booth and the result says "Our convention", for the studio's own
    // convention from the R&D lab and for the one taken over alike. When the
    // hosted one is held, both notices are stamped with the name the player
    // chose; the window takes it as its title and the result names it on its
    // first line. A lab convention in a later year keeps the game's texts:
    // `ask` is then a year old.
    function hostedNow(co) {
        var s = co && co.flags && co.flags.acG3, a = s && s.ask;
        return !!(s && s.st === "host" && a && a.hosted && co.flags.isCustomConference && Math.floor(co.currentWeek) < a.at + 48);
    }
    var named = false;
    function installName() {
        if (named || typeof General === "undefined" || typeof General.runConference !== "function" ||
            typeof UI === "undefined" || typeof UI._showGameConferenceAnimation !== "function") return;
        named = true;
        var run = General.runConference, show = UI._showGameConferenceAnimation, k;
        var wrappedRun = function (co) {
            var name = null, from = 0;
            try { if (hostedNow(co)) { name = nameOf(co); from = co.notifications.length; } } catch (e) { name = null; }
            var r = run.apply(this, arguments);
            try {
                for (var i = from; name && i < co.notifications.length; i++) {
                    var n = co.notifications[i];
                    if (!n) continue;
                    if (n.header === "{GameConferenceAnimation}") n.acG3Name = name;
                    else if (n.type === NotificationType.SalesReports) n.text = name + "\n" + n.text;
                }
            } catch (e2) {}
            return r;
        };
        var wrappedShow = function (n) {
            var r = show.apply(this, arguments);
            try {
                if (n && n.acG3Name) {
                    var $t = $("#gameConferenceAnimationDialog").find(".windowTitle");
                    $t.text(n.acG3Name);
                    UI.maxFont("bolder", $t, 34);
                }
            } catch (e) {}
            return r;
        };
        for (k in run) if (run.hasOwnProperty(k)) wrappedRun[k] = run[k];
        for (k in show) if (show.hasOwnProperty(k)) wrappedShow[k] = show[k];
        General.runConference = wrappedRun;
        UI._showGameConferenceAnimation = wrappedShow;
    }

    function install() {
        installName();
        if (typeof General !== "undefined" && typeof General.proceedOneWeek === "function" && !General.proceedOneWeek._acG3Take) {
            var orig = General.proceedOneWeek;
            var wrapped = function (co, week) {
                var w = week || (co && co.currentWeek);
                var r = orig.apply(this, arguments);
                try { afterWeek(co, w); } catch (e) { share("G3 takeover week failed", String(e && e.stack || e)); }
                return r;
            };
            for (var k in orig) if (orig.hasOwnProperty(k)) wrapped[k] = orig[k];
            wrapped._acG3Take = true;
            General.proceedOneWeek = wrapped;
        }
        // A booth picker that still reaches the screen (a save made with it
        // queued, or another mod pushing one) is closed the way the picker
        // closes itself.
        if (typeof GameManager !== "undefined" && typeof GameManager.showBoothList === "function" && !GameManager.showBoothList._acG3Take) {
            var origShow = GameManager.showBoothList;
            var wrappedShow = function (n, cb) {
                var co = GameManager.company, s = co && co.flags && co.flags.acG3;
                if (s && (s.st === "host" || s.st === "over")) {
                    try { GameManager.removeFromActiveNotifications(n); } catch (e1) {}
                    try { GameManager.resume(true); } catch (e2) {}
                    if (typeof cb === "function") cb();
                    return;
                }
                return origShow.apply(this, arguments);
            };
            for (var k2 in origShow) if (origShow.hasOwnProperty(k2)) wrappedShow[k2] = origShow[k2];
            wrappedShow._acG3Take = true;
            GameManager.showBoothList = wrappedShow;
        }
    }

    // ── Naming the convention ──────────────────────────────────────────
    // Built on the rename window's elements (marketShare.css themes them in
    // all four display modes).
    function showNameDialog(co, onDone) {
        if (!co || co !== GameManager.company) return;
        if (document.getElementById("acMarketShareWindow")) { setTimeout(function () { showNameDialog(co, onDone); }, 500); return; }
        var s = state(co);
        try { GameManager.pause(true); } catch (e) {}
        var useTag = !!(document.body && document.body.classList && document.body.classList.contains("acTagMod"));

        var backdrop = document.createElement("div");
        backdrop.id = "acMarketShareBackdrop";
        var win = document.createElement("div");
        win.id = "acMarketShareWindow";
        win.className = "acG3NameWindow";
        if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);
        win.style.maxWidth = "500px";

        var title = document.createElement("div");
        title.className = "acTitle";
        title.textContent = "Name Your Convention".localize();
        win.appendChild(title);

        var body = document.createElement("div");
        body.style.cssText = "padding:18px 24px 4px;";
        var input = document.createElement("input");
        input.type = "text";
        input.className = "acRenameInput";
        input.maxLength = NAME_MAX;
        input.spellcheck = false;
        input.value = s.name || DEFAULT_NAME;
        body.appendChild(input);
        win.appendChild(body);

        var row = document.createElement("div");
        row.style.cssText = "display:flex;justify-content:flex-end;padding:0 24px 18px;";
        var ok = document.createElement("button");
        ok.className = useTag ? "orangeButton btn-tm-action btn-tm-action-success" : "orangeButton";
        ok.textContent = "OK".localize();
        ok.style.cssText = "min-width:90px;padding:6px 14px;";
        row.appendChild(ok);
        win.appendChild(row);

        document.body.appendChild(backdrop);
        document.body.appendChild(win);
        requestAnimationFrame(function () { requestAnimationFrame(function () { win.classList.add("acShow"); }); });
        setTimeout(function () { try { input.focus(); input.select(); } catch (e) {} }, 60);

        var closed = false;
        function done() {
            if (closed) return;
            closed = true;
            // Read again: the flags object can be replaced while the window
            // is open (seen with TAG), and a name kept on the old one is lost.
            s = state(co);
            s.name = cleanName(input.value);
            document.removeEventListener("keydown", onKey, true);
            win.classList.remove("acShow");
            win.classList.add("acHide");
            setTimeout(function () {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                try { GameManager.resume(true); } catch (e) {}
                if (typeof onDone === "function") onDone(s.name);
            }, 150);
        }
        // Enter and Escape both keep what is in the field; the game's own
        // keys (arrows, N, F5, P, F) never see the typing.
        function onKey(e) {
            // A window removed by other code (no done()) would otherwise keep
            // taking Enter and Esc from the whole page.
            if (!win.parentNode) { document.removeEventListener("keydown", onKey, true); return; }
            if (e.keyCode === 13 || e.keyCode === 27) { e.preventDefault(); e.stopPropagation(); done(); return; }
            if (e.target === input) e.stopPropagation();
        }
        document.addEventListener("keydown", onKey, true);
        input.addEventListener("keyup", function (e) { e.stopPropagation(); });
        input.addEventListener("keypress", function (e) { e.stopPropagation(); });
        ok.onclick = done;
    }

    window.ACM = window.ACM || {};
    ACM.g3Takeover = {
        ID: ID,
        OFFER_DATE: OFFER_DATE,
        state: state,
        hostCost: hostCost,
        hostFactor: hostFactor,
        nameOf: nameOf,
        cleanName: cleanName,
        afterWeek: afterWeek,
        showNameDialog: showNameDialog,
        events: { offer: offerEvent, host: hostEvent }
    };

    GDT.addEvent(offerEvent);
    GDT.addEvent(hostEvent);
    install();
    GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();
