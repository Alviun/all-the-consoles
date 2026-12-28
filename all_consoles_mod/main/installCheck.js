// ******************************************************************************************
// FILE: installCheck.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
//
// Tells the player when the mod's pictures are missing from its folder.
//
// The game updates a Workshop mod in two steps (codeNw.js, Greenworks sync):
// it deletes the old folder under mods_ws, then moves the unpacked new one
// in, and checks neither step. The old folder is deleted in name order, and
// images/ comes before main/, so an update that stops halfway (Skip pressed
// while the game prepares the mods, or a file held open by another program)
// leaves the scripts and drops the pictures: the mod runs and every picture
// is a broken image. Later starts do not repair it, because the item no
// longer counts as changed and moving the new folder over the old one fails
// without a message. Deleting the folder makes the next start unpack it
// again from Steam's download.
//
// The check looks for every picture the platforms and topics point to plus
// one file in each picture folder, at load, at every loaded or new company
// and every two minutes until it finds something missing.
//
// A Workshop folder is then repaired from Steam's download: the game keeps
// each subscribed item as ugc/<folder name>.zip next to mods_ws, and unpacks
// it with Steam.api.Utils.extractArchive. The archive is unpacked the same
// way into the game's temp folder and only the files missing from the mod's
// folder are copied over. Files that are there are never replaced: after a
// stopped update the folder holds the previous version's scripts, and a mix
// of versions would break more than the pictures. When the repair cannot run
// (no Steam, no archive) or does not bring everything back, a notice names
// the folder, with a button that shows it in Explorer, once per session.

