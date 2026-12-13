# DEADZONE: FPS SURVIVAL

An intense 3D first-person survival shooter built with Three.js, React, TypeScript, Vite, and Web Audio API. Works 100% offline after loading and is pre-configured for CrazyGames HTML5 submission.

## Current Map

Frostfall is an original 300 × 300 metre alpine quarantine zone. CP-02 adds
procedural snow-covered hills, layered perimeter mountains, a South Gate spawn,
terrain-following player movement, and flat reserves for the future Frozen Lake
and buildings. Roads, forests, settlements, and the remaining map locations
are planned for later checkpoints.

## Step-by-Step Guide (Beginner Friendly)

### 1. Install Dependencies
Open a terminal in this project folder and run:
```bash
npm install
```

### 2. Run Locally for Testing
Start the local development server:
```bash
npm run dev
```
Then open `http://localhost:3000` in Chrome or Edge.

### 3. Build the Production HTML5 Game
Compile the optimized production bundle into the `dist/` folder:
```bash
npm run build
```

### 4. Export Ready-to-Upload ZIP for CrazyGames
Create a ZIP archive from the **contents** inside `dist/` (do not zip the `dist` folder itself; `index.html` must be at the root of the ZIP):
```bash
cd dist && zip -r ../deadzone-fps-survival-crazygames.zip .
```
*(A pre-built ZIP file `deadzone-fps-survival-crazygames.zip` is already included at the project root.)*

## CrazyGames Submission Checklist
- Relative asset paths enabled (`base: './'` in `vite.config.ts`).
- `index.html` sits at the root of the production ZIP.
- `CrazyGamesSDK` adapter (`src/game/CrazyGamesSDK.ts`) integrates `init()`, `gameplayStart()`, `gameplayStop()`, `happytime()`, and `requestAd()` safely when CrazyGames SDK v3 is injected on CrazyGames.com, while remaining playable offline and in Basic Launch without fake ad rewards.
- Tab switching (`visibilitychange` / `blur`) automatically pauses gameplay and calls `gameplayStop()`.
- Fullscreen toggle supported inside Main Menu and Pause Menu.
- Zero external paid APIs, zero competing portal branding, zero local-only dependencies.

## Deploy to GitHub Pages

The workflow in `.github/workflows/deploy-pages.yml` builds and deploys the
game whenever `main` or `master` is updated; it can also be started manually
from the Actions tab. In the GitHub repository settings, choose **Pages →
Build and deployment → Source → GitHub Actions**.

For a repository named `deadzone` under `akmshafiq`, the site URL is
`https://akmshafiq.github.io/deadzone/`. The Vite build uses relative asset
paths so the game works from this repository subpath as well as in its
CrazyGames upload.

## Controls
- **W A S D**: Move
- **Mouse**: Aim (Pointer Lock)
- **Left Click**: Shoot
- **R**: Reload
- **Shift**: Sprint
- **Space**: Jump
- **1 / 2 / 3** or **Mouse Wheel**: Switch Weapons (Assault Rifle, Shotgun, Pistol)
- **ESC**: Pause / Unlock Mouse

