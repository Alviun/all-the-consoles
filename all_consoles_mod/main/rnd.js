// ******************************************************************************************
// FILE: rnd.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Custom R&D lab big projects injected into Research.bigProjects.
//   Each project follows the same pattern as vanilla bigProjects in codeNw.js:
//   canResearch(company), iconUri, description, targetZone, complete(company).
//
// HOW IT WORKS:
//   _injectRnD() pushes custom entries into Research.bigProjects on newGame/loading.
//   Weekly passive effects are registered via GDT.eventKeys.gameplay.weekProceeded.
// ******************************************************************************************

(function () {

    // -----------------------------------------------------------------------
    // TIER TABLE EXTENSION FOR v=16 (CRITICAL — see below)
    // Vanilla's five research cost functions all index a fixed tier table with
    // the item's `v` and THROW the bare string "invalid v" on anything outside
    // [1,2,4,6,8,10,12,14]:
    //     Research.getPointsCost / getDuration / getDevCost /
    //     Research.getEnginePoints / getEngineCost
    // The V8 graphics parts below continue vanilla's progression with v=16
    // (V5=10, V6=12, V7=14), which is one step past the end of that table.
    // The parts sit in Research.engineItems from load, so ANY screen that
    // prices engine parts (the custom engine dialog above all) threw and left
    // the game in a stuck pause: "Uncaught invalid v at codeNw.js:1308"
    // with time frozen right after Custom Game Engine
    // finished researching. Reproducible for every player, hence 4.0.1.
    //
    // Each function is wrapped rather than replaced: vanilla runs untouched
    // for every valid `v`, and only its throw is caught. v=16 continues each
    // curve one step; any OTHER unknown v (a third-party mod inventing its
    // own tier) falls back to the top vanilla tier so the game degrades to a
    // wrong price instead of a frozen clock.
    // -----------------------------------------------------------------------
    var V16_POINTS_COST = 400;   // after 250, 300
    var V16_DURATION = 36;       // after 25, 30
    var V16_DEV_COST = 550;      // after 300, 400
    var V16_ENGINE_POINTS = 450; // after 200, 300
    var V16_ENGINE_COST = 700;   // after 350, 500

    // step(item, valueForV16, topVanillaValue)
    function _tier(item, v16, top) {
        return (item && item.v === 16) ? v16 : top;
    }

    function _applyTierWrappers() {
        if (typeof Research === "undefined" || !window.ACM || !ACM.patch) return;

        ACM.patch(Research, "getPointsCost", function (original, item) {
            try { return original(item); } catch (e) {
                var b = _tier(item, V16_POINTS_COST, 300);
                if (item && item.pointsCostAdjustment) b += item.pointsCostAdjustment;
                return b;
            }
        }, "acTierPointsCost");

        ACM.patch(Research, "getDuration", function (original, item) {
            try { return original(item); } catch (e) {
                return 1E3 * _tier(item, V16_DURATION, 30);
            }
        }, "acTierDuration");

        ACM.patch(Research, "getDevCost", function (original, item, game) {
            try { return original(item, game); } catch (e) {
                var c = 1E3 * _tier(item, V16_DEV_COST, 400);
                // Vanilla applies the same two factors and rounds to 1k.
                if (game) {
                    c = c * General.getGameSizeDurationFactor(game.gameSize) *
                        General.getMultiPlatformCostFactor(game);
                    c = 1E3 * Math.floor(c / 1E3);
                }
                return c;
            }
        }, "acTierDevCost");

        ACM.patch(Research, "getEnginePoints", function (original, item) {
            try { return original(item); } catch (e) {
                return _tier(item, V16_ENGINE_POINTS, 300);
            }
        }, "acTierEnginePoints");

        ACM.patch(Research, "getEngineCost", function (original, item) {
            try { return original(item); } catch (e) {
                return 1E3 * _tier(item, V16_ENGINE_COST, 500);
            }
        }, "acTierEngineCost");
    }

    // The wrappers install at file load, but a mod that loads AFTER this one
    // and assigns its own copy of any Research cost function (a common
    // copy-paste-modify pattern) removes the wrapper with it, and the v=16
    // freeze returns even though the fix is "installed". The probe calls
    // each function with a bare {v:16}: wrapped functions return a price,
    // unwrapped ones throw, and a throw triggers a re-wrap of whatever
    // function currently sits on Research (the foreign copy keeps its own
    // behaviour for valid v). Probed again on allLoaded and every save load
    // so no load order leaves the table unguarded.
    function _ensureTierWrappers(where) {
        if (typeof Research === "undefined") return;
        var probe = { v: 16 };
        var broken = false;
        try { Research.getPointsCost(probe); } catch (e1) { broken = true; }
        try { Research.getDuration(probe); } catch (e2) { broken = true; }
        try { Research.getDevCost(probe, null); } catch (e3) { broken = true; }
        try { Research.getEnginePoints(probe); } catch (e4) { broken = true; }
        try { Research.getEngineCost(probe); } catch (e5) { broken = true; }
        if (!broken) return;
        ACM.resetPatches("acTier");
        _applyTierWrappers();
        console.warn("[ACM] Research tier wrappers re-applied at " + where +
            " (another mod replaced a Research cost function)");
    }

    _applyTierWrappers();
    if (typeof GDT !== "undefined" && GDT.on) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { _ensureTierWrappers("allLoaded"); });
        GDT.on(GDT.eventKeys.saves.loaded, function () { _ensureTierWrappers("saveLoaded"); });
    }

    // -----------------------------------------------------------------------
    // R&D BIG PROJECT: Esports Partnership
    // Unlock: R&D lab open + "Online play" researched by staff
    // Cost: 800 research points in the lab
    // Effect: Sets flags.esportsPartnershipActive → grants a fan bonus every
    //         half year (24 weeks) while at least one game is on sale.
    // -----------------------------------------------------------------------
    var _esportsProject = {
        id: "allconsoles2026-esports-partnership",
        name: "Esports Partnership",
        pointsCost: 800,
        canResearch: function (company) {
            // Already researched? Block it.
            if (company.researchCompleted &&
                company.researchCompleted.some(function (r) { return r && r.id === _esportsProject.id; })) return false;
            // Requires: R&D lab unlocked + Internet Opportunities completed.
            if (!company.flags || !company.flags.rndLabUnlocked) return false;
            if (!company.researchCompleted ||
                !company.researchCompleted.some(function (r) { return r && r.id === "opportunityInternet"; })) return false;
            return true;
        },
        iconUri: allconsoles2026_modPath + "/images/research/esports.png",
        description: "Our games are being played competitively online. With the right partnership we could sponsor a professional esports league, bringing in a wave of 1,500 to 3,000 new fans every half year while we have at least one game on the market.",
        targetZone: 2,
        complete: function (company) {
            company.researchCompleted.push(_esportsProject);
            company.flags.esportsPartnershipActive = true;
            company.flags.esportsLastGrantWeek = company.currentWeek;
            var n = new Notification(
                "Lab report",
                "The deal is signed. Our esports sponsorship goes live this week. As long as at least one of our games is on the market, the league will keep our name in front of competitive players around the world.".localize(),
                { image: _esportsProject.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // R&D BIG PROJECT: Advanced Research Pipeline
    // Unlock: R&D lab open
    // Cost: 1000 research points in the lab
    // Effect: Sets flags.advancedResearchPipelineActive → +2 RP/week
    //         during game development (handled in research.js weekProceeded).
    // -----------------------------------------------------------------------
    var _researchPipeline = {
        id: "allconsoles2026-advanced-research-pipeline",
        name: "Advanced Research Pipeline",
        pointsCost: 1000,
        canResearch: function (company) {
            if (company.researchCompleted &&
                company.researchCompleted.some(function (r) { return r && r.id === _researchPipeline.id; })) return false;
            if (!company.flags || !company.flags.rndLabUnlocked) return false;
            return true;
        },
        iconUri: allconsoles2026_modPath + "/images/research/rpresearch.png",
        description: "Develop an advanced internal research pipeline that streamlines how your team generates insights during game development. Every game you build will produce significantly more research points.",
        targetZone: 2,
        complete: function (company) {
            company.researchCompleted.push(_researchPipeline);
            company.flags.advancedResearchPipelineActive = true;
            var n = new Notification(
                "Lab report",
                "The Advanced Research Pipeline is operational. Your team will now generate substantially more research points during every game development project.".localize(),
                { image: _researchPipeline.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // R&D BIG PROJECT: Automated QA Pipeline
    // Unlock: R&D lab open
    // Cost: 800 research points in the lab
    // Effect: Sets flags.qaPipelineCompleted → reduces currentGame.bugs by 2
    //         each week during game development (handled in research.js
    //         weekProceeded tick — same flag, trigger moved to R&D).
    // -----------------------------------------------------------------------
    var _qaPipeline = {
        id: "allconsoles2026-qa-pipeline",
        name: "Automated QA Pipeline",
        pointsCost: 800,
        canResearch: function (company) {
            if (company.researchCompleted &&
                company.researchCompleted.some(function (r) { return r && r.id === _qaPipeline.id; })) return false;
            if (!company.flags || !company.flags.rndLabUnlocked) return false;
            return true;
        },
        iconUri: allconsoles2026_modPath + "/images/research/qa_pipeline.png",
        description: "Build an automated quality-assurance infrastructure with continuous integration and regression testing. Bugs caught and resolved throughout development lead to cleaner releases on every future project.",
        targetZone: 2,
        complete: function (company) {
            company.researchCompleted.push(_qaPipeline);
            company.flags.qaPipelineCompleted = true;
            var n = new Notification(
                "Lab report",
                "The Automated QA Pipeline is live. Continuous testing now catches and resolves bugs throughout development on every future project.".localize(),
                { image: _qaPipeline.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // R&D BIG PROJECT: Parallel Porting
    // Unlock: R&D lab open + Game Porting research
    // Cost: 1200 research points in the lab
    // Effect: Sets flags.masterPortPipelineActive → port workshop offers a
    //         toggle that lets all three budget sliders (Dev/Polish/Hype)
    //         reach max independently (no redistribution). Cost scales
    //         linearly with the sum: all-three-at-100% = 3x budget.
    //
    // Flag name kept as `masterPortPipelineActive` for save compatibility
    // (renaming would break existing saves that have the flag set under
    // the old key). Only the DISPLAY name changed.
    // -----------------------------------------------------------------------
    var _portPipeline = {
        id: "allconsoles2026-master-port-pipeline",
        name: "Parallel Porting",
        pointsCost: 1200,
        canResearch: function (company) {
            if (company.researchCompleted &&
                company.researchCompleted.some(function (r) { return r && r.id === _portPipeline.id; })) return false;
            if (!company.flags || !company.flags.rndLabUnlocked) return false;
            // Requires Game Porting researched first.
            if (!company.researchCompleted ||
                !company.researchCompleted.some(function (r) { return r === "gamePorting_UME" || (r && r.id === "gamePorting_UME"); })) return false;
            return true;
        },
        // PNG, not SVG: TAG's R&D card .projectIcon has width-only CSS
        // (no height), and Chromium 30 mis-sizes SVG-as-<img> when the
        // SVG root only carries a style width/height (no attributes) —
        // the icon rendered as a tiny corner sliver. PNG has reliable
        // intrinsic dimensions. transform.png is the vanilla-palette
        // variant; the TAG-icon-fix below swaps it to port.png under TAG.
        iconUri: allconsoles2026_modPath + "/images/icons/transform.png",
        description: "Master parallel porting workflows. Once researched, the port workshop automatically decouples the budget sliders so Dev, Polish and Launch Hype can all run at maximum simultaneously. Total cost scales with the combined slider sum, up to 3x the baseline.",
        targetZone: 2,
        complete: function (company) {
            company.researchCompleted.push(_portPipeline);
            company.flags.masterPortPipelineActive = true;
            var n = new Notification(
                "Lab report",
                "Parallel Porting is operational. Future ports can route Dev, Polish and Launch Hype budgets through parallel streams instead of competing for the same dollar pool, at a proportional cost increase.".localize(),
                { image: _portPipeline.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // 3D GRAPHICS V8 — engine part (tech level 8) + unlock project
    // Vanilla's graphics ladder ends at 3D V7 (techLevel 7). This part
    // reserves tech level 8 for next-generation platforms (2027+). It
    // follows vanilla's V6/V7 pattern exactly: canResearch false on the
    // part, unlocked by an R&D lab big project whose complete() pushes the
    // part straight into company.researchCompleted (that IS the research —
    // no separate lab step, same as vanilla's V6/V7 projects).
    //
    // The part is registered by direct Research.engineItems.push, not
    // GDT.addResearchItem: the API's checkResearchV whitelist ends at v=14
    // (written before a V8 existed) and would reject the value 16 that
    // continues vanilla's own progression (V5=10, V6=12, V7=14).
    //
    // pointsCost 2000 continues vanilla's project progression (V6=1200,
    // V7=1600). Gate mirrors vanilla: engine part level with the PREVIOUS
    // graphics generation > 3, i.e. the team must have real experience
    // with 3D V7 first.
    // -----------------------------------------------------------------------
    var _graphicsV8Item = {
        id: "3D Graphics V8",
        name: "3D Graphics V{0}".localize().format(8),
        v: 16,
        canResearch: function () { return false; },
        category: "Graphic",
        categoryDisplayName: "Graphic".localize(),
        group: "graphic-type",
        consolePart: true,
        techLevel: 8,
        showXPGain: true
    };

    // The part belongs in graphicItems, not engineItems. getAllItems()
    // concatenates engineItems (the "Technical" category) BEFORE graphicItems,
    // and the engine dialog groups by category with groupBy, which keeps
    // first-seen order. A graphics part parked in engineItems therefore pulled
    // the whole Graphic heading to the top of the parts list and sat above the
    // vanilla ladder instead of continuing it.
    // Appending to graphicItems puts it after 3D Graphics V7 where it belongs.
    var _injectV8Item = function () {
        try {
            if (typeof Research === "undefined" || !Research.graphicItems) return;
            var exists = Research.graphicItems.some(function (r) { return r && r.id === _graphicsV8Item.id; });
            if (!exists) Research.graphicItems.push(_graphicsV8Item);
            // Older saves of this mod pushed it to engineItems; drop that copy so
            // the part is not listed twice after an update.
            if (Research.engineItems) {
                for (var i = Research.engineItems.length - 1; i >= 0; i--) {
                    if (Research.engineItems[i] && Research.engineItems[i].id === _graphicsV8Item.id) {
                        Research.engineItems.splice(i, 1);
                    }
                }
            }
        } catch (e) {}
    };

    var _graphicsV8Project = {
        id: "allconsoles2026-graphics-v8",
        name: "3D Graphics V8",
        pointsCost: 2000,
        canResearch: function (company) {
            if (!company || !company.flags) return false;
            if (company.flags.acGraphicsV8) return false;
            if (!company.flags.rndLabUnlocked) return false;
            // getEnginePartLevel has no try/catch (unlike getFeatureLevel) and throws
            // when the item is missing from Research.getAllItems(); a throw here would
            // break the whole lab project list.
            try { return 3 < LevelCalculator.getEnginePartLevel(company, "3D Graphics V7"); } catch (e) { return false; }
        },
        iconUri: allconsoles2026_modPath + "/images/research/graphics-v8.png",
        description: "The next generation of graphics technology, built for hardware that does not exist yet. Neural rendering, path tracing at full frame rates and virtually unlimited scene density. When the platforms catch up, your engines will be ready.",
        targetZone: 2,
        complete: function (company) {
            company.flags.acGraphicsV8 = true;
            _injectV8Item();
            company.researchCompleted.push(_graphicsV8Item);
            var n = new Notification(
                "Lab report",
                "Research on our next generation graphics technology is complete. {0} can now be included when we build new game engines.".localize().format(_graphicsV8Item.name || "3D Graphics V8"),
                { image: _graphicsV8Project.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // Vanilla's base-point ladder [2,5,7,10,15,20,30,40] is indexed by the
    // game's chosen graphics tech level; index 8 is undefined and would turn
    // point production into NaN. TL8 returns 52, continuing the ladder's
    // ~1.3x growth per level.
    (function () {
        if (typeof General === "undefined" || typeof General.getGameBasePoints !== "function") return;
        var origBasePoints = General.getGameBasePoints;
        General.getGameBasePoints = function (game) {
            try {
                var tl = game && game.flags ? game.flags.techLevel : 0;
                if (typeof tl === "number" && tl >= 8) return 52;
            } catch (e) {}
            return origBasePoints.apply(this, arguments);
        };
    })();

    // Vanilla's Advanced Stereoscopic 3D checks a hardcoded id list ending
    // at 3D Graphics V7, so an engine carrying only V8 would wrongly
    // disable the feature.
    (function () {
        if (typeof Research === "undefined" || !Research.stereoScopic3D ||
            typeof Research.stereoScopic3D.canUse !== "function") return;
        var origStereoCanUse = Research.stereoScopic3D.canUse;
        Research.stereoScopic3D.canUse = function (game) {
            try {
                if (game && game.features && game.features.some(function (fx) { return fx && fx.id === "3D Graphics V8"; })) return true;
            } catch (e) {}
            return origStereoCanUse.apply(this, arguments);
        };
    })();

    // -----------------------------------------------------------------------
    // 2D GRAPHICS V6-V8 — extends vanilla's 2D ladder past its 2012 endpoint
    // Vanilla's 2D track stops at V5 (techLevel 3) while 3D climbs to TL7,
    // which is why 2D is never viable late-game: techLevel indexes the base
    // point ladder, so 2D V5 produces 10 base points against 3D V7's 40.
    // Real 2D kept evolving, so the track continues:
    //   V6, v=12, TL4: high-colour sprite era (Symphony of the Night class).
    //   V7, v=14, TL5: HD sprite era (BlazBlue, UbiArt).
    //   V8, v=16, TL6: shader-era 2D with dynamic lighting and skeletal
    //   animation (Cuphead, Hollow Knight class). R&D big project.
    // The track deliberately caps at TL6, below 3D's TL7/TL8: no 2D game
    // needs current-generation hardware, and the gap keeps 2D as the budget
    // option (lower base point ceiling, cheaper research) with a techMatch
    // niche on TL4-6 platforms.
    //
    // V6/V7 are regular lab research gated on experience with the previous
    // version, mirroring vanilla's own 2D V3-V5 chain. All three register
    // via direct Research.engineItems.push for one shared code path; V8's
    // v=16 would fail checkResearchV anyway (whitelist ends at 14).
    // -----------------------------------------------------------------------
    var _twoDName = "2D Graphics V{0}".localize();
    var _twoDV6Item = {
        id: "2D Graphics V6",
        name: _twoDName.format(6),
        v: 12,
        canResearch: function (company) { return 2 < LevelCalculator.getFeatureLevel(company, "2D Graphics V5"); },
        category: "Graphic",
        categoryDisplayName: "Graphic".localize(),
        group: "graphic-type",
        consolePart: true,
        techLevel: 4,
        showXPGain: true
    };
    var _twoDV7Item = {
        id: "2D Graphics V7",
        name: _twoDName.format(7),
        v: 14,
        canResearch: function (company) { return 2 < LevelCalculator.getFeatureLevel(company, "2D Graphics V6"); },
        category: "Graphic",
        categoryDisplayName: "Graphic".localize(),
        group: "graphic-type",
        consolePart: true,
        techLevel: 5,
        showXPGain: true
    };
    var _twoDV8Item = {
        id: "2D Graphics V8",
        name: _twoDName.format(8),
        v: 16,
        canResearch: function () { return false; },
        category: "Graphic",
        categoryDisplayName: "Graphic".localize(),
        group: "graphic-type",
        consolePart: true,
        techLevel: 6,
        showXPGain: true
    };

    // Same placement rule as the 3D V8 part: graphics belongs in graphicItems.
    var _inject2DItems = function () {
        try {
            if (typeof Research === "undefined" || !Research.graphicItems) return;
            var items = [_twoDV6Item, _twoDV7Item, _twoDV8Item];
            for (var i = 0; i < items.length; i++) {
                var item = items[i];
                var id = item.id;
                var exists = Research.graphicItems.some(function (r) { return r && r.id === id; });
                if (!exists) Research.graphicItems.push(item);
                if (Research.engineItems) {
                    for (var k = Research.engineItems.length - 1; k >= 0; k--) {
                        if (Research.engineItems[k] && Research.engineItems[k].id === id) {
                            Research.engineItems.splice(k, 1);
                        }
                    }
                }
            }
        } catch (e) {}
    };

    // pointsCost 800 sits clearly below 3D V6's 1200 at the same tech
    // level, keeping the 2D track the budget option even at R&D level.
    // Same gate form as the graphics projects: engine part level with the
    // previous version > 3.
    var _graphics2DV8Project = {
        id: "allconsoles2026-graphics-2d-v8",
        name: "2D Graphics V8",
        pointsCost: 800,
        canResearch: function (company) {
            if (!company || !company.flags) return false;
            if (company.flags.ac2DGraphicsV8) return false;
            if (!company.flags.rndLabUnlocked) return false;
            // Same guard as the 3D V8 project: the 2D V7 item is injected on
            // newGame/loading, and a missing item must not throw into the lab list.
            try { return 3 < LevelCalculator.getEnginePartLevel(company, "2D Graphics V7"); } catch (e) { return false; }
        },
        iconUri: allconsoles2026_modPath + "/images/research/graphics-2d-v8.png",
        description: "Modern 2D rendering built on programmable shader pipelines: dynamic lighting, skeletal animation and unlimited sprite density at full frame rates. The technology behind the new wave of acclaimed 2D releases.",
        targetZone: 2,
        complete: function (company) {
            company.flags.ac2DGraphicsV8 = true;
            _inject2DItems();
            company.researchCompleted.push(_twoDV8Item);
            var n = new Notification(
                "Lab report",
                "Research on our modern 2D rendering technology is complete. {0} can now be included when we build new game engines.".localize().format(_twoDV8Item.name || "2D Graphics V8"),
                { image: _graphics2DV8Project.iconUri }
            );
            company.notifications.push(n);
        }
    };

    // -----------------------------------------------------------------------
    // INJECTION: pushes custom projects into Research.bigProjects
    // -----------------------------------------------------------------------
    // Names and descriptions in the player's language (main.js ACM.l10n).
    // The two graphics projects start with the game's own "2D/3D Graphics
    // V{0}" name; engineDesign.js gives them the name of the step they
    // research once the steps are registered.
    ACM.l10n(_esportsProject, ["name", "description"]);
    ACM.l10n(_researchPipeline, ["name", "description"]);
    ACM.l10n(_qaPipeline, ["name", "description"]);
    ACM.l10n(_portPipeline, ["name", "description"]);
    ACM.l10n(_graphicsV8Project, ["description"]);
    ACM.l10n(_graphics2DV8Project, ["description"]);
    _graphicsV8Project.name = "3D Graphics V{0}".localize().format(8);
    _graphics2DV8Project.name = "2D Graphics V{0}".localize().format(8);

    var _injectRnD = function () {
        try {
            if (typeof Research === "undefined" || !Research.bigProjects) return;
            _injectV8Item();
            _inject2DItems();
            var toInject = [_esportsProject, _researchPipeline, _qaPipeline, _portPipeline, _graphicsV8Project, _graphics2DV8Project];
            for (var i = 0; i < toInject.length; i++) {
                var proj = toInject[i];
                var already = Research.bigProjects.some(function (p) {
                    return p.id === proj.id;
                });
                if (!already) Research.bigProjects.push(proj);
            }
        } catch (e) {}
    };

    GDT.on(GDT.eventKeys.saves.newGame, _injectRnD);
    GDT.on(GDT.eventKeys.saves.loading, _injectRnD);
    // Also at allLoaded, so the parts exist before any code path reads
    // Research.getAllItems() ahead of the first newGame/loading event.
    GDT.on(GDT.eventKeys.mod.allLoaded, _injectRnD);
    _injectRnD();

    // -----------------------------------------------------------------------
    // WEEKLY TICK: passive fan bonus from active R&D partnerships
    // -----------------------------------------------------------------------
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.flags) return;

            // Esports Partnership: a fan bonus every half year (24 weeks)
            // while at least one game is on sale. adjustFans routes the gain
            // through company.fansChange, so it lands on the "fans" line of
            // the weekly cash-log recap panel rather than as a notification.
            // A direct company.fans += bump would skip fansChange and never
            // show in that panel. The grant week only advances on an actual
            // payout, so a stretch with no game on sale delays the next bonus
            // rather than skipping it.
            if (company.flags.esportsPartnershipActive) {
                var esfWeek = company.currentWeek || 0;
                if (typeof company.flags.esportsLastGrantWeek !== "number") {
                    company.flags.esportsLastGrantWeek = esfWeek;
                }
                if (esfWeek - company.flags.esportsLastGrantWeek >= 24) {
                    var esfOnSale = company.gameLog && company.gameLog.some(function (g) {
                        return g.isOnSale && g.isOnSale();
                    });
                    if (esfOnSale) {
                        company.flags.esportsLastGrantWeek = esfWeek;
                        var esfGain = 1500 + Math.floor(1501 * ACM.luck.roll(Math.random(), true, company));
                        company.adjustFans(esfGain);
                    }
                }
            }

        } catch (e) {}
    });

})();


// ---------------------------------------------------------------------------
// FIX: Restore R&D project icon after TAG Mod overwrites it.
//
// TAG Mod patches two places with the same path-mangling: strips iconUri
// to its filename and prepends MOD_DIR+"Img/RnD/", which only resolves
// for icons that ship inside TAG's own folder. The project icons live in
// the ACM folder, so TAG's mangled path 404s → broken-image placeholder.
//
//   1) hud.js → updateProjectStatusCards   (active R&D card on screen)
//   2) rnd.js → showGenericProjectWindow   (R&D project selection dialog)
//
// Both are wrapped so a setTimeout(0) post-fix re-applies the correct src
// AFTER TAG's synchronous DOM build. Correction is FILENAME-based — TAG
// preserves the filename, only the folder is wrong — so the fix does not
// depend on currentRnDProject.id matching.
//
// Wrapping happens at mod.allLoaded (not $(function(){})) so VisualsManager
// and tagMod are guaranteed present — wrapping at DOM-ready sometimes ran
// before VisualsManager existed, silently skipping the active-card fix and
// leaving the broken icon.
// ---------------------------------------------------------------------------
(function () {
    // TAG detection — needed so the Parallel Porting card uses port.svg
    // (TAG palette) under TAG and transform.svg (vanilla palette) without.
    var _tagOn = function () {
        return (typeof tagMod !== "undefined" && tagMod) ||
               (typeof document !== "undefined" && document.body &&
                document.body.classList && document.body.classList.contains("tag-mod-active"));
    };

    // Resolve a custom-icon FILENAME to its correct full ACM path.
    // Called fresh each correction so the port project picks the right
    // palette variant based on live TAG state. Returns null for icons
    // not owned by ACM (so unrelated imgs are left alone).
    function _resolveCustomIcon(filename) {
        switch (filename) {
            case "esports.png":
                return allconsoles2026_modPath + "/images/research/esports.png";
            case "rpresearch.png":
                return allconsoles2026_modPath + "/images/research/rpresearch.png";
            case "qa_pipeline.png":
                return allconsoles2026_modPath + "/images/research/qa_pipeline.png";
            case "graphics-v8.png":
                return allconsoles2026_modPath + "/images/research/graphics-v8.png";
            case "graphics-2d-v8.png":
                return allconsoles2026_modPath + "/images/research/graphics-2d-v8.png";
            // Hardware lab QA tiers (consoleQa.js).
            case "console-qa-1.png":
            case "console-qa-2.png":
            case "console-qa-3.png":
                return allconsoles2026_modPath + "/images/research/" + filename;
            // Parallel Porting ships two PNG variants; pick by live TAG
            // state. port.png = TAG palette, transform.png = vanilla.
            // The .svg cases are kept because saves created before the
            // PNG switch stored the project's iconUri as transform.svg
            // (vanilla copies iconUri into currentRnDProject at start
            // and persists it). Both filenames resolve to the PNG so
            // those in-progress projects get a working icon on load.
            case "transform.png":
            case "port.png":
            case "transform.svg":
            case "port.svg":
                return allconsoles2026_modPath + "/images/icons/" +
                       (_tagOn() ? "port.png" : "transform.png");
            default:
                return null;
        }
    }

    // Correct one <img> by filename match. No-op if not an ACM icon or
    // already correct.
    function _correctImg($img) {
        if (!$img || !$img.length) return;
        var src = $img.attr("src") || "";
        var filename = src.substring(src.lastIndexOf("/") + 1);
        var correct = _resolveCustomIcon(filename);
        if (correct && src !== correct) {
            $img.attr("src", correct);
        }
    }

    var _wrapped = false;
    function _installTagIconFix() {
        if (_wrapped) return;
        if (typeof $ === "undefined") return;
        _wrapped = true;

        // ── Active R&D card (hud.js mangles .rndCard .projectIcon) ──
        if (typeof VisualsManager !== "undefined" &&
            typeof VisualsManager.updateProjectStatusCards === "function") {
            var _origUpdateCards = VisualsManager.updateProjectStatusCards;
            VisualsManager.updateProjectStatusCards = function () {
                var r = _origUpdateCards.apply(this, arguments);
                setTimeout(function () {
                    try {
                        $(".rndCard .projectIcon, .projectStatusCard .projectIcon").each(function () {
                            _correctImg($(this));
                        });
                    } catch (e) {}
                }, 0);
                return r;
            };
        }

        // ── Selection dialog (TAG rnd.js mangles .tm-project-img > img) ──
        if (typeof UI !== "undefined" &&
            typeof UI.showGenericProjectWindow === "function") {
            var _origShowProj = UI.showGenericProjectWindow;
            UI.showGenericProjectWindow = function () {
                var result = _origShowProj.apply(this, arguments);
                setTimeout(function () {
                    try {
                        var $dialog = $("#genericProjectMenu").parent();
                        $dialog.find("img").each(function () {
                            _correctImg($(this));
                        });
                    } catch (e) {}
                }, 0);
                return result;
            };
        }
    }

    // Install at mod.allLoaded (VisualsManager + tagMod guaranteed).
    // Fall back to DOM-ready in case mod.allLoaded already fired.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, _installTagIconFix);
    }
    if (typeof $ !== "undefined") {
        $(_installTagIconFix);
    }
})();
