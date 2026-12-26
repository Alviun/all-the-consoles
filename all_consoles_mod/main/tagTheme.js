// ******************************************************************************************
// FILE: tagTheme.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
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
