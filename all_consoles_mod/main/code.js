// ******************************************************************************************
// FILE: code.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 8.0.0
// ******************************************************************************************
// PURPOSE:
//   Defines all CUSTOM consoles added by this mod using the GDT add-platform API.
//   Consoles are ordered roughly chronologically by their real-world release date.
//   Vanilla (original game) consoles are NOT here, see code_after.js for those overrides.
//
// IN-GAME DATE FORMAT: "Y/M/W" — game year / month (1-12) / week (1-4).
//   Y/M/W follows the mod's interpolated historical anchors; do not assume a simple
//   real-year or real-month mapping. _docs/gamedevtycoon date calculator.html is the
//   authoritative conversion.
//   Never-retire sentinel: "260/12/4"
//
// CONSOLE ENTRY FORMAT (call signature, formatted to avoid grep false positives):
//   GDT . addPlatform ({
//     id:               "GUID-style unique ID for this platform",
//     name:             "Display name (should match GDT_Input_Data.tsv if using the script)",
//     company:          "Publisher / manufacturer",
//     startAmount:      0.XXX,   // Market share at launch (3 decimal places)
//     unitsSold:        0.XXX,   // Max market share / total sales cap (3 decimal places)
//                                // See copy_paste_v2.tsv for the calculated values
//     licencePrize:     XXXXX,   // Cost player pays per game published on this platform
//     developmentCosts: XXXXX,   // Upfront investment to develop a game for this platform
//                                // Both costs calculated by: baseCost × techMult × tierMult
//                                // See _docs/ECONOMY_SYSTEM.md for the full formula
//     published:        "Y/M/W",
//     platformRetireDate: "Y/M/W", // Use "260/12/4" for platforms that never retire
//     genreWeightings:  [Action, Adventure, RPG, Simulation, Strategy, Casual],
//     audienceWeightings: [Young, Everyone, Mature],
//     techLevel:        1-7,     // 1=simple 8-bit, 7=modern 4K
//     iconUri:          allconsoles2026_modPath + "/images/platforms/yourimage.png",
//     events:           null
//   });
//
// BOSS TIER REFERENCE (affects licencePrize and developmentCosts):
//   S: >100M units   → 2.50x cost multiplier
//   A: 30M-100M      → 1.50x
//   B: 10M-30M       → 1.00x (baseline)
//   C: 3M-10M        → 0.50x
//   D: 500k-3M       → 0.25x
//   E: 100k-500k     → 0.10x
//   F: <100k         → 0.05x
//
// DOCS: See _docs/README.md for workspace overview.
// ******************************************************************************************

