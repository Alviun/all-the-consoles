// ******************************************************************************************
// FILE: gameStats.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
//
// "Your Games": statistics to compare releases, see what earned the most and
// read sales per platform, which neither vanilla (Game History shows one
// game at a time) nor TAG's Info & Stats offers. A window in the Charts menu
// with two tabs:
//   Games   - every released game in a sortable, filterable table (year,
//             genre and topic, size, platforms, score, revenue, costs,
//             profit, fans, best chart position). Clicking a row shows the
//             game's weekly sales (vanilla's salesCashLog) and an estimate of
//             its revenue per platform.
//   Summary - totals by genre, topic, platform and size.
// Everything is read from the save; nothing is stored.
//
// Vanilla keeps one revenue figure per game. The split per platform follows
// the shape of Sales.calculateSales: each platform's market at the release
// week, the multi-platform weights (0.7/0.55 for two, 0.7/0.4/0.3 for
// three), the hardware factor (lowest console tech level / the platform's)
// and the audience fit. The fans term vanilla adds to the first platform and
// a genre factor inside a closure are left out, so it is labelled an
// estimate.
//
// Frame and table colours follow the Industry Overview (gameStats.css, four
// display modes; the TAG frame in tagTheme.css).

(function () {
    "use strict";

    var WIN_ID = "acGameStatsOverlay", BACK_ID = "acGameStatsBackdrop";
    var W = 960;

    (function () {
        try {
            if (document.getElementById("acGameStatsCss")) return;
            var link = document.createElement("link");
            link.id = "acGameStatsCss";
            link.rel = "stylesheet";
            link.href = allconsoles2026_modPath + "/main/gameStats.css";
            document.head.appendChild(link);
        } catch (e) {}
    })();

    function L(s) { try { return s.localize(); } catch (e) { return s; } }
    function num(v) { return typeof v === "number" && isFinite(v) ? v : 0; }
    function shortNum(n) {
        n = Math.round(n || 0);
        var neg = n < 0;
        var s;
        try { s = UI.getShortNumberString(Math.abs(n)); } catch (e) { s = String(Math.abs(n)); }
        return (neg ? "-" : "") + s;
    }
    function avgScore(g) {
        try { if (ACM.getAverageGameScore) { var s = ACM.getAverageGameScore(g); if (typeof s === "number" && !isNaN(s)) return s; } } catch (e) {}
        return g.score || 0;
    }
    function yearOf(co, week) {
        try { var d = co.getDate(week); return d && typeof d.year === "number" ? d.year : 0; } catch (e) { return 0; }
    }
    function sizeLabel(s, mmo) {
        if (mmo) return L("MMO");
        var m = { small: "Small", medium: "Medium", large: "Large", aaa: "AAA" }[s];
        if (!m) return s || "";
        // The game's own Spanish writes "medio" in lower case next to
        // "Pequeño"; a capital first letter keeps the column even.
        try { var t = m.localize("game size"); return t.charAt(0).toUpperCase() + t.slice(1); } catch (e) { return m; }
    }
    function kindOf(g) {
        var f = g.flags || {};
        if (f.isExtensionPack) return "Expansion";
        if (f.portOf) return "Port";
        if (f.isRemake) return "Remake";
        if (g.sequelTo) return "Sequel";
        return "";
    }

    // ── Data ──────────────────────────────────────────────────────────
    function platformShares(co, g) {
        var plats = (g.platforms || []).filter(function (p) { return !!p; });
        if (!plats.length) return [];
        if (plats.length === 1) return [{ p: plats[0], share: 1 }];
        var minTL = 8;
        for (var i = 0; i < plats.length; i++) if (plats[i].id !== "PC") minTL = Math.min(minTL, plats[i].techLevel || 1);
        var w = [], sum = 0;
        for (var r = 0; r < plats.length; r++) {
            var p = plats[r];
            var tl = p.id === "PC" ? minTL : (p.techLevel || 1);
            var A = r === 0 ? 0.7 : r === 1 ? (plats.length === 2 ? 0.55 : 0.4) : r === 2 ? 0.3 : 0;
            var mkt = 0;
            try { mkt = Platforms.getMarketSizeForWeek(p, g.releaseWeek || 0, co) || 0; } catch (e) {}
            var aud = 1;
            try { aud = Platforms.getAudienceWeighting([p], g.targetAudience) || 1; } catch (e2) {}
            var v = Math.max(0, num(mkt * A * (minTL / tl) * aud));
            w.push(v); sum += v;
        }
        return plats.map(function (p, k) { return { p: p, share: sum > 0 ? w[k] / sum : 1 / plats.length }; });
    }

    function rows(co) {
        var out = [];
        var log = co.gameLog || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g) continue;
            var plats = (g.platforms || []).filter(function (p) { return !!p; });
            // One NaN would turn every total into NaN (a probe's leftover
            // game in the sandbox save had revenue NaN).
            var rev = num(typeof g.revenue === "number" ? g.revenue : g.currentSalesCash);
            var cost = num(g.costs);
            out.push({
                g: g, title: g.title || "?", year: yearOf(co, g.releaseWeek), week: g.releaseWeek || 0,
                genre: g.genre ? g.genre.name : "?", genreId: g.genre ? g.genre.id : "",
                genre2: g.secondGenre ? g.secondGenre.name : "",
                topic: g.topic ? g.topic.name : "?", size: g.gameSize || "", mmo: !!(g.flags && g.flags.mmo),
                plats: plats, platNames: plats.map(function (p) { return p.name; }).join(", "),
                score: num(avgScore(g)), rev: rev, cost: cost, profit: rev - cost, fans: num(g.fansChanged),
                // Vanilla keeps topSalesRank at -1 for a game that never charted.
                rank: Math.max(0, num(g.topSalesRank)), onSale: !g.soldOut, kind: kindOf(g)
            });
        }
        return out;
    }

    function summarize(list, keyFn) {
        var by = {}, order = [];
        for (var i = 0; i < list.length; i++) {
            var parts = keyFn(list[i]);
            for (var j = 0; j < parts.length; j++) {
                var k = parts[j].k;
                if (!by[k]) { by[k] = { k: k, games: 0, scoreSum: 0, rev: 0, profit: 0, best: null }; order.push(k); }
                var b = by[k], x = list[i], f = parts[j].f;
                b.games++;
                b.scoreSum += x.score;
                b.rev += x.rev * f;
                b.profit += x.profit * f;
                if (!b.best || x.score > b.best.score) b.best = x;
            }
        }
        return order.map(function (k) { var b = by[k]; b.avg = b.games ? b.scoreSum / b.games : 0; return b; })
            .sort(function (a, b) { return b.profit - a.profit; });
    }

    // ── Window ────────────────────────────────────────────────────────
    function show() {
        if (document.getElementById(WIN_ID)) return;
        var co = null;
        try { co = GameManager.company; } catch (e) {}
        if (!co) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        try { GameManager.pause(true); } catch (e) {}

        var all = rows(co);
        var sortKey = "week", sortAsc = false, filter = { text: "", genre: "", plat: "" }, selected = null, tab = "games";

        var backdrop = document.createElement("div");
        backdrop.id = BACK_ID;
        backdrop.className = "acGsBackdrop";
        var win = document.createElement("div");
        win.id = WIN_ID;
        // Self-centring under CSS zoom, as the Industry Overview (percent
        // offsets are not scaled by zoom, px lengths are).
        win.style.cssText = "position:fixed;left:50%;top:50%;-webkit-transform:translate(-50%,-50%);transform:translate(-50%,-50%);" +
            "width:" + W + "px;z-index:9501;display:-webkit-flex;display:flex;-webkit-flex-direction:column;flex-direction:column";

        var totalRev = 0, totalProfit = 0;
        all.forEach(function (x) { totalRev += x.rev; totalProfit += x.profit; });
        var title = document.createElement("div");
        title.className = "acGsTitle";
        var tl = document.createElement("div");
        var tMain = document.createElement("div"); tMain.className = "acGsTitleMain"; tMain.textContent = L("Your Games");
        var tSub = document.createElement("div"); tSub.className = "acGsTitleSub";
        tSub.textContent = (all.length === 1 ? L("1 game") : L("{0} games").format(all.length)) + " • " +
            L("Revenue") + " " + shortNum(totalRev) + " • " + L("Profit") + " " + shortNum(totalProfit);
        tl.appendChild(tMain); tl.appendChild(tSub);
        // A Close button at the bottom like the mod's other windows; acGsClose
        // stays for the probes.
        var xBtn = document.createElement("div");
        xBtn.className = "acCloseBtn acGsClose";
        xBtn.textContent = L("Close");
        title.appendChild(tl);

        var tabs = document.createElement("div");
        // The classes jQuery UI gives the tabs in the game's Mods and Settings
        // windows, so the game, the mod's dark mode and TAG paint these too.
        tabs.className = "acGsTabs ui-tabs ui-widget ui-widget-content";
        var tabList = document.createElement("ul");
        tabList.className = "ui-tabs-nav ui-helper-reset ui-helper-clearfix ui-widget-header";
        var tabGames = document.createElement("li"), tabSum = document.createElement("li");
        [[tabGames, "Games"], [tabSum, "Summary"]].forEach(function (t) {
            t[0].appendChild(document.createElement("a")).textContent = L(t[1]);
            tabList.appendChild(t[0]);
        });
        tabs.appendChild(tabList);
        function tabClass(on) { return "acGsTab ui-state-default ui-corner-top" + (on ? " acGsTabOn ui-tabs-selected ui-state-active" : ""); }

        var body = document.createElement("div");
        body.className = "acGsBody";

        win.appendChild(title); win.appendChild(tabs); win.appendChild(body); win.appendChild(xBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { xBtn.onclick(); });
        document.body.appendChild(backdrop);
        document.body.appendChild(win);

        var f = 1;
        try {
            if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);
            if (window.ACM && ACM.getUiScale) f = ACM.getUiScale() || 1;
        } catch (eS) {}
        if (!(f > 0)) f = 1;
        win.style.height = Math.round(window.innerHeight * 0.84 / f) + "px";

        function close() {
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            if (win.parentNode) win.parentNode.removeChild(win);
            document.removeEventListener("keydown", onKey, true);
            try { GameManager.resume(true); } catch (e) {}
        }
        // ESC closes; keys typed in the filter box stay out of the game's own
        // handlers (vanilla scrolls the office on arrow keys).
        function onKey(e) {
            if (e.keyCode === 27) { e.stopPropagation(); e.preventDefault(); close(); return; }
            if (e.target && e.target.tagName === "INPUT" && win.contains(e.target)) e.stopPropagation();
        }
        document.addEventListener("keydown", onKey, true);
        xBtn.onclick = function () { try { Sound.click(); } catch (e) {} close(); };
        backdrop.onclick = close;

        function setTab(t) {
            tab = t;
            tabGames.className = tabClass(t === "games");
            tabSum.className = tabClass(t === "summary");
            body.innerHTML = "";
            if (!all.length) {
                var empty = document.createElement("div");
                empty.className = "acGsNote";
                empty.textContent = L("No games released yet.");
                body.appendChild(empty);
                return;
            }
            if (t === "games") buildGames(); else buildSummary();
        }
        tabGames.onclick = function () { try { Sound.click(); } catch (e) {} setTab("games"); };
        tabSum.onclick = function () { try { Sound.click(); } catch (e) {} setTab("summary"); };

        // ── Games tab ──
        var COLS = [
            ["Game", "title", "left"], ["Year", "week", "center"], ["Genre / Topic", "genre", "left"], ["Size", "size", "center"],
            ["Platforms", "platNames", "left"], ["Score", "score", "center"], ["Revenue", "rev", "right"], ["Costs", "cost", "right"],
            ["Profit", "profit", "right"], ["Fans", "fans", "right"], ["Best rank", "rank", "center"]
        ];
        function buildGames() {
            var bar = document.createElement("div");
            bar.className = "acGsFilters";
            var inp = document.createElement("input");
            inp.type = "text";
            inp.className = "acGsSearch";
            inp.placeholder = L("Find game...");
            inp.value = filter.text;
            var selG = document.createElement("select"), selP = document.createElement("select");
            selG.className = selP.className = "acGsSelect";
            var genres = {}, plats = {};
            all.forEach(function (x) { genres[x.genre] = true; x.plats.forEach(function (p) { plats[p.name] = true; }); });
            var addOpts = function (sel, first, keys, cur) {
                var o = document.createElement("option"); o.value = ""; o.textContent = first; sel.appendChild(o);
                Object.keys(keys).sort().forEach(function (k) { var op = document.createElement("option"); op.value = k; op.textContent = k; if (k === cur) op.selected = true; sel.appendChild(op); });
            };
            addOpts(selG, L("All genres"), genres, filter.genre);
            addOpts(selP, L("All platforms"), plats, filter.plat);
            bar.appendChild(inp); bar.appendChild(selG); bar.appendChild(selP);
            body.appendChild(bar);

            var scroll = document.createElement("div");
            scroll.className = "acGsScroll";
            var tbl = document.createElement("table");
            tbl.className = "acGsTable";
            var thead = document.createElement("thead"), hr = document.createElement("tr");
            hr.className = "acGsHead";
            var ths = [];
            COLS.forEach(function (c) {
                var th = document.createElement("th");
                th.className = "acGsTh acGsSortable";
                th.style.textAlign = c[2];
                th.onclick = function () {
                    if (sortKey === c[1]) sortAsc = !sortAsc; else { sortKey = c[1]; sortAsc = c[2] === "left"; }
                    fill(); heads();
                };
                hr.appendChild(th); ths.push(th);
            });
            thead.appendChild(hr); tbl.appendChild(thead);
            var tbody = document.createElement("tbody");
            tbl.appendChild(tbody);
            scroll.appendChild(tbl);
            body.appendChild(scroll);
            var detail = document.createElement("div");
            detail.className = "acGsDetail";
            body.appendChild(detail);

            function heads() {
                COLS.forEach(function (c, i) { ths[i].textContent = L(c[0]) + (c[1] === sortKey ? (sortAsc ? " ↑" : " ↓") : ""); });
            }
            function visible() {
                var t = filter.text.toLowerCase();
                return all.filter(function (x) {
                    if (t && x.title.toLowerCase().indexOf(t) === -1) return false;
                    if (filter.genre && x.genre !== filter.genre) return false;
                    if (filter.plat && !x.plats.some(function (p) { return p.name === filter.plat; })) return false;
                    return true;
                }).sort(function (a, b) {
                    var av = a[sortKey], bv = b[sortKey];
                    if (sortKey === "rank") { av = av || 1e9; bv = bv || 1e9; }
                    var c = typeof av === "string" ? av.localeCompare(bv) : av - bv;
                    return sortAsc ? c : -c;
                });
            }
            function fill() {
                tbody.innerHTML = "";
                var list = visible();
                list.forEach(function (x, idx) {
                    var tr = document.createElement("tr");
                    tr.className = "acGsRow" + (idx % 2 ? " acGsRowAlt" : "") + (x === selected ? " acGsRowSel" : "");
                    var cells = [
                        [x.title + (x.kind ? "  · " + L(x.kind) : ""), "acGsGame"],
                        // The column header says Year; "Y" is not every
                        // language's date letter (zhcn writes 0年).
                        [String(x.year), ""],
                        [x.genre + (x.genre2 ? "-" + x.genre2 : "") + " / " + x.topic, "acGsMuted"],
                        [sizeLabel(x.size, x.mmo), ""],
                        [x.platNames, "acGsMuted"],
                        [x.score ? ACM.dec(x.score.toFixed(1)) : "-", x.score >= 9 ? "acGsBest" : ""],
                        [shortNum(x.rev), ""], [shortNum(x.cost), ""],
                        [shortNum(x.profit), x.profit < 0 ? "acGsLoss" : ""],
                        [shortNum(x.fans), ""], [x.rank ? "#" + x.rank : "-", ""]
                    ];
                    cells.forEach(function (c, i) {
                        var td = document.createElement("td");
                        td.className = "acGsCell" + (c[1] ? " " + c[1] : "") + (COLS[i][2] === "right" ? " acGsNum" : "");
                        td.style.textAlign = COLS[i][2];
                        td.textContent = c[0];
                        if (i === 0 && x.onSale) { var b = document.createElement("span"); b.className = "acGsOnSale"; b.textContent = L("On sale"); td.appendChild(b); }
                        tr.appendChild(td);
                    });
                    tr.onclick = function () { try { Sound.click(); } catch (e) {} selected = x; fill(); showDetail(x); };
                    tbody.appendChild(tr);
                });
                if (!list.length) {
                    var tr0 = document.createElement("tr"), td0 = document.createElement("td");
                    td0.colSpan = COLS.length; td0.className = "acGsCell acGsMuted"; td0.textContent = L("no match");
                    tr0.appendChild(td0); tbody.appendChild(tr0);
                }
            }
            function showDetail(x) {
                detail.innerHTML = "";
                if (!x) {
                    var hint = document.createElement("div");
                    hint.className = "acGsNote";
                    hint.textContent = L("Click a game for its weekly sales and revenue by platform.");
                    detail.appendChild(hint);
                    return;
                }
                var left = document.createElement("div"), right = document.createElement("div");
                left.className = "acGsDetailPart"; right.className = "acGsDetailPart";
                var h1 = document.createElement("div"); h1.className = "acGsDetailHead"; h1.textContent = L("Weekly sales") + ": " + x.title;
                left.appendChild(h1);
                var canvas = document.createElement("canvas");
                canvas.width = 430; canvas.height = 110;
                canvas.className = "acGsChart";
                left.appendChild(canvas);
                drawSales(canvas, x.g.salesCashLog || []);
                var h2 = document.createElement("div"); h2.className = "acGsDetailHead"; h2.textContent = L("Revenue by platform (estimate)");
                right.appendChild(h2);
                platformShares(co, x.g).forEach(function (s) {
                    var row = document.createElement("div"); row.className = "acGsSplit";
                    var nm = document.createElement("span"); nm.className = "acGsSplitName"; nm.textContent = s.p.name;
                    var track = document.createElement("span"); track.className = "acGsSplitTrack";
                    var fillEl = document.createElement("span"); fillEl.className = "acGsSplitFill"; fillEl.style.width = Math.round(s.share * 100) + "%";
                    track.appendChild(fillEl);
                    var val = document.createElement("span"); val.className = "acGsSplitVal";
                    val.textContent = shortNum(x.rev * s.share) + " (" + Math.round(s.share * 100) + "%)";
                    row.appendChild(nm); row.appendChild(track); row.appendChild(val);
                    right.appendChild(row);
                });
                if (x.plats.length > 1) {
                    var note = document.createElement("div"); note.className = "acGsNote acGsSmall";
                    note.textContent = L("Estimated from each platform's market at release, its place in the platform list and the audience fit.");
                    right.appendChild(note);
                }
                detail.appendChild(left); detail.appendChild(right);
            }
            inp.oninput = inp.onkeyup = function () { if (filter.text !== inp.value) { filter.text = inp.value; fill(); } };
            selG.onchange = function () { filter.genre = selG.value; fill(); };
            selP.onchange = function () { filter.plat = selP.value; fill(); };
            heads(); fill(); showDetail(selected);
        }

        // The chart's bar colour per display mode (the same accents as the
        // tabs and the platform bars in gameStats.css).
        function accent() {
            var $b = $(document.body);
            if ($b.hasClass("acTagMod")) return $b.hasClass("dark-mode") ? "#6dcff6" : "#00aeef";
            return $b.hasClass("ac-dark-mode") ? "#e8c06a" : "#F47A20";
        }
        function drawSales(canvas, log) {
            var ctx = canvas.getContext("2d");
            if (!ctx) return;
            var w = canvas.width, h = canvas.height, pad = 14;
            ctx.clearRect(0, 0, w, h);
            var ink = "#888";
            try { ink = window.getComputedStyle(win).color || ink; } catch (e) {}
            ctx.strokeStyle = ink; ctx.globalAlpha = 0.35; ctx.beginPath(); ctx.moveTo(0, h - pad + 0.5); ctx.lineTo(w, h - pad + 0.5); ctx.stroke(); ctx.globalAlpha = 1;
            if (!log.length) return;
            var max = 0;
            for (var i = 0; i < log.length; i++) max = Math.max(max, log[i] || 0);
            if (!(max > 0)) return;
            var bw = Math.max(1, (w - 2) / log.length);
            ctx.fillStyle = accent();
            for (var j = 0; j < log.length; j++) {
                var bh = Math.round((h - pad - 14) * (log[j] || 0) / max);
                ctx.fillRect(1 + j * bw, h - pad - bh, Math.max(1, bw - 1), bh);
            }
            ctx.fillStyle = ink;
            ctx.font = "10px sans-serif";
            ctx.fillText(shortNum(max), 2, 10);
            ctx.fillText(L("Week {0}").format(1), 2, h - 2);
            var last = L("Week {0}").format(log.length);
            ctx.fillText(last, w - ctx.measureText(last).width - 2, h - 2);
        }

        // ── Summary tab ──
        function buildSummary() {
            var scroll = document.createElement("div");
            scroll.className = "acGsScroll acGsSumGrid";
            var defs = [
                ["By genre", function (x) { return [{ k: x.genre, f: 1 }]; }],
                ["By topic", function (x) { return [{ k: x.topic, f: 1 }]; }],
                ["By platform", function (x) { return platformShares(co, x.g).map(function (s) { return { k: s.p.name, f: s.share }; }); }],
                ["By size", function (x) { return [{ k: sizeLabel(x.size, x.mmo), f: 1 }]; }]
            ];
            defs.forEach(function (d) {
                var box = document.createElement("div");
                box.className = "acGsSumBox";
                var h = document.createElement("div"); h.className = "acGsDetailHead"; h.textContent = L(d[0]);
                box.appendChild(h);
                var tbl = document.createElement("table"); tbl.className = "acGsTable";
                var hr = document.createElement("tr"); hr.className = "acGsHead";
                [["", "left"], ["Games", "center"], ["Avg score", "center"], ["Revenue", "right"], ["Profit", "right"], ["Best game", "left"]].forEach(function (c) {
                    var th = document.createElement("th"); th.className = "acGsTh"; th.style.textAlign = c[1]; th.textContent = c[0] ? L(c[0]) : ""; hr.appendChild(th);
                });
                var thead = document.createElement("thead"); thead.appendChild(hr); tbl.appendChild(thead);
                var tb = document.createElement("tbody");
                summarize(all, d[1]).forEach(function (b, i) {
                    var tr = document.createElement("tr");
                    tr.className = "acGsRow" + (i % 2 ? " acGsRowAlt" : "");
                    [[b.k, "left", "acGsGame"], [String(b.games), "center", ""], [ACM.dec(b.avg.toFixed(1)), "center", b.avg >= 9 ? "acGsBest" : ""],
                     [shortNum(b.rev), "right", ""], [shortNum(b.profit), "right", b.profit < 0 ? "acGsLoss" : ""],
                     [b.best ? b.best.title + " (" + ACM.dec(b.best.score.toFixed(1)) + ")" : "-", "left", "acGsMuted"]].forEach(function (c) {
                        var td = document.createElement("td"); td.className = "acGsCell" + (c[2] ? " " + c[2] : "") + (c[1] === "right" ? " acGsNum" : ""); td.style.textAlign = c[1]; td.textContent = c[0]; tr.appendChild(td);
                    });
                    tb.appendChild(tr);
                });
                tbl.appendChild(tb);
                box.appendChild(tbl);
                if (d[0] === "By platform") {
                    var note = document.createElement("div"); note.className = "acGsNote acGsSmall";
                    note.textContent = L("Games on several platforms count on each; their revenue is split by the estimate.");
                    box.appendChild(note);
                }
                scroll.appendChild(box);
            });
            body.appendChild(scroll);
        }

        setTab(tab);
    }

    window.acShowGameStats = show;
    window.ACM = window.ACM || {};
    ACM.gameStats = { show: show, platformShares: function (g) { try { return platformShares(GameManager.company, g); } catch (e) { return []; } } };
})();
