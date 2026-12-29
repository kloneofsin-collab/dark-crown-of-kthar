import { sfx } from "../audio.js";
import { resetRunState } from "../storage.js";
import { formatWeaponLabel, getWeapon } from "../weapons.js";
import { music } from "../music.js";
import { getSafeInsets, isFullscreen, toggleFullscreen } from "../fullscreen.js";

export class UIScene extends Phaser.Scene {
  constructor() {
    super("UIScene");
  }

  init(data) {
    this.gameScene = data.gameScene;
  }

  create() {
    this.lastHud = null;
    this.createTopHud();
    this.createBossBar();
    this.createTouchControls();
    this.createOverlays();

    this.layout(this.scale.width, this.scale.height);
    this.scale.on("resize", this.onResize, this);

    const gs = this.gameScene;
    gs.events.on("hud-update", this.onHudUpdate, this);
    gs.events.on("hud-energy", this.onEnergyUpdate, this);
    gs.events.on("pause-changed", this.onPauseChanged, this);
    gs.events.on("game-over", this.onGameOver, this);
    gs.events.on("level-complete", this.onLevelComplete, this);
    gs.events.on("banner", this.showBanner, this);
    gs.events.on("toast", this.showToast, this);
    gs.events.on("grab-state", this.onGrabState, this);

    this.events.once("shutdown", () => {
      this.scale.off("resize", this.onResize, this);
      gs.events.off("hud-update", this.onHudUpdate, this);
      gs.events.off("hud-energy", this.onEnergyUpdate, this);
      gs.events.off("pause-changed", this.onPauseChanged, this);
      gs.events.off("game-over", this.onGameOver, this);
      gs.events.off("level-complete", this.onLevelComplete, this);
      gs.events.off("banner", this.showBanner, this);
      gs.events.off("toast", this.showToast, this);
      gs.events.off("grab-state", this.onGrabState, this);
    });

    gs.emitHud();
  }

  onResize(gameSize) {
    this.layout(gameSize.width, gameSize.height);
  }

  createTopHud() {
    // Top-left panel container (origin at top-left of panel)
    this.hudPanel = this.add.container(0, 0).setDepth(20);
    this.hudBg = this.add.rectangle(142, 52, 284, 104, 0x0d0407, 0.8)
      .setStrokeStyle(2, 0x7d1622);
    this.levelText = this.add.text(12, 8, "LV 1 • Crimson Horizon", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "13px",
      fontStyle: "bold",
      color: "#f2d6d9",
    });

