// ******************************************************************************************
// FILE: pauseButton.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Pause, play and double speed in the status bar (vanilla: the corner of the
//   box at the top right; TAG: the clock group in its bottom bar), plus a
//   pause key and a speed key (normal or double speed), P and F unless changed
//   under ESC -> Settings -> All The Consoles -> Keyboard (darkMode.js).
//   Works the same in singleplayer and multiplayer; in
//   a room the others see the studio as paused, and New Year sync keeps a
//   faster studio waiting at New Year.
//
// Speed is vanilla's own _timeModifier: 1 is normal, 2 double. A dialog or a
// pause moves it to _oldTimeModifier and back, and the save keeps both
// (timeModifier/oldTimeModifier), so a save made at double speed loads at
// double speed. Vanilla's own speeds are 0.5, 1 and 2.5 (and 10/100 in the
// debug build); 2 is set directly, below the 2.5 that multiplayer catch-up
// uses, so catch-up is still faster than either choice.
//
// Vanilla already has a complete player pause that players could never reach:
// GameManager.pause(false) sets playerPause, which survives every dialog
// (dialogs pause and resume with the system flag, and resume(true) only
// restores the speed while playerPause is false), is written to the save and
// restored on load, and #gamePausedOverlay with its localized "Paused" is part
// of the page. Only the debug build had a key for it (codeNw.js: backtick and
// 1/2/3 behind GameFlags.ghg6 or company.flags.ghg141). This file is the
// player-facing control for that state and reads it back from
// GameManager.playerPause. A loaded save starts running (see "Loading a
// save" below).
//
// Two mod systems used to clear the pause and are adjusted in their files:
// the ESC-menu pause guard (code_after.js) hands the held speed back to
// _oldTimeModifier instead of _timeModifier while playerPause is set, and
// errorRecovery.js no longer clears playerPause after an error.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    (function () {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.type = "text/css";
        link.href = allconsoles2026_modPath + "/main/pauseButton.css";
        document.head.appendChild(link);
    })();

    function gm() { return typeof GameManager !== "undefined" ? GameManager : null; }
    function inGame() { var g = gm(); return !!(g && g.company); }
    function isPaused() { var g = gm(); return !!(g && g.company && g.playerPause); }

    function notifyRoom() {
        try { if (window.ACM && ACM.mp && typeof ACM.mp.sendStateNow === "function") ACM.mp.sendStateNow(); } catch (e) {}
    }

    function pauseGame() {
        var g = gm();
        if (!inGame() || g.playerPause) return;
        try { g.pause(false); } catch (e) {}
        update();
        notifyRoom();
    }

    function resumeGame() {
        var g = gm();
        if (!inGame() || !g.playerPause) return;
        // A room-wide pause (New Year sync room) is lifted for the whole
        // room: anyone in it may resume, and resuming only this game would
        // leave the room marked paused for the others and for later joiners.
        try {
            var st = window.ACM && ACM.mp && ACM.mp.status();
            if (st && st.pausedByRoom && st.roomPaused) ACM.mp.pauseRoom(false);
        } catch (e0) {}
        try { g.resume(false); } catch (e) {}
        update();
        notifyRoom();
    }

    function click() { try { createjs.Sound.play("clickSound"); } catch (e) {} }

    function toggle() {
        if (isPaused()) resumeGame(); else pauseGame();
        click();
    }

    var FAST = 2;
    // The speed the game runs at, or will run at once a dialog or the New
    // Year hold lets the clock go.
    function speed() {
        var g = gm();
        if (!g) return 1;
        return g._timeModifier > 0 ? g._timeModifier : (g._oldTimeModifier || 1);
    }
    // Play (1) or double speed (2); from a pause this also resumes.
    function setSpeed(v) {
        var g = gm();
        if (!inGame()) return;
        if (g.playerPause) resumeGame();
        if (g._timeModifier > 0) g._timeModifier = v;
        else g._oldTimeModifier = v;
        // multiplayer.js holds the clock at New Year with the speed it found;
        // a change while held is kept for the release.
        try { if (window.ACM && ACM.mp && typeof ACM.mp.speedChanged === "function") ACM.mp.speedChanged(v); } catch (e) {}
        update();
    }

    // ── Buttons ──────────────────────────────────────────────────────
    // Spans, not divs: TAG's ".tagStatusBarItem div" rule makes every div in
    // its bar a centred flex box.
    function ensureButton() {
        var box = document.getElementById("acSpeedCtl");
        var host = null, after = null;
        var tagTime = document.querySelector("#tagBottomBar .tagTimeAll");
        if (tagTime) {
            host = tagTime;
            after = tagTime.querySelector(".tm-weekly-ticks");
        } else {
            // Vanilla: the bottom-right corner of the status box, beside the
            // cash line (positioned in pauseButton.css). After the week dots
            // the fans/date line outgrew the box's fixed 215px and the box
            // wrapped to three lines; the cash line always has room.
            host = document.getElementById("statusBar");
        }
        if (!host) return null;
        if (!box) {
            box = document.createElement("span");
            box.id = "acSpeedCtl";
            var add = function (id, fn) {
                var b = document.createElement("span");
                b.id = id;
                b.className = "acSpd";
                b.onclick = function (e) { if (e) e.stopPropagation(); fn(); };
                box.appendChild(b);
            };
            add("acPauseBtn", function () { if (!isPaused()) { pauseGame(); click(); } });
            add("acPlayBtn", function () { if (isPaused() || speed() !== 1) { setSpeed(1); click(); } });
            add("acFastBtn", function () { if (isPaused() || speed() !== FAST) { setSpeed(FAST); click(); } });
        }
        if (after) {
            if (after.nextSibling !== box) host.insertBefore(box, after.nextSibling);
        } else if (box.parentNode !== host) {
            host.appendChild(box);
        }
        return box;
    }

    // ── "Paused" label ───────────────────────────────────────────────
    // Vanilla's own overlay, placed and styled as a status-bar box centred
    // over the office (vanilla puts it at the left edge, behind its menus).
    // The class marks it as shown by this file, so the overlay vanilla shows
    // under the ESC menu and the settings is never hidden from here.
    function updateOverlay(paused) {
        var ov = document.getElementById("gamePausedOverlay");
        if (!ov) return;
        var mine = /\bacUserPaused\b/.test(ov.className);
        if (paused) {
            if (!mine) ov.className = (ov.className ? ov.className + " " : "") + "acUserPaused";
            var h = 0;
            try { h = CanvasManager.backgroundCanvas.height; } catch (e) {}
            var top = Math.max(90, Math.round((h || window.innerHeight) / 2 - 150)) + "px";
            if (ov.style.top !== top) ov.style.top = top;
            if (ov.style.display !== "block") ov.style.display = "block";
            if (ov.style.opacity !== "1") ov.style.opacity = "1";
            var h1 = ov.getElementsByTagName("h1")[0];
            if (h1 && !h1.acBound) {
                h1.acBound = true;
                h1.onclick = function () { if (isPaused()) toggle(); };
            }
            if (h1) {
                var rt = keyTitle("Resume", "Resume ({0})", keyFor("pause"));
                if (h1.title !== rt) h1.title = rt;
            }
            // A room-wide pause (New Year sync room) names who paused; a save
            // that loaded while in-step studios were offline names whom it
            // waits for (multiplayer.js startLoadWait).
            var t = "";
            try {
                var st = ACM.mp && ACM.mp.status();
                if (st && st.pausedByRoom && st.roomPaused && st.roomPaused.by) t = "by {0}".localize().format(st.roomPaused.by);
                else if (st && st.loadWait && st.loadWait.length) t = "Waiting for {0} to come online".localize().format(st.loadWait.join(", "));
            } catch (e2) {}
            var sub = h1 ? h1.querySelector(".acPausedBy") : null;
            if (t && h1) {
                if (!sub) { sub = document.createElement("div"); sub.className = "acPausedBy"; h1.appendChild(sub); }
                if (sub.textContent !== t) sub.textContent = t;
            } else if (sub) {
                sub.parentNode.removeChild(sub);
            }
        } else if (mine) {
            ov.className = ov.className.replace(/\s*\bacUserPaused\b/, "");
            ov.style.display = "none";
            var old = ov.querySelector(".acPausedBy");
            if (old) old.parentNode.removeChild(old);
        }
    }

    // ── Key bindings ─────────────────────────────────────────────────
    // Stored as key codes in the mod's settings ("key-pause", "key-speed");
    // 0 means no key, and a missing value the default. Chromium 30 has no
    // KeyboardEvent.key, so the code is the key's identity and its name is
    // built here. Only keys with a name that does not depend on the keyboard
    // layout can be bound: letters, digits (top row and numpad), F1-F12,
    // Space and Pause. The rest are taken or would misbehave: Esc opens the
    // menu, Enter closes notices, the arrows scroll the office, N starts a
    // new game and F5 saves (code_after.js), Tab moves the focus, and
    // punctuation keys carry different characters on different layouts.
    var KEY_DEFAULTS = { pause: 80, speed: 70 };
    var KEY_SETTING = { pause: "key-pause", speed: "key-speed" };
    function keyStore() {
        try { var s = GDT.getDataStore("allconsoles2026"); if (s && !s.settings) s.settings = {}; return s; } catch (e) { return null; }
    }
    function usableKey(code) {
        if (code >= 65 && code <= 90) return code !== 78;    // letters, not N
        if (code >= 48 && code <= 57) return true;           // digits
        if (code >= 96 && code <= 105) return true;          // numpad digits
        if (code >= 112 && code <= 123) return code !== 116; // F1-F12, not F5
        return code === 32 || code === 19;                   // Space, Pause
    }
    function keyFor(name) {
        var s = keyStore();
        var v = s ? s.settings[KEY_SETTING[name]] : undefined;
        if (v === undefined || v === null || v === "") return KEY_DEFAULTS[name];
        v = +v;
        if (v === 0) return 0;
        return usableKey(v) ? v : KEY_DEFAULTS[name];
    }
    function keyName(code) {
        if (!code) return "None".localize("keyboard key");
        if ((code >= 65 && code <= 90) || (code >= 48 && code <= 57)) return String.fromCharCode(code);
        if (code >= 96 && code <= 105) return "Num {0}".localize("keyboard key").format(code - 96);
        if (code >= 112 && code <= 123) return "F" + (code - 111);
        // "Spacebar", not "Space": the game's own tables have "Space" (the
        // topic), and a language without the mod's table would fall back to
        // the topic's name.
        if (code === 32) return "Spacebar".localize("keyboard key");
        if (code === 19) return "Pause".localize("keyboard key");
        return "?";
    }
    // Binds a key (0 removes it). A key the other action uses is swapped,
    // so the two never share one. Returns false for a key that cannot be
    // bound.
    function setKey(name, code) {
        var s = keyStore();
        if (!s || !KEY_SETTING[name]) return false;
        code = +code || 0;
        if (code && !usableKey(code)) return false;
        var other = name === "pause" ? "speed" : "pause";
        if (code && keyFor(other) === code) s.settings[KEY_SETTING[other]] = keyFor(name);
        s.settings[KEY_SETTING[name]] = code;
        try { DataStore.saveSettings(); } catch (e) {}
        lastKey = "";
        try { update(); } catch (e2) {}
        return true;
    }
    // A tooltip with the bound key, or without it when no key is bound.
    function keyTitle(plain, withKey, code) {
        return code ? withKey.localize().format(keyName(code)) : plain.localize("speed button");
    }

    // Vanilla: the buttons share the cash line, which some languages fill
    // ("Dinheiro: 198,3 milhões"), so the text ran underneath them. The
    // buttons then take a line of their own below it. Only the horizontal
    // gap is read, which is the same with and without the extra line.
    function fitCashLine(box) {
        var bar = document.getElementById("statusBar"), money = document.getElementById("money");
        if (!bar || !money || box.parentNode !== bar) return;
        var m = money.getBoundingClientRect(), b = box.getBoundingClientRect();
        if (!m.width || !b.width) return;
        var own = /\bacSpdRow\b/.test(bar.className), gap = b.left - m.right;
        // A few pixels between the two limits: the cash counts up and down
        // on screen, and the box should not jump with it.
        if (!own && gap < 3) bar.className += " acSpdRow";
        else if (own && gap > 14) bar.className = bar.className.replace(/\s*\bacSpdRow\b/, "");
    }

    // The lit button: pause while paused, double speed at anything above
    // normal (multiplayer catch-up's 2.5 and the probes' speeds included),
    // play otherwise.
    var lastKey = "";
    function update() {
        var paused = isPaused();
        var box = inGame() ? ensureButton() : null;
        if (box) {
            fitCashLine(box);
            var kp = keyFor("pause"), ks = keyFor("speed");
            var key = paused ? "p" : (speed() > 1.5 ? "f" : "r");
            var sig = key + ":" + kp + ":" + ks;
            var pb = document.getElementById("acPauseBtn");
            if (sig !== lastKey || (pb && !pb.title)) {
                lastKey = sig;
                var set = function (id, on, title) {
                    var b = document.getElementById(id);
                    if (!b) return;
                    b.className = "acSpd" + (on ? " acOn" : "") + (id === "acPauseBtn" && on ? " acPaused" : "");
                    b.title = title;
                };
                set("acPauseBtn", key === "p", keyTitle("Pause", "Pause ({0})", kp));
                set("acPlayBtn", key === "r", keyTitle("Normal speed", "Normal speed ({0})", ks));
                set("acFastBtn", key === "f", keyTitle("Double speed", "Double speed ({0})", ks));
            }
        }
        updateOverlay(paused && inGame());
    }

    // ── Keyboard ─────────────────────────────────────────────────────
    function textFocused() {
        var a = document.activeElement;
        if (!a) return false;
        var tag = (a.tagName || "").toUpperCase();
        return tag === "TEXTAREA" || tag === "SELECT" || (tag === "INPUT" && !/^(checkbox|radio|button|submit)$/i.test(a.type || "")) || !!a.isContentEditable;
    }
    function blocked() {
        try {
            if (typeof UI !== "undefined" && UI.isModalContentOpen && UI.isModalContentOpen()) return true;
            var menu = document.getElementById("mainMenu");
            if (menu && (menu.offsetWidth || menu.offsetHeight)) return true;
            if (window.ACM && ACM.isModWindowOpen && ACM.isModWindowOpen()) return true;
            var dialogs = document.querySelectorAll(".ui-dialog");
            for (var i = 0; i < dialogs.length; i++) if (dialogs[i].offsetWidth || dialogs[i].offsetHeight) return true;
        } catch (e) {}
        return false;
    }
    // The pause key pauses and resumes; the speed key switches between
    // normal and double speed, and from a pause goes straight to double. The
    // game's own keys are the arrows (and 1-3, R, S, L in the debug build
    // only); TAG has none. The key's default action is prevented once the
    // key is acted on (Space would otherwise click a focused button, and
    // some F keys have browser functions).
    var lastKeyAt = 0;
    document.addEventListener("keydown", function (e) {
        var code = e.keyCode;
        if (!code || e.ctrlKey || e.altKey || e.metaKey) return;
        var kp = keyFor("pause"), ks = keyFor("speed");
        if (code !== kp && code !== ks) return;
        if (!inGame() || textFocused() || blocked()) return;
        if (e.preventDefault) e.preventDefault();
        var now = Date.now();
        if (now - lastKeyAt < 250) return;
        lastKeyAt = now;
        if (code === kp) { toggle(); return; }
        setSpeed(!isPaused() && speed() > 1.5 ? 1 : FAST);
        click();
    }, true);

    // ── Loading a save ───────────────────────────────────────────────
    // Vanilla writes playerPause into the save and restores it on load, and
    // its draw loop leaves the office canvas alone while the clock stands
    // (CanvasManager.update runs only when _timeModifier is not 0). A save
    // made while paused therefore loaded with the clock stopped and the
    // office rebuilt but never drawn: no staff on screen until the player
    // found Play. A loaded save starts running instead, at the speed it was
    // saved with. The one reload that is not the player's, the one the game
    // runs when the window changes size (slot "auto", no callbacks, no
    // fade), keeps the pause, and after every reload the office is drawn
    // once while the clock stands. In a New Year sync room a room-wide pause
    // comes back with the room's welcome (multiplayer.js applyRoomPause).
    var keepPauseOnLoad = false;
    function drawWhilePaused() {
        try {
            var g = gm();
            if (g && g.company && g._timeModifier === 0 && typeof CanvasManager !== "undefined" && typeof CanvasManager.update === "function") CanvasManager.update();
        } catch (e) {}
    }
    try {
        GDT.on(GDT.eventKeys.saves.loaded, function () {
            var g = gm();
            if (!g || keepPauseOnLoad) return;
            g.playerPause = false;
            if (!(g._oldTimeModifier > 0)) g._oldTimeModifier = 1;
        });
    } catch (eL) {}
    (function () {
        var g = gm();
        if (!g || typeof g.reload !== "function" || g.reload._acLoadRuns) return;
        var orig = g.reload;
        var wrapped = function (slot, done, fail, noFade) {
            keepPauseOnLoad = slot === "auto" && !done && !fail && noFade === true;
            var after = function () {
                keepPauseOnLoad = false;
                try { if (typeof done === "function") return done.apply(this, arguments); }
                finally { drawWhilePaused(); setTimeout(drawWhilePaused, 300); }
            };
            var failed = function () {
                keepPauseOnLoad = false;
                if (typeof fail === "function") return fail.apply(this, arguments);
            };
            return orig.call(this, slot, after, failed, noFade);
        };
        for (var k in orig) if (orig.hasOwnProperty(k)) wrapped[k] = orig[k];
        wrapped._acLoadRuns = true;
        g.reload = wrapped;
    })();

    // The status bar is static page markup and TAG builds its bar once, but
    // a save load, a new game or TAG's late build can come between, so the
    // button and label are re-checked twice a second (cheap: two lookups and
    // a class compare); nothing runs while the window is hidden.
    setInterval(function () {
        if (document.webkitHidden) return;
        try { update(); } catch (e) {}
    }, 500);

    // Tooltips are built from templates with the key's name, which the
    // language switch (liveLanguage.js) cannot map back to English, so they
    // are rebuilt after a switch.
    var langHooked = false;
    try {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            if (langHooked) return;
            try {
                if (window.ACM && ACM.liveLanguage && ACM.liveLanguage.onChange) {
                    ACM.liveLanguage.onChange(function () { lastKey = ""; });
                    langHooked = true;
                }
            } catch (e) {}
        });
    } catch (eA) {}

    window.ACM = window.ACM || {};
    ACM.pauseGame = pauseGame;
    ACM.resumeGame = resumeGame;
    ACM.isUserPaused = isPaused;
    ACM.gameSpeed = { get: speed, set: setSpeed, FAST: FAST };
    ACM.gameKeys = { get: keyFor, set: setKey, name: keyName, usable: usableKey, DEFAULTS: KEY_DEFAULTS };
})();
