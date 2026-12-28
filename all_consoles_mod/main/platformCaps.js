// ******************************************************************************************
// FILE: platformCaps.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// What each platform can do, for the design options that need it
// (engineDesignData.js `needs.cap`):
//   net       online play: true from launch, a date ("Y/M/W") from which it
//             had it, or "acc" for an official accessory only (Sega
//             Channel, Satellaview, NetLink, Randnet, the Mobile Adapter, the
//             PS2 network adapter before the slim model)
//   motion    motion controls, true or a date
//   touch     "only" (touchscreen without buttons) or "also"
//   screen3d  a stereoscopic 3D screen, true or a date (3D TV support);
//             screen3dTo ends it (PC 3D Vision)
//   vr        a VR headset; vrPlay a date from which a computer also runs
//             VR games (a VR platform expects VR mode, a computer does not)
//   disc      games on discs (CD, DVD, Blu-ray, UMD, LaserDisc, video tape)
//   computer  a computer (mods, and full motion video without discs)
// The mod's platforms not listed have none of them. A platform from
// another mod can give its own in an acCaps field (MODDING.txt). One that
// does not, and a custom console built before the console hardware
// existed (it has no acCaps), gets a network if it came out from 1993 and
// discs if it came out from the CD era (1991); a custom console of that
// kind built with TAG keeps the game's parts TAG stored for it (Online
// play, Visorius Support, Stereoscopic 3D, Video playback). Dates are game
// dates from the date calculator (_docs/gamedevtycoon date calculator.html).
//
// A game made for several platforms gets an option in proportion to the
// platforms that can run it (engineDesign.js); the option is locked only
// when none can. A studio's own modem accessory (the mid-development
// decision for Online multiplayer) counts as a network on that platform.
// Custom consoles take the hardware they were built with, and a friend's
// console in a multiplayer room the hardware its owner built it with
// (mpDeals.js sends it).
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};

    var D_1993 = "6/8/2";        // modems and online services on computers
    var D_XBL = "13/1/4";        // Xbox Live, 15 Nov 2002
    var D_PS2_SLIM = "13/8/1";   // PS2 slim with a built-in network port, autumn 2004
    var D_DS_WIFI = "16/8/1";    // Nintendo Wi-Fi Connection, 14 Nov 2005
    var D_ARCADE_NET = "13/1/1"; // Konami e-AMUSEMENT online play in arcades, Aug 2002
    var D_KINECT = "19/11/2";    // Kinect, 4 Nov 2010
    var D_PS3_3D = "19/8/4";     // PS3 stereoscopic 3D firmware, 10 Jun 2010
    var D_PC_3D = "19/3/1";      // NVIDIA 3D Vision, Jan 2009
    var D_PC_3D_END = "26/8/3";  // NVIDIA ends 3D Vision support, Apr 2019
    var D_PC_VR = "24/10/1";     // Oculus Rift and HTC Vive on PC, Mar 2016

    // Category defaults for the mod's own platforms (GDT_Input_Data.tsv).
    var COMPUTER = { computer: true, net: D_1993 };
    var PHONE = { touch: "only", net: true, motion: true };
    var VR = { vr: true, motion: true, screen3d: true, net: true };

    var CAPS = {
        // Computers
        "Apple II": { computer: true }, "TRS-80": { computer: true }, "Commodore PET": { computer: true },
        "Atari 8-bit computers": { computer: true }, "TRS-80 Color Computer": { computer: true }, "ZX81": { computer: true },
        "VIC-20": { computer: true }, "TI-99/4A": { computer: true }, "IBM PC": COMPUTER,
        "PC": { computer: true, net: D_1993, disc: true, screen3d: D_PC_3D, screen3dTo: D_PC_3D_END, vrPlay: D_PC_VR },
        "PC-8801": { computer: true }, "BBC Micro": { computer: true }, "ZX Spectrum": { computer: true }, "Commodore 64": { computer: true },
        "PC-9801": { computer: true, net: D_1993 }, "MSX": { computer: true }, "Macintosh": COMPUTER, "Commodore 16": { computer: true },
        "Amstrad CPC": { computer: true }, "Electronika BK": { computer: true }, "Atari ST": { computer: true }, "Amiga": { computer: true, net: D_1993 },
        "Commodore 128": { computer: true }, "Amstrad PCW": { computer: true }, "68K Macintosh": COMPUTER, "Sharp X1": { computer: true }, "FM-7": { computer: true },
        "Sharp X68000": { computer: true, net: D_1993 }, "FM Towns": { computer: true, net: D_1993, disc: true }, "Power Macintosh": { computer: true, net: true, disc: true },
        "iMac G3": { computer: true, net: true, disc: true }, "Intel Mac": { computer: true, net: true, disc: true },
        "Linux": { computer: true, net: true, disc: true }, "Apple Silicon Mac": { computer: true, net: true },
        // Phones and tablets
        "iPhone": PHONE, "iPod touch": PHONE, "Android": PHONE, "iPad": PHONE, "Windows Phone": PHONE,
        "Surface": { touch: "also", net: true, motion: true, computer: true },
        "Java ME Phones": { net: true },
        // VR
        "Oculus Rift": VR, "HTC Vive": VR, "PlayStation VR": VR, "Oculus Go": VR, "Oculus Quest": VR,
        "Oculus Quest 2": VR, "PlayStation VR2": VR, "Meta Quest 3": VR, "Steam Frame": VR,
        // Consoles with discs, networks or motion
        "Sega Genesis": { net: "acc" }, "SNES": { net: "acc" }, "Satellaview": { net: true },
        "TurboGrafx-CD": { disc: true }, "CD-ROM² System": { disc: true }, "Sega CD": { disc: true },
        "FM Towns Marty": { disc: true }, "Amiga CD32": { disc: true }, "3DO Interactive Multiplayer": { disc: true },
        "Neo Geo CD": { disc: true }, "Sega Saturn": { disc: true, net: "acc" }, "PlayStation": { disc: true },
        "PC-FX": { disc: true }, "Virtual Boy": { screen3d: true }, "Nintendo 64": { net: "acc" },
        "Dreamcast": { disc: true, net: true }, "PlayStation 2": { disc: true, net: "acc", netFrom: D_PS2_SLIM },
        "Xbox": { disc: true, net: D_XBL }, "GameCube": { disc: true, net: "acc" },
        "Game Wave Family Entertainment System": { disc: true },
        "Xbox 360": { disc: true, net: true, motion: D_KINECT }, "Wii": { disc: true, net: true, motion: true },
        // The SIXAXIS controller sensed tilt from launch; the PlayStation Move came later.
        "PlayStation 3": { disc: true, net: true, motion: true, screen3d: D_PS3_3D }, "Vii": { motion: true },
        "XaviXPORT": { motion: true }, "Zeebo": { net: true },
        "Wii U": { disc: true, net: true, motion: true, touch: "also" }, "Ouya": { net: true }, "GameStick": { net: true },
        "PlayStation TV": { net: true }, "Xbox One": { disc: true, net: true, motion: true }, "M.O.J.O.": { net: true },
        "PlayStation 4": { disc: true, net: true, motion: true }, "NVIDIA SHIELD": { net: true },
        "Steam Machines (2015)": { net: true }, "Nintendo Switch": { net: true, motion: true, touch: "also" },
        "Xbox One X": { disc: true, net: true }, "Google Stadia": { net: true },
        "Xbox Series X": { disc: true, net: true }, "PlayStation 5": { disc: true, net: true, motion: true },
        "Atari VCS": { net: true }, "Nex Playground": { net: true, motion: true }, "Nintendo Switch 2": { net: true, motion: true, touch: "also" },
        "Steam Machine": { net: true }, "Arcade Machine": { net: D_ARCADE_NET },
        // TV boxes and toys
        "Commodore CDTV": { disc: true }, "CD-i": { disc: true }, "Video Information System": { disc: true },
        "LaserActive": { disc: true }, "Pippin": { disc: true, net: true }, "Nuon": { disc: true },
        "Google TV": { net: true }, "Fire TV": { net: true }, "Nexus Player": { net: true }, "Apple TV": { net: true },
        "Fire TV Cube": { net: true }, "Playdia": { disc: true }, "V.Flash": { disc: true },
        "Action Max": { disc: true }, "View-Master Interactive Vision": { disc: true }, "Net Jet": { net: true },
        "Video Challenger": { disc: true }, "Video Driver": { disc: true }, "Terebikko": { disc: true },
        "Leapster": { touch: "also" }, "Leapster Explorer": { touch: "also" }, "InnoTab": { touch: "also" },
        "MobiGo": { touch: "also" }, "iXL": { touch: "also" }, "Kids Pad": { touch: "only" },
        // Handhelds
        // The Game Boy Advance SP has no network: the Mobile Adapter service closed in December 2002, before the SP came out.
        // The Mobile Adapter GB came out 27 January 2001 (11/9/2) and its service closed 14 December 2002 (13/2/1).
        "game.com": { touch: "also", net: "acc" }, "Game Boy Color": { net: "acc", accFrom: "11/9/2", accTo: "13/2/1" },
        "Game Boy Advance": { net: "acc", accFrom: "11/9/2", accTo: "13/2/1" },
        "N-Gage": { net: true }, "Gizmondo": { net: true }, "Zodiac": { touch: "also" },
        "Nintendo DS": { touch: "also", net: D_DS_WIFI }, "PSP": { disc: true, net: true }, "Nintendo DSi": { touch: "also", net: true },
        "3DS": { touch: "also", net: true, motion: true, screen3d: true }, "PlayStation Vita": { touch: "also", net: true, motion: true },
        "NVIDIA SHIELD Portable": { net: true }, "Pandora": { touch: "also", net: true }, "Caanoo": { touch: "also", net: true }, "GCW Zero": { net: true },
        "Steam Deck": { touch: "also", net: true, motion: true }, "Playdate": { net: true },
        "Logitech G Cloud": { touch: "also", net: true }, "ROG Ally": { touch: "also", net: true, motion: true },
        "Lenovo Legion Go": { touch: "also", net: true, motion: true }
    };

    var CD_ERA = "5/5/3";   // 1991

    function weekOf(dateStr) {
        try { return General.getWeekFromDateString(dateStr); } catch (e) { return NaN; }
    }

    function publishedFrom(p, dateStr) {
        if (!p || !p.published) return false;
        var a = weekOf(p.published), b = weekOf(dateStr);
        return !isNaN(a) && !isNaN(b) && a >= b;
    }

    // The game's console parts TAG stored for a console built before the
    // console hardware existed.
    var TAG_PART_CAPS = { "Online play": { net: true }, "vrHeadset": { vrPlay: true },
        "Stereoscopic 3D": { screen3d: true }, "Video playback": { disc: true } };

    function tagParts(p) {
        try {
            var d = GDT.getDataStore("TAGMod").data;
            var c = d && d.consoles && d.consoles[p.id];
            return c && c.features && c.features.length ? c.features : null;
        } catch (e) { return null; }
    }

    // Capabilities by era, for a platform the table does not know.
    function eraCaps(p) {
        var caps = {};
        if (publishedFrom(p, D_1993)) caps.net = true;
        if (publishedFrom(p, CD_ERA)) caps.disc = true;
        return caps;
    }

    var _derived = {};
    function derivedCaps(p) {
        var key = p.id + "|" + p.published;
        if (_derived[key]) return _derived[key];
        var caps, parts = p.isCustom ? tagParts(p) : null;
        if (parts) {
            caps = {};
            parts.forEach(function (id) { var c = TAG_PART_CAPS[id]; if (c) for (var k in c) caps[k] = c[k]; });
        } else {
            caps = eraCaps(p);
        }
        _derived[key] = caps;
        return caps;
    }

    // A platform another mod added: neither the game's own, nor one of this
    // mod's (their pictures sit in the mod's folder), nor a studio's console.
    function isForeign(p) {
        if (!p || p.isCustom || p.acPeerOwner) return false;
        if (A._vanillaPlatformIds && A._vanillaPlatformIds.indexOf(p.id) >= 0) return false;
        var root = typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "";
        if (root && p.iconUri && String(p.iconUri).indexOf(root) === 0) return false;
        return true;
    }

    // A platform from another mod can state its own in an acCaps field on
    // the object it gives GDT.addPlatform (MODDING.txt), in the same form as
    // the table.
    function entryOf(p) {
        if (!p) return null;
        if (p.isCustom || p.acPeerOwner) return p.acCaps || derivedCaps(p);
        if (CAPS[p.name]) return CAPS[p.name];
        if (!isForeign(p)) return null;
        return p.acCaps && typeof p.acCaps === "object" ? p.acCaps : derivedCaps(p);
    }

    // What a studio's console can do, for its copies in other games.
    function capsOf(p) {
        var e = entryOf(p);
        var out = {};
        if (e) for (var k in e) if (e.hasOwnProperty(k)) out[k] = e[k];
        return out;
    }

    function atOrAfter(dateStr) {
        var co = GameManager.company;
        if (!co || !dateStr) return false;
        try { return co.currentWeek >= General.getWeekFromDateString(dateStr); } catch (e) { return false; }
    }

    function flagOn(v) {
        if (v === true) return true;
        if (typeof v === "string" && v.indexOf("/") > 0) return atOrAfter(v);
        return false;
    }

    // Whether one platform has a capability now. A studio's own modem for
    // the platform counts as a network.
    function ownModem(p) {
        var co = GameManager.company;
        return !!(co && co.flags && co.flags.acModems && p && co.flags.acModems[p.id]);
    }
    function nativeNet(p) {
        var e = entryOf(p);
        if (!e) return false;
        if (e.netFrom && atOrAfter(e.netFrom)) return true;
        return flagOn(e.net);
    }
    function platformHas(p, cap) {
        var e = entryOf(p);
        if (cap === "net") return ownModem(p) || nativeNet(p);
        if (!e) return false;
        if (cap === "touch") return !!e.touch;
        if (cap === "touchOnly") return e.touch === "only";
        // A VR platform is a headset; a computer can also run VR games from
        // the VR era (vrPlay), without every game on it being expected to.
        if (cap === "vrDevice") return flagOn(e.vr);
        if (cap === "vr" && flagOn(e.vrPlay)) return true;
        // A capability can end (cap + "To"), as 3D on PCs did.
        if (e[cap + "To"] && atOrAfter(e[cap + "To"])) return false;
        return flagOn(e[cap]);
    }

    // An accessory with a service (accFrom, accTo) exists only while it runs.
    function officialAccessory(p) {
        var e = entryOf(p);
        if (!(e && e.net === "acc" && !(e.netFrom && atOrAfter(e.netFrom)))) return false;
        if (e.accFrom && !atOrAfter(e.accFrom)) return false;
        if (e.accTo && atOrAfter(e.accTo)) return false;
        return true;
    }

    // Share of a game's platforms that can run something with these caps.
    function fraction(game, caps) {
        var ps = (game && game.platforms) || [];
        if (!ps.length || !caps || !caps.length) return 1;
        var ok = 0;
        for (var i = 0; i < ps.length; i++) {
            var all = true;
            for (var c = 0; c < caps.length; c++) {
                var cs = String(caps[c]).split("|"), any = false;
                for (var k = 0; k < cs.length; k++) if (platformHas(ps[i], cs[k])) any = true;
                if (!any) all = false;
            }
            if (all) ok++;
        }
        return ok / ps.length;
    }

    // A cap counts for a game when at least one of its platforms has it.
    function gameHas(game, cap) {
        return fraction(game, [cap]) > 0;
    }

    // Platform fit rules (engineDesignFit.js): a touch-only platform expects
    // Touch controls, a VR platform VR mode.
    function gameRules(game) {
        var out = [];
        var ps = (game && game.platforms) || [];
        if (ps.length && ps.every(function (p) { return platformHas(p, "touchOnly"); })) out.push({ scope: "p:touch", block: { exp: ["touchControls"] } });
        if (ps.length && ps.every(function (p) { return platformHas(p, "vrDevice"); })) out.push({ scope: "p:vr", block: { exp: ["vrMode"] } });
        return out;
    }

    // ── The modem decision ────────────────────────────────────────────────────
    // Online multiplayer on a platform without a network comes with a
    // decision when development starts, after real add-ons (XBAND, Sega Channel,
    // Satellaview, NetLink, Randnet, the Mobile Adapter GB): build the
    // studio's own modem accessory (built: only some players buy a
    // third-party modem; it brings hype and some bugs, and later games on the
    // platform have it for free, at the same share), use the official
    // accessory where one existed (three quarters, for a smaller fee to
    // support it: not every player owned one) or play locally (half, free).
    // The price and the share keep it a real choice: a modem that counted in
    // full for 5 % of the game's cost was bought in 90 % of 78 decisions.
    var MODEM_ID = "allconsoles2026-ed-modem";
    var MODEM_IMG = (typeof allconsoles2026_modPath !== "undefined" ? allconsoles2026_modPath : "") + "/images/notifications/fax_modem.png";
    var MODEM = { costShare: 0.10, costMin: 100000, costMax: 4000000, built: 0.85, hype: 10, bugShare: 0.03, bugMin: 3,
        acc: 0.75, accShare: 0.02, accMin: 20000, accMax: 800000, local: 0.5 };

    function netless(game) {
        var ps = (game && game.platforms) || [];
        return ps.filter(function (p) { return p && !platformHas(p, "net"); });
    }

    // A platform whose network arrives within SOON_WEEKS (a console's online
    // service such as Xbox Live, or the PS2 slim with its built-in port) is
    // not asked about: the game most likely ships after it, and a platform
    // without a decision counts in full. The question comes when development
    // starts, so without this a game begun just before Xbox Live was asked
    // and a modem bought then went to waste once the service opened.
    var SOON_WEEKS = 24;

    function netDate(p) {
        var e = entryOf(p);
        if (!e) return null;
        if (typeof e.netFrom === "string" && e.netFrom.indexOf("/") > 0) return e.netFrom;
        if (typeof e.net === "string" && e.net.indexOf("/") > 0) return e.net;
        return null;
    }

    function netSoon(p) {
        var d = netDate(p), co = GameManager.company;
        if (!d || !co) return false;
        var w = weekOf(d);
        return !isNaN(w) && w > co.currentWeek && w - co.currentWeek <= SOON_WEEKS;
    }

    // The platforms the decision is about.
    function asked(game) {
        return netless(game).filter(function (p) { return !netSoon(p); });
    }

    // Why a platform has no network: an official adapter most owners did not
    // buy (PS2, GameCube, Saturn), a console service that has not opened yet
    // (Xbox before Xbox Live, DS before Nintendo Wi-Fi Connection), or none.
    function lackKind(p) {
        if (officialAccessory(p)) return "adapter";
        var e = entryOf(p);
        if (e && !e.computer && netDate(p)) return "later";
        return "none";
    }

    function listNames(ps) {
        var n = ps.map(function (p) { return p.name; });
        if (n.length < 2) return n.join("");
        return "{0} and {1}".localize().format(n.slice(0, -1).join(", "), n[n.length - 1]);
    }

    function modemText(g, lacking) {
        var groups = { none: [], adapter: [], later: [] };
        lacking.forEach(function (p) { groups[lackKind(p)].push(p); });
        var parts = [];
        if (groups.none.length) parts.push((groups.none.length > 1 ? "{0} have no network to play on.".localize() : "{0} has no network to play on.".localize()).format(listNames(groups.none)));
        if (groups.adapter.length) parts.push((groups.adapter.length > 1 ?
            "{0} can only play online with their makers' network adapters, which most owners do not have.".localize() :
            "{0} can only play online with its maker's network adapter, which most owners do not have.".localize()).format(listNames(groups.adapter)));
        if (groups.later.length) parts.push((groups.later.length > 1 ? "{0} have no online service yet.".localize() : "{0} has no online service yet.".localize()).format(listNames(groups.later)));
        var how = groups.adapter.length ?
            "We could build our own modem accessory, as XBAND and the Sega Channel did, support the official adapter, or let players there play together locally instead.".localize() :
            "We could build our own modem accessory, as XBAND and the Sega Channel did, or let players there play together locally instead.".localize();
        return "{0} is meant to be played online, but {1}".localize().format(g.title, parts.join(" ")) + "\n\n" + how;
    }

    function hasOnline(game) {
        var fs = (game && game.features) || [];
        for (var i = 0; i < fs.length; i++) if (fs[i] && fs[i].acModem) return true;
        return false;
    }

    function modemCost(game) {
        var c = Math.round(((game && game.costs) || 0) * MODEM.costShare / 1000) * 1000;
        return Math.min(MODEM.costMax, Math.max(MODEM.costMin, c));
    }

    function accessoryCost(game) {
        var c = Math.round(((game && game.costs) || 0) * MODEM.accShare / 1000) * 1000;
        return Math.min(MODEM.accMax, Math.max(MODEM.accMin, c));
    }

    function onlineFactor(game) {
        // A platform that is gone (a removed or disabled mod's) is null in
        // the game's list and counts as neither.
        var ps = ((game && game.platforms) || []).filter(function (p) { return !!p; });
        if (!ps.length) return 1;
        var f = (game.flags && game.flags.acModem) || null, sum = 0;
        for (var i = 0; i < ps.length; i++) {
            if (nativeNet(ps[i])) sum += 1;
            else if (ownModem(ps[i])) sum += MODEM.built;
            else if (f && typeof f[ps[i].id] === "number") sum += f[ps[i].id];
            else sum += 1;
        }
        return sum / ps.length;
    }

    // The game's decisions show at most three buttons. Cutting online play
    // would never beat playing locally (both cost nothing), so it is not offered.
    function modemOptions(game) {
        var opts = [{ k: "build", text: "Build our own modem ({0} cr.)".localize().format(UI.getShortNumberString(modemCost(game))) }];
        if (asked(game).some(officialAccessory)) opts.push({ k: "acc", text: "Use the official accessory ({0} cr.)".localize().format(UI.getShortNumberString(accessoryCost(game))) });
        opts.push({ k: "local", text: "Play locally instead".localize() });
        return opts;
    }

    var modemEvent = {
        id: MODEM_ID,
        isRandom: false,
        maxTriggers: 9999,
        trigger: function (co) {
            var ed = A.engineDesign, g = co && co.currentGame;
            if (!g || !g.flags || g.flags.acModemAsked || !ed || !ed.edActive(g)) return false;
            return hasOnline(g) && asked(g).length > 0;
        },
        getNotification: function (co) {
            var g = co.currentGame;
            g.flags.acModemAsked = true;
            var opts = modemOptions(g);
            g.flags.acModemOpts = opts.map(function (o) { return o.k; });
            // The answer belongs to this game. A decision can wait in the
            // sidebar until another game is in development, and a game whose
            // question was never answered plays locally, the free choice.
            var map = g.flags.acModem || (g.flags.acModem = {});
            asked(g).forEach(function (p) { if (typeof map[p.id] !== "number") map[p.id] = MODEM.local; });
            if (!co.flags) co.flags = {};
            co.flags.acModemFor = g.id;
            return new Notification({
                sourceId: MODEM_ID,
                header: "Online Without a Network".localize(),
                image: MODEM_IMG,
                text: modemText(g, asked(g)),
                options: opts.map(function (o) { return o.text; })
            });
        },
        complete: function (decision) {
            var co = GameManager.company, g = co && co.currentGame;
            var gid = co && co.flags ? co.flags.acModemFor : undefined;
            if (co && gid !== undefined && !(g && g.id === gid)) {
                try { g = co.getGameById(gid); } catch (e0) { g = null; }
            }
            if (co && co.flags) delete co.flags.acModemFor;
            if (!g || !g.flags || !g.flags.acModemOpts || g.flags.acModemChoice) return;
            var inDev = g === co.currentGame;
            var k = g.flags.acModemOpts[decision];
            var lacking = asked(g), map = g.flags.acModem || (g.flags.acModem = {});
            if (k === "build") {
                co.adjustCash(-modemCost(g), "Modem accessory".localize());
                if (!co.flags.acModems) co.flags.acModems = {};
                lacking.forEach(function (p) { co.flags.acModems[p.id] = true; map[p.id] = MODEM.built; });
                // Hype and the extra bugs only while the game is still made.
                if (inDev) {
                    if (typeof g.hypePoints === "number") g.hypePoints += MODEM.hype;
                    var pts = (g.designPoints || 0) + (g.technologyPoints || 0);
                    g.bugs = (g.bugs || 0) + Math.max(MODEM.bugMin, Math.round(pts * MODEM.bugShare));
                }
            } else if (k === "acc") {
                co.adjustCash(-accessoryCost(g), "Modem accessory".localize());
                lacking.forEach(function (p) { map[p.id] = officialAccessory(p) ? MODEM.acc : MODEM.local; });
            } else if (k === "local") {
                lacking.forEach(function (p) { map[p.id] = MODEM.local; });
            } else {
                lacking.forEach(function (p) { map[p.id] = 0; });
            }
            g.flags.acModemChoice = k || "cut";
        }
    };

    if (typeof GDT !== "undefined" && GDT.addEvent) {
        try { GDT.addEvent(modemEvent); } catch (e) {}
    }

    // ── Custom consoles ───────────────────────────────────────────────────────
    // The console builder offers the graphics steps and hardware for the
    // capabilities instead of engine parts: a network adapter once
    // Networking: Netcode is researched, or from the Xbox Live era an online
    // service (the adapter and a service to play on, worth twice as much), a
    // stereo or a surround sound chip once Audio has sampled audio or
    // surround sound, a motion sensor, a touchscreen, a 3D screen and a VR
    // headset once those design options are unlocked, and a disc drive from
    // the CD era. Items with a group are a choice of one, as the game's own
    // Multiplayer and Online play are. A console built with them has the
    // capabilities; the headset lets it run VR games without every game on
    // it being expected to use VR. The items sit in Research.engineItems so
    // the game's console code finds them by id (it sums their values into
    // the console's quality, 22 of them counting as a full feature list);
    // they are never researched or offered anywhere else. engineCost sets
    // the price in the builder where the game's price for the value is too
    // high (the game charges 100 x the engine cost).
    var HW = [
        { key: "net", name: "Network adapter", v: 6, group: "acHwNet", cap: { net: true } },
        { key: "online", name: "Online service", v: 12, engineCost: 180000, group: "acHwNet", cap: { net: true } },
        { key: "sound", name: "Stereo sound chip", v: 4, group: "acHwSound" },
        { key: "surround", name: "Surround sound chip", v: 6, group: "acHwSound" },
        { key: "motion", name: "Motion sensor", v: 4, cap: { motion: true } },
        { key: "touch", name: "Touchscreen", v: 4, cap: { touch: "also" } },
        { key: "screen3d", name: "3D screen", v: 4, cap: { screen3d: true } },
        { key: "vr", name: "VR headset", v: 8, cap: { vrPlay: true } },
        { key: "disc", name: "Disc drive", v: 4, cap: { disc: true } }
    ];
    var HW_PREFIX = "allconsoles2026-ed-hw-";

    function hwItem(h) {
        var id = HW_PREFIX + h.key;
        var list = Research.engineItems;
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
        var it = { id: id, name: h.name, v: h.v, category: "Hardware", categoryDisplayName: "Hardware", consolePart: true, acHw: h.key,
            canResearch: function () { return false; } };
        if (h.group) it.group = h.group;
        if (h.engineCost) it.engineCost = h.engineCost;
        if (A.l10n) { A.l10n(it, ["name", "categoryDisplayName"]); }
        list.push(it);
        return it;
    }

    function hwOffered(co, h) {
        var ed = A.engineDesign;
        if (!co || !ed) return false;
        var has = function (it) { return it && co.researchCompleted.indexOf(it) >= 0; };
        if (h.key === "net") return has(ed.item("net:online"));
        if (h.key === "online") return has(ed.item("net:online")) && atOrAfter(D_XBL);
        if (h.key === "sound") return has(ed.item("audio:sampled"));
        if (h.key === "surround") return has(ed.item("audio:surround"));
        if (h.key === "motion") return has(ed.item("motionControls"));
        if (h.key === "touch") return has(ed.item("touchControls"));
        if (h.key === "screen3d") return has(ed.item("stereo3d"));
        if (h.key === "vr") return has(ed.item("vrMode"));
        if (h.key === "disc") return atOrAfter(CD_ERA);
        return false;
    }

    // The hardware keys a project or a list of feature ids was built with.
    function hwKeys(ids) {
        var out = [];
        (ids || []).forEach(function (id) {
            if (typeof id === "string" && id.indexOf(HW_PREFIX) === 0) out.push(id.slice(HW_PREFIX.length));
        });
        return out;
    }

    // A console's tech level is the average of its graphics parts and its
    // points are 500 x that level. The game lists graphics for a console only
    // once the studio has researched Custom Game Engine, so without it the
    // list was empty and the build started at 0 points and never moved. The
    // basic kit's 2D graphics, which the studio's games already use, stand in.
    function isGraphics(it) { return !!(it && it.group === "graphic-type"); }
    function hasGraphics(list) {
        for (var i = 0; i < list.length; i++) if (isGraphics(list[i])) return true;
        return false;
    }
    function basicGraphics() { return (typeof Research !== "undefined" && Research.TwoDGraphicsV1) || null; }
    function itemById(id) {
        var all = (typeof Research !== "undefined" && Research.getAllItems) ? Research.getAllItems() : [];
        for (var i = 0; i < all.length; i++) if (all[i] && all[i].id === id) return all[i];
        return null;
    }

    // The console being finished. TAG looks each of its parts up in the list
    // while the console is created and fails on one that is gone (the basic
    // graphics leave the list once Custom Game Engine is researched).
    var finishing = null;

    var noGfxReported = false;
    // A build without graphics (started before the stand-in existed, or with
    // graphics left out of the build) has 0 points and never finishes: it gets
    // the basic graphics and their points. The repair is a known case, so it
    // goes to the local log only.
    function repairConsoleProject(p, where) {
        if (!p || p.id !== "custom console") return false;
        var started = typeof p.startPoints === "number";
        if (started ? p.startPoints > 0 : p.pointsCost > 0) return false;
        var g = basicGraphics();
        if (!g) return false;
        var feats = p.features || (p.features = []);
        var gotGfx = feats.some(function (id) { return isGraphics(itemById(id)); });
        if (!gotGfx) feats.unshift(g.id);
        if (!(p.techLevel > 0)) p.techLevel = g.techLevel || 1;
        var pts = Math.floor(500 * p.techLevel);
        p.pointsCost = pts;
        if (started) { p.startPoints = pts; p.remainingPoints = pts; p.progress = 0; }
        if (!noGfxReported && A.logDebug) {
            noGfxReported = true;
            var co = GameManager.company;
            try {
                A.logDebug("Console build without graphics repaired", "at " + where + ", engine " +
                    !!(co && co.canDevelopEngine && co.canDevelopEngine()) + ", parts " + feats.length);
            } catch (e) {}
        }
        return true;
    }

    // Each hook goes on once per session: mod.allLoaded fires again when a
    // later GDT.loadJs empties the queue, and wrapping again over another
    // mod's wrapper let that mod point its wrapper back at this one, a loop
    // (see ACM.loopGuard in main.js). The functions as they were when this
    // file ran are the loop bases.
    var hooked = {};
    if (typeof GameManager !== "undefined" && A.noteLoopBase) {
        A.noteLoopBase("GameManager.startProject", GameManager.startProject);
        A.noteLoopBase("GameManager.finishCustomConsole", GameManager.finishCustomConsole);
    }
    function installConsoles() {
        if (typeof Research === "undefined" || typeof General === "undefined") return;
        HW.forEach(hwItem);
        if (!hooked.list && typeof General.getAvailableFeaturesForConsole === "function") {
            hooked.list = true;
            var origList = General.getAvailableFeaturesForConsole;
            // The parts of the console being finished stay in the list.
            var withFinishing = function (list) {
                if (!finishing || !finishing.features) return list;
                var have = {};
                list.forEach(function (it) { if (it) have[it.id] = true; });
                finishing.features.forEach(function (id) {
                    if (typeof id !== "string" || have[id]) return;
                    var it = null;
                    if (id.indexOf(HW_PREFIX) === 0) {
                        HW.forEach(function (h) { if (HW_PREFIX + h.key === id) it = hwItem(h); });
                    } else it = itemById(id);
                    if (it) { list.push(it); have[id] = true; }
                });
                return list;
            };
            General.getAvailableFeaturesForConsole = function () {
                var list = origList.apply(this, arguments) || [];
                if (!hasGraphics(list) && basicGraphics()) list = [basicGraphics()].concat(list);
                if (!A.engineDesign) return withFinishing(list.slice());
                var co = GameManager.company, seen = {};
                // The game's list can carry the always-available 2D step twice.
                var out = list.filter(function (it) {
                    if (!it || it.group !== "graphic-type" || seen[it.id]) return false;
                    seen[it.id] = true;
                    return true;
                });
                HW.forEach(function (h) { if (hwOffered(co, h)) out.push(hwItem(h)); });
                return withFinishing(out);
            };
            General.getAvailableFeaturesForConsole._acCaps = true;
        }
        if (!hooked.start && typeof GameManager.startProject === "function") {
            hooked.start = true;
            var origStart = GameManager.startProject;
            var callStart = A.loopGuard("GameManager.startProject", "platformCaps.js startProject");
            var start = function (project) {
                try { repairConsoleProject(project, "start"); } catch (e) {}
                return callStart(start, origStart, GameManager.startProject, this, arguments);
            };
            for (var sk in origStart) if (origStart.hasOwnProperty(sk)) start[sk] = origStart[sk];
            start._acCaps = true;
            GameManager.startProject = start;
        }
        if (!hooked.finish && typeof GameManager.finishCustomConsole === "function") {
            hooked.finish = true;
            var origFinish = GameManager.finishCustomConsole;
            var callFinish = A.loopGuard("GameManager.finishCustomConsole", "platformCaps.js finishCustomConsole");
            var finish = function (project) {
                var co = GameManager.company, before = co ? co.licencedPlatforms.length : 0;
                var was = finishing;
                finishing = project || null;
                var r;
                try { r = callFinish(finish, origFinish, GameManager.finishCustomConsole, this, arguments); } finally { finishing = was; }
                try {
                    if (co && co.licencedPlatforms.length > before) {
                        var p = co.licencedPlatforms[co.licencedPlatforms.length - 1];
                        var caps = {}, feats = (project && project.features) || [];
                        feats.forEach(function (id) {
                            HW.forEach(function (h) { if (id === HW_PREFIX + h.key) for (var k in h.cap) caps[k] = h.cap[k]; });
                        });
                        // A build started before the console hardware existed
                        // (consoleBuild.js stamps acBuild when one starts) has
                        // the game's parts: they give the caps, as TAG's stored
                        // parts do, and with none of them the era decides.
                        if (project && !project.acBuild && !hwKeys(feats).length) {
                            var old = {}, any = false;
                            feats.forEach(function (id) {
                                var c = TAG_PART_CAPS[id];
                                if (c) { any = true; for (var k in c) old[k] = c[k]; }
                            });
                            caps = any ? old : null;
                        }
                        if (p && p.isCustom && caps) p.acCaps = caps;
                    }
                } catch (e) {}
                return r;
            };
            finish._acCaps = true;
            GameManager.finishCustomConsole = finish;
        }
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, installConsoles);
        if (GDT.eventKeys.saves && GDT.eventKeys.saves.loaded) {
            GDT.on(GDT.eventKeys.saves.loaded, function () {
                try { repairConsoleProject(GameManager.currentHwProject, "load"); } catch (e) {}
            });
        }
    }

    A.platformCaps = {
        CAPS: CAPS,
        MODEM: MODEM,
        platformHas: platformHas,
        officialAccessory: officialAccessory,
        fraction: fraction,
        gameHas: gameHas,
        gameRules: gameRules,
        onlineFactor: onlineFactor,
        SOON_WEEKS: SOON_WEEKS,
        netSoon: netSoon,
        modemAsked: asked,
        modemText: modemText,
        modemCost: modemCost,
        accessoryCost: accessoryCost,
        modemEvent: modemEvent,
        HW: HW,
        HW_PREFIX: HW_PREFIX,
        hwOffered: hwOffered,
        hwKeys: hwKeys,
        capsOf: capsOf,
        isForeign: isForeign,
        entryOf: entryOf
    };
})();
