// ******************************************************************************************
// FILE: multiplayer.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Multiplayer client. Every player runs an own company in an own game; a
//   room on a relay server (_server/acm-relay/server.js) passes each studio's
//   snapshot to the others, who see it in the Multiplayer window (sidebar
//   button, mpWindow.js), as a row in the Industry Overview, in the rank
//   widget and as queue notifications when the other studio ships a game. No
//   shared simulation and no game-time sync yet: each game runs at its own
//   pace and peers show the date they are at.
//
// Transport: the renderer's WebSocket. Measured in the game's runtime
// (node-webkit 0.8.6 / Chromium 30, 2026-10-05): ws:// and wss:// both work
// from here, while Node's https rejects modern certificates (CA list from
// 2013), so nothing in this file goes through Node. wss:// needs a server
// that still offers ECDHE + AES-CBC suites, because Chromium 30 offers no
// AES-GCM (see server.js).
//
// Traffic: the first snapshot after a (re)join is sent in full, every later
// one only carries the top-level keys that changed (week/date/fans/cash on a
// normal week, ~170 bytes instead of ~1.3 KB). The server merges the deltas,
// so a player joining later still receives the full state in its welcome.
// The welcome's sendMs sets how often routine week ticks go out (the
// Cloudflare relay asks for 60 s, server.js says nothing and keeps 1 s);
// releases always go out at once.
//
// Hosts: the room code travels in the address as well (wss://host/?room=CODE)
// because the Cloudflare relay (_server/acm-relay-cloudflare) routes each room
// to its own Durable Object before the socket opens; server.js ignores it. The
// heartbeat is the exact text PING_TEXT, which Cloudflare answers at the edge
// without waking the room (setWebSocketAutoResponse), so the latency comes
// from the local send time instead of a timestamp in the message.
//
// Room passwords: the plaintext never leaves this file. join() turns it into
// key = sha256("acm-room|" + CODE + "|" + password) (Node's crypto, which
// node-webkit exposes to the page), the save keeps only that key so a reload
// reconnects without asking again, and the server stores a salted hash of it.
//
// Steam name: vanilla's Steam.api (greenworks) getSteamId().screenName, sent
// in hello unless the player turned it off (settings['mp-show-steam']). In
// the real game Steam initialises through vanilla's own Steam.isAvailable();
// a copy of the game started outside Steam (the autopilot sandboxes) has no
// steam_appid.txt and gets no name. Measured 2026-10-05 with GDT's app id:
// screenName, accountId, staticAccountId, isValid, level, type, flags.
//
// State:
//   company.flags.acMp = { server, room, id, key }  per save; a loaded save with
//                                                   the flag reconnects by itself
//   peers (memory only)                             rebuilt from the server on join
//
// API (window.ACM.mp):
//   join(server, room, password)   leave()   status()   getPeers()   hasPeers()
//   onChange(fn)   security(server)   newRoomCode()   steamName()
//   setShowSteam(on)   showSteam()
//   sendChat(text) -> "" or reason   getChat()   unreadChat()   setChatVisible(on)
//   sendState()          (week ticks and releases call it; exposed for probes)
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    var PROTOCOL = 1;
    // The mod's own relay: _server/acm-relay-cloudflare on the mod's Cloudflare
    // account (Workers Free plan).
    var DEFAULT_SERVER = "wss://acm-relay.alviun123.workers.dev";
    var SEND_MIN_MS = 1000;
    var SEND_MAX_MS = 600000;
    var RECENT_GAMES = 8;
    var CAT_MAX = 200;
    // The year recap waits this long after the turn of the year, so the
    // other studios' year-end snapshots (sent at their own turn) are in.
    var RECAP_DELAY_MS = 3000;
    var PING_EVERY_MS = 25000;
    var PING_TEXT = '{"t":"ping"}';
    // Silence longer than this means a half-open socket (sleeping laptop,
    // Wi-Fi switch): Chromium 30 does not expose ws pings to JavaScript, so
    // the application pong is the only liveness signal the client sees.
    var DEAD_AFTER_MS = 60000;
    var PRESENCE_NOTICE_COOLDOWN_MS = 5 * 60 * 1000;
    // Studios per room: four is the room size the multiplayer probes cover
    // (quadprobe). The relays refuse the
    // fifth with room_full; the client refuses it first, so an older relay
    // with a higher limit still holds rooms to four.
    var MAX_STUDIOS = 4;
    function roomFullText(code) { return "Room {0} is full: {1} studios already play there.".localize().format(code, MAX_STUDIOS); }
    // Peer colours, chosen away from the seven AI studios (#E74C3C, #9B59B6,
    // #2980B9, #16A085, #E67E22, #C2185B, #D22DFF) and the player's #27AE60. Picked by
    // a hash of the peer id, so every client shows a studio in the same colour.
    var PEER_COLORS = ["#00ACC1", "#F1C40F", "#3F51B5", "#8D6E63", "#607D8B", "#EC407A", "#7CB342", "#5E35B1"];
    var RECONNECT_STEPS = [1000, 2000, 5000, 10000, 15000];
    var FATAL_CODES = { upgrade_required: 1, bad_id: 1, bad_room: 1, replaced: 1, room_full: 1,
                        bad_password: 1, bad_key: 1, locked_out: 1 };

    var session = null;       // { server, room, id, name, key }
    var roomLocked = false;
    var roomOwner = false;
    var ws = null;
    var state = "idle";       // idle | connecting | joined | reconnecting | error
    var lastError = "";
    // What the welcome found ({ room, mine, noKey, code }): the joined-room
    // notice gets the warning in English, the window a translated one.
    var cfgWarn = null;
    var roomCfg = null;
    var peers = {};           // id -> { id, name, online, mod, state, seen, color, presenceAt }
    var peersKnown = false;
    var reconnectTry = 0;
    var reconnectTimer = null;
    var fatal = false;
    var listeners = [];
    var lastSentAt = 0;
    var sendTimer = null;
    var lastSent = null;      // the snapshot the server holds for us (null = send full)
    var pingTimer = null;
    var pingSentAt = 0;
    var routineMs = SEND_MIN_MS;
    // Room chat: the server keeps the room's last 30 lines and sends them in
    // the welcome; live lines arrive as chat messages (sender included). The
    // window marks lines read while it shows the chat; otherwise lines from
    // others count as unread for the sidebar badge.
    var CHAT_KEEP = 50;
    var CHAT_MAX_LEN = 300;
    var CHAT_MIN_GAP_MS = 800;
    var chatLog = [];
    var chatUnread = 0;
    var chatVisible = false;
    var lastChatAt = 0;
    var ROLLBACK_NOTICE_COOLDOWN_MS = 2 * 60 * 1000;

    // New Year sync (room mode "sync", chosen by the room's creator): nobody
    // enters a new year until every online member who is in step has reached
    // it too. Displayed years are always 48 raw weeks (CLAUDE.md, Prolog), so
    // positions compare as absolute weeks (absWeekOf). The game is held
    // SYNC_EDGE weeks before the boundary; a member more than a year behind
    // (late join, older save) holds nobody until caught up; "Don't wait"
    // skips a member for one New Year, and so does five minutes without any
    // progress from them while someone waits.
    var YEAR_WEEKS = 48;
    var SYNC_EDGE = 0.5;
    var SYNC_IDLE_SKIP_MS = 5 * 60 * 1000;
    // 12 messages a minute while waited on; incoming WebSocket messages bill
    // 20:1 on Cloudflare, so under one request a minute.
    var WAITED_SEND_MS = 5000;
    // How long a new join waits for the room's peek answer (joinRefusal).
    var LEN_CHECK_MS = 5000;
    var lenCheckTimer = null;
    var sync = { holding: false, year: 0, heldSpeed: null, since: 0, waitingFor: [], ignore: {}, catchUpSet: false, catchUpFrom: 1, key: "" };
    var roomPaused = null;      // { by, at }: the room-wide pause, from the welcome or a signal
    var pausedByRoom = false;   // this game was paused by that signal (not by its player)
    var peerProgressAt = {};    // id -> when its position last moved
    var lastSentYear = null;
    var lastHeard = 0;
    var rttMs = null;
    var bytesOut = 0, bytesIn = 0;

    function company() {
        try { return (typeof GameManager !== "undefined" && GameManager.company) || null; } catch (e) { return null; }
    }

    // The running copy's own version first (mainMenuBadge.js). The game's mod
    // list can hold more than one entry with this id (Workshop copies of the
    // mod keep it), and the first one is not always the copy that runs: one
    // installation sent no version at all (2026-10-21, "Version ?" on the
    // dashboard). The list is the fallback, an active entry with a version
    // before any other.
    function modVersion() {
        try { if (window.ACM && ACM.MOD_VERSION) return String(ACM.MOD_VERSION); } catch (e) {}
        try {
            var list = ModSupport.availableMods || [], any = "";
            for (var i = 0; i < list.length; i++) {
                var m = list[i];
                if (!m || m.id !== "allconsoles2026" || !m.version) continue;
                if (m.active) return String(m.version);
                if (!any) any = String(m.version);
            }
            return any;
        } catch (e) {}
        return "";
    }

    function randomId() {
        var s = "";
        for (var i = 0; i < 16; i++) s += "abcdefghijklmnopqrstuvwxyz0123456789".charAt(Math.floor(Math.random() * 36));
        return s;
    }

    // Room codes avoid look-alike characters (0/O, 1/I/L) so they survive
    // being read out over voice chat.
    function newRoomCode() {
        var a = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", s = "";
        for (var i = 0; i < 6; i++) s += a.charAt(Math.floor(Math.random() * a.length));
        return s;
    }

    // Local name: a top-level `var crypto` in a page script collides with the
    // DOM's read-only window.crypto (measured, mpprobe 2026-10-05).
    var nodeCrypto = null;
    try { nodeCrypto = require("crypto"); } catch (eC) {}

    function roomKey(code, password) {
        if (!password) return null;
        if (!nodeCrypto || typeof nodeCrypto.createHash !== "function") return undefined;
        return nodeCrypto.createHash("sha256").update("acm-room|" + code + "|" + password, "utf8").digest("hex");
    }

    function settingsStore() {
        try { var s = GDT.getDataStore("allconsoles2026"); if (!s.settings) s.settings = {}; return s; } catch (e) { return null; }
    }
    function showSteam() {
        var s = settingsStore();
        return !s || s.settings["mp-show-steam"] !== false;
    }
    // The display name cannot change during a session (Steam restarts the
    // game for an account switch), so the first non-empty answer is kept;
    // the window re-renders up to four times a second.
    var steamCache = "";
    function steamName() {
        if (steamCache) return steamCache;
        try {
            if (typeof Steam === "undefined" || typeof Steam.isAvailable !== "function" || !Steam.isAvailable()) return "";
            var id = Steam.api && typeof Steam.api.getSteamId === "function" ? Steam.api.getSteamId() : null;
            steamCache = id && id.isValid && id.screenName ? String(id.screenName).slice(0, 32) : "";
            return steamCache;
        } catch (e) { return ""; }
    }
    function sharedSteamName() { return showSteam() ? steamName() : ""; }

    function colorFor(id) {
        var h = 0;
        for (var i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
        return PEER_COLORS[Math.abs(h) % PEER_COLORS.length];
    }

    function emit() {
        for (var i = 0; i < listeners.length; i++) {
            try { listeners[i](); } catch (e) {}
        }
    }

    function setState(s, err) {
        state = s;
        if (err !== undefined) lastError = err;
        emit();
    }

    // ── Address classification ────────────────────────────────────────
    // wss:// is encrypted. ws:// is fine on the same machine, a home LAN or
    // a Tailscale/WireGuard tunnel (100.64.0.0/10, already encrypted by the
    // tunnel); anywhere else it travels in the clear.
    function security(server) {
        var s = String(server || (session && session.server) || "");
        var m = /^(wss?):\/\/\[?([^\]\/:]+)/i.exec(s);
        if (!m) return { level: "invalid", encrypted: false };
        if (m[1].toLowerCase() === "wss") return { level: "tls", encrypted: true };
        var host = m[2].toLowerCase();
        var oct = host.split(".").map(Number);
        var isIp = oct.length === 4 && oct.every(function (n) { return n >= 0 && n <= 255 && !isNaN(n); });
        if (host === "localhost" || host === "::1" || (isIp && oct[0] === 127)) return { level: "local", encrypted: false };
        if (isIp && oct[0] === 100 && oct[1] >= 64 && oct[1] <= 127) return { level: "tunnel", encrypted: true };
        if (/\.ts\.net$/.test(host)) return { level: "tunnel", encrypted: true };
        if (isIp && (oct[0] === 10 || (oct[0] === 192 && oct[1] === 168) || (oct[0] === 172 && oct[1] >= 16 && oct[1] <= 31))) return { level: "lan", encrypted: false };
        return { level: "plain", encrypted: false };
    }

    // ── Snapshot of the local studio ─────────────────────────────────
    function avgScore(g) {
        try { if (window.ACM && typeof ACM.getAverageGameScore === "function") return ACM.getAverageGameScore(g) || 0; } catch (e) {}
        return g && g.score || 0;
    }
    function round2(n) { return Math.round((n || 0) * 100) / 100; }

    // The room keeps the FIRST joiner's cfg: that is how a room created from
    // the new-game screen hands its settings (and its mode) to everyone who
    // joins it later from that screen (mpNewGame.js reads it with peek).
    function cfgOf(co) {
        var cfg = {};
        try { cfg.len = GameManager.flags.gameLengthModifier; } catch (e) {}
        try { cfg.set = (co && co.flags && co.flags.acPlatformSet) || "all"; } catch (e2) {}
        try {
            var names = co && co.flags && co.flags.acPlatformSetCustom;
            if (cfg.set === "custom" && names && names.length) cfg.custom = names.slice();
        } catch (e5) {}
        try { cfg.prologue = (window.ACM && ACM.getPrologueWeeks) ? ACM.getPrologueWeeks(co) : 0; } catch (e3) {}
        try { cfg.plats = Platforms.allPlatforms.length; } catch (e4) {}
        try { cfg.rivals = !(window.ACM && typeof ACM.rivalsEnabled === "function") || ACM.rivalsEnabled() ? "on" : "off"; } catch (e6) {}
        try {
            var f = (co && co.flags) || {};
            cfg.pirate = f.realisticPiracy ? "realistic" : f.pirateMode ? "on" : "off";
        } catch (e7) {}
        cfg.mode = (session && session.mode === "sync") ? "sync" : "free";
        // The AI studios are shared by the room (rivals.js); a later joiner
        // starts its own from the room's code when the room says so.
        try { if (co && co.flags && co.flags.acRvShare && !co.flags.acRvShare.off) cfg.ais = 1; } catch (e8) {}
        // Room list (lobby): only the creator's cfg counts, and the relay
        // lists the room only while it has no password.
        if (session && session.listed) cfg.list = true;
        return cfg;
    }

    function displayedYearOf(co, week) {
        var pro = 0;
        try { pro = (window.ACM && ACM.getPrologueWeeks) ? (ACM.getPrologueWeeks(co) || 0) : 0; } catch (e) {}
        return Math.floor((Math.floor(week || 0) + YEAR_WEEKS - pro) / YEAR_WEEKS);
    }

    // Every released game (expansion packs left out), oldest first, for the
    // other studios' game-history cards (rivals.js showPeerHistory). Rebuilt
    // only when a game is released or leaves the market, so a release or a
    // sell-out resends the list (about 120 bytes a game) and an ordinary week
    // sends nothing; fans and sales of a game still on sale are as of the
    // last rebuild.
    // The genre id (ACM.genreKey in code_before.js), so every studio in a
    // room and the statistics see the game's own id, not a translated name.
    function genreKey(gn) { return window.ACM && ACM.genreKey ? ACM.genreKey(gn) : (gn && (gn.id || gn.name)) || ""; }

    var catCache = { key: null, list: [] };
    function catalogOf(co) {
        var log = co.gameLog || [], soldOut = 0;
        for (var i = 0; i < log.length; i++) if (log[i] && log[i].soldOut) soldOut++;
        var last = log.length ? log[log.length - 1] : null;
        var key = log.length + "|" + soldOut + "|" + (last ? last.id : "");
        if (key === catCache.key) return catCache.list;
        var byId = {}, out = [];
        for (var b = 0; b < log.length; b++) if (log[b]) byId[log[b].id] = log[b];
        for (var j = 0; j < log.length; j++) {
            var g = log[j];
            if (!g || (g.flags && g.flags.isExtensionPack)) continue;
            var plat = g.platforms && g.platforms[0] ? g.platforms[0].name : "";
            var e = {
                t: g.title || "", g: genreKey(g.genre),
                // tp is the name in this player's language (shown to peers);
                // ti is the topic's id, so the relay's statistics never
                // depend on translation.
                tp: g.topic && (g.topic.name || g.topic.id) || "", ti: g.topic && g.topic.id || "", s: g.gameSize || "small",
                sc: round2(avgScore(g)), p: plat, n: g.platforms ? g.platforms.length : 0,
                y: displayedYearOf(co, g.releaseWeek),
                f: Math.round(g.fansChanged || 0), r: Math.round(g.totalSalesCash || 0), c: Math.round(g.costs || 0)
            };
            if (g.sequelTo && byId[g.sequelTo]) e.sq = byId[g.sequelTo].title;
            // MMO (vanilla game.flags.mmo): its own bar under Game sizes.
            if (g.flags && g.flags.mmo) e.mm = 1;
            // Every platform when there are several (Classic compilations
            // match on any of them).
            if (e.n > 1) {
                e.pl = [];
                for (var q = 0; q < g.platforms.length; q++) if (g.platforms[q]) e.pl.push(g.platforms[q].name);
            }
            out.push(e);
        }
        // The relay refuses messages over 128 KB; 200 games is about 30 KB.
        if (out.length > CAT_MAX) out = out.slice(out.length - CAT_MAX);
        catCache = { key: key, list: out };
        return out;
    }

    // Fans and cash at the turn of each displayed year (rivals.js records
    // company.flags.acFanHistory whether or not the AI rivals are on).
    function historyOf(co) {
        var h = (co.flags && co.flags.acFanHistory) || [], out = [];
        for (var i = Math.max(0, h.length - 60); i < h.length; i++) if (h[i]) out.push({ y: h[i].y, fans: h[i].fans || 0, cash: h[i].cash || 0 });
        return out;
    }

    function snapshot(co) {
        var d = null;
        try { d = co.getCurrentDate(); } catch (e) {}
        var log = co.gameLog || [];
        var games = 0, best = 0, genreCount = {}, topGenre = "", topCount = 0;
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || (g.flags && g.flags.isExtensionPack)) continue;
            games++;
            var sc = avgScore(g);
            if (sc > best) best = sc;
            var gid = genreKey(g.genre);
            if (gid) {
                genreCount[gid] = (genreCount[gid] || 0) + 1;
                if (genreCount[gid] > topCount) { topCount = genreCount[gid]; topGenre = gid; }
            }
        }
        var recent = [];
        for (var j = log.length - 1; j >= 0 && recent.length < RECENT_GAMES; j--) {
            var r = log[j];
            if (!r || (r.flags && r.flags.isExtensionPack)) continue;
            var plats = [];
            for (var k = 0; r.platforms && k < r.platforms.length; k++) if (r.platforms[k]) plats.push(r.platforms[k].name);
            recent.push({
                id: r.id, title: r.title,
                genre: genreKey(r.genre),
                genre2: genreKey(r.secondGenre),
                topic: r.topic && (r.topic.name || r.topic.id) || "",
                size: r.gameSize || "small",
                score: round2(avgScore(r)),
                platforms: plats,
                week: Math.floor(r.releaseWeek || 0),
                // Head-to-head between studios: the release week on the
                // shared absolute scale, and the studio's fans when the game
                // came out, so both games judge a clash on the same numbers.
                aw: Math.floor((r.releaseWeek || 0) + absOffset(co)),
                fr: Math.round((r.flags && r.flags.acFansAtRelease) || 0)
            });
        }
        var out = {
            name: co.name || "Studio",
            week: Math.floor(co.currentWeek || 0),
            date: d ? ("Y" + d.year + " M" + d.month + " W" + d.week) : "",
            year: d ? d.year : 0,
            fans: Math.round(co.fans || 0),
            cash: Math.round(co.cash || 0),
            level: co.currentLevel || 1,
            staff: co.staff ? co.staff.length : 1,
            // The player's own pause (pauseButton.js), not dialog pauses.
            paused: !!(typeof GameManager !== "undefined" && GameManager.playerPause),
            // Position for New Year sync: absolute displayed week, and the
            // year this game waits to enter (0 = not waiting).
            abs: Math.floor(absWeekOf(co)),
            syncAt: sync.holding ? sync.year : 0,
            games: games,
            best: round2(best),
            genre: topGenre,
            recent: recent,
            cat: catalogOf(co),
            hist: historyOf(co),
            // Vanilla's end-of-game score (showGameEnd sets company.flags.finalScore).
            final: co.flags && typeof co.flags.finalScore === "number" ? co.flags.finalScore : null
        };
        // Keys added by other files (mpDeals.js: consoles, publishing deals).
        for (var pi = 0; pi < parts.length; pi++) {
            try {
                var extra = parts[pi](co);
                for (var pk in extra) if (extra.hasOwnProperty(pk) && !out.hasOwnProperty(pk)) out[pk] = extra[pk];
            } catch (eP) {}
        }
        return out;
    }
    var parts = [];

    // Top-level keys whose serialized value changed since the last send.
    function diff(prev, next) {
        var d = {}, any = false;
        for (var k in next) {
            if (!next.hasOwnProperty(k)) continue;
            if (!prev || JSON.stringify(prev[k]) !== JSON.stringify(next[k])) { d[k] = next[k]; any = true; }
        }
        return any ? d : null;
    }

    // ── Transport ─────────────────────────────────────────────────────
    function send(obj) {
        if (!ws || ws.readyState !== 1) return false;
        try {
            var text = JSON.stringify(obj);
            ws.send(text);
            bytesOut += text.length;
            return true;
        } catch (e) { return false; }
    }

    // Weekly ticks at high game speed fire several times a second; the
    // snapshot goes out at most once per routineMs (the server's sendMs) with
    // a trailing send, so the last week is never lost. Nothing goes out when
    // nothing changed (paused game, menu open).
    // While another studio waits at New Year for this one, its banner shows
    // this game's date and its idle check reads this game's progress, so the
    // snapshot goes out every WAITED_SEND_MS instead of every routineMs (60 s
    // on the Cloudflare relay showed a minute-old date in the banner).
    function waitedOn() {
        var co = company();
        if (!co) return false;
        var abs = absWeekOf(co);
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state;
            if (p.online && s && s.syncAt && abs < s.syncAt * YEAR_WEEKS) return true;
        }
        return false;
    }

    function sendState() {
        if (state !== "joined") return;
        var now = Date.now();
        var wait = (waitedOn() ? Math.min(routineMs, WAITED_SEND_MS) : routineMs) - (now - lastSentAt);
        if (wait > 0) {
            if (!sendTimer) sendTimer = setTimeout(function () { sendTimer = null; sendState(); }, wait);
            return;
        }
        var co = company();
        if (!co) return;
        try {
            var s = snapshot(co);
            if (!lastSent) {
                if (send({ t: "state", d: s, full: true })) { lastSent = s; lastSentAt = now; }
                return;
            }
            var d = diff(lastSent, s);
            if (!d) return;
            if (send({ t: "state", d: d })) { lastSent = s; lastSentAt = now; }
        } catch (e) {}
    }

    // ── Down for the day ──────────────────────────────────────────────
    // The relay runs on a free plan whose daily limit stops every room until
    // 00:00 UTC. It then answers with the error "quota" and the seconds left
    // (HTTP 503 for the lists), counted here from this computer's clock, so a
    // clock that is off still waits the right time. The time shown is local.
    var DOWN_SPREAD_MS = 60000;
    var downUntil = 0, downNotice = 0;
    function isDown() { return downUntil > Date.now(); }
    function noteDown(m) {
        var s = m && +m.retryAfter;
        if (!(s > 0)) s = 600;
        downUntil = Date.now() + Math.min(s, 86400) * 1000;
        return downUntil;
    }
    function clockText(at) {
        var d = new Date(Math.round(at / 60000) * 60000);
        return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
    }
    function downText(until) {
        return "Multiplayer is down: the server has reached its daily limit. It is back at {0}.".localize().format(clockText(until || downUntil));
    }
    function downRoomText() {
        return "Multiplayer is down: the server has reached its daily limit. It is back at {0}, and your game then rejoins room {1} by itself. You can keep playing.".localize()
            .format(clockText(downUntil), session ? session.room : "");
    }
    // The 503 body of a list request, or null for any other failure.
    function downAnswer(xhr) {
        if (xhr.status !== 503) return null;
        try { var b = JSON.parse(xhr.responseText); return b && b.error === "quota" ? { until: noteDown(b) } : null; } catch (e) { return null; }
    }

    function clearReconnect() {
        if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    }

    // ±20 % jitter: several clients dropped by the same server restart do
    // not all come back in the same millisecond.
    function scheduleReconnect() {
        clearReconnect();
        if (!session || fatal) return;
        // Down for the day: one try once the server is back, spread over a
        // minute so not every studio arrives in the same second.
        if (isDown()) {
            reconnectTry = 1;
            reconnectTimer = setTimeout(connect, downUntil - Date.now() + 3000 + Math.random() * (window.__acAutopilotActive ? 0 : DOWN_SPREAD_MS));
            return;
        }
        var base = RECONNECT_STEPS[Math.min(reconnectTry, RECONNECT_STEPS.length - 1)];
        reconnectTry++;
        reconnectTimer = setTimeout(connect, Math.round(base * (0.8 + Math.random() * 0.4)));
    }

    function stopPing() {
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    }

    function sendPing() {
        if (!ws || ws.readyState !== 1) return;
        try {
            ws.send(PING_TEXT);
            bytesOut += PING_TEXT.length;
            pingSentAt = Date.now();
        } catch (e) {}
    }

    function startPing() {
        stopPing();
        lastHeard = Date.now();
        pingTimer = setInterval(function () {
            if (!ws || ws.readyState !== 1) return;
            if (Date.now() - lastHeard > DEAD_AFTER_MS) {
                // Half-open: force the close path, which reconnects.
                var s = ws;
                closeSocket();
                if (session && !fatal) { setState("reconnecting"); scheduleReconnect(); }
                try { s.close(); } catch (e) {}
                return;
            }
            sendPing();
        }, PING_EVERY_MS);
    }

    // wss://host        -> wss://host/?room=CODE
    // wss://host/path   -> wss://host/path?room=CODE
    function socketUrl(server, room) {
        var s = String(server), q = "room=" + encodeURIComponent(room);
        if (s.indexOf("?") >= 0) return s + "&" + q;
        if (/^wss?:\/\/[^\/]+$/i.test(s)) s += "/";
        return s + "?" + q;
    }

    function closeSocket() {
        stopPing();
        if (lenCheckTimer) { clearTimeout(lenCheckTimer); lenCheckTimer = null; }
        var s = ws;
        ws = null;
        if (s) {
            try { s.onopen = s.onmessage = s.onclose = s.onerror = null; } catch (e) {}
            try { s.close(); } catch (e2) {}
        }
    }

    function sendHelloJoin() {
        var co = company();
        var hello = { t: "hello", v: PROTOCOL, id: session.id, name: (co && co.name) || session.name || "Studio", mod: modVersion(), steam: sharedSteamName() };
        // The relay counts the studio in its statistics only when the player
        // said yes to them (the install's number, playStats.js).
        var st = statsToken();
        if (st) hello.stats = st;
        // The autopilot driver sets __acAutopilotActive and a developer machine
        // has ACM.dev (main.js): their studios stay out of the relay's
        // statistics. Players never send the flag.
        if (window.__acAutopilotActive === true || (window.ACM && window.ACM.dev)) hello.test = true;
        send(hello);
        var j = { t: "join", room: session.room, cfg: cfgOf(co) };
        if (session.key) j.key = session.key;
        send(j);
    }

    function lengthLabel(v) { return "{0} years".localize().format(Math.round(30 * v)); }

    // Every studio connected to a room at the same time runs the same mod
    // version, since snapshots and rules differ between versions. The relay
    // enforces it on join; the
    // peek's mods list lets the client refuse before hello, and the new-game
    // row before the company exists. Offline studios are not in the list, so
    // after an update the first studio back sets the version.
    function versionText(code, others, mine) {
        return "Room {0} plays All the Consoles {1}, and you have {2}. Everyone in a room needs the same version: restart the game so Steam can finish updating the mod, and ask your friends to do the same."
            .localize().format(code, others.join(" / "), mine || "?");
    }
    function versionRefusal(info, code) {
        var mine = modVersion();
        if (!mine || !info || !info.mods || !info.mods.length) return "";
        var others = [];
        for (var i = 0; i < info.mods.length; i++) if (info.mods[i] && info.mods[i] !== mine && others.indexOf(info.mods[i]) < 0) others.push(String(info.mods[i]));
        return others.length ? versionText(code, others, mine) : "";
    }

    // The reason a new join is refused, or "" to go ahead.
    function joinRefusal(info) {
        if (!info || !info.exists) return "";
        if (!info.ok) {
            // The join would fail the same way; refusing here keeps one wrong
            // password from counting twice toward the relay's lockout.
            if (info.reason === "bad_password") return "Wrong password for room {0}.".localize().format(session.room);
            if (info.reason === "needs_password") return "Room {0} needs a password.".localize().format(session.room);
            return "";
        }
        // Studios that only went offline still hold their place; a new join
        // is the only one that can push a room past the limit.
        if (typeof info.players === "number" && info.players >= MAX_STUDIOS) return roomFullText(session.room);
        var vr = versionRefusal(info, session.room);
        if (vr) return vr;
        var cfg = info.cfg;
        if (!cfg || cfg.mode !== "sync" || typeof cfg.len !== "number") return "";
        var mine = cfgOf(company()).len;
        if (typeof mine !== "number" || Math.abs(cfg.len - mine) < 0.001) return "";
        return "Room {0} uses New Year sync with {1}, and this company plays {2}: the years would line up but not the market. To join, press Multiplayer in the main menu and pick Join a room."
            .localize().format(session.room, lengthLabel(cfg.len), lengthLabel(mine));
    }

    function refuseJoin(msg) {
        fatal = true;
        clearReconnect();
        var co = company();
        if (co && co.flags && co.flags.acMp && session && co.flags.acMp.room === session.room) delete co.flags.acMp;
        closeSocket();
        setState("error", msg);
    }

    function connect() {
        clearReconnect();
        if (!session) return;
        closeSocket();
        fatal = false;
        setState(reconnectTry ? "reconnecting" : "connecting");
        var sock;
        try { sock = new WebSocket(socketUrl(session.server, session.room)); }
        catch (e) { setState("error", "Invalid server address: {0}".localize().format(session.server)); fatal = true; return; }
        ws = sock;
        sock.onopen = function () {
            if (ws !== sock) return;
            startPing();
            if (session.checkLen) {
                // A new join reads the room first on the same socket (the
                // relay answers peek before hello): a New Year sync room
                // refuses a company with another game length, since the
                // years would line up but the market would not. Reconnects from a save skip this; the save was
                // admitted when it first joined.
                var pk = { t: "peek", room: session.room };
                if (session.key) pk.key = session.key;
                send(pk);
                if (lenCheckTimer) clearTimeout(lenCheckTimer);
                // A relay without peek never answers; the join goes ahead.
                lenCheckTimer = setTimeout(function () {
                    lenCheckTimer = null;
                    if (ws === sock && session && session.checkLen) { session.checkLen = false; sendHelloJoin(); }
                }, LEN_CHECK_MS);
                return;
            }
            sendHelloJoin();
        };
        sock.onmessage = function (ev) {
            if (ws !== sock) return;
            lastHeard = Date.now();
            bytesIn += String(ev.data).length;
            var m;
            try { m = JSON.parse(ev.data); } catch (e) { return; }
            try { onMessage(m); } catch (e2) {}
        };
        sock.onclose = function () {
            if (ws !== sock) return;
            ws = null;
            stopPing();
            if (!session) return setState("idle");
            if (fatal) return;
            if (isDown()) { setState("reconnecting", downRoomText()); scheduleReconnect(); return; }
            setState("reconnecting",
                state === "connecting" ? "Could not reach {0}. Check the address and that the server is running.".localize().format(session.server) : "");
            scheduleReconnect();
        };
        sock.onerror = function () {};
    }

    // ── New Year sync ─────────────────────────────────────────────────
    // Prologue saves: raw week 0 is Y0 W1. Saves from before the prologue
    // (no acPrologue flag) start at Y1, 48 weeks later on the same scale.
    function absOffset(co) {
        var off = YEAR_WEEKS;
        try { if (window.ACM && typeof ACM.getPrologueWeeks === "function") off = YEAR_WEEKS - (ACM.getPrologueWeeks(co) || 0); } catch (e) {}
        return off;
    }
    function absWeekOf(co) { return ((co && co.currentWeek) || 0) + absOffset(co); }

    function roomMode() { return roomCfg && roomCfg.mode === "sync" ? "sync" : "free"; }

    function settingOn(key, dflt) {
        var s = settingsStore();
        return s && typeof s.settings[key] === "boolean" ? s.settings[key] : dflt;
    }

    function escOpen() {
        var menu = document.getElementById("mainMenu");
        return !!(menu && (menu.offsetWidth || menu.offsetHeight));
    }

    // Members this game has to wait for at the end of its current year.
    // Other files can hold a member that has arrived a little longer
    // (addArrivalGate: rivals.js waits for its roster of shared studios).
    var arrivalGates = [];
    function gatesPass(p, year) {
        for (var i = 0; i < arrivalGates.length; i++) {
            try { if (!arrivalGates[i](p, year)) return false; } catch (e) {}
        }
        return true;
    }
    function syncBlockers(myAbs) {
        var Y = Math.floor(myAbs / YEAR_WEEKS), B = (Y + 1) * YEAR_WEEKS, out = [];
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state;
            if (!p.online || !s || typeof s.abs !== "number") continue;
            if (s.abs < B - YEAR_WEEKS - 1) continue;
            if ((s.abs >= B - 1 || (s.syncAt || 0) >= Y + 1) && gatesPass(p, Y + 1)) continue;
            if (sync.ignore[id] === Y + 1) continue;
            out.push(p);
        }
        return out;
    }

    // The same hold pattern as the ESC-menu guard in code_after.js: the
    // speed is parked while held and handed back where vanilla expects it.
    function holdClock() {
        var g = GameManager;
        if (g._timeModifier > 0) { sync.heldSpeed = g._timeModifier; g._timeModifier = 0; }
        else if (sync.heldSpeed === null) sync.heldSpeed = g._oldTimeModifier || 1;
    }
    function releaseClock() {
        if (sync.heldSpeed === null) return;
        var g = GameManager, sp = sync.heldSpeed, modal = false;
        sync.heldSpeed = null;
        try { modal = UI.isModalContentOpen(); } catch (e) {}
        if (g.playerPause || g.systemPause || modal || escOpen()) g._oldTimeModifier = sp;
        else if (g._timeModifier === 0) g._timeModifier = sp;
    }
    // The player picked a speed (pauseButton.js): a held clock gets that
    // speed back, and catch-up ends at it. A pick during catch-up stands.
    function speedChanged(v) {
        if (sync.heldSpeed !== null) sync.heldSpeed = v;
        if (sync.catchUpSet) sync.catchUpFrom = v;
    }

    function stopHolding() {
        if (!sync.holding && sync.heldSpeed === null) return;
        sync.holding = false;
        sync.waitingFor = [];
        sync.key = "";
        try { releaseClock(); } catch (e) {}
        lastSentAt = 0;
        sendState();
        emit();
    }

    function syncTick() {
        try { loadWaitTick(); } catch (eW) {}
        var co = company();
        if (!co || state !== "joined" || roomMode() !== "sync") { if (sync.holding) stopHolding(); return; }
        try { if (pausedByRoom && !GameManager.playerPause) pausedByRoom = false; } catch (eP) {}
        var abs = absWeekOf(co);
        var Y = Math.floor(abs / YEAR_WEEKS);
        if (abs >= (Y + 1) * YEAR_WEEKS - SYNC_EDGE) {
            var blockers = syncBlockers(abs);
            if (blockers.length) {
                if (!sync.holding || sync.year !== Y + 1) {
                    sync.holding = true;
                    sync.year = Y + 1;
                    sync.since = Date.now();
                    lastSentAt = 0;
                    sendState();
                }
                holdClock();
                var key = blockers.map(function (p) { return p.id; }).join(",");
                if (key !== sync.key) { sync.key = key; sync.waitingFor = blockers; emit(); }
                skipIdle(blockers);
                return;
            }
        }
        if (sync.holding) stopHolding();
    }

    // A member who has not moved for five minutes while this game waits is
    // most likely away from the keyboard; the wait ends for this New Year.
    function skipIdle(blockers) {
        var now = Date.now();
        if (now - sync.since < SYNC_IDLE_SKIP_MS) return;
        for (var i = 0; i < blockers.length; i++) {
            var p = blockers[i];
            if (now - (peerProgressAt[p.id] || sync.since) >= SYNC_IDLE_SKIP_MS) {
                sync.ignore[p.id] = sync.year;
                notify("Not waiting for " + p.name,
                    "{0} has not moved for five minutes, so your studio goes on into Year {1}. They catch up when they come back.".localize().format(p.name, sync.year));
            }
        }
    }

    function stopWaiting() {
        for (var i = 0; i < sync.waitingFor.length; i++) sync.ignore[sync.waitingFor[i].id] = sync.year;
        syncTick();
    }

    // Catch-up (optional, per player): more than a year behind an online
    // member of a sync room, this game runs at vanilla's own "fast" speed
    // (2.5x, GameManager.setGameSpeed, normally only reachable in debug)
    // until it is back in step; only a speed this file set is reset, and it
    // goes back to the player's own speed (normal or double, pauseButton.js).
    function catchUpTick() {
        var co = company(), g = GameManager, want = false;
        try {
            if (co && state === "joined" && roomMode() === "sync" && settingOn("mp-catchup", false) && !sync.holding) {
                var abs = absWeekOf(co);
                for (var id in peers) {
                    if (!peers.hasOwnProperty(id)) continue;
                    var s = peers[id].state;
                    if (peers[id].online && s && typeof s.abs === "number" && s.abs > abs + YEAR_WEEKS) { want = true; break; }
                }
            }
            if (want && !sync.catchUpSet && (g._timeModifier === 1 || g._timeModifier === 2) && !g.playerPause) {
                sync.catchUpFrom = g._timeModifier;
                g.setGameSpeed("fast");
                sync.catchUpSet = true;
                emit();
            } else if (!want && sync.catchUpSet) {
                var back = sync.catchUpFrom || 1;
                if (g._timeModifier === 2.5) g._timeModifier = back;
                // Also outside a pause: a popup during catch-up leaves 2.5 in
                // _oldTimeModifier (vanilla never clears it after resume), and
                // the hold/recovery paths that read it would bring 2.5 back.
                if (g._oldTimeModifier === 2.5) g._oldTimeModifier = back;
                if (sync.heldSpeed === 2.5) sync.heldSpeed = back;
                sync.catchUpSet = false;
                emit();
            }
        } catch (e) {}
    }

    // ── Waiting for the others after a load (New Year sync rooms) ─────
    // A save that reconnects while studios that were in step with it (less
    // than a year apart) are offline starts paused, labelled "Waiting for
    // ... to come online", and resumes by itself once they are all back.
    // Without it the first player to load the next day played on alone
    // until the others arrived. Resume ends the wait at once (playing on
    // alone is the player's choice). Only a game this code paused is resumed
    // by it: a save that loads paused, or a paused room, is left alone.
    var loadWait = null;        // { names } while waiting
    function offlineInStep() {
        var co = company(), out = [];
        if (!co) return out;
        var abs = absWeekOf(co);
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state;
            if (p.online || !s || typeof s.abs !== "number") continue;
            if (Math.abs(s.abs - abs) < YEAR_WEEKS) out.push(s.name || p.name);
        }
        return out;
    }
    function startLoadWait() {
        if (roomMode() !== "sync" || roomPaused) return;
        try { if (GameManager.playerPause) return; } catch (e) { return; }
        var missing = offlineInStep();
        if (!missing.length) return;
        try { if (window.ACM && typeof ACM.pauseGame === "function") ACM.pauseGame(); } catch (e2) {}
        loadWait = { names: missing };
        emit();
    }
    function loadWaitTick() {
        if (!loadWait) return;
        var g = GameManager;
        if (!g.playerPause) { loadWait = null; emit(); return; }
        // A dropped connection keeps the wait: the reconnect's welcome is
        // not a load, so nothing else would start it again.
        if (state !== "joined") return;
        var missing = offlineInStep();
        if (missing.length) {
            if (missing.join("|") !== loadWait.names.join("|")) { loadWait.names = missing; emit(); }
            return;
        }
        loadWait = null;
        try { if (window.ACM && typeof ACM.resumeGame === "function") ACM.resumeGame(); } catch (e) {}
        emit();
    }

    function applyRoomPause(fromWelcome) {
        if (roomMode() !== "sync" || !roomPaused) return;
        try {
            if (!GameManager.playerPause && window.ACM && typeof ACM.pauseGame === "function") {
                ACM.pauseGame();
                pausedByRoom = true;
            } else if (fromWelcome && GameManager.playerPause) {
                // A save that kept its pause (pauseButton.js lets only the
                // reload the game runs on a window resize keep it) is in the
                // room's pause. Taken as such, Resume lifts it for the whole
                // room and the label names who paused. A live signal never
                // claims a pause the player made themselves.
                pausedByRoom = true;
            }
        } catch (e) {}
    }

    function pauseRoom(on) {
        if (state !== "joined" || roomMode() !== "sync") return false;
        return send({ t: "signal", kind: on ? "pause" : "resume" });
    }

    // Reads a room's settings before the player has a company (new-game
    // screen); cb(error, roominfo). No hello: the server answers peek alone.
    function peek(server, room, password, cb) {
        var code = String(room || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length < 3 || code.length > 16) return cb("Room codes are 3-16 letters or digits.".localize());
        server = String(server || DEFAULT_SERVER).replace(/^\s+|\s+$/g, "");
        if (!/^wss?:\/\//i.test(server)) server = "ws://" + server;
        if (security(server).level === "invalid") return cb("Invalid server address.".localize());
        var key = roomKey(code, password || "");
        if (key === undefined) return cb("Room passwords are not available in this game build (no crypto module).".localize());
        var done = false, sock = null, timer = null;
        var fin = function (err, info) {
            if (done) return;
            done = true;
            clearTimeout(timer);
            try { if (sock) { sock.onclose = null; sock.close(); } } catch (e) {}
            cb(err, info);
        };
        timer = setTimeout(function () { fin("No answer from {0}.".localize().format(server)); }, 10000);
        try { sock = new WebSocket(socketUrl(server, code)); } catch (e) { return fin("Invalid server address: {0}".localize().format(server)); }
        sock.onopen = function () {
            var m = { t: "peek", room: code };
            if (key) m.key = key;
            try { sock.send(JSON.stringify(m)); } catch (e) {}
        };
        sock.onmessage = function (ev) {
            var m;
            try { m = JSON.parse(ev.data); } catch (e) { return; }
            if (m.t === "roominfo") fin(null, m);
            else if (m.t === "error" && m.code === "quota") fin(downText(noteDown(m)));
            else if (m.t === "error") fin(m.code === "no_hello" ? "This server does not support room settings yet (update the relay).".localize() : (m.msg || m.code));
        };
        sock.onclose = function () { fin("Could not reach {0}.".localize().format(server)); };
    }

    // The relay's list of open rooms (GET /lobby on the same host over
    // http(s); the renderer's XMLHttpRequest reaches it cross-origin, the
    // relay answers with Access-Control-Allow-Origin *). cb(error, list):
    // error "no_lobby" for a relay without the list, "down" with { until }
    // while the server is down for the day.
    function lobbyUrl(server) {
        var s = String(server || DEFAULT_SERVER).replace(/^\s+|\s+$/g, "");
        if (!/^wss?:\/\//i.test(s)) s = "ws://" + s;
        s = s.replace(/^ws/i, "http").replace(/[?#].*$/, "").replace(/\/+$/, "");
        return s + "/lobby";
    }
    function lobby(server, cb) {
        var done = false, xhr;
        var fin = function (err, list) { if (done) return; done = true; cb(err, list); };
        try {
            xhr = new XMLHttpRequest();
            xhr.open("GET", lobbyUrl(server), true);
            xhr.timeout = 10000;
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) return;
                if (xhr.status === 404) return fin("no_lobby");
                var down = downAnswer(xhr);
                if (down) return fin("down", down);
                if (xhr.status !== 200) return fin("unreachable");
                var data = null;
                try { data = JSON.parse(xhr.responseText); } catch (e) {}
                if (!data || !data.rooms || typeof data.rooms.length !== "number") return fin("no_lobby");
                fin(null, data);
            };
            xhr.ontimeout = function () { fin("unreachable"); };
            xhr.onerror = function () { fin("unreachable"); };
            xhr.send();
        } catch (e) { fin("unreachable"); }
    }

    // Playing now (GET /now on the same host): { gdt, mp, rooms, sp, acm }:
    // Game Dev Tycoon players on Steam, studios online in multiplayer rooms,
    // and players of the mod known to be playing (those studios plus
    // singleplayer players who share statistics, so a lower bound). gdt and
    // sp can be null. cb(error, data), error "no_now" for a relay without it,
    // "down" with { until } while the server is down for the day.
    function playingNow(server, cb) {
        var done = false, xhr;
        var fin = function (err, data) { if (done) return; done = true; cb(err, data); };
        try {
            xhr = new XMLHttpRequest();
            xhr.open("GET", lobbyUrl(server).replace(/\/lobby$/, "/now"), true);
            xhr.timeout = 10000;
            xhr.onreadystatechange = function () {
                if (xhr.readyState !== 4) return;
                if (xhr.status === 404) return fin("no_now");
                var down = downAnswer(xhr);
                if (down) return fin("down", down);
                if (xhr.status !== 200) return fin("unreachable");
                var data = null;
                try { data = JSON.parse(xhr.responseText); } catch (e) {}
                if (!data || typeof data.mp !== "number") return fin("no_now");
                fin(null, data);
            };
            xhr.ontimeout = function () { fin("unreachable"); };
            xhr.onerror = function () { fin("unreachable"); };
            xhr.send();
        } catch (e) { fin("unreachable"); }
    }

    // ── Incoming ──────────────────────────────────────────────────────
    function onMessage(m) {
        if (m.t === "roominfo") {
            if (!session || !session.checkLen) return;
            session.checkLen = false;
            if (lenCheckTimer) { clearTimeout(lenCheckTimer); lenCheckTimer = null; }
            var refusal = joinRefusal(m);
            if (refusal) return refuseJoin(refusal);
            sendHelloJoin();
            return;
        }
        if (m.t === "welcome") {
            reconnectTry = 0;
            downUntil = 0;
            routineMs = typeof m.sendMs === "number" ? Math.max(SEND_MIN_MS, Math.min(SEND_MAX_MS, m.sendMs)) : SEND_MIN_MS;
            roomCfg = m.cfg || null;
            roomPaused = m.roomPaused || null;
            roomLocked = !!m.locked;
            roomOwner = !!m.owner;
            // The server ignores a key from anyone but the room's creator on
            // a room that is still open; the player is told instead of
            // believing the room is protected.
            // The unused key is dropped so later reconnects do not repeat it.
            var noKey = !!(session && session.key && !roomLocked);
            cfgWarn = { room: roomCfg, mine: cfgOf(company()), noKey: noKey, code: session ? session.room : "" };
            if (noKey) {
                session.key = null;
                var coK = company();
                if (coK && coK.flags && coK.flags.acMp) delete coK.flags.acMp.key;
            }
            var first = !peersKnown;
            peersKnown = true;
            var list = m.peers || [];
            // After a reconnect the welcome is the whole truth: studios that
            // left while this client was away are dropped.
            var inRoom = {};
            for (var w = 0; w < list.length; w++) if (list[w] && list[w].id) inRoom[list[w].id] = true;
            for (var pid in peers) if (peers.hasOwnProperty(pid) && !inRoom[pid]) delete peers[pid];
            for (var i = 0; i < list.length; i++) applyPeer(list[i], list[i].state || null, true, true);
            // The server holds nothing from this connection yet (or a stale
            // copy from before a reconnect): the next snapshot goes in full.
            lastSent = null;
            lastSentAt = 0;
            // History replaces the local log: after a reconnect the server's
            // copy also holds lines sent while this client was away.
            chatLog = [];
            var hist = m.chat || [];
            for (var c = Math.max(0, hist.length - CHAT_KEEP); c < hist.length; c++) if (hist[c] && hist[c].text) chatLog.push(chatLine(hist[c]));
            setState("joined", "");
            applyRoomPause(true);
            if (session.fromLoad) { session.fromLoad = false; startLoadWait(); }
            if (first) notifyJoined(list);
            sendState();
            // Latency is known right away instead of after the first
            // heartbeat interval.
            sendPing();
        } else if (m.t === "peer" && m.p) {
            applyPeer(m.p, m.d || null, !!m.full, false);
            emit();
        } else if (m.t === "pong") {
            if (typeof m.ts === "number") rttMs = Date.now() - m.ts;
            else if (pingSentAt) { rttMs = Date.now() - pingSentAt; pingSentAt = 0; }
            emit();
        } else if (m.t === "left") {
            var p = peers[m.id];
            if (p) {
                delete peers[m.id];
                notify(p.name + " left the room", "{0} has left room {1}. Their studio no longer appears in your Industry Overview.".localize().format(p.name, session.room));
                emit();
            }
        } else if (m.t === "chat") {
            if (!m.text) return;
            var line = chatLine(m);
            chatLog.push(line);
            if (chatLog.length > CHAT_KEEP) chatLog.splice(0, chatLog.length - CHAT_KEEP);
            if (!line.mine && !chatVisible) chatUnread++;
            emit();
        } else if (m.t === "signal") {
            if (m.kind === "pause") {
                roomPaused = { by: m.name || "", at: m.at || Date.now() };
                applyRoomPause();
            } else if (m.kind === "resume") {
                roomPaused = null;
                if (pausedByRoom) {
                    pausedByRoom = false;
                    try { if (window.ACM && typeof ACM.resumeGame === "function") ACM.resumeGame(); } catch (eR) {}
                }
            }
            emit();
        } else if (m.t === "error") {
            if (m.code === "quota") {
                // The relay closes the socket next, which plans the way back
                // (onclose). One notice per outage; the window keeps the text.
                noteDown(m);
                // The player goes on alone, so the way back hours later must
                // not stop the game to wait for the others as a load does.
                if (session) session.fromLoad = false;
                setState("reconnecting", downRoomText());
                if (Math.abs(downUntil - downNotice) > 600000) { downNotice = downUntil; notify("Multiplayer is down", downRoomText()); }
                return;
            }
            if (FATAL_CODES[m.code]) {
                fatal = true;
                clearReconnect();
                // The save keeps its room: once both sides run the same
                // version, loading it joins again.
                var text = m.reason === "version_mismatch" && session
                    ? versionText(session.room, m.mods && m.mods.length ? m.mods : ["?"], m.mine || modVersion())
                    : (m.msg || m.code);
                setState("error", text);
            }
        }
    }

    function chatLine(m) {
        var from = String(m.from || "");
        var p = peers[from];
        return { from: from, name: String(m.name || (p && p.name) || "Studio"), text: String(m.text || ""), at: m.at || Date.now(),
                 mine: !!(session && from === session.id), color: p ? p.color : colorFor(from || "x") };
    }

    // meta: { id, name, mod, online, lastSeen }; d: full state or delta.
    function applyPeer(meta, d, full, fromWelcome) {
        if (!meta || !meta.id || (session && meta.id === session.id)) return;
        var cur = peers[meta.id];
        var isNew = !cur;
        if (!cur) cur = peers[meta.id] = { id: meta.id, name: meta.name || "Studio", online: false, mod: "", state: null, seen: {}, color: colorFor(meta.id), presenceAt: 0, rollbackAt: 0 };
        var wasOnline = cur.online;
        var hadState = !!cur.state;
        var prevWeek = cur.state && typeof cur.state.week === "number" ? cur.state.week : null;
        var prevAbs = cur.state ? cur.state.abs : undefined;
        var hadFinal = !!(cur.state && typeof cur.state.final === "number");
        cur.online = !!meta.online;
        cur.mod = meta.mod || cur.mod;
        if (meta.steam !== undefined) cur.steam = meta.steam || "";
        if (d) {
            if (full || !cur.state) cur.state = d;
            else for (var k in d) if (d.hasOwnProperty(k)) cur.state[k] = d[k];
        }
        cur.name = (cur.state && cur.state.name) || meta.name || cur.name;
        var st = cur.state;
        if (st && st.abs !== prevAbs) peerProgressAt[meta.id] = Date.now();
        // A member that just started waiting at New Year gets this game's
        // state now, and the trailing send moves to the shorter cadence.
        if (d && d.syncAt && session && state === "joined") {
            if (sendTimer) { clearTimeout(sendTimer); sendTimer = null; }
            setTimeout(sendState, 0);
        }
        // A game the other studio has out may clash with one of this
        // studio's (welcome included: a clash judged while offline counts).
        if (d && d.recent) scheduleH2H();
        if (d && d.recent && st && st.recent) {
            for (var i = st.recent.length - 1; i >= 0; i--) {
                var g = st.recent[i];
                if (!g || !g.id || cur.seen[g.id]) continue;
                cur.seen[g.id] = true;
                // Games already out when the peer was first seen are history,
                // not news.
                if (!isNew && !fromWelcome && hadState) {
                    notifyRelease(cur, g);
                    // A hit lifts its platforms here too (rivals.js), when
                    // the other studio is within a year of this game, so a
                    // studio far ahead in free pace does not reshape a
                    // market that is years behind.
                    try {
                        var myYear = Math.floor(absWeekOf(company()) / YEAR_WEEKS);
                        if (window.ACM && ACM.registerPeerPlatformSeller && typeof st.year === "number" && Math.abs(st.year - myYear) <= 1) {
                            ACM.registerPeerPlatformSeller(cur.id, cur.name, g);
                        }
                    } catch (ePs) {}
                }
            }
        }
        // A week that goes backwards means the other player loaded an older
        // save of the same company (the room id belongs to the save).
        // Without a word their date and numbers would jump back unexplained.
        if (hadState && st && prevWeek !== null && typeof st.week === "number" && st.week < prevWeek) {
            var now = Date.now();
            if (now - cur.rollbackAt >= ROLLBACK_NOTICE_COOLDOWN_MS) {
                cur.rollbackAt = now;
                notify(cur.name + " loaded an earlier save",
                    "{0} went back to {1} by loading an earlier save. Their studio in your Industry Overview now shows that point.".localize().format(cur.name, dateText(st.date) || "an earlier date".localize()));
            }
        }
        // Another studio has finished its game: the room's standings so far.
        if (!fromWelcome && hadState && !hadFinal && st && typeof st.final === "number") {
            notify(cur.name + " has finished", "{0} has finished the game with {1} points. The standings so far:".localize().format(cur.name, intStr(st.final)) +
                "\n\n" + standingsText(), "CompanyMilestones");
        }
        if (fromWelcome) return;
        if (isNew) {
            presenceNotice(cur, cur.name + " joined the room", "{0} has joined room {1}. Their studio now appears in your Industry Overview.".localize().format(cur.name, session ? session.room : ""));
        } else if (!wasOnline && cur.online) {
            var backText = (st && st.date ? "{0} has rejoined room {1} and is at {2}." : "{0} has rejoined room {1}.").localize().format(cur.name, session ? session.room : "", st && dateText(st.date));
            // After an offline notice the way back is always told.
            if (cur.offlineNoticed) { cur.offlineNoticed = false; cur.presenceAt = Date.now(); notify(cur.name + " is online", backText); }
            else presenceNotice(cur, cur.name + " is online", backText);
        } else if (wasOnline && !cur.online) {
            // A closed or crashed game, not Leave (that is "left"). Own
            // cooldown: a join notice moments earlier must not hide it.
            var now = Date.now();
            if (now - (cur.offlineAt || 0) >= PRESENCE_NOTICE_COOLDOWN_MS) {
                cur.offlineAt = now;
                cur.offlineNoticed = true;
                notify(cur.name + " went offline", "{0} lost the connection or closed the game. Their studio stays in your Industry Overview as Offline until they are back.".localize().format(cur.name) +
                    (roomMode() === "sync" ? " " + "New Year does not wait for them in the meantime.".localize() : ""));
            }
        }
    }

    // A flapping connection (bad Wi-Fi) would otherwise post a notice for
    // every reconnect.
    function presenceNotice(peer, header, text) {
        var now = Date.now();
        if (now - peer.presenceAt < PRESENCE_NOTICE_COOLDOWN_MS) return;
        peer.presenceAt = now;
        notify(header, text);
    }

    // t: the identity for the notice's English, localize() for the window.
    function compareCfg(room, mine, t) {
        if (!room || !mine) return "";
        var diffs = [];
        if (room.len != null && mine.len != null && Math.abs(room.len - mine.len) > 0.001) diffs.push(t("game length"));
        if (room.set && mine.set && room.set !== mine.set) diffs.push(t("platform set"));
        if (room.prologue != null && mine.prologue != null && room.prologue !== mine.prologue) diffs.push(t("start year"));
        if (room.plats && mine.plats && room.plats !== mine.plats) diffs.push(t("platform count ({0} here, {1} in the room)").format(mine.plats, room.plats));
        if (room.rivals && mine.rivals && room.rivals !== mine.rivals) diffs.push(t("rival studios"));
        if (room.pirate && mine.pirate && room.pirate !== mine.pirate) diffs.push(t("pirate mode"));
        return diffs.length ? t("Different settings than the room: {0}.").format(diffs.join(", ")) : "";
    }

    function cfgWarningText(loc) {
        if (!cfgWarn) return "";
        var t = function (s) { return loc ? s.localize() : s; };
        var diff = compareCfg(cfgWarn.room, cfgWarn.mine, t);
        if (!cfgWarn.noKey) return diff;
        return t("Room {0} was created without a password, so yours was not applied. Only the studio that created it can add one.").format(cfgWarn.code) +
            (diff ? " " + diff : "");
    }

    function versionWarning() {
        var mine = modVersion(), other = [];
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id];
            if (p.mod && mine && p.mod !== mine) other.push(p.name + " (" + p.mod + ")");
        }
        return other.length ? "Different mod version than yours ({0}): {1}.".localize().format(mine, other.join(", ")) : "";
    }

    // ── Notifications ─────────────────────────────────────────────────
    // Queue notices (bottom-left, no popup). _acDescApplied keeps
    // code_after.js's release/retire matcher away from these texts, which can
    // name platforms; the wording also avoids its trigger phrases.
    // type: "Default" (queue) unless given; the year recap and the final
    // standings use CompanyMilestones, which pops up unless the player has
    // routed that type to the sidebar in vanilla's message settings.
    var noticeLog = [];         // last few notices, for ACM.mp.lastNotices (probes)
    // extra: more Notification fields (the year review's prize decision).
    function notify(header, text, type, extra) {
        try {
            noticeLog.push({ header: header, text: text, type: type || "Default", at: Date.now(), options: extra && extra.options });
            if (noticeLog.length > 12) noticeLog.shift();
            var co = company();
            if (!co || !co.notifications || typeof Notification === "undefined") return;
            var o = { header: header, text: text, type: type || "Default" };
            if (extra) for (var k in extra) if (extra.hasOwnProperty(k)) o[k] = extra[k];
            var n = new Notification(o);
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e) {}
    }

    function shortNum(n) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(Math.round(n)); } catch (e) {}
        return String(Math.round(n));
    }
    function signedNum(n) { return (n < 0 ? "-" : "+") + shortNum(Math.abs(n)); }
    // Whole number with comma thousands. Not toLocaleString: in the game's
    // Chromium 30 it gives "1.234,00" on a Swedish system.
    function intStr(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",".localize("digit group separator")); }
    // Another studio's snapshot carries its date as "Y7 M1 W2"; it is shown in
    // the game's own date format for the player's language.
    function dateText(d) {
        var m = /^Y(-?\d+) M(\d+) W(\d+)$/.exec(d || "");
        return m ? "Y{0} M{1} W{2}".localize("date display").format(m[1], m[2], m[3]) : (d || "");
    }
    // Scores in notices take the language's decimal mark (translations.js).
    function dec1(v) { return (v || 0).toFixed(1).replace(".", ".".localize("decimal separator")); }
    function histAt(hist, y) {
        for (var i = (hist || []).length - 1; i >= 0; i--) if (hist[i] && hist[i].y === y) return hist[i];
        return null;
    }

    // ── Year recap (New Year sync rooms) ──────────────────────────────
    // When this game enters a new displayed year, a short popup compares
    // every studio in the room over the year that just ended: fans at the
    // turn and the change over the year, games released and the year's best.
    // Each studio's year-end fans come from its fan history (acFanHistory,
    // sent as "hist"); a member waiting at New Year has not recorded the
    // turn yet, so its live snapshot stands in. The recap year is kept per
    // save, so a load or a reconnect never repeats one.
    function checkYearRecap(co) {
        if (!co || !co.flags || state !== "joined" || roomMode() !== "sync") return;
        var done = Math.floor(absWeekOf(co) / YEAR_WEEKS) - 1;
        if (typeof co.flags.acMpRecapYear !== "number") { co.flags.acMpRecapYear = done; return; }
        if (done <= co.flags.acMpRecapYear) return;
        co.flags.acMpRecapYear = done;
        if (!hasPeers()) return;
        setTimeout(function () { try { showYearRecap(co, done); } catch (e) {} }, RECAP_DELAY_MS);
    }

    function yearRows(co, Y) {
        var rows = [], B = (Y + 1) * YEAR_WEEKS;
        var own = histAt(historyOf(co), Y), ownPrev = histAt(historyOf(co), Y - 1);
        var ownGames = catalogOf(co).filter(function (e) { return e.y === Y; });
        rows.push({ name: co.name || "Studio", you: true, fans: own ? own.fans : (co.fans || 0),
                    prev: ownPrev ? ownPrev.fans : null, games: ownGames });
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state;
            if (!s) continue;
            var h = histAt(s.hist, Y), hp = histAt(s.hist, Y - 1);
            var games = (s.cat || []).filter(function (e) { return e.y === Y; });
            var name = s.name || p.name;
            if (h) rows.push({ name: name, fans: h.fans, prev: hp ? hp.fans : null, games: games });
            else if (typeof s.abs === "number" && s.abs >= B - 1) rows.push({ name: name, fans: s.fans || 0, prev: hp ? hp.fans : null, games: games });
            else rows.push({ name: name, behind: true, date: dateText(s.date) });
        }
        rows.sort(function (a, b) {
            if (!!a.behind !== !!b.behind) return a.behind ? 1 : -1;
            return a.behind ? 0 : b.fans - a.fans;
        });
        return rows;
    }

    // Awards under the recap: Studio of the year (most fans gained over the
    // year; a studio's first year counts from zero only for year 0, the
    // first displayed year of a prologue save), Game of the year (best
    // review average) and Biggest hit (the highest sales projection,
    // totalSalesCash, set when a game comes out, so a December release
    // competes on the same footing as a January one). A studio that wins
    // one picks a prize (yearAwards.js roomPrize: one a year, none for a
    // repeat win, none when no other studio reported the year).
    function showYearRecap(co, Y) {
        if (!session) return;
        var rows = yearRows(co, Y), lines = [], top = null, hit = null, studio = null, reported = 0;
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (r.behind) { lines.push("{0} has not reported its year yet.".localize().format(r.name)); continue; }
            reported++;
            var prev = r.prev !== null ? r.prev : (Y === 0 ? 0 : null);
            if (prev !== null && r.fans - prev > 0 && (!studio || r.fans - prev > studio.gain)) studio = { name: r.name, gain: r.fans - prev, you: !!r.you };
            var best = null;
            for (var g = 0; g < r.games.length; g++) {
                if (!best || r.games[g].sc > best.sc) best = r.games[g];
                if (!top || r.games[g].sc > top.game.sc) top = { game: r.games[g], studio: r.name, you: !!r.you };
                if ((r.games[g].r || 0) > 0 && (!hit || r.games[g].r > hit.game.r)) hit = { game: r.games[g], studio: r.name, you: !!r.you };
            }
            var line = (r.you ? "{0} (you)".localize().format(r.name) : r.name) + ": " +
                (Math.round(r.fans) === 1 ? "{0} fan" : "{0} fans").localize().format(shortNum(r.fans)) +
                (r.prev !== null ? " (" + signedNum(r.fans - r.prev) + ")" : "") + ", " +
                // Not the "1 game"/"{0} games" keys: every table translates
                // those for the rival card, and this notice is English outside
                // the languages that have its own lines.
                (r.games.length === 1 ? "1 game released".localize() : "{0} games released".localize().format(r.games.length));
            if (best) line += ", " + "best {0} {1}".localize().format(LQ + best.t + RQ, dec1(best.sc));
            lines.push(line + ".");
        }
        var text = "The industry looks back on year {0}.".localize().format(Y) + "\n\n" + lines.join("\n");
        var awards = [];
        if (studio) awards.push("Studio of the year: {0} ({1} fans).".localize().format(studio.name, signedNum(studio.gain)));
        if (top) awards.push("Game of the year: {0} by {1} ({2}).".localize().format(LQ + top.game.t + RQ, top.studio, dec1(top.game.sc)));
        if (hit) awards.push("Biggest hit: {0} by {1} (${2} in sales).".localize().format(LQ + hit.game.t + RQ, hit.studio, shortNum(hit.game.r)));
        if (awards.length) text += "\n\n" + awards.join("\n");
        var won = [], prize = null;
        if (top && top.you) won.push("goty");
        if (hit && hit.you) won.push("hit");
        if (studio && studio.you) won.push("studio");
        try { if (won.length && window.ACM && ACM.yearAwards && ACM.yearAwards.roomPrize) prize =ACM.yearAwards.roomPrize(co, Y, won, reported > 1); } catch (eP) {}
        if (prize && prize.note) text += "\n\n" + prize.note;
        notify("Year " + Y + " in review", text, "CompanyMilestones", prize && prize.extra);
    }

    // ── Final standings ───────────────────────────────────────────────
    // Vanilla scores a company when its end-of-game ceremony has played
    // (company.flags.finalScore). The score goes out at once, the player
    // gets the room's standings, and every later finisher brings a notice
    // with the updated standings.
    function standingsText() {
        var co = company(), rows = [], waiting = [];
        if (co && co.flags && typeof co.flags.finalScore === "number") rows.push({ name: "{0} (you)".localize().format(co.name || "Studio"), score: co.flags.finalScore });
        else if (co) waiting.push("{0} (you)".localize().format(co.name || "Studio"));
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var s = peers[id].state || {}, name = s.name || peers[id].name;
            if (typeof s.final === "number") rows.push({ name: name, score: s.final });
            else waiting.push(name + (s.date ? " (" + dateText(s.date) + ")" : ""));
        }
        rows.sort(function (a, b) { return b.score - a.score; });
        var out = [];
        for (var i = 0; i < rows.length; i++) out.push("{0}. {1}: {2} points".localize().format(i + 1, rows[i].name, intStr(rows[i].score)));
        if (waiting.length) out.push("\n" + "Still playing: {0}.".localize().format(waiting.join(", ")));
        return out.join("\n");
    }

    function checkFinal(co) {
        if (!co || !co.flags || typeof co.flags.finalScore !== "number" || co.flags.acMpFinalShown) return;
        if (state !== "joined" || !hasPeers()) return;
        co.flags.acMpFinalShown = true;
        lastSentAt = 0;
        sendState();
        notify("Final standings", "Your studio has finished with {0} points. The standings so far:".localize().format(intStr(co.flags.finalScore)) +
            "\n\n" + standingsText(), "CompanyMilestones");
    }

    // Typographic quotes are built from char codes: fix_quotes.ps1 rewrites
    // literal curly quotes in every .js file to straight ones, which would
    // break the string they sit in.
    var LQ = String.fromCharCode(0x201C), RQ = String.fromCharCode(0x201D);
    // Genres travel as ids (genreKey) and the topic as the sender's name for
    // it; both are shown in this game's language when this game knows them.
    function genreLabel(id) {
        try { var g = GameGenre.getAll().first(function (x) { return x.id === id; }); if (g) return g.name; } catch (e) {}
        return id;
    }
    function topicLabel(t) {
        try {
            var list = (typeof Topics !== "undefined" && Topics.topics) || [];
            for (var i = 0; i < list.length; i++) {
                var x = list[i];
                if (x && (x.id === t || x.name === t || x.acNameEn === t)) return x.name;
            }
        } catch (e) {}
        return t;
    }
    function notifyRelease(peer, g) {
        var kind = genreLabel(g.genre) + (g.genre2 ? "/" + genreLabel(g.genre2) : "");
        var plats = g.platforms && g.platforms.length ? g.platforms.join(", ") : "";
        var key = g.topic ? (plats ? "{0}, a {1} {2} game for {3} from {4}, is out now. Reviews average {5}/10." : "{0}, a {1} {2} game from {4}, is out now. Reviews average {5}/10.") :
            (plats ? "{0}, a {2} game for {3} from {4}, is out now. Reviews average {5}/10." : "{0}, a {2} game from {4}, is out now. Reviews average {5}/10.");
        notify(peer.name + " ships " + g.title,
            key.localize().format(LQ + g.title + RQ, g.topic ? topicLabel(g.topic) : "", kind, plats, peer.name, dec1(g.score)));
    }

    // ── Head-to-head between studios ──────────────────────────────────
    // The AI rivals' rule (rivals.js H2H_*): two games of the same genre
    // that come out within four weeks of each other compete for the same
    // audience. The lower review score loses 10 % of that game's sales and
    // fan projections, times the winner's fans against the loser's
    // (0.5-1.5, so 5-15 %); a winner below 7 takes nothing, a tie (under
    // 0.05) neither. Each game judges every pair on its own, from numbers
    // both games see alike: scores rounded to two decimals (the snapshot's
    // own rounding), release weeks on the absolute scale, and each studio's
    // fans when its game came out (game.flags.acFansAtRelease, stamped at
    // release). Each game only changes its own: a game beaten by several
    // studios loses the largest single share, and a win is a notice. Judged pairs are kept per save
    // (company.flags.acMpH2H), so a reconnect never judges one twice.
    var PH2H_WINDOW = 4, PH2H_BASE = 0.10, PH2H_MIN_SCORE = 7, PH2H_RATIO_MIN = 0.5, PH2H_RATIO_MAX = 1.5;
    var OWN_H2H_SCAN = 20;
    var h2hTimer = null;

    function scheduleH2H() {
        if (h2hTimer) return;
        h2hTimer = setTimeout(function () { h2hTimer = null; try { evaluateH2H(); } catch (e) {} }, 300);
    }

    function evaluateH2H() {
        var co = company();
        if (!co || !co.gameLog || !session) return;
        if (!co.flags) co.flags = {};
        var seen = co.flags.acMpH2H || (co.flags.acMpH2H = {});
        var off = absOffset(co), own = [];
        for (var i = co.gameLog.length - 1; i >= 0 && own.length < OWN_H2H_SCAN; i--) {
            var g = co.gameLog[i];
            if (!g || typeof g.releaseWeek !== "number" || (g.flags && g.flags.isExtensionPack)) continue;
            own.push(g);
        }
        if (!own.length) return;
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state;
            if (!s || !s.recent) continue;
            for (var j = 0; j < s.recent.length; j++) {
                var e = s.recent[j];
                if (!e || !e.id || typeof e.aw !== "number" || !e.genre) continue;
                for (var k = 0; k < own.length; k++) {
                    var mine = own[k];
                    var genre = genreKey(mine.genre);
                    if (genre !== e.genre) continue;
                    if (Math.abs(Math.floor(mine.releaseWeek + off) - e.aw) > PH2H_WINDOW) continue;
                    var key = mine.id + "|" + id + ":" + e.id;
                    if (seen[key]) continue;
                    seen[key] = 1;
                    resolveH2H(co, mine, s.name || p.name, s, e);
                }
            }
        }
    }

    function resolveH2H(co, mine, peerName, s, e) {
        var ms = round2(avgScore(mine)), ps = e.score || 0;
        if (Math.abs(ms - ps) < 0.05) return;
        var won = ms > ps;
        if ((won ? ms : ps) < PH2H_MIN_SCORE) return;
        var myFans = (mine.flags && mine.flags.acFansAtRelease) || co.fans || 0;
        var theirFans = e.fr || s.fans || 0;
        var ratio = won ? myFans / Math.max(1, theirFans) : theirFans / Math.max(1, myFans);
        var pct = PH2H_BASE * Math.max(PH2H_RATIO_MIN, Math.min(PH2H_RATIO_MAX, ratio));
        var pctNum = Math.round(pct * 100);
        if (!mine.flags) mine.flags = {};
        var prev = mine.flags.acPeerH2H;
        if (won) {
            // A loss to another studio stays recorded.
            if (!prev || prev.won !== false) mine.flags.acPeerH2H = { peer: peerName, title: e.title, pct: pct, won: true };
            notify("Head-to-head: " + mine.title + " wins",
                "{0} came out in the same window as {1}'s {2}, and reviewers preferred your {3} game ({4} against {5}). Part of their audience came over: {1} loses {6}% of that game's sales and fans.".localize()
                    .format(LQ + mine.title + RQ, peerName, LQ + e.title + RQ, genreLabel(e.genre), dec1(ms), dec1(ps), pctNum), "SalesReports");
            return;
        }
        // A game beaten by more than one studio loses the largest single
        // share, not the sum, counted from its numbers before any loss, so
        // the outcome does not depend on which snapshot arrived first.
        var lost = prev && prev.won === false;
        if (lost && prev.pct >= pct) return;
        var base = lost && prev.base ? prev.base : null;
        if (!base) {
            var keep = lost ? 1 - prev.pct : 1;
            base = {
                cash: typeof mine.totalSalesCash === "number" ? Math.round(mine.totalSalesCash / keep) : null,
                fans: typeof mine.fansChangeTarget === "number" ? Math.round(mine.fansChangeTarget / keep) : null
            };
        }
        mine.flags.acPeerH2H = { peer: peerName, title: e.title, pct: pct, won: false, base: base };
        if (base.cash !== null) mine.totalSalesCash = Math.round(base.cash * (1 - pct));
        if (base.fans !== null) mine.fansChangeTarget = Math.round(base.fans * (1 - pct));
        notify("Head-to-head: " + peerName + " wins",
            "{0}'s {1} came out in the same window as {2} and won the {3} head-to-head on reviews ({4} against {5}). Sales and fan projections for your game are down {6}%.".localize()
                .format(peerName, LQ + e.title + RQ, LQ + mine.title + RQ, genreLabel(e.genre), dec1(ps), dec1(ms), pctNum), "SalesReports");
        // The catalog the others see carries the lower projection.
        catCache.key = "";
    }

    function notifyJoined(list) {
        var names = [], conn = "Connected to room {0}.";
        // The settings warning follows the notice: translated only where the notice is.
        var warning = cfgWarningText(conn.localize() !== conn);
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].name) names.push(list[i].name);
        notify("Multiplayer room " + session.room,
            conn.localize().format(session.room) + " " +
            (names.length ? "Other studios here: {0}.".localize().format(names.join(", ")) : "No other studios have joined yet. Share the room code with a friend.".localize()) +
            (warning ? " " + warning : ""));
    }

    // ── Public API ────────────────────────────────────────────────────
    // password: optional. Empty keeps the key this save already holds for
    // the same room (a plain Rejoin), so the field can stay blank after the
    // first join.
    // opts.mode: "sync" or "free", used when this join creates the room (the
    // room keeps its first joiner's cfg); a room that already exists keeps
    // its own mode.
    function join(server, room, password, opts) {
        var co = company();
        if (!co) return { ok: false, error: "Load or start a game first.".localize() };
        var code = String(room || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
        if (code.length < 3 || code.length > 16) return { ok: false, error: "Room codes are 3-16 letters or digits.".localize() };
        server = String(server || DEFAULT_SERVER).replace(/^\s+|\s+$/g, "");
        if (!/^wss?:\/\//i.test(server)) server = "ws://" + server;
        if (security(server).level === "invalid") return { ok: false, error: "Invalid server address.".localize() };
        if (!co.flags) co.flags = {};
        var prev = co.flags.acMp;
        var key = roomKey(code, password || "");
        if (key === undefined) return { ok: false, error: "Room passwords are not available in this game build (no crypto module).".localize() };
        if (!key && prev && prev.room === code && prev.key) key = prev.key;
        // The id belongs to the save: rejoining keeps the same studio in the
        // room, a different room starts fresh there under the same id.
        var id = (prev && prev.id) || randomId();
        var mode = opts && (opts.mode === "sync" || opts.mode === "free") ? opts.mode : (prev && prev.room === code && prev.mode) || "free";
        co.flags.acMp = { server: server, room: code, id: id, mode: mode };
        if (key) co.flags.acMp.key = key;
        // opts.listed: the room goes into the relay's room list when this
        // join creates it (and while it has no password).
        if ((opts && opts.listed) || (prev && prev.room === code && prev.listed)) co.flags.acMp.listed = true;
        // Moving to another room leaves the old one. Its studios would otherwise
        // keep this one as offline for good, with deals and bets against it that
        // this game has already paid back.
        if (prev && prev.room !== code && session && ws && ws.readyState === 1) send({ t: "leave" });
        // A rejoin of the room this save is already in is no new join.
        startSession(co.flags.acMp, co, !(prev && prev.room === code));
        return { ok: true };
    }

    function startSession(flag, co, fresh) {
        endSession(false);
        session = { server: flag.server, room: flag.room, id: flag.id, name: (co && co.name) || "Studio", key: flag.key || null, mode: flag.mode || "free",
                    listed: !!flag.listed, checkLen: !!fresh };
        sync.ignore = {};
        roomPaused = null;
        pausedByRoom = false;
        peerProgressAt = {};
        roomLocked = false;
        roomOwner = false;
        peers = {};
        peersKnown = false;
        roomCfg = null;
        cfgWarn = null;
        reconnectTry = 0;
        lastSent = null;
        rttMs = null;
        pingSentAt = 0;
        routineMs = SEND_MIN_MS;
        bytesOut = bytesIn = 0;
        chatLog = [];
        chatUnread = 0;
        connect();
    }

    // forget: also tell the server to drop this studio from the room and
    // clear the save's flag (the player chose Leave). Without it the socket
    // just closes and the studio stays in the room as offline.
    function endSession(forget) {
        clearReconnect();
        if (sendTimer) { clearTimeout(sendTimer); sendTimer = null; }
        // A game held at New Year or sped up for catch-up gets its clock back
        // before the room goes away; one the room paused is resumed on Leave.
        sync.holding = false;
        sync.waitingFor = [];
        sync.key = "";
        try { releaseClock(); } catch (eH) {}
        if (sync.catchUpSet) {
            try {
                var back = sync.catchUpFrom || 1;
                if (GameManager._timeModifier === 2.5) GameManager._timeModifier = back;
                else if (GameManager._oldTimeModifier === 2.5) GameManager._oldTimeModifier = back;
            } catch (eC) {}
            sync.catchUpSet = false;
        }
        if (forget && (pausedByRoom || loadWait)) {
            try { if (window.ACM && typeof ACM.resumeGame === "function") ACM.resumeGame(); } catch (eR) {}
        }
        pausedByRoom = false;
        loadWait = null;
        roomPaused = null;
        if (forget && ws && ws.readyState === 1) send({ t: "leave" });
        closeSocket();
        if (forget) {
            var co = company();
            if (co && co.flags) delete co.flags.acMp;
        }
        session = null;
        peers = {};
        peersKnown = false;
        fatal = false;
        lastSent = null;
        rttMs = null;
        chatLog = [];
        chatUnread = 0;
        setState("idle", "");
    }

    // Returns "" when sent, otherwise the reason (shown under the chat box).
    // The server cleans and caps the text; the line shows once it comes
    // back from the server, so what is on screen is what the room received.
    function sendChat(text) {
        text = String(text || "").replace(/[\u0000-\u001f]/g, " ").replace(/^\s+|\s+$/g, "").slice(0, CHAT_MAX_LEN);
        if (!text) return "Type a message first.".localize();
        if (state !== "joined") return "Join a room to chat.".localize();
        var now = Date.now();
        if (now - lastChatAt < CHAT_MIN_GAP_MS) return "Slow down a little.".localize();
        if (!send({ t: "chat", text: text })) return "Not connected.".localize();
        lastChatAt = now;
        return "";
    }

    function setChatVisible(on) {
        chatVisible = !!on;
        if (chatVisible && chatUnread) { chatUnread = 0; emit(); }
    }

    function hasPeers() { for (var id in peers) if (peers.hasOwnProperty(id)) return true; return false; }

    function getPeers() {
        var out = [];
        for (var id in peers) {
            if (!peers.hasOwnProperty(id)) continue;
            var p = peers[id], s = p.state || {};
            out.push({
                id: p.id, name: s.name || p.name, steam: p.steam || "", color: p.color, online: p.online, mod: p.mod,
                fans: s.fans || 0, cash: s.cash || 0, games: s.games || 0, best: s.best || 0,
                genre: s.genre || "", date: dateText(s.date), week: s.week || 0, level: s.level || 1,
                staff: s.staff || 0, recent: s.recent || [], paused: !!s.paused,
                syncAt: s.syncAt || 0, abs: typeof s.abs === "number" ? s.abs : null,
                year: s.year || 0, cat: s.cat || [], hist: s.hist || [],
                final: typeof s.final === "number" ? s.final : null,
                // The merged snapshot as received, for keys other files add.
                state: s
            });
        }
        out.sort(function (a, b) { return b.fans - a.fans; });
        return out;
    }

    function status() {
        var n = 0, online = 0;
        for (var id in peers) if (peers.hasOwnProperty(id)) { n++; if (peers[id].online) online++; }
        var sec = session ? security(session.server) : null;
        return {
            state: state, error: lastError, downUntil: isDown() ? downUntil : 0, warning: [cfgWarningText(true), versionWarning()].join(" ").replace(/^\s+|\s+$/g, ""),
            server: session ? session.server : "", room: session ? session.room : "",
            id: session ? session.id : "", peers: n, online: online,
            security: sec ? sec.level : "", encrypted: sec ? sec.encrypted : false,
            locked: state === "joined" && roomLocked, owner: state === "joined" && roomOwner,
            rttMs: rttMs, bytesOut: bytesOut, bytesIn: bytesIn, sendMs: routineMs,
            mode: state === "joined" ? roomMode() : (session ? session.mode : ""),
            roomPaused: roomPaused, pausedByRoom: pausedByRoom, loadWait: loadWait ? loadWait.names.slice() : null,
            holding: sync.holding, holdYear: sync.year, catchingUp: sync.catchUpSet
        };
    }

    // Takes effect at once when connected (profile message), otherwise with
    // the next hello.
    function setShowSteam(on) {
        var s = settingsStore();
        if (s) { s.settings["mp-show-steam"] = !!on; try { DataStore.saveSettings(); } catch (e) {} }
        if (state === "joined") send({ t: "profile", steam: sharedSteamName(), stats: statsToken() });
        emit();
    }
    // "" when the player has not said yes to the statistics (or never may:
    // the autopilot, a developer machine).
    function statsToken() {
        try { return (window.ACM && ACM.playStats && ACM.playStats.mpStats && ACM.playStats.mpStats()) || ""; } catch (e) { return ""; }
    }
    // The statistics were switched on or off: the room hears it at once.
    function statsChanged() {
        if (state === "joined") send({ t: "profile", steam: sharedSteamName(), stats: statsToken() });
    }

    window.ACM = window.ACM || {};
    ACM.mp = {
        PROTOCOL: PROTOCOL,
        DEFAULT_SERVER: DEFAULT_SERVER,
        MAX_STUDIOS: MAX_STUDIOS,
        roomFullText: roomFullText,
        versionRefusal: versionRefusal,
        downText: downText,
        _down: function () { return downUntil; },   // the probe compares the shown time
        modVersion: modVersion,
        join: join,
        leave: function () { endSession(true); },
        status: status,
        getPeers: getPeers,
        hasPeers: hasPeers,
        lastNotices: function () { return noticeLog.slice(); },
        onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
        // fn(company) returns extra top-level keys for this studio's snapshot.
        addPart: function (fn) { if (typeof fn === "function") parts.push(fn); },
        // fn(peer, year) false keeps New Year sync waiting for a member that
        // has otherwise arrived.
        addArrivalGate: function (fn) { if (typeof fn === "function") arrivalGates.push(fn); },
        speedChanged: speedChanged,
        // Judges head-to-head pairs now (probes; releases and incoming
        // snapshots schedule it themselves).
        evaluateH2H: function () { evaluateH2H(); },
        security: security,
        newRoomCode: newRoomCode,
        steamName: steamName,
        showSteam: showSteam,
        setShowSteam: setShowSteam,
        statsChanged: statsChanged,
        sendState: sendState,
        // Past the routine throttle, like a release: pausing and resuming
        // should reach the room at once (pauseButton.js).
        sendStateNow: function () { lastSentAt = 0; sendState(); },
        sendChat: sendChat,
        getChat: function () { return chatLog.slice(); },
        unreadChat: function () { return chatUnread; },
        setChatVisible: setChatVisible,
        peek: peek,
        lobby: lobby,
        lobbyUrl: lobbyUrl,
        now: playingNow,
        roomMode: roomMode,
        pauseRoom: pauseRoom,
        stopWaiting: stopWaiting,
        // Who this game waits for at New Year: [{ id, name, date }].
        waitingFor: function () {
            return sync.waitingFor.map(function (p) { var s = p.state || {}; return { id: p.id, name: s.name || p.name, date: dateText(s.date) }; });
        },
        catchUp: function () { return settingOn("mp-catchup", false); },
        setCatchUp: function (on) {
            var s = settingsStore();
            if (s) { s.settings["mp-catchup"] = !!on; try { DataStore.saveSettings(); } catch (e) {} }
            catchUpTick();
            emit();
        }
    };

    // The hold has to land within half a week of New Year even at the
    // autopilot's 24x (0.1 week per frame), so it runs on vanilla's own
    // per-frame tick; the interval covers the frames the game loop skips
    // while nothing is drawn.
    try { if (typeof GameManager !== "undefined" && typeof GameManager.addTickListener === "function") GameManager.addTickListener(function () { try { syncTick(); } catch (e) {} }, false); } catch (eT) {}
    setInterval(function () { try { syncTick(); } catch (e) {} }, 100);
    setInterval(catchUpTick, 1000);

    // ── Game hooks ────────────────────────────────────────────────────
    // A new year goes out at once: members waiting at New Year are released
    // by it, and with the routine 60 s throttle they would wait that long.
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        var co = company();
        var y = co ? Math.floor(absWeekOf(co) / YEAR_WEEKS) : null;
        if (y !== lastSentYear) { lastSentYear = y; lastSentAt = 0; }
        sendState();
        try { checkYearRecap(co); } catch (eY) {}
        try { checkFinal(co); } catch (eF) {}
    });
    GDT.on(GDT.eventKeys.gameplay.afterReleaseGame, function (ev) {
        // The studio's fans as the game comes out: the head-to-head ratio
        // both games compute from.
        try {
            var g = ev && ev.game, co = company();
            if (g && co) { if (!g.flags) g.flags = {}; g.flags.acFansAtRelease = Math.round(co.fans || 0); }
        } catch (eF) {}
        // Sent past the throttle: a release is the event the others notice.
        lastSentAt = 0;
        sendState();
        if (session) scheduleH2H();
    });
    // saves.loading fires before GameManager.company is replaced, so the old
    // session only closes here; the new save's flag is read at loaded.
    GDT.on(GDT.eventKeys.saves.loading, function () { if (session) endSession(false); });
    GDT.on(GDT.eventKeys.saves.newGame, function () { if (session) endSession(false); });
    GDT.on(GDT.eventKeys.saves.loaded, function () {
        var co = company();
        var f = co && co.flags && co.flags.acMp;
        if (f && f.server && f.room && f.id) { startSession(f, co); session.fromLoad = true; }
    });
})();
