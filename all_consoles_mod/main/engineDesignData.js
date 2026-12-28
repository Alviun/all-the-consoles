// ******************************************************************************************
// FILE: engineDesignData.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// Data for engines and design (engineDesign.js reads it; no hooks here).
//
// Technology is built into engines: seven tracks, each a ladder where a new
// step replaces the previous one. Design is chosen per game and unlocks when
// the area's level is reached, without research or an engine.
//
// Ids: where one of the game's (or the mod's older) parts lives on as a step
// or a design option, the object keeps its id and is changed in place, so
// saves, engines and other mods' id lookups keep working. New entries get the
// prefix "allconsoles2026-ed-". Parts that disappear stay defined but retired.
//
// Levels: `level: n` means the area's level is above n (the game's own test,
// LevelCalculator.getMissionLevel(area) > n); 0 means from the start.
// `from` is the earliest date and `latest` the date from which the level no
// longer matters. Real-world dates are converted with
// _docs/gamedevtycoon date calculator.html.
//
// Requirements (`needs`):
//   tier:   track steps the engine must have, each as "track:step" (that step
//           or a later one in the same track); all must hold
//   gfx:    the game's graphics, any of "2d:step" / "3d:step" (that step or
//           later in the same ladder)
//   dim:    "2d" or "3d", the game's graphics family
//   cap:    platform capabilities (platformCaps.js), all must hold
//   anyCap: platform capabilities, at least one must hold
//   minPlatforms: the game needs at least this many platforms
//   mmo:    only for MMO games
// ******************************************************************************************

