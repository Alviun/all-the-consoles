// ******************************************************************************************
// FILE: modMakerUI.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// The Mod Maker window, opened from the main menu beside Mods. A list of the
// player's own mods, and an editor with the mod's content to the left, the
// form in the middle and what the game will show to the right. Files, the
// market model and the finished mod are in modMaker.js; colours for the four
// display modes in modMaker.css.
//
// A change is saved by the Save button, when the window closes, on the way
// back to the list, when the game closes, and four seconds after the last
// change or fifteen after the first.

(function () {
    "use strict";

    window.ACM = window.ACM || {};
    var WIN = "acMmWindow", BACK = "acMmBackdrop", W = 1180, H = 710, AUTOSAVE_MS = 4000, AUTOSAVE_MAX_MS = 15000, LAST_YEAR = 50;
    var GENRES = ["Action", "Adventure", "RPG", "Simulation", "Strategy", "Casual"], AUDIENCE = ["Young", "Everyone", "Mature"];
    var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    // The short names stand under the numbers, the long lists under the row.
    var TECH = [
        ["Atari", "Atari 2600, Intellivision, Vectrex"], ["NES", "NES, Commodore 64, Master System"], ["SNES", "SNES, Genesis, PlayStation, Nintendo 64"],
        ["Xbox", "Dreamcast, PlayStation 2, Xbox, Wii"], ["Wii U", "Xbox 360, PlayStation 3, Wii U"], ["Switch", "Xbox One, PlayStation 4, Switch"],
        ["PS5", "Xbox Series X, PlayStation 5, Switch 2"], ["Next", ""]
    ];
    // The effects by what they change, as the list shows them.
    var EFFECTS = [
        ["The studio", [["cash", "Cash"], ["fans", "Fans"], ["fansPct", "Fans in %"], ["rp", "Research points"], ["topic", "Learn a topic"]]],
        ["The game being made", [["hype", "Hype"], ["bugs", "Bugs"], ["design", "Design in %"], ["tech", "Technology in %"]]],
        ["Games on sale", [["sales", "Sales in %"]]]
    ];
    var IFS = [["fans", "Fans, at least"], ["cash", "Cash, at least"], ["cashMax", "Cash, at most"], ["games", "Games released, at least"], ["rating", "Has a game rated at least"],
        ["staff", "Staff, at least"], ["office", "Office°°condition"], ["genre", "Has made a game in the genre"], ["topic", "Has made a game about"], ["console", "Has made a game for"], ["making", "Is making a game right now"], ["selling", "Has a game on sale"]];
    var IF_START = { fans: 100000, cash: 1000000, cashMax: 50000, games: 5, rating: 9, staff: 4, office: 2, genre: "Action", making: "", selling: "" };
    var OFFICES = [[2, "The second office or later"], [3, "The third office or later"], [4, "The last office"]];
    var WAITS = [0, 1, 2, 3, 4, 6, 9, 12, 18, 24, 36, 48, 60];
    var S = null;

    function M() { return ACM.modMaker; }
    function L(s) { try { return s.localize(); } catch (e) { return s; } }
    function ctx(s, c) { try { return s.localize(c); } catch (e) { return s; } }
    // A text from a list above, whose meaning may stand after °°.
    function T(s) { var p = s.split("°°"); return p[1] ? ctx(p[0], p[1]) : L(s); }
    function click() { try { Sound.click(); } catch (e) {} }
    function el(cls, text, tag) {
        var d = document.createElement(tag || "div");
        if (cls) d.className = cls;
        if (text !== undefined && text !== null) d.textContent = text;
        return d;
    }
    function add(parent) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) parent.appendChild(arguments[i]); return parent; }
    function empty(d) { while (d.firstChild) d.removeChild(d.firstChild); return d; }
    // The game's own button classes, or TAG's.
    function paint(primary) {
        if ($("body").hasClass("acTagMod")) return " btn-tm-action btn-tm-action-" + (primary ? "primary" : "light");
        return primary ? " orangeButton" : " whiteButton";
    }
    function button(text, primary, fn) {
        var b = el("acMmBtn" + (primary ? " acMmPrimary" : "") + paint(primary), text);
        b.onclick = function () { click(); fn(); };
        return b;
    }
    // Takes something away: red, as the game's own delete buttons.
    function redButton(text, fn) {
        var b = button(text, false, fn);
        b.className = "acMmBtn acMmDanger" + ($("body").hasClass("acTagMod") ? " btn-tm-action btn-tm-action-danger" : " deleteButton");
        return b;
    }
    function link(text, fn) {
        var a = el("acMmLink", text);
        a.onclick = function () { click(); fn(); };
        return a;
    }
    function longNum(n) { try { return UI.getLongNumberString(n); } catch (e) { return String(n); } }
    function shortNum(n) { try { return UI.getShortNumberString(n); } catch (e) { return String(n); } }
    function dec(s) { try { return ACM.dec ? ACM.dec(s) : s; } catch (e) { return s; } }

    function parseNum(t) { return M().readNumber(t); }
    function trimNum(n) { return Math.abs(n) >= 1000 ? longNum(n) : dec(String(Math.round(n * 100) / 100)); }
    function weightSign(w) { return w >= 0.95 ? "+++" : w >= 0.85 ? "++" : w >= 0.75 ? "±" : w >= 0.65 ? "--" : "---"; }
    function weightClass(w) { return w >= 0.85 ? "acMmGood" : w >= 0.75 ? "acMmMuted" : "acMmBad"; }
    function monthText(dateStr) {
        var r = M().realMonth(dateStr);
        return ctx(MONTHS[r.m - 1], "short month") + " " + r.y;
    }
    function countText(p) {
        return L("Consoles: {0}").format(p.consoles.length) + (p.topics.length ? " • " + L("Topics: {0}").format(p.topics.length) : "") + " • " + L("Events: {0}").format(p.events.length);
    }

    // ── Window ──────────────────────────────────────────────────────────────
    function injectCss() {
        if (document.getElementById("acMmCss")) return;
        var l = document.createElement("link");
        l.id = "acMmCss"; l.rel = "stylesheet"; l.href = allconsoles2026_modPath + "/main/modMaker.css";
        document.head.appendChild(l);
    }
    function fit() {
        if (!S) return;
        var f = 1;
        try { if (ACM.getUiScale) f = ACM.getUiScale() || 1; } catch (e) {}
        f = Math.min(f, (window.innerWidth - 70) / W, (window.innerHeight - 64) / H);
        S.win.style.zoom = Math.max(0.5, f);
    }

    function open() {
        if (S || document.getElementById(WIN)) return;
        injectCss();
        S = { view: "list", p: null, kind: "", item: null, dirty: false, timer: null, error: "", said: {}, fresh: [] };
        S.back = el(); S.back.id = BACK;
        S.win = el(); S.win.id = WIN;
        S.win.style.width = W + "px"; S.win.style.height = H + "px";
        S.body = el("acMmBody"); S.foot = el("acMmFoot");
        add(S.win, el("acMmTitle", L("Mod Maker")), S.body, S.foot);
        try {
            var $x = $(UI.closeButtonTemplate).addClass("acMmClose");
            $x.on("click", function () { click(); close(); });
            S.win.appendChild($x[0]);
        } catch (e) {}
        add(document.body, S.back, S.win);
        fit();
        // Two frames, so that the closed state is drawn before it opens.
        var win = S.win;
        $(win).addClass("acMmShut");
        requestAnimationFrame(function () { requestAnimationFrame(function () { $(win).addClass("acMmOpen").removeClass("acMmShut"); }); });
        setTimeout(function () { $(win).removeClass("acMmOpen"); }, 400);
        document.addEventListener("keydown", onKey, true);
        document.addEventListener("keyup", stop, true);
        window.addEventListener("beforeunload", leave, true);
        window.addEventListener("unload", leave, true);
        window.addEventListener("contextmenu", eat, true);
        window.addEventListener("dragover", eat, true);
        window.addEventListener("drop", onDrop, true);
        window.addEventListener("resize", fit, false);
        M().noteUse("open");
        // Nothing made yet: straight to the first choice.
        if (M().list().length) showList(); else newMod();
    }
    function newMod() {
        var author = "";
        try { author = GDT.getDataStore("allconsoles2026").settings["modmaker-author"] || ""; } catch (e) {}
        // Several without a name of their own would look the same in the list.
        var name = L("My mod"), used = M().list().map(function (x) { return x.project ? x.project.name : ""; }), n = 1;
        while (used.indexOf(name) >= 0) name = L("My mod") + " " + (++n);
        edit(M().newProject(name, author));
    }
    function close() {
        if (!S) return;
        if (S.dirty) persist();
        // A change that could not be saved is not thrown away with the window.
        if (S.dirty && S.error && !S.leaving) {
            ask(L("This mod could not be saved: {0}").format(S.error), L("Close anyway"), function () { S.leaving = true; close(); }, L("Go back"));
            return;
        }
        clearTimeout(S.timer);
        document.removeEventListener("keydown", onKey, true);
        document.removeEventListener("keyup", stop, true);
        window.removeEventListener("beforeunload", leave, true);
        window.removeEventListener("unload", leave, true);
        window.removeEventListener("contextmenu", eat, true);
        window.removeEventListener("dragover", eat, true);
        window.removeEventListener("drop", onDrop, true);
        window.removeEventListener("resize", fit, false);
        [S.win, S.back].forEach(function (d) { if (d.parentNode) d.parentNode.removeChild(d); });
        S = null;
        // The statistics report goes out from the menu too: a player can make a
        // mod without playing.
        try { M().noteUse(""); ACM.playStats.soon(); } catch (e) {}
    }
    // Keys typed here stay out of the game's own handlers; ESC closes the
    // question, else the window.
    function onKey(e) {
        if (!S) return;
        e.stopPropagation();
        if (e.keyCode !== 27) return;
        e.preventDefault();
        if (S.ask) { S.ask(); return; }
        close();
    }
    // The game scrolls the office on arrow keys, also from a text area.
    function stop(e) { e.stopPropagation(); }
    function leave() { try { if (S && S.dirty && S.p) M().save(S.p); } catch (e) {} }
    function eat(e) { e.preventDefault(); e.stopPropagation(); }
    // A picture dropped on the window is used for the open console or event.
    // Without this the page would navigate to the dropped file.
    function onDrop(e) {
        eat(e);
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f && f.path && S && S.view === "edit" && S.item) takePicture(f.path);
    }

    // A question or message over the window. no is optional.
    function ask(text, yes, fn, no, red) {
        if (S.ask) S.ask();
        var cover = el("acMmAsk"), box = el("acMmAskBox"), row = el("acMmAskRow");
        function done() { if (cover.parentNode) cover.parentNode.removeChild(cover); if (S) S.ask = null; }
        function go() { done(); if (fn) fn(); }
        add(box, el("acMmAskText", text), row);
        if (no) add(row, button(no, false, done));
        add(row, red ? redButton(yes, go) : button(yes, true, go));
        add(S.win, add(cover, box));
        S.ask = done;
    }

    // ── Saving ──────────────────────────────────────────────────────────────
    function touch() {
        if (!S.dirty) S.since = Date.now();
        S.dirty = true;
        clearTimeout(S.timer);
        S.timer = setTimeout(function () { if (S && S.dirty) persist(); }, Math.max(0, Math.min(AUTOSAVE_MS, S.since + AUTOSAVE_MAX_MS - Date.now())));
        status();
    }
    function persist(cb) {
        clearTimeout(S.timer);
        var p = S.p;
        S.error = M().save(p);
        if (!S.error) S.dirty = false;
        status();
        if (S.error) { if (cb) cb(false); return; }
        try { if (p.author.trim()) { var st = GDT.getDataStore("allconsoles2026").settings; if (st["modmaker-author"] !== p.author.trim()) { st["modmaker-author"] = p.author.trim(); DataStore.saveSettings(); } } } catch (e) {}
        M().drawCover(p, function () { if (cb) cb(true); });
    }
    function status() {
        if (!S || !S.status) return;
        var open = S.dirty || !S.p._dir;
        S.status.className = "acMmStatus " + (S.error ? "acMmBad" : open ? "acMmMuted" : "acMmGood");
        S.status.textContent = S.error ? L("Could not save") : open ? L("Not saved yet") : "✓ " + L("Saved");
        S.status.title = S.error || "";
        if (S.where) S.where.textContent = S.p._dir && !S.error ? L("Saved on your computer. Open it again any time and add more.") : L("Save keeps your mod on this computer. Open it again any time and add more.");
    }

    // ── The list ────────────────────────────────────────────────────────────
    function editedText(t) {
        var d = new Date(t), now = new Date();
        if (d.toDateString() === now.toDateString()) return L("Edited today");
        var s = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
        return L("Edited {0}").format(s);
    }
    function firstPicture(p) {
        var out = "";
        M().pictured(p).some(function (x) { out = M().pictureUrl(p, x.img); return !!out; });
        return out || "./images/mod-image.png";
    }
    function img(src, cls) { var i = el(cls, null, "img"); i.src = src; return i; }

    function showList() {
        S.view = "list"; S.p = S.item = S.status = null; S.kind = ""; S.error = ""; S.dirty = false;
        empty(S.body); empty(S.foot);
        var box = el("acMmPane acMmList"), all = M().list();
        if (!all.length) add(box, el("acMmEmpty", L("No mods yet. Make your own consoles, topics and events, and play them right away.")));
        all.forEach(function (x) {
            var row = el("acMmCard acMmMod");
            if (!x.project) {
                add(row, img("./images/mod-image.png", "acMmModPic"), add(el("acMmModName"), el("acMmBig", x.name), el("acMmBad", L("This mod cannot be read."))));
                add(box, row);
                return;
            }
            var p = x.project, name = p.name.trim() || L("My mod");
            add(row, img(firstPicture(p), "acMmModPic"), add(el("acMmModName"), el("acMmBig", name), el(null, countText(p))),
                add(el("acMmModWhen acMmMuted"), el(null, editedText(p.edited)), el(null, p.ws ? L("On the Workshop") : L("Only on this computer"))),
                button(L("Copy"), false, function () {
                    var c = M().copy(p, L("{0} (copy)").format(name)), err = M().save(c);
                    if (err) { ask(L("This mod could not be saved: {0}").format(err), "OK"); return; }
                    M().drawCover(c, function () { if (S && S.view === "list") showList(); });
                }),
                redButton(L("Delete"), function () {
                    ask(L("Delete {0}? It is removed from this computer for good.").format(name), L("Delete"), function () {
                        var err = M().remove(x.dir, p.id);
                        showList();
                        if (err) ask(L("It could not be deleted: {0}").format(err), "OK");
                    }, L("Keep it"), true);
                }),
                button(L("Open"), true, function () { edit(p); }));
            row.ondblclick = function (e) { if (!/acMmBtn/.test(e.target.className)) edit(p); };
            add(box, row);
        });
        add(S.body, box);
        add(S.foot, el("acMmFootText acMmMuted", L("Your mods are saved on this computer. Open one to carry on where you left off.")),
            button("+ " + L("New mod"), true, newMod));
    }

    // ── The editor ──────────────────────────────────────────────────────────
    function edit(p) {
        S.view = "edit"; S.p = p; S.dirty = false; S.error = "";
        empty(S.body); empty(S.foot);
        S.nav = el("acMmPane acMmNav"); S.form = el("acMmForm"); S.pv = el("acMmPane acMmPreview");
        add(S.body, S.nav, S.form, S.pv);
        S.where = el("acMmFootText acMmMuted");
        add(S.foot, S.where,
            button(L("Put on Workshop"), false, workshop), button(L("Try it"), false, tryIt),
            button(L("Save"), true, function () { persist(function (ok) { if (!ok && S) ask(L("This mod could not be saved: {0}").format(S.error), "OK"); }); }));
        if (p.consoles.length) select("console", p.consoles[0]);
        else if (p.topics.length) select("topic", p.topics[0]);
        else if (p.events.length) select("event", p.events[0]);
        else select("start", null);
    }
    function select(kind, item) {
        S.kind = kind; S.item = item; S.play = null;
        // The start page has nothing to show in the game and takes the room.
        S.pv.style.display = kind === "start" ? "none" : "";
        drawNav(); drawForm(); drawPreview();
        S.form.scrollTop = 0;
    }
    // Every change to the open item ends here.
    function changed() { S.play = null; touch(); S.fresh.forEach(function (fn) { fn(); }); drawNav(); drawPreview(); }
    // A new item goes into the mod and is opened for its name.
    function added(kind, list, x) { list.push(x); touch(); select(kind, x); focusFirst(); }
    function addConsole() {
        var c = M().newConsole(), last = S.p.consoles[S.p.consoles.length - 1];
        if (last) c.company = last.company;
        added("console", S.p.consoles, c);
    }
    function addTopic() { added("topic", S.p.topics, M().newTopic()); }
    function addEvent() { added("event", S.p.events, M().newEvent()); }

    function drawNav() {
        var p = S.p, top = S.nav.scrollTop;
        empty(S.nav);
        S.status = el("acMmStatus");
        add(S.nav, link("‹ " + L("My mods"), function () {
            if (S.dirty) persist();
            if (S.error) { ask(L("This mod could not be saved: {0}").format(S.error), L("Close anyway"), showList, L("Go back")); return; }
            showList();
        }), el("acMmModTitle", p.name.trim() || L("My mod")), S.status);
        status();
        function item(kind, x, name, pic) {
            var d = el("acMmCard acMmItem" + (S.kind === kind && S.item === x ? " acMmOn" : ""));
            if (pic) add(d, img(pic, "acMmItemPic"));
            add(d, el("acMmItemName", name));
            if (x && M().problemsOf(kind, x, p).stop.length) { var bang = el("acMmBang", "!"); bang.title = L("Not in the mod yet"); add(d, bang); }
            d.onclick = function () { click(); select(kind, x); };
            add(S.nav, d);
        }
        item("about", null, L("About the mod"));
        add(S.nav, el("acMmHead", L("Consoles")));
        p.consoles.forEach(function (c) { item("console", c, c.name.trim() || L("New console"), M().pictureUrl(p, c.img) || "./images/mod-image.png"); });
        if (p.consoles.length < M().MAX_CONSOLES) add(S.nav, link("+ " + L("New console"), addConsole));
        add(S.nav, el("acMmHead", L("Topics")));
        p.topics.forEach(function (t) { item("topic", t, t.name.trim() || L("New topic"), M().pictureUrl(p, t.img)); });
        if (p.topics.length < M().MAX_TOPICS) add(S.nav, link("+ " + L("New topic"), addTopic));
        add(S.nav, el("acMmHead", L("Events")));
        // One that only follows another event is marked as such.
        p.events.forEach(function (e) { item("event", e, (e.when === "after" ? "↳ " : "") + eventName(e), M().pictureUrl(p, e.img)); });
        if (p.events.length < M().MAX_EVENTS) add(S.nav, link("+ " + L("New event"), addEvent), link("+ " + L("From an example"), function () { select("start", null); }));
        S.nav.scrollTop = top;
    }
    function eventName(e) { return e.title.trim() || L("New event"); }
    function focusFirst() { try { S.form.querySelector("input[type=text]").focus(); } catch (e) {} }

    // ── Form parts ──────────────────────────────────────────────────────────
    function row(label, high) {
        var r = el("acMmRow" + (high ? " acMmRowTop" : "")), box = el("acMmField");
        add(r, el("acMmLabel", label), box);
        add(S.form, r);
        return box;
    }
    function textIn(box, value, max, fn, hint) {
        var i = el("acMmIn", null, "input");
        i.type = "text"; i.value = value; i.maxLength = max; i.spellcheck = false;
        if (hint) i.placeholder = hint;
        i.oninput = function () { fn(i.value); };
        add(box, i);
        return i;
    }
    function areaIn(box, value, max, rows, fn, hint) {
        var t = el("acMmIn acMmArea", null, "textarea");
        t.value = value; t.maxLength = max; t.rows = rows; t.spellcheck = false;
        if (hint) t.placeholder = hint;
        t.oninput = function () { fn(t.value); };
        add(box, t);
        return t;
    }
    // An option whose second part is a list is a group with a heading.
    function selectIn(box, options, value, fn, cls) {
        var s = el("acMmIn acMmSelect" + (cls ? " " + cls : ""), null, "select");
        function put(to, o) {
            if (o[1] instanceof Array) { var g = el(null, null, "optgroup"); g.label = o[0]; o[1].forEach(function (x) { put(g, x); }); add(to, g); return; }
            var op = el(null, o[1], "option"); op.value = o[0]; add(to, op);
        }
        options.forEach(function (o) { put(s, o); });
        s.value = String(value);
        s.onchange = function () { fn(s.value); };
        add(box, s);
        return s;
    }
    // Year, month and week as in the game, the real month small beside them.
    function dateIn(box, value, fn, never) {
        var parts = (value || "10/1/1").split("/").map(Number), years = [], months = [], weeks = [], i;
        if (never) years.push(["", ctx("Never", "leaves the market")]);
        for (i = 0; i <= LAST_YEAR; i++) years.push([i, L("Year {0}").format(i)]);
        for (i = 1; i <= 12; i++) months.push([i, L("Month {0}").format(i)]);
        for (i = 1; i <= 4; i++) weeks.push([i, L("Week {0}").format(i)]);
        var hint = el("acMmHint acMmMuted");
        function out() {
            var off = y.value === "", d = off ? "" : y.value + "/" + m.value + "/" + w.value;
            m.style.visibility = w.style.visibility = off ? "hidden" : "visible";
            hint.textContent = d ? monthText(d) : "";
            return d;
        }
        var y = selectIn(box, years, value ? parts[0] : never ? "" : parts[0], function () { fn(out()); }, "acMmYear");
        var m = selectIn(box, months, parts[1], function () { fn(out()); }, "acMmMonth");
        var w = selectIn(box, weeks, parts[2], function () { fn(out()); }, "acMmWeek");
        add(box, hint);
        out();
    }
    // For the open item, or a part of it that has a picture of its own.
    function takePicture(file, part) {
        var item = S.item, x = part || item, p = S.p;
        M().importPicture(p, file, function (err, name) {
            if (!S || S.p !== p) return;
            if (err) { ask(L("The game cannot read that picture. Use a PNG or JPG file."), "OK"); return; }
            x.img = name; x.imgName = String(file).replace(/\\/g, "/").split("/").pop().substr(0, 120);
            changed();
            if (S.item === item) drawForm();
        }, p.topics.indexOf(x) >= 0);
    }
    function pictureIn(box, part) {
        var x = part || S.item, file = el("acMmFile", null, "input");
        file.type = "file"; file.setAttribute("accept", ".png,.jpg,.jpeg,.gif,.bmp,.webp");
        file.onchange = function () {
            var f = file.files && file.files[0], path = (f && f.path) || file.value;
            file.value = "";
            if (path) takePicture(path, part);
        };
        add(box, button(L("Choose a picture"), false, function () { file.click(); }), file, el("acMmHint acMmMuted acMmClip", x.img ? x.imgName : ""));
        if (x.img) add(box, button(L("Remove"), false, function () { x.img = ""; x.imgName = ""; changed(); drawForm(); }));
    }
    function chips(box, names, context, list) {
        var wrap = el("acMmChips");
        names.forEach(function (n, i) {
            var c = el("acMmChip"), sign = el();
            function draw() { sign.textContent = weightSign(list[i]); sign.className = "acMmSign " + weightClass(list[i]); }
            add(c, add(el("acMmChipIn"), el("acMmChipName", ctx(n, context)), sign));
            c.title = L("Click to change");
            c.onclick = function () {
                click();
                list[i] = list[i] >= 0.95 ? 0.6 : Math.round((list[i] + 0.1) * 10) / 10;
                draw(); changed();
            };
            draw();
            add(wrap, c);
        });
        add(box, wrap);
    }
    // The line above the form: a copy of the item, or away with it.
    function itemLine(text, list, kind) {
        var box = el("acMmRemove"), x = S.item, most = { console: M().MAX_CONSOLES, topic: M().MAX_TOPICS, event: M().MAX_EVENTS }[kind];
        if (list.length < most) add(box, button(L("Make a copy"), false, function () {
            added(kind, list, M().twin(kind, x, M().copyName(kind, x, list, L)));
        }));
        add(box, redButton(text, function () {
            var name = kind === "console" ? x.name.trim() || L("New console") : kind === "topic" ? x.name.trim() || L("New topic") : eventName(x);
            var text = L("Remove {0} from the mod?").format(name);
            // Without it the game cannot load a save that uses it.
            if (kind !== "event" && (S.p.ws || M().isOn(S.p))) text += (/[。！？]$/.test(text) ? "" : " ") + L("Saved games that use it may no longer load.");
            ask(text, L("Remove"), function () {
                list.splice(list.indexOf(x), 1);
                M().unlink(S.p, x.id);
                touch();
                if (list.length) select(kind, list[list.length - 1]); else select(S.p.consoles.length || S.p.topics.length || S.p.events.length ? "about" : "start", null);
            }, L("Keep it"), true);
        }));
        add(S.form, box);
    }

    // The form is built again after a change that adds or removes rows; it
    // stays where it was scrolled to.
    function drawForm() {
        var top = S.form.scrollTop;
        empty(S.form);
        S.said = {}; S.fresh = [];
        ({ start: formStart, about: formAbout, console: formConsole, topic: formTopic, event: formEvent })[S.kind](S.item);
        S.form.scrollTop = top;
    }
    // Where a mod begins: what to make, or a finished event to change.
    function formStart() {
        var cards = el("acMmStartCards"), p = S.p;
        // Later both are under About the mod.
        if (!p.consoles.length && !p.topics.length && !p.events.length) {
            var who = add(S.form, el("acMmLine acMmStartName")).lastChild;
            add(who, el("acMmInLabel", L("Name")));
            textIn(who, p.name, 60, function (v) { p.name = v; changed(); });
            add(who, el("acMmInLabel", L("Made by")));
            textIn(who, p.author, 60, function (v) { p.author = v; changed(); }, L("Your name, shown in the mod list"));
        }
        add(S.form, el("acMmStartHead", L("What do you want to make?")), cards);
        [["Event", "Something happens in the studio, and the player chooses what to do.", addEvent, p.events.length < M().MAX_EVENTS],
            ["Console", "A platform of your own, with its own sales and prices.", addConsole, p.consoles.length < M().MAX_CONSOLES],
            ["Topic", "Something new to make games about.", addTopic, p.topics.length < M().MAX_TOPICS]].forEach(function (c) {
            if (!c[3]) return;
            var d = add(el("acMmStartCard"), el("acMmBig", "+ " + ctx(c[0], "mod maker")), el("acMmStartText", L(c[1])));
            d.onclick = function () { click(); c[2](); };
            add(cards, d);
        });
        if (p.events.length + 2 > M().MAX_EVENTS) return;
        add(S.form, el("acMmStartHead", L("Or start from a finished event and change what you like")));
        M().EXAMPLES.forEach(function (x, i) {
            var d = add(el("acMmExample"), add(el("acMmGrow"), el("acMmExampleName", L(x[0].title)), el("acMmExampleText acMmMuted", L(x[0].text))));
            d.onclick = function () {
                click();
                M().noteUse("ex" + i);
                var list = M().example(i, L);
                list.forEach(function (e) { p.events.push(e); });
                touch(); select("event", list[0]);
            };
            add(S.form, d);
        });
    }
    function formAbout() {
        var p = S.p;
        textIn(row(L("Name")), p.name, 60, function (v) { p.name = v; changed(); });
        textIn(row(L("Made by")), p.author, 60, function (v) { p.author = v; changed(); }, L("Your name, shown in the mod list"));
        areaIn(row(L("About it"), true), p.description, 2000, 8, function (v) { p.description = v; changed(); }, L("What is in the mod?"));
    }
    function formConsole(c) {
        itemLine(L("Remove this console"), S.p.consoles, "console");
        textIn(row(L("Name")), c.name, 60, function (v) { c.name = v; changed(); });
        textIn(row(L("Made by")), c.company, 60, function (v) { c.company = v; changed(); });
        pictureIn(row(L("Picture")));
        dateIn(row(L("Comes out")), c.pub, function (d) { c.pub = d; changed(); });
        dateIn(row(L("Leaves")), c.ret, function (d) {
            // Its closing news comes and goes with the date.
            var other = !d !== !c.ret;
            c.ret = d; changed();
            if (other) drawForm();
        }, true);
        // Beside the field stands how the number was read, so "5 mil" or
        // "1.500" shows what it became before the field is left.
        var soldRow = row(L("Units sold")), read = el("acMmHint acMmMuted acMmRead");
        var units = textIn(soldRow, c.units ? longNum(c.units) : "", 40, function (v) {
            var n = parseNum(v), good = n !== null && n >= 1000;
            units.className = "acMmIn" + (good || !v.trim() ? "" : " acMmWrong");
            c.units = good ? Math.round(Math.min(1e9, n)) : 0;
            read.textContent = n === null || n < 0 || longNum(Math.round(n)) === v.trim() ? "" : "= " + longNum(good ? c.units : Math.round(n * 100) / 100);
            changed();
        }, L("For example 5,000,000 or 5M"));
        add(soldRow, read);
        units.onblur = function () { if (c.units) { units.value = longNum(c.units); units.className = "acMmIn"; read.textContent = ""; } };
        techIn(c);
        chips(row(L("Genres"), true), GENRES, "genre", c.genres);
        chips(row(L("Audience"), true), AUDIENCE, "audience category", c.audience);
        areaIn(row(L("Release news"), true), c.news, 1500, 2, function (v) { c.news = v; changed(); }, L("What the news says when it comes out (optional)"));
        if (c.ret) areaIn(row(L("Closing news"), true), c.farewell, 1500, 2, function (v) { c.farewell = v; changed(); }, L("What the news says when it leaves the market (optional)"));
        if (c.model) {
            var m = c.model, box = el("acMmPane acMmAnswer acMmModel"), head = el("acMmLine");
            add(row(L("New model"), true), add(el("acMmStack"), box));
            dateIn(head, m.date, function (d) { m.date = d; changed(); });
            add(box, head);
            pictureIn(add(box, el("acMmLine")).lastChild, m);
            techIn(m, box);
            add(box, button(L("Remove the new model"), false, function () { c.model = null; changed(); drawForm(); }));
        } else add(row(L("New model")), link("+ " + L("Add a new model"), function () { c.model = M().newModel(c); changed(); drawForm(); }));
        add(S.form, el("acMmTip acMmMuted", L("Dates follow a 30-year game. Longer games stretch them.")));
    }
    // Tech levels 1 to 8 as cells; x is the console or its newer model.
    function techIn(x, into) {
        var line = el("acMmTech"), like = el("acMmLike acMmMuted"), cells = [];
        function drawTech() {
            cells.forEach(function (d, i) { d.className = "acMmTechCell" + (i + 1 === x.tl ? " acMmOn" : ""); });
            like.textContent = x.tl === 8 ? L("For consoles after 2027") : L("Like {0}").format(TECH[x.tl - 1][1]);
        }
        TECH.forEach(function (t, i) {
            var d = add(el(), el("acMmTechNum", String(i + 1)), el("acMmTechName", i === 7 ? ctx("Next", "tech level") : t[0]));
            d.onclick = function () { click(); x.tl = i + 1; drawTech(); changed(); };
            cells.push(d); add(line, d);
        });
        add(into || row(L("Tech level"), true), add(el("acMmStack"), line, like));
        drawTech();
    }
    function formTopic(t) {
        itemLine(L("Remove this topic"), S.p.topics, "topic");
        textIn(row(L("Name")), t.name, 40, function (v) { t.name = v; changed(); });
        pictureIn(row(L("Picture")));
        chips(row(L("Genres"), true), GENRES, "genre", t.genres);
        chips(row(L("Audience"), true), AUDIENCE, "audience category", t.audience);
        add(S.form, el("acMmTip acMmMuted", L("Players learn it like the game's own topics: at the start or through research.")));
    }
    function formEvent(e) {
        itemLine(L("Remove this event"), S.p.events, "event");
        textIn(row(L("Title")), e.title, 80, function (v) { e.title = v; changed(); }, L("What has happened?"));
        areaIn(row(ctx("Text", "event text"), true), e.text, 1500, 4, function (v) { e.text = v; changed(); }, L("Tell the player about it. The answers below are what they can do."));
        pictureIn(row(L("Picture")));
        selectIn(row(L("Happens")), [["date", L("On a date")], ["random", L("Some time between two dates")], ["fits", L("When its conditions fit")], ["console", L("After one of your consoles")], ["after", L("After an answer in another event")]],
            e.when, function (v) { e.when = v; if (v === "console" && !e.cid && S.p.consoles.length) e.cid = S.p.consoles[0].id; changed(); drawForm(); }, "acMmWhen");
        if (e.when === "console") {
            if (S.p.consoles.length) {
                selectIn(row(""), consoleNames(S.p.consoles, !e.cid), e.cid, function (v) { e.cid = v; changed(); }, "acMmWhen");
                waitIn(row(""), e, "months", true);
            } else add(row(""), el("acMmHint acMmMuted acMmWrap", L("Make a console in this mod first.")));
        } else if (e.when === "after") {
            var led = M().leadersOf(S.p, e);
            add(row(""), el("acMmHint acMmMuted acMmWrap", led.length ? L("Comes after: {0}").format(led.map(eventName).join(", ")) : L("Pick this event under Then in an answer of another event.")));
        } else {
            dateIn(row(e.when === "date" ? "" : ctx("From", "date")), e.date, function (d) { e.date = d; changed(); });
            if (e.when === "random") dateIn(row(ctx("Until", "date")), e.until, function (d) { e.until = d; changed(); });
            add(S.form, el("acMmTip acMmDateTip acMmMuted", L("Dates follow a 30-year game. Longer games stretch them.")));
        }
        var ifs = el("acMmStack");
        add(row(L("Only if"), true), ifs);
        e.ifs.forEach(function (c, i) { condition(ifs, e, c, i); });
        if (e.ifs.length && e.when !== "fits") add(ifs, el("acMmHint acMmMuted acMmWrap", L("It waits at most a year for its conditions.")));
        if (e.ifs.length < M().MAX_IFS) add(ifs, link("+ " + L("Condition"), function () { e.ifs.push({ k: "fans", v: IF_START.fans }); changed(); drawForm(); }));
        var box = el("acMmStack");
        add(row(L("Answers"), true), box);
        e.answers.forEach(function (a, i) { answer(box, e, a, i); });
        if (e.answers.length < M().MAX_ANSWERS) add(box, link("+ " + L("New answer"), function () { e.answers.push(M().newAnswer()); changed(); drawForm(); }));
    }
    function consoleNames(list, none) {
        return (none ? [["", "..."]] : []).concat(list.map(function (c) { return [c.id, c.name.trim() || L("New console")]; }));
    }
    function byName(list) { return list.sort(function (a, b) { return a.name < b.name ? -1 : 1; }).map(function (x) { return [x.id, x.name]; }); }
    function topicNames() { return S.p.topics.map(function (t) { return [t.id, t.name.trim() || L("New topic")]; }).concat(byName(M().gameTopics())); }
    // Months until something happens, as steps; a value from the file that is
    // not one of them is kept as its own step.
    function waitIn(box, x, key, after) {
        var steps = WAITS.slice();
        if (steps.indexOf(x[key]) < 0) { steps.push(x[key]); steps.sort(function (a, b) { return a - b; }); }
        return selectIn(box, steps.map(function (n) { return [n, n ? L("Months later: {0}").format(n) : after ? L("The day it comes out") : L("Right away")]; }), x[key], function (v) { x[key] = +v; changed(); }, "acMmWait");
    }
    // One condition: what, and under it how much or which.
    function condition(parent, e, c, i) {
        var box = el("acMmPane acMmAnswer"), line = el("acMmLine"), type = M().IFS[c.k];
        selectIn(line, IFS.map(function (x) { return [x[0], T(x[1])]; }), c.k, function (k) {
            c.k = k;
            c.v = k === "topic" ? (S.p.topics[0] || M().gameTopics()[0] || { id: "" }).id : k === "console" ? (S.p.consoles[0] || M().gameConsoles()[0] || { id: "" }).id : IF_START[k];
            changed(); drawForm();
        }, "acMmWide");
        add(line, cross(function () { e.ifs.splice(i, 1); changed(); drawForm(); }));
        add(box, line);
        if (type) { line = el("acMmLine"); add(box, line); }
        if (type === "num" || type === "rating") {
            var inp = textIn(line, trimNum(c.v), 16, function (v) {
                var n = parseNum(v), max = type === "rating" ? 10 : 1e12;
                inp.className = "acMmIn acMmFxValue" + (n === null || n < 0 ? " acMmWrong" : "");
                if (n !== null && n >= 0) { c.v = Math.round(Math.min(max, n)); changed(); }
            });
            inp.className = "acMmIn acMmFxValue";
            inp.onblur = function () { inp.value = trimNum(c.v); inp.className = "acMmIn acMmFxValue"; };
        } else if (type === "office") selectIn(line, OFFICES.map(function (o) { return [o[0], L(o[1])]; }), c.v, function (v) { c.v = +v; changed(); });
        else if (type === "genre") selectIn(line, GENRES.map(function (g) { return [g, ctx(g, "genre")]; }), c.v, function (v) { c.v = v; changed(); });
        else if (type === "topic" || type === "console") {
            // The mod's own first, then the game's by name.
            selectIn(line, type === "topic" ? topicNames() : consoleNames(S.p.consoles).concat(byName(M().gameConsoles())), c.v, function (v) { c.v = v; changed(); }, "acMmWide");
        }
        add(parent, box);
    }
    function answer(parent, e, a, i) {
        var box = el("acMmPane acMmAnswer"), head = el("acMmLine");
        textIn(head, a.text, 60, function (v) { a.text = v; changed(); }, e.answers.length === 1 ? "OK" : L("What the player can answer"));
        if (e.answers.length > 1) add(head, cross(function () { e.answers.splice(i, 1); changed(); drawForm(); }));
        add(box, head);
        if (a.bad) {
            var line = el("acMmLine"), inp = null;
            add(line, el("acMmInLabel", L("Chance it goes well")));
            inp = textIn(line, a.chance + " %", 5, function (v) {
                var n = parseNum(v), ok = n !== null && n >= 1 && n <= 99;
                inp.className = "acMmIn acMmChance" + (ok ? "" : " acMmWrong");
                if (ok) { a.chance = Math.round(n); changed(); }
            });
            inp.className = "acMmIn acMmChance";
            inp.onblur = function () { inp.value = a.chance + " %"; inp.className = "acMmIn acMmChance"; };
            add(box, line, el("acMmOutcome acMmGood", L("If it goes well")));
        }
        outcome(box, e, a);
        if (a.bad) {
            var bad = add(el("acMmLine acMmOutcome acMmBad"), el("acMmGrow", L("If it goes wrong")), cross(function () { a.bad = null; changed(); drawForm(); }));
            add(box, bad);
            outcome(box, e, a.bad);
        } else add(box, link("+ " + L("Can go wrong"), function () { a.bad = M().newOutcome(); changed(); drawForm(); }));
        add(parent, box);
    }
    // What an answer brings: effects, a message, and the event it leads to.
    function outcome(box, e, a) {
        a.fx.forEach(function (f, n) {
            var line = el("acMmLine acMmEffect"), kind = M().FX[f.k];
            selectIn(line, EFFECTS.map(function (g) { return [L(g[0]), g[1].map(function (x) { return [x[0], L(x[1])]; })]; }), f.k, function (v) { f.k = v; f.v = M().FX[v].start; changed(); drawForm(); }, kind.topic ? "acMmWide" : "acMmFxKind");
            if (!kind.topic) {
                var inp = textIn(line, trimNum(f.v), 16, function (v) {
                    var num = parseNum(v);
                    inp.className = "acMmIn acMmFxValue" + (num === null ? " acMmWrong" : "");
                    if (num !== null) { f.v = Math.max(kind.lo, Math.min(kind.hi, num)); changed(); }
                });
                inp.className = "acMmIn acMmFxValue";
                inp.onblur = function () { inp.value = trimNum(f.v); inp.className = "acMmIn acMmFxValue"; };
            }
            add(line, cross(function () { a.fx.splice(n, 1); changed(); drawForm(); }));
            add(box, line, effectHint(e, f, kind));
            // Which topic, on a line of its own: some names are long.
            if (kind.topic) selectIn(add(box, el("acMmLine")).lastChild, [["", L("A random one")]].concat(topicNames()), f.v, function (v) { f.v = v; changed(); }, "acMmWide");
        });
        if (a.fx.length < M().MAX_EFFECTS) add(box, link("+ " + L("Effect"), function () { a.fx.push({ k: "cash", v: M().FX.cash.start }); changed(); drawForm(); }));
        textIn(add(box, el("acMmLine")).lastChild, a.reply, 800, function (v) { a.reply = v; changed(); }, L("Message afterwards (optional)"));
        var then = add(box, el("acMmLine acMmThen")).lastChild, others = S.p.events.filter(function (x) { return x !== e; });
        add(then, el("acMmInLabel", ctx("Then", "what follows")));
        selectIn(then, [["", ctx("nothing more", "what follows")]].concat(others.map(function (x) { return [x.id, eventName(x)]; }), [[e.id, L("This event again")]], S.p.events.length < M().MAX_EVENTS ? [["+", "+ " + L("New event")]] : []), a.next, function (v) {
            if (v === "+") {
                var n = M().newEvent();
                n.when = "after"; a.next = n.id; S.p.events.push(n);
                touch(); select("event", n); focusFirst();
                return;
            }
            a.next = v; changed(); drawForm();
        }, "acMmWide");
        if (a.next) waitIn(add(box, el("acMmLine")).lastChild, a, "wait");
    }
    // One line under an effect about what it needs or what is much, each only
    // once in the form.
    function effectHint(e, f, kind) {
        var text = "", key = kind.needs || f.k, fix = false;
        if (S.said[key]) return null;
        var box = el("acMmHint acMmMuted acMmWrap acMmFxHint"), said = el(null, "", "span");
        if (kind.needs) {
            if (f.k === "sales") text = L("Changes what the games on sale have left to earn.");
            if (!e.ifs.some(function (c) { return c.k === kind.needs; })) {
                text += (!text || /[。！？]$/.test(text) ? "" : " ") + (kind.needs === "making" ? L("Does nothing when no game is being made.") : L("Does nothing when no game is on sale."));
                fix = e.ifs.length < M().MAX_IFS;
            }
        } else if (f.k === "cash") {
            // Follows the event's date while the form stands.
            var cash = function () {
                var y = yearOf(e), band = null;
                try { band = y >= 1 && ACM.luck && ACM.luck.cashBand ? ACM.luck.cashBand(y) : null; } catch (err) {}
                said.textContent = band ? L("A typical studio has {0} to {1} in year {2}.").format(shortNum(roundish(band[0])), shortNum(roundish(band[1])), y) : "";
                box.style.display = band ? "" : "none";
            };
            S.said[key] = true; S.fresh.push(cash); cash();
            return add(box, said);
        } else if (f.k === "fans") text = L("Fans in % suits small and big studios alike.");
        if (!text) return null;
        S.said[key] = true;
        said.textContent = text;
        add(box, said);
        if (fix) add(box, link(L("Add the condition it needs"), function () { e.ifs.push({ k: kind.needs, v: "" }); changed(); drawForm(); }));
        return box;
    }
    // The year an event comes, 0 when it can be any.
    function yearOf(e) {
        var c = e.when === "console" && M().byId(S.p.consoles, e.cid);
        if (c) return +M().dateOf(M().wk(c.pub) + e.months * 4).split("/")[0];
        return e.when === "date" || e.when === "random" ? +e.date.split("/")[0] : 0;
    }
    // Two figures are enough for a sense of size.
    function roundish(n) { var p = Math.pow(10, Math.max(0, Math.floor(Math.log(n) / Math.LN10) - 1)); return Math.round(n / p) * p; }
    function cross(fn) { var x = el("acMmCross", "×"); x.title = L("Remove"); x.onclick = function () { click(); fn(); }; return x; }

    // ── What the game will show ─────────────────────────────────────────────
    function fact(box, label, value, cls) { add(box, add(el("acMmCard acMmFact"), el(null, label), el("acMmFactValue" + (cls ? " " + cls : ""), value))); }

    // The one to three that fit best; no line when nothing stands out.
    function best(label, list, names, context) {
        var most = Math.max.apply(null, list), hits = names.filter(function (n, i) { return list[i] === most; });
        if (hits.length > 3 || hits.length === list.length) return;
        fact(S.pv, label, hits.map(function (n) { return ctx(n, context); }).join(ctx(", ", "list separator")));
    }

    // An event as the game shows it. go(i) is what a click on an answer does.
    function noticeCard(e, text, answers, go) {
        var card = el("acMmNotice"), btns = el("acMmNoticeBtns");
        add(card, el("acMmNoticeTitle", e.title.trim() || L("New event")));
        if (e.img) add(card, img(M().pictureUrl(S.p, e.img), "acMmNoticePic"));
        add(card, el("acMmNoticeText", text.trim()));
        answers.forEach(function (t, i) {
            var b = el("acMmNoticeBtn" + ($("body").hasClass("acTagMod") ? " btn-tm-action" : " orangeButton"), t);
            b.onclick = function () { click(); go(i); };
            add(btns, b);
        });
        return add(card, btns);
    }
    // One effect as the player would notice it: what, and how much.
    function effectText(f) {
        var name = "", t = M().FX[f.k];
        EFFECTS.forEach(function (g) { g[1].forEach(function (x) { if (x[0] === f.k) name = L(x[1]); }); });
        if (!t.topic) return [name, (f.v > 0 ? "+" : "") + trimNum(f.v) + (t.pct ? " %" : ""), (f.k === "bugs" ? -f.v : f.v) >= 0 ? "acMmGood" : "acMmBad"];
        var own = f.v && topicNames().filter(function (x) { return x[0] === f.v; })[0];
        return [name, own ? own[1] : L("A random one"), "acMmGood"];
    }
    // The preview can be played: an answer shows what it brings, and from
    // there the story goes on to the event it leads to. S.play is the event
    // and, once answered, the answer and which way it went.
    function drawPlay(x) {
        var play = S.play || { e: x }, e = play.e, one = e.answers.length === 1;
        function show(next) { S.play = next; S.pv.scrollTop = 0; drawPreview(); }
        if (!play.a) {
            add(S.pv, noticeCard(e, e.text, e.answers.map(function (a) { return a.text.trim() || (one ? "OK" : "..."); }), function (i) {
                var a = e.answers[i];
                show({ e: e, a: a, bad: !!a.bad && Math.random() * 100 >= a.chance });
            }));
            add(S.pv, el("acMmTip acMmMuted acMmPlayTip", L("Click an answer to see what happens.")));
        } else {
            var a = play.a, o = play.bad ? a.bad : a, to = o.next && M().byId(S.p.events, o.next), none = true;
            add(S.pv, el("acMmPlayAnswer", a.text.trim() || "OK"));
            if (a.bad) add(S.pv, add(el("acMmLine acMmPlayWay"), el("acMmGrow " + (play.bad ? "acMmBad" : "acMmGood"), (play.bad ? L("It goes wrong ({0} %)") : L("It goes well ({0} %)")).format(play.bad ? 100 - a.chance : a.chance)),
                link(L("The other way"), function () { show({ e: e, a: a, bad: !play.bad }); })));
            o.fx.forEach(function (f) { if (!f.v && !M().FX[f.k].topic) return; var t = effectText(f); none = false; fact(S.pv, t[0], t[1], t[2]); });
            if (o.reply.trim()) { none = false; add(S.pv, noticeCard(e, o.reply, ["OK"], function () { show(to ? { e: to } : null); })); }
            if (to) fact(S.pv, o.wait ? L("Months later: {0}").format(o.wait) : L("Right away"), "→ " + eventName(to));
            else if (none) add(S.pv, el("acMmTip acMmMuted", L("Nothing happens.")));
        }
        if (S.play) {
            var row = el("acMmPlayRow");
            add(row, button(L("From the start"), false, function () { show(null); }));
            if (play.a && to) add(row, button(L("Go on"), true, function () { show({ e: to }); }));
            add(S.pv, row);
        }
    }

    function drawPreview() {
        var p = S.p, x = S.item, top = S.pv.scrollTop, card;
        empty(S.pv);
        if (S.kind === "start") return;
        add(S.pv, el("acMmHead2", S.kind === "about" ? L("In the mod list") : L("In the game")));
        if (S.kind === "about") {
            card = el("acMmCard acMmShow");
            add(card, img(firstPicture(p), "acMmShowPic"), add(el("acMmShowText"), el("acMmBig", p.name.trim() || L("My mod")), el("acMmMuted", p.author.trim()), el(null, countText(p))));
            add(S.pv, card);
            if (p.description.trim()) add(S.pv, el("acMmAbout", p.description.trim()));
        } else if (S.kind === "console") {
            var f = M().factsOf(x), v = f.values;
            card = el("acMmCard acMmShow");
            add(card, img(M().pictureUrl(p, x.img) || "./images/mod-image.png", "acMmShowPic"),
                add(el("acMmShowText"), el("acMmBig", x.name.trim() || L("New console")), el("acMmMuted", x.company.trim()),
                    x.units ? el(null, L("Dev. cost: {0}").format(shortNum(v.developmentCosts))) : null, x.units ? el(null, L("Licence: {0}").format(shortNum(v.licencePrize))) : null));
            add(S.pv, card, el("acMmHead2", L("Worked out for you")));
            fact(S.pv, L("Tech level"), String(x.tl));
            // Without units sold there is nothing to work these out from.
            if (x.units) fact(S.pv, L("Best market share"), dec(f.share.toFixed(1)) + " %");
            best(L("Best genre"), x.genres, GENRES, "genre");
            var said = {
                ok: [L("Fits its time"), "acMmGood"], tech: [L("Far ahead of its time"), "acMmBad"],
                leader: [L("Bigger than the leader"), "acMmBad"], genres: [L("Good at nearly everything"), "acMmBad"]
            }[f.verdict];
            if (x.units) fact(S.pv, L("Balance"), said[0], said[1]);
            if (x.model) fact(S.pv, L("New model"), L("Year {0}").format(x.model.date.split("/")[0]) + " • " + L("Tech level") + " " + x.model.tl);
        } else if (S.kind === "topic") {
            card = el("acMmCard acMmShow");
            add(card, img(M().pictureUrl(p, x.img) || "./images/mod-image.png", "acMmShowPic"), add(el("acMmShowText"), el("acMmBig", x.name.trim() || L("New topic"))));
            add(S.pv, card);
            best(L("Best genre"), x.genres, GENRES, "genre");
            best(L("Best audience"), x.audience, AUDIENCE, "audience category");
            var all = M().topicVerdict(x) === "genres";
            fact(S.pv, L("Balance"), all ? L("Good at nearly everything") : L("Like the game's own"), all ? "acMmBad" : "acMmGood");
        } else {
            drawPlay(x);
        }
        if (x) {
            // Of the event that is shown, which can be one the story led to.
            var pr = M().problemsOf(S.kind, S.play ? S.play.e : x, p);
            if (pr.stop.length) {
                var warn = add(el("acMmWarn"), el("acMmWarnHead", L("Not in the mod yet")));
                pr.stop.forEach(function (t) { add(warn, el(null, L(t))); });
                add(S.pv, warn);
            }
            pr.note.forEach(function (t) { add(S.pv, el("acMmTip acMmMuted", L(t))); });
        }
        S.pv.scrollTop = top;
    }

    // ── Try it, Workshop ────────────────────────────────────────────────────
    function ready(cb) {
        var fin = M().finished(S.p).data;
        if (!fin.consoles.length && !fin.topics.length && !fin.events.length) { ask(L("Finish something in the mod first."), "OK"); return; }
        persist(function (ok) {
            if (!S) return;
            if (!ok) { ask(L("This mod could not be saved: {0}").format(S.error), "OK"); return; }
            cb();
        });
    }
    function tryIt() {
        ready(function () {
            var steam = false, text;
            try { steam = GameFlags.IS_STEAM === true; } catch (e) {}
            text = steam ? L("The game restarts with your mod turned on.") : L("The game closes with your mod turned on. Open it again afterwards.");
            try { if (GameManager.company) text += (/[。！？]$/.test(text) ? "" : " ") + L("Progress since your last save is lost."); } catch (e2) {}
            ask(text, steam ? L("Restart now") : L("Close the game"), function () {
                M().turnOn(S.p);
                M().noteUse("tries");
                close();
                try { ACM.modCompat.restartForMods(); } catch (e) {}
            }, L("Not now"));
        });
    }
    function workshop() {
        if (!M().canUpload()) { ask(L("This needs the Steam version of the game."), "OK"); return; }
        // An update sends the form's text, and Steam returns only the start of
        // a long one, so the page's text always comes from here.
        if (!S.p.description.trim()) { ask(L("Write something under About the mod first. It becomes the text on the Workshop page."), "OK", function () { select("about", null); }); return; }
        ready(function () {
            ask(L("The game's own upload page opens with everything filled in. Nothing is public until you publish it there."), L("Go on"), function () {
                var p = S.p;
                close();
                try { var mm = document.getElementById("mainMenu"); if (mm && (mm.offsetWidth || mm.offsetHeight)) $("#mainMenu").dialog("close"); } catch (e) {}
                M().openUpload(p, function () {
                    try { $("#modsPanel").dialog("close"); } catch (e) {}
                    open(); edit(M().readProject(p._dir) || p);
                    ask(L("The mod was not found among your Workshop items. Publish it as a new one?"), L("Publish as new"), function () { M().forgetUpload(S.p); workshop(); }, L("Not now"));
                });
            }, L("Not now"));
        });
    }

    // ── The menu button ─────────────────────────────────────────────────────
    function ensureButton() {
        var $menu = $("#mainMenu");
        if (!$menu.length || $menu.find(".acMmMenuButton").length) return;
        var $mods = $menu.find(".modsButton").first();
        if (!$mods.length) return;
        var tag = typeof tagMod !== "undefined";
        var $b = $('<div class="acMmMenuButton selectorButton windowLargeOkButton mainMenuButton"></div>').addClass(tag ? "btn-tm-icon btn-ice-teal" : "orangeButton");
        if (tag) $b.append('<div class="iconContainer"><img src="' + allconsoles2026_modPath + '/images/icons/mod_maker.svg"></div>');
        $b.append(document.createTextNode(L("Mod Maker")));
        $b.on("click", function () { found = true; click(); open(); });
        if (tag) { $mods.after($b); return; }
        // Mods has a row of its own in the game's markup; the two share it as
        // half-width buttons, as Save and Load do, so the menu keeps its height.
        $mods.addClass("mainMenuButtonSmall").after($b.addClass("mainMenuButtonSmall")).after(document.createTextNode(" "));
        ACM.fitMenuLabel($b[0]);
    }

    // The first time the menu shows the button it carries a NEW tag and a slow
    // glow, until the menu closes or the button is pressed. It counts as seen
    // the moment it shows, so neither a later look at the menu nor a restart
    // brings it back.
    var SEEN = "modmaker-seen", found = false, watching = false;
    function settings() { try { var st = GDT.getDataStore("allconsoles2026"); return st.settings || (st.settings = {}); } catch (e) { return null; } }
    function shownButton() {
        // TAG's menu is its splash screen, open while body lacks this class.
        if (typeof tagMod !== "undefined" && $("body").hasClass("splash-screen-closed")) return null;
        var b = $("#mainMenu .acMmMenuButton")[0];
        return b && (b.offsetWidth || b.offsetHeight) ? b : null;
    }
    function markNew(b) {
        if ($(b).children(".acMmNew").length) return;
        if ($(b).css("position") === "static") b.style.position = "relative";
        var glow = el("acMmGlow");
        add(b, glow, el("acMmNew", ctx("NEW", "menu badge"), "span"));
        try {
            var tw = TweenMax.fromTo(glow, 0.7, { opacity: 1 }, { opacity: 0.1, yoyo: true, repeat: -1, ease: Sine.easeInOut,
                onRepeat: function () { if (!document.body.contains(glow)) tw.kill(); } });
        } catch (e) {}
    }
    function watchNew() {
        var st = settings(), shown = false;
        if (!st || st[SEEN] || watching) return;
        watching = true;
        var t = setInterval(function () {
            try {
                var b = shownButton();
                if (!shown) {
                    if (!b || document.webkitHidden) return;
                    shown = true;
                    settings()[SEEN] = true;
                    DataStore.saveSettings();
                }
                if (b && !found) { markNew(b); return; }
            } catch (e) {}
            clearInterval(t);
            $(".acMmNew, .acMmGlow").remove();
        }, 200);
    }
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () {
            injectCss();
            try { ensureButton(); } catch (e) {}
            watchNew();
            if (UI.toggleMainMenu && !UI.toggleMainMenu._acMm) {
                var orig = UI.toggleMainMenu;
                var w = function () {
                    var r = orig.apply(this, arguments);
                    try { ensureButton(); } catch (e) {}
                    return r;
                };
                for (var k in orig) if (Object.prototype.hasOwnProperty.call(orig, k)) w[k] = orig[k];
                w._acMm = true;
                UI.toggleMainMenu = w;
            }
        });
    }

    // For the autopilot's probe.
    ACM.modMakerUI = {
        open: open, close: close, edit: edit, select: function (k, x) { if (S) select(k, x); }, showList: showList, persist: persist,
        state: function () { return S; }, takePicture: takePicture, parseNum: parseNum, tryIt: tryIt, workshop: workshop
    };
})();
