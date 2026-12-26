// ******************************************************************************************
// FILE: gameHistorySearch.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   Type-to-find in the Game History dialog (also the Select Game picker used
//   by sequels, remakes, ports and reports). A long career has 100+ entries
//   and vanilla offers only one-at-a-time slider paging.
//
//   Vanilla: the dialog is a royalSlider with one slide per game. A search
//   field in the title row jumps the slider to the first title matching the
//   typed text (prefix first, then substring); ENTER cycles through further
//   matches. Nothing is rebuilt, so the OK/Select flow reads the active slide
//   exactly as before.
//
//   TAG: TAG replaces the slider with a row list in its left side panel. The
//   field sits on its own row under the panel title and filters the rows;
//   when the selected row is filtered out, the first
//   visible row is selected through TAG's own click handler so the detail
//   panel follows.
//
//   UI.showGameHistory is wrapped at mod.allLoaded so the wrapper sits outside
//   TAG's and remakes.js's patches. The field never takes focus on its own;
//   the mod's ENTER-dismiss handler ignores ENTER while a text field has focus.
// ******************************************************************************************

(function () {
    "use strict";

    var STYLE_ID = "acGhSearchCss";
    var CSS =
        ".acGhSearchWrap { position: absolute; z-index: 5; display: flex; align-items: center; }\n" +
        // In vanilla the counter sits under the field: beside it, "1 match" already
        // touched the centred window title, and translated counters are longer.
        "#gameHistoryDialog > .acGhSearchWrap { top: 14px; left: 18px; flex-direction: column; align-items: flex-start; }\n" +
        "#gameHistoryDialog > .acGhSearchWrap .acGhSearchCount { margin: 2px 0 0 3px; }\n" +
        ".acGhSearch { width: 150px; padding: 3px 6px; font: inherit; font-size: 10pt; " +
        "  border: 1px solid #FFD17B; border-radius: 3px; background: #FFF9EF; color: #212121; outline: none; }\n" +
        ".acGhSearch:focus { border-color: #F47A20; }\n" +
        ".acGhSearchCount { margin-left: 6px; font-size: 8.5pt; opacity: 0.7; white-space: nowrap; }\n" +
        "body.ac-dark-mode .acGhSearch { background: #201d15; border-color: #7a5c12; color: #ddd5b5; }\n" +
        // TAG: a row of its own between the panel title and the list (the panel
        // is a flex column whose list takes the rest); inside the 250 px title
        // the field covered "History".
        ".tm-modal-side-panel-left .acGhSearchWrap { position: static; -webkit-flex-shrink: 0; flex-shrink: 0; margin: 8px 4px 0; }\n" +
        "body.acTagMod .acGhSearch { -webkit-flex: 1; flex: 1; width: auto; min-width: 0; font-family: 'Roboto', 'Open Sans', sans-serif; " +
        "  background: #fff; border-color: #b9c4cc; color: #4c5660; }\n" +
        "body.acTagMod .acGhSearch:focus { border-color: #00aeef; }\n" +
        "body.acTagMod.dark-mode .acGhSearch { background: #363940; border-color: #232323; color: #c1cedf; }\n";

    function ensureCss() {
        if (document.getElementById(STYLE_ID)) return;
        var s = document.createElement("style");
        s.id = STYLE_ID;
        s.type = "text/css";
        s.textContent = CSS;
        document.head.appendChild(s);
    }

    function norm(s) {
        return String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
    }

    // Prefix matches first, then substring matches, in list order.
    function rankMatches(titles, query) {
        var q = norm(query);
        if (!q) return [];
        var prefix = [], inner = [];
        for (var i = 0; i < titles.length; i++) {
            var t = norm(titles[i]);
            if (t.indexOf(q) === 0) prefix.push(i);
            else if (t.indexOf(q) !== -1) inner.push(i);
        }
        return prefix.concat(inner);
    }

    function buildField(placeholder) {
        var wrap = document.createElement("div");
        wrap.className = "acGhSearchWrap";
        var input = document.createElement("input");
        input.type = "text";
        input.className = "acGhSearch";
        input.placeholder = placeholder;
        input.setAttribute("autocomplete", "off");
        var count = document.createElement("span");
        count.className = "acGhSearchCount";
        wrap.appendChild(input);
        wrap.appendChild(count);
        // Arrow keys inside the field must not page the slider (royalSlider
        // listens on the document) and letters must not reach vanilla.
        input.addEventListener("keydown", function (e) { e.stopPropagation(); }, false);
        input.addEventListener("keyup", function (e) { e.stopPropagation(); }, false);
        input.addEventListener("keypress", function (e) { e.stopPropagation(); }, false);
        return { wrap: wrap, input: input, count: count };
    }

    // ── Vanilla: royalSlider jump ───────────────────────────────────────────
    function setupVanilla(dlg) {
        var content = dlg.find("#gameHistoryContent");
        var sliderEl = content.find(".gameHistorySliderContainer");
        if (!sliderEl.length) return false;
        var slides = sliderEl.find(".rsSlide");
        if (!slides.length) return false;
        var slider = sliderEl.data("royalSlider");
        if (!slider || typeof slider.goTo !== "function") return false;

        dlg.find("> .acGhSearchWrap").remove();
        // royalSlider mounts only the slides near the current one and
        // recycles the .rsSlide holders, so the DOM held about five titles
        // of a long history and older games came up "no match" (audit
        // 2026-09-07). The slider's own parsed slide list (_slides[i].content,
        // the detached slide markup, in goTo index order) has them all;
        // the mounted holders remain the fallback.
        var titles = [];
        var model = slider._slides;
        if (model && model.length) {
            for (var si = 0; si < model.length; si++) {
                var c = model[si] && model[si].content;
                titles.push(c && c.find ? $(c).find(".gameDetailsTitle").first().text() : "");
            }
        } else {
            slides.each(function () {
                titles.push($(this).find(".gameDetailsTitle").first().text());
            });
        }

        var f = buildField("Find game...".localize());
        var matches = [];
        var cursor = 0;

        function jump() {
            if (!matches.length) return;
            try { slider.goTo(matches[cursor % matches.length]); } catch (e) {}
        }
        function refresh() {
            matches = rankMatches(titles, f.input.value);
            cursor = 0;
            if (!norm(f.input.value)) {
                f.count.textContent = "";
                return;
            }
            f.count.textContent = matches.length
                ? (matches.length === 1 ? "1 match".localize() : "{0} matches".localize().format(matches.length))
                : "no match".localize();
            jump();
        }
        f.input.addEventListener("input", refresh, false);
        f.input.addEventListener("keydown", function (e) {
            var k = e.keyCode || e.which;
            if (k === 13 && matches.length > 1) {
                cursor++;
                jump();
                e.preventDefault();
            } else if (k === 27) {
                f.input.blur();
                e.preventDefault();
            }
        }, false);
        dlg.append(f.wrap);
        fitBesideTitle(dlg, f.input);
        return true;
    }

    // A translated title can start further left than the English one
    // ("Historial de Juegos" ran under the field), so the field is narrowed to
    // end before the title text. Both rects come from the same zoomed dialog,
    // so they share its layout pixels (Chromium 30 fact 1 in CLAUDE.md).
    function fitBesideTitle(dlg, input) {
        try {
            var titleEl = dlg.children(".windowTitle")[0];
            if (!titleEl || !document.createRange) return;
            var range = document.createRange();
            range.selectNodeContents(titleEl);
            var tr = range.getBoundingClientRect(), ir = input.getBoundingClientRect();
            if (!(tr.width > 0) || tr.left >= ir.right + 8) return;
            var extras = ir.width - parseFloat(window.getComputedStyle(input).width);
            var w = Math.floor(tr.left - ir.left - 8 - extras);
            input.style.width = Math.max(80, w) + "px";
        } catch (e) {}
    }

    // ── TAG: row filter ─────────────────────────────────────────────────────
    function setupTag(dlg) {
        var panel = dlg.closest(".ui-dialog").find(".tm-modal-side-panel-left");
        var list = panel.find(".tm-game-list");
        var title = panel.find(".tm-modal-title").first();
        if (!list.length || !title.length) return false;
        var rows = list.find(".btn-tm-list-select");
        if (!rows.length) return false;

        panel.find(".acGhSearchWrap").remove();
        var f = buildField("Find...".localize());

        function refresh() {
            var q = norm(f.input.value);
            var shown = 0;
            var selectedVisible = false;
            var firstVisible = null;
            rows.each(function () {
                var row = $(this);
                var t = norm(row.find(".tm-game-item-title").first().text());
                var hit = !q || t.indexOf(q) !== -1;
                row.toggle(hit);
                if (hit) {
                    shown++;
                    if (!firstVisible) firstVisible = row;
                    if (row.hasClass("selected")) selectedVisible = true;
                }
            });
            f.count.textContent = q ? (shown ? shown + "/" + rows.length : "0/" + rows.length) : "";
            if (q && !selectedVisible && firstVisible) {
                // TAG's own click handler selects the row and rebuilds the
                // detail panel; nothing here reimplements it.
                try { firstVisible.trigger("click"); } catch (e) {}
            }
        }
        f.input.addEventListener("input", refresh, false);
        f.input.addEventListener("keydown", function (e) {
            var k = e.keyCode || e.which;
            if (k === 27) { f.input.blur(); e.preventDefault(); }
        }, false);
        title.after(f.wrap);
        return true;
    }

    function trySetup(attempt) {
        try {
            var dlg = $("#gameHistoryDialog");
            if (!dlg.length || !dlg.is(":visible")) {
                if (attempt < 8) setTimeout(function () { trySetup(attempt + 1); }, 80);
                return;
            }
            ensureCss();
            var tagList = dlg.closest(".ui-dialog").find(".tm-modal-side-panel-left .tm-game-list");
            var ok = tagList.length ? setupTag(dlg) : setupVanilla(dlg);
            if (!ok && attempt < 8) setTimeout(function () { trySetup(attempt + 1); }, 80);
        } catch (e) {}
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || typeof UI.showGameHistory !== "function") return;
            if (UI._acGhSearchInstalled) return;
            UI._acGhSearchInstalled = true;
            var orig = UI.showGameHistory;
            UI.showGameHistory = function () {
                var r = orig.apply(this, arguments);
                setTimeout(function () { trySetup(0); }, 0);
                return r;
            };
        } catch (e) {}
    });
})();
