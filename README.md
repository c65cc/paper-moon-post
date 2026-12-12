# Paper Moon Post

[![make.fun](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/c65cc/paper-moon-post/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/c65cc/paper-moon-post/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)

An entry for [Make the best roguelike deckbuilder game](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600) on [make.fun](https://make.fun).

A complete roguelike deckbuilder in the browser. You are the night courier of
the Paper Moon Post: one last letter must cross three districts before dawn —
or be returned to sender.

**Play:** `node serve.ts`, then open http://localhost:8080
(or serve `game/` with any static file server). No build step, no network,
no external assets: all art is canvas-drawn paper-and-ink, all sound is
synthesized Web Audio.

## Signature mechanics

- **Postmark Chain** — every 3rd card you play in a turn triggers a Postmark:
  draw 1 and bank +1 Energy for next turn. Sequencing cheap cards before
  finishers is the heart of every turn.
- **Addressed + Delivery** — mark enemies **Addressed**, then hit them with
  **Delivery** cards for +50% damage.
- **Sealed cards** — overpowered cards that shuffle a **Junk Mail** into your
  discard pile each time you play one. Power now, clutter later.

## What's inside

- **3 districts** (Rooftop Rows, The Sorting Yards, Dead Letter Depths), each
  a branching map of battle / elite / mystery / shop / rest rooms ending in a
  boss — the Undelivered Parcel, the Sorting Engine, and the Dead Letter King.
- **39 cards** (plus 2 junk/status cards): attacks, skills and powers across
  common / uncommon / rare, all upgradeable, 1-of-3 rewards (1-of-4 with the
  right relic) with skip.
- **12 relics** with real rule-bending effects, **6 consumable stamps**
  (3 slots), gold, a shop with card shredding, mystery events with choices,
  rest sites (heal or upgrade).
- **15 foes**: 12 regular enemies with telegraphed intents (attack, multi-hit,
  block, buff, debuff, junk-mail, heal) plus 3 two-phase bosses; elites are
  crowned, tougher variants that drop relics.
- **Statuses**: Block, Vulnerable, Weak, Frail, Ink (poison), Strength,
  Addressed.
- **Seeded runs** (seed shown on the title screen, rerollable, reproducible),
  **Overtime** difficulty levels (★–★★★), score summary on victory/defeat,
  and a persistent **Stamp Album**: winning runs unlock starting relics you
  choose from on future nights (localStorage).
- Title screen, how-to-play overlay, pause, mute, deck viewer, draw/discard/
  exhaust counters, energy orbs, a fanned hand with hover lift, click-or-drag
  card play with enemy targeting, damage numbers, particles, screen shake,
  and a soft music-box loop.

## Controls

- Mouse / touch: click a card to play it (click an enemy to target), or drag
  a card onto its target. Right-click / Esc cancels targeting.
- Keys: `1`–`9` select/play a card, `Enter`/`Space` end turn, `D` deck,
  `H` help, `M` mute, `Esc` pause.

## Structure

- `game/index.html` — page shell; `game/src/main.js` — state machine, input,
  run flow.
- `game/src/cards.js` — card / relic / stamp definitions and keywords.
- `game/src/enemies.js` — enemy roster, intent patterns, bosses, encounters.
- `game/src/combat.js` — DOM-free turn-based combat engine (Postmark Chain,
  Addressed, Sealed, statuses).
- `game/src/map.js` — branching district map generation.
- `game/src/run.js` — run state, rewards, shop stock, mystery events, score.
- `game/src/render.js` — paper-and-ink drawing: backdrop, characters, cards,
  icons, HUD. `game/src/screens.js` — title / map / battle / reward / shop /
  event / rest / summary layouts and overlays.
- `game/src/audio.js` — synthesized sound effects and music.
- `game/src/random.js` — seeded RNG. `game/src/shots.js` — staged screenshot
  scenes (`?shot=cover|battle|map|boss`).
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via
  `vendor/makefun-game.ts`. `serve.ts` — tiny local static server.
  `shots.json` — screenshot manifest.

Balance was tuned with a greedy bot playing full runs headlessly against the
combat engine (about a 20% win rate for the bot; a thoughtful human sequencing
Postmark Chains and Delivery combos does considerably better).
