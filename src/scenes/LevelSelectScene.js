import { getAllLevelMetas, ACTS } from "../levels.js";
import { loadSave, resetRunState } from "../storage.js";
import { sfx } from "../audio.js";
import { getSafeInsets } from "../fullscreen.js";

export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super("LevelSelectScene");
  }

  create() {
    this.buildLayout();
    this.scale.on("resize", this.onResize, this);
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.onResize, this);
    });
  }

  onResize() {
    this.children.removeAll(true);
    this.buildLayout();
  }

  buildLayout() {
    const { width: w, height: h } = this.scale;
    const safe = getSafeInsets();
    const save = loadSave();
    const levels = getAllLevelMetas();
    const isPortrait = h > w;

    const skyScale = Math.max(w / 1440, h / 810);
    this.add.image(w / 2, h / 2, "bg_sky_redsun").setScale(skyScale);
    this.add.rectangle(w / 2, h / 2, w, h, 0x070204, 0.74);

    const topPad = Math.max(12, safe.top + 8);
    const titleSize = Math.max(22, Math.min(38, Math.floor(Math.min(w, h) * 0.065)));
    this.add.text(w / 2, topPad + titleSize * 0.55, "SELECT LEVEL", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: `${titleSize}px`,
      color: "#f5dfe2",
      stroke: "#6b0a14",
      strokeThickness: 6,
    }).setOrigin(0.5);

    const cols = isPortrait ? 3 : 5;
    const rows = Math.ceil(levels.length / cols);
    const sidePad = Math.max(14, safe.left + 10, safe.right + 10);
    const gridTop = topPad + titleSize + 18;
    const menuH = Math.max(46, Math.min(64, h * 0.11));
    const gridBottom = h - Math.max(10, safe.bottom + 8) - menuH;
    const availW = w - sidePad * 2;
    const availH = Math.max(180, gridBottom - gridTop);

    const gapX = Math.max(6, Math.min(14, Math.floor(availW * 0.015)));
    const gapY = Math.max(6, Math.min(12, Math.floor(availH * 0.025)));
    const cardW = Math.floor((availW - (cols - 1) * gapX) / cols);
    const cardH = Math.floor((availH - (rows - 1) * gapY) / rows);
    const startX = sidePad + cardW / 2;
    const startY = gridTop + cardH / 2;

    levels.forEach((lvl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      const unlocked = lvl.id <= save.unlockedLevel;
      const actColor = Phaser.Display.Color.HexStringToColor(ACTS[lvl.act].color).color;

      const bg = this.add.rectangle(x, y, cardW, cardH, unlocked ? 0x1a090e : 0x0d0608, unlocked ? 0.94 : 0.72)
        .setStrokeStyle(2, unlocked ? actColor : 0x3b2328);

      const lvFont = Math.max(11, Math.min(16, Math.floor(cardH * 0.25)));
      const badge = lvl.boss ? " ★" : "";
      this.add.text(x - cardW / 2 + 8, y - cardH / 2 + 6, `LV ${lvl.id}${badge}`, {
        fontFamily: "'Cinzel', Georgia, serif",
        fontSize: `${lvFont}px`,
        fontStyle: "bold",
        color: unlocked ? (lvl.boss ? "#ff6b7a" : "#f5dfe2") : "#664c51",
      });

      if (cardH >= 48) {
        this.add.text(x - cardW / 2 + 8, y - cardH / 2 + lvFont + 10, lvl.title, {
          fontFamily: "'Cinzel', Georgia, serif",
          fontSize: `${Math.max(10, Math.min(13, lvFont - 2))}px`,
          color: unlocked ? "#d4b0b5" : "#4f3a3e",
          wordWrap: { width: cardW - 14 },
        });
      }

      if (unlocked) {
        bg.setInteractive({ useHandCursor: true });
        bg.on("pointerover", () => bg.setFillStyle(0x310d16, 0.98));
        bg.on("pointerout", () => bg.setFillStyle(0x1a090e, 0.94));
        bg.on("pointerdown", () => {
          sfx.click();
          const run = resetRunState();
          this.scene.start("GameScene", { levelId: lvl.id, score: 0, ...run });
        });
      }
    });

    const menuScale = Math.max(0.32, Math.min(0.55, (menuH * 0.8) / 140));
    const menuBtn = this.add.image(w / 2, h - Math.max(8, safe.bottom + 4) - menuH / 2, "btn_menu")
      .setScale(menuScale)
      .setInteractive({ useHandCursor: true });
    menuBtn.on("pointerdown", () => menuBtn.setTexture("btn_menu_pressed"));
    menuBtn.on("pointerout", () => menuBtn.setTexture("btn_menu"));
    menuBtn.on("pointerup", () => {
      menuBtn.setTexture("btn_menu");
      sfx.click();
      this.scene.start("TitleScene");
    });
  }
}
