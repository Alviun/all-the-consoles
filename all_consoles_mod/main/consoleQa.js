// ******************************************************************************************
// FILE: consoleQa.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   Tiered Quality Assurance budget for custom consoles. Vanilla's console
//   creator has a 0-100% "Quality Assurance Budget" slider whose value (qF)
//   feeds three things: the console's success factor
//   (clamp((10*qF - techLevel)/20, -0.2, 0.2) in GameManager.finishCustomConsole),
//   the weekly maintenance backlog growth (the 0.6*qF term in
//   Sales.generateMaintenancePoints) and the press verdict on build quality
//   (qF < 0.5 fragile, < 0.8 average, otherwise excellent). This file locks
//   the slider into four sections and unlocks them through hardware lab
//   projects:
//
//     0-25%     always available
//     25-50%    Burn-in Testing           500 RP
//     50-80%    Supplier Quality Audits   800 RP
//     80-100%   Failure Analysis Lab     1200 RP, needs one released console
//
//   Section borders follow vanilla's press thresholds (50 and 80), so the
//   last unlock is the one that makes "excellent build quality" reachable.
//
// MECHANICS:
//   - The projects are Research.bigProjects entries with targetZone 0, the
//     hardware lab. Vanilla ships no hardware lab projects at all (all eleven
//     of its big projects use targetZone 2, the R&D lab), so these are the
//     first entries the lab's "Start Project..." menu item ever lists. The
//     menu item and UI.showGenericProjectWindow(0) already handle zone 0, and
//     GameManager.startProject routes zone 0 to currentHwProject.
//   - State: company.flags.acConsoleQaTier (0-3). No grandfathering by
//     design: a save that built consoles at a higher budget before this file
//     existed starts its next console at tier 0.
//   - Enforcement is in the creator dialog. jQuery UI's _trigger runs bound
//     "slide" handlers BEFORE the widget's own slide option callback, and
//     vanilla's callback applies ui.value through slider("value", ...) itself,
//     so returning false alone is not enough. The bound handler therefore
//     rewrites ui.value to the cap (the same object reaches the callback) and
//     returns false (so the widget skips its own uncapped assignment). The
//     value the dialog reads at "Start Development" is clamped once more in a
//     GameManager.startProject wrapper.
//   - Section overlay, labels and the build-quality verdict are presentation
//     only; qF reaches finishCustomConsole through vanilla's own path.
// ******************************************************************************************

