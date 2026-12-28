// ******************************************************************************************
// FILE: code_after.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Vanilla-facing layer of the mod. Overrides the ~28 vanilla consoles (real
//   names, rebalanced economy, custom retire dates, PC market curve) and
//   patches the notification pipeline (custom release/retire descriptions,
//   parody-name replacement, image stamping, popup merging, off-market
//   warning filtering). Also hosts the smaller vanilla-facing systems:
//   Pirate Mode Light, MMO economy, XP bonuses/debuffs, Tech Match, SDK
//   income fix, Platform Seller hooks, vanilla bug fixes, ESC pause guard
//   and the thinking-nudge. Full inventory: CLAUDE.md.
//
// HOW overrideVanilla() WORKS:
//   Iterates Platforms.allPlatforms and applies overrides keyed on vanilla
//   ID strings ("PC", "GS", "Playsystem 2"...). Runs on load AND on GDT's
//   newGame/loading events. The full ID => real-name map lives in the
//   vanillaOverrides object below and in CLAUDE.md's parody table. Retire
//   date "260/12/4" = never retires.
//
// DOCS: _docs/ECONOMY_SYSTEM.md for cost formulas.
// ******************************************************************************************

// ── SUPPRESS "Could not load platform" WARNINGS FOR REMOVED MOD PLATFORMS ───
// ACM platforms use GUID IDs without isCustom=true, so when a platform is
// removed between versions, GDT's PlatformsSerializer.load logs an error for
// every old save that references it, and then Company.load uses .map() without
// filtering — so undefined entries end up in company.licencedPlatforms /
// availablePlatforms. GDT then crashes in the Pick Platform dialog with
// "Cannot read property 'isCustom' of null" when it filters those arrays.
//
// Fix part 1: PlatformsSerializer.load returns undefined silently (no logger
// spam). Fix part 2: on saves.loading, purge any null/undefined entries from
// the two platform arrays so downstream consumers never see them.
(function () {
    if (typeof PlatformsSerializer === "undefined" || !PlatformsSerializer.load) return;
    // A friend's console (mpDeals.js, acPeerOwner) is not custom, so vanilla
    // would save it as {id} and find no registry entry on load; it is saved
    // and loaded whole like a custom console.
    var origSerializerSave = PlatformsSerializer.save;
    if (typeof origSerializerSave === "function") {
        PlatformsSerializer.save = function (a) {
            if (a && a.acPeerOwner) return a;
            return origSerializerSave.apply(this, arguments);
        };
    }
    // Platforms folded into another one (2026-10-11: the SwanCrystal became a
    // model change of the WonderSwan Color). An old save still holds the old
    // id; the company's platform lists (PlatformsSerializer.load) and each
    // game's platforms (Game.load looks the id up itself) are pointed at the
    // platform that remains, so released games keep their platform. The
    // relay's name list keeps the old name (_scripts/genPlatformNames.js).
    var MERGED_PLATFORM_IDS = {
        "e2429a6b-bb46-4785-8c0a-f39283ecef7d": "c02403fb-3adf-479d-ac75-96f90bbf7d78" // SwanCrystal -> WonderSwan Color
    };
    ACM.MERGED_PLATFORM_IDS = MERGED_PLATFORM_IDS;
    PlatformsSerializer.load = function (a) {
        if (a && (a.isCustom || a.acPeerOwner)) return a;
        var id = a && MERGED_PLATFORM_IDS[a.id] ? MERGED_PLATFORM_IDS[a.id] : a && a.id;
        if (typeof Platforms !== "undefined" && Platforms.allPlatforms) {
            return Platforms.allPlatforms.first(function (p) { return p && p.id === id; });
        }
        return undefined;
    };
    if (typeof Game !== "undefined" && typeof Game.load === "function") {
        var origGameLoad = Game.load;
        Game.load = function (a, c) {
            // Vanilla looks each of the game's platforms up in
            // Platforms.allPlatforms and then in c.licencedPlatforms, whose
            // predicate reads b.id on every entry. Company.load has already
            // filled that list through PlatformsSerializer.load, which gives
            // null for a platform that no longer exists (a removed platform,
            // a mod no longer active), and the purge below only runs at
            // saves.loaded. A game on a missing platform then reached the null
            // and the whole save failed with "Could not initialize loaded
            // game! Cannot read property 'id' of null" (statistics
            // 2026-10-14, 6.2.0, twice in one installation).
            try {
                if (c && c.licencedPlatforms && c.licencedPlatforms.filter) {
                    var hasHole = false;
                    for (var h = 0; h < c.licencedPlatforms.length; h++) if (!c.licencedPlatforms[h]) { hasHole = true; break; }
                    if (hasHole) c.licencedPlatforms = c.licencedPlatforms.filter(function (lp) { return !!lp; });
                }
            } catch (eLic) {}
            try {
                if (a && a.platforms && a.platforms.length) {
                    var seen = {}, out = [];
                    for (var i = 0; i < a.platforms.length; i++) {
                        var p = a.platforms[i];
                        if (!p) continue;
                        if (p && MERGED_PLATFORM_IDS[p.id]) p = { id: MERGED_PLATFORM_IDS[p.id] };
                        // A game out on both models keeps the platform once.
                        if (p && p.id && seen[p.id]) continue;
                        if (p && p.id) seen[p.id] = true;
                        out.push(p);
                    }
                    a.platforms = out;
                }
            } catch (e) {}
            var g = origGameLoad.apply(this, arguments);
            // A topic that no longer exists (from a mod no longer active)
            // leaves game.topic null, and vanilla reads gameLog[i].topic.id in
            // closeGameDefinition (isNewTopic), the newTopics trend, the game
            // report's audience knowledge and the contract generator: starting
            // any new game failed every time with "Cannot read property 'id'
            // of null" (codeNw.js:910, statistics 2026-10-17, 6.3.0, 29 times
            // in one installation, together with another mod's error on the
            // same null). The game gets a stand-in that keeps the saved id, so
            // Game.save writes it back unchanged and the topic returns if the
            // mod providing it is installed again. One object per id, so two
            // games on the same missing topic still compare equal.
            try {
                if (g && !g.topic && a && typeof a.topic === "string" && a.topic) g.topic = missingTopic(a.topic);
            } catch (eT) {}
            return g;
        };
    }
    var _missingTopics = {};
    function missingTopic(id) {
        if (_missingTopics[id]) return _missingTopics[id];
        var readable = /^[0-9a-f]{8}-?[0-9a-f]{4}/i.test(id) ? "?" : id;
        _missingTopics[id] = {
            id: id, name: readable, acMissingTopic: true,
            genreWeightings: [0.8, 0.8, 0.8, 0.8, 0.8, 0.8], audienceWeightings: [0.8, 0.8, 0.8]
        };
        return _missingTopics[id];
    }
    ACM.missingTopic = missingTopic;

    // NOTE: saves.loading fires BEFORE Company.load, so company.licencedPlatforms
    // doesn't exist yet at that point. saves.loaded fires AFTER. Use that.
    function _acPurgeNullPlatforms() {
        try {
            var c = (typeof GameManager !== "undefined" && GameManager.company)
                ? GameManager.company
                : (typeof company !== "undefined" ? company : null);
            if (!c) return;
            var removedLic = 0, removedAv = 0;
            var dupLic = 0, dupAv = 0;
            // Dedup helper: filters out NULL entries AND any duplicate-id entries
            // (keeps first occurrence). Vanilla's PlatformsSerializer.load maps
            // both duplicate {id} entries to the SAME Platforms.allPlatforms
            // reference, so duplicates always point to identical state — losing
            // them is data-lossless. Source of duplicates: typically a long-ago
            // mod conflict or save-migration race that pushed the same platform
            // twice into licencedPlatforms / availablePlatforms.
            function _dedupAndCleanNulls(arr) {
                if (!arr || !arr.filter) return { arr: arr, removedNull: 0, removedDup: 0 };
                var seenIds = {};
                var removedNull = 0, removedDup = 0;
                var out = [];
                for (var i = 0; i < arr.length; i++) {
                    var p = arr[i];
                    if (!p) { removedNull++; continue; }
                    var id = p.id;
                    if (id != null && seenIds[id]) { removedDup++; continue; }
                    if (id != null) seenIds[id] = true;
                    out.push(p);
                }
                return { arr: out, removedNull: removedNull, removedDup: removedDup };
            }
            if (c.licencedPlatforms) {
                var resL = _dedupAndCleanNulls(c.licencedPlatforms);
                c.licencedPlatforms = resL.arr;
                removedLic = resL.removedNull;
                dupLic = resL.removedDup;
            }
            if (c.availablePlatforms) {
                var resA = _dedupAndCleanNulls(c.availablePlatforms);
                c.availablePlatforms = resA.arr;
                removedAv = resA.removedNull;
                dupAv = resA.removedDup;
            }
            // Game platform arrays take a different path than the two company
            // arrays: Game.load maps each saved {id} through
            // Platforms.allPlatforms.first / licencedPlatforms.first and keeps
            // the result as-is, so a platform removed between mod versions
            // leaves undefined inside game.platforms. Every later reader of
            // .id / .name on that entry throws (the New Platform XP scan runs
            // over the whole gameLog on each release). Drop such entries; a
            // game left with an empty array renders without a platform name
            // but never crashes. Covers released, trashed and in-development
            // games.
            var removedGame = 0;
            function _cleanGamePlatforms(games) {
                if (!games || !games.length) return;
                for (var gi = 0; gi < games.length; gi++) {
                    var g = games[gi];
                    if (!g || !g.platforms || !g.platforms.filter) continue;
                    var before = g.platforms.length;
                    g.platforms = g.platforms.filter(function (p) { return !!p; });
                    removedGame += before - g.platforms.length;
                }
            }
            _cleanGamePlatforms(c.gameLog);
            _cleanGamePlatforms(c.trashedGames);
            if (c.currentGame) _cleanGamePlatforms([c.currentGame]);
            if ((removedLic || removedAv || dupLic || dupAv || removedGame) && typeof Logger !== "undefined" && Logger.LogInfo) {
                Logger.LogInfo("ACM platform cleanup: nulls licenced=" + removedLic + " available=" + removedAv +
                               ", duplicates licenced=" + dupLic + " available=" + dupAv +
                               ", removed-platform refs in games=" + removedGame);
            }
        } catch (e) {
            if (typeof CustomAlert !== "undefined" && CustomAlert.warn) {
                CustomAlert.warn("ACM null-platform purge failed: " + (e && e.message ? e.message : e) + "\n\nStack: " + (e && e.stack ? e.stack : "(no stack)"));
            }
        }
    }
    if (GDT && GDT.on && GDT.eventKeys && GDT.eventKeys.saves) {
        if (GDT.eventKeys.saves.loaded) {
            GDT.on(GDT.eventKeys.saves.loaded, _acPurgeNullPlatforms);
        }
        // Redundancy: also run on .loading in case a future GDT build changes
        // the order. Harmless if company isn't populated yet.
        GDT.on(GDT.eventKeys.saves.loading, _acPurgeNullPlatforms);
    }

    // Last-line defence: wrap Platforms.getPlatformsOnMarket so a null entry
    // slipping through (from any source — collection mods, save migrations,
    // race conditions) never reaches the vanilla .filter(a => !a.isCustom).
    // If nulls are found, surface them in a detailed alert for diagnosis.
    if (typeof Platforms !== "undefined" && Platforms.getPlatformsOnMarket) {
        var _origGPOM = Platforms.getPlatformsOnMarket;
        Platforms.getPlatformsOnMarket = function (comp) {
            try {
                if (comp) {
                    // This wrapper sits under every market-share call (thousands
                    // per platform-picker open late game), so the clean case is
                    // a scan with no allocation and no reassignment. The
                    // filter-and-reassign path only runs when a null is found.
                    var lic = comp.licencedPlatforms;
                    var av = comp.availablePlatforms;
                    var nulls = 0;
                    var i;
                    if (lic) { for (i = 0; i < lic.length; i++) { if (!lic[i]) nulls++; } }
                    if (av) { for (i = 0; i < av.length; i++) { if (!av[i]) nulls++; } }
                    if (nulls) {
                        var nullIndices = [];
                        if (lic) {
                            for (i = 0; i < lic.length; i++) { if (!lic[i]) nullIndices.push("licencedPlatforms[" + i + "]"); }
                            if (lic.filter) comp.licencedPlatforms = lic.filter(function (p) { return !!p; });
                        }
                        if (av) {
                            for (i = 0; i < av.length; i++) { if (!av[i]) nullIndices.push("availablePlatforms[" + i + "]"); }
                            if (av.filter) comp.availablePlatforms = av.filter(function (p) { return !!p; });
                        }
                        if (typeof Logger !== "undefined" && Logger.LogInfo) {
                            Logger.LogInfo("ACM getPlatformsOnMarket: purged null entries at " + nullIndices.join(", "));
                        }
                    }
                }
                return _origGPOM.call(this, comp);
            } catch (e) {
                if (typeof CustomAlert !== "undefined" && CustomAlert.warn) {
                    var ids = [];
                    try {
                        if (comp && comp.licencedPlatforms) {
                            for (var j = 0; j < comp.licencedPlatforms.length; j++) {
                                var lp = comp.licencedPlatforms[j];
                                ids.push("lic[" + j + "]=" + (lp ? lp.id : "NULL"));
                            }
                        }
                    } catch (e2) {}
                    CustomAlert.warn(
                        "ACM (All the Consoles v8.0.1): getPlatformsOnMarket threw.\n\n" +
                        "Message: " + (e && e.message ? e.message : e) + "\n\n" +
                        "Stack: " + (e && e.stack ? e.stack : "(no stack)") + "\n\n" +
                        "licencedPlatforms snapshot: " + ids.join(" | ")
                    );
                }
                throw e;
            }
        };
    }
})();

(function () {
    // ─────────────────────────────────────────────────────────────────────────
    // VANILLA OVERRIDE SYSTEM
    // Rebalances the economy by overriding properties of the original game's consoles.
    // ─────────────────────────────────────────────────────────────────────────
    // Per-console overrides. Keys are vanilla platform IDs (G64, PC, TES,
    // Gameling, Playsystem, mBox, etc.). startAmount/unitsSold/marketKeyPoints
    // are written by _scripts/generatePlatformValues.js --apply (Livscykelmodellen).
    var vanillaOverrides = {
        // retire: vanilla's 26/5/2 (~Dec 2018) moved to the real discontinuation, Jan 31 2017, via the date calculator (2026-09-03).
        "Wuu": { displayName: "Wii U", realCompany: "Nintendo", retire: "25/2/3", startAmount: 1.308, unitsSold: 2.013, marketKeyPoints: [{ date: "23/10/4", amount: 1.9 }, { date: "24/5/3", amount: 1.977 }], developmentCosts: 190000, genreWeightings: [1, 1, 0.8, 0.7, 0.8, 1], audienceWeightings: [1, 1, 0.8] },
        "mBox Next": {
            displayName: "Xbox Series X", realCompany: "Microsoft", startAmount: 3.254, unitsSold: 5.006, developmentCosts: 340000, genreWeightings: [1, 1, 0.9, 0.9, 0.9, 0.9], audienceWeightings: [0.8, 1, 1], marketKeyPoints: [{ date: "29/1/4", amount: 4.726 }, { date: "30/4/4", amount: 4.919 }, { date: "35/1/1", amount: 5.006 }],
        },
        "TES 64": {
            // retire: vanilla's 13/5/4 (~Jan 2004) moved to the real discontinuation, Apr 30 2002, via the date calculator (2026-09-03).
            displayName: "Nintendo 64", realCompany: "Nintendo", retire: "12/11/4", startAmount: 0.541, unitsSold: 0.833, developmentCosts: 60000, genreWeightings: [1, 1, 0.7, 0.7, 0.7, 1], audienceWeightings: [1, 1, 0.8], marketKeyPoints: [{ date: "10/3/2", amount: 0.786 }, { date: "11/4/1", amount: 0.818 }],
        },
        // retire: vanilla's 8/4/1 (~Aug 1995) moved to the real discontinuation, Apr 30 1997, via the date calculator (2026-09-02).
        // The curve is already flat at unitsSold from 6/6/1 (vanilla keypoints take the override's unitsSold), so the longer life just extends it.
        "Vena Gear": { displayName: "Game Gear", realCompany: "Sega", retire: "9/8/3", startAmount: 0.273, unitsSold: 0.421, marketKeyPoints: [{ date: "6/3/2", amount: 0.397 }, { date: "7/3/4", amount: 0.413 }], developmentCosts: 30000, genreWeightings: [1, 0.8, 0.8, 0.6, 0.6, 0.9], audienceWeightings: [0.9, 1, 0.9], techLevel: 2 },
        // retire: vanilla's 4/6/2 (~Feb 1990) moved to 7/3/3, the week before the mod's Commodore
        // liquidation event on 7/3/4 (IRL 29 Apr 1994). Vanilla's EndOFG64 story is removed, see the
        // story table in _patchMediaEvents. Curve stays flat at unitsSold from 2/5/1 (keypoint rule).
        "G64": {
            displayName: "Commodore 64", realCompany: "Commodore", retire: "7/3/3", startAmount: 0.296, unitsSold: 0.455, marketKeyPoints: [{ date: "2/7/3", amount: 0.429 }, { date: "3/4/4", amount: 0.447 }], developmentCosts: 20000, genreWeightings: [1, 0.9, 0.9, 0.9, 0.9, 0.8], audienceWeightings: [0.9, 1, 0.9], techLevel: 2, imageUriDates: [
                { date: "2/11/2", uri: allconsoles2026_modPath + "/images/platforms/superb/commodore_64c.png" }
            ]
        },
        "PPS": {
            displayName: "PSP", realCompany: "Sony",
            // retire: vanilla never retires the PSP (260/12/4); the mod's earlier 24/1/3 (~Aug 28 2014) is now the calculator-exact Jun 3 2014 (2026-09-03).
            startAmount: 2.178, unitsSold: 3.351, developmentCosts: 170000, genreWeightings: [1, 0.9, 1, 0.8, 0.7, 0.8], audienceWeightings: [0.8, 1, 1], retire: "23/12/2", imageUriDates: [
                { date: "19/2/1", uri: allconsoles2026_modPath + "/images/platforms/superb/psp_3000.png" }
            ], marketKeyPoints: [{ date: "20/1/4", amount: 2.872 }, { date: "20/2/2", amount: 2.881 }, { date: "22/1/1", amount: 3.031 }, { date: "23/9/3", amount: 3.206 }],
        },
        "mBox One": {
            displayName: "Xbox One", realCompany: "Microsoft",
            // retire: vanilla's 29/12/4 (~Mar 2025 under the calculator's future rule) moved to the real end of production, Dec 2020 (2026-09-03).
            startAmount: 2.863, unitsSold: 4.298, developmentCosts: 380000, genreWeightings: [1, 0.9, 0.9, 0.9, 0.8, 0.8], audienceWeightings: [0.8, 1, 1], retire: "25/8/3", marketKeyPoints: [{ date: "24/8/4", amount: 3.071 }],
        },
        "Playsystem 3": {
            displayName: "PlayStation 3", realCompany: "Sony",
            // retire: vanilla's 24/9/3 (~Feb 2016) moved to the real end of production, May 29 2017, via the date calculator (2026-09-03).
            // Published stays at vanilla's 17/12/4 (the EU launch, Mar 2007).
            startAmount: 2.418, unitsSold: 3.72, developmentCosts: 250000, genreWeightings: [1, 1, 1, 0.9, 0.8, 0.8], audienceWeightings: [0.8, 1, 1], retire: "25/5/1", marketKeyPoints: [{ date: "20/1/4", amount: 2.904 }, { date: "20/2/2", amount: 2.913 }, { date: "24/9/3", amount: 3.683 }], imageUriDates: [
                { date: "19/3/1", uri: allconsoles2026_modPath + "/images/platforms/superb/ps3_slim.png" }
            ]
        },
        // retire: vanilla's 29/4/4 (~Nov 12 2023) set to the calculator-exact end of production, Nov 2023 = 29/5/1, one week later (2026-09-03).
        // Published stays at vanilla's 23/10/4 (the JP launch, Feb 2014, which keeps the order against the Xbox One).
        "Playsystem 4": { displayName: "PlayStation 4", realCompany: "Sony", retire: "29/5/1", startAmount: 4.108, unitsSold: 6.32, marketKeyPoints: [{ date: "24/12/2", amount: 5.966 }, { date: "26/7/1", amount: 6.209 }], developmentCosts: 380000, genreWeightings: [1, 1, 1, 0.9, 0.8, 0.9], audienceWeightings: [0.8, 1, 1], imageUriDates: [
            { date: "24/12/3", uri: allconsoles2026_modPath + "/images/platforms/superb/ps4_slim.png" }
        ] },
        "Swap": { displayName: "Nintendo Switch", realCompany: "Nintendo", startAmount: 4.288, unitsSold: 6.597, developmentCosts: 480000, genreWeightings: [1, 1, 0.9, 0.8, 0.8, 1], audienceWeightings: [1, 1, 0.9], retire: "30/11/3", marketKeyPoints: [{ date: "28/4/2", amount: 4.998 }, { date: "29/4/2", amount: 5.498 }], imageUriDates: [
            { date: "28/4/2", uri: allconsoles2026_modPath + "/images/platforms/superb/switch_oled.png" }
        ] },
        "grPad": {
            displayName: "iPad", realCompany: "Apple", startAmount: 1.05, unitsSold: 3.9, developmentCosts: 180000, genreWeightings: [1, 0.9, 1, 0.8, 0.9, 1], audienceWeightings: [1, 1, 0.8], marketKeyPoints: [
                { date: "25/1/1", amount: 2.375 },
                { date: "30/1/1", amount: 3.22 },
                { date: "32/12/4", amount: 3.705 }
            ], imageUriDates: [
                { date: "24/8/1", uri: allconsoles2026_modPath + "/images/platforms/superb/ipad_pro_2015.png" },
                { date: "28/1/4", uri: allconsoles2026_modPath + "/images/platforms/superb/ipad_m1.png" }
            ]
        },
        // retire: vanilla's 17/2/3 (~Aug 2006) moved to the real discontinuation, Feb 22 2007, via the date calculator (2026-09-03).
        // Published stays at vanilla's 12/12/1 (the EU launch, May 2002, which keeps the order against the Xbox).
        "gameSphere": { displayName: "GameCube", realCompany: "Nintendo", retire: "17/10/3", startAmount: 0.827, unitsSold: 1.272, marketKeyPoints: [{ date: "13/5/1", amount: 1.201 }, { date: "14/12/1", amount: 1.249 }], developmentCosts: 60000, genreWeightings: [1, 1, 0.8, 0.7, 0.7, 1], audienceWeightings: [1, 1, 0.8], techLevel: 4, iconUri: allconsoles2026_modPath + "/images/platforms/gamecube.png" },
        "Master V": {
            // retire: vanilla's 11/3/4 (~Dec 1999) moved to the end of Sega's own distribution, Dec 1996, via the date calculator (2026-09-02).
            // Family revision of the Sega Mark III (2026-09-12): one curve from the Mark III launch 2/10/3 over
            // 14.7M units; the start is the family curve's value at the handover week 3/2/3.
            displayName: "Master System", realCompany: "Sega", retire: "9/6/1", startAmount: 0.334, unitsSold: 0.419, developmentCosts: 12000, genreWeightings: [1, 0.9, 0.8, 0.6, 0.6, 0.9], audienceWeightings: [1, 1, 0.8], marketKeyPoints: [{ date: "3/6/3", amount: 0.396 }, { date: "5/3/2", amount: 0.412 }],
        },
        "TES": {
            // retire: vanilla's 6/6/2 (~Aug 1992) moved to the real discontinuation, Aug 14 1995, via the date calculator (2026-09-02).
            displayName: "NES", realCompany: "Nintendo", retire: "8/3/3", startAmount: 0.466, unitsSold: 0.803, developmentCosts: 25000, genreWeightings: [1, 1, 0.9, 0.7, 0.7, 0.9], audienceWeightings: [1, 1, 0.8], marketKeyPoints: [{ date: "2/8/1", amount: 0.51 }, { date: "4/5/1", amount: 0.586 }, { date: "5/6/1", amount: 0.694 }, { date: "6/1/1", amount: 0.787 }, { date: "7/1/1", amount: 0.8 }],
        },
        "Playsystem 5": {
            displayName: "PlayStation 5", realCompany: "Sony", startAmount: 4.707, unitsSold: 7.242, developmentCosts: 520000, genreWeightings: [1, 1, 1, 1, 0.9, 0.9], audienceWeightings: [0.8, 1, 1], marketKeyPoints: [{ date: "29/1/4", amount: 6.837 }, { date: "30/4/4", amount: 7.115 }, { date: "35/1/1", amount: 7.242 }],
        },
        // Launch values (Windows 95 era); Casual and Young rise at the PC's
        // picture eras in platformUpgrades.js (2026-10-12).
        "PC": { displayName: "PC", realCompany: "Microsoft", published: "8/3/4", startAmount: 0.5, unitsSold: 6.4, developmentCosts: 20000, genreWeightings: [1, 1, 1, 1, 1, 0.7], audienceWeightings: [0.7, 1, 1] },
        // retire: vanilla's 12/11/3 (~Apr 2002) moved to the real end of production, Mar 23 2006, via the date calculator (2026-09-03).
        // Own keypoints: fast growth to autumn 1999, then a slow last stretch to unitsSold at the retire
        // (vanilla's single keypoint would otherwise sit at unitsSold from 1997).
        "Playsystem": {
            displayName: "PlayStation", realCompany: "Sony", retire: "16/11/2", startAmount: 0.821, unitsSold: 1.263, developmentCosts: 75000, genreWeightings: [1, 0.9, 1, 0.8, 0.7, 0.8], audienceWeightings: [0.8, 1, 1], marketKeyPoints: [{ date: "9/9/2", amount: 1.192 }, { date: "11/3/3", amount: 1.24 }],
        },
        "Super TES": {
            // retire: vanilla's 9/8/1 (~Apr 1997) moved to the real discontinuation, Nov 30 1999, via the date calculator (2026-09-02).
            displayName: "SNES", realCompany: "Nintendo", retire: "11/3/3", startAmount: 0.719, unitsSold: 1.106, developmentCosts: 65000, genreWeightings: [1, 1, 1, 0.7, 0.7, 0.9], audienceWeightings: [1, 1, 0.8], marketKeyPoints: [{ date: "7/2/3", amount: 1.044 }, { date: "9/3/1", amount: 1.086 }],
        },
        // retire: vanilla's 21/6/3 (~Jan 2013) moved to the real discontinuation, Oct 21 2013, via the date calculator (2026-09-03).
        // Published stays at vanilla's 17/4/4 (the EU launch, Dec 2006, which keeps the order against the PS3).
        "Nuu": {
            displayName: "Wii", realCompany: "Nintendo", retire: "23/6/3", startAmount: 2.566, unitsSold: 3.948, developmentCosts: 200000, genreWeightings: [1, 0.9, 0.8, 0.7, 0.7, 1], audienceWeightings: [1, 1, 0.7], marketKeyPoints: [{ date: "19/2/4", amount: 3.727 }, { date: "19/12/3", amount: 3.879 }],
        },
        // retire: vanilla's 17/2/3 (~Aug 2006) moved to the real discontinuation, Aug 12 2008, via the date calculator (2026-09-03).
        // Vanilla's keypoints (12/10/1, 14/4/1) take the override's unitsSold, so the curve is flat at 1.176 from Apr 2002 to the retire.
        "mBox": { displayName: "Xbox", realCompany: "Microsoft", retire: "19/1/2", startAmount: 0.818, unitsSold: 1.259, marketKeyPoints: [{ date: "13/5/2", amount: 1.188 }, { date: "16/8/4", amount: 1.237 }], developmentCosts: 75000, genreWeightings: [1, 0.8, 0.9, 0.9, 0.8, 0.8], audienceWeightings: [0.8, 0.9, 1] },
        "GS": {
            // retire: vanilla never retires the DS (260/12/4). 19/2/2 is the DSi launch: the DS family shares one
            // curve and the DSi continues it (FAMILIES below). Without the DSi in the pool the family guard
            // restores the family end 22/2/1 (Mar 31 2013, calculator-exact).
            displayName: "Nintendo DS", realCompany: "Nintendo", startAmount: 2.46, unitsSold: 3.84, developmentCosts: 155000, genreWeightings: [1, 0.9, 1, 0.8, 0.9, 1], audienceWeightings: [1, 1, 0.9], retire: "19/2/2", marketKeyPoints: [{ date: "18/6/1", amount: 3.728 }], imageUriDates: [
                { date: "16/10/4", uri: allconsoles2026_modPath + "/images/platforms/superb/ds_lite.png" }
            ]
        },
        "mPad": {
            displayName: "Surface", realCompany: "Microsoft", startAmount: 0.5, unitsSold: 1.5, developmentCosts: 230000, genreWeightings: [0.8, 0.7, 0.7, 0.8, 0.8, 1], audienceWeightings: [0.9, 1, 0.8], marketKeyPoints: [
                { date: "25/1/1", amount: 0.93 },
                { date: "30/1/1", amount: 1.25 },
                { date: "30/4/1", amount: 1.265 },
                { date: "31/11/3", amount: 1.282 },  // RAM crisis: 20% of normal growth
                { date: "32/12/4", amount: 1.425 }
            ], imageUriDates: [
                { date: "23/12/3", uri: allconsoles2026_modPath + "/images/platforms/superb/surface_pro_3.png" },
                { date: "28/4/1", uri: allconsoles2026_modPath + "/images/platforms/superb/surface_pro_8.png" }
            ]
        },
        "grPhone": {
            displayName: "iPhone", realCompany: "Apple", startAmount: 1.45, unitsSold: 5.7, developmentCosts: 170000, genreWeightings: [0.8, 0.7, 0.7, 0.7, 0.8, 1], audienceWeightings: [1, 1, 0.9], marketKeyPoints: [
                { date: "25/1/1", amount: 3.35 },
                { date: "30/1/1", amount: 4.7 },
                { date: "32/12/4", amount: 5.42 }
            ], imageUriDates: [
                { date: "24/1/4", uri: allconsoles2026_modPath + "/images/platforms/superb/iphone_6.png" },
                { date: "25/8/3", uri: allconsoles2026_modPath + "/images/platforms/superb/iphone_x.png" },
                { date: "29/4/1", uri: allconsoles2026_modPath + "/images/platforms/superb/iphone_15_pro.png" }
            ]
        },
        "mBox 360": {
            displayName: "Xbox 360", realCompany: "Microsoft",
            // retire: vanilla's 24/2/3 (~Nov 2014) moved to the real discontinuation, Apr 20 2016, via the date calculator (2026-09-03).
            startAmount: 2.292, unitsSold: 3.526, developmentCosts: 240000, genreWeightings: [1, 0.9, 1, 0.9, 0.7, 0.8], audienceWeightings: [0.8, 1, 1], retire: "24/10/2", marketKeyPoints: [{ date: "18/4/4", amount: 2.655 }, { date: "19/2/4", amount: 2.701 }, { date: "24/2/3", amount: 3.478 }], imageUriDates: [
                { date: "19/10/1", uri: allconsoles2026_modPath + "/images/platforms/superb/xbox_360_s.png" },
                { date: "22/9/2", uri: allconsoles2026_modPath + "/images/platforms/superb/xbox_360_e.png" }
            ]
        },
        // retire: vanilla's 14/4/2 (~Dec 2004) moved to the real discontinuation, Mar 23 2003, via the date calculator (2026-09-02).
        "Gameling": { displayName: "Game Boy", realCompany: "Nintendo", retire: "10/7/4", startAmount: 0.558, unitsSold: 1.039, marketKeyPoints: [{ date: "6/1/4", amount: 0.971 }, { date: "7/3/3", amount: 1.025 }], developmentCosts: 38000, genreWeightings: [1, 0.9, 0.9, 0.7, 0.6, 1], audienceWeightings: [1, 1, 0.8], imageUriDates: [ { date: "9/2/3", uri: allconsoles2026_modPath + "/images/platforms/superb/game_boy_pocket.png" } ] },
        "Playsystem 2": {
            // retire: vanilla's 18/6/3 (~May 2007) moved to the real end of production, Jan 4 2013, via the date calculator (2026-09-03).
            // Values and keypoints from generatePlatformValues.js (Livscykelmodellen): the start is capped at the
            // PlayStation's value at launch, the template keypoints reach 84 %/95 % of the way to unitsSold.
            displayName: "PlayStation 2", realCompany: "Sony", retire: "21/5/3", startAmount: 1.241, unitsSold: 2.63, developmentCosts: 140000, genreWeightings: [1, 1, 1, 0.8, 0.7, 0.8], audienceWeightings: [0.8, 1, 1], marketKeyPoints: [{ date: "13/1/2", amount: 2.407 }, { date: "14/10/4", amount: 2.56 }], imageUriDates: [
                { date: "13/8/3", uri: allconsoles2026_modPath + "/images/platforms/superb/ps2_slim.png" }
            ]
        },
        // retire: vanilla's 10/11/1 (~Apr 1999) moved to the real discontinuation, Oct 1998, via the date calculator (2026-09-02).
        // Published stays at vanilla's 5/2/4: vanilla swapped the Genesis and Game Gear launch dates and the mod keeps that.
        "Vena Oasis": { displayName: "Sega Genesis", realCompany: "Sega", retire: "10/8/1", startAmount: 0.518, unitsSold: 0.797, marketKeyPoints: [{ date: "6/9/2", amount: 0.752 }, { date: "8/3/3", amount: 0.783 }], developmentCosts: 40000, genreWeightings: [1, 0.9, 0.9, 0.7, 0.6, 0.9], audienceWeightings: [0.9, 1, 0.9], imageUriDates: [ { date: "6/10/1", uri: allconsoles2026_modPath + "/images/platforms/superb/genesis_model_2.png" } ] },
        // retire: vanilla's 14/1/4 (~Dec 2004) moved to the real discontinuation, Mar 31 2001, via the date calculator (2026-09-03).
        // Three weeks after the "Sega exits the hardware market" event (11/9/2). Vanilla's keypoint 11/4/2 still precedes the retire.
        "DreamVast": { displayName: "Dreamcast", realCompany: "Sega", retire: "11/10/1", startAmount: 0.389, unitsSold: 0.599, marketKeyPoints: [{ date: "11/1/2", amount: 0.565 }, { date: "11/5/4", amount: 0.588 }], developmentCosts: 70000, genreWeightings: [1, 0.8, 0.8, 0.7, 0.6, 1], audienceWeightings: [0.8, 1, 1] },
        // retire: vanilla never retires the Ouya (260/12/4); the mod's earlier 26/11/1 (~Aug 2019) is now the calculator-exact Jun 25 2019, the server shutdown (2026-09-03).
        "OYA": { displayName: "Ouya", realCompany: "Ouya Inc.", startAmount: 0.164, unitsSold: 0.253, marketKeyPoints: [{ date: "24/5/1", amount: 0.239 }, { date: "25/2/3", amount: 0.248 }], developmentCosts: 30000, genreWeightings: [0.9, 0.8, 0.7, 0.7, 0.6, 1], audienceWeightings: [0.7, 1, 0.9], retire: "26/9/4" }
    };

    // Platform Set's vanilla-only filter (defined further down in this file)
    // needs an authoritative list of the 28 vanilla platform IDs. The early
    // snapshot in code_before.js only works if Platforms.allPlatforms is
    // populated at file-parse time, which is not reliable across all GDT
    // bootstrap orders. vanillaOverrides has every vanilla ID as a key by
    // construction, so promoting it here is the source of truth. Overwrites
    // any earlier snapshot that came from code_before.js.
    window.ACM._vanillaPlatformIds = [];
    for (var _vk in vanillaOverrides) {
        if (vanillaOverrides.hasOwnProperty(_vk)) window.ACM._vanillaPlatformIds.push(_vk);
    }

    // ── LICENCE PRICES (vanilla and mod platforms, 2026-10-11) ──────────────
    // licence = 49,368 × mean market × baseTL^0.55 × e^(0.028 × year) × ramp
    // × late, rounded to 500, floor 500. ramp = 0.5 in year 0 rising linearly
    // to 1.0 in year 12, so the early eras stay cheap; late = 1.0 until year 15
    // rising linearly to 1.15 in year 30, which offsets the platform partners'
    // licence discounts (partners.js) late in a game. Replaces the mod's
    // unitsSold² × 45,000 (which priced only by size, so a small early
    // platform and a large late one ended far apart from vanilla's table)
    // and the hand table in vanillaOverrides. Fitted against vanilla's own
    // prices; the full list is _docs/licence-prices-2026-10-11.md.
    //
    // Mean market = the platform's average market value per week from its
    // launch (or the start of the game) to its retirement (or 36/1/1),
    // computed on the 30-year calendar with the 48-week prologue, so a
    // platform costs the same at every game length. The curve is vanilla's
    // getMarketSizeForWeek without the 5e6 factor. The tech level is the
    // launch model's (ACM.getPlatformBaseTechLevel, platformUpgrades.js): a
    // model switch raises the tech, not the licence.
    //
    // Scope as before: vanilla platforms plus GUID-id platforms (the mod's
    // and other mods' platforms; rebalanceModCosts priced the same set).
    // Player-built consoles and multiplayer copies have their own prices.
    // PC stays free (vanilla licenses a 0-price platform on release), and so
    // does the G64 in Vanilla only, where both ship at 0/1/1.
    var _LIC_SCALE = 49368, _LIC_TL_EXP = 0.55, _LIC_YEAR_GROWTH = 0.028;
    var _LIC_RAMP_START = 0.5, _LIC_RAMP_YEARS = 12;
    var _LIC_LATE_FROM = 15, _LIC_LATE_YEARS = 15, _LIC_LATE_MAX = 0.15;

    // Raw week of a date on the 30-year calendar with the prologue: every
    // date, year 0 included, is (y - 1) * 48 + (m - 1) * 4 + (w - 1) + 48.
    var _licWeek = function (d) {
        var a = String(d).split("/");
        return (+a[0] - 1) * 48 + (+a[1] - 1) * 4 + (+a[2] - 1) + 48;
    };
    var _LIC_END = _licWeek("36/1/1");

    var _licMarketAt = function (p, W, pub, ret, kps) {
        if (W < pub) return 0;
        var m = W - pub, l = p.startAmount, g = p.unitsSold, n = ret - pub, q, kw;
        if (kps) {
            var k = pub;
            n = ret;
            for (q = 0; q < kps.length; q++) {
                kw = kps[q].w;
                if (W >= kw) { m = W - kw; l = kps[q].amount; k = kw; }
            }
            for (q = kps.length - 1; q >= 0; q--) {
                kw = kps[q].w;
                if (W <= kw) { n = kw; g = kps[q].amount; }
            }
            n -= k;
        }
        if (n === 0) return l;
        if (m > n) m = n;
        return m / n * (g - l) + l;
    };

    var _licMeanMarket = function (p) {
        var kp = p.marketKeyPoints && p.marketKeyPoints.length ? p.marketKeyPoints : null;
        var key = p.published + "|" + p.platformRetireDate + "|" + p.startAmount + "|" + p.unitsSold;
        var kps = null, q;
        if (kp) {
            kps = [];
            for (q = 0; q < kp.length; q++) {
                key += "|" + kp[q].date + ":" + kp[q].amount;
                kps.push({ w: _licWeek(kp[q].date), amount: kp[q].amount });
            }
        }
        if (p._acLicKey === key) return p._acLicMean;
        var pub = _licWeek(p.published), ret = _licWeek(p.platformRetireDate);
        var from = Math.max(0, pub), to = Math.min(ret, _LIC_END), sum = 0, n = 0;
        for (var W = from; W < to; W++) { sum += _licMarketAt(p, W, pub, ret, kps); n++; }
        p._acLicKey = key;
        p._acLicMean = n ? sum / n : 0;
        return p._acLicMean;
    };

    var _licenceApplies = function (p) {
        if (!p || !p.id || p.isCustom || p.acPeerOwner || p.id === "PC") return false;
        if (vanillaOverrides.hasOwnProperty(p.id)) return true;
        return p.id.length >= 30 && p.id.indexOf("-") >= 0;
    };

    var licenceFor = function (p) {
        var tl = (window.ACM && typeof window.ACM.getPlatformBaseTechLevel === "function")
            ? window.ACM.getPlatformBaseTechLevel(p) : p.techLevel;
        tl = tl || 1;
        var year = +String(p.published).split("/")[0] || 0;
        var ramp = Math.min(1, _LIC_RAMP_START + (1 - _LIC_RAMP_START) * Math.max(0, year) / _LIC_RAMP_YEARS);
        var late = 1 + _LIC_LATE_MAX * Math.min(1, Math.max(0, year - _LIC_LATE_FROM) / _LIC_LATE_YEARS);
        var v = _LIC_SCALE * _licMeanMarket(p) * Math.pow(tl, _LIC_TL_EXP) * Math.exp(_LIC_YEAR_GROWTH * year) * ramp * late;
        return Math.max(500, Math.round(v / 500) * 500);
    };

    // Runs after every pass that rewrites dates or curves: overrideVanilla,
    // rebalanceModCosts and the family guard (which moves an original's
    // retirement with the pool). The mean is cached per curve, so repeat
    // passes cost one key string per platform.
    var applyPlatformLicences = function () {
        if (typeof Platforms === "undefined" || !Platforms.allPlatforms) return;
        var vo = window.ACM && typeof window.ACM.isVanillaOnly === "function" && window.ACM.isVanillaOnly();
        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var p = Platforms.allPlatforms[i];
            if (!_licenceApplies(p)) continue;
            try {
                p.licencePrize = (p.id === "G64" && vo) ? 0 : licenceFor(p);
            } catch (e) {}
        }
    };
    window.ACM.licenceFor = licenceFor;
    window.ACM.applyPlatformLicences = applyPlatformLicences;

    var overrideVanilla = function () {
        if (typeof Platforms !== 'undefined' && Platforms.allPlatforms) {
            for (var i = 0; i < Platforms.allPlatforms.length; i++) {
                var p = Platforms.allPlatforms[i];
                if (!p) continue;
                var originalId = p.id;

                // Apply individual vanilla overrides from vanillaOverrides map
                if (!p.isCustom && vanillaOverrides[originalId]) {
                    var customData = vanillaOverrides[originalId];

                    // Real name overrides (replaces parody names with real-world names)
                    if (typeof customData.displayName !== 'undefined') p.name = customData.displayName;
                    if (typeof customData.realCompany !== 'undefined') p.company = customData.realCompany;

                    if (typeof customData.startAmount !== 'undefined') p.startAmount = customData.startAmount;
                    if (typeof customData.unitsSold !== 'undefined') p.unitsSold = customData.unitsSold;
                    if (typeof customData.published !== 'undefined') p.published = customData.published;
                    if (typeof customData.retire !== 'undefined') p.platformRetireDate = customData.retire;

                    // Vanilla-only mode: PC and G64 ship from the start of the
                    // game (published "0/1/1", the prologue start) as in vanilla
                    // GDT, instead of the mod's "8/3/4" PC gating and the C64's
                    // real launch. Without this, a vanilla-only run would have no
                    // platform at all during the prologue and no PC until year 8,
                    // which breaks the vanilla play pattern players expect.
                    // Otherwise the G64 launches on 1/5/4 (Aug 1982): vanilla put
                    // it on 1/1/1 because the game started there; with the
                    // prologue it gets its own release like every other platform.
                    // Saves without the prologue keep vanilla's 1/1/1: their G64
                    // has been in the company arrays since week 0, and a later
                    // date would make vanilla's release loop add it a second time
                    // in a save sitting between 1/1/1 and 1/5/4.
                    // Re-applies on every overrideVanilla() pass (load,
                    // saves.newGame, saves.loading, saves.loaded) so the value
                    // stays in sync with the active platformSet flag.
                    if (originalId === "PC" || originalId === "G64") {
                        var _vo = window.ACM && window.ACM.isVanillaOnly && window.ACM.isVanillaOnly();
                        var _pro = window.ACM && window.ACM.getPrologueWeeks && window.ACM.getPrologueWeeks();
                        if (originalId === "PC") p.published = _vo ? "0/1/1" : "8/3/4";
                        else p.published = _vo ? "0/1/1" : (_pro ? "1/5/4" : "1/1/1");
                    }
                    if (typeof customData.genreWeightings !== 'undefined') p.genreWeightings = customData.genreWeightings;
                    if (typeof customData.audienceWeightings !== 'undefined') p.audienceWeightings = customData.audienceWeightings;
                    if (typeof customData.techLevel !== 'undefined') p.techLevel = customData.techLevel;
                    // Development cost from the override table (never copied
                    // before 2026-09-07). The PC's is owned by _pcCostEras
                    // below. Licences come from applyPlatformLicences at the
                    // end of this pass; the table's licencePrize values are
                    // no longer read.
                    if (typeof customData.developmentCosts !== 'undefined' && originalId !== "PC") p.developmentCosts = customData.developmentCosts;
                    if (typeof customData.iconUri !== 'undefined') p.iconUri = customData.iconUri;
                    if (typeof customData.imageUriDates !== 'undefined') p.imageUriDates = customData.imageUriDates;

                    // If unitsSold is overridden, replace vanilla's hardcoded marketKeyPoints (PC is special-cased below)
                    if (typeof customData.unitsSold !== 'undefined' && p.marketKeyPoints) {
                        if (originalId === "PC") {
                            // PC has a custom curve — grows slowly to its max share over the
                            // full game timeline. KeyPoints before PC's release (8/3/4) are
                            // stripped to keep the curve clean.
                            p.marketKeyPoints = [
                                { date: "9/3/1", amount: 0.82 },   // early 90s: DOS golden age
                                { date: "13/2/1", amount: 1.15 },   // mid 90s: Windows 95 boom
                                { date: "17/4/1", amount: 1.85 },   // late 90s: Half-Life/StarCraft era
                                { date: "21/2/1", amount: 2.5 },   // mid 2000s: WoW/Steam era
                                { date: "25/1/1", amount: 3.9 },   // early 2010s: Steam dominant
                                { date: "27/1/1", amount: 4.85 },   // PS5 era: PC dominant
                                { date: "29/6/1", amount: 5.9 },   // 2023: approaching cap
                                { date: "30/4/1", amount: 5.947 },  // RAM crisis start
                                { date: "31/11/3", amount: 5.967 }, // RAM crisis: 20% of normal growth
                                { date: "32/12/4", amount: 6.08 }  // 2029: 95% of unitsSold (post-crisis)
                            ];
                        } else if (customData.marketKeyPoints) {
                            // Custom keyPoints defined in vanillaOverrides - use them directly
                            p.marketKeyPoints = customData.marketKeyPoints;
                        } else {
                            for (var k = 0; k < p.marketKeyPoints.length; k++) {
                                p.marketKeyPoints[k].amount = customData.unitsSold;
                            }
                        }
                    }
                    // Platform had no keypoints at all but custom ones are supplied
                    if (customData.marketKeyPoints && !p.marketKeyPoints) {
                        p.marketKeyPoints = customData.marketKeyPoints;
                    }
                }

                // (End of Vanilla Override Loop)
            }
        }
        // overrideVanilla re-applies retire on every pass, so the family guard
        // (defined in the Platform Set IIFE further down) runs after it as well.
        if (window.ACM && typeof window.ACM.applyFamilyGuard === "function") window.ACM.applyFamilyGuard();
        applyPlatformLicences();
        // The base values written above must be replayed by the model
        // upgrades (platformUpgrades.js), whose weekly early-out only checks
        // its stamps, not the values (audit 2026-09-07: an iPhone reload lost
        // its upgraded weightings until the next due date).
        if (window.ACM && typeof window.ACM.reapplyPlatformUpgrades === "function") window.ACM.reapplyPlatformUpgrades();
    };

    // Run once on load.
    overrideVanilla();

    // Re-run on save events so overrides apply across newGame and loading.
    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.saves.newGame, function () {
            overrideVanilla();
            // Starting cash 90K instead of vanilla's 70K: with the cheaper
            // starter options (engineDesign.js) and the garage rent before Mom
            // raises it (finance.js), a first game with every option on the
            // dearest year-0 platform still ends above zero.
            var c = GameManager.company;
            if (c && c.cash === 70000) c.cash = 90000;
        });
        GDT.on(GDT.eventKeys.saves.loading, function () { overrideVanilla(); });
        // saves.loading still runs against the PREVIOUS company, so the
        // PC.published branch above (vanilla-only "0/1/1" vs "8/3/4") was
        // decided by the old save's platform set: a vanilla save opened
        // after an All-Platforms save got the wrong PC date until the next
        // pass. saves.loaded fires after Company.load AND after the
        // platform-set filter has been re-applied for the target save, so
        // re-running here settles the date against the correct mode. The
        // dates themselves are unchanged; only when they are decided moved.
        if (GDT.eventKeys.saves.loaded) {
            GDT.on(GDT.eventKeys.saves.loaded, function () { overrideVanilla(); });
        }
    }

    // Expose so Platform Set (closeNewGameView patch further down) can
    // re-run the override after writing the acPlatformSet flag — without
    // this PC.published stays at "8/3/4" from the load-time pass even
    // though the player committed to a vanilla-only run.
    window.ACM.runOverrideVanilla = overrideVanilla;



    // ── DYNAMIC DEV COST (applies ONLY to mod consoles, not vanilla) ─────────
    // DevCost: unitsSold × 22,000 + techBase (linear with sales + tech
    // baseline). Licences for the same platforms come from
    // applyPlatformLicences above (until 2026-10-11 this pass also set
    // licence = unitsSold² × 45,000).
    //
    // See CLAUDE.md, section Ekonomisystem.
    // ─────────────────────────────────────────────────────────────────────────
    // Index = techLevel. TL8 is reserved for future platforms (rnd.js 3D Graphics V8).
    var _techBaseCosts = [0, 2000, 5000, 12000, 25000, 40000, 65000, 100000, 150000];

    var rebalanceModCosts = function () {
        if (typeof Platforms === 'undefined' || !Platforms.allPlatforms) return;
        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var p = Platforms.allPlatforms[i];
            if (!p) continue;
            // Only mod consoles have UUID-format IDs (8-4-4-4-12 hex)
            if (!p.id || p.id.length < 30 || p.id.indexOf("-") < 0) continue;

            var u = p.unitsSold || 0.01;
            var tech = p.techLevel || 1;
            var tb = _techBaseCosts[tech] || _techBaseCosts[1];

            p.developmentCosts = Math.max(500, Math.round((u * 22000 + tb) / 500) * 500);
        }
        applyPlatformLicences();
        // Same replay as at the end of overrideVanilla: a model upgrade that
        // raised a custom platform's dev cost (Thumby Color) was reset here on
        // load and not replayed until its next due date.
        if (window.ACM && typeof window.ACM.reapplyPlatformUpgrades === "function") window.ACM.reapplyPlatformUpgrades();
    };

    rebalanceModCosts();
    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.saves.newGame, function () { rebalanceModCosts(); });
        GDT.on(GDT.eventKeys.saves.loading, function () { rebalanceModCosts(); });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // PC DYNAMIC DEVELOPMENT COSTS
    // The PC dev cost scales with each image era (vanilla imageDates).
    // Era 1 (0/1/1):  4K, Early 8-bit home computers (Vanilla only)
    // Era 2 (4/9/1):  25K, 16-bit / early Windows era
    // Era 3 (16/3/1): 55K, Modern PC gaming era
    // Era 4 (23/4/5): 135K, AAA PC development (the picture switches on 23/4/5;
    // the cost moved from 23/4/4 to switch with it on 2026-10-12)
    // Raised on 2026-10-12 (were 11K/29K/54K) to roughly 30-40% of the
    // consoles of the same era (PlayStation 75K, PS2 140K, PS4 380K): PC has
    // no devkit or certification, but the work per game is not a tenth of a
    // console's. At a tenth, adding PC to any game cost almost nothing, and
    // PC was on half of all games from year 22 with 8-10% of the market.
    // ─────────────────────────────────────────────────────────────────────────
    var _pcCostEras = [
        { date: "23/4/5", cost: 135000 },
        { date: "16/3/1", cost: 55000 },
        { date: "4/9/1", cost: 25000 },
        { date: "0/1/1", cost: 4000 }
    ];

    var updatePcDevCost = function () {
        if (typeof Platforms === 'undefined' || !Platforms.allPlatforms) return;
        if (typeof GameManager === 'undefined' || !GameManager.company) return;
        var currentWeek = GameManager.company.currentWeek;
        var pc = null;
        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var _pp = Platforms.allPlatforms[i];
            if (_pp && _pp.id === "PC") { pc = _pp; break; }
        }
        if (!pc) return;
        pc.developmentCosts = pcDevCostAt(currentWeek);
    };
    // PC development cost at a week; the "New model" tooltip in
    // platformUpgrades.js reads it for the PC's eras.
    var pcDevCostAt = function (week) {
        for (var j = 0; j < _pcCostEras.length; j++) {
            if (week >= General.getWeekFromDateString(_pcCostEras[j].date)) return _pcCostEras[j].cost;
        }
        return 4000;
    };
    window.ACM = window.ACM || {};
    window.ACM.getPcDevCostAt = pcDevCostAt;

    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, updatePcDevCost);
        GDT.on(GDT.eventKeys.saves.newGame, updatePcDevCost);
        GDT.on(GDT.eventKeys.saves.loading, updatePcDevCost);
        // saves.loading reads the PREVIOUS company's currentWeek, so
        // switching between a late and an early save priced PC by the wrong
        // era until the next weekly tick (54K in year 1, or 4K late).
        // saves.loaded runs against the target save's own week. The cost
        // curve and every amount above are unchanged.
        if (GDT.eventKeys.saves.loaded) {
            GDT.on(GDT.eventKeys.saves.loaded, updatePcDevCost);
        }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // GAME SIZE RESTRICTION: Medium-max for handhelds, toys & mini consoles
    // Patches Platforms.doesPlatformSupportGameSize to block large/AAA games
    // on 45 mod consoles (portables, kids toys, micro devices, retro minis).
    // Vanilla already blocks: Gameling, Vena Gear, grPhone, PPS, GS.
    //
    // Value semantics:
    //   true      — blocked for the platform's whole life.
    //   "Y/M/W"   — blocked UNTIL that week, then explicitly allowed. For a
    //               model switch that lifts the cap (pair with the
    //               platformUpgrades/imageUriDates date). The explicit allow
    //               also overrides vanilla's own built-in block, so a dated
    //               entry can unlock vanilla-blocked platforms (grPhone
    //               etc.) too.
    // ─────────────────────────────────────────────────────────────────────────
    var _mediumMaxConsoles = {
        // Handhelds (20)
        "987206ce-953f-4ac8-b67c-3788c5ede5a0": true, // Game & Watch
        "1e228c8f-50fc-4492-b62a-f8c2c1bbca51": true, // Epoch Game Pocket Computer
        "584d92f2-572a-485d-8e02-7e1a2ad03153": true, // Palmtex PVS
        "b2e70a4a-bea7-46e5-ba7a-ec594ed12695": true, // 3D Gamate
        "5a72e526-edaa-4b66-a046-d00906d8c99f": true, // Lynx
        "780adb1b-4de5-4bc8-9bc5-64a423e2083f": true, // Watara Supervision
        "f6399a17-e5e3-4740-af1c-0a0e96399816": true, // TurboExpress
        "8b71665b-8135-4056-a2e7-0e09a2eadc39": true, // Genesis Nomad
        "b7c3e291-4f8a-4d12-a5e6-1c9d0f3b7a82": true, // Game Boy Color
        "a9baef50-b0e5-47ad-a909-4bc6a1d9d9cb": true, // WonderSwan
        "c02403fb-3adf-479d-ac75-96f90bbf7d78": true, // WonderSwan Color (SwanCrystal is its model change)
        "9e7d8b38-73de-46d0-abbe-9ace0a2ac507": true, // Neo Geo Pocket
        "4a339950-5615-4046-ac20-a583d16dcf83": true, // Neo Geo Pocket Color
        "f6560638-bc90-4ce0-9fe4-3896b0709e15": true, // game.com
        "ed492b80-97c4-4d3b-9bc1-2e515c21dd79": true, // GP32
        "9ca1a66c-17db-4084-bf4e-01ca75884f20": true, // N-Gage
        "81eda46b-d3e7-47e3-a9e3-b733d5af1213": true, // Game Boy Advance
        "6333f408-0727-4a26-928d-c5fe9c1b4e53": true, // Game Boy Advance SP
        "ff29fd81-e1f2-4eca-a27f-7eaa804c8600": true, // Nintendo DSi
        // Kids/Toy Consoles (12)
        "a7a48a71-ed4f-47c2-bd2e-c5966b1e6ce9": true, // Children's Discovery System
        "ef5f5797-39d3-4046-a6b6-dc63950fe5e1": true, // VTech Socrates
        "d9e43152-71c1-4b13-81ef-e794dc2a3c75": true, // Sega Pico
        "577f84dc-c961-4a94-9b93-afc912056975": true, // V.Smile
        "020efeeb-5f19-4a38-8a94-d530062508db": true, // V.Smile Baby
        "06309cc0-0295-4c4d-956a-30ea917111ab": true, // Advanced Pico Beena
        "b5d7e8f1-c4a9-4e2b-d9f6-a7c3e1b5d8f2": true, // Leapster
        "6c968af2-d547-41e9-ab6e-fa5e06f8ecc0": true, // Leapster Explorer
        "469f11cc-c3dc-4ebf-8133-85af76eff2c9": true, // Didj
        "455c2061-51e0-4a59-86f2-8aa2d4d5bf40": true, // MobiGo
        "70cf14ec-40e7-4828-93de-9a779e6f0bb1": true, // iXL
        "54fb4b05-32cf-4c66-b251-a776b3a1d007": true, // Nex Playground (short camera party games)
        // Micro/Mini Devices (9)
        "e501a3cf-e837-4d6f-997e-11ec2b01267b": true, // Pokémon mini
        "b9c0d16b-1662-43bb-8a7e-ccac4edb2905": true, // GameKing
        "cef12428-aff7-4a32-8880-8066c93f22ed": true, // Cybiko
        "a0e6b7ff-ba11-4d2d-afe5-545a59e477e7": true, // Playdate
        "86ae97a0-58aa-4ad4-b24e-7da4766a2772": true, // Thumby
        "a208c708-1fdc-4450-ac97-71aca34cd00f": true, // Arduboy
        "c27b154b-9a56-4528-bec5-340d9208036a": true, // R-Zone
        "f440bcb9-6830-42b6-b9de-4eb03dfa4dfb": true, // Monon Color
        "6e28c3d0-f8ae-412e-acc7-2562fbdba4b5": true, // GCW Zero
        // Retro cartridge handheld (the fixed-library minis are events, retroCompilations.js)
        "615c65ca-403f-4359-84bf-dfe5175ccf54": true, // Evercade Series

        // Dated unlocks (blocked until the week, then explicitly allowed)
        "grPhone": "29/4/1",  // iPhone: vanilla-blocked; A17 Pro's native AAA console ports lift the cap at the 15 Pro switch
        "grPad": "29/5/2",    // iPad: the AAA ports reach iPad with the M-series generation
        "mPad": "23/12/3",    // Surface: Pro 3 is a full x86 PC; deliberately earlier unlock than the phones
        // Android (custom platform, no vanilla block): the entry INTRODUCES a
        // medium cap until the Galaxy S24 Ultra / Snapdragon 8 Gen 3 step in
        // platformUpgrades.js (same week); without it Android could ship
        // Large games from 2008.
        "8e2a91d4-7c63-4f15-a3b8-9e6d2f8b4051": "29/6/1",
        // Windows Phone: the platform ended in 2017, years before native AAA
        // ports reached phones, so the medium cap never lifts.
        "a4ca3676-f9db-4f8f-bbe4-395f4726764e": true,
        // Java ME Phones: keypad feature phones, small JAR games only.
        "d537b560-a342-4e5d-9de3-b0b360b19462": true
    };

    // Wrap vanilla's doesPlatformSupportGameSize to include mod consoles.
    // A platform from another mod can carry the same value in an
    // acMediumMax field (MODDING.txt); the map wins for the mod's own.
    ACM.patch(Platforms, "doesPlatformSupportGameSize", function (original, platform, gameSize) {
        if (gameSize === "small" || gameSize === "medium") return true;
        if (platform && platform.id) {
            var sizeLock = _mediumMaxConsoles.hasOwnProperty(platform.id) ? _mediumMaxConsoles[platform.id] : platform.acMediumMax;
            if (sizeLock === true) return false;
            if (typeof sizeLock === "string") {
                // Dated entry: blocked until the week, explicitly allowed
                // after (see value semantics above the map).
                try {
                    if (GameManager.company.currentWeek < General.getWeekFromDateString(sizeLock)) return false;
                    return true;
                } catch (e) { return false; }
            }
        }
        return original(platform, gameSize);
    }, "gameSizeSupport");

    // ─────────────────────────────────────────────────────────────────────────
    // TIME-BASED PLATFORM IMAGE SWITCHING (imageUriDates)
    // Patches Platforms.getPlatformImage to support a custom array on any
    // platform object: imageUriDates: [{ date: "Y/M/W", uri: "path" }, ...]
    //
    // Entries must be in ascending date order.
    // The last entry whose date <= currentWeek is returned.
    // If none match (or imageUriDates not set), falls through to vanilla logic.
    //
    // The platform must keep iconUri pointing to the FIRST/default image,
    // since the mod API requires iconUri to be present for validation.
    // imageUriDates only fires AFTER the specified transition dates.
    // ─────────────────────────────────────────────────────────────────────────
    ACM.patch(Platforms, "getPlatformImage", function (original, platform, currentWeek) {
        if (platform && platform.imageUriDates && currentWeek !== undefined && currentWeek !== null) {
            var best = null;
            for (var i = 0; i < platform.imageUriDates.length; i++) {
                var entry = platform.imageUriDates[i];
                if (General.getWeekFromDateString(entry.date) <= currentWeek) {
                    best = entry.uri;
                }
            }
            if (best !== null) return best;
        }
        return original(platform, currentWeek);
    }, "platformImage");

    // The picture the platform picker shows for a platform this week: the
    // current model (imageUriDates) before the launch picture in iconUri, so
    // a notice about a platform that has changed model shows the same
    // hardware as the picker.
    window.ACM.platformImageNow = function (platform, week) {
        if (!platform) return null;
        var img = null;
        try {
            if (week === undefined || week === null) week = GameManager.company ? GameManager.company.currentWeek : undefined;
            img = Platforms.getPlatformImage(platform, week);
        } catch (e) { }
        return img || platform.iconUri || platform.iconUrl || null;
    };

    // Vanilla's news stories carry a fixed picture of the platform they are
    // about (./images/platforms/G64.png, superb/GameSphere.png and the like),
    // while the picker shows the mod's picture or a later model (the C64C
    // from 2/11/2). A picture named after a vanilla platform id, or one of
    // its "-N" picture variants, is swapped for the picture the picker shows
    // that week; any other picture stays.
    var _VANILLA_PLATFORM_IMG = /^\.?\/?images\/platforms\/(?:superb\/)?([^\/]+?)(?:-\d+)?\.png$/i;
    var _pickerPicture = function (img) {
        if (typeof img !== "string") return img;
        var m = _VANILLA_PLATFORM_IMG.exec(img);
        if (!m) return img;
        try {
            var key = m[1].toLowerCase(), all = Platforms.allPlatforms || [];
            for (var i = 0; i < all.length; i++) {
                var p = all[i];
                if (p && !p.isCustom && typeof p.id === "string" && p.id.toLowerCase() === key) {
                    return ACM.platformImageNow(p) || img;
                }
            }
        } catch (e) { }
        return img;
    };
    window.ACM.matchPickerPictures = function (n) {
        if (!n) return;
        try {
            var fields = ["image", "previewImage"];
            for (var f = 0; f < fields.length; f++) {
                var v = n[fields[f]];
                if (!v) continue;
                if (typeof v === "string") n[fields[f]] = _pickerPicture(v);
                else if (v.length) for (var k = 0; k < v.length; k++) v[k] = _pickerPicture(v[k]);
            }
        } catch (e) { }
    };

    // ─────────────────────────────────────────────────────────────────────────
    // PARODY NAME REPLACEMENT IN VANILLA MEDIA EVENTS
    // Modifies Media.allScheduledStories & Media.TriggerNotifications at
    // load time, replacing all parody company/console names with real ones.
    // Replacements happen at the source data instead of intercepting at display
    // time, so all downstream consumers see the corrected text.
    // ─────────────────────────────────────────────────────────────────────────
    // ─────────────────────────────────────────────────────────────────────────
    // NOTIFICATION HOOK
    // Patches UI.showNotifications to:
    //   1. Replace release notifications with custom text (releaseDescriptions.js)
    //   2. Replace retire notifications with custom text + console image (retireDescriptions.js)
    //   3. Filter out "In two months X will be taken off the market!" warnings
    // ─────────────────────────────────────────────────────────────────────────

    // NOTE: notification popup image sizing/centering is deliberately left
    // to vanilla/TAG. Several attempts to restyle the image panel (height
    // caps, flex centering, absolute centering, JS contain-fit) fought the
    // vanilla/TAG cascade and produced worse results than stock.
    var _notificationPatchApplied = false;

    // Cached sorted key arrays for description matching.
    // Sorted longest first so "PlayStation 2" is tested before "PlayStation", etc.
    // Without this, the fallback substring match in showNotifications iterates in
    // object insertion order and matches the shorter key first (the PlayStation
    // description appeared on the PlayStation 2 release).
    var _sortedReleaseKeys = null;
    var _sortedRetireKeys = null;
    var _getSortedKeys = function (obj) {
        var keys = [];
        for (var k in obj) {
            if (!obj.hasOwnProperty(k) || k === "_end") continue;
            keys.push(k);
        }
        keys.sort(function (a, b) { return b.length - a.length; });
        return keys;
    };

    // A platform from another mod can bring its own release and retire
    // notices in acReleaseText and acRetireText fields on the object it
    // gives GDT.addPlatform (MODDING.txt). They join the tables by the
    // platform's name once every mod has loaded; the mod's own texts win.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            var all = (ACM._allPlatformsSnapshot && ACM._allPlatformsSnapshot.length) ? ACM._allPlatformsSnapshot : Platforms.allPlatforms;
            (all || []).forEach(function (p) {
                if (!p || typeof p.name !== "string" || !p.name) return;
                if (typeof p.acReleaseText === "string" && p.acReleaseText && typeof customReleaseDescriptions !== "undefined" &&
                    !customReleaseDescriptions.hasOwnProperty(p.name)) customReleaseDescriptions[p.name] = p.acReleaseText;
                if (typeof p.acRetireText === "string" && p.acRetireText && typeof customRetireDescriptions !== "undefined" &&
                    !customRetireDescriptions.hasOwnProperty(p.name)) customRetireDescriptions[p.name] = p.acRetireText;
            });
            _sortedReleaseKeys = null;
            _sortedRetireKeys = null;
        } catch (e) {}
    });

    // Cache of platforms sorted by name length descending. Required so
    // "PC-FX" / "PC Engine" / "Apple Macintosh PCXL" match before "PC"
    // in retire-notification image stamping. Rebuilt on each call since
    // Platforms.allPlatforms grows as platforms register.
    var _getSortedPlatforms = function () {
        try {
            var arr = (Platforms && Platforms.allPlatforms) ? Platforms.allPlatforms.slice() : [];
            arr.sort(function (a, b) {
                var la = (a && a.name) ? a.name.length : 0;
                var lb = (b && b.name) ? b.name.length : 0;
                return lb - la;
            });
            return arr;
        } catch (e) { return []; }
    };

    // Builds a name-matching regex with boundary assertions only where the
    // name starts/ends with a word character. A hard \b after a
    // non-word edge can never match ("Steam Machines (2015)" ends in ")",
    // and \b between ")" and a following space does not exist), which made
    // parenthesized names invisible to the fallback matchers.
    var _nameBoundaryRegex = function (name) {
        var escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        var lead = /\w/.test(name.charAt(0)) ? "\\b" : "";
        var trail = /\w/.test(name.charAt(name.length - 1)) ? "\\b" : "";
        return new RegExp(lead + escaped + trail, "i");
    };

    // The game writes its platform notices with .localize(), so in every
    // language but English the English phrases the matchers below look for
    // never appear: the mod's release and retire texts were skipped and the
    // game's own one-liner ("{0} ya no es soportado.") was shown, the retire
    // notice that counts the player's games stayed a sales report in the
    // message list, and the two-month warning was not removed. The game's
    // templates are matched in the current language as well; the patterns
    // are rebuilt when the language changes.
    var _NOTICE_TEMPLATES = {
        retire: [
            "{0} is no longer supported.",
            "{0} is no longer supported.\nYou've released {1} game for the platform and earned a total of {2}!",
            "{0} is no longer supported.\nYou've released {1} games for the platform and earned a total of {2}!"
        ],
        release: ["Today the new game platform {0} by {1} has been released."],
        warning: ["In two months the {0} will be taken off the market!"]
    };
    var _noticeRx = null, _noticeRxKey = null;
    var _templateRx = function (t) {
        var parts = t.split(/(\{\d\})/), src = "";
        for (var i = 0; i < parts.length; i++) {
            var part = parts[i];
            if (/^\{\d\}$/.test(part)) src += part === "{0}" ? "([\\s\\S]+?)" : "[\\s\\S]+?";
            else src += part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        }
        return new RegExp("^\\s*" + src + "\\s*$");
    };
    var _localNoticeRx = function () {
        var key;
        try { key = _NOTICE_TEMPLATES.retire[0].localize(); } catch (e) { return null; }
        if (_noticeRx && _noticeRxKey === key) return _noticeRx;
        var out = {};
        for (var kind in _NOTICE_TEMPLATES) {
            if (!_NOTICE_TEMPLATES.hasOwnProperty(kind)) continue;
            out[kind] = [];
            for (var i = 0; i < _NOTICE_TEMPLATES[kind].length; i++) {
                try {
                    var en = _NOTICE_TEMPLATES[kind][i], loc = en.localize();
                    out[kind].push(_templateRx(en));
                    if (loc && loc !== en) out[kind].push(_templateRx(loc));
                } catch (e) { }
            }
        }
        _noticeRx = out;
        _noticeRxKey = key;
        return out;
    };
    // The platform name in a game notice of `kind` (retire, release,
    // warning), in English or the current language, or null.
    var _gameNoticePlatform = function (text, kind) {
        if (!text || typeof text !== "string") return null;
        var rx = _localNoticeRx();
        var list = rx && rx[kind];
        if (!list) return null;
        for (var i = 0; i < list.length; i++) {
            var m = list[i].exec(text);
            if (m && m[1]) return m[1];
        }
        return null;
    };
    window.ACM.gameNoticePlatform = _gameNoticePlatform;

    // Find the platform a retire-notification refers to. Tries the game's
    // own retire notice in any language first, then the vanilla "their
    // game console X off the market" format (both exact matches). Falls
    // back to longest-first boundary regex match against all platform
    // names; longest-first ordering is what beats substring overlaps like
    // "PC" in "PC-FX".
    var _findRetirePlatform = function (text, header) {
        if (!text) return null;
        try {
            var named = _gameNoticePlatform(text, "retire");
            if (named) {
                var all = (Platforms && Platforms.allPlatforms) || [];
                for (var a = 0; a < all.length; a++) {
                    if (all[a] && all[a].name === named) return all[a];
                }
            }
        } catch (e) { }
        try {
            var m = text.match(/their game console\s+([^.\n]+?)\s+off the market/i);
            if (m && m[1]) {
                var exact = m[1].trim();
                var plats = (Platforms && Platforms.allPlatforms) || [];
                for (var i = 0; i < plats.length; i++) {
                    if (plats[i] && plats[i].name === exact) return plats[i];
                }
            }
        } catch (e) { }
        try {
            var combined = (text || "") + " " + (header || "");
            var sorted = _getSortedPlatforms();
            for (var j = 0; j < sorted.length; j++) {
                var p = sorted[j];
                if (!p || !p.name) continue;
                var rx = _nameBoundaryRegex(p.name);
                if (rx.test(combined)) return p;
            }
        } catch (e) { }
        return null;
    };

    // Global parody-to-real name mapping for ALL notification text.
    // Order: longer strings first to avoid partial matches (e.g. "Playsystem 2" before "Playsystem").
    var _parodyReplacements = [
        // Console names (longest first to prevent partial matches)
        ["Ninvento Game Sphere", "Nintendo GameCube"],
        ["Ninvento Swap", "Nintendo Switch"],
        ["Ninvento GS", "Nintendo DS"],
        ["Portable Playsystem", "PlayStation Portable"],
        ["Play System", "PlayStation"],    // early prototype name in vanilla story
        ["Playsystem 2", "PlayStation 2"],
        ["Playsystem 3", "PlayStation 3"],
        ["Playsystem 4", "PlayStation 4"],
        ["Playsystem 5", "PlayStation 5"],
        ["Playsystem", "PlayStation"],
        ["mBox Next", "Xbox Series X"],
        ["mBox One", "Xbox One"],
        ["mBox 360", "Xbox 360"],
        ["mBox", "Xbox"],
        ["Super TES", "SNES"],
        ["TES 64", "Nintendo 64"],
        ["TES", "NES"],
        ["Game Sphere", "GameCube"],
        ["gameSphere", "GameCube"],
        ["Vena Oasis", "Sega Genesis"],
        ["Oasis", "Genesis"],         // standalone "The Oasis" references in vanilla story text
        ["Vena Gear", "Game Gear"],
        ["DreamVast", "Dreamcast"],
        ["Master V", "Master System"],
        ["Govodore G64", "Commodore 64"],    // full name first so "Govodore" alone stays a company match
        ["G64", "Commodore 64"],             // standalone mentions in vanilla story text
        ["Gameling", "Game Boy"],
        ["Wuu", "Wii U"],    // "Wuu" is unique, no English word contains it
        ["Nuu", "Wii"],      // "Nuu" is unique, no false positive risk
        ["PPS", "PSP"],      // always uppercase, unique abbreviation
        ["OYA", "Ouya"],     // always uppercase with quotes in vanilla text
        ["grPhone", "iPhone"],
        ["grPad", "iPad"],
        ["mPad", "Surface"],
        // Game names
        ["Dinkey King", "Donkey Kong"],
        // Company names
        ["Ninvento", "Nintendo"],
        ["Mirconoft", "Microsoft"],
        ["Vonny", "Sony"],
        ["Govodore", "Commodore"],
        ["Grapple", "Apple"],
        ["KickIT", "Ouya Inc."],
        ["Vena", "Sega"]
    ];

    var _replaceParodyNames = function (text) {
        if (!text) return text;
        for (var i = 0; i < _parodyReplacements.length; i++) {
            var pair = _parodyReplacements[i];
            // Use split+join for global replacement (no regex needed)
            if (text.indexOf(pair[0]) !== -1) {
                text = text.split(pair[0]).join(pair[1]);
            }
        }
        return text;
    };

    // ─────────────────────────────────────────────────────────────────────────
    // MEDIA EVENT TEXT REPLACEMENT
    // Loops through Media.allScheduledStories and Media.TriggerNotifications
    // and replaces parody names directly in pre-built Notification objects,
    // or wraps getNotification() for lazy-built ones.
    // ─────────────────────────────────────────────────────────────────────────
    var _mediaEventsPatched = false;
    var _patchMediaEvents = function () {
        if (_mediaEventsPatched) return;
        if (typeof Media === "undefined" || !Media.allScheduledStories) return;
        _mediaEventsPatched = true;

        // Helper: process a single notification object
        var patchNotification = function (n) {
            if (!n) return;
            if (n.text) n.text = _replaceParodyNames(n.text);
            if (n.header) n.header = _replaceParodyNames(n.header);
        };

        // Helper: process an event, handles both pre-built and lazy notifications
        var patchEvent = function (evt) {
            if (!evt) return;
            // Pre-built notification (e.g. {notification: new Notification(...)})
            if (evt.notification) {
                patchNotification(evt.notification);
            }
            // Lazy notification via getNotification(), wrap the function
            if (typeof evt.getNotification === "function") {
                var originalGetNotif = evt.getNotification;
                evt.getNotification = function () {
                    var n = originalGetNotif.apply(this, arguments);
                    patchNotification(n);
                    return n;
                };
            }
        };

        // Process all scheduled stories (platform news, industry news, etc.)
        var stories = Media.allScheduledStories;
        if (stories && stories.length) {
            for (var i = 0; i < stories.length; i++) {
                patchEvent(stories[i]);
            }
            // Story dates adjusted to the mod's calendar. Only the scheduled
            // news stories move; platform dates are never touched here. `eta`
            // re-computes the "{0} is date referral" fragment that vanilla
            // formats against the OLD story date inside getNotification, so
            // the wording matches the new date (General.getETADescription is
            // vanilla's own helper).
            //  VonnyNinventoAnnouncement 1+2: vanilla schedules both Play System
            //   stories on 6/3/4 (Mar 1992); IRL they were a day apart at CES,
            //   June 1991. Moved to 5/11/1 and 5/11/2 (July 1991), between the
            //   SNES announcement (5/10/4) and its launch (5/12/4), one week
            //   apart so the betrayal lands as its own news beat.
            //  visorius: vanilla ships the VR-headset story at 25/9/2, nearly a
            //   year AFTER the mod's first real VR platform (HTC Vive, 24/10/1).
            //   Moved two months ahead of the Vive.
            //  riseOf64: the G64 launches on 1/5/4 (Aug 1982) with the prologue,
            //   so "steadily outselling competitors" at 1/6/3 would run three
            //   weeks after launch. Moved to 1/10/1.
            //  mboxOne / ps4 / mboxOnePs4: vanilla puts the Xbox One announcement
            //   in Sep 2013 and the DRM-reversal letter in Oct 2013, months
            //   after the mod's E3 event (22/9/2 = 10 Jun 2013). Moved to the
            //   real reveal (22/7/2 = 21 May 2013), the PS4 the week after (its
            //   text opens with "Just after Mirconoft"), and the letter to
            //   22/10/2 = 19 Jun 2013.
            //  oya: the crowd-funding story sat in Mar 2013; the Kickstarter ran
            //   in July 2012. Moved to 20/9/1. The Ouya platform still launches
            //   on 22/10/4.
            //  EndOFG64 / DreamVastDiscontinued are removed: the mod's Commodore
            //   liquidation (7/3/4) and Sega exit (11/9/2) events plus the
            //   platforms' retire texts cover both, and the vanilla stories
            //   fired years off the mod's retire dates (G64 4/6/2 vs 7/3/3,
            //   Dreamcast 12/7/3 vs 11/10/1).
            var STORY_MOVES = {
                "VonnyNinventoAnnouncement1": { date: "5/11/1" },
                "VonnyNinventoAnnouncement2": { date: "5/11/2" },
                "visorius": { date: "24/8/1" },
                "riseOf64": { date: "1/10/1" },
                "mboxOne": { date: "22/7/2", eta: ["23/4/4", "23/8/4"] },
                "ps4": { date: "22/7/3", eta: ["23/5/1", "23/10/4"] },
                "mboxOnePs4": { date: "22/10/2" },
                "oya": { date: "20/9/1", eta: ["22/1/4", "22/10/4"] }
            };
            var STORY_REMOVALS = { "EndOFG64": true, "DreamVastDiscontinued": true };
            var fixEta = function (story, move) {
                if (!move.eta || typeof story.getNotification !== "function") return;
                var inner = story.getNotification;
                story.getNotification = function () {
                    var n = inner.apply(this, arguments);
                    try {
                        if (n && n.text && typeof General !== "undefined" && typeof General.getETADescription === "function") {
                            var oldFrag = General.getETADescription(move.eta[0], move.eta[1]);
                            var newFrag = General.getETADescription(move.date, move.eta[1]);
                            if (oldFrag && newFrag && oldFrag !== newFrag && n.text.indexOf(oldFrag) !== -1) {
                                n.text = n.text.split(oldFrag).join(newFrag);
                            }
                        }
                    } catch (e) {}
                    return n;
                };
            };
            for (var k = stories.length - 1; k >= 0; k--) {
                var st = stories[k];
                if (!st || !st.id) continue;
                if (STORY_REMOVALS[st.id]) { stories.splice(k, 1); continue; }
                var mv = STORY_MOVES[st.id];
                if (mv) {
                    st.date = mv.date;
                    fixEta(st, mv);
                }
            }
        }

        if (Media.TriggerNotifications && Media.TriggerNotifications.length) {
            for (var j = 0; j < Media.TriggerNotifications.length; j++) {
                patchEvent(Media.TriggerNotifications[j]);
            }
        }
    };

    // Run immediately and poll until Media is available
    _patchMediaEvents();
    var _mediaRetryInterval = setInterval(function () {
        if (_mediaEventsPatched) {
            clearInterval(_mediaRetryInterval);
            return;
        }
        _patchMediaEvents();
    }, 100);

    // A release or closing text a player wrote in the Mod Maker keeps its
    // words: the header is translated here, and the passes that rewrite the
    // game's own news leave the notice alone.
    var _playersWords = function (n) {
        try { n.header = ACM.localizeHeader(n.header); } catch (e) { }
        n.acMaker = true;
    };

    var _patchShowNotifications = function () {
        if (_notificationPatchApplied) return;
        if (typeof UI === "undefined" || !UI.showNotifications || !UI._showNotification || !UI.showModalContent) return;
        _notificationPatchApplied = true;

        // Notification-title readability fix. GDT sizes a notification title
        // in two passes: a private do-while sizer inside _showNotification,
        // then UI.maxFont inside the simplemodal onOpen. maxFont shrinks a
        // long header (long platform names) down to as little as 4pt to fit
        // one line, and it runs b.empty().append("<span>...") — the text ends
        // up inside a fresh inner <span> carrying its own inline font-size.
        // A font-size set on the .windowTitle parent does not override that
        // child span's own font-size, which is why a parent-only fix had no
        // visible effect. The size is forced on the span itself with priority
        // "important", and the title is allowed to wrap and grow vertically
        // so a readable 22px name is not clipped by the narrow window.
        function _fixNotificationTitle() {
            try {
                if (typeof $ === "undefined") return;
                var $t = $(".simplemodal-data .windowTitle");
                if (!$t.length) $t = $("#notificationContent .windowTitle");
                $t.each(function () {
                    var titleEl = this;
                    var spans = titleEl.getElementsByTagName("span");
                    var textEl = (spans && spans.length) ? spans[0] : titleEl;
                    var cs = window.getComputedStyle ? window.getComputedStyle(textEl) : null;
                    var px = parseFloat((cs && cs.fontSize) || $(textEl).css("font-size") || "0");
                    if (px && px < 22) {
                        textEl.style.setProperty("font-size", "22px", "important");
                        textEl.style.setProperty("white-space", "normal", "important");
                        titleEl.style.setProperty("white-space", "normal", "important");
                        titleEl.style.setProperty("line-height", "1.12", "important");
                        titleEl.style.setProperty("height", "auto", "important");
                        titleEl.style.setProperty("min-height", "0", "important");
                        titleEl.style.setProperty("overflow", "visible", "important");
                    }
                });
            } catch (e) {}
        }

        // ── Platform News digest ──
        // Vanilla shows one popup per platform release/retire. In a crowded
        // week (up to six, 1983 aftermath, 1989-1990, 2005-2006) the batch
        // in activeNotifications is folded into ONE Platform News popup with
        // an entry per platform: thumbnail, name, Released/Discontinued tag
        // and the mod's description. The entries live on the Notification as
        // `acDigest` (Notification.save is $.extend, so it persists with an
        // open popup) and the plain `text` is a one-line summary, which is
        // what the typewriter types and what any renderer without the list
        // would show. Only the popup path is touched: sidebar-routed notices
        // never reach activeNotifications. Off via the Platform News setting.
        var DIGEST_HEADER = "Platform News";
        var _acCurrentNotif = null;

        function _digestEnabled() {
            try {
                var s = GDT.getDataStore("allconsoles2026").settings;
                return !s || s["platform-digest"] !== false;
            } catch (e) { return true; }
        }

        function _platformByName(name) {
            try {
                var all = Platforms.allPlatforms;
                for (var i = 0; i < all.length; i++) {
                    if (all[i] && all[i].name === name) return all[i];
                }
            } catch (e) { }
            return null;
        }

        function _buildPlatformDigest(queue) {
            try {
                if (!queue || queue.length < 2 || !_digestEnabled()) return;
                var idx = [];
                for (var i = 0; i < queue.length; i++) {
                    var n = queue[i];
                    if (!n || !n._acPlatformNotice || n.acDigest) continue;
                    if (n.options && n.options.length > 1) continue;
                    idx.push(i);
                }
                if (idx.length < 2) return;
                var entries = [];
                var released = 0, retired = 0;
                for (var j = 0; j < idx.length; j++) {
                    var src = queue[idx[j]];
                    var info = src._acPlatformNotice;
                    var p = _platformByName(info.name);
                    entries.push({
                        kind: info.kind,
                        name: info.name,
                        company: (p && p.company) || "",
                        image: src.image || (p && p.iconUri) || null,
                        text: src.text || ""
                    });
                    if (info.kind === "release") released++; else retired++;
                }
                // No counts in the sentence: Polish and Russian need three
                // plural forms for them, and the list below shows every entry.
                var summary = (released && retired ? "New platforms are out and others leave the market this week."
                    : released ? "New platforms are out this week." : "Platforms leave the market this week.").localize();
                var digest = new Notification({
                    header: DIGEST_HEADER.localize(),
                    text: summary,
                    type: "PlatformNews",
                    image: null,
                    acDigest: entries
                });
                digest._acDescApplied = true;
                queue.splice(idx[0], 1, digest);
                for (var k = idx.length - 1; k >= 1; k--) queue.splice(idx[k], 1);
            } catch (e) { }
        }

        // Builds the entry list inside the popup's scroll area, next to the
        // summary line the typewriter fills. Runs from the showModalContent
        // patch, i.e. after vanilla cloned the template but BEFORE simplemodal
        // measures and centres the window, so the taller digest window is
        // centred correctly and picks up the UI scale like any dialog.
        function _renderPlatformDigest(n) {
            try {
                var entries = n.acDigest;
                if (!entries || !entries.length) return;
                var root = document.getElementById("notificationContent");
                if (!root) return;
                var area = root.querySelector(".notificationTextArea");
                if (!area || area.querySelector(".acDigestList")) return;
                var win = root.querySelector(".smallWindow");
                if (win) win.className += " acDigestWindow";
                var list = document.createElement("div");
                list.className = "acDigestList";
                for (var i = 0; i < entries.length; i++) {
                    var e = entries[i];
                    var row = document.createElement("div");
                    row.className = "acDigestRow";
                    var thumb = document.createElement("div");
                    thumb.className = "acDigestThumb";
                    if (e.image) {
                        var img = document.createElement("img");
                        img.src = e.image;
                        img.alt = "";
                        thumb.appendChild(img);
                    }
                    row.appendChild(thumb);
                    var body = document.createElement("div");
                    body.className = "acDigestBody";
                    var head = document.createElement("div");
                    head.className = "acDigestHead";
                    var name = document.createElement("span");
                    name.className = "acDigestName";
                    name.textContent = e.name;
                    head.appendChild(name);
                    var tag = document.createElement("span");
                    tag.className = "acDigestTag " + (e.kind === "release" ? "acDigestTagRelease" : "acDigestTagRetire");
                    // "Out now", not "Released": the mod's tables already use
                    // "Released" for a release-date column ("Date de sortie").
                    tag.textContent = (e.kind === "release" ? "Out now" : "Discontinued").localize();
                    head.appendChild(tag);
                    if (e.company) {
                        var co = document.createElement("span");
                        co.className = "acDigestCompany";
                        co.textContent = e.company;
                        head.appendChild(co);
                    }
                    body.appendChild(head);
                    var txt = document.createElement("div");
                    txt.className = "acDigestText";
                    txt.textContent = e.text;
                    body.appendChild(txt);
                    row.appendChild(body);
                    list.appendChild(row);
                }
                area.appendChild(list);
            } catch (e2) { }
        }

        // Sidebar-routed notices keep their parody names (they never pass
        // this patch); the News Archive (newsArchive.js) applies the same
        // replacement through this export.
        window.ACM.replaceParodyNames = _replaceParodyNames;

        // Notification headers are translated when they are shown, not where
        // they are made: one place covers every file's notices and the ones
        // already queued in a save. A fixed header is a key of its own; a
        // header built around a name matches one of the templates below and
        // keeps the name. Headers that are not keys stay as they are.
        var HEADER_TEMPLATES = [
            "We have a problem with {0}", "New console from {0}", "{0} back on sale", "{0} off the market",
            "{0} licenses your {1}", "{0} on your {1}", "Licence for the {0}", "{0} turned down your price",
            "{0} left the room", "{0} accepted your deal", "{0} cancelled the deal", "Published: {0}",
            "Publishing offer from {0}", "Not waiting for {0}", "{0} loaded an earlier save", "{0} has finished",
            "{0} is online", "{0} went offline", "{0} joined the room", "Year {0} in review", "{0} ships {1}",
            "Head-to-head: {0} wins", "Multiplayer room {0}", "{0}: exclusive delivered", "{0}: exclusive broken",
            "{0}: launch title delivered", "{0}: request delivered", "{0}: thank you", "{0}: promise kept",
            "{0}: promise broken", "{0}: exclusive deal ended", "{0}: promise lifted", "{0}: no launch title",
            "{0}: request not delivered", "{0}: licence invoiced", "{0} says goodbye", "Partner support for {0}",
            "{0} leans towards {1}", "{0} on stage", "{0} takes note", "{0} licenses {1}", "{0} pivots to {1}",
            "{0} scores big", "{0} hits {1} fans", "{0} winds down operations", "{0} abruptly shuts down",
            "{0} restructures under new ownership", "{0} files for bankruptcy", "Intel acquired from {0}",
            "Spy exposed at {0}", "Spy from {0} caught", "Press turns on {0}", "Smear campaign traced to {0}", "{0} acquires {1}",
            "{0} Released!", "{0} Discontinued", "Holiday Shopping Season {0}", "Year {0} Awards",
            "Golden Cartridge Awards, Years {0}-{1}", "{0} wants {1}", "{0} bids for {1}",
            "{0} loses its lead designer", "{0} struggles with the new hardware", "{0} masters the new hardware", "{0} is back",
            "{0} enters the industry", "{0} signs Dex Calloway", "{0} outbids you", "{0} keeps the star",
            "{0} leaves for {1}", "{0} learns from {1}", "{0} wants to license {1}", "Licence for {0}",
            "Acquisition of {0}", "{0} in four weeks", "{0} is over", "{0} flies off the shelves",
            "{0} Announced", "{0} Delayed", "{0} Is Out", "{0}: the rush is over", "In the shadow of {0}",
            "{0} offers a bet", "{0} took the bet", "{0} turned down the bet", "The bet with {0} is off",
            "{0} wins the bet", "{0} wins a bet against {1}", "{0} in the press", "{0} answers back", "{0} and {1} in the press"
        ];
        var _headerRes = null;
        var _escRe = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); };
        var _localizeHeader = function (h) {
            if (typeof h !== "string" || !h || h.charAt(0) === "{") return h;
            try {
                var direct = h.localize();
                if (direct !== h) return direct;
                if (!_headerRes) {
                    // Longest literal text first, so "{0} licenses your {1}"
                    // wins over "{0} licenses {1}".
                    _headerRes = HEADER_TEMPLATES.map(function (t) {
                        var parts = t.split(/\{\d\}/), order = (t.match(/\{\d\}/g) || []).map(function (p) { return +p.charAt(1); });
                        return { t: t, order: order, lit: parts.join("").length, re: new RegExp("^" + parts.map(_escRe).join("(.+?)") + "$") };
                    }).sort(function (a, b) { return b.lit - a.lit; });
                }
                for (var i = 0; i < _headerRes.length; i++) {
                    var e = _headerRes[i], m = e.re.exec(h);
                    if (!m) continue;
                    var loc = e.t.localize();
                    if (loc === e.t) return h;
                    var args = [];
                    for (var j = 0; j < e.order.length; j++) args[e.order[j]] = m[j + 1];
                    return loc.format.apply(loc, args);
                }
            } catch (eH) {}
            return h;
        };
        window.ACM.localizeHeader = _localizeHeader;
        // Vanilla offers every new notice to the sidebar first and shows it as
        // a popup later, so the same header passes here twice. It is always
        // translated from the English kept on the notice: a translated header
        // run through the templates again could match an English template
        // inside a game title or name. A header replaced since (the retire
        // matcher sets "X Discontinued") counts as new English.
        var _translateHeaderOf = function (n) {
            // A header that is not a string (a notice built by passing another
            // Notification to the constructor) is left for the game to handle.
            // A title from a mod made in the Mod Maker stays as the player wrote it.
            if (!n || !n.header || typeof n.header !== "string" || n.acMaker) return;
            if (typeof n._acHdrEn === "string" && n.header === n._acHdrOut) {
                n.header = n._acHdrOut = _localizeHeader(n._acHdrEn);
                return;
            }
            var en = _replaceParodyNames(n.header);
            n._acHdrEn = en;
            n.header = n._acHdrOut = _localizeHeader(en);
        };
        // The single button of a news or event notice ("Back to work.",
        // "The end of an era.") is written in English where the notice is
        // made, like the notice's text, but it is interface: it is looked up
        // when the notice is shown, from the English kept on the notice so a
        // saved notice follows a language change. A string that is not a
        // key stays as it is; a number (the G3 booth notice keeps the booth
        // cost there) and "{noButton}" are left alone.
        var _translateButtonOf = function (n) {
            if (!n) return;
            var b = n.buttonText;
            if (typeof b !== "string" || !b || b.charAt(0) === "{") return;
            if (typeof n._acBtnEn === "string" && b === n._acBtnOut) b = n._acBtnEn;
            n._acBtnEn = b;
            var out = b;
            try { out = b.localize(); } catch (e) { }
            n.buttonText = n._acBtnOut = out;
        };

        // _showNotification: parody name replacement on the notification text.
        //
        // Vanilla's popup OK handler checks activeNotifications.length when
        // it is clicked but reads activeNotifications[0] only in the close
        // callback; a queue emptied in between, or one holding an undefined
        // entry, reached switch(a.header) with undefined ("Cannot read
        // property 'header' of undefined", statistics 2026-10-12, 6.1.0). The
        // next real notice is shown instead, or the queue's callback runs as
        // vanilla's showNotifications does for an empty queue.
        ACM.patch(UI, "_showNotification", function (original, notification, callback) {
            if (!notification) {
                var act = GameManager.company && GameManager.company.activeNotifications;
                if (act) {
                    for (var hi = act.length - 1; hi >= 0; hi--) if (!act[hi]) act.splice(hi, 1);
                    if (act.length) notification = act[0];
                }
                if (!notification) {
                    if (typeof callback === "function") callback();
                    return;
                }
            }
            _acCurrentNotif = notification || null;
            if (notification && !notification.acMaker) {
                if (notification.text) notification.text = _replaceParodyNames(notification.text);
                _translateHeaderOf(notification);
                _translateButtonOf(notification);
                ACM.matchPickerPictures(notification);
            }
            return original(notification, callback);
        }, "notifSingle");
        // A notice that a menu drops synchronously and that comes straight
        // back (its handler runs the queue's callback, which shows the queue
        // again) recursed until "Maximum call stack size exceeded" (statistics
        // 2026-10-15, 6.3.0, one player with UltimateLib; the ten frames sent
        // do not reach the start of the loop). showNotifications returns long
        // before any player input, so 25 nested calls only happen in such a
        // loop: the notice at the front of the queue is dropped, the rest is
        // shown on the next turn, and the notice's kind is shared once.
        //
        // The same loop with more frames (2026-10-16, 6.3.0): Corporate
        // Control's showGameDefinition does not open the screen while the
        // parent company withholds approval or a sequel lacks its licence;
        // it pushes a notice and calls GameManager.showPendingNotifications()
        // while "{GameDefinition}" is still at the front of the queue (vanilla
        // drops that entry only when the screen closes), so the entry was
        // shown again every round and each round added one more copy of the
        // notice. A notice shown again while its own display is still on the
        // stack is that loop, so it ends at the first repeat, leaving one
        // copy of the pushed notice. When a dialog is open the outer display
        // is under way and the inner call is ignored.
        var _showDepth = 0, _loopShared = false, _showHeads = [];
        ACM.patch(UI, "showNotifications", function (original, callback) {
            var co = GameManager.company, act = co && co.activeNotifications, head = act && act[0];
            var again = !!head && _showHeads.indexOf(head) !== -1;
            if (again && UI.isModalContentOpen && UI.isModalContentOpen()) return;
            if (again || _showDepth >= 25) {
                if (head) act.splice(0, 1);
                if (!_loopShared && window.ACM && ACM.shareError) {
                    _loopShared = true;
                    var h = head && typeof head.header === "string" ? head.header : "";
                    ACM.shareError({ date: new Date().toISOString(), msg: "Notification loop", location: "code_after.js",
                        stack: "header " + (h.charAt(0) === "{" ? h : (h ? "text" : "none")) +
                            ", sourceId " + (head && head.sourceId ? String(head.sourceId).slice(0, 60) : "none") +
                            ", type " + (head && head.type ? head.type : "none") + ", queue " + (act ? act.length : 0) +
                            ", " + (again ? "shown again" : "depth 25") });
                }
                setTimeout(function () { try { GameManager.showPendingNotifications(callback); } catch (e) {} }, 0);
                return;
            }
            _showDepth++;
            _showHeads.push(head);
            try { return original(callback); }
            finally { _showDepth--; _showHeads.pop(); }
        }, "notifLoopGuard");
        // A notice routed to the sidebar shows its header there first.
        ACM.patch(UI, "showNotificationViaSidebar", function (original, n) {
            _translateHeaderOf(n);
            ACM.matchPickerPictures(n);
            return original.apply(UI, Array.prototype.slice.call(arguments, 1));
        }, "notifSidebarHeader");

        // Decision popups arm their choice buttons in the typewriter callback,
        // which with Insta Typewriter (or a short text) is near-instant. A
        // popup that opens exactly as the player is clicking (e.g. aiming at
        // a staffer) can then swallow that in-flight click as a CHOICE. The
        // choice buttons are click-disabled for a short window after open;
        // 600ms is below the time it takes to read a decision header, so
        // deliberate fast picks are not slowed. Single-button popups are
        // exempt: players spam through news with OK and a delay there would
        // only irritate.
        function _armDecisionCooldown() {
            try {
                if (typeof $ === "undefined") return;
                var $btns = $("#notificationContent .notificationButton").filter(function () {
                    return $(this).css("display") !== "none";
                });
                if ($btns.length < 2) return;
                $btns.css("pointer-events", "none");
                setTimeout(function () {
                    try { $btns.css("pointer-events", ""); } catch (e) {}
                }, 600);
            } catch (e) {}
        }

        // showModalContent: for "#notificationContent" an onOpen is injected
        // so _fixNotificationTitle runs after GDT's maxFont pass. GDT invokes
        // the passed-in onOpen at the end of the simplemodal onOpen, after the
        // title has been sized.
        ACM.patch(UI, "showModalContent", function (original, selector, opts) {
            if (selector === "#notificationContent") {
                if (_acCurrentNotif && _acCurrentNotif.acDigest) _renderPlatformDigest(_acCurrentNotif);
                opts = opts || {};
                var prevOnOpen = opts.onOpen;
                opts.onOpen = function () {
                    if (typeof prevOnOpen === "function") {
                        try { prevOnOpen(); } catch (e) {}
                    }
                    _fixNotificationTitle();
                    _armDecisionCooldown();
                };
            }
            return original(selector, opts);
        }, "notifModal");

        // showNotifications: release/retire description injection + "taken off market" filter.
        ACM.patch(UI, "showNotifications", function (original, callback) {
            var queue = GameManager.company.activeNotifications;

            // Remove advance warnings ("taken off the market")
            if (queue && queue.length > 0) {
                for (var ri = queue.length - 1; ri >= 0; ri--) {
                    if (queue[ri] && queue[ri].text && !queue[ri].acMaker &&
                        (queue[ri].text.indexOf("taken off the market") !== -1 ||
                         _gameNoticePlatform(queue[ri].text, "warning"))) {
                        queue.splice(ri, 1);
                    }
                }
            }
            if (!queue || queue.length === 0) { if (callback) callback(); return; }

            // Process all notifications in the queue in one batch pass.
            for (var ni = 0; ni < queue.length; ni++) {
                var n = queue[ni];
                if (!n || !n.text) continue;
                if (n._acDescApplied) continue;

                // - RETIRE DESCRIPTIONS -
                var _gameRetire = _gameNoticePlatform(n.text, "retire");
                var isRetire = !!_gameRetire ||
                    n.text.indexOf("no longer supported") !== -1 ||
                    n.text.indexOf("inte langre") !== -1 ||
                    n.text.indexOf("inte l\u00e4ngre") !== -1 ||
                    n.text.indexOf("longer be supported") !== -1 ||
                    n.text.indexOf("has been discontinued") !== -1 ||
                    n.text.indexOf("is being discontinued") !== -1;

                if (isRetire && typeof customRetireDescriptions !== "undefined") {
                    if (!_sortedRetireKeys) _sortedRetireKeys = _getSortedKeys(customRetireDescriptions);
                    var _matched = false;
                    // The game's notice names the platform exactly; the
                    // substring scan is for other retire texts. A platform
                    // without a text of its own (another mod's) gets none:
                    // the scan would find "Game Boy" in "Game Boy Micro".
                    var _retireNames = (_gameRetire && customRetireDescriptions.hasOwnProperty(_gameRetire)) ?
                        [_gameRetire] : _platformByName(_gameRetire) ? [] : _sortedRetireKeys;
                    for (var _rk = 0; _rk < _retireNames.length; _rk++) {
                        var rName = _retireNames[_rk];
                        if (n.text.indexOf(rName) === -1) continue;
                        var rDesc = customRetireDescriptions[rName];
                        n.header = (typeof rDesc !== "string" && rDesc.header) ?
                            rDesc.header : rName + " Discontinued";
                        // The description is its own translation key (whole text),
                        // the handover texts too; a language without it shows the English.
                        n.text = String((typeof rDesc === "string") ? rDesc : rDesc.text).localize();
                        n.type = "PlatformNews";
                        n.image = null;
                        try {
                            var plats = Platforms.allPlatforms;
                            for (var pi = 0; pi < plats.length; pi++) {
                                if (plats[pi] && plats[pi].name === rName) {
                                    // The model current this week, as the picker shows it:
                                    // iconUri is always the launch model, which showed the
                                    // original hardware in the retire popup of platforms
                                    // that change model mid-life.
                                    n.image = ACM.platformImageNow(plats[pi]);
                                    if (plats[pi].acMaker) _playersWords(n);
                                    break;
                                }
                            }
                        } catch (e) { }
                        n._acPlatformNotice = { kind: "retire", name: rName };
                        _matched = true; n._acDescApplied = true; break;
                    }
                    if (!_matched) {
                        var _parsed = (n.text || "").match(/(?:The )?(.+?) (?:is|are) no longer supported/i);
                        var _parsedName = _parsed ? _parsed[1] : _gameRetire;
                        if (_parsedName) {
                            n.header = _parsedName + " Discontinued";
                            n._acPlatformNotice = { kind: "retire", name: _parsedName };
                            n._acDescApplied = true;
                            try {
                                var _gone = _platformByName(_gameRetire) || _platformByName(_parsedName);
                                if (_gone) {
                                    n.header = _gone.name + " Discontinued";
                                    n._acPlatformNotice.name = _gone.name;
                                    n.image = ACM.platformImageNow(_gone);
                                    if (_gone.acMaker) _playersWords(n);
                                }
                            } catch (e) { }
                        }
                    }
                }

                // - RELEASE DESCRIPTIONS -
                var _gameRelease = isRetire ? null : _gameNoticePlatform(n.text, "release");
                var isRelease = !isRetire && (!!_gameRelease ||
                    n.text.indexOf("has been released") !== -1 ||
                    n.text.indexOf("is now available") !== -1 ||
                    n.text.indexOf("has launched") !== -1 ||
                    n.text.indexOf("is now on the market") !== -1 ||
                    n.text.indexOf("is available") !== -1
                );
                if (isRelease && typeof customReleaseDescriptions !== "undefined") {
                    if (!_sortedReleaseKeys) _sortedReleaseKeys = _getSortedKeys(customReleaseDescriptions);
                    var _releaseText = _replaceParodyNames(n.text || "");
                    var _platformNameRx = _releaseText.match(/\bnew game platform\s+(.+?)\s+by\s+\S/i);
                    // A platform in the game goes by its own name, also when
                    // that is one of the parody names ("Oasis").
                    var _out = _platformByName(_gameRelease);
                    var _extractedPlatform = _out ? _out.name : _platformNameRx ? _platformNameRx[1] :
                        (_gameRelease ? _replaceParodyNames(_gameRelease) : null);
                    for (var _relK = 0; _relK < _sortedReleaseKeys.length; _relK++) {
                        var rName2 = _sortedReleaseKeys[_relK];
                        var _rn2Lower = rName2.toLowerCase();
                        var _rn2Matches;
                        if (_extractedPlatform) {
                            // Also as the game wrote it: another mod's platform can
                            // have one of the parody names in its own.
                            _rn2Matches = _extractedPlatform.toLowerCase() === _rn2Lower ||
                                (!!_gameRelease && _gameRelease.toLowerCase() === _rn2Lower);
                        } else {
                            var _rn2Regex = _nameBoundaryRegex(rName2);
                            _rn2Matches = _rn2Regex.test(_releaseText) ||
                                          (n.header || "").toLowerCase().indexOf(_rn2Lower) === 0;
                        }
                        if (!_rn2Matches) continue;
                        var relDesc = customReleaseDescriptions[rName2];
                        // The description is its own translation key (whole text);
                        // a language without it shows the English.
                        if (typeof relDesc === "string") {
                            n.header = rName2 + " Released!"; n.text = relDesc.localize();
                        } else { n.header = relDesc.header; n.text = String(relDesc.text).localize(); }
                        n.type = "PlatformNews";
                        n.image = null;
                        try {
                            var plats2 = Platforms.allPlatforms;
                            for (var pi2 = 0; pi2 < plats2.length; pi2++) {
                                if (plats2[pi2] && plats2[pi2].name === rName2) {
                                    n.image = ACM.platformImageNow(plats2[pi2]);
                                    if (plats2[pi2].acMaker) _playersWords(n);
                                    break;
                                }
                            }
                        } catch (e) { }
                        n._acPlatformNotice = { kind: "release", name: rName2 };
                        n._acDescApplied = true;
                        break;
                    }
                    if (!n._acDescApplied && _out && _out.acMaker) _playersWords(n);
                }
            }

            _buildPlatformDigest(queue);
            return original(callback);
        }, "notifShow");
    };

    // Decision popup layout css (see notifications.css header).
    try {
        if (!document.getElementById("acNotifCss")) {
            var _notifCssLink = document.createElement("link");
            _notifCssLink.id = "acNotifCss";
            _notifCssLink.rel = "stylesheet";
            _notifCssLink.href = allconsoles2026_modPath + "/main/notifications.css";
            document.getElementsByTagName("head")[0].appendChild(_notifCssLink);
        }
    } catch (eCss) { }

    _patchShowNotifications();
    // The notification patches wrap persistent UI.* methods that survive
    // newGame/loading and read GameManager.company fresh on every call, so
    // they are applied once. Resetting and re-running ACM.patch on a game
    // reload would re-wrap the already-wrapped method, stacking a new layer
    // every reload.
    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, _patchShowNotifications);
    }
    // Poll until UI.showNotifications is available and patched
    var _patchRetryInterval = setInterval(function () {
        if (_notificationPatchApplied) {
            clearInterval(_patchRetryInterval);
            return;
        }
        _patchShowNotifications();
    }, 100);

    // ─────────────────────────────────────────────────────────────────────────
    // BLOCK UNWANTED VANILLA NOTIFICATIONS AT THE SOURCE
    //
    // Strategy:
    //   1. PRIMARY — patch company.notifications.push() so blocked notifications
    //      are dropped before storage.
    //   2. SAFETY NET — weekProceeded still scans and purges, in case any
    //      blocked notification was added before the patch applied.
    //
    // To add more blocked patterns, extend _blockedPhrases.
    // ─────────────────────────────────────────────────────────────────────────
    var _blockedPhrases = [
        "taken off the market",         // vanilla "2 months" retirement advance warning
        "Thank you for your time"       // interview-event fluff confirmation (5 vanilla occurrences,
                                        // all interview-related: firstAdultGame, gameInterviewQ1,
                                        // gameInterviewQ2 etc. The actual "published article"
                                        // follow-up still fires — see fast-forward below)
    ];

    // The same notices in the current language: the game localizes them,
    // so the English phrases above only match in English. The interview
    // texts are compared whole (the first page of a {n} text, which is
    // what the split notice carries).
    var _BLOCKED_TEXTS = [
        "Thank you for your time.",
        "Okay. Thank you for your time.",
        "Great!\n\n\n ... Thank you for your time.{n}The interview should be published soon.",
        "Great!\n\n\n ... Thank you for your time.{n}We will publish the interview next week."
    ];
    var _blockedLocal = null, _blockedLocalKey = null;
    function _isBlockedLocal(text) {
        try {
            var key = _BLOCKED_TEXTS[0].localize();
            if (!_blockedLocal || _blockedLocalKey !== key) {
                _blockedLocal = {};
                for (var i = 0; i < _BLOCKED_TEXTS.length; i++) {
                    var loc = _BLOCKED_TEXTS[i].localize();
                    if (loc && loc !== _BLOCKED_TEXTS[i]) _blockedLocal[loc.split("{n}")[0]] = true;
                }
                _blockedLocalKey = key;
            }
            if (_blockedLocal.hasOwnProperty(text)) return true;
        } catch (e) { }
        return !!_gameNoticePlatform(text, "warning");
    }

    function _isBlocked(n) {
        // A notice from a mod made in the Mod Maker (acMaker) is the player's
        // own text: never filtered, matched to a platform or rewritten.
        if (!n || !n.text || n.acMaker) return false;
        for (var bi = 0; bi < _blockedPhrases.length; bi++) {
            if (n.text.indexOf(_blockedPhrases[bi]) !== -1) return true;
        }
        return _isBlockedLocal(n.text);
    }

    // Vanilla events whose getNotification text contains `{n}` separators
    // are expanded into N back-to-back popups by Notification.prototype.split
    // (codeNw.js around line 262). For events whose "pages" don't carry
    // independent state (no decisions per page, no different images per
    // page that materially diverge), three popups feel like spam — the
    // player would rather read one notification with paragraph breaks.
    // Each entry is a substring uniquely identifiable to the source event;
    // if n.text contains the substring, all `{n}` markers in n.text are
    // replaced with double newlines so split() returns a single page.
    var _MERGE_EVENT_TEXT_MARKERS = [
        // growingPC (codeNw.js id:"growingPC", date 22/10/2): the PC market
        // resurgence Industry News. Three pages of flavour text about PC
        // gaming's return — read better as one.
        "silently accepted the slow demise of PC gaming"
    ];

    function _patchNotificationsPush() {
        try {
            var c = GameManager.company;
            if (!c || !c.notifications || c.notifications._acPushPatched) return;
            var _origPush = Array.prototype.push;
            c.notifications.push = function () {
                var filtered = [];
                for (var ai = 0; ai < arguments.length; ai++) {
                    var n = arguments[ai];
                    if (!_isBlocked(n)) {
                        // Exact-repeat guard for platform news: a second mod
                        // adding the same platform, or a re-fired weekly check,
                        // pushes an identical release/retire/announcement
                        // notification (seen live: doubled Game Boy Color
                        // release). Keyed on parody-normalized text, remembered
                        // in company.flags for 52 weeks. Save restore rebuilds
                        // the array without going through push, so queued
                        // notifications are never eaten by this.
                        try {
                            if (n && !n.acMaker && typeof n.text === "string" && (
                                (n.text.indexOf("game platform") !== -1 && n.text.indexOf("has been released") !== -1) ||
                                n.text.indexOf("no longer supported") !== -1 ||
                                n.text.indexOf("longer be supported") !== -1 ||
                                n.text.indexOf("announced the new") !== -1)) {
                                if (!c.flags) c.flags = {};
                                if (!c.flags._acPlatformNotisSeen) c.flags._acPlatformNotisSeen = {};
                                var _seenMap = c.flags._acPlatformNotisSeen;
                                var _dupKey = _replaceParodyNames(n.text).replace(/\s+/g, " ");
                                var _dupWk = c.currentWeek || 0;
                                if (typeof _seenMap[_dupKey] === "number" && _dupWk - _seenMap[_dupKey] < 52) continue;
                                _seenMap[_dupKey] = _dupWk;
                                for (var _prK in _seenMap) {
                                    if (_dupWk - _seenMap[_prK] > 104) delete _seenMap[_prK];
                                }
                            }
                        } catch (eDup) { }
                        // Merge multi-page `{n}`-separated events into a
                        // single notification when the text matches a known
                        // marker. Runs before any other text-dependent
                        // branches below so they see the merged text.
                        if (n && typeof n.text === "string" && n.text.indexOf("{n}") !== -1) {
                            for (var mi = 0; mi < _MERGE_EVENT_TEXT_MARKERS.length; mi++) {
                                if (n.text.indexOf(_MERGE_EVENT_TEXT_MARKERS[mi]) !== -1) {
                                    n.text = n.text.replace(/\{n\}/g, "\n\n");
                                    break;
                                }
                            }
                        }
                        // Fast-forward delayed interview follow-ups (e.g. firstMatureGameInterview-
                        // ActiveCallback's "Planet GG published your interview" with weeksUntilFired:1).
                        // Combined with the "Thank you for your time" block above, this collapses the
                        // 3-popup interview sequence (decision → thanks-fluff → 1 week → article) into
                        // a 2-popup sequence (decision → article fires next tick).
                        if (n && n.sourceId && /[Ii]nterview/.test(n.sourceId) &&
                            typeof n.weeksUntilFired === "number" && n.weeksUntilFired > 0) {
                            n.weeksUntilFired = 0;
                        }
                        if (n && n.text && !n._acImgStamped) {
                            var isRetire = n.text.indexOf("no longer supported") !== -1 ||
                                           n.text.indexOf("longer be supported") !== -1 ||
                                           n.text.indexOf("has been discontinued") !== -1 ||
                                           n.text.indexOf("is being discontinued") !== -1 ||
                                           !!_gameNoticePlatform(n.text, "retire");
                            if (isRetire) {
                                n._acImgStamped = true;
                                n.type = "PlatformNews";
                                try {
                                    var p = _findRetirePlatform(n.text, n.header);
                                    if (p) {
                                        var img = ACM.platformImageNow(p, c.currentWeek);
                                        if (img) { n.previewImage = img; n.image = img; n.iconUri = img; }
                                        n.platformId = p.id;
                                    }
                                } catch (e3) { }
                            } else if (n.text.indexOf("announced the new") !== -1) {
                                // Vanilla pre-release announcement notifications
                                // (Notification at e.g. codeNw.js @183534 for the
                                // GameCube) hardcode the console image path AND
                                // include parody platform names in the text. The
                                // release-description handler later swaps the
                                // image on the actual release notification, but
                                // the announcement is never touched because none
                                // of the isRelease keywords ("has been released"
                                // etc.) appear in announcement text. Run parody
                                // replacement first so the platform lookup can
                                // match the real names that overrideVanilla
                                // wrote into platform.name, then stamp the mod's
                                // iconUri onto the announcement notification.
                                // _findRetirePlatform's name is misleading here:
                                // its first stage matches a retire-only phrase
                                // that announcement text never contains, and the
                                // second stage is a generic platform-name search.
                                n._acImgStamped = true;
                                n.type = "PlatformNews";
                                try {
                                    var _annText = _replaceParodyNames(n.text || "");
                                    var pa = _findRetirePlatform(_annText, n.header);
                                    if (pa) {
                                        var imgA = ACM.platformImageNow(pa, c.currentWeek);
                                        if (imgA) { n.previewImage = imgA; n.image = imgA; n.iconUri = imgA; }
                                        n.platformId = pa.id;
                                    }
                                } catch (e3a) { }
                            }
                        }
                        filtered.push(n);
                    }
                }
                if (filtered.length === 0) return this.length;
                return _origPush.apply(this, filtered);
            };
            c.notifications._acPushPatched = true;
        } catch (e) { }
    }

    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.saves.newGame, _patchNotificationsPush);
        GDT.on(GDT.eventKeys.saves.loading, _patchNotificationsPush);
        // saves.loading fires while the previous company is still in place, so
        // the loaded company's queue is wrapped once the load is done.
        GDT.on(GDT.eventKeys.saves.loaded, _patchNotificationsPush);
        GDT.on(GDT.eventKeys.mod.allLoaded, _patchNotificationsPush);
    }
    // Also try immediately in case a game is already running
    _patchNotificationsPush();

    // Weekly scan + retire image stamping.
    var _purgeRetireWarnings = function () {
        try {
            var c = GameManager.company;
            if (!c) return;
            // Re-apply push patch if company object was recreated
            _patchNotificationsPush();
            var currentWeek = c.currentWeek;

            var lists = [c.notifications, c.activeNotifications];
            for (var li = 0; li < lists.length; li++) {
                var arr = lists[li];
                if (!arr || !arr.length) continue;
                for (var ri = arr.length - 1; ri >= 0; ri--) {
                    var n = arr[ri];
                    if (!n || !n.text) continue;

                    // Remove any blocked phrases that slipped through
                    if (_isBlocked(n)) { arr.splice(ri, 1); continue; }

                    // Stamp retire notifications with console previewImage
                    var isRetire =
                        n.text.indexOf("no longer supported") !== -1 ||
                        n.text.indexOf("longer be supported") !== -1 ||
                        n.text.indexOf("has been discontinued") !== -1 ||
                        n.text.indexOf("is being discontinued") !== -1 ||
                        !!_gameNoticePlatform(n.text, "retire");

                    if (isRetire && !n._acImgStamped) {
                        n._acImgStamped = true;
                        n.type = "PlatformNews";
                        try {
                            var p = _findRetirePlatform(n.text, n.header);
                            if (p) {
                                var img = ACM.platformImageNow(p, currentWeek);
                                if (img) { n.previewImage = img; n.image = img; n.iconUri = img; }
                                n.platformId = p.id;
                            }
                        } catch (e3) { }
                    }
                }
            }
        } catch (e) { }
    };
    if (GDT && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, _purgeRetireWarnings);
    }


    // ─────────────────────────────────────────────────────────────────────────
    // CUSTOM ENGINE FEATURES — 1 feature per vanilla gap-slot
    // v = capacity consumed in category (Small/Med max 6.67, Large 9.52, AAA 16.67)
    //
    // Gaps filled (vanilla has nothing at these exact level thresholds):
    //
    //  Gameplay  > 0 : High Score Table  (v=1)
    //  Gameplay  > 4 : Motion Controls   (v=2)   <- moved from > 2, correct gap
    //  Engine    > 2 : Cheat Codes       (v=1)
    //  Engine    > 7 : Cross-Platform Saves (v=2)
    //  Level Des > 3 : Collectibles      (v=2)
    //  Dialogue  > 4 : Emotion System    (v=4)
    //  World Des > 8 : Seasonal Content  (v=2)
    //  (Procedural Generation kept at World Des > 3 — no exact gap available)
    // ─────────────────────────────────────────────────────────────────────────
    // Gameplay — Arcade era. Always available from game start, no research required.
    // Registered via addResearchItem so the engine part exists, then auto-researched
    // via newGame/loading hooks so players never need to click "Research" on it.
    GDT.addResearchItem({
        id: "allconsoles2026-high-score-table",
        name: "High Score Table",
        v: 1,
        canResearch: function () { return true; },
        category: "Gameplay",
        categoryDisplayName: "Gameplay"
    });

    var _autoResearchHST = function () {
        try {
            var company = GameManager.company;
            if (!company || !company.researched) return;
            var items = (typeof Research !== "undefined" && Research.engineItems) ? Research.engineItems : [];
            for (var i = 0; i < items.length; i++) {
                if (items[i].id === "allconsoles2026-high-score-table") {
                    var already = false;
                    for (var j = 0; j < company.researched.length; j++) {
                        if (company.researched[j] === items[i] || company.researched[j].id === items[i].id) {
                            already = true; break;
                        }
                    }
                    if (!already) company.researched.push(items[i]);
                    break;
                }
            }
        } catch (e) { }
    };
    if (GDT && GDT.on && GDT.eventKeys) {
        // Also on saves.loaded: see the start-items repair below for why
        // the loading phase alone is not enough. Idempotent, no RP granted.
        if (GDT.eventKeys.saves.loaded) {
            GDT.on(GDT.eventKeys.saves.loaded, _autoResearchHST);
        }
        GDT.on(GDT.eventKeys.saves.newGame, _autoResearchHST);
        GDT.on(GDT.eventKeys.saves.loading, _autoResearchHST);
    }


    // Gameplay > 4 — Wii/Move/Kinect era. True gap (nothing unlocks here in vanilla).
    GDT.addResearchItem({
        id: "allconsoles2026-motion-controls",
        name: "Motion Controls",
        v: 2,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Gameplay") > 4; } catch (e) { return false; }
        },
        category: "Gameplay",
        categoryDisplayName: "Gameplay",
        consolePart: true
    });

    // Engine > 2 — 80s/90s classic. True gap between Save Game (start) and Multiplayer (> 3).
    GDT.addResearchItem({
        id: "allconsoles2026-cheat-codes",
        name: "Cheat Codes",
        v: 1,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Engine") > 2; } catch (e) { return false; }
        },
        category: "Engine",
        categoryDisplayName: "Engine"
    });

    // Engine > 7 — True gap between Online Play (> 6) and Advanced Physics (> 8).
    GDT.addResearchItem({
        id: "allconsoles2026-cross-platform-saves",
        name: "CrossPlatform Saves",
        v: 2,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Engine") > 7; } catch (e) { return false; }
        },
        category: "Engine",
        categoryDisplayName: "Engine",
        consolePart: true
    });

    // Level Design > 3 — True gap between Level Editor (> 2) and Easter Eggs (> 4).
    GDT.addResearchItem({
        id: "allconsoles2026-collectibles",
        name: "Collectibles",
        v: 2,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Level Design") > 3; } catch (e) { return false; }
        },
        category: "Level Design",
        categoryDisplayName: "Level Design"
    });

    // Dialogue > 4 — True gap between Dialogue Tree (> 3) and Voice Over (> 5).
    GDT.addResearchItem({
        id: "allconsoles2026-emotion-system",
        name: "Emotion System",
        v: 4,
        group: "ac-narrative",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Dialogs") > 4; } catch (e) { return false; }
        },
        category: "Dialogs",
        categoryDisplayName: "Dialogs"
    });

    // World Design > 8 — True gap after Dynamic World (> 7). Late game addition.
    GDT.addResearchItem({
        id: "allconsoles2026-seasonal-content",
        name: "Seasonal Content",
        v: 2,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("World Design") > 8; } catch (e) { return false; }
        },
        category: "World Design",
        categoryDisplayName: "World Design"
    });

    // World Design > 3 — Roguelite era (not a true gap but valuable addition).
    GDT.addResearchItem({
        id: "allconsoles2026-procedural-generation",
        name: "Procedural Generation",
        v: 4,
        group: "ac-worldgen",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("World Design") > 3; } catch (e) { return false; }
        },
        category: "World Design",
        categoryDisplayName: "World Design"
    });

    // AI Features (group: "ai")
    // All in the same "ai" group as vanilla Simple AI (>1) and Better AI (>3),
    // so only ONE can be selected per engine. Filling gaps at >2, >5, >6, >7.

    // AI > 2 — gap between Simple AI (>1) and Better AI (>3).
    GDT.addResearchItem({
        id: "allconsoles2026-pathfinding",
        name: "Pathfinding",
        v: 2,
        group: "ai",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("AI") > 2; } catch (e) { return false; }
        },
        category: "AI",
        categoryDisplayName: "AI"
    });

    // AI > 5 — first gap after AI Companions (>4), far from Self-learning (>8).
    GDT.addResearchItem({
        id: "allconsoles2026-adaptive-difficulty",
        name: "Adaptive Difficulty",
        v: 4,
        group: "ai",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("AI") > 5; } catch (e) { return false; }
        },
        category: "AI",
        categoryDisplayName: "AI"
    });

    // AI > 6 — gap between Adaptive Difficulty (>5) and Self-learning AI (>8).
    GDT.addResearchItem({
        id: "allconsoles2026-procedural-npc",
        name: "Procedural NPC Behavior",
        v: 6,
        group: "ai",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("AI") > 6; } catch (e) { return false; }
        },
        category: "AI",
        categoryDisplayName: "AI"
    });

    // AI > 7 — last gap before Self-learning AI (>8).
    GDT.addResearchItem({
        id: "allconsoles2026-dynamic-storytelling-ai",
        name: "Dynamic Storytelling AI",
        v: 6,
        group: "ai",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("AI") > 7; } catch (e) { return false; }
        },
        category: "AI",
        categoryDisplayName: "AI"
    });


    // Level Design > 8 — gap after No Loading Screens (>7).
    GDT.addResearchItem({
        id: "allconsoles2026-user-generated-content",
        name: "User Generated Content",
        v: 4,
        group: "ac-level-content",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Level Design") > 8; } catch (e) { return false; }
        },
        category: "Level Design",
        categoryDisplayName: "Level Design"
    });

    // Sound > 2 — gap between Mono (>1) and Stereo (>3). No group so it stacks freely.
    GDT.addResearchItem({
        id: "allconsoles2026-sound-fx-library",
        name: "Sound FX Library",
        v: 2,
        group: "ac-sfx",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Sound") > 2; } catch (e) { return false; }
        },
        category: "Sound",
        categoryDisplayName: "Sound"
    });

    // Sound > 7 — gap after Orchestral Soundtrack (>6). No group so it stacks on top.
    // With Surround (6) + Orchestral (8) + this (2) = 16, just under AAA limit (16.67).
    GDT.addResearchItem({
        id: "allconsoles2026-reactive-audio",
        name: "Reactive Audio",
        v: 2,
        group: "ac-sfx",
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("Sound") > 7; } catch (e) { return false; }
        },
        category: "Sound",
        categoryDisplayName: "Sound"
    });

    // AI standalone > 6 — gap between AI Companions (>4) and Self-learning AI (>8).
    // No group: stacks with companions. At AAA: Proc NPC (6) + Companions (4) + this (4) = 14, under limit.
    GDT.addResearchItem({
        id: "allconsoles2026-crowd-simulation",
        name: "Crowd Simulation",
        v: 4,
        canResearch: function () {
            try { return LevelCalculator.getMissionLevel("AI") > 6; } catch (e) { return false; }
        },
        category: "AI",
        categoryDisplayName: "AI"
    });

    // Stage 2/3 start items
    // AI, Dialogues, Level Design and World Design have no vanilla start item.
    // These v=1 items are auto-researched on newGame/loading (same pattern as
    // High Score Table) so they appear in the engine editor from day 1.

    var _acAI0 = { id: "allconsoles2026-rule-based-logic", name: "Rule-Based Logic", v: 1, group: "ai", canResearch: function () { return true; }, category: "AI", categoryDisplayName: "AI" };
    var _acDialog0 = { id: "allconsoles2026-script-lines", name: "Script Lines", v: 1, group: "ac-narrative", canResearch: function () { return true; }, category: "Dialogs", categoryDisplayName: "Dialogs" };
    var _acLevel0 = { id: "allconsoles2026-simple-levels", name: "Simple Levels", v: 1, group: "ac-level-content", canResearch: function () { return true; }, category: "Level Design", categoryDisplayName: "Level Design" };
    var _acWorld0 = { id: "allconsoles2026-static-world", name: "Static World", v: 1, group: "ac-worldgen", canResearch: function () { return true; }, category: "World Design", categoryDisplayName: "World Design" };

    GDT.addResearchItem(_acAI0);
    GDT.addResearchItem(_acDialog0);
    GDT.addResearchItem(_acLevel0);
    GDT.addResearchItem(_acWorld0);

    var _autoResearchStartItems = function () {
        try {
            var company = GameManager.company;
            if (!company || !company.researched) return;
            var startItems = [_acAI0, _acDialog0, _acLevel0, _acWorld0];
            for (var i = 0; i < startItems.length; i++) {
                var item = startItems[i];
                var already = false;
                for (var j = 0; j < company.researched.length; j++) {
                    if (company.researched[j] === item || company.researched[j].id === item.id) {
                        already = true; break;
                    }
                }
                if (!already) company.researched.push(item);
            }
        } catch (e) { }
    };
    GDT.on(GDT.eventKeys.saves.newGame, _autoResearchStartItems);
    GDT.on(GDT.eventKeys.saves.loading, _autoResearchStartItems);
    // saves.loading runs BEFORE the target save's researched list is
    // restored, so an older save could finish loading without the items
    // that are supposed to exist from day 1. The repair is idempotent (it
    // checks for an existing entry before pushing and grants no research
    // points), so running it again on saves.loaded cannot duplicate.
    if (GDT.eventKeys.saves.loaded) {
        GDT.on(GDT.eventKeys.saves.loaded, _autoResearchStartItems);
    }

    // Part names in the player's language (main.js ACM.l10n). The category
    // heading comes from the game's own parts in the same category, which
    // vanilla already localized; the mod's English "Level Design" would
    // otherwise head the group when one of these parts comes first.
    var _acFeatureIds = [
        "allconsoles2026-high-score-table", "allconsoles2026-motion-controls", "allconsoles2026-cheat-codes",
        "allconsoles2026-cross-platform-saves", "allconsoles2026-collectibles", "allconsoles2026-emotion-system",
        "allconsoles2026-seasonal-content", "allconsoles2026-procedural-generation", "allconsoles2026-pathfinding",
        "allconsoles2026-adaptive-difficulty", "allconsoles2026-procedural-npc", "allconsoles2026-dynamic-storytelling-ai",
        "allconsoles2026-user-generated-content", "allconsoles2026-sound-fx-library", "allconsoles2026-reactive-audio",
        "allconsoles2026-crowd-simulation", "allconsoles2026-rule-based-logic", "allconsoles2026-script-lines",
        "allconsoles2026-simple-levels", "allconsoles2026-static-world"
    ];
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            var all = Research.getAllItems();
            for (var i = 0; i < all.length; i++) {
                var item = all[i];
                if (!item || _acFeatureIds.indexOf(item.id) < 0 || item._acL10n) continue;
                item._acL10n = true;
                ACM.l10n(item, ["name"]);
                for (var j = 0; j < all.length; j++) {
                    var v = all[j];
                    if (v && v.category === item.category && v.categoryDisplayName &&
                        String(v.id).indexOf("allconsoles2026-") !== 0) {
                        item.categoryDisplayName = v.categoryDisplayName;
                        break;
                    }
                }
            }
        } catch (e) {}
    });

})();
// ─────────────────────────────────────────────────────────────────────────
// TAG MOD COMPATIBILITY — Custom Topic Images
// ─────────────────────────────────────────────────────────────────────────
// Topics defined in topics.js may have:
//   tagIconUrl   — wide image for the topic picker popup (replaces generic.png)
//   tagIconSqUrl — square image for the notification sidebar icon
//
// The wide hook patches UI.pickTopicClick and runs after TAG's own replacement.
// The square hook patches Notification.prototype.getNotificationPreviewImage.
// Both only activate if TAG mod is loaded.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    // Build lookup map: topic name → {tagIconUrl, tagIconSqUrl}
    function _buildTagMap() {
        var map = {};
        try {
            var topics = Topics.topics;
            for (var i = 0; i < topics.length; i++) {
                var t = topics[i];
                if (t.tagIconUrl || t.tagIconSqUrl) {
                    map[t.name] = { wide: t.tagIconUrl || null, sq: t.tagIconSqUrl || null };
                }
            }
        } catch (e) { }
        return map;
    }

    // WIDE: fix topic picker popup
    function _applyTagTopicImages() {
        var map = _buildTagMap();
        $(".pickTopicListButton").each(function () {
            var $btn = $(this);
            var $img = $btn.find(".topicIcon");
            if (!$img.length) return;

            var src = $img.attr("src") || "";
            if (src.indexOf("generic.png") === -1) return; // TAG found its own image — leave it

            var topicName = $btn.find(".topicButtonText").text().trim();
            if (!topicName || topicName === "?") return;

            var entry = map[topicName];
            if (!entry || !entry.wide) return;

            $img.attr("src", entry.wide);
            $img.off("error.actag").on("error.actag", function () {
                $img.off("error.actag");
                try {
                    var t = Topics.topics.first(function (t) { return t.name === topicName; });
                    if (t && t.iconUrl) $img.attr("src", t.iconUrl);
                } catch (e) { }
            });
        });
    }

    // SQUARE: fix notification sidebar icon
    function _patchNotificationPreviewImage() {
        if (!Notification || !Notification.prototype || !Notification.prototype.getNotificationPreviewImage) return;
        ACM.patch(Notification.prototype, "getNotificationPreviewImage", function (original) {
            if (this.previewImage) {
                try {
                    var map = _buildTagMap();
                    for (var name in map) {
                        if (!map.hasOwnProperty(name)) continue;
                        var entry = map[name];
                        var t = Topics.topics.first(function (t) { return t.name === name; });
                        if (t && t.iconUrl && this.previewImage === t.iconUrl && entry.sq) {
                            return entry.sq;
                        }
                    }
                } catch (e) { }
            }
            return original();
        }, "tagSqPreview");
    }

    // INIT: defer until TAG + UI are ready
    var _tagHookApplied = false;
    var _tryApplyTagHook = function () {
        if (_tagHookApplied) return;
        if (typeof tagMod === "undefined" || typeof UI === "undefined" || !UI.pickTopicClick) return;
        _tagHookApplied = true;

        // Wide hook
        ACM.patch(UI, "pickTopicClick", function (original) {
            original();
            setTimeout(_applyTagTopicImages, 100);
        }, "tagTopicPicker");

        // Square hook
        _patchNotificationPreviewImage();
    };

    _tryApplyTagHook();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, _tryApplyTagHook);
    }
    // _tryApplyTagHook returns early without flipping _tagHookApplied when
    // tagMod is absent, so in a non-TAG game the success flag never sets.
    // A retry cap stops the interval from polling forever in that case
    // (40 x 500ms = 20s, ample for TAG to register if it is present).
    var _tagHookTries = 0;
    var _tagHookInterval = setInterval(function () {
        if (_tagHookApplied || ++_tagHookTries > 40) {
            clearInterval(_tagHookInterval);
            return;
        }
        _tryApplyTagHook();
    }, 500);
})();

// ─────────────────────────────────────────────────────────────────────────
// CUSTOM REVIEW SYSTEM
// Two hooks that together give full control over review text and reviewers.
//
// Reviews.getGenericReviewMessage(game, score)
//   Called once per reviewer to get the short blurb ("A masterpiece." etc.)
//   score is rounded to 1-10 (or 11 for perfect runs).
//   Patched to use the custom acReviewTexts pool, falling back to vanilla
//   when the pool has no entries for that score.
//
// GDT.on(GDT.eventKeys.gameplay.afterGameReview, fn(e))
//   Fires AFTER all 4 reviewers have scored the game.
//   The event object (e) exposes:
//     e.reviews[i]       — { score, message, reviewerName }  (i = 0-3)
//     e.hypePoints       — total hype when released (>= 200 = well-hyped)
//     e.platforms[i]     — platform object (has .id, .name, .company etc.)
//   Use this to: rename reviewers, react to hype, patch scores.
//
// Platforms.getPlatformName(platform, currentWeek)
//   Returns the display name of a platform at a given week.
//   Useful if a console changes name mid-lifecycle (e.g. TES 64 → TES 64DD).
//   imageUriDates already handles image switching; getPlatformName is the
//   text equivalent. Override it in overrideVanilla() if needed.
// ─────────────────────────────────────────────────────────────────────────
(function () {

    // Custom Review Blurbs
    // Fill in strings for any score to customise.
    // Each pool is used with 30% probability; vanilla handles the rest.
    // Leave a score as null (or empty array []) to use vanilla 100%.
    var acReviewTexts = {
        1: ["I want my money back.", "A genuine low point.", "Avoid at all costs.", "Painful from start to finish.", "Not even the One Point Seven community would play this for money."],
        2: ["Barely functional.", "Hard to recommend to anyone.", "One for the bargain bin.", "A wasted opportunity."],
        3: ["Falls flat on most fronts.", "There are better options.", "Not without some charm, but not enough.", "Unpolished and uninspired."],
        4: ["Gets the basics right, nothing more.", "Forgettable.", "A pass for most players.", "Decent idea, poor execution."],
        5: ["Has its moments, but not many.", "Competent but unremarkable.", "Middle of the road.", "Worth a look if the price drops."],
        6: ["A solid effort with room to grow.", "Gets more right than wrong.", "Enjoyable enough.", "Fans of the genre will appreciate it."],
        7: ["A good time, full stop.", "Worth your weekend.", "Does what it sets out to do.", "Hard to dislike."],
        8: ["Stands out in a crowded market.", "One of the better releases this season.", "A confident, well-crafted experience.", "Kept us up past midnight."],
        9: ["One of the best we have played in years.", "Sets a new standard.", "Do not sleep on this one.", "Near flawless from top to bottom."],
        10: ["A landmark release.", "We ran out of superlatives.", "Everything clicked.", "Games do not come much better than this."]
    };

    if (typeof Reviews !== "undefined" && typeof Reviews.getGenericReviewMessage === "function") {
        ACM.patch(Reviews, "getGenericReviewMessage", function (original, game, score) {
            var s = Math.floor(score);
            var pool = acReviewTexts[s];
            // 30% chance to use the custom pool when it has entries
            if (pool && pool.length && Math.random() < 0.30) {
                return pool[Math.floor(Math.random() * pool.length)].localize();
            }
            return original(game, score);
        }, "reviewMsg");
    }

    // After-Review Hook
    // Fires after all 4 scores are final. Safe to mutate e.reviews here.
    GDT.on(GDT.eventKeys.gameplay.afterGameReview, function (e) {
        if (!e || !e.reviews) return;

        // 0/10 Easter Egg
        // Mirror of vanilla's 11/10: all 4 reviewers gave 1, raw score is 1,
        // 50% chance one reviewer drops to 0 (40% until 2026-10-12). Four 1s
        // come in 0.75^4 = 32% of 1/10 games, so about 1 in 6 of them gets a
        // 0. The 0/10 line is sourced from
        // ACM.reviewPools so remakes / sequels get their type-flavoured line;
        // vanilla games fall through to the common pool.
        // The game under review is e.game: it reaches gameLog only on release,
        // after the reviews, so gameLog.last() was the PREVIOUS game and the
        // egg needed two 1/10 games in a row (fixed 2026-10-12).
        (function () {
            var gm = e.game;
            if (!gm || Math.floor(gm.score) !== 1) return;
            if (e.reviews.length !== 4) return;
            var allOnes = true;
            for (var zi = 0; zi < e.reviews.length; zi++) {
                if (!e.reviews[zi] || Math.floor(e.reviews[zi].score) !== 1) { allOnes = false; break; }
            }
            if (!allOnes || Math.random() >= 0.50) return;
            var zp2 = Math.floor(Math.random() * e.reviews.length);
            e.reviews[zp2].score = 0;
            e.reviews[zp2].message = (window.ACM && typeof window.ACM.pickReviewMessage === "function")
                ? window.ACM.pickReviewMessage(gm, 0)
                : "0 out of 10. A new low for the industry.".localize();
            var _c = GameManager.company;
            if (_c) { if (!_c.flags) _c.flags = {}; _c.flags.zeroOutOfTenReceived = true; }
        }());

    });

})();

// Hands-On Experience: small stat gains from releasing games and finishing contracts.
// On a game release every staff member gains 1-3 points across Design/Technology/
// Speed/Research; a contract gives less, and only to some of the staff.
//
// The gain shows as a floating bubble over the staff member's head, not as
// notification text. afterReleaseGame fires while the review window is still on
// screen, so bubbles are queued and flushed on the next weekProceeded, when the
// office view is reliably visible. The mod already generates many notifications;
// routing the gain into one would add to that load rather than reduce it.
(function () {
    var STAT_NAMES = { d: "Design", t: "Technology", s: "Speed", r: "Research" };
    var STAT_KEYS  = ["d", "t", "s", "r"];

    // Point-type colors, matched to GDT's own point visuals. Speed has no point
    // color of its own in vanilla; BUGS_COLOR (orange) is GDT's closest match.
    var STAT_COLORS = {
        d: (typeof DESIGN_POINTS_COLOR     !== "undefined") ? DESIGN_POINTS_COLOR     : "orange",
        t: (typeof TECHNOLOGY_POINTS_COLOR !== "undefined") ? TECHNOLOGY_POINTS_COLOR : "#00BFFF",
        s: (typeof BUGS_COLOR              !== "undefined") ? BUGS_COLOR              : "#FF6A00",
        r: (typeof RESEARCH_POINTS_COLOR   !== "undefined") ? RESEARCH_POINTS_COLOR   : "#006AFF"
    };

    // Bubble batches waiting for a week tick. Each batch is an array of
    // { staff, parts: [{ text, color }, ...] }.
    var _pendingBatches = [];

    // Apply a point distribution to a staff member's skill factors and return the
    // per-stat display parts. Factor units are points/500 (a 1-point gain = 0.002),
    // matching vanilla's training math.
    function _applyGains(staff, dist) {
        var parts = [];
        for (var k = 0; k < STAT_KEYS.length; k++) {
            var key = STAT_KEYS[k];
            if (dist[key] <= 0) continue;
            switch (key) {
                case "d": staff.designFactor     += dist[key] / 500; break;
                case "t": staff.technologyFactor += dist[key] / 500; break;
                case "s": staff.speedFactor      += dist[key] / 500; break;
                case "r": staff.researchFactor   += dist[key] / 500; break;
            }
            parts.push({ text: "+" + dist[key] + " " + STAT_NAMES[key].localize(), color: STAT_COLORS[key] });
        }
        return parts;
    }

    // Spread `total` points randomly across the four stats.
    function _rollDist(total) {
        var dist = { d: 0, t: 0, s: 0, r: 0 };
        for (var i = 0; i < total; i++) dist[STAT_KEYS[Math.floor(Math.random() * 4)]]++;
        return dist;
    }

    // GAME RELEASE: every staff member gains 1-3 points (50% 1, 35% 2, 15% 3).
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var company = e.company || GameManager.company;
            if (!company || !company.staff) return;
            // Ports already grant skill points via the port-task Trainings.
            // Granting Hands-On XP on top would double-dip and turn ports into
            // a free XP printer when chained.
            if (e && e.game && e.game.flags && e.game.flags.portOf) return;
            var batch = [];
            for (var i = 0; i < company.staff.length; i++) {
                var s = company.staff[i];
                if (!s) continue;
                var r = Math.random();
                var parts = _applyGains(s, _rollDist(r < 0.50 ? 1 : r < 0.85 ? 2 : 3));
                if (parts.length) batch.push({ staff: s, parts: parts });
            }
            if (batch.length) _pendingBatches.push(batch);
        } catch (ex) {}
    });

    // CONTRACT COMPLETION: 25% chance per staff member, then 1-2 points (80% 1,
    // 20% 2). Applies to both successful and failed contracts.
    GDT.on(GDT.eventKeys.gameplay.contractFinished, function (e) {
        try {
            var company = e.company || GameManager.company;
            if (!company || !company.staff) return;
            var batch = [];
            for (var i = 0; i < company.staff.length; i++) {
                var s = company.staff[i];
                if (!s || Math.random() >= 0.25) continue;
                var parts = _applyGains(s, _rollDist(Math.random() < 0.80 ? 1 : 2));
                if (parts.length) batch.push({ staff: s, parts: parts });
            }
            if (batch.length) _pendingBatches.push(batch);
        } catch (ex) {}
    });

    // Flush queued bubbles on the next week tick, when the office view is on screen.
    // saySomething(text, speed, distance, color) is GDT's own character-overlay
    // speech bubble; distance offsets stack a staff member's multiple gains.
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        if (!_pendingBatches.length) return;
        var batches = _pendingBatches;
        _pendingBatches = [];
        var soundPlayed = false;
        try {
            for (var b = 0; b < batches.length; b++) {
                var batch = batches[b];
                for (var i = 0; i < batch.length; i++) {
                    var entry = batch[i];
                    // Left since the release: a bubble would draw them again.
                    if (GameManager.company.staff.indexOf(entry.staff) === -1) continue;
                    var overlay = VisualsManager.getCharacterOverlay(entry.staff);
                    if (!overlay || !overlay.saySomething) continue;
                    for (var p = 0; p < entry.parts.length; p++) {
                        overlay.saySomething(entry.parts[p].text, 1000, -p * 30, entry.parts[p].color);
                    }
                    if (!soundPlayed) {
                        try { Sound.playSoundOnce("trainingProgress", 0.1); } catch (e) {}
                        soundPlayed = true;
                    }
                }
            }
        } catch (ex) {}
    });
})();

// Trend Duration Extension (after displayed year 20)
// Vanilla path: company.flags.trends.currentTrend ({type, genre: id, label})
// Vanilla expiry: company.flags.trends.expireBy, on the CONTAINER, compared
// with GameManager.gameTime in ms: gameTime + (24 + 12*random) *
// SECONDS_PER_WEEK * 1000 (~24-36 weeks). Genre trends are extended to 48
// weeks from the week they are first seen. One-time notification.
// Rewritten 2026-09-07: the block read company.currentYear (not a Company
// field, always year 1), wrote expireBy on the trend object and counted
// seconds, so it had never run.
(function () {
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.flags) return;

            var year = 1;
            try { year = company.getCurrentDate().year; } catch (eY) { return; }
            if (year < 20) return;

            var trends = company.flags.trends;
            if (!trends || !trends.currentTrend) {
                // A gap between trends lets the same genre be extended again
                // when it comes back.
                if (company.flags.acLastTrendGenre) company.flags.acLastTrendGenre = null;
                return;
            }
            var trend = trends.currentTrend;
            if (!trend.genre) return;

            var prevGenre = company.flags.acLastTrendGenre;
            if (prevGenre !== trend.genre) {
                company.flags.acLastTrendGenre = trend.genre;
                var spw = GameManager.SECONDS_PER_WEEK || 1;
                trends.expireBy = GameManager.gameTime + 48 * spw * 1000;

                if (!company.flags.acTrendExtensionNotified) {
                    company.flags.acTrendExtensionNotified = true;
                    company.notifications.push(new Notification({
                        header: "Industry Trends Mature",
                        text: "As the games industry matures, market trends are lasting longer than ever before. Genres that catch on now dominate the charts for a full year before the next wave takes hold.".localize(),
                        type: "IndustryNews"
                    }));
                }
            }
        } catch (e) { }
    });
})();

// BUILDING SIGN OVERRIDE (font + colour)
// Overrides the vanilla IsometricCompanyNameVisual to use the player's
// chosen font (company.flags.buildingFont, default Calibri) and sign
// colour (company.flags.signColor, a "#rrggbb" string set via the
// rebranding dialog). When signColor is unset the original grayscale
// rendering path is used unchanged, so old saves look identical.
(function () {
    if (typeof IsometricCompanyNameVisual === "undefined") return;

    // Darkens a "#rrggbb" colour by a 0-1 factor, returned as an rgb()
    // string. Returns null on a malformed hex so the caller can fall back.
    function _shade(hex, factor) {
        if (!hex || hex.length < 7) return null;
        var r = parseInt(hex.substr(1, 2), 16);
        var g = parseInt(hex.substr(3, 2), 16);
        var b = parseInt(hex.substr(5, 2), 16);
        if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
        return "rgb(" + Math.round(r * factor) + "," +
                        Math.round(g * factor) + "," +
                        Math.round(b * factor) + ")";
    }

    IsometricCompanyNameVisual.prototype.updateVisual = function (isSmallOffice) {
        this.removeAllChildren();
        var company = GameManager.company;
        if (!company) return;
        var name = company.name;
        var font = (company.flags && company.flags.buildingFont) || "Calibri";
        var signColor = (company.flags && company.flags.signColor) || null;
        var maxW = VisualsManager.toScreenCoordinates(600, CanvasManager.globalScaleIgnoringLowResBackground);

        // Auto-shrink font size until it fits the sign
        var fontSize = 54;
        var text;
        do {
            text = new createjs.Text(name, fontSize + "pt " + font, "black");
            fontSize -= 2;
        } while (text.getMeasuredWidth() > maxW && fontSize > 10);

        // Create layered text copies for 3D shadow effect.
        // Grayscale lightness per layer: front 70, shadows 60/k, small
        // office a flat 41. A chosen signColor keeps the same depth by
        // darkening the colour with the matching lightness/70 ratio.
        var scale = fontSize / 32;
        var layers = isSmallOffice ? 1 : 5;
        for (var k = 0; k < layers; k++) {
            var lightness = isSmallOffice ? 41 : (k === 0 ? 70 : 60 / k);
            var color = signColor ? _shade(signColor, lightness / 70) : null;
            if (!color) color = createjs.Graphics.getHSL(0, 0, lightness);
            var t = new createjs.Text(name, "32pt " + font, color);
            t.textAlign = "center";
            t.textBaseline = "alphabetical";
            t.x += 1 * k;
            t.y -= 1 * k;
            this.addChildAt(t, 0);
        }

        this.skewY = 30;
        this.scaleX = scale * CanvasManager.globalScale;
        this.scaleY = scale * CanvasManager.globalScale;
        this.alpha = isSmallOffice ? 0.8 : 1;
    };
})();

// NEW PLATFORM XP BONUS
// Wraps UI._startReleaseGameDialogAnimations (the XP calculation).
// Vanilla builds a local bonus array q[] by checking game flags, then
// calculates A = 1 + sum(q[].bonus). Since q is local and GameFlags is
// frozen, Array.prototype.push is temporarily intercepted to inject a
// {bonus, label} entry into q[]. The interceptor detects bonus entries
// by their shape ({bonus:Number, label:String}).
//
// Edge case: if no vanilla bonuses are active (isNewTopic=false,
// isNewCombination=false, no Good Management), isNewTopic is forced to
// true so vanilla pushes at least one entry. The interceptor then
// REPLACES that dummy entry with "New Platform" instead of adding
// alongside it.
(function () {
    if (typeof UI === "undefined" || !UI._startReleaseGameDialogAnimations) return;

    // Helper: matches vanilla codeNw.js Reviews.rateGame logic — last shipped
    // game has identical genre + secondGenre + topic. Extension packs and
    // sequels are exempt: extension packs by vanilla rule, sequels because
    // they have their own vanilla "sequelsTooClose" mechanic.
    function _isRepeatGenreTopic(company, game) {
        if (!game || !company.gameLog || !company.gameLog.length) return false;
        if (game.flags && game.flags.isExtensionPack) return false;
        if (game.sequelTo) return false;
        var last = company.gameLog.last();
        return !!last
            && last.genre === game.genre
            && last.secondGenre === game.secondGenre
            && last.topic === game.topic;
    }

    ACM.patch(UI, "_startReleaseGameDialogAnimations", function (original) {
        var company = GameManager.company;
        var game = company ? company.currentGame : null;
        var npc = 0;
        var totalPlatforms = 0;

        try {
            if (game && game.platforms) {
                totalPlatforms = game.platforms.length;
                var log = company.gameLog || [];
                var shipped = {};
                for (var i = 0; i < log.length; i++) {
                    var pls = log[i].platforms;
                    if (!pls) continue;
                    for (var j = 0; j < pls.length; j++) {
                        if (pls[j] && pls[j].id) shipped[pls[j].id] = true;
                    }
                }
                for (var k = 0; k < game.platforms.length; k++) {
                    if (game.platforms[k] && game.platforms[k].id && !shipped[game.platforms[k].id]) npc++;
                }
            }
        } catch (e) { npc = 0; }

        // Skip on first game ever (no gameLog = nothing is "familiar" yet)
        var isFirstGame = !company.gameLog || company.gameLog.length === 0;

        // Repeat genre+topic penalty: -0.10 release multiplier when previous
        // shipped game had identical genre + secondGenre + topic. Detected
        // here so the entry can be injected into the same q[] array as the
        // platform bonus.
        var addRepeatPenalty = false;
        try { addRepeatPenalty = _isRepeatGenreTopic(company, game); } catch (e) {}

        if (npc > 0 || (!isFirstGame && npc === 0 && totalPlatforms > 0) || addRepeatPenalty) {
            var bonusAmount = 0, bonusLabel = null, hasPlatformEntry = false;
            if (npc > 0) {
                bonusAmount = 0.05 * npc;
                bonusLabel = npc > 1 ? "New Platforms x{0}".localize().format(npc) : "New Platform".localize();
                hasPlatformEntry = true;
            } else if (!isFirstGame && totalPlatforms > 0) {
                bonusAmount = -0.20;
                bonusLabel = "Familiar Platform".localize();
                hasPlatformEntry = true;
            }
            var repeatLabel = "Repeat Genre/Topic".localize();

            if (!game.flags) game.flags = {};
            var hasVanillaBonus = game.flags.isNewTopic || game.flags.isNewCombination;
            var forcedTopic = false;
            if (!hasVanillaBonus) {
                game.flags.isNewTopic = true;
                forcedTopic = true;
            }

            // Temporarily intercept Array.prototype.push to inject bonus entries
            // (vanilla builds a local q[] array that's not directly accessible otherwise)
            var origPush = Array.prototype.push;
            var injected = false;

            // Platform seller rows in the release dialog have moved — boost
            // info is now shown in the platform picker (UI.pickPlatformClick
            // wrapper, in the PLATFORM SELLER BOOST IIFE further down the file)
            // so the player sees it while CHOOSING where to ship next.
            var _psRows = [];

            Array.prototype.push = function (item) {
                if (!injected && item && typeof item.bonus === "number" && typeof item.label === "string") {
                    injected = true;
                    if (forcedTopic && item.label === "New Topic".localize()) {
                        if (hasPlatformEntry) {
                            item.bonus = bonusAmount;
                            item.label = bonusLabel;
                        } else {
                            item.bonus = -0.10;
                            item.label = repeatLabel;
                        }
                        var r = origPush.apply(this, arguments);
                        if (hasPlatformEntry && addRepeatPenalty) {
                            origPush.call(this, { bonus: -0.10, label: repeatLabel });
                        }
                        for (var psJ = 0; psJ < _psRows.length; psJ++) {
                            origPush.call(this, _psRows[psJ]);
                        }
                        return r;
                    }
                    var result = origPush.apply(this, arguments);
                    if (hasPlatformEntry) {
                        origPush.call(this, { bonus: bonusAmount, label: bonusLabel });
                    }
                    if (addRepeatPenalty) {
                        origPush.call(this, { bonus: -0.10, label: repeatLabel });
                    }
                    for (var psK = 0; psK < _psRows.length; psK++) {
                        origPush.call(this, _psRows[psK]);
                    }
                    return result;
                }
                return origPush.apply(this, arguments);
            };

            try {
                original();
            } finally {
                Array.prototype.push = origPush;
                if (forcedTopic) game.flags.isNewTopic = false;
            }
            return;
        }

        original();
    }, "releaseXpBonus");
})();


// MMO ECONOMY: realistic maintenance + expansion pack tier-down.
// Vanilla MMOs collapse around week 50 (cumulative * 1%/wk creep vs decaying income).
// (1) Maintenance formula replaced with 50% steady drift + 0.4% legacy creep + a
//     linear-decay launch tax — death point pushed to mid-60s, loss spiral much milder.
// (2) Expansion packs shift one tier DOWN for duration math only (aaa→large 3x,
//     large→medium 2x); gameSize string untouched so vanilla's MMO-size validation passes.
// Full math and rationale: see CLAUDE.md "MMO Economy".
(function () {
    // ── Expansion pack tier-down ──
    if (typeof General !== "undefined" && typeof General.getGameSizeDurationFactor === "function") {
        var origDurationFactor = General.getGameSizeDurationFactor;
        General.getGameSizeDurationFactor = function (a) {
            try {
                var company = (typeof GameManager !== "undefined") && GameManager.company;
                var g = company && company.currentGame;
                if (g && g.flags && g.flags.isExtensionPack && g.gameSize === a) {
                    if (a === "aaa") return origDurationFactor.call(this, "large");
                    if (a === "large") return origDurationFactor.call(this, "medium");
                }
            } catch (e) {}
            return origDurationFactor.call(this, a);
        };
    }

    // ── MMO maintenance recalculation ──
    // Vanilla's flow inside sellGame:
    //   1. compute b.nextMaintenance (vanilla formula)
    //   2. b.maintenanceLog.push(b.nextMaintenance)
    //   3. UI.addSalesCard / UI.updateSalesCard with both values
    // The UI animation captures values at step 3 — which means an
    // after-the-fact override is too late: the in-progress week's
    // maintenance bar tweens to the vanilla height, and only snaps
    // to the realistic height when the next sellGame tick fires.
    //
    // Fix: intercept b.maintenanceLog.push for the duration of the
    // sellGame call. The custom push recomputes nextMaintenance with
    // the realistic formula and also overwrites b.nextMaintenance, so
    // both values are correct BEFORE vanilla's UI render in step 3.
    if (typeof Sales !== "undefined" && typeof Sales.sellGame === "function") {
        var origSellGame = Sales.sellGame;
        Sales.sellGame = function (a, b, c) {
            // Non-MMO: pass through
            if (!b || !b.flags || !b.flags.mmo) {
                return origSellGame.call(this, a, b, c);
            }

            // Ensure the log exists so its push can be wrapped. Vanilla
            // initialises it inside the calc block but it is safe to
            // pre-create — vanilla's `|| (= [])` is a no-op when set.
            if (!b.maintenanceLog) b.maintenanceLog = [];
            var modlog = b.maintenanceLog;
            var origPush = modlog.push;

            modlog.push = function (vanillaValue) {
                try {
                    var preLogLen = modlog.length;  // length BEFORE this push
                    var sales     = b.nextSalesCash || 0;
                    var cum       = b.currentSalesCash || 0;

                    var newMaint  = Math.floor(sales * 0.50);
                    newMaint     += Math.floor(cum * 0.004);
                    newMaint     += Math.floor(sales * 0.2 / (preLogLen + 1));

                    b.nextMaintenance = newMaint;
                    vanillaValue = newMaint;
                } catch (e) {}
                return origPush.call(this, vanillaValue);
            };

            try {
                origSellGame.call(this, a, b, c);
            } finally {
                // Strip the own-property override so the array goes back
                // to inheriting Array.prototype.push for any other code path.
                try { delete modlog.push; } catch (e) { modlog.push = origPush; }
            }

            try {
                if (typeof b.nextMaintenance === "number" && typeof b.nextSalesCash === "number") {
                    b.flags.isProfitable = b.nextSalesCash >= b.nextMaintenance;
                }
            } catch (e) {}
        };
    }
})();


// PLATFORM SELLER BOOST
//
// Hit games (review average >= 9.0) provide a sustained boost to the
// market share of every platform they ship on. Boost ramps in over the
// game's natural sales window (Sales.getSalesLengthInWeek), persists for
// the platform's lifetime, and stacks up to +20% per platform.
//
// State lives on company.flags (NOT on platform objects, which
// PlatformsSerializer:1829 saves as just {id} for non-custom platforms):
//   company.flags.platformSellerBoosts:        {platformId: cumulativeBoost}
//   company.flags.platformSellerContributors:  {platformId: [{...}, ...]}
//   game.flags.platformSellerActive:           bool — true while ramping
//   game.flags.platformSellerTarget:           target boost (0.02-0.10)
//   game.flags.platformSellerWeeks:            ramp duration in weeks
//   game.flags.platformSellerDelivered:        delivered fraction so far
//
// Score → boost tiers (using ACM.getAverageGameScore for 10.25 distinction):
//   9.00-9.24 → 2%   9.25-9.49 → 3%   9.50-9.74 → 4%
//   9.75-9.99 → 5%   10.00     → 7%   10.25     → 10%
(function () {
    var BOOST_CAP = 0.20;

    function _getBoostForScore(score) {
        if (score >= 10.25)   return 0.10;
        if (score >= 10.00)   return 0.07;
        if (score >= 9.75)    return 0.05;
        if (score >= 9.50)    return 0.04;
        if (score >= 9.25)    return 0.03;
        if (score >= 9.00)    return 0.02;
        return 0;
    }

    function _getRampWeeks(game) {
        if (game && game.flags && game.flags.mmo) return 50;
        try {
            var w = Sales.getSalesLengthInWeek(game);
            if (typeof w === "number" && w > 0) return w;
        } catch (e) {}
        return 15;  // medium default
    }

    // Helper: vanilla market share of a platform as a percentage of total
    // alive platforms' market sizes. Used for Layer 4 niche scaling. Mirrors
    // the same calculation in nichePlatforms.js but kept inline here to avoid
    // cross-file dependency on a helper that may not load in time.
    function _computeNicheSharePct(platform, currentWeek, company) {
        try {
            var msFn = ACM.getVanillaMarketSize || Platforms.getMarketSizeForWeek;
            var size = msFn.call(Platforms, platform, currentWeek, company);
            if (!size || size <= 0) return 100;
            var total = 0;
            var plats = Platforms.allPlatforms || [];
            for (var i = 0; i < plats.length; i++) {
                var p = plats[i];
                if (!p) continue;
                var pubW = General.getWeekFromDateString(p.published);
                var retW;
                try { retW = Platforms.getRetireDate(p); } catch (e) { continue; }
                if (currentWeek < pubW || currentWeek >= retW) continue;
                try {
                    var s = msFn.call(Platforms, p, currentWeek, company);
                    if (s > 0) total += s;
                } catch (e) {}
            }
            var lp = (company && company.licencedPlatforms) || [];
            for (var j = 0; j < lp.length; j++) {
                var cp = lp[j];
                if (!cp || !cp.isCustom || cp.soldOut) continue;
                try {
                    var cs = msFn.call(Platforms, cp, currentWeek, company);
                    if (cs > 0) total += cs;
                } catch (e) {}
            }
            return total > 0 ? (size / total * 100) : 100;
        } catch (e) {
            return 100;
        }
    }

    // Expose tier function so the release-dialog patch in code_after.js
    // can use the same scoring without duplicating the table.
    window.ACM = window.ACM || {};
    ACM.getPlatformSellerBoost = _getBoostForScore;
    // rivals.js registers rival hits as contributors and arms the weekly
    // ramp pass through this (the flag is private to this closure).
    ACM.armPlatformSellerRamp = function () { _anyRamping = true; };

    // ── Sales-calc wrapper ──
    // Multiplies the platform's market size by (1 + per-platform boost).
    // Fake-company calls (e.g. Platforms._getSalesGraph using SalesLogCompany)
    // pass through unchanged because their company.flags is empty.
    //
    // The original is also exposed as ACM.getVanillaMarketSize so other code
    // (nichePlatforms.js) can read the unboosted vanilla market share without
    // feedback-looping through this wrapper.
    if (typeof Platforms !== "undefined" && typeof Platforms.getMarketSizeForWeek === "function"
            && !Platforms._acMarketSizeWrapped) {
        Platforms._acMarketSizeWrapped = true;
        var _origGetMarketSize = Platforms.getMarketSizeForWeek;
        ACM.getVanillaMarketSize = _origGetMarketSize;
        Platforms.getMarketSizeForWeek = function (a, c, f, d) {
            var result = _origGetMarketSize.call(this, a, c, f, d);
            try {
                if (f && f.flags && f.flags.platformSellerBoosts && a && a.id) {
                    var boost = f.flags.platformSellerBoosts[a.id] || 0;
                    if (boost > 0) result = result * (1 + boost);
                }
            } catch (e) {}
            return result;
        };
    }

    // True while any contributor may still be ramping. The weekly pass
    // below only changes state while a ramp is in progress, so it is skipped
    // otherwise. Armed on every release and unconditionally on load, so the
    // first pass after a load always computes the truth.
    var _anyRamping = true;
    if (GDT && GDT.on && GDT.eventKeys && GDT.eventKeys.saves) {
        GDT.on(GDT.eventKeys.saves.loaded, function () { _anyRamping = true; });
        GDT.on(GDT.eventKeys.saves.newGame, function () { _anyRamping = true; });
    }

    // ── Release hook: register killer apps as platform sellers ──
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var game = e && e.game;
            var company = e && e.company;
            if (!game || !company) return;
            if (game.flags && game.flags.isExtensionPack) return;
            if (!game.platforms || !game.platforms.length) return;
            _anyRamping = true;

            // Use max of review-average (10.25 distinction) and game.score
            // (Layer 1 less-competition boost from nichePlatforms.js). The
            // boost is applied to game.score AFTER Reviews.rateGame returns,
            // so the reviews array is frozen pre-boost.
            var avgScore = ACM.getAverageGameScore(game);
            var rawScore = (typeof game.score === "number") ? game.score : 0;
            var effectiveScore = Math.max(avgScore, rawScore);
            var target = _getBoostForScore(effectiveScore);
            if (target <= 0) return;
            // An exclusive on a platform under 6 % of the market makes the
            // platform itself grow instead (killerApps.js), which is the
            // stronger of the two there.
            if (ACM.killerApp && ACM.killerApp.replacesSeller(company, game)) return;

            if (!company.flags) company.flags = {};
            if (!company.flags.platformSellerBoosts)       company.flags.platformSellerBoosts = {};
            if (!company.flags.platformSellerContributors) company.flags.platformSellerContributors = {};
            if (!game.flags) game.flags = {};

            game.flags.platformSellerActive    = true;
            game.flags.platformSellerTarget    = target;
            game.flags.platformSellerWeeks     = _getRampWeeks(game);
            game.flags.platformSellerDelivered = 0;

            // Register a contributor entry per platform the game shipped on.
            // Each platform tracks its own delivered value because platforms can
            // retire independently while the game continues selling on others.
            //
            // Layer 4 niche scaling: a platform's target is scaled by its
            // current market-share-based multiplier so a niche platform's
            // platform-seller boost has comparable absolute share-gain to a
            // top platform's. Multiplier comes from nichePlatforms.js via
            // ACM.getHiddenGemMultiplier. Cap (+20%) still applies in the
            // weekly tick.
            var currentWeek = company.currentWeek;
            for (var i = 0; i < game.platforms.length; i++) {
                var p = game.platforms[i];
                if (!p || !p.id) continue;
                if (!company.flags.platformSellerContributors[p.id]) {
                    company.flags.platformSellerContributors[p.id] = [];
                }

                var perPlatformTarget = target;
                try {
                    if (typeof ACM.getHiddenGemMultiplier === "function" &&
                        typeof ACM.getVanillaMarketSize === "function") {
                        var sharePct = _computeNicheSharePct(p, currentWeek, company);
                        var nicheMult = ACM.getHiddenGemMultiplier(sharePct);
                        perPlatformTarget = target * nicheMult;
                    }
                } catch (e) {}

                company.flags.platformSellerContributors[p.id].push({
                    gameId:    game.id,
                    gameTitle: game.title,
                    score:     effectiveScore,
                    target:    perPlatformTarget,
                    delivered: 0
                });
            }
        } catch (err) {}
    });

    // ── Mod lines under the picker's hints ──
    // Vanilla places every text of a picker row absolutely (layout.css: title
    // at 10 px, costs 30-70, audience match 100, genre match 120). The genre
    // match breaks after its first genre and wraps again when the rest is
    // long, so it can reach about 185 px of the 200 px row, and the mod's
    // lines at fixed positions (seller boost at 155, partner at the foot) sat
    // on top of it. The lines are stacked under the lowest vanilla text
    // instead, and the row grows when they do not fit; Draggable measures the
    // list again on every press. TAG builds its own rows with the lines in
    // the flow.
    var PICKER_TEXTS = [".platformTitle", ".cost", ".marketShare", ".licenseCost", ".audienceHints", ".genreHints"];
    var PICKER_LINES = [".acPSPickerBadge", ".acPtTag"];
    var topInRow = function (el, row) {
        var y = 0;
        while (el && el !== row) { y += el.offsetTop; el = el.offsetParent; }
        return el === row ? y : -1;
    };
    var stackPickerRow = function (row) {
        var lines = [];
        for (var i = 0; i < PICKER_LINES.length; i++) {
            var line = row.querySelector(PICKER_LINES[i]);
            if (line) lines.push(line);
        }
        if (!lines.length) return true;
        row.style.height = "";
        var base = row.offsetHeight;
        if (!base) return false;
        var bottom = 0;
        for (var t = 0; t < PICKER_TEXTS.length; t++) {
            var el = row.querySelector(PICKER_TEXTS[t]);
            if (!el || !el.offsetHeight) continue;
            var top = topInRow(el, row);
            if (top >= 0) bottom = Math.max(bottom, top + el.offsetHeight);
        }
        var y = bottom + 2;
        for (var k = 0; k < lines.length; k++) {
            lines[k].style.top = y + "px";
            lines[k].style.bottom = "auto";
            y += lines[k].offsetHeight + 1;
        }
        if (y + 8 > base) row.style.height = (y + 8) + "px";
        return true;
    };
    var _stackTries = 0;
    var stackPickerLines = function () {
        if (document.body && /\bacTagMod\b/.test(document.body.className)) return;
        var rows = document.querySelectorAll(".platformButton"), pending = false;
        for (var i = 0; i < rows.length; i++) {
            try { if (!stackPickerRow(rows[i])) pending = true; } catch (e) {}
        }
        // A row that is not laid out yet (the overlay still hidden) is
        // measured again shortly.
        if (pending && ++_stackTries <= 5) setTimeout(stackPickerLines, 80);
        else _stackTries = 0;
    };
    ACM.stackPickerLines = stackPickerLines;

    // ── Platform picker badge ──
    // Annotates each platform row in the "Pick Platform" overlay with its
    // current platform-seller boost. Lets the player see during platform
    // selection which consoles their previous hits have boosted, so they
    // can choose where to stack further releases.
    //
    // Vanilla builds the picker DOM inside PlatformShim.execUnsafeLocalFunction
    // wrapped in pickPlatformClick. Patch wraps the outer function and runs a
    // setTimeout(0) DOM walk after the picker is populated, matching rows by
    // their .platformTitle text against Platforms.allPlatforms +
    // licencedPlatforms to recover platform.id.
    if (typeof UI !== "undefined" && typeof UI.pickPlatformClick === "function") {
        ACM.patch(UI, "pickPlatformClick", function (original, a) {
            original(a);
            setTimeout(function () {
                try {
                    var company = GameManager.company;
                    if (!company || !company.flags) return;
                    var boosts = company.flags.platformSellerBoosts || {};
                    var contribs = company.flags.platformSellerContributors || {};
                    var allPlatforms = (Platforms.allPlatforms || [])
                        .concat(company.licencedPlatforms || []);

                    $(".listContainer .platformTitle").each(function () {
                        var $title = $(this);
                        var name = $title.text();
                        if (!name) return;

                        var p = null;
                        for (var i = 0; i < allPlatforms.length; i++) {
                            if (allPlatforms[i] && allPlatforms[i].name === name) {
                                p = allPlatforms[i]; break;
                            }
                        }
                        if (!p || !p.id) return;

                        var contribList = contribs[p.id] || [];
                        if (!contribList.length) return;

                        var boost = boosts[p.id] || 0;
                        var pct = boost * 100;
                        var displayText;
                        // Decimals take the system's separator, as vanilla's
                        // number formatting does (codeNw.js toLocaleString patch).
                        var decSep = (0.5).toLocaleString().charAt(1) === "," ? "," : ".";
                        var dec = function (s) { return String(s).replace(".", decSep); };
                        if (pct < 0.5) {
                            displayText = "★ " + "Platform seller boost: ramping".localize();
                        } else {
                            displayText = "★ " + "Platform seller boost: +{0}%".localize()
                                .format(pct < 1 ? dec(pct.toFixed(1)) : Math.round(pct));
                        }

                        // Build tooltip listing contributors
                        var tooltipLines = ["Platform sellers boosting this platform: {0}"
                            .localize().format(contribList.length)];
                        for (var ci = 0; ci < contribList.length; ci++) {
                            var c = contribList[ci];
                            var deliveredPct = c.target > 0
                                ? Math.round(c.delivered / c.target * 100) : 0;
                            var scoreStr = typeof c.score === "number" ? dec(c.score.toFixed(2)) : "?";
                            tooltipLines.push("  - " + (deliveredPct >= 100
                                ? "{0} (score {1}, full)".localize().format(c.gameTitle, scoreStr)
                                : "{0} (score {1}, ramping {2}%)".localize().format(c.gameTitle, scoreStr, deliveredPct)));
                        }

                        // Drop existing badge if patch runs twice
                        var $row = $title.closest("div").has(".marketShare");
                        if (!$row.length) $row = $title.parent();
                        $row.find(".acPSPickerBadge").remove();

                        var $marketShare = $row.find(".marketShare");
                        var $badge = $('<div class="acPSPickerBadge green"></div>')
                            .text(displayText)
                            .attr("title", tooltipLines.join("\n"))
                            .css({
                                "font-weight": "bold",
                                "font-size":   "0.85em",
                                "margin-top":  "2px"
                            });

                        if ($marketShare.length) {
                            $marketShare.after($badge);
                        } else {
                            $row.append($badge);
                        }
                    });
                    stackPickerLines();
                } catch (e) {}
            }, 0);
        }, "platformSellerPicker");
    }

    // ── Weekly tick: advance ramp and recompute capped boost per platform ──
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.flags) return;
            var contribsByPlatform = company.flags.platformSellerContributors;
            if (!contribsByPlatform) return;
            if (!_anyRamping) return;
            if (!company.flags.platformSellerBoosts) company.flags.platformSellerBoosts = {};

            // gameId → game lookup to locate ramp state on the gameLog entry.
            var games = {};
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                if (log[i] && log[i].id) games[log[i].id] = log[i];
            }

            var stillRamping = false;
            for (var platformId in contribsByPlatform) {
                if (!contribsByPlatform.hasOwnProperty(platformId)) continue;
                var contribs = contribsByPlatform[platformId];
                var sum = 0;
                for (var j = 0; j < contribs.length; j++) {
                    var c = contribs[j];
                    if (c.delivered < c.target) {
                        var g = games[c.gameId];
                        if (g && g.flags && g.flags.platformSellerActive
                            && g.flags.platformSellerWeeks > 0) {
                            var step = c.target / g.flags.platformSellerWeeks;
                            c.delivered = Math.min(c.target, c.delivered + step);
                        } else if (!g && c.weeks > 0) {
                            // Contributors without a gameLog entry (rival hits
                            // registered by rivals.js) carry their own ramp length.
                            c.delivered = Math.min(c.target, c.delivered + c.target / c.weeks);
                        }
                        if (c.delivered < c.target) stillRamping = true;
                    }
                    sum += c.delivered;
                }
                // Cap; surplus contributions are silently wasted.
                company.flags.platformSellerBoosts[platformId] = Math.min(BOOST_CAP, sum);
            }

            // Mark games inactive once all their contributor entries are full.
            for (var k = 0; k < log.length; k++) {
                var lg = log[k];
                if (!lg || !lg.flags || !lg.flags.platformSellerActive) continue;
                if (!lg.platforms) continue;
                var allFull = true;
                for (var pp = 0; pp < lg.platforms.length; pp++) {
                    var plat = lg.platforms[pp];
                    if (!plat || !plat.id) continue;
                    var arr = contribsByPlatform[plat.id];
                    if (!arr) continue;
                    for (var q = 0; q < arr.length; q++) {
                        if (arr[q].gameId === lg.id && arr[q].delivered < arr[q].target) {
                            allFull = false;
                            break;
                        }
                    }
                    if (!allFull) break;
                }
                if (allFull) {
                    lg.flags.platformSellerActive = false;
                    lg.flags.platformSellerDelivered = lg.flags.platformSellerTarget;
                }
            }
            _anyRamping = stillRamping;
        } catch (err) {}
    });
})();


// Defensive drawImage wrapper.
//
// A broken image (HTMLImageElement whose src failed to load) thrown into
// CanvasRenderingContext2D.drawImage raises InvalidStateError. Vanilla GDT
// does not catch this — it bubbles through the rendering pipeline, soft-
// locking the game (e.g. during G3 convention rendering when a console icon
// fails to load). This patch swallows ONLY that specific error so the missing
// image is skipped silently; every other error propagates normally.
//
// The error that soft-locked G3: "InvalidStateError: Failed to execute
// 'drawImage' on 'CanvasRenderingContext2D': The HTMLImageElement provided
// is in the 'broken' state."
//
// A missing image (undefined or null) is skipped too (statistics 2026-10-16,
// 6.3.0: "Type error" from VisualsManager.getSubImage, which draws
// GameDev.ResourceManager.resources[key] for a staff member's desk, keyboard
// and PC; the resource for the office was not loaded). The call came from
// Staff.save via getCharacterOverlay, so the throw aborted the whole save.
// The skipped part stays transparent. The first skip per session is shared
// with its stack (errorRecovery's ACM.shareError).
(function () {
    if (typeof CanvasRenderingContext2D === "undefined") return;
    var proto = CanvasRenderingContext2D.prototype;
    if (!proto || !proto.drawImage || proto._acDrawImageWrapped) return;
    var orig = proto.drawImage, shared = false;
    proto.drawImage = function (img) {
        if (img == null) {
            if (!shared && window.ACM && ACM.shareError) {
                shared = true;
                try {
                    ACM.shareError({ date: new Date().toISOString(), msg: "drawImage without an image",
                        location: "code_after.js", stack: String(new Error("drawImage without an image").stack || "") });
                } catch (eS) {}
            }
            return;
        }
        try {
            return orig.apply(this, arguments);
        } catch (e) {
            if (e && e.name === "InvalidStateError") return;
            throw e;
        }
    };
    proto._acDrawImageWrapped = true;
})();


// Slider Percentage Display
(function () {
    function isTagActive() { return typeof window.tagMod !== 'undefined'; }

    $('head').append($('<style>').text([
        // Vanilla only - handle text display
        '.focusSlider .ui-slider-handle {',
        '    display: block !important;',
        '    font-size: 7pt !important; font-weight: bold !important;',
        '    color: #333 !important; line-height: 20px !important;',
        '    text-align: center !important;',
        '}',
        // Bar % label (vanilla only - TAG already shows its own)
        '.featureDurationPreview { position: relative; overflow: hidden; }',
        '.featureDurationPreview::after {',
        '    content: attr(data-pct);',
        '    position: absolute; top:50%; left:50%;',
        // Chromium 30 only honours the prefixed transform; without it the
        // label sat at the 50/50 corner instead of centred on the bar.
        '    -webkit-transform: translate(-50%,-50%);',
        '    transform: translate(-50%,-50%);',
        '    font-size: 9pt; font-weight: bold; color: #fff;',
        '    text-shadow: 0 1px 3px rgba(0,0,0,0.6);',
        '    pointer-events: none; white-space: nowrap;',
        '}'
    ].join('\n')));

    // "Original Game Sliders" also takes the bar's labels away.
    function isSliderPctEnabled() {
        try {
            var s = GDT.getDataStore('allconsoles2026').settings;
            return s['slider-pct'] !== false && s['original-sliders'] !== true;
        } catch(e) { return true; }
    }

    // The handle labels (each area's share of the stage, coloured by the
    // review's focus rules) are written by engineDesignUI.js.

    // Vanilla's staff part of the preview looks up each staff member's
    // workload bar in a list that UI.showFeatureList empties and the dialog's
    // onOpen fills (UI._updateStaffListForFeatures). A call before the list
    // is built (another mod calling the preview inside its own showFeatureList
    // wrapper; the statistics had it on 6.2.0: "Cannot read property
    // 'workLoadElement' of null") found nobody and threw, so the feature
    // list never opened. Such a call is skipped; onOpen runs the preview
    // again once the list exists. The dialog's list on screen is not a safe
    // test on its own: on 6.4.0 (2026-10-20, TAG, three times) the same error
    // came with rows still in the DOM, most likely the previous feature
    // dialog's while it closed, after showFeatureList had already emptied
    // vanilla's own list. That error is caught as well and the call skipped;
    // the first per session is reported.
    function _staffListMissing() {
        var g = GameManager.company && GameManager.company.currentGame;
        if (!g || !g.isStaffResponsibilityEnabled || !g.isStaffResponsibilityEnabled()) return false;
        return $('.simplemodal-data .staffListContainer').children().length === 0;
    }
    var _staleListReported = false;

    // Bar percentages - vanilla only
    ACM.patch(UI, "_updateFeatureFocusPreview", function (original) {
        try { if (_staffListMissing()) return; } catch (eM) {}
        var pcts = UI._getSelectedFeaturePercentages();
        try { original(); }
        catch (eP) {
            if (!/workLoadElement/.test(String((eP && eP.message) || eP))) throw eP;
            if (!_staleListReported && window.ACM && ACM.shareError) {
                _staleListReported = true;
                try {
                    ACM.shareError({ date: new Date().toISOString(), msg: "Feature preview before the staff list", location: "code_after.js",
                        stack: "rows " + $('.simplemodal-data .staffListContainer').children().length + ", staff " + GameManager.company.staff.length +
                            ", modals " + $('.simplemodal-data').length + "\n" + String((eP && eP.stack) || "") });
                } catch (eS) {}
            }
            return;
        }
        try {
            if (!isTagActive() && isSliderPctEnabled()) {
                for (var i = 0; i < 3; i++) {
                    var p = pcts && pcts[i];
                    if (typeof p === 'number' && isFinite(p)) {
                        $('.featurePreview' + (i + 1)).attr('data-pct', Math.round(p) + '%');
                    }
                }
            } else {
                for (var i = 0; i < 3; i++) {
                    $('.featurePreview' + (i + 1)).removeAttr('data-pct');
                }
            }
        } catch (e) {}
    }, "sliderPct");
})();

// NEW GAME SCREEN PATCHES
// Auto-open Advanced Options panel on the new game screen.
// The panel starts with featureSelectionPanelHiddenState - it is removed in onOpen
// so players always see Game Length / Pirate Mode without having to click the gear.
// Also adds "45 years (real-time)" game length and "Pirate Mode Light (ACM)" pirate mode.
//
// CSS fix: vanilla relies on z-index:-1 to tuck the panel behind the modal in
// HiddenState. TAG mod (and possibly others) alter the stacking context so the
// panel only slides left instead of disappearing. Forcing visibility:hidden in
// HiddenState guarantees the cog toggle visibly hides the panel for all users.
(function () {
    var _panelCss = document.createElement('style');
    _panelCss.type = 'text/css';
    _panelCss.innerHTML =
        '#newGameView .featureSelectionPanel.featureSelectionPanelHiddenState{' +
            'visibility:hidden!important;' +
            '-webkit-transition:visibility 0s,margin-left 0.08s linear!important;' +
            'transition:visibility 0s,margin-left 0.08s linear!important;' +
        '}' +
        '#newGameView .featureSelectionPanel.featureSelectionShowState{' +
            'visibility:visible!important;' +
            '-webkit-transition:visibility 0s,margin-left 0.08s linear!important;' +
            'transition:visibility 0s,margin-left 0.08s linear!important;' +
        '}' +
        // Vanilla-only scroll box for the options rows (see ngApply).
        '#newGameView .acNgScroll{overflow-y:auto;overflow-x:hidden;}';
    document.head.appendChild(_panelCss);

    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        if (selector === '#newGameView' && opts) {
            var _origOnOpen = opts.onOpen;
            opts.onOpen = function () {
                // original() runs first; the customisations below are wrapped
                // in try/catch so a fault there cannot compound a failed
                // original().
                if (_origOnOpen) {
                    try { _origOnOpen.apply(this, arguments); } catch (e) { }
                }
                try {
                    var $panel = $('#newGameView .featureSelectionPanel');
                    $panel.removeClass('featureSelectionPanelHiddenState')
                          .addClass('featureSelectionShowState');
                    var $sel = $('#gameLengthSelection');
                    if ($sel.length) {
                        var $opt42 = $sel.find('option[value="1.4"]');
                        if ($opt42.length && $opt42.text().indexOf('(') === -1) {
                            $opt42.text('42 years (extended)'.localize());
                        }
                        if ($sel.find('option[value="1.5"]').length === 0) {
                            $sel.append($('<option value="1.5"></option>').text('45 years (real-time)'.localize()));
                        }
                        // 50 years: 45 years was the second most played
                        // length in the statistics (43 of 97 saves, none on
                        // 30), so a longer option is offered. 1.66667 = 50/30,
                        // written like vanilla's 1.16667 for 35 years.
                        if ($sel.find('option[value="1.66667"]').length === 0) {
                            $sel.append($('<option value="1.66667"></option>').text('50 years (marathon)'.localize()));
                        }
                    }
                    // The company-setup dialog renders needlessly small even
                    // though it is the only thing on screen. Zoom it up 30%
                    // in vanilla and TAG alike (zoom relayouts at target size
                    // on Chromium 30, so text stays sharp; same technique as
                    // superEvent viewport fit).
                    {
                        var ngEl = $("#newGameView")[0];
                        if (ngEl) {
                            // Zoom is set adaptively in the centering block
                            // below, after the panel size is known.
                            // The gear duplicates the ESC settings entry and
                            // clutters the setup card.
                            $(ngEl).find(".configButton").hide();
                            // The options panel holds core choices, not
                            // advanced ones: retitle it, widen it and align
                            // its bottom edge with the window.
                            var $ngPanel = $(ngEl).find(".featureSelectionPanel");
                            if ($ngPanel.length) {
                                $ngPanel.css({ width: "340px", height: "560px" });
                                var $ngTitle = $ngPanel.find(".windowTitle").first();
                                if ($ngTitle.length) $ngTitle.text("Game Options".localize());
                            }
                            // Re-center every open: simplemodal rebuilds its
                            // container per open and centers only the plain
                            // 600px window. The correction is DELTA-based
                            // (nudge current left by the union's offset from
                            // the viewport center) and runs again after the
                            // windowStyle open transition: measuring during
                            // the scale animation gave a skewed gBCR, which
                            // left the dialog a few pixels off-center.
                            var $ngCont = $(ngEl).closest(".simplemodal-container");
                            if ($ngCont.length) {
                                var ngc = $ngCont[0];
                                ngc.style.width = "auto";
                                ngc.style.height = "auto";
                                // Probe-verified margin-delta centering: the unzoomed
                                // container's gBCR is real pixels, margin nudges move
                                // it exactly, and the method is immune to GDT's
                                // ultrawide wrapper offsets (absolute left/top math
                                // drifted there). Fully synchronous: no frame can
                                // paint an uncentered state, so no timers needed.
                                ngc.style.webkitTransition = "none";
                                ngc.style.transition = "none";
                                // Adaptive zoom + union centering, as ONE pass that
                                // runs immediately and twice more after the open
                                // transition. The options panel turns visible LATER
                                // in the open flow than this onOpen, so a single
                                // early pass computed the zoom with zero overhang
                                // (viewport overflow at 1024x768) and centered a
                                // union ~150px off (both found by the autopilot's
                                // rect metrics). Every calculation is delta-based
                                // or written only on change, so re-runs converge.
                                var ngApply = function () {
                                    // Dropdown width is THEME-dependent: a
                                    // select auto-sizes to its own font, and
                                    // TAG renders a larger font in a narrower
                                    // box, so "35 years (recommended)" and
                                    // "Pirate Mode Light (ACM)" were clipped
                                    // mid-word while the panel still had
                                    // ~140px to spare (visible in the
                                    // TAG-vs-vanilla capture pair of the
                                    // setup screen). Filling the panel width fixes
                                    // every theme at once. Applied inside
                                    // ngApply because the Platform Set
                                    // dropdown is injected by a separate
                                    // patch whose order is not guaranteed;
                                    // the repeat passes catch it either way.
                                    if ($ngPanel.length) {
                                        $ngPanel.find("select").css({
                                            width: "96%",
                                            "max-width": "96%",
                                            "-webkit-box-sizing": "border-box",
                                            "box-sizing": "border-box"
                                        });
                                    }
                                    // The panel has no scroll container in
                                    // vanilla or TAG: its rows are direct
                                    // children of a fixed-height panel, so in
                                    // vanilla Platform Set, Rival Studios and
                                    // Multiplayer ran out below the border and
                                    // off screen at 1080p (syncprobe capture
                                    // 2026-10-05). The rows move into a scroll
                                    // box under the title; rows other patches
                                    // add later land next to their anchors
                                    // inside it, stray ones are moved in on the
                                    // next pass.
                                    if ($ngPanel.length) {
                                        var ngP = $ngPanel[0];
                                        var $ngScroll = $ngPanel.children(".acNgScroll");
                                        if (!$ngScroll.length) $ngScroll = $('<div class="acNgScroll"></div>').appendTo(ngP);
                                        $ngPanel.children().not(".windowTitle").not($ngScroll).appendTo($ngScroll);
                                        // Both rects are inside the zoomed view,
                                        // so their difference is layout pixels
                                        // like clientHeight.
                                        var ngTop = $ngScroll[0].getBoundingClientRect().top - ngP.getBoundingClientRect().top;
                                        if (ngP.clientHeight > 0 && ngTop > 0) {
                                            var ngH = Math.max(200, Math.floor(ngP.clientHeight - ngTop - 12)) + "px";
                                            if ($ngScroll[0].style.height !== ngH) $ngScroll[0].style.height = ngH;
                                        }
                                    }
                                    // Overhang: the options panel hangs outside the
                                    // window box. offsetWidth ignores zoom, so the
                                    // base is stable across reopens.
                                    var ngOverhang = 0;
                                    if ($ngPanel.length && $ngPanel.is(":visible")) {
                                        var ngPw = $ngPanel[0].offsetWidth;
                                        var ngPml = parseFloat(window.getComputedStyle($ngPanel[0]).marginLeft) || 0;
                                        ngOverhang = Math.max(0, ngPw + ngPml);
                                    }
                                    // 1.3 covers readability at 1080p; on high
                                    // resolutions the global UI scale takes over,
                                    // on small viewports the union clamps it
                                    // (1024x768 lands at about 1.05). Below 1
                                    // only when even vanilla size does not fit
                                    // (a scaled laptop's 1093x614), down to 0.6.
                                    var ngBaseW = ngEl.offsetWidth + ngOverhang;
                                    var ngWanted = Math.max(1.3, (window.ACM && ACM.getUiScale) ? ACM.getUiScale() : 1);
                                    var ngZoom = Math.min(ngWanted,
                                        (window.innerWidth - 24) / ngBaseW,
                                        (window.innerHeight - 24) / ngEl.offsetHeight);
                                    ngZoom = Math.max(0.6, Math.floor(ngZoom * 100) / 100);
                                    if (ngEl.style.zoom !== String(ngZoom)) ngEl.style.zoom = String(ngZoom);
                                    // Union centering: the container rect is real
                                    // pixels; the options panel lives INSIDE the
                                    // zoomed element, so its gBCR is zoom-divided
                                    // (probe-verified) and its real right edge is
                                    // rect.right * ngZoom.
                                    var ngRect = ngc.getBoundingClientRect();
                                    if (ngRect.width <= 40) return;
                                    var ngRight = ngRect.right;
                                    if ($ngPanel.length && $ngPanel.is(":visible")) {
                                        var ngPr = $ngPanel[0].getBoundingClientRect();
                                        if (ngPr.right * ngZoom > ngRight) ngRight = ngPr.right * ngZoom;
                                    }
                                    var ngUnionW = ngRight - ngRect.left;
                                    var ngDx = Math.round((window.innerWidth - ngUnionW) / 2 - ngRect.left);
                                    var ngDy = Math.round((window.innerHeight - ngRect.height) / 2 - ngRect.top);
                                    if (Math.abs(ngDx) > 1 || Math.abs(ngDy) > 1) {
                                        var ngCs = window.getComputedStyle(ngc);
                                        var ngMl = parseFloat(ngCs.marginLeft); if (isNaN(ngMl)) ngMl = 0;
                                        var ngMt = parseFloat(ngCs.marginTop); if (isNaN(ngMt)) ngMt = 0;
                                        ngc.style.marginLeft = (ngMl + ngDx) + "px";
                                        ngc.style.marginTop = (ngMt + ngDy) + "px";
                                    }
                                };
                                ngApply();
                                setTimeout(ngApply, 120);
                                setTimeout(ngApply, 400);
                            }
                        }
                    }
                    var $pm = $('#pirateModeSelection');
                    if ($pm.length) {
                        if ($pm.find('option[value="realistic"]').length === 0) {
                            $pm.append($('<option value="realistic"></option>').text('Pirate Mode Light (ACM)'.localize()));
                        }
                        // Vanilla labels Off "(recommended)", which pulled
                        // players away from Light, the default that keeps the
                        // pirate stories and features. Plain "Off" keeps the
                        // label neutral.
                        $pm.find('option[value="off"]').text('Off'.localize());
                        $pm.val('realistic');
                        window._acPiracyDropdown = 'realistic';
                        $pm.off('change.acPiracy').on('change.acPiracy', function () {
                            window._acPiracyDropdown = $(this).val();
                            ACM.syncPirateDescription();
                        });
                        ACM.syncPirateDescription();
                    }
                    // Vanilla gives the setup no way back but ESC, which
                    // opens the main menu over it (window keydown 27 ->
                    // UI.toggleMainMenu); a player who does not know that is
                    // stuck in the form. The game's own close button, added
                    // here, does the same as ESC. Vanilla's toggle flag can
                    // still count the menu New was pressed from as open, so
                    // the first toggle then only closes that (as the first ESC
                    // does) and a second one opens it. TAG's menu is its
                    // splash screen, not a dialog: open while the body lacks
                    // TAG's splash-screen-closed class.
                    var $ngBox = $('#newGameView').closest('.simplemodal-container');
                    if ($ngBox.length && UI.closeButtonTemplate) {
                        $ngBox.children('.acNgBack').remove();
                        var $ngBack = $(UI.closeButtonTemplate).addClass('acNgBack')
                            .attr('title', 'Main Menu'.localize()).css('z-index', 5000);
                        $ngBack.on('click', function () {
                            try { Sound.click(); } catch (eS) { }
                            var menuOpen = function () {
                                if (typeof tagMod !== 'undefined') return !$('body').hasClass('splash-screen-closed');
                                try { return $('#mainMenu').dialog('isOpen') === true; } catch (eM) { return false; }
                            };
                            try { UI.toggleMainMenu(); } catch (e1) { }
                            if (!menuOpen()) { try { UI.toggleMainMenu(); } catch (e2) { } }
                        });
                        $ngBox.append($ngBack);
                    }
                } catch (e) { }
            };
        }
        return original(selector, opts);
    }, "newGameView");
})();

// ─────────────────────────────────────────────────────────────────────────
// OLD ENGINE EVENT – amounts that follow the studio and the engine
//
// The event is vanilla's own (DecisionNotifications.OldEngine): a random
// event from year 10 for an unsold engine older than 240 weeks. Vanilla
// pays 2-7 % of the fans capped at 20 000 for Give it away, and 2-3.5 times
// that figure in money for Sell it (half the time three times as much), so
// from the middle of the game on the choice was worth almost nothing.
// Statistics 2026-10-16: 495 answers in 102 saves (about five per save),
// 92 % Give it away, 7 % Sell it, 1 % Refuse. Vanilla's Refuse branch also
// computes "-1*d" without storing it, so the notice that says fans were
// lost added them instead.
//
// The popup and the result texts stay vanilla's (translated in every
// language); only the amounts change:
//   q      = record of the engine: average score of the games built on it,
//            0 at 5 or lower, 1 at 9 or higher, 0 without games
//   d      = fans x (0.6 % + 1.2 % x q + 0.6 % x random), at least 1 000
//   Give   = +d fans, 40 % of the time x1.5; costs 1-2 % of what the
//            engine cost to build, at least 2 000
//   Sell   = max(25 % of the engine's cost, revenue of its games x
//            (0.5 % + 1.5 % x q)) x 1-1.5, 25 % of the time x1.5, at least
//            10 000; fans +d/5 or -d/5 (50/50, as vanilla)
//   Refuse = 30 % of the time -d fans, as vanilla's text says
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var OE = {
        FAN_MIN: 1000, FAN_BASE: 0.006, FAN_RECORD: 0.012, FAN_RANDOM: 0.006,
        GIVE_OUTSTANDING: 0.4, GIVE_OUTSTANDING_MULT: 1.5,
        GIVE_COST_MIN: 2000, GIVE_COST_SHARE: 0.01,
        SELL_MIN: 10000, SELL_COST_SHARE: 0.25,
        SELL_REV_BASE: 0.005, SELL_REV_RECORD: 0.015,
        SELL_BIG_DEAL: 0.25, SELL_BIG_MULT: 1.5,
        REFUSE_CHANCE: 0.3
    };

    // Games carry a live `engine` reference (Game.save writes engine_id and
    // Company.load relinks it); `engineId` is a fallback for saves that may
    // carry one.
    function engineRecord(company, engine) {
        var games = (company.gameLog || []).filter(function (g) {
            if (!g) return false;
            if (g.engine && g.engine.id == engine.id) return true;
            return typeof g.engineId !== "undefined" && g.engineId == engine.id;
        });
        var revenue = 0, scoreSum = 0;
        for (var i = 0; i < games.length; i++) {
            var g = games[i];
            var r = (isFinite(g.revenue) && g.revenue > 0) ? g.revenue
                : ((isFinite(g.totalSalesCash) && g.totalSalesCash > 0) ? g.totalSalesCash : 0);
            revenue += r;
            var s = (window.ACM && ACM.getAverageGameScore) ? ACM.getAverageGameScore(g) : g.score;
            scoreSum += isFinite(s) ? s : 0;
        }
        var q = games.length ? Math.max(0, Math.min(1, (scoreSum / games.length - 5) / 4)) : 0;
        return { games: games.length, revenue: revenue, q: q };
    }

    // One choice's result; rnd is the company's seeded random.
    function outcome(company, engine, choice, rnd) {
        var rec = engineRecord(company, engine);
        var fans = Math.max(0, company.fans || 0);
        var built = (isFinite(engine.costs) && engine.costs > 0) ? engine.costs : 0;
        var d = Math.max(OE.FAN_MIN, fans * (OE.FAN_BASE + OE.FAN_RECORD * rec.q + OE.FAN_RANDOM * rnd()));
        var res = { record: rec, fans: 0, cash: 0, mood: null };
        if (choice === 0) {
            res.mood = "positive";
            res.fans = d;
            if (rnd() < ACM.luck.win(OE.GIVE_OUTSTANDING, company)) { res.fans *= OE.GIVE_OUTSTANDING_MULT; res.mood = "outstanding"; }
            res.cash = -Math.max(OE.GIVE_COST_MIN, built * OE.GIVE_COST_SHARE * (1 + rnd()));
        } else if (choice === 1) {
            var price = Math.max(built * OE.SELL_COST_SHARE,
                rec.revenue * (OE.SELL_REV_BASE + OE.SELL_REV_RECORD * rec.q));
            price *= 1 + 0.5 * rnd();
            if (rnd() < ACM.luck.win(OE.SELL_BIG_DEAL, company)) price *= OE.SELL_BIG_MULT;
            res.cash = ACM.luck.pay(Math.max(OE.SELL_MIN, price), company);
            res.mood = "mixed";
            res.fans = d / 5;
            if (rnd() < 1 - ACM.luck.win(0.5, company)) { res.mood = "negative"; res.fans = -res.fans; }
        } else if (rnd() < 1 - ACM.luck.win(1 - OE.REFUSE_CHANCE, company)) {
            res.fans = -d;
        }
        res.fans = Math.round(res.fans);
        res.cash = Math.round(res.cash / 100) * 100;
        return res;
    }

    // Vanilla's complete with the amounts above; the texts are the same
    // localized strings vanilla uses ("stirr" is vanilla's key).
    function complete(choice) {
        var company = GameManager.company;
        var engine = company.engines.first(function (e) { return e.id == company.flags.engineEventId; });
        if (!engine) return;
        engine.isSold = choice !== 2;
        var res = outcome(company, engine, choice, function () { return company.getRandom(); });
        var header = "Old Engine".localize();
        if (choice !== 0 && choice !== 1) {
            if (res.fans < 0) {
                var lost = new Notification({
                    header: header,
                    text: "Boss, it seems the fans who requested that we open source {0} were particularly upset with our decision and have caused quite a negative stirr. We've lost {1} fans.".localize().format(engine.name, UI.getShortNumberString(-res.fans)),
                    weeksUntilFired: 0.2 + 0.3 * company.getRandom()
                });
                lost.adjustFans(res.fans);
                company.notifications.push(lost);
            }
            return;
        }
        var verb = choice === 0 ? "give away".localize() : "sell".localize();
        var fansPart = (res.fans > 0 ? "gained".localize() : "lost".localize()) + " " + UI.getShortNumberString(Math.abs(res.fans));
        // Vanilla printed the giveaway cost with its minus sign ("it cost us -3K").
        var cashPart = (res.cash < 0 ? "it cost us {0}".localize() : "we made {0}".localize("{0} is amount of money"))
            .format(UI.getShortNumberString(Math.abs(res.cash)));
        var n = new Notification({
            header: header,
            text: "Boss, our recent decision to {0} our engine {1} was met with {2} responses from fans. Overall we {3} fans and {4}.".localize()
                .format(verb, engine.name, res.mood.localize(), fansPart, cashPart),
            weeksUntilFired: 0.3 + 0.9 * company.getRandom()
        });
        n.adjustCash(res.cash, header);
        n.adjustFans(res.fans);
        company.notifications.push(n);
    }

    if (typeof DecisionNotifications !== "undefined" && DecisionNotifications.OldEngine &&
        typeof DecisionNotifications.OldEngine.complete === "function" && !DecisionNotifications.OldEngine._acOldEngine) {
        var ev = DecisionNotifications.OldEngine;
        var vanillaComplete = ev.complete;
        ev.complete = function (choice) {
            try {
                return complete(choice);
            } catch (e) {
                if (window.ACM && ACM.logDebug) ACM.logDebug("Old Engine", String(e && e.message || e));
                return vanillaComplete.call(this, choice);
            }
        };
        ev._acOldEngine = true;
    }
    if (window.ACM) ACM.oldEngine = { OE: OE, record: engineRecord, outcome: outcome };
})();

// ─────────────────────────────────────────────────────────────────────────
// SECURITY UPGRADE – a price that follows the studio, and a break-in after a no
//
// The event is vanilla's own (DecisionNotifications.securityUpgrade, id
// "securityUpgrade1"): a random event once the studio has two or more staff,
// where an employee asks for 50K of security upgrades. Yes paid 50K and gave
// that employee +0.3 efficiency; No gave -0.3 and let the event come back
// later. Nothing else in the game read the flag: the upgrade protected
// against nothing, and 205 of 212 answers in the statistics were yes
// (2026-10-17). The id hints at a second step (like airCon1/airCon2) that
// was never made. With a pirate mode on (full or Light) the leaked game is
// pirated twice as much, and its game report says so (reviewInsights.js).
//
// The price follows the studio like the hardware upgrades (15,000 per desk x 1.5 per office after the second, at
// least vanilla's 50K), and a no leaves the office open to a break-in. From
// 12 weeks after the no, while a game is in development, there is a 2%
// chance per week (at most one break-in per 48 weeks) that the office is
// robbed: equipment worth 75% of the quote is gone and a build of the game
// leaks (hype -30%). The same employee then asks again with vanilla's own
// buttons, so no new strings need translating; the texts are English like
// the mod's other events.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var SEC = { PER_DESK: 15000, LEVEL_STEP: 1.5, MIN: 50000, GRACE_WEEKS: 12, COOLDOWN_WEEKS: 48,
        WEEKLY_CHANCE: 0.02, LOSS_SHARE: 0.75, MIN_LOSS: 25000, HYPE_LOSS: 0.3, MORALE: 0.3 };

    function quote(company) {
        var desks = (company.staff && company.staff.length) || 1;
        var p = SEC.PER_DESK * desks * Math.pow(SEC.LEVEL_STEP, Math.max(0, (company.currentLevel || 1) - 2));
        return Math.max(SEC.MIN, Math.round(p / 5000) * 5000);
    }
    var SEC_IMG = (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/";
    function asker(company) {
        var staff = company.staff || [];
        var id = company.flags.securityUpgradeStaffRef;
        var s = staff.first ? staff.first(function (x) { return x && x.id === id; }) : null;
        if (s) return s;
        var others = staff.slice(1).filter(function (x) { return !!x; });
        return others.length ? others[Math.floor(company.getRandom() * others.length)] : null;
    }
    function answer(company, choice, price) {
        var s = asker(company);
        if (s && s.adjustEfficiency) s.adjustEfficiency(choice === 0 ? SEC.MORALE : -SEC.MORALE);
        var text;
        if (choice === 0) {
            text = "Thanks Boss!\nI will get right to it.".localize();
            company.flags.securityUpgrades = 1;
            company.flags.acSecurityRisk = null;
            company.adjustCash(-price, "security upgrades".localize());
        } else {
            text = "Okay, sorry that I bothered you.".localize();
            if (typeof company.flags.acSecurityRisk !== "number") company.flags.acSecurityRisk = Math.floor(company.currentWeek);
        }
        company.activeNotifications.insertAt(0, new Notification({ header: s ? s.name : "", text: text }));
    }

    var ev = typeof DecisionNotifications !== "undefined" ? DecisionNotifications.securityUpgrade : null;
    if (ev && typeof ev.getNotification === "function" && !ev._acSecurity) {
        var vanillaGet = ev.getNotification, vanillaComplete = ev.complete;
        ev.getNotification = function (company) {
            try {
                var s = company.staff.skip(1).pickRandom();
                company.flags.securityUpgradeStaffRef = s.id;
                var price = quote(company);
                company.flags.acSecurityQuote = price;
                return new Notification({
                    sourceId: "securityUpgrade1",
                    header: s.name,
                    image: SEC_IMG + "security_camera.png",
                    text: "Hi Boss! I have a knack for security and I think we could really do with some security upgrades in our office.\nI have done some research and I think with an investment of {0} we would be a lot safer than we are now.\nWhat do you say?".localize("{0} amount").format(UI.getShortNumberString(price)),
                    options: ["Yes (invest {0})".localize("decision action button").format(UI.getShortNumberString(price)), "No".localize()]
                });
            } catch (e) {
                if (window.ACM && ACM.logDebug) ACM.logDebug("Security upgrade", String(e && e.message || e));
                return vanillaGet.apply(this, arguments);
            }
        };
        ev.complete = function (choice) {
            var company = GameManager.company;
            try {
                var price = company.flags.acSecurityQuote;
                if (!(price > 0)) price = SEC.MIN;
                company.flags.acSecurityQuote = null;
                return answer(company, choice, price);
            } catch (e) {
                if (window.ACM && ACM.logDebug) ACM.logDebug("Security upgrade", String(e && e.message || e));
                return vanillaComplete.call(this, choice);
            }
        };
        ev._acSecurity = true;
    }

    if (typeof GDT !== "undefined" && GDT.addEvent) {
        GDT.addEvent({
            id: "allconsoles2026-break-in",
            // Rolls once per game week; the trigger is not a random event, so
            // vanilla fires it as soon as it returns true.
            trigger: function (company) {
                var f = company.flags;
                if (!f || f.securityUpgrades || typeof f.acSecurityRisk !== "number") return false;
                if (!company.currentGame || !company.staff || company.staff.length < 2) return false;
                var week = Math.floor(company.currentWeek);
                if (week < f.acSecurityRisk + SEC.GRACE_WEEKS) return false;
                if (typeof f.acSecurityLastBreakIn === "number" && week < f.acSecurityLastBreakIn + SEC.COOLDOWN_WEEKS) return false;
                if (f.acSecurityRollWeek === week) return false;
                f.acSecurityRollWeek = week;
                return company.getRandom() < ACM.luck.bad(SEC.WEEKLY_CHANCE, company);
            },
            getNotification: function (company) {
                var f = company.flags, game = company.currentGame;
                f.acSecurityLastBreakIn = Math.floor(company.currentWeek);
                f.acSecurityBreakIns = (f.acSecurityBreakIns || 0) + 1;
                var price = quote(company);
                f.acSecurityQuote = price;
                var loss = Math.max(SEC.MIN_LOSS, Math.round(ACM.luck.cost(price * SEC.LOSS_SHARE, company) / 5000) * 5000);
                var title = game ? game.title : "our game".localize();
                var pirate = !!(f.pirateMode || f.realisticPiracy);
                if (game) {
                    if (typeof game.hypePoints === "number") game.hypePoints = Math.max(0, Math.floor(game.hypePoints * (1 - SEC.HYPE_LOSS)));
                    // Read by the piracy patch (twice the piracy) and by the
                    // game report (reviewInsights.js).
                    if (!game.flags) game.flags = {};
                    game.flags.acLeakedBuild = true;
                }
                var s = asker(company);
                if (s) f.securityUpgradeStaffRef = s.id;
                var n = new Notification({
                    sourceId: "allconsoles2026-break-in",
                    header: s ? s.name : company.name,
                    image: SEC_IMG + "break_in.png",
                    text: (pirate
                        ? "Boss, someone broke into the office last night. They took two computers, and one of them had a build of {0} on it.\nThe build is already going around, and people are judging {0} by a version that is far from done. Once it ships, the pirated copies will have a head start.\n\n-{1} cr. in stolen equipment, -{2}% hype for {0}, twice the piracy.\n\nI can still put in the security upgrades for {3}. Should I?".localize()
                        : "Boss, someone broke into the office last night. They took two computers, and one of them had a build of {0} on it.\nThe build is already going around, and people are judging {0} by a version that is far from done.\n\n-{1} cr. in stolen equipment, -{2}% hype for {0}.\n\nI can still put in the security upgrades for {3}. Should I?".localize())
                        .format(title, UI.getShortNumberString(loss), Math.round(SEC.HYPE_LOSS * 100), UI.getShortNumberString(price)),
                    options: ["Yes (invest {0})".localize("decision action button").format(UI.getShortNumberString(price)), "No".localize()]
                });
                n.adjustCash(-loss, "break-in".localize());
                return n;
            },
            complete: function (choice) {
                var company = GameManager.company;
                var price = company.flags.acSecurityQuote;
                if (!(price > 0)) price = quote(company);
                company.flags.acSecurityQuote = null;
                answer(company, choice, price);
            }
        });
    }
    if (window.ACM) ACM.securityUpgrade = { SEC: SEC, quote: quote };
})();

// Pirate Mode Light patches
// GDT's closeNewGameView sets pirateMode = ("on" === val()), which evaluates to
// false for the "realistic" value. closeNewGameView is patched so that AFTER
// vanilla sets pirateMode = false, it's overridden to true + the
// realisticPiracy flag is set.
// saves.newGame fires BEFORE the new-game form is shown, so it cannot be used here.
(function () {
    // The text under the select is vanilla's warning for the full pirate mode
    // ("severely reduced sales ... Bankruptcy is likely") and stayed there with
    // Light selected. In the first statistics (2026-10-11) 41 of 64 saves
    // played with piracy off. The vanilla text is kept on the element and
    // comes back for On and Off; the new-game view is a fresh clone each time.
    var LIGHT_TEXT = "A lighter pirate mode: piracy takes 1-2 % of a game's sales with excellent copy protection and up to 10-13 % without any. Copy protection costs 70 % less to research and build than in the full pirate mode, but using it can still upset fans, and 'fan mail' will still reach your inbox.";
    ACM.syncPirateDescription = function () {
        try {
            var $sel = $('#pirateModeSelection');
            if (!$sel.length) return;
            var $span = $sel.closest('.centeredButtonWrapper').next('div').find('span').first();
            if (!$span.length) return;
            if ($span.data('acVanillaText') == null) $span.data('acVanillaText', $span.text());
            $span.text($sel.val() === 'realistic' ? LIGHT_TEXT.localize() : $span.data('acVanillaText'));
        } catch (e) {}
    };

    function _applyRealisticPiracy() {
        var c = GameManager.company;
        if (c) {
            if (!c.flags) c.flags = {};
            c.flags.pirateMode = true;
            c.flags.realisticPiracy = true;
            GameManager.pirateMode = true;
        }
    }

    ACM.patch(UI, "closeNewGameView", function (original) {
        // Live select first: the change event can get lost on Chromium 30
        // and the mirror is seeded to "realistic" at injection, so mirror-
        // first discarded a lost player pick (same fix as Platform Set).
        var $pmSel = $('#pirateModeSelection');
        var sel = ($pmSel.length ? $pmSel.val() : null) || window._acPiracyDropdown;
        var isRealistic = (sel === 'realistic');
        original();
        if (isRealistic) {
            try { _applyRealisticPiracy(); } catch (e) {}
            // Safety: re-apply after a tick in case vanilla overwrites async
            setTimeout(function () { try { _applyRealisticPiracy(); } catch (e) {} }, 50);
        }
        window._acPiracyDropdown = null;
    }, "closeNewGame");

    // Restore GameManager.pirateMode on load (company.flags persists but GM property does not)
    GDT.on(GDT.eventKeys.saves.loading, function () {
        try {
            var c = GameManager.company;
            if (c && c.flags && (c.flags.pirateMode || c.flags.realisticPiracy)) {
                GameManager.pirateMode = true;
            }
        } catch (e) {}
    });
})();

$(function () {
    var LATE_PIRACY_YEAR = 15;

    function _realisticPiracyOn() {
        try {
            var c = GameManager && GameManager.company;
            return !!(c && c.flags && c.flags.realisticPiracy);
        } catch (e) { return false; }
    }

    if (Sales.calculatePiracyPenalty) {
        ACM.patch(Sales, "calculatePiracyPenalty", function (original, a, g, d) {
            var result = original(a, g, d);
            // The Great Unlock (greatUnlock.js) moves what counts as current
            // copy protection and knows Copy Protection V7, before the Light
            // shares below are read from the strength.
            var unlock = window.ACM && ACM.greatUnlock;
            if (result && unlock) { try { unlock.retier(a, g, d, result); } catch (eU) {} }
            if (result && _realisticPiracyOn()) {
                var strength = (g && g.flags) ? g.flags.drmStrength : 0;
                var f = result.piracyFactor;
                if (strength === 2) {
                    result.piracyFactor = Math.max(0.01, Math.min(0.02, f * 0.09));
                } else if (strength === 1) {
                    result.piracyFactor = Math.max(0.02, Math.min(0.04, f * 0.12));
                } else if (strength === -1) {
                    result.piracyFactor = Math.max(0.05, Math.min(0.09, f * 0.16));
                } else {
                    result.piracyFactor = Math.max(0.10, Math.min(0.13, f * 0.17));
                }
            }
            // From displayed year 15 piracy takes 0.40-0.49 percentage
            // points more in both pirate modes: a small, quiet cost late in
            // the game that does not change how good a
            // copy protection looks (Light: current protection 2.4-4.49 %
            // instead of 2-4 %).
            try {
                if (result && typeof result.piracyFactor === "number" && a && a.getCurrentDate &&
                        a.getCurrentDate().year >= LATE_PIRACY_YEAR) {
                    var rnd = typeof a.getRandom === "function" ? a.getRandom() : Math.random();
                    result.piracyFactor = Math.min(0.98, result.piracyFactor + 0.004 + 0.0009 * rnd);
                }
            } catch (eLate) {}
            // After the pirates catch up (greatUnlock.js), new channels add to
            // every game and big games can leak before launch.
            if (result && unlock) { try { unlock.extra(a, g, result); } catch (eX) {} }
            // A build stolen in a break-in (the security upgrade's follow-up)
            // or leaked before launch is pirated twice as much, capped at 85%;
            // a game already above 85% (full mode without protection) keeps its own.
            if (result && typeof result.piracyFactor === "number" && g && g.flags && (g.flags.acLeakedBuild || g.flags.acUnlockLeak)) {
                result.piracyFactor = Math.max(result.piracyFactor, Math.min(0.85, result.piracyFactor * 2));
            }
            return result;
        }, "piracyCalc");
    }

    if (Research.getPointsCost) {
        ACM.patch(Research, "getPointsCost", function (original, a) {
            var pts = original(a);
            if (_realisticPiracyOn() && a && a.category === 'DRM') return Math.ceil(pts * 0.30);
            return pts;
        }, "drmPointsCost");
    }

    if (Research.getResearchCost) {
        ACM.patch(Research, "getResearchCost", function (original, a) {
            var cost = original(a);
            if (_realisticPiracyOn() && a && a.category === 'DRM') return Math.round(cost * 0.30 / 1000) * 1000;
            return cost;
        }, "drmResearchCost");
    }

    if (Research.getEnginePoints) {
        ACM.patch(Research, "getEnginePoints", function (original, a) {
            var pts = original(a);
            if (_realisticPiracyOn() && a && a.category === 'DRM') return Math.ceil(pts * 0.30);
            return pts;
        }, "drmEnginePoints");
    }

    if (Research.getEngineCost) {
        ACM.patch(Research, "getEngineCost", function (original, a) {
            var cost = original(a);
            if (_realisticPiracyOn() && a && a.category === 'DRM') return Math.round(cost * 0.30 / 1000) * 1000;
            return cost;
        }, "drmEngineCost");
    }

    if (Research.getDevCost) {
        ACM.patch(Research, "getDevCost", function (original, a, b) {
            var cost = original(a, b);
            if (_realisticPiracyOn() && a && a.category === 'DRM') return Math.round(cost * 0.30 / 1000) * 1000;
            return cost;
        }, "drmDevCost");
    }

    // Hide lower DRM variants from the engine creator when a higher version
    // is researched. Vanilla's engine-creator click handler
    // (codeNw.js:531340 — UI.showCreateEngineMenu's `g` function) is a
    // pure toggle, NOT the group-aware version the game-feature picker
    // uses, so the player can check DRMV1, V2, V3 all at the same time
    // in their engine. That makes no sense — V3 strictly supersedes V1
    // and the lower copies clutter the menu and inflate cost. Fix
    // upstream by removing lower variants from getAvailableEngineParts.
    if (typeof General !== "undefined" && General.getAvailableEngineParts) {
        ACM.patch(General, "getAvailableEngineParts", function (original, company) {
            var parts = original(company);
            if (!parts || !parts.length) return parts;
            // Find the highest DRM version present (by `v` field which
            // increases V1=2, V2=4, ... V6=12 in vanilla).
            var highestDrmV = -1;
            for (var i = 0; i < parts.length; i++) {
                var p = parts[i];
                if (p && p.category === "DRM" && typeof p.v === "number" && p.v > highestDrmV) {
                    highestDrmV = p.v;
                }
            }
            if (highestDrmV < 0) return parts;
            // Filter out any DRM part below the highest version.
            return parts.filter(function (p) {
                if (!p || p.category !== "DRM") return true;
                return p.v === highestDrmV;
            });
        }, "drmEnginePartsFilter");
    }

    // RAM crisis: dev costs +20 % while it lasts (30/5/1 - 31/11/3), +30 % from
    // 30/11/3; the factor comes from events.js (ACM.ramCrisisFactor).
    if (Research.getDevCost) {
        ACM.patch(Research, "getDevCost", function (original, a, b) {
            var cost = original(a, b);
            var co = (typeof GameManager !== "undefined" && GameManager.company) ? GameManager.company : null;
            var k = (co && ACM.ramCrisisFactor) ? ACM.ramCrisisFactor(co, false) : 1;
            if (k !== 1) cost = Math.round(cost * k / 1000) * 1000;
            return cost;
        }, "ramCrisisDevCost");
    }

    // Infringment event fan impact: increased from vanilla's 5-10% to 10-15%
    if (typeof Events !== "undefined" && Events.infringmentCallback) {
        ACM.patch(Events.infringmentCallback, "complete", function (original) {
            var co = GameManager.company;
            if (!co) return;
            if (!co.flags) co.flags = {};
            var stopped = co.flags.infringment;
            var c = co.fans;
            c = Math.floor(0.10 * c + 0.05 * c * co.getRandom());
            if (stopped) c *= -1;
            co.adjustFans(c);
            if (c > 0) {
                co.activeNotifications.insertAt(0, new Notification("Fans".localize("heading"),
                    "We have gained {0} fans!".localize().format(UI.getLongNumberString(c)), ":-)"));
            } else if (c < 0) {
                co.activeNotifications.insertAt(0, new Notification("Fans".localize("heading"),
                    "We have lost {0} fans!".localize().format(UI.getLongNumberString(-c)), ":-("));
            }
        }, "infringmentCallbackBuff");
    }
});

// ******************************************************************************************
// TAG MOD: visual clarity fixes for too-subtle states (TAG Mod only)
// TAG's restyling makes some selected/active states nearly indistinguishable.
// CSS is injected unconditionally — the .tag-mod-active rules are inert without
// the body class, so vanilla is unaffected. The body class is added once tagMod
// is detected; tagMod can be defined AFTER this doc-ready handler runs, so
// detection retries for a few seconds instead of checking only once (a single
// early check was missing TAG and disabling the feature entirely).
//
//   1. Mod list — wider color-coded pip: green = active, red = inactive.
//   2. Hire-staff dialog — the selected skill category keeps TAG's native
//      light/dark selected gradients plus a clear cyan inset outline.
// ******************************************************************************************
$(function () {
    var css =
        '.ac-dark-mode .acPSPickerBadge.green {' +
            'color: #6cdd97 !important;' +
        '}' +
        '.tag-mod-active .modsSelectionButton .selectionPip {' +
            'width: 30px !important;' +
            'background: #E74C3C !important;' +
            'opacity: 1 !important;' +
        '}' +
        '.tag-mod-active .modsSelectionButton.activeMod .selectionPip {' +
            'width: 30px !important;' +
            'background: #27AE60 !important;' +
            'opacity: 1 !important;' +
        '}' +
        '.tag-mod-active #findStaffDialog .selectableGameFeatureItem.selectedFeature {' +
            'background: linear-gradient(#cff0ff, #bdecff) !important;' +
            'color: #4c5660 !important;' +
            'box-shadow: inset 0 0 0 2px #00aeef !important;' +
            'font-weight: bold !important;' +
        '}' +
        '.tag-mod-active.dark-mode #findStaffDialog .selectableGameFeatureItem.selectedFeature {' +
            'background: linear-gradient(#50545c, #40434a) !important;' +
            'color: #c1cedf !important;' +
            'box-shadow: inset 0 0 0 2px #00aeef !important;' +
            'font-weight: bold !important;' +
        '}';
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    var _tagTries = 0;
    function _detectTagForModList() {
        if (typeof tagMod !== 'undefined') {
            document.body.classList.add('tag-mod-active');
            return;
        }
        if (++_tagTries < 20) setTimeout(_detectTagForModList, 300);
    }
    _detectTagForModList();
});


// ─────────────────────────────────────────────────────────────────────────
// ESC MENU + PANEL PAUSE GUARD
// Vanilla pauses via GameManager.pause(true, true) when ESC menu or any of
// its sub-panels open, but GDT's flag-based pause is fragile and sometimes
// leaves _timeModifier non-zero, letting the game run behind the dialog.
// This guard force-holds _timeModifier at 0 while any of the relevant panels
// are on-screen and restores the captured speed when they all close. Direct
// selectors per panel ID — see the inner comment for the rationale vs
// UI.isPanelOpen().
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var _heldSpeed = null;
    var _PANEL_IDS = ["mainMenu", "helpPanel", "modsPanel", "settingsPanel",
                      "achievementsPanel", "loadView", "saveView", "supporterDialog"];
    setInterval(function () {
        try {
            if (typeof GameManager === "undefined" || !GameManager.company) {
                _heldSpeed = null;
                return;
            }
            // ESC-menu panels — vanilla GDT calls GameManager.pause(true,true)
            // when opening these, but the fragile flag-based pause sometimes
            // desyncs and the game runs behind the panel. The hold is enforced
            // by checking the visibility of every panel ID ESC can open.
            //
            // UI.isPanelOpen() is NOT used because in vanilla it only tracks
            // HighScore + Achievements specifically, not Settings/Mods/etc.
            // Confirmed by grepping vanilla codeNw.js:
            //   UI.isPanelOpen = function() { return UI._isHighScorePanelVisible || UI._isAchievementsPanelVisible }
            //
            // Panel IDs sourced from codeNw.js (UI.toggle*Panel / UI.show*View)
            // and from defaultBrowser.html (id="*Panel"/"*View"):
            //   #helpPanel #modsPanel #settingsPanel #achievementsPanel
            //   #loadView #saveView #supporterDialog
            var anyOpen = false;
            try {
                // Native visibility test instead of eight jQuery :visible
                // selectors 6.7 times a second: jQuery 1.7.2's :visible is
                // exactly offsetWidth || offsetHeight, and getElementById is
                // a hash lookup with no Sizzle parse or wrapper allocation.
                // The panels are static template elements, so a missing id
                // simply reads as not visible.
                for (var pi = 0; pi < _PANEL_IDS.length && !anyOpen; pi++) {
                    var pel = document.getElementById(_PANEL_IDS[pi]);
                    if (pel && (pel.offsetWidth || pel.offsetHeight)) anyOpen = true;
                }
                // Also hold while a pausing modal (notification popup,
                // review window, etc.) is open. UI.isModalContentOpen()
                // (codeNw.js:440610) is true exactly when a modal that
                // vanilla pauses for is on screen. Without this, closing
                // the ESC menu while a notification is still up released
                // the hold for ~1s — time ran until the notification's
                // own pause re-asserted on the next tick.
                if (!anyOpen && typeof UI !== "undefined" &&
                    typeof UI.isModalContentOpen === "function") {
                    anyOpen = UI.isModalContentOpen();
                }
            } catch (e) {}

            if (anyOpen) {
                if (_heldSpeed === null) {
                    var cur = GameManager._timeModifier;
                    // If vanilla already zeroed it, the real speed is in _oldTimeModifier.
                    _heldSpeed = (typeof cur === "number" && cur > 0)
                        ? cur : (GameManager._oldTimeModifier || 1);
                }
                if (GameManager._timeModifier !== 0) GameManager._timeModifier = 0;
            } else if (_heldSpeed !== null) {
                // No ESC-menu panel open — safe to release the hold. A player
                // pause (pauseButton.js, or a save made while paused) keeps the
                // game stopped: the speed goes where vanilla's resume(false)
                // will look for it.
                if (GameManager.playerPause) GameManager._oldTimeModifier = _heldSpeed;
                else if (GameManager._timeModifier === 0) GameManager._timeModifier = _heldSpeed;
                _heldSpeed = null;
            }
        } catch (e) {}
    }, 150);
})();





// ─────────────────────────────────────────────────────────────────────────
// ESC MENU WITHOUT FLICKER
// 1. The game opens and closes its menu on every keydown of ESC, and Windows
//    repeats the keydown about 30 times a second while the key is held: the
//    menu and what is behind it went on and off as fast. Only the first one
//    of a press counts. A keyup that never came (another window took the
//    focus) cannot lock the key: the longest wait before Windows repeats a
//    key is a second, so a later keydown is a new press.
// 2. Without TAG the grey over the office came and went in one frame, a flash
//    over the whole screen, while the menu itself fades. It now fades too,
//    for the menu opened over the office and closed back to it.
// TAG's own background is in tagTheme.js.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var held = false, last = 0;
    window.addEventListener("keydown", function (e) {
        if (e.which !== 27) return;
        var now = Date.now(), again = held && now - last < 1200;
        held = true; last = now;
        if (!again) return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }, true);
    window.addEventListener("keyup", function (e) { if (e.which === 27) held = false; }, true);
    window.addEventListener("blur", function () { held = false; });

    var OPEN = 0.25, SHUT = 0.18;
    function overlay() { return $(".ui-widget-overlay:visible").last(); }
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        var $menu = $("#mainMenu"), look = null;
        if (typeof tagMod !== "undefined" || !$menu.length || $menu.data("acFade") || typeof TweenMax === "undefined") return;
        $menu.data("acFade", true);
        $menu.bind("dialogopen.acFade", function () {
            try {
                if ($(".ui-widget-overlay:visible").length !== 1) return;
                var o = overlay()[0], to = parseFloat(window.getComputedStyle(o).opacity);
                // jQuery UI keeps the element for the next dialog.
                TweenMax.fromTo(o, OPEN, { opacity: 0 }, { opacity: to, onComplete: function () { o.style.opacity = ""; } });
            } catch (e) {}
        });
        $menu.bind("dialogbeforeclose.acFade", function () {
            look = null;
            try {
                var o = overlay()[0];
                if (!o) return;
                var cs = window.getComputedStyle(o);
                look = { opacity: cs.opacity, backgroundColor: cs.backgroundColor, backgroundImage: cs.backgroundImage, zIndex: 9000 };
                TweenMax.killTweensOf(o);
                o.style.opacity = "";
            } catch (e) {}
        });
        $menu.bind("dialogclose.acFade", function () {
            try {
                if (!look || $(".ui-widget-overlay:visible").length) return;
                var g = $("<div></div>").css({ position: "fixed", left: 0, top: 0, width: "100%", height: "100%", pointerEvents: "none" }).css(look).appendTo("body");
                TweenMax.to(g[0], SHUT, { opacity: 0 });
                setTimeout(function () { g.remove(); }, SHUT * 1000 + 60);
            } catch (e) {}
        });
    });
})();

// ─────────────────────────────────────────────────────────────────────────
// NUDGE OUT OF THINKING
// Staff (and the player) periodically play the "thinking" animation mid-work.
// While it runs, progress is paused — _doResearch / _doEngineWork /
// _doContractWork all gate on currentAnimation != "thinking". Resting the
// cursor over a thinking, working character nudges them straight back to
// typing: the exact transition vanilla's own loopEnded uses when a thinking
// loop finishes (nextAnimation = "typing" + overlay.endThinking()). Only the
// animation is touched — `working` and all progression state are left alone,
// so the progress functions (which independently check isWorking()) stay
// correct.
//
// The cursor turns into a fist (-webkit-grabbing) while hovering a thinking
// (head-scratching) staffer — the nudgeable state — not over staff who are
// already working. The nudge itself lands only after the cursor has rested
// on the same staffer for NUDGE_DWELL_MS: an instant trigger meant a
// drive-by mouse move (e.g. toward a popup that just opened) fired the punch
// sound with no visible source, and players attributed the sound to the
// popup. The dwell filters out unintentional passes and gives the fist
// cursor time to be seen before the punch. On the nudge an "Ow!" bubble is
// shown over the staffer via GDT's own saySomething overlay, so the sound
// has a visible source. UI.getCharUnderCursor() is GDT's own hit-test
// against the character stage's tracked cursor position; the nextAnimation
// guard stops a repeat nudge (and punch) while the end-transition plays.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var _punch = null;
    try {
        _punch = new Audio(allconsoles2026_modPath + "/sounds/punch.ogg");
        _punch.volume = 0.15;  // quiet — plays only when a thinking staffer is nudged
    } catch (e) {}
    var _fistShown = false;  // true while the fist cursor is applied
    var NUDGE_DWELL_MS = 300;
    var NUDGE_ARM_MS = 400;  // grace period after the thinking animation starts
    var _dwellChar = null;   // thinking staffer currently hovered
    var _dwellSince = 0;     // timestamp when the hover started
    // Characters currently playing the thinking animation, with the time each
    // one entered it (parallel arrays; Map is unavailable in Chromium 30).
    var _thinkChars = [];
    var _thinkSince = [];

    function _setCursor(fist) {
        try { document.body.style.cursor = fist ? "-webkit-grabbing" : ""; } catch (e) {}
    }

    // Every drawn character, player included (staff alone omits the boss).
    // One module-level scratch array instead of a fresh allocation on every
    // 120 ms tick; the caller consumes it synchronously.
    var _charScratch = [];
    function _allChars() {
        _charScratch.length = 0;
        try {
            var ov = VisualsManager.characterOverlays || [];
            for (var i = 0; i < ov.length; i++) {
                if (ov[i] && ov[i].character) _charScratch.push(ov[i].character);
            }
        } catch (e) {}
        return _charScratch;
    }

    // Refresh the thinking roster so each entry keeps the timestamp from when
    // its animation actually began, not from when the cursor found it.
    function _trackThinking(now) {
        var chars = _allChars();
        for (var i = 0; i < chars.length; i++) {
            var c = chars[i];
            var idx = _thinkChars.indexOf(c);
            if (c.currentAnimation === "thinking") {
                if (idx === -1) { _thinkChars.push(c); _thinkSince.push(now); }
            } else if (idx !== -1) {
                _thinkChars.splice(idx, 1);
                _thinkSince.splice(idx, 1);
            }
        }
        // Drop entries for characters no longer drawn (fired staff, a
        // different save loaded); they were never read again but kept the
        // Character objects alive. Skipped while the overlay list is empty
        // (mid scene rebuild) so timestamps survive a transient miss.
        if (chars.length) {
            for (var k = _thinkChars.length - 1; k >= 0; k--) {
                if (chars.indexOf(_thinkChars[k]) === -1) {
                    _thinkChars.splice(k, 1);
                    _thinkSince.splice(k, 1);
                }
            }
        }
    }

    // Milliseconds the character has been scratching its head, 0 if untracked.
    function _thinkingFor(ch, now) {
        var idx = _thinkChars.indexOf(ch);
        return idx === -1 ? 0 : now - _thinkSince[idx];
    }

    setInterval(function () {
        try {
            // No cursor can rest on a staffer while the window is hidden.
            if (document.webkitHidden) return;
            if (typeof GameManager === "undefined" || !GameManager.company) {
                if (_fistShown) { _fistShown = false; _setCursor(false); }
                _dwellChar = null;
                return;
            }
            if (typeof UI === "undefined" || typeof UI.getCharUnderCursor !== "function") return;

            // Suppress nudging while any GDT modal is open (game-dev sliders,
            // notification popups, dialogs). getCharUnderCursor is a canvas-
            // only hit-test that ignores DOM overlays, so without this gate
            // the fist cursor and punch sound fire when the cursor happens
            // to sit over a thinking staffer behind an open dialog.
            if (UI._isModalContentOpen) {
                if (_fistShown) { _fistShown = false; _setCursor(false); }
                _dwellChar = null;
                return;
            }

            var now = Date.now();
            _trackThinking(now);
            var ch = UI.getCharUnderCursor();
            // Nudgeable only once the head-scratching has run for NUDGE_ARM_MS.
            // Hitting someone the instant they start reads as a reflex the
            // player could not have had, and the animation needs a moment to
            // be recognisable as scratching before it is worth interrupting.
            var overThinker = !!(ch && ch.working && ch.currentAnimation === "thinking" &&
                                 _thinkingFor(ch, now) >= NUDGE_ARM_MS);

            // Fist cursor ONLY while hovering a head-scratching (thinking)
            // staffer — the nudgeable state. Flips only on the transition.
            if (overThinker !== _fistShown) {
                _fistShown = overThinker;
                _setCursor(overThinker);
            }

            // Track how long the cursor has rested on the same thinking staffer
            if (!overThinker) {
                _dwellChar = null;
            } else if (ch !== _dwellChar) {
                _dwellChar = ch;
                _dwellSince = now;
            }

            // Nudge a thinking, working character straight back to typing once
            // the dwell has passed. Punch + "Ow!" bubble land together so the
            // sound has a visible source.
            if (overThinker && ch.nextAnimation !== "typing" &&
                    now - _dwellSince >= NUDGE_DWELL_MS) {
                var overlay = VisualsManager.getCharacterOverlay(ch, true);
                if (overlay && overlay.endThinking) {
                    ch.nextAnimation = "typing";
                    overlay.endThinking();
                    if (overlay.saySomething) {
                        try { overlay.saySomething("Ow!".localize(), 800, 0, "#C0392B"); } catch (eB) {}
                    }
                    // The punch is a raw <audio> element outside createjs, so
                    // the game's sound-effects toggle and master volume are
                    // applied manually here.
                    if (_punch) {
                        try {
                            if (typeof Sound === "undefined" || typeof Sound.getFxAllowed !== "function" || Sound.getFxAllowed()) {
                                var _pv = 0.15;
                                try {
                                    if (typeof Sound !== "undefined" && Sound.getMasterVolume) {
                                        var _mv = parseFloat(Sound.getMasterVolume());
                                        if (isFinite(_mv)) _pv = 0.15 * Math.max(0, Math.min(1, _mv / 100));
                                    }
                                } catch (eV) {}
                                _punch.volume = _pv;
                                _punch.currentTime = 0;
                                _punch.play();
                            }
                        } catch (e) {}
                    }
                }
            }
        } catch (e) {}
    }, 120);
})();


// ─────────────────────────────────────────────────────────────────────────
// TECH MATCH: CHOSEN GRAPHICS VS PLATFORM HARDWARE
// The graphics feature picked for a game carries a techLevel 0-7 on the same
// scale as platform techLevel, and vanilla never compares the two: 3D V7 on
// a Game Boy earns full base points with no comment. This block rewards a
// match at review time: graphics of the platform's era (the same tech level
// as the highest non-PC platform in the release) give +0.2. Anything else
// gives nothing: graphics never cost points, since a player cannot tell one
// graphics step's era from another's by its effect alone.
//
// PC is exempt, as in every vanilla techLevel mechanic (sales split, spread
// penalty, brackets). Extension packs are skipped. Ports never run rateGame
// (port.js scores itself, with its own tech gap), so they are unaffected.
//
// Review line: shown on 10 % of matches, on the HIGHEST-scoring review, so
// line and number agree. Vanilla's own message pool
// is only sampled 20% of the time, which is why the line is written onto a
// review instead of pushed into that pool.
// The score delta is applied to game.score after rateGame, the same pattern
// (and the same reviews-array-stays-frozen caveat) as the niche
// less-competition boost in nichePlatforms.js. Flags for other systems:
// game.flags.techMatchDelta / techMatchKind.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof Reviews === "undefined" || typeof ACM === "undefined" || !ACM.patch) return;

    var MSG = {
        match: [
            "Takes full advantage of the hardware.",
            "A perfect fit for the hardware.",
            "Visuals and hardware in perfect sync.",
            "Exactly what this hardware was made for.",
            "Gets everything out of the hardware."
        ]
    };
    var SHOW = { match: 0.10 };

    function techMatch(g, p) {
        return g === p ? { delta: 0.2, kind: "match" } : { delta: 0, kind: null };
    }

    ACM.patch(Reviews, "rateGame", function (original, d) {
        var reviews = original(d);
        try {
            var game = d && d.currentGame;
            if (!game || !game.platforms || !game.platforms.length) return reviews;
            if (game.flags && game.flags.isExtensionPack) return reviews;
            var g = game.flags ? game.flags.techLevel : undefined;
            if (typeof g !== "number" || isNaN(g)) return reviews;

            var p = null;
            for (var i = 0; i < game.platforms.length; i++) {
                var pl = game.platforms[i];
                if (!pl || pl.id === "PC") continue;
                if (typeof pl.techLevel === "number" && (p === null || pl.techLevel > p)) {
                    p = pl.techLevel;
                }
            }
            if (p === null) return reviews; // PC-only release

            var r = techMatch(Math.round(g), p);
            if (!game.flags) game.flags = {};
            game.flags.techMatchDelta = r.delta;
            game.flags.techMatchKind = r.kind;

            if (r.delta !== 0 && typeof game.score === "number" && !isNaN(game.score)) {
                game.score = Math.min(10, Math.max(1, game.score + r.delta));
            }

            if (r.kind && reviews && reviews.length) {
                var isPraise = r.delta > 0;
                var rnd = Math.random();
                try { if (d && typeof d.getRandom === "function") rnd = d.getRandom(); } catch (eR) {}
                if (rnd < (SHOW[r.kind] || 0)) {
                    var pool = MSG[r.kind];
                    var pick = reviews[0];
                    for (var j = 1; j < reviews.length; j++) {
                        if (isPraise ? reviews[j].score > pick.score
                                     : reviews[j].score < pick.score) pick = reviews[j];
                    }
                    // A review carrying Verity's line (verity.js) keeps it.
                    if (!pick._acVerity) pick.message = pool[Math.floor(Math.random() * pool.length)].localize();
                    // reviewInsights.js leaves this review alone.
                    window.ACM._techMatchReview = pick;
                }
            }
        } catch (e) {}
        return reviews;
    }, "techMatch");
})();


// ─────────────────────────────────────────────────────────────────────────
// SDK INCOME (two vanilla bugs)
// Sales.sellSDKs runs on week 1 of each month and pays out for ONE engine
// that carries the SDK part and is under 96 weeks old. Vanilla:
//
//   Sales.sellSDKs = function (a) {
//       var b = a.engines.filter(e => e.parts.indexOf(Research.sdk) != -1);
//       if (0 < b.length)
//           for (b = b.sort((x, y) => x.techLevel - y.techLevel), c = 0; c < b.length; c++)
//               if (b[c].releaseWeek + 96 > a.currentWeek) {
//                   var d = b[c].costs / 12;
//                   f = highest techLevel among non-custom platforms on market;
//                   f && (d *= b[c].techLevel / f);
//                   a.adjustCash(d, ...); break;
//               }
//   };
//
// Bug 1: the payout scales by engine.techLevel / best platform techLevel, but
// engine.techLevel is the AVERAGE techLevel across the engine's parts.
// Graphics is the only category that carries a techLevel at all (13 items,
// Text Based through 3D Graphics V7), and the usual way to play is to keep
// every researched graphics part in every engine, which pins the average
// near 3.25 even when the engine contains 3D Graphics V7. That is under half
// the intended payout, charged for a habit the game never explains. What
// "how advanced is this engine" means in practice is its best graphics part,
// so the ratio uses the highest part techLevel.
//
// Bug 2: the list is sorted ASCENDING by techLevel and the loop breaks on the
// first entry inside the 96-week window, so with two active SDK engines
// vanilla pays for the WEAKER one. The best-paying eligible engine is used.
//
// engine.techLevel is now stamped to the same highest-part value by
// engineQuality.js (see "old engine" there): the average was also feeding
// isNewBetterEngine and hasBetterEngineThanSequel, where an engine holding the
// whole researched ladder scored below a lean old one. This function keeps
// computing the value from the parts so it stays correct for engines built
// before that fix and for saves where the stamp has not run yet.
// Payout stays a single engine per month, as in vanilla.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof Sales === "undefined" || typeof Sales.sellSDKs !== "function") return;
    if (typeof Research === "undefined" || !Research.sdk) return;

    // Highest techLevel among an engine's parts, or null if none carry one.
    function bestPartTech(engine) {
        var parts = engine && engine.parts;
        if (!parts || !parts.length) return null;
        var best = null;
        for (var i = 0; i < parts.length; i++) {
            var tl = parts[i] && parts[i].techLevel;
            if (typeof tl === "number" && (best === null || tl > best)) best = tl;
        }
        return best;
    }

    // Vanilla matches the SDK part by object identity. The id check is a
    // fallback for engines whose parts lost reference identity with the
    // canonical Research objects (deserialized saves, mod load order).
    function hasSdk(engine) {
        var parts = engine && engine.parts;
        if (!parts) return false;
        if (parts.indexOf(Research.sdk) !== -1) return true;
        for (var i = 0; i < parts.length; i++) {
            if (parts[i] && parts[i].id === "SDK") return true;
        }
        return false;
    }

    Sales.sellSDKs = function (company) {
        try {
            if (!company || !company.engines) return;

            var topTech = null;
            try {
                topTech = Platforms.getPlatformsOnMarket(company)
                    .filter(function (p) { return !p.isCustom; })
                    .max(function (p) { return p.techLevel; });
            } catch (eT) {}

            var bestEngine = null, bestPay = 0;
            for (var i = 0; i < company.engines.length; i++) {
                var eng = company.engines[i];
                if (!eng || !hasSdk(eng)) continue;
                if (eng.releaseWeek + 96 <= company.currentWeek) continue;

                var pay = (eng.costs || 0) / 12;
                var tech = bestPartTech(eng);
                if (topTech && typeof tech === "number") pay *= tech / topTech;
                if (pay > bestPay) { bestPay = pay; bestEngine = eng; }
            }

            if (bestEngine && bestPay > 0) {
                company.adjustCash(bestPay, bestEngine.name + " SDK".localize("short for Software Development Kit"));
            }
        } catch (e) {}
    };
})();


// ─────────────────────────────────────────────────────────────────────────
// NEW RECORD SOUND DEDUPE (vanilla bug)
// Vanilla GDT plays Sound.playSoundOnce("newRecord", 0.7) at the end of two
// parallel 1800ms tweens in the release dialog: one for design points, one
// for technology points. When a release hits new records on both axes, both
// tweens fire within milliseconds of each other and the sound plays twice
// on top of itself, producing a double-volume burst. The second call inside
// a 500ms window is suppressed.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof Sound === "undefined" || typeof Sound.playSoundOnce !== "function") return;
    var _lastNewRecord = 0;
    ACM.patch(Sound, "playSoundOnce", function (original, soundId, volume) {
        if (soundId === "newRecord") {
            var now = Date.now();
            if (now - _lastNewRecord < 500) return;
            _lastNewRecord = now;
        }
        return original(soundId, volume);
    }, "newRecordDedupe");
})();


// ─────────────────────────────────────────────────────────────────────────
// VANILLA BUG: GENRE SLOT DISPLAY OUT OF SYNC WITH STATE
// Vanilla UI._selectGenre uses a toggle pattern: if the picked genre name
// equals the slot button's current text, it resets the button text to the
// "Pick Genre" placeholder and adds .selectorButtonEmpty — but then it
// STILL sets currentGame.genre = the picked genre object. So the display
// reads "Pick a genre" while the state has the genre selected, and the
// player thinks the change did not take. Reproducible by re-opening the
// genre picker and clicking the same genre again, or in edge cases where
// the button text and pick happen to match after a re-render.
// Fix: after vanilla runs, re-read currentGame.genre / .secondGenre and
// force the display to match if a genre is set.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof UI === "undefined" || typeof UI._selectGenre !== "function") return;
    ACM.patch(UI, "_selectGenre", function (original, name, slot) {
        var result = original(name, slot);
        try {
            var $modal = $(".simplemodal-data");
            var $btn = (slot === 2) ? $modal.find("#pickSecondGenreButton")
                                    : $modal.find("#pickGenreButton");
            if ($btn.length) {
                var game = GameManager.company && GameManager.company.currentGame;
                var genreObj = game && ((slot === 2) ? game.secondGenre : game.genre);
                if (genreObj && genreObj.name) {
                    $btn.text(genreObj.name).removeClass("selectorButtonEmpty");
                }
            }
        } catch (e) {}
        return result;
    }, "selectGenreFix");
})();


// ─────────────────────────────────────────────────────────────────────────
// TAG CONTRACT-DESCRIPTION PLATFORM-NAME FIX
// TAG's Code/contracts.js builds the publisher contract description text with
// the raw `a.platform` value, which is the platform's UUID — not its name.
// The same function later does a proper Platforms.allPlatforms lookup for the
// platform image card, but the description text has already been rendered with
// the UUID by then. Result: the right-hand pane shows "...on b660bfa9-1c99-...
// platform for 12% royalties" instead of "...on Zemmix platform for...".
//
// This is a TAG bug, not an ACM bug, but TAG is no longer actively maintained
// (its Discord link is dead), so ACM patches from here. Approach: after TAG opens
// the find-contract dialog, poll the .tm-contract-pitch text every 250ms while
// the dialog is visible and swap any UUID for the matching platform name. Only
// runs when TAG is present.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    // NOTE: do NOT gate the IIFE on `typeof tagMod !== "undefined"` here. Mod
    // load order is not guaranteed; if ACM loads before TAG, the early return
    // would skip the patch entirely and the bug stays. Instead the patch is
    // installed unconditionally (it is harmless on vanilla — the polling
    // never finds any `.tm-contract-pitch` to fix) and runs only when the
    // dialog is open.

    var POLL_MS = 250;
    var UUID_RE = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;

    function getNameForId(id) {
        try {
            if (typeof Platforms === "undefined" || !Platforms.allPlatforms) return null;
            var p = Platforms.allPlatforms.first(function (x) { return x.id === id; });
            return p ? p.name : null;
        } catch (e) { return null; }
    }

    function walkAndReplace(node, oldStr, newStr) {
        if (!node) return;
        if (node.nodeType === 3) {
            if (node.nodeValue && node.nodeValue.indexOf(oldStr) !== -1) {
                node.nodeValue = node.nodeValue.split(oldStr).join(newStr);
            }
        } else if (node.childNodes) {
            for (var i = 0; i < node.childNodes.length; i++) {
                walkAndReplace(node.childNodes[i], oldStr, newStr);
            }
        }
    }

    function fixPitchText(el) {
        var text = el.textContent || el.innerText;
        if (!text) return;
        var matches = text.match(UUID_RE);
        if (!matches) return;
        var seen = {};
        for (var i = 0; i < matches.length; i++) {
            if (seen[matches[i]]) continue;
            seen[matches[i]] = true;
            var name = getNameForId(matches[i]);
            if (name) walkAndReplace(el, matches[i], name);
        }
    }

    function fixAllPitches(dlg) {
        var pitches = dlg.getElementsByClassName("tm-contract-pitch");
        for (var i = 0; i < pitches.length; i++) fixPitchText(pitches[i]);
    }

    var observer = null;
    var pollIv = null;
    function startObserving() {
        var dlg = document.getElementById("findContractWorkWindow");
        if (!dlg || observer || pollIv !== null) return;
        // Initial pass on the freshly-rendered dialog before the browser
        // paints it for the first time.
        fixAllPitches(dlg);
        // MutationObserver picks up TAG's re-renders when the user clicks
        // a different contract row — fires in the same frame so there is
        // no UUID flash. Fall back to fast polling on the unlikely chance
        // MutationObserver is missing (Chromium 30 has it).
        var MO = window.MutationObserver || window.WebKitMutationObserver;
        if (MO) {
            observer = new MO(function () {
                var d = document.getElementById("findContractWorkWindow");
                if (!d) {
                    try { observer.disconnect(); } catch (e) {}
                    observer = null;
                    return;
                }
                fixAllPitches(d);
            });
            observer.observe(dlg, { childList: true, subtree: true, characterData: true });
        } else {
            pollIv = setInterval(function () {
                var d = document.getElementById("findContractWorkWindow");
                if (!d) {
                    clearInterval(pollIv);
                    pollIv = null;
                    return;
                }
                fixAllPitches(d);
            }, 50);
        }
    }

    function tryHook() {
        if (typeof UI === "undefined" || typeof UI.showFindContractWorkMenu !== "function") return false;
        ACM.patch(UI, "showFindContractWorkMenu", function (original) {
            original();
            // requestAnimationFrame fires after TAG's synchronous post-render
            // (TAG's tagMod.patch calls the ACM wrapper, then its own post-fn that
            // renders the dialog) but before the browser paints, so the very
            // first frame already shows the platform name — no UUID flash.
            var raf = window.requestAnimationFrame ||
                      window.webkitRequestAnimationFrame ||
                      function (fn) { return setTimeout(fn, 16); };
            raf(startObserving);
        }, "tagContractPlatformFix");
        return true;
    }

    if (!tryHook()) {
        var tries = 0;
        var iv = setInterval(function () {
            if (tryHook() || ++tries > 40) clearInterval(iv);
        }, 250);
    }
    // Also re-try after all mods finish loading, in case TAG patches
    // UI.showFindContractWorkMenu later than the initial retry window.
    // ACM.patch deduplicates on the "tagContractPlatformFix" tag so this
    // is a no-op when the wrapper is already installed.
    try {
        if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
            GDT.on(GDT.eventKeys.mod.allLoaded, function () { tryHook(); });
        }
    } catch (e) {}
})();


// ─────────────────────────────────────────────────────────────────────────
// MERGE MULTI-PARAGRAPH NOTIFICATIONS
// Vanilla Notification.prototype.split() splits .text on "{n}" into one
// notification per paragraph (e.g. Gameling reveal becomes 3 sequential
// popups). Override to merge them back: {n} → "\n\n", which the typewriter
// plugin renders as paragraph breaks (each \n becomes a <br /> element).
// Affects ~25 vanilla flavor events; preserves intentional multi-segment
// notifications (buttonText/image arrays — different per paragraph).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof Notification === "undefined" || !Notification.prototype) return;
    if (typeof ACM === "undefined" || typeof ACM.patch !== "function") return;

    // Game report insight pages each begin with this heading and restart
    // their numbered list at 1. When the pages are merged into a single
    // notification the duplicated heading and the "1." restart read as a
    // glitch, so repeated blocks are folded into one heading with a
    // continuous 1..N numbering. English-only heading match: on localized
    // GDT installs the string differs and this is a no-op (the merged text
    // still shows, only with repeated headings).
    var _INSIGHTS_HEADING = "We have some additional insights:";
    function _foldInsightBlocks(text) {
        var first = text.indexOf(_INSIGHTS_HEADING);
        if (first === -1) return text;
        var second = text.indexOf(_INSIGHTS_HEADING, first + _INSIGHTS_HEADING.length);
        if (second === -1) return text;
        var prefix = text.substring(0, first);
        var body = text.substring(first + _INSIGHTS_HEADING.length);
        // Drop the repeated headings, then renumber "N." items in order of
        // appearance so the list runs 1..N across the former pages.
        body = body.split(_INSIGHTS_HEADING).join("");
        var counter = 0;
        body = body.replace(/(^|\n)[ \t]*\d+\.[ \t]/g, function (m, pre) {
            counter++;
            return pre + counter + ". ";
        });
        body = body.replace(/\n{3,}/g, "\n\n");
        return prefix + _INSIGHTS_HEADING + body;
    }

    ACM.patch(Notification.prototype, "split", function (original) {
        // Preserve vanilla split when the notification was intentionally
        // designed as multi-segment (different button text per segment, or
        // different image per segment).
        if (this.buttonText instanceof Array) return original.call(this);
        if (this.image && this.image instanceof Array) return original.call(this);
        // A decision with its own button text on the pages before the
        // choice: vanilla's Agent Blowfish propositions (an encrypted page,
        // "Decrypt Message", then the offer). Merged, the button text became
        // a third choice and the decrypted text showed at once.
        if (this.options && this.options.length && typeof this.buttonText === "string") return original.call(this);

        // Single-segment notification — vanilla behavior is `return [this]`,
        // nothing to do.
        if (!this.text || this.text.indexOf("{n}") === -1) return [this];

        // Multi-paragraph case: build a new Notification with {n} replaced by
        // "\n\n". The typewriter plugin converts each "\n" into a <br /> element
        // when it animates the text, so "\n\n" renders as a blank-line
        // paragraph break in the dialog. Cloned via the object-arg constructor
        // so the source notification stays untouched.
        var d = {};
        $.extend(d, this);
        d.text = _foldInsightBlocks(this.text.replace(/\{n\}/g, "\n\n"));
        return [new Notification(d)];
    }, "mergeMultiParagraph");
})();


// ─────────────────────────────────────────────────────────────────────────
// CONTEXT-MENU CLOSE GHOST FIX
// Vanilla's context-menu close (codeNw.js `f()` helper) animates each
// item to .hideState staggered over ~600ms before removing #contextMenu.
// During that fade the items stay in the DOM and remain hover-able, so
// if the cursor sits over an item (e.g. the one just clicked) the
// :hover background keeps painting on the fading element — a lingering
// "shadow" of the menu item. Disabling pointer-events on the menu the
// moment closeContextMenu runs stops :hover from applying during the
// fade. The animation itself is untouched.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof UI === "undefined" || typeof UI.closeContextMenu !== "function") return;
    if (typeof ACM === "undefined" || typeof ACM.patch !== "function") return;
    ACM.patch(UI, "closeContextMenu", function (original) {
        try {
            if (typeof $ !== "undefined") {
                var $cm = $("#contextMenu");
                if ($cm.length) $cm.css("pointer-events", "none");
            }
        } catch (e) {}
        // Call original() with NO args — ACM.patch's bound wrapper
        // replays the captured original arguments when invoked empty.
        // Passing `arguments` here would forward the leading `original`
        // function itself as closeContextMenu's `b` param, which then
        // hits `b.children()` inside vanilla and throws.
        return original();
    }, "contextMenuGhostFix");
})();


// ─────────────────────────────────────────────────────────────────────────
// LAB CONTEXT-MENU ICONS
// Vanilla pushes "Start Project...", "Cancel Project...", "Develop Console..."
// into the secondary-zone (HW lab / R&D lab) context menus WITHOUT an icon
// field, leaving an empty grey square in the rendered button (vanilla's
// other menu items all have icons under images/context menu icons/).
// Pre-empt the items by matching their localized labels and assigning
// matching vanilla icons.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof GDT === "undefined" || !GDT.on || !GDT.eventKeys) return;
    GDT.on(GDT.eventKeys.ui.contextMenuShowing, function (data) {
        if (!data || !data.items || !data.items.length) return;
        // Lab zones fire as "secondary". "primary" is the main office,
        // "salesContainer" is the sales counter — neither has these
        // items, so the scope check is cheap insurance.
        if (data.type && data.type !== "secondary") return;
        // Label-localized text varies per language. The non-localized
        // English source is what most installs hit, so match those plus
        // a substring fallback so other languages don't get an empty
        // square forever.
        var labelMap = [
            { match: ["Start Project...", "Start Project"],   icon: "./images/context menu icons/icon_boost.svg" },
            { match: ["Cancel Project...", "Cancel Project"], icon: "./images/context menu icons/icon_save_delete.svg" },
            { match: ["Develop Console...", "Develop Console"], icon: "./images/context menu icons/icon_customengine.svg" }
        ];
        for (var i = 0; i < data.items.length; i++) {
            var it = data.items[i];
            if (!it || it.icon || !it.label || typeof it.label !== "string") continue;
            for (var j = 0; j < labelMap.length; j++) {
                var entry = labelMap[j];
                for (var k = 0; k < entry.match.length; k++) {
                    if (it.label.indexOf(entry.match[k]) === 0) {
                        it.icon = entry.icon;
                        break;
                    }
                }
                if (it.icon) break;
            }
        }
    });
})();


// ─────────────────────────────────────────────────────────────────────────
// CONTEXT-MENU LABELS ON ONE LINE
// Vanilla's items are 250-350px wide in 18pt, TAG's are a fixed 220px with
// a 150px label area. Translated labels such as "Enviar a TODO el personal
// de vacaciones" wrapped to two lines (TAG clips the second line, since its
// buttons are 40px high). After the menu is built each label is kept on one
// line: the items in that menu are first widened together (vanilla up to
// MENU_FIT.vanillaMax, TAG up to MENU_FIT.tagMax) so the menu stays even,
// then a label that still does not fit gets a smaller font, down to
// MENU_FIT.minFont of its size. Only a label that does not fit even then is
// allowed to wrap. The menu is kept on screen and its bottom stays where
// vanilla put it. Positions are read with offsetLeft/offsetWidth: vanilla
// animates the items in with a rotateY transform, which getClientRects
// reports as zero width.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof UI === "undefined" || typeof $ === "undefined") return;
    var MENU_FIT = { vanillaMax: 460, tagMax: 320, minFont: 0.72 };
    window.ACM = window.ACM || {};

    var labelsOf = function (menu) {
        var out = [], kids = menu.children;
        for (var i = 0; i < kids.length; i++) {
            var item = kids[i];
            if (/\b(btn-tm-icon-only|tm-staff-item)\b/.test(item.className)) continue;
            var lab = item.querySelector(".label");
            if (lab && lab.textContent.replace(/\s+/g, "")) out.push({ item: item, label: lab });
        }
        return out;
    };
    var overflow = function (e) {
        var cs = window.getComputedStyle(e.item);
        // rtl.css turns the menu right-to-left, where a long label runs out
        // on the left.
        if (cs.direction === "rtl") return (parseFloat(cs.paddingLeft) || 0) - e.label.offsetLeft;
        var right = e.item.clientWidth - (parseFloat(cs.paddingRight) || 0);
        return e.label.offsetLeft + e.label.offsetWidth - right;
    };

    var fit = function (menu, keepBottom) {
        // MENU_FIT.off is for the probe, which measures the menu without the fit.
        if (MENU_FIT.off) return null;
        menu = menu || document.getElementById("contextMenu");
        if (!menu || !menu.parentNode) return null;
        var list = labelsOf(menu);
        if (!list.length) return null;
        var tag = /\bbtn-tm-icon\b/.test(list[0].item.className);
        var top0 = menu.offsetTop, h0 = menu.offsetHeight;
        // nowrap goes on the item: in vanilla the icon is inline before the
        // label, and a long label otherwise drops to a line of its own under
        // the icon.
        // Vanilla's items carry "transition: 0.3s" for every property, so a
        // new max-width would slide in over 0.3s and be measured half-way;
        // the transition keeps only the properties the game animates.
        list.forEach(function (e) {
            if (!tag) e.item.style.webkitTransitionProperty = "-webkit-transform, opacity, left";
            if (e.item.getAttribute("data-ac-fit")) { e.item.style.width = ""; e.item.style.maxWidth = ""; }
            e.label.style.fontSize = "";
            e.label.style.whiteSpace = "";
            e.item.style.whiteSpace = "nowrap";
        });
        var worst = 0, longest = "";
        list.forEach(function (e) {
            var o = overflow(e);
            if (o > worst) { worst = o; longest = e.label.textContent; }
        });
        var widened = 0, shrunk = 0, wrapped = 0;
        if (worst > 0.5) {
            var cap = tag ? MENU_FIT.tagMax : MENU_FIT.vanillaMax;
            list.forEach(function (e) {
                var w = Math.min(cap, Math.ceil(e.item.offsetWidth + worst) + 1);
                if (w <= e.item.offsetWidth) return;
                e.item.setAttribute("data-ac-fit", "1");
                if (tag) e.item.style.width = w + "px";
                else e.item.style.maxWidth = w + "px";
                widened++;
            });
            list.forEach(function (e) {
                var over = overflow(e);
                if (over <= 0.5) return;
                var size = parseFloat(window.getComputedStyle(e.label).fontSize) || 0;
                if (!size) return;
                var minSize = size * MENU_FIT.minFont, s = size;
                var width = e.label.offsetWidth;
                s = Math.max(minSize, Math.floor(size * (width - over) / width * 2) / 2);
                for (var n = 0; n < 12; n++) {
                    e.label.style.fontSize = s + "px";
                    if (overflow(e) <= 0.5 || s <= minSize) break;
                    s = Math.max(minSize, s - 0.5);
                }
                shrunk++;
                if (overflow(e) > 0.5) { e.item.style.whiteSpace = ""; e.label.style.fontSize = ""; wrapped++; }
            });
        }
        if (widened || shrunk) {
            var bodyW = document.body.clientWidth, bodyH = document.body.clientHeight;
            var left = menu.offsetLeft, top = menu.offsetTop;
            if (keepBottom) top = top0 + h0 - menu.offsetHeight;
            left = Math.max(0, Math.min(left, bodyW - menu.offsetWidth));
            top = Math.max(0, Math.min(top, bodyH - menu.offsetHeight));
            menu.style.left = left + "px";
            menu.style.top = top + "px";
        }
        return { tag: tag, items: list.length, worst: Math.round(worst), longest: longest, widened: widened, shrunk: shrunk, wrapped: wrapped };
    };
    ACM.fitContextMenu = fit;
    ACM.MENU_FIT = MENU_FIT;

    var install = function () {
        var cur = UI.showContextMenu;
        if (typeof cur !== "function" || cur._acMenuFit) return;
        var wrapped = function (items, pos, opts) {
            var r = cur.apply(this, arguments);
            var keep = !(opts && opts.position === "rightStack");
            var menu = document.getElementById("contextMenu");
            try { fit(menu, keep); } catch (e) { }
            // A wrapper outside this one (another mod) may restyle the items
            // after this returns, so the menu is measured again.
            setTimeout(function () { try { if (menu && menu.parentNode) fit(menu, false); } catch (e) { } }, 0);
            return r;
        };
        wrapped._acMenuFit = true;
        UI.showContextMenu = wrapped;
    };
    install();
    // TAG patches showContextMenu on DOM ready, so the wrapper is installed
    // again outside it once every mod has loaded.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys && GDT.eventKeys.mod) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { install(); setTimeout(install, 1500); });
    }
})();


// ─────────────────────────────────────────────────────────────────────────
// ENTER = OK on simple acknowledgement dialogs
// ─────────────────────────────────────────────────────────────────────────
// Vanilla GDT requires a mouse-click on every "OK" button — Game Released
// popups, achievement notifications, review windows, etc. add up. This
// listener wires ENTER to click the visible `.okButton` for those simple
// single-button dialogs.
//
// CONSERVATIVE BY DESIGN — does NOT auto-click:
//   - `.confirmActionButton` (purchase/sell/destructive confirmations)
//   - `.notificationOption1` / `.notificationOption2` (decision events
//      with multiple choices — picking the first one for the player
//      would silently railroad outcomes like the 1983 crash chain).
//   - Disabled or hidden buttons.
//   - Anything when focus is in an <input> / <textarea> / contenteditable
//     (form-submit semantics belong to the form, not the auto-click).
//
// Capture-phase keydown so ENTER is caught before vanilla's own handlers.
// preventDefault on the event so the keypress doesn't also trigger a
// click on whatever element was focused (e.g. the OK button itself,
// causing a double-fire).
(function () {
    if (typeof document === "undefined" || !document.addEventListener) return;

    function _isTextInputFocused() {
        try {
            var el = document.activeElement;
            if (!el) return false;
            var tag = (el.tagName || "").toLowerCase();
            if (tag === "input" || tag === "textarea" || tag === "select") return true;
            if (el.isContentEditable) return true;
        } catch (e) {}
        return false;
    }

    // Risky DOM signals — if ANY of these is visible the ENTER auto-click
    // is abandoned. Audit of every codeNw.js .okButton callsite
    // shows the OK in those dialogs commits a real decision (picks the
    // currently-highlighted slider option, spends cash, starts a
    // contract, etc.) and ENTER doing it silently would silently
    // railroad the player.
    //
    // NOTE about notifications: vanilla notifications use
    // .notificationOption1/2/3 (all share class .notificationButton),
    // NOT .okButton. A single-OK notification keeps option1 visible
    // and hides option2/3. A decision dialog (1983-crash etc.) makes
    // option2 visible too. So `.notificationOption2:visible` is the
    // signal used to skip decisions — option1 alone is safe.
    // NOTE: `.notificationOption3` is intentionally NOT in this list.
    // Vanilla single-OK notifications only hide .notificationOption2
    // (`m.find(".notificationOption2").hide()`) — option3 is left
    // VISIBLE as a stray template element even though no decision is
    // being offered. DOM probe confirmed: single-OK notif shows
    // option1=visible, option2=hidden, option3=visible. So option2
    // is the ONLY reliable decision-dialog signal: it is hidden for
    // single-OK and visible for every 2- and 3-option decision.
    var _ENTER_RISKY_SELECTORS = [
        ".rsActiveSlide",         // any roundabout-slider picker (booth, marketing, sequel/port, hire, R&D, card, applicant)
        ".notificationOption2",   // multi-option decision dialog (1983-crash etc.) — visible iff >= 2 real options
        ".confirmActionButton",   // purchase/sell confirmations (buy platform, etc.)
        ".cancelActionButton",    // binary choice (paired with confirm)
        ".trashGameButton",       // Release Game dialog has a Trash button next to OK
        ".releaseGameNameEdit"    // Release Game name input
    ];

    // Risky dialog IDs (mostly TAG-mod paths that re-render dialogs
    // without leaving the above selectors visible — list these by
    // container so they are still skipped).
    var _ENTER_RISKY_DIALOGS = [
        "#findContractWorkWindow",  // vanilla + TAG contract picker
        "#findStaffDialog",         // hire flow
        "#conferenceBoothPicker",   // G3 booth
        "#fullGameAvailable",       // trial → full-game purchase prompt
        "#releaseGameDialog",       // Release Game (auto-publish would lock title/genre)
        "#purchasePlatformDialog"   // platform licence purchase
    ];

    // Confirm-button selectors in priority order. The first one that
    // matches EXACTLY ONE visible button wins. Each is tried unscoped
    // (no .simplemodal-data parent filter) because simplemodal's
    // container class differs between versions and the risky-selector
    // check above already filters out picker/decision dialogs that
    // would have multiple confirm-like buttons.
    var _ENTER_OK_SELECTORS = [
        ".notificationButton:visible",          // vanilla notification popups
        ".notificationOption1:visible",         // alternate vanilla class (single-OK)
        ".tagReviewContinueButton:visible",     // TAG review window
        ".okButton:visible"                     // EULA, support, staff overview, conference animation, app-update
    ];

    function _findActionableOkButton() {
        // jQuery may not be globally available extremely early in load —
        // bail safely.
        if (typeof $ === "undefined") return null;
        // Bail on any risky widget being visible.
        for (var i = 0; i < _ENTER_RISKY_SELECTORS.length; i++) {
            if ($(_ENTER_RISKY_SELECTORS[i] + ":visible").length) return null;
        }
        for (var j = 0; j < _ENTER_RISKY_DIALOGS.length; j++) {
            if ($(_ENTER_RISKY_DIALOGS[j] + ":visible").length) return null;
        }
        // Decisions are never ENTER material: a visible notificationOption2
        // means the popup offers real choices (single-OK popups show only
        // option1+option3, both labelled OK). ENTER on a decision used to
        // slip through via the option1 selector below and, combined with
        // the srcElement gap (see _clickOk), registered as the LAST option
        // no matter what the player thought they confirmed.
        if ($(".notificationOption2:visible").length) return null;
        // Try each confirm-button selector in priority. First one that
        // matches exactly one visible button wins. >1 match indicates
        // either a decision dialog (filtered above) or an unrecognised
        // layout → skip rather than guess.
        for (var s = 0; s < _ENTER_OK_SELECTORS.length; s++) {
            var $btns = $(_ENTER_OK_SELECTORS[s]).not(".disabledButton");
            if ($btns.length === 1 && document.body.contains($btns[0])) {
                return $btns;
            }
        }
        return null;
    }

    // 200ms debounce so OS keyboard auto-repeat (typical 30-50ms when
    // ENTER is held) doesn't blitz through several queued dialogs in
    // one keypress. Player presses ENTER → one OK fires → next press
    // requires release+press, NOT held.
    var _lastEnterFire = 0;

    // Vanilla's notification handler derives the clicked option index from
    // event.srcElement ($(a.srcElement).hasClass("notificationOption1") ? 0
    // : option2 ? 1 : 2). A bare jQuery .trigger("click") carries no
    // srcElement, so the answer registered as index 2 regardless of the
    // button. The stamped event keeps ENTER's answer identical to a real
    // mouse click on the same button.
    function _clickOk($btn) {
        try {
            $btn.trigger($.Event("click", { srcElement: $btn[0], target: $btn[0] }));
        } catch (clickErr) {
            try { $btn.trigger("click"); } catch (clickErr2) {}
        }
    }

    // After a notification's typewriter completes, vanilla binds the
    // click handler INSIDE the completion callback. The typewriter is
    // async (createjs Tween chain) — even with Insta Typewriter
    // (delay=0) the chain still takes 100ms+ for long text. A single
    // .trigger("click") on the button before the binding lands is a
    // no-op. Solution: retry the click on a 100ms interval for up to
    // 2.5 seconds. Each retry re-finds the actionable button so a
    // notification CHAIN (one OK leads to the next notif appearing)
    // also gets dismissed correctly. Stops as soon as no actionable
    // button is found (queue empty) so polling does not run forever.
    function _enterDismissRetryLoop() {
        var attempts = 0;
        var maxAttempts = 25;     // 25 × 100ms = 2.5 seconds
        var emptyHits = 0;
        var iv = setInterval(function () {
            attempts++;
            if (attempts > maxAttempts) {
                clearInterval(iv);
                return;
            }
            var $btn = _findActionableOkButton();
            if (!$btn) {
                // 2 consecutive empty checks → queue done, stop early.
                if (++emptyHits >= 2) clearInterval(iv);
                return;
            }
            emptyHits = 0;
            _clickOk($btn);
        }, 100);
    }

    // Shared keydown handler. Registered on multiple targets/phases
    // below because NW.js 0.8 keyboard-event routing is unreliable —
    // covering document+window in both capture and bubble guarantees
    // the handler sees ENTER regardless of where focus is. `_handled`
    // de-dups the same physical keypress firing the handler 2-4 times.
    var _handledKeyStamp = 0;
    function _enterKeyHandler(e) {
        var key = e.keyCode || e.which;
        if (key !== 13) return;            // 13 = ENTER
        if (_isTextInputFocused()) return; // let forms handle their own ENTER
        var now = Date.now();
        // De-dup across the multiple registrations (document/window ×
        // capture/bubble all forward to this same function).
        if (now - _handledKeyStamp < 50) return;
        _handledKeyStamp = now;
        if (now - _lastEnterFire < 200) return;
        var $btn = _findActionableOkButton();
        if (!$btn) return;
        _lastEnterFire = now;
        if (e.preventDefault) e.preventDefault();
        if (e.stopPropagation) e.stopPropagation();
        // First-try synchronous click — works when button was already
        // wired (typewriter completed before ENTER pressed).
        try { $btn.trigger("click"); } catch (clickErr) {}
        // Speed up any running typewriter. Vanilla wires speedUpOnClick
        // on WINDOW (typewrite plugin: `a(window).on("click",l)`) so
        // triggering window click bumps the typewriter speed multiplier.
        try { $(window).trigger("click"); } catch (winErr) {}
        // Retry loop catches the case where the button wasn't wired at
        // first click (typewriter mid-animation).
        _enterDismissRetryLoop();
    }

    // Register on document + window, capture + bubble. NW.js 0.8 has
    // been seen to route key events to only some of these depending
    // on what currently holds focus (game canvas vs. a DOM element).
    try { document.addEventListener("keydown", _enterKeyHandler, true); } catch (e) {}
    try { document.addEventListener("keydown", _enterKeyHandler, false); } catch (e) {}
    try { window.addEventListener("keydown", _enterKeyHandler, true); } catch (e) {}
    try { window.addEventListener("keydown", _enterKeyHandler, false); } catch (e) {}
    // jQuery fallback — if vanilla/TAG bind keydown via jQuery and
    // stopPropagation it before native capture, jQuery's own event
    // system may still deliver to a document-level jQuery handler.
    try {
        if (typeof $ !== "undefined") {
            $(document).on("keydown.acEnterOk", _enterKeyHandler);
        }
    } catch (e) {}

    // ── Office shortcuts: N = Develop New Game, F5 = save to the current slot ──
    // Both replicate the exact code path of the office context menu and the
    // ESC menu's Save entry, and both stay inert whenever a dialog, the ESC
    // menu or the context menu is open, or a text field has focus. N needs
    // the same preconditions vanilla puts on the menu entry (idle studio, no
    // engine build, an idle staffer); F5 needs a save slot, since the game
    // has none before the first manual save and saveActualGame would write
    // to "slot_undefined".
    var _shortcutStamp = 0;
    function _uiBusy() {
        try {
            if (typeof UI !== "undefined") {
                if (typeof UI.isModalContentOpen === "function" && UI.isModalContentOpen()) return true;
                if (typeof UI._isModalContentOpen === "function" && UI._isModalContentOpen()) return true;
                if (typeof UI.isMenuOpen === "function" && UI.isMenuOpen()) return true;
            }
            var menu = document.getElementById("mainMenu");
            if (menu && (menu.offsetWidth || menu.offsetHeight)) return true;
            if (typeof $ !== "undefined" && $(".ui-dialog:visible, .simplemodal-container:visible").length) return true;
            // The mod's own windows (Guide, Notes, News, Industry Overview,
            // port workshop ...) are plain overlays vanilla's modal test
            // does not see; N started a game behind an open Guide.
            if (window.ACM && typeof window.ACM.isModWindowOpen === "function" && window.ACM.isModWindowOpen()) return true;
        } catch (e) {}
        return false;
    }
    function _shortcutKeyHandler(e) {
        var key = e.keyCode || e.which;
        if (key !== 78 && key !== 116) return;      // 78 = N, 116 = F5
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        if (_isTextInputFocused()) return;
        var now = Date.now();
        if (now - _shortcutStamp < 300) return;
        _shortcutStamp = now;
        try {
            if (typeof GameManager === "undefined" || !GameManager.company) return;
            if (_uiBusy()) return;
            var company = GameManager.company;
            if (key === 116) {
                if (e.preventDefault) e.preventDefault();
                if (company.slot === undefined || company.slot === null) return;
                if (typeof GameManager.saveActualGame !== "function") return;
                GameManager.saveActualGame();
                return;
            }
            var idleState = (typeof CharacterState !== "undefined" && CharacterState.Idle) || "Idle";
            var canStart = GameManager.isIdle() && !GameManager.currentEngineDev &&
                (company.staff || []).some(function (s) { return s && s.state === idleState; });
            if (!canStart) return;
            if (e.preventDefault) e.preventDefault();
            GameManager.flags.selectGameActive = false;
            GameManager.flags.createPack = false;
            GameManager.transitionToState(State.CreateGame);
        } catch (err) {}
    }
    try { document.addEventListener("keydown", _shortcutKeyHandler, true); } catch (e) {}
})();

// ─────────────────────────────────────────────────────────────────────────
// PLATFORM SET — new-game-screen toggle that restricts the platform pool to
// a subset (currently: All Platforms, Vanilla only). Chosen value is stored
// on company.flags.acPlatformSet and persists with the save.
//
// Strategy: Platforms.allPlatforms is mutated in place (.length = 0 + push)
// so cached references in vanilla / mod code stay valid. Two snapshots:
//   ACM._vanillaPlatformIds — captured in code_before.js before code.js runs.
//   ACM._allPlatformsSnapshot — captured at mod.allLoaded once every file
//   has registered its platforms. The filter rebuilds Platforms.allPlatforms
//   from this snapshot, optionally restricted to vanilla IDs.
//
// Custom consoles built by the player live in company.licencedPlatforms, not
// in Platforms.allPlatforms, so the filter does not affect them — a vanilla-
// only run still lets the player build and ship custom consoles.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var _allSnapshot = null;
    var _vanillaIds = null;

    function _buildVanillaIdSet() {
        var ids = (window.ACM && window.ACM._vanillaPlatformIds) || [];
        var set = {};
        for (var i = 0; i < ids.length; i++) set[ids[i]] = true;
        return set;
    }

    function _snapshotAll() {
        if (_allSnapshot) return;
        if (typeof Platforms === "undefined" || !Platforms.allPlatforms) return;
        _allSnapshot = [];
        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            _allSnapshot.push(Platforms.allPlatforms[i]);
        }
        _vanillaIds = _buildVanillaIdSet();
        // Expose for debugging / external readers.
        window.ACM._allPlatformsSnapshot = _allSnapshot;
    }

    // The custom set's name list. Loaded saves read company.flags; the
    // new-game path passes preferPending because GameManager.company can
    // still point at a PREVIOUSLY loaded company when the pre-init filter
    // sweep runs, and its old custom list must not shadow the pending
    // picker result.
    function _customMap(preferPending) {
        var list = null;
        if (preferPending && window._acPlatformSetCustomNames && window._acPlatformSetCustomNames.length) {
            list = window._acPlatformSetCustomNames;
        }
        if (!list) {
            try {
                var c = GameManager && GameManager.company;
                if (c && c.flags && c.flags.acPlatformSetCustom && c.flags.acPlatformSetCustom.length) {
                    list = c.flags.acPlatformSetCustom;
                }
            } catch (e) {}
        }
        if (!list && window._acPlatformSetCustomNames && window._acPlatformSetCustomNames.length) {
            list = window._acPlatformSetCustomNames;
        }
        if (!list || !list.length) return null;
        var m = {};
        for (var i = 0; i < list.length; i++) m[list[i]] = true;
        return m;
    }

    // ── FAMILY HANDOVERS ────────────────────────────────────────────────────
    // A model revision (Master System, Game Boy Color, GBA SP, DSi, Xbox One X) shares one
    // software market with its original, so the generator gives the pair one
    // curve: the original's platformRetireDate in code.js/vanillaOverrides IS
    // the revision's launch week and the revision continues the curve. That
    // only holds while the revision is in the pool. In Vanilla only, or a
    // Custom roster without the revision, the original keeps the family's
    // full life instead, so Game Boy does not vanish in 1998 with no successor.
    // acReplacedBy marks the handover for the "Platform Discontinued Mid-Dev"
    // event (events.js) and selects the handover retire text.
    var FAMILIES = [
        // Mark III (mod) hands over to the vanilla Master System ("Master V").
        { original: "68008baf-32c5-4195-9910-28e7c874b33c", revision: "Master V", name: "Sega Mark III", handover: "3/2/3", familyEnd: "3/8/4" },
        { original: "Gameling", revision: "b7c3e291-4f8a-4d12-a5e6-1c9d0f3b7a82", name: "Game Boy", handover: "10/7/4", familyEnd: "13/3/1" },
        { original: "81eda46b-d3e7-47e3-a9e3-b733d5af1213", revision: "6333f408-0727-4a26-928d-c5fe9c1b4e53", name: "Game Boy Advance", handover: "13/2/4", familyEnd: "19/8/3" },
        { original: "GS", revision: "ff29fd81-e1f2-4eca-a27f-7eaa804c8600", name: "Nintendo DS", handover: "19/2/2", familyEnd: "22/2/1" },
        { original: "mBox One", revision: "a6b004eb-e71a-4149-af2a-4b0231f3e7c4", name: "Xbox One", handover: "25/8/3", familyEnd: "27/11/3" }
    ];
    var _origRetireDesc = {};
    function _familyGuard() {
        try {
            var arr = Platforms.allPlatforms;
            if (!arr) return;
            var byId = {};
            for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].id) byId[arr[i].id] = arr[i];
            var hasDesc = typeof customRetireDescriptions !== "undefined";
            var hasHand = typeof customRetireHandoverDescriptions !== "undefined";
            for (var f = 0; f < FAMILIES.length; f++) {
                var fam = FAMILIES[f];
                var orig = byId[fam.original];
                if (!orig) continue;
                var rev = byId[fam.revision];
                if (hasDesc && _origRetireDesc[fam.name] === undefined) _origRetireDesc[fam.name] = customRetireDescriptions[fam.name] || null;
                if (rev) {
                    orig.platformRetireDate = fam.handover;
                    orig.acReplacedBy = rev.name;
                    if (hasDesc && hasHand && customRetireHandoverDescriptions[fam.name]) customRetireDescriptions[fam.name] = customRetireHandoverDescriptions[fam.name];
                } else {
                    orig.platformRetireDate = fam.familyEnd;
                    orig.acReplacedBy = null;
                    if (hasDesc && _origRetireDesc[fam.name]) customRetireDescriptions[fam.name] = _origRetireDesc[fam.name];
                }
            }
        } catch (e) {}
        // The original's licence follows its life in this pool.
        if (window.ACM && typeof window.ACM.applyPlatformLicences === "function") window.ACM.applyPlatformLicences();
    }
    window.ACM.applyFamilyGuard = _familyGuard;

    function _applyFilter(setName, preferPending) {
        if (!_allSnapshot) _snapshotAll();
        if (!_allSnapshot) return;
        if (!_vanillaIds) _vanillaIds = _buildVanillaIdSet();
        var arr = Platforms.allPlatforms;
        arr.length = 0;
        if (setName && setName !== "all" && window.ACM && typeof ACM.platformInSet === "function") {
            // Membership per set lives in platformSets.js; unknown keys fail
            // open there, so a stale save flag degrades to All Platforms.
            var customMap = setName === "custom" ? _customMap(preferPending) : null;
            for (var i = 0; i < _allSnapshot.length; i++) {
                var p = _allSnapshot[i];
                if (p && ACM.platformInSet(p, setName, _vanillaIds, customMap)) arr.push(p);
            }
        } else {
            for (var j = 0; j < _allSnapshot.length; j++) {
                arr.push(_allSnapshot[j]);
            }
        }
        _familyGuard();
    }

    function _readFlag() {
        try {
            var c = GameManager && GameManager.company;
            if (c && c.flags && c.flags.acPlatformSet) return c.flags.acPlatformSet;
        } catch (e) {}
        return "all";
    }

    function _writeFlag(val) {
        try {
            var c = GameManager && GameManager.company;
            if (c) {
                if (!c.flags) c.flags = {};
                c.flags.acPlatformSet = val;
            }
        } catch (e) {}
    }

    // The sentence under the Platform Set dropdown and the count on its
    // "Show platforms" button follow the selected set. Called on every
    // change, after the custom picker and by mpNewGame.js when a room or the
    // player's own values set the dropdown.
    ACM.syncPlatformSetDesc = function () {
        try {
            var $sel = $("#acPlatformSetSelection");
            if (!$sel.length) return;
            var key = $sel.val() || "all";
            var def = ACM.platformSetDef ? ACM.platformSetDef(key) : null;
            var desc = def && def.desc ? def.desc.localize() : "";
            $("#acPlatformSetDesc span").text(desc);
            var n = ACM.platformSetNames ? ACM.platformSetNames(key).length : 0;
            $("#acPlatformSetShow").text("Show platforms ({0})".localize().format(n));
        } catch (e) {}
    };

    // Inject the Platform Set dropdown into the new-game-screen feature panel.
    // Lives next to Game Length / Pirate Mode (an earlier IIFE handles those).
    // Chaining ACM.patch with a distinct tag wraps the earlier patch so both
    // onOpen modifications fire — the pirate-mode wrap installs first, this
    // one second, so this onOpen runs after pirate-mode finishes its work.
    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        if (selector === "#newGameView" && opts) {
            var _orig = opts.onOpen;
            opts.onOpen = function () {
                if (_orig) {
                    try { _orig.apply(this, arguments); } catch (e) {}
                }
                try {
                    // Don't re-inject if a previous open already added the row.
                    if ($("#acPlatformSetSelection").length) { ACM.syncPlatformSetDesc(); return; }

                    // Query from document root — pirateModeSelection /
                    // gameLengthSelection are not guaranteed to live inside
                    // .featureSelectionPanel (TAG or future GDT builds can
                    // move them). The earlier panel-scoped find() returned
                    // empty there and skipped injection silently.
                    var $anchorSelect = $("#pirateModeSelection");
                    if (!$anchorSelect.length) $anchorSelect = $("#gameLengthSelection");
                    if (!$anchorSelect.length) return;
                    // Vanilla's advanced-options structure: each option is a
                    // .centeredButtonWrapper holding an <h2> heading plus the
                    // select, FOLLOWED by a separate description <div>. The
                    // row mirrors that markup exactly (same typography as
                    // Game Length / Pirate Mode) and inserts after the pirate
                    // description so that text stays with its own dropdown.
                    var $anchorRow = $anchorSelect.closest(".centeredButtonWrapper");
                    if (!$anchorRow.length) $anchorRow = $anchorSelect.closest("div");
                    if (!$anchorRow.length) return;
                    var $anchorDesc = $anchorRow.next("div");

                    var $row = $('<div class="centeredButtonWrapper" id="acPlatformSetRow"></div>');
                    var $sel = $("<select>")
                        .attr("id", "acPlatformSetSelection")
                        .css("max-width", "250px");
                    // Match the anchor dropdown's rendered width exactly: a
                    // select auto-sizes to its longest option, so "No Toys &
                    // Edutainment" made this one wider than its neighbours.
                    // A fixed width clips long labels in the closed control;
                    // the opened list still shows them in full.
                    var _anchorW = $anchorSelect.outerWidth();
                    if (_anchorW && _anchorW > 60) $sel.css("width", _anchorW + "px");
                    // Options come from ACM.PLATFORM_SET_DEFS (platformSets.js) so
                    // new sets appear here without touching the UI code. Fallback
                    // to the two classic options if the file failed to load.
                    var _defs = (window.ACM && ACM.PLATFORM_SET_DEFS) ||
                        [{ key: "all", label: "All Platforms" }, { key: "vanilla", label: "Vanilla only" }];
                    for (var di = 0; di < _defs.length; di++) {
                        $sel.append($("<option>").attr("value", _defs[di].key).text(_defs[di].label.localize()));
                    }
                    // "Show platforms (N)" opens the set's list in the Custom
                    // picker's view mode. Same classes and geometry as the
                    // multiplayer row's small buttons, so all four looks theme it.
                    var $show = $('<button id="acPlatformSetShow" class="baseButton whiteButton btn-tm-action btn-tm-action-light"></button>').css({
                        width: "auto", minWidth: "96px", height: "30px", lineHeight: "28px",
                        padding: "0 14px", margin: "6px 0 0 0", fontSize: "12pt", fontStyle: "normal"
                    });
                    $row.append("<br>").append($("<h2>").text("Platform Set".localize())).append($sel).append("<br>").append($show);

                    // Default to "all". The dropdown is for new-game choice
                    // only; existing saves keep their flag through saves.loaded.
                    $sel.val(window._acPlatformSetDropdown || "all");
                    window._acPlatformSetDropdown = $sel.val();
                    // "Custom (N)" label when a custom list is pending from
                    // earlier this session.
                    var _updateCustomLabel = function () {
                        var names = window._acPlatformSetCustomNames;
                        var $opt = $sel.find('option[value="custom"]');
                        if ($opt.length && names && names.length) {
                            $opt.text("Custom ({0})".localize().format(names.length));
                        }
                    };
                    _updateCustomLabel();
                    // The previous pick is tracked on the element itself: the select
                    // persists in the DOM across setup sessions while the window
                    // mirror is cleared at game start, so mirror-based "previous"
                    // could revert a cancelled Custom to the wrong preset.
                    $sel.data("acPrev", $sel.val());
                    // The custom picker, with these names on the Included side.
                    // Cancel puts back the set that was selected before.
                    var _openCustom = function (seed, prev) {
                        $sel.val("custom");
                        ACM.showPlatformPicker({
                            seed: seed,
                            onOk: function (names) {
                                window._acPlatformSetCustomNames = names;
                                window._acPlatformSetDropdown = "custom";
                                $sel.data("acPrev", "custom");
                                _updateCustomLabel();
                                ACM.syncPlatformSetDesc();
                            },
                            onCancel: function () {
                                $sel.val(prev);
                                window._acPlatformSetDropdown = prev;
                                ACM.syncPlatformSetDesc();
                            }
                        });
                    };
                    $sel.off("change.acPlatformSet").on("change.acPlatformSet", function () {
                        var val = $(this).val();
                        if (val === "custom" && window.ACM && typeof ACM.showPlatformPicker === "function") {
                            var prev = $sel.data("acPrev") || "all";
                            // The last custom list, or the members of the preset
                            // that was selected before "Custom..." was picked.
                            var seed = (window._acPlatformSetCustomNames && window._acPlatformSetCustomNames.length)
                                ? window._acPlatformSetCustomNames
                                : ACM.platformSetNames(prev === "custom" ? "all" : prev);
                            _openCustom(seed, prev);
                            return;
                        }
                        window._acPlatformSetDropdown = val;
                        $sel.data("acPrev", val);
                        ACM.syncPlatformSetDesc();
                    });
                    $show.off("click.acPlatformSet").on("click.acPlatformSet", function (ev) {
                        if (ev && ev.preventDefault) ev.preventDefault();
                        if (!window.ACM || typeof ACM.showPlatformPicker !== "function") return;
                        if (typeof Sound !== "undefined" && Sound.click) Sound.click();
                        var key = $sel.val() || "all";
                        var names = ACM.platformSetNames(key);
                        // A set a room has locked can only be looked at. An
                        // open Custom set goes straight to its editable picker.
                        var locked = $sel.prop("disabled");
                        if (key === "custom" && !locked) {
                            _openCustom(names, "custom");
                            return;
                        }
                        var def = ACM.platformSetDef(key);
                        var title = key === "custom" ? "Custom Platform Set".localize()
                            : (def ? def.label : "All Platforms").localize();
                        ACM.showPlatformPicker({
                            view: true,
                            title: title,
                            seed: names,
                            onCustomize: locked ? null : function (list) { _openCustom(list, key); }
                        });
                    });

                    // One sentence for the selected set, under the dropdown.
                    // Kept short: the options panel is height-budgeted.
                    var $rowDesc = $('<div id="acPlatformSetDesc" style="margin-left: 20px; margin-right: 10px"><span></span></div>');
                    var $insertAfter = $anchorDesc.length ? $anchorDesc : $anchorRow;
                    $insertAfter.after($row);
                    $row.after($rowDesc);
                    ACM.syncPlatformSetDesc();
                } catch (e) {}
            };
        }
        return original(selector, opts);
    }, "platformSetUI");

    // Capture the dropdown value at closeNewGameView. Apply the filter BEFORE
    // original() runs so vanilla's game-initialisation logic (any sidebar
    // builder, market-share renderer, or platform-list cache) sees the already
    // filtered Platforms.allPlatforms. Writing the flag has to wait until
    // after original() because GameManager.company is only created in there.
    // Pirate Mode Light uses the same hook with a different tag; both patches
    // chain (this one wraps the pirate patch, so it runs around it).
    ACM.patch(UI, "closeNewGameView", function (original) {
        // Read the select element as a fallback in case the change-event
        // never fired (Chromium 30 + jQuery has occasionally been flaky
        // about delegated change events on appended <select> elements).
        // Mirrors the pattern Pirate Mode Light uses.
        // The live select is ground truth: the change event can get lost on
        // Chromium 30 (documented flakiness with appended selects), and the
        // window mirror is seeded to "all" at injection, so reading the
        // mirror first silently discarded a lost pick. The mirror is only
        // the fallback for when the select is no longer in the DOM.
        var pick = (function () {
                    var $el = $("#acPlatformSetSelection");
                    return $el.length ? $el.val() : null;
                })()
                || window._acPlatformSetDropdown
                || "all";
        // A lost change event can leave the select on "custom" without the
        // picker ever having produced a list. Degrade explicitly to All
        // Platforms so the saved flag stays consistent with the actual pool
        // instead of writing "custom" with no list (silent fail-open).
        if (pick === "custom" && !_customMap(true)) pick = "all";
        try { _applyFilter(pick, true); } catch (e1) {}
        original();
        try { _writeFlag(pick); } catch (e2) {}
        // The custom set additionally persists its name list.
        try {
            if (pick === "custom") {
                var c2 = GameManager && GameManager.company;
                if (c2) {
                    if (!c2.flags) c2.flags = {};
                    c2.flags.acPlatformSetCustom = (window._acPlatformSetCustomNames || []).slice();
                }
            }
        } catch (e2b) {}
        // Re-apply once more after original(). If vanilla's game-start logic
        // pushed anything new into Platforms.allPlatforms (unlikely but cheap
        // to defend against), the second sweep keeps the filter sticky.
        try { _applyFilter(pick, true); } catch (e3) {}
        // Re-run overrideVanilla so per-set platform tweaks (PC.published
        // resets to "0/1/1" when vanilla-only, "8/3/4" otherwise) pick up
        // the flag that was just written. Without this PC stays gated to
        // year 8 in a vanilla-only run.
        try {
            if (window.ACM && typeof window.ACM.runOverrideVanilla === "function") {
                window.ACM.runOverrideVanilla();
            }
        } catch (e4) {}
        // Week 0's release loop ran inside vanilla's _setupNewGame, before the
        // platform set existed, against the full roster. Platforms whose date
        // the set just moved to "0/1/1" (PC and G64 in Vanilla only) would
        // otherwise never enter the company arrays until the next load's
        // catch-up, and every week-0 platform the set excludes would stay in
        // them (seen in the Vanilla only probe: Atari 2600 and Game & Watch
        // next to the PC).
        try {
            if (window.ACM && typeof window.ACM.catchUpPlatformArrays === "function") {
                window.ACM.catchUpPlatformArrays(true, true);
            }
        } catch (e5) {}
        window._acPlatformSetDropdown = null;
    }, "closeNewGamePlatformSet");

    // Rival Studios on the new-game screen: a per-run choice like Pirate Mode
    // and Platform Set, in the row after Platform Set. Patched after the
    // Platform Set UI in this file, so this onOpen runs once that row exists.
    // The options rows sit in a scroll box (.acNgScroll, see the new-game
    // screen patches), so the row adds a scroll rather than pushing the
    // panel.
    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        if (selector === "#newGameView" && opts) {
            var _orig = opts.onOpen;
            opts.onOpen = function () {
                if (_orig) {
                    try { _orig.apply(this, arguments); } catch (e) {}
                }
                try {
                    // The view is a persistent template: a second setup in the
                    // same session keeps the row and its last value.
                    if ($("#acRivalsSelection").length) return;
                    var $after = $("#acPlatformSetRow").next("div");
                    if (!$after.length) $after = $("#acPlatformSetRow");
                    if (!$after.length) {
                        var $pr = $("#pirateModeSelection").closest(".centeredButtonWrapper");
                        $after = $pr.next("div").length ? $pr.next("div") : $pr;
                    }
                    if (!$after.length) return;
                    var $row = $('<div class="centeredButtonWrapper" id="acRivalsRow"></div>');
                    // Same width rule as ngApply's pass over the panel's
                    // selects, set here too so the first frame is not
                    // auto-sized before the 120ms pass reaches this one.
                    var $sel = $("<select>").attr("id", "acRivalsSelection").css({
                        width: "96%",
                        "max-width": "96%",
                        "-webkit-box-sizing": "border-box",
                        "box-sizing": "border-box"
                    });
                    $sel.append($("<option>").attr("value", "on").text("On".localize()));
                    $sel.append($("<option>").attr("value", "off").text("Off".localize()));
                    $sel.val("on");
                    $row.append("<br>").append($("<h2>").text("Rival Studios".localize())).append($sel).append("<br>");
                    var $rowDesc = $('<div id="acRivalsRowDesc" style="margin-left: 20px; margin-right: 10px"><span></span></div>');
                    $rowDesc.find("span").text("Off plays this run without the six AI studios.".localize());
                    $after.after($row);
                    $row.after($rowDesc);
                } catch (e) {}
            };
        }
        return original(selector, opts);
    }, "rivalsUI");

    // The company only exists once vanilla's closeNewGameView has run, and
    // saves.newGame has already seeded the six studios by then; the switch
    // drops that roster (it has no history yet) and writes the save flag.
    ACM.patch(UI, "closeNewGameView", function (original) {
        var off = false;
        try {
            var $rs = $("#acRivalsSelection");
            off = $rs.length > 0 && $rs.val() === "off";
        } catch (e) {}
        original();
        if (off) {
            try {
                if (window.ACM && typeof ACM.setRivalsEnabled === "function") ACM.setRivalsEnabled(false, true);
            } catch (e2) {}
        }
    }, "closeNewGameRivals");

    // Snapshot every platform once every mod file has registered. mod.allLoaded
    // fires after the synchronous code.js / topics.js / nichePlatforms.js etc.
    // finishes its GDT.addPlatform calls, so Platforms.allPlatforms contains
    // the full 225-entry set at this point.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        _snapshotAll();
    });

    // Save loading happens in two phases and the ORDER matters here.
    //
    // saves.loading fires BEFORE Company.load, so GameManager.company is
    // still the PREVIOUS company: reading acPlatformSet there filtered the
    // registry with the old save's set. Loading a filtered save and then a
    // wider one left the registry narrow while Company.load was resolving
    // licencedPlatforms / gameLog against it, so platforms outside the old
    // set resolved to undefined and could be written back on the next save.
    //
    // The registry is therefore RESTORED to the full roster during loading,
    // and the target save's own set is read and applied on saves.loaded,
    // once company.flags belongs to the save being opened.
    GDT.on(GDT.eventKeys.saves.loading, function () {
        _snapshotAll();
        _applyFilter("all");
    });
    if (GDT.eventKeys.saves.loaded) {
        GDT.on(GDT.eventKeys.saves.loaded, function () {
            _snapshotAll();
            _applyFilter(_readFlag());
        });
    }

    // Expose helpers so other files (events.js gating, debug consoles) can
    // read the active set without duplicating the flag plumbing.
    window.ACM.getPlatformSet = _readFlag;
    window.ACM.isVanillaOnly = function () { return _readFlag() === "vanilla"; };
})();

// ─────────────────────────────────────────────────────────────────────────
// REVIEW MESSAGE POOLS — adds mod-written reviewer lines on top of vanilla's
// Reviews.getGenericReviewMessage pool. Four sub-pools per integer score 1-10:
//   common  — generic enough to fit any release (regular, sequel, remake, port)
//   port    — port-flavoured ("A worthy conversion."), gated on game.flags.portOf
//   remake  — remake-flavoured, gated on game.flags.isRemake
//   sequel  — sequel-flavoured, gated on game.sequelTo
//
// When the patched function runs it rolls 50/50: half the time it delegates
// to vanilla's pool (player keeps seeing the lines they're used to), half the
// time it picks from common[score] PLUS the type-specific sub-pool that
// matches the game. Per-reviewer randomization breaks the previous "four
// reviewers all picking the same single string" cluster — even when four
// reviewers land on the same integer score, each pulls independently.
//
// Port.js piggybacks on the same patched function by passing portGame to
// Reviews.getGenericReviewMessage so port-flavoured lines fire there too;
// the inline pool that used to live in port.js is removed.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    // Score 0 (mod-added easter egg, see afterGameReview hook above) and
    // score 11 (vanilla 11/10) only ever land on one reviewer of the four,
    // so the per-type pools are kept short — one signature line per pool is
    // plenty for the rarity. Vanilla supplies 4 strings of its own at score
    // 11 and zero at score 0, so when the patched picker rolls mod-side the
    // common pool is what carries variety.
    var POOLS = {
        common: {
            0:  ["0 out of 10. Beneath classification.",
                 "0 out of 10. A new floor for the medium.",
                 "0 out of 10. Nothing here works.",
                 "0 out of 10. Not a single part is defensible.",
                 "0 out of 10. We found no game worth reviewing."],
            1:  ["Painful experience.", "Avoid this one.", "A genuine miss.",
                 "Nothing comes together.", "Broken at its foundations.",
                 "A chore without reward.", "We struggled to find a redeeming feature.",
                 "An ordeal best avoided."],
            2:  ["Forgettable.", "Hard to defend.", "Underbaked throughout.",
                 "A rough idea in rougher shape.", "Rarely rises above frustration.",
                 "Too many problems to overlook.", "There is little worth salvaging.",
                 "Feels unfinished in every department.", "Even patient players will struggle."],
            3:  ["Misses the point.", "Half-finished.", "Falls flat.",
                 "A few sparks cannot save it.", "Good intentions, poor results.",
                 "Never finds its footing.", "The flaws overwhelm the fun.",
                 "Too uneven to recommend.", "Needed far more time."],
            4:  ["Mixed at best.", "Below the bar.", "Mostly meh.",
                 "Some good ideas, weakly delivered.", "Works, but seldom entertains.",
                 "A frustratingly uneven experience.", "The promise never becomes payoff.",
                 "Hard to recommend as it stands.", "One step short of worthwhile."],
            5:  ["Half-decent.", "Adequate.", "OK in stretches.",
                 "Perfectly average.", "Fun comes and goes.",
                 "Neither a failure nor a success.", "There is something here, just not enough.",
                 "A cautious recommendation at best.", "Better in theory than in practice."],
            6:  ["A decent time.", "Worth a try.", "Pretty fun.",
                 "Flawed, but easy to enjoy.", "A respectable release.",
                 "Its strengths outweigh its stumbles.", "Good enough to keep us playing.",
                 "A modest success.", "Not essential, but worthwhile."],
            7:  ["Genuinely enjoyable.", "A pleasant surprise.", "Recommended.",
                 "A dependable crowd-pleaser.", "Easy to recommend.",
                 "Strong where it matters.", "Consistently entertaining.",
                 "A polished and rewarding release.", "Well worth your time."],
            8:  ["Highly recommended.", "Sticks the landing.", "Plays great throughout.",
                 "Excellent from start to finish.", "An easy recommendation.",
                 "Smart, polished, and memorable.", "A standout release.",
                 "Gets almost everything right.", "The kind of game we keep returning to."],
            9:  ["Don't miss this one.", "Top of the crop.", "Genuinely special.",
                 "Outstanding in nearly every respect.", "A triumph of craft and confidence.",
                 "Among the year's essential releases.", "Remarkably difficult to put down.",
                 "This is what excellence looks like.", "An unforgettable achievement."],
            10: ["An instant classic.", "Defines its genre.", "Required playing.",
                 "A masterpiece without qualification.", "As close to perfect as games get.",
                 "An all-time great.", "Exceptional in every detail.",
                 "A defining work for the medium.", "Nothing less than extraordinary."],
            11: ["11 out of 10. Hand on heart, perfect.",
                 "11 out of 10. Sets the new benchmark.",
                 "11 out of 10. Rewrites the rulebook.",
                 "11 out of 10. Somehow beyond exceptional.",
                 "11 out of 10. A once-in-a-generation achievement."]
        },
        port: {
            0:  ["0 out of 10. Cancel the port. Bury it."],
            1:  ["Why was this ever ported?", "Should have stayed buried.", "A textbook bad port.", "Ported by committee, apparently."],
            2:  ["Lost something in translation.", "The original deserved better.", "Port done dirty.", "A quick cash-in conversion.", "A conversion with almost nothing intact."],
            3:  ["Doesn't run right here.", "Misses the source material.", "Where is the polish?", "The frame rate tells the real story.", "This hardware deserved a better effort."],
            4:  ["A rough conversion.", "Plays, just barely.", "Better off with the original.", "Functional, and that is the kindest word.", "Too compromised to recommend this version."],
            5:  ["Serviceable port.", "Plays the part.", "Acceptable on this hardware.", "Runs fine, nothing more.", "Gets the job done."],
            6:  ["A decent port.", "Faithful enough.", "Worth a look on this platform.", "The original shines through.", "No surprises, no regrets."],
            7:  ["Holds up here.", "A solid port.", "Translates well.", "Feels right at home here.", "Smooth conversion work."],
            8:  ["Great pickup on this platform.", "Plays beautifully.", "A worthy conversion.", "Hard to believe it is a port.", "Better here than it has any right to be."],
            9:  ["The definitive version.", "Even better than I remembered.", "A port to remember.", "Sets the standard for ports.", "The way to play it now."],
            10: ["Surpasses the original.", "Essential on this platform.", "Port of the year.", "Makes the original obsolete.", "A masterclass in porting."],
            11: ["11 out of 10. The definitive port, forever."]
        },
        remake: {
            0:  ["0 out of 10. Murder of a classic."],
            1:  ["Should have stayed retired.", "Disrespects the original.", "Unrecognizable mess."],
            2:  ["Loses what made it great.", "A misguided revival.", "The original is right there."],
            3:  ["Why revisit this?", "Half a remake.", "Doesn't justify itself."],
            4:  ["Just play the original.", "Adds little.", "Skin-deep changes."],
            5:  ["A passable update.", "Modernized just enough.", "Mostly faithful."],
            6:  ["A respectful refresh.", "Hits the same notes.", "Holds the line."],
            7:  ["Modernized nicely.", "The classic, refreshed.", "A welcome return."],
            8:  ["Honors the original.", "Cleaner than before.", "A loving remake."],
            9:  ["Better than I remembered.", "The definitive version.", "Justifies its existence."],
            10: ["Surpasses the original.", "How a remake should be done.", "The new gold standard."],
            11: ["11 out of 10. Reborn, not just remade."]
        },
        sequel: {
            0:  ["0 out of 10. The series ends today."],
            1:  ["Tarnishes the legacy.", "How did we get here?", "A franchise low."],
            2:  ["Should never have shipped.", "Embarrassing follow-up.", "What happened?", "A sequel in name, a failure in practice."],
            3:  ["Misses what made the first work.", "A step backwards.", "Doesn't earn its name.", "The series has lost its direction."],
            4:  ["Less than its predecessors.", "Forgettable continuation.", "Treading water.", "Familiar, but noticeably worse."],
            5:  ["A safe sequel.", "Plays it too safe.", "Steady, nothing more.", "A continuation with little reason to exist."],
            6:  ["A reasonable follow-up.", "Holds the line.", "More of the same, done well.", "A modest return for familiar fans."],
            7:  ["Builds on the original.", "A worthy follow-up.", "Improves where it counts.", "A confident next chapter."],
            8:  ["Lives up to the original.", "A solid step forward.", "Series at its best.", "Moves the series forward with purpose."],
            9:  ["Eclipses the original.", "Series-defining.", "A new high for the franchise.", "The rare sequel that improves everything."],
            10: ["The pinnacle of the series.", "How a sequel should be done.", "Generation-defining follow-up.", "A new summit for the entire series."],
            11: ["11 out of 10. Successors will measure themselves by this."]
        }
    };
    window.ACM.reviewPools = POOLS;

    function _scoreKey(score) {
        var s = Math.round(score);
        if (s < 0) s = 0;
        if (s > 11) s = 11;
        return s;
    }

    // Detect which type-specific pool applies to a given game. Order matters:
    // a sequel-of-a-port (game.sequelTo set AND flags.portOf set) is treated
    // as a port — the port-flavoured line set fits the situation more
    // narrowly than the sequel one.
    function _typePool(game, score) {
        if (!game || !game.flags) return null;
        if (game.flags.portOf) return POOLS.port[score];
        if (game.flags.isRemake) return POOLS.remake[score];
        if (game.sequelTo) return POOLS.sequel[score];
        return null;
    }

    // Expose so port.js (and any later helper) can ask for a mod-pool pick
    // directly without going through the vanilla patch.
    window.ACM.pickReviewMessage = function (game, score) {
        var s = _scoreKey(score);
        var pool = POOLS.common[s].slice();
        var typed = _typePool(game, s);
        if (typed) pool = pool.concat(typed);
        // Localized at pick time, as vanilla does with its own lines; the
        // review stores the text in the language the game was played in.
        return pool[Math.floor(Math.random() * pool.length)].localize();
    };

    // Patch vanilla's per-reviewer message picker. Half the time fall through
    // to vanilla so the strings players remember keep appearing; the other
    // half pick from common + type-specific so the mod's variety shows up.
    // Vanilla throws on score 0 (`throw "score cannot be 0"`) — that score is
    // mod-added so the patch always takes the mod path there. Score 11 is
    // vanilla-supported, so the 50/50 still applies normally.
    if (typeof Reviews !== "undefined" && typeof Reviews.getGenericReviewMessage === "function") {
        ACM.patch(Reviews, "getGenericReviewMessage", function (original, game, score) {
            var s = _scoreKey(score);
            if (s === 0) {
                return window.ACM.pickReviewMessage(game, s);
            }
            if (Math.random() < 0.5) {
                return original(game, score);
            }
            return window.ACM.pickReviewMessage(game, s);
        }, "reviewMessagePool");
    }
})();

// ─────────────────────────────────────────────────────────────────────────
// SPAWN POINT BUBBLE OPTIMIZATION — late-game development lag fix.
//
// Two stacked optimisations on Character.prototype.spawnPoint (codeNw.js:1769),
// both bubble-targeted — staff animations, walking, thinking and UI tweens
// are untouched.
//
// 1) Capped-tween short-circuit (always on)
//    Vanilla's grouped path bumps targetScaleX/Y by +0.2 (capped at 2) and
//    schedules a createjs.Tween that interpolates from old→new scale over
//    100ms on every spawn. Once cap is hit the tween animates 2→2 — a visual
//    no-op that still allocates a Tween object and runs the scheduler.
//    Hundreds of spawns per stage × 6 staff = the dominant tween load.
//    Skipping the allocation here is invariant (visuals were unchanged).
//
// 2) Duration halving (gated on `faster-bubbles` setting)
//    The caller-supplied duration `f` (typically ~2000ms) controls the
//    lifetime of the alpha/position/scale tweens spawnPoint registers for a
//    first-spawn bubble. Halving `f` halves how long each bubble holds a
//    slot in createjs.Tween._tweens, roughly halving concurrent tween count
//    without changing what the player sees beyond bubbles fading faster.
//    Toggleable so players who prefer the original pacing can keep it.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof Character === "undefined" || !Character.prototype || typeof Character.prototype.spawnPoint !== "function") return;

    function _fasterBubblesOn() {
        try {
            var s = GDT.getDataStore('allconsoles2026').settings;
            return s['faster-bubbles'] !== false;
        } catch (e) { return false; }
    }

    ACM.patch(Character.prototype, "spawnPoint", function (original, a, c, f, d) {
        // 1) Cap short-circuit on grouped path.
        try {
            if (this.spawnPointVisuals
                && this.spawnPointVisuals.gameId === GameManager.gameId
                && typeof GameFlags !== "undefined"
                && GameFlags.GROUP_POINTS
                && c in this.spawnPointVisuals) {
                var k = this.spawnPointVisuals[c];
                if (k && k.targetScaleX === 2 && k.targetScaleY === 2) {
                    k.weight++;
                    k.ids.push(a);
                    if (k.textShape) k.textShape.text = k.weight;
                    GameManager.increaseSpawnedPoints();
                    return [];
                }
            }
        } catch (e) {}
        // 2) Halve duration on first-spawn bubble when setting is on. Lower
        //    bound at 400ms so the alpha-fade phase (f/8 = 50ms) still
        //    completes visibly. f is a number for normal spawn calls; guard
        //    against unexpected non-number inputs.
        if (typeof f === "number" && isFinite(f) && _fasterBubblesOn()) {
            f = Math.max(400, f * 0.5);
        }
        return original(a, c, f, d);
    }, "spawnPointBubbleOpt");
})();

// ─────────────────────────────────────────────────────────────────────────
// ANIMATION + TRAINING-COMPLETE SAFETY PATCHES
//
// Two vanilla bugs that can take a save out cold:
//
// 1) CompositeBitmapAnimation.prototype.onAnimationEnd (codeNw.js:1720)
//    accesses a.currentStoryBoard.length WITHOUT first checking that
//    a.currentStoryBoard exists. When the storyboard is null/undefined
//    the call throws "Cannot read property 'length' of null" deep inside
//    the EaselJS sprite tick, surfacing only as an animation-end stack:
//      onAnimationEnd at codeNw.js:1720:488
//      onAnimationEnded at codeNw.js:1714:414
//      _normalizeFrame at easeljs-0.5.0.js:1773
//    Seen on long saves (~8h in) shortly after load.
//    Vanilla's source can't be edited from here, but a try/catch on the
//    prototype swallows the throw and the animation does not fire its
//    end callback — visual minor, save intact.
//
// 2) Character.prototype.finishTraining (codeNw.js:284) sets
//    this.flags.lastTrainingId = a.id without a null guard on `a`. The
//    only caller (codeNw.js:67 m()) does
//       var l = Training.getAllTrainings().first(x => x.id === g.id);
//       a.finishTraining(l);
//    so when a save references a Training ID whose namespace entry was
//    deleted (port task completed mid-save, or a mod was uninstalled
//    between sessions), l is undefined and `a.id` throws. Wrap to noop
//    on null so the rest of vanilla's training cleanup still runs.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    try {
        if (typeof CompositeBitmapAnimation !== "undefined" &&
            CompositeBitmapAnimation.prototype &&
            typeof CompositeBitmapAnimation.prototype.onAnimationEnd === "function") {
            ACM.patch(CompositeBitmapAnimation.prototype, "onAnimationEnd", function (original, a, c) {
                try {
                    if (a && a.currentStoryBoard) {
                        return original(a, c);
                    }
                    return;
                } catch (e) {
                    if (window.ACM && ACM.logDebug) {
                        try { ACM.logDebug("animEnd", "onAnimationEnd swallowed: " + (e && e.message)); } catch (eL) {}
                    }
                }
            }, "compositeOnAnimationEndGuard");
        }
    } catch (eOuter) {}

    try {
        if (typeof Character !== "undefined" &&
            Character.prototype &&
            typeof Character.prototype.finishTraining === "function") {
            ACM.patch(Character.prototype, "finishTraining", function (original, a) {
                if (a && typeof a.id !== "undefined") {
                    return original(a);
                }
                if (window.ACM && ACM.logDebug) {
                    try { ACM.logDebug("finishTraining", "called with null/missing training - noop"); } catch (eL) {}
                }
            }, "finishTrainingNullGuard");
        }
    } catch (eOuter2) {}
})();

// ─────────────────────────────────────────────────────────────────────────
// G3 BOOTH PICKER SAFETY PATCH
//
// Vanilla's #conferenceBoothPicker (codeNw.js:791) wires its OK button click
// handler to:
//   var a = d.find(".rsActiveSlide").find(".boothTitle").text();
//   var b = company.booths.first(function (b) { return b.name == a; });
//   ... b.cost ...
//
// If another mod (Rename Anything, sometimes UltimateLib) mutates the
// .boothTitle text in the DOM after the slider is built, the name lookup
// returns null and accessing b.cost throws "Cannot read property 'cost' of
// null" at codeNw.js:791:68, leaving the G3 menu unusable.
//
// This patch wraps UI.showModalContent for #conferenceBoothPicker. After
// vanilla's onOpen finishes (slider built, click handler bound), the OK
// click handler is replaced with a defensive version that falls back to:
//   1. matching the title text against the original booth names captured at
//      open time (catches the case where the rename mod swapped texts after
//      vanilla's loop set them)
//   2. picking the booth by the slider's current slide index (matches
//      vanilla's build order which skips empty-description booths the same
//      way the helper above does)
// If everything else fails the click is a silent no-op rather than a crash.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof UI === "undefined" || typeof UI.showModalContent !== "function") return;
    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        if (selector === "#conferenceBoothPicker" && opts) {
            var _origOnOpen = opts.onOpen;
            opts.onOpen = function () {
                if (_origOnOpen) {
                    try { _origOnOpen.apply(this, arguments); } catch (eOrig) {}
                }
                try {
                    var $d = $(".simplemodal-data");
                    if (!$d.length) $d = $("#conferenceBoothPicker");
                    if (!$d.length) return;
                    var co = GameManager && GameManager.company;
                    if (!co || !co.booths) return;

                    // Snapshot the booths vanilla would have considered
                    // selectable (same filter vanilla applies in its build
                    // loop). Used by both the name and the index fallback.
                    var visibleBooths = [];
                    for (var bi = 0; bi < co.booths.length; bi++) {
                        var bbb = co.booths[bi];
                        if (bbb && "" !== bbb.description) visibleBooths.push(bbb);
                    }

                    var $ok = $d.find(".okButton");
                    if (!$ok.length) return;
                    $ok.off("click");
                    $ok.on("click.acBoothPickerFix", function () {
                        try { Sound.click(); } catch (eSnd) {}
                        var $active = $d.find(".rsActiveSlide");
                        var titleText = $active.find(".boothTitle").text();
                        var b = co.booths.first(function (bb) { return bb.name == titleText; });
                        if (!b) {
                            // Fallback 1: snapshot lookup by name.
                            for (var fi = 0; fi < visibleBooths.length; fi++) {
                                if (visibleBooths[fi].name == titleText) {
                                    b = visibleBooths[fi];
                                    break;
                                }
                            }
                        }
                        if (!b) {
                            // Fallback 2: the slider's own index (royalSlider
                            // reuses its slide holders, so their DOM order is
                            // not the slide order).
                            var rsi = $d.find(".royalSlider").data("royalSlider");
                            var idx = rsi && typeof rsi.currSlideId === "number" ? rsi.currSlideId : -1;
                            if (idx >= 0 && idx < visibleBooths.length) {
                                b = visibleBooths[idx];
                            }
                        }
                        if (!b) return;
                        if (co.cash >= b.cost) {
                            try { co.conferenceStandFactor = b.standFactor; } catch (eSf) {}
                            try { co.adjustCash(-b.cost, b.name); } catch (eC) {}
                            try { UI.closeModal(); } catch (eM) {}
                        } else {
                            try {
                                $d.find(".centeredButtonWrapper")
                                  .effect("shake", { times: 2, distance: 5 }, 50);
                            } catch (eEf) {}
                        }
                    });
                } catch (e) {}
            };
        }
        return original(selector, opts);
    }, "conferenceBoothPickerSafety");

    // The rebinding above did not always take: a player on 6.3.0 (2026-10-15)
    // still got "Cannot read property 'cost' of null" from vanilla's own
    // handler, twice in the same second. The lookup itself is therefore made
    // safe: while the picker is open, company.booths gets its own first()
    // that falls back to the booth of the slider's current slide (vanilla
    // builds the slides from the booths with a description), then to a
    // visible title that names a booth (TAG replaces the slider with a list
    // and one title panel), then to the first such booth, which is the one
    // the picker opens on.
    // Outside the picker it is Array.prototype.first unchanged. An own
    // property on the array is not saved (only indices are serialized).
    var pickerOpen = function () {
        var el = document.getElementById("conferenceBoothPicker");
        return !!(el && (el.offsetWidth || el.offsetHeight));
    };
    var guardBooths = function (co) {
        var booths = co && co.booths;
        if (!booths || booths._acSafeFirst || typeof Array.prototype.first !== "function") return;
        var safeFirst = function (fn) {
            var hit = Array.prototype.first.apply(this, arguments);
            if (hit || !pickerOpen()) return hit;
            var visible = [];
            for (var i = 0; i < this.length; i++) if (this[i] && "" !== this[i].description) visible.push(this[i]);
            if (!visible.length) return hit;
            var $p = $("#conferenceBoothPicker");
            var byName = function (txt) {
                txt = $.trim(txt || "");
                for (var j = 0; j < visible.length; j++) if (visible[j].name == txt) return visible[j];
                return null;
            };
            // The slider's own index (vanilla builds the slides from the
            // visible booths in order). The DOM is no guide: royalSlider
            // reuses its slide holders, and the probe found the picker open
            // with no .rsActiveSlide at all, where vanilla's handler reads
            // an empty title.
            var $rs = $p.find(".royalSlider").first(), rs = $rs.data("royalSlider");
            var rsShown = $rs.length && ($rs[0].offsetWidth || $rs[0].offsetHeight);
            var idx = rs && rsShown && typeof rs.currSlideId === "number" ? rs.currSlideId : -1;
            if (idx >= 0 && idx < visible.length) return visible[idx];
            var shown = null;
            $p.find(".boothTitle").each(function () {
                if (!shown && (this.offsetWidth || this.offsetHeight)) shown = byName($(this).text());
            });
            return shown || visible[0];
        };
        try {
            Object.defineProperty(booths, "first", { value: safeFirst, configurable: true, writable: true, enumerable: false });
            Object.defineProperty(booths, "_acSafeFirst", { value: true, configurable: true, enumerable: false });
        } catch (e) {}
    };
    if (typeof UI.showConferenceBoothList === "function") {
        ACM.patch(UI, "showConferenceBoothList", function (original) {
            try { guardBooths(GameManager.company); } catch (e) {}
            return original.apply(this, Array.prototype.slice.call(arguments, 1));
        }, "boothLookupFallback");
    }
    ACM.guardBooths = guardBooths;
})();

// ─────────────────────────────────────────────────────────────────────────
// G3 ANIMATION WITHOUT A MATCHING BOOTH
//
// Vanilla's _showGameConferenceAnimation looks the player's booth up as
// booths.first(standFactor == company.conferenceStandFactor) and reads its
// id before its own null check, so a stand factor no booth has (a mod that
// changed the booth list, seen with UltimateLib) threw "Cannot read property
// 'id' of null" (statistics 2026-10-11, three times in one save) and the G3
// result never showed. The stand factor is moved to the booth closest to it
// (the cheapest when it is not a number) before vanilla reads it; the results
// were already computed when the notice was made.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function snapStandFactor() {
        var co = GameManager && GameManager.company;
        var booths = co && co.booths;
        if (!booths || !booths.length) return;
        var f = co.conferenceStandFactor, best = null, bestD = Infinity;
        for (var i = 0; i < booths.length; i++) {
            var b = booths[i];
            if (!b || typeof b.standFactor !== "number") continue;
            if (b.standFactor == f) return;
            var d = typeof f === "number" && isFinite(f) ? Math.abs(b.standFactor - f) : b.standFactor;
            if (d < bestD) { bestD = d; best = b; }
        }
        if (best) co.conferenceStandFactor = best.standFactor;
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI._showGameConferenceAnimation !== "function") return;
        if (UI._showGameConferenceAnimation._acBoothGuard) return;
        var orig = UI._showGameConferenceAnimation;
        var w = function () {
            try { snapStandFactor(); } catch (e) {}
            return orig.apply(this, arguments);
        };
        w._acBoothGuard = true;
        UI._showGameConferenceAnimation = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    (window.ACM = window.ACM || {}).snapConferenceStandFactor = snapStandFactor;
})();

// ─────────────────────────────────────────────────────────────────────────
// MEDIA ENQUIRY DECLINED WITHOUT A RELEASED GAME
//
// Vanilla's "Media Enquiry" (DecisionNotifications.gameinterview) fires while
// a game is in development and the studio has more than 10,000 fans; it does
// not need a released game. Declining it raises the secrecy counter and, half
// of the time, has the press write about the studio's latest release through
// gameLog.slice(-1)[0].score, which threw "Cannot read property 'score' of
// undefined" (codeNw.js:660) when there is none (statistics 2026-10-12,
// 6.1.0, once). Without a released game the decline only raises the secrecy
// counter: the article is about a game that does not exist.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function install() {
        var ev = typeof DecisionNotifications !== "undefined" && DecisionNotifications.gameinterview;
        if (!ev || typeof ev.complete !== "function" || ev.complete._acNoGameGuard) return;
        var orig = ev.complete;
        var w = function (choice) {
            var co = GameManager && GameManager.company;
            var last = co && co.gameLog && co.gameLog.length ? co.gameLog[co.gameLog.length - 1] : null;
            if (choice !== 0 && co && !(last && typeof last.score === "number")) {
                if (!co.flags) co.flags = {};
                co.flags.secrecy = (co.flags.secrecy || 0) + 1;
                return;
            }
            return orig.apply(this, arguments);
        };
        w._acNoGameGuard = true;
        ev.complete = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// KNOWN TOPIC THAT NO LONGER EXISTS
//
// Company.load maps each saved topic id through TopicsSerializer.load, which
// returns null for an id Topics.topics no longer has (a topic from a mod that
// is no longer active), and keeps the null in company.topics. The game
// definition dialog then finds the picked topic with
// company.topics.first(b.name == ...) and threw "Cannot read property 'name'
// of null" (codeNw.js:895) every time it opened (statistics 2026-10-12,
// 6.2.0, 11 times in one save), and the publishing contract generator picks
// a topic from the same list and reads its id. Empty entries and repeated
// ids are dropped after a load and again before the dialog opens, in case a
// mod adds one during the session. The topic's games keep their history
// (see the Game History guard).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function cleanTopics(co) {
        co = co || (typeof GameManager !== "undefined" && GameManager.company);
        if (!co || !co.topics || !co.topics.length) return 0;
        var seen = {}, out = [], dropped = 0;
        for (var i = 0; i < co.topics.length; i++) {
            var t = co.topics[i];
            if (!t || t.id == null || seen[t.id]) { dropped++; continue; }
            seen[t.id] = true;
            out.push(t);
        }
        if (dropped) co.topics = out;
        return dropped;
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI.showGameDefinition !== "function") return;
        if (UI.showGameDefinition._acTopicGuard) return;
        var orig = UI.showGameDefinition;
        var w = function () {
            try { cleanTopics(); } catch (e) {}
            return orig.apply(this, arguments);
        };
        w._acTopicGuard = true;
        UI.showGameDefinition = w;
    }
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loaded, function () { try { cleanTopics(); } catch (e) {} });
    }
    (window.ACM = window.ACM || {}).cleanCompanyTopics = cleanTopics;
})();

// ─────────────────────────────────────────────────────────────────────────
// OFFICE CLICK BEFORE A COMPANY EXISTS
//
// The office background (#canvasScrollContainer) calls UI.containerClick on
// every click, and vanilla reads GameManager.company.flags.currentZone to
// build the context menu. Before the first company is created or loaded
// there is none, so a click that reached the background then threw "Cannot
// read property 'flags' of undefined" (codeNw.js:747, statistics 2026-10-12,
// 6.2.0, twice in one installation). Without a company there is no menu to
// show, so the click is ignored; UI.overrideClick (vanilla's hook for
// tutorials) is still called as before.
//
// A CLICK THAT FALLS THROUGH TO THE OFFICE (2026-10-13). Clicking a topic or
// a menu item could open the office menu behind it, and after a popup closed
// the next click hit something else. Vanilla opens the office menu for every click on the background unless a menu is
// already open, so the second click of a double click on a popup button, a
// context menu item or a dialog lands on the office once the popup is gone
// (clickprobe: a click 150 ms after OK hit foregroundCanvas and opened the
// menu). A click on the office within FALL_THROUGH_MS of a press inside a
// popup, dialog, menu or one of the mod's windows, or of a popup closing, is
// ignored, as is a click while one of them is open. A click that closes an
// open menu still does.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var FALL_THROUGH_MS = 500;
    var UI_PARTS = ".simplemodal-container, .simplemodal-overlay, .ui-dialog, .ui-widget-overlay, .contextMenuItem";
    var _lastUiPress = 0;

    function inUi(target) {
        if (!target || typeof $ === "undefined") return false;
        var $t = $(target);
        if ($t.closest(UI_PARTS).length) return true;
        var ids = (window.ACM && ACM.MOD_WINDOW_IDS) || [];
        for (var i = 0; i < ids.length; i++) if ($t.closest("#" + ids[i]).length) return true;
        return false;
    }
    function uiOpen() {
        try { if (UI.isModalContentOpen && UI.isModalContentOpen()) return true; } catch (e) {}
        try { if ($(".ui-dialog:visible").length) return true; } catch (e2) {}
        try { if (window.ACM && ACM.isModWindowOpen && ACM.isModWindowOpen()) return true; } catch (e3) {}
        return false;
    }
    function menuOpen() {
        try { return !!(UI.isMenuOpen && UI.isMenuOpen()); } catch (e) { return false; }
    }

    function install() {
        if (typeof UI === "undefined" || typeof UI.containerClick !== "function") return;
        if (UI.containerClick._acNoCompanyGuard) return;
        var orig = UI.containerClick;
        var w = function () {
            if (!UI.overrideClick && !(typeof GameManager !== "undefined" && GameManager.company)) return;
            if (!UI.overrideClick && !menuOpen() && (uiOpen() || Date.now() - _lastUiPress < FALL_THROUGH_MS)) return;
            return orig.apply(this, arguments);
        };
        w._acNoCompanyGuard = true;
        UI.containerClick = w;
        if (typeof UI.closeModal === "function" && !UI.closeModal._acFallThrough) {
            var origClose = UI.closeModal;
            UI.closeModal = function () {
                _lastUiPress = Date.now();
                return origClose.apply(this, arguments);
            };
            UI.closeModal._acFallThrough = true;
        }
    }
    try {
        document.addEventListener("mousedown", function (e) {
            try { if (inUi(e.target)) _lastUiPress = Date.now(); } catch (x) {}
        }, true);
        if (typeof $ !== "undefined") $(document).on("dialogclose", function () { _lastUiPress = Date.now(); });
    } catch (e) {}
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// A FEATURE LIST AT NINE LOGGED STEPS (2026-10-14)
//
// Vanilla's development loop opens the feature list while the game's feature
// log holds nine steps or fewer (transitionToState: 9 >= count), and the list
// treats six or more as stage 3 (showFeatureList), but
// GameManager.getCurrentDevStage gives stage 1 below three steps, 2 below six,
// 3 below nine and nothing at nine. A normal game opens the list at 1, 4 and 7
// steps; one that lost a step reaches nine, and the list then looked up
// "stageundefinedSliderValues" and threw "Cannot read property '0' of
// undefined" (codeNw.js:914, statistics 2026-10-13, 6.0.1, twice in one save),
// so development could not continue. From nine steps on the stage is 3, as
// the list already assumes; TAG's stage marker and slider bookkeeping read the
// same function. During bug fixing (ten steps) the stage only picks a mission
// list that executeFeatures leaves unused. A stage whose slider values are
// missing from the save gets vanilla's default.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function install() {
        if (typeof GameManager !== "undefined" && typeof GameManager.getCurrentDevStage === "function" &&
            !GameManager.getCurrentDevStage._acStageGuard) {
            var origStage = GameManager.getCurrentDevStage;
            var ws = function () {
                var s = origStage.apply(this, arguments);
                return s === undefined ? 3 : s;
            };
            ws._acStageGuard = true;
            GameManager.getCurrentDevStage = ws;
        }
        if (typeof UI !== "undefined" && typeof UI.getDevStageSliderValues === "function" &&
            !UI.getDevStageSliderValues._acStageGuard) {
            var origValues = UI.getDevStageSliderValues;
            var wv = function (stage) {
                if (!GameManager.uiSettings && UI.createDefaultUISettings) GameManager.uiSettings = UI.createDefaultUISettings();
                var v = origValues.apply(this, arguments);
                if (v || !GameManager.uiSettings) return v;
                // Vanilla's default for every stage (UI.createDefaultUISettings).
                return (GameManager.uiSettings["stage" + stage + "SliderValues"] = [50, 50, 50]);
            };
            wv._acStageGuard = true;
            UI.getDevStageSliderValues = wv;
        }
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// A DEVELOPMENT STEP WITHOUT A GAME (2026-10-14)
//
// GameManager.updateFeatures runs in the game-time tick and reads
// company.currentGame.flags whenever GameManager.currentFeature is set. In
// vanilla the step is always finished before the game leaves (release waits
// for the last step, trash is only offered on the release screen), but a save
// or another mod can leave a step behind with no game: the statistics showed
// "Cannot read property 'flags' of null" and "... of undefined"
// (codeNw.js:97, 6.2.0, one installation, three times in two minutes). The
// throw leaves the frame loop before it asks for the next frame, so the game
// stops drawing and the clock stops. The step and the plan are dropped, staff
// still working on it go idle, and the game returns to Idle so a new game can
// be started; the repair is reported once per session.
//
// The screens that need the game are guarded the same way when they are shown
// (2026-10-20, "Cannot call method 'isStaffResponsibilityEnabled' of null" in
// UI.showFeatureList, codeNw.js:913, 6.4.0, twice in one installation, about
// two hours after the same installation reported a step without a game): a
// save keeps its activeNotifications, and loading a save with a "{FeatureList}"
// among them shows the queue again (GameManager's load), with no game to show
// it for. The screen is dropped like the step, its callback lets the queue
// move on, and the repair is reported once per session with the header.
// UI._showNotification pauses the game before it calls the screen, and no
// dialog opens to resume it on close, so the guard resumes like vanilla's own
// no-game branch of UI._showReleaseGame does; without that the clock stayed
// stopped until the player opened and closed something. "{ReleaseGame}" is
// left to that branch (it ends the step, resumes and returns to Idle).
// "{GameDefinition}" is guarded too ("Cannot read property 'title' of null"
// in UI.showGameDefinition, codeNw.js:888, 6.5.0, twice in one installation):
// the concept screen reads currentGame.title before anything else. With no
// game the studio leaves the GameDefinition state the way a closed concept
// screen does (GameManager.gameDefinitionCancelled), so a new game can start.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = {};
    function dropOrphanStep(co, screen) {
        GameManager.currentFeature = null;
        GameManager.plannedFeatures = null;
        // Screens that need the game; transitionToState shows pending ones first.
        var needGame = { "{FeatureList}": 1, "{ReleaseGame}": 1, "{MarketingList}": 1, "{GameDefinition}": 1 };
        // Spliced in place: the queue's push is wrapped, and pushing the rest
        // back would run the interceptor (and its duplicate check) again.
        var dropFrom = function (list) {
            if (!list || !list.splice) return;
            for (var k = list.length - 1; k >= 0; k--) if (list[k] && needGame[list[k].header]) list.splice(k, 1);
        };
        try { dropFrom(co.activeNotifications); } catch (eA) {}
        try { dropFrom(co.notifications); } catch (eN) {}
        var staff = (co && co.staff) || [];
        for (var i = 0; i < staff.length; i++) {
            var s = staff[i];
            if (!s) continue;
            if (s.currentFeature) s.currentFeature = null;
            if (typeof CharacterState !== "undefined" && s.state === CharacterState.Working) {
                s.state = CharacterState.Idle;
                try { if (s.endWorking) s.endWorking(); } catch (e) {}
            }
        }
        try {
            if (typeof State !== "undefined" && (GameManager.state === State.ExecuteWorkItems || GameManager.state === State.PickWorkItems)) {
                GameManager.transitionToState(State.Idle);
            } else if (typeof State !== "undefined" && GameManager.state === State.GameDefinition) {
                try { GameManager.gameDefinitionCancelled(); } catch (e5) { GameManager.transitionToState(State.Idle); }
            }
        } catch (e2) {}
        var msg = screen ? "Game screen without a game" : "Development step without a game";
        if (!reported[msg] && window.ACM && ACM.shareError) {
            reported[msg] = true;
            ACM.shareError({ date: new Date().toISOString(), msg: msg, location: "code_after.js",
                stack: (screen ? screen + ", " : "") + "state " + GameManager.state + ", currentGame " + (co ? (co.currentGame === null ? "null" : typeof co.currentGame) : "no company") });
        }
    }
    // What UI._showNotification calls for these headers, with the notice and
    // the queue's callback.
    var SCREENS = { _showFeatureList: "{FeatureList}", showMarketingList: "{MarketingList}", _showGameDefinition: "{GameDefinition}" };
    function guardScreen(name) {
        if (typeof UI === "undefined" || typeof UI[name] !== "function" || UI[name]._acOrphanGuard) return;
        var orig = UI[name];
        var w = function (notice, callback) {
            var co = GameManager.company;
            if (co && !co.currentGame) {
                try { dropOrphanStep(co, SCREENS[name]); } catch (e) {}
                try { GameManager.removeFromActiveNotifications(notice); } catch (e2) {}
                try { GameManager.resume(true); } catch (e4) {}
                try { if (typeof callback === "function") callback(); } catch (e3) {}
                return;
            }
            return orig.apply(this, arguments);
        };
        w._acOrphanGuard = true;
        UI[name] = w;
    }
    function install() {
        for (var name in SCREENS) if (SCREENS.hasOwnProperty(name)) guardScreen(name);
        if (typeof GameManager === "undefined" || typeof GameManager.updateFeatures !== "function") return;
        if (GameManager.updateFeatures._acOrphanGuard) return;
        var orig = GameManager.updateFeatures;
        var w = function () {
            var co = GameManager.company;
            if (GameManager.currentFeature && co && !co.currentGame) {
                try { dropOrphanStep(co); } catch (e) {}
                return;
            }
            return orig.apply(this, arguments);
        };
        w._acOrphanGuard = true;
        GameManager.updateFeatures = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    (window.ACM = window.ACM || {}).dropOrphanStep = dropOrphanStep;
})();

// ─────────────────────────────────────────────────────────────────────────
// AN EVENT THAT GIVES NO NOTIFICATION (2026-10-17)
//
// DecisionNotifications.getNewNotifications maps every event whose trigger
// fired to event.getNotification(company), and calculateCurrentNofitications
// adds the results to company.notifications as they are. An event (another
// mod's) that returns nothing leaves undefined in the queue, and vanilla reads
// .weeksUntilFired on every entry: General.updateNotifications in the tick
// every tenth of a week, and calculateCurrentNofitications when notices are
// shown. The statistics had both ("Cannot read property 'weeksUntilFired' of
// undefined", codeNw.js:216 and :305, 6.3.0, one installation, three times in
// four minutes); the tick throw leaves the frame loop before it asks for the
// next frame. Empty results are dropped where the events are collected, and
// empty entries already in the queue (a save, a direct push) are removed
// before vanilla reads it. The ids of the events that fired in the call
// (eventTriggerCounts before and after) are reported once per session.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = {};
    function report(what) {
        if (reported[what] || !window.ACM || !ACM.shareError) return;
        reported[what] = true;
        try {
            ACM.shareError({ date: new Date().toISOString(), msg: "Event gave no notification", location: "code_after.js", stack: what });
        } catch (e) {}
    }
    function cleanQueue(co) {
        var list = co && co.notifications;
        if (!list || !list.splice) return;
        for (var i = list.length - 1; i >= 0; i--) {
            if (!list[i]) { list.splice(i, 1); report("empty entry in the queue"); }
        }
    }
    function install() {
        if (typeof DecisionNotifications !== "undefined" && typeof DecisionNotifications.getNewNotifications === "function" &&
            !DecisionNotifications.getNewNotifications._acEmptyEvent) {
            var origNew = DecisionNotifications.getNewNotifications;
            var wNew = function () {
                var co = typeof GameManager !== "undefined" ? GameManager.company : null;
                var counts = co && co.eventTriggerCounts, before = {};
                if (counts) for (var k in counts) if (counts.hasOwnProperty(k)) before[k] = counts[k];
                var res = origNew.apply(this, arguments);
                if (!res || !res.length) return res;
                var empty = false;
                for (var i = 0; i < res.length; i++) if (!res[i]) { empty = true; break; }
                if (!empty) return res;
                var fired = [];
                if (counts) for (var id in counts) if (counts.hasOwnProperty(id) && counts[id] !== before[id]) fired.push(String(id).slice(0, 80));
                report("event " + (fired.length ? fired.join(", ") : "unknown"));
                return res.filter(function (n) { return !!n; });
            };
            wNew._acEmptyEvent = true;
            DecisionNotifications.getNewNotifications = wNew;
        }
        if (typeof General !== "undefined" && typeof General.updateNotifications === "function" && !General.updateNotifications._acEmptyEvent) {
            var origUpd = General.updateNotifications;
            var wUpd = function (co) {
                try { cleanQueue(co); } catch (e) {}
                return origUpd.apply(this, arguments);
            };
            wUpd._acEmptyEvent = true;
            General.updateNotifications = wUpd;
        }
        var proto = typeof Company !== "undefined" ? Company.prototype : null;
        if (proto && typeof proto.calculateCurrentNofitications === "function" && !proto.calculateCurrentNofitications._acEmptyEvent) {
            var origCalc = proto.calculateCurrentNofitications;
            var wCalc = function () {
                try { cleanQueue(this); } catch (e) {}
                return origCalc.apply(this, arguments);
            };
            wCalc._acEmptyEvent = true;
            proto.calculateCurrentNofitications = wCalc;
        }
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// A SECOND HIRE FROM THE SAME SEARCH (2026-10-17)
//
// UI._hireStaff takes the desk from GameManager.uiSettings.findStaffData.slot
// and clears findStaffData once the person is hired. Vanilla's Hire button is
// bound once (clickExclOnce), but TAG's Hire button in its applicant list is a
// plain click handler and the dialog closes with an animation, so a second
// click hires again with no search: "Cannot read property 'slot' of undefined"
// (codeNw.js:1069, called from TAG's staff.js, 6.3.0, one installation). The
// first click already hired the person. A call while no staff search is in
// progress is ignored; vanilla threw there before changing anything.
//
// A hire without an applicant (2026-11-28): "Cannot read property
// 'qualityFactor' of null" (codeNw.js:1069, from the game's own Hire button,
// 7.2.2, one installation with TAG, Franchises and four mods). The button
// takes the name in the active slide and looks it up among the applicants;
// a name another mod changed, or no active slide, finds nobody. The
// applicant is then taken from the slide the dialog shows (its index in the
// list the game generated, staffApplicantsGenerated), or the applicant whose
// name the slide holds; with neither, the hire is skipped. The first case per
// session is shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var lastApplicants = null, shared = false;
    function fromDialog() {
        var list = lastApplicants;
        if (!list || !list.length || typeof $ === "undefined") return { who: null, how: "no applicant list" };
        var box = $("#hireStaffDialog .applicantSliderContainer");
        var slider = box.length ? box.data("royalSlider") : null;
        if (slider && typeof slider.currSlideId === "number" && slider.numSlides === list.length && list[slider.currSlideId]) {
            return { who: list[slider.currSlideId], how: "slide index" };
        }
        var text = "";
        try { text = String($("#hireStaffDialog .rsActiveSlide .staffName").text() || ""); } catch (e) {}
        var best = null;
        for (var i = 0; i < list.length; i++) {
            var n = list[i] && list[i].name;
            if (n && text.indexOf(n) !== -1 && (!best || n.length > best.name.length)) best = list[i];
        }
        return { who: best, how: best ? "name in the slide" : (text ? "slide name not among " + list.length : "no active slide, " + list.length + " applicants") };
    }
    function report(how) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: "Hire without an applicant", location: "code_after.js", stack: how }); } catch (e) {}
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI._hireStaff !== "function" || UI._hireStaff._acNoSearch) return;
        var orig = UI._hireStaff;
        var w = function (applicant) {
            if (typeof GameManager !== "undefined" && (!GameManager.uiSettings || GameManager.uiSettings.findStaffData == null)) return;
            if (applicant == null) {
                var r = { who: null, how: "?" };
                try { r = fromDialog(); } catch (e) {}
                report((r.who ? "taken by " : "skipped, ") + r.how);
                if (!r.who) return;
                var args = Array.prototype.slice.call(arguments);
                args[0] = r.who;
                return orig.apply(this, args);
            }
            return orig.apply(this, arguments);
        };
        w._acNoSearch = true;
        UI._hireStaff = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        if (GDT.eventKeys.gameplay && GDT.eventKeys.gameplay.staffApplicantsGenerated) {
            GDT.on(GDT.eventKeys.gameplay.staffApplicantsGenerated, function (d) { lastApplicants = d && d.applicants ? d.applicants : null; });
        }
    }
})();

// ─────────────────────────────────────────────────────────────────────────
// A PICKED GAME THAT CANNOT BE FOUND (2026-10-17)
//
// The Select Game dialog stores the active slide's id in
// GameManager.flags.selectedGameId, and vanilla's sequel callback reads
// getGameById(id).genre unguarded: the remake picker gave an id that did not
// resolve, "Cannot read property 'genre' of null" (codeNw.js:883 via
// remakes.js, statistics 2026-10-17, 6.3.0, once). An unresolvable id is
// cleared before the callback runs, so vanilla takes its own cancel path
// (as when nothing was picked) and the player can open the dialog again.
// The first case per session is shared with the kind of id and the active
// modes, since the cause is not known.
//
// The guard kept the game running but the pick was lost: nine players on
// 7.2.3 picked a game to remake and nothing happened. The dialog reads the id
// from the text of .rsActiveSlide, which joins two ids when two slides carry
// the class. So the game is looked up again from the slide the slider stands
// on (its own index, which the player sees), and then from each id inside the
// text. Only an id that resolves is used; otherwise the pick is cleared as
// before.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function history() {
        var $d = $("#gameHistoryDialog"), slider = $d.find(".gameHistorySliderContainer").data("royalSlider");
        return { $d: $d, slides: (slider && slider._slides) || [], at: slider && typeof slider.currSlideId === "number" ? slider.currSlideId : -1 };
    }
    function slideId(slide) {
        try { return slide && slide.content ? $.trim($(slide.content).find(".gameId").first().text()) : ""; } catch (e) { return ""; }
    }
    // {id, how} of the game the player meant, or null.
    function resolve(id, co) {
        var known = function (x) { return !!x && !!co.getGameById(x); };
        var s = $.trim(String(id));
        if (s !== id && known(s)) return { id: s, how: "trimmed" };
        try {
            var h = history(), cur = slideId(h.slides[h.at]);
            if (known(cur)) return { id: cur, how: "current slide" };
        } catch (e) {}
        var parts = s.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || [];
        for (var i = 0; i < parts.length; i++) if (parts[i] !== s && known(parts[i])) return { id: parts[i], how: "part " + (i + 1) + " of " + parts.length };
        return null;
    }
    function dialogLine(id) {
        try {
            var h = history(), hit = -1;
            for (var i = 0; i < h.slides.length; i++) if (slideId(h.slides[i]) === id) { hit = i; break; }
            return ", id length " + String(id).length + ", active slides " + h.$d.find(".rsActiveSlide").length + ", slide " + h.at + " of " + h.slides.length +
                ", id on slide " + hit;
        } catch (e) { return ", dialog unreadable"; }
    }
    function report(id, fl, co, found) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var s = String(id);
            var kind = s.indexOf("acip:") === 0 ? "acip" : (/^[0-9a-f]{8}-/i.test(s) ? "guid" : typeof id);
            var inTrash = !!(co.trashedGames && co.trashedGames.some && co.trashedGames.some(function (t) { return t && t.id === id; }));
            var ipOwn = kind === "acip" && typeof ACM.getAcquiredIPGames === "function" &&
                ACM.getAcquiredIPGames(co).some(function (g) { return g && g.id === id; });
            // select false = the plain Game History closed with an id left over
            // from an earlier pick (GameManager.flags is saved with the game),
            // which vanilla never reads there; current = the game in development.
            var cur = co.currentGame && co.currentGame.id === id;
            ACM.shareError({ date: new Date().toISOString(), msg: "Picked game not found", location: "code_after.js",
                stack: "id " + kind + ", select " + !!fl.selectGameActive + ", current " + !!cur +
                    ", remake " + !!fl.createRemake + ", pack " + !!fl.createPack + ", port " + !!fl.portActive +
                    ", inTrash " + inTrash + ", ipListed " + ipOwn + ", games " + (co.gameLog ? co.gameLog.length : 0) +
                    ", tag " + (typeof tagMod !== "undefined") + dialogLine(id) + ", " + (found ? "found by " + found.how : "cleared") });
        } catch (e) {}
    }
    function guard(cb) {
        if (typeof cb !== "function") return cb;
        return function () {
            try {
                var fl = GameManager.flags, co = GameManager.company;
                var id = fl && fl.selectedGameId;
                if (id && co && typeof co.getGameById === "function" && !co.getGameById(id)) {
                    var found = null;
                    if (fl.selectGameActive) { try { found = resolve(id, co); } catch (eR) {} }
                    report(id, fl, co, found);
                    fl.selectedGameId = found ? found.id : null;
                }
            } catch (e) {}
            return cb.apply(this, arguments);
        };
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI.showGameHistory !== "function" || UI.showGameHistory._acPickGuard) return;
        var orig = UI.showGameHistory;
        var w = function (cb) {
            var args = Array.prototype.slice.call(arguments);
            args[0] = guard(cb);
            return orig.apply(this, args);
        };
        w._acPickGuard = true;
        UI.showGameHistory = w;
    }
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// RESEARCH STARTED WITH NO WORKER (2026-10-18)
//
// GameManager.research and researchTopic take the research points and the
// cost and queue the entry, and only then does startResearch look for the
// staff member in GameManager.uiSettings.selectedChar: none found, it threw
// "no worker selected for research" (codeNw.js:62, statistics 2026-10-18,
// 6.3.0, twice in one installation, no stack). The player paid, nothing
// started, and the queued entry hid that research from the menu for good
// (events.js _repairResearchQueue now removes and refunds such entries).
// A call with no worker is skipped before anything is charged. The first
// case per session is shared with the caller's stack, since the path that
// left no worker selected is not known.
//
// Game reports (2026-12-24): seven players on 7.2.3, all with Franchises,
// chose a game for a report and nothing started, because the person whose
// menu they used was not in the company. The report does not depend on who
// writes it, so a free member of staff takes it: the first one after the
// founder, otherwise the founder. Only with nobody free is it dropped.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function hasWorker() {
        try {
            var co = GameManager.company, id = GameManager.uiSettings && GameManager.uiSettings.selectedChar;
            if (!co || !co.staff) return true;
            for (var i = 0; i < co.staff.length; i++) { if (co.staff[i] && co.staff[i].id === id) return true; }
            return false;
        } catch (e) { return true; }
    }
    function report(fn, item, taken) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var id = item && item.id != null ? String(item.id).slice(0, 60) : "none";
            var sel = GameManager.uiSettings && GameManager.uiSettings.selectedChar, ids = [];
            try { ids = GameManager.company.staff.map(function (p) { return p ? typeof p.id + " " + p.id : "empty"; }); } catch (e1) {}
            var drawn = -1;
            try { drawn = VisualsManager.characterOverlays.length; } catch (e2) {}
            ACM.shareError({ date: new Date().toISOString(), msg: "Research started without a worker", location: "code_after.js",
                stack: fn + " " + id + ", " + (taken ? "taken over" : "dropped") + ", picked " + typeof sel + " " + sel + ", staff [" + ids.join(", ") +
                    "], drawn " + drawn + "\n" + String(new Error("no worker").stack || "") });
        } catch (e) {}
    }
    function freeStaff() {
        var staff = GameManager.company.staff, first = null;
        for (var i = 0; i < staff.length; i++) {
            var p = staff[i];
            if (!p || p.currentResearch || typeof p.canStartResearch !== "function" || !p.canStartResearch()) continue;
            if (p.id !== 0) return p;
            first = p;
        }
        return first;
    }
    // Hands a game report to a free member of staff; true when one took it.
    function handReport(item) {
        if (typeof Training === "undefined" || !item || item !== Training.postMortem) return false;
        var gid = GameManager.flags && GameManager.flags.selectedGameId, p = freeStaff();
        if (!p || !gid || !GameManager.company.getGameById(gid)) return false;
        if (!p.flags) p.flags = {};
        p.flags.postMortemGameId = gid;
        GameManager.uiSettings.selectedChar = p.id;
        return true;
    }
    function guard(name) {
        var orig = GameManager[name];
        if (typeof orig !== "function" || orig._acWorkerGuard) return;
        // Batch Trainer's wrapper picks each staff member itself while its
        // trainAllFlag is set, so that call is let through.
        var w = function (item) {
            if (!GameManager.trainAllFlag && !hasWorker()) {
                var before = GameManager.uiSettings && GameManager.uiSettings.selectedChar, taken = false;
                try { taken = name === "research" && handReport(item); } catch (e) {}
                var now = GameManager.uiSettings && GameManager.uiSettings.selectedChar;
                if (taken) GameManager.uiSettings.selectedChar = before;
                report(name, item, taken);
                if (!taken) return;
                GameManager.uiSettings.selectedChar = now;
            }
            return orig.apply(this, arguments);
        };
        w._acWorkerGuard = true;
        GameManager[name] = w;
    }
    function install() {
        if (typeof GameManager === "undefined") return;
        guard("research");
        guard("researchTopic");
        guard("codingContest");
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// THREE CLICKS THAT FOUND NOTHING (2026-12-24, 7.2.3, one or two players each)
//
// 1. Marketing: the picker's button looks its campaign up by the active
//    slide's title and reads its cost without a check ("Cannot read property
//    'cost' of null", codeNw.js:1005), as the G3 booth picker does. While the
//    picker is open a title that matches nothing gives the campaign of the
//    slide the slider stands on; without one, a campaign nobody can afford,
//    so the button shakes as it does when the cash is short.
// 2. Dropping a member of staff on an area: the game assigns the person and
//    then redraws every workload bar, and throws for a staff member with no
//    row in the list ("'workLoadElement' of null", codeNw.js:926). The
//    assignment is done by then, so that error ends the drop and the rest of
//    the preview runs through its own guard.
// 3. TAG's Staff button in the bottom bar reads GameManager.company.staff,
//    also before there is a company ("Cannot read property 'staff' of
//    undefined", staff.js). The click does nothing then.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function shown(el) { return !!(el && (el.offsetWidth || el.offsetHeight)); }
    function guardCampaigns() {
        var list = typeof Missions !== "undefined" && Missions.MarketingMissions;
        if (!list || list._acSafeFirst || typeof Array.prototype.first !== "function") return;
        var safeFirst = function () {
            var hit = Array.prototype.first.apply(this, arguments);
            if (hit || !shown(document.getElementById("marketingPicker"))) return hit;
            var slider = $("#marketingPicker .marketingVariationContainer").data("royalSlider");
            var at = slider && typeof slider.currSlideId === "number" ? slider.currSlideId : -1;
            if (slider && slider.numSlides === this.length && this[at]) return this[at];
            return { id: "acNoCampaign", name: "", cost: Infinity };
        };
        Object.defineProperty(list, "first", { value: safeFirst, enumerable: false, configurable: true, writable: true });
        Object.defineProperty(list, "_acSafeFirst", { value: true, enumerable: false });
    }
    function guardDrop() {
        var P = typeof $ !== "undefined" && $.ui && $.ui.droppable && $.ui.droppable.prototype;
        if (!P || typeof P._drop !== "function" || P._acRowGuard) return;
        P._acRowGuard = true;
        var orig = P._drop;
        P._drop = function () {
            try { return orig.apply(this, arguments); }
            catch (e) {
                if (!/workLoadElement/.test(String((e && e.message) || e))) throw e;
                try { UI._updateFeatureFocusPreview(); } catch (e2) {}
                return this.element;
            }
        };
    }
    function guardStaffButton() {
        if (typeof tagMod === "undefined" || typeof UI === "undefined" || typeof UI.showStaffList !== "function" || UI.showStaffList._acNoCompany) return;
        var orig = UI.showStaffList;
        var w = function () {
            if (!GameManager.company || !GameManager.company.staff) return;
            return orig.apply(this, arguments);
        };
        w._acNoCompany = true;
        UI.showStaffList = w;
    }
    function install() { guardCampaigns(); guardDrop(); guardStaffButton(); }
    install();
    // TAG builds its staff module on DOM-ready, which can come later.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        install();
        setTimeout(guardStaffButton, 3000);
    });
})();

// ─────────────────────────────────────────────────────────────────────────
// TWO ACTIVE CARDS IN THE GAME'S PICKERS (2026-12-25)
//
// Every card picker of the game (Select Game, Hire Staff, publishing deals,
// marketing, G3 booths, lab projects) is a royalSlider, and its button looks
// the choice up by the text inside .rsActiveSlide. The slider moves that
// class 50 ms after a move, from the slide before the LAST move to the
// current one, and a second move inside those 50 ms cancels the first timer:
// after A -> B -> C (two clicks handled back to back once a slow frame is
// over, a shaky mouse button) A keeps the class.
// The button then reads two cards as one text, finds nothing, and the pick is
// lost: "Picked game not found", "Hire without an applicant", a marketing
// campaign or a booth without a cost, a lab project that does not start.
// The holders are kept while their slides are off screen, so the stale class
// can also come back into view later.
//
// The class now follows the slider's own index: after every move, and right
// before a click or a key reaches any handler, which also covers a click
// inside the 50 ms.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof $ === "undefined" || !$.fn || typeof $.fn.royalSlider !== "function" || $.fn.royalSlider._acActive) return;
    var CLS = "rsActiveSlide", AFTER_MS = 60;
    function sync(slider) {
        try {
            var holders = slider && slider._slidesJQ, at = slider && slider.currSlideId;
            if (!holders || !holders[at] || !slider.st || !slider.st.addActiveClass) return;
            for (var i = 0; i < holders.length; i++) if (i !== at && holders[i].hasClass(CLS)) holders[i].removeClass(CLS);
            if (!holders[at].hasClass(CLS)) holders[at].addClass(CLS);
        } catch (e) {}
    }
    function syncAll() {
        var boxes = document.querySelectorAll(".royalSlider");
        for (var i = 0; i < boxes.length; i++) if (boxes[i].offsetWidth) sync($(boxes[i]).data("royalSlider"));
    }
    var orig = $.fn.royalSlider;
    var w = function () {
        var out = orig.apply(this, arguments);
        try {
            this.each(function () {
                var slider = $(this).data("royalSlider");
                if (!slider || slider._acActive || !slider.ev || typeof slider.ev.on !== "function") return;
                slider._acActive = true;
                slider.ev.on("rsBeforeMove", function () { setTimeout(function () { sync(slider); }, AFTER_MS); });
            });
        } catch (e) {}
        return out;
    };
    for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
    w._acActive = true;
    w._acOrig = orig;
    $.fn.royalSlider = w;
    ["mousedown", "click", "keydown"].forEach(function (type) { window.addEventListener(type, syncAll, true); });
})();

// ─────────────────────────────────────────────────────────────────────────
// PEOPLE DRAWN WHO ARE NOT ON THE STAFF (2026-12-25)
//
// VisualsManager.getCharacterOverlay draws a person who has no figure yet, so
// anything that still holds a member of staff who has left (a speech bubble
// queued before the person was fired, poached or moved away) puts them back
// at the desk. The figure can be clicked: its menu starts research or a game
// report for an id the company no longer has, and nothing happens
// ("Research started without a worker": five people drawn, four on the
// staff). The mod's own skill bubbles did this in the week after a release.
//
// A person who left through the game's removeStaff is never put back on the
// stage: the caller gets a figure of its own that nobody sees. A figure that
// is on the stage anyway (another mod removed the person without the game's
// function) is taken away when the mouse reaches it, before its menu can
// open. The first case per session is shared with the caller.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof VisualsManager === "undefined" || typeof UI === "undefined") return;
    var left = [], KEEP = 60, shared = false;
    function onStaff(ch) {
        var co = typeof GameManager !== "undefined" && GameManager.company, list = co && co.staff;
        if (!ch || !list || !list.length) return true;      // no company yet: not this guard's business
        for (var i = 0; i < list.length; i++) if (list[i] && (list[i] === ch || list[i].id === ch.id)) return true;
        return false;
    }
    function erase(ch) {
        var all = VisualsManager.characterOverlays || [], n = 0;
        for (var i = all.length - 1; i >= 0; i--) {
            var ov = all[i];
            if (!ov || ov.character !== ch) continue;
            all.splice(i, 1);
            n++;
            try { if (ov.parent) ov.parent.removeChild(ov); } catch (e) {}
            try { if (ov.boostButton) ov.boostButton.remove(); } catch (e2) {}
        }
        if (n) { try { VisualsManager.refreshTrainingOverlays(); } catch (e3) {} }
        return n;
    }
    function report(where) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            ACM.shareError({ date: new Date().toISOString(), msg: "Person drawn who is not on the staff", location: "code_after.js",
                stack: where + ", staff " + GameManager.company.staff.length + ", drawn " + VisualsManager.characterOverlays.length + "\n" + String(new Error("figure").stack || "") });
        } catch (e) {}
    }
    function install() {
        if (typeof VisualsManager.removeStaff === "function" && !VisualsManager.removeStaff._acLeft) {
            var remove = VisualsManager.removeStaff;
            var r = function (ch) {
                if (ch && left.indexOf(ch) === -1) { left.push(ch); if (left.length > KEEP) left.shift(); }
                return remove.apply(this, arguments);
            };
            r._acLeft = true;
            VisualsManager.removeStaff = r;
        }
        if (typeof VisualsManager.getCharacterOverlay === "function" && !VisualsManager.getCharacterOverlay._acLeft) {
            var get = VisualsManager.getCharacterOverlay;
            var g = function (ch, existing) {
                if (existing || left.indexOf(ch) === -1 || onStaff(ch)) return get.apply(this, arguments);
                var ov = get.apply(this, arguments);
                erase(ch);
                report("drawn again after leaving");
                return ov;
            };
            g._acLeft = true;
            VisualsManager.getCharacterOverlay = g;
        }
        if (typeof UI.getCharUnderCursor === "function" && !UI.getCharUnderCursor._acLeft) {
            var under = UI.getCharUnderCursor;
            var u = function () {
                var ch = under.apply(this, arguments), n = 0;
                while (ch && !onStaff(ch) && n++ < 20) {
                    report("under the mouse, " + (left.indexOf(ch) !== -1 ? "left through the game" : "removed another way"));
                    if (!erase(ch)) return null;
                    ch = under.apply(this, arguments);
                }
                return ch;
            };
            u._acLeft = true;
            UI.getCharUnderCursor = u;
        }
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// STAFF RESEARCHING WITH NO RESEARCH (2026-10-24)
//
// CharacterOverlay.onTick reads character.currentResearch.progress every
// frame while the staff member's state is Researching. Loading a save clears
// currentResearch on every staff member and links it again from the entry in
// GameManager.currentResearches with the same staffId, so a staff member
// saved as Researching without a queue entry came back with no research, and
// the throw left the frame loop: "Cannot read property 'progress' of null"
// (codeNw.js:1776, statistics 2026-10-24, 6.5.0, once, an installation with
// about twenty other mods). How the entry went missing is not known. The
// game reads currentResearch in two more places: Character._doResearch
// ("duration" of null while the staff member counts as working) and the
// overlay's startResearching, which the game calls for every Researching
// staff member after a load. Before any of the three reads it, a queue entry
// for the staff member is linked again; without one the staff member goes
// back to Idle as vanilla's finishResearch leaves them, and the call is
// skipped. The first case per session is shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function report(ch, linked, where) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var q = GameManager.currentResearches || [];
            var kinds = q.map(function (r) { return r ? (r.type || "research") + ":" + typeof r.staffId : "empty"; }).join(", ");
            ACM.shareError({ date: new Date().toISOString(), msg: "Researching without a research", location: "code_after.js",
                stack: (linked ? "linked again" : "set Idle") + " in " + where + ", staff id " + typeof ch.id + ", working " + !!ch.working +
                    ", queue " + q.length + (kinds ? " (" + kinds + ")" : "") +
                    ", vacation flag " + !!(ch.flags && (ch.flags._acPendingVacation || ch.flags._acBurnoutVacation)) });
        } catch (e) {}
    }
    // Returns false when the staff member still has no research afterwards.
    function repair(ch, overlay, where) {
        if (!ch || ch.currentResearch) return true;
        if (typeof CharacterState === "undefined" || ch.state !== CharacterState.Researching) return true;
        var q = GameManager.currentResearches || [], hit = null;
        for (var i = 0; i < q.length; i++) {
            if (q[i] && String(q[i].staffId) === String(ch.id)) { hit = q[i]; break; }
        }
        if (hit) ch.currentResearch = hit;
        else {
            ch.state = CharacterState.Idle;
            try {
                var ov = overlay || (typeof VisualsManager !== "undefined" && VisualsManager.getCharacterOverlay(ch));
                if (ov) ov.finishResearching();
            } catch (e) {}
        }
        report(ch, !!hit, where);
        return !!hit;
    }
    function wrap(proto, name, where, skip) {
        var orig = proto && proto[name];
        if (typeof orig !== "function" || orig._acResearchGuard) return;
        var w = function () {
            var ok = true;
            try {
                ok = this instanceof CharacterOverlay ? repair(this.character, this, where) : repair(this, null, where);
            } catch (e) {}
            if (!ok && skip) return;
            return orig.apply(this, arguments);
        };
        w._acResearchGuard = true;
        proto[name] = w;
    }
    function install() {
        if (typeof CharacterOverlay !== "undefined" && CharacterOverlay.prototype) {
            wrap(CharacterOverlay.prototype, "onTick", "onTick", false);
            wrap(CharacterOverlay.prototype, "startResearching", "startResearching", true);
        }
        if (typeof Character !== "undefined" && Character.prototype) wrap(Character.prototype, "_doResearch", "_doResearch", true);
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.repairResearchState = repair;
})();

// ─────────────────────────────────────────────────────────────────────────
// TOPIC RESEARCH FOR A TOPIC NOT IN THE GAME (2026-11-04)
//
// A finished topic research looks its topic up in Topics.topics by the id
// stored when it started, and reads the topic's name without a check:
// "Cannot read property 'name' of null" (codeNw.js:64, statistics
// 2026-11-04, 7.1.2, twice in one installation with TAG, Franchises and
// three other mods). The research menu only offers topics from that list,
// so the topic left the list after the research started (a mod turned off
// between sessions, or a mod that takes its own topics out of the list).
// The throw came from the staff tick inside the frame loop, so the game
// stopped. Before vanilla's finishResearch runs, a topic research whose
// topic is not in the list is removed, its research points and cost are
// paid back, and the staff member goes back to Idle as vanilla leaves them.
// The first case per session is shared with the topic id.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function topicListed(id) {
        var list = (typeof Topics !== "undefined" && Topics.topics) || [];
        for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id === id) return true; }
        return false;
    }
    function refund(co) {
        try {
            var item = Research.ResearchTopicItem;
            var rp = Research.getPointsCost(item);
            if (rp) { co.researchPoints += rp; VisualsManager.updatePoints(); }
            var cash = Research.getResearchCost(item);
            if (cash) co.adjustCash(cash, item.name);
        } catch (e) {}
    }
    function report(co, entry) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var id = entry.topicId != null ? String(entry.topicId).slice(0, 60) : String(entry.topicId);
            var known = false, own = co.topics || [];
            for (var i = 0; i < own.length; i++) { if (own[i] && own[i].id === entry.topicId) { known = true; break; } }
            ACM.shareError({ date: new Date().toISOString(), msg: "Topic research for a topic not in the game", location: "code_after.js",
                stack: "topic " + id + ", known " + known + ", topics " + ((typeof Topics !== "undefined" && Topics.topics) ? Topics.topics.length : "none") +
                    ", level " + co.currentLevel });
        } catch (e) {}
    }
    // Returns true when the research was dropped.
    function drop(ch) {
        var co = GameManager.company, q = GameManager.currentResearches;
        if (!co || !ch || !q || typeof Research === "undefined" || !Research.ResearchTopicItem) return false;
        var entry = null;
        for (var i = 0; i < q.length; i++) { if (q[i] && q[i].staffId === ch.id) { entry = q[i]; break; } }
        if (!entry || entry.id !== Research.ResearchTopicItem.id || topicListed(entry.topicId)) return false;
        try { VisualsManager.levelOverlay.startWaterCooler(); } catch (e) {}
        try { VisualsManager.getCharacterOverlay(ch).finishResearching(); } catch (e) {}
        ch.state = CharacterState.Idle;
        q.splice(q.indexOf(entry), 1);
        ch.currentResearch = null;
        refund(co);
        report(co, entry);
        return true;
    }
    function install() {
        if (typeof GameManager === "undefined" || typeof GameManager.finishResearch !== "function" || GameManager.finishResearch._acTopicGuard) return;
        var orig = GameManager.finishResearch;
        var w = function (ch) {
            var dropped = false;
            try { dropped = drop(ch); } catch (e) {}
            if (dropped) return;
            return orig.apply(this, arguments);
        };
        w._acTopicGuard = true;
        GameManager.finishResearch = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.dropMissingTopicResearch = drop;
})();

// ─────────────────────────────────────────────────────────────────────────
// LAB PROJECT NOT IN THE GAME (2026-11-04)
//
// A running lab project is saved as a plain copy {id, name, progress, ...},
// and when its points run out finishProject looks its definition up in
// Research.bigProjects by id and calls complete() on it without a check:
// "Cannot call method 'complete' of null" (codeNw.js:188, statistics
// 2026-11-04, 7.1.2, once, an installation with TAG, UltimateLib and about
// fifteen other mods). The project's definition left the list after it
// started (a mod turned off between sessions, or a mod that registers its
// projects only under some condition). The throw came from the lab crew's
// tick inside the frame loop, so the game stopped. Lab projects have no
// up-front cost (the lab's monthly budget is the cost), so nothing is paid
// back: the project is cleared from its lab as vanilla does and complete is
// skipped. The first case per session is shared with the project id.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function listed(id) {
        var list = (typeof Research !== "undefined" && Research.bigProjects) || [];
        for (var i = 0; i < list.length; i++) { if (list[i] && list[i].id == id) return true; }
        return false;
    }
    function report(project, zone) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var id = project.id != null ? String(project.id).slice(0, 80) : String(project.id);
            ACM.shareError({ date: new Date().toISOString(), msg: "Lab project not in the game", location: "code_after.js",
                stack: "project " + id + ", lab " + zone + ", projects " + Research.bigProjects.length +
                    ", level " + (GameManager.company ? GameManager.company.currentLevel : "none") });
        } catch (e) {}
    }
    // Returns true when the project was dropped.
    function drop(project) {
        if (!project || project.id === "custom console" || typeof Research === "undefined" || !Research.bigProjects) return false;
        if (listed(project.id)) return false;
        var zone = "?";
        if (GameManager.currentHwProject == project) { GameManager.currentHwProject = null; zone = "hardware"; }
        else if (GameManager.currentRnDProject == project) { GameManager.currentRnDProject = null; zone = "R&D"; }
        try { VisualsManager.updateProjectStatusCards(); } catch (e) {}
        report(project, zone);
        return true;
    }
    function install() {
        if (typeof GameManager === "undefined" || typeof GameManager.finishProject !== "function" || GameManager.finishProject._acProjectGuard) return;
        var orig = GameManager.finishProject;
        var w = function (project) {
            var dropped = false;
            try { dropped = drop(project); } catch (e) {}
            if (dropped) return;
            return orig.apply(this, arguments);
        };
        w._acProjectGuard = true;
        // Flags of other wrappers stay visible on the outermost function, so
        // they do not wrap it a second time.
        for (var k in orig) { if (orig.hasOwnProperty(k) && k.indexOf("_ac") === 0 && !(k in w)) w[k] = orig[k]; }
        GameManager.finishProject = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.dropMissingLabProject = drop;
})();

// ─────────────────────────────────────────────────────────────────────────
// LEVEL OF AN AREA OR ENGINE PART NOT IN THE GAME (2026-11-04, 2026-11-06)
//
// LevelCalculator.getMissionLevel looks the development area up with
// Missions.getMissionWithId and reads its experience without a check:
// "Cannot read property 'experience' of null" (codeNw.js:1832:510,
// statistics 2026-11-04, 7.1.0, twice in one installation). The stack shows
// another mod's achievement (UltimateLib.Achievements, code.js:1005) asking
// for an area the game does not have. The achievement check runs in the
// game's update loop, so the throw stopped the game. getEnginePartLevel on
// the same line has the same unchecked lookup in Research.getAllItems().
// getFeatureLevel next to them catches the throw and gives 0; both now do
// the same for an area or part that is not in the game, and any other error
// is thrown as before. The first case per session and function is shared
// with the id and the caller, so the source can be found.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = {};
    function partListed(id) {
        try {
            var all = Research.getAllItems();
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].id === id) return true; }
        } catch (e) { return true; }
        return false;
    }
    function areaListed(a) {
        if (a && typeof a === "object") return true;
        try { return !!Missions.getMissionWithId(a); } catch (e) { return true; }
    }
    function report(kind, id, err) {
        if (shared[kind] || !window.ACM || typeof ACM.shareError !== "function") return;
        shared[kind] = true;
        try {
            var lines = String((err && err.stack) || "").split("\n").slice(1, 6).join("\n");
            ACM.shareError({ date: new Date().toISOString(), msg: kind === "area" ? "Level of an area not in the game" : "Engine part level for a part not in the game",
                location: "code_after.js", stack: kind + " " + String(id).slice(0, 80) + "\n" + lines });
        } catch (e) {}
    }
    function install() {
        if (typeof LevelCalculator === "undefined") return;
        var L = LevelCalculator;
        if (typeof L.getEnginePartLevel === "function" && !L.getEnginePartLevel._acPartGuard) {
            var origPart = L.getEnginePartLevel;
            var wp = function (company, id) {
                try {
                    return origPart.apply(this, arguments);
                } catch (e) {
                    if (typeof Research === "undefined" || partListed(id)) throw e;
                    report("part", id, new Error("caller"));
                    return 0;
                }
            };
            wp._acPartGuard = true;
            L.getEnginePartLevel = wp;
        }
        if (typeof L.getMissionLevel === "function" && !L.getMissionLevel._acAreaGuard) {
            var origArea = L.getMissionLevel;
            var wa = function (a) {
                try {
                    return origArea.apply(this, arguments);
                } catch (e) {
                    if (typeof Missions === "undefined" || areaListed(a)) throw e;
                    report("area", a, new Error("caller"));
                    return 0;
                }
            };
            wa._acAreaGuard = true;
            L.getMissionLevel = wa;
        }
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// LAB WORKER SAVED BEFORE IT IS DRAWN (2026-11-08)
//
// A lab worker loaded from a save (company.hwCrew / rndCrew) keeps the saved
// object as visualData and only gets its animation when VisualsManager.reset
// calls load(). ProjectWorkerVisual.save reads this.animation.saveState()
// without a check, so a save in between threw "Cannot call method
// 'saveState' of undefined" (codeNw.js:1798, statistics 2026-11-07, 7.1.3,
// once). The stack shows the game's window-resize handler: when the window
// size changes it pauses, autosaves and reloads, and here that ran while a
// save was still loading (the same save also drew a staff overlay before the
// office resources were in, "drawImage without an image"). The autosave and
// the reload were lost. A worker without an animation now saves the object it
// was loaded from, which is what it would have saved after load(); a worker
// with no data either is left to vanilla. The first case per session is
// shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function report(worker) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try {
            var co = GameManager.company, d = worker.visualData || {};
            ACM.shareError({ date: new Date().toISOString(), msg: "Lab worker saved before it is drawn", location: "code_after.js",
                stack: "worker " + (worker.id != null ? worker.id : d.id) + ", zone " + (worker.zone != null ? worker.zone : d.zone) +
                    ", level " + (co ? co.currentLevel : "none") + ", loading " + !!GameManager.loadInProgress });
        } catch (e) {}
    }
    function install() {
        if (typeof ProjectWorkerVisual !== "function" || !ProjectWorkerVisual.prototype) return;
        var P = ProjectWorkerVisual.prototype;
        if (typeof P.save !== "function" || P.save._acCrewGuard) return;
        var orig = P.save;
        var w = function () {
            if (!this.animation && this.visualData && typeof this.visualData === "object") {
                report(this);
                return this.visualData;
            }
            return orig.apply(this, arguments);
        };
        w._acCrewGuard = true;
        P.save = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.guardCrewSave = install;
})();

// ─────────────────────────────────────────────────────────────────────────
// AN ACHIEVEMENT CHECK THAT THROWS (2026-11-09)
//
// "Cannot read property 'title' of null" in the game's Okami achievement
// (lvl4Poster3.isAchieved, codeNw.js:1380, 7.1.3, once). Its condition reads
// (a = gameLog.last()) && "okami" === a.title.toLowerCase() || "Okami" === a.title
// || ..., and && binds tighter than ||, so with no released game the later
// tests read title on null. It runs on the last office with the R&D lab open,
// which a company with no released game reaches only through another mod.
// The game checks every achievement from its update loop
// (GameManager.checkAchievements), so one achievement that throws stops the
// check each time and every later achievement with it.
//
// Each achievement's isAchieved is wrapped so that a throw counts as not
// achieved this time; achievements added later (other mods) are wrapped when
// the check runs. The first throw per achievement is reported, at most five
// per session, with the achievement id and the error.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = {}, count = 0;
    function report(item, e) {
        var id = String(item && item.id);
        if (reported[id] || count >= 5 || !window.ACM || typeof ACM.shareError !== "function") return;
        reported[id] = true;
        count++;
        try {
            var st = e && e.stack ? String(e.stack).split("\n").slice(1, 6).join("\n") : "";
            ACM.shareError({ date: new Date().toISOString(), msg: "Achievement check failed", location: "code_after.js",
                stack: "achievement " + id.slice(0, 80) + ": " + String(e && e.message || e).slice(0, 200) + (st ? "\n" + st : "") });
        } catch (x) {}
    }
    function guardItem(item) {
        if (!item || typeof item.isAchieved !== "function" || item.isAchieved._acSafe) return;
        var orig = item.isAchieved;
        var w = function () {
            try { return orig.apply(this, arguments); } catch (e) { report(item, e); return false; }
        };
        w._acSafe = true;
        item.isAchieved = w;
    }
    function guardAll() {
        if (typeof Achievements === "undefined" || typeof Achievements.getAllItems !== "function") return;
        var items;
        try { items = Achievements.getAllItems(); } catch (e) { return; }
        for (var i = 0; i < items.length; i++) guardItem(items[i]);
    }
    function install() {
        if (typeof Achievements === "undefined" || typeof Achievements.checkForNew !== "function") return;
        guardAll();
        if (Achievements.checkForNew._acSafe) return;
        var orig = Achievements.checkForNew;
        var w = function () { guardAll(); return orig.apply(this, arguments); };
        w._acSafe = true;
        Achievements.checkForNew = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.guardAchievements = install;
})();

// ─────────────────────────────────────────────────────────────────────────
// ULTIMATELIB LAB PROJECTS (2026-10-18)
//
// UltimateLib.Research.addRndResearch/addHardwareResearch wrap a mod's lab
// project so that its complete() first writes
// GDT.getDataStore("UL-Research").data[this.id].complete = true. Only the
// canResearch wrapper of a non-repeatable project creates that entry (in a
// catch), so a repeatable project never has one, and finishing it threw
// "Cannot set property 'complete' of undefined" (UltimateLib.js:1679,
// statistics 2026-10-17, 6.3.0, once). Vanilla's finishProject clears the
// running project before it calls complete, so the mod's reward was lost, and
// the throw came out of the game tick. UltimateLib's contracts and publishers
// create their entry in a catch; its lab projects get the entry here, before
// vanilla calls complete. Projects of other mods are untouched.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var PREFIX = "UL-Research-";
    function ensureEntry(project) {
        try {
            var id = project && project.id;
            if (typeof id !== "string" || id.indexOf(PREFIX) !== 0) return;
            if (typeof GDT === "undefined" || typeof GDT.getDataStore !== "function") return;
            var store = GDT.getDataStore("UL-Research");
            if (!store) return;
            if (!store.data || typeof store.data !== "object") store.data = {};
            if (!store.data[id] || typeof store.data[id] !== "object") store.data[id] = {};
        } catch (e) {}
    }
    function install() {
        if (typeof GameManager === "undefined") return;
        var orig = GameManager.finishProject;
        if (typeof orig !== "function" || orig._acUlGuard) return;
        var w = function (project) {
            ensureEntry(project);
            return orig.apply(this, arguments);
        };
        w._acUlGuard = true;
        for (var k in orig) { if (orig.hasOwnProperty(k) && k.indexOf("_ac") === 0 && !(k in w)) w[k] = orig[k]; }
        GameManager.finishProject = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.ensureUltimateLibEntry = ensureEntry;
})();

// ─────────────────────────────────────────────────────────────────────────
// FINAL SCORE: "MOST EXPENSIVE" AND "MOST PROFITABLE" (2026-10-19)
//
// The final score ceremony (UI.showGameEnd) lists "Most expensive ({0}): {1}"
// and "Most profitable ({0}): {1}" only when 0<l, where l is the sorted copy
// of the game log: an array, which compares as NaN, so both lines never
// show. They are labels without points, so showing them leaves the score as
// it is. The list is built while the dialog opens, inside the same call
// (jQuery UI fires open synchronously), so for the length of that call the
// game log's slice() returns copies that compare as their length. Only
// those two comparisons read an array as a number there.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function lengthOf() { return this.length; }
    function install() {
        if (typeof UI === "undefined") return;
        var orig = UI.showGameEnd;
        if (typeof orig !== "function" || orig._acEndLines) return;
        var w = function () {
            var log = null, own = false, prev;
            try { log = GameManager.company && GameManager.company.gameLog; } catch (e) {}
            if (!Array.isArray(log)) log = null;
            if (log) {
                own = log.hasOwnProperty("slice");
                prev = log.slice;
                log.slice = function () {
                    var r = Array.prototype.slice.apply(this, arguments);
                    r.valueOf = lengthOf;
                    return r;
                };
            }
            try { return orig.apply(this, arguments); }
            finally {
                if (log) { if (own) log.slice = prev; else delete log.slice; }
            }
        };
        w._acEndLines = true;
        UI.showGameEnd = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();

// ─────────────────────────────────────────────────────────────────────────
// A SAVE WHEN THE LOCAL STORAGE IS FULL (2026-10-20, extended 2026-11-16)
//
// "Uncaught TypeError: undefined is not a function" in
// d.saveToSlotAsync (codeNw.js:120, 6.4.0, one installation, six times in an
// hour, from the save button). The game keeps its saves in localStorage,
// which holds 5 242 880 characters in a test app in the game's node-webkit
// and about 21 million in the players' games that reported it (a write that
// replaces a value is counted as the difference; removing a key frees its
// size, both measured). Started from Steam, DataStore is a wrapper that writes the
// save locally and then to the Steam Cloud, but it calls the local store's
// saveToSlotAsync without the error callback; when the local write fails
// (QuotaExceededError) the local store shows "Save failed" and calls the
// missing callback, so the throw ends the save before the Steam Cloud copy is
// written. Every save is lost from then on. Each slot also keeps a full copy
// from every office move (slot + "L" + level, for Restart level), so a long
// game in one or two slots can fill the space.
//
// The wrapper lets the vanilla call run; when it throws and the local copy is
// not the new save, the save goes to the Steam Cloud as vanilla would have
// sent it, and the success callback runs (the error log, which vanilla saves
// the same way, gets its error callback instead, so the logger does not loop).
// Started from Steam, the game loads a slot from the Steam Cloud unless the
// local and cloud headers disagree, and then it asks which copy to load. A
// failed local header write (DataStore.setValue) is skipped instead of thrown.
// The player is told once per session, and the state of the storage is
// reported once per session to the statistics, without names.
//
// What fills the space (four reports with 20.3-21.0 million characters in
// use, 11-15 saves and 16-20 office copies; a player has at most eight saves
// of the game's own: auto, slots 1-5, the knowledge and the error log): at
// the end of the timeline DataStore.setScore keeps the high score and also
// saves the whole game under the company's uid. Nothing reads that copy (the
// high score list shows names and scores from the settings, Load lists auto
// and slots 1-5, export and Restart level use slot names), and the player
// cannot delete it, so every company played to the end leaves a full save
// behind for good; with long games a save is 1-2.4 million characters.
// setScore now keeps the score without the copy, and the local copies
// already stored are removed once per session. The Steam Cloud copies are
// left alone.
//
// When a save still does not fit, it goes to the Steam Cloud as before. Once
// the cloud copy reads back the same, the old local copy of that slot is
// removed (the save replaces it anyway), which frees room for the slot's
// header and the "general" record that lists the slots. Before, those
// writes failed as well: DataStore.setValue stopped before marking "general"
// as changed, and DataStore.commit stopped at the local write before the
// Steam Cloud write, so after a restart Load showed the old date and money
// and a slot saved for the first time did not show at all. A local write
// that does not fit inside setValue or commit is now skipped and the rest of
// the call runs. A slot with no local copy loads from the Steam Cloud without
// asking which copy to use, since there is no local one.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var told = false, reported = false, cleaned = false;
    var GAME_SLOT = /^(auto|\d+)(L\d)?$/;
    var END_COPY = /^slot_([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
    function isQuota(e) { return !!e && (e.name === "QuotaExceededError" || e.code === 22); }
    function steamOn() { try { return typeof Steam !== "undefined" && !!Steam.isAvailable && !!Steam.isAvailable() && typeof Steam.saveTextToFile === "function"; } catch (e) { return false; } }
    function localIs(key, data) { try { return window.localStorage.getItem(key) === data; } catch (e) { return false; } }
    function storageLine(slot, data) {
        var total = 0, keys = 0, slots = 0, levels = 0;
        try {
            var ls = window.localStorage;
            for (var i = 0; i < ls.length; i++) {
                var k = ls.key(i), v = ls.getItem(k) || "";
                total += k.length + v.length;
                keys++;
                if (/^slot_/.test(k) && v.length > 1000) { if (/L\d$/.test(k)) levels++; else slots++; }
            }
        } catch (e) {}
        return "slot " + (/L\d$/.test(String(slot)) ? "level copy" : String(slot) === "auto" ? "auto" : "manual") +
            ", save " + (data ? data.length : 0) + " chars, storage " + total + " chars in " + keys + " keys, " + slots + " saves, " + levels + " level copies";
    }
    // The storage by kind of key, as "kind count=chars": the game's six
    // slots, their office-move copies, end-of-game copies, the knowledge, the
    // error log and everything else (headers, settings).
    function storageKinds() {
        var kinds = { slots: [0, 0], office: [0, 0], end: [0, 0], knowledge: [0, 0], errorLog: [0, 0], other: [0, 0] };
        try {
            var ls = window.localStorage;
            for (var i = 0; i < ls.length; i++) {
                var k = ls.key(i), v = ls.getItem(k) || "", n = k.length + v.length;
                var kind = /^slot_(auto|\d+)$/.test(k) ? "slots" : /^slot_(auto|\d+)L\d$/.test(k) ? "office" : END_COPY.test(k) ? "end" :
                    k === "slot_knowledge" ? "knowledge" : k === "slot_errorLogs" ? "errorLog" : "other";
                kinds[kind][0]++;
                kinds[kind][1] += n;
            }
        } catch (e) { return "kinds unreadable"; }
        var out = [];
        for (var key in kinds) out.push(key + " " + kinds[key][0] + "=" + kinds[key][1]);
        return out.join(", ");
    }
    // The parts of the save text that did not fit, in characters: the game
    // history (and how many of its games are Franchises branch or published
    // games), TAG's sales history, the knowledge, the company flags (and the
    // Franchises part of them), the mod's rival block and other mods' data.
    // Sizes and package ids only, never titles or names.
    function saveParts(data) {
        if (typeof data !== "string" || !data) return "no save text";
        var s;
        try { s = JSON.parse(data); } catch (e) { return "save text unreadable"; }
        var len = function (o) { try { var t = JSON.stringify(o); return t ? t.length : 0; } catch (e) { return -1; } };
        var c = s.company || {}, out = [];
        var log = c.gameLog || [], frm = 0;
        for (var i = 0; i < log.length; i++) { var f = log[i] && log[i].flags; if (f && (f.frmBranch || f.frmPublished)) frm++; }
        out.push("week " + Math.floor(c.currentWeek));
        out.push("history " + log.length + " games (" + frm + " Franchises)=" + len(log));
        var md = s.modData || {}, others = [];
        for (var id in md) {
            if (!md.hasOwnProperty(id)) continue;
            var t = md[id];
            if (id === "TAGMod") {
                var packed = t && t.acPackRevenue;
                out.push("TAG " + (packed ? "packed " + packed.length + " blocks" : (t && t.revenue ? t.revenue.length : 0) + " entries") + "=" + len(t));
            } else {
                var n = len(t);
                if (n > 1000) others.push(id + "=" + n);
            }
        }
        out.push("knowledge=" + len(c.knowledge));
        var flags = c.flags || {}, frmFlags = 0;
        for (var k in flags) if (flags.hasOwnProperty(k) && /^frm/.test(k)) frmFlags += len(flags[k]) + k.length;
        out.push("flags=" + len(flags) + " (Franchises " + frmFlags + ")");
        out.push("rivals=" + ((s.allconsoles2026_rivals_z && s.allconsoles2026_rivals_z.length) || len(s.allconsoles2026_rivals)));
        if (others.length) out.push("other mods " + others.join(" "));
        return out.join(", ");
    }
    function tellPlayer(slot, data) {
        if (!reported && window.ACM && ACM.shareError) {
            reported = true;
            var detail = storageLine(slot, data);
            try { detail += "; by kind: " + storageKinds() + "; in the save: " + saveParts(data); } catch (e) {}
            ACM.shareError({ date: new Date().toISOString(), msg: "Local save storage full", location: "code_after.js", stack: detail });
        }
        if (told) return;
        told = true;
        try {
            var co = GameManager.company;
            if (!co || !co.notifications || typeof Notification === "undefined") return;
            var n = new Notification({
                header: "Save failed".localize(),
                text: "The space where the game keeps its saves on this computer is full, so this save went to the Steam Cloud only. It still loads from there.\n\nTo make room, delete save slots you no longer use under Load. Each slot also keeps a copy from every office move, so one slot can take up to five times its own size.".localize(),
                type: "Events"
            });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }
    // Runs fn with every local write that does not fit skipped instead of
    // thrown. DataStore's local store writes through Storage.prototype.setItem
    // (measured in the game's runtime), so the patch lasts only for the call.
    function skipFullWrites(fn, self, args) {
        var SP = typeof Storage !== "undefined" && Storage.prototype, orig = SP && SP.setItem;
        if (typeof orig !== "function" || orig._acSkip) return fn.apply(self, args);
        var w = function (k, v) {
            try { return orig.apply(this, arguments); }
            catch (e) { if (!isQuota(e)) throw e; }
        };
        w._acSkip = true;
        SP.setItem = w;
        try { return fn.apply(self, args); }
        finally { SP.setItem = orig; }
    }
    // After the Steam Cloud write of a game slot: when the cloud copy reads
    // back the same, the old local copy is removed. A read that never answers
    // lets the save go on after 3 s.
    function dropStaleLocal(slot, data, then) {
        var done = false;
        var finish = function () { if (done) return; done = true; then(); };
        if (!GAME_SLOT.test(String(slot)) || typeof Steam.readTextFromFile !== "function") { finish(); return; }
        setTimeout(finish, 3000);
        try {
            Steam.readTextFromFile("slot_" + slot, function (back) {
                try {
                    if (back === data) {
                        var key = "slot_" + slot, old = window.localStorage.getItem(key);
                        if (old !== null && old !== data) window.localStorage.removeItem(key);
                    }
                } catch (e) {}
                finish();
            }, finish);
        } catch (e) { finish(); }
    }
    // Removes the local copies setScore saved under a company's uid. Only a
    // slot named by a uid whose text carries that uid is removed.
    function removeEndCopies() {
        if (cleaned) return 0;
        cleaned = true;
        var keys = [], freed = 0, before = 0;
        try {
            var ls = window.localStorage, i, k, v, m;
            for (i = 0; i < ls.length; i++) {
                k = ls.key(i); v = ls.getItem(k) || "";
                before += k.length + v.length;
                m = END_COPY.exec(k);
                if (m && v.indexOf("\"uid\":\"" + m[1] + "\"") >= 0) keys.push(k);
            }
            for (i = 0; i < keys.length; i++) {
                v = ls.getItem(keys[i]) || "";
                freed += keys[i].length + v.length;
                ls.removeItem(keys[i]);
            }
        } catch (e) {}
        if (keys.length && window.ACM && ACM.shareError) {
            ACM.shareError({ date: new Date().toISOString(), msg: "End-of-game save copies removed", location: "code_after.js",
                stack: keys.length + " copies, " + freed + " chars freed, storage " + before + " chars before" });
        }
        return keys.length;
    }
    function install() {
        if (typeof DataStore === "undefined" || !DataStore) return;
        var save = DataStore.saveToSlotAsync;
        if (typeof save === "function" && !save._acQuota) {
            // The local store shows "Save failed" at the bottom of the screen
            // before it throws. That warning is held back during the call and
            // shown only when the save does not reach the Steam Cloud either.
            var w = function (slot, data, ok, fail) {
                var held = [], LW = null;
                try { if (typeof Logger !== "undefined" && typeof Logger.LogWarning === "function") LW = Logger.LogWarning; } catch (e0) {}
                var replay = function () {
                    for (var i = 0; i < held.length; i++) { try { LW.apply(Logger, held[i]); } catch (e1) {} }
                    held = [];
                };
                if (LW) Logger.LogWarning = function (msg) {
                    if (msg === "Save failed") { held.push(Array.prototype.slice.call(arguments)); return; }
                    return LW.apply(this, arguments);
                };
                try { return save.apply(this, arguments); }
                catch (e) {
                    if (LW) Logger.LogWarning = LW;
                    if (!steamOn() || typeof data !== "string" || data === "" || localIs("slot_" + slot, data)) { replay(); throw e; }
                    if (slot === "errorLogs") { if (typeof fail === "function") fail(e); return; }
                    tellPlayer(slot, data);
                    Steam.saveTextToFile("slot_" + slot, data, function () {
                        dropStaleLocal(slot, data, function () { if (typeof ok === "function") ok(); });
                    }, function (err) {
                        replay();
                        try { Logger.LogWarning("Could not save to steam cloud", err, "Could not save to steam cloud".localize()); } catch (e2) {}
                        if (typeof fail === "function") fail(err); else if (typeof ok === "function") ok();
                    });
                }
                finally { if (LW && Logger.LogWarning !== LW) { Logger.LogWarning = LW; replay(); } }
            };
            w._acQuota = true;
            DataStore.saveToSlotAsync = w;
        }
        // Only the Steam store (the one with commit): without Steam, DataStore
        // is the local store itself, whose saveToSlotAsync writes through its
        // own setValue, so skipping a write there made a save that did not
        // fit look successful while nothing was written (7.2.1 and earlier).
        var set = DataStore.setValue;
        if (typeof set === "function" && !set._acQuota && typeof DataStore.commit === "function") {
            var ws = function (key, value) {
                try { return skipFullWrites(set, this, arguments); }
                catch (e) { if (!isQuota(e)) throw e; }
            };
            ws._acQuota = true;
            DataStore.setValue = ws;
        }
        var commit = DataStore.commit;
        if (typeof commit === "function" && !commit._acQuota) {
            var wc = function () { return skipFullWrites(commit, this, arguments); };
            wc._acQuota = true;
            DataStore.commit = wc;
        }
        var score = DataStore.setScore;
        if (typeof score === "function" && !score._acQuota) {
            var wsc = function (uid, name, value) {
                var st;
                try { st = DataStore.settings; } catch (e) {}
                if (!st) return score.apply(this, arguments);
                if (!st.highScore) st.highScore = {};
                if (!(st.highScore.hasOwnProperty(uid) && st.highScore[uid].score > value)) {
                    st.highScore[uid] = { name: name, score: value };
                    DataStore.saveSettings();
                }
            };
            wsc._acQuota = true;
            DataStore.setScore = wsc;
        }
        var load = DataStore.loadSlotAsync;
        if (typeof load === "function" && !load._acQuota) {
            var wl = function (slot, ok, fail, opts) {
                try {
                    if (opts === undefined && steamOn() && GAME_SLOT.test(String(slot)) &&
                            typeof SaveMismatchStrategy !== "undefined" && window.localStorage.getItem("slot_" + slot) === null) {
                        return load.call(this, slot, ok, fail, { mismatchStrategy: SaveMismatchStrategy.UseCloud });
                    }
                } catch (e) {}
                return load.apply(this, arguments);
            };
            wl._acQuota = true;
            DataStore.loadSlotAsync = wl;
        }
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, function () { install(); removeEndCopies(); });
    if (window.ACM) {
        ACM.saveStorageLine = storageLine;
        ACM.saveStorage = { removeEndCopies: removeEndCopies, skipFullWrites: skipFullWrites, kinds: storageKinds, parts: saveParts };
    }
})();

// ─────────────────────────────────────────────────────────────────────────
// A SAVE WITH STRAY LINE BREAKS (2026-10-25)
//
// "This save slot is corrupt, this could be due to a failed cloud sync ...
// Unexpected token \r" (GameManager.load's JSON.parse, codeNw.js:86, 6.5.0,
// one installation, read from the Steam Cloud). The save text held a raw
// carriage return inside a value. JSON.stringify never writes a raw line
// break, the mod's packed blocks included, so the file changed after the game
// saved it: a sync, the disk, or a text editor that wrapped the long line.
//
// The wrapper on DataStore.loadSlotAsync hands the game the text as it is
// unless it holds a raw CR or LF and does not parse. Then the line breaks are
// removed (outside a value they are only spacing, inside one they are what an
// editor or a line-ending conversion inserted), and the repaired text is used
// only when it parses; otherwise the game gets the original and shows its own
// message as before. A save the game wrote itself never has a raw line break,
// so it passes through after one search. The outcome is reported once per
// session (lengths only, no content).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = {};
    function report(msg, detail) {
        if (reported[msg] || !window.ACM || !ACM.shareError) return;
        reported[msg] = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: msg, location: "code_after.js", stack: detail }); } catch (e) {}
    }
    function parses(text) { try { JSON.parse(text); return true; } catch (e) { return false; } }
    function repair(text) {
        if (typeof text !== "string" || !/[\r\n]/.test(text) || parses(text)) return text;
        var cr = (text.match(/\r/g) || []).length, lf = (text.match(/\n/g) || []).length;
        var fixed = text.replace(/[\r\n]/g, "");
        var detail = "length " + text.length + ", " + cr + " CR, " + lf + " LF";
        if (parses(fixed)) {
            report("Save with stray line breaks repaired", detail);
            return fixed;
        }
        report("Save with stray line breaks not repaired", detail);
        return text;
    }
    function install() {
        if (typeof DataStore === "undefined" || !DataStore) return;
        var load = DataStore.loadSlotAsync;
        if (typeof load !== "function" || load._acRepair) return;
        var w = function (slot, ok) {
            var args = Array.prototype.slice.call(arguments);
            if (typeof ok === "function") {
                args[1] = function (text) {
                    var a = Array.prototype.slice.call(arguments);
                    try { a[0] = repair(text); } catch (e) {}
                    return ok.apply(this, a);
                };
            }
            return load.apply(this, args);
        };
        for (var p in load) if (load.hasOwnProperty(p)) w[p] = load[p];
        w._acRepair = true;
        DataStore.loadSlotAsync = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.repairSaveText = repair;
})();

// ─────────────────────────────────────────────────────────────────────────
// A SAVE WHOSE TEXT CANNOT BE READ (2026-12-24)
//
// "This save slot is corrupt ... Unexpected end of input" (GameManager.load's
// JSON.parse, codeNw.js:86, 7.2.3, two installations) and "'company' of
// null" (7.2.2, one): the text of the slot was empty, cut off or missing.
// With Steam the game keeps every slot twice, in localStorage and in the
// Steam Cloud, but it reads only one of them and gives up when that one is
// damaged.
//
// The wrapper on DataStore.loadSlotAsync lets a readable save through
// untouched. For a game slot whose text does not parse to a save it reads the
// other copy: the local one when the damaged text came from the cloud (a
// second cloud read when there is no local copy), otherwise the cloud one,
// for at most WAIT ms. A copy that parses is loaded, and when it is not the
// copy the game chose, a notice after the load says so, since it can be older.
// With no readable copy the game gets the original text and shows its own
// message as before. Nothing is written or deleted here. The outcome is
// reported once per session (lengths only).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var SLOT = /^(auto|\d+)(L\d)?$/, WAIT = 10000;
    var reported = {}, notice = null;
    function report(msg, detail) {
        if (reported[msg] || !window.ACM || !ACM.shareError) return;
        reported[msg] = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: msg, location: "code_after.js", stack: detail }); } catch (e) {}
    }
    function readable(text) {
        if (typeof text !== "string" || !text) return false;
        try { var o = JSON.parse(text); return !!(o && typeof o === "object" && o.company); } catch (e) { return false; }
    }
    function localCopy(slot) { try { return window.localStorage.getItem("slot_" + slot); } catch (e) { return null; } }
    function cloudCopy(slot, then) {
        var done = false;
        var finish = function (t) { if (done) return; done = true; then(typeof t === "string" ? t : null); };
        try {
            if (typeof Steam === "undefined" || !Steam.isAvailable || !Steam.isAvailable() || typeof Steam.readTextFromFile !== "function") { finish(null); return; }
            setTimeout(function () { finish(null); }, WAIT);
            Steam.readTextFromFile("slot_" + slot, finish, function () { finish(null); });
        } catch (e) { finish(null); }
    }
    function repaired(text) {
        try { return window.ACM && ACM.repairSaveText ? ACM.repairSaveText(text) : text; } catch (e) { return text; }
    }
    function size(t) { return typeof t === "string" ? t.length + " chars" : "none"; }
    // Calls then(text, from): the readable copy and where it came from, or null.
    function findCopy(slot, bad, then) {
        var local = localCopy(slot), badIsLocal = local === null ? bad === null || bad === undefined : bad === local;
        var detail = "slot " + (/L\d$/.test(slot) ? "level copy" : slot === "auto" ? "auto" : "manual") + ", read " + size(bad) +
            (badIsLocal ? " (local)" : " (cloud)") + ", local " + size(local);
        if (!badIsLocal && local !== null && readable(repaired(local))) {
            report("Damaged save replaced", detail + ", used the local copy");
            then(repaired(local), "local");
            return;
        }
        cloudCopy(slot, function (cloud) {
            var text = repaired(cloud), ok = readable(text);
            report(ok ? "Damaged save replaced" : "Damaged save not replaced", detail + ", cloud " + size(cloud) + (ok ? ", used the cloud copy" : ""));
            // The cloud is the regular source when there is no local copy.
            then(ok ? text : null, ok && badIsLocal && local !== null ? "cloud" : null);
        });
    }
    function install() {
        if (typeof DataStore === "undefined" || !DataStore) return;
        var load = DataStore.loadSlotAsync;
        if (typeof load !== "function" || load._acRescue) return;
        var w = function (slot, ok, fail) {
            var args = Array.prototype.slice.call(arguments), name = String(slot);
            if (typeof ok !== "function" || !SLOT.test(name)) return load.apply(this, args);
            args[1] = function (text) {
                var self = this, rest = arguments;
                if (readable(text)) return ok.apply(self, rest);
                notice = null;
                findCopy(name, text, function (copy, from) {
                    // The game's local store turns an error inside the load
                    // into its "Could not load game" path; after a wait that
                    // try block is gone, so the same is done here.
                    try {
                        if (copy === null) { ok.apply(self, rest); return; }
                        notice = from;
                        ok.call(self, copy);
                    } catch (e) {
                        notice = null;
                        if (typeof fail === "function") fail(e); else throw e;
                    }
                });
            };
            return load.apply(this, args);
        };
        for (var p in load) if (load.hasOwnProperty(p)) w[p] = load[p];
        w._acRescue = true;
        DataStore.loadSlotAsync = w;
    }
    function tell() {
        var from = notice;
        notice = null;
        if (!from) return;
        try {
            var n = new Notification({
                header: "Save Restored",
                text: (from === "cloud"
                    ? "The copy of this save on your computer was damaged, so the one in the Steam Cloud was loaded instead. It may be a little older than your last save."
                    : "The copy of this save in the Steam Cloud was damaged, so the one on your computer was loaded instead. It may be a little older than your last save.").localize(),
                type: "Events"
            });
            n._acDescApplied = true;
            GameManager.company.notifications.push(n);
        } catch (e) {}
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loaded, tell);
    }
})();

// ─────────────────────────────────────────────────────────────────────────
// SIDEBAR NOTICES REBUILT AFTER A LOAD (2026-10-20)
//
// "Uncaught TypeError: Cannot call method 'indexOf' of undefined" in TAG's
// notifications.js (1:233, 6.4.0, one installation, twice), from UI.reset
// while a save loads. Vanilla's _resetSidebarNotificationUI empties the
// sidebar and builds an item for each entry in company.sidebarNotifications;
// each item ends in _scheduleDismissAnimation, which for a notice whose
// dismissTime has passed starts the dismiss animation and jumps it forward by
// the time passed. When that is three seconds or more the animation ends at
// once, and its callback removes the notice from the array the loop is
// walking, so the next notice gets no item. TAG's patch then decorates every
// notice still in the array, finds no item for the skipped one and throws,
// which also stops the rest of UI.reset and the load after it. Without TAG
// the skipped notice stays in the array with no item.
//
// The wrapper holds back dismissals while the sidebar is rebuilt and starts
// them, with the same jump, once every item exists and TAG has decorated it.
// Any other error in the rebuild is reported once per message and session
// and no longer stops the other reset callbacks.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = {};
    function report(e) {
        var msg = String((e && e.message) || e);
        if (reported[msg] || !window.ACM || !ACM.shareError) return;
        reported[msg] = true;
        ACM.shareError({ date: new Date().toISOString(), msg: "Sidebar rebuild: " + msg, location: "code_after.js", stack: String((e && e.stack) || "") });
    }
    function wrap(fn) {
        var w = function () {
            var held = [], real = UI.dismissSideNotification, holding = typeof real === "function";
            if (holding) {
                UI.dismissSideNotification = function (n) {
                    var rec = { n: n, t: null };
                    held.push(rec);
                    return { totalTime: function (t) { rec.t = t; return this; } };
                };
            }
            try { return fn.apply(this, arguments); }
            catch (e) { report(e); }
            finally {
                if (holding) {
                    UI.dismissSideNotification = real;
                    for (var i = 0; i < held.length; i++) {
                        try {
                            var tl = real(held[i].n);
                            if (tl && held[i].t !== null && typeof tl.totalTime === "function") tl.totalTime(held[i].t);
                        } catch (e2) { report(e2); }
                    }
                }
            }
        };
        w._acSidebarReset = true;
        return w;
    }
    function install() {
        if (typeof UI === "undefined" || !UI) return;
        var cur = UI._resetSidebarNotificationUI;
        if (typeof cur !== "function" || cur._acSidebarReset) return;
        var w = wrap(cur);
        UI._resetSidebarNotificationUI = w;
        var list = UI._resetCallbacks || [];
        for (var i = 0; i < list.length; i++) if (list[i] === cur) list[i] = w;
    }
    // At allLoaded, after TAG has replaced the vanilla callback with its patch.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    if (window.ACM) ACM.guardSidebarReset = install;
})();

// ─────────────────────────────────────────────────────────────────────────
// A SPECIALIST IN AN AREA THE GAME DOES NOT HAVE (2026-10-20)
//
// "Could not initialize loaded game! Cannot read property 'name' of null"
// (6.4.0, one installation, twice, plus once uncaught), from
// CharacterNameVisual.init while VisualsManager.reloadAllCharacters draws the
// staff after a load. A staff member's flags.expert holds the id of the
// development area (mission) the specialist training chose, and vanilla shows
// that area's name in three places (the name over the head, the staff list in
// the feature dialog, the staff card) through Missions.getMissionWithId with
// no check. An id the game does not know, most likely an area from another
// mod that is not active now, gives null, and the save cannot be loaded.
//
// After Company.load each such specialisation is moved to
// flags.acExpertMissing, where nothing reads it, and put back on a later load
// when the area exists again. Missions.getMissionWithId itself is left alone:
// the feature dialog relies on its null for categories that are not areas.
// The first case per session is reported with the area ids.
//
// A specialisation can also be set during play: a cheat menu's staff editor
// offers "Dialogues", while the game's area id is "Dialogs", and the training
// menu then throws on the staff card. ALIASES maps such a misspelt id to the
// game's area, and the check also runs before the training, research and
// feature dialogs, before the characters are rebuilt, and once a second while
// a company is open (TAG's staff panel reads the same field).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = false;
    var ALIASES = { "Dialogues": "Dialogs" };
    var knownIds = {};
    function known(id) {
        if (knownIds[id]) return true;
        try { var ok = !!Missions.getMissionWithId(id); if (ok) knownIds[id] = true; return ok; } catch (e) { return true; }
    }
    function alias(id) {
        var a = ALIASES.hasOwnProperty(id) ? ALIASES[id] : null;
        return a && known(a) ? a : null;
    }
    function repair(co) {
        var staff = co && co.staff;
        if (!staff || typeof Missions === "undefined" || typeof Missions.getMissionWithId !== "function") return;
        var gone = [];
        for (var i = 0; i < staff.length; i++) {
            var f = staff[i] && staff[i].flags;
            if (!f) continue;
            if (f.expert && !known(f.expert) && alias(f.expert)) f.expert = alias(f.expert);
            if (f.acExpertMissing && !f.expert) {
                var back = known(f.acExpertMissing) ? f.acExpertMissing : alias(f.acExpertMissing);
                if (back) { f.expert = back; delete f.acExpertMissing; }
            }
            if (f.expert && !known(f.expert)) { f.acExpertMissing = f.expert; delete f.expert; gone.push(String(f.acExpertMissing).slice(0, 60)); }
        }
        if (gone.length && !reported && window.ACM && ACM.shareError) {
            reported = true;
            ACM.shareError({ date: new Date().toISOString(), msg: "Specialist in an unknown area", location: "code_after.js", stack: "areas " + gone.join(", ") });
        }
    }
    function install() {
        if (typeof Company === "undefined" || typeof Company.load !== "function" || Company.load._acExpert) return;
        var orig = Company.load;
        var w = function () {
            var co = orig.apply(this, arguments);
            try { repair(co); } catch (e) {}
            return co;
        };
        w._acExpert = true;
        // code_before.js reinstalls its save unpacking at allLoaded unless the
        // current Company.load carries its marker.
        w._acPack = orig._acPack;
        Company.load = w;
    }
    function repairNow() {
        try { if (typeof GameManager !== "undefined" && GameManager.company) repair(GameManager.company); } catch (e) {}
    }
    // Repair before the dialogs and redraws that show the area name. The other
    // wrappers' flags are copied, so they do not wrap this one again; a
    // function replaced later (TAG's feature list) is wrapped again at
    // allLoaded, and the repair is harmless to run twice.
    function wrapBefore(obj, name) {
        if (!obj || typeof obj[name] !== "function" || obj[name]._acExpertRepair) return;
        var orig = obj[name];
        var w = function () { repairNow(); return orig.apply(this, arguments); };
        for (var k in orig) if (orig.hasOwnProperty(k)) w[k] = orig[k];
        w._acExpertRepair = true;
        obj[name] = w;
    }
    function installRuntime() {
        if (typeof UI !== "undefined") {
            wrapBefore(UI, "showTrainingMenu");
            wrapBefore(UI, "showResearchMenu");
            wrapBefore(UI, "showFeatureList");
        }
        if (typeof VisualsManager !== "undefined") wrapBefore(VisualsManager, "reloadAllCharacters");
    }
    install();
    installRuntime();
    setInterval(function () {
        if (document.webkitHidden) return;
        repairNow();
    }, 1000);
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { install(); installRuntime(); });
        GDT.on(GDT.eventKeys.saves.loaded, repairNow);
    }
    window.ACM = window.ACM || {};
    ACM.repairExperts = repair;
})();

// ─────────────────────────────────────────────────────────────────────────
// TAG'S STATUS BAR CIRCLE WITH A CAPTION IT DOES NOT KNOW (2026-10-22)
//
// "Cannot read property 'length' of undefined" in easeljs's
// beginLinearGradientFill, from TAG's hud.js PointsDisplayVisual.drawMainShape
// (6.5.0, one installation with only TAG, six times in a minute, starting at
// VisualsManager.reset). TAG picks each circle's gradient by comparing its
// caption with "Bugs", "Design", "Technology", "Research" and "Remaining"
// .localize(); a caption that matches none leaves the gradient undefined and
// the drawing throws every frame. Vanilla creates the captions with the same
// words, and the game's 52 language tables give the same text with and
// without the Remaining context, so how the caption came to differ is not
// known. Before TAG's function draws, a caption that matches none of the five
// gets the word for the circle it belongs to (vanilla's status bar circles
// and the research circle); the first case per session is reported with the
// caption, the circle and the language.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = false;
    var WORDS = ["Bugs", "Design", "Technology", "Research", "Remaining"];
    function roleWord(v) {
        try {
            var sb = VisualsManager.gameStatusBar;
            if (sb) {
                if (v === sb.designPoints) return "Design";
                if (v === sb.technologyPoints) return "Technology";
                if (v === sb.bugs) return "Bugs";
                if (v === sb.enginePoints) return "Remaining";
            }
            if (v === VisualsManager.researchPoints) return "Research";
        } catch (e) {}
        return null;
    }
    function install() {
        if (typeof PointsDisplayVisual === "undefined" || !PointsDisplayVisual.prototype) return;
        var orig = PointsDisplayVisual.prototype.drawMainShape;
        if (typeof orig !== "function" || orig._acCaption) return;
        // Only TAG's version compares the caption.
        if (String(orig).indexOf("theGradient") === -1) return;
        var w = function () {
            try {
                var cap = this.captionText;
                if (cap) {
                    var text = cap.text, hit = false;
                    for (var i = 0; i < WORDS.length; i++) if (text == WORDS[i].localize()) { hit = true; break; }
                    if (!hit) {
                        var word = roleWord(this) || "Technology";
                        cap.text = word.localize();
                        if (!reported && window.ACM && ACM.shareError) {
                            reported = true;
                            var lang = "";
                            try { lang = GameManager.getPreferredLanguage(); } catch (eL) {}
                            ACM.shareError({ date: new Date().toISOString(), msg: "Status bar caption not recognised", location: "code_after.js",
                                stack: "caption " + JSON.stringify(String(text).slice(0, 40)) + ", circle " + (roleWord(this) || "unknown") +
                                    ", language " + lang + ", words " + JSON.stringify(WORDS.map(function (x) { return x.localize(); })) });
                        }
                    }
                }
            } catch (e) {}
            return orig.apply(this, arguments);
        };
        w._acCaption = true;
        PointsDisplayVisual.prototype.drawMainShape = w;
    }
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loaded, install);
    }
})();


// ─────────────────────────────────────────────────────────────────────────
// A NEW NAME TYPED AT RELEASE IS KEPT (2026-10-13)
//
// A name typed into the release dialog was lost and the game kept its default
// title. Vanilla saves the name typed in the
// release dialog only through the small tick button next to the field
// (UI.releaseGameNameEditOKButtonClick); "Release Game" calls UI.closeModal()
// and then General.releaseGame() with the old title. UI.closeModal is
// wrapped: while the release dialog is the open modal and its field holds a
// different, non-empty name, vanilla's own tick handler runs first. Enter in
// the field does the same. Vanilla fills the field with the title through the
// "{0} game name" template, which Czech translates as "Hra {0}", so the field
// is compared with that prefilled text as well as with the title; otherwise
// every Czech game would be renamed "Hra <title>".
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function commit() {
        if (typeof $ === "undefined" || typeof GameManager === "undefined") return;
        var $in = $(".simplemodal-data").find(".releaseGameNameInput");
        if (!$in.length) return;
        var g = GameManager.company && GameManager.company.currentGame;
        if (!g) return;
        var v = $.trim($in[0].value || "");
        var prefilled = g.title;
        try { prefilled = "{0}".localize("{0} game name").format(g.title); } catch (e) {}
        if (v && v !== g.title && v !== $.trim(prefilled) && typeof UI.releaseGameNameEditOKButtonClick === "function") UI.releaseGameNameEditOKButtonClick();
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI.closeModal !== "function" || UI.closeModal._acReleaseName) return;
        var orig = UI.closeModal;
        UI.closeModal = function () {
            try { commit(); } catch (e) {}
            return orig.apply(this, arguments);
        };
        UI.closeModal._acReleaseName = true;
    }
    try {
        document.addEventListener("keydown", function (e) {
            try { if (e.keyCode === 13 && e.target && $(e.target).hasClass("releaseGameNameInput")) commit(); } catch (x) {}
        }, true);
    } catch (e) {}
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    window.ACM = window.ACM || {};
    ACM.commitReleaseName = commit;
})();


// ─────────────────────────────────────────────────────────────────────────
// A DIALOG CLOSED WHILE NO COMPANY EXISTS (2026-10-23)
//
// "Cannot read property 'activeNotifications' of undefined" in UI.closeModal
// (codeNw.js:833, 6.5.0, one installation with TAG and Franchises, three
// times in a row from a modal's close button). Vanilla's closeModal starts
// with UI._supressModalAnimations = 0 < GameManager.company
// .activeNotifications.length, so without a company it throws before
// $.modal.close() and the dialog cannot be closed. Every vanilla modal with
// that close button belongs to a running game, so how one came to be open
// without a company is not known. Without a company the wrapper does the rest
// of vanilla's closeModal as if no notification were queued; the first case
// per session is reported with the open dialog. Flags that other wrappers set
// on UI.closeModal are copied over, so they do not wrap it a second time.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var reported = false;
    function openDialog() {
        try {
            var $d = $(".simplemodal-data");
            if (!$d.length) return "none";
            return "#" + ($d.attr("id") || "") + " ." + ((($d.attr("class") || "").split(/\s+/))[0] || "");
        } catch (e) { return "?"; }
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI.closeModal !== "function" || UI.closeModal._acNoCompany) return;
        var orig = UI.closeModal;
        var w = function (cb) {
            if (typeof GameManager === "undefined" || GameManager.company) return orig.apply(this, arguments);
            if (!reported && window.ACM && ACM.shareError) {
                reported = true;
                var menu = false;
                try { menu = !!(UI.isMenuOpen && UI.isMenuOpen()); } catch (eM) {}
                ACM.shareError({ date: new Date().toISOString(), msg: "Dialog closed without a company", location: "code_after.js",
                    stack: "dialog " + openDialog() + ", company " + (GameManager.company === null ? "null" : typeof GameManager.company) +
                        ", menu " + menu + ", callback " + (cb ? "given" : "none") });
            }
            UI._supressModalAnimations = false;
            if (cb && UI.currentCloseCallback == null) UI.currentCloseCallback = cb;
            PlatformShim.execUnsafeLocalFunction(function () { $.modal.close(); });
        };
        for (var k in orig) if (/^_ac/.test(k)) w[k] = orig[k];
        w._acNoCompany = true;
        UI.closeModal = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();


// ─────────────────────────────────────────────────────────────────────────
// A CLOSE REQUESTED WHILE ANOTHER IS PENDING, AND THE FEATURE LIST
// CONFIRMED TWICE (2026-10-24)
//
// "Uncaught attempting to override existing callback" (statistics
// 2026-10-24, 6.5.0, once, no other mods; the reported line is not the public
// branch's, so probably the modding branch). Vanilla's UI.closeModal(callback)
// throws while UI.currentCloseCallback is still set. The callback is cleared
// only when the closing modal finishes (the step 100 ms after
// $.modal.close(), which also removes #simplemodal-container), so a close
// with a callback while no modal is open stores a callback that a later,
// unrelated dialog runs, and from then on every close with a callback throws
// and leaves its dialog unable to close.
//
// One vanilla way there is the feature list. Its OK button is an inline
// onclick (UI.featuresSelectedClick), not a handler bound once, so a double
// click runs the whole step twice: the stage's feature costs are charged
// twice, and the second delayed closeModal(executeFeatures) comes after the
// first close has finished, with no modal open. A second confirmation of the
// same list (same game, feature log length and stage) is ignored once
// vanilla's step went through (the panel got its hidden class);
// UI.showFeatureList, a load and a new game clear the mark.
//
// UI.closeModal with a callback: with no modal on the page the callback is
// not stored, since it could never run in its own close; a pending callback
// with no modal open, or older than STALE_MS, is stale and dropped; a close
// requested while another is in progress is ignored, as vanilla does, without
// the throw. The first case of each kind per session is shared, with the
// notice shown last and the answer given to it.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var STALE_MS = 3000;
    var shared = {};
    var pendingFn = null, pendingAt = 0, listKey = null;
    function share(kind, detail) {
        if (shared[kind] || !window.ACM || typeof ACM.shareError !== "function") return;
        shared[kind] = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: kind, location: "code_after.js", stack: detail }); } catch (e) {}
    }
    function src(fn) {
        try { return String((fn && fn._acInner) || fn).replace(/\s+/g, " ").slice(0, 120); } catch (e) { return "?"; }
    }
    function modalOpen() { return !!document.getElementById("simplemodal-container"); }
    function dialogName() {
        try {
            var d = document.querySelector(".simplemodal-data");
            return d ? "#" + (d.id || "") + " ." + ((d.className || "").split(/\s+/)[0] || "") : "none";
        } catch (e) { return "?"; }
    }
    function copyFlags(from, to) { for (var k in from) if (/^_ac/.test(k)) to[k] = from[k]; }

    // The notice shown last and the answer given to it, for the reports: a
    // close that comes right after a notice is answered points at that
    // notice's handler. Only a game dialog's header ("{Training}") is named;
    // other headers can hold studio and game names.
    var lastNotice = null;
    function noticeDetail() {
        if (!lastNotice) return "no notice shown";
        var now = Date.now(), n = lastNotice;
        var s = "last notice " + n.header + (n.source ? " (" + n.source + ")" : "") + ", type " + n.type + ", " + n.options +
            " options, shown " + (now - n.shownAt) + " ms ago";
        if (n.answeredAt) s += ", answered " + (n.answer === undefined ? "" : "option " + n.answer + " ") + (now - n.answeredAt) + " ms ago";
        return s;
    }
    function noteShown(n) {
        try {
            var h = n && typeof n.header === "string" ? n.header : "";
            lastNotice = {
                ref: n, shownAt: Date.now(), answeredAt: 0, answer: undefined,
                header: /^\{[^}]*\}$/.test(h) ? h : h ? "text" : "none",
                source: n && n.sourceId ? String(n.sourceId).slice(0, 80) : "",
                type: n && n.type != null ? String(n.type) : "",
                options: n && n.options && n.options.length ? n.options.length : 0
            };
        } catch (e) {}
    }
    function installNotices() {
        if (typeof UI !== "undefined" && typeof UI._showNotification === "function" && !UI._showNotification._acCloseNote) {
            var origShow = UI._showNotification;
            var ws = function (n) {
                noteShown(n);
                return origShow.apply(this, arguments);
            };
            copyFlags(origShow, ws);
            ws._acCloseNote = true;
            UI._showNotification = ws;
        }
        if (typeof General !== "undefined" && typeof General.notificationShown === "function" && !General.notificationShown._acCloseNote) {
            var origAns = General.notificationShown;
            var wa = function (n, index) {
                try {
                    if (!lastNotice || lastNotice.ref !== n) noteShown(n);
                    if (lastNotice) { lastNotice.answeredAt = Date.now(); lastNotice.answer = index; }
                } catch (e) {}
                return origAns.apply(this, arguments);
            };
            copyFlags(origAns, wa);
            wa._acCloseNote = true;
            General.notificationShown = wa;
        }
    }

    // The feature list's close callback first writes each staffer's workload
    // through a private helper that looks up every member of company.staff
    // in the list's staff rows by name, and then runs executeFeatures. With a
    // staffer who has no row (the list showed fewer people than the studio
    // has; statistics 2026-11-12, rows 5 and staff 7) the lookup gives null
    // and the callback throws before executeFeatures, so the stage never runs
    // and development stops. When that happens the workloads are written the
    // way the helper writes them (each staffer's stored workload plus the
    // share of every chosen area that staffer is responsible for) and
    // executeFeatures runs. Any other error is thrown on.
    function isFeatureClose(cb) {
        try { return String(cb).indexOf("executeFeatures(UI.selectedFeatures)") >= 0; } catch (e) { return false; }
    }
    function featureClose(cb) {
        var f = function () {
            try {
                return cb.apply(this, arguments);
            } catch (e) {
                var co = GameManager.company, g = co && co.currentGame;
                if (!/workLoadElement/.test(String(e && e.message || e)) || !g) throw e;
                if (typeof g.isStaffResponsibilityEnabled === "function" && g.isStaffResponsibilityEnabled()) {
                    var pct = UI._getSelectedFeaturePercentages(), feats = UI.selectedFeatures || [];
                    var resp = (g.flags && g.flags.featureResponsibility) || {};
                    for (var i = 0; i < co.staff.length; i++) {
                        var s = co.staff[i], w = s.flags.workload || 0;
                        for (var p = 0; p < feats.length; p++) if (resp[feats[p].id] === s.id) w += pct[p] || 0;
                        s.flags.workload = w;
                    }
                }
                share("Feature list without a row for a staffer", "staff " + co.staff.length + ", areas " +
                    (UI.selectedFeatures || []).length + ", dialog " + dialogName() + ", " + String(e && e.message || e));
                GameManager.executeFeatures(UI.selectedFeatures);
            }
        };
        f._acFeatureClose = true;
        f._acInner = cb;
        return f;
    }

    function installClose() {
        if (typeof UI === "undefined" || typeof UI.closeModal !== "function" || UI.closeModal._acPendingClose) return;
        var orig = UI.closeModal;
        var w = function (cb) {
            if (typeof cb !== "function") return orig.apply(this, arguments);
            if (!cb._acFeatureClose && isFeatureClose(cb)) {
                var args = Array.prototype.slice.call(arguments);
                args[0] = cb = featureClose(cb);
                return w.apply(this, args);
            }
            var open = modalOpen(), prev = UI.currentCloseCallback;
            if (prev != null) {
                // A callback stored past this wrapper (directly, or through a
                // reference taken before it) is timed from when it is first
                // seen here, so a stale one is dropped after STALE_MS at most.
                if (prev !== pendingFn) { pendingFn = prev; pendingAt = Date.now(); }
                var age = Date.now() - pendingAt;
                var detail = "dialog " + dialogName() + ", modal " + open + ", pending for " + age + " ms, " + noticeDetail() + ", pending " + src(prev) + ", new " + src(cb);
                if (open && age <= STALE_MS) {
                    share("Close requested while another close is pending", detail);
                    return;
                }
                share("Stale close callback dropped", detail);
                UI.currentCloseCallback = null;
            }
            if (!open) {
                share("Close with no dialog open", noticeDetail() + ", callback " + src(cb));
                return;
            }
            var r = orig.apply(this, arguments);
            if (UI.currentCloseCallback === cb) { pendingFn = cb; pendingAt = Date.now(); }
            return r;
        };
        copyFlags(orig, w);
        w._acPendingClose = true;
        UI.closeModal = w;
    }

    function stageKey() {
        try {
            var g = GameManager.company && GameManager.company.currentGame;
            if (!g) return null;
            return String(g.id) + "|" + ((g.featureLog && g.featureLog.length) || 0) + "|" + GameManager.getCurrentDevStage();
        } catch (e) { return null; }
    }
    function confirmed() {
        try {
            var $p = $(".simplemodal-data").find(".featureSelectionPanel");
            return $p.length > 0 && $p.hasClass("featureSelectionPanelHiddenState");
        } catch (e) { return false; }
    }
    function installList() {
        if (typeof UI === "undefined") return;
        if (typeof UI.featuresSelectedClick === "function" && !UI.featuresSelectedClick._acOnce) {
            var origSel = UI.featuresSelectedClick;
            var ws = function () {
                var k = stageKey();
                if (k && k === listKey) {
                    // A double click: the cause is known and nothing is lost, so
                    // it goes to the local log only, not the statistics.
                    try { if (ACM.logDebug) ACM.logDebug("Feature list confirmed twice", "log/stage " + k.split("|").slice(1).join("/") + ", dialog " + dialogName()); } catch (e) {}
                    return;
                }
                var r = origSel.apply(this, arguments);
                if (k && confirmed()) listKey = k;
                return r;
            };
            copyFlags(origSel, ws);
            ws._acOnce = true;
            UI.featuresSelectedClick = ws;
        }
        if (typeof UI.showFeatureList === "function" && !UI.showFeatureList._acOnce) {
            var origShow = UI.showFeatureList;
            var wl = function () {
                listKey = null;
                return origShow.apply(this, arguments);
            };
            copyFlags(origShow, wl);
            wl._acOnce = true;
            UI.showFeatureList = wl;
        }
    }

    function install() { installNotices(); installClose(); installList(); }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        var clear = function () { listKey = null; pendingFn = null; };
        GDT.on(GDT.eventKeys.saves.loaded, clear);
        GDT.on(GDT.eventKeys.saves.newGame, clear);
    }
})();


// ─────────────────────────────────────────────────────────────────────────
// A PLATFORM PICKED WITH NO GAME IN DEVELOPMENT (2026-10-24)
//
// "Cannot read property 'platforms' of null" (codeNw.js:868, statistics
// 2026-10-24, 6.5.0, once, an installation with UltimateLib and Learn By
// Doing): a click on a licensed row of the game concept's platform picker
// reached vanilla's UI._selectPlatform, which writes the choice into
// GameManager.company.currentGame.platforms, while no game was in
// development. The concept dialog cannot open without a game, so how the
// picker stayed clickable after the game was gone is not known. Without a
// game the click is ignored and the picker overlay closes, so the dialog can
// still be closed; the first case per session is shared with the game's
// state and the open dialog. The port workshop puts its own
// UI._selectPlatform in place while its picker is open and restores this one.
//
// The same happened with the concept dialog open (statistics 2026-11-12,
// 7.1.3, once, TAG, CheatMenuForTAG and Franchises): a genre pick ran
// UI._selectGenre, which writes currentGame.genre, and a size click ran
// UI._updateGameDefinitionNextButtonEnabled, which reads
// currentGame.platforms, after the game was gone. Both get the same guard:
// the genre pick is ignored and its picker closes, and the Next button is
// left as it is. UI._selectTopic is not guarded, because the research menu's
// topic picker uses it with no game in development.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = {};
    function report(name) {
        var $d = null;
        try { $d = $(".simplemodal-data"); } catch (e) {}
        var kind = name === "_selectPlatform" ? "platform" : "concept";
        if (!shared[kind] && window.ACM && typeof ACM.shareError === "function") {
            shared[kind] = true;
            try {
                var co = GameManager.company, d = $d && $d[0];
                ACM.shareError({ date: new Date().toISOString(), msg: name === "_selectPlatform" ? "Platform picked without a game" : "Game concept used without a game",
                    location: "code_after.js",
                    stack: (name === "_selectPlatform" ? "" : name + ", ") + "state " + String(GameManager.state) + ", company " + !!co + ", dialog " +
                        (d ? "#" + (d.id || "") + " ." + ((d.className || "").split(/\s+/)[0] || "") : "none") +
                        ", concept " + !!(d && $d.find("#gameDefinition").length) });
            } catch (e2) {}
        }
        return $d;
    }
    // The research menu's topic pick also runs the Next-button update; there
    // the dialog has no Next button and vanilla only fits the main button's
    // font without reading the game, so only the concept dialog is guarded.
    function needsGame(name) {
        if (name !== "_updateGameDefinitionNextButtonEnabled") return true;
        try { return $(".simplemodal-data").find(".dialogNextButton").length > 0; } catch (e) { return true; }
    }
    function guard(name, closePicker) {
        if (typeof UI === "undefined" || typeof UI[name] !== "function" || UI[name]._acNoGame) return;
        var orig = UI[name];
        var w = function () {
            var co = typeof GameManager !== "undefined" ? GameManager.company : null;
            if ((co && co.currentGame) || !needsGame(name)) return orig.apply(this, arguments);
            var $d = report(name);
            if (closePicker) try { if ($d) $d.find(".selectionOverlayContainer").fadeOut("fast"); } catch (e3) {}
        };
        for (var k in orig) if (/^_ac/.test(k)) w[k] = orig[k];
        w._acNoGame = true;
        UI[name] = w;
    }
    function install() {
        guard("_selectPlatform", true);
        guard("_selectGenre", true);
        guard("_updateGameDefinitionNextButtonEnabled", false);
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();


// ─────────────────────────────────────────────────────────────────────────
// TAG'S REVIEW ANIMATION AFTER THE GAME LOG EMPTIED (2026-10-24)
//
// "Cannot read property 'reviews' of null" in TAG's gamereviews.js
// (animateAverageScore, statistics 2026-10-24, 6.5.0, once, TAG with
// UltimateLib, Franchises and four other mods). TAG's review window runs as a
// chain of timers and animations, and its last step reads
// GameManager.company.gameLog.last().reviews; vanilla's last() gives null for
// an empty log, so the log was empty by then, most likely because another
// company was loaded or started while the animation ran. TAG's animation
// object is private, so the completion callbacks of jQuery animations inside
// #tagReviewWindow are wrapped instead: while there is no company or its game
// log is empty they do nothing, which ends the chain. The first case per
// session is shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function guard(fn) {
        return function () {
            var co = typeof GameManager !== "undefined" ? GameManager.company : null;
            if (co && co.gameLog && co.gameLog.length) return fn.apply(this, arguments);
            if (!shared && window.ACM && typeof ACM.shareError === "function") {
                shared = true;
                try {
                    ACM.shareError({ date: new Date().toISOString(), msg: "TAG review animation without a game", location: "code_after.js",
                        stack: "company " + !!co + ", games " + (co && co.gameLog ? co.gameLog.length : "none") +
                            ", window shown " + !!$("#tagReviewWindow:visible").length });
                } catch (e) {}
            }
        };
    }
    function install() {
        if (typeof $ === "undefined" || !$.fn || typeof $.fn.animate !== "function" || $.fn.animate._acReviewGuard) return;
        var orig = $.fn.animate;
        var w = function () {
            if (!document.getElementById("tagReviewWindow") || !this.length || !this.closest("#tagReviewWindow").length) return orig.apply(this, arguments);
            var args = Array.prototype.slice.call(arguments);
            for (var i = 1; i < args.length; i++) {
                var a = args[i];
                if (typeof a === "function") args[i] = guard(a);
                else if (a && typeof a === "object" && typeof a.complete === "function") args[i] = $.extend({}, a, { complete: guard(a.complete) });
            }
            return orig.apply(this, args);
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acReviewGuard = true;
        $.fn.animate = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();


// ─────────────────────────────────────────────────────────────────────────
// A SALES CARD TAG CANNOT FIND (2026-10-25)
//
// "Cannot read property '$card' of undefined" in TAG's hud.js, from
// UI.updateSalesCard called by Sales.sellConsole the week after a load
// (release check, dealprobe). On a load the game rebuilds a custom console's
// sales card only when its nextSalesCash is above 0 or it has sold nothing
// yet; a console whose last week came to 0 (sellConsole clears nextSalesCash)
// gets no card, and the next week that sells updates a card instead of adding
// one. Vanilla's update skips a card it cannot find; TAG's throws, from the
// game's weekly tick. When TAG's update throws for a missing card, the card is
// added with the console's or game's figures, as the game's load does, so it
// shows again from that week. The first case per session is shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    function addCardFor(id) {
        var co = typeof GameManager !== "undefined" ? GameManager.company : null;
        if (!co) return "no company";
        var i, p, g;
        var plats = co.licencedPlatforms || [];
        for (i = 0; i < plats.length; i++) {
            p = plats[i];
            if (p && p.id === id && p.isCustom) {
                UI.addSalesCard(p.id, p.name, p.currentSalesCash || 0, 1E6 * (p.unitsSold || 0) * Sales.consoleUnitPrice,
                    p.currentUnitsSold || 0, -1, p.salesCashLog || [], p.nextSalesCash, Sales.consoleUnitPrice);
                return "console";
            }
        }
        var games = co.gameLog || [];
        for (i = 0; i < games.length; i++) {
            g = games[i];
            if (g && g.id === id) {
                UI.addSalesCard(g.id, g.title, g.currentSalesCash, g.totalSalesCash, g.unitsSold, g.currentSalesRank,
                    g.salesCashLog || [], g.nextSalesCash, g.unitPrice, g.nextMaintenance, g.maintenanceLog);
                return "game";
            }
        }
        return "nothing with that id";
    }
    function install() {
        if (typeof UI === "undefined" || typeof UI.updateSalesCard !== "function" || UI.updateSalesCard._acCardGuard) return;
        var orig = UI.updateSalesCard;
        var w = function (id) {
            try { return orig.apply(this, arguments); }
            catch (e) {
                if (!(e instanceof TypeError) || !/\$card/.test(String(e.message || ""))) throw e;
                var what = "";
                try { what = addCardFor(id); } catch (eA) { what = "adding threw " + (eA && eA.message ? eA.message : eA); }
                if (!shared && window.ACM && typeof ACM.shareError === "function") {
                    shared = true;
                    try { ACM.shareError({ date: new Date().toISOString(), msg: "TAG sales card missing", location: "code_after.js", stack: "card added for: " + what }); } catch (eS) {}
                }
            }
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acCardGuard = true;
        UI.updateSalesCard = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loaded, install);
    }
})();


// ─────────────────────────────────────────────────────────────────────────
// A SALES CARD WITH 40 OR MORE WEEKS OF SALES (2026-11-22)
//
// "Uncaught ReferenceError: stageObject is not defined" in TAG's hud.js
// (UI.addSalesCard from VisualsManager.reset while a save loads, 7.2.2, one
// installation with TAG). The game's own addSalesCard has the same line
// (codeNw.js:996) and TAG copied it: when a card is created from a sales log
// of 40 weeks or more, it trims the log through a variable that was never
// declared and throws, which stops the rest of the load's reset. The weekly
// update trims each log to 39 entries, but only while the card exists, and
// it skips a card it cannot find (a console whose last week came to 0 gets
// no card on a load), so such a log keeps growing until the next load.
// The logs are trimmed to their last 39 weeks before the card is created,
// as the update would have done; nothing else reads more than the last few
// weeks. The first case per session is shared.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var KEEP = 39, shared = false;
    function trim(log) {
        if (!log || typeof log.length !== "number" || log.length <= KEEP || typeof log.splice !== "function") return 0;
        var n = log.length - KEEP;
        log.splice(0, n);
        return n;
    }
    // Installed again at load and when every mod has loaded, so it lies
    // outside other mods' wrappers; the loop guard keeps such a second wrap
    // from closing a loop with another mod's wrapper (main.js).
    if (typeof UI !== "undefined" && ACM.noteLoopBase) ACM.noteLoopBase("UI.addSalesCard", UI.addSalesCard);
    function install() {
        if (typeof UI === "undefined" || typeof UI.addSalesCard !== "function" || UI.addSalesCard._acLogTrim) return;
        var orig = UI.addSalesCard;
        var call = ACM.loopGuard("UI.addSalesCard", "code_after.js sales card trim");
        var w = function (id, title, cur, total, units, rank, log, next, price, nextMaint, maintLog) {
            var len = log && log.length, mlen = maintLog && maintLog.length, cut = 0;
            try {
                cut = trim(log);
                if (cut) trim(maintLog);
            } catch (e) {}
            if (cut && !shared && window.ACM && typeof ACM.shareError === "function") {
                shared = true;
                var kind = "game";
                try { if (typeof Sales !== "undefined" && price === Sales.consoleUnitPrice) kind = "console"; else if (maintLog && maintLog.length) kind = "mmo"; } catch (eK) {}
                try { ACM.shareError({ date: new Date().toISOString(), msg: "Sales card log over 40 weeks trimmed", location: "code_after.js", stack: kind + ", sales log " + len + ", maintenance log " + (mlen === undefined ? "none" : mlen) }); } catch (eS) {}
            }
            return call(w, orig, UI.addSalesCard, this, arguments);
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acLogTrim = true;
        UI.addSalesCard = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loading, install);
        GDT.on(GDT.eventKeys.saves.loaded, install);
    }
    if (window.ACM) ACM.trimSalesCardLog = trim;
})();


// ─────────────────────────────────────────────────────────────────────────
// TAG'S TRAINING MENU WITH A ROW THAT NAMES NO TRAINING (2026-11-22)
//
// "Cannot read property 'isSkillTraining' of null" in TAG's training.js
// (a click on a row of the training menu, 7.2.2, one installation, twice).
// TAG looks the clicked row up as the first available training whose name
// starts with the row's label, and then reads
// Knowledge.hasTrainingKnowledge(t) && hints on && t.isSkillTraining. When
// no training matches (a training another mod names differently from its
// row), t is null; the game's own hasTrainingKnowledge then throws or
// answers null, but a mod that reveals all knowledge answers true, and TAG
// reads isSkillTraining on null. hasTrainingKnowledge now answers false for
// no training at all, so TAG clears the row's hints instead. The first case
// per session is shared with the caller's stack.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    var shared = false;
    // Installed again later so it lies outside a mod that reveals knowledge;
    // the loop guard keeps that from closing a loop (main.js).
    if (typeof Knowledge !== "undefined" && ACM.noteLoopBase) ACM.noteLoopBase("Knowledge.hasTrainingKnowledge", Knowledge.hasTrainingKnowledge);
    function install() {
        if (typeof Knowledge === "undefined" || typeof Knowledge.hasTrainingKnowledge !== "function" || Knowledge.hasTrainingKnowledge._acNullGuard) return;
        var orig = Knowledge.hasTrainingKnowledge;
        var call = ACM.loopGuard("Knowledge.hasTrainingKnowledge", "code_after.js training knowledge");
        var w = function (t) {
            if (!t) {
                if (!shared && window.ACM && typeof ACM.shareError === "function") {
                    shared = true;
                    var stack = "";
                    try { stack = String(new Error().stack || "").split("\n").slice(2, 7).join("\n"); } catch (eS) {}
                    try { ACM.shareError({ date: new Date().toISOString(), msg: "Training knowledge asked for no training", location: "code_after.js", stack: stack }); } catch (eR) {}
                }
                return false;
            }
            return call(w, orig, Knowledge.hasTrainingKnowledge, this, arguments);
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acNullGuard = true;
        Knowledge.hasTrainingKnowledge = w;
    }
    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.saves.loaded, install);
        GDT.on(GDT.eventKeys.saves.newGame, install);
    }
})();


// ─────────────────────────────────────────────────────────────────────────
// A GENRE THE GAME DOES NOT KNOW (2026-11-28)
//
// "Uncaught unknown genre: [object Object]" (codeNw.js:248, 7.2.2, one
// installation with Franchises, TagModExtendedMod, game-consultant and TAG,
// twice). GameGenre.getGoldenRatio, GameGenre.getGenreWeighting and
// Platforms.getNormGenreWeighting compare the genre with the game's six
// genre objects by identity and throw for anything else: a copy of a genre
// object, a genre as a plain id, or a genre another mod adds (Franchises
// stands in its own object for a Roguelike genre while a save loads). A
// genre that names one of the six (by id or displayed name) is handed over
// as the game's own object; one that names none gets a neutral value
// (golden ratio 1, weighting 0.8, normalized weighting 1) instead of the
// throw. Installed once, while this file runs; the first case per session is
// shared with the function and the genre.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof GameGenre === "undefined") return;
    var IDS = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"];
    var shared = false;
    function own(g) {
        if (!g) return g;
        var i, v;
        for (i = 0; i < IDS.length; i++) if (g === GameGenre[IDS[i]]) return g;
        var id = typeof g === "string" ? g : g.id, name = typeof g === "string" ? g : g.name;
        for (i = 0; i < IDS.length; i++) {
            v = GameGenre[IDS[i]];
            if (v && (v.id === id || (name && v.name === name) || (id && v.name === id))) return v;
        }
        return g;
    }
    function known(g) {
        for (var i = 0; i < IDS.length; i++) if (g === GameGenre[IDS[i]]) return true;
        return false;
    }
    function report(fn, g) {
        if (shared || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        var what = "?";
        try { what = !g ? "missing" : typeof g === "string" ? "id " + g : "object, id " + g.id + ", name " + g.name; } catch (e) {}
        var stack = "";
        try { stack = String(new Error().stack || "").split("\n").slice(3, 7).join("\n"); } catch (eS) {}
        try { ACM.shareError({ date: new Date().toISOString(), msg: "Genre the game does not know", location: "code_after.js", stack: fn + ": " + String(what).slice(0, 120) + (stack ? "\n" + stack : "") }); } catch (eR) {}
    }
    // gi: indexes of the genre arguments; neutral: the value for an unknown genre.
    function guard(holder, name, label, gi, neutral) {
        if (!holder || typeof holder[name] !== "function" || holder[name]._acGenreGuard) return;
        var orig = holder[name];
        var w = function () {
            var args = Array.prototype.slice.call(arguments), risky = false, foreign, i;
            for (i = 0; i < gi.length; i++) {
                var g = args[gi[i]];
                // Only the first genre is required; a missing one throws too.
                if (!g) { if (i === 0) { risky = true; foreign = g; } continue; }
                args[gi[i]] = own(g);
                if (!known(args[gi[i]])) { risky = true; foreign = g; }
            }
            if (!risky) return orig.apply(this, args);
            try { return orig.apply(this, args); }
            catch (e) {
                if (String(e).indexOf("unknown genre") !== 0) throw e;
                report(label, foreign);
                return neutral;
            }
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acGenreGuard = true;
        holder[name] = w;
    }
    guard(GameGenre, "getGoldenRatio", "GameGenre.getGoldenRatio", [0, 1], 1);
    guard(GameGenre, "getGenreWeighting", "GameGenre.getGenreWeighting", [1, 2], 0.8);
    if (typeof Platforms !== "undefined") guard(Platforms, "getNormGenreWeighting", "Platforms.getNormGenreWeighting", [1, 2], 1);
    if (window.ACM) ACM.ownGenre = own;
})();


// ─────────────────────────────────────────────────────────────────────────
// AN ENABLED MOD THAT IS NOT INSTALLED (2026-10-26)
//
// "Cannot read property 'name' of null" in UI.showModMismatchDialog
// (codeNw.js:1145) while a save loads: the game's list of enabled mods
// (DataStore "enabledMods", ModSupport.currentMods) still held the id of a
// mod that is no longer installed, for example one unsubscribed while it was
// on. ModSupport.checkAdditionalMods looks every enabled id up in
// availableMods and adds what it finds, null for that id, and the dialog
// throws on it, so the save never finishes loading. The same id breaks two
// more places: the saves.saving handler that writes company.mods reads .id
// on the missing mod, and ModSupport.loadMod throws on it, so no mod after it
// loads and mod.allLoaded never fires. The game drops such ids only in
// ModSupport.sortMods, which runs when the Mods window opens.
//
// Here the same is done as soon as ACM loads: missing ids leave
// currentMods, the stored list, and the list the load chain is walking
// (loadMod is wrapped and steps over them, so the mods after one still load),
// and checkAdditionalMods leaves out what it cannot find. A missing mod that
// comes before ACM in the load order still stops the chain before ACM runs.
// The first case per session is shared with the missing ids.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof ModSupport === "undefined") return;
    var gone = [], shared = false;
    function installed(id) {
        var list = ModSupport.availableMods || [];
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id == id) return true;
        return false;
    }
    function note(id) {
        if (gone.indexOf(id) < 0) gone.push(id);
    }
    function share(where) {
        if (shared || !gone.length || !window.ACM || typeof ACM.shareError !== "function") return;
        shared = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: "Enabled mod not installed", location: "code_after.js", stack: where + ": " + gone.join(", ") }); } catch (e) {}
    }
    function dropMissing(list) {
        if (!list || typeof list.length !== "number") return 0;
        var n = 0;
        for (var i = list.length - 1; i >= 0; i--) {
            if (!installed(list[i])) { note(list[i]); list.splice(i, 1); n++; }
        }
        return n;
    }
    function cleanEnabled(where) {
        try {
            if (!ModSupport.availableMods || !ModSupport.availableMods.length) return;
            dropMissing(ModSupport.currentMods);
            if (typeof DataStore !== "undefined" && DataStore.getValue) {
                var stored = JSON.parse(DataStore.getValue("enabledMods") || "[]");
                if (dropMissing(stored)) DataStore.setValue("enabledMods", JSON.stringify(stored));
            }
            share(where);
        } catch (e) {}
    }
    if (typeof ModSupport.loadMod === "function" && !ModSupport.loadMod._acMissingMods) {
        var origLoad = ModSupport.loadMod;
        var load = function (list, i) {
            try {
                while (list && list.length > i && ModSupport.availableMods && ModSupport.availableMods.length && !installed(list[i])) {
                    note(list[i]);
                    list.splice(i, 1);
                }
            } catch (e) {}
            return origLoad.apply(this, arguments);
        };
        for (var k in origLoad) if (Object.prototype.hasOwnProperty.call(origLoad, k)) load[k] = origLoad[k];
        load._acMissingMods = true;
        ModSupport.loadMod = load;
    }
    if (typeof ModSupport.checkAdditionalMods === "function" && !ModSupport.checkAdditionalMods._acMissingMods) {
        var origAdd = ModSupport.checkAdditionalMods;
        var add = function () {
            var out = origAdd.apply(this, arguments);
            if (out && out.filter) out = out.filter(function (m) { return !!m; });
            return out;
        };
        add._acMissingMods = true;
        ModSupport.checkAdditionalMods = add;
    }
    cleanEnabled("at load");
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { cleanEnabled("at allLoaded"); share("load chain"); });
        GDT.on(GDT.eventKeys.saves.loading, function () { cleanEnabled("before a load"); });
    }
    if (window.ACM) ACM.missingMods = { gone: function () { return gone.slice(); }, clean: cleanEnabled };
})();


// ─────────────────────────────────────────────────────────────────────────
// BILLIONS AND TRILLIONS (2026-10-26)
//
// The game writes short amounts in two steps, K and M (UI.getShortNumberString,
// one decimal), so a late studio's cash read "1,234.6M" and a trillion
// "1,000,000M". From 1E9 the short form is "{0}B" and from 1E12 "{0}T",
// with one decimal and the same digit grouping as the game's own steps; the
// step starts where the smaller unit would round up to 1,000 (999.95M).
// Everything that calls UI.getShortNumberString follows: the status bar,
// sales cards, costs, TAG's income and loss. TAG writes its cash with a
// function of its own (hud.js, M at most) inside its UI.updateStatusBar, so
// that is wrapped and the cash text set again from 1E9. The letters are
// translated: German and Turkish already use T and B for thousand.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    function big(a) {
        if (typeof a !== "number" || !(Math.abs(a) >= 9.9995E8)) return null;
        if (Math.abs(a) >= 9.9995E11) return "{0}T".localize().format(UI.getLongNumberString(Math.roundToDecimals(a / 1E12, 1)));
        return "{0}B".localize().format(UI.getLongNumberString(Math.roundToDecimals(a / 1E9, 1)));
    }
    // Installed once: perf.js puts its memo around this at mod.allLoaded, and
    // that wrapper does not carry the mark, so a second check would wrap again.
    var shortDone = false;
    function installShort() {
        if (shortDone || typeof UI === "undefined" || typeof UI.getShortNumberString !== "function") return;
        shortDone = true;
        var orig = UI.getShortNumberString;
        var w = function (a) {
            var s = null;
            try { s = big(a); } catch (e) {}
            return s !== null ? s : orig.apply(this, arguments);
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        UI.getShortNumberString = w;
    }
    function installTag() {
        if (typeof tagMod === "undefined" || !tagMod || typeof UI === "undefined" || typeof UI.updateStatusBar !== "function" || UI.updateStatusBar._acBig) return;
        var orig = UI.updateStatusBar;
        var w = function (co) {
            var r = orig.apply(this, arguments);
            try {
                var s = co ? big(co.cash) : null;
                if (s !== null) {
                    var el = document.querySelector("#tagMoney .tm-money-text");
                    if (el && el.textContent !== s) el.textContent = s;
                }
            } catch (e) {}
            return r;
        };
        for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
        w._acBig = true;
        UI.updateStatusBar = w;
    }
    installShort();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        var again = function () { installShort(); installTag(); };
        GDT.on(GDT.eventKeys.mod.allLoaded, again);
        GDT.on(GDT.eventKeys.saves.loaded, again);
        GDT.on(GDT.eventKeys.saves.newGame, again);
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, again);
    }
    if (window.ACM) ACM.bigNumbers = { format: big };
})();


// ─────────────────────────────────────────────────────────────────────────
// TAG STAFF PICKER SINGLE-CLICK
// TAG's "Generate Report" flow with 2+ staff opens UI.showStaffList, where
// clicking a person only opens the stats side menu (tagMod.showStaffSideMenu)
// and the task starts after a second click on the accept button. For
// task-assignment pickers (accept label "Select") the stats detour adds
// nothing the player needs, so the clicked staffer is accepted immediately.
// TAG's Hire Staff dialog uses the same mechanism with accept label "Hire"
// and keeps the two-step flow: hiring costs money and deserves the stats
// review. Unavailable staff fall through to the side menu so its disabled
// button explains why they cannot be picked.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof GDT === "undefined" || !GDT.on || !GDT.eventKeys) return;
    var _patched = false;
    function _apply() {
        if (_patched) return true;
        if (typeof tagMod === "undefined" || !tagMod ||
            typeof tagMod.showStaffSideMenu !== "function") return false;
        _patched = true;
        var original = tagMod.showStaffSideMenu;
        tagMod.showStaffSideMenu = function (modal, staff, opts) {
            try {
                if (opts && typeof opts.acceptCallback === "function" &&
                    opts.acceptLabel === "Select".localize() &&
                    (!opts.staffAvailable || opts.staffAvailable(staff))) {
                    opts.acceptCallback(staff);
                    UI.closeModal();
                    return;
                }
            } catch (e) {}
            return original.apply(this, arguments);
        };
        return true;
    }
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        if (_apply()) return;
        // TAG builds its staff module on DOM-ready; retry until present.
        // Without TAG the interval gives up after ~60s and nothing changes.
        var tries = 0;
        var iv = setInterval(function () {
            if (_apply() || ++tries > 120) clearInterval(iv);
        }, 500);
    });
})();


// ─────────────────────────────────────────────────────────────────────────
// AUTO-SELECT LATEST ENGINE
// The game definition dialog opens with an empty "Pick Engine" slot every
// time. When the dialog opens without an engine chosen, an engine is
// preselected via UI.pickEngineClick, which also updates the button label and
// the Next button state: engineDesign.js defaultEngine (an engine finished
// after the last release, else the engine of the latest game of the same
// size, never a licensed one), or the newest engine without it. The player
// can still open the picker and switch engine.
// Toggle: Settings -> All The Consoles -> "Auto-Select Latest Engine"
// (default on).
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof ACM === "undefined" || typeof ACM.patch !== "function") return;
    if (typeof UI === "undefined" || typeof UI.showGameDefinition !== "function") return;

    function _autoEngineEnabled() {
        try {
            var s = GDT.getDataStore("allconsoles2026");
            return !(s && s.settings && s.settings["auto-latest-engine"] === false);
        } catch (e) { return true; }
    }

    ACM.patch(UI, "showGameDefinition", function (original) {
        var result = original();
        try {
            if (_autoEngineEnabled()) {
                // The modal content mounts asynchronously (simplemodal), so
                // retry briefly until the engine button is in the DOM.
                var tries = 0;
                var iv = setInterval(function () {
                    tries++;
                    try {
                        var g = GameManager.company.currentGame;
                        var engines = GameManager.company.engines;
                        if (!g || g.engine || !engines || !engines.length) {
                            clearInterval(iv);
                            return;
                        }
                        var $btn = $(".simplemodal-data").find(".pickEngineButton");
                        if ($btn.length) {
                            clearInterval(iv);
                            // pickEngineClick starts with Sound.click(); silence
                            // it for the programmatic pick so opening the dialog
                            // does not produce a phantom click sound.
                            var _origClick = null;
                            try {
                                if (typeof Sound !== "undefined" && Sound.click) {
                                    _origClick = Sound.click;
                                    Sound.click = function () {};
                                }
                                // No size: the concept opens before one is picked.
                                var pick = (ACM.engineDesign && ACM.engineDesign.defaultEngine) ? ACM.engineDesign.defaultEngine(GameManager.company, null) : null;
                                UI.pickEngineClick({ engineId: (pick || engines[engines.length - 1]).id });
                            } finally {
                                if (_origClick) Sound.click = _origClick;
                            }
                            // Engine choice affects game cost; refresh the cost
                            // line (pickEngineClick only refreshes Next state).
                            try { UI._updateGameDefinitionCost(); } catch (eC) {}
                        } else if (tries > 20) {
                            clearInterval(iv);
                        }
                    } catch (e2) { clearInterval(iv); }
                }, 100);
            }
        } catch (e) {}
        return result;
    }, "autoLatestEngine");
})();


// ─────────────────────────────────────────────────────────────────────────
// AVAILABLE RESEARCH DEDUPE + RELINK (save-load hygiene)
// The research menu compares items by REFERENCE (t == Research.ResearchTopicItem
// gives the "New Topic" row its topic-picker behavior). A save that comes back
// from load with deserialized COPIES in company.availableResearch instead of
// the canonical Research objects (seen in saves with mixed mod setups)
// renders duplicate "New Topic" rows that behave like plain research items.
// On every load: duplicate ids are collapsed (first occurrence wins) and any
// item whose id matches a canonical Research item is re-linked to that object
// so the menu's reference checks work again. Unknown ids (research from a
// since-removed mod) are kept as-is, only deduped.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof GDT === "undefined" || !GDT.on || !GDT.eventKeys) return;
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        try {
            var company = GameManager.company;
            if (!company) return;
            // Holes in researchCompleted (vanilla pushes the result of a
            // lookup that can be undefined when the item left
            // availableResearch mid-research, e.g. an R&D theft of the
            // technology a staffer was working on) crash the save
            // serializer on .id. Drop them.
            try {
                var rc = company.researchCompleted;
                if (rc && rc.length) {
                    var kept = rc.filter(function (r) { return r != null; });
                    if (kept.length !== rc.length) {
                        rc.length = 0;
                        for (var ri = 0; ri < kept.length; ri++) rc.push(kept[ri]);
                    }
                }
            } catch (eRC) {}
            if (!company.availableResearch || !company.availableResearch.length) return;

            var canonical = {};
            try {
                var all = (typeof Research !== "undefined" && Research.getAllItems) ? Research.getAllItems() : [];
                for (var i = 0; i < all.length; i++) {
                    if (all[i] && all[i].id != null) canonical[all[i].id] = all[i];
                }
            } catch (eA) {}
            try {
                // BasicItems are not part of getAllItems; add them explicitly
                if (Research.ResearchTopicItem) canonical[Research.ResearchTopicItem.id] = Research.ResearchTopicItem;
                if (Research.CustomEngine) canonical[Research.CustomEngine.id] = Research.CustomEngine;
            } catch (eB) {}

            var seen = {};
            var cleaned = [];
            for (var j = 0; j < company.availableResearch.length; j++) {
                var item = company.availableResearch[j];
                if (!item) continue;
                if (item.id != null) {
                    if (seen[item.id]) continue;
                    seen[item.id] = true;
                    if (canonical[item.id]) item = canonical[item.id];
                }
                cleaned.push(item);
            }
            // Mutate in place so cached references to the array stay valid
            company.availableResearch.length = 0;
            for (var m = 0; m < cleaned.length; m++) company.availableResearch.push(cleaned[m]);
        } catch (e) {}
    });
})();

// ─────────────────────────────────────────────────────────────────────────
// COMPANY PLATFORM ARRAYS: DEDUPE + RELINK + CATCH-UP (save-load hygiene)
// Same class of problem as the research dedupe above, on
// company.licencedPlatforms / availablePlatforms (seen in a save: two PC
// entries and doubled release news in a save that had the mod enabled
// mid-run with a mixed mod history).
//   1. RELINK: entries whose id (name as fallback) matches a registry
//      platform are replaced with the canonical object; deserialized ghost
//      copies otherwise shadow the registry entry. Player-built custom
//      consoles are fully serialized by design and are kept as-is.
//   2. DEDUPE: duplicate entries collapse (first occurrence wins).
//   3. CATCH-UP: platforms whose release week already passed while the mod
//      was not active (mod enabled mid-run) never enter the market, because
//      vanilla's weekly check fires on week EQUALITY only. Missing,
//      non-retired, already-published registry platforms are added
//      silently (no notification). Runs after the platform-set filter
//      (saves.loading precedes saves.loaded), so a filtered pool stays
//      filtered.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    if (typeof GDT === "undefined" || !GDT.on || !GDT.eventKeys) return;
    // includeCurrent: also add platforms published in the current week.
    // purgeUnlisted: drop non-custom entries that are not in the (filtered)
    // registry. Both are used from the new-game path, where week 0's release
    // loop has already run (inside vanilla's _setupNewGame, before the name
    // form) against the full roster and the pre-form platform dates: a
    // restricted platform set otherwise keeps every week-0 platform of the
    // full roster in the company arrays until the next load.
    var catchUp = function (includeCurrent, purgeUnlisted) {
        try {
            var company = GameManager.company;
            if (!company || !company.licencedPlatforms || !company.availablePlatforms) return;
            var registry = (typeof Platforms !== "undefined" && Platforms.allPlatforms) ? Platforms.allPlatforms : [];
            var byId = {}, byName = {};
            for (var i = 0; i < registry.length; i++) {
                var rp = registry[i];
                if (!rp) continue;
                if (rp.id != null && !byId[rp.id]) byId[rp.id] = rp;
                if (rp.name && !byName[rp.name]) byName[rp.name] = rp;
            }
            var have = {};
            var fix = function (arr) {
                if (!arr) return;
                var cleaned = [];
                for (var j = 0; j < arr.length; j++) {
                    var p = arr[j];
                    if (!p) continue;
                    // A friend's console (mpDeals.js) is in no registry and
                    // may share a name with a real platform.
                    var own = p.isCustom || p.acPeerOwner;
                    if (purgeUnlisted && !own && !(p.id != null && byId[p.id])) continue;
                    var canon = null;
                    if (p.id != null && byId[p.id]) canon = byId[p.id];
                    else if (p.name && byName[p.name] && !own) canon = byName[p.name];
                    if (canon) p = canon;
                    var key = (p.id != null) ? ("i:" + p.id) : ("n:" + p.name);
                    if (have[key]) continue;
                    have[key] = true;
                    cleaned.push(p);
                }
                arr.length = 0;
                for (var m = 0; m < cleaned.length; m++) arr.push(cleaned[m]);
            };
            // have{} is shared across both arrays: a platform present in one
            // must not also sit in the other.
            fix(company.licencedPlatforms);
            fix(company.availablePlatforms);

            var wk = Math.floor(company.currentWeek || 0);
            for (var k = 0; k < registry.length; k++) {
                var g = registry[k];
                if (!g || g.id == null) continue;
                var kk = "i:" + g.id;
                if (have[kk]) continue;
                var pub = -1;
                try { pub = Platforms.getPublishDate(g); } catch (e1) { continue; }
                // Strictly past weeks only: the current week's release still
                // belongs to vanilla's own check (with its notification).
                // The new-game call includes the current week (0), whose
                // check has already run. Negative weeks are legitimate: in a
                // save without the prologue flag the "0/1/1" platforms
                // resolve to week -48 ("released before the start") and were
                // skipped here when the mod was enabled mid-run (audit
                // 2026-09-07: Atari 2600 never added).
                if (!(pub < wk || (includeCurrent && pub <= wk))) continue;
                try {
                    var ret = General.getWeekFromDateString(g.platformRetireDate);
                    if (ret <= wk) continue;
                } catch (e2) {}
                if (g.licencePrize === 0) company.licencedPlatforms.push(g);
                else company.availablePlatforms.push(g);
                have[kk] = true;
            }
        } catch (e) {}
    };
    GDT.on(GDT.eventKeys.saves.loaded, function () { catchUp(false); });
    // Exposed for the closeNewGameView patch (platform set), see there.
    window.ACM = window.ACM || {};
    window.ACM.catchUpPlatformArrays = catchUp;
})();

// ── VANILLA BUG FIXES ──────────────────────────────────────────────────────
// Three small vanilla defects patched at the call level. Each fix keeps
// vanilla's behavior on every normal path and only covers the broken branch.

// FIX 1: expansion packs whose parent MMO is already off the market.
// Sales.processSales merges a released expansion pack's revenue into
// getGameById(pack.sequelTo) without checking soldOut on the parent, then
// stamps the pack soldOut. getGamesToSell filters !soldOut, so a pack that
// finishes development after the parent was taken off the market merges its
// full value into a game the sales loop never processes again: the pack
// earns nothing, silently. Vanilla has a sanctioned fallback for a MISSING
// parent (isExtensionPack = false, the pack then sells as a standalone
// game); the same fallback is extended to dead parents here, before
// vanilla's merge loop runs.
(function () {
    if (typeof Sales === "undefined" || typeof Sales.processSales !== "function") return;
    var origProcessSales = Sales.processSales;
    Sales.processSales = function (company) {
        try {
            if (company && company.gameLog && typeof company.getGameById === "function") {
                for (var i = 0; i < company.gameLog.length; i++) {
                    var g = company.gameLog[i];
                    if (!g || g.soldOut || !g.flags || g.flags.isExtensionPack !== true || !g.sequelTo) continue;
                    var parentGame = company.getGameById(g.sequelTo);
                    if (parentGame && parentGame.soldOut) {
                        g.flags.isExtensionPack = false;
                        g.flags.acOrphanedPack = true;
                    }
                }
            }
        } catch (e) {}
        return origProcessSales.apply(this, arguments);
    };
})();

// FIX 2: custom consoles never announce going off the market. Vanilla's
// Sales.sellConsole builds the "{0} is now off the market..." string in its
// end-of-sales branch but never assigns or pushes it (the game variant of
// the same code wraps the identical string in a SalesReports Notification).
// The console branch also never sets soldOut for a natural sellout (only
// the saleCancelled path does), so the off-market condition is recomputed
// here: total target cash reached, or soldOut set. A stamp on the console
// object (custom consoles serialize fully) keeps the notice one-time.
(function () {
    if (typeof Sales === "undefined" || typeof Sales.sellConsole !== "function") return;
    var origSellConsole = Sales.sellConsole;
    Sales.sellConsole = function (company, cons) {
        var result = origSellConsole.apply(this, arguments);
        try {
            if (cons && !cons._acOffMarketNotified && company && company.notifications) {
                var targetCash = Math.floor(1E6 * cons.unitsSold * Sales.consoleUnitPrice);
                if (cons.soldOut || targetCash <= cons.currentSalesCash) {
                    cons._acOffMarketNotified = true;
                    var text = "{0} is now off the market. It sold {1} units generating {2} in sales.".localize()
                        .format(cons.name,
                                UI.getLongNumberString(cons.currentUnitsSold || 0),
                                UI.getLongNumberString(cons.currentSalesCash || 0));
                    var n = new Notification({
                        header: "Console off the market.".localize("heading"),
                        text: text,
                        type: NotificationType.SalesReports
                    });
                    n._acDescApplied = true;
                    n._acImgStamped = true;
                    company.notifications.push(n);
                }
            }
        } catch (e) {}
        return result;
    };
})();

// FIX 3: multi-platform genre comments name the wrong platform. Vanilla's
// min/max scan over platform genre weightings updates the tracked INDEX but
// never the compared VALUE (A<z&&(B=r) without z=A, mirrored in the praise
// branch with A>z), so with 3+ platforms the review names the last platform
// below/above platforms[0] instead of the actual worst/best one. The scan
// itself cannot be reached from outside, so the sampled review text is
// corrected after the fact: recompute the true argmin/argmax and swap the
// platform name if a review carries the message with a different one.
(function () {
    if (typeof Reviews === "undefined" || typeof ACM === "undefined" || !ACM.patch) return;
    ACM.patch(Reviews, "rateGame", function (original, d) {
        var reviews = original(d);
        try {
            var g = d && d.currentGame;
            if (!g || !g.genre || !g.platforms || g.platforms.length < 3 ||
                !reviews || !reviews.length ||
                typeof Platforms === "undefined" ||
                typeof Platforms.getNormGenreWeighting !== "function") return reviews;

            var v = g.genre.name;
            if (g.secondGenre) v += "-" + g.secondGenre.name;
            var negT = "{0} games don't work well on {1}.".localize();
            var posT = "{0} games work well on {1}.".localize();

            var minIdx = 0, maxIdx = 0, minW = null, maxW = null;
            for (var r = 0; r < g.platforms.length; r++) {
                var w = Platforms.getNormGenreWeighting(g.platforms[r].genreWeightings, g.genre, g.secondGenre);
                if (minW === null || w < minW) { minW = w; minIdx = r; }
                if (maxW === null || w > maxW) { maxW = w; maxIdx = r; }
            }

            for (var i = 0; i < reviews.length; i++) {
                var msg = reviews[i].message;
                if (!msg) continue;
                for (var p = 0; p < g.platforms.length; p++) {
                    var pname = g.platforms[p].name;
                    if (p !== minIdx && msg === negT.format(v, pname)) {
                        reviews[i].message = negT.format(v, g.platforms[minIdx].name);
                        break;
                    }
                    if (p !== maxIdx && msg === posT.format(v, pname)) {
                        reviews[i].message = posT.format(v, g.platforms[maxIdx].name);
                        break;
                    }
                }
            }
        } catch (e) {}
        return reviews;
    }, "genrePlatformNameFix");
})();

// FIX 6: custom-console maintenance sums 4 weeks where the formula assumes
// 5. Vanilla's closure-local recent-sales helper loops
// d = len-1; d > Math.max(len-5, 0); d-- which excludes index len-5, so
// only 4 weeks feed the maintenance formula (and the first sales week sums
// nothing at all, always rolling the 5-point floor). Maintenance workload
// lands 4-26% below design depending on curve and quality (Monte Carlo,
// 2026-08-07); typical consoles ~10%. The helper cannot be reached from
// outside, so the whole function is replaced verbatim with the window
// bound corrected to >=.
(function () {
    if (typeof Sales === "undefined" || typeof Sales.generateMaintenancePoints !== "function") return;
    function recentUnits(cons) {
        var len = cons.salesCashLog.length, sum = 0;
        for (var d = len - 1; d >= Math.max(len - 5, 0); d--) sum += cons.salesCashLog[d];
        return Math.floor(sum / Sales.consoleUnitPrice);
    }
    Sales.generateMaintenancePoints = function (company, cons) {
        if (void 0 === cons.maintenancePoints) {
            cons.repairPoints = 0;
            cons.maintenancePoints = 0;
            cons.maintenanceLog = [];
        }
        var totalUnits = 1E6 * cons.unitsSold;
        var raw = Math.min(32.5 * recentUnits(cons) / totalUnits * 10, 45);
        var qF = typeof cons.qF === "number" ? cons.qF : 0.5;
        var pts = Math.max(5, Math.floor(raw - raw * (0.4 * company.getRandom() + 0.6 * qF)));
        cons.maintenancePoints += pts;
        cons.maintenanceLog.push(cons.maintenancePoints);
        UI.updateMaintenanceCard(cons);
    };
})();

// FIX 7: the Grid income and the Grid "strongest platform" bonus assume the
// PC is on the market. Sales.applyGridSales (monthly once the Grid story has
// set company.flags.grid) and Platforms.isStrongestPlatform (custom-console
// market size while the Grid is active) both start from
// getMarketSizeForWeek(onMarket.first(PC)), and first() returns null when
// the PC is not in the pool: the Underdog set (and the Dedicated Gaming set
// until 7.1.3) and a Custom set without the PC remove it, and such a save froze on "Cannot
// read property 'isCustom' of null" every month after the player built a
// console (4.1.0). Both functions are replaced
// with the same arithmetic over the platforms that are present: the PC when
// it is on the market plus every custom console. The Grid pays on the
// strongest of those and pays nothing when there is none.
(function () {
    if (typeof Sales === "undefined" || typeof Platforms === "undefined") return;
    function gridCandidates(company, week) {
        var onMarket = Platforms.getPlatformsOnMarket(company) || [];
        var out = [];
        for (var i = 0; i < onMarket.length; i++) {
            var p = onMarket[i];
            if (p && (p.id === "PC" || p.isCustom)) {
                out.push({ p: p, size: Platforms.getMarketSizeForWeek(p, week, company, true) });
            }
        }
        return out;
    }
    if (typeof Platforms.isStrongestPlatform === "function") {
        Platforms.isStrongestPlatform = function (a, week, company) {
            var cands = gridCandidates(company, week);
            if (!cands.length) return false;
            var best = 0;
            for (var i = 0; i < cands.length; i++) best = Math.max(best, cands[i].size);
            return Platforms.getMarketSizeForWeek(a, week, company, true) === best;
        };
    }
    if (typeof Sales.applyGridSales === "function") {
        Sales.applyGridSales = function (company) {
            if (!company || !company.flags || !company.flags.grid) return;
            var cands = gridCandidates(company, company.currentWeek);
            var best = null;
            // Strict comparison keeps vanilla's tie order: the PC (first in
            // the on-market list) wins over an equal custom console.
            for (var i = 0; i < cands.length; i++) if (!best || cands[i].size > best.size) best = cands[i];
            if (!best) return;
            company.adjustCash(Platforms.getTotalMarketSizePercent(best.p, GameManager.company) / 100 * 2E6, "Grid income".localize("heading"));
        };
    }
})();

// FIX 8: a training or research popup without a selected staff member.
// Vanilla opens both menus for GameManager.uiSettings.selectedChar. A
// "{Training}" or "{Research}" popup that outlives its staffer (fired, or
// shown again from a save's activeNotifications, where the selection is not
// stored) opens with nobody: the training list calls getLevel() on null in
// a specialization's canSee inside Training.getAvailableTraining (player
// error 2026-10-11, 6.1.0, three times in one second), and starting research
// throws "no worker selected for research". The popup is dropped the way the
// menu's own close drops it (out of activeNotifications, the callback, then
// resume), so the notification queue moves on. Installed again at
// mod.allLoaded in case another mod replaces the menus after this file.
(function () {
    var wrap = function (name) {
        if (typeof UI === "undefined" || typeof UI[name] !== "function" || UI[name]._acStaffGuard) return;
        var orig = UI[name];
        var guarded = function (notification, callback) {
            var staffer = null;
            try {
                var sel = GameManager.uiSettings ? GameManager.uiSettings.selectedChar : undefined;
                staffer = GameManager.company.staff.first(function (s) { return s.id === sel; });
            } catch (e) {}
            if (staffer) return orig.apply(this, arguments);
            try {
                var act = GameManager.company.activeNotifications;
                var i = act.indexOf(notification);
                if (i !== -1) act.splice(i, 1);
            } catch (e1) {}
            try { if (typeof callback === "function") callback(); } catch (e2) {}
            try { GameManager.resume(true); } catch (e3) {}
        };
        guarded._acStaffGuard = true;
        UI[name] = guarded;
    };
    var install = function () { wrap("showTrainingMenu"); wrap("showResearchMenu"); };
    install();
    try { GDT.on(GDT.eventKeys.mod.allLoaded, install); } catch (e) {}
})();

// FIX 9: Game History with a game whose topic or genre is gone. Vanilla's
// UI._getElementForGameDetail prints topic.name and genre.name unguarded, and
// Game.load leaves the field null when the saved id no longer exists (a topic
// from a mod that was removed), so the history dialog failed to open for the
// whole save (player error 2026-10-11, 6.0.1: "Cannot read property 'name' of
// null"; since 2026-10-17 a missing topic gets a stand-in at Game.load, the
// genre still does not). While one game is rendered, a missing topic or genre is shown as
// "?" and empty platform slots are left out; the game itself is restored
// right after, so nothing changes in the save. TAG builds its rows and
// detail panel through tagMod.setupListDisplay, also when a row is clicked
// later, so its two builders get the same guard.
// A game left with no platform at all (its only platform was removed from
// the mod or came from a mod no longer installed; _acPurgeNullPlatforms
// drops the undefined entry on load) still failed: vanilla reads the picture
// from platforms[0] ("Cannot read property 'iconUri' of undefined",
// codeNw.js getPlatformImage, player error 2026-10-12 on 6.1.0). Such a game
// is drawn with a "?" platform and the mod's disc icon.
(function () {
    var MISSING_TOPIC = { id: "acMissingTopic", name: "?" };
    var MISSING_GENRE = { id: "acMissingGenre", name: "?" };
    var missingPlatform = function () {
        var base = typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "";
        return { id: "acMissingPlatform", name: "?", iconUri: base + "images/icons/disc.png" };
    };
    // TAG builds other lists through setupListDisplay too, among them Find
    // Publishing Deal: a contract for "Any Topic" or "Any Genre" has no topic
    // or genre by design, and the placeholder made TAG print "[object Object]"
    // and mark the deal as unavailable (6.2.0). Only
    // games get placeholders: they have a title and a release week (Game
    // instances and the acquired-IP stand-ins); contracts carry a name and
    // type "gameContract".
    var isGame = function (o) {
        return !!o && typeof o === "object" && o.type !== "gameContract" &&
            o.title != null && ("releaseWeek" in o || !!o.reviews);
    };
    var withPlaceholders = function (game, fn) {
        if (!isGame(game)) return fn();
        var topic = game.topic, genre = game.genre, plats = game.platforms;
        var patched = false;
        try {
            if (!topic) { game.topic = MISSING_TOPIC; patched = true; }
            if (!genre) { game.genre = MISSING_GENRE; patched = true; }
            var clean = (plats && plats.length) ? plats.filter(function (p) { return !!p; }) : [];
            if (!clean.length) clean = [missingPlatform()];
            if (!plats || clean.length !== plats.length || clean[0] !== plats[0]) { game.platforms = clean; patched = true; }
        } catch (e) {}
        if (!patched) return fn();
        try { return fn(); }
        finally {
            try {
                if (game.topic === MISSING_TOPIC) game.topic = topic;
                if (game.genre === MISSING_GENRE) game.genre = genre;
                game.platforms = plats;
            } catch (e2) {}
        }
    };
    if (typeof UI !== "undefined" && typeof ACM !== "undefined" && ACM.patch) {
        ACM.patch(UI, "_getElementForGameDetail", function (original, game, b) {
            return withPlaceholders(game, function () { return original(game, b); });
        }, "gameDetailNullGuard");
    }
    var guardBuilder = function (builder) {
        if (typeof builder !== "function") return builder;
        return function (game) {
            var self = this, args = arguments;
            return withPlaceholders(game, function () { return builder.apply(self, args); });
        };
    };
    // Wrapped once per session (a second wrap over another mod's wrapper can
    // close a loop, see ACM.loopGuard in main.js).
    var tagWrapped = false;
    var wrapTag = function () {
        if (tagWrapped || typeof tagMod === "undefined" || !tagMod || typeof tagMod.setupListDisplay !== "function" ||
            tagMod.setupListDisplay._acNullGuard) return;
        tagWrapped = true;
        var orig = tagMod.setupListDisplay;
        if (ACM.noteLoopBase) ACM.noteLoopBase("tagMod.setupListDisplay", orig);
        var call = ACM.loopGuard("tagMod.setupListDisplay", "code_after.js list guard");
        var guarded = function (listEl, contentEl, items, contentBuilder, listItemBuilder) {
            var args = Array.prototype.slice.call(arguments);
            args[3] = guardBuilder(contentBuilder);
            args[4] = guardBuilder(listItemBuilder);
            return call(guarded, orig, tagMod.setupListDisplay, this, args);
        };
        guarded._acNullGuard = true;
        tagMod.setupListDisplay = guarded;
    };
    try { GDT.on(GDT.eventKeys.mod.allLoaded, wrapTag); } catch (e) {}
    (window.ACM = window.ACM || {}).withGamePlaceholders = withPlaceholders;

    // TAG's genre list (2026-12-24): after the game builds the list, TAG
    // counts the released games per genre with game.genre.id and names the
    // last game's genre, so one game without a genre (made with another
    // mod's genre that is gone) broke the list every time it opened ("Cannot
    // read property 'id' of undefined", newgame.js, 7.2.3, two players, 18
    // times). While the list is built such games carry the "?" genre; the
    // games are put back right after.
    var withLogGenres = function (fn) {
        var log = (typeof GameManager !== "undefined" && GameManager.company && GameManager.company.gameLog) || [], put = [];
        for (var i = 0; i < log.length; i++) {
            if (log[i] && !log[i].genre) { put.push([log[i], log[i].genre]); log[i].genre = MISSING_GENRE; }
        }
        try { return fn(); }
        finally { for (var j = 0; j < put.length; j++) if (put[j][0].genre === MISSING_GENRE) put[j][0].genre = put[j][1]; }
    };
    if (typeof UI !== "undefined" && ACM.noteLoopBase) {
        ACM.noteLoopBase("UI.pickGenreClick", UI.pickGenreClick);
        ACM.noteLoopBase("UI.pickSecondGenreClick", UI.pickSecondGenreClick);
    }
    var genreGuards = {};
    var wrapGenreList = function () {
        if (typeof tagMod === "undefined" || typeof UI === "undefined") return;
        ["pickGenreClick", "pickSecondGenreClick"].forEach(function (name) {
            var orig = UI[name];
            if (typeof orig !== "function" || orig._acGenreGuard || genreGuards[name] >= 2) return;
            // Again once a save is loaded, in case TAG patched after allLoaded.
            genreGuards[name] = (genreGuards[name] || 0) + 1;
            var call = ACM.loopGuard("UI." + name, "code_after.js genre list");
            var w = function () {
                var self = this, args = arguments;
                return withLogGenres(function () { return call(w, orig, UI[name], self, args); });
            };
            w._acGenreGuard = true;
            UI[name] = w;
        });
    };
    try {
        GDT.on(GDT.eventKeys.mod.allLoaded, wrapGenreList);
        GDT.on(GDT.eventKeys.saves.loaded, wrapGenreList);
        GDT.on(GDT.eventKeys.saves.newGame, wrapGenreList);
    } catch (e) {}
})();

// FIX 4: the medium score cap points the wrong way. Vanilla's score-cap
// closure caps medium games at 9 while fans <= 100K, i.e. exactly when
// medium is the right size for the company, and lifts the cap forever once
// the company has outgrown it. The small rule next to it caps the size the
// company has OUTGROWN (office level >= 2), and vanilla's own constants
// (MediumTargetFans = 1E5, large-game research unlocking at 140K fans) mark
// 100K as the point where medium stops being the flagship size. The
// comparison is flipped here: cap 9 once fans >= 100K, uncapped below.
// The cap closure cannot be reached from outside, but company.fans is its
// only input that rateGame does not read anywhere else (verified against
// the source), so fans is faked across the threshold for the duration of
// the call and restored in a finally.
(function () {
    if (typeof Reviews === "undefined" || typeof ACM === "undefined" || !ACM.patch) return;
    ACM.patch(Reviews, "rateGame", function (original, d) {
        var g = d && d.currentGame;
        var faked = false, realFans = 0;
        if (g && g.gameSize === "medium" && d && typeof d.fans === "number") {
            realFans = d.fans;
            d.fans = realFans < 1E5 ? 1E5 + 1 : 0;
            faked = true;
        }
        try {
            return original(d);
        } finally {
            if (faked) d.fans = realFans;
        }
    }, "mediumCapFlip");
})();

// FIX 5: the severe-bugs deduction in the low-score rescue can never fire.
// The rescue path (score <= ~5.2 but the team objectively performed)
// computes a rescue score r with tiered bug deductions: intended -0.5 for
// A < 0.9 and -1 for A <= 0.6, where A = 1 - 0.8*clamp(100*bugs/(tech+
// design),0,100)/100 (the review-message code has the same tiers in the
// correct order, which confirms the intent). The deduction is chained
// backwards: 0.9>A?r-=0.5:0.6>=A&&(r-=1) puts the -1 tier in an else
// branch only reachable when A >= 0.9, so the worst-bugged games get the
// mild -0.5 and rescue too easily. The rescue is detectable after the
// fact: vanilla stamps g.flags.scoreWithoutBrackets (the pre-rescue score)
// exactly when the rescue replaced the score, assigns g.score = r * cap/10
// inside rateGame, and rescued scores (r capped at 7.7) can never reach
// any of the later score rewrites (all gated on z > 8.5). A is recomputed
// from persisted game data, the missing extra -0.5 is applied, and the
// score falls back to the un-rescued value when the corrected r no longer
// beats it. Reviews stay frozen (same caveat as techMatch/niche deltas).
(function () {
    if (typeof Reviews === "undefined" || typeof ACM === "undefined" || !ACM.patch) return;

    // Replica of vanilla's closure-local score-cap fn, with the FIX 4
    // flipped medium rule so both patches agree. Only needed to convert
    // between r (pre-cap) and g.score (post-cap).
    function _replicaScoreCap(co, g) {
        try {
            if (g.gameSize === "small" && co.currentLevel >= 2) return 9;
            if (g.gameSize === "medium") return co.fans >= 1E5 ? 9 : 10;
            var tl = g.flags ? g.flags.techLevel : undefined;
            if (typeof tl !== "number" || !isFinite(tl)) return 10;
            function clamp3(x) { return Math.min(3, Math.max(0, x)); }
            if (g.gameSize === "large") return 10 - clamp3(3 - tl);
            if (g.gameSize === "aaa") {
                var experts = 0;
                try {
                    var missions = Missions.getAllMissions();
                    for (var mi = 0; mi < missions.length; mi++) {
                        var mission = missions[mi];
                        if ("dev" !== mission.missionType) continue;
                        if (0.9 > Missions.getGenreWeighting(mission, g)) continue;
                        if (!g.flags.featureResponsibility ||
                            !g.flags.featureResponsibility.hasOwnProperty(mission.id)) continue;
                        var sid = g.flags.featureResponsibility[mission.id];
                        for (var si = 0; si < co.staff.length; si++) {
                            if (co.staff[si].id === sid && co.staff[si].flags.expert === mission.id) {
                                experts++;
                                break;
                            }
                        }
                    }
                } catch (eIn) {}
                return 10 - (clamp3(5 - tl) + 0.6 * clamp3(3 - experts));
            }
        } catch (e) {}
        return 10;
    }
    // reviewInsights.js reads the same cap when it explains a score.
    ACM.replicaScoreCap = _replicaScoreCap;

    ACM.patch(Reviews, "rateGame", function (original, d) {
        var reviews = original(d);
        try {
            var g = d && d.currentGame;
            if (!g || !g.flags || g.flags.scoreWithoutBrackets === undefined) return reviews;
            if (g.flags.acBracketsFixApplied !== undefined) return reviews;
            if (!(g.bugs > 0)) return reviews;
            var td = (g.technologyPoints || 0) + (g.designPoints || 0);
            if (!(td > 0)) return reviews;
            // Vanilla's bug-quality measure, recomputed exactly.
            var bugRatio = Math.min(100, Math.max(0, 100 / td * g.bugs)) / 100;
            var A = 1 - 0.8 * bugRatio;
            if (A > 0.6) return reviews;

            var u = _replicaScoreCap(d, g) / 10;
            if (!isFinite(u) || u <= 0 || u > 1) u = 1;
            // Strip deltas other ACM patches already added to g.score (they
            // run inside this wrapper), correct in vanilla space, re-add.
            // The design fit (engineDesignFit.js) clears its flag before each
            // rating, so it is here only when its patch ran inside this one.
            var fit = g.flags.acFit && typeof g.flags.acFit.d === "number" ? g.flags.acFit.d : 0;
            var extras = ((g.flags.techMatchDelta || 0)) + ((g.flags.lessCompetitionBoost || 0)) + fit;
            var r = (g.score - extras) / u;
            var zPre = g.flags.scoreWithoutBrackets;
            var rFixed = Math.max(zPre, r - 0.5);
            if (rFixed < r) {
                g.flags.acBracketsFixApplied = r - rFixed;
                // Corrected r no longer beats the raw score: the rescue
                // would not have fired at all.
                if (rFixed === zPre) delete g.flags.scoreWithoutBrackets;
                g.score = Math.max(1, rFixed * u + extras);
            }
        } catch (e) {}
        return reviews;
    }, "bracketsBugPenaltyFix");
})();
