// ******************************************************************************************
// FILE: topics.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// REQUIRED FIELDS:
//   id, name, genreWeightings[6], audienceWeightings[3]  — min 0.6 per value
//
// OPTIONAL IMAGE FIELDS:
//   iconUrl      — shown WITHOUT TAG mod active
//   tagIconUrl   — shown WITH TAG mod (topic picker popup, wide/landscape format)
//   tagIconSqUrl — shown WITH TAG mod (notification sidebar icon, square format)
//                  Place files in images/topics/tag/ and images/topics/tag-sq/
//                  The hook in code_after.js picks these up automatically.
//
// GENRE WEIGHTINGS [Action, Adventure, RPG, Simulation, Strategy, Casual]  min 0.6
// AUDIENCE WEIGHTINGS [Young, Everyone, Mature]  min 0.6
//
// EXAMPLE:
// {
//     id: "ac-MyTopic", name: "My Topic",
//     iconUrl:      allconsoles2026_modPath + "/images/topics/mytopic.png",
//     tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/mytopic.png",
//     tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/mytopic-sq.png",
//     genreWeightings:    [0.8, 0.7, 0.6, 0.7, 0.6, 0.9],
//     audienceWeightings: [0.9, 1.0, 0.6]
// },
// ******************************************************************************************

GDT.addTopics([

    // ── Add topics below this line ─────────────────────────────────────────
    // The first six topics were stricter than the game's own (1.3 genres at 1.0 against 2.1, mean genre weight 0.78
    // against 0.82), and in the statistics players hit a perfect genre in 61 %
    // of their games with them against 82 % with the game's topics. Each now
    // has two genres at 1.0 (Mining already had them and is unchanged), with
    // the genres real games of the theme use; Dinosaurs takes Action, which
    // players picked most.

    {
        id: "ac-Dinosaurs",
        name: "Dinosaurs",
        iconUrl: allconsoles2026_modPath + "/images/topics/dino_topic.png",
        tagIconUrl: allconsoles2026_modPath + "/images/topics/tag/Dino_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/Dino_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [1.0, 1.0, 0.7, 0.9, 0.6, 0.8],
        //                Young  Everyone  Mature
        audienceWeightings: [1.0, 1.0, 0.7]
    },

    {
        id: "ac-Theme Park",
        name: "Theme Park",
        iconUrl: allconsoles2026_modPath + "/images/topics/themepark_topic.png",
        tagIconUrl: allconsoles2026_modPath + "/images/topics/tag/themepark_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/themepark_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.6, 0.7, 0.6, 1.0, 1.0, 0.9],
        //                Young  Everyone  Mature
        audienceWeightings: [1.0, 1.0, 0.6]
    },

    {
        id: "ac-Deep Sea",
        name: "Deep Sea",
        iconUrl: allconsoles2026_modPath + "/images/topics/deepsea_topic.png",
        tagIconUrl: allconsoles2026_modPath + "/images/topics/tag/deepsea_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/deepsea_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.8, 1.0, 0.6, 1.0, 0.7, 0.8],
        //                Young  Everyone  Mature
        audienceWeightings: [0.9, 1.0, 0.9]
    },

    {
        id: "ac-Mining",
        name: "Mining",
        iconUrl:      allconsoles2026_modPath + "/images/topics/mining_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/mining_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/mining_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.8, 1.0, 0.7, 1.0, 0.9, 0.9],
        //                Young  Everyone  Mature
        audienceWeightings: [1.0, 1.0, 0.7]
    },

    {
        id: "ac-Toys",
        name: "Toys",
        iconUrl:      allconsoles2026_modPath + "/images/topics/toys_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/toys_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/toys_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.9, 1.0, 0.6, 0.7, 0.8, 1.0],
        //                Young  Everyone  Mature
        audienceWeightings: [1.0, 0.9, 0.6]
    },

    {
        id: "ac-Factory",
        name: "Factory",
        iconUrl:      allconsoles2026_modPath + "/images/topics/factory_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/factory_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/factory_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.7, 0.7, 0.6, 1.0, 1.0, 0.8],
        //                Young  Everyone  Mature
        audienceWeightings: [0.8, 1.0, 0.9]
    },

    // Image sources for Dragons, Mecha and Survival (2026-10-12). A topic
    // without the image fields gets vanilla's generic topic image and TAG's
    // generic.png; a path to a missing file would show a broken image.
    //
    // Dragons images: the icon is the dragon of the Welsh flag (public domain),
    // the TAG pictures the Ljubljana Dragon Bridge statue (Wikimedia Commons,
    // "Dragon on the Dragon Bridge in Ljubljana-2989642.jpg", CC0).
    // Survival images: the icon is drawn; the TAG pictures are Bear Grylls
    // before a Man vs. Wild shoot in Alaska (Wikimedia Commons,
    // "Bear Grylls 2.jpg", Kalei Brooks, Alaska National Guard, public domain).
    // Mecha images: the icon is drawn; the TAG pictures are KURATAS at Maker
    // Faire Tokyo 2012 by Kazuyoshi Kato (Wikimedia Commons, CC BY 2.0). The
    // licence requires a credit, which is a line on the Mod Guide's welcome page.

    {
        id: "ac-Dragons",
        name: "Dragons",
        iconUrl:      allconsoles2026_modPath + "/images/topics/dragons_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/dragons_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/dragons_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.9, 1.0, 1.0, 0.7, 0.7, 0.6],
        //                Young  Everyone  Mature
        audienceWeightings: [0.9, 1.0, 0.8]
    },

    {
        id: "ac-Mecha",
        name: "Mecha",
        iconUrl:      allconsoles2026_modPath + "/images/topics/mecha_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/mecha_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/mecha_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [1.0, 0.7, 0.7, 0.9, 0.9, 0.6],
        //                Young  Everyone  Mature
        audienceWeightings: [0.8, 1.0, 0.8]
    },

    {
        id: "ac-Survival",
        name: "Survival",
        iconUrl:      allconsoles2026_modPath + "/images/topics/survival_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/survival_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/survival_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.9, 1.0, 0.8, 1.0, 0.7, 0.6],
        //                Young  Everyone  Mature
        audienceWeightings: [0.7, 0.9, 1.0]
    },

    // Monster Taming, Card Games and Fishing. Each gives combinations few of the other 75 topics give: of those, only 2
    // have Strategy and Casual both at 1.0, 5 have RPG with Young, 5 Strategy
    // with Young, 5 RPG with Strategy, and 6 Casual with Everyone. Fishing is
    // the sibling of the game's Hunting. A topic without an image field shows
    // the generic image there until its picture is made.
    // Fishing TAG pictures: Winslow Homer, "Jumping Trout" (1889, watercolour,
    // Brooklyn Museum; Wikimedia Commons "Winslow Homer - Jumping Trout
    // (1889).jpg", public domain), cropped to the trout and the red fly.
    // Card Games TAG pictures: hanafuda laid out for koi-koi on a red cushion
    // (Wikimedia Commons, "Hanafuda Koi-Koi Setup 1.jpg", photo by Marcus
    // Richert, CC BY 2.0; the cards are homemade after Louie Mantia, Jr.'s
    // hanafuda designs, CC BY-SA 4.0), so the two pictures are CC BY-SA 4.0
    // too. Both licences require a credit: a line on the Mod Guide's welcome
    // page. Card Games icon: drawn (a fan of four hanafuda: maple, cherry
    // with the curtain, crane with the sun, the full moon), no source picture.
    // Fishing icon: drawn (Gripsholm Castle on Lake Malaren with a brown trout
    // leaping in front, hooked on a fly); Commons photos of the castle were
    // only a reference for the drawing.
    // Monster Taming TAG pictures: a frill-necked lizard with its frill open,
    // Kakadu, Australia (Wikimedia Commons, "Frill-necked Lizard (Chlamydosaurus
    // kingii) (8692607976).jpg", photo by Matt from Melbourne, Australia,
    // CC BY 2.0); credited on the Mod Guide's welcome page. Monster Taming
    // icon: drawn (the lizard on a termite mound, frill spread and mouth open,
    // with a trainer in outback clothes behind it pointing to call the attack,
    // in an evening outback scene), no source picture; the drawing code is in
    // output/monster-icon-polish-v1.

    {
        id: "ac-Monster Taming",
        name: "Monster Taming",
        iconUrl: allconsoles2026_modPath + "/images/topics/monstertaming_topic.png",
        tagIconUrl: allconsoles2026_modPath + "/images/topics/tag/monstertaming_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/monstertaming_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.8, 0.9, 1.0, 0.8, 1.0, 0.7],
        //                Young  Everyone  Mature
        audienceWeightings: [1.0, 1.0, 0.7]
    },

    {
        id: "ac-Card Games",
        name: "Card Games",
        iconUrl:      allconsoles2026_modPath + "/images/topics/cardgames_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/cardgames_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/cardgames_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.6, 0.7, 0.9, 0.6, 1.0, 1.0],
        //                Young  Everyone  Mature
        audienceWeightings: [0.9, 1.0, 0.8]
    },

    {
        id: "ac-Fishing",
        name: "Fishing",
        iconUrl:      allconsoles2026_modPath + "/images/topics/fishing_topic.png",
        tagIconUrl:   allconsoles2026_modPath + "/images/topics/tag/fishing_tag_topic.png",
        tagIconSqUrl: allconsoles2026_modPath + "/images/topics/tag-sq/fishing_tag_topic_sq.png",
        //                  Action  Adv    RPG    Sim    Strat  Casual
        genreWeightings: [0.8, 0.9, 0.7, 1.0, 0.6, 1.0],
        //                Young  Everyone  Mature
        audienceWeightings: [0.9, 1.0, 0.8]
    },

]);

