// ******************************************************************************************
// FILE: darkMode.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   Dark Mode + the mod's Settings tab (ESC -> Settings -> All The Consoles).
//
// Class scheme:
//   ac-dark-mode  — added to <body> when dark mode is ON (only without TAG).
//   ac-dark-bg    — independent background dimmer toggle.
//
// When TAG mod is present, dark mode controls are hidden in settings and
// ac-dark-mode is never applied. TAG handles its own dark mode.
//
// NOTE: dark-mode class application runs on mod.allLoaded (every mod,
// including TAG, has finished loading by then) and re-runs on
// saves.newGame / saves.loading.
// ─────────────────────────────────────────────────────────────────────────
(function () {

    // ── 1. Inject CSS ──────────────────────────────────────────────────────
    (function () {
        var link = document.createElement('link');
        link.rel  = 'stylesheet';
        link.type = 'text/css';
        link.href = allconsoles2026_modPath + '/main/darkMode.css';
        document.head.appendChild(link);
    })();

    // Helper: true only when TAG mod is fully loaded.
    function _hasTag() {
        return typeof tagMod !== 'undefined';
    }

    // ── 2. Settings tab — registered at mod.loaded ─────────────────────────
    // The tab is always registered here so GDT's UI is ready, but the
    // dark-mode section is hidden when TAG is detected (checked lazily at
    // interaction time and at game-load time).
    var _acTabRegistered = false;

    GDT.on(GDT.eventKeys.mod.loaded, function () {
        if (_acTabRegistered) return;
        _acTabRegistered = true;

        var store = GDT.getDataStore('allconsoles2026');
        if (!store.settings) store.settings = {};

        var $panel = $('<div class="acSettingsPanel"></div>');

        // ── Dark Mode section ──────────────────────────────────────────────
        // The heading stays outside the section: under TAG the section is
        // dimmed, and the other Display settings below it are not.
        $panel.append('<h2>' + "Display".localize() + '</h2>');
        var $dmSection = $('<div id="ac-setting-dm-section"></div>');
        $dmSection.append('<h3>' + "Dark Mode".localize() + '</h3>');
        // Shown only while TAG is active (_applyDarkMode).
        $dmSection.append('<p class="acTagOnlyNote" style="display:none;font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            'Not available while the TAG Mod is active (it provides its own dark mode).'.localize() + '</p>');

        var $dmSelect = $(
            '<select class="ac-setting-dark-mode">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $dmSelect.val(store.settings['dark-mode'] ? 'on' : 'off');
        $dmSelect.on('change', function () {
            if (_hasTag()) { $(this).val('off'); return; }
            var enabled = $(this).val() === 'on';
            store.settings['dark-mode'] = enabled;
            DataStore.saveSettings();
            $('body').toggleClass('ac-dark-mode', enabled);
            try {
                if (VisualsManager.gameStatusBar) {
                    VisualsManager.gameStatusBar.redraw();
                    VisualsManager.gameStatusBar.designPoints.drawMainShape();
                    VisualsManager.gameStatusBar.bugs.drawMainShape();
                    VisualsManager.gameStatusBar.technologyPoints.drawMainShape();
                }
                if (VisualsManager.researchPoints) {
                    VisualsManager.researchPoints.drawMainShape();
                }
            } catch (e) {}
        });
        $dmSection.append($dmSelect);
        $panel.append($dmSection);

        // ── Dark Background ────────────────────────────────────────────────
        $panel.append('<h3>' + "Dark Background".localize() + '</h3>');
        var $bgSelect = $(
            '<select class="ac-setting-dark-bg">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $bgSelect.val(store.settings['dark-bg'] ? 'on' : 'off');
        $bgSelect.on('change', function () {
            var enabled = $(this).val() === 'on';
            store.settings['dark-bg'] = enabled;
            DataStore.saveSettings();
            $('body').toggleClass('ac-dark-bg', enabled);
        });
        $panel.append($bgSelect);

        // ── UI Scale ───────────────────────────────────────────────────────
        // Auto scales the dialog layer from the resolution (1440p ~1.33x, 4K
        // capped at 1.6x; 1080p and below is a no-op). Off keeps vanilla
        // sizes. The percent choices force a fixed factor regardless of
        // resolution; uiScale.js clamps them against the viewport so a large
        // factor on a small screen cannot overflow. Takes effect on next
        // dialog open.
        $panel.append('<h3>' + "UI Scale".localize() + '</h3>');
        var $uiScaleSelect = $(
            '<select class="ac-setting-ui-scale">' +
            '<option value="auto">' + "Auto (by resolution)".localize() + '</option>' +
            '<option value="off">' + "Off".localize() + '</option>' +
            '<option value="1.1">110%</option>' +
            '<option value="1.2">120%</option>' +
            '<option value="1.3">130%</option>' +
            '<option value="1.45">145%</option>' +
            '<option value="1.6">160%</option>' +
            '</select>'
        );
        $uiScaleSelect.val(store.settings.acUiScale || "auto");
        if (!$uiScaleSelect.val()) $uiScaleSelect.val("auto");
        $uiScaleSelect.on('change', function () {
            store.settings.acUiScale = $(this).val();
            DataStore.saveSettings();
            // The sidebar re-checks the factor on this call instead of on a
            // 2 s poll (marketShare.js).
            try { if (window.ACM && typeof ACM.refreshSidebarScale === "function") ACM.refreshSidebarScale(); } catch (e) {}
        });
        // The Auto option carries the factor this screen resolves to, so
        // "does it do anything on my monitor" has an answer in the menu.
        // Same formula as uiScale.js: min(h/1080, w/1920) clamped [1, 1.6].
        // The panel is a static fragment with no open callback, so the label
        // refreshes whenever the select is about to open.
        var _refreshAutoLabel = function () {
            try {
                var f = Math.min(window.innerHeight / 1080, window.innerWidth / 1920);
                f = Math.max(1, Math.min(1.6, f));
                $uiScaleSelect.find('option[value="auto"]').text(
                    "Auto (by resolution)".localize() + " (" + Math.round(f * 100) + "%)");
            } catch (e) {}
        };
        _refreshAutoLabel();
        $uiScaleSelect.on('mousedown focus', _refreshAutoLabel);
        $panel.append($uiScaleSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Applies to dialogs the next time they open. Fixed sizes are reduced ' +
            'automatically if they would not fit your screen.').localize() + '</p>');

        // ── Keyboard (pauseButton.js) ──────────────────────────────────────
        // Each box is a select with one option that shows the bound key. A
        // click opens no list (mousedown is prevented and the box focused by
        // hand) but waits for the next key: Esc keeps the old key, Backspace
        // or Delete removes it, a key the other box uses swaps the two, and a
        // key that cannot be bound is ignored while the box keeps waiting.
        // Every key event is stopped at the box, so Esc does not close the
        // menu and the arrows do not scroll the office, and the box gives up
        // the focus once a key is set, so the next press reaches the game. A
        // select is used for its look: every control on this tab is one, and
        // each display mode already themes them.
        $panel.append('<br/><br/><h2>' + "Keyboard".localize() + '</h2>');
        var _keyBoxes = [];
        var _refreshKeyBoxes = function () {
            for (var i = 0; i < _keyBoxes.length; i++) _keyBoxes[i]();
        };
        window.ACM = window.ACM || {};
        ACM.refreshKeyBoxes = _refreshKeyBoxes;
        var _keyLangHooked = false;
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            if (_keyLangHooked) return;
            try {
                if (window.ACM && ACM.liveLanguage && ACM.liveLanguage.onChange) {
                    ACM.liveLanguage.onChange(_refreshKeyBoxes);
                    _keyLangHooked = true;
                }
            } catch (eL) {}
        });
        var _addKeyBox = function (name, label) {
            $panel.append('<h3>' + label.localize() + '</h3>');
            var $sel = $('<select class="ac-setting-key-' + name + '" style="min-width:12em;"><option value="k"></option></select>');
            var waiting = false;
            var keys = function () { return window.ACM && ACM.gameKeys ? ACM.gameKeys : null; };
            var show = function () {
                var k = keys();
                var t = waiting ? "Press a key...".localize() : (k ? k.name(k.get(name)) : "");
                var $o = $sel.find('option');
                if ($o.text() !== t) $o.text(t);
            };
            _keyBoxes.push(show);
            var start = function () { waiting = true; show(); };
            var stop = function () { waiting = false; show(); };
            $sel.on('mousedown', function (e) {
                e.preventDefault();
                if (waiting) { stop(); try { this.blur(); } catch (eB0) {} return; }
                try { this.focus(); } catch (eF) {}
                start();
            });
            $sel.on('keydown', function (e) {
                var code = e.keyCode || e.which;
                // Tab moves on as usual, and Esc outside a wait closes the
                // menu as it does anywhere else.
                if (code === 9) { if (waiting) stop(); return; }
                if (code === 27 && !waiting) return;
                e.preventDefault();
                e.stopPropagation();
                if (!waiting) {
                    if (code === 13 || code === 32) start();
                    return;
                }
                if (code === 27) { stop(); try { this.blur(); } catch (eB) {} return; }
                if (e.ctrlKey || e.altKey || e.metaKey) return;
                var k = keys();
                if (!k) return;
                if (code === 8 || code === 46) k.set(name, 0);
                else if (!k.usable(code)) return;
                else k.set(name, code);
                waiting = false;
                _refreshKeyBoxes();
                try { this.blur(); } catch (eB2) {}
            });
            $sel.on('keyup keypress', function (e) { e.preventDefault(); e.stopPropagation(); });
            $sel.on('blur', function () { if (waiting) stop(); });
            $sel.on('mouseenter focus', show);
            show();
            $panel.append($sel);
        };
        _addKeyBox('pause', "Pause Key");
        _addKeyBox('speed', "Speed Key");
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('The speed key switches between normal and double speed. Click a box and press a key: ' +
            'a letter, a digit, F1 to F12, Spacebar or Pause, but not N or F5, which the mod already uses. ' +
            'Backspace removes the key, and Esc keeps the old one.').localize() + '</p>');

        // ── Platform News digest ───────────────────────────────────────────
        $panel.append('<br/><br/><h2>' + "Notifications".localize() + '</h2>');
        $panel.append('<h3>' + "Platform News".localize() + '</h3>');
        if (store.settings['platform-digest'] === undefined) {
            store.settings['platform-digest'] = true;
        }
        var $pdSelect = $(
            '<select class="ac-setting-platform-digest">' +
            '<option value="on">' + "One popup per week".localize() + '</option>' +
            '<option value="off">' + "One popup per platform".localize() + '</option>' +
            '</select>'
        );
        $pdSelect.val(store.settings['platform-digest'] !== false ? 'on' : 'off');
        $pdSelect.on('change', function () {
            store.settings['platform-digest'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($pdSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Folds a week with several platform launches or retirements into one ' +
            'popup with an entry per platform. Weeks with a single notice look as before.').localize() + '</p>');

        // ── Rival Studios (master switch) ──────────────────────────────────
        // Per save, not a global setting: the value lives in the loaded
        // company's flags (rivals.js owns it) and is picked for a new run
        // under Game Options. This panel is a static fragment built once, so
        // the select re-reads the save when it is about to open, after every
        // load, and whenever rivals.js changes the flag. Without a company
        // (main menu before any game) there is nothing to switch.
        $panel.append('<br/><br/><h2>' + "Rivals".localize() + '</h2>');
        $panel.append('<h3>' + "Rival Studios".localize() + '</h3>');
        var $rsSelect = $(
            '<select class="ac-setting-rivals-enabled">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        // In a multiplayer game the room's creator picked Rival Studios when
        // the room was made (mpNewGame.js), so it is locked here for every
        // studio in the room; a mid-game switch would part the room's games.
        var _syncRivalsSelect = function () {
            try {
                var co = typeof GameManager !== 'undefined' ? GameManager.company : null;
                var inRoom = !!(co && co.flags && co.flags.acMp);
                var on = !(window.ACM && typeof ACM.rivalsEnabled === 'function') || ACM.rivalsEnabled();
                $rsSelect.val(on ? 'on' : 'off');
                $rsSelect.prop('disabled', !co || inRoom);
            } catch (e) {}
        };
        window.ACM = window.ACM || {};
        ACM.syncRivalsSetting = _syncRivalsSelect;
        _syncRivalsSelect();
        $rsSelect.on('mousedown focus', _syncRivalsSelect);
        // Joining or leaving a room changes the lock; the multiplayer client
        // reports every state change.
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            try { if (window.ACM && ACM.mp && typeof ACM.mp.onChange === 'function') ACM.mp.onChange(_syncRivalsSelect); } catch (eM) {}
        });
        $rsSelect.on('change', function () {
            if (window.ACM && typeof ACM.setRivalsEnabled === 'function') {
                ACM.setRivalsEnabled($(this).val() === 'on');
            }
        });
        GDT.on(GDT.eventKeys.saves.loaded, _syncRivalsSelect);
        GDT.on(GDT.eventKeys.saves.newGame, _syncRivalsSelect);
        $panel.append($rsSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Applies to the save you are playing; a new game picks it under Game Options. ' +
            'Off pauses the six AI studios: no rival releases, news, charts, interactions ' +
            'or sidebar button. The save keeps the studios as they stood, and turning this ' +
            'back on resumes from there. In a multiplayer game the room sets this.').localize() + '</p>');

        // ── Rival Notifications ────────────────────────────────────────────
        $panel.append('<h3>' + "Rival Studio Notifications".localize() + '</h3>');
        if (store.settings['rival-notifications'] === undefined) {
            store.settings['rival-notifications'] = true;
        }
        var $rnSelect = $(
            '<select class="ac-setting-rival-notifs">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $rnSelect.val(store.settings['rival-notifications'] ? 'on' : 'off');
        $rnSelect.on('change', function () {
            store.settings['rival-notifications'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($rnSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Off hides ambient rival news (score hits, fan milestones, closures). ' +
            'Results of your own actions, such as espionage, are always shown.').localize() + '</p>');

        // ── Slider Percentages ─────────────────────────────────────────────
        $panel.append('<br/><br/><h2>' + "Game Development".localize() + '</h2>');
        $panel.append('<h3>' + "Slider Percentages".localize() + '</h3>');
        if (store.settings['slider-pct'] === undefined) {
            store.settings['slider-pct'] = true;
        }
        var $spSelect = $(
            '<select class="ac-setting-slider-pct">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $spSelect.val(store.settings['slider-pct'] !== false ? 'on' : 'off');
        $spSelect.on('change', function () {
            store.settings['slider-pct'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($spSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Shows each area\'s share of the stage on its slider, with dashed lines at 40% and 20%, ' +
            'in green or red once you know how much the area matters.').localize() + '</p>');

        // ── Linked Sliders ─────────────────────────────────────────────────
        $panel.append('<h3>' + "Linked Sliders".localize() + '</h3>');
        if (store.settings['linked-sliders'] === undefined) {
            store.settings['linked-sliders'] = true;
        }
        var $lsSelect = $(
            '<select class="ac-setting-linked-sliders">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $lsSelect.val(store.settings['linked-sliders'] !== false ? 'on' : 'off');
        $lsSelect.on('change', function () {
            store.settings['linked-sliders'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($lsSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('On: the three sliders always add up to 100%, so dragging one moves the other two. ' +
            'Off: each slider moves on its own, as in the original game.').localize() + '</p>');

        // ── Original Game Sliders ──────────────────────────────────────────
        $panel.append('<h3>' + "Original Game Sliders".localize() + '</h3>');
        if (store.settings['original-sliders'] === undefined) {
            store.settings['original-sliders'] = false;
        }
        var $osSelect = $(
            '<select class="ac-setting-original-sliders">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $osSelect.val(store.settings['original-sliders'] === true ? 'on' : 'off');
        $osSelect.on('change', function () {
            store.settings['original-sliders'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($osSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('On: the three sliders look and work as in the original game, without this mod\'s ' +
            'percentages, lines, words and linking, whatever the settings above say.').localize() + '</p>');

        // ── Auto-Select Latest Engine ─────────────────────────────────────
        $panel.append('<h3>' + "Auto-Select Latest Engine".localize() + '</h3>');
        if (store.settings['auto-latest-engine'] === undefined) {
            store.settings['auto-latest-engine'] = true;
        }
        var $aleSelect = $(
            '<select class="ac-setting-auto-latest-engine">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $aleSelect.val(store.settings['auto-latest-engine'] !== false ? 'on' : 'off');
        $aleSelect.on('change', function () {
            store.settings['auto-latest-engine'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($aleSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Preselects an engine when you start a new game: one built since your last release, otherwise the one you last used for a game of that size. ' +
            'Never a licensed engine, and any engine can still be picked.').localize() + '</p>');

        // ── Super Event Music ─────────────────────────────────────────────
        $panel.append('<br/><br/><h2>' + "Audio".localize() + '</h2>');
        $panel.append('<h3>' + "Super Event Music".localize() + '</h3>');
        if (store.settings['super-event-music'] === undefined) {
            store.settings['super-event-music'] = true;
        }
        var $semSelect = $(
            '<select class="ac-setting-super-event-music">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $semSelect.val(store.settings['super-event-music'] !== false ? 'on' : 'off');
        $semSelect.on('change', function () {
            store.settings['super-event-music'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($semSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Plays the newspaper theme during the big historical events. ' +
            'Every other sound follows the game\'s own audio settings.').localize() + '</p>');

        // ── Extra Music Tracks (music.js) ─────────────────────────────────
        $panel.append('<h3>' + "Extra Music Tracks".localize() + '</h3>');
        if (store.settings['extra-music'] === undefined) {
            store.settings['extra-music'] = true;
        }
        var $xmSelect = $(
            '<select class="ac-setting-extra-music">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $xmSelect.val(store.settings['extra-music'] !== false ? 'on' : 'off');
        $xmSelect.on('change', function () {
            store.settings['extra-music'] = $(this).val() === 'on';
            DataStore.saveSettings();
            try { if (window.ACM && ACM.syncExtraMusic) ACM.syncExtraMusic(); } catch (e) {}
        });
        $panel.append($xmSelect);
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Three tracks by Alexander Lisenkov (melodyloops.com) that join the ' +
            'background music at your second, third and fourth office.').localize() + '</p>');

        // ── Faster Bubbles ────────────────────────────────────────────────
        // Bubble-targeted lag fix. Each spawned +D/+T/+S/+R/+E/+B bubble
        // schedules three concurrent createjs tweens (alpha, position, scale)
        // for the caller-supplied duration `f` (~2000ms default). With six
        // staff in active development the tween scheduler hosts 70+ live
        // tweens at peak. Halving `f` halves the lifetime → halves the
        // concurrent tween count without touching staff animations,
        // character walking, or any non-bubble visuals.
        $panel.append('<br/><br/><h2>' + "Performance".localize() + '</h2>');
        $panel.append('<h3>' + "Faster Bubbles".localize() + '</h3>');
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Speeds up the +D/+T/+S/+R point bubbles staff produce during ' +
            'development. Cuts the tween load roughly in half without ' +
            'touching staff or UI animations.').localize() + '</p>');
        if (store.settings['faster-bubbles'] === undefined) {
            store.settings['faster-bubbles'] = true;
        }
        var $fbSelect = $(
            '<select class="ac-setting-faster-bubbles">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        $fbSelect.val(store.settings['faster-bubbles'] ? 'on' : 'off');
        $fbSelect.on('change', function () {
            store.settings['faster-bubbles'] = $(this).val() === 'on';
            DataStore.saveSettings();
        });
        $panel.append($fbSelect);

        // ── Insta (vanilla only — TAG has its own) ────────────────────────
        var $instaSection = $('<div id="ac-setting-insta-section"></div>');
        $instaSection.append('<br/><br/><h2>' + "Insta".localize() + '</h2>');
        $instaSection.append('<p class="acTagOnlyNote" style="display:none;font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            'Not available while the TAG Mod is active (it provides its own Insta options).'.localize() + '</p>');

        var _instaDefs = [
            { key: 'insta-reviews',    label: 'Insta Reviews'    },
            { key: 'insta-convention', label: 'Insta Convention'  },
            { key: 'insta-typewriter', label: 'Insta Typewriter'  }
        ];
        _instaDefs.forEach(function (def) {
            if (store.settings[def.key] === undefined) store.settings[def.key] = false;
            $instaSection.append('<h3>' + def.label.localize() + '</h3>');
            var $sel = $(
                '<select class="ac-setting-' + def.key + '">' +
                '<option value="on">' + "On".localize() + '</option>'  +
                '<option value="off">' + "Off".localize() + '</option>' +
                '</select>'
            );
            $sel.val(store.settings[def.key] ? 'on' : 'off');
            $sel.on('change', function () {
                store.settings[def.key] = $(this).val() === 'on';
                DataStore.saveSettings();
            });
            $instaSection.append($sel);
        });
        $panel.append($instaSection);

        // ── Statistics without names (playStats.js) ───────────────────────
        // Off until the player answers the one-time question; shows the
        // same choice afterwards.
        $panel.append('<br/><br/><h2>' + "Statistics".localize() + '</h2>');
        $panel.append('<h3>' + "Share Statistics Without Your Name".localize() + '</h3>');
        var $ssSelect = $(
            '<select class="ac-setting-share-stats">' +
            '<option value="on">' + "On".localize() + '</option>'  +
            '<option value="off">' + "Off".localize() + '</option>' +
            '</select>'
        );
        var _syncShareStats = function () { $ssSelect.val(store.settings['share-stats'] === true ? 'on' : 'off'); };
        _syncShareStats();
        window.ACM = window.ACM || {};
        ACM.syncShareStatsSetting = _syncShareStats;
        $ssSelect.on('mousedown focus', _syncShareStats);
        $ssSelect.on('change', function () {
            var on = $(this).val() === 'on';
            if (window.ACM && ACM.playStats) ACM.playStats.setEnabled(on);
            else { store.settings['share-stats'] = on; store.settings['share-stats-asked'] = true; DataStore.saveSettings(); }
        });
        $panel.append($ssSelect);
        // The who, where and how long line is playStats.js's (PRIVACY); a
        // Chinese sentence takes no space before the next.
        var _ssPrivacy = (window.ACM && ACM.playStats && ACM.playStats.PRIVACY) || "";
        var _ssLang = "";
        try { _ssLang = GameManager.getPreferredLanguage() || ""; } catch (eL) {}
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Sends statistics from your singleplayer and multiplayer games (platforms, genres, topics, ' +
            'audiences, scores, sales, game settings and progress, which mod features you use), ' +
            'the game language, screen size, mod version, your settings for this mod, other active ' +
            'mods and the error messages the game shows, to help develop the mod. ' +
            'No names, game titles or Steam names.').localize() +
            (_ssPrivacy ? (/^zh/.test(_ssLang) ? "" : " ") + _ssPrivacy.localize() : "") + '</p>');

        // ── Diagnostics ──────────────────────────────────────────────────
        // The "Trigger test error" button calls window.onerror directly with
        // a synthetic Error so the test does not depend on Chromium 30 / NW.js
        // 0.8 propagating setTimeout exceptions through to window.onerror
        // (unreliable in this build). Routing through the same window.onerror
        // hook the recovery wraps still exercises the whole pipeline: enhanced
        // popup, pause-state recovery, "!" icon and log viewer.
        $panel.append('<br/><br/><h2>' + "Diagnostics".localize() + '</h2>');
        $panel.append('<h3>' + "Trigger test error".localize() + '</h3>');
        $panel.append('<p style="font-size:0.8em;opacity:0.7;margin-bottom:4px;">' +
            ('Calls window.onerror with a synthetic error so you can see the ' +
            'enhanced popup, the "!" icon (bottom-right) and the log viewer.').localize() + '</p>');
        // Carry both native class families. Vanilla/ACM consume deleteButton;
        // TAG consumes btn-tm-action-danger, so this destructive diagnostic
        // never falls back to an unthemed browser button.
        var $errBtn = $('<button class="ac-setting-test-error baseButton deleteButton btn-tm-action btn-tm-action-danger">' + "Trigger test error".localize() + '</button>');
        $errBtn.on('click', function () {
            var err = new Error("ACM test error (triggered from Settings)");
            if (typeof window.onerror === "function") {
                window.onerror(err.message, "errorRecovery.js (test)", 0, 0, err);
            }
        });
        $panel.append($errBtn);

        GDT.addSettingsTab('All The Consoles', $panel);
    });

    // ── 4. Apply saved dark-mode + insta patches at game load ─────────────
    var _instaPatchesApplied = false;

    function _applyInstaMod(store) {
        // Never patch when TAG is active — it has its own
        if (_hasTag()) return;

        // Only patch once — these are permanent function overrides
        if (!_instaPatchesApplied) {
            _instaPatchesApplied = true;

            // Insta Reviews — intercept UI.showModalContent for #reviewWindow and
            // the "is ready!" screen (#releaseGameDialog) to wrap the onOpen
            // callback. Both build all their createjs tweens inside onOpen;
            // wrapping it allows ticking immediately after they exist, without
            // polling. The ready screen staggers each XP row by 1800ms, so six
            // rows take 10s+ at vanilla pace.
            var _origShowModal = UI.showModalContent;
            if (_origShowModal) {
                UI.showModalContent = function (selector, opts) {
                    var s = GDT.getDataStore('allconsoles2026').settings;
                    if (s['insta-reviews'] &&
                            (selector === '#reviewWindow' || selector === '#releaseGameDialog') &&
                            opts && opts.onOpen) {
                        var _origOnOpen = opts.onOpen;
                        opts.onOpen = function () {
                            _origOnOpen.apply(this, arguments); // animations start — tweens now exist
                            // Drive tweens at ~300x speed (same multiplier TAG uses).
                            // Tick 300ms of tween-time every real 16ms → items appear
                            // one-by-one but without the number-rolling delay.
                            // Exit conditions are tested natively on a cached
                            // modal node: two descendant Sizzle queries per 16 ms
                            // tick added up to 125 evaluations a second.
                            var _modalData = document.querySelector('.simplemodal-data');
                            var _fast = setInterval(function () {
                                try {
                                    if (createjs && createjs.Tween && createjs.Tween._tweens) {
                                        var arr = createjs.Tween._tweens.slice();
                                        for (var i = 0; i < arr.length; i++) {
                                            try { arr[i].tick(120); } catch (e) {}
                                        }
                                    }
                                } catch (e) {}
                                // The ready screen's score circles roll via
                                // FlippingCounter, which keeps its own tween list.
                                try {
                                    if (typeof FlippingCounter !== 'undefined' &&
                                            FlippingCounter._activeUITweens) {
                                        var fc = FlippingCounter._activeUITweens.slice();
                                        for (var j = 0; j < fc.length; j++) {
                                            try { fc[j].tick(120); } catch (e2) {}
                                        }
                                    }
                                } catch (e3) {}
                                // Stop once the OK button appears, or if the
                                // modal is gone (player closed it early).
                                if (!_modalData || !_modalData.parentNode) {
                                    clearInterval(_fast);
                                } else {
                                    var _oks = _modalData.querySelectorAll('.okButton');
                                    for (var _oi = 0; _oi < _oks.length; _oi++) {
                                        if (_oks[_oi].offsetWidth || _oks[_oi].offsetHeight) { clearInterval(_fast); break; }
                                    }
                                }
                            }, 16);
                            setTimeout(function () { clearInterval(_fast); }, 10000);
                        };
                    }
                    return _origShowModal.apply(this, arguments);
                };
            }

            // Insta Convention — tick tweens AFTER the original runs (tweens are created inside it).
            var _origConvAnim = UI._startGameConferenceAnimations;
            if (_origConvAnim) {
                UI._startGameConferenceAnimations = function () {
                    var result = _origConvAnim.apply(this, arguments);
                    var s = GDT.getDataStore('allconsoles2026').settings;
                    if (s['insta-convention']) {
                        try {
                            var tweens = FlippingCounter._activeUITweens;
                            for (var i = 0; i < tweens.length; i++) tweens[i].tick(1e9);
                        } catch (e) {}
                    }
                    return result;
                };
            }

            // Insta Typewriter — set delay to 0
            var _origTypewrite = $.fn.typewrite;
            if (_origTypewrite) {
                $.fn.typewrite = function () {
                    var s = GDT.getDataStore('allconsoles2026').settings;
                    if (s['insta-typewriter'] && arguments[0]) arguments[0].delay = 0;
                    return _origTypewrite.apply(this, arguments);
                };
            }
        }
    }

    function _applyDarkMode() {
        var store = GDT.getDataStore('allconsoles2026');
        if (!store.settings) store.settings = {};

        // If TAG is present: strip the dark-theme class and disable the controls.
        $('.acSettingsPanel .acTagOnlyNote').toggle(_hasTag());
        if (_hasTag()) {
            $('body').removeClass('ac-dark-mode');
            $('#ac-setting-dm-section select').val('off').prop('disabled', true);
            $('#ac-setting-dm-section').css('opacity', '0.45').attr('title', 'Dark mode is controlled by the TAG Mod.'.localize());
            $('#ac-setting-insta-section select').prop('disabled', true);
            $('#ac-setting-insta-section').css('opacity', '0.45').attr('title', 'Insta options are controlled by the TAG Mod.'.localize());
        } else {
            if (store.settings['dark-mode']) $('body').addClass('ac-dark-mode');
            _applyInstaMod(store);
        }

        // Apply dark background whenever it's enabled (independent of TAG)
        if (store.settings['dark-bg']) $('body').addClass('ac-dark-bg');
    }

    // Applied on mod.allLoaded: by then every mod (including TAG) has
    // finished loading, so _hasTag() is reliable. The previous 500ms
    // setTimeout raced slow startups; if TAG initialised after the timer
    // fired, dark mode could be applied on top of TAG's own theming.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () { _applyDarkMode(); });

    GDT.on(GDT.eventKeys.saves.newGame,  _applyDarkMode);
    GDT.on(GDT.eventKeys.saves.loading,  _applyDarkMode);

})();
