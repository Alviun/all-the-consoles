// ******************************************************************************************
// FILE: superEvent.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// Super Event system. Events render as a newspaper front page that spins in
// over a dimmed screen (newsreel style), with masthead, grayscale press photo,
// two-column body text and a mood-colored stamp.
//
// Config options:
//   image        - path to event image (rendered as a grayscale press photo)
//   header       - headline text (shown with typewriter effect)
//   text         - body text; \n\n separates paragraphs, single \n becomes <br>
//   buttonText   - button label
//   sound        - path to .ogg audio file
//   volume       - 0..1 target volume for sound (default 0.5)
//   mood         - "negative" | "positive" | null (controls stamp color)
//   dateline     - top-left date string, e.g. "OCTOBER 1983". No fallback is
//                  computed from game time: the mod's IRL-year mapping is
//                  nonlinear, so a derived date would often be wrong.
//   deck         - italic subheadline under the headline (optional)
//   imageCaption - caption strip on the press photo (optional)
//   stamp        - stamp text override (default "EXTRA!" negative, "SPECIAL!" positive)
//   price        - top-right dateline string (default "25 CENTS")
//   paperName    - masthead name (default "THE DAILY CONSOLE")
//   onClose      - callback after closing
//   particles    - accepted for backward compatibility, no longer used
// ******************************************************************************************

