// ******************************************************************************************
// FILE: engineDesignUI.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// The engine builder (engineDesign.js has the data and rules).
//
// The game's "Create a new Engine" dialog lists every researched part as a
// toggle. The list is rebuilt after the game (and TAG) built it: one heading
// per slot with the researched steps, of which one can be picked (picking
// the selected one again leaves the slot at the basic kit), then the
// add-ons and other mods' parts as toggles. The game's own item template
// and classes are used, so vanilla, ACM dark mode and TAG theme it as
// before; TAG's list conversion runs again after each rebuild.
//
// A build can be a new version of an engine the studio already has: it
// starts from that engine's steps, takes its name with the next version
// number, and keeps part of its maturity (two steps lower, never below New).
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};

    var SLOTS = [
        { id: "2d", name: "2D graphics" },
        { id: "3d", name: "3D graphics" },
        { id: "audio", name: "Audio" },
        { id: "ai", name: "AI" },
        { id: "physics", name: "Physics" },
        { id: "world", name: "World" },
        { id: "net", name: "Networking" },
        { id: "tools", name: "Tools" },
        { id: "drm", name: "Copy protection" }
    ];

    var state = { active: false, sel: {}, extras: [], base: null, items: [], open: false };
    var pendingLineage = null;
    var finishingDev = null;

    function ED() { return A.engineDesign; }

    function slotOf(it) {
        if (it.acTrack) return it.acTrack;
        if (it.acGfxDim === "2d" || it.acGfxDim === "3d") return it.acGfxDim;
        if (it.category === "DRM") return "drm";
        return null;
    }

    function stepOf(it) {
        if (typeof it.acStep === "number") return it.acStep;
        if (typeof it.acGfxStep === "number") return it.acGfxStep;
        return typeof it.v === "number" ? it.v : 0;
    }

    function engineCost(it) {
        try { return Research.getEngineCost(it); } catch (e) { return 0; }
    }

    function short(n) {
        try { return UI.getShortNumberString(n); } catch (e) { return String(n); }
    }

    // Parts the builder offers: the game's list (design options are already
    // filtered out by engineDesign.js), sorted by slot and step.
    function availableParts(co) {
        var list = [];
        try { list = General.getAvailableEngineParts(co) || []; } catch (e) { list = []; }
        var seen = {};
        var out = [];
        for (var i = 0; i < list.length; i++) {
            var it = list[i];
            if (!it || seen[it.id]) continue;
            seen[it.id] = true;
            out.push(it);
        }
        return out;
    }

    function partsBySlot(items) {
        var by = {};
        var extras = [];
        for (var i = 0; i < items.length; i++) {
            var s = slotOf(items[i]);
            if (s) (by[s] = by[s] || []).push(items[i]);
            else extras.push(items[i]);
        }
        for (var k in by) if (by.hasOwnProperty(k)) by[k].sort(function (a, b) { return stepOf(a) - stepOf(b); });
        return { by: by, extras: extras };
    }

    function selectedParts() {
        var out = [];
        for (var i = 0; i < SLOTS.length; i++) if (state.sel[SLOTS[i].id]) out.push(state.sel[SLOTS[i].id]);
        for (var j = 0; j < state.extras.length; j++) out.push(state.extras[j]);
        return out;
    }

    function totalCost() {
        var s = 0, parts = selectedParts();
        for (var i = 0; i < parts.length; i++) s += engineCost(parts[i]);
        return s;
    }

    // The engine the current selection describes, for requirement checks.
    function draftEngine() {
        return { id: "draft", parts: selectedParts() };
    }

    // Design options this selection opens that the basic kit does not.
    function enables(co) {
        var ed = ED();
        var out = [];
        if (!ed || !co) return out;
        var draft = draftEngine();
        var designs = ed.data ? ed.data.DESIGN : [];
        for (var i = 0; i < designs.length; i++) {
            var d = designs[i];
            if (!d.needs || !d.needs.tier) continue;
            var it = ed.item(d.key);
            if (!it || co.researchCompleted.indexOf(it) < 0) continue;
            var ok = true, kit = true;
            for (var t = 0; t < d.needs.tier.length; t++) {
                if (!ed.engineHas(draft, d.needs.tier[t])) ok = false;
                if (!ed.engineHas(null, d.needs.tier[t])) kit = false;
            }
            if (ok && !kit) out.push(it.name);
        }
        return out;
    }

    function perGameCost() {
        var ed = ED();
        if (!ed) return 0;
        return ed.enginePerGameCost({ gameSize: "small", platforms: [{}] }, draftEngine());
    }

    function uniqueName(co, name) {
        name = String(name || "").trim() || "Game Engine #{0}".localize("{0} is number").format(co.engines.length + 1);
        var taken = function (n) {
            for (var i = 0; i < co.engines.length; i++) if (co.engines[i] && String(co.engines[i].name).trim() === n) return true;
            return false;
        };
        if (!taken(name)) return name;
        for (var k = 2; k < 100; k++) if (!taken(name + " (" + k + ")")) return name + " (" + k + ")";
        return name;
    }

    // Name for a new version: "Forge" -> "Forge 2", "Forge 2" -> "Forge 3".
    function versionName(engine) {
        var v = (engine.acVersion || 1) + 1;
        var root = String(engine.acLineName || engine.name || "").replace(/\s+\d+$/, "");
        return root + " " + v;
    }

    function setButton(enabled) {
        var $b = $(".simplemodal-data").find("#createEngineButton");
        if (!$b.length) return;
        if (enabled) {
            if (!$b.hasClass("orangeButton")) $b.removeClass("disabledButton").addClass("orangeButton");
            $b.unbind("click").click(function () { UI.createEngineClick(); });
        } else {
            $b.removeClass("orangeButton").addClass("disabledButton").unbind("click");
        }
    }

    function refresh() {
        var co = GameManager.company;
        var $d = $(".simplemodal-data");
        if (!co || !$d.find(".enginePartsContainer").length) return;
        var cost = totalCost();
        var $c = $d.find(".engineCost");
        // TAG wraps the amount in its currency style on every click in the
        // window (createengine.js), but a drop-down change is no click.
        if ($("body").hasClass("acTagMod")) $c.html("Cost: {0}".localize().format($('<span class="tm-cr"></span>').text(short(cost))[0].outerHTML));
        else $c.text("Cost: {0}".localize().format(short(cost)));
        if (cost > co.cash) { $c.addClass("red"); setButton(false); }
        else { $c.removeClass("red"); setButton(selectedParts().length > 0); }
        var $s = $d.find(".acEngineSummary");
        if ($s.length) {
            var en = enables(co);
            var lines = [];
            if (en.length) lines.push("Enables: {0}".localize().format(en.slice(0, 8).join(", ") + (en.length > 8 ? ", ..." : "")));
            var pg = perGameCost();
            if (pg) lines.push("Cost per game: {0} for a small game, more for larger ones".localize().format(short(pg)));
            $s.empty();
            for (var i = 0; i < lines.length; i++) $s.append($("<div></div>").text(lines[i]));
            if (typeof window.acShowEngineLicences === "function") {
                var $a = $('<div class="acEdLicLink"></div>').text("Engine licences...".localize());
                $a.on("click", function () { window.acShowEngineLicences(); });
                $s.append($a);
            }
        }
    }

    function markSelected($root) {
        $root.find(".selectableGameFeatureItem").each(function () {
            var it = this._acPart, on = false;
            if (this._acVersion !== undefined) on = (this._acVersion === state.base);
            else if (it) {
                var s = slotOf(it);
                on = s ? state.sel[s] === it : state.extras.indexOf(it) >= 0;
            }
            $(this).toggleClass("selectedFeature", on);
        });
    }

    function preselect(by, extras, base) {
        state.sel = {};
        state.extras = [];
        if (base && base.parts) {
            for (var i = 0; i < base.parts.length; i++) {
                var p = base.parts[i];
                if (!p) continue;
                var s = slotOf(p);
                var pool = s ? by[s] || [] : extras;
                var have = null;
                for (var k = 0; k < pool.length; k++) if (pool[k].id === p.id) have = pool[k];
                if (!have) continue;
                if (s) { if (!state.sel[s] || stepOf(have) > stepOf(state.sel[s])) state.sel[s] = have; }
                else if (state.extras.indexOf(have) < 0) state.extras.push(have);
            }
            return;
        }
        for (var j = 0; j < SLOTS.length; j++) {
            var list = by[SLOTS[j].id];
            if (list && list.length) state.sel[SLOTS[j].id] = list[list.length - 1];
        }
        var remembered = (GameManager.uiSettings && GameManager.uiSettings.selectedEngineParts) || [];
        for (var e = 0; e < extras.length; e++) if (remembered.indexOf(extras[e].id) >= 0) state.extras.push(extras[e]);
    }

    // What a slot is when nothing is picked: the track's first step (the
    // basic kit) or nothing at all. Block graphics is in the basic kit too
    // (the game's start parts), so the 2D slot is never empty.
    function emptyLabel(slot) {
        var ed = ED();
        var gfx = ed && ed.data && ed.data.GRAPHICS ? ed.data.GRAPHICS["2d"] : null;
        if (slot === "2d" && gfx && gfx.length) return "{0} (basic kit)".localize().format(gfx[0].name.localize());
        var tracks = ed && ed.data ? ed.data.TRACKS : [];
        for (var i = 0; i < tracks.length; i++) {
            if (tracks[i].id !== slot) continue;
            var first = tracks[i].tiers[0];
            return first.id ? "{0} (basic kit)".localize().format(first.name.localize()) : first.name.localize();
        }
        return "None".localize();
    }

    function ownEngines(co) {
        var own = [];
        for (var o = co.engines.length - 1; o >= 0 && own.length < 6; o--) {
            if (co.engines[o] && !co.engines[o].acLicensed) own.push(co.engines[o]);
        }
        return own;
    }

    // One row per slot with a drop-down (the game's own select styles theme
    // it in every mode), the version row on top, and the add-ons below as
    // the game's own toggles.
    function render() {
        var co = GameManager.company;
        var $d = $(".simplemodal-data");
        var $box = $d.find(".enginePartsContainer");
        if (!co || !$box.length) return;
        var grouped = partsBySlot(availableParts(co));
        state.grouped = grouped;
        $box.empty().addClass("acEdBuilder");
        var $grid = $('<div class="acEdGrid"></div>');
        $box.append($grid);

        var row = function (label, $sel) {
            var $r = $('<div class="acEdRow"><div class="acEdRowLabel"></div><div class="acEdRowSel"></div></div>');
            $r.find(".acEdRowLabel").text(label);
            $r.find(".acEdRowSel").append($sel);
            $grid.append($r);
        };
        var option = function (value, text) { return $("<option></option>").attr("value", value).text(text); };

        var own = ownEngines(co);
        if (own.length) {
            var $v = $('<select class="acEdVersion"></select>');
            $v.append(option("", "New engine".localize()));
            for (var v = 0; v < own.length; v++) $v.append(option(String(v), "New version of {0}".localize().format(own[v].name)));
            $v.val(state.base ? String(own.indexOf(state.base)) : "");
            $v.change(function () {
                var i = $(this).val();
                state.base = i === "" ? null : own[+i] || null;
                preselect(grouped.by, grouped.extras, state.base);
                var $t = $(".simplemodal-data").find(".engineTitleInput");
                if ($t.length) $t[0].value = state.base ? versionName(state.base) : "Game Engine #{0}".localize("{0} is number").format(co.engines.length + 1);
                render();
            });
            row("Version".localize(), $v);
            var note = versionNote(co);
            if (note) row("", $('<div class="acEdNote acEdVersionNote"></div>').text(note));
        }

        for (var s = 0; s < SLOTS.length; s++) {
            var slot = SLOTS[s].id, list = grouped.by[slot];
            if (!list || !list.length) continue;
            var $sel = $('<select class="acEdSlot"></select>').attr("data-slot", slot);
            $sel.append(option("", emptyLabel(slot)));
            for (var k = list.length - 1; k >= 0; k--) $sel.append(option(list[k].id, "{0} ({1})".format(list[k].name, short(engineCost(list[k])))));
            $sel.val(state.sel[slot] ? state.sel[slot].id : "");
            (function (slot, list) {
                $sel.change(function () {
                    var id = $(this).val(), pick = null;
                    for (var i = 0; i < list.length; i++) if (list[i].id === id) pick = list[i];
                    state.sel[slot] = pick;
                    refresh();
                });
            })(slot, list);
            row(SLOTS[s].name.localize(), $sel);
        }

        if (grouped.extras.length) {
            $box.append($('<div class="featureSelectionCategoryHeading"></div>').text("Add-ons".localize()));
            for (var x = 0; x < grouped.extras.length; x++) {
                var ex = grouped.extras[x];
                var $ex = UI.generateFeatureElement(ex);
                $ex.find(".featureContent").text("{0} ({1})".format(ex.name, short(engineCost(ex))));
                $ex[0]._acPart = ex;
                $box.append($ex);
                (function (el) {
                    $(el).clickExcl(function () {
                        try { Sound.click(); } catch (e) {}
                        var at = state.extras.indexOf(el._acPart);
                        if (at >= 0) state.extras.splice(at, 1); else state.extras.push(el._acPart);
                        markSelected($box);
                        refresh();
                    });
                })($ex[0]);
            }
            markSelected($box);
        }

        if (!$d.find(".acEngineSummary").length) $box.after('<div class="acEngineSummary"></div>');
        if (typeof tagMod !== "undefined" && typeof tagMod.convertSelectList === "function") {
            try { tagMod.convertSelectList($box); } catch (e) {}
        }
        refresh();
    }

    function maturityStartGames(base) {
        var ed = ED();
        if (!ed || !base) return 0;
        var idx = Math.max(0, ed.maturityIndex(base, GameManager.company) - 2);
        return ed.MATURITY[idx].games;
    }

    // The line under the Version choice: what the choice means for the
    // engine's maturity. The labels are filled in after a colon so no
    // language has to inflect them or the engine's name.
    function versionNote(co) {
        var ed = ED();
        if (!ed || !ed.MATURITY) return "";
        if (!state.base) return "A new engine adds bugs during development until a few games have been released with it.".localize();
        var now = ed.maturityIndex(state.base, co);
        var start = Math.max(0, now - 2);
        return "Starts as: {0} ({1}: {2}). Same price as a new engine with these steps.".localize().format(
            MATURITY_LABEL[ed.MATURITY[start].key].localize(), state.base.name, MATURITY_LABEL[ed.MATURITY[now].key].localize());
    }

    // Geometry only: the summary inherits the dialog's colours and font in
    // every theme. The list gives up the summary's height so the dialog
    // keeps its size.
    function installCss() {
        if (document.getElementById("acEngineDesignCss")) return;
        var css = ".enginePartsContainer.acEdBuilder{height:350px!important}" +
            ".acEdGrid{display:table;width:100%;border-spacing:0 6px}" +
            ".acEdRow{display:table-row}" +
            ".acEdRowLabel{display:table-cell;width:34%;padding-right:10px;vertical-align:middle;font-size:15pt}" +
            ".acEdRowSel{display:table-cell;vertical-align:middle}" +
            ".acEdBuilder select{width:100%!important;max-width:100%!important;font-size:14pt!important;box-sizing:border-box}" +
            ".acEngineSummary{margin:0 20px 6px 20px;min-height:2.6em;font-size:11pt;line-height:1.3em;opacity:.85}" +
            ".acEdLicLink{cursor:pointer;text-decoration:underline;margin-top:2px}" +
            ".acEdNote{font-size:9pt;line-height:1.2em;opacity:.75;padding:0 8px 3px 8px}" +
            ".tm-select-content-label .acEdNoteTag{display:block;font-size:9pt;line-height:1.25em;opacity:.75;white-space:normal}" +
            ".selectableGameFeatureItem.acEdLocked{opacity:.5;cursor:default}" +
            ".acEdMeter{margin:2px 6px 6px 6px}" +
            ".acEdMeterBar{height:6px;border-radius:3px;background:rgba(128,128,128,.3);overflow:hidden}" +
            ".acEdMeterFill{height:100%;width:0}" +
            ".acEdMeterFill.ok{background:#3fa34d}.acEdMeterFill.over{background:#d9a400}.acEdMeterFill.far{background:#d0453b}" +
            ".acEdMeterText{font-size:9pt;line-height:1.3em;opacity:.8;margin-top:2px}" +
            ".acHintNeutral{color:#8a8a8a}" +
            // code_after.js gives the handles' text color:#333!important under
            // ".focusSlider .ui-slider-handle", which outranked the bare class.
            ".acShareGood,.focusSlider .ui-slider-handle.acShareGood{color:#2e9b3e!important}" +
            ".acShareBad,.focusSlider .ui-slider-handle.acShareBad{color:#d0453b!important}" +
            ".acShareLine{position:absolute;left:-7px;right:-7px;height:0;border-top:2px dashed rgba(128,128,128,.6);pointer-events:none;z-index:1}" +
            ".acShareLine.acLineGood{border-top-color:#2e9b3e}.acShareLine.acLineBad{border-top-color:#d0453b}" +
            ".acShareLine.acLineOff{display:none}" +
            // The focus word: an icon and a word carry the meaning, the colour
            // only adds to it. In TAG's narrow column it takes its own line.
            ".acFocusWord{margin-left:6px;font-size:10pt;font-weight:bold;white-space:nowrap}" +
            ".acFocus-good{color:#2e9b3e}.acFocus-little,.acFocus-much{color:#d0453b}" +
            ".acFocus-good:before{content:'';display:inline-block;width:4px;height:8px;border:solid currentColor;border-width:0 2px 2px 0;" +
            "-webkit-transform:rotate(45deg);transform:rotate(45deg);margin:0 6px 3px 1px;vertical-align:middle}" +
            ".acFocus-little:before,.acFocus-much:before{content:'!';margin-right:4px}" +
            // Nothing changes height when a word or the line changes: in TAG the
            // sliders share their column's height with the rows below them, so
            // a row that grew made the slider shrink and jump. The hints get
            // room for the word for the whole dialog once any of the three
            // areas has a known importance, and the line keeps its height.
            ".acFocusSummary{font-size:11pt;line-height:1.3em;height:1.3em;margin-top:4px;text-align:center;opacity:.85;" +
            "white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
            ".acFocusSummary.acFocusSummaryGood{opacity:1}" +
            "body.ac-dark-mode .acFocus-good,body.dark-mode .acFocus-good{color:#5cc56b}" +
            "body.ac-dark-mode .acFocus-little,body.ac-dark-mode .acFocus-much,body.dark-mode .acFocus-little,body.dark-mode .acFocus-much{color:#f0675c}" +
            "body.acTagMod .focusSliderHint.acFocusRoom{height:34px;line-height:17px}" +
            "body.acTagMod .acFocusWord{display:block;margin-left:0;font-size:.7rem;line-height:15px}" +
            "body.acTagMod .acFocusSummary{font-size:.75rem;line-height:1.3em;height:2.6em;margin-top:6px;white-space:normal}";
        var st = document.createElement("style");
        st.id = "acEngineDesignCss";
        st.appendChild(document.createTextNode(css));
        document.head.appendChild(st);
    }

    function install() {
        if (typeof UI === "undefined" || typeof GameManager === "undefined") return;
        installCss();
        if (typeof UI.showCreateEngineMenu === "function" && !UI.showCreateEngineMenu._acEd) {
            var origShow = UI.showCreateEngineMenu;
            UI.showCreateEngineMenu = function () {
                var r = origShow.apply(this, arguments);
                if (!ED()) return r;
                try {
                    state.active = true;
                    state.base = null;
                    var co = GameManager.company;
                    var grouped = partsBySlot(availableParts(co));
                    preselect(grouped.by, grouped.extras, null);
                    render();
                    // The game's dialog recalculates its own (now unused)
                    // selection when it opens; the builder's cost and button
                    // are set again after that.
                    [0, 60, 250, 600].forEach(function (ms) { setTimeout(refresh, ms); });
                } catch (e) {
                    state.active = false;
                    try { console.warn("[ACM] engine builder failed", e); } catch (e2) {}
                }
                return r;
            };
            UI.showCreateEngineMenu._acEd = true;
        }
        if (typeof UI.createEngineClick === "function" && !UI.createEngineClick._acEd) {
            var origCreate = UI.createEngineClick;
            UI.createEngineClick = function () {
                if (!state.active || !$(".simplemodal-data").find(".enginePartsContainer").length) return origCreate.apply(this, arguments);
                var co = GameManager.company;
                var parts = selectedParts();
                if (!parts.length) return;
                var cost = totalCost();
                if (co.cash < cost) return;
                var $t = $(".simplemodal-data").find(".engineTitleInput");
                var name = uniqueName(co, $t.length ? $t[0].value : "");
                var base = state.base;
                pendingLineage = base ? {
                    line: base.acLine || base.id,
                    version: (base.acVersion || 1) + 1,
                    lineName: String(base.acLineName || base.name || "").replace(/\s+\d+$/, ""),
                    matGames: maturityStartGames(base)
                } : { version: 1 };
                GameManager.uiSettings.selectedEngineParts = parts.map(function (p) { return p.id; });
                state.active = false;
                UI.closeModal(function () { GameManager.createEngine(name, parts); });
            };
            UI.createEngineClick._acEd = true;
        }
        if (typeof GameManager.createEngine === "function" && !GameManager.createEngine._acEd) {
            var origEngine = GameManager.createEngine;
            GameManager.createEngine = function () {
                var r = origEngine.apply(this, arguments);
                try {
                    if (GameManager.currentEngineDev && pendingLineage && !GameManager.currentEngineDev.acLineage) {
                        GameManager.currentEngineDev.acLineage = pendingLineage;
                    }
                } catch (e) {}
                pendingLineage = null;
                return r;
            };
            GameManager.createEngine._acEd = true;
        }
        if (typeof GameManager.finishEngine === "function" && !GameManager.finishEngine._acEdLine) {
            var origFinish = GameManager.finishEngine;
            GameManager.finishEngine = function () {
                finishingDev = GameManager.currentEngineDev;
                try { return origFinish.apply(this, arguments); }
                finally { finishingDev = null; }
            };
            GameManager.finishEngine._acEdLine = true;
        }
    }

    // ── Development stages: sizes, locks and the capacity meter ───────────────
    // Each design option shows its size (the value it takes of the area's
    // capacity) and, when the engine, the graphics or the platform lacks
    // something, a lock with the reason; a locked option is unpicked and
    // cannot be picked. Under each area heading a meter shows the options'
    // sizes against the capacity at the current focus. The game's own
    // "(62%)" next to the heading is left out while the meter is shown.
    var CAP_REASON = {
        net: "Needs a platform with a network",
        motion: "Needs a platform with motion controls",
        touch: "Needs a touchscreen platform",
        vr: "Needs a VR platform",
        screen3d: "Needs a platform with a 3D screen",
        computer: "Needs a computer platform",
        "disc|computer": "Needs a disc-based or computer platform"
    };

    function tierName(req) {
        var ed = ED();
        var p = String(req).split(":");
        var it = ed && ed.item(req);
        if (it) return it.name;
        var tr = ed && ed.data ? ed.data.TRACKS.filter(function (t) { return t.id === p[0]; })[0] : null;
        var st = tr ? tr.tiers.filter(function (t) { return t.key === p[1]; })[0] : null;
        return st ? st.name : p[1];
    }

    function gfxNames(reqs) {
        var ed = ED(), out = [];
        for (var i = 0; i < reqs.length; i++) {
            var p = reqs[i].split(":");
            var ladder = ed.data.GRAPHICS[p[0]] || [];
            for (var k = 0; k < ladder.length; k++) if (ladder[k].key === p[1]) {
                var it = Research.getAllItems().filter(function (x) { return x.id === ladder[k].id; })[0];
                out.push(it ? it.name : ladder[k].name);
            }
        }
        return out;
    }

    function reasonText(item, miss) {
        var parts = [], tiers = [];
        for (var i = 0; i < miss.length; i++) {
            var m = miss[i];
            if (m.indexOf("tier:") === 0) tiers.push(tierName(m.slice(5)));
            else if (m === "dim:3d") parts.push("Only for 3D games".localize());
            else if (m === "dim:2d") parts.push("Only for 2D games".localize());
            else if (m === "gfx") parts.push("Needs {0} graphics or better".localize().format(gfxNames(item.acNeeds.gfx).join(" " + "or".localize() + " ")));
            else if (m.indexOf("cap:") === 0) parts.push((CAP_REASON[m.slice(4)] || "Not on this platform").localize());
            else if (m === "platforms") parts.push("Needs at least two platforms".localize());
            else if (m === "mmo") parts.push("Only for MMOs".localize());
        }
        if (tiers.length) parts.unshift("Needs {0} in the engine".localize().format(tiers.join(", ")));
        return parts.join(". ");
    }

    // The first design hint a player sees comes with an explanation, as the
    // game's own "Hints" box does for the focus areas. Seen once per player
    // (the mod's settings, not the save).
    var HINT_INTRO_KEY = "ed-hint-intro";
    function hintIntro(co) {
        var ds = null;
        try { ds = GDT.getDataStore("allconsoles2026"); } catch (e) {}
        if (!ds || !ds.settings || ds.settings[HINT_INTRO_KEY] || !co || !co.notifications) return;
        ds.settings[HINT_INTRO_KEY] = true;
        try { DataStore.saveSettings(); } catch (e2) {}
        try {
            var n = new Notification("Design Hints".localize("heading"),
                ("Game reports also teach you which design options a type of game calls for.\n" +
                "+++ means players expect it, ++ means it fits this kind of game especially well and --- means it is out of place. " +
                "Missing an expected option, or picking one that is out of place, costs score even before you know the rule.\n" +
                "Like the game's own hints, they are shown only while hints are on in the settings.").localize(),
                { type: NotificationType.AutoPopup });
            n._acDescApplied = true;
            co.notifications.push(n);
        } catch (e3) {}
    }

    function decorateList() {
        var ed = ED(), co = GameManager.company, game = co && co.currentGame;
        if (!ed || !ed.edActive(game)) return;
        var $box = $(".simplemodal-data").find(".featureSelectionContainer");
        if (!$box.length) return;
        var click0 = null, hinted = false;
        try {
            if (typeof Sound !== "undefined" && Sound.click) { click0 = Sound.click; Sound.click = function () {}; }
            $box.find(".selectableGameFeatureItem").each(function () {
                var $el = $(this);
                if ($el.find(".acEdNote").length) return;
                var it = General.getFeature($el.attr("feature-id"));
                if (!it) return;
                // Another mod's feature counts against the area's capacity
                // like a design option (the meter adds it), so it shows its
                // size too; it has no hints or requirements of the mod's.
                if (!ed.isDesign(it)) {
                    if (typeof it.v === "number" && it.v > 0 && ed.designOptions([it]).length) {
                        $el.append($('<div class="acEdNote"></div>').text("Size {0}".localize().format(it.v)));
                        $el.attr("title", "Size {0}: takes {0} of the area's capacity.".localize().format(it.v));
                    }
                    return;
                }
                var miss = ed.missing(it, game, game.engine);
                var note = "Size {0}".localize().format(it.v);
                var tip = "Size {0}: takes {0} of the area's capacity.".localize().format(it.v);
                var hint = A.engineDesignFit ? A.engineDesignFit.hintFor(it, game, co) : null;
                if (hint) { note = hint.text + " · " + note; tip = hint.tip + " " + tip; hinted = true; }
                if (miss.length) note += " · " + reasonText(it, miss);
                $el.append($('<div class="acEdNote"></div>').text(note));
                $el.attr("title", tip);
                if (miss.length) {
                    if ($el.hasClass("selectedFeature")) $el.trigger("click");
                    $el.unbind("click").addClass("disabled acEdLocked");
                }
            });
        } finally { if (click0) Sound.click = click0; }
        if (hinted) hintIntro(co);
        // TAG rebuilds an item's content into a label and a cost field; the
        // note moves into the label, under the name.
        [0, 200, 600].forEach(function (ms) { setTimeout(tagNotes, ms); });
        // The meter belongs to the development stages; the game concept's
        // feature list has no focus to measure against.
        if (!$box.closest("#selectFeatureMenu").length) return;
        if (!$box.find(".acEdMeter").length) {
            $box.find(".featureSelectionCategoryHeading[mission-id]").each(function () {
                $(this).after('<div class="acEdMeter" data-area="' + $(this).attr("mission-id") + '"><div class="acEdMeterBar"><div class="acEdMeterFill"></div></div><div class="acEdMeterText"></div></div>');
            });
        }
        updateMeters();
    }

    function tagNotes() {
        $(".simplemodal-data .featureSelectionContainer .selectableGameFeatureItem").each(function () {
            var $el = $(this), $note = $el.children(".acEdNote"), $label = $el.find(".tm-select-content-label");
            if (!$note.length || !$label.length) return;
            $label.append($('<span class="acEdNoteTag"></span>').text($note.text()));
            $note.remove();
        });
    }

    // The technology an area gets from the engine (or the game's graphics).
    var AREA_TRACK = { "Sound": "audio", "AI": "ai", "Engine": "physics", "World Design": "world" };
    function engineStepName(game, area) {
        var ed = ED();
        if (area === "Graphic") { var g = ed.gfxOf(game).item; return g ? g.name : null; }
        var track = AREA_TRACK[area];
        if (!track) return null;
        var tr = ed.data.TRACKS.filter(function (t) { return t.id === track; })[0];
        var st = tr.tiers[ed.tierIndex(game.engine, track)];
        var it = st && st.id ? ed.item(track + ":" + st.key) : null;
        return it ? it.name : st.name;
    }

    function updateMeters() {
        var ed = ED(), co = GameManager.company, game = co && co.currentGame;
        if (!ed || !ed.edActive(game)) return;
        var $box = $(".simplemodal-data").find(".featureSelectionContainer");
        var $m = $box.find(".acEdMeter");
        if (!$m.length) return;
        var pct = [];
        try { pct = UI._getSelectedFeaturePercentages(); } catch (e) {}
        var sel = [];
        try { sel = UI._getSelectedFeatures() || []; } catch (e2) {}
        $m.each(function () {
            var area = $(this).attr("data-area"), i = -1;
            for (var k = 0; k < UI.selectedFeatures.length; k++) if (UI.selectedFeatures[k].id === area) i = k;
            var p = i >= 0 && pct[i] ? pct[i] : 100 / 3;
            var cap = ed.capacity(game, p);
            var used = 0;
            var opts = ed.designOptions(sel.filter(function (f) { return f && f.category === area; }));
            for (var j = 0; j < opts.length; j++) used += opts[j].v || 0;
            var ratio = cap > 0 ? used / cap : 0;
            var state = ratio <= 1 ? "ok" : ratio <= 4 / 3 ? "over" : "far";
            $(this).find(".acEdMeterFill").css("width", Math.min(100, Math.round(ratio * 100)) + "%")
                .removeClass("ok over far").addClass(state);
            var text = "Features: {0} of {1}".localize().format(ACM.dec(used), ACM.dec(Math.floor(cap * 10) / 10));
            var from = engineStepName(game, area);
            if (from) text += " · " + "From the engine: {0}".localize().format(from);
            $(this).find(".acEdMeterText").text(text);
            $(this).attr("title", (ratio <= 1 ?
                "At this focus the team fits about {0} in feature size here. More focus makes room for more." :
                "Over capacity: what goes past {0} counts for half and adds bugs.").localize().format(ACM.dec(Math.floor(cap * 10) / 10)));
        });
    }

    // ── One scale for every hint ──────────────────────────────────────────────
    // The game shows a weight of 0.8 as "-" at the sliders and as a green "+"
    // in the platform picker, while the review treats it as neutral in both.
    // It is "±" in grey everywhere now; the other signs stay. Each slider's
    // hint gets a tooltip, and the handle shows the area's share of the stage
    // (10 + 70 * slider / sum, as the review counts it), green when an area
    // the team knows to be important has 40 % or more, red when it has 20 %
    // or less or when an unimportant one has 40 % or more. The "Slider
    // Percentages" setting turns the number, its colour and the lines off in
    // both looks (TAG's own label then keeps its slider value); the hint
    // signs and their tooltips stay.
    // "Original Game Sliders" leaves the three sliders exactly as the game
    // has them, whatever the two settings say: not linked, and no share,
    // lines, words, line under the bar, tooltips or "±" sign.
    function originalSliders() {
        try { return GDT.getDataStore("allconsoles2026").settings["original-sliders"] === true; } catch (e) { return false; }
    }
    function sliderEnabled() {
        if (originalSliders()) return false;
        try { return GDT.getDataStore("allconsoles2026").settings["slider-pct"] !== false; } catch (e) { return true; }
    }
    function linkEnabled() {
        if (originalSliders()) return false;
        try { return GDT.getDataStore("allconsoles2026").settings["linked-sliders"] !== false; } catch (e) { return true; }
    }
    // Takes away everything updateShares and linkSliders added, for a
    // dialog left open while the setting is turned on.
    function clearSliderExtras($w) {
        var tag = typeof tagMod !== "undefined";
        $w.find(".acShareLine").remove();
        $w.find(".focusSlider").off("slide.acLink").each(function () { this._acLines = false; this._acLinked = false; });
        var $h = $w.find(".focusSliderHint");
        $h.removeClass("acFocusRoom acHasWord").removeAttr("title");
        $h.children(".acFocusWord").remove();
        var $label = tag ? $w.find(".tagFocusSliderAmount") : $w.find(".ui-slider-handle");
        if (!tag) $label.text("");
        $label.removeAttr("title").removeClass("acShareGood acShareBad");
        $(".simplemodal-data .featureDurationPreviewContainer .acFocusSummary").remove();
    }

    var HINT_TIPS = {
        "+++": "Very important for this type of game. Give it at least 40% of the stage for a bonus in reviews.",
        "++": "Quite important for this type of game. Give it at least 40% of the stage for a bonus in reviews.",
        "±": "Neither helps nor hurts the review.",
        "--": "Not important for this type of game. 40% or more of the stage here counts against the review.",
        "---": "Not important for this type of game. 40% or more of the stage here counts against the review."
    };

    var SHARE_TIP = "This area's share of the stage. The three areas always add up to 100%, so moving one slider changes the others. Green: an important area (+++ or ++) with 40% or more, which the review rewards. Red: an important area with 20% or less, or an unimportant one (-- or ---) with 40% or more. A neutral area (±) never counts.";

    // Only what the player knows for this genre and topic. Knowledge from the
    // same genres with another topic gives the game's sign with "?", which
    // leaves out the topic's own weights; the words, colours and the line
    // under the sliders do not claim what that guess cannot know.
    function knownWeight(m, game) {
        var co = GameManager.company;
        try {
            if (Knowledge.hasMissionWeightingKnowledge(co, m, game, false)) return Missions.getGenreWeighting(m, game);
        } catch (e) {}
        return null;
    }

    // ── How the review sees the focus, in words ──────────────────────────────
    // Under a slider whose importance the player knows: an important area
    // with 40 % or more is good focus, one with 20 % or less gets too little,
    // and an unimportant one with 40 % or more gets too much (the review's
    // own limits, codeNw.js rateGame). The line under the sliders lists the
    // known important areas with good focus in the whole game so far: the
    // review counts at most two of them, in any stage, so two are enough.
    var FOCUS_WORDS = { good: "Good focus", little: "Too little", much: "Too much" };
    function focusVerdict(w, exact) {
        if (w === null || w === undefined) return "";
        if (w >= 0.9 && exact >= 40) return "good";
        if (w >= 0.9 && exact <= 20) return "little";
        if (w < 0.8 && exact >= 40) return "much";
        return "";
    }
    // The share of the game's three stages that a logged mission got, as
    // the review counts it (rateGame divides by the same factors).
    function loggedShare(game, f) {
        try {
            return f.duration / General.getGameSizeDurationFactor(game.gameSize) / General.getMultiPlatformDurationFactor(game) / (3 * Missions.BASE_DURATION);
        } catch (e) { return 0; }
    }
    // pct: the current stage's shares (UI.selectedFeatures order). Returns
    // null when the player knows no important area for this game.
    function focusSummary(game, pct) {
        var all = [];
        try { all = Missions.DevMissions || []; } catch (e) {}
        var anyKnown = false;
        for (var i = 0; i < all.length; i++) {
            var w = knownWeight(all[i], game);
            if (w !== null && w >= 0.9) { anyKnown = true; break; }
        }
        if (!anyKnown) return null;
        var good = [], seen = {}, now = {};
        var cur = UI.selectedFeatures || [];
        for (var c = 0; c < cur.length; c++) if (cur[c]) now[cur[c].id] = true;
        var log = game.featureLog || [];
        for (var l = 0; l < log.length; l++) {
            var f = log[l];
            if (!f || f.missionType !== "mission" || now[f.id] || seen[f.id]) continue;
            var m = null;
            try { m = Missions.getMissionWithId(f.id); } catch (e2) {}
            if (!m) continue;
            var wl = knownWeight(m, game);
            if (wl !== null && wl >= 0.9 && loggedShare(game, f) >= 0.4) { seen[f.id] = true; good.push(m.name); }
        }
        for (var k = 0; k < cur.length; k++) {
            var wc = cur[k] ? knownWeight(cur[k], game) : null;
            if (wc !== null && wc >= 0.9 && (Number(pct[k]) || 0) >= 40) good.push(cur[k].name);
        }
        return good;
    }
    // At most two names: the review counts two, and the line keeps one length.
    function focusSummaryText(good) {
        if (!good.length) return "No good focus yet. Two areas are enough.".localize();
        return "Good focus so far: {0}. Two areas are enough.".localize().format(good.slice(0, 2).join(", ".localize("list separator")));
    }

    function updateShares() {
        var game = GameManager.company && GameManager.company.currentGame;
        var $w = $(".simplemodal-data .focusSliderWrapper");
        if (!game || !$w.length) return;
        if (originalSliders()) { clearSliderExtras($w); return; }
        var pct = [], raw = [];
        try { pct = UI._getSelectedFeaturePercentages(); raw = UI._getSelectedSliderValues(); } catch (e) { return; }
        var hintsOn = true;
        try { hintsOn = GameManager.areHintsEnabled(); } catch (e2) {}
        var tag = typeof tagMod !== "undefined";
        var show = sliderEnabled(), linked = linkEnabled();
        // Room for a word under every hint while any of the three areas has a
        // known importance (constant for the dialog, so no row changes height).
        var room = false;
        if (hintsOn) for (var q = 0; q < UI.selectedFeatures.length; q++) if (UI.selectedFeatures[q] && knownWeight(UI.selectedFeatures[q], game) !== null) room = true;
        $w.find(".focusSliderHint").toggleClass("acFocusRoom", room);
        var total = 0;
        for (var r = 0; r < raw.length; r++) total += Number(raw[r]) || 0;
        $w.each(function () {
            var $s = $(this);
            var i = $s.hasClass("feature1") ? 0 : $s.hasClass("feature2") ? 1 : $s.hasClass("feature3") ? 2 : -1;
            if (i < 0 || !UI.selectedFeatures[i]) return;
            var exact = Number(pct[i]) || 0, share = Math.round(exact);
            // The number never rounds across a limit, so it agrees with the colour.
            if (exact < 40 && share >= 40) share = 39;
            if (exact > 20 && share <= 20) share = 21;
            var w = hintsOn ? knownWeight(UI.selectedFeatures[i], game) : null;
            var cls = "";
            // The review's own limits, on the exact share (39.6% does not
            // count as 40%, 20.4% is no loss).
            if (w !== null) {
                if (w >= 0.9 && exact >= 40) cls = "acShareGood";
                else if ((w >= 0.9 && exact <= 20) || (w < 0.8 && exact >= 40)) cls = "acShareBad";
            }
            var $label = tag ? $s.find(".tagFocusSliderAmount") : $s.find(".ui-slider-handle");
            if (!show) {
                if (!tag) $label.text("");
                $label.removeAttr("title");
            } else {
                $label.text(share + "%");
                $label.attr("title", SHARE_TIP.localize());
            }
            $label.removeClass("acShareGood acShareBad").addClass(show ? cls : "");
            // The 40 % line is drawn on every track, green for an important
            // area and red for an unimportant one; the 20 % line only where
            // it counts, for an important area. Linked, a slider's value v
            // is a share of 10 + 0.7 v, so the lines stand still. Unlinked,
            // the share is 10 + 70 v / (v + o) with o the other two sliders,
            // so 40 % is at v = 0.75 o and 20 % at v = o / 6: the lines move
            // with the other sliders, and one past the top is not drawn.
            var o = total - (Number(raw[i]) || 0);
            var at40 = linked ? (40 - 10) / 0.7 : 0.75 * o;
            var at20 = linked ? (20 - 10) / 0.7 : o / 6;
            var none = !linked && o <= 0;
            var c40 = !show || none || at40 > 100 ? "acLineOff" : w === null ? "" : w >= 0.9 ? "acLineGood" : w < 0.8 ? "acLineBad" : "";
            var c20 = !show || none || w === null || w < 0.9 ? "acLineOff" : "acLineBad";
            $s.find(".acShareLine40").removeClass("acLineGood acLineBad acLineOff").addClass(c40).css("bottom", Math.min(100, at40) + "%");
            $s.find(".acShareLine20").removeClass("acLineGood acLineBad acLineOff").addClass(c20).css("bottom", Math.min(100, at20) + "%");
            var $h = $s.find(".focusSliderHint");
            // The sign is the hint's own text; the word sits in a child span.
            var sign = $.trim($h.contents().filter(function () { return this.nodeType === 3; }).text()).replace(/\s*\?$/, "");
            if (HINT_TIPS[sign]) $h.attr("title", HINT_TIPS[sign].localize());
            else $h.removeAttr("title");
            var verdict = focusVerdict(w, exact);
            var $word = $h.children(".acFocusWord");
            if (!verdict) {
                $word.remove();
                $h.removeClass("acHasWord");
            } else {
                if (!$word.length) $word = $('<span class="acFocusWord"></span>').appendTo($h);
                $word.attr("class", "acFocusWord acFocus-" + verdict).text(FOCUS_WORDS[verdict].localize());
                $h.addClass("acHasWord");
            }
        });
        var $box = $(".simplemodal-data .featureDurationPreviewContainer").first();
        var good = hintsOn ? focusSummary(game, pct) : null;
        var $sum = $box.children(".acFocusSummary");
        if (!good || !$box.length) { $sum.remove(); return; }
        if (!$sum.length) $sum = $('<div class="acFocusSummary"></div>').appendTo($box);
        var sumText = focusSummaryText(good);
        $sum.text(sumText).attr("title", sumText).toggleClass("acFocusSummaryGood", good.length >= 2);
    }

    // ── Linked sliders ───────────────────────────────────────────────────────
    // The game's three focus sliders are independent (0 to 100) while the
    // review counts each one's share of their sum, so raising one slider
    // lowered the others' shares with their handles standing still, and all
    // three at the top was the same as all three at the bottom. The sliders
    // are linked here: they always add up to LINK_SUM, dragging one moves the
    // other two in proportion, and a handle's height is its share (10 % at
    // the bottom, 80 % at the top: 10 + 70 * value / 100). The values opened
    // with are scaled to that sum, which keeps their shares. The other
    // sliders move through jQuery UI's own _slide, so the game's slide
    // callback stores each value as if the player had dragged it. The
    // "Linked Sliders" setting turns this off: each slider then moves on its
    // own, as the game has it.
    var LINK_SUM = 100;
    var linking = false;
    function sliderValue(el) {
        try { var v = Number($(el).slider("value")); return isFinite(v) ? v : 0; } catch (e) { return 0; }
    }
    function setSlider(el, v) {
        var $e = $(el), api = $e.data("slider") || $e.data("ui-slider");
        if (!api || typeof api._slide !== "function") return;
        try { if (sliderValue(el) !== v) api._slide($.Event("mousemove"), 0, v); } catch (e) {}
    }
    function linkedSliders() {
        var $sl = $(".simplemodal-data .focusSliderWrapper .focusSlider");
        return $sl.length === 3 ? $sl.toArray() : null;
    }
    function onLinkedSlide(e, ui) {
        if (linking || !ui || !linkEnabled()) return;
        var all = linkedSliders(), self = this;
        if (!all || all.indexOf(self) < 0) return;
        var others = all.filter(function (el) { return el !== self; });
        var v = Math.max(0, Math.min(LINK_SUM, Math.round(Number(ui.value) || 0)));
        var a = sliderValue(others[0]), b = sliderValue(others[1]), rest = LINK_SUM - v;
        var na = a + b > 0 ? Math.round(rest * a / (a + b)) : Math.round(rest / 2);
        linking = true;
        try { setSlider(others[0], na); setSlider(others[1], rest - na); }
        finally { linking = false; }
    }
    // Whole values that add up to LINK_SUM in the shares of vals: each is
    // rounded down and the rest go to the largest remainders. Rounding each
    // and taking the last as what is left could give -1 (1, 7, 0). On equal
    // remainders the later slider takes it, as before (50/50/50: 33/33/34).
    function toSum(vals, sum) {
        var raw = vals.map(function (v) { return v * LINK_SUM / sum; });
        var t = raw.map(Math.floor), left = LINK_SUM - t[0] - t[1] - t[2];
        var order = [0, 1, 2].sort(function (a, b) { return (raw[b] - t[b]) - (raw[a] - t[a]) || b - a; });
        for (var i = 0; i < left; i++) t[order[i % 3]]++;
        return t;
    }
    function linkSliders() {
        if (linking) return;
        var all = linkedSliders();
        if (!all || originalSliders()) return;
        // The review's limits on the track, where linked sliders have them;
        // updateShares moves them when the sliders are not linked.
        all.forEach(function (el) {
            if (el._acLines) return;
            el._acLines = true;
            $(el).append($('<div class="acShareLine acShareLine40"></div>').css("bottom", ((40 - 10) / 0.7) + "%"));
            $(el).append($('<div class="acShareLine acShareLine20"></div>').css("bottom", ((20 - 10) / 0.7) + "%"));
        });
        if (!linkEnabled() || all.every(function (el) { return el._acLinked; })) return;
        all.forEach(function (el) {
            if (el._acLinked) return;
            el._acLinked = true;
            $(el).on("slide.acLink", onLinkedSlide);
        });
        var vals = all.map(sliderValue), sum = vals[0] + vals[1] + vals[2];
        var t = sum > 0 ? toSum(vals, sum) : [33, 33, 34];
        linking = true;
        try { all.forEach(function (el, i) { setSlider(el, t[i]); }); }
        finally { linking = false; }
    }

    function installHintScale() {
        if (typeof Knowledge === "undefined" || Knowledge._acHintScale) return;
        Knowledge._acHintScale = true;
        var origMW = Knowledge.getMissionWeightingDisplayText;
        Knowledge.getMissionWeightingDisplayText = function (w, words) {
            var r = origMW.apply(this, arguments);
            // The game shows this sign only on the focus sliders.
            if (words || originalSliders()) return r;
            // A game with two genres weighs 2/3 of the first genre's value and
            // 1/3 of the second's, so its weights fall between the steps, and
            // the game rounds them for the sign: 0.87 showed "++" though the
            // review counts only 0.9 and up as important, and 0.77 "-" though
            // it counts anything under 0.8 against the review. The sign
            // follows the review's bands.
            var x = Number(w);
            if (!isFinite(x)) return r === "-" ? "±" : r;
            if (x >= 0.9) return r === "+++" ? "+++" : "++";
            if (x >= 0.8) return "±";
            return r === "---" ? "---" : "--";
        };
        var origAdj = Knowledge.getFactorAdj;
        Knowledge.getFactorAdj = function (w, words) {
            var r = origAdj.apply(this, arguments);
            return !words && r === "+" ? "±" : r;
        };
        // The game colours a match green when its sign starts with "+",
        // otherwise red; "±" is neutral grey.
        var regrey = function (html) {
            // TAG writes class="tm-audience-hint-label red"; "red" is matched
            // as one class among others.
            return typeof html === "string" ? html.replace(/class="([^"]*\b)red(\b[^"]*)"([^>]*>[^<]*±)/g, 'class="$1acHintNeutral$2"$3') : html;
        };
        ["getAudienceHintHtml", "getPlatformGenreHintHtml"].forEach(function (name) {
            var orig = Knowledge[name];
            if (typeof orig !== "function") return;
            Knowledge[name] = function () { return regrey(orig.apply(this, arguments)); };
        });
    }

    var inPreview = false;
    function installLists() {
        if (typeof UI._updateFeatureListContainer === "function" && !UI._updateFeatureListContainer._acEd) {
            var origList = UI._updateFeatureListContainer;
            UI._updateFeatureListContainer = function () {
                var r = origList.apply(this, arguments);
                try { decorateList(); } catch (e) {}
                return r;
            };
            UI._updateFeatureListContainer._acEd = true;
        }
        if (typeof UI._updateFeatureFocusPreview === "function" && !UI._updateFeatureFocusPreview._acEd) {
            var origPrev = UI._updateFeatureFocusPreview;
            UI._updateFeatureFocusPreview = function () {
                inPreview = true;
                try { return origPrev.apply(this, arguments); }
                finally {
                    inPreview = false;
                    try { linkSliders(); } catch (e0) {}
                    try { updateMeters(); } catch (e) {}
                    try { updateShares(); } catch (e2) {}
                }
            };
            UI._updateFeatureFocusPreview._acEd = true;
        }
    }

    var MATURITY_LABEL = { "new": "New engine", tested: "Tested engine", proven: "Proven engine", mature: "Mature engine", veteran: "Veteran engine" };

    // The game concept's engine list: maturity and what the engine costs a
    // game of the size picked so far, under engineQuality.js's build label.
    // Rows are built from company.engines reversed (as engineQuality.js maps
    // them).
    function decoratePicker() {
        var ed = ED(), co = GameManager.company;
        if (!ed || !co) return;
        var rows = $(".simplemodal-data").find(".engineButtonContainer .whiteButton");
        var engines = co.engines.slice().reverse();
        var game = co.currentGame || { gameSize: "small", platforms: [{}] };
        rows.each(function (idx) {
            if (idx >= engines.length) return;
            var eng = engines[idx], $btn = $(this);
            if ($btn.find(".acEngineMaturity").length) return;
            var m = ed.MATURITY[ed.maturityIndex(eng, co)];
            var lic = eng.acLicensed;
            var text = (lic ? "Licensed".localize() + " · " : "") + MATURITY_LABEL[m.key].localize();
            var pg = ed.enginePerGameCost({ gameSize: game.gameSize || "small", platforms: game.platforms && game.platforms.length ? game.platforms : [{}] }, eng);
            if (pg) text += " · " + "{0} per game".localize().format(short(pg));
            if (lic && lic.pct && !lic.gone) text += " · " + "{0}% royalty".localize().format(Math.round(lic.pct * 100));
            // The button's own line height is the row's; a label that wraps
            // would put its second line a whole row lower.
            $btn.append($('<span class="acEngineMaturity" style="display:block;font-size:11px;line-height:14px;margin-top:2px;opacity:0.75;"></span>').text(text));
        });
    }

    function installPicker() {
        if (typeof UI.pickEngineClick !== "function" || UI.pickEngineClick._acEd) return;
        var orig = UI.pickEngineClick;
        UI.pickEngineClick = function (a) {
            var r = orig.apply(this, arguments);
            if (!a) { try { decoratePicker(); } catch (e) {} }
            return r;
        };
        UI.pickEngineClick._acEd = true;
    }

    // The lineage lands on the engine inside finishEngine, before the game's
    // autosave in the same call.
    function onEngineFinished(data) {
        try {
            var eng = data && data.engine, lin = finishingDev && finishingDev.acLineage;
            if (!eng) return;
            if (lin && lin.line) {
                eng.acLine = lin.line;
                eng.acVersion = lin.version;
                eng.acLineName = lin.lineName;
                eng.acMatGames = lin.matGames || 0;
            } else {
                eng.acLine = eng.id;
                eng.acVersion = 1;
                eng.acLineName = String(eng.name || "");
            }
        } catch (e) {}
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            install();
            try { installPicker(); } catch (e) {}
            try { installLists(); } catch (e2) {}
            try { installHintScale(); } catch (e3) {}
        });
        GDT.on(GDT.eventKeys.gameplay.engineFinished, onEngineFinished);
    }

    A.engineDesignUI = {
        state: state,
        render: render,
        refresh: refresh,
        selectedParts: selectedParts,
        enables: enables,
        versionName: versionName,
        reasonText: reasonText,
        updateMeters: updateMeters,
        inPreview: function () { return inPreview; },
        focusVerdict: focusVerdict,
        focusSummary: focusSummary
    };
})();
