// ******************************************************************************************
// FILE: mpLobby.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Open Rooms: the relay's list of rooms other players have opened for anyone
//   (GET /lobby, multiplayer.js lobby()), shown as cards straight under Join a
//   room on the new-game screen. mpNewGame.js mounts the list when Join a room
//   is picked and takes it down when the player leaves Join, so the rooms
//   show without an extra click. Join on a card hands the room code back, and the
//   new-game row then reads the room as if the code had been typed.
//
//   A room is listed while its creator ticked "List this room for other
//   players", a studio is online and a place is free (the relay decides;
//   the list carries no studio or Steam names). A listed room with a
//   password carries a Password tag. Rooms running another mod version are
//   shown without a Join button: the relay would refuse the join.
//
//   The cards take the options panel's own text colour; multiplayer.css adds
//   their frames, the studio dots and the list's scrollbar in the four
//   display modes.
// ******************************************************************************************

(function () {
    "use strict";

    var REFRESH_MS = 30000;
    var DISCORD_URL = "https://discord.gg/greenheartgames";
    var $host = null, timer = null, reqNo = 0, opts = {}, picked = "", last = null;

    function mp() { return (window.ACM && ACM.mp) || null; }
    function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
    function L(s) { return String(s).localize(); }
    function playClick() { try { Sound.click(); } catch (e) {} }
    function btn(cls, kind, label) {
        var k = kind === "orange" ? "orangeButton btn-tm-action btn-tm-action-primary" : "whiteButton btn-tm-action btn-tm-action-light";
        return '<button class="' + cls + ' baseButton ' + k + '">' + esc(label) + '</button>';
    }
    // The host leaves the page with the new-game view (Continue, Load from
    // the main menu), so every timer tick and reply checks it first.
    function alive() { return !!($host && $host[0] && document.body.contains($host[0])); }

    // ── Labels for one room ─────────────────────────────────────────────
    // The game's own label from the Game Length list on the new-game screen
    // ("42 years (extended)" without the note), which is translated with the
    // right plural; "{0} years" when it is not there.
    function lengthText(len) {
        if (typeof len !== "number") return "";
        var $o = $('.simplemodal-data #gameLengthSelection option[value="' + String(len) + '"]');
        var t = $o.length ? $.trim($o.first().text()).replace(/\s*\([^)]*\)\s*$/, "") : "";
        return t || L("{0} years").format(Math.round(30 * len));
    }
    function setText(cfg) {
        if (cfg.set === "custom") return typeof cfg.custom === "number" ? L("Custom ({0})").format(cfg.custom) : L("Custom");
        var defs = (window.ACM && ACM.PLATFORM_SET_DEFS) || [];
        for (var i = 0; i < defs.length; i++) if (defs[i] && defs[i].key === cfg.set && defs[i].label) return L(defs[i].label);
        return cfg.set ? String(cfg.set) : "";
    }
    function onOff(v) { return v ? L(v === "off" ? "Off" : "On") : "-"; }
    function pirateText(v) { return v === "realistic" ? L("Light") : onOff(v); }
    function yearText(e) {
        if (e.year == null) return "";
        return e.yearMax != null && e.yearMax > e.year ? L("Year {0}-{1}").format(e.year, e.yearMax) : L("Year {0}").format(e.year);
    }
    // One dot per place: online studio, offline studio, free place.
    function studiosHtml(e) {
        var out = '<span class="acLobbyDots">', max = e.max || 4;
        for (var i = 0; i < max; i++) {
            var cls = i < e.online ? "acLobbyDotOn" : i < e.studios ? "acLobbyDotOff" : "acLobbyDotFree";
            out += '<i class="acLobbyDot ' + cls + '"></i>';
        }
        return out + '</span><span class="acLobbyCount">' + esc(e.studios + "/" + max) + '</span>';
    }
    function versionBlock(e) {
        var m = mp(), mine = m && typeof m.modVersion === "function" ? m.modVersion() : "";
        if (!mine || !e.mods || !e.mods.length) return "";
        for (var i = 0; i < e.mods.length; i++) if (e.mods[i] === mine) return "";
        return e.mods.join(" / ");
    }
    // Each part (HTML) stays on one line, so a card's line breaks between
    // parts and never inside "Pirate Mode On".
    function joinParts(parts) {
        var out = [];
        for (var i = 0; i < parts.length; i++) if (parts[i]) out.push('<span class="acLobbyItem">' + parts[i] + '</span>');
        return out.join(' <span class="acLobbySep">·</span> ');
    }

    // ── Rendering ───────────────────────────────────────────────────────
    function setStatus(text, cls) {
        if (!$host) return;
        $host.find(".acLobbyStatus").attr("class", "acLobbyStatus" + (cls ? " " + cls : "")).text(text || "");
    }
    function two(n) { return (n < 10 ? "0" : "") + n; }

    // Top line: code and Join. Below it the studios, year and mode, then the
    // four settings the room decides (the panel's own rows are hidden while
    // Join a room is shown).
    function cardHtml(e) {
        var cfg = e.cfg || {}, other = versionBlock(e), on = !other && e.code === picked;
        var act = other
            ? '<span class="acLobbyNeed" title="' + esc(L("Everyone in a room needs the same mod version.")) + '">' + esc(L("Needs version {0}").format(other)) + '</span>'
            : on ? '<span class="acLobbyPicked">' + esc(L("Picked")) + '</span>'
            : btn("acLobbyJoin acLobbySmall", "orange", L("Join"));
        var mode = esc(L(cfg.mode === "sync" ? "New Year sync" : "Free pace"));
        if (e.paused) mode += ' <span class="acLobbyTag">' + esc(L("Paused")) + '</span>';
        var line1 = joinParts([studiosHtml(e), esc(yearText(e)), mode]);
        var len = lengthText(cfg.len), set = setText(cfg);
        var line2 = joinParts([len ? esc(len) : "", set ? esc(set) : "", esc(L("Rivals") + " " + onOff(cfg.rivals)), esc(L("Pirate Mode") + " " + pirateText(cfg.pirate))]);
        // A listed room with a password (relay: locked) wears a tag; picking
        // it asks for the password before the room is read.
        var lock = e.locked ? '<span class="acLobbyTag acLobbyLock">' + esc(L("Password")) + '</span>' : "";
        return '<div class="acLobbyCard' + (other ? " acLobbyCardOff" : "") + (on ? " acLobbyCardOn" : "") + '" data-code="' + esc(e.code) + '">' +
            '<div class="acLobbyCardTop"><span class="acLobbyCode" title="' + esc(e.code) + '">' + esc(e.code) + '</span>' + lock + '<span class="acLobbyAct">' + act + '</span></div>' +
            '<div class="acLobbyCardLine">' + line1 + '</div>' +
            '<div class="acLobbyCardLine">' + line2 + '</div></div>';
    }

    function renderList(data) {
        if (!alive()) return;
        var rooms = (data && data.rooms) || [];
        var $list = $host.find(".acLobbyList").empty();
        var d = new Date();
        setStatus((rooms.length === 1 ? L("1 open room") : L("{0} open rooms").format(rooms.length)) + " · " +
            L("Updated {0}").format(two(d.getHours()) + ":" + two(d.getMinutes())), "");
        if (!rooms.length) {
            $list.append('<div class="acLobbyEmpty">' + esc(L("No open rooms right now. Create a room with \"List this room for other players\" ticked and it shows up here for everyone.")) + '</div>');
            return;
        }
        var html = "";
        for (var i = 0; i < rooms.length; i++) html += cardHtml(rooms[i]);
        $list.append(html);
    }

    function load() {
        var m = mp();
        if (!alive()) { unmount(); return; }
        if (!m || typeof m.lobby !== "function") return;
        var no = ++reqNo;
        if (!$host.find(".acLobbyCard").length) setStatus(L("Loading rooms…"), "");
        m.lobby(opts.server, function (err, data) {
            if (!alive() || no !== reqNo) return;
            if (err) {
                last = null;
                $host.find(".acLobbyList").empty();
                setStatus(err === "down" ? m.downText(data.until) : err === "no_lobby" ? L("This server has no room list yet.") : L("Could not reach the server."), "acLobbyErr");
                return;
            }
            last = data;
            renderList(data);
        });
    }

    function unmount() {
        if (timer) { clearInterval(timer); timer = null; }
        reqNo++;
        if ($host) { $host.off(".acLobby"); $host.empty(); }
        $host = null;
        last = null;
    }

    function mount($el, o) {
        unmount();
        if (!$el || !$el.length) return;
        $host = $el;
        opts = o || {};
        picked = opts.picked || "";
        $host.html(
            '<div class="acLobbyBar"><span class="acLobbyTitle">' + esc(L("Open Rooms")) + '</span>' +
            btn("acLobbyRefresh acLobbySmall", "white", L("Refresh")) + '</div>' +
            '<div class="acLobbyStatus"></div>' +
            '<div class="acLobbyList"></div>' +
            '<div class="acLobbyFoot">' + esc(L("Looking for players?")) + ' <span class="acLobbyLink">' + esc(L("Find them on the Greenheart Games Discord")) + '</span></div>');
        $host.on("click.acLobby", ".acLobbyRefresh", function (e) { e.preventDefault(); playClick(); load(); });
        // The whole card picks the room; its Join button is the visible cue.
        $host.on("click.acLobby", ".acLobbyCard", function (e) {
            e.preventDefault();
            var $c = $(this), code = $c.attr("data-code");
            if (!code || $c.hasClass("acLobbyCardOff") || code === picked) return;
            playClick();
            setPicked(code);
            var entry = null, rooms = (last && last.rooms) || [];
            for (var i = 0; i < rooms.length; i++) if (rooms[i].code === code) entry = rooms[i];
            if (typeof opts.onPick === "function") { try { opts.onPick(code, entry); } catch (eP) {} }
        });
        $host.on("click.acLobby", ".acLobbyLink", function () {
            playClick();
            try { require("nw.gui").Shell.openExternal(DISCORD_URL); } catch (e) {}
        });
        load();
        timer = setInterval(load, REFRESH_MS);
    }

    function setPicked(code) {
        code = code || "";
        if (code === picked) return;
        picked = code;
        if (alive() && last) renderList(last);
    }

    if (!window.ACM) window.ACM = {};
    // Expose globally for mpNewGame.js and the autopilot's lobby probe.
    ACM.mpLobby = {
        mount: mount,
        unmount: unmount,
        refresh: load,
        setPicked: setPicked,
        isMounted: alive,
        rooms: function () { return last ? last.rooms : null; }
    };
})();
