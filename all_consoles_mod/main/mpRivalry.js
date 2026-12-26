// ******************************************************************************************
// FILE: mpRivalry.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// Bets and press quotes between the studios of a multiplayer room.
//
// Bets: "Place a Bet" on a studio's game card (rivals.js showPeerHistory) and
// on its row in the Multiplayer window opens a dialog. Both studios stake the
// same amount on the next new game each of them releases; the better review
// score, or the better seller, takes the pot.
//
// Press quotes: when a studio's game beats another studio's, a reporter asks
// it for a quote. The other studio gets the quote as a decision and can answer
// back, take it well or offer a bet. Quotes travel as numbers in the lists
// below, so every player reads them in their own language.
//
// Money moves only in each studio's own game, from ledgers in the snapshots
// (multiplayer.js addPart), like mpDeals.js: neither side has to be online at
// the same time, and the relay knows nothing about any of it.
//
// company.flags.acMpBets: { id: rec }. rec = { to, nm (the other studio), by
// (who offered it), k ("score" | "sales"), m (stake), st, len (own games
// released when it began), sw (absolute week it began), res, out }.
// st: "asked" (their offer, unanswered), "open" (own offer, unanswered), "on",
// "done", "void" (stakes returned), "no" (turned down).
// company.flags.acMpPress: { last, inAt, seen, done, out, rep, used, bet }.
// ******************************************************************************************

