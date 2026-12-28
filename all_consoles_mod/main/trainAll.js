// ******************************************************************************************
// FILE: trainAll.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE: "Train ALL staff..." in the office context menu (2026-10-12): one course for
// every staffer who is free, from vanilla's own training menu.
//
// The entry opens vanilla's training menu for the first free staffer, so the menu
// keeps vanilla's and TAG's look. While it is open:
//   - Training.getAvailableTraining lists only the skill courses (isSkillTraining).
//     Specialist, boost, welcome and management trainings are choices for one
//     person and stay on the per-staff Train... menu.
//   - Research.getPointsCost / getResearchCost return the price for everyone who
//     can take the course, so the rows show the total and vanilla's own
//     affordability check (red cost, disabled row) applies to the total.
//   - GameManager.research starts the chosen course for each free staffer through
//     vanilla's own call, at the per-person price, with selectedChar set to them.
// Skill courses depend only on company flags (canUse), never on the staffer, so a
// course the first staffer can take is a course all of them can take.

(function () {
    "use strict";

    var EXCLUDE = { codingContest: true };
    var bulk = null;    // { ids, counts, names, menuOpen, building, starting }
    // Each wrapper is installed once. A flag on the wrapper function is not
    // enough: other files wrap the same functions afterwards (vacation.js the
    // context menu, rnd.js the research costs), and the mod.allLoaded pass
    // would then wrap a second time (two menu entries, the price multiplied
    // twice).
    var done = {};

    var idleState = function () {
        return (typeof CharacterState !== "undefined" && CharacterState.Idle) || "Idle";
    };

    var freeStaff = function (company) {
        if (!company || !company.staff) return [];
        var idle = idleState();
        return company.staff.filter(function (s) {
            return s && s.state === idle && !s.currentResearch && !(s.flags && s.flags._acPendingVacation);
        });
    };

    var canTake = function (t, s, company) {
        try { return !t.canUse || !!t.canUse(s, company); } catch (e) { return false; }
    };

    var isBulkCourse = function (t) {
        return !!(t && t.isTraining && t.isSkillTraining && !EXCLUDE[t.id]);
    };

    var endBulk = function (b) {
        if (bulk === b) bulk = null;
    };

    // ── Price and list wrappers (active only while the bulk menu is open) ──
    var installWrappers = function () {
        if (!done.list && typeof Training !== "undefined" && typeof Training.getAvailableTraining === "function") {
            done.list = true;
            var origList = Training.getAvailableTraining;
            Training.getAvailableTraining = function () {
                var r = origList.apply(this, arguments);
                if (bulk && bulk.building && r && r.filter) r = r.filter(isBulkCourse);
                return r;
            };
        }
        if (typeof Research !== "undefined") {
            ["getPointsCost", "getResearchCost"].forEach(function (name) {
                var orig = Research[name];
                if (typeof orig !== "function" || done[name]) return;
                done[name] = true;
                var w = function (item) {
                    var v = orig.apply(this, arguments);
                    if (bulk && bulk.menuOpen && !bulk.starting && item && isBulkCourse(item)) {
                        var n = bulk.counts[item.id];
                        if (n > 1 && typeof v === "number") return v * n;
                    }
                    return v;
                };
                Research[name] = w;
            });
        }
        if (typeof GameManager !== "undefined" && typeof GameManager.research === "function" && !done.research) {
            done.research = true;
            var origResearch = GameManager.research;
            var research = function (item, type) {
                if (!bulk || !bulk.menuOpen || type !== "training" || !isBulkCourse(item)) return origResearch.apply(this, arguments);
                var b = bulk, co = GameManager.company, self = this;
                var prev = GameManager.uiSettings.selectedChar;
                b.starting = true;
                try {
                    freeStaff(co).forEach(function (s) {
                        if (b.ids.indexOf(s.id) === -1 || !canTake(item, s, co)) return;
                        var rp = Research.getPointsCost(item) || 0, cr = Research.getResearchCost(item) || 0;
                        if (co.researchPoints < rp || co.cash < cr) return;
                        GameManager.uiSettings.selectedChar = s.id;
                        origResearch.call(self, item, type);
                    });
                } finally {
                    GameManager.uiSettings.selectedChar = prev;
                    b.starting = false;
                }
            };
            GameManager.research = research;
        }
    };

    // ── The menu ──
    var injectCss = function () {
        if (document.getElementById("acTrainAllCss")) return;
        var st = document.createElement("style");
        st.id = "acTrainAllCss";
        st.textContent =
            ".acTrainAllInfo { padding: 10px 12px; font-size: 13pt; line-height: 1.35; }" +
            ".acTrainAllInfo .acTrainAllHead { font-weight: bold; margin-bottom: 4px; }" +
            ".acTrainAllInfo .acTrainAllNames { margin-bottom: 8px; }" +
            ".acTrainAllInfo .acTrainAllName { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }" +
            ".acTrainAllInfo .acTrainAllNote { opacity: 0.75; font-size: 11pt; }" +
            "#researchMenu > .windowBorder > .acTrainAllInfo { margin: 0 16px 6px 16px; }";
        document.head.appendChild(st);
    };

    // Runs right after the menu is built and again on the next ticks: TAG's own
    // training patch can sit outside this one (load order), and it removes the
    // staff panel and adds its side module after this wrapper has returned.
    var decorate = function (b) {
        if (bulk !== b || !b.menuOpen) return;
        var $menu = $("#researchMenu");
        if (!$menu.length) return;
        injectCss();
        $menu.find(".windowTitle").first().text("Train All Staff".localize());
        var head = "Free to train ({0}):".localize().format(b.ids.length);
        var $names = $('<div class="acTrainAllNames"></div>');
        b.names.forEach(function (n) { $names.append($('<div class="acTrainAllName"></div>').text(n)); });
        var $note = $('<div class="acTrainAllNote"></div>').text("Prices are for all of them together.".localize());
        var $panel = $menu.find(".staffInfoPanel");
        var $side = $(".simplemodal-container .tagStaffModuleInfo").first();
        $(".acTrainAllInfo").remove();
        if ($panel.length) {
            // Vanilla: the staff panel would show the first staffer only.
            var $info = $('<div class="acTrainAllInfo"></div>');
            $info.append($('<div class="acTrainAllHead"></div>').text(head), $names, $note);
            $panel.empty().append($info);
        } else if ($side.length) {
            // TAG: its side module shows the first staffer. The title gets the
            // head and the names follow it. The skill rows stay, because TAG
            // writes a clicked course's effect (+++, ++, +) beside each skill
            // there, but the numbers belong to the first staffer only and are
            // hidden. Its "Specialization" heading uses the same class as the
            // name, so only the first title, the first line and the skills stay.
            var $title = $side.children(".tagStaffModuleInfoTitle").first();
            var $skills = $side.children(".tagStaffModuleInfoSkills").first();
            $side.children().hide();
            $title.text(head).show();
            $title.after($('<div class="acTrainAllInfo"></div>').append($names, $note));
            $side.children("hr").first().show();
            $skills.show().find(".tagStaffModuleInfoSkillItemNum").hide();
        } else {
            var $info2 = $('<div class="acTrainAllInfo"></div>');
            $info2.append($('<div class="acTrainAllHead"></div>').text(head), $names, $note);
            $menu.find(".windowTitle").first().after($info2);
        }
    };

    var installMenu = function () {
        if (typeof UI === "undefined" || typeof UI.showTrainingMenu !== "function" || done.menu) return;
        done.menu = true;
        var orig = UI.showTrainingMenu;
        var wrapped = function (notification, callback) {
            if (!bulk || bulk.menuOpen) return orig.apply(this, arguments);
            var b = bulk, co = GameManager.company;
            var free = freeStaff(co).filter(function (s) { return b.ids.indexOf(s.id) !== -1; });
            if (free.length < 2) { endBulk(b); return orig.apply(this, arguments); }
            b.ids = free.map(function (s) { return s.id; });
            b.names = free.map(function (s) { return s.name; });
            b.counts = {};
            Training.getAllTrainings().forEach(function (t) {
                if (!isBulkCourse(t)) return;
                b.counts[t.id] = free.filter(function (s) { return canTake(t, s, co); }).length;
            });
            GameManager.uiSettings.selectedChar = free[0].id;
            b.menuOpen = true;
            var closed = false;
            var cb = function () {
                if (!closed) { closed = true; endBulk(b); }
                if (typeof callback === "function") return callback.apply(this, arguments);
            };
            b.building = true;
            try { orig.call(this, notification, cb); }
            finally { b.building = false; }
            try { decorate(b); } catch (e) {}
            setTimeout(function () { try { decorate(b); } catch (e2) {} }, 0);
            setTimeout(function () { try { decorate(b); } catch (e3) {} }, 250);
        };
        UI.showTrainingMenu = wrapped;
    };

    var start = function () {
        var co = GameManager.company;
        var free = freeStaff(co);
        if (free.length < 2) return;
        bulk = { ids: free.map(function (s) { return s.id; }), names: [], counts: {}, menuOpen: false, building: false, starting: false };
        GameManager.uiSettings.selectedChar = free[0].id;
        co.notifications.push(new Notification("{Training}"));
        GameManager.showPendingNotifications();
    };

    // ── Context menu entry ──
    // Icons from game-icons.net ("human-pyramid"), the same pair as the
    // vacation entry: a plain glyph for vanilla's menu and a round coloured
    // one for TAG, injected after TAG has built its button (TAG maps buttons
    // by icon path and leaves an unknown one with an empty icon).
    var iconPath = function (file) {
        var p = (allconsoles2026_modPath + "/images/icons/" + file).replace(/\\/g, "/");
        if (p.indexOf("http") !== 0 && p.indexOf("file") !== 0 && p.indexOf(":") !== -1) p = "file:///" + p;
        return p;
    };
    var ICON = iconPath("human-pyramid.svg");
    var LABEL = function () { return "Train ALL staff...".localize(); };

    var installContextMenu = function () {
        if (typeof UI === "undefined" || typeof UI._showContextMenu !== "function" || done.ctx) return;
        done.ctx = true;
        var orig = UI._showContextMenu;
        var wrapped = function (b, items, f, l) {
            try {
                var co = GameManager.company;
                var isMain = false;
                if (items && items.length) {
                    for (var i = 0; i < items.length; i++) {
                        var lab = items[i].label || "";
                        if (lab === "Develop New Game...".localize() || lab === "New Game" || lab === "New Game".localize()) { isMain = true; break; }
                    }
                }
                var already = items && items.some(function (it) { return it && it.label === LABEL(); });
                if (isMain && !already && co && co.currentLevel > 1 && freeStaff(co).length >= 2) {
                    items.push({
                        icon: ICON,
                        label: LABEL(),
                        action: function () {
                            Sound.click();
                            start();
                        }
                    });
                    setTimeout(function () {
                        $("#contextMenu .btn-tm-context-unknown").each(function () {
                            if ($(this).text().indexOf(LABEL()) === -1) return;
                            var $img = $(this).find("img");
                            $img.attr("src", allconsoles2026_modPath + "/images/icons/human-pyramid-tag.svg");
                            // Fills TAG's 32x32 iconContainer like the vacation icon.
                            $img.css({ transform: "none", position: "relative", width: "100%", height: "100%", left: "0", top: "0" });
                            $(this).removeClass("btn-tm-context-unknown");
                        });
                    }, 10);
                }
            } catch (e) {}
            return orig.call(this, b, items, f, l);
        };
        UI._showContextMenu = wrapped;
    };

    var install = function () {
        installWrappers();
        installMenu();
        installContextMenu();
    };
    install();
    try { GDT.on(GDT.eventKeys.mod.allLoaded, install); } catch (e) {}

    // Loading another company never keeps a half-open bulk session.
    try {
        GDT.on(GDT.eventKeys.saves.loading, function () { bulk = null; });
        GDT.on(GDT.eventKeys.saves.newGame, function () { bulk = null; });
    } catch (e) {}

    if (!window.ACM) window.ACM = {};
    window.ACM.trainAll = { start: start, freeStaff: freeStaff, state: function () { return bulk; } };
})();
