// ******************************************************************************************
// FILE: platformGates.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Touch/VR platform gating. Developing for touchscreen and VR platforms
//   requires a dedicated research per category. Each research row appears
//   in the research panel 2 weeks after the FIRST platform of its category
//   reaches the market (announced by an intro event, same pattern as Game
//   Porting in research.js).
//
// MECHANICS:
//   - Gate enforcement is UI-level: the platform picker in the game
//     definition dialog greys out gated platforms (pointer-events: none +
//     a "Requires X" hint line). Platforms.getPlatformsOnMarket is NOT
//     touched — it feeds sales, market share, contracts and rivals, so
//     filtering there would erase the platforms from the world.
//   - Port targets are filtered via ACM.getPlatformGate in port.js.
//   - Publisher contracts DELIBERATELY bypass the gate: a contract can
//     lock a gated platform via lockedSettings.platform without opening
//     the picker. The fiction is that the publisher supplies devkits and
//     SDK access, which gives players an organic early route into the
//     touch/VR era.
//   - Rivals are not gated (separate studios with their own research).
//   - Grandfathering: on saves.loaded, a save that already has games on
//     gated platforms gets that category's research auto-completed, so
//     old saves never lose access they were already using.
//   - Vanilla-only platform set: the touch gate still works (iPhone/iPad/
//     Surface are vanilla platforms); the VR gate stays dormant since all
//     VR platforms are mod customs and the intro event never finds one.
//
// STATE (company.flags): acTouchGateEventFired / acVRGateEventFired.
// Researched-state lives in company.researchCompleted like all research.
// ******************************************************************************************