var showSuperEvent = (function () {

    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/superEvent.css";
        document.head.appendChild(link);
    })();

    var audioElement = null;
    var fadeInInterval = null;
    var musicWasPlaying = false;
    var typewriterInterval = null;
    // Zoom factor applied to the paper so tall pages fit the viewport.
    // Applied via CSS zoom (re-layout at target size, crisp text), never via
    // transform scale (GPU resample, wavy text in Chromium 30).
    var currentFitScale = 1;
    // Escape hatch: Escape/Enter close the event even if the button were
    // ever unreachable (small monitors). Registered in create(), removed in
    // closeEvent(). isClosing guards double-close from key mashing.
    var keyHandler = null;
    var isClosing = false;
    // The game keeps running behind a super event (it never pauses), so a
    // page left open leaks game time. Auto-close after a generous read
    // window; any manual close clears the timer, and a chained page arms
    // its own.
    var AUTO_CLOSE_MS = 60000;
    var autoCloseTimer = null;

    // Returns false only when the "Super Event Music" setting is explicitly
    // off. Any access failure defaults to true so the dramatic music keeps
    // playing rather than going silently missing on a settings glitch.
    function _superEventMusicEnabled() {
        try {
            var s = GDT.getDataStore("allconsoles2026");
            return !(s && s.settings && s.settings["super-event-music"] === false);
        } catch (e) {
            return true;
        }
    }

    // Typewriter effect for the headline. Clears any prior interval so a
    // chained event cannot leave two animations writing to the same element.
    function typewriterHeader(el, text, speed) {
        if (typewriterInterval) {
            try { clearInterval(typewriterInterval); } catch (e) {}
            typewriterInterval = null;
        }
        el.textContent = "";
        var i = 0;
        typewriterInterval = setInterval(function () {
            if (i < text.length) {
                el.textContent += text.charAt(i);
                i++;
            } else {
                clearInterval(typewriterInterval);
                typewriterInterval = null;
            }
        }, speed || 45);
    }

    var isFading = false;

    function create(config) {
        if (!config) return;

        isFading = false;
        try { GameManager.pause(true); } catch (e) { }

        // Stop GDT background music
        try {
            if (Sound._backgroundMusicIsPlaying && Sound._currentBackgroundMusic) {
                musicWasPlaying = true;
                Sound[Sound._currentBackgroundMusic].stop();
                Sound._backgroundMusicIsPlaying = false;
            }
        } catch (e) { }

        var backdrop = document.createElement("div");
        backdrop.className = "super-event-backdrop";

        var paper = document.createElement("div");
        paper.className = "super-event-paper";
        if (config.mood) paper.classList.add("super-event-" + config.mood);

        // ── Masthead + dateline ──
        var masthead = document.createElement("div");
        masthead.className = "se-np-masthead";
        masthead.textContent = config.paperName || "THE DAILY CONSOLE";

        var dateline = document.createElement("div");
        dateline.className = "se-np-dateline";
        // The dateline row, stamp and button are translation keys like the
        // headline (the texts passed in come from events.js).
        var dlDate = document.createElement("span");
        dlDate.textContent = config.dateline ? String(config.dateline).localize() : "";
        var dlEdition = document.createElement("span");
        dlEdition.textContent = "SPECIAL EDITION".localize();
        var dlPrice = document.createElement("span");
        dlPrice.textContent = String(config.price || "25 CENTS").localize();
        dateline.appendChild(dlDate);
        dateline.appendChild(dlEdition);
        dateline.appendChild(dlPrice);

        // ── Stamp (thumps in after the paper settles) ──
        var stamp = document.createElement("div");
        stamp.className = "se-np-stamp";
        stamp.textContent = String(config.stamp ||
            (config.mood === "positive" ? "SPECIAL!" : "EXTRA!")).localize();

        // ── Headline ──
        // Two layered spans: the hidden sizer holds the full text so the page
        // keeps its final height while the typewriter fills the live span on
        // top. Prevents the layout from growing mid-animation.
        var headline = document.createElement("div");
        headline.className = "se-np-headline";
        var hlSizer = document.createElement("span");
        hlSizer.className = "se-np-headline-sizer";
        // The four front-page headlines are translation keys (events.js).
        if (config.header) config.header = String(config.header).localize();
        hlSizer.textContent = config.header || "";
        var hlLive = document.createElement("span");
        hlLive.className = "se-np-headline-live";
        headline.appendChild(hlSizer);
        headline.appendChild(hlLive);
        var hlen = (config.header || "").length;
        if (hlen > 30) headline.style.fontSize = "34px";
        else if (hlen > 22) headline.style.fontSize = "42px";

        paper.appendChild(masthead);
        paper.appendChild(dateline);
        paper.appendChild(stamp);
        paper.appendChild(headline);

        // ── Deck (optional subheadline) ──
        if (config.deck) {
            var deck = document.createElement("div");
            deck.className = "se-np-deck";
            deck.textContent = config.deck;
            paper.appendChild(deck);
        }

        // ── Press photo ──
        if (config.image) {
            var photo = document.createElement("div");
            photo.className = "se-np-photo";
            var photoImg = document.createElement("div");
            photoImg.className = "se-np-photo-img";
            photoImg.style.backgroundImage = "url('" + config.image + "')";
            photo.appendChild(photoImg);
            if (config.imageCaption) {
                var caption = document.createElement("div");
                caption.className = "se-np-caption";
                caption.textContent = config.imageCaption;
                photo.appendChild(caption);
            }
            paper.appendChild(photo);
        }

        // ── Two-column body ──
        var columns = document.createElement("div");
        columns.className = "se-np-columns";
        var paras = String(config.text || "").split(/\n\s*\n/);
        for (var pi = 0; pi < paras.length; pi++) {
            var p = document.createElement("p");
            p.innerHTML = paras[pi].replace(/\n/g, "<br>");
            columns.appendChild(p);
        }
        paper.appendChild(columns);

        // ── Button ──
        var btnRow = document.createElement("div");
        btnRow.className = "se-np-btnrow";
        // Outer element = stable hit area, inner face = the part that lifts
        // and presses (see superEvent.css).
        var button = document.createElement("div");
        button.className = "se-np-button";
        var buttonFace = document.createElement("span");
        buttonFace.className = "se-np-button-face";
        buttonFace.textContent = String(config.buttonText || "OK").localize();
        button.appendChild(buttonFace);
        btnRow.appendChild(button);
        paper.appendChild(btnRow);

        backdrop.appendChild(paper);
        document.body.appendChild(backdrop);

        // ── Fit the paper to the viewport ──
        // The paper is opacity 0 but laid out, so offsetHeight is valid here.
        // Tall pages (long event text) are scaled down. Below the preferred
        // scale floor the column block is capped and scrolls; if the page
        // STILL cannot fit after that, the scale drops below the floor
        // entirely. A reachable button beats print quality: the fixed-size
        // predecessor of this layout softlocked players on small monitors
        // when the button rendered off-screen.
        currentFitScale = 1;
        try {
            var availH = window.innerHeight * 0.94;
            var availW = window.innerWidth * 0.94;
            var fit = Math.min(1, availH / paper.offsetHeight, availW / paper.offsetWidth);
            if (fit < 0.68) {
                paper.classList.add("se-np-scroll");
                // Re-measure with the scroll cap applied (classList change
                // reflows synchronously on the offsetHeight read below)
                fit = Math.min(1, availH / paper.offsetHeight, availW / paper.offsetWidth);
            }
            currentFitScale = fit;
            // Fit via zoom, NOT transform scale: zoom re-lays the page out at
            // the target size so text rasterizes crisply. A resting transform
            // (scale or rotation) makes Chromium 30 GPU-resample the already
            // rendered text, which showed as wavy glyph baselines across the
            // whole paper.
            if (currentFitScale < 1) paper.style.zoom = currentFitScale;
        } catch (e) { currentFitScale = 1; }

        // GDT's own music toggle is honored on top of the mod's Super Event
        // Music setting: the <audio> element lives outside createjs, so the
        // vanilla setting has no effect on it by itself.
        var _gdtMusicAllowed = true;
        try {
            if (typeof Sound !== "undefined" && typeof Sound.getMusicAllowed === "function") {
                _gdtMusicAllowed = !!Sound.getMusicAllowed();
            }
        } catch (eMa) {}
        if (config.sound && _superEventMusicEnabled() && _gdtMusicAllowed) {
            try {
                // Stop a prior super event's audio if one is still attached
                // (chained events) so the old <audio> is not left orphaned
                // and playing.
                if (audioElement) {
                    try {
                        audioElement.pause();
                        if (audioElement.parentNode) {
                            audioElement.parentNode.removeChild(audioElement);
                        }
                    } catch (ePrev) {}
                    audioElement = null;
                }
                audioElement = document.createElement("audio");
                audioElement.src = config.sound;
                // Per-event volume override (config.volume), default 0.5,
                // scaled by GDT's master volume (raw <audio> bypasses createjs).
                var _baseVol = (typeof config.volume === "number") ? config.volume : 0.5;
                try {
                    if (typeof Sound !== "undefined" && Sound.getMasterVolume) {
                        var _seMv = parseFloat(Sound.getMasterVolume());
                        if (isFinite(_seMv)) _baseVol *= Math.max(0, Math.min(1, _seMv / 100));
                    }
                } catch (eMv) {}
                // Fade in from silence to _baseVol over ~4 seconds instead of
                // starting at full volume.
                if (fadeInInterval) {
                    try { clearInterval(fadeInInterval); } catch (eFi) {}
                    fadeInInterval = null;
                }
                audioElement.volume = 0;
                document.body.appendChild(audioElement);
                audioElement.play();
                var _fadeEl = audioElement;
                var _fadeStep = _baseVol / 40;    // 40 ticks x 100ms = 4s ramp
                fadeInInterval = setInterval(function () {
                    // Stop if the element was replaced (chained event) or the
                    // close fade-out took over.
                    if (audioElement !== _fadeEl || isFading) {
                        clearInterval(fadeInInterval);
                        fadeInInterval = null;
                        return;
                    }
                    var v = _fadeEl.volume + _fadeStep;
                    if (v >= _baseVol) {
                        _fadeEl.volume = _baseVol;
                        clearInterval(fadeInInterval);
                        fadeInInterval = null;
                    } else {
                        _fadeEl.volume = v;
                    }
                }, 100);

                // Auto-fade out ~8 seconds before the track ends
                audioElement.addEventListener("timeupdate", function () {
                    if (!audioElement || isFading) return;
                    var remaining = audioElement.duration - audioElement.currentTime;
                    if (remaining <= 8 && remaining > 0) {
                        // Near-end fade takes over from a still-running fade-in
                        if (fadeInInterval) {
                            try { clearInterval(fadeInInterval); } catch (eFo) {}
                            fadeInInterval = null;
                        }
                        // Gradually reduce volume as the track ends
                        audioElement.volume = Math.max(0, (remaining / 8) * _baseVol);
                    }
                });
            } catch (e) { }
        }

        // ── Entrance: spinning newspaper ──
        // All motion runs through TweenMax inline tweens. CSS keyframes are
        // avoided on purpose: unprefixed @keyframes/animation do not run in
        // Chromium 30.
        if (typeof TweenMax !== "undefined") {
            TweenMax.to(backdrop, 0.7, { backgroundColor: "rgba(0, 0, 0, 0.82)", ease: Power2.easeOut });
            // Spin in to a transform-free rest: the paper settles at rotation
            // 0 / scale 1 (page size handled by zoom above) and the transform
            // is cleared entirely on completion. Any residual transform makes
            // Chromium 30 resample the text and every glyph goes wavy.
            TweenMax.fromTo(paper, 0.9,
                { rotation: -520, scale: 2.8, opacity: 0 },
                {
                    rotation: 0, scale: 1, opacity: 1,
                    ease: Power2.easeOut, delay: 0.1,
                    onComplete: function () {
                        try {
                            paper.style.webkitTransform = "none";
                            paper.style.transform = "none";
                        } catch (eT) {}
                        typewriterHeader(hlLive, config.header || "", 40);
                        // Stamp thumps down onto the settled page. The stamp
                        // keeps its 8deg tilt: two words of bold Impact wear
                        // the resampling fine, and a straight stamp reads
                        // fake.
                        TweenMax.fromTo(stamp, 0.3,
                            { rotation: 8, scale: 2.4, opacity: 0 },
                            { rotation: 8, scale: 1, opacity: 1, ease: Power2.easeIn, delay: 0.35 });
                    }
                });
        } else {
            backdrop.style.backgroundColor = "rgba(0, 0, 0, 0.82)";
            paper.style.opacity = "1";
            hlLive.textContent = config.header || "";
            stamp.style.opacity = "1";
        }

        // Closes on mousedown (left button): the press itself is the
        // action, so a release that slides off the face still counts, and
        // the response is one event earlier than a click. onclick stays as
        // the path for keyboard-driven and synthetic clicks; closeEvent is
        // idempotent (isClosing), so a press followed by its click is one
        // close.
        var pressClose = function () {
            try { Sound.clickSound.play(); } catch (e) { }
            closeEvent(backdrop, config.onClose);
        };
        button.onmousedown = function (ev) {
            if (ev && typeof ev.button === "number" && ev.button !== 0) return;
            pressClose();
        };
        button.onclick = pressClose;

        if (autoCloseTimer) {
            try { clearTimeout(autoCloseTimer); } catch (eT) {}
        }
        autoCloseTimer = setTimeout(function () {
            closeEvent(backdrop, config.onClose);
        }, AUTO_CLOSE_MS);

        // Keyboard escape hatch. Capture phase so GDT's own ESC handling
        // (main menu toggle) never sees the keypress while a super event
        // is open. A chained create() replaces a still-registered handler.
        if (keyHandler) {
            try { document.removeEventListener("keydown", keyHandler, true); } catch (eK) {}
        }
        isClosing = false;
        keyHandler = function (ev) {
            if (ev.keyCode !== 27 && ev.keyCode !== 13) return;
            ev.preventDefault();
            ev.stopPropagation();
            try { Sound.clickSound.play(); } catch (e) { }
            closeEvent(backdrop, config.onClose);
        };
        document.addEventListener("keydown", keyHandler, true);
    }

    function closeEvent(backdrop, callback) {
        if (isClosing) return;
        isClosing = true;
        if (autoCloseTimer) {
            try { clearTimeout(autoCloseTimer); } catch (eT) {}
            autoCloseTimer = null;
        }
        if (keyHandler) {
            try { document.removeEventListener("keydown", keyHandler, true); } catch (e) {}
            keyHandler = null;
        }
        if (typewriterInterval) {
            try { clearInterval(typewriterInterval); } catch (e) {}
            typewriterInterval = null;
        }

        // Fade out sound
        if (audioElement) {
            isFading = true;
            if (fadeInInterval) {
                try { clearInterval(fadeInInterval); } catch (eFi) {}
                fadeInInterval = null;
            }
            // Capture the element locally and release the module-level
            // reference now, so a chained super event's create() starts on a
            // clean slate and this fade only ever touches its own audio.
            var el = audioElement;
            audioElement = null;
            try {
                var fadeInterval = setInterval(function () {
                    if (el.volume <= 0.05) {
                        clearInterval(fadeInterval);
                        el.pause();
                        if (el.parentNode) el.parentNode.removeChild(el);
                    } else {
                        el.volume = Math.max(0, el.volume - 0.03);
                    }
                }, 40);
            } catch (e) {
                if (el.parentNode) el.parentNode.removeChild(el);
            }
        }
        if (typeof TweenMax !== "undefined") {
            var paper = backdrop.querySelector(".super-event-paper");
            // Spin back out. Page size lives in zoom, so the tween is
            // relative to scale 1; the rest state has no transform.
            TweenMax.to(paper, 0.4, {
                rotation: 12, scale: 0.85, opacity: 0, ease: Power2.easeIn
            });
            TweenMax.to(backdrop, 0.5, {
                backgroundColor: "rgba(0, 0, 0, 0)",
                delay: 0.15,
                ease: Power2.easeIn,
                onComplete: function () {
                    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                    resumeAfterClose(callback);
                }
            });
        } else {
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            resumeAfterClose(callback);
        }
    }

    function resumeAfterClose(callback) {
        if (musicWasPlaying) {
            try {
                Sound._backgroundMusicIsPlaying = false;
                Sound.playBackgroundMusicIsCalled = false;
                Sound.playBackgroundMusic();
            } catch (e) { }
            musicWasPlaying = false;
        }
        try { GameManager.resume(true); } catch (e) { }
        if (typeof callback === "function") callback();
    }

    return create;

})();
