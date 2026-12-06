# Pinecone Prowler — roadmap

An original cozy stealth game: you are **Moss**, a shy forest giant raiding Hollowpine Campground for snacks while a developer, **Gideon Grube**, plans to pave it into a resort. Single file: `index.html` (HTML + canvas + vanilla JS, no build step). `window.__pp` exposes game state for headless testing.

## Done — Slice 1: core loop
- Top-down open world: den, forest, lake, 5 campsites, Snack Shack, Ranger Station
- Stealth: vision cones, line of sight, suspicion, bushes, noisy sprinting
- Ranger AI (patrol → investigate → chase → search); caught = drop backpack, sent home
- Raiding coolers, baskets, bins; backpack, hunger, stamina; den fridge and bed
- Day/night with lighting; raincoat disguise; coins and Snack Shack
- Pip the crow and a 6-step quest chain; autosave; keyboard and touch

## Done — Slice 2: the Town and the first job
- **3/4 tilted "diorama" camera** (closer to the original's look): ground is foreshortened, and pines, rocks, tents, tables, cars, lamps and buildings are drawn with height, walls and roofs, all depth-sorted with characters. Characters have legs, arms and walk cycles; trees fade when Moss walks behind them
- **Pinewick town** east of the campground: Main Street, sidewalks, crosswalk, the Stack 'Em Diner, Brambles General Store, Post Office, parking lot (with Grube's gold car), street lamps, bus stop, flagpole
- **Deputy Ruiz** patrols Main Street; townsfolk and pedestrians report an undisguised Moss to the nearest guard
- **Job system — Diner Line Cook**: 60-second ticket mini-game (9 ingredients, 7 recipes, harder ones unlock), tips for speed, accuracy bonus, grade, once per day, number-key shortcuts
- **Wardrobe** in the den + outfits from the store: Sweater & cap (silent running), Ranger-ish vest (guards barely notice)
- **Named townsfolk**: Dot Pickering (diner), Walt Brambles (store), Iris Okafor (post office), plus side quest *Special Delivery* (carry Iris's parcel to Gus at the Big Stump campsite)
- **Story**: eavesdrop on Grube and his assistant Kendra on the diner patio (11 AM–2 PM) → 30-day council-vote countdown in the HUD
- Save format v2 with automatic migration of Slice 1 saves

## Done — Slice 3: Proof, vehicles and the golf course
- **Drag-to-eat**: eating opens a close-up of Moss's face; drag food from the table into his mouth (mouth opens as food gets close, chomp animation). Picnic tables at every campsite now hold food you can feast on in place or drag into your backpack. Q / tapping a snack opens the same screen for backpack food
- **Camera & photo proof**: Iris sells a disposable camera. Photo mode (C) with a moving viewfinder; E snaps a real cropped photo of the scene. Evidence photos (footprints on the east lakeshore, mossy nest in the forest, fur tuft on the Elk Ridge fence) are scored on framing + distance (stars, /100), spoiled if someone sees you, and kept in a photo album on the desk in the den
- **Dr. Anita Holm** visits the Ranger Station 9–5; delivering the album triggers the species review and Grube's escalation
- **Hank Voss**, Grube's private eye, prowls the campground at dusk with a flashlight; if he photographs undisguised Moss the council vote moves up 2 days (once per day)
- **Vehicles**: bicycle (Brambles, 15 coins) and Walt's pickup (side quest *Truck Trouble*: fetch his tackle box from the lakeshore). E to get on/off, momentum, honk (H), noisy and more noticeable when undisguised
- **Pinewick Golf Club** north of town: 3-hole golf mini-game (aim, oscillating power meter, wind, sand, water penalties), 5-coin entry, prizes, best-score board
- **Caddy job**: 8 timed shots, hand Mrs. Thistlewood the right club for the lie and distance, once per day
- Save format v3 with migration from v1/v2 saves; touch controls gained a Cam button and Run becomes Honk while riding

## Done — Slice 4: Fishing, foraging and a dog
- **Hollowpine Highway**: one long paved loop road (yellow centre line) connecting the den, the campground, Pinewick's Main Street, the east side, the Bait & Tackle, the lake and back. Four cars drive it, stop and honk when Moss is in the way, and report an undisguised Moss
- **Fishing**: rod from Brambles (12). Cast from any lakeshore or the new wooden dock: hold to wind up (farther = bigger fish), hook when the bobber dips, then a reel/tension mini-game. 8 species (pumpkinseed to golden trout) depend on time of day, cast distance and rain. Fish log, bucket of 10, sell at **Bait & Tackle** (Marge) or cook at the den fire pit / any campfire into smoked fish
- **Foraging**: mushrooms spawn daily in the forest (chanterelle, morel, rare porcini, and the poisonous jack-o'-lantern look-alike). Basket of 12; the forager's guidebook on the den desk fills in; sell to Dot (she bins the poisonous ones)
- **Biscuit the dog**: a stray near the south of camp; feed her on 3 different days to adopt. Follow / Sit-and-stay / Sniff commands. Bark (B) makes everyone near her look at her for 5 s. Sniff mode shows a hot/cold meter to buried truffles under leafy trees (25 coins at the diner)
- **Weather**: 30% rain days: darker, rain particles, puddles with ripples, campers stay in tents 2 hours out of 3, fish bite faster and rare fish appear, the evidence footprints wash away
- **Story**: Grube's bulldozer crew (Big Earl and Deb by day, Stu the watchman by night) clears a forest corner east of the den. Hide the bulldozer keys and swap the crew's lunch in one night to win back a day on the council countdown
- Save format v4 with migration from all older saves; touch controls gained a Bark button

## Done — Slice 5: The mountain and the lake
- **The mountain**: the world now extends 1000 units north. A snowy mountain sits above the golf course with snowy pines, rocky peaks, a groomed ski run, a trail from the golf club, the **Ski Lodge** (Ingrid) and a **chairlift** with moving chairs and a liftie (Olaf). The rest of the new northern strip is dense forest
- **Skiing**: rent skis (6, for the day). Downhill time trial from the chairlift: steer through 12 gates, avoid trees, penalties for misses and crashes, prizes and a best-time board. **Ski patrol** job (once per day): rescue 6 stranded skiers on the way down. Hot cocoa at the lodge. Rain days become snow on the mountain
- **Canoe**: rent at the Bait & Tackle (5, for the day); it waits at the end of the dock. Paddle anywhere on the lake; get out near any shore, the dock or the island
- **Swimming**: Moss can wade and swim in the shallow ring of the lake (slow, drains stamina; when it runs out he scrambles ashore). Deep water stays off limits
- **Mystery island** in the middle of the lake (canoe only): Grandpa Root's cairn with his journal, 40 coins and a golden pinecone
- **Scuba**: buy gear (20). Paddle to the three bubbling dive spots and dive: side-view underwater mini-game with an air meter, lost items to collect, a grumpy pike that steals air, and a sunken treasure chest (60 coins + antique compass). Marge buys lake finds
- **Story**: search the site office trailer at night for Grube's bribe letter to Dr. Holm, mail it to the Gazette through Iris, and the council vote is delayed a week
- **The Pinewick Gazette**: a newspaper each morning with a headline built from what happened yesterday (bribe scandal, sabotage, Voss photos, the species review) plus local filler, weather and the countdown
- **Map (M)**: the whole world with the highway, buildings, trees, discovered places (12 to find), you, Biscuit and your goal star. **Menu (Esc)**: sound volume, newspaper on/off, reread today's paper, save now, start over. Map and Menu buttons sit beside the backpack
- Save format v5 with migration from all older saves; settings are stored separately

## Done — Slice 6: Town life
- **New town buildings**: Pinewick Clinic and Police station on the south side of Main Street, facing a new paved **town square** with a fountain; **Pixel Palace** arcade on Main Street (flashing neon)
- **Clinic job** (Dr. Patel, 8 AM–6 PM, once a day): 8 patients, match their symptoms to one of 6 remedies before the timer runs out (cheat sheet included)
- **Police desk job** (8 AM–8 PM, once a day): sort 8 reports into Traffic / Lost & found / Noise / Wildlife, answer the radio when it flashes, and quietly shred Bigfoot sightings. Shredded reports mean guards sometimes shrug off calls the next day
- **Arcade** (10 AM–10 PM): tokens (3 for 2 coins), three original canvas games (Worm Hunt, Timber Drop, Highway 9) with keyboard and touch controls, top-5 boards with initials entry, 5-coin bonus for a new #1
- **Home upgrades** (Home catalog on the den desk): bigger fridge (12 → 30), second backpack row (6 → 12 slots, shown as two rows), trophy shelf (biggest fish, golden pinecone, ski medal, golf trophy, photos, compass), rug colours (red, blue, green, plaid) and cave wall styles (bare, pine mural, starry ceiling)
- **The town reacts**: a rally in the town square (sign-waving ralliers, Dot's speech), SAVE HOLLOWPINE buttons on townsfolk and campers, and a **petition** quest: 10 signers around the valley, each with a small favour (a mushroom, a fish, a sandwich, a cocoa, a ski run, a police shift…)
- **Story finale for Voss**: Hank Voss stakes out the den. Buy joke bigfoot slippers, stomp a fake trail at 3 spots, have Biscuit bark near him, and he follows it to photograph a moose. Grube fires him; the Voss dusk patrols end
- Newspaper headlines for the rally, the petition, the moose and the "misfiled" Bigfoot reports
- Fixes: an adopted Biscuit no longer steals the E prompt from people and doors; bushes no longer grow inside the den or over buildings
- Save format v6 with migration from all older saves

## Done — Slice 7: Birds and badges
- **Birdwatching**: 20 bird species (robin, chickadee, Steller's jay, pileated woodpecker, great horned owl, heron, loon, mallard, kingfisher, bald eagle, ptarmigan, nutcracker, raven, sparrow, pigeon, rufous hummingbird, goldfinch, waxwing, evening grosbeak, snowy owl) spread across forest, lake, mountain, town, campground and the sanctuary. Each has its own time of day, and some only come in certain seasons. Birds hop and peck, and fly off if Moss walks too close (wider if he runs or drives; hiding in a bush keeps them calm). Camera photos of birds are scored (centred, size by distance, perched, rarity) and fill a **bird guide** on the den desk
- **Binoculars** (Brambles, 10 coins; V key or Binoc button): a twin-lens zoom that names the bird in view and its rarity
- **Rosa's bird sanctuary** north-west of the lake: meadow, feeders, a bird hide, and Rosa, who gives photo requests ("a Great blue heron, lakeshore, at dawn") for 18–34 coins
- **Ranger badge book**: 25 badges across the whole game, with a popup (batched as "+N more") and a badge page in the Menu and on the desk
- **Seasons** every 7 days: summer → autumn (orange and red leafy trees, golden grass, fallen leaves) → winter (snow over the whole map, snowy trees, frozen walkable lake with an ice-fishing hole, no canoe or diving, snowfall instead of rain) → spring (pink blossoms, wildflowers). Two seasonal fish: burbot (winter) and brook char (spring), for 10 species in total. Seasonal birds and newspaper headlines
- **Story**: the council sets the vote (10 days). Dr. Holm needs a photo of the creature itself. Choose who you trust to take it (Pip and Biscuit try their best…), pick the place (den, lakeshore at dawn, mountain lookout) and how much Moss shows (shadow, half hidden, full portrait). A hand-drawn portrait goes into the album, and each friend reacts in their own way. Deliver it to Holm
- **Look**: grass tufts everywhere, lake shimmer, a soft vignette, warm morning and golden-hour colour grading, and seasonal tints
- Fixes: Pip and people now beat an adopted Biscuit for the E prompt; the phone clock wraps
- Save format v7 with migration from all older saves

## Done — Slice 8: The vote (finale)
- **Town Hall** on the town square (columns, clock, flag). When the countdown ends after the portrait is delivered (or you pick "Go to the vote" in the menu), quest "Vote day" sends you there (9 AM–6 PM). If the countdown runs out before the story is ready, the council postpones 3 days
- **Moss's choice at the door**: walk in disguised, or take off the disguise and walk in as himself. This changes the scene (Grube panics, Deputy Ruiz: "He's waiting in line, sir"), the score and the ending text
- **Council scene** built from what you did: Dot's petition, Iris and the Gazette, Walt and the moose, Rosa's birds, Dr. Holm's evidence and the portrait
- **Tally** (max 102): evidence photos, portrait, petition, sabotage, bribe letter, moose photo, badges, bird guide, friends, and walking in as yourself. 70+ → **Hollowpine Provincial Park**; 40+ → **the little lodge**; less → **the mountain camp** (bittersweet)
- **Endings**: an illustrated scene per ending, rolling credits for the whole cast, Pip's epilogue line and a newspaper headline the next morning
- **Changed world after the vote**: park (bulldozer gone, flowers, ranger booth, "HOLLOWPINE PARK" sign, crew and Grube gone), lodge (a small Hollowpine Lodge replaces the bulldozer), mountain (construction continues; a new camp west of the ski run). If Moss revealed himself, people no longer panic when they see him
- **New Game+** on the title screen after any ending (all outfits, binoculars, 50 coins). New badge **Keeper of Hollowpine** (26 total)
- **Polish**: first-time tips (raiding, hiding, eating, disguise, map and menu), a "What can I do now?" list in the menu (goal, open jobs and venues, birds, fishing, foraging, badges), and a tree spatial grid that speeds up collision and line-of-sight checks
- Save format v8 with migration from all older saves (veteran saves skip the tips)

## Done — Slice 9: Extras and polish
- Procedural WebAudio music per area (camp, town, mountain, night), plus birdsong, crickets and rain ambience. Main volume controls everything; a separate Music slider controls music.
- Holidays on a 28-day calendar: Halloween night (day 14: campers in costumes don't react to Moss, trick-or-treat for candy), Winter Festival (day 18: lights, a tree, sledding on the golf hill), Spring Fishing Derby (day 26: leaderboard, prizes at 6 PM). The newspaper announces each one the day before.
- Post-vote jobs: park ranger rounds (park ending), lodge kitchen (lodge ending), mountain trading post (mountain ending).
- Accessibility: remappable keys, high-contrast HUD, relaxed mode (slower suspicion and chases), large touch buttons.
- Controls card on first launch, save export/import code in Settings. Coin prices were reviewed against job pay and left unchanged.
- Save format v9 with migration.

## Done — Slice 10: Seasons of the valley + character animations
- Juniper's travelling wagon: shows up on some days (the newspaper says where), 9 AM to 7 PM, at the Snack Shack, the town square or the ski lodge. Sells two rare outfits (Lumberjack flannel, Rain poncho), a storm lantern and den furniture (lamp, radio, fern, quilt).
- Weather events: a thunderstorm on day 10 of each 28-day cycle (and some other rainy days) with lightning, thunder and a town blackout; hang lanterns on 4 dark lamp posts to relight Pinewick. A summer heatwave (days 4–5) drains hunger and stamina faster (swim to cool off) and brings an ice cream truck job.
- Valley stories (after the vote): five 3-step side stories from Dot, Walt, Iris, Rosa and Olaf, tracked in the side panel, quest arrow and a "Valley stories" menu.
- Photo book: flip through photos two pages at a time and write captions. The album now keeps 12 photos.
- Performance options: pause far-away people, 30 fps cap, low detail.
- Character animations: walk squash and lean, sprint dust, breathing and blinking, idle yawns, stretches, scratches and look-arounds, dancing to the den radio, eating with chomping cheeks and crumbs, rummaging when raiding, crouching in bushes with peeking eyes, startle hop with "!" when noticed, swim strokes and splashes, sleeping in bed with floating z's, coin sparkles, campers flailing when they flee, and z's over sleeping campers.
- 4 new badges. Save format v10 with migration.

## Done — Slice 11: Friends and festivals + a bigger valley
- Bigger map: the town, golf club and mountain moved 1000 units east of the campground, and the mountain moved 500 units further north. The world is now 4950 wide. Old saves are moved to match.
- New wilds between the biomes: Whispering Woods (a creek with two road bridges, an old fire lookout that reveals the whole map, Halfway Glade, wild berry bushes) and Pine Ridge on the trail up to the ski lodge. Road signs point the way.
- Campfire nights at the den (6 PM to midnight): invite up to 3 friends (Pip, Biscuit, finished valley-story townsfolk) and roast marshmallows to golden for friendship hearts.
- Cooking pot at the den: combine two of fish, mushroom, apple and berries into 10 recipes with a recipe book.
- Summer lake swim race at the dock (tap left/right in turn) and an autumn pumpkin-carving contest on the town square (design a face, then time your cuts).
- Collection log: every food, outfit and furniture item with silhouettes for ones not found yet.
- Gamepad support: stick or d-pad moves, A use, B eat, X outfit, Y camera, RB run, LB map, Start menu; d-pad picks buttons in menus.
- 5 new badges. Save format v11 with migration.
- Coordinates: town/golf/mountain x positions are the old ones plus 1000; mountain y positions are the old ones minus 500.

## Done — Slice 12: Wild neighbours + side quests
- Wild animals: deer and rabbits in Whispering Woods, mountain goats on Pine Ridge, ducks on the lake. They wander, and run off if Moss sprints, rides or makes noise nearby. Walk up gently and feed them wild berries: after 3 feedings, that species trusts Moss for good and follows with hearts.
- Creek fishing at three pools along the creek, with four creek-only fish (brook trout, mottled sculpin, creek chub, rare cutthroat trout).
- Hidden falls up the creek with a cave: the first fire lookout climb reveals three stone cairns, each with a map piece, and the chest behind the waterfall holds Grandpa Brambles' treasure (80 coins and a golden pinecone).
- Valley bus: stops at the campground, Whispering Woods, Pinewick and the ski lodge. 3 coins a ride, 7 AM to 9 PM, needs a disguise.
- Weather by biome: dawn fog in Whispering Woods (animals are calmer in it), and frost plus snow showers on Pine Ridge in autumn and spring.
- Bramwell the hermit lives at Halfway Glade and doesn't mind Moss's fur.
- Five side quests, available before the vote: The deer whisperer (Bramwell), Duck census (Rosa), Goat trouble (Olaf), Creek samples (Dr. Holm), Bus tour (Walt, after his truck quest). Side quests never interrupt main-quest conversations, and the NPC's normal chat follows a side-quest intro.
- The menu's "Stories & side quests" page lists everything. 4 new badges. Save format v12.

## Done — Slice 13: Seasons festival and more neighbours
- Valley Fair on the last day of every year (day 28 of each 28-day cycle), 10 AM to 8 PM on the town square, with bunting and four booths. Ring toss (time your throws), pie eating (tap fast for 8 seconds against three rivals) and a berry race (catch falling berries, dodge rotten ones) each give prize tickets, one go per booth. The prize booth trades tickets for cotton candy, caramel apples, a fair pennant, a plush moose and the Blue ribbon. The protesters take fair day off, and the newspaper announces it the day before.
- Three new neighbours with homes and daily routines: Juno the beekeeper (a cottage and hives in Whispering Woods), Captain Pell (a lakeside cabin, mornings by the dock, afternoons at the Bait & Tackle) and Tess the painter (a cabin below Pine Ridge). Each has a 3-step side quest: Bee swarm (honey), Message in a bottle (ship in a bottle) and Three views (valley painting).
- Den visitors: once befriended, deer and rabbits visit the den door, ducks swim in a new den pond and a goat stands on the den roof (7 AM to 7 PM).
- Beaver dam on the creek: it grows over about 9 days after Moss first finds it. Once finished, the upstream creek pool has more cutthroat and brook trout, and the downstream pool goes shallow (mostly sculpins).
- Valley journal: automatic day-by-day notes (weather, holidays, discoveries, new goals, badges, first catches, quests, fair results).
- Fix: trees removed for clearings (creek, lookout, glade, falls, homes, ponds) no longer stay visible as see-through ghosts.
- 5 new badges. Save format v13.

## Done — Slice 14: Den makeover and friendships
- Back room: dig through the cave behind the den (40 coins) for a second room, entered through the cave.
- Decorating ("Decorate the den" in the menu, at home): move any movable furniture (pick it up, walk to a spot, press E to place, R to flip, Esc to cancel) within the den or back room. The den catalogue sells a bookshelf, armchair, aquarium and hammock. The radio's dance spot and the lamp's light follow the furniture.
- Friendships with 10 named townsfolk (Dot, Walt, Iris, Rosa, Dr. Holm, Olaf, Juno, Captain Pell, Tess, Bramwell). Talking opens a friend menu: chat (daily points) or give a gift (loved, liked, neutral or disliked foods; one a day). Each has a birthday: party hat, birthday toast and double points for gifts. At 3, 6 and 10 hearts a letter arrives in the new den mailbox the next day (a thank-you, a favourite food, then a keepsake and 25 coins). The Friends page shows hearts, birthdays, loved gifts and keepsakes. Side quests and main-quest talks still come first.
- Pip's tricks: teach loop-the-loop, a crow dance and fetching with snacks. Once a day Pip fetches coins or one of 6 shiny collectibles.
- Stargazing: a telescope on Pine Ridge (9 PM to 4:30 AM, clear nights). Five valley constellations, two or three visible each season; hold the viewfinder on one to name it. Three found earns a star map for the den.
- Photo styles in the photo book: 6 filters and 5 frames per photo.
- 7 new badges. Save format v14.

## Done — Slice 15: Rival and mysteries + areas, ranger response, sasquatch look
- New Moss: a taller, ape-like sasquatch with a pointed head crest, flat face, heavy brow, long arms to the knees, shaggy fur tufts and big feet. All outfits and hats redrawn to fit.
- Areas: the valley is split into five areas (den and lake, campground, Whispering Woods, Pinewick, Pine Ridge and ski hill). The camera stays inside the current area, with black beyond its edges. Walking into the next area fades to black, shows the area name, and walks the clock forward a few minutes.
- Ranger response: anyone who notices Moss (campers, townsfolk, drivers, Dex's camera traps) calls the ranger. The nearest ranger or deputy comes straight for Moss, getting there quickly even from far away and tracking him by radio for a few seconds. If caught, Moss loses all the food in his backpack and is sent back to the den. The den and back room are a safe hideout: no one can call the ranger there, and a chasing ranger gives up.
- Rival: Dex Malloy of Cryptid TV parks his van in Whispering Woods (from day 3) and sets 4 camera traps a day around the valley. A trap with a red cone snaps Moss if he's undisguised (or sprinting), which calls the ranger. Sneak up from behind and unplug traps (+2 coins). After 8 unplugged, Dex gives up and leaves (+40 coins).
- Mysteries: the mystery notebook holds three mysteries (lights over the lake, missing gnomes, ghostly lodge bell), with clues found around the valley at certain times (glowing ? marks) and a multiple-choice solve (+30 coins each).
- Night market on full-moon nights (every 14 days, 8 PM to 1 AM) on the town square, with a full moon in the sky: moonlight snacks, curiosities (moon lamp, garden gnome) and Madame Luna's fortunes, which give hints.
- Seasonal fishing tournaments: Summer Bass Bash (day 6), Autumn Trout Trot (day 12) and Winter Ice Classic (day 20), plus the Spring Derby. Results at 6 PM; wins put a trophy in a new trophy cabinet in the back room.
- Valley album: an auto-advancing slideshow of the ending, journal highlights, photos (with their styles), friends and stats.
- 5 new badges. Save format v15.

## Done — Slice 16: Hide and seek + tall trees + pricier upgrades
- Much taller trees: pines about 2.15× taller (round trees about 1.55×), towering over Moss. Trees fade when Moss walks behind them.
- Pricier upgrades: everything you keep costs 10× more (for example binoculars 100, fishing rod 120, bike 150, sweater 120, vest 200, scuba 200, camera 80, backpack row 300, back room 400, wagon and catalogue furniture 100–250). Food, rentals, bus fares and tokens are unchanged; job pay is unchanged, so upgrades take real saving.
- Hiding spots: 7 hollow logs and 3 dumpsters to climb into (E or move to climb out; a ranger who saw you get in will pull you out), plus 8 tall-grass patches that hide Moss when he stands still or sneaks.
- Sneak: hold X (remappable) or tap the Sneak touch button. Half speed, half as noticeable, crouched pose.
- Footprints in snow (winter) and mud (rain): guards who spot fresh prints follow them. Roads, paths and town streets don't leave prints, and sneaking leaves faint ones guards ignore.
- Flashlights: at night, guards carry flashlights with a narrower, longer beam.
- Area exits: labelled markers at every crossing between areas, plus an exit card under the area name on arrival.
- Most wanted: each ranger call adds a star (up to 5); a day without being spotted removes one. More stars means a faster ranger who arrives sooner and tracks Moss by radio for longer. The poster is at the Pinewick notice board; stars show next to the eye meter and in the newspaper.
- Chases now end after 7 seconds without seeing Moss.
- 3 new badges. Save format v16.

## Done — Slice 17: Bigger jobs, bigger rewards
- Job ranks: seven jobs (diner, clinic, police desk, caddy, park ranger, lodge kitchen, ice cream truck) each have 5 ranks at 0, 3, 7, 12 and 20 shifts, paying ×1, ×1.25, ×1.5, ×1.75 and ×2. Promotions show a toast and a journal entry. "Job ranks" in the menu shows progress.
- Pinewick Savings: a kiosk next to the arcade. Deposit or withdraw coins; 2% interest every morning, up to 40 a day.
- Dream purchases (at the bank, paid from coins then savings): a den cabin upgrade (1000: log porch, roof and chimney; wake up full and rested with pancakes), a motorboat (800: fast lake vehicle that also works at dive spots) and a snowmobile (900: fast on mountain snow, anywhere in winter).
- Daily task board in Pinewick (also in the menu): 3 requests a day from 11 kinds (raid, eat, fish, work a shift, bus, feed animals, camera traps, photos, hide, sneak, cook), 15–35 coins each plus a 25 coin bonus for all three.
- Wallet: coins earned and spent today and all time, by category (jobs, selling, daily tasks, bank interest, finds and rewards, shopping and fees, dream purchases).
- 4 new badges. Save format v17.

## Done — Slice 18: Lake and mountain adventures + messy eating + shop interiors
- Messy eating: in the snack screen, Moss's furry arm reaches out and carries each food to his mouth. Every bite splatters coloured goo (matching the food) on his face, which drips and stays. In the world, Moss lifts food to his mouth with his arm, and the goo shows on his face until it wears off after a few in-game hours or he swims in the lake. The snack-screen face is now a sasquatch face to match his new look.
- Shop interiors: the diner, store, post office, clinic, police station, arcade, golf pro shop, ski lodge and Bait & Tackle each have a walk-in room with its own decor and the shopkeeper behind the counter. Each room is its own screen: walk to the counter to shop or take a shift, and to the EXIT mat to leave. Opening hours and the disguise rule apply at the door. (The rooms live in the closed-off north strip, each walled in.)
- Motorboat race: 2 laps of 8 buoys around the lake, starting at the green buoy. Snowmobile time trial through 7 flags down the ski hill. Leaderboards against townsfolk times, 60 coins for a daily win, and a "Race records" page.
- Shipwreck dive: motorboat only, needs scuba gear. An underwater swim mini-game with an air meter; four treasures (a 150-coin strongbox among them) plus loose coins, once a day.
- Ice cave on the mountain: three sliding-ice puzzles (solver-checked: 4, 3 and 5 moves). Solving all three gives the great ice crystal and 100 coins.
- Room names and floors: name the den and the back room (the den name shows in the area banner, the back room name on entry), and pick a back-room floor from 6 (2 need the cabin).
- Weekend camper family: the Fernsbys camp in the campground every weekend (days 6 and 7 of each week) with one request a week from 6 kinds (60 coins each, plus Ollie's drawing for the den the first time).
- 5 new badges. Save format v18.

## Done — Slice 19: Inside stories + the Long Road + Big City
- New interiors: the Ranger Station (wildlife report and a daily lost & found), Town Hall (archives, valley census, a permit stamp; the council story still runs from the counter), the Snack Shack kitchen (Bev's counter) and Juno's cottage (wildflower honey).
- Shopkeepers walk along the back of their shops and come to the counter when Moss is near. Sprinting into shelves, racks or boxes knocks things over: the keeper shouts, and three knocks gets Moss thrown out.
- Diner kitchen after hours: a back door behind the diner, open 10 PM to 6 AM. A night cleaner mops back and forth with a sight cone (sneak to stay unseen); three leftover plates a night.
- Photo booth in the arcade room (10 coins): a three-pose framed strip goes into the photo book.
- Seasonal decorations in every room: pumpkins in autumn, string lights in winter, flower pots in spring, bunting in summer.
- The Long Road: a two-lane highway east from Pinewick, about 10,000 ft (111,000 px) long, winding through forest to Big City. It has mile signs, passing traffic, and two rest stops (snacks, plus a motel nap). On foot it takes about 12 minutes. The valley itself keeps its size, because its ground is one pre-drawn image.
- Cars: Valley Motors (just east of town) and Big City Motors sell the Hatchback (4,000 coins, speed 600), Camper van (7,500, speed 520, sleep in it at night) and Sports car (20,000, speed 1000; the whole road in under 2 minutes).
- Big City: about 12,000 px of streets, avenues and crosswalks with procedural buildings (lit windows at night), pedestrians, a park, a harbor, the Grand Hotel, Le Grand Moose restaurant, City Hall, Police HQ, the Museum of Oddities and Skyline Tower.
- Taxi job: start a shift at the taxi stand (needs your own car). 5 timed fares per shift, paid by distance plus speed bonus, with an arrow to each pickup and drop-off.
- Speedway Karts: buy a pro kart (6,000 coins), then race the Bronze, Silver and Gold cups (entry 100/300/800, 1st prize 500/1,500/4,000) in a 3-lap top-down mini-game against 3 AI karts. The Gold Cup gives a golden helmet for the den.
- Six very hard Big City side quests: Mayor Rook (10 fares, then donate 2,000; gives the Key to the City), Chef Amara (three cooked dishes), Detective Lin (night-time stakeouts), Coach Petra (park-to-harbor run in under 34 s), Harbor master Nell (a 100 cm+ sturgeon plus smoked fish) and Rev (win all cups).
- 6 new badges. Save format v19.

## Done — Slice 20: City life + Port Aurora + collapsible quests
- Collapsible quests: the ▾ button on the quest panel (or the J key) shrinks it to a small "Quests" tab, and tapping "Side quests" folds the side-quest list into a one-line count. Side quests now show one per line. Both choices are remembered.
- Skyline Apartments in Big City: rent for 300 coins a week or buy for 25,000. The apartment has a bed (sleep until morning), a fridge linked to the den fridge, and a laptop furniture catalog (rug, sofa, TV, lamp, fig tree, aquarium, painting) whose items appear in the room.
- City jobs: food delivery by bike from Le Grand Moose (4 timed orders; the restaurant fetches your bike), window washing on Skyline Tower (a 35-second tap-to-scrub mini-game with pigeons, once a day), and museum night guard (10 PM to 2 AM: catch 3 thieves among the exhibits). The museum also opens by day with five exhibits and Curator Ola.
- City disguises and police: Fitz & Finch Tailors sells a business suit with sunglasses (3,000 coins). Five officers patrol the sidewalks with sight cones. Undisguised Moss gets spotted fast, a country outfit slowly, the suit (or captain's outfit) never. Chases last until you get 360 px away for 5 seconds or duck indoors; getting caught means a fine of up to 150 coins, losing your snacks, and a walk to the city limits.
- Transit: 4 subway stations (5 coins a ride), a railway along the Long Road with a passing train, and trains between Pinewick Station and Big City Central (60 coins). Express trains and flights to and from Port Aurora unlock once you have reached it by road.
- Big City Festival on day 6 of every week (once a season): bunting from 5 PM, a festival stall (snacks plus a free lucky draw), a parade of floats down the middle street from 6 to 9 PM (join it for 100 coins), and fireworks from 9 PM.
- Port Aurora: a second city at the very end of a 24,700 ft Coast Road (palms, beach, sea, mile signs and two seaside rest stops), about 272,000 px past Big City. It has pastel streets, a bay with three piers, a lighthouse and a Ferris wheel (a photo for the book).
  - Aurora Auto & Marine sells every car plus a stretch limo (35,000; taxi fares pay double), a rocket supercar (90,000; speed 1,800), a jet ski (15,000) and a yacht (60,000). The boats ride on the bay and the sea.
  - The Mega Mall sells a jukebox, a golden Moss statue, a neon sign and a snorkel kit for the den, plus a sea captain's outfit.
  - There's also the Seashell Inn, flights home from Aurora Airport, and Admiral Kestrel's side quest: sail round three bay buoys for 5,000 coins.
- 10 new badges. Save format v20.

## Done — Slice 21: Island hopping
- The Open Sea: a new area east of Port Aurora's bay (x 420,000 to 470,000), reached by jet ski or yacht. Three islands, each with a dock, plus a creature, a secret and a treasure:
  - **Turtle Isle:** Old Shelly the sea turtle asks you to guide her five hatchlings to the water (walk close and they scurry seaward). She then reveals the cave behind the waterfall: 800 coins and a turtle-shell lamp.
  - **Parrot Peak:** a smoking volcano. Captain Squawk the parrot blurts out a pirate's 3-symbol code (different every game), which opens the carved stone door: 1,500 coins and a pirate treasure chest.
  - **Fog Rock:** misty, with a ruined lighthouse. At night, Glow Crabs circle a patch of sand; dig there for 1,200 coins and a ghost lantern.
- Deep-sea fishing: 8 bubbling spots on the open sea (press E while in your boat; needs a rod). A reel-and-tension mini-game with 6 new fish: mahi-mahi, bluefin tuna, blue marlin, swordfish, giant squid (night only) and a rare golden grouper. A 6-fish cooler, personal records, and the new Aurora Fish Market to sell your catch by size.
- Aurora Beach on the east end of Port Aurora, with umbrellas and palms:
  - **Sandcastle contest:** once a day, 10 coins. A block-stacking mini-game; beat three rivals for 300 coins and a golden spade trophy.
  - **Surfing:** 20 coins. Three waves to switch between, shells to grab, rocks and gulls to dodge; 4 coins per shell.
  - **Lifeguard job:** once a day. Swim out to 4 swimmers shouting HELP, 60 coins each rescue.
- Seaplane (50,000 coins at Aurora Air Charter, next to the airport): free flights between six seaplane docks (Hollowpine Lake, Big City harbor, Port Aurora pier and the three islands).
- Storm-at-sea rescue: after Round the Bay, Admiral Kestrel sends you after the lost fishing boat Little Gull. The storm darkens the sea, adds rain and pushes your boat around. Follow the beacon signal meter, reach the boat, and tow it back to the pier within 3 minutes for 4,000 coins and the crew's signed lifebuoy.
- 5 new den treasures, 11 new badges. Save format v21.

## Done — Slice 22: Snow peaks and sky + every building has an inside + talk to everyone
- Doors fixed: Moss now walks straight in when he pushes into any door (hold up for a moment), and walks out by stepping onto the EXIT mat. Every door has a small bobbing ▲ marker. (Before, doors only worked with E and many buildings had no door, so walking into them just bumped a wall.)
- Every building can be entered:
  - Shared home, shop, office and lobby rooms are dressed up per building, each with its own resident or keeper.
  - New doors: about 120 houses, shops, cafés and offices across Big City, Port Aurora and Frostpine, plus the valley's lakeside cottage, ridge cabin and bird hide.
  - Homes give a snack once a day, offices pay 25 coins for filing once a day, and shops and cafés sell snacks.
  - Places that used to pop a menu (rest stops, car dealers, train stations, hotel, police HQ, restaurant, city hall, tailor, Skyline Tower, Aurora's dealer, mall, inn, market, airport and air charter) now open into a room, and the old menu is at the counter.
- Talk to everyone: every person in the valley can be talked to (when disguised; otherwise they scream), and so can the pedestrians walking around Big City and Port Aurora.
- Frostpine Pass: a winding road north from the Long Road (about 2,500 ft), going from grass to deep snow, with snowy pines. It leads to Frostpine, a ski town of 9 buildings: Frostpine Lodge (sleep and cocoa), Ski Patrol HQ, Cocoa Corner, Alpine Outfitters (honey) and homes. There's also a frozen lake, sled-dog kennels, a balloon field, mountains on the skyline and four townsfolk.
- The gondola to the Snow Peaks summit (15 coins once, then free), with moving cabins.
- Hot-air balloon rides (200 coins) from Pinewick to Frostpine or back. You float over the den, lake, campground, woods, town, ski hill and the pass. Press E or 📷 at 7 photo spots to save real screenshots to the photo book.
- Yuki the yeti cousin, a 5-part friendship story: honey, the town lights at night, an ice-derby win, a balloon ride, and then a snow globe and 2,500 coins.
- Ice fishing derby (tap the hole whose bobber dips; 45 s; beat three rivals for 400 coins and a trophy) and dog-sled race (steer, hold MUSH using stamina, dodge trees; 350 coins and a trophy for 1st).
- Avalanche rescue: Chief Sven sends you up the slopes in the snow with a beacon meter to dig out 3 buried skiers in 150 s. You get 3,000 coins and an avalanche beacon the first time, then a 400-coin daily drill.
- 4 new den items, 9 new badges. Save format v22.

## Done — Slice 23: Desert and canyon + more side quests + more to buy and sell
- The Dusty Road: a dirt road south from the Long Road (about 2,200 ft) that turns from grass to sand, with pines giving way to cacti.
- Sandy Springs, an oasis town: a palm-ringed pond and 8 adobe buildings, all walk-in. The Trading Post, Cactus Cantina, Dune Buggies, Starlight Observatory, homes, shops and a café. Five new townsfolk: Professor Bones, Cactus Carla, Mechanic Dusty, Astronomer Stella and Sheriff Rae.
- Cactus garden: 10 cacti with prickly pears to pick once a day (a new snack).
- Fossil dig: 6 marked spots by the dig tent, 3 digs a day. You find the 6 T. rex bones, gems (geode, quartz, turquoise) or coins. Assemble the skeleton in a puzzle for 3,000 coins and a mini T. rex model; the skeleton then stands in the Big City Museum of Oddities.
- The Red Canyon: a winding red canyon with walls and 8 rocks to crack once a day for gems.
- Dune buggy (8,000; speed 720) and a 3,000-coin rally tune-up. The Canyon Rally is a steering mini-game in three cups (Bronze, Silver, Gold; prizes up to 5,000), very hard on Gold.
- Starlight Observatory (after 9 PM): find and tap the stars of 5 constellations, and each one is saved as a photo in the photo book.
- Sandstorm rescue: Sheriff Rae sends you into the dunes with a beacon meter in a sandstorm haze to find Dr. Ada Quinn and lead her back, for 3,500 coins and an explorer's compass.
- More to buy and sell: the Trading Post buys gems, deep-sea fish, and any snack from your backpack, and sells a cowboy hat & poncho outfit, a turquoise lamp, woven rug, potted cactus, dreamcatcher, sand art and desert snacks. The Cantina sells tamales, churros and pears. Three new snacks.
- 7 new side quests: Prickly Business (Carla), Canyon King (Dusty), The Whole Sky (Stella), Rock Hound (Professor Bones), Rare Tastes (Collector Vance in Big City), The Golden One (Fishmonger Gale in Port Aurora) and Snowman Supplies (Kid Pippa in Frostpine).
- 8 new den items, 10 new badges. Save format v23.

## Done — Slice 24: Rainforest and ruins + "You got it!" cutscenes + the Grand Celebration
- Item-get cutscene: whenever Moss gets something special (any vehicle's keys, the seaplane, apartment keys, the kart, fishing rod, scuba gear, every outfit and den treasure), the screen dims and Moss holds the item up over his head. Rainbow rays spin behind him and the item name flashes through colors, with a fanfare. Several items queue up. It fades after about 3.5 s or on a tap, and never blocks the game.
- The Misty Jungle: east of the open sea (x 470,000 to 500,000). Reach it by river ferry from Port Aurora's third pier (60 coins), or sail your own boat up the winding river. Misty overlays, giant trees and a riverbank landing.
- Canopy Hollow: 6 treehouses on stilts joined by sagging rope bridges, all walk-in (including Chief Mako's hut, the fruit stall selling mangoes and coconuts, and the guide hut), plus three villagers.
- Rare animals: a toucan, a three-toed sloth, a poison dart frog, a jaguar and a tapir roam their habitats. Feed each a mango to befriend it (friends follow you around), then talk again to take its portrait for the photo book.
- Ancient ruins: a tablet reveals the order (random per game) for 4 glyph pressure plates you step on in the right order, and two sun-stone mirror puzzles steer a sunbeam to a jade gem. With both seals open, the hidden temple gives a golden sasquatch idol and 5,000 coins.
- Canopy zipline (once a day: pull up over branches, drop to grab fruit) and a river rafting race (once a day, 30 coins: steer around rocks, paddle with stamina; 500 coins for 1st).
- The Grand Celebration: a PARTY signpost near your den. Once you've found the temple and visited at least 4 faraway places, Pip throws a fireworks party. Friends from every place you've visited line up and wave, and you get 10,000 coins and a Valley Legend trophy. You can replay it any time.
- 2 new snacks, 2 new den items, 10 new badges. Save format v24.

## Done — Slice 25: Polish and secrets + Sunfall Isle
- Sunfall Isle: a big tropical island far out at sea, about 5,000 ft south of Port Aurora across the Deep Blue (distance buoys and spouting whales on the way). Sail there in your own boat, take the Sunfall ferry from Port Aurora's first pier (150 coins), or fly the seaplane (new Sunfall dock). On the island:
  - **Resort row (all walk-in):**
    - Sunfall Resort: a suite to sleep in and a buffet.
    - Island Shop: aloha shirt outfit, treasure maps, a tiki mask, conch shell and ship in a bottle; buys pearls.
    - Smoothie Bar: smoothies; buys coconuts.
    - Dive Shop: snorkel; buys pearls at the best price.
  - **Things to do:**
    - Reef snorkelling mini-game: swim for pearls, dodge jellyfish, watch your air.
    - Luau dance-off at night: a 4-lane rhythm game.
    - Treasure maps that mark Xs to dig up (4 chests with coins and den treasures).
    - 8 coconut palms to shake each day.
    - A volcanic hot spring that restores stamina.
    - A volcano lookout that takes a sunset photo.
    - A smoking volcano, a pirate shipwreck and flower meadows.
  - **People:** Old Pirate Pete, Surfer Kalani, tourists, Manager Leilani and Diver Noelani.
  - **3 island side quests:** Pete's Doubloons, Pearl Diver and Luau Star.
- World map and fast travel: a 🌍 button on the map opens a world map of every region with your position. Fast travel costs 100 coins and takes about 1½ hours, to any of 9 places you've discovered. The page also shows golden pinecone counts per region.
- 25 golden pinecones (Grandpa Root's lost collection) hidden across all 8 regions. They glint, and you collect them by walking over them. Every 5 found pays a bonus, and all 25 give a display case for the den.
- Seasonal events in the far regions: the desert night market on autumn nights (skewers, a paper lantern, a fortune teller, and gems at +50%), the jungle lantern festival on summer nights (release wish lanterns that become photos; 3 give a sky lantern), and the Frostpine Winter Games on winter days (a snowball-target mini-game; 12 hits wins a gold medal).
- New Game+ unlocks after the Grand Celebration as well as after the story ending. In NG+, people notice you faster and prices are remixed (buying costs 20% more, payouts are 20% bigger).
- Settings page: toggles for "You got it!" cutscenes, mist/fog overlays and screen shake. New screen shake on getting caught, police arrests and rescue alarms.
- Fixes: the volcano lookout no longer hijacks the Whispering Woods lookout tower, and every Sunfall door, X and sign is on dry land.
- 2 new snacks, 1 outfit, 8 den items, 10 badges. Save format v25.

## Done — Slice 26: Sky high + more people, quests, cooking, homes and better graphics
- Better graphics:
  - **Homes:** every home is redrawn with siding, a shingled roof, a gable window, a chimney with drifting smoke, a panelled door with a porch light, shuttered windows with curtains and flower boxes, flowerbeds, and a warm glow at night.
  - **Town and city buildings:** every building in Big City, Port Aurora, Frostpine, Sandy Springs and Sunfall is redrawn with a roof parapet, framed windows with sills and reflections, lit windows at night, curtains and flower boxes on homes, striped awnings and display windows on shops and cafés, glass fronts on offices, door frames with lamps, rooftop AC units, water towers and blinking antennas, and a name sign on every shop.
  - **Room interiors:** shared rooms now have curtains plus framed pictures and a clock (homes), whiteboards and charts (offices), sale banners and goods (shops), and chandeliers (lobbies).
- Birchwood Lane: a new street of 6 walk-in houses off the Long Road east of Pinewick. Each has a garden, path, mailbox and picket fence, and a named resident outside to chat with (Mrs. Maple, Mr. Okonkwo, Granny Beth, Lars Svenson, Lucia Rivera and Old Tom).
- More people: 18 new characters across the world (Baker Hazel, Fisher Finn, Gardener Olive, Street artist Jules, Keeper Ingo, Ice sculptor Tove, Prospector Jeb, Botanist Priya, Captain Moira, the Birchwood neighbours and three sky folk).
- 10 new side quests: Bake Sale, Fancy Fish, Herb Garden, Mural Tour, Sky Tart, Turquoise Fever, Jungle Feast, Under the Weather, Star Catcher and Welcome Wagon.
- More to find, cook and eat: wild herb patches in 10 places and cloudberry bushes in the sky. Six new pot ingredients (herbs, honey, mango, coconut, prickly pear, cloudberry) and 10 new recipes (20 in all), from herb-crusted fish to sky-high pie.
- The Cloudtop Isles: buy a sky burner upgrade for the hot-air balloon (5,000) and fly up to three floating islands joined by fluffy cloud bridges, with drifting clouds, waterfalls spilling off the edges and a balloon ride home.
  - **Weather machine:** a gear puzzle where each lever turns its gear and the next. Fix it, then make the whole world sunny or rainy (snowy in winter) whenever you like.
  - **Space Observatory:** photograph the Moon, Saturn, Jupiter and Mars. On meteor-shower nights (the 4th night of each week), shooting stars streak across the sky everywhere, and a tap-the-meteors mini-game pays for photos (15+ wins a meteorite).
- Pilot licence and stunt flying: seaplane owners take a ring-course licence test at Aurora Air Charter, then Bronze, Silver and Gold stunt courses (Gold gives golden pilot wings).
- Photo journal: a 📖 button on the map opens your photos sorted by region. Photos now remember where they were taken, and the album holds up to 36.
- Fixes: going to the sky no longer marks the jungle as discovered or brings the jungle mist along.
- 2 new den items, 10 badges. Save format v26.

## Done — Slice 27: Neighbours and seasons
- Fix: walking into a building no longer gets Moss stuck. In 8 rooms (diner, store, clinic, Bait & Tackle, town hall, diner kitchen, and the shared office and lobby rooms), Moss appeared right on top of a potted plant, booth or desk. Every room now keeps a clear walkway from the door to the counter, Moss is moved to an open spot if he ever arrives inside furniture, and a safety check nudges him free if he's ever stuck for more than half a second. Checked automatically for all 21 rooms.
- Neighbour visits: on some days a neighbour or friend (Birchwood residents, Baker Hazel, Fisher Finn and others) waits outside your den from 9 AM to 6 PM with a gift: food, coins or seeds.
- Letters from faraway friends: once you've met them, Yuki, Mayor Rook, Admiral Kestrel, Professor Bones, Chief Mako, Old Pirate Pete and others send letters to your den mailbox, sometimes with coins, snacks or seeds tucked inside. (The existing friendship letters still arrive too.)
- Den garden: 4 plots and a seed box beside the den. Herb seeds take 1 day, berries 2 and pumpkins 3; water once a day (rain counts) and harvest. Pumpkins are a new pot ingredient with 2 new recipes (pumpkin pie and pumpkin soup).
- Calendar: a 📅 button on the map shows all 28 days of the year with birthdays for 56 named friends and every event (holidays, the fair, the city festival, meteor showers and seasonal events). Give a newer friend any snack on their birthday for a thank-you and 80 coins.
- Cooking contest at the Pinewick fair (day 28, 9 AM to 6 PM): serve up to 3 cooked dishes. Judges score taste, variety and the judge's favourite dish of the day against three rivals; 1st gets 1,000 coins and a blue ribbon for the den.
- Graphics and seasons:
  - **Valley buildings:** the original buildings (shack, ranger station, diner, store, post office, golf club, bait shop, lodge, clinic, police, arcade, town hall) get the new look, with roof trim, door awnings, door lamps with a night glow, flower planters, hanging baskets, benches and chimney smoke.
  - **Seasonal decorations:** every home and building changes with the seasons, with snow on roofs and icicles in winter, pumpkins in autumn and flowers in spring.
- 6 new badges. Save format v27.

## Done — Slice 28: Pets and pals
- Pinewick Pet Rescue at the end of Birchwood Lane (walk-in): adopt a kitten (200), a raccoon (250) and a duck (150). One buddy follows you at a time (switch at the rescue).
  - **Finding things:** every so often your buddy finds something nearby (the kitten coins, the raccoon snacks, the duck gems), with a "!" and a glinting item to walk over to.
  - **Love:** pet them and share a snack once a day to raise love (up to 10). Happier pets find things faster.
- Pet show at the Pinewick fair (day 28): a Simon-style trick routine (spin, sit up, roll over, high five) over 4 growing rounds, plus your pet's love, against three rival pets. Best in show wins 800 coins and a rosette.
- Dinner parties: a dinner table beside your den. Invite any friend you've made (friends with hearts or people you've chatted to) and serve up to 3 dishes. Cooked food, their favourites (and no dishes they hate) earn tips, friendship hearts and a dinner photo for the journal.
- The treehouse: a big oak beside the den, built room by room: platform & ladder (500), lookout room (1,500), bedroom (2,500), then rope bridge & slide (4,000). Each stage shows on the tree outside. Climb up into the treehouse room to use the spyglass (a valley photo) and the hammock bed (sleep), and ride the slide back down. Finishing it adds a framed blueprint to the den.
- Friendship scrapbook: a 📒 button on the map shows every friend you've met with a portrait, hearts, birthday and favourite foods.
- 2 new den items, 8 badges. Save format v28.

## Done — Slice 29: Mysteries and legends + more people and quests
- The legend of the Glimmerstag, a stag made of starlight:
  - **Hoofprints:** glowing prints are hidden in 6 regions (Whispering Woods, Frostpine Pass, the Red Canyon, the jungle ruins, Sunfall Isle and the Cloudtop Isles). Each one gives a clue and a brief shimmering sighting.
  - **The photo:** with all 6 found, go to the clearing below the Snow Peaks summit at night to photograph the Glimmerstag, for 3,000 coins and a glowing stag statue.
- The haunted lighthouse (Port Aurora, at night): a green ghost light and moaning. Search around the lighthouse for 3 clues (wet boots, a harmonica, a green lantern), then name the culprit in your detective notebook from four suspects. Wrong guesses are allowed.
- The Glowstone Caves: secret entrances in the valley, the Red Canyon and the jungle ruins lead to a glowing cave hub. Tunnels between entrances you've found let you travel underground between all three regions. Inside: crystals (gems, once a day), glowcap mushrooms (a new ingredient with a glowing cave stew recipe) and an ancient painting of the Glimmerstag.
- Hidden rooms: homes now have a bookshelf. In some homes (Granny Beth, Old Tom, Professor Nimbus, Old Prospector Pete and about one in five others) an odd book swings the shelf open to a secret room with a treasure chest (coins and antiques: a crystal ball, a gramophone, an old map).
- Detective notebook: a 🔎 button on the map tracks every mystery's clues and progress, and is where you name the lighthouse culprit.
- More people and quests: 8 new characters (Folklorist Wren, Spelunker Dee, Librarian Opal, Mail carrier Rosie, Sculptor Hugo, Twins Ada & Ida, Ghost-tour guide Vesper, Old miner Abe) and 8 new quests: The Glimmerstag, Deep Down, Behind the Books, Special Delivery, Crystal Vision, Kite Chase, Ghost Light and Spooky Stories.
- 5 new den items, 6 badges. Save format v29.

## Done — Slice 30: Grand finale tour + every building enterable + more fun
- Every building can be entered:
  - **Automated audit:** checked every building in the game against the doors; every door is reachable on foot, and Moss can reach the counter and exit in all 26 rooms.
  - **New ways in:**
    - The valley construction trailer now has a front door into the site office (locked at night when the story needs the side window).
    - The Port Aurora lighthouse has an interior where Keeper Ingo lets you climb to the lamp room for a photo.
    - The beached shipwreck on Sunfall has Pete's old cabin with a sea chest.
    - The Space Observatory, both gondola stations and the sled-dog kennels open into rooms.
- The Grand World Tour: Tour guide Marigold in Pinewick hands you a passport with one task in each of 9 regions:
  - Pinewick: stand in the town square.
  - Big City: ride the subway.
  - Port Aurora: climb the lighthouse.
  - The islands: visit Turtle Isle.
  - Frostpine: ride the gondola.
  - Sandy Springs: bring a prickly pear.
  - The jungle: visit Canopy Hollow.
  - Sunfall Isle: soak in the hot spring.
  - The Cloudtop Isles: cross a cloud bridge.

  Completing it gives 10,000 coins and a golden globe trophy.
- Hall of Fame: a plaque in the Big City museum lists your biggest achievements (badges, quests, places, friends, biggest catch, cups, golden pinecones, golden treasures, legends, all-time coins, days).
- Golden variants:
  - Deep-sea catches can be golden (7%, worth 5×).
  - Digging, canyon rocks and cave crystals can turn up golden geodes (6%, 1,500 coins).
  - 4 golden animals (rabbit, fox, toucan and turtle) appear in the valley, Frostpine, the jungle and Sunfall at dawn and dusk, for an ultra-rare photo and 300 coins each.
- The Friendship Festival on day 7 of every week in Pinewick (10 AM to 9 PM): friends you've met from all over the world gather in the town square under bunting. There's a free festival feast for the guest of honour (plus a 500-coin gift the first time) and a ring-toss game (3 rings wins a giant plush moose).
- Bowling at Lucky Strike Lanes in Big City: aim, set power and knock down pins over 5 balls, with physics-y pin chains.
- Epilogue credits: a scrolling credits sequence with your adventure stats, every friend you've made and every place you explored (map → 🎬, or from the Hall of Fame).
- 3 new den items, 8 badges. Save format v30.

## Done — Slice 31: Seasons of fun
- **Grabby arm:** when Moss raids a cooler, picnic basket or trash bin, his furry arm reaches out, the lid flips up and he pulls the snack out in his paw. A close-up window pops up for a second showing the arm reaching inside. Apple picking uses the arm too. The "Grabby paws" badge is for 25 grabs.
- Three new attractions south of the Long Road (about a third of the way to Big City):
  - **Summer Splash Park:**
    - The Twister water slide is a steer-and-collect mini-game: dodge left and right down the tube, grabbing rings for coins.
    - The lazy river refills your stamina.
    - The snack stand sells fizzy pop.
    - Closed outside summer.
  - **Autumn Maple Hill Orchard:**
    - 10 apple trees change with the seasons: green, then blossom, then red apples, then bare and snowy.
    - In autumn each tree can be picked once a day.
    - The Cider Barn press is a mash-left/right cranking game: 3 apples make 1–2 jugs of apple cider, a new food that also makes cider apple pie in the pot.
  - **Spring Kite Field:**
    - Design your kite: 4 shapes, main and trim colours, a tail with bows.
    - Fly it in the daily contest: hold to pull and release to let out, keeping the kite in the drifting golden band through gusts.
    - Flying points plus design points are scored against 3 rivals. Winning hangs your kite on the den wall.
- **Winter rink** on frozen Hollowpine Lake: a daily figure-skating show with 6 moves (spin, axel, spiral, camel spin, toe loop, glide). Enter each arrow combo before the timer runs out. 90+ points wins golden skates for the den.
- **Season pass** (map → 🎟): 10 stamps across the four seasons, also counting the lantern festival, night market and Winter Games. Each finished season pays 500 coins, and the whole year earns a trophy plus 2,000 coins. A new pass starts every year.
- 3 new den items, 6 badges, 3 new places. Save format v31.

## Done — Slice 32: Moss's road trip
- **Sharper humans:**
  - Everyone notices Moss about 60% faster and sees 15% farther. Suspicion fades more slowly.
  - A glimpse makes guards and cops turn around to investigate, and they sense Moss when he's right behind them.
- **Faster, smarter chasers:**
  - Chase speed goes from 185 to 215, still a little slower than Moss's sprint.
  - They aim where Moss is heading, not where he is.
  - They radio nearby officers, who converge.
  - When they lose him, they sweep the area around his last-known spot.
  - They sometimes check the hiding spot he dived into.
  - They hold on to the chase longer (9.5 s).
  - If Moss is driving, they jump in cruisers or trucks (cops ×2.7 speed, rangers ×1.7).
- **Log cabin den:** the rocky den clearing is now a log cabin in the forest:
  - Plank floor, log walls and a stone hearth with a crackling fire (where the old cave rock was).
  - A carved "MOSS'S CABIN" sign over the door.
  - A shingle roof with a smoking chimney that fades away when you step inside.
  - Glowing windows at night.
  - The back room is still behind the hearth.
- **City police and jail:**
  - Five officers patrol Big City and Port Aurora.
  - Getting caught in either city (or by any cop) means **Big City Jail**: snacks confiscated, any stolen car impounded, sentence 2–14 hours based on your wanted level.
  - In the cell, call Officer Dana at the bars to serve your time, post bail, or try to bend the loose bars (a mash game, 2 tries; failing adds 2 hours).
  - A successful break-out sets wanted to 3 with a cop on your tail.
  - Cellmate Lou keeps you company.
- **Car theft:**
  - About 25 parked vehicles: sedans, taxis, pickups, muscle cars, scooters, an ice cream truck (free cones!) and a police cruiser outside HQ.
  - They're parked around Big City, Port Aurora and every roadside stop.
  - Hotwire them with a 3-wire timing game. Miss and the alarm goes off.
  - Witnesses call the cops. Stealing the cruiser raises your wanted level.
  - Cops always chase a stolen car, disguise or not.
  - Sell cars at Vinnie's Garage (a chop shop just east of Big City), or get them resprayed at a gas station car wash (wanted −2).
  - Abandoned stolen cars get towed overnight.
- **Roadside diners, gas stations and motels** on every highway, 10 walk-in buildings in all:
  - Moonbeam Diner, The Rusty Spoon, Cactus Cafe.
  - Gas 'n' Go, Seagull Fuel, Summit Fuel Stop.
  - A Sleepy Pine Motel on each road: rent a room for 80 coins and sleep till morning.
  - New road snacks: jerky, donuts, milkshakes, nachos, pie, ice cream.
  - Each stop has a cooler and a dumpster outside to raid (with the grabby arm).
- **Road-trip scrapbook:** get it at any roadside stop. 14 postcards, one per region, collect themselves as you visit. Each has hand-drawn art. Rewards at 5, 10 and all 14 (postcard wall for the den). Map → 📮.
- **Hitchhikers:** 7 travellers thumb rides along the highways (8 AM–7 PM). Pull over in any car and they hop in. An arrow points to their destination, and on arrival they tell their story and pay 150–480 coins. Passengers ride beside Moss.
- **Camper van den:** a parked camper van has a menu to drive, sleep (after 6 PM), cook on the camp stove, and use a 10-slot stash.
- 7 badges, 3 places, a postcard wall den item. Save format v32.
- **Play together (online):** when the game is opened from its claude.ai link, everyone who has it open shares the same world in real time. This uses the artifact's `room` presence, so nothing is stored on a server.
  - Other players appear as their own Mosses in the colour they pick, with name tags, walking animation, swimming, and whatever vehicle (or stolen car) they're driving.
  - Players are only shown when you're in the same area or the same building.
  - Press **O** (or map → 🌐) to pick a nickname and fur colour, send emotes (👋 😂 ❤️ 💃 😱 👍 🍔 💤) and preset quick-chat lines ("Follow me!", "Hide!", "Let's raid!"…), see who's online and where, and **Go to** a friend.
  - A 🌐 badge shows how many players are online.
  - Chat is preset-only, and names are cleaned and drawn as plain text.
  - Offline (opened as a file) the game plays solo exactly as before.

## Done — Slice 33: Better together
- **Community cooler** in the Pinewick town square, shared through the artifact's database:
  - Leave a snack for friends (up to 24 inside, each tagged with the giver's name) or take one someone left.
  - It updates live for everyone. Offline it works as a personal cooler.
- **Co-op heists:** raid a cooler, basket or bin with an online friend standing nearby and you each get a bonus snack. Your pal's presence also makes campers and townsfolk notice you 30% slower.
- **Tag** (O → Start tag):
  - The starter is IT. Get within reach of a runner to tag them, and the tagged player becomes IT (no tag-backs for 2.5 s).
  - Rounds last 2 minutes. Stay free the longest and finish not-IT for 80 coins.
  - An "IT!" badge floats over whoever is it, and a HUD shows your role and time.
- **Hide & seek** (O → Start hide & seek):
  - The seeker's screen goes dark for a 15-second count while everyone hides in bushes, logs or grass.
  - Hidden players are invisible to the seeker, who has to walk right up to them.
  - Find everyone within 1:45 to win, or stay hidden until time runs out.
- **Joining games:** other players' games show up in the online panel with a Join button that brings you to the host. A toast announces new games.
- **Friendship scarves:** 7 colours drawn on your Moss and on friends' Mosses. Wearing the same colour near a friend gets "Twinsies!".
- **Group photos:** snaps the scene with everyone nearby and keeps the last 6 with the names of who was there (O → Photos).
- **Visit a friend's cabin:** from the player list, see a picture of their cabin with their rug and every trophy and furniture item they own.
- **Smarter but fair guards:**
  - A disguised Moss now needs a longer look before a guard comes over.
  - Guards don't sense him when he's right behind them in a disguise.
- 7 badges, 1 place. Save format v33.

## Done — Slice 34: Wild weather & wonders (+ Willow Lane and new jobs)
- **Thunderstorms:**
  - Lightning bolts strike near Moss during storms with a white flash and delayed thunder.
  - Campers dive into their tents for the whole storm (unguarded coolers!), and anyone near a strike runs.
  - A strike right next to Moss frizzes his fur.
  - Strikes sometimes leave fulgurite (lightning glass) to sell at the weather station.
- **Tornado chase:**
  - On tornado days (every 6th day, not in winter) between 1 and 5 PM, a swirling funnel full of debris spins down the Long Road.
  - Stay within range without touching the core for 12 seconds to collect storm data (700 coins).
  - Touch the core and you get flung across the map, losing a snack.
- **Rainbows:** when rain stops in daylight (or a tornado fizzles), a rainbow arcs across the area. Walk to its end for a pot of gold (300–750 coins).
- **Fog nights:** every 5th night a thick fog rolls in. Everyone's sight drops to 45%, so Moss can sneak almost anywhere.
- **Weather station** at the start of the Long Road:
  - Meteorologist Ada's quest is to log the rain gauge, the wind vane by the lookout tower and the lake thermometer.
  - The reward is 500 coins, a weather radio that announces each morning's forecast, and the forecast board.
  - The board gives a 5-day forecast (storms, heatwaves, tornado watches, fog nights, snow) and lets you pay 150 coins to make it rain or clear the skies.
- **Weather shop:** lightning-in-a-jar lamp, tornado snow globe, copper weather vane, hot cocoa, the weather radio, a storm chaser truck (fast, with a radar dish), and fulgurite buying.
- **Willow Lane**, a new neighbourhood just west of Big City:
  - 8 walk-in homes with residents to meet (the Okafors, Mrs. Lindqvist, twins Remy & Rae, Poet Ines, Mr. Tran, Nurse Bea, Drummer Kofi, Lady Hollingsworth).
  - **Papa Moose Pizza**, whose delivery job is 3 houses in 120 seconds: 150 coins each plus speed tips. It also sells pizza.
  - **Willow Furniture Outlet**: grandfather clock, pinball machine, beanbag, lava lamp, rainbow rug.
- **New jobs:**
  - **Bellhop at the Grand Hotel** (Big City): carry bags for **1,000 coins every press**. Click or mash E/Space as fast as you like. The job is hidden until you type staff code **1234** at the front desk, and it locks again whenever you leave the hotel.
  - **Window washing** at Skyline Tower: tap smudges for 25 coins each in 25 seconds.
  - **Dog walking** in the city park: lead 3 pups past 3 flags in 90 seconds (350 coins).
  - **Pizza delivery** (above).
- The old Slice 24 downtown patrol now books you into Big City Jail too.
- Disguises are fair again: the faster noticing applies only when Moss is undisguised, and guards need a longer look at a disguised Moss before they come over.
- 8 new den items, 8 badges, 2 places. Save format v34.

## Done — Slice 35: Moss's business empire (+ varied interiors, Pip the raccoon, valet duck)
- **Businesses that earn while you play:** each one earns coins every in-game hour into a till you empty on visits.
  - **Treetop Treats**, a lemonade & cookie stand at your treehouse (800).
  - **Moss's Snack Stand** on the Pinewick square (1,500).
  - **Big Paws Food Truck** by Willow Lane (4,000).
  - **Aurora Souvenirs** in Port Aurora (8,000).
- **Running a business:** upgrade to level 3 (a neon sign at max) and hire up to 2 staff (+50% income each and a bigger till). Staff stand at the counter.
- **Work a shift:** serve the customer the item they ask for, as many as you can in 20 seconds, for bonus pay.
- **Moosely Real Estate** (a Big City office):
  - Buy any of the 8 Willow Lane houses (6,000–16,000). Tenants pay 6% of the price in rent every morning.
  - Decorate each house's paint and roof colours, which change it on the street.
- **Big City Stock Exchange** (at the realty office or the ticker board on the street): 6 silly companies (Acorn Corp, Honk Goose Airlines, Mushroom Motors, Snack Shack Inc, Yeti Ice Co, Pinecone Power). Prices swing every hour; buy and sell in lots of 10 and profit is tracked.
- **Tycoon trophy room:** a door inside the cabin leads to a red-carpet room with 10 pedestals that fill with golden cups as you hit business milestones.
- **Every interior is different:**
  - Homes, offices, shops and halls now come in 6 shapes and sizes: small 320×210, standard, large 560×300, wide 640×240, and two L-shaped rooms with wall blocks.
  - Each building always gets the same one, and the furniture is laid out to fit. All 48 rooms are checked walkable.
- **Pip is a raccoon** with a striped tail and bandit mask. His home spot moved just outside the cabin door, and all his dialogue now says raccoon.
- **Pip's Trash-ure Shop** (a little trash stall that follows him):
  - Fireworks (press **F** to launch) and mystery trash bags (coins, snacks, fireworks, or a rare golden trash can).
  - A lucky charm that doubles coins found in bins, and a trash-can throne for the back room.
  - Cheap day-old snacks, plus a half-price deal of the day.
- **Quackers the valet duck** waddles along near Moss everywhere outdoors. Pay him to fetch any of your land vehicles (or all at once), priced by distance (25–300 coins each).
- 8 badges, 2 places, 2 den items. Save format v35.

## Done — Slice 36: Theme park tycoon (+ round hunger dial)
- **Round hunger dial:** the hunger bar is now a round ring gauge with a 🍖 in the middle. It drains clockwise, turns amber below 45 and red below 20, and pulses when Moss is starving.
- **Moss Land theme park** on an empty lot along the Long Road (about 40% of the way to Big City):
  - Buy the lot (5,000) at the park office by the gate, then build on 8 plots linked by paths.
  - Attractions: Timber Twister coaster, Sky Wheel, bumper cars, Moose carousel, haunted house, cotton candy and popcorn stalls, a fountain, a flower garden.
  - Each attraction adds park points, and the rating goes up to ★★★★★.
- **Ride everything yourself**, each with a mini-game (every ride refills stamina):
  - **Coaster:** throw your arms up at the top of each hill for thrill points.
  - **Sky Wheel:** snap a photo when your gondola reaches the very top.
  - **Bumper cars:** steer and bonk the other cars.
  - **Carousel:** a relaxing spin.
  - **Haunted house:** tap the ghosts before they vanish.
- **Visitors:** guests stream in from 9 AM to 9 PM based on the rating and your ticket price (higher prices bring fewer guests). You can see them walking the paths, some with balloons. Ticket sales fill the booth till.
- **Pinecone mascot suit** (1,000 at the office): a wearable outfit with a giant pinecone head. In the park, guests cheer and tip you, and like any outfit it counts as a disguise.
- **Events:**
  - Fireworks night every 7th day after 8:30 PM: fireworks over the park and double ticket sales.
  - The haunted house opens only in autumn, and counts double then.
- 6 badges, 1 place. Save format v36.

## Done — Slice 37: Under the sea (+ unique store stock, hotel code re-locks)
- **Submarine:** buy one at Nautilus Subs by the far Port Aurora pier (12,000).
  - Dive into **the Coral Deep**, a whole new underwater region with sun rays, kelp forests, drifting bubbles and a dark abyss to the east.
  - Drive back to the glowing light column to surface. You can't get out of the sub in open water.
- **Coral reefs:** 4 reefs full of coral. Drive over sunken treasure chests (120–420 coins, refill daily) and oysters (60% chance of a pearl).
- **Coralia**, a city under a glass dome:
  - Dock at the airlock to walk around.
  - Fish folk to chat with: Octavia the octopus, Old Shelly the turtle, Puff the pufferfish, Captain Crabbs.
  - Coral Café (kelp salad, bubble tea, coral cake), the Pearl Exchange (sell pearls or trade them for a ship in a bottle or a pearl lamp), Mayor Finnegan's Shell, and the Deep-Sea Photo Lab.
- **Mayor's quests:** recover the Golden Trident from the darkest reef (1,500 coins and a trident for the trophy room), then cheer up Bluebell the whale (1,000).
- **Bluebell the whale:** a giant blue whale who swims the open water. Pull up beside her to climb on her back for a ride.
- **Deep-sea album:** press **P** in the sub to photograph 8 creatures (anglerfish, moon jellyfish, giant squid, sea turtle, seahorse, manta ray, reef octopus, lantern shrimp). Completing it gives 3,000 coins and a trophy.
- **Every store sells different things:** each named shop and café has its own themed stock.
  - Corner Deli (giant pickles), Sweet Tooth Candy (lollipops, gummies, chocolate), Fresh Market, Toy Chest (toy train, rubber duck, paper crown), Flower Power (sunflowers, bonsai).
  - Book Nook: 5 funny books to read; collect 3 and a book stack appears in the cabin.
  - Hat Rack: top hat, cowboy hat, bobble beanie, party hat and paper crown. Moss wears hats when he has no outfit on.
  - Cafés: coffee, muffins, croissants, bagels, scones, tea, cake.
  - Unnamed stores get their own random mix.
- **Grand Hotel:** the staff code locks again as soon as you leave, so you re-enter 1234 each visit.
- 8 badges, 3 places, 10 new items. Save format v37.

## Done — Slice 38: Space camp (+ hit-and-run police, quicker long roads, Squirrel Co.)
- **Pinecone Space Center** in the Sandy Springs desert, with a rocket on the launch pad next door.
  - **Astronaut training:** three mini-games.
    - **Centrifuge:** breathe to keep the G-meter green for 10 s.
    - **Docking simulator:** line up the crosshair and hold it steady for 3 s.
    - **Moonwalk balance:** stay upright for 15 s.
  - Pass all three to become an astronaut, then launch for 500 coins of fuel (with a liftoff cutscene).
- **The Moon**, a new region:
  - Grey ground and craters, Earth hanging in the sky.
  - Moss bounces in low gravity and wears a glass space helmet.
  - Moon Base Supply sells moon cheese, astronaut ice cream, a rocket model and a moon globe, and buys moon rocks (150) and crystals (400).
- **Moon things to do:**
  - 14 moon rocks to collect (refill daily) and crystals to chip in glowing craters.
  - A lost rover: find its wheel, antenna and battery, repair it (1,500 coins), then drive it.
  - 5 kinds of alien critter (Glorb, Zip-zap, Moon bunny, Crater crab, Star pup): befriend them with moon cheese and photograph them with **P**.
  - **Cosmic trophy** (+5,000) for fixing the rover, befriending and photographing every critter, and collecting 20 rocks.
  - Fly home from the pad.
- **Hit and run:** knock someone over while driving fast and they tumble back with dizzy stars and shout. Your wanted level goes up, and the nearest officer (or ranger) races after you.
- **Long roads feel shorter:** on the Long Road, Coast Road, Frostpine Pass and Dusty Road, vehicles go 2.2× faster and walking is 1.7× faster.
- **Squirrel Co. HQ** in the full-size treehouse (all 4 stages built), 15,000:
  - A business that **runs itself**: every in-game hour it earns 150+ coins.
  - It also empties the tills of all your shops and Moss Land and deposits everything straight into your pocket.
  - Upgrades: acorn factory (+120/h), marketing squirrels (+15% on tills), delivery drones (+200/h).
  - Squirrel staff scurry around the treehouse, and there's a sign outside.
- 7 badges, 2 places, 3 trophy-room items. Save format v38.

## Done — Slice 39: Mystery manor (+ find & build, metal detector, hands with fingers, nicer graphics)
- **Hollowell Manor** in the north of Whispering Woods: a gloomy mansion with towers, flickering windows and bats. You need a disguise to get in.
  - Six rooms of different sizes: Foyer, Library, Dining Hall, Conservatory, Attic, and the Hidden Study.
- **The Case of the Hollowell Diamond:**
  - Pick up the magnifying glass in the foyer and clues start sparkling: boot prints, a betting slip, the butler's silver log, muddy shears, a stopped clock, a mysterious painting.
  - Interview 5 suspects: Butler Barnaby, Cook Prudence, Maid Clementine, Nephew Reginald, Gardener Thorne.
  - Accuse the culprit to the ghost (you need enough evidence). Solving it gives 3,000 coins and a golden magnifying glass.
- **Puzzles:**
  - Pull the library books in the painting's colour order (red, blue, green) to open a secret passage to the Hidden Study, where a train ticket waits.
  - Crack the attic safe with the stopped clock's time (4-1-7) to find the diamond.
- **Lady Hollowell's ghost** floats around the foyer. Side quests: light her 4 candles (1,000 coins and a ghostly lantern) and find her music box (800).
- **Detective coat & deerstalker** outfit (800) on the foyer coat rack.
- **Find & build:**
  - Gather branches, stones and scrap metal around the valley (27 spots that refill daily).
  - Build at the workbench by the cabin: birdhouse (with songbirds), garden bench (sit to refill stamina), lamp post (glows at night), garden gnome, totem pole, stone fire pit (free toasted marshmallow daily), mailbox (a daily fan letter with coins), scarecrow.
  - Each build fills one of 8 yard spots around the cabin.
- **Metal detector** (4 scrap + 1 stone): beeps faster near buried treasure, with a ring above Moss. Dig up 8 hidden caches for coins, an antique compass and a gold doubloon.
- **Moss has hands:** real hands with 4 fingers, little nails and a thumb instead of round paws.
- **Nicer graphics:** fireflies at night, falling leaves in autumn, floating dust motes by day, a warm golden-hour tint at dawn and dusk, and a soft vignette. These are off in low-graphics mode.
- 7 badges, 1 place, 4 trophy-room items. Save format v39.

## Done — Slice 40: Polish & quality pass (no new regions)
- **Speed:**
  - Profiling showed the game logic is light and most frame time goes on drawing.
  - The interaction finder now skips far-away points before running its ~30 visibility checks on each of the 745 interaction points every frame.
  - The screen vignette is cached instead of rebuilt every frame.
  - **Auto smooth mode** (on by default, toggle in Settings): if the frame rate stays under ~42 fps, the game drops to low-graphics resolution and effects, then to a steady 30 fps if needed.
- **Finding your way:**
  - The map card's crowded buttons are now one tidy quick-grid, starting with **🧭 Atlas: find anything**.
  - The Atlas is a searchable list of every shop, job, business, quest, fun activity, travel point and secret (golden pinecones give a rough "somewhere nearby" spot). It has category filters and sorts by your current area and distance.
  - **Guide me** puts a pulsing arrow above Moss with the name and distance, which clears when you arrive.
  - **Guide me to my next quest step** points to your active side quest's next place, or the nearest person with a new quest.
  - The world map shows icon counts per region (🏪💼🏢❗🎡🚌❓) and markers for the Coral Deep and the Moon once visited.
- **Controls & menus:**
  - Esc closes any menu (never mid-game), and every menu has a ✕ in the corner. Tapping outside still closes them.
  - Mini-game windows show a controls tip.
  - On touch screens the joystick (178 px) and action buttons (72 px) are bigger, and menu buttons are taller.
- **Fair difficulty:**
  - Window washing pays 10 per smudge (was 25) with slower smudges.
  - Shop shifts pay 4 × level per customer (was 10×).
  - Stolen-car values are halved and Vinnie buys at most 2 cars a day.
  - Stock trades have a 2% fee.
  - Guards and police show **?** when suspicious and **!** when chasing, and leave you alone for 8 seconds after you're caught or jailed.
  - The secret 1234 hotel job is unchanged.
- **Bug hunt:**
  - A built-in audit at startup checks every interaction point has walkable ground within reach and every person isn't inside a wall, and moves any it finds.
  - Fixed: the bird hide, the winter rink and Tourist Gwen on Sunfall. Overlapping prompts were nudged apart, and a yard build spot no longer sits on a garden plot.
  - **🆘 Help, I'm stuck!** button by the Menu button: moves Moss to the nearest safe spot in the same area (room door, dome airlock, or the cabin as a last resort).
- **Save safety:**
  - Automatic rolling backups (up to 4, every ~4 minutes and before restores or new games).
  - Settings → **💾 Saves & backups**: restore any backup, make a **compressed save code** (gzip, so big saves stay short), copy it, download a save file (through the artifact's downloads permission inside claude.ai), or load from a code or file.
  - **New game** asks "Start over?" when a save exists, and backs it up first.
- 2 badges. Save format v40.

## Done — Slice 41: Story mode finale ("The Grube Comeback")
- **Main storyline (8 chapters)** tying every region together. A gold **objective pill** at the top shows the current goal, and the story arrow points to the next place to go (it re-aims as you travel between regions).
  1. *Picnic of Secrets*: raid 3 coolers and overhear Grube's plan.
  2. *The View from the Top*: wash 10 Grand Hotel windows. Vault digit **7**.
  3. *Deep Trouble*: take the sub to the soggy sunken contract. Digit **3**.
  4. *Moonshot*: fly to the Moon and grab the mining permit. Digit **1**.
  5. *The Hollowell Deed*: find the deed hidden in the manor study. Digit **9**.
  6. *Pinewick Rallies*: set off 3 fireworks at the town square (3 free fireworks provided).
  7. *Raccoon Intelligence*: Pip the raccoon briefs you on Grube Corp.
  8. *Showdown at Grube Corp*: the finale, next to the Grand Hotel tower door.
- **Storybook scenes**: hand-drawn canvas pages for the prologue and between every chapter, with Next and Skip.
- **Finale**, in three phases:
  - Sneak past flashlight guards.
  - Crack the 4-dial vault using the digits collected in the story.
  - Face Grube: answer each of his claims with the right piece of evidence (deed, contract, permit, petition, photos). Three wrong answers restart that phase.
- **True ending**: +10,000 coins, a Guardian of Pinewick medal in the trophy room, the ending scene, then a full **credits roll** listing every chapter, everyone you've met, every place you've discovered and your stats. You can skip it.
- **📖 Story book** button on the map card:
  - current chapter, *Guide me*, and an assist skip (tap twice to confirm)
  - chapter select to replay scenes
  - collected evidence and vault digits
  - Legend list and credits
- **Post-game Legend challenges**: every golden pinecone, the tycoon set, the explorer trio, a 5-star wanted level, the athlete trio, 100,000 coins at once, and the builder set. Completing all 7 unlocks the golden **Legend** outfit with a crown.
- **Fixes**:
  - The valet duck no longer stands on top of other prompts.
  - The campfire prompt is back on the fire, with the cooking grill just to its left.
- Save format **v41** (`S.saga`) with migration.
- Headless test `s46` covers every chapter, the finale, credits, post-game and migration.

## Done — Slice 42: Pinewick life & seasons festival (+ graphics upgrade, more fun)
- **Pinewick regulars with daily routines** (new townsfolk who walk between places through the day):
  - **Baker Bea**: bakes at her bread cart, has lunch on the diner patio, strolls in the evening. Sells fresh rolls.
  - **Postie Ned**: sorts mail, then walks his route all over town.
  - **Fern**: waters the square's flowerbeds, picnics, then gardens in the park.
  - **Mr. Finch**: feeds pigeons (they scatter if you run), naps after lunch, takes walks.
  - **Rory the busker**: plays guitar with floating notes. Tip him for a song and Moss dances.
  - **Milo & Lu, the twins**: play tag and hopscotch on the golf lawn after school (all day at weekends).
- **Friendships**: every regular has hearts, birthdays and loved/liked/hated gifts in the existing friend system, plus **4-heart and 8-heart events** with daily perks:
  - Bea: a free roll every day.
  - Ned: a parcel of coins every morning.
  - Fern: herb seeds every morning.
  - Finch: a daily golden pinecone tip.
  - Rory: a daily share of his tips.
  - The twins: a 40-second "distraction" where townsfolk look away.
- **Pinewick happenings**, one a day from 10 AM to 6 PM:
  - Round up Farmer Hal's runaway hens (they spook if you run).
  - Catch the twins' lost balloons when they float low.
  - Rory's street dance-off (a rhythm game).
- **Seasonal festivals** on day 3 of every season. Each has a contest, prizes (🥇 600 coins plus a trophy in the trophy room), treats and its own decorations:
  - **Summer Regatta** at the lake dock: an alternate-paddle canoe race past logs and rocks against 3 rivals.
  - **Autumn Harvest Fair** on the golf lawn: a giant pumpkin roll (power and wind), plus a pie bake-off.
  - **Winter Lantern Night** (4 PM to midnight): a lantern rhythm game. Your lit lanterns float over town all night.
  - **Spring Flower Show**: build bouquets that match the judge's theme in 3 timed rounds.
  - Practise any contest any day from the festival board or the Pinewick life hub. Festivals also appear on the calendar.
- **The Pinewick Gazette's "Moss Watch"**: a daily column reporting what Moss did yesterday (cooler raids, stolen cars, jail, chases, festival wins, businesses, the Grube showdown, happenings, photos…), with the best story on the front page and 14 back issues.
- **Sidekicks**: adopt a second animal friend at the Pet Rescue that follows you **alongside** your buddy:
  - **Fox**: yips and shows "!" when a guard or cop is near.
  - **Owl**: finds treasure and points to golden pinecones at night.
  - **Bunny**: digs up food and seeds.
  - Pet them daily for love and give them a name.
- **📸 Photo studio** (K, or the map card):
  - Pick a pose (dance, stretch, yawn, look), zoom and snap.
  - Then decorate in the sticker studio: 18 emoji stickers and 5 word stickers (drag to move), filters, frames and a caption.
  - Saves to the photo book, and every photo in the book gets a ✨ Stickers button.
- **🏘 Pinewick life hub** on the map card:
  - Who's where right now, with guide arrows.
  - Today's happening and the festival countdown.
  - Festival bests and practice.
  - Your sidekick.
  - The Moss Watch.
- **Graphics upgrade**:
  - Warm glowing halos and light pools around street lamps, campfires, festival lights and sky lanterns at night.
  - Drifting cloud shadows by day.
  - Morning and evening sun shafts.
  - Spring petals, summer butterflies and twinkling snow.
  - Footprints in snow and mud.
- **More fun**: floating "+coins" pops with sparkles whenever you earn money, and confetti for wins, heart events and photos.
- 9 new badges. Save format **v42** (`S.towns`, `S.sfest`, `S.gaz`, `S.pal2`, `S.studio`, `S.happen`) with migration.
- Headless test `s47` covers routines, heart events, all 3 happenings, all 4 festivals, the Gazette, sidekicks, the photo and sticker studio, the hub, footprints and migration.

## Done — Slice 43: Home makeover & creature collection
- **🛋 Free decorate mode** (map card, or the den's Decorate menu):
  - Tap any furniture in your log cabin and drag it anywhere inside. Red means it won't fit.
  - Turn pieces (↔ or R) and recolour them through 6 colour tints.
  - The whole cabin is now usable, not just the old den circle.
- **Walls & floors**:
  - 7 wallpapers: natural logs, cream stripes, forest green, berry dots, sky blue, sunflower, and midnight stars that twinkle.
  - 7 floors: pine, checkerboard, stone tiles, blue carpet, parquet, mossy rug and cherry tiles.
- **Makeover shop**: a cosy sofa, floor lamp (glows at night), potted cactus, beanbag, a spinning antique globe, an upright piano, a mini arcade cabinet and a grandfather clock that shows the real game time.
- **House rating** (0–100, 1–5 stars), shown live while decorating. It scores the number of pieces, variety (lights, plants, seats, fun, decor), wallpaper and floor, matching colours and your trophies.
- **Weekly home judge**: every 7th day (10 AM to 5 PM), Mrs. Primrose of *Home & Hearth Monthly* visits your cabin. She rates it, gives tips and leaves 120 coins per star. 5 stars earns a golden house key for the trophy room.
- **🥅 Bug catching**:
  - Buy a net at **Bugsby's Nature Nook**, on the lawn behind the Pinewick shops.
  - 17 bugs that depend on area, season and time: monarch, swallowtail, firefly, dragonfly, ladybug, bumblebee, grasshopper, cicada, stag beetle, luna moth, cricket, woolly bear, snow flea, frost moth, desert scarab, blue morpho and atlas beetle.
  - Each flutters, darts, hops or crawls. Walk up slowly (running scares them) and press E.
  - Sell your jar, set the bugs free, or fill Bugsby's daily request for 3× value.
- **📗 Creature book** (map card or the Nook): 9 pages with silhouettes for creatures you haven't found, plus where and when hints.
  - The pages are bugs, lake fish, sea fish, birds, wild animals, jungle animals, deep-sea creatures, moon critters and golden critters.
  - Completing a page pays 500–1,500 coins; the bug page also gives a bug display case for the cabin. Every page done pays 5,000 more.
- **Smoother Moss**:
  - Turns smoothly instead of snapping, with a little squash on sharp turns.
  - Sits down after standing still for a while, and sits on your garden bench.
  - Waves at friendly townsfolk (they wave back) and hums tunes.
  - Swings the net when catching bugs.
  - Swims with arm strokes and ripples.
- 5 new badges. Save format **v43** (`S.home43`, `S.bugs`, `S.cbook`) with migration.
- Headless test `s48` covers decorating (real drag and drop, an invalid drop, colours, walls and floors, the shop), the rating, the judge, the net, catching, the Nook, the book and its rewards, sitting, waving, swimming and migration.
- Fix: empty yard spots no longer hide nearby prompts (the "Party plans with Pip" spot).

## Done — Slice 44: Moss's farm & market days
- **🚜 Moss's Farm**: a big fenced farm behind the new farm gate beside the den garden, with a shed, field, greenhouse lot, windmill lot, coop, goat pen and beehives. The grass turns golden in autumn and snowy in winter.
- **Crops** (8, by season):
  - carrots (2 days)
  - strawberries (regrow)
  - sweet corn (4 days)
  - pumpkins (autumn)
  - potatoes
  - tomatoes (regrow)
  - wheat
  - kale (the only winter crop outdoors)
- **Growing**:
  - Plant from the seed bag and water every day (rain counts).
  - Two dry days, or three out of season, and plants wilt.
  - Crops grow from sprouts to full plants you can see, then you harvest into farm storage.
- **Crows** land on newly seeded plots. Walk up to shoo them, or they steal the seeds overnight. A scarecrow keeps most of them away.
- **Farm animals**:
  - Chickens give eggs daily, with the odd golden egg when they're very happy.
  - The goat gives milk daily.
  - Beehives give honey every 2 days. Bees are happier with lots of different crops growing.
  - Feed (with farm produce or bought grain) and pet them daily. Happiness meters decide how much they give.
- **Farm shed**: buy seeds, store and ship produce (the shipping bin pays 60%), buy animals, and build upgrades:
  - field rows 3 and 4 (16 plots)
  - scarecrow
  - greenhouse: 4 plots that grow anything, even in winter
  - windmill: waters every plot each morning and grinds wheat into flour
  - big coop
- **Farm cooking**: eggs, milk, carrots, strawberries, corn, potatoes, tomatoes, kale and flour are new pot ingredients, used straight from farm storage.
  - 16 new recipes: custard, pasta, farmhouse bread, farmer's hash, root stew, corn chowder, strawberry shake, shortcake, garden pizza, fish & chips, carrot cake, buttered corn, kale frittata, omelette, tomato soup and honey milk.
- **📒 Recipe book with stars**: every pot recipe, with ★/★★/★★★ for cooking it 1, 3 and 6 times, plus hints for undiscovered dishes. Open it from the shed or the 🚜 map button.
- **🧺 Weekend farmers' market** (Saturdays and Sundays, 9 AM to 3 PM, on the Pinewick golf lawn):
  - Stock up to 6 goods and price them Bargain, Fair, Premium or Steep.
  - 8 customers (townsfolk you know) buy, haggle (accept, counter or refuse) or walk away.
  - Reputation improves offers. Selling to friends raises friendship.
- **🚜 Farm & recipes** map button: what's ready, thirsty or crow-attacked, the market times, and guide arrows.
- 5 new badges. Save format **v44** (`S.farm`) with migration.
- Headless test `s49` covers the gate, the shed (seeds, animals, upgrades), planting (field and greenhouse), watering, growth over days, harvest, crows, feeding, petting and collecting, the windmill, the recipe book, cooking a farm recipe from storage, a market day and migration.

## Done — Slice 45: Moss's monster-truck & racing league (+ more to do, better graphics)
- **🏁 Moss Racing League HQ** on the Long Road, between Valley Motors and the railway. It has a checkered-flag clubhouse, a car wash, and a dirt oval with practice trucks lapping and a cheering grandstand. The 🏁 map button guides you there.
- **Racing engine**: top-down arcade racing in a canvas.
  - The truck drives itself. Steer ◀ ▶, brake 🛑 and boost 🚀.
  - Drifting slides the truck depending on grip, and leaves skid marks and dust.
  - Grass slows you down. Ramps launch you into the air: steer to spin for bonus boost, but land straight or you'll wobble.
  - 3 AI rivals take racing lines, slow for corners and boost on straights. There are checkpoints, laps, live positions, a minimap and a speedometer.
- **5 league tracks**:
  - Pinecone Dirt Dash (forest)
  - Big City Street Sprint (city)
  - Red Canyon Rally (desert)
  - Frostpine Pass Slide (icy, low grip)
  - Moon Crater Cup (low gravity: big jumps)
- **League table**: points 10/6/4/2, where your best finish on each track counts. Rivals: Rusty Rivet, Blaze Barker and Duchess Dash.
- **🏆 Valley Grand Prix finale** (4 laps, with Gus Grube Jr. joining) unlocks when you lead the table after all five tracks. Winning pays 10,000 coins, a trophy for the trophy room and the golden checker paint. New seasons bring tougher rivals.
- **⏱ Time trials**: race alone against a **ghost replay** of your best lap, which is saved per track. Gold medal lap times to beat.
- **🤸 Stunt arena**: 60 seconds of ramps, spins, drifts and stars, with a combo multiplier (lost on a wobbly landing). Medals at 3,000, 6,000 and 10,000; gold gives a trophy medal.
- **🔧 Garage**:
  - 3 vehicles: monster truck (good on grass), dune buggy (zippy and slidey, 3,000) and rally car (fast and grippy, 6,000).
  - Engine, tyre and booster upgrades (5 levels each).
  - 8 paints, plus paint jobs unlocked by stickers: racing stripes, flames, stars and golden checker.
- **More to do**:
  - **🧽 Car wash**: scrub the mud off for coins. A spotless truck gets +3% race speed that day.
  - **8 hidden racing stickers** around the valley, the Long Road and Big City unlock paint jobs.
- **Better graphics**:
  - Real **headlights** at night (light beams and glowing lamps) when you drive.
  - **Tyre tracks** in dirt and snow, plus dust clouds and exhaust puffs.
  - In races: skid marks, dust, boost flames, car shadows, jump scaling, and themed scenery (pines, city blocks, canyon rocks, snowy pines, craters with flags).
- 5 new badges. Save format **v45** (`S.rlg`) with migration.
- Headless test `s50` drives real races with an autopilot: the forest league win, a city time trial with a saved ghost, moon and snow races, the stunt arena, the car wash, all 8 stickers, the finale, the garage (upgrades and paint), headlights and migration.

## Done — Slice 46: Moss's museum & time travel
- **🏛 Hollowpine History Museum** on the Long Road meadow (west of the racing HQ). It's a columned museum you need a disguise to enter.
  - Inside: Professor Ada Quill's desk, wandering visitors, and **5 wings of 6 display cases** (30 exhibits): Fossils, Gems & minerals, Natural history, Prehistoric valley and Pioneer days.
  - **Display rooms that grow**: Natural history opens at 3 donations. The two time-travel wings open once you have the pocket watch.
  - Each finished wing pays 1,000 coins. All 30 earn "Museum of the Year" (+5,000 and a trophy).
- **Donations**:
  - **Fossils**: 6 cracked rocks hidden around the valley (ammonite, trilobite, fern fossil, mammoth tooth, sabre-tooth fang, raptor claw), plus amber with a bug.
  - **Gems**: the desert gems.
  - **Natural history**: filled automatically from your creature book pages.
  - **Past eras**: artifacts brought back from the past.
- **🕰️ The time-travel pocket watch**: after 5 donations, the professor finds a watch in the basement that ticks backwards. Use it from the map card (⏳ Time travel) anywhere in the valley or the museum, with a swirling warp effect.
- **🦖 The valley, 66 million years ago**:
  - Giant ferns, a lake with a plesiosaur, and a smoking volcano that erupts.
  - Wandering triceratops, a stegosaurus, a brachiosaurus and pterodactyls.
  - A **raptor nest guarded by raptors** with vision cones. Sneak in, or they chase you all the way back to the present.
  - **Artifacts**: raptor feather, fern frond, shed horn, pterodactyl tooth, a plaster footprint cast, and obsidian (only when the volcano is calm).
  - **Quest**: carry a lost egg back to the triceratops nest to see it hatch, and get the egg shell.
- **🤠 Hollowpine Gold Camp, 1880**:
  - A river, a general store, an assay office, a sheriff's office and a mine with a dark entrance.
  - A stagecoach, a corral with a wild horse, bison, a prairie dog, a grey wolf and a soaring eagle.
  - **Gold panning** mini-game: tap the glints. Every 3 flakes make a nugget, up to 6 per pan.
  - **Assay office**: 5 nuggets pay 400 coins. The first time, you also get the 1880 silver dollar.
  - **Artifacts**: miner's lantern, trail map, horseshoe, and the WANTED: BIGFOOT poster (only when Sheriff Molly is down the street).
- **📸 Time-travel photos**: 11 creatures (6 prehistoric, 5 pioneer) go into the photo book and a new **🕰️ Time travelers** creature-book page.
- **🎟 Tour guide job** (once a day, from 6 exhibits): lead 4 visitors to 4 wings before they get bored, answer their questions, and get a 1–5★ rating plus pay and tips. The museum tracks its average rating and visitor count.
- 5 new badges. Save format **v46** (`S.hmus`, `S.tt`) with migration.
- Headless test `s51` covers fossils, the museum, the curator, donations, the watch, the prehistoric era (artifacts, being chased home by raptors, sneaking the feather, the egg quest, photos), the pioneer era (panning, the assayer, artifacts and photos), returning home, the tour job and migration.

## Done — Slice 47: Moss's sky pirates & airship (+ riding together online)
- **⚓ Airship dock** beside the treehouse oak: build a patchwork airship piece by piece (gondola hull 2,000, balloon 3,000, pedal propeller 2,500). It bobs at a mooring mast with a spinning propeller. The 🎈 map button guides you there.
- **Upgrades** (3 levels each): engine (speed), armour plating (health), confetti cannons (firepower), cargo hold (trade space), plus 6 balloon colours. Repairs cost coins.
- **🎈 Flying** (canvas sky map of the whole world):
  - The world below is drawn as soft regions, clouds drift by, and **4 wind currents** push you along with moving arrows. There's a minimap and a HUD.
  - Steer ◀ ▶, speed ▲ ▼, fire 💥, land 🛬.
  - **8 landing spots**: the treehouse, Pinewick, Frostpine, Big City, Sandy Springs, Port Aurora, the Misty Jungle and the Cloudtop Isles. Disembarking takes Moss there; the airship floats itself home.
- **🏴‍☠️ Sky pirates**: Captain Gristlebeard's crew stole **8 golden pinecones**.
  - Pirate ships (small or frigates) roam and attack when you're close. Sink them with confetti for coins.
  - Ships with a gold marker carry a stolen pinecone (+500 each).
  - If they sink you, you drift home and lose your cargo.
- **🏝 4 floating-island mini-dungeons**, each a riddle door, then a puzzle, then a treasure chest (600 coins, a free trade good and a **map piece**):
  - Gust Isle: wind-vane lights-out
  - Lantern Rock: lantern memory sequence
  - Cloudmoss Isle: matching pairs
  - Storm Spire: 8-tile slide puzzle (you can skip it for 200 coins)
- **☠️ The pirate fortress** appears once you have all 4 map pieces and 4 pinecones. Fortress cannons fire, Gristlebeard's flagship fires triple shots, and you blast the fortress walls. Victory brings every pinecone home, 8,000+ coins and his ship's wheel for the trophy room.
- **📦 Sky trading**: 8 goods and 7 sky markets that each make some goods cheap and want others (with daily price changes). Buy low, fly, sell high, and track your trade profit.
- **🚗 Riding together online** (when playing from the shared link):
  - Walk up to another player who's driving (car, truck, van, boat, jet ski, yacht, buggy, rocket and so on) and press **E** to hop in. You ride along wherever they drive, with your head and a waving arm poking out of their vehicle on everyone's screen.
  - Press E to hop out. You're also dropped off if they park, go indoors or log off.
  - Up to 3 passengers, with toasts when friends hop in or out.
  - "🚗 Passengers On/Off" in the 🌐 online panel.
- 6 new badges. Save format **v47** (`S.ship47`) with migration.
- Headless tests:
  - `s52` covers building, upgrades, paint, a flight to Big City (buying silk), a pirate fight with a pinecone recovered, Pinewick (selling at a profit), all 4 islands with real puzzle solving, the fortress win, being sunk and migration.
  - `s53` uses a fake online room for riding together: the hop-in prompt, following the driver, hopping out, being dropped off when the driver parks, passengers in your car, passengers in other players' cars, and the passenger setting.

## Done — Slice 48: Online party games (+ more to do)
- **Pinewick Green** (the golf lawn) is now the social hub, with a 🎉 party board, a 📋 leaderboard, a 🏗 town-projects board and a 🎯 pinecone-toss stall. There are also buttons in the 🌐 online panel and a "🎉 Party & town" map button.
- **🎉 Party lobby**:
  - Host a game, and friends in the same place see it on the board or panel with a Join button.
  - Everyone readies up and the host starts a synced **3-2-1 countdown**.
  - Results screens, coins for winners and party-win stats. The host leaving ends the party.
- **Party games**:
  - **🧺 Cooler-raid race**: 12 golden coolers spawn around the host (from a shared seed). Raided coolers disappear for everyone, and whoever raids the most in 75 s wins. It also works solo as practice.
  - **🏁 Online kart race**: the league racing engine with other players' real cars synced live (position, laps, finish times) on any league track.
  - **🏃 Tag** and **🙈 Hide & seek** start from the lobby too, using the existing online games.
- **🏗 Shared town projects** (weekly, shared by everyone through the artifact database):
  - **Town pantry**: donate food.
  - **Replant the forest**: saplings at 15 coins each.
  - **Giant snowman** (a giant sandcastle out of season): a tap mini-game to roll blocks, which grows on the board as it fills.
  - Each player's contribution is stored separately so nothing overwrites. Finish a project and every helper claims 500 coins plus a bonus. Solo play has smaller personal goals.
- **👫 Friends, mail and trading**:
  - Add friends from the online list.
  - **Mail gifts** (food, or 50/100/250 coins) that arrive even if they're offline, with a "📬 gift from…" toast.
  - **Face-to-face trades**: offer an item, they pick one back, and the swap confirms on both sides.
- **📋 Pinewick leaderboard** (artifact database): richest, badges, race wins, stunt score, museum exhibits, party wins and pinecone toss. Your entry updates automatically.
- **🎯 Pinecone toss** (more to do, solo):
  - A 30-second gallery: bonk Grube cut-outs (+10) and golden squirrels (+30), but not the friendly townsfolk (−15).
  - Your best score goes on the leaderboard.
- 6 new badges. Save format **v48** (`S.party`) with migration.
- Headless test `s54` (fake online room, database and user) covers:
  - the solo raid race
  - an online kart race against a remote player's car
  - tag started from the lobby
  - pantry, sapling and giant-block contributions written to the database, and claiming a finished project
  - adding a friend, mailing a gift and receiving one
  - trades in both directions
  - the leaderboard, the toss gallery and migration

## Done — Slice 49: Moss's movie studio (+ more jobs)
- **🎬 Mosswood Studios** on the big empty lot in Big City (15,000 coins): a soundstage with a water tower and spotlights sweeping the sky.
- **Making a movie** (one shoot a day):
  1. Pick a **genre**: action, comedy, romance, horror, sci-fi, western or musical.
  2. **Cast two stars** from your friends. Star power grows with friendship hearts, and some people love certain genres. Fees apply.
  3. Pick a **set**: forest, city and beach are free; desert, spooky manor, Old West town and space station can be built.
  4. Pick **2 props** (✨ marks ones that suit the genre) and **marketing** (posters or TV ads add buzz).
- **Filming: 3 scenes** chosen by genre, each a quick mini-game:
  - **Stunt**: stop the marker in the green zone.
  - **Chase**: switch lanes to dodge.
  - **Dialogue**: hit the ⭐ word on cue.
  - **Scare**: scream the instant the monster appears.
  - **Dance**: a rhythm number.
- **🌟 Premiere night**: a flashbulb red carpet, a quality score from filming, set/props/costumes, cast and buzz, 1–5★ critic quotes, a generated title and opening-night box office. Films then earn less each day for 7 days, and the cast gains friendship.
- **🏗 The lot**: build new sets and buy **costume racks** (stunt gear, clown noses, tuxedos, ghost sheets, space suits, chaps, sequins) that boost matching genres.
- **🏆 Golden Acorn Awards** (once a season, after 2 films that season):
  - Strike a red-carpet pose, which goes into your photo book.
  - Win Best Picture, Best Actor and Best Director against Grube Pictures: +1,500 each and a trophy.
- **🍿 Pinewick Picture House** on the Long Road (with a lit marquee showing your latest title):
  - Screen any of your films as an animated mini-movie: title card, three scenes drawn for its genre and set, music, then THE END.
  - **Online friends near the cinema can join your screening**, perfectly in sync.
- **📌 Help Wanted board** at the east end of Pinewick: **5 new jobs**, each once a day, with pay based on performance (up to 220):
  - ☕ **Café barista**: remember and make 4 orders.
  - 🛟 **Lake lifeguard**: tap swimmers waving for help.
  - 📚 **Library shelver**: tap books in number order.
  - ✉️ **Mail sorter**: colour-matched bins.
  - 🎬 **Film extra**: react on the clapper snap.
- A "🎬 Movies & jobs" map button with guide arrows, 6 new badges, and save format **v49** (`S.mov49`, `S.job49`) with migration.
- Headless test `s55` covers buying the studio, making an action and a horror movie (every scene mini-game played for real), premieres, box office over days, the lot, the awards, screening at the cinema, joining a friend's online screening, all 5 jobs and migration.

## Done — Slice 50: The big anniversary celebration
- **🎪 The Big Anniversary grounds** in the open meadow north of the Long Road (by Valley Motors):
  - A striped big top with balloons and a "HAPPY ANNIVERSARY, MOSS!" banner.
  - Bunting, a light-up dance floor, a three-tier cake, a photo wall, a fireworks launch pad and a memory book stand.
  - At night the grounds are lit up. The Gazette runs the story, and a "🎉 Anniversary" map button gives guide arrows.
- **19 returning guests** from across the slices, each with a nostalgic memory line. Greeting them pays coins and adds friendship hearts, and greeting all 19 earns a bonus. The guests are:
  - Pip, Dot, Walt, Iris, Rosa, Dr. Holm, Ranger Hollis
  - Gideon Grube (grudgingly), Mayor Rook, Captain Pell, Yuki, Professor Bones, Chief Mako
  - Detective Lin, Astronomer Stella, Admiral Kestrel, Baker Bea, Gus Jr., the twins
- **Party activities:**
  - 🎂 **Cake cutting** (once a day): the cake spins; cut 8 equal slices on the guide lines. Accuracy earns cake slices (a new food) and tips.
  - 💃 **Dance party**: a rhythm game, with coins once a day.
  - 📸 **Group photo**: everyone you've greeted squeezes in around Moss, and the photo goes into your photo book.
  - 🥂 **Grand toast**: unlocks after greeting 10 guests.
- **⭐ Memory Lane**, a "best of" quest that Pip starts: 8 golden memory stars around the valley, each with a twist:
  - Campground: no disguise, like Day 1.
  - Diner: bring pancakes for Dot.
  - Lake dock: carry a fish.
  - Museum: after donating a find.
  - Racing oval: arrive in a vehicle.
  - Frostpine: at sunrise.
  - Desert oasis: bring a soda.
  - Big City: after 8 pm.
  - Each star pays 150 coins and has a memory scene; all 8 pay a 1,000-coin bonus. The tent lists the stars with 🧭 guide arrows.
- **📖 Memory book** with three pages:
  - A **photo mosaic of Moss's face** built from your own photos.
  - **Moss by the numbers**: 14 lifetime stats and a title.
  - **Firsts & favourite moments** from your journal, plus past New Game+ runs.
  - Save any page to the photo book, or download it as a picture.
- **🎆 Fireworks designer**:
  - 8 rocket slots, each with a shape (burst, ring, willow, heart, star, spiral, Moss face, crackle), a colour (including rainbow) and a height.
  - A predicted crowd rating, a preview, and **night launches** over the big top with a 4-rocket finale and booms.
  - **Online friends nearby see your show too.**
  - The first show after the toast is the **grand finale**.
- **🌟 New Game+ (anniversary edition)**, unlocked by the finale (levels 1–5):
  - Restarts from Day 1, keeping a quarter of your coins, outfits, badges and photos.
  - **Tougher raids**: people notice you 20% faster per level.
  - **Remixed rewards**: a coin bonus on every raid, fancier food in coolers, and surprise golden snacks.
  - A shimmering **golden Moss skin** (toggle it in the big top) and an "NG+" tag on the clock.
- 6 new badges, and save format **v50** (`S.an50`) with migration.
- Headless test `s56` covers:
  - Greeting all guests, the toast, cake cutting, the dance, the group photo, designing, previewing and launching fireworks (with the finale), and watching an online friend's show.
  - All 8 memory stars, all three memory book pages and the map button.
  - Migration from v49, and starting New Game+ (reload, carry-over, golden fur, raid bonus).

## Done — Slice 51: Pinewick school & sports day
- **🏫 Pinewick School** in the meadow north of the Long Road, east of the anniversary grounds:
  - A red-brick schoolhouse with a bell tower (the clock shows game time and the bell rings at 8:55 and 3:00), a flag in the season's colour, swings, a slide and hopscotch.
  - Classmates play outside at lunch, after school and at weekends.
  - Moss enrols (disguise needed) as "the tallest student ever".
- **Timetabled classes** on weekdays, each a mini-game, once a day:
  - 9 am 🧪 **Science (colour lab)**: mix red, yellow and blue drops to match a target colour.
  - 10 am 🎨 **Art (pixel picture)**: copy a 6×6 picture with a palette.
  - 11 am 🎵 **Music (echo melody)**: repeat ever-longer bell melodies.
  - 1 pm 🌿 **Nature studies (field trip sort)**: catch only the things that match today's topic.
  - 2 pm 🏃 **PE**: any sports event on the field counts.
  - Every class opens with a classroom scene (Moss at a tiny desk) and pays a little pocket money.
- **📋 Report card** each season:
  - Grades per subject (A+ to D), attendance, homework handed in, gold stars, behaviour and a teacher's comment.
  - An A in every subject puts you on the **honour roll** (+300 coins).
- **📝 Homework**, set after class: bring an apple, take a nature photo, catch a fish, walk 2,000 steps, raid 2 coolers "for science", or press wild herbs. Handing it in earns a gold star and coins.
- **⭐ Gold stars** for A grades, homework, hamster duty and standing ovations.
- **🐹 Nutmeg the class hamster**:
  - A duty rota with classmates; Moss is on duty every 5th day.
  - Feed, water, clean and wheel time, shown on an animated cage.
  - Missed duty days make Nutmeg sad.
- **🏅 Sports day** on the school field every season (day 5, 12, 19…), with practice any day:
  - 🥔 **Sack race**: alternate keys; pressing the same side twice makes you stumble.
  - 🥄 **Egg-and-spoon**: balance a wobbling egg.
  - 🪢 **Tug-of-war**: against the teachers' team.
  - 🏃 **Relay**: mash to run and time the baton passes.
  - Medals, season points and a Sports Day champion badge. On sports day there's bunting, cheering classmates and Coach Petra.
  - **Online friends nearby can join your event.** They appear as live lanes (or pull with your team in the tug-of-war), synced to the same countdown.
- **🎭 Drama club** (weekdays 3–6 pm), with 3 plays: *The Pinecone Prince*, *Bigfoot and the Beanstalk* and *Raccoons in Space*:
  - **Cast** your part and your classmates (kids shine in parts that suit them).
  - **Rehearse** by putting scenes back in order (3 rehearsals, once a day).
  - **Perform** 6–9 pm on opening night to the whole town: pick your lines on cue before the timer runs out. You get star ratings, coins and a curtain-call photo.
- **📒 Yearbook**: a page for each season, with a class photo, Moss's superlative, grades, gold stars, sports medals, the play, and classmates' signatures. Pages can be saved to the photo book.
- A "🎒 School" map button, Gazette headlines, 7 new badges, and save format **v51** (`S.sch51`) with migration.
- Headless test `s57` covers:
  - Enrolment (with and without a disguise), all four classes played for real, homework and the PE grade.
  - Hamster duty, and all four sports-day events for gold.
  - Joining a friend's online sack race, and hosting.
  - Casting, three rehearsals and performing the play.
  - The report card with honour roll, the yearbook, the weekend timetable, the map button and migration.

## Done — Slice 52: The Valley Railway
- **🚂 The Bramble Belle**, an old steam engine rusting in a siding beside the new **Pinewick Halt** (south of Pinewick Station). **Engineer Hattie** helps you restore it part by part, each with its own mini-game:
  - 🔥 **Boiler**: rivet the plates.
  - ⚙️ **Wheels & rods**: stop each spinning wheel with its crank at 12 o'clock.
  - 📯 **Whistle**: slide the pitch into the gold band and hold it.
  - 🎨 **Cab & paint**: 5 liveries.
  - 🚃 **Passenger carriage** and 🚚 **cargo wagon**: brake so the buffers just kiss.
  - Failing costs nothing; just try again.
- **The Valley Line** has 5 halts, each with a platform, canopy, lamp, bench and track (trees cleared around each one): **Hollowpine** (north edge of the campground), **Pinewick Halt**, **Meadow Halt** (by the school and the big top), **Whispering Woods** and **Big City** (by Central Station). The engine stays wherever you last drove it.
- **Driving** is a side-view mini-game, one leg at a time between neighbouring halts:
  - Controls: regulator notches (▲▼), brake (hold Space), firebox coal (E) to keep up boiler pressure (too much makes the safety valve blow), and a whistle (W) for level crossings.
  - Each leg has speed-limit zones, signals (wait at reds until they clear), tunnels and a timetable.
  - Stop at the yellow flag. You're scored on punctuality, stopping accuracy, signals and limits, and passenger comfort, then given stars and pay.
  - Smoke puffs, rods turn, and it gets dark on night runs.
- **📋 Jobs board** at each halt with 3 daily jobs:
  - 🧳 **Passengers**: comfort matters, so don't spill their tea.
  - 📦 **Cargo**: heavier loads accelerate more slowly.
  - ✉️ **Express mail**: punctuality matters.
  - Pay depends on how well you drive.
- **🌙 The night train** (Pinewick Halt, 8 pm–1 am, once you have the passenger carriage) is a dining-car mystery with 3 cases: the vanishing pocket watch, the missing cake and the silent violin.
  - Question 4 suspects, examine clues, then accuse someone.
  - Solving a case pays 500 coins. Unsolved cases come back on later nights.
- **🚂 Model railway kit** (500 coins) adds a table to your cabin, with a little animated train on it.
  - Build on an 8×6 board with straights, curves, a station, trees and houses.
  - Press ▶ Run to watch a train go round any closed loop.
- **Online:**
  - Friends at the same halt get a "🚃 Ride" prompt during the 12-second "All aboard!" countdown. They watch the run live, synced to the driver.
  - Afterwards the passenger can take a turn driving back, borrowing the engine.
  - Drivers earn +50 coins per friend aboard.
- A "🚂 Valley Line" map button with guide arrows, Gazette headlines, 8 new badges, and save format **v52** (`S.rr52`) with migration.
- Headless test `s58` covers:
  - Every restoration mini-game played for real, plus livery, and both carriages coupled by braking.
  - A mail job and a return run driven by an autopilot (5★ each, signals and whistles).
  - Buying and building the model railway (a 10-piece loop with a station).
  - Solving a night-train case.
  - Riding a friend's train, then taking a turn to drive back, and hosting a friend aboard for the bonus.
  - The map button and migration.

## Done — Slice 53: Moss's invention workshop
- **🔧 Tilly's Invention Workshop**, a tin-roofed shed with a smoking chimney and a spinning gear sign, east of the school. **Tilly Sprocket** (goggles and all) hands out blueprints along a tech chain and sells parts.
- **⚙️ Scrap parts:** 10 glinting scrap piles appear every day at spots scattered across the valley, dropping 7 kinds of part (gears, springs, bolts, wires, lenses, batteries, motors). Parts can also be bought from Tilly's bin.
- **5 gadgets**, each built from parts and coins. One is equipped at a time; press **Z** (or the touch gadget button) to use it, and swap with 🧰 (map → Workshop & gadgets):
  - 🦾 **Grabber arm**: an extending arm that snags food from coolers, baskets or bins up to about 200 px away (the normal reach is 48), with a 3-second recharge. You can still be caught!
  - 👟 **Springy boots**: walk and run 30% faster.
  - 📡 **Snack radar**: green pings on every stocked cooler, basket or bin nearby.
  - 📢 **Decoy noise-maker**: throws a squeaking duck. People within range turn to stare at it and won't notice you for 10 seconds (25-second rewind).
  - 🛸 **Camera drone**: the camera follows the drone while Moss waits.
    - Fly with the movement keys for 60 seconds of battery, up to 1,300 px away.
    - Snap aerial photos with Z. The first aerial photo of each area pays 40 coins.
- **🤖 Rivet the robot helper** (after building 3 gadgets):
  - Follows you and zooms off to collect nearby coins and scrap.
  - Upgrades: faster wheels, a coin magnet, snack fetching (grabs an item from a nearby cooler when nobody is watching) and a night lamp.
- **🏆 The Pinewick Science Fair** (day 3, 10, 17…, 10 am–6 pm) in a striped tent by the workshop:
  - Pick an invention, name it, then do 3 live demos in a timing game.
  - Judges Dr. Holm, Professor Nimbus and Mayor Rook score it against three classmates' inventions.
  - Ribbons and prizes.
- **Online:**
  - Pack spare gadget kits and 🎁 give them to friends standing nearby. Gifts go to a per-player token, and the receiver gets the gadget, or an extra kit if they already have it.
  - Friends near you when you launch the drone can **co-pilot**: their camera follows your drone and they can take photos too.
- A map button, Gazette headlines, 7 new badges, and save format **v53** (`S.g53`) with migration.
- Headless test `s59` covers:
  - Tilly's intro, picking up scrap, and building all five gadgets in order.
  - The grabber taking food from 150 px away, the boots speed (×1.30 measured), the radar, and the decoy turning a camper to face it.
  - Flying the drone, snapping and landing.
  - Building and upgrading the robot, which fetches a sandwich.
  - Packing and gifting a kit, receiving one, and co-piloting a friend's drone.
  - The science fair, from naming to demo to blue ribbon, plus the gadget picker, the map button and migration.

## Done — Slice 54: Moss's rock band (+ more to buy, new cars, better graphics)
- **🎸 Garage studio** east of Tilly's workshop: roll-up door, drum kit and amps inside, with your band members hanging out front. Moss sings lead.
  - Recruit **Rory** (guitar), **Big Earl** (drums), **Deb** (bass) and **Granny Beth** (keys), each by passing an audition jam. Each has their own genre style.
  - Name the band yourself.
- **🎵 Songwriting:** pick a genre (rock, pop, folk, funk, punk, ballad), a tempo and a catchy hook, up to 6 songs. Quality comes from rehearsal polish, members whose style suits the genre, instruments and garage decor. Rehearse each song once a day.
- **New 4-lane rhythm game** (◀ ▼ ▲ ▶ or tap): seeded charts with chords, perfect/good timing, combo and a crowd meter. The stage shows the band, a jumping crowd and stage lights.
- **🎤 Gigs:** play your best 3 songs live at 5 venues, unlocked by fans:
  - Pinewick Green
  - The Hollowpine campfire stage
  - The Pinecone Club in Big City
  - Frostpine Lodge (needs the tour bus)
  - The **Valley Rock Festival** in the Meadow (1,000 fans + bus): a 3,000-coin headliner bonus.
  - Gigs earn fans, ticket money and merch sales.
- **💡 Festival light show:** design 6 cues (beams, strobe, rainbow, spotlight, lasers, flame jets) that play across the set. Variety adds fans.
- **👕 Merch:** choose a colour and logo and print tees, which fans buy at gigs.
- **🌐 Online jams:** host a jam with your best song. Friends nearby get a "🎸 Jam" prompt and play the same chart in sync, with everyone's live score shown.
- **🛒 More to buy:**
  - 6 instrument upgrades: guitar, drum kit, bass, synth, amp stack, golden mic.
  - 8 garage decorations, all visible on the garage: poster wall, couch, disco ball, neon band sign showing your band name, fog machine, jukebox, night-time laser rig, gold record wall.
- **🚗 New cars:** a **retro scooter** (2,500), a **vintage convertible** (12,000) and the near-silent **Zapper electric car** (15,000) at Valley Motors and Big City Motors. Plus a drivable **🚌 tour bus** (9,000) painted in your merch colour and logo.
- **✨ Graphics upgrade:**
  - Dawn and golden-hour colour grading and a soft vignette.
  - Slow sun rays on daytime scenes.
  - Seasonal particles: autumn leaves, spring petals, summer pollen by day and glowing fireflies at night, winter glints.
  - A "Fancy lighting" setting to turn it off.
- 8 new badges, a "🎸 Band" map button, Gazette headlines, and save format **v54** (`S.band54`) with migration.
- Headless test `s60` covers:
  - Naming the band and all 4 auditions (a rhythm bot plays the charts), writing 3 songs, rehearsing, and buying instruments and decor.
  - A full 3-song gig, and the festival with bus, merch and lights.
  - Riding the tour bus, and buying and driving the new cars.
  - Hosting and joining online jams, the graphics settings toggle, seasonal particle checks and migration.

## Done — Slice 55: Moss's mountain rescue & dog-sled team
- **⛑ Pine Ridge Mountain Rescue** on open ground at the east foot of the ski mountain: a station with a red cross, a flashing beacon, a helipad, **Chief Marta** and **Pepper** the search dog.
- **🎓 Volunteer training:** three drills to get certified:
  - 🐕 **Scent drill**: Pepper's tail wags faster the closer you tap to her hidden ball.
  - 🩹 **First aid**: put the steps in the right order.
  - 🧗 **Rope rescue**: lower the basket to the ledge and lock it.
- **🆘 Missions** (one a day): a named hiker is lost somewhere on Pine Ridge.
  - Pepper follows you, and a 🐾 scent arrow points roughly the right way. It's noisier in fog and sharper with a GPS beacon.
  - Find 3 clues (a dropped glove, footprints, a wrapper…), then the hiker. Do first aid, and a rescue helicopter flies in.
  - Pay is based on the weather, the first-aid score and the clues found.
- **🌦 Weather events** roll daily and are shown in the station and the Gazette:
  - 🌫 **Fog**: a heavy white haze on the mountain.
  - 🌨 **Blizzard**: whiteout, snow streaks, a warmth meter and slow deep snow. Snowshoes, a parka and an auto-sipping thermos help; freeze and Marta drags you back.
  - 🪨 **Rockslide**: dig the trapped hiker out of the rubble (a rope halves the work).
- **🛒 Summit Supply:** snowshoes, an insulated parka, a headlamp (a bright beam at night), a GPS beacon, a climbing rope, racing sled runners, a padded harness, cocoa thermoses and dog treats.
- **🏡 Bigger, upgradeable cabin**, 4 levels, all visible around the cabin:
  - A wraparound porch with a rocking chair (rest).
  - A glass sunroom that grows a free daily snack.
  - An upstairs loft storey (the sunroom gives two).
  - A steaming hot-tub deck (stamina and warmth).
- **🐺 Your own sled team** at a kennel by the station:
  - Adopt up to 4 pups (Maple, Sitka, Koda, Nova…) and train each one daily with sprints for speed or long runs for stamina.
  - Race the **Pine Ridge Mushers Cup**, a side-scrolling 3-lane sled race against Musher Kit, Yuki and Olaf.
  - Dodge rocks and trees, hit the flagged checkpoint lanes, and use "Mush!" stamina.
- **Online:**
  - Friends doing a rescue appear on your station board. Join to share the same hiker and clues; whoever finds them first, both get the credit.
  - Friends near the kennel can join your sled race, synced to the same countdown, as live lanes.
- 7 new badges, a "⛑ Rescue" map button (a rough guide to the hiker after 2 clues), and save format **v55** (`S.res55`) with migration.
- Headless test `s61` covers:
  - All three training drills and certification.
  - Rescues in clear weather, fog and a rockslide (rubble dug out), plus the blizzard warmth drain and the snowshoe speed (80 → 122 measured).
  - The gear shop, all 4 cabin upgrades and their perks, and the headlamp at night.
  - Adopting and training a team, and racing the cup.
  - An online team rescue completed by a friend, joining a friend's sled race, the map button and migration.

## Done — Slice 56: Moss's cooking show & food truck (+ island fun, Grube's parking lot)
- **📺 Pinewick Kitchen TV**, a studio with an ON AIR light, a satellite dish and a giant chef's hat, east of the band garage. **Producer Penny** runs it.
- **🎬 The cooking show** (one episode a day) against celebrity chefs (Chef Gustave Glacé, Nonna Rosetta, Chef Kenji Blaze, Chef Amara, Chef Pierre Pinecone), with a daily secret ingredient. Three timed rounds:
  - 🔪 **Chop**: cut on the dotted lines.
  - 🔥 **Sizzle**: keep the pan's heat in the green zone.
  - 🍽 **Plate**: memorise and repeat the judge's garnish order.
  - 5 wins earn the **🥇 Golden Spatula**.
- **🧪 Recipe lab:** combine 2–3 of 10 valley ingredients to discover 13 hidden recipes. Wrong combos make "a brown mush".
  - The pantry sells basics; 🥥 coconuts and 🍍 pineapples ship from the island tiki hut.
- **🚚 Food truck** (6,000): a drivable truck with a striped awning.
  - Pick a menu from classics plus your recipes.
  - Park at one of 5 busy spots (Pinewick square, Festival Green, the anniversary meadow, the school field with a sports-day boost, the Big City park) and open the hatch.
  - A 60-second serving game: tap each order onto the tray and serve before patience runs out. Faster service earns bigger tips.
  - 🕵️ Food critics rate you in the **critics' guide**: 2★ gives a 5th menu slot, 3★ a bigger grill, 4★ a 6th slot and a neon sign (+20% tips), 5★ premium prices.
- **Online:**
  - Friends near your truck can **help with the same shift** (same customers, synced), and both get a team tip bonus.
  - Friends can **join your cook-off**; results show both scores.
- **🏝 More on the islands:**
  - **Sunfall Isle:**
    - 🍹 **Tiki Hut** with 4 new tropical foods, plus pantry shipping.
    - 🦀 **Crab derby**: bet on one of 4 crabs at different odds, 5 races a day.
    - 🏰 **Sandcastle contest**: a daily build judged on variety, symmetry, flags on towers and a moat, before the tide.
  - **Turtle Isle:** 🐢 a night-time **turtle hatchery**. Shoo gulls and crabs so the hatchlings reach the sea.
  - **Parrot Peak:** 🤸 **cliff diving**. Jump at full power, flip, straighten for a clean entry. 3 dives.
- **🅿️ Save the city in time, or else:**
  - Once Grube's saga starts, a countdown appears ("🚧 Grube paves Big City in N days", 35 days).
  - Miss it and Big City becomes the **world's biggest parking lot**: every building and park is paved over, with rows of parked cars, GRUBE PARKING signs at $99/hour, a pay booth and painted arrows. Only Grube's tower, the stations and Grube Corp's door remain usable, and the truck's city spot has no customers.
  - **Beat Grube afterwards and the council tears the lot up: Big City is rebuilt** ("City saver" badge).
- 7 new badges, a "🍳 Cooking & islands" map button, Gazette headlines, and save format **v56** (`S.cook56`, `S.isl56`, `S.park56`) with migration.
- Headless test `s62` covers:
  - Producer Penny's intro, discovering 4 recipes, and a full episode played by bots (100 vs 71).
  - Buying, driving and parking the truck, a full serving shift, a co-op shift with a critic visit (5★), and an online cook-off.
  - All 5 island activities.
  - The parking-lot countdown, paving (34 buildings removed), the rebuild after beating Grube, and migration.

## Done — Slice 57: Moss's haunted carnival & ghost hunt
- **🎪 The Marrowby Carnival**, a travelling night carnival in the far-east meadow. It opens from **6 pm to 2 am**; by day the rides stand dark and the gate is closed.
  - Lit by strings of bulbs, a glowing marquee and a striped big top.
  - **🎡 Ferris wheel**: an animated ride with a view over the valley.
  - **🚗 Bumper cars**: a 40-second arena game. Bump the AI cars for points.
  - **🪞 Hall of mirrors**: a maze where shimmering mirrors look like corridors. Walk into one and you bonk your own reflection and stagger back.
- **🎟 Tickets & games:** buy tickets at the gate (1 / 10 / 30), or win them.
  - 🎯 **Ring toss**: aim, then pick your power.
  - 🦇 **Bop-a-bat**: whack the bats as they pop up.
  - 🦆 **Cork-gun ducks**: shoot the ducks as they glide past.
- **🧸 Prize booth** (spend tickets):
  - Plushies (bat, ghost, moose, giant Moss) that sit on the cabin lawn.
  - Hats Moss can wear (bat-ear headband, witch hat, propeller cap, pumpkin hat).
  - Cabin decorations (spooky lanterns, a glowing jack-o'-lantern, a ghost wind chime).
- **👻 Ghost-hunting kit** from Vesper's tent:
  - An **EMF meter** that rises as you get near a ghost.
  - A **night-vision camera** (press **N** or tap 👁 NV).
  - **8 friendly ghost performers** from the 1923 troupe drift around the valley at night (lake dock, the snowy north, the far east…). They can only be seen through night vision, and each one you photograph tells part of the story.
- **📖 The ringmaster's story** (7 chapters):
  - Meet the mysterious ringmaster **Marrowby**, escape the mirrors, collect the kit, win at all three games and photograph all 8 ghosts.
  - Finish with a **midnight Ferris wheel ride** (11 pm–1 am) that brings the troupe home. It earns a 🎫 golden ticket, Marrowby's 🎩 top hat and 2,000 coins.
- **Online:**
  - **Ride the Ferris wheel together**: friends nearby get a 6-second window to board the same ride.
  - **Bumper cars together**: friends' cars show up in your arena, synced live.
  - **Team ghost hunts**: snapping a ghost while a friend nearby also has night vision on earns a team bonus.
- 7 new badges, a "🎪 Carnival" map button, Gazette headlines, and save format **v57** (`S.car57`) with migration.
- Headless test `s63` covers: the closed gate by day, buying tickets, the ringmaster, the mirror maze (solved by BFS), the kit and night vision, a team ghost snap, all three games played by bots, the full story through the midnight finale, prizes on the cabin lawn and on Moss, bumper cars, online Ferris and bumper joins, and the v56→v57 migration.

## Done — Slice 58: Moss's summer water park (+ more to do on the islands)
- **🌊 Splashwood Water Park**, a big fenced park just north of the Long Road, east of the night carnival. **Marina**, a retired swim coach, owns it.
  - Waterslide tower with three slides: **The Twister**, **The Plunge** and **The Rapids**.
  - A wave pool, a diving pool with a tall platform, a splash pool, a **lazy river** loop with a palm island, sun loungers, palm trees and bunting.
  - Open in **summer**, 8 am to 9 pm. Out of season the pools are covered (frozen in winter) unless you buy the **heated dome**.
- **🌊 Riding slides:** a scrolling ride where you steer with ◀ ▶ to stay off the walls. Curves push you outward, and bubbles give a speed boost. Best times are saved per slide.
- **🏁 Slide races** against AI sliders (Otto, Bertha, and in the story Rip Tide) with a live progress bar.
- **💣 Cannonball contest:** lock your run-up power, then tuck just before you hit the water. Beat Big Bertha, Otto and Gary over 3 jumps (300 coins, once a day).
- **🛟 Pool lifeguard:** tap swimmers waving for help, and whistle at kids running on the deck. Paid once a day.
- **🏄 Wave pool bodyboarding:** ride each wave crest as it reaches you and chain combos. Refills stamina.
- **🛟 Lazy river:** float a tube around the loop in the world itself. Each lap refills stamina. Press E to hop out.
- **📐 Slide Workshop:** design your own slide from up to 12 pieces (drop, straight, left/right curve, helix, funnel, splash brake) and pick a colour.
  - A live safety check: too fast for a curve or helix, too slow for a funnel, too fast overall, or stuck.
  - A **thrill rating** out of 100, a test ride, then build it (500 + 100 per piece).
  - Up to 3 custom slides appear on the tower in your colours and can be ridden and raced. Demolish them from the tower.
- **📖 Story** (7 chapters):
  - Test the three slides.
  - The old dam above the park starts leaking: plug the cracks before the water spills over. Inside, a wrench from rival park **AquaMax** turns up.
  - Build a showstopper slide (thrill 60+).
  - Beat Brock Splashworth's champion **Rip Tide** in a race.
  - **Cut the ribbon** on grand opening day (3,000 coins). Brock closes AquaMax and becomes Splashwood's lifeguard.
- **💰 Growing the park:** after opening you're Marina's partner. Ticket sales pile up each summer day (all year with the dome) and you collect them from Marina.
  - Sales grow with the number of slides, their thrill and upgrades: 🍦 snack shack, ⛱ cabanas, ⛲ kids' splash pad, 🛟 tube rental, 🫧 heated dome.
  - The park earns a 1–5★ rating, and more visitors walk the deck and float the river as it grows.
- **Online:**
  - **Race down the slides together**: friends near the tower get a boarding window and appear as rafts in your race.
  - **Tube chains** on the lazy river: friends floating near you are roped together, with a bonus each lap.
- **🏝 More to do on the islands:**
  - **🌋 Volcano zipline** (Sunfall Isle): zoom to the beach, swapping between feet up and feet down to grab fruit and dodge parrots.
  - **🪸 Coral garden** (Turtle Isle): plant 6 coral fragments for Old Shelly. They grow over 3 days, and a daily **reef clean-up** (tap the starfish and litter) speeds them up. A full reef brings the fish back (1,500 coins).
  - **🦜 Parrot school** (Parrot Peak): a 5-lesson memory game teaching Captain Squawk's parrots new phrases. Graduate and **Pico** the parrot rides on Moss's shoulder.
  - **🗼 Relight the lighthouse** (Fog Rock): 3 mirror-beam puzzles in the lamp room. Afterwards the restored lighthouse sweeps its beam across the sea every night (2,000 coins in total).
  - **🏝 Island passport**: 9 stamps for every island activity (old and new). Fill it for 2,500 coins.
- 11 new badges, a "🌊 Water park & islands" map button (waypoints and the passport), Gazette headlines, and save format **v58** (`S.wp58`, `S.isl58`) with migration.
- Headless test `s64` covers:
  - The closed sign out of season, plus all three slides ridden by a steering bot.
  - The dam game, an unsafe and a safe design with a test ride, building the slide, and beating Rip Tide.
  - The grand opening, all upgrades and collecting ticket sales.
  - The cannonball, lifeguard and wave pool games, a lazy-river lap with an online tube chain, and an online slide race.
  - The zipline, the coral garden through to the bloom, all 5 parrot lessons, all 3 lighthouse lenses, the passport, and the v57→v58 migration.

## Done — Slice 59: Moss's medieval castle fair (+ boost for every vehicle)
- **🚀 Boost in every vehicle:** hold **Shift** (or the **🚀 Boost** touch button, shown only while riding) in anything you can drive or ride for about **1.65× speed** (1.3× in the rocket).
  - A fuel bar under the stealth pill drains in about 2½ seconds and refills by itself (faster when you're on foot). Run it dry and it locks until it's a quarter full again.
  - Flames shoot from behind the vehicle, and online friends see your flames too.
- **🏰 Thornbury Castle**, a crumbling castle on a green hill north of the Long Road, east of Splashwood. It has a moat, a gatehouse, curtain walls, two towers and a great hall. **Sir Percival Puddle**, its last (rather dented) knight, lives there.
- **🔨 Restoring the castle room by room:** pay for materials at Percival's workbench, then set **12 stones** per room in a hammer timing game (hit the gold mark; 3 cracks or the timer ends a session, and progress is kept).
  - Rooms: 🌉 drawbridge & gatehouse, 🧱 curtain walls, 🏰 west and east towers, 🍗 great hall, 🚩 banners & flags. Each one visibly changes the castle (battlements, roofs, lit windows at night, flags).
- **🎪 The Midsummer Fair** in the castle grounds opens once the drawbridge is fixed (7 am to 9 pm), with bunting and wandering visitors.
  - **🐴 Jousting:** tap to gallop, then strike when your foam lance lines up with the shield. Best of 3 passes against Sir Wobbles, Dame Thistle and Sir Grimsby the Grey (200/400/800 coins). Beating Grimsby wins the **👑 Tournament crown**.
  - **🏹 Archery:** 5 arrows at a swaying crosshair with wind. Score 35+ for a daily prize.
  - **🎯 Catapult:** lock the angle, then the power, and knock over 3 pumpkins in 5 shots for a daily prize.
- **🛡 Gwen's armoury:** buy and wear helmets (knight, horned, jester; plus the crown) and shields (lion, oak, pinecone; plus the dragon shield). They're drawn on Moss. Buy banner colours (red, blue, green, purple, gold) to fly from the castle's towers and hall.
- **📖 Story** (7 chapters):
  - Meet Sir Percival and rebuild the drawbridge so the fair returns.
  - Investigate the rumbling cellar and find **Ember**, a shy young dragon who loves cheese and is scared of knights.
  - Restore both towers to give her a warm home.
  - Become champion of the jousting tournament.
  - Restore the great hall and banners for the **Midsummer Feast**, where Moss introduces Ember to the whole valley and her sneeze lights the bonfire (3,000 coins and the dragon shield).
  - Afterwards Ember flies loops around the castle, perches by the gate and hands out a small daily gift.
- **Online:**
  - **Joust a friend:** challenge a friend near the lists. They get a few seconds to ride in, and each of you sees the other's scores.
  - **Build together:** friends hammering at the castle at the same time make every stone count 1.5×.
- 8 new badges (including **Nitro!** for 25 boosts), a "🏰 Thornbury Castle" map waypoint, Gazette headlines, night window lights, and save format **v59** (`S.cas59`, `S.bst59`) with migration.
- Headless test `s65` covers:
  - Boost on the bike, truck, sports car and scooter, plus the touch button, running dry and the lockout and refill. Walking with Shift does not boost.
  - The whole story with the hammer, joust, archery and catapult bots, Ember's gift, and the armoury (helmet, shield, banner).
  - An online joust (both joining and hosting), a co-op build with the team bonus, and the v58→v59 migration.

## Done — Slice 60: Moss's Pinecone Games (valley sports day)
- **🏟 Pinecone stadium**, east of Thornbury Castle, just north of the Long Road. It has a red running track around a striped infield (long jump pit, javelin sector), a four-tier grandstand that fills with cheering fans, floodlights that light up at night, a clubhouse, a podium, and a great stone **flame cauldron**. **Coach Brick**, a retired champion in a red cap, runs it.
- **🏅 Five events** at the Games desk (open 7 am to 10 pm), each a side-on mini-game against three rivals (Hazel Hopsworth, Rocco Ramsey and Mina Moonfeet run at bronze, silver and gold pace):
  - **🏃 100 m sprint** and **🚧 110 m hurdles:** tap ◀ ▶ one after the other to run (the same key twice stumbles). For hurdles, press Jump to leap; clipping one slows you right down. Moving before GO is a false start (+0.5 s).
  - **🦘 Long jump** and **🎯 Javelin:** sprint down the runway, take off or throw just before the line (any distance short of it is lost; crossing it is a foul), then lock the angle with a swinging arrow.
  - **🛍 Sack race:** hop when the bouncing marker is in the green. Gold is a perfect hop, and red means a tumble.
  - Bronze, silver and gold targets for every event, prizes for each new medal (100/200/400), and best results saved.
- **🧢 Training with Coach Brick:** three drills raise **speed**, **jumping** and **throwing** from level 1 to 5 (4 sessions a day). The ladder drill is button-mashing; box jumps and the log toss are timing games. Stats really matter: speed raises your top running speed, jumping lengthens jumps, hurdle airtime and sack hops, and throwing adds javelin distance.
- **🏆 Trophy cabinet** in the clubhouse: your medals and best results, three trophies (Golden Pinecone, Dash's sunglasses, Relay cup), and a medal to **wear** on Moss (drawn on a ribbon).
- **📖 Story** (7 chapters):
  - Meet Coach Brick and win a first medal.
  - Show-off sprinter **Dash Dazzleton** from Ridgeback Valley arrives: beat him in the 100 m.
  - Train to level 3 in everything, then win a medal in all five events.
  - The **Grand Finale**: the **Pinecone Pentathlon** against Dash, all five events back to back scored in points.
  - Win and Moss runs a lap of honour, lights the cauldron for the first time in twenty years, and tops the podium (3,000 coins and the Golden Pinecone). Dash becomes a friend.
  - Afterwards: a daily sprint rematch with Dash (100 coins), a daily Pentathlon prize (300), and luck coins at the flame. The cauldron burns every night.
- **Online:**
  - **Race friends** over 100 m: friends near the desk get a few seconds to join and appear in their own lanes.
  - **Team relay**: you and a friend each run a leg, and your combined time has to beat Ridgeback's relay team (24.00 s) to win the Relay cup.
- **Fix (all online mini-games):** your online status now keeps updating while a mini-game window is open, so friends see your live progress in races, relays and jousts (it used to update only after the window closed).
- 8 new badges, a "🏅 Pinecone Games" map waypoint, Gazette headlines, floodlight and flame lighting, and save format **v60** (`S.pg60`) with migration.
- Headless test `s66` covers:
  - The closed desk before the story, every event with bots, the medal story beats, beating Dash, all training to level 5, and the training limit.
  - The full Pentathlon and closing ceremony, the flame gift, the trophy cabinet and medal wearing, and the Dash rematch.
  - Joining an online race, hosting a team relay, and the v59→v60 migration.

## Possible next prompt (Slice 61, optional)
> Continue building Pinecone Prowler in `pinecone-prowler/index.html` (read `ROADMAP.md` first). Add **Slice 61: Moss's Wild West ranch & rodeo**. 1) A dusty frontier town and a run-down ranch in the canyon country that Moss fixes up (barn, corral, windmill, water trough). 2) Horses to adopt, groom and ride around the world as a new mount, with a lasso to round up runaway animals. 3) A rodeo with a bucking-bronco ride, barrel racing and a calf-catching challenge (no animals get hurt). 4) A gentle cattle-drive storyline with a retired cowgirl and a mysterious masked horse thief who turns out to be a lonely kid. 5) Online friends can ride together on cattle drives and race barrels against each other. Keep everything working, save format v61 with migration, and test in a headless browser.
