// ******************************************************************************************
// FILE: engineQuality.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// Engine build quality. Vanilla already tracks per-part build quality during
// custom engine development: increaseDisplayEnginePoints pushes
// staffLevel / partTechLevel * rest-factor (+ on-fire bonus) into
// part.efficiencyPoints for the part being assembled, and finishEngine
// averages that into part.efficiency. The feature-scoring helper then checks
// for a part.getEfficiency METHOD as a contribution multiplier — a method
// vanilla never defines anywhere, so the whole system is dormant. This file
// supplies the missing consumer, adds a team-size component, and labels the
// engine picker.
//
// Only research items with a techLevel (the 13 graphics parts) ever collect
// quality data — vanilla gates the writer on part.techLevel — so the
// multiplier only differentiates graphics features.
//
// Mechanics:
// - Snapshot: GameManager.finishEngine is wrapped. When the finished engine
//   lands in company.engines, each part's just-averaged efficiency is copied
//   to engine.acPartEff = { partId: value } together with engine.acTeamSize
//   (staff in CreateEngine state). The canonical part objects are SHARED
//   between engines (a later build overwrites part.efficiency), so the
//   per-engine snapshot is what keeps the value stable. Both fields are
//   plain data and serialize with the engine; saves.loaded relinks
//   game.engine to the company engine by id, so lookups survive save/load.
// - Consumer: getEfficiency(game) is defined on every research item with a
//   techLevel. Vanilla's helper calls part.getEfficiency(game) and
//   multiplies the part's contribution to D/T point production during game
//   development — production, not a flat score delta.
// - Mapping: raw efficiency 1.0 means the builder's level matched the
//   part's tech level while rested. multiplier = 1 + (eff - 1) * 0.1,
//   plus a team-size term (-0.025 solo up to +0.025 with 7 people),
//   clamped to [0.90, 1.05].
// - Engines without a snapshot (starting engine, engines built before this
//   feature, old saves) are neutral 1.0.
// - Picker label: UI.pickEngineClick() rows are built from
//   company.engines.slice().reverse(), so decoration maps positionally.

