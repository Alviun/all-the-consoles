// ******************************************************************************************
// FILE: newsArchive.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   In-game "News Archive": the last 100 notifications the player was shown,
//   readable again from the star sidebar menu. A two-pane window in the
//   Notes layout: a filterable list on the left (date, kind dot, header), the
//   full text with image on the right, plus the option the player picked on
//   a decision.
//
// SYSTEM OVERVIEW:
//   1. Recording happens at DISPLAY time, not at push: UI._showNotification
//      (popups; wrapped after the mod's own patch has replaced the parody
//      names in place) and UI.showNotificationViaSidebar (sidebar bubbles,
//      where the text is still parody and is replaced here). Dialog-type
//      notifications ("{Reviews}", "{Research}", ...) are skipped. A Platform
//      News digest is stored as one entry per platform.
//   2. General.notificationShown carries the chosen option index; the entry
//      with the same notification id gets `choice`.
//   3. Entries are kept newest first in company.flags.acNewsArchive, capped
//      at ENTRY_CAP; text is capped at TEXT_CAP characters; images are stored
//      as file paths only (data URLs and rival markers are dropped).
//
// STATE (company.flags, save-persistent):
//   acNewsArchive: array of { id, week, header, text, image, kind, options, choice }.
// ******************************************************************************************

