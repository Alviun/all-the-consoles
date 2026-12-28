// ******************************************************************************************
// FILE: mpNewGame.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   A multiplayer game is chosen from the start: a
//   "Multiplayer" button in the main menu, under New, opens the same new-game
//   setup as New with a Multiplayer section at the top of Game Options
//   (Create a room or Join a room) and "Multiplayer (Beta)" as the window
//   title. New starts a singleplayer game and its setup has no Multiplayer
//   section. The button triggers New's own click handler (vanilla's and
//   TAG's toggleMainMenu bind it), so both menus start the game the same
//   way; a GameManager.startNewGame wrapper records which button asked.
//   Company name, player name, sex and look stay in the same Company Details
//   form and are each player's own choice.
//
//   Create with Free pace sets Rival Studios to Off (see defaultRivals); a
//   New Year sync room shares its AI studios (rivals.js, shared studios).
//   Create: room code (a new one is filled in), optional password and the
//   room's mode (New Year sync or Free pace). The new company joins right
//   after it exists, and its settings become the room's (the relay keeps the
//   first joiner's cfg, multiplayer.js cfgOf).
//   Join: the open rooms as cards (mpLobby.js), then room code and password
//   for a room that is not listed; Check room (also run on its own when the
//   fields change, and when a card is picked) reads the room's settings with
//   ACM.mp.peek and sets Game Length, Platform Set (a custom roster
//   included), Pirate Mode and Rival Studios to them, locked, so every studio
//   in the room runs the same calendar and market. Those four rows are
//   hidden while Join is shown, since the player cannot change them there;
//   the info line and the room's card show the values. The company joins right after it exists.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    var LOCKABLE = ["#gameLengthSelection", "#acPlatformSetSelection", "#pirateModeSelection", "#acRivalsSelection"];
    var locked = false;
    var lastInfo = null;       // roominfo of the last successful check
    var checkTimer = null;
    var menuPending = false;   // the Multiplayer button is starting the game
    var mpMode = false;        // the game being set up is a multiplayer game
    var titleText = null;      // the setup window's own title, restored for New
    var shownMode = "";        // "create" or "join": the mode the fields show
    var fields = { create: { code: "", pw: "" }, join: { code: "", pw: "" } };
    var codeTyped = false;     // the create code was typed, not generated
    var checking = "";         // the join code a room check is running for
    var pwRefused = "";        // the join code the room refused the password for
    var launchAfterCheck = ""; // Continue asked for this join code: start once its check passes

    function mp() { return (window.ACM && ACM.mp) || null; }
    function store() { try { var s = GDT.getDataStore("allconsoles2026"); if (!s.settings) s.settings = {}; return s; } catch (e) { return null; } }
    function serverAddress() { var s = store(), m = mp(); return (s && s.settings["mp-server"]) || (m && m.DEFAULT_SERVER) || ""; }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

    function action() { var $s = $("#acMpNgAction"); return mpMode && $s.length ? $s.val() : "off"; }

    function setInfo(text, cls) {
        $("#acMpNgInfo").attr("class", "acMpNgInfo" + (cls ? " " + cls : "")).text(text || "");
    }

    function unlock() {
        if (!locked) return;
        locked = false;
        for (var i = 0; i < LOCKABLE.length; i++) $(LOCKABLE[i]).prop("disabled", false);
    }

    // The room's creator alone picks Game Length, Pirate Mode, Platform Set
    // and Rival Studios, so every studio in the room plays the same calendar
    // and market. Join a room locks them from the
    // moment it is picked, before any room has been read, and they stay
    // locked whatever the check says; only Create a room unlocks them. The
    // rows themselves are hidden under Join (showRoomRows).
    function lock() {
        for (var i = 0; i < LOCKABLE.length; i++) $(LOCKABLE[i]).prop("disabled", true);
        locked = true;
    }

    // Everything after the Multiplayer section in Game Options is the four
    // options the room decides and their notes (vanilla's Game Length and
    // Pirate Mode, the mod's Platform Set and Rival Studios).
    function showRoomRows(show) {
        $("#acMpNgBox").nextAll().toggleClass("acMpNgJoinHidden", !show);
    }
    function lobby() { return (window.ACM && ACM.mpLobby) || null; }
    function setPicked(code) { var l = lobby(); if (l) l.setPicked(code); }

    // The player's own values while Join shows a room's, put back when the
    // player switches to Create a room.
    var ownCfg = null;
    function saveOwnCfg() {
        var $ps = $("#acPlatformSetSelection");
        ownCfg = { len: $("#gameLengthSelection").val(), pirate: $("#pirateModeSelection").val(), rivals: $("#acRivalsSelection").val(),
                   set: $ps.val(), custom: window._acPlatformSetCustomNames ? window._acPlatformSetCustomNames.slice() : null,
                   customLabel: $ps.find('option[value="custom"]').text() };
    }
    function restoreOwnCfg() {
        if (!ownCfg) return;
        try {
            $("#gameLengthSelection").val(ownCfg.len);
            $("#pirateModeSelection").val(ownCfg.pirate);
            window._acPiracyDropdown = ownCfg.pirate;
            if (ACM.syncPirateDescription) ACM.syncPirateDescription();
            if ($("#acRivalsSelection").length) $("#acRivalsSelection").val(ownCfg.rivals);
            var $ps = $("#acPlatformSetSelection");
            if ($ps.length) {
                window._acPlatformSetCustomNames = ownCfg.custom;
                if (ownCfg.customLabel) $ps.find('option[value="custom"]').text(ownCfg.customLabel);
                $ps.val(ownCfg.set);
                $ps.data("acPrev", ownCfg.set);
                window._acPlatformSetDropdown = ownCfg.set;
                if (ACM.syncPlatformSetDesc) ACM.syncPlatformSetDesc();
            }
        } catch (e) {}
        ownCfg = null;
    }

    function optionText(sel, val) {
        var $o = $(sel).find('option[value="' + val + '"]');
        return $o.length ? $.trim($o.text()) : String(val);
    }

    // Sets the four options to the room's values and locks them.
    function applyRoomCfg(cfg) {
        if (!cfg) return;
        try {
            if (cfg.len != null && $('#gameLengthSelection option[value="' + String(cfg.len) + '"]').length) $("#gameLengthSelection").val(String(cfg.len));
            var $ps = $("#acPlatformSetSelection");
            if (cfg.set && $ps.length && $ps.find('option[value="' + cfg.set + '"]').length) {
                if (cfg.set === "custom" && cfg.custom && cfg.custom.length) {
                    window._acPlatformSetCustomNames = cfg.custom.slice();
                    $ps.find('option[value="custom"]').text("Custom ({0})".localize().format(cfg.custom.length));
                }
                $ps.val(cfg.set);
                $ps.data("acPrev", cfg.set);
                window._acPlatformSetDropdown = cfg.set;
                if (ACM.syncPlatformSetDesc) ACM.syncPlatformSetDesc();
            }
            if (cfg.pirate && $('#pirateModeSelection option[value="' + cfg.pirate + '"]').length) {
                $("#pirateModeSelection").val(cfg.pirate);
                window._acPiracyDropdown = cfg.pirate;
                if (ACM.syncPirateDescription) ACM.syncPirateDescription();
            }
            if (cfg.rivals && $("#acRivalsSelection").length) $("#acRivalsSelection").val(cfg.rivals);
        } catch (e) {}
        lock();
    }

    // The room's settings in one line: under Join a room the option rows are
    // hidden, so this line (with the picked card) is where the player sees
    // them. Game Length without vanilla's note in parentheses.
    function describe(info) {
        var cfg = info.cfg || {};
        var parts = [];
        parts.push((cfg.mode === "sync" ? "New Year sync" : "Free pace").localize());
        if (cfg.len != null) parts.push(optionText("#gameLengthSelection", String(cfg.len)).replace(/\s*\([^)]*\)\s*$/, ""));
        if (cfg.set) parts.push(cfg.set === "custom" && cfg.custom ? "Custom ({0})".localize().format(cfg.custom.length) : optionText("#acPlatformSetSelection", cfg.set));
        if (cfg.rivals) parts.push("Rival Studios".localize() + " " + (cfg.rivals === "off" ? "Off" : "On").localize());
        if (cfg.pirate) parts.push("Pirate Mode".localize() + " " + (cfg.pirate === "realistic" ? "Light" : cfg.pirate === "off" ? "Off" : "On").localize());
        parts.push((info.players === 1 ? "1 studio" : "{0} studios").localize().format(info.players || 0));
        return parts.join(" · ");
    }

    // Join reads the room and fills in its settings. Create checks only a
    // code the player typed (a generated one is one of 31^6), and without the
    // password: every peek with a wrong or missing key counts towards the
    // relay's five-per-minute lockout on a locked room.
    function checkRoom() {
        var m = mp(), a = action();
        if (!m || a === "off") return;
        if (checkTimer) { clearTimeout(checkTimer); checkTimer = null; }
        var code = $.trim($("#acMpNgCode").val()).toUpperCase();
        if (a === "create") {
            if (!codeTyped || code.length < 3) { setInfo("", ""); return; }
            m.peek(serverAddress(), code, "", function (errC, infoC) {
                if (action() !== "create" || $.trim($("#acMpNgCode").val()).toUpperCase() !== code) return;
                if (!errC && infoC && infoC.exists) {
                    setInfo("Room {0} already exists. Press New code for a room of your own, or pick Join a room to join it.".localize().format(code), "acMpNgWarn");
                } else setInfo("", "");
            });
            return;
        }
        // The lead line already asks for the code; the reminder comes back
        // as an error only when Continue is pressed without one.
        if (code.length < 3) { setInfo("", ""); return; }
        setInfo("Checking room {0}…".localize().format(code), "");
        var pw = $("#acMpNgPw").val();
        checking = code;
        pwRefused = "";
        m.peek(serverAddress(), code, pw, function (err, info) {
            if (checking === code) checking = "";
            if (action() !== "join" || $.trim($("#acMpNgCode").val()).toUpperCase() !== code) return;
            lastInfo = null;
            // Every failure keeps the options locked: a joiner never picks them,
            // and Continue waits for a room that exists and lets the studio in.
            // A card picked in the list loses its mark again, and a launch
            // Continue asked for waits for the next press.
            var fail = function (text) { setPicked(""); launchAfterCheck = ""; setInfo(text, "acMpNgErr"); };
            if (err) { fail(err); return; }
            if (!info.exists) {
                fail("No room {0}. Check the code with your friend, or pick Create a room to start one.".localize().format(code));
                return;
            }
            if (!info.ok) {
                pwRefused = code;
                if (info.reason === "bad_password" && pw) { fail("Wrong password for room {0}.".localize().format(code)); return; }
                // No password typed yet: ask for it rather than report an error.
                launchAfterCheck = "";
                askPassword(code);
                return;
            }
            var max = m.MAX_STUDIOS || 4;
            if (typeof info.players === "number" && info.players >= max) {
                fail("Room {0} is full: {1} studios already play there.".localize().format(code, max));
                return;
            }
            var vr = typeof m.versionRefusal === "function" ? m.versionRefusal(info, code) : "";
            if (vr) { fail(vr); return; }
            lastInfo = info;
            lastInfo.code = code;
            applyRoomCfg(info.cfg);
            // A typed code of a listed room marks its card too.
            setPicked(code);
            setInfo("Room {0}: {1}".localize().format(code, describe(info)), "acMpNgOk");
            // Continue pressed before the check passed (a password typed and
            // Continue straight away): start now, as a second press would.
            // Not while the main menu is up (the back button) or the view has
            // gone.
            if (launchAfterCheck === code) {
                launchAfterCheck = "";
                setTimeout(function () {
                    if (!$("#acMpNgRow:visible").length || $("#mainMenu:visible").length) return;
                    try { UI.closeNewGameView(); } catch (eL) {}
                }, 0);
            }
        });
    }

    function scheduleCheck() {
        if (checkTimer) clearTimeout(checkTimer);
        checkTimer = setTimeout(function () { checkTimer = null; checkRoom(); }, 700);
    }

    // The AI rival studios: in a New Year sync room every game in the room
    // runs the same studios (rivals.js, shared studios), so they stay as the
    // player set them. In a Free pace room each game would run its own, and
    // the same names would carry different fans, games and fates for every
    // player, so picking Free pace sets Rival Studios to Off once; New Year
    // sync or Multiplayer off brings the earlier choice back. Join takes the
    // room's own value (applyRoomCfg).
    var rivalsBefore = null;
    function defaultRivals(a) {
        var $r = $("#acRivalsSelection");
        if (!$r.length) return;
        var free = a === "create" && $("#acMpNgSync").val() === "free";
        if (free && rivalsBefore === null) { rivalsBefore = $r.val(); $r.val("off"); }
        else if (!free && a !== "join" && rivalsBefore !== null) { $r.val(rivalsBefore); rivalsBefore = null; }
    }

    // Labels and the lead line per mode: the two used to share "Room code"
    // and "Room password (optional)", and the generated code stayed in the
    // field after switching to Join, so joining looked like creating.
    var TEXT = {
        create: { lead: "You host a new room. Share its code with up to three friends: they press Multiplayer in the main menu and pick Join a room.",
                  code: "Room code to share", pw: "Room password (optional)", pwHint: "Friends need the same password to get in." },
        join:   { lead: "Pick an open room, or type the code a friend shared with you below the list. The room decides game length, platform set, rivals and pirate mode.",
                  code: "Friend's room code", pw: "Room password (if the room has one)", pwHint: "" }
    };

    // Selected: vanilla orange, TAG's blue primary (its accent; TAG paints
    // orangeButton white). The other: vanilla white, TAG light (dark grey
    // in TAG dark).
    function setTabs(a) {
        $("#acMpNgTabs .acMpNgTab").each(function () {
            var on = $(this).attr("data-act") === a;
            $(this).toggleClass("orangeButton btn-tm-action-primary acMpNgTabOn", on).toggleClass("whiteButton btn-tm-action-light", !on);
        });
    }

    function updateRow() {
        var a = action();
        defaultRivals(a);
        // Each mode keeps its own code and password. Join locks and hides the
        // room's four options straight away (the info line shows the room's
        // values once read); leaving Join gives the player's own values back.
        if (a !== shownMode) {
            if (shownMode === "create" || shownMode === "join") {
                fields[shownMode].code = $("#acMpNgCode").val();
                fields[shownMode].pw = $("#acMpNgPw").val();
            }
            if (shownMode === "join") {
                unlock();
                restoreOwnCfg();
                showRoomRows(true);
                if (lobby()) lobby().unmount();
            }
            if (a === "create" || a === "join") {
                $("#acMpNgCode").val(fields[a].code);
                $("#acMpNgPw").val(fields[a].pw);
            }
            lastInfo = null;
            launchAfterCheck = "";
            if (a === "join") { saveOwnCfg(); lock(); }
            shownMode = a;
        }
        // The options panel outlives the view (vanilla reuses #newGameView),
        // so a later Multiplayer setup comes back here in Join with the list
        // taken down at the last launch.
        if (a === "join") {
            showRoomRows(false);
            if (lobby() && !lobby().isMounted()) lobby().mount($("#acMpNgRooms"), { server: serverAddress(), onPick: pickRoom, picked: lastInfo ? lastInfo.code : "" });
        }
        setTabs(a);
        var t = TEXT[a];
        if (t) {
            $("#acMpNgLead").text(t.lead.localize());
            $("#acMpNgCodeLabel").text(t.code.localize());
            $("#acMpNgPwLabel").text(t.pw.localize());
            $("#acMpNgPwHint").text(t.pwHint ? t.pwHint.localize() : "").toggle(!!t.pwHint);
        }
        $("#acMpNgBox").toggle(a !== "off");
        if (a !== "off") startNow();
        $("#acMpNgCreateOnly, #acMpNgCodeBtns, #acMpNgRivalNote").toggle(a === "create");
        $("#acMpNgCheck, #acMpNgRooms").toggle(a === "join");
        if (a === "create") updateListRow();
        if (a === "create" && !$.trim($("#acMpNgCode").val())) {
            var m = mp();
            if (m) { $("#acMpNgCode").val(m.newRoomCode()); codeTyped = false; }
        }
        if (a !== "join") {
            unlock();
            setInfo("", "");
            if (a === "create") scheduleCheck();
        }
        else if (!lastInfo) scheduleCheck();
    }

    // ── Playing now ────────────────────────────────────────────────
    // A small board under the Create/Join buttons: Game Dev Tycoon players
    // on Steam right now, players of the mod known to be playing (studios
    // online in rooms plus players who share statistics, a lower bound, so
    // shown with a "+") and the studios online in multiplayer rooms. The
    // relay answers GET /now (multiplayer.js ACM.mp.now). Asked when the
    // section opens and every NOW_EVERY_MS while it is on screen; the numbers
    // count up to each new answer. Hidden until the first answer, and a
    // number the relay does not have (Steam unreachable) leaves its cell out.
    var NOW_EVERY_MS = 60000, NOW_COUNT_MS = 900;
    var nowTimer = null, nowPulse = null, nowShown = {};
    function nowBoardHtml() {
        nowShown = {};
        var cell = function (k, label, tip) {
            return '<div class="acMpNowCell" data-k="' + k + '" title="' + esc(tip) + '"><b>0</b><small>' + esc(label) + '</small></div>';
        };
        return '<div id="acMpNow" class="acMpNow" style="display:none">' +
            '<div class="acMpNowDown" style="display:none"></div>' +
            '<div class="acMpNowHead"><span class="acMpNowDot"></span>' + esc("Playing now".localize()) + '</div>' +
            '<div class="acMpNowCells">' +
            cell("gdt", "Game Dev Tycoon", "Game Dev Tycoon players on Steam right now, with or without mods.".localize()) +
            cell("acm", "All the Consoles", "Players of All the Consoles known to be playing now: studios online in multiplayer rooms and players who share statistics. There are more.".localize()) +
            cell("mp", "Multiplayer".localize(), "Studios online in multiplayer rooms right now.".localize()) +
            '</div></div>';
    }
    function nowNumber(n) {
        n = Math.max(0, Math.round(n));
        if (n >= 10000) { try { return UI.getShortNumberString(n); } catch (e) {} }
        return String(n);
    }
    function countTo($b, key, target, plus) {
        var from = nowShown[key] || 0, t0 = Date.now();
        nowShown[key] = target;
        var step = function () {
            if (!$b.closest("body").length) return;
            var p = Math.min(1, (Date.now() - t0) / NOW_COUNT_MS);
            var e = 1 - Math.pow(1 - p, 3);
            $b.text(nowNumber(from + (target - from) * e) + (plus ? "+" : ""));
            if (p < 1) setTimeout(step, 30);
        };
        step();
    }
    function showNow(d) {
        var $board = $("#acMpNow");
        if (!$board.length) return;
        var vals = { gdt: d.gdt, acm: d.acm, mp: d.mp };
        for (var k in vals) {
            if (!vals.hasOwnProperty(k)) continue;
            var v = vals[k], $cell = $board.find('.acMpNowCell[data-k="' + k + '"]');
            var has = typeof v === "number" && isFinite(v);
            $cell.toggle(has);
            if (has && v !== nowShown[k]) countTo($cell.find("b"), k, v, k === "acm");
        }
        $board.find(".acMpNowDown").hide();
        $board.find(".acMpNowHead, .acMpNowCells").show();
        $board.show();
        if (!nowPulse && typeof TweenMax !== "undefined") {
            try { nowPulse = TweenMax.to($board.find(".acMpNowDot")[0], 0.9, { opacity: 0.25, repeat: -1, yoyo: true }); } catch (e) {}
        }
    }
    // The server is down for the day: the board says until when instead.
    function showDown(text) {
        var $board = $("#acMpNow");
        if (!$board.length) return;
        $board.find(".acMpNowHead, .acMpNowCells").hide();
        $board.find(".acMpNowDown").text(text).show();
        $board.show();
    }
    function fetchNow() {
        var m = mp();
        if (!m || typeof m.now !== "function") return;
        m.now(serverAddress(), function (err, d) {
            if (err === "down") showDown(m.downText(d.until));
            else if (!err && d) showNow(d);
        });
    }
    function startNow() {
        if (nowTimer) return;
        fetchNow();
        nowTimer = setInterval(function () {
            var row = document.getElementById("acMpNgRow");
            if (!row || !row.offsetWidth) { stopNow(); return; }
            fetchNow();
        }, NOW_EVERY_MS);
    }
    function stopNow() {
        if (nowTimer) { clearInterval(nowTimer); nowTimer = null; }
        if (nowPulse) { try { nowPulse.kill(); } catch (e) {} nowPulse = null; }
    }

    function copyText(text) {
        try {
            if (window.ACM && typeof ACM.mpClipboard === "function") return ACM.mpClipboard(String(text)) !== false;
            require("nw.gui").Clipboard.get().set(String(text), "text");
            return true;
        } catch (e) { return false; }
    }

    // The options rows outlive the view (vanilla reuses #newGameView), so a
    // New after a Multiplayer setup takes the section out again and gives
    // Rival Studios back the value it had before multiplayer switched it off.
    function removeRow() {
        if (!$("#acMpNgRow").length) return;
        stopNow();
        unlock();
        if (shownMode === "join") restoreOwnCfg();
        showRoomRows(true);
        if (lobby()) lobby().unmount();
        if (rivalsBefore !== null && $("#acRivalsSelection").length) $("#acRivalsSelection").val(rivalsBefore);
        rivalsBefore = null;
        lastInfo = null;
        shownMode = "";
        $("#acMpNgRow, #acMpNgBox").remove();
    }

    function setTitle(multi) {
        var $t = $("#newGameView").children(".windowTitle").first();
        if (!$t.length) return;
        if (titleText === null) titleText = $t.text();
        $t.text(multi ? "Multiplayer".localize() + " (" + "Beta".localize() + ")" : titleText);
    }

    function buildRow() {
        if ($("#acMpNgRow").length) return true;
        // Rival Studios is switched off when the section opens, so its row
        // has to exist first (another onOpen in the chain adds it).
        if (!$("#acRivalsSelection").length) return false;
        // First in Game Options: the room decides the rows below it.
        var $first = $("#gameLengthSelection").closest(".centeredButtonWrapper");
        if (!$first.length) return false;
        rivalsBefore = null;
        shownMode = "";
        fields = { create: { code: "", pw: "" }, join: { code: "", pw: "" } };
        codeTyped = false;
        var $row = $('<div class="centeredButtonWrapper" id="acMpNgRow"></div>');
        // The choice is two buttons (the selected one orange, the other
        // white, the game's own active/inactive pair): in a dropdown, Join
        // looked like one more setting under Create. The select stays,
        // hidden, as the value the buttons set; the launch code and the
        // autopilot probes read and set it.
        var $sel = $("<select>").attr("id", "acMpNgAction").hide();
        $sel.append($("<option>").attr("value", "create").text("Create a room".localize()));
        $sel.append($("<option>").attr("value", "join").text("Join a room".localize()));
        var tab = function (act, label) {
            return '<button class="acMpNgTab baseButton btn-tm-action" data-act="' + act + '">' + esc(label.localize()) + '</button>';
        };
        $row.append("<br>").append($("<h2>").text("Room".localize()))
            .append('<div id="acMpNgTabs">' + tab("create", "Create a room") + tab("join", "Join a room") + '</div>')
            .append($sel)
            .append(nowBoardHtml());
        var s = store();
        var mode = (s && s.settings["mp-mode"]) || "sync";
        var small = "baseButton whiteButton btn-tm-action btn-tm-action-light acMpNgSmall";
        var $box = $('<div id="acMpNgBox">' +
            '<div id="acMpNgLead" class="acMpNgLead"></div>' +
            '<div id="acMpNgRooms"></div>' +
            '<div id="acMpNgCodeLabel" class="acMpNgLabel"></div>' +
            '<input type="text" id="acMpNgCode" maxlength="16" spellcheck="false">' +
            '<div id="acMpNgCodeBtns"><button id="acMpNgNew" class="' + small + '">' + esc("New code".localize()) + '</button>' +
            '<button id="acMpNgCopy" class="' + small + '">' + esc("Copy code".localize()) + '</button></div>' +
            '<div id="acMpNgPwLabel" class="acMpNgLabel"></div>' +
            '<input type="text" id="acMpNgPw" maxlength="64" spellcheck="false" autocomplete="off">' +
            '<div id="acMpNgPwHint" class="acMpNgHint"></div>' +
            '<div id="acMpNgCreateOnly">' +
            '<label id="acMpNgListRow" class="acMpNgListRow"><input type="checkbox" id="acMpNgList"> <span>' + esc("List this room for other players".localize()) + '</span></label>' +
            '<div id="acMpNgListHint" class="acMpNgHint"></div>' +
            '<div class="acMpNgLabel">' + esc("Mode".localize()) + '</div>' +
            '<select id="acMpNgSync"><option value="sync">' + esc("New Year sync".localize()) + '</option><option value="free">' + esc("Free pace".localize()) + '</option></select>' +
            '<div class="acMpNgHint">' + esc("New Year sync: nobody starts a new year before everyone in the room has reached it. Free pace: everyone plays at their own speed.".localize()) + '</div></div>' +
            '<div><button id="acMpNgCheck" class="' + small + '">' + esc("Check room".localize()) + '</button></div>' +
            '<div id="acMpNgInfo" class="acMpNgInfo"></div>' +
            '<div id="acMpNgRivalNote" class="acMpNgHint">' + esc("In a New Year sync room every studio plays against the same AI rival studios. In a Free pace room each game runs its own, so Rival Studios starts off there.".localize()) + '</div>' +
            '</div>');
        $first.before($row);
        $row.after($box);
        $box.find("#acMpNgSync").val(mode).on("change", function () {
            var s2 = store();
            if (s2) { s2.settings["mp-mode"] = $(this).val(); try { DataStore.saveSettings(); } catch (e) {} }
            defaultRivals(action());
        });
        $sel.on("change", updateRow);
        $row.find(".acMpNgTab").on("click", function (e) {
            e.preventDefault();
            var act = $(this).attr("data-act");
            if (act === action()) return;
            try { Sound.click(); } catch (eS) {}
            $sel.val(act).trigger("change");
        });
        $box.find("#acMpNgNew").on("click", function (e) {
            e.preventDefault();
            var m = mp();
            if (!m) return;
            $("#acMpNgCode").val(m.newRoomCode());
            codeTyped = false;
            setInfo("", "");
        });
        $box.find("#acMpNgCopy").on("click", function (e) {
            e.preventDefault();
            var $b = $(this), code = $.trim($("#acMpNgCode").val()).toUpperCase();
            if (!code) return;
            $b.text((copyText(code) ? "Copied" : "Copy failed").localize());
            setTimeout(function () { $b.text("Copy code".localize()); }, 1500);
        });
        // The new-game form's own key handling (and the mod's shortcuts)
        // stays out of these fields; ESC still closes the view.
        $box.find("input[type=text]").on("keydown keyup keypress", function (e) { if (e.keyCode !== 27) e.stopPropagation(); })
            .on("input change", function () {
                // A changed code or password needs a new check; the options
                // stay locked meanwhile. A new code reads the room on its own
                // and unmarks the card; a password is checked only on Check
                // room or Continue, since a half-typed one would count as a
                // wrong password towards the relay's lockout.
                if (action() === "join") {
                    lastInfo = null; pwRefused = ""; launchAfterCheck = "";
                    if (this.id === "acMpNgCode") { setPicked(""); scheduleCheck(); }
                }
                else if (this.id === "acMpNgCode") { codeTyped = true; scheduleCheck(); }
            });
        $box.find("#acMpNgCheck").on("click", function (e) { e.preventDefault(); checkRoom(); });
        $box.find("#acMpNgList").on("change", function () {
            var s3 = store();
            if (s3 && !this.disabled) { s3.settings["mp-list"] = !!this.checked; try { DataStore.saveSettings(); } catch (e) {} }
        });
        updateRow();
        return true;
    }

    // ── Room list (mpLobby.js) ────────────────────────────────────────
    // Create: "List this room for other players" (setting mp-list, on by
    // default). A room with a password can be listed too: it shows a
    // Password tag, and only players who know the password get in.
    function listWanted() { var s = store(); return !(s && s.settings["mp-list"] === false); }
    function updateListRow() {
        var $c = $("#acMpNgList");
        if (!$c.length) return;
        $c.prop("disabled", false).prop("checked", listWanted());
        $("#acMpNgListHint").text("Anyone can find it under Join a room. With a password, only players who know it get in.".localize());
    }
    // Join: a room picked in the list (mpLobby.js, mounted in #acMpNgRooms)
    // is read like a typed code: settings filled in and locked, then
    // Continue. A room with a password is not read before the password is
    // typed: every read with a missing or wrong key counts towards the
    // relay's lockout (five per minute).
    function pickRoom(code, entry) {
        if (!$("#acMpNgRow").length) return;
        if (action() !== "join") $("#acMpNgAction").val("join").trigger("change");
        $("#acMpNgCode").val(code);
        $("#acMpNgPw").val("");
        if (fields && fields.join) { fields.join.code = code; fields.join.pw = ""; }
        lastInfo = null;
        pwRefused = "";
        launchAfterCheck = "";
        if (entry && entry.locked) {
            if (checkTimer) { clearTimeout(checkTimer); checkTimer = null; }
            askPassword(code);
            return;
        }
        checkRoom();
    }
    function askPassword(code) {
        setInfo("Type the password for room {0} and press Continue.".localize().format(code), "acMpNgWarn");
        try { var pw = $("#acMpNgPw")[0]; pw.scrollIntoView(false); pw.focus(); } catch (e) {}
    }

    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        if (selector === "#newGameView" && opts) {
            var _orig = opts.onOpen;
            opts.onOpen = function () {
                if (_orig) { try { _orig.apply(this, arguments); } catch (e) {} }
                try { setTitle(mpMode); } catch (eT) {}
                if (!mpMode) { try { removeRow(); } catch (eR) {} return; }
                // The Rival Studios row is added by another onOpen in this
                // chain whose order is not fixed, so the row is placed once
                // that one exists.
                var tries = 0;
                (function place() {
                    var ok = false;
                    try { ok = buildRow(); } catch (e) {}
                    if (!ok && ++tries < 20) setTimeout(place, 100);
                    else if (ok) { try { updateRow(); } catch (e2) {} }
                })();
            };
        }
        return original(selector, opts);
    }, "mpNewGameUI");

    // Read before vanilla closes the view; join once the company exists and
    // the other launch patches (platform set, rivals, piracy) have run.
    //
    // A player who has played before first gets vanilla's "use previously
    // gained hints" question: closeNewGameView then only opens that dialog,
    // and the dialog calls it again once answered. The room is read on that
    // second call. Reading it on the first one joined 1.5 s later with the
    // placeholder company and the default options (the company already
    // exists from startNewGame), and cleared the password field before the
    // real launch.
    // The room shows each studio by its company name, so a multiplayer setup
    // does not start on vanilla's placeholders. Measured in codeNw.js: the
    // company field starts as "Company Name", and the player field as
    // PlatformShim.getUserName(), which on PC is the fixed "Player" (not the
    // Steam or Windows name; "Player Name" only when that is empty). The
    // form is the clone in .simplemodal-data; the template with the same ids
    // stays hidden in the page.
    function isPlaceholder(v, list) {
        for (var i = 0; i < list.length; i++) if (v === list[i] || v === list[i].localize()) return true;
        return !v;
    }
    function checkNames() {
        var $form = $(".simplemodal-data");
        var $co = $form.find("#companyName"), $pl = $form.find("#playerName");
        if (!$co.length || !$pl.length) return true;
        var co = $.trim($co.val()), pl = $.trim($pl.val());
        var $bad = null, msg = "";
        if (isPlaceholder(co, ["Company Name"])) {
            $bad = $co; msg = "Pick a name for your studio. The other studios in the room see it.".localize();
        } else if (isPlaceholder(pl, ["Player", "Player Name"])) {
            $bad = $pl; msg = "Type your player name.".localize();
        }
        $form.find(".acMpNameErr").remove();
        if (!$bad) return true;
        $('<div class="acMpNameErr"></div>').text(msg).insertAfter($bad);
        $form.off("input.acMpName").on("input.acMpName", "#companyName, #playerName", function () { $form.find(".acMpNameErr").remove(); });
        try { $bad[0].focus(); $bad[0].select(); } catch (eF) {}
        return false;
    }

    ACM.patch(UI, "closeNewGameView", function (original) {
        var a = action();
        var $code = $("#acMpNgCode");
        if (a !== "off") {
            if (!checkNames()) return;
            var typed = $.trim($code.val()).toUpperCase().replace(/[^A-Z0-9]/g, "");
            if (a === "create" && typed.length < 3 && mp()) { typed = mp().newRoomCode(); $code.val(typed); }
            // A multiplayer setup never starts without a room (only Join can
            // get here: Create fills in a new code).
            if (typed.length < 3) {
                setInfo("Pick an open room or type the code your friend shared.".localize(), "acMpNgErr");
                try { $("#acMpNgRow")[0].scrollIntoView(); } catch (eS) {}
                return;
            }
            // Join starts only into a room that was read and lets this studio
            // in (and whose settings the locked options now show). Continue
            // runs the check again, one at a time (the host may have created
            // the room since), except after a refused password: every wrong
            // or missing key counts towards the relay's lockout, so a new
            // attempt waits for a changed password or Check room.
            // When that check passes, the game starts without a second press
            // (launchAfterCheck), also when a check was already running.
            if (a === "join" && !(lastInfo && lastInfo.code === typed)) {
                if (pwRefused !== typed) {
                    launchAfterCheck = typed;
                    if (!checking) checkRoom();
                }
                try { $("#acMpNgInfo")[0].scrollIntoView(false); } catch (eS2) {}
                return;
            }
        }
        var launching = true;
        try { launching = !Knowledge.isPlayerKnowledgeAvailable() || !!GameManager.useKnowledgeAnswered; } catch (eK) {}
        if (!launching) return original();
        var pending = null;
        try {
            var code = $.trim($code.val()).toUpperCase().replace(/[^A-Z0-9]/g, "");
            if (a !== "off" && code.length >= 3) {
                pending = { room: code, password: $("#acMpNgPw").val(), mode: a === "create" ? $("#acMpNgSync").val() : null,
                            listed: a === "create" && $("#acMpNgList").is(":checked") };
                // The AI studios are shared in a New Year sync room: the
                // creator's choice, or the room's own setting for a joiner.
                var roomCfg = a === "join" && lastInfo && lastInfo.cfg;
                pending.shareAi = a === "create" ? pending.mode === "sync" : !!(roomCfg && roomCfg.mode === "sync" && roomCfg.ais);
                $("#acMpNgPw").val("");
                var s = store();
                if (s) { s.settings["mp-room"] = code; try { DataStore.saveSettings(); } catch (e) {} }
            }
        } catch (e0) {}
        original();
        // Before the company's first week, so every game in the room starts
        // the same studios from the room's code.
        try {
            if (pending && pending.shareAi && window.ACM && ACM.rivalShare && ACM.rivalsEnabled && ACM.rivalsEnabled()) ACM.rivalShare.begin(pending.room);
        } catch (eAi) {}
        unlock();
        if (lobby()) lobby().unmount();
        mpMode = false;
        if (pending) {
            setTimeout(function () {
                var m = mp();
                if (!m || !GameManager.company) return;
                var opts = pending.mode ? { mode: pending.mode, listed: !!pending.listed } : null;
                var res = m.join(serverAddress(), pending.room, pending.password, opts);
                if (!res.ok) {
                    try {
                        var n = new Notification({ header: "Multiplayer", text: res.error, type: "Default" });
                        n._acDescApplied = true;
                        GameManager.company.notifications.push(n);
                    } catch (e1) {}
                }
            }, 1500);
        }
    }, "mpNewGameLaunch");

    // ── Main menu button ──────────────────────────────────────────────
    // Under New, in the main menu (vanilla's ESC/menu dialog and TAG's
    // splash menu). It triggers New's own handler, which vanilla and TAG
    // rebind on every toggleMainMenu, so the game starts exactly as New
    // starts it; menuPending tells the startNewGame wrapper which button
    // asked. TAG: the button needs btn-tm-icon, because TAG's capture
    // listener on the splash swallows every click outside .btn-tm-icon, and
    // an iconContainer like TAG's own buttons (btn-purple-blue is a gradient
    // no other menu button uses).
    function ensureMenuButton() {
        var $menu = $("#mainMenu");
        if (!$menu.length || $menu.find(".acMpMenuButton").length) return;
        var $new = $menu.find(".newButton").first();
        if (!$new.length) return;
        var tag = typeof tagMod !== "undefined";
        var $b = $('<div class="acMpMenuButton selectorButton windowLargeOkButton mainMenuButton"></div>');
        $b.addClass(tag ? "btn-tm-icon btn-purple-blue" : "orangeButton");
        $b.attr("title", "Multiplayer".localize() + " (" + "Beta".localize() + ")");
        if (tag) $b.append('<div class="iconContainer"><img src="' + allconsoles2026_modPath + '/images/icons/multiplayer_menu.svg"></div>');
        $b.append(document.createTextNode("Multiplayer".localize()));
        $b.on("click", function () {
            var $n = $("#mainMenu .newButton").first();
            if (!$n.length) return;
            menuPending = true;
            try { $n.trigger("click"); } catch (e) {}
            menuPending = false;
        });
        if (tag) { $new.after($b); return; }
        // Vanilla's menu dialog has a fixed height: a full-width row pushed
        // Exit under the bottom edge behind a scroll bar (mpmenuprobe capture
        // 2026-10-07). New and Multiplayer share one row as half-width
        // buttons instead, the way Save and Load do.
        var $pair = $("<div></div>");
        $new.before($pair);
        // The space matches the whitespace between Save and Load in vanilla's
        // markup (inline-block buttons), so both rows line up.
        $pair.append($new.addClass("mainMenuButtonSmall")).append(document.createTextNode(" ")).append($b.addClass("mainMenuButtonSmall"));
        ACM.fitMenuLabel($b[0]);
    }

    function wrapStartNewGame() {
        if (typeof GameManager === "undefined" || typeof GameManager.startNewGame !== "function" || GameManager.startNewGame._acMp) return;
        var orig = GameManager.startNewGame;
        var wrapped = function () {
            mpMode = menuPending;
            return orig.apply(this, arguments);
        };
        wrapped._acMp = true;
        GameManager.startNewGame = wrapped;
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        wrapStartNewGame();
        try { ensureMenuButton(); } catch (e) {}
        // TAG replaces UI.toggleMainMenu at load; the wrap goes on top of
        // whichever version is in place now.
        if (UI.toggleMainMenu && !UI.toggleMainMenu._acMp) {
            var origToggle = UI.toggleMainMenu;
            UI.toggleMainMenu = function () {
                var r = origToggle.apply(this, arguments);
                try { ensureMenuButton(); } catch (e) {}
                return r;
            };
            UI.toggleMainMenu._acMp = true;
        }
    });
    // A loaded save is never a setup in progress.
    GDT.on(GDT.eventKeys.saves.loaded, function () { mpMode = false; });

    if (!window.ACM) window.ACM = {};
    // refreshNow: the autopilot's nowprobe asks again without waiting a minute.
    ACM.mpNewGame = { isMultiplayerSetup: function () { return mpMode; }, refreshNow: fetchNow };
})();
