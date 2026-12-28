// ******************************************************************************************
// FILE: finance.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// Money trouble and office offers. Vanilla can bankrupt a studio right after
// a good game came out: the mini-credit is offered only within 2 weeks of a
// release, and a loan repayment falls due whether or not a game still sells.
// The office offers did not state the rent that follows the move.
//
// 1. The bank's mini-credit while the latest game still sells. Vanilla
//    offers it (the debt plus two months of costs, paid back after 8 weeks
//    with a 25K fee, once per game) only when the latest game came out in
//    the last 2 weeks, inside the closure-local l() of
//    GameManager.checkGameOver. checkGameOver is wrapped: where vanilla
//    would call l(), a latest game released 2 to MINI_WEEKS weeks ago and
//    not sold out gets vanilla's own offer first. Declining it calls
//    checkGameOver again, which then runs vanilla's path (bank offer, then
//    bankruptcy) as before.
// 2. A loan repayment that would bankrupt the studio while a game still
//    sells becomes a bank decision. Vanilla queues each repayment ("Bailout
//    payback": the bank offer after a year, the mini-credits after 8 weeks
//    or a month after release) as a popup whose deduction is an action,
//    applied when the popup closes (General.notificationShown). Before the
//    popup is drawn (UI._showNotification) it is turned into a decision:
//    pay what the account holds above zero now and the rest in REST_WEEKS
//    weeks, or pay it all and go bankrupt. The rest is queued the same way,
//    so the rule applies again when it comes due. The loan's flag resets
//    (bailoutAmount, bailoutOffered) move to the rest, so no new bank offer
//    comes while money is still owed.
// 3. The office offers (moveToLevel2/3/4) state the monthly rent before and
//    after: 8K in the garage, 32K in the second and third office (the third
//    is a renovation), 64K in the last, 20 % less with solar power
//    (General.getMonthlyCosts).
// 4. A new studio pays 5K a month in the garage until Mom raises it to the
//    game's 8K, once a game is out and the cash first reaches a sum drawn
//    per save between 150K and 600K.
//
// The decision's sourceId has no registered source: vanilla works out the
// pressed button only for a notification with a sourceId, and the choice is
// read in a General.notificationShown wrapper from the data carried on the
// notification (acLoan), as in yearAwards.js and mpDeals.js.

