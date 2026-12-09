# VanStick Pro

A Red vs Blue stick battle game for kids, made to play in the browser and on an iPad in landscape.

Buy miners to dig gold, spend the gold on stick fighters and creatures, and knock down the computer's Red base before Red knocks down yours. Win levels to unlock new creatures.

Play it at **https://doubleustudios.github.io/vanstick-pro/** (once GitHub Pages is turned on, see below).

## How to play

### The battle

- You start each battle with 150 gold.
- **Miner (50 gold)** is drawn as Rock Man from VanMon. It walks to the gold mine, digs, and carries 25 gold back to your base each trip.
- **Fighter (60 gold)** is a stick fighter. It marches toward the Red base and fights any Red unit it meets.
- **Creatures** cost more and do more. You get them by winning levels (see Levels below).
- The computer sends a Red unit every few seconds.
- A button is faded out when you do not have enough gold for it. Tapping it then does nothing.
- Knock the Red base down to win. If Red knocks your base down, tap **Try again**, or tap **Map** to pick another level.

### Creatures

The creatures come from the sister game VanMon. Each one has a role.

| Role | What it does |
| --- | --- |
| Tank | Lots of health, slow |
| Attacker | Fast, hits hard |
| Shooter | Hits from far away, little health |
| Hero | The most health and the hardest hit |

There are 16 creatures to win. The table under Levels lists each one with its colour, role and cost.

### The colour rule

Every creature has one of six colours: fire, water, leaf, electric, rock or wind. Its button is painted in that colour.

- A hit on a colour it beats does double damage.
- A hit on a colour that beats it does half damage.
- Any other hit does normal damage.
- Stick fighters have no colour. They deal and take normal damage.
- Bases always take normal damage.

| Colour | Beats | Loses to |
| --- | --- | --- |
| Fire | Leaf, Wind | Water, Rock |
| Water | Fire, Rock | Leaf, Electric |
| Leaf | Water, Electric | Fire, Wind |
| Electric | Water, Wind | Leaf, Rock |
| Rock | Fire, Electric | Water, Wind |
| Wind | Leaf, Rock | Fire, Electric |

The creatures you can win today are all fire, water or leaf. In levels 2, 3 and 4 the line at the top of the battle says which creature to send, for example "Fire beats leaf! Send Torch Guy!".

### Levels

The game opens on a map with one tile for each level. A locked level shows a lock. A won level shows a star.

- **Levels 1 to 10.** Level 1 is open from the start. Each next level opens when the one before is won. Red's base gets tougher with each level, and in the later levels Red sends units faster.
- Winning each of levels 1 to 9 unlocks one creature. Level 10 unlocks no creature. Winning it opens the boss.
- **Level 11 is the boss.** Red sends Super Shadehog 40 seconds into the battle. Knock the Red base down to beat the level. That win is saved right away.
- **The quiz.** After the boss come addition questions with sums up to 10. Tap one of three numbers. Three right answers win Super Shadehog as a hero unit. A wrong answer shows and reads the right answer, and then a new question comes. Right answers already given still count.
- If you leave the quiz, the boss tile on the map opens it again until it is passed.
- **Bonus levels 12 to 17.** Beating the boss opens all six at once, even before the quiz is passed. Each one unlocks one more creature.

| Win level | You get | Colour | Role | Cost |
| --- | --- | --- | --- | --- |
| 1 | Torch Guy | Fire | Attacker | 80 |
| 2 | Puddlefin | Water | Shooter | 90 |
| 3 | Sproutle | Leaf | Tank | 100 |
| 4 | Bubbloo | Water | Tank | 100 |
| 5 | Shadehog | Fire | Shooter | 90 |
| 6 | Rollout | Leaf | Attacker | 80 |
| 7 | Accelerator | Water | Attacker | 80 |
| 8 | Toastle | Fire | Tank | 100 |
| 9 | Leafbun | Leaf | Shooter | 90 |
| 10 | No creature. The boss opens. | | | |
| 11 and the quiz | Super Shadehog | Fire | Hero | 300 |
| 12 | Emberpup | Fire | Attacker | 80 |
| 13 | Zoomhog | Water | Attacker | 80 |
| 14 | Twintail | Leaf | Tank | 100 |
| 15 | Xpeoon | Fire | Shooter | 90 |
| 16 | Zoomhog.exe | Fire | Attacker | 80 |
| 17 | Punchidna | Fire | Tank | 100 |

### Shiny creatures

About 1 spawn in 20 of a creature that has shiny art comes out shiny. A shiny creature has different art and a sparkle. Its stats are exactly the same. Blue and Red units can both be shiny, and a miner can be Shiny Rock Man.

Right now the creatures with shiny art are Torch Guy, Sproutle, Shadehog, Rollout, Accelerator, Zoomhog, Twintail and Rock Man.

### Read-aloud

The map, the battle, the win screen, the Try again screen and the quiz each have a 🔊 button. Tap it to hear the message on that screen read out loud. It uses the browser's own speech. Tap it again while it speaks to stop it. The button is hidden when the browser has no speech.

