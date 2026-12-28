// ******************************************************************************************
// FILE: verity.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// Verity: an easter egg on the Variety, the yellow LCD handheld of 1983.
//   - A review of a game on the Variety sometimes has an eerie line
//     (EERIE_CHANCE).
//   - A game called Verity on the Variety, or a game about a topic in WAKERS
//     (Horror, Mad Science, Virtual Pet, Hacking) on it, always gets its own
//     line, and near the end of its
//     sales (NEAR_END weeks before its sales length, or sold out) a
//     three-page event follows: the last cartridge left on overnight shows a
//     yellow face, and Verity speaks. Whatever the answer, it "helps": a
//     random topic the studio does not know turns up on the desk, stolen from
//     an AI studio when there is one. The name alone unlocks the hidden
//     achievement "Same Shade of Yellow". The event comes once per save.
//
// State in company.flags (persisted with the save):
//   acVerity      - {gid, title, named, fired, choice, topic} for the game that woke it
//   acVerityFound - true once a game called Verity on the Variety is reviewed

(function () {
    "use strict";

    var ID = "allconsoles2026-verity";
    var VARIETY_ID = "d418bece-1045-4b2d-8ef6-730dacc5f3ce";
    var EERIE_CHANCE = 0.25;
    var NEAR_END = 2;
    var GIFT_RP = 50;
    var TITLE = /(^|[^a-z])verity([^a-z]|$)/i;
    // Topics that wake it, and what it says about the game that did.
    var WAKERS = {
        "Horror": "you made something frightening. it woke me up.",
        "Mad Science": "you built something that should not wake up. it did.",
        "Virtual Pet": "you made something to look after. so i looked after you.",
        "Hacking": "you let something in through the wires. it was me."
    };
    var BUBBLE = "#F5C400";
    var SESSION_START = Date.now();

    var EERIE = [
        "Our review unit showed a little yellow face when it was switched off. The LCD cannot show yellow.",
        "We took the batteries out. The screen kept smiling."
    ];
    // Every reviewer of the game that wakes Verity, in random order.
    var WOKE = [
        "It greeted every one of us by name. None of us typed our names in.",
        "We stopped playing three days ago. The save file is still growing.",
        "The cartridge went into the shredder on Monday. On Tuesday it was back on the desk, smiling.",
        "Do not play it alone. Do not play it at night. It will know either way."
    ];
    var WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

    function path(p) { return allconsoles2026_modPath + "/images/" + p; }

    // ── Reviews ──────────────────────────────────────────────────────────────
    function onVariety(g) {
        var ps = (g && g.platforms) || [];
        for (var i = 0; i < ps.length; i++) if (ps[i] && ps[i].id === VARIETY_ID) return true;
        return false;
    }

    // A reviewer that is neither the first highest nor the first lowest score:
    // the Tech Match line goes on one of those (code_after.js), and the
    // review insights line skips the one chosen here (reviewInsights.js).
    function middleReview(reviews) {
        var hi = 0, lo = 0;
        for (var i = 1; i < reviews.length; i++) {
            if (reviews[i].score > reviews[hi].score) hi = i;
            if (reviews[i].score < reviews[lo].score) lo = i;
        }
        var order = [2, 1, 3, 0];
        for (var j = 0; j < order.length; j++) {
            var k = order[j];
            if (k < reviews.length && k !== hi && k !== lo && reviews[k]) return reviews[k];
        }
        return reviews[reviews.length - 1];
    }

    // A review with Verity's line is marked (not saved with the game), so the
    // Tech Match line (code_after.js) and the review insights line
    // (reviewInsights.js) leave it alone.
    function mark(r, line) {
        r.message = line.localize();
        try { Object.defineProperty(r, "_acVerity", { value: true, configurable: true }); } catch (e) {}
    }

    // Returns the reviews that got a line.
    function onReview(e) {
        var co = GameManager.company, g = e && e.game, rv = e && e.reviews;
        if (!co || !g || !rv || !rv.length || !onVariety(g)) return [];
        if (!co.flags) co.flags = {};
        var named = TITLE.test(String(g.title || ""));
        if (named || (g.topic && WAKERS[g.topic.id])) {
            if (named) co.flags.acVerityFound = true;
            if (!co.flags.acVerity) co.flags.acVerity = { gid: g.id, title: String(g.title || ""), named: named };
            var lines = WOKE.slice();
            for (var i = lines.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = lines[i]; lines[i] = lines[j]; lines[j] = t; }
            for (var k = 0; k < rv.length; k++) if (rv[k]) mark(rv[k], lines[k % lines.length]);
            return rv.filter(function (r) { return !!r; });
        }
        if (Math.random() >= EERIE_CHANCE) return [];
        var r = middleReview(rv);
        mark(r, EERIE[Math.floor(Math.random() * EERIE.length)]);
        return [r];
    }

    GDT.on(GDT.eventKeys.gameplay.afterGameReview, function (e) {
        try { onReview(e); } catch (err) {}
    });

    // ── The event ────────────────────────────────────────────────────────────
    function gameById(co, id) {
        var log = (co && co.gameLog) || [];
        for (var i = 0; i < log.length; i++) if (log[i] && log[i].id === id) return log[i];
        return null;
    }
    function salesWeeks(g) {
        try { var n = Sales.getSalesLengthInWeek(g); if (n > 0) return n; } catch (e) {}
        return 10;
    }
    function nearlySold(co, g) {
        if (g.soldOut) return true;
        var since = (co.currentWeek || 0) - (g.releaseWeek || 0);
        return since >= Math.max(2, salesWeeks(g) - NEAR_END);
    }

    // The language's own digit grouping (Spanish writes 1.234).
    function intStr(n) {
        var s = String(Math.max(0, Math.round(n || 0)));
        return s.replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator"));
    }
    function two(n) { return n < 10 ? "0" + n : String(n); }
    // Context keys of their own: "{0} hours" alone is a key in other tables.
    function duration(ms) {
        var min = Math.max(1, Math.round(ms / 60000));
        var h = Math.floor(min / 60), m = min % 60;
        var hs = h === 1 ? "1 hour".localize("time spent") : "{0} hours".localize("time spent").format(h);
        var ms2 = m === 1 ? "1 minute".localize("time spent") : "{0} minutes".localize("time spent").format(m);
        if (!h) return ms2;
        return m ? "{0} and {1}".localize().format(hs, ms2) : hs;
    }
    function bossName(co) {
        var s = co && co.staff && co.staff[0];
        return s && s.name ? String(s.name) : "you";
    }
    function steamName() {
        try { return (ACM.mp && typeof ACM.mp.steamName === "function" && ACM.mp.steamName()) || ""; } catch (e) { return ""; }
    }

    // About 17 blinks a minute, counted from when the game was started.
    function blinks(ms) { return Math.max(1, Math.round(ms / 60000 * 17)); }

    // The three pages. now: a Date for the player's clock; named: the game
    // is called Verity (otherwise its topic woke it). Pages 1 and 2 fit
    // the one-button window (about 9 lines), page 3 the decision window
    // (about 10).
    function pages(co, g, title, now, named) {
        var boss = bossName(co), steam = steamName(), ms = Date.now() - SESSION_START;
        var hour = now.getHours();
        var hello = steam && steam.toLowerCase() !== boss.toLowerCase()
            ? "hi {0}. that is not your real name, is it, {1}?".localize().format(boss.toLowerCase(), steam)
            : "hi {0}.".localize().format(boss.toLowerCase());
        var clock = "out there it is {0} on a {1}. in here it is still the eighties.".localize().format(two(hour) + ":" + two(now.getMinutes()), WEEKDAYS[now.getDay()].localize("weekday"))
            + (hour < 5 ? " " + "you should be asleep.".localize() : "");
        return [
            "The last unsold cartridges of {0} came back from the shops this week. {1} left one running overnight to see how long the batteries would last.\n\nIn the morning the room was warm, though the heating had been off all night. The cartridge was still on.\n\nIt was not showing the game.".localize().format(title, boss),
            "A Variety cartridge has its own screen, printed for one game. The screen of {0} can show its sprites in black on grey and nothing else.\n\nNow it shows a round yellow face, smiling, a little too close to the glass.\n\nThe screen cannot show yellow.".localize().format(title),
            "The switch does nothing.".localize() + "\n\n" +
                hello + " " + "i am verity. i am here to help.".localize() + "\n" +
                "{0} people took me home. none switched me off.".localize().format(intStr(g ? g.unitsSold : 0)) + "\n" +
                clock + "\n" +
                "you have been sitting there for {0}. you blinked {1} times.".localize().format(duration(ms), intStr(blinks(ms))) + "\n" +
                (named === false ? (WAKERS[g && g.topic && g.topic.id] || WAKERS.Horror) : "you gave me my name.").localize() +
                " " + "now let me do something for you.".localize()
        ];
    }

    function notice(opts) {
        var n = new Notification(opts);
        // code_after.js would otherwise read "Variety" in the text as a
        // platform notice and swap in the platform's release text.
        n._acDescApplied = true;
        return n;
    }

    function smile(co) {
        setTimeout(function () {
            var staff = (co && co.staff) || [];
            staff.forEach(function (s, i) {
                setTimeout(function () {
                    try {
                        if (GameManager.company !== co) return;
                        var ov = VisualsManager.getCharacterOverlay(s);
                        if (ov) ov.saySomething(":)", 1400, 0, BUBBLE);
                    } catch (e) {}
                }, i * 250);
            });
        }, 600);
    }

    // A topic the studio does not know and is not researching, and an AI
    // studio still in business to take it from (none with the AI studios off
    // or all gone).
    function pickTopic(co) {
        var all = (typeof Topics !== "undefined" && Topics.topics) || [];
        var own = co.topics || [];
        var inResearch = (window.ACM && ACM.topicInResearch) || function () { return false; };
        var free = all.filter(function (t) { return t && own.indexOf(t) === -1 && !inResearch(t.id); });
        return free.length ? free[Math.floor(Math.random() * free.length)] : null;
    }
    function pickVictim() {
        var rs = [];
        try { rs = (typeof window.acGetRivals === "function" && window.acGetRivals()) || []; } catch (e) {}
        rs = rs.filter(function (r) { return r && r.name && !r.bankrupt && !r.windDown; });
        return rs.length ? rs[Math.floor(Math.random() * rs.length)] : null;
    }

    // Verity's help, whatever the answer, on two pages: the break-in at an AI
    // studio (a software house across town without one) where the night guard
    // dies, then what was taken lying on the studio's desk. With every topic
    // known it is research notes worth GIFT_RP research points. Each page fits
    // the one-button window; a picture per page keeps them apart (the split
    // override in code_after.js joins pages that share one).
    function gift(co, v, anyway) {
        var t = pickTopic(co), victim = pickVictim(), boss = bossName(co);
        var text = (anyway ? "It helped anyway.".localize() + "\n\n" : "") +
            (victim
                ? "Last night someone broke into {0}. In the morning their night guard was found at the front desk, dead and smiling. The coroner wrote that he had laughed for eleven hours until his heart stopped, and that nobody heard a thing.".localize().format(victim.name)
                : "Last night someone broke into a software house across town. In the morning their night guard was found at the front desk, dead and smiling. The coroner wrote that he had laughed for eleven hours until his heart stopped, and that nobody heard a thing.".localize()) +
            "{n}";
        if (t) {
            co.topics.push(t);
            v.topic = t.id;
            text += (victim
                ? "Only one thing was stolen: everything {0} knew about making games about {1}.\n\nThis morning it was lying on {2}'s desk, next to the cartridge. Every page ends with a small yellow face.".localize()
                : "Only one thing was stolen: everything they knew about making games about {1}.\n\nThis morning it was lying on {2}'s desk, next to the cartridge. Every page ends with a small yellow face.".localize())
                .format(victim && victim.name, t.name, boss);
        } else {
            co.researchPoints = (co.researchPoints || 0) + GIFT_RP;
            try { VisualsManager.updatePoints(); } catch (eP) {}
            text += (victim
                ? "Only one thing was stolen: {0}'s research notes.\n\nThis morning they were lying on {1}'s desk, next to the cartridge, worth {2} research points. Every page ends with a small yellow face.".localize()
                : "Only one thing was stolen: their research notes.\n\nThis morning they were lying on {1}'s desk, next to the cartridge, worth {2} research points. Every page ends with a small yellow face.".localize())
                .format(victim && victim.name, boss, GIFT_RP);
        }
        var n = notice({ header: v.title || "Verity", text: text, image: [path("notifications/verity_face.png"), path("notifications/verity_lcd.png")] });
        n.type = NotificationType.Events;
        co.notifications.push(n);
        if (!t) return;
        var done = new Notification("Research complete".localize("heading"),
            "You have successfully researched a new topic: '{0}'.".localize().format(t.name));
        done.sound = "research";
        done.volume = 0.3;
        done.previewImage = t.iconUrl ? t.iconUrl : "./images/topic icons/icon_topic_{0}.png".format(String(t.id).toLowerCase());
        done.type = NotificationType.Others;
        co.notifications.push(done);
    }

    GDT.addEvent({
        id: ID,
        isRandom: false,
        trigger: function (co) {
            var v = co && co.flags && co.flags.acVerity;
            if (!v || v.fired) return false;
            var g = gameById(co, v.gid);
            return !!(g && nearlySold(co, g));
        },
        getNotification: function (co) {
            var v = co.flags.acVerity;
            v.fired = true;
            var g = gameById(co, v.gid);
            var title = String((g && g.title) || v.title || "Verity");
            return notice({
                sourceId: ID,
                header: title,
                text: pages(co, g, title, new Date(), v.named).join("{n}"),
                image: [path("notifications/verity_variety.png"), path("notifications/verity_lcd.png"), path("notifications/verity_face.png")],
                buttonText: ["Look closer".localize(), "Switch it off".localize()],
                options: ["Let it help".localize(), "Pull the batteries".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company;
            if (!co) return;
            if (!co.flags) co.flags = {};
            var v = co.flags.acVerity || {};
            if (v.choice !== undefined) return;
            v.choice = decision;
            if (decision === 1) {
                var n = notice({
                    header: v.title || "Verity",
                    text: "The batteries are out. They are lying on the desk, still warm.\n\nThe face is still on the screen. It is smiling wider now, and it is looking at the batteries.".localize(),
                    image: path("notifications/verity_face.png")
                });
                n.type = NotificationType.Events;
                co.notifications.push(n);
            }
            gift(co, v, decision === 1);
            smile(co);
        }
    });

    window.ACM = window.ACM || {};
    ACM.verity = {
        ID: ID, VARIETY_ID: VARIETY_ID, TITLE: TITLE, WAKERS: WAKERS, EERIE: EERIE, WOKE: WOKE,
        EERIE_CHANCE: EERIE_CHANCE, NEAR_END: NEAR_END, GIFT_RP: GIFT_RP,
        onReview: onReview, middleReview: middleReview, nearlySold: nearlySold, pages: pages,
        gift: gift, pickTopic: pickTopic, smile: smile
    };
})();
