# emberfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/VonzyCelin/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/VonzyCelin/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Emberfall Tactics is a complete turn-based tactics campaign: six wardens — Bladewarden, Embermage, Longbow Ranger, Tidecleric, Thornlancer and Runesmith, each with two cooldown abilities and a passive — fight ash-wraiths across six hand-made chapters (rout, boss, survive, seize-the-gate, protect-the-lantern-keeper, and the Throne of Ash). Every unit acts once per round in initiative order shown on the turn ribbon; movement is Dijkstra over terrain costs with zone-of-control, attacks show an exact damage/hit/crit/counter forecast before you commit, and flanking, pincers, high ground, forests, ruins, rivers and bridges, ember vents and shrines all matter. Status effects (burn, poison, stun, shield, haste, slow, sunder), counterattacks, crits, knockback, AoE abilities, healer and boss AI that scores every reachable tile, deployment, XP and levels, gold, a camp forge/shop, potions and tonics, three difficulties, casual or permadeath mode, chapter stars and a persistent save round it out. All art is canvas-drawn in code and every sound is synthesized with WebAudio — no assets, no network.

## Play

Open `game/index.html` in a desktop browser — no build step, no network. Or serve it:

```sh
python3 -m http.server 8000 --directory game
# then open http://localhost:8000
```

- Click a warden's blue tiles to move, red tiles show weapon range; click a foe for the damage forecast, then CONFIRM (or click the foe again).
- Ability buttons (or keys 1–2) target orange tiles; Wait (Space), Undo move (U), Potion (P) are always at hand.
- Arrows/WASD move the cursor, Enter confirms, Esc/right-click cancels, Tab inspects the next unit, H help, M mute.
- Between chapters: pick the next node on the campaign map, forge weapons/armor, stock potions, set difficulty and permadeath, then deploy.
- `?seed=...` makes a reproducible campaign; progress saves to localStorage.

## Source layout

- `game/js/state.js` — global state, seeded RNG, save file, helpers
- `game/js/maps.js` — terrain rules, six chapters, objectives, biome palettes
- `game/js/units.js` — six hero classes + abilities, eight foe types incl. bosses, status, shop items
- `game/js/grid.js` — Dijkstra movement, zone-of-control, range bands, line-of-sight, flanking
- `game/js/combat.js` — damage forecast, hit/crit/counter resolution, abilities, status ticks, XP/levels
- `game/js/ai.js` — enemy planning: scores every reachable tile/target, healer and boss AoE logic
- `game/js/campaign.js` — roster, chapter setup, initiative queue, objective checks, shop
- `game/js/render.js` — canvas terrain, unit tokens, HP bars, range overlays, turn-order ribbon
- `game/js/ui.js` — HUD, unit card, forecast panel, combat log, title/campaign/victory/help screens
- `game/js/audio.js` — synthesized WebAudio effects and ember-wind ambience
- `game/js/main.js` — input, frame loop, player actions, deterministic `?shot=` screenshot staging
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
