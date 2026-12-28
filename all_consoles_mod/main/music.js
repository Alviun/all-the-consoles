// ******************************************************************************************
// FILE: music.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Three extra background tracks by Alexander Lisenkov (melodyloops.com,
//   licensed by the mod author) in vanilla's background music rotation.
//
// Vanilla (codeNw.js Sound.init) keeps four pools: Sound._backgroundMusic
// plays from the garage, and _backgroundMusic2/3/4 join at office 2/3/4.
// Sound.changeBackgroundMusic concatenates the pools up to
// company.currentLevel and picks one at random that is not the track playing
// now, at volume 0.15. One track joins each of pools 2-4, so every move
// unlocks two tracks instead of one.
//
// A track joins its pool only after SoundJS reports it loaded
// ("loadComplete"). A sound that never loads ends in playFailed, and
// vanilla's next-track chain only listens to onComplete and
// onPlayInterrupted, so a missing file picked from the pool would stop the
// music for the rest of the session.
//
// Setting "Extra Music Tracks" (ESC > Settings, settings['extra-music'],
// default on): off takes the three tracks out of the pools, and one that is
// playing at that moment is replaced at once by vanilla's own picker.

(function () {
    "use strict";

    var TRACKS = [
        { id: "acm-doing-business", file: "doing_business.ogg", pool: "_backgroundMusic2" },
        { id: "acm-motivate-yourself", file: "motivate_yourself.ogg", pool: "_backgroundMusic3" },
        { id: "acm-everything-is-okay", file: "everything_is_okay.ogg", pool: "_backgroundMusic4" }
    ];
    var _loaded = {};
    var _registered = false;

    // Any settings failure counts as on, like the other audio settings.
    function enabled() {
        try {
            var s = GDT.getDataStore("allconsoles2026");
            return !(s && s.settings && s.settings["extra-music"] === false);
        } catch (e) {
            return true;
        }
    }

    function syncPools() {
        if (typeof Sound === "undefined") return;
        var on = enabled(), playingOurs = false;
        for (var i = 0; i < TRACKS.length; i++) {
            var t = TRACKS[i], pool = Sound[t.pool];
            if (!pool) continue;
            var at = pool.indexOf(t.id);
            if (on && _loaded[t.id] && at === -1) pool.push(t.id);
            else if (!on && at !== -1) pool.splice(at, 1);
            if (Sound._currentBackgroundMusic === t.id) playingOurs = true;
        }
        if (!on && playingOurs && Sound._backgroundMusicIsPlaying && typeof Sound.changeBackgroundMusic === "function") {
            try { Sound.changeBackgroundMusic(true); } catch (e) {}
        }
    }

    function onLoadComplete(e) {
        if (!e) return;
        for (var i = 0; i < TRACKS.length; i++) {
            if (e.id === TRACKS[i].id) {
                _loaded[e.id] = true;
                syncPools();
            }
        }
    }

    // Returns true once registration has happened (or can never happen).
    function register() {
        if (_registered) return true;
        if (typeof SOUND_DISABLED !== "undefined" && SOUND_DISABLED) return true;
        if (typeof createjs === "undefined" || !createjs.Sound || typeof createjs.Sound.registerSound !== "function") return false;
        // The pools are created in Sound.init; registering earlier would push
        // into arrays that Sound.init then replaces.
        if (typeof Sound === "undefined" || !Sound._backgroundMusic2 || !Sound._backgroundMusic3 || !Sound._backgroundMusic4) return false;
        _registered = true;
        try {
            createjs.Sound.addEventListener("loadComplete", onLoadComplete);
            for (var i = 0; i < TRACKS.length; i++) {
                // No data argument: the same channel default vanilla's own
                // tracks get from PreloadJS.
                createjs.Sound.registerSound(allconsoles2026_modPath + "/sounds/" + TRACKS[i].file, TRACKS[i].id);
            }
        } catch (e) {
            try { console.warn("[ACM music] register failed: " + e); } catch (e2) {}
        }
        return true;
    }

    var _tries = 0;
    function tryRegister() {
        if (register()) return;
        if (++_tries < 30) setTimeout(tryRegister, 1000);
    }

    tryRegister();
    GDT.on(GDT.eventKeys.mod.allLoaded, register);
    GDT.on(GDT.eventKeys.saves.loaded, syncPools);
    GDT.on(GDT.eventKeys.saves.newGame, syncPools);

    // Expose globally for darkMode.js (the setting's change handler).
    window.ACM = window.ACM || {};
    window.ACM.syncExtraMusic = syncPools;
})();