(function () {

    var GATES = [
        {
            key: "touch",
            researchId: "touchDev_UME",
            researchName: "Touchscreen Development",
            eventFlag: "acTouchGateEventFired",
            pointsCost: 60,
            cost: 200000,
            platformIds: [
                "grPhone",                                  // iPhone
                "grPad",                                    // iPad
                "mPad",                                     // Microsoft Surface
                "5d1fa382-4c97-43e8-9b62-7e4a2d1c8f05",     // iPod touch
                "8e2a91d4-7c63-4f15-a3b8-9e6d2f8b4051",     // Android
                "a4ca3676-f9db-4f8f-bbe4-395f4726764e"      // Windows Phone
            ],
            introHeader: "The touch revolution",
            introText: "Capacitive multitouch phones have reached consumers, and software built for fingertips is becoming its own discipline. Gesture input, multitouch and on-screen controls require dedicated research before the studio can develop for touchscreen platforms. Touchscreen Development is now available in the research panel.",
            completeHeader: "Touchscreen Development complete",
            completeText: "The team has mastered multitouch input, gesture recognition and interface design for fingertips. Touchscreen platforms are now available when developing games.",
            researchDescription: "Master multitouch input, gestures and interfaces designed for fingertips. Required before developing games for touchscreen platforms."
        },
        {
            key: "vr",
            researchId: "vrDev_UME",
            researchName: "VR Development",
            eventFlag: "acVRGateEventFired",
            pointsCost: 100,
            cost: 750000,
            platformIds: [
                "84b62722-1b3a-4bbd-aad9-fd73613f0737",     // Oculus Rift
                "c8e4f1a2-7b63-4d09-9e15-2a8c6d3f5b70",     // HTC Vive
                "f83a2153-9d1a-45c5-bc96-13a89e41d8e9",     // PlayStation VR
                "e4d3f572-1ac5-4b0d-a3df-7b5a51a1d368",     // PlayStation VR2
                "a3c5d8e2-f7b1-4a9c-d6e8-c2f9e4b1a7d5",     // Oculus Go
                "b2a819df-8e0f-431e-b851-f76ea1bc7d9a",     // Oculus Quest
                "3f28ff32-3e95-4e20-a343-5be31f5bb552",     // Oculus Quest 2
                "0b23b575-a09b-4679-99d2-49953381759f",     // Meta Quest 3
                "5e9a7c34-2b81-4d6f-9e03-7a4c8b1df562"      // Steam Frame
            ],
            introHeader: "Virtual reality arrives",
            introText: "Consumer headsets with room-scale tracking are shipping, and early adopters are hungry for software. Developing for them means rethinking rendering budgets, locomotion and player comfort from the ground up. VR Development is now available in the research panel.",
            completeHeader: "VR Development complete",
            completeText: "The team can now build for stereoscopic rendering, motion tracking and comfort-first design. VR platforms are available when developing games.",
            researchDescription: "Learn stereoscopic rendering, motion tracking and comfort-first design. Required before developing games for VR platforms."
        }
    ];

    function _isResearched(company, gate) {
        return !!(company && company.researchCompleted && company.researchCompleted.some(function (r) {
            return r && r.id === gate.researchId;
        }));
    }

    // Publish week (scaled by game length via getWeekFromDateString) of the
    // category's earliest platform, or null when none exists in this run
    // (e.g. VR under the vanilla-only platform set).
    // Memoized per gate: the intro triggers are polled ten times per game
    // week, and the answer only changes when the pool changes (platform-set
    // filter, in place) or the game length changes (scaled weeks). Both are
    // in the key; save events clear it as well.
    var _firstWeekMemo = {};
    function _clearFirstWeekMemo() { _firstWeekMemo = {}; }
    if (GDT.eventKeys && GDT.eventKeys.saves) {
        GDT.on(GDT.eventKeys.saves.loading, _clearFirstWeekMemo);
        GDT.on(GDT.eventKeys.saves.loaded, _clearFirstWeekMemo);
        GDT.on(GDT.eventKeys.saves.newGame, _clearFirstWeekMemo);
    }
    function _firstPlatformWeek(gate) {
        var min = null;
        try {
            var all = Platforms.allPlatforms || [];
            var modifier = (GameManager.flags && GameManager.flags.gameLengthModifier) || 1;
            var key = gate.key + "|" + all.length + "|" + modifier;
            if (_firstWeekMemo.hasOwnProperty(key)) return _firstWeekMemo[key];
            for (var i = 0; i < all.length; i++) {
                var p = all[i];
                if (!p || gate.platformIds.indexOf(p.id) === -1 || !p.published) continue;
                var w = General.getWeekFromDateString(p.published);
                if (min === null || w < min) min = w;
            }
            _firstWeekMemo[key] = min;
        } catch (e) {}
        return min;
    }

    // Gate lookup for a platform: returns the gate object when the platform
    // is gated AND its research is not completed, otherwise null.
    function _getGate(platform, company) {
        if (!platform) return null;
        for (var i = 0; i < GATES.length; i++) {
            if (GATES[i].platformIds.indexOf(platform.id) !== -1 && !_isResearched(company, GATES[i])) {
                return GATES[i];
            }
        }
        return null;
    }

    window.ACM = window.ACM || {};
    ACM.getPlatformGate = function (platform, company) {
        return _getGate(platform, company || GameManager.company);
    };

    // ── Research items (Research.SpecialItems, same pattern as Game
    //    Porting in research.js) ──────────────────────────────────────────
    function _makeResearchItem(gate) {
        var item = {
            id: gate.researchId,
            name: gate.researchName,
            description: gate.researchDescription,
            pointsCost: gate.pointsCost,
            duration: 10000,
            cost: gate.cost,
            canResearch: function (company) {
                if (!company || !company.flags || !company.flags[gate.eventFlag]) return false;
                if (_isResearched(company, gate)) return false;
                return true;
            },
            category: "Project Management",
            categoryDisplayName: "Project Management",
            complete: function () {
                var company = GameManager.company;
                if (!company) return;
                company.notifications.push(new Notification({
                    header: gate.completeHeader,
                    text: gate.completeText
                }));
            }
        };
        return item;
    }

    var _researchItems = [];
    for (var gi = 0; gi < GATES.length; gi++) {
        _researchItems.push(_makeResearchItem(GATES[gi]));
        // Names and descriptions in the player's language (main.js ACM.l10n);
        // the gate's own researchName feeds the "Requires {0}" hint.
        // categoryDisplayName resolves through the game's own table.
        ACM.l10n(GATES[gi], ["researchName", "introText", "completeText"]);
        ACM.l10n(_researchItems[gi], ["name", "description", "categoryDisplayName"]);
    }

    var _injectResearch = function () {
        try {
            if (typeof Research === "undefined" || !Research.SpecialItems) return;
            for (var i = 0; i < _researchItems.length; i++) {
                var item = _researchItems[i];
                if (!Research.SpecialItems.some(function (r) { return r && r.id === item.id; })) {
                    Research.SpecialItems.push(item);
                }
            }
        } catch (e) {}
    };
    GDT.on(GDT.eventKeys.saves.newGame, _injectResearch);
    GDT.on(GDT.eventKeys.saves.loading, _injectResearch);
    _injectResearch();

    // ── Intro events: fire 2 weeks after the category's first platform ───
    for (var ei = 0; ei < GATES.length; ei++) {
        (function (gate) {
            GDT.addEvent({
                id: "allconsoles2026-" + gate.key + "-gate-notify",
                isRandom: true,
                maxTriggers: 1,
                trigger: function (company) {
                    if (!company.flags) company.flags = {};
                    if (company.flags[gate.eventFlag]) return false;
                    if (_isResearched(company, gate)) {
                        company.flags[gate.eventFlag] = true;
                        return false;
                    }
                    var first = _firstPlatformWeek(gate);
                    if (first === null) return false;
                    if (company.currentWeek < first + 2) return false;
                    company.flags[gate.eventFlag] = true;
                    // Through the regular queue like every other industry
                    // news item: the push interceptor and the probing
                    // chronicle see it, and the player's message settings
                    // decide popup vs sidebar. A direct
                    // activeNotifications.addRange bypassed all of that.
                    company.notifications.push(new Notification({
                        header: gate.introHeader,
                        text: gate.introText,
                        type: "IndustryNews"
                    }));
                    return false;
                }
            });
        })(GATES[ei]);
    }

    // ── Grandfathering: saves that already develop for gated platforms ───
    // A save from BEFORE the gates existed, with released games (or a game
    // in development) on a gated platform, gets that research
    // auto-completed once. Prevents retroactively locking players out of a
    // strategy they were already running.
    //
    // This is a ONE-TIME migration, not a per-load rule. Publisher
    // contracts deliberately bypass the gate (the publisher supplies the
    // devkit) without granting the research, so re-running the history scan
    // on every load turned any contract game into permanent proof of
    // "earlier access": saving and reloading unlocked Touch/VR research for
    // free. The stamp below marks a save as migrated so the scan never runs
    // against gameplay that happened after the gates shipped.
    var _MIGRATION_FLAG = "acPlatformGateGrandfatherV1";
    // A game started while the gates exist needs no migration. Stamping it
    // at creation closes the hole where a brand new save could take a
    // publisher contract, save, reload and have the (still unstamped)
    // history scan read that contract game as pre-gate access.
    GDT.on(GDT.eventKeys.saves.newGame, function () {
        try {
            var c = GameManager.company;
            if (!c) return;
            if (!c.flags) c.flags = {};
            c.flags[_MIGRATION_FLAG] = true;
        } catch (e) {}
    });
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.researchCompleted) return;
            if (!company.flags) company.flags = {};
            // Already migrated (or created after the gates existed): the
            // gates are the only authority from here on.
            if (company.flags[_MIGRATION_FLAG]) return;
            company.flags[_MIGRATION_FLAG] = true;
            for (var i = 0; i < GATES.length; i++) {
                var gate = GATES[i];
                if (_isResearched(company, gate)) continue;
                var used = false;
                var games = (company.gameLog || []).slice();
                if (company.currentGame) games.push(company.currentGame);
                for (var g = 0; g < games.length && !used; g++) {
                    var plats = games[g] && games[g].platforms;
                    if (!plats) continue;
                    for (var p = 0; p < plats.length; p++) {
                        if (plats[p] && gate.platformIds.indexOf(plats[p].id) !== -1) { used = true; break; }
                    }
                }
                if (used) {
                    var item = null;
                    for (var ri = 0; ri < _researchItems.length; ri++) {
                        if (_researchItems[ri].id === gate.researchId) { item = _researchItems[ri]; break; }
                    }
                    if (item) {
                        company.researchCompleted.push(item);
                        if (!company.flags) company.flags = {};
                        company.flags[gate.eventFlag] = true;
                    }
                }
            }
        } catch (e) {}
    });

    // ── Picker enforcement: grey out gated rows in the platform list ─────
    // Rows are identified by their .platformTitle text (the row's
    // platformId is a jQuery object property, unreadable from the DOM).
    // pointer-events: none blocks the click; the hint line explains why.
    function _resolveByName(name) {
        try {
            var all = Platforms.allPlatforms || [];
            for (var i = 0; i < all.length; i++) {
                if (all[i] && all[i].name === name) return all[i];
            }
        } catch (e) {}
        return null;
    }

    function _decoratePlatformPicker() {
        var company = GameManager.company;
        if (!company) return;
        $(".simplemodal-data").find(".platformTitle").each(function () {
            var $title = $(this);
            var platform = _resolveByName($title.text());
            if (!platform) return;
            var gate = _getGate(platform, company);
            if (!gate) return;
            // The row is the .platformButton clone itself. Climbing to the
            // outermost ancestor below .listContainer would land on GSAP's
            // scroll proxy instead: vanilla appends the rows to
            // .listContainer and then calls UI.createDraggable on it, and
            // Draggable's scrollTop proxy moves EVERY row into a wrapper
            // div. Disabling that wrapper greyed out and blocked the whole
            // platform list as soon as one gated platform was on the market.
            var $row = $title.closest(".platformButton");
            if (!$row.length || $row.hasClass("acGatedPlatformRow")) return;
            $row.addClass("acGatedPlatformRow");
            $row.css({ opacity: "0.45", "pointer-events": "none" });
            $title.append($('<div style="font-size:11px;font-weight:bold;"></div>')
                .text("Requires {0}".localize().format(gate.researchName)));
        });
    }

    (function () {
        if (typeof UI === "undefined" || typeof UI.pickPlatformClick !== "function") return;
        var origPickPlatformClick = UI.pickPlatformClick;
        UI.pickPlatformClick = function () {
            var result = origPickPlatformClick.apply(this, arguments);
            try { _decoratePlatformPicker(); } catch (e) {}
            return result;
        };
    })();
})();
