// ******************************************************************************************
// FILE: mpMarket.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// One market for the studios in a multiplayer room.
//
// 1. Shared trends. Vanilla's GameTrends gives every company its own trends
//    from its own random numbers: a trend lasts 24 to 36 weeks, is always
//    followed by a period without one, and after such a period a new trend
//    comes with even odds (genre 50 %, new topics 20 %, audience 25 %, strange
//    combinations 4 %; none in the garage). In a room every game takes its
//    trend from one schedule derived from the room code, on the absolute week
//    scale of the New Year sync (multiplayer.js absWeekOf), so two studios at
//    the same date see the same trend whatever their pace. The schedule keeps
//    vanilla's rules and code_after.js's 48-week genre trends from displayed
//    year 20. A studio that cannot use the trend has none: an audience trend
//    before Target Audience is researched, a Casual trend before Casual Games
//    (vanilla never picks those for it either). The Market Analysis notices
//    use vanilla's own texts, so the game translates them.
//
// 2. A bidding war for the film star (lateEvents.js, A Star Wants In). When
//    a studio in a room signs Dex Calloway, the others with a large or AAA
//    game in development from displayed year 15 get an offer to outbid it.
//    A bid is at least RAISE_MIN over the current price, or RAISE_CASH of the
//    bidder's cash when that is more, so a rich studio cannot win with a token
//    raise, and every studio can raise MAX_RAISES times, which keeps the war
//    to a few popups. Each bid is paid at once; an outbid studio gets its money back
//    and loses the star's hype, and can raise again while it has raises
//    left. Once the holder's game is released (or trashed) the war is over.
//    Money moves only in each studio's own game, by reading the others'
//    snapshots ("star"), as mpDeals.js does, so nobody has to be online at
//    the same moment and the relay is unchanged.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    var YEAR = 48;
    var GENRES = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"];
    var AUDIENCES = ["young", "everyone", "mature"];
    // code_after.js: genre trends last 48 weeks from displayed year 20.
    var LONG_YEAR = 20;

    var STAR_NAME = "Dex Calloway";
    var STAR_SOURCE = "allconsoles2026-star-bid";
    var STAR_YEAR = 15, STAR_HYPE = 100;
    var MAX_RAISES = 2, RAISE_MIN = 0.3, RAISE_CASH = 0.05;

    function company() { return (typeof GameManager !== "undefined" && GameManager.company) || null; }
    function fl(co) { if (!co.flags) co.flags = {}; return co.flags; }
    function mp() { return (window.ACM && ACM.mp) || null; }
    function roomOf(co) { var a = co && co.flags && co.flags.acMp; return a && a.room ? String(a.room) : ""; }
    // The save's studio id: the relay's id for this studio, known offline too.
    function myId(co) { var a = co && co.flags && co.flags.acMp; return a && a.id ? String(a.id) : ""; }
    function money(v) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(Math.round(v || 0)); } catch (e) {}
        return String(Math.round(v || 0));
    }
    function round50k(v) { return Math.round(v / 5E4) * 5E4; }
    function yearOf(co) { try { return co.getCurrentDate().year; } catch (e) { return 0; } }
    function sendNow() { try { var m = mp(); if (m) m.sendStateNow(); } catch (e) {} }

    // multiplayer.js absOffset: prologue saves count from raw week 0, older
    // saves from Y1, on one scale; the displayed year is floor(abs / 48).
    function absWeek(co) {
        var off = YEAR;
        try { if (window.ACM && typeof ACM.getPrologueWeeks === "function") off = YEAR - (ACM.getPrologueWeeks(co) || 0); } catch (e) {}
        return Math.max(0, Math.floor(((co && co.currentWeek) || 0) + off));
    }

    // ── Shared trends ─────────────────────────────────────────────────
    function imul(a, b) {
        if (Math.imul) return Math.imul(a, b);
        var ah = (a >>> 16) & 0xffff, al = a & 0xffff, bh = (b >>> 16) & 0xffff, bl = b & 0xffff;
        return ((al * bl) + (((ah * bl + al * bh) << 16) >>> 0)) | 0;
    }
    // FNV-1a with a final mix: the same number in every game for the same text.
    function hash(s) {
        var h = 0x811c9dc5;
        for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = imul(h, 0x01000193); }
        h ^= h >>> 16; h = imul(h, 0x85ebca6b); h ^= h >>> 13; h = imul(h, 0xc2b2ae35); h ^= h >>> 16;
        return h >>> 0;
    }
    function rand(seed, i, salt) { return hash(seed + "|" + i + "|" + salt) / 4294967296; }

    // Segments [s, e) in absolute weeks, built forward as far as asked.
    var schedules = {};
    function segmentAt(seed, abs) {
        var c = schedules[seed];
        if (!c) c = schedules[seed] = { segs: [], t: 0, i: 0, prev: null };
        while (c.t <= abs) {
            var i = c.i, cur = null;
            if (c.prev === null && rand(seed, i, "go") >= 0.5) {
                var l = rand(seed, i, "type");
                if (l <= 0.5) cur = { type: "genre", genre: GENRES[Math.floor(rand(seed, i, "genre") * GENRES.length)] };
                else if (l <= 0.7) cur = { type: "newTopics" };
                else if (l <= 0.95) cur = { type: "audience", audience: AUDIENCES[Math.floor(rand(seed, i, "audience") * AUDIENCES.length)] };
                else if (l >= 0.96) cur = { type: "strangeCombos" };
            }
            var len = 24 + Math.floor(12 * rand(seed, i, "len"));
            if (cur && cur.type === "genre" && Math.floor(c.t / YEAR) >= LONG_YEAR) len = YEAR;
            c.segs.push({ i: i, s: c.t, e: c.t + len, trend: cur });
            c.prev = cur;
            c.t += len;
            c.i++;
        }
        var lo = 0, hi = c.segs.length - 1;
        while (lo < hi) {
            var mid = (lo + hi + 1) >> 1;
            if (c.segs[mid].s <= abs) lo = mid; else hi = mid - 1;
        }
        return c.segs[lo];
    }

    function genreOf(co, id) {
        try {
            var av = General.getAvailableGenres(co) || [];
            for (var k = 0; k < av.length; k++) if (av[k] && av[k].id === id) return av[k];
        } catch (e) {}
        return null;
    }
    // The trend object vanilla's GameTrends would store, or null when this
    // studio has no use for the room's trend.
    function trendFor(co, t) {
        if (!t || (co.currentLevel || 1) === 1) return null;
        try {
            if (t.type === "genre") {
                var g = genreOf(co, t.genre);
                return g ? { type: "genre", genre: g.id, label: "Popular genre: ".localize() + g.name } : null;
            }
            if (t.type === "newTopics") return { type: "newTopics", label: "Popular: New topics".localize() };
            if (t.type === "audience") {
                if (typeof co.canSetTargetAudience !== "function" || !co.canSetTargetAudience()) return null;
                return { type: "audience", audience: t.audience, label: "Strong audience: ".localize() + General.getAudienceLabel(t.audience) };
            }
            if (t.type === "strangeCombos") return { type: "strangeCombos", strength: 1, label: "Trend: Strange combinations".localize() };
        } catch (e) {}
        return null;
    }
    function sameTrend(a, b) {
        if (!a || !b) return !a && !b;
        return a.type === b.type && (a.genre || "") === (b.genre || "") && (a.audience || "") === (b.audience || "");
    }

    // Vanilla's Market Analysis texts (GameTrends, closure f).
    var STRANGE_TEXT = "Analysts have observed a strange trend lately where players around the world seem to have developed a curious taste for unusual games.{n}As one player put it: 'Sometimes you just want to play something unique. A game based on an idea that's not the usual Military/Action game or Fantasy/RPG just to name two examples.\nI really hope companies bring some unique games to market soon. I would definitely prefer them right now.'{n}This new trend promises to bring an interesting challenge to game developers as topic/genre combinations which used to work well will suddenly be less favorable while more outlandish ideas might flourish.";
    function marketNotice(co, prev, cur, seed, seg) {
        var text = "";
        try {
            if (prev && !cur) text = "It seems that the market has normalized again with no particular strong trends at the moment.".localize();
            else if (cur && cur.type === "genre") {
                var g = genreOf(co, cur.genre);
                text = (rand(seed, seg.i, "text") < 0.5 ? "It seems that {0} games are especially popular at the moment." : "There is a clear trend towards {0} games recently.")
                    .localize().format(g ? g.name : cur.genre);
            } else if (cur && cur.type === "newTopics") text = "It seems that the market responds particularly well to games with new topics at the moment.".localize();
            else if (cur && cur.type === "strangeCombos") text = STRANGE_TEXT.localize();
            if (text && co.notifications && typeof Notification !== "undefined")
                co.notifications.push(new Notification("Market Analysis".localize("heading"), text, { type: NotificationType.IndustryNews }));
        } catch (e) {}
    }

    // Sets this game's trend to the room's. Returns false outside a room.
    function syncTrend(co, silent) {
        var seed = roomOf(co);
        if (!seed) return false;
        var f = fl(co), tr = f.trends || (f.trends = {});
        var abs = absWeek(co), seg = segmentAt(seed, abs), want = trendFor(co, seg.trend), cur = tr.currentTrend || null;
        if (!sameTrend(cur, want)) {
            tr.currentTrend = want;
            if (!silent) marketNotice(co, cur, want, seed, seg);
        }
        // Read by nothing in a room (updateTrends is replaced); kept so a
        // save that leaves the room hands vanilla a sensible expiry.
        var spw = (typeof GameManager !== "undefined" && GameManager.SECONDS_PER_WEEK) || 4;
        tr.expireBy = (GameManager.gameTime || 0) + Math.max(1, seg.e - abs) * spw * 1000;
        return true;
    }

    function installTrends() {
        if (typeof GameTrends === "undefined" || typeof GameTrends.updateTrends !== "function" || GameTrends.updateTrends._acRoom) return;
        var orig = GameTrends.updateTrends;
        var w = function (co) {
            try { if (co && roomOf(co) && syncTrend(co, false)) return; } catch (e) {}
            return orig.apply(this, arguments);
        };
        w._acRoom = true;
        GameTrends.updateTrends = w;
    }

    // ── The bidding war for the star ──────────────────────────────────
    // company.flags.acStarBid: this studio's part in the latest war,
    // { w: war id, st: "hold" | "out" | "pass" | "done", p: price paid (or
    // last paid), n: raises used, gid/gt: the game, t: time of the bid }.
    // "done" = the game left development with the star: released, or
    // trashed while holding him. Either ends the war. company.flags.acStarSeen: wars this
    // studio has been told about.
    function peerList() { var m = mp(); try { return m ? m.getPeers() : []; } catch (e) { return []; } }
    function stOf(p) { return (p && p.state) || {}; }

    function entriesOf(co, w) {
        var out = [], e = fl(co).acStarBid;
        if (e && e.w === w) out.push({ id: myId(co), me: true, name: co.name || "", st: e.st, p: e.p || 0, t: e.t || 0, n: e.n || 0 });
        var ps = peerList(), me = myId(co);
        for (var i = 0; i < ps.length; i++) {
            var s = stOf(ps[i]).star;
            if (s && s.w === w && ps[i].id !== me) out.push({ id: ps[i].id, name: ps[i].name, st: s.st, p: s.p || 0, t: s.t || 0, n: s.n || 0, gt: s.gt || "" });
        }
        return out;
    }
    function byBid(a, b) { return (b.p - a.p) || (a.t - b.t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); }
    // A released (or trashed) game ends the war: the studio that had him
    // then keeps him, whatever has been bid since. Otherwise the highest
    // bid holds him.
    function topOf(list) {
        var done = list.filter(function (x) { return x.st === "done"; });
        if (done.length) return done.sort(byBid)[0];
        var live = list.filter(function (x) { return x.st === "hold"; });
        return live.length ? live.sort(byBid)[0] : null;
    }
    function nextPrice(price, cash) {
        var p = Math.max(price * (1 + RAISE_MIN), price + Math.max(0, cash || 0) * RAISE_CASH);
        p = round50k(p);
        return p > price ? p : price + 5E4;
    }
    // The game the star could join: a large or AAA game in development from
    // displayed year 15, without a star.
    function starGame(co) {
        if (yearOf(co) < STAR_YEAR) return null;
        var g = co.currentGame;
        if (!g || !g.flags || (g.gameSize !== "large" && g.gameSize !== "aaa")) return null;
        if (g.flags.isExtensionPack || g.flags.contractId || g.flags.acStar) return null;
        return g;
    }

    function decide(co, header, text, options, data) {
        try {
            var n = new Notification({ header: header, text: text, type: "Events", image: allconsoles2026_modPath + "/images/notifications/star_offer.png",
                options: options, sourceId: STAR_SOURCE, acStarBid: data });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }
    function notice(co, header, text) {
        try {
            var n = new Notification({ header: header, text: text, type: "Default" });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }
    function times(n) { return n === 1 ? "once".localize("raise count") : n === 2 ? "twice".localize("raise count") : "{0} times".localize("raise count").format(n); }
    function raisesText(left) {
        return left === 1 ? "This would be our last raise.".localize() : "We can raise {0} more.".localize().format(times(left));
    }

    // The signer: the star was signed in a room, so the others hear of it.
    function openWar(co, g) {
        var me = myId(co);
        if (!me || !g || !g.flags || !g.flags.acStar) return;
        var w = me + ":" + Date.now().toString(36);
        g.flags.acStarWar = w;
        fl(co).acStarBid = { w: w, st: "hold", p: g.flags.acStar, n: 0, gid: g.id, gt: g.title || "", t: Date.now() };
        sendNow();
    }

    function released(co, gid) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) if (log[i] && log[i].id === gid) return true;
        return false;
    }

    function removeStar(co, e) {
        var g = co.currentGame;
        if (!g || g.id !== e.gid || !g.flags || g.flags.acStarWar !== e.w) return "";
        var hype = typeof g.flags.acStarHype === "number" ? g.flags.acStarHype : STAR_HYPE;
        delete g.flags.acStar;
        delete g.flags.acStarWar;
        delete g.flags.acStarHype;
        if (typeof g.hypePoints === "number") g.hypePoints = Math.max(0, g.hypePoints - hype);
        return g.title || "";
    }

    // Outbid, or the war ended in another studio's game: the money comes
    // back and the star leaves this studio's game.
    function lose(co, e, top) {
        co.adjustCash(e.p, STAR_NAME);
        var title = removeStar(co, e) || e.gt || "";
        e.st = "out";
        e.lostTo = top.id;
        var back = "We get our {0} cr. back, and the hype he brought to {1} fades.".localize().format(money(e.p), title);
        if (top.st === "done") {
            notice(co, top.name + " keeps the star",
                "{0} finished {1} with {2} before our offer could change anything, so the star stays with them.".localize().format(top.name, top.gt || "their game".localize(), STAR_NAME) + " " + back);
            return;
        }
        var g = starGame(co), next = nextPrice(top.p, co.cash), left = MAX_RAISES - (e.n || 0);
        var head = "{0} has offered {1} cr. for {2}, and his agent took it.".localize().format(top.name, money(top.p), STAR_NAME) + " " + back;
        if (g && g.id === e.gid && left > 0 && (co.cash || 0) >= next) {
            decide(co, top.name + " outbids you",
                head + "\n\n" + "We can win him back for {0} cr.".localize().format(money(next)) + " " + raisesText(left) + " " + "If we let him go, {0} pays the full price.".localize().format(top.name),
                ["Raise to {0} cr.".localize().format(money(next)), "Let him go".localize()],
                { k: "outbid", w: e.w, p: next });
        } else {
            var why = left <= 0 ? "We have used both our raises.".localize() :
                (!g || g.id !== e.gid) ? "" : "Winning him back for {0} would cost {1} cr., more than we have.".localize().format(g.title, money(next));
            notice(co, top.name + " outbids you", head + (why ? " " + why : ""));
        }
    }

    // A war another studio has opened: an offer to outbid, or the news.
    function hearWar(co, s) {
        var top = topOf(entriesOf(co, s.w));
        if (!top || top.st !== "hold" || top.me) return;
        var g = starGame(co), next = nextPrice(top.p, co.cash);
        var head = (top.gt ? "{0} has signed {1} for {2} cr. He is to star in {3}." : "{0} has signed {1} for {2} cr.").localize().format(top.name, STAR_NAME, money(top.p), top.gt);
        var e = fl(co).acStarBid;
        var busy = e && e.st === "hold" && e.w !== s.w;
        if (g && !busy && (co.cash || 0) >= next) {
            decide(co, top.name + " signs Dex Calloway",
                head + " " + "An hour later his agent called us: the star would rather work with whoever pays most. If we offer {0} cr., he joins {1} instead, and {2} gets its money back.\n\nThey can answer with a higher offer. Each studio can raise {3}, and a studio that is outbid always gets its money back.".localize()
                    .format(money(next), g.title, top.name, times(MAX_RAISES)),
                ["Bid {0} cr.".localize().format(money(next)), "Let them have him".localize()],
                { k: "invite", w: s.w, p: next });
            return;
        }
        var why = busy ? "" : g ? " " + "An offer to bring him to {0} would cost {1} cr., more than we have.".localize().format(g.title, money(next)) :
            " " + "Studios with a large or AAA game in development can make a higher offer.".localize();
        notice(co, top.name + " signs Dex Calloway", head + why);
    }

    // Pays and takes the star. Returns "" or the reason it did not happen.
    function placeBid(co, data) {
        var top = topOf(entriesOf(co, data.w));
        if (!top || top.st !== "hold") return "The bidding for {0} is over.".localize().format(STAR_NAME);
        if (top.me) return "";
        var f = fl(co), e = f.acStarBid && f.acStarBid.w === data.w ? f.acStarBid : null;
        var used = e ? (e.n || 0) : 0;
        if (used >= MAX_RAISES) return "We have used both our raises.".localize();
        var g = starGame(co);
        if (!g) return "We have no large or AAA game in development for the star.".localize();
        var price = data.p;
        if (!(price > top.p)) {
            // Someone raised while the offer waited: a new offer at the new price.
            var next = nextPrice(top.p, co.cash);
            if ((co.cash || 0) < next) return "The price has gone up to {0} cr., and a higher offer for {1} would cost more than we have.".localize().format(money(top.p), g.title);
            decide(co, top.name + " outbids you",
                (data.k === "invite" ? "While we were deciding, {0} raised the price for {1} to {2} cr. We can still offer {3} cr. to bring him to {4}." :
                    "While we were deciding, {0} raised the price for {1} to {2} cr. We can still offer {3} cr. to win him back for {4}.").localize()
                    .format(top.name, STAR_NAME, money(top.p), money(next), g.title) + " " + raisesText(MAX_RAISES - used),
                ["Raise to {0} cr.".localize().format(money(next)), "Let him go".localize()],
                { k: data.k, w: data.w, p: next });
            return "";
        }
        if ((co.cash || 0) < price) return "We cannot pay {0} cr. to bring him to {1} right now.".localize().format(money(price), g.title);
        co.adjustCash(-price, STAR_NAME);
        // The star suits some games better than others (lateEvents.js starHype).
        var hype = (window.ACM && ACM.lateEvents && ACM.lateEvents.starHype) ? ACM.lateEvents.starHype(g) : STAR_HYPE;
        if (typeof g.hypePoints === "number") g.hypePoints += hype;
        g.flags.acStarHype = hype;
        g.flags.acStar = price;
        g.flags.acStarWar = data.w;
        f.acStarBid = { w: data.w, st: "hold", p: price, n: used + 1, gid: g.id, gt: g.title || "", t: Date.now() };
        notice(co, "A Star Wants In", "We paid {0} cr., and {1} joins {2}. {3} gets its money back and can still answer with a higher offer.".localize().format(money(price), STAR_NAME, g.title, top.name));
        sendNow();
        return "";
    }

    function onChoice(data, idx) {
        var co = company();
        if (!co || !data) return;
        if (idx === 0) {
            var why = placeBid(co, data);
            if (why) notice(co, "A Star Wants In", why);
            return;
        }
        var f = fl(co);
        if (data.k === "invite" && !(f.acStarBid && f.acStarBid.w === data.w)) f.acStarBid = { w: data.w, st: "pass", p: 0, n: 0, t: Date.now() };
        sendNow();
    }

    function starTick() {
        var co = company();
        if (!co || !roomOf(co) || !myId(co)) return;
        var f = fl(co), e = f.acStarBid, changed = false;
        if (e && e.st === "hold") {
            var g = co.currentGame, top = topOf(entriesOf(co, e.w));
            if (g && g.id === e.gid) {
                if (top && !top.me) { lose(co, e, top); changed = true; }
            } else if (!released(co, e.gid) && top && !top.me) {
                // Trashed after being outbid: the money comes back and the
                // studio that holds him keeps him.
                lose(co, e, top);
                changed = true;
            } else {
                // Released with the star (that ends the war, whatever has
                // been bid since), or trashed while holding him.
                e.st = "done";
                changed = true;
            }
        }
        var seen = f.acStarSeen || (f.acStarSeen = {}), ps = peerList();
        for (var i = 0; i < ps.length; i++) {
            var s = stOf(ps[i]).star;
            if (!s || !s.w || seen[s.w]) continue;
            seen[s.w] = 1;
            changed = true;
            if (s.st === "hold" && !(e && e.w === s.w)) hearWar(co, s);
        }
        if (changed) sendNow();
    }
    var tickTimer = null;
    function scheduleTick() {
        if (tickTimer) return;
        tickTimer = setTimeout(function () { tickTimer = null; try { starTick(); } catch (e) {} }, 300);
    }

    function part(co) {
        var e = co && co.flags && co.flags.acStarBid;
        return { star: e && e.w ? { w: e.w, st: e.st, p: e.p || 0, n: e.n || 0, t: e.t || 0, gt: e.gt || "" } : null };
    }

    // A war open in the room: nobody else is offered the star meanwhile.
    function roomWarOpen(co) {
        var e = fl(co).acStarBid;
        if (e && e.st === "hold") return true;
        var ps = peerList();
        for (var i = 0; i < ps.length; i++) { var s = stOf(ps[i]).star; if (s && s.st === "hold") return true; }
        return false;
    }

    var _shownDepth = 0;
    function installStar() {
        var ev = window.ACM && ACM.lateEvents && ACM.lateEvents.events && ACM.lateEvents.events.star;
        if (!ev || ev._acRoom) return;
        ev._acRoom = true;
        var trig = ev.trigger;
        ev.trigger = function (co) {
            try { if (co && roomOf(co) && roomWarOpen(co)) return false; } catch (e) {}
            return trig.apply(this, arguments);
        };
        var done = ev.complete;
        ev.complete = function (decision) {
            var co = GameManager.company, g0 = co && co.currentGame, had = !!(g0 && g0.flags && g0.flags.acStar);
            var r = done.apply(this, arguments);
            try {
                var g = co && co.currentGame;
                if (decision === 0 && co && roomOf(co) && g && g.flags && g.flags.acStar && !had) openWar(co, g);
            } catch (e) {}
            return r;
        };
        if (typeof General !== "undefined" && typeof General.notificationShown === "function" && !General.notificationShown._acStarBid) {
            var shown = General.notificationShown;
            // mod.allLoaded can fire more than once and the mod's other files
            // wrap this function too, so a second wrapper of this file can sit
            // inside the first; only the outermost one places the bid.
            var w = function (n, idx) {
                if (_shownDepth) return shown.apply(this, arguments);
                _shownDepth++;
                try {
                    var res = shown.apply(this, arguments);
                    try { if (n && n.acStarBid && idx !== undefined) onChoice(n.acStarBid, idx); } catch (e) {}
                    return res;
                } finally { _shownDepth--; }
            };
            w._acStarBid = true;
            General.notificationShown = w;
        }
    }

    installTrends();
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try { installTrends(); } catch (e) {}
        try { installStar(); } catch (e2) {}
    });
    GDT.on(GDT.eventKeys.saves.loaded, function () { try { var co = company(); if (co) syncTrend(co, false); } catch (e) {} });
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { starTick(); } catch (e) {} });

    var hook = setInterval(function () {
        var m = mp();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(hook);
        m.addPart(part);
        m.onChange(scheduleTick);
    }, 200);

    window.ACM = window.ACM || {};
    ACM.mpMarket = {
        STAR_SOURCE: STAR_SOURCE, MAX_RAISES: MAX_RAISES, RAISE_MIN: RAISE_MIN, RAISE_CASH: RAISE_CASH,
        segmentAt: segmentAt, trendFor: trendFor, syncTrend: syncTrend, absWeek: absWeek,
        nextPrice: nextPrice, topOf: topOf, entriesOf: entriesOf, starTick: starTick, placeBid: placeBid, onChoice: onChoice, part: part
    };
})();
