import { getAllLevelMetas, ACTS } from "../levels.js";
import { loadSave } from "../storage.js";
import { sfx } from "../audio.js";

export class LevelSelectScene extends Phaser.Scene {
  constructor() {
    super("LevelSelectScene");
  }

  create() {
    const { width, height } = this.scale;
    const save = loadSave();
    const levels = getAllLevelMetas();

    this.add.image(width / 2, height / 2, "bg_sky_redsun").setDisplaySize(width, height);
    this.add.rectangle(width / 2, height / 2, width, height, 0x070204, 0.72);

    this.add.text(width / 2, 46, "SELECT LEVEL", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "42px",
      color: "#f5dfe2",
      stroke: "#6b0a14",
      strokeThickness: 6,
    }).setOrigin(0.5);

    this.add.text(width / 2, 86, "I: Wasteland (1-6)  •  II: Caves (7-12)  •  III: Alien City (13-18)  •  IV: Kthar Palace (19-25)", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "15px",
      color: "#cfa9ae",
    }).setOrigin(0.5);

    // 5x5 grid
    const cols = 5;
    const cardW = 216;
    const cardH = 88;
    const gapX = 18;
    const gapY = 14;
    const startX = width / 2 - ((cols - 1) * (cardW + gapX)) / 2;
    const startY = 158;

    levels.forEach((lvl, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = startX + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);
      const unlocked = lvl.id <= save.unlockedLevel;
      const actColor = Phaser.Display.Color.HexStringToColor(ACTS[lvl.act].color).color;

      const bg = this.add.rectangle(x, y, cardW, cardH, unlocked ? 0x1a090e : 0x0d0608, unlocked ? 0.94 : 0.72)
        .setStrokeStyle(2, unlocked ? actColor : 0x3b2328);

      const badge = lvl.boss ? " ★ BOSS" : "";
      this.add.text(x - cardW / 2 + 12, y - cardH / 2 + 10, `LV ${lvl.id}${badge}`, {
        fontFamily: "'Cinzel', Georgia, serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: unlocked ? (lvl.boss ? "#ff6b7a" : "#f5dfe2") : "#664c51",
      });

      this.add.text(x - cardW / 2 + 12, y - cardH / 2 + 34, lvl.title, {
        fontFamily: "'Cinzel', Georgia, serif",
        fontSize: "13px",
        color: unlocked ? "#d4b0b5" : "#4f3a3e",
        wordWrap: { width: cardW - 22 },
      });

      const best = save.bestScores[lvl.id];
      const foot = unlocked
        ? (best ? `Best: ${best.toLocaleString()}` : `Act ${lvl.act}`)
        : "LOCKED";
      this.add.text(x + cardW / 2 - 10, y + cardH / 2 - 10, foot, {
        fontFamily: "'Cinzel', Georgia, serif",
        fontSize: "12px",
        color: unlocked ? "#a98288" : "#5a3d42",
      }).setOrigin(1, 1);

      if (unlocked) {
        bg.setInteractive({ useHandCursor: true });
        bg.on("pointerover", () => bg.setFillStyle(0x310d16, 0.98));
        bg.on("pointerout", () => bg.setFillStyle(0x1a090e, 0.94));
        bg.on("pointerdown", () => {
          sfx.click();
          this.scene.start("GameScene", { levelId: lvl.id, score: 0 });
        });
      }
    });

    // MENU button
    const menuBtn = this.add.image(width / 2, height - 52, "btn_menu")
      .setScale(0.55)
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
