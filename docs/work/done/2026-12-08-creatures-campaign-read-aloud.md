---
status: done
base: e10fbf7
rigor:
  tests: tdd
  review: spec+code
  review_at: end
  rereview: on-nontrivial
  execution: inline
  triggers_fired: [serialization-shape]
---

# Finish the open issues: creature units, read-aloud, ten-level campaign, boss, bonus levels

## Intent
- **Problem:** Only the tracer battle (issue #2: miners, stick fighters, two bases) is built.
  Slices #3, #4, #6, #7 and #8 are open, and with them the two feature issues #1 and #5.
- **Behavior change:** The game becomes a 17-level campaign. VanMon creatures fight as tank,
  attacker, shooter and hero units with the colour rule; every message has a 🔊 button; a level map
  opens one level at a time; progress is saved on the device; level 11 is a Super Shadehog boss with
  an addition quiz; six bonus levels and shiny creatures follow.
- **Out of scope:**
  - PWA install (Home Screen icon, offline). It is in the feature issues' Architecture text but in
    no slice's acceptance criteria. See Open Questions.
  - Changing miner, gold or stick-fighter numbers, or the Pages and CI workflows.
  - Electric, rock and wind creatures as units. VanMon's creatures.json now has them and it is
    copied unchanged, but units.json only names fire, water and leaf creatures.
  - Sound effects, music, difficulty settings.
- **Done when** (each line is an acceptance criterion from the issue named):
  - #3: each creature button shows its VanMon art and cost; buying spawns it at the Blue base.
  - #3: a shooter damages an enemy before reaching it; every tank has more health than every
    attacker; every attacker is faster than every tank (asserted over the whole roster in a test).
  - #3: fire deals x2 to leaf and x0.5 to water, leaf x2 to water and x0.5 to fire, water x2 to fire
    and x0.5 to leaf; stick units deal and take x1 (test).
  - #3: a units.json entry naming a species missing from creatures.json is left out with one
    console warning and the battle still loads (test with an injected warn function).
  - #3: public/data/creatures.source.json names the VanMon commit the copy came from.
  - #4: the battle message, win screen, Try again screen, level map, unlock message and quiz each
    have a 🔊 button that speaks their text; a second tap while speaking stops it; with no speech
    engine the button is not drawn and the game plays (speech logic tested with a fake engine).
  - #6: new game has only level 1 open; winning level N opens N+1 and unlocks, in order, Torch Guy,
    Puddlefin, Sproutle, Bubbloo, Shadehog, Rollout, Accelerator, Toastle, Leafbun (levels 1 to 9).
  - #6: over a seeded run of levels 2, 3 and 4, more than half of Red's creature units are leaf,
    fire and water respectively (test).
  - #6: save round-trips through localStorage keys `vanstick.save` (version 1, levels_won, unlocked);
    an unreadable save starts a new game, is copied raw to `vanstick.save.backup`, and nothing throws,
    including when storage itself throws (tests).
  - #7: level 11 is open only once level 10 is won; Red's Super Shadehog has more health than every
    other unit in the roster (tests).
  - #7: after the boss win, three addition questions (sums up to 10, three choices); three right
    answers add Super Shadehog to the unit buttons and save it. A wrong answer shows and reads the
    right answer, then asks a new question; the level-11 win is already saved by then.
  - #8: winning level 11 opens levels 12 to 17, which unlock Emberpup, Zoomhog, Twintail, Xpeoon,
    Zoomhog.exe and Punchidna in that order (test).
  - #8: with a fixed seed, about 1 in 20 creature spawns is shiny when a `shiny-<id>` species exists,
    with shiny art and a sparkle and identical stats; a creature with no shiny art never is (test).
  - `npm test` and `npm run build` pass, and the game is played through in the browser pane:
    level 1 win, unlock, map, reload keeps progress, boss quiz, a bonus level.

### Decisions made while planning (correct any of these at approval)
- **Unlock numbering.** units.json `unlock_level` is the level whose win unlocks the creature:
  1 to 9 for the nine starters, 11 for Super Shadehog (also needs the quiz), 12 to 17 for the bonus
  six. Winning level 10 unlocks no creature; it opens the boss. This is the only reading that fits
  both "levels 2 to 4 send the colour the new creature beats" and the contract's range 1-17.
- **Roles and costs** (units.json, easy to retune later):

  | Win level | Creature | Colour | Role | Cost |
  |---|---|---|---|---|
  | 1 | Torch Guy | fire | attacker | 80 |
  | 2 | Puddlefin | water | shooter | 90 |
  | 3 | Sproutle | leaf | tank | 100 |
  | 4 | Bubbloo | water | tank | 100 |
  | 5 | Shadehog | fire | shooter | 90 |
  | 6 | Rollout | leaf | attacker | 80 |
  | 7 | Accelerator | water | attacker | 80 |
  | 8 | Toastle | fire | tank | 100 |
  | 9 | Leafbun | leaf | shooter | 90 |
  | 11 | Super Shadehog | fire | hero | 300 |
  | 12 | Emberpup | fire | attacker | 80 |
  | 13 | Zoomhog | water | attacker | 80 |
  | 14 | Twintail | leaf | tank | 100 |
  | 15 | Xpeoon | fire | shooter | 90 |
  | 16 | Zoomhog.exe | fire | attacker | 80 |
  | 17 | Punchidna | fire | tank | 100 |

  Each colour has one tank, one attacker and one shooter among the nine starters.
- **Miners are Rock Man** (asked for by the user at approval, 2026-12-08). The Miner button and
  the miners on the field use VanMon's `rock-man.svg` art instead of the stick miner; cost, speed
  and gold per trip are unchanged, and a miner is still not a fighter. From task 15 on a miner can
  roll shiny like any creature and then shows `shiny-rock-man.svg`.
- **Unit stats** come from VanMon baseStats times a per-role multiplier in `rules.ts`
  (tank: most health, slow; attacker: fast; shooter: long range, least health; hero: most of
  everything). Damage is attack times the colour multiplier; defense is folded into health.
- **Colour chart** is VanMon's full six-type chart (`BEATS` in vanmon `src/logic/damage.ts`), so the
  fire/water/leaf triangle is identical and later types need no change. Stick units are neutral.
- **Unit buttons** show Miner, Fighter and every unlocked creature (up to 18). One row of big
  buttons while there are few; two rows of smaller ones once there are more than six.
- **Before the campaign task lands** (between tasks 6 and 10), all nine starters are buyable.
- **Red's units:** level 1 sends stick fighters only. Levels 2, 3, 4 send about 70% creatures of the
  taught colour and 30% stick fighters. Levels 5 to 10 mix colours, with shorter wave intervals and
  a stronger Red base each level. The Notion card's level table could not be read from here, so the
  numbers for 5 to 10 are mine; they live in one table in `levels.ts`.
- **Replays:** any open level can be replayed; unit buttons always show everything unlocked.
- **Boss quiz re-entry:** if the game is closed mid-quiz, level 11 stays won and the map's boss tile
  offers the quiz again until Super Shadehog is unlocked.
- **Shinies** can appear on both sides. A shiny is the species `shiny-<id>` in creatures.json
  (VanMon has no shiny field, only that naming). Of the 16 units, Torch Guy, Sproutle, Shadehog,
  Rollout, Accelerator, Zoomhog and Twintail have one.
- **Randomness** (Red's unit picks, shiny rolls) uses a seeded generator carried in the battle
  state, so `stepBattle` stays a pure function and tests use fixed seeds.
- **Backup key** holds the raw text of the last unreadable save, as the contract says. VanMon keeps
  a list of five with timestamps; that is more than this contract asks for.

## Open Questions
- [x] Delivery: one branch and one pull request that closes #1 and #3 to #8, with one commit per
      task (recommended: fewest merges for you, one deploy), or one pull request per slice merged in
      order (kids get each slice as it lands, but five merges with me waiting on each)?
      → One branch (`creatures-campaign`), one pull request, one commit per task.
- [x] Rigor: the checklist fires on "serialization shape" (the save file and units.json contracts),
      which proposes spec+code review after every task. That is about 30 reviewer runs for 16 tasks.
      Keep per-task, or set `review_at: end` (one spec+code review of the whole change)?
      → `review_at: end`, set by the human at approval.
- [x] PWA install is promised in the Architecture text of #1 and #5 but is in no slice. Leave it out
      and open a new issue for it before closing #1 and #5 (recommended), or add it here as one
      more task?
      → Left out; open a new issue for it before #1 and #5 close.

## Unknowns
- [x] How does VanMon read text aloud, and does it toggle or hide the button?
      → `createSpeaker({synth, Utterance})` with say/stop/unlock, emoji stripped, voice preference,
      `unlockSpeechOnFirstTouch(document)`. No toggle (a second tap restarts), no "speaking" state,
      and the button is always drawn. vanmon `src/ui/speech.ts:33-89`, `src/ui/DialogBox.ts:42-48`.
      So the toggle and the hidden button are new logic here; the rest is ported.
- [x] How is VanMon's speech tested?
      → A `FakeUtterance` class and `fakeSynth()` recording speak/cancel calls.
      vanmon `src/ui/speech.test.ts:4-26`.
- [x] How does VanMon handle an unreadable save and a throwing localStorage?
      → Injected `KeyValueStore` (getItem/setItem/removeItem); `loadGame` never throws; bad saves are
      copied to `vanmon.save.backup`; `browserStore()` falls back to memory when localStorage throws;
      `saveGame` returns false on a failed write. vanmon `src/logic/save.ts:29-53,74-82,110-119,185-235`.
      Test fake: `memoryStore()` vanmon `src/logic/save.test.ts:23-31`.
- [x] How does the Gold Kid quiz behave on a wrong answer?
      → The same question stays and "Not quite, try again!" is spoken; nothing is shown.
      vanmon `src/scenes/MathScene.ts:99-126`. Issue #7 wants the right answer shown and read and a
      new question, so that flow is new. The generator `makeQuiz(rng)` (three sums up to 10, three
      choices each) is ported from vanmon `src/logic/mathQuiz.ts:68-90`.
- [x] How does VanMon mark a shiny and find its art?
      → It does not; a shiny is a separate species `shiny-<id>` with image `shiny-<id>.svg`. `rare`
      only halves encounter weight. No sparkle code exists. vanmon `public/data/creatures.json:117-125`,
      `src/logic/encounters.ts:12,35`.
- [x] How are creature SVGs loaded?
      → `load.json` for creatures.json, then `load.svg(key, url, {width: 256, height: 256})` per
      species, key `creature:<id>`. vanmon `src/scenes/BootScene.ts:29,47-51`. This repo builds with
      `base: './'` (`vite.config.ts:6`), so asset URLs must stay relative.
- [x] Does creatures.json still match the contract's `type: fire|water|leaf`?
      → No. At vanmon commit 634bbe5 it also has electric, rock and wind species and moves
      (`src/logic/creatures.ts:12-16`). It is copied unchanged; the roster loader must tolerate them.
- [x] Baseline: do tests and build pass on main today?
      → Yes at e10fbf7: 42 tests in 4 files, build OK, last Pages deploy succeeded.
- [x] Where do units and buttons get drawn today?
      → `src/scenes/BattleScene.ts:43-58` (two hard-coded buttons), `:115-158` (one Graphics redraw
      per frame). Rules entry points: `createBattle`, `buyUnit`, `stepBattle` in
      `src/logic/battle.ts:29,49,78`; fighters in `src/logic/combat.ts:3-30,95-142`.

## Tasks

Slice #3: creature units
- [x] 1. Sync script copies creatures.json and every creature SVG from a VanMon checkout and writes
      creatures.source.json with the commit. Run it once against vanmon 634bbe5. Add `npm run
      sync-creatures`. The copy function is exported and tested against temp folders (extend the
      vitest include to `scripts/**/*.test.ts`).
      files: scripts/sync-creatures.mjs, scripts/sync-creatures.test.ts, vite.config.ts, package.json,
      public/data/creatures.json, public/data/creatures.source.json, public/creatures/*.svg
      commits: [4611862]
- [x] 2. Colour rule as a pure function: `colourMultiplier(attackerColour, defenderColour)` over
      VanMon's chart, with `'neutral'` for stick units.
      files: src/logic/colour.ts, src/logic/colour.test.ts
      commits: [87517fc]
- [x] 3. Roster: units.json (the nine starters) plus a loader that joins it to creatures.json,
      derives each unit's stats from baseStats and its role, and leaves out unknown species with a
      warning. Role multipliers live in rules.ts. Tests cover the role relations over the whole
      roster and the unknown-species case.
      files: public/data/units.json, src/logic/roster.ts, src/logic/roster.test.ts, src/logic/rules.ts
      commits: [705c2fb]
- [x] 4. Combat uses colour and range: fighters carry a colour and unit id, hits are multiplied by
      the colour rule, and a long-range unit hits before it reaches its target.
      files: src/logic/combat.ts, src/logic/combat.test.ts
      commits: [46b6c7a]
- [x] 5. Battle rules buy and spawn roster units: `createBattle` takes the roster and the list of
      buyable unit ids; `buyUnit` accepts a creature unit id, charges its cost and spawns it at the
      Blue base. Existing miner and fighter behaviour unchanged.
      files: src/logic/battle.ts, src/logic/battle.test.ts
      commits: [4633080]
- [x] 6. Battle screen shows creatures: a Boot scene loads creatures.json, units.json and the SVG
      art; unit buttons are laid out by a tested pure function and show art and cost; creature units
      are drawn with their art, a team-colour ring and a health bar; shooters show a small shot.
      Miners and the Miner button are drawn with Rock Man's art (it carries a gold sack on the way back).
      files: src/scenes/BootScene.ts, src/scenes/BattleScene.ts, src/ui.ts, src/logic/layout.ts,
      src/logic/layout.test.ts, src/main.ts
      commits: [5adccf5]

Slice #4: read-aloud
- [x] 7. Speech logic: port VanMon's speaker and add `speaking` state (cleared on end, error, stop)
      and `toggle(text)`, so a second tap stops. Tested with a fake engine, including no engine.
      files: src/ui/speech.ts, src/ui/speech.test.ts
      commits: [8680168]
- [x] 8. 🔊 buttons: a `speakerButton(scene, x, y, getText)` helper that draws nothing when speech
      is unsupported, placed on the battle message, win screen and Try again screen. Speech stops
      when a scene shuts down; iOS speech is unlocked on first touch.
      files: src/ui.ts, src/scenes/BattleScene.ts, src/scenes/EndScenes.ts, src/main.ts
      commits: [40f17c5]

Slice #6: campaign
- [x] 9. Save file: `loadSave(store)` and `writeSave(store, save)` on the contract's keys, an
      injected store, a browser store that falls back to memory, and the backup of unreadable saves.
      files: src/logic/save.ts, src/logic/save.test.ts
      commits: [53cf218]
- [x] 10. Level table and progress rules for levels 1 to 10: each level's Red unit mix, wave timing
      and base health; `isLevelOpen`, `winLevel` (adds the level and its creature), `buyableUnits`.
      The computer picks Red units from the level's mix with the seeded generator, and `createBattle`
      takes a level. Tests cover the table, unlock order and the colour mix of levels 2 to 4.
      files: src/logic/levels.ts, src/logic/levels.test.ts, src/logic/computer.ts,
      src/logic/computer.test.ts, src/logic/battle.ts, src/logic/battle.test.ts, src/logic/rng.ts
      (over three files: the level table and the computer that reads it have to change together to
      keep the build green)
      commits: [f1c8b8b]
- [x] 11. Level map and win flow: a Map scene with a tile per level (locked, open, won), tapping an
      open tile starts that level; a win saves progress, shows "You unlocked <creature>!" with its
      art and a 🔊 button, and returns to the map; Try again restarts the same level.
      files: src/scenes/MapScene.ts, src/scenes/EndScenes.ts, src/scenes/BattleScene.ts,
      src/session.ts, src/main.ts
      commits: [217aaf0]

Slice #7: boss
- [x] 12. Level 11 and the quiz rules: Super Shadehog as a hero unit (units.json, hero multipliers),
      level 11 in the table with Red fielding it, and pure quiz rules: the ported question generator
      plus `answerQuiz(state, choice)` that counts three right answers and swaps in a new question
      after a wrong one. Tests cover the generator, the quiz flow, "opens after 10" and boss health.
      files: src/logic/mathQuiz.ts, src/logic/mathQuiz.test.ts, src/logic/levels.ts,
      src/logic/levels.test.ts, public/data/units.json, src/logic/rules.ts, src/logic/roster.test.ts
      commits: [7ce6070]
- [x] 13. Quiz screen: after the boss win (already saved) the quiz shows a sum and three big number
      buttons with a 🔊 button; a wrong tap shows and reads the right answer then a new question;
      three right answers unlock and save Super Shadehog. The map's boss tile reopens the quiz while
      level 11 is won and Super Shadehog is not yet unlocked.
      files: src/scenes/QuizScene.ts, src/scenes/EndScenes.ts, src/scenes/MapScene.ts, src/main.ts
      commits: [d28ec89]

Slice #8: bonus levels and shinies
- [x] 14. Bonus levels 12 to 17 with their six units, opened by winning level 11, shown on the map.
      files: src/logic/levels.ts, src/logic/levels.test.ts, public/data/units.json,
      src/scenes/MapScene.ts
      commits: [04a9e9b]
- [x] 15. Shiny spawns: a pure `rollShiny(rng, hasShinyArt)` at 1 in 20, used for every creature
      spawn on both sides and for miners (Shiny Rock Man); shiny units keep their stats, draw the
      `shiny-<id>` art and a sparkle.
      Test with a fixed seed, including a creature with no shiny art.
      files: src/logic/shiny.ts, src/logic/shiny.test.ts, src/logic/battle.ts,
      src/logic/battle.test.ts, src/logic/gold.ts, src/scenes/BattleScene.ts
      commits: [97fdea9]

Wrap-up
- [x] 16. README: how to play (creatures, colour rule, levels, read-aloud), how to sync creatures
      and add a unit, and the save keys.
      files: README.md
      rigor: execution=subagent
      commits: [38a5743]

## Log
- 2026-12-08: approved by the user ("Approve as recommended"), base e10fbf7, with `review_at: end`.
  The user added one change at approval: miners are VanMon's Rock Man.
- 2026-12-08: planned from issues #1, #3 to #8. VanMon read at commit 634bbe5 from a scratch clone;
  three recon agents answered the VanMon unknowns. The Notion card itself could not be opened from
  this session (no page-read tool), so the plan rests on the issue text and the approved proposal
  (wfrankn-intake proposals/42cb1879.../v2.md), which carry the same acceptance criteria.
- task 1: implemented, 4 tests; synced 34 species and 34 SVGs from vanmon 634bbe5
- task 2: implemented, 6 tests
- task 3: implemented, 14 tests
- task 4: implemented, 8 new tests (23 in file)
- task 5: implemented, 8 new tests (21 in file)
- task 6: implemented, 5 layout tests; checked in the browser pane (11 buttons, creature sprites, Rock Man miners, no console errors). Also added .claude/launch.json for the dev preview, which is outside the task's file list.
- task 7: implemented, 15 tests. The file is src/speech.ts, not the planned src/ui/speech.ts: src/ui.ts already exists and a src/ui/ folder beside it would be confusing.
- task 8: implemented; checked in the browser pane: first tap calls speak, second tap calls cancel, and with a no-speech speaker the helper returns null
- task 9: implemented, 26 tests
- task 10: implemented; 18 level tests, 5 new computer/rng tests, 27 new battle tests (every level lost by an idle player and won by a simple one on 3 seeds). The first simple player (newest unit only) lost levels 7, 9 and 10 on some seeds; a player mixing its three newest units wins all, so the test uses that and the level numbers were left alone.
- task 11: implemented; checked in the browser pane: new game shows only level 1 open, winning it unlocks Torch Guy and writes vanstick.save, a reload keeps it, level 2 shows the Torch Guy button and 'Fire beats leaf!', and a broken save starts a new game with the raw text under vanstick.save.backup
- task 12: implemented; 13 quiz tests, 5 boss-level tests, 1 hero test, 4 boss battle tests. Also touched src/logic/battle.ts and battle.test.ts (not in the task's file list): the boss has to be spawned by the battle step.
- task 13: implemented; checked in the browser pane: boss tile appears after level 10, a boss win saves level 11 without the hero, the win screen leads to the quiz, a wrong answer shows '1 + 6 = 7' and reads it then asks a new sum, three right answers save super-shadehog, and the boss tile reopens the quiz while it is pending. Also touched src/session.ts (not in the task's file list) for quizPending and passQuiz.
- task 14: implemented; 7 bonus tests plus the per-level won/lost tests now covering all 17 levels. Level 17 was lost by the simple player on one seed, so its wave interval went from 7000 to 7500 ms and one Accelerator weight became a stick fighter. Checked in the browser pane: the bonus row appears once level 11 is won.
- task 15: implemented; 7 shiny-art and roll tests, 7 battle shiny tests, miner shape test updated. Also touched src/logic/combat.ts (Fighter.shiny) and src/logic/battle.test.ts. Checked in the browser pane: of 40 Torch Guys 3 were shiny and of 30 miners 1 was; shiny ones draw the shiny art with twinkling stars; no console errors.
- play-through: with all 16 creatures unlocked the 18 unit buttons are narrow and a three-digit cost touched the button edge; the cost now shrinks to fit (src/ui.ts). Played in the browser pane from a cleared save: level 1 won by buying for real, Torch Guy unlocked and kept after a reload; the boss level won for real with Super Shadehog on the field; quiz passed; bonus level 12 won and Emberpup unlocked; no console errors.
- task 16: implemented by a subagent (README only); I checked the creature table, the colour chart and the script usage against the data and code, and changed two lines (the intro now mentions creatures, the hero row says most health and hardest hit).
- end review, spec reviewer: verdict findings. Fixed: (1) the win screen offered the quiz after any win while the quiz was pending; it now does so only right after the boss (`quizAfterWin`, 4 tests), checked in the browser pane for levels 3, 11 and 12. (2) the map drew no bonus tiles before the boss was beaten; it now draws all 17, the bonus row locked. (3) the map's 🔊 read a hint that was not on screen; the hint is now on screen and the button reads exactly the two lines. (24) README: the "sends units faster" line and "one tile for each level" now match the code.
- end review, spec reviewer, not changed, with reasons: (4) `.claude/launch.json` is the dev-server entry the browser checks ran against; kept so the next session can preview the game the same way. (5) `src/speech.ts` instead of `src/ui/speech.ts`: `src/ui.ts` already exists, logged at task 7. (6) `gold.test.ts` changed with `gold.ts`: the test of the miner's shape had to follow the new field. (7) Map buttons, the "Level N" label and "Next": a game with a map needs a way back to it and a way to tell which level is on; the colour hint on levels 2 to 4 is how those levels teach the colour they are built around (issue #6); the quiz speaking each question by itself follows VanMon's quiz and helps a child who cannot read yet. (8) "hero: most of everything" was loose wording in the decision; the criterion is most health, which is tested, and the README now says "the most health and the hardest hit".
- end review, code reviewer (rules): verdict findings, 14. Fixed with tests: (1) a second unit for a level that already unlocks one is left out with a warning; (2, 3) `loadSave` reports whether the unreadable save was copied and `browserStore` says when storage will not last, so the session's warnings are true; (4) a test ties `LAST_LEVEL` to the level table and round-trips a save with every level won; (5, 6) tests for the loader's guards (base stats, name, image, odd roles, levels, costs) and for the `null` and level-0 saves; (7) the unchanged-save cases assert the same object; (8) button order is tested against a reversed roster; (9) whole-number hits are tested with odd attacks; (10) the quiz never repeats the question just asked once all 25 are used; (11) the sync reads every art file before writing, and the command refuses a folder that is not the top of a clean VanMon checkout; (12) species named `miner` or `stick-fighter` are left out; (14) the "never easier" test now says what it checks (base health from level 1, wave speed from level 2).
- end review, code reviewer (rules), not changed, with reasons: (2, second half) when reading storage itself throws there is nothing to copy and no safe place to write; the warning now says nothing was copied. (4, second half) an unknown level number still makes the whole save unreadable: the save contract is strict by decision, and the raw text is kept under the backup key. (13) a hand-edited save that is well formed is trusted: it is a child's own progress on their own device, and checking it against the level rules would turn a future rule change into lost progress.
- end review, code reviewer (screens): verdict findings, 10. Fixed: (1) an art file that is not an SVG no longer leaves the game on "Loading..."; it counts as failed with a warning (checked in the browser pane with a missing file, which the dev server answers with a web page); (2) the quiz pass is saved the moment the third answer is right; (3) already fixed after the spec review; (4) `goTo` lets only the first navigation out of a scene count (checked: two map tiles in one frame, both Try again buttons in one frame); (7) `press` restarts a button press from full size (checked: three fast taps leave the Miner button at scale 1); (8) a shot flies to the target the hit was decided on and starts from where the shooter is drawn; (9) the save warning no longer claims a copy that was not made; (10) speech errors are logged, and the header comment says the quiz speaks by itself. (6) `Session` now takes its storage and has 9 tests; `speciesArt` moved to `src/logic/roster.ts` with 3 tests.
- end review, code reviewer (screens), not changed, with reasons: (5) a tile shows its creature as won from `levels_won` alone; today every level has at most one unit and a unit cannot be added to a taken level (finding 1 of the rules review), so the mismatch needs a later data change to level 10, which should come with its own rule. (6, part) `speakerButton` hiding without speech and stopping on scene shutdown need a Phaser scene to test; they stay browser-checked (task 8 log).
- re-review of the fixes (code reviewer, three fix commits): verdict findings, 8. Fixed: (1) `press` now stops only its own press tween, so a second tap no longer cuts the quiz's shake or pop; (2) the first tap on an open map tile is the one that counts (checked in the browser pane: fast taps on tile 2 and one on tile 5 entered level 2); (3) `goTo`, `press` and the loader guard moved to `src/sceneHelpers.ts`, which needs no Phaser, with 12 tests; (4) the sync's checkout check is the exported `vanmonCommit`, tested against real temp checkouts (8 tests), and it now sees untracked and ignored art; (5) the speech warnings are asserted; (6) the `Session` class moved to `src/logic/session.ts`, so its tests no longer build the real singleton; (7) a shot's target is looked up among the fighters before the step plus those that came out in it, and it ends where the target is drawn (checked in the browser pane: a killing shot ended at the defeated unit, not at the next one); (8) the roster test asserts whole numbers.
- re-review, not changed, with reasons: (3, part) the quiz saving on the third right answer and `shoot` are scene glue with no test; both were checked in the browser pane. No third review round: `rereview` is on-nontrivial, and this round moved code into tested helpers and made small changes that the new tests and the browser checks cover.
- ship gate: `npm test` 288 passed in 15 files; `npm run build` clean (tsc and vite); no lint script in this repo. Whole diff against e10fbf7 checked for scope: besides the tasks' files it holds `.claude/launch.json` (dev-server entry, kept on purpose), `src/session.ts` and `src/logic/session.ts`, `src/sceneHelpers.ts`, and the test files named in the entries above. PWA install is tracked in issue #10. All 16 tasks marked done after the spec review, two code reviews and one re-review.