(function () {

	// Adding Amiga CD32
	GDT.addPlatform({
		id: "726c186a-6db7-40b4-bf3c-922ba76b03ce",
		name: "Amiga CD32",
		company: "Commodore",
		startAmount: 0.031,
		unitsSold: 0.048,
		licencePrize: 4E3,
		published: "6/12/2",
		platformRetireDate: "7/3/4",
		developmentCosts: 2500,
		genreWeightings: [0.9, 1, 0.8, 0.9, 0.9, 0.8],
		audienceWeightings: [0.8, 0.9, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/amiga_cd32.png",
		events: null
	});


	// Adding Atari XEGS
	GDT.addPlatform({
		id: "37dac48a-3821-4d28-a3c4-0e2752056322",
		name: "Atari XEGS",
		company: "Atari",
		startAmount: 0.024,
		unitsSold: 0.037,
		licencePrize: 2500,
		published: "3/5/2",
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "3/8/4", amount: 0.035 }, { date: "4/9/2", amount: 0.036 }],
		developmentCosts: 1500,
		genreWeightings: [1, 0.9, 0.9, 0.9, 0.9, 0.9],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_xegs.png",
		events: null
	});

	// Adding PC-FX
	GDT.addPlatform({
		id: "d3bffcb9-a01e-4f04-88f8-5685f0cfa955",
		name: "PC-FX",
		company: "NEC",
		startAmount: 0.027,
		unitsSold: 0.042,
		licencePrize: 4500,
		published: "7/7/4",
		platformRetireDate: "10/2/3",
		marketKeyPoints: [{ date: "8/7/2", amount: 0.039 }, { date: "9/5/1", amount: 0.041 }],
		developmentCosts: 2500,
		genreWeightings: [0.8, 1, 1, 0.9, 0.8, 0.8],
		audienceWeightings: [0.6, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/pc_fx.png",
		events: null
	});

	// Adding Vectrex
	GDT.addPlatform({
		id: "4966b6e5-3696-4b58-8de1-e007a176a5a6",
		name: "Vectrex",
		company: "GCE / Milton Bradley",
		startAmount: 0.06,
		unitsSold: 0.093,
		licencePrize: 1E4,
		published: "1/7/4",
		platformRetireDate: "2/3/4",
		developmentCosts: 4500,
		genreWeightings: [1, 0.7, 0.6, 0.6, 0.6, 0.9],
		audienceWeightings: [0.8, 1, 0.7],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/vectrex.png",
		events: null,
		marketKeyPoints: [{ date: "1/11/1", amount: 0.088 }, { date: "2/1/4", amount: 0.091 }],
	});

	// Adding LaserActive
	GDT.addPlatform({
		id: "0b84979b-a896-449b-8136-5ac823b1226b",
		name: "LaserActive",
		company: "Pioneer",
		startAmount: 0.007,
		unitsSold: 0.011,
		licencePrize: 4E3,
		published: "6/11/4",
		platformRetireDate: "9/6/1",
		marketKeyPoints: [{ date: "7/5/3", amount: 0.01 }, { date: "8/4/1", amount: 0.011 }],
		developmentCosts: 2500,
		genreWeightings: [0.9, 1, 0.9, 0.8, 0.7, 0.8],
		audienceWeightings: [0.8, 0.9, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/laseractive.png",
		events: null
	});

	// Adding Arcadia 2001
	GDT.addPlatform({
		id: "b3502e67-c7dd-4768-85a8-536d531d8a6b",
		name: "Arcadia 2001",
		company: "Emerson",
		startAmount: 0.008,
		unitsSold: 0.013,
		licencePrize: 2E3,
		published: "1/3/4",
		platformRetireDate: "2/2/4",
		developmentCosts: 1E3,
		genreWeightings: [1, 0.7, 0.6, 0.7, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/arcadia_2001.png",
		events: null,
		marketKeyPoints: [{ date: "1/7/3", amount: 0.012 }, { date: "1/11/2", amount: 0.012 }],
	});

	// Adding Gizmondo
	GDT.addPlatform({
		id: "42168c06-ec97-45cb-8641-e1faac5cce60",
		name: "Gizmondo",
		company: "Tiger Telematics",
		startAmount: 0.039,
		unitsSold: 0.06,
		licencePrize: 13000,
		published: "14/12/1",
		platformRetireDate: "16/10/2",
		developmentCosts: 6E3,
		genreWeightings: [1, 0.8, 0.7, 0.8, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/gizmondo.png",
		events: null
	});

	// Adding Pippin
	GDT.addPlatform({
		id: "842b27d7-85e7-4ff1-919f-7a07da707f80",
		name: "Pippin",
		company: "Apple / Bandai",
		startAmount: 0.007,
		unitsSold: 0.011,
		licencePrize: 5E3,
		published: "8/11/1",
		platformRetireDate: "9/8/4",
		marketKeyPoints: [{ date: "9/2/4", amount: 0.011 }, { date: "9/5/2", amount: 0.011 }],
		developmentCosts: 3E3,
		genreWeightings: [0.7, 0.9, 0.7, 0.8, 0.7, 1],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/pippin.png",
		events: null
	});

	// Adding Atari 2600
	GDT.addPlatform({
		id: "04e40841-063b-439f-8bbc-9b0f997331f2",
		name: "Atari 2600",
		company: "Atari",
		startAmount: 0.446,
		unitsSold: 0.473,
		licencePrize: 40000,
		published: "0/1/1",
		platformRetireDate: "4/7/1",
		developmentCosts: 2E4,
		genreWeightings: [1, 0.9, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_2600.png",
		events: null,
		marketKeyPoints: [{ date: "1/6/3", amount: 0.464 }],
	});

	// Adding Arcade Machine
	GDT.addPlatform({
		id: "f3a1c8e6-2b94-4d07-a5e1-9c7b6d2f8a40",
		name: "Arcade Machine",
		company: "Arcade Manufacturers",
		startAmount: 0.291, // 88.3% of maxUnits (arcades on the market since 1971, near their peak at the Jul 1980 start)
		unitsSold: 0.33,
		licencePrize: 35000,
		published: "0/1/1",
		platformRetireDate: "27/11/1",
		developmentCosts: 45000, // 3x baseline dev cost: an arcade title ships as a complete cabinet, not a cartridge
		genreWeightings: [1, 0.8, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/arcade_machine.png",
		events: null
	});

	// Adding Atari 5200
	GDT.addPlatform({
		id: "c0f169c0-bf5f-4149-bc72-3ed6b39a15b8",
		name: "Atari 5200",
		company: "Atari",
		startAmount: 0.099,
		unitsSold: 0.152,
		licencePrize: 2E4,
		published: "1/7/4",
		platformRetireDate: "2/4/4",
		developmentCosts: 9E3,
		genreWeightings: [1, 0.8, 0.6, 0.8, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_5200.png",
		events: null,
		marketKeyPoints: [{ date: "1/11/3", amount: 0.143 }, { date: "2/2/2", amount: 0.149 }],
	});

	// Adding Atari 7800
	GDT.addPlatform({
		id: "5fbf8204-1a88-4c8d-a4dd-6aa95c004dcb",
		name: "Atari 7800",
		company: "Atari",
		startAmount: 0.14,
		unitsSold: 0.216,
		licencePrize: 4E4,
		published: "2/12/3",
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "3/5/4", amount: 0.203 }, { date: "4/1/4", amount: 0.212 }],
		developmentCosts: 2E4,
		genreWeightings: [1, 0.9, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_7800.png",
		events: null
	});

	// Adding Lynx
	GDT.addPlatform({
		id: "5a72e526-edaa-4b66-a046-d00906d8c99f",
		name: "Lynx",
		company: "Atari",
		startAmount: 0.116,
		unitsSold: 0.179,
		licencePrize: 35000,
		published: "4/1/1",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "5/11/4", amount: 0.169 }, { date: "6/11/1", amount: 0.176 }],
		developmentCosts: 18000,
		genreWeightings: [1, 0.8, 0.6, 0.8, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/lynx.png",
		imageUriDates: [
			{ date: "5/11/1", uri: allconsoles2026_modPath + "/images/platforms/superb/lynx_ii.png" }
		],
		events: null
	});

	// Adding 68K Macintosh
	GDT.addPlatform({
		id: "a1b2c3d4-e5f6-7890-ab12-cd34ef567890",
		name: "68K Macintosh",
		company: "Apple",
		startAmount: 0.047,
		unitsSold: 0.072,
		licencePrize: 55000,
		published: "3/3/3",
		platformRetireDate: "6/12/4",
		marketKeyPoints: [{ date: "3/8/4", amount: 0.068 }, { date: "5/7/2", amount: 0.071 }],
		developmentCosts: 28000,
		genreWeightings: [0.8, 1, 0.7, 1, 0.9, 0.8],
		audienceWeightings: [0.7, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/68k_macintosh.png",
		events: [
			{
				id: "MacintoshIIPreAnnouncement",
				date: "3/2/4",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "Apple is preparing a new professional Macintosh that represents a meaningful break from the original Mac. Where the first Macintosh was a sealed, all-in-one consumer device, the new machine opens up the architecture entirely: it accepts expansion cards and, for the first time on any Mac, outputs in full color.\n\nDesigners, engineers, and desktop publishers are the intended audience, and industry reports suggest that the price tag will reflect this. For developers, color support opens up creative possibilities that simply have not existed on this platform before. Apple is expected to announce the machine shortly.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/68k_macintosh.png"
					});
				}
			}
		]
	});
	GDT.addPlatform({
		id: "5af9fda5-a110-4516-9968-a7825750a887",
		name: "Virtual Boy",
		company: "Nintendo",
		startAmount: 0.077,
		unitsSold: 0.119,
		licencePrize: 3E4,
		published: "8/2/4",
		platformRetireDate: "8/10/2",
		developmentCosts: 17000,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/virtual_boy.png",
		events: null
	});

	// Adding Game & Watch
	GDT.addPlatform({
		id: "987206ce-953f-4ac8-b67c-3788c5ede5a0",
		name: "Game & Watch",
		company: "Nintendo",
		startAmount: 0.311,
		unitsSold: 0.463,
		licencePrize: 40000,
		published: "0/1/1",
		platformRetireDate: "6/1/3",
		marketKeyPoints: [{ date: "1/7/3", amount: 0.437 }, { date: "2/8/3", amount: 0.455 }],
		developmentCosts: 4E4, // 2x baseline dev cost: each Game & Watch title is its own self-contained unit
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_watch.png",
		events: null
	});

	// Adding Microvision
	// Milton Bradley, November 1979 (on the market at the 0/1/1 start): the
	// first cartridge handheld, 16x16 LCD, the processor sits in each
	// cartridge. Discontinued 1981, twelve titles released.
	GDT.addPlatform({
		id: "5c2f9d1e-3b7a-4e86-9a4d-1f6e8c0b2d73",
		name: "Microvision",
		company: "Milton Bradley",
		startAmount: 0.068,
		unitsSold: 0.072,
		licencePrize: 500,
		published: "0/1/1",
		platformRetireDate: "0/12/4",
		marketKeyPoints: [{ date: "0/6/1", amount: 0.071 }],
		developmentCosts: 2500,
		genreWeightings: [0.9, 0.6, 0.6, 0.6, 0.7, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/microvision.png",
		events: null
	});

	// Adding Nintendo 3DS
	GDT.addPlatform({
		id: "c9a04f6f-9c0c-4e44-9eac-c7c91200999a",
		name: "3DS",
		company: "Nintendo",
		startAmount: 2.81,
		unitsSold: 4.322,
		licencePrize: 56E4,
		published: "20/1/1",
		platformRetireDate: "27/7/3",
		developmentCosts: 24E4,
		genreWeightings: [1, 1, 1, 0.8, 0.9, 1],
		audienceWeightings: [1, 1, 0.8],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/3ds.png",
		// New Nintendo 3DS LL/XL launched in Japan on October 11, 2014.
		imageUriDates: [
			{ date: "24/2/2", uri: allconsoles2026_modPath + "/images/platforms/superb/new_3ds_xl.png" }
		],
		events: null,
		marketKeyPoints: [{ date: "23/3/1", amount: 4.08 }, { date: "24/9/3", amount: 4.247 }],
	});

	// Adding Game Boy Advance
	GDT.addPlatform({
		id: "81eda46b-d3e7-47e3-a9e3-b733d5af1213",
		name: "Game Boy Advance",
		company: "Nintendo",
		startAmount: 1.365,
		unitsSold: 1.917,
		licencePrize: 20E4,
		published: "11/9/4",
		platformRetireDate: "13/2/4",
		developmentCosts: 11E4,
		genreWeightings: [1, 1, 1, 0.8, 0.9, 0.9],
		audienceWeightings: [1, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_boy_advance.png",
		events: null,
	});

	// Adding Game Boy Advance SP
	GDT.addPlatform({
		id: "6333f408-0727-4a26-928d-c5fe9c1b4e53",
		name: "Game Boy Advance SP",
		company: "Nintendo",
		startAmount: 1.917,
		unitsSold: 2.1,
		licencePrize: 195E3,
		published: "13/2/4",
		platformRetireDate: "19/8/3",
		developmentCosts: 105E3,
		genreWeightings: [1, 1, 1, 0.8, 0.9, 0.9],
		audienceWeightings: [1, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_boy_advance_sp.png",
		events: null,
		marketKeyPoints: [{ date: "13/4/4", amount: 1.982 }, { date: "16/11/1", amount: 2.063 }],
	});


	// Adding Atari Jaguar
	GDT.addPlatform({
		id: "92f49251-1e54-4b89-b593-16e9686ea96a",
		name: "Atari Jaguar",
		company: "Atari",
		startAmount: 0.041,
		unitsSold: 0.064,
		licencePrize: 14000,
		published: "7/1/2",
		platformRetireDate: "8/7/1",
		marketKeyPoints: [{ date: "7/4/3", amount: 0.06 }, { date: "7/9/2", amount: 0.062 }],
		developmentCosts: 8E3,
		genreWeightings: [1, 0.8, 0.6, 0.7, 0.6, 0.9],
		audienceWeightings: [0.8, 0.8, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_jaguar.png",
		events: null
	});

	// Adding Apple Silicon Mac
	GDT.addPlatform({
		id: "f6a7b8c9-d0e1-2345-a678-90b1cd234567",
		name: "Apple Silicon Mac",
		company: "Apple",
		startAmount: 1.7,
		unitsSold: 2.616,
		licencePrize: 1200000,
		published: "27/10/4",
		platformRetireDate: "260/12/4",
		marketKeyPoints: [{ date: "29/1/4", amount: 2.469 }, { date: "30/4/4", amount: 2.57 }, { date: "35/1/1", amount: 2.616 }],
		developmentCosts: 300000,
		genreWeightings: [0.9, 0.9, 1, 1, 0.9, 0.9],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/apple_silicon_mac.png",
		events: [
			{
				id: "AppleSiliconPreAnnouncement",
				date: "27/9/2",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "Apple has triggered its third major processor transition, announcing that the entire Mac lineup will move away from Intel chips and onto Apple's own silicon. The first hardware to arrive is built around the M1, a chip Apple designed in-house that is generating serious attention for its performance and power efficiency numbers.\n\nFor developers, this means another adaptation cycle. Apple is providing a Rosetta 2 translation layer that will run existing software automatically, but native builds will be required to take full advantage of the new architecture. If the early figures hold up, the gap between consumer and professional hardware may have just narrowed considerably. The first Apple Silicon Macs ship shortly.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/apple_silicon_mac.png"
					});
				}
			}
		]
	});

	// Adding Android
	GDT.addPlatform({
		id: "8e2a91d4-7c63-4f15-a3b8-9e6d2f8b4051",
		name: "Android",
		company: "Google",
		startAmount: 1.5,
		unitsSold: 6,
		licencePrize: 40E4,
		published: "19/2/1",
		platformRetireDate: "260/12/4",
		developmentCosts: 155E3,
		genreWeightings: [0.8, 0.7, 0.7, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.9],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/android.png",
		imageUriDates: [ { date: "24/12/2", uri: allconsoles2026_modPath + "/images/platforms/superb/google_pixel.png" }, { date: "29/6/1", uri: allconsoles2026_modPath + "/images/platforms/superb/galaxy_s24_ultra.png" } ], events: null,
		marketKeyPoints: [
			{ date: "22/1/1", amount: 2.5 },
			{ date: "25/1/1", amount: 3.7 },
			{ date: "28/1/1", amount: 4.8 },
			{ date: "32/12/4", amount: 5.7 }
		]
	});

	// Adding Nintendo DSi
	GDT.addPlatform({
		id: "ff29fd81-e1f2-4eca-a27f-7eaa804c8600",
		name: "Nintendo DSi",
		company: "Nintendo",
		startAmount: 3.84,
		unitsSold: 3.969,
		licencePrize: 465E3,
		published: "19/2/2",
		platformRetireDate: "22/2/1",
		marketKeyPoints: [{ date: "19/6/2", amount: 3.894 }],
		developmentCosts: 165E3,
		genreWeightings: [1, 0.9, 1, 0.8, 0.9, 1],
		audienceWeightings: [1, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/nintendo_dsi.png",
		events: null
	});


	// Atari Flashback: a fixed-library re-issue, handled as a compilation event
	// in retroCompilations.js (2026-09-06), not a platform.

	// Adding SG-1000
	GDT.addPlatform({
		id: "0d38c788-fb5e-4f4f-a162-bee577f71933",
		name: "SG-1000",
		company: "Sega",
		startAmount: 0.094,
		unitsSold: 0.144,
		licencePrize: 19000,
		published: "2/1/2",
		platformRetireDate: "2/10/3",
		marketKeyPoints: [{ date: "2/4/1", amount: 0.136 }, { date: "2/6/4", amount: 0.142 }],
		developmentCosts: 9E3,
		genreWeightings: [1, 0.8, 0.6, 0.6, 0.6, 0.9],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/sg_1000.png",
		events: null
	});

	// Adding Atari ST
	GDT.addPlatform({
		id: "c5cefdd1-fe98-4114-8e28-82029e6daa33",
		name: "Atari ST",
		company: "Atari",
		startAmount: 0.101,
		unitsSold: 0.156,
		licencePrize: 25000,
		published: "2/8/2",
		platformRetireDate: "7/1/4",
		marketKeyPoints: [{ date: "3/5/1", amount: 0.147 }, { date: "4/8/2", amount: 0.153 }],
		developmentCosts: 11000,
		genreWeightings: [0.8, 0.9, 0.9, 1, 1, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_st.png",
		imageUriDates: [
			{ date: "4/2/4", uri: allconsoles2026_modPath + "/images/platforms/superb/atari_ste.png" }
		],
		events: null
	});

	// Adding WonderSwan
	GDT.addPlatform({
		id: "a9baef50-b0e5-47ad-a909-4bc6a1d9d9cb",
		name: "WonderSwan",
		company: "Bandai",
		startAmount: 0.153,
		unitsSold: 0.235,
		licencePrize: 3E4,
		published: "10/10/2",
		platformRetireDate: "12/3/4",
		marketKeyPoints: [{ date: "11/4/2", amount: 0.222 }, { date: "11/8/2", amount: 0.231 }],
		developmentCosts: 25E3,
		genreWeightings: [0.8, 0.9, 1, 0.6, 0.7, 0.8],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/wonderswan.png",
		events: null
	});

	// Adding WonderSwan Color
	GDT.addPlatform({
		id: "c02403fb-3adf-479d-ac75-96f90bbf7d78",
		name: "WonderSwan Color",
		company: "Bandai",
		startAmount: 0.208,
		unitsSold: 0.321,
		licencePrize: 4E4,
		published: "11/8/4",
		// The SwanCrystal (July 2002) is a model change, not a platform of its
		// own (2026-10-11): the same chip and cartridges with a TFT screen and no
		// games of its own, so the line ends with its production (2003).
		platformRetireDate: "13/7/1",
		marketKeyPoints: [{ date: "12/3/3", amount: 0.303 }, { date: "13/2/2", amount: 0.315 }],
		developmentCosts: 27E3,
		genreWeightings: [0.8, 0.9, 1, 0.7, 0.7, 0.9],
		audienceWeightings: [1, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/wonderswan_color.png",
		imageUriDates: [
			{ date: "12/12/4", uri: allconsoles2026_modPath + "/images/platforms/superb/swancrystal.png" }
		],
		events: [
			{
				id: "SwanCrystalLaunch",
				date: "12/12/4",
				getNotification: function () {
					var n = new Notification({
						header: Media.platformNewsHeadline,
						text: "Bandai has put the SwanCrystal on sale in Japan, the third model in the WonderSwan line. The hardware replaces the WonderSwan Color's LCD with a sharper TFT display producing brighter and more saturated colors, and battery life on a single AA cell is slightly shorter given the more demanding screen. The full WonderSwan cartridge library runs on it, so every WonderSwan Color game plays on the new model too.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/superb/swancrystal.png"
					});
					// Keeps the release matcher (code_after.js) from swapping in
					// the WonderSwan Color's own launch text.
					n._acDescApplied = true;
					return n;
				}
			}
		]
	});

	// Adding iMac G3
	GDT.addPlatform({
		id: "b2c3d4e5-f6a7-8901-bc23-de45fa678901",
		name: "iMac G3",
		company: "Apple",
		startAmount: 0.132,
		unitsSold: 0.204,
		licencePrize: 175000,
		published: "10/6/2",
		platformRetireDate: "17/2/4",
		marketKeyPoints: [{ date: "11/9/1", amount: 0.192 }, { date: "13/3/4", amount: 0.2 }],
		developmentCosts: 80000,
		genreWeightings: [0.8, 0.9, 0.8, 1, 0.9, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/imac_g3.png",
		events: [
			{
				id: "iMacG3PreAnnouncement",
				date: "10/5/1",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "In his first major product announcement since returning to Apple, Steve Jobs has taken the stage to unveil the iMac: a translucent, brightly colored all-in-one computer built around a single, clear design priority. Jobs described it as a machine built to get people onto the internet as quickly and simply as possible.\n\nThe iMac ships without a floppy drive, a decision that has already drawn criticism from some corners. In place of older ports, it includes built-in ethernet and USB. Whether consumers respond to the design remains to be seen, but the industry is paying close attention. The iMac arrives in stores shortly.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/imac_g3.png"
					});
				}
			}
		]
	});

	// Adding TurboGrafx-16
	GDT.addPlatform({
		id: "5f7782d7-65bc-4231-b5d7-824a3b88b4d9",
		name: "TurboGrafx-16",
		company: "NEC / Hudson Soft",
		startAmount: 0.082,
		unitsSold: 0.127,
		licencePrize: 18E3,
		published: "4/1/1",
		platformRetireDate: "7/7/3",
		marketKeyPoints: [{ date: "5/8/2", amount: 0.12 }, { date: "6/7/3", amount: 0.124 }],
		developmentCosts: 16E3,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.7, 0.9],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/turbografx_16.png",
		events: null
	});

	// Adding Genesis Nomad
	GDT.addPlatform({
		id: "8b71665b-8135-4056-a2e7-0e09a2eadc39",
		name: "Genesis Nomad",
		company: "Sega",
		startAmount: 0.088,
		unitsSold: 0.135,
		licencePrize: 4E4,
		published: "8/5/1",
		platformRetireDate: "11/4/1",
		marketKeyPoints: [{ date: "9/6/1", amount: 0.128 }, { date: "10/3/4", amount: 0.133 }],
		developmentCosts: 2E4,
		genreWeightings: [1, 0.9, 0.9, 0.7, 0.6, 0.9],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/genesis_nomad.png",
		events: null
	});

	// Adding Super A'Can
	GDT.addPlatform({
		id: "3eef780a-3f3a-4ef5-9a53-7c008c6d99dd",
		name: "Super A'Can",
		company: "Funtech",
		startAmount: 0.01,
		unitsSold: 0.015,
		licencePrize: 5000,
		published: "8/6/1",
		platformRetireDate: "8/11/2",
		developmentCosts: 3000,
		genreWeightings: [1, 0.7, 0.9, 0.7, 0.6, 0.8],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/super_a_can.png",
		events: null
	});

	// Adding iQue Player
	GDT.addPlatform({
		id: "1d8ddbab-1b2c-47c8-9042-bce2cbf18a8a",
		name: "iQue Player",
		company: "Nintendo / iQue",
		startAmount: 0.023,
		unitsSold: 0.036,
		licencePrize: 8E3,
		published: "13/5/2",
		platformRetireDate: "25/2/1",
		marketKeyPoints: [{ date: "16/12/3", amount: 0.034 }, { date: "19/2/2", amount: 0.035 }],
		developmentCosts: 4E3,
		genreWeightings: [1, 1, 0.7, 0.7, 0.6, 0.9],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/ique_player.png",
		events: null
	});

	// Adding XaviXPORT
	GDT.addPlatform({
		id: "86623154-bb64-4ece-b3f6-a0678efacb9a",
		name: "XaviXPORT",
		company: "SSD Company",
		startAmount: 0.025,
		unitsSold: 0.038,
		licencePrize: 8E3,
		published: "13/7/4",
		platformRetireDate: "19/2/2",
		marketKeyPoints: [{ date: "16/8/1", amount: 0.036 }, { date: "17/10/3", amount: 0.037 }],
		developmentCosts: 4E3,
		genreWeightings: [0.8, 0.7, 0.6, 1, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/xavixport.png",
		events: null
	});

	// Adding Zemmix
	GDT.addPlatform({
		id: "b660bfa9-1c99-4580-b340-bef061f2c41b",
		name: "Zemmix",
		company: "Daewoo",
		startAmount: 0.046,
		unitsSold: 0.071,
		licencePrize: 12000,
		published: "2/11/1",
		platformRetireDate: "6/8/2",
		marketKeyPoints: [{ date: "3/6/1", amount: 0.067 }, { date: "4/7/2", amount: 0.069 }],
		developmentCosts: 5E3,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 0.9],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/zemmix.png",
		events: null
	});

	// Adding N-Gage
	GDT.addPlatform({
		id: "9ca1a66c-17db-4084-bf4e-01ca75884f20",
		name: "N-Gage",
		company: "Nokia",
		startAmount: 0.367,
		unitsSold: 0.565,
		licencePrize: 6E4,
		published: "13/5/1",
		platformRetireDate: "16/10/4",
		marketKeyPoints: [{ date: "13/7/3", amount: 0.533 }, { date: "14/11/4", amount: 0.555 }],
		developmentCosts: 4E4,
		genreWeightings: [1, 0.8, 0.8, 0.8, 0.8, 0.7],
		audienceWeightings: [0.7, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/n_gage.png",
		events: null,
		imageUriDates: [
			{ date: "13/7/1", uri: allconsoles2026_modPath + "/images/platforms/superb/n_gage_qd.png" }
		]
	});


	// Adding Magnavox Odyssey²
	GDT.addPlatform({
		id: "eb0c9e3d-e6e1-4a9b-ba63-92de907a5d8e",
		name: "Magnavox Odyssey²",
		company: "Magnavox / Philips",
		startAmount: 0.127,
		unitsSold: 0.135,
		licencePrize: 18000,
		published: "0/1/1",
		platformRetireDate: "2/4/1",
		developmentCosts: 8E3,
		genreWeightings: [1, 0.7, 0.6, 0.7, 0.7, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/magnavox_odyssey_2.png",
		events: null,
		marketKeyPoints: [{ date: "1/1/4", amount: 0.132 }],
	});

	// Adding CD-i
	GDT.addPlatform({
		id: "85bf4613-3a49-4959-91f2-6c3d7adfceff",
		name: "CD-i",
		company: "Philips",
		startAmount: 0.039,
		unitsSold: 0.06,
		licencePrize: 4E4,
		published: "6/2/2",
		platformRetireDate: "10/12/3",
		marketKeyPoints: [{ date: "7/3/1", amount: 0.057 }, { date: "9/1/4", amount: 0.059 }],
		developmentCosts: 25000,
		genreWeightings: [0.8, 1, 0.7, 0.8, 0.7, 1],
		audienceWeightings: [1, 0.9, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/cd_i.png",
		events: null
	});

	// Adding 3DO Interactive Multiplayer
	GDT.addPlatform({
		id: "b5eab1b8-711b-4085-b1ed-387b5cf85ced",
		name: "3DO Interactive Multiplayer",
		company: "The 3DO Company / Panasonic",
		startAmount: 0.124,
		unitsSold: 0.191,
		licencePrize: 4E4,
		published: "6/12/3",
		platformRetireDate: "9/2/1",
		marketKeyPoints: [{ date: "7/5/1", amount: 0.181 }, { date: "7/12/4", amount: 0.188 }],
		developmentCosts: 25000,
		genreWeightings: [1, 0.9, 0.8, 0.8, 0.8, 0.8],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/3do_interactive_multiplayer.png",
		events: null
	});

	// Adding Neo Geo AES
	GDT.addPlatform({
		id: "3124c6fe-4c68-458a-bebc-96ef367bce2e",
		name: "Neo Geo AES",
		company: "SNK",
		startAmount: 0.057,
		unitsSold: 0.087,
		licencePrize: 35000,
		published: "4/9/1",
		platformRetireDate: "9/12/2",
		marketKeyPoints: [{ date: "6/6/1", amount: 0.083 }, { date: "7/6/3", amount: 0.086 }],
		developmentCosts: 18000,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 0.9],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/neo_geo_aes.png",
		events: null
	});

	// Adding HyperScan
	GDT.addPlatform({
		id: "e9e0a46c-7c18-4a29-adf7-869c3971fea3",
		name: "HyperScan",
		company: "Mattel",
		startAmount: 0.031,
		unitsSold: 0.048,
		licencePrize: 16000,
		published: "17/3/4",
		platformRetireDate: "17/10/1",
		developmentCosts: 7E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 0.8],
		audienceWeightings: [1, 0.9, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/hyperscan.png",
		events: null
	});

	// Master System 3 Collection (Tectoy): compilation event in retroCompilations.js.

	// Adding Zeebo
	GDT.addPlatform({
		id: "ef826ca2-17b2-4590-b71d-f75fe4e786f1",
		name: "Zeebo",
		company: "Zeebo Inc. / Tectoy",
		startAmount: 0.051,
		unitsSold: 0.078,
		licencePrize: 19000,
		published: "19/4/3",
		platformRetireDate: "20/4/3",
		marketKeyPoints: [{ date: "19/7/2", amount: 0.074 }, { date: "19/11/1", amount: 0.077 }],
		developmentCosts: 7E3,
		genreWeightings: [1, 0.7, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/zeebo.png",
		events: null
	});

	// Adding Advanced Pico Beena
	GDT.addPlatform({
		id: "06309cc0-0295-4c4d-956a-30ea917111ab",
		name: "Advanced Pico Beena",
		company: "Sega",
		startAmount: 0.354,
		unitsSold: 0.544,
		licencePrize: 13E4,
		published: "15/11/4",
		platformRetireDate: "20/3/3",
		marketKeyPoints: [{ date: "18/6/1", amount: 0.514 }, { date: "19/3/3", amount: 0.535 }],
		developmentCosts: 55000,
		genreWeightings: [0.6, 0.9, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/advanced_pico_beena.png",
		events: null
	});

	// Adding Intel Mac
	GDT.addPlatform({
		id: "e5f6a7b8-c9d0-1234-ef56-7890ab123456",
		name: "Intel Mac",
		company: "Apple",
		startAmount: 0.432,
		unitsSold: 0.664,
		licencePrize: 290000,
		published: "16/9/4",
		platformRetireDate: "21/6/3",
		marketKeyPoints: [{ date: "18/11/3", amount: 0.627 }, { date: "19/7/4", amount: 0.653 }],
		developmentCosts: 90000,
		genreWeightings: [0.9, 0.9, 1, 0.9, 1, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/intel_mac.png",
		events: [
			{
				id: "InteliMacPreAnnouncement",
				date: "16/8/2",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "Apple is preparing to move the Mac product line away from PowerPC processors and onto Intel chips. The company has said that the first Intel-based Macs will arrive in 2006, with the full transition planned by the end of 2007.\n\nA Rosetta translation layer will allow much existing PowerPC software to run on the new hardware, though native Intel builds should deliver better performance. Apple has distributed transition systems and development tools so software makers can prepare. For developers currently supporting the Mac platform, the questions are how quickly the installed base will shift and how long supporting both architectures will remain practical.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/intel_mac.png"
					});
				}
			}
		]
	});

	// Adding V.Flash
	GDT.addPlatform({
		id: "173b2d90-b8f0-40c0-9b29-3417933e7485",
		name: "V.Flash",
		company: "VTech",
		startAmount: 0.104,
		unitsSold: 0.16,
		licencePrize: 35000,
		published: "17/2/4",
		platformRetireDate: "19/2/4",
		marketKeyPoints: [{ date: "18/5/1", amount: 0.151 }, { date: "18/11/2", amount: 0.158 }],
		developmentCosts: 15000,
		genreWeightings: [0.8, 0.9, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/v_flash.png",
		events: null
	});

	// Adding Game Wave Family Entertainment System
	GDT.addPlatform({
		id: "8a3e1c13-9d18-4cdf-bb8d-eb1101efd115",
		name: "Game Wave Family Entertainment System",
		company: "ZAPiT Games",
		startAmount: 0.066,
		unitsSold: 0.101,
		licencePrize: 11000,
		published: "16/5/3",
		platformRetireDate: "19/6/4",
		marketKeyPoints: [{ date: "17/8/1", amount: 0.095 }, { date: "18/12/2", amount: 0.099 }],
		developmentCosts: 4500,
		genreWeightings: [0.6, 0.6, 0.6, 0.6, 0.9, 1],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_wave_family_entertainment_system.png",
		events: null
	});

	// Adding Intellivision
	GDT.addPlatform({
		id: "b46a8924-4bb3-4ba2-b865-0fdfc1640847",
		name: "Intellivision",
		company: "Mattel / INTV Corp.",
		startAmount: 0.157,
		unitsSold: 0.2,
		licencePrize: 3E4,
		published: "0/1/1",
		platformRetireDate: "2/3/2",
		developmentCosts: 12000,
		genreWeightings: [0.9, 0.8, 0.7, 1, 0.7, 0.9],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/intellivision.png",
		// Intellivision II was introduced at Winter CES in January 1983 - switches image at that point
		imageUriDates: [
			{ date: "1/9/1", uri: allconsoles2026_modPath + "/images/platforms/superb/intellivision_ii.png" }
		],
		events: null,
		marketKeyPoints: [{ date: "0/6/2", amount: 0.189 }, { date: "1/4/1", amount: 0.196 }],
	});

	// Adding V.Smile
	GDT.addPlatform({
		id: "577f84dc-c961-4a94-9b93-afc912056975",
		name: "V.Smile",
		company: "VTech",
		startAmount: 0.55,
		unitsSold: 0.845,
		licencePrize: 13E4,
		published: "13/7/4",
		platformRetireDate: "19/11/2",
		marketKeyPoints: [{ date: "17/1/2", amount: 0.798 }, { date: "18/12/2", amount: 0.831 }],
		developmentCosts: 65000,
		genreWeightings: [0.7, 0.9, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/v_smile.png",
		events: null
	});

	// Adding PC Engine
	GDT.addPlatform({
		id: "3a6f3f42-2d16-41fb-9854-28f1d883be89",
		name: "PC Engine",
		company: "NEC / Hudson Soft",
		startAmount: 0.169,
		unitsSold: 0.26,
		licencePrize: 5E4,
		published: "3/5/2",
		platformRetireDate: "7/7/3",
		marketKeyPoints: [{ date: "4/4/3", amount: 0.245 }, { date: "6/3/2", amount: 0.255 }],
		developmentCosts: 25000,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.7, 0.9],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/pc_engine.png",
		events: null
	});

	// Adding NVIDIA SHIELD Portable
	GDT.addPlatform({
		id: "2b6a3581-28c0-48cb-8716-da47e36d9874",
		name: "NVIDIA SHIELD Portable",
		company: "NVIDIA",
		startAmount: 0.197,
		unitsSold: 0.303,
		licencePrize: 35000,
		published: "23/1/2",
		platformRetireDate: "24/4/4",
		marketKeyPoints: [{ date: "23/10/2", amount: 0.287 }, { date: "24/1/2", amount: 0.298 }],
		developmentCosts: 11000,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/nvidia_shield_portable.png",
		events: null
	});

	// Adding NVIDIA SHIELD
	GDT.addPlatform({
		id: "d5c53f11-930f-48ce-8117-b1f600f2a962",
		name: "NVIDIA SHIELD",
		company: "NVIDIA",
		startAmount: 1.701,
		unitsSold: 2.618,
		licencePrize: 78E4,
		published: "24/5/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 22E4,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/nvidia_shield.png",
		events: null,
		marketKeyPoints: [{ date: "25/9/1", amount: 2.471 }, { date: "27/5/1", amount: 2.572 }, { date: "35/1/1", amount: 2.618 }],
	});

	// Adding FM Towns
	// Published 3/8/4 = 28 Feb 1989, the FM Towns model 1 and 2: a 386DX at
	// 16 MHz, 1 or 2 MB of memory, 256 colours from 32,768 with hardware sprites,
	// FM and PCM sound and a CD-ROM drive as standard, the first computer with
	// one. Units 500,000: Fujitsu's own figure for November 1995 (the count may
	// include the Marty console). Retire 10/1/3: the last model, the FMV-TOWNS
	// H20, was announced in June 1997 and the sources end the line that summer
	// without a month, so the calculator's year-only rule (31 Dec) sets the
	// week. The Marty is the console version and stays its own platform.
	// Weights: the Marty's library, with the mouse and keyboard lifting
	// Strategy; Fujitsu sold the computer to families, so Everyone leads.
	GDT.addPlatform({
		id: "af8630b0-3ff1-4871-b24f-0816a3a05181",
		name: "FM Towns",
		company: "Fujitsu",
		startAmount: 0.056,
		unitsSold: 0.086,
		licencePrize: 15000,
		published: "3/8/4",
		platformRetireDate: "10/1/3",
		marketKeyPoints: [{ date: "5/12/3", amount: 0.081 }, { date: "7/2/3", amount: 0.084 }],
		developmentCosts: 15000,
		genreWeightings: [0.9, 1, 0.9, 0.8, 0.8, 0.8],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/fm_towns.png",
		events: null
	});

	// Adding FM Towns Marty
	GDT.addPlatform({
		id: "043b9bb9-66c7-4437-adaa-b4325ca4a500",
		name: "FM Towns Marty",
		company: "Fujitsu",
		startAmount: 0.02,
		unitsSold: 0.03,
		licencePrize: 4E3,
		published: "6/9/1",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "7/1/4", amount: 0.028 }, { date: "7/6/3", amount: 0.03 }],
		developmentCosts: 2500,
		genreWeightings: [0.9, 1, 0.9, 0.8, 0.7, 0.8],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/fm_towns_marty.png",
		events: null
	});


	// Adding Entex Adventure Vision
	GDT.addPlatform({
		id: "879f8f2e-d5aa-4db2-9f4b-87ecce0aa9c8",
		name: "Entex Adventure Vision",
		company: "Entex",
		startAmount: 0.019,
		unitsSold: 0.029,
		licencePrize: 2E3,
		published: "1/5/4",
		platformRetireDate: "2/3/2",
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/entex_adventure_vision.png",
		events: null,
		marketKeyPoints: [{ date: "1/9/2", amount: 0.027 }, { date: "1/12/3", amount: 0.028 }],
	});

	// Adding Macintosh
	GDT.addPlatform({
		id: "08abc0f2-54f5-4c51-9c0a-f1134c8226db",
		name: "Macintosh",
		company: "Apple",
		startAmount: 0.015,
		unitsSold: 0.023,
		licencePrize: 7E3,
		published: "2/3/3",
		platformRetireDate: "2/10/2",
		marketKeyPoints: [{ date: "2/5/3", amount: 0.022 }, { date: "2/7/3", amount: 0.023 }],
		developmentCosts: 3500,
		genreWeightings: [0.7, 0.9, 0.7, 1, 0.9, 0.8],
		audienceWeightings: [0.7, 0.9, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/macintosh.png",
		events: [
			{
				id: "Macintosh128KPreAnnouncement",
				date: "2/2/3",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "Apple Computer is preparing to release a personal computer unlike anything currently on the market. The Macintosh operates through a graphical interface controlled by a small handheld device called a mouse, replacing many typed commands with windows, icons, and menus. Steve Jobs has demonstrated an early version internally to Apple's sales staff.\n\nIndustry analysts are cautious. The machine is expensive relative to existing home computers, and the approach is entirely unproven with mainstream consumers. But if it works as demonstrated, the Macintosh could change the way people interact with computers. The machine is expected in stores shortly.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/macintosh.png"
					});
				}
			},
		]
	});

	// Neo Geo X: compilation event in retroCompilations.js.

	// Adding Linux
	GDT.addPlatform({
		id: "7a4e9c3f-8b21-4d76-a9e5-c12f3b6d8a04",
		name: "Linux",
		company: "Valve",
		startAmount: 0.279,
		unitsSold: 0.429,
		licencePrize: 320000,
		published: "21/9/3",
		platformRetireDate: "26/2/4",
		marketKeyPoints: [{ date: "24/2/1", amount: 0.405 }, { date: "24/11/1", amount: 0.422 }],
		developmentCosts: 98500,
		genreWeightings: [0.7, 0.8, 0.9, 1, 1, 0.6],
		audienceWeightings: [0.6, 0.7, 1],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/linux.png",
		events: null
	});

	// Adding Kids Pad
	GDT.addPlatform({
		id: "89ee8dc7-d630-431a-ba02-ebb65d88dcb6",
		name: "Kids Pad",
		company: "LG",
		startAmount: 0.089,
		unitsSold: 0.137,
		licencePrize: 2E4,
		published: "21/1/1",
		platformRetireDate: "25/2/1",
		marketKeyPoints: [{ date: "23/10/3", amount: 0.129 }, { date: "24/5/2", amount: 0.134 }],
		developmentCosts: 8E3,
		genreWeightings: [0.6, 0.7, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/kids_pad.png",
		imageUriDates: [
			{ date: "23/12/2", uri: allconsoles2026_modPath + "/images/platforms/superb/lg_kids_pad_2.png" }
		],
		events: null
	});

	// Adding PlayStation Vita 
	GDT.addPlatform({
		id: "dea4579f-0126-4d1c-98cd-89192497785c",
		name: "PlayStation Vita",
		company: "Sony",
		startAmount: 1.307,
		unitsSold: 2.011,
		licencePrize: 43E4,
		published: "20/5/4",
		platformRetireDate: "26/7/1",
		developmentCosts: 15E4,
		genreWeightings: [1, 1, 1, 0.8, 0.8, 0.9],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/playstation_vita.png",
		events: null,
		marketKeyPoints: [{ date: "23/10/3", amount: 1.898 }, { date: "24/10/2", amount: 1.975 }],
	});

	// Adding K-Magic 
	GDT.addPlatform({
		id: "fc2e8f26-04a9-493d-8d48-d72896285447",
		name: "K-Magic",
		company: "K's Kids",
		startAmount: 0.052,
		unitsSold: 0.079,
		licencePrize: 2E4,
		published: "19/9/2",
		platformRetireDate: "21/5/1",
		marketKeyPoints: [{ date: "20/1/3", amount: 0.075 }, { date: "20/6/1", amount: 0.078 }],
		developmentCosts: 8E3,
		genreWeightings: [0.6, 0.7, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.6, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/k_magic.png",
		events: null
	});

	// Adding InnoTab 
	GDT.addPlatform({
		id: "6bdee508-e6eb-4f2a-9182-487738545521",
		name: "InnoTab",
		company: "VTech",
		startAmount: 0.168,
		unitsSold: 0.258,
		licencePrize: 65000,
		published: "20/5/1",
		platformRetireDate: "24/3/2",
		marketKeyPoints: [{ date: "20/10/3", amount: 0.243 }, { date: "23/4/4", amount: 0.253 }],
		developmentCosts: 25000,
		genreWeightings: [0.7, 0.8, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/innotab.png",
		imageUriDates: [
			{ date: "20/9/2", uri: allconsoles2026_modPath + "/images/platforms/superb/innotab_2.png" }
		],
		events: null
	});

	// Adding iXL 
	GDT.addPlatform({
		id: "70cf14ec-40e7-4828-93de-9a779e6f0bb1",
		name: "iXL",
		company: "Fisher-Price",
		startAmount: 0.203,
		unitsSold: 0.312,
		licencePrize: 6E4,
		published: "19/9/2",
		platformRetireDate: "20/6/1",
		marketKeyPoints: [{ date: "19/12/1", amount: 0.294 }, { date: "20/2/3", amount: 0.306 }],
		developmentCosts: 2E4,
		genreWeightings: [0.6, 0.9, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.6, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/ixl.png",
		events: null
	});

	// Adding Google TV
	GDT.addPlatform({
		id: "97287db1-5909-43f3-b8d5-ee17ed45dfb9",
		name: "Google TV",
		company: "Google",
		startAmount: 0.56,
		unitsSold: 0.862,
		licencePrize: 39E4,
		published: "19/10/4",
		platformRetireDate: "23/12/3",
		marketKeyPoints: [{ date: "20/5/2", amount: 0.813 }, { date: "21/4/4", amount: 0.846 }],
		developmentCosts: 15E4,
		genreWeightings: [0.9, 0.8, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/google_tv.png",
		events: null
	});

	// Adding GameStick
	GDT.addPlatform({
		id: "2475e978-e666-4708-b921-5d6240ab34fa",
		name: "GameStick",
		company: "PlayJam",
		startAmount: 0.096,
		unitsSold: 0.147,
		licencePrize: 3E4,
		published: "23/8/2",
		platformRetireDate: "25/2/2",
		marketKeyPoints: [{ date: "24/2/3", amount: 0.139 }, { date: "24/7/3", amount: 0.145 }],
		developmentCosts: 9E3,
		genreWeightings: [0.9, 0.7, 0.7, 0.7, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/gamestick.png",
		events: null
	});

	// Adding Caanoo
	GDT.addPlatform({
		id: "282a8ca1-5d86-40c1-99ca-ab2030dac1f7",
		name: "Caanoo",
		company: "GamePark Holdings",
		startAmount: 0.056,
		unitsSold: 0.086,
		licencePrize: 15000,
		published: "19/10/1",
		platformRetireDate: "20/4/3",
		marketKeyPoints: [{ date: "19/12/1", amount: 0.081 }, { date: "20/2/1", amount: 0.084 }],
		developmentCosts: 5E3,
		genreWeightings: [1, 0.9, 0.9, 0.7, 0.7, 0.8],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/caanoo.png",
		events: null
	});

	// Adding Leapster Explorer
	GDT.addPlatform({
		id: "6c968af2-d547-41e9-ab6e-fa5e06f8ecc0",
		name: "Leapster Explorer",
		company: "LeapFrog",
		startAmount: 0.366,
		unitsSold: 0.562,
		licencePrize: 19E4,
		published: "19/9/3",
		platformRetireDate: "23/11/2",
		marketKeyPoints: [{ date: "20/4/1", amount: 0.531 }, { date: "20/10/3", amount: 0.553 }],
		developmentCosts: 75000,
		genreWeightings: [0.7, 0.8, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/leapster_explorer.png",
		events: null
	});

	// Adding M.O.J.O.
	GDT.addPlatform({
		id: "92a6e88b-ea10-4f5a-9210-437d7a6c9977",
		name: "M.O.J.O.",
		company: "Mad Catz",
		startAmount: 0.057,
		unitsSold: 0.087,
		licencePrize: 3E4,
		published: "23/9/2",
		platformRetireDate: "26/9/4",
		marketKeyPoints: [{ date: "24/6/4", amount: 0.082 }, { date: "25/4/1", amount: 0.086 }],
		developmentCosts: 9E3,
		genreWeightings: [1, 0.7, 0.7, 0.8, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/mojo.png",
		events: null
	});

	// Adding PlayStation TV
	GDT.addPlatform({
		id: "f2cef3d7-a446-4bc3-b279-992e3c6c6a3a",
		name: "PlayStation TV",
		company: "Sony",
		startAmount: 0.34,
		unitsSold: 0.523,
		licencePrize: 17E4,
		published: "23/8/2",
		platformRetireDate: "24/9/3",
		marketKeyPoints: [{ date: "24/1/1", amount: 0.494 }, { date: "24/4/3", amount: 0.514 }],
		developmentCosts: 5E4,
		genreWeightings: [1, 1, 1, 0.8, 0.8, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/playstation_tv.png",
		events: null
	});

	// Adding Fire TV
	GDT.addPlatform({
		id: "5c55dbb4-34ac-43b7-861b-2d20ccaf6219",
		name: "Fire TV",
		company: "Amazon",
		startAmount: 0.31,
		unitsSold: 0.478,
		licencePrize: 480000,
		published: "23/11/3",
		platformRetireDate: "28/8/1",
		marketKeyPoints: [{ date: "24/12/3", amount: 0.451 }, { date: "26/7/1", amount: 0.469 }],
		developmentCosts: 160000,
		genreWeightings: [0.9, 0.8, 0.8, 0.8, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/fire_tv.png",
		events: null
	});

	// Adding Nexus Player
	GDT.addPlatform({
		id: "06ab0a31-456b-46fc-84b7-e23df07a613b",
		name: "Nexus Player",
		company: "Google / Asus",
		startAmount: 0.113,
		unitsSold: 0.174,
		licencePrize: 24E4,
		published: "24/2/3",
		platformRetireDate: "24/10/4",
		marketKeyPoints: [{ date: "24/5/1", amount: 0.164 }, { date: "24/7/3", amount: 0.171 }],
		developmentCosts: 65000,
		genreWeightings: [0.8, 0.6, 0.7, 0.7, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/nexus_player.png",
		events: null
	});

	// Adding Fire TV Cube
	GDT.addPlatform({
		id: "8c8beca8-83c6-4695-8619-c2ed788446f7",
		name: "Fire TV Cube",
		company: "Amazon",
		startAmount: 0.575,
		unitsSold: 0.885,
		licencePrize: 780000,
		published: "26/1/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 220000,
		genreWeightings: [0.8, 0.8, 0.8, 0.8, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/fire_tv_cube.png",
		events: null,
		marketKeyPoints: [{ date: "27/11/3", amount: 0.835 }, { date: "29/2/3", amount: 0.869 }, { date: "35/1/1", amount: 0.885 }],
	});

	// Adding Apple TV (fourth generation and later)
	GDT.addPlatform({
		id: "c6c85256-604b-482d-b9ae-486fb01c0950",
		name: "Apple TV",
		company: "Apple",
		startAmount: 0.758,
		unitsSold: 1.166,
		licencePrize: 78E4,
		published: "24/7/4",
		platformRetireDate: "260/12/4",
		developmentCosts: 22E4,
		genreWeightings: [0.8, 0.8, 0.7, 0.7, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/apple_tv.png",
		events: null,
		marketKeyPoints: [{ date: "25/12/2", amount: 1.101 }, { date: "27/8/3", amount: 1.146 }, { date: "35/1/1", amount: 1.166 }],
	});

	// Adding Atari VCS
	GDT.addPlatform({
		id: "0f6b3344-203b-442b-93fc-11755d94bea0",
		name: "Atari VCS",
		company: "Atari",
		startAmount: 0.034,
		unitsSold: 0.053,
		licencePrize: 7E4,
		published: "28/2/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 15000,
		genreWeightings: [1, 0.7, 0.7, 0.7, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_vcs.png",
		events: null,
		marketKeyPoints: [{ date: "29/5/2", amount: 0.05 }, { date: "30/8/2", amount: 0.052 }, { date: "35/1/1", amount: 0.053 }],
	});

	// Adding MobiGo 
	GDT.addPlatform({
		id: "455c2061-51e0-4a59-86f2-8aa2d4d5bf40",
		name: "MobiGo",
		company: "VTech",
		startAmount: 0.317,
		unitsSold: 0.488,
		licencePrize: 19E4,
		published: "19/8/4",
		platformRetireDate: "24/3/2",
		marketKeyPoints: [{ date: "20/4/4", amount: 0.461 }, { date: "21/11/1", amount: 0.479 }],
		developmentCosts: 75000,
		genreWeightings: [0.7, 0.7, 0.6, 0.7, 0.7, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/mobigo.png",
		imageUriDates: [
			{ date: "20/9/2", uri: allconsoles2026_modPath + "/images/platforms/superb/mobigo_2.png" }
		],
		events: null
	});

	// Adding Pandora 
	GDT.addPlatform({
		id: "de902143-84dd-4ca6-9e7b-86635f99749f",
		name: "Pandora",
		company: "OpenPandora",
		startAmount: 0.027,
		unitsSold: 0.041,
		licencePrize: 15000,
		published: "19/8/3",
		platformRetireDate: "23/6/3",
		marketKeyPoints: [{ date: "20/2/3", amount: 0.039 }, { date: "20/8/3", amount: 0.04 }],
		developmentCosts: 5E3,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 0.8],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/pandora.png",
		events: null
	});

	// Adding digiBLAST
	GDT.addPlatform({
		id: "a7d3f29e-4b81-46c2-9e85-3c6d8f1a2b04",
		name: "digiBLAST",
		company: "Nikko Entertainment B.V. / Grey Innovation",
		startAmount: 0.056,
		unitsSold: 0.085,
		licencePrize: 20000,
		published: "16/7/1",
		platformRetireDate: "19/2/4",
		marketKeyPoints: [{ date: "17/3/3", amount: 0.081 }, { date: "18/9/4", amount: 0.084 }],
		developmentCosts: 10000,
		genreWeightings: [1, 0.8, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/digiblast.png",
		events: null
	});

	// Adding GP2X
	GDT.addPlatform({
		id: "13de6e39-394e-4d45-95f5-62a4dfd001d8",
		name: "GP2X",
		company: "GamePark Holdings",
		startAmount: 0.061,
		unitsSold: 0.094,
		licencePrize: 10000,
		published: "16/7/4",
		platformRetireDate: "19/10/2",
		marketKeyPoints: [{ date: "18/3/2", amount: 0.088 }, { date: "19/2/1", amount: 0.092 }],
		developmentCosts: 5E3,
		genreWeightings: [1, 0.9, 0.9, 0.7, 0.7, 0.8],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/gp2x.png",
		events: null
	});

	// Adding Dingoo A320
	GDT.addPlatform({
		id: "409204a2-1c10-46b4-a859-eb95db9c81a7",
		name: "Dingoo A320",
		company: "Dingoo Digital",
		startAmount: 0.284,
		unitsSold: 0.437,
		licencePrize: 15E4,
		published: "19/2/3",
		platformRetireDate: "21/2/1",
		marketKeyPoints: [{ date: "19/7/2", amount: 0.413 }, { date: "20/2/1", amount: 0.43 }],
		developmentCosts: 55000,
		genreWeightings: [1, 0.9, 1, 0.7, 0.7, 0.8],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/dingoo_a320.png",
		events: null
	});

	// Neo Geo Mini: compilation event in retroCompilations.js.

	// Adding V.Smile Baby Infant Development System
	GDT.addPlatform({
		id: "020efeeb-5f19-4a38-8a94-d530062508db",
		name: "V.Smile Baby Infant Development System",
		company: "VTech",
		startAmount: 0.24,
		unitsSold: 0.369,
		licencePrize: 25000,
		published: "16/10/1",
		platformRetireDate: "19/11/2",
		marketKeyPoints: [{ date: "18/9/1", amount: 0.348 }, { date: "19/2/3", amount: 0.363 }],
		developmentCosts: 11000,
		genreWeightings: [0.6, 0.7, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.6, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/v_smile_baby_infant_development_system.png",
		events: null
	});

	// Adding Zodiac
	GDT.addPlatform({
		id: "118bd76d-507c-44d0-8633-22ef826a9ad4",
		name: "Zodiac",
		company: "Tapwave",
		startAmount: 0.047,
		unitsSold: 0.072,
		licencePrize: 25000,
		published: "13/4/4",
		platformRetireDate: "15/11/2",
		marketKeyPoints: [{ date: "13/6/4", amount: 0.068 }, { date: "13/8/3", amount: 0.071 }],
		developmentCosts: 12000,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.7, 1],
		audienceWeightings: [0.7, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/zodiac.png",
		events: null
	});

	// Adding R-Zone
	GDT.addPlatform({
		id: "c27b154b-9a56-4528-bec5-340d9208036a",
		name: "R-Zone",
		company: "Tiger Electronics",
		startAmount: 0.049,
		unitsSold: 0.075,
		licencePrize: 15000,
		published: "8/6/2",
		platformRetireDate: "10/1/3",
		marketKeyPoints: [{ date: "9/2/1", amount: 0.071 }, { date: "9/7/1", amount: 0.073 }],
		developmentCosts: 8E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/r_zone.png",
		events: null
	});

	// Adding game.com
	GDT.addPlatform({
		id: "f6560638-bc90-4ce0-9fe4-3896b0709e15",
		name: "game.com",
		company: "Tiger Electronics",
		startAmount: 0.058,
		unitsSold: 0.089,
		licencePrize: 17000,
		published: "9/11/2",
		platformRetireDate: "11/4/1",
		marketKeyPoints: [{ date: "10/4/3", amount: 0.084 }, { date: "10/9/4", amount: 0.088 }],
		developmentCosts: 9E3,
		genreWeightings: [1, 0.8, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_com.png",
		events: null
	});


	// Adding Children's Discovery System 
	GDT.addPlatform({
		id: "a7a48a71-ed4f-47c2-bd2e-c5966b1e6ce9",
		name: "Children's Discovery System",
		company: "Mattel",
		startAmount: 0.01,
		unitsSold: 0.015,
		licencePrize: 5000,
		published: "0/11/2", // 7 Oct 1981
		platformRetireDate: "2/6/2",
		developmentCosts: 2000,
		genreWeightings: [0.6, 0.6, 0.6, 0.6, 0.8, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/childrens_discovery_system.png",
		events: null,
		marketKeyPoints: [{ date: "1/6/3", amount: 0.014 }, { date: "2/1/3", amount: 0.014 }],
	});

	// Adding 3D Gamate
	GDT.addPlatform({
		id: "b2e70a4a-bea7-46e5-ba7a-ec594ed12695",
		name: "3D Gamate",
		company: "VTech",
		startAmount: 0.005,
		unitsSold: 0.008,
		licencePrize: 2E3,
		published: "1/11/3",
		platformRetireDate: "2/7/2",
		marketKeyPoints: [{ date: "2/2/3", amount: 0.008 }, { date: "2/4/3", amount: 0.008 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/3d_gamate.png",
		events: null
	});

	// Adding Xbox One X
	GDT.addPlatform({
		id: "a6b004eb-e71a-4149-af2a-4b0231f3e7c4",
		name: "Xbox One X",
		company: "Microsoft",
		startAmount: 4.298,
		unitsSold: 4.405,
		licencePrize: 103E4,
		published: "25/8/3",
		platformRetireDate: "27/11/3",
		marketKeyPoints: [{ date: "25/11/1", amount: 4.328 }],
		developmentCosts: 28E4,
		genreWeightings: [1, 0.9, 0.9, 0.9, 0.8, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/xbox_one_x.png",
		events: null
	});

	// Adding ROG Ally
	GDT.addPlatform({
		id: "2da56a73-603d-4c86-a599-513beddb9303",
		name: "ROG Ally",
		company: "Asus",
		startAmount: 0.782,
		unitsSold: 1.203,
		licencePrize: 53E4,
		published: "29/2/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 11E4,
		genreWeightings: [1, 1, 1, 0.9, 0.9, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/rog_ally.png",
		events: null,
		marketKeyPoints: [{ date: "30/5/2", amount: 1.135 }, { date: "31/8/2", amount: 1.182 }, { date: "35/1/1", amount: 1.203 }],
		imageUriDates: [
			{ date: "30/4/2", uri: allconsoles2026_modPath + "/images/platforms/superb/rog_xbox_ally_x.png" }
		]
	});

	// Adding Thumby
	GDT.addPlatform({
		id: "86ae97a0-58aa-4ad4-b24e-7da4766a2772",
		name: "Thumby",
		company: "TinyCircuits",
		startAmount: 0.155,
		unitsSold: 0.239,
		licencePrize: 7E4,
		published: "28/10/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 15000,
		genreWeightings: [0.9, 0.7, 0.7, 0.7, 0.9, 1],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/thumby.png",
		events: null,
		marketKeyPoints: [{ date: "30/1/2", amount: 0.226 }, { date: "31/4/2", amount: 0.235 }, { date: "35/1/1", amount: 0.239 }],
		imageUriDates: [
			{ date: "29/11/3", uri: allconsoles2026_modPath + "/images/platforms/superb/thumby_color.png" }
		]
	});

	// Adding GP32
	GDT.addPlatform({
		id: "ed492b80-97c4-4d3b-9bc1-2e515c21dd79",
		name: "GP32",
		company: "Game Park",
		startAmount: 0.03,
		unitsSold: 0.046,
		licencePrize: 7E3,
		published: "12/1/2",
		platformRetireDate: "14/4/1",
		marketKeyPoints: [{ date: "13/1/4", amount: 0.043 }, { date: "13/4/4", amount: 0.045 }],
		developmentCosts: 4E3,
		genreWeightings: [1, 0.9, 0.8, 0.7, 0.6, 0.9],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/gp32.png",
		events: null
	});

	// Adding Pegasus
	GDT.addPlatform({
		id: "2182eb90-9922-4085-af97-d246874ef572",
		name: "Pegasus",
		company: "BobMark International",
		startAmount: 0.102,
		unitsSold: 0.157,
		licencePrize: 3E4,
		published: "6/1/1",
		platformRetireDate: "11/4/1",
		marketKeyPoints: [{ date: "7/2/4", amount: 0.148 }, { date: "9/3/3", amount: 0.155 }],
		developmentCosts: 17000,
		genreWeightings: [1, 0.9, 0.8, 0.7, 0.7, 0.9],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/pegasus.png",
		events: null
	});

	// Adding Electronika BK
	GDT.addPlatform({
		id: "8ba10fd2-15c2-4685-ac89-1071c05cbb95",
		name: "Electronika BK",
		company: "Electronika / Soviet Union",
		startAmount: 0.054,
		unitsSold: 0.083,
		licencePrize: 14000,
		published: "2/7/2",
		platformRetireDate: "7/1/1",
		marketKeyPoints: [{ date: "3/4/3", amount: 0.078 }, { date: "4/5/2", amount: 0.081 }],
		developmentCosts: 7E3,
		genreWeightings: [0.8, 0.8, 0.7, 0.9, 0.9, 1],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/electronika_bk.png",
		events: null
	});

	// Adding Mega Duck
	GDT.addPlatform({
		id: "f9b21c47-3e8d-4a59-b6f1-2c4d9e85a173",
		name: "Mega Duck",
		company: "Welback Holdings / Timlex / Creatronic",
		startAmount: 0.025,
		unitsSold: 0.039,
		licencePrize: 2500,
		published: "6/12/1",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "7/4/1", amount: 0.036 }, { date: "7/8/4", amount: 0.038 }],
		developmentCosts: 1500,
		genreWeightings: [0.9, 0.6, 0.6, 0.6, 0.7, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/mega_duck.png",
		events: null
	});

	// Adding Dendy
	GDT.addPlatform({
		id: "b1edd5a3-0d05-41be-b004-10f0c5b1a3a5",
		name: "Dendy",
		company: "Steepler",
		startAmount: 0.229,
		unitsSold: 0.352,
		licencePrize: 7E4,
		published: "6/8/1",
		platformRetireDate: "10/9/2",
		marketKeyPoints: [{ date: "7/6/2", amount: 0.332 }, { date: "9/2/4", amount: 0.345 }],
		developmentCosts: 35000,
		genreWeightings: [1, 0.8, 0.7, 0.7, 0.7, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/dendy.png",
		events: null
	});

	// Adding NEC PC-8801
	GDT.addPlatform({
		id: "e58285ff-e025-4c6e-9741-67fea0cf0a0e",
		name: "PC-8801",
		company: "NEC",
		startAmount: 0.078,
		unitsSold: 0.12,
		licencePrize: 15000,
		published: "0/11/4", // Nov 1981
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "2/4/3", amount: 0.114 }, { date: "3/2/3", amount: 0.118 }],
		developmentCosts: 8000,
		genreWeightings: [0.6, 0.9, 0.9, 0.9, 0.9, 0.6],
		audienceWeightings: [0.6, 0.9, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/pc_8801.png",
		imageUriDates: [ { date: "2/7/2", uri: allconsoles2026_modPath + "/images/platforms/superb/pc_8801_mkiisr.png" } ], events: null
	});

	// Adding FM-7
	// Published 1/7/4 = 8 Nov 1982, the FM-7 at 126,000 yen. Two 6809s at
	// 2 MHz, one of them a graphics sub-CPU, 640x200 in 8 colours and an
	// AY-3-8910: the cheap way into Japan's three major 8-bit lines beside the
	// PC-8801 and the Sharp X1. The platform covers the series: the FM-NEW7
	// and FM-77 (1984) and the FM77AV (October 1985, 4096 colours and FM
	// sound; platformUpgrades.js). The image is an FM-NEW7, which kept the
	// FM-7's case. Retire 4/5/1: no source gives the end of sales. The last
	// model, the FM77AV40SX, came on 15 Nov 1988, FM77AV sales were still
	// counted to March 1989 and the FM Towns followed in February 1989, so the
	// line ends in 1989 and the week follows the calculator's year-only rule
	// (31 Dec). Weights: the library leans on ports of PC-8801 adventures and
	// RPGs, and without hardware sprites Action trails; priced well below the
	// PC-8801, so a younger audience.
	GDT.addPlatform({
		id: "a7eedbdb-1667-42fe-bcdd-b5acdbc14b72",
		name: "FM-7",
		company: "Fujitsu",
		startAmount: 0.044,
		unitsSold: 0.068,
		licencePrize: 15000,
		published: "1/7/4",
		platformRetireDate: "4/5/1",
		marketKeyPoints: [{ date: "2/7/2", amount: 0.064 }, { date: "3/3/3", amount: 0.067 }],
		developmentCosts: 8000,
		genreWeightings: [0.7, 0.9, 0.9, 0.9, 0.9, 0.7],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/fm_7.png",
		events: null
	});

	// Adding Sharp X1
	// Published 1/8/1 = 16 Nov 1982, the CZ-800C. Sharp's Television Division
	// built it, hence the name "pasokon terebi" (personal computer television):
	// the monitor carries a TV tuner and the computer image superimposes on the
	// broadcast. Z80A at 4 MHz, 320x200 and 640x200 in 8 digital colours, a
	// programmable character generator instead of fixed tiles, and two
	// Atari-style joystick ports. That AV hardware plus the sprite-friendly
	// character generator made it a strong games machine, one of Japan's three
	// major 8-bit lines beside the PC-8801 and the FM-7. At 155,000 yen it
	// stayed above the PC-8801 on price, which held its installed base down.
	// Retire 3/8/3: sources give only the year 1988 for the end of the line,
	// no month, so the calculator's retire rule (year alone = 31 Dec) sets the
	// week. The X1 twin (Dec 1987) was the last model. Weights: Action and Casual lead on the
	// arcade-style library the character generator encouraged, RPG and
	// Adventure trail the PC-8801's text-heavy catalogue.
	GDT.addPlatform({
		id: "b7f3a1d9-4e62-4c58-a03d-9f5e2b8c1a46",
		name: "Sharp X1",
		company: "Sharp Corporation",
		startAmount: 0.046,
		unitsSold: 0.071,
		licencePrize: 15000,
		published: "1/8/1",
		platformRetireDate: "3/8/3",
		marketKeyPoints: [{ date: "2/6/1", amount: 0.067 }, { date: "3/1/3", amount: 0.069 }],
		developmentCosts: 8000,
		genreWeightings: [1, 0.8, 0.7, 0.8, 0.8, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/sharp_x1.png",
		events: null
	});

	// Adding NEC PC-9801
	GDT.addPlatform({
		id: "5c80e1ab-5412-4c28-9177-3e0c7a52f9a1",
		name: "PC-9801",
		company: "NEC",
		startAmount: 0.1,
		unitsSold: 0.51,
		licencePrize: 65000,
		published: "1/7/2",
		platformRetireDate: "13/4/4",
		// Hand curve (HandCurve=Y): the PC-98 line's 18.3M units span 1982-2003 and it held
		// over 60 % of Japan's PC market by 1991, so the curve grows over the 1980s instead
		// of matching the NES from 1983.
		marketKeyPoints: [{ date: "2/5/1", amount: 0.13 }, { date: "3/5/1", amount: 0.2 }, { date: "4/9/1", amount: 0.32 }, { date: "6/1/1", amount: 0.43 }, { date: "7/9/1", amount: 0.49 }],
		developmentCosts: 25000,
		genreWeightings: [0.7, 1, 1, 0.9, 0.9, 0.7],
		audienceWeightings: [0.6, 0.8, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/pc_9801.png",
		imageUriDates: [
			{ date: "6/7/3", uri: allconsoles2026_modPath + "/images/platforms/superb/pc_9821.png" }
		],
		events: null
	});

	// Adding PlayStation VR
	GDT.addPlatform({
		id: "f83a2153-9d1a-45c5-bc96-13a89e41d8e9",
		name: "PlayStation VR",
		company: "Sony",
		startAmount: 0.705,
		unitsSold: 1.085,
		licencePrize: 83E4,
		published: "25/1/2",
		platformRetireDate: "29/11/1",
		marketKeyPoints: [{ date: "26/7/4", amount: 1.024 }, { date: "28/3/4", amount: 1.066 }],
		developmentCosts: 22E4,
		genreWeightings: [1, 0.9, 0.8, 1, 0.7, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/playstation_vr.png",
		events: null
	});

	// Adding Oculus Rift
	GDT.addPlatform({
		id: "84b62722-1b3a-4bbd-aad9-fd73613f0737",
		name: "Oculus Rift",
		company: "Meta",
		startAmount: 0.465,
		unitsSold: 0.716,
		licencePrize: 55E4,
		published: "24/10/1",
		platformRetireDate: "28/1/1",
		marketKeyPoints: [{ date: "25/7/3", amount: 0.676 }, { date: "26/7/4", amount: 0.704 }],
		developmentCosts: 13E4,
		genreWeightings: [1, 0.9, 0.8, 1, 0.8, 0.8],
		audienceWeightings: [0.6, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/oculus_rift.png",
		events: null
	});

	// Adding HTC Vive
	GDT.addPlatform({
		id: "c8e4f1a2-7b63-4d09-9e15-2a8c6d3f5b70",
		name: "HTC Vive",
		company: "HTC",
		startAmount: 0.51,
		unitsSold: 0.784,
		licencePrize: 57E4,
		published: "24/10/1",
		platformRetireDate: "30/5/1",
		marketKeyPoints: [{ date: "26/3/4", amount: 0.74 }, { date: "28/1/1", amount: 0.771 }],
		developmentCosts: 14E4,
		genreWeightings: [1, 0.9, 0.8, 1, 0.8, 0.8],
		audienceWeightings: [0.6, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/htc_vive.png",
		imageUriDates: [
			{ date: "28/2/1", uri: allconsoles2026_modPath + "/images/platforms/superb/htc_vive_pro_2.png" }
		],
		events: null
	});

	// Adding PlayStation VR2
	GDT.addPlatform({
		id: "e4d3f572-1ac5-4b0d-a3df-7b5a51a1d368",
		name: "PlayStation VR2",
		company: "Sony",
		startAmount: 0.883,
		unitsSold: 1.359,
		licencePrize: 88E4,
		published: "28/12/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 18E4,
		genreWeightings: [1, 1, 0.9, 1, 0.7, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/playstation_vr_2.png",
		events: null,
		marketKeyPoints: [{ date: "30/3/3", amount: 1.282 }, { date: "31/6/3", amount: 1.335 }, { date: "35/1/1", amount: 1.359 }],
	});

	// Adding Oculus Quest 2
	GDT.addPlatform({
		id: "3f28ff32-3e95-4e20-a343-5be31f5bb552",
		name: "Oculus Quest 2",
		company: "Meta",
		startAmount: 1.635,
		unitsSold: 2.515,
		licencePrize: 125E4,
		published: "27/8/2",
		platformRetireDate: "29/10/1",
		marketKeyPoints: [{ date: "28/5/3", amount: 2.374 }, { date: "28/12/3", amount: 2.471 }],
		developmentCosts: 29E4,
		genreWeightings: [1, 0.9, 0.8, 1, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/oculus_quest_2.png",
		events: null
	});

	// Adding Meta Quest 3
	// startAmount follows the never-retire ramp rule: ratio = 0.65 + 0.35 *
	// clamp((publishYear - 24) / 9, 0, 1), capped 0.95. Late platforms get
	// almost no organic growth before the game ends, so they start closer to
	// their max. Applies to all "260/12/4" platforms (CLAUDE.md, Specialfall).
	GDT.addPlatform({
		id: "0b23b575-a09b-4679-99d2-49953381759f",
		name: "Meta Quest 3",
		company: "Meta",
		startAmount: 1.002,
		unitsSold: 1.542,
		licencePrize: 95E4,
		published: "29/4/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 20E4,
		genreWeightings: [1, 0.9, 0.8, 1, 0.8, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/meta_quest_3.png",
		events: null,
		marketKeyPoints: [{ date: "30/7/2", amount: 1.456 }, { date: "31/10/2", amount: 1.515 }, { date: "35/1/1", amount: 1.542 }],
	});

	// Adding Nintendo Switch 2
	GDT.addPlatform({
		id: "c69c1fc9-0373-4744-8419-d9d68994dbdc",
		name: "Nintendo Switch 2",
		company: "Nintendo",
		startAmount: 4.827,
		unitsSold: 7.426,
		licencePrize: 194E4,
		published: "30/2/1",
		platformRetireDate: "260/12/4",
		developmentCosts: 38E4,
		genreWeightings: [1, 1, 1, 0.8, 0.8, 1],
		audienceWeightings: [1, 1, 0.9],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/nintendo_switch_2.png",
		events: null,
		marketKeyPoints: [{ date: "31/5/1", amount: 7.01 }, { date: "32/8/1", amount: 7.296 }, { date: "35/1/1", amount: 7.426 }],
	});

	// Adding Steam Deck
	GDT.addPlatform({
		id: "d5dc3347-e2f0-4c2f-8729-6ba6dbe40d46",
		name: "Steam Deck",
		company: "Valve",
		startAmount: 1.337,
		unitsSold: 2.057,
		licencePrize: 110E4,
		published: "28/6/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 24E4,
		genreWeightings: [1, 1, 1, 0.9, 1, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/steam_deck.png",
		events: null,
		marketKeyPoints: [{ date: "29/9/3", amount: 1.941 }, { date: "30/12/3", amount: 2.021 }, { date: "35/1/1", amount: 2.057 }],
	});

	// Adding Steam Machine
	// Valve's 2026 cube (announced Nov 2025, launched Jun 30 2026 at $1,049
	// via a reservation lottery). Lifetime sales PROJECTED at ~5M on the
	// Steam Deck trajectory (no official figures yet, entry graded B per the
	// same house convention as the Deck); revisit the TSV row when real
	// numbers land. Launch sits inside the RAM crisis (30/5/1 to 31/11/3), so
	// the first keypoint mirrors the supply-constrained start.
	// startAmount follows the never-retire ramp rule: ratio = 0.65 + 0.35 *
	// clamp((publishYear - 24) / 9, 0, 1), capped 0.95. Late platforms get
	// almost no organic growth before the game ends, so they start closer to
	// their max. Applies to all "260/12/4" platforms (CLAUDE.md, Specialfall).
	GDT.addPlatform({
		id: "8f4c2e1a-96d3-4b7e-a5c8-1d2f7b9e6a34",
		name: "Steam Machine",
		company: "Valve",
		startAmount: 0.93,
		unitsSold: 1.431,
		licencePrize: 1E6,
		published: "30/8/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 22E4,
		genreWeightings: [1, 1, 1, 0.9, 1, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/steam_machine.png",
		events: null,
		marketKeyPoints: [{ date: "31/11/3", amount: 1.351 }, { date: "33/2/3", amount: 1.406 }, { date: "35/1/1", amount: 1.431 }],
	});

	// Adding Steam Frame
	// Valve's standalone SteamOS headset, the Index successor (announced Nov
	// 2025, launched 14 Sep 2026 at $1,059 for 256GB and $1,299 for 1TB).
	// Snapdragon 8 Gen 3, 16GB LPDDR5X, dual 2160x2160 LCD at 72-144Hz,
	// inside-out tracking, 440g with the battery strap. Runs native ARM64
	// titles and streams the rest of the Steam library over its bundled
	// Wi-Fi 6E dongle, so it is standalone rather than PC-tethered. Lifetime
	// sales PROJECTED at 2M (no official figures exist four days after
	// launch, and Valve has never published Index numbers either); placed
	// between the Quest 3 and the Steam Machine since it is priced far above
	// Meta's hardware but carries the whole Steam catalogue. Revisit the TSV
	// row when real numbers land. Launch sits inside the RAM crisis (30/5/1 to
	// 31/11/3); the lifetime estimate already reflects the crisis price.
	// startAmount follows the never-retire ramp rule: ratio = 0.65 + 0.35 *
	// clamp((publishYear - 24) / 9, 0, 1), capped 0.95. Late platforms get
	// almost no organic growth before the game ends, so they start closer to
	// their max. Applies to all "260/12/4" platforms (CLAUDE.md, Specialfall).
	GDT.addPlatform({
		id: "5e9a7c34-2b81-4d6f-9e03-7a4c8b1df562",
		name: "Steam Frame",
		company: "Valve",
		startAmount: 0.552,
		unitsSold: 0.849,
		licencePrize: 1E6,
		published: "30/9/4",
		platformRetireDate: "260/12/4",
		marketKeyPoints: [{ date: "31/12/4", amount: 0.801 }, { date: "33/3/4", amount: 0.834 }, { date: "35/1/1", amount: 0.849 }],
		developmentCosts: 20E4,
		genreWeightings: [1, 0.9, 0.9, 1, 0.8, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/steam_frame.png",
		events: null
	});

	// Adding Logitech G Cloud
	GDT.addPlatform({
		id: "df9fb15c-e782-4f8f-ab6e-347441d44ab0",
		name: "Logitech G Cloud",
		company: "Logitech",
		startAmount: 0.224,
		unitsSold: 0.345,
		licencePrize: 7E4,
		published: "28/10/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 15000,
		genreWeightings: [1, 0.9, 0.9, 0.9, 0.8, 0.9],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/logitech_g_cloud.png",
		events: null,
		marketKeyPoints: [{ date: "30/1/2", amount: 0.326 }, { date: "31/4/2", amount: 0.339 }, { date: "35/1/1", amount: 0.345 }],
	});

	// Adding ZX Spectrum
	GDT.addPlatform({
		id: "f3c8e4d2-b1a9-45e7-9d6c-c7f8a3b5de2a",
		name: "ZX Spectrum",
		company: "Sinclair Research",
		startAmount: 0.181,
		unitsSold: 0.279,
		licencePrize: 35000,
		published: "1/3/3",
		platformRetireDate: "6/8/2",
		marketKeyPoints: [{ date: "2/6/3", amount: 0.264 }, { date: "3/4/1", amount: 0.274 }],
		developmentCosts: 15000,
		genreWeightings: [1, 0.9, 0.7, 0.8, 0.9, 0.9],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/zx_spectrum.png",
		// ZX Spectrum 128 launched in Spain in September 1985 — switches image at that point
		imageUriDates: [
			{ date: "2/10/2", uri: allconsoles2026_modPath + "/images/platforms/superb/zx_spectrum_128k.png" }
		],
		events: null
	});

	// SNES Classic Edition: compilation event in retroCompilations.js.

	// Adding Sega Saturn
	GDT.addPlatform({
		id: "566cf7dd-4ed4-4831-9733-b7e78e1276ab",
		name: "Sega Saturn",
		company: "Sega",
		startAmount: 0.25,
		unitsSold: 0.384,
		licencePrize: 95000,
		published: "7/6/4",
		platformRetireDate: "10/8/1",
		marketKeyPoints: [{ date: "8/9/1", amount: 0.363 }, { date: "9/8/1", amount: 0.378 }],
		developmentCosts: 5E4,
		genreWeightings: [1, 0.9, 1, 0.9, 0.8, 0.8],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/sega_saturn.png",
		events: null
	});

	// Adding Power Macintosh
	GDT.addPlatform({
		id: "c3d4e5f6-a7b8-9012-cd34-ef5678901234",
		name: "Power Macintosh",
		company: "Apple",
		startAmount: 0.108,
		unitsSold: 0.166,
		licencePrize: 95000,
		published: "7/3/1",
		platformRetireDate: "11/4/1",
		marketKeyPoints: [{ date: "8/7/3", amount: 0.156 }, { date: "9/11/2", amount: 0.163 }],
		developmentCosts: 48000,
		genreWeightings: [1, 0.9, 0.8, 0.9, 0.9, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/power_macintosh.png",
		events: [
			{
				id: "PowerMacintoshPreAnnouncement",
				date: "6/11/1",
				getNotification: function () {
					return new Notification({
						header: Media.platformNewsHeadline,
						text: "Apple has announced a shift that will reshape its entire product lineup. The Power Macintosh introduces a new processor architecture built around the PowerPC chip, co-developed with IBM and Motorola. Apple is positioning it as a generational leap in performance over the 68k Macs it will eventually replace.\n\nThe transition comes with trade-offs. Software compiled for the older architecture will require emulation and run at reduced speed on the new hardware. Apple has promised developer tools to ease the migration, and has committed to carrying both lines simultaneously for a period. For developers currently targeting the Mac, keeping an eye on which architecture the installed base gravitates toward will matter in the coming months. The first Power Macintosh units arrive shortly.".localize(),
						image: allconsoles2026_modPath + "/images/platforms/power_macintosh.png"
					});
				}
			}
		]
	});

	// Adding Apple II
	GDT.addPlatform({
		id: "6a9f4c3b-5d1e-ae72-bc2f-a9b1c8f4e2f6",
		name: "Apple II",
		company: "Apple",
		startAmount: 0.18,
		unitsSold: 0.189,
		licencePrize: 35000,
		published: "0/1/1",
		platformRetireDate: "7/1/2",
		marketKeyPoints: [{ date: "1/4/3", amount: 0.186 }],
		developmentCosts: 15000,
		genreWeightings: [0.8, 1, 1, 0.9, 1, 0.7],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/apple_ii.png",
		imageUriDates: [
			{ date: "1/9/3", uri: allconsoles2026_modPath + "/images/platforms/superb/apple_iie.png" }
		],
		events: null
	});

	// Adding Satellaview
	GDT.addPlatform({
		id: "db27f8a1-120a-4d5d-9ae5-8db16ab99261",
		name: "Satellaview",
		company: "Nintendo",
		startAmount: 0.033,
		unitsSold: 0.05,
		licencePrize: 4500,
		published: "7/11/4",
		platformRetireDate: "11/6/4",
		marketKeyPoints: [{ date: "9/5/1", amount: 0.047 }, { date: "10/5/1", amount: 0.049 }],
		developmentCosts: 2500,
		genreWeightings: [0.9, 1, 0.9, 0.7, 0.7, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/satellaview.png",
		events: null
	});

	// Adding 32X
	GDT.addPlatform({
		id: "b7d078e3-d11e-4730-801d-a31266ff1782",
		name: "32X",
		company: "Sega",
		startAmount: 0.072,
		unitsSold: 0.112,
		licencePrize: 3E4,
		published: "7/6/4",
		platformRetireDate: "8/11/2",
		marketKeyPoints: [{ date: "7/11/3", amount: 0.105 }, { date: "8/4/3", amount: 0.11 }],
		developmentCosts: 15000,
		genreWeightings: [1, 0.7, 0.6, 0.8, 0.6, 0.8],
		audienceWeightings: [0.7, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/32x.png",
		events: null
	});

	// Adding Neo Geo CD
	GDT.addPlatform({
		id: "52a3583a-2daa-4018-8ce2-4cff72094846",
		name: "Neo Geo CD",
		company: "SNK",
		startAmount: 0.062,
		unitsSold: 0.095,
		licencePrize: 3E4,
		published: "7/5/4",
		platformRetireDate: "9/9/2",
		marketKeyPoints: [{ date: "8/2/2", amount: 0.09 }, { date: "8/12/2", amount: 0.094 }],
		developmentCosts: 15000,
		genreWeightings: [1, 0.7, 0.7, 0.8, 0.6, 0.9],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/neo_geo_cd.png",
		events: null
	});

	// Adding Picno
	GDT.addPlatform({
		id: "a1afb7cd-e11f-4d88-9bd5-652f7e77ac14",
		name: "Picno",
		company: "Konami",
		startAmount: 0.014,
		unitsSold: 0.022,
		licencePrize: 3500,
		published: "6/7/1",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "6/12/3", amount: 0.021 }, { date: "7/5/4", amount: 0.021 }],
		developmentCosts: 2E3,
		genreWeightings: [0.6, 0.7, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/picno.png",
		events: null
	});

	// Adding Video Information System
	GDT.addPlatform({
		id: "ad56b057-3bf7-45e0-ae95-4934e76cbdad",
		name: "Video Information System",
		company: "Tandy / Memorex",
		startAmount: 0.005,
		unitsSold: 0.008,
		licencePrize: 4E3,
		published: "6/7/3",
		platformRetireDate: "7/2/4",
		marketKeyPoints: [{ date: "6/9/4", amount: 0.008 }, { date: "6/11/4", amount: 0.008 }],
		developmentCosts: 2500,
		genreWeightings: [0.6, 0.9, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/video_information_system.png",
		events: null
	});

	// Adding Sega CD
	GDT.addPlatform({
		id: "9305bdff-e043-4469-aea9-b69af8e263b2",
		name: "Sega CD",
		company: "Sega",
		startAmount: 0.152,
		unitsSold: 0.233,
		licencePrize: 4E4,
		published: "6/2/3",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "6/9/2", amount: 0.22 }, { date: "7/4/1", amount: 0.229 }],
		developmentCosts: 25000,
		genreWeightings: [1, 1, 1, 0.7, 0.7, 0.8],
		audienceWeightings: [0.7, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/sega_cd.png",
		// Sega's own mid-life redesign (April 23, 1993, launched with Sonic
		// CD in Japan). Replaced the old Wondermega merge-image: the JVC
		// combo unit was a hollow heritage (too obscure to have any player
		// history) and a third-party machine besides.
		imageUriDates: [
			{ date: "6/10/1", uri: allconsoles2026_modPath + "/images/platforms/superb/sega_cd_model_2.png" }
		],
		events: null
	});

	// Adding Nuon
	GDT.addPlatform({
		id: "e30dce0f-80c1-4730-95d7-c92b2a55df9c",
		name: "Nuon",
		company: "VM Labs",
		startAmount: 0.012,
		unitsSold: 0.019,
		licencePrize: 9E3,
		published: "11/8/2",
		platformRetireDate: "12/2/4",
		marketKeyPoints: [{ date: "11/9/4", amount: 0.018 }, { date: "11/11/2", amount: 0.018 }],
		developmentCosts: 4500,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/nuon.png",
		events: null
	});

	// Adding Casio Loopy
	GDT.addPlatform({
		id: "e8e9d16f-69fc-4f4a-8a7f-4bbd24a66fc4",
		name: "Casio Loopy",
		company: "Casio",
		startAmount: 0.008,
		unitsSold: 0.013,
		licencePrize: 5E3,
		published: "8/5/4",
		platformRetireDate: "10/9/2",
		marketKeyPoints: [{ date: "9/4/2", amount: 0.012 }, { date: "9/11/3", amount: 0.013 }],
		developmentCosts: 3E3,
		genreWeightings: [0.6, 0.9, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/casio_loopy.png",
		events: null
	});

	// Adding Playdia
	GDT.addPlatform({
		id: "ad1979a8-a6e0-441a-9140-f9e0917071c1",
		name: "Playdia",
		company: "Bandai",
		startAmount: 0.02,
		unitsSold: 0.031,
		licencePrize: 3E3,
		published: "7/6/1",
		platformRetireDate: "9/2/1",
		marketKeyPoints: [{ date: "7/11/2", amount: 0.029 }, { date: "8/5/3", amount: 0.03 }],
		developmentCosts: 1500,
		genreWeightings: [0.6, 1, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/playdia.png",
		events: null
	});

	// Adding Commodore CDTV
	GDT.addPlatform({
		id: "69752691-d34d-47a7-a9b6-865370151809",
		name: "Commodore CDTV",
		company: "Commodore",
		startAmount: 0.009,
		unitsSold: 0.014,
		licencePrize: 4E3,
		published: "5/8/2",
		platformRetireDate: "6/12/2",
		marketKeyPoints: [{ date: "6/2/4", amount: 0.014 }, { date: "6/6/4", amount: 0.014 }],
		developmentCosts: 2E3,
		genreWeightings: [0.7, 0.9, 0.7, 1, 0.8, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/commodore_cdtv.png",
		events: null
	});

	// Adding PC Engine SuperGrafx
	GDT.addPlatform({
		id: "82b9a26f-729e-40b2-b709-e824a495b2e3",
		name: "PC Engine SuperGrafx",
		company: "NEC",
		startAmount: 0.023,
		unitsSold: 0.036,
		licencePrize: 3500,
		published: "4/4/2",
		platformRetireDate: "5/12/4",
		marketKeyPoints: [{ date: "4/10/4", amount: 0.034 }, { date: "5/5/1", amount: 0.035 }],
		developmentCosts: 2E3,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.7, 0.9],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/pc_engine_supergrafx.png",
		events: null
	});

	// Adding Gamate
	GDT.addPlatform({
		id: "c4e8f12a-5b73-49d6-8a2c-1f8e9b7d3046",
		name: "Gamate",
		company: "Bit Corporation",
		startAmount: 0.024,
		unitsSold: 0.037,
		licencePrize: 2500,
		published: "4/9/2",
		platformRetireDate: "7/8/1",
		marketKeyPoints: [{ date: "6/1/2", amount: 0.035 }, { date: "6/9/1", amount: 0.037 }],
		developmentCosts: 1500,
		genreWeightings: [0.9, 0.7, 0.6, 0.6, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/gamate.png",
		events: null
	});

	// Adding TurboGrafx-CD
	GDT.addPlatform({
		id: "b78117e6-e6b7-4976-a513-8411c09fa0a9",
		name: "TurboGrafx-CD",
		company: "NEC",
		startAmount: 0.084,
		unitsSold: 0.129,
		licencePrize: 4E4,
		published: "4/2/4",
		platformRetireDate: "7/7/3",
		marketKeyPoints: [{ date: "5/9/4", amount: 0.122 }, { date: "6/7/4", amount: 0.127 }],
		developmentCosts: 2E4,
		genreWeightings: [1, 0.9, 0.9, 0.7, 0.7, 0.8],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/turbografx_cd.png",
		events: null
	});

	// Adding CD-ROM System
	GDT.addPlatform({
		id: "4d3850e9-f961-4d4b-87b5-b2c48368d9b7",
		name: "CD-ROM² System",
		company: "NEC / Hudson Soft",
		startAmount: 0.078,
		unitsSold: 0.12,
		licencePrize: 25000,
		published: "3/8/2",
		platformRetireDate: "7/7/3",
		marketKeyPoints: [{ date: "5/2/3", amount: 0.113 }, { date: "6/5/4", amount: 0.118 }],
		developmentCosts: 11000,
		genreWeightings: [1, 0.9, 1, 0.7, 0.8, 0.8],
		audienceWeightings: [0.8, 0.9, 1],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/cd_rom2_system.png",
		events: null
	});

	// Adding Commodore 64GS
	GDT.addPlatform({
		id: "9ee98cb8-e688-4937-972a-4a2c166327a4",
		name: "Commodore 64GS",
		company: "Commodore",
		startAmount: 0.013,
		unitsSold: 0.021,
		licencePrize: 3E3,
		published: "5/4/4",
		platformRetireDate: "5/12/4",
		developmentCosts: 1500,
		genreWeightings: [1, 0.7, 0.6, 0.8, 0.6, 0.9],
		audienceWeightings: [0.8, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/commodore_64gs.png",
		events: null
	});

	// Adding GX4000
	GDT.addPlatform({
		id: "161a715c-41c5-4a50-aa04-438c4244e825",
		name: "GX4000",
		company: "Amstrad",
		startAmount: 0.011,
		unitsSold: 0.017,
		licencePrize: 3E3,
		published: "5/1/3",
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "5/6/2", amount: 0.016 }, { date: "5/10/4", amount: 0.017 }],
		developmentCosts: 1500,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/gx4000.png",
		events: null
	});

	// Adding Video Driver
	GDT.addPlatform({
		id: "fb9d8d59-a1e2-4f16-ad59-7f6cdde3687c",
		name: "Video Driver",
		company: "Sega / Tyco",
		startAmount: 0.018,
		unitsSold: 0.028,
		licencePrize: 6E3,
		published: "3/7/4",
		platformRetireDate: "5/5/3",
		marketKeyPoints: [{ date: "3/10/3", amount: 0.026 }, { date: "4/6/2", amount: 0.028 }],
		developmentCosts: 3E3,
		genreWeightings: [0.7, 0.6, 0.6, 1, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/video_driver.png",
		events: null
	});

	// Adding VTech Socrates
	GDT.addPlatform({
		id: "ef5f5797-39d3-4046-a6b6-dc63950fe5e1",
		name: "VTech Socrates",
		company: "VTech",
		startAmount: 0.021,
		unitsSold: 0.033,
		licencePrize: 8E3,
		published: "3/7/2",
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "3/12/2", amount: 0.031 }, { date: "5/1/1", amount: 0.032 }],
		developmentCosts: 4E3,
		genreWeightings: [0.6, 0.7, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/vtech_socrates.png",
		events: null
	});

	// Adding Terebikko
	GDT.addPlatform({
		id: "b81f18b8-6591-46c3-91b1-d39e6925ed44",
		name: "Terebikko",
		company: "Bandai",
		startAmount: 0.031,
		unitsSold: 0.048,
		licencePrize: 6E3,
		published: "3/8/1",
		platformRetireDate: "7/2/2",
		marketKeyPoints: [{ date: "4/10/2", amount: 0.045 }, { date: "6/2/3", amount: 0.047 }],
		developmentCosts: 3E3,
		genreWeightings: [0.6, 0.9, 0.6, 0.6, 0.8, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/terebikko.png",
		events: null
	});

	// Adding View-Master Interactive Vision
	GDT.addPlatform({
		id: "101bab0e-5c1f-4986-8762-ac7947dce00b",
		name: "View-Master Interactive Vision",
		company: "View-Master Ideal Group",
		startAmount: 0.015,
		unitsSold: 0.023,
		licencePrize: 2500,
		published: "3/12/2",
		platformRetireDate: "4/6/1",
		developmentCosts: 1500,
		genreWeightings: [0.7, 1, 0.6, 0.7, 0.7, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/view_master_interactive_vision.png",
		events: null
	});

	// Adding Action Max
	GDT.addPlatform({
		id: "635ce5b8-bfee-4819-9412-f41493df3a72",
		name: "Action Max",
		company: "Worlds of Wonder",
		startAmount: 0.02,
		unitsSold: 0.031,
		licencePrize: 8E3,
		published: "3/4/1",
		platformRetireDate: "3/6/3",
		developmentCosts: 4E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 0.8],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/action_max.png",
		events: null
	});

	// Adding Video Challenger
	GDT.addPlatform({
		id: "54f9f46a-9dd9-48db-a3bd-dd40626b9c94",
		name: "Video Challenger",
		company: "Takara / Bandai",
		startAmount: 0.016,
		unitsSold: 0.024,
		licencePrize: 2500,
		published: "3/5/1",
		platformRetireDate: "4/5/1",
		marketKeyPoints: [{ date: "3/6/4", amount: 0.023 }, { date: "3/8/4", amount: 0.023 }],
		developmentCosts: 1500,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 0.8],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/video_challenger.png",
		events: null
	});

	// Adding Barcode Battler
	// Epoch, March 1991 (Japan), Barcode Battler II 1992, line discontinued
	// 1995. Units 1.5M from CoroCoro Aniki no. 7 (Shogakukan), the only
	// published figure; Wikipedia (en/ja) has none.
	GDT.addPlatform({
		id: "a3d7c2e9-5b14-4f68-8e2a-6c9d1b0f4e57",
		name: "Barcode Battler",
		company: "Epoch",
		startAmount: 0.085,
		unitsSold: 0.13,
		licencePrize: 2500,
		published: "5/7/2",
		platformRetireDate: "8/8/2",
		marketKeyPoints: [{ date: "6/6/2", amount: 0.123 }, { date: "7/2/2", amount: 0.128 }],
		developmentCosts: 1500,
		genreWeightings: [0.6, 0.7, 1, 0.6, 0.9, 0.8],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/barcode_battler.png",
		events: null
	});

	// Adding VideoSmarts
	GDT.addPlatform({
		id: "db81e25c-046b-4290-b1de-f41ffb10bae0",
		name: "VideoSmarts",
		company: "Connor Toy Corp.",
		startAmount: 0.018,
		unitsSold: 0.028,
		licencePrize: 8E3,
		published: "3/2/3",
		platformRetireDate: "3/6/4",
		marketKeyPoints: [{ date: "3/3/4", amount: 0.027 }, { date: "3/5/1", amount: 0.028 }],
		developmentCosts: 4E3,
		genreWeightings: [0.6, 0.7, 0.6, 0.6, 0.8, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/videosmarts.png",
		events: null
	});

	// Adding Family Computer Disk System
	GDT.addPlatform({
		id: "dfc98d36-eb42-45d6-a1b1-eb7f958d6c3e",
		name: "Family Computer Disk System",
		company: "Nintendo",
		startAmount: 0.15,
		unitsSold: 0.232,
		licencePrize: 35000,
		published: "2/11/4",
		platformRetireDate: "6/8/2",
		marketKeyPoints: [{ date: "3/6/2", amount: 0.219 }, { date: "4/8/1", amount: 0.227 }],
		developmentCosts: 17000,
		genreWeightings: [1, 1, 0.9, 0.8, 0.8, 0.9],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/family_computer_disk_system.png",
		events: null
	});

	// Adding Sega Mark III
	GDT.addPlatform({
		id: "68008baf-32c5-4195-9910-28e7c874b33c",
		name: "Sega Mark III",
		company: "Sega",
		startAmount: 0.272,
		unitsSold: 0.334,
		licencePrize: 25000,
		published: "2/10/3",
		// 3/2/3 = Master System launch: the Mark III is the family original and hands
		// over (FAMILIES in code_after.js). Without the Master System in the pool the
		// family guard restores the family end 3/8/4.
		platformRetireDate: "3/2/3",
		developmentCosts: 11000,
		genreWeightings: [1, 0.8, 0.7, 0.8, 0.7, 0.9],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/sega_mark_iii.png",
		events: null
	});

	// Adding LJN Video Art
	GDT.addPlatform({
		id: "778cc446-35f7-4dd3-a2b8-c1551cc06b44",
		name: "LJN Video Art",
		company: "LJN",
		startAmount: 0.005,
		unitsSold: 0.008,
		licencePrize: 2E3,
		published: "3/3/1",
		platformRetireDate: "4/5/1",
		marketKeyPoints: [{ date: "3/5/3", amount: 0.008 }, { date: "3/8/1", amount: 0.008 }],
		developmentCosts: 1E3,
		genreWeightings: [0.6, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/ljn_video_art.png",
		events: null
	});

	// Adding BBC Bridge Companion
	GDT.addPlatform({
		id: "04359ea3-291a-4fa2-8d9c-d53c93e144dc",
		name: "BBC Bridge Companion",
		company: "BBC",
		startAmount: 0.005,
		unitsSold: 0.008,
		licencePrize: 2E3,
		published: "2/9/3",
		platformRetireDate: "3/3/4",
		marketKeyPoints: [{ date: "2/11/3", amount: 0.008 }, { date: "3/1/4", amount: 0.008 }],
		developmentCosts: 1E3,
		genreWeightings: [0.6, 0.6, 0.6, 0.6, 1, 1],
		audienceWeightings: [0.6, 0.7, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/bbc_bridge_companion.png",
		events: null
	});

	// Adding Sharp X68000
	GDT.addPlatform({
		id: "c2d4f6a8-b1e3-4c7d-9e2f-8a1b3c5d7e9f",
		name: "Sharp X68000",
		company: "Sharp Corporation",
		startAmount: 0.033,
		unitsSold: 0.051,
		licencePrize: 15000,
		published: "3/3/4",
		platformRetireDate: "7/1/4",
		marketKeyPoints: [{ date: "3/9/2", amount: 0.048 }, { date: "5/8/4", amount: 0.05 }],
		developmentCosts: 8000,
		genreWeightings: [1.0, 0.9, 0.9, 0.8, 0.9, 0.7],
		audienceWeightings: [0.7, 0.9, 1.0],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/sharp_x68000.png",
		events: null
	});

	// Adding Super Cassette Vision
	GDT.addPlatform({
		id: "9cc7947d-97d6-4894-a6c3-2fc3bba64a39",
		name: "Super Cassette Vision",
		company: "Epoch",
		startAmount: 0.037,
		unitsSold: 0.058,
		licencePrize: 6E3,
		published: "2/5/2",
		platformRetireDate: "3/5/4",
		marketKeyPoints: [{ date: "2/9/3", amount: 0.054 }, { date: "3/1/4", amount: 0.057 }],
		developmentCosts: 2500,
		genreWeightings: [1, 0.7, 0.6, 0.8, 0.8, 0.9],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/super_cassette_vision.png",
		events: null
	});

	// Adding ColecoVision
	GDT.addPlatform({
		id: "3a3574ee-7486-4a7d-bf6a-d8ed29667e67",
		name: "ColecoVision",
		company: "Coleco",
		startAmount: 0.203,
		unitsSold: 0.312,
		licencePrize: 35000,
		published: "1/5/3",
		platformRetireDate: "2/10/3",
		developmentCosts: 15000,
		genreWeightings: [1, 0.7, 0.6, 0.8, 0.7, 0.9],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/colecovision.png",
		events: null,
		marketKeyPoints: [{ date: "2/1/2", amount: 0.295 }, { date: "2/5/2", amount: 0.307 }],
	});

	// Adding TRS-80
	// The Z80 line: Model I (3 Aug 1977, on the market at the 0/1/1 start),
	// Model III (26 Jul 1980 = 0/1/3) and Model 4 (26 Apr 1983 = 1/11/3),
	// sold until late 1991. The Color Computer below is a separate 6809 line.
	GDT.addPlatform({
		id: "0e8a6603-6404-461f-b7d8-b27d219bf737",
		name: "TRS-80",
		company: "Tandy / Radio Shack",
		startAmount: 0.114,
		unitsSold: 0.12,
		licencePrize: 1000,
		published: "0/1/1",
		platformRetireDate: "6/2/4",
		marketKeyPoints: [{ date: "1/5/4", amount: 0.118 }],
		developmentCosts: 4500,
		genreWeightings: [0.7, 1, 0.8, 0.9, 1, 0.8],
		audienceWeightings: [0.6, 0.9, 1],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/trs_80.png",
		imageUriDates: [
			{ date: "0/1/3", uri: allconsoles2026_modPath + "/images/platforms/superb/trs_80_model_iii.png" },
			{ date: "1/11/3", uri: allconsoles2026_modPath + "/images/platforms/superb/trs_80_model_4.png" }
		],
		events: null
	});

	// Adding Commodore PET
	// The third 1977 machine beside the Apple II and the TRS-80: first units
	// shipped in October 1977 (no day given; the 1st is the calculator's
	// convention), so it is on the market at the 0/1/1 start. Commodore retired
	// the line in 1982 (year only: the calculator's 31 Dec rule gives 1/9/1)
	// after about 219,000 machines (Wikipedia, citing Ars Technica). The 1984-86
	// revival in a new case was a business machine and is not counted.
	// Picture: Wikimedia Commons "Commodore 2001 Series-IMG 0448b.png",
	// photograph by Rama, edited by Oliver Galvin (CC BY-SA 2.0 FR / CeCILL).
	GDT.addPlatform({
		id: "f8d7a931-f354-4865-8c45-47906fb52d18",
		name: "Commodore PET",
		company: "Commodore",
		startAmount: 0.035,
		unitsSold: 0.036,
		licencePrize: 1000,
		published: "0/1/1",
		platformRetireDate: "1/9/1",
		marketKeyPoints: [{ date: "0/4/2", amount: 0.036 }],
		developmentCosts: 4500,
		genreWeightings: [0.6, 1, 0.8, 0.9, 1, 0.8],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/commodore_pet.png",
		events: null
	});

	// Adding TRS-80 Color Computer
	GDT.addPlatform({
		id: "c9a1e2f4-7d83-4e51-b6a9-8f40c3d5e712",
		name: "TRS-80 Color Computer",
		company: "Tandy / Radio Shack",
		startAmount: 0.077,
		unitsSold: 0.119,
		licencePrize: 14000,
		published: "0/1/4", // 31 Jul 1980
		platformRetireDate: "5/3/2",
		marketKeyPoints: [{ date: "1/9/4", amount: 0.113 }, { date: "2/9/3", amount: 0.117 }],
		developmentCosts: 6000,
		genreWeightings: [0.8, 1, 0.9, 0.9, 0.9, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/trs_80_color_computer.png",
		imageUriDates: [
			{ date: "3/1/3", uri: allconsoles2026_modPath + "/images/platforms/superb/trs_80_color_computer_3.png" }
		],
		events: null
	});

	// Adding CreatiVision
	GDT.addPlatform({
		id: "103e5024-6b46-4b7f-a557-cd0e0fa1825c",
		name: "CreatiVision",
		company: "VTech",
		startAmount: 0.046,
		unitsSold: 0.072,
		licencePrize: 1E4,
		published: "1/1/1", // Jan 1982
		platformRetireDate: "2/12/2",
		marketKeyPoints: [{ date: "1/11/2", amount: 0.068 }, { date: "2/5/2", amount: 0.07 }],
		developmentCosts: 4500,
		genreWeightings: [1, 0.7, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/creativision.png",
		events: null
	});

	// Adding Interton VC 4000
	GDT.addPlatform({
		id: "7da144c5-614d-4b30-a196-8f3b83aa70e4",
		name: "Interton VC 4000",
		company: "Interton",
		startAmount: 0.04,
		unitsSold: 0.042,
		licencePrize: 5E3,
		published: "0/1/1",
		platformRetireDate: "1/9/4",
		marketKeyPoints: [{ date: "0/7/4", amount: 0.041 }],
		developmentCosts: 2E3,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.9, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/interton_vc_4000.png",
		events: null
	});

	// Adding SHG Black Point
	// West Germany only, 168 DM. PC-50x family (Radofin, Hong Kong): no CPU,
	// every cartridge carries its own General Instrument AY-3-8xxx game chip;
	// ~7 cartridges. Launch year: 1978 per Wikidata and the PC-50x family
	// database (Wikipedia says 1982, citing a used-price list). Sales are
	// undocumented; tier F on the estimate in GDT_Input_Data.tsv. Retire is an
	// estimate (end of 1983).
	GDT.addPlatform({
		id: "c00765dd-617d-42f2-8265-92307225b8c0",
		name: "SHG Black Point",
		company: "SHG",
		startAmount: 0.015,
		unitsSold: 0.015,
		licencePrize: 3E3,
		platformRetireDate: "2/3/2",
		marketKeyPoints: [{ date: "0/10/1", amount: 0.015 }],
		published: "0/1/1",
		developmentCosts: 1500,
		genreWeightings: [1, 0.6, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/shg_black_point.png",
		events: null
	});

	// Adding Bally Astrocade
	GDT.addPlatform({
		id: "9dadad48-357d-4a88-8063-316be7522f73",
		name: "Bally Astrocade",
		company: "Bally / Astrovision",
		startAmount: 0.03,
		unitsSold: 0.031,
		licencePrize: 2E3,
		published: "0/1/1",
		platformRetireDate: "1/12/2",
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.9, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.7],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/bally_astrocade.png",
		events: null,
		marketKeyPoints: [{ date: "0/7/4", amount: 0.031 }],
	});

	// Adding Fairchild Channel F
	GDT.addPlatform({
		id: "207d4834-0f21-41a6-aa9d-eb96eadeff79",
		name: "Fairchild Channel F",
		company: "Fairchild / Zircon",
		startAmount: 0.05,
		unitsSold: 0.051,
		licencePrize: 1E4,
		published: "0/1/1",
		platformRetireDate: "1/10/2",
		developmentCosts: 4500,
		genreWeightings: [0.9, 0.6, 0.6, 0.8, 0.9, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/fairchild_channel_f.png",
		events: null,
		marketKeyPoints: [{ date: "0/2/2", amount: 0.05 }],
	});


	// Adding Arduboy 
	GDT.addPlatform({
		id: "a208c708-1fdc-4450-ac97-71aca34cd00f",
		name: "Arduboy",
		company: "Arduboy Inc.",
		startAmount: 0.086,
		unitsSold: 0.132,
		licencePrize: 45000,
		published: "24/10/4",
		platformRetireDate: "260/12/4",
		marketKeyPoints: [{ date: "26/4/4", amount: 0.125 }, { date: "28/1/4", amount: 0.13 }, { date: "35/1/1", amount: 0.132 }],
		developmentCosts: 13000,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/arduboy.png",
		events: null
	});

	// Adding GCW Zero 
	GDT.addPlatform({
		id: "6e28c3d0-f8ae-412e-acc7-2562fbdba4b5",
		name: "GCW Zero",
		company: "Game Consoles Worldwide",
		startAmount: 0.053,
		unitsSold: 0.081,
		licencePrize: 35000,
		published: "23/5/2",
		platformRetireDate: "25/2/3",
		marketKeyPoints: [{ date: "24/2/1", amount: 0.077 }, { date: "24/7/2", amount: 0.08 }],
		developmentCosts: 11000,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.9, 0.8],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/gcw_zero.png",
		events: null
	});

	// Adding Monon Color 
	GDT.addPlatform({
		id: "f440bcb9-6830-42b6-b9de-4eb03dfa4dfb",
		name: "Monon Color",
		company: "M&D",
		startAmount: 0.158,
		unitsSold: 0.242,
		licencePrize: 25000,
		published: "24/2/1",
		platformRetireDate: "24/8/4",
		marketKeyPoints: [{ date: "24/4/1", amount: 0.229 }, { date: "24/6/1", amount: 0.238 }],
		developmentCosts: 7E3,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/monon_color.png",
		events: null
	});

	// Adding Variety
	GDT.addPlatform({
		id: "d418bece-1045-4b2d-8ef6-730dacc5f3ce",
		name: "Variety",
		company: "VTech",
		startAmount: 0.015,
		unitsSold: 0.024,
		licencePrize: 2E3,
		published: "1/9/1",
		platformRetireDate: "2/4/3",
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/variety.png",
		events: null,
		marketKeyPoints: [{ date: "1/12/2", amount: 0.022 }, { date: "2/2/2", amount: 0.023 }],
	});

	// Adding Palmtex PVS
	GDT.addPlatform({
		id: "584d92f2-572a-485d-8e02-7e1a2ad03153",
		name: "Palmtex PVS",
		company: "Palmtex",
		startAmount: 0.005,
		unitsSold: 0.008,
		licencePrize: 2E3,
		published: "2/4/3",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/6/3", amount: 0.008 }, { date: "2/8/3", amount: 0.008 }],
		developmentCosts: 1E3,
		genreWeightings: [0.8, 0.9, 0.6, 0.6, 1, 0.9],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/palmtex_pvs.png",
		events: null
	});

	// Adding Digi Casse
	GDT.addPlatform({
		id: "12ca2066-cde5-4bf2-9c41-4eb5f7fcddb7",
		name: "Digi Casse",
		company: "Bandai",
		startAmount: 0.011,
		unitsSold: 0.016,
		licencePrize: 2E3,
		published: "2/3/3",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/5/4", amount: 0.015 }, { date: "2/8/2", amount: 0.016 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/digi_casse.png",
		events: null
	});

	// Adding Epoch Game Pocket Computer
	GDT.addPlatform({
		id: "1e228c8f-50fc-4492-b62a-f8c2c1bbca51",
		name: "Epoch Game Pocket Computer",
		company: "Epoch",
		startAmount: 0.007,
		unitsSold: 0.011,
		licencePrize: 2E3,
		published: "2/5/4",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/7/3", amount: 0.01 }, { date: "2/9/1", amount: 0.01 }],
		developmentCosts: 1E3,
		genreWeightings: [0.8, 0.6, 0.6, 0.6, 1, 1],
		audienceWeightings: [0.9, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/epoch_game_pocket_computer.png",
		events: null
	});

	// Adding IM-26 
	GDT.addPlatform({
		id: "93b4ee98-3887-4bb8-a909-2670f5ae1744",
		name: "IM-26",
		company: "Electronika",
		startAmount: 0.021,
		unitsSold: 0.032,
		licencePrize: 3E3,
		published: "3/5/4",
		platformRetireDate: "6/10/2",
		marketKeyPoints: [{ date: "3/12/3", amount: 0.03 }, { date: "5/7/4", amount: 0.031 }],
		developmentCosts: 1500,
		genreWeightings: [0.9, 0.6, 0.6, 1, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/im_26.png",
		events: null
	});

	// Adding Light Games
	GDT.addPlatform({
		id: "d9c975cd-0ce9-4831-8354-21c3ac961d0b",
		name: "Light Games",
		company: "Grandstand",
		startAmount: 0.009,
		unitsSold: 0.015,
		licencePrize: 2E3,
		published: "3/5/4",
		platformRetireDate: "5/7/2",
		marketKeyPoints: [{ date: "3/8/2", amount: 0.014 }, { date: "4/3/4", amount: 0.014 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/light_games.png",
		events: null
	});

	// Adding PreComputer 1000 
	GDT.addPlatform({
		id: "f3140c0f-ea5b-4a26-a215-ee38d2b833bf",
		name: "PreComputer 1000",
		company: "VTech",
		startAmount: 0.086,
		unitsSold: 0.132,
		licencePrize: 2E4,
		published: "3/7/3",
		platformRetireDate: "6/3/2",
		marketKeyPoints: [{ date: "4/1/2", amount: 0.125 }, { date: "5/2/2", amount: 0.13 }],
		developmentCosts: 11000,
		genreWeightings: [0.6, 0.6, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/precomputer_1000.png",
		events: null
	});

	// Adding Videopac+ G7400
	GDT.addPlatform({
		id: "d9f4ae4a-020c-4070-9442-dc33c68255c2",
		name: "Videopac+ G7400",
		company: "Philips",
		startAmount: 0.006,
		unitsSold: 0.009,
		licencePrize: 2E3,
		published: "2/1/3",
		platformRetireDate: "2/7/2",
		marketKeyPoints: [{ date: "2/3/2", amount: 0.008 }, { date: "2/5/1", amount: 0.008 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.8, 0.6, 0.8, 0.8, 0.9],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/videopac_g7400.png",
		events: null
	});

	// Adding My Vision
	GDT.addPlatform({
		id: "6d8c7407-575d-4fe2-83ca-0b45c17df65c",
		name: "My Vision",
		company: "Nichibutsu / Kanto Denshi",
		startAmount: 0.016,
		unitsSold: 0.024,
		licencePrize: 2E3,
		published: "1/11/4",
		platformRetireDate: "2/3/4",
		developmentCosts: 1E3,
		genreWeightings: [0.6, 0.6, 0.6, 0.6, 1, 1],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/my_vision.png",
		events: null
	});

	// Adding PV-1000
	GDT.addPlatform({
		id: "08416102-6e65-432e-bd29-d14d3a5b14a8",
		name: "PV-1000",
		company: "Casio",
		startAmount: 0.006,
		unitsSold: 0.01,
		licencePrize: 2E3,
		published: "2/2/1",
		platformRetireDate: "2/5/2",
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.7, 0.9],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/pv_1000.png",
		events: null
	});

	// Adding Game Boy Color
	GDT.addPlatform({
		id: "b7c3e291-4f8a-4d12-a5e6-1c9d0f3b7a82",
		name: "Game Boy Color",
		company: "Nintendo",
		startAmount: 1.039,
		unitsSold: 1.05,
		licencePrize: 90000,
		published: "10/7/4",
		platformRetireDate: "13/3/1",
		developmentCosts: 48000,
		genreWeightings: [1, 1, 1, 0.8, 0.8, 1],
		audienceWeightings: [1, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/game_boy_color.png",
		events: null
	});

	// Adding Neo Geo Pocket 
	GDT.addPlatform({
		id: "9e7d8b38-73de-46d0-abbe-9ace0a2ac507",
		name: "Neo Geo Pocket",
		company: "SNK",
		startAmount: 0.046,
		unitsSold: 0.071,
		licencePrize: 12E3,
		published: "10/7/4",
		platformRetireDate: "10/10/3",
		developmentCosts: 7000,
		genreWeightings: [1, 0.8, 0.8, 0.8, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/neo_geo_pocket.png",
		events: null
	});

	// Adding Cybiko 
	GDT.addPlatform({
		id: "cef12428-aff7-4a32-8880-8066c93f22ed",
		name: "Cybiko",
		company: "Cybiko Inc.",
		startAmount: 0.096,
		unitsSold: 0.148,
		licencePrize: 2E4,
		published: "11/5/3",
		platformRetireDate: "13/5/2",
		marketKeyPoints: [{ date: "11/10/2", amount: 0.14 }, { date: "12/12/2", amount: 0.146 }],
		developmentCosts: 11000,
		genreWeightings: [0.9, 0.7, 0.6, 0.8, 1, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/cybiko.png",
		events: null
	});


	// Adding 1292 Advanced Programmable Video System
	GDT.addPlatform({
		id: "6ed000d9-61c3-42b6-bf15-a627d019b16a",
		name: "1292 Advanced Programmable Video System",
		company: "Radofin",
		startAmount: 0.042,
		unitsSold: 0.043,
		licencePrize: 5E3,
		published: "0/1/1",
		platformRetireDate: "2/3/2",
		marketKeyPoints: [{ date: "0/6/3", amount: 0.042 }],
		developmentCosts: 2E3,
		genreWeightings: [1, 0.6, 0.6, 0.9, 1, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/1292_advanced_programmable_video_system.png",
		events: null
	});

	// Adding Cassette Vision
	GDT.addPlatform({
		id: "faf704cc-75f2-4017-9bb8-2b6d6a8f483b",
		name: "Cassette Vision",
		company: "Epoch",
		startAmount: 0.051,
		unitsSold: 0.079,
		licencePrize: 1E4,
		published: "0/9/3",
		platformRetireDate: "2/5/4",
		developmentCosts: 4500,
		genreWeightings: [1, 0.6, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/cassette_vision.png",
		events: null,
		marketKeyPoints: [{ date: "1/5/1", amount: 0.074 }, { date: "1/12/2", amount: 0.078 }],
	});


	// Adding Net Jet
	GDT.addPlatform({
		id: "3bd4abf1-ab07-43b5-b485-7ccec2fdbeaf",
		name: "Net Jet",
		company: "Tiger Electronics / Hasbro",
		startAmount: 0.083,
		unitsSold: 0.128,
		licencePrize: 11000,
		published: "17/9/4",
		platformRetireDate: "19/6/4",
		marketKeyPoints: [{ date: "18/11/1", amount: 0.121 }, { date: "19/2/2", amount: 0.126 }],
		developmentCosts: 4E3,
		genreWeightings: [1, 0.7, 0.6, 0.8, 0.8, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/net_jet.png",
		events: null
	});

	// Adding Steam Machines (2015)
	// Valve reused the plain "Steam Machine" name for the 2026 cube, which
	// carries it in this mod; the 2015 initiative gets the year suffix.
	GDT.addPlatform({
		id: "a2b76823-7b51-4a1c-bb88-a4f8df7094e3",
		name: "Steam Machines (2015)",
		company: "Valve",
		startAmount: 0.252,
		unitsSold: 0.388,
		licencePrize: 24E4,
		published: "24/8/1",
		platformRetireDate: "25/11/4",
		marketKeyPoints: [{ date: "24/11/4", amount: 0.366 }, { date: "25/4/1", amount: 0.381 }],
		developmentCosts: 65000,
		genreWeightings: [1, 1, 0.9, 0.9, 1, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/steam_machines_2015.png",
		events: null
	});

	// Adding Google Stadia
	// Cloud streaming service, no console: games run on Google's servers
	// (custom AMD GPU, 10.7 teraflops, 16 GB, up to 4K60) and stream to a
	// Chromecast Ultra, a Chrome browser or a phone. Published 26/12/4 =
	// 19 Nov 2019, the launch in 14 countries; retire 28/11/4 = 18 Jan 2023,
	// the day the servers went offline (shutdown announced 29 Sep 2022, all
	// purchases refunded). Google never published user or subscriber
	// numbers, so the row is Skip=Y in the TSV and the values are hand-set
	// between Steam Machines (2015) and Fire TV: 0.200 at launch, 0.330 when
	// the free tier opened (27/4/1 = 8 Apr 2020), 0.390 at the Cyberpunk
	// 2077 launch window (27/10/1), flat to 0.400 at the retire. TL 6 like
	// Xbox One X: the per-session GPU is above PS4 Pro class. No medium cap,
	// the library was full AAA ports. Costs are placeholders, rebalanceModCosts
	// prices the platform from unitsSold at runtime.
	GDT.addPlatform({
		id: "106bde11-b2e5-4c15-98a6-4e8b507c545a",
		name: "Google Stadia",
		company: "Google",
		startAmount: 0.2,
		unitsSold: 0.4,
		licencePrize: 7000,
		published: "26/12/4",
		platformRetireDate: "28/11/4",
		developmentCosts: 74000,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 0.9],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/google_stadia.png",
		events: null,
		marketKeyPoints: [
			{ date: "27/4/1", amount: 0.33 },   // Apr 2020: free tier opens, the audience widens beyond Founder's Edition buyers
			{ date: "27/10/1", amount: 0.39 }   // Dec 2020: Cyberpunk 2077 window, the service's high point, then linear to 0.4 at the retire
		]
	});

	// Adding iPod touch
	GDT.addPlatform({
		id: "5d1fa382-4c97-43e8-9b62-7e4a2d1c8f05",
		name: "iPod touch",
		company: "Apple",
		startAmount: 0.55,
		unitsSold: 1.8,
		licencePrize: 250000,
		published: "18/9/4",
		platformRetireDate: "28/7/4",
		developmentCosts: 130000,
		genreWeightings: [0.8, 0.7, 0.7, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/ipod_touch.png",
		events: null,
		marketKeyPoints: [
			{ date: "22/1/1", amount: 1.15 },
			{ date: "25/1/1", amount: 1.62 }
		]
	});

	// Adding Java ME Phones
	// The J2ME/MIDP feature phones. Published 11/10/1 = 11 Apr 2001, the day
	// Nextel shipped the Motorola i85s, the first J2ME handset actually sold;
	// the Siemens SL45i followed in Aug 2001 as the first internationally
	// released one. Mass market from the Nokia 3410 (2002), colour MIDP 2.0
	// handsets from 2003 to 2005 (6230i image 14/10/2 = 28 Feb 2005, TL 2 in
	// platformUpgrades.js), the Series 40 peak years around the Nokia 6300
	// (17/6/3 = Jan 2007, no publicly documented release day, so the 1st is
	// used), then the smartphone takeover. Retire 24/1/1 = 17 Jul
	// 2014, the Microsoft memo that ended Asha and Series 40 development.
	// Phone row: Skip=Y in the TSV, values hand-set like the other phones
	// (below iPod touch / Windows Phone at the start, above them at the 2008
	// peak, never above the era's consoles).
	GDT.addPlatform({
		id: "d537b560-a342-4e5d-9de3-b0b360b19462",
		name: "Java ME Phones",
		company: "Sun Microsystems / Nokia",
		startAmount: 0.3,
		unitsSold: 2,
		licencePrize: 180000,
		published: "11/10/1",
		platformRetireDate: "24/1/1",
		developmentCosts: 46000,
		genreWeightings: [0.8, 0.7, 0.8, 0.7, 0.7, 1],
		audienceWeightings: [1, 1, 0.7],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/java_me_phones.png",
		imageUriDates: [
			{ date: "14/10/2", uri: allconsoles2026_modPath + "/images/platforms/superb/nokia_6230i.png" },
			{ date: "17/6/3", uri: allconsoles2026_modPath + "/images/platforms/superb/nokia_6300.png" }
		],
		events: null,
		marketKeyPoints: [
			{ date: "13/5/4", amount: 0.9 },  // Jan 2004: colour MIDP 2.0 handsets, operator portals everywhere
			{ date: "18/12/3", amount: 1.85 }, // Jun 2008: the Series 40 peak, Gameloft and EA Mobile at full size
			{ date: "20/2/3", amount: 1.97 }   // Jun 2011: three billion handsets, then linear to 2.0 at the Jul 2014 retire
		]
	});

	// Adding Windows Phone
	// Windows Phone 7 launched 21 Oct 2010 in Europe and Asia (US 8 Nov).
	// Microsoft ended development on 8 Oct 2017; Windows 10 Mobile support ran
	// to Dec 2019. Just over 100 million devices sold (Lumia 96.6 million plus
	// Samsung, HTC and LG), the same count as the iPod touch, and like it the
	// values are hand-set below the generator's S-tier numbers (copy_paste
	// 2.154/3.314): a third mobile platform in the shadow of iPhone and
	// Android with a small games catalog. Keypoints follow the Lumia years:
	// growth from 2013, a plateau in 2015, flat to the retire.
	GDT.addPlatform({
		id: "a4ca3676-f9db-4f8f-bbe4-395f4726764e",
		name: "Windows Phone",
		company: "Microsoft",
		startAmount: 0.55,
		unitsSold: 1.8,
		licencePrize: 250000,
		published: "19/11/1",
		platformRetireDate: "25/7/4",
		developmentCosts: 130000,
		genreWeightings: [0.8, 0.7, 0.7, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.9],
		techLevel: 4,
		iconUri: allconsoles2026_modPath + "/images/platforms/windows_phone.png",
		events: null,
		marketKeyPoints: [
			{ date: "23/1/1", amount: 1.35 },  // mid 2013: Lumia 520 era, the platform's best years begin
			{ date: "24/6/1", amount: 1.75 }   // mid 2015: last growth before the Lumia write-down, then linear to 1.8 at the 2017 retire
		]
	});

	// Adding Didj
	GDT.addPlatform({
		id: "469f11cc-c3dc-4ebf-8133-85af76eff2c9",
		name: "Didj",
		company: "LeapFrog",
		startAmount: 0.172,
		unitsSold: 0.264,
		licencePrize: 1E5,
		published: "19/1/3",
		platformRetireDate: "19/11/2",
		marketKeyPoints: [{ date: "19/4/1", amount: 0.249 }, { date: "19/6/4", amount: 0.259 }],
		developmentCosts: 4E4,
		genreWeightings: [0.8, 0.7, 0.6, 0.7, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/leapster_didj.png",
		events: null
	});

	// Adding Etch A Sketch Animator 2000
	GDT.addPlatform({
		id: "6dbeff44-c833-417f-97b2-eaba81dffa79",
		name: "Etch A Sketch Animator 2000",
		company: "Ohio Art",
		startAmount: 0.01,
		unitsSold: 0.015,
		licencePrize: 2E3,
		published: "3/5/3",
		platformRetireDate: "5/5/3",
		marketKeyPoints: [{ date: "3/8/1", amount: 0.014 }, { date: "4/2/2", amount: 0.014 }],
		developmentCosts: 1E3,
		genreWeightings: [0.7, 0.6, 0.6, 1, 0.6, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/etch_a_sketch_animator_2000.png",
		events: null
	});

	// Adding Colorvision
	GDT.addPlatform({
		id: "eae88c06-097e-4afa-82ab-2e3ea4a89ec2",
		name: "Colorvision",
		company: "Romtec",
		startAmount: 0.007,
		unitsSold: 0.011,
		licencePrize: 2E3,
		published: "2/3/2",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/5/4", amount: 0.01 }, { date: "2/8/1", amount: 0.011 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/colorvision.png",
		events: null
	});

	// Adding TurboExpress 
	GDT.addPlatform({
		id: "f6399a17-e5e3-4740-af1c-0a0e96399816",
		name: "TurboExpress",
		company: "NEC",
		startAmount: 0.116,
		unitsSold: 0.179,
		licencePrize: 4E4,
		published: "5/4/3",
		platformRetireDate: "7/2/4",
		marketKeyPoints: [{ date: "6/2/2", amount: 0.169 }, { date: "6/7/3", amount: 0.176 }],
		developmentCosts: 2E4,
		genreWeightings: [1, 0.8, 0.8, 0.7, 0.7, 0.9],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/turboexpress.png",
		events: null
	});

	// Adding Pro Screen
	GDT.addPlatform({
		id: "37c85d9a-5cd7-41ea-a8c1-13ddac957651",
		name: "Pro Screen",
		company: "VTech",
		startAmount: 0.007,
		unitsSold: 0.011,
		licencePrize: 2E3,
		published: "2/3/2",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/5/4", amount: 0.011 }, { date: "2/8/1", amount: 0.011 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/pro_screen.png",
		events: null
	});

	// Adding Commodore 16
	GDT.addPlatform({
		id: "b3a7c9e1-4d5f-6b82-9e0a-f1c3d7a5b8e2",
		name: "Commodore 16",
		company: "Commodore",
		startAmount: 0.077,
		unitsSold: 0.118,
		licencePrize: 14000,
		published: "2/4/4",
		platformRetireDate: "2/11/2",
		marketKeyPoints: [{ date: "2/6/4", amount: 0.111 }, { date: "2/8/4", amount: 0.116 }],
		developmentCosts: 7E3,
		genreWeightings: [0.9, 0.8, 0.7, 0.8, 0.8, 0.8],
		audienceWeightings: [0.9, 0.9, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/commodore_16.png",
		events: null
	});

	// Adding Playdate
	GDT.addPlatform({
		id: "a0e6b7ff-ba11-4d2d-afe5-545a59e477e7",
		name: "Playdate",
		company: "Panic",
		startAmount: 0.173,
		unitsSold: 0.266,
		licencePrize: 7E4,
		published: "28/7/2",
		platformRetireDate: "260/12/4",
		developmentCosts: 15000,
		genreWeightings: [0.9, 0.9, 0.8, 0.7, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/playdate.png",
		events: null,
		marketKeyPoints: [{ date: "29/10/2", amount: 0.251 }, { date: "31/1/2", amount: 0.261 }, { date: "35/1/1", amount: 0.266 }],
	});


	// Adding Neo Geo Pocket Color
	GDT.addPlatform({
		id: "4a339950-5615-4046-ac20-a583d16dcf83",
		name: "Neo Geo Pocket Color",
		company: "SNK",
		startAmount: 0.167,
		unitsSold: 0.257,
		licencePrize: 35E3,
		published: "10/10/3",
		platformRetireDate: "11/12/3",
		marketKeyPoints: [{ date: "11/4/1", amount: 0.243 }, { date: "11/7/4", amount: 0.253 }],
		developmentCosts: 25E3,
		genreWeightings: [1, 0.8, 0.9, 0.8, 0.9, 1],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/neo_geo_pocket_color.png",
		events: null
	});

	// Adding Tomy Tutor
	GDT.addPlatform({
		id: "dcb10cbf-4852-488e-9f87-46f1cabfdc8b",
		name: "Tomy Tutor",
		company: "Tomy",
		startAmount: 0.02,
		unitsSold: 0.031,
		licencePrize: 2E3,
		published: "1/6/1",
		platformRetireDate: "2/7/4",
		marketKeyPoints: [{ date: "1/12/1", amount: 0.029 }, { date: "2/3/4", amount: 0.031 }],
		developmentCosts: 1E3,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.6, 1],
		audienceWeightings: [1, 0.9, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/tomy_tutor.png",
		events: null
	});

	// Adding Watara Supervision
	GDT.addPlatform({
		id: "780adb1b-4de5-4bc8-9bc5-64a423e2083f",
		name: "Watara Supervision",
		company: "Watara",
		startAmount: 0.071,
		unitsSold: 0.109,
		licencePrize: 2E4,
		published: "6/2/4",
		platformRetireDate: "8/11/2",
		marketKeyPoints: [{ date: "6/9/4", amount: 0.103 }, { date: "7/5/1", amount: 0.107 }],
		developmentCosts: 11000,
		genreWeightings: [1, 0.6, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/watara_supervision.png",
		events: null
	});

	// Adding Amiga
	GDT.addPlatform({
		id: "f088d1eb-c2d6-410c-b348-7ed9bf958c8f",
		name: "Amiga",
		company: "Commodore",
		startAmount: 0.156,
		unitsSold: 0.24,
		licencePrize: 50000,
		published: "2/9/3",
		platformRetireDate: "6/5/3",
		marketKeyPoints: [{ date: "3/4/4", amount: 0.227 }, { date: "4/1/4", amount: 0.236 }],
		developmentCosts: 24000,
		genreWeightings: [1, 0.9, 0.9, 1, 1, 0.9],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/amiga.png",
		events: null
	});


	// Adding VIC-20
	GDT.addPlatform({
		id: "8a5eed14-7441-4a75-9fa7-bb247218e627",
		name: "VIC-20",
		company: "Commodore",
		startAmount: 0.119,
		unitsSold: 0.183,
		licencePrize: 18000,
		published: "0/7/4", // US launch, May 1981; the Japanese VIC-1001 shipped in autumn 1980
		platformRetireDate: "2/7/3",
		marketKeyPoints: [{ date: "1/4/4", amount: 0.172 }, { date: "2/1/3", amount: 0.18 }],
		developmentCosts: 8E3,
		genreWeightings: [1, 0.8, 0.6, 0.7, 0.7, 0.8],
		audienceWeightings: [0.9, 0.9, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/vic_20.png",
		events: null
	});

	// Adding Evercade Series
	GDT.addPlatform({
		id: "615c65ca-403f-4359-84bf-dfe5175ccf54",
		name: "Evercade Series",
		company: "Blaze Entertainment",
		startAmount: 0.3,
		unitsSold: 0.462,
		licencePrize: 13E4,
		published: "27/5/1",
		platformRetireDate: "260/12/4",
		developmentCosts: 3E4,
		genreWeightings: [1, 0.9, 0.9, 0.8, 0.8, 1],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/evercade_series.png",
		events: null,
		marketKeyPoints: [{ date: "28/11/1", amount: 0.436 }, { date: "30/2/1", amount: 0.454 }, { date: "35/1/1", amount: 0.462 }],
	});


	// Adding MSX
	GDT.addPlatform({
		id: "c8e2b9d1-5f4c-8a3d-e7b6-f1c9d2a4e8f5",
		name: "MSX",
		company: "ASCII Corporation",
		startAmount: 0.134,
		unitsSold: 0.206,
		licencePrize: 4E4,
		published: "2/2/2",
		platformRetireDate: "7/2/1",
		marketKeyPoints: [{ date: "2/12/3", amount: 0.194 }, { date: "3/7/4", amount: 0.202 }],
		developmentCosts: 18000,
		genreWeightings: [1, 1, 1, 0.9, 0.9, 0.9],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/msx.png",
		imageUriDates: [
			{ date: "2/10/1", uri: allconsoles2026_modPath + "/images/platforms/superb/msx2.png" }
		],
		events: null
	});

	// NES Classic Edition and Sega Genesis Mini: compilation events in retroCompilations.js.

	// Adding Lenovo Legion Go
	GDT.addPlatform({
		id: "d4f1e8a9-b3c5-6e7d-c9f2-a8b5e2d1c7f3",
		name: "Lenovo Legion Go",
		company: "Lenovo",
		startAmount: 0.555,
		unitsSold: 0.854,
		licencePrize: 53E4,
		published: "29/4/3",
		platformRetireDate: "260/12/4",
		developmentCosts: 11E4,
		genreWeightings: [1, 1, 1, 0.9, 0.9, 0.8],
		audienceWeightings: [0.8, 1, 1],
		techLevel: 7,
		iconUri: allconsoles2026_modPath + "/images/platforms/lenovo_legion_go.png",
		events: null,
		marketKeyPoints: [{ date: "30/7/3", amount: 0.806 }, { date: "31/10/3", amount: 0.839 }, { date: "35/1/1", amount: 0.854 }],
		imageUriDates: [
			{ date: "30/3/3", uri: allconsoles2026_modPath + "/images/platforms/superb/legion_go_2.png" }
		]
	});


	// Adding Nex Playground
	// Nex Team's camera console: a 76 mm cube that tracks the players' bodies,
	// with a remote for the menus and no game controllers (Android-based, Amlogic
	// A311D2 with a Mali-G52, the same class as the Fire TV Cube). Released
	// December 2023; the day, the 1st, comes from a single review. Lifetime
	// sales PROJECTED at 2.5M: one million was reached in March 2026, over
	// 650,000 of them in 2025. Still on sale, so it never retires.
	GDT.addPlatform({
		id: "54fb4b05-32cf-4c66-b251-a776b3a1d007",
		name: "Nex Playground",
		company: "Nex",
		startAmount: 0.717,
		unitsSold: 1.103,
		licencePrize: 5E5,
		published: "29/5/1",
		platformRetireDate: "260/12/4",
		developmentCosts: 6E4,
		genreWeightings: [0.9, 0.7, 0.6, 0.9, 0.6, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/nex_playground.png",
		events: null,
		marketKeyPoints: [{ date: "30/8/1", amount: 1.041 }, { date: "31/11/1", amount: 1.084 }, { date: "35/1/1", amount: 1.103 }],
	});


	// Adding Oculus Go
	GDT.addPlatform({
		id: "a3c5d8e2-f7b1-4a9c-d6e8-c2f9e4b1a7d5",
		name: "Oculus Go",
		company: "Meta",
		startAmount: 0.435,
		unitsSold: 0.669,
		licencePrize: 57E4,
		published: "25/12/2",
		platformRetireDate: "27/5/4",
		marketKeyPoints: [{ date: "26/5/3", amount: 0.631 }, { date: "26/10/4", amount: 0.657 }],
		developmentCosts: 14E4,
		genreWeightings: [0.9, 0.9, 0.7, 1, 0.7, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 5,
		iconUri: allconsoles2026_modPath + "/images/platforms/oculus_go.png",
		events: null
	});


	// Adding Leapster
	GDT.addPlatform({
		id: "b5d7e8f1-c4a9-4e2b-d9f6-a7c3e1b5d8f2",
		name: "Leapster",
		company: "LeapFrog",
		startAmount: 0.397,
		unitsSold: 0.61,
		licencePrize: 13E4,
		published: "13/5/1",
		platformRetireDate: "25/11/4",
		marketKeyPoints: [{ date: "16/11/4", amount: 0.576 }, { date: "19/2/1", amount: 0.6 }],
		developmentCosts: 65000,
		genreWeightings: [0.8, 0.7, 0.6, 0.8, 0.7, 1],
		audienceWeightings: [1, 0.7, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/leapster.png",
		imageUriDates: [
			{ date: "19/1/1", uri: allconsoles2026_modPath + "/images/platforms/superb/leapster_2.png" }
		],
		events: null
	});

	// Adding Oculus Quest
	GDT.addPlatform({
		id: "b2a819df-8e0f-431e-b851-f76ea1bc7d9a",
		name: "Oculus Quest",
		company: "Meta",
		startAmount: 0.405,
		unitsSold: 0.623,
		licencePrize: 57E4,
		published: "26/8/4",
		platformRetireDate: "27/8/2",
		marketKeyPoints: [{ date: "26/12/2", amount: 0.588 }, { date: "27/3/4", amount: 0.612 }],
		developmentCosts: 14E4,
		genreWeightings: [1, 0.9, 0.7, 1, 0.6, 1],
		audienceWeightings: [0.8, 1, 0.9],
		techLevel: 6,
		iconUri: allconsoles2026_modPath + "/images/platforms/oculus_quest.png",
		events: null
	});

	// Adding Sega Pico
	GDT.addPlatform({
		id: "d9e43152-71c1-4b13-81ef-e794dc2a3c75",
		name: "Sega Pico",
		company: "Sega",
		startAmount: 0.124,
		unitsSold: 0.19,
		licencePrize: 55000,
		published: "6/11/1",
		platformRetireDate: "10/2/2",
		marketKeyPoints: [{ date: "7/6/4", amount: 0.18 }, { date: "8/11/2", amount: 0.187 }],
		developmentCosts: 3E4,
		genreWeightings: [0.6, 0.9, 0.6, 0.8, 0.6, 1],
		audienceWeightings: [1, 0.8, 0.6],
		techLevel: 3,
		iconUri: allconsoles2026_modPath + "/images/platforms/sega_pico.png",
		events: null
	});

	// Adding Atari 8-bit computers
	GDT.addPlatform({
		id: "a31f749d-6458-47bc-ad3b-15b9c2be0b4a",
		name: "Atari 8-bit computers",
		company: "Atari",
		startAmount: 0.149,
		unitsSold: 0.205,
		licencePrize: 3E4,
		published: "0/1/1",
		platformRetireDate: "6/2/4",
		developmentCosts: 12000,
		genreWeightings: [1, 0.9, 0.9, 0.9, 0.9, 0.8],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/atari_8_bit_computers.png",
		imageUriDates: [
			{ date: "2/8/3", uri: allconsoles2026_modPath + "/images/platforms/superb/atari_130xe.png" }
		],
		events: null,
		marketKeyPoints: [{ date: "1/3/4", amount: 0.193 }, { date: "2/6/3", amount: 0.201 }],
	});

	// Adding IBM PC
	GDT.addPlatform({
		id: "b1c2d3e4-5f67-4a89-b012-c34d56e78901",
		name: "IBM PC",
		company: "IBM",
		// 63% of maxUnits instead of the standard 65%: lower start for gameplay
		// balance (spreadsheet value), the platform is the most attractive
		// development target of the era. Linear to unitsSold at the 8/3/4
		// retire (Windows 95 hand-over).
		startAmount: 0.187,
		unitsSold: 0.288,
		licencePrize: 35000,
		published: "0/10/1",
		platformRetireDate: "8/3/4",
		marketKeyPoints: [{ date: "2/3/4", amount: 0.271 }, { date: "3/1/4", amount: 0.283 }],
		developmentCosts: 15000,
		genreWeightings: [1, 1, 1, 1, 1, 0.7],
		audienceWeightings: [0.7, 1, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/ibm_pc.png",
		events: null
	});

	// Adding Amstrad CPC
	GDT.addPlatform({
		id: "f8b7de02-1a42-491c-b265-51dc8e91f13b",
		name: "Amstrad CPC",
		company: "Amstrad",
		startAmount: 0.118,
		unitsSold: 0.182,
		licencePrize: 3E4,
		published: "2/5/1",
		platformRetireDate: "5/2/3",
		marketKeyPoints: [{ date: "2/12/4", amount: 0.172 }, { date: "3/6/2", amount: 0.179 }],
		developmentCosts: 15000,
		genreWeightings: [1, 0.9, 0.8, 0.9, 0.9, 0.8],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/amstrad_cpc.png",
		events: null
	});

	// Adding Amstrad PCW
	GDT.addPlatform({
		id: "d4e8f2a6-7b19-4c35-a8d1-e5f9c3b7a2d6",
		name: "Amstrad PCW",
		company: "Amstrad",
		startAmount: 0.09,
		unitsSold: 0.138,
		licencePrize: 35000,
		published: "2/10/1",
		platformRetireDate: "10/9/2",
		marketKeyPoints: [{ date: "3/6/2", amount: 0.13 }, { date: "5/1/4", amount: 0.135 }],
		developmentCosts: 15000,
		genreWeightings: [0.7, 0.9, 0.6, 0.8, 0.9, 0.6],
		audienceWeightings: [0.6, 0.7, 1],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/amstrad_pcw.png",
		events: null
	});

	// Adding TI-99/4A
	GDT.addPlatform({
		id: "cdec924b-610d-4bd9-9060-1e5f8f01c4a0",
		name: "TI-99/4A",
		company: "Texas Instruments",
		startAmount: 0.113,
		unitsSold: 0.174,
		licencePrize: 3E4,
		published: "0/8/2",
		platformRetireDate: "2/2/3",
		developmentCosts: 12000,
		genreWeightings: [1, 0.8, 0.7, 0.8, 0.8, 0.8],
		audienceWeightings: [0.9, 1, 0.8],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/ti_99_4a.png",
		events: null,
		marketKeyPoints: [{ date: "1/2/1", amount: 0.164 }, { date: "1/8/1", amount: 0.171 }],
	});

	// Adding Commodore 128
	GDT.addPlatform({
		id: "2d22b845-a4b5-4f46-9e67-d861dffc5d5e",
		name: "Commodore 128",
		company: "Commodore",
		startAmount: 0.094,
		unitsSold: 0.144,
		licencePrize: 35000,
		published: "2/9/3",
		platformRetireDate: "4/5/1",
		marketKeyPoints: [{ date: "3/2/4", amount: 0.136 }, { date: "3/6/2", amount: 0.141 }],
		developmentCosts: 17000,
		genreWeightings: [1, 0.9, 0.9, 0.9, 0.9, 0.8],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/commodore_128.png",
		events: null
	});

	// Adding Pokémon mini
	GDT.addPlatform({
		id: "e501a3cf-e837-4d6f-997e-11ec2b01267b",
		name: "Pokémon mini",
		company: "Nintendo",
		startAmount: 0.158,
		unitsSold: 0.244,
		licencePrize: 45000,
		published: "11/12/4",
		platformRetireDate: "13/2/1",
		marketKeyPoints: [{ date: "12/8/3", amount: 0.23 }, { date: "12/12/3", amount: 0.239 }],
		developmentCosts: 25000,
		genreWeightings: [0.9, 0.6, 0.6, 0.7, 0.8, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/pokemon_mini.png",
		events: null
	});

	// Adding GameKing
	GDT.addPlatform({
		id: "b9c0d16b-1662-43bb-8a7e-ccac4edb2905",
		name: "GameKing",
		company: "Timetop",
		startAmount: 0.183,
		unitsSold: 0.282,
		licencePrize: 25000,
		published: "13/8/1",
		platformRetireDate: "17/6/3",
		marketKeyPoints: [{ date: "15/4/4", amount: 0.266 }, { date: "16/10/1", amount: 0.277 }],
		developmentCosts: 12000,
		genreWeightings: [1, 0.6, 0.6, 0.6, 0.7, 1],
		audienceWeightings: [1, 1, 0.6],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/gameking.png",
		events: null
	});

	// Adding ZX81
	GDT.addPlatform({
		id: "6af1d994-3a56-4c48-89c0-9d04fc4da2bf",
		name: "ZX81",
		company: "Sinclair Research",
		startAmount: 0.081,
		unitsSold: 0.125,
		licencePrize: 18000,
		published: "0/6/3",
		platformRetireDate: "2/5/3",
		marketKeyPoints: [{ date: "1/2/4", amount: 0.118 }, { date: "1/10/4", amount: 0.123 }],
		developmentCosts: 8E3,
		genreWeightings: [0.9, 0.9, 0.7, 0.8, 0.8, 0.9],
		audienceWeightings: [0.8, 0.9, 0.8],
		techLevel: 1,
		iconUri: allconsoles2026_modPath + "/images/platforms/zx81.png",
		events: null
	});

	// Adding BBC Micro
	// Acorn / BBC, launched 1 Dec 1981
	GDT.addPlatform({
		id: "a3c7e9f1-2b4d-4a6c-8e01-5f7b9d2c4e8a",
		name: "BBC Micro",
		company: "Acorn / BBC",
		startAmount: 0.086,
		unitsSold: 0.132,
		licencePrize: 20000,
		published: "0/12/2",
		platformRetireDate: "6/10/2",
		marketKeyPoints: [{ date: "2/4/4", amount: 0.125 }, { date: "3/2/4", amount: 0.13 }],
		developmentCosts: 9000,
		genreWeightings: [1, 0.9, 0.8, 1.0, 0.9, 0.8],
		audienceWeightings: [0.9, 1, 0.9],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/bbc_micro.png",
		events: null
	});


	// Adding Vii
	GDT.addPlatform({
		id: "7e2b4f59-3c1a-4d8e-b627-9f5a2c8e1d4b",
		name: "Vii",
		company: "JungleTac",
		startAmount: 0.146,
		unitsSold: 0.224,
		licencePrize: 65000,
		published: "18/10/1",
		platformRetireDate: "19/12/1",
		marketKeyPoints: [{ date: "19/1/4", amount: 0.212 }, { date: "19/5/3", amount: 0.221 }],
		developmentCosts: 25000,
		genreWeightings: [1, 0.7, 0.6, 1, 0.6, 1.0],
		audienceWeightings: [1.0, 1, 0.6],
		techLevel: 2,
		iconUri: allconsoles2026_modPath + "/images/platforms/vii.png",
		events: null
	});

})();
