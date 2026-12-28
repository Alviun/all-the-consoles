// ******************************************************************************************
// FILE: mpDeals.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Business between studios in a multiplayer room (multiplayer.js):
//
//   Licences for a friend's console. Each studio's own consoles go out in
//   its snapshot ("cons"). In the other games a console appears in the
//   platform list (company.availablePlatforms) once its date has come and
//   is licensed by request: the console is greyed out in the platform list
//   with "Request licence" on it, and the owner accepts, asks for more or
//   declines (see "Licence requests" below). The copy is a plain
//   platform, not isCustom, so none of vanilla's own-console code (console
//   sales and maintenance, the final score's console line, the next
//   console's number) sees it; code_after.js saves and loads it whole
//   (acPeerOwner). Its market follows the owner's console: startAmount =
//   unitsSold = the owner's installed base, the same 5 x consoles sold
//   vanilla uses for a custom console. The owner receives the licence fee
//   (the licensee lists it under "lic") and, while the licensee's games on
//   the console chart in the top 100, the same sales lift its own games
//   give (Sales.getSalesAnomalyForConsole).
//
//   Publishing deals. A studio offers another to publish its next game:
//   size, genre, minimum score and optionally its own console. The advance
//   leaves the publisher's cash with the offer and comes back if the offer
//   is withdrawn or the game is cancelled. The offer is listed first under
//   Find Publishing Deal as a vanilla game contract
//   (ProjectContracts.acPeerPublisher), so vanilla pays the developer the
//   advance, locks the settings, sells the game with royalties (10x reach,
//   the royalty share as income) and calls complete() on release or trash.
//   The publisher receives PUB_SHARE of the game's gross sales and the
//   penalty when the score falls short.
//
//   Money moves only by ledger: each game reads the other's snapshot and
//   books every amount once (company.flags), so nothing needs both games
//   online at the same moment and the relay is unchanged.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    var PUB_SHARE = 0.25;
    // Vanilla's publisher deals (codeNw.js ProjectContracts): advance =
    // minimum score / 10 x 150K (medium) or 750K (large), in 5K steps.
    var PAY_BASE = { medium: 150000, large: 750000 };
    // code_after.js rebalanceModCosts, per tech level.
    var TECH_BASE = [0, 2000, 5000, 12000, 25000, 40000, 65000, 100000, 150000];
    var LIST_MAX = 20;
    var SOURCE_ID = "acPeerPublisher";

    var noticeLog = [];

    function mp() { return (window.ACM && ACM.mp) || null; }
    function company() { return (typeof GameManager !== "undefined" && GameManager.company) || null; }
    function fl(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function myId() { var m = mp(); return m ? (m.status().id || "") : ""; }
    function shortMoney(n) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return "$" + UI.getShortNumberString(Math.round(n || 0)); } catch (e) {}
        return "$" + Math.round(n || 0);
    }
    function r4(n) { return Math.round((n || 0) * 10000) / 10000; }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function q(s) { return String.fromCharCode(8216) + s + String.fromCharCode(8217); }
    // Scores in notices take the language's decimal mark (translations.js).
    function dec1(v) { return (v || 0).toFixed(1).replace(".", ".".localize("decimal separator")); }
    // A deal's description follows its notice: translated only where the
    // notice is, so a language without the notice keeps one language.
    function translated(key) { return key.localize() !== key; }

    function notify(header, text) {
        try {
            noticeLog.push({ header: header, text: text, at: Date.now() });
            if (noticeLog.length > 20) noticeLog.shift();
            var co = company();
            if (!co || !co.notifications || typeof Notification === "undefined") return;
            var n = new Notification({ header: header, text: text, type: "Default" });
            // Kept away from code_after.js's platform release/retire matching.
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }

    function peersById() {
        var m = mp(), out = {};
        if (!m) return out;
        var ps = m.getPeers();
        for (var i = 0; i < ps.length; i++) out[ps[i].id] = ps[i];
        return out;
    }
    function st(p) { return (p && p.state) || {}; }
    function avgScore(g) {
        try { if (window.ACM && ACM.getAverageGameScore) return ACM.getAverageGameScore(g) || 0; } catch (e) {}
        return (g && g.score) || 0;
    }
    function findGame(co, id) {
        if (!id) return null;
        var lists = [co.gameLog || [], co.trashedGames || []];
        for (var l = 0; l < lists.length; l++) for (var i = lists[l].length - 1; i >= 0; i--) if (lists[l][i] && lists[l][i].id === id) return lists[l][i];
        return null;
    }
    function sendNow() { try { var m = mp(); if (m) m.sendStateNow(); } catch (e) {} }

    // ── Prices ────────────────────────────────────────────────────────
    // The mod's licence and development cost formulas (code_after.js
    // rebalanceModCosts), on the console's market value: for a regular
    // platform unitsSold is its peak market value, and vanilla's unitsSold
    // on a custom console counts millions of consoles instead.
    function licenceFor(value) {
        var u = value || 0;
        return Math.max(5000, Math.round(u * u * 45000 / 500) * 500);
    }
    function devCostFor(value, tl) {
        var t = Math.max(0, Math.min(8, Math.round(tl || 0)));
        return Math.round(((value || 0) * 22000 + TECH_BASE[t]) / 500) * 500;
    }
    // Royalty rises with the minimum score like vanilla's offers (7 % for
    // the easiest, 15 % at a minimum of 9); the penalty is twice the advance.
    function terms(size, min) {
        var base = PAY_BASE[size] || PAY_BASE.medium;
        var pay = 5000 * Math.max(1, Math.floor(min / 10 * base / 5000));
        return { pay: pay, pen: 2 * pay, roy: (7 + Math.round(1.6 * (min - 4))) / 100 };
    }
    function sizeLabel(s) {
        var t = s;
        try { t = General.getGameSizeLabel(s) || s; } catch (e) {}
        return t ? t.charAt(0).toUpperCase() + t.slice(1) : "";
    }
    function genreName(id) {
        try { var g = GameGenre.getAll().first(function (x) { return x.id === id; }); if (g) return g.name; } catch (e) {}
        return id || "";
    }

    // Date string that this game's getWeekFromDateString maps back to raw
    // week w (prologue and game length included, as code_before.js stamps a
    // new custom console).
    function dateStringFor(co, w) {
        var p = (window.ACM && ACM.getPrologueWeeks) ? ACM.getPrologueWeeks(co) : 0;
        var mod = (GameManager.flags && GameManager.flags.gameLengthModifier) || 1;
        var rel = Math.floor(w) - p;
        var unscaled = rel < 0 ? rel : Math.round(rel / mod);
        var d = ACM.dateFromWeek(unscaled);
        return d.year + "/" + d.month + "/" + d.week;
    }

    // ── Snapshot ──────────────────────────────────────────────────────
    function ownConsoles(co) {
        var out = [], lp = co.licencedPlatforms || [];
        for (var i = 0; i < lp.length; i++) {
            var p = lp[i];
            if (!p || !p.isCustom) continue;
            // A console off the market only needs to say so (the others
            // retire their copy).
            if (p.saleCancelled || p.soldOut) { out.push({ id: p.id, off: 1 }); continue; }
            var row = {
                id: p.id, n: p.name, ic: p.iconUri, tl: r4(p.techLevel), pub: p.published,
                sold: Math.round(p.currentSalesCash || 0), start: r4(p.startAmount),
                gw: p.genreWeightings, aw: p.audienceWeightings
            };
            // The hardware it was built with (platformCaps.js), so a game
            // made for the copy can use it.
            try { if (ACM.platformCaps) row.caps = ACM.platformCaps.capsOf(p); } catch (eC) {}
            out.push(row);
        }
        return out;
    }

    function part(co) {
        var f = fl(co);
        var out = {
            cons: ownConsoles(co),
            pubOk: f.publishersEnabled ? 1 : 0,
            lg: (typeof co.canDevelopLargeGames === "function" && co.canDevelopLargeGames()) ? 1 : 0
        };
        var offers = [], dout = f.acMpDealsOut || {};
        for (var id in dout) {
            if (!dout.hasOwnProperty(id)) continue;
            var d = dout[id];
            if (d.st === "open") offers.push({ id: id, to: d.to, s: d.size, g: d.genre || "", m: d.min, pay: d.pay, pen: d.pen, roy: d.roy, pl: d.plat || "", pln: d.platName || "" });
        }
        out.offers = offers;
        var din = [], dmap = f.acMpDealsIn || {};
        for (var k in dmap) {
            if (!dmap.hasOwnProperty(k)) continue;
            var e = dmap[k], g = findGame(co, e.gameId);
            din.push({ id: k, f: e.from, st: e.st, g: g ? Math.round(g.currentSalesCash || 0) : 0, t: e.title || (g ? g.title : ""), sc: e.score || 0, at: e.at || 0 });
        }
        din.sort(function (a, b) { return b.at - a.at; });
        out.din = din.slice(0, LIST_MAX);
        // Licences held for friends' consoles, and this studio's games on them.
        var lic = [], lp = co.licencedPlatforms || [];
        for (var j = 0; j < lp.length; j++) {
            var c = lp[j];
            if (c && c.acPeerOwner) lic.push({ c: c.id, o: c.acPeerOwner, fee: c.acPeerFee || c.licencePrize || 0 });
        }
        out.lic = lic;
        // Licence requests this studio has sent, and its answers to others.
        var lreq = [], reqs = f.acMpLicReq || {};
        for (var rid in reqs) {
            if (!reqs.hasOwnProperty(rid)) continue;
            var rq = reqs[rid];
            lreq.push({ id: rid, o: rq.o, c: rq.c, p: rq.p, st: rq.st, t: rq.t || 0 });
        }
        lreq.sort(function (a, b) { return b.t - a.t; });
        out.lreq = lreq.slice(0, LIST_MAX);
        var lans = [], am = f.acMpLicAns || {};
        for (var ak in am) {
            if (!am.hasOwnProperty(ak)) continue;
            var an = am[ak];
            lans.push({ b: an.b, id: an.id, st: an.st, p: an.p, t: an.t || 0 });
        }
        lans.sort(function (a, b) { return b.t - a.t; });
        out.lans = lans.slice(0, LIST_MAX);
        var pc = [], log = co.gameLog || [];
        for (var n = log.length - 1; n >= 0 && pc.length < LIST_MAX; n--) {
            var gm = log[n];
            if (!gm || !gm.platforms) continue;
            for (var x = 0; x < gm.platforms.length; x++) {
                var pl = gm.platforms[x];
                if (!pl || !pl.acPeerOwner) continue;
                var rk = gm.currentSalesRank;
                pc.push({ c: pl.id, o: pl.acPeerOwner, g: gm.id, t: gm.title, rk: (!gm.soldOut && rk > 0 && rk <= 100) ? rk : 0 });
            }
        }
        out.pc = pc;
        return out;
    }

    // ── Friends' consoles in this game (licensee side) ────────────────
    function copiesOf(co) {
        var out = {}, lists = [co.licencedPlatforms || [], co.availablePlatforms || []];
        for (var l = 0; l < lists.length; l++) for (var i = 0; i < lists[l].length; i++) {
            var p = lists[l][i];
            if (p && p.acPeerOwner) out[p.id] = { p: p, licensed: l === 0 };
        }
        return out;
    }
    // Installed base as a market value (x 5e6 = market size): 5 x consoles
    // sold at vanilla's 50 per console, never below the console's start.
    function valueOf(c) { return r4(Math.max((c.sold || 0) / 5e7, c.start || 0)); }
    function isOn(p, wk) { try { return Platforms.getRetireDate(p) > wk; } catch (e) { return false; } }

    function syncCopies(co, peers) {
        var have = copiesOf(co), wk = Math.floor(co.currentWeek || 0), me = myId();
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var p = peers[pid], cons = st(p).cons || [];
            for (var i = 0; i < cons.length; i++) {
                var c = cons[i];
                if (!c || !c.id) continue;
                var h = have[c.id];
                if (!h) {
                    if (c.off || !c.pub || !c.gw || !c.aw) continue;
                    var pubWk;
                    try { pubWk = General.getWeekFromDateString(c.pub); } catch (eW) { continue; }
                    if (!(pubWk <= wk)) continue;
                    var v = valueOf(c);
                    var copy = {
                        id: c.id, name: c.n || "Console", company: p.name, iconUri: c.ic, published: c.pub,
                        platformRetireDate: "260/12/4", techLevel: c.tl || 1,
                        genreWeightings: c.gw.slice(), audienceWeightings: c.aw.slice(),
                        startAmount: v, unitsSold: v,
                        licencePrize: licenceFor(v), developmentCosts: devCostFor(v, c.tl),
                        acPeerOwner: p.id, acPeerOwnerName: p.name
                    };
                    if (c.caps && typeof c.caps === "object") copy.acCaps = c.caps;
                    co.availablePlatforms.push(copy);
                    have[c.id] = { p: copy, licensed: false };
                    notify("New console from " + p.name,
                        "{0} has put its {1} on sale. Request a licence on the {1} in the platform list of a new game: {0} accepts the standard {2}, asks for more or declines. Its market grows with every {1} that {0} sells.".localize()
                            .format(p.name, copy.name, shortMoney(copy.licencePrize)));
                    continue;
                }
                var cp = h.p;
                // Back in the room after a Leave (retireGoneCopies).
                if (cp.acPeerGone) {
                    delete cp.acPeerGone;
                    if (!c.off) {
                        cp.platformRetireDate = "260/12/4";
                        notify(cp.name + " back on sale", "{0} is back in the room, and its {1} is on sale again in your game.".localize().format(p.name, cp.name));
                    }
                }
                if (c.off) {
                    if (isOn(cp, wk)) {
                        cp.platformRetireDate = dateStringFor(co, wk);
                        notify(cp.name + " off the market",
                            "{0} has stopped selling the {1}. No new games can be made for it; games already out keep selling.".localize().format(p.name, cp.name));
                    }
                    continue;
                }
                cp.name = c.n || cp.name;
                cp.company = p.name;
                cp.acPeerOwnerName = p.name;
                if (c.ic) cp.iconUri = c.ic;
                if (c.caps && typeof c.caps === "object") cp.acCaps = c.caps;
                // The owner's console audience follows the games released on
                // it (consoleBuild.js), so the copy takes the current weights.
                if (c.aw && c.aw.length === 3) cp.audienceWeightings = c.aw.slice();
                if (c.gw && c.gw.length === 6) cp.genreWeightings = c.gw.slice();
                var val = valueOf(c);
                // Never below what this game already showed: the owner may
                // load an earlier save, and a market that shrinks backwards
                // would reshape sales already computed here.
                if (val > (cp.unitsSold || 0)) { cp.startAmount = val; cp.unitsSold = val; }
                if (!h.licensed) {
                    cp.licencePrize = licenceFor(cp.unitsSold);
                    cp.developmentCosts = devCostFor(cp.unitsSold, c.tl);
                }
            }
        }
    }

    // A friend's console leaves the market here when its owner has left the
    // room (Leave; an offline studio stays in the room) or when this studio
    // has left it: the console's market can no longer follow the owner, and
    // without this it stayed in the platform list for good. Games already
    // out keep selling. syncCopies puts it back on sale if both are in the
    // same room again.
    function retireGoneCopies(co, peers, joinedNow) {
        var left = !(co.flags && co.flags.acMp);
        // Disconnected, the room's list may be out of date.
        if (!left && !joinedNow) return;
        var have = copiesOf(co), wk = Math.floor(co.currentWeek || 0), byOwner = {};
        for (var id in have) {
            if (!have.hasOwnProperty(id)) continue;
            var cp = have[id].p;
            if (cp.acPeerGone || !isOn(cp, wk)) continue;
            if (!left && peers[cp.acPeerOwner]) continue;
            cp.platformRetireDate = dateStringFor(co, wk);
            cp.acPeerGone = true;
            var on = cp.acPeerOwnerName || cp.company || "";
            (byOwner[on] = byOwner[on] || []).push(cp.name);
        }
        for (var o in byOwner) {
            if (!byOwner.hasOwnProperty(o)) continue;
            var names = byOwner[o].join(", ");
            notify(names + " off the market", (left ? "Your studio has left the room, so {0}'s {1} can no longer be licensed or picked for new games in your game. Games already out keep selling." :
                "{0} has left the room, so its {1} can no longer be licensed or picked for new games in your game. Games already out keep selling.").localize().format(o, names));
        }
    }

    // ── Console owner side ────────────────────────────────────────────
    function settleConsoles(co, peers) {
        var f = fl(co), me = myId();
        if (!me) return;
        if (!f.acMpLicPaid) f.acMpLicPaid = {};
        if (!f.acMpPcSeen) f.acMpPcSeen = {};
        var mine = {}, lp = co.licencedPlatforms || [];
        for (var i = 0; i < lp.length; i++) if (lp[i] && lp[i].isCustom) mine[lp[i].id] = lp[i];
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var p = peers[pid], s = st(p);
            var lic = s.lic || [];
            for (var a = 0; a < lic.length; a++) {
                var l = lic[a];
                if (!l || l.o !== me || !mine[l.c]) continue;
                var key = pid + ":" + l.c;
                if (f.acMpLicPaid[key] !== undefined) continue;
                var fee = Math.max(0, Math.round(l.fee || 0));
                f.acMpLicPaid[key] = fee;
                if (fee) co.adjustCash(fee, "{0} licence".localize().format(p.name));
                notify(p.name + " licenses your " + mine[l.c].name,
                    "{0} has bought a licence to develop for your {1}. The licence fee of {2} has been paid to your studio.".localize().format(p.name, mine[l.c].name, shortMoney(fee)));
            }
            var pc = s.pc || [];
            for (var b = 0; b < pc.length; b++) {
                var e = pc[b];
                if (!e || e.o !== me || !mine[e.c]) continue;
                var gk = pid + ":" + e.g;
                if (f.acMpPcSeen[gk]) continue;
                f.acMpPcSeen[gk] = 1;
                // The "Third-Party Support" achievement (achievements.js).
                f.acRivalOnConsole = (f.acRivalOnConsole || 0) + 1;
                notify(p.name + " on your " + mine[e.c].name,
                    "{0}'s {1} is out on your {2}. While it sells in the top 100, it lifts your console sales the way your own games do.".localize().format(p.name, q(e.t), mine[e.c].name));
            }
        }
    }

    // ── Licence requests ──────────────────────────────────────────────
    // A friend's console is licensed by request, so the owner has a say in
    // who builds on it. In the platform list the console is greyed out with "Request licence"
    // on it. The owner gets a popup: accept at the standard price, ask for
    // LIC_ASK_FACTOR times as much, or decline. Acceptance pays the standard
    // price at once; a higher price comes back to the buyer as a popup (pay
    // or decline). Requests travel in the buyer's snapshot ("lreq") and the
    // answers in the owner's ("lans"), so either side can be offline when the
    // other acts. A request nobody answers lapses after LIC_LAPSE_WEEKS of the
    // buyer's weeks. Licences bought before requests existed stay valid, and
    // a publishing deal on the owner's console still buys the licence
    // directly (the owner offered the console).
    var LIC_LAPSE_WEEKS = 12, LIC_ASK_FACTOR = 2;
    // Vanilla works out which button was pressed only for a notification
    // with a sourceId; no notification source carries this one.
    var LIC_SOURCE = "acMpLicence";
    var LIC_IMG = (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/licence_handshake.png";
    function licReqs(co) { var f = fl(co); if (!f.acMpLicReq) f.acMpLicReq = {}; return f.acMpLicReq; }
    function licAns(co) { var f = fl(co); if (!f.acMpLicAns) f.acMpLicAns = {}; return f.acMpLicAns; }
    function askPrice(p) { return Math.round((p || 0) * LIC_ASK_FACTOR / 500) * 500; }

    // The newest request for a console, any state, or null.
    function reqFor(co, consoleId) {
        var reqs = licReqs(co), best = null;
        for (var id in reqs) {
            if (!reqs.hasOwnProperty(id) || reqs[id].c !== consoleId) continue;
            if (!best || (reqs[id].t || 0) > (best.r.t || 0)) best = { id: id, r: reqs[id] };
        }
        return best;
    }

    function decide(header, text, options, data) {
        try {
            noticeLog.push({ header: header, text: text, at: Date.now() });
            if (noticeLog.length > 20) noticeLog.shift();
            var co = company();
            if (!co || !co.notifications || typeof Notification === "undefined") return;
            var n = new Notification({ header: header, text: text, type: "Events", options: options, sourceId: LIC_SOURCE, image: LIC_IMG, acLic: data });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }

    // Buyer: sends a request. Returns "" or the reason it could not be sent.
    function requestLicence(consoleId) {
        var co = company();
        if (!co) return "No company.".localize();
        var h = copiesOf(co)[consoleId];
        if (!h || h.licensed) return "";
        var cur = reqFor(co, consoleId);
        if (cur && (cur.r.st === "pending" || cur.r.st === "ask")) return "A request for this console is already open.".localize();
        var price = h.p.licencePrize || 0;
        if ((co.cash || 0) < price) return "Your studio needs {0} for the licence.".localize().format(shortMoney(price));
        var id = "q" + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
        licReqs(co)[id] = { o: h.p.acPeerOwner, on: h.p.acPeerOwnerName || h.p.company || "", c: consoleId, n: h.p.name, p: price,
                            at: Math.floor(co.currentWeek || 0), t: Date.now(), st: "pending" };
        sendNow();
        return "";
    }

    // Vanilla's GameManager.buyPlatform at an agreed price.
    function buyAt(co, r, price) {
        var h = copiesOf(co)[r.c];
        if (!h) return false;
        if (h.licensed) return true;
        if ((co.cash || 0) < price) return false;
        var p = h.p;
        co.adjustCash(-price, p.name + " " + "dev. license".localize(" used as {platformname} dev. license"));
        co.licencedPlatforms.push(p);
        co.availablePlatforms.remove(p);
        p.acPeerFee = price;
        try { UI.updateStatusBar(co); } catch (e) {}
        return true;
    }

    // Buyer side: answers from the owners.
    function settleLicReqs(co, peers) {
        var me = myId(), reqs = licReqs(co), wk = Math.floor(co.currentWeek || 0), changed = false;
        if (!me) return;
        for (var id in reqs) {
            if (!reqs.hasOwnProperty(id) || reqs[id].st !== "pending") continue;
            var r = reqs[id], p = peers[r.o];
            if (!p) {
                r.st = "lapsed";
                notify("Licence for the " + r.n, "{0} has left the room, so your request for a licence for the {1} is closed.".localize().format(r.on, r.n));
                changed = true;
                continue;
            }
            var ans = null, list = st(p).lans || [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].b === me && list[i].id === id) { ans = list[i]; break; }
            if (!ans) {
                if (wk - (r.at || 0) >= LIC_LAPSE_WEEKS) {
                    r.st = "lapsed";
                    notify("Licence for the " + r.n, "{0} has not answered your request for a licence for the {1}. You can send a new one from the platform list.".localize().format(r.on, r.n));
                    changed = true;
                }
                continue;
            }
            changed = true;
            if (ans.st === "ok") {
                if (buyAt(co, r, ans.p)) {
                    r.st = "paid"; r.paid = ans.p;
                    notify("Licence for the " + r.n, "{0} has accepted your request. Your studio has paid {1} and can now make games for the {2}.".localize().format(r.on, shortMoney(ans.p), r.n));
                } else {
                    r.st = "lapsed";
                    notify("Licence for the " + r.n, "{0} has accepted your request, but your studio cannot pay {1} right now. Send a new request when it can.".localize().format(r.on, shortMoney(ans.p)));
                }
            } else if (ans.st === "ask") {
                r.st = "ask"; r.ask = ans.p;
                decide("Licence for the " + r.n,
                    "{0} asks {1} for a licence to make games for the {2}, instead of the standard {3}.".localize().format(r.on, shortMoney(ans.p), r.n, shortMoney(r.p)),
                    ["Pay {0}".localize().format(shortMoney(ans.p)), "Decline".localize()], { k: "counter", id: id });
            } else {
                r.st = "no";
                notify("Licence for the " + r.n, "{0} has declined your request for a licence for the {1}. You can ask again later from the platform list.".localize().format(r.on, r.n));
            }
        }
        if (changed) sendNow();
    }

    // Owner side: one popup per new request, and a notice when a buyer
    // turns down the higher price.
    function answerLicReqs(co, peers) {
        var f = fl(co), me = myId();
        if (!me) return;
        if (!f.acMpLicPrompted) f.acMpLicPrompted = {};
        var ans = licAns(co), mine = {}, lp = co.licencedPlatforms || [];
        for (var i = 0; i < lp.length; i++) if (lp[i] && lp[i].isCustom) mine[lp[i].id] = lp[i];
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var p = peers[pid], list = st(p).lreq || [];
            for (var j = 0; j < list.length; j++) {
                var rq = list[j];
                if (!rq || rq.o !== me || !mine[rq.c]) continue;
                var key = pid + "|" + rq.id, a = ans[key];
                if (rq.st === "pending" && !a && !f.acMpLicPrompted[key]) {
                    f.acMpLicPrompted[key] = 1;
                    decide("Licence request",
                        "{0} wants a licence to make games for your {1}. The standard price is {2}.".localize().format(p.name, mine[rq.c].name, shortMoney(rq.p)),
                        ["Accept ({0})".localize().format(shortMoney(rq.p)), "Ask for {0}".localize().format(shortMoney(askPrice(rq.p))), "Decline".localize()],
                        { k: "req", b: pid, bn: p.name, id: rq.id, cn: mine[rq.c].name, p: rq.p });
                } else if (rq.st === "refused" && a && a.st === "ask" && !a.told) {
                    a.told = 1;
                    notify(p.name + " turned down your price",
                        "{0} did not pay {1} for a licence for your {2}. They can send a new request.".localize().format(p.name, shortMoney(a.p), mine[rq.c].name));
                }
            }
        }
    }

    // A button pressed in one of the popups above (General.notificationShown).
    function onLicChoice(data, idx) {
        var co = company();
        if (!co || !data) return;
        if (data.k === "req") {
            var p = peersById()[data.b], open = false, list = p ? (st(p).lreq || []) : [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === data.id && list[i].st === "pending") open = true;
            if (!open) {
                notify("Licence request", "{0}'s request for a licence for your {1} is no longer open.".localize().format(data.bn, data.cn));
                return;
            }
            var a = { b: data.b, id: data.id, t: Date.now(), st: "no", p: 0 };
            if (idx === 0) { a.st = "ok"; a.p = data.p; }
            else if (idx === 1) { a.st = "ask"; a.p = askPrice(data.p); }
            licAns(co)[data.b + "|" + data.id] = a;
            sendNow();
        } else if (data.k === "counter") {
            var r = licReqs(co)[data.id];
            if (!r || r.st !== "ask") return;
            if (idx === 0 && buyAt(co, r, r.ask)) {
                r.st = "paid"; r.paid = r.ask;
                notify("Licence for the " + r.n, "Your studio has paid {0} to {1} and can now make games for the {2}.".localize().format(shortMoney(r.ask), r.on, r.n));
            } else {
                r.st = "refused";
                if (idx === 0) notify("Licence for the " + r.n, "Your studio cannot pay {0} right now, so the request is closed.".localize().format(shortMoney(r.ask)));
            }
            sendNow();
        }
    }

    // Platform list: a friend's console without a licence is greyed out with
    // the request on it. Rows are matched on the title's own text nodes
    // (other files append hint lines as elements).
    function decoratePicker() {
        var co = company();
        if (!co) return;
        var copies = copiesOf(co), byName = {};
        for (var id in copies) if (copies.hasOwnProperty(id) && !copies[id].licensed) byName[copies[id].p.name] = copies[id].p;
        $(".simplemodal-data").find(".platformButton").each(function () {
            var $row = $(this);
            var name = $.trim($row.find(".platformTitle").first().contents().filter(function () { return this.nodeType === 3; }).text());
            if (byName[name]) licBox($row, byName[name]);
        });
    }
    function licBox($row, p) {
        var co = company(), cur = reqFor(co, p.id), owner = p.acPeerOwnerName || p.company || "", s = cur ? cur.r.st : "", line, btn = "";
        if (s === "pending") line = "Request sent. Waiting for {0}.".localize().format(owner);
        else if (s === "ask") line = "{0} asks {1}. Answer in the notice.".localize().format(owner, shortMoney(cur.r.ask));
        else {
            line = s === "no" ? "{0} declined the last request.".localize().format(owner) : "A licence needs {0}'s approval.".localize().format(owner);
            btn = "Request licence ({0})".localize().format(shortMoney(p.licencePrize));
        }
        // pointer-events: none keeps vanilla's purchase dialog away; the
        // request box takes clicks again.
        $row.addClass("acPeerLicRow").css("pointer-events", "none");
        var $box = $row.children(".acPeerLic");
        if (!$box.length) $box = $('<div class="acPeerLic"></div>').appendTo($row);
        $box.empty().append($('<span class="acPeerLicLine"></span>').text(line));
        if (btn) {
            $('<button class="acPeerLicBtn baseButton orangeButton btn-tm-action"></button>').text(btn).appendTo($box)
                .on("mousedown", function (e) { e.stopPropagation(); })
                .on("click", function (e) {
                    e.stopPropagation();
                    e.preventDefault();
                    var why = requestLicence(p.id);
                    if (why) { $box.find(".acPeerLicLine").text(why).addClass("acPeerLicMsg"); return; }
                    try { Sound.click(); } catch (eS) {}
                    licBox($row, p);
                });
        }
    }

    // ── Publishing deals ──────────────────────────────────────────────
    function dealsOut(co) { var f = fl(co); if (!f.acMpDealsOut) f.acMpDealsOut = {}; return f.acMpDealsOut; }
    function dealsIn(co) { var f = fl(co); if (!f.acMpDealsIn) f.acMpDealsIn = {}; return f.acMpDealsIn; }

    // The newest deal with a friend as publisher, by state. One open offer
    // or game in the works at a time per friend ("open"/"taken"); a
    // finished one ("out") still shows its earnings.
    function latestOut(co, peerId, states) {
        var dout = dealsOut(co), best = null;
        for (var id in dout) {
            if (!dout.hasOwnProperty(id)) continue;
            var d = dout[id];
            if (d.to !== peerId || states.indexOf(d.st) < 0) continue;
            if (!best || (d.at || 0) > (best.d.at || 0)) best = { id: id, d: d };
        }
        return best;
    }
    function activeOut(co, peerId) { return latestOut(co, peerId, ["open", "taken"]); }

    function myOpenConsoles(co) {
        var out = [], lp = co.licencedPlatforms || [], wk = Math.floor(co.currentWeek || 0);
        for (var i = 0; i < lp.length; i++) {
            var p = lp[i];
            if (!p || !p.isCustom || p.saleCancelled || p.soldOut) continue;
            try { if (General.getWeekFromDateString(p.published) > wk) continue; } catch (e) { continue; }
            out.push(p);
        }
        return out;
    }

    // Returns "" or the reason the offer cannot be made.
    function makeOffer(peerId, size, genre, min, plat) {
        var co = company(), m = mp();
        if (!co || !m || m.status().state !== "joined") return "Not connected to a room.".localize();
        var p = peersById()[peerId];
        if (!p) return "That studio is not in the room.".localize();
        var s = st(p);
        if (!s.pubOk) return "{0} cannot take publishing deals yet (they open once a studio can make medium games).".localize().format(p.name);
        if (size !== "medium" && size !== "large") size = "medium";
        if (size === "large" && !s.lg) return "{0} cannot make large games yet.".localize().format(p.name);
        min = Math.max(5, Math.min(9, Math.round(min || 6)));
        if (activeOut(co, peerId)) return "You already have a publishing deal with {0}.".localize().format(p.name);
        var t = terms(size, min);
        if ((co.cash || 0) < t.pay) return "The advance of {0} is more than your cash.".localize().format(shortMoney(t.pay));
        var platName = "";
        if (plat) {
            var own = myOpenConsoles(co).filter(function (c) { return c.id === plat; })[0];
            if (!own) return "That console is not on sale.".localize();
            platName = own.name;
        }
        var f = fl(co);
        f.acMpDealSeq = (f.acMpDealSeq || 0) + 1;
        var id = myId() + "-" + f.acMpDealSeq + "-" + Date.now().toString(36);
        dealsOut(co)[id] = { to: peerId, toName: p.name, size: size, genre: genre || "", min: min, pay: t.pay, pen: t.pen, roy: t.roy,
                             plat: plat || "", platName: platName, st: "open", at: Date.now(), credited: 0 };
        co.adjustCash(-t.pay, "Publishing deal advance".localize());
        sendNow();
        return "";
    }

    function withdraw(id, why) {
        var co = company();
        if (!co) return;
        var d = dealsOut(co)[id];
        if (!d || d.st !== "open") return;
        d.st = "withdrawn";
        d.refunded = true;
        co.adjustCash(d.pay, "Publishing deal refund".localize());
        if (why) notify("Publishing offer withdrawn", "Your publishing offer to {0} has been withdrawn: {1}. The advance of {2} is back.".localize().format(d.toName, why, shortMoney(d.pay)));
        sendNow();
    }

    // An offer nobody can answer any more: the other studio left the room
    // (its row, and the Withdraw link, are gone), or this studio left it.
    // A deal the other studio accepted and then left the room with (Leave,
    // not a dropped connection: an offline studio stays in the room) before
    // releasing the game pays the advance back, since its share and penalty
    // can no longer reach this game. Leaving oneself forfeits the deal.
    function dropOrphanOffers(co, peers, joinedNow) {
        var dout = dealsOut(co), left = !(co.flags && co.flags.acMp);
        for (var id in dout) {
            if (!dout.hasOwnProperty(id)) continue;
            var d = dout[id];
            if (d.st === "open") {
                if (left) withdraw(id, "you left the room".localize());
                else if (joinedNow && !peers[d.to]) withdraw(id, "{0} has left the room".localize().format(d.toName));
            } else if (d.st === "taken" && !left && joinedNow && !peers[d.to]) {
                d.st = "cancelled";
                if (!d.refunded) { d.refunded = true; co.adjustCash(d.pay, "Publishing deal refund".localize()); }
                notify(d.toName + " left the room",
                    "{0} has left the room before releasing the game for your publishing deal. The advance of {1} has been paid back.".localize().format(d.toName, shortMoney(d.pay)));
                sendNow();
            }
        }
    }

    // loc: translated for the Multiplayer window; notices keep the English.
    function dealText(d, loc) {
        if (loc) {
            var parts = [sizeLabel(d.size)];
            if (d.genre) parts.push(genreName(d.genre));
            if (d.platName) parts.push("on the {0}".localize().format(d.platName));
            parts.push("minimum score {0}".localize().format(d.min));
            return parts.join(", ");
        }
        return sizeLabel(d.size) + (d.genre ? ", " + genreName(d.genre) : "") + (d.platName ? ", on the " + d.platName : "") + ", minimum score " + d.min;
    }

    // Publisher side: book what the developer's snapshot reports.
    function settleOut(co, peers) {
        var dout = dealsOut(co), me = myId();
        if (!me) return;
        for (var id in dout) {
            if (!dout.hasOwnProperty(id)) continue;
            var d = dout[id];
            if (d.st === "cancelled") continue;
            var p = peers[d.to];
            if (!p) continue;
            var din = st(p).din || [], e = null;
            for (var i = 0; i < din.length; i++) if (din[i] && din[i].id === id && din[i].f === me) { e = din[i]; break; }
            if (!e) continue;
            if (!d.taken) {
                d.taken = true;
                // Withdrawn while the other studio accepted: the advance it
                // received has to come from here after all.
                if (d.refunded) { d.refunded = false; co.adjustCash(-d.pay, "Publishing deal advance".localize()); }
                d.st = "taken";
                var acc = "{0} has accepted your publishing deal ({1}) and started work. You receive {2}% of the game's sales once it is out.";
                notify(p.name + " accepted your deal", acc.localize().format(p.name, dealText(d, translated(acc)), Math.round(PUB_SHARE * 100)));
            }
            if (e.st === "cancelled") {
                if (!d.refunded) { d.refunded = true; co.adjustCash(d.pay, "Publishing deal refund".localize()); }
                d.st = "cancelled";
                notify(p.name + " cancelled the deal", "{0} has cancelled the game for your publishing deal. The advance of {1} has been paid back.".localize().format(p.name, shortMoney(d.pay)));
                continue;
            }
            if ((e.st === "done" || e.st === "failed") && !d.outSeen) {
                d.outSeen = true;
                d.st = "out";
                d.title = e.t;
                d.score = e.sc;
                var txt = "{0} has finished {1} with a score of {2}.".localize().format(p.name, q(e.t), dec1(e.sc));
                if (e.st === "failed") {
                    if (!d.penIn) { d.penIn = true; co.adjustCash(d.pen, "Contract penalty".localize()); }
                    txt += " " + "That is below the minimum of {0}, so {1} has paid you the penalty of {2}.".localize().format(d.min, p.name, shortMoney(d.pen));
                }
                txt += " " + "Your {0}% of its sales comes in every week while it sells.".localize().format(Math.round(PUB_SHARE * 100));
                notify("Published: " + e.t, txt);
            }
            var owed = Math.floor(PUB_SHARE * (e.g || 0)) - (d.credited || 0);
            if (owed > 0) {
                d.credited = (d.credited || 0) + owed;
                co.adjustCash(owed, "{0} (published)".localize().format(e.t || "Publishing".localize()));
            }
        }
    }

    // Developer side: new offers get one notice each.
    function noticeOffers(co, peers) {
        var f = fl(co), me = myId();
        if (!me) return;
        if (!f.acMpOffersSeen) f.acMpOffersSeen = {};
        var list = offersForMe(co, peers);
        for (var i = 0; i < list.length; i++) {
            var o = list[i].o, p = list[i].p;
            if (f.acMpOffersSeen[o.id]) continue;
            f.acMpOffersSeen[o.id] = 1;
            var offer = "{0} offers to publish your next game: {1}. You get {2} up front and {3}% royalties, and {0} receives {4}% of the sales. Open Find Publishing Deal to accept it.";
            notify("Publishing offer from " + p.name, offer.localize().format(p.name, dealText({ size: o.s, genre: o.g, platName: o.pln, min: o.m }, translated(offer)),
                shortMoney(o.pay), Math.round(o.roy * 100), Math.round(PUB_SHARE * 100)));
        }
    }

    function offersForMe(co, peers) {
        var out = [], me = myId(), din = dealsIn(co);
        if (!me) return out;
        peers = peers || peersById();
        for (var pid in peers) {
            if (!peers.hasOwnProperty(pid) || pid === me) continue;
            var offers = st(peers[pid]).offers || [];
            for (var i = 0; i < offers.length; i++) {
                var o = offers[i];
                if (o && o.to === me && !din[o.id]) out.push({ o: o, p: peers[pid] });
            }
        }
        return out;
    }

    function hash(s) {
        var h = 0;
        for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) & 0xffff;
        return h;
    }

    function toContract(co, o, p) {
        var c = {
            id: SOURCE_ID, refNumber: hash(o.id), type: "gameContract",
            name: "Any Topic".localize() + " / " + (o.g ? genreName(o.g) : "Any Genre".localize()),
            description: "Publisher: {0}".localize().format(p.name),
            publisher: p.name, genre: o.g || undefined, gameSize: o.s,
            minScore: o.m, payment: o.pay, penalty: o.pen, royaltyRate: o.roy,
            acDealId: o.id, acFrom: p.id, acFromName: p.name, acPlatform: o.pl || undefined
        };
        if (o.pl) {
            var h = copiesOf(co)[o.pl];
            c.acPlatformName = o.pln;
            if (!h || !h.licensed) {
                c.disabled = true;
                // Vanilla's own route for a contract platform without a
                // licence: buy it, then start the contract.
                if (h) c.tryEnable = function (cb) { UI.buyPlatform(h.p.name, cb); return false; };
            }
        }
        if (o.s === "large" && !(typeof co.canDevelopLargeGames === "function" && co.canDevelopLargeGames())) c.disabled = true;
        return c;
    }

    // ── Vanilla hooks ─────────────────────────────────────────────────
    function install() {
        if (typeof ProjectContracts === "undefined" || ProjectContracts[SOURCE_ID]) return;
        ProjectContracts[SOURCE_ID] = {
            id: SOURCE_ID, type: "gameContract",
            isAvailable: function () { return !!mp(); },
            getContract: function (co) {
                var list = offersForMe(co);
                return list.map(function (x) { return toContract(co, x.o, x.p); });
            },
            complete: function (co, success, contract) {
                try {
                    var d = dealsIn(co)[contract.acDealId];
                    if (!d) return;
                    var g = findGame(co, d.gameId);
                    d.st = success ? "done" : "failed";
                    d.title = g ? g.title : (d.title || "");
                    d.score = g ? Math.round(avgScore(g) * 100) / 100 : 0;
                    var from = contract.acFromName || d.fromName || "The publisher".localize();
                    if (success) {
                        notify("Publisher", "{0} is happy with {1}. Your royalties keep coming in for as long as it sells.".localize().format(from, q(d.title)));
                    } else {
                        co.adjustCash(-(contract.penalty || 0), "contract penalty".localize("heading"));
                        notify("Publisher", "{0} expected a score of at least {1} for {2}. The penalty of {3} has been paid to them.".localize().format(from, contract.minScore, q(d.title), shortMoney(contract.penalty)));
                    }
                    sendNow();
                } catch (e) {}
            }
        };
        // Vanilla's card shows a contract platform only when it is in
        // Platforms.allPlatforms; a deal on a friend's console gets its
        // image and name here, with vanilla's red "(no license)" when this
        // studio has no licence yet. The cards carry their index into the
        // contract list (.cardId), which is rebuilt the same way.
        var origMenu = UI.showFindContractWorkMenu;
        UI.showFindContractWorkMenu = function () {
            var r = origMenu.apply(this, arguments);
            try {
                var co = company();
                if (co && GameManager.uiSettings.selectedContractType === "gameContract") {
                    var list = ProjectContracts.getAvailable(co, "gameContract"), copies = copiesOf(co);
                    $("#findContractWorkWindow .cardId").each(function () {
                        var c = list[parseInt($(this).text(), 10)];
                        if (!c || !c.acPlatform) return;
                        var h = copies[c.acPlatform], $card = $(this).parent();
                        var label = h ? h.p.name + (h.licensed ? "" : " (no license)".localize()) : "{0} (not on sale in your game yet)".localize().format(c.acPlatformName || "");
                        if (h) $card.find(".contract.platform").attr("src", Platforms.getPlatformImage(h.p, co.currentWeek));
                        $card.find(".contract.platformLabel").text(label).toggleClass("red", !(h && h.licensed));
                    });
                }
            } catch (e) {}
            return r;
        };
        // Friends' offers first in the list.
        var origAvail = ProjectContracts.getAvailable;
        ProjectContracts.getAvailable = function (co, type) {
            var list = origAvail.apply(this, arguments);
            if (type !== "gameContract" || !list || !list.length) return list;
            var mine = [], rest = [];
            for (var i = 0; i < list.length; i++) (list[i] && list[i].acDealId ? mine : rest).push(list[i]);
            return mine.concat(rest);
        };
        GDT.on(GDT.eventKeys.gameplay.contractStarted, function (data) {
            try {
                var c = data && data.contract, co = company();
                if (!c || !c.acDealId || !co) return;
                // startContract defines the game (_setContractRequirements)
                // before it fires this event.
                var g = co.currentGame;
                dealsIn(co)[c.acDealId] = { from: c.acFrom, fromName: c.acFromName, st: "accepted", size: c.gameSize, min: c.minScore,
                                             pay: c.payment, pen: c.penalty, roy: c.royaltyRate, at: Date.now(),
                                             gameId: (g && g.flags && g.flags.acPeerDeal === c.acDealId) ? g.id : undefined };
                sendNow();
            } catch (e) {}
        });
        var origReq = GameManager._setContractRequirements;
        GameManager._setContractRequirements = function (game) {
            var r = origReq.apply(this, arguments);
            try {
                var c = GameManager.currentContract, co = company();
                if (c && c.acDealId && co && game) {
                    if (!game.flags) game.flags = {};
                    game.flags.acPeerDeal = c.acDealId;
                    var d = dealsIn(co)[c.acDealId];
                    if (d) d.gameId = game.id;
                    if (c.acPlatform) {
                        var p = (co.licencedPlatforms || []).first(function (x) { return x && x.id === c.acPlatform; });
                        if (p) { game.platforms = [p]; game.flags.lockedSettings.platform = true; }
                    }
                }
            } catch (e) {}
            return r;
        };
        var origCancel = GameManager.contractCancelled;
        GameManager.contractCancelled = function () {
            try {
                var c = GameManager.currentContract, co = company();
                if (c && c.acDealId && co) {
                    var d = dealsIn(co)[c.acDealId];
                    if (d) d.st = "cancelled";
                }
            } catch (e) {}
            var r = origCancel.apply(this, arguments);
            sendNow();
            return r;
        };
        var origPick = UI.pickPlatformClick;
        UI.pickPlatformClick = function () {
            var r = origPick.apply(this, arguments);
            try { decoratePicker(); } catch (e) {}
            return r;
        };
        var origShown = General.notificationShown;
        General.notificationShown = function (n, idx) {
            var r = origShown.apply(this, arguments);
            try { if (n && n.acLic && idx !== undefined) onLicChoice(n.acLic, idx); } catch (e) {}
            return r;
        };
        // The fee paid is kept: the copy's price follows the owner's console.
        var origBuy = GameManager.buyPlatform;
        GameManager.buyPlatform = function (p) {
            if (p && p.acPeerOwner) p.acPeerFee = p.licencePrize || 0;
            var r = origBuy.apply(this, arguments);
            if (p && p.acPeerOwner) sendNow();
            return r;
        };
        // A friend's charting game on this studio's console lifts its sales
        // like its own (vanilla: the best (101 - rank) / 100 of the studio's
        // games in the top 100 on the console).
        var origAnomaly = Sales.getSalesAnomalyForConsole;
        Sales.getSalesAnomalyForConsole = function (a, b) {
            var d = origAnomaly.apply(this, arguments);
            try {
                var peers = peersById(), me = myId(), best = 0;
                for (var pid in peers) {
                    if (!peers.hasOwnProperty(pid)) continue;
                    var pc = st(peers[pid]).pc || [];
                    for (var i = 0; i < pc.length; i++) {
                        var e = pc[i];
                        if (e && e.o === me && e.c === b.id && e.rk > 0 && e.rk <= 100) best = Math.max(best, (101 - e.rk) / 100);
                    }
                }
                if (best > 0) {
                    var own = 0, wk = Math.floor(a.currentWeek);
                    var log = a.gameLog || [];
                    for (var g = 0; g < log.length; g++) {
                        var gm = log[g];
                        if (!gm || gm.soldOut || !(wk > gm.releaseWeek) || !(gm.currentSalesRank > 0 && gm.currentSalesRank <= 100)) continue;
                        if (!gm.platforms || !gm.platforms.some(function (x) { return x && x.id === b.id; })) continue;
                        own = Math.max(own, (101 - gm.currentSalesRank) / 100);
                    }
                    if (best > own) d += best - own;
                }
            } catch (e) {}
            return d;
        };
    }

    // ── Settling ──────────────────────────────────────────────────────
    function tick() {
        var co = company(), m = mp();
        if (!co || !m || !co.availablePlatforms || !co.licencedPlatforms) return;
        var joinedNow = m.status().state === "joined";
        var peers = peersById();
        try { dropOrphanOffers(co, peers, joinedNow); } catch (e0) {}
        try { retireGoneCopies(co, peers, joinedNow); } catch (e7) {}
        if (!joinedNow && !m.hasPeers()) return;
        try { syncCopies(co, peers); } catch (e1) {}
        try { settleConsoles(co, peers); } catch (e2) {}
        try { settleLicReqs(co, peers); } catch (e5) {}
        try { answerLicReqs(co, peers); } catch (e6) {}
        try { settleOut(co, peers); } catch (e3) {}
        try { noticeOffers(co, peers); } catch (e4) {}
    }
    var tickTimer = null;
    function scheduleTick() {
        if (tickTimer) return;
        tickTimer = setTimeout(function () { tickTimer = null; tick(); }, 300);
    }

    // ── Multiplayer window (mpWindow.js) ──────────────────────────────
    // Extra lines for a studio's row: its console and the deal between the
    // two studios. Links carry data-act/data-id for action().
    function link(act, id, label) { return '<span class="acMpPeerGames acMpDealAct" data-act="' + act + '" data-id="' + esc(id) + '">' + esc(label) + '</span>'; }
    function peerHtml(p) {
        var co = company();
        if (!co) return "";
        var s = st(p), html = "", copies = copiesOf(co);
        var cons = (s.cons || []).filter(function (c) { return c && !c.off; });
        for (var i = 0; i < cons.length; i++) {
            var c = cons[i], h = copies[c.id], line, rq = h && !h.licensed ? reqFor(co, c.id) : null, rs = rq ? rq.r.st : "";
            if (h && h.licensed) line = "Console: {0}, licensed".localize().format(c.n);
            else if (rs === "pending") line = "Console: {0}, licence requested".localize().format(c.n);
            else if (rs === "ask") line = "Console: {0}, {1} asks {2} for a licence".localize().format(c.n, p.name, shortMoney(rq.r.ask));
            else if (h) line = "Console: {0}, request a licence in a new game's platform list".localize().format(c.n);
            else line = "Console: {0}, not on sale in your year yet".localize().format(c.n);
            html += '<div class="acMpPeerLast">' + esc(line) + '</div>';
        }
        var a = latestOut(co, p.id, ["open", "taken", "out"]), dl = "";
        if (a && a.d.st === "open") {
            dl = esc("Your offer: {0}, advance {1} paid".localize().format(dealText(a.d, true), shortMoney(a.d.pay))) + link("withdraw", a.id, "Withdraw".localize());
        } else if (a && a.d.st === "taken") {
            dl = esc("Publishing deal: {0} is making the game".localize().format(p.name));
        } else {
            if (a) dl = esc("Published {0}: your share so far {1}".localize().format(q(a.d.title || ""), shortMoney(a.d.credited || 0)));
            if (s.pubOk) dl += link("offer", p.id, "Offer publishing deal".localize()).replace("acMpDealAct", "acMpDealAct" + (dl ? "" : " acMpDealLead"));
        }
        var mine = offersForMe(co).filter(function (x) { return x.p.id === p.id; })[0];
        if (mine) dl += (dl ? " " : "") + esc("Offer to you: {0}. Accept it under Find Publishing Deal.".localize().format(dealText({ size: mine.o.s, genre: mine.o.g, platName: mine.o.pln, min: mine.o.m }, true)));
        if (dl) html += '<div class="acMpPeerLast acMpDealLine">' + dl + '</div>';
        return html;
    }

    var formFor = null;
    function renderTerms($f) {
        var t = terms($f.find(".acMpDealSize").val(), parseInt($f.find(".acMpDealMin").val(), 10));
        $f.find(".acMpDealTerms").text("Advance (paid now): {0} · Penalty below the minimum: {1} · Their royalties: {2}% · Your share: {3}% of sales"
            .localize().format(shortMoney(t.pay), shortMoney(t.pen), Math.round(t.roy * 100), Math.round(PUB_SHARE * 100)));
    }
    function openForm($body, peerId) {
        var co = company(), p = peersById()[peerId];
        if (!co || !p) return;
        formFor = peerId;
        var $f = $body.find(".acMpDealForm");
        var genres = '<option value="">' + esc("Any".localize()) + '</option>';
        try { GameGenre.getAll().forEach(function (g) { genres += '<option value="' + esc(g.id) + '">' + esc(g.name) + '</option>'; }); } catch (e) {}
        var plats = '<option value="">' + esc("Any".localize()) + '</option>';
        myOpenConsoles(co).forEach(function (c) { plats += '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; });
        var mins = "";
        for (var m = 5; m <= 9; m++) mins += '<option value="' + m + '"' + (m === 6 ? " selected" : "") + '>' + m + '</option>';
        $f.html('<div class="acMpLabel">' + esc("Publishing deal for {0}".localize().format(p.name)) + '</div>' +
            '<div class="acMpDealGrid">' +
            '<label><span>' + esc("Game size".localize()) + '</span><select class="acMpDealSize"><option value="medium">' + esc(sizeLabel("medium")) + '</option>' +
                (st(p).lg ? '<option value="large">' + esc(sizeLabel("large")) + '</option>' : '') + '</select></label>' +
            '<label><span>' + esc("Genre".localize()) + '</span><select class="acMpDealGenre">' + genres + '</select></label>' +
            '<label><span>' + esc("Minimum score".localize()) + '</span><select class="acMpDealMin">' + mins + '</select></label>' +
            '<label><span>' + esc("Platform".localize()) + '</span><select class="acMpDealPlat">' + plats + '</select></label>' +
            '</div><div class="acMpDealTerms"></div>' +
            '<div class="acMpDealBtns"><button class="acMpDealMake acMpSmall baseButton orangeButton btn-tm-action">' + esc("Make offer".localize()) + '</button>' +
            '<button class="acMpDealCancel acMpSmall baseButton whiteButton btn-tm-action btn-tm-action-light">' + esc("Cancel".localize()) + '</button></div>' +
            '<div class="acMpDealMsg"></div>');
        $f.find("select").on("change", function () { renderTerms($f); });
        $f.find(".acMpDealMake").on("click", function () {
            var why = makeOffer(peerId, $f.find(".acMpDealSize").val(), $f.find(".acMpDealGenre").val(),
                parseInt($f.find(".acMpDealMin").val(), 10), $f.find(".acMpDealPlat").val());
            if (why) { $f.find(".acMpDealMsg").text(why); return; }
            closeForm($body);
        });
        $f.find(".acMpDealCancel").on("click", function () { closeForm($body); });
        renderTerms($f);
        $body.addClass("acMpDealOpen");
    }
    // mpWindow.js re-renders and re-centres on "acMpDealsChanged".
    function closeForm($body) {
        formFor = null;
        $body.removeClass("acMpDealOpen").find(".acMpDealForm").empty();
        $body.trigger("acMpDealsChanged");
    }
    // Called by mpWindow.js for a click on a .acMpDealAct link.
    function action(act, id, $body) {
        if (act === "offer") openForm($body, id);
        else if (act === "withdraw") withdraw(id);
    }

    window.ACM = window.ACM || {};
    ACM.mpDeals = {
        PUB_SHARE: PUB_SHARE,
        terms: terms, licenceFor: licenceFor, makeOffer: makeOffer, withdraw: withdraw,
        requestLicence: requestLicence, askPrice: askPrice, LIC_LAPSE_WEEKS: LIC_LAPSE_WEEKS,
        licRequests: function () { var co = company(); return co ? licReqs(co) : {}; },
        licAnswers: function () { var co = company(); return co ? licAns(co) : {}; },
        offersForMe: function () { var co = company(); return co ? offersForMe(co).map(function (x) { return toContract(co, x.o, x.p); }) : []; },
        tick: tick, peerHtml: peerHtml, action: action, closeForm: closeForm,
        formOpenFor: function () { return formFor; },
        notices: function () { return noticeLog.slice(); }
    };

    var hook = setInterval(function () {
        var m = mp();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(hook);
        m.addPart(function (co) { return part(co); });
        m.onChange(scheduleTick);
    }, 200);
    GDT.on(GDT.eventKeys.mod.allLoaded, function () { try { install(); } catch (e) {} });
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { tick(); });
})();
