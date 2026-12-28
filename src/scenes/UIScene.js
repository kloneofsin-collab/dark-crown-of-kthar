import { sfx } from "../audio.js";

export class UIScene extends Phaser.Scene {
  constructor() {
    super("UIScene");
  }

  init(data) {
    this.gameScene = data.gameScene;
  }

  create() {
    const { width, height } = this.scale;

    this.createTopHud(width);
    this.createBossBar(width);
    this.createTouchControls(width, height);
    this.createOverlays(width, height);

    // Subscribe to GameScene events
    const gs = this.gameScene;
    gs.events.on("hud-update", this.onHudUpdate, this);
    gs.events.on("hud-energy", this.onEnergyUpdate, this);
    gs.events.on("pause-changed", this.onPauseChanged, this);
    gs.events.on("game-over", this.onGameOver, this);
    gs.events.on("level-complete", this.onLevelComplete, this);
    gs.events.on("banner", this.showBanner, this);
    gs.events.on("toast", this.showToast, this);

    this.events.once("shutdown", () => {
      gs.events.off("hud-update", this.onHudUpdate, this);
      gs.events.off("hud-energy", this.onEnergyUpdate, this);
      gs.events.off("pause-changed", this.onPauseChanged, this);
      gs.events.off("game-over", this.onGameOver, this);
      gs.events.off("level-complete", this.onLevelComplete, this);
      gs.events.off("banner", this.showBanner, this);
      gs.events.off("toast", this.showToast, this);
    });

    gs.emitHud();
  }

  createTopHud(width) {
    // Top-left panel
    this.add.rectangle(168, 56, 308, 86, 0x0d0407, 0.78)
      .setStrokeStyle(2, 0x7d1622);

    this.levelText = this.add.text(28, 20, "LV 1 • Crimson Horizon", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "15px",
      fontStyle: "bold",
      color: "#f2d6d9",
    });

