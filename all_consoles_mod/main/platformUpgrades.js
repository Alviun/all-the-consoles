// ******************************************************************************************
// FILE: platformUpgrades.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Stat upgrades tied to platform model switches. imageUriDates handles the
//   visual swap natively in vanilla; this file upgrades the STATS (techLevel,
//   genre/audience weightings) on the same date, for switches where the new
//   model is a real capability jump rather than a redesign.
//
// MECHANICS:
//   Platform objects are rebuilt from their definitions on every load
//   (PlatformsSerializer stores only {id} for non-customs), so upgrade state
//   must never live in the save. The applier derives everything from the
//   calendar instead: on load and every week, each entry whose date has
//   passed is re-applied. Idempotent by construction; any reset via
//   overrideVanilla or a reload heals on the next tick. Loading an earlier
//   save rebuilds the platform from base stats and the applier simply finds
//   the date not yet reached.
//
//   Dates go through General.getWeekFromDateString, the same scaling the
//   image switch uses, so stats and image flip on the same in-game week at
//   every game length.
//
// ADDING AN UPGRADE:
//   One entry in UPGRADES. `set` fields are assigned onto the live platform
//   object (arrays are copied, never shared). Use the same date string as
//   the platform's imageUriDates entry. Weightings must respect the 0.6
//   floor / 1.0 ceiling (CLAUDE.md fallgrop 16).
// ******************************************************************************************

