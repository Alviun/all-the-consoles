// ******************************************************************************************
// FILE: code_before.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Shared utilities loaded BEFORE all other mod files.
//   Available globally to code.js, code_after.js, darkMode.js, rivals.js, etc.

// ── ACM.patch ────────────────────────────────────────────────────
// Safe monkey-patching utility. Wraps a method on any object with
// an override function that receives the original as its first argument.
//
// Usage:
//   ACM.patch(Platforms, "getPlatformImage", function (original, platform, week) {
//       if (someCondition) return customResult;
//       return original(platform, week);   // fall through to vanilla
//   }, "platformImage");
//
// - 'override' receives (original, ...args). Call original(...args) to invoke vanilla.
// - 'this' inside override is the same as the original call context.
// - 'tag' prevents double-patching (e.g. on newGame/loading resets).
//   The same tag will be silently ignored on subsequent calls.
// - Returns true if the patch was applied, false if skipped (duplicate tag).

// Establish window.ACM before the IIFE. The previous pattern
// (`var ACM = window.ACM || {};` + `window.ACM = ACM` inside the IIFE) relied
// on `var` at the file's top becoming a global, which depends on GDT.loadJs
// not wrapping the loaded file in an additional scope. When that assumption
// fails, `window.ACM` stays unset until line 80 runs, and any later file that
// does `window.ACM = window.ACM || {}` (nichePlatforms.js, code_after.js)
// before code_before.js finishes creates a NEW empty object — wiping out the
// path to .patch. Surfaced after error recovery started reporting the
// previously-silent "Object # has no method 'patch'" thrown by
// nichePlatforms.js:171 at game start.
window.ACM = window.ACM || {};

// Vanilla's office context menu (Develop New Game / Game History / ...) has
// no auto-dismiss: it stays on top of any window opened while it is showing
// until the player clicks the background. Mod windows and sidebar menus call
// this before opening. Mirrors vanilla's own dismissal (resume balances the
// pause taken when the menu opened).
ACM.closeVanillaContextMenu = function () {
    try {
        if (typeof UI !== "undefined" && UI.isMenuOpen && UI.isMenuOpen()) {
            try { GameManager.resume(true); } catch (e1) {}
            UI.closeContextMenu();
        }
    } catch (e) {}
};

// TEMP early-error catcher. errorRecovery.js installs its window.onerror
// wrap one file later — any error that fires during code_before.js's own
// load OR during a parse/eval of a script tag injected before
// errorRecovery installs has no log destination. Capture into a simple
// global array; errorRecovery later flushes these into its own log.
window.ACM._earlyErrors = window.ACM._earlyErrors || [];
(function () {
    var _prev = window.onerror;
    window.onerror = function (msg, file, line, col, err) {
        try {
            window.ACM._earlyErrors.push({
                msg: String(msg || ""),
                file: String(file || ""),
                line: line || 0,
                col: col || 0,
                stack: (err && err.stack) ? String(err.stack) : "",
                at: Date.now()
            });
        } catch (e) {}
        if (typeof _prev === "function") {
            try { return _prev.apply(this, arguments); } catch (e) {}
        }
        return false;
    };
})();

// ACM.patch is assigned without an IIFE so there is no window between
// `window.ACM = ...` and `window.ACM.patch = ...` —
// intermittent (~1/10 loads) "Object # has no method 'patch'" errors only
// make sense if a later script's IIFE runs in
// the gap between those two statements. Moving the closure-stored
// `_patches` onto ACM itself (as `_acPatchRegistry`) removes the IIFE
// entirely. The underscore prefix marks it as internal; nothing outside
// .patch / .resetPatches should read or write it.
window.ACM._acPatchRegistry = window.ACM._acPatchRegistry || {};

window.ACM.patch = function (target, methodName, override, tag) {
    var key = tag || methodName;
    if (window.ACM._acPatchRegistry[key]) return false;

    var original = target[methodName];
    if (typeof original !== "function") {
        // Not registered: a later retry (the method may be defined by a
        // file that has not executed yet) must not be refused as a duplicate.
        console.warn("[ACM.patch] " + methodName + " is not a function");
        return false;
    }
    window.ACM._acPatchRegistry[key] = true;

    target[methodName] = function () {
        var self = this;
        var args = Array.prototype.slice.call(arguments);
        var bound = function () { return original.apply(self, arguments.length ? arguments : args); };
        return override.apply(self, [bound].concat(args));
    };
    return true;
};

// The mod's own centred windows are plain DOM overlays, not simplemodal or
// jQuery UI dialogs, so vanilla's UI.isModalContentOpen() does not see them.
// Callers that must stay inert behind an open mod window (the office
// shortcuts, the error recovery's speed restore) test this instead. Rival
// cards and interactions open as gdDialogs and are covered by the wrapper
// test.
window.ACM.MOD_WINDOW_IDS = ["acGuideWindow", "acNotesWindow", "acNewsWindow", "acIndustryOverlay", "acGameStatsOverlay",
    "acMarketShareWindow", "acMmWindow", "acPortWorkshop", "acPortPickerDialog", "acErrorLogViewer"];
