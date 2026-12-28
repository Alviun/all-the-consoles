// ******************************************************************************************
// FILE: remakes.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Adds a Remakes & Remasters system. Works as a parallel path to sequels:
//   the player can remake any game released 80+ weeks ago, inheriting its
//   genre, topic, and target audience. A custom media story fires on release.
//
// SYSTEM OVERVIEW:
//   1. Research item "Remakes & Remasters" — requires Research.Sequels + year
//      12/6/4 + 5 released games. Injected into Research.SpecialItems same as
//      Sequels.
//   2. Context menu patch — adds "Develop Remake..." button after the Sequel button.
//      Only shows when research is done and eligible games exist (>= 80 weeks old).
//   3. Game history picker patch — temporarily overrides getPossibleGamesForSequel()
//      so the picker only shows remake-eligible games. Restores after selection.
//   4. isRemake flag — set on currentGame.flags after the player picks a game.
//   5. Media story — patches Media.createSequelStory to fire a custom remake
//      notification when game.flags.isRemake is true.
//   6. Score bonuses (afterGameReview hook) — run before Sales.calculateSales
//      so they feed the sales + fans formula, not just the displayed score:
//        - Platform boost: REMAKE_PLATFORM_BOOSTS map → flat score bonus on
//          retro-friendly platforms.
//        - Modernization: tech gap between the original game and the highest-
//          techLevel remake platform, x 0.25 → score bonus.
//          Both bonuses scale with the remake's own score (none at 6, full
//          from 8).
//        - Poor quality: a remake below 6 loses (6 - score) x 0.75.
//        - Too soon: up to -2.5 for an original younger than 5 years.
//        - Genre/topic drift: flat -2 score if BOTH genre and topic changed.
//      They are summed into one net delta, applied to game.score and
//      mirrored onto each reviewer score so the review window stays in sync.
//   7. Nostalgia (afterReleaseGame hook) — original review score factor x age
//      factor x the remake's own reception, multiplicative →
//      (1 + strength * 2.0) multiplier on fans and (1 + strength * 1.0) on
//      sales.
//      Runs after Sales.calculateSales because it scales the values it sets.
//      Modernization + nostalgia values come from _computeRemakeBonuses(),
//      shared with the media story for descriptive text.
//
// NOTES:
//   - sequelsTooClose penalty from vanilla still applies if original < 40 weeks old,
//     but remake picker already blocks games newer than 80 weeks so this never fires.
//   - hasBetterEngineThanSequel / usesSameEngineAsSequel bonuses/penalties apply as normal.
//   - researchCompleted check uses .some(r => r.id === ...) to handle both object and
//     string entries in the array.
// ******************************************************************************************

