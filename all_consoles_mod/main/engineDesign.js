// ******************************************************************************************
// FILE: engineDesign.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// Engines and design (data in engineDesignData.js).
//
// Registration (mod.allLoaded, again before a save loads):
//   - track steps: the game's or the mod's older part is changed in place
//     (name, value, area, group, research gate) or a new item is pushed into
//     the area's Research list; the first step of each track joins
//     Research.StartEngineParts (the basic kit every game has)
//   - design options: enginePoints 0, never researched. The game already
//     offers a part with enginePoints 0 in every game once it sits in
//     researchCompleted (GameManager.getAvailableGameFeatures); the mod puts
//     it there when the area's level is reached
//   - retired parts stay defined, hidden from every list
//
// Lists: track steps and add-ons are built into engines and never offered as
// per-game options (graphics stay: a game picks 2D or 3D in the concept).
// Design options leave the engine builder.
//
// Saves from 6.5.0 and earlier are migrated once (company.flags.acEd):
// researched parts become researched steps or unlocked options, engines keep
// their technology as steps, and a game already in development keeps the old
// lists (game.flags.acEdLegacy).
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};
    if (typeof Research === "undefined") return;

    var VERSION = 1;
    var AREA_ARRAY = {
        "Engine": "engineItems", "Gameplay": "gameplayItems", "Story/Quests": "storyItems",
        "Dialogs": "dialogItems", "Level Design": "levelDesignItems", "AI": "aiItems",
        "World Design": "worldDesignItems", "Graphic": "graphicItems", "Sound": "soundItems"
    };

    var byKey = {};        // design key / "track:step" -> item
    var trackById = {};
    var built = false;

    // The files run in download order, so the data file may run after this
    // one; it is read on first use.
    var D = null;
    function ready() {
        if (!D && A.engineDesignData) {
            D = A.engineDesignData;
            for (var i = 0; i < D.TRACKS.length; i++) trackById[D.TRACKS[i].id] = D.TRACKS[i];
            if (A.engineDesign) A.engineDesign.data = D;
        }
        return !!D;
    }

    function allItems() {
        var list = Research.getAllItems();
        if (Research.simpleAI && list.indexOf(Research.simpleAI) < 0) list = list.concat([Research.simpleAI]);
        return list;
    }

    function findItem(id) {
        if (!id) return null;
        var list = allItems();
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === id) return list[i];
        return null;
    }

    // The heading the game shows for an area, taken from one of its own parts.
    function areaDisplayName(area) {
        var arr = Research[AREA_ARRAY[area]] || [];
        var list = arr.concat(allItems());
        for (var i = 0; i < list.length; i++) {
            var it = list[i];
            if (it && it.category === area && it.categoryDisplayName && String(it.id).indexOf("allconsoles2026-") !== 0) return it.categoryDisplayName;
        }
        return area;
    }

    function obtain(id, area) {
        var it = findItem(id);
        if (it) return it;
        it = { id: id };
        var arr = Research[AREA_ARRAY[area]];
        if (arr) arr.push(it);
        return it;
    }

    function setName(it, en) {
        if (!en) return;
        it.name = en;
        // code_after.js localizes the mod's older parts at allLoaded under
        // their old English names; the flag keeps it off these objects.
        it._acL10n = true;
        if (A.l10n) A.l10n(it, ["name"]);
    }

    // ── Dates and levels ──────────────────────────────────────────────────────
    function atOrAfter(company, dateStr) {
        if (!company || !dateStr) return false;
        try { return company.currentWeek >= General.getWeekFromDateString(dateStr); } catch (e) { return false; }
    }

    function areaLevel(area) {
        try { return LevelCalculator.getMissionLevel(area); } catch (e) { return 1; }
    }

    function researched(company, it) {
        if (!company || !company.researchCompleted || !it) return false;
        var rc = company.researchCompleted;
        if (rc.indexOf(it) >= 0) return true;
        for (var i = 0; i < rc.length; i++) if (rc[i] && rc[i].id === it.id) return true;
        return false;
    }

    // ── Registration ──────────────────────────────────────────────────────────
    function tierGate(track, index) {
        return function (company) {
            if (!company) return false;
            var t = track.tiers[index];
            for (var p = index - 1; p >= 1; p--) {
                var prev = track.tiers[p];
                if (prev.id) {
                    if (!researched(company, byKey[track.id + ":" + prev.key])) return false;
                    break;
                }
            }
            if (t.from && !atOrAfter(company, t.from)) return false;
            if (areaLevel(track.area) > t.level) return true;
            return !!(t.latest && atOrAfter(company, t.latest));
        };
    }

    function never() { return false; }

    function registerTracks() {
        for (var i = 0; i < D.TRACKS.length; i++) {
            var track = D.TRACKS[i];
            var display = areaDisplayName(track.area);
            for (var s = 0; s < track.tiers.length; s++) {
                var t = track.tiers[s];
                if (!t.id) continue;
                var it = obtain(t.id, track.area);
                setName(it, t.name);
                it.v = t.v;
                it.category = track.area;
                it.categoryDisplayName = display;
                it.group = "ac-track-" + track.id;
                it.acTier = track.id + ":" + t.key;
                it.acTrack = track.id;
                it.acStep = s;
                delete it.enginePoints;
                delete it.engineCost;
                if (s === 0) {
                    it.canResearch = never;
                    if (Research.StartEngineParts.indexOf(it) < 0) Research.StartEngineParts.push(it);
                } else {
                    it.canResearch = tierGate(track, s);
                }
                byKey[it.acTier] = it;
            }
        }
        for (var a = 0; a < D.ADDONS.length; a++) {
            var ad = D.ADDONS[a];
            var ai = findItem(ad.id);
            if (!ai) continue;
            ai.acAddon = ad.track + ":" + ad.key;
            byKey[ai.acAddon] = ai;
            if (ad.name) setName(ai, ad.name);
            if (ad.key === "mmoServers" && !ai._acGateWrapped) {
                var orig = ai.canResearch;
                ai.canResearch = (function (orig, ad) {
                    return function (company) {
                        if (orig && !orig.apply(this, arguments)) return false;
                        if (!atOrAfter(company, ad.from)) return false;
                        return areaLevel(ad.area) > ad.level;
                    };
                })(orig, ad);
                ai._acGateWrapped = true;
            }
        }
    }

    // Whether the Graphic area's level opens a graphics step: the step before
    // it is researched and the area is above the step's level. The game's own
    // rule (the step before it reached level 3 in use, level 4 for the R&D
    // lab's projects) still opens it earlier.
    function graphicsStep(id) {
        for (var g in { "2d": 1, "3d": 1 }) {
            var ladder = D.GRAPHICS[g];
            for (var k = 0; k < ladder.length; k++) {
                if (ladder[k].id === id) return { step: ladder[k], before: k ? ladder[k - 1] : null };
            }
        }
        return null;
    }
    function openByArea(company, id) {
        var s = graphicsStep(id);
        if (!company || !s || !s.step.level) return false;
        if (s.step.from && !atOrAfter(company, s.step.from)) return false;
        var before = s.before;
        if (!before && s.step.after) {
            var a = graphicsStep(s.step.after);
            before = a && a.step;
        }
        if (before && !before.start && !researched(company, { id: before.id })) return false;
        return areaLevel("Graphic") > s.step.level;
    }
    function orByArea(orig, id) {
        return function (company) {
            if (orig && orig.apply(this, arguments)) return true;
            return !researched(company, { id: id }) && openByArea(company, id);
        };
    }

    // Graphics keeps the game's parts under new names. Run on every build:
    // rnd.js adds its graphics parts again on later events, and an item that
    // arrives after the first build still gets its name.
    function registerGraphics() {
        for (var g in { "2d": 1, "3d": 1 }) {
            var ladder = D.GRAPHICS[g];
            for (var k = 0; k < ladder.length; k++) {
                var gi = findItem(ladder[k].id);
                if (!gi || gi.acGfx) continue;
                setName(gi, ladder[k].name);
                gi.acGfx = g + ":" + ladder[k].key;
                gi.acGfxDim = g;
                gi.acGfxStep = k;
                byKey["gfx:" + ladder[k].key] = gi;
                if (ladder[k].level && !isLabStep(ladder[k].id)) gi.canResearch = orByArea(gi.canResearch, ladder[k].id);
            }
        }
        var text = findItem(D.GRAPHICS.text.id);
        if (text && !text.acGfx) {
            setName(text, D.GRAPHICS.text.name);
            text.acGfx = "text";
            text.acGfxDim = "text";
            text.acGfxStep = 0;
        }
    }

    // What a game pays for its design options and its engine's steps: a share
    // of the price that follows the displayed date, DESIGN_COST.early until
    // DESIGN_COST.from, rising evenly to DESIGN_COST.late at DESIGN_COST.to.
    // Studios run short of money in the first years: in the play statistics
    // 47 of 68 bankruptcies came up to year 8, most of them in the second
    // office, while from year 10 the median studio holds more than nine
    // years of running costs. Options open with the area's level instead of being
    // researched and built into an engine, and the areas' experience is cut
    // by AREA_XP below, so the levels come later than they did with the
    // parts. With these values a year of games costs 13 to 31 % less than
    // the parts did up to year 8 and 7 to 25 % more after that; an engine
    // costs about half of what the parts did, so with one engine per area
    // level a year costs 3 % more in years 9 to 14 and 12 to 16 % more
    // after that. Research costs pass no game and keep their price.
    // The options open from the start (level 0, value 1 or 2; the MMO world
    // and VR mode are level 0 but large) cost STARTER_COST of that again, so
    // a first game with every option on the dearest platform of year 0 still
    // ends above zero. Matched by id as well, since a game saved in
    // development can hold its own copies of the items.
    var DESIGN_COST = { early: 0.5, late: 0.9, from: 8.5, to: 9.5 };
    var STARTER_COST = 0.4;
    var starterIds = {}, designIds = {};
    function isStarter(d) { return d.level === 0 && d.v <= 2 && !d.mmoUnlock && !d.flag; }
    // The displayed date as a year with its fraction; null without a company.
    function displayedTime() {
        try {
            var d = GameManager.company.getCurrentDate();
            return d.year + (d.month - 1) / 12 + (d.week - 1) / 48;
        } catch (e) { return null; }
    }
    function designCost(t) {
        if (t === undefined) t = displayedTime();
        var c = DESIGN_COST;
        if (t === null || !isFinite(t) || t >= c.to) return c.late;
        if (t <= c.from) return c.early;
        return c.early + (c.late - c.early) * (t - c.from) / (c.to - c.from);
    }
    function priceFactor(item) {
        if (item.acStarter || starterIds[item.id]) return designCost() * STARTER_COST;
        if (item.acDesign || item.acTier || designIds[item.id]) return designCost();
        return 1;
    }
    function installStarterCost() {
        A.patch(Research, "getDevCost", function (original, item, game) {
            var c = original(item, game);
            if (!item || !item.v || !game || !(c > 0)) return c;
            var f = priceFactor(item);
            if (f !== 1) c = Math.max(1E3, 1E3 * Math.round(c * f / 1E3));
            return c;
        }, "edStarterDevCost");
    }

    // Area experience at a release. The game gives each development area
    // (150..195) x bonus x (0.3 + 0.7 x focus share) x 0.75, so a studio that
    // moves between genres lifts every area at about the same pace, and the
    // design options open with the area's level instead of research and an
    // engine build. AREA_XP.cut takes that share off every area; the game's
    // own weight of the area for the game's genre (the one that decides which
    // focus is right), divided by the mean weight of the nine areas for that
    // genre, shares the rest out, so a game's total stays at the cut while
    // the areas its genre needs level faster than the others.
    var AREA_XP = { cut: 0.92 };
    function devMissions() {
        if (Missions.DevMissions && Missions.DevMissions.length) return Missions.DevMissions;
        return [].concat(Missions.Stage1Missions || [], Missions.Stage2Missions || [], Missions.Stage3Missions || []);
    }
    function areaXpFactor(mission, game) {
        var list = devMissions(), sum = 0, n = 0;
        for (var i = 0; i < list.length; i++) {
            var w = Missions.getGenreWeighting(list[i], game);
            if (w > 0) { sum += w; n++; }
        }
        var own = Missions.getGenreWeighting(mission, game);
        if (!n || !(own > 0)) return AREA_XP.cut;
        return AREA_XP.cut * own / (sum / n);
    }
    // The release dialog builds its experience rows in a local array and
    // computes each row's new level before pushing it, so the rows for the
    // development areas are rescaled as they are pushed.
    function scaleAreaRow(row, game) {
        var m = row.originalItem;
        if (!m || m.missionType !== "dev" || row._acXp) return;
        row._acXp = true;
        var f = areaXpFactor(m, game);
        if (!(f > 0) || !isFinite(f)) return;
        var xp = m.experience || 0;
        row.xpGain = row.xpGain * f;
        row.newLevel = LevelCalculator.getLevel(xp + row.xpGain);
        row.progressGain = LevelCalculator.getProgressToLevel(row.level + 1, xp + row.xpGain) - row.progress;
    }
    function installAreaXp() {
        if (typeof UI === "undefined" || typeof UI._startReleaseGameDialogAnimations !== "function" ||
            UI._startReleaseGameDialogAnimations._acAreaXp) return;
        var orig = UI._startReleaseGameDialogAnimations;
        var wrapped = function () {
            var co = GameManager.company, game = co && co.currentGame;
            if (!edActive(game)) return orig.apply(this, arguments);
            var push = Array.prototype.push;
            Array.prototype.push = function (row) {
                if (arguments.length === 1 && row && row.cssClass === "gameFeatureXPBar" && row.originalItem) {
                    try { scaleAreaRow(row, game); } catch (e) {}
                }
                return push.apply(this, arguments);
            };
            try { return orig.apply(this, arguments); }
            finally { Array.prototype.push = push; }
        };
        for (var k in orig) if (orig.hasOwnProperty(k)) wrapped[k] = orig[k];
        wrapped._acAreaXp = true;
        UI._startReleaseGameDialogAnimations = wrapped;
    }

    function registerDesign() {
        var display = {};
        for (var i = 0; i < D.DESIGN.length; i++) {
            var d = D.DESIGN[i];
            if (!display[d.area]) display[d.area] = areaDisplayName(d.area);
            var it = obtain(d.id, d.area);
            setName(it, d.name);
            it.v = d.v;
            it.category = d.area;
            it.categoryDisplayName = display[d.area];
            it.enginePoints = 0;
            delete it.engineCost;
            it.canResearch = never;
            if (d.family) it.group = D.FAMILY_GROUP[d.family];
            else delete it.group;
            it.acDesign = d.key;
            it.acFamily = d.family || null;
            it.acNeeds = d.needs || null;
            it.acModem = !!d.modem;
            it.acStarter = isStarter(d);
            if (it.acStarter) starterIds[it.id] = true;
            designIds[it.id] = true;
            if (d.needs && d.needs.mmo) it.canUse = function (game) { return !!(game && game.flags && game.flags.mmo); };
            byKey[d.key] = it;
        }
        for (var r = 0; r < D.RETIRED.length; r++) {
            var ri = findItem(D.RETIRED[r].id);
            if (!ri) continue;
            ri.acRetired = true;
            ri.canResearch = never;
        }
    }

    // The 3D graphics step after Ray tracing waits for its era in the lab.
    // The graphics R&D projects carry the name of the step they research
    // (the game's "3D Graphics V6" is now "Physically based rendering").
    var LAB_GRAPHICS = {
        "3D Graphics V6 Project": "3D Graphics V6", "3D Graphics V7 Project": "3D Graphics V7",
        "allconsoles2026-graphics-v8": "3D Graphics V8", "allconsoles2026-graphics-2d-v8": "2D Graphics V8"
    };
    function isLabStep(id) {
        for (var k in LAB_GRAPHICS) if (LAB_GRAPHICS[k] === id) return true;
        return false;
    }
    function gateLabProjects() {
        var gate = { "3D Graphics V7 Project": D.DATES.y2018, "allconsoles2026-graphics-v8": D.DATES.y2027 };
        var list = Research.bigProjects || [];
        for (var i = 0; i < list.length; i++) {
            var p = list[i];
            if (p && LAB_GRAPHICS[p.id]) {
                var gi = findItem(LAB_GRAPHICS[p.id]);
                if (gi && gi.name) p.name = gi.name;
                if (!p._acAreaGate) {
                    p.canResearch = orByArea(p.canResearch, LAB_GRAPHICS[p.id]);
                    p._acAreaGate = true;
                }
            }
            if (!p || !gate[p.id] || p._acDateGate) continue;
            p.canResearch = (function (orig, date) {
                return function (company) {
                    if (!atOrAfter(company, date)) return false;
                    return orig.apply(this, arguments);
                };
            })(p.canResearch, gate[p.id]);
            p._acDateGate = true;
        }
    }

    function build() {
        if (!ready()) return;
        try {
            if (!built) {
                registerTracks();
                registerDesign();
                built = true;
            }
            registerGraphics();
            gateLabProjects();
        } catch (e) {
            try { console.warn("[ACM] engine design registration failed", e); } catch (e2) {}
            if (A.shareError) A.shareError({ date: new Date().toISOString(), msg: "Engine design registration failed: " + (e && e.message ? e.message : e), location: "engineDesign.js", stack: e && e.stack ? String(e.stack) : "" });
        }
    }

    // ── Kinds ─────────────────────────────────────────────────────────────────
    function isTier(it) { return !!(it && it.acTier); }
    function isAddon(it) { return !!(it && it.acAddon); }
    function isDesign(it) { return !!(it && it.acDesign); }
    function isRetired(it) { return !!(it && it.acRetired); }

    // ── Engines ───────────────────────────────────────────────────────────────
    // Step index of a track in an engine: the highest step among its parts,
    // 0 (the basic kit) for none or for no engine at all.
    function tierIndex(engine, trackId) {
        var best = 0;
        if (!engine || !engine.parts) return best;
        for (var i = 0; i < engine.parts.length; i++) {
            var p = engine.parts[i];
            if (p && p.acTrack === trackId && p.acStep > best) best = p.acStep;
        }
        return best;
    }

    function stepIndex(trackId, key) {
        var track = trackById[trackId];
        if (!track) return -1;
        for (var i = 0; i < track.tiers.length; i++) if (track.tiers[i].key === key) return i;
        return -1;
    }

    // "track:step" (that step or a later one); add-ons are ticked on their own.
    function engineHas(engine, req) {
        if (!ready()) return false;
        var parts = String(req).split(":");
        var track = parts[0], key = parts[1];
        for (var a = 0; a < D.ADDONS.length; a++) {
            if (D.ADDONS[a].track === track && D.ADDONS[a].key === key) {
                if (!engine || !engine.parts) return false;
                for (var i = 0; i < engine.parts.length; i++) if (engine.parts[i] && engine.parts[i].id === D.ADDONS[a].id) return true;
                return false;
            }
        }
        var need = stepIndex(track, key);
        if (need < 0) return false;
        return tierIndex(engine, track) >= need;
    }

    // Another mod's graphics part ("2.5D Graphics V3", "Vectorial
    // Graphics") has no step of its own: 3D when its id or name says so,
    // otherwise 2D, at the highest step of that ladder whose tech level it
    // reaches. Without this every such part counted as text graphics and
    // locked the 2D and 3D design options.
    function guessGfx(f) {
        var id = String(f.id || "");
        if (/^text/i.test(id)) return { dim: "text", step: 0 };
        var dim = /3D/i.test(id + " " + String(f.name || "")) ? "3d" : "2d";
        var tl = typeof f.techLevel === "number" ? f.techLevel : 0, ladder = D.GRAPHICS[dim], step = 0;
        for (var k = 0; k < ladder.length; k++) {
            var gi = byKey["gfx:" + ladder[k].key];
            if (gi && typeof gi.techLevel === "number" && gi.techLevel <= tl) step = k;
        }
        return { dim: dim, step: step };
    }

    // The game's graphics: the graphic-type part it picked in the concept.
    function gfxOf(game) {
        var out = { dim: "text", step: -1, item: null };
        if (!game || !game.features) return out;
        for (var i = 0; i < game.features.length; i++) {
            var f = game.features[i];
            if (f && f.group === "graphic-type") {
                out.item = f;
                if (f.acGfxDim) {
                    out.dim = f.acGfxDim;
                    out.step = typeof f.acGfxStep === "number" ? f.acGfxStep : -1;
                } else if (D && D.GRAPHICS) {
                    var gs = guessGfx(f);
                    out.dim = gs.dim;
                    out.step = gs.step;
                }
                break;
            }
        }
        return out;
    }

    function gfxMeets(game, reqs) {
        if (!ready()) return false;
        var g = gfxOf(game);
        for (var i = 0; i < reqs.length; i++) {
            var p = reqs[i].split(":");
            var ladder = D.GRAPHICS[p[0]] || [];
            var need = -1;
            for (var k = 0; k < ladder.length; k++) if (ladder[k].key === p[1]) need = k;
            if (g.dim === p[0] && need >= 0 && g.step >= need) return true;
        }
        return false;
    }

    function capOk(game, cap) {
        var pc = A.platformCaps;
        if (!pc || typeof pc.gameHas !== "function") return true;
        try { return pc.gameHas(game, cap); } catch (e) { return true; }
    }

    // What a design option needs and does not have, as reason keys:
    // "tier:<track:step>", "gfx", "dim:<2d|3d>", "cap:<name>", "platforms",
    // "mmo". An empty list means the option can be used.
    function missing(item, game, engine) {
        var out = [];
        var n = item && item.acNeeds;
        if (!n) return out;
        var i;
        if (n.tier) for (i = 0; i < n.tier.length; i++) if (!engineHas(engine, n.tier[i])) out.push("tier:" + n.tier[i]);
        if (n.dim && gfxOf(game).dim !== n.dim) out.push("dim:" + n.dim);
        if (n.gfx && !gfxMeets(game, n.gfx)) out.push("gfx");
        if (n.cap) for (i = 0; i < n.cap.length; i++) if (!capOk(game, n.cap[i])) out.push("cap:" + n.cap[i]);
        if (n.anyCap) {
            var any = false;
            for (i = 0; i < n.anyCap.length; i++) if (capOk(game, n.anyCap[i])) any = true;
            if (!any) out.push("cap:" + n.anyCap.join("|"));
        }
        if (n.minPlatforms && (!game || !game.platforms || game.platforms.length < n.minPlatforms)) out.push("platforms");
        if (n.mmo && !(game && game.flags && game.flags.mmo)) out.push("mmo");
        return out;
    }

    // ── Unlocking design ──────────────────────────────────────────────────────
    function designUnlockable(d, company) {
        if (d.mmoUnlock) {
            try { return company.canDevelopMMOGames(); } catch (e) { return false; }
        }
        if (d.flag) return !!(company.flags && company.flags[d.flag]);
        if (d.from && !atOrAfter(company, d.from)) return false;
        if (!d.level) return true;
        if (areaLevel(d.area) > d.level) return true;
        return !!(d.latest && atOrAfter(company, d.latest));
    }

    function unlockDesigns(company, silent) {
        if (!company || !company.researchCompleted || !built) return [];
        var names = [];
        for (var i = 0; i < D.DESIGN.length; i++) {
            var d = D.DESIGN[i];
            var it = byKey[d.key];
            if (!it || researched(company, it)) continue;
            if (!designUnlockable(d, company)) continue;
            company.researchCompleted.push(it);
            names.push(it.name);
        }
        if (names.length && !silent && typeof Notification !== "undefined") {
            try {
                var n = new Notification("New Design Options".localize("heading"),
                    "These design options can now be picked for new games:".localize() + "\n" + names.join("\n"),
                    { type: NotificationType.NewResearchAvailable });
                n.sound = "research";
                company.notifications.push(n);
            } catch (e) {}
        }
        return names;
    }

    // Design options and retired parts are never researched; a save from an
    // older version can list them as available research. One a staff member
    // is researching now stays: the game's finishResearch looks the item up
    // in availableResearch, and a missing one puts undefined into
    // researchCompleted and breaks every later save. Steps already
    // researched (migration grants lower steps) go too.
    function cleanAvailable(company) {
        var ar = company && company.availableResearch;
        if (!ar) return;
        var busy = {};
        try {
            (GameManager.currentResearches || []).forEach(function (r) {
                if (r && r.id && r.type !== "training" && r.type !== "specialTraining") busy[r.id] = true;
            });
        } catch (e) {}
        for (var i = ar.length - 1; i >= 0; i--) {
            var it = ar[i];
            if (it && busy[it.id]) continue;
            if (!it || isDesign(it) || isRetired(it) || (isTier(it) && researched(company, it))) ar.splice(i, 1);
        }
    }

    // ── Migration of saves from 6.5.0 and earlier ─────────────────────────────
    function grantTier(company, req) {
        var p = String(req).split(":");
        var track = trackById[p[0]];
        var top = stepIndex(p[0], p[1]);
        if (!track || top < 1) return;
        for (var s = 1; s <= top; s++) {
            var it = byKey[track.id + ":" + track.tiers[s].key];
            if (it && !researched(company, it)) company.researchCompleted.push(it);
        }
    }

    function legacyParts(engine) {
        var parts = (engine && engine.parts) || [];
        for (var i = 0; i < parts.length; i++) {
            var p = parts[i] && (findItem(parts[i].id) || parts[i]);
            if (!p || isTier(p) || isAddon(p)) continue;
            if (D.OLD_ENGINE_TIER[p.id] || isDesign(p) || isRetired(p)) return true;
        }
        return false;
    }

    function migrateEngine(engine, n) {
        if (!engine || engine.acEd) return;
        var parts = engine.parts || [];
        var oldIds = [];
        var best = {};
        var keep = [];
        for (var i = 0; i < parts.length; i++) {
            var own = parts[i];
            if (!own) continue;
            // An engine finished from a development saved before 7.0 holds
            // plain copies of the parts; the catalogue's items carry the marks.
            // A kept part stays the engine's own object (its build quality).
            var p = findItem(own.id) || own;
            oldIds.push(p.id);
            var map = D.OLD_ENGINE_TIER[p.id];
            if (map) {
                var mp = map.split(":");
                var idx = stepIndex(mp[0], mp[1]);
                if (idx > (best[mp[0]] || 0)) best[mp[0]] = idx;
                continue;
            }
            if (isTier(p)) {
                if (p.acStep > (best[p.acTrack] || 0)) best[p.acTrack] = p.acStep;
                continue;
            }
            if (isDesign(p) || isRetired(p)) continue;
            keep.push(own);
        }
        for (var t in best) {
            if (!best.hasOwnProperty(t) || best[t] < 1) continue;
            var track = trackById[t];
            var item = byKey[t + ":" + track.tiers[best[t]].key];
            if (item) keep.push(item);
        }
        engine.acOldParts = oldIds;
        engine.parts = keep;
        if (!engine.name) engine.name = "Engine " + n;
        engine.acEd = VERSION;
    }

    function migrate(company) {
        var rc = company.researchCompleted || (company.researchCompleted = []);
        var snapshot = rc.slice();
        for (var i = 0; i < snapshot.length; i++) {
            var it = snapshot[i];
            if (!it) continue;
            var map = D.OLD_ENGINE_TIER[it.id];
            if (map) grantTier(company, map);
            if (isTier(it)) grantTier(company, it.acTier);
        }
        for (var r = 0; r < D.RETIRED.length; r++) {
            var ret = D.RETIRED[r];
            if (!ret.design) continue;
            var old = findItem(ret.id);
            var nd = byKey[ret.design];
            if (old && nd && researched(company, old) && !researched(company, nd)) rc.push(nd);
        }
        var engines = company.engines || [];
        for (var e = 0; e < engines.length; e++) migrateEngine(engines[e], e + 1);
        if (company.currentGame && !company.currentGame.releaseWeek) {
            if (!company.currentGame.flags) company.currentGame.flags = {};
            company.currentGame.flags.acEdLegacy = true;
        }
        cleanAvailable(company);
        unlockDesigns(company, true);
        if (!company.flags) company.flags = {};
        company.flags.acEd = VERSION;
        company.flags.acEdFrom = Math.floor(company.currentWeek || 0);
        introNotice(company);
    }

    // Once, for a save from before engines and design: what changed and
    // where to read more.
    function introNotice(company) {
        if (!company || !company.notifications || typeof Notification === "undefined") return;
        try {
            var n = new Notification("Engines and Design".localize("heading"),
                ("All the Consoles 7.0 changes how engines work.\n\n" +
                "Your engines keep their technology, now as steps in seven tracks: graphics, audio, AI, physics, world, networking and tools. " +
                "What used to be engine features, such as Open world or Branching story, are now design options you pick for each game. " +
                "They unlock as your team gains experience in each area.\n\n" +
                "Each area holds only so many design options; going over adds bugs. An engine gets better with every game made with it, " +
                "and you can license another studio's engine under Engine licences in the star menu.\n\n" +
                "The Mod Guide has the details under Engines and Design.").localize(),
                { type: NotificationType.AutoPopup });
            n._acDescApplied = true;
            company.notifications.push(n);
        } catch (e) {}
    }

    // ── Points ────────────────────────────────────────────────────────────────
    // The game's own points per area (General.getD/getT, codeNw.js):
    //   base  = (5 * genre weight * area level bonus + base points / 9)
    //           * design or technology factor * focus share
    //   bonus = sum(value * level bonus * 0.8) for the parts in the area,
    //           capped at focus / (5 * size factor) in summed value
    //   (base + bonus) * responsible staff factor * topic weighting
    // For games made under the new rules, the area's bonus counts only its
    // design options, under a capacity of POINTS.capacity of the game's own
    // (more with better Tools); a value point over capacity is worth
    // POINTS.creepValue and adds bugs. A track step adds a base quality to its
    // area outside the capacity, times the focus share and the engine's build
    // quality, and so does the game's graphics in Graphic. The factors keep a
    // game's total points per era within a few percent of 6.5.0 (balance model
    // in the build plan): a small 1985 game about +10 %, medium 1995 +2 %,
    // large 2005 and AAA 2015 within 1 %.
    var POINTS = {
        baseline: 0.3,
        gfxBaseline: 0.3,
        capacity: 0.75,
        toolsStep: 0.05,
        creepValue: 0.5,
        // Extra bug chance per point made in an area, per unit of overfill.
        // A third over capacity gains about as much as its bugs cost before
        // bug fixing (the finishing phase removes part of them).
        creepBugs: 0.6,
        creepBugsMax: 0.8
    };
    // Bugs during development by how many games the engine has shipped.
    var MATURITY = [
        { key: "new", games: 0, bugs: 0.25 },
        { key: "tested", games: 1, bugs: 0.10 },
        { key: "proven", games: 3, bugs: 0 },
        { key: "mature", games: 6, bugs: -0.15 },
        { key: "veteran", games: 10, bugs: -0.25 }
    ];
    var BASELINE_TRACK = { "Sound": "audio", "AI": "ai", "Engine": "physics", "World Design": "world" };

    // A game follows the new rules unless it was in development when its
    // save was migrated.
    function edActive(game) {
        if (!built || !game || !game.flags || game.flags.acEdLegacy) return false;
        var co = GameManager.company;
        return !!(co && co.flags && co.flags.acEd);
    }

    function sizeFactor(game) {
        return game.gameSize === "aaa" ? 0.4 : game.gameSize === "large" ? 0.7 : 1;
    }

    function toolsFactor(engine) {
        return 1 + POINTS.toolsStep * tierIndex(engine, "tools");
    }

    function isGraphics(it) { return !!(it && it.group === "graphic-type"); }

    // The design options among a list of parts: not steps, add-ons or the
    // game's graphics. Other mods' parts in an area count as options.
    function designOptions(list) {
        var out = [];
        if (!list) return out;
        for (var i = 0; i < list.length; i++) {
            var f = list[i];
            if (f && !isTier(f) && !isAddon(f) && !isGraphics(f)) out.push(f);
        }
        return out;
    }

    function sumValue(list) {
        var s = 0;
        for (var i = 0; i < list.length; i++) s += list[i].v || 0;
        return s;
    }

    // Capacity of an area in summed value at a focus percentage.
    function capacity(game, percentage) {
        return percentage / (5 * sizeFactor(game)) * POINTS.capacity * toolsFactor(game.engine);
    }

    function areaOptions(game, area) {
        var out = [];
        var feats = (game && game.features) || [];
        for (var i = 0; i < feats.length; i++) if (feats[i] && feats[i].category === area) out.push(feats[i]);
        return designOptions(out);
    }

    function missionPercentage(area) {
        try { var m = General.getMission(area); return m && m.percentage ? m.percentage : 100 / 3; } catch (e) { return 100 / 3; }
    }

    // How far an area's options go over capacity: 0 at or under, 1 at twice.
    function overfill(game, area) {
        var s = sumValue(areaOptions(game, area));
        var c = capacity(game, missionPercentage(area));
        return c > 0 && s > c ? s / c - 1 : 0;
    }

    function featureBonus(f, game) {
        var eff = 1;
        if (f.getEfficiency) { try { eff = f.getEfficiency(game); } catch (e) { eff = 1; } }
        return f.v * LevelCalculator.getLevelBonusFactor(f.experience) * eff * 0.8;
    }

    // How much of an option a game gets on its platforms: the share of them
    // that have what it needs, and for Online multiplayer the modem decision
    // per platform (platformCaps.js).
    function platformShare(f, game) {
        var pc = A.platformCaps;
        if (!pc || !f) return 1;
        var share = 1;
        var n = f.acNeeds;
        if (n && (n.cap || n.anyCap)) {
            var caps = (n.cap || []).slice();
            if (n.anyCap) caps.push(n.anyCap.join("|"));
            try { share = pc.fraction(game, caps); } catch (e) { share = 1; }
        }
        if (f.acModem && typeof pc.onlineFactor === "function") {
            try { share *= pc.onlineFactor(game); } catch (e2) {}
        }
        return share;
    }

    function buildQuality(engine) {
        if (!engine || typeof A.engineBuildMultiplier !== "function") return 1;
        try { return A.engineBuildMultiplier(engine); } catch (e) { return 1; }
    }

    // Base quality an area gets from technology, before the focus share.
    function baselineValue(game, area) {
        if (area === "Graphic") {
            var g = gfxOf(game).item;
            return g ? featureBonus(g, game) * POINTS.gfxBaseline : 0;
        }
        var track = BASELINE_TRACK[area];
        if (!track) return 0;
        var step = trackById[track].tiers[tierIndex(game.engine, track)];
        return (step ? step.v : 0) * 0.8 * POINTS.baseline * buildQuality(game.engine);
    }

    function areaPoints(game, item, dt) {
        var m = General.getMission(item.id);
        var n = Missions.BASE_POINTS * Missions.getGeneralFactor(GameManager.company, m) + General.getGameBasePoints(game) / 9;
        n *= dt === "d" ? m.designFactor : m.technologyFactor;
        var share = m.percentage / (100 / 3);
        n *= share;
        var opts = areaOptions(game, m.id);
        var bonus = 0;
        for (var i = 0; i < opts.length; i++) {
            var s = featureBonus(opts[i], game) * platformShare(opts[i], game);
            if (s && !isNaN(s)) bonus += s;
        }
        bonus *= General.getFeatureEfficiencyFromMissionFocus(game, opts, m.percentage) / 100;
        n = (n + bonus + baselineValue(game, m.id) * share) * General.getResponsibleStaffFactor(GameManager.company, m, dt);
        return n * GameGenre.getGenreWeighting(game.topic.genreWeightings, game.genre, game.secondGenre);
    }

    function isDevMission(game, item) {
        if (!item || item.type !== "focus") return false;
        var m = General.getMission(item.id);
        return !!(m && m.missionType !== "preparation" && m.missionType !== "BugFixing" &&
            m.type !== "preparation" && m.type !== "BugFixing");
    }

    // Which step of the maturity table an engine is at (2, Proven, without
    // an engine). A new version of an engine starts from acMatGames.
    // Cached per company and engine object: engine ids repeat across saves.
    var matCache = { co: null, eng: null, key: null, idx: 2 };

    // A game the studio itself made with its engine. Ports carry their
    // source's engine, expansion packs their parent's, and Franchises'
    // branch and label games (another team) take the studio's newest.
    function madeByStudio(g) {
        var f = g && g.flags;
        return !!g && !(f && (f.portOf || f.isExtensionPack || f.frmBranch || f.frmPublished));
    }
    var spawnSkipped = false;
    function maturityIndex(engine, company) {
        if (!engine) return 2;
        // A licensed engine comes as mature as it was when bought and does
        // not mature with the player's games.
        if (engine.acLicensed) return typeof engine.acLicensed.mat === "number" ? engine.acLicensed.mat : 2;
        var log = (company && company.gameLog) || [];
        var key = engine.id + "|" + log.length + "|" + (engine.acMatGames || 0);
        if (matCache.co === company && matCache.eng === engine && matCache.key === key) return matCache.idx;
        var games = engine.acMatGames || 0;
        for (var i = 0; i < log.length; i++) {
            var g = log[i];
            if (g && g.engine && g.engine.id === engine.id && madeByStudio(g)) games++;
        }
        var idx = 0;
        for (var k = 0; k < MATURITY.length; k++) if (games >= MATURITY[k].games) idx = k;
        matCache.co = company;
        matCache.eng = engine;
        matCache.key = key;
        matCache.idx = idx;
        return idx;
    }

    var creepCache = { game: null, key: null, r: 0 };
    function creepBugChance(game, area) {
        var key = area + "|" + (game.features ? game.features.length : 0) + "|" + game.gameSize + "|" + missionPercentage(area);
        if (creepCache.game !== game || creepCache.key !== key) {
            creepCache.game = game;
            creepCache.key = key;
            creepCache.r = overfill(game, area);
        }
        return Math.min(POINTS.creepBugsMax, POINTS.creepBugs * creepCache.r);
    }

    // What the engine's technology costs a game: the development cost of
    // its Audio, AI, Physics and World steps times size, as the parts did
    // when they were ticked per game. The basic kit costs nothing;
    // Networking is paid when a game takes an online option, Tools never.
    function enginePerGameCost(game, engine) {
        if (!engine || !game) return 0;
        // A licence fee replaces the technology's cost (engineLicences.js).
        if (engine.acLicensed) {
            try { return A.engineLicences ? A.engineLicences.feeFor(game, engine) : 0; } catch (eL) { return 0; }
        }
        var cost = 0;
        var tracks = ["audio", "ai", "physics", "world"];
        for (var i = 0; i < tracks.length; i++) {
            var idx = tierIndex(engine, tracks[i]);
            if (idx < 1) continue;
            var it = byKey[tracks[i] + ":" + trackById[tracks[i]].tiers[idx].key];
            if (it) { try { cost += Research.getDevCost(it, game); } catch (e) {} }
        }
        return cost;
    }

    function isOnline(it) {
        var t = it && it.acNeeds && it.acNeeds.tier;
        if (!t) return false;
        for (var i = 0; i < t.length; i++) if (String(t[i]).indexOf("net:") === 0) return true;
        return false;
    }

    function networkCost(game) {
        if (game.engine && game.engine.acLicensed) return 0;
        var idx = tierIndex(game.engine, "net");
        if (idx < 1) return 0;
        var it = byKey["net:" + trackById.net.tiers[idx].key];
        try { return it ? Research.getDevCost(it, game) : 0; } catch (e) { return 0; }
    }

    // mod.allLoaded can fire more than once, and another mod may wrap a
    // function in between, so the marker on the outer function misses and a
    // second wrapper of this file ends up inside the first. Wrappers that add
    // something (a cost, a bug) only add it in the outermost one.
    var _depth = {};
    function outermost(key, fn) {
        var first = !_depth[key];
        _depth[key] = (_depth[key] || 0) + 1;
        try { return fn(first); }
        finally { _depth[key]--; }
    }

    function installPoints() {
        if (typeof General === "undefined") return;
        if (typeof General.getFeatureEfficiencyFromMissionFocus === "function" && !General.getFeatureEfficiencyFromMissionFocus._acEd) {
            var origEff = General.getFeatureEfficiencyFromMissionFocus;
            General.getFeatureEfficiencyFromMissionFocus = function (game, list, percentage) {
                if (!edActive(game)) return origEff.apply(this, arguments);
                // The development stage shows its own capacity meter
                // (engineDesignUI.js); the game's "(62%)" label stays out.
                if (A.engineDesignUI && A.engineDesignUI.inPreview && A.engineDesignUI.inPreview()) return 100;
                try {
                    var s = sumValue(designOptions(list));
                    if (s <= 0) return 100;
                    var c = capacity(game, percentage);
                    if (s <= c) return 100;
                    return Math.max(0, Math.min(100, (c + POINTS.creepValue * (s - c)) / s * 100));
                } catch (e) { return origEff.apply(this, arguments); }
            };
            General.getFeatureEfficiencyFromMissionFocus._acEd = true;
        }
        var wrapDT = function (name, dt) {
            var orig = General[name];
            if (typeof orig !== "function" || orig._acEd) return;
            General[name] = function (game, item) {
                if (edActive(game) && isDevMission(game, item)) {
                    try { return areaPoints(game, item, dt); } catch (e) {}
                }
                return orig.apply(this, arguments);
            };
            General[name]._acEd = true;
        };
        wrapDT("getD", "d");
        wrapDT("getT", "t");

        if (typeof Character !== "undefined" && Character.prototype && !Character.prototype.spawnPoints._acEd) {
            var origSpawn = Character.prototype.spawnPoints;
            Character.prototype.spawnPoints = function (count, type, delay) {
                var self = this, args = arguments;
                return outermost("spawn", function (first) {
                    if (!first) return origSpawn.apply(self, args);
                    return spawnWithBugs.call(self, count, type, delay, args);
                });
            };
            var spawnWithBugs = function (count, type, delay, args) {
                var extra = 0, skip = false;
                try {
                    var co = GameManager.company, game = co && co.currentGame, feat = this.currentFeature;
                    if (edActive(game) && feat && feat.id !== "BugFixing" && !game.flags.devCompleted) {
                        if (type === "b") {
                            var mb = MATURITY[maturityIndex(game.engine, co)].bugs;
                            if (mb > 0 && co.getRandom() < mb) extra = 1;
                            else if (mb < 0 && co.getRandom() < -mb) skip = true;
                        } else if ((type === "d" || type === "t") && feat.type === "focus") {
                            var x = creepBugChance(game, feat.id);
                            if (x > 0 && co.getRandom() < x) extra = 1;
                        }
                    }
                } catch (e) {}
                if (skip) { spawnSkipped = true; return; }
                var r = origSpawn.apply(this, args);
                if (extra) origSpawn.call(this, extra, "b", (delay || 0) + 150);
                return r;
            };
            Character.prototype.spawnPoints._acEd = true;
        }
        // The game's random bug counts a free bug after spawning it; a bug a
        // mature engine skipped is not counted either.
        if (typeof Character !== "undefined" && Character.prototype && typeof Character.prototype._chanceToSpawnRandombug === "function" &&
            !Character.prototype._chanceToSpawnRandombug._acEd) {
            var origRandomBug = Character.prototype._chanceToSpawnRandombug;
            Character.prototype._chanceToSpawnRandombug = function (co) {
                var game = co && co.currentGame, before = game ? game.freeBugCount : 0;
                spawnSkipped = false;
                var r = origRandomBug.apply(this, arguments);
                if (spawnSkipped && game && game.freeBugCount > before) game.freeBugCount = before;
                spawnSkipped = false;
                return r;
            };
            Character.prototype._chanceToSpawnRandombug._acEd = true;
        }

        if (typeof UI !== "undefined" && typeof UI._updateGameDefinitionCost === "function" && !UI._updateGameDefinitionCost._acEd) {
            var origDef = UI._updateGameDefinitionCost;
            UI._updateGameDefinitionCost = function () {
                var self = this, args = arguments;
                return outermost("defCost", function (first) {
                    var total = origDef.apply(self, args);
                    return first ? addEngineCost(total) : total;
                });
            };
            var addEngineCost = function (total) {
                try {
                    // The console builder calls this on every pick; the game in
                    // development keeps the fee its concept locked in.
                    if ($("#createConsoleMenu:visible").length) return total;
                    var game = GameManager.company && GameManager.company.currentGame;
                    if (game && game.flags) delete game.flags.acLicFee;
                    if (!edActive(game) || !game.engine) return total;
                    var $d = $(".simplemodal-data");
                    var extra = enginePerGameCost(game, game.engine);
                    if (!extra) return total;
                    if ($d.find(".gameGenreMMO").hasClass("selected")) extra *= 4;
                    // The licensor is credited what the concept charged: an
                    // expansion pack's size is tiered down only later.
                    if (game.engine.acLicensed) game.flags.acLicFee = extra;
                    total += extra;
                    var $l = $d.find(".windowCostLabel");
                    if ($l.length) UI.maxFont(void 0, $l, 20, "Cost: {0}".localize().format(UI.getShortNumberString(total)));
                } catch (e) {}
                return total;
            };
            UI._updateGameDefinitionCost._acEd = true;
        }

        if (typeof UI !== "undefined" && typeof UI._getGameFeatureCosts === "function" && !UI._getGameFeatureCosts._acEd) {
            var origFeat = UI._getGameFeatureCosts;
            UI._getGameFeatureCosts = function () {
                var self = this, args = arguments;
                return outermost("featCost", function (first) {
                    var cost = origFeat.apply(self, args);
                    if (!first) return cost;
                    try {
                        var game = GameManager.company && GameManager.company.currentGame;
                        if (!edActive(game) || typeof UI._getSelectedFeatures !== "function") return cost;
                        var sel = UI._getSelectedFeatures() || [];
                        var had = (game.features || []).some(isOnline);
                        if (!had && sel.some(isOnline)) cost += networkCost(game);
                    } catch (e) {}
                    return cost;
                });
            };
            UI._getGameFeatureCosts._acEd = true;
        }
    }

    // The engine the game concept starts with: an engine finished after the
    // last release (it was built to be used), otherwise the engine of the
    // latest game (of the same size when a size is given), otherwise the
    // newest; never a licensed engine. Ports and expansion packs carry an
    // older game's engine and are skipped. The concept opens before the
    // player picks a size (a new game is "small" until then), so the
    // concept passes none.
    function defaultEngine(company, size) {
        var own = [];
        var engines = (company && company.engines) || [];
        for (var i = 0; i < engines.length; i++) if (engines[i] && !engines[i].acLicensed) own.push(engines[i]);
        if (!own.length) return null;
        var newest = own[own.length - 1];
        var log = company.gameLog || [];
        var last = null;
        for (var l = log.length - 1; l >= 0 && !last; l--) if (madeByStudio(log[l])) last = log[l];
        if (!last || (newest.releaseWeek || 0) > (last.releaseWeek || 0)) return newest;
        for (var g = log.length - 1; g >= 0; g--) {
            var game = log[g];
            if (!madeByStudio(game) || !game.engine || (size && game.gameSize !== size)) continue;
            for (var k = 0; k < own.length; k++) if (own[k].id === game.engine.id) return own[k];
        }
        return newest;
    }

    // What playStats.js sends for a game under the new rules: its design
    // options, its engine (own, none, or the licence's source), the engine's
    // maturity while it was made, its graphics and the fit's score change.
    function statsOf(game) {
        // A port repeats its source's design options and engine, which the
        // source already sent; a game another team made (Franchises) has
        // no design choices of the studio's.
        if (!game || !game.flags || game.flags.acEdLegacy || game.flags.portOf || game.flags.frmBranch || game.flags.frmPublished) return null;
        var co = GameManager.company;
        if (!co || !co.flags || !co.flags.acEd) return null;
        // A migrated save's games from before 7.0, and ports of them, were
        // made under the old rules.
        var from = co.flags.acEdFrom;
        if (typeof from === "number") {
            if (typeof game.releaseWeek === "number" && game.releaseWeek <= from) return null;
            var src = null;
            try { src = game.flags.portOf && co.getGameById ? co.getGameById(game.flags.portOf) : null; } catch (eS) {}
            if (src && ((src.flags && src.flags.acEdLegacy) || (typeof src.releaseWeek === "number" && src.releaseWeek <= from))) return null;
        }
        var ds = [];
        (game.features || []).forEach(function (f) { if (f && f.acDesign && ds.indexOf(f.acDesign) < 0) ds.push(f.acDesign); });
        var e = game.engine, L = e && e.acLicensed, g = gfxOf(game);
        var out = { ds: ds.slice(0, 40), eng: !e ? "none" : L ? (L.src || "lic") : "own" };
        if (typeof game.flags.acEdMat === "number") out.em = game.flags.acEdMat;
        out.gx = g.dim === "text" ? "text" : g.step >= 0 ? g.dim + (g.step + 1) : "";
        if (game.flags.acFit && typeof game.flags.acFit.d === "number") out.fd = Math.round(game.flags.acFit.d * 100) / 100;
        return out;
    }

    // The engine's maturity while the game is made (its own release would
    // count once it ships). A game without an engine has none.
    function stampMaturity(co) {
        var g = co && co.currentGame;
        if (g && g.engine && g.flags && typeof g.flags.acEdMat !== "number" && edActive(g)) g.flags.acEdMat = maturityIndex(g.engine, co);
    }

    // ── Hooks ─────────────────────────────────────────────────────────────────
    function currentGameLegacy() {
        try {
            var g = GameManager.company && GameManager.company.currentGame;
            return !!(g && g.flags && g.flags.acEdLegacy);
        } catch (e) { return false; }
    }

    function installFilters() {
        if (typeof GameManager !== "undefined" && typeof GameManager.getAvailableGameFeatures === "function" &&
            !GameManager.getAvailableGameFeatures._acEd) {
            var origFeatures = GameManager.getAvailableGameFeatures;
            GameManager.getAvailableGameFeatures = function () {
                var list = origFeatures.apply(this, arguments);
                if (!built || !list) return list;
                // A game started before the migration keeps its old features;
                // the engine's new steps and add-ons are never features.
                if (currentGameLegacy()) return list.filter(function (it) { return it && !isTier(it) && !isAddon(it); });
                return list.filter(function (it) { return it && !isTier(it) && !isAddon(it) && !isRetired(it); });
            };
            GameManager.getAvailableGameFeatures._acEd = true;
        }
        if (typeof General !== "undefined" && typeof General.getAvailableEngineParts === "function" &&
            !General.getAvailableEngineParts._acEd) {
            var origParts = General.getAvailableEngineParts;
            General.getAvailableEngineParts = function () {
                var list = origParts.apply(this, arguments);
                if (!built || !list) return list;
                return list.filter(function (it) { return it && !isDesign(it) && !isRetired(it); });
            };
            General.getAvailableEngineParts._acEd = true;
        }
    }

    function onLoaded() {
        build();
        var co = GameManager.company;
        if (!co || !built) return;
        try {
            if (!co.flags || !co.flags.acEd) migrate(co);
            else {
                cleanAvailable(co);
                unlockDesigns(co, true);
            }
        } catch (e) {
            try { console.warn("[ACM] engine design migration failed", e); } catch (e2) {}
            if (A.shareError) A.shareError({ date: new Date().toISOString(), msg: "Engine design migration failed: " + (e && e.message ? e.message : e), location: "engineDesign.js", stack: e && e.stack ? String(e.stack) : "" });
        }
    }

    function onNewGame() {
        build();
        var co = GameManager.company;
        if (!co || !built) return;
        if (!co.flags) co.flags = {};
        co.flags.acEd = VERSION;
        unlockDesigns(co, true);
    }

    if (typeof GDT !== "undefined" && GDT.on && GDT.eventKeys) {
        GDT.on(GDT.eventKeys.mod.allLoaded, function () { build(); installFilters(); installPoints(); installStarterCost(); installAreaXp(); });
        // saves.loading fires before Company.load resolves part ids, so items
        // added by a late mod are in place before the save reads them.
        GDT.on(GDT.eventKeys.saves.loading, function () { build(); });
        GDT.on(GDT.eventKeys.saves.loaded, onLoaded);
        GDT.on(GDT.eventKeys.saves.newGame, onNewGame);
        // The game fires weekProceeded with { company }, not the company.
        GDT.on(GDT.eventKeys.gameplay.weekProceeded, function (ev) {
            var co = (ev && ev.company) || GameManager.company;
            try { unlockDesigns(co, false); } catch (e) {}
            try { stampMaturity(co); } catch (e2) {}
        });
        GDT.on(GDT.eventKeys.gameplay.engineFinished, function (e) {
            try {
                var eng = e && e.engine;
                if (!eng || eng.acEd) return;
                // An engine started before the save was migrated still has the
                // old parts; the new builder never offers them.
                if (legacyParts(eng)) migrateEngine(eng, ((e.company || GameManager.company || {}).engines || []).length);
                else eng.acEd = VERSION;
            } catch (e2) {}
        });
    }

    A.engineDesign = {
        VERSION: VERSION,
        data: null,
        build: build,
        item: function (key) { return byKey[key] || null; },
        isTier: isTier,
        isAddon: isAddon,
        isDesign: isDesign,
        isRetired: isRetired,
        tierIndex: tierIndex,
        engineHas: engineHas,
        gfxOf: gfxOf,
        missing: missing,
        unlockDesigns: unlockDesigns,
        designUnlockable: designUnlockable,
        migrate: migrate,
        migrateEngine: migrateEngine,
        atOrAfter: atOrAfter,
        POINTS: POINTS,
        MATURITY: MATURITY,
        edActive: edActive,
        capacity: capacity,
        overfill: overfill,
        baselineValue: baselineValue,
        maturityIndex: maturityIndex,
        enginePerGameCost: enginePerGameCost,
        networkCost: networkCost,
        designOptions: designOptions,
        defaultEngine: defaultEngine,
        statsOf: statsOf,
        stampMaturity: stampMaturity,
        DESIGN_COST: DESIGN_COST,
        designCost: designCost,
        STARTER_COST: STARTER_COST,
        isStarter: isStarter,
        priceFactor: priceFactor,
        AREA_XP: AREA_XP,
        areaXpFactor: areaXpFactor
    };
})();