(function () {
    var A = window.ACM = window.ACM || {};
    var P = "allconsoles2026-ed-";

    // Real-world dates as game dates (date calculator, release rule).
    var DATES = {
        y1991: "5/5/3",
        y1993: "6/8/2",
        y1997: "9/6/1",
        preDreamcast: "10/4/4",   // half a year before Dreamcast (27 Nov 1998)
        y2003: "13/2/2",
        ds: "13/8/4",             // Nintendo DS
        y2005: "14/5/3",
        x360: "16/8/4",           // Xbox 360
        preWii: "17/1/1",         // half a year before Wii (8 Dec 2006)
        y2016: "24/8/4",
        y2018: "25/9/4",
        y2027: "30/11/3"
    };

    var AREAS = ["Engine", "Gameplay", "Story/Quests", "Dialogs", "Level Design", "AI", "World Design", "Graphic", "Sound"];

    // ── Technology: the seven tracks ──────────────────────────────────────────
    // The first step of each track is the basic kit every game has, with or
    // without an engine. `baseline` names the area the track's step adds a
    // base quality to; Networking and Tools have none. Graphics keeps the
    // game's own 2D and 3D parts (same ids, tech levels and values) under new
    // names; a game still picks one of them in the game concept.
    // A step is researched when the one before it has reached its level in
    // use (the game's own rule), or once it is researched and the Graphic
    // area's level is above `level`: a player who keeps to the other ladder
    // never uses the step and would otherwise never see the next one. The
    // levels open a step at about the year the slowest quarter of the saves
    // first used it. `start` marks the steps every studio has without
    // research, `after` the step before the first one of a ladder.
    var GRAPHICS = {
        text: { id: "Text Based", name: "Text" },
        "2d": [
            { key: "2d1", id: "2D Graphics V1", name: "Block graphics", start: true },
            { key: "2d2", id: "2D Graphics V2", name: "Sprites & tiles", start: true },
            { key: "2d3", id: "2D Graphics V3", name: "Smooth scrolling", level: 3 },
            { key: "2d4", id: "2D Graphics V4", name: "16-bit colour", level: 4 },
            { key: "2d5", id: "2D Graphics V5", name: "Parallax & scaling", level: 5 },
            { key: "2d6", id: "2D Graphics V6", name: "High-colour sprites", level: 6 },
            { key: "2d7", id: "2D Graphics V7", name: "HD sprites", level: 7 },
            { key: "2d8", id: "2D Graphics V8", name: "Dynamic 2D lighting", level: 8 }
        ],
        "3d": [
            { key: "3d1", id: "3D Graphics V1", name: "Wireframe 3D", level: 3, after: "2D Graphics V2" },
            { key: "3d2", id: "3D Graphics V2", name: "Solid polygons", level: 4 },
            { key: "3d3", id: "3D Graphics V3", name: "Texture mapping", level: 5 },
            { key: "3d4", id: "3D Graphics V4", name: "Hardware 3D", level: 6 },
            { key: "3d5", id: "3D Graphics V5", name: "Shaders & HD", level: 7 },
            { key: "3d6", id: "3D Graphics V6", name: "Physically based rendering", level: 8 },
            { key: "3d7", id: "3D Graphics V7", name: "Ray tracing", level: 9 },
            { key: "3d8", id: "3D Graphics V8", name: "Neural rendering", level: 10, from: DATES.y2027 }
        ]
    };

    var TRACKS = [
        { id: "audio", name: "Audio", area: "Sound", baseline: "Sound", tiers: [
            { key: "beeps", id: "Basic Sound", name: "Beeps", v: 1, level: 0 },
            { key: "chiptune", id: "Mono sound", name: "Chiptune", v: 2, level: 1 },
            { key: "sampled", id: "Stereo sound", name: "Sampled audio", v: 4, level: 2 },
            { key: "cdAudio", id: P + "cd-audio", name: "CD audio", v: 6, level: 3 },
            { key: "surround", id: "Surround sound", name: "Surround sound", v: 8, level: 5 },
            { key: "spatial", id: P + "spatial-audio", name: "Spatial audio", v: 10, level: 8, from: DATES.y2016 }
        ] },
        { id: "ai", name: "AI", area: "AI", baseline: "AI", tiers: [
            { key: "scripted", id: "allconsoles2026-rule-based-logic", name: "Scripted patterns", v: 1, level: 0 },
            { key: "pathfinding", id: "allconsoles2026-pathfinding", name: "Pathfinding", v: 2, level: 2 },
            { key: "behaviour", id: "AI", name: "Behaviour", v: 4, level: 4 },
            { key: "planning", id: P + "planning", name: "Planning", v: 6, level: 6 },
            // Not "Simulation": the game translates that word as the genre.
            { key: "simulation", id: P + "simulation", name: "Agent simulation", v: 8, level: 6 },
            { key: "learning", id: "Self learning AI", name: "Learning", v: 10, level: 8 }
        ] },
        { id: "physics", name: "Physics", area: "Engine", baseline: "Engine", tiers: [
            { key: "collision", id: P + "collision", name: "Collision", v: 1, level: 0 },
            { key: "vehiclePhysics", id: P + "vehicle-physics", name: "Vehicle physics", v: 2, level: 3 },
            { key: "rigidBodies", id: "Basic physics", name: "Rigid bodies", v: 4, level: 4 },
            { key: "destruction", id: "Advanced Physics", name: "Destruction", v: 6, level: 7 },
            { key: "softBodies", id: P + "soft-bodies", name: "Soft bodies & fluids", v: 8, level: 8 }
        ] },
        { id: "world", name: "World", area: "World Design", baseline: "World Design", tiers: [
            { key: "singleScreens", id: P + "single-screens", name: "Single screens", v: 1, level: 0 },
            { key: "scrolling", id: P + "scrolling-worlds", name: "Scrolling worlds", v: 2, level: 1 },
            { key: "levels3d", id: P + "3d-levels", name: "3D levels", v: 4, level: 3 },
            { key: "streaming", id: P + "streaming", name: "Streaming", v: 6, level: 5 },
            { key: "planetScale", id: P + "planet-scale", name: "Planet scale", v: 8, level: 8, from: DATES.y2016 }
        ] },
        // "None" is the basic kit: no step at all.
        { id: "net", name: "Networking", area: "Engine", baseline: null, tiers: [
            { key: "noNet", id: null, name: "None", v: 0, level: 0 },
            // Not "Online": the mod's tables translate that word as a studio's online status.
            { key: "online", id: P + "online", name: "Netcode", v: 4, level: 4, from: DATES.y1993, latest: DATES.preDreamcast },
            { key: "onlineServices", id: P + "online-services", name: "Online services", v: 6, level: 6, from: DATES.y2005 },
            { key: "crossPlatform", id: P + "cross-platform", name: "Cross-platform", v: 8, level: 8, from: DATES.y2018 }
        ] },
        { id: "tools", name: "Tools", area: "Level Design", baseline: null, tiers: [
            { key: "handMade", id: null, name: "Hand-made", v: 0, level: 0 },
            { key: "levelEditorTool", id: P + "level-editor", name: "Level editor", v: 2, level: 2 },
            { key: "scripting", id: P + "scripting", name: "Scripting", v: 4, level: 4 },
            { key: "assetPipeline", id: P + "asset-pipeline", name: "Asset pipeline", v: 6, level: 5 },
            { key: "liveEditing", id: P + "live-editing", name: "Live editing", v: 8, level: 7 }
        ] }
    ];

    // Add-ons ticked on top of a track's step. MMO servers keeps the game's
    // id "mmoSupport": the game concept looks for that id in the engine
    // before it allows an MMO. SDK and Multi-Platform optimized keep the
    // game's own items and gates.
    var ADDONS = [
        { key: "mmoServers", id: "mmoSupport", track: "net", name: "MMO servers", v: 10, level: 5, from: DATES.y1997, area: "Engine" },
        { key: "sdk", id: "SDK", track: "tools", name: null },
        { key: "mpo", id: "MultiPlatformOptimized", track: "tools", name: null }
    ];

    // ── Design: options per game ──────────────────────────────────────────────
    // `id` is the in-place object (the game's or the mod's older part) or a
    // new id. `family` maps to the game's own option groups where one existed,
    // so only one option of a family can be picked.
    var FAMILY_GROUP = {
        story: "story",
        cutscenes: "cutscenes",
        voices: "Voice acting",
        faces: "Body language",
        music: "soundtrack",
        style: "ac-art-style"
    };

    var DESIGN = [
        // Gameplay
        { key: "highScores", id: "allconsoles2026-high-score-table", area: "Gameplay", name: "High scores", v: 1, level: 0 },
        { key: "tutorial", id: "Game Tutorials", area: "Gameplay", name: "Tutorial", v: 2, level: 2 },
        { key: "charProgression", id: "Character progression", area: "Gameplay", name: "Character progression", v: 4, level: 2 },
        { key: "localCoop", id: "CoOp", area: "Gameplay", name: "Local co-op", v: 4, level: 2 },
        { key: "clearInterface", id: "BetterUI", area: "Gameplay", name: "Clear interface", v: 2, level: 3 },
        { key: "charCreator", id: P + "character-creator", area: "Gameplay", name: "Character creator", v: 2, level: 4 },
        { key: "skillTrees", id: "Skill trees", area: "Gameplay", name: "Skill trees", v: 6, level: 5 },
        { key: "touchControls", id: P + "touch-controls", area: "Gameplay", name: "Touch controls", v: 2, level: 5, from: DATES.ds, needs: { cap: ["touch"] } },
        { key: "achievements", id: "Achievements", area: "Gameplay", name: "Achievements", v: 2, level: 6, from: DATES.x360 },
        { key: "motionControls", id: "allconsoles2026-motion-controls", area: "Gameplay", name: "Motion controls", v: 2, level: 6, from: DATES.y2003, latest: DATES.preWii, needs: { cap: ["motion"] } },
        { key: "crafting", id: P + "crafting", area: "Gameplay", name: "Crafting & building", v: 4, level: 7 },

        // Engine (design that uses the engine's physics and networking)
        { key: "saveSystem", id: "Savegame", area: "Engine", name: "Save system", v: 1, level: 0 },
        { key: "localMultiplayer", id: "Multiplayer", area: "Engine", name: "Local multiplayer", v: 2, level: 1 },
        { key: "replays", id: "allconsoles2026-cheat-codes", area: "Engine", name: "Replays", v: 1, level: 2 },
        { key: "vehicleHandling", id: P + "vehicle-handling", area: "Engine", name: "Vehicle handling", v: 4, level: 3, needs: { tier: ["physics:vehiclePhysics"] } },
        // A platform without a network gets the modem decision in development
        // (platformCaps.js) instead of a lock.
        { key: "onlineMultiplayer", id: "Online play", area: "Engine", name: "Online multiplayer", v: 6, level: 4, modem: true, needs: { tier: ["net:online"] } },
        { key: "modSupport", id: "Mod support", area: "Engine", name: "Mod support", v: 2, level: 4, needs: { tier: ["tools:scripting"], cap: ["computer"] } },
        { key: "water", id: P + "water-simulation", area: "Engine", name: "Water simulation", v: 4, level: 4, needs: { tier: ["physics:rigidBodies"] } },
        { key: "ragdoll", id: P + "ragdoll-physics", area: "Engine", name: "Ragdoll physics", v: 2, level: 5, needs: { tier: ["physics:rigidBodies"] } },
        { key: "physicsPuzzles", id: P + "physics-puzzles", area: "Engine", name: "Physics puzzles", v: 4, level: 6, needs: { tier: ["physics:rigidBodies"] } },
        { key: "cloudSaves", id: "Save to cloud", area: "Engine", name: "Cloud saves", v: 2, level: 7, needs: { tier: ["net:onlineServices"], cap: ["net"] } },
        { key: "crossPlay", id: "allconsoles2026-cross-platform-saves", area: "Engine", name: "Cross-play", v: 2, level: 8, from: DATES.y2018, needs: { tier: ["net:crossPlatform"], minPlatforms: 2 } },
        { key: "mmoWorld", id: P + "mmo-world", area: "Engine", name: "MMO world", v: 10, level: 0, mmoUnlock: true, needs: { tier: ["net:mmoServers"], cap: ["net"], mmo: true } },

        // Story/Quests
        { key: "linearStory", id: "Linear story", area: "Story/Quests", name: "Linear story", v: 2, level: 0, family: "story" },
        { key: "branchingStory", id: "Branching story", area: "Story/Quests", name: "Branching story", v: 4, level: 3, family: "story" },
        { key: "choicesConsequences", id: "Interactive story", area: "Story/Quests", name: "Choices & consequences", v: 6, level: 6, family: "story" },
        { key: "reactiveStory", id: "Immersive story telling", area: "Story/Quests", name: "Reactive story", v: 8, level: 7, family: "story" },
        { key: "sideQuests", id: P + "side-quests", area: "Story/Quests", name: "Side quests", v: 4, level: 3 },
        { key: "moralChoices", id: "Moral choices", area: "Story/Quests", name: "Moral choices", v: 6, level: 5 },
        { key: "textInterludes", id: P + "text-interludes", area: "Story/Quests", name: "Text interludes", v: 1, level: 1, family: "cutscenes" },
        { key: "animatedCutscenes", id: "Simple cutscenes", area: "Story/Quests", name: "Animated cutscenes", v: 2, level: 2, family: "cutscenes" },
        { key: "fmv", id: "fmv", area: "Story/Quests", name: "Full motion video", v: 6, level: 3, from: DATES.y1991, family: "cutscenes", needs: { anyCap: ["disc", "computer"] } },
        { key: "cinematicCutscenes", id: "Advanced cutscenes", area: "Story/Quests", name: "Cinematic cutscenes", v: 6, level: 5, family: "cutscenes", needs: { gfx: ["3d:3d4", "2d:2d6"] } },

        // Dialogs
        { key: "textDialogue", id: "allconsoles2026-script-lines", area: "Dialogs", name: "Text dialogue", v: 1, level: 0 },
        { key: "portraits", id: "Better dialogues", area: "Dialogs", name: "Dialogue portraits", v: 1, level: 2 },
        { key: "dialogueChoices", id: "Dialogue tree", area: "Dialogs", name: "Dialogue choices", v: 4, level: 3 },
        { key: "relationships", id: "allconsoles2026-emotion-system", area: "Dialogs", name: "Relationships", v: 4, level: 4 },
        { key: "voiceClips", id: P + "voice-clips", area: "Dialogs", name: "Voice clips", v: 2, level: 3, family: "voices", needs: { tier: ["audio:sampled"] } },
        { key: "fullVoice", id: "Voice over", area: "Dialogs", name: "Full voice acting", v: 6, level: 4, family: "voices", needs: { tier: ["audio:cdAudio"] } },
        { key: "starCast", id: "Celebrity voice acting", area: "Dialogs", name: "Star cast", v: 8, level: 6, family: "voices", needs: { tier: ["audio:cdAudio"] } },
        { key: "simpleExpressions", id: "Simple body language", area: "Dialogs", name: "Simple expressions", v: 4, level: 5, family: "faces", needs: { dim: "3d", gfx: ["3d:3d4"] } },
        { key: "facialAnimation", id: "Advanced body language", area: "Dialogs", name: "Facial animation", v: 6, level: 6, family: "faces", needs: { dim: "3d", gfx: ["3d:3d5"] } },
        { key: "performanceCapture", id: "Realistic body language", area: "Dialogs", name: "Performance capture", v: 10, level: 8, family: "faces", needs: { dim: "3d", gfx: ["3d:3d6"] } },

        // Level Design
        { key: "handLevels", id: "allconsoles2026-simple-levels", area: "Level Design", name: "Hand-made levels", v: 1, level: 0 },
        { key: "secrets", id: "Easter Eggs", area: "Level Design", name: "Secrets & Easter eggs", v: 2, level: 1 },
        { key: "collectibles", id: "allconsoles2026-collectibles", area: "Level Design", name: "Collectibles", v: 2, level: 2 },
        { key: "puzzles", id: P + "puzzles", area: "Level Design", name: "Puzzles", v: 2, level: 2 },
        // Named apart from the Tools step "Level editor" it needs.
        { key: "builtInEditor", id: "Level editor", area: "Level Design", name: "Built-in level editor", v: 1, level: 2, needs: { tier: ["tools:levelEditorTool"] } },
        { key: "miniGames", id: "Mini Games", area: "Level Design", name: "Mini-games", v: 4, level: 4 },
        { key: "noLoading", id: "No loading screens", area: "Level Design", name: "No loading screens", v: 8, level: 6, needs: { tier: ["world:streaming"] } },
        { key: "destructible", id: "Dynamic Environment", area: "Level Design", name: "Destructible environments", v: 6, level: 7, needs: { tier: ["physics:destruction"] } },
        { key: "levelSharing", id: "allconsoles2026-user-generated-content", area: "Level Design", name: "Level sharing", v: 4, level: 7, needs: { tier: ["tools:levelEditorTool", "net:online"], cap: ["net"] } },

        // World Design
        { key: "handWorld", id: "allconsoles2026-static-world", area: "World Design", name: "Hand-placed world", v: 1, level: 0 },
        { key: "openWorld", id: "Open world", area: "World Design", name: "Open world", v: 2, level: 2, needs: { tier: ["world:scrolling"] } },
        { key: "procedural", id: "allconsoles2026-procedural-generation", area: "World Design", name: "Procedural generation", v: 4, level: 2 },
        { key: "richLore", id: "Rich Backstory", area: "World Design", name: "Rich lore", v: 2, level: 3 },
        { key: "dayNight", id: "Day/Night Cycle", area: "World Design", name: "Day & night cycle", v: 2, level: 3 },
        { key: "economy", id: "Virtual economy", area: "World Design", name: "Economy", v: 4, level: 3 },
        { key: "wildlife", id: P + "wildlife", area: "World Design", name: "Wildlife", v: 4, level: 5, needs: { tier: ["ai:behaviour"] } },
        { key: "seasons", id: "allconsoles2026-seasonal-content", area: "World Design", name: "Seasons & holidays", v: 2, level: 5 },
        { key: "weather", id: "Realistic Weather", area: "World Design", name: "Weather", v: 6, level: 6, needs: { gfx: ["2d:2d6", "3d:3d4"] } },
        { key: "livingWorld", id: "Dynamic World", area: "World Design", name: "Living world", v: 8, level: 7, needs: { tier: ["ai:simulation"] } },

        // AI
        { key: "computerOpponents", id: P + "computer-opponents", area: "AI", name: "Computer opponents", v: 2, level: 1 },
        { key: "adaptiveDifficulty", id: "allconsoles2026-adaptive-difficulty", area: "AI", name: "Adaptive difficulty", v: 2, level: 3 },
        { key: "companions", id: "AI Companions", area: "AI", name: "Companions", v: 4, level: 4, needs: { tier: ["ai:behaviour"] } },
        { key: "stealth", id: P + "stealth", area: "AI", name: "Stealth", v: 4, level: 4, needs: { tier: ["ai:behaviour"] } },
        { key: "squadTactics", id: P + "squad-tactics", area: "AI", name: "Squad tactics", v: 4, level: 6, needs: { tier: ["ai:planning"] } },
        { key: "dailyRoutines", id: "allconsoles2026-procedural-npc", area: "AI", name: "Daily routines", v: 6, level: 6, needs: { tier: ["ai:simulation"] } },
        { key: "crowds", id: "allconsoles2026-crowd-simulation", area: "AI", name: "Crowds", v: 4, level: 7, needs: { tier: ["ai:simulation"] } },
        { key: "aiDirector", id: "allconsoles2026-dynamic-storytelling-ai", area: "AI", name: "AI director", v: 6, level: 7, needs: { tier: ["ai:planning"] } },
        { key: "learningEnemies", id: P + "learning-enemies", area: "AI", name: "Learning enemies", v: 10, level: 8, needs: { tier: ["ai:learning"] } },

        // Graphic. The art styles are optional and at most one per game.
        { key: "pixelArt", id: P + "pixel-art", area: "Graphic", name: "Pixel art", v: 2, level: 0, family: "style", needs: { dim: "2d" } },
        { key: "handDrawn", id: P + "hand-drawn", area: "Graphic", name: "Hand-drawn", v: 2, level: 3, family: "style", needs: { dim: "2d", gfx: ["2d:2d4"] } },
        { key: "realistic", id: P + "realistic", area: "Graphic", name: "Realistic", v: 2, level: 4, family: "style", needs: { dim: "3d", gfx: ["3d:3d3"] } },
        { key: "cartoon", id: P + "cartoon", area: "Graphic", name: "Cartoon", v: 2, level: 5, family: "style", needs: { dim: "3d", gfx: ["3d:3d4"] } },
        { key: "lowPoly", id: P + "low-poly", area: "Graphic", name: "Low-poly", v: 2, level: 7, family: "style", needs: { dim: "3d" } },
        { key: "particles", id: P + "particle-effects", area: "Graphic", name: "Particle effects", v: 2, level: 3 },
        { key: "motionCapture", id: P + "motion-capture", area: "Graphic", name: "Motion capture", v: 4, level: 4, needs: { dim: "3d" } },
        { key: "dynamicLighting", id: P + "dynamic-lighting", area: "Graphic", name: "Dynamic lighting", v: 4, level: 5, needs: { gfx: ["3d:3d4"] } },
        { key: "stereo3d", id: "Stereoscopic 3D", area: "Graphic", name: "Stereoscopic 3D", v: 4, level: 6, needs: { dim: "3d", cap: ["screen3d"] } },
        { key: "vrMode", id: "vrHeadset", area: "Graphic", name: "VR mode", v: 8, level: 0, flag: "visoriusAnnounced", needs: { dim: "3d", cap: ["vr"] } },
        { key: "photoMode", id: P + "photo-mode", area: "Graphic", name: "Photo mode", v: 2, level: 8 },

        // Sound. The music options are steps of one score, one per game;
        // licensed songs sit beside any of them (radio stations next to a
        // score), so they are outside the family.
        { key: "simpleTunes", id: P + "simple-tunes", area: "Sound", name: "Simple tunes", v: 1, level: 0, family: "music" },
        { key: "chiptuneScore", id: P + "chiptune-score", area: "Sound", name: "Chiptune score", v: 2, level: 1, family: "music", needs: { tier: ["audio:chiptune"] } },
        { key: "originalSoundtrack", id: "Soundtrack", area: "Sound", name: "Original soundtrack", v: 4, level: 3, family: "music", needs: { tier: ["audio:sampled"] } },
        { key: "licensedSongs", id: P + "licensed-songs", area: "Sound", name: "Licensed songs", v: 4, level: 5, needs: { tier: ["audio:cdAudio"] } },
        { key: "orchestral", id: "Orchestral Soundtrack", area: "Sound", name: "Orchestral score", v: 8, level: 6, family: "music", needs: { tier: ["audio:cdAudio"] } },
        { key: "sfxLibrary", id: "allconsoles2026-sound-fx-library", area: "Sound", name: "Sound effects library", v: 2, level: 2 },
        { key: "interactiveMusic", id: "allconsoles2026-reactive-audio", area: "Sound", name: "Interactive music", v: 2, level: 3, needs: { tier: ["audio:sampled"] } },
        { key: "ambient", id: P + "ambient-soundscape", area: "Sound", name: "Ambient soundscape", v: 2, level: 4, needs: { tier: ["audio:sampled"] } }
    ];

    // Parts that are gone. They stay defined (hidden) so saves and engines
    // that hold them load; `design` is what a save that had one gets instead.
    var RETIRED = [
        { id: "Video playback" },
        { id: "Reactive quests", design: "reactiveStory" }
    ];

    // What an engine part of 6.5.0 or earlier becomes in a migrated engine
    // (the highest step per track wins). Parts that became design options
    // leave the engine; parts not listed here (graphics, copy protection,
    // add-ons, other mods' parts) stay as they are.
    var OLD_ENGINE_TIER = {
        "Basic Sound": "audio:beeps",
        "Mono sound": "audio:chiptune",
        "Stereo sound": "audio:sampled",
        "Surround sound": "audio:surround",
        "simpleAI": "ai:scripted",
        "allconsoles2026-rule-based-logic": "ai:scripted",
        "allconsoles2026-pathfinding": "ai:pathfinding",
        "allconsoles2026-adaptive-difficulty": "ai:pathfinding",
        "AI": "ai:behaviour",
        "AI Companions": "ai:behaviour",
        "allconsoles2026-dynamic-storytelling-ai": "ai:planning",
        "allconsoles2026-procedural-npc": "ai:simulation",
        "allconsoles2026-crowd-simulation": "ai:simulation",
        "Self learning AI": "ai:learning",
        "Basic physics": "physics:rigidBodies",
        "Advanced Physics": "physics:destruction",
        "Online play": "net:online",
        "Save to cloud": "net:onlineServices",
        "allconsoles2026-cross-platform-saves": "net:onlineServices",
        "Open world": "world:scrolling",
        "No loading screens": "world:streaming",
        "Level editor": "tools:levelEditorTool",
        "Mod support": "tools:scripting"
    };

    // ── Fit: expected, especially fitting, out of place ───────────────────────
    // References: a design key; a group below (any of its options); a track
    // step "tier:track:step" (the engine has it or better); "gfx:text" (the
    // game uses text graphics). An expected design key is also met by a
    // bigger option of its family (Choices & consequences for a missing
    // Branching story). An especially fitting or out of place key is that
    // option only: a family is not always a ladder (Full motion video is no
    // cinematic cutscene), so where bigger options fit too, a group names them.
    var FIT_GROUPS = {
        music: ["chiptuneScore", "originalSoundtrack", "licensedSongs", "orchestral"],
        versus: ["localMultiplayer", "onlineMultiplayer"],
        story: ["linearStory", "branchingStory", "choicesConsequences", "reactiveStory"],
        branching: ["branchingStory", "choicesConsequences", "reactiveStory"],
        voiced: ["fullVoice", "starCast"],
        faces: ["facialAnimation", "performanceCapture"],
        tutorialOrUI: ["tutorial", "clearInterface"],
        cartoonOrPixel: ["cartoon", "pixelArt"]
    };
    // Not "Music": the game's own key would translate it, and its word does
    // not agree with the game's sentence in every language. The branching,
    // voice and face groups are named by their first option, which is
    // translated already.
    var FIT_GROUP_NAME = {
        music: "A soundtrack",
        versus: "Playing against others",
        story: "A story",
        branching: "Branching story",
        voiced: "Full voice acting",
        faces: "Facial animation",
        tutorialOrUI: "A tutorial or a clear interface",
        cartoonOrPixel: "A cartoon or pixel art style"
    };
    // The same names inside a sentence ("A Sports game without playing
    // against others?").
    var FIT_GROUP_MID = {
        music: "a soundtrack",
        versus: "playing against others",
        story: "a story",
        tutorialOrUI: "a tutorial or a clear interface",
        cartoonOrPixel: "a cartoon or pixel art style"
    };
    // Per topic id: exp (expected), egg (fits especially well), mis (out of
    // place). Technology has no rules.
    var FIT_TOPICS = {
        "Abstract": { egg: ["interactiveMusic", "highScores"] },
        "Airplane": { exp: ["vehicleHandling"], egg: ["weather"] },
        "Alternate History": { egg: ["richLore"] },
        "Aliens": { egg: ["learningEnemies"] },
        "Assassin": { exp: ["stealth"], egg: ["crowds"] },
        "Business": { exp: ["economy"] },
        "ac-Card Games": { egg: ["computerOpponents", "onlineMultiplayer"], mis: ["openWorld"] },
        "City": { exp: ["economy"], egg: ["crowds"] },
        "Colonization": { exp: ["economy"], egg: ["procedural"] },
        "Comedy": { egg: ["voiced", "secrets", "cartoon"] },
        "Construction": { egg: ["physicsPuzzles", "crafting", "levelSharing"] },
        "Cooking": { egg: ["miniGames", "localCoop", "motionControls"] },
        "Crime": { egg: ["openWorld", "licensedSongs"] },
        "Cyberpunk": { egg: ["skillTrees", "dynamicLighting"] },
        "Dance": { exp: ["music"], egg: ["motionControls", "licensedSongs"] },
        "ac-Deep Sea": { egg: ["water", "openWorld", "ambient"], mis: ["weather"] },
        "Detective": { exp: ["dialogueChoices"], egg: ["faces", "puzzles"] },
        "ac-Dinosaurs": { egg: ["wildlife", "openWorld"] },
        "Disasters": { egg: ["destructible", "weather", "water"] },
        "ac-Dragons": { egg: ["openWorld", "richLore"] },
        "Dungeon": { egg: ["procedural", "puzzles"], mis: ["weather"] },
        "Dystopian": { egg: ["moralChoices"] },
        "Evolution": { egg: ["livingWorld", "wildlife"] },
        "Expedition": { egg: ["weather"] },
        "Extreme Sports": { egg: ["licensedSongs", "replays", "ragdoll"] },
        "ac-Factory": { exp: ["economy"], egg: ["crafting"] },
        "Fantasy": { egg: ["richLore", "orchestral"] },
        "Farming": { exp: ["dayNight"], egg: ["weather", "seasons"] },
        "Fashion": { exp: ["charCreator"], egg: ["photoMode"] },
        "ac-Fishing": { egg: ["weather", "motionControls", "water"] },
        "Game Dev": { exp: ["economy"], egg: ["secrets", "builtInEditor"] },
        "Government": { exp: ["economy"], egg: ["moralChoices"] },
        "Hacking": { egg: ["miniGames", "gfx:text"] },
        "History": { egg: ["richLore"] },
        "Horror": { exp: ["ambient"], egg: ["dynamicLighting", "tier:audio:surround"] },
        "Hospital": { exp: ["economy"], egg: ["crowds"] },
        "Hunting": { egg: ["wildlife", "weather"] },
        "Law": { exp: ["dialogueChoices"], egg: ["branching"] },
        "Life": { exp: ["dayNight"], egg: ["dailyRoutines", "seasons", "charCreator"] },
        "Mad Science": { egg: ["physicsPuzzles"] },
        "Martial Arts": { exp: ["versus"], egg: ["motionCapture"] },
        "ac-Mecha": { egg: ["destructible"] },
        "Medieval": { egg: ["crowds"] },
        "Military": { egg: ["squadTactics", "destructible"] },
        "ac-Mining": { egg: ["procedural", "crafting"] },
        "ac-Monster Taming": { exp: ["charProgression"], egg: ["collectibles", "onlineMultiplayer"] },
        "Movies": { egg: ["starCast", "fmv"] },
        "Music": { exp: ["music"], egg: ["interactiveMusic"] },
        "Mystery": { egg: ["branching", "puzzles"] },
        "Mythology": { egg: ["richLore"] },
        "Ninja": { exp: ["stealth"] },
        "Pirate": { egg: ["openWorld", "weather", "water"] },
        "Post Apocalyptic": { egg: ["openWorld", "moralChoices", "companions"] },
        "Prison": { egg: ["dayNight", "stealth"] },
        "Racing": { exp: ["vehicleHandling", "versus"], egg: ["weather", "replays", "photoMode"] },
        "Rythm": { exp: ["music"] },
        "Romance": { exp: ["relationships"], egg: ["branching"] },
        "School": { egg: ["miniGames", "relationships", "dailyRoutines"] },
        "Sci-Fi": { egg: ["richLore"] },
        "Space": { egg: ["procedural", "openWorld"], mis: ["weather", "dayNight"] },
        "Sports": { exp: ["versus"], egg: ["starCast", "motionCapture", "replays", "motionControls"] },
        "Spy": { exp: ["stealth"], egg: ["cinematicCutscenes"] },
        "Superheroes": { egg: ["openWorld", "starCast"] },
        "Surgery": { egg: ["motionControls", "touchControls"] },
        "ac-Survival": { exp: ["dayNight"], egg: ["crafting", "procedural"] },
        "ac-Theme Park": { exp: ["economy"], egg: ["crowds"] },
        "Thief": { exp: ["stealth"], egg: ["dynamicLighting"] },
        "Time Travel": { egg: ["branching"] },
        "ac-Toys": { egg: ["collectibles", "crafting"] },
        "Transport": { exp: ["economy"] },
        "UFO": { egg: ["squadTactics"] },
        "Vampire": { egg: ["dayNight"] },
        "Virtual Pet": { egg: ["relationships", "touchControls"] },
        "Vocabulary": { egg: ["miniGames"], mis: ["openWorld"] },
        "Werewolf": { egg: ["dayNight"] },
        "Wild West": { egg: ["openWorld", "wildlife"] },
        "Zombies": { egg: ["crowds", "dayNight", "aiDirector"] }
    };
    // Per genre id (the game's genre or second genre).
    var FIT_GENRES = {
        "RPG": { exp: ["charProgression"] },
        "Strategy": { exp: ["computerOpponents"] },
        "Adventure": { exp: ["story"] },
        "Casual": { exp: ["tutorialOrUI"] }
    };
    // Other rules: medium or larger games in these genres expect a save
    // system; large and AAA games expect achievements from the Xbox 360;
    // young audiences take to cartoon or pixel art; full motion video is out
    // of place from 2003. Platform rules (touch-only, VR) come with the
    // platform capabilities.
    var FIT_SAVE_GENRES = ["RPG", "Adventure", "Strategy", "Simulation"];
    var FIT_FMV_UNTIL = DATES.y2003;

    A.engineDesignData = {
        PREFIX: P,
        DATES: DATES,
        AREAS: AREAS,
        GRAPHICS: GRAPHICS,
        TRACKS: TRACKS,
        ADDONS: ADDONS,
        FAMILY_GROUP: FAMILY_GROUP,
        DESIGN: DESIGN,
        RETIRED: RETIRED,
        OLD_ENGINE_TIER: OLD_ENGINE_TIER,
        FIT_GROUPS: FIT_GROUPS,
        FIT_GROUP_NAME: FIT_GROUP_NAME,
        FIT_GROUP_MID: FIT_GROUP_MID,
        FIT_TOPICS: FIT_TOPICS,
        FIT_GENRES: FIT_GENRES,
        FIT_SAVE_GENRES: FIT_SAVE_GENRES,
        FIT_FMV_UNTIL: FIT_FMV_UNTIL
    };
})();
