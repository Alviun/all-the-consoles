// ******************************************************************************************
// FILE: gpu_boost.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************

(function () {
    // ── GPU BOOST & CRISP GRAPHICS ───────────────────────────────────────────
    // GDT ships NW.js 0.8.x which runs Chromium 30 (October 2013).
    // This file ONLY uses CSS properties that existed in Chromium 30.
    // Modern features (will-change, contain, content-visibility, image-rendering:
    // pixelated/crisp-edges, overscroll-behavior) are parsed and silently dropped
    // on this runtime, so they're not included.
    //
    // Kept properties (verified Chromium 30-compatible):
    //   - transform: translate3d(0,0,0)       (forces dedicated GPU layer;
    //                                          slightly preferred over translateZ
    //                                          by older Chromium compositors)
    //   - backface-visibility: hidden         (compositor hint)
    //   - pointer-events: none                (skips hit-testing on particles)
    //   - text-rendering: optimizeSpeed       (faster text rasterisation)
    //   - -webkit-font-smoothing: antialiased (lighter than subpixel AA)
    //   - -webkit-user-drag: none             (skips drag-ghost detection on imgs)
    //   - image-rendering: -webkit-optimize-contrast (sharper canvas scaling)
    //
    // Selective use of translate3d: each promoted layer costs GPU VRAM, and
    // Chromium 30's layer budget is smaller than modern Chromium, so only
    // elements that animate or redraw often are promoted.
    //
    // DISABLED on the Steam "modding" beta branch (GameManager.VERSION < 8).

    if (typeof GameManager === "undefined" || GameManager.VERSION < 8) return;

    function applyGPUBoost() {
        var style = document.createElement("style");
        style.type = "text/css";
        style.innerHTML =
            "/* 1. GPU COMPOSITING FOR HEAVY UI ELEMENTS */\n" +
            "/* NOTE: .windowBorder, .windowStyle and #gameUIContainer are intentionally */\n" +
            "/* excluded. Promoting any modal-container class creates a new stacking */\n" +
            "/* context that breaks the z-index:-1 trick used by .featureStaffAsignPanel */\n" +
            "/* and .featureSelectionPanel to tuck themselves behind the modal during */\n" +
            "/* game development (Staff/Features side panels) and new game setup. */\n" +
            "/* .platformButton was dropped 2026-09-02: every platform row (60-90 late */\n" +
            "/* game) became its own GPU layer, costly on Chromium 30's layer budget */\n" +
            "/* and useless for rows that neither animate nor repaint on their own. */\n" +
            "/* Same-boot A/B (autopilot layerprobe): the list differs by at most */\n" +
            "/* 2/255 (vanilla) and 3/255 (TAG) in one small region, below perception. */\n" +
            "/* .selectorButton stays: dropping it moved menu-button anti-aliasing by */\n" +
            "/* up to 14/255, and there are too few buttons for the layers to matter. */\n" +
            ".selectorButton, .consoleMainCard {\n" +
            "    transform: translate3d(0, 0, 0);\n" +
            "    -webkit-transform: translate3d(0, 0, 0);\n" +
            "    backface-visibility: hidden;\n" +
            "    -webkit-backface-visibility: hidden;\n" +
            "}\n\n" +
            "/* 2. (removed 2026-10-07) #canvasContainer / canvas#canvas used to get */\n" +
            "/* translate3d + backface-visibility here. Panels opened from the ESC */\n" +
            "/* menu (Settings) set popout-active, which scales #gameContainerWrapper */\n" +
            "/* to 0.9, and Chromium 30 then composited the 3D-promoted office */\n" +
            "/* canvases alternately above and below TAG's opaque ESC background, */\n" +
            "/* at the wrong scale: the whole screen flickered between the office and */\n" +
            "/* the menu background several times a second (seen at 2560x1440 with */\n" +
            "/* TAG; the DOM itself stayed unchanged). The canvases are GPU-accelerated */\n" +
            "/* 2D canvases already, so the promotion gained nothing. */\n\n" +
            "/* 3. LONG LIST SCROLLING */\n" +
            ".listContainer, .dashboardList, .gridContainer {\n" +
            "    transform: translate3d(0, 0, 0);\n" +
            "    -webkit-transform: translate3d(0, 0, 0);\n" +
            "}\n\n" +
            "/* 4. ANIMATED OVERLAYS — modal open/close and sliding notifications */\n" +
            ".gdDialog, .notification, #acRivalsWidget {\n" +
            "    transform: translate3d(0, 0, 0);\n" +
            "    -webkit-transform: translate3d(0, 0, 0);\n" +
            "    backface-visibility: hidden;\n" +
            "    -webkit-backface-visibility: hidden;\n" +
            "}\n\n" +
            "/* 5. PARTICLE / FLOATING TEXT OPTIMISATION */\n" +
            "/* Prevents hundreds of '+1 Tech' bubbles from saturating the CPU with */\n" +
            "/* hit-test calculations, and skips kerning/ligatures on short-lived text. */\n" +
            ".bubble, .floatingText, .particle, .floater {\n" +
            "    pointer-events: none !important;\n" +
            "    text-rendering: optimizeSpeed;\n" +
            "}\n\n" +
            "/* 6. SHARPER CANVAS SCALING */\n" +
            "canvas {\n" +
            "    image-rendering: -webkit-optimize-contrast;\n" +
            "}\n\n" +
            "/* 7. LIGHTER TEXT RENDERING — antialiased is cheaper than subpixel */\n" +
            "html, body {\n" +
            "    -webkit-font-smoothing: antialiased;\n" +
            "}\n\n" +
            "/* 8. SKIP DRAG-GHOST DETECTION ON IMAGES (always a no-op in GDT) */\n" +
            "img {\n" +
            "    -webkit-user-drag: none;\n" +
            "}\n";

        document.head.appendChild(style);
    }

    applyGPUBoost();

})();