(function () {

    var UPGRADES = [
        // PC eras (2026-10-12), on the dates vanilla switches the PC's
        // picture (imageDates "16/3/1": flat screen and tower, "23/4/5":
        // curved screen and RGB keyboard). Launch values (8/3/4, the
        // Windows 95 era, vanillaOverrides in code_after.js): Casual 0.7,
        // Young 0.7. Casual rises with downloadable casual games, The Sims 2
        // and WoW in the mid-2000s; Young with Minecraft and Roblox. Both
        // stop short of 1.0 so mobiles and Nintendo keep the lead for casual
        // and children's games. The PC's development cost has its own eras
        // (_pcCostEras in code_after.js, same dates), so these entries set
        // only weightings.
        {
            platformId: "PC",
            label: "PC (2005)",
            date: "16/3/1",
            set: {
                genreWeightings: [1, 1, 1, 1, 1, 0.8]
            }
        },
        {
            platformId: "PC",
            label: "PC (2013)",
            date: "23/4/5",
            set: {
                audienceWeightings: [0.8, 1, 1]
            }
        },

        // InnoTab -> InnoTab 2. Its bundled camera game and motion-sensor
        // game make Action a slightly better fit; its core audience and
        // overall technology class do not change.
        {
            platformId: "6bdee508-e6eb-4f2a-9182-487738545521",
            label: "InnoTab 2",
            date: "20/9/2",
            set: {
                genreWeightings: [0.8, 0.8, 0.6, 0.7, 0.6, 1]
            }
        },

        // MobiGo -> MobiGo 2. The new motion sensor and microphone are used
        // directly as game controls, improving Action without changing the
        // educational audience or the platform's technology class.
        {
            platformId: "455c2061-51e0-4a59-86f2-8aa2d4d5bf40",
            label: "MobiGo 2",
            date: "20/9/2",
            set: {
                genreWeightings: [0.8, 0.7, 0.6, 0.7, 0.7, 1]
            }
        },

        // Kids Pad -> LG Kids Pad 2. Gesture-controlled activities improve
        // Action, while its memory and tangram content improve Strategy.
        // Young and Casual are already at the 1.0 ceiling.
        {
            platformId: "89ee8dc7-d630-431a-ba02-ebb65d88dcb6",
            label: "LG Kids Pad 2",
            date: "23/12/2",
            set: {
                genreWeightings: [0.7, 0.7, 0.6, 0.9, 0.7, 1]
            }
        },

        // HTC Vive -> VIVE Pro 2, same date as the imageUriDates switch
        // (the htc_vive_pro_2.png art is the Pro 2: black front, navy
        // built-in headphones; 28/2/1 maps to early June 2021, when Pro 2
        // launched).
        // 5K panels at 120Hz put it in the same class as the later PSVR 2
        // and Quest 3 (both TL 7). SteamVR compatibility preserves the
        // original Vive's genre and audience fit, so only tech and pricing
        // change.
        {
            platformId: "c8e4f1a2-7b63-4d09-9e15-2a8c6d3f5b70",
            label: "HTC VIVE Pro 2",
            date: "28/2/1",
            set: {
                techLevel: 7,
                // TL7 dev cost, calibrated against the TL7 VR neighbours
                // (PSVR 2: 1.596 units, 18E4; Quest 3: 1.9 units, 20E4).
                // Vive at 1.191 units lands below both. The licence keeps
                // the launch model's price (applyPlatformLicences in
                // code_after.js prices every platform by its base tech).
                developmentCosts: 16E4
            }
        },

        // iPhone -> iPhone 6, same date as the imageUriDates switch (in the
        // grPhone vanilla override, code_after.js). The A8 plus the Metal
        // API is the moment mobile developers get console-class rendering
        // tools to target, lifting the platform from its 2007-era TL4 to
        // TL5. Weights wait for the X step; only tech and dev cost move.
        {
            platformId: "grPhone",
            label: "iPhone 6",
            date: "24/1/4",
            set: {
                techLevel: 5,
                developmentCosts: 178E3
            }
        },

        // iPhone 6 -> iPhone X, same date as the imageUriDates switch. The
        // design-era milestone: mobile gaming is fully mainstream for
        // adults by 2017 and Metal-era shooters lift Action, with the dev
        // cost to match. The A11 stays late-TL5 territory (well past
        // 360-class, nowhere near the PS4-class the mod's TL6 means); the
        // TL6 claim belongs to the 15 Pro below. Entry order matters:
        // later entries overwrite earlier ones once their dates pass.
        {
            platformId: "grPhone",
            label: "iPhone X",
            date: "25/8/3",
            set: {
                genreWeightings: [0.9, 0.7, 0.7, 0.7, 0.8, 1],
                audienceWeightings: [1, 1, 1],
                developmentCosts: 18E4
            }
        },

        // iPhone X -> iPhone 15 Pro, same date as the imageUriDates switch.
        // The A17 Pro brings hardware ray tracing and, decisively, native
        // AAA console ports (Resident Evil Village/4, Death Stranding,
        // AC Mirage) shipping on the platform: mobile literally running
        // current console-generation games is the airtight TL6 argument.
        // Final dev cost lands above the iPad override (18E4).
        {
            platformId: "grPhone",
            label: "iPhone 15 Pro",
            date: "29/4/1",
            set: {
                techLevel: 6,
                developmentCosts: 19E4
            }
        },

        // Android -> Android 7.0 (Vulkan), same date as the imageUriDates
        // switch (Google Pixel-era art). Vulkan shipping in Android 7.0 is the
        // platform's Metal moment: a console-class rendering API on every
        // flagship, two years behind iPhone's Metal step like the real
        // rollout. The base entry in code.js starts at TL4 (2008 HTC
        // Dream-class hardware, mirroring iPhone's base).
        {
            platformId: "8e2a91d4-7c63-4f15-a3b8-9e6d2f8b4051",
            label: "Android 7.0 (Vulkan)",
            date: "24/12/2",
            set: {
                techLevel: 5,
                developmentCosts: 165E3
            }
        },

        // Android 7.0 -> Galaxy S24 Ultra / Snapdragon 8 Gen 3 for Galaxy.
        // Hardware ray tracing plus Genshin-class titles support a TL6 step
        // alongside the contemporary iPhone 15 Pro tier. Action rises with
        // the mobile shooter mainstream. The dev cost lands on the
        // platform's previous static calibration, so the pre-chain balance
        // is restored at the top of the ladder. The medium-max dated unlock
        // in code_after.js opens Large games the same week.
        {
            platformId: "8e2a91d4-7c63-4f15-a3b8-9e6d2f8b4051",
            label: "Android (Galaxy S24 Ultra / Snapdragon 8 Gen 3)",
            date: "29/6/1",
            set: {
                techLevel: 6,
                genreWeightings: [0.9, 0.7, 0.7, 0.7, 0.8, 1],
                developmentCosts: 175E3
            }
        },

        // iPad -> iPad Pro (A9X), same date as the imageUriDates switch.
        // The first console-class GPU claim for the line and the start of
        // the Pro tier. TL4 -> TL5, mirroring the iPhone 6 step a year on.
        {
            platformId: "grPad",
            label: "iPad Pro (A9X)",
            date: "24/8/1",
            set: {
                techLevel: 5,
                developmentCosts: 185E3
            }
        },

        // iPad Pro -> iPad Pro (M1), same date as the imageUriDates switch.
        // Mac silicon in the tablet: a stronger TL6 argument than the
        // iPhone's A17 Pro. The Large-game unlock waits until 29/5/2 in
        // code_after.js, when the AAA console ports actually reach iPad.
        {
            platformId: "grPad",
            label: "iPad Pro (M1)",
            date: "28/1/4",
            set: {
                techLevel: 6,
                developmentCosts: 195E3
            }
        },

        // Surface -> Surface Pro 3, same date as the imageUriDates switch.
        // The x86 breakthrough: a full Windows PC in tablet form running
        // the desktop game catalogue, so Simulation and Strategy rise
        // toward a PC profile and the medium-max unlock in code_after.js
        // opens Large games at this step already (deliberate asymmetry
        // against the mobile platforms: Surface is a PC).
        {
            platformId: "mPad",
            label: "Surface Pro 3",
            date: "23/12/3",
            set: {
                techLevel: 5,
                genreWeightings: [0.8, 0.7, 0.7, 0.9, 0.9, 1],
                developmentCosts: 24E4
            }
        },

        // Surface Pro 3 -> Surface Pro 8 / Laptop Studio era, same date as
        // the imageUriDates switch. Discrete RTX graphics enter the
        // Surface line, current-generation class hardware. TL5 -> TL6.
        {
            platformId: "mPad",
            label: "Surface Pro 8",
            date: "28/4/1",
            set: {
                techLevel: 6,
                developmentCosts: 25E4
            }
        },

        // PC-8801 -> PC-8801mkIISR (January 1985). THE model of the series:
        // the V2 mode plus FM sound became the literal compatibility
        // standard printed on game boxes ("mkII SR or later"), and the
        // machine became Japan's 8-bit game development cradle (Ys,
        // Sorcerian, Thexder, Kojima's Snatcher). Adventure/RPG reach the
        // ceiling, Action rises with the FM-era arcade ports. Same 8-bit
        // graphics hardware, so TL stays 2. Same date as the imageUriDates
        // switch.
        {
            platformId: "e58285ff-e025-4c6e-9741-67fea0cf0a0e",
            label: "PC-8801mkIISR",
            date: "2/7/2",
            set: {
                genreWeightings: [0.7, 1, 1, 0.9, 0.9, 0.6]
            }
        },

        // FM-7 -> FM77AV (October 1985; the month is sourced, the 1st is the
        // calculator's convention). 320x200 in 4096 colours and YM2203 FM
        // sound, the FM-7 line's answer to the PC-8801mkIISR, and the
        // machine its later adventures and RPGs were written for. Adventure
        // and RPG reach the ceiling like the mkIISR entry above. Still the
        // same 8-bit CPUs, so TL stays 2. No free photo of an FM77AV exists,
        // so there is no image switch.
        {
            platformId: "a7eedbdb-1667-42fe-bcdd-b5acdbc14b72",
            label: "FM77AV",
            date: "2/10/2",
            set: {
                genreWeightings: [0.7, 1, 1, 0.9, 0.9, 0.7]
            }
        },

        // PC-9801 -> PC-9821 (November 1992), same date as the
        // imageUriDates switch. The 9821 generation brings 256-colour
        // multimedia and becomes the home of the doujin shooting scene
        // (Touhou was written for it), lifting Action. Still 2D-era
        // hardware, so TL stays 3.
        {
            platformId: "5c80e1ab-5412-4c28-9177-3e0c7a52f9a1",
            label: "PC-9821",
            date: "6/7/3",
            set: {
                genreWeightings: [0.8, 1, 1, 0.9, 0.9, 0.7]
            }
        },

        // MSX -> MSX2, same date as the imageUriDates switch (first MSX2
        // machines, September 1985; the switch art is the Panasonic FS-A1,
        // the era-defining budget gaming MSX2). The V9938 video generation
        // made the platform home to mature story-driven adventures (Metal
        // Gear, Snatcher, SD Snatcher), lifting Mature to the ceiling. The
        // base TL3 already prices in the family's full span, so tech and
        // costs stay.
        {
            platformId: "c8e2b9d1-5f4c-8a3d-e7b6-f1c9d2a4e8f5",
            label: "MSX2",
            date: "2/10/1",
            set: {
                audienceWeightings: [0.9, 1, 1]
            }
        },

        // Atari ST -> Atari STE, same date as the imageUriDates switch.
        // The STE makes the Blitter standard, extends the palette from 512
        // to 4096 colours, adds DMA stereo sound and enhanced controller
        // ports: exactly the smooth-scrolling action toolkit the original
        // ST lacked against the Amiga. Still 16-bit class hardware, so TL
        // stays 3 and only Action improves.
        {
            platformId: "c5cefdd1-fe98-4114-8e28-82029e6daa33",
            label: "Atari STE",
            date: "4/2/4",
            set: {
                genreWeightings: [0.9, 0.9, 0.9, 1, 1, 0.8]
            }
        },

        // Thumby -> Thumby Color. The RP2350, 16 MB storage, 128x128
        // 16-bit colour screen, extra controls and vibration move it from
        // the simplest fixed-sprite tier to TL2. Action and Adventure gain
        // 0.1, while the original platform's strong Strategy fit remains.
        {
            platformId: "86ae97a0-58aa-4ad4-b24e-7da4766a2772",
            label: "Thumby Color",
            date: "29/11/3",
            set: {
                techLevel: 2,
                genreWeightings: [1, 0.8, 0.7, 0.7, 0.9, 1],
                // TL1 -> TL2 uses the tech cost multiplier (1.0 -> 1.2).
                developmentCosts: 18E3
            }
        },

        // Java ME Phones -> the Nokia 6230i generation (Series 40 2nd
        // Edition: 208x208 colour screen, MIDP 2.0, Bluetooth, the Mobile
        // 3D Graphics API). TL1 -> TL2 on the same date as the first
        // imageUriDates switch in code.js. Weights stay; only tech and the
        // dev cost move. rebalanceModCosts prices the platform from its
        // 2.0 units at every load: the dev cost is 44E3 plus the tech base,
        // so the entry restates the TL2 figure the formula would give. The
        // licence keeps the launch model's price.
        {
            platformId: "d537b560-a342-4e5d-9de3-b0b360b19462",
            label: "Nokia 6230i generation",
            date: "14/10/2",
            set: {
                techLevel: 2,
                developmentCosts: 49E3
            }
        },

        // Java ME Phones -> the Nokia 6300 generation (Series 40 3rd
        // Edition: QVGA 240x320 screen, larger heap and JAR limits, the
        // years of full 3D titles from Gameloft and EA Mobile). Released
        // Jan 2007; the sources give no day, so the 1st is used. TL2 -> TL3
        // on the second image switch; dev cost = 44E3 + the TL3 tech base.
        {
            platformId: "d537b560-a342-4e5d-9de3-b0b360b19462",
            label: "Nokia 6300 generation",
            date: "17/6/3",
            set: {
                techLevel: 3,
                developmentCosts: 56E3
            }
        },

        // Apple II -> Apple IIe, same date as the imageUriDates switch
        // (Jan 1983). The Rev B board added Double Hi-Res: 560x192 in 16
        // colours, a mode the II Plus cannot produce at all, and 64K became
        // standard with 128K available through the Extended 80-Column Card.
        // Shipped software required it rather than merely benefiting:
        // Airheart and California Games are 128K double hi-res titles, and
        // Dazzle Draw was written for the mode. A real graphics generation,
        // so TL2 -> TL3. Action and Casual gain from the colour modes while
        // the machine's text-adventure and productivity heritage keeps
        // Adventure and RPG at the ceiling. rebalanceModCosts prices the
        // platform from its 0.189 units at every load: the dev cost is
        // units x 22000 plus the tech base, so the entry restates the TL3
        // figure the formula would give.
        {
            platformId: "6a9f4c3b-5d1e-ae72-bc2f-a9b1c8f4e2f6",
            label: "Apple IIe",
            date: "1/9/3",
            set: {
                techLevel: 3,
                genreWeightings: [0.9, 1, 1, 0.9, 1, 0.8],
                developmentCosts: 16E3
            }
        },

        // ZX Spectrum -> ZX Spectrum 128K, same date as the imageUriDates
        // switch (the 128K "toastrack", 1986). Deliberately NO techLevel
        // change: resolution, colour and the attribute clash are identical
        // to the 48K, and the only display addition is a shadow screen
        // buffer. What did change is memory and audio: 128K through bank
        // switching and the AY-3-8912 replacing the beeper. Software used
        // both heavily (Where Time Stood Still shipped 128K-only, and late
        // 80s releases carried 128K builds with AY music and without the
        // multi-load pauses), so the gain is scope and sound rather than
        // pixels. Larger games and real music lift Adventure and RPG, and
        // Casual follows the AY era. Same shape as the MSX2 entry above.
        {
            platformId: "f3c8e4d2-b1a9-45e7-9d6c-c7f8a3b5de2a",
            label: "ZX Spectrum 128K",
            date: "2/10/2",
            set: {
                genreWeightings: [1, 1, 0.8, 0.8, 0.9, 1]
            }
        },

        // TRS-80 Color Computer -> Color Computer 3, same date as the
        // imageUriDates switch (1986). The SAM was replaced by the GIME:
        // modes up to 640x192 with far more colours than the CoCo 1/2, plus
        // 128K or 512K (up from 64K), a memory management unit and a
        // software-selectable double clock speed. Games shipped that state
        // "Requires the Color Computer 3": Flight Simulator II, King's
        // Quest III, RoboCop and Shanghai. TL2 -> TL3 with the graphics
        // generation. The colour modes lift Action and Casual while the
        // line's Adventure strength stays at the ceiling. Dev cost is the
        // TL3 figure rebalanceModCosts computes from 0.119 units.
        {
            platformId: "c9a1e2f4-7d83-4e51-b6a9-8f40c3d5e712",
            label: "Color Computer 3",
            date: "3/1/3",
            set: {
                techLevel: 3,
                genreWeightings: [0.9, 1, 0.9, 0.9, 0.9, 0.9],
                developmentCosts: 14500
            }
        },

        // 3DS -> New Nintendo 3DS XL, same date as the imageUriDates switch
        // (the new_3ds_xl art; 24/2/2 maps to the October 2014 Japanese
        // launch). A quad-core 804 MHz ARM11 replaced the dual-core part
        // and RAM doubled to 256 MB, with 10 MB VRAM and the C-Stick and
        // ZL/ZR added. The gating is the hardest on the platform list:
        // Xenoblade Chronicles 3D, Fire Emblem Warriors, Minecraft: New
        // Nintendo 3DS Edition and Runbow Pocket run ONLY on the New
        // models. TL4 -> TL5. The audience mix is unchanged. Dev cost is
        // the TL5 figure the formula gives for 4.322 units. The genre
        // weightings stay the base model's (Strategy 0.9 since 2026-10-16):
        // the lift to [1, 1, 1, 0.9, 0.9, 1] summed to 5.8, level with PC as
        // the best genre ratings on the market, and no mod platform may have
        // the best genre ratings of all (they would pull every game to it).
        {
            platformId: "c9a04f6f-9c0c-4e44-9eac-c7c91200999a",
            label: "New Nintendo 3DS XL",
            date: "24/2/2",
            set: {
                techLevel: 5,
                developmentCosts: 135E3
            }
        }
    ];

    // Base values captured BEFORE any upgrade is applied, keyed by platform
    // id. Platform objects live in a shared registry that is never rebuilt
    // between games, so upgrades applied in a late save stayed on the object
    // when an early save was loaded afterwards: a year-3 game could see a
    // platform's year-25 tech level, genre weights, licence price and
    // development cost. The applier only ever wrote values, never restored
    // them, so the state leaked backwards. Snapshots hold only the keys the
    // upgrades actually touch, and arrays are copied so the snapshot can
    // never share an instance with the live platform.
    var _baseline = null;

    // Look a platform up across the WHOLE roster, not just the filtered
    // Platforms.allPlatforms: a Platform Set run narrows that array, and a
    // platform outside the active set must still be restored to base so it
    // is correct if a later save uses a wider set.
    function _roster() {
        var snap = (window.ACM && window.ACM._allPlatformsSnapshot) || null;
        if (snap && snap.length) return snap;
        return (typeof Platforms !== "undefined" && Platforms.allPlatforms) ? Platforms.allPlatforms : [];
    }

    function _findPlatform(id) {
        var list = _roster();
        for (var i = 0; i < list.length; i++) {
            if (list[i] && list[i].id === id) return list[i];
        }
        return null;
    }

    function _captureBaseline() {
        if (_baseline) return;
        _baseline = {};
        for (var i = 0; i < UPGRADES.length; i++) {
            var up = UPGRADES[i];
            var target = _findPlatform(up.platformId);
            if (!target) continue;
            if (!_baseline[up.platformId]) _baseline[up.platformId] = {};
            var store = _baseline[up.platformId];
            for (var key in up.set) {
                if (!up.set.hasOwnProperty(key)) continue;
                // First upgrade to mention a key owns the base value: later
                // upgrades for the same platform describe LATER states.
                if (store.hasOwnProperty(key)) continue;
                var v = target[key];
                store[key] = Array.isArray(v) ? v.slice() : v;
            }
        }
    }

    function _restoreBaseline() {
        if (!_baseline) return;
        for (var id in _baseline) {
            if (!_baseline.hasOwnProperty(id)) continue;
            var target = _findPlatform(id);
            if (!target) continue;
            var store = _baseline[id];
            for (var key in store) {
                if (!store.hasOwnProperty(key)) continue;
                target[key] = Array.isArray(store[key]) ? store[key].slice() : store[key];
            }
        }
    }

    // Weekly early-out state. The rewind-and-replay below only produces a
    // different result on the (at most) UPGRADES.length weeks where a new
    // entry comes due, on a roster rebuild (new platform objects, which drop
    // the stamp) or on a game-length change (scaled due weeks move). Every
    // other week the pass is skipped when the due count, the roster identity
    // and every stamped target are unchanged; any mismatch runs the full
    // pass, so a stale stamp can never survive.
    var _lastDueCount = -1;
    var _lastRoster = null;
    var _lastRosterLen = -1;
    var _lastModifier = null;
    var _lastTargets = [];
    var _STAMP = "_acUpgradeApplied";

    // force === true skips the early-out. The stamps only prove the pass
    // ran, not that the values survived: overrideVanilla and
    // rebalanceModCosts rewrite base fields on every load and call the
    // exported reapply below, and the save handlers force as well (audit
    // 2026-09-07: an iPhone reload kept 0.8/0.9 instead of the upgraded
    // 0.9/1.0, Thumby Color fell back to base prices).
    function _applyUpgrades(force) {
        try {
            if (typeof Platforms === "undefined" || !Platforms.allPlatforms) return;
            if (typeof GameManager === "undefined" || !GameManager.company) return;
            var week = GameManager.company.currentWeek;
            if (typeof week !== "number") return;

            var roster = _roster();
            var modifier = (GameManager.flags && GameManager.flags.gameLengthModifier) || 1;
            var dueCount = 0;
            var i;
            for (i = 0; i < UPGRADES.length; i++) {
                if (week >= General.getWeekFromDateString(UPGRADES[i].date)) dueCount++;
            }
            if (force !== true && dueCount === _lastDueCount && roster === _lastRoster &&
                    roster.length === _lastRosterLen && modifier === _lastModifier) {
                var intact = true;
                for (i = 0; i < _lastTargets.length; i++) {
                    if (!_lastTargets[i] || !_lastTargets[i][_STAMP]) { intact = false; break; }
                }
                if (intact) return;
            }

            _captureBaseline();
            // Rewind to launch values, then replay only what the target
            // save's calendar has actually reached. Upgrade dates and stat
            // values are untouched; only which of them are live changes.
            _restoreBaseline();

            var applied = [];
            for (i = 0; i < UPGRADES.length; i++) {
                var up = UPGRADES[i];
                if (week < General.getWeekFromDateString(up.date)) continue;
                var target = _findPlatform(up.platformId);
                if (!target) continue;
                for (var key in up.set) {
                    if (!up.set.hasOwnProperty(key)) continue;
                    // Copy arrays so the live platform never shares the
                    // definition's instance.
                    target[key] = Array.isArray(up.set[key]) ? up.set[key].slice() : up.set[key];
                }
                target[_STAMP] = true;
                if (applied.indexOf(target) === -1) applied.push(target);
            }
            _lastDueCount = dueCount;
            _lastRoster = roster;
            _lastRosterLen = roster.length;
            _lastModifier = modifier;
            _lastTargets = applied;
        } catch (e) {}
    }

    // Historical tech level for a platform at an arbitrary week. Consumers
    // (remakes.js) need the value that was live when an old game shipped,
    // which the live object no longer holds once an upgrade has been
    // applied. Walks the same UPGRADES timeline: base value, then every
    // techLevel-carrying upgrade dated at or before the week.
    window.ACM = window.ACM || {};
    window.ACM.getPlatformTechLevelAt = function (platform, week) {
        try {
            if (!platform) return undefined;
            if (typeof week !== "number") return platform.techLevel;
            // A console from the Mod Maker brings its own newer model.
            if (platform.acModel) return week >= General.getWeekFromDateString(platform.acModel.date) ? platform.acModel.techLevel : platform.acModel.was;
            _captureBaseline();
            var base = _baseline && _baseline[platform.id];
            var tech = (base && base.hasOwnProperty("techLevel")) ? base.techLevel : platform.techLevel;
            for (var i = 0; i < UPGRADES.length; i++) {
                var up = UPGRADES[i];
                if (up.platformId !== platform.id) continue;
                if (!up.set || typeof up.set.techLevel !== "number") continue;
                if (week < General.getWeekFromDateString(up.date)) continue;
                tech = up.set.techLevel;
            }
            return tech;
        } catch (e) {
            return platform ? platform.techLevel : undefined;
        }
    };

    // Launch-model tech level, for the licence formula in code_after.js.
    // Never triggers the baseline capture: before mod.allLoaded some
    // platforms may not be registered yet, and an early capture would miss
    // them for good. Until the capture no company exists, so no upgrade has
    // been applied and the live value is the base.
    window.ACM.getPlatformBaseTechLevel = function (platform) {
        if (!platform) return undefined;
        if (platform.acModel) return platform.acModel.was;
        var base = _baseline && _baseline[platform.id];
        return (base && base.hasOwnProperty("techLevel")) ? base.techLevel : platform.techLevel;
    };

    // The platform's most recent upgrade if it came due within the last
    // `weeks` weeks of `week`, with the tech level and development cost
    // before and after it (null where the entry left them alone) and
    // whether it changed genre or audience fit. Walks UPGRADES in array
    // order from the launch values, as the applier does.
    window.ACM.getRecentPlatformUpgrade = function (platform, week, weeks) {
        try {
            if (!platform || typeof week !== "number") return null;
            _captureBaseline();
            var base = (_baseline && _baseline[platform.id]) || {};
            var tech = base.hasOwnProperty("techLevel") ? base.techLevel : platform.techLevel;
            var cost = base.hasOwnProperty("developmentCosts") ? base.developmentCosts : platform.developmentCosts;
            var last = null;
            for (var i = 0; i < UPGRADES.length; i++) {
                var up = UPGRADES[i];
                if (up.platformId !== platform.id || !up.set) continue;
                var due = General.getWeekFromDateString(up.date);
                if (week < due) continue;
                var s = up.set;
                var r = { label: up.label, week: due, techFrom: null, techTo: null, costFrom: null, costTo: null,
                          fit: s.hasOwnProperty("genreWeightings") || s.hasOwnProperty("audienceWeightings") };
                if (typeof s.techLevel === "number" && s.techLevel !== tech) { r.techFrom = tech; r.techTo = s.techLevel; }
                if (typeof s.developmentCosts === "number" && s.developmentCosts !== cost) { r.costFrom = cost; r.costTo = s.developmentCosts; }
                if (typeof s.techLevel === "number") tech = s.techLevel;
                if (typeof s.developmentCosts === "number") cost = s.developmentCosts;
                // The PC's cost follows its own eras in code_after.js.
                if (platform.id === "PC" && typeof window.ACM.getPcDevCostAt === "function") {
                    var pFrom = window.ACM.getPcDevCostAt(due - 1), pTo = window.ACM.getPcDevCostAt(due);
                    if (pFrom !== pTo) { r.costFrom = pFrom; r.costTo = pTo; }
                }
                last = r;
            }
            if (!last || week - last.week >= (weeks || 48)) return null;
            return last;
        } catch (e) {
            return null;
        }
    };

    // ── "New model" tag in the platform picker ─────────────────────────
    // A model switch that changes the stats is invisible apart from the
    // new picture, so for one displayed year after it the picker marks the
    // platform's picture with a tag; the tooltip names the model and says
    // what moved. Tech level and development cost are named; genre and
    // audience fit only as "changed", since vanilla keeps those weights
    // hidden until the player learns them. The tag sits on the picture, so
    // the rows' text (partner line, seller badge, gate hint) keeps its room.
    var TAG_WEEKS = 48;
    var TAG_CSS =
        ".acModelTag { position: absolute; z-index: 2; padding: 2px 7px; font-size: 10pt; font-weight: bold;" +
        "  line-height: 16px; white-space: nowrap; color: black; border: 1px solid #b7b7b7; background: linear-gradient(#FAA51A, #F47A20);" +
        "  box-shadow: 0 1px 2px rgba(0,0,0,.35); cursor: help; }\n" +
        ".platformButton > .acModelTag { top: 8px; left: 18px; }\n" +
        "body.ac-dark-mode .acModelTag { background: linear-gradient(#d45800, #a04200); border-color: #8a3800; color: #fff5e0; }\n" +
        "body.acTagMod .tm-platform-item-left { position: relative; }\n" +
        "body.acTagMod .acModelTag { top: 4px; left: 4px; font-size: 9pt; border: 0; border-radius: 3px; color: #fff; background: linear-gradient(#6dcff6, #00aeef); }\n" +
        "body.acTagMod.dark-mode .acModelTag { background: linear-gradient(#2a8fb8, #0b6f99); color: #e6f6fd; }\n";

    function _injectTagCss() {
        if (document.getElementById("acModelTagCss")) return;
        var st = document.createElement("style");
        st.id = "acModelTagCss";
        st.appendChild(document.createTextNode(TAG_CSS));
        (document.head || document.documentElement).appendChild(st);
    }

    function _tagTooltip(up) {
        var d = GameManager.company.getDate(up.week);
        // Model labels are names; the two Java ME labels end in an English word.
        var gen = /^(.+) generation$/.exec(up.label);
        var model = gen ? "{0} generation".localize().format(gen[1]) : up.label;
        var lines = ["{0}, since {1}".localize().format(model,
            "Y{0} M{1} W{2}".localize("date display").format(d.year, d.month, d.week))];
        if (up.techTo !== null && up.techTo > up.techFrom) lines.push("More powerful hardware".localize());
        if (up.fit) lines.push("Genre and audience fit have changed".localize());
        if (up.costTo !== null) {
            lines.push("Development cost {0} -> {1}".localize().format(
                UI.getShortNumberString(up.costFrom), UI.getShortNumberString(up.costTo)));
        }
        return lines.join("\n");
    }

    function _decoratePicker() {
        var co = GameManager.company;
        if (!co) return;
        _injectTagCss();
        var week = co.currentWeek;
        var all = (co.availablePlatforms || []).concat(co.licencedPlatforms || []);
        $(".simplemodal-data .platformButton").each(function () {
            var $row = $(this);
            $row.find(".acModelTag").remove();
            var title = $row.find(".platformTitle").first().contents().filter(function () { return this.nodeType === 3; }).text().trim();
            var p = null;
            for (var i = 0; i < all.length; i++) if (all[i] && all[i].name === title) { p = all[i]; break; }
            var up = p ? window.ACM.getRecentPlatformUpgrade(p, week, TAG_WEEKS) : null;
            if (!up) return;
            // Vanilla: the picture is a direct child of the (relative) row.
            // TAG: the picture sits in its own .tm-platform-item-left box.
            var $img = $row.find(".tm-platform-img, .platformButtonImage").first();
            if (!$img.length) return;
            $('<span class="acModelTag"></span>').text("New model".localize()).attr("title", _tagTooltip(up)).insertAfter($img);
        });
    }
    window.ACM.decorateModelTags = _decoratePicker;

    // Capture the roster's launch state once every mod has registered its
    // platforms, before any save can apply upgrades to it. The picker
    // wrapper goes on at the same point, outside TAG's row rebuild.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try { _captureBaseline(); } catch (e) {}
        try {
            if (typeof UI !== "undefined" && typeof UI.pickPlatformClick === "function" && !UI.pickPlatformClick._acModelTag) {
                var orig = UI.pickPlatformClick;
                var w = function () {
                    var r = orig.apply(this, arguments);
                    try { _decoratePicker(); } catch (e) {}
                    return r;
                };
                w._acModelTag = true;
                UI.pickPlatformClick = w;
            }
        } catch (e) {}
    });
    // Learned hints that no longer match. Vanilla stores the learned weight
    // itself per platform, genre and audience (Knowledge.set...Knowledge
    // copies b.genreWeightings[i] into company.knowledge.platformKnowledge,
    // and into the player's knowledge that later games can start with), and
    // the picker shows that stored number. Once a model switch, a PC era or
    // a mod update changes a weight, the stored number is stale; it goes
    // back to unknown ("Action?") until the player learns it again. Only the
    // changed slots are reset; the others stay known. Runs on load and every
    // week, so hints carried into a new game are checked too.
    // Topics: vanilla stores the learned audience weight the same way
    // (Knowledge.setTopicAudienceWeightingKnowledge copies the value into
    // knowledge.topicKnowledge), so a topic whose audience weights changed
    // in a mod update is checked here too. Topic x genre hints need nothing:
    // combos store only the ids and the hint text is computed from the live
    // weights (Knowledge.getComboHintText).
    function _forgetStaleKnowledge(company) {
        try {
            var kn = company && company.knowledge;
            if (!kn) return 0;
            var reset = 0, i, k;
            var check = function (known, live) {
                if (!known || !live) return;
                for (var j = 0; j < known.length; j++) {
                    if (known[j] && typeof live[j] === "number" && known[j] !== live[j]) { known[j] = 0; reset++; }
                }
            };
            var list = kn.platformKnowledge;
            if (list && list.length) {
                var byId = {}, roster = _roster();
                for (i = 0; i < roster.length; i++) if (roster[i] && roster[i].id) byId[roster[i].id] = roster[i];
                var own = (company.licencedPlatforms || []).concat(company.availablePlatforms || []);
                for (i = 0; i < own.length; i++) if (own[i] && own[i].id && !byId[own[i].id]) byId[own[i].id] = own[i];
                for (k = 0; k < list.length; k++) {
                    var e = list[k], p = e && byId[e.id];
                    if (!p) continue;
                    check(e.genreWeightings, p.genreWeightings);
                    check(e.audienceWeightings, p.audienceWeightings);
                }
            }
            var known = kn.topicKnowledge;
            if (known && known.length && typeof Topics !== "undefined" && Topics.topics) {
                var tById = {};
                for (i = 0; i < Topics.topics.length; i++) if (Topics.topics[i]) tById[Topics.topics[i].id] = Topics.topics[i];
                for (k = 0; k < known.length; k++) {
                    var te = known[k], t = te && tById[te.id];
                    if (t) check(te.audienceWeightings, t.audienceWeightings);
                }
            }
            return reset;
        } catch (err) {
            return 0;
        }
    }
    window.ACM.forgetStaleKnowledge = _forgetStaleKnowledge;

    function _reapply() {
        _lastDueCount = -1;
        _applyUpgrades(true);
        if (typeof GameManager !== "undefined") _forgetStaleKnowledge(GameManager.company);
    }
    // Called by overrideVanilla and rebalanceModCosts (code_after.js) after
    // they rewrite base values; a no-op without a company.
    window.ACM.reapplyPlatformUpgrades = _reapply;
    GDT.on(GDT.eventKeys.saves.newGame, _reapply);
    GDT.on(GDT.eventKeys.saves.loaded, _reapply);
    GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
        _applyUpgrades(false);
        _forgetStaleKnowledge(GameManager.company);
    });
})();
