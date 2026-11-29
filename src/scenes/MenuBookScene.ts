import Phaser from 'phaser';
import { audioSystem } from '../systems/AudioSystem';
import { isCharacterUnlocked, PLAYABLE_CHARACTERS } from '../systems/CharacterSystem';
import {
  ACHIEVEMENTS,
  COLLECTIBLE_DISHES,
  getAchievementProgress,
  MAX_LEADERBOARD_ENTRIES,
  MAX_PLAYER_NAME_LENGTH,
  sanitizePlayerName,
} from '../systems/ProgressionSystem';
import { storageSystem } from '../systems/StorageSystem';
import {
  FONT_FAMILY,
  formatTimeMMSS,
  type GameMode,
  NATIVE_HEIGHT,
  NATIVE_WIDTH,
  PALETTE,
  setDebugState,
} from '../types/game';
import {
  createWoodButton,
  createWoodPanel,
  drawStarburstBadge,
  type WoodButtonHandle,
} from '../ui/WoodPanel';

export type MenuBookTab = 'dishes' | 'badges' | 'top5' | 'heroes';

export interface MenuBookInitData {
  tab?: MenuBookTab;
  mode?: GameMode;
}

export class MenuBookScene extends Phaser.Scene {
  private activeTab: MenuBookTab = 'dishes';
  private leaderboardMode: GameMode = 'mamak';
  private tabButtons: Record<MenuBookTab, WoodButtonHandle> | null = null;
  private contentContainer?: Phaser.GameObjects.Container;
  private leaving = false;

