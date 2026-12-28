// ******************************************************************************************
// FILE: events.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Defines custom in-game events and interactive notifications.
//   Full API guide: see _docs/EVENTS_GUIDE.md
//
// CRITICAL NOTES FOR DEVELOPERS:
//   1. Fixed-date events use: date: "Y/M/W".
//   2. Conditional events use: trigger: function(company) { ... }.
//      This runtime recognizes isRandomEvent, not isRandom. The isRandom fields below
//      are ignored, so conditional events must implement any intended roll cadence themselves.
//   3. Always guard conditional events with company.flags to prevent infinite re-firing:
//        if (!company.flags) company.flags = {};
//        if (company.flags.myFlag) return false;
//   4. Released games are in company.gameLog (NOT company.releasedGames).
//      Access last game via: company.gameLog.last()
//   5. Platform IDs in game.platforms[i].id use the NAME string for vanilla consoles
//      (e.g. "Playsystem 2") but the GUID string for custom consoles.
//
// VERIFIED API PATTERNS (check these before implementing anything):
//   RP:          company.researchPoints += X        (then VisualsManager.updatePoints())
//   Cash:        company.adjustCash(X, "reason")   (positive = add, negative = remove)
//   Fans:        company.adjustFans(X)              (NEVER company.fans directly: adjustFans
//                                                    accumulates into fansChange, which drives
//                                                    the HUD ticker animation and clamps >= 0;
//                                                    direct writes leave the counter stale)
//   Game hype:   game.tpiLevel *= factor            (and/or dpiLevel)
//   Weekly hook: GDT.eventKeys.gameplay.weekProceeded  (NOT logic.weekProceeded)
//   Save hook:   GDT.eventKeys.saves.newGame / saves.loading
//   Training:    GameManager.research(Training.myObj, "training") + GameManager.resume(true)
//               isSkillTraining: false avoids vanilla _doTraining crash (gameLog.last())
//   sourceId:   REQUIRED in Notification({}) when using options: [], must match event id

// CURRENT EVENTS:
//   1. allconsoles2026-the-end-event
//      Fires on 31/5/1. Shows the end-of-mod closing message.
//
//   2. allconsoles2026-welcome-event
//      Fires at 1/1/2 (2 weeks in). Welcome message + 1 free fan.
//
//   2c. allconsoles2026-game-report-tip
//      Fires 8 weeks after the 3rd released game, unless the player has already
//      generated a game report. Tips the player to study game reports.
//
//   2d. allconsoles2026-prologue-activision (0/1/3), -prologue-donkey-kong (0/9/2)
//      Industry News for the prologue year; fire only in saves with the prologue.
//
//   2e. allconsoles2026-atari-lawsuit (from 0/4/1, needs an Atari 2600 release,
//      latest 1/1/4) + allconsoles2026-atari-settlement (1/2/2)
//      Pay a royalty or fight; the settlement refunds royalties and gives every
//      studio fans. Prologue saves only.
//
//   3. 1983 VIDEO GAME CRASH, 5-EVENT CHAIN (+1 pre-warning)
//      3a. allconsoles2026-crash-licensing-deal (1/5/1)
//          Film studio licensing deal with codingContest progress bar. +40k if taken.
//      3b. allconsoles2026-crash-retail-deal (1/8/1)
//          MegaMart retail deal. +1000 fans if taken.
//      3c. allconsoles2026-precrash-warning (1/9/3)
//          2 weeks before crash. Atmospheric foreshadowing. Rivals visibly take losses.
//      3d. allconsoles2026-videogame-crash-event (1/10/1)
//          Super event + dynamic consequences (0/1/2 deals → different severity).
//      3e. allconsoles2026-crash-opportunity (2/2/3)
//          Buy bankrupt competitor for 22k (post-crash risk/reward; 15 %
//          of purchases turn out worthless at the recovery event).
//      3f. allconsoles2026-videogame-crash-recovery-event (2/7/1)
//          Dynamic recovery: rewards scaled by ALL previous choices (6 outcomes).
//
//   4. allconsoles2026-millennium-event (11/4/1)
//      Super event for the year 2000. Y2K, dot-com boom, late 90s gaming context.
//
//   5. allconsoles2026-ps2-piracy-event
//      Fires 3 weeks after player releases a game on Playsystem 2.
//      Choice: Pay 500k cr. for DRM (get 10 RP immediately and 350k cr. back after 4 weeks)
//              vs. Let it pirate (get +1000 fans immediately).
//
//   6. allconsoles2026-psn-outage-event
//      Fires on date 20/2/1 IF player has a Playsystem 3 or PPS game.
//      Choice: Invest 800k in security (-500 fans)
//              vs. Ride it out (triggers backlash event below).
//
//   7. allconsoles2026-psn-backlash
//      Fires 4 weeks after player chose "Ride it out" in PSN event.
//      Automatic penalty: 12-18% of current fans (min 500, max 50,000), -5 RP.
//
//   8. allconsoles2026-rrod-event
//      Fires on date 18/9/1 IF player has an mBox 360 game.
//      Automatic penalty: Lose 3000 fans.
//
//   9. allconsoles2026-xbox-one-e3-reveal
//      Fires on date 22/9/2. Xbox One E3 reveal disaster.
//
//  10. Marketing Stunt Event (random decision event + 2 result events)
//      Mid-dev (Mature game, from 19/4/3): protest stunt (1% of cash, at least
//      200k) or grassroots campaign (free). Three weeks later: stunt = 50/50
//      (+150 hype, +6% fans / -50 hype, -2% fans), grassroots = +40 hype, +1.5% fans.
//      IDs: allconsoles2026-marketing-stunt-result, allconsoles2026-marketing-grassroots-result
//
//  11. allconsoles2026-copyright-event
//      Triggers during development if game title matches a trademarked name
//      (from copyrightNames.js). Pay settlement or face lawsuit
//      (3x cost + 6-10% fan loss, min 100, max 8,000).
//
//  12. allconsoles2026-crash-shelves ("Dead Freight", "Call From Your Distributor")
//      Random event near the end of development (70-95%) between 2/1/1 and 2/10/4,
//      once per company, only for a game on a North American home console of the
//      1983 crash (CRASH_CONSOLES). The distributor cancels the order. Hold: the
//      boss polishes for two weeks (bugs -30%, design and technology +5%, hype
//      -25%). Ship: a budget label pays 40% of the last game's sales up front and
//      keeps 30% of this game's sales; 20% fewer new fans from it. References the
//      Atari landfill burial.
//
//  13. allconsoles2026-marcus-easter-egg
//      Fires once if company name contains "Bulle och Kaka" OR game title contains
//      "Spin City", "Mega Ramio Bros", "Mega Ramio Land", "Motorskolsmassakern", or "Ramio Kart".
//      Tribute to Marcus Spelar Spel whose 2014 GDT playthrough inspired this mod. +4,380 fans.
//
//  14. ARCADE DEAL CHAIN (allconsoles2026-arcade-deal + allconsoles2026-arcade-report)
//      Fires once between Y2-Y4 (random) during active game development.
//      EVENT 1 "The Cabinet Proposal": a coin-op distributor wants to license the
//        current game for arcade cabinets. Three choices: flat fee, royalty deal, decline.
//        Stores the target game's GUID plus cash terms scaled to company size.
//      EVENT 2 "The Cabinet Report": fires 14 weeks after that game releases.
//        Four outcomes: flat/royalty combined with hit (>=8) or miss.
//      Image: /images/notifications/arcadepord.png
//
//  15. allconsoles2026-bug-disaster
//      Fires at 75-92% development progress. Adds 80-120 bugs to current game.
//      Year 7-60: 5% per game, max 2 times total.
//      Image: /images/notifications/bugdisaster.png
//
//  16. ATARI CORPORATE HISTORY — THREE-EVENT SERIES (informational, no player choice)
//      16a. allconsoles2026-atari-sale-1984 (2/5/2 ~ Jul 1984)
//           Warner transfers consumer Atari to Jack Tramiel in return for about $240M
//           in long-term notes, while retaining the arcade division as Atari Games.
//           Two-page: news + Atari game history.
//      16b. allconsoles2026-atari-jts-merger (9/2/4 ~ Jul 1996)
//           Tramiel's Atari Corp merges with hard drive company JTS. Jaguar abandoned.
//           Two-page: news + Atari game history.
//      16c. allconsoles2026-atari-bankruptcy-2004 (21/7/2 ~ Jan 2013)
//           Atari's four U.S. companies file for Chapter 11. Not the original company.
//           Two-page: news + Atari game history.
//      Image: /images/notifications/ataricorporate.png
//
//  17. allconsoles2026-china-console-ban (11/6/3 ~ June 2000)
//      State Council directive bans manufacture, import and sale of home consoles.
//      Informational news event, no player choice.
//
//  18. allconsoles2026-china-console-unban (24/6/1 ~ June 2015)
//      Ministry of Culture lifts the fifteen-year console ban nationwide.
//      Informational news event, no player choice.
//
//  19. HOLIDAY SHOPPING SEASON (allconsoles2026-holiday-shopping-season)
//      Fires once per IRL year (1982-2026) when the current GDT week maps to
//      real-world Dec 5-25. Requires at least one non-soldOut game on sale.
//      Multiplies totalSalesCash by 1.10 on every active title (mirrors
//      vanilla G3 boost in codeNw.js:799). Notification type: IndustryNews.
//
//  20. RAM CRISIS CHAIN (5 events, years 30-31)
//      20a. allconsoles2026-ram-stargate (30/4/1)
//           AI datacenter boom announcement. Sets ramCrisisStarted flag.
//      20b. allconsoles2026-ram-price-surge (30/5/1)
//           DRAM prices spike. Activates ramCrisisActive -> +20% devCost multiplier.
//      20c. allconsoles2026-ram-stockpile-choice (30/7/1)
//           Player choice: stockpile 29M (ends the crisis for the studio) or ride it out (+20K fans).
//      20e. allconsoles2026-ram-worst-year (30/11/3)
//           2027, the tightest year. Sets ramCrisisWorst -> +30% while the crisis lasts.
//      20d. allconsoles2026-ram-resolution (31/11/3)
//           Resolution. Stockpile -> 35% refund. Ride-out -> +50K fans. Ends multiplier.
//
//  21. PLATFORM DISCONTINUED MID-DEVELOPMENT (weekProceeded hook)
//      Fires when a platform the current game targets is discontinued before the
//      game ships. One notification per platform+game (game.flags._acRetireNotified),
//      max one popup per week. Hype dip: -15% hypePoints (single platform) / -8%
//      (multi, part of the audience remains). Custom consoles trigger via soldOut;
//      never-retire platforms ("260/12/4") cannot trigger.
//
//  22. VHS MASTER TAPE (allconsoles2026-vhs-master-tape + allconsoles2026-vhs-returns)
//      Fires at 40-60% of development when the game targets Action Max, Video
//      Challenger, Video Driver or View-Master Interactive Vision. Each eligible
//      game rolls once at 75% until it fires, then never again. Choices: reshoot
//      (10% of costs, 2-week vhsReshoot boss timer, bugs -40%, design +10%, hype
//      -10%), ship as it is (hype +15%, 25% arms the returns follow-up: 6 weeks
//      after release, score < 6, -3% of totalSalesCash and -1% fans), cut the
//      sequence (technology -10%, bugs -20%). Image: vhs_master_tape.png (a
//      blank TDK cassette from Commons, square crop; no game or platform name
//      on it, since the player's title and target platform vary).
// ******************************************************************************************

