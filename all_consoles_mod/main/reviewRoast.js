// ******************************************************************************************
// FILE: reviewRoast.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// Review roast: an easter egg for the rare review where one outlet scores a
// game at least ROAST_GAP below every one of the other three. Vanilla's
// Reviews.getReviews moves each reviewer at most one step from the game's
// floored score (two steps, with 5% chance per reviewer, for games on 5 or
// 6), so a gap of 3 only happens on 5 and 6 games, about once in 1,500 of
// them. After the reviews a decision asks whether the studio answers in
// public under a nickname for the outlet ("Uninformed Gamer"):
//   roast:     ROAST_WIN 60% +1% fans; otherwise -1% fans and the outlet's
//              next review of the studio is one step lower;
//   high road: nothing.
// Roasting at all unlocks the hidden achievement "Fighting Words".
//
// State in company.flags (all persisted with the save):
//   acRoast      - {outlet, low, others, title} waiting for the decision
//   acRoastGrudge - outlet name whose next review is one step lower
//   acRoasted    - true once the studio has roasted an outlet

(function () {
    "use strict";

    var ID = "allconsoles2026-review-roast";
    var ROAST_GAP = 3;
    var ROAST_WIN = 0.6;
    var FAN_SHARE = 0.01;
    var NICKNAMES = {
        "Star Games": "Fallen Star Games",
        "Informed Gamer": "Uninformed Gamer",
        "Game Hero": "Game Zero",
        "All Games": "No Games"
    };

    function nickname(outlet) {
        return NICKNAMES[outlet] || "So-Called " + outlet;
    }

    function image() {
        return allconsoles2026_modPath + "/images/notifications/journalist.png";
    }

    function rnd(co) {
        try { if (co && typeof co.getRandom === "function") return co.getRandom(); } catch (e) {}
        return Math.random();
    }

    function fanStep(co) {
        return Math.max(1, Math.round((co.fans || 0) * FAN_SHARE));
    }

    function fansText(n) {
        return n === 1 ? "1 fan" : UI.getShortNumberString(n) + " fans";
    }

    // The outlet whose score is at least ROAST_GAP below each other
    // reviewer, or null.
    function outlier(reviews) {
        if (!reviews || reviews.length !== 4) return null;
        var low = null;
        for (var i = 0; i < reviews.length; i++) {
            var r = reviews[i];
            if (!r || typeof r.score !== "number") return null;
            if (!low || r.score < low.score) low = r;
        }
        var others = [];
        for (var j = 0; j < reviews.length; j++) {
            if (reviews[j] === low) continue;
            if (reviews[j].score - low.score < ROAST_GAP) return null;
            others.push(reviews[j].score);
        }
        return { outlet: String(low.reviewerName || ""), low: low.score, others: others };
    }

    // An outlet holding a grudge scores the studio's next game one step
    // lower and says why.
    function applyGrudge(co, reviews) {
        var name = co.flags.acRoastGrudge;
        if (!name || !reviews) return false;
        for (var i = 0; i < reviews.length; i++) {
            var r = reviews[i];
            if (!r || r.reviewerName !== name) continue;
            if (typeof r.score === "number" && r.score > 1) r.score = r.score - 1;
            r.message = "We stand by our last review.".localize();
            delete co.flags.acRoastGrudge;
            return true;
        }
        return false;
    }

    function onReview(e) {
        var co = GameManager.company, game = e && e.game;
        if (!co || !game || !e.reviews) return;
        if (!co.flags) co.flags = {};
        if (applyGrudge(co, e.reviews)) return;
        if (co.flags.acRoast) return;
        var hit = outlier(e.reviews);
        if (!hit || !hit.outlet) return;
        hit.title = String(game.title || "");
        co.flags.acRoast = hit;
    }

    GDT.on(GDT.eventKeys.gameplay.afterGameReview, function (e) {
        try { onReview(e); } catch (err) {}
    });

    GDT.addEvent({
        id: ID,
        isRandom: false,
        trigger: function (company) {
            var r = company && company.flags && company.flags.acRoast;
            return !!(r && !r.asked);
        },
        getNotification: function (company) {
            var r = company.flags.acRoast;
            r.asked = true;
            var o = r.others.slice().sort(function (x, y) { return y - x; });
            var game = r.title ? r.title : "your latest game".localize();
            return new Notification({
                sourceId: ID,
                header: r.outlet,
                text: (r.low === 8
                    ? "{0} gave {1} an {2} out of 10. The other three reviewers gave it {3}, {4} and {5}. Players are already picking the review apart on the forums, and a post from the studio would spread fast. Someone on the team suggests calling them \"{6}\".".localize()
                    : "{0} gave {1} a {2} out of 10. The other three reviewers gave it {3}, {4} and {5}. Players are already picking the review apart on the forums, and a post from the studio would spread fast. Someone on the team suggests calling them \"{6}\".".localize())
                    .format(r.outlet, game, r.low, o[0], o[1], o[2], nickname(r.outlet)),
                image: image(),
                options: ["Roast them: \"{0}\"".localize().format(nickname(r.outlet)), "Take the high road".localize()]
            });
        },
        complete: function (decision) {
            var co = GameManager.company;
            if (!co) return;
            if (!co.flags) co.flags = {};
            var r = co.flags.acRoast;
            delete co.flags.acRoast;
            if (!r || decision !== 0) return;
            co.flags.acRoasted = true;
            var nick = nickname(r.outlet), n = fanStep(co), note;
            if (rnd(co) < ACM.luck.win(ROAST_WIN, co)) {
                co.adjustFans(n);
                note = new Notification({
                    header: nick,
                    text: (n === 1
                        ? "The studio's post calling them \"{0}\" spread across the forums within hours. Players took the studio's side, the nickname stuck, and 1 new fan followed the studio.".localize()
                        : "The studio's post calling them \"{0}\" spread across the forums within hours. Players took the studio's side, the nickname stuck, and {1} new fans followed the studio.".localize())
                        .format(nick, UI.getShortNumberString(n)),
                    image: image()
                });
            } else {
                co.adjustFans(-n);
                co.flags.acRoastGrudge = r.outlet;
                note = new Notification({
                    header: r.outlet,
                    text: (n === 1
                        ? "{0} answered with an editorial about studios that cannot take criticism, and it spread further than the studio's post. 1 fan unfollowed the studio, and {0} will remember this in its next review.".localize()
                        : "{0} answered with an editorial about studios that cannot take criticism, and it spread further than the studio's post. {1} fans unfollowed the studio, and {0} will remember this in its next review.".localize())
                        .format(r.outlet, UI.getShortNumberString(n)),
                    image: image()
                });
            }
            note.type = NotificationType.Events;
            co.notifications.push(note);
        }
    });

    if (window.ACM) {
        ACM.reviewRoast = {
            ID: ID, ROAST_GAP: ROAST_GAP, ROAST_WIN: ROAST_WIN, NICKNAMES: NICKNAMES,
            nickname: nickname, outlier: outlier, onReview: onReview, applyGrudge: applyGrudge
        };
    }
})();
