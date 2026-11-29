# MAMAK MANIA — Agent Handoffs Log (`HANDOFFS.md`)

Chronological record of completed tasks, subagent owners, critic verdicts, and commits.

---

## 2026-11-28 — Project Bootstrap
- **Owner:** Lead Game Designer Agent
- **Status:** Completed
- **Summary:**
  - Initialized Git repository and secure `.gitignore`.
  - Created `AGENTS.md`, `docs/SPEC.md`, `docs/DESIGN.md`, `docs/HANDOFFS.md`, `docs/progress.html`, and `docs/tasks/{pending,in-progress,testing,done,failed}/`.
  - Populated initial task backlog in `docs/tasks/pending/`.
- **Next:** Generate pixel-art reference screens, backgrounds, UI kit, and sprite sheets in `assets/`.

---

## 2026-11-29 — Task 001: Pixel-Art Reference Screens & Sprite Assets
- **Owner:** Reference Screen Pixel Artist, Background Pixel Artist, Sprite Sheet Pixel Artist (`image-generator`) + Asset Processing Script (`scripts/process-assets.ps1`)
- **Status:** Done
- **Summary:**
  - Generated 3 cohesive 16-bit Stardew × Malaysian Mamak reference screens (`assets/references/ref-title-screen.jpg`, `ref-gameplay-mamak.jpg`, `ref-gameplay-pasarmalam.jpg`).
  - Generated and resized clean 16:9 game backgrounds (`public/assets/backgrounds/bg-mamak-day.png`, `bg-pasar-malam.png` at `480×270`).
  - Generated and border-flood-fill chroma-keyed transparent PNG sprite sheets (`chef-sheet.png` 4× `48×64`, `customer-sheet.png` 4× `48×56`, `items-sheet.png` 4×3 `28×28` + 12 individual item PNGs) preserving Cendol interior pink syrup.
- **Next:** Phase 1 Foundation (`task-20261128-002.md`) — scaffold Phaser 3 + TypeScript + Vite + Vitest, core systems, and playable arcade loop.

---

## 2026-11-29 — Task 002: Phase 1 Foundation
- **Builder:** Phase 1 Foundation Builder (`self`)
- **Critic:** Phase 1 Harsh Browser Critic (`browser`, fresh context)
- **Status:** Done (**PASS** after 2 critic fix iterations)
- **Summary:**
  - Scaffolded Phaser 3 + TypeScript + Vite + Vitest (`480×270`, `pixelArt: true`, `roundPixels: true`, `Phaser.Scale.FIT`).
  - Implemented deterministic `ScoreSystem`, `DifficultySystem`, `StorageSystem` with 17/17 Vitest unit tests passing.
  - Built `BootScene`, `TitleScene`, `GameScene`, `GameOverScene` with Top-counter Chef thrower, Hungry Customer movement + Dash/Slide, food catching, combo-only miss reset, and bomb/3-lives loop.
  - **Critic Loop Fixes:** Added foreground wooden counter occlusion crop so Chef stands behind counter; switched Phaser to `NO_CENTER` for exact `0px` symmetric mobile centering (`390×844` & `844×390`); gated touch `DASH` button on `(pointer: coarse)` + touch input; cleaned Title Screen flanking icons.
- **Next:** Phase 2 Experience (`task-20261128-003.md`) — Stardew-Malaysian UI upgrade, Teh Tarik curved bonus, Angry Mamak Chef 5-throw boss event, Pause overlay, and 16-bit procedural Web Audio SFX/BGM.

---

## 2026-11-29 — Task 003: Phase 2 Experience
- **Builder:** Phase 2 Experience Builder (`self`)
- **Critic:** Phase 2 Harsh Browser Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Upgraded UI to Stardew × Malaysian carved-wood & parchment carpentry (`WoodPanel.ts`), stacked two-line `"MAMAK / MANIA"` hanging signboard, pixel clock + 3 hearts HUD, 5-digit score + Golden Starburst Combo Badge, and full Pause modal (`P`/`Esc`/`II`).
  - Implemented **Teh Tarik Bonus** (`TehTarikSystem.ts`) with visible sinusoidal curved S-trajectory, golden glow aura, froth particles, +150 × multiplier pts, and +3 combo streak.
  - Implemented **Boss Event — Angry Mamak Chef** (`BossSystem.ts`) with chili-red `"AMUK! ANGRY CHEF!"` banner, fiery Chef + steam puffs, camera shake, faster BGM tempo, and 5-object fair barrage.
  - Implemented procedural 16-bit Web Audio API SFX + upbeat chiptune BGM (`AudioSystem.ts`) with persistent mute toggle and 0 console errors.
  - Vitest: **26/26 tests passed** across 5 suites; live Critic verified Title, HUD, Pause, Teh Tarik, Angry Chef Boss, and Mobile centering with 0 console/network errors.