    // HP Bar
    this.add.text(28, 43, "HP", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "13px",
      color: "#ff8c99",
    });
    this.add.rectangle(178, 50, 224, 14, 0x260a0e).setStrokeStyle(1, 0x8f1d28);
    this.hpFill = this.add.rectangle(68, 50, 220, 10, 0xd92638).setOrigin(0, 0.5);

    // Special Crystal Energy Bar
    this.add.text(28, 66, "SP", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "13px",
      color: "#7dd3fc",
    });
    this.add.rectangle(178, 73, 224, 12, 0x091a26).setStrokeStyle(1, 0x1d6c8f);
    this.spFill = this.add.rectangle(68, 73, 220, 8, 0x38bdf8).setOrigin(0, 0.5);

    // Score & Pause Top-Right
    this.scoreText = this.add.text(width - 126, 26, "SCORE: 0", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "19px",
      fontStyle: "bold",
      color: "#f2d6d9",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(1, 0);

    this.muteText = this.add.text(width - 126, 54, sfx.muted ? "SFX OFF" : "SFX ON", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "13px",
      color: "#c79ca2",
      backgroundColor: "#1b080c",
      padding: { x: 8, y: 4 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true });
    this.muteText.on("pointerdown", () => {
      const m = sfx.toggleMute();
      this.muteText.setText(m ? "SFX OFF" : "SFX ON");
      if (!m) sfx.click();
    });

    const pauseIcon = this.add.image(width - 56, 52, "btn_pause_icon")
      .setScale(0.76)
      .setInteractive({ useHandCursor: true });
    pauseIcon.on("pointerdown", () => {
      sfx.click();
      this.gameScene.togglePause();
    });

    // Floating toast & banner text
    this.toastText = this.add.text(width / 2, 140, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "20px",
      fontStyle: "bold",
      color: "#7dd3fc",
      stroke: "#050d14",
      strokeThickness: 5,
    }).setOrigin(0.5).setAlpha(0);

    this.bannerGroup = this.add.container(width / 2, 230).setAlpha(0);
    const bBg = this.add.rectangle(0, 0, 680, 96, 0x0b0204, 0.84).setStrokeStyle(2, 0xa81d2d);
    this.bannerTitle = this.add.text(0, -16, "", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "30px",
      color: "#f7e7e9",
      stroke: "#5c0812",
      strokeThickness: 5,
    }).setOrigin(0.5);
    this.bannerSub = this.add.text(0, 22, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "16px",
      color: "#d9adb3",
    }).setOrigin(0.5);
    this.bannerGroup.add([bBg, this.bannerTitle, this.bannerSub]);
  }

  createBossBar(width) {
    this.bossContainer = this.add.container(width / 2, 54).setVisible(false);
    const bg = this.add.rectangle(0, 0, 480, 62, 0x100306, 0.86).setStrokeStyle(2, 0xd92638);
    this.bossNameText = this.add.text(0, -15, "BOSS", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "18px",
      color: "#ff6b7a",
    }).setOrigin(0.5);
    const barBg = this.add.rectangle(0, 14, 436, 16, 0x26080d).setStrokeStyle(1, 0xa81d2d);
    this.bossHpFill = this.add.rectangle(-216, 14, 432, 12, 0xff2a44).setOrigin(0, 0.5);
    this.bossContainer.add([bg, this.bossNameText, barBg, this.bossHpFill]);
  }

  createTouchControls(width, height) {
    const scale = 0.72; // ~115x115 on 1280x720 canvas, full 160x160 texture hit area
    const yBottom = height - 86;

    // Left / Right movement buttons (bottom-left)
    this.btnLeft = this.makeHoldButton(96, yBottom, "btn_left", scale, (down) => {
      this.gameScene.touchInput.left = down;
    });
    this.btnRight = this.makeHoldButton(236, yBottom, "btn_right", scale, (down) => {
      this.gameScene.touchInput.right = down;
    });

    // Jump, Attack, Special buttons (bottom-right)
    this.btnAttack = this.makeActionButton(width - 236, yBottom, "btn_attack", scale, () => {
      this.gameScene.touchInput.attackPressed = true;
    });
    this.btnJump = this.makeHoldButton(width - 96, yBottom, "btn_jump", scale, (down, justDown) => {
      this.gameScene.touchInput.jumpHeld = down;
      if (justDown) this.gameScene.touchInput.jumpPressed = true;
    });
    this.btnSpecial = this.makeActionButton(width - 156, yBottom - 118, "btn_special", scale * 0.92, () => {
      this.gameScene.touchInput.specialPressed = true;
    });
  }

  makeHoldButton(x, y, key, scale, onChange) {
    const activePointers = new Set();
    const btn = this.add.image(x, y, key)
      .setScale(scale)
      .setAlpha(0.88)
      .setInteractive();

    const release = (pointer) => {
      if (!activePointers.has(pointer.id)) return;
      activePointers.delete(pointer.id);
      if (activePointers.size === 0) {
        btn.setTexture(key);
        onChange(false, false);
      }
    };

    btn.on("pointerdown", (pointer) => {
      const wasEmpty = activePointers.size === 0;
      activePointers.add(pointer.id);
      btn.setTexture(`${key}_pressed`);
      onChange(true, wasEmpty);
    });
    btn.on("pointerup", release);
    btn.on("pointerout", release);
    btn.on("pointercancel", release);
    return btn;
  }

  makeActionButton(x, y, key, scale, onTrigger) {
    const btn = this.add.image(x, y, key)
      .setScale(scale)
      .setAlpha(0.9)
      .setInteractive();

    btn.on("pointerdown", () => {
      btn.setTexture(`${key}_pressed`);
      onTrigger();
    });
    const reset = () => btn.setTexture(key);
    btn.on("pointerup", reset);
    btn.on("pointerout", reset);
    btn.on("pointercancel", reset);
    return btn;
  }

  createOverlays(width, height) {
    // Pause overlay
    this.pauseOverlay = this.add.container(0, 0).setVisible(false).setDepth(30);
    const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x050103, 0.76).setInteractive();
    const pTitle = this.add.text(width / 2, 175, "PAUSED", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "52px",
      color: "#f5dfe2",
      stroke: "#6b0a14",
      strokeThickness: 8,
    }).setOrigin(0.5);
    const resumeBtn = this.makeMenuBtn(width / 2, 305, "btn_resume", 0.65, () => {
      sfx.click();
      this.gameScene.togglePause();
    });
    const restartBtn = this.makeMenuBtn(width / 2, 415, "btn_restart", 0.65, () => {
      sfx.click();
      this.gameScene.scene.restart({ levelId: this.gameScene.levelId, score: this.gameScene.score });
    });
    const menuBtn = this.makeMenuBtn(width / 2, 525, "btn_menu", 0.65, () => {
      sfx.click();
      this.gameScene.scene.stop("UIScene");
      this.gameScene.scene.start("TitleScene");
    });
    this.pauseOverlay.add([dim, pTitle, resumeBtn, restartBtn, menuBtn]);

    // End overlay (Game Over / Level Complete)
    this.endOverlay = this.add.container(0, 0).setVisible(false).setDepth(35);
    const endDim = this.add.rectangle(width / 2, height / 2, width, height, 0x050103, 0.82).setInteractive();
    this.endTitle = this.add.text(width / 2, 180, "", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "52px",
      color: "#f5dfe2",
      stroke: "#7a0a16",
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.endSub = this.add.text(width / 2, 250, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "24px",
      color: "#d9b4b9",
    }).setOrigin(0.5);

    this.nextBtn = this.makeMenuBtn(width / 2, 355, "btn_start", 0.66, () => {
      sfx.click();
      const nextId = Math.min(25, this.gameScene.levelId + 1);
      this.gameScene.scene.restart({ levelId: nextId, score: this.gameScene.score });
    });
    this.retryBtn = this.makeMenuBtn(width / 2, 355, "btn_restart", 0.66, () => {
      sfx.click();
      this.gameScene.scene.restart({ levelId: this.gameScene.levelId, score: 0 });
    });
    this.endMenuBtn = this.makeMenuBtn(width / 2, 470, "btn_menu", 0.64, () => {
      sfx.click();
      this.gameScene.scene.stop("UIScene");
      this.gameScene.scene.start("TitleScene");
    });
    this.endOverlay.add([endDim, this.endTitle, this.endSub, this.nextBtn, this.retryBtn, this.endMenuBtn]);
  }

  makeMenuBtn(x, y, key, scale, onClick) {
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

  onHudUpdate(data) {
    this.levelText.setText(`LV ${data.levelId}/25 • ${data.levelTitle}`);
    this.hpFill.width = 220 * Phaser.Math.Clamp(data.hp / data.maxHp, 0, 1);
    this.onEnergyUpdate(data.energy, data.maxEnergy);
    this.scoreText.setText(`SCORE: ${data.score.toLocaleString()}`);

    if (data.boss) {
      this.bossContainer.setVisible(true);
      this.bossNameText.setText(`${data.boss.name} — ${data.boss.subtitle}`);
      this.bossHpFill.width = 432 * Phaser.Math.Clamp(data.boss.hp / data.boss.maxHp, 0, 1);
    } else {
      this.bossContainer.setVisible(false);
    }
  }

  onEnergyUpdate(energy, maxEnergy) {
    this.spFill.width = 220 * Phaser.Math.Clamp(energy / maxEnergy, 0, 1);
    if (this.btnSpecial) {
      this.btnSpecial.setAlpha(energy >= 32 ? 0.94 : 0.45);
    }
  }

  onPauseChanged(paused) {
    this.pauseOverlay.setVisible(paused);
  }

  onGameOver(info) {
    this.endTitle.setText("FALLEN UNDER THE RED SUN");
    this.endSub.setText(`Level ${info.levelId}  •  Score: ${info.score.toLocaleString()}`);
    this.nextBtn.setVisible(false);
    this.retryBtn.setVisible(true);
    this.endOverlay.setVisible(true);
  }

  onLevelComplete(info) {
    this.endTitle.setText(`LEVEL ${info.levelId} CLEARED`);
    this.endSub.setText(`Score: ${info.score.toLocaleString()}  •  Next: Level ${info.levelId + 1}`);
    this.nextBtn.setVisible(info.hasNext);
    this.retryBtn.setVisible(!info.hasNext);
    this.endOverlay.setVisible(true);
  }

  showBanner(title, subtitle) {
    this.bannerTitle.setText(title);
    this.bannerSub.setText(subtitle || "");
    this.tweens.killTweensOf(this.bannerGroup);
    this.bannerGroup.setAlpha(0);
    this.tweens.add({
      targets: this.bannerGroup,
      alpha: 1,
      duration: 280,
      hold: 2000,
      yoyo: true,
    });
  }

  showToast(msg) {
    this.toastText.setText(msg);
    this.tweens.killTweensOf(this.toastText);
    this.toastText.setAlpha(1).setY(144);
    this.tweens.add({
      targets: this.toastText,
      y: 112,
      alpha: 0,
      duration: 1300,
      ease: "Quad.easeOut",
    });
  }
}
