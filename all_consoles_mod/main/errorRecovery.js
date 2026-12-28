// ******************************************************************************************
// FILE: errorRecovery.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// Recovers GDT from the "small error pauses the game and it cannot be played again" state.
// Root cause: an exception between GameManager.pause() and the matching resume() leaves
// systemPause and _timeModifier=0 stuck (CustomAlert itself is non-blocking).
// playerPause is the player's own pause (pauseButton.js) and is left alone.
//
// Wrapped functions:
//   window.onerror     — force-restore _timeModifier + clear stuck pause flags, push a
//                        log entry, bump the ! icon, then call Logger.LogError with an
//                        enhanced message (msg + file:line:col + stack) so the red popup
//                        is informative.
//   GameManager.autoSave — 60s cooldown after any error so a broken state has a window
//                        to be noticed before an auto-trigger persists it. Manual save
//                        is untouched.
//
// Safety: explicit Logger.LogError calls from save/load/init code are left UNTOUCHED
// (they keep their blocking popup as a deliberate signal). Recursion guard, original
// window.onerror preserved, every recovery step wrapped in its own try/catch.
// ******************************************************************************************

(function () {

    // CSS is loaded the same way marketShare.js / helpGuide.js / mainMenuBadge.js
    // load theirs.
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/errorRecovery.css";
        document.head.appendChild(link);
    })();

    var AUTOSAVE_COOLDOWN_MS = 60 * 1000;
    var MAX_LOG_ENTRIES = 100;

    var _lastErrorAt = 0;
    var _unread = 0;
    var _inHandler = false;
    var _origOnerror = null;
    var _origAutoSave = null;
    var _sessionLog = [];

    function _store() {
        try { return GDT.getDataStore("allconsoles2026"); } catch (e) { return null; }
    }

    // The log lives on the datastore wrapper object for the session. It is
    // NOT persisted: gdt-modAPI's persistence.js only saves the wrapper's
    // .settings (app-wide) and .data (per save game), and errorLog is a
    // third property it never touches. The DataStore.commit() that used to
    // follow every entry therefore serialized and wrote the whole settings
    // blob (plus a Steam cloud upload) for nothing; it is gone. Making the
    // log survive a restart would be a separate, visible change.
    function _loadPersistedLog() {
        try {
            var s = _store();
            if (s && s.errorLog && s.errorLog.length) {
                _sessionLog = s.errorLog.slice(-MAX_LOG_ENTRIES);
            }
        } catch (e) {}
    }

    function _persistLog() {
        try {
            var s = _store();
            if (!s) return;
            s.errorLog = _sessionLog;
        } catch (e) {}
    }

    function _pushEntry(entry) {
        _sessionLog.push(entry);
        if (_sessionLog.length > MAX_LOG_ENTRIES) {
            _sessionLog = _sessionLog.slice(_sessionLog.length - MAX_LOG_ENTRIES);
        }
        _persistLog();
    }

    // Public API: any module can push a diagnostic entry into the "!"-icon
    // log viewer without triggering an error popup or pausing the game.
    // Used for debugging flows that the F12 console cannot help with.
    //
    // A diagnostic entry does NOT raise the unread badge. The red "!" icon
    // is the player's error signal, and _updateIcon shows it as soon as
    // _unread > 0: bumping it here meant a purely informational entry
    // looked exactly like a crash. Game Porting logs a score breakdown on
    // every successful port, so every port raised the error icon and looked
    // like an error message on every port (the level 5 port phase showed
    // acErrors=1 with jsErrors=0 and no violations). Entries still land in the log for diagnosis; only the
    // alarm is reserved for real errors.
    window.ACM = window.ACM || {};
    window.ACM.logDebug = function (label, message) {
        try {
            _pushEntry({
                date: new Date().toISOString().replace("T", " ").slice(0, 19),
                msg: "[debug] " + label + (message ? ": " + message : ""),
                location: "diagnostic"
            });
            // Refresh only: keeps an already-visible badge's count honest
            // without ever raising it for a diagnostic entry.
            _updateIcon();
        } catch (e) {}
    };

    // The pause-state recovery. This is the actual fix for "small error pauses
    // the entire game and it cannot be played again" — it mirrors the ESC menu pause
    // guard's restore logic but fires once on any uncaught error.
    // True while something is meant to hold the game: a vanilla dialog, the
    // ESC menu or one of the mod's own windows.
    function _dialogOpen() {
        try {
            if (typeof UI !== "undefined") {
                if (typeof UI.isModalContentOpen === "function" && UI.isModalContentOpen()) return true;
                if (typeof UI._isModalContentOpen === "function" && UI._isModalContentOpen()) return true;
            }
            var menu = document.getElementById("mainMenu");
            if (menu && (menu.offsetWidth || menu.offsetHeight)) return true;
            if (window.ACM && typeof window.ACM.isModWindowOpen === "function" && window.ACM.isModWindowOpen()) return true;
        } catch (e) {}
        return false;
    }

    function _recoverPause() {
        try {
            if (typeof GameManager === "undefined") return;
            // The stuck flags are always cleared (a stuck flag would defeat
            // the resume the dialog's close handler runs), but the speed
            // comes back only when nothing is meant to hold the game: an
            // error thrown behind an open dialog resumed time at full speed
            // behind it (audit 2026-09-07).
            if (GameManager.systemPause) GameManager.systemPause = false;
            // playerPause is never left stuck by vanilla: only the player
            // sets it (the mod's pause button or P, or a save made while
            // paused). Clearing it here unpaused the game after any error.
            if (GameManager.playerPause) return;
            if (_dialogOpen()) return;
            if (GameManager._timeModifier === 0 &&
                typeof GameManager._oldTimeModifier === "number" &&
                GameManager._oldTimeModifier > 0) {
                GameManager._timeModifier = GameManager._oldTimeModifier;
            }
        } catch (e) {}
    }

    // ── ! icon ──────────────────────────────────────────────────────
    var _icon = null;
    function _ensureIcon() {
        if (_icon && document.body && document.body.contains(_icon)) return _icon;
        if (!document.body) return null;
        _icon = document.createElement("div");
        _icon.id = "acErrorIcon";
        _icon.innerHTML =
            '<span class="acErrorIconGlyph">!</span>' +
            '<span class="acErrorIconCount"></span>';
        _icon.onclick = function () { _toggleViewer(); };
        document.body.appendChild(_icon);
        return _icon;
    }
    function _updateIcon() {
        var el = _ensureIcon();
        if (!el) return;
        if (_unread > 0) {
            // Set while shown, not at creation: the icon can be built by an
            // early error before translations.js has registered its tables.
            el.title = "All the Consoles: error log".localize();
            el.style.display = "flex";
            var c = el.querySelector(".acErrorIconCount");
            if (c) c.textContent = _unread > 99 ? "99+" : String(_unread);
        } else {
            el.style.display = "none";
        }
    }

    // ── log viewer ──────────────────────────────────────────────────
    function _escape(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    function _toggleViewer() {
        var existing = document.getElementById("acErrorLogViewer");
        if (existing) { _closeViewer(existing); return; }

        // Defensive cleanup if another mod removed only the viewer node.
        var staleBackdrop = document.getElementById("acErrorLogBackdrop");
        if (staleBackdrop && staleBackdrop.parentNode) {
            staleBackdrop.parentNode.removeChild(staleBackdrop);
        }

        var viewer = document.createElement("div");
        viewer.id = "acErrorLogViewer";
        var backdrop = document.createElement("div");
        backdrop.id = "acErrorLogBackdrop";

        // ESC closes the viewer like every other mod window. Registered per
        // open, detached in _closeViewer so no listener leaks.
        function _onViewerEsc(e) {
            if (e.keyCode !== 27) return;
            e.stopPropagation();
            _closeViewer(viewer);
        }
        function _closeViewer(el) {
            try { document.removeEventListener("keydown", el._acEscHandler || _onViewerEsc); } catch (e) {}
            if (el && el.parentNode) el.parentNode.removeChild(el);
            var shade = document.getElementById("acErrorLogBackdrop");
            if (shade && shade.parentNode) shade.parentNode.removeChild(shade);
        }
        viewer._acEscHandler = _onViewerEsc;
        document.addEventListener("keydown", _onViewerEsc);

        var header = document.createElement("div");
        header.className = "acErrorLogHeader";
        var title = document.createElement("span");
        title.textContent = "Error log ({0} of last {1})".localize().format(_sessionLog.length, MAX_LOG_ENTRIES);
        header.appendChild(title);

        var btnRow = document.createElement("div");
        btnRow.className = "acErrorLogFoot";

        var copyAllBtn = document.createElement("button");
        copyAllBtn.className = "acErrorLogBtn whiteButton btn-tm-action";
        copyAllBtn.textContent = "Copy all".localize();
        copyAllBtn.onclick = function () {
            var blob = _sessionLog.map(_entryAsText).join("\n\n────────────────\n\n");
            var ok = _copyToClipboard(blob);
            copyAllBtn.textContent = (ok ? "Copied!" : "Copy failed").localize();
            setTimeout(function () { copyAllBtn.textContent = "Copy all".localize(); }, 1500);
        };
        btnRow.appendChild(copyAllBtn);

        var clearBtn = document.createElement("button");
        clearBtn.className = "acErrorLogBtn acErrorLogBtnDanger deleteButton btn-tm-action btn-tm-action-danger";
        clearBtn.textContent = "Clear".localize();
        clearBtn.onclick = function () {
            _sessionLog = [];
            _persistLog();
            _unread = 0;
            _updateIcon();
            _closeViewer(viewer);
        };
        btnRow.appendChild(clearBtn);

        var closeBtn = document.createElement("button");
        closeBtn.className = "acErrorLogBtn acErrorLogClose orangeButton btn-tm-action";
        closeBtn.textContent = "Close".localize();
        closeBtn.onclick = function () { try { Sound.click(); } catch (e) {} _closeViewer(viewer); };
        btnRow.appendChild(closeBtn);

        viewer.appendChild(header);

        var list = document.createElement("div");
        list.className = "acErrorLogList";

        if (_sessionLog.length === 0) {
            list.className += " acErrorLogEmpty";
            list.textContent = "No errors recorded.".localize();
        } else {
            // Newest first.
            (function () {
                for (var i = _sessionLog.length - 1; i >= 0; i--) {
                    var entry = _sessionLog[i];
                    var item = document.createElement("div");
                    item.className = "acErrorLogEntry";
                    var html = '<div class="acErrorLogDate">' + _escape(entry.date) + '</div>' +
                        '<div class="acErrorLogMsg">' + _escape(entry.msg) + '</div>';
                    if (entry.location) {
                        html += '<div class="acErrorLogLoc">' + _escape(entry.location) + '</div>';
                    }
                    if (entry.stack) {
                        html += '<pre class="acErrorLogStack">' + _escape(entry.stack) + '</pre>';
                    }
                    item.innerHTML = html;

                    // Per-entry Copy button so a single error can be copied
                    // without grabbing the whole log blob.
                    (function (entryCopy) {
                        var copyBtn = document.createElement("button");
                        copyBtn.className = "acErrorLogBtn acErrorLogCopyOne whiteButton btn-tm-action";
                        copyBtn.textContent = "Copy".localize();
                        copyBtn.onclick = function (ev) {
                            ev.stopPropagation();
                            var ok = _copyToClipboard(_entryAsText(entryCopy));
                            copyBtn.textContent = (ok ? "Copied!" : "Copy failed").localize();
                            setTimeout(function () { copyBtn.textContent = "Copy".localize(); }, 1500);
                        };
                        item.appendChild(copyBtn);
                    })(entry);

                    list.appendChild(item);
                }
            })();
        }

        viewer.appendChild(list);
        viewer.appendChild(btnRow);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(viewer, function () { closeBtn.onclick(); });
        backdrop.onclick = function () { _closeViewer(viewer); };
        document.body.appendChild(backdrop);
        document.body.appendChild(viewer);
        // High-resolution scaling, same helper the Guide, Notes, Market
        // Share and Industry Overview windows use. The viewer centres
        // itself with left/top 50% + translate(-50%, -50%), which stays
        // correct under pure zoom (probe-verified: percentages are not
        // scaled by zoom), so no position compensation is needed.
        try {
            if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(viewer);
        } catch (eS) {}

        _unread = 0;
        _updateIcon();
    }

    // Copies a string to the system clipboard via NW.js's Clipboard API.
    function _copyToClipboard(text) {
        try {
            require("nw.gui").Clipboard.get().set(String(text || ""), "text");
            return true;
        } catch (e) { return false; }
    }

    // Formats one log entry as plain text suitable for pasting into chat/issues.
    function _entryAsText(entry) {
        var parts = [];
        if (entry.date)     parts.push("[" + entry.date + "]");
        if (entry.msg)      parts.push(entry.msg);
        if (entry.location) parts.push("at " + entry.location);
        var head = parts.join(" ");
        return entry.stack ? head + "\n\nStack:\n" + entry.stack : head;
    }

    // ── Uncaught errors for the anonymous statistics (playStats.js) ──
    // Kept per session (capped) and handed to listeners; playStats.js may
    // load before or after this file, so it reads the list at start and
    // listens for the rest. Nothing leaves the game unless the player has
    // chosen to share statistics.
    window.ACM.uncaughtErrors = window.ACM.uncaughtErrors || [];
    window.ACM.errorListeners = window.ACM.errorListeners || [];
    function _shareError(entry) {
        var list = window.ACM.uncaughtErrors;
        list.push(entry);
        if (list.length > 50) list.splice(0, list.length - 50);
        var ls = window.ACM.errorListeners;
        for (var i = 0; i < ls.length; i++) { try { ls[i](entry); } catch (e) {} }
    }
    // Guards in other files report a state they repaired, without the "!" icon.
    window.ACM.shareError = _shareError;

    // Which code an error came from, so the statistics can show other mods'
    // errors apart from this mod's and the game's: "acm" (this copy of the
    // mod), "mod:<package id>" (another mod's folder), "mod" (a mod folder no
    // loaded mod claims) or "game". Only this label leaves the game, never the
    // path. A file URL is matched against the folders the game loaded mods
    // from, longest first, since a mod can sit inside another mod's path.
    function _normPath(p) {
        var s = String(p || "");
        try { s = decodeURIComponent(s); } catch (e) {}
        return s.replace(/^file:\/+/i, "").replace(/\\/g, "/").replace(/[?#].*$/, "").toLowerCase();
    }
    function _errorOwner(url) {
        if (!url) return "";
        var p = _normPath(url);
        if (!/\.js$/.test(p)) return "";
        var best = null, bestLen = 0;
        try {
            var mods = (typeof ModSupport !== "undefined" && ModSupport.availableMods) || [];
            for (var i = 0; i < mods.length; i++) {
                var m = mods[i];
                if (!m || !m.folder) continue;
                var f = _normPath(m.folder).replace(/\/+$/, "") + "/";
                if (p.indexOf(f) === 0 && f.length > bestLen) { best = m; bestLen = f.length; }
            }
        } catch (e) {}
        var own = "";
        try { if (window.allconsoles2026_modPath) own = _normPath(window.allconsoles2026_modPath).replace(/\/+$/, "") + "/"; } catch (e) {}
        if (own && p.indexOf(own) === 0 && own.length >= bestLen) return "acm";
        if (best) return "mod:" + String(best.id || "?").slice(0, 80);
        if (/\/mods(_ws)?\//.test(p)) return "mod";
        return "game";
    }
    window.ACM.errorOwner = _errorOwner;

    // ── Cash changes that are not a number ──────────────────────────
    // Company.prototype.adjustCash skips a NaN amount silently, but throws
    // "value cannot be NaN" when GameFlags.ghg6 (the debug build flag) is
    // set. The shipped game has it off (the GameFlags literal lists ghg6
    // twice and the later false wins), so the throw means another mod turned
    // debug mode on. The throw is a string without a stack: the statistics
    // showed only codeNw.js:217 (2026-10-13, once, 6.2.0), the caller stayed
    // unknown, and the throw broke off whatever was running. The wrapper
    // skips the amount as vanilla does without ghg6 and, for every player,
    // shares one entry per calling line with the caller's file and line and
    // the stack, so a NaN amount the game would drop silently shows up too.
    // The label stays out of the shared entry (labels can hold game titles)
    // and goes to the local log only.
    var _nanSeen = {};
    function _installCashGuard() {
        if (typeof Company === "undefined" || !Company.prototype || !Company.prototype.adjustCash) return;
        var orig = Company.prototype.adjustCash;
        if (orig._acNanGuard) return;
        Company.prototype.adjustCash = function (amount, label) {
            if (isNaN(amount)) {
                try {
                    var stack = String(new Error().stack || "");
                    var lines = stack.split("\n").slice(2), caller = "", key = "", callerUrl = "";
                    for (var i = 0; i < lines.length && !caller; i++) {
                        var m = lines[i].match(/([^\/\\\s(]+\.js):(\d+):(\d+)/);
                        if (m) {
                            caller = m[1] + ":" + m[2] + ":" + m[3]; key = m[1] + ":" + m[2];
                            var u = lines[i].match(/(file:\/\/\S*?\.js):\d+:\d+/);
                            if (u) callerUrl = u[1];
                        }
                    }
                    if (!_nanSeen[key]) {
                        _nanSeen[key] = true;
                        _shareError({ date: new Date().toISOString(), msg: "Cash change was not a number", location: caller, stack: lines.join("\n"), owner: _errorOwner(callerUrl) });
                        if (window.ACM.logDebug) window.ACM.logDebug("Cash change was not a number", (label || "") + " at " + caller);
                    }
                } catch (e) {}
                return;
            }
            return orig.apply(this, arguments);
        };
        Company.prototype.adjustCash._acNanGuard = true;
    }
    try { _installCashGuard(); } catch (e) {}

    // ── window.onerror wrap ─────────────────────────────────────────
    _origOnerror = window.onerror;
    window.onerror = function (msg, file, line, col, errObj) {
        // Recursion guard: if this handler throws, fall back to the original.
        if (_inHandler) {
            if (typeof _origOnerror === "function") {
                try { return _origOnerror.apply(this, arguments); } catch (e) {}
            }
            return false;
        }
        _inHandler = true;
        try {
            _lastErrorAt = Date.now();

            // Pull stack and short location string.
            var stack = "";
            try { if (errObj && errObj.stack) stack = String(errObj.stack); } catch (e) {}
            var location = "";
            try {
                if (file) location = String(file).replace(/^.*[\\/]/, "");
                if (line) location += ":" + line;
                if (col)  location += ":" + col;
            } catch (e) {}

            // Bump the unread count and refresh the icon FIRST so the visual
            // signal survives even if persistence below throws.
            try { _unread++; } catch (e) {}
            try { _updateIcon(); } catch (e) {}

            // Persist to the ACM log. Independent try so a DataStore hiccup
            // does not block icon/popup/recovery.
            var entry = {
                date: new Date().toISOString(),
                msg: String(msg == null ? "" : msg),
                location: location,
                stack: stack
            };
            try { entry.owner = _errorOwner(file); } catch (e) {}
            try { _pushEntry(entry); } catch (e) {}
            try { _shareError(entry); } catch (e) {}

            // The actual recovery — unstick pause state.
            _recoverPause();

            // Build the enhanced popup message. Goes to Logger.LogError so
            // vanilla's f("ERROR",...) also writes to its own errorLogs slot
            // and the existing CustomAlert "ERR" popup is reused.
            // The first lines follow the game's language; the error itself
            // stays as thrown, since it goes into bug reports.
            var head = "All the Consoles recovered the game state after an uncaught error. You can keep playing. Open the ! icon (bottom-right) for the full log.";
            try { head = head.localize(); } catch (eL) {}
            var enhanced = head + "\n\n" +
                "Error: " + String(msg == null ? "(no message)" : msg);
            if (location) enhanced += "\nLocation: " + location;
            if (stack)    enhanced += "\n\nStack:\n" + stack;

            // playStats.js skips this box by the flag (the error was shared
            // already), not by its text, which is translated.
            try {
                if (typeof Logger !== "undefined" && typeof Logger.LogError === "function") {
                    ACM._recoveryAlert = true;
                    try { Logger.LogError(enhanced); } finally { ACM._recoveryAlert = false; }
                }
            } catch (e) {}

            return true;
        } finally {
            _inHandler = false;
        }
    };

    // ── Drain early-error catcher (set in code_before.js) ──────────
    // code_before.js installs a minimal window.onerror catcher that
    // buffers errors into window.ACM._earlyErrors before this module
    // has a chance to install its own wrap. Drain those entries into
    // the session log so they appear in the "!"-icon viewer.
    (function () {
        try {
            var early = window.ACM && window.ACM._earlyErrors;
            if (!early || !early.length) return;
            for (var i = 0; i < early.length; i++) {
                var e = early[i];
                var loc = "";
                try {
                    if (e.file) loc = String(e.file).replace(/^.*[\\/]/, "");
                    if (e.line) loc += ":" + e.line;
                    if (e.col)  loc += ":" + e.col;
                } catch (er) {}
                var earlyEntry = {
                    date: new Date(e.at || Date.now()).toISOString().replace("T", " ").slice(0, 19),
                    msg: "[early] " + (e.msg || ""),
                    location: loc,
                    stack: e.stack || ""
                };
                try { earlyEntry.owner = _errorOwner(e.file); } catch (er2) {}
                _pushEntry(earlyEntry);
                _shareError(earlyEntry);
                _unread++;
            }
            _updateIcon();
            window.ACM._earlyErrors = [];
        } catch (e) {}
    })();

    // ── autoSave cooldown ───────────────────────────────────────────
    // Real state corruption from an error needs a window for the player to
    // notice before an auto-trigger persists it. Manual save (UI button) is
    // not wrapped — the player's deliberate choice overrides.
    // Two autosaves always go through: the one with a callback (the game
    // saves before it reloads the auto slot when the window size changes, so
    // skipping it reloaded an older save) and the one the window's close
    // handler makes (skipping it lost everything since the last autosave).
    var _closing = 0;
    function _installAutoSaveCooldown() {
        try {
            if (typeof GameManager === "undefined") return;
            if (typeof GameManager.autoSave !== "function") return;
            if (_origAutoSave) return;
            _origAutoSave = GameManager.autoSave;
            GameManager.autoSave = function () {
                var cb = arguments[0];
                if (typeof cb !== "function" && !_closing &&
                    _lastErrorAt > 0 && (Date.now() - _lastErrorAt) < AUTOSAVE_COOLDOWN_MS) {
                    return;
                }
                return _origAutoSave.apply(this, arguments);
            };
        } catch (e) {}
    }
    _installAutoSaveCooldown();

    // The game's close handler (and any other mod's) runs with _closing set,
    // so its autosave is never held back by the cooldown.
    function _markCloseHandlers() {
        try {
            if (typeof require !== "function") return;
            var win = require("nw.gui").Window.get();
            if (!win || typeof win.listeners !== "function") return;
            var ls = win.listeners("close").slice(), todo = false, i;
            for (i = 0; i < ls.length; i++) if (typeof ls[i] === "function" && !ls[i]._acCloseMarked) todo = true;
            if (!todo) return;
            // Re-added in the same order, so the handlers still run as before.
            var marked = ls.map(function (orig) {
                if (typeof orig !== "function" || orig._acCloseMarked) return orig;
                var f = function () {
                    _closing++;
                    try { return orig.apply(this, arguments); }
                    finally { _closing--; }
                };
                f._acCloseMarked = true;
                return f;
            });
            for (i = 0; i < ls.length; i++) win.removeListener("close", ls[i]);
            for (i = 0; i < marked.length; i++) win.on("close", marked[i]);
        } catch (e) {}
    }
    _markCloseHandlers();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, _markCloseHandlers);
    }

    // ── CustomAlert.warn capture ────────────────────────────────────
    // Explicit CustomAlert.warn() calls (used by ACM's defensive null-platform
    // guards in code_after.js etc.) bypass window.onerror because nothing was
    // actually thrown — the warning is produced programmatically. Without this
    // wrap, those popups never reach the ! icon log and can only be debugged
    // by copying text directly from the popup. The wrap mirrors each .warn
    // into the session log so they show up in the viewer like uncaught errors.
    (function () {
        try {
            if (typeof CustomAlert === "undefined" || typeof CustomAlert.warn !== "function") return;
            if (CustomAlert._acWarnWrapped) return;
            CustomAlert._acWarnWrapped = true;
            var _origWarn = CustomAlert.warn;
            CustomAlert.warn = function (msg) {
                try {
                    _pushEntry({
                        date: new Date().toISOString(),
                        msg: String(msg == null ? "" : msg),
                        location: "CustomAlert.warn",
                        stack: ""
                    });
                    _unread++;
                    _updateIcon();
                } catch (e) {}
                return _origWarn.apply(this, arguments);
            };
        } catch (e) {}
    })();

    // ── Silent states: a stopped clock and values that are not numbers ──
    // Neither throws, so window.onerror never sees them. Each kind is shared
    // once per session (no "!" icon) and written to the local log. The
    // autopilot driver stops the clock on purpose and runs its own NaN sweep,
    // so both checks stay off in its sandboxes.
    var _silentSeen = {};
    function _shareSilent(key, msg, detail) {
        if (_silentSeen[key]) return;
        _silentSeen[key] = true;
        try { _shareError({ date: new Date().toISOString(), msg: msg, location: "errorRecovery.js", stack: detail }); } catch (e) {}
        try { window.ACM.logDebug(msg, detail); } catch (e) {}
    }
    function _autopilot() { return !!window.__acAutopilotActive; }
    function _yearOf(co) {
        try { return co.getCurrentDate().year; } catch (e) { return "?"; }
    }

    // GameManager.gameTime advances every frame by the frame time times
    // _timeModifier. It stands still while the player pauses, a dialog, menu
    // or mod window is on screen, the screen fades, a save loads, or
    // multiplayer holds the clock at New Year. Standing still for
    // CLOCK_STILL_SECONDS with none of those on screen means a pause flag or
    // a speed of 0 was left behind (the player sees a game that does not
    // move). The modal checks look at what is visible rather than at
    // UI._isModalContentOpen, so a flag left set with nothing open counts too.
    var CLOCK_STILL_SECONDS = 20;
    var _clockLast = null, _clockStill = 0;
    function _shown(id) {
        var el = document.getElementById(id);
        return !!(el && (el.offsetWidth || el.offsetHeight));
    }
    // Another mod's own window: a layer on top of the game that covers at
    // least half the screen and takes clicks. Such windows pause the game
    // with GameManager.pause(true) without telling ACM (Franchises' award
    // show is a fixed layer over the whole screen at z-index 10050). A layer
    // that lets clicks through or cannot be seen is decoration, not a window.
    function _foreignWindow() {
        var kids = document.body ? document.body.children : [];
        var area = (window.innerWidth || 0) * (window.innerHeight || 0);
        if (!area) return false;
        for (var i = 0; i < kids.length; i++) {
            var el = kids[i];
            var w = el.offsetWidth, h = el.offsetHeight;
            if (!w || !h || w * h < area * 0.5) continue;
            var cs = window.getComputedStyle(el);
            if (!cs || (cs.position !== "fixed" && cs.position !== "absolute")) continue;
            if (cs.visibility === "hidden" || cs.pointerEvents === "none" || parseFloat(cs.opacity) < 0.05) continue;
            if ((parseInt(cs.zIndex, 10) || 0) >= 1000) return true;
        }
        return false;
    }
    function _clockMayStand() {
        var g = GameManager;
        if (g.playerPause || g.loadInProgress) return true;
        if (typeof UI !== "undefined" && (UI.isTransitionVisible || UI._achievementsActiveTimeModifier === 0)) return true;
        if (_shown("mainMenu") || _shown("splashScreen") || _shown("contextMenu") || _shown("tagReviewWindow")) return true;
        // TAG's menu is its splash screen, open while the body lacks this class.
        if (typeof tagMod !== "undefined" && tagMod && document.body && !/\bsplash-screen-closed\b/.test(document.body.className)) return true;
        try { if (window.ACM.isModWindowOpen && window.ACM.isModWindowOpen()) return true; } catch (e) {}
        try { if (window.ACM.mp && window.ACM.mp.status && window.ACM.mp.status().holding) return true; } catch (e) {}
        try {
            if ($(".simplemodal-container:visible, .simplemodal-overlay:visible, .ui-dialog:visible, .super-event-backdrop:visible, .tagInfoStatsWindow:visible, [class*='tm-modal']:visible").length) return true;
        } catch (e) {}
        try { if (_foreignWindow()) return true; } catch (e) {}
        return false;
    }
    function _clockState(co) {
        var g = GameManager, parts = [];
        parts.push("systemPause " + g.systemPause + ", playerPause " + g.playerPause + ", speed " + g._timeModifier + ", held speed " + g._oldTimeModifier);
        parts.push("state " + g.state + ", modal flag " + (typeof UI !== "undefined" ? UI._isModalContentOpen : "?") + ", year " + _yearOf(co));
        // Headers of the game's own dialogs ("{Reviews}") are safe to send;
        // other headers can hold studio or game names.
        var act = co.activeNotifications || [], first = act[0];
        var head = !first ? "none" : (typeof first.header === "string" && first.header.charAt(0) === "{" ? first.header : "text");
        parts.push("active notices " + act.length + " (first " + head + "), queued " + (co.notifications || []).length);
        var shown = [], kids = document.body ? document.body.children : [];
        for (var i = 0; i < kids.length && shown.length < 15; i++) {
            var el = kids[i];
            if (!(el.offsetWidth || el.offsetHeight)) continue;
            var cls = typeof el.className === "string" && el.className ? "." + el.className.split(/\s+/)[0] : "";
            shown.push(el.id ? "#" + el.id : (cls || el.tagName.toLowerCase()));
        }
        parts.push("visible " + shown.join(" "));
        return parts.join("; ");
    }
    function _clockTick() {
        try {
            if (_silentSeen.clock || _autopilot() || typeof GameManager === "undefined") return;
            var co = GameManager.company;
            if (!co || document.webkitHidden) { _clockLast = null; _clockStill = 0; return; }
            var t = GameManager.gameTime;
            if (_clockLast === null || t !== _clockLast) { _clockLast = t; _clockStill = 0; return; }
            if (_clockMayStand()) { _clockStill = 0; return; }
            if (++_clockStill < CLOCK_STILL_SECONDS) return;
            _shareSilent("clock", "Game clock stopped", _clockState(co));
        } catch (e) {}
    }
    setInterval(_clockTick, 1000);

    // Numbers the game sums every week. NaN or Infinity in one of them spreads
    // into later sales, fans and scores without throwing (vanilla's
    // adjustCash skips a NaN amount, the cash guard above reports those).
    // undefined is legal (the boss has no salary); only number fields that
    // are not finite count. One report per field per session.
    // What a released game with a bad number is, to find where the number
    // came from: its platforms, size, genre, topic, kind and sales state.
    // Never the title.
    function _gameDesc(co, x) {
        var out = [];
        try {
            var ps = (x.platforms || []).map(function (p) { return p ? (p.name || p.id) : "?"; });
            out.push("platforms " + (ps.join("+") || "none"));
            out.push("size " + x.gameSize + (x.flags && x.flags.mmo ? " mmo" : ""));
            out.push("genre " + (x.genre ? x.genre.id : "?") + (x.secondGenre ? "/" + x.secondGenre.id : ""));
            out.push("topic " + (x.topic ? x.topic.id : "?"));
            var f = x.flags || {}, kind = [];
            if (f.portOf) kind.push("port");
            if (f.remakeOf || f.isRemake) kind.push("remake");
            if (f.isExtensionPack) kind.push("pack");
            if (f.contractId) kind.push("contract");
            if (x.sequelTo) kind.push("sequel");
            if (kind.length) out.push(kind.join("/"));
            out.push("released " + Math.round((co.currentWeek || 0) - (x.releaseWeek || 0)) + " weeks ago at week " + Math.round(x.releaseWeek || 0));
            out.push("sold out " + !!x.soldOut + ", units " + x.unitsSold + ", current " + x.currentSalesCash + ", next " + x.nextSalesCash);
            if (co.flags && co.flags.acMp) out.push("multiplayer");
        } catch (e) { out.push("no description: " + e); }
        return "[" + out.join("; ") + "]";
    }

    function _nanSweep() {
        if (_autopilot() || typeof GameManager === "undefined") return;
        var co = GameManager.company;
        if (!co) return;
        var bad = [];
        var check = function (key, label, v) {
            if (typeof v === "number" && !isFinite(v) && !_silentSeen["nan " + key]) { _silentSeen["nan " + key] = true; bad.push(label + " " + v); }
        };
        check("cash", "cash", co.cash);
        check("fans", "fans", co.fans);
        if (typeof co.fans === "number" && co.fans < 0 && !_silentSeen["nan fans<0"]) { _silentSeen["nan fans<0"] = true; bad.push("fans " + Math.round(co.fans)); }
        check("fansChange", "fansChange", co.fansChange);
        check("rp", "researchPoints", co.researchPoints);
        var g = co.currentGame;
        if (g) {
            check("g.hype", "game in development: hypePoints", g.hypePoints);
            check("g.design", "game in development: designPoints", g.designPoints);
            check("g.tech", "game in development: technologyPoints", g.technologyPoints);
            check("g.bugs", "game in development: bugs", g.bugs);
            check("g.costs", "game in development: costs", g.costs);
        }
        var log = co.gameLog || [];
        for (var i = Math.max(0, log.length - 5); i < log.length; i++) {
            var x = log[i];
            if (!x) continue;
            var before = bad.length;
            check("r.score", "released game: score", x.score);
            check("r.hype", "released game: hypePoints", x.hypePoints);
            check("r.total", "released game: totalSalesCash", x.totalSalesCash);
            check("r.current", "released game: currentSalesCash", x.currentSalesCash);
            check("r.fansTarget", "released game: fansChangeTarget", x.fansChangeTarget);
            check("r.fans", "released game: fansChanged", x.fansChanged);
            var rv = x.reviews || [];
            for (var j = 0; j < rv.length; j++) if (rv[j]) check("r.review", "released game: review score", rv[j].score);
            if (bad.length > before) bad.push(_gameDesc(co, x));
        }
        var staff = co.staff || [];
        for (var s = 0; s < staff.length; s++) {
            var p = staff[s];
            if (!p) continue;
            check("s.d", "staff: dF", p.dF);
            check("s.t", "staff: tF", p.tF);
            check("s.speed", "staff: speedF", p.speedF);
            check("s.research", "staff: researchF", p.researchF);
            check("s.salary", "staff: salary", p.salary);
        }
        try {
            var rivals = typeof window.acGetRivals === "function" ? window.acGetRivals() || [] : [];
            for (var r = 0; r < rivals.length; r++) {
                if (!rivals[r]) continue;
                check("rv.fans", "AI studio: fans", rivals[r].fans);
                check("rv.revenue", "AI studio: revenue", rivals[r].revenue);
            }
        } catch (e) {}
        if (bad.length) {
            try { _shareError({ date: new Date().toISOString(), msg: "Value is not a number", location: "errorRecovery.js", stack: bad.join(", ") + "; year " + _yearOf(co) }); } catch (e) {}
            try { window.ACM.logDebug("Value is not a number", bad.join(", ")); } catch (e) {}
        }
    }
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys && GDT.eventKeys.gameplay) {
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { _nanSweep(); } catch (e) {} });
    }
    window.ACM.silentChecks = { clockMayStand: _clockMayStand, clockState: _clockState, nanSweep: _nanSweep, foreignWindow: _foreignWindow };

    // Load persisted history on first opportunity. The DataStore may not be
    // ready at IIFE time; mod.loaded fires after it is.
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys && GDT.eventKeys.mod) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            _loadPersistedLog();
            // _loadPersistedLog only fills _sessionLog (the viewer history) and
            // never bumps _unread, so _unread already reflects this session's
            // errors only — including any that fired before mod.allLoaded.
            // A reset to 0 here would hide the icon for genuine early errors.
            _updateIcon();
        });
    }

})();
