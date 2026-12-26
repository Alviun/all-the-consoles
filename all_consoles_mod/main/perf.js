// ******************************************************************************************
// FILE: perf.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// PURPOSE:
//   Zero-visible-change wrappers around vanilla hot paths. Every wrapper
//   returns exactly what vanilla returns; only repeated work is skipped.
//
//     1. Platform picker memo: pickPlatformClick calls getTotalMarketSizePercent
//        once per row, and each call rebuilds getPlatformsOnMarket and sums the
//        market size of every platform (O(N^2) per open, N ~ 60 to 90 late
//        game). Both are memoized for the duration of ONE pickPlatformClick
//        call and the memo is dropped in finally, so nothing outside the
//        picker build ever reads a cached value.
//     2. Sales-card tween list: vanilla keeps every createjs tween created for
//        the sales cards in a closure array and ticks all of them every frame
//        for the rest of the session. TweenJS 0.3 pauses a tween on completion
//        (its tick then returns at once), so paused entries are pruned weekly.
//     3. ProgressBarVisual.onTick clears and redraws two rounded rects every
//        frame for every staffer overlay (progress bar + efficiency bar). The
//        redraw is skipped while width/height/progress/color/orientation are
//        unchanged; the Graphics object keeps the previous drawing.
//     4. UI.getShortNumberString memo: one toLocaleString plus string
//        formatting per call, hundreds of calls per dialog build (platform
//        rows, sales cards, game history). Cleared on language change.
//     5. Platform picker images: on-market images are preloaded in the
//        background (a few per 60 ms tick, once per new platform) so the first
//        picker open reads them from cache instead of disk. Vanilla's
//        layout.css already fixes the image box at 200x200, so rows never
//        relayout while images decode; no CSS is needed here.
//     6. Shadowed shapes drawn from a cache: TAG's status bar draws 13 shapes
//        with a canvas shadow (its background, the four point circles' two
//        rings and their label frames) on the office's full-size foreground
//        canvas every frame, and Chromium 30's GPU canvas pays for every
//        shadow over the whole canvas. With shadows off, TAG dark at
//        2560x1440 went from 44 to 85 fps (lagprobe, 2026-10-13). Each such
//        shape is drawn once, with its shadow, on its own stage canvas and
//        copied into a cache, and its own shadow is set aside, so the stage
//        draws a plain image. The copy is placed on whole pixels and drawn
//        1:1, so the picture is the same pixel for pixel. A shape is drawn
//        again when its drawing, shadow, scale or position within a pixel
//        changes (checked every 300 ms); while it fades the stage draws its
//        shadow as before.
// ******************************************************************************************

