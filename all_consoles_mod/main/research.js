// ******************************************************************************************
// FILE: research.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   Regular (non-R&D-lab) research items using the same system as vanilla
//   Marketing, Sequels, TargetAudience — items pushed into Research.SpecialItems
//   so they appear in the staff research panel.
//
// FORMAT (mirrors vanilla SpecialItems exactly):
//   id, name, pointsCost, duration, cost (cash — deducted automatically by GDT),
//   canResearch(company), category, categoryDisplayName, complete(company)
//
// CURRENT CONTENT:
//   Corporate Rebranding — available 8 weeks after first office move.
//   Costs 20 research points + 50,000 cr. (auto-deducted by GDT on completion).
//   Unlocks company rename via flags.corporateRebrandingUnlocked.
// ******************************************************************************************

(function () {

    // -----------------------------------------------------------------------
    // EVENT: Corporate Rebranding notification
    // Fires 8 weeks after the player moves to their first office (level >= 2).
    // Free — informs the player the research is now available.
    // -----------------------------------------------------------------------
    GDT.addEvent({
        id: "allconsoles2026-corporate-rebranding-notify",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.rebrandEventFired) return false;
            if (company.currentLevel < 2) return false;
            if (!company.flags.firstOfficeWeek) {
                company.flags.firstOfficeWeek = company.currentWeek;
            }
            if (company.currentWeek - company.flags.firstOfficeWeek >= 8) {
                // Set flag immediately so canResearch() is correct this same tick.
                company.flags.rebrandEventFired = true;
                var n = new Notification({
                    header: "A PR firm has been in touch",
                    text: "Now that you have a proper office, a PR firm reached out. For 50,000 cr. and 20 research points they will handle a full studio rebranding. The project is now available in the research panel.".localize(),
                    type: "IndustryNews"
                });
                company.activeNotifications.addRange(n.split());
            }
            return false;
        }
    });

    // -----------------------------------------------------------------------
    // RESEARCH ITEM: Corporate Rebranding
    // Mirrors vanilla SpecialItems format exactly (same as Marketing/Sequels).
    // cost   = 50,000 cr. — GDT deducts this automatically on research start.
    // pointsCost = 20 research points.
    // canResearch: only after the notification event has fired.
    // complete: sets corporateRebrandingUnlocked flag.
    // -----------------------------------------------------------------------
    var _rebrand = {
        id:                  "allconsoles2026-corporate-rebranding",
        name:                "Corporate Rebranding",
        description:         "Lets you rename the company and restyle the building sign at any time from the star menu.",
        pointsCost:          20,
        duration:            10000,
        cost:                50000,
        canResearch: function (company) {
            if (!company.flags || !company.flags.rebrandEventFired) return false;
            if (company.researchCompleted && company.researchCompleted.some(function (r) {
                return r && r.id === _rebrand.id;
            })) return false;
            var lvl = company.currentLevel || 1;
            return lvl >= 2;
        },
        category:            "General",
        categoryDisplayName: "General",
        complete: function () {
            var company = GameManager.company;
            if (!company) return;
            // GDT's research-completion path already appends this to researchCompleted.
            if (!company.flags) company.flags = {};
            company.flags.corporateRebrandingUnlocked = true;

            var n = new Notification({
                header: "Rebranding complete",
                text: "The paperwork is done. You can now rename your company and change the building sign font and color at any time from the star button on the left side of the screen.".localize()
            });
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // EVENT: Research Methodology notification
    // Fires 12 weeks (3 months) after all conditions are met:
    //   office level >= 2, 20+ games shipped, 4+ staff.
    // -----------------------------------------------------------------------
    GDT.addEvent({
        id: "allconsoles2026-research-methodology-notify",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.resMethEventFired) return false;
            if (company.currentLevel < 2) return false;
            if (!company.gameLog || company.gameLog.length < 20) return false;
            if (!company.staff || company.staff.length < 4) return false;

            // All conditions met — start the 12-week timer.
            if (!company.flags.resMethQualifiedWeek) {
                company.flags.resMethQualifiedWeek = company.currentWeek;
            }
            if (company.currentWeek - company.flags.resMethQualifiedWeek >= 12) {
                company.flags.resMethEventFired = true;
                var n = new Notification({
                    header: "New research available",
                    text: "Your experienced team has identified ways to improve how research is conducted during game development. A new Research Methodology project is now available in the research panel.".localize(),
                    type: "IndustryNews"
                });
                company.activeNotifications.addRange(n.split());
            }
            return false;
        }
    });

    // -----------------------------------------------------------------------
    // RESEARCH ITEM: Research Methodology
    // Unlocks a passive +1 RP/week bonus during game development.
    // Requires: office level 2+, 20 games shipped, 4 staff, 12-week delay.
    // Costs 25 research points + 40,000 cr.
    // -----------------------------------------------------------------------
    var _resMeth = {
        id:                  "allconsoles2026-research-methodology",
        name:                "Research Methodology",
        description:         "A structured research workflow: every game in development earns 1 extra research point per week.",
        pointsCost:          25,
        duration:            12000,
        cost:                40000,
        canResearch: function (company) {
            if (!company.flags || !company.flags.resMethEventFired) return false;
            if (company.researchCompleted && company.researchCompleted.some(function (r) {
                return r && r.id === _resMeth.id;
            })) return false;
            return true;
        },
        category:            "General",
        categoryDisplayName: "General",
        complete: function () {
            var company = GameManager.company;
            if (!company) return;
            // GDT's research-completion path already appends this to researchCompleted.
            if (!company.flags) company.flags = {};
            company.flags.researchMethodologyCompleted = true;

            var n = new Notification({
                header: "Research Methodology adopted",
                text: "Your team has implemented a structured research workflow. From now on, every game you develop will generate additional research points throughout development.".localize()
            });
            company.notifications.push(n);
        }
    };

    // Automated QA Pipeline moved to rnd.js as a R&D big project (uses
    // bigProjects/R&D-lab pattern, no cash cost — the lab itself is the
    // investment). Bug-reduction tick still lives below (reads
    // flags.qaPipelineCompleted regardless of which file owns the research).

    // -----------------------------------------------------------------------
    // EVENT: Game Porting notification
    // Fires once the player reaches date 3/4/1, has 5 released games and
    // has PORT_STAFF people in the office (the boss and two employees): a
    // port has three tasks, each needs its own person, so the project is of
    // no use before that. Vanilla schedules its "Medium sized contracts"
    // letter 4-7 weeks after the third person joins, so the notice waits
    // PORT_STAFF_WAIT weeks from the first week the office had three people
    // and does not arrive with it. The event only sets gamePortingEventFired,
    // which gates _gamePorting.canResearch; the player still researches the
    // project normally (80 RP + $200K) to unlock the Port Game feature.
    // -----------------------------------------------------------------------
    var PORT_STAFF = 3, PORT_STAFF_WAIT = 12;
    function portStaffReady(company) {
        return !!(company && company.staff && company.staff.length >= PORT_STAFF);
    }
    GDT.addEvent({
        id: "allconsoles2026-game-porting-notify",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.gamePortingEventFired) return false;
            // Date, release-count and staff gates (all required), see header.
            if (!portStaffReady(company)) return false;
            if (typeof company.flags.acPortStaffWeek !== "number") company.flags.acPortStaffWeek = company.currentWeek;
            if (company.currentWeek < company.flags.acPortStaffWeek + PORT_STAFF_WAIT) return false;
            if (company.currentWeek < General.getWeekFromDateString("3/4/1")) return false;
            if (!company.gameLog || company.gameLog.length < 5) return false;
            // Already researched? Skip the intro.
            if (company.researchCompleted && company.researchCompleted.some(function (r) {
                return r === _gamePorting || (r && r.id === _gamePorting.id);
            })) {
                company.flags.gamePortingEventFired = true;
                return false;
            }

            company.flags.gamePortingEventFired = true;
            var n = new Notification({
                header: "New research available",
                text: "Your studio has built up a catalog of released games, and the team has been thinking about adapting them for other platforms. A new Game Porting project is available in the research panel. Once researched, you can port released games to new platforms via the office context menu.".localize(),
                type: "IndustryNews"
            });
            company.activeNotifications.addRange(n.split());
            return false;
        }
    });

    // -----------------------------------------------------------------------
    // RESEARCH ITEM: Game Porting
    // Top-level research that unlocks the "Port Game..." context menu entry.
    // Uses the same SpecialItems pattern as Corporate Rebranding above
    // (NOT GDT.addResearchItem, which puts items in engineItems — engine
    // features picked during game dev, not the research panel).
    //
    // No external prerequisite — research cost (80 RP + $200K) + the
    // eligibility filter (released game >= 4 weeks old + valid target)
    // is natural pacing on its own. The MultiPlatform gate was too late
    // (year 17+) and would have locked early-game players out entirely.
    // -----------------------------------------------------------------------
    var _gamePorting = {
        id:                  "gamePorting_UME",
        name:                "Game Porting",
        description:         "Port released games to other platforms from the office menu. Each port has its own budget, staff tasks and review.",
        pointsCost:          80,
        duration:            10000,
        cost:                200000,
        canResearch: function (company) {
            if (!company || !company.researchCompleted) return false;
            // Gated on the intro event (allconsoles2026-game-porting-notify),
            // which fires after the first game ships. Mirrors _rebrand and
            // _resMeth. Without this the project is researchable from the
            // very start, before the player is introduced to it.
            if (!company.flags || !company.flags.gamePortingEventFired) return false;
            // A save that saw the notice before the staff gate existed keeps
            // the project hidden until a port can be staffed.
            if (!portStaffReady(company)) return false;
            // Already researched?
            if (company.researchCompleted.some(function (r) {
                return r === _gamePorting || (r && r.id === _gamePorting.id);
            })) return false;
            return true;
        },
        category:            "Project Management",
        categoryDisplayName: "Project Management",
        complete: function () {
            var company = GameManager.company;
            if (!company) return;
            // GDT's research-completion path already appends this to researchCompleted.

            var n = new Notification({
                header: "Game Porting unlocked",
                text: "Your team has worked out a process for porting released games to new platforms. Click an empty area of the office floor and pick Port Game... to start. Each port reuses an existing release: pick a source game, target platform, allocate a one-time budget across Development / Polish / Launch Hype, and drag three staff onto the randomised port tasks. The port runs in the background and ships as a new entry in your game history.".localize()
            });
            company.notifications.push(n);
        }
    };

    // ── Descriptions under the mod's research rows ──
    // Vanilla rows carry only name and cost, and the mod's projects
    // (Corporate Rebranding, Research Methodology, Game Porting, Remakes,
    // the touch/VR gates) say nothing about what they unlock. Items that
    // define `description` get a muted line under the row, the form vanilla
    // itself uses for the "Effect:" line under skill trainings. Rows are
    // decorated AFTER the menu is built, from a wrapper installed at
    // mod.allLoaded so it sits outside TAG's patch: TAG rebuilds each row
    // from its text with a name/cost regex, and text added before that pass
    // would break the parse. Rows are matched on the feature-id attribute
    // vanilla stamps, with the label prefix as fallback.
    function _descriptionForRow(row) {
        var id = row.getAttribute("feature-id");
        var items = (typeof Research !== "undefined" && Research.SpecialItems) || [];
        var label = (row.textContent || "").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || !it.description) continue;
            if (id ? it.id === id : label.indexOf(it.name) === 0) return it.description;
        }
        return null;
    }

    function _decorateResearchRows() {
        var menu = document.getElementById("researchMenu");
        if (!menu) return;
        var rows = menu.querySelectorAll(".selectableGameFeatureItem");
        for (var i = 0; i < rows.length; i++) {
            var row = rows[i];
            if (row.querySelector(".acResearchDesc")) continue;
            var text = _descriptionForRow(row);
            if (!text) continue;
            var el = document.createElement("div");
            el.className = "acResearchDesc";
            el.textContent = text;
            row.appendChild(el);
        }
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || typeof UI.showResearchMenu !== "function") return;
            if (UI._acResearchDescInstalled) return;
            UI._acResearchDescInstalled = true;
            var orig = UI.showResearchMenu;
            UI.showResearchMenu = function () {
                var r = orig.apply(this, arguments);
                try { _decorateResearchRows(); } catch (e) {}
                return r;
            };
            var s = document.createElement("style");
            s.id = "acResearchDescCss";
            s.type = "text/css";
            s.textContent =
                ".acResearchDesc { display: block; font-size: 10.5pt; line-height: 1.3; " +
                "white-space: normal; opacity: 0.8; padding: 0 12px 6px 12px; }\n" +
                "body.acTagMod .acResearchDesc { font-family: 'Roboto', 'Open Sans', sans-serif; " +
                "font-size: .8rem; line-height: 1.15rem; color: #8a9398; opacity: 1; padding: 2px 15px 8px; }\n" +
                "body.acTagMod.dark-mode .acResearchDesc { color: #8a9398; }\n";
            document.head.appendChild(s);
        } catch (e) {}
    });

    // Names and descriptions in the player's language (main.js ACM.l10n).
    // categoryDisplayName resolves through the game's own table.
    ACM.l10n(_rebrand, ["name", "description", "categoryDisplayName"]);
    ACM.l10n(_resMeth, ["name", "description", "categoryDisplayName"]);
    ACM.l10n(_gamePorting, ["name", "description", "categoryDisplayName"]);

    // Inject into Research.SpecialItems — the same array Marketing, Sequels,
    // TargetAudience etc. live in. GDT reads this to populate the research panel.
    var _inject = function () {
        try {
            if (typeof Research === "undefined" || !Research.SpecialItems) return;
            Research.CorporateRebranding = _rebrand;
            if (!Research.SpecialItems.some(function (r) { return r.id === _rebrand.id; })) {
                Research.SpecialItems.push(_rebrand);
            }
            Research.ResearchMethodology = _resMeth;
            if (!Research.SpecialItems.some(function (r) { return r.id === _resMeth.id; })) {
                Research.SpecialItems.push(_resMeth);
            }
            Research.GamePorting = _gamePorting;
            if (!Research.SpecialItems.some(function (r) { return r.id === _gamePorting.id; })) {
                Research.SpecialItems.push(_gamePorting);
            }
        } catch (e) {}
    };

    GDT.on(GDT.eventKeys.saves.newGame, _inject);
    GDT.on(GDT.eventKeys.saves.loading, _inject);

    // -----------------------------------------------------------------------
    // PLATFORM NOVELTY: research point bonus/penalty during game development
    //
    // Each week while developing a game, RP generation is adjusted based on
    // how familiar the studio is with the target platforms:
    //
    //   New platform (never shipped for it)  → +1.0 RP/week per platform
    //   Known platform (already shipped)     → -0.5 RP/week per platform
    //
    // Fractional values accumulate in a carry variable so e.g. 3 new platforms
    // = +3.0 RP/week → once the carry hits ±1 a whole point is awarded/deducted.
    // This keeps the effect noticeable but not sudden.
    //
    // Lookup: company.gameLog[i].platforms[j].id vs current game platforms.
    // -----------------------------------------------------------------------

    // Helper: matches vanilla codeNw.js Reviews.rateGame logic — last shipped
    // game has identical genre + secondGenre + topic. Extension packs are
    // exempted to mirror vanilla. Sequels are NOT exempted here (caller
    // decides) because the sequel branch uses a separate, gentler penalty.
    function _isRepeatGenreTopic(company, game) {
        game = game || (company && company.currentGame);
        if (!game || !company.gameLog || !company.gameLog.length) return false;
        if (game.flags && game.flags.isExtensionPack) return false;
        var last = company.gameLog.last();
        return !!last
            && last.genre === game.genre
            && last.secondGenre === game.secondGenre
            && last.topic === game.topic;
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            // GDT.fire passes no data arg for weekProceeded — use GameManager directly.
            var company = GameManager.company;
            if (!company || !company.currentGame) return;

            // Keep the fractional remainder on the current game. Vanilla saves
            // game.flags, so the carry survives reloads without leaking into a
            // different project or save slot.
            var game = company.currentGame;
            if (!game.flags) game.flags = {};
            var rpCarry = typeof game.flags.acPlatformNoveltyRpCarry === "number" &&
                isFinite(game.flags.acPlatformNoveltyRpCarry)
                ? game.flags.acPlatformNoveltyRpCarry
                : 0;

            var platforms = game.platforms;
            if (!platforms || !platforms.length) return;

            // Build set of platform IDs the studio has shipped games for before.
            var shipped = {};
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var ps = log[i].platforms;
                if (!ps) continue;
                for (var j = 0; j < ps.length; j++) {
                    if (ps[j] && ps[j].id) shipped[ps[j].id] = true;
                }
            }

            // Count new platforms for RP calculations.
            var delta = 0;
            for (var k = 0; k < platforms.length; k++) {
                var pid = platforms[k] && platforms[k].id;
                if (!pid) continue;
                delta += shipped[pid] ? -0.5 : 1.0;
            }

            // ── Sequel / Repeat genre+topic learning penalty ──
            // Sequel: -0.2 RP/week (less to learn from a follow-up).
            // Repeat genre+topic non-sequel: -0.5 RP/week (recycled idea).
            // else-if: a sequel that also matches the previous combo only
            // pays the gentler sequel cost, not both.
            if (game.sequelTo) {
                delta -= 0.2;
            } else if (_isRepeatGenreTopic(company)) {
                delta -= 0.5;
            }

            // ── Research Methodology bonus: +1 RP/week during dev ──
            if (company.flags && company.flags.researchMethodologyCompleted) {
                delta += 1.0;
            }
            // ── Advanced Research Pipeline bonus: +2 RP/week during dev ──
            if (company.flags && company.flags.advancedResearchPipelineActive) {
                delta += 2.0;
            }

            // ── Research Points ──
            if (delta !== 0) {
                rpCarry += delta;
                // Truncate toward zero. Math.trunc does not exist in Chromium 30.
                var whole = rpCarry < 0 ? Math.ceil(rpCarry) : Math.floor(rpCarry);
                if (whole !== 0) {
                    rpCarry -= whole;
                    company.researchPoints = Math.max(0, (company.researchPoints || 0) + whole);
                    try { VisualsManager.updatePoints(); } catch (e) {}
                }
                game.flags.acPlatformNoveltyRpCarry = rpCarry;
            }
        } catch (e) {}
    });

    // -----------------------------------------------------------------------
    // AUTOMATED QA PIPELINE: passive bug reduction during game development
    // Reduces currentGame.bugs by 2 each week, deterministically.
    // Skips engine dev and contracts — only affects actual game development.
    // -----------------------------------------------------------------------
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.flags || !company.flags.qaPipelineCompleted) return;
            var g = company.currentGame;
            if (!g || typeof g.bugs !== "number" || g.bugs <= 0) return;
            g.bugs = Math.max(0, g.bugs - 2);
            try { VisualsManager.updatePoints(); } catch (e) {}
        } catch (e) {}
    });

})();