The quiz also reads each question and each answer out loud by itself.

### Saved progress

Progress is kept in the browser on that device, in localStorage under the key `vanstick.save`. Every win is saved right away. Another browser or another device has its own progress.

The save looks like this:

```json
{ "version": 1, "levels_won": [1, 2], "unlocked": ["torch-guy", "puddlefin"] }
```

- If the save cannot be read, the game starts a new one. It keeps a copy of the unreadable text under `vanstick.save.backup`.
- If the browser will not store anything (private browsing, for example), the game still plays. Progress is then lost when the page closes, and the browser console says so.
- There is no reset button in the game. To start over, clear the site's data in the browser's settings and reload the page. Or run `localStorage.removeItem('vanstick.save')` in the browser console and reload the page.

## Develop

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

```bash
npm run build
```

Built with Phaser 3, TypeScript and Vite. Tests run with Vitest.

- `src/logic/` holds the game rules as pure functions. Each file has a test file beside it, except `rules.ts` and `rng.ts`.
  - `rules.ts`: the numbers that tune the game, and what each role does (`ROLES`)
  - `gold.ts`: gold and miners
  - `combat.ts`: marching, hitting and damage
  - `colour.ts`: the colour rule
  - `roster.ts`: turns `creatures.json` and `units.json` into the creature units, and lists the art to load
  - `computer.ts`: the computer's timer and which unit Red sends
  - `levels.ts`: the 17 levels, which levels are open and what a win unlocks
  - `save.ts`: reading and writing saved progress
  - `mathQuiz.ts`: the addition quiz
  - `shiny.ts`: which creatures have shiny art, and the 1 in 20 roll
  - `layout.ts`: where the unit buttons go
  - `rng.ts`: seeded random numbers, so the same seed gives the same battle
  - `battle.ts`: the whole battle step
- `src/scenes/` holds the Phaser screens. They draw the state the rules produce and turn taps into rule calls.
  - `BootScene.ts`: Boot, which loads the creature data and art
  - `MapScene.ts`: Map, the level map
  - `BattleScene.ts`: Battle
  - `EndScenes.ts`: Win and TryAgain
  - `QuizScene.ts`: Quiz
- `src/session.ts` holds the saved progress while the game runs. It reads the save once at the start and writes it every time it changes. The class behind it is `src/logic/session.ts`, which takes its storage so it can be tested.
- `src/sceneHelpers.ts` has the small scene helpers that need no Phaser to test: leaving a scene once (`goTo`), the button press (`press`) and the guard for art files that will not load.
- `src/speech.ts` is the read-aloud (the browser's Web Speech API).
- `src/ui.ts` has the buttons, the 🔊 button (`speakerButton`) among them. `src/draw.ts` has the drawings of stick people, bases and the mine.
- `src/main.ts` starts Phaser with the scenes.

### Creatures

`public/data/creatures.json` and the art in `public/creatures/*.svg` are copied unchanged from the VanMon repo (`fvangor4/vanmon`). Never edit `creatures.json` by hand. Change the creature in VanMon and copy it again.

This clones VanMon and copies from it:

```bash
npm run sync-creatures
```

This copies from a VanMon checkout you already have:

```bash
npm run sync-creatures -- ../vanmon
```

The script is `scripts/sync-creatures.mjs`. It reads and checks everything first, so a problem with VanMon's files stops it before any file is written. The folder you give it must be the top of a VanMon checkout with its creature changes committed. It records the VanMon commit it copied in `public/data/creatures.source.json`. It never touches `public/data/units.json`.

### Add a unit

What VanStick Pro adds to a creature lives in `public/data/units.json`. Add one entry:

```json
{ "species": "torch-guy", "role": "attacker", "cost": 80, "unlock_level": 1 }
```

- `species` must be an id in `creatures.json`. Its name, colour, art and base stats come from there.
- `role` is one of `tank`, `attacker`, `shooter` or `hero`.
- `cost` is the gold price, a number above 0.
- `unlock_level` is a whole number from 1 to 17. It is the level whose win unlocks the unit. A level unlocks only one creature, so give each unit its own level. A second unit for a level that is already taken is left out. A `hero` joins only after the quiz is passed.
- A bad entry is skipped with a warning in the browser console, and the rest of the game still loads (`src/logic/roster.ts`).
- A unit's health is its VanMon hp plus defense, times the role's `hpFactor`. Its hit is its VanMon attack times the role's `attackFactor`. Range, speed and time between hits come from the role (`ROLES` in `src/logic/rules.ts`).
- A creature gets shiny spawns automatically when `creatures.json` has a `shiny-<id>` species for it.

## Deploy

Every push to `main` runs `.github/workflows/deploy-pages.yml`, which tests, builds and publishes `dist/` to GitHub Pages.

GitHub Pages must be set to deploy from Actions once: in the repository's **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.

`.github/workflows/ci.yml` runs `npm test` and `npm run build` on every pull request and on pushes to `main`.