(function () {
    "use strict";

    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/consoleQa.css";
        document.head.appendChild(link);
    })();

    var FLAG = "acConsoleQaTier";
    var BASE_CAP = 25;

    // One entry per unlockable tier. cap = slider maximum once the tier is
    // researched. Descriptions and notifications are player-visible text.
    var TIERS = [
        {
            tier: 1,
            cap: 50,
            id: "allconsoles2026-console-qa-burnin",
            name: "Burn-in Testing",
            pointsCost: 500,
            icon: "console-qa-1.png",
            description: "Run every unit under sustained load before it leaves the line. Infant failures surface on the bench instead of in living rooms. Raises the Quality Assurance Budget cap for new consoles to 50%.",
            doneHeader: "Burn-in testing established",
            doneText: "The hardware lab now soak-tests every unit before shipment, and early failures are caught on the bench. The Quality Assurance Budget for new consoles can be set as high as 50%."
        },
        {
            tier: 2,
            cap: 80,
            id: "allconsoles2026-console-qa-suppliers",
            name: "Supplier Quality Audits",
            pointsCost: 800,
            icon: "console-qa-2.png",
            description: "Qualify component suppliers, audit their production lines and reject batches that miss tolerance. Consistent parts make consistent consoles. Raises the Quality Assurance Budget cap for new consoles to 80%.",
            doneHeader: "Supplier audits in place",
            doneText: "Component suppliers are now qualified and audited, and out-of-tolerance batches are rejected before assembly. The Quality Assurance Budget for new consoles can be set as high as 80%."
        },
        {
            tier: 3,
            cap: 100,
            id: "allconsoles2026-console-qa-failure",
            name: "Failure Analysis Lab",
            pointsCost: 1200,
            icon: "console-qa-3.png",
            requiresReleasedConsole: true,
            description: "Bring returned units back to the lab, trace every failure to its root cause and feed the findings into the next design. Needs field data from at least one released console. Unlocks the full Quality Assurance Budget.",
            doneHeader: "Failure analysis lab operational",
            doneText: "Returned units are now torn down and every failure traced to its root cause. The full Quality Assurance Budget is available for new consoles."
        }
    ];

    function _tier(company) {
        var t = company && company.flags ? company.flags[FLAG] : 0;
        t = parseInt(t, 10);
        if (isNaN(t) || t < 0) t = 0;
        if (t > TIERS.length) t = TIERS.length;
        return t;
    }

    function _cap(company) {
        var t = _tier(company);
        return t === 0 ? BASE_CAP : TIERS[t - 1].cap;
    }

    // Consoles taken off the market (saleCancelled) still count: they were
    // released and produced the field data the last tier is about.
    function _hasReleasedConsole(company) {
        try {
            var lic = (company && company.licencedPlatforms) || [];
            for (var i = 0; i < lic.length; i++) {
                if (lic[i] && lic[i].isCustom) return true;
            }
        } catch (e) {}
        return false;
    }

    // ── Hardware lab projects ─────────────────────────────────────────────
    function _makeProject(def) {
        var proj = {
            id: def.id,
            name: def.name,
            pointsCost: def.pointsCost,
            canResearch: function (company) {
                if (!company || !company.flags || !company.flags.hwLabUnlocked) return false;
                if (_tier(company) !== def.tier - 1) return false;
                if (def.requiresReleasedConsole && !_hasReleasedConsole(company)) return false;
                return true;
            },
            iconUri: allconsoles2026_modPath + "/images/research/" + def.icon,
            description: def.description,
            targetZone: 0,
            complete: function (company) {
                if (!company) return;
                if (!company.flags) company.flags = {};
                if (_tier(company) < def.tier) company.flags[FLAG] = def.tier;
                try {
                    if (company.researchCompleted && !company.researchCompleted.some(function (r) { return r && r.id === def.id; })) {
                        company.researchCompleted.push(proj);
                    }
                } catch (e) {}
                try {
                    company.notifications.push(new Notification({
                        header: def.doneHeader,
                        text: def.doneText,
                        image: proj.iconUri
                    }));
                } catch (e2) {}
            }
        };
        return proj;
    }

    var _projects = [];
    for (var ti = 0; ti < TIERS.length; ti++) {
        _projects.push(_makeProject(TIERS[ti]));
        // Names and descriptions in the player's language (main.js ACM.l10n);
        // the tier's own name feeds the next-unlock hint in the dialog.
        ACM.l10n(TIERS[ti], ["name", "doneText"]);
        ACM.l10n(_projects[ti], ["name", "description"]);
    }

    function _inject() {
        try {
            if (typeof Research === "undefined" || !Research.bigProjects) return;
            for (var i = 0; i < _projects.length; i++) {
                var p = _projects[i];
                var already = Research.bigProjects.some(function (q) { return q && q.id === p.id; });
                if (!already) Research.bigProjects.push(p);
            }
        } catch (e) {}
    }
    GDT.on(GDT.eventKeys.saves.newGame, _inject);
    GDT.on(GDT.eventKeys.saves.loading, _inject);
    _inject();

    // ── Creator dialog: cap, sections, verdict ────────────────────────────
    function _verdict(value) {
        if (value < 50) return "fragile";
        if (value < 80) return "average";
        return "excellent";
    }
    var VERDICT_TEXT = {
        fragile: "Build quality: fragile ({0}% of {1}%)",
        average: "Build quality: average ({0}% of {1}%)",
        excellent: "Build quality: excellent ({0}% of {1}%)"
    };

    function _decorate() {
        var company = GameManager.company;
        if (!company) return;
        var $host = $("#createConsoleMenu .consoleQASlider");
        var $s = $host.find(".budgetSlider");
        if (!$s.length) return;
        var cap = _cap(company);
        var tier = _tier(company);

        // Vanilla empties .consoleQASlider on every open, so nothing from a
        // previous open survives; guard anyway for a reopen without rebuild.
        $s.find(".acQaOverlay").remove();
        $host.find(".acQaBelow").remove();

        // Overlay lives INSIDE the slider element: jQuery UI makes it
        // position:relative, so the segments follow its width and height in
        // every theme (vanilla 40px, TAG 30px) without measuring. Everything
        // is pointer-events:none so track clicks still reach the widget.
        var $overlay = $('<div class="acQaOverlay"></div>');
        var bounds = [0, BASE_CAP];
        for (var i = 0; i < TIERS.length; i++) bounds.push(TIERS[i].cap);
        var names = ["Basic QA".localize()];
        for (var n = 0; n < TIERS.length; n++) names.push(TIERS[n].name);
        for (var b = 0; b < bounds.length - 1; b++) {
            var from = bounds[b], to = bounds[b + 1];
            var locked = to > cap;
            var $seg = $('<div class="acQaSeg"></div>')
                .addClass(locked ? "acQaSeg-locked" : "acQaSeg-open")
                .css({ left: from + "%", width: (to - from) + "%" });
            if (b > 0) $seg.addClass("acQaSeg-divider");
            var $label = $('<div class="acQaSegLabel"></div>').text(names[b]);
            $seg.append($label);
            $overlay.append($seg);
        }
        $s.append($overlay);

        // Verdict + next-unlock hint, in flow below the slider's own margin.
        var $below = $('<div class="acQaBelow"></div>');
        var $verdict = $('<div class="acQaVerdict"></div>');
        var $hint = $('<div class="acQaHint"></div>');
        // One line in vanilla's 520px text width (about 95 characters at
        // 8.5pt); a second line pushes the Next button to the dialog edge.
        if (tier < TIERS.length) {
            var next = TIERS[tier];
            var hint = "{0} in the hardware lab raises the cap to {1}%.".localize().format(next.name, next.cap);
            if (next.requiresReleasedConsole && !_hasReleasedConsole(company)) {
                hint += " " + "Needs a released console.".localize();
            }
            $hint.text(hint);
        } else {
            $hint.text("Every quality assurance tier is researched.".localize());
        }
        $below.append($verdict).append($hint);
        $host.append($below);

        function setVerdict(v) {
            $verdict.text(VERDICT_TEXT[_verdict(v)].localize().format(Math.round(v), cap));
        }
        setVerdict(Math.min($s.slider("value") || 0, cap));
        if (($s.slider("value") || 0) > cap) $s.slider("value", cap);

        // See MECHANICS in the header: rewrite ui.value for the widget's own
        // callback, return false so the widget skips its uncapped assignment.
        $s.off("slide.acQa").on("slide.acQa", function (ev, ui) {
            if (!ui) return;
            if (ui.value > cap) {
                ui.value = cap;
                setVerdict(cap);
                return false;
            }
            setVerdict(ui.value);
        });
    }

    (function wrapCreator() {
        if (typeof UI === "undefined" || typeof UI.showDevelopConsoleMenu !== "function") return;
        var orig = UI.showDevelopConsoleMenu;
        UI.showDevelopConsoleMenu = function () {
            var r = orig.apply(this, arguments);
            try { _decorate(); } catch (e) {}
            return r;
        };
    })();

    // The dialog reads the slider at "Start Development"; clamp the project's
    // qF once more so a value above the cap can never reach the console.
    // Wrapped once, while this file runs, before any other mod: the wrapper is
    // the loop base for startProject (ACM.loopGuard in main.js), so a call
    // that breaks out of a loop still gets the clamp.
    (function wrapStartProject() {
        if (typeof GameManager === "undefined" || typeof GameManager.startProject !== "function") return;
        var orig = GameManager.startProject;
        GameManager.startProject = function (proj) {
            try {
                if (proj && proj.id === "custom console" && typeof proj.qF === "number") {
                    var max = _cap(GameManager.company) / 100;
                    if (proj.qF > max) proj.qF = max;
                }
            } catch (e) {}
            return orig.apply(this, arguments);
        };
        if (window.ACM && ACM.noteLoopBase) ACM.noteLoopBase("GameManager.startProject", GameManager.startProject, true);
    })();

    window.ACM = window.ACM || {};
    ACM.getConsoleQaCap = function (company) { return _cap(company || GameManager.company); };
    ACM.getConsoleQaTier = function (company) { return _tier(company || GameManager.company); };
})();
