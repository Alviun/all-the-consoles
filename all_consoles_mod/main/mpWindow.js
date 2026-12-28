// ******************************************************************************************
// FILE: mpWindow.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   The Multiplayer button in the mod's sidebar and the window it opens.
//   Two views: setup (server address, room code, password, Join) and, once in
//   a room, the room view (room code with Copy, the studios in the room and
//   the room chat); "Change room" brings the setup back. Transport and state
//   live in multiplayer.js (ACM.mp); this file is UI only.
//
// The button is appended last to #acSidebar. marketShare.js rebuilds the
// sidebar on screen transitions and calls window.acMpEnsureButton on its
// 3 s guard tick (the same hook rivals.js uses for its button). A red count
// on the button shows chat lines that arrived while the window was closed.
//
// A game is either multiplayer or singleplayer: rooms are
// created and joined from Game Options on the new game screen (mpNewGame.js)
// and a saved room reconnects on load. The button exists only in a save with
// a room, so a singleplayer save never shows it and cannot join one. Leave is
// two-step, because it turns the game into a singleplayer game for good.
//
// The window is a gdDialog on vanilla's .windowBorder/.windowTitle, which
// vanilla, the mod's dark mode and TAG (light and dark) all theme natively;
// multiplayer.css only adds layout, the status colours and the scrollbars.
// ─────────────────────────────────────────────────────────────────────────
(function () {
    "use strict";

    var STORE_KEY_SERVER = "mp-server";
    var STORE_KEY_ROOM = "mp-room";
    // The same three-figure glyph as the TAG main menu button (game-icons.net
    // "backup"), drawn in currentColor so it follows the theme.
    var ICON = '<svg class="acMpIcon" viewBox="0 0 512 512" width="22" height="22"><path fill="currentColor" d="M164.594 21.625c-.537.012-1.068.028-1.563.094-29.656 3.852-52.56 35.847-52.56 74.75 0 21.55 7.307 41.193 18.686 54.905-61.678 11.594-66.563 115.158-66.562 188.063h43.218l11.094 152.437h63.063L168.905 340.03h21.47l11.343 152.158h108.686l10.03-152.157h21.627l-9.907 151.845h63.063l10.53-152.438h40.28c0-73.107 1.407-178.78-65.967-189.218 10.89-13.646 18.093-32.734 18.093-53.75 0-41.496-26.52-74.75-59-74.75-2.03 0-4.43-.263-6.406 0-9.4 1.22-17.562 5.455-25.125 11.686 16.388 13.303 27.468 36.433 27.47 63.063 0 21.016-7.236 40.104-18.126 53.75 67.373 10.438 66 116.11 66 189.218h-21.94c.008-73.086 1.29-178.215-65.905-188.625 10.89-13.647 17.906-32.61 17.906-53.625 0-41.497-26.457-75-58.936-75-2.03 0-4.117-.262-6.094 0-29.657 3.85-52.813 36.095-52.813 75 0 21.547 7.373 40.788 18.75 54.5-61.514 11.563-66.318 114.874-66.343 187.75H126.25c-.002-72.905 4.322-176.47 66-188.063-11.38-13.712-18.687-33.356-18.688-54.906 0-26.575 11.138-49.632 27.438-63.064-9.148-7.425-19.896-11.687-31.53-11.687-1.525 0-3.267-.132-4.876-.095z"/></svg>';

    (function () {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.type = "text/css";
        link.href = allconsoles2026_modPath + "/main/multiplayer.css";
        document.head.appendChild(link);
    })();

    function mp() { return (window.ACM && ACM.mp) || null; }
    function store() { try { var s = GDT.getDataStore("allconsoles2026"); if (!s.settings) s.settings = {}; return s; } catch (e) { return null; } }
    function playClick() { try { createjs.Sound.play("clickSound"); } catch (e) {} }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function money(n) {
        n = n || 0;
        var sign = n < 0 ? "-" : "";
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return sign + "$" + UI.getShortNumberString(Math.abs(n)); } catch (e) {}
        return sign + "$" + Math.round(Math.abs(n));
    }
    function num(n) {
        try { if (typeof UI !== "undefined" && UI.getShortNumberString) return UI.getShortNumberString(n || 0); } catch (e) {}
        return String(Math.round(n || 0));
    }
    function pad2(n) { return (n < 10 ? "0" : "") + n; }
    function clock(ms) { var d = new Date(ms || Date.now()); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); }

    // node-webkit's clipboard (errorRecovery.js uses the same API). ACM.mpClipboard
    // replaces it in the autopilot probe so a test run never overwrites the
    // developer's clipboard.
    function copyText(text) {
        try {
            if (window.ACM && typeof ACM.mpClipboard === "function") return ACM.mpClipboard(String(text)) !== false;
            require("nw.gui").Clipboard.get().set(String(text), "text");
            return true;
        } catch (e) { return false; }
    }

    var STATE_LABEL = { idle: "Not connected", connecting: "Connecting…", joined: "Connected",
                        reconnecting: "Reconnecting…", error: "Error" };
    // Status classes shared by the sidebar dot and the window's status dot.
    function stateClass(st) {
        return st === "joined" ? "acMpOk" : (st === "connecting" || st === "reconnecting") ? "acMpBusy" : st === "error" ? "acMpErr" : "acMpIdle";
    }

    function securityText(level) {
        switch (level) {
            case "tls":    return { cls: "acMpSecOk",   text: "Encrypted (wss://).".localize() };
            case "tunnel": return { cls: "acMpSecOk",   text: "Encrypted by the Tailscale/WireGuard tunnel.".localize() };
            case "local":  return { cls: "acMpSecInfo", text: "Not encrypted: this computer only.".localize() };
            case "lan":    return { cls: "acMpSecInfo", text: "Not encrypted: fine on your own home network.".localize() };
            case "plain":  return { cls: "acMpSecWarn", text: "Not encrypted. Use a wss:// address for servers on the internet.".localize() };
            default:       return { cls: "acMpSecWarn", text: "Enter an address like wss://host:3966 or ws://192.168.0.10:3966.".localize() };
        }
    }

    // ── Sidebar button ────────────────────────────────────────────────
    function updateDot() {
        var btn = document.getElementById("acMpBtn");
        if (!btn) return;
        var m = mp();
        var st = m ? m.status() : { state: "idle" };
        var unread = m ? m.unreadChat() : 0;
        var cls = "acSidebarBtn " + stateClass(st.state) + (unread ? " acMpHasUnread" : "");
        if (btn.className !== cls) btn.className = cls;
        var badge = document.getElementById("acMpUnread");
        var label = unread > 9 ? "9+" : String(unread || "");
        if (badge && badge.textContent !== label) badge.textContent = label;
        var title = "Multiplayer".localize() + " (" + "Beta".localize() + ")" + (st.room ? " · " + st.room + " · " + (STATE_LABEL[st.state] || st.state).localize() : "") +
            (unread ? " · " + "{0} unread".localize().format(unread) : "");
        if (btn.title !== title) btn.title = title;
    }

    // True in a save with a room, while a session is live (a join refused
    // from the new game screen deletes the room but keeps the error state,
    // so the button stays to show why) and while the window is open.
    function inMultiplayer() {
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!co) return false;
        if (co.flags && co.flags.acMp) return true;
        if ($dlg) return true;
        var m = mp();
        return !!(m && m.status().state !== "idle");
    }

    function ensureButton() {
        var btn = document.getElementById("acMpBtn");
        if (!inMultiplayer()) {
            if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
            return;
        }
        var sidebar = document.getElementById("acSidebar");
        if (!sidebar) return;
        if (!btn) {
            btn = document.createElement("div");
            btn.id = "acMpBtn";
            btn.className = "acSidebarBtn acMpIdle";
            btn.innerHTML = ICON + '<div id="acMpDot"></div><div id="acMpUnread"></div>';
            btn.onclick = function () { playClick(); toggleWindow(); };
        }
        // Last in the column: rivals.js appends its button and widget on
        // its own schedule, so the order is re-asserted every tick.
        if (btn.parentNode !== sidebar || sidebar.lastChild !== btn) sidebar.appendChild(btn);
        updateDot();
    }
    window.acMpEnsureButton = ensureButton;

    // ── Window ────────────────────────────────────────────────────────
    var $dlg = null;
    var renderTimer = null;
    var showSetup = false;     // "Change room" while in a room
    var chatKey = "";          // what the chat log currently shows
    var viewKey = "";          // last rendered view, to re-centre on a change
    var leaveArmedAt = 0;      // first Leave click; a second one within LEAVE_ARM_MS leaves
    var LEAVE_ARM_MS = 4000;
    var LEAVE_WARNING = "Press Leave again to leave the room. This game then continues as a singleplayer game and cannot join a room again.";

    function leaveArmed() { return leaveArmedAt > 0 && Date.now() - leaveArmedAt < LEAVE_ARM_MS; }

    // The dialog keeps its top edge when its content grows, so switching
    // from the room view to the setup pushed the bottom off a 768-pixel
    // screen. Vertical centring by margin delta on the unzoomed .ui-dialog
    // (its rect is in real pixels even when uiScale zooms the content).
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

    function toggleWindow() {
        if ($dlg && $dlg.closest("body").length) { try { $dlg.dialog("close"); } catch (e) {} return; }
        openWindow();
    }

    function btn(cls, kind, label) {
        var k = kind === "orange" ? "orangeButton btn-tm-action" : kind === "danger" ? "deleteButton btn-tm-action btn-tm-action-danger" : "whiteButton btn-tm-action btn-tm-action-light";
        return '<button class="' + cls + ' baseButton ' + k + '">' + esc(label) + '</button>';
    }

    function openWindow() {
        var m = mp();
        if (!m || !inMultiplayer()) return;
        $("#acMpWindow").remove();
        var st = m.status();
        leaveArmedAt = 0;
        var s = store();
        var server = st.server || (s && s.settings[STORE_KEY_SERVER]) || m.DEFAULT_SERVER;
        var room = st.room || (s && s.settings[STORE_KEY_ROOM]) || "";
        showSetup = false;
        chatKey = "";
        viewKey = "";

        $dlg = $('<div id="acMpWindow" class="windowBorder" style="display:none;width:600px"></div>');
        $dlg.append('<div class="windowTitle smallerWindowTitle" style="text-align:center">' + esc("Multiplayer".localize() + " (" + "Beta".localize() + ")") + '</div>');
        var $b = $('<div class="acMpBody"></div>');
        $b.append('<div class="acMpStatus"></div>');

        // The room view keeps every action in this one row with small buttons:
        // vanilla's .baseButton is 180 x 50 px, and the full set of them made
        // the window taller than a 1080p screen.
        $b.append('<div class="acMpRoomBar"><span class="acMpLabelInline">' + esc("Room code".localize()) + '</span>' +
            '<span class="acMpRoomCode"></span>' + btn("acMpCopy acMpSmall", "white", "Copy code".localize()) +
            btn("acMpRoomPause acMpSmall", "white", "Pause room".localize()) +
            btn("acMpChange acMpSmall", "white", "Change room".localize()) + btn("acMpLeave acMpSmall", "danger", "Leave".localize()) + '</div>');

        var setup = '<div class="acMpSetup">' +
            '<div class="acMpLabel">' + esc("Server".localize()) + '</div>' +
            '<input type="text" class="acMpServer" spellcheck="false">' +
            '<div class="acMpSecurity"></div>' +
            '<div class="acMpLabel">' + esc("Room code".localize()) + '</div>' +
            '<div class="acMpRoomRow"><input type="text" class="acMpRoom" maxlength="16" spellcheck="false">' +
            btn("acMpNewCode acMpSmall", "white", "New code".localize()) + btn("acMpCopy acMpCopySetup acMpSmall", "white", "Copy code".localize()) + '</div>' +
            // A text field masked with -webkit-text-security rather than
            // type=password: TAG and the mod's dark mode style
            // input[type=text] only, so a password field would fall back to
            // an unthemed box.
            '<div class="acMpLabel">' + esc("Room password (optional)".localize()) + '</div>' +
            '<input type="text" class="acMpPassword" maxlength="64" spellcheck="false" autocomplete="off">' +
            '<div class="acMpHint">' + esc("A new room gets this password. Friends need the same one. Leave it empty to rejoin a room you are already in.".localize()) + '</div>' +
            '<div class="acMpLabel">' + esc("Mode".localize()) + '</div>' +
            '<select class="acMpMode"><option value="sync">' + esc("New Year sync".localize()) + '</option><option value="free">' + esc("Free pace".localize()) + '</option></select>' +
            '<div class="acMpHint">' + esc("Used when the room is new. New Year sync: nobody starts a new year before everyone in the room has reached it. Free pace: everyone plays at their own speed.".localize()) + '</div>' +
            '</div>';
        $b.append(setup);
        $b.append('<label class="acMpSteamRow"><input type="checkbox" class="acMpSteam"> <span class="acMpSteamText"></span></label>');
        $b.append('<label class="acMpSteamRow acMpCatchRow"><input type="checkbox" class="acMpCatch"> <span>' +
            esc("Catch up at 2.5× speed when more than a year behind (New Year sync)".localize()) + '</span></label>');
        $b.append('<div class="acMpButtons">' + btn("acMpJoin", "orange", "Join".localize()) + btn("acMpLeave", "danger", "Leave".localize()) + '</div>');
        $b.append('<div class="acMpMsg"></div>');
        $b.append('<div class="acMpPlayersHead"></div>');
        $b.append('<div class="acMpPlayers"></div>');
        // Publishing-deal form (mpDeals.js), outside the studio list so the
        // list's re-renders leave it alone.
        $b.append('<div class="acMpDealForm"></div>');
        $b.append('<div class="acMpChatWrap">' +
            '<div class="acMpLabel">' + esc("Chat".localize()) + '</div>' +
            '<div class="acMpChatLog"></div>' +
            '<div class="acMpChatRow"><input type="text" class="acMpChatInput" maxlength="300" spellcheck="false" placeholder="' + esc("Message the room".localize()) + '">' +
            btn("acMpSend acMpSmall", "orange", "Send".localize()) + '</div>' +
            '<div class="acMpChatMsg"></div>' +
            '</div>');
        $b.append('<div class="acMpHelp">' + esc("Multiplayer is in beta: rules may still change between updates. Up to four studios can share a room. Share the room code with friends, and the password if the room has one. The server address is filled in for you; change it only to play on your own server. Everyone plays their own company at their own pace; the room is saved with this game and reconnects when you load it. Leave takes this game out of multiplayer for good.".localize()) + '</div>');
        $dlg.append($b);

        $b.find(".acMpServer").val(server);
        $b.find(".acMpRoom").val(room);

        // The game's own key handlers (office arrow scroll, the mod's N/F5
        // shortcuts, ENTER notification dismissal) stay out of the fields;
        // ESC still reaches the dialog so it closes as usual. ENTER sends in
        // the chat field and joins everywhere else.
        $b.find("input[type=text]").on("keydown keyup keypress", function (e) {
            if (e.keyCode === 27) return;
            e.stopPropagation();
            if (e.type === "keydown" && e.keyCode === 13) {
                if ($(this).hasClass("acMpChatInput")) doSend(); else doJoin();
            }
        });
        $b.find(".acMpSteam").on("change", function () { m.setShowSteam(this.checked); render(); });
        $b.find(".acMpCatch").prop("checked", m.catchUp()).on("change", function () { m.setCatchUp(this.checked); });
        $b.find(".acMpRoomPause").on("click", function () { playClick(); var st0 = m.status(); m.pauseRoom(!st0.roomPaused); });
        // The studio list is rebuilt on every render, so the catalog link is
        // delegated. The history card (rivals.js) opens above this window.
        $b.on("click", ".acMpPeerGames", function () {
            playClick();
            var act = $(this).attr("data-act");
            if (act) {
                if (act === "bet") { if (window.ACM && ACM.mpRivalry) ACM.mpRivalry.openBet($(this).attr("data-id")); return; }
                if (act === "spy") { if (window.ACM && ACM.mpSpy) ACM.mpSpy.act(act, $(this).attr("data-id")); }
                else if (window.ACM && ACM.mpDeals) ACM.mpDeals.action(act, $(this).attr("data-id"), $b);
                render();
                recenter();
                return;
            }
            if (window.ACM && ACM.showPeerHistory) ACM.showPeerHistory($(this).attr("data-id"));
        });
        $b.on("acMpDealsChanged", function () { render(); recenter(); });
        var sStore = store();
        $b.find(".acMpMode").val((sStore && sStore.settings["mp-mode"]) || "sync").on("change", function () {
            var s2 = store();
            if (s2) { s2.settings["mp-mode"] = $(this).val(); try { DataStore.saveSettings(); } catch (e) {} }
        });
        $b.find(".acMpServer").on("input keyup change", function () { renderSecurity(); });
        $b.find(".acMpNewCode").on("click", function () { playClick(); $b.find(".acMpRoom").val(m.newRoomCode()); });
        $b.find(".acMpCopy").on("click", function () {
            playClick();
            var $btn = $(this);
            var code = $btn.hasClass("acMpCopySetup") ? $.trim($b.find(".acMpRoom").val()).toUpperCase() : m.status().room;
            if (!code) return;
            var ok = copyText(code);
            $btn.text((ok ? "Copied" : "Copy failed").localize());
            setTimeout(function () { $btn.text("Copy code".localize()); }, 1500);
        });
        $b.find(".acMpChange").on("click", function () { playClick(); showSetup = !showSetup; render(); });
        $b.find(".acMpJoin").on("click", function () { playClick(); doJoin(); });
        $b.find(".acMpLeave").on("click", function () {
            playClick();
            if (!leaveArmed()) {
                leaveArmedAt = Date.now();
                render();
                setTimeout(function () { if ($dlg && !leaveArmed()) { leaveArmedAt = 0; render(); } }, LEAVE_ARM_MS + 100);
                return;
            }
            leaveArmedAt = 0;
            showSetup = false;
            m.leave();
            // The save has no room any more: the window closes and the
            // button leaves the sidebar with it (onClose runs ensureButton).
            try { $dlg.dialog("close"); } catch (eC) {}
        });
        $b.find(".acMpSend").on("click", function () { playClick(); doSend(); });

        $("body").append($dlg);
        try { GameManager.pause(true); } catch (e) {}
        $dlg.gdDialog({ popout: true, close: true, zIndex: 7400, onClose: function () {
            if ($dlg) $dlg.remove();
            $dlg = null;
            try { m.setChatVisible(false); } catch (e3) {}
            leaveArmedAt = 0;
            ensureButton();
            try { GameManager.resume(true); } catch (e2) {}
        } });
        try { if (window.ACM && ACM.applyUiScaleToDialog) ACM.applyUiScaleToDialog($dlg); } catch (eU) {}
        m.setChatVisible(true);
        render();
    }

    function doJoin() {
        var m = mp();
        if (!m || !$dlg) return;
        var server = $.trim($dlg.find(".acMpServer").val());
        var room = $.trim($dlg.find(".acMpRoom").val()).toUpperCase();
        if (!room) { room = m.newRoomCode(); $dlg.find(".acMpRoom").val(room); }
        var s = store();
        if (s) { s.settings[STORE_KEY_SERVER] = server; s.settings[STORE_KEY_ROOM] = room; try { DataStore.saveSettings(); } catch (e) {} }
        var $pw = $dlg.find(".acMpPassword");
        var res = m.join(server, room, $pw.val(), { mode: $dlg.find(".acMpMode").val() });
        // The plaintext does not stay in the DOM once it has been hashed.
        $pw.val("");
        if (!res.ok) $dlg.find(".acMpMsg").attr("class", "acMpMsg acMpMsgErr").text(res.error);
        else showSetup = false;
        render();
    }

    function doSend() {
        var m = mp();
        if (!m || !$dlg) return;
        var $in = $dlg.find(".acMpChatInput");
        var why = m.sendChat($in.val());
        $dlg.find(".acMpChatMsg").text(why);
        if (!why) $in.val("");
    }

    function renderSecurity() {
        if (!$dlg) return;
        var m = mp();
        var sec = securityText(m ? m.security($dlg.find(".acMpServer").val()).level : "invalid");
        $dlg.find(".acMpSecurity").attr("class", "acMpSecurity " + sec.cls).text(sec.text);
    }

    // Rebuilt only when the log changed, so the player's scroll position and
    // a half-typed message survive the other re-renders.
    function renderChat(m) {
        var log = m.getChat();
        var last = log[log.length - 1];
        var key = log.length + "|" + (last ? last.at + last.text : "");
        if (key === chatKey) return;
        chatKey = key;
        var el = $dlg.find(".acMpChatLog")[0];
        if (!el) return;
        var atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 30;
        var html = "";
        for (var i = 0; i < log.length; i++) {
            var l = log[i];
            html += '<div class="acMpChatLine' + (l.mine ? " acMpChatMine" : "") + '">' +
                '<span class="acMpChatTime">' + clock(l.at) + '</span>' +
                (l.mine ? "" : '<span class="acMpPeerDot acMpChatDot" style="background:' + esc(l.color) + '"></span>') +
                '<span class="acMpChatName">' + esc(l.name) + '</span> ' +
                '<span class="acMpChatText">' + esc(l.text) + '</span></div>';
        }
        el.innerHTML = html || '<div class="acMpChatEmpty">' + esc("No messages yet. Say hello!".localize()) + '</div>';
        if (atBottom || log.length <= 1) el.scrollTop = el.scrollHeight;
    }

    // ── New Year banner ───────────────────────────────────────────────
    // Shown while a New Year sync room holds this game at the end of the
    // year (who it waits for, and "Don't wait"), or while catch-up runs. It
    // sits in #gameUIContainer under vanilla's "Paused" label position, so
    // dialogs cover it like the rest of the game view.
    function updateBanner() {
        var m = mp();
        var st = m ? m.status() : null;
        var waiting = st && st.holding ? m.waitingFor() : [];
        var show = !!(st && (waiting.length || st.catchingUp) && typeof GameManager !== "undefined" && GameManager.company);
        var el = document.getElementById("acSyncBanner");
        if (!show) { if (el) el.style.display = "none"; return; }
        var host = document.getElementById("gameUIContainer") || document.body;
        if (!el) {
            el = document.createElement("div");
            el.id = "acSyncBanner";
            el.innerHTML = '<div class="acSyncText"></div><button class="acSyncSkip baseButton whiteButton btn-tm-action btn-tm-action-light"></button>';
            el.querySelector(".acSyncSkip").onclick = function () { playClick(); var m2 = mp(); if (m2) m2.stopWaiting(); };
            host.appendChild(el);
        }
        var text;
        if (waiting.length) {
            var who = waiting.map(function (p) { return p.name + (p.date ? " (" + p.date + ")" : ""); }).join(", ");
            text = "Waiting for {0} to reach Year {1}".localize().format(who, st.holdYear);
        } else {
            text = "Catching up at 2.5× speed".localize();
        }
        var t = el.querySelector(".acSyncText");
        if (t.textContent !== text) t.textContent = text;
        var skip = el.querySelector(".acSyncSkip");
        skip.style.display = waiting.length ? "" : "none";
        var label = "Don't wait".localize();
        if (skip.textContent !== label) skip.textContent = label;
        var h = 0;
        try { h = CanvasManager.backgroundCanvas.height; } catch (e) {}
        var top = (Math.max(90, Math.round((h || window.innerHeight) / 2 - 150)) + 70) + "px";
        if (el.style.top !== top) el.style.top = top;
        el.style.display = "block";
    }
    setInterval(function () { if (!document.webkitHidden) { try { updateBanner(); } catch (e) {} } }, 1000);

    function render() {
        ensureButton();
        try { updateBanner(); } catch (eB) {}
        if (!$dlg) return;
        var m = mp();
        if (!m) return;
        var st = m.status();
        var inRoom = !!st.room && st.state !== "idle" && st.state !== "error";
        var setupView = !inRoom || showSetup;
        $dlg.find(".acMpBody").toggleClass("acMpInRoom", inRoom).toggleClass("acMpSetupOpen", setupView);

        var parts = ['<span class="acMpStateDot ' + stateClass(st.state) + '"></span><b>' + esc((STATE_LABEL[st.state] || st.state).localize()) + '</b>'];
        if (st.room && !inRoom) parts.push(esc("Room".localize()) + " " + esc(st.room));
        if (st.state === "joined" && st.rttMs != null) parts.push(st.rttMs + " ms");
        if (st.state === "joined") parts.push(st.encrypted ? esc("Encrypted".localize()) : esc("Not encrypted".localize()));
        if (st.state === "joined") parts.push(st.locked ? esc("Password protected".localize()) : esc("No password".localize()));
        if (st.state === "joined") parts.push(esc((st.mode === "sync" ? "New Year sync" : "Free pace").localize()));
        $dlg.find(".acMpBody").toggleClass("acMpSyncRoom", inRoom && st.mode === "sync");
        $dlg.find(".acMpRoomPause").text((st.roomPaused ? "Resume room" : "Pause room").localize()).prop("disabled", st.state !== "joined");
        $dlg.find(".acMpStatus").html(parts.join(" · "));
        $dlg.find(".acMpRoomCode").text(st.room || "");
        $dlg.find(".acMpChange").text((showSetup ? "Back to room" : "Change room").localize());
        renderSecurity();

        var steam = m.steamName();
        var $steam = $dlg.find(".acMpSteam");
        $steam.prop("checked", m.showSteam()).prop("disabled", !steam);
        $dlg.find(".acMpSteamText").text(steam
            ? "Show my Steam name ({0}) to the room".localize().format(steam)
            : "Steam name not available (start the game through Steam)".localize());

        var armed = leaveArmed();
        var msg = armed ? LEAVE_WARNING.localize() : st.error || st.warning || "";
        var $msg = $dlg.find(".acMpMsg");
        if (msg || !$msg.hasClass("acMpMsgErr")) $msg.attr("class", "acMpMsg" + (st.error && !armed ? " acMpMsgErr" : armed || st.warning ? " acMpMsgWarn" : "")).text(msg);
        var hasCo = typeof GameManager !== "undefined" && !!GameManager.company;
        $dlg.find(".acMpJoin").prop("disabled", !hasCo).text((st.state === "idle" || st.state === "error" ? "Join" : "Rejoin").localize());
        // The label stays "Leave" while armed: the room bar is one row of
        // small buttons, and a longer label would wrap it in some languages.
        $dlg.find(".acMpLeave").prop("disabled", st.state === "idle");

        var peers = m.getPeers();
        $dlg.find(".acMpPlayersHead").text(st.room
            ? "Studios in room {0}: {1} online of {2}".localize().format(st.room, st.online, st.peers)
            : "Join a room to see other studios here.".localize());
        var html = "";
        for (var i = 0; i < peers.length; i++) {
            var p = peers[i];
            var last = p.recent && p.recent[0];
            html += '<div class="acMpPeer' + (p.online ? "" : " acMpPeerOff") + '">' +
                '<div class="acMpPeerTop"><span class="acMpPeerDot" style="background:' + esc(p.color) + '"></span>' +
                '<span class="acMpPeerName">' + esc(p.name) + '</span>' +
                (p.steam ? '<span class="acMpPeerSteam">Steam: ' + esc(p.steam) + '</span>' : '') +
                '<span class="acMpPeerState ' + (p.online ? (p.paused || p.syncAt ? "acMpPausedPeer" : "acMpOnline") : "acMpOffline") + '">' +
                esc((p.online ? (p.paused ? "Paused" : p.syncAt ? "At New Year" : "Online") : "Offline").localize()) + '</span>' +
                (p.date ? '<span class="acMpPeerDate">' + esc(p.date) + '</span>' : '') +
                (p.cat && p.cat.length ? '<span class="acMpPeerGames" data-id="' + esc(p.id) + '">' + esc("Show games".localize()) + '</span>' : '') + '</div>' +
                '<div class="acMpPeerStats">' +
                esc("Fans".localize()) + " <b>" + num(p.fans) + "</b> · " +
                esc("Cash".localize()) + " <b>" + money(p.cash) + "</b> · " +
                esc("Games".localize()) + " <b>" + p.games + "</b> · " +
                esc("Best".localize()) + " <b>" + (p.best ? ACM.dec(p.best.toFixed(1)) : "-") + "</b>" +
                (p.staff ? " · " + esc("Staff".localize()) + " <b>" + p.staff + "</b>" : "") +
                (p.final !== null && p.final !== undefined ? " · " + esc("Final score".localize()) + " <b>" + num(p.final) + "</b>" : "") + '</div>' +
                (last ? '<div class="acMpPeerLast">' + esc("Latest".localize()) + ": " + esc(last.title) + " (" + esc(last.genre) + ", " + ACM.dec((last.score || 0).toFixed(1)) + ")</div>" : "") +
                (window.ACM && ACM.mpRivalry ? ACM.mpRivalry.peerHtml(p) : "") +
                (window.ACM && ACM.mpDeals ? ACM.mpDeals.peerHtml(p) : "") +
                (window.ACM && ACM.mpSpy ? ACM.mpSpy.peerHtml(p) : "") +
                '</div>';
        }
        $dlg.find(".acMpPlayers").html(html);

        var canChat = st.state === "joined";
        $dlg.find(".acMpChatInput, .acMpSend").prop("disabled", !canChat);
        if (inRoom) renderChat(m);

        var vk = (inRoom ? "room" : "out") + (setupView ? "+setup" : "");
        if (vk !== viewKey) {
            var first = !viewKey;
            viewKey = vk;
            // The first render happens while gdDialog is still placing the
            // window; its own centring covers that one.
            if (!first) recenter();
        }
    }

    // Peer deltas arrive about once a second while others play; the window
    // re-renders at most four times a second.
    function scheduleRender() {
        if (renderTimer) return;
        renderTimer = setTimeout(function () { renderTimer = null; render(); }, 250);
    }

    var hook = setInterval(function () {
        var m = mp();
        if (!m) return;
        clearInterval(hook);
        m.onChange(scheduleRender);
        ensureButton();
    }, 300);
    // First build: the sidebar appears after a save loads; marketShare's
    // guard keeps it there afterwards.
    GDT.on(GDT.eventKeys.saves.loaded, function () { setTimeout(ensureButton, 500); });
    GDT.on(GDT.eventKeys.saves.newGame, function () { setTimeout(ensureButton, 500); });

    window.acShowMultiplayer = openWindow;
})();
