// ******************************************************************************************
// FILE: platformSets.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.1
// ******************************************************************************************
// PURPOSE:
//   Data and definitions for the Platform Set dropdown on the new game screen.
//   Each set restricts the platform pool for the whole run. The dropdown UI and
//   the filter that mutates Platforms.allPlatforms live in code_after.js; this
//   file only answers "does platform X belong to set Y".
//
// ADDING A NEW SET:
//   One entry in DEFS. match(p, ctx) receives a platform object and returns
//   true when the platform is part of the set; match: null means "no filter".
//   ctx.vanillaIds is the id-map captured by code_after.js. The dropdown and
//   the filter pick up new entries automatically. Keys are persisted in
//   company.flags.acPlatformSet, so never reuse an old key for a different
//   meaning; an unknown key (removed set loaded from an old save) fails open
//   to All Platforms.
//
// ADDING A NEW PLATFORM:
//   Classification is by the platform's runtime name (the name field, i.e.
//   after overrideVanilla renames vanilla platforms). A new platform needs:
//   a NICHE entry when its IRLSales in GDT_Input_Data.tsv is below 3M
//   (regenerate with _scripts, or add by hand), plus a GENERAL_COMPUTERS /
//   PHONES_TABLETS / COMMUNICATION_DEVICES / TV_MEDIA_SYSTEMS / TOYS_EDU
//   entry when one of those applies.
//   Unlisted names default to: mainstream, dedicated gaming, not a toy,
//   unless the platform carries an acSets field (another mod's platform).
// ******************************************************************************************

