# MAMAK MANIA — Project Specification (`SPEC.md`)

## 1. Vision & Identity
**MAMAK MANIA** is a casual, chaotic 16-bit pixel-art arcade survival game celebrating Malaysian Mamak stall and Pasar Malam (night market) food culture. It pairs Stardew Valley–inspired warm carved-wood & parchment UI with lively Malaysian kopitiam/mamak energy, expressive pixel animations, and snappy 1–3 minute arcade sessions.

## 2. Target Platform & Technical Stack
- **Platform:** Responsive Web (Desktop + Mobile)
- **Aspect Ratio & Resolution:** 16:9 Landscape (`480×270` native pixel-art resolution, scaled via `Phaser.Scale.FIT` + `CENTER_BOTH`, `pixelArt: true`, `roundPixels: true`)
- **Engine & Build:** Phaser 3 (`phaser@^3.88.2`), TypeScript, Vite
- **Testing:** Vitest (deterministic gameplay/scoring/difficulty/unlock logic) + Live Browser/Playwright Critic verification (desktop `1280×720` & mobile viewports)
- **Audio:** Procedural 16-bit Web Audio API SFX + upbeat chiptune BGM with mute/volume controls
- **Persistence:** `localStorage` for per-mode high scores, audio mute preference, and Pasar Malam unlock state

## 3. Core Gameplay Loop & Rules
1. **Top Mamak Stall Counter:** The Mamak Chef paces left and right behind the wooden/tiled stall counter at the top of the screen, telegraphing throws with a brief wind-up and tossing Malaysian dishes downward in varied parabolic arcs.
2. **Player Movement & Catching:** The player controls a **Hungry Mamak Customer** holding a silver tray along the ground lane.
   - **Desktop Controls:** `A`/`D` or `←`/`→` (plus optional mouse/pointer drag), `Space` or `Shift` to **Dash/Slide** (short burst of speed + invulnerability-free dodge/save with brief cooldown indicator).
   - **Mobile Controls:** Smooth touch-drag across the playfield + dedicated pixel-art **DASH** button (or quick swipe/tap) for clutch saves.
3. **Scoring & Combos:**
   - Catching food on the tray awards base points multiplied by the active Combo Multiplier (`x1` at 0–4 streak, `x2` at 5–9, `x3` at 10–19, `x5` at 20+).
   - **Missing normal food resets the combo streak to 0 (`x1`) ONLY** — it does **not** cost a life, keeping the arcade flow forgiving and encouraging risky chases for Teh Tarik and high combos.
4. **Bombs & Survival (3 Lives):**
   - Player starts with **3 Lives** (displayed as pixel hearts / kopi cups).
   - Unexpected **Bombs** (Mamak spice/wok bombs in Day mode; *Mercun* firecrackers in Pasar Malam mode) are tossed among the food with distinct silhouettes, sparks, and warning telegraphing.
   - Touching a bomb costs **1 Life**, triggers brief invulnerability frames (1.2s blink), camera shake, and resets combo.
   - Reaching **0 Lives** ends the run and transitions to the Game Over summary plaque (score, best score, max combo, time survived, unlock status, instant Retry / Menu buttons).
5. **Difficulty Escalation:**
   - Survival timer continuously ramps difficulty: shorter throw intervals, faster fall/arc speeds, wider horizontal spread, and higher bomb probability (capped at fair, reactable bounds).

## 4. Three Signature Features
1. **Teh Tarik Bonus:**
   - Spawns periodically with a distinct golden-amber glow and frothy foam trail.
   - Travels along a **sweeping curved (sinusoidal) horizontal trajectory** as it descends, making it thrilling to track.
   - Catching it awards **+150 base points × multiplier**, **+3 combo streak**, a frothy splash VFX, and a joyful *"TARIK!"* callout.
2. **Boss Event — Angry Mamak Chef:**
   - Triggers every ~25 seconds (or milestone cadence) during a run.
   - Displays a dramatic Stardew-styled warning banner (`"AMUK! ANGRY CHEF!"`), chef turns fiery red with steam/anger icon, BGM tempo intensifies, and the chef hurls **5 objects in rapid succession** (guaranteed mix of high-value food + 1–2 dodgeable bombs) across varied arcs before cooling down.
3. **Pasar Malam Mode (Unlockable Stage):**
   - **Unlock Milestone:** Reach **1,000 points** OR **survive 60 seconds** in Mamak Stall (Day) mode. Saved in `localStorage` with an in-run celebration toast (`"PASAR MALAM UNLOCKED!"`).
   - Once unlocked, selectable on the Title Screen via a carved-wood mode toggle (**Mamak Stall** vs **Pasar Malam**).
   - **Distinct Identity:** Warm twilight/night-market backdrop with glowing string lights, colourful canopy tents, bustling stalls; Pasar Malam dish roster (**Ramly Burger**, **Apam Balik**, **Cendol**, **Keropok Lekor**); glowing **Mercun (Firecracker)** hazards; slightly faster, spicier arcade pacing and separate high-score tracking.

