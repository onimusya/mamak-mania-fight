# MAMAK MANIA — Agent Operating Guide (`AGENTS.md`)

## Project Overview
**MAMAK MANIA** is a cute, colourful 16-bit pixel-art arcade survival game celebrating Malaysian Mamak and Pasar Malam food culture, built with **Phaser 3 + TypeScript + Vite** (`480×270` native 16:9 pixel-art canvas scaled with `Phaser.Scale.FIT`, `pixelArt: true`, `roundPixels: true`).

## Essential Documents
- [docs/SPEC.md](docs/SPEC.md) — Full product specification, mechanics, 3-phase roadmap, and acceptance criteria.
- [docs/DESIGN.md](docs/DESIGN.md) — Stardew Valley × Malaysian Mamak pixel-art UI, color palette, typography, layout, and animation direction.
- [docs/HANDOFFS.md](docs/HANDOFFS.md) — Chronological log of completed tasks, subagent owners, critic verdicts, and commits.
- [docs/progress.html](docs/progress.html) — Live progress dashboard (build status, screenshots, critic verdicts, test evidence, blockers, next gaps).

## Session Startup Protocol
When starting a new session:
1. Check `docs/tasks/in-progress/` first — resume and finish any in-progress tasks before starting new ones.
2. Check `docs/tasks/failed/` — inspect failure reasons and move back to `pending/` once clarified or ready to fix.
3. Check `docs/tasks/testing/` — run critic/QA verification on completed builds.
4. Check `docs/tasks/pending/` — pick the next highest-priority task.
5. Read `docs/HANDOFFS.md` for recent context.

## Task Lifecycle (`docs/tasks/`)
One file per task: `task-{YYYYMMDD}-{NNN}.md` (includes owner subagent role, scope, files, and acceptance criteria).
- `pending/` → New tasks awaiting work.
- `in-progress/` → Currently under active development.
- `testing/` → Implementation complete; awaiting independent critic verification.
- `done/` → Critic verified & all tests passing.
- `failed/` → Failed critic or test verification; includes failure evidence and next fix steps before returning to `pending/`.

## Engineering & QA Rules
1. **Builder + Harsh Critic Separation:** Every major task is implemented by a Builder subagent and verified by a separate fresh-context Critic subagent. Critics must operate the live running app (desktop `1280×720` and mobile viewports) and inspect real screenshots/output — never trust builder claims alone.
2. **Loop Until Preferred:** If a Critic identifies gaps or visual/gameplay defects, send the evidence back to a Builder to fix and re-verify until Critics approve.
3. **Commit Every Completed Task:** Always make a clean, descriptive git commit when a task moves to `done/`, and update `docs/HANDOFFS.md` and `docs/progress.html`.
4. **Pixel Art Crispness:** Never blur pixel art. Keep `pixelArt: true`, `roundPixels: true`, integer coordinates where possible, and `image-rendering: pixelated` in CSS.
5. **Security & Hygiene:** Never commit secrets, `.env` files, or `node_modules/`.
