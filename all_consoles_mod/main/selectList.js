// ******************************************************************************************
// FILE: selectList.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// Dropdown lists drawn inside the page.
//
// The game's Chromium opens the list of a <select> as a separate small
// window of its own, outside the game window. Window and game capture in
// recording and streaming software record only the game window, so viewers
// see the closed box and then the result, never the list. This file opens
// every dropdown's list as an element of the page instead: the game's own
// (game length, pirate mode, language, the settings toggles), the mod's and
// TAG's. The <select> stays where it is and keeps its value; a choice sets
// selectedIndex and fires a native change event only when the choice
// changed, as the native list does, so every handler (jQuery or not) runs as
// before.
//
// The native list is stopped by preventing the mousedown's default action
// (and the keys that open it: F4, Alt+Up or Down, Space and Enter). The list
// is built on the next tick, so mousedown and focus handlers that refresh an
// option's text first (the UI Scale "Auto" label, the Rival Studios row) are
// shown. While it is open the keys go to the list only: Up and Down, Home and
// End, Page Up and Down, Enter or Space to choose, Esc and Tab to close, and
// a letter jumps to the next option starting with it; the game's own keys
// (ESC menu, P, F, N) do not see them. A click outside, the mouse wheel
// outside, a resize or the window losing focus closes it.
//
// Not changed: selects with several rows (size > 1 or multiple), disabled
// selects, and the mod's key boxes in the settings tab (ac-setting-key-*),
// which only look like dropdowns. A select can opt out with data-ac-native.
//
// Positions: getBoundingClientRect inside an element with CSS zoom gives
// coordinates divided by the zoom (Chromium 30), so the rect is multiplied by
// the select's cumulative zoom; the list is placed under the box, or above
// it when there is more room there, and scrolls when it is long.
// ******************************************************************************************

