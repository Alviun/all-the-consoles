// ******************************************************************************************
// FILE: partners.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Platform partners: the studio's relationship
//   with thirteen platform makers grows with every game on their platforms
//   and steps through five levels. Higher levels make their licences and
//   devkits cheaper, cut bugs through technical support, add co-marketing
//   hype and open events (advance notice of a new platform, a showcase
//   invitation whose demo can crash on stage, a genre request, a free licence, a paid exclusive, hard
//   times). Ports, remakes and sequels of one of their exclusives on another
//   maker's platform bring an angry letter. In a multiplayer room a maker can
//   lean towards a studio that has more points with it, and only one studio
//   in the room can be its strategic partner.
//
// POINTS (company.flags.acPartners.pts, 0 to 120):
//   Each released game on a maker's platforms: small 2, medium 3, large 4,
//   AAA 5, times 1.5 at an average score of 8 or more, split by the share of
//   the game's platforms that are theirs; +2 when the game is only on their
//   platforms, +2 when one of their platforms came out within a year before,
//   +3 for a hit of 9 or more (split the same way). Times 1.75 / 1.4 / 1 /
//   0.7 / 0.5 by the maker's market share at release (under 3 / 6 / 12 / 20 %
//   and above). A port counts half and never as an exclusive (it has one
//   platform by construction). -5 at each new displayed year without a game
//   on their platforms in the last year (2.5 years when the studio's latest
//   game was large or AAA). Saves from before this file replay their game
//   log once.
//
// THE NEXT GAME (paid exclusive, the letter's promise): only a new game
//   counts, never a port, and the game and ports already in production when
//   the player agreed are left out. The exclusive pays on delivery, a share
//   of that game's cost. Both end without a penalty when the maker has no
//   platform on the market any more, and promises tied to a platform end
//   when that platform leaves the market.
//
// LEVELS: 0 Licensee, 1 Registered Developer (10), 2 Approved Partner (30),
//   3 Preferred Partner (60), 4 Strategic Partner (100; at most two makers,
//   a third waits at level 3 until one of the two has no platform on the
//   market). Licence discount 0/5/15/30/50 %, devkit (platform development
//   cost) 0/10/20/30/40 %, bugs 0/0/0/10/15 %.
//
// Prices are swapped on the platform objects only for the length of the
// vanilla call that reads them (picker, licence dialog and purchase, game
// definition cost), so rivals and saves never see a discounted price.
// ******************************************************************************************

