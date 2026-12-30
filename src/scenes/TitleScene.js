import { loadSave, resetRunState } from "../storage.js";
import { sfx } from "../audio.js";
import { music } from "../music.js";
import { rigForEnemy, attachPuppet, updatePuppet } from "../puppet.js";
import { getSafeInsets, isFullscreen, toggleFullscreen } from "../fullscreen.js";

export class TitleScene extends Phaser.Scene {
  constructor() {
    super("TitleScene");
  }

  create() {
    this.save = loadSave();

    // Fixed red-sun sky (cover-scaled, single sun, never tiled!)
    this.sky = this.add.image(0, 0, "bg_sky_redsun").setDepth(-30);
    this.spires = this.add.tileSprite(0, 0, 1280, 720, "bg_far_spires").setDepth(-20).setAlpha(0.92);
    this.ruins = this.add.tileSprite(0, 0, 1280, 720, "bg_mid_ruins").setDepth(-15).setAlpha(0.85);
    this.ground = this.add.tileSprite(0, 0, 1280, 96, "ground_tile").setDepth(0);
    this.vignette = this.add.rectangle(0, 0, 1280, 720, 0x050103, 0.28).setDepth(1);

    // Rising crimson embers
    this.embers = this.add.particles(0, 0, "fx_particle", {
      x: { min: 0, max: Math.max(1280, this.scale.width) },
      y: this.scale.height + 10,
      lifespan: 4500,
      speedY: { min: -75, max: -25 },
      speedX: { min: -20, max: 20 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: [0xff3344, 0xff6b35, 0xaa1122],
      frequency: 110,
      blendMode: "ADD",
    }).setDepth(2);

    // Animated Hero Zaryn on the left
    this.hero = this.add.sprite(0, 0, "hero_zaryn_sheet", 0)
      .setOrigin(0.5, 1)
      .setDepth(3);
    this.hero.play("zaryn_idle");

    // Kthar Royal silhouettes on the right
    this.princess = this.add.image(0, 0, "princess")
      .setOrigin(0.5, 1).setFlipX(true).setTint(0x6e2a33).setAlpha(0.82).setDepth(2);
    this.queen = this.add.image(0, 0, "queen")
      .setOrigin(0.5, 1).setFlipX(true).setTint(0x7c202c).setAlpha(0.86).setDepth(2);
    this.king = this.add.image(0, 0, "king")
      .setOrigin(0.5, 1).setFlipX(true).setDepth(3);
    // King Kthar idles opposite Zaryn: breathing, robe sway, arm gestures, eye glow.
    const kingRig = rigForEnemy(this, "king");
    if (kingRig) attachPuppet(this, this.king, kingRig);
    this.kingTime = 0;
    this.kingGesture = 0;
    this.kingNextGesture = 2.6;
    if (!this.textures.exists("title_eye_glow")) {
      const g = this.textures.createCanvas("title_eye_glow", 48, 48);
      const gc = g.getContext();
      const grad = gc.createRadialGradient(24, 24, 1, 24, 24, 24);
      grad.addColorStop(0, "rgba(255,120,110,1)");
      grad.addColorStop(0.35, "rgba(255,40,50,0.55)");
      grad.addColorStop(1, "rgba(180,0,20,0)");
      gc.fillStyle = grad;
      gc.fillRect(0, 0, 48, 48);
      g.refresh();
    }
    this.kingGlow = this.add.image(0, 0, "title_eye_glow").setBlendMode("ADD").setDepth(3.1);

    // Gothic Title
    this.titleMain = this.add.text(0, 0, "DARK CROWN", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "72px",
      fontStyle: "bold",
      color: "#f7e7e9",
      stroke: "#7a0a16",
      strokeThickness: 10,
      shadow: { offsetX: 0, offsetY: 6, color: "#000000", blur: 18, fill: true },
    }).setOrigin(0.5).setDepth(5);

    this.titleSub = this.add.text(0, 0, "OF KTHAR", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "46px",
      fontStyle: "bold",
      color: "#ff4255",
      stroke: "#1c0306",
      strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 4, color: "#000000", blur: 14, fill: true },
    }).setOrigin(0.5).setDepth(5);

    this.tagline = this.add.text(0, 0, "Where the Imaginary Meets the Unexpected", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "19px",
      color: "#d8b4b8",
      stroke: "#000000",
      strokeThickness: 3,
      align: "center",
    }).setOrigin(0.5).setDepth(5);

    // START button
    this.startBtn = this.makeImageButton(0, 0, "btn_start", 0.72, () => {
      sfx.click();
      const run = resetRunState();
      this.scene.start("GameScene", { levelId: this.save.unlockedLevel, score: 0, ...run });
    }).setDepth(5);

    // LEVEL SELECT button
    this.lsBox = this.add.rectangle(0, 0, 300, 52, 0x16070a, 0.92)
      .setStrokeStyle(2, 0xa81d2d)
      .setInteractive({ useHandCursor: true })
      .setDepth(5);
    this.lsLabel = this.add.text(0, 0, `LEVEL SELECT (${this.save.unlockedLevel}/25)`, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "18px",
      fontStyle: "bold",
      color: "#f0d4d8",
    }).setOrigin(0.5).setDepth(6);
    this.lsBox.on("pointerover", () => this.lsBox.setFillStyle(0x2d0b12, 0.96));
    this.lsBox.on("pointerout", () => this.lsBox.setFillStyle(0x16070a, 0.92));
    this.lsBox.on("pointerdown", () => {
      sfx.click();
      this.scene.start("LevelSelectScene");
    });

    // Top-right Fullscreen & Sound toggles
    this.fsBtn = this.add.text(0, 0, isFullscreen(this) ? "EXIT FULL" : "FULLSCREEN", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "15px",
      fontStyle: "bold",
      color: "#f7e7e9",
      backgroundColor: "#2d0b12",
      padding: { x: 12, y: 7 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(6);
    this.fsBtn.on("pointerdown", async () => {
      sfx.click();
      await toggleFullscreen(this);
      this.time.delayedCall(120, () => {
        if (this.fsBtn?.active) {
          this.fsBtn.setText(isFullscreen(this) ? "EXIT FULL" : "FULLSCREEN");
        }
      });
    });

    this.muteBtn = this.add.text(0, 0, sfx.muted ? "SFX: OFF" : "SFX: ON", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "15px",
      color: "#e6c5c9",
      backgroundColor: "#1b080c",
      padding: { x: 12, y: 7 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(6);
    this.muteBtn.on("pointerdown", () => {
      const m = sfx.toggleMute();
      this.muteBtn.setText(m ? "SFX: OFF" : "SFX: ON");
      if (!m) sfx.click();
    });

    // Music on/off toggle (persisted in localStorage)
    this.musicBtn = music.addToggleButton(this, { fontSize: "15px", padX: 12, padY: 7, depth: 6 });

    this.creditsText = this.add.text(0, 0, "Music: Alexandr Zhelanov, Matthew Pablo, Marcelo Fernandez, Muncheybobo (CC-BY) · Zane Little Music, Emma_MA, cynicmusic, CleytonKauffman (CC0)", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "10px",
      color: "#b9929a",
      stroke: "#000000",
      strokeThickness: 3,
      align: "center",
    }).setOrigin(0.5, 1).setAlpha(0.85).setDepth(5);

    const infoLine = this.save.highScore > 0
      ? `HIGH SCORE: ${this.save.highScore.toLocaleString()}  •  25 LEVELS ACROSS 4 ACTS`
      : "25 LEVELS ACROSS 4 ACTS  •  TOUCH OR KEYBOARD";
    this.infoText = this.add.text(0, 0, infoLine, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "14px",
      color: "#d4aeb3",
      stroke: "#000000",
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(5);

    this.onResize(this.scale.gameSize);
    this.scale.on("resize", this.onResize, this);
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.onResize, this);
    });

    this.input.keyboard?.once("keydown-ENTER", () => {
      sfx.click();
      const run = resetRunState();
      this.scene.start("GameScene", { levelId: this.save.unlockedLevel, score: 0, ...run });
    });
  }

  onResize(gameSize) {
    const w = gameSize.width;
    const h = gameSize.height;
    const safe = getSafeInsets();
    const isPortrait = h > w;

    // Cover-scale sky so there are ZERO black bars on any aspect ratio
    const skyScale = Math.max(w / 1440, h / 810);
    this.sky.setPosition(w / 2, h / 2).setScale(skyScale);

    const layerScale = Math.max(w / 1440, h / 810);
    this.spires.setPosition(w / 2, h / 2 + h * 0.03).setSize(w, h).setTileScale(layerScale);
    this.ruins.setPosition(w / 2, h / 2 + h * 0.05).setSize(w, h).setTileScale(layerScale);

    const groundH = Math.max(64, Math.min(104, Math.round(h * 0.14)));
    this.ground.setPosition(w / 2, h - groundH / 2).setSize(w, groundH);
    this.vignette.setPosition(w / 2, h / 2).setSize(w, h);

    // Top-right toggles respecting safe area
    const topY = Math.max(12, safe.top + 10);
    const rightX = w - Math.max(14, safe.right + 12);
    this.muteBtn.setPosition(rightX, topY);
    this.fsBtn.setPosition(rightX - this.muteBtn.width - 10, topY);
    this.musicBtn.setPosition(this.fsBtn.x - this.fsBtn.width - 10, topY);
    this.fsBtn.setText(isFullscreen(this) ? "EXIT FULL" : "FULLSCREEN");

    // Characters anchored to ground
    const charBaseY = h - groundH + 6;
    const charScale = isPortrait
      ? Math.max(0.65, Math.min(1.05, h / 820))
      : Math.max(0.62, Math.min(1.22, h / 620));

    this.hero.setPosition(Math.max(70, w * (isPortrait ? 0.2 : 0.15)), charBaseY).setScale(charScale * 0.96);
    this.king.setPosition(Math.min(w - 70, w * (isPortrait ? 0.8 : 0.84)), charBaseY).setScale(charScale * 0.94);
    this.princess.setPosition(this.king.x - 62 * charScale, charBaseY).setScale(charScale * 0.74).setVisible(!isPortrait || w >= 390);
    this.queen.setPosition(this.king.x + 56 * charScale, charBaseY).setScale(charScale * 0.8).setVisible(!isPortrait);

    // Responsive title & buttons
    const titlePx = isPortrait
      ? Math.max(32, Math.min(54, Math.floor(w * 0.105)))
      : Math.max(36, Math.min(72, Math.floor(h * 0.105)));
    const subPx = Math.round(titlePx * 0.64);

    this.titleMain.setFontSize(`${titlePx}px`).setPosition(w / 2, h * (isPortrait ? 0.17 : 0.19));
    this.titleSub.setFontSize(`${subPx}px`).setPosition(w / 2, this.titleMain.y + titlePx * 0.92);
    this.tagline
      .setFontSize(`${Math.max(12, Math.min(19, Math.floor(titlePx * 0.28)))}px`)
      .setPosition(w / 2, this.titleSub.y + subPx * 0.92);

    const btnScale = isPortrait
      ? Math.max(0.48, Math.min(0.68, (w * 0.62) / 480))
      : Math.max(0.42, Math.min(0.72, (h * 0.145) / 140));
    this.startBtn.setPosition(w / 2, h * (isPortrait ? 0.45 : 0.54)).setScale(btnScale);

    const lsW = Math.min(310, Math.max(210, Math.round(480 * btnScale * 0.88)));
    const lsH = Math.max(38, Math.round(48 * (btnScale / 0.62)));
    const lsY = this.startBtn.y + Math.round(140 * btnScale * 0.5) + lsH * 0.5 + Math.max(10, h * 0.025);
    this.lsBox.setPosition(w / 2, lsY).setSize(lsW, lsH);
    this.lsLabel.setPosition(w / 2, lsY).setFontSize(`${Math.max(13, Math.min(18, Math.round(lsH * 0.36)))}px`);

    this.infoText
      .setPosition(w / 2, Math.min(h - groundH - 12, lsY + lsH * 0.5 + 22))
      .setFontSize(`${Math.max(11, Math.min(15, Math.floor(w * 0.028)))}px`)
      .setVisible(h >= 370);

    this.creditsText
      .setPosition(w / 2, h - Math.max(4, safe.bottom + 3))
      .setFontSize(`${Math.max(8, Math.min(11, Math.floor(w * 0.012)))}px`)
      .setWordWrapWidth(w - 24);
  }

  update(_, delta) {
    const dt = delta / 1000;
    if (this.spires) this.spires.tilePositionX += 10 * dt;
    if (this.ruins) this.ruins.tilePositionX += 22 * dt;
    this.updateKing(dt);
  }

  updateKing(dt) {
    const king = this.king;
    if (!king?.puppet) return;
    this.kingTime += dt;
    const t = this.kingTime;
    // Occasional menacing gesture: the near arm lifts toward Zaryn, then lowers.
    if (t >= this.kingNextGesture && this.kingGesture <= 0) {
      this.kingGesture = 0.0001;
      this.kingGestureT = 0;
    }
    let gesture = 0;
    if (this.kingGesture > 0) {
      this.kingGestureT += dt;
      const d = 1.6;
      const u = Math.min(1, this.kingGestureT / d);
      gesture = Math.sin(u * Math.PI) ** 1.4;
      if (u >= 1) {
        this.kingGesture = 0;
        this.kingNextGesture = t + 3.4 + Math.random() * 2.2;
      }
    }
    updatePuppet(this, king, dt, { state: "patrol", gesture });
    // Slow weight shift, in step with the breath.
    const shift = Math.sin(t * 0.9) * 1.6 * king.scaleY;
    for (const part of Object.values(king.puppet.parts)) part.x += shift;
    // Eye glow pulse, brighter during the gesture.
    const eye = [133.5, 26];
    const flip = king.flipX ? -1 : 1;
    const lx = (eye[0] - king.width * 0.5) * king.scaleX * flip;
    const ly = (eye[1] - king.height) * king.scaleY;
    const pulse = 0.45 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.6)) + gesture * 0.35;
    this.kingGlow.setPosition(king.x + lx + shift, king.y + ly)
      .setScale(king.scaleX * (0.9 + pulse * 0.5))
      .setAlpha(Math.min(1, pulse));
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
