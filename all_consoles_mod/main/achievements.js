// ******************************************************************************************
// FILE: achievements.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************

(function () {
    // Vanilla polls every unachieved achievement every 0.1 game week. The
    // entries below scan the whole gameLog, so their answer is memoized on
    // the log length (every flag they read is set on the game before or at
    // the push that grows the log) plus the game id, so a different save
    // never reads a stale answer. The Long Game also keys on the week
    // because maintenanceLog grows without a push.
    function _memoOnLog(fn, withWeek) {
        var key = null;
        var val = false;
        return function (company) {
            var k;
            try {
                k = (typeof GameManager !== "undefined" ? GameManager.gameId : "") + "|" +
                    ((company && company.gameLog) ? company.gameLog.length : -1) +
                    (withWeek ? "|" + Math.floor((company && company.currentWeek) || 0) : "");
            } catch (e) {
                return fn(company);
            }
            if (k === key) return val;
            val = fn(company);
            key = k;
            return val;
        };
    }

    var _green  = "#78BA00";
    var _gold   = "#FDD017";
    var _teal   = "#00AAAA";
    var _purple = "#8E44AD";
    var _red    = "#4E0000";
    var _orange = "#FF981D";

    // ── PLATFORM COLLECTING ────────────────────────────────────────────────────

    Achievements.platformCollector25 = {
        id: "ac2026-platform-collector-25",
        title: "Shelf Space",
        description: "License 25 platforms.",
        isAchieved: function (company) {
            return company.licencedPlatforms && company.licencedPlatforms.length >= 25;
        },
        tint: _green,
        value: 20
    };

    Achievements.platformCollector50 = {
        id: "ac2026-platform-collector-50",
        title: "Platform Hoarder",
        description: "Develop games on 50 different platforms.",
        isAchieved: _memoOnLog(function (company) {
            var platforms = {};
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var g = log[i];
                if (g.platforms) {
                    for (var j = 0; j < g.platforms.length; j++) {
                        platforms[g.platforms[j].id || g.platforms[j].name] = true;
                    }
                }
            }
            var count = 0;
            for (var k in platforms) { if (platforms.hasOwnProperty(k)) count++; }
            return count >= 50;
        }),
        tint: _gold,
        value: 100
    };

    // ── 1983 CRASH CHAIN ───────────────────────────────────────────────────────

    Achievements.crashSurvivor = {
        id: "ac2026-crash-survivor",
        title: "Saw It Coming",
        description: "Survive the 1983 video game crash without taking any pre-crash deals.",
        isAchieved: function (company) {
            return !!(company.flags &&
                company.flags.crashConsequencesFired &&
                company.flags.crashDealsTaken === 0);
        },
        tint: _red,
        value: 80
    };

    Achievements.crashOpportunist = {
        id: "ac2026-crash-opportunist",
        title: "Buy the Dip",
        description: "Acquire a bankrupt competitor during the 1983 crash.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.boughtCompetitor);
        },
        tint: _gold,
        value: 60
    };

    Achievements.crashMasterRebuilder = {
        id: "ac2026-crash-master-rebuilder",
        title: "Master Rebuilder",
        description: "Achieve the best possible outcome in the crash recovery: cautious before, bold after.",
        isAchieved: function (company) {
            return !!(company.flags &&
                company.flags.crashRecoveryEventFired &&
                company.flags.crashDealsTaken === 0 &&
                company.flags.boughtCompetitor);
        },
        tint: _gold,
        value: 150,
        hidden: true
    };

    // ── REMAKES ────────────────────────────────────────────────────────────────

    Achievements.remakeMaker = {
        id: "ac2026-remake-maker",
        title: "Nostalgia Trip",
        description: "Release 5 remakes.",
        isAchieved: _memoOnLog(function (company) {
            var count = 0;
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                if (log[i].flags && log[i].flags.isRemake) count++;
            }
            return count >= 5;
        }),
        tint: _teal,
        value: 50
    };

    Achievements.remakeRoyalty = {
        id: "ac2026-remake-royalty",
        title: "Remake Royalty",
        description: "Release 20 remakes.",
        isAchieved: _memoOnLog(function (company) {
            var count = 0;
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                if (log[i].flags && log[i].flags.isRemake) count++;
            }
            return count >= 20;
        }),
        tint: _gold,
        value: 150
    };

    // ── CUSTOM TOPICS ──────────────────────────────────────────────────────────

    Achievements.allCustomTopics = {
        id: "ac2026-all-custom-topics",
        title: "Topic Explorer",
        description: "Release at least one game with each of the 12 custom topics: Dinosaurs, Theme Park, Deep Sea, Mining, Toys, Factory, Dragons, Mecha, Survival, Monster Taming, Card Games, and Fishing.",
        isAchieved: _memoOnLog(function (company) {
            var needed = ["ac-Dinosaurs", "ac-Theme Park", "ac-Deep Sea", "ac-Mining", "ac-Toys", "ac-Factory",
                          "ac-Dragons", "ac-Mecha", "ac-Survival", "ac-Monster Taming", "ac-Card Games", "ac-Fishing"];
            var found = {};
            (company.gameLog || []).forEach(function (g) {
                if (g.topic && needed.indexOf(g.topic.id) !== -1) found[g.topic.id] = true;
            });
            return needed.every(function (id) { return found[id]; });
        }),
        tint: _purple,
        value: 100
    };

    // ── RIVALS ─────────────────────────────────────────────────────────────────

    Achievements.rivalCrusher = {
        id: "ac2026-rival-crusher",
        title: "Top of the Industry",
        description: "Surpass all 6 rival studios in total fans.",
        isAchieved: function (company) {
            try {
                if (!window.acGetRivals) return false;
                var rivals = window.acGetRivals();
                if (!rivals || rivals.length < 6) return false;
                return rivals.every(function (r) { return company.fans > r.fans; });
            } catch (e) { return false; }
        },
        tint: _gold,
        value: 200
    };

    // A rival's first title on one of the player's consoles pays the licence
    // (rivals.js payConsoleLicence) and stamps company.flags.acRivalOnConsole.
    // The rival game logs are rolling 12-entry lists, so the flag is the
    // durable record; the log scan covers saves written before the flag.
    Achievements.platformHolder = {
        id: "ac2026-platform-holder",
        title: "Third-Party Support",
        description: "A rival studio releases a game on a console you built.",
        isAchieved: function (company) {
            try {
                if (company.flags && company.flags.acRivalOnConsole) return true;
                if (!window.acGetRivals) return false;
                var rivals = window.acGetRivals() || [];
                for (var i = 0; i < rivals.length; i++) {
                    var log = rivals[i].gameLog || [];
                    for (var k = 0; k < log.length; k++) {
                        if (log[k] && log[k].platformCustom) return true;
                    }
                }
                return false;
            } catch (e) { return false; }
        },
        tint: _gold,
        value: 100
    };

    // ── MOD SYSTEMS ────────────────────────────────────────────────────────────

    Achievements.cultClassic = {
        id: "ac2026-cult-classic",
        title: "Cult Classic",
        description: "Release a game that becomes a hidden gem on a platform with a small market share.",
        isAchieved: _memoOnLog(function (company) {
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var g = log[i];
                if (g.flags && g.flags.hiddenGemPlatforms && g.flags.hiddenGemPlatforms.length > 0) {
                    return true;
                }
            }
            return false;
        }),
        tint: _teal,
        value: 50
    };

    Achievements.systemSeller = {
        id: "ac2026-system-seller",
        title: "System Seller",
        description: "Push a single platform to the maximum market share boost with hit games.",
        isAchieved: function (company) {
            var boosts = company.flags && company.flags.platformSellerBoosts;
            if (!boosts) return false;
            for (var id in boosts) {
                if (boosts.hasOwnProperty(id) && boosts[id] >= 0.20) return true;
            }
            return false;
        },
        tint: _gold,
        value: 100
    };

    Achievements.theLongGame = {
        id: "ac2026-the-long-game",
        title: "The Long Game",
        description: "Run an MMO for 80 weeks of continuous maintenance.",
        isAchieved: _memoOnLog(function (company) {
            // maintenanceLog grows one entry per week the MMO is on sale. An MMO
            // past its death point still logs maintenance, so isProfitable is not
            // required here: reaching 80 entries means it was kept live that long.
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var g = log[i];
                if (g.flags && g.flags.mmo &&
                    g.maintenanceLog && g.maintenanceLog.length >= 80) {
                    return true;
                }
            }
            return false;
        }, true),
        tint: _gold,
        value: 150
    };

    Achievements.rndPowerhouse = {
        id: "ac2026-rnd-powerhouse",
        title: "R&D Powerhouse",
        description: "Complete three major R&D lab projects: Esports Partnership, Advanced Research Pipeline, and Automated QA Pipeline.",
        isAchieved: function (company) {
            return !!(company.flags &&
                company.flags.esportsPartnershipActive &&
                company.flags.advancedResearchPipelineActive &&
                company.flags.qaPipelineCompleted);
        },
        tint: _purple,
        value: 150
    };

    Achievements.portFirst = {
        id: "ac2026-port-first",
        title: "First Port",
        description: "Ship your first game port.",
        isAchieved: _memoOnLog(function (company) {
            if (!company || !company.gameLog) return false;
            for (var i = 0; i < company.gameLog.length; i++) {
                if (company.gameLog[i].flags && company.gameLog[i].flags.portOf) return true;
            }
            return false;
        }),
        tint: "#5a4520",
        value: 25
    };

    Achievements.portMaster = {
        id: "ac2026-port-master",
        title: "Cross-Platform Master",
        description: "Port 10 games.",
        isAchieved: _memoOnLog(function (company) {
            if (!company || !company.gameLog) return false;
            var count = 0;
            for (var i = 0; i < company.gameLog.length; i++) {
                if (company.gameLog[i].flags && company.gameLog[i].flags.portOf) count++;
            }
            return count >= 10;
        }),
        tint: "#5a4520",
        value: 100
    };

    // ── FUN / SECRET ───────────────────────────────────────────────────────────

    Achievements.marketingGenius = {
        id: "ac2026-marketing-genius",
        title: "No Such Thing as Bad Publicity",
        description: "Pull off the marketing stunt successfully.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.marketingStuntSucceeded);
        },
        tint: _orange,
        value: 50,
        hidden: true
    };

    Achievements.bulleOchKaka = {
        id: "ac2026-bulle-och-kaka",
        title: "Bulle och Kaka",
        description: "A certain name (on a studio door or a game box) caught someone's attention.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.marcusEasterEggFired);
        },
        tint: _orange,
        value: 30,
        hidden: true
    };

    Achievements.classicStatus = {
        id: "ac2026-classic-status",
        title: "Classic Status",
        description: "One of your games is included in a classic compilation console.",
        isAchieved: function (company) {
            return !!(window.ACM && ACM.retroCompilations && ACM.retroCompilations.anyIncluded(company));
        },
        tint: _gold,
        value: 75,
        hidden: true
    };

    Achievements.patientZero = {
        id: "ac2026-patient-zero",
        title: "Patient Zero",
        description: "Keep COVID-19 to a single case with a hit game.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.covidContained);
        },
        tint: _gold,
        value: 150,
        hidden: true
    };

    Achievements.copyrightMagnet = {
        id: "ac2026-copyright-magnet",
        title: "Legal Trouble",
        description: "Receive a copyright dispute notice.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.copyrightDisputeFired);
        },
        tint: _orange,
        value: 20,
        hidden: true
    };

    Achievements.turnItDownToZero = {
        id: "ac2026-zero-out-of-ten",
        title: "Turn It Down to a 0",
        description: "Receive a 0 out of 10 from a reviewer.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.zeroOutOfTenReceived);
        },
        tint: _red,
        value: 50
    };

    Achievements.fightingWords = {
        id: "ac2026-fighting-words",
        title: "Fighting Words",
        description: "Roast a reviewer who scored your game far below the other three.",
        isAchieved: function (company) {
            return !!(company.flags && company.flags.acRoasted);
        },
        tint: _red,
        value: 30,
        hidden: true
    };

    Achievements.dickSmithWizzard = {
        id: "ac2026-dick-smith-wizzard",
        title: "Dick Smith Wizzard",
        description: "Develop a game for the CreatiVision, known in Australia by a rather less fortunate brand name.",
        isAchieved: _memoOnLog(function (company) {
            var log = company.gameLog || [];
            for (var i = 0; i < log.length; i++) {
                var g = log[i];
                if (!g.platforms) continue;
                for (var j = 0; j < g.platforms.length; j++) {
                    var p = g.platforms[j];
                    if (p && p.name === "CreatiVision") return true;
                }
            }
            return false;
        }),
        tint: _orange,
        value: 25,
        hidden: true
    };

    Achievements.darkSide = {
        id: "ac2026-dark-side",
        title: "Dark Side",
        description: "Enable Dark Mode.",
        isAchieved: function () {
            try {
                var store = GDT.getDataStore("allconsoles2026");
                return !!(store && store.settings && store.settings['dark-mode']);
            } catch (e) { return false; }
        },
        tint: _red,
        value: 10
    };

    // verity.js sets the flag when the reviews of a game called Verity on the
    // Variety come in.
    Achievements.sameShadeOfYellow = {
        id: "ac2026-verity",
        title: "Same Shade of Yellow",
        description: "Release a game called Verity on the Variety.",
        isAchieved: function (company) {
            return !!(company && company.flags && company.flags.acVerityFound);
        },
        tint: _gold,
        value: 50,
        hidden: true
    };

    // Vanilla localizes its own achievements where it defines them. This file
    // can run before translations.js has registered its tables, so ACM.l10n
    // swaps in the translations at mod.allLoaded. Titles that are names
    // (Bulle och Kaka, Dick Smith Wizzard) have no key and stay as they are.
    for (var key in Achievements) {
        var a = Achievements[key];
        if (Achievements.hasOwnProperty(key) && a && typeof a.id === "string" && a.id.indexOf("ac2026-") === 0 && window.ACM && ACM.l10n)
            ACM.l10n(a, ["title", "description"]);
    }

})();