(function () {
    "use strict";

    // ── 1. Platform picker memo ─────────────────────────────────────────────
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || typeof UI.pickPlatformClick !== "function") return;
            if (typeof Platforms === "undefined") return;
            if (UI._acPickerMemoInstalled) return;
            UI._acPickerMemoInstalled = true;

            var memo = null;

            var origPick = UI.pickPlatformClick;
            UI.pickPlatformClick = function () {
                memo = { pct: {}, list: null };
                try {
                    return origPick.apply(this, arguments);
                } finally {
                    memo = null;
                }
            };

            // Vanilla signature is (platform, week): the company is read from
            // GameManager inside, so the key is platform id + week.
            var origPct = Platforms.getTotalMarketSizePercent;
            if (typeof origPct === "function") {
                Platforms.getTotalMarketSizePercent = function (p, week) {
                    if (memo && arguments.length === 2 && p && p.id != null &&
                            (typeof week === "number" || typeof week === "string")) {
                        var key = p.id + "|" + week;
                        if (memo.pct.hasOwnProperty(key)) return memo.pct[key];
                        var v = origPct.apply(this, arguments);
                        memo.pct[key] = v;
                        return v;
                    }
                    return origPct.apply(this, arguments);
                };
            }

            // getTotalMarketSizePercent sums getMarketSize (= getMarketSizeForWeek
            // (platform, company.currentWeek, company)) over every on-market
            // platform for each row, so one picker build with N rows made N²
            // market-size calls (80 rows: 6 480; audit 2026-09-07). Within one
            // pickPlatformClick the week, the company and the platform-seller
            // boosts are constant, so the value is memoised per platform id +
            // week; this wrapper sits outside the seller boost wrapper
            // (code_after.js) and returns its result unchanged. Vanilla's
            // signature is (platform, week, company, skipStrongest); calls
            // with the fourth flag (isStrongestPlatform's own recursion) or
            // for another company go straight through.
            var origSize = Platforms.getMarketSizeForWeek;
            if (typeof origSize === "function") {
                Platforms.getMarketSizeForWeek = function (p, week, co, skipStrongest) {
                    if (memo && !skipStrongest && p && p.id != null && typeof week === "number" &&
                            (!co || typeof GameManager === "undefined" || co === GameManager.company)) {
                        if (!memo.size) memo.size = {};
                        var skey = p.id + "|" + week;
                        if (memo.size.hasOwnProperty(skey)) return memo.size[skey];
                        var sv = origSize.apply(this, arguments);
                        memo.size[skey] = sv;
                        return sv;
                    }
                    return origSize.apply(this, arguments);
                };
            }

            var origOnMarket = Platforms.getPlatformsOnMarket;
            if (typeof origOnMarket === "function") {
                Platforms.getPlatformsOnMarket = function (c) {
                    if (memo && arguments.length === 1 &&
                            typeof GameManager !== "undefined" && c === GameManager.company) {
                        if (!memo.list) memo.list = origOnMarket.apply(this, arguments);
                        return memo.list.slice();
                    }
                    return origOnMarket.apply(this, arguments);
                };
            }
        } catch (e) {}
    });

    // ── 2. Sales-card tween prune ───────────────────────────────────────────
    // The tween array is closure-local to vanilla's sales-card module. It is
    // captured once: while addSalesCard/updateSalesCard runs, Array.prototype
    // .push is shadowed just long enough to see which array receives a
    // createjs.Tween (TweenJS's own registry is excluded). Afterwards the
    // wrappers pass straight through.
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || typeof UI.addSalesCard !== "function") return;
            if (UI._acSalesTweenPruneInstalled) return;
            UI._acSalesTweenPruneInstalled = true;

            var tweenArr = null;

            // Function expression on purpose: a declaration inside this try
            // block is a SyntaxError in ES5 strict mode (Chromium 30), which
            // modern node --check does not flag.
            var capture = function (fnName) {
                var orig = UI[fnName];
                if (typeof orig !== "function") return;
                UI[fnName] = function () {
                    if (tweenArr || typeof createjs === "undefined" || !createjs.Tween) {
                        return orig.apply(this, arguments);
                    }
                    var ap = Array.prototype;
                    var origPush = ap.push;
                    ap.push = function () {
                        if (!tweenArr && arguments.length === 1 &&
                                arguments[0] instanceof createjs.Tween &&
                                this !== createjs.Tween._tweens) {
                            tweenArr = this;
                        }
                        return origPush.apply(this, arguments);
                    };
                    try {
                        return orig.apply(this, arguments);
                    } finally {
                        ap.push = origPush;
                    }
                };
            };
            capture("addSalesCard");
            capture("updateSalesCard");

            GDT.on(GDT.eventKeys.gameplay.weekProceeded, function () {
                if (!tweenArr) return;
                try {
                    for (var i = tweenArr.length - 1; i >= 0; i--) {
                        var t = tweenArr[i];
                        if (t && t._paused) tweenArr.splice(i, 1);
                    }
                } catch (e) {}
            });
        } catch (e) {}
    });

    // ── 3. ProgressBarVisual redraw skip ────────────────────────────────────
    (function () {
        try {
            if (typeof ProgressBarVisual === "undefined" || !ProgressBarVisual.prototype ||
                    typeof ProgressBarVisual.prototype.onTick !== "function") return;
            var proto = ProgressBarVisual.prototype;
            if (proto._acMemoTickInstalled) return;
            proto._acMemoTickInstalled = true;
            var orig = proto.onTick;
            proto.onTick = function () {
                // Vanilla draws nothing at alpha 0; keep that path as is.
                if (0 == this.alpha) return orig.apply(this, arguments);
                var key = this.width + "|" + this.height + "|" + this.progress + "|" +
                          this.color + "|" + (this.isHorizontal ? 1 : 0);
                if (key === this._acDrawKey && this.graphics === this._acDrawGraphics) return;
                this._acDrawKey = key;
                this._acDrawGraphics = this.graphics;
                return orig.apply(this, arguments);
            };
        } catch (e) {}
    })();

    // ── 4. Short number string memo ─────────────────────────────────────────
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        try {
            if (typeof UI === "undefined" || typeof UI.getShortNumberString !== "function") return;
            if (UI._acShortNumMemoInstalled) return;
            UI._acShortNumMemoInstalled = true;

            var cache = {};
            var size = 0;
            var LIMIT = 512;
            var orig = UI.getShortNumberString;
            UI.getShortNumberString = function (a) {
                if (arguments.length !== 1 || typeof a !== "number" || !isFinite(a)) {
                    return orig.apply(this, arguments);
                }
                var v = cache[a];
                if (v !== undefined) return v;
                v = orig.call(this, a);
                if (size >= LIMIT) { cache = {}; size = 0; }
                cache[a] = v;
                size++;
                return v;
            };

            if (typeof Localization !== "undefined" &&
                    typeof Localization.invalidateLanguage === "function") {
                var origInv = Localization.invalidateLanguage;
                Localization.invalidateLanguage = function () {
                    cache = {};
                    size = 0;
                    return origInv.apply(this, arguments);
                };
            }
        } catch (e) {}
    });

    // ── 5. Platform picker image preload ────────────────────────────────────
    (function () {
        var warmed = {};
        var warmedRefs = [];
        var pending = [];
        var draining = false;

        function drain() {
            if (draining) return;
            draining = true;
            var step = function () {
                var n = 0;
                while (pending.length && n < 8) {
                    var url = pending.shift();
                    if (!warmed[url]) {
                        warmed[url] = true;
                        try {
                            var img = new Image();
                            img.src = url;
                            warmedRefs.push(img);
                        } catch (e) {}
                    }
                    n++;
                }
                if (pending.length) setTimeout(step, 60);
                else draining = false;
            };
            setTimeout(step, 60);
        }

        function queueOnMarket() {
            try {
                if (typeof GameManager === "undefined" || !GameManager.company) return;
                if (typeof Platforms === "undefined" || typeof Platforms.getPlatformsOnMarket !== "function") return;
                var company = GameManager.company;
                var list = Platforms.getPlatformsOnMarket(company) || [];
                for (var i = 0; i < list.length; i++) {
                    var p = list[i];
                    if (!p) continue;
                    var url = null;
                    try { url = Platforms.getPlatformImage(p, company.currentWeek); } catch (e) {}
                    if (url && typeof url === "string" && !warmed[url]) pending.push(url);
                }
                if (pending.length) drain();
            } catch (e) {}
        }

        GDT.on(GDT.eventKeys.saves.loaded, function () { setTimeout(queueOnMarket, 2000); });
        GDT.on(GDT.eventKeys.saves.newGame, function () { setTimeout(queueOnMarket, 2000); });
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, queueOnMarket);
    })();

    // ── 6. Shadowed shapes drawn from a cache ─────────────────────────────
    (function () {
        if (typeof createjs === "undefined" || !createjs.Shape) return;
        // A bake reads the stage canvas back from the GPU twice (about 3 ms
        // each), so a check bakes at most BAKES_PER_CHECK shapes: TAG's 20
        // took one 200 ms stop at once.
        var CHECK_MS = 300, BAKES_PER_CHECK = 2, GIVE_UP_MS = 30000;
        var scratch = {}, keep = null, budget = 0;
        // A composite mode or filter changes how the shadow and the shape
        // combine with what is below, so those are never cached.
        function bakeable(o) {
            return ((o instanceof createjs.Shape && o.graphics) || o instanceof createjs.Text) && !o.compositeOperation && !o.filters;
        }
        // The object's own drawing, without its transform, alpha or shadow.
        function drawContent(o, ctx) {
            if (o instanceof createjs.Shape) o.graphics.draw(ctx);
            else o.draw(ctx, true);
        }
        // The drawing's commands and colors (a text's words and style); a
        // change means draw again.
        function sigOf(o) {
            if (o instanceof createjs.Text) {
                return [o.text, o.font, o.color, o.textAlign, o.textBaseline, o.maxWidth, o.outline, o.lineHeight, o.lineWidth].join("|");
            }
            var ins = o.graphics && o.graphics._instructions;
            if (!ins) return "";
            var s = ins.length + ":";
            for (var i = 0; i < ins.length; i++) {
                var p = ins[i].params;
                if (p) for (var j = 0; j < p.length; j++) s += (typeof p[j] === "object" ? (p[j] && p[j].join ? p[j].join("/") : "o") : p[j]) + ",";
                s += ";";
            }
            return s;
        }
        function shadowSig(sh) { return sh ? sh.color + "|" + sh.offsetX + "|" + sh.offsetY + "|" + sh.blur : ""; }
        // Screen pixels per unit of the shape's parent; the cache is drawn at
        // that scale so it maps 1:1 to the stage canvas.
        function parentScale(o) {
            try {
                var p = o.parent;
                if (!p || !p.getConcatenatedMatrix) return 1;
                var m = p.getConcatenatedMatrix(new createjs.Matrix2D());
                return Math.sqrt(m.a * m.a + m.b * m.b) || 1;
            } catch (e) { return 1; }
        }
        // The drawn pixels' box on a scratch canvas of `size` with the shape's
        // origin at `origin`; edge = the drawing reaches the canvas border.
        function scan(o, d, size, origin) {
            var c = scratch[size];
            if (!c) { c = scratch[size] = document.createElement("canvas"); c.width = c.height = size; }
            var ctx = c.getContext("2d");
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, size, size);
            ctx.setTransform(d, 0, 0, d, origin, origin);
            drawContent(o, ctx);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            var data = ctx.getImageData(0, 0, size, size).data;
            // A transparent pixel is all zeros, so one 32-bit read per pixel
            // finds the drawn ones; each row stops at its first and last.
            var u = data.buffer ? new Uint32Array(data.buffer, data.byteOffset || 0, size * size) : null;
            var on = u ? function (i) { return u[i] !== 0; } : function (i) { return data[i * 4 + 3] !== 0; };
            var minX = size, minY = size, maxX = -1, maxY = -1;
            for (var y = 0; y < size; y++) {
                var row = y * size, x = 0;
                while (x < size && !on(row + x)) x++;
                if (x === size) continue;
                if (x < minX) minX = x;
                x = size - 1;
                while (!on(row + x)) x--;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                maxY = y;
            }
            return { minX: minX, minY: minY, maxX: maxX, maxY: maxY, origin: origin,
                edge: maxX >= 0 && (minX === 0 || minY === 0 || maxX === size - 1 || maxY === size - 1) };
        }
        // The shape's drawn box in its own units, plus room for the shadow;
        // null when nothing is drawn or the drawing does not fit the scratch
        // canvas. A small scratch canvas is tried first (reading 1024x1024
        // pixels took 5-10 ms).
        function measure(o, d, sh) {
            var s = scan(o, d, 512, 128);
            if (s.edge) s = scan(o, d, 1024, 256);
            if (s.maxX < 0 || s.edge) return null;
            var pad = Math.ceil(2 * (sh.blur || 0) + Math.max(Math.abs(sh.offsetX || 0), Math.abs(sh.offsetY || 0)) + 2);
            return { x: (s.minX - pad - s.origin) / d, y: (s.minY - pad - s.origin) / d, w: (s.maxX - s.minX + 1 + 2 * pad) / d, h: (s.maxY - s.minY + 1 + 2 * pad) / d };
        }
        // The shape's transform on its stage canvas; null when the shape is
        // rotated, skewed or scaled itself (no 1:1 copy exists).
        function screenPos(o, d) {
            try {
                var m = o.getConcatenatedMatrix(new createjs.Matrix2D());
                if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || Math.abs(m.a - d) > 1e-3 || Math.abs(m.d - d) > 1e-3) return null;
                return m;
            } catch (e) { return null; }
        }
        function moved(o, k) {
            var m = screenPos(o, k.d);
            return !m || Math.abs(m.tx - k.tx) > 0.01 || Math.abs(m.ty - k.ty) > 0.01;
        }
        function blocked(o) { return o.__acNoBakeUntil && Date.now() < o.__acNoBakeUntil; }
        function block(o) { o.__acNoBakeUntil = Date.now() + GIVE_UP_MS; }
        // Counts a redraw or a return to the stage's own shadow; a shape that
        // does it three times in 10 s (the boost fire, a pulsing circle)
        // keeps its shadow for GIVE_UP_MS, since drawing it again every check
        // costs more than the shadow.
        function churned(o) {
            var now = Date.now();
            o.__acTimes = (o.__acTimes || []).filter(function (t) { return now - t < 10000; });
            o.__acTimes.push(now);
            return o.__acTimes.length >= 3;
        }
        // The alpha the stage draws the object with. Below 1 a cached copy
        // differs: drawn directly, a translucent shape lets its own shadow
        // show through.
        function drawnAlpha(o) {
            var a = 1;
            for (var p = o; p; p = p.parent) a *= (p.alpha === undefined ? 1 : p.alpha);
            return a;
        }
        // Draws the shape with its shadow and keeps the pixels. Returns false
        // when nothing was cached; the shadow then stays on the object.
        function bake(o, sh) {
            var d = parentScale(o);
            // Only a shape drawn 1:1 at full alpha has an exact copy; a scaled
            // or fading one is tried again at the next check.
            var m = screenPos(o, d);
            var stage = o.getStage ? o.getStage() : null;
            var cv = stage && stage.canvas;
            if (!m || !cv || drawnAlpha(o) < 0.999 || budget <= 0) return false;
            budget--;
            var b = measure(o, d, sh);
            if (!b) { block(o); stats.noFit++; return false; }
            // The cache's edges go on whole stage pixels and the drawing inside
            // it at the stage's fraction of a pixel, so the copy is never
            // resampled.
            var fx = m.tx - Math.floor(m.tx), fy = m.ty - Math.floor(m.ty);
            b.x -= fx / d; b.y -= fy / d; b.w += 1 / d; b.h += 1 / d;
            var sx = Math.round(m.tx + b.x * d), sy = Math.round(m.ty + b.y * d);
            var W = Math.ceil(b.w * d), H = Math.ceil(b.h * d);
            // Only the part on the canvas exists (TAG's status bar casts its
            // shadow above the top edge); the cache is drawn again if the
            // shape moves at all.
            var x0 = Math.max(0, sx), y0 = Math.max(0, sy);
            var cw = Math.min(cv.width, sx + W) - x0, ch = Math.min(cv.height, sy + H) - y0;
            if (cw <= 0 || ch <= 0) { block(o); return false; }
            // The shape is drawn on its own stage canvas and copied from there:
            // the game's canvases draw shadows on the GPU, a new canvas in
            // software, and the two blurs differ by up to 57 of 255 in alpha
            // at the edges. The covered pixels are put back before the next
            // frame, so nothing of this is ever shown.
            var sctx = cv.getContext("2d");
            if (!keep) keep = document.createElement("canvas");
            if (keep.width < cw) keep.width = cw;
            if (keep.height < ch) keep.height = ch;
            // drawImage at whole pixels and 1:1 copies pixels exactly
            // (getImageData/putImageData would round translucent ones).
            var kctx = keep.getContext("2d");
            kctx.setTransform(1, 0, 0, 1, 0, 0);
            kctx.clearRect(0, 0, cw, ch);
            kctx.drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
            try {
                sctx.save();
                try {
                    sctx.setTransform(1, 0, 0, 1, 0, 0);
                    sctx.globalAlpha = 1;
                    sctx.globalCompositeOperation = "source-over";
                    sctx.clearRect(x0, y0, cw, ch);
                    sctx.beginPath();
                    sctx.rect(x0, y0, cw, ch);
                    sctx.clip();
                    sctx.setTransform(m.a, m.b, m.c, m.d, m.tx, m.ty);
                    sctx.shadowColor = sh.color;
                    sctx.shadowOffsetX = sh.offsetX;
                    sctx.shadowOffsetY = sh.offsetY;
                    sctx.shadowBlur = sh.blur;
                    drawContent(o, sctx);
                } finally { sctx.restore(); }
                o.cache(b.x, b.y, b.w, b.h, d);
                var c = o.cacheCanvas, ctx = c.getContext("2d");
                ctx.setTransform(1, 0, 0, 1, 0, 0);
                ctx.clearRect(0, 0, c.width, c.height);
                ctx.drawImage(cv, x0, y0, cw, ch, x0 - sx, y0 - sy, cw, ch);
            } catch (e) {
                if (o.cacheCanvas) o.uncache();
                block(o);
                stats.noFit++;
                return false;
            } finally {
                sctx.save();
                sctx.setTransform(1, 0, 0, 1, 0, 0);
                sctx.globalAlpha = 1;
                sctx.globalCompositeOperation = "source-over";
                sctx.clearRect(x0, y0, cw, ch);
                sctx.drawImage(keep, 0, 0, cw, ch, x0, y0, cw, ch);
                sctx.restore();
            }
            o.__acBaked = { shadow: sh, shSig: shadowSig(sh), sig: sigOf(o), d: d, gfx: o.graphics, tx: m.tx, ty: m.ty };
            o.shadow = null;
            return true;
        }
        var stats = { baked: 0, redrawn: 0, gaveUp: 0, noFit: 0 };
        var enabled = true;
        // inCache: an ancestor is cached, so this object's shadow is already
        // inside that cache and is not drawn every frame (the vacation timers).
        function visit(o, inCache) {
            var k = o.__acBaked;
            if (k) {
                var sh = o.shadow || k.shadow;
                // Fading or given a composite mode: the stage draws the shadow
                // again until the shape stands still at full alpha.
                var back = !bakeable(o) || drawnAlpha(o) < 0.999;
                // The owner set a shadow again (TAG: shadow || new Shadow), or
                // the drawing, scale or position changed: draw it again.
                if (back || o.shadow || o.graphics !== k.gfx || shadowSig(sh) !== k.shSig || sigOf(o) !== k.sig || Math.abs(parentScale(o) - k.d) > 0.01 || moved(o, k)) {
                    o.uncache();
                    o.__acBaked = null;
                    o.__acSeen = null;
                    o.shadow = sh;
                    if (churned(o)) { block(o); stats.gaveUp++; }
                    else if (!back && bake(o, sh)) stats.redrawn++;
                }
            } else if (!inCache && bakeable(o) && o.shadow && !o.cacheCanvas && !blocked(o)) {
                // Only a drawing that stood unchanged since the last check is
                // cached; short-lived ones (effects) never are.
                var seen = sigOf(o) + "#" + shadowSig(o.shadow);
                if (o.__acSeen === seen) {
                    if (bake(o, o.shadow)) stats.baked++;
                } else {
                    o.__acSeen = seen;
                }
            }
            var cached = inCache || !!o.cacheCanvas;
            if (o.children) for (var i = 0; i < o.children.length; i++) visit(o.children[i], cached);
        }
        function eachStage(fn) {
            [CanvasManager, CanvasManager.leftScreen, CanvasManager.rightScreen].forEach(function (sc) {
                if (!sc) return;
                ["backgroundOverlayStage", "characterStage", "foregroundStage"].forEach(function (k) { if (sc[k]) fn(sc[k], false); });
            });
        }
        function unbake(o) {
            if (o.__acBaked) { var sh = o.shadow || o.__acBaked.shadow; o.uncache(); o.__acBaked = null; o.shadow = sh; }
            o.__acSeen = null;
            if (o.children) for (var i = 0; i < o.children.length; i++) unbake(o.children[i]);
        }
        function check() {
            if (!enabled || document.webkitHidden || typeof CanvasManager === "undefined") return;
            budget = BAKES_PER_CHECK;
            try { eachStage(visit); } catch (e) {}
        }
        setInterval(check, CHECK_MS);
        if (window.ACM) {
            ACM.bakeShadows = check;
            ACM.bakeShadowStats = function () { return stats; };
            // Diagnostics: ACM.shadowCache(false) puts every shadow back.
            ACM.shadowCache = function (on) {
                if (arguments.length) {
                    enabled = !!on;
                    if (!enabled && typeof CanvasManager !== "undefined") { try { eachStage(unbake); } catch (e) {} }
                }
                return enabled;
            };
        }
    })();
})();
