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

## Code map (`js/`)
| File | Role |
|---|---|
| `data.js` | All content tables: factions, towns, goods, items, troops, traits, perks, abilities |
| `world.js` | Game state, world generation, hourly/daily simulation, economy, faction AI, contracts, rivals |
| `battle.js` | Tactical rules, map generation, enemy AI |
| `battle-ui.js` | Battle rendering and input |
| `overworld.js` | Map rendering, camera, input |
| `events.js` | Camp event cards |
| `ui.js` | HUD, panels, town screens, sheets, aftermath |
| `sprites.js` | Paper-doll figures (swappable helmet/armour/weapon/shield) |
| `main.js` | Boot, save slots, migration, clock, battle aftermath, tutorial |
| `models.js` | 3D paper-doll units, banners |
| `three-world.js` | 3D overworld renderer and camera |
| `three-battle.js` | 3D battle renderer, picking, effects |
| `audio.js` | Preferences and WebAudio sound effects |
