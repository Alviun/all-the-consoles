// ******************************************************************************************
// FILE: rivalTitles.js
// MOD: All the Consoles – Definitive Edition | ID: allconsoles937_UME | Ver: 7.3.0
// ******************************************************************************************
// Words for the AI studios' game titles, one set per topic (the game's 66 and this mod's
// 12), so a title can say what the game is about. rivals.js genTitle uses a set for about
// half of a studio's new games; the rest take their title from the genre pools there.
//   a: goes in front of a noun of the genre   ("Pirate": "Cutlass" + "Fury")
//   n: goes after an adjective of the genre   ("Iron" + "Galleon")
//   t: whole titles
// Keys are topic ids, which are the English names for the game's own topics ("Rythm" is
// the game's spelling). Titles are not translated: a game keeps its name in every language.
// A topic without a set (another mod's) gets genre titles only.
// Below the words: blocked titles and the titles that almost were (rivalAlmostTitles).
// Rules for new words: no real game, film or brand, nothing that sounds like a sequel or a
// new edition, and an "a" word must not make a real game with a genre noun (Quest, Saga,
// Tycoon, Empire, Wars, Force, Park, ... in rivals.js TITLE_POOL).
// ******************************************************************************************

(function () {
    window.ACM = window.ACM || {};
    window.ACM.rivalTopicTitles = {
        "Sports":            { a: ["Stadium","Touchline","Champion","Overtime","Trophy"],
                               n: ["League","Cup","Stadium","Playoffs","Kickoff"],
                               t: ["The Final Whistle","Two Minutes Left","Home Crowd","Bench to Glory","Extra Time Heroes"] },
        "Military":          { a: ["Platoon","Trench","Artillery","Battalion","Garrison"],
                               n: ["Platoon","Barracks","Regiment","Battalion","Frontline"],
                               t: ["Hold the Ridge","Last Supply Truck","Letters from the Front","Nobody Salutes in the Mud","Sandbags at Dawn"] },
        "Medieval":          { a: ["Castle","Knight","Siege","Jousting","Drawbridge"],
                               n: ["Castle","Keep","Knighthood","Tournament","Siege"],
                               t: ["The Baker of Black Keep","A Knight Too Few","Moat Trouble","Long Live the Miller","Banner and Bread"] },
        "Space":             { a: ["Orbit","Starship","Nebula","Cosmic","Lunar"],
                               n: ["Orbit","Galaxy","Starship","Moonbase","Nebula"],
                               t: ["Nine Minutes of Oxygen","The Quiet Side of the Moon","Lost Signal from Vega","Parking on Saturn","Airlock Etiquette"] },
        "Racing":            { a: ["Nitro","Pit Lane","Hairpin","Checkered Flag","Slipstream"],
                               n: ["Circuit","Grand Prix","Speedway","Rally","Slipstream"],
                               t: ["Last Lap Lucky","Brakes Are Optional","Hairpin at Midnight","Second Place Is a Rumor","Fourteen Laps of Rain"] },
        "Fantasy":           { a: ["Wizard","Elven","Griffin","Enchanted","Spellbound"],
                               n: ["Wizard","Spellbook","Kingdom","Griffin","Enchantment"],
                               t: ["The Unpaid Wizard","Goblins Want Raises","A Crown of Nettles","The Seventh Broomstick","Elves at Low Tide"] },
        "Pirate":            { a: ["Buccaneer","Broadside","Cutlass","Plunder","Kraken"],
                               n: ["Buccaneers","Galleon","Cutlass","Plunder","Treasure"],
                               t: ["Rum for the Parrot","No Wind for a Week","The Captain Cannot Swim","Buried Twice","X Marks Nothing"] },
        "Sci-Fi":            { a: ["Laser","Android","Hyperspace","Plasma","Warp Drive"],
                               n: ["Android","Hyperdrive","Starport","Laser","Colony Ship"],
                               t: ["The Robot Remembers","Thirty Light Years Late","Machines of Mild Regret","Property of the Engine Room","The Android's Day Off"] },
        "Airplane":          { a: ["Runway","Propeller","Jetstream","Cockpit","Tailwind"],
                               n: ["Runway","Squadron","Airfield","Cockpit","Airliner"],
                               t: ["Cleared for Landing","Crosswind at Gate Nine","The Last Mail Plane","Tray Tables Up","Wings over Nothing"] },
        "Dungeon":           { a: ["Dungeon","Catacomb","Cellar","Crypt","Trapdoor"],
                               n: ["Dungeon","Labyrinth","Catacombs","Vault","Stairway"],
                               t: ["One More Floor Down","Ten Torches Left","The Rent Is Due Below","Mind the Spike Pit","Loot Before Breakfast"] },
        "Mystery":           { a: ["Riddle","Cipher","Fogbound","Keyhole","Whodunit"],
                               n: ["Riddle","Secret","Disappearance","Manor","Cipher"],
                               t: ["Who Moved the Lighthouse","The Clock Struck Thirteen","Nobody Lives at Number Nine","The Butler Was Elsewhere","A Letter from Last Tuesday"] },
        "Martial Arts":      { a: ["Dojo","Black Belt","Roundhouse","Sparring","Sensei"],
                               n: ["Dojo","Fist","Sensei","Tournament","Black Belt"],
                               t: ["Five Kicks Before Noon","The Crane Owes Me Money","Bow First","Sweep the Floor, Then the Champion","The Patient Fist"] },
        "History":           { a: ["Senate","Centurion","Pharaoh","Renaissance","Bronze Age"],
                               n: ["Renaissance","Centurion","Pyramid","Revolution","Antiquity"],
                               t: ["The Year Nobody Wrote Down","Ink and Empire","The Emperor's Bookkeeper","Before the Railway Came","A Treaty in Pencil"] },
        "Horror":            { a: ["Haunted","Midnight","Cursed","Asylum","Graveyard"],
                               n: ["Asylum","Graveyard","Cellar","Haunting","Scream"],
                               t: ["It Knocks from Inside","Do Not Wake the Attic","The House Kept Count","Something in the Baby Monitor","Leave the Hall Light On"] },
        "Business":          { a: ["Boardroom","Invoice","Stock Market","Merger","Briefcase"],
                               n: ["Boardroom","Merger","Startup","Takeover","Balance Sheet"],
                               t: ["As Per My Last Memo","Corner Office, No Window","Hostile Lunch Meeting","Paperclip Fortune","Profit by Friday"] },
        "Transport":         { a: ["Locomotive","Cargo","Timetable","Ferry","Depot"],
                               n: ["Railway","Freight Yard","Terminal","Convoy","Timetable"],
                               t: ["The 8:15 Is Late Again","Freight Never Sleeps","Change at Central","Seven Tons of Bananas","Next Stop, Nowhere Much"] },
        "Comedy":            { a: ["Banana","Slapstick","Kazoo","Punchline","Rubber Chicken"],
                               n: ["Punchline","Banana Peel","Clown","Blooper","Pratfall"],
                               t: ["My Boss Is a Goose","Trousers Optional","Laugh Track Included","Custard Pie Diplomacy","Nobody Expected the Piano"] },
        "Ninja":             { a: ["Shuriken","Smoke Bomb","Shadowstep","Rooftop","Kunai"],
                               n: ["Shuriken","Clan","Kunai","Rooftops","Smoke Bomb"],
                               t: ["Quiet as Snowfall","The Ninja Who Sneezed","Thirteen Rooftops","Nobody Saw the Tea Master","Smoke First, Questions Later"] },
        "Romance":           { a: ["Heartbeat","Love Letter","Valentine","Rosewater","Serenade"],
                               n: ["Valentine","Love Letter","Romance","Rendezvous","Bouquet"],
                               t: ["Meet Me at Platform Two","Letters We Never Sent","Two Tickets to Somewhere","The Florist's Secret","Dinner for One and a Half"] },
        "Movies":            { a: ["Box Office","Clapperboard","Matinee","Red Carpet","Popcorn"],
                               n: ["Premiere","Matinee","Film Crew","Screenplay","Red Carpet"],
                               t: ["Take Forty-Seven","The Other Stunt Double","Lights, Camera, Overtime","Popcorn for Dinner","Fix It in Post"] },
        "Spy":               { a: ["Undercover","Microfilm","Double Agent","Safehouse","Codename"],
                               n: ["Agent","Safehouse","Microfilm","Dossier","Double Agent"],
                               t: ["The Man with Nine Passports","Burn After Briefing","A Quiet Exit from Vienna","Slightly Stirred","The Umbrella Has a Button"] },
        "Detective":         { a: ["Alibi","Magnifying Glass","Fingerprint","Private Eye","Gumshoe"],
                               n: ["Alibi","Gumshoe","Case File","Suspect","Fingerprint"],
                               t: ["The Case of the Missing Case","Rain on Baker's Row","Everyone Had a Motive","The Cat Saw Everything","One Clue Too Many"] },
        "Cyberpunk":         { a: ["Chrome","Neural","Datastream","Megacity","Augmented"],
                               n: ["Implant","Megacity","Mainframe","Blackout","Firmware"],
                               t: ["Rent Due in Sector Nine","Chrome Does Not Bleed","The Rain Runs on Batteries","Low Life, High Voltage","Memory Sold Separately"] },
        "UFO":               { a: ["Saucer","Abduction","Crop Circle","Tractor Beam","Flying Disc"],
                               n: ["Saucer","Abduction","Sighting","Mothership","Crop Circle"],
                               t: ["They Only Took the Cows","Lights over the Cornfield","The Sheriff Saw It Too","Parked Behind the Barn","Probably a Weather Balloon"] },
        "Hospital":          { a: ["Ambulance","Waiting Room","Stethoscope","Bandage","Ward Nine"],
                               n: ["Hospital","Ward","Ambulance","Clinic","Night Shift"],
                               t: ["Take a Number","The Doctor Will See You Eventually","Night Shift on Ward Seven","Visiting Hours Are Over","Please Remain Seated"] },
        "Evolution":         { a: ["Fossil","Primordial","Mutation","Amoeba","Darwin"],
                               n: ["Species","Mutation","Amoeba","Fossil","Gene Pool"],
                               t: ["From Puddle to Parliament","Grow a Thumb","Survival of the Okayest","The First Fish on Land","Four Billion Years Later"] },
        "Time Travel":       { a: ["Paradox","Pendulum","Timeline","Hourglass","Yesterday"],
                               n: ["Paradox","Timeline","Hourglass","Yesterday","Wormhole"],
                               t: ["Back Before Lunch","The Day After Yesterday","Nobody Met Grandfather","The Watchmaker Arrived First","Late for the Big Bang"] },
        "Life":              { a: ["Neighborhood","Sunday","Household","Birthday","Suburban"],
                               n: ["Neighborhood","Household","Weekend","Family","Birthday"],
                               t: ["Dishes Before Dreams","The Neighbors Are Tap Dancing","A Perfectly Normal Tuesday","Who Ate My Yogurt","Moving Day Again"] },
        "Virtual Pet":       { a: ["Puppy","Kitten","Hamster","Goldfish","Furball"],
                               n: ["Puppy","Kitten","Hamster","Parrot","Critter"],
                               t: ["Feed Me Before School","The Hamster Runs Everything","Who Let the Turtle Out","My Pet Needs Batteries","Best Dog in Town"] },
        "Vocabulary":        { a: ["Alphabet","Spelling","Crossword","Dictionary","Syllable"],
                               n: ["Alphabet","Spelling Bee","Crossword","Dictionary","Anagram"],
                               t: ["Six Letters, Starts with Q","The Missing Vowel","Dictionary After Dark","Mind Your Commas","Word for Word"] },
        "Hunting":           { a: ["Trophy Buck","Tracker","Wilderness","Deerstalker","Moose"],
                               n: ["Tracker","Hunter","Hunting Season","Safari","Deer Stand"],
                               t: ["The Deer Knew My Name","Quiet in the Tall Grass","One Shot Before Winter","The Moose Went Left","Cold Boots, Warm Trail"] },
        "Law":               { a: ["Courtroom","Verdict","Gavel","Objection","Jury"],
                               n: ["Verdict","Courtroom","Jury","Testimony","Gavel"],
                               t: ["The Witness Was a Parrot","Guilty Until Lunch","Closing Arguments","The Judge Is Asleep","My Client Regrets the Goat"] },
        "Game Dev":          { a: ["Pixel","Deadline","Crunch Time","Debug","Bedroom Coder"],
                               n: ["Studio","Deadline","Game Jam","Pixel","Source Code"],
                               t: ["It's Not a Bug","Ship It on Friday","Garage to Gold Master","One More Feature","The Last Patch"] },
        "City":              { a: ["Downtown","Skyscraper","Traffic Jam","Mayor","Subway"],
                               n: ["Downtown","Metropolis","Skyscraper","District","Boulevard"],
                               t: ["Nobody Likes the Mayor","Potholes of Progress","Eleven Million Neighbors","Rush Hour Forever","Who Moved the Bus Stop"] },
        "School":            { a: ["Homework","Recess","Chalkboard","Detention","Lunchbox"],
                               n: ["Academy","Homecoming","Detention","Report Card","Field Trip"],
                               t: ["The Dog Ate the Final","Recess Is War","Last Bell","Hall Pass Heroes","Substitute Teacher from Space"] },
        "Fashion":           { a: ["Catwalk","Couture","Sequin","High Heel","Wardrobe"],
                               n: ["Catwalk","Wardrobe","Couture","Boutique","Fashion Week"],
                               t: ["Never Wear Brown Shoes","The Scandalous Hemline","Stitched by Midnight","Velvet Emergency","Nothing to Wear"] },
        "Zombies":           { a: ["Undead","Braindead","Shambler","Infected","Rotten"],
                               n: ["Horde","Outbreak","Undead","Shamblers","Infection"],
                               t: ["Braaains for Breakfast","The Mall Is Not Safe","Aim Above the Neck","My Neighbor Is Undead","Nobody Stays Buried"] },
        "Hacking":           { a: ["Firewall","Keystroke","Root Access","Password","Modem"],
                               n: ["Firewall","Rootkit","Exploit","Password","Terminal"],
                               t: ["Password Was Password","Access Denied, Twice","The Modem Sings at Night","Forty Lines of Trouble","Trace Complete"] },
        "Government":        { a: ["Ballot","Parliament","Red Tape","Embassy","Campaign"],
                               n: ["Parliament","Embassy","Election","Cabinet","Bureaucracy"],
                               t: ["Form Ninety-Nine in Triplicate","The Honorable Member for Nowhere","Vote Early","The Speech Was Upside Down","Minister Without a Desk"] },
        "Prison":            { a: ["Cell Block","Jailbreak","Warden","Lockdown","Ball and Chain"],
                               n: ["Cell Block","Jailbreak","Penitentiary","Lockdown","Warden"],
                               t: ["A Spoon and Twelve Years","Nobody Escapes on Sunday","Dig Quietly","The Warden's Birthday","Time Off for Good Behavior"] },
        "Surgery":           { a: ["Scalpel","Operating Room","Anesthesia","Suture","Transplant"],
                               n: ["Scalpel","Surgeon","Transplant","Incision","Operation"],
                               t: ["Count the Sponges","Steady Hands","Nurse, the Other Kidney","The Other Knee, Doctor","This May Sting a Little"] },
        "Music":             { a: ["Bassline","Backstage","Vinyl","Amplifier","Soundcheck"],
                               n: ["Orchestra","Symphony","Concert","Bassline","World Tour"],
                               t: ["One Night at the Blue Lantern","The Drummer Is Late","Louder Than Rent","Three Chords and a Van","The Song Nobody Finished"] },
        "Rythm":             { a: ["Metronome","Downbeat","Syncopated","Drumroll","Tempo"],
                               n: ["Beat","Metronome","Groove","Drumroll","Tempo"],
                               t: ["Miss a Beat, Lose a Shoe","Clap on Two","The Drummer Counts Too Fast","Thumbs of Thunder","The Beat Upstairs"] },
        "Superheroes":       { a: ["Cape","Sidekick","Secret Identity","Masked","Heroic"],
                               n: ["Vigilante","Sidekick","Nemesis","Cape","Hero League"],
                               t: ["The Cape Is Dry Clean Only","Sidekick Wanted","Captain Tuesday","Saving the City, Mostly","The Mask Itches"] },
        "Post Apocalyptic":  { a: ["Ashfall","Bunker","Geiger","Scavenger","Rustwater"],
                               n: ["Wasteland","Bunker","Scavengers","Aftermath","Settlement"],
                               t: ["The Last Vending Machine","Canned Peaches, Year Nine","Nobody Swept the Ashes","Population: Twelve","After the Sirens"] },
        "Alternate History": { a: ["Zeppelin","Dieselpunk","Cogwheel","Airship","Steam Baron"],
                               n: ["Zeppelin","Treaty","Coronation","Armistice","Airship"],
                               t: ["If Rome Had Radios","The War That Wasn't","Zeppelins over Broadway","The Tsar Kept His Hat","Napoleon Takes Manhattan"] },
        "Vampire":           { a: ["Fang","Blood Moon","Coffin","Transylvanian","Garlic"],
                               n: ["Coffin","Vampire","Bloodline","Blood Bank","Fangs"],
                               t: ["The Count Cannot Count","Garlic Optional","Invite Me In","Sunrise Is at Six","Bite Me Politely"] },
        "Werewolf":          { a: ["Full Moon","Howling","Lycan","Silver Bullet","Wolfpack"],
                               n: ["Werewolf","Howl","Wolfpack","Full Moon","Claw"],
                               t: ["Every Twenty-Eight Days","The Barber of Howling Hill","Howl If You Need Me","Sheriff by Day","Fur on the Furniture"] },
        "Aliens":            { a: ["Martian","Invader","Little Green","Ray Gun","Antenna"],
                               n: ["Invaders","Martians","Visitors","Hive","Encounter"],
                               t: ["They Came for the Snacks","Earthling, Please Hold","Green Guests","Eleven Eyes on You","Take Us to Your Plumber"] },
        "Wild West":         { a: ["Saloon","Tumbleweed","Six-Shooter","Stagecoach","Gold Rush"],
                               n: ["Sheriff","Outlaw","Saloon","Showdown","Frontier Town"],
                               t: ["High Noon, Local Time","A Bucket of Beans","The Stagecoach Was Empty","No Law West of Lunch","The Sheriff's Other Horse"] },
        "Dance":             { a: ["Disco","Ballroom","Tango","Tap Shoe","Moonwalk"],
                               n: ["Dance Floor","Ballroom","Tango","Boogie","Disco"],
                               t: ["Two Left Feet","Last Dance at the Paradise","Mind the Toes","Shoes of Fire","Glitter on the Ceiling"] },
        "Cooking":           { a: ["Kitchen","Spatula","Soup","Pancake","Chili"],
                               n: ["Kitchen","Recipe","Bistro","Casserole","Bakery"],
                               t: ["Too Many Chefs","Burnt at the Edges","The Secret Is Butter","Soup of the Year","Table Nine Wants a Word"] },
        "Farming":           { a: ["Barnyard","Tractor","Turnip","Haystack","Rooster"],
                               n: ["Barnyard","Orchard","Pasture","Greenhouse","Scarecrow"],
                               t: ["Up Before the Rooster","Forty Acres of Mud","The Pumpkin That Won","Cows Do Not Wait","Rain by Thursday"] },
        "Crime":             { a: ["Mobster","Getaway Car","Heist","Racketeer","Underworld"],
                               n: ["Heist","Getaway","Mobsters","Racket","Underworld"],
                               t: ["The Accountant Knew","Nobody Robs on Monday","Cement Shoes, Size Nine","A Favor for Uncle Sal","Keep the Engine Running"] },
        "Disasters":         { a: ["Earthquake","Tornado","Volcano","Avalanche","Aftershock"],
                               n: ["Earthquake","Tornado","Volcano","Meltdown","Flood"],
                               t: ["The Dam Will Hold","Chance of Meteors","Evacuate in an Orderly Fashion","Shelter Under the Desk","The Mountain Is Smoking"] },
        "Assassin":          { a: ["Poison","Silent Blade","Contract","Nightblade","Garrote"],
                               n: ["Assassin","Contract","Dagger","Poison","Silencer"],
                               t: ["Paid in Advance","The Target Sent Flowers","Quiet Work","A Toast to the Duke","No Witnesses, One Pigeon"] },
        "Thief":             { a: ["Lockpick","Cat Burglar","Pickpocket","Safecracker","Swindler"],
                               n: ["Thief","Lockpick","Burglar","Jewel","Cat Burglar"],
                               t: ["The Crown Was Here Yesterday","Laser Grid Limbo","The Museum Closes at Nine","Steal It Twice","Soft Shoes"] },
        "Colonization":      { a: ["Settler","Outpost","Homestead","Covered Wagon","Pilgrim"],
                               n: ["Colony","Outpost","Settlers","Homestead","Supply Ship"],
                               t: ["Plant the Flag","Forty Settlers and a Goat","The River Has No Name","First Winter","A Map with No Edges"] },
        "Construction":      { a: ["Crane","Bulldozer","Blueprint","Scaffold","Hard Hat"],
                               n: ["Crane","Scaffold","Building Site","Bulldozer","Blueprint"],
                               t: ["Measure Twice","The Bridge Is Almost Straight","Concrete Plans","Who Ordered the Elevator","Permits Pending"] },
        "Mythology":         { a: ["Olympian","Minotaur","Labyrinth","Thunderbolt","Medusa"],
                               n: ["Minotaur","Titan","Oracle","Olympus","Valkyrie"],
                               t: ["The Gods Are Renovating","Third Labor of the Week","Icarus Flies Economy","The Minotaur Wants a Window","Ask the Sphinx Nicely"] },
        "Abstract":          { a: ["Polygon","Kaleidoscope","Prism","Fractal","Spiral"],
                               n: ["Geometry","Kaleidoscope","Prism","Fractal","Spiral"],
                               t: ["A Square Called Dave","The Color of Eleven","Circles Have No Corners","Shapes in a Quiet Room","Left of Purple"] },
        "Mad Science":       { a: ["Test Tube","Laboratory","Tesla Coil","Brain Jar","Mutagen"],
                               n: ["Laboratory","Experiment","Death Ray","Test Tube","Monster"],
                               t: ["It's Alive, Officer","The Intern Is Glowing","Do Not Press the Red Lever","Doctor Nilsson's Other Arm","Hypothesis: Lightning"] },
        "Extreme Sports":    { a: ["Halfpipe","Skateboard","Snowboard","Bungee","Adrenaline"],
                               n: ["Halfpipe","Freefall","Adrenaline","Stunt","Snowboard"],
                               t: ["Helmets Are for Tuesdays","Gravity Sends Regards","Land It or Walk Home","No Parachute Refunds","Off the Edge of Town"] },
        "Dystopian":         { a: ["Surveillance","Ration Card","Curfew","Ministry","Loudspeaker"],
                               n: ["Regime","Curfew","Surveillance","Ministry","Checkpoint"],
                               t: ["Smile for the Camera, Citizen","Cheerfulness Is Required","The Ministry of Weather","Queue Number Nine Million","All Is Well in Block Six"] },
        "Expedition":        { a: ["Basecamp","Glacier","Compass","Jungle","Summit"],
                               n: ["Expedition","Summit","Jungle","Glacier","Basecamp"],
                               t: ["North of the Map","The Guide Has Left","Tea at Eight Thousand Meters","Leeches, Mostly","The Mountain Said No"] },
        "Technology":        { a: ["Circuit","Microchip","Gadget","Silicon","Vacuum Tube"],
                               n: ["Microchip","Gadget","Prototype","Circuit","Breadboard"],
                               t: ["Turn It Off and On","Patent Pending","The Toaster Has Opinions","Instructions Not Included","Smoke Means It Works"] },
        "ac-Dinosaurs":      { a: ["Raptor","Triceratops","Prehistoric","T-Rex","Cretaceous"],
                               n: ["Raptor","Dinosaur","Stampede","Triceratops","Extinction"],
                               t: ["The Fence Was Electric","Small Arms, Big Teeth","Egg Hunt, Sixty Million BC","Do Not Pet the Raptor","Meteor on Monday"] },
        "ac-Theme Park":     { a: ["Ferris Wheel","Cotton Candy","Bumper Car","Log Flume","Ticket Booth"],
                               n: ["Carousel","Funfair","Bumper Cars","Coaster","Ferris Wheel"],
                               t: ["You Must Be This Tall","Queue Here for Fun","The Ghost Train Runs Late","Keep Your Arms Inside","Popcorn and Screams"] },
        "ac-Deep Sea":       { a: ["Submarine","Abyss","Coral","Anglerfish","Bathysphere"],
                               n: ["Submarine","Reef","Abyss","Trench","Shipwreck"],
                               t: ["Eleven Thousand Meters Down","The Whale Below Us","No Light Past Here","Something Rang the Diving Bell","The Octopus Has the Keys"] },
        "ac-Mining":         { a: ["Pickaxe","Mineshaft","Gold Vein","Dynamite","Minecart"],
                               n: ["Mineshaft","Quarry","Gold Vein","Pickaxe","Coal Seam"],
                               t: ["The Canary Quit","Deeper Than the Contract Said","Dig Until Supper","Lamp Oil and Luck","The Mountain Is Hollow"] },
        "ac-Toys":           { a: ["Teddy Bear","Toy Box","Wind-Up","Tin Soldier","Yo-Yo"],
                               n: ["Toy Box","Teddy Bear","Tin Soldiers","Action Figure","Marbles"],
                               t: ["After the Kids Fall Asleep","The Tin Soldier's Leave","One Screw Left Over","War on the Carpet","Lost Under the Sofa"] },
        "ac-Factory":        { a: ["Conveyor","Assembly Line","Smokestack","Sprocket","Cogwheel"],
                               n: ["Factory","Conveyor","Assembly Line","Smokestack","Production Line"],
                               t: ["Twelve Hundred Widgets","The Belt Never Stops","Nobody Reads the Safety Poster","Quality Control Has Questions","Made on a Monday"] },
        "ac-Dragons":        { a: ["Wyvern","Dragonfire","Drake","Hoard","Firebreath"],
                               n: ["Wyvern","Dragonfire","Dragonslayer","Dragon Rider","Hoard"],
                               t: ["The Dragon Next Door","Hoard Insurance","Egg of the Old Volcano","She Breathes Only Smoke","The Knight Was Delicious"] },
        "ac-Mecha":          { a: ["Titanium","Exosuit","Colossus","Servo","Walker"],
                               n: ["Exosuit","Colossus","Mech","Walker","War Machine"],
                               t: ["Forty Meters Tall, One Seat","The Left Arm Was Extra","Pilot Seat for Two","Parking the Colossus","Steel Knees"] },
        "ac-Survival":       { a: ["Campfire","Stranded","Flint","Ration","Driftwood"],
                               n: ["Campfire","Shelter","Wilderness","Island","Castaways"],
                               t: ["Day One: Wet Socks","Nobody Is Coming","Do Not Eat the Blue Ones","Three Matches Left","The Smoke Went Sideways"] },
        "ac-Monster Taming": { a: ["Wildling","Tamer","Critter","Hatchling","Creature"],
                               n: ["Beastmaster","Menagerie","Creature","Hatchling","Companion"],
                               t: ["Catch It, Feed It, Regret It","The Egg Is Moving","Nine Monsters and a Leash","Mine Has Three Heads","The Tamer's Apprentice"] },
        "ac-Card Games":     { a: ["Joker","Full House","Royal Flush","Poker Face","Wild Card"],
                               n: ["Solitaire","Ace of Spades","Joker","Deck","Shuffle"],
                               t: ["The Queen of Clubs Is Lying","Cut the Deck","All In by Midnight","The House Always Deals","Fifty-One Cards"] },
        "ac-Fishing":        { a: ["Bass","Tackle Box","Angler","Trout","Rod and Reel"],
                               n: ["Angler","Catch","Trout Stream","Fishing Trip","Tackle Box"],
                               t: ["It Was This Big","Gone by Dawn","Worms for Breakfast","The Lake Remembers","Nothing Bites on Sunday"] }
    };

    // Titles a new game never gets (rivals.js titleIsFree): real games, films and series
    // the words here and in TITLE_POOL can make by chance, and pairs that repeat a word or
    // read badly.
    window.ACM.rivalBlockedTitles = [
        "Abyss Odyssey", "Airship Syndicate", "Alphabet Corp", "Amoeba Wars", "Ancient Dungeon", "Ancient Frontier",
        "Ancient Shores", "Atomic Kitten", "Atomic Monster", "Atomic Submarine", "Augmented Empire", "Banana Wars",
        "Bass Strike", "Battalion Wars", "Bedroom Coder Code", "Birthday Party", "Black Belt Theater", "Blaze Rush",
        "Blaze Squad", "Blueprint Tycoon", "Boomtown Frontier Town", "Bronze Age Age", "Bubble Island",
        "Bubble Safari", "Bubble Saga", "Bubble Symphony", "Bubble Town", "Cape Town", "Castle Age", "Castle Quest",
        "Castle Strike", "Castle Wars", "Chrome Edge", "City Hunter", "City Island", "City Lab", "City Megacity",
        "Cockpit Breach", "Cockpit Onslaught", "Contract Rush", "Contract Wars", "Coral World", "Cosmic Fury",
        "Cosmic Gate", "Cosmic Odyssey", "Cosmic Wars", "Cotton Candy Land", "Crane Wars", "Creature Lab",
        "Creature Quest", "Crimson Labyrinth", "Crimson Legion", "Crimson Throne", "Critter Chronicles",
        "Critter Club", "Crystal Castle", "Crystal Chronicles", "Crystal Isle", "Crystal Kingdom", "Crystal Symphony",
        "Dark Carousel", "Dark Castle", "Dark Colony", "Dark Dungeon", "Dark Edge", "Dark Encounter", "Dark Force",
        "Dark Fury", "Dark Hunter", "Dark Kingdom", "Dark Oracle", "Dark Orbit", "Dark Rendezvous", "Dark Romance",
        "Dark Summit", "Dark Tournament", "Dark Wizard", "Deep Dungeon", "Deep Fist", "Deep Labyrinth", "Deep Secret",
        "Dieselpunk Wars", "Doodle Dungeon", "Doodle Farm", "Doodle Kingdom", "Doodle Quest", "Downtown Town",
        "Dragon Age", "Dragon Castle", "Dragon Factory", "Dragon Fist", "Dragon Heist", "Dragon Keep", "Dragon Saga",
        "Dragon Throne", "Dragon Vault", "Dream Academy", "Dream Club", "Dream Daydream", "Dream Factory",
        "Dream Land", "Dream League", "Dream Park", "Dream Quest", "Dream Thief", "Dream World", "Dungeon Club",
        "Dungeon Command", "Dungeon Land", "Dungeon Party", "Dungeon Quest", "Dungeon Saga", "Dungeon Tycoon",
        "Dungeon World", "Elven Legacy", "Elven Quest", "Enchanted Cottage", "Enchanted Land", "Enchanted World",
        "Feral Fury", "Flint Town", "Forgotten Airliner", "Forgotten Island", "Forgotten Kingdom", "Forgotten Realm",
        "Frontier Foundry", "Frontier Works", "Full Moon Party", "Gadget Lab", "Ghost Academy", "Ghost Asylum",
        "Ghost Castle", "Ghost Force", "Ghost Galaxy", "Ghost Galleon", "Ghost Hunter", "Ghost Island", "Ghost Manor",
        "Ghost Protocol", "Ghost Squad", "Glacier Park", "Global Operation", "Gold Rush Rush", "Golden Abyss",
        "Golden Age", "Golden Gold Vein", "Golden Horde", "Golden League", "Golden Treasure", "Grand Kingdom",
        "Grand Tournament", "Griffin Park", "Happy Birthday", "Happy Dungeon", "Happy Family", "Happy Farm",
        "Happy Land", "Happy Town", "Hatchling Hatchery", "Heroic Age", "Hidden Airliner", "Hidden Expedition",
        "Hidden Frontier", "Hidden Oracle", "Hidden Path", "Hollow Kingdom", "Hollow Knighthood", "Hyper Force",
        "Hyper Rally", "Imperial Agent", "Imperial Fist", "Imperial Settlers", "Imperial Walker", "Iron Conflict",
        "Iron Fist", "Iron Front", "Iron Fury", "Iron Galaxy", "Iron Gate", "Iron Horde", "Iron Kingdom",
        "Iron Legion", "Iron Orchard", "Ironclad Tactics", "Jungle Fury", "Jungle Habitat", "Jungle Land",
        "Jungle Party", "Jungle Strike", "Jungle Wars", "Jungle World", "Kitchen Rush", "Kitten Farm", "Kitten Squad",
        "Knight Force", "Knight Squad", "Laser Force", "Laser Gate", "Laser Quest", "Laser Squad",
        "Little Green Lantern", "Lockdown Protocol", "Lost Airliner", "Lost Battalion", "Lost Castle", "Lost Colony",
        "Lost Expedition", "Lost Frontier", "Lost Galaxy", "Lost Gate", "Lost Island", "Lost Kingdom", "Lost Orbit",
        "Lost Shores", "Lost Squadron", "Lost Valentine", "Lost Weekend", "Lucky Land", "Lucky Town",
        "Lunar Chronicles", "Lunar Park", "Lunar Strike", "Magic Boulevard", "Magic Castle", "Magic Farm",
        "Magic Island", "Magic Kingdom", "Magic Kitten", "Magic Labyrinth", "Magic Land", "Magic Puppy",
        "Magic Quest", "Magic Rush", "Magic Thief", "Magic Town", "Martian Chronicles", "Martian Odyssey",
        "Matinee Theater", "Medusa Chronicles", "Medusa Protocol", "Microchip Corp", "Midnight Chronicles",
        "Midnight Club", "Midnight Crossing", "Midnight Protocol", "Midnight Syndicate", "Moonfall Full Moon",
        "Neon Abyss", "Neon District", "Neon Jungle", "Obsidian Age", "Obsidian Oracle", "Pixel Strike",
        "Pixel Works", "Prehistoric Isle", "Prehistoric Park", "Puppy Farm", "Quantum League", "Quantum Thief",
        "Raptor Squad", "Recess Breach", "Recess Onslaught", "Rogue Agent", "Rogue Assassin", "Rogue Code",
        "Rogue Galaxy", "Rogue Island", "Rogue Protocol", "Rogue Squadron", "Savage Island", "Savage Kingdom",
        "Savage Legion", "Savage Weekend", "Shadow Academy", "Shadow Assassin", "Shadow Cabinet", "Shadow Cipher",
        "Shadow Colossus", "Shadow Factory", "Shadow Force", "Shadow Hunter", "Shadow Kingdom", "Shadow Labyrinth",
        "Shadow Squadron", "Shadow Thief", "Shadow Vault", "Shattered Galaxy", "Shattered Pixel", "Shattered Throne",
        "Silver Covenant", "Silver Fangs", "Skateboard Party", "Skyscraper Breach", "Skyscraper Onslaught",
        "Skyscraper Strike", "Snowboard Party", "Stadium Club", "Starship Command", "Starship Tycoon",
        "Steel Battalion", "Steel Claw", "Steel Fury", "Steel Hunter", "Steel Legion", "Subway Builder",
        "Subway Club", "Summit Strike", "Sunday World", "Sunken Airliner", "Sunken Titan", "Super Beat",
        "Super Circuit", "Super Cup", "Super Dinosaur", "Super Dungeon", "Super Farm", "Super Kickoff",
        "Super League", "Super Monster", "Super Rush", "Super Showdown", "Super Solitaire", "Super Speedway",
        "Super Volcano", "Supreme Command", "Supreme Rule", "Supreme Snowboard", "Tango Fiesta", "Teddy Bear Picnic",
        "Thunder Castle", "Thunder Force", "Thunder Island", "Thunder Strike", "Tiny Abduction", "Tiny Dungeon",
        "Tiny Farm", "Tiny Kitchen", "Tiny Thief", "Tiny Town", "Tiny World", "Titanium Wars", "Total Blackout",
        "Total Conflict", "Total Conquest", "Total War Machine", "Total Wars", "Tractor Wars", "Trench Wars",
        "Trophy Manager", "Tumbleweed Park", "Twilight Frontier", "Twilight Path", "Twilight Realm", "Ultra Galaxy",
        "Undead Lab", "Undead Legacy", "Underworld Empire", "Underworld World", "Verdant Passage", "Wizard Wars",
        "Wizard Works", "Wizard World", "World Circuit", "World Cup", "World Grand Prix", "World Kitchen",
        "World League", "World Rally", "World Stadium", "World Underworld"
    ];

    // Titles that almost were, for a game of a listed genre and topic from a real year on:
    // [title, year, genres, topics]. Genres: A Action, D Adventure, R RPG, S Simulation,
    // T Strategy, C Casual. rivals.js almostTitles picks among them.
    // The first part is history: working titles of well-known games and games that were
    // announced or started and never came out. Each was found in a published source
    // (Wikipedia's development sections and lists of cancelled games, or the press); the
    // comment says what it became or what happened. Names built on a series still in use
    // (Sonic X-treme, StarCraft: Ghost) are left out. The second part is what well-known games could almost have
    // been called, dated by the year of the original.
    window.ACM.rivalAlmostTitles = [
        ["Dungeons of Despair", 1980, "RDT", "Dungeon|Fantasy"],                             // Wizardry
        ["Ultimatum", 1980, "RDT", "Fantasy|Medieval|Military"],                             // Ultima
        ["Highway Crossing Frog", 1981, "AC", "Transport|City"],                             // Frogger
        ["Maze Invaders", 1981, "AC", "Aliens|Abstract"],                                    // unreleased Atari arcade game
        ["Snots and Boogers", 1982, "AC", "Comedy|Abstract"],                                // Q*bert
        ["Planet Pioneers", 1983, "TS", "Colonization|Space"],                               // M.U.L.E.
        ["Aquaventure", 1983, "DAC", "ac-Deep Sea"],                                         // unreleased, Atari 2600
        ["Holey Moley", 1983, "AC", "ac-Toys|Farming|ac-Theme Park"],                        // unreleased, Atari 2600
        ["Bionic Breakthrough", 1984, "AC", "Technology|Mad Science"],                       // unreleased, Atari Mindlink
        ["Mind Maze", 1984, "CTD", "Mystery|Abstract"],                                      // unreleased, Atari Mindlink
        ["Telepathy", 1984, "CTDR", "Mad Science|Spy|Mystery"],                              // unreleased, Atari Mindlink
        ["Bandersnatch", 1984, "DRA", "Fantasy|Horror|ac-Monster Taming"],                   // Imagine Software's unfinished "megagame"
        ["Psyclapse", 1984, "ADR", "Mad Science|Sci-Fi|Dystopian"],                          // Imagine Software's other "megagame"
        ["Six Crowns", 1984, "DCT", "History|Thief|Detective"],                              // the Henry VIII game that became Carmen Sandiego
        ["Shadow Snare", 1985, "RD", "Fantasy|Dungeon|Mystery"],                             // The Bard's Tale
        ["Micropolis", 1985, "ST", "City|Construction|Government"],                          // SimCity
        ["Mire Mare", 1986, "DAR", "Fantasy|Horror|Mythology"],                              // announced by Ultimate, never made
        ["Dragonfly", 1988, "SAC", "Airplane"],                                              // Pilotwings
        ["Super Sushi Pinball", 1989, "CA", "Cooking"],                                      // unreleased, NES
        ["Save Mary!", 1990, "CAT", "Construction|Disasters"],                               // unreleased, Atari 2600
        ["Bean Ball Benny", 1990, "AC", "Transport|City|Comedy"],                            // unreleased, Genesis
        ["Capsule Monsters", 1990, "RTDC", "ac-Monster Taming|Virtual Pet|ac-Toys"],         // Pokemon
        ["The Fight for Justice", 1991, "RA", "Superheroes|Mythology|Medieval|Law"],         // the role-playing game behind Quake
        ["Bio Force Ape", 1991, "A", "Mad Science|Evolution|Superheroes"],                   // unreleased, NES
        ["Drac's Night Out", 1991, "ADC", "Vampire"],                                        // unreleased, NES
        ["Twinkle Popo", 1992, "CDA", "Abstract|Fantasy"],                                   // Kirby's Dream Land
        ["Environmental Detective", 1992, "CDS", "Detective|School"],                        // unreleased, Genesis
        ["Hooves of Thunder", 1992, "SCAT", "Sports|Racing|Wild West"],                      // unreleased, Genesis
        ["Alien Commander", 1992, "ARTS", "Aliens|Space"],                                   // System Shock
        ["Joe Pencil", 1992, "AD", "Superheroes|Comedy"],                                    // Comix Zone
        ["Time Diver", 1993, "AD", "Time Travel"],                                           // unreleased, NES
        ["Blade Gunner", 1993, "A", "Sci-Fi|Cyberpunk"],                                     // Gunstar Heroes
        ["Rave War", 1993, "A", "Martial Arts|Dance|Music"],                                 // Tekken
        ["Zombie High", 1993, "AD", "Zombies|School"],                                       // unreleased, Genesis
        ["Satellite Man", 1993, "A", "Superheroes|Technology"],                              // unreleased, SNES
        ["Cave Dude", 1993, "ADC", "ac-Dinosaurs|Evolution"],                                // unreleased, Game Gear
        ["Barbarian Bodyguard", 1993, "AR", "Medieval|Fantasy"],                             // unreleased, Lynx
        ["Hunters of the Ralk", 1994, "RD", "Hunting|Fantasy"],                              // unreleased, Sega CD
        ["Boo!", 1994, "ACD", "Horror"],                                                     // unreleased, Genesis and SNES
        ["Sound Fantasy", 1994, "CS", "Music|Rythm"],                                        // unreleased, SNES
        ["Total Wormage", 1994, "TA", "Military|Evolution"],                                 // Worms
        ["Willie the Wombat", 1994, "ADC", "Virtual Pet|Expedition|Comedy"],                 // Crash Bandicoot
        ["Duelin' Firemen!", 1995, "AC", "Disasters|Comedy"],                                // unreleased, 3DO
        ["Fireteam Rogue", 1995, "AT", "Military|Sci-Fi"],                                   // unreleased, Genesis and SNES
        ["Housekeeper", 1995, "DSC", "Life|Comedy"],                                         // unreleased, 3DO
        ["Virtua Hamster", 1995, "AC", "Virtual Pet|Racing"],                                // unreleased, 32X
        ["Into the Shadows", 1995, "ARD", "Dungeon|Fantasy"],                                // unreleased, PC
        ["Race'n'Chase", 1995, "AS", "Crime|Racing"],                                        // Grand Theft Auto
        ["Dark Elves Must Die", 1995, "ART", "Fantasy"],                                     // an early version of Thief
        ["Better Red Than Undead", 1995, "ADR", "Zombies|Spy|Alternate History"],            // an early version of Thief
        ["School of Wizards", 1995, "RDS", "School|Fantasy"],                                // an early version of Thief
        ["Virtual Jockey", 1995, "SC", "Sports|Racing"],                                     // unreleased, Virtual Boy
        ["Virtual Dodgeball", 1995, "AC", "Sports|School"],                                  // unreleased, Virtual Boy
        ["Out of the Deathmount", 1995, "AD", "Expedition|ac-Mining"],                       // unreleased, Virtual Boy
        ["Monster Dunk", 1995, "AC", "Sports|Horror"],                                       // unreleased, Nintendo 64
        ["Dead Man Dan", 1995, "AD", "Horror|Medieval"],                                     // MediEvil
        ["Shattered Nations", 1995, "T", "Post Apocalyptic|Dystopian|Military"],             // cancelled by Blizzard
        ["Rocket Boy", 1995, "AD", "Space|Superheroes"],                                     // unreleased, Saturn
        ["Dragon Hopper", 1996, "DAR", "ac-Dragons"],                                        // unreleased, Virtual Boy
        ["Dark Camelot", 1996, "ARDT", "Medieval|Mythology"],                                // an early version of Thief
        ["Quiver", 1996, "A", "Military|Horror"],                                            // Half-Life
        ["Dark Justice", 1996, "AD", "Crime|Detective|Law"],                                 // Max Payne
        ["Freak Boy", 1996, "AD", "Mad Science|Superheroes|Aliens"],                         // unreleased, Nintendo 64
        ["Mystery of the Seven Mansions", 1996, "DRC", "Mystery|Detective|Horror"],          // unreleased, Saturn
        ["Rattlesnake Red", 1996, "AD", "Wild West"],                                        // unreleased, Saturn
        ["The Sacred Pools", 1996, "DR", "Mythology|Mystery"],                               // unreleased, Saturn
        ["Tommy Thunder", 1996, "AD", "Superheroes|Movies"],                                 // unreleased, PlayStation
        ["Mudkicker", 1996, "AS", "Racing|Extreme Sports"],                                  // unreleased, Saturn
        ["Shredfest", 1996, "ACS", "Extreme Sports"],                                        // unreleased, Saturn
        ["Uncle Oswald's Invention", 1996, "DCS", "Mad Science|Technology"],                 // unreleased, Jaguar
        ["The Indestructibles", 1996, "TA", "Superheroes"],                                  // cancelled by Bullfrog
        ["Creation", 1996, "ST", "ac-Deep Sea|Evolution"],                                   // cancelled by Bullfrog
        ["Dollhouse", 1996, "SCT", "Life|ac-Toys|Fashion"],                                  // The Sims
        ["Prospero", 1997, "ADR", "Fantasy|Mythology|Sci-Fi"],                               // cancelled by Valve
        ["Crixa", 1997, "AT", "Space|Sci-Fi"],                                               // cancelled, was to be published by Blizzard
        ["Deeds of the Dead", 1997, "DR", "Mythology|Detective"],                            // Grim Fandango
        ["Majestic Revelations", 1997, "RAD", "Spy|UFO|Government"],                         // Deus Ex
        ["Cabbage", 1997, "SC", "Virtual Pet|Farming"],                                      // unreleased, Nintendo 64DD
        ["Waterworks", 1997, "CST", "Construction|City"],                                    // unreleased, Nintendo 64
        ["Dinosaur Planet", 1998, "DAR", "ac-Dinosaurs"],                                    // Star Fox Adventures
        ["Blam!", 1998, "A", "Military|Superheroes"],                                        // Halo
        ["Twelve Tales", 1998, "DR", "Mythology|Fantasy|History"],                           // Conker's Bad Fur Day
        ["Alien Intelligence", 1998, "ART", "Aliens|UFO"],                                   // Perfect Dark
        ["Geist Force", 1998, "A", "Space|Airplane"],                                        // unreleased, Dreamcast
        ["White Knuckle", 1998, "STC", "ac-Theme Park"],                                     // RollerCoaster Tycoon
        ["Prax War", 1998, "AT", "Military|Dystopian"],                                      // unreleased, PC
        ["Jungle Bots", 1998, "A", "Expedition|ac-Mecha"],                                   // unreleased, Nintendo 64
        ["In the Flesh", 1998, "A", "Horror|Zombies"],                                       // Serious Sam
        ["Loose Cannon", 1998, "A", "Crime|Racing"],                                         // cancelled by Digital Anvil
        ["Nomad", 1998, "TAR", "Sci-Fi|Post Apocalyptic"],                                   // cancelled by Blizzard
        ["The Santa Machine", 1999, "ASCT", "Space|ac-Factory|ac-Toys"],                     // considered for Halo
        ["Hard Vacuum", 1999, "ATSR", "Space"],                                              // considered for Halo
        ["Star Shield", 1999, "AT", "Space|Sci-Fi"],                                         // considered for Halo
        ["X-Isle", 1999, "AD", "ac-Dinosaurs|ac-Survival"],                                  // Far Cry
        ["Riqa", 1999, "A", "Spy"],                                                          // unreleased, Nintendo 64
        ["The Drift", 1999, "A", "Sci-Fi|Spy"],                                              // Splinter Cell
        ["Toon Panic", 1999, "AC", "Comedy|Movies"],                                         // unreleased, Nintendo 64
        ["Title Defense", 1999, "AS", "Martial Arts|Sports"],                                // unreleased, Dreamcast
        ["Echo Delta", 2000, "TS", "ac-Deep Sea|Military"],                                  // unreleased, Nintendo 64
        ["Girl with a Stick", 2000, "DAR", "Fantasy|Martial Arts|ac-Survival"],              // the game before Ratchet & Clank
        ["Take the Bullet", 2000, "A", "Movies|Spy|Crime"],                                  // unreleased, Dreamcast
        ["Legend of the Blade Masters", 2000, "RA", "Fantasy|Martial Arts|Ninja"],           // unreleased, Dreamcast
        ["Monster Breed", 2000, "SRT", "ac-Monster Taming"],                                 // unreleased, Dreamcast
        ["Candy Fluffy", 2000, "C", "Cooking|ac-Monster Taming"],                            // unreleased, Game Boy Color
        ["Agartha", 2001, "DAR", "Horror|Expedition|Mythology"],                             // unreleased, Dreamcast
        ["Propeller Arena", 2001, "AS", "Airplane"],                                         // unreleased, Dreamcast
        ["Tyrannosaurus Tex", 2001, "AD", "ac-Dinosaurs|Wild West"],                         // unreleased, Game Boy Color
        ["Gimmick Land", 2001, "DRC", "ac-Toys|ac-Theme Park|Technology"],                   // unreleased, Game Boy Color
        ["Mythri", 2001, "R", "Fantasy|Mythology"],                                          // unreleased, Game Boy Color
        ["Raven Blade", 2001, "RA", "Fantasy|Medieval"],                                     // cancelled by Retro Studios
        ["Thunder Rally", 2001, "A", "Racing"],                                              // cancelled by Retro Studios
        ["Oblivion Lost", 2001, "ARD", "Post Apocalyptic|Disasters"],                        // S.T.A.L.K.E.R.
        ["Project Ego", 2001, "RD", "Fantasy|Life"],                                         // Fable
        ["Dark Odyssey", 2002, "ADR", "Mythology"],                                          // God of War
        ["Dead Phoenix", 2002, "A", "Mythology|Fantasy"],                                    // unreleased, GameCube
        ["Red Hot Man", 2002, "AC", "Superheroes|Movies"],                                   // Viewtiful Joe
        ["Knights of Decayden", 2002, "AR", "Airplane|Fantasy"],                             // unreleased, Xbox
        ["Picassio", 2003, "DAT", "Thief"],                                                  // unreleased, GameCube and PlayStation 2
        ["Bling Bling", 2003, "AC", "Crime|Fashion|Music"],                                  // Saints Row
        ["Dead Rush", 2004, "A", "Zombies|Racing"],                                          // unreleased, PlayStation 2
        ["Road to Sunday", 2005, "AS", "Sports"],                                            // unreleased, PlayStation 2
        ["Rancid Moon", 2005, "AD", "Horror|Space"],                                         // Dead Space
        ["The Outsider", 2005, "ADR", "Spy|Government"],                                     // cancelled by Frontier
        ["Futureblight", 2005, "RT", "Post Apocalyptic|Zombies"],                            // cancelled by Obsidian
        ["Craftworld", 2006, "CDS", "ac-Toys|Construction"],                                 // LittleBigPlanet
        ["Eight Days", 2006, "AD", "Crime|Movies"],                                          // unreleased, PlayStation 3
        ["Elveon", 2006, "RA", "Fantasy"],                                                   // unreleased, PC
        ["Subversion", 2006, "TSA", "Hacking|Thief|Spy"],                                    // the game that became Prison Architect
        ["Sadness", 2006, "D", "Horror"],                                                    // unreleased, Wii
        ["Cipher Complex", 2006, "ADT", "Spy|Mystery"],                                      // unreleased, Xbox 360
        ["Animal Wars", 2006, "T", "Military|History"],                                      // a Factor 5 pitch for PlayStation 3
        ["The Crossing", 2007, "AR", "Alternate History|Medieval|Time Travel"],              // cancelled by Arkane
        ["Weedlings", 2007, "TC", "Farming|Aliens"],                                         // Plants vs. Zombies
        ["Possession", 2007, "TA", "Zombies|Horror"],                                        // unreleased, Xbox 360
        ["Space Station Tycoon", 2007, "ST", "Space|Business"],                              // unreleased, Wii
        ["To End All Wars", 2007, "AT", "Military|History"],                                 // unreleased, Xbox 360
        ["Lawn of the Dead", 2008, "TCA", "Zombies"],                                        // Plants vs. Zombies
        ["Residential Evil", 2008, "TCAS", "Zombies|Life"],                                  // considered for Plants vs. Zombies
        ["Rat Race", 2008, "DCS", "Business|Comedy"],                                        // unreleased, PlayStation 3
        ["Faith and a .45", 2008, "AD", "Crime|History"],                                    // cancelled when Deadline Games closed
        ["This Is Vegas", 2008, "ACS", "ac-Card Games|City"],                                // unreleased, Xbox 360
        ["Earth No More", 2008, "AD", "Disasters|Post Apocalyptic"],                         // unreleased, Xbox 360
        ["Lux Tenebras", 2008, "D", "Horror|Mystery"],                                       // Amnesia: The Dark Descent
        ["Cave Game", 2009, "DSCT", "ac-Mining|Construction|ac-Survival"],                   // Minecraft
        ["Necessary Force", 2009, "AD", "Crime|Law|Detective"],                              // cancelled by Midway
        ["Agent", 2009, "ARD", "Spy"],                                                       // cancelled by Rockstar
        ["Milo & Kate", 2009, "SC", "Life"],                                                 // cancelled by Lionhead
        ["Mankind", 2010, "ADR", "Post Apocalyptic|Evolution"],                              // The Last of Us
        ["Gun Loco", 2010, "A", "Prison|Sci-Fi"],                                            // unreleased, Xbox 360
        ["Summer Camp Showdown", 2010, "CAS", "School|Extreme Sports|ac-Survival"],          // unreleased, Wii
        ["Stormlands", 2012, "RA", "Fantasy"],                                               // cancelled by Obsidian
        ["Copernicus", 2012, "RT", "Fantasy|Expedition"],                                    // cancelled when 38 Studios closed
        ["Sprout Valley", 2012, "SRC", "Farming|Life"],                                      // Stardew Valley
        ["Eclipse Colony", 2013, "ST", "Colonization|Space"],                                // RimWorld
        ["Flap Flap", 2013, "CA", "Airplane|Virtual Pet"],                                   // Flappy Bird
        ["Deep Down", 2013, "RA", "Dungeon|ac-Mining"],                                      // unreleased, PlayStation 4
        ["Cult County", 2014, "DA", "Horror"],                                               // unreleased, Nintendo 3DS
        ["Hunger", 2014, "DA", "Horror|ac-Survival|Dystopian"],                              // Little Nightmares
        ["Moonrise", 2014, "RTC", "ac-Monster Taming|Werewolf"],                             // shut down by Undead Labs in 2015
        ["Shadow Realms", 2014, "R", "Horror|Fantasy"],                                      // cancelled by BioWare
        ["Human Element", 2014, "ART", "Zombies|ac-Survival"],                               // cancelled, Robotoki
        ["Scalebound", 2014, "AR", "ac-Dragons"],                                            // cancelled, Xbox One
        ["Wild", 2014, "DSR", "ac-Survival|Evolution|Hunting"],                              // cancelled, PlayStation 4
        ["Blackroom", 2016, "A", "Technology|Horror"],                                       // cancelled, PC
        ["Fejd", 2017, "RADT", "Mythology|Medieval|ac-Survival"],                            // Valheim
        ["Spacemafia", 2018, "TCA", "Space|Crime|Mystery"],                                  // Among Us
        ["Fool's Gauntlet", 2018, "CA", "Comedy|ac-Theme Park"],                             // Fall Guys
        ["Stumble Chums", 2019, "CA", "Comedy|Sports"],                                      // Fall Guys
        ["Joker Poker", 2022, "CTR", "ac-Card Games"],                                       // Balatro

        ["Ping", 1980, "AC", "Abstract|Sports"], ["Lemonade Lawsuit", 1980, "ST", "Business|Law"],
        ["Space Commuters", 1980, "AC", "Space|Transport|Aliens"], ["Missile Suggestion", 1980, "AT", "Military|Aliens"],
        ["Asterisks", 1980, "AC", "Space|Vocabulary"], ["Rouge", 1980, "RAC", "Dungeon|Fashion"],
        ["Galactican't", 1980, "AC", "Aliens|Space"], ["Dug Already", 1982, "AC", "ac-Mining|Construction"],
        ["Burger Overtime", 1982, "AC", "Cooking|Business"], ["Second Position", 1982, "AS", "Racing"],
        ["Flight Delay Simulator", 1982, "S", "Airplane|Transport"],
        ["Load-Bearing Runner", 1983, "ACT", "Construction|ac-Mining"], ["Track & Yield", 1983, "AC", "Sports|Transport"],
        ["Shy Hunter", 1983, "A", "Spy|Hunting"], ["Dragon's Lawyer", 1983, "DRC", "ac-Dragons|Law"],
        ["Math Disaster!", 1983, "CS", "School|Disasters"], ["Fairly Good Pilot", 1984, "SAT", "Space|Airplane"],
        ["Boulder Stroll", 1984, "AC", "ac-Mining|Expedition"], ["Duck Stunt", 1984, "AC", "Hunting|Movies"],
        ["Mild Excitement Bike", 1984, "AC", "Extreme Sports|Racing"], ["Paperless Boy", 1985, "AC", "Business|Technology"],
        ["Balance of Flour", 1985, "TS", "Cooking|Government"], ["Where on Earth Are My Keys", 1985, "DC", "Detective|Life"],
        ["Little Commuter People", 1985, "SC", "Life|Transport"],
        ["Oregon Traffic", 1985, "SDT", "Transport|History|Wild West"], ["Mitten", 1985, "AR", "Fantasy|Fashion"],
        ["Casserolevania", 1986, "AD", "Vampire|Cooking"], ["Out for a Walk", 1986, "CS", "Life|Transport"],
        ["The Legend of Nigel", 1986, "DR", "Fantasy|Medieval"], ["Metronoid", 1986, "AD", "Rythm|Sci-Fi"],
        ["Arkannoyed", 1986, "AC", "Abstract"], ["Grown-Up Icarus", 1986, "AD", "Mythology|Life"],
        ["Dragon Request", 1986, "R", "ac-Dragons"], ["Mender of the Crown", 1986, "TS", "Medieval|Fashion"],
        ["Penultimate Fantasy", 1987, "R", "Fantasy"], ["Avenue Fighter", 1987, "A", "Martial Arts|City"],
        ["Single Dragon", 1987, "A", "Martial Arts|ac-Dragons"], ["Metal Bicycle", 1987, "AT", "Military|Spy"],
        ["After Dinner", 1987, "AC", "Airplane|Cooking"], ["Dungeon Intern", 1987, "RS", "Dungeon|Business"],
        ["NetSnack", 1987, "RC", "Hacking|Dungeon"], ["Police Request", 1987, "DS", "Law|Detective"],
        ["Maniac Pension", 1987, "DC", "Mad Science|Comedy"], ["Leisure Suit Gary", 1987, "DC", "Comedy|Fashion"],
        ["Pie Rates", 1987, "TCS", "Pirate|Cooking"], ["Ninja Garden", 1988, "AC", "Ninja|Farming"],
        ["Waistland", 1988, "RD", "Post Apocalyptic|Fashion"], ["Altered Breakfast", 1988, "A", "Werewolf|Cooking"],
        ["Skate or Dry", 1988, "AC", "Extreme Sports"], ["Textris", 1988, "C", "Vocabulary|Abstract"],
        ["Fourtris", 1988, "CT", "Abstract"], ["Mildly Annoyed Football", 1988, "SA", "Sports"],
        ["Slim City", 1989, "ST", "City|Fashion"], ["Mech Worrier", 1989, "AST", "ac-Mecha"],
        ["Quince of Persia", 1989, "DA", "Cooking|Time Travel"], ["Monkey Peninsula", 1990, "DC", "Pirate|Virtual Pet"],
        ["Railroad Cartoon", 1990, "SC", "Transport|Movies"], ["Dr. Maybe", 1990, "CS", "Hospital|Surgery"],
        ["Copilot Wings", 1990, "SC", "Airplane"], ["Mild Dog McCree", 1990, "A", "Wild West|Virtual Pet"],
        ["Mindsweeper", 1990, "CT", "Technology|Mad Science"], ["Solidarity", 1990, "CT", "ac-Card Games|Government"],
        ["Some Earth", 1990, "ST", "Evolution"], ["Civil Elation", 1991, "TS", "History|Government"],
        ["Lemons", 1991, "TC", "Disasters|Cooking"], ["Road Itch", 1991, "A", "Racing|Extreme Sports"],
        ["Sunset Rideshare", 1991, "A", "Wild West|Transport"], ["Moral Combat", 1992, "A", "Martial Arts|Law"],
        ["Shopping Kart", 1992, "CA", "Racing|Business"], ["Caesar Salad", 1992, "STC", "History|Cooking"],
        ["Alone in the Park", 1992, "DA", "Horror|Life"], ["Gecko the Dolphin", 1992, "DC", "ac-Deep Sea|Virtual Pet"],
        ["Fridge Racer", 1993, "AS", "Racing|Cooking"], ["Missed", 1993, "D", "Mystery"],
        ["Star Badger", 1993, "A", "Space|Virtual Pet"], ["Shadowjog", 1993, "RD", "Cyberpunk|Sports"],
        ["Virtual Firefighter", 1993, "AS", "Disasters"], ["The Unsettlers", 1993, "TS", "Colonization"],
        ["The Uninvited Guest", 1993, "D", "Mystery|Horror"], ["The Credible Machine", 1993, "CS", "Mad Science|Technology"],
        ["Day of the Tablecloth", 1993, "DC", "Time Travel|Comedy"],
        ["Tragic: The Blathering", 1993, "TC", "ac-Card Games|Vocabulary"], ["The Elderly Scrolls", 1994, "R", "Fantasy|Life"],
        ["Need for Brakes", 1994, "AS", "Racing|Transport"], ["System Mild Surprise", 1994, "AR", "Cyberpunk|Hacking"],
        ["Beneath a Partly Cloudy Sky", 1994, "D", "Dystopian|Cyberpunk"],
        ["Transport Typhoon", 1994, "ST", "Transport|Disasters"], ["Theme Car Park", 1994, "ST", "ac-Theme Park|Transport"],
        ["UFO: Enemy Quite Familiar", 1994, "T", "UFO|Aliens"], ["Ex-Con", 1994, "TA", "Prison|Aliens"],
        ["Primal Rave", 1994, "AC", "ac-Dinosaurs|Dance"], ["Chrono Tiger", 1995, "RD", "Time Travel"],
        ["Suggest & Concur", 1995, "T", "Military|Business"], ["Capitalization", 1995, "ST", "Business|Vocabulary"],
        ["Ace Wombat", 1995, "A", "Airplane|Virtual Pet"], ["Pamper Dragoon", 1995, "AC", "ac-Dragons"],
        ["Tenant Evil", 1996, "AD", "Horror|Life"], ["Pocket Lobsters", 1996, "RC", "ac-Monster Taming|ac-Deep Sea"],
        ["Tomb Returner", 1996, "DA", "Thief|Expedition"], ["Beige Alert", 1996, "T", "Alternate History|Military"],
        ["Tamagotcha", 1996, "CS", "Virtual Pet"], ["The Wrapper Rapper", 1996, "CA", "Rythm|Music"],
        ["Harvest Spoon", 1996, "SRC", "Farming|Cooking"], ["Persona Non Grata", 1996, "RD", "School|Government"],
        ["Falling Out", 1997, "RD", "Post Apocalyptic|Romance"], ["Petty Theft Auto", 1997, "A", "Crime|Thief"],
        ["Page of Empires", 1997, "TS", "Medieval|History"], ["Diabolo", 1997, "RA", "Dungeon|ac-Toys"],
        ["Dungeon Janitor", 1997, "ST", "Dungeon"], ["Gran's Tourism", 1997, "SC", "Racing|Expedition"],
        ["GoldenEar", 1997, "A", "Spy|Music"], ["Theme Dentist", 1997, "SC", "Hospital|Surgery"],
        ["Evenworld", 1997, "DA", "Dystopian|Aliens"], ["Armored Corduroy", 1997, "AS", "ac-Mecha|Fashion"],
        ["Monster Banker", 1997, "RS", "ac-Monster Taming|Business"], ["Dear Hunter", 1997, "SDC", "Hunting|Romance"],
        ["Treble Fishing", 1997, "SC", "ac-Fishing|Music"], ["Snack", 1997, "C", "Technology|Cooking"],
        ["Game Dev Sorry", 1997, "SC", "Game Dev"], ["Two-Thirds Life", 1998, "A", "Sci-Fi|Mad Science"],
        ["Stare Craft", 1998, "T", "Sci-Fi"], ["Thrift", 1998, "ADS", "Thief|Fashion"],
        ["Dance Dance Resolution", 1998, "C", "Dance|Rythm"], ["Army Menace", 1998, "TA", "ac-Toys|Military"],
        ["Unreal Fishing", 1998, "SC", "ac-Fishing"], ["Guilty Garments", 1998, "A", "Fashion|Martial Arts"],
        ["Somebody's Gate", 1998, "R", "Fantasy"], ["Noisy Hill", 1999, "AD", "Horror"],
        ["Slow Coaster Tycoon", 1999, "S", "ac-Theme Park"], ["Homework World", 1999, "TS", "School|Space"],
        ["Sensible Taxi", 1999, "AC", "Transport|Racing"], ["Honorable Mention", 1999, "A", "Military"],
        ["Beta Centauri", 1999, "T", "Space|Colonization"], ["Dino Mild Concern", 1999, "AD", "ac-Dinosaurs"],
        ["Neoprene Pets", 1999, "SC", "Virtual Pet|ac-Deep Sea"], ["Passenger", 1999, "AS", "Crime|Transport"],
        ["Super Mash Bros.", 1999, "AC", "Cooking|Martial Arts"], ["The Sums", 2000, "SC", "School|Life"],
        ["Counter-Offer", 2000, "AT", "Military|Business"], ["Hit-or-Miss Man", 2000, "A", "Assassin"],
        ["Deus Eggs", 2000, "AR", "Cyberpunk|Cooking"], ["Partial War", 2000, "T", "Military|History"],
        ["Everyone Lives Quite Long", 2000, "AD", "Spy"], ["Timesheet", 2000, "AS", "Time Travel|Business"],
        ["Adequate Dark", 2000, "A", "Spy|Sci-Fi"], ["Hello", 2001, "A", "Space|Aliens"],
        ["Animal Jaywalking", 2001, "SC", "Virtual Pet|Life|Law"], ["Attorney at Flaw", 2001, "DS", "Law"],
        ["Devil May Dry Clean", 2001, "A", "Horror|Fashion"], ["Minor Payne", 2001, "A", "Movies|Hospital"],
        ["Slight Fatigue", 2001, "AS", "Racing|Life"], ["Slight Advance", 2001, "T", "Military"],
        ["Loosehold", 2001, "TS", "Medieval"], ["Zone of the Vendors", 2001, "A", "ac-Mecha|Business"],
        ["Slightly Tricky", 2001, "AC", "Extreme Sports"], ["Topical", 2001, "ST", "Government"],
        ["Bewildered", 2001, "C", "Abstract"], ["Age of Apology", 2002, "T", "Mythology|Romance"],
        ["Rattlefield", 2002, "A", "Military"], ["Splinter Group", 2002, "AT", "Spy|Government"],
        ["Blood Drizzle", 2002, "AD", "Vampire"], ["Disaster Rapport", 2002, "D", "Disasters|Romance"],
        ["Freedom of Farce", 2002, "TR", "Superheroes|Comedy"], ["Call in Sick", 2003, "AS", "Military|Hospital|Business"],
        ["Rise of Stations", 2003, "TS", "Transport|History"], ["Geography Wars", 2003, "AC", "Abstract|School"],
        ["Diner Dawdle", 2003, "C", "Cooking"], ["Crookworm", 2003, "C", "Vocabulary|Thief"],
        ["Steve Online", 2003, "RST", "Space|Life"], ["Foible", 2004, "R", "Fantasy"],
        ["World of Craft Fairs", 2004, "RS", "Fantasy|Business"], ["Crusader Interns", 2004, "TS", "Medieval"],
        ["Suburb of Heroes", 2004, "RA", "Superheroes|City"], ["Mobster Hunter", 2004, "AR", "Crime|Hunting"],
        ["Near Cry", 2004, "A", "Expedition|ac-Survival"], ["Stingstar", 2004, "C", "Music"],
        ["Guitar Villain", 2005, "C", "Music|Rythm"], ["God of Wardrobes", 2005, "A", "Mythology|Fashion"],
        ["Brain Average", 2005, "C", "School"], ["Annoy All Humans!", 2005, "A", "UFO|Aliens"],
        ["Drama Center", 2005, "SA", "Hospital|Surgery"], ["Demo Crazy", 2005, "TS", "Government|Game Dev"],
        ["Intendogs", 2005, "SC", "Virtual Pet"], ["Psychonots", 2005, "D", "Mad Science"],
        ["Bread Rising", 2006, "A", "Zombies|Cooking"], ["Saints Queue", 2006, "A", "Crime"],
        ["Cooking Drama", 2006, "C", "Cooking|Movies"], ["Wee Sports", 2006, "CS", "Sports"],
        ["Assassin's Greed", 2007, "AD", "Assassin|History|Business"],
        ["BioSock", 2007, "A", "Alternate History|ac-Deep Sea|Fashion"], ["Porthole", 2007, "CD", "ac-Deep Sea|Sci-Fi"],
        ["Mass Defect", 2007, "RA", "Space|Sci-Fi"], ["The Twitcher", 2007, "R", "Fantasy|Hunting"],
        ["Fully Charted", 2007, "DA", "Expedition|Thief"], ["Rock Ban", 2007, "C", "Music|Law"],
        ["Fairly Long Ocean", 2007, "SC", "ac-Deep Sea"], ["Professor Latecomer", 2007, "DC", "Mystery|School"],
        ["Dead Parking Space", 2008, "A", "Horror|Transport"], ["Left for Bread", 2008, "A", "Zombies|Cooking"],
        ["Snore", 2008, "S", "Evolution|Life"], ["World of Glue", 2008, "C", "Construction"],
        ["Farming Stimulator", 2008, "S", "Farming"], ["Euro Duck Simulator", 2008, "S", "Transport|Virtual Pet"],
        ["Rhythm Tax Haven", 2008, "C", "Rythm|Business"], ["Little Big Patch Notes", 2008, "CD", "Game Dev|ac-Toys"],
        ["Aunts vs. Zombies", 2009, "TC", "Zombies"], ["Boredomlands", 2009, "RA", "Sci-Fi|Post Apocalyptic"],
        ["Farm Bill", 2009, "SC", "Farming|Government"], ["Just Dents", 2009, "CA", "Dance|Racing"],
        ["Love Minus", 2009, "S", "Romance"], ["Scribble Nots", 2009, "CD", "Vocabulary"],
        ["Dragon Aged", 2009, "R", "ac-Dragons|Life"], ["Red Shed Redemption", 2010, "AD", "Wild West|Construction"],
        ["Heavy Sighs", 2010, "D", "Romance|Mystery"], ["Root Ninja", 2010, "CA", "Ninja|Farming"],
        ["I Forget", 2010, "D", "Horror|Mystery"], ["Metro Every Ten Minutes", 2010, "A", "Post Apocalyptic|Transport"],
        ["Dim Souls", 2011, "R", "Fantasy"], ["Minor Craft", 2011, "DS", "Construction|ac-Mining"],
        ["L.A. Beige", 2011, "DA", "Detective|Movies"], ["Bridge Apologizer", 2011, "SC", "Construction"],
        ["Payday Loan", 2011, "A", "Crime|Business"], ["Skylenders", 2011, "AC", "ac-Toys|Business"],
        ["Catering", 2011, "DC", "Romance|Cooking"], ["Dishonest", 2012, "A", "Assassin|Thief"],
        ["The Jogging Dead", 2012, "D", "Zombies|Sports"], ["Candy Rash", 2012, "C", "Cooking|Hospital"],
        ["Plaque Inc.", 2012, "TS", "Hospital"], ["Remark of the Ninja", 2012, "A", "Ninja|Vocabulary"],
        ["The Last of the Cereal", 2013, "AD", "Post Apocalyptic|Life"], ["Papers, Thanks", 2013, "SD", "Government|Law"],
        ["Sturgeon Simulator", 2013, "S", "Surgery|ac-Fishing"], ["Don't Stare", 2013, "DS", "ac-Survival"],
        ["Crust", 2013, "AS", "ac-Survival|Cooking"], ["Dazed", 2013, "A", "Zombies|ac-Survival"],
        ["Inconvenience", 2013, "A", "Superheroes"], ["The Wolf Among the Laundry", 2013, "D", "Werewolf|Life"],
        ["Goatee Simulator", 2014, "SC", "Comedy|Fashion"], ["Five Nights at Grandma's", 2014, "TD", "Horror|Life"],
        ["Watch Hogs", 2014, "A", "Hacking|Farming"], ["Hearthscone", 2014, "TC", "ac-Card Games|Cooking"],
        ["Titan Tripped", 2014, "A", "ac-Mecha"], ["Density", 2014, "AR", "Sci-Fi"],
        ["The Long Nap", 2014, "SD", "ac-Survival|Life"], ["The Evil Without", 2014, "AD", "Horror"],
        ["Monument Alley", 2014, "CD", "Abstract"], ["Life Is Fine", 2015, "D", "Time Travel|Life"],
        ["Pocket League", 2015, "SA", "Sports|Racing"], ["Cities: Potholes", 2015, "ST", "City"],
        ["Prison Interior Designer", 2015, "S", "Prison|Fashion"], ["The Stay-Behinds", 2015, "TS", "Prison"],
        ["Crypt of the Tap Dancer", 2015, "AC", "Dance|Dungeon|Rythm"], ["Bloodbored", 2015, "AR", "Werewolf|Horror"],
        ["Dying Flashlight", 2015, "A", "Zombies"], ["Stardew Valet", 2016, "SR", "Farming|Transport"],
        ["Undercooked", 2016, "CS", "Cooking"], ["Some Man's Sky", 2016, "DS", "Space|Expedition"],
        ["Dimly Lit Dungeon", 2016, "RT", "Dungeon"], ["Outside", 2016, "DA", "Dystopian|ac-Survival"],
        ["Wristwatch", 2016, "D", "Expedition|Time Travel"], ["Planet Toaster", 2016, "S", "ac-Theme Park|Technology"],
        ["Horizon Zero Yawn", 2017, "AR", "Post Apocalyptic|ac-Mecha"], ["Weeknight", 2017, "A", "ac-Survival|Life"],
        ["Between Us", 2018, "CT", "Space|Romance"], ["Sea of Receipts", 2018, "DA", "Pirate|Business"],
        ["Beet Saber", 2018, "CA", "Rythm|Farming"], ["Too Pointy Hospital", 2018, "S", "Hospital|Surgery"],
        ["Trim World", 2018, "S", "Colonization|Fashion"], ["Frost Junk", 2018, "ST", "Disasters|City"],
        ["We Happy Enough", 2018, "DA", "Dystopian"], ["Entitled Goose Game", 2019, "CD", "Comedy|Virtual Pet"],
        ["Disco Geranium", 2019, "R", "Detective|Dance"], ["Parcel Stranding", 2019, "AS", "Transport|Post Apocalyptic"],
        ["Slay the Spider", 2019, "TC", "ac-Card Games"], ["Unsatisfactory", 2019, "S", "ac-Factory"],
        ["Cyberpunctual", 2020, "RA", "Cyberpunk"], ["Factorial", 2020, "ST", "ac-Factory|School"],
        ["Shades", 2020, "AR", "Mythology|Fashion"], ["Deep Sock Galactic", 2020, "A", "ac-Mining|Fashion"],
        ["Memes", 2020, "CS", "Game Dev|Comedy"], ["It Takes Too Long", 2021, "DA", "Life|Game Dev"],
        ["Wordful", 2021, "C", "Vocabulary"], ["Olden Ring", 2022, "RA", "Fantasy|Medieval"],
        ["Vampire Supervisors", 2022, "AC", "Vampire|Business"], ["Dave the Drier", 2023, "DS", "ac-Deep Sea"],
        ["Grudge", 2023, "DS", "ac-Fishing|Horror"], ["Penpal World", 2024, "RS", "ac-Monster Taming|Romance"]
    ];

    // The game date (30-year calendar) of 1 January 1980, 1981, ... 2026, from
    // _docs/gamedevtycoon date calculator.html.
    window.ACM.rivalTitleYears = [
        "0/1/1", "0/5/1", "1/1/1", "1/9/1", "2/3/2", "2/7/2", "2/11/2", "3/3/1", "3/5/4", "3/8/3", "4/5/1", "5/5/3",
        "6/2/4", "6/8/2", "7/2/1", "7/8/1", "8/8/2", "9/6/1", "10/1/3", "10/9/2", "11/4/1", "11/9/1", "12/4/1",
        "13/2/2", "13/5/4", "14/5/3", "16/9/3", "17/6/3", "18/11/1", "19/3/1", "19/6/4", "19/12/1", "20/6/1",
        "21/5/2", "23/9/3", "24/3/2", "24/8/4", "25/2/1", "25/9/4", "26/5/4", "27/1/4", "27/11/3", "28/5/3",
        "28/11/3", "29/5/3", "29/11/3", "30/5/3"
    ];
})();