// A half-width button in the main menu holds one line: a longer word gets a
// smaller type instead of a second row, which would push the menu apart.
// Measured on a canvas, since the menu can be hidden when a button is added.
// Again when the language changes: the new word can be longer.
var _menuLabels = null;
ACM.fitMenuLabel = function (b) {
    try {
        if (!_menuLabels) {
            _menuLabels = [];
            if (ACM.liveLanguage && ACM.liveLanguage.onChange) ACM.liveLanguage.onChange(function () { _menuLabels.forEach(function (x) { ACM.fitMenuLabel(x); }); });
        }
        if (_menuLabels.indexOf(b) < 0) _menuLabels.push(b);
        b.style.fontSize = "";
        var word = "";
        for (var t = b.firstChild; t; t = t.nextSibling) if (t.nodeType === 3) word += t.nodeValue;
        var cs = window.getComputedStyle(b), size = parseFloat(cs.fontSize) || 24, g = document.createElement("canvas").getContext("2d"), room = 196, wide;
        g.font = cs.fontWeight + " " + size + "px " + cs.fontFamily;
        wide = g.measureText(word.trim()).width;
        b.style.whiteSpace = "nowrap";
        if (wide <= room) return;
        b.style.fontSize = Math.max(12, Math.floor(size * room / wide)) + "px";
        // By the baseline the smaller word would sit lower than its neighbour.
        [b, b.previousElementSibling].forEach(function (x) { if (x) x.style.verticalAlign = "top"; });
    } catch (e) {}
};

// The game's own round close button on a window the mod builds itself; TAG
// swaps the template for its red one. close is what the window's own Close
// button does, sound included.
window.ACM.addCloseX = function (win, close) {
    try {
        var x = $(UI.closeButtonTemplate).addClass("acWindowX");
        x.on("click", close);
        win.appendChild(x[0]);
    } catch (e) {}
};
window.ACM.isModWindowOpen = function () {
    try {
        var ids = window.ACM.MOD_WINDOW_IDS;
        for (var i = 0; i < ids.length; i++) {
            var el = document.getElementById(ids[i]);
            if (el && (el.offsetWidth || el.offsetHeight)) return true;
        }
        if (typeof $ !== "undefined" && $(".gdDialog-wrapper:visible").length) return true;
    } catch (e) {}
    return false;
};

// Drain queued patches that arrived before this file loaded. main.js
// installs a queueing stub before GDT.loadJs runs; any file that beat
// code_before.js to module-load called the stub and pushed its args
// onto _pendingPatches. Apply them now with the real implementation.
// Mark the stub as replaced so future patch calls go to the real fn.
window.ACM._patchStubInstalled = false;
if (window.ACM._pendingPatches && window.ACM._pendingPatches.length) {
    var _pending = window.ACM._pendingPatches;
    window.ACM._pendingPatches = [];
    for (var _pi = 0; _pi < _pending.length; _pi++) {
        try {
            window.ACM.patch.apply(null, _pending[_pi]);
        } catch (_pErr) {
            // Defensive: a bad pending patch shouldn't abort the drain
            // (would leave later patches stranded). Continue past errors.
        }
    }
}

// Reset patch tracking (call on newGame/loading if patches need re-applying)
window.ACM.resetPatches = function (prefix) {
    if (!prefix) { window.ACM._acPatchRegistry = {}; return; }
    var reg = window.ACM._acPatchRegistry;
    for (var key in reg) {
        if (key.indexOf(prefix) === 0) delete reg[key];
    }
};

// ── Platform Set vanilla-IDs placeholder ─────────────────────
// Initialised here so code that runs before code_after.js can reference
// the array safely. The authoritative list is populated inside code_after.js
// from the vanillaOverrides map (whose keys are the 28 vanilla platform IDs
// by construction) — the early Platforms.allPlatforms walk that used to live
// here was timing-fragile and is no longer the source of truth.
window.ACM._vanillaPlatformIds = window.ACM._vanillaPlatformIds || [];

// ── Numbers in the player's language ─────────────────────────
// ACM.dec: a number text with the language's own decimal separator. Languages
// without the "decimal separator" key keep the point. ACM.revenueText: "12.3M
// cr." in the mod's event texts, with the language's own words for thousand
// and million where the events themselves are translated.
window.ACM = window.ACM || {};
window.ACM.dec = function (v) {
    try { return String(v).replace(".", ".".localize("decimal separator")); } catch (e) { return String(v); }
};
window.ACM.revenueText = function (n) {
    var own = false;
    try { own = ".".localize("decimal separator") !== "."; } catch (e) {}
    var unit = function (t) { return own ? t.localize() : t; };
    var cr = " " + (own ? "cr.".localize("amount") : "cr.");
    if (n >= 1e6) return unit("{0}M").replace("{0}", ACM.dec((n / 1e6).toFixed(1))) + cr;
    if (n >= 1e3) return unit("{0}K").replace("{0}", String(Math.round(n / 1e3))) + cr;
    return n + cr;
};

// ── ACM.getAverageGameScore ──────────────────────────────────
// Returns the true average score from a game's reviews, including
// the 11/10 "perfect" reviewer bump that pushes the average above
// 10 (max 10.25 when one of four reviewers gave 11).
//
// Vanilla's `game.score` is clamped to 1-10 at codeNw.js:492,
// losing the 10.25 detail. Use this helper anywhere the
// distinction matters (e.g. platform seller boost tier).
//
// Falls back to game.score for games loaded from old saves that
// may have an empty reviews array.
window.ACM.getAverageGameScore = function (game) {
    if (!game) return 0;
    if (game.reviews && game.reviews.length) {
        var sum = 0;
        for (var i = 0; i < game.reviews.length; i++) {
            sum += game.reviews[i].score;
        }
        return sum / game.reviews.length;
    }
    return game.score || 0;
};