- **Next:** Phase 3 Enhancement (`task-20261128-004.md`) — Pasar Malam Mode (unlock milestone, night-market backdrop & string lights, Pasar Malam foods & Mercun hazards, Title Screen mode selector) + Phase 2 Critic visual polish items.

---

## 2026-11-29 — Task 004: Phase 3 Enhancement & Final QA
- **Builder:** Phase 3 Enhancement Builder (`self`)
- **Critic:** Final QA Harsh Browser Critic (`browser`, fresh context)
- **Status:** Done (**FINAL PASS**)
- **Summary:**
  - Implemented **Pasar Malam Mode**: night-market backdrop (`bg-pasar-malam.png`), Chef occluded cleanly behind Pasar Malam stall counter (`depth=7`), twinkling warm golden fairy lights, Pasar Malam food roster (`ramly-burger`, `apam-balik`, `cendol`, `keropok-lekor`), and sparking red `mercun` firecracker hazards.
  - Implemented unlock milestone (`score >= 1000 || elapsedSeconds >= 60`) persisted in `localStorage` with Pandan-green `"PASAR MALAM UNLOCKED!"` celebration toast, fanfare SFX, and Title Screen carved-wood Mode Selector (plus per-mode separate high scores).
  - Applied all Phase 2 Critic polish fixes: Chef remains fiery red throughout full Angry Chef telegraph + 5-throw barrage; Golden Starburst Combo Badge pops cleanly off bottom-right of Score plaque; removed compact `SFX` button line artifact and Title amber halo; crisp `"MALAYSIAN STREET ARCADE"` subtitle.
  - Vitest: **30/30 tests passed** across 6 test suites; `tsc --noEmit && vite build` exited 0; live Critic verified Desktop (`1280×720`), reload persistence, Pasar Malam gameplay, and Mobile (`390×844`) with **0 console errors** and **50/50 HTTP 200** requests.
- **Release Status:** Complete & ready to play!

---

## 2026-11-29 — ElevenLabs BGM & SFX Audio Upgrade
- **Owner:** Lead Agent + ElevenLabs Audio QA Critic (`browser`)
- **Status:** Done (**PASS**)
- **Summary:**
  - Generated 12 custom ElevenLabs audio assets via `scripts/generate-elevenlabs-audio.mjs`: 2 full ElevenLabs Music tracks (`bgm-mamak.mp3`, `bgm-pasar-malam.mp3`) and 10 Sound Effects (`sfx-catch.mp3`, `sfx-teh-tarik.mp3`, `sfx-dash.mp3`, `sfx-miss.mp3`, `sfx-bomb.mp3`, `sfx-boss-warning.mp3`, `sfx-button.mp3`, `sfx-locked.mp3`, `sfx-unlock.mp3`, `sfx-gameover.mp3`).
  - Upgraded `BootScene.ts` and `AudioSystem.ts` to preload and play all MP3s via Phaser's `SoundManager` with bulletproof browser autoplay-unlock handling, mode-specific BGM, Angry Chef `1.12x` tempo boost, and combo pitch scaling.
  - Verified live (`45/45` HTTP 200 including all 12 MP3s, 0 console errors) and 30/30 Vitest tests + `tsc --noEmit && vite build` green.

---

## 2026-11-29 — Task 005: Option 1 Expansion (Malaysian Voices, Power-Ups & Sambal Fever)
- **Builder:** Option 1 Expansion Builder (`self`) + Power-Up Pixel Artist (`image-generator`)
- **Critic:** Option 1 Expansion QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Generated 5 ElevenLabs Malaysian voice callouts (`voice-order.mp3`, `voice-tarik.mp3`, `voice-amuk.mp3`, `voice-aduh.mp3`, `voice-fever.mp3`) via `eleven_multilingual_v2` and wired anti-overlap voice playback in `AudioSystem.ts`.
  - Generated & sliced transparent 16-bit sprites for **Milo Dinosaur** (`milo-dino.png`) and **Kopi O** (`kopi-o.png`).
  - Implemented `PowerUpSystem.ts`: 5s Milo Dinosaur food magnet (golden-chocolate ring + HUD timer pill, never pulls hazards), rare Kopi O +1 heart heal when `lives < 3`, and 6s **Sambal Fever** (`2×` score bonus + glowing border + banner at 20-combo streak).
  - Verified live (`49/49` HTTP 200, 0 console errors, Milo Dinosaur & Kopi O observed in-game) and **38/38 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Task 006: Mamak Menu Book, Achievements & Top-5 Arcade Leaderboard
