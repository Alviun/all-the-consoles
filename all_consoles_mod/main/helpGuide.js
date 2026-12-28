// ******************************************************************************************
// FILE: helpGuide.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   In-game "Mod Guide" panel. A two-pane window with a searchable category/topic
//   nav on the left and a focused content pane on the right, documenting the
//   systems the mod adds. Replaces the old "Mod Info & Tips" panel.
//
// SYSTEM OVERVIEW:
//   1. GUIDE_CATEGORIES: the content. 5 categories, 19 topics plus a separate
//      welcome landing page. Each topic is
//      { id, title, intro, bullets?, tip?, link? }. bullets/tip/link are optional.
//   2. acShowHelpGuide(topicId): builds the modal, renders the nav and content
//      pane, wires the live search filter. Exposed on window for marketShare.js.
//   3. acGuideHasNew(company): true when GUIDE_VERSION is newer than the version
//      the player last opened the panel on. Exposed on window for the star dot.
//
// The panel is opened on demand only, from the star sidebar menu. It never opens
// itself.
//
// STATE (company.flags, save-persistent):
//   guideVersionSeen: int, the GUIDE_VERSION the panel was last opened on.
//
// Bump GUIDE_VERSION whenever topics are added or materially revised so the
// star "new" dot re-triggers.
// ******************************************************************************************