(function () {

    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/newsArchive.css";
        document.head.appendChild(link);
    })();

    var ENTRY_CAP = 100;
    var TEXT_CAP = 1500;
    var KIND_LABELS = {
        platform: "Platform news",
        industry: "Industry news",
        rival: "Rival studio",
        decision: "Decision",
        report: "Report",
        other: "Message"
    };

    // Rival news (score hits, milestones, closures) is pushed with the
    // studio name as the header and no type; recognized by that name.
    function isRivalHeader(header) {
        try {
            if (typeof window.acGetRivals !== "function") return false;
            var rivals = window.acGetRivals() || [];
            for (var i = 0; i < rivals.length; i++) {
                if (rivals[i] && rivals[i].name && String(header).indexOf(rivals[i].name) === 0) return true;
            }
        } catch (e) {}
        return false;
    }

    function acPlayBtnSound() {
        try { createjs.Sound.play("clickSound"); } catch (e) {}
    }

    function getArchive() {
        try {
            var company = GameManager.company;
            if (!company) return null;
            if (!company.flags) company.flags = {};
            if (!Array.isArray(company.flags.acNewsArchive)) company.flags.acNewsArchive = [];
            return company.flags.acNewsArchive;
        } catch (e) { return null; }
    }

    function parody(text) {
        try {
            if (window.ACM && typeof ACM.replaceParodyNames === "function") return ACM.replaceParodyNames(text);
        } catch (e) {}
        return text;
    }

    function cleanText(text) {
        var t = String(text || "");
        t = t.replace(/\{n\}/g, "\n\n").replace(/\[pause:\d+\]/g, "");
        if (t.length > TEXT_CAP) t = t.substring(0, TEXT_CAP - 3) + "...";
        return t;
    }

    // File paths only. Rival composites are 40 KB data URLs (or their
    // "acrival:" markers) and would bloat the save a hundred times over.
    function cleanImage(img) {
        if (typeof img !== "string" || !img) return null;
        if (img.indexOf("data:") === 0 || img.indexOf("acrival:") === 0) return null;
        return img;
    }

    function kindOf(n) {
        try {
            if (n.acDigest) return "platform";
            if (n.options && n.options.length > 1) return "decision";
            var t = (typeof n.getInferredType === "function") ? n.getInferredType() : n.type;
            if (t === "PlatformNews") return "platform";
            if (t === "IndustryNews") return "industry";
            if (t === "SalesReports" || t === "GameReports") return "report";
            if (isRivalHeader(n.header)) return "rival";
        } catch (e) {}
        return "other";
    }

    function dateLabel(week) {
        var y, m, w;
        try {
            var d = GameManager.company.getDate(week);
            y = d.year; m = d.month; w = d.week;
        } catch (e) {
            var f = Math.floor(week || 0);
            w = f % 4 + 1; var q = f / 4; y = Math.floor(q / 12 + 1); m = Math.floor(q % 12 + 1);
        }
        return "Y{0} M{1} W{2}".localize("date display").format(y, m, w);
    }

    function hasEntry(arc, id) {
        for (var i = 0; i < arc.length; i++) if (arc[i] && arc[i].id === id) return true;
        return false;
    }

    function push(arc, entry) {
        arc.unshift(entry);
        if (arc.length > ENTRY_CAP) arc.splice(ENTRY_CAP, arc.length - ENTRY_CAP);
    }

    function record(n) {
        try {
            if (!n || !n.header || String(n.header).charAt(0) === "{") return;
            var arc = getArchive();
            if (!arc) return;
            var week = GameManager.company.currentWeek;
            if (n.acDigest && n.acDigest.length) {
                for (var i = 0; i < n.acDigest.length; i++) {
                    var e = n.acDigest[i];
                    var id = n.id + "#" + i;
                    if (hasEntry(arc, id)) continue;
                    push(arc, {
                        id: id, week: week,
                        header: (e.kind === "release" ? "{0} Released!" : "{0} Discontinued").localize().format(e.name),
                        text: cleanText(e.text), image: cleanImage(e.image),
                        kind: "platform", options: null, choice: null
                    });
                }
                return;
            }
            if (hasEntry(arc, n.id)) return;
            // A made mod's notices (modMaker.js) keep the words the player wrote.
            var own = function (t) { return n.acMaker ? t : parody(t); };
            push(arc, {
                id: n.id, week: week,
                header: own(String(n.header)),
                text: own(cleanText(n.text)),
                image: cleanImage(n.image || n.previewImage),
                kind: kindOf(n),
                options: (n.options && n.options.length > 1) ? n.options.slice() : null,
                choice: null
            });
        } catch (err) {}
    }

    function setChoice(n, index) {
        try {
            if (!n || !n.options || typeof index !== "number") return;
            var arc = getArchive();
            if (!arc) return;
            for (var i = 0; i < arc.length; i++) {
                if (arc[i] && arc[i].id === n.id) {
                    arc[i].choice = n.options[index] || null;
                    return;
                }
            }
        } catch (e) {}
    }

    // ── Hooks ─────────────────────────────────────────────────────────────
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || UI._acNewsArchiveInstalled) return;
            UI._acNewsArchiveInstalled = true;
            if (typeof UI._showNotification === "function") {
                var origShow = UI._showNotification;
                UI._showNotification = function (n) {
                    var r = origShow.apply(this, arguments);
                    record(n);
                    return r;
                };
            }
            if (typeof UI.showNotificationViaSidebar === "function") {
                var origSide = UI.showNotificationViaSidebar;
                UI.showNotificationViaSidebar = function (n) {
                    var shown = origSide.apply(this, arguments);
                    if (shown) record(n);
                    return shown;
                };
            }
            if (typeof General !== "undefined" && typeof General.notificationShown === "function") {
                var origShown = General.notificationShown;
                General.notificationShown = function (n, index) {
                    var r = origShown.apply(this, arguments);
                    setChoice(n, index);
                    return r;
                };
            }
        } catch (e) {}
    });

    // ── PANEL ─────────────────────────────────────────────────────────────
    function acShowNewsArchive() {
        try {
            if (document.getElementById("acNewsWindow")) return;
            if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
            var arc = getArchive();
            if (arc === null) return;

            acPlayBtnSound();
            try { GameManager.pause(true); } catch (e) {}

            var selectedId = arc.length ? arc[0].id : null;
            var filterText = "";

            var backdrop = document.createElement("div");
            backdrop.id = "acNewsBackdrop";

            var win = document.createElement("div");
            win.id = "acNewsWindow";
            if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

            var title = document.createElement("div");
            title.className = "acNewsTitle";
            title.textContent = "News Archive".localize();
            win.appendChild(title);

            var bodyWrap = document.createElement("div");
            bodyWrap.className = "acNewsBody";
            var listPane = document.createElement("div");
            listPane.className = "acNewsList";
            var readerPane = document.createElement("div");
            readerPane.className = "acNewsReader";
            bodyWrap.appendChild(listPane);
            bodyWrap.appendChild(readerPane);
            win.appendChild(bodyWrap);

            var closeBtn = document.createElement("button");
            closeBtn.className = "acCloseBtn";
            closeBtn.textContent = "Close".localize();
            win.appendChild(closeBtn);
            if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });

            function findEntry(id) {
                for (var i = 0; i < arc.length; i++) if (arc[i].id === id) return arc[i];
                return null;
            }

            function matches(entry) {
                if (!filterText) return true;
                var hay = ((entry.header || "") + " " + (entry.text || "")).toLowerCase();
                return hay.indexOf(filterText) !== -1;
            }

            function renderReader() {
                readerPane.innerHTML = "";
                var entry = selectedId ? findEntry(selectedId) : null;
                if (!entry) {
                    var empty = document.createElement("div");
                    empty.className = "acNewsEmpty";
                    empty.textContent = arc.length
                        ? "Select an item on the left.".localize()
                        : "Nothing here yet. Notifications you dismiss are kept here, the last 100 of them.".localize();
                    readerPane.appendChild(empty);
                    return;
                }
                var head = document.createElement("div");
                head.className = "acNewsReadHead";
                head.textContent = entry.header || "";
                readerPane.appendChild(head);

                var meta = document.createElement("div");
                meta.className = "acNewsReadMeta";
                var dot = document.createElement("span");
                dot.className = "acNewsDot acNewsKind-" + (entry.kind || "other");
                meta.appendChild(dot);
                var metaText = document.createElement("span");
                metaText.textContent = dateLabel(entry.week) + "  ·  " + (KIND_LABELS[entry.kind] || KIND_LABELS.other).localize();
                meta.appendChild(metaText);
                readerPane.appendChild(meta);

                var scroll = document.createElement("div");
                scroll.className = "acNewsReadScroll";
                if (entry.image) {
                    var img = document.createElement("img");
                    img.className = "acNewsReadImg";
                    img.src = entry.image;
                    img.alt = "";
                    img.onerror = function () { if (img.parentNode) img.parentNode.removeChild(img); };
                    scroll.appendChild(img);
                }
                var paras = String(entry.text || "").split(/\n\s*\n/);
                for (var pi = 0; pi < paras.length; pi++) {
                    var p = document.createElement("p");
                    p.className = "acNewsReadText";
                    var lines = paras[pi].split("\n");
                    for (var li = 0; li < lines.length; li++) {
                        if (li) p.appendChild(document.createElement("br"));
                        p.appendChild(document.createTextNode(lines[li]));
                    }
                    scroll.appendChild(p);
                }
                if (entry.options && entry.options.length) {
                    var choice = document.createElement("div");
                    choice.className = "acNewsReadChoice";
                    choice.textContent = entry.choice
                        ? "Your choice: {0}".localize().format(entry.choice)
                        : "Options: {0}".localize().format(entry.options.join(" / "));
                    scroll.appendChild(choice);
                }
                readerPane.appendChild(scroll);
            }

            function selectEntry(id) {
                if (selectedId === id) return;
                selectedId = id;
                renderRows();
                renderReader();
            }

            var rowsWrap = document.createElement("div");
            rowsWrap.className = "acNewsRows";

            function renderRows() {
                rowsWrap.innerHTML = "";
                var shown = 0;
                for (var i = 0; i < arc.length; i++) {
                    (function (entry) {
                        if (!matches(entry)) return;
                        shown++;
                        var row = document.createElement("div");
                        row.className = "acNewsRow" + (entry.id === selectedId ? " acNewsRowActive" : "");
                        var dot = document.createElement("span");
                        dot.className = "acNewsDot acNewsKind-" + (entry.kind || "other");
                        row.appendChild(dot);
                        var textWrap = document.createElement("span");
                        textWrap.className = "acNewsRowText";
                        var date = document.createElement("span");
                        date.className = "acNewsRowDate";
                        date.textContent = dateLabel(entry.week);
                        var lbl = document.createElement("span");
                        lbl.className = "acNewsRowLabel";
                        lbl.textContent = entry.header || "";
                        textWrap.appendChild(date);
                        textWrap.appendChild(lbl);
                        row.appendChild(textWrap);
                        row.onclick = function () { selectEntry(entry.id); };
                        rowsWrap.appendChild(row);
                    })(arc[i]);
                }
                if (!shown) {
                    var none = document.createElement("div");
                    none.className = "acNewsNoMatch";
                    none.textContent = arc.length ? "No match.".localize() : "";
                    rowsWrap.appendChild(none);
                }
            }

            var search = document.createElement("input");
            search.type = "text";
            search.className = "acNewsSearch";
            search.setAttribute("placeholder", "Filter...".localize());
            search.setAttribute("autocomplete", "off");
            search.oninput = function () {
                filterText = String(search.value || "").toLowerCase().replace(/^\s+|\s+$/g, "");
                renderRows();
            };
            search.addEventListener("keydown", function (e) {
                if (e.keyCode === 27 && search.value) {
                    search.value = "";
                    filterText = "";
                    renderRows();
                    e.stopPropagation();
                }
            }, false);
            listPane.appendChild(search);
            listPane.appendChild(rowsWrap);

            renderRows();
            renderReader();

            document.body.appendChild(backdrop);
            document.body.appendChild(win);
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { win.classList.add("acShow"); });
            });

            function doClose() {
                document.removeEventListener("keydown", onEsc);
                win.classList.remove("acShow");
                win.classList.add("acHide");
                setTimeout(function () {
                    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                    if (win.parentNode) win.parentNode.removeChild(win);
                    try { GameManager.resume(true); } catch (e) {}
                }, 150);
            }
            function onEsc(e) {
                if (e.keyCode === 27) { e.stopPropagation(); doClose(); }
            }
            document.addEventListener("keydown", onEsc);
            backdrop.onclick = doClose;
            closeBtn.onclick = function () { acPlayBtnSound(); doClose(); };
        } catch (e) {
            try { GameManager.resume(true); } catch (e2) {}
            var fb = document.getElementById("acNewsBackdrop");
            if (fb && fb.parentNode) fb.parentNode.removeChild(fb);
            var fw = document.getElementById("acNewsWindow");
            if (fw && fw.parentNode) fw.parentNode.removeChild(fw);
        }
    }

    // ── PUBLIC API ────────────────────────────────────────────────────────
    window.acShowNewsArchive = acShowNewsArchive;
    window.ACM = window.ACM || {};
    ACM.newsArchiveRecord = record;
    ACM.newsArchiveChoice = setChoice;
})();
