import { loadSave } from "../storage.js";
import { sfx } from "../audio.js";

export class TitleScene extends Phaser.Scene {
  constructor() {
    super("TitleScene");
  }

  create() {
    const { width, height } = this.scale;
    const save = loadSave();

    // Fixed red-sun sky (single sun, never tiled!)
    this.add.image(width / 2, height / 2, "bg_sky_redsun")
      .setDisplaySize(width, height);

    // Slow parallax spires & ruins
    this.spires = this.add.tileSprite(width / 2, height / 2 + 20, width, height, "bg_far_spires")
      .setTileScale(width / 1440, height / 810)
      .setAlpha(0.92);

    this.ruins = this.add.tileSprite(width / 2, height / 2 + 30, width, height, "bg_mid_ruins")
      .setTileScale(width / 1440, height / 810)
      .setAlpha(0.85);

    // Obsidian ground strip
    this.add.tileSprite(width / 2, height - 48, width, 96, "ground_tile");

    // Subtle dark vignette for title legibility
    const grad = this.add.rectangle(width / 2, height / 2, width, height, 0x050103, 0.28);
    grad.setDepth(1);

    // Rising crimson embers
    this.add.particles(0, 0, "fx_particle", {
      x: { min: 0, max: width },
      y: height + 10,
      lifespan: 4500,
      speedY: { min: -75, max: -25 },
      speedX: { min: -20, max: 20 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: [0xff3344, 0xff6b35, 0xaa1122],
      frequency: 110,
      blendMode: "ADD",
    }).setDepth(2);

    // Hero Zaryn on the left
    this.hero = this.add.image(195, height - 92, "hero_zaryn")
      .setOrigin(0.5, 1)
      .setScale(1.32)
      .setDepth(3);
    this.tweens.add({
      targets: this.hero,
      y: height - 98,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    // Kthar Royal silhouettes on the right
    this.add.image(width - 275, height - 92, "princess")
      .setOrigin(0.5, 1).setScale(0.88).setFlipX(true).setTint(0x6e2a33).setAlpha(0.82).setDepth(2);
    this.add.image(width - 125, height - 92, "queen")
      .setOrigin(0.5, 1).setScale(0.95).setFlipX(true).setTint(0x7c202c).setAlpha(0.86).setDepth(2);
    this.king = this.add.image(width - 200, height - 90, "king")
      .setOrigin(0.5, 1).setScale(1.12).setFlipX(true).setDepth(3);
    this.tweens.add({
      targets: this.king,
      y: height - 95,
      duration: 2300,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    // Gothic Title
    this.add.text(width / 2, 128, "DARK CROWN", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "74px",
      fontStyle: "bold",
      color: "#f7e7e9",
      stroke: "#7a0a16",
      strokeThickness: 10,
      shadow: { offsetX: 0, offsetY: 6, color: "#000000", blur: 18, fill: true },
    }).setOrigin(0.5).setDepth(5);

    this.add.text(width / 2, 198, "OF KTHAR", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "48px",
      fontStyle: "bold",
      color: "#ff4255",
      stroke: "#1c0306",
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 4, color: "#000000", blur: 14, fill: true },
    }).setOrigin(0.5).setDepth(5);

    this.add.text(width / 2, 250, "Where the Imaginary Meets the Unexpected", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "20px",
      color: "#d8b4b8",
      letterSpacing: 3,
    }).setOrigin(0.5).setDepth(5);

    // START button (bloody silver/black UI art)
    const startBtn = this.makeImageButton(width / 2, 368, "btn_start", 0.72, () => {
      sfx.click();
      this.scene.start("GameScene", { levelId: save.unlockedLevel, score: 0 });
    }).setDepth(5);

    // LEVEL SELECT button
    const lsBox = this.add.rectangle(width / 2, 476, 310, 58, 0x16070a, 0.92)
      .setStrokeStyle(2, 0xa81d2d)
      .setInteractive({ useHandCursor: true })
      .setDepth(5);
    const lsLabel = this.add.text(width / 2, 476, `LEVEL SELECT (${save.unlockedLevel}/25)`, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "20px",
      fontStyle: "bold",
      color: "#f0d4d8",
    }).setOrigin(0.5).setDepth(6);

    lsBox.on("pointerover", () => lsBox.setFillStyle(0x2d0b12, 0.96));
    lsBox.on("pointerout", () => lsBox.setFillStyle(0x16070a, 0.92));
    lsBox.on("pointerdown", () => {
      sfx.click();
      this.scene.start("LevelSelectScene");
    });

    // Sound toggle top-right
    const muteBtn = this.add.text(width - 28, 24, sfx.muted ? "SOUND: OFF" : "SOUND: ON", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "17px",
      color: "#e6c5c9",
      backgroundColor: "#1b080c",
      padding: { x: 14, y: 8 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(6);
    muteBtn.on("pointerdown", () => {
      const m = sfx.toggleMute();
      muteBtn.setText(m ? "SOUND: OFF" : "SOUND: ON");
      if (!m) sfx.click();
    });

    // High score & controls hint
    const infoLine = save.highScore > 0
      ? `HIGH SCORE: ${save.highScore.toLocaleString()}   |   25 LEVELS ACROSS 4 ACTS`
      : "25 LEVELS ACROSS 4 ACTS   |   TOUCH OR KEYBOARD";
    this.add.text(width / 2, 548, infoLine, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "16px",
      color: "#c49da2",
    }).setOrigin(0.5).setDepth(5);

    this.add.text(width / 2, 582, "Keyboard: A/D or Arrows Move  •  W/Space Jump  •  J/Z Spear  •  K/X Crystal Bolt  •  Esc Pause", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "14px",
      color: "#8f6d72",
    }).setOrigin(0.5).setDepth(5);

    // Allow Enter/Space to start on desktop
    this.input.keyboard?.once("keydown-ENTER", () => {
      sfx.click();
      this.scene.start("GameScene", { levelId: save.unlockedLevel, score: 0 });
    });

    void startBtn;
    void lsLabel;
  }

  update(_, delta) {
    const dt = delta / 1000;
    if (this.spires) this.spires.tilePositionX += 10 * dt;
    if (this.ruins) this.ruins.tilePositionX += 22 * dt;
  }

  makeImageButton(x, y, key, scale, onClick) {
    const btn = this.add.image(x, y, key)
      .setScale(scale)
      .setInteractive({ useHandCursor: true });
    btn.on("pointerdown", () => btn.setTexture(`${key}_pressed`));
    btn.on("pointerout", () => btn.setTexture(key));
    btn.on("pointerup", () => {
      btn.setTexture(key);
      onClick();
    });
    return btn;
  }
}
