// ******************************************************************************************
// FILE: uiScale.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   High-resolution UI scaling for the DOM dialog layer. Vanilla scales the
//   canvas world (globalScale = height/1440) but every DOM dialog is fixed
//   CSS pixels sized for 2012-era 720-1080p screens: on 4K the develop
//   dialog covers 16% of the screen width instead of the intended ~31%.
//
//   The scale factor is min(height/1080, width/1920), clamped to [1, 1.6]:
//     <= 1080p -> exactly 1.0: nothing is written for a dialog that fits
//     1440p    -> ~1.33
//     4K       -> capped at 1.6
//   A dialog larger than a short window (scaled laptops) is zoomed below 1
//   just enough to fit (_fitFactor).
//
//   ARCHITECTURE (mirrors the proven company-setup scaling in code_after.js
//   exactly; an earlier container-zoom variant flashed and drifted):
//     - zoom goes on the modal CONTENT element, never the container. Zoom
//       multiplies the element's own computed lengths, so a zoomed container
//       reinterprets its own left/top and drifts; an unzoomed container is
//       positioned in plain viewport pixels with no ambiguity.
//     - everything happens inside the modal's onOpen, in the same
//       synchronous frame the dialog becomes visible: no unscaled first
//       paint, no visible resize.
//     - the container gets width/height auto (wraps the zoomed content) and
//       an analytic center from layout metrics (offsetWidth/Height ignore
//       zoom and the open animation's transform).
//
//   #newGameView is excluded: its dedicated block in code_after.js adds the
//   options-panel union centering on top of the same technique. The mod's
//   own fixed panels (sidebar, custom platform picker) read ACM.getUiScale
//   at build time. Setting: "UI Scale" (Auto / Off) in the ACM settings tab.
//
//   EXCLUDE is the safety valve: any dialog that misbehaves under zoom
//   (slider coordinate math is the known theoretical risk) can be opted out
//   with one line.
// ******************************************************************************************

