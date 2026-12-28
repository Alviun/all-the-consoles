// ******************************************************************************************
// FILE: rivals.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Rival Studio system: 6 AI studios, drawn from 7 per game, compete with the player across
// the whole game timeline; the one left out may enter later when a studio has left.
// Each studio releases games, gains fans, and rises and falls with its own form.
// UI uses custom HTML cards instead of cloning #gameDetailsTemplate.
// ******************************************************************************************

(function () {

    // ── Load CSS ──────────────────────────────────────────────────
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel  = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/rivals.css";
        document.head.appendChild(link);
    })();

    // ── TAG mod detection ─────────────────────────────────────────
    var tagCheck = setInterval(function () {
        if (typeof tagMod !== "undefined") { document.body.classList.add("acTagMod"); clearInterval(tagCheck); }
    }, 300);

    // ── Master switch ─────────────────────────────────────────────
    // Per save: company.flags.acRivalsOff (absent = on, so every existing
    // save plays as before). Chosen under Game Options on the new-game screen
    // (code_after.js) and changeable mid-run in the ACM settings tab
    // (darkMode.js); both go through setRivalsEnabled below. Off makes the
    // system inert: nothing seeds, ticks, releases or shows. The flag is read
    // on every call, so a switch takes effect without a reload.
    //
    // The roster itself is still loaded and saved while off. Vanilla builds
    // the save object from an empty {} on every save, so leaving the field
    // out would DROP a save's rival history instead of keeping it; a frozen
    // roster serialized as-is is what lets "on" resume where the studios
    // stopped. acGetRivals returns [] while off, and the consumers in other
    // files all guard for an empty list: achievements read zero,
    // nichePlatforms counts only the player's games, Classic compilations
    // drop the "Also on the line-up" line, remakes and the sequel picker see
    // no acquired IP, and the crash event has nothing to damage.
    //
    // saves.loading fires before GameManager.company is replaced, so nothing
    // on that path may read this flag (it would see the previous save).
    function rivalsEnabled(company) {
        try {
            var co = company || GameManager.company;
            return !(co && co.flags && co.flags.acRivalsOff);
        } catch (e) { return true; }
    }

    // ── Constants ─────────────────────────────────────────────────
    var GENRES = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"];

    // Genre colors and abbreviations used throughout all UIs
    var GENRE_COLOR = { Action:"#E74C3C", Adventure:"#27AE60", RPG:"#8E44AD", Simulation:"#2980B9", Strategy:"#E67E22", Casual:"#16A085" };
    var GENRE_ABBR  = { Action:"AC", Adventure:"AD", RPG:"RP", Simulation:"SIM", Strategy:"STR", Casual:"CAS" };
    // Vanilla GDT genre icon images (from /images/genre icons/ folder)
    var GENRE_IMG   = {
        Action:     "images/genre icons/icon_genre_action.png",
        Adventure:  "images/genre icons/icon_genre_adventure.png",
        RPG:        "images/genre icons/icon_genre_rpg.png",
        Simulation: "images/genre icons/icon_genre_simulation.png",
        Strategy:   "images/genre icons/icon_genre_strategy.png",
        Casual:     "images/genre icons/icon_genre_casual.png"
    };

    // Rival studio logos (see /images/rivals/)
    var RIVAL_LOGO = {
        pinnacle:  "/images/rivals/joystick.png",
        aurora:    "/images/rivals/paper-crane.png",
        velocisoft: "/images/rivals/digital-trace.png",
        neonbyte:  "/images/rivals/3d-meeple.png",
        apex:      "/images/rivals/spiked-snail.png",
        starfall:  "/images/rivals/film-projector.png",
        royalroost: "/images/rivals/bird-scepter.png"
    };

    // Game size tiers, mirrors GDT's Small/Medium/Large/AAA
    // Fan thresholds for unlocking each tier (like the player's company progression)
    var SIZE_TIER       = ["small", "medium", "large", "aaa"];
    var SIZE_LABEL      = { small:"Small", medium:"Medium", large:"Large", aaa:"AAA" };
    var SIZE_COLOR      = { small:"#999", medium:"#2980B9", large:"#27AE60", aaa:"#D4A017" };
    // Base fans gained per game at score 10 (scales down with lower scores).
    // Raised 1.4x on 2026-08-11 after the first IN-ENGINE balance
    // measurement (seeded 30-year journeys, autopilot timeline scenario +
    // rivals.jsonl telemetry). Baseline: rivals averaged 115K fans at year
    // 15 against a competent player's ~390K, so they were economically
    // credible (40M vs the player's 56M) but never a threat to the
    // player's audience. Target: ~200K at year 15.
    //
    // The response is NOT linear in this constant even though fansGained
    // does not multiply by fanReach: the game-size unlocks are fan-gated
    // (medium 6K, large 50K, aaa 500K), so a bigger fan base reaches the
    // bigger tiers earlier, which raises the base again. Measured on the
    // same seed: 1.0x -> 106K, 1.75x -> 290K at year 15. 1.4x interpolates
    // to the 200K target; re-measure after changing it.
    // Original values: small 3500, medium 8500, large 33000, aaa 150000.
    var SIZE_BASE_FANS  = { small:4900,   medium:11900,   large:46200,   aaa:210000  };
    // The multiplier stack (fanReach × platformFactor × marketGrowth ×
    // spread) compounds the revenue base: with twice these bases a Large
    // game scoring 7.3 earned $262M. With these bases and the caps on the
    // two biggest multipliers (see calcEarnings) a hit Large game lands
    // around $50M; a Large base of 2.5M left the rivals under-earning.
    var SIZE_BASE_REV   = { small:220000, medium:500000, large:3500000, aaa:20000000 };
    // Afterglow weeks, how long residual sales trickle in after a release
    var SIZE_AFTERGLOW  = { small:2,      medium:4,       large:8,       aaa:16      };
    // Fan loss % when a game flops (< 5 score)
    var SIZE_FAN_LOSS   = { small:0.03,   medium:0.05,    large:0.08,    aaa:0.13    };
    // Size multiplier for game development cooldown (bigger games take longer)
    var SIZE_COOLDOWN   = { small:4,      medium:10,      large:20,      aaa:32      };
    // Development cost deducted from revenue when a game ships (regardless of score)
    var SIZE_DEV_COST   = { small:25000,  medium:150000,  large:900000,  aaa:5000000 };
    // Monthly overhead (rent, salaries, upkeep) — deducted every 4 weeks in tick()
    var SIZE_OVERHEAD   = { small:8000,   medium:35000,   large:150000,  aaa:400000  };
    // Fan milestones that trigger industry news notifications
    var MILESTONES      = [50000, 100000, 500000, 1000000, 5000000];
    var MILESTONE_LABEL = { 50000:"50K", 100000:"100K", 500000:"500K", 1000000:"1M", 5000000:"5M" };

    // Trash-talk ("{0} takes a shot"): a studio in strong form with more fans
    // than the player may arm the decision with TRASH_WEEKLY_CHANCE a week,
    // from displayed year TRASH_FIRST_YEAR. Each studio then waits
    // TRASH_RIVAL_YEARS, and the industry TRASH_GLOBAL_YEARS before any studio
    // speaks again (the latest lastTrashTalkYear among the studios, so saves
    // from before the rule need no new field). With 6 years per studio and no
    // industry wait, the statistics on 2026-10-16 had 746 answers in 118
    // saves, 6.3 per save.
    var TRASH_WEEKLY_CHANCE = 0.015, TRASH_FIRST_YEAR = 6, TRASH_RIVAL_YEARS = 12, TRASH_GLOBAL_YEARS = 5;

    // Late fans: without them the studios fall far behind the players late
    // in a game. Each studio's fans grew by about the same amount every year while a
    // player's sales and fan gains grow with the fans already won (vanilla
    // Sales.calculateSales: existing fans up to 1.5M, a tenth above). From
    // displayed year LATE_FROM, ramped in over LATE_RAMP years, a game scoring
    // 7 or more also wins LATE_FAN x (1 + random) of those counted fans. In
    // the model (_scripts/rival_dyn_proto.js) 0.15 puts the largest studio at
    // the median player's fans from year 35 (statistics 2026-10-16: 3.9M at
    // years 35-39) and the median studio at about half; nothing changes
    // before year 25. Revenue is unchanged: the biggest rival hit of a year
    // already matched the median player's late (288M against 222M).
    var LATE_FROM = 25, LATE_RAMP = 5, LATE_FAN = 0.15, LATE_CAP = 1.5e6;
    // The late fans fade as a studio nears the player: in full while the
    // studio has under LATE_CATCH_FULL of the player's fans, none from
    // LATE_CATCH_NONE, linear between. The late fans compound on the studio's
    // own fans and the close-ranks investment starts when the player has
    // twice the top studio's fans, so for a strong player both began around
    // year 25 and carried the top studio far past the player (statistics
    // 2026-11-14: players leading 49 % at year 23, 30 % at years 29-32; top
    // studio 1.31 x the median player at year 35). In the model with a player
    // (scratchpad rivalcheck/model_cap.js, 400 runs) a strong player whose
    // growth slows after year 25 lost the lead by year 35 in 44 % of games,
    // the top studio up to 1.33 x (p90); with the fade 15 %, up to 1.03 x, and
    // the top studio sits at 0.95 x the median player at year 35. Shared
    // studios in a multiplayer room keep the late fans in full: the same
    // simulation runs in every game and cannot depend on one player's fans.
    var LATE_CATCH_FULL = 0.6, LATE_CATCH_NONE = 1.0;

    // The studios answer a runaway leader. "Far ahead":
    // the player has LEAD_RATIO times the fans of the largest living studio.
    // Then every studio puts a larger share of its cash into talent
    // (formYear), a studio may try to hire one of the player's staff (at
    // most every POACH_GAP_YEARS), and a studio may bid for a platform maker
    // the player is a Preferred or Strategic Partner of (at most every
    // BID_GAP_YEARS, once per maker).
    var LEAD_RATIO = 2, LEAD_INVEST_SHARE = 0.40, LEAD_INVEST_CAP = 0.045;
    var POACH_GAP_YEARS = 6, POACH_WEEKLY = 1 / 72, POACH_TALENT = 0.03, POACH_SCORE = 0.4;
    // Keeping the staffer is a promotion: the salary is multiplied by
    // PROMO_SALARY for good, and the staffer takes PROMO_LEAVE_WEEKS off once
    // the current task is done. A one-off payment of a year's salary was
    // under 1% of a late studio's yearly game income, so keeping was never a
    // real choice (all 25 answers in the statistics kept the staffer).
    var PROMO_SALARY = 2, PROMO_LEAVE_WEEKS = 8;
    // Letting the staffer go is a deal as well: the rival pays a transfer fee
    // of POACH_FEE_MONTHS of salary, and the staffer trains a replacement:
    // the next hire within POACH_MENTOR_WEEKS comes POACH_MENTOR_SHARE of the
    // way up to the leaver in each skill where the leaver was better. With
    // nothing on that side, all 18 answers under 6.5.0 promoted.
    var POACH_FEE_MONTHS = 60, POACH_MENTOR_WEEKS = 48, POACH_MENTOR_SHARE = 0.5;
    var POACH_SKILLS = [["designFactor", "Design"], ["technologyFactor", "Technology"], ["speedFactor", "Speed"], ["researchFactor", "Research"]];
    var BID_GAP_YEARS = 8, BID_WEEKLY = 1 / 96, BID_SHARE = 0.2, BID_MIN = 100000, BID_POINTS = 15, BID_SCORE = 0.5, BID_MIN_LEVEL = 3;
    // Agent Blowfish's dossier (once per game): from displayed year
    // LEAK_FROM_YEAR, while a studio makes large or AAA games, the vanilla
    // spy offers that studio's next release; bought, the release is planned
    // LEAK_WEEKS_MIN-MAX weeks ahead with its score rolled now, so the
    // dossier can tell the player what is coming.
    var LEAK_FROM_YEAR = 9, LEAK_WEEKLY = 1 / 96, LEAK_WEEKS_MIN = 20, LEAK_WEEKS_MAX = 28;
    var LEAK_PRICE = { large: [300000, 600000], aaa: [2000000, 4000000] };

    // Head-to-head launches: a player game and a rival game of the same
    // genre released within H2H_WINDOW weeks of each other split the
    // audience. The lower-scoring side gives up H2H_BASE of that release's
    // sales and fan gain, scaled by the winner's fan base against the
    // loser's (clamped to H2H_SCALE_MIN..MAX, so 5-15%). Only a real hit
    // (winner score >= H2H_MIN_SCORE) pulls an audience; a tie changes
    // nothing. Each game takes part in at most one head-to-head.
    var H2H_WINDOW = 4, H2H_BASE = 0.10, H2H_MIN_SCORE = 7, H2H_SCALE_MIN = 0.5, H2H_SCALE_MAX = 1.5;
    // Rival hits as platform sellers: a rival release scoring at least
    // RIVAL_PS_MIN_SCORE adds RIVAL_PS_TARGET to its platform's
    // platform-seller boost (the contributor list in code_after.js that the
    // player's own hits use), ramped over RIVAL_PS_WEEKS weeks. Rival
    // contributions on one platform stop at RIVAL_PS_CAP in total; the
    // player's +20% cap is separate.
    var RIVAL_PS_TARGET = 0.01, RIVAL_PS_CAP = 0.05, RIVAL_PS_WEEKS = 10, RIVAL_PS_MIN_SCORE = 9.0;
    // Rival franchises: a release can be a sequel to an earlier title of
    // the same genre that scored at least SEQUEL_ROOT_SCORE. Sequels II-IV
    // carry a score and fan bonus; V is franchise fatigue and ends the
    // series, as does any sequel scoring below SEQUEL_CONTINUE_SCORE.
    // Every entry keeps the first game's genre and topic.
    var SEQUEL_CHANCE = 0.35, SEQUEL_ROOT_SCORE = 7, SEQUEL_CONTINUE_SCORE = 6, SEQUEL_MAX_NO = 5;
    var SEQUEL_NUMERAL = { 2:"II", 3:"III", 4:"IV", 5:"V" };
    // Until 7.3.0 a new game could be called "Steel Mandate III" or "Mega
    // Megaplex X". Such a title starts no series ("Steel Mandate III II").
    var NUMBERED_TITLE = / (II|III|IV|V|X|\d)$/;
    // Genre chase: after GENRE_CHASE_YEARS straight years with the player
    // leading a genre, one rival that does not make it may adopt it with
    // GENRE_CHASE_CHANCE per year, dropping its weakest genre. One shift
    // per rival and one per genre for the whole game.
    var GENRE_CHASE_YEARS = 5, GENRE_CHASE_CHANCE = 0.20;
    // Acquisition: every studio has a price (2026-09-14). Price = ACQ_BASE
    // plus the studio's own cash times a multiplier between ACQ_MULT_LOW (it
    // has lost its audience) and ACQ_MULT_HIGH (still at its peak), plus
    // ACQ_FAN_PRICE per fan. A studio can only be bought once it is
    // ACQ_MIN_AGE_YEARS old. The buyer receives a share of the fans between
    // ACQ_FAN_SHARE_LOW (peak studio, its fans stay loyal to the old brand)
    // and ACQ_FAN_SHARE_HIGH (fading studio), the genre history, one
    // undiscovered topic and the back catalog income fading over
    // ACQ_CATALOG_WEEKS.
    var ACQ_FAN_PRICE = 250, ACQ_BASE = 1000000, ACQ_CATALOG_WEEKS = 240;
    var ACQ_MIN_AGE_YEARS = 2, ACQ_MULT_LOW = 1.2, ACQ_MULT_HIGH = 3.0;
    var ACQ_FAN_SHARE_LOW = 0.20, ACQ_FAN_SHARE_HIGH = 0.40;
    // Smear campaign: the rival's next release scores SMEAR_SCORE_HIT
    // lower. SMEAR_BACKFIRE of campaigns are traced back to the player
    // (fine, fan loss, the rival gains sympathy); every SMEAR_SCANDAL_EVERY
    // exposed campaign is an industry scandal instead.
    var SMEAR_SCORE_HIT = 1.0, SMEAR_BACKFIRE = 0.30, SMEAR_COOLDOWN = 48, SMEAR_FINE = 75000, SMEAR_FAN_LOSS = 0.04, SMEAR_RIVAL_GAIN = 0.03;
    var SMEAR_SCANDAL_EVERY = 5, SMEAR_SCANDAL_FAN_LOSS = 0.10, SMEAR_SCANDAL_CASH_SHARE = 0.08, SMEAR_SCANDAL_CASH_MIN = 250000;
    // Studio form: a studio rises and falls from its own state, not on a
    // schedule. A game's
    // quality comes from the personality's dice plus the studio's state:
    // FORM_K x (talent - industry standard) + FORM_M_SCORE x momentum, minus
    // FORM_TECH_PEN while the studio has not mastered the current hardware
    // generation. The standard rises FORM_STD_RATE a year, so a studio that
    // stops investing falls behind on its own. Once a year talent gains from
    // investment (FORM_INVEST_SHARE of the cash above a year of overhead,
    // FORM_INVEST_COST months of overhead per 0.01 talent, at most
    // FORM_INVEST_CAP, nothing FORM_ELITE above the standard), moves
    // FORM_REVERT of the way back toward the standard (firm performance
    // reverts 25-38 % a year in the research, _docs/rival-research-2026-10-12.md),
    // loses FORM_DRIFT to turnover and FORM_NOISE at random; key staff leave
    // with FORM_LEAVE_* odds; fans fall FORM_FAN_CHURN without new games.
    // Calibrated in _scripts/rival_dyn_proto.js against the old model.
    var FORM_K = 6.0, FORM_STD_BASE = 0.50, FORM_STD_RATE = 0.006, FORM_M_SCORE = 0.5;
    var FORM_DRIFT = 0.005, FORM_NOISE = 0.03, FORM_REVERT = 0.15, FORM_ELITE = 0.15;
    var FORM_INVEST_SHARE = 0.25, FORM_INVEST_COST = 6, FORM_INVEST_CAP = 0.03;
    var FORM_HIT_SCORE = 8.5, FORM_FLOP_SCORE = 4, FORM_HIT_T = 0.01, FORM_FLOP_T = 0.01, FORM_HIT_M = 0.35, FORM_FLOP_M = 0.40, FORM_M_DECAY = 0.7;
    var FORM_LEAVE_BASE = 0.03, FORM_LEAVE_CRISIS = 0.05, FORM_LEAVE_TOP = 0.03, FORM_LEAVE_MIN = 0.05, FORM_LEAVE_MAX = 0.10;
    var FORM_TECH_PEN = 0.8, FORM_ADAPT_BASE = 0.30, FORM_ADAPT_T = 0.8, FORM_ADAPT_CASH = 0.15;
    var FORM_FAN_CHURN = 0.03, FORM_WIND_GAP = 0.08, FORM_STRONG = 0.3, FORM_SLIPPING = -0.3;
    // The blockbuster's best-of-two dice average about a point above the
    // others'; without an offset the blockbuster studio led most games.
    var FORM_PERSONALITY_OFFSET = { blockbuster: -0.8 };
    // A new studio's talent: the standard plus a random FORM_START_MIN to
    // FORM_START_MIN + FORM_START_RANGE, so each game starts differently.
    var FORM_START_MIN = -0.02, FORM_START_RANGE = 0.08;
    // Roster: every game draws ROSTER_SIZE of the DEFS studios at random, so
    // the field differs between games and the rest wait outside. Once a
    // studio has left (bankruptcy, wind-down, collapse or a buyout), a
    // waiting one enters at a displayed year turn with ENTRY_CHANCE. It
    // starts small: ENTRY_FANS_MIN plus up to ENTRY_FANS_RANGE fans,
    // ENTRY_CASH and a talent ENTRY_TALENT_MIN to ENTRY_TALENT_MIN +
    // ENTRY_TALENT_RANGE from the standard (the entrant spread of the
    // research prototype, _scripts/rival_dyn_proto.js). Its sudden-collapse
    // risk starts ENTRY_COLLAPSE_YEARS after it entered.
    var ROSTER_SIZE = 6, ENTRY_CHANCE = 0.30, ENTRY_FANS_MIN = 2000, ENTRY_FANS_RANGE = 8000, ENTRY_CASH = 500000;
    var ENTRY_TALENT_MIN = -0.03, ENTRY_TALENT_RANGE = 0.11, ENTRY_COLLAPSE_YEARS = 10;
    // Fan history samples kept per studio (one per displayed year).
    var HISTORY_MAX = 60;
    // Release log per studio. Kept for the whole game since 2026-09-14 (it
    // was a rolling 12-entry log before); GAMELOG_MAX is a safety cap far
    // above a 45-year output (about 2.5 releases a year at most).
    // pickSequel still scans only the newest SEQUEL_ROOT_WINDOW entries for
    // standalone roots, so the franchise rate measured in the five-seed
    // batch (2026-09-12) is unchanged by the longer log.
    var GAMELOG_MAX = 200, SEQUEL_ROOT_WINDOW = 12;
    // The history dialog shows royalSlider bullets up to this many games;
    // longer logs get a "n / total" counter instead (67 bullets wrapped
    // into two rows in the probe photo).
    var HISTORY_BULLETS_MAX = 24;

    // ── Sound helper ──────────────────────────────────────────────
    function acPlayBtnSound() { try { createjs.Sound.play("clickSound"); } catch(e) {} }

    // ── Rival logo: colored SVG badge with studio initial ─────────
    function rivalLogoUri(color, name) {
        var letter = name ? name.charAt(0).toUpperCase() : "?";
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64">' +
                  '<rect width="64" height="64" rx="10" fill="' + color + '"/>' +
                  '<text x="32" y="46" font-size="36" font-family="Arial,sans-serif" font-weight="bold" ' +
                  'fill="white" text-anchor="middle">' + letter + '</text></svg>';
        return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    // Cache for composited rival logos (color bg + transparent PNG logo)
    var _rivalImgCache = {};

    // Draws rival logo onto a coloured rounded-rect background via Canvas.
    // First call returns SVG badge (same colour) while image loads; subsequent
    // calls return the cached data-URL composite so the colour always shows.
    // Marker stored on Notification.image instead of the data-URL composite;
    // resolveRivalImageRef swaps it back at display time. A marker for an
    // unknown id (a rival removed in a later version) resolves to no image.
    var RIVAL_IMG_PREFIX = "acrival:";
    function getRivalImageRef(rival) {
        return RIVAL_IMG_PREFIX + rival.id;
    }
    function resolveRivalImageRef(n) {
        try {
            if (!n || typeof n.image !== "string" || n.image.indexOf(RIVAL_IMG_PREFIX) !== 0) return;
            var id = n.image.substring(RIVAL_IMG_PREFIX.length);
            var found = null;
            for (var i = 0; i < rivals.length; i++) {
                if (rivals[i] && rivals[i].id === id) { found = rivals[i]; break; }
            }
            n.image = found ? getRivalImage(found) : null;
        } catch (e) {}
    }

    function getRivalImage(rival) {
        var color = rival ? (rival.color || '#888') : '#888';
        var file  = rival && RIVAL_LOGO[rival.id];

        if (!file || typeof allconsoles2026_modPath === 'undefined') {
            return rivalLogoUri(color, rival ? rival.name : '');
        }

        var src      = allconsoles2026_modPath + file;
        var cacheKey = (rival.id || '') + '_' + color;

        if (_rivalImgCache[cacheKey]) return _rivalImgCache[cacheKey];

        // Kick off async composite — return SVG badge as the immediate placeholder
        (function(key, imgSrc, bgColor) {
            var img  = new Image();
            img.onload = function() {
                try {
                    var SIZE = 256, PAD = 32, R = 40;
                    var canvas = document.createElement('canvas');
                    canvas.width = SIZE; canvas.height = SIZE;
                    var ctx = canvas.getContext('2d');
                    // Rounded-rect colour background
                    ctx.fillStyle = bgColor;
                    ctx.beginPath();
                    ctx.moveTo(R, 0);
                    ctx.lineTo(SIZE - R, 0);   ctx.quadraticCurveTo(SIZE, 0,    SIZE, R);
                    ctx.lineTo(SIZE, SIZE - R); ctx.quadraticCurveTo(SIZE, SIZE, SIZE - R, SIZE);
                    ctx.lineTo(R, SIZE);        ctx.quadraticCurveTo(0,    SIZE, 0, SIZE - R);
                    ctx.lineTo(0, R);           ctx.quadraticCurveTo(0,    0,    R, 0);
                    ctx.closePath();
                    ctx.fill();
                    // Logo centred with padding
                    ctx.drawImage(img, PAD, PAD, SIZE - 2 * PAD, SIZE - 2 * PAD);
                    _rivalImgCache[key] = canvas.toDataURL('image/png');
                } catch(e) {}
            };
            img.src = imgSrc;
        })(cacheKey, src, color);

        return rivalLogoUri(color, rival ? rival.name : '');
    }
    // The composite is built asynchronously, so the first notice of a session
    // for a studio, and a newly entered studio's announcement, showed the
    // letter placeholder. Every studio's composite is built once the mod has
    // loaded.
    function warmRivalImages() {
        for (var i = 0; i < DEFS.length; i++) { try { getRivalImage(DEFS[i]); } catch (e) {} }
    }
    try { if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, warmRivalImages); } catch (eWarm) {}

    // Title word pools per genre
    var TITLE_POOL = {
        Action:     {
            adj:    ["Iron","Steel","Shadow","Venom","Neon","Blaze","Thunder","Dark","Rogue","Hyper","Crimson","Razor","Ghost","Atomic","Savage","Onyx","Viper","Brimstone","Tungsten","Feral"],
            noun:   ["Protocol","Strike","Front","Legion","Rush","Fury","Code","Edge","Squad","Force","Vendetta","Onslaught","Reckoning","Breach","Salvo","Mandate","Warpath","Ambush","Doctrine","Backlash"],
            single: ["Blaze","Vortex","Rampage","Thunder","Surge","Havoc","Renegade","Fury","Backdraft","Deadbolt","Warhead","Shrapnel","Killswitch","Overkill","Bloodline","Hardpoint","Flatline"],
            triple: ["The Bullet Paid Cash","Iron Blood Oath","Neon Rush Protocol","Dark Strike Force","Venom Code Zero","Last Light Over Kowloon","Nine Lives of Atlas Vane","Concrete Saints","The Tungsten Curtain","Hollow Point Doctrine"]
        },
        Adventure:  {
            adj:    ["Lost","Hidden","Crystal","Hollow","Forgotten","Ancient","Vast","Sunken","Iron","Drifting","Whispering","Verdant","Stormbound","Glimmering","Twilight","Saltworn","Faraway"],
            noun:   ["Passage","Isle","Chronicles","Frontier","Shores","Expanse","Path","Realm","Gate","Compass","Cartograph","Beacon","Cairn","Threshold","Crossing","Wilds","Atlas","Lantern"],
            single: ["Wayfarer","Wanderer","Horizon","Expedition","Odyssey","Journey","Relic","Driftwood","Skyfarer","Foglight","Lodestar","Castaway","Greenhollow","Mistreach","Trailhead"],
            triple: ["Lost Isle Chronicles","The Hidden Path Home","Ancient Shores Saga","Hollow Realm Gate","Forgotten Frontier","Where the Maps End","Ten Thousand Doors","The Cartographer's Last Map","Saltwind and Stone","Lantern of the Drowned Coast"]
        },
        RPG:        {
            adj:    ["Moonfall","Dragon","Ember","Crimson","Obsidian","Silver","Ashen","Golden","Shattered","Sundered","Hallowed","Witchlight","Thornwood","Frostborn","Gravewind","Emberfall","Candlelit"],
            noun:   ["Legacy","Odyssey","Throne","Prophecy","Saga","Chronicles","Age","Covenant","Epoch","Lament","Requiem","Pilgrimage","Mantle","Reverie","Vesper","Threnody","Sovereign"],
            single: ["Evermore","Wraithbound","Ascendant","Nightfall","Covenant","Exodus","Revenant","Hollowcrown","Witchmark","Gravesong","Emberwake","Thornheart","Lastlight","Soulforge","Wyrmrest"],
            triple: ["Dragon Ember Legacy","Vigil at the Crimson Throne","Moonfall Prophecy Age","Silver Covenant Saga","Ashen Chronicles","Ashes of a Borrowed Sun","The Pale King's Lament","The Hollow Coronation","Wyrmrest Requiem","Saltforge and Crown","One Point Seven"]
        },
        Simulation: {
            adj:    ["Mega","Ultra","City","World","Global","Micro","Turbo","Deep","Municipal","Skyline","Boomtown","Orbital","Subterra","Greenfield","Overclocked","Hyperloop","Frontier"],
            noun:   ["Tycoon","Builder","Manager","Empire","Architect","Corp","Lab","Grid","Works","Syndicate","Foundry","Megaplex","Hatchery","Reactor","Logistics","Habitat","Refinery","Dynasty"],
            single: ["Operator","Governor","Foreman","Mogul","Overseer","Magnate","Gridlock","Breadwinner","Stockpile","Conglomerate","Payload","Sprawl","Overhead"],
            triple: ["City Empire Builder","World Corp Tycoon","Mega Grid Manager","Open World Architect","Deep Lab Works","The 99-Year Lease","Margin of Error","Quarterly Earnings","Boomtown or Bust","Subterra Reactor Works","Corporate Control"]
        },
        Strategy:   {
            adj:    ["Grand","Total","Supreme","Iron","Quantum","Binary","Imperial","Crimson","Steel","Stormcrest","Highmarch","Sovereign","Gilded","Ironclad","Cinder","Snowbound"],
            noun:   ["Command","Dominion","Conquest","Tactics","Wars","Conflict","Front","Advance","Rule","Stratagem","Bulwark","Doctrine","Hegemony","Theater","Ascendancy","Gambit","Bastion","Crucible"],
            single: ["Overlord","Vanguard","Sentinel","Kingmaker","Warlord","Strategos","Checkmate","Stalemate","Endgame","Chokepoint","Spearhead","Brinkmanship","Encirclement"],
            triple: ["Grand Iron Command","Tactics for a Wet Tuesday","Quantum Dominion Wars","Supreme Conquest Rule","Binary Conflict Front","The Brokered Peace","Cabinet of Generals","Doctrine of the Cinder Throne","Winter Doctrine","The Last Diplomat","Defend Scania!"]
        },
        Casual:     {
            adj:    ["Happy","Magic","Bubble","Super","Dream","Lucky","Cozy","Tiny","Bouncy","Sunny","Marshmallow","Pebble","Cinnamon","Wobble","Puddle","Snuggle","Doodle","Twinkle","Jellybean"],
            noun:   ["Quest","Land","Saga","World","Park","Farm","Party","Rush","Club","Town","Hideaway","Sprinkles","Meadow","Hopscotch","Lagoon","Cottage","Daydream","Fiesta","Picnic"],
            single: ["Bloom","Jamboree","Joyride","Springtime","Picnic","Bonanza","Carousel","Sugarrush","Pawprint","Sunnyside","Cuddlebug","Fluffington","Bumblebee","Wigglework","Tamichi"],
            triple: ["Happy Dream World","Magic Farm Party","Cozy Town Rush","Lucky Quest Land","Bubble Saga Park","The Great Muffin Migration","Sock Drawer Symphony","Hug a Mountain","Tea for the Whole Town","Ants at the Picnic Table"]
        }
    };
    // Only for a sequel whose numbered titles are taken (sequelTitle). A new
    // game never gets one: it would read as part of a series that does not
    // exist.
    var SEQUEL_SUFFIXES = ["Origins","Reborn","Rising","Returns","Unleashed","Redux","Awakening","Remix","Encore"];
    // Share of new games titled after their topic (rivalTitles.js); the rest
    // use the platform and genre pools.
    var TOPIC_TITLE_CHANCE = 0.5;
    // Chance that a new game takes one of the titles that almost were
    // (rivalTitles.js) when one fits its topic, genre and date.
    var ALMOST_TITLE_CHANCE = 0.3;

    // A small curated layer of platform-flavoured titles. Each hardware style
    // contributes one title per genre; the large combinatorial genre pools
    // remain the main source so these names stay occasional and distinctive.
    // More specific groups come first because some systems fit several styles.
    var PLATFORM_TITLE_GROUPS = [
        {
            platforms: ["Nintendo DS","Nintendo DSi","3DS","iPhone","iPad","iPod touch","Android","Surface","PlayStation Vita"],
            titles: {
                Action:"Glassscreen Renegade", Adventure:"Fingertip Atlas", RPG:"Portrait Kingdoms",
                Simulation:"Tapworks", Strategy:"Touchpoint Tactics", Casual:"One More Swipe"
            }
        },
        {
            platforms: ["Virtual Boy","R-Zone","3D Gamate","PlayStation VR","Oculus Rift","HTC Vive","PlayStation VR2","Oculus Go","Oculus Quest","Oculus Quest 2","Meta Quest 3"],
            titles: {
                Action:"Phantom Hands", Adventure:"Beyond the Visor", RPG:"Halls of Presence",
                Simulation:"Roomscale Operator", Strategy:"Six Degrees of Command", Casual:"Headset House Party"
            }
        },
        {
            platforms: ["Nintendo Switch","Nintendo Switch 2","Steam Deck","ROG Ally","Lenovo Legion Go","Logitech G Cloud","NVIDIA SHIELD Portable"],
            titles: {
                Action:"Dockside Renegade", Adventure:"The Anywhere Road", RPG:"Realms in Transit",
                Simulation:"Handheld Headquarters", Strategy:"Portable Front", Casual:"Couch to Commute"
            }
        },
        {
            platforms: ["Wii","Wii U","Vii","XaviXPORT","Nex Playground"],
            titles: {
                Action:"Gesture Force", Adventure:"The Moving Path", RPG:"Heroes in Motion",
                Simulation:"Living Room League", Strategy:"Point and Command", Casual:"Couch Champions"
            }
        },
        {
            platforms: ["Arduboy","Playdate","Thumby","Pandora","GP32","GP2X","Caanoo","Dingoo A320","GCW Zero"],
            titles: {
                Action:"One-Bit Blitz", Adventure:"The Tiny Expedition", RPG:"Kingdom on a Keychain",
                Simulation:"Micro Workshop", Strategy:"Bitwise Brigade", Casual:"Buttonbox Picnic"
            }
        },
        {
            platforms: ["V.Smile","V.Smile Baby Infant Development System","V.Flash","Leapster","Didj","Leapster Explorer","InnoTab","MobiGo","Kids Pad","VTech Socrates","PreComputer 1000","Children's Discovery System","VideoSmarts","Sega Pico","Advanced Pico Beena","iXL","Terebikko","Net Jet","Video Challenger","Video Driver","LJN Video Art","K-Magic","Etch A Sketch Animator 2000","View-Master Interactive Vision","Picno","digiBLAST","Action Max","BBC Bridge Companion","HyperScan","Playdia","Tomy Tutor"],
            titles: {
                Action:"Alphabet Rescue", Adventure:"The Curiosity Club", RPG:"Kingdom of Questions",
                Simulation:"Classroom Architect", Strategy:"Logic Garden", Casual:"Word Workshop"
            }
        },
        {
            platforms: ["Amiga CD32","PC-FX","LaserActive","Pippin","CD-i","3DO Interactive Multiplayer","FM Towns Marty","Video Information System","Nuon","Commodore CDTV","Sega CD","TurboGrafx-CD","CD-ROM\u00B2 System","Neo Geo CD"],
            titles: {
                Action:"Laserline", Adventure:"The Silver Disc", RPG:"Digital Odyssey",
                Simulation:"Multimedia Mogul", Strategy:"Disc Sector Command", Casual:"Karaoke Carnival"
            }
        },
        {
            platforms: ["Google TV","GameStick","M.O.J.O.","PlayStation TV","Fire TV","Nexus Player","Fire TV Cube","Apple TV","Atari VCS","NVIDIA SHIELD","Ouya","Zeebo","Steam Machines (2015)","Steam Machine","Google Stadia"],
            titles: {
                Action:"Couch Circuit", Adventure:"Channel Null", RPG:"Living Room Legends",
                Simulation:"Streamline Studios", Strategy:"Remote Command", Casual:"Sofa Party"
            }
        },
        {
            platforms: ["PC","IBM PC","Linux","BBC Micro","Amstrad PCW","Apple II","Commodore 128","Electronika BK","PC-9801","TI-99/4A","TRS-80","TRS-80 Color Computer","Commodore PET","ZX81","Macintosh","68K Macintosh","Power Macintosh","iMac G3","Intel Mac","Apple Silicon Mac","Commodore 64","Commodore 16","VIC-20","Amiga","Atari ST","Atari 8-bit computers","Amstrad CPC","ZX Spectrum","MSX","Sharp X1","FM-7","Sharp X68000","FM Towns","PC-8801"],
            titles: {
                Action:"Keyboard Commando", Adventure:"Diskette Detective", RPG:"Lords of the Loading Screen",
                Simulation:"Home Office Empire", Strategy:"Silicon Frontier", Casual:"Desktop Diversions"
            }
        },
        {
            platforms: ["Game & Watch","Microvision","Game Boy","Game Boy Color","Game Boy Advance","Game Boy Advance SP","Game Gear","Lynx","PSP","Genesis Nomad","WonderSwan","WonderSwan Color","N-Gage","Gizmondo","digiBLAST","Zodiac","game.com","GameKing","Mega Duck","Gamate","TurboExpress","Neo Geo Pocket","Neo Geo Pocket Color","Watara Supervision","Pok\u00E9mon mini","Epoch Game Pocket Computer","Palmtex PVS","Digi Casse","Monon Color"],
            titles: {
                Action:"Pocket Shock", Adventure:"The Long Ride Home", RPG:"Backpack Kingdom",
                Simulation:"Pocket Workshop", Strategy:"Commuter Command", Casual:"Bus Stop Bonanza"
            }
        },
        {
            platforms: ["Arcade Machine","Neo Geo AES"],
            titles: {
                Action:"Quarterstorm", Adventure:"The Last Cabinet", RPG:"Coin-Op Champions",
                Simulation:"Arcade Operator", Strategy:"Credit Feed Command", Casual:"One More Continue"
            }
        },
        {
            platforms: ["Atari 2600","Atari 5200","Atari 7800","Atari XEGS","Vectrex","Arcadia 2001","NES","SNES","Nintendo 64","Master System","Sega Genesis","SG-1000","Sega Mark III","ColecoVision","Intellivision","Fairchild Channel F","Bally Astrocade","Magnavox Odyssey\u00B2","Cassette Vision","Super Cassette Vision"],
            titles: {
                Action:"Joystick Vanguard", Adventure:"Cartridge Trails", RPG:"The Eight-Bit Oath",
                Simulation:"Bedroom Arcade", Strategy:"Turn-Based Television", Casual:"High Score Holiday"
            }
        }
    ];

    // Kept for the whole save, not only the 12 releases visible in each rival's
    // game log. This prevents an old title from returning after it scrolls out.
    var _usedRivalTitles = {};

    // ── Shared studios in a multiplayer room ──────────────────────
    // In a New Year sync room created with the AI studios on, every game in
    // the room runs the same studios (company.flags.acRvShare = { seed: the
    // room code }). Nothing is sent week by week: each game runs the same
    // simulation from the same start, with
    //  - a random source seeded from the room code, the studio and the week
    //    (rngScope), never Math.random;
    //  - the week vanilla is processing (proceedOneWeek's own argument), not
    //    currentWeek, which is fractional and can be several weeks ahead
    //    when one frame covers more than a week;
    //  - inputs every game in the room has alike: the game's and this mod's
    //    platforms and topics only, unboosted market sizes, no player
    //    console, no player in the genre leaderboard, no player titles;
    //  - what a player does to a studio (a caught spy, a smear campaign, a
    //    head-to-head win, a buyout, licence money) written to a ledger that
    //    every game applies at the next New Year in the same order.
    // At the end of each year every game also sends its whole roster packed
    // with a hash (rv); the room's New Year sync waits until each studio has
    // sent it, and a game whose roster differs from the reference (the
    // lowest studio id that sent the same year) takes the reference's. That
    // heals what another mod, a different game version or a late join would
    // otherwise carry on for good.
    var _share = null;
    var _shState = { gen: null, crash: false };
    var _rng = null;
    var _rosterVer = 0;
    var VANILLA_TOPIC = {};
    ("Sports|Military|Medieval|Space|Racing|Fantasy|Pirate|Sci-Fi|Airplane|Dungeon|Mystery|Martial Arts|History|Horror|Business|" +
     "Transport|Comedy|Ninja|Romance|Movies|Spy|Detective|Cyberpunk|UFO|Hospital|Evolution|Time Travel|Life|Virtual Pet|Vocabulary|" +
     "Hunting|Law|Game Dev|City|School|Fashion|Zombies|Hacking|Government|Prison|Surgery|Music|Rythm|Superheroes|Post Apocalyptic|" +
     "Alternate History|Vampire|Werewolf|Aliens|Wild West|Dance|Cooking|Farming|Crime|Disasters|Assassin|Thief|Colonization|" +
     "Construction|Mythology|Abstract|Mad Science|Extreme Sports|Dystopian|Expedition|Technology").split("|").forEach(function (id) { VANILLA_TOPIC[id] = true; });
    // Read by the Mod Maker's conditions (modMaker.js).
    window.ACM = window.ACM || {};
    window.ACM.vanillaTopicIds = VANILLA_TOPIC;

    var imul = Math.imul || function (a, b) {
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    };
    // FNV-1a with a final mix, as mpMarket.js seeds its trend schedule.
    function hash32(s) {
        var h = 0x811c9dc5 | 0;
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = imul(h, 16777619); }
        h ^= h >>> 16; h = imul(h, 0x85ebca6b); h ^= h >>> 13; h = imul(h, 0xc2b2ae35); h ^= h >>> 16;
        return h >>> 0;
    }
    function mulberry32(a) {
        return function () {
            a = (a + 0x6D2B79F5) | 0;
            var t = imul(a ^ (a >>> 15), 1 | a);
            t = (t + imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function rand() { return _rng ? _rng() : Math.random(); }
    // Opens a seeded stream for one step of the shared simulation; null (or
    // a game that does not share) goes back to Math.random.
    function rngScope(key) { _rng = (_share && key != null) ? mulberry32(hash32(_share.seed + "|" + key)) : null; }
    // JSON with every object's keys sorted, so two games with the same
    // studios give the same text whatever order the fields were made in.
    function canonJson(v) {
        if (v === null || typeof v !== "object") return JSON.stringify(v === undefined || typeof v === "function" ? null : v);
        if (Object.prototype.toString.call(v) === "[object Array]") {
            var a = [];
            for (var i = 0; i < v.length; i++) a.push(canonJson(v[i]));
            return "[" + a.join(",") + "]";
        }
        var ks = Object.keys(v).sort(), out = [];
        for (var j = 0; j < ks.length; j++) {
            var x = v[ks[j]];
            if (x === undefined || typeof x === "function") continue;
            out.push(JSON.stringify(ks[j]) + ":" + canonJson(x));
        }
        return "{" + out.join(",") + "}";
    }
    function textHash(s) { return hash32(s).toString(36) + "." + s.length.toString(36); }

    // The week vanilla is processing: General.proceedOneWeek gets it as its
    // second argument, and weekProceeded fires inside it.
    var _procWeek = null;
    function wrapProceed() {
        if (typeof General === "undefined" || typeof General.proceedOneWeek !== "function" || General.proceedOneWeek._acRvWeek) return;
        var orig = General.proceedOneWeek;
        General.proceedOneWeek = function (company, week) {
            var prev = _procWeek;
            _procWeek = Math.floor(week || (company && company.currentWeek) || 0);
            try { return orig.apply(this, arguments); } finally { _procWeek = prev; }
        };
        General.proceedOneWeek._acRvWeek = true;
    }
    wrapProceed();
    function simWeek() {
        if (_procWeek !== null) return _procWeek;
        try { return Math.floor(GameManager.company.currentWeek || 0); } catch (e) { return 0; }
    }
    function shareFlag(co) {
        var s = co && co.flags && co.flags.acRvShare;
        return s && s.seed && !s.off ? s : null;
    }
    // A save that changed to another room plays the new room with studios
    // of its own.
    function sharedOn(co) {
        try {
            co = co || GameManager.company;
            var s = shareFlag(co);
            if (!s) return false;
            var m = co.flags.acMp;
            if (m && m.room && String(m.room).toUpperCase() !== s.seed) return false;
            return rivalsEnabled(co);
        } catch (e) { return false; }
    }
    function refreshShare() {
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        _share = sharedOn(co) ? co.flags.acRvShare : null;
        if (!_share) _rng = null;
        return _share;
    }
    // The memory crisis by its dates (events.js ACM.ramCrisisSchedule): the
    // events that set it are random and come in different weeks in each game.
    function sharedRamFactor(week) {
        var s = window.ACM && ACM.ramCrisisSchedule;
        if (!s) return 1;
        try {
            var w = function (d) { return General.getWeekFromDateString(d); };
            if (week < w(s.start) || week >= w(s.end)) return 1;
            return week >= w(s.worst) ? s.worstFactor : s.factor;
        } catch (e) { return 1; }
    }

    // ── Helpers ───────────────────────────────────────────────────
    function rnd(n)   { return Math.floor(rand() * n); }
    function pick(a)  { return a[rnd(a.length)]; }
    // Weighted genre picker: rivals prefer their genres but aren't locked to them.
    // 75% = pick from preferred list, 25% = any genre (experimentation/diversification)
    function pickGenre(preferred) {
        if (rand() < 0.75) return preferred[rnd(preferred.length)];
        return GENRES[rnd(GENRES.length)];
    }
    // The topics a shared simulation may pick: the game's own and this
    // mod's, in the order they were added. Another mod's topics differ
    // between the games in a room.
    function topicPool() {
        var all = Topics.topics || [];
        if (!_share) return all;
        var out = [];
        for (var i = 0; i < all.length; i++) {
            var t = all[i];
            if (t && t.id && (VANILLA_TOPIC[t.id] || String(t.id).indexOf("ac-") === 0)) out.push(t);
        }
        return out.length ? out : all;
    }
    // Pick a topic that fits the chosen genre 70% of the time, fully random 30%.
    // Without this, rivals hit terrible topic+genre combos ~30% of the time,
    // tanking review scores and triggering flop loops that drain revenue.
    // A shared simulation stores the topic's id: the name is in each
    // player's own language (topicLabel shows either).
    function pickTopic(genre) {
        try {
            if (typeof Topics !== "undefined" && Topics.topics && Topics.topics.length) {
                var pool = topicPool();
                var key = function (t) { return _share ? t.id : t.name; };
                if (genre && rand() < 0.70) {
                    var gi = GENRE_IDX[genre];
                    if (gi !== undefined) {
                        var fits = [];
                        for (var i = 0; i < pool.length; i++) {
                            var t = pool[i];
                            if (t.genreWeightings && t.genreWeightings[gi] >= 0.8) fits.push(t);
                        }
                        if (fits.length > 0) return key(fits[rnd(fits.length)]);
                    }
                }
                return key(pool[rnd(pool.length)]);
            }
        } catch (e) {}
        return "General";
    }
    // The topic a stored key stands for today: an entry keeps the topic's
    // name as shown when the game was made, or its id in a shared
    // simulation. The kind pickTopic stores now is tried first, then the
    // other, the English name and a name saved in another language. null
    // when the topic is no longer in the game.
    function topicOfKey(key) {
        if (!key) return null;
        try {
            var pool = topicPool(), i, t;
            for (i = 0; i < pool.length; i++) { t = pool[i]; if (t && (_share ? t.id : t.name) === key) return t; }
            for (i = 0; i < pool.length; i++) { t = pool[i]; if (t && (t.id === key || t.name === key || t.acNameEn === key)) return t; }
            for (i = 0; i < pool.length; i++) { t = pool[i]; if (t && window.ACM && ACM.topicNameIs && ACM.topicNameIs(t, key)) return t; }
        } catch (e) {}
        return null;
    }
    // The same topic as pickTopic would store it, or null.
    function currentTopicKey(key) {
        var t = topicOfKey(key);
        return t ? (_share ? t.id : t.name) : null;
    }
    function platformTitleFor(genre, platformName) {
        if (!platformName) return null;
        for (var i = 0; i < PLATFORM_TITLE_GROUPS.length; i++) {
            var group = PLATFORM_TITLE_GROUPS[i];
            for (var j = 0; j < group.platforms.length; j++) {
                if (group.platforms[j] === platformName) return group.titles[genre] || null;
            }
        }
        return null;
    }
    function titleKey(title) {
        return "$" + String(title || "").toLowerCase();
    }
    function playerHasTitle(key) {
        try {
            var log = GameManager.company && GameManager.company.gameLog;
            if (!log) return false;
            for (var i = 0; i < log.length; i++) {
                if (log[i] && titleKey(log[i].title) === key) return true;
            }
        } catch(e) {}
        return false;
    }
    // A shared simulation leaves the player's titles out: they differ
    // between the games in a room.
    function titleIsUsed(title) {
        var key = titleKey(title);
        return !!_usedRivalTitles[key] || (!_share && playerHasTitle(key));
    }
    // Titles a new game never gets: real ones the word pools can make by
    // chance, and pairs that read badly (rivalTitles.js).
    var _blockedTitles = null;
    function titleIsBlocked(title) {
        if (!_blockedTitles) {
            var list = window.ACM && ACM.rivalBlockedTitles;
            if (!list) return false;
            _blockedTitles = {};
            for (var i = 0; i < list.length; i++) _blockedTitles[titleKey(list[i])] = true;
        }
        return !!_blockedTitles[titleKey(title)];
    }
    function titleIsFree(title) { return !titleIsUsed(title) && !titleIsBlocked(title); }
    function reserveTitle(title) {
        _usedRivalTitles[titleKey(title)] = true;
        return title;
    }
    // The title words of a stored topic key (rivalTitles.js), or null for a
    // topic without any (another mod's).
    function topicWords(topicKey) {
        try {
            var words = window.ACM && ACM.rivalTopicTitles;
            var t = words && topicOfKey(topicKey);
            return (t && words.hasOwnProperty(t.id)) ? words[t.id] : null;
        } catch (e) { return null; }
    }
    // "Dragon Dragon Rider", "Gold Rush Rush": one half of the title repeats
    // a word of the other, or starts with it.
    function wordsEcho(a, b) {
        a = a.toLowerCase(); b = b.toLowerCase();
        if (a.indexOf(b) === 0 || b.indexOf(a) === 0) return true;
        var x = a.split(" "), y = b.split(" ");
        for (var i = 0; i < x.length; i++) { if (y.indexOf(x[i]) !== -1) return true; }
        return false;
    }
    function topicTitle(genre, words) {
        var p = TITLE_POOL[genre] || TITLE_POOL.Action;
        var fmt = rnd(10); // 0-2 = whole title (30%), 3-6 = topic word + genre noun (40%), 7-9 = genre adjective + topic noun (30%)
        if (fmt < 3) return pick(words.t);
        var a = fmt < 7 ? pick(words.a) : pick(p.adj);
        var b = fmt < 7 ? pick(p.noun) : pick(words.n);
        return wordsEcho(a, b) ? pick(words.t) : a + " " + b;
    }
    // Free titles that almost were for a game of this genre and topic in
    // raw week `week`. Each has a real year it may first turn up; the table
    // of game dates follows the game length like every other date.
    var GENRE_LETTER = { Action:"A", Adventure:"D", RPG:"R", Simulation:"S", Strategy:"T", Casual:"C" };
    var _almostByTopic = null;
    function almostTitles(genre, topicKey, week) {
        var out = [];
        try {
            var data = window.ACM && ACM.rivalAlmostTitles, t = data && topicOfKey(topicKey), i, j;
            if (!t) return out;
            if (!_almostByTopic) {
                _almostByTopic = {};
                for (i = 0; i < data.length; i++) {
                    var ids = data[i][3].split("|");
                    for (j = 0; j < ids.length; j++) (_almostByTopic[ids[j]] = _almostByTopic[ids[j]] || []).push(data[i]);
                }
            }
            var list = _almostByTopic[t.id] || [];
            for (i = 0; i < list.length; i++) {
                var e = list[i];
                if (e[2].indexOf(GENRE_LETTER[genre]) === -1 || !titleIsFree(e[0])) continue;
                if (week >= General.getWeekFromDateString(ACM.rivalTitleYears[e[1] - 1980])) out.push(e[0]);
            }
        } catch (ex) {}
        return out;
    }
    function genTitleCandidate(genre, platformName, words) {
        if (words && rand() < TOPIC_TITLE_CHANCE) return topicTitle(genre, words);
        // Roughly one other release in three gets a hand-written
        // hardware-flavoured title. If that group's title was already used,
        // genTitle retries and naturally falls back to the much larger genre
        // pool.
        if (rand() < 0.35) {
            var platformTitle = platformTitleFor(genre, platformName);
            if (platformTitle) return platformTitle;
        }
        var p = TITLE_POOL[genre] || TITLE_POOL.Action;
        var fmt = rnd(10); // 0-1 = 1-word (20%), 2-7 = 2-word (60%), 8-9 = 3-word (20%)
        if (fmt < 2) return pick(p.single);
        if (fmt < 8) return pick(p.adj) + " " + pick(p.noun);
        return pick(p.triple);
    }
    function genTitle(genre, platformName, topicKey, week) {
        var title = "", words = topicWords(topicKey);
        var almost = almostTitles(genre, topicKey, week);
        if (almost.length && rand() < ALMOST_TITLE_CHANCE) return reserveTitle(pick(almost));
        for (var attempt = 0; attempt < 40; attempt++) {
            title = genTitleCandidate(genre, platformName, words);
            if (titleIsFree(title)) return reserveTitle(title);
        }

        // The pools are large enough that this should be practically
        // unreachable: the first free pair of the genre's words, then the
        // last candidate with a subtitle. Never a number.
        var p = TITLE_POOL[genre] || TITLE_POOL.Action, base = title;
        for (var pass = 0; pass < 2; pass++) {
            for (var i = 0; i < p.adj.length; i++) {
                for (var j = 0; j < p.noun.length; j++) {
                    title = (pass ? base + ": " : "") + p.adj[i] + " " + p.noun[j];
                    if (titleIsFree(title)) return reserveTitle(title);
                }
            }
        }
        return reserveTitle(base);
    }
    function fmtFans(n) {
        if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(n);
        if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
        if (n >= 1000)    return Math.round(n / 1000) + "K";
        return "" + n;
    }
    // The game's own (translated) name for a genre id; the id itself when no
    // genre has it (another player's client may send a name).
    function genreLabel(id) {
        try {
            var all = GameGenre.getAll();
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].id === id && all[i].name) return all[i].name; }
        } catch (e) {}
        return id;
    }
    function genreList(ids) { return (ids || []).map(genreLabel).join(", "); }
    // A rival game stores its topic's name as shown when the game was made,
    // so a save played in another language carries that language's name.
    // The topic is found by that name, its English name (the mod's topics)
    // or its id (the game's topics, whose ids are the English names), and
    // shown under its current name.
    function topicLabel(name) {
        if (!name) return name;
        try {
            var all = Topics.topics || [];
            for (var i = 0; i < all.length; i++) {
                var t = all[i];
                if (t && (t.name === name || t.acNameEn === name || t.id === name || (ACM.topicNameIs && ACM.topicNameIs(t, name)))) return t.name;
            }
        } catch (e) {}
        return name;
    }
    // dark=true returns light-on-dark variants: the light-theme values sit
    // at 2-4:1 contrast on the dark card background, below the WCAG 4.5:1
    // floor for text this size.
    function scoreColor(s, dark) {
        if (dark) return s >= 9 ? "#7bd88a" : s >= 7 ? "#6ec6ff" : s >= 5 ? "#c2c8d0" : "#ff8a80";
        return s >= 9 ? "#1a7a3a" : s >= 7 ? "#1a5499" : s >= 5 ? "#666" : "#c0392b";
    }

    // Detect TAG mod at runtime, TAG's Main.js sets window.MOD_DIR globally
    var _isTagMod = null;
    function isTagMod() {
        if (_isTagMod !== null) return _isTagMod;
        try {
            _isTagMod = typeof window.MOD_DIR !== 'undefined';
        } catch(e) { _isTagMod = false; }
        if (_isTagMod) $('body').addClass('acTagMod');
        return _isTagMod;
    }
    function isDarkMode() {
        // ac-dark-mode is ACM's own dark mode (vanilla path); dark-mode is
        // TAG's. Checking only the former gave every rivals surface the
        // LIGHT palette on TAG's dark background (unreadable #666 labels).
        return $('body').hasClass('ac-dark-mode') || $('body').hasClass('dark-mode');
    }

    // Structural UI colours for the four supported visual modes. Rival,
    // genre, score and status colours remain semantic and are not themed.
    function getRivalTheme() {
        var tag = isTagMod();
        var dark = isDarkMode();

        if (tag && dark) {
            return {
                tag: true, dark: true,
                font: "'Roboto','Open Sans','Segoe UI',sans-serif",
                cardBg: 'linear-gradient(to bottom,#474b53 0%,#363940 100%)',
                cardBorder: '0', cardRadius: '5px',
                primary: '#c1cedf', secondary: '#a6b2c2', empty: '#a6b2c2',
                pillBg: 'rgba(255,255,255,0.12)', sideBg: 'rgba(0,0,0,0.08)',
                innerBorder: '#232323', interactionBg: 'linear-gradient(to bottom,#50545c 0%,#40434a 100%)',
                interactionBorder: '0;box-shadow:0 1px 3px rgba(0,0,0,0.3)',
                fanColor: '#6ec6ff', revColor: '#69f0ae', negRevColor: '#ff8a80',
                upBorder: '#555', upHeading: '#a6b2c2', upText: '#c1cedf',
                pieSeparator: '#363940'
            };
        }
        if (tag) {
            return {
                tag: true, dark: false,
                font: "'Roboto','Open Sans','Segoe UI',sans-serif",
                cardBg: 'linear-gradient(to bottom,#f2f2f2 0%,#e5eef3 100%)',
                cardBorder: '0', cardRadius: '5px',
                primary: '#4c5660', secondary: '#68757f', empty: '#68757f',
                pillBg: 'rgba(76,86,96,0.12)', sideBg: 'rgba(76,86,96,0.04)',
                innerBorder: '#d0d3d5', interactionBg: 'linear-gradient(to bottom,#f2f2f2 0%,#e5eef3 100%)',
                interactionBorder: '0;box-shadow:0 1px 3px rgba(0,0,0,0.3)',
                fanColor: '#1a5499', revColor: '#1a7a3a', negRevColor: '#c0392b',
                upBorder: '#d0d3d5', upHeading: '#68757f', upText: '#4c5660',
                pieSeparator: '#e5eef3'
            };
        }
        if (dark) {
            return {
                tag: false, dark: true,
                font: "'Segoe UI','Open Sans',sans-serif",
                cardBg: '#252015', cardBorder: '0', cardRadius: '0',
                primary: '#ddd5b5', secondary: '#b8aa85', empty: '#b8aa85',
                pillBg: 'rgba(255,240,190,0.12)', sideBg: 'rgba(255,240,190,0.04)',
                innerBorder: '#5a5040', interactionBg: '#2e2818',
                interactionBorder: '1px solid #5a5040',
                fanColor: '#6ec6ff', revColor: '#86d095', negRevColor: '#ff8a80',
                upBorder: '#5a5040', upHeading: '#b8aa85', upText: '#ddd5b5',
                pieSeparator: '#201d15'
            };
        }
        // Vanilla: white cards without a frame, as the slides of the game's
        // own Game History; text #212121.
        return {
            tag: false, dark: false,
            font: "'Segoe UI','Open Sans',sans-serif",
            cardBg: '#FFFFFF', cardBorder: '0', cardRadius: '0',
            primary: '#212121', secondary: '#4a4a4a', empty: '#4a4a4a',
            pillBg: 'rgba(249,206,137,0.45)', sideBg: 'rgba(249,229,197,0.5)',
            innerBorder: '#F0E8D0', interactionBg: 'transparent',
            interactionBorder: '1px solid #212121',
            fanColor: '#1a5499', revColor: '#1a7a3a', negRevColor: '#c0392b',
            upBorder: '#ddd', upHeading: '#777', upText: '#666',
            pieSeparator: '#FFF9EF'
        };
    }

    // Looks up a platform object from Platforms.allPlatforms by name
    function findPlatform(name) {
        try {
            var all = Platforms.allPlatforms || [];
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].name === name) return all[i]; }
            // The player's own consoles live in licencedPlatforms only
            // (vanilla createConsole never touches the registry).
            var lp = (GameManager.company && GameManager.company.licencedPlatforms) || [];
            for (var j = 0; j < lp.length; j++) { if (lp[j] && lp[j].isCustom && lp[j].name === name) return lp[j]; }
        } catch(e) {}
        return null;
    }

    // Licence fee for one of the player's consoles, the mod's own licence
    // formula (rebalanceModCosts in code_after.js) on the console's market
    // estimate, so the fee sits where a real platform of that size would.
    function customLicenceFor(p) {
        var u = (p && p.unitsSold) || 0;
        return Math.round(u * u * 45000 / 500) * 500;
    }

    // The raw week of a release: the week itself on a live tick, the start of
    // the year for a seeded game.
    function releaseWeek(year, currentWeek) {
        if (currentWeek != null) return currentWeek;
        var prologue = (window.ACM && ACM.getPrologueWeeks) ? ACM.getPrologueWeeks() : 0;
        return Math.max(1, (year - 1) * 48 + prologue);
    }
    // Pick a real platform name active during a given game year.
    // Returns { name, units, relUnits, licence, devCost } so makeEntry can
    // factor in market size and platform costs. relUnits is the platform's
    // units as a share of the era's biggest live platform, used by
    // calcEarnings for the era-relative platformFactor.
    // Uses General.getWeekFromDateString() and Platforms.getRetireDate(),
    // the same approach as marketShare.js, so retire logic handles "260/12/4"
    // (never-retire sentinel) and all other GDT date formats correctly.
    // The game year is converted to start-of-year raw week: (year-1)*48 plus
    // the prologue offset (GDT has 12 months/year x 4 weeks/month = 48
    // weeks/year; displayed years are raw-week based, so no game-length scaling).
    // currentWeek: if provided, use it exactly (live tick path).
    //              if omitted, use start-of-year (seed path) so consoles that
    //              launch MID-year don't appear in seeded starting histories.
    function pickPlatformName(year, currentWeek, genre, licencedMap) {
        try {
            if (typeof Platforms  !== "undefined" && Platforms.allPlatforms && Platforms.allPlatforms.length &&
                typeof General    !== "undefined") {
                var all        = Platforms.allPlatforms;
                var targetWeek = releaseWeek(year, currentWeek);
                var candidates = [];
                // Another mod's platforms differ between the games in a room.
                var foreign = _share && window.ACM && ACM.platformCaps && ACM.platformCaps.isForeign;
                for (var i = 0; i < all.length; i++) {
                    var p = all[i];
                    if (!p || !p.published) continue;
                    if (foreign && foreign(p)) continue;
                    try {
                        var pubWeek = General.getWeekFromDateString(p.published);
                        if (targetWeek < pubWeek) continue;       // not yet released
                        var retWeek = Platforms.getRetireDate(p);
                        if (targetWeek >= retWeek) continue;       // already retired
                        candidates.push(p);
                    } catch(e2) { continue; }                      // skip malformed dates
                }
                // The player's own consoles: on sale, not cancelled, launched
                // by the target week. A rival's first title on one pays the
                // licence fee to the player (tick), later titles are free,
                // and a hit there boosts the console like any platform.
                // Not in a shared simulation: each player has consoles of
                // their own.
                if (currentWeek != null && !_share) {
                    try {
                        var lp = (GameManager.company && GameManager.company.licencedPlatforms) || [];
                        for (var ci = 0; ci < lp.length; ci++) {
                            var cp = lp[ci];
                            if (!cp || !cp.isCustom || cp.saleCancelled || cp.soldOut || !cp.published) continue;
                            if (targetWeek < General.getWeekFromDateString(cp.published)) continue;
                            candidates.push(cp);
                        }
                    } catch (eCp) {}
                }
                if (candidates.length > 0) {
                    // Era-top units among ALL live candidates, captured before the
                    // stickiness subset so relUnits is always measured against the
                    // full era market.
                    var maxUnits = 0;
                    for (var mu = 0; mu < candidates.length; mu++) {
                        if ((candidates[mu].unitsSold || 0) > maxUnits) maxUnits = candidates[mu].unitsSold || 0;
                    }
                    // Platform stickiness: 60% of the time the studio prefers a
                    // platform it has already licenced (if any is still alive).
                    // Studios stay in ecosystems they have paid to enter, and the
                    // repeat release skips the licence cost.
                    if (licencedMap && rand() < 0.60) {
                        var owned = [];
                        for (var oi = 0; oi < candidates.length; oi++) {
                            if (licencedMap[candidates[oi].name]) owned.push(candidates[oi]);
                        }
                        if (owned.length > 0) candidates = owned;
                    }
                    // Weighted random by unitsSold AND genre fit: popular platforms with good
                    // genre weighting are chosen more often. Linear gw bias keeps platform
                    // variety while still nudging toward fitting hardware (0.6→0.6x, 1.0→1.0x).
                    var gi = (genre !== undefined) ? GENRE_IDX[genre] : undefined;
                    var totalWeight = 0;
                    var weights = [];
                    for (var j = 0; j < candidates.length; j++) {
                        var w = candidates[j].unitsSold || 0.5;
                        if (gi !== undefined && candidates[j].genreWeightings) {
                            var gw = candidates[j].genreWeightings[gi];
                            if (gw !== undefined) w *= gw;
                        }
                        weights.push(w);
                        totalWeight += w;
                    }
                    var pick = rand() * totalWeight;
                    var chosen = candidates[candidates.length - 1]; // fallback
                    for (var k = 0; k < candidates.length; k++) {
                        pick -= weights[k];
                        if (pick <= 0) { chosen = candidates[k]; break; }
                    }
                    var isCustom = !!chosen.isCustom;
                    return { name: chosen.name, units: chosen.unitsSold || 1.0,
                             relUnits: maxUnits > 0 ? (chosen.unitsSold || 0.5) / maxUnits : 1.0,
                             licence: isCustom ? customLicenceFor(chosen) : (chosen.licencePrize || 0),
                             devCost: chosen.developmentCosts || 0,
                             custom: isCustom };
                }
            }
        } catch(e) {}
        return { name: "PC", units: 0.5, relUnits: 0.5 };
    }

    // ── Rival Definitions ─────────────────────────────────────────
    // introDelay = in-game weeks before debut notification fires (stagger across first ~2 years).
    // All rivals start activeFrom:0, the prologue year (same board). Until
    // 2026-10-12 each also had a fixed peak window (peakFrom/peakTo) that
    // scheduled its rise and decline by year; a studio's form now comes from
    // its own state (see FORM_* and Rival.prototype.formFor).
    // activeTo:260 is the never-retire sentinel (as for platforms): a studio
    // only leaves through wind-down, collapse, bankruptcy or a
    // buyout. Until 2026-10-07 it was 42, the longest game length when it was
    // set, so in a 45-year game, or any game played past its end, all six
    // stopped at once after year 42 without a notice and dropped out of every
    // list. Rival.load builds each studio from these definitions, so the
    // change reaches existing saves.
    // startFans: normalized ~7000-10000 with slight personality tilt.
    // A game uses ROSTER_SIZE of these, drawn in createDefault; a studio
    // that enters later (_rosterEntry) has activeFrom set to its first year,
    // and the value is saved with it.
    var DEFS = [
        { id:"pinnacle",   name:"Pinnacle Interactive", color:"#E74C3C", activeFrom:0, activeTo:260, genres:["Action","Simulation"],   personality:"quantity",    startFans:7000,  introDelay:4  },
        { id:"aurora",     name:"Aurora Studios",       color:"#9B59B6", activeFrom:0, activeTo:260, genres:["RPG","Adventure"],       personality:"quality",     startFans:8000,  introDelay:12 },
        { id:"velocisoft", name:"VelociSoft",           color:"#2980B9", activeFrom:0, activeTo:260, genres:["Strategy","Simulation"], personality:"niche",       startFans:7000,  introDelay:22 },
        { id:"neonbyte",   name:"NeonByte",             color:"#16A085", activeFrom:0, activeTo:260, genres:["Casual","Action"],       personality:"quantity",    startFans:8000,  introDelay:32 },
        { id:"apex",       name:"Apex Digital",         color:"#E67E22", activeFrom:0, activeTo:260, genres:["Action","RPG"],          personality:"blockbuster", startFans:6000,  introDelay:42 },
        // NOTE: #C2185B (deep magenta), not purple: the earlier #8E44AD was
        // near-identical to Aurora's #9B59B6 in every chart and legend
        // (found by the autopilot's revenue-pie capture). The palette must
        // also avoid the player's #27AE60 green.
        { id:"starfall",   name:"Starfall Games",       color:"#C2185B", activeFrom:0, activeTo:260, genres:["Simulation","Casual"],   personality:"quality",     startFans:6000,  introDelay:52 },
        // NOTE: #D22DFF is the one colour found that keeps an OKLab distance
        // of at least 15 (normal vision) and 10 (protan, deutan, tritan) from
        // the other six, the player's #27AE60 and the eight multiplayer peer
        // colours (multiplayer.js PEER_COLORS).
        { id:"royalroost", name:"Royal Roost Studios",  color:"#D22DFF", activeFrom:0, activeTo:260, genres:["Strategy","Adventure"],  personality:"blockbuster", startFans:6000,  introDelay:62 }
    ];

    // ── Rival Class ───────────────────────────────────────────────
    function Rival(def) {
        this.id          = def.id;
        this.name        = def.name;
        this.color       = def.color;
        this.activeFrom  = def.activeFrom;
        this.activeTo    = def.activeTo;
        this.genres      = def.genres.slice();
        this.personality = def.personality;
        this.fans        = def.startFans;
        // Form state (FORM_*): talent against the industry standard,
        // momentum from recent hits and flops, the hardware generation the
        // studio has mastered (-1 = take the market's at first use) and the
        // misses on the current one, the fan peak a slump started from, and
        // the latest causes for the rival card and Industry Overview.
        this.talent      = null;
        this.momentum    = 0;
        this.gen         = -1;
        this.genMisses   = 0;
        this.slumpFrom   = 0;
        this.formNotes   = [];
        this.gameLog     = [];
        this.genreScores = {};  // all-time accumulated score per genre (not capped at 12)
        this.licencedPlatforms = {}; // platform name -> true; a console licence is paid once, not per game
        this.milestoneFired = {}; // tracks which fan milestones have already triggered
        this.weeksSince  = rnd(10);
        this.firstGameDelay = 2 + rnd(14); // 2-15 weeks before first game
        this.cooldown    = def.personality === "blockbuster" ? 32 : def.personality === "quality" ? 22 : 16;
        this.misses      = 0;
        this.revenue     = 0;
        this.afterglowWeeks = 0;
        this.lastGameSize   = "small";
        this.lastScore      = 0;
        this.introFired     = false; // true once debut notification has fired
        this.introDelay     = def.introDelay || 0; // game-weeks before debut notification fires
        this.bankrupt       = false; // true if studio has gone bankrupt
        this.bankruptWeeks  = 0;    // consecutive weeks in the red
        this.lastTrashTalkYear = 0; // in-game year when last trash-talk event fired
        this.lastPoachYear     = 0; // in-game year when last talent poaching event fired
        this.nextScoreBonus    = 0; // one-shot score modifier applied on next rollScore()
        this.overheadWeeks     = 0; // counts up to 4 for monthly overhead deduction
        this.lastG3Year        = 0; // last in-game year the G3 expo bonus was granted
        this.pendingG3Bonus    = false; // next release gets the G3 reach boost
        this.pendingHolidayBonus = false; // next release rides the holiday season (set by events.js)
        this.restructured      = 0;  // 1 once the one-time restructuring lifeline has been used
        this.restructureUntil  = 0;  // absolute week until which the post-restructure cooldown penalty applies
        this.peakFans          = 0;  // all-time fan peak, reference for the wind-down check
        this.windDown          = false; // true if the studio exited via wind-down rather than bankruptcy
        this.loanDebt          = 0;  // outstanding bank loan repayment (1.2x the borrowed amount)
        this.loanWeekly        = 0;  // weekly loan installment
        this.loanCooldownUntil = 0;  // absolute week when a new loan may be taken
        this.franchises        = {}; // root title -> { count, genre, topic, lastScore }; the studio's sequel series
        this.history           = []; // { y, fans, rev } once per displayed year, for the Rival Fans chart
        this.genreShifted      = false; // true once the studio has adopted a genre the player dominates
        this.acquired          = false; // true if the player bought the studio (exits like a wind-down)
    }
    Rival.prototype.isActive = function (y) { return !this.bankrupt && y >= this.activeFrom && y <= this.activeTo; };

    // ── Form ──────────────────────────────────────────────────────
    // The standard a studio's talent is measured against: it rises every
    // year, so standing still is falling behind.
    function formStandard(year) { return FORM_STD_BASE + FORM_STD_RATE * Math.max(0, year || 0); }
    function gauss() {
        var u = 0, v = 0;
        while (!u) u = rand();
        while (!v) v = rand();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
    function clampN(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }

    // The market's hardware generation: the highest tech level among the
    // three biggest platforms on the market (PC and the player's consoles
    // left out). It follows the game length and the platform set because
    // it reads the live market, and it never goes down (a handheld era can
    // briefly push the top three back a level). On the 30-year calendar it
    // steps up around years 5, 11.5, 20, 24 and 28. Recomputed at most once
    // per displayed year.
    var _gen = { co: null, week: -1, value: 0 };
    // Highest tech level among the three biggest platforms at a week. The
    // shared simulation reads the unboosted market size (a player's hits
    // boost the platforms in that player's game only) and leaves another
    // mod's platforms out.
    function topTechAt(week, co) {
        var top = 0;
        try {
            var all = Platforms.allPlatforms || [], cands = [];
            var size = _share && window.ACM && ACM.getVanillaMarketSize ? ACM.getVanillaMarketSize : Platforms.getMarketSizeForWeek;
            var foreign = _share && window.ACM && ACM.platformCaps && ACM.platformCaps.isForeign;
            for (var i = 0; i < all.length; i++) {
                var p = all[i];
                if (!p || p.id === "PC" || p.isCustom || !p.published || !p.techLevel) continue;
                if (foreign && foreign(p)) continue;
                if (week < General.getWeekFromDateString(p.published)) continue;
                if (week >= Platforms.getRetireDate(p)) continue;
                cands.push({ tl: p.techLevel, size: size.call(Platforms, p, week, co) || 0 });
            }
            cands.sort(function (a, b) { return b.size - a.size; });
            for (var j = 0; j < cands.length && j < 3; j++) top = Math.max(top, cands[j].tl);
        } catch (eG) {}
        return top;
    }
    // Shared: measured at the first week of each displayed year (sharedNewYear)
    // and kept with the studios, so a reload or a cache reset never moves it.
    function sharedGen(week) {
        if (typeof _shState.gen !== "number") {
            var co = null;
            try { co = GameManager.company; } catch (e) {}
            _shState.gen = co ? topTechAt(Math.floor((week != null ? week : simWeek()) / 48) * 48, co) : 0;
        }
        return _shState.gen;
    }
    function marketGeneration() {
        if (_share) return sharedGen();
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!co) return 0;
        var week = Math.floor(co.currentWeek || 0);
        if (_gen.co === co && _gen.week >= 0 && week >= _gen.week && week - _gen.week < 48) return _gen.value;
        var top = topTechAt(week, co);
        if (!co.flags) co.flags = {};
        var v = Math.max(co.flags.acMarketGen || 0, top);
        co.flags.acMarketGen = v;
        _gen = { co: co, week: week, value: v };
        return v;
    }

    // Talent for a studio without one: a new studio starts near the
    // standard; a studio from a save made before the form model takes it
    // from its recent scores, so the form it had carries over.
    Rival.prototype.ensureTalent = function (year) {
        if (typeof this.talent === "number" && isFinite(this.talent)) return;
        var std = formStandard(year), log = this.gameLog || [], sum = 0, n = 0;
        for (var i = 0; i < log.length && n < 8; i++) {
            if (log[i] && typeof log[i].score === "number") { sum += log[i].score; n++; }
        }
        this.talent = n >= 3
            ? std + clampN((sum / n - 5.3) / FORM_K, -FORM_ELITE, FORM_ELITE)
            : std + FORM_START_MIN + rand() * FORM_START_RANGE;
        if (typeof this.momentum !== "number" || !isFinite(this.momentum)) this.momentum = 0;
    };
    // Expected score change from the studio's state (shown as its form).
    // A studio that has failed to master the new hardware carries the
    // penalty until it does.
    Rival.prototype.formFor = function (year) {
        this.ensureTalent(year);
        var f = FORM_K * (this.talent - formStandard(year)) + FORM_M_SCORE * (this.momentum || 0);
        if (this.genMisses > 0) f -= FORM_TECH_PEN;
        return f;
    };
    // "strong", "steady" or "slipping": used where the scheduled arc used
    // to be "peak", "rising" or "decline".
    Rival.prototype.formTier = function (year) {
        var f = this.formFor(year);
        return f >= FORM_STRONG ? "strong" : f <= FORM_SLIPPING ? "slipping" : "steady";
    };
    // Far behind the standard: the condition a wind-down needs.
    Rival.prototype.farBehind = function (year) {
        this.ensureTalent(year);
        return this.talent < formStandard(year) - FORM_WIND_GAP;
    };
    // A cause for the rival card and Industry Overview ({k, y}); the
    // newest three are kept.
    Rival.prototype.noteForm = function (k, year) {
        if (!this.formNotes) this.formNotes = [];
        this.formNotes.unshift({ k: k, y: year });
        if (this.formNotes.length > 3) this.formNotes.length = 3;
    };
    // The hardware check for one release: a studio behind the market's
    // generation adapts with a chance that grows with its talent and cash;
    // until then its games carry FORM_TECH_PEN. Returns the penalty.
    Rival.prototype.hardwarePenalty = function (year, size) {
        var g = marketGeneration();
        if (this.gen < 0) this.gen = g;
        if (this.gen >= g) return 0;
        this.ensureTalent(year);
        var p = FORM_ADAPT_BASE + FORM_ADAPT_T * (this.talent - formStandard(year) + 0.15) +
                ((this.revenue || 0) > 2 * (SIZE_DEV_COST[size] || 25000) ? FORM_ADAPT_CASH : 0);
        if (rand() < clampN(p, 0.1, 0.9)) {
            if (this.genMisses >= 2) this.newsHardware(true, year);
            this.gen = g;
            this.genMisses = 0;
            return 0;
        }
        this.genMisses++;
        if (this.genMisses === 2) { this.noteForm("hardware", year); this.newsHardware(false, year); }
        return FORM_TECH_PEN;
    };
    // The yearly form update (called from _yearRollover for live studios).
    // isTop: the studio with the most fans, which loses people more often.
    // leadBig: the player is far ahead (LEAD_RATIO), and the studio spends
    // more of its cash on talent.
    Rival.prototype.formYear = function (year, isTop, leadBig) {
        this.ensureTalent(year);
        var std = formStandard(year);
        var monthly = SIZE_OVERHEAD[this.getGameSize(year)] || SIZE_OVERHEAD.small;
        var reserve = 12 * monthly;
        if ((this.revenue || 0) > reserve) {
            var spend = (this.revenue - reserve) * (leadBig ? LEAD_INVEST_SHARE : FORM_INVEST_SHARE);
            var room = clampN(1 - (this.talent - std) / FORM_ELITE, 0, 1);
            this.revenue -= spend;
            this.talent += Math.min(leadBig ? LEAD_INVEST_CAP : FORM_INVEST_CAP, 0.01 * spend / (FORM_INVEST_COST * monthly)) * room;
        }
        this.talent += -FORM_REVERT * (this.talent - std) - FORM_DRIFT + FORM_NOISE * gauss();
        this.momentum = (this.momentum || 0) * FORM_M_DECAY;
        var pLeave = FORM_LEAVE_BASE + (this.momentum < -0.3 ? FORM_LEAVE_CRISIS : 0) + (isTop && year > 5 ? FORM_LEAVE_TOP : 0);
        if (rand() < pLeave) {
            this.talent -= FORM_LEAVE_MIN + rand() * (FORM_LEAVE_MAX - FORM_LEAVE_MIN);
            this.noteForm("staff", year);
            _pushRivalNews(new Notification({
                header: this.name + " loses its lead designer",
                text:   "{0}'s lead designer has left the studio. Colleagues describe the departure as a blow to the team, and analysts expect the studio's next games to suffer until it rebuilds.".localize().format(this.name),
                type:   "IndustryNews",
                image:  getRivalImageRef(this)
            }));
        }
        this.talent = clampN(this.talent, 0.2, 1.0);
        this.fans = Math.floor((this.fans || 0) * (1 - FORM_FAN_CHURN));
    };
    // After a release: hits lift the team and its momentum, flops cost both.
    Rival.prototype.formRelease = function (score, year) {
        this.ensureTalent(year);
        if (score >= FORM_HIT_SCORE) { this.talent += FORM_HIT_T; this.momentum = (this.momentum || 0) + FORM_HIT_M; }
        else if (score <= FORM_FLOP_SCORE) { this.talent -= FORM_FLOP_T; this.momentum = (this.momentum || 0) - FORM_FLOP_M; }
        this.momentum = clampN(this.momentum || 0, -1, 1);
        if (this.momentum >= 0.3 && score >= FORM_HIT_SCORE) this.noteForm("hits", year);
        else if (this.momentum <= -0.3 && score <= FORM_FLOP_SCORE) this.noteForm("flops", year);
    };
    Rival.prototype.newsHardware = function (mastered, year) {
        _pushRivalNews(new Notification({
            header: mastered ? this.name + " masters the new hardware" : this.name + " struggles with the new hardware",
            text:   mastered
                ? "After a difficult stretch, {0} has its new engine running. Reviewers say the studio's latest work finally makes full use of the current generation of hardware.".localize().format(this.name)
                : "Reviewers say {0}'s recent games look and run behind the competition on the new generation of hardware. The studio is reported to be rebuilding its technology.".localize().format(this.name),
            type:   "IndustryNews",
            image:  getRivalImageRef(this)
        }));
        if (mastered) this.noteForm("mastered", year);
    };

    // Game size based on fan count AND year — bigger sizes unlock over time.
    // Year thresholds (displayed GDT years; in the 35-year calendar a year is
    // about 18 real months, so year 9 ≈ 1994 and year 23 ≈ 2013):
    //   Medium: year >= 5,  fans >= 6000
    //   Large:  year >= 9,  fans >= 50000
    //   AAA:    year >= 23, fans >= 300000
    // The AAA gate was 500000 fans / year 25 until 2026-09-12. Five seeded
    // timeline runs showed the late game lives in the AAA tier (about 143K
    // fans/year in peak and 77K in decline, against 26K and 5K on Large),
    // and two of six studios never reached 500K, which held the year-30
    // average at 788K against the 1M target.
    Rival.prototype.getGameSize = function (year) {
        var y = year || 1;
        if (this.fans >= 300000 && y >= 23) return "aaa";
        if (this.fans >= 50000  && y >= 9)  return "large";
        if (this.fans >= 6000   && y >= 5)  return "medium";
        return "small";
    };

    // year: the displayed year (the standard the talent is measured
    // against); techPen: hardwarePenalty for this release.
    Rival.prototype.rollScore = function (year, techPen) {
        // All personalities roll 1–10. Distribution shaped by dice method, not a hard floor.
        //  blockbuster: best-of-2 → upward bias, offset by FORM_PERSONALITY_OFFSET
        //  quality:     avg of 2  → bell curve toward the centre
        //  quantity/niche: 1 die  → flat lottery, unpredictable
        var raw;
        if (this.personality === "blockbuster") {
            var d1 = rand(), d2 = rand();
            raw = Math.max(d1, d2) * 9 + 1;
        } else if (this.personality === "quality") {
            var q1 = rand(), q2 = rand();
            raw = ((q1 + q2) / 2) * 9 + 1;
        } else {
            raw = rand() * 9 + 1;
        }
        // The studio's state (FORM_*). Until 2026-10-12 a scheduled arc
        // took 1.0-1.8 off every game after the studio's fixed peak years.
        this.ensureTalent(year);
        raw += FORM_K * (this.talent - formStandard(year)) + FORM_M_SCORE * (this.momentum || 0) +
               (FORM_PERSONALITY_OFFSET[this.personality] || 0) - (techPen || 0);
        // Miss-streak penalty: quantity studios shrug off flop streaks faster
        // (volume business), quality barely notices, others take the full -0.7.
        var missPen = this.personality === "quality" ? 0.3
                    : this.personality === "quantity" ? 0.5 : 0.7;
        if (this.misses >= 2)  raw -= missPen;
        // Small chance of an off project — even a strong studio occasionally
        // ships a weaker game. Adds a bit of low-score variance.
        if (rand() < 0.12) raw -= 1.0 + rand();
        var bonus = this.nextScoreBonus || 0;
        this.nextScoreBonus = 0;
        return parseFloat(Math.max(1, Math.min(10, raw + bonus - 0.3)).toFixed(1));
    };

    // Share of the late fans a studio with `fans` still gets (LATE_CATCH_*):
    // 1 for shared studios and without a company, 0 when the player has no fans.
    function lateCatchFactor(fans) {
        if (_share) return 1;
        var co = (typeof GameManager !== "undefined") ? GameManager.company : null;
        if (!co) return 1;
        var p = co.fans || 0;
        if (!(p > 0)) return 0;
        var r = (fans || 0) / p;
        return clampN((LATE_CATCH_NONE - r) / (LATE_CATCH_NONE - LATE_CATCH_FULL), 0, 1);
    }

    // Shared earnings calculator, used by both seed() and tick()
    function calcEarnings(entry, currentFans, year, personality, preferredGenres) {
        var s = entry.score, sz = entry.size;
        // Score multipliers — linear curve anchored at score 3 (the flop
        // threshold). At score 3 → floored (0.10 fans / 0.08 revenue), at
        // score 10 → 1.0. Score 5 ≈ 0.29, score 7 ≈ 0.57. Anchoring at 3
        // instead of 4 lifts the mid-range so non-flop games earn
        // a meaningful share of base revenue instead of near-zero.
        var scoreFanMult = s > 3 ? Math.max(0.10, (s - 3) / 7) : 0;
        var scoreRevMult = s > 3 ? Math.max(0.08, (s - 3) / 7) : 0;
        // Fan reach: logarithmic so big studios earn more per game [1.0-5.0]
        // (capped at 5 instead of 8 — combined with SIZE_BASE_REV halve and
        // platformFactor tightening, this brings hit Large games down from
        // $200M+ to ~$50M which lines up better with player earnings).
        var fanReach = Math.max(1.0, Math.min(5, Math.log(Math.max(1001, currentFans)) / Math.LN2 - 10));
        // Platform impact, era-relative: entry.platformRel is the platform's
        // units as a share of the era's biggest live platform (from
        // pickPlatformName). Range [0.5-1.6]: era-top platform 1.6, tiny
        // platform 0.5. The old absolute formula (units/2.5) was calibrated
        // against late-game unit counts (5-6.6) and throttled years 1-12 to
        // 0.3-0.9x, which starved rivals exactly when the medium unlock
        // raises overhead at year 5. That valley was the main cause of the
        // year 5-8 mass bankruptcies (verified by Monte Carlo simulation:
        // median death year 6, only 2.3 of 6 studios surviving).
        var platformFactor, fanPlatformFactor;
        if (entry.platformRel != null) {
            platformFactor    = Math.max(0.5, Math.min(1.6, entry.platformRel * 1.6));
            fanPlatformFactor = platformFactor;
        } else {
            // Entries created before platformRel existed (old saves): legacy formula
            platformFactor    = entry.platformUnits ? Math.max(0.30, Math.min(2.5, entry.platformUnits / 2.5)) : 1.0;
            fanPlatformFactor = platformFactor;
        }

        // 1. Genre-match bonus: +5% when rival releases in one of their preferred genres
        var genreBonus = (preferredGenres && preferredGenres.indexOf(entry.genre) !== -1) ? 1.05 : 1.0;

        // 1b. Trend genre bonus: +30% fans and +30% revenue when the released genre matches the current trend
        // Shared studios read the room's trend schedule (mpMarket.js): a
        // player's own trend is empty in the garage and for a genre that
        // player has not researched.
        var trendBonus = 1.0;
        try {
            var trendGenre = null;
            if (_share && window.ACM && ACM.mpMarket && ACM.mpMarket.segmentAt) {
                var seg = ACM.mpMarket.segmentAt(_share.seed, simWeek());
                trendGenre = seg && seg.trend && seg.trend.type === "genre" ? seg.trend.genre : null;
            } else {
                var trends = GameManager.company && GameManager.company.flags && GameManager.company.flags.trends;
                var curTrend = trends && trends.currentTrend;
                trendGenre = curTrend && curTrend.genre ? curTrend.genre : null;
            }
            if (trendGenre && trendGenre === entry.genre) trendBonus = 1.30;
        } catch(e) {}

        // 2. Market growth: industry grows ~4% per year, caps at 2.0× by year ~25
        var marketGrowth = Math.min(2.0, 1.0 + Math.max(0, ((year || 1) - 1) * 0.04));

        // 3. Personality spread — affects how earnings swing around the expected value
        //    blockbuster: boom/bust [0.65-1.45]  |  quality: steady [0.85-1.15]  |  others: [1.0]
        //    (blockbuster ceiling was 1.75; trimmed 2026-07-27 to cap extreme hit outcomes)
        var spread = 1.0;
        if (personality === "blockbuster") spread = 0.65 + rand() * 0.80;
        else if (personality === "quality") spread = 0.85 + rand() * 0.30;

        var fansGained = Math.round(SIZE_BASE_FANS[sz] * scoreFanMult * fanPlatformFactor * genreBonus * trendBonus);
        var revGained  = Math.round(SIZE_BASE_REV[sz]  * scoreRevMult * fanReach * platformFactor * genreBonus * trendBonus * marketGrowth * spread);
        // Sequels II-IV bring the series' following back (the fatigued
        // fifth entry does not).
        if (entry.sequelNo && entry.sequelNo < SEQUEL_MAX_NO) fansGained = Math.round(fansGained * 1.10);
        // Niche loyalty: a small but devoted audience buys reliably. Modest
        // per-release lift; the matching flop protection lives in tick().
        if (personality === "niche") {
            fansGained = Math.round(fansGained * 1.05);
            revGained  = Math.round(revGained * 1.10);
        }
        // Late fans: a good game also wins a share of the studio's existing
        // fans, counted the way vanilla counts the player's (all up to
        // LATE_CAP, a tenth above), so big studios keep growing like players.
        var lateW = Math.max(0, Math.min(1, ((year || 1) - LATE_FROM) / LATE_RAMP));
        if (lateW > 0 && s >= 7) lateW *= lateCatchFactor(currentFans);
        if (lateW > 0 && s >= 7) {
            var k = Math.min(LATE_CAP, currentFans || 0) + Math.max(0, (currentFans || 0) - LATE_CAP) / 10;
            fansGained += Math.round(lateW * LATE_FAN * k * (1 + rand()));
        }
        return { fans: fansGained, rev: revGained };
    }

    // Genre name to genreWeightings index
    var GENRE_IDX = { Action:0, Adventure:1, RPG:2, Simulation:3, Strategy:4, Casual:5 };

    // Compute topic/genre/platform combo modifier the same way GDT does.
    // Returns a value centered around 0 that adjusts the raw score:
    //   great combo ≈ +0.6, average ≈ 0, terrible ≈ -1.2
    // Assumes rivals always nail the sliders (full points on every mission).
    function comboModifier(topicName, genre, platformName) {
        var mod = 0;
        var gi = GENRE_IDX[genre];
        if (gi === undefined) return 0;
        // 1. Topic x Genre weighting
        try {
            var topics = Topics.topics || [];
            // A shared simulation stores the topic's id (pickTopic).
            for (var i = 0; i < topics.length; i++) {
                if ((topics[i].name === topicName || (_share && topics[i].id === topicName)) && topics[i].genreWeightings) {
                    var tgw = topics[i].genreWeightings[gi];
                    // GDT: 0.6 = terrible (-0.6), 0.8 = neutral (0), 1.0 = great (+0.4)
                    if (tgw !== undefined) mod += (tgw - 0.8) * 2;
                    break;
                }
            }
        } catch(e) {}
        // 2. Platform x Genre weighting
        try {
            var plat = findPlatform(platformName);
            if (plat && plat.genreWeightings) {
                var pgw = plat.genreWeightings[gi];
                // Same scale: 0.6 = bad (-0.4), 0.8 = neutral (0), 1.0 = good (+0.4)
                if (pgw !== undefined) mod += (pgw - 0.8) * 2;
            }
        } catch(e) {}
        return mod;
    }

    // Sequel candidates for a release in `genre`: an ongoing series of that
    // genre that has not reached its last entry and whose previous entry
    // scored well enough, or a well-received standalone title still in the
    // log that can start a series. Returns { root, no, topic } or null; topic
    // is the first game's, from the series itself or, for one started before
    // 7.3.0 or by another mod, from that game in the log.
    Rival.prototype.pickSequel = function (genre) {
        if (rand() >= SEQUEL_CHANCE) return null;
        if (!this.franchises) this.franchises = {};
        var pool = [], root;
        for (root in this.franchises) {
            if (!this.franchises.hasOwnProperty(root)) continue;
            var f = this.franchises[root];
            if (f && f.genre === genre && f.count < SEQUEL_MAX_NO && f.lastScore >= SEQUEL_CONTINUE_SCORE) {
                var first = this.gameTitled(root);
                if (first && !first.sequelOf && NUMBERED_TITLE.test(root)) continue;
                pool.push({ root: root, no: f.count + 1, topic: f.topic || (first && first.topic) || null });
            }
        }
        // Newest-first log; only the recent window can start a new series.
        var scan = Math.min(this.gameLog.length, SEQUEL_ROOT_WINDOW);
        for (var i = 0; i < scan; i++) {
            var g = this.gameLog[i];
            if (!g || g.sequelOf || g.genre !== genre || g.score < SEQUEL_ROOT_SCORE) continue;
            if (this.franchises[g.title] || NUMBERED_TITLE.test(g.title)) continue;
            pool.push({ root: g.title, no: 2, topic: g.topic || null });
        }
        return pool.length ? pool[rnd(pool.length)] : null;
    };
    Rival.prototype.gameTitled = function (title) {
        for (var i = 0; i < this.gameLog.length; i++) {
            if (this.gameLog[i] && this.gameLog[i].title === title) return this.gameLog[i];
        }
        return null;
    };
    // "Root II", falling back to a digit and then a digit plus a pool
    // suffix when the player already owns the numbered title.
    function sequelTitle(root, no) {
        var title = root + " " + (SEQUEL_NUMERAL[no] || no);
        if (titleIsUsed(title)) title = root + " " + no;
        for (var attempt = 0; attempt < 5 && titleIsUsed(title); attempt++) {
            title = root + " " + no + " " + pick(SEQUEL_SUFFIXES);
        }
        return reserveTitle(title);
    }

    // weekOverride: pass current game week for live ticks, omit for seeded games.
    Rival.prototype.makeEntry = function (year, weekOverride) {
        var genre = pickGenre(this.genres);
        var size = this.getGameSize(year);
        // Seeded games (no week) are history: the hardware was mastered then.
        var techPen = weekOverride != null ? this.hardwarePenalty(year, size) : 0;
        var platform = pickPlatformName(year, weekOverride, genre, this.licencedPlatforms);
        var sequel = this.pickSequel(genre);
        var topic = (sequel && currentTopicKey(sequel.topic)) || pickTopic(genre);
        // Genre leadership bonus: +0.3 if this rival currently leads their chosen genre
        // (among the studios alone in a shared simulation: the players
        // differ between the games in a room).
        try {
            var leaders = getGenreLeaders(year, !!_share);
            if (leaders[genre] && !leaders[genre].isPlayer &&
                leaders[genre].name === this.name.split(" ")[0]) {
                this.nextScoreBonus = (this.nextScoreBonus || 0) + 0.3;
            }
        } catch(e) {}
        // Topic/genre/platform combo quality — mirrors GDT review algorithm
        var combo = comboModifier(topic, genre, platform.name);
        // Sequels II-IV ride the series' reputation; V is franchise fatigue.
        var sequelMod = sequel ? (sequel.no >= SEQUEL_MAX_NO ? -0.3 : 0.3) : 0;
        // A live game made with an engine licensed from the player gets the
        // engine's bonus (engineLicences.js).
        var lic = null;
        if (weekOverride != null && !_share) {
            try { if (window.ACM && ACM.engineLicences) lic = ACM.engineLicences.rivalEntry(this.id); } catch (eLic) { lic = null; }
        }
        var score = parseFloat(Math.max(1, Math.min(10, this.rollScore(year, techPen) + combo + sequelMod + (lic ? lic.bonus : 0))).toFixed(1));
        var title = sequel ? sequelTitle(sequel.root, sequel.no) : genTitle(genre, platform.name, topic, releaseWeek(year, weekOverride));
        if (sequel) this.franchises[sequel.root] = { count: sequel.no, genre: genre, topic: topic, lastScore: score };
        var entry = { title: title, genre: genre, topic: topic, score: score, year: year,
                 week: (weekOverride != null) ? weekOverride : null,
                 platform: platform.name, platformUnits: platform.units,
                 platformRel: (platform.relUnits != null) ? platform.relUnits : null,
                 platformLicence: platform.licence || 0, platformDevCost: platform.devCost || 0,
                 platformCustom: !!platform.custom,
                 size: size, fansGained: 0, revenueGained: 0,
                 sequelOf: sequel ? sequel.root : null, sequelNo: sequel ? sequel.no : 0 };
        if (lic) entry.madeWith = lic.name;
        return entry;
    };
    // The shared studios make their games with this function as defined
    // here. Another mod may wrap makeEntry on the prototype or on one studio
    // (Franchises makes a studio release its copycat and licensed games that
    // way), and such a wrapper runs in one game of the room only.
    var ownMakeEntry = Rival.prototype.makeEntry;

    Rival.prototype.seed = function (y) {
        if (y < this.activeFrom) return;
        // Start from 0 fans and grow progressively through seeded games.
        // NOTE: DEFS startFans is only the pre-seed placeholder; it is not
        // added back after seeding. Fans come entirely from seeded releases.
        this.fans = 0;
        this.revenue = 0;
        var span = Math.min(y - this.activeFrom, 6);
        var rate = this.personality === "quantity" ? 1.6 : this.personality === "blockbuster" ? 0.5 : 1.0;
        var num  = Math.max(1, Math.round(span * rate) + (span > 0 ? 1 : 0));
        var arr  = [];
        // The studio's place against the standard, held through its history.
        var offset = FORM_START_MIN + rand() * FORM_START_RANGE;
        this.momentum = 0;
        for (var i = 0; i < num; i++) {
            var yr = this.activeFrom + Math.round((span * i) / Math.max(1, num - 1));
            this.talent = formStandard(yr) + offset;
            var e  = _share ? ownMakeEntry.call(this, yr) : this.makeEntry(yr);
            var earn = calcEarnings(e, this.fans, yr, this.personality, this.genres);
            // A console licence is a one-time cost: charged on the first game on a
            // platform, free on every game after that (mirrors the player's economy).
            var licenceCost = e.platformLicence || 0;
            if (this.licencedPlatforms[e.platform]) {
                licenceCost = 0;
            } else if (e.platform) {
                this.licencedPlatforms[e.platform] = true;
            }
            var platDev     = e.platformDevCost || 0;
            e.totalCost = licenceCost + platDev + (SIZE_DEV_COST[e.size] || 80000);
            if (e.score > 3) { // > 3 earns fans + revenue; <= 3 is a flop
                this.fans += earn.fans; this.revenue += earn.rev; this.misses = 0;
                e.fansGained = earn.fans; e.revenueGained = earn.rev;
            } else {
                var sSeverity  = 1 + (3 - Math.max(1, e.score)) * 0.4;
                var sStreakMult = 1 + Math.min(this.misses, 4) * 0.25;
                var sLoss = Math.floor(this.fans * (SIZE_FAN_LOSS[e.size] || 0.03) * sSeverity * sStreakMult);
                var sMinLoss = { small: 50, medium: 200, large: 800, aaa: 3000 };
                sLoss = Math.max(sLoss, sMinLoss[e.size] || 50);
                this.fans = Math.max(0, this.fans - sLoss);
                e.fansGained = -sLoss;
                this.misses++;
            }
            // All costs (platform + dev) hit actual revenue
            this.revenue -= e.totalCost;
            this.genreScores[e.genre] = (this.genreScores[e.genre] || 0) + e.score;
            arr.push(e);
        }
        // Fans are earned purely through games, no artificial startFans bonus
        this.gameLog = arr.reverse();
        this.talent = formStandard(y) + offset;
        this.gen = marketGeneration();
        this.genMisses = 0;
        this.revenue += 300000; // startup capital, every rival begins with something
    };

    Rival.prototype.tick = function (year) {
        var curWeek = 0;
        try { curWeek = _share ? simWeek() : (GameManager.company.currentWeek || 0); } catch(eW) {}
        // Track the all-time fan peak, reference point for the wind-down check
        if (this.fans > (this.peakFans || 0)) this.peakFans = this.fans;
        // The G3 bonus is granted in the real G3 branch (month 6 week 2,
        // year > 7, booth actually paid for) in the weekly sweep below.
        // Setting it on any year rollover handed the showcase boost to
        // studios in years 1-7 when no expo exists, let it be consumed
        // months before the expo, and paid it to rivals that could not
        // afford a booth. The bonus value itself is unchanged.
        // Monthly overhead: rent, salaries etc. — deducted every 4 weeks
        this.overheadWeeks = (this.overheadWeeks || 0) + 1;
        if (this.overheadWeeks >= 4) {
            this.overheadWeeks = 0;
            var overhead = SIZE_OVERHEAD[this.getGameSize(year)] || SIZE_OVERHEAD.small;
            this.revenue -= overhead;
        }
        // Revenue decay: old earnings slowly fade so chart shows current wealth, not 42-year accumulation
        // Years 1-5 use a softer decay so post-crash rivals have time to recover.
        this.revenue *= (year <= 5 ? 0.999 : 0.998);
        // Progressive wealth decay: the share above $500M loses an extra
        // 0.35%/week, forming a soft ceiling around $700-900M. Prevents the
        // top studios from compounding into billionaires; no effect below $500M.
        if (this.revenue > 5e8) this.revenue = 5e8 + (this.revenue - 5e8) * 0.9965;
        // Bank loan, mirrors the player's access to financing. Taken when cash
        // goes negative: max(300K, 1.5x the size dev cost), repaid at 1.2x
        // over 104 weeks. One loan at a time, 52-week cooldown after the
        // final installment. The debt is written off if the studio is
        // restructured.
        if (this.loanDebt > 0) {
            var pay = Math.min(this.loanWeekly, this.loanDebt);
            this.revenue -= pay;
            this.loanDebt -= pay;
            if (this.loanDebt <= 0) {
                this.loanDebt = 0;
                this.loanCooldownUntil = curWeek + 52;
            }
        } else if (this.revenue < 0 && curWeek >= (this.loanCooldownUntil || 0)) {
            var loanAmt = Math.max(300000, 1.5 * (SIZE_DEV_COST[this.getGameSize(year)] || 25000));
            this.revenue += loanAmt;
            this.loanDebt = Math.round(loanAmt * 1.2);
            this.loanWeekly = Math.round(this.loanDebt / 104);
        }
        // Afterglow: residual fan/revenue trickle for a few weeks after release.
        // The revenue term reads fans capped at 500K — above that, afterglow
        // scaled linearly with fanbase and compounded the top studios' wealth
        // (quality's 2x afterglow duration made Starfall a billionaire).
        if (this.afterglowWeeks > 0) {
            var glowRatio = this.afterglowWeeks / SIZE_AFTERGLOW[this.lastGameSize];
            var glowFans  = Math.floor(this.lastScore * 25 * glowRatio);
            var glowRev   = Math.floor(this.lastScore * Math.min(this.fans, 500000) * 0.05 * glowRatio);
            this.fans    += glowFans;
            this.revenue += glowRev;
            this.afterglowWeeks--;
        }
        // Legacy catalog: a studio past its peak keeps earning from old titles.
        // Scaled by the all-time fan peak (capped 500K), doubled for quality
        // studios whose prestige back-catalogs hold value longer. "Past its
        // peak" is its fans below 70 % of the best it has had (it was the
        // scheduled decline arc until 2026-10-12).
        if ((this.fans || 0) < (this.peakFans || 0) * 0.7 && (this.peakFans || 0) > 50000) {
            this.revenue += Math.min(this.peakFans, 500000) * 0.03 * (this.personality === "quality" ? 2 : 1);
        }
        // First game delay: each rival waits 2-15 random weeks before starting
        if (this.firstGameDelay > 0) { this.firstGameDelay--; return null; }
        // Cooldown: bigger games take longer to develop.
        // Quantity personality gets a 0.65x multiplier so high-output studios stay productive even at AAA.
        var sizeCooldownMult = this.personality === "quantity" ? 0.65 : 1.0;
        var baseCooldown = this.cooldown + Math.round(SIZE_COOLDOWN[this.getGameSize(year)] * sizeCooldownMult);
        // A freshly restructured studio ships slower while the new owners settle in
        if (curWeek < (this.restructureUntil || 0)) baseCooldown = Math.round(baseCooldown * 1.25);
        this.weeksSince++;
        // A release planned ahead (Agent Blowfish's dossier) comes out on its
        // week and nothing else does before it.
        var planned = this.plan && this.plan.entry ? this.plan : null;
        if (planned) {
            if ((curWeek || 0) < planned.week) return null;
        } else if (this.weeksSince < baseCooldown + rnd(10) - 5) return null;
        this.weeksSince = 0;
        var e;
        if (planned) {
            e = planned.entry;
            e.week = curWeek || null;
            e.year = year;
            this.plan = null;
            if (this.onPlannedRelease) { try { this.onPlannedRelease(e); } catch (eP) {} }
        } else e = _share ? ownMakeEntry.call(this, year, curWeek || null) : this.makeEntry(year, curWeek || null);
        this.formRelease(e.score, year);
        this.gameLog.unshift(e);
        if (this.gameLog.length > GAMELOG_MAX) this.gameLog.pop();
        this.genreScores[e.genre] = (this.genreScores[e.genre] || 0) + e.score;
        // Platform + base dev cost (deducted from revenue on line below).
        // The console licence is a one-time cost: charged on the first game on a
        // platform, free afterwards (mirrors the player's economy).
        var licenceCost = e.platformLicence || 0;
        if (this.licencedPlatforms[e.platform]) {
            licenceCost = 0;
        } else if (e.platform) {
            this.licencedPlatforms[e.platform] = true;
            if (e.platformCustom && licenceCost > 0) this.payConsoleLicence(e, licenceCost);
        }
        var platDev     = e.platformDevCost || 0;
        var devCost     = SIZE_DEV_COST[e.size] || 80000;
        // RAM crisis (years 30-31): rivals buy the same DRAM, at the market's
        // factor until the crisis ends, also when the player's own stockpile
        // has ended it for the player. Applied to the size dev cost only,
        // mirroring the player's game-cost multiplier.
        try {
            var ramK = _share ? sharedRamFactor(curWeek) : ACM.ramCrisisFactor ? ACM.ramCrisisFactor(GameManager.company, true) : 1;
            if (ramK !== 1) devCost = Math.round(devCost * ramK);
        } catch (eRc) {}
        e.totalCost = licenceCost + platDev + devCost;
        this.revenue -= e.totalCost; // full cost deducted
        var earn = calcEarnings(e, this.fans, year, this.personality, this.genres);
        // Piracy impact on rival revenue
        try {
            var c = GameManager.company;
            if (c && c.flags) {
                if (c.flags.realisticPiracy) {
                    earn.rev = Math.floor(earn.rev * (1 - (1 + rnd(3)) / 100));
                } else if (c.flags.pirateMode) {
                    earn.rev = Math.floor(earn.rev * (1 - (5 + rnd(6)) / 100));
                }
            }
        } catch(ep) {}
        // G3 expo boost: a rival's first release after the yearly G3 carries
        // +30% fans and revenue. Consumed on this release regardless of how
        // the game performs (a flop still "used" its G3 slot).
        if (this.pendingG3Bonus) {
            this.pendingG3Bonus = false;
            earn.fans = Math.round(earn.fans * 1.30);
            earn.rev  = Math.round(earn.rev * 1.30);
        }
        // Holiday season boost: same consume-on-next-release mechanism as G3.
        // Set by the Holiday Shopping Season event (events.js), which gives
        // the player 1.10x on active sales; the rival's next launch rides the
        // same seasonal wave. Consumed regardless of outcome, like G3.
        if (this.pendingHolidayBonus) {
            this.pendingHolidayBonus = false;
            earn.rev = Math.round(earn.rev * 1.10);
        }
        // The mega-hit (megaHit.js): an Action or Adventure game released in
        // the ten weeks after it earns less, fans by half the share. The rule
        // depends only on the seed and the week, so shared studios stay equal.
        try {
            var mhK = (window.ACM && ACM.megaHit) ? ACM.megaHit.rivalCut(GameManager.company, e.genre, curWeek) : 0;
            if (mhK > 0) {
                earn.fans = Math.round(earn.fans * (1 - mhK / 2));
                earn.rev  = Math.round(earn.rev * (1 - mhK));
            }
        } catch (eMh) {}
        if (e.score > 3) { // > 3 earns fans + revenue; <= 3 is a flop
            this.fans += earn.fans; this.revenue += earn.rev; this.misses = 0;
            e.fansGained = earn.fans; e.revenueGained = earn.rev;
            // Quality studios get 2x afterglow — steadier long-tail revenue after each release
            this.afterglowWeeks = SIZE_AFTERGLOW[e.size] * (this.personality === "quality" ? 2 : 1);
            this.lastGameSize   = e.size;
            this.lastScore      = e.score;
        } else { // score <= 3: flop, lose fans
            // Severity scales with how bad the score is: 3→1x, 2→1.4x, 1→1.8x
            var severity  = 1 + (3 - Math.max(1, e.score)) * 0.4;
            // Consecutive flop streak amplifies loss: +25% per miss already on record
            var streakMult = 1 + Math.min(this.misses, 4) * 0.25;
            // Niche loyalty: a devoted audience forgives a bad release — 25% less fan loss
            var lossMult  = this.personality === "niche" ? 0.75 : 1.0;
            var lossRate  = (SIZE_FAN_LOSS[e.size] || 0.03) * severity * streakMult * lossMult;
            var fansLost  = Math.floor(this.fans * lossRate);
            // Minimum loss so small studios still feel the sting
            var minLoss = { small: 50, medium: 200, large: 800, aaa: 3000 };
            fansLost = Math.max(fansLost, minLoss[e.size] || 50);
            this.fans = Math.max(0, this.fans - fansLost);
            e.fansGained = -fansLost;
            this.misses++;
            this.afterglowWeeks = 0;
        }
        return e;
    };
    // A rival's first title on one of the player's consoles: the licence
    // fee the rival pays lands in the player's cash, with a queue notice.
    Rival.prototype.payConsoleLicence = function (e, fee) {
        try {
            var company = GameManager.company;
            if (!company) return;
            if (!company.flags) company.flags = {};
            // Durable record for the "Third-Party Support" achievement.
            company.flags.acRivalOnConsole = (company.flags.acRivalOnConsole || 0) + 1;
            company.adjustCash(fee, "{0} licence".localize().format(this.name));
            company.notifications.push(new Notification({
                header: this.name + " licenses " + e.platform,
                text:   "{0} has signed a licensing agreement to develop for your {1}. The one-time licence fee of ${2} has been paid to your studio. Their first title for the system is \u201c{3}\u201d, a {4} game.".localize().format(this.name, e.platform, fmtFans(fee), e.title, String(e.genre).localize("game genre")),
                type:   "Default",
                image:  getRivalImageRef(this)
            }));
        } catch (eL) {}
    };
    Rival.prototype.save = function () {
        return { id:this.id, activeFrom:this.activeFrom, acquiredBy:this.acquiredBy || null, fans:this.fans, talent:this.talent, momentum:this.momentum, gen:this.gen, genMisses:this.genMisses, slumpFrom:this.slumpFrom, formNotes:this.formNotes, gameLog:this.gameLog, genreScores:this.genreScores, licencedPlatforms:this.licencedPlatforms, milestoneFired:this.milestoneFired, weeksSince:this.weeksSince, misses:this.misses, revenue:this.revenue, afterglowWeeks:this.afterglowWeeks, lastScore:this.lastScore, lastGameSize:this.lastGameSize, introFired:this.introFired, bankrupt:this.bankrupt, bankruptWeeks:this.bankruptWeeks, lastTrashTalkYear:this.lastTrashTalkYear, lastPoachYear:this.lastPoachYear, nextScoreBonus:this.nextScoreBonus, overheadWeeks:this.overheadWeeks, lastG3Year:this.lastG3Year, pendingG3Bonus:this.pendingG3Bonus, pendingHolidayBonus:this.pendingHolidayBonus, firstGameDelay:this.firstGameDelay, restructured:this.restructured, restructureUntil:this.restructureUntil, peakFans:this.peakFans, windDown:this.windDown, loanDebt:this.loanDebt, loanWeekly:this.loanWeekly, loanCooldownUntil:this.loanCooldownUntil, franchises:this.franchises, history:this.history, genres:this.genres, genreShifted:this.genreShifted, acquired:this.acquired, plan:this.plan || null };
    };
    Rival.load = function (s) {
        var def = null;
        for (var i = 0; i < DEFS.length; i++) { if (DEFS[i].id === s.id) { def = DEFS[i]; break; } }
        if (!def) return null;
        var r = new Rival(def);
        if (typeof s.activeFrom === "number" && isFinite(s.activeFrom)) r.activeFrom = s.activeFrom;
        if (s.fans      != null) r.fans       = s.fans;
        if (s.gameLog)           r.gameLog    = s.gameLog;
        // Form state; a save from before 2026-10-12 has none (and an old
        // "arc" field, now ignored), and ensureTalent takes the talent from
        // the studio's recent scores at first use.
        if (typeof s.talent === "number" && isFinite(s.talent)) r.talent = s.talent;
        if (typeof s.momentum === "number" && isFinite(s.momentum)) r.momentum = s.momentum;
        if (typeof s.gen === "number") r.gen = s.gen;
        if (typeof s.genMisses === "number") r.genMisses = s.genMisses;
        if (typeof s.slumpFrom === "number") r.slumpFrom = s.slumpFrom;
        if (s.formNotes && s.formNotes.length) r.formNotes = s.formNotes.slice(0, 3);
        if (s.genreScores)       r.genreScores= s.genreScores;
        if (s.licencedPlatforms) {
            r.licencedPlatforms = s.licencedPlatforms;
        } else if (r.gameLog) {
            // Old save without the field: rebuild from the game log so platforms
            // already used are not re-licenced.
            for (var li = 0; li < r.gameLog.length; li++) {
                if (r.gameLog[li] && r.gameLog[li].platform) r.licencedPlatforms[r.gameLog[li].platform] = true;
            }
        }
        if (s.weeksSince!= null) r.weeksSince = s.weeksSince;
        if (s.misses    != null) r.misses     = s.misses;
        if (s.revenue   != null) r.revenue    = s.revenue;
        if (s.afterglowWeeks != null) r.afterglowWeeks = s.afterglowWeeks;
        if (s.lastScore != null) r.lastScore  = s.lastScore;
        if (s.lastGameSize)      r.lastGameSize = s.lastGameSize;
        if (s.milestoneFired)    r.milestoneFired = s.milestoneFired;
        // introFired may be absent in saves predating the field. A missing
        // value defaults to true so weekProceeded does not re-run seed() on
        // an already-active rival, which would zero its fans and revenue.
        r.introFired = (typeof s.introFired === "boolean") ? s.introFired : true;
        if (s.bankrupt)               r.bankrupt          = s.bankrupt;
        if (s.bankruptWeeks    != null) r.bankruptWeeks    = s.bankruptWeeks;
        if (s.lastTrashTalkYear!= null) r.lastTrashTalkYear= s.lastTrashTalkYear;
        if (s.lastPoachYear    != null) r.lastPoachYear    = s.lastPoachYear;
        if (s.nextScoreBonus   != null) r.nextScoreBonus   = s.nextScoreBonus;
        if (s.overheadWeeks    != null) r.overheadWeeks    = s.overheadWeeks;
        if (s.lastG3Year       != null) r.lastG3Year       = s.lastG3Year;
        if (s.pendingG3Bonus   != null) r.pendingG3Bonus   = s.pendingG3Bonus;
        if (s.pendingHolidayBonus != null) r.pendingHolidayBonus = s.pendingHolidayBonus;
        if (s.firstGameDelay  != null) r.firstGameDelay   = s.firstGameDelay;
        if (s.restructured     != null) r.restructured     = s.restructured;
        if (s.restructureUntil != null) r.restructureUntil = s.restructureUntil;
        // Old saves lack peakFans: seed it from current fans so the wind-down
        // 40%-of-peak check does not fire spuriously on the first weeks.
        r.peakFans = (s.peakFans != null) ? s.peakFans : r.fans;
        if (s.windDown         != null) r.windDown         = s.windDown;
        if (s.loanDebt         != null) r.loanDebt         = s.loanDebt;
        if (s.loanWeekly       != null) r.loanWeekly       = s.loanWeekly;
        if (s.loanCooldownUntil!= null) r.loanCooldownUntil= s.loanCooldownUntil;
        if (s.franchises)          r.franchises = s.franchises;
        if (s.history)             r.history = s.history;
        // Genres are stored since the genre chase can change them; older
        // saves keep the DEFS pair from the constructor.
        if (s.genres && s.genres.length) r.genres = s.genres.slice();
        if (s.genreShifted)        r.genreShifted = true;
        if (s.acquired)            r.acquired = true;
        // The studio in a multiplayer room that bought a shared studio.
        if (s.acquiredBy)          r.acquiredBy = String(s.acquiredBy);
        if (s.plan && s.plan.entry && typeof s.plan.week === "number") r.plan = s.plan;
        return r;
    };

    // ── Acquired IP catalog ────────────────────────────────────────
    // Every title an acquired studio ever shipped can be continued with a
    // sequel or a remake. The catalog is the studio's own gameLog, which
    // stays on the bankrupt rival object, read through Game-like objects
    // that vanilla's sequel path accepts: getPossibleGamesForSequel lists
    // them (sequel mode only; ports and packs keep their own lists),
    // getGameById resolves their ids, and every consumer of the parent
    // (dialog title, engine comparison, the 40-week rule, the sequel story,
    // remake bonuses in remakes.js) works unchanged. Nothing is written to
    // the player's gameLog, so no sales, fans or statistics come with the
    // titles; the picker card carries a badge with the studio's name.
    // Vanilla's own rule removes a parent once a sequel (or a remake, which
    // also sets sequelTo) exists, so each title can be continued once.
    var IP_ID_PREFIX = "acip:";
    function ipId(rival, e) { return IP_ID_PREFIX + rival.id + ":" + String(e.title || "").toLowerCase(); }
    function _escHtml(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
    function _genreByName(name) {
        try {
            var all = GameGenre.getAll();
            for (var i = 0; i < all.length; i++) { if (all[i] && all[i].id === name) return all[i]; }
        } catch (e) {}
        return GameGenre.Action;
    }
    // Rival entries store the topic's display name (pickTopic); a name that
    // no longer matches (language switched mid-game, topic mod removed)
    // falls back to the studio's first discovered topic. acNameEn matches the
    // mod's own topics in entries saved before their names were localized.
    function _topicByName(name, company) {
        try {
            var all = Topics.topics || [];
            for (var i = 0; i < all.length; i++) { if (all[i] && (all[i].name === name || all[i].acNameEn === name || all[i].id === name)) return all[i]; }
            // A name saved in another language (liveLanguage.js compares through the English).
            for (var j = 0; j < all.length; j++) { if (all[j] && ACM.topicNameIs && ACM.topicNameIs(all[j], name)) return all[j]; }
        } catch (e) {}
        try { if (company && company.topics && company.topics.length) return company.topics[0]; } catch (e2) {}
        return null;
    }
    function _audienceForTopic(topic) {
        try {
            var w = topic && topic.audienceWeightings;
            if (w && w.length === 3) {
                var best = 1;
                for (var i = 0; i < 3; i++) { if (w[i] > w[best]) best = i; }
                return ["young", "everyone", "mature"][best];
            }
        } catch (e) {}
        return "everyone";
    }
    // The sequel inherits the parent's size; a size the player has not
    // unlocked yet would pre-select a locked button in the dialog.
    function _clampSize(size, company) {
        try {
            if (size === "aaa" && typeof company.canDevelopAAAGames === "function" && !company.canDevelopAAAGames()) size = "large";
            if (size === "large" && typeof company.canDevelopLargeGames === "function" && !company.canDevelopLargeGames()) size = "medium";
            if (size === "medium" && typeof company.canDevelopMediumGames === "function" && !company.canDevelopMediumGames()) size = "small";
        } catch (e) {}
        return size || "small";
    }
    // Seeded entries carry no week; the first week of their year stands in.
    function _ipReleaseWeek(e) {
        if (typeof e.week === "number") return e.week;
        try { return General.getWeekFromDateString(Math.max(0, e.year || 1) + "/1/1"); } catch (ex) { return 0; }
    }
    function _buildIpGame(rival, e, company) {
        var platform = findPlatform(e.platform);
        if (!platform) {
            try { platform = (Platforms.getPlatformsOnMarket(company) || [])[0] || Platforms.allPlatforms[0] || null; } catch (ex) {}
        }
        var week = _ipReleaseWeek(e);
        var topic = _topicByName(e.topic, company);
        var score = Math.max(1, Math.min(10, e.score || 1));
        // Engine stub with the hardware's tech level at the rival's release:
        // vanilla grants "better engine than the original" when the parent has
        // no engine at all, which would hand the bonus out for free. Only
        // built when the player owns an engine (TAG's history panel reads
        // engines.last() as soon as a game carries one).
        var engine = null;
        try {
            if (company.engines && company.engines.length) {
                var tl = platform ? platform.techLevel : 1;
                if (platform && window.ACM && typeof ACM.getPlatformTechLevelAt === "function") {
                    var h = ACM.getPlatformTechLevelAt(platform, week);
                    if (typeof h === "number" && !isNaN(h)) tl = h;
                }
                engine = { id: "acip-engine:" + rival.id, name: rival.name + " engine", techLevel: tl, costs: 0 };
            }
        } catch (eE) {}
        return {
            id: ipId(rival, e), title: e.title,
            genre: _genreByName(e.genre), secondGenre: null, topic: topic,
            targetAudience: _audienceForTopic(topic), gameSize: _clampSize(e.size, company),
            platforms: platform ? [platform] : [], releaseWeek: week,
            score: score, reviews: [{ score: score, message: "" }], reviewMessageDisplayed: true,
            engine: engine, features: [], featureLog: [],
            costs: 0, revenue: 0, currentSalesCash: 0, totalSalesCash: 0, unitsSold: 0, fansChanged: 0,
            hypePoints: 0, designPoints: 0, technologyPoints: 0, bugs: 0,
            sequelTo: null, soldOut: true,
            flags: {
                acAcquiredIP: true, acAcquiredFrom: rival.name, acAcquiredRivalId: rival.id,
                isExtensionPack: false, pirated: false, postMortemCompleted: false,
                // TAG's history panel divides by featureLog durations unless
                // this table exists; zero stages read as "no data".
                tmSliderPercentages: { stage1: [0, 0, 0], stage2: [0, 0, 0], stage3: [0, 0, 0] }
            },
            canDoPostMortem: function () { return false; }
        };
    }
    // Catalog of every acquired studio, oldest first like gameLog. Built on
    // each call: the objects are cheap, and platform references and the
    // unlocked game sizes change over a save's life.
    function getAcquiredIPGames(company) {
        company = company || GameManager.company;
        var out = [];
        if (!company) return out;
        try {
            var me = null;
            for (var i = 0; i < rivals.length; i++) {
                var r = rivals[i];
                if (!r || !r.acquired || !r.gameLog) continue;
                // A shared studio another studio in the room bought is not
                // this player's to continue.
                if (r.acquiredBy) {
                    if (me === null) me = myStudioId(company);
                    if (r.acquiredBy !== me) continue;
                }
                for (var j = r.gameLog.length - 1; j >= 0; j--) {
                    var e = r.gameLog[j];
                    if (!e || !e.title) continue;
                    out.push(_buildIpGame(r, e, company));
                }
            }
        } catch (e2) {}
        return out;
    }
    function getAcquiredIPGame(company, id) {
        var list = getAcquiredIPGames(company);
        for (var i = 0; i < list.length; i++) { if (list[i].id === id) return list[i]; }
        return null;
    }
    // Taking up a title makes its topic known: the sequel dialog is
    // pre-filled with it and the research menu stops offering it.
    function _discoverIpTopic(company, topic) {
        try {
            if (!topic || !company || !company.topics) return;
            if (company.topics.indexOf(topic) === -1) company.topics.push(topic);
        } catch (e) {}
    }
    function _rivalById(id) {
        for (var i = 0; i < rivals.length; i++) { if (rivals[i] && rivals[i].id === id) return rivals[i]; }
        return null;
    }
    // Badge for the picker card: the studio's identity colour inline (as
    // on the rival cards), logo and an uppercase label; a subline names
    // the studio. Shared by the vanilla and TAG paths.
    // compact: logo only with the label as tooltip, for TAG's narrow list
    // rows where the full pill ran under the revenue column.
    function _ipBadgeHtml(rivalId, extraClass, compact) {
        var r = _rivalById(rivalId);
        var color = r ? r.color : "#888";
        var logo = (r && RIVAL_LOGO[r.id] && typeof allconsoles2026_modPath !== "undefined") ? allconsoles2026_modPath + RIVAL_LOGO[r.id] : null;
        var label = _escHtml("Acquired IP".localize());
        return '<span class="acIpBadge' + (extraClass ? " " + extraClass : "") + (compact ? " acIpBadgeCompact" : "") +
            '" style="background:' + color + '" title="' + label + (r ? " · " + _escHtml(r.name) : "") + '">' +
            (logo ? '<img class="acIpBadgeIcon" src="' + logo + '" alt=""/>' : '') +
            (compact ? '' : '<span class="acIpBadgeText">' + label + '</span>') + '</span>';
    }
    function _ipSublineHtml(game) {
        return '<div class="acIpSubline">' + _escHtml("From {0}".localize().format(game.flags.acAcquiredFrom || "")) + '</div>';
    }
    window.ACM = window.ACM || {};
    // Listing is paused with the rest of the system; resolving an id is not
    // (see the getGameById hook), so a sequel already made from a catalog
    // title still finds its parent while the switch is off.
    ACM.getAcquiredIPGames = function (company) { return rivalsEnabled(company) ? getAcquiredIPGames(company) : []; };
    ACM.isAcquiredIPId = function (id) { return typeof id === "string" && id.indexOf(IP_ID_PREFIX) === 0; };

    // ── Manager ───────────────────────────────────────────────────
    var rivals = [];
    // Rivals are created UNSEEDED. The weekly sweep seeds every rival whose
    // introFired is still false, so seeding here as well ran it twice: the
    // second pass reset fans/revenue/gameLog but ACCUMULATED genreScores,
    // licencedPlatforms and used titles, leaving doubled genre history,
    // invisible free platform licences, and titles blocked by games that no
    // longer exist. Leaving it to the sweep also means the seed year is the
    // loaded save's year rather than whatever was current when the objects
    // were built. Saves that already contain rival data restore
    // introFired = true (see load()), so they are never re-seeded.
    // Single choke point for seeding: newGame, saves.loaded (for a save with no
    // rival data), initCheck and setRivalsEnabled all route through here, so
    // the switch only has to be read once to keep a run without rivals empty.
    // The roster is ROSTER_SIZE studios drawn at random from DEFS, kept in
    // DEFS order; the others wait for a free place (_rosterEntry). A save
    // made before the draw has all six original studios and no Royal Roost,
    // which then waits the same way.
    function drawRoster() {
        var pick = DEFS.slice();
        while (pick.length > ROSTER_SIZE) pick.splice(Math.floor(rand() * pick.length), 1);
        return pick;
    }
    // A shared roster is drawn from the room's seed, and each studio gets its
    // starting talent at once (ensureTalent would otherwise draw it on the
    // first look, at a different moment in each game).
    function createDefault(y) {
        rivals = [];
        _usedRivalTitles = {};
        _shState = { gen: null, crash: false };
        if (!rivalsEnabled()) return;
        refreshShare();
        rngScope("roster");
        try {
            var pick = drawRoster();
            for (var i = 0; i < pick.length; i++) {
                var r = new Rival(pick[i]);
                if (_share) r.talent = formStandard(y) + FORM_START_MIN + rand() * FORM_START_RANGE;
                rivals.push(r);
            }
        } finally { rngScope(null); }
    }

    function restoreUsedRivalTitles(savedTitles) {
        _usedRivalTitles = {};
        var key;
        if (savedTitles) {
            for (key in savedTitles) {
                if (savedTitles.hasOwnProperty(key) && savedTitles[key]) _usedRivalTitles[key] = true;
            }
        }
        // Old saves do not have usedTitles. Their retained game logs are the
        // best available history, and merging them also repairs partial data.
        for (var i = 0; i < rivals.length; i++) {
            var log = rivals[i].gameLog || [];
            for (var j = 0; j < log.length; j++) {
                if (log[j] && log[j].title) _usedRivalTitles[titleKey(log[j].title)] = true;
            }
        }
    }
    // A shared simulation reads the year of the week being processed.
    function getYear() {
        try {
            var co = GameManager.company;
            var d = _share ? co.getDate(simWeek()) : co.getCurrentDate();
            return (d && d.year) ? d.year : 1;
        } catch(e) { return 1; }
    }

    // When a studio last took a shot at the player. Each player in a room
    // gets the trash talk on their own, so a shared studio keeps it in the
    // player's company flags instead of on the studio.
    function trashYear(r) {
        if (_share) {
            var f = null;
            try { f = GameManager.company.flags.acRvTrash; } catch (e) {}
            return (f && f[r.id]) || 0;
        }
        return r.lastTrashTalkYear || 0;
    }
    function setTrashYear(r, y) {
        if (_share) {
            try {
                var fl = GameManager.company.flags;
                if (!fl.acRvTrash) fl.acRvTrash = {};
                fl.acRvTrash[r.id] = y;
            } catch (e) {}
            return;
        }
        r.lastTrashTalkYear = y;
    }
    // The latest year any studio, gone ones included, took a shot (0 = never).
    function lastTrashTalkAnyYear() {
        var last = 0;
        for (var i = 0; i < rivals.length; i++) {
            var y = rivals[i] ? trashYear(rivals[i]) : 0;
            if (y > last) last = y;
        }
        return last;
    }

    // ── Player Genre Scores ───────────────────────────────────────
    // Reads the player's gameLog and sums review scores per genre
    function getPlayerGenreScores() {
        var scores = {};
        for (var g = 0; g < GENRES.length; g++) scores[GENRES[g]] = 0;
        try {
            var log = GameManager.company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var game = log[i];
                if (!game || !game.score) continue;
                var genreName = (game.genre && game.genre.name) || (game.topic && game.topic.name) || null;
                if (genreName && scores[genreName] !== undefined) {
                    scores[genreName] += game.score;
                }
                // Count secondary genre (combo) at 0.5 weight — game.secondGenre is the ID string (e.g. "RPG")
                if (game.secondGenre && scores[game.secondGenre] !== undefined) {
                    scores[game.secondGenre] += game.score * 0.5;
                }
            }
        } catch(e) {}
        // Genre history bought with an acquired studio (performAcquire).
        try {
            var acq = GameManager.company.flags && GameManager.company.flags.acAcquiredGenreScores;
            if (acq) {
                for (var k in acq) { if (acq.hasOwnProperty(k) && scores[k] !== undefined) scores[k] += acq[k] || 0; }
            }
        } catch(e2) {}
        return scores;
    }

    // Returns the leader for each genre { name, score, color, isPlayer }.
    // studiosOnly leaves the player out.
    function getGenreLeaders(year, studiosOnly) {
        var pScores = studiosOnly ? {} : getPlayerGenreScores();
        var pName   = "You";
        try { pName = GameManager.company.name || "You"; } catch(e) {}
        var leaders = {};
        for (var g = 0; g < GENRES.length; g++) {
            var genre = GENRES[g];
            var best = { name: "-", score: 0, color: "#aaa", isPlayer: false };
            if (pScores[genre] > 0) best = { name: pName, score: pScores[genre], color: "#27AE60", isPlayer: true };
            for (var i = 0; i < rivals.length; i++) {
                var r = rivals[i];
                if (!r.isActive(year)) continue;
                // Use all-time genreScores (not capped at 12 like gameLog)
                var rScore = (r.genreScores && r.genreScores[genre]) || 0;
                if (rScore > best.score) best = { name: r.name.split(" ")[0], score: rScore, color: r.color, isPlayer: false };
            }
            leaders[genre] = best;
        }
        return leaders;
    }

    // ── Tick ──────────────────────────────────────────────────────
    // G3 booth costs: deducted once per year on month 6 week 2 (when General.runConference fires)
    // Mirrors the real booth costs from vanilla GDT.
    // Year > 7 required (same condition as vanilla conference trigger).
    var G3_BOOTH_COST = {
        small:  80000,    // Year  8-12: Small Booth
        medium: 500000,   // Year 13-20: Medium Booth
        large:  1500000   // Year 21+:   Large Booth
    };
    // Returns the appropriate booth cost for a rival given year AND current revenue.
    // Falls back to cheaper booth if they can't afford the year-appropriate one.
    // Returns 0 if they can't afford even Small (skip G3 that year).
    function getG3BoothCost(year, revenue) {
        var tiers = [];
        if (year >= 21) tiers = ["large", "medium", "small"];
        else if (year >= 13) tiers = ["medium", "small"];
        else tiers = ["small"];

        for (var t = 0; t < tiers.length; t++) {
            var cost = G3_BOOTH_COST[tiers[t]];
            if (revenue >= cost) return cost;
        }
        return 0; // can't afford anything — skip G3
    }

    // ── Year turn: fan history + genre chase ──────────────────────
    // Called from the weekly sweep when the displayed year changes. Samples
    // every live studio (and the player) for the Rival Fans chart and
    // advances the player's genre-lead streaks.
    function _yearRollover(company, prevYear, year, pfans) {
        var live = [], top = null;
        for (var i = 0; i < rivals.length; i++) {
            var r = rivals[i];
            if (!r.introFired || !r.isActive(prevYear)) continue;
            if (!r.history) r.history = [];
            r.history.push({ y: prevYear, fans: r.fans, rev: Math.round(r.revenue || 0) });
            if (r.history.length > HISTORY_MAX) r.history.shift();
            live.push(r);
            if (!top || r.fans > top.fans) top = r;
        }
        // Form: investment, the pull back toward the standard, people
        // leaving, fan churn; then a slump and a comeback are noted.
        // A shared simulation has no single player to answer, so the
        // studios do not close ranks and do not chase a player's genre.
        var leadBig = !_share && !!top && (top.fans || 0) > 0 && (pfans || 0) >= LEAD_RATIO * top.fans;
        if (leadBig && company.flags && !company.flags.acRivalsCloseRanks) {
            company.flags.acRivalsCloseRanks = year;
            var leadHit = _playerBiggestHitTitle(company);
            _pushRivalNews(new Notification({
                header: "The studios close ranks",
                text:   (leadHit
                    ? "With your studio far ahead of the field on the back of {0}, the other studios are spending heavily on talent. Analysts expect them to come after your staff and your platform partners next."
                    : "With your studio far ahead of the field, the other studios are spending heavily on talent. Analysts expect them to come after your staff and your platform partners next."
                ).localize().format(leadHit),
                type:   "IndustryNews"
            }));
        }
        for (var j = 0; j < live.length; j++) {
            var rv = live[j];
            rngScope("y|" + rv.id + "|" + year);
            try { rv.formYear(year, rv === top, leadBig); } catch (eF) {}
            rngScope(null);
            if (!rv.slumpFrom && (rv.peakFans || 0) > 30000 && rv.fans < rv.peakFans * 0.7) {
                rv.slumpFrom = rv.peakFans;
            } else if (rv.slumpFrom && rv.fans > rv.slumpFrom) {
                rv.slumpFrom = 0;
                rv.noteForm("comeback", year);
                _pushRivalNews(new Notification({
                    header: rv.name + " is back",
                    text:   "Written off a few years ago, {0} now has more fans than ever before. Analysts credit a rebuilt team and a string of well-received releases.".localize().format(rv.name),
                    type:   "IndustryNews",
                    image:  getRivalImageRef(rv)
                }));
            }
        }
        if (!_share) _genreChase(company, year);
        rngScope("entry|" + year);
        try { _rosterEntry(company, year); } finally { rngScope(null); }
    }

    // A waiting studio takes a free place: fewer than ROSTER_SIZE studios
    // are still in business, a DEFS studio has never been in this game, and
    // ENTRY_CHANCE comes up at this year turn. It enters founded this year
    // (activeFrom), small and near the industry standard, on the current
    // hardware generation, and is announced with the studio that left last.
    var ENTRY_STYLE = {
        blockbuster: "is betting on a few big productions",
        quality: "means to take its time and polish every release",
        quantity: "plans a steady stream of releases",
        niche: "is courting a small but loyal audience"
    };
    function _rosterEntry(company, year, force) {
        var alive = 0, last = null, lastYear = -1, seen = {};
        for (var i = 0; i < rivals.length; i++) {
            var r = rivals[i];
            if (!r) continue;
            seen[r.id] = true;
            if (!r.bankrupt) { alive++; continue; }
            if (!r.introFired) continue;
            var y = r.history && r.history.length ? r.history[r.history.length - 1].y : (r.activeFrom || 0);
            if (y >= lastYear) { lastYear = y; last = r; }
        }
        if (alive >= ROSTER_SIZE) return null;
        var waiting = [];
        for (var d = 0; d < DEFS.length; d++) if (!seen[DEFS[d].id]) waiting.push(DEFS[d]);
        if (!waiting.length || (!force && rand() >= ENTRY_CHANCE)) return null;
        var def = waiting[Math.floor(rand() * waiting.length)];
        var n = new Rival(def);
        n.activeFrom = year;
        n.introFired = true;
        n.fans = ENTRY_FANS_MIN + rnd(ENTRY_FANS_RANGE);
        n.peakFans = n.fans;
        n.revenue = ENTRY_CASH;
        n.talent = formStandard(year) + ENTRY_TALENT_MIN + rand() * ENTRY_TALENT_RANGE;
        n.momentum = 0;
        try { n.gen = marketGeneration(); } catch (eG) {}
        n.weeksSince = 0;
        for (var m = 0; m < MILESTONES.length; m++) if (n.fans >= MILESTONES[m]) n.milestoneFired[MILESTONES[m]] = true;
        rivals.push(n);
        var gName = function (g) { return String(g).localize("game genre"); };
        var genres = n.genres.length > 1 ? "{0} and {1}".localize().format(gName(n.genres[0]), gName(n.genres[1])) : (n.genres[0] ? gName(n.genres[0]) : "new".localize());
        _pushRivalNews(new Notification({
            header: n.name + " enters the industry",
            text:   (last
                ? "A new studio has opened its doors: {0}, founded by former staff of {1}. It makes {2} games and {3}. It starts small, but the industry is watching."
                : "A new studio has opened its doors: {0}. It makes {2} games and {3}. It starts small, but the industry is watching."
            ).localize().format(n.name, last ? last.name : "", genres, (ENTRY_STYLE[n.personality] || ENTRY_STYLE.quality).localize()),
            type:   "IndustryNews",
            image:  getRivalImageRef(n)
        }));
        try { updateWidget(); } catch (eW) {}
        return n;
    }

    // The player's own fan history is sampled at every displayed year turn
    // whether or not the AI rivals are on: multiplayer sends it to the other
    // studios (year recap, their fans chart) and a run without rivals has a
    // chart too. Its own year marker (acFanYear) starts at the current year
    // on a save that never had one, so nothing is sampled twice.
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var co = GameManager.company;
            if (!co || !co.flags) return;
            // The date itself, not getYear(): that reads year 0 (the
            // prologue) as 1, which would drop the year-0 sample.
            var d = co.getCurrentDate();
            var year = d && typeof d.year === "number" ? d.year : null;
            if (year === null) return;
            if (typeof co.flags.acFanYear !== "number") { co.flags.acFanYear = year; return; }
            if (year === co.flags.acFanYear) return;
            var prev = co.flags.acFanYear;
            co.flags.acFanYear = year;
            if (!co.flags.acFanHistory) co.flags.acFanHistory = [];
            co.flags.acFanHistory.push({ y: prev, fans: co.fans || 0, cash: Math.round(co.cash || 0) });
            if (co.flags.acFanHistory.length > HISTORY_MAX) co.flags.acFanHistory.shift();
        } catch (e) {}
    });

    // Genre chase: the player's lead streak per genre is counted at each
    // year turn. Once a streak reaches GENRE_CHASE_YEARS, one rival that
    // does not make the genre may adopt it in place of its weakest genre.
    // A studio out of form does not retool; each rival shifts at most once,
    // and each genre is chased at most once per game.
    function _genreChase(company, year) {
        var leaders = getGenreLeaders(year);
        if (!company.flags.acGenreLeadYears) company.flags.acGenreLeadYears = {};
        if (!company.flags.acGenreChased)    company.flags.acGenreChased = {};
        var streaks = company.flags.acGenreLeadYears;
        for (var g = 0; g < GENRES.length; g++) {
            var genre = GENRES[g];
            var lead = leaders[genre] && leaders[genre].isPlayer;
            streaks[genre] = lead ? (streaks[genre] || 0) + 1 : 0;
            if (streaks[genre] < GENRE_CHASE_YEARS || company.flags.acGenreChased[genre]) continue;
            if (rand() >= GENRE_CHASE_CHANCE) continue;
            var pool = [];
            for (var i = 0; i < rivals.length; i++) {
                var r = rivals[i];
                if (!r.isActive(year) || !r.introFired || r.genreShifted || r.formTier(year) === "slipping") continue;
                if (r.genres.indexOf(genre) !== -1) continue;
                pool.push(r);
            }
            if (!pool.length) continue;
            var rv = pool[rnd(pool.length)];
            var weakIdx = 0;
            for (var k = 1; k < rv.genres.length; k++) {
                if ((rv.genreScores[rv.genres[k]] || 0) < (rv.genreScores[rv.genres[weakIdx]] || 0)) weakIdx = k;
            }
            var dropped = rv.genres[weakIdx];
            rv.genres[weakIdx] = genre;
            rv.genreShifted = true;
            company.flags.acGenreChased[genre] = true;
            // The header is translated when shown (code_after.js); the genre
            // goes in under the game's own name for it.
            var genreShown = genre;
            try { var gObj = GameGenre.getAll().filter(function (g) { return g.id === genre; })[0]; if (gObj && gObj.name) genreShown = gObj.name; } catch (eG) {}
            var genreBest = _playerBestInGenre(company, genre);
            _pushRivalNews(new Notification({
                header: rv.name + " pivots to " + genreShown,
                text:   (genreBest
                    ? "After {0} straight years of {1} leading the {2} charts with games like {3}, {4} is restructuring its teams around the genre. Its {5} line is being wound down as the studio chases the market leader."
                    : "After {0} straight years of {1} leading the {2} charts, {4} is restructuring its teams around the genre. Its {5} line is being wound down as the studio chases the market leader."
                ).localize().format(GENRE_CHASE_YEARS, company.name || "your studio".localize(), String(genre).localize("game genre"), genreBest, rv.name, String(dropped).localize("game genre")),
                type:   "IndustryNews",
                image:  getRivalImageRef(rv)
            }));
        }
    }

    // Back catalog of acquired studios: the weekly income the studio's own
    // legacy catalog paid it, fading linearly to zero over ACQ_CATALOG_WEEKS.
    function _tickAcquisitions(company) {
        var list = company.flags.acAcquisitions;
        if (!list || !list.length) return;
        var week = company.currentWeek || 0;
        for (var i = list.length - 1; i >= 0; i--) {
            var a = list[i];
            var left = 1 - (week - (a.week || 0)) / ACQ_CATALOG_WEEKS;
            if (left <= 0) { list.splice(i, 1); continue; }
            var amount = Math.round((a.weekly || 0) * left);
            if (amount > 0) company.adjustCash(amount, "{0} catalog".localize().format(a.name));
        }
    }

    // ── Rival hits as platform sellers ────────────────────────────
    // Registers a rival release scoring RIVAL_PS_MIN_SCORE or better as a
    // contributor on its platform, in the same list the player's hits use
    // (code_after.js ramps contributors without a gameLog entry over their
    // own `weeks`). Rival contributions on one platform stop at
    // RIVAL_PS_CAP; the player's own cap is separate.
    function _registerRivalPlatformSeller(rival, e) {
        if (!e || e.score < RIVAL_PS_MIN_SCORE) return;
        try {
            var company = GameManager.company;
            if (!company || !company.flags) return;
            var p = findPlatform(e.platform);
            if (!p || !p.id) return;
            if (!company.flags.platformSellerContributors) company.flags.platformSellerContributors = {};
            if (!company.flags.platformSellerBoosts)       company.flags.platformSellerBoosts = {};
            var list = company.flags.platformSellerContributors[p.id];
            if (!list) list = company.flags.platformSellerContributors[p.id] = [];
            var rivalSum = 0;
            for (var i = 0; i < list.length; i++) { if (list[i] && list[i].rival) rivalSum += list[i].target || 0; }
            var target = Math.min(RIVAL_PS_TARGET, RIVAL_PS_CAP - rivalSum);
            if (target < 0.001) return;
            list.push({
                gameId:    "acrival:" + rival.id + ":" + (e.week || 0) + ":" + list.length,
                gameTitle: e.title + " (" + rival.name.split(" ")[0] + ")",
                score:     e.score,
                target:    target,
                delivered: 0,
                rival:     rival.id,
                weeks:     RIVAL_PS_WEEKS
            });
            if (window.ACM && ACM.armPlatformSellerRamp) ACM.armPlatformSellerRamp();
        } catch (ePs) {}
    }

    // A multiplayer studio's hit (multiplayer.js, on a release that arrives
    // live) lifts each of its platforms the same way an AI hit does: 1 %
    // ramped over RIVAL_PS_WEEKS, inside the same RIVAL_PS_CAP that all other
    // studios share. One entry per game and platform; platforms this save
    // does not have are skipped.
    function registerPeerPlatformSeller(peerId, peerName, game) {
        if (!game || !(game.score >= RIVAL_PS_MIN_SCORE) || !game.platforms) return;
        try {
            var company = GameManager.company;
            if (!company || !company.flags) return;
            if (!company.flags.platformSellerContributors) company.flags.platformSellerContributors = {};
            if (!company.flags.platformSellerBoosts)       company.flags.platformSellerBoosts = {};
            var added = false;
            for (var k = 0; k < game.platforms.length; k++) {
                var p = findPlatform(game.platforms[k]);
                if (!p || !p.id) continue;
                var list = company.flags.platformSellerContributors[p.id];
                if (!list) list = company.flags.platformSellerContributors[p.id] = [];
                var gid = "acpeer:" + peerId + ":" + game.id, sum = 0, dup = false;
                for (var i = 0; i < list.length; i++) {
                    if (!list[i]) continue;
                    if (list[i].gameId === gid) dup = true;
                    if (list[i].rival) sum += list[i].target || 0;
                }
                var target = Math.min(RIVAL_PS_TARGET, RIVAL_PS_CAP - sum);
                if (dup || target < 0.001) continue;
                list.push({ gameId: gid, gameTitle: game.title + " (" + peerName + ")", score: game.score,
                            target: target, delivered: 0, rival: "peer:" + peerId, weeks: RIVAL_PS_WEEKS });
                added = true;
            }
            if (added && window.ACM && ACM.armPlatformSellerRamp) ACM.armPlatformSellerRamp();
        } catch (e) {}
    }
    window.ACM = window.ACM || {};
    ACM.registerPeerPlatformSeller = registerPeerPlatformSeller;

    // ── Head-to-head launches ─────────────────────────────────────
    function _playerGenreId(game) {
        return (game && game.genre) ? (game.genre.id || game.genre) : null;
    }
    function _playerScore(game) {
        var s = 0;
        try { if (window.ACM && ACM.getAverageGameScore) s = ACM.getAverageGameScore(game); } catch (e) {}
        if (!(s > 0)) s = (typeof game.score === "number") ? game.score : 0;
        return s;
    }
    // Resolves one head-to-head between the player's `game` and the rival's
    // entry `e`. Both are marked so neither takes part again. The winner
    // keeps everything; the loser gives up a share of that release's sales
    // and fan gain, scaled by the winner's fan base against the loser's.
    // A shared studio's release meets each player's games in that player's
    // own game, so the mark that it has had its head-to-head is the
    // player's (company flags), not the studio's.
    function h2hDone(company, rival, e) {
        if (_share) {
            var m = company && company.flags && company.flags.acRvH2H;
            return !!(m && m[rival.id + "|" + e.title]);
        }
        return !!e.h2h;
    }
    function markH2h(company, rival, e) {
        if (_share) {
            if (!company.flags.acRvH2H) company.flags.acRvH2H = {};
            company.flags.acRvH2H[rival.id + "|" + e.title] = 1;
            return;
        }
        e.h2h = true;
    }
    function _resolveHeadToHead(company, game, rival, e) {
        var pScore = _playerScore(game), rScore = e.score || 0;
        if (!game.flags) game.flags = {};
        markH2h(company, rival, e);
        game.flags.acHeadToHead = { rival: rival.name, title: e.title, pct: 0, won: null };
        if (Math.abs(pScore - rScore) < 0.05) return;
        var playerWins = pScore > rScore;
        if ((playerWins ? pScore : rScore) < H2H_MIN_SCORE) return;
        var pfans = company.fans || 0, rfans = rival.fans || 0;
        var ratio = playerWins ? pfans / Math.max(1, rfans) : rfans / Math.max(1, pfans);
        var pct = H2H_BASE * Math.max(H2H_SCALE_MIN, Math.min(H2H_SCALE_MAX, ratio));
        game.flags.acHeadToHead.pct = pct;
        game.flags.acHeadToHead.won = playerWins;
        var pctStr = Math.round(pct * 100) + "%";
        if (playerWins) {
            var fansLost = Math.max(0, Math.floor((e.fansGained || 0) * pct));
            var revLost  = Math.max(0, Math.floor((e.revenueGained || 0) * pct));
            if (!rivalAct("h2h", rival, { t: e.title, f: fansLost, v: revLost })) applyH2hLoss(rival, e, fansLost, revLost);
            company.notifications.push(new Notification({
                header: "Head-to-head: " + game.title + " wins",
                text:   "\u201c{0}\u201d launched in the same window as {1}\u2019s \u201c{2}\u201d, and reviewers preferred your {3} game. Part of their audience came over: {1} loses {4}% of that release\u2019s sales and fans.".localize().format(game.title, rival.name, e.title, String(e.genre).localize("game genre"), Math.round(pct * 100)),
                type:   "SalesReports",
                image:  getRivalImageRef(rival)
            }));
        } else {
            if (typeof game.totalSalesCash === "number")  game.totalSalesCash  = Math.floor(game.totalSalesCash * (1 - pct));
            if (typeof game.fansChangeTarget === "number") game.fansChangeTarget = Math.floor(game.fansChangeTarget * (1 - pct));
            company.notifications.push(new Notification({
                header: "Head-to-head: " + rival.name + " wins",
                text:   "{0}\u2019s \u201c{1}\u201d launched in the same window as \u201c{2}\u201d and won the {3} head-to-head on reviews. Sales and fan projections for your game are down {4}%.".localize().format(rival.name, e.title, game.title, String(e.genre).localize("game genre"), Math.round(pct * 100)),
                type:   "SalesReports",
                image:  getRivalImageRef(rival)
            }));
        }
    }
    // Rival release: the best-scoring player game of the same genre released
    // within the window and not yet matched. gameLog is oldest-first, so the
    // walk from the end stops at the first game outside the window.
    function applyH2hLoss(rival, e, fansLost, revLost) {
        rival.fans    = Math.max(0, (rival.fans || 0) - fansLost);
        rival.revenue = (rival.revenue || 0) - revLost;
        if (e) {
            e.fansGained    = (e.fansGained || 0) - fansLost;
            e.revenueGained = (e.revenueGained || 0) - revLost;
        }
    }
    function _headToHeadFromRival(rival, e) {
        try {
            var company = GameManager.company;
            if (!company || !company.gameLog || !e || h2hDone(company, rival, e)) return;
            var week = company.currentWeek || 0;
            var best = null;
            for (var i = company.gameLog.length - 1; i >= 0; i--) {
                var g = company.gameLog[i];
                if (!g || typeof g.releaseWeek !== "number") continue;
                if (week - g.releaseWeek > H2H_WINDOW) break;
                if (week < g.releaseWeek || !g.flags || g.flags.isExtensionPack || g.flags.acHeadToHead) continue;
                if (_playerGenreId(g) !== e.genre) continue;
                if (!best || _playerScore(g) > _playerScore(best)) best = g;
            }
            if (best) _resolveHeadToHead(company, best, rival, e);
        } catch (eH) {}
    }
    // Player release: the best-scoring rival entry of the same genre
    // released within the window. Fires after vanilla has set the game's
    // score, reviews and sales targets (afterReleaseGame).
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (ev) {
        if (!rivalsEnabled()) return;
        try {
            var game = ev && ev.game, company = ev && ev.company;
            if (!game || !company || !game.flags || game.flags.isExtensionPack || game.flags.acHeadToHead) return;
            var genre = _playerGenreId(game);
            if (!genre) return;
            var week = company.currentWeek || 0;
            var year = getYear();
            var bestR = null, bestE = null;
            for (var i = 0; i < rivals.length; i++) {
                var r = rivals[i];
                if (!r.isActive(year)) continue;
                for (var j = 0; j < r.gameLog.length; j++) {
                    var e = r.gameLog[j];
                    if (!e) continue;
                    // Newest-first log: everything past the window is older.
                    if (e.week != null && week - e.week > H2H_WINDOW) break;
                    if (h2hDone(company, r, e) || e.week == null || e.genre !== genre) continue;
                    if (week < e.week) continue;
                    if (!bestE || e.score > bestE.score) { bestE = e; bestR = r; }
                }
            }
            if (bestE) _resolveHeadToHead(company, game, bestR, bestE);
        } catch (eH) {}
    });

    // ── Shared studios: the ledger and the yearly comparison ──────
    // A ledger entry: { e: the New Year it takes effect, a: the week it was
    // made, s: a counter, k: the kind, r: the studio id, ...data }. Every
    // game in the room applies the entries for a New Year from its own
    // ledger and the other studios' (snapshot key rl) in the order week,
    // studio id, counter. The kinds: fans (x m), score (next release + d),
    // cash (+ v), h2h (a head-to-head loss: fans f, cash v, entry t) and buy
    // (an offer of p for the studio; the first one wins it).
    // A roster packed larger than RV_MAX_CHARS goes out as its hash only
    // (the relay takes messages up to 128K characters; a 41-year roster
    // packs to about 22K).
    var RV_MAX_CHARS = 60000, LEDGER_MAX = 200;
    var _rvOut = null, _rvDriftNoted = false;

    function myStudioId(co) {
        try {
            var s = co.flags.acRvShare, m = co.flags.acMp;
            if (m && m.id && s && s.sid !== m.id) s.sid = m.id;
            return (m && m.id) || (s && s.sid) || "";
        } catch (e) { return ""; }
    }
    // The New Year an action takes effect at: the next one, or the one after
    // in a year's last week. That week this game sends its roster for the
    // next New Year (rv), and a game that has it may already be past it.
    function actionYear(week) {
        var y = Math.floor(week / 48);
        return week % 48 === 47 ? y + 2 : y + 1;
    }
    function ledgerOf(co) {
        if (!co.flags.acRvLedger) co.flags.acRvLedger = [];
        return co.flags.acRvLedger;
    }
    function pruneLedger(co) {
        var L = ledgerOf(co), y = Math.floor(simWeek() / 48);
        for (var i = L.length - 1; i >= 0; i--) if (!L[i] || L[i].e < y - 1) L.splice(i, 1);
        if (L.length > LEDGER_MAX) L.splice(0, L.length - LEDGER_MAX);
        return L;
    }
    // Records what the player did to a shared studio. False when the
    // studios are not shared: the caller then changes the studio at once.
    function rivalAct(kind, rival, data) {
        if (!rival || !refreshShare()) return false;
        var co = GameManager.company;
        var w = Math.floor(co.currentWeek || 0);
        var x = { e: actionYear(w), a: w, s: (co.flags.acRvSeq = (co.flags.acRvSeq || 0) + 1), k: kind, r: rival.id };
        for (var k in data) if (data.hasOwnProperty(k)) x[k] = data[k];
        pruneLedger(co).push(x);
        try { if (ACM.mp && ACM.mp.sendState) ACM.mp.sendState(); } catch (eS) {}
        return true;
    }
    // Money a player pays a shared studio (engine licence fees and
    // royalties): one entry per studio and New Year.
    function rivalCredit(rivalId, amount) {
        if (!refreshShare() || !(amount > 0)) return false;
        var co = GameManager.company, w = Math.floor(co.currentWeek || 0), E = actionYear(w), L = pruneLedger(co);
        for (var i = 0; i < L.length; i++) {
            if (L[i] && L[i].k === "cash" && L[i].r === rivalId && L[i].e === E) { L[i].v = (L[i].v || 0) + amount; return true; }
        }
        L.push({ e: E, a: w, s: (co.flags.acRvSeq = (co.flags.acRvSeq || 0) + 1), k: "cash", r: rivalId, v: amount });
        return true;
    }
    function sharingPeers() {
        var out = [];
        try {
            if (!_share || !ACM.mp || !ACM.mp.getPeers) return out;
            ACM.mp.getPeers().forEach(function (p) {
                var s = p.state || {};
                if (s.ais && String(s.ais) === _share.seed) out.push(p);
            });
        } catch (e) {}
        return out;
    }
    function rosterBlock() {
        return { rivals: rivals.map(function (r) { return r.save(); }), usedTitles: _usedRivalTitles, share: _shState };
    }
    function rosterOut(y) {
        var text = canonJson(rosterBlock()), z = "";
        try { z = (window.ACM && ACM.packText && ACM.packText(text)) || ""; } catch (e) { z = ""; }
        if (z.length > RV_MAX_CHARS) z = "";
        return { y: y, h: textHash(text), z: z };
    }
    // This game's roster for the coming New Year. Built when the year's last
    // week has been processed (the weekly sweep), or here after a load in
    // that week; never inside proceedOneWeek, where the studios may not have
    // had their last week yet.
    function currentRv() {
        if (!_share) return null;
        if (_procWeek === null) {
            var w = simWeek();
            if (w % 48 === 47 && (!_rvOut || _rvOut.y !== (w + 1) / 48)) _rvOut = rosterOut((w + 1) / 48);
        }
        return _rvOut;
    }

    // At New Year: the roster of the reference (the lowest studio id among
    // this game and the sharing studios that sent the same year) replaces
    // this game's when the two differ.
    function adoptReference(co, E, me, peers) {
        var cands = [];
        peers.forEach(function (p) {
            var rv = p.state.air;
            if (rv && rv.y === E && rv.h) cands.push({ id: String(p.id), rv: rv });
        });
        if (!cands.length) return;
        var mine = (_rvOut && _rvOut.y === E) ? _rvOut : rosterOut(E);
        cands.push({ id: me, rv: mine, self: true });
        cands.sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; });
        var ref = cands[0];
        if (ref.self || ref.rv.h === mine.h) return;
        var d = ref.rv.z ? (ACM.unpackJSON ? ACM.unpackJSON(ref.rv.z) : null) : null;
        var before = rosterBlock();
        if (!d || !d.rivals || !d.rivals.length) { noteDrift(E, ref.id, before, null); return; }
        var list = [];
        for (var i = 0; i < d.rivals.length; i++) { var r = Rival.load(d.rivals[i]); if (r) list.push(r); }
        if (!list.length) return;
        noteDrift(E, ref.id, before, d);
        rivals = list;
        restoreUsedRivalTitles(d.usedTitles);
        _shState = d.share && typeof d.share === "object" ? d.share : { gen: null, crash: false };
        _rvOut = rosterOut(E);
    }
    // Once a session, what differed (studio ids and field names only) goes
    // to the local log and, with the player's consent, the statistics.
    function noteDrift(E, refId, before, after) {
        if (_rvDriftNoted) return;
        _rvDriftNoted = true;
        var parts = [];
        try {
            if (!after) parts.push("reference sent its hash only");
            else {
                var mine = {};
                before.rivals.forEach(function (r) { mine[r.id] = r; });
                after.rivals.forEach(function (r) {
                    var m = mine[r.id];
                    if (!m) { parts.push(r.id + ": missing here"); return; }
                    var keys = Object.keys(r).filter(function (k) { return canonJson(r[k]) !== canonJson(m[k]); });
                    if (keys.length) parts.push(r.id + ": " + keys.join(","));
                    delete mine[r.id];
                });
                for (var k in mine) if (mine.hasOwnProperty(k)) parts.push(k + ": not in the reference");
                if (canonJson(before.share) !== canonJson(after.share)) parts.push("share");
                if (canonJson(before.usedTitles) !== canonJson(after.usedTitles)) parts.push("usedTitles");
            }
        } catch (e) {}
        var text = "Year " + E + ", took the roster of " + refId + ". " + (parts.join("; ") || "no field differed");
        try { if (ACM.logDebug) ACM.logDebug("Shared AI studios", text); } catch (e1) {}
        try { if (ACM.shareError) ACM.shareError({ date: new Date().toISOString(), msg: "Shared AI studios differed", location: "rivals.js shared studios", stack: text }); } catch (e2) {}
    }

    function applyLedger(co, E, me, peers) {
        var all = [];
        ledgerOf(co).forEach(function (x) { if (x && x.e === E) all.push({ x: x, sid: me, mine: true }); });
        peers.forEach(function (p) {
            (p.state.ail || []).forEach(function (x) { if (x && x.e === E && x.k && x.r) all.push({ x: x, sid: String(p.id), name: p.name || "" }); });
        });
        all.sort(function (a, b) {
            return ((a.x.a || 0) - (b.x.a || 0)) || (a.sid < b.sid ? -1 : a.sid > b.sid ? 1 : 0) || ((a.x.s || 0) - (b.x.s || 0));
        });
        for (var i = 0; i < all.length; i++) { try { applyAction(co, all[i]); } catch (eA) {} }
        _lastApplied = { e: E, n: all.length, kinds: all.map(function (it) { return it.x.k + ":" + it.x.r; }).join(",") };
    }
    var _lastApplied = null;
    function applyAction(co, it) {
        var x = it.x, r = rivalById(x.r);
        if (!r) return;
        if (x.k === "buy") { applyBuy(co, it, r); return; }
        if (r.bankrupt) return;
        if (x.k === "fans") r.fans = Math.floor((r.fans || 0) * (+x.m || 1));
        else if (x.k === "score") r.nextScoreBonus = (r.nextScoreBonus || 0) + (+x.d || 0);
        else if (x.k === "cash") r.revenue = (r.revenue || 0) + (+x.v || 0);
        else if (x.k === "h2h") {
            var e = null;
            for (var i = 0; i < r.gameLog.length; i++) { if (r.gameLog[i] && r.gameLog[i].title === x.t) { e = r.gameLog[i]; break; } }
            applyH2hLoss(r, e, Math.max(0, +x.f || 0), Math.max(0, +x.v || 0));
        }
    }
    // The first offer for a studio wins it. A later offer, or one for a
    // studio that closed before New Year, gets its money back.
    function applyBuy(co, it, r) {
        if (r.acquired || r.bankrupt) {
            if (it.mine) {
                var price = +it.x.p || 0;
                if (price > 0) co.adjustCash(price, "Acquisition of {0}".localize().format(r.name));
                var buyer = r.acquired ? studioNameOf(co, r.acquiredBy) : "";
                var n = new Notification({
                    header: buyer ? buyer + " acquires " + r.name : "Acquisition of " + r.name,
                    text:   (buyer ? "{0} made the first offer for {1} and gets the studio. Your offer of ${2} has been paid back.".localize().format(buyer, r.name, fmtFans(price))
                                   : "{0} closed before the deal went through. Your offer of ${1} has been paid back.".localize().format(r.name, fmtFans(price))),
                    type:   "Default",
                    image:  getRivalImageRef(r)
                });
                n._acDescApplied = true;
                co.notifications.push(n);
            }
            return;
        }
        r.acquired = true;
        r.bankrupt = true;
        r.windDown = false;
        r.acquiredBy = it.sid;
        if (it.mine) grantAcquisition(co, r, +it.x.p || 0);
        else {
            _pushRivalNews(new Notification({
                header: (it.name || "Another studio") + " acquires " + r.name,
                text:   (it.name ? "{0} has completed the acquisition of {1}. The studio's catalog and teams join {0}, and {1} closes for good.".localize().format(it.name, r.name)
                                 : "Another studio has completed the acquisition of {0}. The studio's catalog and teams join the buyer, and {0} closes for good.".localize().format(r.name)),
                type:   "IndustryNews",
                image:  getRivalImageRef(r)
            }));
        }
        r.revenue = 0;
        r.afterglowWeeks = 0;
        r.loanDebt = 0;
        r.loanWeekly = 0;
    }
    function studioNameOf(co, sid) {
        if (!sid) return "";
        if (sid === myStudioId(co)) return co.name || "";
        try {
            var ps = ACM.mp.getPeers();
            for (var i = 0; i < ps.length; i++) if (String(ps[i].id) === String(sid)) return ps[i].name || "";
        } catch (e) {}
        return "";
    }
    // An offer for the studio that has not reached its New Year yet:
    // { mine: true } for this game's own, { name } for another studio's.
    function pendingBuy(co, rivalId) {
        if (!refreshShare()) return null;
        var done = co.flags.acRvApplied || 0, i;
        var L = co.flags.acRvLedger || [];
        for (i = 0; i < L.length; i++) if (L[i] && L[i].k === "buy" && L[i].r === rivalId && L[i].e > done) return { mine: true };
        var ps = sharingPeers();
        for (i = 0; i < ps.length; i++) {
            var rl = ps[i].state.ail || [];
            for (var j = 0; j < rl.length; j++) if (rl[j] && rl[j].k === "buy" && rl[j].r === rivalId && rl[j].e > done) return { name: ps[i].name || "" };
        }
        return null;
    }

    function sharedNewYear(co, E, week) {
        var me = myStudioId(co), peers = sharingPeers();
        adoptReference(co, E, me, peers);
        applyLedger(co, E, me, peers);
        _shState.gen = Math.max(typeof _shState.gen === "number" ? _shState.gen : 0, topTechAt(week, co));
        co.flags.acRvApplied = E;
    }
    // Industry events by their dates, the same week in every game: the
    // holiday season from its first week (events.js), the 1983 crash a week
    // after the date its consequences event checks for.
    function sharedDates(co, week, year) {
        try {
            var hw = (window.ACM && ACM.holidayWindows) || [];
            for (var i = 0; i < hw.length; i++) {
                if (General.getWeekFromDateString(hw[i].s) !== week) continue;
                for (var j = 0; j < rivals.length; j++) if (rivals[j].isActive(year)) rivals[j].pendingHolidayBonus = true;
            }
        } catch (eH) {}
        try {
            if (!_shState.crash && week >= General.getWeekFromDateString("1/10/1") + 1) {
                _shState.crash = true;
                applyCrashDamage(true);
            }
        } catch (eC) {}
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        if (!rivalsEnabled()) return;
        refreshShare();
        _rosterVer++;
        var w = simWeek();
        try {
            if (_share) {
                var _co0 = GameManager.company;
                if (w > 0 && w % 48 === 0 && (_co0.flags.acRvApplied || 0) < w / 48) sharedNewYear(_co0, w / 48, w);
            }
        } catch (eNY) {}
        try {
            var year  = getYear();
            var pfans = 0; try { pfans = GameManager.company.fans || 0; } catch(e2) {}
            if (_share) sharedDates(GameManager.company, w, year);

            // G3 booth deduction: month 6, week 2, year > 7
            var _date = null;
            try { _date = _share ? GameManager.company.getDate(w) : GameManager.company.getCurrentDate(); } catch(e2) {}
            if (_date && _date.month === 6 && _date.week === 2 && year > 7) {
                for (var _ri = 0; _ri < rivals.length; _ri++) {
                    if (rivals[_ri].isActive(year)) {
                        var _boothCost = getG3BoothCost(year, rivals[_ri].revenue);
                        if (_boothCost > 0) {
                            rivals[_ri].revenue -= _boothCost;
                            // Only a studio that actually exhibits gets the
                            // showcase reach on its next release. Guarded by
                            // lastG3Year so a rival cannot collect twice in
                            // the same expo year.
                            if (year > rivals[_ri].lastG3Year) {
                                rivals[_ri].lastG3Year = year;
                                rivals[_ri].pendingG3Bonus = true;
                            }
                        }
                    }
                }
            }

            // Once per displayed year: fan history samples for the Rival
            // Fans chart and the player's genre-lead streaks. The turn is
            // read from a company flag so a loaded save continues where it
            // left off. Acquired studios' catalogs pay out weekly.
            var _co = GameManager.company;
            if (_co && _co.flags) {
                if (_co.flags.acRivalYear == null) _co.flags.acRivalYear = year;
                if (year !== _co.flags.acRivalYear) {
                    var _prevYear = _co.flags.acRivalYear;
                    _co.flags.acRivalYear = year;
                    _yearRollover(_co, _prevYear, year, pfans);
                }
                _tickAcquisitions(_co);
            }

            for (var i = 0; i < rivals.length; i++) {
                if (!rivals[i].isActive(year)) continue;
                rngScope("t|" + rivals[i].id + "|" + w);

                // ── Seed rival history silently (no notification — 50K milestone introduces them) ──
                if (!rivals[i].introFired) {
                    rivals[i].introFired = true;
                    rivals[i].seed(year);
                    // Reset so first-game delay works correctly after seeding
                    rivals[i].weeksSince = 0;
                    // Pre-fire all milestones the rival already passed during seeding
                    // so they don't all flood as notifications in the first week
                    if (!rivals[i].milestoneFired) rivals[i].milestoneFired = {};
                    for (var _mi = 0; _mi < MILESTONES.length; _mi++) {
                        if (rivals[i].fans >= MILESTONES[_mi]) rivals[i].milestoneFired[MILESTONES[_mi]] = true;
                    }
                }

                var e = rivals[i].tick(year);
                if (e) {
                    // The image is a marker resolved to the composite at
                    // display time (see getRivalImageRef), so a queued or
                    // active notification in the save carries a few bytes
                    // instead of a ~40 KB data-URL.
                    var _logo = getRivalImageRef(rivals[i]);
                    if (e.score >= 9.0) {
                        var _topicStr = e.topic ? topicLabel(e.topic) + "/" : "";
                        _pushRivalNews(new Notification({
                            header: rivals[i].name + " scores big",
                            text: "\u201c{0}\u201d, their {1} title for {2}, has received widespread critical acclaim. Reviewers are calling it one of the best releases of the year. {3}/10.".localize().format(e.title, _topicStr + String(e.genre).localize("game genre"), e.platform, ACM.dec(e.score.toFixed(1))),
                            image: _logo
                        }));
                    }
                    _registerRivalPlatformSeller(rivals[i], e);
                    _headToHeadFromRival(rivals[i], e);
                    if (e.madeWith) { try { ACM.engineLicences.onRivalRelease(rivals[i], e); } catch (eLic) {} }
                }
                // Check fan milestones (only during live ticks, not seeding)
                var r = rivals[i];
                if (!r.milestoneFired) r.milestoneFired = {};
                for (var m = 0; m < MILESTONES.length; m++) {
                    var ms = MILESTONES[m];
                    if (r.fans >= ms && !r.milestoneFired[ms]) {
                        r.milestoneFired[ms] = true;
                        var lbl = MILESTONE_LABEL[ms] || fmtFans(ms), hLbl = lbl;
                        // The header is translated when shown; the count goes in
                        // in the game's own short form ("50 tys.", "50 тыс.").
                        try { hLbl = String(UI.getShortNumberString(ms)); } catch (eL) {}
                        // So does the text where it is translated.
                        try { if (".".localize("decimal separator") !== ".") lbl = hLbl; } catch (eL2) {}
                        _pushRivalNews(new Notification({
                            header: r.name + " hits " + hLbl + " fans",
                            text: (ms >= 1000000 ? "{0} has grown to {1} fans, establishing themselves as a dominant force in the industry." :
                                   ms >= 500000  ? "{0} has grown to {1} fans, establishing themselves as a major player in the market." :
                                   ms >= 100000  ? "{0} has grown to {1} fans, establishing themselves as a serious competitor to watch." :
                                                   "{0} has grown to {1} fans, establishing themselves as a notable name in the industry.").localize().format(r.name, lbl),
                            image: getRivalImageRef(r)
                        }));
                    }
                }

                // ── Trash-talk event (strong form, rival fans > player; waits in the TRASH_* constants) ────
                var _rt = rivals[i];
                // An event already shown but not yet answered (it can wait in
                // the sidebar indefinitely) blocks a new one, so the shared
                // target id cannot be overwritten mid-decision. The stamp
                // guards against a lock that outlives its notification: if
                // the decision is somehow lost, the block expires after two
                // in-game years instead of silencing trash-talk forever.
                var _ttActive = GameManager.company.flags._rivalTrashTalkActive;
                if (_ttActive && (year - (GameManager.company.flags._rivalTrashTalkActiveYear || 0)) >= 2) {
                    GameManager.company.flags._rivalTrashTalkActive = false;
                    _ttActive = false;
                }
                // Each player's own roll (Math.random, never the shared stream).
                if (_rt.fans > pfans && !_rt.bankrupt && _rt.formTier(year) === "strong" &&
                    !GameManager.company.flags._rivalTrashTalkPending && !_ttActive &&
                    year >= TRASH_FIRST_YEAR &&
                    (!trashYear(_rt) || year - trashYear(_rt) >= TRASH_RIVAL_YEARS) &&
                    year - lastTrashTalkAnyYear() >= TRASH_GLOBAL_YEARS &&
                    Math.random() < ACM.luck.bad(TRASH_WEEKLY_CHANCE, GameManager.company)) {
                    setTrashYear(_rt, year);
                    GameManager.company.flags._rivalTrashTalkId      = _rt.id;
                    GameManager.company.flags._rivalTrashTalkPending  = true;
                }

                // ── Talent poaching event (strong form, fans > 100K, player recent hit in rival genre) ─
                // Not for shared studios: it reads one player's latest game.
                var _rp = rivals[i];
                if (!_share && _rp.fans > 100000 && !_rp.bankrupt && year - (_rp.lastPoachYear || 0) >= 4 &&
                    Math.random() < 0.04 && _rp.formTier(year) === "strong") {
                    var _glog = GameManager.company.gameLog;
                    var _last = _glog && _glog.length ? _glog[_glog.length - 1] : null; // last index = newest (GDT gameLog is appended, oldest-first)
                    var _lastGenre = _last && _last.genre ? (_last.genre.id || _last.genre) : null;
                    if (_last && _last.score >= 8 && _lastGenre &&
                        _rp.genres.indexOf(_lastGenre) !== -1) {
                        _rp.lastPoachYear   = year;
                        _rp.nextScoreBonus  = (_rp.nextScoreBonus || 0) + 0.4;
                        // The new designer also stays: a lasting gain in talent.
                        _rp.ensureTalent(year);
                        _rp.talent = Math.min(1, _rp.talent + 0.02);
                        var _devNames = ["Alex Mercer","Elena Voss","Marcus Stone","Yuki Tanaka",
                                         "Claire Dubois","Victor Chen","Sofia Martinez","Priya Sharma"];
                        var _dev = _devNames[Math.floor(Math.random() * _devNames.length)];
                        _pushRivalNews(new Notification({
                            header: "Industry Talent Move",
                            text:   (_rp.genres[0]
                                ? "{0} has reportedly signed {1}, a veteran {2} designer, following critical buzz in that space. Analysts expect their next release to benefit."
                                : "{0} has reportedly signed {1}, a veteran game designer, following critical buzz in that space. Analysts expect their next release to benefit."
                            ).localize().format(_rp.name, _dev, _rp.genres[0] ? String(_rp.genres[0]).localize("game genre") : ""),
                            type:   "IndustryNews"
                        }));
                    }
                }

                // ── Wind-down check ───────────────────────────────────────
                // A studio whose team has fallen well behind the industry
                // standard (FORM_WIND_GAP; until 2026-10-12 the scheduled
                // decline arc) and whose fanbase has collapsed below 40% of
                // its all-time peak can choose to exit the market. Yearly
                // probability 10%, rolled weekly (was 15%; lowered 2026-07-27
                // together with the collapse floor below so total late-game
                // mortality stays moderate). This is the main late-game exit
                // path: large studios rarely go broke outright (their per-game
                // income exceeds costs at scale), but a fading studio winding
                // down mirrors how real publishers leave the industry.
                var _r = rivals[i];
                rngScope("w|" + _r.id + "|" + w);
                if ((_r.peakFans || 0) > 20000 && _r.fans < _r.peakFans * 0.40 && rand() < 0.10 / 48 &&
                    _r.farBehind(year)) {
                    _r.bankrupt = true;
                    _r.windDown = true;
                    _pushRivalNews(new Notification({
                        header: _r.name + " winds down operations",
                        text:   "After years of declining sales, {0} has announced it is closing its doors. Remaining projects are cancelled and the studio's catalog has been sold off. Industry veterans remember when their releases topped the charts.".localize().format(_r.name),
                        type:   "IndustryNews"
                    }));
                }

                // ── Sudden collapse floor ─────────────────────────────────
                // Minimum shutdown risk of 0.12% per year so no studio is ever
                // entirely safe, regardless of arc or finances. Onset years are
                // staggered per studio so the risk phases in across the
                // timeline instead of switching on industry-wide. The rate is
                // deliberately low: future player-driven sabotage features are
                // expected to add mortality on top of this baseline. Exits like
                // a wind-down (widget status "Closed").
                var COLLAPSE_ONSET = { pinnacle: 10, aurora: 16, velocisoft: 18, starfall: 19, neonbyte: 21, apex: 22 };
                var _onset = Math.max(COLLAPSE_ONSET[_r.id] || 20, (_r.activeFrom || 0) + ENTRY_COLLAPSE_YEARS);
                if (!_r.bankrupt && year >= _onset &&
                    rand() < 0.0012 / 48) {
                    _r.bankrupt = true;
                    _r.windDown = true;
                    _pushRivalNews(new Notification({
                        header: _r.name + " abruptly shuts down",
                        text:   "In a surprise announcement, {0} has ceased operations with immediate effect. Reports point to internal turmoil and the sudden departure of key staff. All ongoing projects are cancelled and the studio's assets are being sold off.".localize().format(_r.name),
                        type:   "IndustryNews"
                    }));
                }

                // ── Bankruptcy check ──────────────────────────────────────
                // Debt limit scales with studio size: -200K is existential for
                // a small studio but pocket change next to a 5M AAA budget.
                // 30+ consecutive weeks below the limit, and at least 3 years
                // active so new studios aren't killed before they start.
                // The first time a studio hits the limit it is restructured
                // instead: debts written off, fans and release pace reduced.
                // The second time is terminal.
                if (!_r.bankrupt) {
                    var _debtLimit = -Math.max(200000, 0.5 * (SIZE_DEV_COST[_r.getGameSize(year)] || 25000));
                    if (_r.revenue < _debtLimit) {
                        _r.bankruptWeeks = (_r.bankruptWeeks || 0) + 1;
                        if (_r.bankruptWeeks >= 30 && year >= _r.activeFrom + 3) {
                            if (!_r.restructured) {
                                _r.restructured = 1;
                                _r.revenue = 100000;
                                _r.fans = Math.floor(_r.fans * 0.70);
                                _r.bankruptWeeks = 0;
                                _r.loanDebt = 0;
                                _r.loanWeekly = 0;
                                var _cw = 0;
                                try { _cw = _share ? w : (GameManager.company.currentWeek || 0); } catch(eC) {}
                                _r.restructureUntil = _cw + 96;
                                _pushRivalNews(new Notification({
                                    header: _r.name + " restructures under new ownership",
                                    text:   "{0} has been rescued from the brink of bankruptcy by outside investors. Debts have been written off and staff numbers reduced as the studio restructures. Analysts expect a slower release schedule while the new owners steady the ship.".localize().format(_r.name),
                                    type:   "IndustryNews"
                                }));
                            } else {
                                _r.bankrupt = true;
                                _pushRivalNews(new Notification({
                                    header: _r.name + " files for bankruptcy",
                                    text:   "{0} has filed for bankruptcy after a sustained period of financial losses. The studio's games will no longer appear in stores. Another name disappears from the industry.".localize().format(_r.name),
                                    type:   "IndustryNews"
                                }));
                            }
                        }
                    } else if (_r.revenue >= 0) {
                        // Only reset the bankruptcy counter on TRUE recovery
                        // (revenue back in the black). Previously this reset on
                        // any revenue above the limit, which let a rival
                        // oscillating around it perpetually skip bankruptcy.
                        _r.bankruptWeeks = 0;
                    }
                }
            }
            rngScope(null);
            updateWidget();
            // A shared roster goes out once the year's last week is done.
            if (_share && w % 48 === 47) {
                _rvOut = rosterOut((w + 1) / 48);
                try { if (ACM.mp && ACM.mp.sendStateNow) ACM.mp.sendStateNow(); } catch (eSend) {}
            }
        } catch(e) {} finally { rngScope(null); _rosterVer++; }
    });

    // ── Save / Load ───────────────────────────────────────────────
    // The block is written packed (code_before.js, "Packed save data"): late in
    // a long game it was nearly half of a save. A block that does not come
    // back the same when unpacked is written plain, as before 6.5.0, and a
    // packed block that cannot be read on load is kept as it is.
    var _unreadableRivals = null;
    GDT.on(GDT.eventKeys.saves.saving, function (e) {
        if (!e || !e.data) return;
        // Written even while the switch is off: e.data is a fresh object per
        // save, so skipping it would drop the rival block. The roster is
        // frozen while off, so this preserves it as it stood.
        var block = {
            rivals: rivals.map(function (r) { return r.save(); }),
            usedTitles: _usedRivalTitles,
            share: _shState
        };
        var z = null;
        try { if (window.ACM && ACM.packText) z = ACM.packText(JSON.stringify(block)); } catch (eZ) { z = null; }
        if (z) e.data.allconsoles2026_rivals_z = z;
        else e.data.allconsoles2026_rivals = block;
        if (_unreadableRivals) e.data.allconsoles2026_rivals_unreadable = _unreadableRivals;
    });
    // Default seeding for a save without rivals data waits for saves.loaded:
    // vanilla fires saves.loading BEFORE GameManager.company is replaced, so
    // getYear() and the prologue offset read at that point belong to the
    // previous company (wrong year and weeks off by 48 when switching between
    // a prologue and a pre-5.0.0 save in one session).
    var _rivalsNeedDefault = false;
    GDT.on(GDT.eventKeys.saves.loading, function (e) {
        isTagMod(); // detect TAG and apply body.acTagMod class
        _rivalsNeedDefault = false;
        _unreadableRivals = null;
        _share = null;
        _rvOut = null;
        _shState = { gen: null, crash: false };
        // Deserialized regardless of the switch (this event runs before the
        // company is replaced, so the flag cannot be read here yet); an off
        // save keeps its roster frozen in memory until the switch is turned on.
        if (!e || !e.data) return;
        var d = e.data.allconsoles2026_rivals;
        _unreadableRivals = e.data.allconsoles2026_rivals_unreadable || null;
        if (!d && typeof e.data.allconsoles2026_rivals_z === "string") {
            d = window.ACM && ACM.unpackJSON ? ACM.unpackJSON(e.data.allconsoles2026_rivals_z) : undefined;
            if (!d || typeof d !== "object") {
                _unreadableRivals = e.data.allconsoles2026_rivals_z;
                d = null;
                try { if (window.ACM && ACM.reportPackUnreadable) ACM.reportPackUnreadable("rivals", e.data.allconsoles2026_rivals_z); } catch (eR) {}
            }
        }
        if (d && d.rivals && d.rivals.length) {
            rivals = [];
            for (var i = 0; i < d.rivals.length; i++) { var r = Rival.load(d.rivals[i]); if (r) rivals.push(r); }
            restoreUsedRivalTitles(d.usedTitles);
            if (d.share && typeof d.share === "object") _shState = d.share;
        } else {
            rivals = [];
            _rivalsNeedDefault = true;
        }
        updateWidget();
    });
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        refreshShare();
        if (!_rivalsNeedDefault) return;
        _rivalsNeedDefault = false;
        try { createDefault(getYear()); updateWidget(); } catch (e) {}
    });
    // Recovery for an earlier research-theft bug: the steal pool once included
    // Research.ResearchTopicItem (id "New Topic"), the generic topic-research
    // placeholder. Stealing it pushed "New Topic" into researchCompleted and
    // removed it from availableResearch, blocking normal topic research.
    // Normal topic research never adds "New Topic" to researchCompleted, so its
    // presence there is the unambiguous signature of the bug. This restores the
    // placeholder so affected saves can research topics again.
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.researchCompleted) return;
            var hadBug = false;
            for (var i = company.researchCompleted.length - 1; i >= 0; i--) {
                var r = company.researchCompleted[i];
                if (r && r.id === "New Topic") {
                    company.researchCompleted.splice(i, 1);
                    hadBug = true;
                }
            }
            if (hadBug && typeof Research !== "undefined" && Research.ResearchTopicItem && company.availableResearch) {
                var present = false;
                for (var j = 0; j < company.availableResearch.length; j++) {
                    if (company.availableResearch[j] && company.availableResearch[j].id === "New Topic") { present = true; break; }
                }
                if (!present) company.availableResearch.push(Research.ResearchTopicItem);
            }
        } catch (e) {}
    });
    GDT.on(GDT.eventKeys.saves.newGame, function () {
        isTagMod(); // detect TAG and apply body.acTagMod class
        rivals = [];
        _usedRivalTitles = {};
        _unreadableRivals = null;
        _share = null;
        _rvOut = null;
        _rvDriftNoted = false;
        // Populate immediately when Platforms is ready. initCheck only fires
        // once per session (it self-clears), and the sidebar may already exist
        // from a prior game in this session — meaning a fresh new game cannot
        // rely on initCheck to repopulate. The previous "do not call here"
        // approach left rivals empty on every new game after the first.
        // Platforms is checked because at mod-load time it may still be empty;
        // by saves.newGame it has always been ready in practice.
        try {
            if (typeof Platforms !== "undefined" &&
                Platforms.allPlatforms && Platforms.allPlatforms.length) {
                createDefault(getYear());
            }
        } catch (e) {}
        updateWidget();
    });

    // ── G3 Convention: append rival standings to placement notification ─
    // Vanilla formula (General.runConference in codeNw.js):
    //   l = floor(49876 + 47500 × year)   — total attendees (grows yearly)
    //   base = floor(0.005 × l)           — 0.5% base booth visitors
    //   fanFactor = (fans / 500000).clamp(0,1)
    //   boothVisitors = clamp(base + floor(l × fanFactor × 0.7) + floor(l × standF × 0.3), 0, l)
    //   p = boothVisitors / l
    //   b = floor(abs(200 × p - 199))     —  1=best, >100=outside top 100
    // Booth tiers (from Booth constructor, codeNw.js L208):
    //   Large $1.5M → standFactor 1.3 | Medium $500K → 0.5 | Small $80K → 0.3
    //   Rival buys the largest booth whose cost is ≤ 10% of their revenue.
    // ── Trash-talk: player-choice event ───────────────────────────
    var TRASH_QUOTES = {
        quantity:    "They release one game a year and call it art. We ship.",
        quality:     "Quantity over quality has never impressed real gamers.",
        blockbuster: "The market speaks. Our numbers speak louder than their reviews.",
        niche:       "Mass-market fluff. Some of us make games for people who actually think."
    };
    GDT.addEvent({
        id: "allconsoles2026-rivalTrashTalk",
        isRandom: true,
        maxTriggers: 99,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags._rivalTrashTalkPending) return false;
            company.flags._rivalTrashTalkPending = false;
            // Freeze THIS decision's target. The shared _rivalTrashTalkId is
            // written by the weekly sweep, and a decision parked in the
            // sidebar can sit unanswered for weeks: a second event would
            // overwrite the id and complete() then punished whichever rival
            // spoke last. The sweep also refuses to arm a new event while
            // this one is unresolved (see the _rivalTrashTalkActive guard).
            company.flags._rivalTrashTalkActiveId = company.flags._rivalTrashTalkId || "";
            company.flags._rivalTrashTalkActive = true;
            try { company.flags._rivalTrashTalkActiveYear = getYear(); } catch (eY) {}
            return true;
        },
        getNotification: function (company) {
            var rid = company.flags._rivalTrashTalkActiveId || company.flags._rivalTrashTalkId || "";
            var rival = null;
            for (var i = 0; i < rivals.length; i++) { if (rivals[i].id === rid) { rival = rivals[i]; break; } }
            if (!rival) return new Notification({ header: "Industry Buzz", text: "A rival studio made some pointed remarks about the industry. The comment has since been buried by the news cycle.".localize(), buttonText: "OK".localize() });
            var quote = (TRASH_QUOTES[rival.personality] || "The competition is looking a bit shaky these days.").localize();
            var latest = _playerLatestTitle(company);
            return new Notification({
                sourceId:   "allconsoles2026-rivalTrashTalk",
                header:     "{0} takes a shot".localize().format(rival.name),
                image:      getRivalImageRef(rival),
                text:       (latest
                    ? "In a recent interview, executives at {0} had pointed words about your studio and its latest game, {1}:\n\u201c{2}\u201d\n\nThe industry is watching to see how you respond."
                    : "In a recent interview, executives at {0} had pointed words about your studio:\n\u201c{2}\u201d\n\nThe industry is watching to see how you respond."
                ).localize().format(rival.name, latest || "", quote),
                buttonText: "Respond".localize(),
                options:    ["Stay classy".localize(), "Clap back in the press".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company) return;
            if (!company.flags) company.flags = {};
            // Read the target frozen at trigger time, then release the lock
            // so the sweep may arm another event.
            var rid = company.flags._rivalTrashTalkActiveId || company.flags._rivalTrashTalkId || "";
            company.flags._rivalTrashTalkActive = false;
            var rival = null;
            for (var i = 0; i < rivals.length; i++) { if (rivals[i].id === rid) { rival = rivals[i]; break; } }
            if (decision === 1) { // Clap back
                // adjustFans (never a direct fans write): drives the HUD fan
                // ticker and clamps at zero.
                company.adjustFans(-Math.ceil(company.fans * 0.05));
                if (rival && !rivalAct("score", rival, { d: -0.5 })) rival.nextScoreBonus = (rival.nextScoreBonus || 0) - 0.5;
                company.notifications.push(new Notification({
                    header: "Press Fallout",
                    text:   rival ? "Your sharp response has stirred the media. Fans are divided. The rivalry with {0} is now public.".localize().format(rival.name)
                                  : "Your sharp response has stirred the media. Fans are divided.".localize(),
                    type:   "IndustryNews"
                }));
            }
        }
    });

    // ── The studios as opponents ────────────────────────────────────
    // Agent Blowfish's dossier, a studio hiring the player's staff and a
    // studio bidding for one of the player's platform partners. Each is
    // armed in the weekly handler below and shown by its event's trigger,
    // the trash-talk pattern; none runs with the studios off or in a
    // multiplayer save. Event texts are English like the mod's others;
    // the dossier's header and buttons are vanilla's own Agent Blowfish
    // strings, which the game translates.
    var LEAK_ID = "allconsoles2026-rival-leak", POACH_ID = "allconsoles2026-rival-poach", BID_ID = "allconsoles2026-rival-bid";
    // In the style of vanilla's encrypted header lines (no meaning).
    var LEAK_CIPHER_1 = "Uq7wN3rLc0vXbT9 dYk2HfPa+M8sGe4 Zj6RoQ1tWn5i ViC0xEyB7hAl3 Kf9TgDm2Rs8Pu+ Ow4LcNb6Ye1Qz5 Ha7JkVx0MiS3 Gt2==";
    var LEAK_CIPHER_2 = "Nr5tEq8Kv1Lz0Y====";
    var DOSSIER_LOOK = [[8.5, "it plays like a hit"], [7, "it is solid, but nothing more"], [0, "it is in trouble"]];
    // The game size as the dossier writes it; the context keeps the lowercase
    // word apart from the game's own "Small"/"Medium"/"Large" labels.
    function dossierSize(size) { return (size === "aaa" ? "AAA" : String(size)).localize("rival game size"); }

    function liveRivals() {
        return rivals.filter(function (r) { return r && r.introFired && !r.bankrupt && !r.acquired; });
    }
    function largestRival() {
        var top = null;
        liveRivals().forEach(function (r) { if (!top || (r.fans || 0) > (top.fans || 0)) top = r; });
        return top;
    }
    function rivalById(id) {
        for (var i = 0; i < rivals.length; i++) if (rivals[i] && rivals[i].id === id) return rivals[i];
        return null;
    }
    function playerFarAhead(co) {
        var top = largestRival();
        return !!top && (top.fans || 0) > 0 && (co.fans || 0) >= LEAD_RATIO * top.fans;
    }
    function opponentsAllowed(co) { return !!(co && co.flags && !co.flags.acMp && !shareFlag(co) && rivalsEnabled(co)); }
    function idleCharacter(s) {
        var idle = (typeof CharacterState !== "undefined" && CharacterState.Idle) || "Idle";
        return !!s && s.state === idle && !s.currentResearch && !(s.flags && s.flags._acPendingVacation);
    }
    function staffById(co, id) {
        var st = co.staff || [];
        for (var i = 0; i < st.length; i++) if (st[i] && st[i].id === id) return st[i];
        return null;
    }
    function crShort(n) { return fmtFans(Math.round(n)); }
    // Average cost of the player's latest three new games (no ports or packs).
    function recentGameCost(co) {
        var log = co.gameLog || [], sum = 0, n = 0;
        for (var i = log.length - 1; i >= 0 && n < 3; i--) {
            var g = log[i];
            if (!g || !g.flags || g.flags.portOf || g.flags.isExtensionPack) continue;
            sum += g.costs || 0; n++;
        }
        return n ? sum / n : 0;
    }

    // A staff member hired away leaves only between tasks, and not while a
    // game or an engine is in development (the team is assigned to it).
    function canLeaveNow(co, s) {
        return idleCharacter(s) && !co.currentGame && !GameManager.currentEngineDev;
    }
    function poachFee(s) { return ACM.luck.pay(Math.round((s.salary || 0) * POACH_FEE_MONTHS / 10000) * 10000, null, 10000); }
    function leaveForRival(co, s, r, year) {
        if (s.currentResearch) { try { GameManager.currentResearches.remove(s.currentResearch); } catch (e1) {} }
        // The transfer fee and the notes for the replacement.
        try {
            var fee = poachFee(s), skills = {};
            POACH_SKILLS.forEach(function (k) { skills[k[0]] = s[k[0]] || 0; });
            if (!co.flags) co.flags = {};
            co.flags.acPoachMentor = { name: s.name, until: Math.floor(co.currentWeek || 0) + POACH_MENTOR_WEEKS, skills: skills };
            if (fee > 0) {
                co.adjustCash(fee, "Transfer fee: {0}".localize().format(s.name));
                if (r && !r.bankrupt) r.revenue = (r.revenue || 0) - fee;
            }
            var n = new Notification({
                header: s.name + " leaves for " + (r ? r.name : "a rival"),
                text: (r
                    ? "{0} has joined {1}, which paid a transfer fee of {2} cr. Before leaving, {0} wrote down how the team works and what they had learned here. The next person we hire within a year will start with those notes."
                    : "{0} has joined a rival studio, which paid a transfer fee of {2} cr. Before leaving, {0} wrote down how the team works and what they had learned here. The next person we hire within a year will start with those notes."
                ).localize().format(s.name, r ? r.name : "", crShort(fee)),
                type: "GameReports"
            });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (eFee) {}
        try { s.fire(); } catch (e2) {}
        try { GDT.fire(GameManager, GDT.eventKeys.gameplay.staffFired, { character: s }); } catch (e3) {}
        if (r && !r.bankrupt) {
            r.ensureTalent(year);
            r.talent = Math.min(1, r.talent + POACH_TALENT);
            r.nextScoreBonus = (r.nextScoreBonus || 0) + POACH_SCORE;
            _pushRivalNews(new Notification({
                header: "Industry Talent Move",
                text:   "{0} has hired {1}, formerly of {2}. Analysts expect {0}'s next release to benefit.".localize().format(r.name, s.name, co.name || "your studio".localize()),
                type:   "IndustryNews",
                image:  getRivalImageRef(r)
            }));
        }
    }

    function promotedSalary(s) { return Math.round((s.salary || 0) * PROMO_SALARY / 1000) * 1000; }
    function promote(co, s) {
        s.salary = promotedSalary(s);
        if (!s.flags) s.flags = {};
        s.flags.acPromoLeave = { weeks: PROMO_LEAVE_WEEKS, until: 0 };
        promoLeaveStep(co, s);
    }
    // The leave starts when the staffer could have left (between tasks, no
    // game or engine in development), or at once when the staffer is already
    // on vacation; the weeks count from then.
    function promoLeaveStep(co, s) {
        var L = s && s.flags && s.flags.acPromoLeave;
        if (!L) return;
        var vac = (typeof CharacterState !== "undefined" && CharacterState.Vacation) || "Vacation";
        if (!L.until) {
            if (s.state !== vac) {
                if (!canLeaveNow(co, s)) return;
                s.goOnVacation();
            }
            L.until = GameManager.gameTime + L.weeks * GameManager.SECONDS_PER_WEEK * 1000;
        } else if (GameManager.gameTime >= L.until && s.state !== vac) {
            delete s.flags.acPromoLeave;
        }
    }
    function promoLeaveTick(co) {
        if (!co || !co.staff) return;
        co.staff.slice(1).forEach(function (s) { try { promoLeaveStep(co, s); } catch (e) {} });
    }
    // Vanilla ends a vacation when the staffer is rested (_doRelax), not
    // after a set time, so a staffer on promotion leave goes straight back
    // on vacation until the weeks are up, and comes back when they are (the
    // state change is the one vanilla makes at the end of a vacation).
    (function () {
        var C = typeof Character !== "undefined" && Character.prototype;
        if (!C || !C._doRelax || C._doRelax._acPromo) return;
        var orig = C._doRelax;
        C._doRelax = function () {
            var r = orig.apply(this, arguments);
            try {
                var L = this.flags && this.flags.acPromoLeave;
                if (L && L.until) {
                    if (GameManager.gameTime < L.until) { if (this.state !== CharacterState.Vacation) this.goOnVacation(); }
                    else { if (this.state === CharacterState.Vacation) this.state = CharacterState.Idle; delete this.flags.acPromoLeave; }
                }
            } catch (e) {}
            return r;
        };
        C._doRelax._acPromo = true;
    })();

    function armOpponents() {
        var co = GameManager.company;
        try { promoLeaveTick(co); } catch (eP) {}
        if (!opponentsAllowed(co)) return;
        var f = co.flags, year = getYear(), week = Math.floor(co.currentWeek || 0);
        // Staff who agreed to go leave once their task is done.
        (co.staff || []).slice(1).forEach(function (s) {
            if (s && s.flags && s.flags.acPoachedBy && canLeaveNow(co, s)) leaveForRival(co, s, rivalById(s.flags.acPoachedBy), year);
        });
        // Agent Blowfish: once per game, for a studio making large or AAA games.
        if (!f.acRivalLeak && year >= LEAK_FROM_YEAR && Math.random() < LEAK_WEEKLY) {
            var lc = liveRivals().filter(function (r) { var z = r.getGameSize(year); return (z === "large" || z === "aaa") && !r.plan && !(r.firstGameDelay > 0); });
            var lr = null;
            lc.forEach(function (r) { if (!lr || (r.fans || 0) > (lr.fans || 0)) lr = r; });
            if (lr) {
                var range = LEAK_PRICE[lr.getGameSize(year)];
                var price = Math.round((range[0] + Math.random() * (range[1] - range[0])) / 10000) * 10000;
                if ((co.cash || 0) >= price) f.acRivalLeak = { st: "armed", rival: lr.id, price: price, at: week };
            }
        }
        if (!playerFarAhead(co)) return;
        var top = largestRival();
        // A studio tries to hire one of the player's best people.
        if ((!f.acRivalPoach || f.acRivalPoach.st !== "armed") && year - (typeof f.acRivalPoachYear === "number" ? f.acRivalPoachYear : -99) >= POACH_GAP_YEARS &&
            (co.staff || []).length >= 3 && Math.random() < POACH_WEEKLY) {
            var best = null, bv = -1;
            (co.staff || []).slice(1).forEach(function (s) {
                if (!idleCharacter(s) || (s.flags && s.flags.acPoachedBy)) return;
                var v = (s.designFactor || 0) + (s.technologyFactor || 0) + (s.speedFactor || 0) + (s.researchFactor || 0);
                if (v > bv) { bv = v; best = s; }
            });
            if (best && top) {
                f.acRivalPoach = { st: "armed", rival: top.id, staff: best.id, name: best.name };
                f.acRivalPoachYear = year;
            }
        }
        // A studio bids for one of the player's close platform makers.
        var P = window.ACM && ACM.partners;
        if (P && (!f.acRivalBid || f.acRivalBid.st !== "armed") && year - (typeof f.acRivalBidYear === "number" ? f.acRivalBidYear : -99) >= BID_GAP_YEARS &&
            Math.random() < ACM.luck.bad(BID_WEEKLY, co)) {
            var done = f.acRivalBidMakers || [], makers = {}, mk = null, bestPts = -1;
            try { (Platforms.getPlatformsOnMarket(co) || []).forEach(function (p) { var m = P.makerOf(p); if (m) makers[m.key] = m; }); } catch (eM) {}
            for (var k in makers) {
                if (!makers.hasOwnProperty(k) || done.indexOf(k) >= 0 || P.levelOf(k) < BID_MIN_LEVEL) continue;
                var pts = P.points(k);
                if (pts > bestPts) { bestPts = pts; mk = makers[k]; }
            }
            if (mk && top) {
                f.acRivalBid = { st: "armed", rival: top.id, maker: mk.key, makerName: mk.name,
                    cost: Math.max(BID_MIN, Math.round(BID_SHARE * recentGameCost(co) / 10000) * 10000) };
                f.acRivalBidYear = year;
            }
        }
    }
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { armOpponents(); } catch (e) {} });

    // The dossier's release ships: a closing note in the message queue.
    Rival.prototype.onPlannedRelease = function (e) {
        var co = GameManager.company, L = co && co.flags && co.flags.acRivalLeak;
        if (!L || L.st !== "bought" || L.rival !== this.id) return;
        L.st = "shipped";
        var n = new Notification({
            header: this.name + " ships " + e.title,
            text:   "\u201c{0}\u201d, the {1} {2} game from Agent Blowfish's dossier, is out. Reviews average {3}.".localize().format(e.title, dossierSize(e.size), String(e.genre).localize("game genre"), ACM.dec(e.score.toFixed(1))),
            type:   "IndustryNews",
            image:  getRivalImageRef(this)
        });
        n._acDescApplied = true;
        co.notifications.push(n);
    };

    GDT.addEvent({
        id: LEAK_ID,
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            var L = company.flags && company.flags.acRivalLeak;
            if (!L || L.st !== "armed" || !opponentsAllowed(company)) return false;
            var r = rivalById(L.rival);
            if (!r || r.bankrupt || r.acquired) { L.st = "lost"; return false; }
            L.st = "offered";
            return true;
        },
        getNotification: function (company) {
            var L = company.flags.acRivalLeak;
            var n = new Notification({
                sourceId:   LEAK_ID,
                header:     "Proposition".localize("heading"),
                image:      (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/agent_blowfish.png",
                text:       LEAK_CIPHER_1 + "{n}" + "This is a very special offer. Our agents have recently obtained the production plans of a competitor's next big release: the studio, the game, its genre, its release date and how the early builds look.\nIf you are interested then transfer {0} to the enclosed uplink location.\nWe'll contact you, Agent Blowfish".localize().format(crShort(L.price)),
                buttonText: "Decrypt Message".localize("decision action button"),
                options:    ["Transfer ({0})".localize("decision action button; as in Transfer amount of money").format(crShort(L.price)), "Decline".localize("decision action button")]
            });
            n._acDescApplied = true;
            return n;
        },
        complete: function (decision) {
            var co = GameManager.company;
            var L = co && co.flags && co.flags.acRivalLeak;
            if (!L || L.st !== "offered") return;
            if (decision !== 0) { L.st = "declined"; return; }
            var r = rivalById(L.rival);
            if (!r || r.bankrupt || r.acquired) { L.st = "lost"; return; }
            co.adjustCash(-L.price, "Administrative Expenses".localize("label of expense for illegal activity"));
            var year = getYear(), week = Math.floor(co.currentWeek);
            var e = r.makeEntry(year, week);
            var at = week + LEAK_WEEKS_MIN + rnd(LEAK_WEEKS_MAX - LEAK_WEEKS_MIN + 1);
            r.plan = { week: at, entry: e };
            L.st = "bought"; L.title = e.title; L.genre = e.genre; L.size = e.size; L.week = at; L.score = e.score;
            var d = co.getDate(at), look = DOSSIER_LOOK[DOSSIER_LOOK.length - 1][1];
            for (var i = 0; i < DOSSIER_LOOK.length; i++) if (e.score >= DOSSIER_LOOK[i][0]) { look = DOSSIER_LOOK[i][1]; break; }
            var n = new Notification({
                header:     "Transaction complete".localize("heading"),
                text:       LEAK_CIPHER_2 + "{n}" + "Thank you for your business.\n\n{0} is finishing \u201c{1}\u201d, a {2} {3} game. It is set to come out around month {4} of year {5}. Our people have seen early builds: {6}.\n\nAgent Blowfish".localize()
                            .format(r.name, e.title, dossierSize(e.size), String(e.genre).localize("game genre"), d.month, d.year, look.localize()),
                buttonText: ["Decrypt Message".localize("decision action button"), "OK".localize()]
            });
            n._acDescApplied = true;
            try { co.activeNotifications.addRangeAt(0, n.split()); } catch (eS) { co.notifications.push(n); }
        }
    });

    GDT.addEvent({
        id: POACH_ID,
        isRandom: true,
        maxTriggers: 99,
        trigger: function (company) {
            var p = company.flags && company.flags.acRivalPoach;
            if (!p || p.st !== "armed" || !opponentsAllowed(company)) return false;
            var r = rivalById(p.rival), s = staffById(company, p.staff);
            if (!r || r.bankrupt || r.acquired || !s) { p.st = "lost"; return false; }
            p.st = "offered";
            return true;
        },
        getNotification: function (company) {
            var p = company.flags.acRivalPoach, r = rivalById(p.rival), s = staffById(company, p.staff);
            var pay = s ? s.salary || 0 : 0;
            var game = company.currentGame && company.currentGame.title ? company.currentGame.title : "";
            var n = new Notification({
                sourceId: POACH_ID,
                header:   r.name + " wants " + p.name,
                text:     (game
                    ? "{0} has offered {1} a senior role with a much bigger salary. {1} likes it here but is tempted.\n\nA promotion keeps {1}: the salary doubles for good, from {2} to {3} cr. a month, and {1} takes {4} weeks off once {5} is finished.\n\nOtherwise {1} leaves once {5} is finished and {0} gains a strong developer. {0} pays a transfer fee of {6} cr., five years of {1}'s salary, and {1} leaves notes for a replacement: the next person we hire within a year starts halfway up to {1} in every skill where {1} is better."
                    : "{0} has offered {1} a senior role with a much bigger salary. {1} likes it here but is tempted.\n\nA promotion keeps {1}: the salary doubles for good, from {2} to {3} cr. a month, and {1} takes {4} weeks off once the current task is done.\n\nOtherwise {1} leaves once the current task is done and {0} gains a strong developer. {0} pays a transfer fee of {6} cr., five years of {1}'s salary, and {1} leaves notes for a replacement: the next person we hire within a year starts halfway up to {1} in every skill where {1} is better."
                ).localize().format(r.name, p.name, crShort(pay), crShort(s ? promotedSalary(s) : 0), PROMO_LEAVE_WEEKS, game, crShort(s ? poachFee(s) : 0)),
                image:    getRivalImageRef(r),
                options:  ["Promote {0}".localize().format(p.name), "Let {0} go".localize().format(p.name)]
            });
            n._acDescApplied = true;
            return n;
        },
        complete: function (decision) {
            var co = GameManager.company;
            var p = co && co.flags && co.flags.acRivalPoach;
            if (!p || p.st !== "offered") return;
            var s = staffById(co, p.staff);
            if (decision === 0) {
                if (s) promote(co, s);
                p.st = "kept";
                return;
            }
            p.st = "left";
            if (!s) return;
            if (canLeaveNow(co, s)) leaveForRival(co, s, rivalById(p.rival), getYear());
            else { if (!s.flags) s.flags = {}; s.flags.acPoachedBy = p.rival; }
        }
    });

    // The leaver's notes: the next hire within POACH_MENTOR_WEEKS starts part
    // of the way up to the leaver in each skill where the leaver was better.
    function applyPoachMentor(co, c) {
        var m = co && co.flags && co.flags.acPoachMentor;
        if (!m || !c) return null;
        delete co.flags.acPoachMentor;
        if (Math.floor(co.currentWeek || 0) > m.until) return null;
        var gains = [];
        POACH_SKILLS.forEach(function (k) {
            var have = c[k[0]] || 0, top = (m.skills && m.skills[k[0]]) || 0;
            if (!(top > have)) return;
            var add = (top - have) * POACH_MENTOR_SHARE;
            c[k[0]] = have + add;
            gains.push(k[1].localize() + " +" + Math.round(add * 500));
        });
        if (!gains.length) return null;
        var n = new Notification({
            header: c.name + " learns from " + m.name,
            text: "{0} has spent the first days with {1}'s notes on how the team works, and starts the job much further along than a new hire usually does.\n\n{2}".localize().format(c.name, m.name, gains.join(", ")),
            type: "GameReports"
        });
        n._acDescApplied = true;
        co.notifications.push(n);
        return gains;
    }
    GDT.on(GDT.eventKeys.gameplay.staffHired, function (e) {
        try { applyPoachMentor(GameManager.company, e && e.character); } catch (err) {}
    });

    GDT.addEvent({
        id: BID_ID,
        isRandom: true,
        maxTriggers: 99,
        trigger: function (company) {
            var b = company.flags && company.flags.acRivalBid;
            if (!b || b.st !== "armed" || !opponentsAllowed(company)) return false;
            var r = rivalById(b.rival);
            if (!r || r.bankrupt || r.acquired) { b.st = "lost"; return false; }
            b.st = "offered";
            if (!company.flags.acRivalBidMakers) company.flags.acRivalBidMakers = [];
            company.flags.acRivalBidMakers.push(b.maker);
            return true;
        },
        getNotification: function (company) {
            var b = company.flags.acRivalBid, r = rivalById(b.rival), m = b.makerName, ours = _playerLatestOnMaker(company, b.maker);
            var n = new Notification({
                sourceId: BID_ID,
                header:   r.name + " bids for " + m,
                text:     (ours
                    ? "{0} has offered {1} a large marketing commitment to put its next games first on {1}'s platforms. {1} values your partnership, not least for {2}, and asks whether you will match it with a commitment of {3} cr.\n\nIf you do not, {1} takes the offer: your standing with them drops, and {0}'s next game gets their full backing."
                    : "{0} has offered {1} a large marketing commitment to put its next games first on {1}'s platforms. {1} values your partnership and asks whether you will match it with a commitment of {3} cr.\n\nIf you do not, {1} takes the offer: your standing with them drops, and {0}'s next game gets their full backing."
                ).localize().format(r.name, m, ours || "", crShort(b.cost)),
                image:    getRivalImageRef(r),
                options:  ["Match the offer ({0} cr.)".localize().format(crShort(b.cost)), "Let them have it".localize()]
            });
            n._acDescApplied = true;
            return n;
        },
        complete: function (decision) {
            var co = GameManager.company;
            var b = co && co.flags && co.flags.acRivalBid;
            if (!b || b.st !== "offered") return;
            if (decision === 0) {
                co.adjustCash(-b.cost, "{0} marketing".localize().format(b.makerName));
                b.st = "matched";
                return;
            }
            b.st = "lost";
            try {
                var s = ACM.partners.state();
                if (s && s.pts) s.pts[b.maker] = Math.max(0, (s.pts[b.maker] || 0) - BID_POINTS);
            } catch (eP) {}
            var r = rivalById(b.rival);
            if (r) r.nextScoreBonus = (r.nextScoreBonus || 0) + BID_SCORE;
        }
    });

    window.ACM = window.ACM || {};
    ACM.rivalOpponents = {
        ids: { leak: LEAK_ID, poach: POACH_ID, bid: BID_ID },
        arm: armOpponents, farAhead: function () { var co = GameManager.company; return !!co && playerFarAhead(co); },
        largest: largestRival, byId: rivalById, canLeaveNow: canLeaveNow, leave: leaveForRival,
        promote: promote, promoLeaveTick: promoLeaveTick, PROMO_SALARY: PROMO_SALARY, PROMO_LEAVE_WEEKS: PROMO_LEAVE_WEEKS,
        poachFee: poachFee, applyPoachMentor: applyPoachMentor, POACH_MENTOR_SHARE: POACH_MENTOR_SHARE, POACH_MENTOR_WEEKS: POACH_MENTOR_WEEKS,
        calcEarnings: calcEarnings,
        LEAD_RATIO: LEAD_RATIO, LATE_FAN: LATE_FAN
    };

    var RIVAL_BOOTHS = [
        { cost: 1500000, sf: 1.3 },
        { cost:  500000, sf: 0.5 },
        { cost:   80000, sf: 0.3 }
    ];
    // The game ranks the player's booth among all 199 booths at G3 from the
    // fans, the booth and the year when General.runConference runs, and the
    // notice says "place N" or "not in the top 100". The inputs are kept on
    // the notice, so the rankings below use the same numbers even when the
    // notice is shown weeks later (fans change) or after a load.
    if (typeof General !== "undefined" && typeof General.runConference === "function" && !General.runConference._acG3) {
        var _origRunConference = General.runConference;
        var _runConference = function (co) {
            var stamp = null, before = 0;
            try {
                if (co && !(co.flags && co.flags.isCustomConference)) {
                    stamp = { fans: co.fans || 0, sf: co.conferenceStandFactor || 0, year: co.getCurrentDate().year };
                    before = co.notifications ? co.notifications.length : 0;
                }
            } catch (eSt) { stamp = null; }
            var r = _origRunConference.apply(this, arguments);
            try {
                if (stamp && co.notifications) {
                    for (var i = before; i < co.notifications.length; i++) {
                        var cn = co.notifications[i];
                        if (cn && cn.header && cn.header.charAt(0) !== "{") cn.acG3 = stamp;
                    }
                }
            } catch (eSt2) {}
            return r;
        };
        _runConference._acG3 = true;
        General.runConference = _runConference;
    }
    GDT.on(GDT.eventKeys.ui.beforeShowingNotification, function (data) {
        try {
            var n = data && data.notification;
            if (!n || !n.header) return;
            // Vanilla localizes the header and the booth text, so neither may
            // be matched in English only (the rankings never showed in other
            // languages). The booth notice carries the convention icon; the
            // player's own convention has none.
            if (n.header.indexOf("Game Conference") === -1 && n.header !== "Game Conference".localize("heading")) return;
            // In Russian and Turkish the game gives the one-time convention
            // invitation (CompanyMilestones, same icon) the same header; only
            // the booth notice is a sales report.
            if (n.type && typeof NotificationType !== "undefined" && n.type !== NotificationType.SalesReports) return;
            if (!n.text || n.text.length < 20) return;
            if (String(n.previewImage || "").indexOf("icon_notification_convention") === -1 && n.text.indexOf("booth") === -1) return;
            // A notice shown again (saved in activeNotifications and shown
            // after a load) already carries its rankings.
            var rankHead = "G3 Booth Rankings:".localize();
            if (n.text.indexOf("G3 Booth Rankings:") !== -1 || n.text.indexOf(rankHead) !== -1) return;

            var company = GameManager.company;
            if (!company) return;
            var stamp = n.acG3 || null;
            var year = getYear();
            var activeRivals = rivalsEnabled(company) ? rivals.filter(function (r) { return r.isActive(year); }) : [];
            // The game's own year for the conference (the attendance grows
            // with it); getYear() turns year 0 into 1.
            var gYear = stamp ? stamp.year : year;
            try { if (!stamp) gYear = company.getCurrentDate().year; } catch (eY) {}
            // Multiplayer studios in the same displayed year are at the same
            // G3 (the booth they bought is not sent, so it is picked the way
            // an AI studio picks it, from their cash).
            var mpAtG3 = [];
            try {
                var dNow = company.getCurrentDate(), mpAll = (window.ACM && ACM.mp) ? ACM.mp.getPeers() : [];
                for (var mi = 0; mi < mpAll.length; mi++) if (dNow && mpAll[mi].year === dNow.year) mpAtG3.push(mpAll[mi]);
            } catch (eMp) {}
            if (activeRivals.length === 0 && mpAtG3.length === 0) return;

            var l    = Math.floor(49876 + 47500 * gYear);
            var base = Math.floor(0.005 * l);

            // Booth visitors and place with the game's own formula
            // (General.runConference). The place is on the game's scale of
            // all booths at G3, so it is the number the game's own sentence
            // above uses; a place among only the listed studios ("#6") read
            // as a contradiction next to "we didn't make it in the top 100".
            // Studios with the same visitors share a place (several can be
            // number one late in the game).
            var calcVisitors = function (fans, sf) {
                var ff = Math.min(1, Math.max(0, fans / 500000));
                sf = sf || 0;
                return Math.min(l, base + Math.floor(l * ff * 0.7) + Math.floor(l * sf * 0.3));
            };
            var placeOf = function (v) {
                return Math.max(1, Math.floor(Math.abs(200 * (v / l) - 199)));
            };

            var combined = [];
            activeRivals.forEach(function (r) {
                // Pick largest booth rival can afford (cost ≤ 10% of revenue)
                var sf = 0;
                var rev = r.revenue || 0;
                for (var i = 0; i < RIVAL_BOOTHS.length; i++) {
                    if (RIVAL_BOOTHS[i].cost <= rev * 0.1) { sf = RIVAL_BOOTHS[i].sf; break; }
                }
                combined.push({
                    name: r.name,
                    visitors: calcVisitors(r.fans || 0, sf),
                    fans: r.fans || 0
                });
            });
            mpAtG3.forEach(function (p) {
                var sf = 0;
                for (var i = 0; i < RIVAL_BOOTHS.length; i++) {
                    if (RIVAL_BOOTHS[i].cost <= (p.cash || 0) * 0.1) { sf = RIVAL_BOOTHS[i].sf; break; }
                }
                combined.push({ name: p.name, visitors: calcVisitors(p.fans || 0, sf), fans: p.fans || 0 });
            });
            // Player visitors \u2014 recompute from company.conferenceStandFactor
            // (vanilla sets this when the player buys a booth). Falls back to
            // 0 if unset so a no-booth run still ranks.
            var psf = 0, pfans = company.fans || 0;
            try { psf = company.conferenceStandFactor || 0; } catch (eSf) {}
            if (stamp) { psf = stamp.sf; pfans = stamp.fans; }
            combined.push({
                name: company.name || "You".localize(),
                visitors: calcVisitors(pfans, psf),
                fans: pfans,
                isPlayer: true
            });
            // Sort by visitors desc; break exact ties by fans desc so the
            // ordering is deterministic and intuitive (more fans wins ties).
            combined.sort(function (a, b) {
                if (b.visitors !== a.visitors) return b.visitors - a.visitors;
                return b.fans - a.fans;
            });

            var lines = ["\n\n" + rankHead];
            for (var ci = 0; ci < combined.length; ci++) {
                var e = combined[ci];
                var label = e.name + ": #" + placeOf(e.visitors);
                if (e.isPlayer) label += " \u2605";
                lines.push(label);
            }
            n.text += lines.join("\n");
        } catch (ex) {}
    });



    // ── Widget ────────────────────────────────────────────────────
    function updateWidget() {
        var w = document.getElementById("acRivalsWidget");
        if (!w) return;
        try {
            var year = getYear(), pfans = GameManager.company.fans || 0;
            var active = rivals.filter(function (r) { return r.isActive(year); }).sort(function (a, b) { return b.fans - a.fans; });
            var rank = 1;
            for (var i = 0; i < active.length; i++) { if (active[i].fans > pfans) rank++; }
            // Online multiplayer studios count toward the rank as well.
            try {
                var mpRank = (window.ACM && ACM.mp) ? ACM.mp.getPeers() : [];
                for (var mr = 0; mr < mpRank.length; mr++) { if (mpRank[mr].online && mpRank[mr].fans > pfans) rank++; }
            } catch (eMr) {}
            var leaders = getGenreLeaders(year);
            var ledGenres = [];
            for (var g = 0; g < GENRES.length; g++) {
                if (leaders[GENRES[g]] && leaders[GENRES[g]].isPlayer) ledGenres.push(GENRES[g]);
            }
            var genreText = ledGenres.length > 0
                ? "<div class='acRWLead'>" + _escHtml("Leading: {0}".localize().format(genreLabel(ledGenres[0]))) + (ledGenres.length > 1 ? " +" + (ledGenres.length - 1) : "") + "</div>" +
                  "<div class='acRWLeadSub'>\u2605 " + _escHtml("genre score edge".localize()) + "</div>"
                : (active[0] ? "<div class='acRWOther'>" + _escHtml("{0} leads".localize().format(active[0].name.split(" ")[0])) + "</div>" : "");
            // Weekly caller: rewrite the subtree only when the markup changed,
            // otherwise the write forces a layout and a layer re-raster every
            // game week for identical text.
            var html = "<div class='acRWRank'>" + _escHtml("Rank: #{0}".localize().format(rank)) + "</div>" + genreText;
            if (w._acLastHtml !== html) {
                w.innerHTML = html;
                w._acLastHtml = html;
            }
        } catch(e) {}
    }

    // ── Industry Overview — full-screen overlay (accessible via % sidebar button) ──
    function showRivalStats() {
        if (document.getElementById("acIndustryOverlay")) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        try { GameManager.pause(true); } catch(e) {}

        var year    = getYear();
        var company = GameManager.company;
        var pfans   = company.fans || 0;
        var pgames  = company.gameLog ? company.gameLog.length : 0;
        var pbest   = pgames ? company.gameLog.reduce(function(m,g){return Math.max(m,g.score||0);},0) : 0;
        var plastGenre = (company.gameLog && pgames) ? (function(){
            for (var i = company.gameLog.length - 1; i >= 0; i--) { // oldest-first array: walk back from the newest game
                var g = company.gameLog[i];
                if (g.genre) return g.genre.id || g.genre;
            } return "-";
        })() : "-";

        function fmtMoney(n) {
            n = n || 0;
            if (typeof UI !== "undefined" && UI.getShortNumberString) return "$" + UI.getShortNumberString(Math.abs(n));
            if (Math.abs(n) >= 1e6) return "$" + (n/1e6).toFixed(1) + "M";
            if (Math.abs(n) >= 1000) return "$" + Math.round(n/1000) + "K";
            return "$" + n;
        }

        // Rival rows (player is separate, pinned at top). With the switch off
        // the window can still open for multiplayer peers; the frozen AI
        // roster stays out of it.
        var rivalRows = [];
        var sorted = (rivalsEnabled() ? rivals : []).slice().sort(function(a,b){ return b.fans - a.fans; });
        for (var ri = 0; ri < sorted.length; ri++) {
            var r = sorted[ri];
            if (!r.isActive(year) && !r.bankrupt) continue;
            var rGames = r.gameLog.length;
            var rBest  = rGames ? r.gameLog.reduce(function(m,g){return Math.max(m,g.score||0);},0) : 0;
            rivalRows.push({ name: r.name, color: r.color, fans: r.fans,
                money: r.revenue || 0, games: rGames, best: rBest,
                genre: genreList(r.genres) || "-",
                status: r.bankrupt ? (r.acquired ? "Acquired" : r.windDown ? "Closed" : "Bankrupt") : "Active",
                bankrupt: r.bankrupt, form: r.bankrupt ? null : formInfo(r, year) });
        }
        // Other players in a multiplayer room (multiplayer.js), from the last
        // snapshot each one sent. Each game runs at its own pace, so the
        // status carries the date the other studio is at; an offline studio
        // is drawn like a closed one.
        var mpPeers = [];
        try { if (window.ACM && ACM.mp) mpPeers = ACM.mp.getPeers(); } catch (eMp) {}
        for (var mpi = 0; mpi < mpPeers.length; mpi++) {
            var mp = mpPeers[mpi];
            rivalRows.push({ name: mp.name, color: mp.color, fans: mp.fans,
                money: mp.cash, games: mp.games, best: mp.best,
                genre: mp.genre ? genreLabel(mp.genre) : "-",
                status: mp.online ? (mp.paused ? "Paused" : "Online") : "Offline", statusDate: mp.date || "",
                bankrupt: !mp.online, isPeer: true, peerId: mp.id, steam: mp.steam || "" });
        }

        var sortKey = "fans", sortAsc = false;

        function getVal(row, key) {
            return key === "fans" ? row.fans : key === "money" ? row.money : key === "games" ? row.games : row.best;
        }
        function sortedRivals() {
            return rivalRows.slice().sort(function(a, b) {
                var av = getVal(a, sortKey), bv = getVal(b, sortKey);
                return sortAsc ? av - bv : bv - av;
            });
        }

        // ── DOM ────────────────────────────────────────────────────────
        var W = 860;
        // Colours, fonts and borders live in rivals.css (four display modes,
        // frame shared with the Guide/Notes windows via tagTheme.css under
        // TAG). Only geometry is set inline here.
        var backdrop = document.createElement("div");
        backdrop.id = "acIndustryBackdrop";
        backdrop.className = "acIndustryBackdrop";

        var win = document.createElement("div");
        win.id = "acIndustryOverlay";
        // Centred the same way as the Guide/Notes windows: 50% offsets plus
        // translate(-50%,-50%) self-centre under CSS zoom (percent positions
        // are not scaled by zoom, px lengths are). The previous px centring
        // computed left/top from innerWidth - W*f and then had those px
        // scaled by the zoom again, so on a scaled UI the window sat
        // (f-1)*left too far right and down.
        win.style.cssText = "position:fixed;left:50%;top:50%;" +
            "-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);" +
            "width:" + W + "px;" +
            "z-index:9501;display:flex;flex-direction:column";

        var titleBar = document.createElement("div");
        titleBar.className = "acIndustryTitle";
        var titleLeft = document.createElement("div");
        titleLeft.innerHTML = "<div class='acIndustryTitleMain'>" + _escHtml("Industry Overview".localize()) + "</div>" +
            "<div class='acIndustryTitleSub'>" + _escHtml("Year {0}".localize().format(year)) + " \u2022 " +
            _escHtml("{0} active rival studios".localize().format(rivalRows.filter(function(r){return !r.bankrupt;}).length)) + "</div>";
        // A Close button at the bottom like the mod's other windows (Guide,
        // Notes, the charts); acIndustryClose stays for the probes.
        var xBtn = document.createElement("div");
        xBtn.className = "acCloseBtn acIndustryClose";
        xBtn.textContent = "Close".localize();
        titleBar.appendChild(titleLeft);

        // Table wrapper
        var wrap = document.createElement("div");
        wrap.className = "acIndustryBody";

        // Column config: [header, key, aligned, sortable]
        var COLS = [
            ["Studio",    null,    "left",   false],
            ["Fans",      "fans",  "center", true ],
            ["Money",     "money", "center", true ],
            ["Games",     "games", "center", true ],
            ["Best",      "best",  "center", true ],
            ["Specialty", null,    "left",   false],
            ["Form",      null,    "center", false],
            ["Status",    null,    "center", false]
        ];

        var tbl = document.createElement("table");
        tbl.className = "acIndustryTable";
        var thead = document.createElement("thead");
        var thr = document.createElement("tr");
        thr.className = "acIndustryHead";
        var thEls = [];
        for (var c = 0; c < COLS.length; c++) {
            var col = COLS[c];
            var th = document.createElement("th");
            th.className = col[3] ? "acIndustryTh acIndustrySortable" : "acIndustryTh";
            th.style.textAlign = col[2];
            th.textContent = col[0].localize() + (col[3] ? (col[1]===sortKey ? (sortAsc?" \u2191":" \u2193") : " \u00B7") : "");
            if (col[3]) {
                (function(key, el) {
                    el.onclick = function() {
                        if (sortKey === key) { sortAsc = !sortAsc; }
                        else { sortKey = key; sortAsc = false; }
                        rebuildBody();
                        updateHeaders();
                    };
                })(col[1], th);
            }
            thr.appendChild(th);
            thEls.push(th);
        }
        thead.appendChild(thr);
        tbl.appendChild(thead);

        function updateHeaders() {
            for (var c2 = 0; c2 < COLS.length; c2++) {
                var col2 = COLS[c2];
                if (!col2[3]) continue;
                thEls[c2].textContent = col2[0].localize() + (col2[1]===sortKey ? (sortAsc?" \u2191":" \u2193") : " \u00B7");
            }
        }

        // Build a single tbody row
        function makeRow(row, idx) {
            var tr = document.createElement("tr");
            tr.className = "acIndustryRow" +
                (row.isPlayer ? " acIndustryRowPlayer" : (idx % 2 === 0 ? "" : " acIndustryRowAlt")) +
                (row.bankrupt ? " acIndustryRowGone" : "");
            // A multiplayer studio's row opens its game catalog, above this
            // window (9501).
            if (row.isPeer) {
                tr.style.cursor = "pointer";
                tr.title = "Show games".localize();
                tr.onclick = function () { acPlayBtnSound(); showPeerHistory(row.peerId, { zIndex: 9600 }); };
            }

            // Studio cell
            var tdS = document.createElement("td");
            tdS.className = "acIndustryStudio";
            var inner = document.createElement("div");
            // No flex `gap` here: Chromium 30 does not support it, so the
            // dot sat flush against the studio name. The spacing lives on
            // the dot's own margin instead.
            inner.style.cssText = "display:flex;align-items:center";
            var dot = document.createElement("span");
            dot.style.cssText = "min-width:11px;height:11px;border-radius:50%;background:" + row.color +
                ";display:inline-block;flex-shrink:0;margin-right:9px";
            var nm = document.createElement("span");
            // A multiplayer studio carries its owner's Steam name when shared.
            nm.textContent = (row.isPlayer ? "\u2605 " : "") + row.name + (row.isPeer ? " (" + (row.steam || "Player".localize()) + ")" : "");
            inner.appendChild(dot); inner.appendChild(nm);
            tdS.appendChild(inner);
            tr.appendChild(tdS);

            // row.bankrupt covers both "Bankrupt" and "Closed" (wind-down);
            // a status compare against "Bankrupt" alone painted Closed green.
            var cells = [
                { v: fmtFans(row.fans),                     cls: "", a: "center" },
                { v: fmtMoney(row.money),                   cls: "", a: "center" },
                { v: row.games,                             cls: "", a: "center" },
                { v: row.best ? ACM.dec(row.best.toFixed(1)) : "-",  cls: row.best >= 9 ? "acIndustryBest" : "", a: "center" },
                { v: row.genre,                             cls: "acIndustryGenre", a: "left" },
                { form: row.form,                           cls: "", a: "center" },
                { v: row.status.localize() + (row.statusDate ? " " + row.statusDate : ""), cls: row.bankrupt ? "acIndustryStatusGone" : "acIndustryStatusOk", a: "center" }
            ];
            for (var ci = 0; ci < cells.length; ci++) {
                var td = document.createElement("td");
                td.className = "acIndustryCell" + (cells[ci].cls ? " " + cells[ci].cls : "");
                td.style.textAlign = cells[ci].a;
                if ("form" in cells[ci]) {
                    // An AI studio's form as an arrow (rivals.css), the
                    // tier and its cause as the tooltip; none for the
                    // player, other players and closed studios.
                    var f = cells[ci].form;
                    if (f) {
                        var arrow = document.createElement("span");
                        arrow.className = "acFormArrow " + (f.tier === "strong" ? "acFormUp" : f.tier === "slipping" ? "acFormDown" : "acFormFlat");
                        td.title = f.label + (f.reason ? " • " + f.reason : "");
                        td.appendChild(arrow);
                    }
                } else {
                    td.textContent = cells[ci].v;
                }
                tr.appendChild(td);
            }
            return tr;
        }

        var tbody = document.createElement("tbody");
        tbl.appendChild(tbody);
        wrap.appendChild(tbl);

        function rebuildBody() {
            tbody.innerHTML = "";
            // Build all rows together, including player
            var pRow = { name: company.name || "You".localize(), color: "#8B6914", fans: pfans,
                money: company.cash || 0, games: pgames, best: pbest,
                genre: genreLabel(plastGenre), status: "Active", isPlayer: true, bankrupt: false };
            var allRows = [pRow].concat(sortedRivals());
            // Sort the full pool (player included)
            allRows.sort(function(a, b) {
                var av = getVal(a, sortKey), bv = getVal(b, sortKey);
                return sortAsc ? av - bv : bv - av;
            });
            for (var j = 0; j < allRows.length; j++) {
                tbody.appendChild(makeRow(allRows[j], j));
            }
        }
        rebuildBody();

        win.appendChild(titleBar);
        win.appendChild(wrap);
        win.appendChild(xBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { xBtn.onclick(); });
        document.body.appendChild(backdrop);
        document.body.appendChild(win);

        // High-resolution scaling, same helper the Guide, Notes and Market
        // Share windows use. The max height is set in px from the viewport
        // divided by the factor (px lengths are scaled by zoom), so the
        // scaled window always keeps a margin to the screen edge.
        var _uiF = 1;
        try {
            if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);
            if (window.ACM && ACM.getUiScale) _uiF = ACM.getUiScale() || 1;
        } catch (eS) {}
        if (!(_uiF > 0)) _uiF = 1;
        win.style.maxHeight = Math.round(window.innerHeight * 0.82 / _uiF) + "px";

        function close() {
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            if (win.parentNode) win.parentNode.removeChild(win);
            document.removeEventListener('keydown', onEsc);
            try { GameManager.resume(true); } catch(e) {}
        }
        // ESC closes the window. e.stopPropagation prevents the keypress
        // from also opening the vanilla main menu (the ESC menu).
        function onEsc(e) {
            if (e.keyCode === 27) {
                e.stopPropagation();
                close();
            }
        }
        document.addEventListener('keydown', onEsc);
        xBtn.onclick = function () { acPlayBtnSound(); close(); };
        backdrop.onclick = close;
    }
    // Expose globally so marketShare.js % menu can call it. All three windows
    // pause the game before building, so an entry point reached while the
    // system is off (a stale menu, an autopilot step) must return before the
    // pause rather than open an empty window the player has to close.
    window.acShowIndustryOverview = function () {
        var peersHere = false;
        try { peersHere = !!(window.ACM && ACM.mp && ACM.mp.hasPeers()); } catch (e) {}
        if (rivalsEnabled() || peersHere) showRivalStats();
    };
    // The card dialog (sidebar "#" button); exposed for the autopilot capture.
    window.acShowRivalsDialog = function () { if (rivalsEnabled()) openDialog(); };


    // ── Helpers for card HTML ───────────────────────────────
    // Returns a status string based on score
    function scoreStatus(s) {
        return s >= 9 ? "Acclaimed!" : s >= 7 ? "Well Received" : s >= 5 ? "Average" : "Flopped";
    }
    // Returns personality display string
    function personalityLabel(p) {
        return { quality:"Quality Studio", blockbuster:"Blockbuster", quantity:"High Output", niche:"Niche Studio" }[p] || p;
    }
    // A studio's form for the rival card and Industry Overview:
    // { tier, label, reason } with localized strings. The reason is the
    // open hardware struggle, or else the newest cause from the last four
    // years (Rival.prototype.noteForm).
    var FORM_LABEL = { strong: "Strong", steady: "Steady", slipping: "Slipping" };
    var FORM_REASON = {
        staff:    "Lost its lead designer (year {0})",
        hits:     "A run of hits (year {0})",
        flops:    "A run of flops (year {0})",
        mastered: "Mastered the new hardware (year {0})",
        comeback: "Comeback (year {0})"
    };
    function formInfo(r, year) {
        var tier = "steady";
        try { tier = r.formTier(year); } catch (e) {}
        var reason = "";
        if (r.genMisses > 0) reason = "Struggling with the new hardware".localize();
        else {
            var n = (r.formNotes || [])[0];
            if (n && FORM_REASON[n.k] && year - n.y <= 4) reason = FORM_REASON[n.k].localize().format(n.y);
        }
        return { tier: tier, label: FORM_LABEL[tier].localize(), reason: reason };
    }
    // Returns card background/border/text colours for all four visual modes.
    function getCardStyle() {
        var t = getRivalTheme();
        return {
            bg: t.cardBg,
            border: t.cardBorder,
            radius: 'border-radius:' + t.cardRadius,
            txt: t.primary,
            sub: t.secondary,
            empty: t.empty,
            dark: t.dark,
            tag: t.tag,
            tagDark: t.tag && t.dark,
            pillBg: t.pillBg,
            sideBg: t.sideBg,
            innerBorder: t.innerBorder,
            interactionBg: t.interactionBg,
            interactionBorder: t.interactionBorder,
            fanColor: t.fanColor,
            revColor: t.revColor,
            negRevColor: t.negRevColor,
            upBorder: t.upBorder,
            upHeading: t.upHeading,
            upText: t.upText,
            font: t.font
        };
    }

    // ── Game History Dialog ───────────────────────────────────────
    // Completely custom HTML cards, big score, platform image, full 520x240px usage
    // A multiplayer studio's catalog (multiplayer.js "cat", oldest first) as
    // a rival-like object for the history card below, newest first like the
    // AI logs. The card builds HTML from these fields and the text comes from
    // another player's game, so every string is escaped here. fansSigned: a
    // player game's fans change carries its own sign.
    function peerAsRival(p) {
        var h = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
        var cat = p.cat || [], log = [];
        for (var i = cat.length - 1; i >= 0; i--) {
            var e = cat[i];
            if (!e) continue;
            log.push({ title: h(e.t), genre: h(e.g), topic: h(e.tp), size: e.s || "small", score: +e.sc || 0, platform: h(e.p),
                       year: e.y, fansGained: +e.f || 0, fansSigned: true, revenueGained: +e.r || 0, totalCost: +e.c || 0,
                       sequelOf: e.sq ? h(e.sq) : null });
        }
        return { name: h(p.name), color: p.color, fans: p.fans || 0, gameLog: log };
    }

    // opts.zIndex: above the window it is opened from (Industry Overview
    // sits at 9501). peerId: a studio in the room, whose card gets the
    // "Place a Bet" button (mpRivalry.js).
    function showPeerHistory(id, opts) {
        var peers = [];
        try { if (window.ACM && ACM.mp) peers = ACM.mp.getPeers(); } catch (e) {}
        for (var i = 0; i < peers.length; i++) if (peers[i].id === id) return showGameHistory(peerAsRival(peers[i]), $.extend({}, opts, { peerId: id }));
    }
    window.ACM = window.ACM || {};
    ACM.showPeerHistory = showPeerHistory;
    ACM.mpSpy = {
        peerHtml: function (p) { try { return peerSpyHtml(p); } catch (e) { return ""; } },
        act: peerSpyAct, info: peerSpyInfo, perform: performStealPeer, book: bookPeerSpies,
        targetFor: function (rival) { try { var co = GameManager.company; return stealTargetFor(rival, co, co.currentWeek); } catch (e) { return null; } },
        notices: function () { return peerSpyLog.slice(); }
    };

    function showGameHistory(rival, opts) {
        if (!rival) return;
        $("#acRivalsHistory").remove();

        var $dlg = $('<div id="acRivalsHistory" class="windowBorder" style="display:none;width:580px;overflow:hidden"></div>');
        var nGames = rival.gameLog ? rival.gameLog.length : 0;
        var countStr = nGames === 1 ? "1 game".localize() : "{0} games".localize().format(nGames);
        $dlg.append('<div class="windowTitle smallerWindowTitle">' + rival.name + ' - ' + "Game History".localize() + (nGames ? ' (' + countStr + ')' : '') + '</div>');

        var $content = $('<div style="padding:0"></div>');
        var dialogStyle = getCardStyle();

        if (!rival.gameLog.length) {
            $content.append('<div style="padding:40px;text-align:center;color:' + dialogStyle.empty + ';font-style:italic">' + _escHtml("No games released yet.".localize("rival card")) + '</div>');
        } else {
            var $slider = $('<div class="gameHistorySliderContainer royalSlider rsDefaultInv" style="width:580px;height:380px"></div>');

            for (var i = 0; i < rival.gameLog.length; i++) {
                (function (g, rivalRef) {
                    var cs       = getCardStyle();
                    var txtColor = cs.txt, subColor = cs.sub;
                    var cardBg     = cs.bg;
                    var cardBorder = cs.border;
                    var cardRadius = cs.radius;
                    var fanColor   = cs.fanColor;
                    var revColor   = cs.revColor;
                    var platformObj = findPlatform(g.platform);
                    // The platform as it looked when the game came out, as
                    // vanilla's own Game History card does (its releaseWeek):
                    // a model change since then is not the hardware the game shipped on.
                    var iconSrc = null;
                    try {
                        if (platformObj && typeof Platforms !== 'undefined' && Platforms.getPlatformImage) {
                            var picWeek = GameManager.company.currentWeek;
                            if (typeof g.week === "number" || typeof g.year === "number") picWeek = _ipReleaseWeek(g);
                            iconSrc = Platforms.getPlatformImage(platformObj, picWeek);
                        }
                        if (!iconSrc && platformObj) iconSrc = platformObj.iconUri || platformObj.iconUrl || null;
                    } catch(e) {}
                    var sColor  = scoreColor(g.score, cs.dark);
                    var gColor  = GENRE_COLOR[g.genre] || "#777";
                    var status  = _escHtml(scoreStatus(g.score).localize());

                    var $card = $('<div class="acRivalCard" style="width:580px;height:380px;background:' + cardBg + ';border:' + cardBorder + ';overflow:hidden;box-sizing:border-box;position:relative;display:table;table-layout:fixed;' + cardRadius + '"></div>');

                    // ── LEFT PANEL: platform image + info ──────────────
                    var $left = $('<div style="width:160px;height:380px;display:table-cell;vertical-align:middle;text-align:center;padding:14px;box-sizing:border-box;background:' + cs.sideBg + ';border-right:1px solid ' + cs.innerBorder + '"></div>');
                    if (iconSrc) {
                        // Show real platform icon
                        // object-fit does not exist in Chromium 30, so forcing
                        // 120x100 stretched every 256x256 platform icon. A
                        // fixed centring box with an unconstrained image
                        // inside keeps the aspect ratio on the target engine.
                        $left.append('<div style="width:120px;height:100px;margin:0 auto 10px;text-align:center;line-height:100px;font-size:0"><img src="' + iconSrc + '" style="max-width:120px;max-height:100px;width:auto;height:auto;vertical-align:middle"></div>');
                    } else if (GENRE_IMG[g.genre]) {
                        // Fallback: genre icon in a colored circle badge
                        $left.append('<div style="width:100px;height:100px;border-radius:50%;background:' + gColor + ';margin:0 auto 10px;line-height:100px;text-align:center"><img src="' + GENRE_IMG[g.genre] + '" style="width:70px;height:70px;vertical-align:middle"></div>');
                    } else {
                        // Fallback: genre badge as decoration
                        $left.append('<div style="font-size:26pt;font-weight:bold;color:' + gColor + ';opacity:0.2;line-height:1;margin-bottom:10px">' + (GENRE_ABBR[g.genre] || "?") + '</div>');
                    }
                    $left.append('<div style="font-size:8.5pt;font-weight:bold;color:' + txtColor + ';word-wrap:break-word;line-height:1.3">' + (g.platform || "PC") + '</div>');
                    $left.append('<div style="font-size:7.5pt;color:' + subColor + ';margin-top:4px">' + _escHtml("Year {0}".localize().format(g.year)) + '</div>');
                    // Genre pill + Size badge (the game's own size names)
                    var sizeLabel = (SIZE_LABEL[g.size] || SIZE_LABEL["small"]).localize("game size");
                    sizeLabel = _escHtml(sizeLabel.charAt(0).toUpperCase() + sizeLabel.slice(1));
                    var sizeCol   = SIZE_COLOR[g.size] || SIZE_COLOR["small"];
                    $left.append('<div style="margin-top:12px;display:inline-block;background:' + gColor + ';color:white;font-size:7pt;font-weight:bold;padding:3px 9px;border-radius:' + (cs.tag ? '10px' : '0') + '">' + genreLabel(g.genre) + '</div>');
                    if (g.topic) {
                        $left.append('<div style="margin-top:6px;display:inline-block;background:' + cs.pillBg + ';color:' + txtColor + ';font-size:7pt;font-weight:bold;padding:2px 8px;border-radius:' + (cs.tag ? '10px' : '0') + '">' + topicLabel(g.topic) + '</div>');
                    }
                    $left.append('<div style="margin-top:6px;display:inline-block;border:1.5px solid ' + sizeCol + ';color:' + sizeCol + ';font-size:7pt;font-weight:bold;padding:2px 8px;border-radius:' + (cs.tag ? '10px' : '0') + '">' + sizeLabel + '</div>');
                    $card.append($left);

                    // ── RIGHT PANEL: title + big score + earnings ─────────
                    var $right = $('<div style="height:380px;display:table-cell;vertical-align:top;padding:22px 24px;box-sizing:border-box"></div>');
                    $right.append('<div style="font-size:13pt;font-style:italic;font-weight:bold;color:' + txtColor + ';margin-bottom:4px;line-height:1.3">' + ACM.titleQuotes(g.title) + '</div>');
                    var _topicGenre = (g.topic ? topicLabel(g.topic) + " / " : "") + genreLabel(g.genre) +
                                      (g.sequelOf ? " \u00b7 " + "Sequel to {0}".localize().format("\u201c" + g.sequelOf + "\u201d") : "") +
                                      (g.madeWith ? " \u00b7 " + "Made with {0}".localize().format(_escHtml(g.madeWith)) : "");
                    $right.append('<div style="font-size:8.5pt;color:' + subColor + ';margin-bottom:12px">' + _topicGenre + '</div>');
                    // Big score row
                    $right.append('<div style="font-size:52pt;font-weight:bold;color:' + sColor + ';line-height:1;letter-spacing:-2px">' + ACM.dec(g.score.toFixed(1)) + '<span style="font-size:14pt;color:' + subColor + ';letter-spacing:0"> / 10</span></div>');
                    $right.append('<div style="font-size:12pt;font-weight:bold;color:' + sColor + ';margin-top:4px;margin-bottom:16px">' + status + '</div>');
                    // Earnings boxes — always show both fans and profit
                    var fansIsGain = g.fansSigned ? (g.fansGained || 0) >= 0 : g.score > 3;   // AI: derived from score (flop threshold), bulletproof vs old saves
                    var profit     = (g.revenueGained || 0) - (g.totalCost || 0);
                    var $earn = $('<div style="display:table;width:100%;border-top:1px solid ' + cs.innerBorder + ';padding-top:14px"></div>');
                    (function() {
                        var fValue = Math.abs(g.fansGained || 0);
                        // Old save format: fansGained not stored for flops — estimate it
                        if (!fansIsGain && fValue === 0 && !g.fansSigned) {
                            var lossRates = { small: 0.03, medium: 0.05, large: 0.08, aaa: 0.13 };
                            var lRate = lossRates[g.size] || 0.03;
                            var yearsSince = Math.max(0, getYear() - (g.year || 1));
                            var estFans = Math.floor(rivalRef.fans / Math.pow(1.2, yearsSince));
                            fValue = Math.max(50, Math.floor(estFans * lRate));
                        }
                        var fColor  = fansIsGain ? fanColor : '#e74c3c';
                        var fLabel  = _escHtml((fansIsGain ? 'fans gained' : 'fans lost').localize());
                        var fDisplay = (fansIsGain ? '+' : '-') + fmtFans(fValue);
                        var $fBox = $('<div style="display:table-cell;text-align:center;padding:10px 6px;border-right:1px solid ' + cs.innerBorder + '"></div>');
                        $fBox.append('<div style="font-size:20pt;font-weight:bold;color:' + fColor + '">' + fDisplay + '</div>');
                        $fBox.append('<div style="font-size:8pt;color:' + subColor + ';margin-top:3px">' + fLabel + '</div>');
                        $earn.append($fBox);
                    })();
                    // Profit box — always shown
                    (function() {
                        var pColor = profit >= 0 ? revColor : '#e74c3c';
                        var profitLine = (profit >= 0 ? '+$' : '-$') + fmtFans(Math.abs(profit));
                        var $rBox = $('<div style="display:table-cell;text-align:center;padding:10px 6px"></div>');
                        $rBox.append('<div style="font-size:20pt;font-weight:bold;color:' + pColor + '">' + profitLine + '</div>');
                        $rBox.append('<div style="font-size:8pt;color:' + subColor + ';margin-top:3px">' + _escHtml("profit".localize()) + '</div>');
                        $earn.append($rBox);
                    })();
                    $right.append($earn);
                    $right.append('<div style="font-size:9pt;color:' + subColor + ';margin-top:14px">' + _escHtml("by {0}".localize("rival history")).format('<span style="color:' + rivalRef.color + ';font-weight:bold">' + rivalRef.name + '</span>') + '</div>');
                    $card.append($right);

                    $slider.append($card);
                })(rival.gameLog[i], rival);
            }
            $content.append($slider);
        }
        var useBullets = nGames <= HISTORY_BULLETS_MAX;
        var $counter = null;
        if (nGames && !useBullets) {
            $counter = $('<div id="acRivalsHistoryCounter" style="text-align:center;font-size:9pt;padding:8px 0 10px;color:' + dialogStyle.sub + '"></div>');
            $content.append($counter);
        }

        $dlg.append($content);
        try {
            if (opts && opts.peerId && ACM.mpRivalry) $dlg.append(ACM.mpRivalry.cardButton(opts.peerId, (opts.zIndex || 7500) + 50));
        } catch (eBet) {}
        $("body").append($dlg);
        $dlg.gdDialog({ popout: false, close: true, zIndex: (opts && opts.zIndex) || 7500, onClose: function () { $dlg.remove(); } });
        $dlg.css({ overflow: 'hidden', borderRadius: isTagMod() ? '5px' : '0' }); // force clip after gdDialog init
        // A long studio name ran "(75 games)" under the close button. The
        // padding keeps the text clear of it, and vanilla's UI.maxFont, which
        // measures the content width, shrinks a title that still does not fit.
        // TAG sets its own small title size, which an inline size would override.
        try {
            if (typeof tagMod === "undefined") {
                var $hTitle = $dlg.children(".windowTitle");
                $hTitle.css({ paddingLeft: "34px", paddingRight: "34px" });
                if (typeof UI !== "undefined" && UI.maxFont && $hTitle.width() > 0) UI.maxFont("bolder", $hTitle, 22, null, true);
            }
        } catch (eFit) {}
        try {
            var $rs = $dlg.find(".royalSlider");
            $rs.css({ display: 'block', margin: '0 auto' });
            $rs.royalSlider({ arrowsNav: true, arrowsNavAutoHide: true, keyboardNavEnabled: true, controlNavigation: useBullets ? "bullets" : "none" });
            $dlg.find(".royalSlider, .rsContent, .rsOverflow, .rsSlidesContainer, .rsMask").css("background", "transparent");
            if ($counter) {
                var rsInst = $rs.data("royalSlider");
                var updCounter = function () {
                    try { $counter.text(((rsInst && rsInst.currSlideId) || 0) + 1 + " / " + nGames); } catch (eC) {}
                };
                updCounter();
                if (rsInst && rsInst.ev && rsInst.ev.on) rsInst.ev.on("rsAfterSlideChange", updCounter);
            }
        } catch(e) {}
        // After royalSlider has measured the unscaled layout, so the slide
        // widths stay right; the zoom then scales the finished dialog.
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch(eU) {}
    }

    // Espionage success by the studio's form: a studio in strong form
    // guards its secrets best, a slipping one worst (the scheduled arcs'
    // peak/rising/decline values until 2026-10-12).
    function espionageChance(rival, year) {
        var t = "steady";
        try { t = rival.formTier(year); } catch (e) {}
        return t === "strong" ? 0.70 : t === "slipping" ? 0.92 : 0.82;
    }

    // Returns Corporate Espionage cost scaled by player's office level:
    //   Level 1 (garage): $50K  |  Level 2 (office): $150K
    //   Level 3 (renovated): $250K  |  Level 4 (HQ): $350K
    function getEspionageCost() {
        var level = 1;
        try { level = GameManager.company.currentLevel || 1; } catch(e) {}
        return 50000 + Math.max(0, level - 1) * 100000;
    }

    // Research espionage cost scales with the player's recent earnings, not
    // office level. Base is the average totalSalesCash of the last three
    // released games, so the price tracks how much the studio is making.
    // With no released games, the cost falls back to a flat 15% of cash.
    function getResearchEspionageCost() {
        var MIN = 50000, MAX = 4000000;
        var cost = MIN;
        try {
            var company = GameManager.company;
            var log = company && company.gameLog;
            if (log && log.length) {
                var n = Math.min(3, log.length), sum = 0;
                for (var i = log.length - n; i < log.length; i++) {
                    var g = log[i] || {};
                    var rev = (typeof g.totalSalesCash === "number" && g.totalSalesCash) ||
                              (typeof g.revenue === "number" && g.revenue) || 0;
                    sum += rev;
                }
                cost = (sum / n) * 0.15;
            } else {
                cost = ((company && company.cash) || 0) * 0.15;
            }
        } catch(e) {}
        cost = Math.round(cost / 5000) * 5000;
        if (cost < MIN) cost = MIN;
        if (cost > MAX) cost = MAX;
        return cost;
    }

    // Steal pool for research theft: items the player can currently research
    // but has not completed. company.availableResearch is maintained by
    // vanilla and holds exactly those. R&D lab big projects are filtered out
    // defensively (they live in the lab UI, not availableResearch).
    //
    // Research.ResearchTopicItem (id "New Topic") is excluded: it is the
    // generic topic-research placeholder that permanently sits in
    // availableResearch, not a concrete technology. Stealing it would strip
    // the player's ability to research topics. Topic theft has its own
    // operation (performStealTopic).
    //
    // Items a staffer is researching right now are excluded as well: the
    // theft removes the item from availableResearch, and when that research
    // finishes vanilla's lookup returns undefined, pushes it into
    // researchCompleted and throws; the save serializer then fails on .id
    // (audit 2026-09-07). The load-time hygiene in code_after.js drops such
    // holes from older saves.
    function getStealableResearch(company) {
        if (!company || !company.availableResearch) return [];
        var big = (typeof Research !== "undefined" && Research.bigProjects) || [];
        var active = {};
        try {
            var cur = (typeof GameManager !== "undefined" && GameManager.currentResearches) || [];
            for (var c = 0; c < cur.length; c++) {
                if (cur[c] && cur[c].id != null) active[cur[c].id] = true;
            }
        } catch (eCur) {}
        return company.availableResearch.filter(function (item) {
            if (!item || !item.id) return false;
            if (item.id === "New Topic") return false;
            if (active[item.id]) return false;
            for (var i = 0; i < big.length; i++) {
                if (big[i] && big[i].id === item.id) return false;
            }
            return true;
        });
    }

    // Espionage target: the topic a successful operation
    // brings back is fixed in advance and shown on the card. It is a topic
    // the rival has made games about that the player does not know, or else
    // any topic the player does not know. The pick is fixed per rival for a
    // half-year (STEAL_TARGET_WEEKS of the calendar), so the card shows the
    // same target until then; it moves on earlier only when the player
    // learns that topic another way or starts researching it.
    var STEAL_TARGET_WEEKS = 24;
    function _topicExact(name) {
        if (!name) return null;
        try {
            var all = Topics.topics || [];
            for (var i = 0; i < all.length; i++) { if (all[i] && (all[i].name === name || all[i].acNameEn === name)) return all[i]; }
            for (var j = 0; j < all.length; j++) { if (all[j] && ACM.topicNameIs && ACM.topicNameIs(all[j], name)) return all[j]; }
        } catch (e) {}
        return null;
    }
    function _hashStr(s) {
        var h = 0;
        for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
        return Math.abs(h);
    }
    // targetKey: rival id, or "peer:<id>" for a studio in a multiplayer room.
    // names: topic names (or ids) the target has made games about.
    function stealTargetFrom(targetKey, names, company, week) {
        if (!company) return null;
        // A topic being researched counts as known (ACM.topicInResearch).
        var known = {};
        (company.topics || []).forEach(function (t) { if (t) known[t.id] = true; });
        try {
            (GameManager.currentResearches || []).forEach(function (r) { if (r && r.topicId != null) known[r.topicId] = true; });
        } catch (eR) {}
        var pool = [], seen = {};
        (names || []).forEach(function (n) {
            var t = _topicExact(n);
            if (!t) { try { t = (Topics.topics || []).first(function (x) { return x && x.id === n; }); } catch (e) {} }
            if (t && !known[t.id] && !seen[t.id]) { seen[t.id] = true; pool.push(t); }
        });
        var fromTarget = pool.length > 0;
        if (!pool.length) pool = (Topics.topics || []).filter(function (t) { return t && !known[t.id]; });
        if (!pool.length) return null;
        pool.sort(function (a, b) { return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0); });
        var w = Math.max(0, Math.floor(week || 0));
        var half = Math.floor(w / STEAL_TARGET_WEEKS);
        return {
            topic: pool[_hashStr(targetKey + "|" + half) % pool.length],
            fromTarget: fromTarget,
            weeksLeft: Math.max(1, (half + 1) * STEAL_TARGET_WEEKS - w)
        };
    }
    function stealTargetFor(rival, company, week) {
        var names = (rival.gameLog || []).map(function (e) { return e && e.topic; });
        return stealTargetFrom(rival.id, names, company, week);
    }

    // ── Espionage against studios in a multiplayer room ──────────────
    // On each studio's row in the Multiplayer window. The target is one of the
    // topics that studio knows (its snapshot's "tps", topic ids; a client
    // without it: the topics of its released games) and the player does not,
    // fixed per half-year like the AI card, with no fallback to other topics.
    // 70 % success (as against an AI rival in strong form, the hardest AI
    // target), the AI
    // card's price, cooldowns and cap per studio. Caught: the same costs and
    // fan loss as against an AI rival, and the 75K damages go to the other
    // studio, which gets a notice; a theft that works goes unnoticed. The
    // damages travel as a ledger in the snapshot ("spy": caught attempts and
    // the studio they were against), booked once by the receiver
    // (company.flags.acMpSpyBooked) the way mpDeals.js books its payments,
    // so neither side has to be online at the time.
    var PEER_SPY_CHANCE = 0.70, PEER_SPY_OP = 20000, PEER_SPY_FINE = 75000, PEER_SPY_FANS = 0.04;
    var PEER_SPY_OK_WEEKS = 24, PEER_SPY_BAD_WEEKS = 52, PEER_SPY_CAP = 2, PEER_SPY_KEEP = 20, PEER_SPY_ARM_MS = 4000;
    var peerSpyArmed = { id: null, at: 0 };
    var peerSpyLog = [];

    function _mpApi() { return (window.ACM && ACM.mp) || null; }
    function _peerById(id) {
        var m = _mpApi();
        if (!m) return null;
        var ps = m.getPeers();
        for (var i = 0; i < ps.length; i++) if (ps[i] && ps[i].id === id) return ps[i];
        return null;
    }
    function peerTopicNames(p) {
        var s = (p && p.state) || {};
        if (s.tps && s.tps.length) return s.tps.slice();
        var out = [];
        (s.cat || []).forEach(function (g) { if (g) out.push(g.ti || g.tp); });
        return out;
    }
    function peerSpyInfo(p) {
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!co || !p) return null;
        var f = co.flags || {};
        var key = "peer:" + p.id, week = co.currentWeek || 0;
        var until = f["acStealCooldown_" + key] || 0, used = f["acStealFrom_" + key] || 0;
        var target = stealTargetFrom(key, peerTopicNames(p), co, week);
        if (target && !target.fromTarget) target = null;
        var cost = getEspionageCost();
        return {
            key: key, target: target, cost: cost, used: used, cap: PEER_SPY_CAP,
            wait: week < until ? Math.max(1, Math.ceil(until - week)) : 0,
            afford: (co.cash || 0) >= cost
        };
    }
    function _spyNotice(header, text) {
        try {
            peerSpyLog.push({ header: header, text: text, at: Date.now() });
            if (peerSpyLog.length > 20) peerSpyLog.shift();
            var n = new Notification({ header: header, text: text, type: "IndustryNews" });
            n._acDescApplied = true;
            GameManager.company.notifications.push(n);
        } catch (e) {}
    }
    function performStealPeer(id) {
        var co = GameManager.company, p = _peerById(id), info = peerSpyInfo(p);
        if (!info || !info.target || info.wait || info.used >= info.cap || !info.afford) return false;
        if (!co.flags) co.flags = {};
        var f = co.flags, week = co.currentWeek || 0, topic = info.target.topic;
        if (Math.random() < ACM.luck.win(PEER_SPY_CHANCE, co)) {
            co.adjustCash(-info.cost, "Administrative Expenses".localize("label of expense for illegal activity"));
            f["acStealCooldown_" + info.key] = week + PEER_SPY_OK_WEEKS;
            f["acStealFrom_" + info.key] = info.used + 1;
            co.topics.push(topic);
            _spyNotice("Intel acquired from " + p.name,
                "Your informant returned from {0} with their research on \u201c{1}\u201d. The topic has been unlocked for your next game.".localize().format(p.name, topic.name));
        } else {
            var fans = Math.floor((co.fans || 0) * PEER_SPY_FANS);
            var fine = ACM.luck.cost(PEER_SPY_FINE, co, 1000);
            co.adjustCash(-(PEER_SPY_OP + fine), "Legal Expenses".localize());
            if (fans) co.adjustFans(-fans);
            f["acStealCooldown_" + info.key] = week + PEER_SPY_BAD_WEEKS;
            var out = f.acMpSpyOut || (f.acMpSpyOut = []);
            out.push({ e: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), to: p.id, f: fine });
            while (out.length > PEER_SPY_KEEP) out.shift();
            _spyNotice("Spy exposed at " + p.name,
                "The operation failed. Your informant was caught inside {0}. Your studio paid ${1}, and ${2} of it goes to {0} in damages. {3} fans walked.".localize().format(p.name, fmtFans(PEER_SPY_OP + fine), fmtFans(fine), fmtFans(fans)));
            try { _mpApi().sendStateNow(); } catch (eS) {}
        }
        return true;
    }
    // Damages from studios that were caught spying on this one.
    function bookPeerSpies() {
        var m = _mpApi(), co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!m || !co) return;
        var me = (m.status() || {}).id;
        if (!me) return;
        if (!co.flags) co.flags = {};
        var booked = co.flags.acMpSpyBooked || (co.flags.acMpSpyBooked = {});
        m.getPeers().forEach(function (p) {
            ((p && p.state && p.state.spy) || []).forEach(function (e) {
                if (!e || e.to !== me || !e.e || booked[e.e]) return;
                booked[e.e] = 1;
                var amt = Math.max(0, Math.min(PEER_SPY_FINE, +e.f || 0));
                if (amt) co.adjustCash(amt, "Spy damages".localize());
                _spyNotice("Spy from " + p.name + " caught",
                    "Your security caught an informant from {0} inside the studio. {0} paid ${1} in damages to your studio.".localize().format(p.name, fmtFans(amt)));
            });
        });
    }
    function peerSpyHtml(p) {
        var info = peerSpyInfo(p);
        if (!info) return "";
        var esc = function (s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); };
        var head = esc("Corporate Espionage".localize()) + ": ";
        var line;
        if (info.used >= info.cap) line = esc("Cap reached for {0} ({1}/{2})".localize().format(p.name, info.used, info.cap));
        else if (info.wait) line = info.wait === 1 ? esc("1 week until available".localize()) : esc("{0} weeks until available".localize().format(info.wait));
        else if (!info.target) line = esc("{0} knows no topic you are missing.".localize().format(p.name));
        else {
            var armed = peerSpyArmed.id === p.id && Date.now() - peerSpyArmed.at < PEER_SPY_ARM_MS;
            line = esc("Target topic: {0}".localize().format(info.target.topic.name)) + " · " +
                esc("{0}% success".localize().format(Math.round(PEER_SPY_CHANCE * 100))) + " · " +
                esc("Cost: ${0}".localize().format(fmtFans(info.cost))) +
                (info.afford
                    ? '<span class="acMpPeerGames acMpSpyAct" data-act="spy" data-id="' + esc(p.id) + '">' +
                      esc((armed ? "Send the informant? Click again." : "Steal a Topic").localize()) + '</span>'
                    : " · " + esc("Insufficient funds (${0} required)".localize().format(fmtFans(info.cost))));
        }
        return '<div class="acMpPeerLast acMpSpyLine">' + head + line + '</div>';
    }
    // Two clicks: the first arms the link for PEER_SPY_ARM_MS.
    function peerSpyAct(act, id) {
        if (act !== "spy") return;
        if (peerSpyArmed.id === id && Date.now() - peerSpyArmed.at < PEER_SPY_ARM_MS) {
            peerSpyArmed = { id: null, at: 0 };
            performStealPeer(id);
        } else {
            peerSpyArmed = { id: id, at: Date.now() };
        }
    }
    var _spyHook = setInterval(function () {
        var m = _mpApi();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(_spyHook);
        m.addPart(function (co) {
            var ids = [];
            (co.topics || []).forEach(function (t) { if (t && t.id) ids.push(t.id); });
            return { tps: ids, spy: ((co.flags && co.flags.acMpSpyOut) || []).slice() };
        });
        var t = null;
        m.onChange(function () { if (t) return; t = setTimeout(function () { t = null; bookPeerSpies(); }, 300); });
    }, 200);
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { bookPeerSpies(); } catch (e) {} });
    ACM.mpSpy.CHANCE = PEER_SPY_CHANCE;
    ACM.mpSpy.FINE = PEER_SPY_FINE;
    ACM.mpSpy.TARGET_WEEKS = STEAL_TARGET_WEEKS;

    // ── Interactions Dialog ───────────────────────────────────────
    function performStealTopic(rival, $dlg) {
        var STEAL_COST   = getEspionageCost(); // scales with office level (50K base +100K/level)
        var OP_COST      = 20000;  // non-refundable cost even if caught
        var CAUGHT_FINE  = 75000;  // legal/damages on top of op cost if caught
        var FAN_LOSS_PCT = 0.04;   // 4% fan hit if caught
        var COOLDOWN_OK  = 24;     // weeks before can retry (success)
        var COOLDOWN_BAD = 52;     // weeks before can retry (caught)
        var MAX_STEALS   = 2;      // lifetime cap on successful steals

        try {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var currentWeek = null;
            try { currentWeek = company.currentWeek; } catch(e2) {}

            // Success chance by the studio's form (also in the R&D theft
            // below and in the Interactions card; keep the three in sync)
            var year = getYear();
            var successChance = ACM.luck.win(espionageChance(rival, year), company);
            var success = Math.random() < successChance;
            var flagKey = "acStealCooldown_" + rival.id;

            if (success) {
                var target = stealTargetFor(rival, company, currentWeek);
                var topic = target ? target.topic : null;
                company.adjustCash(-STEAL_COST, "Administrative Expenses".localize("label of expense for illegal activity"));
                company.flags[flagKey] = (currentWeek || 0) + COOLDOWN_OK;
                // Increment per-rival steal counter
                var rivalStealKey = "acStealFrom_" + rival.id;
                company.flags[rivalStealKey] = (company.flags[rivalStealKey] || 0) + 1;
                if (topic) {
                    company.topics.push(topic);
                    company.notifications.push(new Notification({
                        header: "Intel acquired from " + rival.name,
                        text:   "Your informant returned from {0} with classified research on \u201c{1}\u201d. The topic has been unlocked for your next game.".localize().format(rival.name, topic.name),
                        type:   "IndustryNews"
                    }));
                } else {
                    company.notifications.push(new Notification({
                        header: "Operation complete, no new intel",
                        text:   "Your informant completed the extraction from {0}, but they had nothing you haven\u2019t already researched. ${1} spent, nothing gained.".localize().format(rival.name, fmtFans(STEAL_COST)),
                        type:   "IndustryNews"
                    }));
                }
            } else {
                // Caught — charge op cost + fine, lose fans, rival gets small boost
                var totalLoss  = OP_COST + ACM.luck.cost(CAUGHT_FINE, company, 1000);
                var fanPenalty = Math.floor((company.fans || 0) * FAN_LOSS_PCT);
                company.adjustCash(-totalLoss, "Legal Expenses".localize());
                if (fanPenalty) company.adjustFans(-fanPenalty);
                company.flags[flagKey] = (currentWeek || 0) + COOLDOWN_BAD;
                // Rival gets a 5% fan boost — word gets around that they caught a spy
                if (!rivalAct("fans", rival, { m: 1.05 })) rival.fans = Math.floor(rival.fans * 1.05);
                company.notifications.push(new Notification({
                    header: "Spy exposed at " + rival.name,
                    text:   "The operation failed. Your informant was identified and removed from {0}\u2019s premises. Legal proceedings followed, costing your studio ${1} in damages. The story reached the trades. {2} fans walked.".localize().format(rival.name, fmtFans(totalLoss), fmtFans(fanPenalty)),
                    type:   "IndustryNews"
                }));
            }
        } catch(e) {}

        try { $dlg.remove(); } catch(e) {}
        try { $("#acRivalsOuter").remove(); } catch(e) {}
        try { $(".gdDialog-overlay, .gdDialog-wrapper").each(function() {
            if ($(this).find("#acRivalsOuter, #acRivalsInteractions").length) $(this).remove();
        }); } catch(e) {}
        try { $("#gameContainerWrapper").removeClass("popout-active").addClass("popout-inactive"); } catch(e) {}
        try { GameManager.resume(true); } catch(e) {}
    }

    // Industrial R&D Theft — independent of performStealTopic. Own cost
    // model (getResearchEspionageCost), own cooldown/cap save fields
    // (acResStealCooldown_ / acResStealFrom_).
    function performStealResearch(rival, $dlg) {
        var OP_COST      = 20000;  // non-refundable cost even if caught
        var CAUGHT_FINE  = 75000;  // legal/damages on top of op cost if caught
        var FAN_LOSS_PCT = 0.04;   // 4% fan hit if caught
        var COOLDOWN_OK  = 24;     // weeks before can retry (success)
        var COOLDOWN_BAD = 52;     // weeks before can retry (caught)

        try {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var currentWeek = null;
            try { currentWeek = company.currentWeek; } catch(e2) {}

            var cost    = getResearchEspionageCost();
            var pool    = getStealableResearch(company);
            var flagKey = "acResStealCooldown_" + rival.id;

            if (!pool.length) {
                // The pre-check greys the button on an empty pool. Guard here
                // too so a stale dialog never charges for an empty operation.
                company.notifications.push(new Notification({
                    header: "Operation aborted",
                    text:   "Your informant found nothing at {0} worth extracting. No funds were spent.".localize().format(rival.name),
                    type:   "IndustryNews"
                }));
            } else {
                var year = getYear();
                var successChance = ACM.luck.win(espionageChance(rival, year), company);
                var success = Math.random() < successChance;

                if (success) {
                    var item = pool.pickRandom();
                    company.adjustCash(-cost, "Administrative Expenses".localize("label of expense for illegal activity"));
                    company.flags[flagKey] = (currentWeek || 0) + COOLDOWN_OK;
                    var rivalStealKey = "acResStealFrom_" + rival.id;
                    company.flags[rivalStealKey] = (company.flags[rivalStealKey] || 0) + 1;

                    // Same mutation a normal research completion performs in
                    // codeNw.js: remove from availableResearch, push to
                    // researchCompleted, run the item's complete callback
                    // (sets feature flags for mod-custom research), then let
                    // any follow-on research unlock.
                    try { company.availableResearch.remove(item); } catch(eR) {}
                    try { company.researchCompleted.push(item); } catch(eP) {}
                    try { if (typeof item.complete === "function") item.complete(); } catch(eK) {}
                    try { Research.checkForNewResearch(); } catch(eN) {}
                    try { VisualsManager.updatePoints(); } catch(eV) {}

                    // Standard GDT research-complete notification, matching the
                    // codeNw.js garage-level path (type Others, research sound
                    // and icon), so the player gets the same confirmation they
                    // see when staff finish a research normally.
                    try {
                        var rcNote = new Notification({
                            header: "Research complete",
                            text:   "You have successfully researched '{0}'.".localize().format(item.name),
                            type:   "Others"
                        });
                        rcNote.sound = "research";
                        rcNote.volume = 0.3;
                        rcNote.previewImage = "./images/notificationIcons/icon_notification_research.png";
                        company.notifications.push(rcNote);
                    } catch(eRC) {}

                    company.notifications.push(new Notification({
                        header: "Intel acquired from " + rival.name,
                        text:   "Your informant returned from {0} with classified technical documents. {1} has been added to your completed research.".localize().format(rival.name, item.name),
                        type:   "IndustryNews"
                    }));
                } else {
                    var totalLoss  = OP_COST + ACM.luck.cost(CAUGHT_FINE, company, 1000);
                    var fanPenalty = Math.floor((company.fans || 0) * FAN_LOSS_PCT);
                    company.adjustCash(-totalLoss, "Legal Expenses".localize());
                    if (fanPenalty) company.adjustFans(-fanPenalty);
                    company.flags[flagKey] = (currentWeek || 0) + COOLDOWN_BAD;
                    if (!rivalAct("fans", rival, { m: 1.05 })) rival.fans = Math.floor(rival.fans * 1.05);
                    company.notifications.push(new Notification({
                        header: "Spy exposed at " + rival.name,
                        text:   "The operation failed. Your informant was caught copying research files at {0} and removed from the premises. Legal proceedings followed, costing your studio ${1} in damages. The story reached the trades. {2} fans walked.".localize().format(rival.name, fmtFans(totalLoss), fmtFans(fanPenalty)),
                        type:   "IndustryNews"
                    }));
                }
            }
        } catch(e) {}

        try { $dlg.remove(); } catch(e) {}
        try { $("#acRivalsOuter").remove(); } catch(e) {}
        try { $(".gdDialog-overlay, .gdDialog-wrapper").each(function() {
            if ($(this).find("#acRivalsOuter, #acRivalsInteractions").length) $(this).remove();
        }); } catch(e) {}
        try { $("#gameContainerWrapper").removeClass("popout-active").addClass("popout-inactive"); } catch(e) {}
        try { GameManager.resume(true); } catch(e) {}
    }

    // Shared close for the operations launched from the Interactions
    // dialog: drops both dialogs and the popout state, then resumes.
    function closeInteractionDialogs($dlg) {
        try { $dlg.remove(); } catch(e) {}
        try { $("#acRivalsOuter").remove(); } catch(e) {}
        try { $(".gdDialog-overlay, .gdDialog-wrapper").each(function() {
            if ($(this).find("#acRivalsOuter, #acRivalsInteractions").length) $(this).remove();
        }); } catch(e) {}
        try { $("#gameContainerWrapper").removeClass("popout-active").addClass("popout-inactive"); } catch(e) {}
        try { GameManager.resume(true); } catch(e) {}
    }

    // Smear campaign price: 1.5x the topic espionage price (office-level scaled).
    function getSmearCost() { return Math.round(getEspionageCost() * 1.5); }

    // Every studio has a price (2026-09-14, replaced the decline-phase gate).
    // A studio's trajectory no longer decides whether it can be bought, only
    // what it costs: the offer has to beat what the owners already have, so a
    // thriving studio is bought by out-spending it rather than by waiting for
    // it to fall. The two gates that remain are the ones a player can act on:
    // the studio must have existed for ACQ_MIN_AGE_YEARS, and the player must
    // have the cash.
    function isAcquirable(rival, year) {
        if (!rival || rival.bankrupt || !rival.introFired) return false;
        return (year - (rival.activeFrom || 0)) >= ACQ_MIN_AGE_YEARS;
    }
    // Price = ACQ_BASE plus the studio's own cash times a multiplier, plus a
    // per-fan price. The multiplier is what makes a healthy studio expensive:
    // owners at the top of their game want a premium over what they already
    // hold, while a studio that has lost most of its audience sells near its
    // cash value. Measured rival cash (five seeds): a median studio holds
    // ~60M at year 15 and ~590M at year 30, so a peak studio late in the game
    // runs well over a billion. That is deliberately out of reach except for
    // a player who has built an empire.
    function getAcquisitionPrice(rival) {
        var cash = Math.max(0, rival.revenue || 0);
        var fans = rival.fans || 0;
        // How much of its own audience the studio still holds: 1.0 at its
        // peak, falling as fans leave. A studio that never got going (no
        // meaningful peak) counts as struggling.
        var peak = rival.peakFans || 0;
        var health = peak > 0 ? Math.max(0, Math.min(1, fans / peak)) : 0;
        // Struggling studios sell at ACQ_MULT_LOW times their cash, studios
        // at their peak at ACQ_MULT_HIGH.
        var mult = ACQ_MULT_LOW + (ACQ_MULT_HIGH - ACQ_MULT_LOW) * health;
        // ACQ_BASE is added on top, not used as a floor: even a studio with
        // nothing left costs the price of taking it over.
        var raw = ACQ_BASE + cash * mult + fans * ACQ_FAN_PRICE;
        return Math.round(raw / 50000) * 50000;
    }
    // Fan share brought over by the purchase. A studio still holding its
    // audience keeps its fans loyal to its own brand, so fewer of them
    // follow; a fading studio's remaining fans move across more readily.
    function getAcquisitionFanShare(rival) {
        var peak = rival.peakFans || 0;
        var health = peak > 0 ? Math.max(0, Math.min(1, (rival.fans || 0) / peak)) : 0;
        return ACQ_FAN_SHARE_HIGH + (ACQ_FAN_SHARE_LOW - ACQ_FAN_SHARE_HIGH) * health;
    }

    // Smear Campaign: the rival's next release scores lower. A traced
    // campaign costs a fine and fans and hands the rival sympathy; every
    // SMEAR_SCANDAL_EVERY traced campaign is an industry scandal instead.
    function performSmear(rival, $dlg) {
        try {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var currentWeek = company.currentWeek || 0;
            var cost = getSmearCost();
            company.adjustCash(-cost, "PR Expenses".localize());
            company.flags["acSmearCooldown_" + rival.id] = currentWeek + SMEAR_COOLDOWN;
            company.flags.acSmearCount = (company.flags.acSmearCount || 0) + 1;
            if (Math.random() < ACM.luck.win(1 - SMEAR_BACKFIRE, company)) {
                if (!rivalAct("score", rival, { d: -SMEAR_SCORE_HIT })) rival.nextScoreBonus = (rival.nextScoreBonus || 0) - SMEAR_SCORE_HIT;
                company.notifications.push(new Notification({
                    header: "Press turns on " + rival.name,
                    text:   "Unflattering stories about {0}\u2019s next project are circulating in the trade press. Sources describe a troubled production and slipping targets. Reviewers are expected to approach the release with lowered expectations.".localize().format(rival.name),
                    type:   "Default",
                    image:  getRivalImageRef(rival)
                }));
            } else {
                var n = (company.flags.acSmearBackfires || 0) + 1;
                company.flags.acSmearBackfires = n;
                if (!rivalAct("fans", rival, { m: 1 + SMEAR_RIVAL_GAIN })) rival.fans = Math.floor(rival.fans * (1 + SMEAR_RIVAL_GAIN));
                if (n % SMEAR_SCANDAL_EVERY === 0) {
                    var scandalFans = Math.floor((company.fans || 0) * SMEAR_SCANDAL_FAN_LOSS);
                    var scandalCash = Math.floor(ACM.luck.cost(Math.max(SMEAR_SCANDAL_CASH_MIN, Math.floor(Math.max(0, company.cash || 0) * SMEAR_SCANDAL_CASH_SHARE)), company));
                    company.adjustCash(-scandalCash, "Scandal settlements".localize());
                    company.adjustFans(-scandalFans);
                    company.notifications.push(new Notification({
                        header: "Industry Scandal",
                        text:   "The trade press has had enough. With {0} smear campaigns now traced back to {1}, a long-form expos\u00e9 paints the company as one that attacks competitors instead of making games. Advertisers pull out, partners demand settlements worth ${2}, and {3} fans walk.".localize().format(n, company.name || "your studio".localize(), fmtFans(scandalCash), fmtFans(scandalFans)),
                        type:   "Events"
                    }));
                } else {
                    var fanPenalty = Math.floor((company.fans || 0) * SMEAR_FAN_LOSS);
                    var smearFine = ACM.luck.cost(SMEAR_FINE, company, 1000);
                    company.adjustCash(-smearFine, "Legal Expenses".localize());
                    company.adjustFans(-fanPenalty);
                    company.notifications.push(new Notification({
                        header: "Smear campaign traced to " + (company.name || "your studio"),
                        text:   "A journalist traced the negative stories about {0} back to a PR firm on your payroll. Their lawyers are involved, the story has made the rounds, and {0} comes out looking like the victim. Legal costs of ${1}, and {2} fans walked.".localize().format(rival.name, fmtFans(smearFine), fmtFans(fanPenalty)),
                        type:   "IndustryNews",
                        image:  getRivalImageRef(rival)
                    }));
                }
            }
        } catch(e) {}
        closeInteractionDialogs($dlg);
    }

    // Acquire Studio: the player buys a fading rival. The studio exits like
    // a wind-down (bankrupt + acquired, status "Acquired"); the buyer gets a
    // share of the fans, the genre history (getPlayerGenreScores), one
    // undiscovered topic and a fading back-catalog income (_tickAcquisitions).
    // The buyer's side of a purchase: a share of the fans, the genre
    // history, a topic and the back catalog income. Read from the studio
    // before its numbers are cleared.
    function grantAcquisition(company, rival, price) {
        if (!company.flags) company.flags = {};
        var week = company.currentWeek || 0;
        var fansIn = Math.floor((rival.fans || 0) * getAcquisitionFanShare(rival));
        company.adjustFans(fansIn);
        if (!company.flags.acAcquiredGenreScores) company.flags.acAcquiredGenreScores = {};
        for (var g in rival.genreScores) {
            if (!rival.genreScores.hasOwnProperty(g)) continue;
            company.flags.acAcquiredGenreScores[g] = (company.flags.acAcquiredGenreScores[g] || 0) + (rival.genreScores[g] || 0);
        }
        var topicName = null;
        try {
            var undiscovered = Topics.topics.except(company.topics).filter(function (x) {
                return !(ACM.topicInResearch && ACM.topicInResearch(x && x.id));
            });
            if (undiscovered && undiscovered.length) {
                var t = undiscovered.pickRandom();
                company.topics.push(t);
                topicName = t.name;
            }
        } catch (eT) {}
        var peak = Math.min(rival.peakFans || rival.fans || 0, 500000);
        var weekly = Math.round(peak * 0.03 * (rival.personality === "quality" ? 2 : 1));
        if (!company.flags.acAcquisitions) company.flags.acAcquisitions = [];
        company.flags.acAcquisitions.push({ id: rival.id, name: rival.name, week: week, weekly: weekly });
        company.notifications.push(new Notification({
            header: (company.name || "Your studio") + " acquires " + rival.name,
            text:   (topicName
                ? "{0} has completed the acquisition of {1} for ${2}. The studio\u2019s catalog and teams join your company, along with their research on \u201c{3}\u201d. {4} fans are expected to follow their favourite series over, and the back catalog will keep paying out for the next few years. Industry analysts call it the end of an era for {1}."
                : "{0} has completed the acquisition of {1} for ${2}. The studio\u2019s catalog and teams join your company. {4} fans are expected to follow their favourite series over, and the back catalog will keep paying out for the next few years. Industry analysts call it the end of an era for {1}."
            ).localize().format(company.name || "Your studio".localize(), rival.name, fmtFans(price), topicName || "", fmtFans(fansIn)),
            type:   "IndustryNews",
            image:  getRivalImageRef(rival)
        }));
        updateWidget();
    }
    // A shared studio is not bought on the spot: the offer is paid now and
    // the deal closes at New Year for every game in the room (applyBuy).
    function performAcquire(rival, $dlg) {
        try {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var year = getYear();
            var price = getAcquisitionPrice(rival);
            if (isAcquirable(rival, year) && (company.cash || 0) >= price) {
                if (refreshShare()) {
                    if (!pendingBuy(company, rival.id)) {
                        company.adjustCash(-price, "Acquisition of {0}".localize().format(rival.name));
                        rivalAct("buy", rival, { p: price });
                        var n = new Notification({
                            header: "Acquisition of " + rival.name,
                            text:   "Your offer of ${0} for {1} is on the table. The deal closes at New Year. If another studio in the room made its offer first, the money comes back.".localize().format(fmtFans(price), rival.name),
                            type:   "Default",
                            image:  getRivalImageRef(rival)
                        });
                        n._acDescApplied = true;
                        company.notifications.push(n);
                    }
                } else {
                    company.adjustCash(-price, "Acquisition of {0}".localize().format(rival.name));
                    grantAcquisition(company, rival, price);
                    rival.acquired = true;
                    rival.bankrupt = true;
                    rival.windDown = false;
                    rival.revenue = 0;
                    rival.afterglowWeeks = 0;
                    rival.loanDebt = 0;
                    rival.loanWeekly = 0;
                    updateWidget();
                }
            }
        } catch(e) {}
        closeInteractionDialogs($dlg);
    }

    function showInteractions(rival) {
        var STEAL_COST = getEspionageCost(); // scales with office level
        var cs       = getCardStyle();
        var txtColor = cs.txt;
        var subColor = cs.sub;
        var cardBg   = cs.interactionBg;
        var cardBrd  = cs.interactionBorder;
        var riskBg   = cs.dark ? "rgba(231,76,60,0.13)" : "rgba(231,76,60,0.07)";
        var btnClass = cs.tag ? "selectorButton whiteButton btn-tm-action btn-tm-action-light" : "selectorButton whiteButton";

        var company = null;
        try { company = GameManager.company; } catch(e) {}
        var cash = company ? (company.cash || 0) : 0;

        // Cooldown check (new system uses acStealCooldown_; also honour old acStolen_ flag as a one-time lock)
        var currentWeek = null;
        try { currentWeek = company && company.currentWeek; } catch(e) {}
        var flagKey      = "acStealCooldown_" + rival.id;
        var oldFlagKey   = "acStolen_" + rival.id;
        var cooldownUntil = (company && company.flags && company.flags[flagKey]) || 0;
        // Migrate: if old permanent flag is set but no cooldown recorded, treat as 24-week cooldown from week 0
        if (!cooldownUntil && company && company.flags && company.flags[oldFlagKey]) cooldownUntil = 24;
        var onCooldown = (currentWeek != null) ? (currentWeek < cooldownUntil) : (cooldownUntil > 0);
        var weeksLeft  = onCooldown ? Math.max(1, Math.ceil(cooldownUntil - (currentWeek || 0))) : 0;

        // Success chance by the studio's form
        var year = getYear();
        var tier = "steady";
        try { tier = rival.formTier(year); } catch (eT) {}
        var successPct = Math.round(espionageChance(rival, year) * 100);
        var chanceColor = successPct >= 90 ? "#27AE60" : successPct >= 80 ? "#E67E22" : "#E74C3C";

        var rivalStealKey = "acStealFrom_" + rival.id;
        var totalSteals  = (company && company.flags && company.flags[rivalStealKey]) || 0;
        var lifetimeCap  = 2;
        var capReached   = totalSteals >= lifetimeCap;
        var canAfford    = cash >= STEAL_COST;
        var stealTarget  = company ? stealTargetFor(rival, company, currentWeek) : null;
        var btnDisabled  = !canAfford || onCooldown || capReached || !stealTarget;

        // Four cards in a two-column grid: stacked in one column the dialog
        // outgrew a 768 px viewport. gdDialog opens plain windowBorder
        // elements with jQuery UI width "auto" (shrink-to-fit), and the
        // max-content width of a wrapping flex container is all its items
        // on one line, so the grid carries an explicit width and the dialog
        // a max-width; without them the dialog filled the whole screen
        // (industryprobe 2026-09-12).
        // Card strings are level-1 localized (translations.js); they are
        // HTML-escaped on the way in since a translation may carry "&".
        var esc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
        var L = function (s) { return esc(s.localize()); };
        var weeksStr = function (n) { return n === 1 ? L("1 week until available") : esc("{0} weeks until available".localize().format(n)); };
        // The labels kept their translated wording from the scheduled arcs:
        // "Peak rival" for a studio in strong form, "Decline rival" for one
        // slipping; a steady studio gets none.
        var tierRival = function (t) { return L(t === "strong" ? "Peak rival" : "Decline rival"); };
        var costStr = function (n) { return esc("Cost: ${0}".localize().format(fmtFans(n))); };
        var fundsStr = function (n) { return esc("Insufficient funds (${0} required)".localize().format(fmtFans(n))); };
        var priceTag = function (n) { return '&nbsp;&nbsp;<span style="font-size:8pt;opacity:0.75">($' + fmtFans(n) + ')</span>'; };
        // A long label, in another language or the one that names the price
        // again, would run out of the button: one line, as small as it needs
        // to be, and two lines when even that is not enough.
        var fitButton = function (el) {
            if (!el) return;
            try {
                el.style.fontSize = el.style.lineHeight = el.style.height = el.style.boxSizing = el.style.paddingTop = ""; el.style.whiteSpace = "nowrap";
                var c = window.getComputedStyle(el), full = parseFloat(c.fontSize), room = el.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight), r = document.createRange();
                r.selectNodeContents(el);
                var wide = r.getBoundingClientRect().width;
                if (!(room > 0) || wide <= room) return;
                var least = cs.tag ? 11 : 15, size = Math.max(least, Math.floor(full * room / wide));
                el.style.fontSize = size + "px";
                if (wide * size / full <= room + 2) return;
                el.style.whiteSpace = "normal";
                if (cs.tag) { el.style.lineHeight = Math.floor(el.clientHeight / 2) + "px"; return; }
                // The game's button has a set height: two lines in its middle.
                var high = el.offsetHeight, line = Math.round(size * 1.3);
                el.style.boxSizing = "border-box"; el.style.height = high + "px"; el.style.lineHeight = line + "px";
                el.style.paddingTop = Math.max(0, Math.floor((high - 2 - 2 * line) / 2)) + "px";
            } catch (e) {}
        };
        var DLG_W = 760, DLG_PAD = 28;
        var $dlg = $('<div id="acRivalsInteractions" class="windowBorder" style="width:' + DLG_W + 'px;max-width:' + DLG_W + 'px;padding:' + (cs.tag ? 0 : 5) + 'px ' + DLG_PAD + 'px 20px;box-sizing:border-box"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="' + (cs.tag ? 'margin:0 -' + DLG_PAD + 'px 18px' : 'margin-bottom:16px') + '">' + rival.name + ' - ' + L("Interactions") + '</div>');
        var $grid = $('<div style="display:flex;flex-wrap:wrap;justify-content:space-between;' + (cs.tag ? 'padding-top:14px;' : '') + 'width:' + (DLG_W - 2 * DLG_PAD) + 'px"></div>');
        var cardGeom = 'width:49%;box-sizing:border-box;';

        // ── Action card: Corporate Espionage ──────────────────
        var $card = $('<div style="' + cardGeom + 'background:' + cardBg + ';border:' + cardBrd + ';border-radius:' + (cs.tag ? '5px' : '0') + ';padding:16px 18px;margin-bottom:12px"></div>');
        $card.append('<div style="font-size:10.5pt;font-weight:bold;color:' + txtColor + ';margin-bottom:6px">' + L("Corporate Espionage") + '</div>');
        $card.append('<div style="font-size:8.5pt;color:' + subColor + ';line-height:1.6;margin-bottom:10px">' + esc("Plant an informant inside {0} to extract their next research topic. If your operative is caught, expect legal fees, bad press, and a year-long lockout.".localize().format(rival.name)) + '</div>');
        if (stealTarget) {
            var nextTarget = stealTarget.weeksLeft === 1 ? L("A new target next week") : esc("A new target in {0} weeks".localize().format(stealTarget.weeksLeft));
            $card.append('<div class="acStealTarget" style="font-size:9pt;color:' + txtColor + ';margin-bottom:8px"><b>' + esc("Target topic: {0}".localize().format(stealTarget.topic.name)) + '</b>' +
                '<span style="color:' + subColor + ';font-size:8pt">&nbsp;&nbsp;' + nextTarget + '</span></div>');
        } else {
            $card.append('<div class="acStealTarget" style="font-size:9pt;color:' + subColor + ';margin-bottom:8px">' + L("No topic left to steal") + '</div>');
        }

        var statusHtml;
        if (capReached) {
            statusHtml = '<span style="color:' + subColor + '">' + esc("Cap reached for {0} ({1}/{2})".localize().format(rival.name, totalSteals, lifetimeCap)) + '</span>';
        } else if (onCooldown) {
            statusHtml = '<span style="color:#E74C3C;font-weight:bold">\u23f3 ' + weeksStr(weeksLeft) + '</span>';
        } else if (!canAfford) {
            statusHtml = '<span style="color:#E74C3C">' + fundsStr(STEAL_COST) + '</span>';
        } else {
            statusHtml = '<span style="color:' + chanceColor + ';font-weight:bold">' + esc("{0}% success".localize().format(successPct)) + '</span>' +
                         '&nbsp;&nbsp;<span style="color:' + subColor + '">|</span>&nbsp;&nbsp;' +
                         '<span style="color:' + subColor + '">' + costStr(STEAL_COST) + '</span>' +
                         '&nbsp;&nbsp;<span style="color:' + subColor + '">' + esc("{0}/{1} used".localize().format(totalSteals, lifetimeCap)) + '</span>' +
                         (tier !== "steady" ? '&nbsp;&nbsp;<span style="color:' + subColor + '">' + tierRival(tier) + '</span>' : '');
        }
        $card.append('<div style="font-size:8.5pt;margin-bottom:14px">' + statusHtml + '</div>');

        var btnLabel = capReached
            ? L("Cap Reached for This Rival")
            : onCooldown
                ? L("On Cooldown")
                : L("Steal a Topic") + priceTag(STEAL_COST);
        var $btn = $('<div class="' + btnClass + '" id="acStealTopicBtn" style="width:auto;padding-left:20px;padding-right:20px;' + (btnDisabled ? 'opacity:0.4;pointer-events:none;' : '') + '">' + btnLabel + '</div>');
        $card.append($btn);
        $grid.append($card);

        // ── Action card: Industrial R&D Theft ─────────────────
        // Independent operation: own cost model, own cooldown/cap fields.
        var RES_COST         = getResearchEspionageCost();
        var resFlagKey       = "acResStealCooldown_" + rival.id;
        var resCooldownUntil = (company && company.flags && company.flags[resFlagKey]) || 0;
        var resOnCooldown    = (currentWeek != null) ? (currentWeek < resCooldownUntil) : (resCooldownUntil > 0);
        var resWeeksLeft     = resOnCooldown ? Math.max(1, Math.ceil(resCooldownUntil - (currentWeek || 0))) : 0;
        var resStealKey      = "acResStealFrom_" + rival.id;
        var resTotalSteals   = (company && company.flags && company.flags[resStealKey]) || 0;
        var resCapReached    = resTotalSteals >= lifetimeCap;
        var resPoolEmpty     = getStealableResearch(company).length === 0;
        var resCanAfford     = cash >= RES_COST;
        var resBtnDisabled   = !resCanAfford || resOnCooldown || resCapReached || resPoolEmpty;

        var $resCard = $('<div style="' + cardGeom + 'background:' + cardBg + ';border:' + cardBrd + ';border-radius:' + (cs.tag ? '5px' : '0') + ';padding:16px 18px;margin-bottom:12px"></div>');
        $resCard.append('<div style="font-size:10.5pt;font-weight:bold;color:' + txtColor + ';margin-bottom:6px">' + L("Industrial R&D Theft") + '</div>');
        $resCard.append('<div style="font-size:8.5pt;color:' + subColor + ';line-height:1.6;margin-bottom:10px">' + esc("Plant an informant inside {0} to copy one piece of technology you can currently research. If your operative is caught, expect legal fees, bad press, and a year-long lockout.".localize().format(rival.name)) + '</div>');

        var resStatusHtml;
        if (resCapReached) {
            resStatusHtml = '<span style="color:' + subColor + '">' + esc("Cap reached for {0} ({1}/{2})".localize().format(rival.name, resTotalSteals, lifetimeCap)) + '</span>';
        } else if (resPoolEmpty) {
            resStatusHtml = '<span style="color:' + subColor + '">' + L("Nothing to extract. This studio has no technology you are missing.") + '</span>';
        } else if (resOnCooldown) {
            resStatusHtml = '<span style="color:#E74C3C;font-weight:bold">⏳ ' + weeksStr(resWeeksLeft) + '</span>';
        } else if (!resCanAfford) {
            resStatusHtml = '<span style="color:#E74C3C">' + fundsStr(RES_COST) + '</span>';
        } else {
            resStatusHtml = '<span style="color:' + chanceColor + ';font-weight:bold">' + esc("{0}% success".localize().format(successPct)) + '</span>' +
                         '&nbsp;&nbsp;<span style="color:' + subColor + '">|</span>&nbsp;&nbsp;' +
                         '<span style="color:' + subColor + '">' + costStr(RES_COST) + '</span>' +
                         '&nbsp;&nbsp;<span style="color:' + subColor + '">' + esc("{0}/{1} used".localize().format(resTotalSteals, lifetimeCap)) + '</span>' +
                         (tier !== "steady" ? '&nbsp;&nbsp;<span style="color:' + subColor + '">' + tierRival(tier) + '</span>' : '');
        }
        $resCard.append('<div style="font-size:8.5pt;margin-bottom:14px">' + resStatusHtml + '</div>');

        var resBtnLabel = resCapReached
            ? L("Cap Reached for This Rival")
            : resPoolEmpty
                ? L("Nothing to Extract")
                : resOnCooldown
                    ? L("On Cooldown")
                    : L("Steal Technology") + priceTag(RES_COST);
        var $resBtn = $('<div class="' + btnClass + '" id="acStealResearchBtn" style="width:auto;padding-left:20px;padding-right:20px;' + (resBtnDisabled ? 'opacity:0.4;pointer-events:none;' : '') + '">' + resBtnLabel + '</div>');
        $resCard.append($resBtn);
        $grid.append($resCard);

        // ── Action card: Smear Campaign ───────────────────────
        var SMEAR_COST      = getSmearCost();
        var smearFlagKey    = "acSmearCooldown_" + rival.id;
        var smearUntil      = (company && company.flags && company.flags[smearFlagKey]) || 0;
        var smearOnCooldown = (currentWeek != null) ? (currentWeek < smearUntil) : (smearUntil > 0);
        var smearWeeksLeft  = smearOnCooldown ? Math.max(1, Math.ceil(smearUntil - (currentWeek || 0))) : 0;
        var smearCanAfford  = cash >= SMEAR_COST;
        var smearDisabled   = !smearCanAfford || smearOnCooldown;
        var smearExposed    = (company && company.flags && company.flags.acSmearBackfires) || 0;

        var $smearCard = $('<div style="' + cardGeom + 'background:' + cardBg + ';border:' + cardBrd + ';border-radius:' + (cs.tag ? '5px' : '0') + ';padding:16px 18px;margin-bottom:12px"></div>');
        $smearCard.append('<div style="font-size:10.5pt;font-weight:bold;color:' + txtColor + ';margin-bottom:6px">' + L("Smear Campaign") + '</div>');
        $smearCard.append('<div style="font-size:8.5pt;color:' + subColor + ';line-height:1.6;margin-bottom:10px">' + esc("Hire a PR firm to seed the trade press with unflattering stories about {0}\u2019s next project. Reviewers go in with lowered expectations and that release scores 1.0 lower. Three campaigns in ten are traced back to you, and every fifth exposed campaign becomes an industry scandal.".localize().format(rival.name)) + '</div>');
        var smearStatusHtml;
        if (smearOnCooldown) {
            smearStatusHtml = '<span style="color:#E74C3C;font-weight:bold">⏳ ' + weeksStr(smearWeeksLeft) + '</span>';
        } else if (!smearCanAfford) {
            smearStatusHtml = '<span style="color:#E74C3C">' + fundsStr(SMEAR_COST) + '</span>';
        } else {
            smearStatusHtml = '<span style="color:#E67E22;font-weight:bold">' + esc("{0}% success".localize().format(Math.round((1 - SMEAR_BACKFIRE) * 100))) + '</span>' +
                              '&nbsp;&nbsp;<span style="color:' + subColor + '">|</span>&nbsp;&nbsp;' +
                              '<span style="color:' + subColor + '">' + costStr(SMEAR_COST) + '</span>' +
                              '&nbsp;&nbsp;<span style="color:' + subColor + '">' + esc("{0} exposed so far".localize().format(smearExposed)) + '</span>';
        }
        $smearCard.append('<div style="font-size:8.5pt;margin-bottom:14px">' + smearStatusHtml + '</div>');
        var smearBtnLabel = smearOnCooldown
            ? L("On Cooldown")
            : L("Launch Campaign") + priceTag(SMEAR_COST);
        var $smearBtn = $('<div class="' + btnClass + '" id="acSmearBtn" style="width:auto;padding-left:20px;padding-right:20px;' + (smearDisabled ? 'opacity:0.4;pointer-events:none;' : '') + '">' + smearBtnLabel + '</div>');
        $smearCard.append($smearBtn);
        $grid.append($smearCard);

        // ── Action card: Acquire Studio ───────────────────────
        var acqEligible  = isAcquirable(rival, year);
        var ACQ_PRICE    = getAcquisitionPrice(rival);
        var acqCanAfford = cash >= ACQ_PRICE;
        // A shared studio with an offer on the table until New Year.
        var acqShared    = !!refreshShare();
        var acqPending   = acqShared && company ? pendingBuy(company, rival.id) : null;
        var acqDisabled  = !acqEligible || !acqCanAfford || !!acqPending;
        var acqShare     = getAcquisitionFanShare(rival);
        var acqFans      = Math.floor((rival.fans || 0) * acqShare);
        // Only reason a studio can be off the table now: it is too young.
        var acqWhyKey    = "Not for sale yet. {0} has only just started out.";

        var $acqCard = $('<div style="' + cardGeom + 'background:' + cardBg + ';border:' + cardBrd + ';border-radius:' + (cs.tag ? '5px' : '0') + ';padding:16px 18px;margin-bottom:12px"></div>');
        $acqCard.append('<div style="font-size:10.5pt;font-weight:bold;color:' + txtColor + ';margin-bottom:6px">' + L("Acquire Studio") + '</div>');
        $acqCard.append('<div style="font-size:8.5pt;color:' + subColor + ';line-height:1.6;margin-bottom:10px">' + esc("Buy {0} outright. You gain {1}% of their fans, their genre history on the leaderboards, one topic they have researched and you have not, and their back catalog income for the next five years. Their whole game catalog also opens up for your own sequels and remakes. The studio closes for good. Every studio has a price, but the owners want more than they already hold: the better they are doing, the more it takes.".localize().format(rival.name, Math.round(acqShare * 100))) + '</div>');
        if (acqShared) $acqCard.append('<div style="font-size:8.5pt;color:' + subColor + ';line-height:1.6;margin-bottom:10px">' + L("In this room the deal closes at New Year, and the first offer wins.") + '</div>');
        var acqStatusHtml;
        if (acqPending) {
            acqStatusHtml = '<span style="color:' + subColor + ';font-weight:bold">' + (acqPending.mine
                ? L("Offer made. The deal closes at New Year.")
                : esc("{0} has made an offer. The deal closes at New Year.".localize().format(acqPending.name || "?"))) + '</span>';
        } else if (!acqEligible) {
            acqStatusHtml = '<span style="color:' + subColor + '">' + esc(acqWhyKey.localize().format(rival.name)) + '</span>';
        } else if (!acqCanAfford) {
            acqStatusHtml = '<span style="color:#E74C3C">' + fundsStr(ACQ_PRICE) + '</span>';
        } else {
            acqStatusHtml = '<span style="color:#27AE60;font-weight:bold">' + L("For sale") + '</span>' +
                            '&nbsp;&nbsp;<span style="color:' + subColor + '">|</span>&nbsp;&nbsp;' +
                            '<span style="color:' + subColor + '">' + esc("Price: ${0}".localize().format(fmtFans(ACQ_PRICE))) + '</span>' +
                            '&nbsp;&nbsp;<span style="color:' + subColor + '">' + esc("+{0} fans".localize().format(fmtFans(acqFans))) + '</span>';
        }
        $acqCard.append('<div style="font-size:8.5pt;margin-bottom:14px">' + acqStatusHtml + '</div>');
        var acqBtnLabel = acqPending
            ? L("Offer Made")
            : !acqEligible
            ? L("Too Soon")
            : L("Acquire Studio") + priceTag(ACQ_PRICE);
        var $acqBtn = $('<div class="' + btnClass + '" id="acAcquireBtn" style="width:auto;padding-left:20px;padding-right:20px;' + (acqDisabled ? 'opacity:0.4;pointer-events:none;' : '') + '">' + acqBtnLabel + '</div>');
        $acqCard.append($acqBtn);
        $grid.append($acqCard);
        $dlg.append($grid);

        // Risk disclaimer shown when any operation with a downside is actionable
        if ((!onCooldown && !capReached && canAfford) ||
            (!resOnCooldown && !resCapReached && !resPoolEmpty && resCanAfford) ||
            !smearDisabled) {
            $dlg.append('<div style="font-size:8pt;color:#E74C3C;background:' + riskBg + ';border-radius:' + (cs.tag ? '5px' : '0') + ';padding:8px 12px;line-height:1.5">' +
                L("Exposure carries consequences your studio may not easily recover from. Proceed at your own discretion.") +
                '</div>');
        }

        $(document.body).append($dlg);
        $dlg.gdDialog({ popout: false, close: true, zIndex: 7600, onClose: function () { $dlg.remove(); } });
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch(eU) {}
        [$btn, $resBtn, $smearBtn, $acqBtn].forEach(function ($b) { fitButton($b[0]); });

        if (!btnDisabled) {
            $("#acStealTopicBtn").on("click", function () {
                acPlayBtnSound();
                performStealTopic(rival, $dlg);
            });
        }
        if (!resBtnDisabled) {
            $("#acStealResearchBtn").on("click", function () {
                acPlayBtnSound();
                performStealResearch(rival, $dlg);
            });
        }
        if (!smearDisabled) {
            $("#acSmearBtn").on("click", function () {
                acPlayBtnSound();
                performSmear(rival, $dlg);
            });
        }
        if (!acqDisabled) {
            // Two clicks: the first arms the button for a few seconds, the
            // second commits the purchase (the note-deletion pattern).
            var _acqArmed = null;
            $("#acAcquireBtn").on("click", function () {
                acPlayBtnSound();
                if (_acqArmed) {
                    clearTimeout(_acqArmed);
                    _acqArmed = null;
                    performAcquire(rival, $dlg);
                    return;
                }
                $(this).html(esc("Confirm: buy {0} for ${1}".localize().format(rival.name, fmtFans(ACQ_PRICE))));
                fitButton(this);
                _acqArmed = setTimeout(function () {
                    _acqArmed = null;
                    fitButton($("#acAcquireBtn").html(acqBtnLabel)[0]);
                }, 3000);
            });
        }
    }

    // ── Genre Rankings Dialog ─────────────────────────────────────
    // Completely custom cards: colored genre band on left, leaderboard on right
    function showGenreRankings() {
        $("#acRivalsGenre").remove();

        var year    = getYear();
        var pScores = getPlayerGenreScores();
        var pName   = "You".localize();
        try { pName = GameManager.company.name || pName; } catch(e) {}

        var $dlg = $('<div id="acRivalsGenre" class="windowBorder" style="display:none;width:580px;overflow:hidden"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + _escHtml("Genre Rankings".localize()) + '</div>');

        var $content = $('<div style="padding:0"></div>');
        var $slider  = $('<div class="gameHistorySliderContainer royalSlider rsDefaultInv" style="width:580px;height:340px"></div>');

        for (var gi = 0; gi < GENRES.length; gi++) {
            var genre   = GENRES[gi];
            var entries = [];

            if (pScores[genre] > 0)
                entries.push({ name: pName, score: pScores[genre], color: "#27AE60", isPlayer: true, games: 0 });

            for (var ri = 0; ri < rivals.length; ri++) {
                var r = rivals[ri];
                if (!r.isActive(year)) continue;
                // Use all-time genreScores (not limited to last 12 games)
                var rScore = (r.genreScores && r.genreScores[genre]) || 0;
                var rGames = 0;
                for (var rgi = 0; rgi < r.gameLog.length; rgi++) {
                    if (r.gameLog[rgi].genre === genre) rGames++;
                }
                if (rScore > 0) entries.push({ name: r.name.split(" ")[0], score: rScore, color: r.color, isPlayer: false, games: rGames });
            }
            entries.sort(function (a, b) { return b.score - a.score; });

            (function (genre, entries) {
                var gColor  = GENRE_COLOR[genre] || "#777";
                var gAbbr   = GENRE_ABBR[genre] || genre.substring(0, 2).toUpperCase();

                var cs = getCardStyle();
                var cardBg = cs.bg, cardBorder = cs.border, cardRadius = cs.radius;
                var $card = $('<div class="acRivalCard" style="width:580px;height:340px;background:' + cardBg + ';border:' + cardBorder + ';overflow:hidden;box-sizing:border-box;position:relative;display:table;table-layout:fixed;' + cardRadius + '"></div>');

                // ── LEFT: genre image + colored band ───────────────
                var gImgPath = GENRE_IMG[genre] || null;
                var $left = $('<div style="width:130px;height:340px;display:table-cell;vertical-align:middle;text-align:center;padding:14px;box-sizing:border-box;background:' + gColor + '"></div>');
                if (gImgPath) {
                    $left.append('<img src="' + gImgPath + '" style="width:80px;height:80px;object-fit:contain;display:block;margin:0 auto 12px">');
                } else {
                    $left.append('<div style="font-size:22pt;font-weight:bold;color:rgba(255,255,255,0.2);line-height:1;margin-bottom:12px">' + gAbbr + '</div>');
                }
                $left.append('<div style="font-size:13pt;font-weight:bold;color:white;line-height:1.2;word-wrap:break-word">' + genreLabel(genre) + '</div>');
                $card.append($left);

                // ── RIGHT: leaderboard ──────────────────────────────
                var $right = $('<div style="height:340px;display:table-cell;vertical-align:top;padding:16px 20px;box-sizing:border-box"></div>');
                $right.append('<div style="font-size:7.5pt;color:' + cs.sub + ';text-transform:uppercase;letter-spacing:0.07em;margin-bottom:10px">' + _escHtml("Industry Leaders".localize()) + '</div>');

                if (!entries.length) {
                    $right.append('<div style="font-size:10pt;color:' + cs.sub + ';font-style:italic;margin-top:20px">' + _escHtml("No one has released games in this genre yet.".localize()) + '</div>');
                } else {
                    var medals = ["#1", "#2", "#3", "#4", "#5"];
                    var fSizes = ["13pt","11pt","10pt","9pt","9pt"];
                    var maxShow = Math.min(entries.length, 5);
                    for (var k = 0; k < maxShow; k++) {
                        var e = entries[k];
                        var isTop = k === 0;
                        var fSize = fSizes[k] || "9pt";
                        var $row = $('<div style="display:table;width:100%;margin-bottom:' + (isTop ? '8' : '5') + 'px"></div>');
                        $row.append('<div style="display:table-cell;width:28px;font-size:' + fSize + ';font-weight:bold;color:' + cs.sub + ';vertical-align:middle">' + (medals[k] || ("#" + (k+1))) + '</div>');
                        var nameW = isTop ? "bold" : "normal";
                        $row.append('<div style="display:table-cell;font-size:' + fSize + ';font-weight:' + nameW + ';color:' + e.color + ';vertical-align:middle">' +
                            e.name + (e.isPlayer ? ' <span style="font-size:7pt;opacity:0.8">(' + _escHtml("You".localize()) + ')</span>' : '') + '</div>');
                        $row.append('<div style="display:table-cell;font-size:' + fSize + ';color:' + cs.sub + ';text-align:right;vertical-align:middle">' + _escHtml("{0} pts".localize().format(ACM.dec(e.score.toFixed(1)))) + '</div>');
                        $right.append($row);
                    }
                }
                // Competitor count at bottom
                var compText = entries.length === 1 ? "1 studio competing".localize() : "{0} studios competing".localize().format(entries.length);
                $right.append('<div style="position:absolute;bottom:12px;right:18px;font-size:7.5pt;color:' + cs.sub + '">' + _escHtml(compText) + '</div>');

                $card.append($right);
                $slider.append($card);
            })(genre, entries);
        }

        $content.append($slider);
        $dlg.append($content);
        $("body").append($dlg);
        $dlg.gdDialog({ popout: false, close: true, zIndex: 7500, onClose: function () { $dlg.remove(); } });
        $dlg.css({ overflow: 'hidden', borderRadius: isTagMod() ? '5px' : '0' }); // force clip after gdDialog init
        try {
            var $rs = $dlg.find(".royalSlider");
            $rs.css({ display: 'block', margin: '0 auto' });
            $rs.royalSlider({ arrowsNav: true, arrowsNavAutoHide: true, keyboardNavEnabled: true });
            $dlg.find(".royalSlider, .rsContent, .rsOverflow, .rsSlidesContainer, .rsMask").css("background", "transparent");
        } catch(e) {}
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch(eU) {}
    }

    // ── Main Rivals Dialog ────────────────────────────────────────
    // Completely custom cards: colored rank band on left, full studio info on right
    function openDialog() {
        $("#acRivalsOuter").remove();

        var year  = getYear();
        var pfans = GameManager.company.fans || 0;
        var active = rivals.filter(function (r) { return r.isActive(year); }).sort(function (a, b) { return b.fans - a.fans; });

        var $dlg = $('<div id="acRivalsOuter" class="windowBorder" style="display:none;width:580px;overflow:hidden;padding-bottom:12px"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + "Rival Studios".localize() + '</div>');

        var $content = $('<div id="acRivalsMainContent"></div>');
        var dialogStyle = getCardStyle();

        if (!active.length) {
            $content.append('<div style="padding:40px;text-align:center;color:' + dialogStyle.empty + ';font-style:italic">' + _escHtml("No active rival studios yet. Keep playing!".localize()) + '</div>');
        } else {
            var $slider = $('<div class="gameHistorySliderContainer royalSlider rsDefaultInv" style="width:580px;height:244px"></div>');

            for (var idx = 0; idx < active.length; idx++) {
                (function (r, rank) {
                    var form      = formInfo(r, year);
                    var lastGame  = r.gameLog.length ? r.gameLog[0] : null;
                    var ratio     = pfans > 0 ? (r.fans / pfans) : null;
                    var ratioStr  = ratio === null ? null
                                  : ratio >= 1.0              ? "{0}\u00d7 yours".localize().format(ACM.dec(ratio.toFixed(1)))
                                  : r.fans > 0                ? "you: {0}\u00d7".localize().format(ACM.dec((pfans / r.fans).toFixed(1)))
                                  :                             "you lead".localize();
                    if (ratioStr) ratioStr = _escHtml(ratioStr);
                    var pLabel    = personalityLabel(r.personality);

                    // Outer card: display:table
                    var cs = getCardStyle();
                    var cardBg = cs.bg, cardBorder = cs.border, cardRadius = cs.radius;
                    var txtColor = cs.txt, subColor = cs.sub;
                    var $card = $('<div data-rival-id="' + r.id + '" class="acRivalCard" style="width:580px;height:244px;background:' + cardBg + ';border:' + cardBorder + ';overflow:hidden;box-sizing:border-box;position:relative;display:table;table-layout:fixed;' + cardRadius + '"></div>');

                    // ── LEFT: colored rank band + logo ──────────────
                    var $left = $('<div style="width:120px;height:244px;display:table-cell;vertical-align:middle;text-align:center;padding:10px;box-sizing:border-box;background:' + r.color + '"></div>');
                    var logoFile = RIVAL_LOGO[r.id];
                    if (logoFile && typeof allconsoles2026_modPath !== 'undefined') {
                        $left.append('<img src="' + allconsoles2026_modPath + logoFile + '" style="width:72px;height:72px;object-fit:contain;display:block;margin:0 auto 6px;opacity:0.9">');
                    }
                    $left.append('<div style="font-size:24pt;font-weight:bold;color:rgba(255,255,255,0.95);line-height:1">#' + rank + '</div>');
                    if (ratioStr) {
                        $left.append('<div style="font-size:7.5pt;font-weight:bold;margin-top:10px;padding:3px 6px;background:rgba(0,0,0,0.2);color:rgba(255,255,255,0.9)">' + ratioStr + '</div>');
                    }
                    $card.append($left);

                    // ── RIGHT: studio details ───────────────────────
                    var $right = $('<div style="height:244px;display:table-cell;vertical-align:top;padding:16px 18px;box-sizing:border-box"></div>');
                    $right.append('<div style="font-size:14pt;font-weight:bold;color:' + r.color + ';margin-bottom:2px;line-height:1.2">' + r.name + '</div>');
                    // Subtitle: personality + genres
                    $right.append('<div style="font-size:8.5pt;color:' + subColor + ';margin-bottom:12px">' + genreList(r.genres) + '</div>');

                    var $stats = $('<div style="margin-bottom:10px"></div>');
                    $stats.append('<div style="margin-bottom:5px"><span style="font-size:8pt;color:' + subColor + '">' + _escHtml("Fans:".localize()) + ' </span><span style="font-size:12pt;font-weight:bold;color:' + txtColor + '">' + fmtFans(r.fans) + '</span></div>');
                    $stats.append('<div style="margin-bottom:5px"><span style="font-size:8pt;color:' + subColor + '">' + _escHtml("Revenue:".localize()) + ' </span><span style="font-size:12pt;font-weight:bold;color:' + ((r.revenue || 0) >= 0 ? cs.revColor : cs.negRevColor) + '">$' + fmtFans(r.revenue || 0) + '</span></div>');
                    $stats.append('<div style="margin-bottom:5px"><span style="font-size:8pt;color:' + subColor + '">' + _escHtml("Games released:".localize()) + ' </span><span style="font-size:12pt;font-weight:bold;color:' + txtColor + '">' + r.gameLog.length + '</span></div>');
                    if (lastGame) {
                        var lColor = scoreColor(lastGame.score, cs.dark);
                        $stats.append('<div style="margin-bottom:5px"><span style="font-size:8pt;color:' + subColor + '">' + _escHtml("Latest:".localize()) + ' </span><span style="font-size:9.5pt;color:' + lColor + '">' + lastGame.title + ' - ' + ACM.dec(lastGame.score.toFixed(1)) + '/10</span></div>');
                    }
                    // Form (FORM_*): the tier in colour and its latest cause.
                    var fColor = form.tier === "strong" ? cs.revColor : form.tier === "slipping" ? cs.negRevColor : txtColor;
                    var fEsc = function (s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); };
                    $stats.append('<div class="acRivalForm" style="margin-bottom:5px"><span style="font-size:8pt;color:' + subColor + '">' + fEsc("Form:".localize()) + ' </span>' +
                        '<span style="font-size:9.5pt;font-weight:bold;color:' + fColor + '">' + fEsc(form.label) + '</span>' +
                        (form.reason ? '<span style="font-size:8pt;color:' + subColor + '">&nbsp;&nbsp;' + fEsc(form.reason) + '</span>' : '') + '</div>');
                    $right.append($stats);

                    $card.append($right);
                    $slider.append($card);
                })(active[idx], idx + 1);
            }

            $content.append($slider);

            // Action buttons row
            var btnClass = dialogStyle.tag ? 'selectorButton whiteButton btn-tm-action btn-tm-action-light' : 'selectorButton whiteButton';
            $content.append('<div style="margin:8px 0 2px;padding:0 20px;display:flex;gap:6px"><div class="' + btnClass + '" id="acRivalsGameHistoryBtn" style="flex:1">' + "Game History".localize() + '</div><div class="' + btnClass + '" id="acRivalsGenreBtn" style="flex:1">' + "Genre Rankings".localize() + '</div><div class="' + btnClass + '" id="acRivalsInteractBtn" style="flex:1">' + "Interactions".localize() + '</div></div>');
        }

        // Upcoming studios section
        var upcoming = rivals.filter(function (r) { return year < r.activeFrom; });
        if (upcoming.length) {
            var upBorder = dialogStyle.upBorder;
            var upColor  = dialogStyle.upHeading;
            var upText   = dialogStyle.upText;
            $content.append('<div style="border-top:1px solid ' + upBorder + ';padding:6px 14px 2px;font-size:8.5pt;color:' + upColor + ';text-transform:uppercase;letter-spacing:0.05em">' + _escHtml("Upcoming Studios".localize()) + '</div>');
            for (var ui = 0; ui < upcoming.length; ui++) {
                var u = upcoming[ui];
                $content.append('<div style="padding:3px 16px;font-size:10pt;color:' + upText + '">' +
                    '<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + u.color + ';margin-right:8px;opacity:0.4;vertical-align:middle"></span>' +
                    u.name + ' <span style="font-size:9pt">(' + _escHtml("Year {0}".localize().format(u.activeFrom)) + ')</span></div>');
            }
        }

        // Former studios (closed, bankrupt or acquired) keep their full
        // release log; a click on the row opens the same history dialog as
        // the active cards, so an acquired catalog stays readable.
        var former = rivals.filter(function (r) { return r.bankrupt && r.introFired; });
        if (former.length) {
            var fBorder = dialogStyle.upBorder, fColor = dialogStyle.upHeading, fText = dialogStyle.upText;
            $content.append('<div style="border-top:1px solid ' + fBorder + ';padding:6px 14px 2px;font-size:8.5pt;color:' + fColor + ';text-transform:uppercase;letter-spacing:0.05em">' + "Former Studios".localize() + '</div>');
            for (var fi = 0; fi < former.length; fi++) {
                (function (f) {
                    var status = f.acquired ? "Acquired" : f.windDown ? "Closed" : "Bankrupt";
                    var n = f.gameLog ? f.gameLog.length : 0;
                    var nStr = n === 1 ? "1 game".localize() : "{0} games".localize().format(n);
                    var $row = $('<div class="acRivalFormerRow" style="padding:3px 16px;font-size:10pt;color:' + fText + ';cursor:pointer" title="' + "Game History".localize() + '"></div>');
                    $row.append('<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + f.color + ';margin-right:8px;opacity:0.4;vertical-align:middle"></span>' +
                        f.name + ' <span style="font-size:9pt">(' + status.localize() + ', ' + nStr + ')</span>');
                    $row.on("click", function () { acPlayBtnSound(); showGameHistory(f); });
                    $content.append($row);
                })(former[fi]);
            }
        }

        $dlg.append($content);
        $("body").append($dlg);
        // Pause the game while dialog is open
        try { GameManager.pause(true); } catch(e) {}
        $dlg.gdDialog({ popout: true, close: true, zIndex: 7400, onClose: function () { $dlg.remove(); try { GameManager.resume(true); } catch(e) {} } });
        $dlg.css({ overflow: 'hidden', borderRadius: isTagMod() ? '5px' : '0' }); // force clip after gdDialog init

        try {
            var $rs = $dlg.find(".royalSlider");
            $rs.css({ display: 'block', margin: '0 auto' });
            $rs.royalSlider({ arrowsNav: true, arrowsNavAutoHide: true, keyboardNavEnabled: true });
            // RoyalSlider injects inline background:white, reset to transparent
            $dlg.find(".royalSlider, .rsContent, .rsOverflow, .rsSlidesContainer, .rsMask").css("background", "transparent");
        } catch(e) {}
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch(eU) {}
        // A translated label longer than the button ("Clasificación por
        // género") wrapped onto a second line below it; the game's own
        // UI.maxFont shrinks it to one line, as vanilla does for its buttons.
        try {
            if (typeof UI !== "undefined" && UI.maxFont) {
                ["#acRivalsGameHistoryBtn", "#acRivalsGenreBtn", "#acRivalsInteractBtn"].forEach(function (sel) {
                    var $b = $dlg.find(sel);
                    if ($b.length && $b.width() > 0) UI.maxFont(null, $b, 16);
                });
            }
        } catch (eF) {}

        // Game History button: read data-rival-id from active slide
        $("#acRivalsGameHistoryBtn").on("click", function () {
            acPlayBtnSound();
            try {
                var slider = $dlg.find(".royalSlider").data("royalSlider");
                var $active;
                if (slider && slider.currSlide && slider.currSlide.holder) {
                    $active = $(slider.currSlide.holder);
                } else {
                    $active = $dlg.find(".rsContent").first();
                }
                var id = $active.find("[data-rival-id]").attr("data-rival-id") || $active.attr("data-rival-id");
                var found = null;
                for (var i = 0; i < rivals.length; i++) { if (rivals[i].id === id) { found = rivals[i]; break; } }
                if (found) {
                    showGameHistory(found);
                } else {
                    // Fallback: show first active rival
                    var act = rivals.filter(function (r) { return r.isActive(getYear()); });
                    if (act.length) showGameHistory(act[0]);
                }
            } catch(e) {
                var act2 = rivals.filter(function (r) { return r.isActive(getYear()); });
                if (act2.length) showGameHistory(act2[0]);
            }
        });

        $("#acRivalsGenreBtn").on("click", function () { acPlayBtnSound(); showGenreRankings(); });

        // Interactions button: same slide-resolver as Game History
        $("#acRivalsInteractBtn").on("click", function () {
            acPlayBtnSound();
            try {
                var slider = $dlg.find(".royalSlider").data("royalSlider");
                var $active = slider && slider.currSlide && slider.currSlide.holder
                    ? $(slider.currSlide.holder) : $dlg.find(".rsContent").first();
                var id = $active.find("[data-rival-id]").attr("data-rival-id") || $active.attr("data-rival-id");
                var found = null;
                for (var i = 0; i < rivals.length; i++) { if (rivals[i].id === id) { found = rivals[i]; break; } }
                if (!found) { var actR = rivals.filter(function(r){ return r.isActive(getYear()); }); found = actR[0] || null; }
                if (found) showInteractions(found);
            } catch(e) {}
        });
    }

    // ── Revenue & Wealth Pie Chart ────────────────────────────────
    var isRevenueOpen = false;

    function drawRevenuePie(canvas, groups, total) {
        var size = 280;
        var theme = getRivalTheme();
        canvas.width = size; canvas.height = size;
        var ctx = canvas.getContext("2d");
        var cx = size / 2, cy = size / 2, radius = size / 2 - 10;
        var start = -Math.PI / 2;
        ctx.clearRect(0, 0, size, size);
        if (!groups.length) {
            ctx.fillStyle = theme.empty;
            ctx.font = "14pt " + theme.font;
            ctx.textAlign = "center";
            ctx.fillText("No data yet".localize(), cx, cy);
            return;
        }
        for (var i = 0; i < groups.length; i++) {
            var g = groups[i];
            var slice = (g.value / total) * 2 * Math.PI;
            var end = start + slice;
            ctx.beginPath(); ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, start, end); ctx.closePath();
            ctx.fillStyle = g.color; ctx.fill();
            ctx.strokeStyle = theme.pieSeparator; ctx.lineWidth = 2; ctx.stroke();
            var pct = total > 0 ? g.value / total * 100 : 0;
            if (pct > 5) {
                var mid = start + slice / 2;
                var lx = cx + Math.cos(mid) * radius * 0.65;
                var ly = cy + Math.sin(mid) * radius * 0.65;
                ctx.fillStyle = "#fff";
                ctx.font = "bold 10pt " + theme.font;
                ctx.textAlign = "center"; ctx.textBaseline = "middle";
                ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 3;
                ctx.fillText(Math.round(pct) + "%", lx, ly);
                ctx.shadowBlur = 0;
            }
            start = end;
        }
    }

    function buildRevenueLegend(container, groups, total) {
        container.innerHTML = "";
        for (var i = 0; i < groups.length; i++) {
            var g = groups[i];
            var pct = ACM.dec(total > 0 ? (g.value / total * 100).toFixed(1) : "0.0");
            var item = document.createElement("div");
            item.className = "acLegendItem";
            var swatch = document.createElement("div");
            swatch.className = "acLegendColor";
            swatch.style.backgroundColor = g.color;
            var label = document.createElement("span");
            label.className = "acLegendLabel";
            label.textContent = g.isPlayer ? g.name + " (" + "You".localize() + ")" : g.name.split(" ")[0];
            var value = document.createElement("span");
            value.className = "acLegendValue";
            value.textContent = pct + "%";
            item.title = "$" + fmtFans(g.value);
            item.appendChild(swatch); item.appendChild(label); item.appendChild(value);
            container.appendChild(item);
        }
    }

    function showRevenueShare() {
        if (isRevenueOpen) return;
        if (typeof GameManager === "undefined" || !GameManager.company) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        isRevenueOpen = true;
        try { GameManager.pause(true); } catch(e) {}

        // Collect data. A frozen roster (switch off) is left out: the chart
        // then shows the player alone.
        var groups = [], total = 0;
        var shown = rivalsEnabled() ? rivals : [];
        for (var i = 0; i < shown.length; i++) {
            var r = shown[i];
            if (!r.revenue || r.revenue <= 0) continue;
            groups.push({ name: r.name, value: r.revenue, color: r.color, isPlayer: false });
            total += r.revenue;
        }
        try {
            var playerCash = GameManager.company.cash || 0;
            var playerName = GameManager.company.name || "You".localize();
            if (playerCash > 0) {
                groups.push({ name: playerName, value: playerCash, color: "#27AE60", isPlayer: true });
                total += playerCash;
            }
        } catch(e) {}
        groups.sort(function(a, b) { return b.value - a.value; });

        // Build overlay, reuses #acMarketShareWindow CSS (only one chart open at a time)
        var backdrop = document.createElement("div");
        backdrop.id = "acMarketShareBackdrop";
        var win = document.createElement("div");
        win.id = "acMarketShareWindow"; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

        var title = document.createElement("div");
        title.className = "acTitle";
        title.textContent = "Revenue & Wealth".localize();

        var chartArea = document.createElement("div");
        chartArea.id = "acRevenueChart";
        var canvas = document.createElement("canvas");
        var legend = document.createElement("div");
        legend.id = "acRevenueLegend";
        chartArea.appendChild(canvas); chartArea.appendChild(legend);

        var note = document.createElement("div");
        note.style.cssText = "text-align:center;font-size:8.5pt;opacity:0.5;padding-bottom:4px";
        note.textContent = "Rival wealth = recent net revenue. Your wealth = current cash balance.".localize();

        var closeBtn = document.createElement("button");
        closeBtn.className = "acCloseBtn";
        closeBtn.textContent = "Close".localize();

        win.appendChild(title); win.appendChild(chartArea);
        win.appendChild(note); win.appendChild(closeBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });
        document.body.appendChild(backdrop); document.body.appendChild(win);

        drawRevenuePie(canvas, groups, total);
        buildRevenueLegend(legend, groups, total);

        requestAnimationFrame(function() {
            requestAnimationFrame(function() { win.classList.add("acShow"); });
        });

        function close() {
            win.classList.remove("acShow"); win.classList.add("acHide");
            document.removeEventListener('keydown', onEsc);
            setTimeout(function() {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                isRevenueOpen = false;
                try { GameManager.resume(true); } catch(e) {}
            }, 150);
        }
        // ESC closes the window (mirrors marketShare.js's pattern).
        // stopPropagation so the keypress doesn't bubble up to the
        // vanilla ESC menu and open it underneath.
        function onEsc(e) {
            if (e.keyCode === 27) {
                e.stopPropagation();
                close();
            }
        }
        document.addEventListener('keydown', onEsc);
        closeBtn.onclick = function() { acPlayBtnSound(); close(); };
        backdrop.onclick = close;
    }

    // ── Rival Fans line chart ─────────────────────────────────────
    // One point per displayed year from each studio's history (sampled at
    // the year turn in the weekly sweep) plus the live value for the
    // current year. Dead studios stop sampling, so their line ends there.
    var isFansChartOpen = false;

    function niceStep(maxVal, ticks) {
        var raw = Math.max(1, maxVal / ticks);
        var mag = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10));
        var norm = raw / mag;
        return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    }

    function drawFansChart(canvas, series, theme) {
        var W = 720, H = 320, padL = 66, padR = 18, padT = 14, padB = 32;
        canvas.width = W; canvas.height = H;
        var ctx = canvas.getContext("2d");
        ctx.clearRect(0, 0, W, H);
        var minY = Infinity, maxY = -Infinity, maxFans = 0;
        for (var s = 0; s < series.length; s++) {
            var pts = series[s].points;
            for (var p = 0; p < pts.length; p++) {
                if (pts[p].y < minY) minY = pts[p].y;
                if (pts[p].y > maxY) maxY = pts[p].y;
                if (pts[p].fans > maxFans) maxFans = pts[p].fans;
            }
        }
        if (!isFinite(minY) || maxY <= minY) {
            ctx.fillStyle = theme.empty;
            ctx.font = "12pt " + theme.font;
            ctx.textAlign = "center"; ctx.textBaseline = "middle";
            ctx.fillText("Not enough history yet. One point is added per year.".localize(), W / 2, H / 2);
            return;
        }
        var step = niceStep(Math.max(1000, maxFans), 5);
        var top = Math.max(step, Math.ceil(maxFans / step) * step);
        var xOf = function (y) { return padL + (y - minY) / (maxY - minY) * (W - padL - padR); };
        var yOf = function (f) { return padT + (1 - f / top) * (H - padT - padB); };
        ctx.lineWidth = 1;
        ctx.strokeStyle = theme.innerBorder;
        ctx.fillStyle = theme.secondary;
        ctx.font = "9pt " + theme.font;
        ctx.textAlign = "right"; ctx.textBaseline = "middle";
        for (var v = 0; v <= top; v += step) {
            var gy = Math.round(yOf(v)) + 0.5;
            ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(W - padR, gy); ctx.stroke();
            ctx.fillText(fmtFans(v), padL - 8, gy);
        }
        var every = Math.max(1, Math.ceil((maxY - minY) / 12));
        var yLabel = "Y{0}".localize();
        ctx.textAlign = "center"; ctx.textBaseline = "top";
        for (var yr = minY; yr <= maxY; yr++) {
            if ((yr - minY) % every !== 0) continue;
            ctx.fillText(yLabel.format(yr), xOf(yr), H - padB + 8);
        }
        ctx.lineJoin = "round"; ctx.lineCap = "round";
        for (var i = 0; i < series.length; i++) {
            var sr = series[i];
            if (!sr.points.length) continue;
            ctx.strokeStyle = sr.color;
            ctx.lineWidth = sr.isPlayer ? 3 : 2;
            ctx.beginPath();
            for (var k = 0; k < sr.points.length; k++) {
                var px = xOf(sr.points[k].y), py = yOf(sr.points[k].fans);
                if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
            var last = sr.points[sr.points.length - 1];
            ctx.fillStyle = sr.color;
            ctx.beginPath();
            ctx.arc(xOf(last.y), yOf(last.fans), sr.isPlayer ? 4 : 3, 0, Math.PI * 2);
            ctx.fill();
        }
    }

    function showRivalFansChart() {
        if (isFansChartOpen) return;
        if (typeof GameManager === "undefined" || !GameManager.company) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        isFansChartOpen = true;
        try { GameManager.pause(true); } catch(e) {}

        var company = GameManager.company;
        var year = getYear();
        var theme = getRivalTheme();
        var series = [];
        var ph = (company.flags && company.flags.acFanHistory) || [];
        var ppts = ph.map(function (h) { return { y: h.y, fans: h.fans || 0 }; });
        ppts.push({ y: year, fans: company.fans || 0 });
        series.push({ name: company.name || "You".localize(), color: "#27AE60", points: ppts, isPlayer: true, note: "" });
        // Multiplayer studios: their own year history plus the live value at
        // the year they are in. Drawn before the AI studios.
        var mpPeers = [];
        try { if (window.ACM && ACM.mp) mpPeers = ACM.mp.getPeers(); } catch (eMp) {}
        for (var m = 0; m < mpPeers.length; m++) {
            var pr = mpPeers[m];
            var mpts = (pr.hist || []).map(function (h) { return { y: h.y, fans: h.fans || 0 }; });
            if (pr.year && (!mpts.length || mpts[mpts.length - 1].y < pr.year)) mpts.push({ y: pr.year, fans: pr.fans || 0 });
            if (!mpts.length) continue;
            series.push({ name: pr.name, color: pr.color, points: mpts, isPlayer: false, isPeer: true, note: pr.online ? "" : "offline" });
        }
        for (var i = 0; i < rivals.length; i++) {
            if (!rivalsEnabled()) break;
            var r = rivals[i];
            if (!r.introFired) continue;
            var pts = (r.history || []).map(function (h) { return { y: h.y, fans: h.fans || 0 }; });
            if (r.isActive(year)) pts.push({ y: year, fans: r.fans || 0 });
            if (!pts.length) continue;
            series.push({ name: r.name, color: r.color, points: pts, isPlayer: false,
                          note: r.acquired ? "acquired" : r.bankrupt ? (r.windDown ? "closed" : "bankrupt") : "" });
        }

        // Reuses the Market Share window frame (one chart open at a time).
        var backdrop = document.createElement("div");
        backdrop.id = "acMarketShareBackdrop";
        var win = document.createElement("div");
        win.id = "acMarketShareWindow";
        win.style.width = "780px";
        if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

        var title = document.createElement("div");
        title.className = "acTitle";
        title.textContent = "Rival Fans".localize();

        var chartArea = document.createElement("div");
        chartArea.id = "acRivalFansChart";
        chartArea.style.cssText = "padding:10px 15px 4px";
        var canvas = document.createElement("canvas");
        canvas.style.cssText = "display:block;margin:0 auto";
        chartArea.appendChild(canvas);

        var legend = document.createElement("div");
        legend.id = "acRivalFansLegend";
        legend.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;padding:4px 24px 6px;font-size:10pt";
        for (var s = 0; s < series.length; s++) {
            var sr = series[s];
            var item = document.createElement("div");
            item.className = "acLegendItem";
            item.style.cssText = "margin:3px 10px";
            var swatch = document.createElement("div");
            swatch.className = "acLegendColor";
            swatch.style.backgroundColor = sr.color;
            var label = document.createElement("span");
            label.className = "acLegendLabel";
            label.textContent = (sr.isPlayer ? sr.name + " (" + "You".localize() + ")" : sr.isPeer ? sr.name : sr.name.split(" ")[0]) + (sr.note ? " (" + sr.note.localize() + ")" : "");
            var value = document.createElement("span");
            value.className = "acLegendValue";
            value.textContent = fmtFans(sr.points[sr.points.length - 1].fans);
            item.appendChild(swatch); item.appendChild(label); item.appendChild(value);
            legend.appendChild(item);
        }

        var note = document.createElement("div");
        note.style.cssText = "text-align:center;font-size:8.5pt;opacity:0.5;padding-bottom:4px";
        note.textContent = "Fans at the turn of each year. A line ends where a studio closed.".localize();

        var closeBtn = document.createElement("button");
        closeBtn.className = "acCloseBtn";
        closeBtn.textContent = "Close".localize();

        win.appendChild(title); win.appendChild(chartArea); win.appendChild(legend);
        win.appendChild(note); win.appendChild(closeBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });
        document.body.appendChild(backdrop); document.body.appendChild(win);

        drawFansChart(canvas, series, theme);

        requestAnimationFrame(function() {
            requestAnimationFrame(function() { win.classList.add("acShow"); });
        });

        function close() {
            win.classList.remove("acShow"); win.classList.add("acHide");
            document.removeEventListener('keydown', onEsc);
            setTimeout(function() {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                isFansChartOpen = false;
                try { GameManager.resume(true); } catch(e) {}
            }, 150);
        }
        function onEsc(e) {
            if (e.keyCode === 27) {
                e.stopPropagation();
                close();
            }
        }
        document.addEventListener('keydown', onEsc);
        closeBtn.onclick = function() { acPlayBtnSound(); close(); };
        backdrop.onclick = close;
    }
    // Exposed for the Charts menu in marketShare.js
    // Also without the AI rivals when a multiplayer room has other studios.
    window.acShowRivalFansChart = function () {
        var mpPeers = false;
        try { mpPeers = !!(window.ACM && ACM.mp && ACM.mp.hasPeers()); } catch (e) {}
        if (rivalsEnabled() || mpPeers) showRivalFansChart();
    };

    // ── Sidebar ───────────────────────────────────────────────────
    function addButton() {
        var sidebar = document.getElementById("acSidebar");
        if (!sidebar) return;

        // Idempotent: drop any existing button/widget first so a sidebar-rebuild
        // race cannot stack a second copy in the same sidebar. The removal runs
        // before the enabled check so toggling off mid-session clears the
        // button on the next sidebar guard tick instead of leaving a dead one.
        var oldBtn = document.getElementById("acRivalsBtn");
        if (oldBtn && oldBtn.parentNode) oldBtn.parentNode.removeChild(oldBtn);
        var oldWidget = document.getElementById("acRivalsWidget");
        if (oldWidget && oldWidget.parentNode) oldWidget.parentNode.removeChild(oldWidget);
        if (!rivalsEnabled()) return;

        // Main rivals button: "#" symbol (no emoji, emojis render as squares in NW.js)
        var btn = document.createElement("div");
        btn.className   = "acSidebarBtn";
        btn.id          = "acRivalsBtn";
        btn.title       = "Rival Studios".localize();
        btn.textContent = "#";
        btn.onclick     = function() {
            acPlayBtnSound();
            if (document.getElementById("acRivalsOuter")) {
                // Use jQuery UI's dialog("close") instead of manual DOM removal.
                // gdDialog's close handler is what removes the 'popout-active' CSS class
                // from #gameContainerWrapper, which is the actual zoom-restore mechanism.
                // Removing the element directly bypasses this handler entirely.
                try {
                    $("#acRivalsOuter").dialog("close");
                } catch(e) {
                    // Fallback if jQuery UI dialog is already destroyed
                    try { $("#gameContainerWrapper").removeClass("popout-active").addClass("popout-inactive"); } catch(e2) {}
                    try { $("#acRivalsOuter").remove(); } catch(e2) {}
                    try { GameManager.resume(true); } catch(e2) {}
                }
            } else {
                openDialog();
            }
        };

        // Mini widget below the button showing current rank + genre lead
        var widget = document.createElement("div");
        widget.id = "acRivalsWidget";
        // No inline styling: rivals.css owns the frame in all three themes.
        // Inline cssText here used to beat the body.acTagMod rules, which
        // kept the widget vanilla-cream on TAG's light and dark themes.

        sidebar.appendChild(btn);
        sidebar.appendChild(widget);
    }

    // ── Crash Damage ──────────────────────────────────────────────
    // Called by events.js's crash-consequences event.
    // Active rivals lose fans and revenue proportional to their exposure.
    // Bigger studios (more fans) lose more fans, earlier rivals lose more.
    // Ambient rival news (releases, milestones, talent moves, closures) is
    // routed through this gate so the "Rival Studio Notifications" toggle in
    // the ACM settings tab can silence it. Espionage results and decision
    // follow-ups bypass the gate: they are direct feedback on a player-
    // initiated action.
    // The player's games named in rival notices: the newest release, the
    // biggest hit, the best-rated game in a genre, or the newest game on a
    // platform maker's hardware. "" when there is none.
    function _playerGames(company) {
        return ((company && company.gameLog) || []).filter(function (g) { return g && g.title && !(g.flags && g.flags.isExtensionPack); });
    }
    function _playerLatestTitle(company) {
        var l = _playerGames(company);
        return l.length ? l[l.length - 1].title : "";
    }
    function _playerBiggestHitTitle(company) {
        var best = null;
        _playerGames(company).forEach(function (g) { if (!best || (g.totalSalesCash || 0) > (best.totalSalesCash || 0)) best = g; });
        return best ? best.title : "";
    }
    function _playerBestInGenre(company, genreId) {
        var best = null, bestScore = -1;
        _playerGames(company).forEach(function (g) {
            var inGenre = (g.genre && g.genre.id === genreId) || (g.secondGenre && g.secondGenre.id === genreId);
            if (!inGenre) return;
            var s = (window.ACM && ACM.getAverageGameScore) ? ACM.getAverageGameScore(g) : (g.score || 0);
            if (s > bestScore) { best = g; bestScore = s; }
        });
        return best ? best.title : "";
    }
    function _playerLatestOnMaker(company, makerKey) {
        var l = _playerGames(company);
        if (!makerKey || !window.ACM || !ACM.partners || !ACM.partners.makerOf) return "";
        for (var i = l.length - 1; i >= 0; i--) {
            var plats = l[i].platforms || [];
            for (var k = 0; k < plats.length; k++) {
                var m = null;
                try { m = ACM.partners.makerOf(plats[k]); } catch (e) {}
                if (m && m.key === makerKey) return l[i].title;
            }
        }
        return "";
    }

    function _pushRivalNews(notif) {
        try {
            var s = GDT.getDataStore('allconsoles2026').settings;
            if (s && s['rival-notifications'] === false) return;
        } catch (e) {}
        try {
            var co = GameManager.company;
            if (co && co.notifications) co.notifications.push(notif);
        } catch (e2) {}
    }

    // events.js calls this when its crash consequences event comes, a
    // random event in a different week in each game; shared studios take
    // the damage on the date instead (sharedDates, internal = true).
    function applyCrashDamage(internal) {
        if (!rivalsEnabled()) return;
        if (internal !== true && refreshShare()) return;
        try {
            var year = getYear();
            for (var i = 0; i < rivals.length; i++) {
                var r = rivals[i];
                if (!r.isActive(year)) continue;
                // Fan loss: 6-15% depending on form (a studio in strong form
                // has the most exposed audience)
                var tier = "steady";
                try { tier = r.formTier(year); } catch (eT) {}
                var fanLossPct = tier === "strong" ? 0.15 : tier === "steady" ? 0.10 : 0.06;
                var fanLoss    = Math.floor(r.fans * fanLossPct);
                // Revenue loss: 20% — industry revenue contracts but recoverable.
                // Lowered from 30%: the 2026-07 balance package was Monte
                // Carlo-tuned without crash damage, so the live hit is kept
                // milder than the original to stay near the simulated
                // survival numbers.
                var revLoss    = Math.floor(r.revenue * 0.20);
                r.fans         = Math.max(0, r.fans - fanLoss);
                r.revenue      = Math.max(0, r.revenue - revLoss);
                r.afterglowWeeks = 0; // all residual sales dry up
            }
        } catch(e) {}
    }
    // Expose so events.js can call it at the right moment
    window.acApplyCrashDamage = applyCrashDamage;
    // Expose for achievements.js rivalry check (and every other file that
    // reads the roster). Empty while the switch is off, even when a frozen
    // roster is held in memory.
    // With shared studios it returns copies, built again once the studios
    // have moved (_rosterVer, bumped around each week's step) or the roster
    // was replaced. A mod that writes to the studios it gets here (Franchises
    // adds its own games, series and money) changes them in its own game
    // only, so the games in a room would part ways until the next New Year's
    // comparison took the reference roster back. The copies are built
    // outside the seeded stream: the constructor draws random numbers.
    var _copies = null, _copiesOf = null, _copiesVer = -1;
    function rosterCopies() {
        if (_copies && _copiesOf === rivals && _copiesVer === _rosterVer) return _copies;
        var keep = _rng, out = [];
        _rng = null;
        try {
            for (var i = 0; i < rivals.length; i++) {
                var c = null;
                try { c = rivals[i] ? Rival.load(JSON.parse(JSON.stringify(rivals[i].save()))) : null; } catch (e) { c = null; }
                if (c) out.push(c);
            }
        } finally { _rng = keep; }
        _copies = out; _copiesOf = rivals; _copiesVer = _rosterVer;
        return out;
    }
    window.acGetRivals = function () {
        if (!rivalsEnabled()) return [];
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        return sharedOn(co) ? rosterCopies() : rivals;
    };

    // ── Shared studios: the room's side ───────────────────────────
    // Snapshot keys: ais the seed (the room code), ail the ledger entries
    // from the year before on, air this game's roster for the coming New
    // Year once the year's last week is done.
    function sharePart(co) {
        if (!sharedOn(co)) return {};
        refreshShare();
        var y = Math.floor(simWeek() / 48), ail = [];
        (co.flags.acRvLedger || []).forEach(function (x) { if (x && x.e >= y - 1) ail.push(x); });
        var out = { ais: co.flags.acRvShare.seed, ail: ail };
        var rv = currentRv();
        if (rv) out.air = rv;
        return out;
    }
    // New Year sync (multiplayer.js) counts a sharing studio as arrived
    // only once its roster for the coming year is here.
    function arrivalGate(peer, year) {
        if (!refreshShare()) return true;
        var s = (peer && peer.state) || {};
        if (!s.ais || String(s.ais) !== _share.seed) return true;
        return !!(s.air && s.air.y >= year);
    }
    // Leaving the room: the player's own entries that have not reached their
    // New Year yet take effect now, and the studios are this game's own from
    // here on.
    function endShare(co) {
        try {
            if (!co || !co.flags || !co.flags.acRvShare || !refreshShare()) return;
            var me = myStudioId(co), done = co.flags.acRvApplied || 0;
            (co.flags.acRvLedger || []).forEach(function (x) {
                if (x && x.e > done) { try { applyAction(co, { x: x, sid: me, mine: true }); } catch (eA) {} }
            });
            co.flags.acRvLedger = [];
            co.flags.acRvShare.off = true;
        } catch (e) {}
        refreshShare();
        updateWidget();
    }
    var _mpHookTimer = setInterval(function () {
        var m = window.ACM && ACM.mp;
        if (!m) return;
        clearInterval(_mpHookTimer);
        if (typeof m.addPart === "function") m.addPart(sharePart);
        if (typeof m.addArrivalGate === "function") m.addArrivalGate(arrivalGate);
        if (typeof m.leave === "function" && !m.leave._acRvShare) {
            var origLeave = m.leave;
            m.leave = function () {
                try { endShare(GameManager.company); } catch (e) {}
                return origLeave.apply(this, arguments);
            };
            m.leave._acRvShare = true;
        }
    }, 200);
    // A mod that replaced General.proceedOneWeek after this file loaded.
    GDT.on(GDT.eventKeys.mod.allLoaded, wrapProceed);

    ACM.rivalShare = {
        // True while this game shares its studios with its room.
        on: function () { return !!refreshShare(); },
        // mpNewGame.js, right after the company is made and before its first
        // week: the room's code seeds the studios.
        begin: function (code) {
            var co = GameManager.company;
            if (!co || !co.flags || !rivalsEnabled(co) || !code) return false;
            co.flags.acRvShare = { seed: String(code).toUpperCase(), v: 1 };
            co.flags.acRvLedger = [];
            co.flags.acRvApplied = 0;
            _rvOut = null;
            _rvDriftNoted = false;
            createDefault(getYear());
            updateWidget();
            return !!_share;
        },
        // Money a player pays a studio (engineLicences.js); false when the
        // studios are not shared and the caller pays the studio itself.
        credit: rivalCredit,
        // For the probes: the roster's hash, the ledger and the roster sent.
        state: function () {
            refreshShare();
            var co = GameManager.company, f = (co && co.flags) || {};
            return { on: !!_share, seed: _share ? _share.seed : null, hash: textHash(canonJson(rosterBlock())),
                     sent: _rvOut ? { y: _rvOut.y, h: _rvOut.h, z: _rvOut.z.length } : null,
                     ledger: (f.acRvLedger || []).slice(), applied: f.acRvApplied || 0, lastApplied: _lastApplied,
                     gen: _shState.gen, crash: !!_shState.crash, drift: _rvDriftNoted, me: co ? myStudioId(co) : "" };
        },
        pendingBuy: function (rivalId) { var co = GameManager.company; return co ? pendingBuy(co, rivalId) : null; },
        end: function () { endShare(GameManager.company); },
        // For the probes: an action on a studio, and an offer made as if
        // another studio's offer had not arrived yet (the race the
        // Acquire button cannot rule out). Returns the price paid.
        act: function (kind, rivalId, data) { return rivalAct(kind, rivalById(rivalId), data || {}); },
        offer: function (rivalId) {
            var co = GameManager.company, r = rivalById(rivalId);
            if (!co || !r || !refreshShare()) return 0;
            var price = getAcquisitionPrice(r);
            co.adjustCash(-price, "Acquisition of {0}".localize().format(r.name));
            rivalAct("buy", r, { p: price });
            return price;
        }
    };
    // The roster draw and the entry of a waiting studio. enter(force) runs
    // the year-turn check now; force skips ENTRY_CHANCE (for the probe).
    ACM.rivalRoster = {
        size: ROSTER_SIZE,
        ids: function () { return DEFS.map(function (d) { return d.id; }); },
        draw: function () { return drawRoster().map(function (d) { return d.id; }); },
        waiting: function () {
            var seen = {};
            for (var i = 0; i < rivals.length; i++) if (rivals[i]) seen[rivals[i].id] = true;
            return DEFS.filter(function (d) { return !seen[d.id]; }).map(function (d) { return d.id; });
        },
        enter: function (force) {
            if (!rivalsEnabled()) return null;
            var co = GameManager.company, d = null;
            try { d = co.getCurrentDate(); } catch (e) {}
            return _rosterEntry(co, d && typeof d.year === "number" ? d.year : getYear(), !!force);
        }
    };

    // The one writer of company.flags.acRivalsOff. fresh = the run has just
    // been created (Game Options at game start): the roster seeded by
    // saves.newGame has no history yet, so it is dropped instead of frozen.
    // Mid-run the roster is kept frozen and resumes when switched back on; a
    // run that never had rivals is seeded on the spot, the same way a save
    // without rival data is (studios back-filled to the current year).
    function setRivalsEnabled(on, fresh) {
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!co) return;
        if (!co.flags) co.flags = {};
        if (on) {
            delete co.flags.acRivalsOff;
            if (!rivals.length) { try { createDefault(getYear()); } catch (e2) {} }
        } else {
            co.flags.acRivalsOff = true;
            if (fresh) { rivals = []; _usedRivalTitles = {}; }
        }
        try { addButton(); } catch (e3) {}
        try { updateWidget(); } catch (e4) {}
        try { if (typeof ACM.syncRivalsSetting === "function") ACM.syncRivalsSetting(); } catch (e5) {}
    }
    ACM.rivalsEnabled = function () { return rivalsEnabled(); };
    ACM.setRivalsEnabled = setRivalsEnabled;

    // ── Init ──────────────────────────────────────────────────────
    // NOTE: createDefault is called INSIDE initCheck so that Platforms.allPlatforms
    // is guaranteed to be loaded before pickPlatformName() runs. This prevents early
    // seeding from picking platforms like "Satellaview" that don't exist in year 1.
    var initCheck = setInterval(function () {
        if (typeof GameManager !== "undefined" &&
            typeof $           !== "undefined" &&
            typeof Notification!== "undefined" &&
            typeof Platforms   !== "undefined" &&
            typeof General     !== "undefined" &&
            Platforms.allPlatforms && Platforms.allPlatforms.length &&
            document.getElementById("acSidebar")) {
            clearInterval(initCheck);
            // Only populate rivals if saves.loading / saves.newGame haven't already done so.
            // Without this guard, loaded saves get overwritten with a fresh random seed —
            // which made rival fan counts reset on every reload (Apex hitting 50K repeatedly).
            if (!rivals.length) {
                try { createDefault(getYear()); } catch(e) { console.error("[rivals.js] createDefault failed:", e); }
            }
            addButton();
            updateWidget();

            // Pre-warm the rival image cache so getRivalImage() returns the canvas
            // composite (not the SVG badge) when notifications fire later.
            // 500ms delay lets the DOM settle before pre-warming.
            setTimeout(function () {
                try {
                    for (var _pwi = 0; _pwi < rivals.length; _pwi++) {
                        getRivalImage(rivals[_pwi]);
                    }
                } catch(e) {}
            }, 500);

        }
    }, 300);

    // marketShare.js owns #acSidebar and rebuilds it on its own 3 s DOM guard.
    // initCheck runs addButton() once and then clears itself, so a rebuild drops
    // the rivals button permanently. marketShare's guard tick calls this hook
    // right after its own rebuild check (it replaced a separate 3 s interval
    // here); the id check keeps it from stacking duplicates.
    window.acRivalsEnsureButton = function () {
        // Also the cleanup path for a mid-session toggle: this tick is the only
        // thing that runs regularly while the game sits idle, so switching the
        // setting off removes the button here within one guard interval.
        if (!rivalsEnabled()) {
            var btn = document.getElementById("acRivalsBtn");
            if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
            var wid = document.getElementById("acRivalsWidget");
            if (wid && wid.parentNode) wid.parentNode.removeChild(wid);
            return;
        }
        if (document.getElementById("acSidebar") &&
            !document.getElementById("acRivalsBtn")) {
            try {
                addButton();
                updateWidget();
            } catch (e) {}
        }
    };

    // Notification images are stored as "acrival:<id>" markers and swapped
    // for the composite right before vanilla renders them, in the popup
    // path (UI._showNotification) and the sidebar path
    // (UI.showNotificationViaSidebar). Both take the Notification as their
    // first argument. Installed at allLoaded so the wrappers sit outside
    // TAG's own notification patches.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        var names = ["_showNotification", "showNotificationViaSidebar"];
        for (var ni = 0; ni < names.length; ni++) {
            (function (name) {
                try {
                    if (typeof UI === "undefined" || typeof UI[name] !== "function") return;
                    var orig = UI[name];
                    UI[name] = function (n) {
                        resolveRivalImageRef(n);
                        return orig.apply(this, arguments);
                    };
                } catch (e) {}
            })(names[ni]);
        }
    });

    // Acquired IP catalog: the two Company hooks vanilla's sequel path runs
    // through, the picker badge (vanilla card + TAG list), installed after
    // port.js's wrappers so the chain order is known.
    var _tagListWrapped = false;
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof Company !== "undefined" && Company.prototype && typeof Company.prototype.getGameById === "function") {
                ACM.patch(Company.prototype, "getGameById", function (original, id) {
                    var g = original.call(this, id);
                    if (g || typeof id !== "string" || id.indexOf(IP_ID_PREFIX) !== 0) return g;
                    var ip = getAcquiredIPGame(this, id);
                    if (ip) _discoverIpTopic(this, ip.topic);
                    return ip || null;
                }, "acquiredIpById");
            }
            if (typeof Company !== "undefined" && Company.prototype && typeof Company.prototype.getPossibleGamesForSequel === "function") {
                ACM.patch(Company.prototype, "getPossibleGamesForSequel", function (original) {
                    var list = original.call(this);
                    try {
                        var fl = GameManager.flags || {};
                        if (fl.portActive || fl.createPack || !rivalsEnabled(this)) return list;
                        var used = {};
                        var log = this.gameLog || [];
                        for (var i = 0; i < log.length; i++) { if (log[i] && log[i].sequelTo != null) used[log[i].sequelTo] = true; }
                        var ips = getAcquiredIPGames(this);
                        for (var k = 0; k < ips.length; k++) { if (!used[ips[k].id]) list.push(ips[k]); }
                    } catch (e) {}
                    return list;
                }, "acquiredIpList");
            }
        } catch (eP) {}
        try {
            if (typeof UI !== "undefined" && typeof UI._getElementForGameDetail === "function") {
                ACM.patch(UI, "_getElementForGameDetail", function (original, game, b) {
                    var $el = original(game, b);
                    try {
                        if (!game || !game.flags || !game.flags.acAcquiredIP) return $el;
                        var $title = $el.find(".gameDetailsTitle").first();
                        if ($title.length && !$title.find(".acIpBadge").length) $title.append(" " + _ipBadgeHtml(game.flags.acAcquiredRivalId));
                        if ($title.length && !$el.find(".acIpSubline").length) $title.after(_ipSublineHtml(game));
                        // The rival's money is not the player's: vanilla prints
                        // "?" for the sales rows of a game without revenue, and
                        // "0" for costs; both read as unknown numbers here.
                        $el.find(".gameDetailsUnitsSold, .gameDetailsAmountEarned, .gameDetailsTotal, .gameDetailsFansChange, .gameDetailsTopSalesRank, .gameDetailsCosts").text("-");
                    } catch (e) {}
                    return $el;
                }, "acquiredIpBadge");
            }
        } catch (eB) {}
        // TAG rebuilds the history dialog through tagMod.setupListDisplay
        // (same wrap shape as port.js's badge).
        // Wrapped once per session: a second wrap over another mod's wrapper
        // can close a loop (see ACM.loopGuard in main.js).
        try {
            if (!_tagListWrapped && typeof tagMod !== "undefined" && tagMod && typeof tagMod.setupListDisplay === "function") {
                _tagListWrapped = true;
                var _origSetupRaw = tagMod.setupListDisplay;
                if (ACM.noteLoopBase) ACM.noteLoopBase("tagMod.setupListDisplay", _origSetupRaw);
                var _callSetup = ACM.loopGuard("tagMod.setupListDisplay", "rivals.js list badge");
                var _origSetup = function () { return _callSetup(_rivalList, _origSetupRaw, tagMod.setupListDisplay, tagMod, arguments); };
                var _rivalList = tagMod.setupListDisplay = function (listEl, contentEl, items, contentBuilder, listItemBuilder) {
                    var wrappedContent = typeof contentBuilder === "function" ? function (game, el) {
                        // TAG's panel reads getBestSeller().id unguarded. The
                        // picker could never open without own games before the
                        // catalog existed; with an empty gameLog the call
                        // returns null, so a placeholder is shadowed onto the
                        // company instance for the duration of the build.
                        var co = null, stubbed = false;
                        try {
                            co = GameManager.company;
                            if (co && (!co.gameLog || !co.gameLog.length) && !co.hasOwnProperty("getBestSeller")) {
                                co.getBestSeller = function () { return { id: "__acNoBestSeller__" }; };
                                stubbed = true;
                            }
                        } catch (e0) {}
                        var result;
                        try { result = contentBuilder(game, el); }
                        finally { if (stubbed) { try { delete co.getBestSeller; } catch (e1) {} } }
                        try {
                            var isIp = !!(game && game.flags && game.flags.acAcquiredIP);
                            setTimeout(function () {
                                var $t = $("#gameHistoryDialog .tm-modal-title-main");
                                $t.find(".ac-ip-pill").remove();
                                $("#gameHistoryDialog .acIpSubline").remove();
                                if (isIp && $t.length) {
                                    $t.append(" " + _ipBadgeHtml(game.flags.acAcquiredRivalId, "ac-ip-pill"));
                                    $t.after(_ipSublineHtml(game));
                                }
                            }, 0);
                        } catch (e) {}
                        return result;
                    } : contentBuilder;
                    var wrappedItem = typeof listItemBuilder === "function" ? function (game, idx) {
                        var el = listItemBuilder(game, idx);
                        try {
                            if (game && game.flags && game.flags.acAcquiredIP) {
                                var $t = el.find(".tm-game-item-title");
                                if ($t.length && !$t.find(".ac-ip-pill").length) $t.append(" " + _ipBadgeHtml(game.flags.acAcquiredRivalId, "ac-ip-pill", true));
                            }
                        } catch (e) {}
                        return el;
                    } : listItemBuilder;
                    return _origSetup(listEl, contentEl, items, wrappedContent, wrappedItem);
                };
            }
        } catch (eT) {}
    });

    // Expose revenue chart globally so marketShare.js can call it from the chart menu
    window.acShowRevenueShare = showRevenueShare;

})();
