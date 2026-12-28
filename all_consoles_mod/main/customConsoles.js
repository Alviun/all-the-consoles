// ******************************************************************************************
// FILE: customConsoles.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Show all 11 platform variations in console creation (TAG only).
//
// TAG path:
//   TAG's after-hook on UI.showDevelopConsoleMenu calls
//   tagMod.setupSingleContainerListDisplay with only 6 items (its cycling logic).
//   The function is lazily wrapped on the first click, before the original
//   UI.showDevelopConsoleMenu runs, so TAG's after-hook picks up the wrapper.
//   Detection: console creation items have an .img property; other callers don't.
//
// Vanilla path: not supported. GDT's RoyalSlider is already initialised with
//   6 items before injection is possible, so extra divs appear broken.
//   Vanilla users keep GDT's default 6-variant cycling behaviour.

(function () {
    // Idempotency guard — UI.showDevelopConsoleMenu must be wrapped only once.
    if (typeof UI !== "undefined" && UI._acDevConsoleMenuWrapped) return;
    if (typeof UI !== "undefined") UI._acDevConsoleMenuWrapped = true;

    var _allImgs = [];
    for (var _t = 1; _t <= 4; _t++) {
        var _maxV = _t === 4 ? 2 : 3;
        for (var _v = 1; _v <= _maxV; _v++) {
            _allImgs.push('CustomPlatform' + _t + 'V' + _v + '.png');
        }
    }
    // Result: 11 entries (CustomPlatform1V1..3, 2V1..3, 3V1..3, 4V1..2)

    // Preload the 11 design images at mod load so the first open of the
    // develop-console menu does not twitch while they stream in uncached.
    // GDT serves them from images/platforms/superb/ — the exact path its own
    // console-design renderer uses, so the preload populates the same cache
    // entry the menu will hit.
    (function _preloadDesignImages() {
        for (var i = 0; i < _allImgs.length; i++) {
            try {
                var im = new Image();
                im.src = "images/platforms/superb/" + _allImgs[i];
            } catch (e) {}
        }
    })();

    function _makeItems() {
        return _allImgs.map(function (img, i) {
            return { name: "Variation {0}".localize().format(i + 1), img: img };
        });
    }

    var _tagPatched = false;
    var _origShow = UI.showDevelopConsoleMenu;

    UI.showDevelopConsoleMenu = function () {
        // TAG path: patch tagMod.setupSingleContainerListDisplay once, before
        // calling _origShow so TAG's after-hook picks up the wrapper.
        if (!_tagPatched &&
            typeof tagMod !== 'undefined' &&
            typeof tagMod.setupSingleContainerListDisplay === 'function') {
            _tagPatched = true;
            var _origSetup = tagMod.setupSingleContainerListDisplay;
            tagMod.setupSingleContainerListDisplay = function (listEl, items, contentBuilder, listItemBuilder) {
                if (items && items.length && items[0] && items[0].img) {
                    items = _makeItems();
                }
                // Wrap TAG's setup in try/catch. Same defensive pattern as the
                // remakes.js TAG handoff: if TAG chokes on something inside
                // its list-display logic, the entire develop-console menu
                // would otherwise tear down. Catch and log instead.
                try {
                    return _origSetup.call(this, listEl, items, contentBuilder, listItemBuilder);
                } catch (err) {
                    try {
                        console.error("[ACM.customConsoles] TAG setupSingleContainerListDisplay threw:", err);
                    } catch (e2) {}
                }
            };
        }

        _origShow.apply(this, arguments);
    };
})();