(function () {

    function _factor() {
        var choice = null;
        try {
            var s = GDT.getDataStore("allconsoles2026").settings;
            if (s && s.acUiScale) choice = String(s.acUiScale);
        } catch (e) {}
        if (choice === "off") return 1;
        var f;
        if (choice && choice !== "auto") {
            // Fixed factor from the settings dropdown. Clamped against the
            // viewport (tallest stock dialogs are ~680 css px, widest ~1000)
            // so a large factor on a small screen cannot overflow.
            f = parseFloat(choice);
            if (isFinite(f) && f > 1.02) {
                f = Math.min(f, 1.6,
                    (window.innerHeight - 24) / 680,
                    (window.innerWidth - 24) / 1000);
                if (f <= 1.02) return 1;
                return Math.floor(f * 100) / 100;
            }
            return 1;
        }
        f = Math.min(window.innerHeight / 1080, window.innerWidth / 1920);
        if (!isFinite(f) || f <= 1.02) return 1;
        return Math.floor(Math.min(1.6, f) * 100) / 100;
    }

    window.ACM = window.ACM || {};
    ACM.getUiScale = _factor;

    // Content that must not be scaled here. #newGameView has its own
    // dedicated scaling (code_after.js). TAG's Staff module and Info &
    // Stats window are excluded: TAG lays those out for the viewport
    // itself (charts, staff lists) and rescaling fights its layout during
    // open. TAG passes jQuery clones (not selector strings) and renames
    // ids in onOpen, so exclusion is checked on the ELEMENT.
    function _excluded(el) {
        if (!el) return true;
        if (el.id === "newGameView") return true;
        if (el.id && el.id.indexOf("tagStaffModule") === 0) return true;
        if (el.id && el.id.indexOf("tagInfoStatsWindow") === 0) return true;
        var cls = el.className || "";
        if (cls.indexOf("tagInfoStatsWindow") !== -1) return true;
        if (cls.indexOf("tagStaffModule") !== -1) return true;
        return false;
    }

    // Short windows (2026-10-13). The game is not DPI aware, so a laptop at
    // 1366x768 with 125 % Windows scaling gives it a 1093x614 viewport in
    // fullscreen, and the game's 660 px dialogs then reach past the bottom:
    // the Game Concept dialog's Next button was off screen and the dialog
    // could be neither resized nor scrolled (latedevsmall probe). A dialog taller or wider than the window is
    // zoomed down just enough to fit; a dialog that fits is left alone, and
    // "Off" in the settings still means no zoom at all.
    // simplemodal itself cuts the container to the window height when the
    // content is taller (setContainerDimensions), so the content element's
    // own outer size is measured too.
    var FIT_MARGIN = 16, FIT_MIN = 0.6;
    function _fitFactor(c, el) {
        var h = c.offsetHeight, w = c.offsetWidth;
        if (el) {
            try {
                h = Math.max(h, $(el).outerHeight(true));
                w = Math.max(w, $(el).outerWidth(true));
            } catch (e) {}
        }
        if (!(h > 40 && w > 40)) return 1;
        var room = Math.min((window.innerHeight - FIT_MARGIN) / h, (window.innerWidth - FIT_MARGIN) / w);
        if (room >= 1) return 1;
        return Math.max(FIT_MIN, Math.floor(room * 100) / 100);
    }
    function _scaleOff() {
        try {
            var s = GDT.getDataStore("allconsoles2026").settings;
            return !!(s && String(s.acUiScale) === "off");
        } catch (e) { return false; }
    }
    ACM.fitDialogFactor = _fitFactor;

    ACM.patch(UI, "showModalContent", function (original, selector, opts) {
        var f = _factor();
        if (f > 1 || !_scaleOff()) {
            opts = opts || {};
            var _origOnOpen = opts.onOpen;
            opts.onOpen = function () {
                if (_origOnOpen) {
                    try { _origOnOpen.apply(this, arguments); } catch (e) {}
                }
                try {
                    // selector can be a string or a jQuery object (TAG).
                    var el = $(selector)[0];
                    if (_excluded(el)) return;
                    var $cont = $(el).closest(".simplemodal-container");
                    var f = _factor();
                    if (f <= 1) {
                        if (!$cont.length) return;
                        f = _fitFactor($cont[0], el);
                        if (f >= 1) return;
                    }
                    if (el.style.zoom !== String(f)) el.style.zoom = String(f);
                    if ($cont.length) {
                        var c = $cont[0];
                        // TAG puts transitions on window chrome; the resize
                        // must not animate (the close X visibly "flew").
                        c.style.webkitTransition = "none";
                        c.style.transition = "none";
                        c.style.width = "auto";
                        c.style.height = "auto";
                        // MARGIN-DELTA centering (probe-verified, Chromium
                        // 30): the unzoomed container's gBCR is in real
                        // pixels, and nudging its margins moves the box by
                        // exactly that delta regardless of what containing
                        // block, left:auto or plugin margins are in play
                        // (absolute left/top math drifted with GDT's
                        // ultrawide wrapper offset). Fully synchronous, so
                        // no intermediate frame can paint.
                        var r = c.getBoundingClientRect();
                        if (r.width > 40 && r.height > 40) {
                            var dx = Math.round((window.innerWidth - r.width) / 2 - r.left);
                            var dy = Math.round((window.innerHeight - r.height) / 2 - r.top);
                            if (dx !== 0 || dy !== 0) {
                                var cs = window.getComputedStyle(c);
                                var ml = parseFloat(cs.marginLeft); if (isNaN(ml)) ml = 0;
                                var mt = parseFloat(cs.marginTop); if (isNaN(mt)) mt = 0;
                                c.style.marginLeft = (ml + dx) + "px";
                                c.style.marginTop = (mt + dy) + "px";
                            }
                        }
                    }
                } catch (e) {}
            };
        }
        return original(selector, opts);
    }, "uiScaleModal");

    // Helper for the mod's own fixed windows centered with top/left 50% +
    // translate(-50%, -50%): zoom scales the element's own top/left, so
    // both are compensated to (50/f)%. The translate stays correct on its
    // own (percentages of the element's zoomed size).
    // Probe-verified: percentages do NOT scale under zoom, and the
    // windows' own left/top 50% + translate(-50%, -50%) self-centers
    // perfectly for a zoomed element. Pure zoom, no position writes.
    ACM.applyUiScaleToWindow = function (el) {
        try {
            var f = _factor();
            if (f <= 1 || !el) return;
            el = el.jquery ? el[0] : el;
            if (!el) return;
            el.style.zoom = String(f);
        } catch (e) {}
    };

    // Helper for the mod's gdDialog windows (the rival card, game history,
    // genre ranking and interaction dialogs). gdDialog hands the element to
    // jQuery UI's dialog, which wraps it in an absolutely positioned
    // .ui-dialog sized and centered for the UNSCALED content, so zooming
    // the content alone leaves the frame at the old size and the window off
    // centre. The same margin-delta recentring the simplemodal path uses
    // applies here: the wrapper is unzoomed, so its gBCR is in real pixels
    // and a margin nudge moves it by exactly that delta.
    // Call AFTER .gdDialog(...) so the wrapper exists.
    ACM.applyUiScaleToDialog = function (el) {
        try {
            var f = _factor();
            if (f <= 1 || !el) return;
            var $el = el.jquery ? el : $(el);
            if (!$el.length) return;
            $el[0].style.zoom = String(f);
            var $w = $el.closest(".ui-dialog");
            if (!$w.length) return;
            var w = $w[0];
            // TAG puts transitions on window chrome; the resize must not
            // animate (the close X visibly "flew" on the simplemodal path).
            w.style.webkitTransition = "none";
            w.style.transition = "none";
            w.style.width = "auto";
            w.style.height = "auto";
            var r = w.getBoundingClientRect();
            if (!(r.width > 40 && r.height > 40)) return;
            var dx = Math.round((window.innerWidth - r.width) / 2 - r.left);
            var dy = Math.round((window.innerHeight - r.height) / 2 - r.top);
            if (dx === 0 && dy === 0) return;
            var cs = window.getComputedStyle(w);
            var ml = parseFloat(cs.marginLeft); if (isNaN(ml)) ml = 0;
            var mt = parseFloat(cs.marginTop); if (isNaN(mt)) mt = 0;
            w.style.marginLeft = (ml + dx) + "px";
            w.style.marginTop = (mt + dy) + "px";
        } catch (e) {}
    };

    // jQuery UI sliders under CSS zoom. The widget mixes units: pageX/Y are
    // real screen pixels, while offset() (gBCR, zoom-divided in Chromium 30)
    // and outerWidth/Height are the zoomed element's own layout pixels. A
    // track click therefore lands too far along the slider (down to the
    // bottom for a dialog low on screen) and a drag moves the handle
    // zoom-times faster than the mouse from the point where it was grabbed
    // (seen on the focus sliders under UI Scale). Converting
    // the event coordinates into the slider's layout space before the
    // widget reads them keeps every internal quantity in one unit; with
    // zoom 1 the event passes through untouched. Covers every jQuery UI
    // slider (game focus, console QA, port workshop, marketing).
    function _cumulativeZoom(el) {
        var z = 1;
        for (var n = el; n && n.nodeType === 1; n = n.parentNode) {
            var v = parseFloat(window.getComputedStyle(n).zoom);
            if (!isFinite(v)) v = parseFloat(n.style.zoom);
            if (isFinite(v) && v > 0 && v !== 1) z *= v;
        }
        return z;
    }
    function _zoomEvent(widget, event) {
        try {
            if (!event || event._acZoomed) return event;
            var z = _cumulativeZoom(widget.element[0]);
            if (z === 1) return event;
            event._acZoomed = true;
            if (typeof event.pageX === "number") event.pageX = event.pageX / z;
            if (typeof event.pageY === "number") event.pageY = event.pageY / z;
        } catch (e) {}
        return event;
    }
    try {
        if (window.jQuery && $.ui && $.ui.slider && $.ui.slider.prototype && !$.ui.slider.prototype._acZoomFix) {
            var P = $.ui.slider.prototype;
            P._acZoomFix = true;
            // _mouseCapture receives the mousedown (the same object the mouse
            // plugin keeps as _mouseDownEvent), _mouseDrag every mousemove.
            ["_mouseCapture", "_mouseDrag"].forEach(function (name) {
                var orig = P[name];
                if (typeof orig !== "function") return;
                P[name] = function (event) { return orig.call(this, _zoomEvent(this, event)); };
            });
            ACM._sliderZoomFix = true;
        }
    } catch (e) {}

    // jQuery UI draggables and droppables under CSS zoom: the same mix of
    // units. A helper placed inside the zoomed dialog lands zoom-times as
    // far from its grab point as the mouse moved, so the dragged staff card
    // drifts away from the pointer, and a droppable's "pointer" test
    // compares the real mouse position with zoom-divided offsets, so the
    // wrong slider lights up (the staff assignment in the development
    // stages under UI Scale). The events are converted only when the helper
    // goes into a container with the same zoom as the dragged element (every
    // offset is then in that one layout space). A helper appended to an
    // unzoomed body (Port Workshop) is left as it is.
    function _dragZoom(widget) {
        try {
            var el = widget.element[0], z = _cumulativeZoom(el);
            if (z === 1) return 1;
            var o = widget.options || {};
            var cont = o.helper === "original" || !o.helper || o.appendTo === "parent" || !o.appendTo ? el.parentNode : $(o.appendTo)[0];
            if (!cont) return 1;
            return Math.abs(_cumulativeZoom(cont) - z) < 1e-6 ? z : 1;
        } catch (e) { return 1; }
    }
    function _zoomDragEvent(widget, event) {
        try {
            if (!event || event._acZoomed) return event;
            var z = _dragZoom(widget);
            if (z === 1) return event;
            event._acZoomed = true;
            if (typeof event.pageX === "number") event.pageX = event.pageX / z;
            if (typeof event.pageY === "number") event.pageY = event.pageY / z;
        } catch (e) {}
        return event;
    }
    try {
        if (window.jQuery && $.ui && $.ui.draggable && $.ui.draggable.prototype && !$.ui.draggable.prototype._acZoomFix) {
            var D = $.ui.draggable.prototype;
            D._acZoomFix = true;
            // _mouseCapture gets the mousedown (kept as _mouseDownEvent and
            // passed again to _mouseStart), _mouseDrag every move, _mouseStop
            // the mouseup, where the droppables test the drop.
            ["_mouseCapture", "_mouseStart", "_mouseDrag", "_mouseStop"].forEach(function (name) {
                var orig = D[name];
                if (typeof orig !== "function") return;
                D[name] = function (event) {
                    var args = Array.prototype.slice.call(arguments);
                    args[0] = _zoomDragEvent(this, event);
                    return orig.apply(this, args);
                };
            });
            ACM._dragZoomFix = true;
        }
    } catch (e) {}
})();