(function () {
    "use strict";

    var MINI_WEEKS = 6;
    var REST_WEEKS = 12;
    var SOURCE = "allconsoles2026-loan-due";
    var BANK_IMAGE = "./images/notificationIcons/icon_notification_bancruptcy.png";

    function company() { return (window.GameManager && GameManager.company) || null; }
    function paybackLabel() { return "Bailout payback".localize("heading"); }
    function longNum(v) { return UI.getLongNumberString(v); }
    function shortNum(v) { return UI.getShortNumberString(v); }

    // Vanilla's limits in checkGameOver: bankrupt below -50K in the garage,
    // -200K in the second and third office, -2M in the last, after the first
    // warning has been shown at that level.
    function limitFor(co) {
        var l = co.currentLevel;
        return l === 1 ? -5E4 : l <= 3 ? -2E5 : -2E6;
    }
    function warned(co) {
        var l = co.currentLevel, f = co.flags || {};
        return (l === 1 ? f.lvl1BankruptWarning : l <= 3 ? f.lvl2BankruptWarning : f.lvl3BankruptWarning) !== undefined;
    }

    // ── 1. Mini-credit window ───────────────────────────────────────────
    function miniCandidate(co) {
        if (!co || !co.flags || co.flags.ghgnogfc) return null;
        if (window.GameFlags && GameFlags.GAME_OVER_DISABLED) return null;
        if (!(co.cash < limitFor(co)) || !warned(co)) return null;
        var log = co.gameLog || [], g = log.length ? log[log.length - 1] : null;
        if (!g || g.soldOut) return null;
        // Vanilla's own window (released in the last 2 weeks) stays vanilla's.
        if (!(g.releaseWeek <= co.currentWeek - 2 && g.releaseWeek > co.currentWeek - MINI_WEEKS)) return null;
        var mb = window.DecisionNotifications && DecisionNotifications.miniBailout;
        if (!mb || !mb.canUse(co)) return null;
        return g;
    }

    function installMini() {
        var orig = GameManager.checkGameOver;
        if (!orig || orig._acFinance) return;
        GameManager.checkGameOver = function () {
            try {
                var co = company();
                if (miniCandidate(co)) {
                    co.notifications.push(DecisionNotifications.miniBailout.getNotification(co));
                    GameManager.showPendingNotifications();
                    return;
                }
            } catch (e) {}
            return orig.apply(this, arguments);
        };
        GameManager.checkGameOver._acFinance = true;
    }

    // ── 2. Repayment that would bankrupt the studio ─────────────────────
    function owedBy(n) {
        var label = paybackLabel(), owed = 0;
        for (var i = 0; i < (n.actions || []).length; i++) {
            var a = n.actions[i];
            if (a && a.type === "adjustCash" && a.data && a.data.amount < 0 &&
                (a.data.label === label || a.data.label === "Bailout payback")) owed += -a.data.amount;
        }
        return owed;
    }

    // The most recent game still on the market.
    function sellingGame(co) {
        var best = null, log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (g && !g.soldOut && (!best || g.releaseWeek > best.releaseWeek)) best = g;
        }
        return best;
    }

    function prepareRepayment(n) {
        if (!n || n.acLoan || !n.actions || n.options) return;
        var co = company();
        if (!co) return;
        var owed = owedBy(n);
        if (!(owed > 0) || co.cash - owed >= limitFor(co)) return;
        var g = sellingGame(co);
        if (!g) return;
        var pay = Math.min(owed, Math.max(0, Math.floor(co.cash / 1E3) * 1E3)), rest = owed - pay;
        n.acLoan = { owed: owed, pay: pay, rest: rest, actions: n.actions, title: g.title };
        n.actions = [];
        n.header = "Bank".localize("heading");
        n.text = pay > 0
            ? "Your bank loan repayment of {0} is due. Paying it all now would bankrupt your company, but {1} is still selling. We can take {2} now and give you three months to pay the remaining {3}.".localize()
                .format(longNum(owed), g.title, longNum(pay), longNum(rest))
            : "Your bank loan repayment of {0} is due. Your account cannot cover any of it without bankrupting your company, but {1} is still selling. We can give you three months to pay.".localize()
                .format(longNum(owed), g.title);
        n.options = [
            pay > 0 ? "Pay {0} now".localize().format(shortNum(pay)) : "Pay in three months".localize(),
            "No (go bankrupt)".localize("decision action button")
        ];
        n.sourceId = SOURCE;
        n.image = BANK_IMAGE;
        n.type = NotificationType.AutoPopup;
        n._acDescApplied = true;
    }

    function onChoice(n, idx) {
        if (!n || !n.acLoan || n.acLoan.done || typeof idx !== "number") return;
        var co = company(), L = n.acLoan;
        if (!co) return;
        L.done = true;
        L.picked = idx;
        if (idx === 0) {
            if (L.pay > 0) co.adjustCash(-L.pay, paybackLabel());
            var r = new Notification("Bank".localize("heading"),
                "The amount of {0} has been deducted from your account.".localize().format(longNum(L.rest)),
                { previewImage: "./images/notificationIcons/icon_notification_new_money_penalty.png" });
            r.adjustCash(-L.rest, paybackLabel());
            for (var i = 0; i < L.actions.length; i++) {
                var a = L.actions[i];
                if (a && a.type === "setFlag" && a.data) r.setFlag(a.data.key, a.data.value);
            }
            r.weeksUntilFired = REST_WEEKS;
            r.type = NotificationType.AutoPopup;
            co.notifications.push(r);
        } else {
            n.actions = L.actions;
            n.applyActions(co);
            n.actions = [];
            GameManager.checkGameOver();
        }
    }

    function installRepayment() {
        var origShow = UI._showNotification;
        if (origShow && !origShow._acFinance) {
            UI._showNotification = function (n) {
                try { prepareRepayment(n); } catch (e) {}
                return origShow.apply(this, arguments);
            };
            UI._showNotification._acFinance = true;
        }
        var origShown = General.notificationShown;
        if (origShown && !origShown._acFinance) {
            General.notificationShown = function (n, idx) {
                var r = origShown.apply(this, arguments);
                try { onChoice(n, idx); } catch (e) {}
                return r;
            };
            General.notificationShown._acFinance = true;
        }
    }

    // ── 3. Rent in the office offers ────────────────────────────────────
    // Each lab adds LAB_RENT to the office rent, so money keeps mattering
    // late in the game, and the offer to open it says so. Only a lab opened
    // after this change pays (company.flags.acLabRent), since the player
    // agreed to that price; a
    // lab from an older save keeps its old terms. The lab rent is part of
    // the rent, so the solar panels take 20 % off it as well.
    var LAB_RENT = 2E4;
    function labsPaying(co) {
        var f = co && co.flags, r = f && f.acLabRent, n = 0;
        if (r && r.rnd && f.rndLabUnlocked) n++;
        if (r && r.hw && f.hwLabUnlocked) n++;
        return n;
    }
    function rentAt(level, labs) {
        var co = company();
        var base = level === 1 && momLow(co) ? MOM_RENT : GARAGE_RENT;
        var b = base * (level >= 4 ? 8 : level >= 2 ? 4 : 1) + LAB_RENT * (labs || 0);
        if (co && co.flags && co.flags.solarPowerInstalled) b *= 0.8;
        return b;
    }
    function rentLine(from, to, labsFrom, labsTo) {
        var a = rentAt(from, labsFrom), b = rentAt(to, labsTo);
        return a === b
            ? "Office rent stays at {0} a month.".localize().format(shortNum(a))
            : "Office rent goes from {0} to {1} a month.".localize().format(shortNum(a), shortNum(b));
    }

    // mod.allLoaded can fire more than once, and another mod may wrap a
    // function in between, so the marker on the outer function misses and a
    // second wrapper of this file ends up inside the first. Only the
    // outermost one adds the rent.
    var _depth = {};
    function outermost(key, fn) {
        var first = !_depth[key];
        _depth[key] = (_depth[key] || 0) + 1;
        try { return fn(first); }
        finally { _depth[key]--; }
    }

    function installRent() {
        var D = window.DecisionNotifications;
        if (!D) return;
        [["moveToLevel2", 1, 2], ["moveToLevel3", 2, 3], ["moveToLevel4", 3, 4]].forEach(function (m) {
            var d = D[m[0]];
            if (!d || !d.getNotification || d.getNotification._acRent) return;
            var orig = d.getNotification;
            d.getNotification = function () {
                var self = this, args = arguments;
                return outermost("rent:" + m[0], function (first) {
                    var n = orig.apply(self, args);
                    try { if (first && n && typeof n.text === "string") n.text += "\n\n" + rentLine(m[1], m[2]); } catch (e) {}
                    return n;
                });
            };
            d.getNotification._acRent = true;
        });
        // Vanilla's key for the R&D offer is "unlockrnDLab" (lower-case r).
        [["unlockrnDLab", "rnd", "rndLabUnlocked"], ["unlockHwLab", "hw", "hwLabUnlocked"]].forEach(function (m) {
            var d = D[m[0]];
            if (!d || !d.getNotification || d.getNotification._acRent) return;
            var origGet = d.getNotification, origDone = d.complete;
            d.getNotification = function (co) {
                var self = this, args = arguments;
                return outermost("rent:" + m[0], function (first) {
                    var n = origGet.apply(self, args);
                    try {
                        var paying = labsPaying(co);
                        if (first && n && typeof n.text === "string") n.text += "\n\n" + rentLine(4, 4, paying, paying + 1);
                    } catch (e) {}
                    return n;
                });
            };
            d.getNotification._acRent = true;
            if (typeof origDone === "function") {
                d.complete = function () {
                    var r = origDone.apply(this, arguments);
                    try {
                        var co = company(), f = co && co.flags;
                        if (f && f[m[2]]) {
                            if (!f.acLabRent) f.acLabRent = {};
                            f.acLabRent[m[1]] = true;
                        }
                    } catch (e) {}
                    return r;
                };
            }
        });
        if (General.getMonthlyCosts && !General.getMonthlyCosts._acLabRent) {
            var origCosts = General.getMonthlyCosts;
            General.getMonthlyCosts = function (co) {
                var self = this, args = arguments;
                return outermost("costs", function (first) {
                    var v = origCosts.apply(self, args);
                    if (!first) return v;
                    try {
                        var solar = co.flags.solarPowerInstalled ? 0.8 : 1;
                        var n = labsPaying(co);
                        if (n && typeof v === "number") v += LAB_RENT * n * solar;
                        if (momLow(co) && typeof v === "number") v -= (GARAGE_RENT - MOM_RENT) * solar;
                    } catch (e) {}
                    return v;
                });
            };
            General.getMonthlyCosts._acLabRent = true;
        }
    }

    // ── 4. Garage rent and Mom ──────────────────────────────────────────
    // A new studio pays MOM_RENT a month in the garage instead of the game's
    // GARAGE_RENT. Mom raises it to the game's rent once the studio has
    // released a game and its cash first reaches a sum drawn per save
    // between MOM_MIN and MOM_MAX, below the 1M of the first office offer,
    // so she comes later to a studio that is doing worse. Saves from before
    // have no acMomRent flag and keep the game's rent.
    var GARAGE_RENT = 8E3, MOM_RENT = 5E3, MOM_MIN = 15E4, MOM_MAX = 6E5;
    var MOM_EVENT = "allconsoles2026-mom-rent";
    function momLow(co) { return !!(co && co.currentLevel === 1 && co.flags && co.flags.acMomRent === "low"); }
    function drawMomAt(co) {
        var r = co && typeof co.getRandom === "function" ? co.getRandom() : Math.random();
        return Math.round((MOM_MIN + r * (MOM_MAX - MOM_MIN)) / 1E4) * 1E4;
    }
    function momDue(co) {
        if (!momLow(co) || !co.gameLog || !co.gameLog.length) return false;
        if (typeof co.flags.acMomAt !== "number") co.flags.acMomAt = drawMomAt(co);
        return co.cash >= co.flags.acMomAt;
    }
    function momNotice(co) {
        co.flags.acMomRent = "full";
        var solar = co.flags.solarPowerInstalled ? 0.8 : 1;
        var g = co.gameLog[co.gameLog.length - 1];
        var text = ("Sweetheart, I cut a review of {0} out of the paper and stuck it on the fridge.\n\n" +
            "Now that the money is coming in, it's time you paid a proper rent for the garage: {2} a month instead of {1}. " +
            "That covers the power for all those computers and the snacks that keep disappearing from the kitchen.\n\n" +
            "Love, Mom\n\nP.S. Call your grandmother.").localize()
            .format(g ? g.title : "", shortNum(MOM_RENT * solar), shortNum(GARAGE_RENT * solar));
        var n = new Notification({
            sourceId: MOM_EVENT,
            header: "A Word from Mom",
            text: text,
            buttonText: "Yes, Mom."
        });
        // A game title may name a platform; the release/retire matcher in
        // code_after.js must not replace the text.
        n._acDescApplied = true;
        return n;
    }
    function installMom() {
        GDT.addEvent({
            id: MOM_EVENT,
            maxTriggers: 1,
            trigger: function (co) { try { return momDue(co); } catch (e) { return false; } },
            getNotification: function (co) { return momNotice(co); }
        });
        GDT.on(GDT.eventKeys.saves.newGame, function () {
            var co = company();
            if (!co) return;
            if (!co.flags) co.flags = {};
            co.flags.acMomRent = "low";
            co.flags.acMomAt = drawMomAt(co);
        });
    }

    function installAll() {
        try { installMini(); } catch (e) {}
        try { installRepayment(); } catch (e) {}
        try { installRent(); } catch (e) {}
    }

    installMom();

    // At mod.allLoaded the wrappers sit outside the mod's other patches of
    // the same functions.
    GDT.on(GDT.eventKeys.mod.allLoaded, installAll);

    window.ACM = window.ACM || {};
    ACM.finance = {
        MINI_WEEKS: MINI_WEEKS, REST_WEEKS: REST_WEEKS, SOURCE: SOURCE,
        limitFor: limitFor, miniCandidate: miniCandidate, prepareRepayment: prepareRepayment,
        sellingGame: sellingGame, rentLine: rentLine,
        LAB_RENT: LAB_RENT, labsPaying: labsPaying,
        GARAGE_RENT: GARAGE_RENT, MOM_RENT: MOM_RENT, MOM_MIN: MOM_MIN, MOM_MAX: MOM_MAX, MOM_EVENT: MOM_EVENT,
        momLow: momLow, momDue: momDue, momNotice: momNotice, drawMomAt: drawMomAt
    };
})();
