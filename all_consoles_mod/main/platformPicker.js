// ******************************************************************************************
// FILE: platformPicker.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   The "Custom..." picker for the Platform Set dropdown, built from the game's
//   OWN components so it looks native in vanilla, TAG light and TAG dark:
//     window  = .windowBorder + .windowTitle  (vanilla cream / TAG gradients)
//     grid    = .messagesGrid + .cell odd/even (the Settings > Messages grid)
//     buttons = .messagesConfigButton .orangeButton (slide left/right on click,
//               same TweenMax motion as vanilla's message-type toggles)
//   Only geometry lives in this file (inline styles, so rows can never collapse
//   if a stylesheet fails to load); every color comes from game/TAG CSS.
//
// API:
//   ACM.showPlatformPicker({ seed: [names], onOk(namesArray), onCancel() })
//   seed = platform names starting on the Included side.
//   View mode shows a preset set without letting it change:
//   ACM.showPlatformPicker({ view: true, title, seed, onClose(),
//                            onCustomize(namesArray) })
//   Rows and company headings do not toggle; the footer has Close and, when
//   onCustomize is given, "Customize this set", which closes the view and
//   hands over the set's names.
// ******************************************************************************************

(function () {
    var CSS_ID = "acPlatformPickerCss";

    // Grid geometry, adapted from vanilla's messagesGrid: two equal 256px
    // cells with a 1px lattice gap between columns and below each 46px row.
    // The button is sized to cover its cell EXACTLY (vanilla's 257x44-at-1,1
    // button left a 1px sliver of cell color showing on every side, which
    // reads as a misaligned box on TAG dark's high-contrast cells).
    var CELL_W = 256;
    var COL_W = CELL_W;
    var COL_OFFSET = CELL_W + 1;
    var GRID_W = CELL_W * 2 + 1;
    var ROW_H = 46;
    var CELL_H = ROW_H - 1;
    var GROUP_H = 30;

    function _ensureCss() {
        if (document.getElementById(CSS_ID)) return;
        var link = document.createElement("link");
        link.id = CSS_ID;
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/platformPicker.css";
        document.getElementsByTagName("head")[0].appendChild(link);
    }

    // Unscaled "Y/M/W" -> absolute week index; sorting and the year-1 warning
    // only, so game-length scaling does not matter.
    function _dateWeeks(d) {
        try {
            var p = String(d).split("/");
            return (parseInt(p[0], 10) - 1) * 48 + (parseInt(p[1], 10) - 1) * 4 + (parseInt(p[2], 10) - 1);
        } catch (e) {
            return 999999;
        }
    }

    function _slide($btn, isIn, animate) {
        var x = isIn ? 0 : COL_OFFSET;
        if (typeof TweenMax !== "undefined") {
            if (animate) TweenMax.to($btn, 0.4, { x: x, ease: Power2.easeOut });
            else TweenMax.set($btn, { x: x });
        } else {
            $btn.css("left", (1 + x) + "px");
        }
    }

    window.ACM = window.ACM || {};

    ACM.showPlatformPicker = function (opts) {
        _ensureCss();
        opts = opts || {};
        var snapshot = (window.ACM && ACM._allPlatformsSnapshot) ||
            (typeof Platforms !== "undefined" ? Platforms.allPlatforms : null);
        if (!snapshot || !snapshot.length) return;
        if ($("#acPlatformPickerOverlay").length) return;

        var view = !!opts.view;
        var included = {};
        var seed = opts.seed || [];
        for (var s = 0; s < seed.length; s++) included[seed[s]] = true;

        // Company groups, alphabetical; platforms by published date within.
        var groups = {};
        var order = [];
        for (var i = 0; i < snapshot.length; i++) {
            var p = snapshot[i];
            if (!p || !p.name) continue;
            var co = p.company || "Other".localize();
            if (!groups[co]) { groups[co] = []; order.push(co); }
            groups[co].push(p);
        }
        order.sort(function (a, b) { return a.toLowerCase() < b.toLowerCase() ? -1 : 1; });
        for (var g = 0; g < order.length; g++) {
            groups[order[g]].sort(function (a, b) {
                return _dateWeeks(a.published) - _dateWeeks(b.published);
            });
        }

        var $overlay = $('<div id="acPlatformPickerOverlay"></div>');
        var $win = $('<div id="acPlatformPicker" class="windowBorder"></div>');
        if (view) $win.addClass("acPickerView");

        // Same title structure as the game's windows so vanilla and TAG both
        // style it (TAG pins .windowBorder .windowTitle typography + divider).
        // Labels go in via .text() so a translation can never be parsed as
        // markup (translations.js).
        var $title = $('<div class="windowTitle"><span></span></div>');
        $title.find("span").text(opts.title || "Custom Platform Set".localize());
        var $count = $('<div id="acPickerCount"></div>');
        var $search = $('<input type="text" id="acPickerSearch">')
            .attr("placeholder", "Search platforms...".localize());
        var $colHead = $('<div id="acPickerColHead">' +
            '<span class="acPickerColLabel" style="left:0;width:' + CELL_W + 'px;"></span>' +
            '<span class="acPickerColLabel" style="left:' + COL_OFFSET + 'px;width:' + CELL_W + 'px;"></span>' +
            '</div>');
        $colHead.find(".acPickerColLabel").eq(0).text("Included".localize());
        $colHead.find(".acPickerColLabel").eq(1).text("Excluded".localize());
        var $scroll = $('<div id="acPickerScroll"></div>');
        var $grid = $('<div id="acPickerGrid" class="messagesGrid"></div>').css({
            position: "relative",
            width: GRID_W + "px"
        });
        var $warn = $('<div id="acPickerWarn"></div>');
        var $ok = $('<div id="acPickerOk" class="orangeButton"></div>').text("OK".localize());
        var $cancel = $('<div id="acPickerCancel" class="orangeButton"></div>').text("Cancel".localize());
        if ($("body").hasClass("acTagMod")) {
            $ok.attr("class", "btn-tm-action btn-tm-action-primary");
            $cancel.attr("class", "btn-tm-action btn-tm-action-light");
        }
        var $footer = $('<div id="acPickerFooter"></div>').append($warn).append($cancel);
        if (view) {
            $cancel.text("Close".localize());
            $ok.text("Customize this set".localize());
            if (typeof opts.onCustomize === "function") $footer.append($ok);
        } else {
            $footer.append($ok);
        }

        var total = 0;
        var rows = [];       // { p, $btn, $row, group }
        var groupHeads = {}; // company -> { $head, $label }

        function includedCount() {
            var n = 0;
            for (var r = 0; r < rows.length; r++) if (included[rows[r].p.name]) n++;
            return n;
        }

        function updateGroupHead(co) {
            var head = groupHeads[co];
            if (!head) return;
            var list = groups[co];
            var n = 0;
            for (var k = 0; k < list.length; k++) if (included[list[k].name]) n++;
            head.$label.text(co + " (" + n + "/" + list.length + ")");
        }

        function updateStatus() {
            var n = includedCount();
            $count.text("{0} / {1} included".localize().format(n, total));
            if (view) return;
            var anyAtStart = false;
            for (var r = 0; r < rows.length; r++) {
                var rp = rows[r].p;
                // The game starts on 0/1/1 (own parser: -48); "1/1/1" is 48 weeks in.
                if (included[rp.name] && _dateWeeks(rp.published) <= -48) { anyAtStart = true; break; }
            }
            if (n === 0) {
                $warn.text("At least one platform must be included.".localize());
                $ok.addClass("disabled");
            } else {
                $ok.removeClass("disabled");
                $warn.text(anyAtStart ? "" : "Warning: no included platform is on the market at game start.".localize());
            }
        }

        function toggle(row, animate) {
            included[row.p.name] = !included[row.p.name];
            _slide(row.$btn, !!included[row.p.name], animate);
        }

        for (var gi = 0; gi < order.length; gi++) {
            var co = order[gi];

            // Group header: a full-width grid cell, so vanilla's beige and
            // TAG's light/dark cell colors theme it natively.
            // In view mode the heading gets its own class: the toggle hover
            // rules in platformPicker.css match .acPickerGroup.
            var $head = $('<div class="cell even"></div>').addClass(view ? "acPickerGroupView" : "acPickerGroup").css({
                position: "relative",
                display: "block",
                width: GRID_W + "px",
                height: GROUP_H + "px",
                lineHeight: GROUP_H + "px",
                boxSizing: "border-box"
            });
            var $glabel = $('<span></span>');
            $head.append($glabel);
            groupHeads[co] = { $head: $head, $label: $glabel };
            if (!view) (function (coName) {
                $head.on("click", function () {
                    var list = groups[coName];
                    var anyOut = false;
                    for (var k = 0; k < list.length; k++) {
                        if (!included[list[k].name]) { anyOut = true; break; }
                    }
                    for (var r = 0; r < rows.length; r++) {
                        if (rows[r].group !== coName) continue;
                        if (!!included[rows[r].p.name] !== anyOut) toggle(rows[r], true);
                    }
                    updateGroupHead(coName);
                    updateStatus();
                    if (typeof Sound !== "undefined" && Sound.click) Sound.click();
                });
            })(co);
            $grid.append($head);

            var list = groups[co];
            for (var pi = 0; pi < list.length; pi++) {
                var plat = list[pi];
                total++;

                // One row = two vanilla grid cells (left column "even", right
                // column "odd", the same split vanilla's messages grid uses)
                // plus the sliding button. All geometry inline.
                var $row = $('<div class="acPickerRow"></div>').css({
                    position: "relative",
                    width: GRID_W + "px",
                    height: ROW_H + "px"
                });
                // Vanilla's settings grid separates its cells with 1px of window
                // background showing through (a lattice). border-box keeps the
                // same-color cell borders inside these boxes, and the row's
                // extra pixel below plus the column gap at x = COL_W - 1
                // recreate the lattice; edge-to-edge cells read as oversized.
                var $cellL = $('<div class="cell even"></div>').css({
                    position: "absolute", left: 0, top: 0, boxSizing: "border-box",
                    width: CELL_W + "px", height: CELL_H + "px"
                });
                var $cellR = $('<div class="cell odd"></div>').css({
                    position: "absolute", left: COL_OFFSET + "px", top: 0, boxSizing: "border-box",
                    width: CELL_W + "px", height: CELL_H + "px"
                });
                var $btn = $('<div class="messagesConfigButton orangeButton"></div>')
                    .text(plat.name)
                    .css({
                        position: "absolute", left: 0, top: 0, overflow: "hidden",
                        boxSizing: "border-box", width: CELL_W + "px",
                        height: CELL_H + "px", lineHeight: (CELL_H - 2) + "px"
                    });
                $row.append($cellL).append($cellR).append($btn);
                var row = { p: plat, $btn: $btn, $row: $row, group: co };
                rows.push(row);
                _slide($btn, !!included[plat.name], false);
                // A view shows the set without letting it change: no toggle,
                // and the button takes no pointer so the game's button hover
                // does not suggest one.
                if (view) {
                    $btn.css("pointerEvents", "none");
                    $grid.append($row);
                    continue;
                }
                (function (rowRef, coName) {
                    rowRef.$row.on("click", function () {
                        toggle(rowRef, true);
                        updateGroupHead(coName);
                        updateStatus();
                        if (typeof Sound !== "undefined" && Sound.click) Sound.click();
                    });
                })(row, co);
                $grid.append($row);
            }
            updateGroupHead(co);
        }

        $search.on("input", function () {
            var q = ($(this).val() || "").toLowerCase();
            var visibleByGroup = {};
            for (var r = 0; r < rows.length; r++) {
                var hit = !q || rows[r].p.name.toLowerCase().indexOf(q) !== -1;
                rows[r].$row.toggle(hit);
                if (hit) visibleByGroup[rows[r].group] = true;
            }
            for (var co2 in groupHeads) {
                if (!groupHeads.hasOwnProperty(co2)) continue;
                groupHeads[co2].$head.toggle(!!visibleByGroup[co2]);
            }
        });

        function cleanup() {
            try { $overlay.remove(); } catch (e) {}
        }
        function doCancel() {
            if (typeof Sound !== "undefined" && Sound.click) Sound.click();
            cleanup();
            if (view) {
                if (typeof opts.onClose === "function") opts.onClose();
            } else if (typeof opts.onCancel === "function") opts.onCancel();
        }

        $ok.on("click", function () {
            if ($ok.hasClass("disabled")) return;
            if (typeof Sound !== "undefined" && Sound.click) Sound.click();
            var names = [];
            for (var i2 = 0; i2 < snapshot.length; i2++) {
                var sp = snapshot[i2];
                if (sp && sp.name && included[sp.name]) names.push(sp.name);
            }
            cleanup();
            if (view) {
                if (typeof opts.onCustomize === "function") opts.onCustomize(names);
            } else if (typeof opts.onOk === "function") opts.onOk(names);
        });
        $cancel.on("click", doCancel);

        $scroll.append($grid);
        var $toolbar = $('<div id="acPickerToolbar"></div>').append($search).append($count);
        $win.append($title).append($toolbar).append($colHead).append($scroll).append($footer);

        // The game's own round close button (vanilla red X; TAG restyles it).
        try {
            if (typeof UI !== "undefined" && UI.closeButtonTemplate) {
                var $close = $(UI.closeButtonTemplate);
                // UI.closeButtonTemplate already carries the active theme's
                // native position (vanilla -20px, TAG -28px). Only lift its
                // stacking order here; inline offsets would override both.
                $close.css({ zIndex: 10 });
                $close.on("click", doCancel);
                $win.append($close);
            }
        } catch (e) {}

        // Wheel containment: the scroll area consumes its own wheel events
        // (manual scrollTop + preventDefault kills Chromium 30's scroll
        // chaining into the game view), and the rest of the overlay eats
        // wheel events entirely so the screen behind never moves.
        $scroll.on("mousewheel", function (ev) {
            var oe = ev.originalEvent || ev;
            var delta = oe.wheelDeltaY !== undefined ? oe.wheelDeltaY : (oe.wheelDelta || 0);
            this.scrollTop -= delta;
            ev.preventDefault();
            ev.stopPropagation();
        });
        $overlay.on("mousewheel", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
        });

        try {
            if (window.ACM && typeof ACM.getUiScale === "function") {
                var uiF = ACM.getUiScale();
                if (uiF > 1) $win[0].style.zoom = String(uiF);
            }
        } catch (e) {}

        $overlay.append($win);
        $("body").append($overlay);
        updateStatus();
        if (view && $ok.parent().length) {
            // The stylesheet can still be loading on the first open, so the
            // button's geometry is inline and the fit runs again once it is in.
            $ok.css({
                position: "absolute", top: 0, right: 0, width: "auto", minWidth: "118px",
                padding: "0 18px", height: "44px", lineHeight: "44px", textAlign: "center",
                fontSize: "17px", whiteSpace: "nowrap", boxSizing: "border-box", cursor: "pointer"
            });
            _fitViewButtons($ok, $cancel);
            setTimeout(function () { _fitViewButtons($ok, $cancel); }, 300);
        }
    };

    // "Customize this set" is longer than OK in every language, so in view
    // mode the button sizes to its text and Close sits to its left. A label
    // wider than half the footer gets a smaller font instead of overlapping.
    function _fitViewButtons($ok, $cancel) {
        try {
            if (!$ok.parent().length) return;
            var footerW = $ok.parent().width() || 538;
            if ($ok.outerWidth() > footerW / 2) $ok.css("font-size", "14px");
            $cancel.css("right", ($ok.outerWidth() + 10) + "px");
        } catch (e) {}
    }
})();