// ── ACM.topicInResearch ──────────────────────────────────────
// True when someone is researching the topic with this id right now.
// The game's own list of topics to research leaves those out
// (General.getTopicsAvailableForResearch), and when the research
// finishes the game adds the topic to company.topics again. A topic
// handed to the studio while it is being researched is therefore paid
// for in research it no longer needs, and listed twice.
window.ACM.topicInResearch = function (id) {
    try {
        var q = (typeof GameManager !== "undefined" && GameManager.currentResearches) || [];
        for (var i = 0; i < q.length; i++) {
            if (q[i] && q[i].topicId != null && q[i].topicId === id) return true;
        }
    } catch (e) {}
    return false;
};

// ── Prologue (year 0) ────────────────────────────────────────
// The game starts on 0/1/1 = 1 July 1980, one displayed year before
// vanilla's 1/1/1 = 1 January 1982. Vanilla's week counter still starts
// at 0 (the weekly loop skips sales, costs and events while week <= 0),
// so the calendar is shifted instead of the counter: getWeekFromDateString
// returns raw weeks that include the prologue, and getDate/getCurrentDate
// subtract it again. Every date string keeps its meaning, every vanilla
// story, office gate and the year-30 finish land on the same calendar day
// as before, and the HUD shows Y0 during the prologue.
//
// Year-0 dates are never scaled by the game length: raw = unscaled + 48.
// Year 0 is therefore exactly 48 weeks at every game length and "0/1/1"
// is always raw week 0, so vanilla's exact-match release loop adds the
// platforms that are on the market at start the way it added "1/1/1"
// platforms before. Dates from 1/1/1 on scale as before, then get +48.
//
// The shift lives in company.flags.acPrologue (48 for companies created
// from this version on). Older saves have no flag and keep playing with
// offset 0; their year-0 platforms resolve to negative weeks, which reads
// as "released before the save started", the state they were already in.
(function () {
    var PROLOGUE_WEEKS = 48;
    var pending = false;   // true while vanilla's _setupNewGame runs (week 0 is processed inside it)

    ACM.PROLOGUE_WEEKS = PROLOGUE_WEEKS;

    // Raw weeks of prologue for a company (default: the active one).
    ACM.getPrologueWeeks = function (company) {
        if (pending) return PROLOGUE_WEEKS;
        var c = company;
        if (!c) {
            if (typeof GameManager === "undefined") return 0;
            c = GameManager.company;
        }
        if (!c || !c.flags) return 0;
        var p = c.flags.acPrologue;
        return (typeof p === "number" && p > 0) ? p : 0;
    };

    // Vanilla's getDate arithmetic, extended to negative weeks (JS "%" keeps
    // the sign, which made vanilla's version return negative months there).
    // Identical to vanilla for weeks >= 0.
    ACM.dateFromWeek = function (w) {
        var wk = Math.floor(w);
        var year = Math.floor(wk / 48) + 1;
        var rem = wk - (year - 1) * 48;
        return { year: year, month: Math.floor(rem / 4) + 1, week: (rem % 4) + 1 };
    };

    // gdt-modAPI rejects any date part below 1 in GDT.addPlatform, which
    // would drop every year-0 platform. The wrapper (year >= 0, month 1-12,
    // week 1-4) is installed in main.js before any file of this mod loads,
    // because code.js can execute before this file (download-completion
    // order); the call here is a no-op when it is already in place.
    if (typeof ACM._installDateCheck === "function") ACM._installDateCheck();

    // General.getWeekFromDateString cache + prologue offset. The innermost
    // hot function of every weekly and market computation (getPublishDate/
    // getRetireDate for all platforms every week, every getPlatformsOnMarket
    // and getMarketSizeForWeek call, marketKeyPoints): a split, three
    // multiplications and a Math.round per call. The UNSCALED week is
    // cached per date string; the game-length modifier and the prologue
    // offset are applied at return time, so a save with another game
    // length or without the prologue can never read a stale value. The
    // bypass flag (second argument) and the throw when GameManager.flags
    // is missing (main menu) behave as before for dates from 1/1/1 on.
    if (typeof General !== "undefined" && typeof General.getWeekFromDateString === "function" && !General._acWeekCacheInstalled) {
        General._acWeekCacheInstalled = true;
        var cache = {};
        General.getWeekFromDateString = function (a, b) {
            var c = cache[a];
            if (c === undefined) {
                var parts = a.split("/");
                c = (3 != parts.length) ? 0 : 48 * (parts[0] - 1) + 4 * (parts[1] - 1) + (parts[2] - 1);
                cache[a] = c;
            }
            var p = ACM.getPrologueWeeks();
            if (c < 0) return c + p;
            if (!b) {
                var l = GameManager.flags.gameLengthModifier;
                if (l && 1 != l) c = Math.round(c * l);
            }
            return c + p;
        };
    }

    // Instance date methods subtract the prologue. The static Company.getDate
    // (newsletter widget) keeps vanilla's raw arithmetic; the save list is
    // handled separately below because its rows are built on a throwaway
    // Company that carries no flags.
    if (typeof Company !== "undefined" && Company.prototype) {
        var origGetDate = Company.prototype.getDate;
        if (typeof origGetDate === "function" && !origGetDate._acPrologue) {
            Company.prototype.getDate = function (w) {
                var p = ACM.getPrologueWeeks(this);
                return p ? ACM.dateFromWeek(w - p) : origGetDate.call(this, w);
            };
            Company.prototype.getDate._acPrologue = true;
        }
        var origGetCurrentDate = Company.prototype.getCurrentDate;
        if (typeof origGetCurrentDate === "function" && !origGetCurrentDate._acPrologue) {
            Company.prototype.getCurrentDate = function () {
                var p = ACM.getPrologueWeeks(this);
                return p ? ACM.dateFromWeek(this.currentWeek - p) : origGetCurrentDate.call(this);
            };
            Company.prototype.getCurrentDate._acPrologue = true;
        }
    }

    // New game: vanilla creates the company and runs week 0 (the platform
    // release loop) inside _setupNewGame, before the name form and before
    // the game length is read. The pending flag makes the offset active for
    // that loop; the company flag is stamped as soon as the company exists.
    if (typeof GameManager !== "undefined" && typeof GameManager._setupNewGame === "function" && !GameManager._setupNewGame._acPrologue) {
        var origSetup = GameManager._setupNewGame;
        GameManager._setupNewGame = function () {
            pending = true;
            // Only the company vanilla creates in this call is stamped: if the
            // original throws before assigning GameManager.company, the previous
            // session's (non-prologue) company must not get the offset.
            var before = GameManager.company;
            try {
                return origSetup.apply(this, arguments);
            } finally {
                pending = false;
                try {
                    var co = GameManager.company;
                    if (co && co !== before) {
                        if (!co.flags) co.flags = {};
                        co.flags.acPrologue = PROLOGUE_WEEKS;
                    }
                } catch (e) {}
            }
        };
        GameManager._setupNewGame._acPrologue = true;
    }

    // Custom consoles: vanilla stamps published as getDate(currentWeek / modifier)
    // so the string scales back to currentWeek. With the prologue the raw week is
    // scaled week + 48 and the patched getDate subtracts 48 AFTER the division,
    // so the date landed 48 * (1 - 1/modifier) unscaled weeks early (8 raw weeks
    // at 35 years, 24 at 45; exact only at 30). The new platform is re-stamped
    // from the unscaled week (W - 48) / modifier, which scales back to W.
    if (typeof GameManager !== "undefined" && typeof GameManager.finishCustomConsole === "function" && !GameManager.finishCustomConsole._acPrologue) {
        var origFinishConsole = GameManager.finishCustomConsole;
        GameManager.finishCustomConsole = function () {
            var co = GameManager.company;
            var countBefore = (co && co.licencedPlatforms) ? co.licencedPlatforms.length : -1;
            var result = origFinishConsole.apply(this, arguments);
            try {
                var p = ACM.getPrologueWeeks(co);
                if (p && co && co.licencedPlatforms && countBefore >= 0) {
                    var mod = (GameManager.flags && GameManager.flags.gameLengthModifier) || 1;
                    // Year 0 is never scaled (see getWeekFromDateString above), so a
                    // week inside the prologue maps back without the division.
                    var rel = Math.floor(co.currentWeek) - p;
                    var unscaled = rel < 0 ? rel : Math.round(rel / mod);
                    for (var i = countBefore; i < co.licencedPlatforms.length; i++) {
                        var pl = co.licencedPlatforms[i];
                        if (!pl || !pl.isCustom) continue;
                        var d = ACM.dateFromWeek(unscaled);
                        pl.published = d.year + "/" + d.month + "/" + d.week;
                    }
                }
            } catch (e) {}
            return result;
        };
        GameManager.finishCustomConsole._acPrologue = true;
        // Wrapped while this file runs, before any other mod: the loop base
        // for finishCustomConsole (ACM.loopGuard in main.js).
        if (ACM.noteLoopBase) ACM.noteLoopBase("GameManager.finishCustomConsole", GameManager.finishCustomConsole, true);
    }

    // Save list. The slot header vanilla writes holds name/cash/fans/
    // currentWeek/mods/date/pirateMode and its parser drops anything else,
    // so the prologue is added to the header JSON on write and carried
    // through the parser; the row builder then lends the value to its
    // throwaway Company while the row is rendered.
    if (typeof DataStore !== "undefined" && typeof DataStore.setValue === "function" && !DataStore.setValue._acPrologue) {
        var origSetValue = DataStore.setValue;
        DataStore.setValue = function (key, value) {
            try {
                if (typeof value === "string" && value.charAt(0) === "{" &&
                        value.indexOf('"currentWeek"') !== -1 && value.indexOf('"mods"') !== -1) {
                    var p = ACM.getPrologueWeeks();
                    if (p) {
                        var h = JSON.parse(value);
                        if (h && typeof h.currentWeek !== "undefined" && typeof h.acPrologue === "undefined") {
                            h.acPrologue = p;
                            arguments[1] = JSON.stringify(h);
                        }
                    }
                }
            } catch (e) {}
            return origSetValue.apply(this, arguments);
        };
        DataStore.setValue._acPrologue = true;
    }
    if (typeof SaveGameData !== "undefined" && typeof SaveGameData.parseFromHeaderData === "function" && !SaveGameData.parseFromHeaderData._acPrologue) {
        var origParse = SaveGameData.parseFromHeaderData;
        SaveGameData.parseFromHeaderData = function (slot, header) {
            var r = origParse.apply(this, arguments);
            try {
                var h = header;
                if (typeof h === "string") h = JSON.parse(h);
                if (r && h && typeof h.acPrologue === "number") r.acPrologue = h.acPrologue;
            } catch (e) {}
            return r;
        };
        SaveGameData.parseFromHeaderData._acPrologue = true;
    }
    if (typeof UI !== "undefined" && typeof UI._getElementForSaveGame === "function" && !UI._getElementForSaveGame._acPrologue) {
        var origRow = UI._getElementForSaveGame;
        UI._getElementForSaveGame = function (a, b) {
            var lent = false, prev;
            if (a && typeof a.acPrologue === "number" && b && b.flags) {
                lent = true;
                prev = b.flags.acPrologue;
                b.flags.acPrologue = a.acPrologue;
            }
            try {
                return origRow.apply(this, arguments);
            } finally {
                if (lent) {
                    if (prev === undefined) delete b.flags.acPrologue;
                    else b.flags.acPrologue = prev;
                }
            }
        };
        UI._getElementForSaveGame._acPrologue = true;
    }

    // TAG keeps its own date <-> week integers (statistics, HUD change
    // detection) with vanilla's raw arithmetic, and Info & Stats derives the
    // chart window from the raw currentWeek. Its integers become raw weeks
    // so stored display dates and raw weeks agree; TAG stores dates as
    // objects, so nothing already recorded needs converting.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof tagMod === "undefined" || !tagMod || tagMod._acPrologueDates) return;
            if (typeof tagMod.dateToInt !== "function" || typeof tagMod.intToDate !== "function") return;
            tagMod._acPrologueDates = true;
            tagMod.dateToInt = function (e) {
                return 48 * (e.year - 1) + 4 * (e.month - 1) + (e.week - 1) + ACM.getPrologueWeeks();
            };
            tagMod.intToDate = function (e) {
                return ACM.dateFromWeek(e - ACM.getPrologueWeeks());
            };
        } catch (e) {}
    });
})();

