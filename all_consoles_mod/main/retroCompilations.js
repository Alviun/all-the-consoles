// ******************************************************************************************
// FILE: retroCompilations.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// Classic compilations: the fixed-library retro re-issues (NES Classic Edition, SNES
// Classic Edition, Sega Genesis Mini, Neo Geo Mini, Neo Geo X, Atari Flashback, Master
// System 3 Collection, and since 2026-09-12 THEC64 Mini, PlayStation Classic,
// TurboGrafx-16 Mini, THEA500 Mini and Sega Genesis Mini 2) are not development
// targets, so they are not platforms. Each is an event on its real launch week
// instead: if the studio has released games on the original hardware, the publisher
// offers to license the best of them for the compilation. Flat fee, or a royalty
// gamble. Nothing is shown to a studio without qualifying titles. Model revisions and
// the Neo Geo X licence termination follow as news for studios whose titles were
// included.
//
//   fee per title = 5e6 x market value x unit price x FEE_FACTOR x (score / 10)^2
//
// Market values are Livscykelmodellen values (retro category, a = 0.15): the first
// seven had them as platforms, the five 2026-09-12 additions are computed from the
// unit figures documented in CLAUDE.md (Classic compilations).
// State: company.flags.acRetro[id] = { fired, included, fee, titles }.
// ******************************************************************************************

