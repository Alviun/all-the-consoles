// ******************************************************************************************
// FILE: port.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
//
// Game Porting feature. Player picks a released game from Game History, opens
// the Port Workshop dialog, picks a target platform, allocates budget across
// three sliders, drags staff onto three randomised tasks, and the port runs
// in the background. Port execution uses vanilla's Training mechanism with
// isSkillTraining: false — the same pattern as Training.crashLicensingProject
// in events.js — so the green progress bar over the staff's head comes for
// free from vanilla.
//
// Entry point: "Port Game..." item in the office context menu (injected via
// GDT.eventKeys.ui.contextMenuShowing). Source picker: UI.showGameHistory()
// with getPossibleGamesForSequel patched to return port-eligible list when
// company.flags.portActive is set.
//
// Spec: docs/superpowers/specs/2026-05-17-game-porting-design.md

(function () {

    // Inject CSS the same way helpGuide.js / marketShare.js do.
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/port.css";
        document.head.appendChild(link);
    })();

    // ── Helpers ─────────────────────────────────────────────────────────

    // Vanilla stores the current week on company.currentWeek (and GameManager
    // mirrors it as GameManager.currentWeek). GameManager.gameTime does not
    // have a .week property. Earlier code mistakenly used gameTime.week which
    // resolved to undefined -> 0, making every game look 0 weeks old and
    // breaking port eligibility entirely.
    function _currentWeek() {
        if (GameManager && typeof GameManager.currentWeek === "number") return Math.floor(GameManager.currentWeek);
        if (GameManager && GameManager.company && typeof GameManager.company.currentWeek === "number") return Math.floor(GameManager.company.currentWeek);
        return 0;
    }

    // Returns array of platforms that sourceGame can be ported to.
    // A target is valid if:
    //   - Platform is active (!soldOut AND currentWeek >= weekFromDateString(published))
    //   - sourceGame is not already on this platform
    //   - No existing port of this game already targets this platform
    function _getPortableTargetPlatforms(sourceGame) {
        if (!sourceGame || !sourceGame.platforms || !Platforms.allPlatforms) return [];
        var company = GameManager.company;
        var currentWeek = _currentWeek();
        var sourcePlatformIds = {};
        for (var i = 0; i < sourceGame.platforms.length; i++) {
            sourcePlatformIds[sourceGame.platforms[i].id] = true;
        }
        // Existing port targets for this source game — from completed
        // ports in gameLog AND in-progress ports in activePorts.
        var existingPortTargets = {};
        if (company && company.gameLog) {
            for (var j = 0; j < company.gameLog.length; j++) {
                var g = company.gameLog[j];
                if (g.flags && g.flags.portOf === sourceGame.id && g.platforms && g.platforms[0]) {
                    existingPortTargets[g.platforms[0].id] = true;
                }
            }
        }
        if (company && company.flags && company.flags.activePorts) {
            for (var ap = 0; ap < company.flags.activePorts.length; ap++) {
                var apEntry = company.flags.activePorts[ap];
                if (apEntry && apEntry.sourceGameId === sourceGame.id && apEntry.targetPlatformId) {
                    existingPortTargets[apEntry.targetPlatformId] = true;
                }
            }
        }
        // Combined candidates: vanilla Platforms.allPlatforms + the player's
        // custom consoles. Custom consoles live in company.licencedPlatforms
        // with isCustom: true and are NEVER pushed to Platforms.allPlatforms
        // (vanilla createConsole only does licencedPlatforms.push), so a loop
        // over allPlatforms alone misses them. saleCancelled custom consoles
        // (superseded by a newer custom console) are excluded since they no
        // longer sell.
        var candidates = (Platforms.allPlatforms || []).slice();
        if (company && company.licencedPlatforms) {
            for (var lpi = 0; lpi < company.licencedPlatforms.length; lpi++) {
                var lp = company.licencedPlatforms[lpi];
                if (lp && lp.isCustom && !lp.saleCancelled && candidates.indexOf(lp) === -1) {
                    candidates.push(lp);
                }
            }
        }
        var result = [];
        for (var k = 0; k < candidates.length; k++) {
            var p = candidates[k];
            if (!p || !p.id) continue;
            // Touch/VR gating (platformGates.js): a category whose research
            // is missing cannot be ported to. Publisher contracts bypass
            // the gate, but ports are player-initiated work.
            try {
                if (window.ACM && typeof ACM.getPlatformGate === "function" &&
                    ACM.getPlatformGate(p, company)) continue;
            } catch (eGate) {}
            // The port inherits the source game's size, so a platform that
            // cannot run that size (vanilla's own rule plus the mod's
            // _mediumMaxConsoles) is no target (audit 2026-09-07: a Large
            // game could pick the PSP).
            try {
                if (sourceGame.gameSize && typeof Platforms.doesPlatformSupportGameSize === "function" &&
                    !Platforms.doesPlatformSupportGameSize(p, sourceGame.gameSize)) continue;
            } catch (eSize) {}
            // `soldOut` alone is not enough — it tracks the player's licence
            // state, not whether the platform is currently selling. Vanilla
            // also has retired platforms whose `platformRetireDate` has
            // passed but `soldOut` was never set. Filter both:
            //   1. Released (currentWeek >= published)
            //   2. Not yet retired (currentWeek < platformRetireDate)
            //   3. Not marked soldOut by some other path
            if (p.soldOut) continue;
            // Must have already released. PC has no `published` so falls
            // through (always active).
            if (p.published) {
                try {
                    var publishedWeek = General.getWeekFromDateString(p.published);
                    if (currentWeek < publishedWeek) continue;
                } catch (e) { continue; }
            }
            // Must not yet have retired. "260/12/4" is the never-retire
            // sentinel for PC + perma-platforms (see CLAUDE.md "Never-retire
            // sentinel"). If platformRetireDate is missing or set to the
            // sentinel, treat as always-active.
            if (p.platformRetireDate && p.platformRetireDate !== "260/12/4") {
                try {
                    var retireWeek = General.getWeekFromDateString(p.platformRetireDate);
                    if (currentWeek >= retireWeek) continue;
                } catch (e) { /* unparseable date — fall through, don't filter */ }
            }
            if (sourcePlatformIds[p.id]) continue;
            if (existingPortTargets[p.id]) continue;
            result.push(p);
        }
        // Sort by current market share descending (best targets first)
        result.sort(function (a, b) {
            var aUnits = a.unitsSold || 0;
            var bUnits = b.unitsSold || 0;
            return bUnits - aUnits;
        });
        return result;
    }

    // Returns array of games from company.gameLog that the player can port.
    // A game is port-eligible if:
    //   - Released (in gameLog implies released)
    //   - Not an expansion pack (.flags.isExtensionPack)
    //   - Not a port itself (.flags.portOf)
    //   - Not an MMO (MMOs have their own maintenance lifecycle that does not
    //     translate cleanly to a separate per-platform port entry)
    //   - Released at least 4 weeks ago
    //   - At least one valid target platform exists
    function _getPossibleGamesForPort() {
        var company = GameManager.company;
        if (!company || !company.gameLog) return [];
        var currentWeek = _currentWeek();
        var result = [];
        for (var i = 0; i < company.gameLog.length; i++) {
            var g = company.gameLog[i];
            if (!g) continue;
            if (g.flags && g.flags.isExtensionPack) continue;
            if (g.flags && g.flags.portOf) continue;
            if (g.flags && g.flags.mmo) continue;
            if (typeof g.releaseWeek !== "number") continue;
            if (currentWeek - g.releaseWeek < 4) continue;
            if (_getPortableTargetPlatforms(g).length === 0) continue;
            result.push(g);
        }
        return result;
    }

    // ── Task pool: 8 task types, draw 3 per port ─────────────────────────
    var _TASK_POOL = [
        { id: "engineOpt",  name: "Engine Optimization",    primary: "T", secondary: "S", baseWeeks: 5 },
        { id: "uiAdapt",    name: "UI Adaptation",          primary: "D", secondary: "T", baseWeeks: 6 },
        { id: "compatRes",  name: "Compatibility Research", primary: "R", secondary: null, baseWeeks: 4 },
        { id: "assetConv",  name: "Asset Conversion",       primary: "D", secondary: "S", baseWeeks: 5 },
        { id: "perfTune",   name: "Performance Tuning",     primary: "T", secondary: "S", baseWeeks: 5 },
        { id: "localize",   name: "Localization",           primary: "D", secondary: "R", baseWeeks: 4 },
        { id: "controlMap", name: "Control Mapping",        primary: "D", secondary: "S", baseWeeks: 4 },
        { id: "saveMigr",   name: "Save System Migration",  primary: "T", secondary: "R", baseWeeks: 5 }
    ];

    // Pick 3 unique tasks at random. Tries to avoid repeating tasks from
    // the last port so back-to-back ports do not feel like the same draw —
    // remembers the previous draw on company.flags._lastPortTaskIds. When
    // most of the pool is already in the avoid-list (only happens after a
    // pool shrink) it falls back to a plain random draw.
    function _pickPortTasks() {
        var company = (typeof GameManager !== "undefined") ? GameManager.company : null;
        var avoid = {};
        if (company && company.flags && company.flags._lastPortTaskIds) {
            var prev = company.flags._lastPortTaskIds;
            for (var pi = 0; pi < prev.length; pi++) avoid[prev[pi]] = true;
        }
        var preferred = [];
        var fallback = [];
        for (var s = 0; s < _TASK_POOL.length; s++) {
            (avoid[_TASK_POOL[s].id] ? fallback : preferred).push(_TASK_POOL[s]);
        }
        var pool = preferred.length >= 3 ? preferred : _TASK_POOL.slice();
        var shuffled = pool.slice();
        for (var i = shuffled.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
        }
        var picked = shuffled.slice(0, 3);
        if (company) {
            if (!company.flags) company.flags = {};
            company.flags._lastPortTaskIds = picked.map(function (t) { return t.id; });
        }
        return picked;
    }

    // Map T/D/S/R single-letter codes to vanilla stat getter methods.
    // Vanilla exposes effective skill points via getXSkillPoints() methods
    // (raw .technology etc. are base components, not the displayed value).
    var _STAT_GETTER = { T: "getTechnologySkillPoints", D: "getDesignSkillPoints", S: "getSpeedSkillPoints", R: "getResearchSkillPoints" };
    var _STAT_PROP   = { T: "technology", D: "design", S: "speed", R: "research" }; // raw fallback

    function _getStatValue(staff, code) {
        if (!staff || !code) return 0;
        var getter = _STAT_GETTER[code];
        if (getter && typeof staff[getter] === "function") return staff[getter]() || 0;
        return staff[_STAT_PROP[code]] || 0;
    }

    // Returns 0.0-1.0+ fit score for a staff member on a task.
    // Two-stat tasks: anchored at 800 in the weighted stats (0.7 primary
    //   + 0.3 secondary) so a 800/800 staff scores 1.0.
    // Single-stat tasks: anchored at 400 in the primary stat — a 400+
    //   specialist scores 1.0 (Great fit). The lower anchor matches
    //   CLAUDE.md's stat tiers where >320 is "good", so a research-only
    //   task slot lights up Great when a real researcher is dropped on it
    //   instead of demanding the cap of 800 only the very best staff hit.
    function _getStaffFitScore(staff, task) {
        if (!staff || !task) return 0;
        var primary = _getStatValue(staff, task.primary);
        if (!task.secondary) {
            return primary / 400;
        }
        var secondary = _getStatValue(staff, task.secondary);
        return (primary * 0.7 + secondary * 0.3) / 800;
    }

    // Base port budget by game size.
    var _BASE_BY_SIZE = { small: 75000, medium: 225000, large: 1050000, aaa: 4500000 };

    // Compute total port budget. Scales with source game's score.
    function _getPortBudget(sourceGame) {
        var size = sourceGame.gameSize || "medium";
        var base = _BASE_BY_SIZE[size] || 150000;
        var score = 5;
        if (typeof ACM !== "undefined" && ACM.getAverageGameScore) {
            score = ACM.getAverageGameScore(sourceGame) || 5;
        } else if (typeof sourceGame.score === "number") {
            score = sourceGame.score;
        }
        var scoreMult = 0.6 + 0.5 * (score / 10);   // 0.6 at score 0, 1.1 at score 10
        var sizeTotal = Math.round(base * scoreMult / 1000) * 1000;
        // 80% of the original game's development cost is added on top of
        // the size+score baseline. Ties port cost directly to how
        // expensive the source was — a $20M AAA game costs $16M extra
        // to port, a small $30K indie costs $24K extra. NaN-guarded.
        var sourceCost = (sourceGame && typeof sourceGame.costs === "number" && isFinite(sourceGame.costs))
            ? sourceGame.costs : 0;
        var costShare = Math.round(sourceCost * 0.8 / 1000) * 1000;
        var total = sizeTotal + costShare;
        if (total < 50000) total = 50000;
        // Cap raised to $30M so massive AAA ports (with ~$30M+ dev costs)
        // remain expensive but not unaffordable. Old $5M cap clamped 60%
        // of any source costing more than ~$3.5M.
        if (total > 30000000) total = 30000000;
        return total;
    }

    // Tech-gap penalty applied to base score.
    // Newer hardware:  penalty = -(0.2*gap + 0.05*gap*gap)
    // Older hardware:  penalty = -(0.3*gap + 0.08*gap*gap)  (gap = abs of negative)
    // Older is harsher than newer because porting down means cutting features.
    function _getTechGapPenalty(sourceTier, targetTier) {
        if (typeof sourceTier !== "number" || typeof targetTier !== "number") return 0;
        var diff = targetTier - sourceTier;
        if (diff === 0) return 0;
        if (diff > 0) {
            return -(0.2 * diff + 0.05 * diff * diff);
        } else {
            var absDiff = -diff;
            return -(0.3 * absDiff + 0.08 * absDiff * absDiff);
        }
    }

    // Returns short qualitative description of the tech gap shown to the player.
    function _describeTechGap(sourceTier, targetTier) {
        var diff = targetTier - sourceTier;
        if (diff === 0) return "Same-generation port".localize();
        if (diff > 0)   return "Porting to newer hardware".localize();
        if (diff <= -2) return "Porting to much older hardware".localize();
        return "Porting to older hardware".localize();
    }

    // Look up a platform by id. Returns the live Platforms.allPlatforms entry
    // (which has techLevel, name, etc.) or null if not found. Also checks
    // company.licencedPlatforms so player-built custom consoles resolve —
    // vanilla createConsole pushes them only into licencedPlatforms.
    function _getPlatformById(id) {
        if (!id || typeof Platforms === "undefined" || !Platforms.allPlatforms) return null;
        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var p = Platforms.allPlatforms[i];
            if (p && p.id === id) return p;
        }
        try {
            var co = GameManager && GameManager.company;
            if (co && co.licencedPlatforms) {
                for (var li = 0; li < co.licencedPlatforms.length; li++) {
                    var lp = co.licencedPlatforms[li];
                    if (lp && lp.id === id) return lp;
                }
            }
        } catch (e) {}
        return null;
    }

    // Resolve the source game's "representative" platform — used for both
    // display ("originally on X") and tech-gap calc. For multi-platform
    // releases (e.g. PS3 + PC), pick the HIGHEST tech-level platform so
    // the gap penalty reflects the most modern starting point. Falls
    // back to Platforms.allPlatforms lookup by id if the saved reference
    // is stale (uninstalled mod).
    // Returns {id, name, techLevel} with the tech level the platform HAD when
    // the source game shipped (ACM.getPlatformTechLevelAt, the same
    // historical lookup remakes.js uses), not the live object's: a model
    // upgrade after the release made an old game count as built for the
    // newer hardware and the port's tech gap vanished (audit 2026-09-07).
    function _resolveSourcePlatform(sourceGame) {
        if (!sourceGame || !sourceGame.platforms || !sourceGame.platforms.length) return null;
        var best = null;
        var bestTier = -1;
        var week = (typeof sourceGame.releaseWeek === "number") ? sourceGame.releaseWeek : undefined;
        for (var i = 0; i < sourceGame.platforms.length; i++) {
            var raw = sourceGame.platforms[i];
            if (!raw) continue;
            var live = (raw.techLevel !== undefined && raw.name !== undefined)
                ? raw : _getPlatformById(raw.id);
            if (!live) continue;
            var tier = (typeof live.techLevel === "number") ? live.techLevel : 0;
            try {
                if (week !== undefined && window.ACM && typeof ACM.getPlatformTechLevelAt === "function") {
                    var hist = ACM.getPlatformTechLevelAt(live, week);
                    if (typeof hist === "number") tier = hist;
                }
            } catch (eHist) {}
            if (tier > bestTier) { best = live; bestTier = tier; }
        }
        if (!best) return null;
        return { id: best.id, name: best.name, techLevel: (typeof best.techLevel === "number") ? bestTier : best.techLevel };
    }

    // Wait for vanilla load before patching. Guard against mod.allLoaded
    // firing multiple times in a session (e.g. across save reloads), which
    // would otherwise register multiple copies of every inner GDT.on listener
    // (contextMenuShowing, weekProceeded, saves.loaded) causing duplicated
    // menu items and duplicated weekly recovery sweeps.
    var _portAllLoadedRan = false;
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        if (_portAllLoadedRan) return;
        _portAllLoadedRan = true;

        // Patch Company.prototype.getPossibleGamesForSequel so that when
        // GameManager.flags.portActive is true, UI.showGameHistory(cb, true)
        // displays the port-eligible list instead of the sequel list.
        // Also exclude port games themselves from the normal sequel list —
        // a port is a re-release of an existing game, not the player's
        // own creative work, so sequels of ports don't make narrative sense
        // (and TAG's gamehistory contentBuilder can't render their details
        // because ports lack the dev-time fields it needs).
        if (typeof Company !== "undefined" && Company.prototype && Company.prototype.getPossibleGamesForSequel) {
            ACM.patch(Company.prototype, "getPossibleGamesForSequel", function (original) {
                if (GameManager.flags && GameManager.flags.portActive) {
                    return _getPossibleGamesForPort();
                }
                var list = original.call(this);
                return list.filter(function (g) {
                    return !(g && g.flags && g.flags.portOf);
                });
            }, "portFlag");
        }

        // Patch UI._getElementForGameDetail to add a "PORT" badge + source
        // line on port entries in the game history panel. Lets the player
        // tell ports apart from regular releases at a glance.
        // Two icon files exist:
        //   transform.svg  — designed for vanilla UI palette
        //   port.svg       — designed for TAG's UI palette
        // Pick the right one based on whether TAG is active so the badge
        // matches the surrounding UI on both paths.
        function _portIconUrl() {
            var tagOn = (typeof tagMod !== "undefined" && tagMod) ||
                        (document.body && document.body.classList && document.body.classList.contains("tag-mod-active"));
            return allconsoles2026_modPath + "/images/icons/" + (tagOn ? "port.svg" : "transform.svg");
        }

        // Build the port-badge HTML. Used by both the vanilla
        // _getElementForGameDetail patch and the TAG setupListDisplay
        // wrap so the markup stays identical. The optional extraClass is
        // tacked onto the outer span — TAG paths add ".ac-port-pill" so
        // their cleanup selectors can match without relying on string
        // replacement on generated markup.
        function _portBadgeHtml(extraClass) {
            var classes = "acPortBadge" + (extraClass ? " " + extraClass : "");
            return '<span class="' + classes + '">' +
                       '<img class="acPortBadgeIcon" src="' + _portIconUrl() + '" alt=""/>' +
                       '<span class="acPortBadgeText">' + _escape("Port".localize()) + '</span>' +
                   '</span>';
        }

        // Resolve the source game's title for the "Port of X" subline.
        function _portSourceTitle(game) {
            try {
                var co = GameManager.company;
                if (co && co.getGameById) {
                    var src = co.getGameById(game.flags.portOf);
                    if (src && src.title) return src.title;
                }
            } catch (e) {}
            return null;
        }

        if (typeof UI !== "undefined" && UI._getElementForGameDetail) {
            ACM.patch(UI, "_getElementForGameDetail", function (original, game, b) {
                var $el = original(game, b);
                try {
                    if (!game || !game.flags || !game.flags.portOf) return $el;
                    // Vanilla's gameDetailsTemplate contains multiple
                    // elements with class `gameDetailsTitle` (one for the
                    // main title, one for a smaller list-card variant), so
                    // `find(...)` matches both and `.append`/`.after` would
                    // duplicate the badge + subline. Restrict to first hit.
                    var $title = $el.find(".gameDetailsTitle").first();
                    if ($title.length && $title.find(".acPortBadge").length === 0) {
                        $title.append(' ' + _portBadgeHtml());
                    }
                    var sourceTitle = _portSourceTitle(game);
                    var subText = sourceTitle
                        ? "Port of \"{0}\"".localize().format(_escape(sourceTitle))
                        : _escape("Port".localize());
                    // Globally check $el for an existing subline — if any
                    // vanilla element already has one (e.g., this patch is
                    // somehow re-entered for the same DOM tree), don't
                    // double-insert.
                    if ($title.length && $el.find(".acPortSubline").length === 0) {
                        $title.after('<div class="acPortSubline">' + subText + '</div>');
                    }
                } catch (e) {}
                return $el;
            }, "portBadge");
        }

        // TAG injection. TAG bypasses UI._getElementForGameDetail and
        // builds its own game-history list via tagMod.setupListDisplay,
        // so the vanilla badge patch above never fires under TAG. Mirror
        // remakes.js's pattern: wrap setupListDisplay and stamp the badge
        // on both the row's title and (via the contentBuilder hook) the
        // detail-panel title when the row is selected.
        try {
            if (typeof tagMod !== "undefined" && tagMod.setupListDisplay) {
                var _origListRaw = tagMod.setupListDisplay;
                if (ACM.noteLoopBase) ACM.noteLoopBase("tagMod.setupListDisplay", _origListRaw);
                var _callList = ACM.loopGuard("tagMod.setupListDisplay", "port.js list badge");
                var _origSetupListDisplay = function () { return _callList(_portList, _origListRaw, tagMod.setupListDisplay, tagMod, arguments); };
                var _portList = tagMod.setupListDisplay = function (listEl, contentEl, items, contentBuilder, listItemBuilder) {
                    var wrappedContent = typeof contentBuilder === "function" ? function (game, el) {
                        var result = contentBuilder(game, el);
                        try {
                            var isPort = !!(game && game.flags && game.flags.portOf);
                            // setTimeout(0) so TAG has time to .text() the
                            // title element before appending (same as the
                            // remake pill pattern).
                            setTimeout(function () {
                                var $titleEl = $("#gameHistoryDialog .tm-modal-title-main");
                                $titleEl.find(".ac-port-pill").remove();
                                // Subline is inserted via .after() — a SIBLING of
                                // $titleEl — so $titleEl.find() never matched it,
                                // and sublines from previous selections in this
                                // dialog accumulated as siblings under the shared
                                // title bar. Sweep the whole dialog to clear them.
                                $("#gameHistoryDialog .acPortSubline").remove();
                                if (isPort && $titleEl.length) {
                                    $titleEl.append(' ' + _portBadgeHtml("ac-port-pill"));
                                    var srcTitle = _portSourceTitle(game);
                                    var subText = srcTitle
                                        ? "Port of \"{0}\"".localize().format(_escape(srcTitle))
                                        : _escape("Port".localize());
                                    $titleEl.after('<div class="acPortSubline">' + subText + '</div>');
                                }
                            }, 0);
                        } catch (e) {}
                        return result;
                    } : contentBuilder;
                    var wrappedListItem = typeof listItemBuilder === "function" ? function (game, idx) {
                        var el = listItemBuilder(game, idx);
                        try {
                            if (game && game.flags && game.flags.portOf) {
                                var $titleEl = el.find(".tm-game-item-title");
                                if ($titleEl.length && !$titleEl.find(".ac-port-pill").length) {
                                    $titleEl.append(' ' + _portBadgeHtml("ac-port-pill"));
                                }
                            }
                        } catch (e) {}
                        return el;
                    } : listItemBuilder;
                    return _origSetupListDisplay(listEl, contentEl, items, wrappedContent, wrappedListItem);
                };
            }
        } catch (e) {}

        // Inject "Port Game..." into the office-background context menu.
        // Vanilla codeNw.js:749 fires GDT.eventKeys.ui.contextMenuShowing with
        // {type, items}. Vanilla types are "primary" (main office bg), "secondary"
        // (level 2+ zones), or "salesContainer". Shown on primary/secondary,
        // never on the sales container. Visibility also requires the research
        // and at least one port-eligible game.
        // GDT.fire passes ONE arg (the data object) via subs[i].call(obj, data).
        // Signature is `function (data)`. The earlier `function (sender, data)`
        // was wrong — sender bound to data, and the actual `data` arg was
        // undefined, killing the hook.
        GDT.on(GDT.eventKeys.ui.contextMenuShowing, function (data) {
            if (!data || !data.items) return;

            // Idempotent: skip if the item is already in this menu's items.
            // Protects against duplicates when mod.allLoaded fires multiple
            // times (e.g. across save reloads) which would otherwise register
            // multiple listeners and push N copies of Port Game.
            for (var k = 0; k < data.items.length; k++) {
                if (data.items[k] && (data.items[k].label === "Port Game..." || data.items[k].label === "Port Game...".localize())) return;
            }

            var company = GameManager.company;
            if (!company || !company.researchCompleted) return;
            // researchCompleted may hold either the research object or its id depending on save vintage.
            var hasResearch = company.researchCompleted.some(function (r) {
                return r === "gamePorting_UME" || (r && r.id === "gamePorting_UME");
            });
            if (!hasResearch) return;
            if (_getPossibleGamesForPort().length === 0) return;
            // Vanilla containerClick (codeNw.js:399819) sets type="primary"
            // only when currentZone is undefined or 1 (the main office).
            // ANY other zone — hardware lab, R&D lab, etc. — fires with
            // type="secondary". Port Game belongs in the main office only,
            // so restrict to "primary" instead of both. salesContainer is
            // also rejected.
            if (data.type !== "primary") return;
            // Vanilla `containerClick` fires the same contextMenuShowing event
            // for both office-background clicks AND clicks on a character —
            // type is "primary" either way (the office zone, not the click
            // target). Use UI.getCharUnderCursor (the same check TAG's
            // contextmenu.js uses) to skip when the click is on a
            // character. Port Game belongs in the background menu only.
            try {
                if (typeof UI !== "undefined" && UI.getCharUnderCursor && UI.getCharUnderCursor()) {
                    return;
                }
            } catch (e) {}
            // Pick the icon up-front for the menu entry: vanilla renders
            // the context menu via its own template (transform.svg fits
            // the vanilla palette), TAG re-styles via the swap loop below
            // (where it is replaced with port.svg sized to TAG's icon frame).
            var portItem = {
                label: "Port Game...".localize(),
                icon: allconsoles2026_modPath + "/images/icons/transform.svg",
                action: function () {
                    try { Sound.click(); } catch (e) {}
                    _startPortFlow();
                }
            };
            // Position so Port Game sits right after "Develop Remake...".
            // remakes.js patches UI.showContextMenu (not the
            // contextMenuShowing event) so the Remake item ISN'T in
            // data.items yet when this listener fires — remakes.js's
            // wrap runs LATER and splices Remake in right after the
            // last Sequel/Expansion-Pack icon. Insert Port at the
            // SAME index Remake will target; remakes.js's later splice
            // then pushes Port one slot down, giving the desired
            // [..., Sequel, Remake, Port, ...] order. Fall back to
            // push() when no Sequel/Pack icon is in items (Remake
            // would land at the end anyway).
            var remakeIdx = -1;
            for (var ri = 0; ri < data.items.length; ri++) {
                var ricon = data.items[ri] && data.items[ri].icon;
                if (ricon === "./images/context menu icons/icon_sequel.svg" ||
                    ricon === "./images/context menu icons/icon_expansion_pack.svg") {
                    remakeIdx = ri + 1;
                }
            }
            if (remakeIdx >= 0) {
                data.items.splice(remakeIdx, 0, portItem);
            } else {
                data.items.push(portItem);
            }

            // TAG mod fix: TAG's contextmenu.js puts unknown items into the
            // default switch case (adds btn-tm-context-unknown + injects a
            // broken tag-.svg image). Same pattern vacation.js uses:
            // post-render, swap the img src back to port.svg (which has the
            // blue gradient circle background built in) and size it 100% so
            // it fills TAG's iconContainer frame. Then remove the unknown
            // class so TAG's default styling does not interfere.
            //
            // Single setTimeout(10) had a race: TAG occasionally rebuilds
            // the menu after the swap (e.g. when more items are pushed),
            // which restores the unknown class. Retry up to 5 times across
            // ~250ms to catch any post-render churn.
            if (typeof tagMod !== "undefined") {
                var _retries = 0;
                var _swap = function () {
                    try {
                        if (typeof $ === "undefined") return;
                        var $unknowns = $("#contextMenu .btn-tm-context-unknown");
                        var swapped = 0;
                        $unknowns.each(function () {
                            var $btn = $(this);
                            if ($btn.text().indexOf("Port Game") === -1 && $btn.text().indexOf("Port Game...".localize()) === -1) return;
                            var $img = $btn.find("img");
                            $img.attr("src", allconsoles2026_modPath + "/images/icons/port.svg");
                            $img.css({
                                "transform": "none",
                                "position": "relative",
                                "width": "100%",
                                "height": "100%",
                                "left": "0",
                                "top": "0"
                            });
                            $btn.removeClass("btn-tm-context-unknown");
                            swapped++;
                        });
                        _retries++;
                        // Keep retrying if the menu is still open and either
                        // nothing has been swapped yet or another unknown entry
                        // crept back in.
                        if (_retries < 5 && $("#contextMenu").is(":visible")) {
                            setTimeout(_swap, 50);
                        }
                    } catch (err) {}
                };
                setTimeout(_swap, 10);
            }
        });

        // Entry point fired from context menu. Sets the port flag so the
        // showGameHistory picker uses the port list AND selectGameActive so the
        // dialog renders in Select mode (Select button) not History mode
        // (OK button that closes without selecting).
        function _startPortFlow() {
            if (!GameManager.flags) GameManager.flags = {};
            if (GameManager.flags.portActive || _workshopDraft) return;
            GameManager.flags.portActive = true;
            GameManager.flags.selectGameActive = true;
            GameManager.flags.createPack = false;
            // Safety net: if showGameHistory's close-callback never fires
            // (3rd-party mod throws inside vanilla's dialog setup, dialog
            // is force-closed via devtools, etc.), portActive would stay
            // true and break sequel + extension-pack pickers (both also
            // go through getPossibleGamesForSequel which is hijacked when
            // portActive is set). Auto-reset after 30 seconds if no
            // workshop has opened in the meantime.
            var _portFlowSafetyTimer = setTimeout(function () {
                if (GameManager.flags && GameManager.flags.portActive && !_workshopDraft) {
                    GameManager.flags.portActive = false;
                    GameManager.flags.selectGameActive = false;
                    if (window.ACM && window.ACM.logDebug) {
                        ACM.logDebug("port", "portActive auto-reset after 30s (showGameHistory callback never fired)");
                    }
                }
            }, 30000);
            try {
                UI.showGameHistory(function () {
                    clearTimeout(_portFlowSafetyTimer);
                    var sourceId = GameManager.flags.selectedGameId;
                    GameManager.flags.portActive = false;
                    GameManager.flags.selectGameActive = false;
                    GameManager.flags.selectedGameId = null;
                    if (sourceId == null) return;
                    var sourceGame = GameManager.company.getGameById(sourceId);
                    if (!sourceGame) return;
                    // Defer so vanilla's showGameHistory close handler finishes
                    // its GameManager.resume(true) call FIRST. Otherwise
                    // _openWorkshop pauses, then vanilla immediately resumes,
                    // leaving the workshop open with the game running in bg.
                    setTimeout(function () { _openWorkshop(sourceGame); }, 0);
                }, true, false);
            } catch (e) {
                clearTimeout(_portFlowSafetyTimer);
                GameManager.flags.portActive = false;
                GameManager.flags.selectGameActive = false;
                if (window.ACM && window.ACM.logDebug) {
                    ACM.logDebug("port._startPortFlow", "showGameHistory THREW: " + (e && e.message));
                }
            }
        }

        // Tracks the in-progress workshop draft (not yet committed to activePorts).
        var _workshopDraft = null;
        // Interval that keeps the game paused while the workshop is open.
        var _pauseGuardTimer = null;
        // Live resize handler while the workshop is open (removed on close):
        // a resolution change must re-fit the dialog, since the fit factor
        // is viewport-derived.
        var _workshopResizeHandler = null;

        function _openWorkshop(sourceGame) {
            // Always pause. The previous skip-if-already-paused approach left
            // a race window where another pauser released BEFORE the workshop
            // was closed, and time resumed under an open dialog. GDT's pause
            // flag is not ref-counted and cannot stack. The guard only ensures
            // that it is on while the workshop is open. The ESC-menu guard in
            // code_after.js re-asserts pause within 150ms if the ESC menu is
            // visible at close time, so an over-eager resume self-heals.
            try { GameManager.pause(true); } catch (e) {}

            var targets = _getPortableTargetPlatforms(sourceGame);
            if (targets.length === 0) {
                try { GameManager.resume(true); } catch (e) {}
                return;
            }

            var budget = _getPortBudget(sourceGame);
            var tasks = _pickPortTasks();

            _workshopDraft = {
                sourceGame: sourceGame,
                // No default target — player picks explicitly. Previously
                // defaulted to targets[0] (top market-share platform) which
                // was usually PC and made it easy to accidentally begin a
                // PC port the player never selected.
                targetPlatform: null,
                budgetTotal: budget,
                devPct: 33,
                polishPct: 33,
                hypePct: 34,
                // Parallel Porting (R&D research). Taken straight from the
                // completed research, no in-workshop toggle. When the research
                // is done the three sliders are independent (each 0-100%) and
                // the cash cost scales with their sum (up to 3x at all-max);
                // otherwise they redistribute to sum 100%.
                pipelineOverride: !!(GameManager.company && GameManager.company.flags &&
                    GameManager.company.flags.masterPortPipelineActive),
                tasks: tasks,                  // array of 3 task objects from _TASK_POOL
                assignments: [null, null, null], // staff per task slot; null = unassigned
                customTitle: null              // player-chosen title; null = auto "<source> Port #N" at finalize
            };

            // If render throws (DOM corruption from another mod, etc.) recover
            // cleanly instead of leaving the game paused with no UI to close.
            try {
                _renderWorkshop();
            } catch (e) {
                if (typeof Logger !== "undefined" && Logger.LogModError) {
                    Logger.LogModError("port", "_renderWorkshop failed: " + (e && e.message));
                }
                _closeWorkshop();
            }

            // Pause guard. Vanilla's showGameHistory close handler runs its
            // own resume(true) at the end of the picker close animation; that
            // can fire AFTER this workshop opened and unpause the game under
            // the open window. This interval re-asserts the pause whenever
            // time is found running while the workshop is up. pause(true) only
            // runs from a running state (_timeModifier > 0) so _oldTimeModifier
            // keeps the real speed for _closeWorkshop's resume.
            if (_workshopDraft && !_pauseGuardTimer) {
                _pauseGuardTimer = setInterval(function () {
                    if (!_workshopDraft) return;
                    try {
                        if (GameManager && GameManager._timeModifier > 0) {
                            GameManager.pause(true);
                        }
                    } catch (e) {}
                }, 200);
            }
        }

        function _closeWorkshop() {
            // Close the picker first if it is layered on top — otherwise the
            // backdrop / window leak with no way to dismiss them.
            try { _closePlatformPicker(); } catch (e) {}
            var dlg = document.getElementById("acPortWorkshop");
            var hadWorkshop = !!dlg;
            if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg);
            var bd = document.getElementById("acPortBackdrop");
            if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
            // jQuery UI Draggable appends a .ui-draggable-helper clone to
            // <body> during drag. If the workshop closes mid-drag (ESC, etc.)
            // the helper is never cleaned up by dragstop. Remove any
            // strays so they do not sit on top of the office view.
            try { $("body > .pw-staffCard.ui-draggable-helper").remove(); } catch (e) {}
            _workshopDraft = null;
            _activeDrag = null;
            if (_pauseGuardTimer) { clearInterval(_pauseGuardTimer); _pauseGuardTimer = null; }
            document.removeEventListener("keydown", _onWorkshopKeydown, true);
            if (_workshopResizeHandler) {
                window.removeEventListener("resize", _workshopResizeHandler);
                _workshopResizeHandler = null;
            }
            // Only resume the game if a workshop was open and
            // paused. saves.loaded calls _closeWorkshop defensively even
            // when no workshop exists; running resume(true) there would
            // override vanilla's paused-state restoration for saved-while-
            // paused games.
            if (hadWorkshop) {
                try { GameManager.resume(true); } catch (e) {}
            }
        }

        // ESC closes the workshop (matches the close button / backdrop click)
        // AND prevents vanilla from opening its ESC menu underneath. Captured
        // on the document with useCapture=true so it runs before vanilla's
        // keyup handler that opens the main menu.
        function _onWorkshopKeydown(e) {
            if (!_workshopDraft) return;
            var key = e.keyCode || e.which;
            if (key === 27) {
                // While the title rename input has focus, ESC should only
                // cancel the edit (the input's own keydown handles that).
                // This capture-phase handler runs first and would otherwise
                // close the whole workshop mid-edit.
                try {
                    var ae = document.activeElement;
                    if (ae && ae.id === "acPortTitleInput") return;
                } catch (eA) {}
                _closeWorkshop();
                e.preventDefault();
                e.stopPropagation();
                if (e.stopImmediatePropagation) e.stopImmediatePropagation();
            }
        }

        function _isTagThemeActive() {
            return (typeof tagMod !== "undefined") ||
                (document.body && document.body.classList &&
                    document.body.classList.contains("tag-mod-active"));
        }

        // Preserve the role marker classes used by port.css, but let vanilla
        // and TAG own every visual/state class. Both disabled markers are
        // intentional: vanilla's orangeButton tests `.disabled`, while TAG
        // and ACM dark style `.disabledButton`.
        function _portFooterButtonClasses(role, disabled) {
            var isPrimary = role === "primary";
            var classes = ["acPortBtn", isPrimary ? "acPortBtnPrimary" : "acPortBtnCancel"];
            if (_isTagThemeActive()) {
                classes.push("btn-tm-action");
                classes.push(isPrimary ? "btn-tm-action-success" : "btn-tm-action-light");
            } else {
                classes.push(isPrimary ? "orangeButton" : "whiteButton");
            }
            if (disabled) {
                classes.push("acPortBtnDisabled", "disabled", "disabledButton");
            }
            return classes.join(" ");
        }

        function _renderWorkshop() {
            // Remove any existing instance to avoid duplicate IDs.
            var existing = document.getElementById("acPortWorkshop");
            if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
            var existingBd = document.getElementById("acPortBackdrop");
            if (existingBd && existingBd.parentNode) existingBd.parentNode.removeChild(existingBd);

            var d = _workshopDraft;
            if (!d) return;

            // Backdrop blocks clicks on underlying game UI (e.g. End Year)
            // while the workshop is open. Clicking it closes the workshop.
            var backdrop = document.createElement("div");
            backdrop.id = "acPortBackdrop";
            backdrop.className = "acPortBackdrop";
            backdrop.onclick = _closeWorkshop;
            document.body.appendChild(backdrop);

            // ESC handler: capture phase so it runs before vanilla's keyup
            // that opens the main menu.
            document.addEventListener("keydown", _onWorkshopKeydown, true);

            var root = document.createElement("div");
            root.id = "acPortWorkshop";
            root.className = "acPortWorkshop";
            // TAG detection: prefer the tagMod global (set by TAG mod on load)
            // — body.tag-mod-active class is added asynchronously by ACM and
            // may not be ready when the workshop first renders.
            var tagActive = _isTagThemeActive();
            if (tagActive) {
                root.className += " acPortWorkshopTag";
                // Defensive: ensure body class is set so port.css TAG selectors
                // (body.tag-mod-active ...) match even on first render.
                if (document.body && document.body.classList && !document.body.classList.contains("tag-mod-active")) {
                    document.body.classList.add("tag-mod-active");
                }
            }

            var srcPlat = _resolveSourcePlatform(d.sourceGame);
            var srcPlatName = (srcPlat && srcPlat.name) || (d.sourceGame.platforms[0] && d.sourceGame.platforms[0].id) || "?";
            var genreName = (d.sourceGame.genre && d.sourceGame.genre.name) || "";
            var topicName = (d.sourceGame.topic && d.sourceGame.topic.name) || "";
            var sizeRaw   = d.sourceGame.gameSize || "medium";
            // Vanilla localizes "Small"/"Medium"/"Large"/"AAA" (game size keys).
            var sizeName  = _sizeLabel(sizeRaw);

            // Close button: use vanilla's UI.closeButtonTemplate as-is.
            // Vanilla CSS gives it position:absolute top:-20px right:-20px
            // + cream circle styling. TAG's modals.js overrides the template
            // to the full TAG bubble (light-gray outer circle .btn-tm-icon
            // + red inner .iconContainer + x.png image). Either way the
            // close button matches every other dialog in the active theme.
            var closeHtml = (typeof UI !== "undefined" && UI.closeButtonTemplate)
                ? UI.closeButtonTemplate
                : '<div class="closeDialogButton fontCharacterButton icon-remove"></div>';

            // Default port title preview ("<source> Port #N"). The player can
            // override via the pencil; _finalizePort recomputes an equivalent
            // default at finalize time if no custom title was set.
            var _existingPortCount = 0;
            var _gl = GameManager.company && GameManager.company.gameLog;
            if (_gl) {
                for (var _ec = 0; _ec < _gl.length; _ec++) {
                    var _ecg = _gl[_ec];
                    if (_ecg && _ecg.flags && _ecg.flags.portOf === d.sourceGame.id) _existingPortCount++;
                }
            }
            var _displayTitle = d.customTitle || (d.sourceGame.title + " Port #" + (_existingPortCount + 1));

            root.innerHTML =
                closeHtml +
                '<div class="pw-header">' +
                  '<div class="pw-titleWrap">' +
                    '<div class="pw-titleRow">' +
                      '<div class="pw-title" id="acPortTitleText">' + _escape(_displayTitle) + '</div>' +
                      '<div class="pw-titleEdit" id="acPortTitleEdit" title="' + _escape("Rename this port".localize()) + '">' +
                        '<svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">' +
                          '<path d="M12.146.146a.5.5 0 0 1 .708 0l3 3a.5.5 0 0 1 0 .708l-10 10a.5.5 0 0 1-.168.11l-5 2a.5.5 0 0 1-.65-.65l2-5a.5.5 0 0 1 .11-.168l10-10zM11.207 2.5 13.5 4.793 14.793 3.5 12.5 1.207 11.207 2.5zm1.586 3L10.5 3.207 4 9.707V10h.5a.5.5 0 0 1 .5.5v.5h.5a.5.5 0 0 1 .5.5v.5h.293l6.5-6.5zm-9.761 5.175-.106.106-1.528 3.821 3.821-1.528.106-.106A.5.5 0 0 1 5 12.5V12h-.5a.5.5 0 0 1-.5-.5V11h-.5a.5.5 0 0 1-.468-.325z"/>' +
                        '</svg>' +
                      '</div>' +
                    '</div>' +
                    '<input class="pw-titleInput" id="acPortTitleInput" type="text" maxlength="60" style="display:none" />' +
                    '<div class="pw-subtitle">' +
                      _escape("Port of \"{0}\"".localize().format(d.sourceGame.title)) + ' &middot; ' + _escape(genreName) +
                      (topicName ? ' &middot; ' + _escape(topicName) : '') +
                      ' &middot; ' + _escape("{0} game".localize().format(sizeName)) +
                      ' &middot; ' + _escape("originally on {0}".localize().format(srcPlatName)) +
                    '</div>' +
                  '</div>' +
                '</div>' +
                '<div id="acPortBody"></div>' +
                '<div class="pw-buttons">' +
                  '<div class="' + _portFooterButtonClasses("cancel", false) + '" id="acPortCancel">' + _escape("Cancel".localize()) + '</div>' +
                  '<div class="' + _portFooterButtonClasses("primary", true) + '" id="acPortBegin">' + _escape("Begin Port".localize()) + '</div>' +
                '</div>';

            document.body.appendChild(root);

            var closeBtn = root.querySelector(".closeDialogButton");
            if (closeBtn) {
                closeBtn.id = "acPortClose";
                closeBtn.onclick = function () { try { Sound.click(); } catch (e) {} _closeWorkshop(); };
            }
            document.getElementById("acPortCancel").onclick = function () { try { Sound.click(); } catch (e) {} _closeWorkshop(); };
            document.getElementById("acPortBegin").onclick = function () {
                var btn = document.getElementById("acPortBegin");
                if (btn.className.indexOf("acPortBtnDisabled") !== -1) return;
                try { Sound.click(); } catch (e) {}
                _beginPort();
            };
            _refreshBeginButtonState();

            _renderWorkshopBody();

            if (!_workshopResizeHandler) {
                _workshopResizeHandler = function () { _fitWorkshopToViewport(); };
                window.addEventListener("resize", _workshopResizeHandler);
            }

            // Title rename: clicking the pencil (or the title itself) swaps
            // the title display for an inline input. Enter or blur commits
            // the value into d.customTitle and updates the display; an empty
            // value is rejected (the default stays). Escape cancels and reverts.
            (function () {
                var titleText = document.getElementById("acPortTitleText");
                var titleEdit = document.getElementById("acPortTitleEdit");
                var titleInput = document.getElementById("acPortTitleInput");
                if (!titleText || !titleEdit || !titleInput) return;
                function showInput() {
                    titleInput.value = (d.customTitle || titleText.textContent || "").replace(/\s+/g, " ").trim();
                    titleText.style.display = "none";
                    titleEdit.style.display = "none";
                    titleInput.style.display = "";
                    try { titleInput.focus(); titleInput.select(); } catch (e) {}
                }
                function hideInput() {
                    titleInput.style.display = "none";
                    titleText.style.display = "";
                    titleEdit.style.display = "";
                }
                function commit() {
                    var v = (titleInput.value || "").replace(/\s+/g, " ").trim();
                    if (v.length > 0) {
                        d.customTitle = v;
                        titleText.textContent = v;
                    }
                    hideInput();
                }
                titleEdit.onclick = function () { try { Sound.click(); } catch (e) {} showInput(); };
                titleText.onclick = function () { showInput(); };
                titleInput.onblur = commit;
                titleInput.onkeydown = function (ev) {
                    if (ev.keyCode === 13) { ev.preventDefault(); commit(); }
                    else if (ev.keyCode === 27) { ev.preventDefault(); hideInput(); }
                };
            })();
        }

        function _renderWorkshopBody() {
            var body = document.getElementById("acPortBody");
            if (!body || !_workshopDraft) return;
            body.innerHTML = "";

            body.appendChild(_buildTargetSection());
            body.appendChild(_buildBudgetSection());
            body.appendChild(_buildStaffSection());
            body.appendChild(_buildTasksSection());
            body.appendChild(_buildPreviewSection());
            _wireStaffDragDrop();
            _fitWorkshopToViewport();
        }

        // Viewport fit. The workshop is a fixed-size dialog centered with
        // translate(-50%, -50%), and its height GROWS with the staff shelf:
        // the shelf wraps one card per employee, so a full studio after the
        // R&D lab pushed the dialog taller than a 768p screen. Centered
        // overflow puts Begin Port BELOW the bottom edge with no scroll
        // (the base rule is overflow: visible so the theme's close button,
        // which sits outside the dialog edge, is not clipped), which made
        // porting impossible rather than merely ugly: after the R&D lab
        // opened, no game could be ported at that resolution.
        //
        // Same two-step CSS-zoom fit the super event uses: measure unzoomed
        // (offset* ignore zoom), then scale down to fit.
        //
        // ZOOM IS A LAST RESORT HERE, and it is never used to make the
        // dialog bigger. This window is the mod's only drag-and-drop
        // surface: CSS zoom rescales the element's coordinate space while
        // the mouse still reports unscaled page coordinates, so jQuery UI's
        // draggable and slider math drifts and the controls feel like they
        // "move in random directions" (seen in 4.0.2). Keeping the
        // workshop at zoom 1 whenever it fits means normal setups get exact
        // pointer behaviour, and a shrink only happens when the alternative
        // is an unreachable Begin Port button. The staff shelf scrolls
        // internally (port.css) so the dialog's height stops growing with
        // headcount, which is what made the shrink necessary in the first
        // place.
        function _fitWorkshopToViewport() {
            try {
                var root = document.getElementById("acPortWorkshop");
                if (!root) return;
                root.style.zoom = "";
                var h = root.offsetHeight, w = root.offsetWidth;
                if (!h || !w) return;
                var fit = Math.min((window.innerHeight - 48) / h,
                                   (window.innerWidth - 48) / w);
                if (fit >= 1) return;                       // fits: no zoom at all
                var f = Math.max(0.5, Math.floor(fit * 100) / 100);
                root.style.zoom = String(f);
            } catch (e) {}
        }

        function _buildTargetSection() {
            var section = document.createElement("div");
            section.className = "pw-section pw-pickerSection";
            section.innerHTML = '<h4>' + _escape("Target Platform".localize()) + '</h4>' +
                '<button class="pw-pickPlatformBtn" id="acPortPickPlatformBtn"></button>';
            // No Sound.click here — vanilla UI.pickPlatformClick fires it
            // as its very first line, which would otherwise double-play.
            section.querySelector("#acPortPickPlatformBtn").onclick = function () {
                _openPlatformPicker();
            };
            setTimeout(_refreshPlatformBtn, 0);
            return section;
        }

        function _refreshPlatformBtn() {
            var d = _workshopDraft;
            if (!d) return;
            var btn = document.getElementById("acPortPickPlatformBtn");
            if (!btn) return;
            // No platform selected yet — render a placeholder prompt so the
            // player knows they must click to pick.
            if (!d.targetPlatform) {
                btn.innerHTML =
                    '<div class="pw-pickPlatformInner">' +
                        '<div class="pw-pickPlatformImg"></div>' +
                        '<div class="pw-pickPlatformMeta">' +
                            '<div class="pw-pickPlatformName">' + _escape("Pick a target platform...".localize()) + '</div>' +
                            '<div class="pw-pickPlatformSub">' + _escape("Tap to choose where to port".localize()) + '</div>' +
                        '</div>' +
                    '</div>';
                return;
            }
            var img = _platformImageUrl(d.targetPlatform);
            var pct = _platformMarketSharePct(d.targetPlatform);
            // Tech-gap direction (the penalty is the largest single score
            // term) plus the game's own genre/audience knowledge for the
            // target, the same hint rows the platform picker shows. Both are
            // read-only previews; the score formula is untouched.
            var techLine = "";
            try {
                var srcPlat = _resolveSourcePlatform(d.sourceGame);
                if (srcPlat && typeof srcPlat.techLevel === "number" &&
                        typeof d.targetPlatform.techLevel === "number") {
                    techLine = _describeTechGap(srcPlat.techLevel, d.targetPlatform.techLevel);
                }
            } catch (eT) {}
            var hints = "";
            try {
                var co = GameManager.company;
                var hintsOn = (typeof GameManager.areHintsEnabled !== "function") || GameManager.areHintsEnabled();
                if (co && hintsOn && typeof Knowledge !== "undefined") {
                    var gh = Knowledge.getPlatformGenreHintHtml(co, d.targetPlatform);
                    var ah = Knowledge.getPlatformAudienceHintHtml(co, d.targetPlatform);
                    if (gh) hints += '<div class="pw-pickPlatformHint">' + gh + '</div>';
                    if (ah) hints += '<div class="pw-pickPlatformHint">' + ah + '</div>';
                }
            } catch (eH) {}
            btn.innerHTML =
                '<div class="pw-pickPlatformInner">' +
                    (img ? '<img class="pw-pickPlatformImg" src="' + _escape(img) + '" alt=""/>' : '<div class="pw-pickPlatformImg"></div>') +
                    '<div class="pw-pickPlatformMeta">' +
                        '<div class="pw-pickPlatformName">' + _escape(d.targetPlatform.name) + '</div>' +
                        '<div class="pw-pickPlatformSub">' + _escape("{0} market share".localize().format(pct)) +
                            ' &middot; ' + _escape("tap to change".localize()) + '</div>' +
                        (techLine ? '<div class="pw-pickPlatformSub">' + _escape(techLine) + '</div>' : '') +
                        hints +
                    '</div>' +
                '</div>';
        }

        // Pick Platform overlay — a dedicated modal at high z-index so it sits
        // above the workshop (50000) without needing to hide it, with a
        // dedicated close button + ESC + backdrop so vanilla's
        // simplemodal close-X-fades-selectionOverlayContainer quirk cannot
        // interfere. The platform LIST itself is populated by
        // calling vanilla UI.pickPlatformClick — the .simplemodal-data class
        // is added to the dialog so vanilla finds it. TAG's pickPlatformClick
        // patch runs as a side effect, so rows look pixel-identical to
        // TAG's New Game pick-platform list.
        var _pickerRestore = null;
        var _pickerEscHandler = null;

        function _openPlatformPicker() {
            var d = _workshopDraft;
            if (!d) return;
            var company = GameManager.company;
            if (!company) return;

            var targets = _getPortableTargetPlatforms(d.sourceGame);
            if (!targets.length) return;

            _closePlatformPicker();   // remove any previous instance

            // Custom backdrop at high z-index (above workshop's 50000).
            var backdrop = document.createElement("div");
            backdrop.id = "acPortPickerBackdrop";
            backdrop.style.cssText =
                "position:fixed;top:0;left:0;right:0;bottom:0;" +
                "background:rgba(0,0,0,0.55);z-index:50100;";
            backdrop.onclick = _closePlatformPicker;
            document.body.appendChild(backdrop);

            // Dialog. .simplemodal-data class is here so vanilla
            // pickPlatformClick's $(".simplemodal-data").find(".overlayTitle")
            // / .find(".listContainer") still resolves to the dialog element.
            var dialog = document.createElement("div");
            dialog.id = "acPortPickerDialog";
            dialog.className = "tallWindow windowBorder simplemodal-data";
            dialog.style.cssText =
                "position:fixed;top:50%;left:50%;" +
                "transform:translate(-50%,-50%);" +
                "-webkit-transform:translate(-50%,-50%);" +
                "width:600px;height:650px;z-index:50101;" +
                "overflow:visible;";
            dialog.innerHTML =
                '<div class="selectionOverlayContainer" style="visibility:visible;display:block;position:absolute;top:0;left:0;right:0;bottom:0;">' +
                    '<div class="overlayTitle windowTitle smallerWindowTitle">' + _escape("Pick Platform".localize()) + '</div>' +
                    '<div class="listContainer" style="height:calc(100% - 60px);overflow-y:auto;padding:10px;box-sizing:border-box;"></div>' +
                '</div>';
            document.body.appendChild(dialog);

            // Close button — uses TAG/vanilla's own template wrapped in a
            // temporary host only to parse the template string; its first
            // child is appended directly so vanilla/TAG keep their own native
            // -20px/-28px corner offsets instead of receiving a second shift.
            var closeHost = document.createElement("div");
            closeHost.innerHTML = (typeof UI !== "undefined" && UI.closeButtonTemplate)
                ? UI.closeButtonTemplate
                : '<div class="closeDialogButton fontCharacterButton icon-remove"></div>';
            var closeButton = closeHost.firstChild;
            if (closeButton) {
                closeButton.style.zIndex = "50102";
                closeButton.style.cursor = "pointer";
                closeButton.onclick = function () {
                    try { Sound.click(); } catch (e) {}
                    _closePlatformPicker();
                };
                dialog.appendChild(closeButton);
            }

            // ESC closes — capture phase so it runs before vanilla's main
            // menu opener.
            _pickerEscHandler = function (e) {
                if (!document.getElementById("acPortPickerDialog")) return;
                var key = e.keyCode || e.which;
                if (key === 27) {
                    _closePlatformPicker();
                    e.preventDefault();
                    e.stopPropagation();
                }
            };
            document.addEventListener("keydown", _pickerEscHandler, true);

            // Pause game while picker is open. workshop's own pause is
            // already in effect; calling pause(true) again is a no-op.
            try { GameManager.pause(true); } catch (e) {}

            // Build name→target lookup for the click intercepts.
            var byName = {};
            for (var bi = 0; bi < targets.length; bi++) byName[targets[bi].name] = targets[bi];

            // Save originals.
            var prevGame = company.currentGame;
            var origGetOnMarket = Platforms.getPlatformsOnMarket;
            var origGetTotalPct = Platforms.getTotalMarketSizePercent;
            var origSelectPlatform = UI._selectPlatform;
            var origBuyPlatform = UI.buyPlatform;

            // Pre-compute the TRUE market-share % for every on-market
            // platform BEFORE applying any mocks. Once
            // getPlatformsOnMarket is patched to return only port targets, vanilla's
            // getTotalMarketSizePercent (codeNw.js:450) reads the patched
            // function internally and computes a denominator of only the
            // targets — which inflates every percentage and breaks TAG's
            // rank suffix ("1st / 2nd"). The pre-cache holds the truthful
            // numbers; the wrapper always serves from it.
            var pctCache = {};
            try {
                var allOnMarket = origGetOnMarket.call(Platforms, company);
                for (var pi = 0; pi < allOnMarket.length; pi++) {
                    var p = allOnMarket[pi];
                    if (!p || !p.id) continue;
                    // Per-platform try/catch — a single broken platform
                    // (bad marketKeyPoints from another mod, etc.) must
                    // not abort the whole cache build and leave every
                    // OTHER platform's market-share value un-cached.
                    try {
                        pctCache[p.id] = origGetTotalPct.call(Platforms, p, company);
                    } catch (perPlatErr) {
                        if (window.ACM && ACM.logDebug) {
                            ACM.logDebug("port", "pre-cache failed for " + p.id + ": " + (perPlatErr && perPlatErr.message));
                        }
                    }
                }
            } catch (e) {}

            // Set up _pickerRestore FIRST so any throw between here and the
            // end of mock application still rolls back. Capture originals
            // by reference; the restore function only reverts what is
            // currently mocked (idempotent against double-call).
            _pickerRestore = function () {
                try { if (Platforms.getPlatformsOnMarket    !== origGetOnMarket)    Platforms.getPlatformsOnMarket    = origGetOnMarket;    } catch (e) {}
                try { if (Platforms.getTotalMarketSizePercent !== origGetTotalPct) Platforms.getTotalMarketSizePercent = origGetTotalPct; } catch (e) {}
                try { if (UI._selectPlatform                !== origSelectPlatform) UI._selectPlatform                = origSelectPlatform; } catch (e) {}
                try { if (UI.buyPlatform                    !== origBuyPlatform)    UI.buyPlatform                    = origBuyPlatform;    } catch (e) {}
                try { if (company.currentGame !== prevGame) company.currentGame = prevGame; } catch (e) {}
            };

            // Apply mocks.
            try {
                // Stub currentGame with the SHAPE vanilla pickPlatformClick
                // expects (platforms:[], flags:{}) AND a .save() that
                // delegates to the REAL currentGame if one exists. Game is
                // paused while the picker is open so ticker-driven
                // autoSaves shouldn't fire — but if anything does trigger
                // a save, the real in-dev game still serialises correctly
                // (otherwise the player's in-progress game would vanish on
                // reload because Company.save would write `currentGame: null`).
                var _realCG = prevGame;
                // Numeric point fields are required: a point bubble landing
                // while the picker is open (bubble tweens keep running during
                // pause, and the R&D lab spawns R bubbles all the time) calls
                // VisualsManager.updatePoints(), whose status bar reads
                // designPoints/technologyPoints/bugs from currentGame. With
                // the fields missing the HUD circles showed NaN for the rest
                // of the session (autoplay port photo, 2026-09-06). The values
                // mirror what the circles show now, so nothing changes visibly.
                var _sb = (typeof VisualsManager !== "undefined") ? VisualsManager.gameStatusBar : null;
                var _shown = function (disp) {
                    var v = disp ? disp.points : undefined;
                    return (typeof v === "number" && isFinite(v)) ? v : 0;
                };
                company.currentGame = {
                    platforms: [],
                    flags: {},
                    designPoints: _shown(_sb && _sb.designPoints),
                    technologyPoints: _shown(_sb && _sb.technologyPoints),
                    bugs: _shown(_sb && _sb.bugs),
                    save: function () {
                        return (_realCG && typeof _realCG.save === "function") ? _realCG.save() : null;
                    }
                };
                Platforms.getPlatformsOnMarket = function () { return targets; };
                Platforms.getTotalMarketSizePercent = function (p, co) {
                    if (p && p.id && pctCache[p.id] !== undefined) return pctCache[p.id];
                    // Cache miss — un-patch getPlatformsOnMarket temporarily
                    // so the original gets a truthful denominator.
                    var saved = Platforms.getPlatformsOnMarket;
                    Platforms.getPlatformsOnMarket = origGetOnMarket;
                    try {
                        var val = origGetTotalPct.call(Platforms, p, co);
                        if (p && p.id) pctCache[p.id] = val;
                        return val;
                    } finally {
                        Platforms.getPlatformsOnMarket = saved;
                    }
                };

                // Vanilla wires row clicks to UI._selectPlatform (licenced)
                // or UI.buyPlatform → callback → UI._selectPlatform (un-
                // licenced). Both are overridden so the final pick sets the
                // port target and closes the picker instead of vanilla's
                // new-game mutation logic.
                UI._selectPlatform = function (platformId) {
                    for (var k = 0; k < targets.length; k++) {
                        if (targets[k].id === platformId) {
                            d.targetPlatform = targets[k];
                            _applyTargetPricing(d);
                            _refreshPlatformBtn();
                            _updatePreview();
                            _refreshBeginButtonState();
                            break;
                        }
                    }
                    _closePlatformPicker();
                };
                // Vanilla UI.buyPlatform looks the platform up in
                // company.availablePlatforms ∪ licencedPlatforms. For a
                // brand-new console the player has never had access to,
                // it's in neither list → vanilla silently no-ops and the
                // licence dialog never shows. Override to look up in the
                // targets array so the dialog fires for any port target.
                UI.buyPlatform = function (platformName, callback) {
                    var picked = null;
                    for (var k = 0; k < targets.length; k++) {
                        if (targets[k].name === platformName) { picked = targets[k]; break; }
                    }
                    if (!picked) {
                        if (callback) callback(false);
                        return;
                    }
                    // Vanilla dialog renders at z-index 6000 — well below
                    // the picker's 50101. Hide the picker (and backdrop)
                    // while the dialog is up, then show again on close so
                    // user can pick another platform if they cancel.
                    var pickerDlg = document.getElementById("acPortPickerDialog");
                    var pickerBd  = document.getElementById("acPortPickerBackdrop");
                    var prevPickerDisplay   = pickerDlg ? pickerDlg.style.display : null;
                    var prevBackdropDisplay = pickerBd  ? pickerBd.style.display  : null;
                    if (pickerDlg) pickerDlg.style.display = "none";
                    if (pickerBd)  pickerBd.style.display  = "none";
                    var restorePicker = function () {
                        if (pickerDlg) pickerDlg.style.display = prevPickerDisplay || "";
                        if (pickerBd)  pickerBd.style.display  = prevBackdropDisplay || "";
                    };

                    try {
                        // GameManager.buyPlatform charges the platform
                        // partner discount (partners.js), so the dialog
                        // shows the same price; this function replaces
                        // UI.buyPlatform and skips that file's wrapper.
                        var shownPrice = picked.licencePrize || 0;
                        try {
                            if (window.ACM && ACM.partners && ACM.partners.withPrices)
                                shownPrice = ACM.partners.withPrices(function () { return picked.licencePrize || 0; }, null, []) || 0;
                        } catch (eP) {}
                        var msg = "You require a developer license to be able to develop for this platform.<br/><br/> Do you want to pay <strong>{0}</strong> to acquire a license for the <strong>{1}</strong>?"
                            .localize().format(UI.getLongNumberString(shownPrice), picked.name);
                        var $dlg = $("#purchasePlatformDialog");
                        $dlg.find(".purchasePlatformMessage").html(PlatformShim.toStaticHtml(msg));
                        $dlg.dialog({
                            draggable: false, modal: true, resizable: false,
                            show: "fade",
                            // High enough to sit above the picker (50101).
                            zIndex: 60000,
                            open: function () {
                                $(this).siblings(".ui-dialog-titlebar").remove();
                                $(this).find(".cancelActionButton").clickExclOnce(function () {
                                    try { Sound.click(); } catch (e) {}
                                    $dlg.dialog("close");
                                    restorePicker();
                                    if (callback) callback(false);
                                });
                                $(this).find(".confirmActionButton").clickExclOnce(function () {
                                    try { Sound.click(); } catch (e) {}
                                    $dlg.dialog("close");
                                    // Guard against orphan-draft mutation:
                                    // if the workshop was closed (or a NEW
                                    // workshop opened) between this dialog
                                    // opening and the user clicking Confirm,
                                    // _workshopDraft no longer matches the
                                    // captured `d`. Don't burn the licence
                                    // and don't mutate the wrong draft.
                                    if (_workshopDraft !== d) {
                                        restorePicker();
                                        return;
                                    }
                                    try { GameManager.buyPlatform(picked); } catch (e) {}
                                    restorePicker();
                                    // The target is set and the picker
                                    // closed here. The vanilla callback would
                                    // otherwise call vanilla's UI._selectPlatform
                                    // (which crashes on null currentGame in
                                    // _updatePickPlatformButtonStates) so it
                                    // is deliberately NOT invoked.
                                    d.targetPlatform = picked;
                                    _applyTargetPricing(d);
                                    _refreshPlatformBtn();
                                    _updatePreview();
                                    _refreshBeginButtonState();
                                    _closePlatformPicker();
                                });
                                UI.maxFont("bolder", $(this).find(".windowTitle"), 34);
                            }
                        });
                    } catch (dialogErr) {
                        restorePicker();
                        if (window.ACM && ACM.logDebug) {
                            ACM.logDebug("port", "buyPlatform dialog failed: " + (dialogErr && dialogErr.message));
                        }
                        if (callback) callback(false);
                    }
                };
            } catch (mockErr) {
                // A mock application threw — restore immediately so the
                // game state isn't left half-patched.
                if (_pickerRestore) { _pickerRestore(); _pickerRestore = null; }
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "picker mock setup failed: " + (mockErr && mockErr.message));
                }
                _closePlatformPicker();
                return;
            }

            // Populate the list by calling vanilla pickPlatformClick.
            // It writes into $(".simplemodal-data").find(".listContainer")
            // which matches the dialog (because of the simplemodal-data class).
            // TAG's pickPlatformClick patch runs as a side effect and rewrites
            // rows into the tm-platform-item layout, pixel-identical to TAG's
            // New Game pick-platform list.
            try {
                UI.pickPlatformClick($('<div class="pickPlatformButton"></div>'));
            } catch (e) {
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "pickPlatformClick failed: " + (e && e.message));
                }
            }

            // Highlight the current selection after populate finishes.
            // Vanilla's .disabledButton state is preserved — same as New
            // Game, the player must save up to afford the licence for
            // expensive unlicenced platforms.
            setTimeout(function () {
                if (!d.targetPlatform) return;   // nothing selected yet
                $("#acPortPickerDialog .platformButton").each(function () {
                    var $btn = $(this);
                    var name = $btn.find(".tm-platform-title").first().text().trim() ||
                               $btn.find(".platformTitle").first().text().trim();
                    var t = byName[name];
                    if (t && t.id === d.targetPlatform.id) $btn.attr("data-selected", "1");
                });
            }, 0);
        }

        function _closePlatformPicker() {
            // Close any lingering licence-purchase dialog FIRST. The
            // dialog is a separate jQuery UI element with its own
            // confirm-handler closure pointing at this picker's draft —
            // if it's still open after the picker closes, clicking
            // Confirm would charge cash + mutate a now-orphan draft.
            try {
                var $licDlg = $("#purchasePlatformDialog");
                if ($licDlg.length && $licDlg.dialog && $licDlg.dialog("instance")) {
                    $licDlg.dialog("close");
                }
            } catch (e) {}
            if (_pickerRestore) { _pickerRestore(); _pickerRestore = null; }
            if (_pickerEscHandler) {
                document.removeEventListener("keydown", _pickerEscHandler, true);
                _pickerEscHandler = null;
            }
            var dlg = document.getElementById("acPortPickerDialog");
            if (dlg && dlg.parentNode) dlg.parentNode.removeChild(dlg);
            var bd = document.getElementById("acPortPickerBackdrop");
            if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
            // Legacy cleanup for the old simplemodal version (in case of
            // hot reload between sessions).
            var legacy = document.getElementById("acPortPicker");
            if (legacy && legacy.parentNode) legacy.parentNode.removeChild(legacy);
        }

        // Get the best-available image URL for a platform. Prefers ACM's
        // patched Platforms.getPlatformImage (handles imageUriDates for
        // platforms with multiple variants over time), falls back to iconUri.
        function _platformImageUrl(platform) {
            if (!platform) return "";
            try {
                if (typeof Platforms !== "undefined" && Platforms.getPlatformImage) {
                    var url = Platforms.getPlatformImage(platform, _currentWeek());
                    if (url) return url;
                }
            } catch (e) {}
            return platform.iconUri || "";
        }

        // Compute platform's market share % using vanilla's exact same
        // calc + format the picker uses, so the value on the Target
        // Platform button matches what the player sees inside the picker.
        // Returns a formatted string like "5.2 %" — the caller embeds it.
        function _platformMarketSharePct(platform) {
            if (!platform || !GameManager.company) return "0 %";
            try {
                if (typeof Platforms !== "undefined" && Platforms.getTotalMarketSizePercent &&
                    typeof UI !== "undefined" && UI.getPercentNumberString) {
                    var pct = Platforms.getTotalMarketSizePercent(platform, GameManager.company);
                    if (typeof pct === "number" && !isNaN(pct)) {
                        return UI.getPercentNumberString(pct);
                    }
                }
            } catch (e) {}
            return "0 %";
        }

        function _buildPreviewSection() {
            var section = document.createElement("div");
            section.className = "pw-section";
            section.innerHTML =
                '<div class="pw-preview">' +
                    '<div class="pw-previewRow"><span class="pw-previewLabel">' + _escape("Total cost:".localize()) + '</span> <span class="pw-previewValue" id="acPortPreviewCost">$0</span></div>' +
                    '<div class="pw-previewRow"><span class="pw-previewLabel">' + _escape("Duration:".localize()) + '</span> <span class="pw-previewValue" id="acPortPreviewDuration">--</span></div>' +
                '</div>';
            setTimeout(_updatePreview, 0);
            return section;
        }

        function _updatePreview() {
            var d = _workshopDraft;
            if (!d) return;
            var costEl = document.getElementById("acPortPreviewCost");
            var durEl = document.getElementById("acPortPreviewDuration");
            if (!costEl || !durEl) return;

            costEl.textContent = "$" + _formatMoney(_draftTotalCost(d));

            // Duration = max(task1, task2, task3) + polishWeeks. Fit IS factored
            // in here (matches _beginPort exactly). Empty slots use a mid-fit
            // guess (0.4) so the preview is not absurdly low or high before
            // staff are assigned. Preview matches _beginPort's stored
            // Training.duration. Actual game-time can be 10-25% shorter when
            // staff are Mentors (efficiency 1.15) because vanilla _doResearch
            // advances progress by `efficiency * baseTick` per tick. The
            // preview is intentionally conservative (assumes efficiency = 1.0)
            // instead of forecasting per-staff efficiency.
            var devSpeedMult = 1.0 - (d.devPct - 25) / 250;
            if (devSpeedMult < 0.5) devSpeedMult = 0.5;   // floor
            var sizeMult = _portSizeMult(d.sourceGame && d.sourceGame.gameSize) * _unlockSpeed(d);
            var maxTaskWeeks = 0;
            for (var i = 0; i < d.tasks.length; i++) {
                var task = d.tasks[i];
                var staff = d.assignments[i];
                var fit = staff ? _getStaffFitScore(staff, task) : 0.4;
                var taskWeeks = _predictTaskWeeks(task, fit, devSpeedMult, sizeMult);
                if (taskWeeks > maxTaskWeeks) maxTaskWeeks = taskWeeks;
            }
            var polishWeeks = Math.round(d.polishPct / 10);
            // Polish phase is timer-based (1 real week per polish-week),
            // so it adds to the task-phase total.
            var totalWeeks = Math.round(maxTaskWeeks + polishWeeks);
            durEl.textContent = "~{0} weeks".localize().format(totalWeeks);
        }

        // Vanilla game-time constant: SECONDS_PER_WEEK = 4 (codeNw.js:44181),
        // so 1 game week = 4000 ms of game time. Vanilla _doResearch
        // (codeNw.js:136923) advances progress by:
        //   deltaTime_eff = deltaTime - deltaTime/2 * (1 - efficiency)
        //                 = deltaTime * (1 + efficiency) / 2
        //   progress    += deltaTime_eff / duration * boostFactor
        // boostFactor is 1.0 when staff is not "onFire" (manual boost mode);
        // the preview assumes non-boosted since players rarely keep
        // boost active across an entire multi-week port.
        //
        // So actual_completion_weeks = duration_ms / efficiencyMult / 4000.
        var _VANILLA_MS_PER_WEEK = 4000;

        // Port pacing multiplier. >1.0 = ports take longer than the raw
        // formula predicts, so a port is a deliberate project rather than a
        // quick cash-in: at 2.0 ports were 18-22 % of the games from year 20
        // in the statistics, and 2.4 makes them 20 % longer still. With this AND the vanilla efficiency formula
        // above, preview math exactly equals vanilla's actual completion
        // time — no empirical calibration needed. Ports already running keep
        // the duration stored when they began.
        var _PORT_PACE = 2.4;

        // Training.duration is stored in game-time ms. duration =
        // raw_weeks × _PORT_PACE × _VANILLA_MS_PER_WEEK. _MS_PER_WEEK is
        // the combined factor kept as a single constant so the rest of
        // the file (which used to read this name) keeps working.
        var _MS_PER_WEEK = _VANILLA_MS_PER_WEEK * _PORT_PACE;

        // Source-game size multiplier on port task duration. A bigger game
        // has more content to adapt, so the port runs longer. Milder spread
        // than vanilla game-dev size scaling because a port reuses existing
        // work. Budget scales with size separately (see _getPortBudget).
        function _portSizeMult(gameSize) {
            switch (gameSize) {
                case "small": return 0.75;
                case "large": return 1.35;
                case "aaa":   return 1.75;
                default:      return 1.0;   // medium / unknown
            }
        }

        // Single-source-of-truth predictor: returns the GAME-time weeks a
        // task is expected to take given staff fit and source game size.
        // Efficiency is intentionally NOT factored in. The actual run is
        // now driven by the custom tick in _registerTaskTraining, which
        // advances progress by raw GameManager.gameTime elapsed instead of
        // vanilla's efficiency-adjusted deltaTime. That decoupling means a
        // staff member whose efficiency decays under load no longer drags
        // the port out past its estimate — predicted weeks IS the wall-clock
        // game-week count to completion.
        function _predictTaskWeeks(task, fit, devSpeedMult, sizeMult) {
            var raw = task.baseWeeks * (1.5 - fit) * devSpeedMult * (sizeMult || 1.0);
            return raw * _PORT_PACE;
        }

        // Build a unique port temp-id.
        function _newPortId() {
            return "port_" + Date.now() + "_" + Math.floor(Math.random() * 1000);
        }

        function _beginPort() {
            var d = _workshopDraft;
            if (!d) return;
            var company = GameManager.company;
            if (!company) return;

            // Target platform required. Begin Port should already be
            // disabled by _refreshBeginButtonState when none is picked,
            // but bail out before deducting cash in case of a click race.
            if (!d.targetPlatform || !d.targetPlatform.id) return;

            // Defensive slot-assignment check BEFORE cash is taken. Begin Port
            // should already be disabled by _refreshBeginButtonState when any
            // slot is empty, but bail out before deducting cash in case of a
            // race (fired-staff sweep, click during re-render, etc.).
            for (var ai = 0; ai < d.assignments.length; ai++) {
                if (!d.assignments[ai] || typeof d.assignments[ai].id === "undefined") return;
            }

            // Cash validation: use the actual cost (which may be up to
            // 3x budgetTotal when Master Port Pipeline is engaged).
            var actualCost = _draftTotalCost(d);
            if (typeof company.cash === "number" && company.cash < actualCost) {
                try {
                    var noFundsNotif = new Notification({
                        header: "Insufficient Funds",
                        text: "This port needs ${0}. You have ${1}. Lower the budget or wait until you have more cash.".localize()
                              .format(_formatMoney(actualCost), _formatMoney(Math.floor(company.cash))),
                        image: allconsoles2026_modPath + "/images/icons/disc.png"
                    });
                    noFundsNotif._acDescApplied = true;
                    noFundsNotif._acImgStamped = true;
                    company.notifications.push(noFundsNotif);
                } catch (e) {}
                return;
            }

            // Deduct cash up front.
            try { company.adjustCash(-actualCost, "Port: {0}".localize().format(d.sourceGame.title)); }
            catch (e) { company.cash -= actualCost; }

            // Build the port record.
            var portId = _newPortId();
            var devSpeedMult = 1.0 - (d.devPct - 25) / 250;
            if (devSpeedMult < 0.5) devSpeedMult = 0.5;
            // _resolveSourcePlatform picks the highest-tech source for
            // multi-platform releases, so the tech-gap calc uses the
            // most modern starting point.
            var srcPlat = _resolveSourcePlatform(d.sourceGame);
            var srcId = (srcPlat && srcPlat.id) ||
                        (d.sourceGame.platforms[0] && d.sourceGame.platforms[0].id);
            // Use typeof check (not `|| 0`) so techLevel = 0 stays 0 and a
            // missing techLevel falls through to a no-penalty match below.
            var hasTargetTier = (typeof d.targetPlatform.techLevel === "number");
            var hasSourceTier = (srcPlat && typeof srcPlat.techLevel === "number");
            // If either side is missing techLevel (uninstalled mod, custom
            // platform without techLevel, etc.), set BOTH tiers equal so
            // _getTechGapPenalty returns 0 (no penalty for unknowable gap).
            var targetTier, sourceTier;
            if (hasTargetTier && hasSourceTier) {
                targetTier = d.targetPlatform.techLevel;
                sourceTier = srcPlat.techLevel;
            } else if (hasTargetTier) {
                targetTier = d.targetPlatform.techLevel;
                sourceTier = targetTier;
            } else if (hasSourceTier) {
                targetTier = srcPlat.techLevel;
                sourceTier = srcPlat.techLevel;
            } else {
                targetTier = 0;
                sourceTier = 0;
            }
            var port = {
                tempId: portId,
                sourceGameId: d.sourceGame.id,
                sourcePlatformId: srcId,
                sourceTechLevel: sourceTier,
                targetPlatformId: d.targetPlatform.id,
                targetTechLevel: targetTier,
                startedWeek: _currentWeek(),
                budget: {
                    // Store the ACTUAL cost paid (1x baseline, or up to 3x
                    // baseline under Master Port Pipeline). Refund paths
                    // and history-panel Profit calc both read budget.total.
                    total: actualCost,
                    baseline: d.budgetTotal,
                    pipelineOverride: !!d.pipelineOverride,
                    devPct: d.devPct,
                    polishPct: d.polishPct,
                    hypePct: d.hypePct
                },
                tasks: [],
                polishWeeks: Math.round(d.polishPct / 10),
                polishPoints: 0,
                bugsRemaining: _bugsForSize(d.sourceGame.gameSize),
                customTitle: d.customTitle || null
            };

            var sizeMult = _portSizeMult(d.sourceGame && d.sourceGame.gameSize) * _unlockSpeed(d);
            // First pass: find the longest natural task duration (in real game-
            // weeks, including _PORT_PACE so it matches the preview formula).
            // Polish weeks add on top so the LOCK duration = full preview total.
            var maxNaturalWeeks = 0;
            for (var i2 = 0; i2 < d.tasks.length; i2++) {
                var fit2 = _getStaffFitScore(d.assignments[i2], d.tasks[i2]);
                var natural2 = _predictTaskWeeks(d.tasks[i2], fit2, devSpeedMult, sizeMult);
                if (natural2 > maxNaturalWeeks) maxNaturalWeeks = natural2;
            }
            var totalLockWeeks = maxNaturalWeeks + port.polishWeeks;
            port.totalLockWeeks = totalLockWeeks;
            // Per task: record its natural-fit duration (for any history-panel
            // breakdown that might want it) but the actual training duration
            // every task uses is the SAME totalLockWeeks — all three staff
            // stay occupied for the full estimated port window, finishing
            // simultaneously when the lock expires.
            for (var i = 0; i < d.tasks.length; i++) {
                var taskDef = d.tasks[i];
                var staff = d.assignments[i];
                var fit = _getStaffFitScore(staff, taskDef);
                var naturalWeeks = _predictTaskWeeks(taskDef, fit, devSpeedMult, sizeMult);
                if (naturalWeeks < 1) naturalWeeks = 1;
                port.tasks.push({
                    idx: i,
                    id: taskDef.id,
                    name: taskDef.name,
                    primary: taskDef.primary,
                    secondary: taskDef.secondary,
                    baseWeeks: taskDef.baseWeeks,
                    naturalWeeks: naturalWeeks,
                    durationWeeks: totalLockWeeks,
                    staffId: staff.id,
                    // Fit locked in at Begin Port. _finalizePort scores from
                    // this stored value; a live re-lookup at release scored 0
                    // for staff who left the company after their task was done.
                    fitScore: fit,
                    completed: false
                });
            }

            // Persist to company.flags before Training registration so save/load can find it.
            if (!company.flags) company.flags = {};
            if (!company.flags.activePorts) company.flags.activePorts = [];
            company.flags.activePorts.push(port);

            // Register and assign per-task Trainings.
            for (var j = 0; j < port.tasks.length; j++) {
                _registerTaskTraining(port, port.tasks[j]);
                _assignTrainingToStaff(port.tasks[j].staffId, _taskTrainingId(port.tempId, j));
            }

            // Notify and close. _acDescApplied prevents code_after.js's
            // notification interceptor from rewriting the text.
            try {
                var startText = 'Started porting "{0}" to {1}. Your team is on it.'.localize()
                                .format(d.sourceGame.title, d.targetPlatform.name);
                if (d.pipelineOverride) {
                    startText += " " + "Parallel Porting engaged: ${0} allocated across parallel budgets.".localize()
                                 .format(_formatMoney(actualCost));
                }
                var startNotif = new Notification({
                    header: "Port Started",
                    text: startText,
                    image: allconsoles2026_modPath + "/images/icons/disc.png"
                });
                startNotif._acDescApplied = true;
                startNotif._acImgStamped = true;
                company.notifications.push(startNotif);
            } catch (e) {}

            _closeWorkshop();
        }

        // Synthesize a bug count from game size for the polish phase to drain.
        function _bugsForSize(size) {
            if (size === "small")  return 15;
            if (size === "medium") return 40;
            if (size === "large")  return 120;
            if (size === "aaa")    return 300;
            return 40;
        }

        function _taskTrainingId(portId, taskIdx) {
            return "portTask_" + portId + "_" + taskIdx;
        }

        // (Polish phase is fully automatic now — no per-staff Training
        // entries, no _polishTrainingId helper.)

        // Register a per-task Training entry. Custom tick is back in —
        // without it vanilla _doTraining runs its skill-training spawn-
        // logic which plays the "trainingProgress" sound and permanently
        // boosts staff factors (technologyFactor / designFactor / etc.).
        // Port work is engineering work, not personal skill training, so
        // both the sound and the factor boosts are wrong here.
        //
        // The tick suppresses all of that and instead grants company RP
        // (the green currency) at a rate proportional to staff research
        // stat. Increments are batched into INTEGER chunks so the RP
        // counter visibly ticks up instead of holding a fractional value
        // hidden behind Math.floor on the display. A visible R bubble
        // per chunk is spawned so the player sees activity.
        //
        // Progress advancement is independent: vanilla _doResearch always
        // calls GameManager.increaseResearchProgress(this, f) AFTER
        // _doTraining, so the green bar still fills with no extra handling.
        // finishResearch fires the complete callback at progress = 1.
        function _registerTaskTraining(port, task) {
            var trainingId = _taskTrainingId(port.tempId, task.idx);
            // task.durationWeeks is now totalLockWeeks (real game-weeks of the
            // full port window). Convert directly via _VANILLA_MS_PER_WEEK;
            // _PORT_PACE is already baked into the per-task _predictTaskWeeks
            // value that fed totalLockWeeks.
            var targetMs = Math.max(4000, Math.round(task.durationWeeks * _VANILLA_MS_PER_WEEK));
            Training[trainingId] = {
                id: trainingId,
                name: task.name,
                // duration is kept equal to the target so vanilla's
                // increaseResearchProgress finds progress >= 1 at the right
                // moment and fires complete(). The custom tick pins progress
                // to (elapsed / target) every frame so staff efficiency
                // changes can no longer drag completion past the estimate.
                duration: targetMs,
                pointsCost: 0,
                basePoints: 8,
                isTraining: true,
                isSkillTraining: false,
                tF: 0.25, dF: 0.25, sF: 0.25, rF: 0.25,
                qF: 0,
                maxP: 500,
                v: false,
                canUse: function () { return false; },
                tick: function (character, deltaTime) {
                    var research = character.currentResearch;
                    if (!research) return;
                    // Anchor on the first tick; persisted on `task` (which
                    // lives in company.flags.activePorts so it survives
                    // save/load and the registration on re-load uses the
                    // stored timestamp instead of restarting the timer).
                    if (typeof task.startedAt !== "number") {
                        task.startedAt = GameManager.gameTime;
                    }
                    var elapsed = GameManager.gameTime - task.startedAt;
                    var fraction = elapsed / targetMs;
                    if (fraction < 0) fraction = 0;
                    if (fraction > 1) fraction = 1;
                    research.progress = fraction;
                    _accumulatePortRP(character, deltaTime, false);
                },
                complete: function (staff) {
                    _onPortTaskComplete(port.tempId, task.idx, staff);
                }
            };
        }

        // Shared RP-accumulation logic for task + polish trainings.
        // `isPolish` halves the rate (matches the design where polish is
        // less novel work than initial porting). RP added in integer
        // chunks so the displayed counter visibly increments.
        function _accumulatePortRP(character, deltaTime, isPolish) {
            if (!character || !character.currentResearch) return;
            var research = character.currentResearch;
            var rVal = (typeof character.getResearchSkillPoints === "function")
                ? character.getResearchSkillPoints()
                : Math.floor(500 * (character.researchFactor || 0));
            // Floor of 100 research treated as "1 RP/week minimum" so even
            // a fresh hire generates visible progress during a port.
            var divisor = isPolish ? 400 : 200;
            var rpPerWeek = rVal > 0 ? Math.max(1, Math.round(rVal / divisor)) : 0;
            if (rpPerWeek <= 0) return;
            if (!research._acRpAccum) research._acRpAccum = 0;
            // deltaTime is in vanilla game-time ms (efficiency-adjusted by
            // _doResearch). 1 game week = _VANILLA_MS_PER_WEEK (4000). Using
            // _MS_PER_WEEK here would halve the intended RP rate because
            // _MS_PER_WEEK = _VANILLA_MS_PER_WEEK × _PORT_PACE.
            research._acRpAccum += rpPerWeek * (deltaTime / _VANILLA_MS_PER_WEEK);
            if (research._acRpAccum >= 1) {
                var chunk = Math.floor(research._acRpAccum);
                research._acRpAccum -= chunk;
                var co = GameManager.company;
                if (!co) return;
                // The R bubble is the credit: vanilla adds the amount to
                // company.researchPoints when the bubble lands (the same
                // path research and the R&D lab use), so a direct add here
                // paid every chunk twice (audit 2026-09-07: 2 RP became 4).
                // The direct add only remains as the fallback when no
                // bubble could be spawned.
                var spawned = false;
                try { character.spawnPoints(chunk, "r"); spawned = true; } catch (e) {}
                if (!spawned) {
                    co.researchPoints = (co.researchPoints || 0) + chunk;
                    try { VisualsManager.updatePoints(); } catch (e) {}
                    try { VisualsManager.pulsePointsDisplay("r"); } catch (e) {}
                }
            }
        }

        // Assign a Training (by id) to a specific staff member, starting the green bar.
        // Uses the same pattern as events.js:625 (the 1983-crash licensing project) --
        // vanilla's GameManager.research(trainingDef, "training") reads
        // GameManager.uiSettings.selectedChar to pick which staff gets it, so the
        // selectedChar is temporarily set to the target staff and restored afterwards.
        function _assignTrainingToStaff(staffId, trainingId) {
            var staff = _findStaff(staffId);
            if (!staff) return;
            var trainingDef = Training[trainingId];
            if (!trainingDef) return;
            var prevSelected = GameManager.uiSettings && GameManager.uiSettings.selectedChar;
            try {
                if (!GameManager.uiSettings) GameManager.uiSettings = {};
                GameManager.uiSettings.selectedChar = staff.id;
                GameManager.research(trainingDef, "training");
            } catch (e) {
                // No fallback path: the old manual currentResearches push
                // skipped vanilla's startWorking() / overlay setup, so the
                // staff state was inconsistent and the training would
                // never tick. If GameManager.research itself throws, log
                // and let the port stall — better than silent corruption.
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "_assignTrainingToStaff: GameManager.research threw: " + (e && e.message));
                }
            }
            try {
                if (GameManager.uiSettings) GameManager.uiSettings.selectedChar = prevSelected;
            } catch (eRestore) {}
        }

        function _findStaff(staffId) {
            var co = GameManager.company;
            if (!co || !co.staff) return null;
            for (var i = 0; i < co.staff.length; i++) {
                if (String(co.staff[i].id) === String(staffId)) return co.staff[i];
            }
            return null;
        }

        // Review-window race guard: vanilla's "{Reviews}" notification reads
        // company.gameLog.last() when the window OPENS, so two ports
        // finalized within the same tick would both show the game that was
        // pushed last. Only one finalize is allowed per game-week; later
        // ports set readyToFinalize and the weekly sweep releases them one
        // at a time.
        // Module-global, so it MUST be reset whenever the active company
        // changes. GameManager.gameTime restarts from the loaded save's
        // clock: finalizing a port in a late save and then loading an early
        // one left a future timestamp here, making the difference negative
        // and blocking every port finalize for as many game years as the
        // gap. Reset on new game and load (see the hooks at the bottom of
        // this file); the throttle window itself is unchanged.
        var _lastFinalizeAt = -1e15;
        function _resetFinalizeThrottle() { _lastFinalizeAt = -1e15; }
        function _canFinalizeNow() {
            try { return (GameManager.gameTime - _lastFinalizeAt) > _VANILLA_MS_PER_WEEK; }
            catch (e) { return true; }
        }

        function _onPortTaskComplete(portId, taskIdx, staff) {
            var port = _findPort(portId);
            if (!port) return;
            var task = port.tasks[taskIdx];
            if (!task) return;
            task.completed = true;

            // Remove the per-task Training entry from the namespace (cleanup).
            delete Training[_taskTrainingId(portId, taskIdx)];

            // Check if all 3 tasks are done.
            var allDone = true;
            for (var i = 0; i < port.tasks.length; i++) {
                if (!port.tasks[i].completed) { allDone = false; break; }
            }
            if (!allDone) return;

            // All tasks done. Each task ran for `totalLockWeeks` (the full
            // estimated port window including polish budget), so polish work
            // is credited up-front here and the port finalises immediately.
            // No separate polish phase — staff are kept busy the whole time,
            // matching what the preview duration promises the player.
            if (!port.finalized) {
                var pwCount = (typeof port.polishWeeks === "number" && isFinite(port.polishWeeks)) ? port.polishWeeks : 0;
                port.polishPoints = Math.min(100, pwCount * 10);
                port.bugsRemaining = Math.max(0, (port.bugsRemaining || 0) - pwCount * 3);
                if (_canFinalizeNow()) {
                    port.finalized = true;
                    _finalizePort(port);
                } else {
                    // Another port finalized within the last game-week; defer
                    // to the weekly sweep so its review window renders the
                    // right game before this one is pushed to gameLog.
                    port.readyToFinalize = true;
                }
            }
        }

        function _findPort(portId) {
            var co = GameManager.company;
            if (!co || !co.flags || !co.flags.activePorts) return null;
            for (var i = 0; i < co.flags.activePorts.length; i++) {
                if (co.flags.activePorts[i].tempId === portId) return co.flags.activePorts[i];
            }
            return null;
        }

        // Polish phase is fully automatic — no staff re-engagement, no
        // Training entries. weekProceeded counts down the polish weeks
        // and accumulates polishPoints / bug-drain. _finalizePortIfDone
        // takes over when the wait expires.
        function _advancePolishPhase(port) {
            if (!port.polishStarted) return;
            if (port.finalized) return;
            // NaN guard: a corrupt save / mod tamper could leave polishWeeks
            // non-numeric, which would make `now - start >= NaN` always
            // false and the port would never finalize. Default to 0 →
            // finalize immediately on next tick.
            if (typeof port.polishWeeks !== "number" || !isFinite(port.polishWeeks) || port.polishWeeks < 0) {
                port.polishWeeks = 0;
            }
            var now = _currentWeek();
            // Per-week side effects from the original tick formula:
            //   bugs:  -3 per week
            //   polish: +10 per week (cap 100). 10/week × max 10 weeks
            //   makes the cap reachable. With the old 5/week the
            //   max polishPoints was 50 → polishBonus capped at +0.50
            //   instead of the intended +1.00 from polishPoints/100.
            // Off-by-one fix: seed _lastPolishTick one week BEFORE
            // polishStartedWeek so the very first weekProceeded tick
            // processes 1 week of polish instead of 0.
            if (port._lastPolishTick === undefined) port._lastPolishTick = port.polishStartedWeek - 1;
            var weeksToProcess = now - port._lastPolishTick;
            // Total accrual is capped at polishWeeks: the -1 seed makes the
            // first tick process one week, and without the cap the tick that
            // lands on the finalize boundary would credit polishWeeks+1
            // weeks of points/bug-fixes (the unified path credits exactly
            // polishWeeks).
            var processed = (typeof port._polishProcessed === "number") ? port._polishProcessed : 0;
            var remaining = port.polishWeeks - processed;
            if (weeksToProcess > remaining) weeksToProcess = remaining;
            if (weeksToProcess > 0) {
                port._lastPolishTick = now;
                port._polishProcessed = processed + weeksToProcess;
                port.bugsRemaining -= 3 * weeksToProcess;
                if (port.bugsRemaining < 0) port.bugsRemaining = 0;
                port.polishPoints += 10 * weeksToProcess;
                if (port.polishPoints > 100) port.polishPoints = 100;
            }
            // Polish window elapsed: hand the port to the weekly sweep's
            // single finalize slot instead of finalizing inline (review-
            // window race guard).
            if (now - port.polishStartedWeek >= port.polishWeeks) {
                port.readyToFinalize = true;
            }
        }

        // Build 4 reviewer entries whose scores average to finalScore.
        // Mirrors vanilla review structure (codeNw.js review functions).
        // Reviewer scores are jittered +/-1 around finalScore, clamped 1-10,
        // then the last one is adjusted so sum/4 = finalScore exactly.
        // portGame is required so each reviewer's message can be routed
        // through Reviews.getGenericReviewMessage (patched in code_after.js)
        // and pick up the COMMON + PORT pool when the 50/50 dice rolls mod-side.
        // portGame.flags.portOf must be set before this is called or the
        // patch won't classify it as a port.
        function _synthesizeReviews(finalScore, portGame) {
            // Vanilla reviewer names (codeNw.js Reviews.getReviews). Using
            // the same strings means TAG/vanilla review UI render the
            // reviewer subtitle the same way as a normal release.
            var reviewers = ["Star Games", "Informed Gamer", "Game Hero", "All Games"];
            // Tighter jitter (±0.75) plus an absolute ±2 clamp on the
            // balancing reviewer so 4 reviewers cannot disagree by more than
            // a couple of category steps. Avoids the dissonant "One of the
            // best" + "Below average" mix on the same port.
            var maxDelta = 2;
            var minR = Math.max(1, Math.round(finalScore - maxDelta));
            var maxR = Math.min(10, Math.round(finalScore + maxDelta));
            var scores = [];
            var sum = 0;
            // At extreme scores (10 or 1) the balancing 4th reviewer
            // can't pull the average to the target because it'd need a
            // value outside the 1-10 range. Force the first 3 reviewers
            // to the extreme so the 4th can match. Without this a
            // "true 10" port could average to 9.x and show "Great game"
            // reviews instead of "One of the best".
            var forceFixed = -1;
            if (finalScore >= 9.5) forceFixed = 10;
            else if (finalScore <= 1.5) forceFixed = 1;
            for (var i = 0; i < 3; i++) {
                var s;
                if (forceFixed >= 0) {
                    s = forceFixed;
                } else {
                    var jitter = (Math.random() - 0.5) * 1.5;
                    s = Math.round(finalScore + jitter);
                    if (s < minR) s = minR;
                    if (s > maxR) s = maxR;
                }
                scores.push(s);
                sum += s;
            }
            // Last reviewer balances toward the target average but stays
            // within the same ±2 envelope as the others.
            var last = Math.round(finalScore * 4 - sum);
            if (last < minR) last = minR;
            if (last > maxR) last = maxR;
            scores.push(last);

            // 0/10 easter egg mirror — same trigger as the afterGameReview
            // hook in code_after.js (all four reviewers gave 1, 50% chance
            // one drops to 0). Ports do not fire afterGameReview, so without
            // this their 1/10 disasters can never bottom out at 0.
            var _allOnes = true;
            for (var _ai = 0; _ai < scores.length; _ai++) {
                if (scores[_ai] !== 1) { _allOnes = false; break; }
            }
            if (_allOnes && Math.random() < 0.50) {
                scores[Math.floor(Math.random() * scores.length)] = 0;
                var _co = GameManager && GameManager.company;
                if (_co) { if (!_co.flags) _co.flags = {}; _co.flags.zeroOutOfTenReceived = true; }
            }

            var reviews = [];
            // Message dedupe across the four reviewers. Vanilla's getReviews
            // rerolls on collisions (weakIndexOf); the port path built each
            // message independently, so two reviewers could print the same
            // line in one window. Up to 5 rerolls per reviewer; a repeat can
            // still slip through when the score-bucket pool is small, which
            // matches vanilla's own weak guarantee.
            var usedMessages = [];
            for (var j = 0; j < 4; j++) {
                var msg = _portReviewMessage(portGame, scores[j]);
                for (var attempt = 0; attempt < 5 && usedMessages.indexOf(msg) !== -1; attempt++) {
                    msg = _portReviewMessage(portGame, scores[j]);
                }
                usedMessages.push(msg);
                reviews.push({
                    // Vanilla UI.showReviewWindow reads `reviewerName`
                    // (codeNw.js:589108): `"... {0}".format(b.reviewerName)`.
                    // Using the wrong field made the subtitle render as
                    // the unfilled literal "... {0}". Keep both names so
                    // any consumer expecting either works.
                    reviewer: reviewers[j],
                    reviewerName: reviewers[j],
                    score: scores[j],
                    message: msg
                });
            }
            return reviews;
        }

        // Per-reviewer message picker. Delegates to vanilla's
        // Reviews.getGenericReviewMessage which is patched in code_after.js
        // to roll a 50/50 between vanilla strings and the COMMON + PORT
        // pool (window.ACM.reviewPools). portGame.flags.portOf must be set
        // before _synthesizeReviews is called so the patch routes through
        // the port-flavoured pool. Falls back to a trivial vanilla-style
        // string if the patch / pool helper aren't available (defensive
        // — should not happen at runtime).
        function _portReviewMessage(portGame, score) {
            try {
                if (typeof Reviews !== "undefined" &&
                    typeof Reviews.getGenericReviewMessage === "function") {
                    return Reviews.getGenericReviewMessage(portGame, score);
                }
                if (window.ACM && typeof window.ACM.pickReviewMessage === "function") {
                    return window.ACM.pickReviewMessage(portGame, score);
                }
            } catch (e) {}
            var s = Math.round(score); if (s < 0) s = 0; if (s > 11) s = 11;
            return ["0 out of 10.", "Bad.", "Below average.", "Mediocre.", "Mediocre.",
                    "Decent enough.", "Decent enough.", "Solid.", "Great game.",
                    "Almost perfect.", "One of the best.", "11 out of 10."][s].localize();
        }

        function _finalizePort(port) {
            var co = GameManager.company;
            if (!co) return;
            try { _lastFinalizeAt = GameManager.gameTime; } catch (e) {}

            // Helper: drop this port from activePorts so it never lingers.
            // Called on any abort path so save state doesn't accumulate
            // "finalized but never removed" ports that the weekly sweep
            // would otherwise re-process forever.
            function _spliceActivePort() {
                if (co.flags && co.flags.activePorts) {
                    for (var ck = co.flags.activePorts.length - 1; ck >= 0; ck--) {
                        if (co.flags.activePorts[ck] === port ||
                            co.flags.activePorts[ck].tempId === port.tempId) {
                            co.flags.activePorts.splice(ck, 1);
                        }
                    }
                }
            }
            function _abortRefund(reason) {
                _spliceActivePort();
                // Guard against corrupt port records: port.budget could be
                // null/undefined or .total could be NaN. Skip the refund if
                // the amount is not a valid positive number — better to lose
                // the refund silently than throw inside the abort path.
                var refundAmt = (port && port.budget && typeof port.budget.total === "number" && isFinite(port.budget.total) && port.budget.total > 0)
                    ? port.budget.total : 0;
                if (refundAmt > 0) {
                    try {
                        if (typeof co.adjustCash === "function") {
                            co.adjustCash(refundAmt, "Port refund: {0}".localize().format(reason ? reason.localize() : ""));
                        } else {
                            co.cash += refundAmt;
                        }
                    } catch (e) {}
                }
                try {
                    var abortNotif = new Notification({
                        header: "Port Cancelled",
                        text: "A port could not be released: {0}. The port budget has been refunded.".localize()
                              .format((reason || "missing data").localize()),
                        image: allconsoles2026_modPath + "/images/icons/disc.png"
                    });
                    abortNotif._acDescApplied = true;
                    abortNotif._acImgStamped = true;
                    co.notifications.push(abortNotif);
                } catch (e) {}
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "finalize aborted: " + (reason || "?"));
                }
            }

            var sourceGame = co.getGameById(port.sourceGameId);
            if (!sourceGame) { _abortRefund("source game missing"); return; }
            // Resolve target platform from BOTH Platforms.allPlatforms and
            // company.licencedPlatforms — player-built custom consoles live
            // only in licencedPlatforms (vanilla createConsole never pushes
            // them to allPlatforms). The picker already merges both via
            // _getPortableTargetPlatforms, so a port can be started against
            // a custom console; finalize has to look in the same two places
            // or the port aborts with a refund right at the end.
            var targetPlatform = null;
            for (var i = 0; i < Platforms.allPlatforms.length; i++) {
                if (Platforms.allPlatforms[i].id === port.targetPlatformId) {
                    targetPlatform = Platforms.allPlatforms[i];
                    break;
                }
            }
            if (!targetPlatform && co.licencedPlatforms) {
                for (var li = 0; li < co.licencedPlatforms.length; li++) {
                    var _lp = co.licencedPlatforms[li];
                    if (_lp && _lp.id === port.targetPlatformId) {
                        targetPlatform = _lp;
                        break;
                    }
                }
            }
            if (!targetPlatform) { _abortRefund("target platform missing"); return; }

            // Compute final score. `|| 5` guards against the rare edge
            // case where the helper returns 0 for a source with empty
            // reviews and score 0.
            var baseScore = 5;
            if (typeof ACM !== "undefined" && ACM.getAverageGameScore) {
                baseScore = ACM.getAverageGameScore(sourceGame) || 5;
            } else if (typeof sourceGame.score === "number" && sourceGame.score > 0) {
                baseScore = sourceGame.score;
            }
            var techGap = _getTechGapPenalty(port.sourceTechLevel, port.targetTechLevel);
            var avgFit = 0;
            var taskCount = (port.tasks && port.tasks.length) || 0;
            for (var j = 0; j < taskCount; j++) {
                var t = port.tasks[j];
                if (typeof t.fitScore === "number" && isFinite(t.fitScore)) {
                    // Fit as it was when the port started (stored at Begin
                    // Port). The live lookup below is only a fallback for
                    // ports begun before fitScore existed; it scores 0 for
                    // staff who have since left the company.
                    avgFit += t.fitScore;
                } else {
                    avgFit += _getStaffFitScore(_findStaff(t.staffId), t);
                }
            }
            // Corrupt save with empty tasks: treat as neutral fit instead of NaN.
            avgFit = taskCount > 0 ? avgFit / taskCount : 0.5;
            // A poorly made port costs more than a well made one gains: the
            // bad side of staff fit and polish is steeper. Staff fit keeps its
            // scale down to 0.4, where the workshop starts labelling a fit
            // "Poor" (-0.06), and below that falls to -1.0 at 0 (0.2 costs
            // -0.53). Polish keeps its scale down to the workshop's default of
            // 30 points (-0.4), and below that falls to -2.0 at 0. The good side stays
            // small because sourceCap keeps a port at its source's score
            // anyway.
            var fitBonus = avgFit >= 0.4 ? (avgFit - 0.5) * 0.6 : -0.06 - (0.4 - avgFit) / 0.4 * 0.94;
            var polishPoints = (typeof port.polishPoints === "number" && isFinite(port.polishPoints)) ? port.polishPoints : 0;
            //   polishPoints   0 →  -2.0 (skipping polish hurts)
            //   polishPoints  30 →  -0.4 (the workshop's default split)
            //   polishPoints  50 →   0   (neutral)
            //   polishPoints 100 →  +1.0 (max polish through Parallel Porting)
            var polishBonus = polishPoints >= 30 ? (polishPoints - 50) / 50 : -0.4 - (30 - polishPoints) / 30 * 1.6;

            // Target platform × game genre/audience fit. Asymmetric around the
            // neutral weight of 0.8 — good fit rewards lightly, bad fit punishes
            // hard. Per axis:
            //   weight 1.0 (great)   → (1.0 - 0.8) * 2  = +0.4
            //   weight 0.8 (neutral) → 0
            //   weight 0.6 (worst)   → (0.6 - 0.8) * 10 = -2.0
            // Stacked across genre + audience axes: best case +0.8, worst case
            // -4.0. Topic × genre is NOT re-applied — already baked into the
            // source game's score. Mod-internal floor on weights is 0.6
            // (see CLAUDE.md note), so this stays bounded.
            var GENRE_IDX = { Action:0, Adventure:1, RPG:2, Simulation:3, Strategy:4, Casual:5 };
            var AUDIENCE_IDX = { young:0, everyone:1, mature:2 };
            function _platformFitAxis(weight) {
                var d = weight - 0.8;
                return d >= 0 ? d * 2 : d * 10;
            }
            var platformFitBonus = 0;
            // Stored alongside the bonus for the fit-cap step below — the
            // cap reads these weights directly so it stays in sync if either
            // side of the fit math evolves later. Defaults of 1.0 = neutral
            // (no cap applied) when sourceGame is missing genre/audience.
            var capGenreWeight = 1.0;
            var capAudWeight = 1.0;
            try {
                var genreId = sourceGame.genre && (sourceGame.genre.id || sourceGame.genre);
                var gi = GENRE_IDX[genreId];
                if (gi !== undefined && targetPlatform.genreWeightings) {
                    var pgw = targetPlatform.genreWeightings[gi];
                    if (typeof pgw === "number") {
                        platformFitBonus += _platformFitAxis(pgw);
                        capGenreWeight = pgw;
                    }
                }
                var audKey = (sourceGame.targetAudience || "").toLowerCase();
                var ai = AUDIENCE_IDX[audKey];
                if (ai !== undefined && targetPlatform.audienceWeightings) {
                    var paw = targetPlatform.audienceWeightings[ai];
                    if (typeof paw === "number") {
                        platformFitBonus += _platformFitAxis(paw);
                        capAudWeight = paw;
                    }
                }
            } catch (e) {}

            var noise = (Math.random() - 0.5) * 0.4;
            var finalScore = baseScore + techGap + fitBonus + polishBonus + platformFitBonus + noise;

            // Less Competition niche boost (Layer 1 from nichePlatforms.js).
            // Ports skip Reviews.rateGame, so the patch there never fires
            // for ports. Apply the same per-platform-min boost here.
            var lessCompBoost = 0;
            try {
                if (typeof ACM !== "undefined" && ACM.countActivePlatformGames && ACM.getLessCompetitionBoost) {
                    var activeCount = ACM.countActivePlatformGames(targetPlatform.name, co);
                    lessCompBoost = ACM.getLessCompetitionBoost(activeCount) || 0;
                    finalScore += lessCompBoost;
                }
            } catch (e) {}

            // Hard score ceiling based on platform's genre/audience fit.
            // Polish, staff fit and niche bonuses can't push past this cap —
            // a fundamentally wrong-fit port should flop regardless of how
            // well executed the work is. Genre weighted heavier (12) than
            // audience (6): a kids console can't sell an Action game even
            // with a kid audience. Floor of 1 so the cap never inverts the
            // 1-10 range. capGenreWeight / capAudWeight default to 1.0
            // (neutral, no cap) when the game lacks genre/audience or the
            // target platform lacks the weightings array.
            var fitCap = 10
                - 12 * Math.max(0, 1 - capGenreWeight)
                - 6 * Math.max(0, 1 - capAudWeight);
            if (fitCap < 1) fitCap = 1;
            if (finalScore > fitCap) finalScore = fitCap;

            // A port can match the original's reviews, not beat them. Without
            // the cap the statistics had ports at 8.6-9.6 against 7.4-7.7 for
            // originals of the same era and size, and 32 of the 77 games at
            // 10/10 were ports: staff fit, polish and platform fit added up to
            // +2.4 on top of the source. With the cap they only win back the
            // tech-gap and fit penalties. The niche
            // platform's Less Competition boost (up to +0.4) may still lift
            // a port above its source, so porting to an empty niche platform
            // keeps its reward.
            var sourceCap = baseScore + lessCompBoost;
            if (finalScore > sourceCap) finalScore = sourceCap;

            // Diagnostic: surface the per-component breakdown in the error
            // log viewer (! icon, bottom-right) so a player can verify the
            // platformFit / techGap / polish math against what they expect.
            // Routed through ACM.logDebug which routes into errorRecovery's
            // log without raising a CustomAlert.
            try {
                if (window.ACM && ACM.logDebug) {
                    var _genreLabel = (sourceGame.genre && sourceGame.genre.id) || sourceGame.genre || "?";
                    var _audLabel = sourceGame.targetAudience || "?";
                    ACM.logDebug("port",
                        "score breakdown for \"" + sourceGame.title + "\" -> " + targetPlatform.name +
                        " | base=" + baseScore.toFixed(2) +
                        " | techGap=" + techGap.toFixed(2) +
                        " | staffFit=" + fitBonus.toFixed(2) +
                        " | polish=" + polishBonus.toFixed(2) +
                        " | platformFit=" + platformFitBonus.toFixed(2) +
                        " (genre=" + _genreLabel + " w=" + capGenreWeight.toFixed(2) +
                        ", audience=" + _audLabel + " w=" + capAudWeight.toFixed(2) + ")" +
                        " | lessComp=" + lessCompBoost.toFixed(2) +
                        " | noise=" + noise.toFixed(2) +
                        " | fitCap=" + fitCap.toFixed(2) +
                        " | sourceCap=" + sourceCap.toFixed(2) +
                        " | final=" + finalScore.toFixed(2));
                }
            } catch (eLog) {}

            if (finalScore < 1) finalScore = 1;
            if (finalScore > 10) finalScore = 10;
            finalScore = Math.round(finalScore * 100) / 100;

            // Build new gameLog entry.
            // Vanilla uses GameManager.getGUID() for unique game ids (codeNw.js:49).
            // Vanilla caps hype effect at 500 in Sales (codeNw.js:505 uses
            // Math.min(500, g.hypePoints) / 500). Cap here too so the UI cannot
            // show a higher hype value than the game actually uses.
            var hypePoints = Math.min(500, Math.round(port.budget.hypePct * 4));
            // Defensive: if finalScore went NaN somewhere, fall back to 5 to avoid
            // propagating NaN through Sales.calculateSales and downstream UI.
            var finalScoreClean = (typeof finalScore === "number" && isFinite(finalScore)) ? finalScore : 5;
            var scoreInt = Math.max(1, Math.min(10, Math.round(finalScoreClean)));

            // Use vanilla's Game constructor so the entry has .save(), all the
            // numeric fields initialised (so Sales/UI never see undefined), and
            // matches every other gameLog entry in shape. Constructing as a
            // plain literal previously meant autosave crashed on
            // `gameLog[i].save()` and any vanilla code that reads e.g.
            // `game.salesCashLog.length` blew up.
            //
            // The constructor STEALS conferenceHype: vanilla Game(a) does
            // `a.conferenceHype && (this.hypePoints = a.conferenceHype,
            //  a.conferenceHype = Math.floor(a.conferenceHype / 3))`. That
            // would silently consume 2/3 of any G3 hype the player built
            // up for their next regular game. Save and restore it.
            var _prevConfHype = co.conferenceHype;
            var portGame = (typeof Game === "function") ? new Game(co) : {};
            co.conferenceHype = _prevConfHype;
            // Constructor already assigns a fresh GUID via getGUID(); no
            // need to re-assign.
            // Title: use the player's custom title from the workshop if set,
            // otherwise auto-suffix "Port #N" so multiple ports of the same
            // source stay distinguishable. N counts ports already in gameLog
            // (this port is N+1).
            if (port.customTitle && typeof port.customTitle === "string" && port.customTitle.replace(/\s+/g, " ").trim().length > 0) {
                portGame.title = port.customTitle.replace(/\s+/g, " ").trim();
            } else {
                var _existingPortCount = 0;
                if (co.gameLog) {
                    for (var _pc = 0; _pc < co.gameLog.length; _pc++) {
                        var _pcg = co.gameLog[_pc];
                        if (_pcg && _pcg.flags && _pcg.flags.portOf === sourceGame.id) {
                            _existingPortCount++;
                        }
                    }
                }
                portGame.title = sourceGame.title + " Port #" + (_existingPortCount + 1);
            }
            portGame.genre = sourceGame.genre;
            portGame.secondGenre = sourceGame.secondGenre;
            portGame.topic = sourceGame.topic;
            portGame.gameSize = sourceGame.gameSize;
            portGame.targetAudience = sourceGame.targetAudience;
            // Carry the source's engine. A vanilla game holds a live
            // `engine` REFERENCE; Game.save writes engine_id from it and
            // Company.load rehydrates it. There is no `engineId` property
            // on a normal game, so copying that alone gave the port no
            // engine at all: the history panel's Engine card was blank and
            // the port never counted towards its engine's statistics (the
            // Old Engine sale among them). Ports are re-releases, so they
            // share the source's engine identity. engineId is still copied
            // when present, for saves that may carry the legacy field.
            if (sourceGame.engine) {
                portGame.engine = sourceGame.engine;
            }
            if (typeof sourceGame.engineId !== "undefined") {
                portGame.engineId = sourceGame.engineId;
            }
            // Push the LIVE Platforms.allPlatforms reference, not a stub.
            // Sales.calculateSales / Platforms.getMarketSizeForWeek / niche /
            // platform-seller all read techLevel, isCustom, startAmount,
            // marketKeyPoints etc. directly off the platform object. A stub
            // with only {id, name} would produce NaN sales. Vanilla itself
            // pushes the live object; PlatformsSerializer reduces it to {id}
            // on save and rehydrates on load.
            portGame.platforms = [targetPlatform];
            portGame.score = scoreInt;
            // portGame.flags.portOf must exist BEFORE _synthesizeReviews so
            // the patched Reviews.getGenericReviewMessage routes through the
            // PORT pool. The flag is re-asserted below alongside the other
            // port metadata (techGap, polish, etc.); setting it twice is
            // harmless — value is identical.
            portGame.flags = portGame.flags || {};
            portGame.flags.portOf = port.sourceGameId;
            portGame.reviews = _synthesizeReviews(finalScoreClean, portGame);
            portGame.hypePoints = hypePoints;
            // Match vanilla General.releaseGame's convention of "released
            // next week" so downstream weekly hooks see the correct delta.
            portGame.releaseWeek = _currentWeek() + 1;
            // GameState.released is what vanilla General.releaseGame sets.
            if (typeof GameState !== "undefined") portGame.state = GameState.released;
            // Carry residual bugs from the port's polish phase to the
            // released game so the history-panel bug count reflects the
            // polish work (polish drains 3 bugs/week from
            // `_bugsForSize(gameSize)`). Without this `portGame.bugs` was
            // hard-set to 0 regardless of how much polish ran.
            portGame.bugs = Math.max(0, Math.round(port.bugsRemaining || 0));
            portGame.freeBugCount = 0;
            // `costs` powers the history-panel Profit and Cost-to-Make
            // displays (revenue - costs). The Game constructor already
            // sets this to 0, but defensively re-set in case a vanilla
            // path (MMO maintenance, etc.) ran with undefined fields
            // and propagated NaN before this point. Sets a reasonable
            // proxy: the port budget the player paid. Profit = revenue
            // - budget, so the player sees the actual port margin.
            portGame.costs = (typeof port.budget === "object" && typeof port.budget.total === "number" && isFinite(port.budget.total))
                ? port.budget.total : 0;
            portGame.revenue = 0;
            portGame.fans = 0;
            portGame.currentSalesCash = 0;
            portGame.totalSalesCash = 0;
            portGame.unitsSold = 0;
            // amountSold is the save-format alias for unitsSold —
            // Game.save reads this.unitsSold and writes a.amountSold; there
            // is no live this.amountSold property.
            portGame.soldOut = false;
            // Empty features array — vanilla Game constructor leaves
            // this undefined, but Sales.calculatePiracyPenalty does
            // `g.features.first(...)` which throws if undefined. With
            // Pirate Mode (Light is default-on), Sales.calculateSales
            // would crash silently and ship the port with zeroed sales.
            portGame.features = sourceGame.features ? sourceGame.features.slice() : [];
            // Empty featureLog so vanilla UI.showPostMortemComplete
            // (codeNw.js:1128) can call .filter() on it without
            // throwing. Vanilla Game constructor sets featureLog=null;
            // post-mortem assumes the array exists.
            portGame.featureLog = [];
            // missionLog also defaults to [] in constructor but a
            // post-mortem-style code path may .map() it; defensive.
            if (!portGame.missionLog) portGame.missionLog = [];
            // Mark post-mortem as completed so canDoPostMortem() returns
            // false — ports don't have meaningful per-feature insights
            // anyway, and this prevents the report-on-port flow from
            // hitting other null fields.
            portGame.flags = portGame.flags || {};
            portGame.flags.postMortemCompleted = true;
            // TAG's gamehistory.js renders a per-stage D/T/S slider chart
            // by reading either game.flags.tmSliderPercentages OR falling
            // back to game.featureLog.filter(...)[0].duration. Copy the
            // source game's slider percentages so the port shows the same
            // dev-stage chart as the original (ports inherit the design
            // choices made for the source). Deep-clone the inner arrays
            // so future mutations on either game don't bleed.
            var _srcSliders = sourceGame.flags && sourceGame.flags.tmSliderPercentages;
            if (_srcSliders && _srcSliders.stage1 && _srcSliders.stage2 && _srcSliders.stage3) {
                portGame.flags.tmSliderPercentages = {
                    stage1: _srcSliders.stage1.slice(),
                    stage2: _srcSliders.stage2.slice(),
                    stage3: _srcSliders.stage3.slice()
                };
            } else {
                // Source was developed under vanilla (no TAG flag set).
                // Fall back to zeros — TAG's fallback branch reads
                // featureLog[0].duration which is also unavailable, so
                // zeros are the safe path that keeps the chart rendering.
                portGame.flags.tmSliderPercentages = {
                    stage1: [0, 0, 0],
                    stage2: [0, 0, 0],
                    stage3: [0, 0, 0]
                };
            }
            // Same for TAG's post-mortem area — postMortemCompleted is
            // true so it tries to render `flags.tmPostMortem`; if that
            // is null, TAG falls through to "Time has elapsed to generate
            // a report" which is fine. Set explicitly to empty string
            // so the player sees a non-empty placeholder instead.
            portGame.flags.tmPostMortem = "Ports are direct re-releases. No per-feature insights generated.".localize();
            portGame.flags.portOf = port.sourceGameId;
            portGame.flags.portTechGap = techGap;
            portGame.flags.portStaffFit = fitBonus;
            portGame.flags.portPlatformFit = platformFitBonus;
            portGame.flags.portPolishPoints = polishPoints;
            portGame.flags.portFinalScoreExact = finalScoreClean;
            if (lessCompBoost) {
                portGame.flags.lessCompetitionBoost = lessCompBoost;
                // Mirror nichePlatforms.js's vanilla path: store the
                // pre-boost score too so debug tools / stats panels can
                // tell what the score was without the niche bump.
                portGame.flags.scoreBeforeNicheBoost = Math.max(1, Math.min(10, Math.round(finalScoreClean - lessCompBoost)));
            }

            // Compute sales targets (totalSalesCash, totalUnits, fans-at-launch, etc.)
            // via vanilla. Sales.calculateSales(company, game) mutates game with the
            // targets -- there is no vanilla Sales.releaseGame; the player's release
            // dialog calls calculateSales internally then pushes to gameLog.
            // On throw, refund the budget and abort the release instead of
            // pushing a zero-sales game into gameLog.
            var salesOk = true;
            try {
                Sales.calculateSales(co, portGame);
            } catch (e) {
                salesOk = false;
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "Sales.calculateSales failed: " + (e && e.message));
                }
            }
            // NaN/Infinity sanitisation: a bad platform definition (missing
            // marketKeyPoints / startAmount, sourceGame fields mutated by
            // another mod, etc.) can propagate NaN through Sales.calculateSales
            // without throwing. Player would see "NaN" in sales reports.
            // Replace with reasonable defaults based on game size + score.
            if (salesOk) {
                var _sizeBaseSales = { small: 80000, medium: 350000, large: 1500000, aaa: 6000000 };
                var sizeBase = _sizeBaseSales[portGame.gameSize] || 200000;
                var scoreMult = (scoreInt || 5) / 10;
                if (typeof portGame.totalSalesCash !== "number" || !isFinite(portGame.totalSalesCash) || portGame.totalSalesCash < 0) {
                    portGame.totalSalesCash = Math.floor(sizeBase * scoreMult);
                    if (window.ACM && ACM.logDebug) ACM.logDebug("port", "totalSalesCash NaN, fell back to " + portGame.totalSalesCash);
                }
                // Players who have a fan rebuild of the source game
                // (greatUnlock.js) already own a free PC version of it.
                try {
                    var _rebuiltF = (window.ACM && ACM.greatUnlock) ? ACM.greatUnlock.rebuiltSalesFactor(sourceGame) : 1;
                    if (_rebuiltF > 0 && _rebuiltF < 1) {
                        portGame.totalSalesCash = Math.floor(portGame.totalSalesCash * _rebuiltF);
                        portGame.flags.acRebuiltCut = _rebuiltF;
                    }
                } catch (eRb) {}
                if (typeof portGame.fansChangeTarget !== "number" || !isFinite(portGame.fansChangeTarget)) {
                    portGame.fansChangeTarget = Math.floor(1000 * scoreMult);
                }
                if (typeof portGame.unitPrice !== "number" || !isFinite(portGame.unitPrice) || portGame.unitPrice <= 0) {
                    portGame.unitPrice = (typeof Sales !== "undefined" && Sales.smallUnitPrice) ? Sales.smallUnitPrice : 10;
                }
                if (typeof portGame.unitsSold !== "number" || !isFinite(portGame.unitsSold) || portGame.unitsSold < 0) {
                    portGame.unitsSold = 0;
                }
                if (typeof portGame.initialSalesRank !== "number" || !isFinite(portGame.initialSalesRank)) {
                    portGame.initialSalesRank = 100;
                }
                if (typeof portGame.topSalesRank !== "number" || !isFinite(portGame.topSalesRank)) {
                    portGame.topSalesRank = portGame.initialSalesRank;
                }
                // Cost re-check after vanilla touch — Profit = revenue
                // - costs in the history panel, NaN here renders "$NaN".
                if (typeof portGame.costs !== "number" || !isFinite(portGame.costs) || portGame.costs < 0) {
                    portGame.costs = (typeof port.budget === "object" && typeof port.budget.total === "number" && isFinite(port.budget.total))
                        ? port.budget.total : 0;
                }
                if (typeof portGame.revenue !== "number" || !isFinite(portGame.revenue) || portGame.revenue < 0) {
                    portGame.revenue = 0;
                }
            }
            if (!salesOk) {
                var failRefundAmt = (port && port.budget && typeof port.budget.total === "number" && isFinite(port.budget.total) && port.budget.total > 0)
                    ? port.budget.total : 0;
                if (failRefundAmt > 0) {
                    try {
                        if (typeof co.adjustCash === "function") {
                            co.adjustCash(failRefundAmt, "Port refund: {0}".localize().format(sourceGame.title));
                        } else {
                            co.cash += failRefundAmt;
                        }
                    } catch (refundErr) {}
                }
                try {
                    var failNotif = new Notification({
                        header: "Port Failed",
                        text: 'The port of "{0}" to {1} could not be released. The port budget has been refunded.'.localize()
                              .format(sourceGame.title, targetPlatform.name),
                        image: allconsoles2026_modPath + "/images/icons/disc.png"
                    });
                    failNotif._acDescApplied = true;
                    failNotif._acImgStamped = true;
                    co.notifications.push(failNotif);
                } catch (notifErr) {}
                // Cleanup activePorts entry.
                if (co.flags && co.flags.activePorts) {
                    for (var fk = co.flags.activePorts.length - 1; fk >= 0; fk--) {
                        if (co.flags.activePorts[fk].tempId === port.tempId) {
                            co.flags.activePorts.splice(fk, 1);
                        }
                    }
                }
                return;
            }

            // Splice from activePorts FIRST. If anything between push and
            // splice triggers an autoSave (afterReleaseGame hooks, niche /
            // platform-seller / hands-on, plus any 3rd-party listeners),
            // the snapshot would otherwise persist the port in BOTH
            // gameLog AND activePorts, and the weekly sweep would
            // re-process the dead port forever after load.
            _spliceActivePort();

            co.gameLog.push(portGame);

            // Fire afterReleaseGame event so existing hooks (Hands-On Experience XP,
            // niche-platform bonuses, etc.) apply to ports too. Vanilla itself
            // fires this with GameManager as the sender (codeNw.js:317), not `this`.
            // Vanilla also clears currentGame BEFORE firing so hooks that
            // peek at company.currentGame see a clean state. Mirror that.
            var prevCurrentGame = co.currentGame;
            co.currentGame = null;
            try {
                GDT.fire(GameManager, GDT.eventKeys.gameplay.afterReleaseGame, { company: co, game: portGame });
            } catch (e) {}
            co.currentGame = prevCurrentGame;

            // A share of the original's area and part experience; design
            // options it unlocks are announced by engineDesign.js next week.
            try { _grantPortExperience(co, sourceGame, portGame); } catch (eXp) {
                if (window.ACM && ACM.logDebug) ACM.logDebug("port", "port experience failed: " + (eXp && eXp.message));
            }

            // Trigger vanilla's review window the same way Reviews.reviewGame
            // does it: push an autopopup "Game review" notification AND a
            // companion "{Reviews}" sourceId notification. Vanilla's
            // _showNotification switch (codeNw.js) catches "{Reviews}" and
            // calls UI.showReviewWindow(notif, callback), which reads
            // company.gameLog.last().title + .reviews. portGame was just
            // pushed so it IS gameLog.last(); the synthesized reviews +
            // title render in the same animated reviewer view a normal
            // release uses. weeksUntilFired:0.3 fires almost immediately
            // (no extra wait — port is already "released").
            try {
                var reviewHeading = new Notification({
                    header: "Game review",
                    text: 'The first reviews for our port of "{0}" to {1} came in!'.localize()
                          .format(sourceGame.title, targetPlatform.name),
                    buttonText: "OK".localize(),
                    weeksUntilFired: 0,
                    type: NotificationType.AutoPopup,
                    image: allconsoles2026_modPath + "/images/icons/disc.png"
                });
                reviewHeading._acDescApplied = true;
                reviewHeading._acImgStamped = true;
                co.notifications.push(reviewHeading);

                var reviewWindow = new Notification("{Reviews}", null, null, 0);
                reviewWindow._acDescApplied = true;
                reviewWindow._acImgStamped = true;
                co.notifications.push(reviewWindow);
            } catch (e) {
                // If notification push throws, fall back to the simple
                // "Port Released" line so the player still sees something.
                if (window.ACM && ACM.logDebug) {
                    ACM.logDebug("port", "review window queue failed: " + (e && e.message));
                }
                try {
                    var fallbackNotif = new Notification({
                        header: "Port Released",
                        text: '"{0}" launched on {1}. Reviews averaged {2}/10.'.localize()
                              .format(portGame.title, targetPlatform.name, ACM.dec(finalScoreClean.toFixed(1))),
                        image: allconsoles2026_modPath + "/images/icons/disc.png"
                    });
                    fallbackNotif._acDescApplied = true;
                    fallbackNotif._acImgStamped = true;
                    co.notifications.push(fallbackNotif);
                } catch (e2) {}
            }
        }

        // Per-slider bounds (percentages). Each can reach 100% — the other
        // two redistribute down to 0% automatically. A minimum on one slider
        // would cap the other two (a 30% dev minimum held polish at 70%), so
        // the split is free on all three.
        var _SLIDER_BOUNDS = {
            dev:    { min: 0, max: 100 },
            polish: { min: 0, max: 100 },
            hype:   { min: 0, max: 100 }
        };

        // Total cash cost for a workshop draft. When pipelineOverride is
        // off, sliders sum to 100% and cost = budgetTotal. When on, the
        // sum can reach 300% and cost scales linearly with sum/100.
        // The Great Unlock (greatUnlock.js) makes some ports cheaper and
        // faster: ports to PC and to Microsoft, Valve and Apple platforms
        // once the makers have picked sides, and ports of games the fans
        // rebuilt when the studio made the rebuilds official. The budget is
        // repriced whenever the target changes.
        function _applyTargetPricing(d) {
            if (!d) return;
            if (typeof d.budgetBase !== "number") d.budgetBase = d.budgetTotal;
            var f = 1;
            try { if (window.ACM && ACM.greatUnlock) f = ACM.greatUnlock.portCostFactor(d.sourceGame, d.targetPlatform) || 1; } catch (e) {}
            d.budgetTotal = Math.max(25000, Math.round(d.budgetBase * f / 1000) * 1000);
            var totalEl = document.getElementById("acPortBudgetTotal");
            if (totalEl) totalEl.textContent = _formatMoney(_draftTotalCost(d));
            _refreshSliderRow("dev");
            _refreshSliderRow("polish");
            _refreshSliderRow("hype");
        }
        function _unlockSpeed(d) {
            try { return (d && window.ACM && ACM.greatUnlock) ? (ACM.greatUnlock.portSpeedFactor(d.sourceGame, d.targetPlatform) || 1) : 1; } catch (e) { return 1; }
        }

        function _draftTotalCost(d) {
            if (!d) return 0;
            if (!d.pipelineOverride) return d.budgetTotal;
            var sum = (d.devPct || 0) + (d.polishPct || 0) + (d.hypePct || 0);
            return Math.round(d.budgetTotal * sum / 100 / 1000) * 1000;
        }

        function _buildBudgetSection() {
            var d = _workshopDraft;
            var section = document.createElement("div");
            section.className = "pw-section";

            // Parallel Porting (R&D research) is reflected through
            // d.pipelineOverride, set when the draft is created. There is no
            // toggle widget — the budget section is the three sliders.
            // The heading's {0} is the live-updated total span; the currency
            // sign sits in the translated template so each language places it.
            section.innerHTML =
                '<h4>' + _escape("Port Budget - ${0} total".localize()).replace("{0}",
                    '<span id="acPortBudgetTotal">' + _formatMoney(_draftTotalCost(d)) + '</span>') + '</h4>' +
                _buildSliderHtml("dev",    "Development".localize(), "Speeds up the 3 staff tasks below (-10% duration per +25%)".localize(), d.devPct,    d.budgetTotal) +
                _buildSliderHtml("polish", "Polish".localize(),      "After tasks: +0-10w polish phase. Auto-fixes 3 bugs and adds 10 polish points per week".localize(), d.polishPct, d.budgetTotal) +
                _buildSliderHtml("hype",   "Launch Hype".localize(), "Adds hypePoints at release. Boosts the natural sales-curve (no score effect)".localize(),          d.hypePct,   d.budgetTotal);

            // Wire each slider's drag/click events.
            _wireSlider(section.querySelector("[data-slider=dev]"),    "dev");
            _wireSlider(section.querySelector("[data-slider=polish]"), "polish");
            _wireSlider(section.querySelector("[data-slider=hype]"),   "hype");

            return section;
        }

        // Update the "Port Budget - $X total" header in place. Called when
        // sliders change in pipeline mode (since the total varies) and when
        // the toggle flips.
        function _refreshBudgetTotalDisplay() {
            var d = _workshopDraft;
            if (!d) return;
            var el = document.getElementById("acPortBudgetTotal");
            if (el) el.textContent = _formatMoney(_draftTotalCost(d));
        }

        // Read the user's "Slider Percentages" setting (Settings tab).
        // When off, the same vanilla game-dev slider rule applies to port
        // sliders too — dollars shown, percentage hidden.
        function _showSliderPct() {
            try { return GDT.getDataStore('allconsoles2026').settings['slider-pct'] !== false; }
            catch (e) { return true; }
        }

        function _buildSliderHtml(key, label, hint, pct, total) {
            var dollars = Math.round(total * pct / 100);
            var showPct = _showSliderPct();
            var pctHtml = showPct
                ? '<span class="pw-pct">' + pct + '%</span> &middot; '
                : '<span class="pw-pct" style="display:none">' + pct + '%</span>';
            // pw-sliderKey-{key} drives the per-slider colour in port.css
            // (dev=orange, polish=teal, hype=purple — vanilla GDT uses
            // similar role-based colours for Design/Tech/Speed).
            return '<div class="pw-sliderRow pw-sliderKey-' + key + '" data-slider="' + key + '">' +
                '<div class="pw-sliderLabel">' + _escape(label) + '</div>' +
                '<div class="pw-sliderTrack">' +
                    '<div class="pw-sliderFill" style="width:' + pct + '%"></div>' +
                    '<div class="pw-sliderThumb" style="left:' + pct + '%"></div>' +
                '</div>' +
                '<div class="pw-sliderValue">' + pctHtml + '$<span class="pw-dollars">' + _formatMoney(dollars) + '</span></div>' +
                '</div>' +
                '<div class="pw-sliderHint">' + _escape(hint) + '</div>';
        }

        // Single shared drag state. Document-level mousemove/mouseup are
        // attached ONCE below (outside _wireSlider) so they do not leak
        // across workshop re-renders.
        var _activeDrag = null;   // { key, track } or null

        function _sliderMoveTo(clientX) {
            if (!_activeDrag || !_workshopDraft) return;
            var rect = _activeDrag.track.getBoundingClientRect();
            // Detached track has 0 width — would produce NaN. Bail.
            if (!rect.width) return;
            var fraction = (clientX - rect.left) / rect.width;
            if (isNaN(fraction)) return;
            if (fraction < 0) fraction = 0;
            if (fraction > 1) fraction = 1;
            _setSliderPct(_activeDrag.key, Math.round(fraction * 100));
        }

        function _wireSlider(rowEl, key) {
            if (!rowEl) return;
            var track = rowEl.querySelector(".pw-sliderTrack");
            if (!track) return;
            // Only the mousedown is per-track. The mousemove/mouseup listeners
            // are registered once on document (further down in mod.allLoaded).
            track.addEventListener("mousedown", function (e) {
                try { Sound.click(); } catch (er) {}
                _activeDrag = { key: key, track: track };
                _sliderMoveTo(e.clientX);
                e.preventDefault();
            });
        }

        // Clamp newPct to its slider's bounds, then redistribute the
        // delta proportionally between the other two sliders, also clamped.
        // If proportional redistribution overflows a bound, the leftover
        // is given to the third slider.
        //
        // When the Master Port Pipeline override is on, redistribution is
        // skipped entirely — each slider is independent 0-100% and the
        // total cost (sum/100 × budgetTotal) is recomputed instead.
        function _setSliderPct(key, newPct) {
            var d = _workshopDraft;
            if (!d) return;
            if (isNaN(newPct) || !isFinite(newPct)) return;
            var bounds = _SLIDER_BOUNDS[key];
            if (newPct < bounds.min) newPct = bounds.min;
            if (newPct > bounds.max) newPct = bounds.max;

            if (d.pipelineOverride) {
                // Independent mode — set the value and refresh.
                d[key + "Pct"] = Math.round(newPct);
                _refreshSliderRow(key);
                _refreshBudgetTotalDisplay();
                _updatePreview();
                _refreshBeginButtonState();
                return;
            }

            var oldVal = d[key + "Pct"];
            var delta = newPct - oldVal;
            if (delta === 0) return;

            var others = ["dev", "polish", "hype"].filter(function (k) { return k !== key; });
            var otherSum = d[others[0] + "Pct"] + d[others[1] + "Pct"];
            if (otherSum === 0) {
                // Edge case: split delta evenly.
                var half = -delta / 2;
                d[others[0] + "Pct"] += half;
                d[others[1] + "Pct"] += half;
            } else {
                var w0 = d[others[0] + "Pct"] / otherSum;
                var w1 = d[others[1] + "Pct"] / otherSum;
                d[others[0] + "Pct"] -= delta * w0;
                d[others[1] + "Pct"] -= delta * w1;
            }
            d[key + "Pct"] = newPct;

            // Clamp the others to their bounds; redistribute overflow to the
            // remaining slider.
            for (var i = 0; i < 2; i++) {
                var k = others[i];
                var b = _SLIDER_BOUNDS[k];
                if (d[k + "Pct"] < b.min) {
                    var overflow = b.min - d[k + "Pct"];
                    d[k + "Pct"] = b.min;
                    d[others[1 - i] + "Pct"] -= overflow;
                } else if (d[k + "Pct"] > b.max) {
                    var underflow = d[k + "Pct"] - b.max;
                    d[k + "Pct"] = b.max;
                    d[others[1 - i] + "Pct"] += underflow;
                }
            }

            // Round + normalize so the three integers sum to exactly 100.
            d.devPct    = Math.round(d.devPct);
            d.polishPct = Math.round(d.polishPct);
            d.hypePct   = Math.round(d.hypePct);
            var sum = d.devPct + d.polishPct + d.hypePct;
            if (sum !== 100) {
                // Give the rounding remainder to the slider just adjusted,
                // then clamp it in case the addition pushed it out of bounds.
                d[key + "Pct"] += (100 - sum);
                var kb = _SLIDER_BOUNDS[key];
                if (d[key + "Pct"] < kb.min) d[key + "Pct"] = kb.min;
                if (d[key + "Pct"] > kb.max) d[key + "Pct"] = kb.max;
            }

            _refreshSliderRow("dev");
            _refreshSliderRow("polish");
            _refreshSliderRow("hype");
            _updatePreview();
        }

        function _refreshSliderRow(key) {
            var d = _workshopDraft;
            var rowEl = document.querySelector('.acPortWorkshop [data-slider=' + key + ']');
            if (!rowEl || !d) return;
            var pct = d[key + "Pct"];
            rowEl.querySelector(".pw-sliderFill").style.width = pct + "%";
            rowEl.querySelector(".pw-sliderThumb").style.left = pct + "%";
            rowEl.querySelector(".pw-pct").textContent = pct + "%";
            rowEl.querySelector(".pw-dollars").textContent = _formatMoney(Math.round(d.budgetTotal * pct / 100));
        }

        // Format dollars as e.g. "165K", "1.5M".
        function _formatMoney(amount) {
            if (amount >= 1000000) return ACM.dec((amount / 1000000).toFixed(amount % 1000000 ? 1 : 0)) + "M";
            if (amount >= 1000)    return Math.round(amount / 1000) + "K";
            return String(amount);
        }

        function _buildStaffSection() {
            var section = document.createElement("div");
            section.className = "pw-section";
            section.innerHTML = '<h4>' + _escape("Available Staff - drag to a task slot".localize()) + '</h4>' +
                '<div class="pw-staffShelf" id="acPortStaffShelf"></div>';
            return section;
        }

        function _buildTasksSection() {
            var d = _workshopDraft;
            var section = document.createElement("div");
            section.className = "pw-section";
            var html = '<h4>' + _escape("Port Tasks (randomised per port)".localize()) + '</h4>' +
                '<div class="pw-tasksGrid">';
            for (var i = 0; i < d.tasks.length; i++) {
                var t = d.tasks[i];
                var statTags = '<span class="pw-statTag pw-statTag-' + t.primary + '">' + _statName(t.primary) + '</span>';
                if (t.secondary) {
                    statTags += '<span class="pw-statTag pw-statTag-' + t.secondary + '">' + _statName(t.secondary) + '</span>';
                }
                html += '<div class="pw-task" data-task-idx="' + i + '">' +
                    '<div class="pw-taskHeader">' +
                        '<div class="pw-taskName">' + _escape(t.name.localize()) + '</div>' +
                        '<div class="pw-taskStats">' + statTags + '</div>' +
                    '</div>' +
                    '<div class="pw-slot" data-task-idx="' + i + '">' +
                        '<span class="pw-emptyHint">' + _escape("Drag staff".localize()) + '</span>' +
                    '</div>' +
                '</div>';
            }
            html += '</div>';
            section.innerHTML = html;
            return section;
        }

        // Vanilla already localizes Design/Speed/Research; Tech is in translations.js.
        function _statName(code) {
            return _escape((code === "T" ? "Tech" : code === "D" ? "Design" : code === "S" ? "Speed" : "Research").localize());
        }

        // "small" -> "Small" etc., through vanilla's game-size translations.
        function _sizeLabel(sizeRaw) {
            var s = String(sizeRaw || "medium");
            var label = s === "aaa" ? "AAA" : (s.charAt(0).toUpperCase() + s.slice(1));
            return label.localize();
        }

        // Refresh the staff shelf to reflect current assignments (greyed out if in-slot).
        function _refreshStaffShelf() {
            var d = _workshopDraft;
            var shelf = document.getElementById("acPortStaffShelf");
            if (!shelf || !d) return;
            shelf.innerHTML = "";
            var company = GameManager.company;
            if (!company || !company.staff) return;
            var assignedIds = {};
            for (var a = 0; a < d.assignments.length; a++) {
                if (d.assignments[a]) assignedIds[d.assignments[a].id] = true;
            }
            // Staff already committed to another active port — vanilla
            // currentResearch is one-per-staff, so reusing the same staff
            // for two ports would silently overwrite the first port's
            // training, leaving its task progress stranded and producing
            // duplicate-bar / never-completes oddness.
            var inOtherPort = {};
            var inPolishPort = {};
            if (company.flags && company.flags.activePorts) {
                for (var pi = 0; pi < company.flags.activePorts.length; pi++) {
                    var ap = company.flags.activePorts[pi];
                    if (!ap || !ap.tasks) continue;
                    for (var ti = 0; ti < ap.tasks.length; ti++) {
                        var apTask = ap.tasks[ti];
                        // Only "busy" while task itself is still running.
                        // Polish phase is fully automatic now — staff are
                        // free to take other work as soon as their task
                        // completes.
                        if (!apTask.completed) {
                            inOtherPort[apTask.staffId] = true;
                        } else if (ap.polishStarted && !ap.finalized) {
                            // Just finished a task and the port is now in
                            // polish countdown. Available, but flag so the
                            // player knows this staff just came off port work.
                            inPolishPort[apTask.staffId] = true;
                        }
                    }
                }
            }
            var tagOn = (typeof tagMod !== "undefined" && tagMod) ||
                        (document.body && document.body.classList && document.body.classList.contains("tag-mod-active"));
            for (var i = 0; i < company.staff.length; i++) {
                var s = company.staff[i];
                if (!s) continue;
                if (inOtherPort[s.id]) continue;     // hide busy-on-other-port staff
                if (s.state !== CharacterState.Idle && !assignedIds[s.id]) continue;
                var card = document.createElement("div");
                // The drag clone is appended to <body> (so .acPortWorkshop
                // parent-scoped CSS does not match). pw-staffCardTag tags the
                // card so the unscoped clone-styling in port.css picks the
                // right palette without depending on parent.
                card.className = "pw-staffCard" + (assignedIds[s.id] ? " pw-staffCardInSlot" : "") +
                                 (inPolishPort[s.id] ? " pw-staffCardPolishing" : "") +
                                 (tagOn ? " pw-staffCardTag" : "");
                card.setAttribute("data-staff-id", s.id);
                if (inPolishPort[s.id]) {
                    card.setAttribute("title", "Just came off a port task (port is auto-polishing). Available.".localize());
                }
                // Vanilla exposes effective stats via getXSkillPoints(); raw
                // .technology etc. are base values + buffs/training increments
                // that mostly stay as 0 on staff cards in some build paths.
                // Match vanilla's own staff display which uses these methods.
                var tVal = (typeof s.getTechnologySkillPoints === "function") ? s.getTechnologySkillPoints() : (s.technology || 0);
                var dVal = (typeof s.getDesignSkillPoints     === "function") ? s.getDesignSkillPoints()     : (s.design     || 0);
                var sVal = (typeof s.getSpeedSkillPoints      === "function") ? s.getSpeedSkillPoints()      : (s.speed      || 0);
                var rVal = (typeof s.getResearchSkillPoints   === "function") ? s.getResearchSkillPoints()   : (s.research   || 0);
                card.innerHTML = '<div class="pw-staffName">' + _escape(s.name) + '</div>' +
                    '<div class="pw-staffStats">' +
                    '<div><span class="pw-statT">' + _escape("T:".localize()) + '</span> <span class="' + _statValueClass(tVal) + '">' + tVal + '</span></div>' +
                    '<div><span class="pw-statD">' + _escape("D:".localize()) + '</span> <span class="' + _statValueClass(dVal) + '">' + dVal + '</span></div>' +
                    '<div><span class="pw-statS">' + _escape("S:".localize()) + '</span> <span class="' + _statValueClass(sVal) + '">' + sVal + '</span></div>' +
                    '<div><span class="pw-statR">' + _escape("R:".localize()) + '</span> <span class="' + _statValueClass(rVal) + '">' + rVal + '</span></div>' +
                    '</div>';
                shelf.appendChild(card);
            }
        }

        // Color class for a stat value. A visual indicator — the actual
        // math uses the raw number via _getStaffFitScore. Tiers:
        //   < 280  : weak  (red)
        //   280-320: ok    (orange)
        //   > 320  : good  (green)
        function _statValueClass(v) {
            v = v || 0;
            if (v < 280) return "pw-statLow";
            if (v <= 320) return "pw-statOk";
            return "pw-statGood";
        }

        function _wireStaffDragDrop() {
            _refreshStaffShelf();
            _refreshTaskSlots();
            // Shelf cards are rebuilt by _refreshStaffShelf (innerHTML
            // wipe), so old draggable instances are GC'd along with their
            // DOM nodes. Initialise draggable on the freshly-created cards.
            try {
                var $shelf = $("#acPortStaffShelf");
                $shelf.find(".pw-staffCard").not(".pw-staffCardInSlot").draggable({
                    helper: "clone",
                    appendTo: "body",
                    zIndex: 50001,
                    revert: "invalid",
                    // Grey out the source card the moment drag starts so the
                    // player has a clear visual that "this card is in flight".
                    // The class is removed on drop (revert or accepted) so
                    // unassigned cards return to full opacity.
                    start: function () { $(this).addClass("pw-staffCardDragging"); },
                    stop:  function () { $(this).removeClass("pw-staffCardDragging"); }
                });
            } catch (e) {}
            // Slot elements PERSIST across refreshes (only their innerHTML
            // changes), so droppable would stack on every re-call. Destroy
            // any existing droppable instance first, then re-init.
            try {
                $(".acPortWorkshop .pw-slot").each(function () {
                    try {
                        if ($(this).data("ui-droppable") || $(this).data("droppable")) {
                            $(this).droppable("destroy");
                        }
                    } catch (eDestroy) {}
                });
                $(".acPortWorkshop .pw-slot").droppable({
                    accept: ".pw-staffCard",
                    hoverClass: "pw-slotHover",
                    drop: function (event, ui) {
                        var staffId = ui.draggable.attr("data-staff-id");
                        var taskIdx = parseInt($(this).attr("data-task-idx"), 10);
                        try { Sound.click(); } catch (er) {}
                        _assignStaffToTask(staffId, taskIdx);
                    }
                });
            } catch (e) {}
            // Click an occupied slot to unassign. Bound with .off().on() so
            // repeated _wireStaffDragDrop() calls do not stack click handlers.
            $(".acPortWorkshop .pw-slot").off("click.acPortSlot").on("click.acPortSlot", function () {
                var taskIdx = parseInt($(this).attr("data-task-idx"), 10);
                var d = _workshopDraft;
                if (d && d.assignments[taskIdx]) {
                    try { Sound.click(); } catch (er) {}
                    d.assignments[taskIdx] = null;
                    _refreshStaffShelf();
                    _refreshTaskSlots();
                    _wireStaffDragDrop();
                    _refreshBeginButtonState();
                    _updatePreview();
                }
            });
        }

        function _assignStaffToTask(staffId, taskIdx) {
            var d = _workshopDraft;
            if (!d) return;
            var company = GameManager.company;
            var staff = null;
            for (var i = 0; i < company.staff.length; i++) {
                if (String(company.staff[i].id) === String(staffId)) { staff = company.staff[i]; break; }
            }
            if (!staff) return;
            // TOCTOU recheck: shelf only shows idle/already-assigned staff,
            // but state can flip between render and drop (delayed
            // transition completes, fired, mid-vacation handoff). Reject
            // the drop if the staff is no longer in a takeable state —
            // Begin Port would otherwise interrupt their
            // current work (contract, R&D, vacation) at task-start time.
            var alreadyInThisDraft = false;
            for (var jj = 0; jj < d.assignments.length; jj++) {
                if (d.assignments[jj] && d.assignments[jj].id === staff.id) { alreadyInThisDraft = true; break; }
            }
            if (!alreadyInThisDraft && typeof CharacterState !== "undefined" &&
                staff.state !== CharacterState.Idle) {
                // Refresh shelf so the user sees this staff is gone.
                _refreshStaffShelf();
                _wireStaffDragDrop();
                return;
            }
            // Unassign this staff from any other slot first.
            for (var j = 0; j < d.assignments.length; j++) {
                if (d.assignments[j] && d.assignments[j].id === staff.id) {
                    d.assignments[j] = null;
                }
            }
            d.assignments[taskIdx] = staff;
            _refreshStaffShelf();
            _refreshTaskSlots();
            _wireStaffDragDrop();
            _refreshBeginButtonState();
            _updatePreview();
        }

        function _refreshTaskSlots() {
            var d = _workshopDraft;
            if (!d) return;
            for (var i = 0; i < d.tasks.length; i++) {
                var slotEl = document.querySelector('.acPortWorkshop .pw-slot[data-task-idx="' + i + '"]');
                if (!slotEl) continue;
                var staff = d.assignments[i];
                var task = d.tasks[i];
                if (!staff) {
                    slotEl.className = "pw-slot";
                    slotEl.innerHTML = '<span class="pw-emptyHint">' + _escape("Drag staff".localize()) + '</span>';
                } else {
                    var fit = _getStaffFitScore(staff, task);
                    var fitClass, fitLabel;
                    if (fit >= 0.7)      { fitClass = "pw-fitGreat"; fitLabel = "&#10003;&#10003;&#10003; " + _escape("Great fit".localize()); }
                    else if (fit >= 0.4) { fitClass = "pw-fitOk";    fitLabel = "&#10003; " + _escape("OK fit".localize()); }
                    else                  { fitClass = "pw-fitPoor";  fitLabel = "&#10007; " + _escape("Poor fit".localize()); }
                    slotEl.className = "pw-slot pw-slotFilled";
                    slotEl.innerHTML =
                        '<div class="pw-slotContent">' +
                            '<span class="pw-slotStaff">' + _escape(staff.name) + '</span>' +
                            '<span class="pw-slotFit ' + fitClass + '">' + fitLabel + '</span>' +
                        '</div>';
                }
            }
        }

        function _refreshBeginButtonState() {
            var btn = document.getElementById("acPortBegin");
            if (!btn) return;
            var d = _workshopDraft;
            if (!d) return;
            var unassigned = 0;
            for (var i = 0; i < d.assignments.length; i++) {
                if (!d.assignments[i]) unassigned++;
            }
            var co = GameManager.company;
            var actualCost = _draftTotalCost(d);
            var canAfford = !(co && typeof co.cash === "number" && co.cash < actualCost);
            var hasTarget = !!d.targetPlatform;
            // Second line of defence behind the target filter: a target
            // that cannot run the inherited game size never starts.
            var sizeOk = true;
            try {
                if (hasTarget && d.sourceGame && d.sourceGame.gameSize &&
                        typeof Platforms.doesPlatformSupportGameSize === "function") {
                    sizeOk = !!Platforms.doesPlatformSupportGameSize(d.targetPlatform, d.sourceGame.gameSize);
                }
            } catch (eSize) {}
            if (unassigned === 0 && canAfford && hasTarget && sizeOk) {
                btn.className = _portFooterButtonClasses("primary", false);
                btn.removeAttribute("title");
            } else {
                btn.className = _portFooterButtonClasses("primary", true);
                var msgs = [];
                if (!hasTarget) msgs.push("Pick a target platform".localize());
                if (hasTarget && !sizeOk) msgs.push("Target cannot run {0} games".localize().format(_sizeLabel(d.sourceGame.gameSize)));
                if (unassigned > 0) msgs.push("Assign {0} more staff".localize().format(unassigned));
                if (!canAfford) msgs.push("Need ${0} (have ${1})".localize().format(_formatMoney(actualCost), _formatMoney(Math.floor(co.cash))));
                btn.setAttribute("title", msgs.join(" | "));
            }
        }

        // Tiny HTML escaper for game title (which player can name freely).
        function _escape(s) {
            if (s == null) return "";
            return String(s)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#39;");
        }

        // Weekly recovery sweep: detach tasks whose staff were fired or left
        // the task mid-port (their Training would otherwise stall forever
        // because no character ticks it), run the legacy polish countdown,
        // and hold the single finalize slot per week.
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
            var co = GameManager.company;
            if (!co || !co.flags || !co.flags.activePorts || co.flags.activePorts.length === 0) return;

            // weekProceeded handles: (1) sweep finalized/zombie ports
            // (defensive — a save-snapshot race could leave a finalized
            // port still in activePorts), (2) fired-staff detachment so a
            // missing staff doesn't stall a task forever, (3) automatic
            // polish-phase progression for legacy saves, (4) the finalize
            // slot for ports flagged readyToFinalize. Task-phase RP
            // accumulation lives in _accumulatePortRP, called from the
            // per-task training tick.
            for (var zi = co.flags.activePorts.length - 1; zi >= 0; zi--) {
                var zp = co.flags.activePorts[zi];
                if (!zp || zp.finalized || !zp.tasks) {
                    co.flags.activePorts.splice(zi, 1);
                }
            }

            var finalizedThisSweep = false;
            for (var i = co.flags.activePorts.length - 1; i >= 0; i--) {
                var port = co.flags.activePorts[i];
                if (!port || !port.tasks) continue;

                // Task phase, staff no longer on the task: detach the task (no
                // character ticks its Training entry) but keep the wall-clock
                // window — the task completes when its full duration has
                // elapsed. Completing it instantly on detection let the
                // player fire assigned staff to skip the port duration.
                // A staffer can leave the task without being fired: a
                // vacation started by another mod (vanilla's own vacation
                // is gated on isBusy) clears currentResearch but leaves the
                // queue entry, and events.js _repairResearchQueue removes
                // that entry once the vacation ends, so the task was never
                // ticked again and the port never finished.
                for (var t = 0; t < port.tasks.length; t++) {
                    var task = port.tasks[t];
                    if (task.completed) continue;
                    var taskId = _taskTrainingId(port.tempId, task.idx);
                    var worker = _findStaff(task.staffId);
                    var onTask = !!(worker && worker.currentResearch && worker.currentResearch.id === taskId);
                    if (task.staffGone || !onTask) {
                        // startedAt missing means the staff never ticked the
                        // task; the window starts counting now.
                        if (typeof task.startedAt !== "number") task.startedAt = GameManager.gameTime;
                        task.staffGone = true;
                        // Unconditional cleanup: saves.loaded re-registers
                        // Training entries for non-completed tasks, so a
                        // detached task regains one on every load.
                        delete Training[taskId];
                        _removeOrphanedResearchEntry(taskId, task.staffId);
                        var targetMs = Math.max(4000, Math.round(task.durationWeeks * _VANILLA_MS_PER_WEEK));
                        if (GameManager.gameTime - task.startedAt >= targetMs) {
                            task.completed = true;
                        }
                    }
                }

                // Transition check for ports whose last open task completed
                // via the detached path above (the Training complete()
                // callback that normally handles this never fires for them).
                if (!port.finalized && !port.readyToFinalize) {
                    var allDone = port.tasks.length > 0;
                    for (var w = 0; w < port.tasks.length; w++) {
                        if (!port.tasks[w].completed) { allDone = false; break; }
                    }
                    if (allDone) {
                        if (port.totalLockWeeks) {
                            // Unified lock: polish is part of the task window,
                            // so credit it and queue for finalize. (The old
                            // path started a SECOND polish countdown here,
                            // double-charging the polish time.)
                            var pw = (typeof port.polishWeeks === "number" && isFinite(port.polishWeeks)) ? port.polishWeeks : 0;
                            port.polishPoints = Math.min(100, pw * 10);
                            port.bugsRemaining = Math.max(0, (port.bugsRemaining || 0) - pw * 3);
                            port.readyToFinalize = true;
                        } else if (port.polishWeeks > 0 && !port.polishStarted) {
                            // Legacy save (pre-unified-lock): run the polish
                            // countdown.
                            port.polishStarted = true;
                            port.polishStartedWeek = _currentWeek();
                        } else {
                            port.readyToFinalize = true;
                        }
                    }
                }

                // Automatic polish progression for legacy saves mid-polish.
                _advancePolishPhase(port);

                // Single finalize slot per sweep (review-window race guard).
                if (port.readyToFinalize && !port.finalized && !finalizedThisSweep && _canFinalizeNow()) {
                    port.finalized = true;
                    finalizedThisSweep = true;
                    _finalizePort(port);
                }
            }
        });

        function _removeOrphanedResearchEntry(trainingId, staffId) {
            if (!GameManager.currentResearches) return;
            for (var i = GameManager.currentResearches.length - 1; i >= 0; i--) {
                var r = GameManager.currentResearches[i];
                if (r && r.id === trainingId && String(r.staffId) === String(staffId)) {
                    GameManager.currentResearches.splice(i, 1);
                }
            }
        }


        // One-time document-level handlers for the workshop budget sliders.
        // Registered once at mod load (not per workshop open) to avoid the
        // listener leak that caused 6 new handlers per workshop session.
        // _activeDrag gates these so they are no-ops when no slider is in use.
        $(document).on("mousemove.acPortSlider", function (e) {
            if (_activeDrag) _sliderMoveTo(e.clientX);
        });
        $(document).on("mouseup.acPortSlider", function () { _activeDrag = null; });


        // On every save load:
        //   - Clear in-memory workshop/picker state (the new save has its
        //     own context; old draft would block re-opening Port Game and
        //     stale picker mocks could outlive the previous session).
        //   - Re-register Training entries for any active ports.
        // GameManager.currentResearches is restored by vanilla, but Training[id]
        // points to a JS object registered dynamically — it is gone after
        // a fresh page load. Rebuild it from the activePorts records.
        // The finalize throttle is keyed on GameManager.gameTime, which
        // belongs to the loaded save. Clearing it on both new game and load
        // keeps a previous company's clock from gating this one.
        GDT.on(GDT.eventKeys.saves.newGame, function () { _resetFinalizeThrottle(); });

        GDT.on(GDT.eventKeys.saves.loaded, function () {
            _resetFinalizeThrottle();
            try { _closePlatformPicker(); } catch (e) {}
            try { _closeWorkshop(); } catch (e) {}
            _workshopDraft = null;
            var co = GameManager.company;
            if (!co || !co.flags || !co.flags.activePorts) return;
            for (var i = 0; i < co.flags.activePorts.length; i++) {
                try {
                    var port = co.flags.activePorts[i];
                    // A malformed or older-version activePorts entry may lack
                    // a tasks array; skip it rather than throwing inside the
                    // saves.loaded hook.
                    if (!port || !port.tasks || !port.tasks.length) continue;
                    // Re-register per-task Trainings for tasks not yet complete.
                    for (var t = 0; t < port.tasks.length; t++) {
                        var task = port.tasks[t];
                        if (task && !task.completed) {
                            _registerTaskTraining(port, task);
                        }
                    }
                } catch (ePort) {}
                // Polish phase is now fully automatic (no Training entries
                // to re-register on load). _advancePolishPhase in
                // weekProceeded continues the countdown from
                // port.polishStartedWeek / port._lastPolishTick.
            }
        });

    });

    // ── Experience from a port ─────────────────────────────────────────
    // A port never passes the game's release dialog, which is where the
    // development areas and the parts with showXPGain (graphics, copy
    // protection) earn experience, so porting brought the design options
    // an area's level unlocks no closer. A port gives PORT_XP_SHARE of what
    // the original's release gave, worked out as that dialog does: each
    // area in the original's feature log earns (150..195) x size x
    // (0.3 + 0.7 x focus share) x 0.75, each part of the original in that
    // area (270..351) x the same, and in pirate mode each copy protection
    // part (270..351) x size x (0.4..0.8) x 0.75, all at the middle of the
    // random range. The focus share comes from the logged duration, which
    // the game sets to 3 x BASE_DURATION x share x size x multi-platform
    // factor; engineDesign.js scales the areas as it does at a release.
    // No release bonus (new topic, new combo, good management) and no staff
    // experience: the Hands-On hook already rewards the staff of a port.
    var PORT_XP_SHARE = 0.25;
    var PORT_XP = { area: 172.5, part: 310.5, drm: 0.6, keep: 0.75 };

    function _portXpSizeFactor(size) {
        var f = 1;
        try { f = General.getGameSizeDurationFactor(size); } catch (e) {}
        if (!(f > 0) || !isFinite(f)) f = 1;
        return f > 1 ? f * 0.7 : f;
    }

    function _portXpStageOf(id) {
        var lists = [Missions.Stage1Missions, Missions.Stage2Missions, Missions.Stage3Missions];
        for (var s = 0; s < lists.length; s++) {
            var l = lists[s] || [];
            for (var i = 0; i < l.length; i++) if (l[i] && l[i].id === id) return s;
        }
        return -1;
    }

    // Focus share of each area entry in a game's feature log, by log index.
    // An entry the duration formula does not explain (a save without
    // durations, an engine stub that throws in the multi-platform factor)
    // takes its share of the logged duration of its stage's areas, or a
    // third when that is unknown too.
    function _portXpShares(game) {
        var log = game.featureLog || [], shares = {}, base = 0;
        try {
            base = General.getGameSizeDurationFactor(game.gameSize) *
                General.getMultiPlatformDurationFactor(game) * 3 * Missions.BASE_DURATION;
        } catch (e) { base = 0; }
        var stageSum = [0, 0, 0], stageOf = {};
        for (var i = 0; i < log.length; i++) {
            var F = log[i];
            if (!F || F.missionType !== "mission") continue;
            var st = _portXpStageOf(F.id);
            stageOf[i] = st;
            if (st >= 0 && F.duration > 0) stageSum[st] += F.duration;
            var s = (base > 0 && F.duration > 0) ? F.duration / base : NaN;
            shares[i] = (isFinite(s) && s >= 0 && s <= 1.05) ? Math.min(1, s) : NaN;
        }
        for (var k in shares) {
            if (!shares.hasOwnProperty(k) || isFinite(shares[k])) continue;
            var sg = stageOf[k], d = log[k].duration;
            shares[k] = (sg >= 0 && stageSum[sg] > 0 && d > 0) ? d / stageSum[sg] : 1 / 3;
        }
        return shares;
    }

    // Adds the experience to the game's own area and part objects and
    // returns { total, items: { id: xp } }, or null when nothing was given.
    // Stamps portGame.flags.acPortXp so a port never pays out twice.
    function _grantPortExperience(co, source, portGame) {
        if (!co || !source || !portGame) return null;
        if (!portGame.flags) portGame.flags = {};
        if (portGame.flags.acPortXp) return null;
        var log = source.featureLog;
        if (!log || !log.length) return null;
        var A = _portXpSizeFactor(source.gameSize) * PORT_XP_SHARE;
        var ED = window.ACM && ACM.engineDesign;
        var scaled = !!(ED && typeof ED.areaXpFactor === "function" && co.flags && co.flags.acEd);
        var shares = _portXpShares(source);
        var features = source.features || [];
        var out = { total: 0, items: {} };
        function add(item, xp) {
            if (!item || !(xp > 0) || !isFinite(xp)) return;
            item.experience = (item.experience || 0) + xp;
            out.items[item.id] = (out.items[item.id] || 0) + xp;
            out.total += xp;
        }
        for (var i = 0; i < log.length; i++) {
            var F = log[i];
            if (!F || F.missionType !== "mission") continue;
            var m = null;
            try { m = General.getMission(F.id); } catch (eM) {}
            if (!m) continue;
            var k = 0.3 + 0.7 * shares[i];
            var xp = PORT_XP.area * A * k * PORT_XP.keep;
            if (scaled && m.missionType === "dev") {
                var f = 1;
                try { f = ED.areaXpFactor(m, source); } catch (eF) { f = 1; }
                if (f > 0 && isFinite(f)) xp *= f;
            }
            add(m, xp);
            for (var j = 0; j < features.length; j++) {
                var it = features[j];
                if (!it || !it.showXPGain || it.category !== F.id) continue;
                var g = null;
                try { g = General.getFeature(it.id); } catch (eG) {}
                add(g || it, PORT_XP.part * A * k * PORT_XP.keep);
            }
        }
        if (co.flags && co.flags.pirateMode) {
            for (var d = 0; d < features.length; d++) {
                var dr = features[d];
                if (!dr || dr.category !== "DRM") continue;
                var gd = null;
                try { gd = General.getFeature(dr.id); } catch (eD) {}
                add(gd || dr, PORT_XP.part * A * PORT_XP.drm * PORT_XP.keep);
            }
        }
        if (!(out.total > 0)) return null;
        portGame.flags.acPortXp = Math.round(out.total);
        return out;
    }

    // ── Public API (other modules and achievements read these) ─────────
    window.ACM = window.ACM || {};
    ACM.grantPortExperience = _grantPortExperience;
    ACM.PORT_XP_SHARE = PORT_XP_SHARE;
    ACM.getPossibleGamesForPort = _getPossibleGamesForPort;
    ACM.getPortableTargetPlatforms = _getPortableTargetPlatforms;
    ACM.getPortBudget = _getPortBudget;
    ACM.getTechGapPenalty = _getTechGapPenalty;
    ACM.getStaffFitScore = _getStaffFitScore;

})();