(function () {

    // -----------------------------------------------------------------------
    // UNLOCK NOTIFICATION EVENT
    // Fires once when the player meets the prerequisites for Remakes & Remasters.
    // Sets the flag that gates canResearch(), same pattern as Corporate Rebranding.
    // Prerequisites: 5 games released + Sequels researched + year 12/6/4.
    // -----------------------------------------------------------------------
    GDT.addEvent({
        id: "allconsoles2026-remakes-notify",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.remakesResearchAvailable) return false;
            // At least 5 games released
            if (!company.gameLog || company.gameLog.length < 5) return false;
            // At least year 12, month 6, week 4
            if (company.currentWeek < General.getWeekFromDateString("12/6/4")) return false;
            // Requires vanilla Sequels research to be done first
            var _sequelsId = Research.Sequels && Research.Sequels.id;
            if (!company.researchCompleted || !company.researchCompleted.some(function (r) {
                return r && (r === Research.Sequels || (_sequelsId && r.id === _sequelsId));
            })) return false;

            company.flags.remakesResearchAvailable = true;
            // The producer names the best-rated game old enough to remake.
            var pick = null, pickScore = -1;
            for (var gi = 0; gi < company.gameLog.length; gi++) {
                var og = company.gameLog[gi];
                if (!og || !og.title || (og.flags && (og.flags.isExtensionPack || og.flags.portOf || og.flags.isRemake))) continue;
                if (typeof og.releaseWeek !== "number" || company.currentWeek - og.releaseWeek < 80) continue;
                var os = (window.ACM && ACM.getAverageGameScore) ? ACM.getAverageGameScore(og) : (og.score || 0);
                if (os > pickScore) { pick = og; pickScore = os; }
            }
            var n = new Notification({
                header: "Time to look back",
                text: (pick
                    ? "You have shipped enough games to know what worked and what did not. A producer on your team suggests revisiting one of your older titles, {0} first of all. With the right resources, a full remake could reach a new audience while bringing back the original fans. The research project is now available in the research panel.".localize().format(pick.title)
                    : "You have shipped enough games to know what worked and what did not. A producer on your team suggests revisiting one of your older titles. With the right resources, a full remake could reach a new audience while bringing back the original fans. The research project is now available in the research panel.".localize()),
                type: "IndustryNews"
            });
            company.activeNotifications.addRange(n.split());
            return false;
        }
    });


    // -----------------------------------------------------------------------
    // RESEARCH ITEM: Remakes & Remasters
    // Requires: Research.Sequels completed + year 12/6/4 + 5 released games.
    // Cost: 60 RP + $25,000. Duration matches vanilla Sequels research.
    // Injected via GDT.on newGame + loading hooks.
    // -----------------------------------------------------------------------
    var _remakeResearch = {
        id:                  "allconsoles2026-remakes",
        name:                "Remakes & Remasters",
        pointsCost:          60,
        duration:            10000,
        cost:                25000,
        description:         "Remake any game released 80 or more weeks ago for current platforms. Modernization shapes its score and nostalgia its fans.",
        canResearch: function (company) {
            // Already researched?
            if (company.researchCompleted && company.researchCompleted.some(function (r) {
                return r && r.id === _remakeResearch.id;
            })) return false;
            // Gated behind the unlock notification event
            if (!company.flags || !company.flags.remakesResearchAvailable) return false;
            return true;
        },
        category:            "General",
        categoryDisplayName: "General",
        complete: function () {
            var company = GameManager.company;
            if (!company) return;

            var n = new Notification({
                header:     "Remakes & Remasters unlocked",
                text:       "Your studio now has the knowledge and infrastructure to revisit older work. Select any game you released 80 or more weeks ago and produce a full remake. The option appears in the context menu alongside sequels.".localize(),
                buttonText: "Let's revisit some classics.".localize(),
                type:       "NewResearchAvailable"
            });
            company.notifications.push(n);
        }
    };

    // Name and description in the player's language (main.js ACM.l10n);
    // categoryDisplayName resolves through the game's own table.
    ACM.l10n(_remakeResearch, ["name", "description", "categoryDisplayName"]);

    var _injectRemakeResearch = function () {
        try {
            if (typeof Research === "undefined" || !Research.SpecialItems) return;
            Research.Remakes = _remakeResearch;
            if (!Research.SpecialItems.some(function (r) { return r.id === _remakeResearch.id; })) {
                Research.SpecialItems.push(_remakeResearch);
            }
        } catch (e) {}
    };

    GDT.on(GDT.eventKeys.saves.newGame, _injectRemakeResearch);
    GDT.on(GDT.eventKeys.saves.loading, _injectRemakeResearch);


    // -----------------------------------------------------------------------
    // PLATFORM BOOST MAP
    // Score bonus added to a remake's final score when shipped on these platforms.
    // Keys = platform names as they appear in code.js. Values = +score added.
    // Application happens in the afterGameReview hook further down in this file.
    //
    //   Tier 1 (+1.5): Platforms built specifically for classic/remake games
    //   Tier 2 (+0.75): Platforms with a major remake/remaster library
    //   Tier 3 (+0.25): Retro-focused platforms with some remake connection
    // The fixed-library minis (NES/SNES Classic, Genesis Mini, Neo Geo Mini/X,
    // Flashback, Master System 3 Collection) are no longer platforms; they are
    // compilation events in retroCompilations.js.
    // -----------------------------------------------------------------------
    var REMAKE_PLATFORM_BOOSTS = {
        "Evercade Series":             1.5,
        "Atari VCS":                   1.5,

        "Game Boy Advance":       0.75,
        "Game Boy Advance SP":    0.75,
        "3DS":                    0.75,
        "Game Boy Color":         0.75,
        "PlayStation TV":         0.75,

        "PC":                     0.75,

        "Pandora":                0.25,
        "GP2X":                   0.25,
        "GP32":                   0.25,
        "GCW Zero":               0.25,
        "Dingoo A320":            0.25
    };

    // Platform boost is applied via the afterGameReview hook below — see the
    // loop that adds REMAKE_PLATFORM_BOOSTS[pName] to game.score for remakes
    // shipped on retro-friendly platforms.


    // -----------------------------------------------------------------------
    // HELPER: Games eligible for remake (released >= 80 weeks ago).
    // Excludes games that already HAVE a remake (one remake per title),
    // games that are themselves remakes, and ports (a port is a derivative
    // of another game, not an original worth revisiting).
    // Games with sequels or expansion packs are deliberately ELIGIBLE: an
    // earlier version blocked any game another entry pointed to via
    // sequelTo, which locked out every game with a sequel or pack. Sequels
    // set sequelTo on the follow-up, and having a sequel is no reason a
    // classic cannot be remade.
    // -----------------------------------------------------------------------
    function _getRemakeEligibleGames(company) {
        var week = company.currentWeek;
        var alreadyRemade = {};
        var log = company.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var e = log[i];
            if (e.sequelTo != null && e.flags && e.flags.isRemake) {
                alreadyRemade[e.sequelTo] = true;
            }
        }
        var eligible = log.filter(function (g) {
            return !alreadyRemade[g.id] &&
                   !(g.flags && g.flags.isRemake) &&
                   !(g.flags && g.flags.portOf) &&
                   (week - g.releaseWeek) >= 80;
        });
        // Titles of acquired rival studios (rivals.js catalog) under the same
        // age rule; a remade one is excluded through its sequelTo like the
        // player's own games.
        try {
            if (window.ACM && typeof ACM.getAcquiredIPGames === "function") {
                var ips = ACM.getAcquiredIPGames(company);
                for (var k = 0; k < ips.length; k++) {
                    var ip = ips[k];
                    if (ip && !alreadyRemade[ip.id] && (week - ip.releaseWeek) >= 80) eligible.push(ip);
                }
            }
        } catch (eI) {}
        return eligible;
    }


    // -----------------------------------------------------------------------
    // HELPER: Compute the modernization + nostalgia bonus values for a remake.
    //
    //   Modernization = tech gap between the original game and the highest-
    //   techLevel platform the remake ships on, times 0.25, as a flat score
    //   bonus. Clamped to >= 0 — remaking on weaker hardware gives nothing.
    //
    //   Nostalgia = original review score factor times age factor,
    //   multiplicative (both required), used as a (1 + strength * 2.0)
    //   multiplier on fans and (1 + strength * 1.0) on sales.
    //
    // Returns { original, modernizationBonus, nostalgiaStrength }. Values are
    // 0 / null when inputs are missing (old saves, original not found). Used
    // by _createRemakeStory, the afterGameReview hook (score bonuses) and the
    // afterReleaseGame hook (nostalgia).
    // -----------------------------------------------------------------------
    function _computeRemakeBonuses(company, game) {
        var result = { original: null, modernizationBonus: 0, nostalgiaStrength: 0 };
        try {
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                if (log[i].id === game.sequelTo) { result.original = log[i]; break; }
            }
            // An acquired rival title is not in gameLog; rivals.js resolves it
            // through the patched getGameById.
            if (!result.original && typeof company.getGameById === "function") {
                try { result.original = company.getGameById(game.sequelTo) || null; } catch (eG) {}
            }
            var original = result.original;
            if (!original) return result;

            // Modernization: tech gap between the original's hardware and the
            // best remake platform. Game objects carry no techLevel field, so
            // both sides derive it from the highest techLevel among the game's
            // own platforms.
            var bestTech = 0;
            var platforms = game.platforms || [];
            for (var p = 0; p < platforms.length; p++) {
                if (platforms[p] && typeof platforms[p].techLevel === "number") {
                    bestTech = Math.max(bestTech, platforms[p].techLevel);
                }
            }
            var originalTech = 0;
            var originalTechFound = false;
            var origPlatforms = original.platforms || [];
            for (var op = 0; op < origPlatforms.length; op++) {
                if (origPlatforms[op] && typeof origPlatforms[op].techLevel === "number") {
                    // An old game holds a REFERENCE to the same platform
                    // object platformUpgrades.js mutates, so reading
                    // techLevel now returns the platform's PRESENT tech, not
                    // the tech it shipped on. A 1994 game on hardware that
                    // later gained a tech level looked modern in hindsight
                    // and lost part (or all) of its modernization bonus.
                    // ACM.getPlatformTechLevelAt resolves the level that was
                    // live in the original's release week; it falls back to
                    // the current value when the helper is unavailable.
                    var histTech = origPlatforms[op].techLevel;
                    if (window.ACM && typeof ACM.getPlatformTechLevelAt === "function" &&
                            typeof original.releaseWeek === "number") {
                        var ht = ACM.getPlatformTechLevelAt(origPlatforms[op], original.releaseWeek);
                        if (typeof ht === "number" && !isNaN(ht)) histTech = ht;
                    }
                    originalTech = Math.max(originalTech, histTech);
                    originalTechFound = true;
                }
            }
            if (originalTechFound) {
                var techGap = Math.max(0, bestTech - originalTech);
                result.modernizationBonus = techGap * 0.25;
            }

            // Nostalgia: original review score factor times age factor.
            if (typeof original.releaseWeek === "number") {
                var originalScore = (typeof ACM.getAverageGameScore === "function")
                    ? ACM.getAverageGameScore(original)
                    : (original.score || 0);
                var scoreFactor = (originalScore - 5) / 5;
                if (scoreFactor < 0)    scoreFactor = 0;
                if (scoreFactor > 1.05) scoreFactor = 1.05;

                var ageWeeks = company.currentWeek - original.releaseWeek;
                result.ageWeeks = ageWeeks;
                var ageFactor = (ageWeeks - 40) / 360;
                if (ageFactor < 0) ageFactor = 0;
                if (ageFactor > 1) ageFactor = 1;

                result.nostalgiaStrength = scoreFactor * ageFactor;
            }
        } catch (e) {}
        return result;
    }


    // -----------------------------------------------------------------------
    // HELPER: Net score delta applied to a remake at afterGameReview.
    // Sum of: platform boost (REMAKE_PLATFORM_BOOSTS), modernization bonus,
    // the poor-quality and too-soon penalties, and the -2 genre/topic drift
    // penalty. Takes the precomputed bonuses object from
    // _computeRemakeBonuses; game.score is still the game's own score from
    // Reviews.rateGame when this runs. Shared by the afterGameReview hook
    // (which applies it) and _createRemakeStory (which needs the post-bump
    // score for its reception text, since the story fires before the hook).
    // Returns { delta, driftPenalty, poorPenalty, soonPenalty }.
    //
    // Quality and age: with flat bonuses, remakes after year 20 were 16 % of
    // the games in the statistics, a third of the revenue and scored 8.4-8.8
    // against 6.6 for new games, because the platform and modernization
    // bonuses came on top of any remake. The bonuses therefore scale with the
    // remake's own score (none at 6 or below, full from 8),
    // a remake below 6 loses (6 - score) x REMAKE_POOR_RATE, and a remake of
    // a game younger than REMAKE_FRESH_WEEKS (5 years) loses up to
    // REMAKE_SOON_MAX, shrinking linearly from the earliest allowed age of
    // 80 weeks.
    // -----------------------------------------------------------------------
    var REMAKE_FRESH_WEEKS = 240;
    var REMAKE_MIN_WEEKS   = 80;
    var REMAKE_SOON_MAX    = 2.5;
    var REMAKE_POOR_SCORE  = 6;
    var REMAKE_FULL_SCORE  = 8;
    var REMAKE_POOR_RATE   = 0.75;

    function _computeRemakeScoreDelta(game, bonuses) {
        var result = { delta: 0, driftPenalty: false, poorPenalty: 0, soonPenalty: 0 };
        var raw = (typeof game.score === "number" && !isNaN(game.score)) ? game.score : REMAKE_FULL_SCORE;
        var quality = (raw - REMAKE_POOR_SCORE) / (REMAKE_FULL_SCORE - REMAKE_POOR_SCORE);
        if (quality < 0) quality = 0;
        if (quality > 1) quality = 1;

        // Platform boost — highest matching boost across all platforms.
        var boost = 0;
        var platforms = game.platforms || [];
        for (var i = 0; i < platforms.length; i++) {
            var pName = platforms[i] && platforms[i].name;
            if (pName && REMAKE_PLATFORM_BOOSTS[pName]) {
                boost = Math.max(boost, REMAKE_PLATFORM_BOOSTS[pName]);
            }
        }
        result.delta += boost * quality;

        // Modernization — score bonus from the tech gap.
        if (bonuses && bonuses.modernizationBonus > 0) {
            result.delta += bonuses.modernizationBonus * quality;
        }

        // A poorly made remake disappoints the original's fans.
        if (raw < REMAKE_POOR_SCORE) {
            result.poorPenalty = (REMAKE_POOR_SCORE - raw) * REMAKE_POOR_RATE;
            result.delta -= result.poorPenalty;
        }

        // A remake soon after the original reads as a cash grab.
        if (bonuses && typeof bonuses.ageWeeks === "number" && bonuses.ageWeeks < REMAKE_FRESH_WEEKS) {
            var soon = (REMAKE_FRESH_WEEKS - Math.max(REMAKE_MIN_WEEKS, bonuses.ageWeeks)) /
                       (REMAKE_FRESH_WEEKS - REMAKE_MIN_WEEKS);
            result.soonPenalty = REMAKE_SOON_MAX * soon;
            result.delta -= result.soonPenalty;
        }

        // Genre/topic drift penalty — flat -2 if BOTH genre and topic changed.
        var flags = game.flags || {};
        var changedGenre = flags.remakeOriginalGenreId &&
                           game.genre &&
                           game.genre.id !== flags.remakeOriginalGenreId;
        var changedTopic = flags.remakeOriginalTopicId &&
                           game.topic &&
                           game.topic.id !== flags.remakeOriginalTopicId;
        if (changedGenre && changedTopic) {
            result.delta -= 2;
            result.driftPenalty = true;
        }

        return result;
    }


    // -----------------------------------------------------------------------
    // CONTEXT MENU PATCH
    // Injects "Develop Remake..." after the sequel button (or expansion pack
    // button, or at the end). Only shown when:
    //   - Remake research is completed
    //   - The items array already contains a "New Game" button
    //   - At least one game is eligible for remake
    // -----------------------------------------------------------------------
    var _origShowContextMenu = UI.showContextMenu.bind(UI);
    UI.showContextMenu = function (items, e) {
        var _remakeInsertIdx = -1;
        try {
            var company = GameManager.company;
            var remakeResearched = company && company.researchCompleted &&
                company.researchCompleted.some(function (r) {
                    return r && r.id === _remakeResearch.id;
                });

            var hasNewGameButton = items.some(function (item) {
                return item.icon === "./images/context menu icons/icon_new_game.svg";
            });

            if (remakeResearched && hasNewGameButton && _getRemakeEligibleGames(company).length > 0) {
                // Find best insertion point: after sequel, after expansion pack, or at end
                var insertIdx = -1;
                for (var i = 0; i < items.length; i++) {
                    if (items[i].icon === "./images/context menu icons/icon_sequel.svg" ||
                        items[i].icon === "./images/context menu icons/icon_expansion_pack.svg") {
                        insertIdx = i + 1;
                    }
                }
                if (insertIdx === -1) insertIdx = items.length;

                // Vanilla icon — needs file:/// prefix on NW.js
                var vanillaIcon = allconsoles2026_modPath + "/images/icons/book-pile.svg";
                vanillaIcon = vanillaIcon.replace(/\\/g, "/");
                if (vanillaIcon.indexOf("http") !== 0 && vanillaIcon.indexOf("file") !== 0 && vanillaIcon.indexOf(":") !== -1) {
                    vanillaIcon = "file:///" + vanillaIcon;
                }

                items.splice(insertIdx, 0, {
                    label:  "Develop Remake...".localize(),
                    icon:   vanillaIcon,
                    action: function () {
                        Sound.click();
                        GameManager.flags.selectGameActive = true;
                        GameManager.flags.createRemake     = true;
                        GameManager.flags.createPack       = false;
                        GameManager.transitionToState(State.CreateGame);
                    }
                });
                _remakeInsertIdx = insertIdx;
            }
        } catch (err) {}
        _origShowContextMenu(items, e);

        // TAG compatibility: TAG leaves .btn-tm-context-unknown on unknown icons.
        // Find the button by text, inject gem-chain.svg the same way vacation.js does.
        if (_remakeInsertIdx !== -1) {
            setTimeout(function () {
                try {
                    $("#contextMenu .btn-tm-context-unknown").each(function () {
                        if ($(this).text().indexOf("Develop Remake") !== -1 || $(this).text().indexOf("Develop Remake...".localize()) !== -1) {
                            var $img = $(this).find("img");
                            $img.attr("src", allconsoles2026_modPath + "/images/icons/gem-chain.svg");
                            $img.css({
                                "transform": "none",
                                "position": "relative",
                                "width": "100%",
                                "height": "100%",
                                "left": "0",
                                "top": "0"
                            });
                            $(this).removeClass("btn-tm-context-unknown");
                        }
                    });
                } catch (err) {}
            }, 10);
        }
    };


    // -----------------------------------------------------------------------
    // GAME HISTORY PICKER PATCH
    // When createRemake is true, temporarily replaces getPossibleGamesForSequel()
    // so the picker only shows games >= 80 weeks old. After the player picks,
    // wraps the vanilla callback to:
    //   a) set game.flags.isRemake = true
    //   b) restore the original getPossibleGamesForSequel
    //   c) clear the createRemake flag
    // -----------------------------------------------------------------------
    var _origShowGameHistory = UI.showGameHistory.bind(UI);
    var _savedGetPossible = null; // held across calls so cancel flow can clean up

    UI.showGameHistory = function (callback, b, c) {
        // If a previous remake flow was cancelled (callback never fired), restore now
        if (_savedGetPossible) {
            try { GameManager.company.getPossibleGamesForSequel = _savedGetPossible; } catch (e) {}
            _savedGetPossible = null;
        }

        if (!GameManager.flags.createRemake) {
            // Forward ALL args so callers like port.js (which passes the
            // sequel-list flag as the 2nd arg) still get the right dialog mode.
            return _origShowGameHistory(callback, b, c);
        }

        var company = GameManager.company;
        _savedGetPossible = company.getPossibleGamesForSequel.bind(company);

        // Swap in the filtered list
        company.getPossibleGamesForSequel = function () {
            return _getRemakeEligibleGames(company);
        };

        var _wrappedCallback = function () {
            // Restore and clear the saved reference
            if (_savedGetPossible) {
                company.getPossibleGamesForSequel = _savedGetPossible;
                _savedGetPossible = null;
            }

            // Run the vanilla callback (sets sequelTo, genre, topic, etc.)
            if (callback) callback.apply(this, arguments);

            // Tag the game as a remake and update the game definition title
            try {
                var game = company.currentGame;
                if (game && game.sequelTo) {
                    if (!game.flags) game.flags = {};
                    game.flags.isRemake = true;

                    // Replace "Sequel to X" with "Remake of X" in the dialog title
                    var _log = company.gameLog || [];
                    var _original = null;
                    for (var _i = 0; _i < _log.length; _i++) {
                        if (_log[_i].id === game.sequelTo) { _original = _log[_i]; break; }
                    }
                    if (!_original && typeof company.getGameById === "function") {
                        try { _original = company.getGameById(game.sequelTo) || null; } catch (eG2) {}
                    }
                    if (_original) {
                        var _titleEl = $("#gameDefinition").find(".dialogScreen1Title");
                        if (_titleEl.length) {
                            _titleEl.addClass("smallerWindowTitle").text("Remake of {0}".localize().format(_original.title));
                        }

                        // Store original genre and topic so changes can be detected at release.
                        // Vanilla callback has already set game.genre/topic to original values here.
                        game.flags.remakeOriginalGenreId = _original.genre && _original.genre.id;
                        game.flags.remakeOriginalTopicId = _original.topic && _original.topic.id;
                    }
                }
            } catch (e) {}

            GameManager.flags.createRemake = false;
        };

        // Pass b=true so vanilla showGameHistory routes through
        // getPossibleGamesForSequel (swapped above to _getRemakeEligibleGames).
        // With b omitted, vanilla falls back to the full company.gameLog and
        // the 80-week / no-ports / no-remakes filter never applies.
        _origShowGameHistory(_wrappedCallback, true);
    };


    // -----------------------------------------------------------------------
    // GAME HISTORY BADGE
    // Vanilla: patches UI._getElementForGameDetail — appends pill to .gameDetailsTitle
    // TAG:     patches UI.showGameHistory — after TAG renders its list, finds
    //          .tm-game-item-title elements and appends the pill by game id lookup.
    // -----------------------------------------------------------------------
    // Pill styling lives in a stylesheet rule (colours are never inline, see
    // CLAUDE.md UI rule 3); the purple is semantic and the same in all modes.
    (function () {
        if (document.getElementById("acRemakeCss")) return;
        var st = document.createElement("style");
        st.id = "acRemakeCss";
        st.textContent = ".acRemakePill{display:inline-block;font-size:0.65em;font-weight:normal;background:#5a3e8a;color:#fff;" +
            "padding:2px 5px;margin-left:5px;vertical-align:middle;line-height:1.4}" +
            "body.acTagMod .acRemakePill{border-radius:3px}";
        (document.head || document.documentElement).appendChild(st);
    })();

    function _makePill() {
        return $("<span>").addClass("acRemakePill").text("Remake".localize());
    }

    // -- Vanilla badge --
    var _origGetElementForGameDetail = UI._getElementForGameDetail.bind(UI);
    UI._getElementForGameDetail = function (game, avgScore) {
        var el = _origGetElementForGameDetail(game, avgScore);
        try {
            if (game && game.flags && game.flags.isRemake) {
                var titleEl = el.find(".gameDetailsTitle");
                if (titleEl.length) titleEl.append(_makePill());
            }
        } catch (e) {}
        return el;
    };

    // -- TAG badge --
    // TAG bypasses UI._getElementForGameDetail entirely and builds its own list
    // via tagMod.setupListDisplay. That function is wrapped after all mods load.
    //
    // Two injection points:
    //   1. _wrappedListItemBuilder  — adds pill to each row in the list
    //   2. _wrappedContentBuilder   — updates the detail-panel title when an item is selected.
    //      Uses setTimeout(0) so TAG has time to stamp its own .text() on the title element
    //      before the pill is appended. Also handles non-remake → removes stale pill.
    // Wrapped once per session: a second wrap over another mod's wrapper can
    // close a loop (see ACM.loopGuard in main.js).
    var _tagListWrapped = false;
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (_tagListWrapped || typeof tagMod === "undefined" || !tagMod.setupListDisplay) return;
            _tagListWrapped = true;
            var _origRaw = tagMod.setupListDisplay;
            if (ACM.noteLoopBase) ACM.noteLoopBase("tagMod.setupListDisplay", _origRaw);
            var _callList = ACM.loopGuard("tagMod.setupListDisplay", "remakes.js list badge");
            var _origSetupListDisplay = function () { return _callList(_wrappedList, _origRaw, tagMod.setupListDisplay, tagMod, arguments); };
            var _wrappedList = tagMod.setupListDisplay = function (listEl, contentEl, items, contentBuilder, listItemBuilder) {
                var wrappedContent = typeof contentBuilder === 'function' ? function (game, el) {
                    // Wrap TAG's contentBuilder in a try/catch. TAG's
                    // gamehistory.js reads game.duration without a guard, so
                    // selecting a game where that field is missing (notably
                    // publisher-contract games on some saves) throws and
                    // takes the whole picker down. Catch and substitute a
                    // placeholder so the rest of the dialog still works.
                    var result;
                    try {
                        result = contentBuilder(game, el);
                    } catch (err) {
                        try {
                            console.error("[ACM.remakes] TAG contentBuilder threw on game " +
                                ((game && game.title) || "(no title)") + ":", err);
                        } catch (e2) {}
                        var safe = $('<div class="tm-list-content"></div>')
                            .append($('<div class="tm-contract-title"></div>')
                                .text((game && game.title) || "(unknown game)".localize()))
                            .append($('<div class="tm-contract-desc"></div>')
                                .text(("Details could not be rendered for this game " +
                                      "(missing data the game-history view requires). " +
                                      "It can still be selected.").localize()));
                        result = safe;
                    }
                    try {
                        var _isRemake = !!(game && game.flags && game.flags.isRemake);
                        setTimeout(function () {
                            var titleEl = $("#gameHistoryDialog .tm-modal-title-main");
                            titleEl.find(".ac-remake-pill").remove();
                            if (_isRemake && titleEl.length) {
                                titleEl.append(_makePill().addClass("ac-remake-pill"));
                            }
                        }, 0);
                    } catch (e) {}
                    return result;
                } : contentBuilder;
                var wrappedListItem = typeof listItemBuilder === 'function' ? function (game, idx) {
                    var el = listItemBuilder(game, idx);
                    try {
                        if (game && game.flags && game.flags.isRemake) {
                            var titleEl = el.find(".tm-game-item-title");
                            if (titleEl.length && !titleEl.find(".ac-remake-pill").length) {
                                titleEl.append(_makePill().addClass("ac-remake-pill"));
                            }
                        }
                    } catch (e) {}
                    return el;
                } : listItemBuilder;
                return _origSetupListDisplay(listEl, contentEl, items, wrappedContent, wrappedListItem);
            };
        } catch (e) {}
    });


    // -----------------------------------------------------------------------
    // MEDIA STORY PATCH
    // Intercepts Media.createSequelStory. If the game is a remake, fires the
    // custom remake story instead. Otherwise passes through to vanilla.
    // -----------------------------------------------------------------------
    var _origCreateSequelStory = Media.createSequelStory.bind(Media);
    Media.createSequelStory = function (company, game) {
        if (game.flags && game.flags.isRemake) {
            _createRemakeStory(company, game);
        } else {
            _origCreateSequelStory(company, game);
        }
    };

    function _createRemakeStory(company, game) {
        try {
            var bonuses = _computeRemakeBonuses(company, game);
            var original = bonuses.original;
            if (!original) return;

            // Media.createSequelStory fires earlier inside Reviews.rateGame than
            // the afterGameReview hook that applies the score delta, so game.score
            // is still pre-bump here. Compute the post-bump score so the reception
            // text matches the score the player will see.
            var effectiveScore = game.score;
            if (typeof effectiveScore === "number" && !isNaN(effectiveScore)) {
                effectiveScore = Math.min(10, Math.max(1,
                    effectiveScore + _computeRemakeScoreDelta(game, bonuses).delta));
            }

            var weeksApart = Math.floor(company.currentWeek - original.releaseWeek);
            var reception  = effectiveScore >= 9 ? "outstanding reviews" :
                             effectiveScore >= 7 ? "strong reviews"      :
                             effectiveScore >= 5 ? "mixed reviews"       :
                             effectiveScore >= 3 ? "poor reviews"        : "very poor reviews";

            var text = "{0} has released a remake of {1}. The new version, titled {2}, arrived {3} weeks after the original and has been met with {4}.".localize()
                       .format(company.name, original.title, game.title, weeksApart, reception.localize());

            if (game.flags.hasBetterEngineThanSequel) {
                text += " " + "Critics highlighted the significantly improved technical foundation as a point in the remake's favour.".localize();
            } else if (game.flags.usesSameEngineAsSequel) {
                text += " " + "Reviewers noted that the remake runs on the same engine as the original, which limited how much the game could be modernised.".localize();
            }

            // A meaningful tech gap (3+ levels = bonus >= 0.75) reads as a
            // dramatic modernization. High nostalgia strength means the
            // original's fanbase showed up for the return.
            if (bonuses.modernizationBonus >= 0.75) {
                text += " " + "The remake represents a dramatic technical leap from the original hardware.".localize();
            }
            if (bonuses.nostalgiaStrength >= 0.4) {
                text += " " + "Longtime fans of the original turned out in force for its return.".localize();
            }

            company.notifications.push(new Notification(
                "Remake",
                text,
                "OK",
                2 + 2 * company.getRandom(),
                { type: NotificationType.SalesReports }
            ));
        } catch (e) {}
    }

    // -----------------------------------------------------------------------
    // REMAKE-SPECIFIC REVIEW COMMENTS
    // Same structure as acReviewTexts in code_after.js but 100% replacement —
    // remake reviews only ever show from this pool, never vanilla messages.
    // Keep messages short (same length or shorter than the generic pool).
    // -----------------------------------------------------------------------
    var _remakeReviewTexts = {
        1:  ["Ruins the memory of the original.", "Should have stayed buried.", "A disservice to the source material."],
        2:  ["The original did not deserve this.", "Missed everything that mattered.", "Little reason to play over the original."],
        3:  ["Recreated the form, lost the soul.", "A pale imitation.", "Falls short of what the original achieved."],
        4:  ["Safe to the point of pointless.", "The original still wins.", "Gets the surface right, nothing deeper."],
        5:  ["Does the job without doing much else.", "A fair attempt at revisiting the classic.", "Competent, but the original still holds up."],
        6:  ["A decent reason to revisit the series.", "Solid update to a familiar formula.", "Worth your time if you missed the original."],
        7:  ["Respects the original and adds to it.", "Old enough to revisit, good enough to enjoy.", "A strong case for the remake."],
        8:  ["Proves remakes can be done right.", "Earns its place alongside the original.", "A confident, well-crafted revisit."],
        9:  ["A rare remake that improves on the source.", "Sets the bar for how to remake a game.", "The original fans will not be disappointed."],
        10: ["Defines how remakes should be done.", "Surpasses the original in every way.", "The remake that justifies all remakes."]
    };

    // -----------------------------------------------------------------------
    // REMAKE SCORE BONUSES + REVIEW TEXT (afterGameReview hook)
    //
    // afterGameReview is the last line of Reviews.rateGame, which runs before
    // Sales.calculateSales in General.releaseGame. Applying score adjustments
    // here means the modernized/boosted score feeds the sales + fans formula —
    // applying them later (afterReleaseGame) would only change the displayed
    // score, not the economy.
    //
    // Score adjustments are summed into one net delta:
    //   1. Platform boost     — REMAKE_PLATFORM_BOOSTS, highest match across platforms
    //   2. Modernization      — tech gap, original vs highest-techLevel remake platform
    //   3. Genre/topic drift  — flat -2 if BOTH genre and topic changed
    // The net delta is applied once to game.score (clamped 1-10) and the same
    // applied delta is mirrored onto each reviewer score so the review window
    // and ACM.getAverageGameScore stay in sync with the final score.
    // Nostalgia (fans) and the remake sales factor are handled in the
    // afterReleaseGame hook below, since they multiply values that
    // Sales.calculateSales sets.
    // -----------------------------------------------------------------------
    GDT.on(GDT.eventKeys.gameplay.afterGameReview, function (e) {
        try {
            var game    = e && e.game;
            var company = e && e.company;
            if (!game || !game.flags || !game.flags.isRemake) return;
            var reviews = (e && e.reviews) || game.reviews;

            // --- Score adjustments — run before Sales.calculateSales ---
            if (typeof game.score === "number" && !isNaN(game.score)) {
                var bonuses = _computeRemakeBonuses(company, game);
                var deltaInfo = _computeRemakeScoreDelta(game, bonuses);
                var scoreDelta = deltaInfo.delta;

                if (scoreDelta !== 0) {
                    var newScore = Math.min(10, Math.max(1, game.score + scoreDelta));
                    var appliedDelta = newScore - game.score;
                    game.score = newScore;

                    // Mirror the applied delta onto each reviewer score so the
                    // review window and ACM.getAverageGameScore reflect it.
                    // Per-reviewer cap is max(10, original score): a positive
                    // boost never fabricates a new 11/10. A negative drift
                    // penalty does pull every reviewer down, a pre-existing
                    // 11/10 included.
                    if (appliedDelta !== 0 && reviews && reviews.length) {
                        for (var _ri = 0; _ri < reviews.length; _ri++) {
                            var rv = reviews[_ri];
                            if (!rv || typeof rv.score !== "number" || isNaN(rv.score)) continue;
                            var _cap = Math.max(10, rv.score);
                            rv.score = Math.min(_cap, Math.max(1, Math.round(rv.score + appliedDelta)));
                        }
                    }
                }

                if (deltaInfo.driftPenalty && company && company.notifications) {
                    var _driftOrig = null;
                    try { _driftOrig = game.sequelTo ? company.getGameById(game.sequelTo) : null; } catch (eO) {}
                    company.notifications.push(new Notification(
                        "Remake in name only",
                        (_driftOrig && _driftOrig.title
                            ? "Critics and fans have pointed out that {0} shares almost nothing with the original {1} beyond its name. Changing both the genre and the theme of a remake was seen as a cash grab rather than a genuine revisit of the source material.".localize().format(game.title, _driftOrig.title)
                            : "Critics and fans have pointed out that {0} shares almost nothing with the original beyond its name. Changing both the genre and the theme of a remake was seen as a cash grab rather than a genuine revisit of the source material.".localize().format(game.title)),
                        "OK",
                        2 + 2 * company.getRandom(),
                        { type: NotificationType.GameReports }
                    ));
                }
            }

            // --- Remake review text ---
            if (!reviews) return;
            var _usedMessages = {};
            for (var i = 0; i < reviews.length; i++) {
                var r = reviews[i];
                if (!r) continue;
                var s = Math.floor(r.score).clamp(1, 10);
                var pool = _remakeReviewTexts[s];
                if (!pool || !pool.length) continue;
                // Pick a message not already used by another reviewer
                var candidates = [];
                for (var j = 0; j < pool.length; j++) {
                    if (!_usedMessages[pool[j]]) candidates.push(pool[j]);
                }
                // Fall back to full pool if all options exhausted
                var chosen = candidates.length > 0
                    ? candidates[Math.floor(Math.random() * candidates.length)]
                    : pool[Math.floor(Math.random() * pool.length)];
                _usedMessages[chosen] = true;
                r.message = chosen.localize();
            }
        } catch (e) {}
    });


    // -----------------------------------------------------------------------
    // REMAKE NOSTALGIA AND SALES (afterReleaseGame hook)
    // Fans multiplier from the original's review score and age, and the
    // remake's sales factor. Runs at afterReleaseGame because it scales
    // game.fansChangeTarget and game.totalSalesCash, which Sales.calculateSales
    // has just set. The score adjustments (platform boost, modernization,
    // genre/topic drift) run earlier in the afterGameReview hook above so they
    // feed the sales formula. Multiplicative scoreFactor x ageFactor: a
    // high-scored original AND significant age are both required for a large
    // fans payoff.
    //
    // Sales: a remake sells REMAKE_SALES of what the same game sells as a new
    // release, since many players already own the original, and nostalgia
    // multiplies only fans. When nostalgia also multiplied sales (up to
    // x2.05), remakes from year 20 earned 1.9-2.7 times a new game of the
    // same size and score in the statistics: 15-16 % of the games and 32 % of
    // the revenue.
    // -----------------------------------------------------------------------
    var NOSTALGIA_FANS = 2.0;
    var REMAKE_SALES   = 0.8;

    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var game    = e && e.game;
            var company = e && e.company;
            if (!game || !game.flags || !game.flags.isRemake || game.flags.acRemakeSales) return;
            game.flags.acRemakeSales = true;

            if (typeof game.totalSalesCash === "number" && !isNaN(game.totalSalesCash)) {
                game.totalSalesCash = Math.floor(game.totalSalesCash * REMAKE_SALES);
                // Players who have a fan rebuild of the original
                // (greatUnlock.js) already own a modern version of it.
                try {
                    var orig = company && typeof company.getGameById === "function" ? company.getGameById(game.sequelTo) : null;
                    var rebuiltF = (orig && window.ACM && ACM.greatUnlock) ? ACM.greatUnlock.rebuiltSalesFactor(orig) : 1;
                    if (rebuiltF > 0 && rebuiltF < 1) {
                        game.totalSalesCash = Math.floor(game.totalSalesCash * rebuiltF);
                        game.flags.acRebuiltCut = rebuiltF;
                    }
                } catch (eRb) {}
            }

            var bonuses = _computeRemakeBonuses(company, game);
            // Fans of the original only turn out for a remake that is good
            // (2026-10-16): none at a final score of 5, full from 8.
            var liked = (typeof game.score === "number" && !isNaN(game.score)) ? (game.score - 5) / 3 : 1;
            if (liked < 0) liked = 0;
            if (liked > 1) liked = 1;
            var strength = bonuses.nostalgiaStrength * liked;

            if (strength > 0 && typeof game.fansChangeTarget === "number" && !isNaN(game.fansChangeTarget)) {
                game.fansChangeTarget = Math.floor(game.fansChangeTarget * (1 + strength * NOSTALGIA_FANS));
            }
        } catch (e) {}
    });

})();
