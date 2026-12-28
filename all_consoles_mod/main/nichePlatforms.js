// ******************************************************************************************
// FILE: nichePlatforms.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Niche Platform Incentives — 4-layer risk-reward system that makes platforms
// with < 6% market share attractive strategic targets.
//
//   Layer 1: "Less Competition" score boost
//            Few active games on platform (player + rivals) → score bonus
//            at review time. Top platforms (10+ active games) → no bonus.
//
//   Layer 2: "Hidden Gem" fan + revenue multiplier (score >= 7.5 on niche)
//            Score >= 7.5 on platform < 6% share → multiplied fans + revenue
//            proportional to platform's contribution to total sales. Smooth
//            per-pp curve: 1× at 6% → 1.5× at 3% → 2× at 1% → 3× at 0%.
//
//   Layer 3: "Niche Audience Loyalty" baseline (score < 7.5 on niche)
//            Mutually exclusive with Layer 2. Smaller multiplier when game
//            didn't hit "hit" threshold. 1× at 6% → 1.2× at 3% → 1.4× at 1%
//            → 1.7× at 0%.
//
//   Layer 4: Platform Seller scaling (in code_after.js)
//            Existing platform-seller boost-target gets multiplied by the
//            same curve as Layer 2 so a niche platform's seller boost is
//            comparable in absolute share-gain to a top platform's.
//
// "Active games" = all games EVER released on the platform across player
// and rivals, regardless of current on-sale state. A platform with 30
// historical releases is saturated. A platform with 0 releases is the
// wide-open opportunity that gives the +0.4 score bonus.
//
// All bonuses computed once at game release using market share frozen at
// that moment. Saved via game.flags. Notification append into
// vanilla "First week of sales" notification piggybacks the existing
// notification rather than adding a new popup.
// ******************************************************************************************

