// ******************************************************************************************
// FILE: lateEvents.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
//
// Three late-game events that cost money and ask for a real decision, since
// late in the game most of vanilla's choices no longer matter to a studio's
// cash. Prices follow the statistics of 2026-10-16:
// revenue per game from displayed year 15 (medians: large 58M, AAA 179M,
// mature large and AAA 87M) and cash at the start of each year (median 77M
// at year 20, 155M at 25, 318M at 30).
//
// 1. A Star Wants In (invented, in the spirit of Keanu Reeves joining
//    Cyberpunk 2077 at E3 2019). From displayed year 15, while a large or
//    AAA game is in the first half of development, 4 % a week, once per
//    save. The star's fee is 12 % of what the studio's last three games of
//    that size earned (fallback: the statistics' median), at least 250K.
//    Signing adds 100 hype at once. At release the star's effect follows
//    the game's score: 8 or better +15 % sales and +2 % fans, 6 to 8 +5 %
//    sales, below 6 -1 % fans. At 8 % the star was nearly always worth it:
//    61 % of late large and AAA games score 8 or more and such a game earns
//    1.65 times the average of the last three, so the star netted about
//    10 % of that average and paid off in 59 % of games. At 12 % it pays
//    off in about half, so the offer is a real gamble. In a multiplayer room the
//    other studios can outbid the signer (mpMarket.js). The hype and the
//    release bonus scale with how well a film star suits the game (STAR_FIT:
//    full in Action, Adventure and RPG, half in Simulation and Strategy, no
//    sales bonus in Casual), and the offer says which.
// 2. A Hot Coffee Moment (GTA San Andreas, July 2005 = 15/9/2). From that
//    date, a released Mature game whose technology is at least 15 % above
//    its design (a game built for spectacle) has a 40 % chance, once per save, that
//    modders find cut explicit content in it 3 to 6 weeks later. Recall and
//    patch: 8 % of the game's sales, 10 % of its remaining sales and 1 % of
//    fans. Fight the rating: 1.5 % in legal costs, then a ruling after 6
//    weeks; even odds: a win gives +1 % fans, a loss halves the remaining
//    sales and costs 3 % of fans.
// 3. Loot Box Ban (Belgian Gaming Commission, 25 April 2018 = 25/12/2).
//    Until 26/6/1, when medium or bigger games are on sale. Refund and
//    remove: 6 % of those games' sales, +2 % fans. Pull them from Belgium
//    and the Netherlands: 12 % of their remaining sales, -2 % fans. Fight it
//    in court: 1 % in legal costs, a ruling after 8 weeks: 35 % the
//    ruling is overturned, otherwise a fine of 8 % and -2 % fans. The
//    expected costs are close; the choice is between certainty, fans and
//    risk.
//
// 4. Media Enquiry (vanilla's interview) comes only when the game is news,
//    and agreeing to it costs sales and fans if the game then scores below
//    6; see the section below.
//
// Randomness uses company.getRandom so seeded runs replay. The decisions
// carry sourceId, so the anonymous statistics record the choices.

