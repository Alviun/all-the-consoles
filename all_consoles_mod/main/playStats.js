// ******************************************************************************************
// FILE: playStats.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Play statistics without names from singleplayer games, sent to the
//   mod's relay only when the player has said yes. They are not anonymous in
//   the GDPR's sense (a random number links an install's reports), so the
//   texts say "without your name", the question's list says who reads them,
//   where they are kept and for how long (PRIVACY), turning them off asks
//   the relay to delete what the install sent (sendForget) and gives the
//   install a new number, and the relay gives the rows new random keys 13
//   months after the last report.
//
//   Consent: one question per session until answered, shown after the
//   session's first release (or 15 minutes of play), a window with Yes / No,
//   an expandable list of everything sent and the close button. Only Yes or
//   No is remembered; closing the window, or quitting the game while it is
//   open, asks again next session, at most three showings in all. The
//   answer can be changed in ESC -> Settings -> All The Consoles.
//
//   What is sent, per released game once it has left the market (so the
//   numbers are final): both genres, topic id, audience, size, average
//   score, platforms, displayed year, fans, revenue, costs and whether it is
//   a sequel, port or remake. Per save: game length, platform set, pirate
//   mode, AI rivals, how far the save has come, the minutes played and
//   counts of the mod features used (ports, remakes, own consoles, R&D,
//   rival actions and more). Per install: the mod version, the game
//   language, window and monitor size, UI scale, this mod's settings,
//   whether TAG runs, the other active mods' ids and how the Mod Maker was
//   used (counts and kinds, never names, texts or pictures). Uncaught error
//   messages and the game's own error alerts, with file names and line
//   numbers (folders stripped, so no Windows user name). Never game titles,
//   studio or player names, Steam names or anything else that identifies a
//   person; the install and save ids are random strings made here.
//
//   Multiplayer games are left out: the room reports its studios itself, and
//   only those whose player said yes (multiplayer.js sends the install's
//   number in hello, mpStats). Their errors are still sent. Sandboxes of the
//   autopilot (driver.js in the page) never ask and never send.
(function () {
    "use strict";

    var K_ON = "share-stats", K_ASKED = "share-stats-asked", K_SHOWN = "share-stats-shown", K_ID = "stats-install", K_QUEUE = "acStatsQueue";
    var K_PAUSE = "stats-pause-until";
    // The Mod Maker use the last report carried (modMaker.js usedAt).
    var K_MAKER = "stats-maker-at";
    // Install numbers whose data the relay still has to delete (the player
    // turned the statistics off; sendForget).
    var K_FORGET = "stats-forget";
    // Who reads the reports, where they are and for how long (the GDPR asks
    // for it), in the question's list and under the setting (darkMode.js).
    var PRIVACY = "Only Alvin can read the reports. They are stored at Cloudflare, and 13 months after your last report they are no longer linked to you. Turning this off deletes what was sent.";
    // Unanswered showings before the question stops coming, so a player who
    // keeps closing it is not asked forever; the setting in ESC > Settings stays.
    var ASK_MAX = 3;
    var PROTO = 1;
    var YEAR_WEEKS = 48;
    var FLUSH_EVERY_MS = 10 * 60000;
    var ERROR_FLUSH_MS = 30000;
    var QUEUE_MAX_GAMES = 300, QUEUE_MAX_ERRORS = 40, QUEUE_MAX_BANK = 100, SEND_MAX_BANK = 40;
    var QUEUE_MAX_DEC = 200, SEND_MAX_DEC = 60;
    var QUEUE_MAX_WAL = 60, SEND_MAX_WAL = 40;
    var BANK_FLUSH_MS = 15000;
    var ASK_POLL_MS = 2000;
    var ASK_AFTER_PLAY_MS = 15 * 60000;
    var ASK_QUIET_POLLS = 2;

    var queue = { games: [], errors: {}, bank: [], dec: [], wal: [] };
    var askedThisSession = false;
    var $dlg = null;
    var flushTimer = null, lastFlush = 0, sending = false;
    var lastYear = null, lastTickAt = 0, walletYear = null;
    // Games in one report. The relay refuses a body over 96 KB (413); the
    // batch is then halved, and a report that is too big even at the smallest
    // batch goes out without its games and errors, so the queue cannot stick.
    var GAME_BATCH = 60, GAME_BATCH_MIN = 5, gameBatch = GAME_BATCH;

    function store() { try { return GDT.getDataStore("allconsoles2026"); } catch (e) { return null; } }
    function settings() { var s = store(); return (s && s.settings) || {}; }
    function saveSettings() { try { DataStore.saveSettings(); } catch (e) {} }
    function company() { try { return (typeof GameManager !== "undefined" && GameManager.company) || null; } catch (e) { return null; } }
    // The autopilot driver sets __acAutopilotActive; the script tag alone was
    // not enough, TAG rebuilds the page and the tag is gone in TAG sandboxes.
    // A developer machine (ACM.dev, see main.js) never asks and never sends.
    function sandbox() {
        if (window.__acAutopilotActive === true) return true;
        if (window.ACM && window.ACM.dev) return true;
        try { return !!document.querySelector('script[src*="autopilot/driver.js"]'); } catch (e) { return false; }
    }
    function enabled() { return settings()[K_ON] === true && !sandbox(); }
    function rnd16() { var s = ""; for (var i = 0; i < 16; i++) s += Math.floor(Math.random() * 16).toString(16); return s; }
    function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

    function installId() {
        var s = settings();
        if (!/^[0-9a-f]{16}$/.test(s[K_ID] || "")) { s[K_ID] = rnd16(); saveSettings(); }
        return s[K_ID];
    }
    function saveId(co) {
        if (!co) return null;
        if (!co.flags) co.flags = {};
        if (!/^[0-9a-f]{16}$/.test(co.flags.acStatsSave || "")) co.flags.acStatsSave = rnd16();
        return co.flags.acStatsSave;
    }
    function endpoint() {
        var s = (window.ACM && ACM.mp && ACM.mp.DEFAULT_SERVER) || "wss://acm-relay.alviun123.workers.dev";
        return s.replace(/^ws/, "http").replace(/\/+$/, "") + "/sp";
    }
    function forgetEndpoint() { return endpoint().replace(/\/sp$/, "/forget"); }
    // The number a multiplayer studio sends in hello when its player said
    // yes; the room reports the studio to the statistics only then.
    function mpStats() { return enabled() ? installId() : ""; }

    // ── Forget ──
    // Turning the statistics off after a yes asks the relay to delete what
    // the install sent, and the install gets a new number, so a later yes
    // starts unlinked. The old number waits in the settings until the relay
    // answered (offline, the day's budget or an older relay without /forget:
    // tried again at the next start).
    function forgetList() {
        var l = settings()[K_FORGET];
        return Array.isArray(l) ? l.filter(function (x) { return /^[0-9a-f]{16}$/.test(x || ""); }).slice(0, 10) : [];
    }
    var forgetting = false;
    function sendForget() {
        var list = forgetList();
        if (!list.length || forgetting || sandbox()) return;
        forgetting = true;
        var id = list[0];
        post(forgetEndpoint(), { v: PROTO, install: id }, function (status) {
            forgetting = false;
            if (status !== 200 && status !== 400) return;
            settings()[K_FORGET] = forgetList().filter(function (x) { return x !== id; });
            saveSettings();
            sendForget();
        });
    }
    function modVersion() {
        try { if (window.ACM && ACM.mp && typeof ACM.mp.modVersion === "function") return ACM.mp.modVersion(); } catch (e) {}
        return "";
    }
    function isMultiplayer(co) { return !!(co && co.flags && co.flags.acMp); }
    // Chromium 30 has only the prefixed Page Visibility property.
    function pageHidden() { return !!(document.hidden || document.webkitHidden); }

    // ── Queue (kept in the data store so a quit does not lose it) ──
    function loadQueue() {
        try {
            var v = JSON.parse(DataStore.getValue(K_QUEUE) || "null");
            if (v && v.games && v.errors) { queue = v; if (!queue.bank) queue.bank = []; if (!queue.dec) queue.dec = []; if (!queue.wal) queue.wal = []; }
        } catch (e) {}
    }
    var saveQueueTimer = null;
    function saveQueue() {
        if (saveQueueTimer) return;
        saveQueueTimer = setTimeout(function () {
            saveQueueTimer = null;
            try { DataStore.setValue(K_QUEUE, JSON.stringify(queue)); } catch (e) {}
        }, 1000);
    }
    function clearQueue() {
        queue = { games: [], errors: {}, bank: [], dec: [], wal: [] };
        try { DataStore.setValue(K_QUEUE, JSON.stringify(queue)); } catch (e) {}
    }

    // ── What is collected ──
    function avgScore(g) {
        try { if (window.ACM && typeof ACM.getAverageGameScore === "function") return ACM.getAverageGameScore(g) || 0; } catch (e) {}
        return (g && g.score) || 0;
    }
    function displayedYear(co, week) {
        var pro = 0;
        try { pro = (window.ACM && ACM.getPrologueWeeks) ? (ACM.getPrologueWeeks(co) || 0) : 0; } catch (e) {}
        return Math.floor((Math.floor(week || 0) + YEAR_WEEKS - pro) / YEAR_WEEKS);
    }
    function cfgOf(co) {
        var f = (co && co.flags) || {}, cfg = {};
        try { cfg.len = GameManager.flags.gameLengthModifier; } catch (e) {}
        cfg.set = f.acPlatformSet || "all";
        try { cfg.prologue = (window.ACM && ACM.getPrologueWeeks) ? ACM.getPrologueWeeks(co) : 0; } catch (e2) {}
        try { cfg.plats = Platforms.allPlatforms.length; } catch (e3) {}
        try { cfg.rivals = !(window.ACM && typeof ACM.rivalsEnabled === "function") || ACM.rivalsEnabled() ? "on" : "off"; } catch (e4) {}
        cfg.pirate = f.realisticPiracy ? "realistic" : f.pirateMode ? "on" : "off";
        return cfg;
    }
    function genreKey(gn) { return window.ACM && ACM.genreKey ? ACM.genreKey(gn) : (gn && (gn.id || gn.name)) || ""; }
    function gameRow(co, g) {
        var f = g.flags || {};
        var pl = [];
        // A console the player built goes out as "Own console": its name is
        // the player's own text, and the relay can then tell it from another
        // mod's platform (any other name the mod does not define).
        for (var i = 0; g.platforms && i < g.platforms.length && i < 6; i++) {
            var p = g.platforms[i];
            // One made in the Mod Maker carries a name the player typed too, but
            // it is a mod's platform.
            if (p) pl.push(p.isCustom && !p.acPeerOwner ? "Own console" : p.acMaker ? "Other mod platform" : p.name);
        }
        var row = {
            key: String(g.id || ""),
            g: genreKey(g.genre),
            g2: genreKey(g.secondGenre),
            aud: g.targetAudience || "",
            ti: g.topic && (g.topic.id || g.topic.name) || "",
            s: g.gameSize || "small",
            sc: Math.round(avgScore(g) * 100) / 100,
            p: pl[0] || "", pl: pl, n: pl.length,
            y: displayedYear(co, g.releaseWeek),
            f: Math.round(g.fansChanged || 0), r: Math.round(g.totalSalesCash || 0), c: Math.round(g.costs || 0),
            sq: g.sequelTo ? 1 : 0, mm: f.mmo ? 1 : 0,
            kind: f.portOf ? "port" : f.isRemake ? "remake" : g.sequelTo ? "sequel" : ""
        };
        // Design options, engine, its maturity, graphics and fit (7.0.0).
        try {
            var ed = window.ACM && ACM.engineDesign && ACM.engineDesign.statsOf ? ACM.engineDesign.statsOf(g) : null;
            if (ed) { row.ds = ed.ds; row.eng = ed.eng; if (ed.em != null) row.em = ed.em; if (ed.gx) row.gx = ed.gx; if (ed.fd != null) row.fd = ed.fd; }
        } catch (eEd) {}
        return row;
    }
    function progressOf(co) {
        var best = 0, games = 0, log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            if (!log[i] || (log[i].flags && log[i].flags.isExtensionPack)) continue;
            games++;
            best = Math.max(best, avgScore(log[i]));
        }
        var f = co.flags || {};
        return {
            year: displayedYear(co, co.currentWeek), fans: Math.round(co.fans || 0), games: games,
            best: Math.round(best * 100) / 100, level: co.currentLevel || 1, staff: (co.staff || []).length,
            final: f.finalScore || null, play: Math.round((f.acStatsPlayMs || 0) / 60000),
            // Weeks since the company started (6.4.0): the statistics leave out
            // saves that stopped before 3 in-game months.
            abs: Math.floor(co.currentWeek || 0)
        };
    }
    // Which of the mod's features a save uses: counts read from the save, so
    // nothing has to be tracked while playing.
    function sumFlags(f, prefix) {
        var n = 0;
        for (var k in f) if (f.hasOwnProperty(k) && k.indexOf(prefix) === 0) n += +f[k] || 0;
        return n;
    }
    function usageOf(co) {
        var f = co.flags || {}, log = co.gameLog || [];
        var u = { ports: 0, remakes: 0, sequels: 0, ipSequels: 0, contracts: 0, mmos: 0 };
        for (var i = 0; i < log.length; i++) {
            var g = log[i], gf = (g && g.flags) || {};
            if (!g || gf.isExtensionPack) continue;
            if (gf.portOf) u.ports++;
            if (gf.isRemake) u.remakes++;
            if (g.sequelTo) { u.sequels++; if (String(g.sequelTo).indexOf("acip:") === 0) u.ipSequels++; }
            if (gf.contractId) u.contracts++;
            if (gf.mmo) u.mmos++;
        }
        u.consoles = 0;
        var lic = co.licencedPlatforms || [];
        for (var j = 0; j < lic.length; j++) if (lic[j] && lic[j].isCustom && !lic[j].acPeerOwner) u.consoles++;
        var rnd = ["esportsPartnershipActive", "advancedResearchPipelineActive", "qaPipelineCompleted", "masterPortPipelineActive",
            "acGraphicsV8", "ac2DGraphicsV8", "researchMethodologyCompleted", "corporateRebrandingUnlocked"];
        u.rnd = 0;
        for (var r = 0; r < rnd.length; r++) if (f[rnd[r]]) u.rnd++;
        u.qaTier = +f.acConsoleQaTier || 0;
        u.steals = sumFlags(f, "acStealFrom_") + sumFlags(f, "acResStealFrom_");
        u.smears = +f.acSmearCount || 0;
        u.buyouts = (f.acAcquisitions || []).length;
        var retro = f.acRetro || {}, inc = 0;
        for (var c in retro) if (retro.hasOwnProperty(c) && retro[c] && retro[c].included) inc++;
        u.retro = inc;
        u.notes = (f.acNotes || []).length;
        u.officeCat = f.acOfficeCat ? 1 : 0;
        // Platform partners (partners.js): the best level reached with any
        // maker and how many makers are at Approved Partner or above.
        try { if (window.ACM && ACM.partners) { var ps = ACM.partners.summary(co); u.partnerTop = ps.top; u.partners = ps.approved; } } catch (eP) {}
        // Game reports: games that got one, games whose report window passed
        // without one (a report is possible until the end of the year after
        // release), and how often reportReminder.js reminded.
        u.reports = 0; u.reportsMissed = 0;
        var yNow = null;
        try { yNow = co.getCurrentDate().year; } catch (eY) {}
        for (var gi = 0; gi < log.length; gi++) {
            var rg = log[gi], rf = (rg && rg.flags) || {};
            if (!rg || rf.isExtensionPack || rf.portOf) continue;
            if (rf.postMortemCompleted) { u.reports++; continue; }
            try { if (yNow !== null && co.getDate(rg.releaseWeek).year < yNow - 1) u.reportsMissed++; } catch (eR) {}
        }
        u.reportNags = (f.acReportNag && f.acReportNag.shown) || 0;
        // How many mods the player has made in the Mod Maker, never their names.
        try { u.modMaker = (window.ACM && ACM.modMaker && ACM.modMaker.count()) || 0; } catch (eM) {}
        return u;
    }
    // The mod's own settings (ESC > Settings > All The Consoles). Unset keys
    // are sent as null, which the relay keeps as "default".
    var SETTING_KEYS = ["dark-mode", "dark-bg", "acUiScale", "platform-digest", "rival-notifications", "slider-pct", "linked-sliders", "original-sliders", "auto-latest-engine",
        "super-event-music", "extra-music", "faster-bubbles", "insta-reviews", "insta-convention", "insta-typewriter"];
    function settingsOf() {
        var s = settings(), out = {};
        for (var i = 0; i < SETTING_KEYS.length; i++) {
            var v = s[SETTING_KEYS[i]];
            out[SETTING_KEYS[i]] = v === undefined ? null : v;
        }
        return out;
    }
    // What was made in the Mod Maker, as numbers (modMaker.js usage()). Read
    // from the made mods' files, so only again when it was used since.
    var makerSeen = { at: -1, use: null };
    function makerOf() {
        try {
            var M = window.ACM && ACM.modMaker;
            if (!M || !M.usage) return null;
            var at = M.usedAt();
            if (makerSeen.at !== at) makerSeen = { at: at, use: M.usage() };
            return makerSeen.use;
        } catch (e) { return null; }
    }
    // Used since the last report: worth a report of its own, also from the menu.
    function makerNew() {
        try { return ACM.modMaker.usedAt() > (+settings()[K_MAKER] || 0); } catch (e) { return false; }
    }
    // Window size in CSS pixels (NW 0.8 is not DPI aware, so a 4K screen at
    // 200 % reports 1920x1080), the monitor and the dialog scale in use.
    function screenOf() {
        var o = { w: window.innerWidth, h: window.innerHeight };
        try { o.sw = window.screen.width; o.sh = window.screen.height; } catch (e) {}
        try { if (window.ACM && typeof ACM.getUiScale === "function") o.ui = ACM.getUiScale(); } catch (e2) {}
        return o;
    }

    // Games that have left the market and were not queued before. A full
    // queue stops the collection; the rest stay unmarked for the next round
    // (a long save that says yes can hold hundreds of sold-out games).
    var collectCapped = false;
    function collectGames(co) {
        collectCapped = false;
        if (!co || isMultiplayer(co)) return 0;
        var log = co.gameLog || [], n = 0;
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !g.soldOut || !g.flags || g.flags.acStatSent || g.flags.isExtensionPack) continue;
            if (queue.games.length >= QUEUE_MAX_GAMES) { collectCapped = true; break; }
            g.flags.acStatSent = true;
            queue.games.push({ save: saveId(co), row: gameRow(co, g) });
            n++;
        }
        // The save's settings go with its games: a save id that is never
        // loaded again (the save was reloaded before it was written, so the
        // id was lost) otherwise reached the relay with no settings at all.
        if (n) {
            if (!queue.cfg) queue.cfg = {};
            try { queue.cfg[saveId(co)] = cfgOf(co); } catch (e) {}
            saveQueue();
        }
        return n;
    }

    // Folder names can hold the Windows user name: only file names stay, as
    // the question promises. Paths hold "(x86)" and, outside file URLs,
    // spaces; 6.0.1 stopped at the first ")" and kept "Program Files
    // (x86)/Steam/..." in every stack (first errors, 2026-10-11). A user
    // folder is cut first in case a path has no file name to reduce to, and
    // the account name itself goes wherever else it turns up.
    var ACCOUNT = (function () {
        var out = [];
        try {
            var env = (typeof process !== "undefined" && process.env) || {};
            [env.USERNAME, env.USER, env.USERPROFILE ? String(env.USERPROFILE).split(/[\\\/]/).pop() : ""].forEach(function (u) {
                u = String(u || "");
                if (u.length >= 3 && out.indexOf(u) < 0) out.push(u);
            });
        } catch (e) {}
        return out;
    })();
    function scrub(text, max) {
        var s = String(text == null ? "" : text);
        s = s.replace(/(Users|home|Documents and Settings)([\\\/]+)[^\\\/'"\r\n]+/gi, "$1$2~");
        // A Windows path keeps only its file name, also when a folder name
        // has spaces ("Program Files (x86)", a mod folder "123_My Mod").
        s = s.replace(/(?:file:\/\/\/?)?[A-Za-z]:[\\\/][^'"\r\n]*?[\\\/]([^\\\/'"\r\n]+?\.(?:js|html?|json|css|png|ogg|txt))(?=[:)\s'",]|$)/gim, "$1");
        s = s.replace(/(^|[\s('"])(?!\()[^\s'"]*[\\\/]([^\\\/\s'"]+\.(?:js|html?|json|css|png|ogg|txt))(?=[:)\s'",]|$)/gim, "$1$2");
        for (var i = 0; i < ACCOUNT.length; i++) {
            var forms = [ACCOUNT[i], encodeURIComponent(ACCOUNT[i])];
            for (var j = 0; j < forms.length; j++) {
                s = s.replace(new RegExp(forms[j].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "~");
            }
        }
        return s.slice(0, max);
    }
    function noteError(entry) {
        // Each error once: the session list is drained again when the player
        // says yes, and the live listener has seen some of it already.
        if (!entry || !enabled() || entry._acStatNoted) return;
        entry._acStatNoted = true;
        var msg = scrub(entry.msg, 300);
        if (/^ACM test error/.test(msg)) return;
        var loc = scrub(entry.location, 120);
        var id = msg + "|" + loc;
        var e = queue.errors[id];
        if (e) e.n++;
        else {
            if (Object.keys(queue.errors).length >= QUEUE_MAX_ERRORS) return;
            queue.errors[id] = { m: msg, l: loc, st: scrub(entry.stack, 1500), n: 1 };
            // Whose code it was (errorRecovery.js): this mod, the game or
            // another mod by package id. The path itself never leaves.
            if (typeof entry.owner === "string" && entry.owner) queue.errors[id].o = entry.owner.slice(0, 84);
        }
        saveQueue();
        scheduleFlush(ERROR_FLUSH_MS);
    }

    // ── Money trouble (2026-10-11) ──
    // Vanilla's bank: past the overdraft warning (-50K in the garage, -200K
    // in offices 2-3, -2M later) the bank offers, in this order, a credit
    // right after a release (miniBailout, once per game), a rescue loan
    // (bailout) or a credit while a game is 60 % done (inDevBailout);
    // declining one, or none left, is bankruptcy, after which the player
    // picks Restart level (the save from the start of the office) or Start
    // over. The company is gone after that, so each step is kept here as an
    // event with its own save id, not counted in the save. Events wait in
    // the queue (the data store) until the player has answered the
    // question: they are sent after a yes and dropped with a no.
    function declined() { var s = settings(); return s[K_ASKED] === true && s[K_ON] !== true; }
    var bankProbe = false;     // the autopilot's bankprobe records in a sandbox (never sends)
    function noteBank(kind, ok, co) {
        if (!co || (sandbox() && !bankProbe) || (declined() && !bankProbe)) return;
        if (!queue.bank) queue.bank = [];
        if (queue.bank.length >= QUEUE_MAX_BANK) return;
        var ev = { e: rnd16(), save: saveId(co), k: kind, y: displayedYear(co, co.currentWeek), lvl: co.currentLevel || 1, mp: isMultiplayer(co) };
        if (ok === true || ok === false) ev.ok = ok;
        queue.bank.push(ev);
        // Written at once: Restart level and Start over follow straight away.
        try { DataStore.setValue(K_QUEUE, JSON.stringify(queue)); } catch (e) {}
        if (enabled()) scheduleFlush(BANK_FLUSH_MS);
    }
    var WARN_FLAGS = ["lvl1BankruptWarning", "lvl2BankruptWarning", "lvl3BankruptWarning"];
    // mod.allLoaded can fire more than once, and another mod may wrap these
    // functions in between, so the marker on the outer function misses and a
    // second wrapper of this file ends up inside the first. Only the
    // outermost one records.
    var _depth = {};
    function outermost(key, fn) {
        var first = !_depth[key];
        _depth[key] = (_depth[key] || 0) + 1;
        try { return fn(first); }
        finally { _depth[key]--; }
    }
    function hookBank() {
        if (typeof DecisionNotifications === "undefined" || typeof GameManager === "undefined") return;
        // complete(index) runs before vanilla moves on to the next offer or
        // the bankruptcy, while the company is still the one in trouble.
        var offer = function (key, kind) {
            var d = DecisionNotifications[key];
            if (!d || typeof d.complete !== "function" || d.complete._acStats) return;
            var orig = d.complete;
            d.complete = function (a) {
                var self = this, args = arguments;
                return outermost("bank:" + key, function (first) {
                    if (first) { try { noteBank(kind, a === 0, company()); } catch (e) {} }
                    return orig.apply(self, args);
                });
            };
            d.complete._acStats = true;
        };
        offer("bailout", "bailout");
        offer("miniBailout", "mini");
        offer("inDevBailout", "dev");
        var over = DecisionNotifications.gameOver;
        if (over && typeof over.getNotification === "function" && !over.getNotification._acStats) {
            var origGet = over.getNotification;
            over.getNotification = function () {
                var self = this, args = arguments;
                return outermost("bank:overGet", function (first) {
                    if (first) { try { noteBank("bankrupt", null, company()); } catch (e) {} }
                    return origGet.apply(self, args);
                });
            };
            over.getNotification._acStats = true;
        }
        if (over && typeof over.complete === "function" && !over.complete._acStats) {
            var origDone = over.complete;
            over.complete = function (a) {
                var self = this, args = arguments;
                return outermost("bank:overDone", function (first) {
                    if (first) { try { noteBank(a === 0 ? "restart" : "startover", null, company()); } catch (e) {} }
                    return origDone.apply(self, args);
                });
            };
            over.complete._acStats = true;
        }
        // The overdraft warning: vanilla sets one flag per office level the
        // first time the account passes it.
        if (typeof GameManager.checkGameOver === "function" && !GameManager.checkGameOver._acStats) {
            var origCheck = GameManager.checkGameOver;
            var wrapped = function () {
                var self = this, args = arguments;
                return outermost("bank:check", function (first) {
                    var co = company(), had = [];
                    try { for (var i = 0; i < WARN_FLAGS.length; i++) had.push(!!(co && co.flags && co.flags[WARN_FLAGS[i]])); } catch (e) {}
                    var r = origCheck.apply(self, args);
                    try {
                        if (first && co && co === company()) {
                            for (var j = 0; j < WARN_FLAGS.length; j++) if (!had[j] && co.flags && co.flags[WARN_FLAGS[j]]) noteBank("red", null, co);
                        }
                    } catch (e2) {}
                    return r;
                });
            };
            wrapped._acStats = true;
            GameManager.checkGameOver = wrapped;
        }
    }

    // ── Choices in events (2026-10-11) ──
    // Every notification with two or more options that the player answers:
    // vanilla passes the chosen index to General.notificationShown when the
    // notification has a sourceId (the event's id). Kept like the money
    // events: queued unless the player said no, sent after a yes.
    // Labels: the header and the option texts go along only from a game in
    // English and only for this mod's own events and vanilla's decisions;
    // the dashboard shows every other language with those labels. Numbers
    // become "#" (amounts differ per save), and the company name, staff
    // names and game titles are cut out wherever they might turn up. Other
    // mods' events send their id and the index, no text.
    var OWN_EVENT = /^(allconsoles2026|acMp)/;
    function isVanillaDecision(id) {
        try { return typeof DecisionNotifications !== "undefined" && id !== "modNotifications" && !!DecisionNotifications[id] && DecisionNotifications[id].id === id; } catch (e) { return false; }
    }
    function playerNames(co) {
        var out = [];
        var add = function (s) { s = String(s || ""); if (s.length >= 3 && out.indexOf(s) < 0) out.push(s); };
        try {
            add(co.name);
            (co.staff || []).forEach(function (s) { add(s && s.name); });
            [co.gameLog || [], co.trashedGames || []].forEach(function (list) { list.forEach(function (g) { add(g && g.title); }); });
            if (co.currentGame) add(co.currentGame.title);
            // Engines and the studio's own consoles carry names the player
            // typed; licensed engines and room copies carry other studios'.
            (co.engines || []).forEach(function (en) { add(en && en.name); });
            (co.licencedPlatforms || []).forEach(function (p) { if (p && (p.isCustom || p.acPeerOwner)) add(p.name); });
        } catch (e) {}
        // The other studios in a multiplayer room: their names and game
        // titles appear in the room's headers ("{0} outbids you").
        try {
            var ps = (window.ACM && ACM.mp && ACM.mp.hasPeers()) ? ACM.mp.getPeers() : [];
            ps.forEach(function (p) {
                add(p.name); add(p.steam);
                ((p.state && p.state.cat) || []).forEach(function (g) { add(g && g.t); });
                ((p.state && p.state.el) || []).forEach(function (en) { add(en && en.n); });
                ((p.state && p.state.cons) || []).forEach(function (c) { add(c && c.n); });
                var s = p.state && p.state.star;
                if (s) add(s.gt);
            });
        } catch (e2) {}
        return out.sort(function (a, b) { return b.length - a.length; });
    }
    function labelText(text, names) {
        var s = String(text == null ? "" : text);
        for (var i = 0; i < names.length; i++) s = s.split(names[i]).join("…");
        // "5,000 cr." -> "# cr.", "1.2M" and "1.2 M" -> "#": a space only
        // before a K/M/B suffix, never a trailing full stop.
        s = s.replace(/\b\d(?:[\d.,]*\d)?(?:\s?[KMB]\b)?/g, "#").replace(/\s+/g, " ");
        return s.replace(/^\s+|\s+$/g, "").slice(0, 100);
    }
    function noteChoice(n, index) {
        var co = company();
        if (!co || !n || !n.sourceId || typeof index !== "number" || !n.options || n.options.length < 2) return;
        if ((sandbox() && !bankProbe) || (declined() && !bankProbe)) return;
        if (!queue.dec) queue.dec = [];
        if (queue.dec.length >= QUEUE_MAX_DEC) return;
        var id = String(n.sourceId).slice(0, 80);
        var ev = { e: rnd16(), save: saveId(co), ev: id, c: index, n: n.options.length, y: displayedYear(co, co.currentWeek), lvl: co.currentLevel || 1, mp: isMultiplayer(co) };
        if (/^en/.test(language()) && (OWN_EVENT.test(id) || isVanillaDecision(id))) {
            var names = playerNames(co);
            ev.h = labelText(n.header, names);
            ev.o = n.options.slice(0, 6).map(function (o) { return labelText(o, names); });
        }
        queue.dec.push(ev);
        saveQueue();
    }
    // A choice in one of the mod's own windows (2026-10-18: the red-mod
    // warning), recorded like a choice in an event. The window can come
    // before any company exists, so the installation's id stands in for the
    // save; the labels are the window's English source strings. The player
    // may quit right after (turning mods off restarts the game), so the queue
    // is written at once.
    function noteMenuChoice(evId, index, header, options) {
        if (typeof index !== "number" || !options || options.length < 2 || index < 0 || index >= options.length) return;
        if ((sandbox() && !bankProbe) || (declined() && !bankProbe)) return;
        if (!queue.dec) queue.dec = [];
        if (queue.dec.length >= QUEUE_MAX_DEC) return;
        var co = company();
        var ev = { e: rnd16(), save: co ? saveId(co) : installId(), ev: String(evId).slice(0, 80), c: index, n: options.length,
            y: co ? displayedYear(co, co.currentWeek) : null, lvl: co ? (co.currentLevel || 1) : null, mp: isMultiplayer(co),
            h: labelText(header, []), o: options.slice(0, 6).map(function (o) { return labelText(o, []); }) };
        queue.dec.push(ev);
        if (saveQueueTimer) { clearTimeout(saveQueueTimer); saveQueueTimer = null; }
        try { DataStore.setValue(K_QUEUE, JSON.stringify(queue)); } catch (e) {}
    }
    function hookChoices() {
        if (typeof General === "undefined" || typeof General.notificationShown !== "function" || General.notificationShown._acStats) return;
        var orig = General.notificationShown;
        var wrapped = function (n, index) {
            var self = this, args = arguments;
            return outermost("choice", function (first) {
                if (first) { try { noteChoice(n, index); } catch (e) {} }
                return orig.apply(self, args);
            });
        };
        wrapped._acStats = true;
        General.notificationShown = wrapped;
    }

    // ── Cash at the start of each year (2026-10-11) ──
    // One row per save and displayed year, taken the week the year turns:
    // the cash, vanilla's monthly costs (office and salaries) and the two
    // labs' monthly budgets, to see how much money late-game studios hold
    // before licence prices go up. Only a year turned while playing counts;
    // a save loaded mid-year waits for the next one. Kept like the money
    // events: queued unless the player said no, sent after a yes.
    function labCost(zone) {
        try { return typeof GameManager.getLabCostPerMonth === "function" ? Math.round(GameManager.getLabCostPerMonth(zone) || 0) : 0; } catch (e) { return 0; }
    }
    // The player against the AI studios at the same year turn (6.4.0), so the
    // rivals can be measured in real saves before they are tuned: the player's
    // fans, the largest and the median living studio's fans, how many live,
    // the player's rank by fans, and the best rival score and biggest rival
    // hit (revenueGained) of the year just past. Nothing with the studios off.
    function rivalFields(co, y, ev) {
        ev.fans = Math.round(co.fans || 0);
        var rs = [];
        try { rs = (window.acGetRivals && window.acGetRivals()) || []; } catch (e) { rs = []; }
        var alive = rs.filter(function (r) { return r && !r.bankrupt && r.introFired; });
        if (!alive.length) return;
        var f = alive.map(function (r) { return r.fans || 0; }).sort(function (a, b) { return a - b; });
        ev.ra = f.length;
        ev.rt = Math.round(f[f.length - 1]);
        ev.rm = Math.round(f.length % 2 ? f[(f.length - 1) / 2] : (f[f.length / 2 - 1] + f[f.length / 2]) / 2);
        ev.rk = 1 + f.filter(function (x) { return x > ev.fans; }).length;
        var best = 0, hit = 0;
        for (var i = 0; i < alive.length; i++) {
            var log = alive[i].gameLog || [];
            for (var j = 0; j < log.length; j++) {
                var e = log[j];
                if (!e || typeof e.week !== "number") continue;
                var gy = null;
                try { gy = co.getDate(e.week).year; } catch (eD) {}
                if (gy === null) continue;
                // Newest first: everything after this is older.
                if (gy < y - 1) break;
                if (gy !== y - 1) continue;
                if ((e.score || 0) > best) best = e.score || 0;
                if ((e.revenueGained || 0) > hit) hit = e.revenueGained || 0;
            }
        }
        if (best > 0) ev.rs = Math.round(best * 100) / 100;
        if (hit > 0) ev.rr = Math.round(hit);
    }
    function noteWallet(co, y) {
        if (!co || (sandbox() && !bankProbe) || (declined() && !bankProbe)) return;
        if (!queue.wal) queue.wal = [];
        var ev = { save: saveId(co), y: y, cash: Math.round(co.cash || 0), lvl: co.currentLevel || 1, st: (co.staff || []).length, mp: isMultiplayer(co) };
        try { ev.mc = Math.round(General.getMonthlyCosts(co)); } catch (e) {}
        ev.rnd = labCost(2);
        ev.hw = labCost(0);
        try { rivalFields(co, y, ev); } catch (eR) {}
        // The luck level for the new year (luck.js), the target the signals
        // gave and the three signals, so the thresholds can be checked in real
        // saves. The update is idempotent within a year, so running it here
        // before luck.js's own week handler gives the same level.
        try {
            var lu = window.ACM && ACM.luck;
            if (lu && typeof lu.update === "function" && typeof lu.state === "function") {
                lu.update(co);
                var ls = lu.state(co);
                if (ls && ls.y === y && ls.lvl >= 1 && ls.lvl <= 5) {
                    ev.lk = ls.lvl;
                    if (ls.t >= 1 && ls.t <= 5) ev.lt = ls.t;
                    if (typeof ls.s === "string") ev.lg = ls.s;
                }
            }
        } catch (eL) {}
        // The same year again (a reload of an earlier save) replaces the row.
        queue.wal = queue.wal.filter(function (w) { return !(w.save === ev.save && w.y === ev.y); });
        if (queue.wal.length >= QUEUE_MAX_WAL) return;
        queue.wal.push(ev);
        saveQueue();
    }

    // ── Sending ──
    // Other active mods: the package.json id, the number its mods_ws folder
    // starts with when the mod came from the Workshop (the uploader's
    // account; a local folder name is never sent), the Workshop item id when
    // Steam listed it (wi, modCompat.js) and the compatibility checker's
    // verdict ("error", "warn" or "", modCompat.js). The ids alone could not
    // tell an original from a flagged reupload with the same id.
    function activeMods() {
        var ids = [], detail = [];
        try {
            var list = (typeof ModSupport !== "undefined" && ModSupport.availableMods) || [];
            for (var i = 0; i < list.length && ids.length < 40; i++) {
                var m = list[i];
                if (!m || !m.active || !m.id || m.id === "allconsoles2026" || m.id === "gdt-modAPI") continue;
                var id = String(m.id).slice(0, 60);
                // Mods made in the Mod Maker have random ids; they count as one.
                if (id.indexOf("modmaker-") === 0) { if (ids.indexOf("modmaker") < 0) { ids.push("modmaker"); detail.push({ id: "modmaker", ws: null, sev: "" }); } continue; }
                var ws = /(?:^|[\\\/])mods_ws[\\\/](\d{4,12})_/.exec(String(m.folder || ""));
                var sev = "";
                try { if (window.ACM && typeof ACM.modCompatVerdict === "function") sev = ACM.modCompatVerdict(m) || ""; } catch (e) {}
                var d = { id: id, ws: ws ? ws[1] : null, sev: sev };
                try { if (window.ACM && typeof ACM.workshopItemOfFolder === "function") { var wi = ACM.workshopItemOfFolder(m.folder); if (wi) d.wi = wi; } } catch (e) {}
                ids.push(id);
                detail.push(d);
            }
        } catch (e) {}
        return { ids: ids, detail: detail };
    }
    function language() {
        try { if (typeof GameManager !== "undefined" && typeof GameManager.getPreferredLanguage === "function") return String(GameManager.getPreferredLanguage() || ""); } catch (e) {}
        return "";
    }
    function scheduleFlush(ms) {
        if (flushTimer) return;
        flushTimer = setTimeout(function () { flushTimer = null; flush(); }, ms);
    }
    // The relay refuses reports when the day's statistics budget is used
    // (503) or this install sent its daily maximum (429). Nothing is sent
    // until the budgets reset at 00:00 UTC; the queue waits in the data store.
    function untilUtcMidnight() {
        var n = new Date();
        return Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate() + 1) - n.getTime();
    }
    function pausedUntil() { return +settings()[K_PAUSE] || 0; }
    function pauseSending(status, text) {
        var ms = untilUtcMidnight();
        try { var r = JSON.parse(text); if (r && r.retryAfter > 0) ms = Math.min(ms, r.retryAfter * 1000); } catch (e) {}
        settings()[K_PAUSE] = Date.now() + Math.max(60000, ms) + Math.floor(Math.random() * 600000);
        saveSettings();
    }

    function flush() {
        if (!enabled() || sending || Date.now() < pausedUntil()) return;
        var co = company();
        var single = co && !isMultiplayer(co);
        var cur = single ? saveId(co) : null;
        // The relay stores a report's games under the report's save and only
        // with its progress, so a game goes out with the save it came from.
        // A save that is not loaded now (the player switched saves, or is in
        // the menu or a multiplayer game) sends an empty progress and the
        // settings it had when its games were queued: the relay keeps what it
        // has for that save and only adds the games.
        queue.games = queue.games.filter(function (e) { return e && e.row && /^[0-9a-f]{16}$/.test(e.save || ""); });
        var target = cur;
        if (queue.games.length && !queue.games.some(function (e) { return e.save === cur; })) target = queue.games[0].save;
        var own = target === cur;
        // 60 games a report (gameBatch, lower after a 413): since 7.0.0 a row
        // also lists its design options, and the relay takes at most 96 KB.
        var games = target ? queue.games.filter(function (e) { return e.save === target; }).slice(0, gameBatch) : [];
        var errKeys = Object.keys(queue.errors);
        var errors = errKeys.map(function (k) { return queue.errors[k]; });
        var prog = single ? progressOf(co) : null;
        var bank = (queue.bank || []).slice(0, SEND_MAX_BANK);
        var dec = (queue.dec || []).slice(0, SEND_MAX_DEC);
        var wal = (queue.wal || []).slice(0, SEND_MAX_WAL);
        var made = makerNew(), madeAt = made ? ACM.modMaker.usedAt() : 0;
        if (!games.length && !errors.length && !prog && !bank.length && !dec.length && !wal.length && !made) return;
        var am = activeMods();
        var body = {
            v: PROTO, install: installId(), save: target || null,
            mod: modVersion(), lang: language(), tag: typeof tagMod !== "undefined", mods: am.ids, modx: am.detail,
            set: settingsOf(), screen: screenOf(), mm: makerOf(),
            cfg: own ? (single ? cfgOf(co) : null) : (queue.cfg && queue.cfg[target]) || {}, prog: own ? prog : {}, use: own && single ? usageOf(co) : null,
            games: games, errors: errors, bank: bank, dec: dec, wal: wal
        };
        sending = true;
        lastFlush = Date.now();
        post(endpoint(), body, function (status, text) {
            sending = false;
            if (status === 503 || status === 429) pauseSending(status, text);
            if (status === 413) {
                if (games.length > GAME_BATCH_MIN) gameBatch = Math.max(GAME_BATCH_MIN, Math.floor(games.length / 2));
                else {
                    queue.games = queue.games.filter(function (e) { return games.indexOf(e) < 0; });
                    errKeys.forEach(function (k) { delete queue.errors[k]; });
                    saveQueue();
                }
                scheduleFlush(30000);
                return;
            }
            if (status === 200) {
                if (madeAt) { settings()[K_MAKER] = madeAt; saveSettings(); }
                queue.games = queue.games.filter(function (e) { return games.indexOf(e) < 0; });
                if (queue.cfg) {
                    var left = {};
                    queue.games.forEach(function (e) { left[e.save] = true; });
                    for (var s in queue.cfg) if (queue.cfg.hasOwnProperty(s) && !left[s]) delete queue.cfg[s];
                }
                errKeys.forEach(function (k) { delete queue.errors[k]; });
                // Events added while the report was on its way stay.
                if (queue.bank) queue.bank = queue.bank.filter(function (ev) { return bank.indexOf(ev) < 0; });
                if (queue.dec) queue.dec = queue.dec.filter(function (ev) { return dec.indexOf(ev) < 0; });
                if (queue.wal) queue.wal = queue.wal.filter(function (ev) { return wal.indexOf(ev) < 0; });
                saveQueue();
                // More waiting (a full queue, or games the cap left unmarked):
                // the next part goes out shortly instead of next year.
                if (queue.games.length || collectCapped || (queue.bank && queue.bank.length) || (queue.dec && queue.dec.length > SEND_MAX_DEC / 2) ||
                        (queue.wal && queue.wal.length)) {
                    collectGames(company());
                    scheduleFlush(30000);
                }
            }
        });
    }
    function post(url, body, cb) {
        var xhr, done = false;
        var fin = function (s, text) { if (!done) { done = true; cb(s, text || ""); } };
        try { xhr = new XMLHttpRequest(); } catch (e) { return fin(0); }
        xhr.onreadystatechange = function () { if (xhr.readyState === 4) fin(xhr.status, xhr.responseText); };
        try {
            xhr.open("POST", url, true);
            // text/plain keeps this a simple request: no CORS preflight.
            xhr.setRequestHeader("Content-Type", "text/plain");
            xhr.timeout = 15000;
            xhr.ontimeout = function () { fin(0); };
            xhr.send(JSON.stringify(body));
        } catch (e2) { fin(0); }
    }

    function onWeek() {
        var co = company();
        if (!co) return;
        // Minutes played per save: wall time between weeks, capped so a game
        // left paused or in the background does not count.
        var now = Date.now();
        if (lastTickAt && !pageHidden()) {
            if (!co.flags) co.flags = {};
            co.flags.acStatsPlayMs = (co.flags.acStatsPlayMs || 0) + Math.min(now - lastTickAt, 30000);
        }
        lastTickAt = now;
        var y = displayedYear(co, co.currentWeek);
        if (walletYear !== null && y > walletYear) noteWallet(co, y);
        walletYear = y;
        if (!enabled()) return;
        collectGames(co);
        if (lastYear !== null && y !== lastYear) flush();
        else if (now - lastFlush >= FLUSH_EVERY_MS) flush();
        lastYear = y;
    }

    // ── The question ──
    // A gdDialog on vanilla's .windowBorder/.windowTitle and the game's own
    // button classes, so vanilla, the mod's dark mode and TAG (light and
    // dark) colour it like their other windows. Geometry only here: gdDialog
    // drops the window's own width, so the body carries it (as in mpWindow),
    // and Chromium 30's flexbox has no gap, so the buttons use margins.
    function injectCss() {
        if (document.getElementById("acStatsCss")) return;
        var css = "#acStatsAsk .acStatsAskBody { width: 600px; padding: 4px 24px 16px; line-height: 1.45; font-size: 12pt; }\n" +
            "#acStatsAsk .acStatsAskBody p { margin: 8px 0; }\n" +
            "#acStatsAsk .acStatsBtns { display: -webkit-flex; display: flex; -webkit-justify-content: center; justify-content: center; margin-top: 14px; }\n" +
            "#acStatsAsk .acStatsBtns .baseButton { width: auto; min-width: 180px; height: 46px; line-height: 46px; margin: 0 6px; padding: 0 20px; font-size: 13pt; font-style: normal; white-space: nowrap; }\n" +
            // TAG pins line-height: inherit !important on its buttons, so a fixed height leaves
            // the label at the top; TAG's own vertical padding sizes the button instead.
            "body.acTagMod #acStatsAsk .acStatsBtns .baseButton { height: auto; padding: 14px 20px; }\n" +
            // Text colour is inherited in every mode, so the links and the list need no theme rules.
            "#acStatsAsk .acStatsMore { margin: 4px 0 0; }\n" +
            "#acStatsAsk .acStatsMoreLink { text-decoration: underline; cursor: pointer; opacity: 0.85; }\n" +
            "#acStatsAsk .acStatsMoreLink:hover { opacity: 1; }\n" +
            "#acStatsAsk .acStatsDetails { margin: 6px 0 0; font-size: 11pt; line-height: 1.4; }\n" +
            "#acStatsAsk .acStatsDetails ul { margin: 0 0 0 20px; padding: 0; }\n" +
            "#acStatsAsk .acStatsDetails li { margin: 3px 0; }\n" +
            "#acStatsAsk .acStatsFoot { margin-top: 12px; text-align: center; font-size: 10.5pt; opacity: 0.75; }\n";
        var st = document.createElement("style");
        st.id = "acStatsCss";
        st.appendChild(document.createTextNode(css));
        document.getElementsByTagName("head")[0].appendChild(st);
    }
    function setChoice(on) {
        var s = settings();
        var wasOn = s[K_ON] === true;
        s[K_ON] = !!on;
        s[K_ASKED] = true;
        if (!on && wasOn && !sandbox()) {
            var list = forgetList();
            if (/^[0-9a-f]{16}$/.test(s[K_ID] || "") && list.indexOf(s[K_ID]) < 0) list.push(s[K_ID]);
            s[K_FORGET] = list;
            s[K_ID] = rnd16();
        }
        saveSettings();
        try { if (window.ACM && ACM.syncShareStatsSetting) ACM.syncShareStatsSetting(); } catch (e) {}
        // A multiplayer room learns the choice at once (profile).
        try { if (window.ACM && ACM.mp && ACM.mp.statsChanged) ACM.mp.statsChanged(); } catch (e3) {}
        if (on) {
            // Errors from earlier in this session, before the yes.
            try { (ACM.uncaughtErrors || []).forEach(noteError); } catch (e2) {}
            collectGames(company());
            flush();
        } else {
            clearQueue();
            sendForget();
        }
    }

    // When to ask: after the player has had
    // something from the mod this session, at a natural pause. That is the
    // first release of the session, once its review screens and the popups
    // after them are gone, or 15 minutes of running game time when nothing is
    // released. "Quiet" = a company, no modal, mod window, ui-dialog, ESC
    // menu or office menu, for two polls in a row, so the question never
    // lands between two popups shown back to back. The office menu
    // (#contextMenu) sits above dialogs and covered the question when it
    // opened while the menu was up.
    var releasedThisSession = false, playMs = 0, lastGameTime = null, quietPolls = 0;
    // "" when quiet, otherwise what blocks (shown by timing() for the probe).
    function busyReason() {
        var co = company();
        if (!co || !co.gameLog) return "no company";
        try { if (UI.isModalContentOpen && UI.isModalContentOpen()) return "modal"; } catch (e) {}
        try { if (window.ACM && ACM.isModWindowOpen && ACM.isModWindowOpen()) return "mod window"; } catch (e2) {}
        var $d = $(".ui-dialog:visible");
        if ($d.length) return "ui-dialog " + ($d.find(".ui-dialog-content").attr("id") || "?");
        var mm = document.getElementById("mainMenu");
        if (mm && (mm.offsetWidth || mm.offsetHeight)) return "main menu";
        if (officeMenuOpen()) return "office menu";
        return "";
    }
    // Vanilla removes #contextMenu after its close animation; its items carry
    // the size, so the container itself can measure zero while open.
    function officeMenuOpen() {
        var cm = document.getElementById("contextMenu");
        if (!cm) return false;
        if (cm.offsetWidth || cm.offsetHeight) return true;
        for (var c = cm.firstElementChild; c; c = c.nextElementSibling) if (c.offsetWidth || c.offsetHeight) return true;
        return false;
    }
    var lastBusy = "";
    function quiet() { lastBusy = busyReason(); return !lastBusy; }
    function due() { return releasedThisSession || playMs >= ASK_AFTER_PLAY_MS; }
    function readyToAsk() { return due() && quietPolls >= ASK_QUIET_POLLS; }
    function shownCount() { return +settings()[K_SHOWN] || 0; }
    function canAsk() {
        if (askedThisSession || sandbox() || settings()[K_ASKED] === true || shownCount() >= ASK_MAX) return false;
        return readyToAsk();
    }
    function pollAsk() {
        if (pageHidden()) return;
        var co = company(), gt = null;
        try { gt = GameManager.gameTime; } catch (e) {}
        // Only time in which the game clock moved counts as play.
        if (co && typeof gt === "number" && lastGameTime !== null && gt > lastGameTime) playMs += ASK_POLL_MS;
        lastGameTime = co && typeof gt === "number" ? gt : null;
        quietPolls = quiet() ? quietPolls + 1 : 0;
        ask();
    }
    function onRelease() { releasedThisSession = true; quietPolls = 0; }

    // gdDialog keeps the window's top edge when the content grows, so the
    // expanded list would hang below a small screen; same margin-delta as
    // mpWindow's recenter.
    function recenter() {
        var w = $dlg && $dlg.closest(".ui-dialog")[0];
        if (!w) return;
        var r = w.getBoundingClientRect();
        var dy = Math.round((window.innerHeight - r.height) / 2 - r.top);
        if (r.top + dy < 8) dy = Math.round(8 - r.top);
        if (Math.abs(dy) < 2) return;
        var mt = parseFloat(window.getComputedStyle(w).marginTop);
        w.style.marginTop = ((isNaN(mt) ? 0 : mt) + dy) + "px";
    }

    // On a short screen the expanded list makes the window taller than the
    // viewport (about 790 px in Spanish against 768), so the list scrolls
    // inside the window instead of pushing the buttons off the screen.
    function fitDetails($details) {
        $details.css({ maxHeight: "", overflowY: "" });
        if (!$details.is(":visible")) return;
        var w = $dlg && $dlg.closest(".ui-dialog")[0];
        if (!w) return;
        var over = w.getBoundingClientRect().height - (window.innerHeight - 16);
        if (over <= 0) return;
        var h = Math.max(80, $details[0].offsetHeight - over);
        $details.css({ maxHeight: h + "px", overflowY: "auto" });
    }

    function ask(force) {
        if (!force && !canAsk()) return;
        if ($dlg) return;
        askedThisSession = true;
        // Counted when shown and saved at once, so quitting with the window
        // open counts too. The probe's forced showings do not count.
        if (!force) { settings()[K_SHOWN] = shownCount() + 1; saveSettings(); }
        var answered = false;
        injectCss();
        $dlg = $('<div id="acStatsAsk" class="windowBorder" style="display:none"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + esc("Help improve All the Consoles".localize()) + "</div>");
        var $b = $('<div class="acStatsAskBody"></div>');
        $b.append("<p>" + esc("Hi, I'm Alvin. I make All the Consoles in my spare time, and I can't see how it is played or which errors happen on your computer. That makes balancing and bug fixing mostly guesswork.".localize()) + "</p>");
        $b.append("<p>" + esc("Would you share statistics without your name? I'd see which platforms, genres and topics get played, how far games go and which errors show up. No names, game titles or Steam names.".localize()) + "</p>");
        // The full list is one click away: a long list of assurances up front
        // reads as a warning.
        var $more = $('<div class="acStatsMore"><span class="acStatsMoreLink">' + esc("What exactly is sent?".localize()) + "</span></div>");
        var items = [
            "Each game once it has left the market: genres, topic, audience, size, score, platforms, year, fans, sales and costs.",
            "For each game also its design options, its engine (your own, licensed or none) and how mature the engine was.",
            "Your game settings, how far the save has come (year, fans, cash at the start of each year, office, staff, minutes played, bank loans and bankruptcy), the choices you make in events and which mod features you use, such as ports, remakes, own consoles and rival actions.",
            "Game language, screen size, mod version, your settings for this mod, whether TAG is installed and which other mods are active.",
            "How you use the Mod Maker: how many consoles, topics and events you have made, which effects and conditions they have, and whether you tried or uploaded them. What you write and your pictures are never sent.",
            "Error messages with file name and line number. Folder names are removed.",
            "In a multiplayer room, the same for your studio: its progress and the games it releases.",
            "Never sent: game titles, studio or player names and Steam names. Your IP address is not saved with the statistics.",
            PRIVACY
        ];
        var lis = "";
        for (var i = 0; i < items.length; i++) lis += "<li>" + esc(items[i].localize()) + "</li>";
        var $details = $('<div class="acStatsDetails" style="display:none"><ul>' + lis + "</ul></div>");
        $b.append($more, $details);
        var $row = $('<div class="acStatsBtns"></div>');
        var $yes = $('<div class="baseButton orangeButton btn-tm-action btn-tm-action-primary acStatsYes">' + esc("Yes, happy to help".localize()) + "</div>");
        var $no = $('<div class="baseButton whiteButton btn-tm-action btn-tm-action-light acStatsNo">' + esc("No thanks".localize()) + "</div>");
        $row.append($yes, $no);
        $b.append($row);
        $b.append('<div class="acStatsFoot">' + esc("You can change this any time in ESC > Settings > All The Consoles.".localize()) + "</div>");
        $dlg.append($b);
        $more.find(".acStatsMoreLink").on("click", function () {
            try { Sound.click(); } catch (e) {}
            $details.toggle();
            fitDetails($details);
            recenter();
        });
        var finish = function (on) {
            answered = true;
            try { Sound.click(); } catch (e) {}
            setChoice(on);
            try { $dlg.dialog("close"); } catch (e2) {}
        };
        $yes.on("click", function () { finish(true); });
        $no.on("click", function () { finish(false); });
        $("body").append($dlg);
        try { GameManager.pause(true); } catch (e) {}
        $dlg.gdDialog({ popout: false, close: true, zIndex: 7400, onClose: function () {
            // The close button answers nothing: the question comes back at
            // the next start.
            if ($dlg) $dlg.remove();
            $dlg = null;
            try { GameManager.resume(true); } catch (e) {}
        } });
    }

    // ── Wiring ──
    window.ACM = window.ACM || {};
    ACM.playStats = {
        enabled: enabled,
        setEnabled: function (on) { setChoice(on); },
        mpStats: mpStats,
        PRIVACY: PRIVACY,
        forgetList: forgetList,
        sendForget: sendForget,
        asked: function () { return settings()[K_ASKED] === true; },
        flush: flush,
        queue: function () { return queue; },
        scrub: scrub,
        endpoint: endpoint,
        // For the autopilot probe: the question regardless of the sandbox and
        // earlier answers, the timing state, the release hook and a raw post.
        showQuestion: function () { ask(true); },
        timing: function () { return { released: releasedThisSession, playMin: Math.round(playMs / 6000) / 10, due: due(), quietPolls: quietPolls, ready: readyToAsk(), busy: lastBusy, hidden: pageHidden(), shown: shownCount(), capped: shownCount() >= ASK_MAX }; },
        onRelease: onRelease,
        // For the autopilot's bankprobe: record money-trouble events in the
        // sandbox (sending stays off there) and read them back.
        probeBank: function (on) { bankProbe = !!on; },
        bankEvents: function () { return (queue.bank || []).slice(); },
        choiceEvents: function () { return (queue.dec || []).slice(); },
        noteMenuChoice: noteMenuChoice,
        walletEvents: function () { return (queue.wal || []).slice(); },
        noteWallet: function (y) { noteWallet(company(), y); },
        // Something was made or uploaded in the Mod Maker.
        soon: function () { if (enabled()) scheduleFlush(15000); },
        // What one report would carry for the current save (no sending).
        preview: function () {
            var co = company();
            return { use: co ? usageOf(co) : null, set: settingsOf(), screen: screenOf(), maker: makerOf(), mods: activeMods().detail, game: co && co.gameLog && co.gameLog.length ? gameRow(co, co.gameLog[co.gameLog.length - 1]) : null };
        },
        post: post
    };

    try {
        ACM.errorListeners = ACM.errorListeners || [];
        ACM.errorListeners.push(noteError);
    } catch (e) {}

    // The game's own error alerts (Logger.LogError: a save that failed, a
    // corrupt file) never reach window.onerror. errorRecovery's alert for an
    // uncaught error is skipped: that error was shared through the listener.
    function hookLogger() {
        if (typeof Logger === "undefined" || typeof Logger.LogError !== "function" || Logger.LogError._acStats) return;
        var orig = Logger.LogError;
        var wrapped = function (a, b) {
            var self = this, args = arguments;
            return outermost("logger", function (first) {
                if (first) noteAlert(a, b);
                return orig.apply(self, args);
            });
        };
        wrapped._acStats = true;
        Logger.LogError = wrapped;
    }
    function noteAlert(a, b) {
        try {
            var text = String(a == null ? "" : a);
            if (!ACM._recoveryAlert && text.indexOf("All the Consoles recovered the game state") !== 0) {
                var detail = b == null ? "" : typeof b === "string" ? b : (b.message || "");
                var entry = { msg: detail ? text + " " + detail : text, location: "game alert", stack: (b && b.stack) || "" };
                var list = ACM.uncaughtErrors || (ACM.uncaughtErrors = []);
                list.push(entry);
                if (list.length > 50) list.splice(0, list.length - 50);
                noteError(entry);
            }
        } catch (e) {}
    }

    // The hooks are installed again on every mod.allLoaded (another mod may
    // have replaced a function since); the queue, the event handlers and the
    // poll only once, or every week, release and save would count twice.
    var started = false;
    function start() {
        hookLogger();
        try { hookBank(); } catch (eB) {}
        try { hookChoices(); } catch (eC) {}
        if (started) return;
        started = true;
        loadQueue();
        // Errors from before this file loaded.
        try { (ACM.uncaughtErrors || []).forEach(noteError); } catch (e) {}
        try {
            var keys = GDT.eventKeys;
            GDT.on(keys.gameplay.weekProceeded, function () { try { onWeek(); } catch (e) {} });
            GDT.on(keys.saves.loaded, function () { lastYear = null; walletYear = null; lastTickAt = 0; scheduleFlush(5000); });
            GDT.on(keys.saves.newGame, function () { lastYear = null; walletYear = null; lastTickAt = 0; });
            GDT.on(keys.gameplay.afterReleaseGame, function () { onRelease(); });
        } catch (e2) {}
        setInterval(function () { try { pollAsk(); } catch (e) {} }, ASK_POLL_MS);
        // Whatever the last session left in the queue goes out early, and a
        // deletion the relay has not confirmed is asked for again.
        if (enabled()) scheduleFlush(20000);
        setTimeout(function () { try { sendForget(); } catch (e) {} }, 20000);
    }
    try {
        if (GDT && GDT.on && GDT.eventKeys && GDT.eventKeys.mod) GDT.on(GDT.eventKeys.mod.allLoaded, start);
        else start();
    } catch (e) { start(); }
})();
