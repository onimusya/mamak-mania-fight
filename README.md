<p align="center">
  <img src="assets/cover.jpg" alt="MAMAK MANIA — 16-Bit Malaysian Arcade Survival" width="100%" />
</p>

<h1 align="center">MAMAK MANIA</h1>

<p align="center">
  <strong>A cute, colourful, chaotic 16-bit pixel-art arcade survival game celebrating Malaysian Mamak &amp; Pasar Malam food culture.</strong><br/>
  Built with <strong>Phaser 3</strong>, <strong>TypeScript</strong>, and <strong>Vite</strong> — inspired by <em>Stardew Valley</em>'s warm carved-wood UI with unmistakable Malaysian street-food charm.
</p>

<p align="center">
  <a href="https://onimusya.github.io/mamak-mania-fight/"><strong>▶ Play Live on GitHub Pages</strong></a>
</p>

---

## Features

- **Core Mamak Arcade Loop:** The Mamak Chef paces behind the wooden stall counter tossing **Roti Canai**, **Nasi Lemak**, **Satay**, and **Karipap** in varied parabolic arcs. Catch dishes on your silver tray to build combo multipliers (`x1` → `x2` → `x3` → `x5`) — missing normal food resets your combo only, while touching a bomb costs 1 of your 3 lives with a 16-bit pixel explosion!
- **Quick Dash / Slide:** Burst across the kopitiam floor (`Space` / `Shift` or mobile `DASH` button) to make clutch saves and dodge incoming bombs.
- **Teh Tarik Bonus:** Catch a glowing frothy glass of **Teh Tarik** sweeping down in a curved sinusoidal trajectory for **+150 × multiplier** points and a **+3 combo** boost.
- **Boss Event — Angry Mamak Chef (*AMUK!*):** Periodically the chef turns fiery red with steam puffs and hurls **5 objects in rapid succession** while the music speeds up and the screen shakes.
- **Unlockable Pasar Malam Mode:** Hit **1,000 points** or **survive 60 seconds** (saved in `localStorage`) to unlock the vibrant **Pasar Malam** night market with twinkling golden fairy lights, new stalls, **Ramly Burger**, **Apam Balik**, **Cendol**, **Keropok Lekor**, and sparking **Mercun** firecracker hazards.
- **Custom ElevenLabs BGM & SFX:** Includes 2 looping mode-specific BGM tracks (`bgm-mamak.mp3`, `bgm-pasar-malam.mp3`) and 10 custom arcade sound effects with persistent mute toggle.
- **Responsive Desktop & Mobile:** Crisp `480×270` 16:9 pixel-art canvas (`pixelArt: true`, `roundPixels: true`, `Phaser.Scale.FIT`) supporting keyboard, mouse drag, and mobile touch controls.

---

## Controls

| Action | Desktop | Mobile / Touch |
|--------|---------|----------------|
| **Move** | `A` / `D`, `←` / `→`, or mouse drag | Touch & drag across the playfield |
| **Dash / Slide** | `Space` or `Shift` | Tap the carved-wood **DASH** button |
| **Pause** | `P` or `Esc` (or `II` button) | Tap the **II** HUD button |
| **Mute / Unmute** | Click `SFX` / `SFX ON` button | Tap `SFX` / `SFX ON` button |

---

## Getting Started

### Prerequisites
- **Node.js** 18+ and **npm**

### Install & Run Locally
```bash
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` (or `http://localhost:5173/`) in your browser.

### Scripts
| Command | Description |
|---------|-------------|
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Type-check (`tsc --noEmit`) and build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm test` | Run all Vitest unit tests (`30` tests across 6 suites) |

---

## Project Structure

```text
mamak-mania-2d-ag/
├── assets/
│   ├── cover.jpg                 # README 16-bit pixel-art cover banner
│   ├── references/               # Design reference screens
│   ├── backgrounds/              # Mamak Stall & Pasar Malam backdrops
│   ├── sprites/                  # Character & item sprite sheets
│   └── audio/                    # Archive of ElevenLabs BGM & SFX MP3s
├── public/assets/                # Runtime game assets served by Vite
├── src/
│   ├── main.ts                   # Phaser 3 entry & pixel-art scale config
│   ├── types/game.ts             # Modes, food/hazard definitions, palette
│   ├── ui/WoodPanel.ts           # Stardew-style carved-wood panels & buttons
│   ├── systems/
│   │   ├── ScoreSystem.ts        # Scoring, combos & lives
│   │   ├── DifficultySystem.ts   # Smooth arcade escalation curves
│   │   ├── TehTarikSystem.ts     # Curved sinusoidal bonus trajectory
│   │   ├── BossSystem.ts         # Angry Mamak Chef 5-throw boss state machine
│   │   ├── StorageSystem.ts      # High scores, mute & Pasar Malam unlock
│   │   └── AudioSystem.ts        # Phaser SoundManager + ElevenLabs BGM/SFX
│   └── scenes/
│       ├── BootScene.ts          # Asset & audio preloader + animations
│       ├── TitleScene.ts         # Hanging signboard & Mode Selector
│       ├── GameScene.ts          # Core gameplay, HUD, Pause, VFX & Boss
│       └── GameOverScene.ts      # Run summary & instant replay
├── tests/                        # Vitest deterministic system unit tests
├── scripts/                      # Sprite processing & ElevenLabs audio scripts
└── docs/                         # SPEC.md, DESIGN.md, HANDOFFS.md, progress.html
```

---

## Documentation
- [Project Specification](docs/SPEC.md)
- [UI Style & Design Guide](docs/DESIGN.md)
- [Agent Handoffs Log](docs/HANDOFFS.md)
- [Live Progress Dashboard](docs/progress.html)
