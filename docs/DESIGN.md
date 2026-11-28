# MAMAK MANIA — UI Style & Design Guide (`DESIGN.md`)

## 1. Visual Direction: Stardew Valley × Malaysian Mamak
We blend **Stardew Valley's** cozy, tactile 16-bit pixel-art craftsmanship with **Malaysian Mamak & Pasar Malam** warmth, humor, and colour:
- **Carved-Wood & Parchment Panels:** Menus, plaques, dialogue banners, and HUD frames use chunky 2px–3px dark-espresso outlines, beveled warm teakwood borders (lighter caramel highlight top/left, deep mahogany shadow bottom/right), corner brass rivets or rattan accents, and warm cream/parchment interiors.
- **Malaysian Cultural Motifs:** Kopitiam green-and-cream mosaic tiles, iconic red/blue plastic Mamak stools, stainless-steel roti canai griddle (*kuali*), colourful striped canvas awnings, glowing Pasar Malam warm fairy-light bulbs, and playful Malaysian food typography.
- **Expressive Comedy:** Chunky, readable 16-bit character silhouettes with exaggerated squash-and-stretch on catch, wide-eyed panic when dashing past a bomb, and fiery red steam when the Mamak Chef enters Angry Boss mode.

## 2. Color Palette

### UI Wood & Parchment (Stardew-Inspired)
| Token | Hex | Usage |
|-------|-----|-------|
| `--wood-outline` | `#2B1810` | Outer crisp pixel border & dark text |
| `--wood-dark` | `#5C321C` | Bottom/right bevel shadow |
| `--wood-mid` | `#8F563B` | Primary carved teakwood frame |
| `--wood-light` | `#C78A56` | Top/left bevel highlight |
| `--parchment` | `#F6E7C8` | Panel interior background |
| `--parchment-shade` | `#E4CCA0` | Recessed slot / divider tint |
| `--gold-accent` | `#F4B41B` | Score stars, Teh Tarik glow, combo badge |
| `--chili-red` | `#D93829` | Lives hearts, Angry Chef banner, bomb danger |
| `--pandan-green` | `#4E9F3D` | Positive action buttons, unlock toast |

### Environments
- **Mamak Stall (Day/Evening Glow):** Warm tropical sunset sky (`#FFB36B` → `#FF7B54`), terracotta roof awning, cream/teal kopitiam tiles, warm wooden counter, bustling street-side ambiance.
- **Pasar Malam (Night Market):** Deep indigo twilight sky (`#1A1B3A` → `#2E2759`), warm golden string lights (`#FFE066`), magenta/emerald/amber stall canopies, festive night-market glow with high contrast against falling food.

## 3. Typography
- **Display & HUD Font:** Crisp pixel bitmap/retro font (`"Press Start 2P"`, fallback `monospace` with crisp pixel sizing) paired with dark-brown drop shadows (`#2B1810`) on warm parchment or bright gold text on wooden plaques.
- **Readability Rules:**
  - Minimum readable pixel size at native `480×270` is `8px` for labels and `10px–16px` for scores/titles.
  - High contrast: dark espresso (`#2B1810`) on parchment (`#F6E7C8`), or cream/gold on dark wood (`#5C321C`).

## 4. Screen & HUD Layout (`480×270` Native 16:9)
- **Top HUD Strip (Compact, Non-Obstructive):**
  - **Top-Left:** Carved-wood plaque with **Lives** (3 pixel hearts) + **Timer** (`00:00`).
  - **Top-Center:** Clear open space above the Mamak Chef's counter (reserved for **Angry Chef Warning Banner** & **Unlock Toast**).
  - **Top-Right:** Carved-wood plaque with **Score**, **Combo Badge** (`x2`, `x3`, `x5` with bounce), and compact **Pause / Mute** pixel icon buttons.
- **Playfield Zones:**
  - **Upper Band (`y: 34–86`):** Mamak Stall awning, Chef pacing behind the counter (`y ≈ 64`), griddle/signboard props.
  - **Mid-Air Catch Zone (`y: 86–215`):** Clean, uncluttered trajectory zone so food, curved Teh Tarik, and sparking bombs read instantaneously.
  - **Ground Lane (`y: 215–254`):** Sidewalk/kopitiam tiled floor where the Hungry Customer runs & dashes (`y ≈ 228`), plus a subtle **Dash Cooldown Pip** near the bottom-left/under player.
- **Mobile Touch Ergonomics:**
  - Drag anywhere in the lower playfield to position the character smoothly.
  - Tactile carved-wood **DASH** button in the bottom-right corner on touch/mobile viewports (never obscuring the player's feet).

## 5. Animation & Juice Checklist
- **Chef:** Idle bounce, Pace left/right, Wind-up + Toss frame, Enraged fiery shake (Boss).
- **Customer:** Idle bounce, Run cycle, Happy Catch squash-and-stretch, Dash/Slide dust trail, Hurt blink & knockback.
- **Items:** Gentle spin/bob on food, sparkling fuse on bombs, shimmering golden froth trail on Teh Tarik.
- **Feedback:** Floating `+30` / `TARIK! +300` popups, crumb/spark particles, subtle camera shake on bomb hit & Angry Chef activation, wooden button press-down states.