// ── Localized names ─────────────────────────────────────────────────────────
// Vanilla localizes its own topic names once at load ("Fantasy".localize("game
// topic")). The mod's names get the same treatment at mod.allLoaded: the files
// run in download order, so translations.js may not have registered its table
// when this file runs. The name is replaced on the topic object itself because
// vanilla's topic picker selects a topic by its displayed name. acNameEn keeps
// the English name for rival entries saved before the names were localized
// (rivals.js _topicByName).
(function () {
    var NAMES = {
        "ac-Dinosaurs": "Dinosaurs",
        "ac-Theme Park": "Theme Park",
        "ac-Deep Sea": "Deep Sea",
        "ac-Mining": "Mining",
        "ac-Toys": "Toys",
        "ac-Factory": "Factory",
        "ac-Dragons": "Dragons",
        "ac-Mecha": "Mecha",
        "ac-Survival": "Survival",
        "ac-Monster Taming": "Monster Taming",
        "ac-Card Games": "Card Games",
        "ac-Fishing": "Fishing"
    };
    // Another mod's topic with the same displayed name would make one of the
    // two impossible to pick: the game finds the chosen topic by its name
    // (company.topics.first(name == button text), and the same for research).
    // The statistics have another mod's "Fishing" (2026-10-20), so a mod topic
    // whose name another topic already uses gets " (ACM)" after it.
    function nameKey(s) { return String(s || "").replace(/^\s+|\s+$/g, "").toLowerCase(); }
    function localizeNames() {
        try {
            var all = Topics.topics || [];
            var others = {};
            for (var j = 0; j < all.length; j++) {
                if (all[j] && !NAMES.hasOwnProperty(all[j].id)) others[nameKey(all[j].name)] = true;
            }
            for (var i = 0; i < all.length; i++) {
                var t = all[i];
                if (!t || !NAMES.hasOwnProperty(t.id)) continue;
                t.acNameEn = NAMES[t.id];
                t.name = NAMES[t.id].localize("game topic");
                if (others[nameKey(t.name)]) t.name += " (ACM)";
            }
        } catch (e) {}
    }
    GDT.on(GDT.eventKeys.mod.allLoaded, localizeNames);
    // liveLanguage.js names the topics again after a language switch.
    window.ACM = window.ACM || {};
    window.ACM.localizeTopicNames = localizeNames;
})();
