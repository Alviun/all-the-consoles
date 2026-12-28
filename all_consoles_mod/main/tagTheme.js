// ******************************************************************************************
// FILE: tagTheme.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Loads tagTheme.css, the shared TAG-mod theming for the mod's centered modal
//   windows (Mod Guide, Notes, Charts, Rivals/Industry). Every stylesheet in the
//   mod is loaded from a JS file; this file owns the shared theme so it loads
//   once regardless of which panels the player opens.
// ******************************************************************************************

(function () {
    var link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = allconsoles2026_modPath + "/main/tagTheme.css";
    document.head.appendChild(link);
})();

// ── TAG Insta Reviews completion ─────────────────────────────────────────
// TAG's "Insta Reviews" setting divides its intro slides and number rolls
// by 300, but the review chain's dominant costs are untouched by it: the
// per-review typewriters (delay 20, only shortened by TAG's SEPARATE
// Insta Typewriter setting) and the five circleProgress animations with a
// fixed 800ms duration (applyReviewCircle in TAG's util.js). The chain is
// sequential (each typewriter callback starts the next review), so with
// Insta Reviews on and Insta Typewriter off the window still takes ~13s,
// which reads as the normal pace. These wrappers finish the job: while
// TAG's insta-reviews setting is on, typewriters inside #tagReviewWindow
// run at delay 0 and its circle animations at 60ms. The short duration is
// kept (not animation:false) because the review chain advances on the
// plugin's circle-animation-end event.
(function () {
    function tagInstaReviewsOn() {
        try {
            return typeof tagMod !== "undefined" &&
                GDT.getDataStore("TAGMod").settings["insta-reviews"] === true;
        } catch (e) { return false; }
    }

    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        if (typeof tagMod === "undefined") return;

        var origTypewrite = $.fn.typewrite;
        if (typeof origTypewrite === "function") {
            $.fn.typewrite = function (opts) {
                if (opts && tagInstaReviewsOn() &&
                        this.closest("#tagReviewWindow").length) {
                    opts.delay = 0;
                    if (opts.wait) opts.wait = 0;
                }
                return origTypewrite.apply(this, arguments);
            };
        }

        var origCircle = $.fn.circleProgress;
        if (typeof origCircle === "function") {
            $.fn.circleProgress = function (opts) {
                if (opts && typeof opts === "object" && opts.animation &&
                        opts.animation.duration && tagInstaReviewsOn() &&
                        this.closest("#tagReviewWindow").length) {
                    opts.animation = { duration: 60 };
                }
                return origCircle.apply(this, arguments);
            };
        }

        // The "is ready!" screen (#releaseGameDialog) staggers each XP row
        // by 1800ms; six rows take 10s+ at vanilla pace and TAG's insta
        // setting never touched the dialog. Same fast-tick approach as the
        // ACM vanilla insta: run the createjs and FlippingCounter tween
        // lists at ~8x until the confirm button appears.
        var origShowModal = UI.showModalContent;
        if (typeof origShowModal === "function") {
            UI.showModalContent = function (selector, opts) {
                if (selector === "#releaseGameDialog" && opts && opts.onOpen &&
                        tagInstaReviewsOn()) {
                    var origOnOpen = opts.onOpen;
                    opts.onOpen = function () {
                        origOnOpen.apply(this, arguments);
                        // Exit conditions tested natively on cached nodes:
                        // the 16 ms loop used to run two descendant Sizzle
                        // queries per tick for up to 10 s.
                        var modalData = document.querySelector(".simplemodal-data");
                        var okBtn = null;
                        var fast = setInterval(function () {
                            try {
                                if (createjs && createjs.Tween && createjs.Tween._tweens) {
                                    var arr = createjs.Tween._tweens.slice();
                                    for (var i = 0; i < arr.length; i++) {
                                        try { arr[i].tick(120); } catch (e1) {}
                                    }
                                }
                                if (typeof FlippingCounter !== "undefined" &&
                                        FlippingCounter._activeUITweens) {
                                    var fc = FlippingCounter._activeUITweens.slice();
                                    for (var j = 0; j < fc.length; j++) {
                                        try { fc[j].tick(120); } catch (e2) {}
                                    }
                                }
                            } catch (e3) {}
                            if (!modalData || !modalData.parentNode) {
                                clearInterval(fast);
                            } else {
                                if (!okBtn) okBtn = modalData.querySelector(".okButton");
                                if (okBtn && (okBtn.offsetWidth || okBtn.offsetHeight)) clearInterval(fast);
                            }
                        }, 16);
                        setTimeout(function () { clearInterval(fast); }, 10000);
                    };
                }
                return origShowModal.apply(this, arguments);
            };
        }
    });
})();

// ── TAG's menu background without a flash ────────────────────────────────
// TAG fades its menu in and out over the office (600 ms). The background is
// a layer as large as the window plus a turning picture of 2990 x 2990, and
// Chromium 30 paints such layers in tiles, again for each fade. Beside the
// canvases of a large office they are not ready in time: in a recording at
// 2560 x 1440 the buttons stood on the bright office, and the background
// came or went in one frame, or disappeared for 130 ms and came back. A
// canvas is a finished texture and is never painted again, so the same two
// pictures lie in canvases here, at half size, and TAG's own are hidden.
(function () {
    var RAYS = 2990;
    function picture(url, cb) {
        var i = new Image();
        i.onload = function () { cb(i); };
        i.src = url;
    }
    function urlOf(part) {
        var m = /url\(["']?([^"')]+)["']?\)/.exec(window.getComputedStyle(document.getElementById("animatedSplashBackdrop"), part).backgroundImage || "");
        return m && m[1];
    }
    function install() {
        var own = document.getElementById("animatedSplashBackdrop");
        if (typeof tagMod === "undefined" || !own || document.getElementById("acSplashBack")) return;
        var back = urlOf(null), rays = urlOf(":before");
        if (!back || !rays) return;
        picture(back, function (b) { picture(rays, function (r) {
            try {
                if (document.getElementById("acSplashBack")) return;
                var box = document.createElement("div"), low = document.createElement("canvas"), turn = document.createElement("canvas");
                box.id = "acSplashBack";
                box.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden";
                low.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%";
                turn.width = turn.height = RAYS / 2;
                turn.getContext("2d").drawImage(r, 0, 0, turn.width, turn.height);
                turn.style.cssText = "position:absolute;left:50%;top:50%;width:" + RAYS + "px;height:" + RAYS + "px;margin:-" + RAYS / 2 + "px 0 0 -" + RAYS / 2 + "px;-webkit-animation:rotate 120s infinite linear";
                // As background-size: cover.
                var draw = function () {
                    var w = Math.max(1, Math.round(window.innerWidth / 2)), h = Math.max(1, Math.round(window.innerHeight / 2)), k = Math.max(w / b.width, h / b.height);
                    low.width = w; low.height = h;
                    low.getContext("2d").drawImage(b, (w - b.width * k) / 2, (h - b.height * k) / 2, b.width * k, b.height * k);
                };
                draw();
                window.addEventListener("resize", draw);
                box.appendChild(low); box.appendChild(turn);
                own.parentNode.insertBefore(box, own);
                own.style.display = "none";
            } catch (e) {}
        }); });
    }
    GDT.on(GDT.eventKeys.mod.allLoaded, install);
})();
