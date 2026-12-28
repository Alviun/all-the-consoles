// ******************************************************************************************
// FILE: mainMenuBadge.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Puts an "All the Consoles is active" badge on the GDT main-menu screen, and makes
//   sure there is a working Greenheart Games Discord link there.
//
// SYSTEM OVERVIEW:
//   1. ACM badge:
//        - Vanilla: injected into #splashScreen, top-left corner, dark panel.
//        - TAG: injected into #mainMenu, centered just below TAG's GDT TAG MOD /
//          Discord row, lighter panel (the .acBadgeTag CSS variant).
//   2. Discord link — points at the Greenheart Games Discord.
//        - Vanilla: a "Discord" <a> is appended to GDT's #aboutBadge link row.
//          It has no href on purpose (a navigable <a> can double-open in NW.js);
//          the onclick opens the system browser.
//        - TAG: TAG's own Discord button (a.btn-tm-discord) points at TAG's
//          long-dead Discord; its href is rewritten to the Greenheart one. No
//          duplicate is added.
//   3. _ensure() runs on a short interval, started only after mod.allLoaded so
//      `typeof tagMod` is already reliable (no TAG-vs-vanilla race). The splash
//      can be shown, hidden and rebuilt, so presence is re-checked continuously;
//      the work is idempotent.
//
// Bump MOD_VERSION on a version change (same as the file headers).
// ******************************************************************************************

