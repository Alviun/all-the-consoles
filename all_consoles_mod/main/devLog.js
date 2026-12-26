// ******************************************************************************************
// FILE: devLog.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
//
// Session log for a developer machine. Runs only when main.js found the
// marker file acm-dev.json in the user's home folder (ACM.dev); on any other
// machine the file does nothing. Each session gets a new file in ACM.dev.log
// with one JSON line per event: {t: wall clock, g: game date, k: kind, d: data}.
//
// Logged: errors (uncaught ones and every state a guard shared, the game's
// error boxes, CustomAlert warnings, console output), the mod's debug log,
// every notification shown with its text, options and the choice made,
// releases and reviews, contracts, engines, staff changes, saves and loads,
// a snapshot every game week, and frames that took longer than HITCH_MS.
// Lines are buffered and appended every FLUSH_MS; errors are written at once,
// so a crash loses at most the last couple of seconds. Autopilot sandboxes
// run on the same machine and are never logged.

(function () {
    "use strict";
    var dev = window.ACM && window.ACM.dev;
    if (!dev || !dev.log) return;
    var fs;
    try { fs = require("fs"); } catch (e) { return; }

    var FLUSH_MS = 2000;
    var HITCH_MS = 500;
    var SLOW_FRAME_MS = 100;
    var TEXT_MAX = 2000;
    var MAX_BYTES = 60 * 1024 * 1024;
    var CONSOLE_PER_MINUTE = 300;

    var file = null, buf = [], written = 0, stopped = false;

    function autopilot() { return window.__acAutopilotActive === true; }
    function pad(n) { return (n < 10 ? "0" : "") + n; }
    function cut(s) {
        s = String(s == null ? "" : s);
        return s.length > TEXT_MAX ? s.substring(0, TEXT_MAX) + "..." : s;
    }
    function fileName() {
        if (file) return file;
        var dir = String(dev.log).replace(/\\/g, "/").replace(/\/+$/, "");
        try { if (!fs.existsSync(dir)) fs.mkdirSync(dir); } catch (e) {}
        var d = new Date();
        file = dir + "/session_" + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
            "_" + pad(d.getHours()) + "-" + pad(d.getMinutes()) + "-" + pad(d.getSeconds()) + ".jsonl";
        return file;
    }
    function gameDate() {
        try {
            var co = GameManager.company;
            if (!co) return "";
            var d = co.getCurrentDate();
            return "Y" + d.year + " M" + d.month + " W" + d.week;
        } catch (e) { return ""; }
    }
    function flush() {
        if (!buf.length || stopped) return;
        if (autopilot()) { buf = []; return; }
        var text = buf.join("\n") + "\n";
        buf = [];
        try {
            fs.appendFileSync(fileName(), text);
            written += text.length;
            if (written > MAX_BYTES) {
                stopped = true;
                fs.appendFileSync(fileName(), JSON.stringify({ t: new Date().toISOString(), k: "log", d: "log reached its size limit and stopped" }) + "\n");
            }
        } catch (e) {}
    }
    function log(kind, data, now) {
        if (stopped) return;
        var line;
        try { line = JSON.stringify({ t: new Date().toISOString(), g: gameDate(), k: kind, d: data }); }
        catch (e) { line = JSON.stringify({ t: new Date().toISOString(), k: kind, d: "not serializable" }); }
        buf.push(line);
        if (now) flush();
    }
    setInterval(flush, FLUSH_MS);
    try { window.addEventListener("beforeunload", flush); } catch (e) {}

    // Wraps obj[name]; fn(args, result) runs after the original and never
    // changes what the caller gets. Other files wrap the same functions
    // between this file's installs, so one call can pass through several of
    // these wrappers; only the outermost logs (inside counts per name).
    var inside = {};
    function after(obj, name, mark, fn) {
        try {
            var orig = obj && obj[name];
            if (typeof orig !== "function" || orig[mark]) return;
            var key = (obj === window.console ? "console." : "") + name;
            var w = function () {
                var outer = !inside[key];
                inside[key] = (inside[key] || 0) + 1;
                var r;
                try { r = orig.apply(this, arguments); } finally { inside[key]--; }
                if (outer) try { fn(arguments, r); } catch (e) {}
                return r;
            };
            for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
            w[mark] = true;
            obj[name] = w;
        } catch (e) {}
    }
    // Same, but fn runs before the original (for calls that may throw).
    function before(obj, name, mark, fn) {
        try {
            var orig = obj && obj[name];
            if (typeof orig !== "function" || orig[mark]) return;
            var key = (obj === window.console ? "console." : "") + name;
            var w = function () {
                if (!inside[key]) try { fn(arguments); } catch (e) {}
                inside[key] = (inside[key] || 0) + 1;
                try { return orig.apply(this, arguments); } finally { inside[key]--; }
            };
            for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
            w[mark] = true;
            obj[name] = w;
        } catch (e) {}
    }

    function lang() { try { return GameManager.getPreferredLanguage(); } catch (e) { return ""; } }
    // mainMenuBadge.js sets ACM.MOD_VERSION later; the game's mod list has it now.
    function modVersion() {
        try {
            var list = (typeof ModSupport !== "undefined" && ModSupport.availableMods) || [];
            for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === "allconsoles2026" && list[i].active) return list[i].version || "";
        } catch (e) {}
        return (window.ACM && window.ACM.MOD_VERSION) || "";
    }
    log("session", {
        mod: modVersion(),
        lang: lang(),
        window: window.innerWidth + "x" + window.innerHeight,
        screen: (window.screen ? screen.width + "x" + screen.height : ""),
        log: dev.log
    }, true);

    // ── Errors ──────────────────────────────────────────────────────
    function onShared(entry) {
        if (!entry) return;
        log("error", { msg: cut(entry.msg || entry.message), at: entry.location || entry.loc || "", stack: cut(entry.stack) }, true);
    }
    try {
        var early = (window.ACM && window.ACM.uncaughtErrors) || [];
        for (var i = 0; i < early.length; i++) onShared(early[i]);
        window.ACM.errorListeners = window.ACM.errorListeners || [];
        window.ACM.errorListeners.push(onShared);
    } catch (e) {}

    var consoleCount = 0, consoleMinute = 0, consoleDropped = 0;
    function consoleLine(level, args) {
        var m = Math.floor(Date.now() / 60000);
        if (m !== consoleMinute) {
            if (consoleDropped) log("console", { level: "info", msg: consoleDropped + " console lines dropped" });
            consoleMinute = m; consoleCount = 0; consoleDropped = 0;
        }
        if (++consoleCount > CONSOLE_PER_MINUTE) { consoleDropped++; return; }
        var parts = [];
        for (var j = 0; j < args.length; j++) {
            var a = args[j];
            // Objects are named, not serialized: a logged company or game
            // would be huge or circular.
            try { parts.push(typeof a === "string" ? a : (a && a.stack) ? a.stack : String(a)); } catch (e) { parts.push("?"); }
        }
        log("console", { level: level, msg: cut(parts.join(" ")) }, level === "error");
    }
    try {
        if (window.console) {
            ["error", "warn", "log", "info"].forEach(function (lv) {
                before(console, lv, "_acDevLog", function (args) { consoleLine(lv, args); });
            });
        }
    } catch (e) {}

    function installErrorBoxes() {
        if (typeof Logger !== "undefined") {
            before(Logger, "LogError", "_acDevLog", function (args) {
                log("gameErrorBox", { msg: cut(args[0]), stack: cut(String(new Error().stack || "").split("\n").slice(2).join("\n")) }, true);
            });
        }
        if (typeof CustomAlert !== "undefined") {
            before(CustomAlert, "warn", "_acDevLog", function (args) { log("warn", cut(args[0]), true); });
        }
        if (window.ACM) {
            before(window.ACM, "logDebug", "_acDevLog", function (args) { log("debug", { label: cut(args[0]), msg: cut(args[1]) }); });
        }
    }
    installErrorBoxes();

    // ── Notifications ───────────────────────────────────────────────
    function describeNotice(n) {
        if (!n) return null;
        var d = { h: cut(n.header), type: n.type, src: n.sourceId || "" };
        if (n.text) d.text = cut(n.text);
        if (n.options && n.options.length) d.options = n.options.slice(0, 6).map(function (o) { return cut(o); });
        if (n.buttonText) d.button = cut(n.buttonText);
        if (n.image && typeof n.image === "string" && n.image.length < 300) d.image = n.image;
        return d;
    }
    function installNotices() {
        if (typeof UI !== "undefined") {
            before(UI, "_showNotification", "_acDevLog", function (args) { log("notice", describeNotice(args[0])); });
            after(UI, "showNotificationViaSidebar", "_acDevLog", function (args, r) { if (r) log("sidebarNotice", describeNotice(args[0])); });
        }
        if (typeof General !== "undefined") {
            before(General, "notificationShown", "_acDevLog", function (args) {
                var n = args[0], idx = args[1];
                if (!n || !n.options || n.options.length < 2) return;
                log("choice", { h: cut(n.header), src: n.sourceId || "", index: idx, option: cut(n.options[idx]) });
            });
        }
    }

    // ── Frames ──────────────────────────────────────────────────────
    // Frame gaps while the window is visible; a gap over HITCH_MS is logged
    // with the game state, and the weekly snapshot carries the counts.
    var raf = window.requestAnimationFrame || window.webkitRequestAnimationFrame;
    var lastFrame = 0, frames = 0, slowFrames = 0, worstFrame = 0, hitchMinute = 0, hitchCount = 0;
    function frame() {
        var now = Date.now();
        if (lastFrame && !document.webkitHidden) {
            var gap = now - lastFrame;
            if (gap < 10000) {
                frames++;
                if (gap > worstFrame) worstFrame = gap;
                if (gap > SLOW_FRAME_MS) slowFrames++;
                if (gap > HITCH_MS) {
                    var m = Math.floor(now / 60000);
                    if (m !== hitchMinute) { hitchMinute = m; hitchCount = 0; }
                    if (++hitchCount <= 10) {
                        var g = window.GameManager;
                        log("hitch", { ms: gap, state: g && g.state, speed: g && g._timeModifier, dialog: !!(window.UI && UI._isModalContentOpen) });
                    }
                }
            }
        }
        lastFrame = now;
        if (raf) raf(frame);
    }
    if (raf) raf(frame);

    // ── Game events ─────────────────────────────────────────────────
    function gameOf(g) {
        if (!g) return null;
        var d = { title: cut(g.title), id: g.id, size: g.gameSize };
        try { d.genre = g.genre && g.genre.id; d.genre2 = g.secondGenre && g.secondGenre.id; } catch (e) {}
        try { d.topic = g.topic && g.topic.id; } catch (e) {}
        try { d.platforms = (g.platforms || []).map(function (p) { return p ? p.name : null; }); } catch (e) {}
        try { if (g.flags) { d.port = !!g.flags.portOf; d.remake = !!g.flags.isRemake; d.mmo = !!g.flags.mmo; d.pack = !!g.flags.isExtensionPack; } } catch (e) {}
        if (typeof g.costs === "number") d.costs = Math.round(g.costs);
        if (typeof g.hypePoints === "number") d.hype = Math.round(g.hypePoints);
        return d;
    }
    function snapshot() {
        var g = window.GameManager, co = g && g.company;
        if (!co) return;
        var d = {
            cash: Math.round(co.cash), fans: Math.round(co.fans), rp: co.researchPoints,
            staff: (co.staff || []).length, office: co.currentLevel, state: g.state,
            speed: g._timeModifier, playerPause: g.playerPause, systemPause: g.systemPause,
            active: (co.activeNotifications || []).length, queued: (co.notifications || []).length,
            researching: (g.currentResearches || []).length,
            rnd: g.currentRnDProject ? g.currentRnDProject.id : null,
            hw: g.currentHwProject ? g.currentHwProject.id : null,
            frames: frames, slowFrames: slowFrames, worstFrameMs: worstFrame
        };
        frames = 0; slowFrames = 0; worstFrame = 0;
        var cg = co.currentGame;
        if (cg) {
            d.game = {
                title: cut(cg.title), size: cg.gameSize,
                design: Math.round(cg.designPoints || 0), tech: Math.round(cg.technologyPoints || 0),
                bugs: Math.round(cg.bugs || 0), hype: Math.round(cg.hypePoints || 0)
            };
            try { d.game.progress = Math.round(100 * GameManager.getCurrentGameProgress()); } catch (e) {}
        }
        try { d.onSale = (co.gameLog || []).filter(function (x) { return x && !x.soldOut; }).length; } catch (e) {}
        log("week", d);
    }
    function installGameEvents() {
        if (typeof GDT === "undefined" || !GDT.on || !GDT.eventKeys) return;
        var gp = GDT.eventKeys.gameplay || {}, sv = GDT.eventKeys.saves || {};
        var on = function (key, fn) { if (key) GDT.on(key, function (e) { try { fn(e || {}); } catch (er) {} }); };
        on(gp.weekProceeded, function () { snapshot(); });
        on(gp.afterReleaseGame, function (e) { log("release", gameOf(e.game)); });
        on(gp.afterGameReview, function (e) {
            var g = e.game, d = gameOf(g) || {};
            try {
                d.score = g.score;
                d.reviews = (g.reviews || []).map(function (r) { return r ? { score: r.score, by: r.reviewerName || r.reviewer || "", text: cut(r.message) } : null; });
            } catch (er) {}
            log("review", d);
        });
        on(gp.contractStarted, function (e) { log("contractStarted", { name: cut(e.contract && (e.contract.name || e.contract.id)) }); });
        on(gp.contractFinished, function (e) { log("contractFinished", { name: cut(e.contract && (e.contract.name || e.contract.id)), ok: e.success }); });
        on(gp.engineFinished, function (e) {
            var en = e.engine || {};
            log("engineFinished", { name: cut(en.name), parts: (en.parts || []).length, techLevel: en.techLevel });
        });
        on(gp.staffHired, function (e) { log("staffHired", { staff: (GameManager.company && GameManager.company.staff || []).length }); });
        on(gp.staffFired, function (e) { log("staffFired", { staff: (GameManager.company && GameManager.company.staff || []).length }); });
        on(sv.saving, function () { log("save", { slot: GameManager.company && GameManager.company.slot }); });
        on(sv.loading, function () { log("loading", {}, true); });
        on(sv.loaded, function () {
            var co = GameManager.company;
            log("loaded", co ? { name: cut(co.name), slot: co.slot, games: (co.gameLog || []).length, cash: Math.round(co.cash), fans: Math.round(co.fans) } : {}, true);
        });
        on(sv.newGame, function () { log("newGame", {}, true); });
    }
    installGameEvents();

    var modsLogged = false;
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys && GDT.eventKeys.mod) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            // Installed again here so the wrappers sit outside every other
            // file's, and functions that did not exist at load are caught.
            installErrorBoxes();
            installNotices();
            // The event can come more than once in a session.
            if (modsLogged) return;
            modsLogged = true;
            try {
                var mods = (typeof ModSupport !== "undefined" && ModSupport.availableMods || [])
                    .filter(function (m) { return m && m.active; })
                    .map(function (m) { return m.id + (m.version ? " " + m.version : ""); });
                log("mods", { lang: lang(), tag: typeof tagMod !== "undefined" && !!tagMod, active: mods }, true);
            } catch (e) {}
        });
    }

    window.ACM.devLog = { log: log, flush: flush, file: function () { return file; } };
})();
