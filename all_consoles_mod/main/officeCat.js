// ******************************************************************************************
// FILE: officeCat.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
//
// Office cat. A one-time adoption event at the final office (currentLevel 4)
// puts a sleeping cat on the main office floor (center screen). Clicking the
// cat shows a small reaction bubble. While adopted, the vacation complaint
// roll in vacation.js drops from 25% to 20% per week.
//
// State in company.flags (all persisted with the save):
//   acOfficeCat        - color variant string ("orange"/"grey"/"tux"), truthy = adopted
//   acOfficeCatDue     - week the adoption event becomes available
//   acOfficeCatOffered - true after the player declined; the offer never returns

(function () {
    "use strict";

    var COLORS = ["orange", "grey", "tux"];
    // The cat rests on the floor beside the chair of the level 4 boss desk
    // (staff slot 0). The anchor comes from the game's own seat table,
    // VisualsManager.getCurrentPosition(4, SEAT_SLOT), which already applies
    // globalScale, the low-res Divisor and the ultrawide currentXOffset.
    // OFF_X/OFF_Y are design units (2560x1440 space) from the seat anchor to
    // the sprite's top-left corner; CAT_W is the sprite width in design units.
    var SEAT_SLOT = 0;
    var OFF_X = -35, OFF_Y = 205, CAT_W = 120;
    var SPRITE_W = 140, SPRITE_H = 105; // source PNG dimensions
    var BUBBLES = ["Mrrp?", "Prrr...", "Mew.", "Zzz...", "Mrrrow.", "Mrp!"];
    var CLICK_COOLDOWN_MS = 700;

    var _img = null, _bitmap = null, _container = null;
    var _loadedColor = null, _lastClickAt = 0;

    function catImagePath(color) {
        return allconsoles2026_modPath + "/images/officecat/cat_" + color + ".png";
    }

    // ── Adoption event ────────────────────────────────────────────────────
    GDT.addEvent({
        id: "allconsoles2026-office-cat",
        isRandom: true,
        maxTriggers: 1,
        trigger: function (company) {
            if (!company.flags) company.flags = {};
            if (company.flags.acOfficeCat || company.flags.acOfficeCatOffered) return false;
            if ((company.currentLevel || 1) < 4) return false;
            // Random delay: 10 weeks to 10 years after reaching the final office
            if (!company.flags.acOfficeCatDue) {
                company.flags.acOfficeCatDue = (company.currentWeek || 0) +
                    10 + Math.floor(Math.random() * 471);
            }
            return (company.currentWeek || 0) >= company.flags.acOfficeCatDue;
        },
        getNotification: function (company) {
            return new Notification({
                sourceId: "allconsoles2026-office-cat",
                header: "The Office Cat".localize(),
                text: "A stray cat has been hanging around the studio for weeks. The team has started leaving food out, and someone has already named it. Adopting it would make it official.".localize(),
                image: catImagePath("orange"),
                options: ["Adopt the cat (5,000 cr.)".localize(), "Not now".localize()]
            });
        },
        complete: function (a) {
            var company = GameManager.company;
            if (!company.flags) company.flags = {};
            if (0 === a) {
                company.adjustCash(-5000, "Office Cat Adoption".localize());
                company.flags.acOfficeCat = COLORS[Math.floor(Math.random() * COLORS.length)];
                company.activeNotifications.push(new Notification("Message",
                    "The cat has officially moved in and claimed a spot on the office floor. It shows no intention of leaving. Staff morale is subtly but noticeably improved.".localize()));
            } else {
                company.flags.acOfficeCatOffered = true;
            }
        }
    });

    // ── Floor sprite ──────────────────────────────────────────────────────
    function removeOverlay() {
        if (_container && _container.parent) {
            try { _container.parent.removeChild(_container); } catch (e) {}
        }
    }

    function ensureOverlay() {
        var company = null;
        try { company = GameManager.company; } catch (e) {}
        var show = false;
        try {
            show = !!(company && company.flags && company.flags.acOfficeCat &&
                      (company.currentLevel || 1) === 4 &&
                      typeof CanvasManager !== "undefined" && CanvasManager.characterStage);
        } catch (e2) {}
        if (!show) { removeOverlay(); return; }

        var color = COLORS.indexOf(company.flags.acOfficeCat) !== -1 ? company.flags.acOfficeCat : "orange";
        if (!_container) {
            _img = new Image();
            _img.src = catImagePath(color);
            _loadedColor = color;
            _bitmap = new createjs.Bitmap(_img);
            _container = new createjs.Container();
            _container.addChild(_bitmap);
            // Clicks are handled by the canvas listener below; the container
            // must not swallow the stage's own hit testing.
            _container.mouseEnabled = false;
        } else if (_loadedColor !== color) {
            // A different save can hold a different color variant
            _img.src = catImagePath(color);
            _loadedColor = color;
        }
        // The seat table builds its coordinates from CanvasManager.globalScale,
        // VisualsManager.Divisor and currentXOffset. Those are recomputed while
        // the canvases are resized, which on the final office covers three
        // screens, so a tick can land mid-rebuild and hand back NaN without
        // throwing. Writing NaN to x/y makes CreateJS skip the draw, and
        // pulling the sprite off the stage on such a tick makes it reappear on
        // the next one: the result is a flickering cat. Both are treated as a
        // transient miss now, leaving the sprite untouched until the layout
        // settles.
        var seat = null;
        try { seat = VisualsManager.getCurrentPosition(4, SEAT_SLOT); } catch (e5) {}
        var s = catScale();
        if (!seat || !isFinite(seat.x) || !isFinite(seat.y) || !isFinite(s) || s <= 0) return;
        _container.x = seat.x + OFF_X * s;
        _container.y = seat.y + OFF_Y * s;
        _container.scaleX = _container.scaleY = (CAT_W / SPRITE_W) * s;

        // Added only once the position above is known good, so the sprite never
        // renders a frame at the container default of (0, 0) in the corner.
        // Membership is tested against the stage's children array rather than
        // _container.parent: VisualsManager.resetAllCharacters clears the stage
        // with characterStage.children.remove(child), a raw array splice that
        // (unlike stage.removeChild) leaves child.parent pointing at the stage.
        // A parent-based check therefore reads as "still added" after a staff
        // hire or dismissal and the cat never returns.
        var stage = CanvasManager.characterStage;
        var kids = stage.children || [];
        if (kids.indexOf(_container) === -1) {
            _container.parent = null; // stale after the raw splice above
            try { stage.addChildAt(_container, 0); }
            catch (e3) { try { stage.addChild(_container); } catch (e4) {} }
        }
    }

    // Design units -> canvas px, matching the game's own coordinate pipeline
    function catScale() {
        var gs = 1, div = 1;
        try { gs = CanvasManager.globalScale || 1; } catch (e) {}
        try { div = VisualsManager.Divisor || 1; } catch (e2) {}
        return gs / div;
    }

    // ── Click reaction ────────────────────────────────────────────────────
    function showBubble() {
        var stage;
        try { stage = CanvasManager.characterStage; } catch (e) { return; }
        if (!stage || !_container) return;
        var s = catScale();
        var text = BUBBLES[Math.floor(Math.random() * BUBBLES.length)].localize();
        var t = new createjs.Text(text, "bold " + Math.max(12, Math.round(22 * s)) + "px Arial", "#2d3035");
        t.textAlign = "center";
        t.textBaseline = "bottom";
        t.shadow = new createjs.Shadow("rgba(255,255,255,0.9)", 0, 0, 4);
        t.x = _container.x + (CAT_W * s) / 2;
        t.y = _container.y - 6 * s;
        stage.addChild(t);
        createjs.Tween.get(t)
            .to({ y: t.y - 28 * s, alpha: 0 }, 1400, createjs.Ease.quadOut)
            .call(function () { try { stage.removeChild(t); } catch (e2) {} });
    }

    function onCanvasMouseDown(ev) {
        if (!_container || !_container.parent) return;
        var target = ev.target;
        var isOfficeCanvas = false;
        try {
            isOfficeCanvas = (target === CanvasManager.characterCanvas ||
                              target === CanvasManager.foregroundCanvas);
        } catch (e) {}
        if (!isOfficeCanvas) return;
        // No cat interaction while a dialog covers the office
        try { if (UI.isModalContentOpen()) return; } catch (e2) {}
        var x = ev.offsetX, y = ev.offsetY;
        if (x === undefined || y === undefined) {
            var off = $(target).offset();
            x = ev.pageX - off.left;
            y = ev.pageY - off.top;
        }
        var s = catScale();
        var w = CAT_W * s;
        var h = (CAT_W * SPRITE_H / SPRITE_W) * s;
        if (x < _container.x || x > _container.x + w) return;
        if (y < _container.y || y > _container.y + h) return;
        var now = Date.now();
        if (now - _lastClickAt < CLICK_COOLDOWN_MS) return;
        _lastClickAt = now;
        showBubble();
    }

    // Event-driven placement. The sprite is dislodged by a character reload
    // (VisualsManager clears the stage with a raw splice, see ensureOverlay),
    // a save switch, an office move and a viewport change; each of those
    // calls ensureOverlay directly, so the cat is back in the same frame
    // instead of up to 500 ms later. A 5 s safety poll covers anything
    // unforeseen (a third-party stage rebuild). Nothing runs while the
    // window is hidden.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        var run = function () {
            try { if (!document.webkitHidden) ensureOverlay(); } catch (e) {}
        };
        var wrapVM = function (name) {
            try {
                if (typeof VisualsManager === "undefined" || typeof VisualsManager[name] !== "function") return;
                var orig = VisualsManager[name];
                VisualsManager[name] = function () {
                    var r = orig.apply(this, arguments);
                    run();
                    return r;
                };
            } catch (e) {}
        };
        wrapVM("resetAllCharacters");
        wrapVM("reloadAllCharacters");
        GDT.on(GDT.eventKeys.saves.loaded, run);
        GDT.on(GDT.eventKeys.saves.newGame, run);
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, run);
        // The canvases resize asynchronously; a second pass a bit later
        // catches a position computed mid-rebuild.
        var _resizeTimer = null;
        window.addEventListener("resize", function () {
            clearTimeout(_resizeTimer);
            _resizeTimer = setTimeout(function () { run(); setTimeout(run, 800); }, 250);
        });
        setInterval(run, 5000);
        run();
        $(document).on("mousedown.acOfficeCat", onCanvasMouseDown);
    });
})();