- **Builder:** Progression & Menu Book Builder (`self`)
- **Critic:** Menu Book & Leaderboard QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Built `ProgressionSystem.ts` and extended `StorageSystem.ts` (100% backward compatible) for 11 collectible Malaysian dishes/drinks, 6 achievements (`ROTI MASTER`, `TARIK LEGEND`, `AMUK SURVIVOR`, `SAMBAL HERO`, `PASAR EXPLORER`, `MAMAK TAUKE`), and per-mode Top-5 arcade leaderboards with 3-letter initials.
  - Built Stardew-style carved-wood `MenuBookScene.ts` (`DISHES`, `BADGES`, `TOP 5` tabs) accessible from `TitleScene` and `GameOverScene`.
  - Wired in-run dish/stat tracking + badge unlock celebration toasts in `GameScene.ts` and interactive 3-letter arcade initials picker (`▲`/`▼` + keyboard A–Z + `SAVE`) on `GameOverScene.ts`.
  - Verified live (`50/50` HTTP 200, 0 console errors, end-to-end Top-5 save & reload persistence, Desktop `1280×720` & Mobile `390×844`) and **45/45 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Task 007: Unlockable Playable Characters & Mobile Swipe-to-Dash
- **Builder:** Character & Swipe-to-Dash Builder (`self`) + Unlockable Character Pixel Artist (`image-generator`)
- **Critic:** HEROES Character QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Generated & valley-sliced transparent 4-frame 16-bit sprite sheets for **Waiter Anep** (`anep-sheet.png`) and **Batik Uncle** (`uncle-sheet.png`).
  - Built `CharacterSystem.ts` + backward-compatible `selectedCharacter` persistence in `StorageSystem.ts`.
  - Added 4th **`HEROES`** tab in `MenuBookScene.ts`, wired selected character animations into `BootScene`, `TitleScene`, and `GameScene`, and added one-handed mobile horizontal **swipe-to-dash** (`|dx| >= 28px` within `200ms`).
  - Verified live (`50/50` HTTP 200, 0 console errors, Batik Uncle selection, reload persistence, active gameplay & mobile `390×844`) and **51/51 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Task 008: Chaotic Malaysian Gameplay Pack (Hero Perks, VIP Orders, Rainstorm/Durian, Oyen Cat)
- **Builder:** Gameplay Pack Builder (`self`) + Durian & Oyen Pixel Artist (`image-generator`)
- **Critic:** Gameplay Pack QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS** after 1 HUD spacing fix cycle)
- **Summary:**
  - Added **Unique Hero Perks** (`CharacterSystem.ts`, `MenuBookScene.ts`, `GameScene.ts`): Hungry Kid (`-25% DASH CD`), Waiter Anep (`+20% TRAY WIDTH`), Batik Uncle (`+25% TARIK/FEVER`).
  - Added **VIP Order Rush** (`VipOrderSystem.ts`): 16s kopitiam order slip with dish icons/progress, `+300` Tip Bonus, `+3` combo, and ElevenLabs `"Terima kasih! Tip besar!"` voice callout (`voice-tip.mp3`).
  - Added **Hujan Lebat Monsoon Rainstorm** (`WeatherSystem.ts`: diagonal pixel rain streaks, sideways wind curve, `+50%` rain score bonus) & **Bouncing Musang King Durian** (`durian.png`, bounces once with `BOING!`, `+250 × multiplier`).
  - Added **Cheeky Mamak Cat *Oyen*** (`oyen-sheet.png` + `sfx-meow.mp3`): trots across floor stealing dropped dishes, or dash past Oyen to pet it for `+2` combo & `+50` pts!
  - **Critic Fix Cycle:** Fixed VIP Order header vertical clearance (`132×36`, `y = 11`), narrowed `"AMUK! ANGRY CHEF!"` banner (`192px`) for clean separation, and stacked `"HUJAN! +50%"` cleanly centered (`x = 212`) below `MAGNET`.
  - Verified live (`50/50` HTTP 200, 0 console errors) and **59/59 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Task 009: Stardew-Style Story Introduction Screen