(function () {
    var NICHE_THRESHOLD = 6.0;  // market share percentage below which niche bonuses kick in
    var HIDDEN_GEM_SCORE = 7.5; // minimum score for Layer 2 (avg of all 4 reviewers); below this Layer 3 applies

    // ── Helpers ────────────────────────────────────────────────────────

    // Layer 2 / Layer 4 multiplier curve: smooth piecewise linear matching
    // anchor points 6%→1.0, 3%→1.5, 1%→2.0, 0%→3.0.
    function _getHiddenGemMultiplier(sharePct) {
        if (sharePct >= NICHE_THRESHOLD) return 1.0;
        if (sharePct >= 3) return 1.0 + (6 - sharePct) * 0.167;  // 6%→1.0, 3%→1.5
        if (sharePct >= 1) return 1.5 + (3 - sharePct) * 0.25;   // 3%→1.5, 1%→2.0
        return 2.0 + (1 - sharePct) * 1.0;                       // 1%→2.0, 0%→3.0
    }

    // Layer 3 multiplier curve: gentler piecewise linear matching
    // anchor points 6%→1.0, 3%→1.2, 1%→1.4, 0%→1.7.
    function _getNicheLoyaltyMultiplier(sharePct) {
        if (sharePct >= NICHE_THRESHOLD) return 1.0;
        if (sharePct >= 3) return 1.0 + (6 - sharePct) * 0.067;  // 6%→1.0, 3%→1.2
        if (sharePct >= 1) return 1.2 + (3 - sharePct) * 0.1;    // 3%→1.2, 1%→1.4
        return 1.4 + (1 - sharePct) * 0.3;                       // 1%→1.4, 0%→1.7
    }

    // Expose for code_after.js Layer 4 use.
    window.ACM = window.ACM || {};
    ACM.getHiddenGemMultiplier = _getHiddenGemMultiplier;
    ACM.getNicheLoyaltyMultiplier = _getNicheLoyaltyMultiplier;
    ACM.NICHE_MARKET_THRESHOLD = NICHE_THRESHOLD;
    // Exposed so port.js can apply Less Competition manually — ports do not
    // pass through Reviews.rateGame so the rateGame patch never fires for them.
    ACM.countActivePlatformGames = function (platformName, company) { return _countActivePlatformGames(platformName, company); };
    ACM.getLessCompetitionBoost  = function (activeCount) { return _getLessCompetitionBoost(activeCount); };

    // Market share of a platform as a percentage of total alive platforms'
    // sales at the given week. Uses the original (non-boost-wrapped) function
    // when available to avoid feedback-loop with platform seller boost.
    function _getMarketSharePercent(platform, currentWeek, company) {
        try {
            var msFn = ACM.getVanillaMarketSize || Platforms.getMarketSizeForWeek;
            var size = msFn.call(Platforms, platform, currentWeek, company);
            if (!size || size <= 0) return 100;  // unknown → treat as non-niche

            var total = 0;
            var plats = Platforms.allPlatforms || [];
            for (var i = 0; i < plats.length; i++) {
                var p = plats[i];
                if (!p) continue;
                var pubWeek = General.getWeekFromDateString(p.published);
                var retWeek;
                try { retWeek = Platforms.getRetireDate(p); } catch (e) { continue; }
                if (currentWeek < pubWeek || currentWeek >= retWeek) continue;
                try {
                    var s = msFn.call(Platforms, p, currentWeek, company);
                    if (s > 0) total += s;
                } catch (e) {}
            }

            // Include player custom consoles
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

    // Count games ever made on this platform: player's full gameLog +
    // rivals' recent game histories (each rival's gameLog is capped at
    // the last 12). No lookback, no on-sale filter — a platform with 30
    // historical releases is "saturated" regardless of which ones are
    // still selling. A platform with 0 releases is the true wide-open
    // opportunity.
    function _countActivePlatformGames(platformName, company) {
        var count = 0;
        try {
            var currentWeek = company.currentWeek;
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var g = log[i];
                if (!g) continue;
                if (g.releaseWeek > currentWeek) continue;
                if (!g.platforms) continue;
                for (var j = 0; j < g.platforms.length; j++) {
                    if (g.platforms[j] && g.platforms[j].name === platformName) {
                        count++;
                        break;
                    }
                }
            }
        } catch (e) {}

        try {
            if (typeof window.acGetRivals === "function") {
                var rivals = window.acGetRivals();
                var currentYear = (company.getCurrentDate ? company.getCurrentDate().year : 1);
                for (var k = 0; k < rivals.length; k++) {
                    var r = rivals[k];
                    if (!r || !r.gameLog) continue;
                    for (var m = 0; m < r.gameLog.length; m++) {
                        var rg = r.gameLog[m];
                        if (!rg || rg.platform !== platformName) continue;
                        if (typeof rg.year !== "number" || isNaN(rg.year)) continue;
                        if (rg.year > currentYear) continue;
                        count++;
                    }
                }
            }
        } catch (e) {}

        return count;
    }

    function _getLessCompetitionBoost(activeCount) {
        if (activeCount <= 0) return 0.4;
        if (activeCount <= 2) return 0.25;
        if (activeCount <= 5) return 0.15;
        if (activeCount <= 9) return 0.05;
        return 0;
    }

    // ── Layer 1: Less Competition score boost ──
    // Patches Reviews.rateGame to add a score bonus after vanilla finishes,
    // based on the lowest active-game count across the game's platforms
    // (so adding a niche platform to a crowded top platform yields the niche
    // bonus). Clamped to 10 max. Slight inconsistency: review messages were
    // generated using the pre-boost score, so messages may not match the
    // displayed number perfectly.
    if (typeof Reviews !== "undefined" && typeof Reviews.rateGame === "function") {
        ACM.patch(Reviews, "rateGame", function (original, d) {
            var company = d;
            var game = d && d.currentGame;
            var minBoost = null;
            try {
                if (game && game.platforms && game.platforms.length) {
                    // The bonus follows the LOWEST game count across the
                    // game's platforms, so pairing a niche platform with a
                    // crowded one still pays the niche bonus. Comparing the
                    // resulting boosts and keeping the SMALLEST inverted
                    // that rule: [crowded 10, niche 0] scored 0 instead of
                    // +0.4, exactly the combination the rule exists for.
                    // The thresholds and bonus values are unchanged.
                    var minCount = null;
                    for (var i = 0; i < game.platforms.length; i++) {
                        var p = game.platforms[i];
                        if (!p || !p.name) continue;
                        var count = _countActivePlatformGames(p.name, company);
                        if (minCount === null || count < minCount) minCount = count;
                    }
                    if (minCount !== null) minBoost = _getLessCompetitionBoost(minCount);
                }
            } catch (e) {}

            var result = original(d);

            try {
                if (game && minBoost !== null && minBoost > 0 &&
                    typeof game.score === "number" && !isNaN(game.score)) {
                    var newScore = Math.min(10, game.score + minBoost);
                    if (!isNaN(newScore)) {
                        if (!game.flags) game.flags = {};
                        game.flags.lessCompetitionBoost = minBoost;
                        game.flags.scoreBeforeNicheBoost = game.score;
                        game.score = newScore;
                    }
                }
            } catch (e) {}

            return result;
        }, "nicheLessCompetition");
    }

    // ── Layer 2 + 3: Fan + revenue multipliers via afterReleaseGame ──
    // Computes per-platform niche multipliers, weighted by each platform's
    // share of total sales. Total game-wide bonus =
    //   1 + sum(platform_i_share × (multiplier_i - 1))
    // where multiplier depends on score:
    //   score >= 7.5 on niche → Hidden Gem multiplier
    //   score < 7.5 on niche → Niche Loyalty multiplier
    //   non-niche           → 1× (no bonus)
    // Applied to game.totalSalesCash and game.fansChangeTarget at release.
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var game = e && e.game;
            var company = e && e.company;
            if (!game || !company) return;
            if (game.flags && game.flags.isExtensionPack) return;
            if (game.flags && game.flags.nicheTotalMultiplier) return;  // already processed
            if (!game.platforms || !game.platforms.length) return;

            // Use max of review-average (captures 10.25 perfect-11 distinction)
            // and game.score (captures Layer 1 less-competition boost which is
            // applied AFTER Reviews.rateGame returns and reviews array is frozen).
            var avgScore = (typeof ACM.getAverageGameScore === "function")
                ? ACM.getAverageGameScore(game) : 0;
            var rawScore = (typeof game.score === "number") ? game.score : 0;
            var score = Math.max(avgScore, rawScore);

            var currentWeek = company.currentWeek;
            var msFn = ACM.getVanillaMarketSize || Platforms.getMarketSizeForWeek;

            // Per-platform market size for proration of niche bonus. Custom
            // platforms with declining marketKeyPoints can extrapolate to a
            // NEGATIVE market size past their last keypoint — a negative size
            // here would shrink totalSize and blow portionOfTotal far past 1,
            // so non-positive / non-numeric sizes are clamped to 0.
            var sizes = [];
            var totalSize = 0;
            for (var i = 0; i < game.platforms.length; i++) {
                var p = game.platforms[i];
                var s = 0;
                if (p) {
                    try {
                        var raw = msFn.call(Platforms, p, currentWeek, company);
                        if (typeof raw === "number" && raw > 0) s = raw;
                    } catch (er) {}
                }
                sizes.push(s);
                totalSize += s;
            }
            if (totalSize <= 0) return;

            var bonusFraction = 0;  // additional multiplier on top of 1.0
            var hiddenGemHits = [];
            var loyaltyHits = [];

            for (var k = 0; k < game.platforms.length; k++) {
                var pk = game.platforms[k];
                if (!pk || !pk.name) continue;
                var sharePct = _getMarketSharePercent(pk, currentWeek, company);
                if (sharePct >= NICHE_THRESHOLD) continue;

                var portionOfTotal = sizes[k] / totalSize;
                var mult;
                if (score >= HIDDEN_GEM_SCORE) {
                    mult = _getHiddenGemMultiplier(sharePct);
                    hiddenGemHits.push({
                        name: pk.name, id: pk.id, sharePct: sharePct, multiplier: mult
                    });
                } else {
                    mult = _getNicheLoyaltyMultiplier(sharePct);
                    loyaltyHits.push({
                        name: pk.name, id: pk.id, sharePct: sharePct, multiplier: mult
                    });
                }
                bonusFraction += portionOfTotal * (mult - 1);
            }

            if (!isFinite(bonusFraction) || bonusFraction <= 0) return;

            // Hard ceiling: a single fully-niche platform (0% share) is the
            // designed maximum at 3x. The cap also guards against any future
            // path that inflates bonusFraction past the intended range.
            var totalMult = Math.min(3, 1 + bonusFraction);
            if (typeof game.totalSalesCash === "number" && !isNaN(game.totalSalesCash)) {
                var newTotal = Math.floor(game.totalSalesCash * totalMult);
                if (isFinite(newTotal)) game.totalSalesCash = newTotal;
            }
            if (typeof game.fansChangeTarget === "number" && !isNaN(game.fansChangeTarget)) {
                var newFans = Math.floor(game.fansChangeTarget * totalMult);
                if (isFinite(newFans)) game.fansChangeTarget = newFans;
            }

            if (!game.flags) game.flags = {};
            if (hiddenGemHits.length) game.flags.hiddenGemPlatforms = hiddenGemHits;
            if (loyaltyHits.length)   game.flags.nicheLoyaltyPlatforms = loyaltyHits;
            game.flags.nicheTotalMultiplier = totalMult;

            // ── Hidden Gem notification ──
            // Vanilla's "First week of sales" notification only fires for the
            // first 2 games of a career (the 10 <= b.rank fallback checks a
            // property that doesn't exist on game objects), so an append-to-
            // existing approach only worked for very-early releases. Push a
            // dedicated CompanyMilestones notification instead — same type as
            // "First week of sales", appears in the queue/sidebar without
            // opening a popup.
            if (hiddenGemHits.length) {
                try {
                    var names = hiddenGemHits.map(function (h) { return h.name; });
                    var listStr = names.length === 1
                        ? names[0]
                        : "{0} and {1}".localize().format(names.slice(0, -1).join(", "), names[names.length - 1]);
                    var notifText = "{0} is gaining cult classic status on {1}. A passionate niche audience is rallying around it, lifting sales beyond what the platform's market share would normally allow.".localize().format(game.title, listStr);
                    var n = new Notification({
                        header: "Cult classic",
                        text:   notifText,
                        type:   NotificationType.CompanyMilestones
                    });
                    company.notifications.push(n);
                } catch (e) {}
            }
        } catch (err) {}
    });

})();