  // Player Name Box state (saved in localStorage)
  private editingName = false;
  private draftPlayerName = '';
  private nameBoxGfx?: Phaser.GameObjects.Graphics;
  private nameBoxText?: Phaser.GameObjects.Text;
  private nameStatusText?: Phaser.GameObjects.Text;
  private cursorVisible = true;
  private cursorTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('MenuBookScene');
  }

  init(data?: MenuBookInitData): void {
    this.activeTab = data?.tab ?? 'dishes';
    this.leaderboardMode = data?.mode ?? 'mamak';
    this.leaving = false;
    this.tabButtons = null;
    this.editingName = false;
    this.draftPlayerName = storageSystem.getPlayerName();
    this.nameBoxGfx = undefined;
    this.nameBoxText = undefined;
    this.nameStatusText = undefined;
    this.cursorVisible = true;
  }

  create(): void {
    audioSystem.startBgm('mamak');

    setDebugState({
      scene: 'MenuBookScene',
      mode: this.leaderboardMode,
      paused: false,
      muted: audioSystem.isMuted(),
      pasarMalamUnlocked: storageSystem.isPasarMalamUnlocked(),
      selectedCharacter: storageSystem.getSelectedCharacter(),
    });

    // Day Mamak background + warm dark espresso vignette
    this.add.image(0, 0, 'bg-mamak-day').setOrigin(0, 0).setDepth(0);
    const vignette = this.add.graphics().setDepth(1);
    vignette.fillStyle(PALETTE.woodOutline, 0.62);
    vignette.fillRect(0, 0, NATIVE_WIDTH, NATIVE_HEIGHT);

    // Main Stardew carved-wood & parchment Menu Book ledger
    createWoodPanel(this, 24, 24, 432, 224, {
      fillColor: PALETTE.parchment,
      rivets: true,
    }).setDepth(10);

    // Subtle header divider line
    const divider = this.add.graphics().setDepth(11);
    divider.fillStyle(PALETTE.woodMid, 0.7);
    divider.fillRect(34, 58, 412, 2);

    // BACK button (top-right inside ledger)
    createWoodButton(this, {
      x: 414,
      y: 43,
      width: 56,
      height: 20,
      label: 'BACK',
      fontSize: 7,
      variant: 'chili',
      depth: 15,
      onClick: () => this.goBack(),
    });

    // Content container (rebuilt on tab/mode switch)
    this.contentContainer = this.add.container(0, 0).setDepth(12);

    this.renderTabs();
    this.renderTabContent();

    this.cursorTimer = this.time.addEvent({
      delay: 420,
      loop: true,
      callback: () => {
        if (!this.editingName) return;
        this.cursorVisible = !this.cursorVisible;
        this.refreshNameBox();
      },
    });

    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (this.leaving) return;

      if (this.editingName && this.activeTab === 'top5') {
        if (event.key === 'Escape') {
          this.editingName = false;
          this.draftPlayerName = storageSystem.getPlayerName();
          this.refreshNameBox();
          return;
        }
        if (event.key === 'Enter') {
          this.savePlayerName();
          return;
        }
        if (event.key === 'Backspace') {
          audioSystem.unlock();
          audioSystem.playButton();
          this.draftPlayerName = this.draftPlayerName.slice(0, -1);
          this.cursorVisible = true;
          this.refreshNameBox();
          return;
        }
        if (/^[a-zA-Z0-9]$/.test(event.key) && this.draftPlayerName.length < MAX_PLAYER_NAME_LENGTH) {
          audioSystem.unlock();
          audioSystem.playButton();
          this.draftPlayerName += event.key.toUpperCase();
          this.cursorVisible = true;
          this.refreshNameBox();
        }
        return;
      }

      if (event.key === 'Escape') {
        this.goBack();
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cursorTimer?.remove();
    });
  }

  private renderTabs(): void {
    if (this.tabButtons) {
      for (const btn of Object.values(this.tabButtons)) {
        btn.container.destroy();
      }
    }

    const makeTab = (tab: MenuBookTab, x: number, label: string): WoodButtonHandle =>
      createWoodButton(this, {
        x,
        y: 43,
        width: 78,
        height: 22,
        label,
        fontSize: 7,
        variant: this.activeTab === tab ? 'gold' : 'wood',
        depth: 15,
        onClick: () => {
          if (this.activeTab === tab) return;
          this.editingName = false;
          this.activeTab = tab;
          this.renderTabs();
          this.renderTabContent();
        },
      });

    this.tabButtons = {
      dishes: makeTab('dishes', 75, 'DISHES'),
      badges: makeTab('badges', 159, 'BADGES'),
      top5: makeTab('top5', 243, 'TOP 5'),
      heroes: makeTab('heroes', 327, 'HEROES'),
    };
  }

  private renderTabContent(): void {
    if (!this.contentContainer) return;
    this.contentContainer.removeAll(true);

    if (this.activeTab === 'dishes') {
      this.renderDishesTab(this.contentContainer);
    } else if (this.activeTab === 'badges') {
      this.renderBadgesTab(this.contentContainer);
    } else if (this.activeTab === 'top5') {
      this.renderTop5Tab(this.contentContainer);
    } else {
      this.renderHeroesTab(this.contentContainer);
    }
  }

  private renderDishesTab(parent: Phaser.GameObjects.Container): void {
    const saveData = storageSystem.load();
    const collectedCount = COLLECTIBLE_DISHES.filter(
      (dish) => (saveData.dishCounts[dish.key] ?? 0) > 0,
    ).length;

    parent.add(
      this.add
        .text(38, 68, 'MAMAK & PASAR MENU', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5),
    );

    parent.add(
      this.add
        .text(442, 68, `COLLECTED: ${collectedCount}/${COLLECTIBLE_DISHES.length}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color:
            collectedCount === COLLECTIBLE_DISHES.length
              ? PALETTE.hex.pandanGreen
              : PALETTE.hex.woodDark,
        })
        .setOrigin(1, 0.5),
    );

    const startX = 37;
    const startY = 78;
    const cols = 5;
    const cellW = 77;
    const cellH = 49;
    const gapX = 5;
    const gapY = 5;

    const g = this.add.graphics();
    parent.add(g);

    COLLECTIBLE_DISHES.forEach((dish, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = startX + col * (cellW + gapX);
      const cy = startY + row * (cellH + gapY);
      const count = saveData.dishCounts[dish.key] ?? 0;
      const discovered = count > 0;

      g.fillStyle(discovered ? 0xfbf0d9 : PALETTE.parchmentShade, 1);
      g.fillRect(cx, cy, cellW, cellH);
      g.lineStyle(1, discovered ? PALETTE.woodMid : 0xb89b72, 0.9);
      g.strokeRect(cx, cy, cellW, cellH);

      const icon = this.add.image(cx + Math.round(cellW / 2), cy + 19, dish.key);
      icon.setDisplaySize(22, 22);
      if (!discovered) {
        icon.setTint(PALETTE.woodOutline);
        icon.setAlpha(0.45);
      }
      parent.add(icon);

      if (discovered) {
        parent.add(
          this.add
            .text(cx + cellW - 3, cy + 7, `x${count}`, {
              fontFamily: FONT_FAMILY,
              fontSize: '5px',
              color: PALETTE.hex.pandanGreen,
            })
            .setOrigin(1, 0.5),
        );
      }

      parent.add(
        this.add
          .text(cx + Math.round(cellW / 2), cy + 40, discovered ? dish.name : '???', {
            fontFamily: FONT_FAMILY,
            fontSize: '5px',
            color: discovered ? PALETTE.hex.woodOutline : PALETTE.hex.woodMid,
          })
          .setOrigin(0.5),
      );
    });

    // 15th decorative slot in 5x3 grid
    const emptyX = startX + 4 * (cellW + gapX);
    const emptyY = startY + 2 * (cellH + gapY);
    g.fillStyle(PALETTE.parchmentShade, 0.55);
    g.fillRect(emptyX, emptyY, cellW, cellH);
    g.lineStyle(1, 0xb89b72, 0.5);
    g.strokeRect(emptyX, emptyY, cellW, cellH);

    parent.add(
      this.add
        .text(emptyX + Math.round(cellW / 2), emptyY + 24, `CATCH ALL\n${COLLECTIBLE_DISHES.length} DISHES!`, {
          fontFamily: FONT_FAMILY,
          fontSize: '5px',
          color: PALETTE.hex.woodMid,
          align: 'center',
          lineSpacing: 4,
        })
        .setOrigin(0.5),
    );
  }

  private renderBadgesTab(parent: Phaser.GameObjects.Container): void {
    const saveData = storageSystem.load();
    const earnedCount = ACHIEVEMENTS.filter(
      (def) => getAchievementProgress(def, saveData).unlocked,
    ).length;

    parent.add(
      this.add
        .text(38, 68, 'MAMAK ACHIEVEMENTS', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5),
    );

    parent.add(
      this.add
        .text(442, 68, `UNLOCKED: ${earnedCount}/${ACHIEVEMENTS.length}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color:
            earnedCount === ACHIEVEMENTS.length
              ? PALETTE.hex.pandanGreen
              : PALETTE.hex.woodDark,
        })
        .setOrigin(1, 0.5),
    );

    const startX = 36;
    const startY = 78;
    const cols = 2;
    const cardW = 200;
    const cardH = 49;
    const gapX = 8;
    const gapY = 5;

    const g = this.add.graphics();
    parent.add(g);

    ACHIEVEMENTS.forEach((def, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const progress = getAchievementProgress(def, saveData);

      // Card background
      g.fillStyle(progress.unlocked ? 0xfff3c4 : PALETTE.parchmentShade, 1);
      g.fillRect(cx, cy, cardW, cardH);
      g.lineStyle(1, progress.unlocked ? PALETTE.goldAccent : PALETTE.woodMid, 1);
      g.strokeRect(cx, cy, cardW, cardH);

      // Badge emblem on left
      const iconX = cx + 22;
      const iconY = cy + 24;
      if (progress.unlocked) {
        drawStarburstBadge(
          g,
          iconX,
          iconY,
          12,
          PALETTE.goldAccent,
          PALETTE.woodOutline,
          PALETTE.pandanGreen,
        );
        // Crisp pixel checkmark inside golden badge
        g.fillStyle(PALETTE.woodOutline, 1);
        g.fillRect(iconX - 4, iconY, 2, 2);
        g.fillRect(iconX - 2, iconY + 2, 2, 2);
        g.fillRect(iconX, iconY, 2, 2);
        g.fillRect(iconX + 2, iconY - 2, 2, 2);
        g.fillRect(iconX + 4, iconY - 4, 2, 2);
      } else {
        drawStarburstBadge(g, iconX, iconY, 11, 0xcab596, PALETTE.woodMid);
        parent.add(
          this.add
            .text(iconX, iconY, '?', {
              fontFamily: FONT_FAMILY,
              fontSize: '7px',
              color: PALETTE.hex.woodDark,
            })
            .setOrigin(0.5),
        );
      }

      // Badge title
      parent.add(
        this.add
          .text(cx + 42, cy + 12, def.title, {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: progress.unlocked ? PALETTE.hex.woodOutline : PALETTE.hex.woodDark,
          })
          .setOrigin(0, 0.5),
      );

      // Requirement text
      parent.add(
        this.add
          .text(cx + 42, cy + 25, def.description, {
            fontFamily: FONT_FAMILY,
            fontSize: '5px',
            color: PALETTE.hex.woodMid,
          })
          .setOrigin(0, 0.5),
      );

      // Unlocked label OR progress counter + mini bar
      if (progress.unlocked) {
        parent.add(
          this.add
            .text(cx + 42, cy + 38, 'UNLOCKED!', {
              fontFamily: FONT_FAMILY,
              fontSize: '6px',
              color: PALETTE.hex.pandanGreen,
            })
            .setOrigin(0, 0.5),
        );
      } else {
        parent.add(
          this.add
            .text(cx + 42, cy + 38, `${progress.current}/${progress.target}`, {
              fontFamily: FONT_FAMILY,
              fontSize: '6px',
              color: PALETTE.hex.woodDark,
            })
            .setOrigin(0, 0.5),
        );

        const barX = cx + 112;
        const barY = cy + 35;
        const barW = 78;
        const barH = 6;
        const ratio = Math.min(1, progress.target > 0 ? progress.current / progress.target : 0);
        g.fillStyle(PALETTE.woodOutline, 0.7);
        g.fillRect(barX, barY, barW, barH);
        g.fillStyle(0xd8c196, 1);
        g.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);
        if (ratio > 0) {
          g.fillStyle(PALETTE.goldAccent, 1);
          g.fillRect(barX + 1, barY + 1, Math.max(2, Math.round((barW - 2) * ratio)), barH - 2);
        }
      }
    });
  }

  private renderTop5Tab(parent: Phaser.GameObjects.Container): void {
    // Player Name Box row (up to 8 chars, saved in browser localStorage)
    const nameRowY = 71;
    parent.add(
      this.add
        .text(40, nameRowY, 'NAME:', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5),
    );

    const boxX = 90;
    const boxW = 148;
    const boxH = 20;

    const nameBoxGfx = this.add.graphics();
    this.nameBoxGfx = nameBoxGfx;
    parent.add(nameBoxGfx);

    const nameBoxText = this.add
      .text(boxX + 8, nameRowY, this.draftPlayerName, {
        fontFamily: FONT_FAMILY,
        fontSize: '8px',
        color: PALETTE.hex.woodOutline,
      })
      .setOrigin(0, 0.5);
    this.nameBoxText = nameBoxText;
    parent.add(nameBoxText);

    const nameZone = this.add
      .zone(boxX + Math.round(boxW / 2), nameRowY, boxW, boxH)
      .setInteractive({ useHandCursor: true });
    nameZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      audioSystem.unlock();
      audioSystem.playButton();
      if (pointer.wasTouch && typeof window !== 'undefined' && typeof window.prompt === 'function') {
        const entered = window.prompt(
          `Enter Player Name (max ${MAX_PLAYER_NAME_LENGTH} chars):`,
          this.draftPlayerName,
        );
        if (entered !== null) {
          this.draftPlayerName = sanitizePlayerName(entered);
          this.savePlayerName();
        }
        return;
      }
      this.editingName = true;
      this.cursorVisible = true;
      this.refreshNameBox();
    });
    parent.add(nameZone);

    const saveNameBtn = createWoodButton(this, {
      x: 274,
      y: nameRowY,
      width: 58,
      height: 19,
      label: 'SAVE',
      fontSize: 7,
      variant: 'pandan',
      onClick: () => this.savePlayerName(),
    });
    parent.add(saveNameBtn.container);

    const nameStatusText = this.add
      .text(440, nameRowY, 'MAX 8 CHARS', {
        fontFamily: FONT_FAMILY,
        fontSize: '5px',
        color: PALETTE.hex.woodMid,
      })
      .setOrigin(1, 0.5);
    this.nameStatusText = nameStatusText;
    parent.add(nameStatusText);

    this.refreshNameBox();

    // Mode toggle buttons
    const mamakBtn = createWoodButton(this, {
      x: 158,
      y: 95,
      width: 124,
      height: 18,
      label: 'MAMAK STALL',
      fontSize: 7,
      variant: this.leaderboardMode === 'mamak' ? 'pandan' : 'wood',
      onClick: () => {
        if (this.leaderboardMode === 'mamak') return;
        this.editingName = false;
        this.leaderboardMode = 'mamak';
        this.renderTabContent();
      },
    });

    const pasarBtn = createWoodButton(this, {
      x: 322,
      y: 95,
      width: 124,
      height: 18,
      label: 'PASAR MALAM',
      fontSize: 7,
      variant: this.leaderboardMode === 'pasar-malam' ? 'pasar' : 'wood',
      onClick: () => {
        if (this.leaderboardMode === 'pasar-malam') return;
        this.editingName = false;
        this.leaderboardMode = 'pasar-malam';
        this.renderTabContent();
      },
    });

    parent.add([mamakBtn.container, pasarBtn.container]);

    // Table container frame
    const tableX = 40;
    const tableY = 109;
    const tableW = 400;
    const tableH = 126;

    const g = this.add.graphics();
    g.fillStyle(PALETTE.parchmentShade, 1);
    g.fillRect(tableX, tableY, tableW, tableH);
    g.lineStyle(1, PALETTE.woodMid, 1);
    g.strokeRect(tableX, tableY, tableW, tableH);

    // Table header bar
    g.fillStyle(PALETTE.woodDark, 1);
    g.fillRect(tableX + 1, tableY + 1, tableW - 2, 18);
    parent.add(g);

    const headerY = tableY + 10;
    const headers: Array<{ x: number; text: string; originX: number }> = [
      { x: tableX + 32, text: 'RANK', originX: 0.5 },
      { x: tableX + 136, text: 'NAME', originX: 0.5 },
      { x: tableX + 286, text: 'SCORE', originX: 1 },
      { x: tableX + 380, text: 'TIME', originX: 1 },
    ];

    for (const h of headers) {
      parent.add(
        this.add
          .text(h.x, headerY, h.text, {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: PALETTE.hex.goldAccent,
          })
          .setOrigin(h.originX, 0.5),
      );
    }

    const entries = storageSystem.getLeaderboard(this.leaderboardMode);

    for (let i = 0; i < MAX_LEADERBOARD_ENTRIES; i++) {
      const rowTop = tableY + 20 + i * 21;
      const rowCenterY = rowTop + 10;
      const entry = entries[i];

      if (i % 2 === 0) {
        g.fillStyle(0xf6e7c8, 0.65);
        g.fillRect(tableX + 2, rowTop, tableW - 4, 19);
      }

      const rankColor =
        i === 0 && entry
          ? PALETTE.hex.chiliRed
          : entry
            ? PALETTE.hex.woodOutline
            : PALETTE.hex.woodMid;
      const valueColor = entry ? PALETTE.hex.woodOutline : PALETTE.hex.woodMid;

      parent.add(
        this.add
          .text(tableX + 32, rowCenterY, `#${i + 1}`, {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: rankColor,
          })
          .setOrigin(0.5),
      );

      parent.add(
        this.add
          .text(tableX + 136, rowCenterY, entry ? entry.initials : '--------', {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: valueColor,
          })
          .setOrigin(0.5),
      );

      parent.add(
        this.add
          .text(
            tableX + 286,
            rowCenterY,
            entry ? String(entry.score).padStart(5, '0') : '-----',
            {
              fontFamily: FONT_FAMILY,
              fontSize: '7px',
              color: valueColor,
            },
          )
          .setOrigin(1, 0.5),
      );

      parent.add(
        this.add
          .text(
            tableX + 380,
            rowCenterY,
            entry ? formatTimeMMSS(entry.timeSeconds) : '--:--',
            {
              fontFamily: FONT_FAMILY,
              fontSize: '7px',
              color: valueColor,
            },
          )
          .setOrigin(1, 0.5),
      );
    }
  }

  private renderHeroesTab(parent: Phaser.GameObjects.Container): void {
    const saveData = storageSystem.load();
    const selectedId = storageSystem.getSelectedCharacter();
    const unlockedCount = PLAYABLE_CHARACTERS.filter((c) =>
      isCharacterUnlocked(c.id, saveData),
    ).length;

    parent.add(
      this.add
        .text(38, 68, 'PLAYABLE HEROES', {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color: PALETTE.hex.woodDark,
        })
        .setOrigin(0, 0.5),
    );

    parent.add(
      this.add
        .text(442, 68, `UNLOCKED: ${unlockedCount}/${PLAYABLE_CHARACTERS.length}`, {
          fontFamily: FONT_FAMILY,
          fontSize: '7px',
          color:
            unlockedCount === PLAYABLE_CHARACTERS.length
              ? PALETTE.hex.pandanGreen
              : PALETTE.hex.woodDark,
        })
        .setOrigin(1, 0.5),
    );

    const cardW = 132;
    const cardH = 158;
    const gapX = 7;
    const totalW = PLAYABLE_CHARACTERS.length * cardW + (PLAYABLE_CHARACTERS.length - 1) * gapX;
    const startX = Math.round((NATIVE_WIDTH - totalW) / 2);
    const cardY = 78;

    PLAYABLE_CHARACTERS.forEach((charDef, idx) => {
      const cx = startX + idx * (cardW + gapX);
      const centerX = cx + Math.round(cardW / 2);
      const unlocked = isCharacterUnlocked(charDef.id, saveData);
      const isSelected = unlocked && selectedId === charDef.id;

      // Carved-wood & parchment character card
      const cardPanel = createWoodPanel(this, cx, cardY, cardW, cardH, {
        fillColor: isSelected ? 0xfff4cf : unlocked ? 0xfbf0d9 : PALETTE.parchmentShade,
        frameColor: isSelected ? PALETTE.pandanGreen : unlocked ? PALETTE.woodMid : PALETTE.woodDark,
        highlightColor: isSelected ? PALETTE.pandanLight : PALETTE.woodLight,
        shadowColor: isSelected ? PALETTE.pandanDark : PALETTE.woodDark,
        rivets: true,
      });
      parent.add(cardPanel);

      // Subtle parchment stage backdrop behind sprite
      const stageG = this.add.graphics();
      stageG.fillStyle(unlocked ? PALETTE.parchmentShade : 0xcfb996, 0.55);
      stageG.fillRect(cx + 18, cardY + 9, cardW - 36, 56);
      stageG.lineStyle(1, unlocked ? PALETTE.woodMid : 0x9b866d, 0.55);
      stageG.strokeRect(cx + 18, cardY + 9, cardW - 36, 56);
      parent.add(stageG);

      // Crisp 48x56 sprite preview (1.08x scale; darkened silhouette when locked)
      const sprite = this.add
        .sprite(centerX, cardY + 38, charDef.spriteKey, 0)
        .setScale(1.08);
      if (unlocked) {
        sprite.play(`${charDef.spriteKey}-idle`);
        if (isSelected) {
          this.tweens.add({
            targets: sprite,
            y: cardY + 36,
            duration: 480,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        }
      } else {
        sprite.setTint(PALETTE.woodOutline);
        sprite.setAlpha(0.55);
      }
      parent.add(sprite);

      // Character Name & Subtitle
      parent.add(
        this.add
          .text(centerX, cardY + 74, charDef.name, {
            fontFamily: FONT_FAMILY,
            fontSize: '7px',
            color: unlocked ? PALETTE.hex.woodOutline : PALETTE.hex.woodDark,
          })
          .setOrigin(0.5),
      );

      parent.add(
        this.add
          .text(centerX, cardY + 85, charDef.subtitle, {
            fontFamily: FONT_FAMILY,
            fontSize: '5px',
            color: PALETTE.hex.woodMid,
          })
          .setOrigin(0.5),
      );

      // Crisp Golden/Pandan Hero Perk Tag Pill
      const perkPillG = this.add.graphics();
      const pillW = cardW - 14;
      const pillX = cx + 7;
      const pillY = cardY + 93;
      const pillH = 14;
      perkPillG.fillStyle(isSelected ? PALETTE.pandanDark : PALETTE.woodDark, 0.95);
      perkPillG.fillRect(pillX, pillY, pillW, pillH);
      perkPillG.lineStyle(1, isSelected ? PALETTE.pandanLight : PALETTE.goldAccent, 0.95);
      perkPillG.strokeRect(pillX, pillY, pillW, pillH);
      parent.add(perkPillG);

      parent.add(
        this.add
          .text(centerX, pillY + 7, charDef.perkLabel, {
            fontFamily: FONT_FAMILY,
            fontSize: '5px',
            color: isSelected ? '#C7F9CC' : PALETTE.hex.goldAccent,
          })
          .setOrigin(0.5),
      );

      if (unlocked) {
        if (isSelected) {
          // Highlighted pandan-green SELECTED badge (non-clickable active state)
          const badgePanel = createWoodPanel(this, cx + 18, cardY + 118, 96, 22, {
            fillColor: PALETTE.pandanGreen,
            frameColor: PALETTE.pandanDark,
            highlightColor: PALETTE.pandanLight,
            shadowColor: PALETTE.woodOutline,
          });
          const badgeText = this.add
            .text(centerX, cardY + 129, 'SELECTED', {
              fontFamily: FONT_FAMILY,
              fontSize: '7px',
              color: PALETTE.hex.goldAccent,
              stroke: PALETTE.hex.woodOutline,
              strokeThickness: 2,
            })
            .setOrigin(0.5);
          parent.add([badgePanel, badgeText]);
        } else {
          // Interactive gold SELECT button
          const selectBtn = createWoodButton(this, {
            x: centerX,
            y: cardY + 129,
            width: 96,
            height: 22,
            label: 'SELECT',
            fontSize: 7,
            variant: 'gold',
            silent: true,
            onClick: () => {
              if (storageSystem.setSelectedCharacter(charDef.id)) {
                audioSystem.unlock();
                audioSystem.playUnlock();
                setDebugState({ selectedCharacter: charDef.id });
                this.renderTabContent();
              }
            },
          });
          parent.add(selectBtn.container);
        }
      } else {
        // Muted stone LOCKED badge + clear unlock hint
        const lockedBadge = createWoodPanel(this, cx + 26, cardY + 112, 80, 16, {
          fillColor: 0x4a3d38,
          frameColor: 0x3b302c,
          highlightColor: 0x6b5a52,
          shadowColor: PALETTE.woodOutline,
        });
        const lockedText = this.add
          .text(centerX, cardY + 120, 'LOCKED', {
            fontFamily: FONT_FAMILY,
            fontSize: '6px',
            color: '#C8B8A6',
            stroke: PALETTE.hex.woodOutline,
            strokeThickness: 2,
          })
          .setOrigin(0.5);
        const hintText = this.add
          .text(centerX, cardY + 141, charDef.unlockHint, {
            fontFamily: FONT_FAMILY,
            fontSize: '5px',
            color: PALETTE.hex.woodDark,
            align: 'center',
            wordWrap: { width: cardW - 18 },
            lineSpacing: 3,
          })
          .setOrigin(0.5);
        parent.add([lockedBadge, lockedText, hintText]);
      }
    });
  }

  private refreshNameBox(): void {
    if (!this.nameBoxGfx || !this.nameBoxText) return;
    const boxX = 90;
    const boxY = 61;
    const boxW = 148;
    const boxH = 20;

    this.nameBoxGfx.clear();
    this.nameBoxGfx.fillStyle(this.editingName ? PALETTE.goldAccent : PALETTE.woodOutline, 1);
    this.nameBoxGfx.fillRect(boxX, boxY, boxW, boxH);
    this.nameBoxGfx.fillStyle(this.editingName ? 0xfff8dc : 0xfaf0d7, 1);
    this.nameBoxGfx.fillRect(boxX + 2, boxY + 2, boxW - 4, boxH - 4);

    const cursor = this.editingName && this.cursorVisible ? '_' : '';
    this.nameBoxText.setText(`${this.draftPlayerName}${cursor}`);
  }

  private savePlayerName(): void {
    const saved = storageSystem.setPlayerName(this.draftPlayerName);
    this.draftPlayerName = saved;
    this.editingName = false;
    audioSystem.unlock();
    audioSystem.playUnlock();
    this.refreshNameBox();

    if (this.nameStatusText) {
      this.nameStatusText.setText('SAVED!').setColor(PALETTE.hex.pandanGreen);
      this.time.delayedCall(1600, () => {
        if (this.nameStatusText && this.nameStatusText.active) {
          this.nameStatusText.setText('MAX 8 CHARS').setColor(PALETTE.hex.woodMid);
        }
      });
    }
  }

  private goBack(): void {
    if (this.leaving) return;
    this.leaving = true;
    audioSystem.unlock();
    this.scene.start('TitleScene');
  }
}
