// ******************************************************************************************
// FILE: mpFranchises.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// The award show of the Franchises add-on, with the other studios of a
// multiplayer room among the nominees.
//
// Franchises (window.FRM) runs its show in each game on its own: nominations
// in the first week of December (FRM.awards.nominate) from the studio's own
// games, the AI studios' (window.acGetRivals) and made-up ones, winners in the
// last week (FRM.awards.ceremony). Two studios in a room therefore each had a
// show the other one was not in.
//
// Every studio sends its releases of the last two years in its snapshot (key
// "fra"). While Franchises picks its nominees, acGetRivals also returns the
// other studios of the room as rivals with those games, so the add-on judges
// them by its own rules. The list is swapped only during that call.
//
// A studio that is months behind has not released its autumn games yet when
// the first game reaches December. In a New Year sync room the ceremony then
// waits: Franchises holds a show left open in January, after the sync has
// brought everyone to the New Year, and the games that came in since the
// nominations are added first (addLate). The show keeps its December date.
//
// A game that still missed its show (a slower studio at free pace, a studio
// that was offline) is offered to the next one, up to a year late.
//
// The winners are drawn in each game on its own and can differ.
//
// State: company.flags.acFrShow = {seen: {game id: absolute release week}},
// the other studios' games a show has judged. Ids are unique, so a studio
// that leaves the room and joins again does not bring the same games twice.
(function () {
    "use strict";

    var YEAR = 48, SENT_WEEKS = 2 * YEAR, SENT_MAX = 24, NAME_MAX = 80;
    var PEER = "acpeer:", LATE = ":late";
    // How long a show waits for the room to connect, from the nominations.
    var CONNECT_WEEKS = 8;

    function company() { return (typeof GameManager !== "undefined" && GameManager.company) || null; }
    function mp() { return (window.ACM && ACM.mp) || null; }
    function inRoom(co) { var a = co && co.flags && co.flags.acMp; return !!(a && a.room && mp() && mp().getPeers); }
    function num(v) { return typeof v === "number" && isFinite(v); }
    // Another player's text ends up in the add-on's notices and windows.
    function plain(s) { return String(s == null ? "" : s).replace(/[<>{}]/g, "").slice(0, NAME_MAX); }
    // Release weeks travel on the absolute scale of the New Year sync
    // (multiplayer.js absWeekOf).
    function offset(co) {
        try { if (typeof ACM.getPrologueWeeks === "function") return YEAR - (ACM.getPrologueWeeks(co) || 0); } catch (e) {}
        return YEAR;
    }
    function monthOf(co, week) { try { return co.getDate(week).month; } catch (e) { return 0; } }

    var _shared = {};
    function share(what, e) {
        if (_shared[what]) return;
        _shared[what] = true;
        try { ACM.shareError({ date: new Date().toISOString(), msg: "Franchises award show: " + what, location: "mpFranchises.js", stack: String((e && (e.stack || e.message)) || e) }); } catch (e2) {}
    }

    // ── What this studio sends ────────────────────────────────────────
    var _licensed = {};
    function isLicensed(g) {
        if (_licensed.hasOwnProperty(g.id)) return _licensed[g.id];
        var v = false;
        try { v = !!(window.FRM && FRM.licenses && FRM.licenses.licenseOf && FRM.licenses.licenseOf(g)); } catch (e) {}
        return (_licensed[g.id] = v);
    }
    // Ports and expansion packs are out, as in the add-on's own list.
    function part(co) {
        var log = (co && co.gameLog) || [], off = offset(co), from = (co.currentWeek || 0) - SENT_WEEKS, out = [];
        for (var i = log.length - 1; i >= 0 && out.length < SENT_MAX; i--) {
            var g = log[i], f = (g && g.flags) || {};
            if (!g || !num(g.releaseWeek)) continue;
            if (g.releaseWeek < from) break;
            if (f.portOf != null || f.isExtensionPack) continue;
            var sc = ACM.getAverageGameScore ? ACM.getAverageGameScore(g) : g.score;
            if (!num(sc)) continue;
            var e = { i: String(g.id), t: g.title || "", w: Math.floor(g.releaseWeek + off), s: Math.round(sc * 100) / 100,
                      r: Math.round(num(g.totalSalesCash) ? g.totalSalesCash : 0), z: String(g.gameSize || "small").toLowerCase(),
                      g: ACM.genreKey ? ACM.genreKey(g.genre) : (g.genre && g.genre.id) || "" };
            // The add-on clears sequelTo on reboots and spin-offs and keeps
            // the parent in its own flags.
            if (g.sequelTo || f.frmRebootOf != null || f.frmSpinOffOf != null) e.q = 1;
            if (isLicensed(g)) e.l = 1;
            out.push(e);
        }
        return { fra: out };
    }

    // ── The other studios, as the add-on reads a rival ────────────────
    // pick(id, week) gives the week to judge a game in (this game's own
    // weeks), or null to leave it out.
    function roomStudios(co, pick, suffix) {
        var peers = mp().getPeers() || [], off = offset(co), list = [];
        for (var i = 0; i < peers.length; i++) {
            var p = peers[i], games = (p.state && p.state.fra) || [], log = [];
            for (var k = 0; k < games.length; k++) {
                var e = games[k];
                if (!e || !e.i || !num(e.w) || !num(e.s) || !e.t) continue;
                var week = pick(String(e.i), e.w - off);
                if (week === null) continue;
                var entry = { title: plain(e.t), week: week, score: Math.max(0, Math.min(10.25, e.s)), revenueGained: num(e.r) ? e.r : 0,
                              size: String(e.z || "small"), genre: String(e.g || ""), acId: String(e.i), acWeek: e.w };
                if (e.q) entry.sequelOf = "?";
                if (e.l) entry.frmLicense = true;
                log.push(entry);
            }
            if (log.length) list.push({ id: PEER + p.id + (suffix || ""), name: plain(p.name) || "Studio", color: p.color, fans: p.fans || 0, gameLog: log });
        }
        return list;
    }
    function seenOf(co) { var m = co.flags.acFrShow; return m && m.seen ? m.seen : null; }
    function markSeen(co, list) {
        var old = seenOf(co) || {}, seen = {}, from = (co.currentWeek || 0) + offset(co) - SENT_WEEKS - YEAR, id;
        for (id in old) if (old.hasOwnProperty(id) && old[id] >= from) seen[id] = old[id];
        for (var i = 0; i < list.length; i++) for (var k = 0; k < list[i].gameLog.length; k++) seen[list[i].gameLog[k].acId] = list[i].gameLog[k].acWeek;
        co.flags.acFrShow = { seen: seen };
    }

    // Runs fn while acGetRivals returns the AI studios plus `list`. The AI
    // studios' own array is never touched.
    function withStudios(list, fn) {
        var orig = window.acGetRivals;
        window.acGetRivals = function () {
            var base = typeof orig === "function" ? orig.apply(this, arguments) || [] : [];
            return base.concat(list);
        };
        try { return fn(); } finally { window.acGetRivals = orig; }
    }

    // ── Games that came in after the nominations ──────────────────────
    // The add-on nominates the whole year once more on a copy of the company,
    // which ranks the late games against every real game by its own rules. The
    // copy's random numbers run out after the two per rival game (visuals and
    // audio), so the made-up games stay at the lowest score and push nobody
    // out. The late games then take the lowest places in the open show; the
    // player's own nominations have been announced and stay.
    function addLate(co, rec, nominate) {
        var seen = seenOf(co) || {}, from = num(rec.from) ? rec.from : rec.week - YEAR, i, k, c;
        function inYear(week) { return week > from && week <= rec.week; }
        var late = roomStudios(co, function (id, week) { return inYear(week) && !seen[id] ? week : null; }, LATE);
        if (!late.length) return 0;
        var known = roomStudios(co, function (id, week) { return inYear(week) && seen[id] ? week : null; });
        var copy = Object.create(co), flags = {}, left = 0;
        for (k in co.flags) if (co.flags.hasOwnProperty(k)) flags[k] = co.flags[k];
        flags.frmAwards = { shows: [], said: {}, rivalPts: {}, boost: 0, goty: {}, titles: [], cut: from };
        copy.flags = flags;
        copy.notifications = null;
        copy.getRandom = function () { return left-- > 0 ? Math.random() : 0; };
        var add = withStudios(known.concat(late), function () {
            var all = window.acGetRivals();
            for (i = 0; i < all.length; i++) {
                var log = (all[i] && all[i].gameLog) || [];
                for (k = 0; k < log.length; k++) if (log[k] && num(log[k].week) && num(log[k].score) && inYear(log[k].week)) left += 2;
            }
            return nominate(copy, rec.week);
        });
        if (!add || !add.cats) return 0;
        function isLate(n) { var r = String(n.r || ""); return r.indexOf(PEER) === 0 && r.slice(-LATE.length) === LATE; }
        var placed = 0;
        for (i = 0; i < rec.cats.length; i++) {
            var cat = rec.cats[i], size = cat.nominees.length, other = null;
            for (c = 0; c < add.cats.length; c++) if (add.cats[c].id === cat.id) other = add.cats[c];
            if (!other) continue;
            var field = cat.nominees.slice();
            for (c = 0; c < other.nominees.length; c++) if (isLate(other.nominees[c])) field.push(other.nominees[c]);
            if (field.length === size) continue;
            field.sort(function (a, b) { return b.n - a.n; });
            for (c = field.length - 1; c >= 0 && field.length > size; c--) if (!field[c].p) field.splice(c, 1);
            for (c = 0; c < field.length; c++) if (cat.nominees.indexOf(field[c]) === -1) placed++;
            cat.nominees = field;
        }
        // Studio of the Year counts each studio's releases.
        if (rec.studios) for (k = 0; k < late.length; k++) rec.studios[late[k].name] = (rec.studios[late[k].name] || 0) + late[k].gameLog.length;
        markSeen(co, late);
        return placed;
    }

    // The room is still connecting (a save loaded right before the New Year):
    // its studios are not known yet.
    function connecting(rec, week) {
        var st = mp().status(), s = st && st.state;
        return (s === "connecting" || s === "reconnecting") && week < rec.week + CONNECT_WEEKS;
    }
    // An online studio of a New Year sync room that has not passed the week of
    // the nominations yet. One more than a year behind holds nobody, as in the
    // sync itself.
    function someoneBehind(co, rec) {
        var st = mp().status();
        if (!st || st.state !== "joined" || st.mode !== "sync") return false;
        var at = Math.floor(rec.week + offset(co)), peers = mp().getPeers();
        for (var i = 0; i < peers.length; i++) {
            var p = peers[i];
            if (p.online && num(p.abs) && p.abs <= at && p.abs > at - YEAR) return true;
        }
        return false;
    }
    // The last December week up to `week`, for the show's date.
    function decemberWeek(co, rec, week) {
        var w = rec.week;
        while (w + 1 <= week && monthOf(co, w + 1) === 12) w++;
        return w;
    }

    // ── The two calls of the add-on ───────────────────────────────────
    var installed = false;
    function install() {
        var aw = window.FRM && FRM.awards;
        if (installed || !aw || typeof aw.nominate !== "function" || typeof aw.ceremony !== "function") return false;
        installed = true;
        var nominate = aw.nominate, ceremony = aw.ceremony;

        aw.nominate = function (co, week) {
            var self = this, args = arguments, studios = null;
            try {
                if (inRoom(co) && num(week)) {
                    var s = co.flags.frmAwards, from = s && num(s.cut) ? s.cut : week - YEAR, seen = seenOf(co);
                    studios = roomStudios(co, function (id, w) {
                        if (w > from) return w <= week ? w : null;
                        // Missed its own show: judged with this year's games.
                        return seen && !seen[id] && w > from - YEAR ? Math.min(week, from + 0.01) : null;
                    });
                }
            } catch (e) { studios = null; share("nominations", e); }
            if (!studios) return nominate.apply(self, args);
            var rec = withStudios(studios, function () { return nominate.apply(self, args); });
            if (rec) markSeen(co, studios);
            return rec;
        };

        aw.ceremony = function (co, week) {
            var held = week;
            try {
                var s = co && co.flags && co.flags.frmAwards, rec = s && s.open;
                if (rec && !rec.held && rec.cats && num(rec.week) && inRoom(co)) {
                    if (connecting(rec, week)) return null;
                    if (monthOf(co, week) === 12) {
                        if (someoneBehind(co, rec)) return null;
                    } else held = decemberWeek(co, rec, week);
                    addLate(co, rec, function (c, w) { return nominate.call(aw, c, w); });
                }
            } catch (e) { share("late games", e); }
            return ceremony.call(this, co, held);
        };
        return true;
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () { try { install(); } catch (e) {} });
    GDT.on(GDT.eventKeys.saves.loaded, function () { try { install(); } catch (e) {} });
    GDT.on(GDT.eventKeys.saves.newGame, function () { try { install(); } catch (e) {} });

    var hook = setInterval(function () {
        var m = mp();
        if (!m || typeof m.addPart !== "function") return;
        clearInterval(hook);
        m.addPart(part);
    }, 200);

    window.ACM = window.ACM || {};
    ACM.mpFranchises = { part: part, roomStudios: roomStudios, install: install };
})();
