// ******************************************************************************************
// FILE: main.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Entry point. Resolves the mod's file:// base path, installs the queueing
//   ACM.patch stub, and loads every mod file via a single GDT.loadJs call.

var allconsoles2026_modPath = '';

(function () {
    // Convert an absolute filesystem path to a valid file:// URL. Windows
    // paths need file:/// + forward slashes + URL-encoded segments; a raw
    // "file://" + backslash path is rejected by Chromium and platform
    // images silently fail to load.
    function _toFileUrl(absolutePath) {
        if (!absolutePath) return null;
        var p = String(absolutePath).replace(/\\/g, "/");
        // Detect Windows drive letter (e.g. "C:")
        var driveMatch = /^([A-Za-z]):(.*)$/.exec(p);
        var prefix;
        var rest;
        if (driveMatch) {
            prefix = "file:///" + driveMatch[1] + ":";
            rest = driveMatch[2];
        } else if (p.charAt(0) === "/") {
            prefix = "file://";
            rest = p;
        } else {
            // Relative path — let the browser resolve it as-is.
            return absolutePath;
        }
        // Encode each path segment so spaces / parens / etc. don't break URLs.
        // Preserve "/" as the segment delimiter; encodeURIComponent handles
        // everything else.
        var segments = rest.split("/");
        var encoded = [];
        for (var i = 0; i < segments.length; i++) {
            encoded.push(encodeURIComponent(segments[i]));
        }
        return prefix + encoded.join("/");
    }

    // Try ModSupport's absolute folder path first (same pattern the TAG mod
    // uses). Fall back to GDT.getRelativePath() if ModSupport is unavailable.
    var foundPath = null;
    try {
        if (typeof ModSupport !== "undefined" && ModSupport.availableMods) {
            for (var i = 0; i < ModSupport.availableMods.length; i++) {
                var mod = ModSupport.availableMods[i];
                if (mod && mod.id === "allconsoles2026") {
                    foundPath = _toFileUrl(mod.folder);
                    break;
                }
            }
        }
    } catch (e) {}
    // Fallback: GDT.getRelativePath() may also return a Windows path with
    // backslashes; pass it through the same converter for consistency.
    if (!foundPath) {
        var rel = GDT.getRelativePath();
        if (rel && (rel.indexOf("\\") !== -1 || /^[A-Za-z]:/.test(rel))) {
            foundPath = _toFileUrl(rel);
        } else {
            foundPath = rel;
        }
    }
    allconsoles2026_modPath = foundPath || GDT.getRelativePath();

    // Pre-install a queueing ACM.patch stub BEFORE any mod file loads. In
    // Chromium 30 / NW.js 0.8 dynamically appended <script> tags execute in
    // download-completion order, so a later file can beat code_before.js to
    // the patch table (intermittent "Object # has no method 'patch'" alert
    // at startup). The stub queues calls into ACM._pendingPatches;
    // code_before.js replaces it with the real implementation and drains
    // the queue.
    window.ACM = window.ACM || {};
    window.ACM._pendingPatches = window.ACM._pendingPatches || [];
    if (!window.ACM.patch || !window.ACM._patchStubInstalled) {
        window.ACM._patchStubInstalled = true;
        window.ACM.patch = function () {
            window.ACM._pendingPatches.push(Array.prototype.slice.call(arguments));
            return true;
        };
    }

    // gdt-modAPI's Checks.checkDate rejects any date part below 1, so
    // GDT.addPlatform would drop every year-0 platform (one "date invalid"
    // alert per platform, 20 platforms missing for the session). The files
    // loaded below execute in download-completion order, so code.js can run
    // its 194 GDT.addPlatform calls before code_before.js; the wrapper is
    // therefore installed here, synchronously, where modAPI is guaranteed to
    // be loaded (ModSupport loads one mod at a time and waits for mod.loaded).
    // Seen live as an intermittent stack of "date invalid: 0/12/2" alerts at
    // startup (TAG dark sweep 2026-09-06). code_before.js calls the installer
    // again as a no-op.
    window.ACM._installDateCheck = function () {
        if (typeof Checks === "undefined" || typeof Checks.checkDate !== "function" || Checks.checkDate._acPrologue) return;
        Checks.checkDate = function (date) {
            if (date && date.split) {
                var v = date.split("/");
                if (v.length === 3) {
                    var y = Number(v[0]), m = Number(v[1]), w = Number(v[2]);
                    // /^\d+$/ on the year: Number("") is 0, so "/1/1" would otherwise pass.
                    if (/^\d+$/.test(v[0]) && y >= 0 && m >= 1 && m <= 12 && w >= 1 && w <= 4) return true;
                }
            }
            if (typeof Checks.error === "function") Checks.error("date invalid: " + date);
            return false;
        };
        Checks.checkDate._acPrologue = true;
    };
    window.ACM._installDateCheck();

    // TAG's mainmenu.js builds TAG's main menu on DOM ready and starts with
    // document.getElementById("splashScreen").addEventListener(...). The game
    // removes #splashScreen when a save loads, so when a save was loaded
    // before TAG's script ran the call threw and the rest of the script never
    // ran: no TAG main menu, the game's own menu shown with TAG's styles.
    // The lookup gets a detached element in that case only (no splash on the
    // page, called directly from mainmenu.js), so the script runs to its end.
    // TAG's other "#splashScreen" lookups go through jQuery, which calls
    // getElementById as well and treats a missing splash as an empty set;
    // those calls get null as before. The caller is the third line of the
    // stack (the error line, this function, then its caller). Installed here
    // because TAG's script can run before the mod's other files.
    (function () {
        if (!document.getElementById || document.getElementById._acSplash) return;
        var orig = document.getElementById, told = false;
        var report = function (tries) {
            if (window.ACM && typeof window.ACM.shareError === "function") {
                window.ACM.shareError({ date: new Date().toISOString(), msg: "TAG main menu without a splash screen", location: "main.js", stack: "company " + !!(window.GameManager && GameManager.company) });
            } else if (tries < 30) setTimeout(function () { report(tries + 1); }, 2000);
        };
        var guarded = function (id) {
            var el = orig.call(document, id);
            if (el || id !== "splashScreen") return el;
            var caller = "";
            try { caller = String(String(new Error().stack || "").split("\n")[2] || ""); } catch (e) {}
            if (!/mainmenu\.js/i.test(caller)) return el;
            if (!told) { told = true; report(0); }
            return document.createElement("div");
        };
        guarded._acSplash = true;
        try { document.getElementById = guarded; } catch (e) {}
    })();

    // A developer machine is marked by acm-dev.json in the user's home folder,
    // a file that is not part of the mod. There the mod sends no statistics,
    // its multiplayer studios count as test studios, and devLog.js writes each
    // session to a log file in the folder named by "log". Read here, before
    // any file loads, so every file sees ACM.dev from the start.
    window.ACM.dev = null;
    try {
        var nodeFs = require("fs");
        var home = String(process.env.USERPROFILE || process.env.HOME || "").replace(/\\/g, "/");
        var marker = home ? home + "/acm-dev.json" : "";
        if (marker && nodeFs.existsSync(marker)) {
            var devCfg = {};
            try { devCfg = JSON.parse(String(nodeFs.readFileSync(marker, "utf8")).replace(/^﻿/, "")) || {}; } catch (eCfg) { devCfg = {}; }
            window.ACM.dev = { marker: marker, log: typeof devCfg.log === "string" && devCfg.log ? devCfg.log : home + "/acm-dev-logs" };
        }
    } catch (eDev) {}

    // Fields that need the mod's own translations (translations.js) are
    // translated at mod.allLoaded: the files run in download order, so a
    // definition can run before translations.js has registered its table,
    // and localize() would then return the English text. ACM.l10n(obj,
    // ["name", "description"]) keeps the English values and replaces them
    // with their translation once every file has run (at once when called
    // later). Vanilla also localizes its own names once at load;
    // liveLanguage.js translates both again when the language is switched.
    window.ACM._l10nQueue = window.ACM._l10nQueue || [];
    window.ACM._l10nApply = function (entry) {
        for (var f in entry.en) {
            if (!entry.en.hasOwnProperty(f)) continue;
            try { entry.obj[f] = String(entry.en[f]).localize(); } catch (e) {}
        }
    };
    window.ACM.l10n = function (obj, fields) {
        if (!obj || !fields) return obj;
        var en = {};
        for (var i = 0; i < fields.length; i++) {
            if (typeof obj[fields[i]] === "string") en[fields[i]] = obj[fields[i]];
        }
        var entry = { obj: obj, en: en };
        window.ACM._l10nQueue.push(entry);
        if (window.ACM._l10nDone) window.ACM._l10nApply(entry);
        return obj;
    };
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        window.ACM._l10nDone = true;
        for (var i = 0; i < window.ACM._l10nQueue.length; i++) window.ACM._l10nApply(window.ACM._l10nQueue[i]);
    });

    // Neutral luck (luck.js replaces the functions when it runs), so a file
    // that reads ACM.luck before luck.js has run gets the unchanged value.
    window.ACM.luck = window.ACM.luck || {
        level: function () { return 3; },
        win: function (p) { return p; },
        bad: function (p) { return p; },
        good: function (p) { return p; },
        cost: function (x) { return x; },
        pay: function (x) { return x; },
        roll: function (r) { return r; },
        shiftWin: function (r) { return r; },
        withRandom: function (c, plan, fn) { return fn(); }
    };

    // ── Call loops through another mod's wrapper ──
    // A mod can keep one wrapper function and, when another wrapper has gone
    // on top of it, point that wrapper at the current top and put it back on
    // top. When the top was one of this mod's wrappers lying above it, the
    // chain leads back to itself and a call recurses until the stack runs
    // out ("Maximum call stack size exceeded" from GameManager.startProject
    // and tagMod.setupListDisplay with Franchises, 2026-11-28; a stack that
    // runs out while a function is being compiled is reported by Chromium
    // 30 as "SyntaxError: Unexpected identifier").
    // ACM.loopGuard(key, label) gives a wrapper its own caller:
    // call(self, orig, top, thisArg, args) calls orig, unless the call is in
    // such a loop: orig is the current top while self is not (calling it
    // enters the loop again), or self is already running for the same first
    // argument. Then it calls the base for the key instead, a function noted
    // before other mods wrapped it (ACM.noteLoopBase), so every wrapper in
    // the loop still runs once and the game's own function once. Without a
    // usable base the call is dropped rather than recursing. The first loop
    // per key and session is reported.
    (function () {
        var A = window.ACM;
        var bases = {}, preferred = {}, falling = {}, reported = {};
        A.noteLoopBase = function (key, fn, prefer) {
            if (typeof fn !== "function" || preferred[key]) return;
            if (prefer || !bases[key]) bases[key] = fn;
            if (prefer) preferred[key] = true;
        };
        A.loopBase = function (key) { return bases[key] || null; };
        var report = function (key, label, how) {
            if (reported[key]) return;
            reported[key] = true;
            var send = function () {
                try {
                    A.shareError({ date: new Date().toISOString(), msg: "Call loop through another mod", location: label,
                        stack: key + ": " + how });
                } catch (e) {}
            };
            if (typeof A.shareError === "function") send(); else setTimeout(send, 3000);
        };
        A.loopGuard = function (key, label) {
            var active = [];
            return function (self, orig, top, thisArg, args) {
                var a0 = args && args.length ? args[0] : undefined;
                var again = active.indexOf(a0) !== -1;
                if (!again && !(orig === top && top !== self)) {
                    active.push(a0);
                    try { return orig.apply(thisArg, args); }
                    finally { active.pop(); }
                }
                var fall = falling[key] || (falling[key] = []);
                var base = bases[key];
                var stuck = !base || base === orig || base === self || fall.indexOf(a0) !== -1;
                report(key, label, (again ? "the wrapper ran again" : "the wrapped function was the top") +
                    (stuck ? ", call dropped (no usable base)" : ", called the base"));
                if (stuck) return undefined;
                fall.push(a0);
                try { return base.apply(thisArg, args); }
                finally { fall.pop(); }
            };
        };
    })();

    var ready = function () { };
    var error = function () { };

    // Single GDT.loadJs call is required: a second call loses mod context
    // and resolves paths against the game root ("missing or invalid!"
    // alert). The load-order race is instead defended by the .patch stub
    // above and by code_before.js assigning the real ACM.patch immediately
    // on load.
    GDT.loadJs(['main/code_before.js', 'main/translations.js', 'main/errorRecovery.js', 'main/devLog.js', 'main/luck.js', 'main/liveLanguage.js', 'main/code.js', 'main/topics.js', 'main/superEvent.js', 'main/music.js', 'main/copyrightNames.js', 'main/events.js', 'main/research.js', 'main/remakes.js', 'main/releaseDescriptions.js', 'main/retireDescriptions.js', 'main/retroCompilations.js', 'main/marketShare.js', 'main/helpGuide.js', 'main/notes.js', 'main/newsArchive.js', 'main/tagTheme.js', 'main/mainMenuBadge.js', 'main/rivalTitles.js', 'main/rivals.js', 'main/multiplayer.js', 'main/mpWindow.js', 'main/mpNewGame.js', 'main/mpLobby.js', 'main/mpDeals.js', 'main/mpMarket.js', 'main/mpRivalry.js', 'main/mpFranchises.js', 'main/partners.js', 'main/yearAwards.js', 'main/gameStats.js', 'main/reviewInsights.js', 'main/reviewRoast.js', 'main/verity.js', 'main/reportReminder.js','main/finance.js', 'main/lateEvents.js', 'main/pressQuestions.js', 'main/greatUnlock.js', 'main/g3Takeover.js', 'main/killerApps.js', 'main/megaHit.js', 'main/selectList.js', 'main/playStats.js','main/pauseButton.js', 'main/rnd.js', 'main/engineQuality.js', 'main/engineDesignData.js', 'main/engineDesign.js', 'main/engineDesignUI.js', 'main/engineDesignFit.js', 'main/platformCaps.js', 'main/consoleBuild.js', 'main/engineLicences.js', 'main/platformSets.js', 'main/platformPicker.js', 'main/code_after.js', 'main/port.js', 'main/nichePlatforms.js', 'main/platformGates.js', 'main/platformSort.js', 'main/uiScale.js', 'main/platformUpgrades.js', 'main/perf.js', 'main/darkMode.js', 'main/vacation.js', 'main/trainAll.js', 'main/officeCat.js', 'main/customConsoles.js', 'main/consoleQa.js', 'main/gameHistorySearch.js', 'main/achievements.js', 'main/modFolders.js', 'main/langCoverage.js', 'main/modCompat.js', 'main/workshopUpload.js', 'main/modMaker.js', 'main/modMakerUI.js', 'main/installCheck.js', 'optimizations/gpu_boost.js'], ready, error);
})();