(function () {

    // CSS is loaded the same way marketShare.js / rivals.js load theirs.
    (function loadCSS() {
        var link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = allconsoles2026_modPath + "/main/helpGuide.css";
        document.head.appendChild(link);
    })();

    var GUIDE_VERSION = 44;  // bump when topics are added or materially revised

    function acPlayBtnSound() {
        try { createjs.Sound.play("clickSound"); } catch (e) {}
    }

    // ── CONTENT ──────────────────────────────────────────────────
    // Photographs from Wikimedia Commons whose licence asks for a credit. The sentence
    // around the list is translated once, the entries are names only.
    var PICTURE_CREDITS = [
        "TRS-80 (Rama & Musée Bolo, CC BY-SA 2.0 FR)",
        "Electronika BK (Andshel, CC BY-SA 3.0)",
        "iMac G3 (Rama and David Fuchs, CC BY-SA 4.0)",
        "Apple IIe (Felix Winkelnkemper, CC BY-SA 4.0)",
        "Nokia 6300 (Sun Ladder, CC BY-SA 3.0)",
        "PSP-3000 (Evan-Amos, CC BY-SA 3.0)",
        "Atari XEGS (Jzh2074, CC BY-SA 4.0)",
        "Apple TV (Smart Home Perfected, CC BY 2.0)",
        "Commodore 16 (Thomas Conté, CC BY-SA 2.0)",
        "Dendy (Nzeemin, CC BY-SA 3.0)",
        "Entex Adventure Vision (Rik1138, CC BY-SA 4.0)",
        "Etch A Sketch Animator 2000 (Recapatcha, CC BY-SA 3.0)",
        "GP2X (Kozuch, CC BY-SA 3.0)",
        "GP32 (Neuroblaster, CC BY-SA 4.0)",
        "Linux (Tux by Larry Ewing and The GIMP)",
        "TRS-80 Color Computer (Bilby, CC BY 3.0)",
        "ZX Spectrum (Bill Bertram, CC BY-SA 2.5)",
        "MSX (Miguel Durán, CC BY-SA 2.5)",
        "Pokémon mini (Sesu Prime, CC BY-SA 3.0)",
        "Intellivision II (Evan-Amos, CC BY-SA 3.0)",
        "Satellaview (Muband, CC BY-SA 3.0)",
        "Steam Deck (ChrisRebb, CC BY 4.0)",
        "MSX2 (Solomon203, CC BY-SA 4.0)",
        "Atari STE (Stefan Didam, CC BY-SA 3.0)",
        "Surface Pro 3 (Sinchen.Lin, CC BY 2.0)",
        "TRS-80 Model III (Bilby, CC BY 3.0)",
        "Amstrad CPC (Bill Bertram, CC BY-SA 2.5)",
        "BBC Micro (Simon Inns, CC BY 2.0)",
        "Google Stadia (Simon Waldherr, CC BY-SA 2.0)",
        "Atari ST (Rama, CC BY-SA 2.0 FR)",
        "Cybiko (Der Sascha, CC BY 2.5)",
        "Palmtex PVS (Rik1138, CC BY-SA 4.0)",
        "TI-99/4A (Rama, Musée Bolo, CC BY-SA 2.0 FR)",
        "Galaxy S24 Ultra (Raboe001, CC BY-SA 3.0 DE)",
        "ZX Spectrum 128K (Bill Bertram, CC BY-SA 2.5)",
        "Nokia 3410 (Raimond Spekking, CC BY-SA 4.0)",
        "New Nintendo 3DS XL (htomari, CC BY-SA 2.0)",
        "Nokia 6230i (Dominick Ammons and Beamish4, CC BY-SA 4.0)",
        "Barcode Battler (Incog88, CC BY-SA 3.0)",
        "Pandora (Michael Mrozek, CC BY 1.0)",
        "SHG Black Point (WikiMM, CC BY-SA 4.0)",
        "Magnavox Odyssey² (Evan-Amos, CC BY-SA 3.0)",
        "Commodore 64C (Bill Bertram, CC BY-SA 2.5)",
        "Commodore 128 (Evan-Amos, CC BY-SA 3.0)",
        "Amiga (Bill Bertram, CC BY-SA 2.5)",
        "Cassette Vision (Evan-Amos, CC BY-SA 3.0)",
        "TRS-80 Model 4 (Blake Patterson and Ubcule, CC BY 2.0)",
        "SNES Classic Edition (FreeMediaKid!, CC BY 4.0)",
        "PlayStation Classic (MarcelBuehner, CC BY-SA 4.0)",
        "THEC64 Mini (Gareth Halfacree, CC BY-SA 2.0)"
    ];

    // The same for event pictures: each entry carries the original's name, so none needs a translation.
    var EVENT_CREDITS = [
        "Gamescom (Sergey Galyonkin, CC BY-SA 2.0)",
        "Big Action Movie (Horia Varlan, CC BY 2.0)",
        "Silicon Wafer (Quics, CC BY-SA 2.0)",
        "Red Ring of Death (Andrew Magill, CC BY 2.0)",
        "Atari E.T. Dig (taylorhatmaker, CC BY 2.0)",
        "CCTV camera (MichalPL, CC BY-SA 4.0)",
        "Broken Glass (Rodrigo Paredes, CC BY 2.0)",
        "The Legend of Zelda - Golden Cartridge (Dave or Atox, CC BY 2.0)",
        "Programming code (Martin Vorel, CC BY-SA 4.0)"
    ];

    // The welcome page is the guide's landing view, not a navigation topic.
    var GUIDE_WELCOME = {
        id: "welcome",
        title: "Welcome",
        intro: "All the Consoles Definitive Edition adds 200 gaming platforms to Game Dev Tycoon, spanning 1980 to 2026, plus new platform strategy, research, rival, event and game-development systems. This guide focuses on the mechanics that change how you play.",
        bullets: [
            "Use the categories on the left or search for a mechanic by name.",
            "The complete platform spreadsheet is linked from the Platforms section.",
            "Mod achievements remain available under ESC, then Achievements.",
            "Additional background music by Alexander Lisenkov (melodyloops.com): Doing Business, Motivate Yourself and Everything Is Okay join the music at your second, third and fourth office. Extra Music Tracks in the mod's settings switches them off.",
            "Mecha topic picture: KURATAS, photographed by Kazuyoshi Kato (Wikimedia Commons, CC BY 2.0).",
            "Commodore PET platform picture: photographed by Rama, edited by Oliver Galvin (Wikimedia Commons, CC BY-SA 2.0 FR).",
            "Nex Playground platform picture: photographed by TaurusEmerald, cut out and mirrored (Wikimedia Commons, CC BY-SA 4.0).",
            "Macintosh platform picture: photographed by the All About Apple Museum, edited by TDS and Grm wnr (Wikimedia Commons, CC BY-SA 3.0).",
            "Google TV platform picture: a Logitech Revue and its keyboard, combined from two photographs by Brian Bilek (Wikimedia Commons, CC BY-SA 2.0).",
            { text: "More platform pictures made from photographs on Wikimedia Commons, with the background removed: {0}.", fill: PICTURE_CREDITS },
            "Card Games topic picture: hanafuda for koi-koi, photographed by Marcus Richert (Wikimedia Commons, CC BY 2.0), with card designs by Louie Mantia, Jr. (CC BY-SA 4.0).",
            "Monster Taming topic picture: a frill-necked lizard, photographed by Matt from Melbourne, Australia (Wikimedia Commons, CC BY 2.0).",
            "The mod's symbol and the save file in the red-mod warning: the Disc icon by Lorc (game-icons.net, CC BY 3.0); the save file's face, hand and legs by Kenney (kenney.nl, CC0).",
            "The Great Unlock pictures: a machine-code monitor by BigDumbDinosaur (CC BY-SA 3.0), the Jolly Roger at Portsmouth Historic Dockyard photographed by Barry Skeates (CC BY 2.0) and the first light of 2020 over Kuala Lumpur by Hakimcau90 (CC BY-SA 4.0), all from Wikimedia Commons.",
            "Harbor Kings VI, Velvet City VI and Crown Street VI pictures: a harbor at dusk by frozenchipmunk, a neon-lit street by WikiConnections and a cobbled alley by Elsie esq. (Flickr, CC BY 2.0). Release Date Clash picture: a toppled chess king by Dietmar Rabich (Wikimedia Commons, CC BY-SA 4.0). All are cropped.",
            { text: "More event pictures, cropped or retouched from originals on Flickr and Wikimedia Commons: {0}.", fill: EVENT_CREDITS },
            "Made by Alvin with help from AI (Claude by Anthropic) for code, translations and research. The translations are checked by AI, not native speakers, so corrections are welcome." ],
        tip: "When the guide changes, a small dot appears on the star sidebar button until you open it."
    };

    var GUIDE_CATEGORIES = [
        { id: "getting-started", name: "Getting Started", topics: [
            { id: "game-length", title: "Game Length",
              intro: "The mod starts in July 1980, shown as year 0, and runs to 2026. When you start a company you pick a game length, and every date from 1982 on scales to fit it.",
              bullets: [
                "Year 0 is a prologue: the platforms of the Atari era are on the market and the main timeline begins at Y1 M1 W1, which is January 1982. The length you pick counts the main timeline, so 35 years is 36 played years.",
                "30 years is fast-paced, 35 years is the balanced vanilla default, and 42 years gives the extended timeline more room.",
                "45 years (real-time) and 50 years (marathon) are added by the mod. At 50 years the history runs a little slower than real time, so each console generation lasts longer.",
                "All five lengths scale the platform timeline and mod events correctly." ],
              tip: "Choose 35 years for the intended pace, or 42 to 50 years if you want more time with each part of the platform timeline." },
            { id: "platform-sets", title: "Platform Sets & Custom Roster",
              intro: "Platform Set is chosen on the new game screen and controls which platforms can appear throughout that save.",
              bullets: [
                "All Platforms keeps the complete roster. Other presets focus on vanilla, mainstream, dedicated gaming, non-toy or underdog platforms.",
                "Vanilla Plus keeps the original game's platforms and adds the ones players use most from every era, such as the Atari 2600, Game Boy Advance and Steam Deck.",
                "Custom opens a searchable company-grouped picker where every platform can be included or excluded individually.",
                "The selected roster is stored with the save. Platforms added by a later mod update are not silently inserted into an existing Custom roster.",
                "Selected Atari, NEC and Bandai company-history events are hidden when none of that company's platforms is in the roster. Industry-wide events still occur." ],
              tip: "Underdog Mode is designed around the mod's niche-platform bonuses; Custom is best when you want a tightly curated run." },
            { id: "menus-settings", title: "Menus & Settings",
              intro: "The left sidebar provides the mod's main panels, while its options are under ESC, Settings, then All The Consoles.",
              bullets: [
                "The percent button opens Charts: Platform Market Share, Console Market Share, Revenue & Wealth, Your Games, Rival Fans, and Industry Overview.",
                "Your Games lists every game you have released. Sort by score, revenue, profit or fans, filter by genre or platform, and click a game for its weekly sales and an estimate of its revenue per platform. The Summary tab totals your games by genre, topic, platform and size.",
                "The star button opens Studio: this Guide, Notes, News Archive, Platform Partners, Engine licences, and Rename Company once it is unlocked.",
                "The number-sign button opens Rival Studios, where you can inspect competitors, their games and available interactions.",
                "The people button at the bottom opens Multiplayer. A red number on it counts unread chat messages.",
                "The pause button in the status bar, or P on the keyboard, pauses the game until you press it again. Dialogs and menus do not undo it, and in a multiplayer room the others see your studio as paused. A saved game starts running when you load it.",
                "Dark Mode recolors the game. It is disabled if the TAG mod is active, since TAG has its own dark mode.",
                "Dark Background and UI Scale remain available with or without TAG.",
                "Development options include each area's share shown on the sliders and automatic selection of an engine (never a licensed one).",
                "Audio, performance and notification options cover Super Event Music, Extra Music Tracks, Faster Bubbles and ambient rival news. Vanilla mode also offers Insta animation controls; TAG supplies its own." ] },
            { id: "mod-maker", title: "Mod Maker",
              intro: "Make your own consoles, topics and events without writing code. The Mod Maker is in the main menu, beside Mods.",
              bullets: [
                "Start from one of the finished events and change what you like. The event to the right can be played: click an answer to see what it brings.",
                "An answer can change cash, fans, research points and hype, the bugs, design and technology of the game being made, and the sales of games already out. It can also teach the studio a new topic.",
                "Save keeps your mod on this computer. Open it again any time and add more.",
                "Try it restarts the game with your mod turned on. It is also in the game's own mod list.",
                "An answer in an event can go wrong, and it can lead to a new event months later, so a mod can tell a whole story.",
                "Conditions decide who gets an event, for example studios with enough fans or with a game in a certain genre.",
                "The market and the prices are worked out from units sold, date and tech level, the same way as for this mod's own consoles.",
                "Dates follow a 30-year game. Longer games stretch them.",
                "Put on Workshop opens the game's own upload page. People who use your mod do not need All the Consoles." ] },
            { id: "multiplayer", title: "Multiplayer (Beta)",
              intro: "Play alongside friends: up to four studios per room. Everyone runs their own studio in their own game, and a room on the mod's server shares each studio's progress with the others. Multiplayer is in beta: rules may still change between updates. Please report anything odd on the mod's Workshop page.",
              bullets: [
                "Start with the Multiplayer button in the main menu, under New. It opens the same setup as New with a Multiplayer section at the top of Game Options: Create a room or Join a room. Each player still picks their own company name, player name and look.",
                "Only the room's creator picks Game Length, Platform Set, Pirate Mode and Rival Studios. Join a room hides those choices and plays with the room's settings, shown on the room's card, so every studio has the same calendar and market; Continue waits until the room has been found and lets you in.",
                "In a New Year sync room the AI rival studios are the same for every studio in the room: they release the same games and rise and fall the same way in every game. What you do to them (a caught spy, a smear campaign, a head-to-head win, licence money) reaches them for everyone at the next New Year, and so does a buyout: the first offer of the year wins the studio, and a later offer gets its money back. In a Free pace room each game runs its own AI studios, so Rival Studios starts off there.",
                "A game is either multiplayer or singleplayer from the start: New starts a singleplayer game, and it stays one. The Multiplayer button (the people icon at the bottom of the left sidebar) only appears in multiplayer games. There you can copy the room code, change room or leave. Leave takes the game out of multiplayer for good, so it asks twice.",
                "To stop for the day, press Pause room, save and quit. Do not press Leave. The next day each player loads their save: it reconnects by itself and stays paused until someone resumes.",
                "In a New Year sync room, a save that loads while friends who were playing alongside you are offline starts paused, shows who it is waiting for, and goes on by itself once they are back. Resume plays on without them.",
                "The room's creator picks its mode. New Year sync (the default): nobody enters a new year until every studio online has reached it, and a banner shows who you are waiting for. Free pace: everyone plays at their own speed.",
                "Don't wait on the banner goes on without that studio for this New Year, and after five minutes without progress from them your game goes on by itself. A studio more than a year behind holds nobody until it has caught up.",
                "Catch up at 2.5× speed, ticked in the Multiplayer window, runs your game faster while you are more than a year behind in a New Year sync room.",
                "Pause room in the Multiplayer window pauses every studio in a New Year sync room. Anyone can resume it, from the window or with their own pause button. The pause button in the status bar on its own pauses only your game.",
                "The server address is filled in and the connection is encrypted. Change the address only to play on your own server.",
                "A password is optional. The first studio to join a new room sets it, and friends need the same one. The password itself never leaves your game.",
                "Studios in the room appear in the Multiplayer window, as rows in the Industry Overview, in the rank widget and as lines in the Rival Fans chart. A short notice tells you when one of them ships a game, or goes back in time by loading an earlier save.",
                "Click a studio's row in the Industry Overview, or Show games in the Multiplayer window, to browse every game it has released.",
                "Friends share your market. A friend's hit scoring 9 or more lifts the platforms it shipped on in your game too, like an AI studio's hit, as long as their studio is within a year of yours. Their games can be named in Classic compilations, and studios in the same year are ranked at the G3 next to yours.",
                "Market trends are the same for every studio in the room: at the same date, the same genre, audience or kind of game is in fashion everywhere.",
                "When a studio signs the film star Dex Calloway, the others with a large or AAA game in development can outbid it. Each studio can raise twice, a raise grows with the bidder's cash, and a studio that is outbid gets its money back. Once the game with the star is released, he stays there.",
                "A friend's own console joins your platform list once it is on sale in their game, greyed out until you have a licence. Press Request licence on it: your friend accepts at the standard price, asks for twice as much, or declines, and a request nobody answers lapses after 12 weeks. The fee goes to your friend, and the console's market grows with every unit they sell. While your games on it sell in the top 100, they lift your friend's console sales like their own games do. If your friend leaves the room, their console goes off the market in your game.",
                "Publishing deals: press Offer publishing deal on a studio's row in the Multiplayer window and pick the game size, genre, minimum score and, if you like, your own console. You pay the advance at once and get it back if you withdraw the offer, they cancel the game, or they leave the room before releasing it. The offer comes first under Find Publishing Deal in their game. They get the advance and royalties as with any publisher; you get 25% of the game's sales, and the penalty if it scores below the minimum.",
                "Corporate Espionage works on studios in the room too: a studio's row in the Multiplayer window shows which of its topics an informant would bring back. It succeeds 70% of the time. A caught informant costs as much as against an AI rival, the damages go to that studio, and it gets a notice. A theft that works goes unnoticed.",
                "Head-to-head: when your game and a friend's game in the same genre come out within four weeks of each other, they compete for the same players. The lower review score loses 5-15% of that game's sales and fans (more when the winner has more fans), as long as the winner scores 7 or more. If several studios beat your game, only the largest loss counts. You get a notice either way.",
                "Place a Bet, on a studio's row in the Multiplayer window and under its games in the Industry Overview, challenges that studio. You both stake the same amount on the next new game each of you releases, and the better review score, or the better seller, takes the pot. Ports, remakes and expansion packs do not count, and a studio with no new game out within two years loses the bet. If either of you leaves the room, both get their stake back.",
                "When your game beats a friend's, a reporter may ask you for a quote. Your friend gets to read it, and can answer back, take it well or offer you a bet.",
                "If a friend's game closes or loses its connection, you get a notice. Their studio stays in your lists as Offline, New Year does not wait for them, and they rejoin by loading their save. Leave takes a studio out of the room for good.",
                "In a New Year sync room, every New Year brings a short review of the year: each studio's fans, games and best release, plus three awards: Studio of the year (most fans gained), Game of the year (best reviews) and Biggest hit (highest sales).",
                "Winning one of these awards lets you pick a prize: one a year, none for an award your studio also won the year before, and none when no other studio has reported the year.",
                "When a studio reaches the end of the game, its final score goes to the room and everyone gets the standings so far.",
                "The room has a chat. It keeps its last 30 messages, so friends who join later can read what was said.",
                "Your Steam name is shown next to your studio name unless you untick it. Nothing else about your Steam account is shared.",
                "The room is saved with your game: loading the save reconnects by itself. Leave takes your studio out of the room." ],
              tip: "A new room is listed under Join a room for other players unless you untick List this room for other players. With a password, only players who know it get in." }
        ]},
        { id: "economy-sales", name: "Economy & Sales", topics: [
            { id: "mmo-economy", title: "MMO Economy",
              intro: "MMO maintenance costs are rebalanced so a successful MMO stays profitable longer than in vanilla.",
              bullets: [
                "Maintenance is driven mainly by your current sales, not by a total that just keeps climbing.",
                "Profitability still declines as sales fall, so success and timing determine how long an MMO remains worthwhile.",
                "Expansion packs develop faster: an AAA pack uses Large duration, and a Large pack uses Medium duration." ],
              tip: "Expansion packs are the way to extend an MMO's profitable life. Start one before the maintenance creep catches up." },
            { id: "pirate-mode", title: "Pirate Mode Light",
              intro: "Pirate Mode Light is an option in the pirate mode dropdown on the new game screen, selected by default. It uses lower, more realistic piracy rates than vanilla pirate mode.",
              bullets: [
                "Piracy rates scale with your DRM strength, from 1 to 2 percent with excellent DRM up to 10 to 13 percent with no DRM.",
                "All DRM research, engine, point and development costs are reduced to 30 percent of their vanilla values." ] }
        ]},
        { id: "platforms", name: "Platforms", topics: [
            { id: "market-share-niche", title: "Market Share & Niche Strategy",
              intro: "Market share is a platform's portion of the total active market, not a cap on its potential buyers. Platforms below 6 percent share also qualify for the mod's niche incentives.",
              bullets: [
                "Every platform still has its own absolute unit count, so a small share can represent millions of potential buyers in a large market.",
                "Non-expansion niche releases multiply sales revenue and the game's fan-change result, with the effect growing as market share falls. A poor release can therefore amplify a fan loss.",
                "A non-expansion release with an effective final score of 7.5 or higher earns the larger Hidden Gem boost and a Cult classic notification.",
                "Less crowded platform libraries can improve the score, while niche platforms also receive a stronger Platform Seller multiplier.",
                "An exclusive that reviews well on a platform under 6 percent share makes the platform itself grow, as people buy the hardware for the game. A review average of 9 adds about 7.5 percent of the biggest platform's market and every half point doubles it, with a little luck either way. Platforms between 3 and 6 percent grow less.",
                "The growth builds over about half a year and stays until the platform retires. The game keeps selling to the new owners, so the weekly sales of a big hit can rise for months before they fall. Such an exclusive does not also get the Platform Seller boost." ],
              tip: "Use the Charts menu to compare manufacturer and individual platform share before committing a game." },
            { id: "platform-reference", title: "Complete Platform Reference",
              intro: "A complete external reference lists every platform included in the mod, with both its in-game timeline and real-world history.",
              bullets: [
                "See when each platform launches and retires in-game.",
                "Compare its real-world release date and reported or estimated lifetime sales.",
                "Find the company behind it, additional notes, and any hardware or image upgrades it receives over time." ],
              link: { label: "Open the complete platform spreadsheet", url: "https://docs.google.com/spreadsheets/d/1Wyf8ED4GPhAtqAh71GcDoF1WPDL8TRXTW9oWB-8Y4L4/edit?usp=sharing" } },
            { id: "touch-vr-research", title: "Touch & VR Research",
              intro: "Touchscreen and VR platforms need dedicated research before you can develop for them. Each research appears in the research panel shortly after the first platform of its kind reaches the market.",
              bullets: [
                "Touchscreen Development unlocks iPhone, iPad, iPod touch, Android and Microsoft Surface.",
                "VR Development unlocks the Oculus Rift, HTC Vive, both PlayStation VR headsets, Oculus Go and the Quest headsets.",
                "Locked platforms show up greyed out in the platform picker until the research is done.",
                "Publisher contracts bypass the requirement: the publisher supplies the devkits, so a contract can be your first step into a new era." ] },
            { id: "own-console", title: "Your Own Console",
              intro: "From the last office the hardware lab can build your own console. Besides its graphics and build quality, you decide what it is for and what it can do.",
              bullets: [
                "Lead genres: pick up to two genres the console is built for. They fit it best and the others a little less. Pick none for an all-round console that suits every genre about the same.",
                "Content policy: Family-friendly makes it a console for children and parents, Open to mature games one for older players, and All ages sits between them. A motion sensor or a touchscreen also draws people who never played before.",
                "Partway through the build the team asks which controller to make: twin sticks for action games, a pointer and keyboard for strategy and simulation, or a simple pad for casual games and children.",
                "Hardware: a network adapter or, from 2002, an online service, a sound chip, a disc drive, a motion sensor, a touchscreen, a 3D screen and a VR headset. Each makes the console a little better and lets games made for it use what it offers.",
                "After launch the console's audience follows its games: every year it shifts a little towards the audience of the games released on it, yours and the AI studios'." ],
              tip: "Build the console for the games you plan to make on it: its genres and audience count in every review of a game made for it." },
            { id: "platform-seller", title: "Platform Seller",
              intro: "Releasing a non-expansion hit game with an effective final score of 9.0 or higher boosts the market share of every platform it shipped on. The effective score uses the higher of the review average and the final game score after release modifiers such as Less Competition.",
              bullets: [
                "The boost ramps in over the game's natural sales window.",
                "It persists for the platform's lifetime and stacks up to 20 percent per platform.",
                "Niche platforms get a larger multiplier so the effect is actually visible.",
                "A star badge in the market share charts marks boosted platforms." ] },
            { id: "platform-lifecycles", title: "Platform Lifecycles & Game Size Limits",
              intro: "Not every platform keeps the same capabilities for its entire life, and smaller hardware may restrict the size of games you can develop for it.",
              bullets: [
                "Selected handhelds, toys and compact systems are limited to Medium games; unsupported Large and AAA projects are blocked in the platform picker.",
                "A later hardware revision can lift an earlier size restriction when the platform becomes capable enough; current examples are iPhone, iPad, Microsoft Surface and Android.",
                "A genuine hardware upgrade can also improve the platform's in-game capabilities, while a cosmetic redesign only changes its image.",
                "The Complete Platform Reference records when hardware and image upgrades occur." ],
              tip: "A long-lived platform may become a better development target after a major model revision." },
            { id: "platform-partners", title: "Platform Partners",
              intro: "Thirteen platform makers keep track of your studio: Nintendo, Sony, Microsoft, Sega, Atari, NEC, Commodore, Apple, SNK, Bandai, VTech, Valve and Meta. Every game on their platforms brings you closer, and the relationship steps through five levels. Open Platform Partners in the star menu to see where you stand.",
              bullets: [
                "Points per game: small 2, medium 3, large 4, AAA 5, half again for an average score of 8 or more, plus extra for a game only on their platforms, a launch title and a hit of 9 or more. A port counts half. Small makers value your games more than the giants do.",
                "Levels: Registered Developer (10 points) gives 5 percent off their licences and 10 percent off their devkits; Approved Partner (30) 15 and 20 percent; Preferred Partner (60) 30 and 30 percent and 10 percent fewer bugs; Strategic Partner (100) 50 and 40 percent, 15 percent fewer bugs and co-marketing hype on every game for them.",
                "You can be a Strategic Partner of two makers at a time. A third waits at Preferred Partner until one of the two has no platform on the market.",
                "Makers get in touch: advance word of a new platform, a showcase invitation, a request for a genre, a free licence, a paid exclusive or a plea for help when they are in trouble. Promises have deadlines, which grow by a year and a half when your latest game was large or AAA.",
                "A relationship cools by 5 points a year without a game on their platforms (after two and a half years when your latest game was large or AAA).",
                "A port, remake or sequel of one of their exclusives on another maker's platform, within two years, brings an angry letter. A paid exclusive pays part of your next new game's cost when it comes out; breaking it costs much of their trust. A promise or deal that can no longer be kept, because the platform or the maker has left the market, simply ends.",
                "In a multiplayer room a maker may lean towards a studio that has more points with it, and only one studio in the room can be its Strategic Partner." ],
              tip: "Licences late in the game cost a little more than before (up to 15 percent more at year 30). A partner's discount more than covers it." }
        ]},
        { id: "research-development", name: "Research & Development", topics: [
            { id: "engines-design", title: "Engines and Design",
              intro: "Engines are built from technology, games from design. An engine holds one step in each of its tracks: 2D and 3D graphics, audio, AI, physics, world, networking and tools. Design options, such as Open world, Branching story or Online multiplayer, are picked for each game in the development stages.",
              bullets: [
                "Create a new Engine shows one row per track: pick a step in each. Below the rows the builder shows what the engine makes possible and what it costs per game. The option New version of picks the steps of an engine you already have and costs the same as a new engine. The new version starts two maturity levels below the old engine (see below), so it only helps once the old engine is Mature or Veteran.",
                "Every game made with an engine pays for the technology it uses: the audio, AI, physics and world steps, more for larger games, and networking once the game takes an online option. A heavy engine makes a small game expensive, so a light engine for small games can pay off.",
                "An engine matures with every game released with it: New, Tested, Proven, Mature and Veteran. A new engine adds bugs during development, a veteran one removes some. Without an engine a game uses the basic kit, which counts as Proven.",
                "Design options unlock with your team's experience in their area, and a notice tells you when. Some also need a step in the engine, the right graphics or a platform that can run them, such as a network, motion controls or a touchscreen. A locked option says what it is missing.",
                "The next graphics step can be researched once the one before it reaches level 3 (level 4 for the steps made in the R&D lab). A step gains experience from every game that uses it, more from larger games and a higher Graphic slider. The next step also opens when your team has enough experience in Graphic, so a step you have researched but rarely use does not block the rest.",
                "Each area holds only so many design options. The meter under the area's heading shows how full it is; options over the limit count at half value and add bugs.",
                "The sliders in each stage show every area's share of the stage, and the three always add up to 100%, so raising one lowers the others. The review rewards an important area (+++ or ++) with 40% or more, and counts against one with 20% or less and against an unimportant area (-- or ---) with 40% or more. A neutral area (±) never counts, so it can stay at zero.",
                "Once you know how much an area matters, a word under its slider shows how the review sees it, and a line under the sliders lists the areas with good focus so far. Two areas with good focus in the whole game are enough.",
                "Game reports teach which design options a type of game expects (+++), which fit it especially well (++) and which are out of place (---). The effect on the score counts even before you know it.",
                "Online multiplayer on a platform without a network asks what to do: build your own modem, use an official accessory where one existed, or let players there play locally.",
                "Engine licences in the star menu lists the engines other studios license out. A licensed engine is ready and mature but cannot be rebuilt, and each game with it pays a fee and a share of what it earns. With the SDK add-on in Tools, AI studios may ask to license your engine, and in a multiplayer room other studios can request it." ],
              tip: "Match the engine to the game: a modern engine for big games, a light and mature one for small ones." },
            { id: "research-points-xp", title: "Research Points & XP",
              intro: "How much you learn from a game depends on how new the work is. Familiar work teaches less.",
              bullets: [
                "Each platform you have never shipped on grants 1.0 additional research point per development week. Each familiar platform instead deducts 0.5 research points per week, never taking your total below zero.",
                "At release, each new target platform adds 0.05 to the XP multiplier. If every target platform is familiar, the multiplier is reduced by 0.20 instead.",
                "Sequels deduct a further 0.2 research points per development week, since you are reusing familiar work.",
                "For a non-sequel, repeating the previous game's exact genre, second genre and topic deducts 0.5 research points per week and reduces the release XP multiplier by 10 percent." ] },
            { id: "custom-research", title: "Custom Research Projects",
              intro: "The mod adds several research projects beyond the vanilla ones. Some appear in the normal research panel, others are big projects in the R&D lab.",
              bullets: [
                "Corporate Rebranding: unlocks renaming your company and restyling the building sign (font and color) from the star menu. Becomes available 8 weeks after you move into your first office.",
                "Research Methodology: plus 1.0 research point per week during development. A 12-week wait begins once you have office level 2 or higher, 20 games shipped, and 4 team members including the founder. Costs 25 research points and 40,000 cr.",
                "Automated QA Pipeline (R&D lab): removes 2 bugs from the current game every week. Costs 800 points and no cash.",
                "Esports Partnership (R&D lab): 1,500 to 3,000 new fans every half year while a game is on the market. Costs 800 points and requires the Internet Opportunities R&D project.",
                "Advanced Research Pipeline (R&D lab): plus 2.0 research points per week during development. Costs 1000 points.",
                "Late graphics: High-colour sprites and HD sprites are researched as usual, while Dynamic 2D lighting and Neural rendering, the last 3D step (from 2027), are R&D lab projects.",
                "Parallel Porting (R&D lab): unlocks independent Development, Polish and Launch Hype budgets in the Port Workshop. See Game Porting for the full effect." ] },
            { id: "engine-build-quality", title: "Engine Build Quality",
              intro: "Who builds your engine, and in what shape, now matters. While a custom engine is under construction the game grades every batch of work: how the builder's level compares to the tech level of the graphics part being assembled, how rested they are, and any On Fire bonus. The averages become the engine's build quality.",
              bullets: [
                "The engine picker shows a label per engine: Excellent, Solid, Rough or Sloppy build. Engines built before this feature have no label and behave as before.",
                "The build quality scales the base quality the engine's technology gives each area: up to 5 percent more for an excellent build, up to 10 percent less for a sloppy one.",
                "A bigger team builds slightly better engines: seven people beat a lone developer in the garage.",
                "Only the graphics steps are graded, since they are the only ones with a tech level.",
                "Juniors assembling advanced graphics is the main risk: a level 2 team building Shaders & HD or later 3D graphics will drag the quality down." ],
              tip: "Build engines with a rested, experienced team. Sending everyone on vacation right before a big engine project pays off." },
            { id: "tech-match", title: "Tech Match",
              intro: "The graphics chosen for a game are compared with the strongest non-PC target platform when reviews are calculated.",
              bullets: [
                "Graphics of the platform's own era add 0.2 to the final score.",
                "Older or newer graphics cost nothing: pixel art on modern hardware is a choice, not a mistake.",
                "PC-only games and expansion packs are exempt. Ports use their own tech-gap calculation. Multi-platform games use the highest hardware level among their non-PC targets." ],
              tip: "Graphics that match the hardware earn a small bonus; anything else is a free choice." }
        ]},
        { id: "games-rivals-events", name: "Games, Rivals & Events", topics: [
            { id: "review-scores", title: "Review Scores",
              intro: "Review scores follow rules, not luck. The four reviewers rarely differ by more than a point from each other, and almost all of the score comes from the rules below.",
              bullets: [
                "Expectations: critics compare each game with your best game so far. After a hit the bar rises over the following months, and the next game needs more design and technology points than the hit had. A game that would have been a hit earlier can score 6 or 7 later.",
                "Design and technology: every genre wants its own balance between the two. Action, Simulation and Strategy lean towards technology, Adventure, RPG and Casual towards design.",
                "Focus: spend most of each development stage on the areas the genre values. Leaving out an important area, or pouring time into one the genre does not need, costs score. The game report tells you which areas matter.",
                "Topic and genre must suit each other, and the topic must suit the target audience. A poor match makes high scores much harder.",
                "Platforms suit some genres and audiences better than others. Releasing on strong and weak hardware together lowers the score, since the weakest platform sets the level.",
                "Bugs lower the score. Let the bug fixing finish before you release.",
                "Repeats cost score: the same genre and topic as your last game, a sequel soon after the original, or a sequel on the original's engine.",
                "Large and AAA games need the newest graphics technology to reach 10, and AAA games also need specialists. Tech Match compares the graphics with the platforms' hardware.",
                "Design options: lacking one that the type of game expects, or picking one that is out of place, costs score, and one that fits especially well adds a little. Game reports teach them; see Engines and Design.",
                "A score of 9 or more needs something that stands out, such as a great balance or a strong focus, and team members who are new to the studio can hold a game back. In the first four years critics hold back their highest scores for new studios.",
                "Reviewers sometimes name the biggest reason for a score, and a game report can add a lesson or two." ],
              tip: "When a well-made game scores lower than your last hit, the raised bar is usually the reason. Make the next game bigger, or strengthen the team and the engine first." },
            { id: "remakes", title: "Remakes & Remasters",
              intro: "Once you research Remakes & Remasters, you can rebuild an eligible game released 80 or more weeks ago. Ports, existing remakes, and originals that have already received a remake are excluded. A remake is a full development like a normal game.",
              bullets: [
                "Modernization: the bigger the tech gap between the original game and the platform you remake it on, the higher the score.",
                "Nostalgia: an old, highly rated original brings its fans back, so a good remake wins many more fans.",
                "Sales: a remake sells about 20% less than the same game would as a new release, since many players already own the original.",
                "Platform support: selected retro-focused and remake-friendly platforms grant an additional flat score bonus.",
                "Changing both the genre and the topic of a remake is treated as a cash grab and costs score.",
                "Quality counts: the modernization and platform bonuses grow with the remake's own score, from nothing at 6 to the full bonus at 8. A remake that scores below 6 loses further points, and nostalgia only brings fans back for a remake they like.",
                "Timing counts: remaking a game that is less than five years old is seen as a cash grab and costs up to 2.5 points, the most for the youngest originals." ],
              tip: "The ideal remake is an old game that scored well but ran on weak hardware, rebuilt for a modern platform." },
            { id: "ai-rivals", title: "AI Rivals",
              intro: "Six AI rival studios compete against you, developing their own games, gaining fans, and earning revenue over time.",
              bullets: [
                "Each studio grows dynamically and can hit fan milestones that trigger industry news.",
                "Every rival game shows its topic in the game history, so you can pick up topic ideas from what they release. The history keeps every title a studio has ever shipped, and closed or acquired studios stay listed under Former Studios in the Rival Studios window.",
                "Rivals can go bankrupt if they overextend.",
                "Each game draws six of seven studios, so the field changes from game to game. When a studio leaves the industry, whether it goes bankrupt, closes down or is bought by you, the studio left out may open its doors at a later New Year (a 30 percent chance each year) and starts small.",
                "Head-to-head launches: when your game and a rival's game of the same genre ship within four weeks of each other, the lower-scoring side loses 5 to 15 percent of that release's sales and fans. Only a real hit (score 7 or better) pulls an audience.",
                "Rival hits shape the market. A rival game scoring 9 or better adds a small platform-seller boost to its platform, up to 5 percent per platform in total, on top of your own hits' boosts.",
                "Rivals also license your own consoles. The first rival title on one pays the licence fee straight into your cash, and their hits boost your console as well.",
                "Rivals build franchises: a well-received title can get sequels II to IV with a small score and fan bonus, while a fifth entry suffers franchise fatigue.",
                "Lead a genre for five straight years and a rival may pivot into it, dropping its weakest genre. This happens rarely and at most once per rival.",
                "Corporate Espionage can steal an undiscovered topic from a rival, while Industrial R&D Theft can copy one technology currently available for you to research.",
                "Corporate Espionage shows its target in advance: a topic the rival has made games about and you do not know yet, or else another topic you are missing. The target stays the same for half a year.",
                "Smear Campaign lowers a rival's next review score by 1.0. Three campaigns in ten are traced back to you, costing a fine and fans; every fifth exposed campaign becomes an industry scandal with a 10 percent fan loss and settlements.",
                "Acquire Studio buys a rival outright. Every studio has a price once it is two years old, but the owners want more than they already hold: a studio at the top of its game costs three times its own cash on hand, one that has lost its audience only slightly more than its cash. Buying all six in a single run is possible, though it takes an enormous fortune late in the game. You gain 20 to 40 percent of their fans (fewer from a healthy studio, whose fans stay loyal to the old brand), their genre history, one topic and five years of fading back-catalog income. Their whole catalog then opens for your sequels and remakes: the titles appear in the Select Game picker with the studio's badge, and taking one up also teaches you its topic.",
                "The Rival Fans chart in the Charts menu plots every studio's fans year by year against yours.",
                "Every two years the industry holds the Golden Cartridge Awards for the two years just past and names a Best Game, a Biggest Hit and a Top Studio among you and the AI studios. The notice always lists who won each award. Winning lets you pick one of three prizes: better equipment or training for your team, money, fans, a new topic, or now and then a finished research. There is only one prize per ceremony, and an award you also won at the ceremony before brings no new prize. The awards are given in singleplayer.",
                "When your studio has twice the fans of the largest AI studio, the studios fight back: they spend more on talent, one may try to hire one of your best people, and one may bid for a platform maker you are a Preferred or Strategic Partner of. From year 25 their good games also win a share of the fans they already have, so the largest studios keep growing late in the game.",
                "This extra growth fades as a studio gets close to your fans, so on its own it never carries a studio past you. In a New Year sync room, where every game has the same AI studios, it stays in full.",
                "Every operation displays its current price and success chance. Failure brings legal costs, lost fans and a longer cooldown; the espionage operations also have a limited number of successes per rival.",
                "Ambient rival studio news can be turned off in the mod's settings. Direct feedback from actions you initiate, such as espionage or event decisions, still appears." ] },
            { id: "dynamic-events", title: "Dynamic Events",
              intro: "The mod adds around 50 custom events, including branching industry crises and smaller events tied to your current projects.",
              bullets: [
                "Choices matter. Taking a lucrative but risky deal right before a major crash can lead to heavy financial and reputation penalties.",
                "Active games receive a modest sales boost during the annual Holiday Shopping Season event.",
                "Using the exact title of a protected real game can trigger a trademark dispute during development.",
                "Extremely high hype followed by a poor non-port release can cause a public backlash. Ports are exempt.",
                "If a target platform retires during standard game development, the current game loses some hype but can still be completed. Active ports do not use this event.",
                "After an interview, the press sometimes calls back with a tough question. A bold answer is a promise they will check: keeping it wins fans, breaking it costs fans and sometimes sales.",
                "Late in the game another studio releases a huge sequel, announced a year ahead and sometimes delayed. For ten weeks after it comes out, players have less time for other games: yours sell less, action games for adults the most. A game nearly done around then can hold its launch, launch on schedule or pay for a campaign." ],
              tip: "The guide explains the rules that affect planning without revealing every branch or outcome." },
            { id: "great-unlock", title: "The Great Unlock",
              intro: "Late in the game, around the real year 2026, copy protection and consoles are cracked open, and AI tools let fans rebuild old games for any machine. The story runs over several years and changes how ports, remakes and copy protection work.",
              bullets: [
                "Fan rebuilds: from the autumn of 2026, fans rebuild one of your older console games about once a year, and twice as often later. A game at least five years old that scored 8 or more, or one of your best sellers, can be rebuilt.",
                "The first rebuild asks how your studio answers, and the answer holds for later rebuilds: fighting them costs legal fees and fans each time, letting them be makes ports and remakes of rebuilt games sell 25% less, and making them official makes their ports cost half, finish sooner and sell 10% less.",
                "Once the platform makers pick sides, developing for Sony and Nintendo platforms costs 20% more, while ports to PC and to Microsoft, Valve and Apple platforms cost 30% less and finish sooner.",
                "With pirate mode on, older copy protection stops working, first on PC and then everywhere. Copy Protection V7 can be researched once Copy Protection V6 has reached level 3, and it counts as excellent until the pirates catch up. After that, no copy protection is better than acceptable.",
                "Until the pirates catch up, games released only on Sony and Nintendo platforms count as protected again with Copy Protection V6 once the makers have picked sides." ],
              tip: "Port and remake your best console games before the fans rebuild them, or make the rebuilds official and port them cheaply." },
            { id: "staff-management", title: "Staff Management",
              intro: "The mod expands staff management with vacation planning, burnout consequences, small hands-on skill gains and a way to interrupt thinking pauses.",
              bullets: [
                "The vacation manager sends idle employees immediately and queues busy employees until their current task finishes. The founder is excluded.",
                "Desk timers show when each employee next needs a vacation. Severely overdue staff may complain, take an extended break and cost the studio fans.",
                "Finishing regular games and contracts can grant employees small permanent Design, Technology, Speed or Research gains. Ports are excluded; assigned port staff generate company Research Points during their tasks instead.",
                "A staff member scratching their head is temporarily pausing progress. Hover over them until the fist cursor appears to nudge them back to work.",
                "Nudging works on every team member, including the founder, but never interrupts someone who is already working normally." ],
              tip: "Rested teams build better engines, while regular completed projects gradually improve the people who work on them." },
            {
                id: "port",
                title: "Game Porting",
                intro: "Port an existing released game to a new platform. The port releases as a separate entry in your game history, sells through normal channels, and counts toward your stats. Each port is a small project that uses 3 staff and a one-time budget.",
                bullets: [
                    "The Game Porting research appears once you have 5 released games, have reached year 3, month 4, and have had 3 team members including the founder for 12 weeks, since each port needs three people. Research it (80 RP, $200K) to unlock porting.",
                    "Open it from the Port Game... button in the office context menu (click the background).",
                    "Pick a source game from Game History: any eligible game released at least 4 weeks ago, apart from expansion packs, existing ports, and MMOs. At least one valid target platform must also be available.",
                    "In the workshop, choose a target platform, set the Development / Polish / Launch Hype budget sliders, and drag idle staff onto the 3 task slots.",
                    "Better stat-fit on a task makes it finish faster. Polish can add up to 10 weeks; each allocated week automatically removes 3 bugs and adds 10 polish points.",
                    "Final score starts from the original score and then applies the tech gap, staff fit, polish, platform fit, Less Competition, and a small random variation. A hard genre-and-audience fit ceiling prevents an unsuitable target from being rescued purely by execution bonuses. A port never reviews better than the original, apart from the Less Competition bonus on a niche platform. Porting to older hardware is penalised harder than porting to newer.",
                    "A port that cuts corners pays for it: below the default polish allocation, or with staff whose fit is Poor, the score falls much faster than good work raises it. A port with no polish at all loses up to 2 points.",
                    "A port gives your team a quarter of the experience the original game earned in its areas and graphics, so porting also brings new design options closer.",
                    "The Parallel Porting research lets the three budget sliders run independently instead of trading off against each other. Total cost then scales with their combined allocation, up to three times the baseline when all three are maximised."
                ],
                tip: "Good staff fit, full polish and a platform that suits the game's genre and audience keep a port close to the original's score. An empty niche platform can lift it a little above."
            }
        ]}
    ];

    // ── HELPERS ──────────────────────────────────────────────────
    function _findTopic(topicId) {
        if (topicId === GUIDE_WELCOME.id) return GUIDE_WELCOME;
        for (var c = 0; c < GUIDE_CATEGORIES.length; c++) {
            var topics = GUIDE_CATEGORIES[c].topics;
            for (var t = 0; t < topics.length; t++) {
                if (topics[t].id === topicId) return topics[t];
            }
        }
        return null;
    }

    // Every text is a translation key: the English above is looked up when
    // the guide is drawn (translations.js), and unknown text stays English.
    // A text is a string, or { text, fill } where the list in fill takes the place of {0}.
    function L(s) {
        if (s && s.fill) return String(s.text).localize().replace("{0}", function() { return s.fill.join(", "); });
        return s ? String(s).localize() : s;
    }

    // Renders one topic into the content pane. Clears the pane first.
    function _renderContent(pane, topic) {
        pane.innerHTML = "";
        if (!topic) return;

        var h = document.createElement("div");
        h.className = "acGuideTopicTitle";
        h.textContent = L(topic.title);
        pane.appendChild(h);

        var intro = document.createElement("div");
        intro.className = "acGuideIntro";
        intro.textContent = L(topic.intro);
        pane.appendChild(intro);

        if (topic.bullets && topic.bullets.length) {
            var ul = document.createElement("ul");
            ul.className = "acGuideBullets";
            for (var i = 0; i < topic.bullets.length; i++) {
                var li = document.createElement("li");
                li.textContent = L(topic.bullets[i]);
                ul.appendChild(li);
            }
            pane.appendChild(ul);
        }

        if (topic.tip) {
            var tip = document.createElement("div");
            tip.className = "acGuideTip";
            var tlabel = document.createElement("span");
            tlabel.className = "acGuideTipLabel";
            tlabel.textContent = L("Tip:") + " ";
            tip.appendChild(tlabel);
            tip.appendChild(document.createTextNode(L(topic.tip)));
            pane.appendChild(tip);
        }

        if (topic.link && topic.link.url) {
            var linkEl = document.createElement("div");
            linkEl.className = "acGuideLink";
            linkEl.textContent = L(topic.link.label) || topic.link.url;
            // Opens in the system browser via NW.js. If the shell API is not
            // available the click is a no-op, but the URL stays readable as text.
            (function (url) {
                linkEl.onclick = function () {
                    try { require("nw.gui").Shell.openExternal(url); } catch (e) {}
                };
            })(topic.link.url);
            pane.appendChild(linkEl);
        }

        // {0} is the Discord link; the sentence around it is split there.
        var footer = document.createElement("div");
        footer.className = "acGuideFooter";
        var foot = L("Found a bug or have a suggestion? Report it on the mod's Steam Workshop page, or join the {0} for discussion.");
        var at = foot.indexOf("{0}");
        if (at < 0) { foot = "Found a bug or have a suggestion? Report it on the mod's Steam Workshop page, or join the {0} for discussion."; at = foot.indexOf("{0}"); }
        footer.appendChild(document.createTextNode(foot.slice(0, at)));
        var supportLink = document.createElement("span");
        supportLink.className = "acGuideFooterLink";
        supportLink.textContent = "Greenheart Games Discord";
        supportLink.onclick = function () {
            try { require("nw.gui").Shell.openExternal("https://discord.gg/greenheartgames"); } catch (e) {}
        };
        footer.appendChild(supportLink);
        footer.appendChild(document.createTextNode(foot.slice(at + 3)));
        pane.appendChild(footer);

        pane.scrollTop = 0;
    }

    // ── PANEL ────────────────────────────────────────────────────
    function acShowHelpGuide(topicId) {
        try {
            // Already open: do nothing (guards a double menu click).
            if (document.getElementById("acGuideWindow")) return;
            if (window.ACM && ACM.closeVanillaContextMenu) ACM.closeVanillaContextMenu();

            acPlayBtnSound();
            try { GameManager.pause(true); } catch (e) {}

            // Mark this GUIDE_VERSION as seen and clear the sidebar "new" dot.
            try {
                var company = GameManager.company;
                if (company) {
                    if (!company.flags) company.flags = {};
                    company.flags.guideVersionSeen = GUIDE_VERSION;
                }
            } catch (e) {}
            var existingDot = document.getElementById("acStudioNewDot");
            if (existingDot) existingDot.style.display = "none";

            var backdrop = document.createElement("div");
            backdrop.id = "acGuideBackdrop";

            var win = document.createElement("div");
            win.id = "acGuideWindow"; if (window.ACM && ACM.applyUiScaleToWindow) ACM.applyUiScaleToWindow(win);

            var title = document.createElement("div");
            title.className = "acGuideTitle";
            var titleIcon = document.createElement("img");
            titleIcon.className = "acGuideTitleIcon";
            titleIcon.src = allconsoles2026_modPath + "/images/icons/disc.png";
            // If the icon cannot load, drop it so the title still reads cleanly.
            titleIcon.onerror = function () { titleIcon.style.display = "none"; };
            title.appendChild(titleIcon);
            title.appendChild(document.createTextNode("All the Consoles Definitive Edition | " + L("Guide")));
            win.appendChild(title);

            var bodyWrap = document.createElement("div");
            bodyWrap.className = "acGuideBody";

            // Left pane: search + nav list
            var navPane = document.createElement("div");
            navPane.className = "acGuideNav";

            var searchWrap = document.createElement("div");
            searchWrap.className = "acGuideSearchWrap";
            var search = document.createElement("input");
            search.className = "acGuideSearch";
            search.type = "text";
            search.setAttribute("placeholder", L("Search topics..."));
            searchWrap.appendChild(search);
            navPane.appendChild(searchWrap);

            var navList = document.createElement("div");
            navList.className = "acGuideNavList";
            navPane.appendChild(navList);

            var contentPane = document.createElement("div");
            contentPane.className = "acGuideContent";

            bodyWrap.appendChild(navPane);
            bodyWrap.appendChild(contentPane);
            win.appendChild(bodyWrap);

            var closeBtn = document.createElement("button");
            closeBtn.className = "acCloseBtn";
            closeBtn.textContent = L("Close");
            win.appendChild(closeBtn);
            if (window.ACM && ACM.addCloseX) ACM.addCloseX(win, function () { closeBtn.onclick(); });

            // Build the nav rows.
            var rowsByTopicId = {};

            function selectTopic(tid) {
                var topic = _findTopic(tid);
                _renderContent(contentPane, topic);
                for (var k in rowsByTopicId) {
                    if (rowsByTopicId.hasOwnProperty(k)) {
                        rowsByTopicId[k].className =
                            "acGuideTopicRow" + (k === tid ? " acGuideTopicRowActive" : "");
                    }
                }
            }

            for (var c = 0; c < GUIDE_CATEGORIES.length; c++) {
                var cat = GUIDE_CATEGORIES[c];
                var catHeader = document.createElement("div");
                catHeader.className = "acGuideCatHeader";
                catHeader.textContent = L(cat.name);
                catHeader.setAttribute("data-cat", cat.id);
                navList.appendChild(catHeader);

                for (var t = 0; t < cat.topics.length; t++) {
                    (function (topic, catId) {
                        var row = document.createElement("div");
                        row.className = "acGuideTopicRow";
                        row.textContent = L(topic.title);
                        // Longer translated titles end in an ellipsis in the list.
                        row.title = L(topic.title);
                        row.setAttribute("data-cat", catId);
                        // Search matches the whole topic, not just its title, so
                        // terms inside merged topics (e.g. "rebranding") are found;
                        // the shown language and the English both match.
                        var searchText = L(topic.title) + " " + topic.title;
                        if (topic.intro) searchText += " " + L(topic.intro) + " " + topic.intro;
                        if (topic.bullets) searchText += " " + topic.bullets.map(L).join(" ") + " " + topic.bullets.join(" ");
                        if (topic.tip) searchText += " " + L(topic.tip) + " " + topic.tip;
                        row.setAttribute("data-search", searchText.toLowerCase());
                        row.onclick = function () {
                            acPlayBtnSound();
                            selectTopic(topic.id);
                        };
                        rowsByTopicId[topic.id] = row;
                        navList.appendChild(row);
                    })(cat.topics[t], cat.id);
                }
            }

            var noMatchMsg = document.createElement("div");
            noMatchMsg.className = "acGuideNoMatch";
            noMatchMsg.textContent = L("No topics found.");
            noMatchMsg.style.display = "none";
            navList.appendChild(noMatchMsg);

            // Live search filter: matches topic titles, hides empty categories.
            search.oninput = function () {
                var q = search.value.toLowerCase().replace(/^\s+|\s+$/g, "");
                var anyVisible = false;
                var catHasMatch = {};

                var rowEls = navList.getElementsByClassName("acGuideTopicRow");
                for (var i = 0; i < rowEls.length; i++) {
                    var rEl = rowEls[i];
                    var match = !q || rEl.getAttribute("data-search").indexOf(q) !== -1;
                    rEl.style.display = match ? "" : "none";
                    if (match) {
                        anyVisible = true;
                        catHasMatch[rEl.getAttribute("data-cat")] = true;
                    }
                }

                var headEls = navList.getElementsByClassName("acGuideCatHeader");
                for (var j = 0; j < headEls.length; j++) {
                    var hEl = headEls[j];
                    hEl.style.display = catHasMatch[hEl.getAttribute("data-cat")] ? "" : "none";
                }

                noMatchMsg.style.display = anyVisible ? "none" : "";
            };

            document.body.appendChild(backdrop);
            document.body.appendChild(win);
            requestAnimationFrame(function () {
                requestAnimationFrame(function () { win.classList.add("acShow"); });
            });

            // Open on the requested topic, or the standalone welcome page.
            selectTopic(_findTopic(topicId) ? topicId : GUIDE_WELCOME.id);

            function doClose() {
                document.removeEventListener("keydown", onEsc);
                win.classList.remove("acShow");
                win.classList.add("acHide");
                setTimeout(function () {
                    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
                    if (win.parentNode) win.parentNode.removeChild(win);
                    try { GameManager.resume(true); } catch (e) {}
                }, 150);
            }

            function onEsc(e) {
                if (e.keyCode === 27) { e.stopPropagation(); doClose(); }
            }
            document.addEventListener("keydown", onEsc);
            backdrop.onclick = doClose;
            closeBtn.onclick = function () { acPlayBtnSound(); doClose(); };
        } catch (e) {
            // Panel construction threw partway. pause(true) ran near the
            // top, but resume(true) is only reachable through doClose(),
            // which a half-built panel never exposes. Resume here and drop
            // any partial DOM so the game cannot be left frozen.
            try { GameManager.resume(true); } catch (e2) {}
            var failedBackdrop = document.getElementById("acGuideBackdrop");
            if (failedBackdrop && failedBackdrop.parentNode) {
                failedBackdrop.parentNode.removeChild(failedBackdrop);
            }
            var failedWin = document.getElementById("acGuideWindow");
            if (failedWin && failedWin.parentNode) {
                failedWin.parentNode.removeChild(failedWin);
            }
        }
    }

    // ── VERSIONING ───────────────────────────────────────────────
    // True when the guide has content the player has not seen the panel on yet.
    // An undefined guideVersionSeen counts as 0, so every player updating into a
    // build with this feature sees the dot once.
    function acGuideHasNew(company) {
        try {
            if (!company || !company.flags) return GUIDE_VERSION > 0;
            return GUIDE_VERSION > (company.flags.guideVersionSeen || 0);
        } catch (e) { return false; }
    }

    // ── PUBLIC API ───────────────────────────────────────────────
    window.acShowHelpGuide = acShowHelpGuide;
    window.acGuideHasNew = acGuideHasNew;

})();
