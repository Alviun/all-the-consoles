// ******************************************************************************************
// FILE: consoleBuild.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Which genres and audiences a studio's own console suits.
//
// The game copies them from the studio's games: the two genres it made most
// get 1.0, and the audiences 1.0/0.9/0.8 in the order it served them. Here
// they come from choices instead, in the order real consoles got them:
//
//   Lead genres     picked in the builder (Feature Selection screen): up to
//                   two genres at 1.0 and the rest at 0.8, or none for an
//                   all-round console at 0.9. Preset to the studio's two
//                   most-made genres, so pressing on gives the game's result.
//   Content policy  picked in the builder: Family-friendly (as Nintendo's
//                   1988 guidelines), All ages (rated games for everyone) or
//                   Open to mature games (as Sega's own ratings and the
//                   Xbox). It sets the audience; preset from the audience
//                   the studio served most.
//   Hardware        a motion sensor or a touchscreen draws people who never
//                   played (Wii, DS, Kinect): Everyone +0.1.
//   The controller  a decision when the build is PAD_AT done: twin sticks
//                   for action and older players, a pointer with a keyboard
//                   for strategy and simulation, or a simple pad for casual
//                   games and children.
//   Drift           every new year each audience moves at most DRIFT_STEP
//                   towards the mix of games released on the console in the
//                   year before (the studio's and the AI studios'), and never
//                   more than DRIFT_MAX from where it launched: the library
//                   changes who owns a console, as GTA III did for the PS2.
//
// All weights stay within 0.6-1.0. A console built before this file keeps
// its weights and does not drift (it has no acBuild).
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};

    var GENRES = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"];
    var AUDIENCES = ["young", "everyone", "mature"];
    var FOCUS = 1, REST = 0.8, ALL_ROUND = 0.9, MAX_PICKS = 2;
    var W_MIN = 0.6, W_MAX = 1;

    var POLICY_ORDER = ["family", "all", "open"];
    var POLICIES = {
        family: { name: "Family-friendly", aw: [1, 0.9, 0.6],
            desc: "No blood or adult themes. Parents trust it, but older players look elsewhere." },
        all: { name: "All ages", aw: [0.9, 1, 0.8],
            desc: "Games for every age, with an age rating on the box." },
        open: { name: "Open to mature games", aw: [0.7, 0.9, 1],
            desc: "Mature games are welcome. Older players come, and some parents stay away." }
    };

    var NEW_INPUT_EVERYONE = 0.1;   // motion sensor or touchscreen

    var PAD_ID = "allconsoles2026-console-pad";
    var PAD_AT = 0.4;
    var PAD_ORDER = ["sticks", "pointer", "simple"];
    var PADS = {
        sticks: { name: "Twin sticks and triggers", g: { Action: 0.1 }, a: [0, 0, 0.05] },
        pointer: { name: "Pointer and keyboard", g: { Strategy: 0.1, Simulation: 0.1 }, a: [0, 0, 0] },
        simple: { name: "A simple, chunky pad", g: { Casual: 0.1 }, a: [0.1, 0, 0] }
    };

    var DRIFT_STEP = 0.05, DRIFT_MAX = 0.1;

    var FIT_WORDS = [[0.95, "strong"], [0.85, "good"], [0.75, "fair"], [0, "weak"]];

    function clampW(v) { return Math.round(Math.min(W_MAX, Math.max(W_MIN, v)) * 100) / 100; }

    function genreIndex(g) {
        var id = g && (g.id || g);
        var i = GENRES.indexOf(id);
        return i;
    }

    function audienceIndex(a) {
        var i = AUDIENCES.indexOf(a);
        return i < 0 ? 1 : i;
    }

    // ── Choices ───────────────────────────────────────────────────────────────
    // The studio's own history as the preset: what the game would have used.
    function defaultBuild(co) {
        var counts = [0, 0, 0, 0, 0, 0], aud = [0, 0, 0];
        var log = (co && co.gameLog) || [];
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g) continue;
            var a = genreIndex(g.genre);
            if (a >= 0) counts[a] += 1;
            var b = genreIndex(g.secondGenre);
            if (b >= 0) counts[b] += 0.5;
            aud[audienceIndex(g.targetAudience)]++;
        }
        var order = [0, 1, 2, 3, 4, 5].filter(function (k) { return counts[k] > 0; })
            .sort(function (x, y) { return counts[y] - counts[x] || x - y; });
        var pol = "all";
        if (aud[0] > aud[1] && aud[0] > aud[2]) pol = "family";
        else if (aud[2] > aud[0] && aud[2] > aud[1]) pol = "open";
        return { g: order.slice(0, MAX_PICKS), pol: pol };
    }

    function validBuild(b) {
        if (!b || typeof b !== "object" || !POLICIES[b.pol] || !b.g || typeof b.g.length !== "number") return null;
        var g = [];
        for (var i = 0; i < b.g.length && g.length < MAX_PICKS; i++) {
            var k = b.g[i];
            if (typeof k === "number" && k >= 0 && k < GENRES.length && g.indexOf(k) < 0) g.push(k);
        }
        return { g: g, pol: b.pol };
    }

    function hwKeys(features) {
        try { return A.platformCaps ? A.platformCaps.hwKeys(features) : []; } catch (e) { return []; }
    }

    // Genre and audience weights for a build, its hardware and its controller.
    function weightsFor(build, hw, pad) {
        var b = validBuild(build) || { g: [], pol: "all" };
        var gw = [], i;
        for (i = 0; i < GENRES.length; i++) gw[i] = b.g.length ? (b.g.indexOf(i) >= 0 ? FOCUS : REST) : ALL_ROUND;
        var aw = POLICIES[b.pol].aw.slice();
        hw = hw || [];
        if (hw.indexOf("motion") >= 0 || hw.indexOf("touch") >= 0) aw[1] += NEW_INPUT_EVERYONE;
        var p = PADS[pad];
        if (p) {
            for (var gk in p.g) if (p.g.hasOwnProperty(gk)) gw[GENRES.indexOf(gk)] += p.g[gk];
            for (i = 0; i < 3; i++) aw[i] += p.a[i];
        }
        return { gw: gw.map(clampW), aw: aw.map(clampW) };
    }

    function fitWord(w) {
        for (var i = 0; i < FIT_WORDS.length; i++) if (w >= FIT_WORDS[i][0] - 1e-9) return FIT_WORDS[i][1];
        return "weak";
    }

    // ── Builder block (Feature Selection screen) ──────────────────────────────
    // _selOpen: the builder was opened since the last project started, so
    // its choices belong to the next one.
    var _sel = null, _selOpen = false;

    // One template for the whole line, so each language sets its own
    // punctuation (French spaces before a colon, Chinese full-width marks).
    function audienceLine(aw) {
        var a = [];
        for (var i = 0; i < 3; i++) {
            a.push(General.getAudienceLabel(AUDIENCES[i]));
            a.push(fitWord(aw[i]).localize("console audience fit"));
        }
        return "Expected audience: {0}: {1}, {2}: {3}, {4}: {5}".localize().format(a[0], a[1], a[2], a[3], a[4], a[5]);
    }

    // The hardware picked so far, read from the selected rows' names.
    function pickedHardware() {
        var out = [];
        try {
            var names = {};
            (A.platformCaps ? A.platformCaps.HW : []).forEach(function (h) { names[h.key] = String(h.name.localize ? h.name.localize() : h.name); });
            $("#createConsoleMenu .featureSelectionContainer .selectedFeature").each(function () {
                var t = $(this).text();
                for (var k in names) if (names.hasOwnProperty(k) && t.indexOf(names[k]) >= 0 && out.indexOf(k) < 0) out.push(k);
            });
        } catch (e) {}
        return out;
    }

    // The game's button classes, or TAG's under TAG: ACM dark paints every
    // btn-tm-action button dark after its orange rule, so a vanilla button
    // carrying TAG's classes never showed as picked there.
    function isTag() { return $("body").hasClass("acTagMod"); }

    function btnClass(on) {
        if (isTag()) return on ? "btn-tm-action-primary acCbOn" : "btn-tm-action-light";
        return on ? "orangeButton acCbOn" : "whiteButton";
    }

    function setBtn($b, on) {
        $b.removeClass("orangeButton btn-tm-action-primary acCbOn whiteButton btn-tm-action-light").addClass(btnClass(on));
    }

    function refreshBlock() {
        var $blk = $("#createConsoleMenu .acConBuild");
        if (!$blk.length || !_sel) return;
        $blk.find(".acCbGenre").each(function () {
            setBtn($(this), _sel.g.indexOf(parseInt($(this).attr("data-g"), 10)) >= 0);
        });
        $blk.find(".acCbPolicy").each(function () {
            setBtn($(this), $(this).attr("data-p") === _sel.pol);
        });
        $blk.find(".acCbGenreNote").text(_sel.g.length ? "Pick up to two. None makes an all-round console.".localize()
            : "All-round: every genre fits about the same.".localize());
        $blk.find(".acCbPolicyNote").text(POLICIES[_sel.pol].desc.localize());
        $blk.find(".acCbAudience").text(audienceLine(weightsFor(_sel, pickedHardware(), null).aw));
    }

    function remember() {
        try { if (GameManager.uiSettings && _sel) GameManager.uiSettings.acConsoleBuild = { g: _sel.g.slice(), pol: _sel.pol }; } catch (e) {}
    }

    function genreName(k) {
        var g = (typeof GameGenre !== "undefined") ? GameGenre[GENRES[k]] : null;
        return (g && g.name) || GENRES[k];
    }

    // The feature list keeps its game height (430 px) without the block; with
    // it the list gives up the block's height so Start Development stays put.
    var LIST_HEIGHT = 430, LIST_MIN = 180;

    function fitList($blk) {
        var $list = $blk.closest(".dialogScreen2").find(".featureSelectionContainer");
        if (!$list.length) return;
        var h = $blk.outerHeight(true) || 0;
        $list.css({ "margin-top": "8px", height: Math.max(LIST_MIN, LIST_HEIGHT + 32 - h) + "px" });
    }

    // The dialog's cost label is shared by both screens and sits at the top
    // right, where the genre buttons start; the first row moves down below
    // it when they meet (measured, so every theme and UI scale fits).
    function align() {
        var $m = $("#createConsoleMenu").filter(":visible").first();
        var $blk = $m.find(".acConBuild");
        if (!$blk.length) return;
        var $first = $blk.find(".acCbRow").first(), $lab = $first.find(".acCbLabel"), btns = $first.find(".acCbButtons")[0];
        $lab.css("padding-top", "");
        var cost = $m.find(".windowCostLabel")[0];
        if (cost && btns && cost.offsetHeight && btns.offsetHeight) {
            var rc = cost.getBoundingClientRect(), rb = btns.getBoundingClientRect();
            var z = rb.height / btns.offsetHeight || 1;
            if (rc.bottom > rb.top && rc.top < rb.bottom && rc.left < rb.right && rc.right > rb.left) {
                $lab.css("padding-top", Math.ceil((rc.bottom - rb.top) / z) + 2 + "px");
            }
        }
        fitList($blk);
    }

    // Next slides the second screen in and the game fills the list, ticking
    // the parts picked last time without a click; refresh and align once
    // it is there.
    function watchNext() {
        var settle = function () { refreshBlock(); align(); };
        $("#createConsoleMenu .dialogNextButton").each(function () {
            if (this._acCbNext) return;
            this._acCbNext = true;
            this.addEventListener("click", function () {
                setTimeout(settle, 50);
                setTimeout(settle, 500);
            }, true);
        });
    }

    function buildBlock() {
        var co = GameManager.company;
        var $scr = $("#createConsoleMenu .dialogScreen2");
        if (!co || !$scr.length) return;
        $scr.find(".acConBuild").remove();
        _sel = validBuild(GameManager.uiSettings && GameManager.uiSettings.acConsoleBuild) || defaultBuild(co);
        _selOpen = true;
        var base = "baseButton acCbBtn " + (isTag() ? "btn-tm-action " : "");
        var $blk = $('<div class="acConBuild"></div>');
        var $g = $('<div class="acCbRow"></div>').append($('<div class="acCbLabel"></div>').text("Lead genres".localize()));
        var $gb = $('<div class="acCbButtons"></div>');
        for (var k = 0; k < GENRES.length; k++) {
            $gb.append($('<div class="acCbGenre"></div>').addClass(base + btnClass(false)).attr("data-g", k).text(genreName(k)));
        }
        $g.append($gb).append('<div class="acCbNote acCbGenreNote"></div>');
        var $p = $('<div class="acCbRow"></div>').append($('<div class="acCbLabel"></div>').text("Content policy".localize()));
        var $pb = $('<div class="acCbButtons"></div>');
        POLICY_ORDER.forEach(function (key) {
            $pb.append($('<div class="acCbPolicy"></div>').addClass(base + btnClass(false)).attr("data-p", key).text(POLICIES[key].name.localize()));
        });
        $p.append($pb).append('<div class="acCbNote acCbPolicyNote"></div>');
        $blk.append($g).append($p).append('<div class="acCbAudience"></div>');
        $scr.find(".dialogScreen2Title").after($blk);

        $blk.on("click", ".acCbGenre", function (e) {
            e.preventDefault();
            e.stopPropagation();
            var g = parseInt($(this).attr("data-g"), 10), at = _sel.g.indexOf(g);
            if (at >= 0) _sel.g.splice(at, 1);
            else {
                if (_sel.g.length >= MAX_PICKS) _sel.g.shift();
                _sel.g.push(g);
            }
            try { Sound.click(); } catch (eS) {}
            remember();
            refreshBlock();
            align();
        });
        $blk.on("click", ".acCbPolicy", function (e) {
            e.preventDefault();
            e.stopPropagation();
            _sel.pol = $(this).attr("data-p");
            try { Sound.click(); } catch (eS) {}
            remember();
            refreshBlock();
            align();
        });
        // Picking a motion sensor or a touchscreen changes the audience line.
        $scr.find(".featureSelectionContainer").off("click.acCb").on("click.acCb", function () {
            setTimeout(refreshBlock, 0);
        });
        refreshBlock();
        fitList($blk);
        watchNext();
    }

    // ── The controller (a decision in the build) ──────────────────────────────
    var padEvent = {
        id: PAD_ID,
        isRandom: false,
        maxTriggers: 9999,
        trigger: function () {
            var p = GameManager.currentHwProject;
            return !!(p && p.id === "custom console" && !p.acPadAsked && (p.progress || 0) >= PAD_AT);
        },
        getNotification: function () {
            var p = GameManager.currentHwProject;
            p.acPadAsked = true;
            return new Notification({
                sourceId: PAD_ID,
                header: "The Controller".localize(),
                text: "The hardware team has three prototypes of the controller for the {0} and needs a decision.\n\nTwin sticks and triggers suit fast action games and the players who grew up with them. A pointer with a keyboard add-on suits strategy and simulation games. A simple, chunky pad is easy for anyone to pick up, children above all.".localize().format(p.name),
                image: p.iconUri,
                options: PAD_ORDER.map(function (k) { return PADS[k].name.localize(); })
            });
        },
        // Only the build that asked takes the answer: one answered late (a
        // decision can wait in the sidebar) finds the console finished or a
        // new build that has not asked yet, and is dropped.
        complete: function (decision) {
            var p = GameManager.currentHwProject;
            if (p && p.id === "custom console" && p.acPadAsked && p.acPad === undefined) p.acPad = PAD_ORDER[decision] || null;
        }
    };

    if (typeof GDT !== "undefined" && GDT.addEvent) {
        try { GDT.addEvent(padEvent); } catch (e) {}
    }

    // ── Drift with the library ────────────────────────────────────────────────
    function topicAudience(name) {
        try {
            var ts = Topics.topics;
            for (var i = 0; i < ts.length; i++) {
                var t = ts[i];
                if (!t || (t.name !== name && t.acNameEn !== name && t.id !== name && !(A.topicNameIs && A.topicNameIs(t, name)))) continue;
                var w = t.audienceWeightings, best = 1;
                if (w && w.length === 3) for (var k = 0; k < 3; k++) if (w[k] > w[best]) best = k;
                return best;
            }
        } catch (e) {}
        return 1;
    }

    // Games released on a console in the weeks [from, to): the studio's own
    // and the AI studios' (rivals.js marks those on a studio's console).
    function libraryMix(co, p, from, to) {
        var n = [0, 0, 0], total = 0;
        (co.gameLog || []).forEach(function (g) {
            if (!g || typeof g.releaseWeek !== "number" || g.releaseWeek < from || g.releaseWeek >= to) return;
            var on = (g.platforms || []).some(function (q) { return q && q.id === p.id; });
            if (!on) return;
            n[audienceIndex(g.targetAudience)]++;
            total++;
        });
        try {
            var rivals = typeof window.acGetRivals === "function" ? window.acGetRivals() : [];
            (rivals || []).forEach(function (r) {
                (r && r.gameLog || []).forEach(function (e) {
                    if (!e || !e.platformCustom || e.platform !== p.name || e.week == null || e.week < from || e.week >= to) return;
                    n[topicAudience(e.topic)]++;
                    total++;
                });
            });
        } catch (e) {}
        return { n: n, total: total };
    }

    // One step of drift: towards 1.0 for the audience most of the year's
    // games were for, down to 0.6 for one none of them were.
    function driftStep(aw, aw0, mix) {
        if (!mix || !mix.total) return null;
        var max = Math.max(mix.n[0], mix.n[1], mix.n[2]);
        var out = aw.slice(), moved = false;
        for (var i = 0; i < 3; i++) {
            var target = W_MIN + (W_MAX - W_MIN) * mix.n[i] / max;
            var d = Math.max(-DRIFT_STEP, Math.min(DRIFT_STEP, target - aw[i]));
            var v = aw[i] + d;
            var lo = Math.max(W_MIN, aw0[i] - DRIFT_MAX), hi = Math.min(W_MAX, aw0[i] + DRIFT_MAX);
            v = Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100;
            if (Math.abs(v - aw[i]) >= 0.005) moved = true;
            out[i] = v;
        }
        return moved ? out : null;
    }

    var AUD_TEXT = ["young players", "everyone", "mature players"];

    function driftNotice(p, before, after) {
        var up = -1, down = -1;
        for (var i = 0; i < 3; i++) {
            var d = after[i] - before[i];
            if (d > 0.004 && (up < 0 || d > after[up] - before[up])) up = i;
            if (d < -0.004 && (down < 0 || d < after[down] - before[down])) down = i;
        }
        var aud = function (i) { return AUD_TEXT[i].localize("audience phrase"); };
        var text = "The games released on the {0} this past year are changing who buys it.".localize().format(p.name);
        if (up >= 0 && down >= 0) text += " " + "Games for {0} fit it a little better now, and games for {1} a little worse.".localize().format(aud(up), aud(down));
        else if (up >= 0) text += " " + "Games for {0} fit it a little better now.".localize().format(aud(up));
        else if (down >= 0) text += " " + "Games for {0} fit it a little worse now.".localize().format(aud(down));
        try {
            GameManager.company.notifications.push(new Notification({
                header: "Console Audience".localize(),
                text: text,
                image: p.iconUri,
                type: NotificationType.SalesReports
            }));
        } catch (e) {}
    }

    function displayedYear(co) {
        try { return co.getCurrentDate().year; } catch (e) { return null; }
    }

    function onWeek() {
        var co = GameManager.company;
        if (!co || !co.flags) return;
        var y = displayedYear(co);
        if (y == null) return;
        var last = co.flags.acConDriftYear;
        co.flags.acConDriftYear = y;
        if (typeof last !== "number" || y <= last) return;
        var now = Math.floor(co.currentWeek || 0);
        (co.licencedPlatforms || []).forEach(function (p) {
            if (!p || !p.isCustom || p.saleCancelled || p.soldOut || !p.acBuild || !p.acBuild.aw0) return;
            if (!p.audienceWeightings || p.audienceWeightings.length !== 3) return;
            var next = driftStep(p.audienceWeightings, p.acBuild.aw0, libraryMix(co, p, now - 48, now + 1));
            if (!next) return;
            var before = p.audienceWeightings.slice();
            p.audienceWeightings = next;
            driftNotice(p, before, next);
        });
    }

    // ── Hooks ─────────────────────────────────────────────────────────────────
    // Each hook goes on once per session. mod.allLoaded fires again when a
    // later GDT.loadJs empties the queue, and wrapping again over another
    // mod's wrapper let that mod point its wrapper back at this one: a loop
    // (see ACM.loopGuard in main.js). The functions as they were when this
    // file ran are the loop bases.
    var hooked = {};
    if (typeof GameManager !== "undefined") {
        if (A.noteLoopBase) A.noteLoopBase("GameManager.startProject", GameManager.startProject);
        if (A.noteLoopBase) A.noteLoopBase("GameManager.finishCustomConsole", GameManager.finishCustomConsole);
    }
    function install() {
        if (!hooked.show && typeof UI !== "undefined" && typeof UI.showDevelopConsoleMenu === "function") {
            hooked.show = true;
            var origShow = UI.showDevelopConsoleMenu;
            UI.showDevelopConsoleMenu = function () {
                var r = origShow.apply(this, arguments);
                try { buildBlock(); } catch (e) {}
                return r;
            };
            UI.showDevelopConsoleMenu._acBuild = true;
        }
        if (!hooked.start && typeof GameManager !== "undefined" && typeof GameManager.startProject === "function") {
            hooked.start = true;
            var origStart = GameManager.startProject;
            var callStart = A.loopGuard("GameManager.startProject", "consoleBuild.js startProject");
            var start = function (proj) {
                try {
                    if (proj && proj.id === "custom console" && !proj.acBuild) {
                        var b = _selOpen ? validBuild(_sel) : null;
                        proj.acBuild = b || defaultBuild(GameManager.company);
                        _selOpen = false;
                    }
                } catch (e) {}
                return callStart(start, origStart, GameManager.startProject, this, arguments);
            };
            start._acBuild = true;
            GameManager.startProject = start;
        }
        if (!hooked.finish && typeof GameManager !== "undefined" && typeof GameManager.finishCustomConsole === "function") {
            hooked.finish = true;
            var origFinish = GameManager.finishCustomConsole;
            var callFinish = A.loopGuard("GameManager.finishCustomConsole", "consoleBuild.js finishCustomConsole");
            var finish = function (project) {
                var co = GameManager.company, before = co ? co.licencedPlatforms.length : 0;
                var r = callFinish(finish, origFinish, GameManager.finishCustomConsole, this, arguments);
                try {
                    if (co && co.licencedPlatforms.length > before) {
                        var p = co.licencedPlatforms[co.licencedPlatforms.length - 1];
                        if (p && p.isCustom) {
                            var b = validBuild(project && project.acBuild) || defaultBuild(co);
                            var pad = project && PADS[project.acPad] ? project.acPad : null;
                            var w = weightsFor(b, hwKeys(project && project.features), pad);
                            p.genreWeightings = w.gw;
                            p.audienceWeightings = w.aw;
                            p.acBuild = { g: b.g.slice(), pol: b.pol, pad: pad, aw0: w.aw.slice() };
                        }
                    }
                } catch (e) {}
                return r;
            };
            finish._acBuild = true;
            GameManager.finishCustomConsole = finish;
        }
    }

    (function loadCSS() {
        if (typeof document === "undefined" || typeof allconsoles2026_modPath === "undefined") return;
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/consoleBuild.css";
        document.head.appendChild(link);
    })();

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, install);
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () { try { onWeek(); } catch (e) {} });
    }

    A.consoleBuild = {
        GENRES: GENRES,
        POLICIES: POLICIES,
        PADS: PADS,
        PAD_AT: PAD_AT,
        DRIFT_STEP: DRIFT_STEP,
        DRIFT_MAX: DRIFT_MAX,
        defaultBuild: defaultBuild,
        validBuild: validBuild,
        weightsFor: weightsFor,
        fitWord: fitWord,
        driftStep: driftStep,
        libraryMix: libraryMix,
        onWeek: onWeek,
        padEvent: padEvent,
        selection: function () { return _sel; },
        buildBlock: buildBlock,
        refreshBlock: refreshBlock,
        align: align
    };
})();