(function () {

    // CSS is loaded the same way marketShare.js / helpGuide.js load theirs.
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/mainMenuBadge.css";
        document.head.appendChild(link);
    })();

    var MOD_VERSION = "8.0.0";  // bump on a version change
    // The version of the copy that is running, for the statistics and the
    // multiplayer version check (multiplayer.js modVersion). validate.ps1
    // checks that it matches package.json.
    window.ACM = window.ACM || {};
    ACM.MOD_VERSION = MOD_VERSION;
    var GHG_DISCORD_URL = "https://discord.gg/greenheartgames";
    var LOGO_URL = allconsoles2026_modPath + "/images/icons/disc.png";

    function _openExternal(url) {
        try { require("nw.gui").Shell.openExternal(url); } catch (e) {}
    }

    // Builds the ACM badge: logo image + mod name + version. With TAG it gets the
    // .acBadgeTag class, which repositions and restyles it via mainMenuBadge.css.
    function _buildBadge(tagActive) {
        var badge = document.createElement("div");
        badge.id = "acMainMenuBadge";
        if (tagActive) badge.className = "acBadgeTag";

        var logo = document.createElement("img");
        logo.className = "acBadgeLogo";
        logo.src = LOGO_URL;
        // If the logo cannot load, drop it so the badge degrades to text only.
        logo.onerror = function () { logo.style.display = "none"; };
        badge.appendChild(logo);

        var textWrap = document.createElement("div");
        textWrap.className = "acBadgeText";

        var title = document.createElement("div");
        title.className = "acBadgeTitle";
        title.textContent = "All the Consoles";
        textWrap.appendChild(title);

        var sub = document.createElement("div");
        sub.className = "acBadgeSub";
        sub.textContent = "Definitive Edition v" + MOD_VERSION;
        textWrap.appendChild(sub);

        badge.appendChild(textWrap);
        return badge;
    }

    // Vanilla only: appends a "Discord" link to GDT's #aboutBadge link row
    // (Forum / Support / Credits). The <a> has no href on purpose — in NW.js a
    // navigable <a> can open the link a second time on top of openExternal — so
    // it carries an onclick and is styled by mainMenuBadge.css.
    function _ensureAboutDiscordLink() {
        if (document.getElementById("acAboutDiscord")) return;
        var detail = document.querySelector("#aboutBadge .badgeDetail");
        if (!detail) return;
        var link = document.createElement("a");
        link.id = "acAboutDiscord";
        link.textContent = "Discord";
        link.title = "Greenheart Games Discord";
        link.onclick = function () { _openExternal(GHG_DISCORD_URL); return false; };
        detail.appendChild(link);
    }

    // Ensures the badge and a working Greenheart Discord link are present on the
    // current main-menu screen. Idempotent — safe to call repeatedly. Only ever
    // runs after mod.allLoaded, so `typeof tagMod` is already reliable here.
    function _ensure() {
        try {
            // TAG signals: the global, or the splash element TAG renames it to.
            var tagActive = (typeof tagMod !== "undefined") ||
                            !!document.getElementById("splashScreenTM");

            if (tagActive) {
                // The badge lives inside TAG's own menu, below the GDT TAG MOD /
                // Discord row, so it anchors to #mainMenu.
                var menu = document.getElementById("mainMenu");
                if (!menu) return;
                if (!document.getElementById("acMainMenuBadge")) {
                    menu.appendChild(_buildBadge(true));
                }
                // Redirect TAG's existing (dead) Discord button to Greenheart's.
                var tagDiscord = document.querySelector("a.btn-tm-discord");
                if (tagDiscord && tagDiscord.getAttribute("href") !== GHG_DISCORD_URL) {
                    tagDiscord.setAttribute("href", GHG_DISCORD_URL);
                }
                return;
            }

            // Vanilla: badge in the splash corner, Discord link in #aboutBadge.
            var splash = document.getElementById("splashScreen");
            if (!splash) return;
            if (!document.getElementById("acMainMenuBadge")) {
                splash.appendChild(_buildBadge(false));
            }
            _placeBelowBanner();
            _ensureAboutDiscordLink();
        } catch (e) {}
    }

    // Vanilla's "New From Greenheart Games" banner (#mainMenuBanner) also sits
    // in the top-left corner; while it shows, the badge moves below it.
    function _placeBelowBanner() {
        var badge = document.getElementById("acMainMenuBadge");
        if (!badge) return;
        var banner = document.getElementById("mainMenuBanner");
        var top = "";
        if (banner && banner.offsetWidth && banner.offsetHeight) {
            var r = banner.getBoundingClientRect();
            if (r.left < 300 && r.top < 200) top = Math.round(r.bottom + 10) + "px";
        }
        if (badge.style.top !== top) badge.style.top = top;
    }

    // GDT's #aboutBadge (Greenheart logo + Forum/Support/Credits links) is
    // shown on splash and inside the ESC main-menu dialog. Vanilla's onClose
    // for the ESC dialog calls UI.hideAboutBadge(), but rapid ESC-mashing or
    // a race between dialog close and the hide callback sometimes leaves the
    // badge stuck on-screen during gameplay. Guard: if the badge is visible
    // while neither splash nor the ESC menu is visible, hide it. Runs in the
    // same loop as _ensure so no extra interval overhead.
    function _hideAboutBadgeIfOrphaned() {
        try {
            var badge = document.getElementById("aboutBadge");
            if (!badge) return;
            // Only check if currently visible — checking offsetParent avoids
            // jQuery dependency here (it's null when display:none or detached).
            if (!badge.offsetParent && badge.style.display === "none") return;
            var splash = document.getElementById("splashScreen");
            var splashTM = document.getElementById("splashScreenTM");
            var menu = document.getElementById("mainMenu");
            var splashOnscreen = (splash && splash.offsetParent) || (splashTM && splashTM.offsetParent);
            var menuOnscreen = menu && menu.offsetParent;
            if (!splashOnscreen && !menuOnscreen) {
                badge.style.display = "none";
            }
        } catch (e) {}
    }

    // Wait for all mods to finish loading before starting — only then is
    // `tagMod` reliably defined (or reliably absent), so there is no race
    // between TAG and the vanilla path and no grace period is needed.
    // Then poll often so the badge appears promptly once the splash / menu
    // DOM exists, instead of lagging behind.
    // Adaptive cadence: 250 ms while no company exists (splash and main
    // menu, where the badge has to appear promptly), 2 s once a game runs,
    // where the loop only guards against an orphaned about-badge. Closing
    // the ESC menu runs that guard at once and again after vanilla's 400 ms
    // hideAboutBadge fade, so the orphan case is caught sooner than the old
    // fixed 250 ms poll did, not later. Nothing runs while the window is
    // hidden (Chromium 30 exposes the prefixed Page Visibility flag).
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        var tick = function () {
            var inPlay = false;
            try {
                if (!document.webkitHidden) {
                    _ensure();
                    _hideAboutBadgeIfOrphaned();
                }
                inPlay = !!(typeof GameManager !== "undefined" && GameManager.company);
            } catch (e) {}
            setTimeout(tick, inPlay ? 2000 : 250);
        };
        tick();
        try {
            $(document).on("dialogclose.acMainMenuBadge", "#mainMenu", function () {
                _hideAboutBadgeIfOrphaned();
                setTimeout(_hideAboutBadgeIfOrphaned, 500);
            });
        } catch (e) {}
    });

})();