(function () {
    "use strict";

    function _qualityMultiplier(eff, teamSize) {
        var m = 1 + (eff - 1) * 0.1;
        if (typeof teamSize === "number" && teamSize > 0) {
            m += 0.05 * Math.min(1, (teamSize - 1) / 6) - 0.025;
        }
        return Math.min(1.05, Math.max(0.90, m));
    }

    // `this` is the part; vanilla's helper calls part.getEfficiency(game).
    function _getEfficiencyImpl(game) {
        try {
            var eng = game && game.engine;
            if (!eng || !eng.acPartEff) return 1;
            var eff = eng.acPartEff[this.id];
            if (typeof eff !== "number" || !isFinite(eff)) return 1;
            return _qualityMultiplier(eff, eng.acTeamSize);
        } catch (e) {
            return 1;
        }
    }

    // Stamp the method on every item carrying a techLevel. Canonical items
    // cover normally started games; deserialized feature copies in a
    // mid-development save get their own stamp on saves.loaded.
    function _stampItems(items) {
        if (!items) return;
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (it && typeof it.techLevel === "number" && !it.getEfficiency) {
                it.getEfficiency = _getEfficiencyImpl;
            }
        }
    }

    function _stampAll() {
        try { _stampItems(Research.getAllItems()); } catch (e) {}
        try {
            var cg = GameManager.company && GameManager.company.currentGame;
            if (cg && cg.features) _stampItems(cg.features);
        } catch (e2) {}
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, _stampAll);
    GDT.on(GDT.eventKeys.saves.loaded, _stampAll);

    // Snapshot per-part efficiency onto the finished engine. Vanilla's
    // finishEngine computes part.efficiency, pushes the engine, fires
    // engineFinished and then autoSaves inside the same call, so the stamp
    // has to land in the engineFinished handler: a stamp applied after the
    // call missed that autosave and a reload of it played the engine at
    // multiplier 1.0 (audit 2026-09-07). The team size is read before the
    // call (finishEngine sets the builders Idle) and the post-call branch
    // is the fallback for a finishEngine that fired no event.
    (function () {
        if (typeof GameManager === "undefined" || typeof GameManager.finishEngine !== "function") return;
        var pendingTeamSize = 0;

        // Vanilla sets engine.techLevel to the AVERAGE tech level over the
        // engine's parts, and the engine dialog lets the player tick every
        // graphics part at once (unlike the console designer, where the group
        // is a radio). Ticking the whole researched ladder therefore buries the
        // best part: an engine holding everything up to 3D Graphics V8 averages
        // 3.6 while an old engine holding only 3D Graphics V7 averages 7.0.
        // isNewBetterEngine and hasBetterEngineThanSequel compare that number,
        // so the V8 engine registered as "not newer" than the lean old one.
        // The mod's three extra 2D parts widened
        // the gap but the defect is vanilla's: an average is the wrong measure
        // of how advanced an engine is. The highest part tech level is what
        // "how advanced is this engine" means, and it is the same definition
        // the SDK payout fix in code_after.js already uses.
        function highestPartTech(eng) {
            var parts = eng && eng.parts;
            if (!parts || !parts.length) return null;
            var best = null;
            for (var i = 0; i < parts.length; i++) {
                var tl = parts[i] && parts[i].techLevel;
                if (typeof tl === "number" && (best === null || tl > best)) best = tl;
            }
            return best;
        }

        function stamp(eng, teamSize) {
            if (!eng || eng.acPartEff || !eng.parts) return;
            var map = {}, any = false;
            for (var i = 0; i < eng.parts.length; i++) {
                var p = eng.parts[i];
                if (p && typeof p.efficiency === "number" && typeof p.techLevel === "number") {
                    map[p.id] = p.efficiency;
                    any = true;
                }
            }
            if (any) {
                eng.acPartEff = map;
                eng.acTeamSize = teamSize || 1;
            }
            var best = highestPartTech(eng);
            if (best !== null && eng.techLevel !== best) {
                eng.acAvgTechLevel = eng.techLevel;   // kept for reference
                eng.techLevel = best;
            }
        }

        // Engines built before this fix (and engines in saves from older mod
        // versions) still carry the average. Restamping them on load keeps a
        // single rule in play, so a pre-fix V7 engine cannot out-rank a new
        // V8 one. Parts are relinked by id elsewhere on saves.loaded; this runs
        // over whatever the engine actually holds.
        function restampAll() {
            try {
                var engines = GameManager.company && GameManager.company.engines;
                if (!engines) return;
                for (var i = 0; i < engines.length; i++) {
                    var eng = engines[i];
                    var best = highestPartTech(eng);
                    if (best !== null && eng.techLevel !== best) {
                        if (eng.acAvgTechLevel === undefined) eng.acAvgTechLevel = eng.techLevel;
                        eng.techLevel = best;
                    }
                }
            } catch (e) {}
        }
        GDT.on(GDT.eventKeys.saves.loaded, restampAll);
        GDT.on(GDT.eventKeys.gameplay.engineFinished, function (data) {
            try { if (data && data.engine) stamp(data.engine, pendingTeamSize); } catch (e) {}
        });
        var origFinishEngine = GameManager.finishEngine;
        GameManager.finishEngine = function () {
            var dev = GameManager.currentEngineDev;
            var partsRef = dev && dev.parts;
            pendingTeamSize = 0;
            try {
                pendingTeamSize = GameManager.company.staff.filter(function (s) {
                    return s.state === CharacterState.CreateEngine;
                }).length;
            } catch (e) {}
            var result = origFinishEngine.apply(this, arguments);
            try {
                var engines = GameManager.company && GameManager.company.engines;
                if (partsRef && engines && engines.length) {
                    var eng = engines[engines.length - 1];
                    // Only the engine pushed by THIS call (finishEngine
                    // returns without pushing when progress < 1).
                    if (eng && eng.parts === partsRef) stamp(eng, pendingTeamSize);
                }
            } catch (e2) {}
            return result;
        };
    })();

    // Average multiplier over the engine's tracked parts; null without a
    // snapshot.
    function _engineMultiplier(eng) {
        if (!eng || !eng.acPartEff) return null;
        var sum = 0, n = 0, id;
        for (id in eng.acPartEff) {
            if (eng.acPartEff.hasOwnProperty(id)) {
                sum += _qualityMultiplier(eng.acPartEff[id], eng.acTeamSize);
                n++;
            }
        }
        return n ? sum / n : null;
    }

    // The engine's build quality applies to its track steps as well
    // (engineDesign.js); only the graphics parts collect quality data, so
    // their average stands for the whole build. 1 without a snapshot.
    window.ACM = window.ACM || {};
    window.ACM.engineBuildMultiplier = function (eng) {
        var m = _engineMultiplier(eng);
        return m === null ? 1 : m;
    };

    // The average expressed as a short label. Engines without a snapshot
    // get no label at all.
    function _engineQualityLabel(eng) {
        var avg = _engineMultiplier(eng);
        if (avg === null) return null;
        if (avg >= 1.02) return "Excellent build";
        if (avg >= 0.98) return "Solid build";
        if (avg >= 0.94) return "Rough build";
        return "Sloppy build";
    }

    function _decoratePicker() {
        var rows = $(".simplemodal-data").find(".engineButtonContainer .whiteButton");
        if (!rows.length) return;
        var engines = GameManager.company.engines.slice().reverse();
        rows.each(function (idx) {
            if (idx >= engines.length) return;
            var label = _engineQualityLabel(engines[idx]);
            if (!label) return;
            var $btn = $(this);
            if ($btn.find(".acEngineQuality").length) return;
            $btn.append($('<span class="acEngineQuality" style="display:block;font-size:11px;line-height:14px;margin-top:2px;opacity:0.75;"></span>').text(label.localize()));
        });
    }

    (function () {
        if (typeof UI === "undefined" || typeof UI.pickEngineClick !== "function") return;
        var origPickEngineClick = UI.pickEngineClick;
        UI.pickEngineClick = function (a) {
            var result = origPickEngineClick.apply(this, arguments);
            // No-arg call builds the selection list (synchronously); with an
            // argument it commits a choice and there is nothing to decorate.
            if (!a) {
                try { _decoratePicker(); } catch (e) {}
            }
            return result;
        };
    })();
})();