(function () {
    var BET_SOURCE = "allconsoles2026-mp-bet";
    var PRESS_SOURCE = "allconsoles2026-mp-press";
    var REPLY_SOURCE = "allconsoles2026-mp-press-reply";
    var YEAR = 48;
    // Stakes offered: shares of the poorer studio's cash, rounded down to
    // 1, 2 or 5 times a power of ten.
    var STAKES = [0.03, 0.1, 0.25], STAKE_MIN = 5000;
    // A studio with no new game out this long after the bet began loses it. If
    // the other studio is offline and has not reported for another year, the
    // bet is off.
    var BET_WEEKS = 2 * YEAR, GIVE_UP_WEEKS = 3 * YEAR;
    var KEEP_DONE = 6;
    var BET_ID = /^\w+-b\w+$/;
    // Press: the winning game scores at least this, by at least this margin,
    // against a game the other studio released within a year of it.
    var PRESS_MIN = 7, PRESS_MARGIN = 0.5, PRESS_NEAR = YEAR, PRESS_AGE = 4;
    var H2H_NEAR = 4;
    // Weeks between two requests for a quote; a head-to-head win may come
    // sooner. A studio is asked to answer at most every REPLY_GAP weeks.
    var PRESS_GAP = 40, PRESS_GAP_H2H = 12, REPLY_GAP = 12, PRESS_OLD = 2 * YEAR, PRESS_KEEP = 6;

    // Only ever append to these lists: the snapshots carry the positions.
    var QUIPS = [
        "Did they playtest it?",
        "We made ours over a weekend.",
        "Somebody had to win.",
        "We almost feel bad. Almost.",
        "We could lend them our manual.",
        "Lovely box art, though.",
        "Oh, is theirs out already?",
        "Our intern says hi.",
        "We were hoping for a challenge.",
        "Good games this year. Ours, mostly."
    ];
    var COMEBACKS = [
        "Enjoy it while it lasts.",
        "Ask us again next year.",
        "Who are they again?",
        "Even a stopped clock gets lucky.",
        "We were saving the good ideas.",
        "Our cat preferred ours.",
        "Reviewers have been wrong before.",
        "Cute. Wait for our sequel."
    ];
    var GRACIOUS = [
        "Fair play. Great game.",
        "They earned this one.",
        "We're taking notes.",
        "The first round is on us.",
        "We played it all weekend.",
        "Good rivals make good games."
    ];
    // Answers on the wire: "c<n>" COMEBACKS, "g<n>" GRACIOUS, "bet", "none".

    var RULE = "Ports, remakes and expansion packs do not count, and a studio with no new game out within two years loses the bet.";
    var LQ = String.fromCharCode(8220), RQ = String.fromCharCode(8221);
    var IMG = (typeof allconsoles2026_modPath === "string" ? allconsoles2026_modPath : ".") + "/images/notifications/journalist.png";

    function mp() { return (window.ACM && ACM.mp) || null; }
    function company() { return (typeof GameManager !== "undefined" && GameManager.company) || null; }
    function fl(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function bets(co) { var f = fl(co); return f.acMpBets || (f.acMpBets = {}); }
    function press(co) {
        var f = fl(co), p = f.acMpPress || (f.acMpPress = {});
        if (!p.seen) p.seen = {};
        if (!p.done) p.done = {};
        if (!p.out) p.out = [];
        if (!p.rep) p.rep = [];
        if (!p.used) p.used = [];
        return p;
    }
    // Marked with the week it was heard, which is 0 in a company's first week.
    function known(ps, k) { return typeof ps.seen[k] === "number"; }
    function list(a) { return Array.isArray(a) ? a : []; }
    function myId() { var m = mp(); try { return m ? (m.status().id || "") : ""; } catch (e) { return ""; } }
    function joined() { var m = mp(); try { return !!m && m.status().state === "joined"; } catch (e) { return false; } }
    function peerList() { var m = mp(); try { return m ? m.getPeers() : []; } catch (e) { return []; } }
    function peersById() { var o = {}, l = peerList(); for (var i = 0; i < l.length; i++) o[l[i].id] = l[i]; return o; }
    function stOf(p) { return (p && p.state) || {}; }
    function sendNow() { try { var m = mp(); if (m) m.sendStateNow(); } catch (e) {} }
    function absWeek(co) {
        var off = YEAR;
        try { if (window.ACM && typeof ACM.getPrologueWeeks === "function") off = YEAR - (ACM.getPrologueWeeks(co) || 0); } catch (e) {}
        return Math.max(0, Math.floor(((co && co.currentWeek) || 0) + off));
    }
    // Names and titles come from another player's game: no markup, and no
    // braces, which format() and the game's own text splitting would read.
    function plain(s) { return String(s == null ? "" : s).replace(/[<>{}]/g, "").slice(0, 80); }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function quote(s) { return LQ + s + RQ; }
    function money(n) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(Math.round(n || 0)); } catch (e) {}
        return String(Math.round(n || 0));
    }
    // Two decimals only when the averages need them (8.25 against 8.5).
    function score(v) {
        var s = (Math.round((v || 0) * 100) / 100).toFixed(2).replace(/0$/, "");
        return s.replace(".", ".".localize("decimal separator"));
    }
    function round2(n) { return Math.round((n || 0) * 100) / 100; }
    function avgScore(g) { try { return round2(ACM.getAverageGameScore(g)); } catch (e) { return 0; } }
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

    var noticeLog = [];
    function push(o) {
        try {
            var co = company();
            if (!co || !co.notifications || typeof Notification === "undefined") return;
            noticeLog.push({ header: o.header, text: o.text, options: o.options, at: Date.now() });
            if (noticeLog.length > 20) noticeLog.shift();
            var n = new Notification(o);
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }
    function notice(header, text) { push({ header: header, text: text, type: "Default" }); }
    function decide(source, header, text, options, data) {
        push({ header: header, text: text, type: "Events", image: IMG, options: options, sourceId: source, acMpRivalry: data });
    }

    // ── Bets: rules ───────────────────────────────────────────────────
    function nice(n) {
        if (!(n > 0)) return 0;
        var p = Math.pow(10, Math.floor(Math.log(n) / Math.LN10 + 1e-9)), d = n / p;
        return Math.round((d >= 5 ? 5 : d >= 2 ? 2 : 1) * p);
    }
    function stakesFor(cashA, cashB) {
        var base = Math.min(cashA || 0, cashB || 0), out = [];
        for (var i = 0; i < STAKES.length; i++) {
            var s = nice(base * STAKES[i]);
            if (s < STAKE_MIN) s = STAKE_MIN;
            if (s <= base && out.indexOf(s) < 0) out.push(s);
        }
        return out;
    }
    function kindLabel(k) { return (k === "sales" ? "Sales" : "Review score").localize("bet kind"); }

    function live(rec) { return rec.st === "asked" || rec.st === "open" || rec.st === "on"; }
    // The bet with a studio that is not settled yet: one at a time per pair.
    function betWith(co, peerId) {
        var b = bets(co);
        for (var id in b) if (b.hasOwnProperty(id) && b[id].to === peerId && live(b[id])) return { id: id, r: b[id] };
        return null;
    }
    function tally(co, peerId) {
        var t = fl(co).acMpBetTally || {};
        return t[peerId] || { w: 0, l: 0 };
    }

    // A game that settles a bet: the studio's own, and new.
    function counts(g) {
        var f = (g && g.flags) || {};
        return !!g && !(f.portOf || f.isExtensionPack || f.isRemake || f.frmBranch || f.frmPublished);
    }
    // The first such game released after the bet began, a week after its
    // release: the player has read the reviews by then, and a head-to-head
    // has already changed its sales projection.
    function ownResult(co, rec) {
        var log = co.gameLog || [], wk = Math.floor(co.currentWeek || 0);
        for (var i = Math.max(0, rec.len || 0); i < log.length; i++) {
            var g = log[i];
            if (!counts(g)) continue;
            if (!(g.reviews && g.reviews.length) || wk < Math.floor(g.releaseWeek || 0) + 1) return null;
            return { g: plain(g.title), s: avgScore(g), r: Math.round(g.totalSalesCash || 0) };
        }
        return absWeek(co) >= (rec.sw || 0) + BET_WEEKS ? { x: 1 } : null;
    }
    // 1 = mine wins, -1 = theirs, 0 = nobody.
    function judge(k, mine, theirs) {
        if (mine.x || theirs.x) return mine.x && theirs.x ? 0 : mine.x ? -1 : 1;
        var s = Math.abs(mine.s - theirs.s) < 0.005 ? 0 : mine.s > theirs.s ? 1 : -1;
        var r = mine.r === theirs.r ? 0 : mine.r > theirs.r ? 1 : -1;
        return k === "sales" ? (r || s) : (s || r);
    }

    function begin(co, rec) {
        rec.st = "on";
        rec.len = (co.gameLog || []).length;
        rec.sw = absWeek(co);
        delete rec.res;
    }
    function pay(co, rec, n) { co.adjustCash(n, "Bet with {0}".localize().format(rec.nm)); }

    // Returns "" or the reason the bet cannot be offered.
    function offer(peerId, k, m) {
        var co = company(), p = peersById()[peerId];
        if (!co || !joined() || !p || !p.state) return "Not connected.".localize();
        if (betWith(co, peerId)) return "You already have a bet with {0}.".localize().format(plain(p.name));
        if (!(m >= STAKE_MIN) || (co.cash || 0) < m) return "That stake is more than your cash.".localize();
        var id = myId() + "-b" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
        var rec = bets(co)[id] = { to: peerId, nm: plain(p.name), by: myId(), k: k === "sales" ? "sales" : "score", m: m, st: "open", at: Date.now() };
        pay(co, rec, -m);
        sendNow();
        changed();
        return "";
    }
    function withdraw(id) {
        var co = company(), rec = co && bets(co)[id];
        if (!rec || rec.st !== "open") return;
        rec.st = "void";
        pay(co, rec, rec.m);
        sendNow();
        changed();
    }
    // yes: the studio's answer to an offer. Returns "" or the reason it
    // cannot take the bet.
    function answer(id, yes) {
        var co = company(), rec = co && bets(co)[id];
        if (!rec || rec.st !== "asked") return "This offer is no longer open.".localize();
        if (!yes) {
            rec.st = "no";
            sendNow();
            changed();
            return "";
        }
        if ((co.cash || 0) < rec.m) return "That stake is more than your cash.".localize();
        pay(co, rec, -rec.m);
        begin(co, rec);
        sendNow();
        changed();
        return "";
    }

    function callOff(co, rec, why) {
        var paid = rec.st === "open" || rec.st === "on";
        rec.st = "void";
        if (!paid) return;
        pay(co, rec, rec.m);
        notice("The bet with " + rec.nm + " is off", why + " " + "Your stake of {0} cr. is back.".localize().format(money(rec.m)));
    }

    function askText(rec) {
        return "{0} bets {1} cr. that their next new game beats yours. What decides it: {2}. If you accept, you stake {1} cr. too, and the winner takes the pot of {3} cr.".localize()
            .format(rec.nm, money(rec.m), kindLabel(rec.k), money(rec.m * 2)) + "\n\n" + RULE.localize();
    }
    function hearOffer(co, p, e) {
        // Both offered at the same time: the offer with the lower id stands in
        // both games, and the other one is taken back by its own studio.
        var own = betWith(co, p.id);
        if (own && own.r.st === "open") {
            if (own.id < e.i) return false;
            withdraw(own.id);
        }
        var rec = bets(co)[e.i] = { to: p.id, nm: plain(p.name), by: p.id, k: e.k === "sales" ? "sales" : "score", m: Math.max(0, +e.m || 0), st: "asked", at: Date.now() };
        if ((co.cash || 0) < rec.m) {
            rec.st = "no";
            notice(rec.nm + " offers a bet", "{0} offered you a bet for {1} cr., more than you have right now. Your studio turned it down.".localize().format(rec.nm, money(rec.m)));
            return;
        }
        decide(BET_SOURCE, rec.nm + " offers a bet", askText(rec),
            ["You're on ({0} cr.)".localize().format(money(rec.m)), "Not this time".localize()], { k: "bet", id: e.i });
    }

    // ── Bets: settling ────────────────────────────────────────────────
    function settle(co, id, rec, theirs) {
        var o = judge(rec.k, rec.res, theirs);
        rec.st = "done";
        rec.their = theirs;
        rec.out = o;
        rec.w = absWeek(co);
        if (!o) {
            pay(co, rec, rec.m);
            notice("The bet with " + rec.nm + " is off", (rec.res.x ? "Neither studio released a new game within two years." : "The two games ended level.").localize() +
                " " + "Your stake of {0} cr. is back.".localize().format(money(rec.m)));
            return;
        }
        if (o > 0) pay(co, rec, rec.m * 2);
        var f = fl(co), t = f.acMpBetTally || (f.acMpBetTally = {}), mine = t[rec.to] || (t[rec.to] = { w: 0, l: 0 });
        mine[o > 0 ? "w" : "l"]++;
        (f.acMpBetPaper || (f.acMpBetPaper = [])).push(id);
        // The winner gets to say something, when its reviews were better too.
        if (o > 0 && !rec.res.x && !theirs.x && rec.res.s > theirs.s) press(co).bet = { to: rec.to, g: rec.res.g, gt: theirs.g, s: rec.res.s, ts: theirs.s };
    }

    function betEntries(p, me) {
        var l = stOf(p).bets, out = {};
        if (!Array.isArray(l)) return null;        // no snapshot yet
        for (var i = 0; i < l.length; i++) if (l[i] && l[i].to === me && BET_ID.test(l[i].i)) out[l[i].i] = l[i];
        return out;
    }

    function betTick(co) {
        var b = bets(co), me = myId(), here = joined(), peers = peersById(), any = false, id, rec;
        var left = !(co.flags && co.flags.acMp);
        for (id in b) {
            if (!b.hasOwnProperty(id) || !live(b[id])) continue;
            rec = b[id];
            if (left) { callOff(co, rec, "You left the room.".localize()); any = true; }
            else if (here && !peers[rec.to]) { callOff(co, rec, "{0} has left the room.".localize().format(rec.nm)); any = true; }
        }
        if (left || !me) return any;
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid)) continue;
            var p = peers[pid], es = betEntries(p, me);
            if (!es) continue;
            // Their offers. An entry without a record here is new, or this
            // save is from before the answer: both are asked (again).
            for (var i in es) {
                if (!es.hasOwnProperty(i) || b[i] || es[i].by !== pid) continue;
                if (es[i].st !== "open" && es[i].st !== "on") continue;
                if (hearOffer(co, p, es[i]) !== false) any = true;
            }
            for (id in b) {
                if (!b.hasOwnProperty(id) || b[id].to !== pid) continue;
                rec = b[id];
                var e = es[id], theirs = rec.by === pid;
                if (rec.st === "asked") {
                    if (!e || (e.st !== "open" && e.st !== "on")) { delete b[id]; any = true; }
                    continue;
                }
                if (rec.st === "open") {
                    if (!e) continue;
                    if (e.st === "no") {
                        rec.st = "no";
                        pay(co, rec, rec.m);
                        notice(rec.nm + " turned down the bet", "{0} does not want to bet against your next game. Your stake of {1} cr. is back.".localize().format(rec.nm, money(rec.m)));
                        any = true;
                    } else if (e.st === "void") {
                        callOff(co, rec, "{0} called it off.".localize().format(rec.nm));
                        any = true;
                    } else if (e.st === "on" || e.st === "done") {
                        begin(co, rec);
                        notice(rec.nm + " took the bet", "{0} is in. The next new game each of you releases decides who takes the pot of {1} cr.".localize().format(rec.nm, money(rec.m * 2)));
                        any = true;
                    }
                    continue;
                }
                if (rec.st !== "on") continue;
                // Off on their side: turned down after an earlier save was
                // loaded, called off, or an offer their save no longer knows.
                if ((e && (e.st === "void" || e.st === "no")) || (!e && theirs)) {
                    callOff(co, rec, "{0} called it off.".localize().format(rec.nm));
                    any = true;
                    continue;
                }
                if (!rec.res) { rec.res = ownResult(co, rec) || undefined; if (rec.res) any = true; }
                // Settling and giving up need the other side's latest word: on a
                // snapshot from before a lost connection, one side could take the
                // pot while the other calls the bet off.
                if (!here) continue;
                if (rec.res && e && e.res) { settle(co, id, rec, cleanResult(e.res)); any = true; }
                else if (!p.online && absWeek(co) >= (rec.sw || 0) + GIVE_UP_WEEKS) {
                    callOff(co, rec, "{0} never reported a new game.".localize().format(rec.nm));
                    any = true;
                }
            }
            otherBets(co, p, peers, me);
        }
        // Only with the whole room in view: while connecting, every studio looks
        // gone, and a bet the other side has not settled would be dropped.
        if (here && prune(co, b, peers, me)) any = true;
        return any;
    }
    function cleanResult(r) { return r.x ? { x: 1 } : { g: plain(r.g), s: +r.s || 0, r: +r.r || 0 }; }

    // A settled bet stays in the snapshot until the other side has settled it
    // too; after that only the latest few are kept.
    function prune(co, b, peers, me) {
        var old = [], paper = fl(co).acMpBetPaper || [];
        for (var id in b) {
            if (!b.hasOwnProperty(id) || live(b[id]) || paper.indexOf(id) >= 0) continue;
            var p = peers[b[id].to], es = p ? betEntries(p, me) : null, e = es && es[id];
            if (p && (!es || (e && (e.st === "open" || e.st === "on")))) continue;
            old.push(id);
        }
        if (old.length <= KEEP_DONE) return false;
        old.sort(function (x, y) { return (b[x].at || 0) - (b[y].at || 0); });
        while (old.length > KEEP_DONE) delete b[old.shift()];
        return true;
    }

    // Bets between two other studios in the room: one notice when decided,
    // told by the winner's snapshot.
    function otherBets(co, p, peers, me) {
        var l = list(stOf(p).bets), ps = press(co);
        for (var i = 0; i < l.length; i++) {
            var e = l[i];
            if (!e || e.to === me || e.st !== "done" || !(e.out > 0) || !e.res || !e.their || known(ps, "b" + e.i)) continue;
            ps.seen["b" + e.i] = absWeek(co);
            var loser = peers[e.to];
            // A studio that joins later is not told of bets from before.
            if (!loser || typeof e.w !== "number" || Math.abs(e.w - absWeek(co)) > YEAR) continue;
            var a = plain(p.name), z = plain(loser.name);
            notice(a + " wins a bet against " + z, e.their.x
                ? "{0} bet {1} that its next new game would be the better one. {1} released nothing within two years, and {2} cr. changed hands.".localize().format(a, z, money(e.m))
                : "{0} and {1} had a bet on their next games. {2} beat {3}, and {4} cr. changed hands.".localize().format(a, z, quote(plain(e.res.g)), quote(plain(e.their.g)), money(e.m)));
        }
    }

    // ── The front page ────────────────────────────────────────────────
    // Both studios of a settled bet get a newspaper, once nothing else is on
    // the screen. The page sets its text as HTML, so everything is escaped.
    function busy() {
        try {
            if (UI.isModalContentOpen && UI.isModalContentOpen()) return true;
            if (ACM.isModWindowOpen && ACM.isModWindowOpen()) return true;
            if ($(".ui-dialog:visible").length || $(".super-event-backdrop").length) return true;
            var ids = ["mainMenu", "contextMenu"];
            for (var i = 0; i < ids.length; i++) {
                var el = document.getElementById(ids[i]);
                if (el && (el.offsetWidth || el.offsetHeight)) return true;
            }
        } catch (e) { return true; }
        return false;
    }
    function paperFor(co, rec) {
        var won = rec.out > 0, me = plain(co.name), W = won ? me : rec.nm, L = won ? rec.nm : me;
        var a = won ? rec.res : rec.their, z = won ? rec.their : rec.res, pot = money(rec.m * 2), body, deck;
        if (z.x) {
            deck = "{0} never showed up to a two-year bet".localize().format(L);
            body = "The terms were simple: release a new game, and make it the better one. {0} did, with {1}. {2} had two years and released nothing, so the pot of {3} cr. goes to the studio that turned up.".localize().format(W, quote(a.g), L, pot);
        } else {
            deck = "{0} beats {1}, and {2} pays up".localize().format(quote(a.g), quote(z.g), L);
            body = rec.k === "sales" ? "" : "It began as a boast between two studios and ended in the reviews.".localize() + " ";
            if (rec.k === "sales") body += "{0} is on course to bring in {1} cr., while {2} from {3} will stop at {4} cr.".localize().format(quote(a.g), money(a.r), quote(z.g), L, money(z.r));
            else if (Math.abs(a.s - z.s) < 0.005) body += "{0} and {1} both averaged {2}, so sales had to settle it, and {3} sells better.".localize().format(quote(a.g), quote(z.g), score(a.s), quote(a.g));
            else body += "{0} averaged {1}, and {2} from {3} stopped at {4}.".localize().format(quote(a.g), score(a.s), quote(z.g), L, score(z.s));
            body += " " + "The pot of {0} cr. goes to {1}.".localize().format(pot, W);
        }
        body += "\n\n" + "{0} would not pose for a photograph. Friends of the studio say the next bet is only a matter of time.".localize().format(L);
        return {
            header: "{0} Wins the Bet".localize().format(W), deck: deck, text: esc(body).replace(/&quot;/g, '"'), image: IMG,
            imageCaption: "Our reporter took down every word.".localize(),
            buttonText: (won ? "We'll take it." : "Next time."), mood: won ? "positive" : "negative"
        };
    }
    var paperQuiet = 0;
    function paperTick() {
        var co = company(), q = co && co.flags && co.flags.acMpBetPaper;
        if (!q || !q.length || document.webkitHidden) return;
        if (busy()) { paperQuiet = 0; return; }
        if (++paperQuiet < 2) return;
        paperQuiet = 0;
        var rec = bets(co)[q.shift()];
        if (!rec || !rec.out) return;
        try { if (typeof showSuperEvent === "function") showSuperEvent(paperFor(co, rec)); } catch (e) {}
        // The front page is not a notice, so the outcome also goes to the
        // message queue and the News Archive.
        var t = tally(co, rec.to), c = "Bets won against {0}: {1}. Lost: {2}.".localize().format(rec.nm, t.w, t.l);
        if (rec.out > 0) notice(plain(co.name) + " wins the bet", "The pot of {0} cr. is yours.".localize().format(money(rec.m * 2)) + " " + c);
        else notice(rec.nm + " wins the bet", "Your stake of {0} cr. goes to {1}.".localize().format(money(rec.m), rec.nm) + " " + c);
    }

    // ── The press ─────────────────────────────────────────────────────
    function freshQuips(ps) {
        var left = [];
        for (var i = 0; i < QUIPS.length; i++) if (ps.used.indexOf(i) < 0) left.push(i);
        if (left.length < 2) { ps.used = []; return freshQuips(ps); }
        var a = pick(left), b = a;
        while (b === a) b = pick(left);
        return [a, b];
    }
    function askQuote(co, c) {
        var ps = press(co), two = freshQuips(ps);
        ps.last = absWeek(co);
        ps.used = ps.used.concat(two);
        decide(PRESS_SOURCE, "The Press Wants a Quote",
            "{0} averaged {1} in the reviews, and {2} from {3} got {4}. A reporter has called to ask what we make of it.\n\nWhatever we say will reach {3}.".localize()
                .format(quote(c.g), score(c.s), quote(c.gt), c.nm, score(c.ts)),
            [QUIPS[two[0]].localize(), QUIPS[two[1]].localize(), "No comment".localize()],
            { k: "quote", q: two, to: c.to, g: c.g, gt: c.gt });
    }
    // Once a week: this studio's latest release against the other studios'
    // latest games. It is looked at for PRESS_AGE weeks, so a weaker game
    // that comes out just after it counts as well.
    function pressWeek(co) {
        if (!(co.flags && co.flags.acMp) || !joined()) return false;
        var peers = peersById(), ps = press(co), now = absWeek(co);
        if (ps.bet) {
            var b = ps.bet;
            delete ps.bet;
            if (peers[b.to]) { b.nm = plain(peers[b.to].name); askQuote(co, b); return true; }
        }
        var log = co.gameLog || [], g = null;
        for (var i = log.length - 1; i >= 0 && !g; i--) {
            var f = (log[i] && log[i].flags) || {};
            if (log[i] && !(f.portOf || f.isExtensionPack || f.frmBranch || f.frmPublished)) g = log[i];
        }
        if (!g || typeof ps.done[g.id] === "number" || !(g.reviews && g.reviews.length)) return false;
        var age = Math.floor(co.currentWeek || 0) - Math.floor(g.releaseWeek || 0);
        if (age < 1) return false;
        if (age > PRESS_AGE) { ps.done[g.id] = now; return false; }
        var mine = avgScore(g), aw = now - age, best = null, genre = "";
        if (mine < PRESS_MIN) return false;
        try { genre = ACM.genreKey ? ACM.genreKey(g.genre) : g.genre.id; } catch (e) {}
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid)) continue;
            var rs = stOf(peers[pid]).recent || [];
            for (var j = 0; j < rs.length; j++) {
                var r = rs[j];
                if (!r || typeof r.aw !== "number" || !(r.score > 0) || !(mine > r.score)) continue;
                var h2h = !!genre && r.genre === genre && Math.abs(r.aw - aw) <= H2H_NEAR && mine - r.score >= 0.05;
                // Apart from a head-to-head, only the studio's newest game.
                if (!h2h && (j > 0 || Math.abs(r.aw - aw) > PRESS_NEAR || mine - r.score < PRESS_MARGIN)) continue;
                var c = { to: pid, nm: plain(peers[pid].name), g: plain(g.title), gt: plain(r.title), s: mine, ts: r.score, h: h2h, m: mine - r.score };
                if (!best || (c.h && !best.h) || (c.h === best.h && c.m > best.m)) best = c;
            }
        }
        if (!best) return false;
        ps.done[g.id] = now;
        if (typeof ps.last === "number" && now >= ps.last && now - ps.last < (best.h ? PRESS_GAP_H2H : PRESS_GAP)) return false;
        askQuote(co, best);
        return true;
    }

    function answerText(r) {
        if (r === "bet") return "Care to bet on the next one?".localize();
        var l = r && (r.charAt(0) === "c" ? COMEBACKS : r.charAt(0) === "g" ? GRACIOUS : null), s = l && l[+r.slice(1)];
        return s ? s.localize() : "";
    }
    function middleStake(co, p) { var s = stakesFor(co.cash, p.cash); return s.length ? s[Math.floor(s.length / 2)] : 0; }

    function hearQuote(co, p, e) {
        var ps = press(co), now = absWeek(co), nm = plain(p.name), said = QUIPS[e.q];
        ps.seen["p" + e.i] = now;
        if (!said || typeof e.w !== "number" || Math.abs(e.w - now) > PRESS_OLD) return;
        var text = "A reporter asked {0} how {1} did better than our {2}. The answer:".localize().format(nm, quote(plain(e.g)), quote(plain(e.gt))) +
            "\n\n" + quote(said.localize());
        if (typeof ps.inAt === "number" && now >= ps.inAt && now - ps.inAt < REPLY_GAP) {
            reply(co, e.i, p.id, "none");
            notice(nm + " in the press", text);
            return;
        }
        ps.inAt = now;
        var c = Math.floor(Math.random() * COMEBACKS.length), g = Math.floor(Math.random() * GRACIOUS.length);
        var m = betWith(co, p.id) ? 0 : middleStake(co, p);
        decide(REPLY_SOURCE, nm + " in the press", text + "\n\n" + "The reporter is on the line and wants to hear from us.".localize(),
            [COMEBACKS[c].localize(), GRACIOUS[g].localize(), m ? "Bet {0} cr. on the next one".localize().format(money(m)) : "No comment".localize()],
            { k: "reply", i: e.i, to: p.id, r: ["c" + c, "g" + g, m ? "bet" : "none"], m: m });
    }
    function reply(co, i, to, r) {
        var ps = press(co);
        ps.rep.push({ i: i, to: to, r: r });
        while (ps.rep.length > PRESS_KEEP) ps.rep.shift();
        sendNow();
    }

    function pressTick(co) {
        var me = myId(), ps = press(co), any = false, peers = peersById();
        if (!me || !(co.flags && co.flags.acMp)) return false;
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid)) continue;
            var p = peers[pid], pr = stOf(p).prs;
            if (!pr) continue;
            list(pr.o).forEach(function (e) {
                if (e && e.i && e.to === me && !known(ps, "p" + e.i)) { hearQuote(co, p, e); any = true; }
            });
            list(pr.r).forEach(function (e) {
                if (!e || !e.i || known(ps, "r" + e.i)) return;
                var o = null, asker = e.to === me ? null : peers[e.to], said0 = e.to === me ? ps.out : asker ? list((stOf(asker).prs || {}).o) : [];
                for (var i = 0; i < said0.length; i++) if (said0[i] && said0[i].i === e.i) o = said0[i];
                if (!o) return;
                ps.seen["r" + e.i] = absWeek(co);
                any = true;
                var said = answerText(String(e.r || "")), nm = plain(p.name), q = QUIPS[o.q];
                if (Math.abs((o.w || 0) - absWeek(co)) > PRESS_OLD) return;
                if (e.to === me) {
                    if (said) notice(nm + " answers back", "{0} has read what we said about {1}. The answer:".localize().format(nm, quote(plain(o.gt))) + "\n\n" + quote(said));
                    return;
                }
                if (!q || Math.abs((o.w || 0) - absWeek(co)) > YEAR) return;
                var a = plain(asker.name);
                notice(a + " and " + nm + " in the press", "{0} on how {1} did better than {2} from {3}: {4}".localize().format(a, quote(plain(o.g)), quote(plain(o.gt)), nm, quote(q.localize())) +
                    "\n\n" + (said ? "{0} answers: {1}".localize().format(nm, quote(said)) : "{0} had no comment.".localize().format(nm)));
            });
        }
        return any;
    }

    function onChoice(d, idx) {
        var co = company();
        if (!co || !d) return;
        if (d.k === "bet") {
            var rec = bets(co)[d.id];
            // Already answered in the dialog, unless the offer has gone since.
            if (rec && rec.st !== "asked" && !(rec.st === "void" && idx === 0)) return;
            var why = answer(d.id, idx === 0);
            if (why && idx === 0) {
                if (rec && rec.st === "asked") answer(d.id, false);
                notice("The Bet Is Off", why);
            }
            return;
        }
        var ps = press(co);
        if (d.k === "quote") {
            if (idx !== 0 && idx !== 1) return;
            ps.out.push({ i: myId() + "-q" + Date.now().toString(36), to: d.to, q: d.q[idx], g: d.g, gt: d.gt, w: absWeek(co) });
            while (ps.out.length > PRESS_KEEP) ps.out.shift();
            sendNow();
            return;
        }
        if (d.k === "reply") {
            var r = d.r[idx] || "none";
            if (r === "bet") {
                var no = offer(d.to, "score", d.m);
                if (no) { r = "none"; notice("The Bet Is Off", no); }
            }
            reply(co, d.i, d.to, r);
        }
    }

    // ── Snapshot ──────────────────────────────────────────────────────
    function part(co) {
        var out = [], b = bets(co), ps = press(co);
        for (var id in b) {
            if (!b.hasOwnProperty(id) || b[id].st === "asked") continue;
            var r = b[id], e = { i: id, to: r.to, by: r.by, k: r.k, m: r.m, st: r.st };
            if (r.res) e.res = r.res;
            if (r.st === "done") { e.out = r.out; e.w = r.w; if (r.their) e.their = r.their; }
            out.push(e);
        }
        return { bets: out, prs: { o: ps.out.slice(), r: ps.rep.slice() } };
    }

    // ── The dialog ────────────────────────────────────────────────────
    var $dlg = null, view = null;
    // TAG's button classes only under TAG: the mod's own dark mode paints every
    // .btn-tm-action the same dark colour, and a picked button would not show.
    function look(primary) {
        var tag = typeof tagMod !== "undefined";
        return (primary ? "orangeButton" : "whiteButton") + (tag ? " btn-tm-action " + (primary ? "btn-tm-action-primary" : "btn-tm-action-light") : "");
    }
    function btn(cls, label, primary) {
        return '<button class="' + cls + ' acBetBtn baseButton ' + look(primary) + '">' + esc(label) + '</button>';
    }
    function resultText(k, r) {
        if (!r) return "no new game yet".localize("bet result");
        if (r.x) return "no new game in two years".localize("bet result");
        return quote(r.g) + ", " + (k === "sales" ? "{0} cr.".localize().format(money(r.r)) : score(r.s));
    }
    function sigOf(co, p) {
        var cur = betWith(co, p.id), es = betEntries(p, myId()) || {}, e = cur && es[cur.id];
        return cur ? [cur.id, cur.r.st, cur.r.res ? 1 : 0, e && e.res ? 1 : 0].join("|") : "new";
    }
    function renderDialog() {
        var co = company(), p = view && peersById()[view.id];
        if (!$dlg) return;
        if (!co || !p) { try { $dlg.dialog("close"); } catch (e) {} return; }
        // The stakes stay as they were when the dialog opened: the other studio's
        // cash changes all the time, and a button must not move under the mouse.
        var sig = sigOf(co, p);
        if (sig === view.sig) return;
        view.sig = sig;
        var nm = plain(p.name), cur = betWith(co, p.id), h = "", t = tally(co, p.id);
        var line = function (s, cls) { return '<div class="' + (cls || "acBetText") + '">' + esc(s) + '</div>'; };
        if (cur) {
            var r = cur.r, es = betEntries(p, myId()) || {}, e = es[cur.id] || {};
            if (r.st === "open") h += line("You offered {0} this bet. Your stake is paid, and the bet begins when they accept.".localize().format(nm));
            if (r.st === "asked") h += line("{0} offers you this bet.".localize().format(nm));
            h += line("Stake: {0} cr. each".localize().format(money(r.m)), "acBetFact") + line("What decides it: {0}".localize().format(kindLabel(r.k)), "acBetFact");
            if (r.st === "on") {
                h += '<div class="acBetScore"><div><b>' + esc(plain(co.name)) + '</b><span>' + esc(resultText(r.k, r.res)) + '</span></div>' +
                    '<div><b>' + esc(nm) + '</b><span>' + esc(resultText(r.k, e.res ? cleanResult(e.res) : null)) + '</span></div></div>';
            }
            h += line(RULE.localize(), "acBetHint");
            if (r.st === "asked") h += '<div class="acBetBtns">' + btn("acBetYes", "You're on ({0} cr.)".localize().format(money(r.m)), true) + btn("acBetNo", "Not this time".localize()) + '</div>';
            else h += '<div class="acBetBtns">' + (r.st === "open" ? btn("acBetWithdraw", "Withdraw".localize()) : "") + btn("acBetClose", "Close".localize(), true) + '</div>';
        } else {
            var stakes = stakesFor(co.cash, p.cash);
            if (stakes.indexOf(view.m) < 0) view.m = stakes[Math.floor(stakes.length / 2)] || 0;
            h += line("You both stake the same amount on the next new game each of you releases. The better game takes the pot.".localize());
            if (!stakes.length) h += line(((co.cash || 0) < STAKE_MIN ? "You do not have enough cash for a bet right now.".localize() : "{0} does not have enough cash for a bet right now.".localize().format(nm)), "acBetFact") +
                '<div class="acBetBtns">' + btn("acBetClose", "Close".localize(), true) + '</div>';
            else {
                h += '<div class="acBetLabel">' + esc("What decides it".localize()) + '</div><div class="acBetPick" data-pick="k">' +
                    btn("acBetOpt", kindLabel("score")).replace("<button", '<button data-v="score"') + btn("acBetOpt", kindLabel("sales")).replace("<button", '<button data-v="sales"') + '</div>';
                h += '<div class="acBetHint acBetRule"></div>';
                h += '<div class="acBetLabel">' + esc("Stake".localize()) + '</div><div class="acBetPick" data-pick="m">';
                for (var i = 0; i < stakes.length; i++) h += btn("acBetOpt", "{0} cr.".localize().format(money(stakes[i]))).replace("<button", '<button data-v="' + stakes[i] + '"');
                h += '</div>' + line(RULE.localize(), "acBetHint");
                h += '<div class="acBetBtns">' + btn("acBetOffer", "Offer the Bet".localize(), true) + btn("acBetClose", "Cancel".localize()) + '</div>';
            }
        }
        h += '<div class="acBetMsg"></div>';
        if (t.w || t.l) h += line("Bets won against {0}: {1}. Lost: {2}.".localize().format(nm, t.w, t.l), "acBetHint");
        $dlg.find(".acBetBody").html(h);
        showPicks();
    }
    function showPicks() {
        if (!$dlg) return;
        $dlg.find(".acBetPick").each(function () {
            var key = $(this).attr("data-pick");
            $(this).find("button").each(function () {
                var on = $(this).attr("data-v") === String(view[key]);
                $(this).removeClass(look(true) + " " + look(false) + " acBetOn").addClass(look(on) + (on ? " acBetOn" : ""));
            });
        });
        $dlg.find(".acBetRule").text((view.k === "sales" ? "The game expected to earn the most in total wins." : "The higher average wins. If they are level, the better seller does.").localize());
    }
    function changed() {
        try { if ($dlg) renderDialog(); } catch (e) {}
        try { $("#acMpWindow .acMpBody").trigger("acMpDealsChanged"); } catch (e2) {}
        try { refreshOpeners(); } catch (e3) {}
    }

    function openBet(id, opts) {
        var co = company(), p = peersById()[id];
        if (!co || !p) return;
        if ($dlg) { try { $dlg.dialog("close"); } catch (e) {} }
        view = { id: id, k: "score", m: 0, sig: "" };
        $dlg = $('<div id="acMpBet" class="windowBorder"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle">' + esc("Bet Against {0}".localize().format(plain(p.name))) + '</div>').append('<div class="acBetBody"></div>');
        var click = function () { try { Sound.click(); } catch (e) {} };
        var say = function (s) { if ($dlg) $dlg.find(".acBetMsg").text(s || ""); };
        $dlg.on("click", "button", function () {
            var $b = $(this), c = company(), cur = c && betWith(c, view.id), why = "";
            click();
            if ($b.hasClass("acBetOpt")) {
                var key = $b.parent().attr("data-pick");
                view[key] = key === "m" ? +$b.attr("data-v") : $b.attr("data-v");
                showPicks();
                return;
            }
            if ($b.hasClass("acBetOffer")) why = offer(view.id, view.k, view.m);
            else if ($b.hasClass("acBetYes") && cur) why = answer(cur.id, true);
            else if ($b.hasClass("acBetNo") && cur) answer(cur.id, false);
            else if ($b.hasClass("acBetWithdraw") && cur) withdraw(cur.id);
            if (why) { say(why); return; }
            if ($dlg) $dlg.dialog("close");
        });
        $("body").append($dlg);
        renderDialog();
        // Opened over a window that already pauses the game, the dialog leaves
        // the clock to that window.
        var paused = false;
        try { paused = !GameManager.systemPause; if (paused) GameManager.pause(true); } catch (e) {}
        $dlg.gdDialog({ popout: false, close: true, zIndex: (opts && opts.zIndex) || 7600, onClose: function () {
            if ($dlg) $dlg.remove();
            $dlg = view = null;
            if (paused) try { GameManager.resume(true); } catch (e2) {}
        } });
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch (eU) {}
    }

    // "Place a Bet", or "See the Bet" while one is open with that studio.
    function openerLabel(id) {
        var co = company();
        return (co && betWith(co, id) ? "See the Bet" : "Place a Bet").localize();
    }
    function refreshOpeners() { $(".acBetOpen").each(function () { $(this).text(openerLabel($(this).attr("data-id"))); }); }
    // The button under a studio's game card (rivals.js showGameHistory).
    function cardButton(id, zIndex) {
        var $w = $('<div class="acBetCardRow"></div>').append($(btn("acBetOpen", openerLabel(id), true)).attr("data-id", id));
        $w.find("button").on("click", function () { try { Sound.click(); } catch (e) {} openBet(id, { zIndex: zIndex }); });
        return $w;
    }
    // The line on a studio's row in the Multiplayer window.
    function peerHtml(p) {
        var co = company(), cur = co && betWith(co, p.id), txt = "";
        if (!co) return "";
        if (cur) {
            var facts = "Stake: {0} cr. each".localize().format(money(cur.r.m)) + " · " + "What decides it: {0}".localize().format(kindLabel(cur.r.k));
            txt = (cur.r.st === "open" ? "Bet offered" : cur.r.st === "asked" ? "Bet offered to you" : "Bet running").localize() + " · " + facts;
        }
        return '<div class="acMpPeerLast acMpBetLine">' + esc(txt) + '<span class="acMpPeerGames' + (txt ? "" : " acMpDealLead") + '" data-act="bet" data-id="' + esc(p.id) + '">' + esc(openerLabel(p.id)) + '</span></div>';
    }

    // ── Hooks ─────────────────────────────────────────────────────────
    function tick() {
        var co = company();
        if (!co || !co.flags) return;
        // Untouched singleplayer saves get no records.
        if (!co.flags.acMp && !co.flags.acMpBets) return;
        var any = false;
        try { any = betTick(co) || any; } catch (e) { report(e); }
        try { any = pressTick(co) || any; } catch (e2) { report(e2); }
        if (any) { sendNow(); changed(); }
    }
    var reported = false;
    function report(e) {
        if (reported) return;
        reported = true;
        try { ACM.shareError({ msg: "Bets and press quotes: " + (e && e.message), stack: e && e.stack }); } catch (e2) {}
    }
    var tickTimer = null;
    function scheduleTick() {
        if (tickTimer) return;
        tickTimer = setTimeout(function () { tickTimer = null; tick(); }, 300);
    }
    function week() {
        var co = company();
        if (!co || !co.flags) return;
        tick();
        try { if (co.flags.acMp) pressWeek(co); } catch (e) { report(e); }
        // Judged games and read quotes older than anything still sent.
        if (co.flags.acMpPress) {
            var ps = press(co), old = absWeek(co) - 4 * YEAR;
            [ps.seen, ps.done].forEach(function (m) { for (var k in m) if (m.hasOwnProperty(k) && m[k] < old) delete m[k]; });
        }
    }

    // mod.allLoaded can fire more than once, and other files wrap this
    // function too, so a second wrapper of this file can sit inside the first;
    // only the outermost one takes the choice.
    var shownDepth = 0;
    function install() {
        if (typeof General === "undefined" || typeof General.notificationShown !== "function" || General.notificationShown._acMpRivalry) return;
        var shown = General.notificationShown;
        var w = function (n, idx) {
            if (shownDepth) return shown.apply(this, arguments);
            shownDepth++;
            try {
                var res = shown.apply(this, arguments);
                try { if (n && n.acMpRivalry && idx !== undefined) onChoice(n.acMpRivalry, idx); } catch (e) { report(e); }
                return res;
            } finally { shownDepth--; }
        };
        w._acMpRivalry = true;
        General.notificationShown = w;
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () { try { install(); } catch (e) {} });
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, week);
    setInterval(function () { try { paperTick(); } catch (e) {} }, 1000);
    var hook = setInterval(function () {
        var m = mp();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(hook);
        m.addPart(part);
        m.onChange(scheduleTick);
    }, 200);

    window.ACM = window.ACM || {};
    ACM.mpRivalry = {
        QUIPS: QUIPS, COMEBACKS: COMEBACKS, GRACIOUS: GRACIOUS,
        peerHtml: function (p) { try { return peerHtml(p); } catch (e) { return ""; } },
        cardButton: cardButton, openBet: openBet, offer: offer, answer: answer, withdraw: withdraw,
        betWith: function (id) { var co = company(); return co ? betWith(co, id) : null; },
        tick: tick, week: week, pressWeek: pressWeek, stakesFor: stakesFor, judge: judge, part: part, onChoice: onChoice,
        paperTick: paperTick, paperFor: paperFor, notices: function () { return noticeLog.slice(); }
    };
})();
