// ******************************************************************************************
// FILE: workshopUpload.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Keeps the mod's long Steam Workshop description when the mod is updated
//   from the game's own upload panel (Mods > Upload).
//
//   The panel fills its description field with what Greenworks.getPublishedItems
//   returns for the selected item (codeNw.js: ugcGetUserItems(0, 0, 3), the
//   item's description from Steam), and Update sends that field to Steam with
//   ugcPublishUpdate. The game's Greenworks build does not ask Steam for the
//   long description, so the field gets the start of it, and every update
//   replaced the Workshop page's description with that. The update also writes
//   the field into the uploaded folder's package.json (updateJson), where the
//   description is the mod list's short text.
//
//   For the mod's own Workshop item only: the field shows the full description
//   from workshop_description.txt in the mod folder (written by
//   _scripts/make_zip.ps1 from _docs/workshop-description.txt), an update
//   never writes package.json, and a field left as filled, or holding only a
//   short text, sends the file from the folder being uploaded (the running
//   copy may be an older Workshop copy). A field edited by hand is sent as
//   typed. Other items are left alone.
// ******************************************************************************************
(function () {
    var ACM_ITEM = "1392206657";
    var FILE = "workshop_description.txt";
    // A description this short is the start Steam returned, not one typed.
    var SHORT = 300;

    function isOurs(id) {
        if (id === undefined || id === null) return false;
        var n = Number(id);
        // Greenworks returns ids above 2^31 as signed 32-bit numbers.
        if (n < 0) n += 4294967296;
        return String(n) === ACM_ITEM || String(id) === ACM_ITEM;
    }

    // From the given folder (the one chosen for the upload), else from the
    // running copy of the mod, which may be an older Workshop copy.
    function fullText(folder) {
        try {
            var fs = require("fs"), path = require("path");
            var dirs = [];
            if (folder && String(folder).replace(/\s+/g, "")) dirs.push(String(folder));
            var mods = (typeof ModSupport !== "undefined" && ModSupport.availableMods) || [];
            for (var i = 0; i < mods.length; i++) if (mods[i] && mods[i].id === "allconsoles2026" && mods[i].active !== false && mods[i].folder) dirs.push(mods[i].folder);
            for (var j = 0; j < dirs.length; j++) {
                var p = path.join(path.resolve(dirs[j]), FILE);
                if (!fs.existsSync(p)) continue;
                var t = String(fs.readFileSync(p, "utf8")).replace(/^﻿/, "").replace(/\s+$/, "");
                if (t.length > SHORT) return t;
            }
            return null;
        } catch (e) { return null; }
    }
    // What the field was filled with, so an untouched field can follow the
    // uploaded folder's newer file.
    var prefilled = null;

    function install() {
        if (typeof Greenworks === "undefined" || !Greenworks) return;
        if (typeof Greenworks.getPublishedItems === "function" && !Greenworks.getPublishedItems._acDesc) {
            var origItems = Greenworks.getPublishedItems;
            var wItems = function (cb) {
                return origItems.call(this, function (items) {
                    try {
                        var full = null;
                        for (var i = 0; items && i < items.length; i++) {
                            if (!items[i] || !isOurs(items[i].publishedFileId)) continue;
                            if (full === null) full = fullText() || "";
                            if (full) { items[i].description = full; prefilled = full; }
                        }
                    } catch (e) {}
                    if (cb) cb(items);
                });
            };
            wItems._acDesc = true;
            Greenworks.getPublishedItems = wItems;
        }
        if (typeof Greenworks.createArchiveAndPublishUpdate === "function" && !Greenworks.createArchiveAndPublishUpdate._acDesc) {
            var origUpdate = Greenworks.createArchiveAndPublishUpdate;
            var wUpdate = function (a, c, g) {
                try {
                    if (a && isOurs(a.pid)) {
                        var b = {};
                        for (var k in a) if (Object.prototype.hasOwnProperty.call(a, k)) b[k] = a[k];
                        b.updateJson = false;
                        var d = String(b.desc || "").replace(/\r\n/g, "\n");
                        var untouched = prefilled !== null && d.replace(/\s+$/, "") === prefilled.replace(/\r\n/g, "\n").replace(/\s+$/, "");
                        if (untouched || d.replace(/\s+/g, "").length < SHORT) {
                            var full = fullText(b.folder);
                            if (full) b.desc = full;
                        }
                        a = b;
                    }
                } catch (e) {}
                return origUpdate.call(this, a, c, g);
            };
            wUpdate._acDesc = true;
            Greenworks.createArchiveAndPublishUpdate = wUpdate;
        }
    }

    install();
    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) GDT.on(GDT.eventKeys.mod.allLoaded, install);
    window.ACM = window.ACM || {};
    ACM.workshopUpload = { install: install, fullText: fullText, isOurs: isOurs };
})();
