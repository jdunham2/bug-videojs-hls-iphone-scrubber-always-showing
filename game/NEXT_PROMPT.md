# Next milestone prompt — copy and paste this into Claude

> **Emberfall 1.0** in `game/` (read `game/README.md` and `game/DEPLOY.md`) is a co-op 3D browser action RPG with an authoritative Node server, 25 server tests (`npm test`), a load test and a CI performance budget. It ships as a Docker Compose deploy, an offline-capable PWA, an Electron desktop shell and a static solo Artifact.
>
> **Content so far:**
> - 4 classes with talents, finishers and Paragon.
> - Four acts ending at the Emberlord, plus New Game+.
> - Factions with server-wide territory and faction wars.
> - Pets, mount customisation and a race track.
> - Parties of 8 with roles, revives and loot rules, and the 3-boss Cinder Vault raid.
> - Nightmare tiers, weekly Rift Trials and housing.
> - The Dungeon Architect: player-made dungeons with validation, share codes and ratings.
> - 45 achievements, a tutorial and music stems.
>
> The next milestone is **the first expansion and live service**. Keep everything procedural, keep the server authoritative, keep 60 fps, add tests for every new server feature, and show me screenshots.
>
> 1. **Expansion: Ashes of the Sky.** A new tier of floating isles above the world, reached by a gliding mount: glide physics, updrafts and server-validated flight bounds. Add vertical combat (enemies that dive and knock you off ledges) and a five-quest act with a new companion. Add a fifth class, the **Ember Priest** (a healer/support with a channelled beam, shields and a resurrection), with talents, legendaries and sets.
> 2. **PvP.** Duels anywhere (opt-in) and ranked **arenas** (2v2 and 3v3) with matchmaking, an ELO ladder, normalised gear and anti-snowball rules. Add an opt-in **War Mode** in contested faction sectors where players of opposing pledges can fight. Sync it with the existing faction wars.
> 3. **Player economy.** Gathering nodes in the regions; professions (smithing, alchemy, cooking) with recipes and skill levels; an **auction house** with server-validated listings, fees and price history; and in-game **mail** for sending items and gold between heroes. All of it must be atomic and duplication-proof, with tests that try to break it.
> 4. **Live service.** A server-side **event calendar** (weekend XP, holiday events with themed decorations, a rotating world boss), **seasonal themes** that remix world modifiers and the season track, and a **news panel** in the lobby. Add an admin dashboard tab to schedule events.
> 5. **Scale and operations.** Shard zones across processes, with rooms handed between them and cross-server chat and guilds over a small pub/sub broker. Make Postgres an optional store behind the same DB interface. Add a Prometheus `/metrics` endpoint with Grafana dashboards in the Compose stack, structured logs, and replay-based anti-cheat analysis that flags impossible inputs after the fact.
> 6. **Creators and reach.** A **quest editor** (talk, kill and collect steps with branching dialogue) that shares by code like the Dungeon Architect. Data-only **mods** (JSON packs for items, enemies and dungeons) that the server validates. Three more languages, a touch-first mobile HUD pass, and a full accessibility audit.
>
> Plan in phases, build and test each phase (headless browser plus `npm test`), commit after each phase, and republish the Artifact at the end.
