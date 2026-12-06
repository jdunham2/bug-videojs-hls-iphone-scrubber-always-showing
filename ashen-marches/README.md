# Ashen Marches

A "living world" mercenary tactics game. Open `index.html` in a browser (or serve the folder with any static server). No build step, no dependencies.

## What is in the slice
- **Overworld**: one region, 9 towns, 3 AI factions (House Valcrest, the Gilded Compact, the Blackmaw Clan) plus brigands and direwolves. Time passes while you travel or wait.
- **Living world sim**: factions earn income, raise patrols and warbands, besiege and capture towns, declare war, sign truces and alliances. Brigand camps send raiders after caravans and villages.
- **Reactive economy**: 5 goods with stock-driven prices, caravans and road trade between towns that are not at war. Sacked towns lose output; iron shortages make weapons and armour dearer.
- **Contracts**: procedural notice boards (lairs, bounties, war contracts, supply runs, sealed deliveries).
- **Tactical battles**: 14×10 grid generated from the overworld terrain. Height, trees, mud, flanking, zones of control, stances (riposte, spearwall, shieldwall), morale and fleeing.
- **Aftermath**: XP and levels, perk tree (3 tiers), injuries, permanent scars, permadeath, loot, reputation.
- **Emergent stories**: traits and history tags drive camp event cards with skill checks.
- **Persistent rivals**: named brigand captains who escape or beat you level up and come hunting you later.

## Phase 2
- **3D** (three.js r128, vendored in `vendor/` so it works offline): heightmapped overworld with forests, towns, roads, marching parties and a fog-of-vision shader; 3D battles with raised tiles, shadows, low-poly paper-doll units built from swappable parts, an orbit camera, hit sparks and camera shake. Q/E rotate. Camp menu switches back to the 2D renderer.
- **Battles**: fatigue on every move and ability (heavy gear lowers the cap), greatswords (Split) and halberds (reach 2, Hook pins), Shield Bash, a deployment phase, walled siege maps with gates, garrisons sallying out, rival lieutenants.
- **Skill tree**: 7 perk branches (Soldier, Blades, Axes & maces, Spears & polearms, Bows, Shields, Leadership) in 3 tiers, with branch prerequisites and paid retraining in towns. Reserve bench: hire up to 12, field 8.
- **Living world**: named faction leaders with personalities (ambitious, cautious, treacherous, honourable) that steer diplomacy and can die when a capital falls; conquered towns can rebel; broken factions return as exiled hosts; war contracts to raid enemy supply caravans.
- **Stories**: friendships and grudges between mercs (battle bonuses, grief), 10 new event cards including chains that pay off days later, captured rivals you can hang or recruit.
- **Economy**: wagons for cargo space, workshop stakes for weekly income, renown ranks that raise contract pay and recruit quality.
- **Polish**: synthesized sound effects, a day-one tutorial, 3 save slots, export/import as text or a .json file.

## Phase 3
- **Initiative**: every unit on the field acts in one initiative order (shown as a portrait bar). Light, quick fighters go first; fatigue slows. Wait sends a soldier to the back of the round; Auto lets the company fight itself.
- **The Saltfang Coast**: the map is now 1900 wide. The Ashwall ridge splits it, crossable at one pass (everyone routes through it). Two new factions: the Red Tide Confederacy (pirates) and the Order of the Pale Flame (zealots), 5 towns, a sea along the east and south coasts with merchant ships, corsair piracy, and coastal and ruins battle maps.
- **Aftermath choices**: spare, ransom or execute wounded enemies; ransomed officers can return as named faction rivals who hunt you.
- **Smuggling**: black lotus bought in pirate ports sells high elsewhere; patrols search wagons (bribe, bluff, hand over or fight).
- **3D**: day/night cycle and weather on the overworld (rain slows travel, fog and night shorten sight), sea and ships, ruins, animated siege engines, tumbling deaths with knock-back, a free battle camera (WASD, right-drag to tilt), and a performance mode (on by default on phones).
- **Long-term goals**: buy and rebuild Greywatch keep (walls, barracks, training yard, smithy), raise your own banner, storm towns and rule them for taxes.
- **Day-150 crisis**: either the Ashen Horde (factions forced into truce, hosts sacking towns) or the Grey Plague (spreading infection, plague pits to burn).

