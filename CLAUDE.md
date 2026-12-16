# VanStick Pro

A Red vs Blue stick battle game for kids, played in the browser and on iPads in
landscape, from the public site https://doubleustudios.github.io/vanstick-pro/.
It is VanMon's sister game, made for the same young players, so every screen has
a 🔊 read-aloud button and buttons stay big. The README covers how the game plays
and what each file does; read it before changing a rule.

Built with Phaser 3, TypeScript (strict) and Vite. Tests run with Vitest.

## Commands

```bash
npm install
npm test                 # all Vitest tests, about 3 seconds
npm run build            # type check (tsc --noEmit) + production build
npm run dev              # local dev server
npm run sync-creatures   # copy creature data and art from VanMon
```

Before you finish any change, run `npm test` and then `npm run build`, and make
sure both pass. CI runs the same two on every pull request.

## Where things live

- `src/logic/`: game rules as pure functions, each with a `*.test.ts` beside it
  (except `rules.ts` and `rng.ts`). New rules go here, with tests, not in a scene.
- `src/logic/rules.ts`: the numbers that tune the game, and each role (`ROLES`).
- `src/scenes/`: the Phaser screens. They draw state and turn taps into calls to
  `src/logic/`. Keep them thin.
- `public/data/units.json`: what this game adds to a creature (role, cost,
  unlock level). Edit it here.
- `public/data/creatures.json` and `public/creatures/*.svg`: copied from VanMon.

## Rules

- **Never edit `creatures.json` or the creature art by hand.** VanMon
  (`fvangor4/vanmon`) owns them. Change the creature in VanMon, then run
  `npm run sync-creatures`.
- **Saves must keep working.** Progress lives in localStorage under
  `vanstick.save`. If you change what a save holds, make sure an old save still
  loads, and add a test for it.
- **Randomness comes in from outside.** Code in `src/logic/` never calls
  `Math.random`. It takes the random source as an argument, so tests can pass a
  seeded one from `src/logic/rng.ts` and get the same battle every time.
- **Keep it kid-friendly.** Text is short and plain, and it can be read aloud.
- **Pushing to `main` deploys the live game.** Work on a branch and open a pull
  request, unless the user says to push to `main`.

## Where work comes from

Features usually arrive as GitHub issues filed by intake (`wFrankn-content/wfrankn-intake`):
a Feature issue holding the full spec, and slice issues with acceptance criteria.
Bigger changes get a plan file in `docs/work/` named `YYYY-MM-DD-<slug>.md`, which
moves to `docs/work/done/` when the work ships. Look at the files in
`docs/work/done/` for the format.

## Working in the cloud

A cloud session can't playtest on an iPad. In the pull request, say which screens
or flows changed, so the user knows what to check by hand.
