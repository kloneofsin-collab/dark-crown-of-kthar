export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload() {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor("#070204");

    const titleSize = Math.max(22, Math.min(40, Math.floor(width * 0.045)));
    const barW = Math.min(460, Math.floor(width * 0.78));

    const title = this.add.text(width / 2, height / 2 - 58, "DARK CROWN OF KTHAR", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: `${titleSize}px`,
      color: "#f2d6d6",
      stroke: "#6b0a14",
      strokeThickness: 6,
    }).setOrigin(0.5);

    const barBg = this.add.rectangle(width / 2, height / 2 + 10, barW, 20, 0x1d090d)
      .setStrokeStyle(2, 0x8f1d28);
    const barFill = this.add.rectangle(width / 2 - barW / 2 + 4, height / 2 + 10, 0, 12, 0xd92638)
      .setOrigin(0, 0.5);
    const pctText = this.add.text(width / 2, height / 2 + 42, "Summoning the Red Sun... 0%", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "16px",
      color: "#c99a9e",
    }).setOrigin(0.5);

    this.load.on("progress", (v) => {
      barFill.width = (barW - 8) * v;
      pctText.setText(`Summoning the Red Sun... ${Math.round(v * 100)}%`);
    });

    this.load.on("complete", () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
      pctText.destroy();
    });

    // Animated spritesheets
    this.load.spritesheet("hero_zaryn_sheet", "./assets/sprites/hero_zaryn_sheet.png", {
      frameWidth: 192,
      frameHeight: 208,
    });
    for (let i = 1; i <= 4; i++) {
      this.load.spritesheet(`grunt_${i}_sheet`, `./assets/sprites/grunt_${i}_sheet.png`, {
        frameWidth: 144,
        frameHeight: 200,
      });
    }

    // Static sprites (title screen, bosses, creatures)
    const sprites = [
      "hero_zaryn",
      "grunt_1", "grunt_2", "grunt_3", "grunt_4",
      "general", "king", "queen", "princess",
      "creature_1", "creature_2", "creature_3",
    ];
    for (const s of sprites) {
      this.load.image(s, `./assets/sprites/${s}.png`);
    }

    // Backgrounds
    this.load.image("bg_sky_redsun", "./assets/bg/bg_sky_redsun.webp");
    this.load.image("bg_alien_homes", "./assets/bg/bg_alien_homes.webp");
    this.load.image("bg_cave", "./assets/bg/bg_cave.webp");
    this.load.image("bg_far_spires", "./assets/bg/bg_far_spires.webp");
    this.load.image("bg_mid_ruins", "./assets/bg/bg_mid_ruins.webp");
    this.load.image("ground_tile", "./assets/bg/ground_tile.png");

    // UI buttons
    const uiButtons = [
      "btn_left", "btn_right", "btn_jump", "btn_attack", "btn_special",
      "btn_start", "btn_pause", "btn_resume", "btn_restart", "btn_menu",
    ];
    for (const b of uiButtons) {
      this.load.image(b, `./assets/ui/${b}.png`);
      this.load.image(`${b}_pressed`, `./assets/ui/${b}_pressed.png`);
    }
    this.load.image("btn_pause_icon", "./assets/ui/btn_pause_icon.png");
  }

  create() {
    this.createProceduralTextures();
    this.createAnimations();
    this.scene.start("TitleScene");
  }

  createAnimations() {
    if (!this.anims.exists("zaryn_idle")) {
      this.anims.create({
        key: "zaryn_idle",
        frames: this.anims.generateFrameNumbers("hero_zaryn_sheet", { start: 0, end: 3 }),
        frameRate: 5,
        repeat: -1,
      });
      this.anims.create({
        key: "zaryn_run",
        frames: this.anims.generateFrameNumbers("hero_zaryn_sheet", { start: 4, end: 11 }),
        frameRate: 14,
        repeat: -1,
      });
      this.anims.create({
        key: "zaryn_jump",
        frames: [{ key: "hero_zaryn_sheet", frame: 12 }],
        frameRate: 1,
        repeat: 0,
      });
      this.anims.create({
        key: "zaryn_fall",
        frames: [{ key: "hero_zaryn_sheet", frame: 13 }],
        frameRate: 1,
        repeat: 0,
      });
      this.anims.create({
        key: "zaryn_land",
        frames: [{ key: "hero_zaryn_sheet", frame: 14 }],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: "zaryn_attack",
        frames: this.anims.generateFrameNumbers("hero_zaryn_sheet", { start: 15, end: 16 }),
        frameRate: 14,
        repeat: 0,
      });
      this.anims.create({
        key: "zaryn_cast",
        frames: [{ key: "hero_zaryn_sheet", frame: 17 }],
        frameRate: 10,
        repeat: 0,
      });
      this.anims.create({
        key: "zaryn_hurt",
        frames: [{ key: "hero_zaryn_sheet", frame: 18 }],
        frameRate: 10,
        repeat: 0,
      });
    }

    for (let i = 1; i <= 4; i++) {
      const key = `grunt_${i}_walk`;
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: this.anims.generateFrameNumbers(`grunt_${i}_sheet`, { start: 0, end: 3 }),
          frameRate: 7,
          repeat: -1,
        });
      }
    }
  }

  createProceduralTextures() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // Soft glowing particle dot
    g.clear();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 7);
    g.generateTexture("fx_particle", 16, 16);

    // Dust puff for running & landing
    g.clear();
    g.fillStyle(0xc9b2b5, 0.75);
    g.fillCircle(10, 10, 8);
    g.fillStyle(0x8a6d72, 0.5);
    g.fillCircle(14, 12, 6);
    g.generateTexture("fx_dust", 24, 24);

    // Spear melee crescent slash
    g.clear();
    g.fillStyle(0x55d6ff, 0.88);
    g.beginPath();
    g.arc(32, 64, 56, -Math.PI * 0.45, Math.PI * 0.45, false);
    g.arc(18, 64, 44, Math.PI * 0.42, -Math.PI * 0.42, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0xd8f8ff, 1);
    g.beginPath();
    g.arc(32, 64, 55, -Math.PI * 0.42, Math.PI * 0.42, false);
    g.strokePath();
    g.generateTexture("fx_slash", 96, 128);

    // Zaryn Crystal-Bolt (Special attack)
    g.clear();
    g.fillStyle(0x28a8ff, 0.35);
    g.fillEllipse(44, 20, 84, 34);
    g.fillStyle(0x6ee7ff, 0.95);
    g.fillPoints([
      { x: 6, y: 20 }, { x: 26, y: 8 }, { x: 84, y: 20 }, { x: 26, y: 32 },
    ], true);
    g.fillStyle(0xffffff, 1);
    g.fillPoints([
      { x: 18, y: 20 }, { x: 34, y: 14 }, { x: 74, y: 20 }, { x: 34, y: 26 },
    ], true);
    g.generateTexture("fx_crystal_bolt", 90, 40);

    // Enemy crimson plasma orb
    g.clear();
    g.fillStyle(0xff1e38, 0.35);
    g.fillCircle(18, 18, 17);
    g.fillStyle(0xff334b, 0.95);
    g.fillCircle(18, 18, 11);
    g.fillStyle(0xffd0d6, 1);
    g.fillCircle(16, 16, 5);
    g.generateTexture("fx_enemy_orb", 36, 36);

    // Boss shockwave crescent
    g.clear();
    g.fillStyle(0xff1a35, 0.85);
    g.fillEllipse(24, 48, 42, 88);
    g.fillStyle(0xff99a8, 1);
    g.fillEllipse(28, 48, 18, 64);
    g.generateTexture("fx_boss_wave", 48, 96);

    // Obsidian spikes (72x36)
    g.clear();
    for (let i = 0; i < 4; i++) {
      const x0 = i * 18;
      g.fillStyle(0x1f0d12, 1);
      g.fillTriangle(x0, 36, x0 + 9, 2, x0 + 18, 36);
      g.fillStyle(0x9e1c2b, 0.85);
      g.fillTriangle(x0 + 6, 36, x0 + 9, 4, x0 + 13, 36);
      g.lineStyle(1, 0xd44052, 0.9);
      g.strokeTriangle(x0, 36, x0 + 9, 2, x0 + 18, 36);
    }
    g.generateTexture("fx_spike", 72, 36);

    // Elevated obsidian platform slab (160x28)
    g.clear();
    g.fillStyle(0x180a0e, 1);
    g.fillRoundedRect(0, 0, 160, 28, 6);
    g.fillStyle(0x4a121b, 1);
    g.fillRect(4, 2, 152, 7);
    g.lineStyle(2, 0x992332, 0.9);
    g.strokeRoundedRect(1, 1, 158, 26, 6);
    g.generateTexture("fx_platform", 160, 28);

    // Checkpoint crystal (inactive)
    g.clear();
    g.fillStyle(0x2a2433, 1);
    g.fillRect(14, 72, 20, 16);
    g.fillStyle(0x4a5568, 0.9);
    g.fillPoints([{ x: 24, y: 6 }, { x: 40, y: 38 }, { x: 24, y: 74 }, { x: 8, y: 38 }], true);
    g.lineStyle(2, 0x8aa0b8, 0.9);
    g.strokePoints([{ x: 24, y: 6 }, { x: 40, y: 38 }, { x: 24, y: 74 }, { x: 8, y: 38 }], true);
    g.generateTexture("fx_checkpoint_off", 48, 88);

    // Checkpoint crystal (active celestial blue)
    g.clear();
    g.fillStyle(0x38bdf8, 0.25);
    g.fillCircle(24, 40, 24);
    g.fillStyle(0x2a2433, 1);
    g.fillRect(14, 72, 20, 16);
    g.fillStyle(0x38bdf8, 1);
    g.fillPoints([{ x: 24, y: 6 }, { x: 40, y: 38 }, { x: 24, y: 74 }, { x: 8, y: 38 }], true);
    g.fillStyle(0xe0f7ff, 1);
    g.fillPoints([{ x: 24, y: 16 }, { x: 32, y: 38 }, { x: 24, y: 60 }, { x: 16, y: 38 }], true);
    g.generateTexture("fx_checkpoint_on", 48, 88);

    // Health crystal pickup
    g.clear();
    g.fillStyle(0xff2e55, 0.3);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0xff3b5c, 1);
    g.fillPoints([{ x: 16, y: 2 }, { x: 28, y: 16 }, { x: 16, y: 30 }, { x: 4, y: 16 }], true);
    g.fillStyle(0xffccd5, 1);
    g.fillPoints([{ x: 16, y: 8 }, { x: 22, y: 16 }, { x: 16, y: 24 }, { x: 10, y: 16 }], true);
    g.generateTexture("fx_health", 32, 32);

    // Energy shard pickup
    g.clear();
    g.fillStyle(0x38bdf8, 0.3);
    g.fillCircle(16, 16, 15);
    g.fillStyle(0x38bdf8, 1);
    g.fillPoints([{ x: 16, y: 2 }, { x: 28, y: 16 }, { x: 16, y: 30 }, { x: 4, y: 16 }], true);
    g.fillStyle(0xe0f7ff, 1);
    g.fillPoints([{ x: 16, y: 8 }, { x: 22, y: 16 }, { x: 16, y: 24 }, { x: 10, y: 16 }], true);
    g.generateTexture("fx_energy", 32, 32);

    // Falling cave rock
    g.clear();
    g.fillStyle(0x2b1218, 1);
    g.fillPoints([
      { x: 24, y: 4 }, { x: 44, y: 16 }, { x: 40, y: 40 },
      { x: 22, y: 46 }, { x: 6, y: 34 }, { x: 8, y: 14 },
    ], true);
    g.lineStyle(2, 0x8f2433, 0.9);
    g.strokePoints([
      { x: 24, y: 4 }, { x: 44, y: 16 }, { x: 40, y: 40 },
      { x: 22, y: 46 }, { x: 6, y: 34 }, { x: 8, y: 14 },
    ], true);
    g.generateTexture("fx_rock", 48, 48);

    // End-of-level Celestial Portal
    g.clear();
    g.fillStyle(0x38bdf8, 0.2);
    g.fillEllipse(48, 80, 92, 152);
    g.fillStyle(0x7dd3fc, 0.45);
    g.fillEllipse(48, 80, 66, 124);
    g.fillStyle(0xe0f7ff, 0.85);
    g.fillEllipse(48, 80, 34, 86);
    g.lineStyle(3, 0x38bdf8, 0.95);
    g.strokeEllipse(48, 80, 74, 134);
    g.generateTexture("fx_portal", 96, 160);

    g.destroy();
  }
}
