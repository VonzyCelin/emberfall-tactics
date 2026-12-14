# emberfall-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/VonzyCelin/emberfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/VonzyCelin/emberfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

Emberfall Tactics is a complete turn-based tactics game with **four modes**: an eight-chapter **Campaign** (rout, boss, survive, seize-the-gate, protect-the-lantern-keeper, the Throne of Ash, and a two-chapter epilogue: the Ember Court and the Pyre of the Matriarch), a **Daily Seed** battle (one seeded fight per calendar day, same for everyone, with two rotating mutators like Swift Wraiths or Rich Spoils and a stored best score), an **Endless Skirmish** (escalating reinforcement waves, mid-wave reinforcements, a boss every fifth wave, score chase), and a quick random **Skirmish**. Six wardens — Bladewarden, Embermage, Longbow Ranger, Tidecleric, Thornlancer and Runesmith, each with two cooldown abilities and a passive — fight eleven kinds of ash-wraiths — including fast Ash Riders, range-4 Pyre Archers and three bosses (Sister Vex, the Ashen King, the Cinder Matriarch). **Win any battle and draft 1 of 3 relics** from a vault of twelve (Emberheart +2 ATK, Linked Banner, Aegis Banner, Hawkeye Lens, Swiftwind Boots +1 MOV, Frost Sigil Slow-on-hit, Vampire Fang lifesteal, Dawn Chalice, Gilded Idol, Storm Banner +2 SPD, Ironwood Heart +6 max HP, Executioner's Seal +4 ATK vs wounded foes): every relic effect is live in the exact damage/hit/crit/counter forecast shown before you commit. Every unit acts once per round in initiative order shown on the turn ribbon; movement is Dijkstra over terrain costs with zone-of-control, and flanking, pincers, high ground, forests, ruins, rivers and bridges, ember vents and shrines all matter. Status effects (burn, poison, stun, shield, haste, slow, sunder), counterattacks, crits, knockback, AoE abilities, healer and boss AI that scores every reachable tile, deployment, XP and levels, gold, a camp forge/shop, potions and tonics, three difficulties, casual or permadeath mode, chapter stars and a persistent save (roster, relics, best Endless wave, daily best scores) round it out. All art is canvas-drawn in code and every sound is synthesized with WebAudio — no assets, no network.

**Suggested resubmit title:** Emberfall Tactics — 8-chapter campaign + Daily Seed, Endless waves & 12-relic drafts: 6 wardens, 11 foe kinds, 3 bosses, terrain/flanking, exact damage forecasts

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
- Win a battle to draft 1 of 3 relics (also every 3rd Endless wave); relics persist and stack across all modes.
- From the title or camp: 📅 Daily Seed (today's seeded battle + 2 mutators), ♾ Endless Skirmish (waves + boss every 5th), ⚔ Skirmish (quick random rout).
- `?seed=...` makes a reproducible campaign; progress saves to localStorage.

## Source layout

- `game/js/state.js` — global state, seeded RNG, save file, helpers
- `game/js/maps.js` — terrain rules, eight chapters, objectives, biome palettes
- `game/js/units.js` — six hero classes + abilities, eleven foe types incl. three bosses, status, shop items
- `game/js/relics.js` — twelve relics, the 1-of-3 draft, and every live combat modifier (ATK/DEF/HIT/CRIT/MOV/SPD/max-HP, lifesteal, Slow-on-hit, gold, round heal, executioner bonus)
- `game/js/modes.js` — Daily Seed + mutators, Endless waves/boss waves/reinforcements/score, Skirmish, mode end-of-battle rules
- `game/js/grid.js` — Dijkstra movement, zone-of-control, range bands, line-of-sight, flanking
- `game/js/combat.js` — damage forecast, hit/crit/counter resolution, abilities, status ticks, XP/levels
- `game/js/ai.js` — enemy planning: scores every reachable tile/target, healer and boss AoE logic
- `game/js/campaign.js` — roster, chapter setup, initiative queue, objective checks, shop
- `game/js/render.js` — canvas terrain, unit tokens, HP bars, range overlays, turn-order ribbon
- `game/js/ui.js` — HUD, unit card, forecast panel (with relic notes), combat log, title/campaign/relic-draft/victory/help screens
- `game/js/audio.js` — synthesized WebAudio effects and ember-wind ambience
- `game/js/main.js` — input, frame loop, player actions, deterministic `?shot=` screenshot staging
- `main.ts` — copies `game/` and `screenshots/` to the output and writes `dossier.json`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