(function () {

    // General-purpose computer lines whose primary identity is productivity,
    // education or general computing. Excluded by Dedicated Gaming. Games-first
    // home computers (C64, Spectrum, Amiga, MSX, PC-8801, X68000 and friends)
    // stay in the set, as do dedicated console derivatives such as C64GS,
    // GX4000, Zemmix and FM Towns Marty. The line here is the machine's primary
    // identity, not merely whether games existed for it. The PC is not listed:
    // in this game it stands for the gaming PC market (its later pictures are
    // gaming rigs), the set already holds gaming PCs such as Steam Deck and
    // ROG Ally, and without it the set lacks the free platform every other
    // pool has. The 1981 IBM PC, Linux and the Mac line stay out.
    var GENERAL_COMPUTERS = [
        "IBM PC", "Linux", "BBC Micro", "Amstrad PCW", "Apple II",
        "Commodore 128", "Electronika BK", "PC-9801", "TI-99/4A",
        "TRS-80", "TRS-80 Color Computer", "ZX81", "Commodore PET",
        "Macintosh", "68K Macintosh", "Power Macintosh", "iMac G3",
        "Intel Mac", "Apple Silicon Mac"
    ];

    // Phones and tablets. Excluded by Dedicated Gaming.
    var PHONES_TABLETS = [
        "iPhone", "iPad", "Surface", "Android", "iPod touch", "Windows Phone", "Java ME Phones"
    ];

    // General-purpose handheld communication devices. Excluded by Dedicated
    // Gaming. Cybiko combined messaging, organizer and application functions
    // with games, but its primary identity was a teen communicator.
    var COMMUNICATION_DEVICES = [
        "Cybiko"
    ];

    // General-purpose TV/media boxes and multimedia appliances. Excluded by
    // Dedicated Gaming. Gaming-first microconsoles (Ouya, GameStick, M.O.J.O.,
    // Zeebo, PlayStation TV, NVIDIA SHIELD and Steam Machines) stay in the set.
    var TV_MEDIA_SYSTEMS = [
        "Google TV", "Apple TV", "Fire TV", "Fire TV Cube", "Nexus Player",
        "CD-i", "Commodore CDTV", "LaserActive", "Nuon", "Pippin",
        "Video Information System"
    ];

    // Children's edutainment, teaching systems and toy-first platforms.
    // Action Max belongs beside the mechanically similar Video Challenger;
    // BBC Bridge Companion is adult edutainment, and HyperScan combines tween
    // video gaming with collectible toys. Light Games and Variety are
    // games-first and are not listed. Kid-targeted but game-first hardware
    // (GameKing, Mega Duck, 3D Gamate) also stays out. Excluded by No Toys &
    // Edutainment.
    var TOYS_EDU = [
        "V.Smile", "V.Smile Baby Infant Development System", "V.Flash",
        "Leapster", "Didj", "Leapster Explorer",
        "InnoTab", "MobiGo", "Kids Pad", "VTech Socrates", "PreComputer 1000",
        "Children's Discovery System", "VideoSmarts", "Sega Pico",
        "Advanced Pico Beena", "iXL", "Terebikko", "Net Jet",
        "Video Challenger", "Video Driver", "LJN Video Art", "K-Magic", "Barcode Battler",
        "Etch A Sketch Animator 2000", "View-Master Interactive Vision",
        "Picno", "digiBLAST", "Action Max", "BBC Bridge Companion",
        "HyperScan", "Playdia", "Tomy Tutor"
    ];

    // Platforms below 3M real-world units (tier D and lower). Generated from
    // GDT_Input_Data.tsv 2026-08-08 (IRLSales < 3M; the zero-unit rows PC,
    // iPhone, iPad and Surface count as mainstream). Mainstream = every name
    // NOT in this list; Underdog Mode = exactly this list.
    var NICHE = [
        "1292 Advanced Programmable Video System", "32X", "3D Gamate",
        "3DO Interactive Multiplayer", "68K Macintosh", "Action Max",
        "Amiga CD32", "Arcadia 2001", "Arduboy", "Atari 5200", "Atari Jaguar",
        "Atari ST", "Atari VCS", "Atari XEGS", "Bally Astrocade", "Barcode Battler",
        "BBC Bridge Companion", "BBC Micro", "Caanoo", "Casio Loopy",
        "Cassette Vision", "CD-i", "CD-ROM² System",
        "Children's Discovery System", "Colorvision", "Commodore 128",
        "Commodore 16", "Commodore 64GS", "Commodore CDTV", "Commodore PET",
        "CreatiVision", "Cybiko", "Digi Casse", "digiBLAST", "Dingoo A320",
        "Electronika BK", "Entex Adventure Vision",
        "Epoch Game Pocket Computer", "Etch A Sketch Animator 2000",
        "Evercade Series", "Fairchild Channel F", "FM-7", "FM Towns", "FM Towns Marty", "Gamate",
        "Game Wave Family Entertainment System", "game.com", "GameKing",
        "GameStick", "GCW Zero", "Genesis Nomad", "Gizmondo", "Google Stadia", "GP2X", "GP32",
        "GX4000", "HyperScan", "IM-26", "InnoTab", "Interton VC 4000",
        "iQue Player", "iXL", "Kids Pad", "K-Magic", "LaserActive",
        "Didj", "Leapster Explorer", "Lenovo Legion Go",
        "Light Games", "LJN Video Art", "Logitech G Cloud", "Lynx",
        "M.O.J.O.", "Macintosh", "Magnavox Odyssey²", "Mega Duck", "Microvision", "MobiGo",
        "Monon Color", "My Vision", "Neo Geo AES", "Neo Geo CD",
        "Neo Geo Pocket", "Neo Geo Pocket Color",
        "Net Jet", "Nex Playground", "Nexus Player", "Nuon", "NVIDIA SHIELD Portable",
        "Oculus Go", "Oculus Quest", "Oculus Rift", "Ouya", "Palmtex PVS",
        "Pandora", "PC Engine SuperGrafx", "PC-8801", "PC-FX", "Pegasus",
        "Picno", "Pippin", "Playdate", "Playdia", "PlayStation TV",
        "Pokémon mini", "PreComputer 1000", "Pro Screen", "PV-1000",
        "ROG Ally", "R-Zone", "Satellaview", "Sega CD",
        "Sega Mark III", "SG-1000", "Sharp X1", "Sharp X68000", "SHG Black Point", "Steam Frame", "Steam Machines (2015)",
        "Super A'Can", "Super Cassette Vision", "Terebikko",
        "Thumby", "TI-99/4A", "Tomy Tutor", "TRS-80", "TRS-80 Color Computer",
        "TurboExpress", "TurboGrafx-16", "TurboGrafx-CD", "V.Flash",
        "V.Smile Baby Infant Development System", "Variety", "Vectrex",
        "VIC-20", "Video Challenger", "Video Driver",
        "Video Information System", "Videopac+ G7400", "VideoSmarts",
        "View-Master Interactive Vision", "Vii", "Virtual Boy",
        "VTech Socrates", "Watara Supervision", "WonderSwan",
        "WonderSwan Color", "XaviXPORT", "Zeebo", "Zemmix", "Zodiac", "ZX81"
    ];

    // Vanilla Plus: the original game's platforms plus these. Picked from the
    // play statistics (2026-11-12, 1,248 saves that could choose any of them):
    // the platforms players developed for most in each era, spread over the
    // whole timeline, with more of them early because most saves are in the
    // early years. Six exist in the first year, so the prologue needs no
    // special start like Vanilla only. The key "vplus" is not "vanillaplus",
    // which another mod already adds to this list.
    var VANILLA_PLUS = [
        "Arcade Machine", "Atari 2600", "Apple II", "Intellivision", "Game & Watch", "IBM PC",
        "PC-9801", "ZX Spectrum", "Amiga", "Family Computer Disk System", "Atari 7800", "Lynx",
        "Sega Saturn", "Virtual Boy", "Game Boy Color",
        "Game Boy Advance", "Game Boy Advance SP", "Android", "Nintendo DSi",
        "3DS", "PlayStation Vita", "PlayStation VR", "Xbox One X",
        "Steam Deck", "PlayStation VR2", "Nintendo Switch 2", "Steam Machine"
    ];

    function toSet(arr) {
        var s = {};
        for (var i = 0; i < arr.length; i++) s[arr[i]] = true;
        return s;
    }
    var _general = toSet(GENERAL_COMPUTERS);
    var _phones = toSet(PHONES_TABLETS);
    var _communicators = toSet(COMMUNICATION_DEVICES);
    var _tvMedia = toSet(TV_MEDIA_SYSTEMS);
    var _toys = toSet(TOYS_EDU);
    var _niche = toSet(NICHE);
    var _vplus = toSet(VANILLA_PLUS);

    // A platform from another mod can place itself with an acSets field on
    // the object it gives GDT.addPlatform (MODDING.txt): any of "niche",
    // "computer", "phone", "communicator", "tvmedia" and "toy".
    function tagged(p, tag) {
        var s = p && p.acSets;
        return !!(s && typeof s.indexOf === "function" && s.indexOf(tag) >= 0);
    }

    // Set definitions, in dropdown order. Labels and descriptions are
    // player-visible and are the English keys of translations.js; the
    // dropdown in code_after.js renders them through .localize() and shows
    // the selected set's description under it.
    var DEFS = [
        {
            key: "all",
            label: "All Platforms",
            desc: "Every platform in the game.",
            match: null
        },
        {
            key: "vanilla",
            label: "Vanilla only",
            desc: "Only the platforms from the original game.",
            match: function (p, ctx) { return !!ctx.vanillaIds[p.id]; }
        },
        {
            key: "vplus",
            label: "Vanilla Plus",
            desc: "The original game's platforms plus the ones players use most from every era.",
            match: function (p, ctx) { return !!ctx.vanillaIds[p.id] || !!_vplus[p.name]; }
        },
        {
            key: "mainstream",
            label: "Mainstream",
            desc: "Only the platforms that sold at least 3 million units.",
            match: function (p) { return !_niche[p.name] && !tagged(p, "niche"); }
        },
        {
            key: "dedicated",
            label: "Dedicated Gaming",
            desc: "Only platforms made mainly for games, plus the PC: no other computers, phones, tablets or TV and media boxes.",
            match: function (p) {
                return !_general[p.name] && !_phones[p.name] &&
                    !_communicators[p.name] && !_tvMedia[p.name] &&
                    !tagged(p, "computer") && !tagged(p, "phone") &&
                    !tagged(p, "communicator") && !tagged(p, "tvmedia");
            }
        },
        {
            key: "notoys",
            label: "No Toys & Edutainment",
            desc: "Every platform except toys and learning systems for children.",
            match: function (p) { return !_toys[p.name] && !tagged(p, "toy"); }
        },
        {
            key: "underdog",
            label: "Underdog Mode",
            desc: "Only the platforms that sold under 3 million units.",
            match: function (p) { return !!_niche[p.name] || tagged(p, "niche"); }
        },
        {
            // The picker (platformPicker.js) fills ctx.customNames; when the
            // stored list is missing or empty the match fails open so a
            // broken save degrades to All Platforms.
            key: "custom",
            label: "Custom...",
            desc: "The platforms you picked yourself.",
            match: function (p, ctx) {
                if (!ctx.customNames) return true;
                // Compatibility for Custom rosters saved before the platform's
                // display name was corrected from "Leapster Didj" to "Didj".
                if (p.name === "Didj" && ctx.customNames["Leapster Didj"]) return true;
                return !!ctx.customNames[p.name];
            }
        }
    ];

    window.ACM = window.ACM || {};
    ACM.PLATFORM_SET_DEFS = DEFS;

    // Membership check used by the filter in code_after.js. An unknown key
    // fails open (true = keep the platform) so a save whose set has been
    // removed in a later mod version degrades to All Platforms instead of
    // an empty pool. customNames is a {name: true} map for the "custom"
    // set, or null when no custom list exists.
    ACM.platformInSet = function (p, setKey, vanillaIds, customNames) {
        if (!p || !setKey || setKey === "all") return true;
        var def = null;
        for (var i = 0; i < DEFS.length; i++) {
            if (DEFS[i].key === setKey) { def = DEFS[i]; break; }
        }
        if (!def || !def.match) return true;
        try {
            return !!def.match(p, { vanillaIds: vanillaIds || {}, customNames: customNames || null });
        } catch (e) {
            return true;
        }
    };

    ACM.platformSetDef = function (setKey) {
        for (var i = 0; i < DEFS.length; i++) if (DEFS[i].key === setKey) return DEFS[i];
        return null;
    };

    // The names of a set's members in the full roster captured at
    // mod.allLoaded (other mods' platforms included), for the new-game
    // screen's count and list. "custom" reads the pending picker list.
    ACM.platformSetNames = function (setKey) {
        var snap = (window.ACM && ACM._allPlatformsSnapshot) ||
            (typeof Platforms !== "undefined" ? Platforms.allPlatforms : null) || [];
        var vIds = (window.ACM && ACM._vanillaPlatformIds) || [];
        var vMap = {};
        for (var vi = 0; vi < vIds.length; vi++) vMap[vIds[vi]] = true;
        var cMap = null;
        if (setKey === "custom") {
            var list = window._acPlatformSetCustomNames;
            if (list && list.length) {
                cMap = {};
                for (var ci = 0; ci < list.length; ci++) cMap[list[ci]] = true;
            }
        }
        var names = [];
        for (var si = 0; si < snap.length; si++) {
            var sp = snap[si];
            if (sp && sp.name && ACM.platformInSet(sp, setKey, vMap, cMap)) names.push(sp.name);
        }
        return names;
    };
})();
