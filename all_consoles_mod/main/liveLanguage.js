// ******************************************************************************************
// FILE: liveLanguage.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// The language setting takes effect at once instead of after a restart.
//
// The game translates most of its texts once: the page's markup at start
// (Localization.processHtml), the names of its research items, genres,
// topics, missions, trainings and achievements where they are defined, and
// the captions on the canvas when the visuals are built. Changing the
// setting only stored the choice (GameManager.setPreferredLanguage). After
// that call a switch here:
//   1. loads the new table (Localization.setLanguage; translations.js adds
//      the mod's pairs) and drops the right-to-left stylesheet the game adds
//      for Arabic when another language is picked;
//   2. finds the English behind each text shown in the old language, from
//      the game's tables (Languages[lang].values, which hold TAG's too) and
//      the mod's (ACM.l10nTables), and puts the new language's text in its
//      place: in the registries above, in the page's text nodes and title,
//      placeholder and button attributes, in the canvas texts and in the
//      headers and buttons of queued notices;
//   3. translates the mod's own fields again from their English (the
//      ACM.l10n queue in main.js, topics.js).
// At mod.allLoaded the same swap, from the language to itself, runs over the
// Steam Workshop part of the mods window, whose markup the game translated
// before the mod's table existed.
// A text that maps to several English values with different translations
// takes the context the game's markup uses for it, then the one without a
// context. Studio, staff, game, engine, platform and rival names are never
// translated, and neither are notes or chat. Texts the game builds with
// numbers or names in them ("Week 3") change the next time they are built;
// text already written into the save (news, reviews) keeps its language.
// ******************************************************************************************

