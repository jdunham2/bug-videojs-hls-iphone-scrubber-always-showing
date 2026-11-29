# Ashen Marches — vertical slice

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
| `main.js` | Boot, save/load (localStorage), clock, battle aftermath |