## Phase 4
- **Ruling your realm**: towns you own get a Rule tab: tax level against loyalty, walls / market / temple, and a mercenary castellan whose traits change the town. Your towns can revolt, and you get an alert (with "ride to the rescue") when one is besieged.
- **Diplomacy for the player**: once your banner flies, propose truces and alliances, demand or pay tribute, declare war, and marry a noble-born mercenary into a faction. Allied factions join your wars and their nearby troops join your battles. Free companies can be hired in big towns.
- **Deeper battles**: a morale bar per unit (losses, hits and being surrounded drain it; kills and rallies restore it; enemies break, your soldiers can panic); mounted lancers and outriders with charges (spears punish them, trees slow them); closed gates and a battering ram when you storm a town; objectives (hold the hill 5 rounds, kill the standard-bearer, get an ambushed wagon away); battle barks in speech bubbles.
- **Character arcs**: personal quests (a deserter's old captain, a noble's inheritance, a monk's relic, the white stag, an old debt), retirement for veterans, and a hall of legends.
- **Presentation**: procedural music for travel, towns and battle; a replayable chronicle of the campaign's wars on a map; an orbitable 3D view of each settlement you enter.
- **Onboarding**: Forgiving / Standard / Iron-man difficulty, a guided first battle, and two easy bandit bands near the start.

## Phase 5
- **Campaign arc**: three ambitions in a Goals tab: unite the Marches (8 towns), power behind the thrones (allied with every surviving faction), or end the crisis (3 victories against it, then build the Ashwall Gate or the Saint's Hospice). Each ending writes an epilogue from your company's real history.
- **Siege defence**: defend your own towns from the walls. Ramparts give defenders height (+12 to hit, -12 to be hit); attackers raise ladders or bring a ram against the gates; your garrison fights alongside you.
- **Loot quality and crafting**: crude, standard, fine and masterwork gear (damage, hit, armour, value); rivals drop named unique weapons with bonuses; the Greywatch smithy forges gear from iron and timber and reforges items up a tier. Fine and masterwork gear shows trim and sheen on the 3D figures.
- **Living people**: mayors, guildmasters and priests in every town, each with a temperament. Gift, bribe, threaten or ask them for work; at 50 opinion they grant cheaper food, cheaper gear or free rest. Fame and infamy start where you act and spread along the roads.
- **Smarter AI**: battle AI focuses fire on the wounded and engaged, guards its archers, uses hills and trees, pulls back badly hurt soldiers, and retreats when beaten. Factions send relief forces to threatened towns, and strong armies press on to the next town after a capture.
- **Polish**: settings for battle speed (normal, fast, instant), text size, a colour-blind faction palette and key rebinding; an in-game encyclopedia; performance mode now caps rendering at 30 fps and trims distant animation.

## Phase 6
- **Battle depth**: multi-level maps on hills and mountains (cliffs block movement, stairs connect levels, height adds range and +10 to hit per level and blocks line of sight); destructible cover (crates, carts, fences: -20 to hit through, smash them to rubble); fire arrows and fire that spreads through forest and grass, burns units and leaves ash; night battles where you only see enemies near your soldiers or torches; rain (-10 to ranged, no fire spread) and fog (bows reach 4 tiles, short sight).
- **Rival archetypes**: bandit rivals can be a Poisoner (poison for three rounds), Duellist (always ripostes, hard to hit), Beast-Tamer (brings direwolves), Engineer (fire pots) or Hedge-Witch (hexes your soldiers, heals her own).
- **Content**: 20 new camp events tied to notables, fame, infamy, your towns and keep, the weather and the crisis; two three-stage quest chains ("Broken oath": a dead comrade, a turncoat's band, then hang him or take him in for the bounty; "The drowned map": a ruined tomb, coastal wreckers, then the hoard).
- **Economy**: town industries (watermill, sawmill, smelter, brewery, salt pans) change what a town makes, built by you in your towns and by AI lords where prices are high; your own caravans buy here and sell there, travel the roads on their own and can be plundered; 30-day price sparklines in every market.
- **Faction personality** (shown in the World tab): Valcrest calls lancer-heavy knightly vassals, the Compact buys mercenary companies with gold, Blackmaw builds blood fury with every victory (up to +25% strength, broken by beating them), the Red Tide lands raiding parties on coastal towns, and the Pale Flame spreads faith along the roads until towns convert without a siege.
- **Presentation**: a camera fly-over of both armies to open every 3D battle; portraits rendered from the 3D models; a banner editor (colour and sigil shown on the map, your towns, your keep, your battle standard and tabards); photo mode for the map and battles.
- **Robustness**: `tests.html` runs three world simulations, six auto-played battles and the save checks in the browser and reports pass or fail. Saves are validated and repaired on load, every save keeps the previous one as a backup, and a damaged slot is restored from its backup.

## Phase 7
- **Balance and endgame**: rich factions spend their treasuries on garrisons and loyalty instead of hoarding; Red Tide towns resist conversion and Pale Flame towns draw free zealots, so all five houses survive long campaigns; Blackmaw fury cools faster when high. After the crisis (or day 200), any power holding 6 or more towns faces a usurper coalition of the others, the player included, with coalition hosts marching every two weeks for up to 70 days. Losing the whole company now ends the campaign with an epilogue.
- **Company life**: make camp once a day on the road (post sentries who spot nearby bands and prevent ambushes, have a veteran train a recruit, cook stew or break out the ale, tend the wounded) and a relationships web showing friendships, rivalries, castellans and marriages.
- **Tactical variety**: river crossings (water with a bridge and fords; waders are easier to hit), burning villages (houses burn and collapse into rubble), mountain passes (cliffs and a two-tile choke with ledges); ambushes when bands catch you without sentries (half the enemy hides and strikes with +15 when you come close); reinforcement waves for big battles, and soldiers beyond the eight who deploy arrive as stragglers.
- **Trade and intrigue**: contracts to escort a caravan flying your banner (attackers must go through you while you ride close), silence a Pale Flame preacher (faith falls in nearby towns), and break Valcrest vassal hosts or rout Compact hired companies. Agents placed in towns report garrisons, prices, notice boards and faith, and mark hostile bands nearby.
- **Presentation**: four seasons (60 days each); winter snow whitens the 3D and 2D maps, slows travel, halves grain and turns battlefields to snow. A map legend toggles trade, war and faith layers; caravans and ships leave animated trails. A campaign summary with charts (crowns, renown, company size, who held the Marches) is in the Goals tab, epilogues and the game-over screen.
- **Robustness**: tests.html adds the new battlefields, both quest chains in every branch, economy health checks (no permanently starving town, prices in range), camp, spies, escorts, preachers, seasons, the coalition, game over, and a 2D/3D render check. A latent hang when 11+ enemies deployed on a 10-row map is fixed.

## Phase 8
- **Faction health**: Blackmaw earns plunder from its victories and the Pale Flame tithes from wavering towns. A house down to its last town fights a last stand (walls, a garrison of 16, loyalist coin, and a loyalist host every few weeks to retake its old seats); exiled houses return stronger. No house went extinct in nine 300-day runs. tests.html fails if any house dies out in more than one of three runs.
- **Player kingdom**: governor decrees per town (militia draft, festivals, tariffs); a royal council of veterans (marshal, steward, spymaster, chaplain) with realm-wide bonuses; a captain who gives +5 resolve when fighting, and succession when the captain dies (the company chooses an heir from the top candidates).
- **Naval play**: buy a cog in any coastal town, sail the coast between harbours (about 15 map units an hour, no patrol searches), corsairs and pirates who board you at sea (deck battles: two ships, boarding planks, masts), hull damage and repairs, and contraband that sells for 40% more when landed by sea.
- **Battle tools**: facing arcs (+10 to hit from behind, +5 from the side) with a facing marker under each unit and orange rear-arc tiles in your move range; a six-turn timeline with predicted next-round order; Undo for a plain move (not after free strikes or ambushes); a turn-by-turn replay from the aftermath screen.
- **World events**: a red comet, a royal wedding that allies two houses, the Ashwyrm (a dragon that burns towns, breathes fire in battle and carries a 900-crown bounty), and a peasant revolt that spreads along the roads and can hand towns to other houses. Each comes with a choice for the company.
- **Robustness and performance**: a 600-day soak test (daily tick under 40 ms on average, save under 400 KB, still valid) and a map frame-time check with every layer on; map layers cull off-screen caravans and routes before projecting them.

## Phase 9
- **Late game**: in year three (day 480) the Skarn Reavers, a new invader faction, sail in from the northern sea. Four fleets of longships, the last led by their jarl, follow sea lanes, land on the coast and march inland. Catch them at sea with your ship for a deck battle, or fight them ashore. Legendary items come in three sets (Ashwyrm Regalia, Tidewarden Gear, Jarl's Hoard) with bonuses for two and three pieces. A veteran (level 6 or 20 battles) can found a minor house as your vassal in one of your towns: +12 crowns a day in tribute, a garrison that grows to 12, steady loyalty.
- **AI houses use the newer systems**: they buy warships and send war fleets to raid enemy harbours; at war they build smelters and sawmills; each house seats a council (a marshal adds strength to war bands, a steward adds 10% income, a spymaster hunts your agents). Counter-intelligence: agents can be hanged or turned, and a turned agent sends false garrison numbers until your own spymaster unmasks them. The World tab lists every house's council.
- **Battle variety**: the weather can turn once a battle (rain sets in and douses fires, fog rolls in, or the sky clears), in 2D and 3D. A **Torch** action sets bridges, boarding planks, masts, houses and barricades alight; bridges and planks collapse into the water, burning masts fall across the deck, and fire spreads over ships. Towns with a garrison of 6 or more fall in two stages: break the wall, then fight through the burning streets. A captain who is cornered (badly hurt with two foes adjacent, or the last of the company standing) makes a last stand.
- **Companions and story**: friends and rivals talk by the camp fire (ten scenes, with choices that move bonds, mood and experience). The epilogue gives every surviving veteran a personal ending, and remembers founded houses and the invasion. Three new quest chains: the Wyrmbane (forge a dragon-killing spear and slay the Ashwyrm), the blacksmith's rising (back the revolt or sell it out), and the Gull-Queen's charts (beat her old crew and raise her wreck for a Tidewarden piece).
- **Accessibility and UX**: full keyboard play. On the map, arrow keys march, `[` and `]` pick a town, `C` travels there and `H` describes the surroundings. In battle, arrow keys move a grid cursor, `C` acts on it, `T` torches, `U` undoes and `H` describes the battle. All of these can be rebound. Screen readers get a live region that reads the battle log, tile descriptions (terrain, unit, health, hit chance, flank) and map summaries, and the map and battle canvases carry up-to-date labels. First-time tips explain ships, the council, camp, the battle tools, vassal houses and the invasion (switchable in Settings). After three or more days of travel, a digest lists what changed: towns that changed hands, wars and peace, deaths and recruits, world events, treasury and price moves.
- **Robustness**: `Sim.run(seed, days)` runs a seeded, synchronous simulation and returns a fingerprint, so the same seed always gives the same world. `tests-baseline.json` stores fingerprints for three seeds; tests.html fails when they change, and prints the new baseline to paste in if the change was intended. Saves carry a format version (`sv`, now 9). Every older format upgrades step by step, and the load message lists what was upgraded. A save from a newer build is refused with a clear message instead of crashing.

## Phase 10
- **Invasion depth**: the Reavers now send six fleets, every 14–20 days. After the second, the jarl lands and builds a beachhead that sends out war bands and grows stronger. Storming it is a three-stage battle (palisade, camp, then the jarl's longship) that breaks the invasion; the great houses may also storm it after it has stood 45 days. Reaver-held towns raid their neighbours along the roads. You can pay the jarl danegeld for 60 days of peace (World tab), and the houses sometimes buy him off too.
- **Diplomacy**: a Diplomacy screen (World tab) shows each house's leader, standing, trust in you, treaties and memory, plus the state of every pair of houses and recent changes. Under your own banner you can propose treaties with terms:
  - a non-aggression pact for 30, 60 or 90 days;
  - tribute either way, at a chosen amount for a fixed term;
  - a town swap (the screen shows what each town is worth);
  - a trade pact (+10% taxes for 90 days);
  - a marriage alliance.

  The odds are shown before you propose. Keeping your word raises trust when a treaty expires. Attacking a house's troops or declaring war during a pact breaks it: that house's trust falls by 35, every other house hears of it, and all of it shows in their memory and lowers your odds. A treacherous lord who grows strong may tear up a pact. Houses that distrust you declare war more readily.
- **Company management**: save a deployment formation for each kind of battle (open field, assaults, defending walls, boarding actions), and it is applied the next time. Save two gear loadouts for the whole company and swap between them. A quartermaster (3 crowns a day) buys food up to a chosen number of days and repairs the ship in every friendly town. At level 8 a veteran can specialise:
  - **Champion**: +10 melee, resolve and hitpoints.
  - **Tactician**: a deeper deployment zone and +8 initiative.
  - **Quartermaster**: 15% less food, 5% lower wages, and free quartermaster duties.
  - **Surgeon**: fallen soldiers are 40% less likely to die.
- **Living towns**: towns grow new houses on their outskirts as they prosper and fall into ruin below prosperity 18, on both maps. Every 60 days each town elects a reeve from its notables and a challenger. Each reeve's temperament has a lasting effect, and you can back a candidate for 120 crowns. Market fairs and harvest festivals are announced ahead and can be attended: rare goods, a tourney, drinking with the townsfolk, alms. Every town has a three-part local story (a wolf pack, the brigand chief behind it, then his brothers' revenge raid), started from the town screen.
- **Presentation**: rain turns to snow in deep winter. Drifting fog banks and snowfall appear on the 2D and 3D maps, and towns light up at night. In battle, torching bursts into flame, soldiers hop across boarding planks, and a cornered captain gets a pulsing gold ring. The battle music speeds up as the fight swings either way, drops in key and adds drums when you are losing, and adds a high line when you are winning.
- **Quality**:
  - **Phone battle camera**: it now finds the closest view that keeps every corner of the grid on screen, so the left and right columns are no longer cut off.
  - **Frame time**: a frame-time HUD (Settings, Help) shows fps and the median and 95th-percentile frame time. If the 3D view stays slower than 40 ms a frame, it lowers its resolution in steps and says so. On an emulated phone with a 6× slower CPU, the 3D map rose from 20 to 30 fps.
  - **Play-through bot**: `Bot.run(seed, days)` plays a whole campaign by itself and fingerprints the result. It buys food, hires, trades, takes and turns in bounties, hunts weak bands, flees strong ones, and resolves fights with a quick resolver through the real aftermath code.
  - **Stalemates**: a battle that stalls past round 60 (usually a wall nobody can break) ends with the company falling back.
  - **Baselines**: `tests-baseline.json` now also holds the bot's fingerprint. When the simulation changes on purpose, use the bench's "Download new baseline" link or run `node tools/update-baseline.js` against a local server.
  - **Save format**: now 10.

## Phase 11
- **Campaign arcs**:
  - **War of succession:** after year four (day 961) a great house's ruler dies with only a child heir. A pretender claims the throne, backed by a rival house that goes to war for them. You choose a side, and your victories over either side's troops count. The pretender wins by taking three towns; otherwise the heir is crowned after 60 days. The winner changes the house's ruler and alliances, and backing the winner makes you a kingmaker.
  - **Kingmaker ambition:** back the winner, then hold three alliances at once.
  - **Legacy in the epilogue:** the ending names a legacy from your diplomacy record: Oathbreaker, Kingmaker, Peacemaker, Merchant princes, Lone wolves or Honest sellswords.
  - **New game plus:** from any epilogue, choose a veteran to carry forward. They join your next company at level 6 with their traits, perks and gear.
- **Smarter AI**:
  - **Campaigns:** houses plan a chain of up to three neighbouring enemy towns and march from one to the next.
  - **Trust between houses:** it rises with kept pacts and long alliances, and falls when a house tears up a pact. Alliances end when trust collapses, and houses that trust each other ally against whoever grows to five towns.
  - **House treaties:** houses sign pacts with each other (war-weary sides make peace and the weaker pays) and trade pacts (more income), and treacherous lords break pacts. All of it shows on the Diplomacy screen.
  - **Fight or flee:** bands run from much stronger enemies, using the same rule as the play-through bot (war bands only from far stronger ones).
- **Deeper battles**:
  - **Morale cascades:** a soldier who breaks frightens those within two tiles, and the shakiest run too. Every death lowers nearby morale, and a fallen leader lowers it more.
  - **Lance charges:** mounted lances and spears charging three or more tiles over open ground get +5 to hit and +30% damage on top of the normal charge bonus.
  - **Siege engines:** at camp, build scaling ladders (up to three), a mangonel (a stone at the strongest defender each round for six rounds) and an iron-shod ram (220 hitpoints). They are used up in the next assault.
  - **Real terrain:** open-field battle maps take their shape from the real terrain around the fight (forest, marsh, hills, rocks, roads, water). Both deployment zones stay clear and the two sides are never cut off from each other.
  - **Stalemates:** they still end at round 60.
- **Social layer**:
  - **Marriage:** close friends (bond 70+) may marry and fight better side by side.
  - **Children:** couples can have children, who join the company 300 days later as recruits. They inherit their parents' traits, friendships and grudges, and feuds between families pass to the next generation.
  - **Retiring to a town:** a veteran can retire to one of your towns, where they become an "old soldier" notable who steadies loyalty and grows the garrison.
  - **Families panel:** the Company tab lists marriages, children and feuds.
- **Player tools**:
  - **Journal:** the company journal writes a chapter every ten days (Chronicle tab), and older chapters fold into summaries.
  - **Scenario codes:** a code like `AM-4BWTUD-S` rebuilds the same world and difficulty for a friend; enter it on the new-game screen, and find your own in the Camp menu.
  - **Mods:** `content/` holds mods (see `content/README.md`): new troops, troops added to a faction's muster, camp events with effects, and quest chains. Broken mods are refused and listed under Settings, Mods; an example mod is included.
  - **Help:** in-game help for every screen (the ? button, F1 or ?).
- **Quality**:
  - **Bot survival:** the bot now survives 300 days on 4 of 10 seeds, up from 3. A ten-seed survey in the tests reports survivors and paid bounties. It found a real balance problem: 16 of 36 bounties were voided because an AI band killed the target first. Bounty targets are now left for whoever holds the contract, which roughly doubled paid bounties.
  - **Frame budgets:** `tools/perf-budget.js` checks frame time on an emulated phone with a 6× slower CPU. All budgets are met: 2D map 17 ms and battle 33 ms; 3D performance-mode map and battle 17 ms.
  - **Full-quality 3D on phones:** no antialiasing, pixel ratio capped at 1.5, and cheaper 1024-pixel shadows. On the slow phone the full-quality battle went from about 9 fps to 30.
  - **Save diet:** towns far from the company keep no recruit lists (they are drawn on your visit), and old timeline, history and diplomacy entries are thinned. A day-1000 save went from 174 KB to 128 KB.
  - **Save format:** now 11.

## Phase 12
- **Economy rebalance**:
  - **First-month patron:** the nearest great house retains the company for its first month: 45 crowns a week and a first job (a small brigand band near its town, 190 crowns).
  - **Cheaper wages while unknown:** wages are 75% while the company is unknown and 88% while it is known; full wages from respected on.
  - **Contract pay scales with distance and danger:** the same bounty pays about 100 close by against a weak band and over 300 far away against a strong one.
  - **Result:** the bot keeps its company for 300 days on 10 of 10 seeds in the browser and 28 of 30 in Node (it was 4 of 10). Its crowns at day 300 range from a few hundred to about 5,000, so the late game is not a walkover. The survey in the tests now fails below 8 of 10.
  - **Bugs found on the way:** fleeing bands could run off the edge of the map, so a chased band could never be caught. Movement is now clamped to the world, and a band chased for half a day turns at bay.
- **Living factions** (`court.js`):
  - **Ambitions:** each house leader has one: conquest (covets a named town and plans campaigns for it), wealth (peace and a fuller treasury), glory (pays 20% more for war contracts) or revenge on a rival house.
  - **Grudges against named mercenaries:** a mercenary who keeps cutting down a house's soldiers earns its leader's hatred and a price on their head. Hunters ride out after them, and the hunt is called off after two failed bands.
  - **Court intrigue:** assassinations by distrustful enemies, scandals that drain the treasury and anger towns, and unhappy towns that open their gates to the enemy they trust more.
  - **Minor houses:** each great house has bannermen in its smaller towns, and your vassal houses count too. Their loyalty drifts with their liege's fortunes, honour and wages. Disloyal ones go over to the enemy, taking their town. Feast your own vassals (150 crowns) to keep them loyal.
  - **Display:** all of this shows under "The courts" on the Diplomacy screen.
- **Battle AI** (`battle-ai.js`):
  - **Formations:** enemy commanders draw up before the fight: heavy foot in front, archers behind, riders on the wings.
  - **Focus fire:** enemies go after the wounded and the isolated.
  - **Regrouping:** once a fight turns, the enemy sounds a horn and falls back for a round to steady.
  - **Terrain:** enemies seek high ground and cover as they advance.
  - **Enemy siege engines:** a host of 10 or more attacking your walls brings a mangonel that shells your defenders for five rounds.
  - **Advisor:** the Advise button (or V) marks the acting soldier's best move and target and explains why.
- **World variety** (`layouts.js`): the new-game screen offers four lands, and scenario codes carry the land (`AM-XXXX-S-A`). Each new land has its own town names and trade routes:
  - **The Shattered Isles:** an archipelago joined by ferry lanes.
  - **The Long Valley:** a great river crossed at bridges and fords, with a river road along each bank.
  - **The High Kingdom:** mountains everywhere, towns in the valleys, few roads.
- **Presentation** (`cinema.js`):
  - **Cinematic camera:** a letterboxed camera flies to big moments (a town falling near you or taken by you, a ruler crowned, the jarl slain), then hands control back. It can be skipped, and turned off in Settings.
  - **Ageing portraits:** mercenaries age a year every 240 days, their hair greys and lines appear, and the age is shown on their sheet.
  - **Faction music:** each house adds its own motif to the travel music in its lands.
- **Quality**:
  - **Full-campaign bot:** `Bot.campaign(seed, days)` plays toward an ending. It buys and builds the keep, raises its banner and courts every house. It reaches an ending on only a few seeds, and most of its campaigns go broke between day 200 and day 1,000. That is the main balance finding for the next phase.
  - **Balance report:** `tools/balance-report.js` runs 50 seeded bot games across all four lands and all crises, plus campaign runs, and writes `reports/balance-report.json`.
  - **Mod validator:** `tools/validate-mod.js` checks mods with the game's own rules plus stricter ones (references, effect keys, stage fields, ranges).
  - **Real saves from every phase:** `tests/saves/` holds saves written by the real phase 1 to 11 builds, and the tests load, upgrade and run each one.
  - **Fixes:**
    - Two functions were silently overriding others. Phase 11's campaign tracker had replaced the houses' relief armies for besieged towns; this phase's leader ambitions had replaced the campaign endings check. Both are fixed.
    - Starting a second game in one session left the previous world's 3D town labels on the map.
  - **Save format:** now 12.

## Phase 13
- **Mid-game economy**: the phase 12 campaign bot showed long campaigns going broke between day 200 and day 1,000.
  - **Keep income:** the keep now earns tolls and rents, more with every upgrade and with renown.
  - **Keep upkeep:** 40% for its first 60 days.
  - **Contract pay:** rises up to 40% with renown.
  - **War loans:** bankers lend up to 1,500 crowns at 4% a week for 90 days. An overdue loan costs standing and fame. Borrow and repay from the Company tab.
  - **Result:** the campaign bot now reaches an ending on 15 of 24 seeds within 1,500 days (9 of seeds 1 to 12, 6 of seeds 2000 to 2011). It was 1 of 12.
  - **Early game unchanged in difficulty:** the 300-day survival bot keeps 29 of 30 seeds alive, with median crowns at day 300 of about 2,100 (down from about 2,600).
- **Deeper courts**:
  - **House weddings:** friendly houses that trust each other wed into alliance.
  - **Regencies:** a child heir (after a succession war or an assassination) rules through a regent and council for 240 days. The regency sues for peace, and an ambitious regent of a losing house may seize the throne.
  - **Agents at court:** plant one (220 crowns), then stir up intrigue (a scandal; towns and bannermen grumble) or foil plots (no assassination or scandal there for a season). Agents can be caught.
  - **Petitions:** a disloyal minor house can ask you to arm its revolt. It then declares for you (or your liege's enemy), or you can betray it to its liege.
- **Battle depth**:
  - **Weather and night:** in fog or at night enemy archers close to two tiles, in rain to three, and riders wait out the first two rounds at night.
  - **Fortifications:** before an open-field fight you choose to start, dig three or four stakes or trenches on your own ground (Dig in, during deployment). Stakes stop riders and cut whoever walks through; a trench gives −10 to hit the soldier in it, −15 against arrows.
  - **Reinforcements by road:** a band of the same side within about 110 paces on the real map marches to the fight and leaves the map when it arrives.
  - **After-action review:** the aftermath shows how often you followed the advisor, and the turns where you did not.
- **World variety**:
  - **A land unknown:** scenario code letter X draws a new land from the seed, with towns moved, new names, lakes and new hills.
  - **Seasons per land:** the Long Valley's river freezes in winter (cross anywhere; drawn as ice), autumn and winter storms close the Shattered Isles' ferry lanes for days, and winter snow closes the High Kingdom's passes.
  - **Local brigands and events:** each land has its own brigands (wreckers, fen archers, crag clansmen) and its own camp events.
- **Presentation**:
  - **The book:** the chronicle is a book you page through (Chronicle tab), each chapter illustrated from what happened in it.
  - **Narration:** cinematic moments are narrated in captions typed under the scene.
  - **Captions only:** a mode (Settings, and the default with reduced motion) shows the moment without the camera flight.
  - **Transcript:** every moment is kept as text under "Great moments" in the Chronicle, even with cinematics off.
  - **History reel:** the Chronicle of wars now shades every house's territory, plays at 1, 4 or 15 days a beat, shows season and year, rings towns that change hands, and works on every land.
- **Quality**:
  - **2D battles:** they draw their ground from a cached layer. On a 6× slower phone the median frame went from 50 ms to 17–33 ms, and its budget is now 40 ms.
  - **Long soak:** `tools/soak.js` runs a 3,000-day world. The save validates throughout and grows from 125 KB to 168 KB.
  - **Balance trend:** `tools/balance-report.js` now keeps a trend over phases in `reports/balance-history.json`.
  - **Fuzz tests:** 150 randomly damaged saves and 300 random mods per run must be refused or repaired, never crash, and a healthy save must never be reported as repaired. The fuzzing found and fixed about twenty crashes. The save validator now checks every field against a template world, and the road loops tolerate missing towns.
  - **Fixes:**
    - Scenario codes now accept the new land letter.
    - The history reel's delayed first draw no longer errors after its window is closed.
    - Knights are no longer named "Ser Ser".
    - The 3D map and 3D battles freed nothing when rebuilt, so every new game, load or battle leaked the previous scene's GPU memory (the test page crashed after enough of them). Old scenes are now disposed.
    - Loading trusted the road shapes stored in the save; they are now always rebuilt from the roads.
    - Shape repair now runs after an old save is upgraded. Run first, it made old saves look current, and they skipped their migrations (a phase 1 save lost five towns).
    - A late setup message could arrive after an online duel ended and touch the closed battle.
    - House weddings are rarer, happen only in peacetime, and a house marries once: as first written, their alliances made houses die out more often.
  - **Save format:** now 13.

## Online duels
- **What it is:** two captains who have the published game open at the same time can fight each other. The Duel button (top bar) opens a lobby of everyone online, with their company's size and strength. Challenge one, and they get an invitation to accept or decline.
- **The battle:** both companies fight a live tactical battle on a random field. Each captain commands their own soldiers when their turn comes in the initiative order, with the usual moves, abilities, Wait and Hold, and the advisor. Retreat yields the duel. Each side sees its own company on the left.
- **Friendly:** nobody dies, wounds heal afterwards, and the result goes in the company log and, where the page has shared storage, on a board of recent duels in the lobby.
- **How it works** (`js/online.js`): the challenger's game hosts and runs the real battle engine, with the opponent's company as the enemy side. On an opponent's turn it waits for their orders instead of the AI. The opponent's game shows a mirror and sends only orders, and the host streams the complete state after every change. Messages can be lost, so snapshots are absolute, the host repeats them on a heartbeat, orders carry sequence numbers, and a player who leaves forfeits after a minute.
- **Where it works:** it uses the claude.ai page's live room (and its shared database for the board), so duels work on the published artifact for people it is shared with. Elsewhere the Duel button stays hidden.
- **Testing:** `index.html?mockroom=<name>` joins tabs of one browser through a local loopback room. tests.html plays a whole duel between two copies of the game this way.
- **Fixes found on the way:** walking and attack animations waited on animation frames, which stop in a hidden tab, so a host who switched tabs would have frozen the duel. They now finish when the tab is hidden.

## Code map (`js/`)
| File | Role |
|---|---|
| `data.js` | All content tables: factions, towns, goods, items, troops, traits, perks, abilities |
| `world.js` | Game state, world generation, hourly/daily simulation, economy, faction AI, contracts, rivals |
| `items.js` | Gear quality, unique items, crafting and reforging |
| `notables.js` | Town notables, fame and infamy spreading along roads |
| `ambition.js` | Ambitions, endings and epilogues |
| `settings.js` | Settings, key bindings, colour-blind palette, encyclopedia |
| `realm.js` | Town rule, castellans, player diplomacy, marriage, hired companies, siege alerts |
| `quests.js` | Personal quests, retirement, hall of legends |
| `timeline.js` | War chronicle snapshots and the replay map |
| `music.js` | Procedural WebAudio music |
| `town3d.js` | 3D settlement view in the town screen |
| `world-east.js` | Ridge and pass routing, sea trade, weather and daylight, contraband, keep, banner, crisis, save migration |
| `battle.js` | Tactical rules, map generation, enemy AI |
| `battle-ui.js` | Battle rendering and input |
| `overworld.js` | Map rendering, camera, input |
| `events.js` | Camp event cards |
| `content.js` | Phase 6 camp events and three-stage quest chains |
| `economy.js` | Town industries, player caravans, price history and sparklines |
| `factions.js` | Unique faction mechanics (vassals, mercenaries, fury, sea raids, conversion) |
| `presentation.js` | Banner editor and sigils, 3D portraits, photo mode |
| `robust.js` | Save validation and repair, backup rotation, save-format versions and upgrades, seeded deterministic simulations |
| `endgame.js` | Treasury spending, usurper coalition, wipe-out ending, campaign history |
| `camp.js` | Camp screen and the relationships web |
| `intrigue.js` | Escort, preacher and vassal contracts; spies |
| `world-view.js` | Seasons and snow, map layers and trails, campaign summary charts, battle replay |
| `kingdom.js` | Governor decrees, royal council, captain and succession |
| `naval.js` | Ships, voyages, corsairs and deck battles, smuggling by sea |
| `worldevents.js` | Comet, royal wedding, the dragon, the spreading revolt |
| `lategame.js` | The Reaver invasion by sea, fleets, AI councils, counter-intelligence, legendary sets, vassal houses |
| `story.js` | Campfire conversations, personal endings, the dragon, revolt and sea quest chains |
| `access.js` | Keyboard play, screen-reader descriptions, first-time tips, the travel digest |
| `diplomacy.js` | Treaties with terms, trust and memory, the diplomacy screen |
| `company.js` | Specialisations, formations, loadouts, the quartermaster |
| `towns.js` | Town growth and ruin, elections and reeves, fairs and festivals, local stories |
| `fx.js` | Map weather (snow, fog banks), battle animations, battle-momentum music |
| `bot.js` | The seeded play-through bot and the frame-time HUD with adaptive 3D resolution |
| `arcs.js` | The war of succession, legacy endings, new game plus, scenario codes |
| `ai.js` | House campaigns, trust between houses, house treaties and coalitions, the shared fight-or-flee rule |
| `social.js` | Marriages, children, inherited feuds, retiring to a town |
| `tools.js` | The journal, in-game help, the mod loader, the save diet |
| `balance.js` | Contract pay scaling, wage factor, the first-month patron |
| `court.js` | Leader ambitions and grudges, court intrigue, minor houses |
| `battle-ai.js` | Enemy formations, regrouping, enemy siege engines, the advisor |
| `layouts.js` | The four lands: terrain, town sets and trade routes |
| `cinema.js` | Cinematic camera, ageing portraits, faction music layer |
| `book.js` | The chronicle book, cinematic narration and transcripts |
| `../tools/soak.js` | 3,000-day soak in Node |
| `online.js` | Online duels: lobby, challenges, host-run battles mirrored to the opponent, recent duels |
| `../tools/balance-report.js` | Balance report from 50 seeded bot games |
| `../tools/validate-mod.js` | Mod validator command line |
| `../tools/node-files.txt` | Script list for headless Node runs |
| `../tests/saves/` | Real saves written by every earlier phase |
| `../tools/update-baseline.js` | Regenerates `tests-baseline.json` in headless Chromium |
| `../tools/perf-budget.js` | Frame-time budgets on an emulated slow phone |
| `../content/` | Mods: `mods.json`, an example mod and the format guide |
| `ui.js` | HUD, panels, town screens, sheets, aftermath |
| `sprites.js` | Paper-doll figures (swappable helmet/armour/weapon/shield) |
| `main.js` | Boot, save slots, migration, clock, battle aftermath, tutorial |
| `models.js` | 3D paper-doll units, banners |
| `three-world.js` | 3D overworld renderer and camera |
| `three-battle.js` | 3D battle renderer, picking, effects |
| `audio.js` | Preferences and WebAudio sound effects |