(function () {
    "use strict";

    var list = null, sel = null, rows = [], active = -1, swallowEscUp = false, watch = null, typed = "", typedAt = 0;

    function eligible(s) {
        if (!s || s.tagName !== "SELECT" || s.disabled || s.multiple || (s.size || 0) > 1) return false;
        if (s.getAttribute && s.getAttribute("data-ac-native") !== null) return false;
        return !/(^|\s)ac-setting-key-/.test(s.className || "");
    }

    function zoomOf(el) {
        var z = 1;
        for (var n = el; n && n.nodeType === 1; n = n.parentNode) {
            var v = parseFloat(window.getComputedStyle(n).zoom);
            if (v && v !== 1) z *= v;
        }
        return z;
    }

    function inList(t) {
        for (var n = t; n; n = n.parentNode) if (n === list) return true;
        return false;
    }

    function injectCss() {
        if (document.getElementById("acSelectListCss")) return;
        var st = document.createElement("style");
        st.id = "acSelectListCss";
        st.textContent =
            "#acSelectList { position: fixed; z-index: 2147483000; box-sizing: border-box; overflow-x: hidden; overflow-y: auto;" +
            " padding: 3px 0; border-radius: 4px; background: #FFF9EF; border: 2px solid #FFD17B; color: #212121;" +
            " box-shadow: 0 4px 14px rgba(0,0,0,0.28); -webkit-user-select: none; line-height: 1.35; text-align: left; }" +
            "#acSelectList, #acSelectList * { font-family: 'Segoe UI', 'Open Sans', 'Malgun Gothic', 'Microsoft YaHei', Tahoma, sans-serif !important; }" +
            "#acSelectList .acSelRow { padding: 0.22em 0.75em; white-space: nowrap; cursor: pointer; }" +
            "#acSelectList .acSelRow.acSelChosen { font-weight: bold; }" +
            "#acSelectList .acSelRow.acSelActive { background: #F9CE89; }" +
            "#acSelectList .acSelRow.acSelOff { opacity: 0.45; cursor: default; }" +
            "#acSelectList .acSelGroup { padding: 0.22em 0.5em; font-weight: bold; opacity: 0.7; cursor: default; white-space: nowrap; }" +
            "#acSelectList::-webkit-scrollbar { width: 10px; }" +
            "#acSelectList::-webkit-scrollbar-track { background: transparent; margin: 3px 0; }" +
            "#acSelectList::-webkit-scrollbar-thumb { background: #F9CE89; border-radius: 5px; }" +
            // ACM dark mode
            "body.ac-dark-mode #acSelectList { background: #201d15; border-color: #7a5c12; color: #ddd5b5; }" +
            "body.ac-dark-mode #acSelectList .acSelRow.acSelActive { background: #4a3a14; }" +
            "body.ac-dark-mode #acSelectList::-webkit-scrollbar-thumb { background: #7a5c12; }" +
            // TAG light and dark
            "body.acTagMod #acSelectList { background: #ffffff; border: 1px solid #c9d3dc; color: #4c5660; border-radius: 5px; }" +
            "body.acTagMod #acSelectList, body.acTagMod #acSelectList * { font-family: Roboto, 'Malgun Gothic', 'Microsoft YaHei', Tahoma, sans-serif !important; }" +
            "body.acTagMod #acSelectList .acSelRow.acSelActive { background: #00aeef; color: #ffffff; }" +
            "body.acTagMod #acSelectList::-webkit-scrollbar-thumb { background: #c9d3dc; }" +
            "body.acTagMod.dark-mode #acSelectList { background: #363940; border-color: #232323; color: #c1cedf; }" +
            "body.acTagMod.dark-mode #acSelectList .acSelRow.acSelActive { background: #00aeef; color: #ffffff; }" +
            "body.acTagMod.dark-mode #acSelectList::-webkit-scrollbar-thumb { background: #50545c; }";
        (document.head || document.documentElement).appendChild(st);
    }

    function optionShown(o) {
        if (o.hidden) return false;
        return !(o.style && o.style.display === "none");
    }

    function setActive(i, scroll) {
        if (active >= 0 && rows[active]) rows[active].el.className = rows[active].el.className.replace(/\s*acSelActive/g, "");
        active = i;
        var r = rows[i];
        if (!r) return;
        r.el.className += " acSelActive";
        if (scroll && list) {
            var top = r.el.offsetTop, bottom = top + r.el.offsetHeight;
            if (top < list.scrollTop) list.scrollTop = top;
            else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
        }
    }

    function close() {
        if (watch) { clearInterval(watch); watch = null; }
        if (list && list.parentNode) list.parentNode.removeChild(list);
        list = null; sel = null; rows = []; active = -1; typed = "";
    }

    function choose(i) {
        var r = rows[i], s = sel;
        if (!r || r.off || !s) return;
        var before = s.selectedIndex;
        close();
        s.selectedIndex = r.index;
        try { s.focus(); } catch (e) {}
        if (s.selectedIndex !== before) {
            var ev = document.createEvent("HTMLEvents");
            ev.initEvent("change", true, false);
            s.dispatchEvent(ev);
        }
    }

    function addRow(o) {
        var el = document.createElement("div");
        el.className = "acSelRow" + (o.disabled ? " acSelOff" : "") + (o.selected ? " acSelChosen" : "");
        el.textContent = o.text;
        var row = { el: el, index: o.index, off: !!o.disabled, text: (o.text || "").toLowerCase() };
        var n = rows.length;
        rows.push(row);
        el.addEventListener("mouseover", function () { if (!row.off) setActive(n, false); }, false);
        el.addEventListener("click", function (e) { e.preventDefault(); choose(n); }, false);
        list.appendChild(el);
    }

    function open(s) {
        close();
        if (!eligible(s) || !document.body || !document.body.contains(s)) return;
        injectCss();
        sel = s;
        var z = zoomOf(s), r = s.getBoundingClientRect();
        var left = r.left * z, top = r.top * z, width = r.width * z, height = r.height * z;
        var fs = (parseFloat(window.getComputedStyle(s).fontSize) || 14) * z;
        list = document.createElement("div");
        list.id = "acSelectList";
        list.style.fontSize = Math.max(11, Math.round(fs)) + "px";
        list.style.minWidth = Math.round(width) + "px";
        list.style.maxWidth = Math.round(window.innerWidth * 0.9) + "px";
        list.addEventListener("mousedown", function (e) { e.preventDefault(); }, false);
        var kids = s.children;
        for (var i = 0; i < kids.length; i++) {
            var k = kids[i];
            if (k.tagName === "OPTGROUP") {
                var g = document.createElement("div");
                g.className = "acSelGroup";
                g.textContent = k.label || "";
                list.appendChild(g);
                for (var j = 0; j < k.children.length; j++) if (k.children[j].tagName === "OPTION" && optionShown(k.children[j])) addRow(k.children[j]);
            } else if (k.tagName === "OPTION" && optionShown(k)) addRow(k);
        }
        list.style.left = "0px"; list.style.top = "0px";
        document.body.appendChild(list);
        var vh = window.innerHeight, vw = window.innerWidth, margin = 8;
        var below = vh - (top + height) - margin, above = top - margin;
        var natural = list.offsetHeight, place;
        if (natural <= below || below >= above) { place = "below"; list.style.maxHeight = Math.max(80, below) + "px"; }
        else { place = "above"; list.style.maxHeight = Math.max(80, above) + "px"; }
        var h = list.offsetHeight, w = list.offsetWidth;
        var x = Math.min(Math.max(margin, left), Math.max(margin, vw - w - margin));
        var y = place === "below" ? top + height : top - h;
        list.style.left = Math.round(x) + "px";
        list.style.top = Math.round(Math.max(margin, y)) + "px";
        var start = -1;
        for (var a = 0; a < rows.length; a++) if (rows[a].index === s.selectedIndex) { start = a; break; }
        if (start < 0) for (var b = 0; b < rows.length; b++) if (!rows[b].off) { start = b; break; }
        if (start >= 0) setActive(start, true);
        watch = setInterval(function () {
            if (!sel || !document.body.contains(sel) || !(sel.offsetWidth || sel.offsetHeight)) close();
        }, 250);
    }

    function step(dir, from) {
        var i = from;
        for (var c = 0; c < rows.length; c++) {
            i += dir;
            if (i < 0 || i >= rows.length) return from;
            if (!rows[i].off) return i;
        }
        return from;
    }

    function onMouseDown(e) {
        var t = e.target;
        if (list) {
            if (inList(t)) return;
            var wasSel = t === sel;
            close();
            if (wasSel) { e.preventDefault(); return; }
        }
        if (e.button !== 0 || !eligible(t)) return;
        e.preventDefault();
        try { t.focus(); } catch (e2) {}
        setTimeout(function () { open(t); }, 0);
    }

    function onKeyDown(e) {
        var k = e.keyCode;
        if (list) {
            e.stopPropagation();
            var n = active;
            if (k === 40) n = step(1, active);
            else if (k === 38) n = step(-1, active);
            else if (k === 36) n = step(1, -1);
            else if (k === 35) n = step(-1, rows.length);
            else if (k === 34) { n = active; for (var p = 0; p < 8; p++) n = step(1, n); }
            else if (k === 33) { n = active; for (var q = 0; q < 8; q++) n = step(-1, n); }
            else if (k === 13 || k === 32) { e.preventDefault(); choose(active); return; }
            else if (k === 27) { e.preventDefault(); swallowEscUp = true; var s = sel; close(); try { if (s) s.focus(); } catch (e3) {} return; }
            else if (k === 9) { close(); return; }
            else if (k >= 48 && k <= 90) {
                var now = Date.now(), ch = String.fromCharCode(k).toLowerCase();
                typed = now - typedAt < 700 ? typed + ch : ch;
                typedAt = now;
                // One letter moves on to the next match; a longer run of
                // letters keeps the current row when it still matches.
                var base = Math.max(0, active), skip = typed.length > 1 ? 0 : 1;
                for (var c = 0; c < rows.length; c++) {
                    var i = (base + skip + c) % rows.length;
                    if (!rows[i].off && rows[i].text.indexOf(typed) === 0) { n = i; break; }
                }
            }
            e.preventDefault();
            if (n !== active && n >= 0) setActive(n, true);
            return;
        }
        var t = e.target;
        if (!eligible(t)) return;
        if (k === 115 || (e.altKey && (k === 38 || k === 40)) || k === 32 || k === 13) {
            e.preventDefault();
            e.stopPropagation();
            open(t);
        }
    }

    function onKeyPress(e) {
        if (list) { e.preventDefault(); e.stopPropagation(); return; }
        if (eligible(e.target) && (e.keyCode === 32 || e.keyCode === 13 || e.charCode === 32)) e.preventDefault();
    }

    function onKeyUp(e) {
        if (list) { e.stopPropagation(); return; }
        if (swallowEscUp && e.keyCode === 27) { swallowEscUp = false; e.stopPropagation(); e.preventDefault(); }
    }

    function onWheel(e) {
        if (list && !inList(e.target)) close();
    }

    // Window capture listeners run before the document's, so the game's and
    // other mods' key handlers on the document do not see keys meant for the
    // list.
    window.addEventListener("mousedown", onMouseDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keypress", onKeyPress, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("mousewheel", onWheel, true);
    window.addEventListener("resize", close, false);
    window.addEventListener("blur", close, false);

    window.ACM = window.ACM || {};
    ACM.selectList = { open: open, close: close, isOpen: function () { return !!list; }, eligible: eligible };
})();
