# VanStick Pro

A Red vs Blue stick battle game for kids, made to play in the browser and on an iPad in landscape.

Buy miners to dig gold, spend the gold on stick fighters, and knock down the computer's Red base before Red knocks down yours.

Play it at **https://wfrankn-content.github.io/vanstick-pro/** (once GitHub Pages is turned on, see below).

## How to play

- **Miner (50 gold)** walks to the gold mine, digs, and carries 25 gold back to your base each trip.
- **Fighter (60 gold)** marches toward the Red base and fights any Red fighter it meets.
- The computer sends a Red fighter every few seconds.
- A button is faded out when you do not have enough gold for it; tapping it then does nothing.
- Knock the Red base down to win. If Red knocks your base down, tap **Try again**.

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

Built with Phaser 3, TypeScript and Vite; tests run with Vitest.

- `src/logic/` holds the game rules as pure functions with unit tests: gold and miners (`gold.ts`), combat (`combat.ts`), the computer's timer (`computer.ts`) and the whole battle step (`battle.ts`). The numbers that tune the game are in `rules.ts`.
- `src/scenes/` holds the Phaser screens: the battle, the win screen and the Try again screen. They draw the state the rules produce and turn taps into rule calls.

## Deploy

Every push to `main` runs `.github/workflows/deploy-pages.yml`, which tests, builds and publishes `dist/` to GitHub Pages.

GitHub Pages must be set to deploy from Actions once: in the repository's **Settings → Pages → Build and deployment → Source**, choose **GitHub Actions**.

`.github/workflows/ci.yml` runs `npm test` and `npm run build` on every pull request and on pushes to `main`.