(function () {
    // Register custom training item so vanilla's getAllTrainings() finds it
    // when research completes (prevents finishTraining(null).id crash)
    // Duration 30000 = same as vanilla codingContest
    Training.crashLicensingProject = {
        id: "crashLicensingProject",
        name: "Licensing Project",
        duration: 30000,
        pointsCost: 0,
        basePoints: 8,
        isTraining: true,
        isSkillTraining: false,
        tF: 0.3, dF: 0.3, rF: 0, sF: 0.4, qF: 0,
        maxP: 500,
        v: false,
        canUse: function () { return false; },
        // The tick exists only so vanilla _doTraining takes its tick branch instead
        // of the spawn-point branch, which reads gameLog.last().releaseWeek and
        // crashes when no game has been released yet. Progress itself comes from
        // vanilla: Character._doResearch calls increaseResearchProgress right after
        // _doTraining, so a tick that also advanced progress ran the bar at twice
        // the speed (fixed 2026-09-05). Vanilla's finishResearch() calls complete()
        // when progress >= 1.
        tick: function () {},
        complete: function (staff) {
            // Fires when the green bar completes
            var company = GameManager.company;
            company.adjustCash(40000, "Licensing Deal Payment".localize());
            company.notifications.push(new Notification({
                header: "Tie-in Game Shipped!",
                text: "The tie-in game is finished! It's... not your best work, but the studio is thrilled and the check for 40,000 cr. has cleared. You're exhausted from the crunch, but hey, money is money right?\n\nReviews are calling it 'a rushed cash grab' but who cares? The film is a hit and your game is selling on name recognition alone.\n\n+40,000 cr.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/licensing_deal.png",
                buttonText: "Easy money!"
            }));
        }
    };

    // 2-week "hold back" timer for the crash shelves event.
    // isSkillTraining MUST be false, true triggers a vanilla code path that crashes
    // silently (same gameLog.last().releaseWeek issue as crashLicensingProject).
    // complete() changes only the game the decision was about (id in
    // company.flags._acCrashHoldGameId); a game trashed or released meanwhile
    // is left alone and the boss gets the old +5 RP instead.
    // SALES: holding the game misses the shelf space of the moment, so the
    // held game sells less; with quality as the only effect of holding, 94 %
    // of the answers held.
    var CRASH_HOLD = { BUGS: 0.3, MIN_BUGS: 5, POINTS: 0.05, HYPE: 0.25, SALES: 0.15 };
    Training.crashDelayPolish = {
        id: "crashDelayPolish",
        name: "Waiting Out the Storm",
        duration: 12000,
        pointsCost: 0,
        basePoints: 8,
        isTraining: true,
        isSkillTraining: false,
        tF: 0, dF: 0, rF: 0, sF: 0, qF: 0,
        maxP: 500,
        v: false,
        progressColor: "#e8a838",
        canUse: function () { return false; },
        // No-op tick, same reason as crashLicensingProject. isSkillTraining: false
        // avoids the vanilla _doTraining crash. Vanilla calls complete() automatically.
        tick: function () {},
        complete: function (staff) {
            var company = GameManager.company;
            if (!company) return;
            if (!company.flags) company.flags = {};
            var targetId = company.flags._acCrashHoldGameId;
            company.flags._acCrashHoldGameId = null;
            var game = company.currentGame;
            var text;
            if (game && targetId && game.id === targetId) {
                var bugsBefore = Math.max(0, Math.floor(game.bugs || 0));
                var fixed = Math.min(bugsBefore, Math.max(CRASH_HOLD.MIN_BUGS, Math.round(bugsBefore * CRASH_HOLD.BUGS)));
                game.bugs = bugsBefore - fixed;
                if (typeof game.designPoints === "number") game.designPoints = Math.floor(game.designPoints * (1 + CRASH_HOLD.POINTS));
                if (typeof game.technologyPoints === "number") game.technologyPoints = Math.floor(game.technologyPoints * (1 + CRASH_HOLD.POINTS));
                if (typeof game.hypePoints === "number") game.hypePoints = Math.max(0, Math.floor(game.hypePoints * (1 - CRASH_HOLD.HYPE)));
                // The sales cut follows the polish: a game released before the
                // two weeks are up was not held.
                if (!game.flags) game.flags = {};
                game.flags.acCrashHeld = true;
                try { VisualsManager.updatePoints(); } catch (e) {}
                var pct = function (f) { return Math.round(f * 100); };
                text = "Two weeks of quiet. No calls, no deals, no distractions. You went through {0} one more time and fixed the things that had been nagging at you.\n\nThe buzz did not wait, though. Fewer people are talking about {0} than two weeks ago, and the stores that still had room for a console game two weeks ago have filled their shelves.".localize().format(game.title) + "\n\n" +
                    (fixed > 0
                        ? "-{0} bugs, +{1}% design and technology, -{2}% hype, -{3}% sales at release.".localize().format(fixed, pct(CRASH_HOLD.POINTS), pct(CRASH_HOLD.HYPE), pct(CRASH_HOLD.SALES))
                        : "+{0}% design and technology, -{1}% hype, -{2}% sales at release.".localize().format(pct(CRASH_HOLD.POINTS), pct(CRASH_HOLD.HYPE), pct(CRASH_HOLD.SALES)));
            } else {
                company.researchPoints += 5;
                try { VisualsManager.updatePoints(); } catch (e) {}
                text = "Two weeks of quiet. No calls, no deals, no distractions. You used the time to revisit some old design decisions, and it was the most focused you've felt in months.\n\nThe market is still a mess out there.\n\n+5 RP.".localize();
            }
            company.notifications.push(new Notification({
                header: "The Wait Paid Off",
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png",
                buttonText: "Back to work"
            }));
        }
    };

    // The bars over the boss show the training's name in the player's language.
    ACM.l10n(Training.crashLicensingProject, ["name"]);
    ACM.l10n(Training.crashDelayPolish, ["name"]);

    // 2-week reshoot timer for the VHS master tape event (event 22). Same shape
    // as crashDelayPolish: no-op tick, isSkillTraining false. complete() edits
    // only the game the decision was about (id in company.flags), so a title
    // trashed or released during the two weeks is left alone.
    Training.vhsReshoot = {
        id: "vhsReshoot",
        name: "Reshooting the Tape",
        duration: 12000,
        pointsCost: 0,
        basePoints: 8,
        isTraining: true,
        isSkillTraining: false,
        tF: 0, dF: 0, rF: 0, sF: 0, qF: 0,
        maxP: 500,
        v: false,
        progressColor: "#e8a838",
        canUse: function () { return false; },
        tick: function () {},
        complete: function (staff) {
            var company = GameManager.company;
            if (!company) return;
            if (!company.flags) company.flags = {};
            var game = company.currentGame;
            var targetId = company.flags._acVhsTapeGameId;
            company.flags._acVhsTapeGameId = null;
            if (!game || !targetId || game.id !== targetId) return;

            var bugsBefore = Math.max(0, Math.floor(game.bugs || 0));
            // The reshoot is the expensive choice, so it fixes 40% of the bugs
            // (at least 15) and adds 10% design.
            var fixed = Math.min(bugsBefore, Math.max(15, Math.round(bugsBefore * 0.4)));
            game.bugs = bugsBefore - fixed;
            if (typeof game.designPoints === "number") game.designPoints = Math.floor(game.designPoints * 1.10);
            if (typeof game.hypePoints === "number") game.hypePoints = Math.max(0, Math.floor(game.hypePoints * 0.9));

            var bugLine = fixed > 0 ? " " + "The new footage also closed {0} bugs that only showed up when the cue landed late.".localize().format(fixed) : "";
            company.notifications.push(new Notification({
                header: "The Reshoot Is in the Can",
                text: "Two weeks of lights, cue cards and retakes. The sequence in {0} now lands where the playtesters expect it, and the master tape finally goes to the duplication house.".localize().format(game.title) + bugLine + "\n\n" +
                    "Marketing lost a little of the early buzz while the shelf date slipped, but what is on the tape is the game you meant to make.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/vhs_master_tape.png",
                buttonText: "Send the master"
            }));
        }
    };
    ACM.l10n(Training.vhsReshoot, ["name"]);

    // ── BOSS TRAININGS: START GUARD AND QUEUE REPAIR ────────────────────────────
    // Vanilla keys the research queue on staffId, not on the entry: both
    // GameManager.increaseResearchProgress and GameManager.finishResearch take the
    // FIRST entry in GameManager.currentResearches with the character's staffId,
    // while GameManager.startResearch points character.currentResearch at the NEW
    // entry (and Company.load relinks to the LAST one). A second entry for the
    // same character therefore sends progress and completion to the wrong item,
    // and every later research delivers the previous one's result. Seen in 4.0.1:
    // the licensing deal accepted while the boss was writing a game report; the
    // report's bar turned green, the next report vanished when "Tie-in Game
    // Shipped" fired, and a topic research then produced the missed report.
    // GameManager.research itself performs no such check.
    //
    // Rule: the boss gets one of the mod's trainings only when no entry exists for
    // them. Otherwise the start is deferred via a company flag and retried on
    // weekProceeded. A repair pass (saves.loaded + weekly) removes entries the
    // character is not working on: the mod's own trainings are paid out, vanilla
    // research is refunded.
    var _BOSS_TRAININGS = { acLicensingPending: "crashLicensingProject", acCrashDelayPending: "crashDelayPolish", acVhsReshootPending: "vhsReshoot" };

    function _bossHasResearch(boss) {
        if (boss.currentResearch) return true;
        var list = GameManager.currentResearches || [];
        for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].staffId === boss.id) return true;
        }
        return false;
    }

    function _startBossTraining(trainingId) {
        var company = GameManager.company;
        if (!company || !company.staff || !company.staff[0] || !Training[trainingId]) return false;
        var boss = company.staff[0];
        if (_bossHasResearch(boss)) return false;
        var prevSel = GameManager.uiSettings ? GameManager.uiSettings.selectedChar : undefined;
        GameManager.uiSettings.selectedChar = boss.id;
        try {
            GameManager.research(Training[trainingId], "training");
        } finally {
            GameManager.uiSettings.selectedChar = prevSel;
        }
        // No GameManager.resume here: nothing in this path pauses, and an unpaired
        // resume(true) rewrites _timeModifier from the stale _oldTimeModifier
        // (vanilla refreshes it only in pause()), resetting the player's speed.
        return true;
    }

    // Sets the pending flag synchronously (a save taken right after the decision
    // must carry it), then starts now when the boss is free; otherwise the weekly
    // retry starts it once the boss has no entry.
    function _requestBossTraining(flag) {
        var company = GameManager.company;
        if (!company) return false;
        if (!company.flags) company.flags = {};
        company.flags[flag] = true;
        var started = false;
        try { started = _startBossTraining(_BOSS_TRAININGS[flag]); } catch (e) { started = false; }
        if (started) company.flags[flag] = false;
        return started;
    }

    function _retryPendingTrainings() {
        var company = GameManager.company;
        if (!company || !company.flags) return;
        for (var flag in _BOSS_TRAININGS) {
            if (company.flags[flag] && _startBossTraining(_BOSS_TRAININGS[flag])) company.flags[flag] = false;
        }
    }

    // The delayed start behind a decision popup. Unlike _requestBossTraining
    // it never sets the flag: the decision already did, and re-setting it
    // after the weekly retry had started the job queued a second one (audit
    // 2026-09-07: the licensing deal paid 80 000 instead of 40 000). Bound to
    // the company the decision was taken in; after a save switch the flag in
    // that save is picked up by its own weekly retry.
    function _startPendingBossTraining(flag, company) {
        if (!company || company !== GameManager.company) return false;
        if (!company.flags || !company.flags[flag]) return false;
        var started = false;
        try { started = _startBossTraining(_BOSS_TRAININGS[flag]); } catch (e) { started = false; }
        if (started) company.flags[flag] = false;
        return started;
    }

    // Trainings are charged exactly like research at start (GameManager.research
    // deducts getPointsCost and getResearchCost for both), but live in
    // Training.getAllTrainings(), not Research.getAllItems(); an orphaned
    // Design Specialist entry (5M) otherwise vanished unrefunded.
    function _refundResearch(company, entry) {
        var item = null;
        try {
            if (entry.id === "New Topic") item = Research.ResearchTopicItem;
            else item = Research.getAllItems().first(function (r) { return r.id === entry.id; });
            if (!item && typeof Training !== "undefined" && Training.getAllTrainings) {
                item = Training.getAllTrainings().first(function (t) { return t.id === entry.id; });
            }
        } catch (e) {}
        if (!item) return;
        try {
            var rp = Research.getPointsCost(item);
            if (rp) { company.researchPoints += rp; VisualsManager.updatePoints(); }
            var cash = Research.getResearchCost(item);
            if (cash) company.adjustCash(cash, item.name);
        } catch (e) {}
    }

    // Removes queue entries no character is working on. An entry is an orphan when
    // its character points at another entry or at nothing while not researching.
    function _repairResearchQueue() {
        var company = GameManager.company;
        var list = GameManager.currentResearches;
        if (!company || !company.staff || !list) return 0;
        var removed = 0;
        for (var i = list.length - 1; i >= 0; i--) {
            var r = list[i];
            if (!r) continue;
            // An entry with no staffId was left by GameManager.research when
            // startResearch threw "no worker selected for research": vanilla
            // charges and queues before it looks for the worker. Nobody can
            // ever work on it, and the research menu hides every item that has
            // a queue entry, so that research could never be started again
            // (statistics 2026-10-18, 6.3.0). It is removed and refunded.
            // staffId is compared with == null: the boss's id can be 0.
            if (r.staffId === undefined || r.staffId === null) {
                list.splice(i, 1);
                removed++;
                _refundResearch(company, r);
                try { if (window.ACM && ACM.logDebug) ACM.logDebug("researchQueue", "removed entry " + r.id + " with no worker"); } catch (e0) {}
                continue;
            }
            var staff = company.staff.first(function (s) { return s.id === r.staffId; });
            if (!staff) continue;
            if (staff.currentResearch === r) continue;
            if (!staff.currentResearch && staff.state === CharacterState.Researching) continue;
            // Vacation clears currentResearch without touching the queue; vanilla's own handling stays.
            if (staff.state === CharacterState.Vacation) continue;
            list.splice(i, 1);
            removed++;
            if (Training[r.id] && (r.id === "crashLicensingProject" || r.id === "crashDelayPolish")) {
                try { Training[r.id].complete(staff); } catch (e) {}
            } else {
                _refundResearch(company, r);
            }
            try { if (window.ACM && ACM.logDebug) ACM.logDebug("researchQueue", "removed orphan entry " + r.id + " for " + staff.name); } catch (e) {}
        }
        return removed;
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try { _repairResearchQueue(); _retryPendingTrainings(); } catch (e) {}
    });
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        try { _repairResearchQueue(); } catch (e) {}
    });
    // Probe access (autopilot trainingprobe).
    window.ACM = window.ACM || {};
    ACM.bossTraining = { request: _requestBossTraining, retry: _retryPendingTrainings, repair: _repairResearchQueue, hasResearch: _bossHasResearch };

    // ── EVENT: TAVERN KEEPER EASTER EGG (2-part, modeled on vanilla productPlacement) ──
    // Vanilla API reference (from codeNw.js productPlacement / productPlacement1Finished):
    //   - complete(a): a is the option INDEX (0 = first option), NOT the option string
    //   - specialItems: push a Research object, remove with .remove()

    // The special feature that appears in Feature Selection under "Special Items"
    // Must match vanilla Research.ProductPlacement1 structure:
    //   { id, name, cost, d, t, category, categoryDisplayName }
    var _tavernMiniGame = {
        id: "TavernMiniGame",
        name: "Tavern Mini-Game",
        cost: 5E4,
        d: 0,
        t: 0,
        category: "Special Items",
        categoryDisplayName: "Special Items"
    };
    // Registered in Research.SpecialItems. getAllItems() concatenates
    // SpecialItems, and FeatureSerializer.load resolves a feature by id
    // through getAllItems() on save/load. Research.OneTimeItems is an
    // unused vanilla array that getAllItems() never reads, so an item
    // registered only there is dropped from company.specialItems and
    // from any game.features that used it after a reload. The item has
    // no canResearch field, so it never shows up in the research menu
    // (the menu builder skips items without canResearch). Mirrors how
    // vanilla Research.ProductPlacement1 is reached.
    if (Research && Research.SpecialItems) {
        Research.SpecialItems.push(_tavernMiniGame);
    }

    // ── Platform Set event gating ────────────────────────────────────
    // Company-history events (Atari, NEC, Bandai) are gated on the
    // company having at least one platform left in the active Platform
    // Set (dropdown in code_after.js, sets in platformSets.js).
    // Industry-wide events (1983 crash chain, China console ban, RAM
    // crisis, etc.) stay active in every set — they speak to the period,
    // not a specific company that's been filtered out. Commodore is
    // vanilla (G64 → Commodore 64) so its bankruptcy event survives
    // even Vanilla only.
    var _COMPANY_EVENT_GATES = {
        "allconsoles2026-atari-sale-1984": "Atari",
        "allconsoles2026-atari-jts-merger": "Atari",
        "allconsoles2026-atari-bankruptcy-2004": "Atari",
        "allconsoles2026-nec-exits-console": "NEC",
        "allconsoles2026-bandai-namco-merger": "Bandai",
        "allconsoles2026-sega-exits-hardware": "Sega"
    };
    // A company-history event only makes narrative sense while at least one
    // of the company's platforms exists in the active platform pool.
    // Platforms.allPlatforms is already filtered by the Platform Set system
    // (code_after.js), so a live scan handles every set automatically:
    // Vanilla only drops Atari/NEC/Bandai and gates those five events,
    // Mainstream keeps Atari 2600 so the Atari arc stays, and so on. Sega is
    // a vanilla company, so its event survives every stock set and is gated
    // only by custom sets that exclude all Sega platforms.
    // Memoized per needle. The event poll runs these triggers ten times per
    // game week (every 0.1 week plus every state transition), so the roster
    // scan is cached and dropped whenever the pool can have changed: the
    // platform-set filter mutates Platforms.allPlatforms in place (length
    // changes), and overrideVanilla renames companies on load (same length),
    // hence the clear on every save event as well.
    var _poolMemo = {};
    var _poolMemoLen = -1;
    function _clearPoolMemo() { _poolMemo = {}; _poolMemoLen = -1; }
    if (GDT.eventKeys && GDT.eventKeys.saves) {
        GDT.on(GDT.eventKeys.saves.loading, _clearPoolMemo);
        GDT.on(GDT.eventKeys.saves.loaded, _clearPoolMemo);
        GDT.on(GDT.eventKeys.saves.newGame, _clearPoolMemo);
    }
    function _companyInPool(needle) {
        try {
            if (typeof Platforms === "undefined" || !Platforms.allPlatforms) return true;
            var len = Platforms.allPlatforms.length;
            if (len !== _poolMemoLen) _clearPoolMemo(), _poolMemoLen = len;
            if (_poolMemo.hasOwnProperty(needle)) return _poolMemo[needle];
            var found = false;
            for (var i = 0; i < len; i++) {
                var p = Platforms.allPlatforms[i];
                if (p && p.company && p.company.indexOf(needle) !== -1) { found = true; break; }
            }
            _poolMemo[needle] = found;
            return found;
        } catch (e) {
            return true;
        }
    }
    var _origAddEvent = GDT.addEvent;
    GDT.addEvent = function (def) {
        if (def && def.id && _COMPANY_EVENT_GATES[def.id]) {
            var _gateCompany = _COMPANY_EVENT_GATES[def.id];
            var _origTrigger = def.trigger;
            def.trigger = function (company) {
                if (!_companyInPool(_gateCompany)) return false;
                if (typeof _origTrigger === "function") {
                    return _origTrigger.apply(this, arguments);
                }
                return true;
            };
        }
        return _origAddEvent.apply(this, arguments);
    };

    GDT.addEvent({
        id: "allconsoles2026-tavern-keeper",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.tavernKeeperAsked) return false;
            return company.currentWeek >= General.getWeekFromDateString("30/4/2");
        },
        getNotification: function (company) {
            company.flags.tavernKeeperAsked = true;
            var text = "You receive an email from a small indie studio called Greenheart Games. They write:\n\n\"Hi there! We're working on a fantasy tavern management game called Tavern Keeper. We've been at it for years and we're finally close to launch. Would you consider hiding a 'Tavern Mini-Game' easter egg somewhere in your next game? Players who find it would get a fun little nod to our game.\n\nIf the placement connects with players, we'll pay {0} cr. as a success bonus. Just a small tribute from one developer to another.\"\n\nThe email is signed by Patrick Klug.".localize().format(UI.getShortNumberString(1E6));
            return new Notification({
                sourceId: "allconsoles2026-tavern-keeper",
                header: "Product Placement".localize(),
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/tavern_keeper.png",
                options: ["Accept the proposal".localize(), "Decline politely".localize()]
            });
        },
        complete: function (a) {
            var company = GameManager.company;
            if (0 === a) {
                company.activeNotifications.push(new Notification("Message", "Patrick writes back almost immediately: \"You have no idea how much this means to us. Thank you! Don't feel like you have to rush it into your next game though. Put it in one where it fits well. We'll be here.\"\n\nYou file away the Tavern Mini-Game feature for your next project.".localize()));
                company.flags.tavernKeeperActive = true;
                company.specialItems.push(_tavernMiniGame);
            }
        }
    });

    // Part 2: fires after a game ships that has the Tavern Mini-Game in its features
    GDT.addEvent({
        id: "allconsoles2026-tavern-keeper-result",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.tavernKeeperActive) return false;
            if (company.flags.tavernKeeperFinished) return false;
            if (!company.gameLog.length) return false;
            // last().features can be undefined on some game records; guard it
            // so this weekly-polled trigger never throws.
            var last = company.gameLog.last();
            return !!(last && last.features) && last.features.indexOf(_tavernMiniGame) !== -1;
        },
        getNotification: function (company) {
            company.flags.tavernKeeperFinished = true;
            company.specialItems.remove(_tavernMiniGame);
            var lastGame = company.gameLog.last();
            var gameName = lastGame.title;
            var genreName = lastGame.genre && lastGame.genre.name ? lastGame.genre.name : "unknown";
            // Success path: Simulation or RPG (Tavern Keeper is a fantasy management sim).
            // Compared on the genre id: the name is localized, so a non-English
            // UI never matched and lost the reward (audit 2026-09-07).
            var genreId = lastGame.genre && lastGame.genre.id ? lastGame.genre.id : genreName;
            var success = genreId === "Simulation" || genreId === "RPG";
            var text;
            if (success) {
                text = "Patrick Klug writes again:\n\n\"You won't believe this. Players found the Tavern Mini-Game easter egg in {0} and they absolutely love it. A management game hiding a mini management game? Genius. Forums are full of people talking about it. Our Steam page traffic doubled overnight.\n\nThe extra attention is sending more players to the Tavern Keeper store page. From our small team to yours, thank you.\"".localize().format(gameName);
            } else {
                text = "Patrick Klug writes again:\n\n\"So, the Tavern Mini-Game you placed in {0}... it didn't really land. Players seemed confused about why there was a tavern management mini-game in the middle of a {1} game. Can't blame them, honestly.\n\nOh well, was worth a try. We'll find another way to get the word out. Thanks for giving it a shot though.\"".localize().format(gameName, genreName);
            }
            var n = new Notification("Message", text, "OK", 4);
            n.image = allconsoles2026_modPath + "/images/notifications/tavern_keeper.png";
            if (success) {
                n.adjustCash(ACM.luck.pay(1E6, company, 1E4));
                n.adjustFans(100000);
            }
            return n;
        }
    });

    GDT.addEvent({
        id: "allconsoles2026-the-end-event",
        date: "31/5/1",
        isRandom: false,
        maxTriggers: 1,
        getNotification: function (company) {
            var n = new Notification({
                header: "The End - All the Consoles Definitive Edition",
                text: "Thank you so much for playing the All the Consoles Definitive Edition! You've reached the end of the releases, but don't worry, all the consoles that are alive today will stay available for as long as you want to play. If you enjoyed the mod, please consider rating it on the workshop. Good luck with your current games!\n\nAnd the universe said I love you because you are love.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/the_end.png",
                buttonText: "Awesome!",
                type: "IndustryNews"
            });
            return n;
        }
    });

    // EVENT: THE NEW MILLENNIUM (1 January 2000 = 11/4/1)
    // Super event marking the Y2K transition and the dot-com / late-90s
    // gaming era.
    GDT.addEvent({
        id: "allconsoles2026-millennium-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.millenniumEventFired) return false;
            if (company.currentWeek >= General.getWeekFromDateString("11/4/1")) {
                company.flags.millenniumEventFired = true;

                showSuperEvent({
                    image: allconsoles2026_modPath + "/images/notifications/millennium.png",
                    header: "WELCOME TO THE YEAR 2000",
                    dateline: "JANUARY 2000",
                    deck: "Major Y2K disruption is avoided as a new era of gaming begins".localize(),
                    imageCaption: "Fireworks light up the sky as the year 2000 arrives.".localize(),
                    price: "50 CENTS",
                    text: "The clock strikes midnight. Fireworks erupt around the world. Champagne corks fly. Somewhere in a basement, a very tired programmer watches his bank's mainframe roll over to 01/01/00 and holds his breath.\n\nThe lights stay on. The planes keep flying. Years of costly testing and remediation have prevented the large-scale Y2K failures many feared, although scattered glitches are still being reported. The world exhales.\n\nBut something else is happening. The internet is rewriting the rules of everything. Bedroom startups with little more than a domain name and a pitch are attracting extraordinary valuations. Money flows freely through the dot-com boom, and few people ask where the river ends.\n\nAnd gaming? Gaming has never looked better. A new generation of consoles is on the horizon, 3D worlds are getting bigger, and online multiplayer is becoming real. The gap between games and cinema is shrinking by the month.\n\nThe 90s are over. The future is wide open. Whatever comes next, you want to be a part of it.\n\nSomewhere across the street, someone is singing. Should old acquaintance be forgot... You close your eyes for a moment and think of every late night, every failed prototype, every game that shipped against all odds. No. You won't forget. You'll carry all of it forward.".localize(),
                    buttonText: "Let's make history.",
                    sound: allconsoles2026_modPath + "/sounds/auld_lang_syne.ogg",
                    volume: 0.18,
                    mood: "positive"
                });
            }
            return false;
        },
        getNotification: function (company) {
            return new Notification({ header: "Millennium", text: ".", buttonText: "OK" });
        }
    });

    // EVENT: Y2K PREPARATION (real date ~mid-1999, roughly 7 months before millennium)
    // Trigger date: 10/12/1
    // At 50,000 the audit was 0.4% of the median studio's cash at year 10
    // (13.7M; 20.6M at year 11), and 114 of 147 answers paid. 500,000 is
    // about 3% of the median studio's cash when the event comes, a price
    // that has to be weighed. The quote is kept on the company, so a
    // decision shown before the change is still charged what it said.
    var Y2K_PRICE = 500000, Y2K_OLD_PRICE = 50000;
    GDT.addEvent({
        id: "allconsoles2026-y2k-preparation",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.y2kEventFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("10/12/1");
        },
        getNotification: function (company) {
            company.flags.y2kEventFired = true;
            company.flags.y2kQuote = Y2K_PRICE;
            var price = UI.getShortNumberString(Y2K_PRICE);

            return new Notification({
                sourceId: "allconsoles2026-y2k-preparation",
                header: "Y2K Compliance".localize(),
                text: "Your lead programmer walks in looking nervous.\n\n\"Have you been reading about this Y2K thing? Some older systems store years with only two digits, so they may interpret 00 as 1900 when the clock reaches January 1st. Banks, utilities and air-traffic systems are all checking vulnerable software, but nobody knows how much will be missed.\"\n\nHe slides a proposal across your desk. For {0} cr., a specialist team could audit every machine in the office, patch your development tools and create verified backups of every project file.\n\n\"It may amount to very little here,\" he says. \"But if one of our own systems fails on New Year's Day, we could lose a lot of work.\"".localize().format(price),
                options: ["Invest {0} cr. in Y2K compliance".localize().format(price), "It'll be fine. Save the money.".localize()],
                image: allconsoles2026_modPath + "/images/notifications/y2k.png",
                type: "AutoPopup"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            company.flags.y2kDecisionResolved = true;
            var cost = company.flags.y2kQuote > 0 ? company.flags.y2kQuote : Y2K_OLD_PRICE;
            company.flags.y2kQuote = null;

            if (decision === 0) {
                company.adjustCash(-cost, "Y2K Compliance".localize());
                company.flags.y2kInvested = true;

                company.notifications.push(new Notification({
                    header: "Systems Secured",
                    text: "The consultants spend two weeks crawling through every machine in the building. They patch your compilers, update your BIOS clocks and set up a clean backup of every project file.\n\nYour lead programmer seems relieved. \"We're good. Whatever happens on New Year's, we're ready.\"\n\n-{0} cr.".localize().format(UI.getShortNumberString(cost)),
                    image: allconsoles2026_modPath + "/images/notifications/y2k.png",
                    buttonText: "Better safe than sorry."
                }));
            } else {
                company.flags.y2kInvested = false;

                company.notifications.push(new Notification({
                    header: "Rolling the Dice",
                    text: "You wave it off. {0} for a date bug? Your lead programmer doesn't look convinced, but he nods and heads back to his desk.\n\n\"I'll keep my fingers crossed then,\" he mutters on the way out.".localize().format(UI.getShortNumberString(cost)),
                    image: allconsoles2026_modPath + "/images/notifications/y2k.png",
                    buttonText: "It's just a number."
                }));
            }
        }
    });

    // EVENT: Y2K FOLLOW-UP (after the millennium)
    // Trigger date: 11/4/4
    GDT.addEvent({
        id: "allconsoles2026-y2k-followup",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.y2kEventFired) return false;
            if (company.flags.y2kFollowupFired) return false;
            // Backfill saves where the choice was completed before the explicit
            // resolved flag existed. A boolean y2kInvested value proves a choice.
            if (!company.flags.y2kDecisionResolved) {
                if (typeof company.flags.y2kInvested !== "boolean") return false;
                company.flags.y2kDecisionResolved = true;
            }
            return company.currentWeek >= General.getWeekFromDateString("11/4/4");
        },
        getNotification: function (company) {
            company.flags.y2kFollowupFired = true;

            if (company.flags.y2kInvested) {
                company.researchPoints += 20;
                try { VisualsManager.updatePoints(); } catch (e) { }

                return new Notification({
                    header: "Y2K: No Major Disruption",
                    text: "January came and went without the widespread infrastructure failures many had feared. Years of remediation kept major systems operating, although scattered date-related glitches were reported.\n\nYour lead programmer drops by your office with two coffees. \"The good news is that our systems made the transition cleanly. The audit also turned up a lot of useful things: old drivers, legacy code slowing our tools down, and backup procedures that hadn't been tested in years.\"\n\nHe grins. \"Money well spent, if you ask me. Our dev pipeline has never run this clean.\"\n\n+20 Research Points.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/y2k.png",
                    buttonText: "Knowledge is never wasted."
                });
            } else {
                return new Notification({
                    header: "Y2K: Systems Still Running",
                    text: "January came and went without a major global breakdown. Years of preparation prevented many failures, while only scattered glitches were reported. Your own computers booted normally on January 1st.\n\nYour lead programmer stops by your desk. \"Well... our systems made it through without the audit.\" He pauses just long enough to make it awkward. \"This time.\"\n\nHe's already walking away before you can respond.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/y2k.png",
                    buttonText: "Told you so."
                });
            }
        }
    });

    // Welcome Event (Week 2)
    GDT.addEvent({
        id: "allconsoles2026-welcome-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.welcomeEventFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("0/1/2");
        },
        getNotification: function (company) {
            company.flags.welcomeEventFired = true;

            // Give the player their first fan from the mod author.
            company.adjustFans(1);

            return new Notification({
                header: "Welcome to All the Consoles!",
                text: "Thank you for playing the All the Consoles Definitive Edition!\n\nThe game starts in July 1980, shown as year 0: a prologue with the platforms of the Atari era before the main timeline begins in 1982.\n\nJust a quick heads up: since this mod adds over 190 new platforms, you will see a lot of notifications. In fact, around 380 of them! If you find this overwhelming, you can open the game's menu (ESC) -> Settings -> Messages, and move 'Platform News' to the Message Queue.\n\nWe recommend the 35 year game length for the intended pace. Choose 42 or 45 years if you want more time with each part of the platform timeline. Whether you chose 30, 35, 42 or 45 years, the mod is balanced and you will see everything.\n\nTip: Check the mod's own settings tab in ESC -> Settings -> All The Consoles. You can toggle Dark Mode, rival notifications, and more from there.\n\nGood luck!\n- Alvin".localize(),
                image: allconsoles2026_modPath + "/images/notifications/allconsoles2025 kvadrat-Thumbnail.png",
                buttonText: "Let's make some games!",
                type: "IndustryNews"
            });
        }
    });

    // ── Prologue news (year 0: July 1980 to December 1981) ────────
    // Industry News for the era before vanilla's 1982 start. They fire only
    // in saves that carry the prologue: in older saves these dates resolve
    // to negative weeks and every one of them would fire at once.
    var _prologueNews = [
        { id: "allconsoles2026-prologue-activision", flag: "prologueActivisionFired", date: "0/1/3", image: "atari_2600.png",
          text: "Activision has released its first four cartridges for the Atari 2600: Dragster, Boxing, Checkers and Fishing Derby. The company was founded by former Atari programmers and is the first publisher to make games for hardware it does not own. Atari disputes that outside developers may sell cartridges for its console. The outcome will decide whether independent game studios are a business at all." },
        { id: "allconsoles2026-prologue-donkey-kong", flag: "prologueDonkeyKongFired", date: "0/9/2", image: "arcade_machine.png",
          text: "Nintendo has released Donkey Kong in arcades. Designed by Shigeru Miyamoto, the game stars a carpenter who climbs girders to rescue a woman from a giant ape. Nintendo of America is reporting strong orders after a slow start for its earlier cabinets." }
    ];
    for (var _pn = 0; _pn < _prologueNews.length; _pn++) {
        (function (def) {
            GDT.addEvent({
                id: def.id,
                isRandom: true,
                maxTriggers: 1,
                trigger: function (company) {
                    if (!company.flags) company.flags = {};
                    if (company.flags[def.flag]) return false;
                    if (!(window.ACM && ACM.getPrologueWeeks && ACM.getPrologueWeeks(company))) return false;
                    return company.currentWeek >= General.getWeekFromDateString(def.date);
                },
                getNotification: function (company) {
                    company.flags[def.flag] = true;
                    return new Notification({
                        header: "Industry News",
                        text: def.text.localize(),
                        image: allconsoles2026_modPath + "/images/platforms/" + def.image,
                        type: "IndustryNews"
                    });
                }
            });
        })(_prologueNews[_pn]);
    }

    // ── Atari vs. the independents (prologue chain, two steps) ────
    // Atari sued Activision in late 1980 for selling 2600 cartridges without
    // a licence; the 1982 settlement recognised independent publishers. Step 1
    // fires from 0/4/1 once the studio has released a game on the Atari 2600
    // (latest 1/1/4, otherwise skipped); step 2 is the settlement news on
    // 1/2/2 for every save with the prologue. The royalty is 5% of the
    // projected sales of the studio's 2600 games, minimum 5,000.
    var ATARI_2600_ID = "04e40841-063b-439f-8bbc-9b0f997331f2";
    function _atariRoyalty(company) {
        var sum = 0;
        var log = company.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.platforms) continue;
            for (var k = 0; k < g.platforms.length; k++) {
                if (g.platforms[k] && g.platforms[k].id === ATARI_2600_ID) {
                    sum += (typeof g.totalSalesCash === "number") ? g.totalSalesCash : 0;
                    break;
                }
            }
        }
        return Math.max(5000, Math.round(sum * 0.05 / 500) * 500);
    }
    function _atari2600Titles(company) {
        var out = [];
        var log = company.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.platforms || !g.title) continue;
            for (var k = 0; k < g.platforms.length; k++) {
                if (g.platforms[k] && g.platforms[k].id === ATARI_2600_ID) { out.push(g.title); break; }
            }
        }
        return out;
    }
    function _hasAtari2600Release(company) {
        var log = company.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.platforms) continue;
            for (var k = 0; k < g.platforms.length; k++) {
                if (g.platforms[k] && g.platforms[k].id === ATARI_2600_ID) return true;
            }
        }
        return false;
    }

    GDT.addEvent({
        id: "allconsoles2026-atari-lawsuit",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.atariLawsuitFired) return false;
            if (!(window.ACM && ACM.getPrologueWeeks && ACM.getPrologueWeeks(company))) return false;
            if (company.currentWeek < General.getWeekFromDateString("0/4/1")) return false;
            if (company.currentWeek > General.getWeekFromDateString("1/1/4")) return false;
            return _hasAtari2600Release(company);
        },
        getNotification: function (company) {
            company.flags.atariLawsuitFired = true;
            var royalty = ACM.luck.cost(_atariRoyalty(company), company, 500);
            company.flags.atariLawsuitRoyalty = royalty;
            var cartTitles = _atari2600Titles(company);
            company.flags.atariLawsuitTitles = cartTitles;
            var cartNames = _acTitleList(cartTitles);
            return new Notification({
                sourceId: "allconsoles2026-atari-lawsuit",
                header: "Letter from Atari's Lawyers".localize(),
                text: (cartNames
                    ? "A registered letter arrives from Atari's legal department. Atari holds that nobody may sell cartridges for the 2600 without its permission, and it has already taken Activision to court over exactly this. Your studio is next on the list.\n\nThe letter offers a way out: a royalty of {0} cr. on your sales of {1}, paid now, and Atari will look the other way.\n\nThe alternative is to answer the suit. Lawyers cost 15,000 cr. up front, the outcome is anything but certain, and a win would be news across the whole young industry.".localize().format(UI.getShortNumberString(royalty), cartNames)
                    : "A registered letter arrives from Atari's legal department. Atari holds that nobody may sell cartridges for the 2600 without its permission, and it has already taken Activision to court over exactly this. Your studio is next on the list.\n\nThe letter offers a way out: a royalty of {0} cr. on the games you have sold for the console, paid now, and Atari will look the other way.\n\nThe alternative is to answer the suit. Lawyers cost 15,000 cr. up front, the outcome is anything but certain, and a win would be news across the whole young industry.".localize().format(UI.getShortNumberString(royalty))),
                options: ["Pay the royalty ({0} cr.)".localize().format(UI.getShortNumberString(royalty)), "Fight it in court (15,000 cr.)".localize()],
                image: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
                type: "AutoPopup"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var royalty = company.flags.atariLawsuitRoyalty || 5000;
            var paidTitles = company.flags.atariLawsuitTitles || [];
            var paidNames = _acTitleList(paidTitles);
            if (decision === 0) {
                company.flags.atariLawsuitChoice = "paid";
                company.adjustCash(-royalty, "Atari royalty".localize());
                company.notifications.push(new Notification({
                    header: "Royalty Paid",
                    text: (!paidNames
                        ? "You sign the agreement and send the cheque. Atari's lawyers file it away, and the cartridges stay on the shelves.\n\n-{0} cr.".localize().format(UI.getShortNumberString(royalty))
                        : paidTitles.length === 1
                        ? "You sign the agreement and send the cheque. Atari's lawyers file it away, and {1} stays on the shelves.\n\n-{0} cr.".localize().format(UI.getShortNumberString(royalty), paidNames)
                        : "You sign the agreement and send the cheque. Atari's lawyers file it away, and {1} stay on the shelves.\n\n-{0} cr.".localize().format(UI.getShortNumberString(royalty), paidNames)),
                    image: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
                    buttonText: "Back to work."
                }));
                return;
            }
            company.adjustCash(-15000, "Legal fees".localize());
            var roll = (typeof company.getRandom === "function") ? company.getRandom() : Math.random();
            if (roll < ACM.luck.win(0.5, company)) {
                company.flags.atariLawsuitChoice = "won";
                var fanGain = Math.max(100, Math.round(company.fans * 0.03));
                company.adjustFans(fanGain);
                company.researchPoints += 10;
                try { VisualsManager.updatePoints(); } catch (e) {}
                company.notifications.push(new Notification({
                    header: "Court Rules for the Studio",
                    text: "The judge finds that a cartridge is a product like any other and that Atari cannot dictate who makes them. Trade papers pick up the ruling, and for a week your studio is the name every independent developer mentions.\n\n-15,000 cr. in legal fees, +{0} fans, +10 research points.".localize().format(UI.getShortNumberString(fanGain)),
                    image: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
                    buttonText: "Frame the verdict."
                }));
            } else {
                company.flags.atariLawsuitChoice = "lost";
                company.adjustCash(-royalty, "Atari royalty".localize());
                company.notifications.push(new Notification({
                    header: "Court Rules for Atari",
                    text: "The judge sides with Atari for now, and the royalty is due on top of the legal fees. Your lawyer points out that the Activision case is still open and that the question is far from settled.\n\n-15,000 cr. in legal fees, -{0} cr. in royalties.".localize().format(UI.getShortNumberString(royalty)),
                    image: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
                    buttonText: "We will see about that."
                }));
            }
        }
    });

    GDT.addEvent({
        id: "allconsoles2026-atari-settlement",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.atariSettlementFired) return false;
            if (!(window.ACM && ACM.getPrologueWeeks && ACM.getPrologueWeeks(company))) return false;
            return company.currentWeek >= General.getWeekFromDateString("1/2/2");
        },
        getNotification: function (company) {
            company.flags.atariSettlementFired = true;
            var fanGain = Math.max(50, Math.round(company.fans * 0.02));
            company.adjustFans(fanGain);
            var text = "Atari and Activision have settled their lawsuit out of court. Activision keeps making games for the 2600 in exchange for a royalty, and Atari acknowledges that independent publishers are here to stay. For every studio that does not own a console, the settlement is the first legal ground to stand on.\n\n+{0} fans.".localize().format(UI.getShortNumberString(fanGain));
            var choice = company.flags.atariLawsuitChoice;
            var royalty = company.flags.atariLawsuitRoyalty || 0;
            if ((choice === "paid" || choice === "lost") && royalty > 0) {
                company.adjustCash(royalty, "Atari royalty refund".localize());
                text += "\n\n" + "The settlement covers the royalty Atari collected from your studio, and the {0} cr. is returned.".localize().format(UI.getShortNumberString(royalty));
            } else if (choice === "won") {
                text += "\n\n" + "Your own case is cited in the settlement papers as one of the reasons Atari chose to negotiate.".localize();
            }
            return new Notification({
                header: "Industry News",
                text: text,
                image: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
                type: "IndustryNews"
            });
        }
    });

    // Game Report Tip (fires once, 8 weeks after the 3rd released game)
    // Vanilla-style tutorial tip pointing the player at game reports. Skipped
    // entirely if the player has ever generated a game report. The week the
    // 3rd game is reached is recorded on first eligible trigger, then the event
    // fires 8 weeks later. It waits while a mod that shows every weight is
    // active (reportReminder.js helperModActive).
    GDT.addEvent({
        id: "allconsoles2026-game-report-tip",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.gameReportTipFired) return false;
            if (company.flags.gameReportTipSkipped) return false;
            var log = company.gameLog || [];
            if (log.length < 3) return false;
            // Skip permanently if the player has ever generated a game report.
            // Vanilla sets game.flags.postMortemCompleted on the game when a
            // report finishes (a "post mortem" internally), so this catches
            // reports done before this mod version was installed too.
            for (var i = 0; i < log.length; i++) {
                if (log[i] && log[i].flags && log[i].flags.postMortemCompleted && !log[i].flags.portOf) {
                    company.flags.gameReportTipSkipped = true;
                    return false;
                }
            }
            if (!company.flags.gameReportTipWeek) {
                company.flags.gameReportTipWeek = company.currentWeek;
            }
            if (company.currentWeek < company.flags.gameReportTipWeek + 8) return false;
            return !(window.ACM && ACM.reportReminder && ACM.reportReminder.helperModActive());
        },
        getNotification: function (company) {
            company.flags.gameReportTipFired = true;
            return new Notification({
                header: "Learning From Your Games",
                text: "You have a few games behind you now. You can generate a game report for any eligible released game, and doing so is one of the cheapest ways to learn.\n\nReports award research points and reveal insights about combinations such as topic and genre, platform and genre, and platform or topic audience fit. They also unlock development-screen hints that show how important different areas tend to be for that type of game.\n\nCompare those insights with your game history, then adjust future topic, platform, audience and slider choices accordingly. Better-informed projects are more likely to earn stronger reviews and sales.".localize(),
                // The picture of the menu and the picker, in the game's language (reportReminder.js).
                image: (window.ACM && ACM.reportReminder) ? ACM.reportReminder.imagePath() : allconsoles2026_modPath + "/images/notifications/icon_notification_game_report.png",
                type: "IndustryNews"
            });
        }
    });

    // -----------------------------------------------------------------------
    // THE 1983 VIDEO GAME CRASH, FULL EVENT CHAIN
    //
    // A 5-event chain where pre-crash choices have hidden consequences:
    //   1. "The Licensing Goldmine" (1/5/1), tempting deal + progress bar
    //   2. "The Retail Revolution" (1/8/1), tempting fans deal
    //   3. "THE CRASH" (1/10/1), super event + dynamic consequences
    //   4. "Ashes to Opportunities" (2/2/3), post-crash buy competitor
    //   5. "Surviving the Crash" (2/7/1), dynamic recovery
    //
    // Core design: deals before crash seem like free money but determine
    // how hard the crash hits. Post-crash, risk-taking is rewarded.
    // -----------------------------------------------------------------------

    // EVENT 1b: PRE-CRASH WARNING (~1/9/3, 2 weeks before crash)
    // Atmospheric foreshadowing. Tells the player something is coming.
    // Also referenced in the crash event chain's event list at the top of the file.
    GDT.addEvent({
        id: "allconsoles2026-precrash-warning",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.precrashWarningFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("1/9/3");
        },
        getNotification: function (company) {
            company.flags.precrashWarningFired = true;
            return new Notification({
                header: "Storm Clouds Over the Industry",
                text: "Something is wrong. Retailers across North America are cutting video game orders. Unsold cartridges are piling up, and some stores are reducing shelf space as home computers become stronger competitors. Console publishers are reporting weaker sales and several of your rivals are taking losses.\n\nNobody is using the word 'crash' yet. But the people who sell your games are getting nervous. Something is coming.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/warning.png",
                buttonText: "How bad can it get?",
                type: "IndustryNews"
            });
        }
    });

    // EVENT 1: "The Licensing Goldmine" (~1/5/1)
    // A film studio offers cash for a rush tie-in game. Progress bar mechanic.
    GDT.addEvent({
        id: "allconsoles2026-crash-licensing-deal",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.licensingDealOffered) return false;
            return company.currentWeek >= General.getWeekFromDateString("1/5/1");
        },
        getNotification: function (company) {
            company.flags.licensingDealOffered = true;
            return new Notification({
                sourceId: "allconsoles2026-crash-licensing-deal",
                header: "The Licensing Goldmine".localize(),
                text: "A major film studio has just knocked on your garage door with an incredible offer. They have a blockbuster movie releasing this summer and they want YOU to develop the official tie-in video game.\n\nThere's just one catch: the movie premieres in a few weeks, and they need the game ready by then. You're not sure you can pull it off working alone, but the money would go a long way.\n\nThis could be easy money... or a dangerous distraction.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/licensing_deal.png",
                buttonText: "Decide",
                options: ["Take the deal!".localize(), "We don't do rush jobs.".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};

            if (decision === 0) {
                // Took the deal: the green training bar starts when the boss has no
                // research entry (see the start guard above); otherwise the weekly
                // retry starts it once the boss is free.
                company.flags.tookLicensingDeal = true;
                // The flag is set now so a save in the next two seconds keeps the deal;
                // the start itself waits until the decision popup has closed.
                company.flags.acLicensingPending = true;
                setTimeout(function () {
                    try { _startPendingBossTraining("acLicensingPending", company); } catch (e) {}
                }, 2000);

                // Cash reward + notification fires when training bar completes
                // (handled by Training.crashLicensingProject.complete callback)

            } else {
                company.flags.declinedLicensingDeal = true;

                company.notifications.push(new Notification({
                    header: "Deal Declined",
                    text: "You let out a sigh of relief. It was a lot of money to turn down, but there's no way you could have shipped something you'd be proud of in that timeframe.\n\nThe studio moves on to another developer. You hear they found someone willing to do it. Time will tell if that was the right call.".localize(),
                    buttonText: "Quality first."
                }));
            }
        }
    });

    // EVENT 2: "The Retail Revolution" (~1/8/1)
    // MegaMart wants exclusivity with full return rights.
    GDT.addEvent({
        id: "allconsoles2026-crash-retail-deal",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.retailDealOffered) return false;
            return company.currentWeek >= General.getWeekFromDateString("1/8/1");
        },
        getNotification: function (company) {
            company.flags.retailDealOffered = true;
            return new Notification({
                sourceId: "allconsoles2026-crash-retail-deal",
                header: "The Retail Revolution".localize(),
                text: "MegaMart, the country's biggest electronics retailer, has a proposal. They want to massively expand their video game section and feature YOUR games front and center. The visibility would be enormous.\n\nHowever, there's a clause in the contract: MegaMart reserves the right to return ALL unsold inventory for a full refund. Something about that clause makes you uneasy, but the exposure could be incredible for a small garage operation like yours.\n\nEvery other developer in town is jumping at this opportunity.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/retail_deal.png",
                buttonText: "Decide",
                options: ["Sign the deal!".localize(), "That return policy is a trap.".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};

            if (decision === 0) {
                company.flags.signedRetailDeal = true;
                company.adjustFans(1000);
                var shelfTitle = _acLatestTitleOn(company, null);

                company.notifications.push(new Notification({
                    header: "MegaMart Partnership Live!",
                    text: (shelfTitle
                        ? "Your games are now front and center in every MegaMart store across the country! Customers are picking up {0} on impulse. You can barely keep up with demand from your little garage.\n\n+1,000 fans. Life is good.".localize().format(shelfTitle)
                        : "Your games are now front and center in every MegaMart store across the country! Customers are picking up your titles on impulse. You can barely keep up with demand from your little garage.\n\n+1,000 fans. Life is good.".localize()),
                    buttonText: "We're everywhere!"
                }));
            } else {
                company.flags.declinedRetailDeal = true;

                company.notifications.push(new Notification({
                    header: "MegaMart Moves On",
                    text: "You sit back in your chair and shake your head. Return clauses have destroyed companies before. You'll grow at your own pace. Other developers rush to sign the deal instead.\n\nYou can't help wondering if you're being too cautious.".localize(),
                    buttonText: "Better safe than sorry."
                }));
            }
        }
    });

    // EVENT 3: "THE CRASH" (1/10/1), super event
    // Same overlay as before, but with dynamic consequences based on pre-crash deals.
    GDT.addEvent({
        id: "allconsoles2026-videogame-crash-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.crashEventFired) return false;
            if (company.currentWeek >= General.getWeekFromDateString("1/10/1")) {
                company.flags.crashEventFired = true;

                showSuperEvent({
                    image: allconsoles2026_modPath + "/images/notifications/videogamecrashhighquality.png",
                    header: "THE GREAT VIDEO GAME CRASH",
                    dateline: "OCTOBER 1983",
                    deck: "Retailers slash cartridge orders as the console market buckles".localize(),
                    imageCaption: "Surplus Atari games and equipment are buried at a New Mexico landfill.".localize(),
                    text: "The North American home-console market is in freefall. Store shelves are overflowing with unsold cartridges, retailers are slashing new orders, and consumer confidence has fallen sharply.\n\nAtari has sent truckloads of surplus games and equipment, including copies of E.T., to a landfill in Alamogordo, New Mexico. Publishers are failing, hardware companies are retreating, and nobody knows how deep the damage will go.\n\nSome observers are already declaring home consoles dead. Others insist the market can recover. For now, survival is all that matters.".localize(),
                    buttonText: "Survive.",
                    sound: allconsoles2026_modPath + "/sounds/crash1983.ogg",
                    volume: 0.3,
                    mood: "negative"
                });

                // Count how many "greedy" deals the player took and store for consequence event
                var dealsTaken = 0;
                if (company.flags.tookLicensingDeal) dealsTaken++;
                if (company.flags.signedRetailDeal) dealsTaken++;
                company.flags.crashDealsTaken = dealsTaken;
            }
            return false; // Never fire getNotification
        },
        getNotification: function (company) {
            return new Notification({ header: "Crash", text: ".", buttonText: "OK" });
        }
    });

    // EVENT 3b: Crash Consequences (fires ~1 week after crash)
    // Handles all gameplay penalties in getNotification where changes persist.
    GDT.addEvent({
        id: "allconsoles2026-crash-consequences",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.crashEventFired) return false;
            if (company.flags.crashConsequencesFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("1/10/1") + 1;
        },
        getNotification: function (company) {
            company.flags.crashConsequencesFired = true;
            // Apply crash damage to all active rival studios
            try { if (typeof window.acApplyCrashDamage === 'function') window.acApplyCrashDamage(); } catch (e) { }
            var dealsTaken = company.flags.crashDealsTaken || 0;

            if (dealsTaken === 0) {
                company.adjustFans(-100);
                return new Notification({
                    header: "Weathering the Storm",
                    text: "The crash is devastating the North American console business, but your conservative approach has shielded you from the worst of it. While others who chased every quick buck are collapsing under the weight of returned inventory and failed licensing deals, your small operation stands relatively firm.\n\nIt's not easy. Sales have slowed to a crawl and the future looks uncertain. But you're still here, coding away in your garage. That's more than most can say right now.\n\n-100 fans.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png",
                    buttonText: "We'll survive this.",
                    type: "IndustryNews"
                });
            } else if (dealsTaken === 1) {
                company.adjustFans(-250);
                company.adjustCash(-10000, "Crash Losses".localize());
                return new Notification({
                    header: "The Crash Hits Home",
                    text: "The market collapse is hitting you hard. One of your recent business decisions is coming back to haunt you. The money that seemed so easy to earn just months ago is evaporating as the console market crumbles.\n\nCompanies are shutting down left and right. You stare at your savings and wonder how long you can keep going.\n\n-250 fans, -10,000 cr.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png",
                    buttonText: "We'll get through this.",
                    type: "IndustryNews"
                });
            } else {
                company.adjustFans(-500);
                company.adjustCash(-40000, "Crash Losses".localize());
                if (typeof VisualsManager !== "undefined") VisualsManager.updatePoints();
                return new Notification({
                    header: "Total Devastation",
                    text: "The crash has hit you like a freight train. MegaMart is demanding full refunds for mountains of unsold cartridges, and that rushed tie-in game has become a symbol of everything wrong with the industry. Gaming publications are using YOUR name as a cautionary tale of greed.\n\nYou sit alone in your garage surrounded by boxes of returned games. Every deal you took, every shortcut, it all led here. You're not sure if you can recover from this.\n\n-500 fans, -40,000 cr.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png",
                    buttonText: "What have we done.",
                    type: "IndustryNews"
                });
            }
        }
    });

    // EVENT 4: "Ashes to Opportunities" (2/2/3)
    // Post-crash: buy a bankrupt competitor for a potential future payoff.
    var CRASH_BUST_CHANCE = 0.15;
    GDT.addEvent({
        id: "allconsoles2026-crash-opportunity",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.crashOpportunityOffered) return false;
            return company.currentWeek >= General.getWeekFromDateString("2/2/3");
        },
        getNotification: function (company) {
            company.flags.crashOpportunityOffered = true;
            return new Notification({
                sourceId: "allconsoles2026-crash-opportunity",
                header: "Ashes to Opportunities".localize(),
                text: "A fellow developer down the street has gone bankrupt. Their entire game catalog, development tools, and equipment are being sold at auction for a fraction of their value. You've done the math: 22,000 cr. could buy everything.\n\nIt's a huge gamble. The market might never recover. But if it does, those game franchises and tools could be worth ten times what you paid.\n\nYour family thinks you're crazy for even considering it.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/crash_opportunity.png",
                buttonText: "Decide",
                options: ["Buy them out! (22k cr.)".localize(), "We can't afford risks right now.".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};

            if (decision === 0) {
                company.adjustCash(-22000, "Competitor Acquisition".localize());
                company.flags.boughtCompetitor = true;
                // Without a risk 87 % of players bought, so the gamble has a
                // real downside. In CRASH_BUST_CHANCE of purchases
                // the catalog turns out worthless; the recovery event then
                // pays what not buying would have paid, so the 22,000 is lost.
                company.flags.competitorBust = company.getRandom() < ACM.luck.bad(CRASH_BUST_CHANCE, company);

                company.notifications.push(new Notification({
                    header: "Acquisition Complete",
                    text: "You've just bought an entire game catalog and a garage full of development equipment for the price of a used car. Your family thinks you've lost your mind.\n\nThe acquired library includes several well known franchises and the development tools are actually more advanced than yours. If, and it's a big if, the market recovers, this could be the best investment you've ever made.\n\n-22,000 cr.".localize(),
                    buttonText: "Fortune favors the bold."
                }));
            } else {
                company.flags.playedSafe = true;

                company.notifications.push(new Notification({
                    header: "Playing It Safe",
                    text: "You watch the auction from a distance. The bankrupt studio's assets sell for pennies to a handful of brave, or foolish, buyers.\n\nYour cash reserves are intact. In these uncertain times, that might be worth more than any gamble. But a small voice in the back of your head wonders: what if the market comes back?".localize(),
                    buttonText: "Cash is king."
                }));
            }
        }
    });

    // EVENT 5: "Surviving the Crash" (2/7/1), Dynamic Recovery
    // Rewards scaled by ALL previous choices in the chain.
    GDT.addEvent({
        id: "allconsoles2026-videogame-crash-recovery-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.crashRecoveryEventFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("2/7/1");
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.crashRecoveryEventFired = true;

            var dealsTaken = company.flags.crashDealsTaken || 0;
            var boughtCompetitor = company.flags.boughtCompetitor || false;
            var bust = boughtCompetitor && company.flags.competitorBust === true;

            // Calculate rewards based on choices
            var fanReward = 0;
            var rpReward = 0;
            var cashReward = 0;
            var text = "";

            if (bust) {
                // The purchase came to nothing: the rewards of not buying.
                fanReward = dealsTaken === 0 ? 1500 : dealsTaken === 1 ? 800 : 300;
                rpReward = dealsTaken === 0 ? 10 : dealsTaken === 1 ? 5 : 2;
                cashReward = dealsTaken === 0 ? 30000 : dealsTaken === 1 ? 15000 : 0;
                // Whole lines rather than a template, so each language writes
                // its own thousands separator.
                var bustLine = ["+1,500 fans, +10 research points, +30,000 cr.", "+800 fans, +5 research points, +15,000 cr.", "+300 fans, +2 research points."];
                text = "The market is limping back, but the catalog you bought at auction has turned out to be worth almost nothing. The best franchises had been licensed away long before the bankruptcy, and most of the equipment did not survive the move.\n\nSome gambles do not pay off. You are still standing, which is more than many developers can say.".localize() + "\n\n" +
                    bustLine[Math.min(dealsTaken, 2)].localize();
            } else if (dealsTaken === 0 && boughtCompetitor) {
                // BEST: cautious pre-crash + bold post-crash
                fanReward = 3000;
                rpReward = 15;
                cashReward = 100000;
                text = "The market is showing tentative signs of life. A few retailers are cautiously increasing their game orders again, but it is early and nothing is certain. Your caution before the crash and your bold acquisition afterward have left you better positioned than almost anyone else still standing.\n\nYou are not out of the downturn yet. But you are ahead of the curve.\n\n+3,000 fans, +15 research points, +100,000 cr.".localize();
            } else if (dealsTaken === 0 && !boughtCompetitor) {
                fanReward = 1500;
                rpReward = 10;
                cashReward = 30000;
                text = "The market has not recovered. It is stabilizing, barely, but the damage runs deep. A few surviving publishers and retailers are testing whether consumers will trust home-console games again.\n\nYour conservative approach kept you alive when others collapsed. Your name is not attached to the rushed games and broken promises that poisoned the market. That matters more right now than it might seem.\n\n+1,500 fans, +10 research points, +30,000 cr.".localize();
            } else if (dealsTaken === 1 && boughtCompetitor) {
                fanReward = 2000;
                rpReward = 10;
                cashReward = 65000;
                text = "The market is still damaged, but there are signs it will not stay this way. The studios that bet on the recovery early are starting to see results. Your acquisition during the downturn was a genuine risk at the time.\n\nDespite the pre-crash missteps, that one bold move may have just kept your studio alive. The catalog and tools you picked up cheap are your best assets right now.\n\n+2,000 fans, +10 research points, +65,000 cr.".localize();
            } else if (dealsTaken === 1 && !boughtCompetitor) {
                fanReward = 800;
                rpReward = 5;
                cashReward = 15000;
                text = "The market is still in bad shape. Companies are still folding, retailers are still cautious, and nobody is calling it a recovery. You made it through, but the crash damage is real and recent.\n\nYou are still here. Many developers are not. That matters. But the scars will take time.\n\n+800 fans, +5 research points, +15,000 cr.".localize();
            } else if (dealsTaken === 2 && boughtCompetitor) {
                fanReward = 1000;
                rpReward = 5;
                cashReward = 35000;
                text = "The market is barely breathing. Some retailers are showing cautious interest again, but the consumer trust that once drove the home-console boom is nowhere close to rebuilt. You came as near to the edge as anyone.\n\nThe acquisition was the only thing that kept you from going under entirely. Those franchises and tools will not pay off immediately, but they exist. Right now that is enough.\n\n+1,000 fans, +5 research points, +35,000 cr.".localize();
            } else {
                // WORST: greedy pre-crash + safe post-crash
                fanReward = 300;
                rpReward = 2;
                cashReward = 0;
                text = "The market is not recovering. Industry insiders do not know if it ever fully will. Some retailers are showing cautious interest again, but nobody is calling it a turnaround.\n\nYou made every mistake there was to make, then refused the one move that might have helped you recover. You are still here, technically. Your reputation is not.\n\n+300 fans, +2 research points.".localize();
            }

            company.adjustFans(fanReward);
            company.researchPoints += rpReward;
            if (cashReward > 0) company.adjustCash(cashReward, "Post-Crash Recovery".localize());
            if (typeof VisualsManager !== "undefined") VisualsManager.updatePoints();

            return new Notification({
                header: "Surviving the Crash",
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png",
                buttonText: "Time will tell.",
                type: "IndustryNews"
            });
        }
    });

    // The PS2 Piracy Event
    GDT.addEvent({
        id: "allconsoles2026-ps2-piracy-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.ps2PiracyEventFired) return false;

            // Preserve the exact qualifying PS2 game. Looking only at gameLog.last()
            // loses the target if another game or a port ships during the delay.
            if (!company.gameLog || company.gameLog.length < 1) return false;

            for (var gameIndex = company.gameLog.length - 1; gameIndex >= 0; gameIndex--) {
                var candidate = company.gameLog[gameIndex];
                if (!candidate || typeof candidate.releaseWeek !== "number") continue;
                if (company.currentWeek < candidate.releaseWeek + 3) continue;

                var platforms = candidate.platforms || [];
                for (var platformIndex = 0; platformIndex < platforms.length; platformIndex++) {
                    if (platforms[platformIndex] && platforms[platformIndex].id === "Playsystem 2") {
                        company.flags.ps2PiracyTargetGameId = candidate.id;
                        return true;
                    }
                }
            }
            return false;
        },
        getNotification: function (company) {
            company.flags.ps2PiracyEventFired = true;
            var targetGame = _acFindReleasedGameById(company, company.flags.ps2PiracyTargetGameId);
            var targetDescription = targetGame && targetGame.title
                ? '"' + targetGame.title + '"'
                : "our PlayStation 2 release".localize();
            return new Notification({
                sourceId: "allconsoles2026-ps2-piracy-event",
                header: "PlayStation 2 Piracy Scare".localize(),
                text: "Boss, our lead engineer just came into my office looking worried. Modchips and copied discs remain a serious problem on the PlayStation 2, and unauthorized copies of {0} are circulating. He suggests investing {1} cr. in software-level copy protection, updates and retailer support for our future releases.\n\nOur marketing lead points out that unofficial copies can also expose our work to players in places where formal distribution is weak, even if that reach does not replace lost sales. What should we do?".localize().format(targetDescription, UI.getShortNumberString(500000)),
                image: allconsoles2026_modPath + "/images/notifications/ps2piracy.png",
                buttonText: "Decide",
                type: "AutoPopup",
                options: ["Pay {0} cr. for Anti-Piracy Tools".localize().format(UI.getShortNumberString(500000)), "Accept the Unofficial Reach".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            var psGame = _acFindReleasedGameById(company, company.flags && company.flags.ps2PiracyTargetGameId);
            var psTitle = psGame && psGame.title ? '"' + psGame.title + '"' : "";
            if (decision === 0) {
                company.adjustCash(-500000, "Anti-Piracy Tools".localize());
                company.researchPoints += 10;
                try { VisualsManager.updatePoints(); } catch (e) {}
                var salesBoost = ACM.luck.pay(350000, company, 1000);
                var n = new Notification({
                    header: "Sales Recovering",
                    text: psTitle
                        ? "The new copy-protection tools, software updates and retailer campaign have made casual copying less convenient. Retail partners report stronger sales of {0}, and the engineering work has taught the team useful lessons for future releases.".localize().format(psTitle)
                        : "The new copy-protection tools, software updates and retailer campaign have made casual copying less convenient. Retail partners report stronger sales, and the engineering work has taught the team useful lessons for future releases.".localize(),
                    buttonText: "Worth it.",
                    weeksUntilFired: 4
                });
                n.adjustCash(salesBoost, "Recovered Sales Revenue".localize());
                company.notifications.push(n);
            } else if (decision === 1) {
                // Ignored piracy, gained fans
                company.adjustFans(1000);
                var nPiracy = new Notification({
                    header: "Unofficial Reach",
                    text: psTitle
                        ? "We decided not to invest in new anti-piracy measures. Unauthorized copies continue to circulate, costing some potential sales, but they also introduce {0} to players beyond our normal retail reach. A portion of that wider audience has started following the studio.".localize().format(psTitle)
                        : "We decided not to invest in new anti-piracy measures. Unauthorized copies continue to circulate, costing some potential sales, but they also introduce the game to players beyond our normal retail reach. A portion of that wider audience has started following the studio.".localize(),
                    buttonText: "Radical!"
                });
                company.activeNotifications.addRange(nPiracy.split());
            }
        }
    });

    // The PSN Outage Event (2011) - relevant only during 20/2/1-20/2/4
    // and only if the player already has a Playsystem 3 or PPS game.
    GDT.addEvent({
        id: "allconsoles2026-psn-outage-event",
        isRandom: false,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.psnOutageEventFired || company.flags.psnOutageEventExpired) return false;

            var targetWeek = General.getWeekFromDateString("20/2/1");
            var windowEnd = General.getWeekFromDateString("20/2/4");
            if (company.currentWeek < targetWeek) return false;
            if (company.currentWeek > windowEnd) {
                company.flags.psnOutageEventExpired = true;
                return false;
            }

            // Triggers if player has ever released a game on Playsystem 3 OR PPS (PSP)
            var hasSonyGame = company.gameLog && company.gameLog.some(function (game) {
                return game.platforms && game.platforms.some(function (p) {
                    return p.id === "Playsystem 3" || p.id === "PPS";
                });
            });

            return hasSonyGame;
        },
        // 4M (800,000 until 2026-10-16: 95 % paid at year 20, when the
        // median studio holds about 77M); riding it out can now cost up to
        // 200,000 fans (was 50,000), so both sides weigh.
        getNotification: function (company) {
            company.flags.psnOutageEventFired = true;
            var psnTitle = _acLatestTitleOn(company, ["Playsystem 3", "PPS"]);
            return new Notification({
                sourceId: "allconsoles2026-psn-outage-event",
                header: "PSN Security Breach".localize(),
                text: psnTitle
                    ? "Boss, this is bad. Sony has taken PlayStation Network offline after discovering an illegal and unauthorized intrusion. Personal information associated with roughly 77 million accounts may have been compromised, and online features in our PlayStation 3 and PSP games, {0} among them, are unavailable.\n\nOur PR team is fielding thousands of angry messages. We can invest {1} cr. in our own account security, customer support and public communication, or we can ride it out and hope the backlash blows over on its own.".localize().format(psnTitle, UI.getShortNumberString(4000000))
                    : "Boss, this is bad. Sony has taken PlayStation Network offline after discovering an illegal and unauthorized intrusion. Personal information associated with roughly 77 million accounts may have been compromised, and online features in our PlayStation 3 and PSP games are unavailable.\n\nOur PR team is fielding thousands of angry messages. We can invest {0} cr. in our own account security, customer support and public communication, or we can ride it out and hope the backlash blows over on its own.".localize().format(UI.getShortNumberString(4000000)),
                image: allconsoles2026_modPath + "/images/notifications/psnsecuritybreach.png",
                buttonText: "Decide",
                type: "AutoPopup",
                options: ["Invest {0} cr. in Security".localize().format(UI.getShortNumberString(4000000)), "Ride it out".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (decision === 0) {
                company.adjustCash(-4000000, "PSN Security Overhaul".localize());
                var fanLoss = 500;
                company.adjustFans(-fanLoss);
                var n = new Notification({
                    header: "Security Restored",
                    text: "We hardened our own systems, expanded customer support and kept players informed while Sony worked to restore PSN. The gaming press praised our swift response. Some fans were still frustrated by the downtime and left, but our reputation is largely intact.".localize(),
                    buttonText: "Phew.",
                    weeksUntilFired: 3
                });
                company.notifications.push(n);
            } else if (decision === 1) {
                // Ride it out - penalties come when the backlash hits (separate event below)
                company.flags.psnRideItOut = true;
                company.flags.psnBacklashWeek = company.currentWeek + 4;
            }
        }
    });

    // PSN Backlash (delayed consequence of riding it out)
    GDT.addEvent({
        id: "allconsoles2026-psn-backlash",
        isRandom: false,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.psnRideItOut) return false;
            return company.currentWeek >= company.flags.psnBacklashWeek;
        },
        getNotification: function (company) {
            company.flags.psnRideItOut = false;
            // Fan loss: 12-18% of current fans, min 500, max 200,000 (50,000 until 2026-10-16)
            var fanLoss = Math.max(500, Math.min(200000, Math.floor(company.fans * (0.12 + 0.06 * ACM.luck.roll(Math.random(), false, company)))));
            company.adjustFans(-fanLoss);
            company.researchPoints = Math.max(0, company.researchPoints - 5);
            try { VisualsManager.updatePoints(); } catch (e) {}
            return new Notification({
                header: "PSN Backlash",
                text: "The outage dragged on for nearly 4 weeks. The gaming press tore us apart for our silence, and frustrated players abandoned us in droves. We took a heavy hit to our fan base and lost valuable research progress. Next time, we should act faster.".localize(),
                buttonText: "Lesson learned.",
                type: "IndustryNews"
            });
        }
    });

    // The Red Ring of Death Event - relevant only during 18/9/1-18/9/2.
    GDT.addEvent({
        id: "allconsoles2026-rrod-event",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.rrodEventFired || company.flags.rrodEventExpired) return false;

            // July 5, 2007: Microsoft announces expanded RRoD warranty coverage.
            var targetWeek = General.getWeekFromDateString("18/9/1");
            var windowEnd = General.getWeekFromDateString("18/9/2");
            if (company.currentWeek < targetWeek) return false;
            if (company.currentWeek > windowEnd) {
                company.flags.rrodEventExpired = true;
                return false;
            }

            if (!company.gameLog || company.gameLog.length < 1) return false;

            // Only triggers if the player has ever released a game on mBox 360
            return company.gameLog.some(function (game) {
                return game.platforms && game.platforms.some(function (p) {
                    return p.id === "mBox 360";
                });
            });
        },
        getNotification: function (company) {
            company.flags.rrodEventFired = true;
            var fanLoss = 3000;
            company.adjustFans(-fanLoss);
            var ringTitle = _acLatestTitleOn(company, ["mBox 360"]);
            return new Notification({
                header: "Red Ring of Death",
                text: ringTitle
                    ? "Boss, Microsoft has acknowledged an unacceptable number of Xbox 360 repairs associated with the three flashing red lights known as the 'Red Ring of Death'. The company is extending warranty coverage for this failure to three years and expects to record a charge of between $1.05 billion and $1.15 billion.\n\nMany affected players cannot use their consoles or launch our games, {0} included, while their systems are repaired or replaced. The disruption is reducing our active audience on the platform, and we are seeing a drop in our own fan base.".localize().format(ringTitle)
                    : "Boss, Microsoft has acknowledged an unacceptable number of Xbox 360 repairs associated with the three flashing red lights known as the 'Red Ring of Death'. The company is extending warranty coverage for this failure to three years and expects to record a charge of between $1.05 billion and $1.15 billion.\n\nMany affected players cannot use their consoles or launch our games while their systems are repaired or replaced. The disruption is reducing our active audience on the platform, and we are seeing a drop in our own fan base.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/xbox360ringofdeath.png",
                buttonText: "Unfortunate.",
                type: "IndustryNews"
            });
        }
    });

    // Xbox One E3 Reveal Disaster
    GDT.addEvent({
        id: "allconsoles2026-xbox-one-e3-reveal",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.xboxOneE3Fired) return false;
            return company.currentWeek >= General.getWeekFromDateString("22/9/2");
        },
        getNotification: function (company) {
            company.flags.xboxOneE3Fired = true;
            return new Notification({
                header: "Xbox One Policy Backlash at E3",
                text: "Microsoft unveiled the Xbox One in May with a presentation centered heavily on television and entertainment. At E3, the company has now shown more games and announced a $499 launch price, but its proposed software policies are dominating the conversation.\n\nThe announced system would require the console to connect to the internet at least once every 24 hours and would place new limits on lending, reselling and sharing disc-based games. It is not literally always online, but the mandatory check-in has still drawn fierce criticism.\n\nSony has announced the PlayStation 4 at $399 and emphasized that disc-based games can be traded or lent without the same restrictions. Microsoft now faces a serious challenge in explaining the value of its approach before launch.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/xboxonee3reveal.png",
                buttonText: "Drama!",
                type: "IndustryNews"
            });
        }
    });

    // -----------------------------------------------------------------------
    // MARKETING STUNT EVENT (inspired by EA's Dante's Inferno E3 2009 protest)
    //
    // Trigger: fires mid-development (past 50% progress) on a Mature game,
    //          after 19/4/3. Uses GDT.addEvent trigger (checked every week).
    //
    // Two choices, both settled three weeks after the decision, while the game
    // is usually still in development so the hype counts:
    //   1. Stage the Protest Stunt (1% of the studio's cash, at least 200k):
    //      50/50, viral (+150 hype, +6% fans) or exposed (-50 hype, -2% fans).
    //   2. Grassroots Campaign (free): +40 hype, +1.5% fans.
    // At year 19-24 the median studio has about 420,000 fans and 70-77M in
    // cash, so the amounts are shares of the studio's fans and cash. The
    // protest gives more on average (+50 hype, +2% fans) in return for its
    // price and risk, so neither choice is better in every way (with fixed
    // fan amounts the free campaign was, and took 50 of 66 answers).
    // -----------------------------------------------------------------------
    var MKT = { SHARE: 0.01, MIN: 200000, WEEKS: 3,
        HIT_HYPE: 150, HIT_FANS: 0.06, MISS_HYPE: 50, MISS_FANS: 0.02, GRASS_HYPE: 40, GRASS_FANS: 0.015 };

    function _mktQuote(company) {
        var c = (typeof company.cash === "number" && isFinite(company.cash)) ? company.cash : 0;
        return Math.max(MKT.MIN, Math.round(c * MKT.SHARE / 5000) * 5000);
    }
    // The campaign's game, still in development or released; null if trashed.
    function _mktTarget(company) {
        var id = company.flags.marketingTargetGameId;
        if (!id) return null;
        if (company.currentGame && company.currentGame.id === id) return company.currentGame;
        return _acFindReleasedGameById(company, id);
    }
    // Due three weeks after the decision. A campaign chosen before
    // 2026-10-17 has no decision week and keeps the old timing, two weeks
    // after the game's release.
    function _mktDue(company) {
        var f = company.flags;
        if (typeof f.marketingDecisionWeek === "number") return company.currentWeek >= f.marketingDecisionWeek + MKT.WEEKS;
        var g = _acFindReleasedGameById(company, f.marketingTargetGameId);
        return !!g && typeof g.releaseWeek === "number" && company.currentWeek >= g.releaseWeek + 2;
    }
    function _mktFans(company, share) {
        var n = Math.round((company.fans || 0) * Math.abs(share));
        if (n > 0) company.adjustFans(share < 0 ? -n : n);
        return n;
    }
    // Hype only counts while the game is in development.
    function _mktHype(company, delta) {
        var g = company.currentGame;
        if (!g || g.id !== company.flags.marketingTargetGameId || typeof g.hypePoints !== "number") return 0;
        var before = g.hypePoints;
        g.hypePoints = Math.max(0, before + delta);
        return g.hypePoints - before;
    }
    function _mktClose(company) {
        company.flags.marketingTargetGameId = null;
        company.flags.marketingDecisionWeek = null;
    }

    // Resolve a released game by its persistent GUID. Titles are not unique and
    // can be reused, so event chains must never use a title as their identity.
    // The "Your history with ..." notices name the best-earning game on the
    // maker's platforms after the count and revenue.
    // "A", "A and B", "A, B and C"; past three titles the rest is a count.
    function _acTitleList(titles) {
        var t = (titles || []).filter(function (x) { return !!x; });
        if (t.length > 3) return "{0}, {1} and {2} other games".localize().format(t[0], t[1], t.length - 2);
        if (t.length <= 1) return t.join("");
        return "{0} and {1}".localize().format(t.slice(0, -1).join(", "), t[t.length - 1]);
    }

    // The newest released game on one of the platforms (all platforms when
    // ids is empty), for notices about the player's games in general.
    function _acLatestTitleOn(company, ids) {
        var log = (company && company.gameLog) || [];
        for (var i = log.length - 1; i >= 0; i--) {
            var g = log[i];
            if (!g || !g.title) continue;
            if (!ids || !ids.length) return g.title;
            var plats = g.platforms || [];
            for (var k = 0; k < plats.length; k++) if (plats[k] && ids.indexOf(plats[k].id) !== -1) return g.title;
        }
        return "";
    }

    function _acHistoryLead(games) {
        var best = null;
        for (var i = 0; i < (games || []).length; i++) {
            var g = games[i];
            if (g && g.title && (!best || (g.revenue || 0) > (best.revenue || 0))) best = g;
        }
        if (!best) return "";
        return " " + (games.length === 1 ? "That game was {0}." : "The biggest earner was {0}.").localize().format(best.title);
    }

    function _acFindReleasedGameById(company, gameId) {
        if (!company || !gameId || !company.gameLog) return null;
        for (var i = 0; i < company.gameLog.length; i++) {
            if (company.gameLog[i] && company.gameLog[i].id === gameId) {
                return company.gameLog[i];
            }
        }
        return null;
    }

    // Mid-development decision event
    GDT.addEvent({
        id: "allconsoles2026-marketing-stunt-decision",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.marketingStuntOffered) return false;

            // Must be developing a game
            var game = company.currentGame;
            if (!game) return false;

            // Must be a Mature game after year 19
            if (game.targetAudience !== "mature") return false;
            if (company.currentWeek < General.getWeekFromDateString("19/4/3")) return false;

            // Must be at least 50% through development
            if (typeof GameManager.getCurrentGameProgress !== "function") return false;
            if (GameManager.getCurrentGameProgress() < 0.5) return false;

            return true;
        },
        getNotification: function (company) {
            company.flags.marketingStuntOffered = true;
            company.flags.marketingTargetGameId = company.currentGame ? company.currentGame.id : null;
            // Pick two different staff members if available (skip boss at index 0)
            var staffPool = company.staff.length > 1 ? company.staff.skip(1) : company.staff;
            var marketingLead = staffPool.pickRandom();
            var communityLead = staffPool.filter(function(s) { return s !== marketingLead; });
            communityLead = (communityLead && communityLead.length > 0) ? communityLead.pickRandom() : marketingLead;
            var mName = marketingLead ? marketingLead.name : "our head of marketing".localize();
            var cName = (communityLead && communityLead !== marketingLead) ? communityLead.name : "our community manager".localize();
            var quote = _mktQuote(company);
            company.flags.marketingStuntQuote = quote;
            var mGame = company.currentGame ? company.currentGame.title : "";
            return new Notification({
                sourceId: "allconsoles2026-marketing-stunt-decision",
                header: "Controversial Marketing Idea".localize(),
                text: (mGame
                    ? "Boss, {0} just walked in with a wild idea. They want to hire actors to stage a fake protest outside the next big gaming convention, holding signs condemning our upcoming game, {1}, as 'too extreme for society.' The idea is that the outrage goes viral and generates massive media coverage.\n\n{0} is confident it will work, but admits there's a real chance it could backfire spectacularly if people see through the stunt. A protest big enough to get noticed would cost us around {2} cr.\n\nAlternatively, {3} has pitched a grassroots campaign: leaked developer diaries, hidden ARG puzzles online, and exclusive community challenges. It costs almost nothing and builds a smaller but honest buzz.\n\nWhat should we do?"
                    : "Boss, {0} just walked in with a wild idea. They want to hire actors to stage a fake protest outside the next big gaming convention, holding signs condemning our upcoming game as 'too extreme for society.' The idea is that the outrage goes viral and generates massive media coverage.\n\n{0} is confident it will work, but admits there's a real chance it could backfire spectacularly if people see through the stunt. A protest big enough to get noticed would cost us around {2} cr.\n\nAlternatively, {3} has pitched a grassroots campaign: leaked developer diaries, hidden ARG puzzles online, and exclusive community challenges. It costs almost nothing and builds a smaller but honest buzz.\n\nWhat should we do?"
                ).localize().format(mName, mGame, UI.getShortNumberString(quote), cName),
                image: allconsoles2026_modPath + "/images/notifications/dantes-inferno-protester.png",
                buttonText: "Decide",
                options: ["Stage the Protest ({0} cr.)".localize().format(UI.getShortNumberString(quote)), "Launch Grassroots Campaign".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};

            // The offer belongs to one specific game. A sidebar decision can
            // outlive it: the player can trash that game before answering,
            // and the campaign was still paid for while the result event sat
            // waiting forever for a GUID that would never reach gameLog.
            // If the target is neither in development nor released, close the
            // chain silently with no cost and no reward.
            var _mTargetId = company.flags.marketingTargetGameId;
            if (_mTargetId) {
                var _stillDeveloping = company.currentGame && company.currentGame.id === _mTargetId;
                var _released = _acFindReleasedGameById(company, _mTargetId);
                if (!_stillDeveloping && !_released) {
                    company.flags.marketingTargetGameId = null;
                    company.flags.marketingStuntChosen = false;
                    company.flags.marketingStuntResolved = true;
                    return;
                }
            }
            var quote = company.flags.marketingStuntQuote > 0 ? company.flags.marketingStuntQuote : MKT.MIN;
            company.flags.marketingStuntQuote = null;
            var mTitle = (_stillDeveloping && company.currentGame.title) || (_released && _released.title) || "";
            company.flags.marketingDecisionWeek = Math.floor(company.currentWeek);

            if (decision === 0) {
                company.adjustCash(-quote, "Marketing Stunt".localize());
                company.flags.marketingStuntChosen = true;

                company.notifications.push(new Notification({
                    header: "Stunt in Motion",
                    text: (mTitle
                        ? "The actors have been hired and the signs against {0} are being printed. Our marketing team is coordinating with a few sympathetic journalists to 'accidentally' capture the whole thing on camera. Whether this turns into genius marketing or a PR disaster... well, we'll find out after the convention."
                        : "The actors have been hired and the signs are being printed. Our marketing team is coordinating with a few sympathetic journalists to 'accidentally' capture the whole thing on camera. Whether this turns into genius marketing or a PR disaster... well, we'll find out after the convention."
                    ).localize().format(mTitle),
                    buttonText: "Here goes nothing."
                }));
            } else {
                company.flags.marketingGrassrootsChosen = true;

                company.notifications.push(new Notification({
                    header: "Community Campaign Launched",
                    text: (mTitle
                        ? "Our community manager has started seeding cryptic teasers about {0} across gaming forums and social media. Fans are already piecing together the clues and building hype. A carefully curated series of developer diaries is scheduled to drop over the coming weeks, giving players a behind the scenes look at our creative process.\n\nThe buzz is building organically. This feels genuine."
                        : "Our community manager has started seeding cryptic teasers across gaming forums and social media. Fans are already piecing together the clues and building hype. A carefully curated series of developer diaries is scheduled to drop over the coming weeks, giving players a behind the scenes look at our creative process.\n\nThe buzz is building organically. This feels genuine."
                    ).localize().format(mTitle),
                    buttonText: "The fans will love this."
                }));
            }
        }
    });

    // Marketing Stunt Result (50/50 outcome), three weeks after the decision.
    // Not a random event (until 2026-10-17 both results were, and vanilla
    // picks one random event per 36-84 weeks, so a result could come long
    // after the release, when hype no longer counts).
    GDT.addEvent({
        id: "allconsoles2026-marketing-stunt-result",
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.marketingStuntChosen) return false;
            if (company.flags.marketingStuntResolved) return false;
            // A game trashed after the decision: close the chain quietly.
            if (!_mktTarget(company)) {
                company.flags.marketingStuntChosen = false;
                company.flags.marketingStuntResolved = true;
                _mktClose(company);
                return false;
            }
            return _mktDue(company);
        },
        getNotification: function (company) {
            company.flags.marketingStuntResolved = true;
            company.flags.marketingStuntChosen = false;
            var game = _mktTarget(company);
            var title = game ? game.title : "our game".localize();

            if (company.getRandom() < ACM.luck.win(0.5, company)) {
                company.flags.marketingStuntSucceeded = true;
                var hype = _mktHype(company, MKT.HIT_HYPE);
                var gained = _mktFans(company, MKT.HIT_FANS);
                _mktClose(company);
                return new Notification({
                    header: "Stunt Goes Viral!",
                    text: "The protest stunt has exploded across social media. Millions of people are talking about {0}, and gaming news sites can't stop covering the 'controversy.' Influencers are making reaction videos, late-night hosts are joking about the signs, and the attention has brought thousands of new followers to the studio.\n\nOur marketing team is celebrating. The phones won't stop ringing with interview requests. Turns out, there really is no such thing as bad publicity.".localize().format(title) + "\n\n" +
                        (hype > 0 ? "+{0} hype for {1}, +{2} fans.".localize().format(hype, title, UI.getLongNumberString(gained)) : "+{0} fans.".localize().format(UI.getLongNumberString(gained))),
                    image: allconsoles2026_modPath + "/images/notifications/dantes-inferno-protester.png",
                    buttonText: "We did it!",
                    type: "IndustryNews"
                });
            }
            var lostHype = -_mktHype(company, -MKT.MISS_HYPE);
            var lost = _mktFans(company, -MKT.MISS_FANS);
            _mktClose(company);
            return new Notification({
                header: "Marketing Stunt Backfires",
                text: "It didn't take long for the internet to figure out our 'protesters' were paid actors. The gaming community is furious. Forums are flooded with posts calling us manipulative and dishonest. Several prominent streamers have publicly announced they're boycotting {0}.\n\nWorse still, a major gaming publication ran an exposé detailing exactly how we orchestrated the whole thing. Thousands of fans have publicly walked away from the studio, and the marketing team has gone very quiet.".localize().format(title) + "\n\n" +
                    (lostHype > 0 ? "-{0} hype for {1}, -{2} fans.".localize().format(lostHype, title, UI.getLongNumberString(lost)) : "-{0} fans.".localize().format(UI.getLongNumberString(lost))),
                image: allconsoles2026_modPath + "/images/notifications/dantes-inferno-protester.png",
                buttonText: "Lesson learned.",
                type: "IndustryNews"
            });
        }
    });

    // Grassroots Campaign Result (guaranteed positive), three weeks after the decision
    GDT.addEvent({
        id: "allconsoles2026-marketing-grassroots-result",
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.marketingGrassrootsChosen) return false;
            if (company.flags.marketingGrassrootsResolved) return false;
            if (!_mktTarget(company)) {
                company.flags.marketingGrassrootsChosen = false;
                company.flags.marketingGrassrootsResolved = true;
                _mktClose(company);
                return false;
            }
            return _mktDue(company);
        },
        getNotification: function (company) {
            company.flags.marketingGrassrootsResolved = true;
            company.flags.marketingGrassrootsChosen = false;
            var game = _mktTarget(company);
            var title = game ? game.title : "our game".localize();
            var hype = _mktHype(company, MKT.GRASS_HYPE);
            var gained = _mktFans(company, MKT.GRASS_FANS);
            _mktClose(company);

            return new Notification({
                header: "Community Buzz is Real",
                text: "The grassroots campaign has paid off beautifully. Our ARG puzzles were solved by thousands of dedicated fans who formed online communities just to crack the codes. The developer diaries humanized our team and players feel a genuine connection to {0}.\n\nGaming forums are full of threads praising our transparency and creative marketing approach. Several journalists have written pieces about how our campaign represents 'the future of authentic game marketing.' The buzz is real, and it was built on trust.".localize().format(title) + "\n\n" +
                    (hype > 0 ? "+{0} hype for {1}, +{2} fans.".localize().format(hype, title, UI.getLongNumberString(gained)) : "+{0} fans.".localize().format(UI.getLongNumberString(gained))),
                image: allconsoles2026_modPath + "/images/notifications/grasroots.png",
                buttonText: "Authentic wins.",
                type: "IndustryNews"
            });
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // EASTER EGG: "The Game # Phenomenon"
    // Triggers mid-development (35-90% progress) when the player keeps the default
    // game name ("Game #1", "Game #2", etc.). Uses vanilla's isGameProgressBetween()
    // to ensure it fires during active dev, not at the game definition screen.
    // ─────────────────────────────────────────────────────────────────────────
    GDT.addEvent({
        id: "allconsoles2026-lazy-name-event",
        trigger: function (company) {
            if (!company.currentGame) return false;
            if (company.flags && company.flags.lazyNameEventFired) return false;
            // Use vanilla's own mid-dev check (same as firstAdultGame event)
            if (!company.isGameProgressBetween(0.35, 0.9)) return false;
            var title = company.currentGame.title || "";
            if (title.indexOf("Game #") === 0) return true;
            // The game fills in its default title in the player's language
            // ("Игра №1", "Juego#1"): the same words and nothing but a number.
            var own = "Game #".localize("followed by number");
            return !!own && title.indexOf(own) === 0 && /^\s*\d+$/.test(title.slice(own.length));
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.lazyNameEventFired = true;

            var targetGame = company.currentGame;
            var gameName = targetGame ? targetGame.title : "Game #1";
            company.flags.lazyNameTargetGameId = targetGame ? targetGame.id : null;
            company.flags.lazyNameTargetTitle = gameName;

            return new Notification({
                sourceId: "allconsoles2026-lazy-name-event",
                header: "The {0} Phenomenon".localize().format(gameName),
                text: "A journalist from a popular gaming magazine has reached out for an interview. They've noticed your latest project is titled '{0}' and want to write a feature piece.\n\n\"We've been following your studio for a while now, and we have to ask, is the name '{0}' a deliberate artistic choice? A statement about the state of the industry? Our readers are dying to know.\"\n\nWord is already spreading. People are talking about the 'deeper meaning' behind the name, and the gaming press can't stop speculating.\n\nHow do you respond?".localize().format(gameName),
                image: allconsoles2026_modPath + "/images/notifications/journalist.png",
                options: ["\"It's a bold creative vision. Art speaks for itself.\"".localize(), "\"...I just forgot to change the name.\"".localize()]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var targetId = company.flags.lazyNameTargetGameId;
            var targetTitle = company.flags.lazyNameTargetTitle || "Game #";
            var targetGame = null;
            if (company.currentGame && targetId !== null && targetId !== undefined && company.currentGame.id === targetId) {
                targetGame = company.currentGame;
            }

            if (decision === 0) {
                // Leaned into it, the mystique grows
                company.adjustFans(500);
                if (targetGame) {
                    targetGame.hypePoints += 30;
                }
                if (typeof VisualsManager !== "undefined") VisualsManager.updatePoints();

                company.notifications.push(new Notification({
                    header: "\"Minimalism is the New Blockbuster\"",
                    text: (targetGame
                        ? "Your confident response has been a hit. The magazine ran a full-page feature titled 'The {0} Manifesto: Why One Developer Refuses to Name Their Games' and it's been the talk of the industry.\n\nSomehow, you've accidentally become an icon of anti-establishment game development. Other developers are calling it 'bold' and 'refreshingly honest.' Fan mail is pouring in.\n\n+500 fans, +30 hype."
                        : "Your confident response has been a hit. The magazine ran a full-page feature titled 'The {0} Manifesto: Why One Developer Refuses to Name Their Games' and it's been the talk of the industry.\n\nSomehow, you've accidentally become an icon of anti-establishment game development. Other developers are calling it 'bold' and 'refreshingly honest.' Fan mail is pouring in.\n\n+500 fans. The original project is no longer in development, so the publicity cannot add launch hype to a different game."
                    ).localize().format(targetTitle),
                    image: allconsoles2026_modPath + "/images/notifications/journalist.png",
                    buttonText: "I meant to do that."
                }));
            } else {
                // Admitted the truth, people love the honesty
                company.adjustFans(200);
                if (typeof VisualsManager !== "undefined") VisualsManager.updatePoints();

                company.notifications.push(new Notification({
                    header: "\"Refreshing Honesty in Gaming\"",
                    text: (targetGame && targetGame.title === targetTitle
                        ? "Your brutally honest admission that you simply forgot to name your game, which is why it is still called {0}, has become the most charming gaming story of the month.\n\n\"In an industry full of marketing spin, one developer just... forgot. And we love them for it.\" The article has earned you a wave of sympathy fans who appreciate the authenticity.\n\nOther small developers have started leaving default names as a tribute. A small but passionate movement is born.\n\n+200 fans."
                        : "Your brutally honest admission that you simply forgot to name your game has become the most charming gaming story of the month.\n\n\"In an industry full of marketing spin, one developer just... forgot. And we love them for it.\" The article has earned you a wave of sympathy fans who appreciate the authenticity.\n\nOther small developers have started leaving default names as a tribute. A small but passionate movement is born.\n\n+200 fans."
                    ).localize().format(targetTitle),
                    image: allconsoles2026_modPath + "/images/notifications/journalist.png",
                    buttonText: "I should probably rename it though..."
                }));
            }
            company.flags.lazyNameTargetGameId = null;
            company.flags.lazyNameTargetTitle = null;
        }
    });
    // ─────────────────────────────────────────────────────────────────────────
    // TRADEMARK EVENT
    // Triggers during game development if the player names their game
    // after a real trademarked game title (from copyrightNames.js).
    // ─────────────────────────────────────────────────────────────────────────
    var COPYRIGHT_DROP_CHANCE = 0.35;
    GDT.addEvent({
        id: "allconsoles2026-copyright-event",
        isRandom: true,
        maxTriggers: 99,
        trigger: function (company) {
            if (typeof copyrightGameNames === "undefined") return false;
            if (!company.currentGame) return false;
            if (!company.isGameProgressBetween(0.3, 0.7)) return false;
            if (!company.flags) company.flags = {};
            if (company.flags.copyrightDisputePending) {
                // Keep the shared case data locked only while its actual choice
                // notification still exists. If a player dismissed an Events
                // sidebar item, release the stale lock instead of disabling all
                // future trademark disputes for the rest of the save.
                var pendingQueues = [company.activeNotifications, company.sidebarNotifications, company.notifications];
                var pendingStillQueued = false;
                for (var queueIndex = 0; queueIndex < pendingQueues.length && !pendingStillQueued; queueIndex++) {
                    var pendingQueue = pendingQueues[queueIndex];
                    if (!pendingQueue) continue;
                    for (var notificationIndex = 0; notificationIndex < pendingQueue.length; notificationIndex++) {
                        if (pendingQueue[notificationIndex] && pendingQueue[notificationIndex].sourceId === "allconsoles2026-copyright-event") {
                            pendingStillQueued = true;
                            break;
                        }
                    }
                }
                if (pendingStillQueued) return false;
                company.flags.copyrightDisputePending = false;
                company.flags.copyrightGameTitle = null;
                company.flags.copyrightSettlementCost = null;
            }

            var title = company.currentGame.title;
            if (!title) return false;

            // Already warned about this exact game title?
            var flagKey = "copyright_" + title.toLowerCase().replace(/[^a-z0-9]/g, "_");
            if (company.flags[flagKey]) return false;

            // Check against trademarked names (case-insensitive exact match)
            var titleLower = title.toLowerCase();
            for (var i = 0; i < copyrightGameNames.length; i++) {
                if (titleLower === copyrightGameNames[i].toLowerCase()) {
                    company.flags[flagKey] = true;
                    return true;
                }
            }
            return false;
        },
        getNotification: function (company) {
            var game = company.currentGame;
            var title = game ? game.title : "your game".localize();

            // Scale settlement cost with company cash (15%, min $10K, max $500K)
            var baseCost = Math.max(10000, Math.min(500000, Math.floor(company.cash * 0.15)));
            if (baseCost < 10000) baseCost = 10000;
            baseCost = ACM.luck.cost(baseCost, company, 1000);

            company.flags.copyrightGameTitle = title;
            company.flags.copyrightSettlementCost = baseCost;
            company.flags.copyrightDisputeFired = true;
            company.flags.copyrightDisputePending = true;

            // Use a real staff member as legal advisor if available
            var advisorName = "Your legal advisor".localize();
            if (company.staff && company.staff.length > 1) {
                var advisor = company.staff.skip(1).pickRandom();
                if (advisor) advisorName = advisor.name;
            }

            return new Notification({
                sourceId: "allconsoles2026-copyright-event",
                header: "Cease & Desist!".localize(),
                text: "{0} bursts into the office with alarming news: a major publisher has sent a cease-and-desist letter regarding your game \"{1}\".\n\nThey claim the name infringes on their trademark and are threatening legal action. {0} says you can either pay a settlement of {2} to make this go away quietly, or ignore it and hope they don't follow through.\n\nWhat do you want to do?".localize().format(advisorName, title, UI.getShortNumberString(baseCost)),
                options: ["Pay {0} settlement".localize().format(UI.getShortNumberString(baseCost)), "Ignore it".localize()],
                image: allconsoles2026_modPath + "/images/notifications/cease-and-desist.png"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            var title = company.flags.copyrightGameTitle || "your game".localize();
            var namedTitle = company.flags.copyrightGameTitle || "";
            var cost = company.flags.copyrightSettlementCost || 50000;
            company.flags.copyrightDisputePending = false;
            company.flags.copyrightGameTitle = null;
            company.flags.copyrightSettlementCost = null;

            if (decision === 0) {
                // Pay settlement
                var n = new Notification({
                    header: "Settlement Paid",
                    text: (namedTitle
                        ? "You reluctantly write the check. Your lawyer assures you this was the smart move: \"Trust me, you do NOT want to go up against their legal team.\" The matter is resolved, and \"{0}\" keeps its name.\n\n-{1} cr."
                        : "You reluctantly write the check. Your lawyer assures you this was the smart move: \"Trust me, you do NOT want to go up against their legal team.\" The matter is resolved and you can focus on finishing your game.\n\n-{1} cr."
                    ).localize().format(namedTitle, UI.getShortNumberString(cost)),
                    image: allconsoles2026_modPath + "/images/notifications/cease-and-desist.png"
                });
                n.adjustCash(-cost, "trademark settlement".localize());
                company.activeNotifications.addRange(n.split());
            }

            if (decision === 1) {
                // Ignoring is a gamble, as the letter's text suggests: the
                // publisher drops the claim with COPYRIGHT_DROP_CHANCE (moved
                // by luck), otherwise the lawsuit follows.
                var replyWeeks = 3 + Math.floor(3 * Math.random());
                if (Math.random() < ACM.luck.win(COPYRIGHT_DROP_CHANCE, company)) {
                    company.flags.copyrightDropped = (company.flags.copyrightDropped || 0) + 1;
                    company.notifications.push(new Notification({
                        header: "Cease & Desist!".localize(),
                        text: (namedTitle
                            ? "Weeks pass without a word from the publisher's lawyers. Then a short letter arrives: they are dropping the matter, and \"{0}\" keeps its name. Your legal advisor suspects they had bigger fish to fry."
                            : "Weeks pass without a word from the publisher's lawyers. Then a short letter arrives: they are dropping the matter. Your legal advisor suspects they had bigger fish to fry."
                        ).localize().format(namedTitle),
                        weeksUntilFired: replyWeeks,
                        image: allconsoles2026_modPath + "/images/notifications/cease-and-desist.png"
                    }));
                    return;
                }
                // Ignore, schedule follow-up lawsuit in 3-5 weeks
                company.flags.copyrightIgnored = true;
                company.flags.copyrightIgnoredTitle = title;
                company.flags.copyrightIgnoredCost = cost * 3; // Triple penalty

                // Calculate the reputational penalty now so the delayed popup
                // can show the exact same value that will be applied.
                var lawsuitFanLoss = Math.max(100, Math.min(8000, Math.floor(company.fans * (0.06 + 0.04 * ACM.luck.roll(Math.random(), false, company)))));

                var n = new Notification({
                    header: "Lawsuit Filed!",
                    text: "The publisher wasn't bluffing. Their lawyers have filed a formal trademark infringement lawsuit against your company over the game title \"{0}\". This is going to court.\n\nYour legal team says this will cost you significantly more than the original settlement would have: {1} in damages, plus the reputational hit.\n\n-{1} cr., -{2} fans.".localize().format(title, UI.getShortNumberString(cost * 3), UI.getLongNumberString(lawsuitFanLoss)),
                    weeksUntilFired: replyWeeks,
                    image: allconsoles2026_modPath + "/images/notifications/cease-and-desist.png"
                });
                n.adjustCash(-(cost * 3), "trademark lawsuit damages".localize());
                n.adjustFans(-lawsuitFanLoss);
                company.notifications.push(n);
            }
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // EVENT 12: CRASH DEVELOPMENT EVENT, "Dead Freight"
    // Random event during development (70-95%) between 2/1/1 and the end of
    // the crash (2/10/4), once per company, and only for a game on one of the
    // North American home consoles of the 1983 crash: the crash hit the
    // Atari-era console trade, while home computers kept selling and Japan's
    // market did not crash. A game in that window has exactly one platform
    // (Multi-Platform is researched from year 17).
    // When holding cost nothing and gave +5 RP, while shipping cut the game's
    // tpi/dpi by 30% and 25-35% of the fans, 271 of 279 answers in the
    // statistics held. Each choice therefore has a price and a gain:
    //   Hold: the boss polishes for two weeks (crashDelayPolish): bugs -30%,
    //         design and technology +5%, hype -25%, and the held game sells
    //         CRASH_HOLD.SALES less (the shelf space of the moment is gone).
    //         Pays off for a game the polish lifts.
    //   Ship: a budget label pays 40% of the last game's sales up front
    //         (10K to 250K) and keeps 30% of this game's sales; 20% fewer new
    //         fans from it. Pays off for a weak game or a studio short of cash.
    // ─────────────────────────────────────────────────────────────────────────
    var CRASH_CONSOLES = {
        "04e40841-063b-439f-8bbc-9b0f997331f2": 1, // Atari 2600
        "c0f169c0-bf5f-4149-bc72-3ed6b39a15b8": 1, // Atari 5200
        "b46a8924-4bb3-4ba2-b865-0fdfc1640847": 1, // Intellivision
        "3a3574ee-7486-4a7d-bf6a-d8ed29667e67": 1, // ColecoVision
        "4966b6e5-3696-4b58-8de1-e007a176a5a6": 1, // Vectrex
        "eb0c9e3d-e6e1-4a9b-ba63-92de907a5d8e": 1, // Magnavox Odyssey²
        "b3502e67-c7dd-4768-85a8-536d531d8a6b": 1  // Arcadia 2001
    };
    // With the statistics' year-2 games (401, each against the save's game
    // before it) the advance beats the label's 30% in 43% of the cases: 71-77%
    // for games scored under 7, 29% for 7 and up.
    var CRASH_SHIP = { ADVANCE: 0.4, MIN: 10000, MAX: 250000, SALES_CUT: 0.3, FANS_CUT: 0.2 };

    function _onCrashConsole(game) {
        var plats = (game && game.platforms) || [];
        for (var i = 0; i < plats.length; i++) if (plats[i] && CRASH_CONSOLES[plats[i].id]) return true;
        return false;
    }

    // The budget label's advance: 40% of what the studio's last game sold.
    function _crashAdvance(company) {
        var log = company.gameLog || [], prev = 0;
        for (var i = log.length - 1; i >= 0; i--) {
            var g = log[i];
            if (!g || (g.flags && (g.flags.isExtensionPack || g.flags.portOf))) continue;
            var s = (typeof g.totalSalesCash === "number" && isFinite(g.totalSalesCash)) ? g.totalSalesCash : (g.revenue || 0);
            if (s > 0) { prev = s; break; }
        }
        var a = Math.round(prev * CRASH_SHIP.ADVANCE / 500) * 500;
        return Math.max(CRASH_SHIP.MIN, Math.min(CRASH_SHIP.MAX, a));
    }

    // The label's share, or the shelf space a held game missed, comes off the
    // game's sales when it is released.
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var g = e && e.game;
            if (!g || !g.flags) return;
            if (g.flags.acCrashHeld && !g.flags.acCrashHeldApplied) {
                g.flags.acCrashHeldApplied = true;
                if (typeof g.totalSalesCash === "number") g.totalSalesCash = Math.floor(g.totalSalesCash * (1 - CRASH_HOLD.SALES));
            }
            if (!g.flags.acCrashBudgetLabel || g.flags.acCrashBudgetLabelApplied) return;
            g.flags.acCrashBudgetLabelApplied = true;
            if (typeof g.totalSalesCash === "number") g.totalSalesCash = Math.floor(g.totalSalesCash * (1 - CRASH_SHIP.SALES_CUT));
            if (typeof g.fansChangeTarget === "number" && g.fansChangeTarget > 0) g.fansChangeTarget = Math.floor(g.fansChangeTarget * (1 - CRASH_SHIP.FANS_CUT));
        } catch (err) {}
    });

    GDT.addEvent({
        id: "allconsoles2026-crash-shelves",
        isRandom: true,
        maxTriggers: 1,
        // No side effects here: vanilla tests every random event's trigger
        // and then picks one, so a flag set in the trigger lost the event for
        // good whenever another one was picked.
        trigger: function (company) {
            if (!company.currentGame) return false;
            if (company.flags && company.flags.crashShelvesTriggered) return false;

            // Must be in Year 2 (>= 2/1/1) but before crash ends (2/10/4)
            var currentWeek = company.currentWeek;
            var afterYear2 = General.getWeekFromDateString("2/1/1");
            var crashEnd = General.getWeekFromDateString("2/10/4");
            if (currentWeek < afterYear2 || currentWeek > crashEnd) return false;

            if (!_onCrashConsole(company.currentGame)) return false;

            // Trigger near end of development (70-95%)
            return company.isGameProgressBetween(0.7, 0.95);
        },
        getNotification: function (company) {
            var game = company.currentGame;
            var title = game ? game.title : "your game".localize();
            if (!company.flags) company.flags = {};
            company.flags.crashShelvesTriggered = true;
            // Remember WHICH game this offer is about. The decision can sit
            // unanswered in the sidebar while the player trashes that game
            // and starts another, and complete() read company.currentGame:
            // the result then hit an innocent successor, or vanished
            // entirely if no game was in development at answer time.
            company.flags._acCrashShelvesGameId = game ? game.id : null;
            var advance = _crashAdvance(company);
            company.flags._acCrashShelvesAdvance = advance;

            return new Notification({
                sourceId: "allconsoles2026-crash-shelves",
                header: "Call From Your Distributor".localize(),
                text: "The phone rings while you're debugging {0}. It's your distributor, and he sounds like he's reading from a script.\n\n\"We're canceling your pre-order allocation effective immediately. We have six warehouses packed floor to ceiling with product nobody wants. You heard what happened out west? Atari sent truckloads of surplus games and equipment to a landfill in the desert, including copies of E.T.\"\n\nHe pauses. \"I'm sorry, kid. Console games aren't moving. Call me back next year, maybe.\"\n\nTen minutes later a budget label calls. They still have shelf space in drugstores and supermarkets, they will take {0} as it is and pay {1} up front, and they keep 30% of what it earns.\n\nOr you hold it two more weeks and make it better. By then the stores that still take console games will have filled their shelves: fewer of them will stock it, and the buzz fades.".localize().format(title, UI.getShortNumberString(advance)),
                options: ["Hold it two more weeks".localize(), "Ship it now".localize()],
                image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            // Only the game the offer was made about may be affected. If it
            // is gone (trashed, or already released), the result is not
            // applied rather than moved onto whatever is in development
            // now. Falls back to currentGame for decisions that were
            // already pending from a save made before this fix.
            var targetId = company.flags ? company.flags._acCrashShelvesGameId : null;
            var game = null;
            if (typeof targetId !== "undefined" && targetId !== null) {
                if (company.currentGame && company.currentGame.id === targetId) {
                    game = company.currentGame;
                }
            } else {
                game = company.currentGame;
            }
            var advance = company.flags ? company.flags._acCrashShelvesAdvance : null;
            try {
                if (company.flags) {
                    company.flags._acCrashShelvesGameId = null;
                    company.flags._acCrashShelvesAdvance = null;
                }
            } catch (eC) {}

            if (decision === 0) {
                // Hold: the 2-week training bar starts through the boss training guard
                // (same rule as crashLicensingProject; a second queue entry for the boss
                // desynchronises vanilla's research queue). crashDelayPolish must have
                // isSkillTraining: false to avoid the vanilla _doTraining crash. The
                // flags are set now so a save in the next two seconds keeps the hold.
                company.flags._acCrashHoldGameId = game ? game.id : null;
                company.flags.acCrashDelayPending = true;
                setTimeout(function () {
                    try { _startPendingBossTraining("acCrashDelayPending", company); } catch (e) {}
                }, 2000);
            }

            if (decision === 1) {
                // Ship: the advance now, the label's share at release. A
                // decision answered after the game left gets neither.
                if (!game) return;
                if (!(advance > 0)) advance = _crashAdvance(company);
                if (!game.flags) game.flags = {};
                game.flags.acCrashBudgetLabel = true;
                var n = new Notification({
                    header: "Into the Storm",
                    text: "You ship it. The budget label sends a truck the same afternoon, and the check clears before the boxes are printed.\n\n{0} will sit in bargain bins next to cereal and batteries, under the label's logo instead of yours. Fewer people will find it, and the label keeps 30% of what it earns. But the money is in the bank today, and in this market that counts for a lot.\n\n+{1} cr. now, -30% sales and -20% new fans for {0}.".localize()
                        .format(game.title, UI.getShortNumberString(advance)),
                    image: allconsoles2026_modPath + "/images/notifications/videogamecrash.png"
                });
                n.adjustCash(advance, "budget label advance".localize());
                company.activeNotifications.addRange(n.split());
            }
        }
    });

    // ─────────────────────────────────────────────────────────────────────────
    // EVENT 22: VHS MASTER TAPE, "The Tape Is Locked"
    // A game on one of the four VHS platforms (Action Max, Video Challenger,
    // Video Driver, View-Master Interactive Vision) is a prerecorded tape that
    // can never be patched. Fires at 40-60 % of development, at most once per
    // company: the company's first VHS game rolls once (75 %), and win or
    // miss there is no second roll (acVhsTapeRolled). Terebikko is left out on purpose, its tapes are
    // licensed animation rather than footage the studio shoots.
    // Choices: reshoot (10 % of the game's costs so far, minimum 5 000, then
    // the two-week vhsReshoot boss timer: bugs -40 %, design +10 %, hype
    // -10 %), ship the master as it is (hype +15 %, and a 25 % roll arms the
    // returns follow-up), cut the sequence (technology -10 %, bugs -20 %).
    // ─────────────────────────────────────────────────────────────────────────
    var _VHS_TAPE_PLATFORMS = {
        "635ce5b8-bfee-4819-9412-f41493df3a72": "the third target run",       // Action Max
        "54f9f46a-9dd9-48db-a3bd-dd40626b9c94": "the second target run",      // Video Challenger
        "fb9d8d59-a1e2-4f16-ad59-7f6cdde3687c": "the mountain road footage",  // Video Driver
        "101bab0e-5c1f-4986-8762-ac7947dce00b": "the second branch point"     // View-Master Interactive Vision
    };

    function _acVhsPlatformOf(game) {
        if (!game || !game.platforms) return null;
        for (var i = 0; i < game.platforms.length; i++) {
            var p = game.platforms[i];
            if (p && _VHS_TAPE_PLATFORMS[p.id]) return p;
        }
        return null;
    }

    GDT.addEvent({
        id: "allconsoles2026-vhs-master-tape",
        maxTriggers: 1,
        // One roll per company, when its first VHS game reaches 40-60%: 75%
        // of the studios that make a VHS game get the event, once. As a
        // random event it fired only when vanilla's random-event timer
        // (36-84 weeks) ran out inside the window, and a miss let the next
        // VHS game roll again. Not being a random event, it fires as soon as
        // the trigger says so, and the flags set here are not lost to another
        // event.
        trigger: function (company) {
            if (!company.currentGame) return false;
            if (!company.flags) company.flags = {};
            if (company.flags.acVhsTapeFired || company.flags.acVhsTapeRolled) return false;
            if (!_acVhsPlatformOf(company.currentGame)) return false;
            if (!company.isGameProgressBetween(0.4, 0.6)) return false;
            company.flags.acVhsTapeRolled = true;
            var roll = (typeof company.getRandom === "function") ? company.getRandom() : Math.random();
            if (roll >= ACM.luck.bad(0.75, company)) return false;
            company.flags.acVhsTapeFired = true;
            return true;
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            var game = company.currentGame;
            var p = _acVhsPlatformOf(game);
            var title = game ? game.title : "your game".localize();
            var seq = (p ? _VHS_TAPE_PLATFORMS[p.id] : "the third sequence").localize();
            var pName = p ? p.name : "VHS";
            // Same guard as Dead Freight: remember which game the decision is
            // about, since the popup can wait in the sidebar past a trash or
            // a release.
            company.flags._acVhsTapeGameId = game ? game.id : null;
            company.flags._acVhsTapeTitle = title;

            return new Notification({
                sourceId: "allconsoles2026-vhs-master-tape",
                header: "The Tape Is Locked".localize(),
                text: "The duplication house needs the master tape for {0} by Friday. Everything on it is final: once the footage is pressed to VHS, no patch, no balance pass and no extra level will ever reach a player.\n\nYour designers want two more weeks to reshoot {1}, where playtesters keep missing the cue. Marketing points out that the {2} shelf slots for the holidays are already booked.\n\nWhat goes on the master?".localize().format(title, seq, pName),
                options: ["Reshoot the sequence".localize(), "Ship the master as it is".localize(), "Cut the sequence".localize()],
                image: allconsoles2026_modPath + "/images/notifications/vhs_master_tape.png"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company) return;
            if (!company.flags) company.flags = {};
            var targetId = company.flags._acVhsTapeGameId;
            var game = (company.currentGame && targetId && company.currentGame.id === targetId) ? company.currentGame : null;
            var title = company.flags._acVhsTapeTitle || "the game".localize();

            if (decision === 0) {
                // Reshoot: the id flag stays set until vhsReshoot.complete()
                // reads it. Cash is charged now, the pending flag is set
                // synchronously (a save in the next two seconds keeps it).
                if (game) {
                    var cost = Math.max(5000, Math.round(((game.costs || 0) * 0.10) / 500) * 500);
                    company.adjustCash(-cost, "VHS reshoot".localize());
                    company.flags.acVhsReshootPending = true;
                    setTimeout(function () {
                        try { _startPendingBossTraining("acVhsReshootPending", company); } catch (e) {}
                    }, 2000);
                } else {
                    company.flags._acVhsTapeGameId = null;
                }
                return;
            }

            company.flags._acVhsTapeGameId = null;
            if (decision === 1) {
                var armed = false;
                if (game) {
                    if (typeof game.hypePoints === "number") game.hypePoints = Math.floor(game.hypePoints * 1.15);
                    var roll = (typeof company.getRandom === "function") ? company.getRandom() : Math.random();
                    if (roll < ACM.luck.bad(0.25, company)) {
                        armed = true;
                        company.flags.acVhsReturnsGameId = game.id;
                        company.flags.acVhsReturnsTitle = game.title;
                    }
                }
                company.notifications.push(new Notification({
                    header: "Master Sent",
                    text: "The courier leaves with the master tape the same afternoon, and marketing confirms the holiday shelf slots for {0} before the office closes.\n\nWhatever is on that tape is now the game. The designers go back to their desks without saying much.".localize().format(title),
                    image: allconsoles2026_modPath + "/images/notifications/vhs_master_tape.png",
                    buttonText: "Back to work"
                }));
            } else {
                if (game) {
                    if (typeof game.technologyPoints === "number") game.technologyPoints = Math.floor(game.technologyPoints * 0.9);
                    if (typeof game.bugs === "number") game.bugs = Math.max(0, Math.floor(game.bugs * 0.8));
                }
                company.notifications.push(new Notification({
                    header: "A Shorter Tape",
                    text: "The sequence is cut from the master and the tape for {0} runs a few minutes shorter. The cue that kept tripping playtesters is gone, and so is the footage around it.\n\nThe duplication house gets its master on time. Reviewers will notice the running time.".localize().format(title),
                    image: allconsoles2026_modPath + "/images/notifications/vhs_master_tape.png",
                    buttonText: "It ships"
                }));
            }
        }
    });

    // Follow-up to "ship the master as it is": six weeks after release, if the
    // roll armed it and the game scored below 6, retailers send tapes back.
    // Six weeks rather than two so a share of the sales exists to take the 3 %
    // from; a title that scored 6 or better disarms the flag and nothing fires.
    GDT.addEvent({
        id: "allconsoles2026-vhs-returns",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags || !company.flags.acVhsReturnsGameId) return false;
            var game = _acFindReleasedGameById(company, company.flags.acVhsReturnsGameId);
            if (!game || typeof game.releaseWeek !== "number") return false;
            if (company.currentWeek < game.releaseWeek + 6) return false;
            if (!(game.score < 6)) {
                company.flags.acVhsReturnsGameId = null;
                return false;
            }
            return true;
        },
        getNotification: function (company) {
            var game = _acFindReleasedGameById(company, company.flags.acVhsReturnsGameId);
            company.flags.acVhsReturnsGameId = null;
            var title = game ? game.title : (company.flags.acVhsReturnsTitle || "the game".localize());
            var cash = game ? Math.round((game.totalSalesCash || 0) * 0.03) : 0;
            var fans = Math.max(10, Math.round(company.fans * 0.01));
            var n = new Notification({
                sourceId: "allconsoles2026-vhs-returns",
                header: "Returns Pile Up",
                text: "Retailers are sending back copies of {0}. Players found the sequence the designers wanted to reshoot, and a tape cannot be fixed after it has been pressed. Store managers do not want the boxes on the shelf next to the complaints.\n\nThe returned stock is credited back to the shops, and a few former fans remember the name for the wrong reason.".localize().format(title),
                image: allconsoles2026_modPath + "/images/notifications/vhs_master_tape.png",
                buttonText: "Noted",
                type: "IndustryNews"
            });
            if (cash > 0) n.adjustCash(-cash, "VHS returns".localize());
            n.adjustFans(-fans);
            return n;
        }
    });

    // -----------------------------------------------------------------------
    // ATARI CORPORATE HISTORY — THREE-EVENT SERIES
    //
    // Three Atari corporate-history events (informational, no player choice).
    // Each is a two-page notification: news + the player's Atari game history.
    //   1. allconsoles2026-atari-sale-1984        (2/5/2  ~ Jul 1984)
    //   2. allconsoles2026-atari-jts-merger       (9/2/4  ~ Jul 1996)
    //   3. allconsoles2026-atari-bankruptcy-2004  (21/7/2 ~ Jan 2013)
    // -----------------------------------------------------------------------

    // EVENT 1: ATARI CONSUMER BUSINESS TRANSFERRED (July 1984)
    GDT.addEvent({
        id: "allconsoles2026-atari-sale-1984",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.atariSale1984Fired) return false;
            return company.currentWeek >= General.getWeekFromDateString("2/5/2"); // July 1984
        },
        getNotification: function (company) {
            company.flags.atariSale1984Fired = true;
            return new Notification({
                sourceId: "allconsoles2026-atari-sale-1984",
                header: "Atari Consumer Business Transferred",
                text: "Warner Communications has transferred Atari's consumer electronics and home computer business to a company controlled by Jack Tramiel, the former chief executive of Commodore. In return, Warner received about $240 million in long-term notes and retained a financial interest in the new Atari Corporation. The Atari brand, home-console lines and computer business move to Tramiel's company.\n\nTramiel is imposing deep staff cuts and intends to focus the reorganized business on lower-cost home computers under his 'computers for the masses, not the classes' philosophy.\n\nWarner has retained Atari's coin-operated arcade division as a separate business, which will operate as Atari Games. The company behind Pong and the Atari 2600 no longer exists as a single entity.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                buttonText: "An era ends.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                // All Atari platforms — no vanilla Atari consoles exist in base GDT
                var atariNames = {};
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        if (all[pi] && all[pi].company === "Atari") atariNames[all[pi].name] = true;
                    }
                } catch (e2) { }

                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (atariNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio has not released a game on any Atari platform. The hardware that defined the early console industry was not part of your catalogue.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on {0} platforms, earning {1} in total revenue." : "Your studio released {2} games on {0} platforms, earning {1} in total revenue.").localize().format("Atari", revStr, gameCount) +
                        _acHistoryLead(hitGames) + " " + "The company behind that hardware no longer exists in its original form.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Atari",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // EVENT 2: ATARI CORPORATION MERGES WITH JTS (Jul 1996)
    GDT.addEvent({
        id: "allconsoles2026-atari-jts-merger",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.atariJTSMergerFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("9/2/4"); // July 30, 1996
        },
        getNotification: function (company) {
            company.flags.atariJTSMergerFired = true;
            return new Notification({
                sourceId: "allconsoles2026-atari-jts-merger",
                header: "Atari Corporation merges with JTS",
                text: "Atari Corporation has completed its merger with JTS Inc., a hard disk drive manufacturer. The deal ends Atari's twelve-year run as a gaming hardware company under Jack Tramiel.\n\nThe Jaguar, Atari's last console, launched in 1993 as a 64-bit system intended to compete with the upcoming PlayStation and Saturn. It failed to build the software library it needed and sold approximately 250,000 units before support quietly ended. The Lynx handheld and the ST computer line preceded it. None of them restored the market position Atari held before 1984.\n\nThe Atari name and intellectual property now sit inside JTS. No successor to the Jaguar has been announced. Tramiel's Atari as an independent gaming company is finished.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                buttonText: "The Jaguar goes quiet.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                var atariNames = {};
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        if (all[pi] && all[pi].company === "Atari") atariNames[all[pi].name] = true;
                    }
                } catch (e2) { }

                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (atariNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on any Atari platform. The Jaguar, the Lynx, and the ST were not part of your catalogue.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on {0} platforms, earning {1} in total revenue." : "Your studio released {2} games on {0} platforms, earning {1} in total revenue.").localize().format("Atari", revStr, gameCount) +
                        _acHistoryLead(hitGames) + " " + "Tramiel's Atari produced real hardware. It just could not close the gap.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Atari",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // EVENT 3: ATARI'S U.S. COMPANIES FILE FOR CHAPTER 11 (Jan 2013)
    GDT.addEvent({
        id: "allconsoles2026-atari-bankruptcy-2004",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.atariBankruptcy2004Fired) return false;
            return company.currentWeek >= General.getWeekFromDateString("21/7/2"); // January 21, 2013
        },
        getNotification: function (company) {
            company.flags.atariBankruptcy2004Fired = true;
            return new Notification({
                sourceId: "allconsoles2026-atari-bankruptcy-2004",
                header: "Atari's U.S. companies file for Chapter 11",
                text: "Atari Inc., Atari Interactive Inc., Humongous Inc. and California US Holdings Inc. have filed for Chapter 11 bankruptcy protection in the United States. The companies intend to separate their U.S. operations from French parent Atari S.A., formerly Infogrames, and seek independent financing.\n\nThis is not the company that created the Atari 2600 or Jaguar. Infogrames acquired the Atari name through Hasbro Interactive in 2001 and later adopted it for its publishing operations. The current business primarily develops, publishes and licenses games rather than manufacturing its own hardware.\n\nThe original Atari Corporation ceased to exist when it merged with JTS in 1996. The famous name and its game catalog have continued under different owners, but the hardware company behind Atari's classic consoles is long gone.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                buttonText: "A name without a company.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                var atariNames = {};
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        if (all[pi] && all[pi].company === "Atari") atariNames[all[pi].name] = true;
                    }
                } catch (e2) { }

                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (atariNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on any Atari platform. The Atari name meant something once. It still does to a certain generation of players.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on {0} platforms, earning {1} in total revenue." : "Your studio released {2} games on {0} platforms, earning {1} in total revenue.").localize().format("Atari", revStr, gameCount) +
                        _acHistoryLead(hitGames) + " " + "The hardware is gone. The name carries on, for now.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Atari",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/ataricorporate.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });


    // -----------------------------------------------------------------------
    // CHINA CONSOLE BAN — TWO-EVENT SERIES (informational, no player choice)
    //
    //   1. allconsoles2026-china-console-ban    (11/6/3  ~ June 2000)
    //      State Council policy halts domestic production and sales and restricts imports.
    //   2. allconsoles2026-china-console-unban  (24/6/1  ~ June 2015)
    //      Nationwide manufacture and sale are permitted, subject to content review.
    // -----------------------------------------------------------------------

    // EVENT 1: CHINA BANS HOME VIDEO GAME CONSOLES (June 2000)
    GDT.addEvent({
        id: "allconsoles2026-china-console-ban",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.chinaConsoleBanFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("11/6/3"); // June 15, 2000
        },
        getNotification: function (company) {
            company.flags.chinaConsoleBanFired = true;
            return new Notification({
                sourceId: "allconsoles2026-china-console-ban",
                header: "China restricts electronic gaming hardware",
                text: "China's State Council has approved a policy ordering production and sales of electronic gaming equipment for the domestic market to stop, while imports are to be strictly restricted. Export-oriented manufacturing is exempt. The notice cites concern about the effect of electronic games on young people and also tightens controls on gaming venues.\n\nFor console makers, the practical effect is severe: ordinary legal access to one of the world's largest potential markets is sharply curtailed. PCs and unofficially imported hardware continue to serve players outside the formal console market.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/chinacouncil.png",
                buttonText: "A market closes.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });

    // EVENT 2: CHINA LIFTS CONSOLE BAN (June 2015)
    GDT.addEvent({
        id: "allconsoles2026-china-console-unban",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.chinaConsoleUnbanFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("24/6/1"); // June 2015
        },
        getNotification: function (company) {
            company.flags.chinaConsoleUnbanFired = true;
            return new Notification({
                sourceId: "allconsoles2026-china-console-unban",
                header: "China ends its fifteen-year console ban",
                text: "China has expanded permission for domestic and foreign companies to manufacture and sell video game consoles nationwide, ending the geographic limits of the Shanghai Free Trade Zone trial that began in 2013. Consoles and games remain subject to government approval and content review.\n\nMajor hardware makers can now pursue formal distribution across the mainland. One of the world's largest gaming populations, served for years by PC, mobile and unofficial imports, is formally accessible to the console industry again.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/china_unban.png",
                buttonText: "A market reopens.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });

    // ── COVID-19 CONTAINMENT (evaluated once, at the arrival date) ──
    // A hit game can keep the pandemic to a single case. Candidate: a game
    // released within one year before the arrival date (scaled weeks),
    // average review score >= 9, on a platform with a large Chinese player
    // base (CHINA_PLATFORMS). Roll: 80% with a medical or outbreak topic
    // (COVID_TOPICS), 40% with any other topic. A success replaces the whole
    // arc: the disease still gets its name, but patient zero is the only
    // case. With the right topic patient zero recognizes the symptoms and
    // walks into a hospital (survives); with a wrong topic they stay home
    // with the game and die. A failed roll leaves the arc as it is, with a
    // near-miss line in the WHO declaration. The check runs inside the
    // arrival trigger so it can never race the arrival event.
    // Flags: covidContainmentChecked, covidContained, covidPatientZeroSurvived,
    // covidContainedByGame, covidNearMissGame.
    // Only platforms on the market during the candidate window (26/3/2 to
    // 27/3/2) belong here; PlayStation 5 (27/8/4), Steam Deck (28/6/3) and
    // Legion Go (29/4/3) launch after the arrival date and can never host a
    // candidate.
    var CHINA_PLATFORMS = ["PC", "Android", "iPhone", "iPad", "iPod touch", "Nintendo Switch",
        "PlayStation 4", "Xbox One", "Xbox Series X"];
    var COVID_TOPICS = ["Hospital", "Surgery", "Disasters"];
    var COVID_ARRIVAL_DATE = "27/3/2";

    function _covidCandidate(company, startWeek) {
        var yearWeeks = General.getWeekFromDateString("2/1/1") - General.getWeekFromDateString("1/1/1");
        var log = company.gameLog || [];
        var best = null;
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || (g.flags && g.flags.isExtensionPack)) continue;
            if (typeof g.releaseWeek !== "number") continue;
            if (g.releaseWeek < startWeek - yearWeeks || g.releaseWeek > startWeek) continue;
            var score = ACM.getAverageGameScore(g);
            if (score < 9) continue;
            var platforms = g.platforms || [];
            var onChina = false;
            for (var p = 0; p < platforms.length; p++) {
                if (platforms[p] && CHINA_PLATFORMS.indexOf(platforms[p].name) !== -1) { onChina = true; break; }
            }
            if (!onChina) continue;
            var rightTopic = !!(g.topic && COVID_TOPICS.indexOf(g.topic.id) !== -1);
            if (!best || (rightTopic && !best.rightTopic) ||
                    (rightTopic === best.rightTopic && score > best.score)) {
                best = { game: g, score: score, rightTopic: rightTopic };
            }
        }
        return best;
    }

    // force: undefined (real roll), "survived", "died" or "fail" (probes).
    // Returns null (no candidate), "fail", "survived" or "died".
    function _covidContainmentEvaluate(company, force) {
        if (!company.flags) company.flags = {};
        var startWeek = General.getWeekFromDateString(COVID_ARRIVAL_DATE);
        var cand = _covidCandidate(company, startWeek);
        if (!cand) return null;
        var title = cand.game.title || "your game".localize();
        var success = force ? (force !== "fail") : (Math.random() < ACM.luck.win(cand.rightTopic ? 0.8 : 0.4, company));
        if (!success) {
            company.flags.covidNearMissGame = title;
            return "fail";
        }
        var survived = force ? (force === "survived") : cand.rightTopic;
        company.flags.covidContained = true;
        company.flags.covidPatientZeroSurvived = survived;
        company.flags.covidContainedByGame = title;
        if (survived) {
            try { company.adjustFans(Math.floor((company.fans || 0) * 0.02)); } catch (eF) {}
            showSuperEvent({
                image: allconsoles2026_modPath + "/images/notifications/patientzerosurvives.jpg",
                header: "PATIENT ZERO WALKS OUT",
                dateline: "MARCH 2020",
                deck: "{0} credited as the first outbreak in history to end at one case".localize().format(title),
                imageCaption: "The only COVID-19 patient in the world leaves Wuhan Central Hospital.".localize(),
                text: ("The World Health Organization has named a new coronavirus disease COVID-19 today and, in the same statement, closed the file on it. Total confirmed cases worldwide: one.\n\n" +
                      "The patient, a 33-year-old fish merchant from Wuhan, fell ill in December and spent the incubation period at home, playing {0} for eleven days straight. According to the attending physician he recognized every symptom from the game, put down the controller and walked into the hospital before he had spoken to another human being. He has made a full recovery and is asking about the sequel.\n\n" +
                      "Epidemiologists are calling it the most contained outbreak ever recorded. Officials in Beijing are calling the game a national treasure. Your studio is being called a great many things right now, most of them in Mandarin and all of them grateful.\n\n" +
                      "There will be no pandemic. There will be no lockdowns. There will be a very strange chapter in the history books, and your game is in it.").localize().format(title),
                buttonText: "He made it.",
                mood: "positive"
            });
        } else {
            showSuperEvent({
                image: allconsoles2026_modPath + "/images/notifications/patientzerodies.jpg",
                header: "ONE CASE. ONE FUNERAL.",
                dateline: "MARCH 2020",
                deck: "{0} kept the world indoors, and one man too far from a doctor".localize().format(title),
                imageCaption: "Neighbours finally call for help. It arrives three weeks too late.".localize(),
                text: ("The World Health Organization has named a new coronavirus disease COVID-19 today and declared the outbreak over in the same breath. Total confirmed cases worldwide: one. Total deaths: one.\n\n" +
                      "The patient, a 33-year-old fish merchant from Wuhan, fell ill in December and did not leave his apartment for three weeks. Neighbours say he was playing {0} and would not answer the door. He infected nobody. He also never called a doctor. The game, investigators note, contains no medical advice of any kind.\n\n" +
                      "Epidemiologists are calling it the most contained outbreak ever recorded. His family is calling it something else. A small memorial has been placed outside the apartment, next to a very good review.\n\n" +
                      "There will be no pandemic. There will be no lockdowns. There will be one empty stall in a fish market, and a studio that will think about it for a long time.").localize().format(title),
                buttonText: "Rest in peace.",
                mood: "negative"
            });
        }
        return survived ? "survived" : "died";
    }
    window.ACM = window.ACM || {};
    ACM.covidContainment = { evaluate: _covidContainmentEvaluate, candidate: _covidCandidate };

    // EVENT: COVID-19 ARRIVES (27/3/2 - WHO declares pandemic, March 2020)
    // Three-event arc tracks the pandemic:
    //   covid-arrives (27/3/2)              - WHO declaration, informational
    //   covid-peak    (random in 27/11/3 - 28/5/3) - 20% chance one non-boss
    //                                         staff dies; otherwise severe-wave update
    //   covid-ends    (29/1/3)              - WHO emergency-status update
    // The image covid.png is shared across all three so the chain visually
    // reads as one storyline. Industry-wide, not company-specific, so they
    // stay active in vanilla-only Platform Set. The containment check above
    // runs first inside this trigger; a contained outbreak skips the arc.
    GDT.addEvent({
        id: "allconsoles2026-covid-arrives",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.covidArrivesFired || company.flags.covidContained) return false;
            if (company.currentWeek < General.getWeekFromDateString(COVID_ARRIVAL_DATE)) return false;
            if (!company.flags.covidContainmentChecked) {
                company.flags.covidContainmentChecked = true;
                try { _covidContainmentEvaluate(company); } catch (eC) {}
                if (company.flags.covidContained) return false;
            }
            return true;
        },
        getNotification: function (company) {
            company.flags.covidArrivesFired = true;
            var nearMiss = company.flags.covidNearMissGame
                ? "\n\n" + "Health officials note that {0} kept millions indoors through the winter. It was not enough.".localize().format(company.flags.covidNearMissGame)
                : "";
            return new Notification({
                sourceId: "allconsoles2026-covid-arrives",
                header: "Global Pandemic Declared",
                text: "The World Health Organization has characterized the global spread of COVID-19 as a pandemic. Governments are imposing travel restrictions, cancelling conventions and directing many workplaces to operate remotely. The industry braces for a year unlike any other.\n\nNobody knows how long the disruption will last.".localize() + nearMiss,
                image: allconsoles2026_modPath + "/images/notifications/covid.png",
                buttonText: "Stay safe.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });

    // EVENT: COVID-19 PEAK (random week between 27/11/3 and 28/5/3)
    // 20% chance the wave claims one non-boss staff member. If it does, the
    // staff is removed via vanilla Character.prototype.fire() and the text
    // names them. Otherwise an informational "peak" update fires instead.
    // Boss (slot 0) is exempt from selection per studio convention so the
    // player's avatar always survives. The trigger week is rolled once and
    // persisted in company.flags so save/load doesn't re-roll it.
    GDT.addEvent({
        id: "allconsoles2026-covid-peak",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.covidPeakFired || company.flags.covidContained) return false;
            // The peak must never precede the WHO declaration. The rolled
            // week is stored so the date does not re-roll every check, but a
            // stored value is only trustworthy while it still matches the
            // save's game length: getWeekFromDateString scales by
            // gameLengthModifier, so a week rolled under a different modifier
            // (or before one was applied) stays wrong for the rest of that
            // save. Both bounds are recomputed every check and the stored
            // value is re-rolled when it falls outside them, which is what
            // let the peak fire in the 2013 era of a 45-year game, ahead of
            // the arrival event (seen at "Y32 M10 W4").
            var windowStart = General.getWeekFromDateString("27/11/3");
            var windowEnd = General.getWeekFromDateString("28/5/3");
            var target = company.flags.covidPeakTargetWeek;
            if (!target || target < windowStart || target > windowEnd) {
                target = windowStart + Math.floor(Math.random() * (windowEnd - windowStart));
                company.flags.covidPeakTargetWeek = target;
            }
            if (company.currentWeek < target) return false;
            // Arrival gates the peak outright: an out-of-order chain reads as
            // a bug even when the dates happen to line up.
            return !!company.flags.covidArrivesFired;
        },
        getNotification: function (company) {
            company.flags.covidPeakFired = true;
            var staffDied = null;
            if (Math.random() < ACM.luck.bad(0.20, company)) {
                var candidates = [];
                for (var i = 1; i < company.staff.length; i++) {
                    if (company.staff[i]) candidates.push(company.staff[i]);
                }
                if (candidates.length > 0) {
                    staffDied = candidates[Math.floor(Math.random() * candidates.length)];
                }
            }
            if (staffDied) {
                var deadName = staffDied.name;
                // Mirror vanilla fireEmployee's sequence: pull any in-flight
                // research entry before calling fire() so the slot is freed
                // cleanly, then emit staffFired so hooks (rivals etc.) see it.
                try {
                    if (staffDied.currentResearch) {
                        GameManager.currentResearches.remove(staffDied.currentResearch);
                    }
                } catch (e1) {}
                try { staffDied.fire(); } catch (e2) {}
                try {
                    GDT.fire(GameManager,
                        GDT.eventKeys.gameplay.staffFired,
                        { character: staffDied });
                } catch (e3) {}
                return new Notification({
                    sourceId: "allconsoles2026-covid-peak",
                    header: "Heartbreaking News",
                    text: "The pandemic has entered one of its deadliest periods. Hospitals in many places are under severe pressure and the global death toll continues to climb.\n\nWe are devastated to share that {0} has lost their fight with COVID-19. Their work, their humour and their presence carried this studio in ways the rest of the team is only beginning to realise. The seat will stay empty for a while.\n\nWe carry on, but not without grief.".localize().format(deadName),
                    image: allconsoles2026_modPath + "/images/notifications/covid.png",
                    buttonText: "Rest in peace.",
                    type: "AutoPopup",
                    isMandatory: true
                });
            }
            return new Notification({
                sourceId: "allconsoles2026-covid-peak",
                header: "Another Severe Pandemic Wave",
                text: "Case numbers remain extremely high as another severe wave moves through the world. Lockdowns, virtual launches and empty offices have become a grimly familiar rhythm. The team is exhausted from months of remote work but everyone is, thankfully, still here.\n\nWe keep going. The games still need making.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/covid.png",
                buttonText: "Push through.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });

    // EVENT: COVID-19 GLOBAL EMERGENCY STATUS ENDS (29/1/3 - May 2023 IRL)
    // WHO ended COVID-19's status as a Public Health Emergency of International
    // Concern, while stressing that the disease remained an ongoing health issue.
    GDT.addEvent({
        id: "allconsoles2026-covid-ends",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.covidEndsFired || company.flags.covidContained) return false;
            return company.currentWeek >= General.getWeekFromDateString("29/1/3");
        },
        getNotification: function (company) {
            company.flags.covidEndsFired = true;
            return new Notification({
                sourceId: "allconsoles2026-covid-ends",
                header: "Global COVID-19 Emergency Status Ends",
                text: "The World Health Organization has ended COVID-19's status as a Public Health Emergency of International Concern. Vaccination, treatment and population immunity have reduced the immediate global emergency, although COVID-19 remains an ongoing health issue.\n\nThe industry adapted, took losses and kept shipping through years of disruption. We are still here.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/covid.png",
                buttonText: "Back to work.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });


    // EVENT: COMMODORE LIQUIDATION
    // Fires at 7/3/4 (April 1994 IRL). Two-page notification:
    //   Page 1: Main liquidation news (mandatory popup, no choice)
    //   Page 2: Player's personal history with Commodore platforms
    // Using GDT.addEvent (not platform event) for reliable complete() support.
    GDT.addEvent({
        id: "allconsoles2026-commodore-bankruptcy",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.commodoreBankruptcyFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("7/3/4"); // April 1994
        },
        getNotification: function (company) {
            company.flags.commodoreBankruptcyFired = true;
            return new Notification({
                sourceId: "allconsoles2026-commodore-bankruptcy",
                header: "Commodore Enters Liquidation",
                text: "Commodore International has entered voluntary liquidation in the Bahamas, marking the end of one of the most influential companies in personal computing history. The maker of the Commodore 64 and the Amiga line had struggled with mismanagement and mounting losses as the PC-compatible market grew around it.\n\nProduction and official manufacturer support for the Amiga CD32, Commodore's last hardware product, have ended. Independent developers may continue to release software, but studios targeting the CD32 have lost the company that manufactured and promoted the platform.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/commadorebankruptcy.png",
                buttonText: "A sad day for computing.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                // Build the full list of Commodore platform names
                // (mod platforms detected via company field; vanilla ones listed explicitly)
                var cNames = {};
                var VANILLA_COMMODORE = ["Commodore 64"];
                for (var v = 0; v < VANILLA_COMMODORE.length; v++) cNames[VANILLA_COMMODORE[v]] = true;
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        if (all[pi] && all[pi].company === "Commodore") cNames[all[pi].name] = true;
                    }
                } catch (e2) { }

                // Count games + sum revenue from player's gameLog
                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (cNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                // Format revenue (vanilla short-number style)
                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on any Commodore platform. For better or worse, that chapter of computing history was not part of your story.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your company released 1 game on Commodore platforms, earning {1} in total revenue across the Commodore 64, Amiga, and associated hardware." : "Your company released {2} games on Commodore platforms, earning {1} in total revenue across the Commodore 64, Amiga, and associated hardware.").localize().format("Commodore", revStr, gameCount) +
                        _acHistoryLead(hitGames) + "\n\n" + "That era closes today.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Commodore",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/commadorebankruptcy.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // EVENT: NEC EXITS CONSOLE MARKET
    // Fires at 10/2/3 (February 1998 IRL), synchronized with PC-FX retirement.
    // NEC ended PC-FX production in
    // 1998 and exited dedicated console hardware. Two-page notification:
    //   Page 1: Industry news (mandatory popup)
    //   Page 2: Player's personal history with NEC platforms
    GDT.addEvent({
        id: "allconsoles2026-nec-exits-console",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.necExitsConsoleFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("10/2/3"); // February 1998
        },
        getNotification: function (company) {
            company.flags.necExitsConsoleFired = true;
            return new Notification({
                sourceId: "allconsoles2026-nec-exits-console",
                header: "NEC exits the console market",
                text: "Production of the PC-FX, NEC's last console, has ended after the system failed to gain broad traction against the PlayStation and Saturn. No successor has been announced.\n\nNEC's history in console gaming goes back to 1987, when the PC Engine launched in Japan and became a genuine rival to the Famicom. The TurboGrafx-16 brought the platform to North America, and the CD-ROM add-on made optical media central to the system unusually early. The SuperGrafx followed, then the PC-FX, but the momentum never returned. By the time the PC-FX shipped, the market had moved on.\n\nNEC continues as a technology company, but its console-hardware chapter has closed for now.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/NECquits.png",
                buttonText: "A pioneer steps away.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                // Collect all NEC platform names (mod platforms via company field)
                var necNames = {};
                var VANILLA_NEC = []; // NEC has no vanilla GDT platforms
                for (var v = 0; v < VANILLA_NEC.length; v++) necNames[VANILLA_NEC[v]] = true;
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        var p = all[pi];
                        if (!p) continue;
                        // Match "NEC", "NEC / Hudson Soft", "NEC/Hudson" etc.
                        if (p.company && p.company.indexOf("NEC") !== -1) {
                            necNames[p.name] = true;
                        }
                    }
                } catch (e2) { }

                // Count games + sum revenue from player's gameLog
                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (necNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on a NEC platform. The PC Engine, TurboGrafx-16, and PC-FX were not part of your history.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on NEC platforms, earning {1} in total revenue across NEC computers and consoles." : "Your studio released {2} games on NEC platforms, earning {1} in total revenue across NEC computers and consoles.").localize().format("NEC", revStr, gameCount) +
                        _acHistoryLead(hitGames);
                }

                var n2 = new Notification({
                    header: "Your history with NEC",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/NECquits.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // EVENT: BANDAI MERGES WITH NAMCO
    // Fires at 16/4/2 (September 2005 IRL). Bandai discontinued the WonderSwan
    // line in 2003 and on September 29, 2005 merged with Namco to form
    // Namco Bandai Holdings Inc. Bandai's hardware chapter closes here.
    // Two-page notification matching the Commodore/NEC event style.
    GDT.addEvent({
        id: "allconsoles2026-bandai-namco-merger",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.bandaiNamcoMergerFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("16/4/2"); // September 29, 2005
        },
        getNotification: function (company) {
            company.flags.bandaiNamcoMergerFired = true;
            return new Notification({
                sourceId: "allconsoles2026-bandai-namco-merger",
                header: "Bandai and Namco merge",
                text: "Bandai and Namco have merged to form Namco Bandai Holdings Inc. The deal was announced earlier this year and officially took effect on September 29, 2005.\n\nFor Bandai, it closes a hardware history stretching back roughly two decades. The company sold or distributed devices such as the Digi Casse and Video Challenger in the 1980s, followed by the Terebikko, Playdia and the Apple-licensed Pippin platform. None secured a lasting mass-market position.\n\nThe WonderSwan was Bandai's final dedicated console line. Launched in 1999, it was developed by Bandai with Koto Laboratory, the company founded by former Nintendo designer Gunpei Yokoi. WonderSwan Color and SwanCrystal followed, but competition from Nintendo's Game Boy family proved difficult to overcome, and Bandai ended the line in 2003.\n\nBandai will continue as a publisher and toy company inside the new group, but its dedicated console line has ended.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/bandaimerge.png",
                buttonText: "A new giant is born.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                // Collect all Bandai platform names from mod platforms
                var bandaiNames = {};
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        var p = all[pi];
                        if (!p) continue;
                        if (p.company && p.company.indexOf("Bandai") !== -1) {
                            bandaiNames[p.name] = true;
                        }
                    }
                } catch (e2) { }

                // Count games + sum revenue from player's gameLog
                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (bandaiNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on a Bandai platform. The WonderSwan and their earlier hardware were not part of your catalogue.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on {0} platforms, earning {1} in total revenue." : "Your studio released {2} games on {0} platforms, earning {1} in total revenue.").localize().format("Bandai", revStr, gameCount) +
                        _acHistoryLead(hitGames) + " " + "Bandai's hardware is gone. Their games carry on under Namco Bandai.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Bandai",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/bandaimerge.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // EVENT: SEGA EXITS THE HARDWARE MARKET
    // Sega announced the end of Dreamcast production on January 31, 2001 and
    // moved to third-party publishing. 11/9/2 is that date through the mod's
    // date calculator (anchors PS2 11/5/2 = March 2000, Xbox 11/12/4 =
    // November 2001). The event used to share the Dreamcast's vanilla retire
    // week, 14/1/4 (about December 2004); the console now retires at 11/10/1
    // (March 31 2001, see the DreamVast override), three weeks after this
    // announcement, and its retire notice reads as the follow-up.
    // Two-page notification matching the Commodore/NEC/Bandai events.
    //
    // Sega is a VANILLA company (parody "Vena"), so unlike Atari/NEC/Bandai
    // this one still makes sense under the Vanilla only platform set. It is
    // registered in _COMPANY_EVENT_GATES anyway: the gate scans the live
    // platform pool, so it only silences the event in sets that actually drop
    // every Sega platform, and custom sets can do exactly that.
    GDT.addEvent({
        id: "allconsoles2026-sega-exits-hardware",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.segaExitsHardwareFired) return false;
            return company.currentWeek >= General.getWeekFromDateString("11/9/2"); // January 2001
        },
        getNotification: function (company) {
            company.flags.segaExitsHardwareFired = true;
            // segaquitshardwaremarket.png: Sega's Tokyo headquarters (200x200, the notification image box is 200 px wide).
            return new Notification({
                sourceId: "allconsoles2026-sega-exits-hardware",
                header: "Sega exits the hardware market",
                text: "Sega has announced the end of Dreamcast production and is leaving the console hardware business. The company is restructuring as a third-party publisher and will bring its games to rival platforms.\n\nSega built hardware for eighteen years. The SG-1000 and Master System took on the Famicom, the Genesis turned the console war into a genuine two-horse race, and the Game Gear put a colour screen in players' hands years before its competitors. Then came the fragmentation: the Sega CD, the 32X and a Saturn launch the market never forgave. The Dreamcast was the correction, arriving with a modem as standard and a library that still gets cited as ahead of its time, but it arrived too late and too far behind.\n\nSonic will appear on Nintendo consoles within two years. The hardware is finished. The games are not.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/segaquitshardwaremarket.png",
                buttonText: "The last console.",
                type: "AutoPopup",
                isMandatory: true
            });
        },
        complete: function () {
            try {
                var company = GameManager.company;
                if (!company) return;

                // Sega platform names, collected from the live pool so the
                // scan covers the vanilla consoles (renamed by
                // overrideVanilla, which writes realCompany into p.company)
                // and every mod platform in one pass.
                var segaNames = {};
                try {
                    var all = Platforms.allPlatforms || [];
                    for (var pi = 0; pi < all.length; pi++) {
                        var p = all[pi];
                        if (!p) continue;
                        // Matches "Sega" and "Sega / Tyco".
                        if (p.company && p.company.indexOf("Sega") !== -1) {
                            segaNames[p.name] = true;
                        }
                    }
                } catch (e2) { }

                var gameCount = 0, totalRevenue = 0, hitGames = [];
                try {
                    var log = company.gameLog || [];
                    for (var gi = 0; gi < log.length; gi++) {
                        var g = log[gi];
                        var gPlats = g.platforms || [];
                        var hit = false;
                        for (var gpi = 0; gpi < gPlats.length; gpi++) {
                            var pName = (gPlats[gpi] && gPlats[gpi].name) ? gPlats[gpi].name : gPlats[gpi];
                            if (segaNames[pName]) { hit = true; break; }
                        }
                        if (hit) { gameCount++; totalRevenue += (g.revenue || 0); hitGames.push(g); }
                    }
                } catch (e3) { }

                var revStr = ACM.revenueText(totalRevenue);

                var bodyText;
                if (gameCount === 0) {
                    bodyText = "Your studio never released a game on a Sega platform. The Master System, Genesis, Saturn and Dreamcast all came and went without you.".localize();
                } else {
                    bodyText = (gameCount === 1 ? "Your studio released 1 game on Sega platforms, earning {1} in total revenue across their consoles and handhelds." : "Your studio released {2} games on Sega platforms, earning {1} in total revenue across their consoles and handhelds.").localize().format("Sega", revStr, gameCount) +
                        _acHistoryLead(hitGames) + " " + "That catalogue is now history. Sega's own games move to other people's hardware.".localize();
                }

                var n2 = new Notification({
                    header: "Your history with Sega",
                    text: bodyText,
                    image: allconsoles2026_modPath + "/images/notifications/Discontinued.png",
                    buttonText: "The end of an era.",
                    type: "AutoPopup",
                    isMandatory: true
                });
                company.activeNotifications.addRange(n2.split());
                try {
                    if (typeof GameManager !== 'undefined' && GameManager.showPendingNotifications) {
                        GameManager.showPendingNotifications();
                    }
                } catch (e4) { }
            } catch (e) { }
        }
    });

    // -----------------------------------------------------------------------
    // BUG DISASTER EVENT
    //
    // Fires near end of development (75-92% progress) and adds 80 to 120 bugs to
    // the current game. Intended to create a last-minute crisis moment.
    //
    // Firing logic:
    //   - Random (5% per game), only between Year 7 and Year 60.
    //   - Maximum 2 total fires across the full playthrough.
    //   - Cannot fire twice on the same game (bugDisasterLastGameId guard).
    // -----------------------------------------------------------------------
    GDT.addEvent({
        id: "allconsoles2026-bug-disaster",
        isRandom: true,
        maxTriggers: 2,
        trigger: function (company) {
            if (!company.currentGame) return false;
            if (!company.flags) company.flags = {};

            var count = company.flags.bugDisasterCount || 0;
            if (count >= 2) return false;

            if (!company.isGameProgressBetween(0.75, 0.92)) return false;

            // Only one roll per game — prevent weekly re-rolls on the same build
            var gameId = company.currentGame.id;
            if (company.flags.bugDisasterLastGameId === gameId) return false;

            // Only between Year 7 and Year 60
            var week = company.currentWeek;
            if (week < General.getWeekFromDateString("7/1/1")) return false;
            if (week > General.getWeekFromDateString("60/12/4")) return false;

            company.flags.bugDisasterLastGameId = gameId;
            return Math.random() < ACM.luck.bad(0.05, company);
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.bugDisasterCount = (company.flags.bugDisasterCount || 0) + 1;

            var game = company.currentGame;
            var title = game ? game.title : "your game".localize();

            var bugCount = 80 + Math.floor(ACM.luck.roll(Math.random(), false, company) * 41);
            if (game) {
                game.bugs = (game.bugs || 0) + bugCount;
            }

            var staffPool = (company.staff && company.staff.length > 1) ? company.staff.skip(1) : company.staff;
            var reporter = staffPool ? staffPool.pickRandom() : null;
            var rName = reporter ? reporter.name : "someone on the team".localize();

            return new Notification({
                header: "We have a problem with " + title,
                text: "{0} just dropped a printout on your desk. You pick it up. It's a bug report for {1}. {2} bugs. Visual glitches, broken logic, two that crash the whole thing.\n\n\"I've been going through the code since this morning,\" {0} says. \"Some of these are new. Some are not.\"\n\nYou look at the calendar. You look at the list. You get back to work.".localize().format(rName, title, bugCount),
                image: allconsoles2026_modPath + "/images/notifications/bugdisaster.png",
                buttonText: "Back to debugging.",
                type: "AutoPopup",
                isMandatory: true
            });
        }
    });


    // -----------------------------------------------------------------------
    // ARCADE DEAL EVENT CHAIN
    //
    // A 2-event chain tied to the player's current game in development.
    // Window: Year 2 to Year 4, with a 30% eligibility roll; fires at most once.
    //
    // EVENT 1: "The Cabinet Proposal"
    //   A coin-op distributor wants to license the current game for arcade
    //   cabinets. Three choices: a cash-scaled flat fee (8k-80k), a royalty
    //   deal with a 25% advance, or decline.
    //   Stores the deal terms and the target game's persistent GUID.
    //
    // EVENT 2: "The Cabinet Report"
    //   Fires 14 weeks after the target game is released if a deal was taken.
    //   4 outcomes: flat+hit, flat+miss, royalty+hit, royalty+miss.
    //   High-score game (>=8) = "hit". Low-score = "miss".
    //   Royalty + hit: cash payout equal to 150% of the flat offer plus a
    //   fan bonus equal to 10% of current fans (minimum 500). Flat + hit:
    //   a 5% fan bonus (minimum 200); the flat money was already received.
    // -----------------------------------------------------------------------

    // EVENT 1: "The Cabinet Proposal" (Y2-Y4, fires during game development)
    GDT.addEvent({
        id: "allconsoles2026-arcade-deal",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.arcadeOfferFired) return false;
            if (!company.currentGame) return false;
            if (!company.isGameProgressBetween(0.3, 0.7)) return false;

            var weekStart = General.getWeekFromDateString("2/5/4");
            var weekEnd   = General.getWeekFromDateString("4/12/4");

            // Expire silently if the window has passed
            if (company.currentWeek > weekEnd) {
                company.flags.arcadeOfferFired = true;
                return false;
            }

            if (company.currentWeek < weekStart) return false;

            // GDT checks non-random mod-event triggers several times per game
            // week. Roll exactly once per integer week so 30% really means 30%.
            var rollWeek = Math.floor(company.currentWeek);
            if (company.flags.arcadeLastEligibilityRollWeek === rollWeek) return false;
            company.flags.arcadeLastEligibilityRollWeek = rollWeek;
            return company.getRandom() < 0.30;
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.arcadeOfferFired = true;

            var currentGame = company.currentGame;
            var gameTitle   = currentGame ? currentGame.title : "your current project".localize();
            company.flags.arcadeGameTitle  = gameTitle;
            company.flags.arcadeGameId     = currentGame ? currentGame.id : null;

            // Price based on company cash — same pattern as copyright event.
            // The distributor doesn't know the game's score yet. Neither does the player.
            // 15-25% of cash with slight randomness, min 8k, max 80k.
            var flatAmt = Math.max(8000, Math.min(80000, Math.round(company.cash * (0.15 + ACM.luck.roll(Math.random(), true, company) * 0.10) / 500) * 500));
            flatAmt = ACM.luck.pay(flatAmt, company, 500);
            var royaAmt = Math.round(flatAmt * 0.25 / 500) * 500;
            company.flags.arcadeFlatAmount     = flatAmt;
            company.flags.arcadeRoyaltyAdvance = royaAmt;
            company.flags.arcadeRoyaltyPayout  = Math.round(flatAmt * 1.5 / 500) * 500;

            var flatStr = UI.getShortNumberString(flatAmt);
            var royaStr = UI.getShortNumberString(royaAmt);

            return new Notification({
                sourceId: "allconsoles2026-arcade-deal",
                header: "The Cabinet Proposal".localize(),
                text: "A man in a three-piece suit arrives at your office with a briefcase and a business card. He represents a coin-op distributor with routes in malls, diners, and hotel lobbies across the country. He sits down, looks around the room for a moment, and gets to the point.\n\n\"We've been hearing about {0}.\" He sets the briefcase on your desk. \"Two options. {1} cr. flat, right now, your name on every machine. Or a royalty per cabinet sold. Less today, but if it catches on, considerably more.\"\n\nThe game isn't finished. He's betting on it anyway. He slides a contract across the desk and produces a pen from his breast pocket. He does not hurry you.".localize()
                    .format(gameTitle, flatStr),
                image: allconsoles2026_modPath + "/images/notifications/arcadepord.png",
                options: [
                    "{0} cr. flat. Sign it.".localize().format(flatStr),
                    "Royalties per cabinet. ({0} cr. now)".localize().format(royaStr),
                    "We make home software. Pass.".localize()
                ]
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};

            // The deal is for one specific game. A decision waiting in the
            // sidebar can outlive it: answering after that game was trashed
            // still paid the flat fee or advance, and the result event then
            // waited forever on a GUID that never reaches gameLog. If the
            // target is neither in development nor released, close the chain
            // with no payment.
            var _aTargetId = company.flags.arcadeGameId;
            if (_aTargetId) {
                var _aDeveloping = company.currentGame && company.currentGame.id === _aTargetId;
                var _aReleased = _acFindReleasedGameById(company, _aTargetId);
                if (!_aDeveloping && !_aReleased) {
                    company.flags.arcadeDealStatus = "declined";
                    company.flags.arcadeGameId = null;
                    return;
                }
            }

            var flatAmt = company.flags.arcadeFlatAmount || 30000;
            var royaAmt = company.flags.arcadeRoyaltyAdvance || 8000;
            var flatStr = UI.getShortNumberString(flatAmt);
            var royaStr = UI.getShortNumberString(royaAmt);
            var aTitle = (_aDeveloping && company.currentGame.title) || (_aReleased && _aReleased.title) || company.flags.arcadeGameTitle || "";

            if (decision === 0) {
                company.flags.arcadeDealStatus = "flat";
                company.adjustCash(flatAmt, "Arcade Licensing Deal".localize());
                company.notifications.push(new Notification({
                    header: "Deal Signed",
                    text: (aTitle
                        ? "You pick up the pen and sign. He writes a check on the spot, tears it from the book, and sets it on the desk without ceremony.\n\n\"Cabinets ship in six weeks. We'll handle everything from here.\"\n\nHe packs up and leaves. {0} is going on a cabinet, and so is your name. You are not sure yet what to make of that.\n\n+{1} cr."
                        : "You pick up the pen and sign. He writes a check on the spot, tears it from the book, and sets it on the desk without ceremony.\n\n\"Cabinets ship in six weeks. We'll handle everything from here.\"\n\nHe packs up and leaves. Your name is going on a cabinet. You are not sure yet what to make of that.\n\n+{1} cr.").localize().format(aTitle, flatStr),
                    image: allconsoles2026_modPath + "/images/notifications/arcadepord.png",
                    buttonText: "That's a good check."
                }));
            } else if (decision === 1) {
                company.flags.arcadeDealStatus = "royalty";
                company.adjustCash(royaAmt, "Arcade Licensing Advance".localize());
                company.notifications.push(new Notification({
                    header: "Royalty Agreement",
                    text: (aTitle
                        ? "He nods, slowly, like he expected that answer. A revised page comes out of the briefcase. {0} cr. now, and a royalty on every {1} cabinet sold, paid out quarterly. He makes no promises about volume.\n\nYou sign. He picks up the contract, holds the door open on his way out. \"We'll be in touch when the first batch ships.\"\n\n+{0} cr. advance. Royalties to follow."
                        : "He nods, slowly, like he expected that answer. A revised page comes out of the briefcase. {0} cr. now, and a royalty on every cabinet sold, paid out quarterly. He makes no promises about volume.\n\nYou sign. He picks up the contract, holds the door open on his way out. \"We'll be in touch when the first batch ships.\"\n\n+{0} cr. advance. Royalties to follow.").localize().format(royaStr, aTitle),
                    image: allconsoles2026_modPath + "/images/notifications/arcadepord.png",
                    buttonText: "The long game."
                }));
            } else {
                company.flags.arcadeDealStatus = "declined";
                company.notifications.push(new Notification({
                    header: "A Firm No",
                    text: "You slide the contract back without touching the pen. \"We make home software. That's what we do.\"\n\nHe holds your gaze for a moment, nods once, picks up his briefcase, and walks out. You do not hear from him again.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/arcadepord.png",
                    buttonText: "Not for us."
                }));
            }
        }
    });

    // EVENT 2: "The Cabinet Report" (fires 14 weeks after release, flat or royalty only)
    GDT.addEvent({
        id: "allconsoles2026-arcade-report",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.arcadeReportFired) return false;
            if (!company.flags.arcadeOfferFired) return false;

            var status = company.flags.arcadeDealStatus;
            if (status !== "flat" && status !== "royalty") return false;

            var arcadeGame = _acFindReleasedGameById(company, company.flags.arcadeGameId);
            if (!arcadeGame || typeof arcadeGame.releaseWeek !== "number") return false;
            return company.currentWeek >= arcadeGame.releaseWeek + 14;
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.arcadeReportFired = true;

            var status    = company.flags.arcadeDealStatus;
            var arcadeTitle = company.flags.arcadeGameTitle || "";

            // Find the specific game that was in development when the deal was made.
            var arcadeGame = _acFindReleasedGameById(company, company.flags.arcadeGameId);
            var gameName  = arcadeGame ? arcadeGame.title : (arcadeTitle || "your game".localize());
            var realName  = arcadeGame ? arcadeGame.title : arcadeTitle;
            var score  = arcadeGame ? (arcadeGame.score || 0) : 0;
            var isHit  = score >= 8;

            var header, text, buttonText;
            var bonusCash = 0;
            var bonusFans = 0;

            var payoutAmt = company.flags.arcadeRoyaltyPayout || 45000;
            var flatAmt = company.flags.arcadeFlatAmount || 30000;
            var payoutStr = UI.getShortNumberString(payoutAmt);
            var flatStr = UI.getShortNumberString(flatAmt);

            if (status === "flat" && isHit) {
                header = "Good Machines, Wrong Deal";
                bonusFans = Math.max(200, Math.round(company.fans * 0.05));
                text = "The quarterly report from the distributor arrives in the post. {0} performed well. Over three hundred cabinets across seven states, coin drop above projections at most locations.\n\nYou sit down and do the arithmetic. The royalty terms you turned down would have paid out considerably more than your flat fee by now. You knew the risk when you signed. The flat deal was the right call for where you were.\n\nYour name got around. People put those quarters in because of it.\n\n+{1} fans.".localize().format(gameName, bonusFans);
                buttonText = "Good run.";
            } else if (status === "flat" && !isHit) {
                header = "It Covered Its Costs";
                text = "A short note from the distributor about {0}. A hundred and forty cabinets, decent coin drop in the high-traffic spots, slow everywhere else. It did what it did.\n\nThe flat fee you took was the right call. Royalties on these numbers would have been a disappointment. You took your {1} cr. and came out ahead.\n\nHe has moved on to the next title. No follow-up offer is mentioned.".localize().format(gameName, flatStr);
                buttonText = "That's that.";
            } else if (status === "royalty" && isHit) {
                header = "The Machines Are Eating Quarters";
                bonusCash = payoutAmt;
                bonusFans = Math.max(500, Math.round(company.fans * 0.10));
                text = "Three hundred and twelve cabinets. Twelve states. Coin drop higher than the distributor projected at almost every location.\n\nA royalty check arrives four weeks after the first machines shipped. A second, larger one arrives today. {0} is doing well in the arcades. Kids are working through their allowances on it and the locations keep ordering more time.\n\nHe calls to ask about a second title.\n\n+{1} cr., +{2} fans.".localize().format(gameName, payoutStr, bonusFans);
                buttonText = "Send the invoice.";
            } else {
                // royalty + miss
                header = "Flat Rates Exist for a Reason";
                text = (realName
                    ? "The {0} cabinets shipped. They performed below what the distributor projected. A hundred units, modest coin drop outside of a few busy diner locations.\n\nYour first royalty check arrives. It covers a long dinner. A second does not follow. He does not call.\n\nYou declined the flat fee when it was on the table. The market gave an honest answer about why it was offered at that price.\n\nThe advance covered your risk. That is what it was for."
                    : "The cabinets shipped. They performed below what the distributor projected. A hundred units, modest coin drop outside of a few busy diner locations.\n\nYour first royalty check arrives. It covers a long dinner. A second does not follow. He does not call.\n\nYou declined the flat fee when it was on the table. The market gave an honest answer about why it was offered at that price.\n\nThe advance covered your risk. That is what it was for.").localize().format(realName);
                buttonText = "Lesson noted.";
            }

            var n = new Notification({
                header: header,
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/arcadepord.png",
                buttonText: buttonText,
                type: "IndustryNews"
            });

            if (bonusCash > 0) n.adjustCash(bonusCash, "Arcade Royalties".localize());
            if (bonusFans > 0) company.adjustFans(bonusFans);

            return n;
        }
    });

    // ── HARDWARE UPGRADE EVENTS ──────────────────────────────────
    
    // EVENT 1: Hardware Upgrade (5-15 years after first hire)
    GDT.addEvent({
        id: "allconsoles2026-hardware-upgrade-1",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.hardwareUpgrade1Fired) return false;
            var triggerWeek = company.flags.hardwareEvent1Week;
            if (!triggerWeek) return false;
            return company.currentWeek >= triggerWeek;
        },
        getNotification: function (company) {
            company.flags.hardwareUpgrade1Fired = true;
            var staffCount = company.staff ? company.staff.length : 1;
            // 24,000 per desk (12,000 until 2026-10-16: every player in the
            // statistics bought, so the price was no decision).
            var cost = 24000 * Math.pow(1.5, Math.max(0, company.currentLevel - 2)) * staffCount;
            company.flags.hardwareUpgrade1QuotedCost = cost;
            // The price is quoted per desk, for the people employed RIGHT
            // NOW. A sidebar decision can be answered much later, and
            // upgrading "all current staff" then equipped people who were
            // hired after the quote: a two-person quote could kit out a
            // full studio. Freeze the recipients with the price.
            var _hwIds = [];
            if (company.staff) {
                for (var _hs = 0; _hs < company.staff.length; _hs++) {
                    if (company.staff[_hs]) _hwIds.push(company.staff[_hs].id);
                }
            }
            company.flags.hardwareUpgrade1StaffIds = _hwIds;

            return new Notification({
                header: "Hardware Upgrade".localize(),
                text: "A supplier has offered us mechanical keyboards and optical mice that are far more responsive than our current peripherals.\n\nEquipping the whole office with them would drastically increase our typing and clicking speed, but it will cost us {0} cr.".localize().format(UI.getShortNumberString(cost)),
                image: allconsoles2026_modPath + "/images/notifications/hardwere_upgrade.png",
                options: ["Buy them".localize(), "Ignore".localize()],
                sourceId: "allconsoles2026-hardware-upgrade-1"
            });
        },
        complete: function(decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            if (decision === 0) {
                var cost = company.flags.hardwareUpgrade1QuotedCost;
                if (typeof cost !== "number" || !isFinite(cost)) {
                    var staffCount = company.staff ? company.staff.length : 1;
                    cost = 24000 * Math.pow(1.5, Math.max(0, company.currentLevel - 2)) * staffCount;
                }
                company.flags.hardwareUpgrade1Purchased = true;
                company.adjustCash(-cost, "Hardware Upgrade".localize());
                // Only the staff the quote covered. Anyone hired after the
                // offer was made is not part of this purchase. Saves made
                // before this fix have no id list and keep the old
                // behaviour of upgrading whoever is employed.
                var _hwWanted = company.flags.hardwareUpgrade1StaffIds;
                if (company.staff) {
                    for (var i = 0; i < company.staff.length; i++) {
                        var _sm = company.staff[i];
                        if (!_sm) continue;
                        if (_hwWanted && _hwWanted.length &&
                                _hwWanted.indexOf(_sm.id) === -1) continue;
                        _sm.speedFactor += 0.06;
                    }
                }
                company.flags.hardwareUpgrade1StaffIds = null;
                company.notifications.push(new Notification({
                    header: "Speeds Increased",
                    text: "The new equipment has been hooked up at every desk. The difference is night and day!\n\nSpeed increased by 30 points for all staff.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/hardwere_upgrade.png"
                }));
            } else {
                company.flags.hardwareUpgrade1Purchased = false;
            }
            company.flags.hardwareUpgrade1QuotedCost = null;
        }
    });

    // EVENT 2: Hardware Upgrade 2 (5-10 years after Event 1)
    GDT.addEvent({
        id: "allconsoles2026-hardware-upgrade-2",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.hardwareUpgrade2Fired) return false;
            var triggerWeek = company.flags.hardwareEvent2Week;
            if (!triggerWeek) return false;
            return company.currentWeek >= triggerWeek;
        },
        getNotification: function (company) {
            company.flags.hardwareUpgrade2Fired = true;
            var staffCount = company.staff ? company.staff.length : 1;
            // 200,000 per desk (45,000 until 2026-10-16: 99 % of players
            // bought; the event comes around year 20, when the median
            // studio holds about 77M).
            var cost = 200000 * Math.pow(1.5, Math.max(0, company.currentLevel - 2)) * staffCount;
            company.flags.hardwareUpgrade2QuotedCost = cost;
            // Freeze the recipients along with the price (see upgrade 1).
            var _hw2Ids = [];
            if (company.staff) {
                for (var _h2 = 0; _h2 < company.staff.length; _h2++) {
                    if (company.staff[_h2]) _hw2Ids.push(company.staff[_h2].id);
                }
            }
            company.flags.hardwareUpgrade2StaffIds = _hw2Ids;
            var upgradeText = company.flags.hardwareUpgrade1Purchased
                ? "A supplier is offering ergonomic chairs, ultra-precise laser mice, and tactile keyboards designed for marathon coding sessions.\n\nUpgrading the office again would give everyone another massive speed boost, but the premium gear will cost {0} cr.".localize().format(UI.getShortNumberString(cost))
                : "A supplier is offering ergonomic chairs, ultra-precise laser mice, and tactile keyboards designed for marathon coding sessions.\n\nEquipping the office with this premium gear would give everyone a massive speed boost, but it will cost {0} cr.".localize().format(UI.getShortNumberString(cost));
             
            return new Notification({
                header: "Next-Gen Peripherals".localize(),
                text: upgradeText,
                image: allconsoles2026_modPath + "/images/notifications/hardwere_upgrade.png",
                options: ["Upgrade".localize(), "Pass".localize()],
                sourceId: "allconsoles2026-hardware-upgrade-2"
            });
        },
        complete: function(decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            if (decision === 0) {
                var cost = company.flags.hardwareUpgrade2QuotedCost;
                if (typeof cost !== "number" || !isFinite(cost)) {
                    var staffCount = company.staff ? company.staff.length : 1;
                    cost = 200000 * Math.pow(1.5, Math.max(0, company.currentLevel - 2)) * staffCount;
                }
                company.adjustCash(-cost, "Hardware Upgrade".localize());
                // Only the staff covered by the quote (see upgrade 1).
                var _hw2Wanted = company.flags.hardwareUpgrade2StaffIds;
                if (company.staff) {
                    for (var i = 0; i < company.staff.length; i++) {
                        var _s2 = company.staff[i];
                        if (!_s2) continue;
                        if (_hw2Wanted && _hw2Wanted.length &&
                                _hw2Wanted.indexOf(_s2.id) === -1) continue;
                        _s2.speedFactor += 0.06;
                    }
                }
                company.flags.hardwareUpgrade2StaffIds = null;
                company.notifications.push(new Notification({
                    header: "Maximum Efficiency",
                    text: "The whole team is incredibly comfortable and typing at blazing speeds. The investment was absolutely worth it.\n\nSpeed increased by 30 points for all staff.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/hardwere_upgrade.png"
                }));
            }
            company.flags.hardwareUpgrade2QuotedCost = null;
        }
    });

    // HOOK: Register first employee time to schedule hardware events
    function checkFirstEmployee(company) {
        if (!company || !company.flags) return;
        if (!company.flags.firstEmployeeWeek && company.staff && company.staff.length > 1) {
            company.flags.firstEmployeeWeek = company.currentWeek;
            // Event 1: 5 to 15 years later (48 weeks/year)
            company.flags.hardwareEvent1Week = company.currentWeek + 48 * 5 + Math.floor(Math.random() * 48 * 10);
            // Event 2: 5 to 10 years after Event 1
            company.flags.hardwareEvent2Week = company.flags.hardwareEvent1Week + 48 * 5 + Math.floor(Math.random() * 48 * 5);
        }
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function() {
        try {
            if (typeof GameManager !== "undefined" && GameManager.company) {
                checkFirstEmployee(GameManager.company);
            }
        } catch (e) {}
    });

    // ── MARCUS SPELAR SPEL EASTER EGG ────────────────────────────────────────
    // Fires once if the player names their company "Bulle och Kaka" (contains),
    // or names a game something that contains "Spin City", "Mega Ramio Bros",
    // "Mega Ramio Land", "Motorskolsmassakern", or "Ramio Kart".
    // Tribute to the Swedish Let's Play channel whose 2014 playthrough of GDT
    // inspired this mod's creation.
    GDT.addEvent({
        id: "allconsoles2026-marcus-easter-egg",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.marcusEasterEggFired) return false;

            var eggTitles = [
                "spin city",
                "mega ramio bros",
                "mega ramio land",
                "motorskolsmassakern",
                "ramio kart"
            ];

            if ((company.name || "").toLowerCase().indexOf("bulle och kaka") !== -1) {
                company.flags.marcusEasterEggFired = true;
                company.flags.marcusTriggerName = company.name;
                return true;
            }

            // Check current game title during development
            if (company.currentGame && company.currentGame.title) {
                var titleLower = company.currentGame.title.toLowerCase();
                for (var i = 0; i < eggTitles.length; i++) {
                    if (titleLower.indexOf(eggTitles[i]) !== -1) {
                        company.flags.marcusEasterEggFired = true;
                        company.flags.marcusTriggerName = company.currentGame.title;
                        return true;
                    }
                }
            }

            return false;
        },
        getNotification: function (company) {
            var name = company.flags.marcusTriggerName || "";
            company.adjustFans(4380);
            return new Notification({
                header: "Wait... Is That You?",
                text: "\"{0}\" - that name rings a bell.\n\nBack in 2014, a Swedish Let's Play channel called Marcus Spelar Spel! sat down with Game Dev Tycoon. Their studio went by Bulle och Kaka. Their games had names like Spin City, Mega Ramio Bros, Mega Ramio Land, Ramio Kart, and Motorskolsmassakern.\n\nThe developer watching those videos got inspired, started tinkering, and twelve years later you are looking at a mod with a lot of events, mechanics and more platforms than anyone asked for.\n\nThis mod exists because of that video. If this Easter egg found you, you are one of the very few people who will ever see it.\n\nThank you, Marcus.\n\n+4380 fans.".localize().format(name),
                image: allconsoles2026_modPath + "/images/notifications/marcus_spelar_spel.png",
                buttonText: "Long road since 2014.",
                type: "Events"
            });
        }
    });


    // ── OVERHYPED GAME BACKLASH ───────────────────────────────────────────────
    // Fires automatically when a game with hypePoints >= 200 scores below 4.
    // The more hype built up, the worse the fallout.
    //
    // Fan loss : 8-15% of current fans x hype multiplier (200=1x, 400=2x, 600+=3x)
    //            minimum 1000 fans per tier
    // Cash loss: 15-35% of the previous released game's revenue (random each time)
    //            fallback (no prev game): 40-70% of this game's dev costs
    //            minimum 20000 per tier
    // ─────────────────────────────────────────────────────────────────────────
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var game    = e && e.game;
            var company = e && e.company;
            if (!game || !company) return;
            if (!game.flags) game.flags = {};
            // Ports are exempt: their hype comes from the Launch Hype
            // budget slider (developer marketing spend) rather than from
            // PR/interview events that build expectations. The backlash
            // story doesn't fit.
            if (game.flags.portOf) return;
            // hypePoints can be undefined post-release; require a real number so
            // an undefined value never falls through the < 200 guard.
            if (typeof game.hypePoints !== "number" || game.hypePoints < 200 || game.score >= 4) return;
            if (game.flags.overhypedPenaltyApplied) return;
            game.flags.overhypedPenaltyApplied = true;

            var hypeMult = Math.min(Math.floor(game.hypePoints / 200), 3);

            // Fan loss: 8–15% of fans, varies each time
            var fanPct = 0.08 + ACM.luck.roll(company.getRandom(), false, company) * 0.07;
            var fanLoss = Math.max(Math.floor(company.fans * fanPct * hypeMult), 1000 * hypeMult);

            // Cash penalty: 15–35% of previous game's revenue, varies each time
            var cashPct = 0.15 + company.getRandom() * 0.20;
            var cashPenalty = 0;
            var log = company.gameLog || [];
            for (var i = log.length - 1; i >= 0; i--) {
                if (log[i] !== game && log[i].revenue > 0) {
                    cashPenalty = Math.floor(log[i].revenue * cashPct * hypeMult);
                    break;
                }
            }
            if (cashPenalty === 0) {
                // Fallback: 40–70% of this game's dev costs
                var devPct = 0.40 + company.getRandom() * 0.30;
                cashPenalty = Math.floor(game.costs * devPct * hypeMult);
            }
            cashPenalty = Math.floor(ACM.luck.cost(Math.max(cashPenalty, 20000 * hypeMult), company));

            var n = new Notification({
                header: "Overhype Backlash",
                text: "{0} was surrounded by enormous pre-release hype that its score badly undercut. Fans who were counting on this game are furious, the press has picked it up, and damage control has cost the studio {1}. The backlash also cost {2} fans.".localize().format(game.title, UI.getShortNumberString(cashPenalty), UI.getLongNumberString(fanLoss)),
                type: "CompanyMilestones",
                weeksUntilFired: 5
            });
            n.adjustCash(-cashPenalty, "Overhype backlash".localize());
            n.adjustFans(-fanLoss);
            company.notifications.push(n);
        } catch (ex) {}
    });


    // ─── RAM CRISIS CHAIN (5 events) ─────────────────────────────────────────
    // AI-driven memory supply pressure from late 2025. Conventional DRAM
    // contract prices rose every quarter from 4Q25 (+45-50 %, +93-98 % in 1Q26,
    // +10-15 % in 4Q26, +3-8 % forecast for 1Q27). Micron and Samsung expect
    // tight supply through all of 2028, SK hynix until 2030, while TrendForce
    // sees prices level out in late 2027 and fall during 2028, when the new
    // fabs (SK hynix M15X, Micron Idaho, Samsung P5) produce in volume. The
    // crisis therefore ends with 2028.
    // Dates: 30/4/1 Oct 2025, 30/5/1 Dec 2025, 30/7/1 Apr 2026, 30/11/3 Jan
    // 2027, 31/11/3 end of 2028. Development costs rise by RAM_FACTOR, from the
    // start of 2027 by RAM_WORST_FACTOR (getDevCost patch in code_after.js;
    // the rivals' size cost in rivals.js).
    // ─────────────────────────────────────────────────────────────────────────
    var RAM_FACTOR = 1.2, RAM_WORST_FACTOR = 1.3;
    var RAM_WORST_DATE = "30/11/3", RAM_END_DATE = "31/11/3";
    // 29M: roughly what the extra cost of riding the crisis out adds over the
    // large games of a crisis that runs from 30/7/1 to 31/11/3.
    var RAM_STOCKPILE_COST = 29000000;
    // The player pays while ramCrisisActive; a stockpile ends it early for the
    // studio. The rivals (market) keep paying until the crisis ends for all.
    window.ACM = window.ACM || {};
    // The same crisis by its dates, for the AI studios shared by a multiplayer
    // room (rivals.js): the events above are random and fire in different
    // weeks in each game.
    ACM.ramCrisisSchedule = { start: "30/5/1", worst: RAM_WORST_DATE, end: RAM_END_DATE, factor: RAM_FACTOR, worstFactor: RAM_WORST_FACTOR };
    ACM.ramCrisisFactor = function (company, market) {
        var f = company && company.flags;
        if (!f) return 1;
        var on = market ? (!!f.ramCrisisActive || (!!f.ramStockpiled && !f.ramCrisisResolved)) : !!f.ramCrisisActive;
        if (!on) return 1;
        return f.ramCrisisWorst ? RAM_WORST_FACTOR : RAM_FACTOR;
    };

    // Event 20a: AI Datacenter Boom (setup, no mechanic)
    GDT.addEvent({
        id: "allconsoles2026-ram-stargate",
        date: "30/4/1",
        isRandom: false,
        maxTriggers: 1,
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.ramCrisisStarted = true;
            return new Notification({
                header: "AI Datacenter Boom Reshapes Chip Industry",
                text: "OpenAI has announced strategic partnerships with Samsung Electronics and SK hynix for its Stargate infrastructure initiative. The companies plan to expand production of advanced memory chips, targeting capacity for up to 900,000 DRAM wafer starts per month.\n\nThe figure represents projected future demand rather than memory that has already been produced or removed from the consumer market. Even so, the scale of the plan is putting new attention on how rapidly AI infrastructure could reshape memory production.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/ai_datacenter.png",
                buttonText: "This will be fine, right?",
                type: "IndustryNews"
            });
        }
    });

    // Event 20b: DRAM Prices Surge (activates +20% devCost multiplier)
    GDT.addEvent({
        id: "allconsoles2026-ram-price-surge",
        date: "30/5/1",
        isRandom: false,
        maxTriggers: 1,
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.ramCrisisActive = true;
            return new Notification({
                header: "AI Demand Tightens the Memory Market",
                text: "Demand for memory used in AI data centers is tightening supply across the industry. Micron has announced that it will exit its Crucial consumer business, with consumer shipments continuing through the end of its second fiscal quarter in 2026.\n\nMemory suppliers have gained greater control over pricing as demand rises. Your hardware partners warn that workstations, build servers and other development infrastructure are becoming more expensive.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/dram_shortage.png",
                buttonText: "Tighten the belt.",
                type: "IndustryNews"
            });
        }
    });

    // Event 20c: Stockpile or Survive (player choice)
    GDT.addEvent({
        id: "allconsoles2026-ram-stockpile-choice",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.ramDecisionResolved || company.flags.ramDecisionPending) return false;
            if (company.flags.ramStockpiled || company.flags.ramRideItOut) return false;
            if (!company.flags.ramCrisisActive) return false;
            if (company.currentWeek < General.getWeekFromDateString("30/7/1")) return false;
            company.flags.ramDecisionPending = true;
            return true;
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            var stockpileCost = RAM_STOCKPILE_COST;
            company.flags.ramStockpileCost = stockpileCost;
            company.flags.ramDecisionPending = true;
            return new Notification({
                sourceId: "allconsoles2026-ram-stockpile-choice",
                header: "The Memory Crisis: What Is Your Move?".localize(),
                text: "The CFO has laid out the books. Memory prices have doubled in a single quarter, and the console makers are raising their prices. New engine technology, build hardware and development infrastructure are costing more than projected, and the memory makers say supply will stay tight into 2028. A broker has offered a bulk memory package for {0}. Buying now means paying close to peak prices, but it would lock in your component supply and end the crisis-era cost hikes for your studio. The alternative is to ride it out and trust that prices will eventually normalise. Your fans have noticed you have not raised a single game price.".localize().format(UI.getShortNumberString(stockpileCost)),
                image: allconsoles2026_modPath + "/images/notifications/stockpile_choice.png",
                buttonText: "Decide",
                options: ["Stockpile now ({0})".localize().format(UI.getShortNumberString(stockpileCost)), "Ride it out".localize()],
                type: "AutoPopup"
            });
        },
        complete: function (decision) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            if (company.flags.ramDecisionResolved) return;
            company.flags.ramDecisionPending = false;
            company.flags.ramDecisionResolved = true;
            if (decision === 0) {
                var cost = company.flags.ramStockpileCost || RAM_STOCKPILE_COST;
                company.adjustCash(-cost, "memory stockpile".localize());
                company.flags.ramStockpiled = true;
                company.flags.ramCrisisActive = false;
                company.notifications.push(new Notification({
                    header: "Stockpile Secured",
                    text: "The deal is done. Your warehouse now holds enough memory modules to keep development costs stable until the market recovers. It was not cheap, but the accountant looks relieved.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/stockpile_choice.png",
                    buttonText: "Money well spent.",
                    type: "IndustryNews"
                }));
            } else {
                company.flags.ramRideItOut = true;
                company.adjustFans(20000);
                company.notifications.push(new Notification({
                    header: "Holding the Line",
                    text: "You have chosen to absorb the higher costs rather than pass them on. Word gets around. Players and press alike note that your studio is one of the few not hiking prices. It costs you, but it earns respect.".localize(),
                    image: allconsoles2026_modPath + "/images/notifications/stockpile_choice.png",
                    buttonText: "Integrity has a price.",
                    type: "IndustryNews"
                }));
            }
        }
    });

    // Event 20e: The worst year (start of 2027). The memory makers expect the
    // tightest supply ever in 2027; contract prices still rise, but by less
    // each quarter. Raises the multiplier from
    // RAM_FACTOR to RAM_WORST_FACTOR until the crisis ends.
    GDT.addEvent({
        id: "allconsoles2026-ram-worst-year",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            var f = company.flags;
            if (f.ramCrisisWorst || f.ramCrisisResolved || !f.ramCrisisStarted) return false;
            return company.currentWeek >= General.getWeekFromDateString(RAM_WORST_DATE);
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.ramCrisisWorst = true;
            var text = "The memory makers have warned that this year will be the tightest in the industry's history. Their new factories will not produce in volume before 2028, and most of this year's output was sold before it was made. Memory prices are climbing more slowly than last year, but they are still climbing.".localize();
            if (company.flags.ramStockpiled) {
                text += "\n\n" + "Your stockpile keeps your own costs where they are. Your rivals are not so lucky.".localize();
            } else {
                text += "\n\n" + "Your hardware partners have raised their prices once more. Development costs are now 30% above what they were before the crisis.".localize();
            }
            return new Notification({
                header: "The Worst Year for Memory",
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/dram_shortage.png",
                buttonText: "Hold on tight.",
                type: "IndustryNews"
            });
        }
    });

    // Event 20d: Crisis Eases (resolution, deactivates multiplier)
    GDT.addEvent({
        id: "allconsoles2026-ram-resolution",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.ramDecisionResolved && (company.flags.ramStockpiled || company.flags.ramRideItOut)) {
                company.flags.ramDecisionResolved = true;
                company.flags.ramDecisionPending = false;
            }
            if (company.flags.ramCrisisResolved) return false;
            var resolutionWeek = General.getWeekFromDateString(RAM_END_DATE);

            // Repair old saves where the pre-AutoPopup choice was dismissed in
            // the sidebar. At the intended resolution date, an unanswered
            // choice defaults to "ride it out" so the +20% cost cannot persist.
            if (!company.flags.ramDecisionResolved) {
                if (!company.flags.ramCrisisActive || company.flags.ramDecisionPending || company.currentWeek < resolutionWeek) return false;
                company.flags.ramDecisionPending = false;
                company.flags.ramDecisionResolved = true;
                company.flags.ramRideItOut = true;
                company.adjustFans(20000);
            }

            return company.currentWeek >= resolutionWeek;
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.ramCrisisResolved = true;
            company.flags.ramCrisisActive = false;

            var text, button;
            if (company.flags.ramStockpiled) {
                var refund = ACM.luck.pay(Math.round((company.flags.ramStockpileCost || RAM_STOCKPILE_COST) * 0.35 / 1000) * 1000, company, 1000);
                company.adjustCash(refund, "surplus memory sold".localize());
                text = "New memory factories in Korea and the United States are finally producing in volume, and memory prices have started to fall for the first time in more than three years. A broker has found buyers for the unused portion of your memory stockpile, recouping {0}. Your studio no longer needs its crisis measures.".localize().format(UI.getShortNumberString(refund));
                button = "Vindication.";
            } else {
                company.adjustFans(50000);
                text = "New memory factories in Korea and the United States are finally producing in volume, and memory prices have started to fall for the first time in more than three years. After years of higher infrastructure costs, your studio's costs are finally back to normal. You held the line on game prices throughout the squeeze, and the goodwill has stuck. Your studio now has a reputation for standing by customers when it would have been easy to pass the costs on.".localize();
                button = "Authentic wins.";
            }

            return new Notification({
                header: "Memory Crisis: Studio Costs Stabilize",
                text: text,
                image: allconsoles2026_modPath + "/images/notifications/crisis_eases.png",
                buttonText: button,
                type: "IndustryNews"
            });
        }
    });

    // ── EVENT: HOLIDAY SHOPPING SEASON ─────────────────────────────
    // Fires once per IRL calendar year (1982-2026) when the current GDT week
    // falls inside the in-game mapping of real-world December 5-25. Requires
    // at least one non-soldOut game on the market. Multiplies totalSalesCash
    // on every such game by 1.10 (mirrors vanilla G3 boost in codeNw.js:799,
    // which does g.totalSalesCash *= d where d = boothVisitors/1M * 0.1 + 1).
    var _HOLIDAY_WINDOWS = [
        { y: 1980, s: "0/4/3",   e: "0/4/4"   },
        { y: 1981, s: "0/12/3",  e: "0/12/4"  },
        { y: 1982, s: "1/8/3",   e: "1/8/4"   },
        { y: 1983, s: "2/2/4",   e: "2/3/1"   },
        { y: 1984, s: "2/7/1",   e: "2/7/2"   },
        { y: 1985, s: "2/11/1",  e: "2/11/2"  },
        { y: 1986, s: "3/2/4",   e: "3/3/1"   },
        { y: 1987, s: "3/5/3",   e: "3/5/4"   },
        { y: 1988, s: "3/8/2",   e: "3/8/3"   },
        { y: 1989, s: "4/4/1",   e: "4/4/4"   },
        { y: 1990, s: "5/4/3",   e: "5/5/2"   },
        { y: 1991, s: "6/2/2",   e: "6/2/4"   },
        { y: 1992, s: "6/8/1",   e: "6/8/2"   },
        { y: 1993, s: "7/1/3",   e: "7/1/4"   },
        { y: 1994, s: "7/7/1",   e: "7/7/4"   },
        { y: 1995, s: "8/7/2",   e: "8/8/1"   },
        { y: 1996, s: "9/5/3",   e: "9/5/4"   },
        { y: 1997, s: "10/1/1",  e: "10/1/3"  },
        { y: 1998, s: "10/8/4",  e: "10/9/1"  },
        { y: 1999, s: "11/3/3",  e: "11/4/1"  },
        { y: 2000, s: "11/8/3",  e: "11/8/4"  },
        { y: 2001, s: "12/2/1",  e: "12/3/3"  },
        { y: 2002, s: "13/2/1",  e: "13/2/2"  },
        { y: 2003, s: "13/5/3",  e: "13/5/4"  },
        { y: 2004, s: "14/1/3",  e: "14/4/4"  },
        { y: 2005, s: "16/9/1",  e: "16/9/3"  },
        { y: 2006, s: "17/4/4",  e: "17/6/1"  },
        { y: 2007, s: "18/10/4", e: "18/11/1" },
        { y: 2008, s: "19/2/3",  e: "19/2/4"  },
        { y: 2009, s: "19/6/3",  e: "19/6/4"  },
        { y: 2010, s: "19/11/4", e: "19/12/1" },
        { y: 2011, s: "20/5/3",  e: "20/5/4"  },
        { y: 2012, s: "21/2/3",  e: "21/4/3"  },
        { y: 2013, s: "23/9/1",  e: "23/9/3"  },
        { y: 2014, s: "24/3/1",  e: "24/3/2"  },
        { y: 2015, s: "24/8/2",  e: "24/8/3"  },
        { y: 2016, s: "25/1/4",  e: "25/2/1"  },
        { y: 2017, s: "25/9/1",  e: "25/9/3"  },
        { y: 2018, s: "26/5/2",  e: "26/5/3"  },
        { y: 2019, s: "27/1/2",  e: "27/1/4"  },
        { y: 2020, s: "27/11/2", e: "27/11/3" },
        { y: 2021, s: "28/5/1",  e: "28/5/3"  },
        { y: 2022, s: "28/11/1", e: "28/11/3" },
        { y: 2023, s: "29/5/1",  e: "29/5/3"  },
        { y: 2024, s: "29/11/2", e: "29/11/3" },
        { y: 2025, s: "30/5/1",  e: "30/5/3"  },
        { y: 2026, s: "30/11/1", e: "30/11/3" }
    ];

    // The AI studios shared by a multiplayer room take the season from its
    // first week (rivals.js): this event is random and comes in a different
    // week in each game.
    window.ACM = window.ACM || {};
    ACM.holidayWindows = _HOLIDAY_WINDOWS;

    function _acHolidayActiveWindow(company) {
        var cw = company.currentWeek;
        for (var i = 0; i < _HOLIDAY_WINDOWS.length; i++) {
            var w = _HOLIDAY_WINDOWS[i];
            var ws = General.getWeekFromDateString(w.s);
            var we = General.getWeekFromDateString(w.e);
            if (cw >= ws && cw <= we) return w;
        }
        return null;
    }

    GDT.addEvent({
        id: "allconsoles2026-holiday-shopping-season",
        isRandom: true,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (!company.flags.acHolidayFired) company.flags.acHolidayFired = {};
            var w = _acHolidayActiveWindow(company);
            if (!w) return false;
            if (company.flags.acHolidayFired[w.y]) return false;
            var games = (typeof Sales !== "undefined" && Sales.getGamesToSell)
                ? Sales.getGamesToSell(company) : [];
            return games.length > 0;
        },
        getNotification: function (company) {
            var w = _acHolidayActiveWindow(company);
            if (w) company.flags.acHolidayFired[w.y] = true;

            var games = Sales.getGamesToSell(company);
            var mult = 1.10;
            var titles = [];
            for (var i = 0; i < games.length; i++) {
                // A sales total that is not a number stays as it is (errorRecovery.js reports it).
                var tsc = games[i].totalSalesCash;
                if (typeof tsc === "number" && isFinite(tsc)) games[i].totalSalesCash = Math.floor(tsc * mult);
                titles.push('"' + games[i].title + '"');
            }

            // The holiday wave lifts the whole industry, not just the player:
            // each active rival's next release carries the same 1.10x boost
            // (consumed in rivals.js tick, same mechanism as the G3 bonus).
            try {
                if (typeof window.acGetRivals === "function" && !(ACM.rivalShare && ACM.rivalShare.on())) {
                    var _rivals = window.acGetRivals() || [];
                    var _year = company.getCurrentDate ? company.getCurrentDate().year : 0;
                    for (var _hr = 0; _hr < _rivals.length; _hr++) {
                        var _rv = _rivals[_hr];
                        if (_rv && _rv.isActive && _rv.isActive(_year)) _rv.pendingHolidayBonus = true;
                    }
                }
            } catch (eHr) {}

            var listStr;
            if (titles.length === 1) listStr = titles[0];
            else if (titles.length === 2) listStr = "{0} and {1}".localize().format(titles[0], titles[1]);
            else listStr = "{0}, and {1}".localize().format(titles.slice(0, -1).join(", "), titles[titles.length - 1]);

            var yearStr = w ? (" " + w.y) : "";

            return new Notification({
                header: "Holiday Shopping Season" + yearStr,
                text: (games.length > 1
                    ? "Christmas lights are up and every parent is hunting for the perfect gift. Retail stores and digital storefronts run holiday promotions that pull extra shoppers to games. Our active titles {0} ride the seasonal wave into the new year."
                    : "Christmas lights are up and every parent is hunting for the perfect gift. Retail stores and digital storefronts run holiday promotions that pull extra shoppers to games. Our active title {0} rides the seasonal wave into the new year.").localize().format(listStr),
                image: allconsoles2026_modPath + "/images/notifications/christmas.png",
                type: "IndustryNews",
                buttonText: "Happy holidays!"
            });
        }
    });

    // ─── APP STORE CRASH CHAIN (3 events) ────────────────────────────────────
    // 2008-07-10 (19/1/1) to 2013-05-16 (22/6/4): App Store launches with iPhone
    // OS 2.0 and reshapes mobile gaming, eroding dedicated handheld dominance.
    // Affected platforms (modeled via marketKeyPoints in code.js / code_after.js):
    // PSP, DSi, 3DS, PlayStation Vita.
    // ─────────────────────────────────────────────────────────────────────────

    // Event 1: App Store Launch
    GDT.addEvent({
        id: "allconsoles2026-app-store-launch",
        date: "19/1/1",
        isRandom: false,
        maxTriggers: 1,
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.appStoreLaunched = true;
            return new Notification({
                sourceId: "allconsoles2026-app-store-launch",
                header: "Apple Launches the App Store",
                text: "Apple has opened the App Store for iPhone and iPod touch, giving third-party developers a centralized way to distribute software to users. The store opens with about five hundred applications, and developers receive 70 percent of sales revenue. Apple reviews and controls distribution through the store, but developers no longer need shelf space or physical media to reach this audience.\n\nThe handheld gaming market may be about to change.".localize(),
                image: allconsoles2026_modPath + "/images/notifications/appstore.png",
                type: "IndustryNews",
                buttonText: "Interesting."
            });
        }
    });

    // Event 2: Mobile Gaming Boom (DECISION)
    GDT.addEvent({
        id: "allconsoles2026-mobile-gaming-boom",
        date: "20/5/1",
        isRandom: false,
        maxTriggers: 1,
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.mobileGamingBoom = true;
            return new Notification({
                sourceId: "allconsoles2026-mobile-gaming-boom",
                header: "Mobile Gaming Reshapes the Market".localize(),
                text: "Games have become a major part of the App Store economy. Low prices, free-to-play releases and frictionless downloads are bringing phone games to an audience far beyond the traditional retail market. Researchers increasingly see iOS and Android taking a larger share of portable-game spending, while dedicated handhelds still offer physical controls and software built around specialized hardware.\n\nThe App Store is changing the prices players expect, the audiences developers can reach and the way games are packaged and sold. The shift is real. How does your studio respond?".localize(),
                image: allconsoles2026_modPath + "/images/notifications/phone_or_handheld.png",
                type: "IndustryNews",
                options: [
                    "Develop mobile expertise (-1M cr., -10 RP)".localize(),
                    "Reinforce dedicated handheld focus".localize(),
                    "Stay neutral and watch".localize()
                ]
            });
        },
        complete: function (a) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            company.flags.appStoreDecisionResolved = true;
            if (0 === a) {
                // Mobile expertise: cost + flag for hype boost on mobile games during crash window
                company.adjustCash(-1000000, "Mobile Expertise".localize());
                company.researchPoints = Math.max(0, (company.researchPoints || 0) - 10);
                company.flags.mobileExpertiseActive = true;
                company.flags.appStoreDecisionMobile = true;
                if (typeof VisualsManager !== 'undefined') VisualsManager.updatePoints();
                company.activeNotifications.push(new Notification({
                    header: "Mobile Expertise Acquired",
                    text: "Your studio has invested in mobile development tools and brought in engineers familiar with iOS and Android. Future titles built for these platforms will benefit from a dedicated team that understands the unique constraints and opportunities of touchscreen gaming.\n\nGames developed for iPhone, iPad, iPod touch, and Android will gain extra hype during development for the next two years.".localize()
                }));
            } else if (1 === a) {
                // Handheld focus: free, fan boost on dedicated handheld releases
                company.flags.handheldFocusActive = true;
                company.flags.appStoreDecisionHandheld = true;
                company.activeNotifications.push(new Notification({
                    header: "Handheld Focus Reinforced",
                    text: "Your studio has publicly committed to dedicated handheld gaming. The decision earns goodwill from the audience that values physical controls and deeper experiences over casual mobile fare.\n\nGames released on Nintendo DS, DSi, 3DS, PSP, and PlayStation Vita will gain a fan loyalty bonus on release for the next two years.".localize()
                }));
            } else {
                // Neutral: no effect, acknowledgment only
                company.flags.appStoreNeutral = true;
            }
        }
    });

    // Event 3: The App Store Era (BRANCHING based on Event 2 choice)
    GDT.addEvent({
        id: "allconsoles2026-app-store-era",
        isRandom: false,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.appStoreEraConfirmed) return false;

            // Backfill saves whose choice predates appStoreDecisionResolved.
            if (!company.flags.appStoreDecisionResolved) {
                if (company.flags.appStoreDecisionMobile ||
                    company.flags.appStoreDecisionHandheld ||
                    company.flags.appStoreNeutral) {
                    company.flags.appStoreDecisionResolved = true;
                } else {
                    return false;
                }
            }

            return company.currentWeek >= General.getWeekFromDateString("22/6/4");
        },
        getNotification: function (company) {
            if (!company.flags) company.flags = {};
            company.flags.appStoreEraConfirmed = true;
            // End the active boosts from Event 2
            company.flags.mobileExpertiseActive = false;
            company.flags.handheldFocusActive = false;

            var baseText = "Since its launch, the App Store has crossed fifty billion total app downloads, with games among its most visible categories. Mobile gaming has become a major part of the wider games business. The PlayStation Vita remains well behind the PSP's earlier sales pace. Nintendo's 3DS recovered strongly after its 2011 price cut, but it has not reproduced the exceptional peak reached by the DS. Dedicated handhelds remain important, though phones and tablets now compete for much of the same audience and spending.".localize() + "\n\n";

            var closingText;
            if (company.flags.appStoreDecisionMobile) {
                closingText = "Your early investment in mobile expertise positioned the studio to work with the tools, talent, and distribution models emerging around iOS and Android. As packaged retail gives ground to digital storefronts, that preparation leaves you ready to pursue the opportunities created by the transition.".localize();
            } else if (company.flags.appStoreDecisionHandheld) {
                closingText = "Your decision to reinforce dedicated handheld development positioned the studio around physical controls, purpose-built hardware, and the audiences that still value them. Mobile has changed the market, but Nintendo and Sony handhelds continue to offer a distinct path for studios that choose to focus there.".localize();
            } else {
                closingText = "Your neutral approach kept the studio from committing its strategy to either mobile storefronts or dedicated handheld hardware. With the market now divided between those models, you remain free to adapt your next move to the opportunities that emerge.".localize();
            }

            return new Notification({
                sourceId: "allconsoles2026-app-store-era",
                header: "The App Store Era",
                text: baseText + closingText,
                image: allconsoles2026_modPath + "/images/notifications/appstore.png",
                type: "IndustryNews",
                buttonText: "A new era."
            });
        }
    });

    // ─── App Store Crash Chain — gameplay hooks ──────────────────────────────
    // Mobile expertise: +1.5 hype/week during dev for games on iPhone/iPad/
    // iPod touch/Android while mobileExpertiseActive flag is set.
    var _MOBILE_PLATFORM_NAMES = { "iPhone": 1, "iPad": 1, "iPod touch": 1, "Android": 1 };
    var _HANDHELD_PLATFORM_NAMES = { "Nintendo DS": 1, "Nintendo DSi": 1, "3DS": 1, "PSP": 1, "PlayStation Vita": 1 };

    // Repair saves affected by the old ordering race: once the era event has
    // happened, neither temporary boost may remain active.
    function _acExpireAppStoreBoosts(company) {
        if (!company || !company.flags || !company.flags.appStoreEraConfirmed) return;
        company.flags.mobileExpertiseActive = false;
        company.flags.handheldFocusActive = false;
    }

    if (GDT.eventKeys.saves.loaded) {
        GDT.on(GDT.eventKeys.saves.loaded, function () {
            _acExpireAppStoreBoosts(GameManager.company);
        });
    }

    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            _acExpireAppStoreBoosts(company);
            if (!company || !company.flags || !company.flags.mobileExpertiseActive) return;
            if (!company.currentGame) return;
            var platforms = company.currentGame.platforms;
            if (!platforms || !platforms.length) return;
            var hasMobile = false;
            for (var i = 0; i < platforms.length; i++) {
                if (platforms[i] && _MOBILE_PLATFORM_NAMES[platforms[i].name]) { hasMobile = true; break; }
            }
            if (!hasMobile) return;
            // +1.5 hype per week. Keep the fractional carry on this game so it
            // cannot leak across projects or save slots and survives reloads.
            var game = company.currentGame;
            if (!game.flags) game.flags = {};
            var carry = typeof game.flags.appStoreHypeCarry === "number" ? game.flags.appStoreHypeCarry : 0;
            carry += 1.5;
            var add = Math.floor(carry);
            game.flags.appStoreHypeCarry = carry - add;
            if (add > 0 && typeof game.hypePoints === "number") {
                game.hypePoints += add;
            }
        } catch (e) {}
    });

    // Handheld focus: +2000 fans on release for games on dedicated handhelds
    // while handheldFocusActive flag is set.
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var company = e.company || GameManager.company;
            _acExpireAppStoreBoosts(company);
            if (!company || !company.flags || !company.flags.handheldFocusActive) return;
            var game = e.game;
            if (!game || !game.platforms || !game.platforms.length) return;
            var matchedHandheld = null;
            for (var i = 0; i < game.platforms.length; i++) {
                if (game.platforms[i] && _HANDHELD_PLATFORM_NAMES[game.platforms[i].name]) {
                    matchedHandheld = game.platforms[i];
                    break;
                }
            }
            if (!matchedHandheld) return;
            // adjustFans updates the HUD counter and books the gain on the
            // weekly cash-log fans row (same convention as esports/espionage).
            // A direct company.fans mutation left the HUD counter stale, and
            // VisualsManager.updatePoints() refreshes research points, not fans.
            company.adjustFans(2000);
            company.activeNotifications.push(new Notification({
                header: "Handheld Loyalty Bonus",
                text: "\"{0}\" on {1} has resonated with the dedicated handheld audience your studio has invested in. +2,000 fans.".localize().format(game.title, matchedHandheld.name),
                type: "IndustryNews"
            }));
        } catch (e) {}
    });

    // ── PLATFORM DISCONTINUED MID-DEVELOPMENT ────────────────────────────────
    // Fires when a platform the current game is being developed for is taken
    // off the market before the game ships. One notification per platform and
    // game, tracked in game.flags._acRetireNotified; at most one popup per
    // week so a same-week double retirement does not stack dialogs.
    // Hype dip: the departing audience takes pre-release buzz with it.
    // Single-platform games lose 15% of hypePoints, multi-platform 8% (part
    // of the audience remains on the other platforms). Never-retire platforms
    // ("260/12/4") cannot trigger; custom consoles trigger via soldOut.
    // NOTE: retired platforms cannot be picked in the game definition, so a
    // triggering retirement always happened after development started.
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        try {
            var company = GameManager.company;
            if (!company || !company.currentGame) return;
            var game = company.currentGame;
            if (!game.platforms || !game.platforms.length) return;
            if (!game.flags) game.flags = {};
            if (!game.flags._acRetireNotified) game.flags._acRetireNotified = {};
            var week = Math.floor(company.currentWeek);
            for (var i = 0; i < game.platforms.length; i++) {
                var p = game.platforms[i];
                if (!p || game.flags._acRetireNotified[p.id]) continue;
                // A family original that hands over to its revision (Game Boy -> Game Boy
                // Color etc., acReplacedBy set in code_after.js) is not discontinued: the
                // software market continues on the revision.
                if (p.acReplacedBy) continue;
                var retired = false;
                if (p.isCustom) {
                    retired = !!p.soldOut;
                } else if (p.platformRetireDate && p.platformRetireDate !== "260/12/4") {
                    retired = week >= General.getWeekFromDateString(p.platformRetireDate);
                }
                if (!retired) continue;
                game.flags._acRetireNotified[p.id] = true;
                var multi = game.platforms.length > 1;
                if (typeof game.hypePoints === "number" && game.hypePoints > 0) {
                    game.hypePoints = Math.max(0, Math.floor(game.hypePoints * (multi ? 0.92 : 0.85)));
                }
                var maker = p.company ? p.company : "The manufacturer";
                var text;
                if (multi) {
                    text = "The {0} is no longer an active target for new development while \"{1}\" is still in production. The other target platforms are unaffected, but the {0} version will launch after its active support window has closed. Some pre-release buzz fades as audience attention moves elsewhere.".localize().format(p.name, game.title);
                } else {
                    text = "The {0} is no longer an active target for new development while \"{1}\" is still in production for it. Part of the audience is moving on, taking some pre-release buzz with it. Still, the platform's remaining loyalists are eager for something new. A great game might find a devoted audience yet.".localize().format(p.name, game.title);
                }
                company.notifications.push(new Notification({
                    header: "Platform Discontinued",
                    text: text,
                    type: "Events",
                    image: allconsoles2026_modPath + "/images/notifications/Discontinued.png"
                }));
                break;
            }
        } catch (e) {}
    });

})();