## 5. Food & Hazard Roster

| Mode | Item | Base Pts | Behavior |
|------|------|----------|----------|
| Mamak Stall | Roti Canai | 20 | Classic arc, slight flutter |
| Mamak Stall | Nasi Lemak | 30 | Standard parabolic arc |
| Mamak Stall | Satay Skewers | 40 | Faster, tighter arc |
| Mamak Stall | Karipap (Curry Puff) | 25 | Standard arc |
| Both Modes | **Teh Tarik (Bonus)** | **150** | **Curved sinusoidal trajectory + +3 combo** |
| Mamak Stall | Mamak Bomb | -1 Life | Fuse sparks, dark round silhouette, hazard glow |
| Pasar Malam | Ramly Burger | 35 | Hearty arc |
| Pasar Malam | Apam Balik | 30 | Slight floaty arc |
| Pasar Malam | Cendol Bowl | 50 | Fast high-value drop |
| Pasar Malam | Keropok Lekor | 25 | Quick arc |
| Pasar Malam | Mercun (Firecracker) | -1 Life | Red firecracker bundle with bright sparks |

## 6. Three-Phase Implementation Plan & Acceptance Criteria

### Phase 1: Foundation (Core Architecture, Playable Loop & Controls)
- **Deliverables:** Vite + TypeScript + Phaser 3 scaffold; asset manifest & preloader; deterministic pure-TS game logic modules (`ScoreSystem`, `DifficultySystem`, `StorageSystem`) with Vitest unit tests; Title → Gameplay → Game Over scenes; Top-counter Mamak Chef thrower; Hungry Customer movement + Dash/Slide (keyboard, mouse, and mobile touch); food catching, combo reset on ground miss, bomb damage/3-lives/game-over loop.
- **Acceptance Criteria:**
  1. `npm run build` and `npm test` pass with zero TypeScript or test errors.
  2. Game boots cleanly into Title Screen, starts a run, and transitions to Game Over at 0 lives with working Restart.
  3. Player moves smoothly and dashes with cooldown feedback on both desktop (`1280×720`) and mobile viewports.
  4. Catching food increases score & combo; missing food resets combo without costing a life; hitting a bomb deducts 1 life with invulnerability frames.
  5. Pixel art renders crisp (`pixelArt: true`, `roundPixels: true`, no blurry scaling).
  6. Independent Critic verifies the live running app on desktop and mobile with zero blocking issues.

### Phase 2: Experience (Stardew × Malaysian UI, Juice, Audio & Signature Features)
- **Deliverables:** Stardew Valley–inspired Malaysian carved-wood & parchment HUD, signboard Title Screen, Pause overlay, and Game Over ledger; **Teh Tarik Bonus** sinusoidal curved trajectory + splash VFX; **Boss Event — Angry Mamak Chef** (warning banner, enraged chef state, 5-object rapid barrage, cooldown); comical squash-and-stretch catch/hit animations, floating score popups, particle bursts; procedural 16-bit Web Audio SFX + chiptune BGM with mute/volume controls; `localStorage` high-score persistence.
- **Acceptance Criteria:**
  1. All screens (Title, HUD, Pause, Game Over) match `docs/DESIGN.md` with carved-wood bevels, warm parchment contrast, and uncluttered playfield visibility.
  2. Teh Tarik spawns with visible curved/sinusoidal motion and awards bonus points + combo + splash VFX when caught.
  3. Angry Mamak Chef triggers reliably, telegraphs clearly, launches exactly 5 rapid objects, and cleanly resumes normal flow.
  4. Audio initializes cleanly after user gesture, mute toggle persists, and zero Web Audio/console errors occur.
  5. High scores persist across page reloads.
  6. Independent Critic verifies and approves all live screens & signature events on desktop and mobile.

### Phase 3: Enhancement (Pasar Malam Mode, Difficulty Polish & Final QA)
- **Deliverables:** Pasar Malam unlock milestone (`score >= 1000 || elapsedSeconds >= 60`) persisted in `localStorage` with in-run celebration toast; Title Screen mode selector (Mamak Stall vs Pasar Malam); Pasar Malam night-market backdrop, Pasar Malam food set, and Mercun firecracker hazards; difficulty tuning, final responsive/edge-case polish, full regression test pass, and final `docs/progress.html` update.
- **Acceptance Criteria:**
  1. Unlocking Pasar Malam via 1,000 pts or 60s survival displays toast, saves to `localStorage`, and unlocks the Title Screen mode toggle across reloads.
  2. Pasar Malam mode renders its distinct night-market atmosphere, unique food roster, Mercun hazards, and separate high-score tracking.
  3. Full Vitest suite + live desktop & mobile Critic verification pass with zero console errors, zero visual regressions, and preferred visual/UX quality.