(function () {
    if (typeof GDT === "undefined" || !GDT.addEvent) return;

    var IMG = allconsoles2026_modPath + "/images/retro/";
    // 0.1: one score-8 NES title pays ~870k in 2016 (about 6 % of a medium game's
    // sales then); three score-9 titles on the SNES Classic ~4M. One or two titles
    // is the common case, so the constant is set for that, not for the maximum.
    var FEE_FACTOR = 0.1;
    var UNIT_PRICE = 7;
    var MAX_TITLES = 3;
    var MIN_SCORE = 6;
    var RIVAL_MIN_SCORE = 7;
    var GAMBLE_WIN = 0.6;
    var GAMBLE_MULT = 1.8;
    var FOLLOWUP_SHARE = 0.25;
    var WINDOW_WEEKS = 48;   // an offer older than a year (old save) is skipped silently

    var COMPILATIONS = [
        {
            id: "ms3collection", name: "Master System 3 Collection", publisher: "Tectoy", date: "13/2/1", value: 0.310,
            sources: ["Master System", "Sega Mark III"], image: "master_system_3_collection.png",
            text: "Tectoy has shipped the Master System 3 Collection in Brazil, a compact system derived from Sega's 8-bit platform. Instead of reusing an original Master System board, it implements compatible hardware in a lower-cost integrated design and stores 74 included games internally. Tectoy is continuing the Master System brand for Brazilian families long after Sega ended new hardware sales in most other regions.",
            followUps: [
                { id: "msevolution", name: "Master System Evolution", date: "19/5/4", image: "master_system_evolution.png", fee: true,
                  text: "Tectoy has shipped the Master System Evolution in Brazil, a redesigned plug-and-play model that grows the built-in library from 74 to 132 games and drops the cartridge slot. {yours}",
                  yours: ["{0} carries over to the new lineup.", "{0} carry over to the new lineup.", "Your titles carry over to the new lineup."] },
                { id: "ms132", name: "Master System (132 games)", date: "28/11/3", image: "master_system_132_games.png", fee: true,
                  text: "Tectoy has shipped a new Master System model with 132 built-in games, keeping the 8-bit line on Brazilian shelves more than three decades after its launch. {yours}",
                  yours: ["{0} remains part of the package.", "{0} remain part of the package.", "Your titles remain part of the package."] }
            ]
        },
        {
            id: "flashback", name: "Atari Flashback", publisher: "Atari", date: "13/10/4", value: 0.324,
            sources: ["Atari 2600", "Atari 7800"], image: "atari_flashback.png",
            text: "Atari has shipped the Flashback, a plug-and-play console resembling a miniaturized Atari 7800. Designed by Atari historian Curt Vendel, it connects directly to the television and includes twenty preinstalled games without accepting cartridges. At $44.95, it targets a nostalgia market that no longer owns a working 2600.",
            followUps: [
                { id: "flashback8gold", name: "Atari Flashback 8 Gold", date: "25/7/3", image: "atari_flashback_8_gold.png", fee: true,
                  text: "AtGames has shipped the Atari Flashback 8 Gold, a refreshed model with HDMI output, wireless controllers and a library of 120 built-in games. {yours}",
                  yours: ["{0} is part of the expanded lineup.", "{0} are part of the expanded lineup.", "Your titles are part of the expanded lineup."] }
            ]
        },
        {
            id: "neogeox", name: "Neo Geo X", publisher: "Tommo and SNK", date: "21/3/4", value: 0.388,
            sources: ["Neo Geo AES", "Neo Geo CD"], image: "neo_geo_x.png",
            text: "SNK and Tommo have shipped the Neo Geo X Gold in North America and Europe, a licensed handheld with twenty preinstalled Neo Geo games, a television dock and a reproduction AES-style arcade stick. The system emulates Neo Geo software rather than using original SNK arcade silicon. At $199.99, the package is aimed primarily at collectors.",
            followUps: [
                { id: "neogeox-licence", name: "Neo Geo X licence terminated", date: "23/5/2", image: "neo_geo_x.png", fee: false,
                  text: "SNK has terminated Tommo's Neo Geo X licence and demanded that manufacture, distribution, marketing and sales cease. Units already sold keep working, and the twenty preinstalled games, {yours}, stay playable, but no further payments will come from the product.",
                  yours: ["{0} among them", "{0} among them", "yours among them"] }
            ]
        },
        {
            id: "nesclassic", name: "NES Classic Edition", publisher: "Nintendo", date: "25/1/2", value: 0.387,
            sources: ["NES", "Family Computer Disk System"], image: "nes_classic_edition.png",
            text: "Nintendo has shipped the NES Classic Edition, a miniature plug-and-play console preloaded with 30 NES titles including Super Mario Bros., The Legend of Zelda, Metroid and Mega Man 2. The unit connects via HDMI and fits in one hand. At $59.99, Nintendo is targeting the nostalgia market with a product that requires no cartridges and no prior knowledge of the original hardware. Initial retail supply is extremely limited."
        },
        {
            id: "snesclassic", name: "SNES Classic Edition", publisher: "Nintendo", date: "25/7/4", value: 0.484,
            sources: ["SNES"], image: "snes_classic_edition.png",
            text: "Nintendo has shipped the SNES Classic Edition, a miniature plug-and-play console preloaded with 21 titles including the previously unreleased Star Fox 2. The library covers Super Mario World, A Link to the Past, Super Metroid, Final Fantasy III and EarthBound. After widespread shortages of the NES Classic Edition, Nintendo states that it has increased production for this release."
        },
        {
            id: "thec64mini", name: "THEC64 Mini", publisher: "Retro Games", date: "25/11/4", value: 0.119,
            sources: ["Commodore 64"], image: "thec64_mini.png",
            text: "Retro Games has shipped THEC64 Mini in Europe, a half-size replica of the Commodore 64 breadbin with 64 built-in games including Boulder Dash, California Games, Impossible Mission, Paradroid, Uridium and Speedball 2. The keyboard is decorative and a classic-style joystick comes in the box, but a USB keyboard turns the unit into a working C64 with BASIC. Video is 720p over HDMI. At 69.99 pounds, Koch Media is distributing it as the first of a planned range of remade home computers."
        },
        {
            id: "neogeomini", name: "Neo Geo Mini", publisher: "SNK", date: "26/2/2", value: 0.062,
            sources: ["Neo Geo AES", "Neo Geo CD"], image: "neo_geo_mini.png",
            text: "SNK has shipped the Neo Geo Mini in Japan, a miniature arcade cabinet with a 3.5-inch built-in screen and 40 preloaded titles from the Neo Geo library including King of Fighters, Metal Slug and Samurai Shodown. The unit can also connect to a television via HDMI. At roughly $100, it targets collectors and fighting-game enthusiasts."
        },
        {
            id: "psclassic", name: "PlayStation Classic", publisher: "Sony", date: "26/5/1", value: 0.228,
            sources: ["PlayStation"], image: "playstation_classic.png",
            text: "Sony has shipped the PlayStation Classic on the 24th anniversary of the original console, a miniature replica preloaded with 20 titles including Final Fantasy VII, Metal Gear Solid, Tekken 3, Resident Evil Director's Cut and Twisted Metal. Two replica controllers without analog sticks come in the box, and the games run on the open-source PCSX ReARMed emulator rather than Sony's own code. At $99.99 the line-up is drawing criticism for the franchises it leaves out and for the PAL versions of several games, and Sony is counting on the buyers who made the NES Classic a hit."
        },
        {
            id: "genesismini", name: "Sega Genesis Mini", publisher: "Sega", date: "26/11/3", value: 0.296,
            sources: ["Sega Genesis"], image: "sega_genesis_mini.png",
            text: "Sega has shipped the Genesis Mini, a miniature plug-and-play reproduction of the classic 16-bit console preloaded with dozens of titles from the Genesis and Mega Drive library. The lineup spans Sonic the Hedgehog, Streets of Rage 2 and Gunstar Heroes. Sega is targeting the same collector audience Nintendo captured with the NES and SNES Classic Edition."
        },
        {
            id: "tg16mini", name: "TurboGrafx-16 Mini", publisher: "Konami", date: "27/3/3", value: 0.098,
            sources: ["PC Engine", "TurboGrafx-16", "TurboGrafx-CD", "CD-ROM² System", "PC Engine SuperGrafx"], image: "turbografx_16_mini.png",
            text: "Konami has shipped the PC Engine mini in Japan, a half-size replica developed with M2 that packs 57 titles from both the Japanese and North American libraries, including Castlevania: Rondo of Blood, R-Type, Bonk's Adventure, Ys Book I and II, Alien Crush and the SuperGrafx game Aldynes. A full-size controller connects over USB and video is HDMI. The TurboGrafx-16 mini for North America and the CoreGrafx mini for Europe have been pushed back by pandemic delays at the factory, and all three versions sell only through Amazon at $99.99."
        },
        {
            id: "thea500mini", name: "THEA500 Mini", publisher: "Retro Games", date: "28/7/2", value: 0.084,
            sources: ["Amiga"], image: "thea500_mini.png",
            text: "Retro Games has shipped THEA500 Mini in Europe, a compact Amiga 500 replica with 25 built-in games including Another World, Speedball 2, The Chaos Engine, Worms: The Director's Cut, Simon the Sorcerer and Alien Breed 3D. It emulates the A500, A600 and A1200 with AGA graphics, ships with a replica two-button mouse and a gamepad, and loads WHDLoad titles from a USB stick. Video is 720p over HDMI with save states, and the North American release follows at the end of May."
        },
        {
            id: "genesismini2", name: "Sega Genesis Mini 2", publisher: "Sega", date: "28/10/3", value: 0.104,
            sources: ["Sega Genesis", "Sega CD"], image: "sega_genesis_mini_2.png",
            text: "Sega has shipped the Genesis Mini 2, modelled on the slimmer second Genesis and preloaded with 60 games that for the first time include Sega CD titles such as Sonic CD, Shining Force CD and Final Fight CD alongside Virtua Racing, After Burner II and Alien Soldier. The unit uses the same chip as the first Mini with more memory and can switch between the sound of the original and the second model. Component shortages have held production to about a tenth of the first Mini, and the console sells through Amazon at $103.99."
        }
    ];

    // _acDescApplied makes code_after.js's release/retire description injector skip
    // these notifications: its fallback matches platform names by word boundary,
    // and "NES" or "Master System" in an offer text would otherwise swap the whole
    // text for that platform's release description. The launch sentences also avoid
    // the injector's trigger phrases ("has released", "has launched").
    function _notif(o) {
        var n = new Notification(o);
        n._acDescApplied = true;
        return n;
    }
    function _state(company) {
        if (!company.flags) company.flags = {};
        if (!company.flags.acRetro) company.flags.acRetro = {};
        return company.flags.acRetro;
    }
    function _week(date) { return General.getWeekFromDateString(date); }
    function _fmt(n) { return UI.getShortNumberString(Math.round(n)); }
    function _onSource(game, comp) {
        if (!game || !game.platforms) return false;
        for (var i = 0; i < game.platforms.length; i++) {
            var p = game.platforms[i];
            if (p && p.name && comp.sources.indexOf(p.name) !== -1) return true;
        }
        return false;
    }
    // Titles already licensed to an earlier compilation, by title string (the state
    // stores names, not ids). Seven source platforms feed more than one product
    // (Sega Genesis into the Mini and the Mini 2, Neo Geo AES/CD into the X and the
    // Mini, Master System into the MS3 Collection), so without this Sega asked for
    // the same game twice at full price. One licence per
    // title: the later machine gets the studio's next best titles instead, or no
    // offer at all. The follow-ups (Flashback 8 Gold, Master System Evolution) are
    // the deliberate re-licensing path and pay FOLLOWUP_SHARE of the original fee.
    function _licensedTitles(company) {
        var seen = {};
        var st = (company && company.flags && company.flags.acRetro) || {};
        for (var k in st) {
            var rec = st[k];
            if (!rec || !rec.included || !rec.titles) continue;
            for (var i = 0; i < rec.titles.length; i++) seen[rec.titles[i]] = true;
        }
        return seen;
    }
    // Released originals on the source hardware with a good score: no expansion packs,
    // ports or remakes, nothing already licensed elsewhere. Best MAX_TITLES by score.
    // The trigger calls this to decide whether an offer appears at all, so both call
    // sites must filter identically or an offer could open with no titles in it.
    function findTitles(company, comp) {
        var out = [];
        var log = company.gameLog || [];
        var licensed = _licensedTitles(company);
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (!g || !(g.score >= MIN_SCORE)) continue;
            var f = g.flags || {};
            if (f.isExtensionPack || f.portOf || f.remakeOf || f.isRemake) continue;
            if (licensed[g.title]) continue;
            if (!_onSource(g, comp)) continue;
            out.push(g);
        }
        out.sort(function (a, b) { return b.score - a.score; });
        return out.slice(0, MAX_TITLES);
    }
    function feeFor(comp, titles) {
        var sum = 0;
        for (var i = 0; i < titles.length; i++) {
            var s = Math.min(10, titles[i].score || 0) / 10;
            sum += 5e6 * comp.value * UNIT_PRICE * FEE_FACTOR * s * s;
        }
        return Math.round(sum / 500) * 500;
    }
    function _titleList(titles) {
        return _quoted(titles.map(function (g) { return g.title; }));
    }
    // The licensed titles are kept as strings in the record (rec.titles), so
    // the results and follow-ups can name them after the games have left
    // the market.
    function _quoted(titles) {
        var names = (titles || []).filter(function (t) { return !!t; }).map(function (t) { return "'" + t + "'"; });
        return _and(names);
    }
    // "A", "A and B", "A, B and C" with the language's own "and".
    function _and(names) {
        if (names.length <= 1) return names.join("");
        return "{0} and {1}".localize().format(names.slice(0, -1).join(", "), names[names.length - 1]);
    }
    // Other studios with a hit on the source hardware get a line in the offer
    // text: multiplayer studios first (their catalog from multiplayer.js,
    // games released up to this game's year), then the AI rivals, two names
    // at most.
    function _rivalLine(comp) {
        try {
            var picks = [];
            try {
                var peers = (window.ACM && ACM.mp) ? ACM.mp.getPeers() : [];
                var nowYear = GameManager.company.getCurrentDate().year;
                for (var m = 0; m < peers.length && picks.length < 2; m++) {
                    var cat = peers[m].cat || [], pbest = null;
                    for (var c = 0; c < cat.length; c++) {
                        var ce = cat[c];
                        if (!ce || !(ce.sc >= RIVAL_MIN_SCORE) || ce.y > nowYear) continue;
                        var plats = ce.pl || [ce.p], onSource = false;
                        for (var q = 0; q < plats.length; q++) if (comp.sources.indexOf(plats[q]) !== -1) onSource = true;
                        if (onSource && (!pbest || ce.sc > pbest.sc)) pbest = ce;
                    }
                    if (pbest) picks.push("{0}'s '{1}'".localize().format(peers[m].name, pbest.t));
                }
            } catch (eMp) {}
            var rivals = window.acGetRivals ? (window.acGetRivals() || []) : [];
            for (var i = 0; i < rivals.length && picks.length < 2; i++) {
                var r = rivals[i];
                if (!r || !r.gameLog) continue;
                var best = null;
                for (var k = 0; k < r.gameLog.length; k++) {
                    var e = r.gameLog[k];
                    if (!e || comp.sources.indexOf(e.platform) === -1 || !(e.score >= RIVAL_MIN_SCORE)) continue;
                    if (!best || e.score > best.score) best = e;
                }
                if (best) picks.push("{0}'s '{1}'".localize().format(r.name, best.title));
            }
            if (!picks.length) return "";
            return "\n\n" + "Also on the line-up: {0}.".localize().format(picks.reduce(function (a, b) { return "{0} and {1}".localize().format(a, b); }));
        } catch (e) { return ""; }
    }
    // The hardware named in the offer is read from the selected titles, not from
    // the first entry in comp.sources: a compilation draws on several machines
    // (Flashback from the 2600 and 7800, NES Classic from the NES and the Disk
    // System), so a fixed label called two 7800 games "2600 titles" (player
    // report 2026-09-17). Several machines are listed as they appear on the
    // platform rows, and a title that shipped on more than one only counts its
    // source platforms.
    function _sourceLabel(comp, titles) {
        var names = [];
        try {
            for (var i = 0; titles && i < titles.length; i++) {
                var plats = (titles[i] && titles[i].platforms) || [];
                for (var j = 0; j < plats.length; j++) {
                    var p = plats[j];
                    if (!p || !p.name) continue;
                    if (comp.sources.indexOf(p.name) === -1) continue;
                    if (names.indexOf(p.name) === -1) names.push(p.name);
                }
            }
        } catch (e) {}
        if (!names.length) return comp.sources[0];
        if (names.length === 1) return names[0];
        // Keep comp.sources order so the list reads the way the era did.
        names.sort(function (a, b) { return comp.sources.indexOf(a) - comp.sources.indexOf(b); });
        return _and(names);
    }

    function _makeOfferNotification(company, comp) {
        var st = _state(company);
        var titles = findTitles(company, comp);
        var fee = ACM.luck.pay(feeFor(comp, titles), company, 500);
        st[comp.id] = { fired: true, included: false, fee: fee, titles: titles.map(function (g) { return g.title; }) };
        var n = titles.length;
        var label = _sourceLabel(comp, titles);
        var text = comp.text.localize() + "\n\n" +
            (n === 1
                ? "{0} wants to license your {1} title {2} for the built-in library. The offer is a flat fee of {3} cr., paid on release.".localize()
                : "{0} wants to license your {4} {1} titles {2} for the built-in library. The offer is a flat fee of {3} cr., paid on release.".localize())
                .format(comp.publisher.localize(), label, _titleList(titles), _fmt(fee), n) +
            "\n\n" + "Your agent believes a royalty deal could be worth considerably more, but {0} may simply drop the titles from the line-up rather than negotiate.".localize().format(comp.publisher.localize()) +
            _rivalLine(comp);
        return _notif({
            sourceId: "allconsoles2026-retro-" + comp.id,
            header: comp.name,
            text: text,
            options: ["Take the flat fee ({0} cr.)".localize().format(_fmt(fee)), "Hold out for royalties".localize()],
            image: IMG + comp.image,
            type: "AutoPopup"
        });
    }

    function _complete(comp, decision) {
        var company = GameManager.company;
        var st = _state(company);
        var rec = st[comp.id] || (st[comp.id] = { fired: true, included: false, fee: 0, titles: [] });
        var fee = rec.fee || 0;
        var n = (rec.titles || []).length || 1;
        var named = _quoted(rec.titles);
        var fanGain = Math.max(100, Math.round((company.fans || 0) * 0.01 * Math.min(n, 3)));
        if (decision === 0) {
            rec.included = true;
            company.adjustCash(fee, "{0} licence".localize("compilation").format(comp.name));
            company.adjustFans(fanGain);
            company.notifications.push(_notif({
                header: comp.name,
                text: (named
                    ? (n === 1 ? "The contract is signed and {0} ships in the box with {1}. A new generation plays them for the first time, and reviewers single out the older classics in the line-up.\n\n+{2} cr., +{3} fans.".localize()
                               : "The contract is signed and {0} ship in the box with {1}. A new generation plays them for the first time, and reviewers single out the older classics in the line-up.\n\n+{2} cr., +{3} fans.".localize())
                    : (n === 1 ? "The contract is signed and your title ships in the box with {1}. A new generation plays them for the first time, and reviewers single out the older classics in the line-up.\n\n+{2} cr., +{3} fans.".localize()
                               : "The contract is signed and your {4} titles ship in the box with {1}. A new generation plays them for the first time, and reviewers single out the older classics in the line-up.\n\n+{2} cr., +{3} fans.".localize()))
                    .format(named, comp.name, _fmt(fee), _fmt(fanGain), n),
                image: IMG + comp.image,
                buttonText: "Frame the box."
            }));
            return;
        }
        var roll = (typeof company.getRandom === "function") ? company.getRandom() : Math.random();
        if (roll < ACM.luck.win(GAMBLE_WIN, company)) {
            var royalty = Math.round(fee * GAMBLE_MULT / 500) * 500;
            rec.included = true;
            rec.fee = royalty;
            company.adjustCash(royalty, "{0} royalties".localize("compilation").format(comp.name));
            company.adjustFans(fanGain * 2);
            company.notifications.push(_notif({
                header: comp.name,
                text: (named
                    ? "{0} agrees to a royalty on every unit sold instead of a flat fee. The first production run sells out, and the cheques are larger than anyone at the studio expected. Your name is on the box, and the press coverage of the launch mentions {1} by name.\n\n+{2} cr., +{3} fans.".localize()
                    : "{0} agrees to a royalty on every unit sold instead of a flat fee. The first production run sells out, and the cheques are larger than anyone at the studio expected. Your name is on the box, and the press coverage of the launch mentions your titles by name.\n\n+{2} cr., +{3} fans.".localize())
                    .format(comp.publisher.localize(), named, _fmt(royalty), _fmt(fanGain * 2)),
                image: IMG + comp.image,
                buttonText: "Worth the wait."
            }));
        } else {
            rec.included = false;
            company.notifications.push(_notif({
                header: comp.name,
                text: (named
                    ? "{0} declines to negotiate. The final line-up is announced without {1}, and the licensing team has already moved on to the next release. The flat fee of {2} cr. is off the table.".localize()
                    : "{0} declines to negotiate. The final line-up is announced without your titles, and the licensing team has already moved on to the next release. The flat fee of {2} cr. is off the table.".localize())
                    .format(comp.publisher.localize(), named, _fmt(fee)),
                image: IMG + comp.image,
                buttonText: "Next time."
            }));
        }
    }

    function _register(comp) {
        GDT.addEvent({
            id: "allconsoles2026-retro-" + comp.id,
            isRandom: true,
            maxTriggers: 1,
            trigger: function (company) {
                var st = _state(company);
                if (st[comp.id] && st[comp.id].fired) return false;
                var w = _week(comp.date);
                if (company.currentWeek < w) return false;
                if (company.currentWeek > w + WINDOW_WEEKS) {
                    st[comp.id] = { fired: true, included: false, fee: 0, titles: [] };
                    return false;
                }
                if (findTitles(company, comp).length === 0) {
                    // Nothing to license: the product launches without the studio, silently.
                    st[comp.id] = { fired: true, included: false, fee: 0, titles: [] };
                    return false;
                }
                return true;
            },
            getNotification: function (company) { return _makeOfferNotification(company, comp); },
            complete: function (decision) { _complete(comp, decision); }
        });
        var fups = comp.followUps || [];
        for (var i = 0; i < fups.length; i++) _registerFollowUp(comp, fups[i]);
    }

    function _registerFollowUp(comp, fu) {
        GDT.addEvent({
            id: "allconsoles2026-retro-" + fu.id,
            isRandom: true,
            maxTriggers: 1,
            trigger: function (company) {
                var st = _state(company);
                if (st[fu.id] && st[fu.id].fired) return false;
                var parent = st[comp.id];
                if (!parent || !parent.included) return false;
                var w = _week(fu.date);
                if (company.currentWeek < w) return false;
                if (company.currentWeek > w + WINDOW_WEEKS) { st[fu.id] = { fired: true }; return false; }
                return true;
            },
            getNotification: function (company) {
                var st = _state(company);
                st[fu.id] = { fired: true };
                var parentRec = st[comp.id] || {};
                var named = _quoted(parentRec.titles);
                var yours = fu.yours || ["", "", ""];
                var line = named ? yours[(parentRec.titles || []).length === 1 ? 0 : 1].localize().format(named) : yours[2].localize();
                var text = fu.text.localize().split("{yours}").join(line);
                if (fu.fee) {
                    var parent = st[comp.id] || {};
                    var extra = Math.round((parent.fee || 0) * FOLLOWUP_SHARE / 500) * 500;
                    if (extra > 0) {
                        company.adjustCash(extra, "{0} licence".localize("compilation").format(fu.name));
                        text += "\n\n" + "Re-licensing fee: +{0} cr.".localize().format(_fmt(extra));
                    }
                }
                return _notif({
                    sourceId: "allconsoles2026-retro-" + fu.id,
                    header: fu.name,
                    text: text,
                    image: IMG + fu.image,
                    type: "IndustryNews"
                });
            }
        });
    }

    for (var c = 0; c < COMPILATIONS.length; c++) _register(COMPILATIONS[c]);

    // Probe access (autopilot retroprobe) and the achievement in achievements.js.
    window.ACM = window.ACM || {};
    ACM.retroCompilations = {
        list: COMPILATIONS,
        findTitles: findTitles,
        feeFor: feeFor,
        anyIncluded: function (company) {
            var st = (company && company.flags && company.flags.acRetro) || {};
            for (var k in st) if (st[k] && st[k].included) return true;
            return false;
        },
        // The "Also on the line-up" line for a compilation id (probes).
        lineUp: function (id) {
            for (var i = 0; i < COMPILATIONS.length; i++) if (COMPILATIONS[i].id === id) return _rivalLine(COMPILATIONS[i]);
            return "";
        },
        // Runs offer + decision directly (no event scheduling); returns the offer notification.
        evaluate: function (company, id, decision) {
            var comp = null;
            for (var i = 0; i < COMPILATIONS.length; i++) if (COMPILATIONS[i].id === id) comp = COMPILATIONS[i];
            if (!comp) return null;
            var n = _makeOfferNotification(company, comp);
            _complete(comp, decision);
            return n;
        }
    };
})();