(function () {
    "use strict";

    var EVENT_ID = "allconsoles2026-pictures-missing";
    var RECHECK_MS = 120000;
    // One file per picture folder, so a folder the platforms and topics do
    // not use is covered too.
    var SENTINELS = [
        "icons/disc.png",
        "notifications/journalist.png",
        "officecat/cat_orange.png",
        "redmod/floppy.png",
        "research/graphics-v8.png",
        "retro/nes_classic_edition.png",
        "rivals/joystick.png"
    ];

    var result = null;      // last check: {missing, checked, workshop, folder}
    var shown = false;      // the notice came this session
    var reported = false;
    // The repair from Steam's download: tried once per session.
    var repair = { tried: false, running: false, ok: null, why: null, copied: 0, version: null };
    var REPAIR_DIR = "acm-pictures";

    function fs() { try { return require("fs"); } catch (e) { return null; } }
    function pathMod() { try { return require("path"); } catch (e) { return null; } }
    function share(msg, detail) {
        try { if (window.ACM.shareError) window.ACM.shareError({ date: new Date().toISOString(), msg: msg, location: "installCheck.js", stack: detail }); } catch (e) {}
    }

    // allconsoles2026_modPath is a file:// URL with encoded segments
    // (main.js _toFileUrl); a relative fallback path cannot be checked.
    function folderOf(url) {
        var s = String(url || "");
        if (!/^file:\/\//i.test(s)) return null;
        s = s.replace(/^file:\/\//i, "");
        if (/^\/[A-Za-z]:/.test(s)) s = s.substr(1);
        try { s = decodeURIComponent(s); } catch (e) { return null; }
        return s.replace(/\/+$/, "");
    }
    function nativePath(p) {
        return typeof process !== "undefined" && process.platform === "win32" ? String(p).replace(/\//g, "\\") : String(p);
    }

    // Every local picture the mod's platforms and topics point to.
    function referenced(base) {
        var seen = {}, list = [];
        var add = function (uri) {
            if (typeof uri !== "string" || uri.indexOf(base) !== 0) return;
            var rel = uri.substr(base.length).replace(/^\/+/, "");
            if (!rel || seen[rel]) return;
            seen[rel] = true;
            list.push(rel);
        };
        var plats = [];
        try { plats = plats.concat(window.ACM._allPlatformsSnapshot || []); } catch (e) {}
        try { plats = plats.concat(Platforms.allPlatforms || []); } catch (e) {}
        for (var i = 0; i < plats.length; i++) {
            var p = plats[i];
            if (!p) continue;
            add(p.iconUri);
            var d = p.imageUriDates || [];
            for (var k = 0; k < d.length; k++) if (d[k]) add(d[k].uri);
        }
        var topics = [];
        try { topics = Topics.topics || []; } catch (e) {}
        for (var t = 0; t < topics.length; t++) {
            var tp = topics[t];
            if (!tp) continue;
            add(tp.iconUrl);
            add(tp.tagIconUrl);
            add(tp.tagIconSqUrl);
        }
        for (var s = 0; s < SENTINELS.length; s++) add(base + "/images/" + SENTINELS[s]);
        return list;
    }

    function check() {
        var f = fs(), base = typeof allconsoles2026_modPath === "string" ? allconsoles2026_modPath : "";
        var folder = folderOf(base);
        if (!f || !folder) return null;
        var list = referenced(base), missing = 0;
        for (var i = 0; i < list.length; i++) {
            try { if (!f.existsSync(folder + "/" + list[i])) missing++; } catch (e) {}
        }
        result = { missing: missing, checked: list.length, workshop: /\/mods_ws\//i.test(folder), folder: folder };
        if (missing && !reported) {
            reported = true;
            // Counts only, no folder: the path holds the player's drive and folder names.
            share("Mod pictures missing", "missing " + missing + " of " + list.length + ", workshop " + result.workshop);
            try { if (window.ACM.logDebug) window.ACM.logDebug("Mod pictures missing", missing + " of " + list.length + " in " + folder); } catch (e) {}
        }
        if (missing && result.workshop && !repair.tried && syncDone()) startRepair();
        return result;
    }

    // After Skip the game's Workshop sync can still be unpacking and moving
    // folders while the mods run; the repair waits until the sync finished,
    // or SYNC_WAIT_MS after the mods loaded.
    var SYNC_WAIT_MS = 60000, loadedAt = 0;
    function syncDone() {
        try { if (typeof Greenworks === "undefined" || Greenworks.finished) return true; } catch (e) { return true; }
        return !!loadedAt && Date.now() - loadedAt >= SYNC_WAIT_MS;
    }

    function broken() { return !!(result && result.missing); }

    // ── Repair from Steam's download ──
    function unpacker() {
        try { var u = Steam.api.Utils; return u && typeof u.extractArchive === "function" ? u : null; } catch (e) { return null; }
    }
    function mkdirs(f, P, dir) {
        if (f.existsSync(dir)) return;
        var up = P.dirname(dir);
        if (up !== dir) mkdirs(f, P, up);
        f.mkdirSync(dir);
    }
    function removeTree(f, P, dir) {
        if (!f.existsSync(dir)) return;
        var names = f.readdirSync(dir);
        for (var i = 0; i < names.length; i++) {
            var p = P.join(dir, names[i]);
            if (f.statSync(p).isDirectory()) removeTree(f, P, p);
            else f.unlinkSync(p);
        }
        f.rmdirSync(dir);
    }
    function walk(f, P, root, rel, out) {
        var names = f.readdirSync(rel ? P.join(root, rel) : root);
        for (var i = 0; i < names.length; i++) {
            var r = rel ? P.join(rel, names[i]) : names[i];
            var st = f.statSync(P.join(root, r));
            if (st.isDirectory()) walk(f, P, root, r, out);
            else if (st.isFile()) out.push(r);
        }
        return out;
    }
    function ownPackage(f, P, dir) {
        try {
            var j = JSON.parse(f.readFileSync(P.join(dir, "package.json"), "utf8"));
            return j && j.id === "allconsoles2026" ? j : null;
        } catch (e) { return null; }
    }
    // The archive holds the uploaded mod folder; only its files that are
    // missing from the mod's folder are copied.
    function copyMissing(f, P, tmp, folder) {
        var src = null, pkg = null, top = f.readdirSync(tmp);
        for (var i = 0; i < top.length && !src; i++) {
            var d = P.join(tmp, top[i]);
            if (f.statSync(d).isDirectory() && (pkg = ownPackage(f, P, d))) src = d;
        }
        if (!src && (pkg = ownPackage(f, P, tmp))) src = tmp;
        if (!src) throw new Error("not the mod");
        var files = walk(f, P, src, "", []), n = 0;
        for (var k = 0; k < files.length; k++) {
            var to = P.join(folder, files[k]);
            if (f.existsSync(to)) continue;
            mkdirs(f, P, P.dirname(to));
            f.writeFileSync(to, f.readFileSync(P.join(src, files[k])));
            n++;
        }
        return { copied: n, version: pkg.version || "" };
    }
    function tryRepair(cb) {
        var f = fs(), P = pathMod(), u = unpacker();
        if (!f || !P || !result || !result.workshop) return cb("unavailable");
        if (!u) return cb("no Steam");
        var folder = P.normalize(nativePath(result.folder));
        var mods = P.dirname(folder), game = P.dirname(mods);
        if (P.basename(mods).toLowerCase() !== "mods_ws") return cb("not in mods_ws");
        var zip = P.join(game, "ugc", P.basename(folder) + ".zip");
        if (!f.existsSync(zip)) return cb("no archive");
        var tmp = P.join(game, "temp", REPAIR_DIR);
        try { removeTree(f, P, tmp); mkdirs(f, P, tmp); } catch (e) { return cb("temp folder"); }
        var finished = false;
        var end = function (why, out) {
            if (finished) return;
            finished = true;
            try { removeTree(f, P, tmp); } catch (e) {}
            cb(why, out);
        };
        try {
            u.extractArchive(zip, tmp, "", function () {
                var out = null;
                try { out = copyMissing(f, P, tmp, folder); } catch (e) { return end("copy: " + (e && e.message ? e.message : e)); }
                end(null, out);
            }, function () { end("unpack"); });
        } catch (e) { end("unpack"); }
    }
    function startRepair() {
        repair.tried = true;
        repair.running = true;
        var before = result.missing, checked = result.checked;
        tryRepair(function (why, out) {
            repair.running = false;
            repair.why = why || null;
            if (out) { repair.copied = out.copied; repair.version = out.version; }
            var after = null;
            try { after = check(); } catch (e) {}
            repair.ok = !why && !!after && !after.missing;
            var running = (window.ACM && ACM.MOD_VERSION) || "";
            var detail = "missing " + before + " of " + checked + ", after " + (after ? after.missing : "?") +
                (out ? ", copied " + out.copied + ", archive " + (out.version === running ? "same version" : "version " + out.version + ", running " + running) : "") +
                (why ? ", " + why : "");
            share(repair.ok ? "Mod pictures restored" : "Mod pictures not restored", detail);
            try { if (window.ACM.logDebug) window.ACM.logDebug(repair.ok ? "Mod pictures restored" : "Mod pictures not restored", detail); } catch (e) {}
        });
    }

    function buildNotice() {
        // Check again: a skipped update can still move the new folder in.
        check();
        if (!broken()) return null;
        shown = true;
        var tmpl = result.workshop
            ? "Some of All the Consoles' pictures are missing. The last Workshop update did not finish unpacking, so the mod runs but cannot show them.\n\nTo get them back, close Game Dev Tycoon and delete the folder below. Then start the game and let it finish preparing the mods without pressing Skip. Your saves are not in that folder.\n\n{0}"
            : "Some of All the Consoles' pictures are missing from the folder below. Copy the mod's files into it again.\n\n{0}";
        return new Notification({
            sourceId: EVENT_ID,
            header: "Mod Pictures Missing",
            text: tmpl.localize().format(nativePath(result.folder)),
            options: ["Show the folder".localize(), "OK".localize()]
        });
    }

    function showFolder() {
        if (!result || !result.folder) return;
        try {
            var shell = require("nw.gui").Shell;
            if (typeof shell.showItemInFolder === "function") shell.showItemInFolder(nativePath(result.folder));
            else shell.openItem(nativePath(result.folder.replace(/\/[^\/]*$/, "")));
        } catch (e) {}
    }

    GDT.addEvent({
        id: EVENT_ID,
        isRandom: true,
        // A Workshop folder waits for its repair; the notice comes only when
        // the repair could not bring everything back.
        trigger: function () { return !shown && broken() && !repair.running && (!result.workshop || repair.tried); },
        getNotification: function () { return buildNotice(); },
        complete: function (decision) { if (decision === 0) showFolder(); }
    });

    var timer = null;
    function later(ms) {
        setTimeout(function () { try { check(); } catch (e) {} }, ms);
    }
    GDT.on(GDT.eventKeys.mod.allLoaded, function () {
        if (!loadedAt) loadedAt = Date.now();
        later(5000);
        later(SYNC_WAIT_MS + 1000);
        if (!timer) timer = setInterval(function () {
            if (broken() && (repair.tried || !result.workshop)) return;
            try { check(); } catch (e) {}
        }, RECHECK_MS);
    });
    GDT.on(GDT.eventKeys.saves.loaded, function () { later(2000); });
    GDT.on(GDT.eventKeys.saves.newGame, function () { later(2000); });

    window.ACM = window.ACM || {};
    window.ACM.installCheck = { check: check, result: function () { return result; }, repair: function () { return repair; }, folderOf: folderOf, referenced: referenced, showFolder: showFolder, EVENT_ID: EVENT_ID };
})();