(function () {
    "use strict";

    var MAKERS = [
        { key: "nintendo", name: "Nintendo", match: ["Nintendo", "Nintendo / iQue", "Ninvento"] },
        { key: "sony", name: "Sony", match: ["Sony", "Vonny"] },
        { key: "microsoft", name: "Microsoft", match: ["Microsoft", "Mirconoft"] },
        { key: "sega", name: "Sega", match: ["Sega", "Sega / Tyco", "Vena"] },
        { key: "atari", name: "Atari", match: ["Atari"] },
        { key: "nec", name: "NEC", match: ["NEC", "NEC / Hudson Soft"] },
        { key: "commodore", name: "Commodore", match: ["Commodore", "Govodore"] },
        { key: "apple", name: "Apple", match: ["Apple", "Apple / Bandai", "Grapple"] },
        { key: "snk", name: "SNK", match: ["SNK"] },
        { key: "bandai", name: "Bandai", match: ["Bandai", "Takara / Bandai"] },
        { key: "vtech", name: "VTech", match: ["VTech"] },
        { key: "valve", name: "Valve", match: ["Valve"] },
        { key: "meta", name: "Meta", match: ["Meta"] }
    ];
    var BY_COMPANY = {}, BY_KEY = {};
    MAKERS.forEach(function (m) { BY_KEY[m.key] = m; m.match.forEach(function (c) { BY_COMPANY[c] = m; }); });

    var SIZE_PTS = { small: 2, medium: 3, large: 4, aaa: 5 };
    var THRESH = [0, 10, 30, 60, 100];
    var MAX_PTS = 120;
    var LEVEL_NAMES = ["Licensee", "Registered Developer", "Approved Partner", "Preferred Partner", "Strategic Partner"];
    var LICENCE_OFF = [0, 0.05, 0.15, 0.30, 0.50];
    var DEVKIT_OFF = [0, 0.10, 0.20, 0.30, 0.40];
    var BUGS_OFF = [0, 0, 0, 0.10, 0.15];
    var STRATEGIC_SLOTS = 2;
    var YEAR = 48;
    var LATE_EXTRA = 72;              // 1.5 displayed years when the latest game was large or AAA
    var DECAY = 5;
    var EVENT_GAP = 96;               // weeks between relationship events
    var MAKER_COOL = 144;             // weeks before the same maker asks for a showcase, genre or deal again
    var LETTER_WINDOW = 96;           // a port, remake or sequel this soon after the original angers them
    var ADVANCE_WEEKS = 24;           // advance notice this long before a launch
    var HYPE_EXCLUSIVE = 20, HYPE_COMARKETING = 25, HYPE_LAUNCH_PARTNER = 40;
    // Large and AAA prices x4 since 2026-10-16: 91 % of players took the
    // stage, and late studios hold tens of millions.
    var SHOWCASE = { small: [15000, 30], medium: [60000, 45], large: [800000, 60], aaa: [2400000, 80] };
    // The demo shown on stage can crash. The chance follows the game's known
    // bugs against its design and technology when the player answers (a game
    // early in development or with a long bug list is riskier), from 5 % to
    // 60 %. A crash costs the slot, half the hype the stage would have given,
    // and SHOWCASE_FAIL_PTS with the maker. When the stage had no risk, 99 %
    // of the answers took it.
    var SHOWCASE_RISK = { PER_BUG: 1.5, MIN: 0.05, MAX: 0.6, LOW: 0.15, HIGH: 0.35 };
    var SHOWCASE_FAIL_PTS = 2;
    var LETTER_LOSS = { apologize: 4, ignore: 12, promise: 16 };
    var DEAL_BREACH = 30;
    var DEAL_SHARE_MIN = 0.15, DEAL_SHARE_MAX = 0.25;   // of the delivered game's cost
    var PORT_SHARE = 0.5;
    var Q_EXPIRE_UNSHOWN = 8, Q_EXPIRE_SHOWN = 48;     // weeks before a stuck event entry is dropped
    var MP_LEAN_CHANCE = 0.35, MP_LEAN_SHARE = 0.2;
    var ID = {
        advance: "allconsoles2026-partner-advance", showcase: "allconsoles2026-partner-showcase",
        genre: "allconsoles2026-partner-genre", gift: "allconsoles2026-partner-gift",
        deal: "allconsoles2026-partner-deal", hard: "allconsoles2026-partner-hard",
        letter: "allconsoles2026-partner-letter"
    };

    function L(s) { return String(s).localize(); }
    function company() { try { return (typeof GameManager !== "undefined" && GameManager.company) || null; } catch (e) { return null; } }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function money(n) { try { return UI.getShortNumberString(Math.round(n || 0)); } catch (e) { return String(Math.round(n || 0)); } }
    function round500(v) { return Math.max(0, Math.round(v / 500) * 500); }
    function avgScore(g) {
        try { if (window.ACM && ACM.getAverageGameScore) return ACM.getAverageGameScore(g) || 0; } catch (e) {}
        return (g && g.score) || 0;
    }
    function prologue(co) { try { return (window.ACM && ACM.getPrologueWeeks) ? (ACM.getPrologueWeeks(co) || 0) : 0; } catch (e) { return 0; } }
    function displayedYear(co, week) { return Math.floor((Math.floor(week || 0) + YEAR - prologue(co)) / YEAR); }
    function yearStart(co, y) { return (y - 1) * YEAR + prologue(co); }
    function weekOf(date) { try { return General.getWeekFromDateString(date); } catch (e) { return null; } }
    // Dates in the game's own format, in the window and in the event texts.
    function dateLabel(co, week) {
        try { var d = co.getDate(week); return "Y{0} M{1} W{2}".localize("date display").format(d.year, d.month, d.week); } catch (e) { return ""; }
    }

    function makerOf(p) {
        if (!p || p.isCustom || p.acPeerOwner || p.id === "PC") return null;
        return BY_COMPANY[p.company] || null;
    }
    function pool() { return (typeof Platforms !== "undefined" && Platforms.allPlatforms) || []; }
    function platformsOf(key) { return pool().filter(function (p) { var m = makerOf(p); return m && m.key === key; }); }
    function onMarket(p, week) {
        var pub = weekOf(p.published), ret = weekOf(p.platformRetireDate);
        return pub !== null && ret !== null && week >= pub && week < ret;
    }
    function marketOf(key, week) { return platformsOf(key).filter(function (p) { return onMarket(p, week); }); }
    function licensed(co, p) { return (co.licencedPlatforms || []).indexOf(p) >= 0 || p.licencePrize === 0; }
    function isPort(g) { return !!(g && g.flags && g.flags.portOf); }
    // Still on sale after the given week.
    function lastsPast(p, week) { var ret = weekOf(p.platformRetireDate); return ret !== null && ret > week; }
    function article(word) { return /^[AEIOU]/.test(word) ? "an " : "a "; }
    // "a Registered Developer", "an Approved Partner": each phrase is its own
    // key, since the article belongs to the English sentence.
    function levelPhrase(lv) { var en = LEVEL_NAMES[lv]; return (article(en) + en).localize(); }
    // "A, B and C" with the language's own "and".
    function andList(parts) {
        if (parts.length < 2) return parts[0] || "";
        return "{0} and {1}".localize().format(parts.slice(0, -1).join(", "), parts[parts.length - 1]);
    }
    function gateNote(co, p) {
        try {
            var g = (p && window.ACM && ACM.getPlatformGate) ? ACM.getPlatformGate(p, co) : null;
            return g ? " " + "Developing for the {0} needs {1} first.".localize().format(p.name, g.researchName) : "";
        } catch (e) { return ""; }
    }
    // The game and the ports in production now, left out of an agreement
    // about the studio's next game.
    function inProduction(co) {
        var games = [], ports = [];
        if (co.currentGame && co.currentGame.id != null) games.push(co.currentGame.id);
        ((co.flags && co.flags.activePorts) || []).forEach(function (ap) {
            if (ap && !ap.finalized && ap.sourceGameId != null) ports.push([ap.sourceGameId, ap.targetPlatformId]);
        });
        return { games: games, ports: ports };
    }
    function exempt(rec, game) {
        if (!rec || !game) return false;
        if ((rec.games || []).indexOf(game.id) >= 0) return true;
        if (!isPort(game)) return false;
        var tgt = game.platforms && game.platforms[0] && game.platforms[0].id;
        return (rec.ports || []).some(function (pr) { return pr[0] === game.flags.portOf && pr[1] === tgt; });
    }
    function safe(fn) { try { fn(); } catch (e) {} }

    // ── State ───────────────────────────────────────────────────────────
    function st(co) {
        if (!co.flags) co.flags = {};
        var s = co.flags.acPartners;
        if (!s) s = co.flags.acPartners = {};
        if (!s.pts) s.pts = {};
        if (!s.last) s.last = {};
        if (!s.lvl) s.lvl = {};
        if (!s.best) s.best = {};
        if (!s.cool) s.cool = {};
        if (!s.strat) s.strat = [];
        if (!s.promises) s.promises = [];
        if (!s.q) s.q = {};
        if (!s.hype) s.hype = {};
        if (!s.noticed) s.noticed = {};
        if (!s.hardDone) s.hardDone = {};
        if (!s.farewell) s.farewell = {};
        if (typeof s.lastEv !== "number") s.lastEv = -9999;
        return s;
    }

    // ── Market share per maker (cached per week) ─────────────────────────
    var _shares = { week: null, list: null, len: -1, map: null };
    function sharesAt(co, week) {
        week = Math.floor(week);
        var list = pool();
        if (_shares.week === week && _shares.list === list && _shares.len === list.length) return _shares.map;
        var size = (window.ACM && ACM.getVanillaMarketSize) || Platforms.getMarketSizeForWeek;
        var map = {}, all = 0;
        for (var i = 0; i < list.length; i++) {
            var p = list[i];
            if (!p || p.isCustom || !onMarket(p, week)) continue;
            var v = 0;
            try { v = size.call(Platforms, p, week, co) || 0; } catch (e) {}
            all += v;
            var m = makerOf(p);
            if (m) map[m.key] = (map[m.key] || 0) + v;
        }
        for (var k in map) if (map.hasOwnProperty(k)) map[k] = all ? map[k] / all * 100 : 0;
        _shares = { week: week, list: list, len: list.length, map: map };
        return map;
    }
    // 0.7 and 0.5 for the biggest makers since 2026-10-13 (0.8 and 0.6
    // before): replaying the 79 singleplayer saves with ten or more games in
    // the statistics, half of the saves that reached year 25 became an
    // Approved Partner of Sony and 41 % of Nintendo; now about a third.
    function shareMult(sh) { return sh < 3 ? 1.75 : sh < 6 ? 1.4 : sh < 12 ? 1 : sh < 20 ? 0.7 : 0.5; }

    // ── Levels ──────────────────────────────────────────────────────────
    function rawLevel(pts) { for (var i = THRESH.length - 1; i > 0; i--) if (pts >= THRESH[i]) return i; return 0; }
    function levelOf(co, key) {
        var s = st(co), lv = rawLevel(s.pts[key] || 0);
        if (lv === 4 && s.strat.indexOf(key) < 0) lv = 3;
        return lv;
    }
    // Expansion packs earn no points, and neither do Franchises' branch and
    // label games: another team made them, not the studio.
    function notOwn(g) {
        var f = g && g.flags;
        return !!(f && (f.isExtensionPack || f.frmBranch || f.frmPublished));
    }
    function lateGame(co, week) {
        var log = co.gameLog || [];
        for (var i = log.length - 1; i >= 0; i--) {
            var g = log[i];
            if (!g || notOwn(g)) continue;
            if (typeof week === "number" && g.releaseWeek > week) continue;
            return g.gameSize === "large" || g.gameSize === "aaa";
        }
        return false;
    }
    // A promise's time runs from the end of the game in development, so the
    // size of that game counts as well as the latest release's.
    function bigNext(co) {
        var cg = co.currentGame;
        if (cg && (cg.gameSize === "large" || cg.gameSize === "aaa")) return true;
        return lateGame(co);
    }
    function spanFor(co) { return YEAR + (bigNext(co) ? LATE_EXTRA : 0); }
    function deadline(co) { return Math.floor(co.currentWeek) + spanFor(co); }
    // The time a promise gives, fixed when its event opens (or, for an entry
    // saved without it, when its popup is built): the popup can wait in the
    // queue behind a release, and a small game released in between had
    // turned "two and a half years" into one year at the answer.
    function promiseSpan(co, c) {
        if (typeof c.span !== "number") c.span = spanFor(co);
        return c.span;
    }
    function spanText(span) { return span > YEAR ? "two and a half years".localize("promise span") : "a year".localize("promise span"); }
    // The game in development when the popup is built. Its platforms and
    // genre are fixed, so a promise that it does not fulfil has to wait for
    // the next game: its time starts when this one is out (lapse).
    function noteWait(co, c) {
        if (c.waitSeen) return;
        c.waitSeen = true;
        var cg = co.currentGame;
        if (cg && cg.id != null) { c.wait = cg.id; c.waitTitle = cg.title || ""; }
    }
    function waitFor(co, c) {
        var cg = co.currentGame;
        return c.wait != null && cg && cg.id === c.wait ? c.wait : null;
    }

    // ── Multiplayer: the other studios' points ───────────────────────────
    function mp() { return (window.ACM && ACM.mp) || null; }
    function myId() { try { var m = mp(); return m ? (m.status().id || "") : ""; } catch (e) { return ""; } }
    // Only studios within a displayed year count, as for the shared platform
    // sellers and the G3 ranking: in a free-pace room a studio twenty years
    // ahead is in another era of the same maker.
    function peerRows(co, key) {
        var m = mp(), out = [], y = displayedYear(co, co.currentWeek);
        try {
            if (!m || !m.hasPeers || !m.hasPeers()) return out;
            m.getPeers().forEach(function (p) {
                if (typeof p.abs !== "number" || Math.abs((p.year || 0) - y) > 1) return;
                var r = p.state && p.state.prt && p.state.prt[key];
                if (r && r.length) out.push({ id: p.id, name: p.name, pts: +r[0] || 0, lv: +r[1] || 0 });
            });
        } catch (e) {}
        return out;
    }
    // Snapshots carry whole points, so the own points are compared rounded
    // too; with 100.2 against 100.4 both studios otherwise saw "100" on the
    // other side and both kept the slot.
    function myPts(co, key) { return Math.round(st(co).pts[key] || 0); }
    // A maker keeps one strategic partner per room: the studio with more
    // points (equal points: the lower studio id).
    function peerHolds(co, key) {
        var mine = myPts(co, key), me = myId();
        return peerRows(co, key).some(function (r) { return r.lv === 4 && (r.pts > mine || (r.pts === mine && String(r.id) < String(me))); });
    }
    // A multiplayer save that has not heard from its room yet does not know
    // who holds which slot; promoting then handed back a slot another studio
    // holds, followed by a "stepped back" notice once the room answered.
    function roomPending(co) {
        if (!co.flags || !co.flags.acMp) return false;
        try { var m = mp(), state = m ? m.status().state : "idle"; return state !== "joined" && state !== "error"; } catch (e) { return true; }
    }

    function updateSlots(co) {
        var s = st(co), week = Math.floor(co.currentWeek);
        s.strat = s.strat.filter(function (k) { return (s.pts[k] || 0) >= THRESH[4] && marketOf(k, week).length > 0 && !peerHolds(co, k); });
        if (roomPending(co)) return;
        var wait = MAKERS.map(function (m) { return m.key; }).filter(function (k) {
            return (s.pts[k] || 0) >= THRESH[4] && s.strat.indexOf(k) < 0 && marketOf(k, week).length > 0 && !peerHolds(co, k);
        }).sort(function (a, b) { return (s.pts[b] || 0) - (s.pts[a] || 0); });
        while (s.strat.length < STRATEGIC_SLOTS && wait.length) s.strat.push(wait.shift());
    }

    // ── Notices ─────────────────────────────────────────────────────────
    function notify(co, header, text, type, image) {
        try {
            var n = new Notification({ header: header, text: text, type: type || "SalesReports", image: image || undefined });
            n._acDescApplied = true;     // kept away from code_after.js's release/retire matching
            co.notifications.push(n);
        } catch (e) {}
    }
    function makerImage(key, week) {
        var list = marketOf(key, week);
        if (!list.length) list = platformsOf(key);
        if (!list.length) return undefined;
        var best = list[list.length - 1];
        try { return Platforms.getPlatformImage(best, week); } catch (e) { return best.iconUri; }
    }
    function platformImage(p, week) { try { return Platforms.getPlatformImage(p, week); } catch (e) { return p && p.iconUri; } }
    function perksText(lv) {
        var parts = [];
        if (LICENCE_OFF[lv]) parts.push("licences for their platforms cost {0}% less".localize().format(Math.round(LICENCE_OFF[lv] * 100)));
        if (DEVKIT_OFF[lv]) parts.push("their devkits cost {0}% less".localize().format(Math.round(DEVKIT_OFF[lv] * 100)));
        if (BUGS_OFF[lv]) parts.push("their engineers remove {0}% of the bugs in games for their platforms".localize().format(Math.round(BUGS_OFF[lv] * 100)));
        if (lv >= 4) parts.push("they co-market every game on their platforms".localize());
        return andList(parts);
    }
    // A level reached for the first time with a maker opens a popup; the same
    // level reached again after a step back goes to the message queue, so a
    // relationship that hovers around a threshold does not repeat popups.
    // A rise right after a release on the maker's platforms names that game.
    function levelNotices(co, silent, game) {
        var s = st(co), week = Math.floor(co.currentWeek);
        MAKERS.forEach(function (m) {
            var lv = levelOf(co, m.key), prev = s.lvl[m.key] || 0, best = Math.max(s.best[m.key] || 0, prev);
            s.best[m.key] = Math.max(best, lv);
            if (lv === prev) return;
            s.lvl[m.key] = lv;
            if (silent) return;
            var name = L(LEVEL_NAMES[lv]), phrase = levelPhrase(lv);
            if (lv > prev) {
                var p = perksText(lv), first = lv > best;
                var after = game && game.title && byMaker(game).map[m.key] ? game.title : "";
                var lead = after
                    ? (first ? "After {0}, {1} now counts your studio as {2}.".localize() : "After {0}, {1} again counts your studio as {2}.".localize()).format(after, m.name, phrase)
                    : (first ? "{0} now counts your studio as {1}.".localize() : "{0} again counts your studio as {1}.".localize()).format(m.name, phrase);
                notify(co, m.name + ": " + name,
                    lead + (p ? " " + "From now on {0}.".localize().format(p) : "") +
                    (first && lv === 3 ? " " + "They may also offer free licences and ask for exclusives.".localize() : ""),
                    first ? "CompanyMilestones" : "SalesReports", makerImage(m.key, week));
            } else {
                notify(co, m.name + ": " + name,
                    "{0} has stepped back to treating your studio as {1}.".localize().format(m.name, phrase) + " " +
                    (lv ? "The discounts that come with it still apply.".localize() : "The partner discounts are gone.".localize()), "SalesReports");
            }
        });
    }

    // ── Points from a release ───────────────────────────────────────────
    function byMaker(game) {
        var out = {}, pl = (game.platforms || []).filter(Boolean);
        for (var i = 0; i < pl.length; i++) { var m = makerOf(pl[i]); if (m) (out[m.key] = out[m.key] || []).push(pl[i]); }
        return { map: out, n: pl.length };
    }
    function exclusiveTo(game) {
        var pl = (game && game.platforms || []).filter(Boolean);
        if (!pl.length) return null;
        var m0 = makerOf(pl[0]);
        if (!m0) return null;
        for (var i = 1; i < pl.length; i++) { var m = makerOf(pl[i]); if (!m || m.key !== m0.key) return null; }
        return m0.key;
    }
    function gainsFor(co, game, week) {
        var b = byMaker(game), out = {};
        if (!b.n) return out;
        var size = SIZE_PTS[game.gameSize] || 2, sc = avgScore(game), shares = sharesAt(co, week), port = isPort(game);
        for (var k in b.map) {
            if (!b.map.hasOwnProperty(k)) continue;
            var list = b.map[k], part = list.length / b.n;
            var g = size * (sc >= 8 ? 1.5 : 1) * part;
            if (list.length === b.n && !port) g += 2;
            if (list.some(function (p) { var pub = weekOf(p.published); return pub !== null && week >= pub && week - pub <= YEAR; })) g += 2;
            if (sc >= 9) g += 3 * part;
            if (port) g *= PORT_SHARE;
            out[k] = Math.round(g * shareMult(shares[k] || 0) * 10) / 10;
        }
        return out;
    }
    function applyGains(co, game, week) {
        var s = st(co), g = gainsFor(co, game, week);
        for (var k in g) if (g.hasOwnProperty(k)) {
            s.pts[k] = Math.min(MAX_PTS, Math.round(((s.pts[k] || 0) + g[k]) * 10) / 10);
            s.last[k] = Math.max(s.last[k] || -9999, week);
        }
        return g;
    }
    function decay(co, week) {
        var s = st(co), grace = YEAR + (lateGame(co, week) ? LATE_EXTRA : 0);
        for (var k in s.pts) if (s.pts.hasOwnProperty(k) && s.pts[k] > 0) {
            if (week - (s.last[k] || -9999) > grace) s.pts[k] = Math.max(0, Math.round((s.pts[k] - DECAY) * 10) / 10);
        }
    }

    // Saves from before partners.js: the game log is replayed once, year by
    // year, so a long save starts with the relationships it has earned.
    function replay(co) {
        var s = st(co);
        var games = (co.gameLog || []).filter(function (g) { return g && !notOwn(g) && typeof g.releaseWeek === "number"; })
            .sort(function (a, b) { return a.releaseWeek - b.releaseWeek; });
        if (games.length) {
            var now = Math.floor(co.currentWeek), y0 = displayedYear(co, games[0].releaseWeek), y1 = displayedYear(co, now), gi = 0;
            for (var y = y0; y <= y1; y++) {
                var end = yearStart(co, y + 1);
                while (gi < games.length && games[gi].releaseWeek < end) { applyGains(co, games[gi], games[gi].releaseWeek); gi++; }
                if (y < y1) decay(co, end);
            }
        }
        s.yr = displayedYear(co, co.currentWeek);
        s.v = 1;
        updateSlots(co);
        levelNotices(co, true);
        if (!s.intro) {
            s.intro = true;
            if (games.length) introNotice(co);
        }
    }
    // Once, for a save that started before the partners existed: the levels
    // its game log earned arrive silently otherwise.
    function introNotice(co) {
        var parts = MAKERS.map(function (m) { return { m: m, lv: levelOf(co, m.key) }; })
            .filter(function (r) { return r.lv >= 1; })
            .sort(function (a, b) { return b.lv - a.lv; })
            .slice(0, 3)
            .map(function (r) { return "{0} with {1}".localize("partner level").format(levelPhrase(r.lv), r.m.name); });
        if (!parts.length) return;
        notify(co, L("Platform Partners"),
            "Platform makers have kept track of your studio's games, and they reward studios that stick with them. Your studio is {0}. Open Platform Partners in the star menu to see the discounts and what each maker expects.".localize().format(andList(parts)),
            "CompanyMilestones");
    }
    function ensureInit(co) { var s = st(co); if (s.v !== 1) replay(co); return s; }

    // ── Promises, deal and letters on a release ─────────────────────────
    function resolveOnRelease(co, game) {
        var s = st(co), week = Math.floor(co.currentWeek), excl = exclusiveTo(game), breached = null, port = isPort(game);
        // A platform another mod adds under the same name and maker looks the
        // same in the picker, so it counts as the promised one.
        var onIt = function (pr) {
            return (game.platforms || []).some(function (p) {
                if (!p) return false;
                if (p.id === pr.pid) return true;
                var pm = makerOf(p);
                return !!(pr.pn && p.name === pr.pn && pm && pm.key === pr.k);
            });
        };
        var d = s.deal;
        if (d && !BY_KEY[d.k]) s.deal = d = null;
        // The game and ports in production when the deal was signed are not
        // part of it. A port never delivers it; a port on their platforms
        // does not break it either.
        if (d && (game.platforms || []).length && !exempt(d, game) && !(port && excl === d.k)) {
            var dk = d.k, dm = BY_KEY[dk];
            if (!port && excl === dk) {
                var paid = typeof d.pct === "number" ? round500(d.pct * (game.costs || 0)) : 0;
                if (paid > 0) { try { co.adjustCash(paid, "{0} exclusive".localize().format(dm.name)); } catch (e) {} }
                s.pts[dk] = Math.min(MAX_PTS, (s.pts[dk] || 0) + 5);
                notify(co, dm.name + ": exclusive delivered",
                    "{0} came out only on {1}'s platforms, as agreed.".localize().format(game.title, dm.name) + " " +
                    (paid > 0 ? "{0} has paid {1} cr. towards its cost, and the exclusive deal is complete.".localize().format(dm.name, money(paid)) : "The exclusive deal is complete.".localize()), "SalesReports");
                s.deal = null;
            } else {
                // Deals signed before payment moved to delivery were paid up front.
                var refund = typeof d.pct !== "number" && d.pay > 0 ? d.pay : 0;
                if (refund) { try { co.adjustCash(-refund, "{0} exclusive refunded".localize().format(dm.name)); } catch (e) {} }
                s.pts[dk] = Math.max(0, (s.pts[dk] || 0) - DEAL_BREACH);
                notify(co, dm.name + ": exclusive broken",
                    "{0} came out on other platforms while your exclusive deal with {1} was running.".localize().format(game.title, dm.name) + " " +
                    (refund ? "The {0} cr. they paid has gone back to them, and the relationship has suffered badly.".localize().format(money(refund)) : "The deal is off, and the relationship has suffered badly.".localize()),
                    "SalesReports", makerImage(dk, week));
                s.deal = null;
                breached = dk;
            }
        }
        s.promises = s.promises.filter(function (pr) {
            var m = BY_KEY[pr.k];
            if (!m) return false;
            if (pr.type === "launch" && onIt(pr)) {
                s.pts[pr.k] = Math.min(MAX_PTS, (s.pts[pr.k] || 0) + 5);
                notify(co, m.name + ": launch title delivered", "{0} is out on the {1} as promised. {2} will remember it.".localize().format(game.title, pr.pn, m.name), "SalesReports");
                return false;
            }
            if (pr.type === "genre" && onIt(pr) && game.genre && (game.genre.id === pr.genre || (game.secondGenre && game.secondGenre.id === pr.genre))) {
                var fans = Math.max(300, Math.round((co.fans || 0) * 0.02));
                try { co.adjustFans(fans); } catch (e) {}
                s.pts[pr.k] = Math.min(MAX_PTS, (s.pts[pr.k] || 0) + 5);
                notify(co, m.name + ": request delivered",
                    "{0} is the {1} game {2} asked for on the {3}. They featured it in their own promotion, and {4} new fans found your studio.".localize().format(game.title, pr.gn, m.name, pr.pn, fans), "SalesReports");
                return false;
            }
            if (pr.type === "gift" && onIt(pr)) return false;
            if (pr.type === "hard" && (game.platforms || []).some(function (p) { var mm = makerOf(p); return mm && mm.key === pr.k; })) {
                s.pts[pr.k] = Math.min(MAX_PTS, (s.pts[pr.k] || 0) + 10);
                // The title is kept for the farewell notice (true in older saves).
                s.farewell[pr.k] = game.title || true;
                notify(co, m.name + ": thank you", "{0} came out on {1}'s platform when they needed it most. They will not forget it.".localize().format(game.title, m.name), "SalesReports");
                return false;
            }
            // Only a new game outside what was in production at the promise.
            if (pr.type === "next" && !port && !exempt(pr, game)) {
                if (excl === pr.k) {
                    notify(co, m.name + ": promise kept", "{0} came out only on {1}'s platforms, as you promised. The matter is closed.".localize().format(game.title, m.name), "SalesReports");
                } else {
                    s.pts[pr.k] = Math.max(0, (s.pts[pr.k] || 0) - pr.pen);
                    notify(co, m.name + ": promise broken",
                        "{0} was your next game, and it is not only on {1}'s platforms. After your promise, they take it personally.".localize().format(game.title, m.name), "SalesReports", makerImage(pr.k, week));
                }
                return false;
            }
            return true;
        });
        checkLetter(co, game, breached);
    }

    // A deal broken by the same release already cost the relationship; no
    // letter on top of it.
    function checkLetter(co, game, breached) {
        var f = game.flags || {}, s = st(co), week = Math.floor(co.currentWeek);
        if (f.isExtensionPack) return;
        var origId = f.portOf || game.sequelTo;
        if (!origId || (typeof origId === "string" && origId.indexOf("acip:") === 0)) return;
        var orig = null;
        try { orig = co.getGameById(origId); } catch (e) {}
        if (!orig || typeof orig.releaseWeek !== "number" || orig.releaseWeek < week - LETTER_WINDOW) return;
        var k = exclusiveTo(orig);
        if (!k || exclusiveTo(game) === k || levelOf(co, k) < 1 || !marketOf(k, week).length) return;
        if (k === breached || s.q[ID.letter]) return;
        var kind = f.portOf ? "port" : f.isRemake ? "remake" : "sequel";
        s.q[ID.letter] = { k: k, kind: kind, title: game.title, orig: orig.title, seq: kind === "sequel", week: week, at: week };
    }

    // ── Weekly tick ─────────────────────────────────────────────────────
    function tick() {
        var co = company();
        if (!co || typeof co.currentWeek !== "number") return;
        var s = ensureInit(co), week = Math.floor(co.currentWeek);
        safe(function () { lapse(co, s, week); });
        safe(function () { expireQueue(s, week); });
        safe(function () { farewells(co, s, week); });
        safe(function () { grantHype(co); });
        safe(function () {
            var y = displayedYear(co, week);
            if (typeof s.yr === "number" && y > s.yr) {
                decay(co, yearStart(co, y));
                leanInRoom(co);
            }
            s.yr = y;
        });
        safe(function () { updateSlots(co); levelNotices(co, false); });
        safe(function () { schedule(co); });
    }
    // An event entry the player never got or never answered would otherwise
    // block every later event (schedule waits while one is open).
    function expireQueue(s, week) {
        for (var id in s.q) if (s.q.hasOwnProperty(id)) {
            var e = s.q[id];
            if (!e || typeof e !== "object") { delete s.q[id]; continue; }
            if (typeof e.at !== "number") e.at = week;
            if (week - e.at > (e.shown ? Q_EXPIRE_SHOWN : Q_EXPIRE_UNSHOWN)) delete s.q[id];
        }
    }
    // A promise or deal that can no longer be kept ends without a penalty:
    // the maker has no platform on the market, or the promised platform has
    // left the market.
    function lapse(co, s, week) {
        if (s.deal && BY_KEY[s.deal.k] && !marketOf(s.deal.k, week).length) {
            var dm = BY_KEY[s.deal.k];
            notify(co, dm.name + ": exclusive deal ended", "{0} has no platform on the market any more, so the exclusive deal no longer applies.".localize().format(dm.name), "SalesReports");
            s.deal = null;
        }
        s.promises = s.promises.filter(function (pr) {
            var m = BY_KEY[pr.k];
            if (!m) return false;
            if (pr.type === "next" && !marketOf(pr.k, week).length) {
                notify(co, m.name + ": promise lifted", "{0} has no platform on the market any more, so your promise about the next game no longer applies.".localize().format(m.name), "SalesReports");
                return false;
            }
            if (pr.pid && (pr.type === "launch" || pr.type === "genre" || pr.type === "gift")) {
                var p = findPlatform(co, pr.pid), ret = p ? weekOf(p.platformRetireDate) : null;
                if (ret !== null && week >= ret) {
                    notify(co, m.name + ": promise lifted", "The {0} is no longer on sale, so {1} no longer expects a game on it.".localize().format(pr.pn, m.name), "SalesReports");
                    return false;
                }
            }
            return true;
        });
        // Promises past their deadline.
        s.promises = s.promises.filter(function (pr) {
            // Standing by a maker ends when they leave the market.
            if (pr.type === "hard") return marketOf(pr.k, week).length > 0;
            // The time starts once the game in development at the promise
            // is out (or cancelled); the date shown until then is the earliest.
            if (pr.wait != null) {
                var cg = co.currentGame;
                if (cg && cg.id === pr.wait) return true;
                pr.due = Math.max(pr.due || 0, week + (pr.span || YEAR));
                delete pr.wait;
            }
            if (typeof pr.due !== "number" || week <= pr.due) return true;
            var m = BY_KEY[pr.k];
            if (pr.type === "launch") {
                s.pts[pr.k] = Math.max(0, (s.pts[pr.k] || 0) - 10);
                notify(co, m.name + ": no launch title", "The launch window for the {0} has passed without the game you promised. {1} is disappointed.".localize().format(pr.pn, m.name), "SalesReports");
            } else if (pr.type === "genre") {
                s.pts[pr.k] = Math.max(0, (s.pts[pr.k] || 0) - 5);
                notify(co, m.name + ": request not delivered", "The {0} game you promised for the {1} never came. {2} has noted it.".localize().format(pr.gn, pr.pn, m.name), "SalesReports");
            } else if (pr.type === "gift") {
                try { co.adjustCash(-(pr.cost || 0), pr.pn + " " + "dev. license".localize(" used as {platformname} dev. license")); } catch (e) {}
                notify(co, m.name + ": licence invoiced", "No game came out on the {0} within the agreed time, so {1} has invoiced the licence after all: {2} cr.".localize().format(pr.pn, m.name, money(pr.cost)), "SalesReports");
            }
            return false;
        });
    }
    // A maker that has left the market and that the studio stood by.
    function farewells(co, s, week) {
        for (var fk in s.farewell) if (s.farewell.hasOwnProperty(fk) && s.farewell[fk] && BY_KEY[fk] && !marketOf(fk, week).length) {
            var fm = BY_KEY[fk], fTitle = typeof s.farewell[fk] === "string" ? s.farewell[fk] : "";
            s.farewell[fk] = false;
            var fans = Math.max(500, Math.round((co.fans || 0) * 0.02)), cash = ACM.luck.pay(Math.max(50000, round500(0.1 * avgCost(co))), co, 500);
            try { co.adjustFans(fans); co.adjustCash(cash, "{0} farewell".localize().format(fm.name)); } catch (e) {}
            notify(co, fm.name + " says goodbye",
                (fTitle
                    ? "{0} has left the hardware business. Before closing the door they thanked the studios that stood by them and named {1} among the games that kept their platform going: your studio receives {2} cr. from their remaining development funds, and their fans follow you ({3} new fans).".localize().format(fm.name, fTitle, money(cash), fans)
                    : "{0} has left the hardware business. Before closing the door they thanked the studios that stood by them: your studio receives {1} cr. from their remaining development funds, and their fans follow you ({2} new fans).".localize().format(fm.name, money(cash), fans)),
                "CompanyMilestones", makerImage(fk, week - 1));
        }
    }
    function avgCost(co) {
        var log = (co.gameLog || []).filter(function (g) { return g && !notOwn(g); }).slice(-3);
        if (!log.length) return 0;
        return log.reduce(function (a, g) { return a + (g.costs || 0); }, 0) / log.length;
    }

    function grantHype(co) {
        var s = st(co), g = co.currentGame;
        if (!g || !g.platforms || !g.platforms.length) return;
        if (!g.flags) g.flags = {};
        // Expansion packs earn no points either.
        if (g.flags.acPartnerHype !== undefined || g.flags.isExtensionPack) return;
        var add = 0, names = [], b = byMaker(g), excl = exclusiveTo(g);
        for (var k in b.map) if (b.map.hasOwnProperty(k)) {
            var lv = levelOf(co, k);
            if (lv >= 4) { add += HYPE_COMARKETING; names.push(BY_KEY[k].name); }
            if (lv >= 3 && excl === k) add += HYPE_EXCLUSIVE;
        }
        g.platforms.forEach(function (p) { if (p && s.hype[p.id]) { add += s.hype[p.id]; delete s.hype[p.id]; } });
        g.flags.acPartnerHype = add;
        if (add > 0) {
            g.hypePoints = (g.hypePoints || 0) + add;
            var who = names.length ? names.reduce(function (a, b) { return "{0} and {1}".localize().format(a, b); }) : "";
            notify(co, "Partner support for " + g.title,
                who ? "{0} will co-market {1}. The game starts with {2} extra hype.".localize().format(who, g.title, add)
                    : "Your platform partners are behind {0}. The game starts with {1} extra hype.".localize().format(g.title, add), "SalesReports");
        }
    }

    // ── Multiplayer: a maker leans towards the studio with more points ─────
    function leanInRoom(co) {
        var s = st(co);
        MAKERS.forEach(function (m) {
            var mine = s.pts[m.key] || 0, mineR = Math.round(mine);
            if (rawLevel(mine) < 1) return;
            var best = null;
            peerRows(co, m.key).forEach(function (r) { if (r.pts > mineR && r.lv >= 2 && (!best || r.pts > best.pts)) best = r; });
            if (!best || Math.random() >= MP_LEAN_CHANCE) return;
            var loss = Math.min(mineR, Math.max(5, Math.round(mine * MP_LEAN_SHARE)));
            s.pts[m.key] = Math.max(0, Math.round((mine - loss) * 10) / 10);
            notify(co, m.name + " leans towards " + best.name,
                "{0} has been working more closely with {1} this year, and your studio is no longer first in line. Your relationship with {0} loses {2} points. More games on their platforms can win them back.".localize().format(m.name, best.name, loss),
                "SalesReports", makerImage(m.key, Math.floor(co.currentWeek)));
        });
    }

    // ── Events ──────────────────────────────────────────────────────────
    function anyOpen(s) { for (var k in s.q) if (s.q.hasOwnProperty(k)) return true; return false; }
    function schedule(co) {
        var s = st(co), week = Math.floor(co.currentWeek);
        if (anyOpen(s)) return;
        var gapOk = week - s.lastEv >= EVENT_GAP, cand = [];
        MAKERS.forEach(function (m) {
            var k = m.key, lv = levelOf(co, k);
            if (lv < 1) return;
            var coolOk = (s.cool[k] || -9999) <= week, market = marketOf(k, week);
            // Advance notice: a platform of theirs comes out within half a year.
            // From Approved Partner since 2026-10-13 (Registered Developer
            // before), each level's chance moved up one level with it.
            if (lv >= 2) platformsOf(k).forEach(function (p) {
                var pub = weekOf(p.published);
                if (pub === null || pub <= week || pub > week + ADVANCE_WEEKS || s.noticed[p.id] || licensed(co, p)) return;
                cand.push({ id: "advance", k: k, p: p, chance: ACM.luck.good([0, 0, 0.4, 0.55, 0.7][lv], co), urgent: true });
            });
            // Only a platform still on sale when the promised game is due:
            // old unlicensed platforms near their end were the likeliest gifts.
            if (lv >= 3) market.forEach(function (p) {
                if (licensed(co, p) || !lastsPast(p, deadline(co))) return;
                var pub = weekOf(p.published), launch = pub !== null && week - pub <= 1;
                cand.push({ id: "gift", k: k, p: p, chance: ACM.luck.good(launch ? 0.6 : (lv >= 4 ? 0.08 : 0.05), co), urgent: launch });
            });
            var cg = co.currentGame;
            if (lv >= 2 && coolOk && cg && !(cg.flags && cg.flags.acShowcase) && !(cg.flags && cg.flags.isExtensionPack) &&
                (cg.platforms || []).some(function (p) { var mm = makerOf(p); return mm && mm.key === k; }))
                cand.push({ id: "showcase", k: k, chance: 0.03 });
            if (lv >= 2 && coolOk && market.length && !s.promises.some(function (pr) { return pr.type === "genre"; }))
                cand.push({ id: "genre", k: k, chance: ACM.luck.good(0.015, co) });
            if (lv >= 4 && coolOk && !s.deal && avgCost(co) > 0 && !exiting(k, week))
                cand.push({ id: "deal", k: k, chance: ACM.luck.good(0.02, co) });
            if (lv >= 2 && !s.hardDone[k] && market.length && exiting(k, week))
                cand.push({ id: "hard", k: k, chance: 0.25, urgent: true });
        });
        for (var i = cand.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
        for (var c = 0; c < cand.length; c++) {
            var e = cand[c];
            if (!gapOk && !e.urgent) continue;
            // A platform gets one roll for its advance notice, when the roll
            // is made: an event opened earlier in the list ends the loop, and
            // the platforms after it are rolled another week.
            if (e.id === "advance") s.noticed[e.p.id] = true;
            if (Math.random() >= e.chance) continue;
            if (open(co, e)) { s.lastEv = week; return; }
        }
    }
    // All of the maker's platforms on the market leave within a year and
    // nothing new of theirs is coming in that time.
    function exiting(k, week) {
        var list = platformsOf(k), anyOn = false;
        for (var i = 0; i < list.length; i++) {
            var pub = weekOf(list[i].published), ret = weekOf(list[i].platformRetireDate);
            if (pub === null || ret === null) continue;
            if (pub > week && pub <= week + YEAR) return false;
            if (week >= pub && week < ret) { anyOn = true; if (ret > week + YEAR) return false; }
        }
        return anyOn;
    }
    function open(co, e) {
        var s = st(co), week = Math.floor(co.currentWeek), m = BY_KEY[e.k];
        if (!m) return false;
        if (e.id === "advance") {
            s.q[ID.advance] = { k: e.k, pid: e.p.id, pn: e.p.name, pub: weekOf(e.p.published), at: week };
        } else if (e.id === "gift") {
            s.q[ID.gift] = { k: e.k, pid: e.p.id, pn: e.p.name, at: week, span: deadline(co) - week };
        } else if (e.id === "showcase") {
            var g = co.currentGame, sc = SHOWCASE[g.gameSize] || SHOWCASE.small;
            s.q[ID.showcase] = { k: e.k, gid: g.id, title: g.title, cost: sc[0], hype: sc[1], at: week };
            s.cool[e.k] = week + MAKER_COOL;
        } else if (e.id === "genre") {
            // Any of their platforms still on sale when the game is due.
            var due = deadline(co);
            var plats = marketOf(e.k, week).filter(function (pp) { return lastsPast(pp, due); });
            var p = plats[Math.floor(Math.random() * plats.length)];
            if (!p) return false;
            var genres = [];
            try { genres = GameGenre.getAll(); } catch (eG) {}
            var good = genres.filter(function (gg, idx) { return p.genreWeightings && p.genreWeightings[idx] >= 0.8; });
            var gg2 = (good.length ? good : genres)[Math.floor(Math.random() * (good.length || genres.length))];
            if (!gg2) return false;
            s.q[ID.genre] = { k: e.k, pid: p.id, pn: p.name, genre: gg2.id, gn: gg2.name, at: week, span: due - week };
            s.cool[e.k] = week + MAKER_COOL;
        } else if (e.id === "deal") {
            // Paid on delivery as a share of that game's cost; the estimate
            // in the offer uses the cost of the latest games.
            var pct = Math.round((DEAL_SHARE_MIN + (DEAL_SHARE_MAX - DEAL_SHARE_MIN) * ACM.luck.roll(Math.random(), true, co)) * 100) / 100;
            s.q[ID.deal] = { k: e.k, pct: pct, est: round500(pct * avgCost(co)), at: week };
            s.cool[e.k] = week + MAKER_COOL;
        } else if (e.id === "hard") {
            s.hardDone[e.k] = true;
            s.q[ID.hard] = { k: e.k, at: week };
        } else return false;
        return true;
    }

    function ctxOf(id) { var co = company(); return co ? st(co).q[id] : null; }
    function take(id) { var co = company(); if (!co) return null; var s = st(co), c = s.q[id]; delete s.q[id]; return c; }
    function shown(id) { var c = ctxOf(id); if (c) c.shown = true; return c; }
    function findPlatform(co, pid) {
        var all = (co.availablePlatforms || []).concat(co.licencedPlatforms || [], pool());
        for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === pid) return all[i];
        return null;
    }
    function showcaseRisk(g) {
        var work = Math.max(1, (g.designPoints || 0) + (g.technologyPoints || 0));
        var r = SHOWCASE_RISK.PER_BUG * Math.max(0, g.bugs || 0) / work;
        return Math.max(SHOWCASE_RISK.MIN, Math.min(SHOWCASE_RISK.MAX, r));
    }
    function showcaseRiskText(title, risk) {
        if (risk < SHOWCASE_RISK.LOW) return "The current build of {0} has few known bugs. A crash on stage is unlikely.".localize().format(title);
        if (risk < SHOWCASE_RISK.HIGH) return "The current build of {0} still has some known bugs. It could crash on stage.".localize().format(title);
        return "The current build of {0} is full of known bugs. A crash on stage, in front of everyone, is a real risk.".localize().format(title);
    }
    function decision(id, header, text, options, image) {
        var n = new Notification({ sourceId: id, header: header, text: text, options: options, image: image || undefined });
        n._acDescApplied = true;
        return n;
    }
    function addEvent(id, build, done) {
        GDT.addEvent({
            id: id,
            trigger: function (co) { try { var s = st(co); return !!(s.q[id] && !s.q[id].shown); } catch (e) { return false; } },
            getNotification: function (co) { var c = shown(id); return build(co, c, Math.floor(co.currentWeek)); },
            complete: function (a) { var co = company(), c = take(id); if (co && c) { try { done(co, c, a, Math.floor(co.currentWeek)); } catch (e) {} } }
        });
    }

    function registerEvents() {
        addEvent(ID.advance, function (co, c, week) {
            var m = BY_KEY[c.k], p = findPlatform(co, c.pid);
            noteWait(co, c);
            var span = spanText(promiseSpan(co, c));
            var ask = c.wait == null
                ? "Promise a launch title and release a game on the {0} within {1} of its launch, and {2} will remember it. Break the promise and they will remember that too.".localize().format(c.pn, span, m.name)
                : c.waitTitle
                    ? "Promise a launch title and release a game on the {0} within {1} of its launch, or of the release of {2}, the game you are making now, if that comes later, and {3} will remember it. Break the promise and they will remember that too.".localize().format(c.pn, span, c.waitTitle, m.name)
                    : "Promise a launch title and release a game on the {0} within {1} of its launch, or of the release of the game you are making now if that comes later, and {2} will remember it. Break the promise and they will remember that too.".localize().format(c.pn, span, m.name);
            return decision(ID.advance, "{0}: a new platform is coming".localize().format(m.name),
                "{0} has told you, before the press, that the {1} goes on sale around {2}. They would like your studio among the first games on it.".localize().format(m.name, c.pn, dateLabel(co, c.pub)) + "\n\n" +
                ask + (p ? gateNote(co, p) : ""),
                ["Promise a launch title".localize(), "Not this time".localize()], p ? platformImage(p, c.pub) : makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            var span = promiseSpan(co, c);
            st(co).promises.push({ type: "launch", k: c.k, pid: c.pid, pn: c.pn, due: (c.pub || Math.floor(co.currentWeek)) + span, span: span, wait: waitFor(co, c) });
        });

        addEvent(ID.showcase, function (co, c, week) {
            var m = BY_KEY[c.k], g = co.currentGame;
            var risk = (g && g.id === c.gid) ? showcaseRisk(g) : SHOWCASE_RISK.MIN;
            return decision(ID.showcase, "{0} invites you on stage".localize().format(m.name),
                "{0} is putting together its next showcase and wants {1} in it. A slot on their stage costs {2} cr. for the booth, the trailer and the travel, and puts the game in front of their whole audience.".localize().format(m.name, c.title, money(c.cost)) + "\n\n" +
                showcaseRiskText(c.title, risk),
                ["Take the stage ({0} cr.)".localize().format(money(c.cost)), "Decline".localize()], makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            var g = co.currentGame, s = st(co), name = BY_KEY[c.k].name;
            if (!g || g.id !== c.gid) return;
            try { co.adjustCash(-c.cost, "{0} showcase".localize().format(name)); } catch (e) {}
            if (!g.flags) g.flags = {};
            g.flags.acShowcase = c.k;
            if (Math.random() < ACM.luck.bad(showcaseRisk(g), co)) {
                var lost = Math.min(g.hypePoints || 0, Math.round(c.hype / 2));
                g.hypePoints = Math.max(0, (g.hypePoints || 0) - lost);
                g.flags.acShowcaseCrashed = true;
                s.pts[c.k] = Math.max(0, (s.pts[c.k] || 0) - SHOWCASE_FAIL_PTS);
                notify(co, c.title + " on stage", "The demo of {0} froze in the middle of {1}'s showcase, in front of their whole audience. The presenter filled the silence for a minute before the stream cut to the next game, and clips of the frozen screen are everywhere.".localize().format(c.title, name) + "\n\n" +
                    (lost > 0 ? "{0} loses {1} hype, and {2} is not pleased.".localize().format(c.title, lost, name) : "{0} is not pleased.".localize().format(name)), "SalesReports");
                return;
            }
            g.hypePoints = (g.hypePoints || 0) + c.hype;
            s.pts[c.k] = Math.min(MAX_PTS, (s.pts[c.k] || 0) + 2);
            notify(co, c.title + " on stage", "{0} was shown at {1}'s showcase. The game gains {2} hype.".localize().format(c.title, name, c.hype), "SalesReports");
        });

        addEvent(ID.genre, function (co, c, week) {
            var m = BY_KEY[c.k], p = findPlatform(co, c.pid);
            noteWait(co, c);
            var span = spanText(promiseSpan(co, c)), an = /^([aeiou]|RPG|MMO)/i.test(c.gn || "");
            var ask = c.wait == null
                ? (an ? "If your studio releases an {0} game on the {1} within {2}, {3} will feature it in their own promotion.".localize()
                      : "If your studio releases a {0} game on the {1} within {2}, {3} will feature it in their own promotion.".localize()).format(c.gn, c.pn, span, m.name)
                : c.waitTitle
                    ? (an ? "If your studio releases an {0} game on the {1} within {2} after {3}, the game you are making now, comes out, {4} will feature it in their own promotion.".localize()
                          : "If your studio releases a {0} game on the {1} within {2} after {3}, the game you are making now, comes out, {4} will feature it in their own promotion.".localize()).format(c.gn, c.pn, span, c.waitTitle, m.name)
                    : (an ? "If your studio releases an {0} game on the {1} within {2} after the game you are making now comes out, {3} will feature it in their own promotion.".localize()
                          : "If your studio releases a {0} game on the {1} within {2} after the game you are making now comes out, {3} will feature it in their own promotion.".localize()).format(c.gn, c.pn, span, m.name);
            return decision(ID.genre, "A request from {0}".localize().format(m.name),
                "{0} says the {1} is short of good {2} games, and players keep asking for them.".localize().format(m.name, c.pn, c.gn) + " " +
                ask + (p ? gateNote(co, p) : ""),
                ["We'll make one".localize(), "Not for us".localize()], p ? platformImage(p, week) : makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            var span = promiseSpan(co, c);
            st(co).promises.push({ type: "genre", k: c.k, pid: c.pid, pn: c.pn, genre: c.genre, gn: c.gn, due: Math.floor(co.currentWeek) + span, span: span, wait: waitFor(co, c) });
        });

        addEvent(ID.gift, function (co, c, week) {
            var m = BY_KEY[c.k], p = findPlatform(co, c.pid);
            noteWait(co, c);
            var span = spanText(promiseSpan(co, c));
            var ask = c.wait == null
                ? "In return they expect a game on the {0} within {1}. Without one, they invoice the licence after all.".localize().format(c.pn, span)
                : c.waitTitle
                    ? "In return they expect a game on the {0} within {1} after {2}, the game you are making now, comes out. Without one, they invoice the licence after all.".localize().format(c.pn, span, c.waitTitle)
                    : "In return they expect a game on the {0} within {1} after the game you are making now comes out. Without one, they invoice the licence after all.".localize().format(c.pn, span);
            return decision(ID.gift, "{0} offers a free licence".localize().format(m.name),
                "{0} wants your studio on the {1} and offers the development licence for free, with launch partner support worth {2} hype for your first game on it.".localize().format(m.name, c.pn, HYPE_LAUNCH_PARTNER) + "\n\n" +
                ask + (p ? gateNote(co, p) : ""),
                ["Sign the deal".localize(), "Not interested".localize()], p ? platformImage(p, week) : makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            var p = findPlatform(co, c.pid), s = st(co);
            if (!p || licensed(co, p)) return;
            var lv = levelOf(co, c.k);
            var cost = round500((p.licencePrize || 0) * (1 - LICENCE_OFF[lv]));
            co.licencedPlatforms.push(p);
            if (co.availablePlatforms) co.availablePlatforms.remove(p);
            s.hype[p.id] = HYPE_LAUNCH_PARTNER;
            var span = promiseSpan(co, c);
            s.promises.push({ type: "gift", k: c.k, pid: p.id, pn: p.name, cost: cost, due: Math.floor(co.currentWeek) + span, span: span, wait: waitFor(co, c) });
            try { UI.updateStatusBar(co); } catch (e) {}
        });

        // Paid when the game comes out, as a share of that game's cost: paid up
        // front, any small exclusive kept a share of the latest big games.
        addEvent(ID.deal, function (co, c, week) {
            var m = BY_KEY[c.k], pct = typeof c.pct === "number" ? c.pct : 0.2, est = c.est || c.pay || 0, ip = inProduction(co);
            return decision(ID.deal, "{0} proposes an exclusive".localize().format(m.name),
                (est > 0
                    ? "{0} offers to pay {1}% of the cost of your next new game if it comes out only on their platforms, around {2} cr. for a game like your latest ones. They pay when the game comes out.".localize().format(m.name, Math.round(pct * 100), money(est))
                    : "{0} offers to pay {1}% of the cost of your next new game if it comes out only on their platforms. They pay when the game comes out.".localize().format(m.name, Math.round(pct * 100))) + " " +
                "Until then your studio releases nothing on other makers' platforms, ports included.".localize() +
                (ip.games.length || ip.ports.length ? " " + (co.currentGame && co.currentGame.title
                    ? "{0}, the game you are making now, and any ports already under way are not part of the deal.".localize().format(co.currentGame.title)
                    : "The game you are making now and ports already under way are not part of the deal.".localize()) : "") + "\n\n" +
                "Break the deal and much of their trust goes with it.".localize(),
                ["Sign the deal".localize(), "Decline".localize()], makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            var ip = inProduction(co);
            st(co).deal = { k: c.k, pct: typeof c.pct === "number" ? c.pct : 0.2, from: Math.floor(co.currentWeek), games: ip.games, ports: ip.ports };
        });

        addEvent(ID.hard, function (co, c, week) {
            var m = BY_KEY[c.k], plats = marketOf(c.k, week).map(function (p) { return p.name; });
            return decision(ID.hard, "{0} is struggling".localize().format(m.name),
                "{0} is losing ground, and its hardware business may not last much longer. They are asking the studios they trust for one more game on the {1} while it is still on sale. It would mean a great deal to them.".localize()
                    .format(m.name, plats.length ? plats.reduce(function (a, b) { return "{0} or {1}".localize("platform list").format(a, b); }) : ""),
                ["Stand by them".localize(), "Not now".localize()], makerImage(c.k, week));
        }, function (co, c, a) {
            if (a !== 0) return;
            st(co).promises.push({ type: "hard", k: c.k });
        });

        addEvent(ID.letter, function (co, c, week) {
            var m = BY_KEY[c.k];
            var said = c.kind === "port"
                ? "{0} writes that they are disappointed to see {1}, a port of {2}, on another maker's platform so soon. {2} was one of theirs, and they had counted on it staying with them.".localize()
                : c.kind === "remake"
                    ? "{0} writes that they are disappointed to see {1}, a remake of {2}, on another maker's platform so soon. {2} was one of theirs, and they had counted on it staying with them.".localize()
                    : "{0} writes that they are disappointed to see {1}, a sequel to {2}, on another maker's platform so soon. {2} was one of theirs, and they had counted on the series staying with them.".localize();
            return decision(ID.letter, "A letter from {0}".localize().format(m.name),
                said.format(m.name, c.title, c.orig) + "\n\n" + "How does your studio answer?".localize(),
                ["Apologize".localize(), "Promise the next one is theirs".localize(), "Ignore it".localize()], makerImage(c.k, week));
        }, function (co, c, a) {
            var s = st(co), mult = c.seq ? 2 : 1, m = BY_KEY[c.k];
            if (a === 1) {
                // A game already in production is not the "next one".
                var ip = inProduction(co);
                s.promises.push({ type: "next", k: c.k, pen: LETTER_LOSS.promise * mult, games: ip.games, ports: ip.ports });
                return;
            }
            var loss = (a === 0 ? LETTER_LOSS.apologize : LETTER_LOSS.ignore) * mult;
            s.pts[c.k] = Math.max(0, (s.pts[c.k] || 0) - loss);
            levelNotices(co, false);
            if (a === 2) notify(co, m.name + " takes note", (c.title ? "{0} got no answer from your studio about {1}. The relationship has cooled.".localize().format(m.name, c.title)
                : "{0} got no answer from your studio. The relationship has cooled.".localize().format(m.name)), "SalesReports");
        });
    }

    // ── Prices: discounted only inside the vanilla calls that read them ──
    var _depth = 0;
    function withPrices(fn, self, args) {
        var co = company();
        if (_depth > 0 || !co) return fn.apply(self, args);
        var saved = [], seen = [];
        try {
            _depth++;
            var list = (co.availablePlatforms || []).concat(co.licencedPlatforms || []);
            for (var i = 0; i < list.length; i++) {
                var p = list[i];
                if (!p || seen.indexOf(p) >= 0) continue;
                seen.push(p);
                var m = makerOf(p);
                if (!m) continue;
                var lv = levelOf(co, m.key);
                // After the Great Unlock (greatUnlock.js) Sony and Nintendo
                // platforms cost more to develop for.
                var extra = 1;
                try { if (window.ACM && ACM.greatUnlock) extra = ACM.greatUnlock.devFactor(co, p) || 1; } catch (eU) {}
                if (!lv && extra === 1) continue;
                saved.push([p, p.licencePrize, p.developmentCosts]);
                if (lv && p.licencePrize > 0) p.licencePrize = Math.max(500, round500(p.licencePrize * (1 - LICENCE_OFF[lv])));
                if (p.developmentCosts > 0) p.developmentCosts = round500(p.developmentCosts * (1 - DEVKIT_OFF[lv]) * extra);
            }
            return fn.apply(self, args);
        } finally {
            for (var j = 0; j < saved.length; j++) { saved[j][0].licencePrize = saved[j][1]; saved[j][0].developmentCosts = saved[j][2]; }
            _depth--;
        }
    }
    function wrap(obj, name) {
        if (!obj || typeof obj[name] !== "function" || obj[name]._acPartners) return;
        var orig = obj[name];
        var w = function () { return withPrices(orig, this, arguments); };
        w._acPartners = true;
        obj[name] = w;
    }
    function decoratePicker() {
        var co = company();
        if (!co) return;
        $(".simplemodal-data .platformButton").each(function () {
            var $row = $(this);
            if ($row.find(".acPtTag").length) return;
            var title = $row.find(".platformTitle").contents().filter(function () { return this.nodeType === 3; }).text().trim();
            var all = (co.availablePlatforms || []).concat(co.licencedPlatforms || []), p = null;
            for (var i = 0; i < all.length; i++) if (all[i] && all[i].name === title) { p = all[i]; break; }
            var m = makerOf(p);
            if (!m) return;
            var lv = levelOf(co, m.key);
            if (!lv) return;
            // Without TAG it goes under the row's hints (stackPickerLines below);
            // TAG rebuilds the row and shows it above. A licensed platform
            // shows only the devkit discount, the licence is paid already.
            var text = licensed(co, p)
                ? L(LEVEL_NAMES[lv]) + ": " + "Devkit -{0}%".localize().format(Math.round(DEVKIT_OFF[lv] * 100))
                : "{0}: licence -{1}%, devkit -{2}%".localize().format(L(LEVEL_NAMES[lv]), Math.round(LICENCE_OFF[lv] * 100), Math.round(DEVKIT_OFF[lv] * 100));
            $row.find(".platformTitle").after($('<div class="acPtTag"></div>').text(text));
        });
        // Under the game's hints (code_after.js stackPickerLines).
        try { if (window.ACM && ACM.stackPickerLines) ACM.stackPickerLines(); } catch (e) {}
    }
    function installWrappers() {
        wrap(GameManager, "buyPlatform");
        wrap(UI, "buyPlatform");
        wrap(UI, "_updateGameDefinitionCost");
        if (typeof UI.pickPlatformClick === "function" && !UI.pickPlatformClick._acPartners) {
            var orig = UI.pickPlatformClick;
            var w = function () {
                var r = withPrices(orig, this, arguments);
                try { decoratePicker(); } catch (e) {}
                return r;
            };
            w._acPartners = true;
            UI.pickPlatformClick = w;
        }
    }

    // ── Technical support: fewer bugs before the reviews ────────────────
    function onBeforeReview(e) {
        var co = e && e.company, g = e && e.game;
        if (!co || !g || !g.platforms || !g.bugs) return;
        if (!g.flags) g.flags = {};
        // Once per game, in case another mod rates a game twice.
        if (g.flags.acPartnerBugs !== undefined) return;
        var b = byMaker(g), r = 0;
        for (var k in b.map) if (b.map.hasOwnProperty(k)) r += b.map[k].length / b.n * BUGS_OFF[levelOf(co, k)];
        var cut = r > 0 ? Math.max(0, Math.round(g.bugs * r)) : 0;
        g.bugs -= cut;
        g.flags.acPartnerBugs = cut;
    }

    function onRelease(e) {
        var co = (e && e.company) || company(), g = e && e.game;
        if (!co || !g || notOwn(g)) return;
        // The game is already in the game log here, so a first replay counts it.
        var fresh = st(co).v !== 1;
        ensureInit(co);
        // Deal, promises and letters may not keep the release from counting.
        safe(function () { resolveOnRelease(co, g); });
        if (!fresh) applyGains(co, g, Math.floor(typeof g.releaseWeek === "number" ? g.releaseWeek : co.currentWeek));
        updateSlots(co);
        levelNotices(co, false, g);
        try { var m = mp(); if (m && m.sendStateNow) m.sendStateNow(); } catch (eS) {}
    }

    // ── Window (opened from the star menu) ──────────────────────────────
    var $dlg = null;
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/partners.css";
        document.head.appendChild(link);
    })();
    function promiseLines(co, k) {
        var s = st(co), out = [];
        s.promises.forEach(function (pr) {
            if (pr.k !== k) return;
            if (pr.type === "launch" || pr.type === "genre" || pr.type === "gift")
                out.push("Promise: a game on the {0} by {1}".localize().format(pr.pn, dateLabel(co, pr.due)));
            else if (pr.type === "next") out.push(L("Promise: your next game only on their platforms"));
            else if (pr.type === "hard") out.push("Promise: a game on their platforms while they last".localize());
        });
        if (s.deal && s.deal.k === k) out.push(L("Exclusive deal: your next game only on their platforms"));
        return out;
    }
    function render() {
        var co = company();
        if (!$dlg || !co) return;
        var s = ensureInit(co), week = Math.floor(co.currentWeek);
        // Makers the studio has a relationship with, or that sell a platform
        // now; Meta does not belong in the list in 1980.
        var rows = MAKERS.filter(function (m) { return (s.pts[m.key] || 0) >= 1 || marketOf(m.key, week).length > 0; })
            .sort(function (a, b) { return (s.pts[b.key] || 0) - (s.pts[a.key] || 0); });
        var html = '<div class="acPtSummary">' + esc("Strategic partners: {0} of {1}".localize().format(s.strat.length, STRATEGIC_SLOTS)) + "</div><div class=\"acPtList\">";
        rows.forEach(function (m) {
            var pts = s.pts[m.key] || 0, lv = levelOf(co, m.key), raw = rawLevel(pts);
            var lo = THRESH[lv], hi = lv < 4 ? THRESH[lv + 1] : MAX_PTS;
            var fill = lv < 4 ? Math.max(0, Math.min(100, (pts - lo) / (hi - lo) * 100)) : 100;
            var perks = [];
            if (LICENCE_OFF[lv]) perks.push("Licence -{0}%".localize().format(Math.round(LICENCE_OFF[lv] * 100)));
            if (DEVKIT_OFF[lv]) perks.push("Devkit -{0}%".localize().format(Math.round(DEVKIT_OFF[lv] * 100)));
            if (BUGS_OFF[lv]) perks.push("{0}% fewer bugs".localize().format(Math.round(BUGS_OFF[lv] * 100)));
            if (lv >= 4) perks.push(L("Co-marketing"));
            var notes = promiseLines(co, m.key);
            if (raw === 4 && lv === 3) notes.push(L("Waiting for a strategic partner slot"));
            if (!marketOf(m.key, week).length) notes.push(L("No platform on the market right now"));
            peerRows(co, m.key).filter(function (r) { return r.pts > Math.round(pts); }).forEach(function (r) { notes.push("Ahead of you with them: {0}".localize().format(r.name)); });
            html += '<div class="acPtRow' + (pts < 1 ? " acPtIdle" : "") + '">' +
                '<div class="acPtHead"><span class="acPtName">' + esc(m.name) + '</span><span class="acPtLevel">' + esc(L(LEVEL_NAMES[lv])) + '</span>' +
                '<span class="acPtPts">' + esc(lv < 4 ? Math.floor(pts) + " / " + hi : String(Math.floor(pts))) + "</span></div>" +
                '<div class="acPtBar"><span class="acPtFill" style="width:' + fill.toFixed(1) + '%"></span></div>' +
                '<div class="acPtPerks">' + esc(perks.length ? perks.join("  ·  ") : L("No discount yet")) + "</div>" +
                (notes.length ? '<div class="acPtNotes">' + notes.map(esc).join("<br>") + "</div>" : "") + "</div>";
        });
        html += "</div><div class=\"acPtHint\">" + esc(L("Release games on a maker's platforms to grow closer. Ports, remakes and sequels of their exclusives on other platforms anger them.")) + "</div>";
        $dlg.find(".acPtBody").html(html);
    }
    function show() {
        var co = company();
        if (!co || $dlg) return;
        ensureInit(co);
        $dlg = $('<div id="acPartnersWindow" class="windowBorder" style="display:none"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + esc(L("Platform Partners")) + "</div>");
        $dlg.append('<div class="acPtBody"></div>');
        $("body").append($dlg);
        render();
        try { GameManager.pause(true); } catch (e) {}
        $dlg.gdDialog({ popout: true, close: true, zIndex: 7400, onClose: function () {
            if ($dlg) $dlg.remove();
            $dlg = null;
            try { GameManager.resume(true); } catch (e2) {}
        } });
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch (eU) {}
    }
    window.acShowPartners = show;

    // ── Wiring ──────────────────────────────────────────────────────────
    window.ACM = window.ACM || {};
    ACM.partners = {
        MAKERS: MAKERS, THRESH: THRESH, LEVEL_NAMES: LEVEL_NAMES, LICENCE_OFF: LICENCE_OFF, DEVKIT_OFF: DEVKIT_OFF, BUGS_OFF: BUGS_OFF, ID: ID,
        SHOWCASE: SHOWCASE, SHOWCASE_RISK: SHOWCASE_RISK, showcaseRisk: showcaseRisk, showcaseRiskText: showcaseRiskText,
        makerOf: makerOf, levelOf: function (key) { var co = company(); return co ? levelOf(co, key) : 0; },
        points: function (key) { var co = company(); return co ? (st(co).pts[key] || 0) : 0; },
        state: function () { var co = company(); return co ? st(co) : null; },
        gainsFor: function (game) { var co = company(); return co ? gainsFor(co, game, Math.floor(co.currentWeek)) : {}; },
        summary: function (co) {
            co = co || company();
            if (!co || !co.flags || !co.flags.acPartners) return { top: 0, approved: 0 };
            var top = 0, approved = 0;
            MAKERS.forEach(function (m) { var lv = levelOf(co, m.key); top = Math.max(top, lv); if (lv >= 2) approved++; });
            return { top: top, approved: approved };
        },
        // For the autopilot probe.
        tick: tick, onRelease: onRelease, replay: function () { var co = company(); if (co) { st(co).v = 0; ensureInit(co); } },
        open: function (id, ctx) { var co = company(); if (co) st(co).q[ID[id] || id] = ctx; },
        show: show, render: render, withPrices: withPrices
    };

    registerEvents();
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { tick(); } catch (e) {} });
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (e) { try { onRelease(e); } catch (er) {} });
    GDT.on(GDT.eventKeys.gameplay.beforeGameReview, function (e) { try { onBeforeReview(e); } catch (er) {} });
    GDT.on(GDT.eventKeys.saves.loaded, function () { try { var co = company(); if (co) { ensureInit(co); updateSlots(co); levelNotices(co, true); } } catch (e) {} });
    GDT.on(GDT.eventKeys.mod.allLoaded, function () { try { installWrappers(); } catch (e) {} });
    var hook = setInterval(function () {
        var m = mp();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(hook);
        m.addPart(function (co) {
            var s = st(co), out = {};
            for (var k in s.pts) if (s.pts.hasOwnProperty(k) && s.pts[k] >= 1) out[k] = [Math.round(s.pts[k]), levelOf(co, k)];
            return { prt: out };
        });
    }, 200);
})();