    this.hpLabel = this.add.text(12, 30, "HP", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "12px",
      color: "#ff8c99",
    });
    this.hpBg = this.add.rectangle(152, 36, 206, 13, 0x260a0e).setStrokeStyle(1, 0x8f1d28);
    this.hpFill = this.add.rectangle(51, 36, 202, 9, 0xd92638).setOrigin(0, 0.5);

    this.spLabel = this.add.text(12, 51, "SP", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "12px",
      color: "#7dd3fc",
    });
    this.spBg = this.add.rectangle(152, 57, 206, 11, 0x091a26).setStrokeStyle(1, 0x1d6c8f);
    this.spFill = this.add.rectangle(51, 57, 202, 7, 0x38bdf8).setOrigin(0, 0.5);

    this.lifeIcon = this.add.image(22, 83, "fx_life").setScale(0.56);
    this.livesText = this.add.text(36, 74, "x3", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "14px",
      fontStyle: "bold",
      color: "#ffe082",
    });

    this.weaponIcon = this.add.image(82, 83, "fx_weapon_blade").setScale(0.52);
    this.weaponText = this.add.text(98, 75, "CELESTIAL BLADE I", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "12px",
      fontStyle: "bold",
      color: "#7dd3fc",
    });

    this.hudPanel.add([
      this.hudBg, this.levelText, this.hpLabel, this.hpBg, this.hpFill,
      this.spLabel, this.spBg, this.spFill,
      this.lifeIcon, this.livesText, this.weaponIcon, this.weaponText,
    ]);

    // Grab escape prompt (hidden unless grabbed)
    this.grabContainer = this.add.container(0, 0).setVisible(false).setDepth(26);
    this.grabBg = this.add.rectangle(0, 0, 310, 44, 0x1a0308, 0.88).setStrokeStyle(2, 0xff2a44);
    this.grabLabel = this.add.text(0, -10, "GRABBED! MASH ATTACK / JUMP!", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "13px",
      fontStyle: "bold",
      color: "#ffd0d8",
    }).setOrigin(0.5);
    this.grabBarBg = this.add.rectangle(0, 10, 260, 10, 0x2c0710).setStrokeStyle(1, 0xff4d6a);
    this.grabBarFill = this.add.rectangle(-128, 10, 0, 6, 0x6ee7ff).setOrigin(0, 0.5);
    this.grabContainer.add([this.grabBg, this.grabLabel, this.grabBarBg, this.grabBarFill]);

    // Top-right controls: Score, Fullscreen, SFX, Pause icon
    this.scoreText = this.add.text(0, 0, "SCORE: 0", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "17px",
      fontStyle: "bold",
      color: "#f2d6d9",
      stroke: "#000000",
      strokeThickness: 4,
    }).setOrigin(1, 0).setDepth(20);

    this.fsBtn = this.add.text(0, 0, isFullscreen(this) ? "EXIT FS" : "FULL", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "12px",
      fontStyle: "bold",
      color: "#f7e7e9",
      backgroundColor: "#2d0b12",
      padding: { x: 8, y: 4 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(20);
    this.fsBtn.on("pointerdown", async () => {
      sfx.click();
      await toggleFullscreen(this);
      this.time.delayedCall(120, () => {
        if (this.fsBtn?.active) {
          this.fsBtn.setText(isFullscreen(this) ? "EXIT FS" : "FULL");
        }
      });
    });

    this.muteText = this.add.text(0, 0, sfx.muted ? "SFX OFF" : "SFX ON", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "12px",
      color: "#c79ca2",
      backgroundColor: "#1b080c",
      padding: { x: 8, y: 4 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(20);
    this.muteText.on("pointerdown", () => {
      const m = sfx.toggleMute();
      this.muteText.setText(m ? "SFX OFF" : "SFX ON");
      if (!m) sfx.click();
    });

    this.musicText = music.addToggleButton(this, { fontSize: "12px", depth: 20 });

    this.pauseIcon = this.add.image(0, 0, "btn_pause_icon")
      .setInteractive({ useHandCursor: true })
      .setDepth(20);
    this.pauseIcon.on("pointerdown", () => {
      sfx.click();
      this.gameScene.togglePause();
    });

    // Toast & Banner
    this.toastText = this.add.text(0, 0, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "18px",
      fontStyle: "bold",
      color: "#7dd3fc",
      stroke: "#050d14",
      strokeThickness: 5,
    }).setOrigin(0.5).setAlpha(0).setDepth(22);

    this.bannerGroup = this.add.container(0, 0).setAlpha(0).setDepth(22);
    this.bannerBg = this.add.rectangle(0, 0, 560, 82, 0x0b0204, 0.84).setStrokeStyle(2, 0xa81d2d);
    this.bannerTitle = this.add.text(0, -14, "", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "26px",
      color: "#f7e7e9",
      stroke: "#5c0812",
      strokeThickness: 5,
    }).setOrigin(0.5);
    this.bannerSub = this.add.text(0, 20, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "14px",
      color: "#d9adb3",
    }).setOrigin(0.5);
    this.bannerGroup.add([this.bannerBg, this.bannerTitle, this.bannerSub]);
  }

  createBossBar() {
    this.bossContainer = this.add.container(0, 0).setVisible(false).setDepth(21);
    const bg = this.add.rectangle(0, 0, 420, 56, 0x100306, 0.86).setStrokeStyle(2, 0xd92638);
    this.bossNameText = this.add.text(0, -14, "BOSS", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "15px",
      color: "#ff6b7a",
    }).setOrigin(0.5);
    const barBg = this.add.rectangle(0, 12, 380, 14, 0x26080d).setStrokeStyle(1, 0xa81d2d);
    this.bossHpFill = this.add.rectangle(-188, 12, 376, 10, 0xff2a44).setOrigin(0, 0.5);
    this.bossContainer.add([bg, this.bossNameText, barBg, this.bossHpFill]);
  }

  createTouchControls() {
    this.btnLeft = this.makeHoldButton("btn_left", (down) => {
      this.gameScene.touchInput.left = down;
    });
    this.btnRight = this.makeHoldButton("btn_right", (down) => {
      this.gameScene.touchInput.right = down;
    });
    this.btnAttack = this.makeActionButton("btn_attack", () => {
      this.gameScene.touchInput.attackPressed = true;
    });
    this.btnJump = this.makeHoldButton("btn_jump", (down, justDown) => {
      this.gameScene.touchInput.jumpHeld = down;
      if (justDown) this.gameScene.touchInput.jumpPressed = true;
    });
    this.btnSpecial = this.makeActionButton("btn_special", () => {
      this.gameScene.touchInput.specialPressed = true;
    });
  }

  makeHoldButton(key, onChange) {
    const activePointers = new Set();
    const btn = this.add.image(0, 0, key)
      .setAlpha(0.88)
      .setInteractive()
      .setDepth(20);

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

  makeActionButton(key, onTrigger) {
    const btn = this.add.image(0, 0, key)
      .setAlpha(0.9)
      .setInteractive()
      .setDepth(20);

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

  createOverlays() {
    this.pauseOverlay = this.add.container(0, 0).setVisible(false).setDepth(30);
    this.pauseDim = this.add.rectangle(0, 0, 1280, 720, 0x050103, 0.76).setInteractive();
    this.pauseTitle = this.add.text(0, 0, "PAUSED", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "44px",
      color: "#f5dfe2",
      stroke: "#6b0a14",
      strokeThickness: 8,
    }).setOrigin(0.5);
    this.resumeBtn = this.makeMenuBtn("btn_resume", () => {
      sfx.click();
      this.gameScene.togglePause();
    });
    this.restartBtn = this.makeMenuBtn("btn_restart", () => {
      sfx.click();
      this.gameScene.scene.restart({ levelId: this.gameScene.levelId, score: this.gameScene.score, lives: this.gameScene.lives, weaponId: this.gameScene.weaponId, weaponTier: this.gameScene.weaponTier });
    });
    this.menuBtn = this.makeMenuBtn("btn_menu", () => {
      sfx.click();
      this.gameScene.scene.stop("UIScene");
      this.gameScene.scene.start("TitleScene");
    });
    this.pauseOverlay.add([this.pauseDim, this.pauseTitle, this.resumeBtn, this.restartBtn, this.menuBtn]);

    this.endOverlay = this.add.container(0, 0).setVisible(false).setDepth(35);
    this.endDim = this.add.rectangle(0, 0, 1280, 720, 0x050103, 0.82).setInteractive();
    this.endTitle = this.add.text(0, 0, "", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "42px",
      color: "#f5dfe2",
      stroke: "#7a0a16",
      strokeThickness: 8,
      align: "center",
    }).setOrigin(0.5);
    this.endSub = this.add.text(0, 0, "", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "20px",
      color: "#d9b4b9",
    }).setOrigin(0.5);
    this.nextBtn = this.makeMenuBtn("btn_start", () => {
      sfx.click();
      const nextId = Math.min(25, this.gameScene.levelId + 1);
      this.gameScene.scene.restart({ levelId: nextId, score: this.gameScene.score, lives: this.gameScene.lives, weaponId: this.gameScene.weaponId, weaponTier: this.gameScene.weaponTier });
    });
    this.retryBtn = this.makeMenuBtn("btn_restart", () => {
      sfx.click();
      const fresh = resetRunState();
      this.gameScene.scene.restart({ levelId: this.gameScene.levelId, score: 0, ...fresh });
    });
    this.endMenuBtn = this.makeMenuBtn("btn_menu", () => {
      sfx.click();
      this.gameScene.scene.stop("UIScene");
      this.gameScene.scene.start("TitleScene");
    });
    this.endOverlay.add([this.endDim, this.endTitle, this.endSub, this.nextBtn, this.retryBtn, this.endMenuBtn]);
  }

  makeMenuBtn(key, onClick) {
    const btn = this.add.image(0, 0, key)
      .setInteractive({ useHandCursor: true });
    btn.on("pointerdown", () => btn.setTexture(`${key}_pressed`));
    btn.on("pointerout", () => btn.setTexture(key));
    btn.on("pointerup", () => {
      btn.setTexture(key);
      onClick();
    });
    return btn;
  }

  layout(w, h) {
    const safe = getSafeInsets();
    const padTop = Math.max(10, safe.top + 8);
    const padBottom = Math.max(12, safe.bottom + 10);
    if (this.grabContainer) this.grabContainer.setPosition(w / 2, Math.max(122, h * 0.25));
    const padLeft = Math.max(12, safe.left + 10);
    const padRight = Math.max(12, safe.right + 10);
    const isPortrait = h > w;

    // Top-left HUD panel scaled cleanly for narrow portrait or compact landscape
    const hudScale = isPortrait
      ? Math.max(0.62, Math.min(0.76, (w * 0.46) / 272))
      : Math.max(0.78, Math.min(1.05, h / 540));
    this.hudPanel.setPosition(padLeft, padTop).setScale(hudScale);

    // Top-right HUD (Pause icon + Score + SFX + Fullscreen)
    const pauseScale = Math.max(0.46, Math.min(0.72, (Math.min(w, h) * 0.115) / 96));
    const pauseR = (96 * pauseScale) / 2;
    this.pauseIcon.setPosition(w - padRight - pauseR, padTop + pauseR).setScale(pauseScale);

    const rightEdge = this.pauseIcon.x - pauseR - 10;
    this.scoreText.setPosition(rightEdge, padTop + 2)
      .setFontSize(`${isPortrait ? 14 : Math.max(14, Math.min(18, Math.floor(h * 0.032)))}px`);
    this.muteText.setPosition(rightEdge, padTop + (isPortrait ? 22 : 26));
    this.fsBtn.setPosition(rightEdge - this.muteText.width - 6, padTop + (isPortrait ? 22 : 26));
    if (isPortrait) {
      // Narrow screens: music toggle drops to its own row under SFX so it never covers the HP panel.
      this.musicText.setPosition(rightEdge, padTop + 22 + this.muteText.height + 4);
    } else {
      this.musicText.setPosition(this.fsBtn.x - this.fsBtn.width - 6, padTop + 26);
    }
    this.fsBtn.setText(isFullscreen(this) ? "EXIT FS" : "FULL");

    // Boss bar centered at top (below top HUD in portrait so it never overlaps)
    const bossScale = Math.max(0.68, Math.min(1.0, (w - padLeft - padRight - 20) / 440));
    this.bossContainer
      .setPosition(w / 2, isPortrait ? padTop + 76 * hudScale + 36 : padTop + 32)
      .setScale(bossScale);

    // Banner & Toast
    const banScale = Math.max(0.58, Math.min(1.0, (w - 32) / 580));
    this.bannerGroup.setPosition(w / 2, h * 0.34).setScale(banScale);
    this.toastText.setPosition(w / 2, h * 0.22);

    // Corner-anchored multitouch controls (always reachable, never overlapping)
    const targetBtnPx = isPortrait
      ? Math.max(66, Math.min(88, Math.floor(w * 0.19)))
      : Math.max(64, Math.min(112, Math.floor(h * 0.205)));
    const btnScale = targetBtnPx / 160;
    const half = targetBtnPx / 2;
    const gap = Math.max(10, Math.round(targetBtnPx * 0.16));
    const yBottom = h - padBottom - half;

    // Bottom-left: Left & Right
    this.btnLeft.setPosition(padLeft + half, yBottom).setScale(btnScale);
    this.btnRight.setPosition(padLeft + half + targetBtnPx + gap, yBottom).setScale(btnScale);

    // Bottom-right: Jump (outer corner), Attack (inner), Special (above them)
    this.btnJump.setPosition(w - padRight - half, yBottom).setScale(btnScale);
    this.btnAttack.setPosition(w - padRight - half - targetBtnPx - gap, yBottom).setScale(btnScale);
    this.btnSpecial.setPosition(
      w - padRight - half - (targetBtnPx + gap) * 0.45,
      yBottom - targetBtnPx - Math.max(8, Math.round(gap * 0.7))
    ).setScale(btnScale * 0.9);

    // Overlays
    const menuBtnScale = Math.max(0.38, Math.min(0.64, Math.min((w * 0.7) / 480, (h * 0.13) / 140)));
    const btnStep = Math.round(140 * menuBtnScale + Math.max(12, h * 0.03));

    this.pauseDim.setPosition(w / 2, h / 2).setSize(w, h);
    this.pauseTitle.setPosition(w / 2, h * 0.22).setFontSize(`${Math.max(28, Math.min(48, Math.floor(h * 0.085)))}px`);
    this.resumeBtn.setPosition(w / 2, h * 0.42).setScale(menuBtnScale);
    this.restartBtn.setPosition(w / 2, h * 0.42 + btnStep).setScale(menuBtnScale);
    this.menuBtn.setPosition(w / 2, h * 0.42 + btnStep * 2).setScale(menuBtnScale);

    this.endDim.setPosition(w / 2, h / 2).setSize(w, h);
    this.endTitle.setPosition(w / 2, h * 0.22)
      .setFontSize(`${Math.max(24, Math.min(44, Math.floor(w * 0.05)))}px`)
      .setWordWrapWidth(w - 36);
    this.endSub.setPosition(w / 2, h * 0.34).setFontSize(`${Math.max(15, Math.min(22, Math.floor(w * 0.032)))}px`);
    this.nextBtn.setPosition(w / 2, h * 0.52).setScale(menuBtnScale);
    this.retryBtn.setPosition(w / 2, h * 0.52).setScale(menuBtnScale);
    this.endMenuBtn.setPosition(w / 2, h * 0.52 + btnStep).setScale(menuBtnScale);
  }

  onHudUpdate(data) {
    this.lastHud = data;
    this.levelText.setText(`LV ${data.levelId}/25 • ${data.levelTitle}`);
    this.hpFill.width = 202 * Phaser.Math.Clamp(data.hp / data.maxHp, 0, 1);
    this.onEnergyUpdate(data.energy, data.maxEnergy);
    this.scoreText.setText(`SCORE: ${data.score.toLocaleString()}`);
    if (this.livesText && data.lives != null) {
      this.livesText.setText(`x${data.lives}`);
      this.livesText.setColor(data.lives <= 1 ? "#ff6b7a" : "#ffe082");
    }
    if (this.weaponText && data.weaponId) {
      const wDef = getWeapon(data.weaponId);
      this.weaponIcon.setTexture(wDef.iconKey);
      this.weaponText.setText(formatWeaponLabel(data.weaponId, data.weaponTier || 1));
      const hex = "#" + wDef.accent.toString(16).padStart(6, "0");
      this.weaponText.setColor(hex);
    }

    if (data.boss) {
      this.bossContainer.setVisible(true);
      this.bossNameText.setText(`${data.boss.name} — ${data.boss.subtitle}`);
      this.bossHpFill.width = 376 * Phaser.Math.Clamp(data.boss.hp / data.boss.maxHp, 0, 1);
    } else {
      this.bossContainer.setVisible(false);
    }
  }

  onEnergyUpdate(energy, maxEnergy) {
    this.spFill.width = 202 * Phaser.Math.Clamp(energy / maxEnergy, 0, 1);
    if (this.btnSpecial) {
      this.btnSpecial.setAlpha(energy >= 32 ? 0.94 : 0.45);
    }
  }


  onGrabState(info) {
    if (!this.grabContainer) return;
    if (!info || !info.active) {
      this.grabContainer.setVisible(false);
      return;
    }
    this.grabContainer.setVisible(true);
    const pct = Phaser.Math.Clamp((info.struggle || 0) / Math.max(1, info.needed || 4), 0, 1);
    this.grabBarFill.width = 256 * pct;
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
    this.toastText.setAlpha(1).setY(this.scale.height * 0.24);
    this.tweens.add({
      targets: this.toastText,
      y: this.scale.height * 0.17,
      alpha: 0,
      duration: 1300,
      ease: "Quad.easeOut",
    });
  }
}