// ── Canonical theme markers ─────────────────────────────────
// Both TAG body markers are guaranteed from mod.allLoaded on (typeof
// tagMod is reliable at that point, same reasoning as mainMenuBadge).
// Individual features also set these defensively, but they only run
// in-game or from the mods dialog; without this, TAG-scoped CSS missed
// UI opened straight from a fresh boot (the new game screen).
// acTagMod is the house-style selector; tag-mod-active is a legacy
// alias kept for older rules.
GDT.on(GDT.eventKeys.mod.allLoaded, function () {
    try {
        if (typeof tagMod !== "undefined" && tagMod && document.body) {
            document.body.classList.add("acTagMod");
            document.body.classList.add("tag-mod-active");
        }
    } catch (e) {}
});

// ── Packed save data (2026-10-20) ───────────────────────────
// The game keeps its saves in localStorage, which holds 5 242 880
// characters in its runtime, and every slot also keeps a full copy from
// each office move. In a late save (the lag test's, year 38) the mod's own
// data was about 60 % of the 333 000 characters: the rivals' history
// 154 500, the News Archive 35 800. The mod's own parts are written packed
// and unpacked on load, character for character the same:
//   - the rivals' block (rivals.js, allconsoles2026_rivals_z);
//   - the company flags in PACK_FLAGS, as one block in flags.acPack;
//   - each game's acWhy (reviewInsights.js), as one block in
//     flags.acPackGames keyed by game id.
// The game itself never reads these fields, so a save still loads without
// the mod, and the data comes back when the mod is installed again. Packing
// happens when the save is turned into text (JSON.stringify calls toJSON on
// the live flags, which vanilla's Company.save and Game.save pass by
// reference), so the live objects never change and handlers that run later
// in the save still count. Each block is checked by unpacking it before it
// is used; one that does not come back the same is written as before.
// Unpacking happens inside Company.load, before anything reads the flags.
// A block that cannot be read is kept as it is (acPackUnreadable,
// acPackGamesUnreadable), so a later save never writes over it.
//
// The compressor is LZW with a growing code width (the scheme of
// lz-string's compressToUTF16): 15 bits per character, characters
// 32..32799, so no control characters and no surrogates, safe in JSON,
// localStorage and the Steam Cloud's UTF-8 files. Measured in the game's
// node-webkit: the rivals' block in 20 ms (3 ms to unpack), seven times
// smaller; the News Archive four times.
(function () {
    "use strict";
    var BITS = 15, OFFSET = 32;
    function compress(input) {
        if (input === null || input === undefined || input === "") return "";
        var dict = Object.create(null), toCreate = Object.create(null), w = "", enlargeIn = 2, dictSize = 3, numBits = 2;
        var val = 0, pos = 0, out = [], i, c, wc;
        var put = function (value, nbits) {
            for (var k = 0; k < nbits; k++) {
                val = (val << 1) | (value & 1);
                if (pos === BITS - 1) { pos = 0; out.push(String.fromCharCode(val + OFFSET)); val = 0; } else pos++;
                value >>= 1;
            }
        };
        var emit = function (word) {
            if (word in toCreate) {
                var code = word.charCodeAt(0);
                if (code < 256) { put(0, numBits); put(code, 8); } else { put(1, numBits); put(code, 16); }
                enlargeIn--;
                if (enlargeIn === 0) { enlargeIn = 1 << numBits; numBits++; }
                delete toCreate[word];
            } else {
                put(dict[word], numBits);
            }
            enlargeIn--;
            if (enlargeIn === 0) { enlargeIn = 1 << numBits; numBits++; }
        };
        for (i = 0; i < input.length; i++) {
            c = input.charAt(i);
            if (!(c in dict)) { dict[c] = dictSize++; toCreate[c] = true; }
            wc = w + c;
            if (wc in dict) { w = wc; continue; }
            emit(w);
            dict[wc] = dictSize++;
            w = c;
        }
        if (w !== "") emit(w);
        put(2, numBits);
        for (;;) {
            val = val << 1;
            if (pos === BITS - 1) { out.push(String.fromCharCode(val + OFFSET)); break; } else pos++;
        }
        return out.join("") + " ";
    }
    function decompress(input) {
        if (typeof input !== "string" || input === "") return null;
        var reset = 1 << (BITS - 1), length = input.length;
        var dataVal = input.charCodeAt(0) - OFFSET, dataPos = reset, dataIndex = 1;
        var read = function (n) {
            var bits = 0, power = 1, max = Math.pow(2, n), resb;
            while (power !== max) {
                resb = dataVal & dataPos;
                dataPos >>= 1;
                if (dataPos === 0) { dataPos = reset; dataVal = input.charCodeAt(dataIndex++) - OFFSET; }
                bits |= (resb > 0 ? 1 : 0) * power;
                power <<= 1;
            }
            return bits;
        };
        var dict = [0, 1, 2], enlargeIn = 4, dictSize = 4, numBits = 3, entry, w, c, code, result = [];
        var first = read(2);
        if (first === 0) c = String.fromCharCode(read(8));
        else if (first === 1) c = String.fromCharCode(read(16));
        else return "";
        dict[3] = c; w = c; result.push(c);
        for (;;) {
            if (dataIndex > length) return null;
            code = read(numBits);
            if (code === 0) { dict[dictSize++] = String.fromCharCode(read(8)); code = dictSize - 1; enlargeIn--; }
            else if (code === 1) { dict[dictSize++] = String.fromCharCode(read(16)); code = dictSize - 1; enlargeIn--; }
            else if (code === 2) return result.join("");
            if (enlargeIn === 0) { enlargeIn = Math.pow(2, numBits); numBits++; }
            if (code > 2 && code < dictSize && dict[code] !== undefined) entry = dict[code];
            else if (code === dictSize) entry = w + w.charAt(0);
            else return null;
            result.push(entry);
            dict[dictSize++] = w + entry.charAt(0);
            enlargeIn--;
            w = entry;
            if (enlargeIn === 0) { enlargeIn = Math.pow(2, numBits); numBits++; }
        }
    }
    // Both fallbacks below are silent for the player (the block is written
    // unpacked, or kept aside unread), so each kind is shared once per session
    // for the statistics. Only sizes and the block's name go out, never the
    // content, which holds titles and notes.
    var _packReported = {};
    function reportPack(key, msg, detail) {
        if (_packReported[key]) return;
        _packReported[key] = true;
        setTimeout(function () {
            try {
                if (window.ACM && ACM.shareError) ACM.shareError({ date: new Date().toISOString(), msg: msg, location: "code_before.js", stack: detail });
                if (window.ACM && ACM.logDebug) ACM.logDebug(msg, detail);
            } catch (e) {}
        }, 0);
    }
    function describeBlock(v) { return typeof v === "string" ? v.length + " chars" : typeof v; }
    function reportPackUnreadable(name, v) {
        reportPack("unreadable " + name, "Packed save block unreadable", name + ", " + describeBlock(v));
    }

    // Packed text, or null when the round trip does not give the text back.
    function packText(text) {
        if (typeof text !== "string" || text === "") return null;
        try {
            var z = compress(text);
            if (decompress(z) === text) return z;
            reportPack("check", "Save pack check failed", "round trip differs, " + text.length + " chars");
            return null;
        } catch (e) {
            reportPack("check", "Save pack check failed", "threw " + (e && e.message ? e.message : e) + ", " + text.length + " chars");
            return null;
        }
    }
    function unpackText(z) {
        try { var t = decompress(z); return typeof t === "string" ? t : null; } catch (e) { return null; }
    }
    function unpackJSON(z) {
        var t = unpackText(z);
        if (t === null) return undefined;
        try { return JSON.parse(t); } catch (e) { return undefined; }
    }

    // The mod's own company flags with data that grows. None is read by the
    // game or while Company.load runs (acPrologue, which is, stays plain).
    var PACK_FLAGS = {
        acNewsArchive: 1, platformSellerContributors: 1, acFanHistory: 1, _acPlatformNotisSeen: 1, acRetro: 1,
        acPartners: 1, acNotes: 1, acMpH2H: 1, acMpLicReq: 1, acMpLicAns: 1, acMpDealsOut: 1, acMpDealsIn: 1,
        acMpSpyBooked: 1, acAcquisitions: 1, acReportTips: 1, acAwardWins: 1, acAwardSnap: 1, acMpAwardWins: 1,
        acStarSeen: 1, acGenreLeadYears: 1, acGenreChased: 1
    };
    var GAME_KEY = "acWhy";
    var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
    function gamesOf(co) {
        var out = [];
        var add = function (list) { if (list && list.length) for (var i = 0; i < list.length; i++) if (list[i]) out.push(list[i]); };
        add(co.gameLog);
        add(co.trashedGames);
        if (co.currentGame) out.push(co.currentGame);
        return out;
    }
    function setToJSON(o, fn) {
        try { Object.defineProperty(o, "toJSON", { value: fn, enumerable: false, configurable: true, writable: true }); return true; } catch (e) { return false; }
    }
    function dropToJSON(o) { try { if (o && own(o, "toJSON")) delete o.toJSON; } catch (e) {} }

    // saves.saving: install toJSON on the company's flags and on the flags of
    // games that carry acWhy; removed again once the save has been written.
    function prepareSave(co) {
        if (!co || !co.flags) return;
        var flags = co.flags, games = gamesOf(co), marked = [], whyMap = {}, anyWhy = false, gamesBlob = null, i, g;
        for (i = 0; i < games.length; i++) {
            g = games[i];
            if (g.flags && g.id && own(g.flags, GAME_KEY) && g.flags[GAME_KEY] !== undefined) { whyMap[g.id] = g.flags[GAME_KEY]; anyWhy = true; }
        }
        if (anyWhy) gamesBlob = packText(JSON.stringify(whyMap));
        if (gamesBlob) {
            var stripGame = function () {
                var out = {};
                for (var k in this) if (own(this, k) && k !== GAME_KEY) out[k] = this[k];
                return out;
            };
            for (i = 0; i < games.length; i++) {
                g = games[i];
                if (g.flags && g.id && own(whyMap, g.id) && setToJSON(g.flags, stripGame)) marked.push(g.flags);
            }
        }
        setToJSON(flags, function () {
            var out = {}, sub = {}, any = false, k;
            for (k in this) {
                if (!own(this, k)) continue;
                if (own(PACK_FLAGS, k) && this[k] !== undefined) { sub[k] = this[k]; any = true; }
                else out[k] = this[k];
            }
            if (any) {
                var z = null;
                try { z = packText(JSON.stringify(sub)); } catch (e) { z = null; }
                if (z) out.acPack = z;
                else for (k in sub) out[k] = sub[k];
            }
            if (gamesBlob) out.acPackGames = gamesBlob;
            return out;
        });
        marked.push(flags);
        // JSON.stringify runs right after the event, in the same call.
        setTimeout(function () { for (var j = 0; j < marked.length; j++) dropToJSON(marked[j]); }, 0);
    }

    // Company.load: the packed blocks go back into the flags and the games.
    function unpackCompany(co) {
        var f = co && co.flags, k;
        if (!f) return;
        if (own(f, "acPack")) {
            var o = typeof f.acPack === "string" ? unpackJSON(f.acPack) : undefined;
            if (o && typeof o === "object") {
                for (k in o) if (own(o, k) && !own(f, k)) f[k] = o[k];
            } else {
                f.acPackUnreadable = f.acPack;
                reportPackUnreadable("acPack", f.acPack);
            }
            delete f.acPack;
        }
        if (own(f, "acPackGames")) {
            var map = typeof f.acPackGames === "string" ? unpackJSON(f.acPackGames) : undefined;
            if (map && typeof map === "object") {
                var games = gamesOf(co);
                for (var i = 0; i < games.length; i++) {
                    var g = games[i];
                    if (g && g.flags && g.id && own(map, g.id) && !own(g.flags, GAME_KEY)) g.flags[GAME_KEY] = map[g.id];
                }
            } else {
                f.acPackGamesUnreadable = f.acPackGames;
                reportPackUnreadable("acPackGames", f.acPackGames);
            }
            delete f.acPackGames;
        }
    }

    // TAG keeps its Info & Stats sales history in the save: modAPI stores
    // GDT.getDataStore("TAGMod").data under modData.TAGMod, and TAG adds one
    // entry per game on sale every week and five every month, never pruned.
    // After a few decades it is one of the largest parts of a save (about 116
    // characters per game and week), and it is copied into every office-move
    // copy as well. It is packed at save time in blocks of one year each (in
    // TAG's own order, so the list comes back exactly); a block that has not
    // changed since the last save reuses its packed text, so only the current
    // year is packed again. saves.loading puts the list back before TAG reads
    // it: modAPI hands the same object to TAG in its own saves.loading
    // handler, and the object is changed in place. Loaded without the mod,
    // TAG finds no history and starts a new one, while the packed field stays
    // in the object; with the mod back, both are joined.
    var TAG_STORE = "TAGMod", TAG_FIELD = "revenue", TAG_PACKED = "acPackRevenue";
    var TAG_MIN_ENTRIES = 50, TAG_MAX_BLOCKS = 200;
    var tagBlockCache = [];
    function tagYear(e) { return e && e.date ? e.date.year : undefined; }
    function tagEntryKey(e) {
        var d = (e && e.date) || {};
        return d.year + "/" + d.month + "/" + d.week + "|" + (e && e.type) + "|" + (e && e.id);
    }
    function unpackTagHistory(obj) {
        if (!obj || typeof obj !== "object" || !own(obj, TAG_PACKED)) return;
        var blocks = obj[TAG_PACKED], old = [], ok = true, prime = [], i, j;
        if (typeof blocks === "string") blocks = [blocks];
        if (!Array.isArray(blocks)) ok = false;
        for (i = 0; ok && i < blocks.length; i++) {
            var text = typeof blocks[i] === "string" ? unpackText(blocks[i]) : null, part;
            try { part = text === null ? undefined : JSON.parse(text); } catch (e) { part = undefined; }
            if (Array.isArray(part)) {
                for (j = 0; j < part.length; j++) old.push(part[j]);
                // The block's text is what the next save writes for the same
                // year, so an unchanged year is not packed again.
                prime.push({ json: text, z: blocks[i] });
            } else ok = false;
        }
        if (!ok) {
            obj[TAG_PACKED + "Unreadable"] = obj[TAG_PACKED];
            reportPackUnreadable(TAG_PACKED, typeof obj[TAG_PACKED] === "string" ? obj[TAG_PACKED] : "list of " + (blocks && blocks.length));
            delete obj[TAG_PACKED];
            return;
        }
        var cur = obj[TAG_FIELD];
        if (Array.isArray(cur) && cur.length) {
            // Entries TAG wrote while the mod was off come after the packed
            // ones; one for the same date, kind and game replaces the older
            // entry, as TAG itself does.
            var later = {}, merged = [];
            for (i = 0; i < cur.length; i++) later[tagEntryKey(cur[i])] = true;
            for (i = 0; i < old.length; i++) if (!own(later, tagEntryKey(old[i]))) merged.push(old[i]);
            for (i = 0; i < cur.length; i++) merged.push(cur[i]);
            old = merged;
            prime = [];
        }
        obj[TAG_FIELD] = old;
        delete obj[TAG_PACKED];
        tagBlockCache = prime;
    }
    // Installs a toJSON on TAG's data object that writes the packed blocks in
    // place of the list. Returns the object when it was marked.
    function packTagHistory(obj) {
        if (!obj || typeof obj !== "object") return null;
        if (own(obj, TAG_PACKED)) unpackTagHistory(obj);
        var list = obj[TAG_FIELD];
        if (!Array.isArray(list) || list.length < TAG_MIN_ENTRIES) return null;
        var runs = [], start = 0, i;
        for (i = 1; i <= list.length; i++) {
            if (i < list.length && tagYear(list[i]) === tagYear(list[start])) continue;
            runs.push([start, i]);
            start = i;
        }
        if (runs.length > TAG_MAX_BLOCKS) runs = [[0, list.length]];
        var blocks = [];
        for (i = 0; i < runs.length; i++) {
            var json = JSON.stringify(list.slice(runs[i][0], runs[i][1])), c = tagBlockCache[i];
            var z = c && c.json === json ? c.z : packText(json);
            if (!z) { tagBlockCache = []; return null; }
            tagBlockCache[i] = { json: json, z: z };
            blocks.push(z);
        }
        tagBlockCache.length = blocks.length;
        var field = TAG_FIELD;
        if (!setToJSON(obj, function () {
            var out = {};
            for (var k in this) if (own(this, k) && k !== field) out[k] = this[k];
            out[TAG_PACKED] = blocks;
            return out;
        })) return null;
        return obj;
    }
    function tagDataOf(data) {
        var md = data && data.modData;
        if (md && own(md, TAG_STORE)) return md[TAG_STORE];
        return null;
    }

    function installLoad() {
        if (typeof Company === "undefined" || typeof Company.load !== "function" || Company.load._acPack) return;
        var orig = Company.load;
        var w = function () {
            var co = orig.apply(this, arguments);
            try { unpackCompany(co); } catch (e) {}
            return co;
        };
        w._acPack = true;
        Company.load = w;
    }
    installLoad();
    GDT.on(GDT.eventKeys.mod.allLoaded, installLoad);
    GDT.on(GDT.eventKeys.saves.saving, function (e) {
        try { prepareSave((e && e.company) || (typeof GameManager !== "undefined" && GameManager.company)); } catch (err) {}
        try {
            var tag = packTagHistory(tagDataOf(e && e.data));
            if (tag) setTimeout(function () { dropToJSON(tag); }, 0);
        } catch (err) {}
    });
    GDT.on(GDT.eventKeys.saves.loading, function (e) {
        tagBlockCache = [];
        try { unpackTagHistory(tagDataOf(e && e.data)); } catch (err) {}
    });
    GDT.on(GDT.eventKeys.saves.newGame, function () { tagBlockCache = []; });

    window.ACM = window.ACM || {};
    ACM.lz = { compress: compress, decompress: decompress };
    ACM.packText = packText;
    ACM.unpackText = unpackText;
    ACM.unpackJSON = unpackJSON;
    ACM.reportPackUnreadable = reportPackUnreadable;
    ACM.savePack = { PACK_FLAGS: PACK_FLAGS, prepareSave: prepareSave, unpackCompany: unpackCompany, packTagHistory: packTagHistory, unpackTagHistory: unpackTagHistory, TAG_PACKED: TAG_PACKED };
})();

// ── Genre key for the statistics and multiplayer ──
// The genre's id, also for a genre object from another mod that carries no
// id or a translated one: a Hungarian "Szimuláció" reached the statistics
// next to "Simulation" (2026-10-20). Matched against the game's own genres by
// id or by the displayed name; other mods' genres pass with their own id.
(function () {
    window.ACM = window.ACM || {};
    ACM.genreKey = function (gn) {
        if (!gn) return "";
        if (typeof gn === "string") return gn;
        var all = [];
        try { all = GameGenre.getAll(); } catch (e) {}
        for (var i = 0; i < all.length; i++) {
            var v = all[i];
            if (v && (v.id === gn.id || (gn.name && v.name === gn.name) || (gn.id && v.name === gn.id))) return v.id;
        }
        return gn.id || gn.name || "";
    };
})();
