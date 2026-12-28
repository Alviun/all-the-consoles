// ******************************************************************************************
// FILE: platformSort.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Sort controls for the platform picker in the develop-game dialog. Vanilla
//   sizes that list for ~28 platforms and always sorts by market share; with
//   232 platforms the wall needs more than one ordering:
//     Market share  = vanilla's default order (largest first)
//     Newest        = most recently published first (pairs with the mod's
//                     Platform Novelty RP and New Platform XP mechanics)
//     A-Z           = alphabetical
//   The choice persists in the mod's datastore across sessions. Pure
//   presentation: no data is shown, rows are only reordered.
//
//   The bar is ABSOLUTE-positioned in the overlay's title area: the overlay
//   (.selectionOverlayContainer) is position:absolute and .listContainer is
//   height:92%, so anything inserted in flow above the list pushes rows out
//   of the box. Button theming per the CLAUDE.md four-mode standard: active
//   = orangeButton (native in all themes), idle = own class with variants.
//
//   Load order: after platformGates.js, so this wrapper runs after the gate
//   decoration. Row names are read from the .platformTitle's own text nodes
//   only, so the gate's appended "Requires X" hint never pollutes the name.
// ******************************************************************************************

(function () {
    var CSS_ID = "acPlatformSortCss";
    var MODES = [
        { key: "market", label: "Market" },
        { key: "newest", label: "Newest" },
        { key: "az", label: "A-Z" }
    ];

    function _ensureCss() {
        if (document.getElementById(CSS_ID)) return;
        var link = document.createElement("link");
        link.id = CSS_ID;
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/platformSort.css";
        document.getElementsByTagName("head")[0].appendChild(link);
    }

    function _getMode() {
        try {
            var s = GDT.getDataStore("allconsoles2026").settings;
            if (s && s.acPlatformSortMode) return s.acPlatformSortMode;
        } catch (e) {}
        return "market";
    }

    function _setMode(mode) {
        try {
            var s = GDT.getDataStore("allconsoles2026").settings;
            s.acPlatformSortMode = mode;
            if (typeof DataStore !== "undefined" && DataStore.commit) DataStore.commit();
        } catch (e) {}
    }

    // Unscaled "Y/M/W" -> week index; only used to ORDER platforms, so the
    // game-length scaling does not matter.
    function _dateWeeks(d) {
        try {
            var p = String(d).split("/");
            return (parseInt(p[0], 10) - 1) * 48 + (parseInt(p[1], 10) - 1) * 4 + (parseInt(p[2], 10) - 1);
        } catch (e) {
            return 0;
        }
    }

    // The title's OWN text nodes only: platformGates appends a "Requires X"
    // hint div inside .platformTitle, and template whitespace surrounds the
    // name.
    function _rowName($row) {
        var $t = $row.find(".platformTitle").first();
        if (!$t.length) return "";
        var out = "";
        var nodes = $t[0].childNodes;
        for (var i = 0; i < nodes.length; i++) {
            if (nodes[i].nodeType === 3) out += nodes[i].nodeValue;
        }
        return out.replace(/^\s+|\s+$/g, "");
    }

    // Custom consoles built by the player live in company.licencedPlatforms,
    // not in Platforms.allPlatforms (same lookup split as port.js).
    function _resolveByName(name) {
        try {
            var all = Platforms.allPlatforms || [];
            for (var i = 0; i < all.length; i++) {
                if (all[i] && all[i].name === name) return all[i];
            }
            var lic = (GameManager.company && GameManager.company.licencedPlatforms) || [];
            for (var j = 0; j < lic.length; j++) {
                if (lic[j] && lic[j].name === name) return lic[j];
            }
        } catch (e) {}
        return null;
    }

    function _applySort(mode) {
        var $list = $(".simplemodal-data").find(".listContainer");
        if (!$list.length) return;
        // Vanilla runs UI.createDraggable on the list, and GSAP Draggable
        // wraps ALL rows in a scroll-proxy div: the rows are then one
        // level below .listContainer. Locate the rows' actual parent from
        // a real row instead of assuming direct children.
        var $sample = $list.find(".platformButton").first();
        if (!$sample.length) return;
        var $rowParent = $sample.parent();
        var rows = [];
        var pos = 0;
        $rowParent.children().each(function () {
            var $row = $(this);
            // The "Remove Platform" action row stays pinned at the top.
            if ($row.hasClass("removePlatformButton")) return;
            if (typeof $row.data("acOrigIndex") === "undefined") {
                $row.data("acOrigIndex", pos);
            }
            pos++;
            var name = _rowName($row);
            rows.push({ $row: $row, name: name, p: name ? _resolveByName(name) : null });
        });
        if (!rows.length) return;

        var sorted = rows.slice();
        if (mode === "newest") {
            sorted.sort(function (a, b) {
                var wa = a.p ? _dateWeeks(a.p.published) : -1;
                var wb = b.p ? _dateWeeks(b.p.published) : -1;
                if (wb !== wa) return wb - wa;
                return a.$row.data("acOrigIndex") - b.$row.data("acOrigIndex");
            });
        } else if (mode === "az") {
            sorted.sort(function (a, b) {
                var na = a.name.toLowerCase();
                var nb = b.name.toLowerCase();
                if (na < nb) return -1;
                if (na > nb) return 1;
                return 0;
            });
        } else {
            // "market" = vanilla's own order, restored from the captured
            // original indices.
            sorted.sort(function (a, b) {
                return a.$row.data("acOrigIndex") - b.$row.data("acOrigIndex");
            });
        }
        for (var i = 0; i < sorted.length; i++) {
            $rowParent.append(sorted[i].$row);
        }
        try { $list.scrollTop(0); } catch (e) {}
    }

    function _refreshButtons($bar, activeKey) {
        $bar.find(".acSortBtn").each(function () {
            var $b = $(this);
            var active = $b.attr("data-ac-sort") === activeKey;
            $b.toggleClass("orangeButton", active);
            $b.toggleClass("acSortActive", active);
        });
    }

    function _buildToolbar() {
        var $overlay = $(".simplemodal-data").find(".selectionOverlayContainer");
        if (!$overlay.length) return;
        var $bar = $overlay.find("#acPlatformSortBar");
        if (!$bar.length) {
            $bar = $('<div id="acPlatformSortBar"></div>');
            for (var i = 0; i < MODES.length; i++) {
                (function (mode) {
                    var $btn = $('<div class="acSortBtn"></div>')
                        .attr("data-ac-sort", mode.key)
                        .text(mode.label.localize());
                    $btn.on("click", function (ev) {
                        ev.stopPropagation();
                        if (typeof Sound !== "undefined" && Sound.click) Sound.click();
                        _setMode(mode.key);
                        _refreshButtons($bar, mode.key);
                        _applySort(mode.key);
                    });
                    $bar.append($btn);
                })(MODES[i]);
            }
            $overlay.append($bar);
        }
        _refreshButtons($bar, _getMode());
        $bar.show();
        _fitTitle($overlay, $bar);
    }

    // A translated title longer than "Pick Platform" ("Escoger Plataforma")
    // ran under the bar; the centered text moves right just enough. The
    // title element is shared with the other pickers, which reset it.
    function _fitTitle($overlay, $bar) {
        try {
            var t = $overlay.find(".overlayTitle")[0], b = $bar[0];
            if (!t || !b || !document.createRange) return;
            t.style.paddingLeft = "";
            var r = document.createRange();
            r.selectNodeContents(t);
            var tr = r.getBoundingClientRect(), br = b.getBoundingClientRect();
            if (!tr.width || !br.width) return;
            var overlap = br.right + 8 - tr.left;
            if (overlap > 0) t.style.paddingLeft = Math.ceil(overlap * 2) + "px";
        } catch (e) {}
    }

    // The topic, genre and engine pickers reuse the same overlay: the bar and
    // the title offset belong to the platform list only.
    function _hideForOtherPickers() {
        try {
            var $overlay = $(".simplemodal-data").find(".selectionOverlayContainer");
            $overlay.find("#acPlatformSortBar").hide();
            var t = $overlay.find(".overlayTitle")[0];
            if (t) t.style.paddingLeft = "";
        } catch (e) {}
    }
    (function () {
        if (typeof UI === "undefined") return;
        ["pickTopicClick", "pickGenreClick", "pickSecondGenreClick", "pickEngineClick"].forEach(function (fn) {
            var orig = UI[fn];
            if (typeof orig !== "function" || orig._acSortHide) return;
            UI[fn] = function () {
                var res = orig.apply(this, arguments);
                _hideForOtherPickers();
                return res;
            };
            UI[fn]._acSortHide = true;
        });
    })();

    (function () {
        if (typeof UI === "undefined" || typeof UI.pickPlatformClick !== "function") return;
        var origPickPlatformClick = UI.pickPlatformClick;
        UI.pickPlatformClick = function () {
            var result = origPickPlatformClick.apply(this, arguments);
            try {
                // Only when the platform list actually opened (the click can
                // be a locked/shake no-op in vanilla).
                if ($(".simplemodal-data").find(".listContainer").children().length) {
                    _ensureCss();
                    _buildToolbar();
                    var mode = _getMode();
                    if (mode !== "market") _applySort(mode);
                    // Again once the overlay has its final size.
                    setTimeout(function () {
                        var $ov = $(".simplemodal-data").find(".selectionOverlayContainer");
                        var $b = $ov.find("#acPlatformSortBar");
                        if ($b.length && $b.is(":visible")) _fitTitle($ov, $b);
                    }, 150);
                }
            } catch (e) {}
            return result;
        };
    })();
})();