- **Builder:** Story Intro Builder (`self`)
- **Critic:** Story Intro QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS** after 1 TitleScene button alignment fix)
- **Summary:**
  - Built `StorySystem.ts` (3 funny Mamak Stall beats + 2 Pasar Malam beats) and backward-compatible `storySeen` persistence in `StorageSystem.ts`.
  - Built `StoryIntroScene.ts`: mode-matched backdrop, bobbing food/hazard showcase stage, Stardew carved-wood & parchment bottom dialogue box with animated portrait frame (Chef, Selected Hero, Angry Chef), typewriter text, `NEXT >` → `MAKAN!`, and `SKIP >>` (`Space`/`Enter`/`Esc` + tap).
  - Integrated auto-intro on first run per mode + top-left `STORY` replay button stacked cleanly beneath `MENU` on `TitleScene.ts`.
  - Verified live (`49/49` HTTP 200, 0 console errors, Desktop `1280×720` & Mobile `390×844`) and **64/64 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Task 010: Seamless Mid-Run Leveling, 4 Malaysian Chefs & 3 New Dishes
- **Builder:** Leveling & 4-Chef Pack Builder (`self`) + Pixel Artists (`image-generator`)
- **Critic:** Leveling & 4-Chef QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS** — 0 visual defects)
- **Summary:**
  - Generated & sliced 3 new 4-frame Chef sprite sheets (**Makcik Leha** `chef-leha-sheet.png`, **Chef Raju** `chef-raju-sheet.png`, **Master Sifu Ah Chong** `chef-sifu-sheet.png`) and 3 new Malaysian dishes (**Kuih Lapis**, **Roti Tissue**, **Char Kway Teow**).
  - Built `LevelSystem.ts` (`LV. 1` → `LV. 2` @ 400 pts / 28s → `LV. 3` @ 1,000 pts / 60s → `LV. 4` @ 1,800 pts / 95s → endless `LV. 5+` every +1,000 pts / +45s) with distinct throw cadence, opposite-arc double-tosses, spread scaling, and fiery wok-hei ember trails.
  - Added compact golden `LV. X` HUD badge, celebratory carved-wood Level-Up banner + wok-smoke Chef swap behind counter, `LEVEL REACHED` on `GameOverScene`, and expanded `MenuBookScene` `DISHES` tab to a clean 5×3 grid (14 dishes).
  - Verified live (`49/49` HTTP 200, 0 console errors, `LV.1` → `LV.2` Makcik Leha + Kuih Lapis → `LV.3` verified) and **68/68 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Mobile Portrait Malaysian Handheld Arcade Layout, Directional Joystick & DASH Button
- **Owner:** Lead Agent + Mobile Portrait Handheld QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Created edge-to-edge Malaysian themed portrait top/bottom backdrops (`mobile-portrait-top.jpg`, `mobile-portrait-bottom.jpg`) replacing dark letterbox bars on portrait phones (`@media (orientation: portrait) and (max-width: 900px)`).
  - Built `VirtualInput.ts` and `MobilePortraitDeck.ts` with a carved-wood **Directional Joystick (`MOVE`)** and chunky green **`DASH` (`BURST`)** arcade button wired into `GameScene.ts` (auto-hiding the duplicate in-canvas `DASH` button in portrait mode, and 100% hidden on desktop `1280×720`).
  - Verified live (`0` console errors, `0` failed requests, live joystick right/left movement & DASH burst at `390×844`, clean desktop `1280×720`) and **71/71 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — XP Progress Bar, Slower Leveling, 4 Malaysian Restaurants & Escalating Hazards
- **Builder:** XP Leveling, Restaurants & Hazards Builder (`self`) + `gemini-3.1-flash-image` (`media-gen`)
- **Critic:** XP & Multi-Restaurant QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS** — 0 visual defects)
- **Summary:**
  - Replaced rapid score/time jumps with slower XP-based leveling (`360 XP` → Lv. 2, `+520 XP` → Lv. 3, `+680 XP` → Lv. 4, `+850 XP` endless) and added a carved-wood **Level + XP Progress Bar** plaque (`LV. X [████░░░░]`) on the HUD.
  - Generated & wired 3 new Malaysian restaurant backgrounds with per-restaurant counter occlusion transitions: **Nyonya Kopitiam** (`bg-kopitiam-lv2.png`), **Jalan Alor Hawker** (`bg-hawker-lv3.png`), and **Wok Hei Rooftop** (`bg-wokhei-lv4.png`).
  - Generated & wired 3 new level-unlocked damaging hazards: **Chili Grenade** (`grenade.png` @ LV. 2+), fast diagonal **Firework Rocket** (`rocket.png` @ LV. 3+), and spinning **Flaming Wok** (`flaming-wok.png` @ LV. 4+).
  - Verified live (`0` console errors, `0` failed requests, LV. 1 XP bar fill, LV. 2 Nyonya Kopitiam transition with Makcik Leha occluded behind counter & Chili Grenade spawns) and **75/75 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — 5-Level Restaurant Cadence & Slow-Mo / Big Plate Boosters