(function () {
    "use strict";

    var IMG = allconsoles2026_modPath + "/images/notifications/";
    var ID = {
        star: "allconsoles2026-star-wants-in",
        coffee: "allconsoles2026-hot-coffee",
        coffeeRuling: "allconsoles2026-hot-coffee-ruling",
        loot: "allconsoles2026-lootbox-ban",
        lootRuling: "allconsoles2026-lootbox-ruling"
    };

    var STAR_YEAR = 15, STAR_CHANCE = 0.04, STAR_FEE = 0.12, STAR_MIN = 250000, STAR_HYPE = 100;
    var STAR_NAME = "Dex Calloway";
    var STAR_FALLBACK = { large: 58e6, aaa: 179e6 };
    // How much a film star suits the game: he sells games with a story and
    // characters. The better of the game's two genres counts; a genre from
    // another mod counts as half. The release bonus scales with the fit, and
    // the hype too, with STAR_HYPE_FLOOR of it even where he does not fit.
    // With the same bonus for every game, 90-93 % of the offers were signed.
    var STAR_FIT = { Action: 1, Adventure: 1, RPG: 1, Simulation: 0.5, Strategy: 0.5, Casual: 0 };
    var STAR_HYPE_FLOOR = 0.25;
    var COFFEE_DATE = "15/9/2", COFFEE_CHANCE = 0.4, COFFEE_RATIO = 1.15;
    var LOOT_DATE = "25/12/2", LOOT_LAST = "26/6/1";

    function flags(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function yearOf(co) { try { return co.getCurrentDate().year; } catch (e) { return 0; } }
    function week(s) { return General.getWeekFromDateString(s); }
    function round50k(v) { return Math.round(v / 5E4) * 5E4; }
    function money(v) { return UI.getShortNumberString(v); }
    // The language's own digit grouping (Spanish writes 1.234).
    function thou(v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    // The language's own decimal mark (Spanish writes 7,5).
    function dec(v) { return String(v).replace(".", ".".localize("decimal separator")); }
    function salesOf(g) {
        return (typeof g.totalSalesCash === "number" && isFinite(g.totalSalesCash)) ? g.totalSalesCash : (g.revenue || 0);
    }
    function scoreOf(g) {
        try { if (window.ACM && ACM.getAverageGameScore) return ACM.getAverageGameScore(g) || g.score || 0; } catch (e) {}
        return g.score || 0;
    }
    function gameById(co, id) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === id) return log[i];
        return null;
    }
    // Keeps the sales already made and takes a share of what is still to come.
    function cutRemaining(g, frac) {
        if (!g || g.soldOut) return;
        var cur = g.currentSalesCash || 0, total = g.totalSalesCash;
        if (typeof total !== "number" || !(total > cur)) return;
        g.totalSalesCash = Math.floor(cur + (total - cur) * (1 - frac));
    }
    function fansBy(co, frac) {
        var n = Math.floor((co.fans || 0) * Math.abs(frac));
        if (n > 0) co.adjustFans(frac < 0 ? -n : n);
        return n;
    }
    function notice(header, text, image, type) {
        var n = new Notification({ header: header, text: text, image: image, type: type || "GameReports" });
        n._acDescApplied = true;
        return n;
    }

    // ── 1. A Star Wants In ──────────────────────────────────────────────
    function starBase(co, size) {
        var log = co.gameLog || [], vals = [];
        for (var i = log.length - 1; i >= 0 && vals.length < 3; i--) {
            var g = log[i];
            if (!g || g.gameSize !== size || (g.flags && (g.flags.portOf || g.flags.isExtensionPack))) continue;
            var v = salesOf(g);
            if (v > 0) vals.push(v);
        }
        if (!vals.length) return STAR_FALLBACK[size] || STAR_FALLBACK.large;
        var sum = 0;
        for (var j = 0; j < vals.length; j++) sum += vals[j];
        return sum / vals.length;
    }
    function starFee(co, g) { return Math.max(STAR_MIN, round50k(STAR_FEE * starBase(co, g.gameSize))); }
    function genreKey(gr) {
        try { if (window.ACM && ACM.genreKey) return ACM.genreKey(gr); } catch (e) {}
        return gr ? (gr.id || gr.name || "") : "";
    }
    function starFit(g) {
        var best = -1;
        [g && g.genre, g && g.secondGenre].forEach(function (gr) {
            var k = genreKey(gr);
            if (!k) return;
            var v = STAR_FIT.hasOwnProperty(k) ? STAR_FIT[k] : 0.5;
            if (v > best) best = v;
        });
        return best < 0 ? 0.5 : best;
    }
    function starHype(g) { return Math.round(STAR_HYPE * Math.max(STAR_HYPE_FLOOR, starFit(g))); }
    // "a Strategy game" / "Strategy games", or a neutral phrase without a genre name.
    // Each phrase is its own key (context "genre phrase"), since the article
    // belongs to the English.
    function aGenreGame(g) {
        var n = g && g.genre && g.genre.name;
        return n ? (/^([aeiou]|RPG|MMO)/i.test(n) ? "an {0} game".localize("genre phrase") : "a {0} game".localize("genre phrase")).format(n) : "a game like this".localize("genre phrase");
    }
    // "{0} games" is also a count key ("5 games"). A language without its own
    // genre phrase falls back to that count, so the English phrase is kept then.
    function genreGames(g) {
        var n = g && g.genre && g.genre.name;
        if (!n) return "games like this".localize("genre phrase");
        var t = "{0} games".localize("genre phrase");
        return (t === "{0} games".localize() ? "{0} games" : t).format(n);
    }
    // One sentence in the offer on how well the star suits the game.
    function starFitText(g) {
        var f = starFit(g);
        if (f >= 1) return " " + "Games with a story and characters suit him best, and {0} is one: his fans will come for it.".localize().format(g.title);
        if (f > 0) return " " + "He is at his best in games with a story and characters. In {0} he would bring about half of that: less hype, and a smaller lift in sales.".localize().format(aGenreGame(g));
        return " " + "Nobody buys {0} for a film star, though. He would bring a little hype and no extra sales.".localize().format(aGenreGame(g));
    }
    function starEligible(co) {
        var g = co.currentGame;
        if (!g || !g.flags) return null;
        if (g.gameSize !== "large" && g.gameSize !== "aaa") return null;
        if (g.flags.isExtensionPack || g.flags.contractId || g.flags.acStar) return null;
        var p = 1;
        try { p = GameManager.getCurrentGameProgress(); } catch (e) { return null; }
        return p < 0.5 ? g : null;
    }

    var starEvent = {
        id: ID.star,
        isRandom: true,
        maxTriggers: 1,
        trigger: function (co) {
            var f = flags(co);
            if (f.acStarOffered || yearOf(co) < STAR_YEAR || !starEligible(co)) return false;
            var wk = Math.floor(co.currentWeek);
            if (f.acStarRoll === wk) return false;
            f.acStarRoll = wk;
            return co.getRandom() < STAR_CHANCE;
        },
        getNotification: function (co) {
            var f = flags(co), g = co.currentGame, fee = starFee(co, g);
            f.acStarOffered = true;
            f.acStarOffer = { gid: g.id, fee: fee };
            return new Notification({
                sourceId: "allconsoles2026-star-wants-in",
                header: "A Star Wants In".localize(),
                text: "The agent of {0}, one of the biggest film stars in the world, has called. The star has played our games for years and wants a role in {1}: the voice, the face and the name on the box.\n\nThe agent has clearly read our sales figures and asks {2} cr. A star brings hype straight away, but players will still judge the game itself. A hit would pay the fee back many times over; a weak game would make the star the story.".localize().format(STAR_NAME, g.title, money(fee)) + starFitText(g),
                image: IMG + "star_offer.png",
                options: ["Sign the star ({0} cr.)".localize().format(money(fee)), "Not this time".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, f = flags(co), o = f.acStarOffer;
            f.acStarOffer = null;
            if (decision !== 0 || !o) return;
            var g = co.currentGame;
            // A sidebar decision can be answered after the game shipped.
            if (!g || g.id !== o.gid) return;
            co.adjustCash(-o.fee, STAR_NAME);
            if (!g.flags) g.flags = {};
            var hype = starHype(g);
            if (typeof g.hypePoints === "number") g.hypePoints += hype;
            g.flags.acStar = o.fee;
            g.flags.acStarHype = hype;
        }
    };

    function starRelease(co, g) {
        if (!g || !g.flags || !g.flags.acStar || g.flags.acStarDone) return null;
        g.flags.acStarDone = true;
        var s = scoreOf(g), text, fans = 0, fit = starFit(g);
        var pct = function (v) { return dec(Math.round(v * 1000) / 10); };
        if (s >= 8 && fit > 0) {
            if (typeof g.totalSalesCash === "number") g.totalSalesCash = Math.floor(g.totalSalesCash * (1 + 0.15 * fit));
            fans = fansBy(co, 0.02 * fit);
            text = "{0} is out, and {1}'s performance is the talk of the industry. Players who came for the star stayed for the game, and talk shows want our studio as much as the star.".localize().format(g.title, STAR_NAME) +
                (fit < 1 ? " " + "In {0} he drew fewer of his own fans than he would have in an action game or an RPG.".localize().format(aGenreGame(g)) : "") +
                "\n\n" + "+{0}% sales, +{1} fans".localize().format(pct(0.15 * fit), thou(fans));
        } else if (s >= 8) {
            text = "{0} is out, and the reviews are good, but players of {1} did not come for {2}. The talk shows wanted the star, not the game.\n\nNo extra sales from the star.".localize().format(g.title, genreGames(g), STAR_NAME);
        } else if (s >= 6 && fit > 0) {
            if (typeof g.totalSalesCash === "number") g.totalSalesCash = Math.floor(g.totalSalesCash * (1 + 0.05 * fit));
            text = "{0} gave {1} a welcome push, but the reviews were mixed. The star brought in some extra players, though not as many as we had hoped for the fee.\n\n+{2}% sales".localize().format(STAR_NAME, g.title, pct(0.05 * fit));
        } else if (s >= 6) {
            text = "The reviews of {0} were mixed, and {1} brought in no extra players: his fans do not buy {2}.\n\nNo extra sales from the star.".localize().format(g.title, STAR_NAME, genreGames(g));
        } else {
            fans = fansBy(co, -0.01);
            text = "Even {0} could not save {1}. The reviews talked more about the star's paycheck than about the game, and some of our own fans were not amused.\n\n-{2} fans".localize().format(STAR_NAME, g.title, thou(fans));
        }
        g.flags.acStarResult = s >= 8 ? "hit" : s >= 6 ? "fair" : "flop";
        var n = notice("The Star Turn".localize(), text, IMG + "star_result.png", "CompanyMilestones");
        co.notifications.push(n);
        return n;
    }

    // ── 2. A Hot Coffee Moment ──────────────────────────────────────────
    function coffeeQualifies(g) {
        if (!g || !g.flags || g.flags.portOf || g.flags.isExtensionPack) return false;
        if (g.targetAudience !== "mature") return false;
        return g.designPoints > 0 && g.technologyPoints >= COFFEE_RATIO * g.designPoints;
    }
    function coffeeRelease(co, g) {
        var f = flags(co);
        if (f.acCoffeeDone || f.acCoffee || co.currentWeek < week(COFFEE_DATE) || !coffeeQualifies(g)) return false;
        if (co.getRandom() >= ACM.luck.bad(COFFEE_CHANCE, co)) return false;
        f.acCoffee = { gid: g.id, at: Math.floor(co.currentWeek) + 3 + Math.floor(co.getRandom() * 4) };
        return true;
    }

    var coffeeEvent = {
        id: ID.coffee,
        isRandom: true,
        trigger: function (co) {
            var f = flags(co), c = f.acCoffee;
            if (!c || c.asked || co.currentWeek < c.at) return false;
            var g = gameById(co, c.gid);
            if (!g || g.soldOut) { f.acCoffee = null; return false; }
            return true;
        },
        getNotification: function (co) {
            var f = flags(co), c = f.acCoffee, g = gameById(co, c.gid), total = salesOf(g);
            c.asked = true;
            c.recall = Math.max(100000, round50k(ACM.luck.cost(0.08 * total, co)));
            c.legal = Math.max(50000, round50k(ACM.luck.cost(0.015 * total, co)));
            return new Notification({
                sourceId: "allconsoles2026-hot-coffee",
                header: "A Hot Coffee Moment".localize(),
                text: "Modders digging through the files of {0} have found an explicit scene that was cut during development but never removed from the code. The footage is everywhere. The ratings board has re-rated the game Adults Only, and the big retail chains are pulling it from their shelves.\n\nWe can recall every copy and ship a patched version, or stand by the game and fight the new rating.".localize().format(g.title),
                image: IMG + "hot_coffee.png",
                options: ["Recall and patch ({0} cr.)".localize().format(money(c.recall)), "Fight the rating ({0} cr.)".localize().format(money(c.legal))]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, f = flags(co), c = f.acCoffee;
            if (!c || c.answered) return;
            c.answered = true;
            var g = gameById(co, c.gid), title = g ? g.title : "";
            if (decision === 0) {
                co.adjustCash(-c.recall, "Recall: {0}".localize().format(title));
                cutRemaining(g, 0.10);
                var lost = fansBy(co, -0.01);
                f.acCoffeeDone = true;
                co.notifications.push(notice("A Hot Coffee Moment".localize(),
                    "The recall is done. A patched {0} is back on the shelves with its old rating, and the press has moved on, but the weeks without a game in stores cost us sales.\n\n-{1} cr., -10% of the remaining sales, -{2} fans".localize().format(title, money(c.recall), thou(lost)),
                    IMG + "hot_coffee.png"));
            } else {
                co.adjustCash(-c.legal, "Ratings appeal: {0}".localize().format(title));
                c.ruleAt = Math.floor(co.currentWeek) + 6;
            }
        }
    };

    var coffeeRulingEvent = {
        id: ID.coffeeRuling,
        isRandom: true,
        trigger: function (co) {
            var c = flags(co).acCoffee;
            return !!(c && c.ruleAt && !c.ruled && co.currentWeek >= c.ruleAt);
        },
        getNotification: function (co) {
            var f = flags(co), c = f.acCoffee, g = gameById(co, c.gid), title = g ? g.title : "";
            c.ruled = true;
            f.acCoffeeDone = true;
            var text;
            if (co.getRandom() < ACM.luck.win(0.5, co)) {
                c.won = true;
                var gained = fansBy(co, 0.01);
                text = "The ratings board has accepted our appeal: the scene could not be reached without third-party modding tools, so {0} keeps its Mature rating and returns to the stores. Players who followed the case have rallied behind the studio.\n\n+{1} fans".localize().format(title, thou(gained));
            } else {
                c.won = false;
                cutRemaining(g, 0.5);
                var lost = fansBy(co, -0.03);
                text = "The ratings board has rejected our appeal. {0} stays Adults Only, most big retailers will not stock it again, and the long fight kept the scandal in the news.\n\nHalf of the remaining sales lost, -{1} fans".localize().format(title, thou(lost));
            }
            return notice("Ratings Board Ruling".localize(), text, IMG + "hot_coffee_ruling.png", "CompanyMilestones");
        }
    };

    // ── 3. Loot Box Ban ─────────────────────────────────────────────────
    function lootGames(co) {
        var on = (typeof Sales !== "undefined" && Sales.getGamesToSell) ? Sales.getGamesToSell(co) : [];
        return on.filter(function (g) { return g && g.gameSize && g.gameSize !== "small"; });
    }

    // The titles of the games with loot boxes, best sellers first.
    function lootTitles(co, ids) {
        var gs = [];
        for (var i = 0; ids && i < ids.length; i++) { var g = gameById(co, ids[i]); if (g && g.title) gs.push(g); }
        gs.sort(function (a, b) { return salesOf(b) - salesOf(a); });
        return gs.map(function (g) { return g.title; });
    }
    // "A", "A and B", "A, B and 3 other games"; "" when none can be found.
    function lootNames(co, ids) {
        var t = lootTitles(co, ids);
        if (t.length > 2) return (t.length === 3 ? "{0}, {1} and 1 other game".localize() : "{0}, {1} and {2} other games".localize()).format(t[0], t[1], t.length - 2);
        return t.length === 2 ? "{0} and {1}".localize().format(t[0], t[1]) : (t[0] || "");
    }

    var lootEvent = {
        id: ID.loot,
        isRandom: true,
        trigger: function (co) {
            var f = flags(co);
            if (f.acLootDone || f.acLoot) return false;
            if (co.currentWeek < week(LOOT_DATE)) return false;
            // A save loaded long after the date never gets the old news.
            if (co.currentWeek > week(LOOT_LAST) || !lootGames(co).length) { f.acLootDone = true; return false; }
            return true;
        },
        getNotification: function (co) {
            var f = flags(co), games = lootGames(co), base = 0, ids = [];
            for (var i = 0; i < games.length; i++) { base += salesOf(games[i]); ids.push(games[i].id); }
            var o = f.acLoot = {
                ids: ids,
                refund: Math.max(100000, round50k(ACM.luck.cost(0.06 * base, co))),
                legal: Math.max(50000, round50k(ACM.luck.cost(0.01 * base, co))),
                fine: Math.max(100000, round50k(ACM.luck.cost(0.08 * base, co)))
            };
            var top = lootTitles(co, ids);
            var choice = games.length === 1
                ? "{0} sells loot boxes. We can remove them everywhere and refund the players who bought them, pull the games from both countries, or fight the ruling in court.".localize().format(games[0].title)
                : games.length === 2 && top.length === 2
                    ? "{0} and {1} sell loot boxes. We can remove them everywhere and refund the players who bought them, pull the games from both countries, or fight the ruling in court.".localize().format(top[0], top[1])
                    : top.length >= 2
                        ? "Our {0} games on sale, among them {1} and {2}, sell loot boxes. We can remove them everywhere and refund the players who bought them, pull the games from both countries, or fight the ruling in court.".localize().format(games.length, top[0], top[1])
                        : "Our {0} games on sale sell loot boxes. We can remove them everywhere and refund the players who bought them, pull the games from both countries, or fight the ruling in court.".localize().format(games.length);
            return new Notification({
                sourceId: "allconsoles2026-lootbox-ban",
                header: "Loot Box Ban".localize(),
                text: "Belgium's Gaming Commission has ruled that paid loot boxes are gambling, days after the Dutch Gaming Authority reached the same verdict. Games that keep selling them in Belgium risk fines of up to 800,000 euros, and their executives risk prison.".localize() + "\n\n" + choice,
                image: IMG + "lootbox_ban.png",
                options: [
                    "Refund and remove ({0} cr.)".localize().format(money(o.refund)),
                    "Pull our games from both countries".localize(),
                    "Fight it in court ({0} cr.)".localize().format(money(o.legal))
                ]
            });
        },
        complete: function (decision) {
            var co = GameManager.company, f = flags(co), o = f.acLoot;
            if (!o || o.answered) return;
            o.answered = true;
            o.choice = decision;
            if (decision === 0) {
                co.adjustCash(-o.refund, "Loot box refunds".localize());
                var gained = fansBy(co, 0.02);
                f.acLootDone = true;
                var gone = lootNames(co, o.ids);
                co.notifications.push(notice("Loot Box Ban".localize(),
                    gone
                        ? "The loot boxes are gone from {0}, and every player who bought one has been refunded. It hurt the accounts, but players and press have praised the studio for doing it before anyone forced us.\n\n-{1} cr., +{2} fans".localize().format(gone, money(o.refund), thou(gained))
                        : "The loot boxes are gone from our games and every player who bought one has been refunded. It hurt the accounts, but players and press have praised the studio for doing it before anyone forced us.\n\n-{0} cr., +{1} fans".localize().format(money(o.refund), thou(gained)),
                    IMG + "lootbox_ban.png"));
            } else if (decision === 1) {
                for (var i = 0; i < o.ids.length; i++) cutRemaining(gameById(co, o.ids[i]), 0.12);
                var lost = fansBy(co, -0.02);
                f.acLootDone = true;
                var pulled = lootNames(co, o.ids), one = lootTitles(co, o.ids).length === 1;
                co.notifications.push(notice("Loot Box Ban".localize(),
                    !pulled
                        ? "Our games are no longer sold in Belgium and the Netherlands. The loot boxes stay everywhere else, but players there are angry, and the story of a studio leaving rather than changing its games has spread.\n\n-12% of the remaining sales, -{0} fans".localize().format(thou(lost))
                        : (one ? "{0} is no longer sold in Belgium and the Netherlands. The loot boxes stay everywhere else, but players there are angry, and the story of a studio leaving rather than changing its games has spread.\n\n-12% of the remaining sales, -{1} fans".localize()
                               : "{0} are no longer sold in Belgium and the Netherlands. The loot boxes stay everywhere else, but players there are angry, and the story of a studio leaving rather than changing its games has spread.\n\n-12% of the remaining sales, -{1} fans".localize()).format(pulled, thou(lost)),
                    IMG + "lootbox_ban.png"));
            } else {
                co.adjustCash(-o.legal, "Loot box lawsuit".localize());
                o.ruleAt = Math.floor(co.currentWeek) + 8;
            }
        }
    };

    var lootRulingEvent = {
        id: ID.lootRuling,
        isRandom: true,
        trigger: function (co) {
            var o = flags(co).acLoot;
            return !!(o && o.ruleAt && !o.ruled && co.currentWeek >= o.ruleAt);
        },
        getNotification: function (co) {
            var f = flags(co), o = f.acLoot, text, cased = lootNames(co, o.ids);
            o.ruled = true;
            f.acLootDone = true;
            if (co.getRandom() < ACM.luck.win(0.35, co)) {
                o.won = true;
                text = cased
                    ? "The court in Brussels has sided with us: the loot boxes in {0} show what they contain before purchase in Belgium, so the judges do not count them as gambling. The case is over, and the legal fees were the only cost.".localize().format(cased)
                    : "The court in Brussels has sided with us: our loot boxes show what they contain before purchase in Belgium, so the judges do not count them as gambling. The case is over, and the legal fees were the only cost.".localize();
            } else {
                o.won = false;
                co.adjustCash(-o.fine, "Loot box fine".localize());
                var lost = fansBy(co, -0.02);
                text = cased
                    ? "The court in Brussels has upheld the ruling. We have to pay a heavy fine and remove the loot boxes from {0} anyway, and the case kept our name in the headlines for all the wrong reasons.\n\n-{1} cr., -{2} fans".localize().format(cased, money(o.fine), thou(lost))
                    : "The court in Brussels has upheld the ruling. We have to pay a heavy fine and remove the loot boxes anyway, and the case kept our name in the headlines for all the wrong reasons.\n\n-{0} cr., -{1} fans".localize().format(money(o.fine), thou(lost));
            }
            return notice("Court Ruling".localize(), text, IMG + "lootbox_ruling.png", "CompanyMilestones");
        }
    };

    [starEvent, coffeeEvent, coffeeRulingEvent, lootEvent, lootRulingEvent].forEach(function (e) { GDT.addEvent(e); });

    // ── 4. Media Enquiry only when there is news ────────────────────────
    // Vanilla's interview (DecisionNotifications.gameinterview) is not in
    // the random-event draw: it comes every time a game is 20-90 % done, the
    // studio has over 10,000 fans and 80 weeks have passed, so a studio got
    // one every 1.7 years and 98 % of players said yes (statistics
    // 2026-10-16). Here the press calls only when the game is news. Once
    // per game, when vanilla's conditions first hold, a roll decides:
    // 20 % base, +20 % for a large, AAA or MMO game, +20 % when the studio's
    // previous game scored 9 or more, +10 % for a sequel to a game that
    // scored 8 or more, at most 80 % (the bonuses reach 70 %). On the
    // statistics' games the average chance is 23 % per game in years 0-9
    // and 45 % from year 30, about 0.42 to 0.47 interviews a year instead of
    // 0.6 (before the 80-week gap, which still applies).
    var PRESS = { base: 0.2, big: 0.2, hit: 0.2, sequel: 0.1, cap: 0.8 };
    function pressChance(co, g) {
        var p = PRESS.base;
        if (g.gameSize === "large" || g.gameSize === "aaa" || (g.flags && g.flags.mmo)) p += PRESS.big;
        var log = co.gameLog || [], prev = log.length ? log[log.length - 1] : null;
        if (prev && scoreOf(prev) >= 9) p += PRESS.hit;
        if (g.sequelTo != null) {
            var orig = null;
            try { orig = co.getGameById(g.sequelTo); } catch (e) {}
            if (orig && scoreOf(orig) >= 8) p += PRESS.sequel;
        }
        return Math.min(PRESS.cap, p);
    }
    // Agreeing to the interview puts the game in the spotlight: in vanilla
    // 98 % agreed, since only the later "Hype game!" answer could cost
    // anything. A game that then scores below
    // INTERVIEW.bad loses INTERVIEW.cut of its sales and INTERVIEW.fans of
    // the studio's fans, below INTERVIEW.awful twice that. Declining stays
    // the safe choice. From year 5, 12-19 % of the statistics' games score
    // below 6, in years 0-4 26 %.
    var INTERVIEW = { bad: 6, awful: 4, cut: 0.10, fans: 0.01 };
    function installPress() {
        var D = window.DecisionNotifications, ev = D && D.gameinterview;
        if (!ev || !ev.trigger || ev.trigger._acPress) return;
        var orig = ev.trigger;
        ev.trigger = function (co) {
            if (!orig.apply(this, arguments)) return false;
            var g = co && co.currentGame;
            if (!g) return false;
            if (!g.flags) g.flags = {};
            if (typeof g.flags.acPress !== "boolean") g.flags.acPress = co.getRandom() < pressChance(co, g);
            return g.flags.acPress;
        };
        ev.trigger._acPress = true;
        if (typeof ev.complete === "function" && !ev.complete._acPress) {
            var origComplete = ev.complete;
            ev.complete = function (decision) {
                try {
                    var co = GameManager.company, g = co && co.currentGame;
                    if (decision === 0 && g) {
                        if (!g.flags) g.flags = {};
                        var src = co.flags && co.flags.interviewSource;
                        g.flags.acInterviewed = (src && src.name) || "the press".localize();
                    }
                } catch (e) {}
                return origComplete.apply(this, arguments);
            };
            ev.complete._acPress = true;
        }
    }
    function interviewRelease(co, g) {
        if (!g || !g.flags || !g.flags.acInterviewed || g.flags.acInterviewDone) return null;
        g.flags.acInterviewDone = true;
        var s = scoreOf(g);
        if (!(s < INTERVIEW.bad)) return null;
        var mult = s < INTERVIEW.awful ? 2 : 1;
        if (typeof g.totalSalesCash === "number" && isFinite(g.totalSalesCash)) g.totalSalesCash = Math.floor(g.totalSalesCash * (1 - INTERVIEW.cut * mult));
        var lost = fansBy(co, -INTERVIEW.fans * mult);
        var n = new Notification({
            header: "The Interview Aged Badly".localize(),
            text: (mult > 1
                ? "While {0} was in development, we gave an interview about it to {1}. Now that the game is out to poor reviews, that interview is quoted in every review and forum thread, next to the score.\n\n-{2}% sales, -{3} fans".localize()
                : "While {0} was in development, we gave an interview about it to {1}. Now that the game is out to lukewarm reviews, that interview is quoted in every review and forum thread, next to the score.\n\n-{2}% sales, -{3} fans".localize())
                .format(g.title, g.flags.acInterviewed, Math.round(INTERVIEW.cut * mult * 100), thou(lost)),
            image: IMG + "journalist.png",
            type: "CompanyMilestones"
        });
        n._acDescApplied = true;
        co.notifications.push(n);
        return n;
    }
    installPress();
    GDT.on(GDT.eventKeys.mod.allLoaded, installPress);

    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) {
        try {
            var co = e && e.company, g = e && e.game;
            if (!co || !g) return;
            starRelease(co, g);
            coffeeRelease(co, g);
            interviewRelease(co, g);
        } catch (err) {}
    });

    window.ACM = window.ACM || {};
    ACM.lateEvents = {
        ID: ID,
        events: { star: starEvent, coffee: coffeeEvent, coffeeRuling: coffeeRulingEvent, loot: lootEvent, lootRuling: lootRulingEvent },
        starFee: starFee, starEligible: starEligible, starRelease: starRelease,
        STAR_FIT: STAR_FIT, starFit: starFit, starHype: starHype, starFitText: starFitText,
        coffeeQualifies: coffeeQualifies, coffeeRelease: coffeeRelease,
        lootGames: lootGames, cutRemaining: cutRemaining,
        PRESS: PRESS, pressChance: pressChance,
        INTERVIEW: INTERVIEW, interviewRelease: interviewRelease
    };
})();