(function () {
    "use strict";
    var A = window.ACM = window.ACM || {};
    var CTX = "°°";
    var LETTER = /[A-Za-zÀ-￿]/;
    var TRIM = /^(\s*)([\s\S]*?)(\s*)$/;
    var FIELDS = ["name", "description", "categoryDisplayName", "title"];
    var TEXT_MAX = 4000;
    // Elements whose text is the player's own or a record of what was shown.
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1 };
    var SKIP_PART = /Chat|Notes|News/;
    var booted = false;

    function localize(v, c) {
        try { return c ? String(v).localize(c) : String(v).localize(); } catch (e) { return v; }
    }

    // ── English behind a shown text ──────────────────────────────────────────
    // "$" + translation -> [[English value, context], ...] for one language.
    function reverseOf(lang) {
        if (!lang || lang === "en") return null;
        var rev = {};
        var add = function (tr, value, comment) {
            if (typeof tr !== "string" || !tr || typeof value !== "string") return;
            var k = "$" + tr;
            (rev[k] || (rev[k] = [])).push([value, comment || ""]);
        };
        try {
            var L = typeof Languages !== "undefined" && Languages[lang];
            if (L && L.values) {
                for (var i = 0; i < L.values.length; i++) {
                    var v = L.values[i];
                    if (v) add(v.translation, v.value, v.comment);
                }
            }
        } catch (e) {}
        try {
            var T = A.l10nTables && A.l10nTables[lang];
            if (T) {
                for (var key in T) {
                    if (!T.hasOwnProperty(key)) continue;
                    var cut = key.indexOf(CTX);
                    add(T[key], cut < 0 ? key : key.slice(0, cut), cut < 0 ? "" : key.slice(cut + 2));
                }
            }
        } catch (e2) {}
        return rev;
    }

    // The context the game's markup gives each English text (ll:{X},lc:{Y}),
    // read once from the page's source file; null where one text has two.
    var markup = null;
    function markupContexts() {
        if (markup) return markup;
        markup = {};
        try {
            var path = decodeURIComponent(String(window.location.pathname || "")).replace(/^\/(?=[A-Za-z]:)/, "");
            var html = String(require("fs").readFileSync(path, "utf8"));
            var re = /ll:\{([^}]*)\}(,lc:\{([^}]*)\})?/g, m;
            while ((m = re.exec(html))) {
                var k = "$" + m[1], c = m[3] || "";
                if (!markup.hasOwnProperty(k)) markup[k] = c;
                else if (markup[k] !== c) markup[k] = null;
            }
        } catch (e) {}
        return markup;
    }
    function markupPrefer(v) {
        var c = markupContexts()["$" + v];
        return typeof c === "string" ? c : "";
    }

    // The English source of `s` (shown in the old language) and its text in
    // the new one. Candidates that all translate alike need no choice.
    function pick(rev, s, prefer) {
        var src = rev ? rev["$" + s] : null;
        if (!src || !src.length) src = [[s, prefer ? prefer(s) : ""]];
        var outs = [], same = true, i;
        for (i = 0; i < src.length; i++) {
            outs.push(localize(src[i][0], src[i][1]));
            if (outs[i] !== outs[0]) same = false;
        }
        var k = 0;
        if (!same) {
            k = -1;
            for (i = 0; i < src.length && k < 0; i++) if (prefer && src[i][1] && src[i][1] === prefer(src[i][0])) k = i;
            for (i = 0; i < src.length && k < 0; i++) if (!src[i][1]) k = i;
            if (k < 0) k = 0;
        }
        return { v: src[k][0], c: src[k][1], out: outs[k] };
    }

    function translatable(s) {
        return typeof s === "string" && s.length > 0 && s.length <= TEXT_MAX && LETTER.test(s);
    }

    // ── Names that are never translated ──────────────────────────────────────
    function guardSet() {
        var g = {};
        var add = function (s) { if (typeof s === "string" && s) g["$" + s.replace(/^\s+|\s+$/g, "")] = true; };
        var titles = function (list) { if (list) for (var i = 0; i < list.length; i++) if (list[i]) add(list[i].title); };
        try {
            var co = window.GameManager && GameManager.company;
            if (co) {
                add(co.name);
                (co.staff || []).forEach(function (s) { if (s) add(s.name); });
                titles(co.gameLog); titles(co.trashedGames);
                if (co.currentGame) add(co.currentGame.title);
                (co.engines || []).forEach(function (e) { if (e) add(e.name); });
                (co.licencedPlatforms || []).forEach(function (p) { if (p) add(p.name); });
            }
        } catch (e) {}
        try { (Platforms.allPlatforms || []).forEach(function (p) { if (p) add(p.name); }); } catch (e2) {}
        try {
            var rv = typeof window.acGetRivals === "function" ? window.acGetRivals() : [];
            (rv || []).forEach(function (r) { if (r) { add(r.name); titles(r.gameLog); } });
        } catch (e3) {}
        try {
            var peers = A.mp && typeof A.mp.getPeers === "function" ? A.mp.getPeers() : [];
            (peers || []).forEach(function (p) { if (p) { add(p.name); add(p.steam); } });
        } catch (e4) {}
        return g;
    }

    // ── Registries ───────────────────────────────────────────────────────────
    function queued() {
        var marks = [];
        var q = A._l10nQueue || [];
        for (var i = 0; i < q.length; i++) {
            if (!q[i] || !q[i].obj) continue;
            for (var f in q[i].en) if (q[i].en.hasOwnProperty(f)) marks.push([q[i].obj, f]);
        }
        return marks;
    }
    function isQueued(marks, o, f) {
        for (var i = 0; i < marks.length; i++) if (marks[i][0] === o && marks[i][1] === f) return true;
        return false;
    }

    // [object, preferred context] for every object whose texts the game
    // localized where it defined them.
    function registryObjects() {
        var list = [], seen = [];
        var add = function (o, ctx) {
            if (!o || typeof o !== "object" || seen.indexOf(o) >= 0) return;
            seen.push(o);
            list.push([o, ctx || ""]);
        };
        var addAll = function (arr, ctx) { if (arr && arr.length) for (var i = 0; i < arr.length; i++) add(arr[i], ctx); };
        try { addAll(GameGenre.getAll(), "genre"); } catch (e) {}
        try { addAll(Topics.topics, "game topic"); } catch (e) {}
        try { addAll(Research.getAllItems()); } catch (e) {}
        try { addAll(Research.SpecialItems); addAll(Research.BasicItems); addAll(Research.bigProjects); addAll(Research.StartEngineParts); } catch (e) {}
        try { addAll(Training.getAllTrainings()); } catch (e) {}
        try { addAll(Missions.getAllMissions()); } catch (e) {}
        try {
            for (var k in Achievements) {
                if (!Achievements.hasOwnProperty(k)) continue;
                var a = Achievements[k];
                if (a && typeof a === "object" && typeof a.id === "string" && (a.title || a.description)) add(a);
            }
        } catch (e) {}
        try {
            var co = window.GameManager && GameManager.company;
            if (co) {
                addAll(co.topics, "game topic");
                addAll(co.availableResearch); addAll(co.researchCompleted); addAll(co.features);
                (co.engines || []).forEach(function (en) { if (en) addAll(en.parts); });
                if (co.currentGame) addAll(co.currentGame.features);
            }
        } catch (e) {}
        return list;
    }

    // The English source is kept on the object (not enumerable, so saves and
    // copies never carry it), so a later switch does not guess again.
    function remember(o, f, v, c, out) {
        try {
            if (!o._acLangSrc) Object.defineProperty(o, "_acLangSrc", { value: {}, writable: true, configurable: true, enumerable: false });
            o._acLangSrc[f] = { v: v, c: c, out: out };
        } catch (e) {}
    }

    function registryPass(rev) {
        var n = 0, marks = queued(), list = registryObjects();
        for (var i = 0; i < list.length; i++) {
            var o = list[i][0], ctx = list[i][1];
            var prefer = ctx ? function (c) { return function () { return c; }; }(ctx) : null;
            for (var j = 0; j < FIELDS.length; j++) {
                var f = FIELDS[j], cur = o[f];
                if (!translatable(cur) || isQueued(marks, o, f)) continue;
                if (f === "name" && o.acNameEn) continue;
                var src = o._acLangSrc && o._acLangSrc[f];
                var r;
                if (src && src.out === cur) r = { v: src.v, c: src.c, out: localize(src.v, src.c) };
                else r = pick(rev, cur, prefer);
                remember(o, f, r.v, r.c, r.out);
                if (r.out !== cur) { o[f] = r.out; n++; }
            }
        }
        return n;
    }

    function modFields() {
        var n = 0;
        try {
            var q = A._l10nQueue || [];
            for (var i = 0; i < q.length; i++) { A._l10nApply(q[i]); n++; }
        } catch (e) {}
        try { if (typeof A.localizeTopicNames === "function") A.localizeTopicNames(); } catch (e2) {}
        return n;
    }

    // ── Page ─────────────────────────────────────────────────────────────────
    function skipped(el) {
        for (var d = 0; el && el.nodeType === 1 && d < 40; el = el.parentNode, d++) {
            if (SKIP_TAGS[el.nodeName] || el.isContentEditable) return true;
            if ((el.id && SKIP_PART.test(el.id)) || (typeof el.className === "string" && SKIP_PART.test(el.className))) return true;
        }
        return false;
    }

    function swapText(rev, guard, s) {
        if (!translatable(s) || guard["$" + s]) return null;
        var r = pick(rev, s, markupPrefer);
        return r.out !== s ? r.out : null;
    }

    function pagePass(rev, guard, under) {
        var n = 0, root = under || document.body;
        if (!root) return 0;
        var nodes = [], tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), node;
        while ((node = tw.nextNode())) nodes.push(node);
        for (var i = 0; i < nodes.length; i++) {
            node = nodes[i];
            var raw = node.nodeValue;
            if (!raw || !LETTER.test(raw)) continue;
            var m = TRIM.exec(raw);
            var out = swapText(rev, guard, m[2]);
            if (out === null || skipped(node.parentNode)) continue;
            node.nodeValue = m[1] + out + m[3];
            n++;
        }
        var els = root.querySelectorAll("[title], [placeholder], input[type=button], input[type=submit]");
        for (var j = 0; j < els.length; j++) {
            var el = els[j];
            if (skipped(el)) continue;
            ["title", "placeholder"].forEach(function (at) {
                var v = el.getAttribute(at);
                var o = v ? swapText(rev, guard, v) : null;
                if (o !== null) { el.setAttribute(at, o); n++; }
            });
            if (el.nodeName === "INPUT" && (el.type === "button" || el.type === "submit")) {
                var b = swapText(rev, guard, el.value);
                if (b !== null) { el.value = b; n++; }
            }
        }
        return n;
    }

    // ── Canvas ───────────────────────────────────────────────────────────────
    function canvasPass(rev, guard) {
        var n = 0;
        if (typeof createjs === "undefined" || typeof CanvasManager === "undefined") return 0;
        var fix = function (t) {
            var s = t.text;
            var out = swapText(rev, guard, s);
            if (out === null) return;
            // A text whose line width was set to its own width (the points
            // captions) keeps it fitted, or the longer word would wrap.
            var fitted = false;
            try { fitted = t.lineWidth > 0 && Math.abs(t.lineWidth - t.getMeasuredWidth()) < 1; } catch (e) {}
            t.text = out;
            if (fitted) try { t.lineWidth = t.getMeasuredWidth(); } catch (e2) {}
            // perf.js bakes its own caches again when the text changes.
            if (t.cacheCanvas && !t.__acBaked) try { t.updateCache(); } catch (e3) {}
            for (var p = t.parent, d = 0; p && d < 4; p = p.parent, d++) {
                if ("isInvalid" in p) p.isInvalid = true;
                if (p.cacheCanvas && !p.__acBaked) try { p.updateCache(); } catch (e4) {}
            }
            n++;
        };
        var visit = function (o, depth) {
            if (!o || depth > 40) return;
            if (o instanceof createjs.Text) fix(o);
            var ch = o.children;
            if (ch) for (var i = 0; i < ch.length; i++) visit(ch[i], depth + 1);
        };
        for (var k in CanvasManager) {
            try { if (CanvasManager[k] instanceof createjs.Stage) visit(CanvasManager[k], 0); } catch (e) {}
        }
        return n;
    }

    // ── Notices waiting to be shown ──────────────────────────────────────────
    // Headers in braces name the game's dialogs. The mod's notices keep their
    // English (_acHdrEn, _acBtnEn) and translate when shown.
    function noticePass(rev, guard) {
        var n = 0, co = window.GameManager && GameManager.company;
        if (!co) return 0;
        [co.notifications, co.activeNotifications].forEach(function (list) {
            if (!list) return;
            for (var i = 0; i < list.length; i++) {
                var x = list[i], o;
                if (!x) continue;
                if (typeof x.header === "string" && x.header.charAt(0) !== "{" && !x._acHdrEn) {
                    o = swapText(rev, guard, x.header);
                    if (o !== null) { x.header = o; n++; }
                }
                if (typeof x.buttonText === "string" && !x._acBtnEn) {
                    o = swapText(rev, guard, x.buttonText);
                    if (o !== null) { x.buttonText = o; n++; }
                }
                if (x.options && x.options.length) {
                    for (var j = 0; j < x.options.length; j++) {
                        o = swapText(rev, guard, x.options[j]);
                        if (o !== null) { x.options[j] = o; n++; }
                    }
                }
            }
        });
        return n;
    }

    // ── Settings panel ───────────────────────────────────────────────────────
    // The game's "Changes to the language setting require a restart." line
    // under the language list no longer holds.
    function hideRestartNote(root) {
        try {
            var sels = (root || document).querySelectorAll(".languageSelection");
            for (var i = 0; i < sels.length; i++) {
                for (var el = sels[i].nextElementSibling; el; el = el.nextElementSibling) {
                    if (el.nodeName !== "SMALL" || el.id) continue;
                    el.style.display = "none";
                    var br = el.nextElementSibling;
                    if (br && br.nodeName === "BR") br.style.display = "none";
                    break;
                }
            }
        } catch (e) {}
    }

    function syncRtl(lang) {
        try {
            var links = document.querySelectorAll("link[href$='rtl.css']");
            for (var i = 0; i < links.length; i++) {
                if (lang !== "arsa" || i > 0) links[i].parentNode.removeChild(links[i]);
            }
        } catch (e) {}
    }

    function refreshPanels(lang) {
        try {
            UI.showLocalizationCredits(lang, $("#localizationCredits"), $(".localizationDiscussion"));
            UI.showLocalizationCredits(lang, $("#localizationCreditsAudioHtml"), $(".localizationDiscussionAudioHtml"));
        } catch (e) {}
        try { if (typeof A.labelLanguages === "function") A.labelLanguages(); } catch (e2) {}
        hideRestartNote();
        try {
            if (window.VisualsManager && GameManager.company) {
                if (VisualsManager.gameStatusBar && VisualsManager.gameStatusBar.updateGameName) VisualsManager.gameStatusBar.updateGameName();
                VisualsManager.updatePoints();
            }
        } catch (e3) {}
    }

    // ── The switch ───────────────────────────────────────────────────────────
    var listeners = [];
    function switchLanguage(from, to) {
        var t0 = Date.now(), stats = { from: from, to: to };
        var step = function (name, fn) {
            try { stats[name] = fn(); }
            catch (e) {
                stats[name] = "failed";
                try {
                    if (typeof A.shareError === "function") {
                        A.shareError({ msg: "Language switch " + from + " -> " + to + ": " + name + " failed: " + (e && e.message || e), location: "liveLanguage.js", stack: String(e && e.stack || "") });
                    }
                } catch (e2) {}
            }
        };
        step("table", function () {
            Localization.setLanguage(to);
            if (typeof LanguageMgr !== "undefined") LanguageMgr.gameLanguage = to;
            syncRtl(to);
            return true;
        });
        var rev = reverseOf(from);
        var guard = guardSet();
        step("registry", function () { return registryPass(rev); });
        step("mod", modFields);
        step("page", function () { return pagePass(rev, guard); });
        step("canvas", function () { return canvasPass(rev, guard); });
        step("notices", function () { return noticePass(rev, guard); });
        step("panels", function () { refreshPanels(to); return true; });
        for (var i = 0; i < listeners.length; i++) {
            try { listeners[i](to, from); } catch (e) {}
        }
        stats.ms = Date.now() - t0;
        try { if (A.devLog) A.devLog.log("language", stats, true); } catch (e3) {}
        return stats;
    }

    function install() {
        try {
            if (typeof GameManager === "undefined" || typeof GameManager.setPreferredLanguage !== "function") return;
            var orig = GameManager.setPreferredLanguage;
            if (orig._acLive) return;
            var w = function (lang) {
                var before = null;
                try { before = GameManager.getPreferredLanguage(); } catch (e) {}
                var r = orig.apply(this, arguments);
                if (booted && before && lang && before !== lang) switchLanguage(before, lang);
                return r;
            };
            for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
            w._acLive = true;
            GameManager.setPreferredLanguage = w;
        } catch (e) {}
        try {
            var pop = UI.populateSettingsPanel;
            if (typeof pop === "function" && !pop._acLiveNote) {
                var wp = function (a) {
                    var r = pop.apply(this, arguments);
                    try { hideRestartNote(a && a[0] ? a[0] : undefined); } catch (e) {}
                    return r;
                };
                for (var p in pop) if (Object.prototype.hasOwnProperty.call(pop, p)) wp[p] = pop[p];
                wp._acLiveNote = true;
                UI.populateSettingsPanel = wp;
            }
        } catch (e2) {}
    }

    // ── Topic names in any language ──────────────────────────────────────────
    // Rival entries keep the topic's name as it was shown when they were
    // made, so after a switch (or a restart in another language) the name is
    // compared through its English.
    var topicIndex = null, topicIndexLangs = -1;
    function topicEnglish(s) {
        if (typeof s !== "string" || !s) return null;
        var count = 0;
        try { for (var c in Languages) if (Languages.hasOwnProperty(c)) count++; } catch (e) {}
        if (!topicIndex || topicIndexLangs !== count) {
            topicIndex = {};
            topicIndexLangs = count;
            var mod = {};
            try { (Topics.topics || []).forEach(function (t) { if (t && t.acNameEn) mod["$" + t.acNameEn] = true; }); } catch (e1) {}
            try {
                for (var L in Languages) {
                    if (!Languages.hasOwnProperty(L) || !Languages[L] || !Languages[L].values) continue;
                    var vals = Languages[L].values;
                    for (var i = 0; i < vals.length; i++) {
                        var v = vals[i];
                        if (!v || v.comment !== "game topic") continue;
                        topicIndex["$" + v.value] = v.value;
                        if (!topicIndex.hasOwnProperty("$" + v.translation)) topicIndex["$" + v.translation] = v.value;
                    }
                }
            } catch (e2) {}
            try {
                var tabs = A.l10nTables || {};
                for (var lang in tabs) {
                    if (!tabs.hasOwnProperty(lang)) continue;
                    for (var key in tabs[lang]) {
                        if (!tabs[lang].hasOwnProperty(key)) continue;
                        var en = key.split(CTX)[0];
                        if (!mod["$" + en]) continue;
                        topicIndex["$" + en] = en;
                        if (!topicIndex.hasOwnProperty("$" + tabs[lang][key])) topicIndex["$" + tabs[lang][key]] = en;
                    }
                }
            } catch (e3) {}
        }
        return topicIndex.hasOwnProperty("$" + s) ? topicIndex["$" + s] : null;
    }
    A.topicNameIs = function (t, name) {
        if (!t || typeof name !== "string" || !name) return false;
        var en = topicEnglish(name);
        if (!en) return false;
        var mine = t.acNameEn || (t._acLangSrc && t._acLangSrc.name && t._acLangSrc.name.v) || topicEnglish(t.name) || t.id;
        return en === mine;
    };

    // The game translates its markup before the mods load, so the mods window
    // shows English wherever the game's table lacks a text (the Steam Workshop
    // forms in Spanish) even when the mod's table has it. The same swap as a
    // switch, from the language to itself, changes only those texts: one the
    // game already translated maps back to its English and out again unchanged.
    // Only the tab buttons and the two Workshop forms: the list of installed
    // mods holds other mods' names, which must stay as they are.
    var START_ROOTS = ["modsPanelActions", "modsPanelUpload", "modsPanelUpdate"];
    function startPass() {
        var n = 0;
        try {
            var lang = GameManager.getPreferredLanguage();
            if (!lang || lang === "en") return 0;
            var rev = reverseOf(lang), guard = guardSet();
            for (var i = 0; i < START_ROOTS.length; i++) {
                var root = document.getElementById(START_ROOTS[i]);
                if (root) n += pagePass(rev, guard, root);
            }
        } catch (e) {}
        return n;
    }

    install();
    try {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            install();
            booted = true;
            hideRestartNote();
            startPass();
        });
    } catch (e) {}

    A.liveLanguage = {
        switchTo: function (to) {
            var from = GameManager.getPreferredLanguage();
            GameManager.setPreferredLanguage(to);
            return from;
        },
        onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); },
        pick: pick,
        reverseOf: reverseOf,
        run: switchLanguage,
        startPass: startPass
    };
})();