- **Builder:** 5-Level Restaurant & Boosters Builder (`self`) + `gemini-3.1-flash-image` (`media-gen`)
- **Critic:** 5-Level & Boosters QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS** after fixing `SHUTDOWN` `physics.world` null guard)
- **Summary:**
  - Updated `LevelSystem.ts` and `types/game.ts` so restaurants, Chefs, new dishes, and new hazards change **every 5 levels** (`LV. 1–5` Mamak/Pasar Malam, `LV. 6–10` Nyonya Kopitiam, `LV. 11–15` Jalan Alor Hawker, `LV. 16+` Wok Hei Rooftop) with smooth per-level XP curve (`220 + (level - 1) * 60`).
  - Added **Slow-Motion Time Booster** (`slow-time.png`, `5.5s` at `0.52×` world speed while keeping player at 100% speed + icy-cyan shimmer) and **Big Dulang Plate Booster** (`big-plate.png`, `7.0s` with `+24px` wider catch hitbox + gleaming oversized tray visual).
  - Fixed `this.physics?.world` null guard during `GameScene` shutdown caught by Critic.
  - Verified live (`0` console errors, `50/50` HTTP `200`, clean Game Over transition, LV. 2 stays on Mamak Stall, both booster sprites verified) and **77/77 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Dirty Bar, Floor Waste Messes & Cleaning Items (Broom & Mop Bucket)
- **Builder:** Dirty Bar & Cleaning Items Builder (`self`) + `gemini-3.1-flash-image` (`media-gen`)
- **Critic:** Dirty Bar & Floor Mess QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Built `DirtSystem.ts` (`MAX_DIRT = 100`, `+12` dirt per missed food, full bar triggers Game Over, resets cleanly to `0` on Level Up, and scales Chef cleaner spawn probability dynamically from `0%` when spotless up to `24%` when critically dirty).
  - Generated & sliced two 16-bit cleaning sprites (`broom.png` `-30` dirt, `mop-bucket.png` `-45` dirt) thrown by the Chef with a bright cyan soap-bubble aura whenever the floor has mess.
  - Added a Stardew carved-wood **`DIRT`** progress bar below the top-left hearts plaque (olive → brown → orange-red → pulsing red, with `VIP ORDER` shifted cleanly below with zero overlap), progressive floor grime overlay, and 4 pixel-art floor mess variants (food splats, curry/sambal puddles, broken ceramic shards, crumbs + orbiting buzzing flies) that clear proportionally when catching cleaners and wash away completely on Level Up.
  - Wired `"KEDAI TOO DIRTY!"` Game Over reason into `GameScene.ts` and `GameOverScene.ts`.
  - Verified live (`0` console errors, `50/50` HTTP `200` including `broom.png` & `mop-bucket.png`, rising DIRT bar & zero overlap with `VIP ORDER`, floor messes, `broom.png` spawn, and `"KEDAI TOO DIRTY!"` Game Over transition) and **83/83 Vitest tests** + `tsc --noEmit && vite build` passed.

---

## 2026-11-29 — Story Telling Screen ElevenLabs Voice-Over
- **Owner:** Lead Agent + Story Voice-Over QA Critic (`browser`, fresh context)
- **Status:** Done (**PASS**)
- **Summary:**
  - Generated 5 ElevenLabs `eleven_multilingual_v2` narration clips via `scripts/generate-story-voices.mjs` using distinct character voices (George for Chef Mamak / Angry Chef, Charlie for Hero): `voice-story-mamak-1.mp3`, `voice-story-mamak-2.mp3`, `voice-story-mamak-3.mp3`, `voice-story-pasar-1.mp3`, `voice-story-pasar-2.mp3`.
  - Wired `voiceKey` into `StorySystem.ts`, preloaded all 5 clips in `BootScene.ts`, added `playStoryVoice()`, `isVoicePlaying()`, and smooth `setBgmDucking()` (`0.42` → `0.14`) in `AudioSystem.ts`.
  - Upgraded `StoryIntroScene.ts` with automatic beat-by-beat narration playback, animated 3-bar golden pixel voice-wave visualizer next to the speaker nameplate, top-right `SFX`/`OFF` mute toggle (replays beat narration on unmute), and clean voice stop + BGM volume restore on beat advance, skip, or scene exit.
  - Verified live (`0` console errors, `0` failed requests, all 5 `voice-story-*.mp3` HTTP `200`, mute/unmute toggle, and Beat 1 → Beat 2 → Beat 3 → `MAKAN!` → `GameScene` flow) and **83/83 Vitest tests** + `tsc --noEmit && vite build` passed.
