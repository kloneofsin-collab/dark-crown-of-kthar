import { preloadMusic } from "../music.js";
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
    for (let act = 1; act <= 4; act++) {
      this.load.image(`terrain_act${act}`, `./assets/tiles/terrain_act${act}.png`);
      this.load.image(`terrain_cap_act${act}`, `./assets/tiles/terrain_cap_act${act}.png`);
      this.load.image(`ledge_act${act}`, `./assets/tiles/ledge_act${act}.png`);
      this.load.image(`ledge_step_act${act}`, `./assets/tiles/ledge_act${act}.png`);
    }
    this.load.image("mover_platform", "./assets/tiles/mover_platform.png");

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

    // Background music (OGG with MP3 fallback)
    preloadMusic(this);
  }

  create() {
    this.createProceduralTextures();
    this.createWorldPlatformTextures();
    this.createAlienPlantTextures();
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


    // Soft ground contact shadow
    g.clear();
    g.fillStyle(0x000000, 0.42);
    g.fillEllipse(48, 12, 84, 18);
    g.fillStyle(0x000000, 0.24);
    g.fillEllipse(48, 12, 94, 22);
    g.generateTexture("fx_shadow", 96, 24);

    this.createLightTextures();

    // Crimson Greatblade sweeping arc
    g.clear();
    g.fillStyle(0xff1f3a, 0.85);
    g.beginPath();
    g.arc(38, 88, 80, -Math.PI * 0.52, Math.PI * 0.52, false);
    g.arc(16, 88, 56, Math.PI * 0.46, -Math.PI * 0.46, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(4, 0xffc078, 1);
    g.beginPath();
    g.arc(38, 88, 79, -Math.PI * 0.48, Math.PI * 0.48, false);
    g.strokePath();
    g.generateTexture("fx_slash_greatblade", 132, 176);

    // Shadow Twin Daggers rapid X-arc
    g.clear();
    g.fillStyle(0xd946ef, 0.88);
    g.beginPath();
    g.arc(26, 48, 42, -Math.PI * 0.45, Math.PI * 0.45, false);
    g.arc(14, 48, 30, Math.PI * 0.42, -Math.PI * 0.42, true);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, 0xffd0f5, 1);
    g.beginPath();
    g.arc(26, 48, 41, -Math.PI * 0.4, Math.PI * 0.4, false);
    g.strokePath();
    g.generateTexture("fx_slash_daggers", 76, 96);

    // Astral Crystal Lance piercing thrust beam
    g.clear();
    g.fillStyle(0x38bdf8, 0.32);
    g.fillEllipse(84, 32, 160, 44);
    g.fillStyle(0x7dd3fc, 0.92);
    g.fillPoints([
      { x: 6, y: 32 }, { x: 46, y: 12 }, { x: 162, y: 32 }, { x: 46, y: 52 },
    ], true);
    g.fillStyle(0xf0f9ff, 1);
    g.fillPoints([
      { x: 24, y: 32 }, { x: 64, y: 22 }, { x: 154, y: 32 }, { x: 64, y: 42 },
    ], true);
    g.generateTexture("fx_slash_lance", 168, 64);

    // Blood spatter droplet (replaces old teeth/jaw overlay)
    g.clear();
    g.fillStyle(0x880814, 0.95);
    g.fillCircle(7, 8, 5.5);
    g.fillTriangle(7, 1, 11, 7, 3, 7);
    g.fillStyle(0xdc1428, 1);
    g.fillCircle(7, 8.5, 3.6);
    g.fillStyle(0xff5268, 0.9);
    g.fillCircle(5.5, 7, 1.3);
    g.generateTexture("fx_blood_drop", 14, 15);

    // Blood ground splatter decal
    g.clear();
    g.fillStyle(0x6b040e, 0.88);
    g.fillEllipse(22, 8, 34, 8);
    g.fillEllipse(10, 7, 12, 5);
    g.fillEllipse(35, 9, 10, 4.5);
    g.fillStyle(0xa80c1c, 0.82);
    g.fillEllipse(21, 7.5, 22, 5);
    g.fillCircle(5, 8, 2.2);
    g.fillCircle(41, 7, 1.8);
    g.generateTexture("fx_blood_decal", 46, 14);

    // Sparse drifting spore / seed / ember speck for flora breeze
    g.clear();
    g.fillStyle(0xffffff, 0.45);
    g.fillCircle(5, 5, 4.2);
    g.fillStyle(0xffffff, 0.95);
    g.fillCircle(5, 5, 2);
    g.generateTexture("fx_spore", 10, 10);

    // Grab claw ring
    g.clear();
    g.lineStyle(4, 0xff2244, 0.92);
    g.strokeCircle(32, 32, 26);
    g.lineStyle(2, 0xff99aa, 0.95);
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI * 2 * i) / 6;
      g.beginPath();
      g.moveTo(32 + Math.cos(a) * 14, 32 + Math.sin(a) * 14);
      g.lineTo(32 + Math.cos(a) * 30, 32 + Math.sin(a) * 30);
      g.strokePath();
    }
    g.generateTexture("fx_grab_claw", 64, 64);

    // Extra Life (1-UP) golden-crimson winged heart crest
    g.clear();
    g.fillStyle(0xffd700, 0.34);
    g.fillCircle(20, 20, 19);
    g.fillStyle(0xff2a4b, 1);
    g.fillCircle(14, 15, 7);
    g.fillCircle(26, 15, 7);
    g.fillTriangle(7, 17, 33, 17, 20, 33);
    g.lineStyle(2, 0xffe680, 1);
    g.strokeCircle(20, 20, 16);
    g.fillStyle(0xfff5cc, 1);
    g.fillCircle(15, 14, 2.5);
    g.generateTexture("fx_life", 40, 40);

    // Weapon pickups & upgrade shard
    const makeWeaponIcon = (key, color, accent, shape) => {
      g.clear();
      g.fillStyle(color, 0.28);
      g.fillCircle(22, 22, 20);
      g.lineStyle(2, accent, 0.95);
      g.strokeCircle(22, 22, 18);
      if (shape === "greatblade") {
        g.fillStyle(color, 1);
        g.fillPoints([{ x: 18, y: 6 }, { x: 26, y: 6 }, { x: 28, y: 28 }, { x: 16, y: 28 }], true);
        g.fillStyle(accent, 1);
        g.fillRect(11, 27, 22, 4);
        g.fillRect(20, 31, 4, 8);
      } else if (shape === "daggers") {
        g.fillStyle(color, 1);
        g.fillTriangle(10, 10, 22, 26, 15, 28);
        g.fillTriangle(34, 10, 22, 26, 29, 28);
        g.fillStyle(accent, 1);
        g.fillCircle(22, 28, 4);
      } else if (shape === "lance") {
        g.fillStyle(accent, 1);
        g.fillRect(20, 14, 4, 24);
        g.fillStyle(color, 1);
        g.fillTriangle(22, 4, 30, 18, 14, 18);
      } else if (shape === "upgrade") {
        g.fillStyle(0xffd700, 1);
        g.fillPoints([{ x: 22, y: 5 }, { x: 35, y: 22 }, { x: 22, y: 39 }, { x: 9, y: 22 }], true);
        g.fillStyle(0xfff7cc, 1);
        g.fillPoints([{ x: 22, y: 12 }, { x: 29, y: 22 }, { x: 22, y: 32 }, { x: 15, y: 22 }], true);
      } else {
        g.fillStyle(color, 1);
        g.fillTriangle(22, 5, 27, 27, 17, 27);
        g.fillStyle(accent, 1);
        g.fillRect(14, 27, 16, 4);
        g.fillRect(20, 31, 4, 7);
      }
      g.generateTexture(key, 44, 44);
    };
    makeWeaponIcon("fx_weapon_blade", 0x55d6ff, 0xd8f8ff, "blade");
    makeWeaponIcon("fx_weapon_greatblade", 0xff2a44, 0xffc078, "greatblade");
    makeWeaponIcon("fx_weapon_daggers", 0xd946ef, 0xffb8f0, "daggers");
    makeWeaponIcon("fx_weapon_lance", 0x38bdf8, 0xe0f7ff, "lance");
    makeWeaponIcon("fx_weapon_upgrade", 0xf59e0b, 0xfff3b0, "upgrade");

    // Gothic Weapon Altar / Crate pedestal
    g.clear();
    g.fillStyle(0x1b0c12, 1);
    g.fillRoundedRect(4, 26, 48, 22, 4);
    g.fillStyle(0x3a1420, 1);
    g.fillRect(8, 22, 40, 6);
    g.lineStyle(2, 0xc9384a, 0.95);
    g.strokeRoundedRect(4, 26, 48, 22, 4);
    g.fillStyle(0xffd700, 0.85);
    g.fillRect(22, 30, 12, 10);
    g.generateTexture("fx_altar", 56, 48);

    g.destroy();
    // Painted act terrain is loaded from assets/tiles.
  }

  createActTerrainTextures() {
    const palettes = {
      1: { base: "#1a1014", dark: "#0d0709", mid: "#2a171c", accent: "#d3263a", glow: "#ff4d5e", cap: "#4a2a30", rim: "#ff6b78", style: "basalt" },
      2: { base: "#140c12", dark: "#080406", mid: "#241018", accent: "#b01838", glow: "#ff2f55", cap: "#3a1c28", rim: "#ff5a78", style: "crystal" },
      3: { base: "#12141a", dark: "#07080c", mid: "#22262f", accent: "#c9d0da", glow: "#ff3348", cap: "#3a404c", rim: "#e8eef6", style: "steel" },
      4: { base: "#161018", dark: "#08060a", mid: "#2a2230", accent: "#d8dde6", glow: "#ff2a4b", cap: "#4a4050", rim: "#f4f0f6", style: "marble" },
    };

    for (let act = 1; act <= 4; act++) {
      const p = palettes[act];
      const tex = this.textures.createCanvas(`terrain_act${act}`, 128, 128);
      const ctx = tex.getContext();
      ctx.fillStyle = p.base;
      ctx.fillRect(0, 0, 128, 128);
      // strata bands
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? p.mid : p.dark;
        ctx.globalAlpha = 0.55;
        ctx.fillRect(0, y, 128, 7);
      }
      ctx.globalAlpha = 1;
      if (p.style === "basalt") {
        ctx.strokeStyle = p.accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(18, 0); ctx.lineTo(28, 40); ctx.lineTo(16, 78); ctx.lineTo(30, 128);
        ctx.moveTo(86, 0); ctx.lineTo(74, 46); ctx.lineTo(92, 90); ctx.lineTo(80, 128);
        ctx.stroke();
        ctx.fillStyle = p.glow;
        ctx.globalAlpha = 0.35;
        ctx.fillRect(26, 36, 3, 28);
        ctx.globalAlpha = 1;
      } else if (p.style === "crystal") {
        ctx.fillStyle = p.glow;
        for (const [x, y] of [[24, 30], [70, 18], [96, 70], [40, 96]]) {
          ctx.beginPath();
          ctx.moveTo(x, y - 10);
          ctx.lineTo(x + 7, y);
          ctx.lineTo(x, y + 12);
          ctx.lineTo(x - 7, y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (p.style === "steel") {
        ctx.fillStyle = p.accent;
        for (let y = 12; y < 128; y += 28) {
          for (let x = 12; x < 128; x += 32) {
            ctx.beginPath();
            ctx.arc(x, y, 2.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.strokeStyle = p.glow;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(8, 8, 112, 112);
      } else {
        ctx.strokeStyle = p.accent;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1;
        for (let i = 0; i < 6; i++) {
          ctx.beginPath();
          ctx.moveTo(0, 20 + i * 18);
          ctx.bezierCurveTo(40, 10 + i * 18, 80, 32 + i * 18, 128, 18 + i * 18);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = p.glow;
        ctx.fillRect(60, 0, 6, 128);
      }
      tex.refresh();

      const cap = this.textures.createCanvas(`terrain_cap_act${act}`, 128, 28);
      const c = cap.getContext();
      c.fillStyle = p.cap;
      c.fillRect(0, 0, 128, 28);
      c.fillStyle = p.rim;
      c.fillRect(0, 0, 128, 5);
      c.fillStyle = p.glow;
      c.globalAlpha = 0.8;
      c.fillRect(0, 5, 128, 2);
      c.globalAlpha = 1;
      c.fillStyle = p.dark;
      c.fillRect(0, 24, 128, 4);
      if (p.style === "steel" || p.style === "marble") {
        c.fillStyle = p.accent;
        for (let x = 10; x < 128; x += 24) c.fillRect(x, 12, 8, 3);
      }
      cap.refresh();

      this.makeLedgeTexture(`ledge_act${act}`, p, false);
      this.makeLedgeTexture(`ledge_step_act${act}`, p, true);
    }

    const mv = this.textures.createCanvas("mover_platform", 160, 26);
    const m = mv.getContext();
    m.fillStyle = "#141820";
    m.fillRect(0, 4, 160, 16);
    m.fillStyle = "#2c3444";
    m.fillRect(0, 4, 160, 6);
    m.fillStyle = "#7df0ff";
    m.fillRect(0, 3, 160, 3);
    m.fillStyle = "#ff3b55";
    m.fillRect(6, 18, 148, 3);
    m.fillStyle = "rgba(80, 230, 255, 0.55)";
    m.beginPath();
    m.moveTo(50, 21); m.lineTo(80, 26); m.lineTo(110, 21);
    m.closePath();
    m.fill();
    m.fillStyle = "#d7dee8";
    m.fillRect(4, 8, 4, 8);
    m.fillRect(152, 8, 4, 8);
    mv.refresh();
  }

  makeLedgeTexture(key, p, step) {
    const t = this.textures.createCanvas(key, 160, 34);
    const c = t.getContext();
    c.fillStyle = p.dark;
    c.fillRect(0, 6, 160, 22);
    c.fillStyle = p.mid;
    c.fillRect(4, 8, 152, 16);
    c.fillStyle = p.rim;
    c.fillRect(0, 2, 160, 6);
    c.fillStyle = p.glow;
    c.fillRect(0, 7, 160, 2);
    // underside brackets
    c.fillStyle = p.cap;
    for (let x = 14; x < 150; x += 32) {
      c.beginPath();
      c.moveTo(x, 26);
      c.lineTo(x + 10, 26);
      c.lineTo(x + 5, 34);
      c.closePath();
      c.fill();
    }
    if (step) {
      c.fillStyle = p.accent;
      c.fillRect(0, 12, 160, 2);
    }
    t.refresh();
  }

  createLightTextures() {
    const mk = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const c = this.textures.createCanvas(key, w, h);
      draw(c.getContext(), w, h);
      c.refresh();
    };
    // Soft radial light halo (white; tinted per torch)
    mk("fx_light_halo", 256, 256, (ctx, w, h) => {
      const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,0.95)");
      g.addColorStop(0.18, "rgba(255,255,255,0.55)");
      g.addColorStop(0.45, "rgba(255,255,255,0.2)");
      g.addColorStop(0.75, "rgba(255,255,255,0.05)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    // Small ember / spark
    mk("fx_ember", 12, 12, (ctx, w, h) => {
      const g = ctx.createRadialGradient(6, 6, 0, 6, 6, 6);
      g.addColorStop(0, "rgba(255,255,230,1)");
      g.addColorStop(0.4, "rgba(255,190,90,0.8)");
      g.addColorStop(1, "rgba(255,90,20,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    });
    // Flame frames: 4 flicker shapes, drawn pointing up from bottom centre.
    for (let f = 0; f < 4; f++) {
      mk(`fx_flame_${f}`, 32, 48, (ctx, w, h) => {
        const sway = [0, 3, -2, 1.5][f];
        const tall = [1, 0.9, 1.08, 0.96][f];
        const flame = (scale, color) => {
          ctx.fillStyle = color;
          ctx.beginPath();
          const bx = 16, by = 46;
          const top = by - 40 * tall * scale;
          ctx.moveTo(bx, top);
          ctx.bezierCurveTo(bx + 11 * scale + sway, top + 16 * scale, bx + 12 * scale, by - 6, bx, by);
          ctx.bezierCurveTo(bx - 12 * scale, by - 6, bx - 11 * scale + sway, top + 16 * scale, bx + sway * 0.6, top);
          ctx.closePath();
          ctx.fill();
        };
        flame(1, "rgba(255,92,20,0.92)");
        flame(0.72, "rgba(255,170,50,0.95)");
        flame(0.42, "rgba(255,240,170,1)");
      });
    }
    // Brazier: iron bowl on a short stand. Origin bottom.
    mk("torch_brazier", 44, 64, (ctx) => {
      ctx.fillStyle = "#1a1418";
      ctx.fillRect(19, 34, 6, 24);
      ctx.beginPath(); ctx.moveTo(8, 62); ctx.lineTo(36, 62); ctx.lineTo(30, 56); ctx.lineTo(14, 56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#2c2328";
      ctx.beginPath(); ctx.moveTo(4, 26); ctx.lineTo(40, 26); ctx.lineTo(33, 38); ctx.lineTo(11, 38); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#6a5a62"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, 26); ctx.lineTo(40, 26); ctx.stroke();
      ctx.strokeStyle = "#4a3a42"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(11, 38); ctx.lineTo(33, 38); ctx.stroke();
      // legs
      ctx.strokeStyle = "#1a1418"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(20, 40); ctx.lineTo(10, 60); ctx.moveTo(24, 40); ctx.lineTo(34, 60); ctx.stroke();
      // coals
      ctx.fillStyle = "#ff5a1e";
      ctx.fillRect(10, 23, 24, 3);
    });
    // Cave fungus lamp: glowing mushroom cluster.
    mk("torch_fungus", 44, 64, (ctx) => {
      ctx.fillStyle = "#2a2230";
      ctx.fillRect(8, 58, 28, 6);
      const shroom = (x, top, w, h, col) => {
        ctx.fillStyle = "#b8c8c0";
        ctx.fillRect(x - 2, top + h * 0.4, 4, 58 - top - h * 0.4);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(x, top + h * 0.4, w / 2, h * 0.45, 0, Math.PI, 0); ctx.fill();
      };
      shroom(13, 34, 16, 16, "#3fd6c8");
      shroom(31, 38, 14, 14, "#4f8cff");
      shroom(22, 20, 22, 20, "#5cf0d8");
      ctx.fillStyle = "rgba(230,255,250,0.8)";
      ctx.beginPath(); ctx.arc(19, 25, 2, 0, Math.PI * 2); ctx.arc(26, 28, 1.6, 0, Math.PI * 2); ctx.fill();
    });
    // Alien crystal lamp on a gothic stand.
    mk("torch_crystal", 44, 72, (ctx) => {
      ctx.fillStyle = "#17121c";
      ctx.beginPath(); ctx.moveTo(10, 70); ctx.lineTo(34, 70); ctx.lineTo(29, 64); ctx.lineTo(15, 64); ctx.closePath(); ctx.fill();
      ctx.fillRect(19, 40, 6, 26);
      ctx.fillStyle = "#2a2030";
      ctx.beginPath(); ctx.moveTo(12, 42); ctx.lineTo(32, 42); ctx.lineTo(28, 36); ctx.lineTo(16, 36); ctx.closePath(); ctx.fill();
      const crystal = (cx, base, w, h, col) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, base - h); ctx.lineTo(cx + w / 2, base - h * 0.45); ctx.lineTo(cx + w * 0.3, base);
        ctx.lineTo(cx - w * 0.3, base); ctx.lineTo(cx - w / 2, base - h * 0.45); ctx.closePath(); ctx.fill();
      };
      crystal(14, 38, 8, 18, "#b0305a");
      crystal(30, 38, 8, 20, "#8a2bd0");
      crystal(22, 38, 12, 32, "#e0407a");
      ctx.fillStyle = "rgba(255,210,230,0.85)";
      ctx.beginPath(); ctx.moveTo(22, 9); ctx.lineTo(24.5, 20); ctx.lineTo(22, 26); ctx.lineTo(20.5, 19); ctx.closePath(); ctx.fill();
    });
  }


  createWorldPlatformTextures() {
    const mk = (key, w, h, draw) => {
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.createCanvas(key, w, h);
      const ctx = tex.getContext();
      draw(ctx, w, h);
      tex.refresh();
    };

    // ACT I: Red-Sun Wasteland — jagged volcanic basalt rock outcrops & rune-lit rock movers
    const drawAct1Ledge = (ctx, w, h, isMover) => {
      ctx.fillStyle = "#1c0f12";
      ctx.beginPath();
      ctx.moveTo(4, 6);
      ctx.lineTo(w - 4, 6);
      ctx.lineTo(w - 2, 18);
      ctx.lineTo(w - 14, 34);
      ctx.lineTo(w * 0.72, h - 4);
      ctx.lineTo(w * 0.54, h - 10);
      ctx.lineTo(w * 0.34, h - 3);
      ctx.lineTo(18, 35);
      ctx.lineTo(2, 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#321a1e";
      ctx.beginPath();
      ctx.moveTo(8, 10); ctx.lineTo(w - 8, 10); ctx.lineTo(w - 16, 26); ctx.lineTo(16, 26);
      ctx.closePath(); ctx.fill();

      const topGrad = ctx.createLinearGradient(0, 0, 0, 14);
      topGrad.addColorStop(0, "#8f3f3a");
      topGrad.addColorStop(0.5, "#5c2426");
      topGrad.addColorStop(1, "#2f1518");
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.moveTo(2, 5); ctx.lineTo(22, 1); ctx.lineTo(w * 0.42, 3);
      ctx.lineTo(w * 0.68, 1); ctx.lineTo(w - 18, 3); ctx.lineTo(w - 2, 6);
      ctx.lineTo(w - 4, 14); ctx.lineTo(4, 14);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = "rgba(255, 165, 130, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(6, 4); ctx.lineTo(w * 0.42, 3); ctx.lineTo(w - 6, 4.5);
      ctx.stroke();

      ctx.strokeStyle = "#0e0608";
      ctx.lineWidth = 2;
      for (const rx of [0.22, 0.48, 0.74]) {
        ctx.beginPath();
        ctx.moveTo(w * rx, 9);
        ctx.lineTo(w * rx - 6, 22);
        ctx.lineTo(w * rx + 4, 34);
        ctx.stroke();
      }

      if (isMover) {
        const glow = ctx.createRadialGradient(w / 2, h - 10, 4, w / 2, h - 10, w * 0.42);
        glow.addColorStop(0, "rgba(255, 108, 44, 0.85)");
        glow.addColorStop(0.55, "rgba(220, 38, 48, 0.35)");
        glow.addColorStop(1, "rgba(220, 38, 48, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(10, 22, w - 20, h - 22);
        ctx.strokeStyle = "#ff8547";
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          const rx = w * (0.2 + i * 0.2);
          ctx.beginPath();
          ctx.moveTo(rx, 18); ctx.lineTo(rx - 5, 25); ctx.lineTo(rx, 31); ctx.lineTo(rx + 5, 25); ctx.closePath();
          ctx.stroke();
        }
      }
    };

    // ACT II: Blood Caves — cave rock shelves with glowing crystal & fungus + stalactite undersides
    const drawAct2Ledge = (ctx, w, h, isMover) => {
      ctx.fillStyle = "#140b16";
      ctx.beginPath();
      ctx.moveTo(4, 6); ctx.lineTo(w - 4, 6); ctx.lineTo(w - 6, 24);
      const teeth = isMover ? 5 : 7;
      for (let i = teeth; i >= 0; i--) {
        const tx = 10 + ((w - 20) * i) / teeth;
        const tip = (i % 2 === 1) ? h - 2 : 28;
        ctx.lineTo(tx, tip);
      }
      ctx.lineTo(6, 24);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#28162c";
      ctx.fillRect(8, 9, w - 16, 15);

      const topGrad = ctx.createLinearGradient(0, 0, 0, 13);
      topGrad.addColorStop(0, "#4c385c");
      topGrad.addColorStop(0.55, "#2b1c36");
      topGrad.addColorStop(1, "#180d20");
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.roundRect(2, 2, w - 4, 12, 4);
      ctx.fill();

      const crystal = (cx, cy, cw, ch, col, hi) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch); ctx.lineTo(cx + cw / 2, cy - ch * 0.35);
        ctx.lineTo(cx + cw * 0.35, cy); ctx.lineTo(cx - cw * 0.35, cy);
        ctx.lineTo(cx - cw / 2, cy - ch * 0.35); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = hi;
        ctx.beginPath();
        ctx.moveTo(cx, cy - ch + 2); ctx.lineTo(cx + cw * 0.2, cy - ch * 0.35); ctx.lineTo(cx, cy - 2); ctx.closePath();
        ctx.fill();
      };
      crystal(24, 14, 10, 13, "#27b8b0", "#9cf8f0");
      crystal(33, 14, 7, 9, "#c42b64", "#ff94be");
      crystal(w - 28, 14, 11, 14, "#27b8b0", "#9cf8f0");

      ctx.strokeStyle = "rgba(110, 235, 225, 0.5)";
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(8, 3.5); ctx.lineTo(w - 8, 3.5); ctx.stroke();

      if (isMover) {
        const glow = ctx.createRadialGradient(w / 2, h - 10, 4, w / 2, h - 10, w * 0.46);
        glow.addColorStop(0, "rgba(76, 240, 225, 0.85)");
        glow.addColorStop(0.55, "rgba(180, 48, 120, 0.35)");
        glow.addColorStop(1, "rgba(76, 240, 225, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(8, 18, w - 16, h - 18);
        for (const frac of [0.22, 0.5, 0.78]) {
          ctx.fillStyle = "#48e5d8";
          ctx.beginPath();
          ctx.moveTo(w * frac - 9, 24);
          ctx.lineTo(w * frac + 9, 24);
          ctx.lineTo(w * frac, h - 2);
          ctx.closePath();
          ctx.fill();
        }
      }
    };

    // ACT III: Gothic Alien City — carved stone balconies, iron brackets & elevator cage movers
    const drawAct3Ledge = (ctx, w, h, isMover) => {
      ctx.fillStyle = "#161822";
      ctx.fillRect(4, 5, w - 8, 25);
      ctx.fillStyle = "#2b3040";
      ctx.fillRect(2, 2, w - 4, 11);

      ctx.fillStyle = "#6c768f";
      ctx.fillRect(2, 2, w - 4, 3);

      const arches = Math.max(3, Math.floor((w - 24) / 34));
      const step = (w - 24) / arches;
      ctx.strokeStyle = "#4e566e";
      ctx.lineWidth = 1.8;
      for (let i = 0; i < arches; i++) {
        const ax = 12 + i * step;
        const aw = step - 6;
        ctx.fillStyle = "#0e1017";
        ctx.beginPath();
        ctx.moveTo(ax, 28);
        ctx.lineTo(ax, 18);
        ctx.quadraticCurveTo(ax + aw / 2, 11, ax + aw, 18);
        ctx.lineTo(ax + aw, 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.fillStyle = "#202430";
      ctx.beginPath();
      ctx.moveTo(8, 30); ctx.lineTo(36, 30); ctx.lineTo(22, h - 3); ctx.lineTo(10, h - 3); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w - 8, 30); ctx.lineTo(w - 36, 30); ctx.lineTo(w - 22, h - 3); ctx.lineTo(w - 10, h - 3); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#8a94ad";
      for (const rx of [14, 26, w - 26, w - 14]) {
        ctx.beginPath(); ctx.arc(rx, 35, 2, 0, Math.PI * 2); ctx.fill();
      }

      if (isMover) {
        ctx.strokeStyle = "#8a95ad";
        ctx.lineWidth = 3;
        ctx.strokeRect(4, 4, w - 8, 28);
        ctx.fillStyle = "#ff4d5e";
        ctx.beginPath(); ctx.arc(w / 2, 36, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffd6a0";
        ctx.beginPath(); ctx.arc(w / 2, 36, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    };

    // ACT IV: Palace of the Dark Crown — obsidian & marble ledges with gold trim & chained royal dais
    const drawAct4Ledge = (ctx, w, h, isMover) => {
      const bodyGrad = ctx.createLinearGradient(0, 4, 0, 34);
      bodyGrad.addColorStop(0, "#2c111c");
      bodyGrad.addColorStop(0.5, "#190810");
      bodyGrad.addColorStop(1, "#0d0408");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(2, 4); ctx.lineTo(w - 2, 4); ctx.lineTo(w - 8, 32);
      ctx.lineTo(w - 22, h - 4); ctx.lineTo(22, h - 4); ctx.lineTo(8, 32);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(180, 30, 60, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(26, 10); ctx.lineTo(52, 24); ctx.lineTo(74, 18);
      ctx.moveTo(w - 30, 12); ctx.lineTo(w - 64, 26);
      ctx.stroke();

      ctx.fillStyle = "#7a1228";
      ctx.fillRect(4, 2, w - 8, 6);

      ctx.fillStyle = "#e6b84c";
      ctx.fillRect(2, 2, w - 4, 2.5);
      ctx.fillRect(6, 9, w - 12, 2);
      ctx.fillRect(14, 30, w - 28, 2.2);

      ctx.fillStyle = "#ffd978";
      for (let x = 22; x < w - 18; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 14); ctx.lineTo(x + 5, 20); ctx.lineTo(x, 26); ctx.lineTo(x - 5, 20);
        ctx.closePath();
        ctx.fill();
      }

      if (isMover) {
        ctx.strokeStyle = "#f2c65c";
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(16, 20, 6, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(w - 16, 20, 6, 0, Math.PI * 2); ctx.stroke();
        const glow = ctx.createRadialGradient(w / 2, h - 6, 3, w / 2, h - 6, w * 0.4);
        glow.addColorStop(0, "rgba(255, 195, 75, 0.7)");
        glow.addColorStop(0.6, "rgba(220, 32, 72, 0.3)");
        glow.addColorStop(1, "rgba(220, 32, 72, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(10, 26, w - 20, h - 26);
      }
    };

    const drawers = { 1: drawAct1Ledge, 2: drawAct2Ledge, 3: drawAct3Ledge, 4: drawAct4Ledge };
    for (let act = 1; act <= 4; act++) {
      const fn = drawers[act];
      mk(`ledge_act${act}`, 220, 48, (ctx, w, h) => fn(ctx, w, h, false));
      mk(`ledge_step_act${act}`, 180, 48, (ctx, w, h) => fn(ctx, w, h, false));
      mk(`mover_act${act}`, 220, 50, (ctx, w, h) => fn(ctx, w, h, true));
    }
  }

  createAlienPlantTextures() {
    const mk = (key, w, h, draw) => {
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.createCanvas(key, w, h);
      const ctx = tex.getContext();
      draw(ctx, w, h);
      tex.refresh();
    };

    const frond = (ctx, x0, y0, cx, cy, x1, y1, wBase, col, hi) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x0 - wBase / 2, y0);
      ctx.quadraticCurveTo(cx - wBase * 0.35, cy, x1, y1);
      ctx.quadraticCurveTo(cx + wBase * 0.35, cy, x0 + wBase / 2, y0);
      ctx.closePath();
      ctx.fill();
      if (hi) {
        ctx.strokeStyle = hi;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x0, y0 - 2);
        ctx.quadraticCurveTo(cx, cy, x1, y1);
        ctx.stroke();
      }
    };

    // ACT I: Red-Sun Wasteland — thorny bulbs, spiky succulents, dead curled tendrils
    mk("plant_act1_0", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 16, 44, 10, 22, 8, "#3a1b1e", "#7a3034");
      frond(ctx, 32, 62, 48, 44, 54, 24, 8, "#3a1b1e", "#7a3034");
      ctx.fillStyle = "#5c1a24";
      ctx.beginPath(); ctx.ellipse(32, 44, 14, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#a82436";
      ctx.beginPath(); ctx.ellipse(30, 41, 8, 12, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff6852";
      ctx.beginPath(); ctx.arc(32, 32, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#1c0a0d";
      for (const [tx, ty, dx, dy] of [[20,38,-8,-5],[44,38,8,-5],[24,28,-6,-7],[40,28,6,-7]]) {
        ctx.beginPath(); ctx.moveTo(tx, ty - 2); ctx.lineTo(tx + dx, ty + dy); ctx.lineTo(tx, ty + 3); ctx.closePath(); ctx.fill();
      }
    });
    mk("plant_act1_1", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 14, 46, 6, 32, 11, "#2a2b20", "#6c5238");
      frond(ctx, 32, 62, 50, 46, 58, 30, 11, "#2a2b20", "#6c5238");
      frond(ctx, 32, 62, 20, 34, 15, 16, 12, "#3b3828", "#9e4d3a");
      frond(ctx, 32, 62, 44, 34, 49, 14, 12, "#3b3828", "#9e4d3a");
      frond(ctx, 32, 62, 32, 28, 32, 8, 13, "#4c422c", "#d65a40");
    });
    mk("plant_act1_2", 64, 64, (ctx) => {
      ctx.strokeStyle = "#3a1e20";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (const [cx, cy, ex, ey] of [[18,36,12,16],[44,34,50,14],[28,28,36,10]]) {
        ctx.beginPath(); ctx.moveTo(32, 62); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
        ctx.strokeStyle = "#8a3638"; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(32, 60); ctx.quadraticCurveTo(cx, cy, ex, ey); ctx.stroke();
        ctx.strokeStyle = "#3a1e20"; ctx.lineWidth = 4;
      }
      ctx.fillStyle = "#c94238";
      for (const [ax, ay, ar] of [[12,16,2.8],[50,14,2.5],[36,10,3]]) { ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill(); }
    });

    // ACT II: Blood Caves — glowing fungus, cave tentacle ferns, crystal sprouts
    mk("plant_act2_0", 64, 64, (ctx) => {
      const cap = (x, y, rw, rh, col, glow) => {
        ctx.fillStyle = "#7a8896";
        ctx.fillRect(x - 2.5, y, 5, 62 - y);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.ellipse(x, y, rw, rh, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = glow;
        ctx.beginPath(); ctx.arc(x - rw * 0.3, y - rh * 0.35, 2.2, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(x + rw * 0.25, y - rh * 0.25, 1.8, 0, Math.PI * 2); ctx.fill();
      };
      cap(18, 40, 11, 9, "#24a8a4", "#b4fff8");
      cap(46, 42, 10, 8, "#a82868", "#ffb4d8");
      cap(32, 26, 15, 12, "#32d4c8", "#d8fffc");
    });
    mk("plant_act2_1", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 12, 42, 8, 18, 9, "#1c3c44", "#54e8d8");
      frond(ctx, 32, 62, 52, 40, 56, 16, 9, "#1c3c44", "#54e8d8");
      frond(ctx, 32, 62, 24, 30, 20, 8, 10, "#26525c", "#8cf8f0");
      frond(ctx, 32, 62, 40, 32, 44, 10, 10, "#26525c", "#8cf8f0");
      ctx.fillStyle = "#ff5a96";
      for (const [ax, ay, ar] of [[8,18,3],[56,16,3],[20,8,2.8]]) { ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill(); }
    });
    mk("plant_act2_2", 64, 64, (ctx) => {
      ctx.fillStyle = "#182c32";
      ctx.beginPath(); ctx.ellipse(32, 59, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
      const shard = (x, h, w, col, hi) => {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(x, 60 - h); ctx.lineTo(x + w, 60 - h * 0.4); ctx.lineTo(x + w * 0.7, 60); ctx.lineTo(x - w * 0.7, 60); ctx.lineTo(x - w, 60 - h * 0.4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = hi;
        ctx.beginPath(); ctx.moveTo(x, 60 - h + 3); ctx.lineTo(x + w * 0.35, 60 - h * 0.4); ctx.lineTo(x, 58); ctx.closePath(); ctx.fill();
      };
      shard(20, 30, 7, "#2898a8", "#9ef8ff");
      shard(44, 28, 7, "#9c2860", "#ffa8d0");
      shard(32, 48, 9, "#32c8c8", "#d8ffff");
    });

    // ACT III: Gothic Alien City — gothic vines, pod plants, barbed iron-ivy
    mk("plant_act3_0", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 14, 42, 10, 16, 8, "#22182c", "#74548a");
      frond(ctx, 32, 62, 50, 42, 54, 18, 8, "#22182c", "#74548a");
      frond(ctx, 32, 62, 28, 30, 34, 8, 9, "#30203e", "#9e68b4");
      ctx.fillStyle = "#c82848";
      for (const [x, y] of [[15,32],[48,34],[30,22],[22,44]]) {
        ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill();
      }
    });
    mk("plant_act3_1", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 22, 42, 18, 20, 6, "#1e1a28", "#5c5070");
      frond(ctx, 32, 62, 42, 42, 46, 22, 6, "#1e1a28", "#5c5070");
      const pod = (x, y, r) => {
        ctx.fillStyle = "#3a1632";
        ctx.beginPath(); ctx.ellipse(x, y, r * 0.72, r, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ff4468";
        ctx.fillRect(x - 1.5, y - r * 0.45, 3, r * 0.9);
      };
      pod(18, 26, 9);
      pod(46, 28, 8);
      pod(32, 20, 11);
    });
    mk("plant_act3_2", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 12, 48, 6, 28, 10, "#1c222e", "#5a6882");
      frond(ctx, 32, 62, 52, 48, 58, 26, 10, "#1c222e", "#5a6882");
      frond(ctx, 32, 62, 24, 34, 18, 12, 10, "#283042", "#8896b4");
      frond(ctx, 32, 62, 40, 34, 46, 14, 10, "#283042", "#8896b4");
    });

    // ACT IV: Palace of the Dark Crown — dark ornamental blooms, thorned crimson plants, gilded ferns
    mk("plant_act4_0", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 18, 46, 12, 30, 8, "#260c16", "#8c243c");
      frond(ctx, 32, 62, 46, 46, 52, 30, 8, "#260c16", "#8c243c");
      ctx.strokeStyle = "#3a1020"; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(32, 62); ctx.lineTo(32, 26); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        ctx.fillStyle = i % 2 === 0 ? "#a81434" : "#6e0a20";
        ctx.beginPath();
        ctx.ellipse(32 + Math.cos(a) * 9, 24 + Math.sin(a) * 8, 8, 4.5, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#ffd166";
      ctx.beginPath(); ctx.arc(32, 24, 4.2, 0, Math.PI * 2); ctx.fill();
    });
    mk("plant_act4_1", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 14, 42, 8, 20, 8, "#240914", "#b81c3e");
      frond(ctx, 32, 62, 50, 42, 56, 20, 8, "#240914", "#b81c3e");
      frond(ctx, 32, 62, 26, 30, 24, 10, 9, "#3c0e20", "#e62e50");
      frond(ctx, 32, 62, 38, 30, 40, 12, 9, "#3c0e20", "#e62e50");
      ctx.fillStyle = "#ff385c";
      for (const [ax, ay, ar] of [[24,12,4],[40,14,3.6],[10,22,3.2]]) { ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill(); }
    });
    mk("plant_act4_2", 64, 64, (ctx) => {
      frond(ctx, 32, 62, 14, 44, 6, 24, 10, "#1c0a14", "#e0b44c");
      frond(ctx, 32, 62, 50, 44, 58, 24, 10, "#1c0a14", "#e0b44c");
      frond(ctx, 32, 62, 24, 32, 18, 10, 10, "#2c0e1c", "#f5ce6c");
      frond(ctx, 32, 62, 40, 32, 46, 10, 10, "#2c0e1c", "#f5ce6c");
      frond(ctx, 32, 62, 32, 28, 32, 6, 11, "#3d1224", "#ff4a68");
    });
  }

}
