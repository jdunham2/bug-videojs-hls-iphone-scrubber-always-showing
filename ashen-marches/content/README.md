# Ashen Marches mods

Every file listed in `mods.json` is loaded when the game starts (when it is served over http, not opened as a file).
Invalid entries are skipped and listed under **Settings, Mods**.

## A mod file
```json
{
  "name": "My mod",
  "troops": { "key": { "name": "...", "hp": [40, 50], "melee": [45, 55], "weapon": ["spear"], "look": "bandit" } },
  "factionTroops": { "bandits": [["key", 2]] },
  "events": [ { "id": "...", "title": "...", "text": "... {name} ... {company} ...", "weight": 1, "minDay": 1, "season": "winter",
               "choices": [ { "label": "...", "effects": { "crowns": 0, "food": 0, "mood": 0, "renown": 0, "xp": 0, "rep": { "valcrest": 5 } }, "text": "..." } ] } ],
  "quests": [ { "id": "...", "title": "...", "text": "...", "minLevel": 2, "minDay": 10, "days": 40,
               "stages": [ { "type": "arrive", "town": "nearest|random", "text": "... {town} ..." },
                           { "type": "battle", "band": { "faction": "bandits", "strength": 6, "name": "..." }, "text": "..." } ],
               "reward": { "crowns": 200, "renown": 5, "item": "kettle" }, "done": "..." } ]
}
```
- **Troops** need a name, `hp`, `melee` and weapons that exist in the game (`sword`, `axe`, `spear`, `bow`, `crossbow`, `mace`, ...). Optional: `ranged`, `def`, `resolve`, `armor`, `helmet`, `shield`, `mounted`, `move`, `look` (`bandit`, `valcrest`, `redtide`, `northmen`, ...).
- **factionTroops** adds your troops to a faction's muster (`bandits`, `valcrest`, `guild`, `blackmaw`, `redtide`, `paleflame`, `northmen`, ...), with a weight.
- **Events** become camp event cards. Effects are applied when a choice is picked.
- **Quests** are personal quest chains a mercenary may start: stages run in order; `arrive` marks a town, `battle` places a marked band.
