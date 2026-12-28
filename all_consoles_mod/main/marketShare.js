// ******************************************************************************************
// FILE: marketShare.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   1. Creates a small custom sidebar on the left edge of the screen.
//   2. First button: opens a market share pie chart overlay showing manufacturer shares.
//
// ARCHITECTURE:
//   - Sidebar is injected once on load via an IIFE.
//   - Pie chart is rendered on an HTML5 <canvas> element.
//   - Data comes from Platforms.allPlatforms + Platforms.getMarketSizeForWeek().
//   - Overlay uses vanilla GDT styling (see marketShare.css).
// ******************************************************************************************

(function () {

    // ── Rename cost per office level ───────────────────────────────
    // GDT currentLevel values (numeric only — no string IDs in vanilla code):
    //   1 = Garage (starting location)
    //   2 = First office ("New office" in GDT upgrade text)
    //   3 = Second office (larger office)
    //   4 = AAA Studio / Research Lab (top tier)
    var RENAME_COST = {
        1:  10000,   // Garage
        2:  25000,   // First office
        3:  75000,   // Second office
        4: 200000    // AAA Studio
    };

    // ── Load CSS ──────────────────────────────────────────────────
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/marketShare.css";
        document.head.appendChild(link);
    })();

    // ── Manufacturer color palette ────────────────────────────────
    var COMPANY_COLORS = {
        // Vanilla parody names
        "Ninvento":   "#E60012",
        "Vonny":      "#003791",
        "Mirconoft":  "#7FBA00",
        "Vena":       "#17569B",
        "Grapple":    "#A2AAAD",
        "KickIT":     "#FF6600",
        "Govodore":   "#6B4226",
        // Real-world names used in custom consoles
        "Nintendo":   "#E60012",
        "Sony":       "#003791",
        "Microsoft":  "#7FBA00",
        "Sega":       "#17569B",
        "Atari":      "#E7442B",
        "Commodore":  "#6B4226",
        "NEC":        "#1D2951",
        "Apple":      "#A2AAAD",
        "Bandai":     "#E8243C",
        "SNK":        "#FFD700",
        "Panasonic":  "#0068B5",
        "Pioneer":    "#CC0000",
        "Philips":    "#0A4D8C",
        "Coleco":     "#8B4513",
        "Mattel":     "#FF0028",
        "Tiger":      "#FF8C00",
        "PC":         "#555555",
        "Other":      "#999999"
    };

    // Fallback colors for companies not in the palette
    var FALLBACK_COLORS = [
        "#8E44AD", "#16A085", "#D35400", "#2C3E50",
        "#C0392B", "#27AE60", "#2980B9", "#F39C12",
        "#1ABC9C", "#9B59B6", "#E74C3C", "#3498DB"
    ];
    var fallbackIndex = 0;

    // ── Sound helper ──────────────────────────────────────────────
    function acPlayBtnSound() { try { createjs.Sound.play("clickSound"); } catch(e) {} }

    function getCompanyColor(name) {
        // Try exact match
        if (COMPANY_COLORS[name]) return COMPANY_COLORS[name];

        // Try partial match (e.g. "NEC / Hudson Soft" → "NEC")
        for (var key in COMPANY_COLORS) {
            if (name.indexOf(key) !== -1) {
                COMPANY_COLORS[name] = COMPANY_COLORS[key];
                return COMPANY_COLORS[key];
            }
        }

        var c = FALLBACK_COLORS[fallbackIndex % FALLBACK_COLORS.length];
        fallbackIndex++;
        COMPANY_COLORS[name] = c;
        return c;
    }

    // ── Normalize company names ───────────────────────────────────
    // Maps parody names to display names for the chart legend
    var DISPLAY_NAMES = {
        "Ninvento":  "Ninvento",
        "Vonny":     "Vonny",
        "Mirconoft": "Mirconoft",
        "Vena":      "Vena",
        "Grapple":   "Grapple",
        "KickIT":    "KickIT",
        "Govodore":  "Govodore"
    };

    // Joint-venture names whose owning brand is NOT the last part. The
    // generic "take the last segment" rule filed "NEC / Hudson Soft" under
    // Hudson Soft while TurboGrafx-CD (company "NEC") went to NEC, so one
    // hardware family was split across two chart slices. Only names listed
    // here are redirected; every other slash name keeps the existing
    // behaviour until it gets an explicit mapping of its own.
    var CANONICAL_COMPANY = {
        "NEC / Hudson Soft": "NEC"
    };

    // Consoles outside Platforms.allPlatforms: the player's own (licensed,
    // not sold out) and friends' consoles in multiplayer (mpDeals.js), which
    // count in this market whether or not this studio bought a licence.
    function extraConsoles(company) {
        var out = [], lists = [company.licencedPlatforms || [], company.availablePlatforms || []];
        var wk = Math.floor(company.currentWeek || 0);
        for (var l = 0; l < lists.length; l++) {
            for (var i = 0; i < lists[l].length; i++) {
                var cp = lists[l][i];
                if (!cp) continue;
                if (cp.isCustom) { if (l === 0 && !cp.soldOut) out.push(cp); }
                else if (cp.acPeerOwner) { try { if (Platforms.getRetireDate(cp) > wk) out.push(cp); } catch (e) {} }
            }
        }
        return out;
    }

    function getCompanyKey(platform) {
        if (platform.id === "PC") return "PC";
        var c = platform.company || "Unknown";
        var canon = CANONICAL_COMPANY[c] || CANONICAL_COMPANY[c.replace(/\s+/g, " ").trim()];
        if (canon) return canon;
        // Normalize slash-separated names: "Panasonic / Nintendo" → "Nintendo"
        if (c.indexOf("/") !== -1) {
            var parts = c.split("/");
            // Use the last part (usually the major brand)
            c = parts[parts.length - 1].trim();
        }
        return c;
    }

    // ── Gather market data ────────────────────────────────────────
    function getMarketData() {
        var company = GameManager.company;
        var currentWeek = company.currentWeek;
        var groups = {};
        var total = 0;

        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var p = Platforms.allPlatforms[i];
            if (!p) continue;
            var pubWeek;
            // A malformed published date would throw and abort the whole
            // market-share build; skip the platform instead (matches the
            // guarded call in getPlatformData).
            try {
                pubWeek = General.getWeekFromDateString(p.published);
            } catch (e) {
                continue;
            }
            var retWeek;

            try {
                retWeek = Platforms.getRetireDate(p);
            } catch (e) {
                continue;
            }

            // Only active platforms
            if (currentWeek < pubWeek || currentWeek >= retWeek) continue;

            var size;
            try {
                size = Platforms.getMarketSizeForWeek(p, currentWeek, company);
            } catch (e) {
                continue;
            }

            if (!size || size <= 0) continue;

            var key = getCompanyKey(p);
            if (!groups[key]) groups[key] = { total: 0, platforms: [] };
            groups[key].total += size;
            groups[key].platforms.push({ name: p.name || p.id, id: p.id, size: size });
            total += size;
        }

        // Include player-created consoles (stored in licencedPlatforms, not
        // allPlatforms) and friends' consoles in multiplayer.
        var licenced = extraConsoles(company);
        for (var j = 0; j < licenced.length; j++) {
            var cp = licenced[j];
            if (!cp) continue;

            var cpPubWeek;
            try {
                cpPubWeek = General.getWeekFromDateString(cp.published);
            } catch (e) {
                continue;
            }
            if (currentWeek <= cpPubWeek) continue;

            var cpSize;
            try {
                cpSize = Platforms.getMarketSizeForWeek(cp, currentWeek, company);
            } catch (e) {
                continue;
            }
            if (!cpSize || cpSize <= 0) continue;

            var cpKey = getCompanyKey(cp);
            if (!groups[cpKey]) groups[cpKey] = { total: 0, platforms: [] };
            groups[cpKey].total += cpSize;
            groups[cpKey].platforms.push({ name: cp.name || cp.id, id: cp.id, size: cpSize });
            total += cpSize;
        }

        // Sort by market share descending
        var sorted = [];
        for (var k in groups) {
            if (groups.hasOwnProperty(k)) {
                sorted.push({
                    company: k,
                    total: groups[k].total,
                    platforms: groups[k].platforms,
                    percent: total > 0 ? (groups[k].total / total * 100) : 0
                });
            }
        }
        sorted.sort(function (a, b) { return b.total - a.total; });

        return { groups: sorted, total: total };
    }

    // Canvas ignores CSS typography and inherited colours. Resolve the same
    // four visual modes the surrounding window uses so separators and labels
    // do not stay vanilla-light after a theme switch.
    function getChartTheme() {
        var body = document.body;
        var tag = body && body.classList && body.classList.contains("acTagMod");
        var dark = body && body.classList && body.classList.contains(tag ? "dark-mode" : "ac-dark-mode");

        if (tag && dark) {
            return { separator: "#363940", empty: "#c1cedf", font: "'Roboto', 'Open Sans', sans-serif" };
        }
        if (tag) {
            return { separator: "#e5eef3", empty: "#4c5660", font: "'Roboto', 'Open Sans', sans-serif" };
        }
        if (dark) {
            return { separator: "#201d15", empty: "#ddd5b5", font: "'Segoe UI', 'Open Sans', sans-serif" };
        }
        return { separator: "#FFF9EF", empty: "#888", font: "'Segoe UI', 'Open Sans', sans-serif" };
    }

    // ── Draw pie chart on canvas ──────────────────────────────────
    function drawPie(canvas, data) {
        var size = 280;
        canvas.width = size;
        canvas.height = size;
        var ctx = canvas.getContext("2d");
        var chartTheme = getChartTheme();
        var cx = size / 2;
        var cy = size / 2;
        var radius = size / 2 - 10;
        var startAngle = -Math.PI / 2;
        ctx.clearRect(0, 0, size, size);

        if (data.groups.length === 0) {
            ctx.fillStyle = chartTheme.empty;
            ctx.font = "14pt " + chartTheme.font;
            ctx.textAlign = "center";
            ctx.fillText("No platforms active".localize(), cx, cy);
            return;
        }

        for (var i = 0; i < data.groups.length; i++) {
            var g = data.groups[i];
            var sliceAngle = (g.total / data.total) * 2 * Math.PI;
            var endAngle = startAngle + sliceAngle;

            // Draw slice
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.arc(cx, cy, radius, startAngle, endAngle);
            ctx.closePath();
            ctx.fillStyle = getCompanyColor(g.company);
            ctx.fill();

            // Thin border between slices
            ctx.strokeStyle = chartTheme.separator;
            ctx.lineWidth = 2;
            ctx.stroke();

            // Label for slices > 6%
            if (g.percent > 6) {
                var midAngle = startAngle + sliceAngle / 2;
                var labelR = radius * 0.65;
                var lx = cx + Math.cos(midAngle) * labelR;
                var ly = cy + Math.sin(midAngle) * labelR;

                ctx.fillStyle = "#fff";
                ctx.font = "bold 10pt " + chartTheme.font;
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";

                // Shadow for readability
                ctx.shadowColor = "rgba(0,0,0,0.6)";
                ctx.shadowBlur = 3;
                ctx.fillText(Math.round(g.percent) + "%", lx, ly);
                ctx.shadowBlur = 0;
            }

            startAngle = endAngle;
        }
    }

    // ── Build legend HTML ─────────────────────────────────────────
    function buildLegend(container, data) {
        container.innerHTML = "";

        // Per-platform boost lookup helper. Returns {boost, contributors} when
        // company.flags has a platform-seller record for the given platform id,
        // null otherwise. Badge shows whenever there's at least one contributor
        // (even at 0% boost right after release) so the player sees feedback
        // immediately, not 10+ weeks later when the rounded percentage finally
        // ticks past 0.5%.
        var company = GameManager && GameManager.company;
        function _psInfo(platformId) {
            if (!platformId || !company || !company.flags) return null;
            var contribs = (company.flags.platformSellerContributors || {})[platformId];
            if (!contribs || !contribs.length) return null;
            var b = (company.flags.platformSellerBoosts || {})[platformId] || 0;
            return { boost: b, contributors: contribs };
        }

        // Format boost as text. Below 0.5% shows "ramping" to convey activity
        // without misleading the player with "+0%". Below 1% shows one decimal.
        function _psBadgeText(boost) {
            var pct = boost * 100;
            if (pct < 0.5) return " ★ " + "ramping".localize();
            if (pct < 1)   return " ★ +" + ACM.dec(pct.toFixed(1)) + "%";
            return " ★ +" + Math.round(pct) + "%";
        }

        for (var i = 0; i < data.groups.length; i++) {
            var g = data.groups[i];
            var item = document.createElement("div");
            item.className = "acLegendItem";

            var swatch = document.createElement("div");
            swatch.className = "acLegendColor";
            swatch.style.backgroundColor = getCompanyColor(g.company);

            var label = document.createElement("span");
            label.className = "acLegendLabel";
            label.textContent = g.isOther ? "Other".localize() : (DISPLAY_NAMES[g.company] || g.company);

            var value = document.createElement("span");
            value.className = "acLegendValue";
            value.textContent = ACM.dec(g.percent.toFixed(1)) + "%";

            item.appendChild(swatch);
            item.appendChild(label);

            // Console view only: trend against the share six months ago
            // (CSS triangles, Chromium 30 lacks glyphs for the arrow
            // characters in the game fonts) and a retire marker for
            // platforms leaving the market soon. Hover gives the numbers.
            // An unchanged share gets no marker at all; a "flat" dash read
            // as a stray hyphen next to the row text.
            if (g.platformId && data.hasTrend) {
                var trend = null;
                var prev = g.prevPercent;
                if (prev === null || prev === undefined) {
                    trend = document.createElement("span");
                    trend.className = "acLegendTrend acTrendNew";
                    trend.title = "New on the market within the last six months".localize();
                } else {
                    var delta = g.percent - prev;
                    if (delta >= 0.5) {
                        trend = document.createElement("span");
                        trend.className = "acLegendTrend acTrendUp";
                        trend.title = "Up from {0}% six months ago".localize().format(ACM.dec(prev.toFixed(1)));
                    } else if (delta <= -0.5) {
                        trend = document.createElement("span");
                        trend.className = "acLegendTrend acTrendDown";
                        trend.title = "Down from {0}% six months ago".localize().format(ACM.dec(prev.toFixed(1)));
                    }
                }
                if (trend) item.appendChild(trend);
            }
            if (g.platformId && g.retiresIn) {
                var ret = document.createElement("span");
                ret.className = "acLegendRetire";
                ret.textContent = "retiring".localize();
                ret.title = g.retiresIn === 1
                    ? "Leaves the market in 1 week".localize()
                    : "Leaves the market in {0} weeks".localize().format(g.retiresIn);
                item.appendChild(ret);
            }

            // Platform-seller badge.
            //   Console view (g.platformId set): full "★ +X%" badge per row.
            //   Company view (g.platforms[] set): aggregate "★" if any of the
            //     company's platforms has a boost — hover shows which ones.
            // Badge is inserted BEFORE the percentage value (left of %).
            var psInfo = null;
            var aggregateBoosted = [];
            if (g.platformId) {
                psInfo = _psInfo(g.platformId);
            } else if (g.platforms && g.platforms.length) {
                for (var aci = 0; aci < g.platforms.length; aci++) {
                    var ainfo = _psInfo(g.platforms[aci].id);
                    if (ainfo) {
                        aggregateBoosted.push({
                            name:         g.platforms[aci].name,
                            boost:        ainfo.boost,
                            contributors: ainfo.contributors
                        });
                    }
                }
            }

            if (psInfo) {
                var badge = document.createElement("span");
                badge.className = "acPSBadge";
                badge.textContent = _psBadgeText(psInfo.boost);

                var lines = ["{0} platform seller(s) boosting this platform:".localize().format(psInfo.contributors.length)];
                for (var ci = 0; ci < psInfo.contributors.length; ci++) {
                    var c = psInfo.contributors[ci];
                    var pctDelivered = c.target > 0
                        ? Math.round(c.delivered / c.target * 100) : 0;
                    lines.push("  - " + (pctDelivered >= 100
                        ? "{0} (score {1}, full)".localize().format(c.gameTitle, ACM.dec(c.score.toFixed(2)))
                        : "{0} (score {1}, ramping {2}%)".localize().format(c.gameTitle, ACM.dec(c.score.toFixed(2)), pctDelivered)));
                }
                badge.title = lines.join("\n");
                item.appendChild(badge);
            } else if (aggregateBoosted.length) {
                var aggBadge = document.createElement("span");
                aggBadge.className = "acPSBadgeAgg";
                aggBadge.textContent = "★";

                var aggLines = ["{0} of this company's platforms have a platform-seller boost:".localize().format(aggregateBoosted.length)];
                for (var bi = 0; bi < aggregateBoosted.length; bi++) {
                    var ab = aggregateBoosted[bi];
                    aggLines.push("  " + ab.name + "  " +
                                  _psBadgeText(ab.boost).replace(/^ /, ""));
                }
                aggBadge.title = aggLines.join("\n");
                item.appendChild(aggBadge);
            }

            // Append percentage value AFTER badge so badge sits to the left of %.
            item.appendChild(value);

            // Tooltip on the row: list individual platforms (company view)
            // or empty string (console view, since platforms[] is empty there).
            // Boosted platforms are annotated with their per-platform boost
            // percentage so the company-view tooltip surfaces hits too.
            var tooltip = g.platforms.map(function (p) {
                var pb = _psInfo(p.id);
                if (pb) return p.name + " (" + _psBadgeText(pb.boost).replace(/^ /, "") + ")";
                return p.name;
            }).join(", ");
            if (tooltip) item.title = tooltip;

            container.appendChild(item);
        }
    }

    // ── Show overlay ──────────────────────────────────────────────
    var isOpen = false;

    function showMarketShare() {
        if (isOpen) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        isOpen = true;
        try { GameManager.pause(true); } catch (e) { }

        var data = getMarketData();
        var backdrop = document.createElement("div");
        backdrop.id = "acMarketShareBackdrop";
        var win = document.createElement("div");
        win.id = "acMarketShareWindow"; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);
        var title = document.createElement("div");
        title.className = "acTitle";
        title.textContent = "Market Share".localize();
        var chartArea = document.createElement("div");
        chartArea.id = "acMarketShareChart";

        var canvas = document.createElement("canvas");
        canvas.id = "acPieCanvas";

        var legend = document.createElement("div");
        legend.id = "acMarketShareLegend";

        chartArea.appendChild(canvas);
        chartArea.appendChild(legend);
        var closeBtn = document.createElement("button");
        closeBtn.className = "acCloseBtn";
        closeBtn.textContent = "Close".localize();

        win.appendChild(title);
        win.appendChild(chartArea);
        win.appendChild(closeBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });

        document.body.appendChild(backdrop);
        document.body.appendChild(win);
        drawPie(canvas, data);
        buildLegend(legend, data);
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                win.classList.add("acShow");
            });
        });
        function close() {
            win.classList.remove("acShow");
            win.classList.add("acHide");

            setTimeout(function () {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                isOpen = false;
                try { GameManager.resume(true); } catch (e) { }
            }, 150);
        }

        // ESC or Close button closes the window
        function onEsc(e) { if (e.keyCode === 27) { e.stopPropagation(); document.removeEventListener('keydown', onEsc); close(); } }
        document.addEventListener('keydown', onEsc);

        function closeAndCleanup() { document.removeEventListener('keydown', onEsc); close(); }
        closeBtn.onclick = function() { acPlayBtnSound(); closeAndCleanup(); };
        backdrop.onclick = closeAndCleanup;
    }

    // ── Per-console market data ────────────────────────────────────

    // Returns top 12 individual platforms + "Other", compatible with drawPie/buildLegend.
    // Each entry also carries its share from TREND_WEEKS ago (null when the
    // platform was not on the market then) and, for platforms leaving within
    // RETIRE_WARN_DATE worth of weeks, the weeks left; the overflow platforms
    // are listed on the "Other" row so its tooltip names them.
    var TREND_WEEKS = 24;
    var RETIRE_WARN_DATE = "1/7/3";   // 26 weeks, scaled with the game length (measured against 1/1/1 so the prologue offset cancels)

    function getPlatformData() {
        var company = GameManager.company;
        var currentWeek = company.currentWeek;
        var prevWeek = currentWeek - TREND_WEEKS;
        var list = [];
        var total = 0;
        var prevTotal = 0;
        var retireWarnWeeks = 26;
        try { retireWarnWeeks = General.getWeekFromDateString(RETIRE_WARN_DATE) - General.getWeekFromDateString("1/1/1"); } catch (eW) {}

        // Market size at an earlier week, 0 when the platform was not on the
        // market then. The previous total is summed over every platform alive
        // at that week (including ones retired since), so the earlier share
        // is the number the chart would have shown at the time.
        function sizeAt(p, week, pubWeek, retWeek) {
            if (week < pubWeek || week >= retWeek) return 0;
            try {
                var s = Platforms.getMarketSizeForWeek(p, week, company);
                return (s && s > 0) ? s : 0;
            } catch (e) { return 0; }
        }

        for (var i = 0; i < Platforms.allPlatforms.length; i++) {
            var p = Platforms.allPlatforms[i];
            if (!p) continue;
            var pubWeek;
            try { pubWeek = General.getWeekFromDateString(p.published); } catch(e) { continue; }
            var retWeek;
            try { retWeek = Platforms.getRetireDate(p); } catch(e) { continue; }
            var prevSize = prevWeek >= 0 ? sizeAt(p, prevWeek, pubWeek, retWeek) : 0;
            prevTotal += prevSize;
            if (currentWeek < pubWeek || currentWeek >= retWeek) continue;
            var size;
            try { size = Platforms.getMarketSizeForWeek(p, currentWeek, company); } catch(e) { continue; }
            if (!size || size <= 0) continue;
            // currentWeek is fractional (game time), so the count is rounded up.
            var weeksLeft = retWeek - currentWeek;
            list.push({ name: p.name || p.id, id: p.id, size: size, prevSize: prevSize,
                        retiresIn: (weeksLeft > 0 && weeksLeft <= retireWarnWeeks) ? Math.ceil(weeksLeft) : null });
            total += size;
        }

        // Player-built consoles live in company.licencedPlatforms and are
        // never pushed to Platforms.allPlatforms by vanilla createConsole,
        // so the console view omitted them entirely even though the
        // manufacturer view (getMarketData) already counts them. Same
        // filtering as there, plus an id guard so a console that somehow
        // appears in both registries is not counted twice.
        var seenIds = {};
        for (var s = 0; s < list.length; s++) { seenIds[list[s].id] = true; }
        var licenced = extraConsoles(company);
        for (var c = 0; c < licenced.length; c++) {
            var cp = licenced[c];
            if (!cp) continue;
            if (seenIds[cp.id]) continue;
            var cpPub;
            try { cpPub = General.getWeekFromDateString(cp.published); } catch (e) { continue; }
            var cpPrev = 0;
            if (prevWeek > cpPub) {
                try { cpPrev = Platforms.getMarketSizeForWeek(cp, prevWeek, company) || 0; } catch (e) { cpPrev = 0; }
                if (cpPrev < 0) cpPrev = 0;
            }
            prevTotal += cpPrev;
            if (currentWeek <= cpPub) continue;
            var cpSize;
            try { cpSize = Platforms.getMarketSizeForWeek(cp, currentWeek, company); } catch (e) { continue; }
            if (!cpSize || cpSize <= 0) continue;
            seenIds[cp.id] = true;
            list.push({ name: cp.name || cp.id, id: cp.id, size: cpSize, prevSize: cpPrev, retiresIn: null });
            total += cpSize;
        }

        list.sort(function (a, b) { return b.size - a.size; });

        var MAX_CONSOLES = 12;
        var groups = [];
        var otherTotal = 0;
        var otherPlatforms = [];
        for (var j = 0; j < list.length; j++) {
            if (j < MAX_CONSOLES) {
                groups.push({
                    company:    list[j].name,  // key used for color + label
                    total:      list[j].size,
                    percent:    total > 0 ? list[j].size / total * 100 : 0,
                    prevPercent: (prevTotal > 0 && list[j].prevSize > 0)
                                    ? list[j].prevSize / prevTotal * 100 : null,
                    retiresIn:  list[j].retiresIn,
                    platforms:  [],
                    platformId: list[j].id    // for platform-seller badge lookup
                });
            } else {
                otherTotal += list[j].size;
                otherPlatforms.push({ name: list[j].name, id: list[j].id });
            }
        }
        if (otherTotal > 0) {
            groups.push({ company: "Other", isOther: true, total: otherTotal,
                          percent: total > 0 ? otherTotal / total * 100 : 0,
                          platforms: otherPlatforms });
        }
        return { groups: groups, total: total, hasTrend: prevWeek >= 0 && prevTotal > 0 };
    }

    // ── Console Market Share overlay ──────────────────────────────
    var isConsoleChartOpen = false;

    function showConsolePieChart() {
        if (isConsoleChartOpen) return;
        if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
        isConsoleChartOpen = true;
        try { GameManager.pause(true); } catch (e) { }

        var data = getPlatformData();

        var backdrop = document.createElement("div");
        backdrop.id = "acMarketShareBackdrop";
        var win = document.createElement("div");
        win.id = "acMarketShareWindow"; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

        var title = document.createElement("div");
        title.className = "acTitle";
        title.textContent = "Console Market Share".localize();

        var chartArea = document.createElement("div");
        chartArea.id = "acMarketShareChart";
        var canvas = document.createElement("canvas");
        canvas.id = "acPieCanvas";
        var legend = document.createElement("div");
        legend.id = "acMarketShareLegend";
        chartArea.appendChild(canvas);
        chartArea.appendChild(legend);

        var closeBtn = document.createElement("button");
        closeBtn.className = "acCloseBtn";
        closeBtn.textContent = "Close".localize();

        win.appendChild(title);
        win.appendChild(chartArea);
        win.appendChild(closeBtn);
        if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });
        document.body.appendChild(backdrop);
        document.body.appendChild(win);

        drawPie(canvas, data);
        buildLegend(legend, data);

        requestAnimationFrame(function () {
            requestAnimationFrame(function () { win.classList.add("acShow"); });
        });

        function close() {
            win.classList.remove("acShow"); win.classList.add("acHide");
            setTimeout(function () {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                isConsoleChartOpen = false;
                try { GameManager.resume(true); } catch (e) { }
            }, 150);
        }
        // ESC or Close button closes the window
        function onEsc(e) { if (e.keyCode === 27) { e.stopPropagation(); document.removeEventListener('keydown', onEsc); close(); } }
        document.addEventListener('keydown', onEsc);

        function closeAndCleanup() { document.removeEventListener('keydown', onEsc); close(); }
        closeBtn.onclick = function() { acPlayBtnSound(); closeAndCleanup(); };
        backdrop.onclick = closeAndCleanup;
    }

    // ── Sign Colour Picker ────────────────────────────────────────
    // Canvas hue strip + saturation/brightness field. Pure Canvas 2D
    // (same primitives as the market-share pie chart) so it is reliable
    // in Chromium 30 without a native color input. Calls onChange(hex)
    // whenever the picked colour changes. The returned object exposes
    // getColor() and destroy() (the latter removes the document-level
    // drag listeners so they do not accumulate across dialog opens).
    function buildSignColorPicker(initialHex, onChange) {
        var FIELD_W = 372, FIELD_H = 120, HUE_H = 16;

        function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

        function hsvToRgb(h, s, v) {
            var c = v * s;
            var x = c * (1 - Math.abs(((h / 60) % 2) - 1));
            var m = v - c;
            var r, g, b;
            if      (h < 60)  { r = c; g = x; b = 0; }
            else if (h < 120) { r = x; g = c; b = 0; }
            else if (h < 180) { r = 0; g = c; b = x; }
            else if (h < 240) { r = 0; g = x; b = c; }
            else if (h < 300) { r = x; g = 0; b = c; }
            else              { r = c; g = 0; b = x; }
            return {
                r: Math.round((r + m) * 255),
                g: Math.round((g + m) * 255),
                b: Math.round((b + m) * 255)
            };
        }

        function rgbToHsv(r, g, b) {
            r /= 255; g /= 255; b /= 255;
            var mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
            var h = 0;
            if (d !== 0) {
                if (mx === r)      h = 60 * (((g - b) / d) % 6);
                else if (mx === g) h = 60 * (((b - r) / d) + 2);
                else               h = 60 * (((r - g) / d) + 4);
            }
            if (h < 0) h += 360;
            return { h: h, s: mx === 0 ? 0 : d / mx, v: mx };
        }

        function hx2(n) { var s = n.toString(16); return s.length < 2 ? "0" + s : s; }

        // Parse the initial colour into hue/sat/val state.
        var ih = (initialHex || "#b3b3b3").replace("#", "");
        var hsv = rgbToHsv(
            parseInt(ih.substr(0, 2), 16) || 0,
            parseInt(ih.substr(2, 2), 16) || 0,
            parseInt(ih.substr(4, 2), 16) || 0
        );
        var hue = hsv.h, sat = hsv.s, val = hsv.v;

        var container = document.createElement("div");
        var label = document.createElement("div");
        label.style.cssText = "font-size:0.85em;opacity:0.7;margin-bottom:8px;";
        label.textContent = "Sign Color".localize();
        container.appendChild(label);

        var svCanvas = document.createElement("canvas");
        svCanvas.width = FIELD_W; svCanvas.height = FIELD_H;
        svCanvas.style.cssText = "display:block;width:100%;cursor:crosshair;";
        container.appendChild(svCanvas);

        var hueCanvas = document.createElement("canvas");
        hueCanvas.width = FIELD_W; hueCanvas.height = HUE_H;
        hueCanvas.style.cssText = "display:block;width:100%;margin-top:8px;margin-bottom:14px;cursor:pointer;";
        container.appendChild(hueCanvas);

        var svCtx = svCanvas.getContext("2d");
        var hueCtx = hueCanvas.getContext("2d");

        function drawHue() {
            var grad = hueCtx.createLinearGradient(0, 0, FIELD_W, 0);
            grad.addColorStop(0,     "#ff0000");
            grad.addColorStop(1 / 6, "#ffff00");
            grad.addColorStop(2 / 6, "#00ff00");
            grad.addColorStop(3 / 6, "#00ffff");
            grad.addColorStop(4 / 6, "#0000ff");
            grad.addColorStop(5 / 6, "#ff00ff");
            grad.addColorStop(1,     "#ff0000");
            hueCtx.fillStyle = grad;
            hueCtx.fillRect(0, 0, FIELD_W, HUE_H);
            var hx = (hue / 360) * FIELD_W;
            hueCtx.strokeStyle = "#000"; hueCtx.lineWidth = 3;
            hueCtx.strokeRect(hx - 2, 0.5, 4, HUE_H - 1);
            hueCtx.strokeStyle = "#fff"; hueCtx.lineWidth = 1.5;
            hueCtx.strokeRect(hx - 2, 0.5, 4, HUE_H - 1);
        }

        function drawSV() {
            var pure = hsvToRgb(hue, 1, 1);
            svCtx.fillStyle = "rgb(" + pure.r + "," + pure.g + "," + pure.b + ")";
            svCtx.fillRect(0, 0, FIELD_W, FIELD_H);
            var gw = svCtx.createLinearGradient(0, 0, FIELD_W, 0);
            gw.addColorStop(0, "rgba(255,255,255,1)");
            gw.addColorStop(1, "rgba(255,255,255,0)");
            svCtx.fillStyle = gw;
            svCtx.fillRect(0, 0, FIELD_W, FIELD_H);
            var gb = svCtx.createLinearGradient(0, 0, 0, FIELD_H);
            gb.addColorStop(0, "rgba(0,0,0,0)");
            gb.addColorStop(1, "rgba(0,0,0,1)");
            svCtx.fillStyle = gb;
            svCtx.fillRect(0, 0, FIELD_W, FIELD_H);
            var mx = sat * FIELD_W, my = (1 - val) * FIELD_H;
            svCtx.beginPath();
            svCtx.arc(mx, my, 6, 0, Math.PI * 2);
            svCtx.strokeStyle = "rgba(0,0,0,0.6)"; svCtx.lineWidth = 3; svCtx.stroke();
            svCtx.beginPath();
            svCtx.arc(mx, my, 6, 0, Math.PI * 2);
            svCtx.strokeStyle = "#fff"; svCtx.lineWidth = 1.5; svCtx.stroke();
        }

        function currentHex() {
            var rgb = hsvToRgb(hue, sat, val);
            return "#" + hx2(rgb.r) + hx2(rgb.g) + hx2(rgb.b);
        }

        // Canvas CSS width may differ from the pixel buffer, so map client
        // coordinates through the element's rendered rect.
        function relX(canvas, e) {
            var r = canvas.getBoundingClientRect();
            return clamp01((e.clientX - r.left) / r.width);
        }
        function relY(canvas, e) {
            var r = canvas.getBoundingClientRect();
            return clamp01((e.clientY - r.top) / r.height);
        }

        var draggingSV = false, draggingHue = false;

        function pickSV(e) {
            sat = relX(svCanvas, e);
            val = 1 - relY(svCanvas, e);
            drawSV();
            if (onChange) onChange(currentHex());
        }
        function pickHue(e) {
            hue = relX(hueCanvas, e) * 360;
            if (hue >= 360) hue = 359.99;
            // A hue is invisible at zero saturation (pure gray, the default
            // sign colour). Give the pick full saturation so choosing a hue
            // from the strip produces a visible colour instead of staying gray.
            if (sat === 0) sat = 1;
            drawHue(); drawSV();
            if (onChange) onChange(currentHex());
        }
        function onMove(e) {
            if (draggingSV) pickSV(e);
            else if (draggingHue) pickHue(e);
        }
        function onUp() { draggingSV = false; draggingHue = false; }

        svCanvas.addEventListener("mousedown", function (e) { draggingSV = true; pickSV(e); });
        hueCanvas.addEventListener("mousedown", function (e) { draggingHue = true; pickHue(e); });
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);

        drawHue();
        drawSV();

        return {
            element: container,
            getColor: currentHex,
            destroy: function () {
                document.removeEventListener("mousemove", onMove);
                document.removeEventListener("mouseup", onUp);
            }
        };
    }

    // ── Company Renamer ───────────────────────────────────────────
    // Cost scales with office level so it feels meaningful at each stage.
    // Uses RENAME_COST defined at top of file.

    function showRenameCompany() {
        var company = GameManager.company;

        // Only available after Corporate Rebranding research is completed.
        if (!company || !company.flags || !company.flags.corporateRebrandingUnlocked) {
            return;
        }

        try { GameManager.pause(true); } catch (e) {}

        var level    = Math.max(1, Math.min(4, company.currentLevel || 1));
        var cost     = RENAME_COST[level];
        var canAfford = company.cash >= cost;
        var backdrop = document.createElement('div');
        backdrop.id  = 'acMarketShareBackdrop';
        var win = document.createElement('div');
        win.id  = 'acMarketShareWindow'; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);
        win.style.maxWidth = '420px';
        var title = document.createElement('div');
        title.className   = 'acTitle';
        title.textContent = 'Rename Company'.localize();
        win.appendChild(title);
        var body = document.createElement('div');
        // flexbox `gap` is unsupported in Chromium 30 — child margins are used instead.
        body.style.cssText = 'padding:18px 24px;display:flex;flex-direction:column;';

        // Current name display
        var curLabel = document.createElement('div');
        curLabel.style.cssText = 'font-size:0.85em;opacity:0.7;margin-bottom:14px;';
        curLabel.textContent = 'Current name: {0}'.localize().format(company.name);
        body.appendChild(curLabel);
        var input = document.createElement('input');
        input.type        = 'text';
        input.className   = 'acRenameInput';
        input.maxLength   = 40;
        input.value       = company.name;
        body.appendChild(input);
        var BUILDING_FONTS = [
            'Calibri', 'Arial', 'Georgia', 'Impact', 'Trebuchet MS',
            'Verdana', 'Courier New', 'Comic Sans MS', 'Palatino Linotype',
            'Lucida Console', 'Segoe UI', 'Tahoma',
            'Times New Roman', 'Franklin Gothic Medium', 'Segoe Script'
        ];
        var fontLabel = document.createElement('div');
        fontLabel.style.cssText = 'font-size:0.85em;opacity:0.7;margin-bottom:14px;';
        fontLabel.textContent = 'Building Font'.localize();
        body.appendChild(fontLabel);

        var fontSelect = document.createElement('select');
        fontSelect.className = 'acRenameSelect';
        var currentFont = (company.flags && company.flags.buildingFont) || 'Calibri';
        for (var fi = 0; fi < BUILDING_FONTS.length; fi++) {
            var opt = document.createElement('option');
            opt.value = BUILDING_FONTS[fi];
            opt.textContent = BUILDING_FONTS[fi];
            // TAG globally pins every element to Roboto with !important. The
            // font picker is the intentional exception: each option previews
            // the building font it represents.
            opt.style.setProperty('font-family', BUILDING_FONTS[fi], 'important');
            if (BUILDING_FONTS[fi] === currentFont) opt.selected = true;
            fontSelect.appendChild(opt);
        }
        function applyFontSelectPreview() {
            fontSelect.style.setProperty('font-family', fontSelect.value, 'important');
        }
        applyFontSelectPreview();
        body.appendChild(fontSelect);

        // Sign colour picker. Default "#b3b3b3" is the grayscale lightness-70
        // equivalent of the untinted sign, so leaving it untouched (or picking
        // that exact value) keeps signColor effectively at the original look.
        var DEFAULT_SIGN_COLOR = '#b3b3b3';
        var currentColor = (company.flags && company.flags.signColor) || DEFAULT_SIGN_COLOR;
        var pickedColor  = currentColor;
        var colorPicker  = buildSignColorPicker(currentColor, function (hex) {
            pickedColor = hex;
            updatePreview();
            updateConfirmState();
        });
        body.appendChild(colorPicker.element);

        // Live sign preview. Drawn on a canvas with the same
        // "<size>pt <font>" ctx.font path the real building sign uses
        // (IsometricCompanyNameVisual), so the chosen font and colour
        // render identically here. A DOM element's style.fontFamily does
        // not apply reliably inside this NW.js page.
        var preview = document.createElement('canvas');
        preview.width = 372;
        preview.height = 60;
        preview.style.cssText = 'display:block;width:100%;margin-bottom:14px;';
        body.appendChild(preview);
        var previewCtx = preview.getContext('2d');
        function updatePreview() {
            var nm = input.value.trim() || company.name;
            previewCtx.fillStyle = '#2b2b2b';
            previewCtx.fillRect(0, 0, preview.width, preview.height);
            previewCtx.textAlign = 'center';
            previewCtx.textBaseline = 'middle';
            // Shrink the size until the name fits, mirroring the sign.
            var size = 34;
            do {
                previewCtx.font = size + 'pt ' + fontSelect.value;
                size -= 2;
            } while (previewCtx.measureText(nm).width > preview.width - 26 && size > 9);
            var cx = preview.width / 2, cy = preview.height / 2;
            // Subtle 3D shadow, then the coloured face.
            previewCtx.fillStyle = 'rgba(0,0,0,0.5)';
            previewCtx.fillText(nm, cx + 2, cy - 2);
            previewCtx.fillStyle = pickedColor;
            previewCtx.fillText(nm, cx, cy);
        }
        updatePreview();

        var costLabel = document.createElement('div');
        costLabel.className = 'acRenameStatus ' + (canAfford ? 'acRenameStatusOk' : 'acRenameStatusError');
        costLabel.textContent = 'Rebranding fee: {0}'.localize().format(UI.getShortNumberString(cost)) +
            (canAfford ? '' : '  ' + '(insufficient funds)'.localize());
        body.appendChild(costLabel);

        win.appendChild(body);

        var btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;justify-content:flex-end;padding:0 24px 18px;';
        var renameUsesTag = !!(document.body && document.body.classList &&
            document.body.classList.contains('acTagMod')) || typeof tagMod !== 'undefined';

        var cancelBtn = document.createElement('button');
        cancelBtn.className   = renameUsesTag
            ? 'whiteButton btn-tm-action btn-tm-action-light'
            : 'whiteButton';
        cancelBtn.textContent = 'Cancel'.localize();
        cancelBtn.style.cssText = 'min-width:90px;padding:6px 14px;margin-right:10px;';

        var confirmBtn = document.createElement('button');
        // Constant class so the button never changes size when it toggles
        // enabled/disabled; the state is shown via opacity instead. Swapping
        // orangeButton/disabledButton resized the button and grew the dialog.
        confirmBtn.className   = renameUsesTag
            ? 'orangeButton acRenameConfirmBtn btn-tm-action btn-tm-action-success'
            : 'orangeButton acRenameConfirmBtn';
        confirmBtn.textContent = 'Confirm'.localize();
        confirmBtn.style.cssText = 'min-width:90px;padding:6px 14px;';
        confirmBtn.disabled = !canAfford;
        if (renameUsesTag && confirmBtn.disabled) confirmBtn.classList.add('disabledButton');

        btnRow.appendChild(cancelBtn);
        btnRow.appendChild(confirmBtn);
        win.appendChild(btnRow);

        document.body.appendChild(backdrop);
        document.body.appendChild(win);
        requestAnimationFrame(function () {
            requestAnimationFrame(function () { win.classList.add('acShow'); });
        });

        setTimeout(function () { input.focus(); input.select(); }, 60);

        // Update cost label and button state live
        function updateConfirmState() {
            var newCost = RENAME_COST[Math.max(1, Math.min(4, company.currentLevel || 1))];
            var nameChanged = input.value.trim() !== company.name;
            var fontChanged = fontSelect.value !== ((company.flags && company.flags.buildingFont) || 'Calibri');
            var colorChanged = pickedColor !== currentColor;
            var ok;
            if (nameChanged) {
                ok = company.cash >= newCost && input.value.trim().length > 0;
            } else {
                ok = fontChanged || colorChanged;
            }
            confirmBtn.disabled = !ok;
            if (renameUsesTag) {
                if (confirmBtn.disabled) confirmBtn.classList.add('disabledButton');
                else confirmBtn.classList.remove('disabledButton');
            }
            // Update cost label. The fixed min-height keeps the dialog from
            // growing when the text appears or clears.
            if (nameChanged) {
                costLabel.className = 'acRenameStatus ' +
                    (company.cash >= newCost ? 'acRenameStatusOk' : 'acRenameStatusError');
                costLabel.textContent = 'Rebranding fee: {0}'.localize().format(UI.getShortNumberString(newCost)) +
                    (company.cash >= newCost ? '' : '  ' + '(insufficient funds)'.localize());
            } else {
                costLabel.className = 'acRenameStatus acRenameStatusOk';
                costLabel.textContent = (fontChanged || colorChanged) ? 'Cosmetic change: Free'.localize() : '';
            }
        }
        input.addEventListener('input', function () { updatePreview(); updateConfirmState(); });
        fontSelect.addEventListener('change', function () {
            applyFontSelectPreview();
            updatePreview();
            updateConfirmState();
        });
        updateConfirmState();

        function doClose() {
            document.removeEventListener('keydown', onEsc);
            colorPicker.destroy();
            win.classList.remove('acShow');
            win.classList.add('acHide');
            setTimeout(function () {
                if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                if (win.parentNode) win.parentNode.removeChild(win);
                try { GameManager.resume(true); } catch (e) {}
            }, 150);
        }

        function doRename() {
            var newName = input.value.trim();
            if (!newName) return;
            var nameChanged = newName !== company.name;
            var fontChanged = fontSelect.value !== ((company.flags && company.flags.buildingFont) || 'Calibri');
            var colorChanged = pickedColor !== currentColor;
            if (!nameChanged && !fontChanged && !colorChanged) return;

            // Only charge if name changed. Recompute cost from CURRENT level so
            // a promotion that happened with the dialog open does not let the
            // player pay the old (cheaper) rate.
            if (nameChanged) {
                var currentCost = RENAME_COST[Math.max(1, Math.min(4, company.currentLevel || 1))];
                if (company.cash < currentCost) return;
                company.adjustCash(-currentCost, 'Company rebranding'.localize());
                company.name = newName;
            }
            // Save selected font and sign colour
            if (!company.flags) company.flags = {};
            company.flags.buildingFont = fontSelect.value;
            if (colorChanged) company.flags.signColor = pickedColor;
            // Refresh status bar and building sign
            try {
                if (VisualsManager && VisualsManager.gameStatusBar) {
                    VisualsManager.gameStatusBar.redraw();
                }
                if (VisualsManager && VisualsManager.updateCompanyNameInOffice) {
                    VisualsManager.updateCompanyNameInOffice();
                    CanvasManager.invalidateBackground();
                }
            } catch (e) {}
            acPlayBtnSound();
            doClose();
        }

        function onEsc(e) {
            if (e.keyCode === 27) { e.stopPropagation(); doClose(); }
            // Enter confirms
            if (e.keyCode === 13 && !confirmBtn.disabled) doRename();
        }
        document.addEventListener('keydown', onEsc);

        cancelBtn.onclick  = function () { acPlayBtnSound(); doClose(); };
        confirmBtn.onclick = function () { if (!confirmBtn.disabled) doRename(); };
        backdrop.onclick   = doClose;
    }


    // Document-level listeners registered by createSidebar. GDT screen
    // transitions re-inject the sidebar, so the previous set is removed
    // first to stop them accumulating across rebuilds.
    var _sidebarDocListeners = [];
    // Intervals owned by the sidebar build, cleared on rebuild so screen
    // transitions cannot stack them.
    var _sidebarTimers = [];

    function createSidebar() {
        _railPlace = "";
        for (var _li = 0; _li < _sidebarDocListeners.length; _li++) {
            // Entries may target window (resize) instead of document.
            var _lt = _sidebarDocListeners[_li].target || document;
            _lt.removeEventListener(_sidebarDocListeners[_li].type, _sidebarDocListeners[_li].fn);
        }
        _sidebarDocListeners = [];
        for (var _ti = 0; _ti < _sidebarTimers.length; _ti++) {
            try { clearInterval(_sidebarTimers[_ti]); } catch (eT) {}
        }
        _sidebarTimers = [];

        // Remove any existing sidebar/menus before building. GDT screen
        // transitions can re-inject a cached copy of the sidebar after the DOM
        // guard already rebuilt one, leaving two #acSidebar elements stacked.
        // Clearing first keeps exactly one live copy with fresh listeners.
        var _stale = document.querySelectorAll("#acSidebar, #acChartMenu, #acStudioMenu");
        for (var _sti = 0; _sti < _stale.length; _sti++) {
            if (_stale[_sti].parentNode) _stale[_sti].parentNode.removeChild(_stale[_sti]);
        }

        // Detect TAG mod, it sets a global `tagMod` object in its Main.js
        if (typeof tagMod !== "undefined") {
            document.body.classList.add("acTagMod");
        }

        var sidebar = document.createElement("div");
        sidebar.id = "acSidebar";

        // ── Chart menu button ("%") ──────────────────────────────
        var menuBtn = document.createElement("div");
        menuBtn.className = "acSidebarBtn";
        menuBtn.id = "acChartMenuBtn";
        menuBtn.textContent = "%";
        menuBtn.title = "Charts".localize();

        // Floating submenu panel (appended to body so it can overflow the sidebar)
        var menu = document.createElement("div");
        menu.id = "acChartMenu";

        function closeMenu() { menu.classList.remove("acChartMenuOpen"); }

        function makeItem(label, fn, disabled) {
            var item = document.createElement("div");
            item.className = "acChartMenuItem" + (disabled ? " acChartMenuItemDisabled" : "");
            item.textContent = label;
            if (!disabled) {
                item.onclick = function () { acPlayBtnSound(); closeMenu(); fn(); };
            }
            menu.appendChild(item);
        }

        // Rebuilt on every open, so the rival rows follow the save's "Rival
        // Studios" switch (rivals.js) without a reload. Revenue & Wealth
        // stays: it charts the player's own revenue and leaves rivals out
        // while the switch is off.
        function rivalsOn() {
            try { return !(window.ACM && typeof ACM.rivalsEnabled === "function") || ACM.rivalsEnabled(); }
            catch (e) { return true; }
        }

        function rebuildMenu() {
            menu.innerHTML = "";
            makeItem("Platform Market Share".localize(), showMarketShare);
            makeItem("Console Market Share".localize(),   showConsolePieChart);
            makeItem("Revenue & Wealth".localize(), function () {
                if (typeof window.acShowRevenueShare === "function") window.acShowRevenueShare();
            });
            makeItem("Your Games".localize(), function () {
                if (typeof window.acShowGameStats === "function") window.acShowGameStats();
            });
            // Rival Fans and Industry Overview also show multiplayer studios
            // (multiplayer.js), so a room keeps them available with the AI
            // rivals switched off.
            var mpPeers = false;
            try { mpPeers = !!(window.ACM && ACM.mp && ACM.mp.hasPeers()); } catch (eMp) {}
            if (rivalsOn() || mpPeers) {
                makeItem("Rival Fans".localize(), function () {
                    if (typeof window.acShowRivalFansChart === "function") window.acShowRivalFansChart();
                });
            }
            if (rivalsOn() || mpPeers) {
                makeItem("Industry Overview".localize(), function () {
                    if (typeof window.acShowIndustryOverview === "function") window.acShowIndustryOverview();
                });
            }
        }



        // Build once on init, rebuild each time menu opens
        rebuildMenu();

        menuBtn.onclick = function () {
            acPlayBtnSound();
            if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
            if (menu.classList.contains("acChartMenuOpen")) {
                closeMenu();
            } else {
                rebuildMenu(); // refresh lock state each open
                var rect = menuBtn.getBoundingClientRect();
                // Anchor to the button's own right edge, not the sidebar's. The
                // rivals widget below the buttons is wider, so sidebar.right
                // would push the menu far out past empty space.
                menu.style.left = (rect.right + 4) + "px";
                // Probe-verified coincidence that holds exactly: the button sits in
                // the zoomed sidebar, so its gBCR is zoom-divided, and the
                // menu is itself zoomed, so its top renders zoom-multiplied.
                // The factors cancel: the raw rect value is correct as-is.
                menu.style.top = rect.top + "px";
                menu.classList.add("acChartMenuOpen");
                _fitMenu(menu);
            }
        };


        // Close when clicking anywhere outside the menu or button
        var _chartMouseDown = function (e) {
            if (!menu.contains(e.target) && e.target !== menuBtn) closeMenu();
        };
        document.addEventListener("mousedown", _chartMouseDown);
        _sidebarDocListeners.push({ type: "mousedown", fn: _chartMouseDown });

        // Esc: only close the submenu — never hide the sidebar itself
        var _chartKeyDown = function (e) {
            if (e.keyCode !== 27) return;
            closeMenu();
        };
        document.addEventListener("keydown", _chartKeyDown);
        _sidebarDocListeners.push({ type: "keydown", fn: _chartKeyDown });

        sidebar.appendChild(menuBtn);

        // ── Studio menu button ("★") ─────────────────────────────
        var studioBtn = document.createElement("div");
        studioBtn.className = "acSidebarBtn";
        studioBtn.id = "acStudioBtn";
        studioBtn.textContent = "\u2605";
        studioBtn.title = "Studio".localize();

        // "New guide content" dot. Sits on the star button while the studio
        // menu is closed, and moves next to the Guide menu item while the menu
        // is open. helpGuide.js clears it for good once the panel is opened.
        function _guideHasNew() {
            try {
                var co = (typeof GameManager !== "undefined") ? GameManager.company : null;
                return !!(typeof window.acGuideHasNew === "function" &&
                          co && window.acGuideHasNew(co));
            } catch (e) { return false; }
        }

        var studioNewDot = document.createElement("div");
        studioNewDot.id = "acStudioNewDot";
        if (!_guideHasNew()) studioNewDot.style.display = "none";
        studioBtn.appendChild(studioNewDot);

        var studioMenu = document.createElement("div");
        studioMenu.id = "acStudioMenu";

        function closeStudioMenu() {
            studioMenu.classList.remove("acStudioMenuOpen");
            // Dot returns to the star button when the menu closes, if still unseen.
            studioNewDot.style.display = _guideHasNew() ? "" : "none";
        }

        function makeStudioItem(label, fn, disabled) {
            var item = document.createElement("div");
            item.className = "acStudioMenuItem" + (disabled ? " acStudioMenuItemDisabled" : "");
            item.textContent = label;
            if (!disabled) {
                item.onclick = function () { acPlayBtnSound(); closeStudioMenu(); fn(); };
            }
            studioMenu.appendChild(item);
            return item;
        }

        function rebuildStudioMenu() {
            studioMenu.innerHTML = "";
            var guideItem = makeStudioItem("Guide".localize(), function () {
                if (typeof window.acShowHelpGuide === "function") window.acShowHelpGuide();
            });
            // While the menu is open the "new" dot sits next to the Guide item.
            if (_guideHasNew()) {
                var menuDot = document.createElement("span");
                menuDot.className = "acStudioMenuNewDot";
                guideItem.appendChild(menuDot);
            }

            makeStudioItem("Notes".localize(), function () {
                if (typeof window.acShowNotes === "function") window.acShowNotes();
            });

            makeStudioItem("News Archive".localize(), function () {
                if (typeof window.acShowNewsArchive === "function") window.acShowNewsArchive();
            });

            makeStudioItem("Platform Partners".localize(), function () {
                if (typeof window.acShowPartners === "function") window.acShowPartners();
            });

            makeStudioItem("Engine licences".localize(), function () {
                if (typeof window.acShowEngineLicences === "function") window.acShowEngineLicences();
            });

            var company = (typeof GameManager !== "undefined") ? GameManager.company : null;
            var flags = company && company.flags;
            var unlocked = flags && flags.corporateRebrandingUnlocked;
            makeStudioItem("Rename Company".localize(), showRenameCompany, !unlocked);
        }

        rebuildStudioMenu();

        studioBtn.onclick = function () {
            acPlayBtnSound();
            if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();
            if (studioMenu.classList.contains("acStudioMenuOpen")) {
                closeStudioMenu();
            } else {
                rebuildStudioMenu();
                var rect = studioBtn.getBoundingClientRect();
                // Anchor to the button's own right edge, not the sidebar's, so
                // the wider rivals widget below does not push the menu far out.
                studioMenu.style.left = (rect.right + 4) + "px";
                studioMenu.style.top = rect.top + "px";  // same zoom-cancel as the chart menu above
                studioMenu.classList.add("acStudioMenuOpen");
                _fitMenu(studioMenu);
                // Dot now shows next to the Guide menu item instead of the button.
                studioNewDot.style.display = "none";
            }
        };

        var _studioMouseDown = function (e) {
            if (!studioMenu.contains(e.target) && e.target !== studioBtn) closeStudioMenu();
        };
        document.addEventListener("mousedown", _studioMouseDown);
        _sidebarDocListeners.push({ type: "mousedown", fn: _studioMouseDown });

        var _studioKeyDown = function (e) {
            if (e.keyCode !== 27) return;
            closeStudioMenu();
        };
        document.addEventListener("keydown", _studioKeyDown);
        _sidebarDocListeners.push({ type: "keydown", fn: _studioKeyDown });

        sidebar.appendChild(studioBtn);

        // High-resolution scaling: sidebar and its floating menus follow
        // the global UI scale factor (1.0 at 1080p and below).
        //
        // Re-applied on viewport change, NOT only at build time. Dialogs
        // recompute the factor on every open, but the sidebar is built
        // once per game session: after a resolution change (GDT's own
        // Window setting in Settings, fullscreen toggle, maximise) or a
        // UI Scale setting change, a build-time-only zoom left the sidebar
        // and its menus at a different scale than every dialog around
        // them, for the rest of the session.
        // Probe-verified: percentage offsets do not scale under zoom, so
        // the stylesheet's top: calc(50% - 30px) plus translateY(-50%)
        // keeps centering correctly on its own. No position compensation.
        function _applySidebarScale() {
            try {
                if (!window.ACM || typeof ACM.getUiScale !== "function") return;
                var f = ACM.getUiScale();
                var z = (f > 1) ? String(f) : "";
                if (sidebar.style.zoom !== z) sidebar.style.zoom = z;
                if (menu.style.zoom !== z) menu.style.zoom = z;
                if (studioMenu.style.zoom !== z) studioMenu.style.zoom = z;
            } catch (e) {}
        }
        _applySidebarScale();

        var _sidebarResize = function () { _applySidebarScale(); };
        window.addEventListener("resize", _sidebarResize);
        _sidebarDocListeners.push({ type: "resize", fn: _sidebarResize, target: window });
        // The UI Scale dropdown writes the setting without a resize event;
        // its change handler (darkMode.js) calls this hook, which replaced
        // a 2 s poll that read the datastore for the whole session.
        window.ACM = window.ACM || {};
        window.ACM.refreshSidebarScale = _applySidebarScale;

        // Attach to document.body (most reliable cross-GDT-version anchor)
        document.body.appendChild(sidebar);
        document.body.appendChild(menu); // outside sidebar to avoid overflow clipping
        document.body.appendChild(studioMenu); // outside sidebar to avoid overflow clipping
    }

    // Whether an open vanilla dialog (its container or a panel hanging off it:
    // window-styled panels, and the development stage's staff and feature
    // panels) overlaps the sidebar. getBoundingClientRect is zoom-divided
    // in Chromium 30, so each rect is multiplied back by its element's
    // cumulative zoom (sidebar: UI Scale; dialog content: uiScale.js).
    function _zoomOf(el) {
        var z = 1;
        for (var n = el; n && n.nodeType === 1 && n !== document.body; n = n.parentNode) {
            var v = parseFloat(window.getComputedStyle(n).zoom);
            if (isFinite(v) && v > 0 && v !== 1) z *= v;
        }
        return z;
    }
    function _realRect(el) {
        var r = el.getBoundingClientRect(), z = _zoomOf(el);
        return { left: r.left * z, right: r.right * z, top: r.top * z, bottom: r.bottom * z, w: r.width, h: r.height };
    }
    function _dialogOverSidebar(sb) {
        var conts = document.querySelectorAll(".simplemodal-container");
        if (!conts.length) return false;
        var s = _realRect(sb);
        if (!(s.w && s.h)) return false;
        for (var i = 0; i < conts.length; i++) {
            var parts = [conts[i]].concat(Array.prototype.slice.call(
                conts[i].querySelectorAll(".windowBorder, .featureStaffAsignPanel, .featureSelectionPanel")));
            for (var j = 0; j < parts.length; j++) {
                var r = _realRect(parts[j]);
                if (!(r.w && r.h)) continue;
                if (r.left < s.right && r.right > s.left && r.top < s.bottom && r.bottom > s.top) return true;
            }
        }
        return false;
    }

    // Whether a window that pauses the game is open: a vanilla dialog, a
    // jQuery UI dialog (the mod's card windows, Game History, settings) or
    // one of the mod's own windows. The game concept dialog is left out:
    // the sidebar stays above it so the charts can be read next to its
    // platform, topic and genre pickers. With a window open the sidebar
    // drops below the window's dark layer, like the rest of the screen.
    function _shown(el) { return !!(el && (el.offsetWidth || el.offsetHeight)); }
    // Returns what is open ("" for nothing), so a probe can tell why.
    function _windowOpen() {
        var conts = document.querySelectorAll(".simplemodal-container");
        for (var i = 0; i < conts.length; i++) {
            if (!_shown(conts[i])) continue;
            if (conts[i].querySelector(".pickPlatformButton, .selectionOverlayContainer")) continue;
            return "simplemodal";
        }
        var dlgs = document.querySelectorAll(".ui-dialog");
        for (var j = 0; j < dlgs.length; j++) {
            if (_shown(dlgs[j]) && !dlgs[j].querySelector("#mainMenu")) {
                var c = dlgs[j].querySelector(".ui-dialog-content");
                return "dialog " + (c && c.id ? c.id : dlgs[j].className.split(" ").slice(0, 2).join("."));
            }
        }
        try { if (window.ACM && typeof ACM.isModWindowOpen === "function" && ACM.isModWindowOpen()) return "mod window"; } catch (e) {}
        return "";
    }

    // What the game's left bar (#barLeft) shows, in real pixels: vanilla's
    // bar is an empty frame 40% of the screen high that holds the console
    // card, and TAG paints its lab and console panel there (about 220 x
    // 615 px at any window size). The union of its visible contents, plus
    // the bar itself when it has a background.
    function _leftBarRect() {
        var bar = document.getElementById("barLeft");
        if (!_shown(bar)) return null;
        var u = null;
        var add = function (el) {
            var cs = window.getComputedStyle(el);
            if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return;
            var r = _realRect(el);
            if (!(r.w && r.h)) return;
            if (!u) { u = { left: r.left, top: r.top, right: r.right, bottom: r.bottom }; return; }
            u.left = Math.min(u.left, r.left); u.top = Math.min(u.top, r.top);
            u.right = Math.max(u.right, r.right); u.bottom = Math.max(u.bottom, r.bottom);
        };
        var bcs = window.getComputedStyle(bar);
        if (bcs.backgroundImage !== "none" || !/^(transparent|rgba\(0, 0, 0, 0\))$/.test(bcs.backgroundColor)) add(bar);
        var all = bar.getElementsByTagName("*");
        for (var i = 0; i < all.length; i++) if (_shown(all[i])) add(all[i]);
        return u;
    }

    // The rail hangs centred from the left edge. When that would put it on
    // what the left bar shows, it moves just below it, if it fits above the
    // menu button in the bottom corner; otherwise it stands beside it. The
    // stylesheet's centring is the default; a move sets real-pixel offsets
    // divided by the sidebar's zoom (px offsets scale with zoom).
    // A window scales the whole game view to 90% (popout-active), which moves
    // the left bar's panel away from the edge; the rail keeps its place while
    // a window is open, and moves only when the same place is found on two
    // ticks in a row, so the popout's 0.12 s transition cannot make it jump.
    var _railPlace = "", _railPending = "";
    function _placeSidebar(sb) {
        var wrap = document.getElementById("gameContainerWrapper");
        if ((wrap && /\bpopout-active\b/.test(wrap.className)) || _windowOpen()) { _railPending = ""; return; }
        var z = parseFloat(sb.style.zoom) || 1;
        var r = sb.getBoundingClientRect();
        var H = r.height * z, W = r.width * z;
        if (!(H && W)) return;
        var vh = window.innerHeight;
        var defTop = vh / 2 - 30 * z - H / 2;
        var mode = "", top = 0, left = 0;
        var bar = _leftBarRect();
        if (bar && bar.left < W && bar.right > 0 && bar.top < defTop + H && bar.bottom > defTop) {
            var floor = vh - 8;
            var corner = [document.getElementById("mainMenuButton"), document.getElementById("tagModVersion")];
            for (var i = 0; i < corner.length; i++) {
                if (!_shown(corner[i])) continue;
                var c = _realRect(corner[i]);
                if (c.left < W && c.top > bar.bottom) floor = Math.min(floor, c.top - 8);
            }
            if (bar.bottom + 8 + H <= floor) {
                mode = "below"; top = bar.bottom + 8;
            } else {
                mode = "beside"; left = bar.right + 6; top = Math.max(8, Math.min(defTop, floor - H));
            }
        }
        var key = mode ? mode + ":" + Math.round(top) + ":" + Math.round(left) + ":" + z : "";
        if (key === _railPlace) { _railPending = ""; return; }
        if (key !== _railPending && _railPlace !== "-") { _railPending = key; return; }
        _railPending = "";
        _railPlace = key;
        if (!mode) {
            sb.style.top = sb.style.left = sb.style.transform = sb.style.webkitTransform = "";
            sb.classList.remove("acSidebarBeside");
            return;
        }
        sb.style.top = (top / z) + "px";
        sb.style.left = (left / z) + "px";
        sb.style.transform = sb.style.webkitTransform = "none";
        if (mode === "beside") sb.classList.add("acSidebarBeside");
        else sb.classList.remove("acSidebarBeside");
    }

    // A menu opens at its button's top; near the bottom of the screen it
    // moves up until it fits. Same zoom rule as the opening code: the
    // menu's top renders at its style value times its zoom.
    function _fitMenu(m) {
        try {
            var z = parseFloat(m.style.zoom) || 1, r = m.getBoundingClientRect();
            var top = r.top * z, h = r.height * z, max = window.innerHeight - 8 - h;
            if (top > max) m.style.top = (Math.max(8, max) / z) + "px";
        } catch (e) {}
    }
    window.ACM = window.ACM || {};
    window.ACM.placeSidebar = function () { var sb = document.getElementById("acSidebar"); if (sb) { _railPlace = "-"; _placeSidebar(sb); } };
    window.ACM.sidebarCover = function () { return _windowOpen(); };

    // ── Init ──────────────────────────────────────────────────────
    // Wait for game to be ready before injecting sidebar
    var initInterval = setInterval(function () {
        if (typeof GameManager !== "undefined" && typeof Platforms !== "undefined" &&
                GameManager.company && !document.getElementById("acSidebar")) {
            clearInterval(initInterval);
            createSidebar();

            // One 400 ms tick for the sidebar guards (three separate timers
            // and the rivals button guard used to run side by side):
            //   every tick   visibility: the buttons act on a running game,
            //                so the sidebar hides on the main menu, the
            //                splash screen and the company-setup dialog, and
            //                its floating menus close with it.
            //   every 8th    DOM guard (3 s as before): rebuild if the
            //                sidebar disappeared or got duplicated by a GDT
            //                screen transition re-injecting a cached copy
            //                (createSidebar clears every copy first), then
            //                let rivals.js re-add its button.
            // Visibility is tested natively (offsetWidth || offsetHeight is
            // jQuery 1.7.2's :visible) and nothing runs while the window is
            // hidden.
            var _vis = function (id) {
                var el = document.getElementById(id);
                return !!(el && (el.offsetWidth || el.offsetHeight));
            };
            var _guardTick = 0;
            setInterval(function () {
                if (document.webkitHidden) return;
                _guardTick++;
                var hasCompany = !!(typeof GameManager !== "undefined" && GameManager && GameManager.company);
                if (hasCompany && _guardTick % 8 === 0) {
                    if (document.querySelectorAll("#acSidebar").length !== 1) {
                        createSidebar();
                    }
                    if (typeof window.acRivalsEnsureButton === "function") {
                        try { window.acRivalsEnsureButton(); } catch (e) {}
                    }
                    // Multiplayer button (mpWindow.js), kept last in the column.
                    if (typeof window.acMpEnsureButton === "function") {
                        try { window.acMpEnsureButton(); } catch (e) {}
                    }
                }
                var sb = document.getElementById("acSidebar");
                if (!sb) return;
                var inGame = false;
                try {
                    var overlayVisible = _vis("mainMenu") || _vis("splashScreen") || _vis("newGameView");
                    inGame = hasCompany && !overlayVisible;
                } catch (e) {}
                var want = inGame ? "" : "none";
                if (sb.style.display !== want) {
                    sb.style.display = want;
                    if (want === "none") {
                        var m1 = document.getElementById("acChartMenu");
                        var m2 = document.getElementById("acStudioMenu");
                        if (m1) m1.classList.remove("acChartMenuOpen");
                        if (m2) m2.classList.remove("acStudioMenuOpen");
                    }
                }
                // The sidebar sits above vanilla's dialogs so its charts can
                // be opened beside the game concept's pickers. Any other open
                // window, and a dialog that reaches it (the development
                // stage's staff panel in a 1024 px wide window), puts it
                // below the window's dark layer instead.
                if (want === "") {
                    _placeSidebar(sb);
                    var under = !!_windowOpen() || _dialogOverSidebar(sb);
                    if (under !== sb.classList.contains("acSidebarUnder")) {
                        if (under) sb.classList.add("acSidebarUnder");
                        else sb.classList.remove("acSidebarUnder");
                    }
                }
            }, 400);
        }
    }, 500);

})();
