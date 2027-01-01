import { buildLevelData } from "../levels.js";
import { findSafeRespawn, respawnSurfaceAt, isSafeRespawn as isSafeRespawnPosition } from "../respawn.js";
import { recordLevelClear, loadRunState, saveRunState, resetRunState } from "../storage.js";
import { WEAPON_IDS, MAX_WEAPON_TIER, getWeapon, getWeaponDamage, getBoltDamage, formatWeaponLabel } from "../weapons.js";
import { sfx } from "../audio.js";
import { rigForEnemy, attachPuppet, updateAllPuppets } from "../puppet.js";

const ENEMY_CONFIGS = {
  grunt_1: { hp: 46, speed: 120, dmg: 14, score: 120, scale: 0.68, ranged: false, flyer: false, bodyW: 48, bodyH: 116, animated: true },
  grunt_2: { hp: 56, speed: 138, dmg: 16, score: 150, scale: 0.68, ranged: true, flyer: false, bodyW: 48, bodyH: 116, animated: true },
  grunt_3: { hp: 70, speed: 152, dmg: 18, score: 190, scale: 0.7, ranged: false, flyer: false, bodyW: 50, bodyH: 118, animated: true },
  grunt_4: { hp: 84, speed: 145, dmg: 20, score: 230, scale: 0.72, ranged: true, flyer: false, bodyW: 52, bodyH: 120, animated: true },
  creature_1: { hp: 42, speed: 158, dmg: 14, score: 130, scale: 0.78, ranged: false, flyer: false, bodyW: 72, bodyH: 52, animated: false },
  creature_2: { hp: 48, speed: 135, dmg: 15, score: 160, scale: 0.8, ranged: true, flyer: true, bodyW: 64, bodyH: 76, animated: false },
  creature_3: { hp: 60, speed: 148, dmg: 17, score: 175, scale: 0.76, ranged: false, flyer: false, bodyW: 74, bodyH: 56, animated: false },
};

export class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  init(data) {
    const run = loadRunState();
    this.levelId = data?.levelId || 1;
    this.score = data?.score || 0;
    this.lives = Math.max(1, Math.min(9, data?.lives ?? run.lives ?? 3));
    this.weaponId = data?.weaponId || run.weaponId || "blade";
    this.weaponTier = Math.max(1, Math.min(MAX_WEAPON_TIER, data?.weaponTier ?? run.weaponTier ?? 1));
    saveRunState({ lives: this.lives, weaponId: this.weaponId, weaponTier: this.weaponTier });
  }

  create() {
    this.levelData = buildLevelData(this.levelId);
    this.isPaused = false;
    this.isGameOver = false;
    this.isLevelComplete = false;
    this.bossTriggered = false;
    this.bossDefeated = !this.levelData.boss;
    this.bossEntity = null;
    this.bossShadow = null;
    this.bossSummons = [];
    this.elapsed = 0;
    this.hitStopTimer = 0;
    this.grabState = null;
    this.combatQueue = [];
    this.enemyAttackGlobalCd = 0;
    this.respawnSerial = 0;
    this.respawnSafetyTimer = 0;
    this.respawnGraceTimer = 0;
    this.respawnProtectionTimer = 0;
    this.respawnPoint = null;
    this.respawnCorrections = 0;
    this.activeSwingVisual = null;
    this.bloodDecals = [];
    this.plantSprites = [];
    this.sporeTimer = 0.9;

    // Shared input state written by UIScene touch controls
    this.touchInput = {
      left: false,
      right: false,
      jumpHeld: false,
      jumpPressed: false,
      attackPressed: false,
      specialPressed: false,
    };

    const worldW = this.levelData.length;
    const worldH = 720;
    this.physics.world.setBounds(0, -240, worldW, worldH + 460);

    this.createBackgrounds();
    this.createWorldGeometry();
    this.createLevelDecor();
    this.createTorches();
    this.createPlants();
    this.createPlayer();
    this.createEnemies();
    this.createProjectilesAndHazards();
    this.createPortal();
    this.setupCollisions();
    this.setupKeyboard();

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.setDeadzone(110, 65);

    this.applyCameraLayout(this.scale.width, this.scale.height);
    this.scale.on("resize", this.onResize, this);

    // Launch HUD / Touch UI overlay
    this.scene.launch("UIScene", { gameScene: this });
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.onResize, this);
      if (this.scene.isActive("UIScene")) {
        this.scene.stop("UIScene");
      }
    });

    // Pose puppets after the physics step so limbs and feet match the final world position.
    this.pendingPuppetDt = null;
    const syncPuppets = () => {
      this.correctRespawnPlacement();
      if (this.pendingPuppetDt === null) return;
      const dt = this.pendingPuppetDt;
      this.pendingPuppetDt = null;
      updateAllPuppets(this, dt);
    };
    this.events.on("postupdate", syncPuppets);
    this.events.once("shutdown", () => this.events.off("postupdate", syncPuppets));

    this.emitHud();
    this.showBanner(`LEVEL ${this.levelId}: ${this.levelData.title.toUpperCase()}`, this.levelData.actInfo.name);
  }

  onResize(gameSize) {
    this.applyCameraLayout(gameSize.width, gameSize.height);
  }


  applyFacingLead() {
    const cam = this.cameras.main;
    const isPortrait = this.scale.height > this.scale.width;
    const facing = this.playerStats?.facing || 1;
    // Negative follow offset shifts the view toward the facing direction.
    const lead = facing * (isPortrait ? 46 : 90);
    const yOff = isPortrait ? -70 : 0;
    if (cam.followOffset.x !== -lead || cam.followOffset.y !== yOff) {
      cam.setFollowOffset(-lead, yOff);
    }
  }

  applyCameraLayout(w, h) {
    const cam = this.cameras.main;
    const isPortrait = h > w;
    const worldW = this.levelData.length;

    // Closer camera so characters read clearly. Landscape zoom is based on viewport
    // height (~520 world px tall), which puts Zaryn at about 24% of screen height.
    // Portrait keeps a playable horizontal view (~500 world px wide) and never zooms
    // out farther than the previous portrait framing.
    let zoom;
    if (isPortrait) {
      const previous = Math.max(0.62, Math.min(h / 720, w / 520));
      zoom = Math.max(previous, Math.min(h / 520, w / 500));
    } else {
      zoom = h / 520;
    }
    zoom = Phaser.Math.Clamp(zoom, 0.55, 1.6);

    cam.setZoom(zoom);
    if (isPortrait) {
      cam.setBounds(0, -220, worldW, 1140);
    } else {
      cam.setBounds(0, 0, worldW, 720);
    }
    this.applyFacingLead();

    // Resize scrollFactor(0) backgrounds to cover the zoomed camera viewport edge-to-edge
    const viewW = Math.ceil(w / zoom) + 80;
    const viewH = Math.ceil(h / zoom) + 80;
    const cx = w / 2;
    const cy = h / 2;

    if (this.skyBg) {
      const s = Math.max(viewW / 1440, viewH / 810);
      this.skyBg.setPosition(cx, cy).setScale(s);
    }
    if (this.caveBase) {
      this.caveBase.setPosition(cx, cy).setSize(viewW, viewH);
    }
    if (this.caveOverlay) {
      this.caveOverlay.setPosition(cx, cy).setSize(viewW, viewH);
    }
    for (const layer of this.parallaxLayers) {
      const ls = Math.max(viewW / 1440, viewH / 810);
      layer.sprite.setPosition(cx, cy + layer.yOff).setSize(viewW, viewH).setTileScale(ls);
    }
  }

  createBackgrounds() {
    const { width, height } = this.scale;
    const mode = this.levelData.actInfo.bgMode;
    const look = this.levelData.look || {};
    this.parallaxLayers = [];
    this.skyBg = null;
    this.caveBase = null;
    this.caveOverlay = null;

    const addLayer = (L, depth) => {
      const spr = this.add.tileSprite(width / 2, height / 2, width, height, L.key)
        .setScrollFactor(0).setDepth(depth);
      if (L.tint) spr.setTint(L.tint);
      if (L.alpha !== undefined) spr.setAlpha(L.alpha);
      if (L.flip) spr.setTilePosition(317, 0);
      spr.setData("bgKey", L.key);
      this.parallaxLayers.push({ sprite: spr, factor: L.factor ?? 0.2, yOff: L.yOff ?? 0 });
    };

    if (mode === "cave") {
      this.caveBase = this.add.rectangle(width / 2, height / 2, width, height, look.caveBase ?? 0x160810)
        .setScrollFactor(0).setDepth(-30);
      const layers = look.layers && look.layers.length ? look.layers : [{ key: "bg_cave", factor: 0.22, yOff: 0 }];
      layers.forEach((L, i) => addLayer(L, -20 + i * 4));
    } else {
      // Single red sun sky: fixed (never tiled so there is always ONE red sun!)
      this.skyBg = this.add.image(width / 2, height / 2, "bg_sky_redsun")
        .setScrollFactor(0)
        .setDepth(-30);
      this.skyBg.setData("bgKey", "bg_sky_redsun");
      const skyTint = look.skyTint ?? (mode === "palace" ? 0xff99a8 : 0xffffff);
      if (skyTint !== 0xffffff) this.skyBg.setTint(skyTint);

      let layers = look.layers;
      if (!layers || !layers.length) {
        if (mode === "wasteland") layers = [{ key: "bg_far_spires", factor: 0.14, yOff: 16 }, { key: "bg_mid_ruins", factor: 0.3, yOff: 28 }];
        else if (mode === "city") layers = [{ key: "bg_alien_homes", factor: 0.2, yOff: 10, alpha: 0.95 }, { key: "bg_mid_ruins", factor: 0.36, yOff: 34, alpha: 0.75 }];
        else layers = [{ key: "bg_alien_homes", factor: 0.18, yOff: 8, tint: 0xd46a7a }, { key: "bg_far_spires", factor: 0.34, yOff: 26, tint: 0x9e3545 }];
      }
      layers.forEach((L, i) => addLayer(L, -20 + i * 5));
    }

    // Ambient floating red embers
    this.add.particles(0, 0, "fx_particle", {
      x: { min: -200, max: 1600 },
      y: 740,
      lifespan: 3800,
      speedY: { min: -70, max: -25 },
      speedX: { min: -25, max: 15 },
      scale: { start: 0.38, end: 0 },
      alpha: { start: 0.55, end: 0 },
      tint: [0xff3048, 0xff7040, 0x991122],
      frequency: 150,
      blendMode: "ADD",
    }).setScrollFactor(0).setDepth(-10);

    if (this.levelData.darkCave) {
      this.caveOverlay = this.add.rectangle(width / 2, height / 2, width, height, 0x050103, 0.26)
        .setScrollFactor(0)
        .setDepth(18);
      this.caveOverlay.setAlpha(0.1);
    }
    this.brightenBackgrounds();
  }

  brightenBackgrounds() {
    // Bake a brighter copy of each backdrop once at load. Cheaper than a
    // per-frame postFX pass, and works on Canvas fallback too.
    const cave = this.levelData.act === 2;
    const lift = (obj, amount, gamma) => {
      if (!obj) return;
      const rawKey = obj.getData("bgKey") || obj.texture.key;
      const key = rawKey.endsWith("__lit") ? rawKey.slice(0, -5) : rawKey;
      const brightKey = `${key}__lit`;
      if (!this.textures.exists(brightKey)) {
        const src = this.textures.get(key).getSourceImage();
        if (!src || !src.width || !src.height) return;
        const c = this.textures.createCanvas(brightKey, src.width, src.height);
        const ctx = c.getContext();
        ctx.drawImage(src, 0, 0);
        const img = ctx.getImageData(0, 0, src.width, src.height);
        const d = img.data;
        const lut = new Uint8ClampedArray(256);
        for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, gamma) * amount + (1 - amount) * 0);
        for (let i = 0; i < d.length; i += 4) {
          d[i] = lut[d[i]];
          d[i + 1] = lut[d[i + 1]];
          d[i + 2] = lut[d[i + 2]];
        }
        ctx.putImageData(img, 0, 0);
        c.refresh();
      }
      const frame = obj.frame?.name;
      obj.setTexture(brightKey);
    };
    lift(this.skyBg, 1.12, 0.82);
    for (const layer of this.parallaxLayers) lift(layer.sprite, cave ? 1.25 : 1.15, cave ? 0.68 : 0.74);
  }

  brightenTerrain(act) {
    for (const prefix of ["terrain_act", "terrain_cap_act", "ledge_step_act", "ledge_act"]) {
      const key = prefix + act;
      const brightKey = key + "__lit";
      if (this.textures.exists(brightKey)) continue;
      const src = this.textures.get(key).getSourceImage();
      const c = this.textures.createCanvas(brightKey, src.width, src.height);
      const ctx = c.getContext();
      ctx.drawImage(src, 0, 0);
      const img = ctx.getImageData(0, 0, src.width, src.height);
      const d = img.data;
      const lut = new Uint8ClampedArray(256);
      for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(v / 255, 0.76) * 1.12);
      for (let i = 0; i < d.length; i += 4) {
        if (!d[i + 3]) continue;
        d[i] = lut[d[i]];
        d[i + 1] = lut[d[i + 1]];
        d[i + 2] = lut[d[i + 2]];
      }
      ctx.putImageData(img, 0, 0);
      c.refresh();
    }
  }

  createLevelDecor() {
    const d = this.levelData;
    const look = d.look || {};
    // Terrain tint per level.
    if (look.terrainTint && look.terrainTint !== 0xffffff) {
      for (const obj of this.terrainSprites || []) obj.setTint(look.terrainTint);
    }

    // Chasm pools.
    const poolColors = {
      lava: { deep: 0x5a0c04, top: 0xff6a22, glow: 0xffa040 },
      blood: { deep: 0x3a020c, top: 0xc4142e, glow: 0xff4060 },
      crystal: { deep: 0x06243a, top: 0x2cc8e0, glow: 0x9cf4ff },
    };
    for (const pool of d.pools || []) {
      const c = poolColors[pool.kind] || poolColors.lava;
      const surface = 690;
      this.add.rectangle(pool.x + pool.w / 2, (surface + 760) / 2, pool.w + 4, 760 - surface, c.deep, 0.95).setDepth(1.2);
      this.add.rectangle(pool.x + pool.w / 2, surface + 5, pool.w + 4, 10, c.top, 0.95).setDepth(1.3);
      this.add.rectangle(pool.x + pool.w / 2, surface - 6, pool.w + 4, 14, c.glow, 0.22).setDepth(1.3).setBlendMode(Phaser.BlendModes.ADD);
    }

    const g = this.add.graphics().setDepth(1);
    const ink = 0x0c0508;
    for (const p of d.decor || []) {
      const s = p.scale || 1;
      const x = p.x;
      const y = p.y;
      const f = p.flip ? -1 : 1;
      switch (p.kind) {
        case "bones": {
          g.fillStyle(0xd8c8b0, 0.55);
          for (let i = 0; i < 4; i++) {
            const rx = x + f * i * 26 * s;
            g.fillRoundedRect(rx - 4 * s, y - (70 - i * 8) * s, 8 * s, (70 - i * 8) * s, 4 * s);
          }
          g.fillStyle(0xe8dcc8, 0.6);
          g.fillCircle(x - f * 30 * s, y - 22 * s, 20 * s);
          g.fillStyle(ink, 0.6);
          g.fillCircle(x - f * 36 * s, y - 26 * s, 6 * s);
          g.fillCircle(x - f * 24 * s, y - 26 * s, 6 * s);
          break;
        }
        case "wardstones": {
          g.fillStyle(0x2a2226, 0.85);
          g.fillRect(x - 22 * s, y - 120 * s, 44 * s, 120 * s);
          g.fillStyle(0x3a3036, 0.85);
          g.fillTriangle(x - 22 * s, y - 120 * s, x + 22 * s, y - 120 * s, x + f * 6 * s, y - 150 * s);
          g.lineStyle(3, 0xff9a50, 0.55);
          g.lineBetween(x, y - 100 * s, x, y - 40 * s);
          g.lineBetween(x - 10 * s, y - 80 * s, x + 10 * s, y - 64 * s);
          g.fillStyle(0x2a2226, 0.8);
          g.fillRect(x + f * 40 * s, y - 26 * s, 50 * s, 26 * s);
          break;
        }
        case "spikes_rock": {
          g.fillStyle(0x140a0c, 0.85);
          g.fillTriangle(x - 40 * s, y, x - 10 * s, y - 150 * s, x + 16 * s, y);
          g.fillTriangle(x + 4 * s, y, x + 30 * s, y - 100 * s, x + 56 * s, y);
          break;
        }
        case "monoliths": {
          g.fillStyle(0x120a18, 0.88);
          g.fillRect(x - 30 * s, y - 230 * s, 60 * s, 230 * s);
          g.fillStyle(0x1e1226, 0.88);
          g.fillTriangle(x - 30 * s, y - 230 * s, x + 30 * s, y - 230 * s, x + f * 34 * s, y - 190 * s);
          g.fillStyle(0x120a18, 0.8);
          g.save?.();
          g.fillRect(x + f * 50 * s, y - 40 * s, 90 * s, 22 * s);
          g.lineStyle(3, 0xb080ff, 0.45);
          g.lineBetween(x - 8 * s, y - 200 * s, x + 6 * s, y - 120 * s);
          break;
        }
        case "ribcage": {
          g.lineStyle(7 * s, 0xd8c8b0, 0.5);
          for (let i = 0; i < 5; i++) {
            const rx = x + i * 34 * s;
            g.beginPath();
            g.arc(rx, y, (120 - i * 6) * s, Math.PI, Math.PI * 1.9, false);
            g.strokePath();
          }
          break;
        }
        case "stalactites": {
          g.fillStyle(0x1a0a10, 0.9);
          g.fillTriangle(x - 26 * s, 0, x + 26 * s, 0, x + f * 4 * s, 150 * s);
          g.fillStyle(0x2a1218, 0.8);
          g.fillTriangle(x + f * 30 * s, 0, x + f * 58 * s, 0, x + f * 44 * s, 80 * s);
          break;
        }
        case "crystals": {
          g.fillStyle(0x3aa8e0, 0.55);
          g.fillTriangle(x - 18 * s, y, x + 2 * s, y - 120 * s, x + 20 * s, y);
          g.fillStyle(0x80e0ff, 0.5);
          g.fillTriangle(x + f * 16 * s, y, x + f * 34 * s, y - 76 * s, x + f * 48 * s, y);
          g.fillStyle(0xc8f8ff, 0.35);
          g.fillTriangle(x - 4 * s, y, x + 2 * s, y - 110 * s, x + 8 * s, y);
          break;
        }
        case "pillars": {
          g.fillStyle(0x140a12, 0.85);
          g.fillRect(x - 26 * s, y - 300 * s, 52 * s, 300 * s);
          g.fillRect(x - 38 * s, y - 22 * s, 76 * s, 22 * s);
          g.fillRect(x - 38 * s, y - 300 * s, 76 * s, 20 * s);
          g.lineStyle(2, 0x000000, 0.4);
          for (let k = -1; k <= 1; k++) g.lineBetween(x + k * 12 * s, y - 280 * s, x + k * 12 * s, y - 24 * s);
          break;
        }
        case "fungi": {
          g.fillStyle(0x2a6a64, 0.7);
          g.fillRect(x - 6 * s, y - 60 * s, 12 * s, 60 * s);
          g.fillStyle(0x50d8c8, 0.6);
          g.fillEllipse(x, y - 62 * s, 70 * s, 34 * s);
          g.fillStyle(0x2a6a64, 0.7);
          g.fillRect(x + f * 40 * s - 4 * s, y - 34 * s, 8 * s, 34 * s);
          g.fillStyle(0x70e8d8, 0.55);
          g.fillEllipse(x + f * 40 * s, y - 36 * s, 42 * s, 22 * s);
          break;
        }
        case "veins": {
          g.lineStyle(6 * s, 0xc01838, 0.5);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + f * 20 * s, y - 80 * s);
          g.lineTo(x - f * 10 * s, y - 150 * s);
          g.lineTo(x + f * 30 * s, y - 240 * s);
          g.strokePath();
          g.lineStyle(3 * s, 0xff4060, 0.45);
          g.lineBetween(x + f * 20 * s, y - 80 * s, x + f * 70 * s, y - 120 * s);
          break;
        }
        case "gates": {
          g.fillStyle(0x100a0c, 0.88);
          g.fillRect(x - 90 * s, y - 250 * s, 34 * s, 250 * s);
          g.fillRect(x + 56 * s, y - 250 * s, 34 * s, 250 * s);
          g.fillRect(x - 104 * s, y - 280 * s, 208 * s, 34 * s);
          g.fillTriangle(x - 104 * s, y - 280 * s, x + 104 * s, y - 280 * s, x, y - 330 * s);
          break;
        }
        case "spires": {
          g.fillStyle(0x0a0c1c, 0.85);
          g.fillTriangle(x - 34 * s, y, x + 4 * s, y - 320 * s, x + 34 * s, y);
          g.fillStyle(0x141830, 0.8);
          g.fillTriangle(x + f * 30 * s, y, x + f * 52 * s, y - 200 * s, x + f * 74 * s, y);
          break;
        }
        case "tentacles": {
          g.lineStyle(14 * s, 0x2a0814, 0.85);
          g.beginPath();
          g.moveTo(x, y);
          for (let k = 1; k <= 8; k++) {
            const t = k / 8;
            g.lineTo(x + f * Math.sin(t * 5) * 40 * s, y - t * 260 * s);
          }
          g.strokePath();
          g.fillStyle(0xff4060, 0.4);
          for (let k = 2; k <= 7; k += 2) {
            const t = k / 8;
            g.fillCircle(x + f * Math.sin(t * 5) * 40 * s, y - t * 260 * s, 5 * s);
          }
          break;
        }
        case "arches": {
          g.fillStyle(0x1a0e08, 0.85);
          g.fillRect(x - 110 * s, y - 200 * s, 28 * s, 200 * s);
          g.fillRect(x + 82 * s, y - 200 * s, 28 * s, 200 * s);
          g.lineStyle(26 * s, 0x1a0e08, 0.85);
          g.beginPath();
          g.arc(x, y - 200 * s, 96 * s, Math.PI, Math.PI * 2, false);
          g.strokePath();
          break;
        }
        case "banners": {
          g.fillStyle(0x1a1414, 0.9);
          g.fillRect(x - 4 * s, y - 260 * s, 8 * s, 260 * s);
          g.fillStyle(0x8a1020, 0.8);
          g.fillRect(x + 4 * s, y - 250 * s, 60 * s, 120 * s);
          g.fillStyle(0x8a1020, 0.8);
          g.fillTriangle(x + 4 * s, y - 130 * s, x + 64 * s, y - 130 * s, x + 34 * s, y - 104 * s);
          break;
        }
        case "blades": {
          g.fillStyle(0x1a1a22, 0.9);
          g.fillTriangle(x - 16 * s, y, x + 6 * s, y - 210 * s, x + 18 * s, y);
          g.fillStyle(0x9aa0b0, 0.35);
          g.fillTriangle(x + 2 * s, y - 10 * s, x + 6 * s, y - 200 * s, x + 10 * s, y - 10 * s);
          g.fillStyle(0x1a1a22, 0.85);
          g.fillRect(x - 26 * s, y - 60 * s, 54 * s, 10 * s);
          break;
        }
        case "eclipse_frames": {
          g.lineStyle(10 * s, 0x201830, 0.9);
          g.strokeRect(x - 70 * s, y - 230 * s, 140 * s, 230 * s);
          g.fillStyle(0x08040c, 0.9);
          g.fillCircle(x, y - 150 * s, 44 * s);
          g.lineStyle(4 * s, 0xd8c8ff, 0.55);
          g.strokeCircle(x + 8 * s, y - 154 * s, 46 * s);
          break;
        }
        case "mirrors": {
          g.fillStyle(0x3a2030, 0.9);
          g.fillEllipse(x, y - 120 * s, 80 * s, 190 * s);
          g.fillStyle(0xd8a8c8, 0.45);
          g.fillEllipse(x, y - 120 * s, 62 * s, 168 * s);
          g.fillStyle(0xffffff, 0.25);
          g.fillEllipse(x - 12 * s, y - 150 * s, 14 * s, 70 * s);
          break;
        }
        case "bloodfalls": {
          g.fillStyle(0x20060a, 0.85);
          g.fillRect(x - 50 * s, y - 280 * s, 100 * s, 40 * s);
          g.fillStyle(0xb0102a, 0.55);
          g.fillRect(x - 22 * s, y - 244 * s, 44 * s, 244 * s);
          g.fillStyle(0xff4060, 0.3);
          g.fillRect(x - 6 * s, y - 244 * s, 10 * s, 244 * s);
          break;
        }
        case "chains": {
          g.lineStyle(4 * s, 0x3a3050, 0.9);
          const len = 180 * s;
          for (let yy = 0; yy < len; yy += 18 * s) {
            g.strokeEllipse(x, yy + 9 * s, 12 * s, 18 * s);
          }
          break;
        }
        default:
          break;
      }
    }
  }

  createWorldGeometry() {
    this.groundGroup = this.physics.add.staticGroup();
    this.platformGroup = this.physics.add.staticGroup();
    this.movingPlatforms = [];
    this.spikeGroup = this.physics.add.staticGroup();
    this.checkpointGroup = this.physics.add.staticGroup();
    this.pickupGroup = this.physics.add.group();
    this.weaponAltarGroup = this.physics.add.staticGroup();

    const gy = this.levelData.groundY;

    // Tiered ground plateaus: solid blocks from each tier's top down past the bottom of the screen.
    const act = this.levelData.act;
    this.brightenTerrain(act);
    const terrainKey = 'terrain_act' + act + '__lit';
    const capKey = 'terrain_cap_act' + act + '__lit';
    this.terrainSprites = [];
    for (const seg of this.levelData.groundSegments) {
      const top = seg.top ?? gy;
      const depth = 1300 - top;
      this.terrainSprites.push(this.add.tileSprite(seg.x + seg.w / 2, top + depth / 2, seg.w, depth, terrainKey).setDepth(2));
      this.terrainSprites.push(this.add.tileSprite(seg.x + seg.w / 2, top + 14, seg.w, 28, capKey).setDepth(3));
      // Cliff faces on exposed sides
      const leftNeighbor = this.levelData.groundSegments.find((o) => Math.abs(o.x + o.w - seg.x) < 3);
      const rightNeighbor = this.levelData.groundSegments.find((o) => Math.abs(o.x - (seg.x + seg.w)) < 3);
      if (!leftNeighbor || (leftNeighbor.top ?? gy) > top) {
        this.add.rectangle(seg.x + 3, top + depth / 2, 6, depth, 0x000000, 0.35).setDepth(3);
      }
      if (!rightNeighbor || (rightNeighbor.top ?? gy) > top) {
        this.add.rectangle(seg.x + seg.w - 3, top + depth / 2, 6, depth, 0x000000, 0.35).setDepth(3);
      }

      const zone = this.add.zone(seg.x + seg.w / 2, top + 450, seg.w, 900);
      this.physics.add.existing(zone, true);
      this.groundGroup.add(zone);
    }

    // Elevated static platforms with world-anchored architectural supports
    const supGfx = this.add.graphics().setDepth(2.4);
    for (const p of this.levelData.platforms) {
      const topY = p.top ?? (p.y - 13);
      const plat = this.platformGroup.create(
        p.x + p.w / 2,
        topY + 21,
        p.tier === "step" ? "ledge_step_act" + act + "__lit" : "ledge_act" + act + "__lit"
      );
      plat.setDisplaySize(p.w, 42);
      plat.refreshBody();
      plat.body.checkCollision.down = false;
      plat.body.checkCollision.left = false;
      plat.body.checkCollision.right = false;
      plat.setDepth(3);
      this.drawPlatformSupport(supGfx, p, topY, act);
    }

    // Act-themed moving platforms (constant shape, never squashed/flattened)
    const moverKey = "mover_act" + act;
    for (const mp of this.levelData.movingPlatforms) {
      if (mp.role === "lift") {
        // Vertical guide rail / chain track along the cliff face
        const railX = mp.cliffX ? mp.cliffX - 10 : mp.x + mp.w / 2 + 8;
        const railTop = (mp.highTop ?? (mp.y - mp.dy - 21)) - 18;
        const railBot = (mp.lowTop ?? (mp.y + mp.dy - 21)) + 42;
        supGfx.fillStyle(act === 4 ? 0x3b1a20 : 0x16141c, 0.85);
        supGfx.fillRect(railX - 4, railTop, 8, Math.max(20, railBot - railTop));
        supGfx.lineStyle(2, act === 4 ? 0xd9a844 : (act === 2 ? 0x36c8be : 0x5c6478), 0.7);
        for (let cy = railTop + 8; cy < railBot - 6; cy += 16) {
          supGfx.strokeRect(railX - 3, cy, 6, 10);
        }
      }
      const plat = this.physics.add.image(mp.x, mp.y, this.textures.exists(moverKey) ? moverKey : "mover_platform");
      plat.setDisplaySize(mp.w, 42);
      const baseScaleX = plat.scaleX;
      const baseScaleY = plat.scaleY;
      plat.body.setSize(plat.width, 18);
      plat.body.setOffset(0, 0); // body top matches the painted top of the slab
      plat.body.setAllowGravity(false);
      plat.body.setImmovable(true);
      plat.body.pushable = false;
      plat.body.checkCollision.down = false;
      plat.body.checkCollision.left = false;
      plat.body.checkCollision.right = false;
      plat.setDepth(3);
      plat.setData("cfg", { ...mp, prevX: mp.x, prevY: mp.y, rider: false, baseScaleX, baseScaleY });
      this.movingPlatforms.push(plat);
    }

    // Obsidian spikes
    for (const sp of this.levelData.spikes) {
      const spike = this.spikeGroup.create(sp.x, sp.y - 16, "fx_spike");
      spike.setDepth(4);
      spike.body.setSize(58, 22);
      spike.body.setOffset(7, 14);
    }

    // Checkpoints
    for (const cp of this.levelData.checkpoints) {
      const shrine = this.checkpointGroup.create(cp.x, cp.y - 42, "fx_checkpoint_off");
      shrine.setDepth(4);
      shrine.setData("activated", false);
    }

    // Weapon Altars / Crates (health & energy now come only from enemy drops)
    for (const alt of (this.levelData.weaponAltars || [])) {
      const ped = this.weaponAltarGroup.create(alt.x, alt.y - 22, "fx_altar");
      ped.setDepth(4);
      ped.refreshBody();
      const iconKey = alt.reward === "upgrade" ? "fx_weapon_upgrade" : getWeapon(alt.reward).iconKey;
      const relic = this.add.image(alt.x, alt.y - 60, iconKey).setDepth(6);
      this.tweens.add({
        targets: relic,
        y: alt.y - 70,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      ped.setData("reward", alt.reward);
      ped.setData("relic", relic);
      ped.setData("claimed", false);
    }
  }

  createPlayer() {
    this.respawnX = 160;
    this.respawnY = this.levelData.groundY;

    this.player = this.physics.add.sprite(this.respawnX, this.respawnY, "hero_zaryn_sheet", 0);
    this.player.setOrigin(0.5, 1);
    this.player.setScale(0.66);
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);

    // Normalized 192x208 frames have feet at y=207; 50+158=208 grounds feet flush on surface
    this.player.body.setSize(52, 158);
    this.player.body.setOffset(70, 50);
    this.player.play("zaryn_idle");
    this.playerShadow = this.add.image(this.respawnX, this.levelData.groundY + 1, "fx_shadow")
      .setDepth(4).setScale(0.68, 0.72).setAlpha(0.75);

    this.playerStats = {
      hp: 100,
      maxHp: 100,
      energy: 100,
      maxEnergy: 100,
      facing: 1,
      baseScale: 0.66,
      flipEase: 1.0,
      jumpsLeft: 2,
      coyoteTimer: 0,
      jumpBuffer: 0,
      attackCooldown: 0,
      specialCooldown: 0,
      invulnTimer: 0,
      attackAnimTimer: 0,
      castAnimTimer: 0,
      hurtAnimTimer: 0,
      landAnimTimer: 0,
      dustTimer: 0,
      capeTrailTimer: 0,
      wasOnFloor: false,
      comboStep: 0,
      comboTimer: 0,
      swingState: null,
      grabImmuneTimer: 0,
      lastStruggleDir: 0,
    };
  }

  createEnemies() {
    this.enemyGroup = this.physics.add.group();

    for (const e of this.levelData.enemies) {
      const cfg = ENEMY_CONFIGS[e.key] || ENEMY_CONFIGS.grunt_1;
      const texKey = cfg.animated ? `${e.key}_sheet` : e.key;
      const sprite = this.enemyGroup.create(e.x, e.y, texKey, 0);
      sprite.setOrigin(0.5, 1);
      sprite.setScale(cfg.scale);
      sprite.setDepth(8);
      sprite.setCollideWorldBounds(true);

      const texW = sprite.width;
      const texH = sprite.height;
      sprite.body.setSize(cfg.bodyW / cfg.scale, cfg.bodyH / cfg.scale);
      sprite.body.setOffset((texW - cfg.bodyW / cfg.scale) / 2, texH - cfg.bodyH / cfg.scale);

      if (cfg.flyer) {
        sprite.body.setAllowGravity(false);
      }

      const hp = Math.round(cfg.hp * e.levelScale);
      sprite.setData("ai", {
        key: e.key,
        animated: cfg.animated,
        hp,
        maxHp: hp,
        speed: cfg.speed * (0.94 + Math.min(0.35, (this.levelId - 1) * 0.015)),
        dmg: Math.round(cfg.dmg * (1 + (this.levelId - 1) * 0.025)),
        score: cfg.score,
        ranged: cfg.ranged,
        flyer: cfg.flyer,
        baseScale: cfg.scale,
        minX: e.minX,
        maxX: e.maxX,
        homeY: e.y,
        surface: e.surface || (cfg.flyer ? "air" : "ground"),
        stun: 0,
        turnCd: 0,
        dir: -1,
        shootCd: 1.4 + Math.random() * 1.4,
        hitFlash: 0,
        bobPhase: Math.random() * Math.PI * 2,
        state: "patrol",
        stateTimer: 0,
        stateElapsed: 0,
        lastSupport: null,
        attackKind: null,
        attackCd: 0.7 + Math.random() * 0.7,
        grabCd: 2.2 + Math.random() * 1.8,
        alertMark: null,
        biteDone: false,
        diveStartX: e.x,
        diveStartY: e.y,
        diveTargetX: e.x,
        diveTargetY: e.y,
        diveProgress: 0,
        squash: 0,
        shadow: cfg.flyer ? null : this.add.image(e.x, e.y + 1, "fx_shadow").setDepth(4).setScale(0.62, 0.65).setAlpha(0.65),
      });
      const rig = rigForEnemy(this, e.key);
      if (rig) attachPuppet(this, sprite, rig);
    }
  }

  createProjectilesAndHazards() {
    this.playerBolts = this.physics.add.group({ allowGravity: false });
    this.enemyShots = this.physics.add.group({ allowGravity: false });
    this.fallingRocks = this.physics.add.group();
    this.rockTimers = this.levelData.rockZones.map((rz) => ({ ...rz, timer: 0.6 + Math.random() * 1.5 }));
  }

  createPortal() {
    this.portal = this.physics.add.staticSprite(this.levelData.portalX, this.levelData.groundY - 76, "fx_portal");
    this.portal.setDepth(6);
    if (this.levelData.boss) {
      this.portal.setVisible(false);
      this.portal.body.enable = false;
    }
    this.tweens.add({
      targets: this.portal,
      scaleX: 1.08,
      scaleY: 1.04,
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  setupCollisions() {
    this.playerColliders = [
      this.physics.add.collider(this.player, this.groundGroup),
      this.physics.add.collider(this.player, this.platformGroup),
    ];
    for (const mp of this.movingPlatforms) {
      this.playerColliders.push(this.physics.add.collider(this.player, mp));
    }

    this.physics.add.collider(this.enemyGroup, this.groundGroup);
    this.physics.add.collider(this.enemyGroup, this.platformGroup);

    this.physics.add.overlap(this.player, this.spikeGroup, () => {
      this.damagePlayer(18, this.player.x < 100 ? 1 : -this.playerStats.facing);
    });

    this.physics.add.overlap(this.player, this.checkpointGroup, (_, shrine) => {
      if (shrine.getData("activated")) return;
      shrine.setData("activated", true);
      shrine.setTexture("fx_checkpoint_on");
      this.respawnX = shrine.x;
      this.respawnY = findSafeRespawn(this.levelData, shrine.x).y;
      this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 35);
      this.playerStats.energy = this.playerStats.maxEnergy;
      this.score += 200;
      sfx.checkpoint();
      this.burstParticles(shrine.x, shrine.y, 0x38bdf8, 16);
      this.showToast("CHECKPOINT REACHED  +35 HP");
      this.emitHud();
    });

    this.physics.add.collider(this.pickupGroup, this.groundGroup);
    this.physics.add.collider(this.pickupGroup, this.platformGroup);

    this.physics.add.overlap(this.player, this.pickupGroup, (_, item) => {
      if (!item.active) return;
      const kind = item.getData("kind");
      if (kind === "health") {
        this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 28);
        this.burstParticles(item.x, item.y, 0xff3b5c, 12);
        this.showToast("+28 HEALTH");
        sfx.pickup();
      } else if (kind === "energy") {
        this.playerStats.energy = Math.min(this.playerStats.maxEnergy, this.playerStats.energy + 42);
        this.score += 80;
        this.burstParticles(item.x, item.y, 0x38bdf8, 12);
        this.showToast("+42 CRYSTAL ENERGY");
        sfx.pickup();
      } else if (kind === "life") {
        this.lives = Math.min(9, this.lives + 1);
        saveRunState({ lives: this.lives, weaponId: this.weaponId, weaponTier: this.weaponTier });
        this.burstParticles(item.x, item.y, 0xffd700, 22);
        this.showToast("+1 EXTRA LIFE!");
        sfx.extraLife();
      } else if (kind === "weapon") {
        this.grantWeaponReward(item.getData("weaponId") || "greatblade", item.x, item.y);
      } else if (kind === "upgrade") {
        this.grantWeaponReward("upgrade", item.x, item.y);
      }
      item.destroy();
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.weaponAltarGroup, (_, altar) => {
      if (!altar.active || altar.getData("claimed")) return;
      altar.setData("claimed", true);
      const relic = altar.getData("relic");
      if (relic) {
        this.tweens.killTweensOf(relic);
        relic.destroy();
      }
      altar.setTint(0x665560);
      this.grantWeaponReward(altar.getData("reward"), altar.x, altar.y - 40);
      this.emitHud();
    });

    this.physics.add.overlap(this.player, this.enemyGroup, (_, enemy) => {
      if (!enemy.active) return;
      const ai = enemy.getData("ai");
      const pushDir = this.player.x < enemy.x ? -1 : 1;
      this.damagePlayer(ai ? ai.dmg : 15, pushDir);
    });

    this.physics.add.overlap(this.playerBolts, this.enemyGroup, (bolt, enemy) => {
      if (!bolt.active || !enemy.active) return;
      const hitSet = bolt.getData("hitSet");
      if (hitSet && hitSet.has(enemy)) return;
      if (hitSet) hitSet.add(enemy);
      this.damageEnemy(enemy, getBoltDamage(this.weaponId, this.weaponTier, 46), bolt.body.velocity.x >= 0 ? 1 : -1);
      this.burstParticles(bolt.x, bolt.y, 0x6ee7ff, 10);
      const pierce = (bolt.getData("pierce") || 0) - 1;
      bolt.setData("pierce", pierce);
      if (pierce < 0) bolt.destroy();
    });

    this.physics.add.overlap(this.player, this.enemyShots, (_, shot) => {
      if (!shot.active) return;
      const dmg = shot.getData("dmg") || 16;
      const pushDir = shot.body.velocity.x >= 0 ? 1 : -1;
      shot.destroy();
      this.damagePlayer(dmg, pushDir);
    });

    this.physics.add.overlap(this.player, this.fallingRocks, (_, rock) => {
      if (!rock.active) return;
      this.burstParticles(rock.x, rock.y, 0x992233, 10);
      rock.destroy();
      this.damagePlayer(20, -this.playerStats.facing);
    });
    this.physics.add.collider(this.fallingRocks, this.groundGroup, (rock) => {
      this.burstParticles(rock.x, rock.y, 0x6e202b, 8);
      rock.destroy();
    });
    this.physics.add.collider(this.enemyShots, this.groundGroup, (shot) => {
      if (shot.active) shot.destroy();
    });
    this.physics.add.collider(this.enemyShots, this.platformGroup, (shot) => {
      if (shot.active) shot.destroy();
    });

    this.physics.add.overlap(this.player, this.portal, () => {
      if (!this.portal.visible || this.isLevelComplete) return;
      this.completeLevel();
    });
  }

  setupKeyboard() {
    this.keys = this.input.keyboard?.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.LEFT,
      right: Phaser.Input.Keyboard.KeyCodes.RIGHT,
      up: Phaser.Input.Keyboard.KeyCodes.UP,
      a: Phaser.Input.Keyboard.KeyCodes.A,
      d: Phaser.Input.Keyboard.KeyCodes.D,
      w: Phaser.Input.Keyboard.KeyCodes.W,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      j: Phaser.Input.Keyboard.KeyCodes.J,
      z: Phaser.Input.Keyboard.KeyCodes.Z,
      f: Phaser.Input.Keyboard.KeyCodes.F,
      k: Phaser.Input.Keyboard.KeyCodes.K,
      x: Phaser.Input.Keyboard.KeyCodes.X,
      e: Phaser.Input.Keyboard.KeyCodes.E,
      esc: Phaser.Input.Keyboard.KeyCodes.ESC,
      p: Phaser.Input.Keyboard.KeyCodes.P,
    });
  }

  update(_, deltaMs) {
    if (this.keys && (Phaser.Input.Keyboard.JustDown(this.keys.esc) || Phaser.Input.Keyboard.JustDown(this.keys.p))) {
      if (!this.isGameOver && !this.isLevelComplete) {
        this.togglePause();
      }
    }
    if (this.isPaused || this.isGameOver || this.isLevelComplete) return;

    const dt = Math.min(0.05, deltaMs / 1000);

    // Brief hit-stop freeze on melee impacts for weighty feel
    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= dt;
      if (this.hitStopTimer <= 0) {
        this.physics.resume();
        if (this.player?.anims) this.player.anims.resume();
      }
      return;
    }

    this.elapsed += dt;
    if (this.enemyAttackGlobalCd > 0) this.enemyAttackGlobalCd = Math.max(0, this.enemyAttackGlobalCd - dt);
    this.updateCombatQueue(dt);
    if (this.respawnProtectionTimer > 0) this.respawnProtectionTimer = Math.max(0, this.respawnProtectionTimer - dt);
    if (this.respawnSafetyTimer > 0) this.respawnSafetyTimer = Math.max(0, this.respawnSafetyTimer - dt);
    if (this.respawnGraceTimer > 0) this.respawnGraceTimer = Math.max(0, this.respawnGraceTimer - dt);
    this.correctRespawnPlacement();

    this.updateParallax();
    this.updateMovingPlatforms(dt);
    this.updatePlayer(dt);
    this.updateSwingVisual(dt);
    this.updateEnemies(dt);
    this.updateBossTrigger();
    this.updateBoss(dt);
    if (!this.bossCameraLocked || this.bossDefeated) this.applyFacingLead();
    this.updateBossCamera();
    this.updateBossIndicator();
    this.updateFallingRocks(dt);
    this.updateDrops(dt);
    this.updateShadows();
    this.pendingPuppetDt = dt;
    this.updateTorches(dt);
    this.updatePlants(dt);
    this.cleanupProjectiles();
  }

  updateParallax() {
    const camX = this.cameras.main.scrollX;
    for (const layer of this.parallaxLayers) {
      layer.sprite.tilePositionX = camX * layer.factor;
    }
  }

  updateMovingPlatforms(dt) {
    const step = Math.max(0.001, dt);
    const pb = this.player.body;
    for (const mp of this.movingPlatforms) {
      const cfg = mp.getData("cfg");
      const nx = cfg.x + Math.sin(this.elapsed * cfg.speed + cfg.phase) * cfg.dx;
      const ny = cfg.y + Math.sin(this.elapsed * cfg.speed + cfg.phase) * cfg.dy;
      const dx = nx - mp.x;
      const dy = ny - mp.y;

      mp.setPosition(nx, ny);
      if (mp.scaleX !== cfg.baseScaleX || mp.scaleY !== cfg.baseScaleY) {
        mp.setScale(cfg.baseScaleX, cfg.baseScaleY);
      }
      mp.body.position.set(nx - mp.body.halfWidth, ny - mp.displayHeight / 2);
      mp.body.setVelocity(0, 0);

      const feet = pb.bottom;
      const onTop = feet >= mp.body.top - 8
        && feet <= mp.body.top + 16
        && pb.right > mp.body.left + 3
        && pb.left < mp.body.right - 3
        && pb.velocity.y >= -40;
      if (onTop) {
        // Move the physics body itself; changing sprite.x alone is overwritten
        // by the body on the next physics step, which made riders slip.
        pb.x += dx;
        pb.y += dy;
        this.player.x += dx;
        this.player.y += dy;
        if (dy > 0 || pb.velocity.y > 0) pb.setVelocityY(Math.max(0, dy / step) * 0);
        cfg.rider = true;
      } else {
        cfg.rider = false;
      }
      cfg.prevX = nx;
      cfg.prevY = ny;
    }
  }

  spawnDust(x, y, count = 4, spreadX = 60) {
    const p = this.add.particles(x, y, "fx_dust", {
      speedX: { min: -spreadX, max: spreadX },
      speedY: { min: -55, max: -12 },
      scale: { start: 0.55, end: 0.1 },
      alpha: { start: 0.65, end: 0 },
      lifespan: 340,
      emitting: false,
    }).setDepth(9);
    p.explode(count);
    this.time.delayedCall(400, () => p.destroy());
  }

  spawnCapeWisp(x, y, facing) {
    const p = this.add.particles(x - facing * 22, y - 56, "fx_particle", {
      speedX: { min: -facing * 70, max: -facing * 20 },
      speedY: { min: -20, max: 20 },
      scale: { start: 0.42, end: 0 },
      alpha: { start: 0.35, end: 0 },
      tint: [0x2a48a8, 0x4f7df5, 0x6ee7ff],
      lifespan: 240,
      emitting: false,
    }).setDepth(9);
    p.explode(2);
    this.time.delayedCall(280, () => p.destroy());
  }

  updatePlayer(dt) {
    const st = this.playerStats;
    const body = this.player.body;
    const onFloor = body.blocked.down || body.touching.down;

    // Passive Crystal Energy recharge
    if (st.energy < st.maxEnergy) {
      st.energy = Math.min(st.maxEnergy, st.energy + 9.5 * dt);
      this.events.emit("hud-energy", st.energy, st.maxEnergy);
    }

    if (st.attackCooldown > 0) st.attackCooldown -= dt;
    if (st.specialCooldown > 0) st.specialCooldown -= dt;
    if (st.attackAnimTimer > 0) st.attackAnimTimer -= dt;
    if (st.castAnimTimer > 0) st.castAnimTimer -= dt;
    if (st.hurtAnimTimer > 0) st.hurtAnimTimer -= dt;
    if (st.landAnimTimer > 0) st.landAnimTimer -= dt;

    if (st.invulnTimer > 0) {
      st.invulnTimer -= dt;
      this.player.setAlpha(Math.sin(this.elapsed * 42) > 0 ? 1 : 0.45);
      if (st.invulnTimer <= 0) this.player.setAlpha(1);
    }

    // Landing detection: dust burst + brief squash frame
    if (onFloor) {
      if (!st.wasOnFloor && body.velocity.y >= 0) {
        st.landAnimTimer = 0.11;
        this.spawnDust(this.player.x, this.player.y - 4, 7, 95);
        const rider = this.movingPlatforms.find((mp) => mp.getData("cfg")?.rider);
        if (rider) {
          this.burstParticles(this.player.x, this.player.y - 2, 0x7df0ff, 5);
        }
      }
      st.coyoteTimer = 0.12;
      st.jumpsLeft = 2;
    } else {
      st.coyoteTimer = Math.max(0, st.coyoteTimer - dt);
      // Faster fall gravity for snappy, weighty platforming feel
      if (body.velocity.y > 0) {
        body.setVelocityY(Math.min(920, body.velocity.y + 620 * dt));
      }
    }
    st.wasOnFloor = onFloor;

    const moveLeft = this.touchInput.left || this.keys?.left.isDown || this.keys?.a.isDown;
    const moveRight = this.touchInput.right || this.keys?.right.isDown || this.keys?.d.isDown;

    const keyJumpJust = this.keys && (
      Phaser.Input.Keyboard.JustDown(this.keys.up) ||
      Phaser.Input.Keyboard.JustDown(this.keys.w) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space)
    );
    const keyAttackJust = this.keys && (
      Phaser.Input.Keyboard.JustDown(this.keys.j) ||
      Phaser.Input.Keyboard.JustDown(this.keys.z) ||
      Phaser.Input.Keyboard.JustDown(this.keys.f)
    );
    const keySpecialJust = this.keys && (
      Phaser.Input.Keyboard.JustDown(this.keys.k) ||
      Phaser.Input.Keyboard.JustDown(this.keys.x) ||
      Phaser.Input.Keyboard.JustDown(this.keys.e)
    );

    if (st.comboTimer > 0) {
      st.comboTimer = Math.max(0, st.comboTimer - dt);
      if (st.comboTimer === 0) st.comboStep = 0;
    }
    if (st.grabImmuneTimer > 0) {
      st.grabImmuneTimer = Math.max(0, st.grabImmuneTimer - dt);
    }

    // Grabbed state: player is held briefly, takes small DoT, mashes attack/jump/left-right to burst free
    if (this.grabState) {
      const gs = this.grabState;
      const holder = gs.holder;
      if (!holder || !holder.active) {
        this.releasePlayerGrab(false);
      } else {
        gs.timer -= dt;
        gs.tickTimer -= dt;
        const isBossHold = holder === this.bossEntity;
        const holdDist = isBossHold ? 42 : 28;
        const faceDir = holder.flipX ? -1 : 1;
        const holdX = holder.x + faceDir * holdDist;
        this.player.setPosition(
          Phaser.Math.Clamp(holdX, this.bossTriggered ? this.levelData.arenaStart : 24, this.levelData.length - 36),
          holder.y
        );
        body.setVelocity(0, 0);
        const dirInput = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);
        const mashDir = dirInput !== 0 && dirInput !== st.lastStruggleDir;
        if (dirInput !== 0) st.lastStruggleDir = dirInput;
        const mashed = keyAttackJust || this.touchInput.attackPressed || keyJumpJust || this.touchInput.jumpPressed || mashDir;
        this.touchInput.attackPressed = false;
        this.touchInput.jumpPressed = false;
        if (mashed) {
          gs.struggle += 1;
          this.player.x += (gs.struggle % 2 === 0 ? 5 : -5);
          this.burstParticles(this.player.x, this.player.y - 68, 0x6ee7ff, 5);
          this.events.emit("grab-state", { active: true, struggle: gs.struggle, needed: gs.needed });
          if (gs.struggle >= gs.needed) {
            this.releasePlayerGrab(true);
            return;
          }
        }
        if (gs.tickTimer <= 0) {
          gs.tickTimer = 0.34;
          st.hp = Math.max(1, st.hp - gs.dotDmg);
          this.player.setTint(0xff2238);
          this.time.delayedCall(100, () => { if (this.player?.active) this.player.clearTint(); });
          // Blood spatter from the exact shoulder/neck bite point facing the attacker
          const attackSide = holder.x < this.player.x ? -1 : 1;
          const biteX = this.player.x + attackSide * 8;
          const biteY = this.player.y - 76;
          this.spawnBloodSpatter(biteX, biteY, -attackSide, isBossHold ? 1.25 : 0.95);
          this.cameras.main.shake(55, 0.004);
          sfx.bite();
          this.emitHud();
        }
        if (this.player.anims.currentAnim?.key !== "zaryn_hurt") this.player.play("zaryn_hurt", true);
        if (gs.timer <= 0) {
          if (gs.onExpireThrow) gs.onExpireThrow();
          this.releasePlayerGrab(false);
        }
        return;
      }
    }

    if (keyJumpJust || this.touchInput.jumpPressed) {
      st.jumpBuffer = 0.14;
      this.touchInput.jumpPressed = false;
    } else {
      st.jumpBuffer = Math.max(0, st.jumpBuffer - dt);
    }

    // Smooth acceleration / deceleration & responsive air control
    const maxRunSpeed = 350;
    const accel = onFloor ? 2250 : 1550;
    const decel = onFloor ? 2600 : 620;
    let vx = body.velocity.x;
    const inputDir = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    if (inputDir !== 0) {
      // Extra turning boost when reversing direction on ground
      const turnBoost = onFloor && vx !== 0 && Math.sign(vx) !== inputDir ? 1.8 : 1.0;
      vx += inputDir * accel * turnBoost * dt;
      vx = Phaser.Math.Clamp(vx, -maxRunSpeed, maxRunSpeed);

      if (inputDir !== st.facing) {
        st.facing = inputDir;
        st.flipEase = 0.55; // Smooth visual turn-around squash
        this.player.setFlipX(st.facing < 0);
        if (onFloor && Math.abs(body.velocity.x) > 120) {
          this.spawnDust(this.player.x, this.player.y - 4, 4, 65);
        }
      }
    } else {
      const drop = decel * dt;
      if (Math.abs(vx) <= drop) vx = 0;
      else vx -= Math.sign(vx) * drop;
    }
    body.setVelocityX(vx);

    // Smooth facing flip recovery + weapon swing anticipation/follow-through squash & stretch
    st.flipEase = Phaser.Math.Linear(st.flipEase, 1.0, Math.min(1, dt * 22));
    let sx = st.baseScale * st.flipEase;
    let sy = st.baseScale;
    if (st.swingState) {
      const sw = st.swingState;
      sw.t += dt;
      if (sw.phase === "windup") {
        // Anticipation crouch/pull-back
        sx *= 0.9;
        sy *= 1.07;
        if (sw.t >= sw.windup) {
          sw.phase = "active";
          sw.t = 0;
          this.executeWeaponSwing(sw);
        }
      } else if (sw.phase === "active") {
        // Stretch forward during swing
        sx *= 1.12;
        sy *= 0.94;
        if (sw.t >= sw.swingTime) {
          sw.phase = "follow";
          sw.t = 0;
        }
      } else if (sw.phase === "follow") {
        sx *= 1.03;
        sy *= 0.98;
        if (sw.t >= sw.followThrough) {
          st.swingState = null;
        }
      }
    } else if (st.castAnimTimer > 0) {
      sx *= 0.94;
      sy *= 1.06;
    }
    this.player.setScale(sx, sy);

    // Jump & Double Jump
    if (st.jumpBuffer > 0) {
      if (st.coyoteTimer > 0) {
        body.setVelocityY(-625);
        st.coyoteTimer = 0;
        st.jumpsLeft = 1;
        st.jumpBuffer = 0;
        st.landAnimTimer = 0;
        this.spawnDust(this.player.x, this.player.y - 4, 5, 70);
        sfx.jump();
      } else if (st.jumpsLeft > 0) {
        body.setVelocityY(-565);
        st.jumpsLeft = 0;
        st.jumpBuffer = 0;
        st.landAnimTimer = 0;
        this.burstParticles(this.player.x, this.player.y - 12, 0x6ee7ff, 8);
        sfx.doubleJump();
      }
    }

    // Variable jump height when releasing jump early
    const jumpHeld = this.touchInput.jumpHeld || this.keys?.up.isDown || this.keys?.w.isDown || this.keys?.space.isDown;
    if (!jumpHeld && body.velocity.y < -220) {
      body.setVelocityY(body.velocity.y * Math.pow(0.08, dt));
    }

    // Spear melee attack
    if ((keyAttackJust || this.touchInput.attackPressed) && st.attackCooldown <= 0) {
      this.touchInput.attackPressed = false;
      this.performSpearAttack();
    } else {
      this.touchInput.attackPressed = false;
    }

    // Special Crystal Bolt
    if ((keySpecialJust || this.touchInput.specialPressed) && st.specialCooldown <= 0) {
      this.touchInput.specialPressed = false;
      this.performCrystalBolt();
    } else {
      this.touchInput.specialPressed = false;
    }

    // Running boot dust & flowing cape wisps
    const absVx = Math.abs(body.velocity.x);
    if (onFloor && absVx > 160) {
      st.dustTimer -= dt;
      if (st.dustTimer <= 0) {
        st.dustTimer = 0.16;
        this.spawnDust(this.player.x - st.facing * 12, this.player.y - 4, 2, 40);
      }
    }
    if (absVx > 190 || !onFloor) {
      st.capeTrailTimer -= dt;
      if (st.capeTrailTimer <= 0) {
        st.capeTrailTimer = 0.09;
        this.spawnCapeWisp(this.player.x, this.player.y, st.facing);
      }
    }

    // Animation state machine
    let desiredAnim = "zaryn_idle";
    if (st.hurtAnimTimer > 0) {
      desiredAnim = "zaryn_hurt";
    } else if (st.castAnimTimer > 0) {
      desiredAnim = "zaryn_cast";
    } else if (st.attackAnimTimer > 0) {
      desiredAnim = "zaryn_attack";
    } else if (!onFloor) {
      desiredAnim = body.velocity.y < 40 ? "zaryn_jump" : "zaryn_fall";
    } else if (st.landAnimTimer > 0 && absVx < 140) {
      desiredAnim = "zaryn_land";
    } else if (absVx > 28) {
      desiredAnim = "zaryn_run";
    }

    if (this.player.anims.currentAnim?.key !== desiredAnim) {
      this.player.play(desiredAnim, true);
    }
    if (desiredAnim === "zaryn_run") {
      this.player.anims.timeScale = Phaser.Math.Clamp(absVx / maxRunSpeed, 0.55, 1.2);
    } else {
      this.player.anims.timeScale = 1.0;
    }

    // Pit fall check
    this.correctRespawnPlacement();
    if (this.player.y > 820) {
      const serial = this.respawnSerial;
      this.damagePlayer(22, 0, true, true);
      if (!this.isGameOver && this.respawnSerial === serial) {
        this.respawnPlayer(false);
      }
    }

    // Arena lock clamp during boss fight
    if (this.bossTriggered && !this.bossDefeated) {
      const minX = this.levelData.arenaStart - 20;
      const maxX = this.levelData.length - 36;
      if (this.player.x < minX) {
        this.player.x = minX;
        if (this.player.body.velocity.x < 0) this.player.body.setVelocityX(0);
      }
      if (this.player.x > maxX) {
        this.player.x = maxX;
        if (this.player.body.velocity.x > 0) this.player.body.setVelocityX(0);
      }
    }
  }

  performSpearAttack() {
    const st = this.playerStats;
    const w = getWeapon(this.weaponId);
    const stepIndex = st.comboTimer > 0 ? st.comboStep % w.combo.length : 0;
    const step = w.combo[stepIndex];

    st.comboStep = (stepIndex + 1) % w.combo.length;
    st.comboTimer = 0.68;
    st.attackCooldown = w.cooldown;
    st.attackAnimTimer = w.windup + w.swingTime + w.followThrough;

    st.swingState = {
      weapon: w,
      stepIndex,
      step,
      dir: st.facing,
      phase: "windup",
      t: 0,
      windup: w.windup,
      swingTime: w.swingTime,
      followThrough: w.followThrough,
      hitSet: new Set(),
    };

    // Subtle anticipation pull-back & weapon glint
    this.player.body.setVelocityX(this.player.body.velocity.x * 0.45 - st.facing * 45);
    const glint = this.add.circle(this.player.x - st.facing * 18, this.player.y - 76, 8, w.accent, 0.85)
      .setDepth(13).setBlendMode("ADD");
    this.tweens.add({ targets: glint, scale: 2.0, alpha: 0, duration: Math.max(55, w.windup * 1000), onComplete: () => glint.destroy() });
  }

  executeWeaponSwing(sw) {
    const st = this.playerStats;
    const { weapon: w, step, stepIndex, dir } = sw;

    // Weapon-specific swing sound
    if (w.id === "greatblade") sfx.heavySlash();
    else if (w.id === "daggers") sfx.daggerSlash();
    else if (w.id === "lance") sfx.lanceThrust();
    else sfx.spear();

    // Forward lunge impulse
    const lungeVx = dir * (step.lunge || w.lunge);
    this.player.body.setVelocityX(lungeVx);
    if (this.player.body.blocked.down) {
      this.spawnDust(this.player.x - dir * 10, this.player.y - 3, 4, 70);
    }

    // Spawn animated swing visual that follows Zaryn and sweeps along an arc (or thrusts for Lance)
    if (this.activeSwingVisual?.sprite?.active) {
      this.activeSwingVisual.sprite.destroy();
    }
    const offsetX = step.thrust ? dir * (w.reach * 0.56) : dir * (w.reach * 0.48);
    const offsetY = -66;
    const sprite = this.add.image(this.player.x + offsetX, this.player.y + offsetY, w.slashKey)
      .setFlipX(dir < 0)
      .setScale(step.scale * (step.thrust ? 0.85 : 0.95))
      .setDepth(13)
      .setBlendMode("ADD")
      .setAlpha(0.96);

    const startRot = dir * step.arcStart;
    const endRot = dir * step.arcEnd;
    sprite.setRotation(startRot);

    this.activeSwingVisual = {
      sprite,
      dir,
      offsetX,
      offsetY,
      startRot,
      endRot,
      thrust: Boolean(step.thrust),
      baseScale: step.scale,
      t: 0,
      duration: Math.max(0.11, w.swingTime + 0.045),
    };

    // Twin daggers finisher adds a second crossed slash arc
    if (w.id === "daggers" && step.doubleHit) {
      const cross = this.add.image(this.player.x + offsetX * 1.05, this.player.y + offsetY, w.slashKey)
        .setFlipX(dir < 0).setFlipY(true).setScale(step.scale * 1.08).setDepth(13).setBlendMode("ADD").setRotation(-startRot);
      this.tweens.add({ targets: cross, rotation: -endRot, alpha: 0, scale: step.scale * 1.32, duration: 150, onComplete: () => cross.destroy() });
    }

    // Trail sparks along the weapon arc
    this.burstParticles(this.player.x + dir * (w.reach * 0.65), this.player.y - 66, w.color, step.label === "heavy" ? 10 : 5);

    // Hitbox detection
    const dmg = getWeaponDamage(this.weaponId, this.weaponTier, stepIndex);
    const hitX = this.player.x + dir * (w.reach * 0.54);
    const hitY = this.player.y - 66;
    const hitRect = new Phaser.Geom.Rectangle(hitX - w.reach * 0.55, hitY - w.hitHeight * 0.5, w.reach * 1.1, w.hitHeight);

    const allTargets = [...this.enemyGroup.getChildren()];
    if (this.bossEntity && this.bossEntity.active) allTargets.push(this.bossEntity);

    let landedHit = false;
    for (const target of allTargets) {
      if (!target.active || sw.hitSet.has(target)) continue;
      const bounds = target.getBounds();
      if (Phaser.Geom.Intersects.RectangleToRectangle(hitRect, bounds)) {
        sw.hitSet.add(target);
        landedHit = true;
        const hits = step.doubleHit ? 2 : 1;
        for (let h = 0; h < hits; h++) {
          if (!target.active) break;
          if (target === this.bossEntity) {
            this.damageBoss(Math.round(dmg / (hits === 2 ? 1.55 : 1)), dir, w.knockback);
          } else {
            this.damageEnemy(target, Math.round(dmg / (hits === 2 ? 1.55 : 1)), dir, w.knockback);
          }
        }
        st.energy = Math.min(st.maxEnergy, st.energy + (step.label === "heavy" ? 11 : 7));
        this.burstParticles(target.x, target.y - 62, w.accent, step.label === "heavy" ? 14 : 8);
      }
    }

    if (landedHit) {
      const stopDur = step.hitStop || w.hitStop;
      const kick = step.kick || w.cameraKick;
      this.triggerHitStop(stopDur);
      this.cameras.main.shake(95, kick);
    }
  }

  updateSwingVisual(dt) {
    const v = this.activeSwingVisual;
    if (!v) return;
    if (!v.sprite?.active) {
      this.activeSwingVisual = null;
      return;
    }
    v.t += dt;
    const p = Phaser.Math.Clamp(v.t / v.duration, 0, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    const extraX = v.thrust ? v.dir * ease * 36 : v.dir * ease * 18;
    v.sprite.setPosition(this.player.x + v.offsetX + extraX, this.player.y + v.offsetY);
    v.sprite.setRotation(Phaser.Math.Linear(v.startRot, v.endRot, ease));
    v.sprite.setScale(v.baseScale * (1 + ease * 0.22));
    v.sprite.setAlpha(1 - p * 0.92);
    if (p >= 1) {
      v.sprite.destroy();
      this.activeSwingVisual = null;
    }
  }

  triggerHitStop(duration) {
    if (this.isPaused || this.isGameOver || this.isLevelComplete) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
    this.physics.pause();
    if (this.player?.anims) this.player.anims.pause();
  }

  performCrystalBolt() {
    const st = this.playerStats;
    const w = getWeapon(this.weaponId);
    if (st.energy < 32) {
      this.showToast("CRYSTAL ENERGY RECHARGING");
      return;
    }
    st.energy -= 32;
    st.specialCooldown = w.boltCooldown;
    st.castAnimTimer = 0.26;
    sfx.crystalBolt();

    const dir = st.facing;
    // Cast recoil kickback + brief camera kick
    this.player.body.setVelocityX(this.player.body.velocity.x * 0.35 - dir * 115);
    this.cameras.main.shake(70, 0.003);

    const muzzleX = this.player.x + dir * 56;
    const muzzleY = this.player.y - 68;
    const flare = this.add.circle(muzzleX, muzzleY, 16, w.boltTint, 0.9).setDepth(13).setBlendMode("ADD");
    this.tweens.add({ targets: flare, scale: 2.1, alpha: 0, duration: 150, onComplete: () => flare.destroy() });

    const bolt = this.playerBolts.create(muzzleX, muzzleY, "fx_crystal_bolt");
    bolt.setFlipX(dir < 0);
    bolt.setTint(w.boltTint);
    bolt.setScale(1 + (this.weaponTier - 1) * 0.08);
    bolt.setDepth(12);
    bolt.setBlendMode("ADD");
    bolt.body.setVelocityX(dir * 750);
    bolt.setData("pierce", w.boltPierce);
    bolt.setData("hitSet", new Set());
    bolt.setData("born", this.elapsed);

    this.burstParticles(this.player.x + dir * 48, this.player.y - 68, w.boltTint, 10);
    this.emitHud();
  }

  spawnBloodSpatter(x, y, dir = 1, intensity = 1.0) {
    const count = Math.round(10 * intensity);
    // Directional crimson blood droplets with gravity
    const drops = this.add.particles(x, y, "fx_blood_drop", {
      speedX: { min: dir * 40 - 95 * intensity, max: dir * 185 * intensity + 65 },
      speedY: { min: -185 * intensity, max: -25 },
      gravityY: 620,
      scale: { start: 0.85 * Math.min(1.3, intensity), end: 0.25 },
      alpha: { start: 0.96, end: 0.1 },
      rotate: { min: 0, max: 360 },
      tint: [0x990814, 0xd41428, 0xff2e44],
      lifespan: { min: 260, max: 520 },
      emitting: false,
    }).setDepth(15);
    drops.explode(count);
    this.time.delayedCall(560, () => { if (drops?.scene) drops.destroy(); });

    // Fine arterial mist burst at the exact bite point
    const mist = this.add.particles(x, y, "fx_particle", {
      speed: { min: 25, max: 135 * intensity },
      scale: { start: 0.55 * intensity, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint: [0x7a0410, 0xc81024, 0xff243a],
      lifespan: 240,
      emitting: false,
    }).setDepth(14.8);
    mist.explode(Math.round(8 * intensity));
    this.time.delayedCall(280, () => { if (mist?.scene) mist.destroy(); });

    // Small ground blood splatter decal below the bite point (fades over time, capped pool)
    let groundY = this.levelData.groundY;
    for (const seg of this.levelData.groundSegments) {
      if (x >= seg.x && x <= seg.x + seg.w) { groundY = seg.top; break; }
    }
    const decalX = x + dir * (10 + Math.random() * 24) + (Math.random() - 0.5) * 18;
    const decal = this.add.image(decalX, groundY - 2, "fx_blood_decal")
      .setOrigin(0.5, 0.5)
      .setDepth(4.2)
      .setScale((0.65 + Math.random() * 0.55) * Math.min(1.25, intensity), 0.7 + Math.random() * 0.35)
      .setAlpha(0.82);
    this.bloodDecals.push(decal);
    while (this.bloodDecals.length > 24) {
      const old = this.bloodDecals.shift();
      if (old?.active) old.destroy();
    }
    this.tweens.add({
      targets: decal,
      alpha: 0,
      delay: 3200,
      duration: 1800,
      onComplete: () => {
        const idx = this.bloodDecals.indexOf(decal);
        if (idx >= 0) this.bloodDecals.splice(idx, 1);
        if (decal?.active) decal.destroy();
      },
    });
  }

  triggerBiteFx(x, y, dir, scale = 1.0) {
    sfx.bite();
    const biteX = this.player ? this.player.x + (x < this.player.x ? -8 : 8) : x + dir * 20;
    const biteY = this.player ? this.player.y - 74 : y;
    const nearPlayer = this.player && Math.abs(x - this.player.x) < 150 && Math.abs(y - (this.player.y - 60)) < 120;
    this.spawnBloodSpatter(nearPlayer ? biteX : x + dir * 22, nearPlayer ? biteY : y, dir, scale);
  }

  startPlayerGrab(holder, opts = {}) {
    const st = this.playerStats;
    if (this.grabState || st.grabImmuneTimer > 0 || st.invulnTimer > 0 || this.isGameOver || this.isLevelComplete) {
      return false;
    }
    sfx.grab();
    if (holder) holder.setFlipX(this.player.x < holder.x);
    this.grabState = {
      holder,
      timer: opts.duration ?? 2.1,
      tickTimer: 0.2,
      dotDmg: opts.dotDmg ?? 5,
      struggle: 0,
      needed: opts.needed ?? 4,
      clawFx: null,
      onExpireThrow: opts.onExpireThrow || null,
    };
    this.player.body.setVelocity(0, 0);
    this.cameras.main.shake(120, 0.006);
    this.events.emit("grab-state", { active: true, struggle: 0, needed: this.grabState.needed });
    return true;
  }

  releasePlayerGrab(escapedByPlayer) {
    if (!this.grabState) return;
    const gs = this.grabState;
    this.grabState = null;
    if (gs.clawFx?.active) gs.clawFx.destroy();
    this.events.emit("grab-state", { active: false, struggle: 0, needed: 4 });

    const st = this.playerStats;
    st.invulnTimer = 1.1;
    st.grabImmuneTimer = 3.6;

    if (gs.holder?.active) {
      if (gs.holder === this.bossEntity) {
        const bs = gs.holder.getData("boss");
        if (bs) {
          bs.grabCd = 4.8;
          bs.recoverTimer = Math.max(bs.recoverTimer || 0, 0.65);
        }
      } else {
        const ai = gs.holder.getData("ai");
        if (ai) {
          ai.state = "recover";
          ai.stateTimer = 0.7;
          ai.stateElapsed = 0;
          ai.attackKind = null;
          ai.grabCd = 5.2;
          gs.holder.clearTint();
        }
      }
    }

    if (escapedByPlayer) {
      sfx.grabBreak();
      this.burstParticles(this.player.x, this.player.y - 66, 0x6ee7ff, 18);
      this.cameras.main.shake(110, 0.005);
      if (gs.holder?.active) {
        const push = gs.holder.x < this.player.x ? -1 : 1;
        if (gs.holder === this.bossEntity) {
          this.damageBoss(16, push, 1.0);
        } else {
          this.damageEnemy(gs.holder, 18, push, 1.35);
        }
      }
      this.player.body.setVelocity((gs.holder && gs.holder.x > this.player.x ? -1 : 1) * 180, -210);
      this.showToast("BROKE FREE!");
    }
  }

  supportBounds(enemy) {
    if (!enemy?.body) return null;
    const feet = enemy.body.bottom;
    const x = enemy.x;
    for (const seg of this.levelData.groundSegments) {
      if (x >= seg.x - 4 && x <= seg.x + seg.w + 4 && Math.abs(feet - (seg.top ?? this.levelData.groundY)) < 28) {
        return { minX: seg.x + 22, maxX: seg.x + seg.w - 22 };
      }
    }
    for (const p of this.levelData.platforms) {
      const top = p.y - 13;
      if (x >= p.x - 4 && x <= p.x + p.w + 4 && Math.abs(feet - top) < 28) {
        return { minX: p.x + 18, maxX: p.x + p.w - 18 };
      }
    }
    return null;
  }

  enemyLeashBounds(enemy, ai, onFloor) {
    let support = onFloor ? this.supportBounds(enemy) : ai.lastSupport;
    if (onFloor && support) ai.lastSupport = support;
    if (!support) support = { minX: ai.minX, maxX: ai.maxX };
    const leashMin = ai.minX - 180;
    const leashMax = ai.maxX + 180;
    const minX = Math.max(support.minX, leashMin);
    const maxX = Math.min(support.maxX, leashMax);
    if (minX >= maxX) return support;
    return { minX, maxX };
  }

  setEnemyState(enemy, ai, nextState, timer = 0) {
    if (ai.state !== nextState) {
      if (ai.state === "alert" && ai.alertMark?.active) {
        ai.alertMark.destroy();
        ai.alertMark = null;
      }
      if (ai.state === "windup" && nextState !== "attack" && enemy?.active) {
        enemy.clearTint();
      }
      ai.state = nextState;
      ai.stateElapsed = 0;
    }
    ai.stateTimer = timer;
    if (nextState !== "windup" && nextState !== "attack") {
      ai.attackKind = null;
    }
  }

  setEnemyFacing(enemy, ai, desiredDir, deadzone = 32) {
    if (!desiredDir) return;
    if (desiredDir === ai.dir) {
      enemy.setFlipX(ai.dir < 0);
      return;
    }
    if (ai.turnCd > 0) return;
    if (deadzone > 0 && Math.abs(this.player.x - enemy.x) <= deadzone) return;
    ai.dir = desiredDir;
    ai.turnCd = 0.36;
    enemy.setFlipX(ai.dir < 0);
  }

  hasLineOfSight(x1, y1, x2, y2) {
    const steps = 5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const y = y1 + (y2 - y1) * t;
      for (const seg of this.levelData.groundSegments) {
        const top = seg.top ?? this.levelData.groundY;
        if (x >= seg.x && x <= seg.x + seg.w && y > top + 8) return false;
      }
      for (const p of this.levelData.platforms) {
        if (x >= p.x && x <= p.x + p.w && y >= p.y - 12 && y <= p.y + 14) return false;
      }
    }
    return true;
  }

  updateEnemies(dt) {
    const px = this.player.x;
    const py = this.player.y;
    const enemies = this.enemyGroup.getChildren();

    // Attack-token & grab-token accounting across all active enemies
    let activeAttackers = 0;
    let activeGrabbers = 0;
    for (const e of enemies) {
      if (!e || !e.active || !e.body) continue;
      const a = e.getData("ai");
      if (!a) continue;
      if (a.state === "windup" || a.state === "attack") {
        activeAttackers++;
        if (a.attackKind === "grab") activeGrabbers++;
      }
    }

    for (const enemy of enemies) {
      if (!enemy || !enemy.active || !enemy.body) continue;
      const ai = enemy.getData("ai");
      if (!ai) continue;

      if (ai.hitFlash > 0) {
        ai.hitFlash -= dt;
        if (ai.hitFlash <= 0) enemy.clearTint();
      }
      if (ai.stun > 0) ai.stun -= dt;
      if (ai.turnCd > 0) ai.turnCd -= dt;
      if (ai.attackCd > 0) ai.attackCd -= dt;
      if (ai.grabCd > 0) ai.grabCd -= dt;
      if (ai.squash > 0) ai.squash = Math.max(0, ai.squash - dt * 5);
      ai.stateElapsed = (ai.stateElapsed || 0) + dt;

      // Summoned minions despawn cleanly after max lifetime or if boss is defeated
      if (ai.isSummon) {
        ai.summonAge = (ai.summonAge || 0) + dt;
        if (this.bossDefeated || ai.summonAge > 26) {
          this.burstParticles(enemy.x, enemy.y - 40, 0xff2a55, 8);
          if (ai.shadow?.active) ai.shadow.destroy();
          if (ai.alertMark?.active) ai.alertMark.destroy();
          enemy.destroy();
          continue;
        }
      }

      // Fallen into a pit: remove cleanly so no invisible hitbox lingers.
      if (enemy.y > 860) {
        if (ai.shadow?.active) ai.shadow.destroy();
        if (ai.alertMark?.active) ai.alertMark.destroy();
        enemy.destroy();
        continue;
      }

      const dist = Phaser.Math.Distance.Between(enemy.x, enemy.y, px, py);
      if (dist > 1100) {
        if (ai.state !== "patrol") {
          this.setEnemyState(enemy, ai, "patrol", 0);
          enemy.clearTint();
        }
        enemy.body.setVelocityX(0);
        if (ai.flyer) enemy.body.setVelocityY(0);
        if (ai.animated) enemy.anims.pause();
        continue;
      }

      // Give Zaryn a moment to reorient: nearby enemies back away after a respawn.
      if (this.respawnGraceTimer > 0) {
        this.setEnemyState(enemy, ai, "patrol", 0);
        ai.attackCd = Math.max(ai.attackCd, 0.8);
        ai.shootCd = Math.max(ai.shootCd, 1.0);
        enemy.clearTint();
        enemy.setScale(ai.baseScale, ai.baseScale);
        const away = enemy.x < px ? -1 : 1;
        let retreat = away * Math.min(ai.speed, 150);
        if (!ai.flyer) {
          const support = this.enemyLeashBounds(enemy, ai, enemy.body.blocked.down || enemy.body.touching.down);
          if (!support || (away < 0 && enemy.x <= support.minX) || (away > 0 && enemy.x >= support.maxX) || dist > 700) retreat = 0;
        } else if (dist > 700) {
          retreat = 0;
        }
        enemy.body.setVelocityX(retreat);
        if (ai.flyer) enemy.body.setVelocityY(0);
        continue;
      }

      // If this enemy is currently holding Zaryn in a grab, stay locked on Zaryn
      if (this.grabState && this.grabState.holder === enemy) {
        ai.stateElapsed = 0;
        enemy.body.setVelocityX(0);
        enemy.setScale(ai.baseScale * (1.06 + Math.sin(this.elapsed * 22) * 0.04), ai.baseScale * 0.96);
        continue;
      }

      // Hard safety timeouts so no enemy can ever deadlock in a transient state
      const maxDur = { alert: 0.55, windup: 0.72, attack: 0.58, recover: 0.95, reposition: 1.25 }[ai.state];
      if (maxDur && ai.stateElapsed > maxDur) {
        this.setEnemyState(enemy, ai, "patrol", 0);
        enemy.clearTint();
        enemy.setScale(ai.baseScale, ai.baseScale);
      }

      // If player is already grabbed, cancel any other enemy's pending grab windup
      if (this.grabState && ai.state === "windup" && ai.attackKind === "grab") {
        activeAttackers = Math.max(0, activeAttackers - 1);
        activeGrabbers = Math.max(0, activeGrabbers - 1);
        this.setEnemyState(enemy, ai, "recover", 0.35);
        continue;
      }

      if (ai.stun > 0) {
        if (!ai.flyer) {
          const bounds = this.enemyLeashBounds(enemy, ai, enemy.body.blocked.down || enemy.body.touching.down);
          if (enemy.x < bounds.minX) { enemy.x = bounds.minX; enemy.body.setVelocityX(Math.abs(enemy.body.velocity.x) * 0.2); }
          if (enemy.x > bounds.maxX) { enemy.x = bounds.maxX; enemy.body.setVelocityX(-Math.abs(enemy.body.velocity.x) * 0.2); }
        }
        enemy.setScale(ai.baseScale * 0.92, ai.baseScale * 1.08);
        continue;
      }

      // FLYERS: hover at range, telegraph glow, fire aimed spit/energy bolt (or short burst), then reposition. Never bite or grab!
      if (ai.flyer) {
        const dirToPlayer = px < enemy.x ? -1 : 1;
        this.setEnemyFacing(enemy, ai, dirToPlayer, 36);
        const flyMinX = ai.minX - 180;
        const flyMaxX = ai.maxX + 180;
        const flyMaxY = this.levelData.groundY - 115;

        // Soft separation from other flyers
        let sepX = 0, sepY = 0;
        for (const other of enemies) {
          if (other === enemy || !other.active || !other.body) continue;
          const oai = other.getData("ai");
          if (!oai?.flyer) continue;
          const d = Phaser.Math.Distance.Between(enemy.x, enemy.y, other.x, other.y);
          if (d > 1 && d < 68) {
            const push = (68 - d) / 68;
            sepX += ((enemy.x - other.x) / d) * push * 90;
            sepY += ((enemy.y - other.y) / d) * push * 60;
          }
        }

        if (ai.state === "windup") {
          ai.stateTimer -= dt;
          enemy.body.setVelocity(enemy.body.velocity.x * 0.85, -10);
          enemy.setTint(0xff99cc);
          const charge = 1 + Math.sin(this.elapsed * 28) * 0.06;
          enemy.setScale(ai.baseScale * charge, ai.baseScale * (2 - charge));
          if (ai.stateTimer <= 0) {
            enemy.clearTint();
            const sx = enemy.x + ai.dir * 18;
            const sy = enemy.y - 44;
            const tx = px;
            const ty = py - 56;
            const shotSpeed = 290 + (this.levelData.act - 1) * 20;
            if (dist < 540 && this.hasLineOfSight(sx, sy, tx, ty)) {
              this.fireEnemyOrb(sx, sy, tx, ty, shotSpeed, ai.dmg);
              if (this.levelData.act >= 3) {
                this.combatDelayedCall(220, () => {
                  if (!enemy.active || !enemy.body || this.isGameOver || this.isLevelComplete) return;
                  const fdir = this.player.x < enemy.x ? -1 : 1;
                  this.fireEnemyOrb(enemy.x + fdir * 18, enemy.y - 44, this.player.x, this.player.y - 54, shotSpeed + 15, ai.dmg);
                }, "enemy");
              }
              this.burstParticles(sx, sy, 0xff5599, 7);
            }
            this.setEnemyState(enemy, ai, "reposition", 0.85);
            ai.reposDir = (Math.random() < 0.5 ? -1 : 1);
            ai.attackCd = 2.2 + Math.random() * 0.9;
          }
          continue;
        }

        if (ai.state === "reposition") {
          ai.stateTimer -= dt;
          const desiredX = Phaser.Math.Clamp(px - ai.dir * 260 + (ai.reposDir || 1) * 85, flyMinX, flyMaxX);
          const desiredY = Math.max(115, Math.min(flyMaxY, py - 165));
          enemy.body.setVelocity(
            Phaser.Math.Clamp((desiredX - enemy.x) * 2.4 + sepX, -ai.speed * 1.25, ai.speed * 1.25),
            Phaser.Math.Clamp((desiredY - enemy.y) * 2.4 + sepY, -150, 150)
          );
          enemy.setRotation(Phaser.Math.Clamp(enemy.body.velocity.x / 780, -0.2, 0.2));
          if (ai.stateTimer <= 0) this.setEnemyState(enemy, ai, "patrol", 0);
          continue;
        }

        // Maintain comfortable ranged hover distance (220-340px) within leash
        const standoffX = Phaser.Math.Clamp(px - dirToPlayer * 265 + Math.sin(this.elapsed * 1.6 + ai.bobPhase) * 55, flyMinX, flyMaxX);
        const patrolX = Phaser.Math.Clamp((ai.minX + ai.maxX) * 0.5 + Math.sin(this.elapsed * 1.4 + ai.bobPhase) * 120, flyMinX, flyMaxX);
        const targetX = dist < 500 ? standoffX : patrolX;
        const targetY = dist < 460
          ? Math.max(115, Math.min(flyMaxY, py - 155 + Math.sin(this.elapsed * 2.4 + ai.bobPhase) * 20))
          : Math.max(115, Math.min(flyMaxY, ai.homeY + Math.sin(this.elapsed * 2.4 + ai.bobPhase) * 24));
        enemy.body.setVelocity(
          Phaser.Math.Clamp((targetX - enemy.x) * 2.0 + sepX, -ai.speed * 1.1, ai.speed * 1.1),
          Phaser.Math.Clamp((targetY - enemy.y) * 2.3 + sepY, -135, 135)
        );
        if (enemy.x < flyMinX) { enemy.x = flyMinX; if (enemy.body.velocity.x < 0) enemy.body.setVelocityX(0); }
        if (enemy.x > flyMaxX) { enemy.x = flyMaxX; if (enemy.body.velocity.x > 0) enemy.body.setVelocityX(0); }
        if (enemy.y > flyMaxY + 25) { enemy.y = flyMaxY + 25; if (enemy.body.velocity.y > 0) enemy.body.setVelocityY(0); }

        const pulse = Math.sin(this.elapsed * 6 + ai.bobPhase) * 0.04;
        enemy.setScale(ai.baseScale * (1 + pulse), ai.baseScale * (1 - pulse));
        enemy.setRotation(Phaser.Math.Clamp(enemy.body.velocity.x / 780, -0.2, 0.2));

        if (dist < 460 && ai.attackCd <= 0 && activeAttackers < 2 && this.enemyAttackGlobalCd <= 0 && this.hasLineOfSight(enemy.x, enemy.y - 44, px, py - 56)) {
          this.setEnemyState(enemy, ai, "windup", 0.42);
          activeAttackers++;
          this.enemyAttackGlobalCd = 0.22;
          const warn = this.add.circle(enemy.x + ai.dir * 16, enemy.y - 44, 13, 0xff4488, 0.85)
            .setDepth(14).setBlendMode("ADD");
          this.tweens.add({ targets: warn, scale: 1.9, alpha: 0, duration: 400, onComplete: () => warn.destroy() });
          continue;
        }
        continue;
      }

      // GROUND & PLATFORM ENEMIES: patrol -> alert -> approach -> windup -> bite/grab -> recover
      const onFloor = enemy.body.blocked.down || enemy.body.touching.down;
      const bounds = this.enemyLeashBounds(enemy, ai, onFloor);
      if (enemy.x < bounds.minX) {
        enemy.x = bounds.minX;
        if (enemy.body.velocity.x < 0) enemy.body.setVelocityX(0);
        if (onFloor && ai.dir < 0 && ai.turnCd <= 0) { ai.dir = 1; ai.turnCd = 0.36; enemy.setFlipX(false); }
      } else if (enemy.x > bounds.maxX) {
        enemy.x = bounds.maxX;
        if (enemy.body.velocity.x > 0) enemy.body.setVelocityX(0);
        if (onFloor && ai.dir > 0 && ai.turnCd <= 0) { ai.dir = -1; ai.turnCd = 0.36; enemy.setFlipX(true); }
      }

      const dx = Math.abs(px - enemy.x);
      const dy = Math.abs(py - enemy.y);
      const sameBand = dy < 96;
      const dirToPlayer = px < enemy.x ? -1 : 1;
      const canGrab = (ai.key === "grunt_1" || ai.key === "grunt_3" || ai.key === "grunt_4");
      const canBite = (ai.key === "creature_1" || ai.key === "creature_3" || ai.key === "grunt_1" || ai.key === "grunt_3");

      if (ai.state === "alert") {
        ai.stateTimer -= dt;
        enemy.body.setVelocityX(0);
        this.setEnemyFacing(enemy, ai, dirToPlayer, 32);
        enemy.setScale(ai.baseScale * 0.94, ai.baseScale * 1.08);
        if (ai.stateTimer <= 0) {
          this.setEnemyState(enemy, ai, "approach", 0);
        }
        continue;
      }

      if (ai.state === "windup") {
        ai.stateTimer -= dt;
        enemy.body.setVelocityX(0);
        this.setEnemyFacing(enemy, ai, dirToPlayer, 32);
        enemy.setTint(ai.attackKind === "grab" ? 0xff6688 : 0xffcc66);
        enemy.setScale(ai.baseScale * 1.12, ai.baseScale * 0.88);
        // Cancel windup cleanly if player escaped out of range or onto another tier
        if (dx > 165 || dy > 90) {
          activeAttackers = Math.max(0, activeAttackers - 1);
          if (ai.attackKind === "grab") activeGrabbers = Math.max(0, activeGrabbers - 1);
          this.setEnemyState(enemy, ai, "approach", 0);
          continue;
        }
        if (ai.stateTimer <= 0) {
          enemy.clearTint();
          const kind = ai.attackKind || "bite";
          this.setEnemyState(enemy, ai, "attack", kind === "grab" ? 0.24 : 0.28);
          ai.attackKind = kind;
          ai.biteDone = false;
          const lungeSpeed = kind === "grab" ? 265 : 310;
          const canMoveDir = !((ai.dir < 0 && enemy.x <= bounds.minX + 12) || (ai.dir > 0 && enemy.x >= bounds.maxX - 12));
          enemy.body.setVelocityX(canMoveDir ? ai.dir * lungeSpeed : 0);
          if (onFloor && kind === "bite" && canMoveDir) enemy.body.setVelocityY(-130);
          ai.squash = 0.6;
        }
        continue;
      }

      if (ai.state === "attack") {
        ai.stateTimer -= dt;
        enemy.setScale(ai.baseScale * 1.15, ai.baseScale * 0.88);
        if (enemy.x <= bounds.minX + 8 && enemy.body.velocity.x < 0) enemy.body.setVelocityX(0);
        if (enemy.x >= bounds.maxX - 8 && enemy.body.velocity.x > 0) enemy.body.setVelocityX(0);
        if (dx > 180 || dy > 95) {
          this.setEnemyState(enemy, ai, "recover", 0.35);
          ai.attackCd = 1.1 + Math.random() * 0.5;
          enemy.body.setVelocityX(0);
          continue;
        }

        if (ai.attackKind === "bite" && !ai.biteDone && ai.stateTimer < 0.19) {
          ai.biteDone = true;
          if (dx < 130 && dy < 85) {
            this.triggerBiteFx(enemy.x, enemy.y - 46, ai.dir, ai.key.startsWith("creature") ? 1.05 : 0.85);
            if (dx < 86 && dy < 68) {
              this.damagePlayer(ai.dmg + 4, ai.dir);
            }
          }
        } else if (ai.attackKind === "grab" && !ai.biteDone && dx < 68 && dy < 64) {
          ai.biteDone = true;
          if (this.startPlayerGrab(enemy, { duration: 2.1, dotDmg: Math.max(5, Math.round(ai.dmg * 0.38)), needed: 4 })) {
            ai.grabCd = 5.5;
            continue;
          }
        }

        if (ai.stateTimer <= 0) {
          this.setEnemyState(enemy, ai, "recover", 0.55);
          ai.attackCd = 1.3 + Math.random() * 0.65;
          enemy.body.setVelocityX(enemy.body.velocity.x * 0.2);
        }
        continue;
      }

      if (ai.state === "recover") {
        ai.stateTimer -= dt;
        enemy.body.setVelocityX(enemy.body.velocity.x * 0.85);
        enemy.setScale(ai.baseScale, ai.baseScale);
        if (ai.stateTimer <= 0) this.setEnemyState(enemy, ai, "approach", 0);
        continue;
      }

      if ((ai.alertCd || 0) > 0) ai.alertCd = Math.max(0, ai.alertCd - dt);

      // Aggro & de-aggro transitions with hysteresis so player jumps don't cause state jitter
      if (ai.state === "patrol" && dist < 400 && sameBand) {
        ai.loseAggroTimer = 0;
        if ((ai.alertCd || 0) <= 0) {
          ai.alertCd = 2.2;
          this.setEnemyState(enemy, ai, "alert", 0.24);
          this.setEnemyFacing(enemy, ai, dirToPlayer, 0);
          const mark = this.add.text(enemy.x, enemy.y - enemy.displayHeight - 10, "!", {
            fontFamily: "'Cinzel', Georgia, serif", fontSize: "20px", fontStyle: "bold", color: "#ff3b5c", stroke: "#000000", strokeThickness: 4,
          }).setOrigin(0.5).setDepth(14);
          ai.alertMark = mark;
          this.tweens.add({ targets: mark, y: mark.y - 14, alpha: 0, duration: 360, onComplete: () => { if (mark.active) mark.destroy(); } });
          continue;
        } else {
          this.setEnemyState(enemy, ai, "approach", 0);
        }
      }

      if (ai.state === "approach") {
        if (dist > 540 || dy > 165) {
          ai.loseAggroTimer = (ai.loseAggroTimer || 0) + dt;
          if (ai.loseAggroTimer > 0.65) {
            ai.loseAggroTimer = 0;
            this.setEnemyState(enemy, ai, "patrol", 0);
          }
        } else {
          ai.loseAggroTimer = 0;
        }
      }

      if (ai.state === "approach" && sameBand) {
        this.setEnemyFacing(enemy, ai, dirToPlayer, 34);
        const tokenAvail = activeAttackers < 2 && this.enemyAttackGlobalCd <= 0;
        if (onFloor && ai.attackCd <= 0 && tokenAvail && dx < 126 && dy < 72) {
          const canDoGrab = canGrab && dx < 92 && dy < 64 && ai.grabCd <= 0 && activeGrabbers === 0
            && !this.grabState && this.playerStats.grabImmuneTimer <= 0 && Math.random() < 0.45;
          if (canDoGrab) {
            this.setEnemyState(enemy, ai, "windup", 0.36);
            ai.attackKind = "grab";
            activeAttackers++;
            activeGrabbers++;
            this.enemyAttackGlobalCd = 0.25;
            const ring = this.add.image(enemy.x + ai.dir * 18, enemy.y - 54, "fx_grab_claw")
              .setDepth(14).setScale(0.55).setAlpha(0.9).setBlendMode("ADD");
            this.tweens.add({ targets: ring, scale: 1.15, alpha: 0, duration: 350, onComplete: () => ring.destroy() });
            continue;
          } else if (canBite && dx < 122) {
            this.setEnemyState(enemy, ai, "windup", 0.3);
            ai.attackKind = "bite";
            activeAttackers++;
            this.enemyAttackGlobalCd = 0.22;
            continue;
          }
        }
      }

      // Horizontal separation from nearby grounded enemies on the same tier
      let sepVx = 0;
      for (const other of enemies) {
        if (other === enemy || !other.active || !other.body) continue;
        const oai = other.getData("ai");
        if (!oai || oai.flyer) continue;
        if (Math.abs(other.y - enemy.y) > 46) continue;
        const gap = enemy.x - other.x;
        const ad = Math.abs(gap);
        if (ad < 48) {
          const sign = ad < 1 ? (enemy.x <= px ? -1 : 1) : Math.sign(gap);
          sepVx += sign * ((48 - ad) / 48) * 145;
        }
      }

      const desiredSpeed = ai.state === "approach" ? ai.speed * 1.12 : ai.speed * 0.72;
      const atLeftEdge = enemy.x <= bounds.minX + 6 && ai.dir < 0;
      const atRightEdge = enemy.x >= bounds.maxX - 6 && ai.dir > 0;
      if (atLeftEdge || atRightEdge) {
        enemy.body.setVelocityX(Phaser.Math.Clamp(sepVx, -80, 80));
        if (ai.state === "patrol" && ai.turnCd <= 0) {
          ai.dir *= -1;
          ai.turnCd = 0.36;
          enemy.setFlipX(ai.dir < 0);
        }
      } else {
        const targetVx = ai.dir * desiredSpeed + sepVx;
        enemy.body.setVelocityX(Phaser.Math.Linear(enemy.body.velocity.x, Phaser.Math.Clamp(targetVx, -ai.speed * 1.35, ai.speed * 1.35), 0.18));
      }
      enemy.setFlipX(ai.dir < 0);

      const moving = Math.abs(enemy.body.velocity.x) > 15;
      const bob = moving ? Math.sin(this.elapsed * 10 + ai.bobPhase) * 0.045 : Math.sin(this.elapsed * 3.5 + ai.bobPhase) * 0.02;
      enemy.setScale(ai.baseScale * (1 + bob), ai.baseScale * (1 - bob));
      enemy.setRotation(moving ? ai.dir * 0.05 : 0);

      if (ai.animated) {
        const animKey = ai.key + "_walk";
        if (moving) {
          if (enemy.anims.currentAnim?.key !== animKey || !enemy.anims.isPlaying) {
            enemy.play(animKey, true);
          }
          enemy.anims.timeScale = ai.state === "approach" ? 1.25 : 0.9;
        } else {
          enemy.anims.pause();
        }
      }

      ai.shootCd -= dt;
      if (ai.ranged && dist > 95 && dist < 440 && sameBand && ai.shootCd <= 0 && activeAttackers < 2
          && this.hasLineOfSight(enemy.x, enemy.y - 68, px, py - 56)) {
        this.setEnemyFacing(enemy, ai, dirToPlayer, 0);
        ai.shootCd = 2.2 + Math.random() * 1.0;
        this.fireEnemyOrb(enemy.x + ai.dir * 24, enemy.y - 68, px, py - 56, 305, ai.dmg);
      }
    }

    // Soft pairwise separation for grounded enemies so they never stack into one blob
    const grounded = enemies.filter((e) => e && e.active && e.body && e.getData("ai") && !e.getData("ai").flyer);
    const minSep = 46;
    for (let i = 0; i < grounded.length; i++) {
      const a = grounded[i];
      const aai = a.getData("ai");
      if (this.grabState && this.grabState.holder === a) continue;
      for (let j = i + 1; j < grounded.length; j++) {
        const b = grounded[j];
        const bai = b.getData("ai");
        if (this.grabState && this.grabState.holder === b) continue;
        if (Math.abs(a.y - b.y) > 42) continue;
        const diff = b.x - a.x;
        const ad = Math.abs(diff);
        if (ad < minSep) {
          const push = Math.min(12, (minSep - ad) * 0.65);
          const dir = ad < 0.5 ? (i % 2 === 0 ? 1 : -1) : Math.sign(diff);
          const ab = this.enemyLeashBounds(a, aai, a.body.blocked.down || a.body.touching.down);
          const bb = this.enemyLeashBounds(b, bai, b.body.blocked.down || b.body.touching.down);
          let nxA = Phaser.Math.Clamp(a.x - dir * push, ab.minX, ab.maxX);
          let nxB = Phaser.Math.Clamp(b.x + dir * push, bb.minX, bb.maxX);
          const movedA = Math.abs(nxA - a.x);
          const movedB = Math.abs(nxB - b.x);
          if (movedA < push * 0.5) nxB = Phaser.Math.Clamp(b.x + dir * (push * 2 - movedA), bb.minX, bb.maxX);
          else if (movedB < push * 0.5) nxA = Phaser.Math.Clamp(a.x - dir * (push * 2 - movedB), ab.minX, ab.maxX);
          a.x = nxA;
          b.x = nxB;
          if (a.body) {
            a.body.x = a.x - a.body.halfWidth;
            if (Math.sign(a.body.velocity.x) === dir) a.body.setVelocityX(0);
          }
          if (b.body) {
            b.body.x = b.x - b.body.halfWidth;
            if (Math.sign(b.body.velocity.x) === -dir) b.body.setVelocityX(0);
          }
        }
      }
    }
  }

  fireEnemyOrb(x, y, tx, ty, speed, dmg, texture = "fx_enemy_orb") {
    const angle = Phaser.Math.Angle.Between(x, y, tx, ty);
    const shot = this.enemyShots.create(x, y, texture);
    shot.setDepth(11);
    shot.setBlendMode("ADD");
    shot.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed);
    shot.setData("dmg", dmg);
    shot.setData("born", this.elapsed);
    if (texture === "fx_boss_wave") {
      shot.setFlipX(Math.cos(angle) < 0);
    }
    return shot;
  }


  arenaCameraBounds() {
    const left = this.levelData.arenaStart - 48;
    const right = this.levelData.length + 24;
    return { left, right, width: right - left, mid: (left + right) / 2 };
  }

  lockBossArenaCamera() {
    this.bossCameraLocked = true;
    this.updateBossCamera();
  }

  unlockBossArenaCamera() {
    if (!this.bossCameraLocked) return;
    this.bossCameraLocked = false;
    const cam = this.cameras.main;
    this.applyCameraLayout(this.scale.width, this.scale.height);
    cam.startFollow(this.player, true, 0.12, 0.12);
    cam.setDeadzone(110, 65);
  }

  updateBossCamera() {
    if (!this.bossTriggered || this.bossDefeated || !this.levelData.boss) return;
    const cam = this.cameras.main;
    const arena = this.arenaCameraBounds();
    const viewW = cam.width / cam.zoom;
    const isPortrait = this.scale.height > this.scale.width;
    const top = isPortrait ? -220 : 0;
    const height = isPortrait ? 1140 : 720;

    // Drop the side padding when that is what keeps the whole arena on screen.
    const tightLeft = this.levelData.arenaStart;
    const tightRight = this.levelData.length;
    const tightW = tightRight - tightLeft;
    if (viewW >= arena.width || viewW >= tightW) {
      // Whole arena fits: hold the camera on the arena so the boss cannot leave the screen.
      const left = viewW >= arena.width ? arena.left : tightLeft;
      const width = viewW >= arena.width ? arena.width : tightW;
      cam.stopFollow();
      cam.setBounds(left, top, width, height);
      cam.centerOnX(left + width / 2);
    } else {
      // View is narrower than the arena: frame the midpoint between Zaryn and the boss,
      // clamped to the arena, so both stay on screen while they are within view width.
      cam.stopFollow();
      cam.setBounds(arena.left, top, arena.width, height);
      const boss = this.bossEntity;
      const focusX = boss && boss.active ? (this.player.x + boss.x) / 2 : this.player.x;
      cam.centerOnX(Phaser.Math.Clamp(focusX, arena.left + viewW / 2, arena.right - viewW / 2));
    }
  }

  updateBossIndicator() {
    const boss = this.bossEntity;
    const show = !!(this.bossTriggered && !this.bossDefeated && boss && boss.active);
    if (!show) {
      if (this.bossIndicator) this.bossIndicator.setVisible(false);
      return;
    }
    if (!this.bossIndicator) {
      const g = this.add.graphics().setScrollFactor(0).setDepth(40);
      g.fillStyle(0xff3355, 0.95);
      g.fillTriangle(0, -16, 22, 0, 0, 16);
      g.lineStyle(2, 0xffe0e6, 0.9);
      g.strokeTriangle(0, -16, 22, 0, 0, 16);
      this.bossIndicator = g;
    }
    const cam = this.cameras.main;
    const view = cam.worldView;
    const margin = 36;
    const offLeft = boss.x < view.x + margin;
    const offRight = boss.x > view.x + view.width - margin;
    if (!offLeft && !offRight) {
      this.bossIndicator.setVisible(false);
      return;
    }
    const zoom = cam.zoom || 1;
    const screenX = offLeft ? 28 : cam.width - 28;
    const screenY = Phaser.Math.Clamp((boss.y - boss.displayHeight * 0.55 - view.y) * zoom, 70, cam.height - 70);
    this.bossIndicator.setVisible(true);
    this.bossIndicator.setPosition(screenX, screenY);
    this.bossIndicator.setScale(offLeft ? -1 : 1, 1);
  }

  updateBossTrigger() {
    if (!this.levelData.boss || this.bossTriggered) return;
    if (this.player.x >= this.levelData.arenaStart + 80) {
      this.bossTriggered = true;
      this.spawnBoss();
    }
  }

  spawnBoss() {
    const b = this.levelData.boss;
    const spawnX = this.levelData.length - 230;
    const spawnY = b.type === "maw" ? this.levelData.groundY - 210 : this.levelData.groundY;

    const boss = this.physics.add.sprite(spawnX, spawnY, b.key);
    boss.setOrigin(0.5, 1);
    boss.setScale(b.scale);
    boss.setFlipX(true);
    boss.setDepth(9);
    boss.setCollideWorldBounds(true);

    const bw = boss.width * 0.52;
    const bh = boss.height * 0.84;
    boss.body.setSize(bw, bh);
    // Exact bottom flush on groundY (0px floating gap)
    boss.body.setOffset((boss.width - bw) / 2, boss.height - bh);

    if (b.type === "maw") {
      boss.body.setAllowGravity(false);
    }

    this.bossShadow = this.add.image(spawnX, this.levelData.groundY + 2, "fx_shadow")
      .setDepth(4).setScale(b.type === "leviathan" ? 1.5 : 1.15, 0.95).setAlpha(0.72);

    this.physics.add.collider(boss, this.groundGroup);
    this.physics.add.overlap(this.player, boss, () => {
      if (!boss.active || this.grabState) return;
      this.damagePlayer(20, this.player.x < boss.x ? -1 : 1);
    });
    // Phaser passes the lone sprite first when a group overlaps a sprite, so the
    // boss arrives as the first argument here. Resolve the bolt explicitly;
    // destroying the first argument deleted the boss mid-fight.
    this.physics.add.overlap(this.playerBolts, boss, (first, second) => {
      const bolt = first === boss ? second : first;
      if (!bolt || !bolt.active || !boss.active) return;
      const hitSet = bolt.getData("hitSet");
      if (hitSet && hitSet.has(boss)) return;
      if (hitSet) hitSet.add(boss);
      this.damageBoss(getBoltDamage(this.weaponId, this.weaponTier, 42), bolt.body.velocity.x >= 0 ? 1 : -1, 0.7);
      this.burstParticles(bolt.x, bolt.y, getWeapon(this.weaponId).boltTint, 12);
      bolt.destroy();
    });

    boss.setData("boss", {
      ...b,
      maxHp: b.hp,
      phase: 1,
      actionTimer: 1.35,
      recoverTimer: 0,
      hitFlash: 0,
      enraged: false,
      windup: 0,
      pending: null,
      telegraph: null,
      facing: -1,
      turnEase: 1.0,
      hoverSweep: 0,
      mawDive: null,
      burrowTimer: 0,
      lastAttack: null,
      secondLastAttack: null,
      grabCd: 1.5,
      summonCd: 2.0,
      cornerTime: 0,
      escapeDir: 0,
    });

    this.bossEntity = boss;
    {
      const rig = rigForEnemy(this, b.key);
      if (rig) attachPuppet(this, boss, rig, { boss: true });
    }
    this.lockBossArenaCamera();
    sfx.bossRoar();
    this.cameras.main.shake(320, 0.008);
    this.showBanner(b.name, b.subtitle);
    this.emitHud();
  }

  combatDelayedCall(delay, callback, tag = null) {
    const item = {
      remaining: Math.max(0, delay / 1000),
      serial: this.respawnSerial,
      tag,
      callback,
    };
    this.combatQueue.push(item);
    return item;
  }

  clearCombatQueue(tag = null) {
    if (!this.combatQueue) return;
    if (!tag) this.combatQueue.length = 0;
    else this.combatQueue = this.combatQueue.filter((item) => item.tag !== tag);
  }

  updateCombatQueue(dt) {
    if (!this.combatQueue || this.combatQueue.length === 0) return;
    const due = [];
    const keep = [];
    for (const item of this.combatQueue) {
      if (item.serial !== this.respawnSerial) continue;
      item.remaining -= dt;
      if (item.remaining <= 0) due.push(item);
      else keep.push(item);
    }
    this.combatQueue = keep;
    for (const item of due) {
      if (this.isPaused || this.isGameOver || this.isLevelComplete) break;
      if (item.serial !== this.respawnSerial) continue;
      item.callback();
    }
  }

  pickBossAttack(boss, st, px, py, minX, maxX) {
    const dist = Math.abs(px - boss.x);
    const dy = Math.abs(py - boss.y);
    const canGrab = dist < 210 && dy < 110 && !this.grabState
      && this.playerStats.grabImmuneTimer <= 0
      && !(this.respawnGraceTimer > 0)
      && (st.grabCd || 0) <= 0;

    let candidates = [];
    if (st.type === "leviathan") {
      candidates = [
        { name: "grab", w: canGrab ? 2.8 : 0 },
        { name: "leap", w: dist > 180 ? 2.4 : 1.4 },
        { name: "burrow", w: dist > 200 ? 2.2 : 1.5 },
      ];
    } else if (st.type === "maw") {
      candidates = [
        { name: "dive", w: dist < 380 ? 1.9 : 2.3 },
        { name: "volley", w: 2.2 },
        { name: "burst", w: dist < 320 ? 2.4 : 1.5 },
      ];
    } else if (st.type === "general") {
      candidates = [
        { name: "combo", w: dist < 220 ? 2.8 : 0.8 },
        { name: "dash", w: dist > 170 ? 2.7 : 1.3 },
        { name: "grab", w: canGrab ? 2.4 : 0 },
      ];
    } else if (st.type === "princess") {
      candidates = [
        { name: "blink", w: dist > 200 ? 2.6 : 1.6 },
        { name: "fan", w: dist > 150 ? 2.5 : 1.5 },
        { name: "grab", w: canGrab ? 2.3 : 0 },
      ];
    } else if (st.type === "queen") {
      this.bossSummons = (this.bossSummons || []).filter((m) => m && m.active);
      const maxSummons = st.enraged ? 2 : 1;
      const canSummon = this.bossSummons.length < maxSummons && (st.summonCd || 0) <= 0;
      candidates = [
        { name: "sweep", w: 2.1 },
        { name: "summon", w: canSummon ? 1.9 : 0 },
        { name: "fan", w: 2.3 },
        { name: "grab", w: canGrab ? 2.2 : 0 },
      ];
    } else if (st.type === "king") {
      candidates = [
        { name: "cleave", w: dist < 250 ? 2.6 : 1.3 },
        { name: "slam", w: dist > 180 ? 2.5 : 1.8 },
        { name: "grab", w: canGrab ? 2.3 : 0 },
      ];
    } else {
      return "default";
    }

    const weighted = candidates.map((c) => {
      let w = c.w;
      if (w > 0 && c.name === st.lastAttack) {
        w = (st.lastAttack === st.secondLastAttack) ? 0 : w * 0.12;
      }
      return { name: c.name, w };
    });

    const total = weighted.reduce((sum, c) => sum + c.w, 0);
    if (total <= 0) {
      const fb = candidates.find((c) => c.w > 0) || candidates[0];
      st.secondLastAttack = st.lastAttack;
      st.lastAttack = fb.name;
      return fb.name;
    }

    let r = Math.random() * total;
    for (const c of weighted) {
      r -= c.w;
      if (r <= 0) {
        st.secondLastAttack = st.lastAttack;
        st.lastAttack = c.name;
        return c.name;
      }
    }
    const last = weighted.find((c) => c.w > 0) || candidates[0];
    st.secondLastAttack = st.lastAttack;
    st.lastAttack = last.name;
    return last.name;
  }

  updateBoss(dt) {
    if (!this.bossEntity || !this.bossEntity.active || !this.bossEntity.body) return;
    if (this.respawnGraceTimer > 0) {
      const boss = this.bossEntity;
      const bs = boss.getData("boss");
      boss.body.setVelocityX(0);
      if (bs.type === "maw") boss.body.setVelocityY(0);
      return;
    }
    const boss = this.bossEntity;
    const st = boss.getData("boss");

    if (st.hitFlash > 0) {
      st.hitFlash -= dt;
      if (st.hitFlash <= 0) {
        boss.setTint(st.enraged ? 0xff99a8 : 0xffffff);
        if (!st.enraged) boss.clearTint();
      }
    }

    if (!st.enraged && st.hp <= st.maxHp * 0.5) {
      st.enraged = true;
      st.phase = 2;
      sfx.bossRoar();
      this.cameras.main.shake(260, 0.01);
      this.burstParticles(boss.x, boss.y - 100, 0xff1a35, 28);
      this.showToast(st.name + " ENRAGES — PHASE II!");
    }

    const px = this.player.x;
    const py = this.player.y;
    const dir = px < boss.x ? -1 : 1;
    // Turn only when the player is clearly on the other side, so a boss standing
    // next to Zaryn does not flicker back and forth.
    if ((st.grabCd || 0) > 0) st.grabCd = Math.max(0, st.grabCd - dt);
    if ((st.summonCd || 0) > 0) st.summonCd = Math.max(0, st.summonCd - dt);

    if (dir !== st.facing && st.windup <= 0 && !st.mawDive && (st.turnTimer || 0) <= 0 && Math.abs(px - boss.x) > 36) {
      st.facing = dir;
      st.turnEase = 0.7;
      st.turnTimer = 0.32;
      boss.setFlipX(dir < 0);
    }
    if (st.turnTimer > 0) {
      st.turnTimer -= dt;
      if (st.turnTimer <= 0 && st.pendingTurn) { st.facing = st.pendingTurn; st.pendingTurn = 0; }
    }
    st.turnEase = Phaser.Math.Linear(st.turnEase, 1.0, Math.min(1, dt * 14));

    const minX = this.levelData.arenaStart + 70;
    const maxX = this.levelData.length - 110;
    if (boss.x < minX) { boss.x = minX; if (boss.body.velocity.x < 0) boss.body.setVelocityX(0); }
    if (boss.x > maxX) { boss.x = maxX; if (boss.body.velocity.x > 0) boss.body.setVelocityX(0); }
    if (boss.y > this.levelData.groundY + 40) {
      boss.setPosition(Phaser.Math.Clamp(boss.x, minX, maxX), this.levelData.groundY);
      boss.body.setVelocity(0, 0);
    }

    if (st.mawDive) {
      const md = st.mawDive;
      md.t += dt * (st.enraged ? 1.55 : 1.3);
      const p = Math.min(1, md.t);
      const arch = Math.sin(p * Math.PI);
      const e = p * p * (3 - 2 * p);
      const nx = Phaser.Math.Linear(md.sx, md.tx, e);
      const ny = Phaser.Math.Linear(md.sy, this.levelData.groundY - 220, e) + Math.sin(e * Math.PI) * (this.levelData.groundY - 36 - md.sy);
      // Drive toward the arc point gently so the dive accelerates and pulls up smoothly.
      boss.body.setVelocity((nx - boss.x) * 9, (ny - boss.y) * 9);
      const diveRot = dir * (0.2 - e * 0.4);
      boss.setRotation(Phaser.Math.Linear(boss.rotation, diveRot, 0.25));
      if (!md.bit && p >= 0.46 && p <= 0.6) {
        md.bit = true;
        // Maw is a flyer: swoop pass + ranged spit bolt, NO bite
        this.fireEnemyOrb(boss.x, boss.y - 45, px, py - 56, 360, 18);
        if (Phaser.Math.Distance.Between(boss.x, boss.y - 45, px, py - 60) < 110) {
          this.damagePlayer(20, dir);
        }
      }
      if (p >= 1) {
        st.mawDive = null;
        boss.setRotation(0);
        st.recoverTimer = st.enraged ? 0.45 : 0.7;
      }
      return;
    }

    // Eased locomotion: velocity approaches its target with limited acceleration,
    // so bosses start, stop and reverse like a body with weight.
    const accelTo = (target, accel) => {
      const v = boss.body.velocity.x;
      const step = accel * dt;
      boss.body.setVelocityX(Math.abs(target - v) <= step ? target : v + Math.sign(target - v) * step);
    };
    const grounded = st.type !== "maw";
    if (grounded) boss.setRotation(0);

    if (st.hoverSweep > 0) {
      st.hoverSweep -= dt;
      const hoverY = this.levelData.groundY - 70 + Math.sin(this.elapsed * 2.6) * 8;
      boss.body.setAllowGravity(false);
      accelTo(st.sweepDir * (st.enraged ? 250 : 200), 520);
      boss.body.setVelocityY((hoverY - boss.y) * 3);
      boss.setRotation(0);
      if (st.hoverSweep <= 0) {
        boss.body.setAllowGravity(true);
        st.recoverTimer = 0.65;
      }
    } else if (st.burrowTimer > 0) {
      st.burrowTimer -= dt;
      boss.setAlpha(0.45);
      accelTo(dir * 230, 420);
      this.spawnDust(boss.x, this.levelData.groundY - 4, 2, 55);
      if (st.burrowTimer <= 0) {
        boss.setAlpha(1);
        boss.body.setVelocity(0, -420);
        this.cameras.main.shake(200, 0.008);
        this.burstParticles(boss.x, this.levelData.groundY - 12, 0xff3b5c, 18);
        this.combatDelayedCall(540, () => {
          if (!boss.active || !boss.body) return;
          this.cameras.main.shake(220, 0.009);
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x - 420, this.levelData.groundY - 40, 390, 20, "fx_boss_wave");
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x + 420, this.levelData.groundY - 40, 390, 20, "fx_boss_wave");
        });
        st.recoverTimer = 0.75;
      }
    } else if (st.recoverTimer > 0) {
      st.recoverTimer -= dt;
      // Settle to a stop; heavy bosses take a little longer.
      accelTo(0, st.type === "king" || st.type === "leviathan" ? 520 : 760);
      if (st.type === "maw") {
        const hoverY = this.levelData.groundY - 215 + Math.sin(this.elapsed * 1.7) * 18;
        boss.body.setVelocityY((hoverY - boss.y) * 1.6);
      }
    } else if (st.type === "maw") {
      // Cruising flight: follow the player loosely, banking into turns, tentacles trailing.
      const center = (minX + maxX) * 0.5;
      const side = px < center ? 1 : -1;
      const hoverX = Phaser.Math.Clamp(px + side * 230 + Math.sin(this.elapsed * 0.55) * 90, minX, maxX);
      const hoverY = this.levelData.groundY - 225 + Math.sin(this.elapsed * 1.5) * 26;
      const want = Phaser.Math.Clamp((hoverX - boss.x) * 1.4, -170, 170);
      accelTo(want, 260);
      boss.body.setVelocityY(Phaser.Math.Linear(boss.body.velocity.y, Phaser.Math.Clamp((hoverY - boss.y) * 1.5, -120, 120), Math.min(1, dt * 3)));
      const bank = Phaser.Math.Clamp(boss.body.velocity.x / 900, -0.16, 0.16);
      boss.setRotation(Phaser.Math.Linear(boss.rotation, bank, Math.min(1, dt * 4)));
    } else {
      const dist = Math.abs(px - boss.x);
      const pace = {
        leviathan: 92, general: 112, princess: 124, queen: 86, king: 84,
      }[st.type] || 100;
      const speed = pace * (st.enraged ? 1.22 : 1);
      // Preferred fighting distance, and a little personal pacing per boss.
      const near = st.type === "queen" ? 230 : st.type === "princess" ? 150 : 135;
      const far = near + (st.type === "leviathan" ? 60 : 45);
      let want = 0;
      if (st.grabReachTimer > 0) st.grabReachTimer = Math.max(0, st.grabReachTimer - dt);
    if (this.grabState && this.grabState.holder === boss) {
      boss.body.setVelocityX(0);
      boss.setFlipX(px < boss.x);
      return;
    }
    if (st.windup > 0) {
        want = 0;
      } else if (dist > far) {
        want = dir * speed;
      } else if (dist < near - 40) {
        // Too close: step or drift back while still facing the player.
        want = -dir * speed * (st.type === "queen" ? 0.7 : 0.55);
      } else if (st.type === "queen" || st.type === "princess") {
        // Circle: drift sideways slowly, reversing every couple of seconds.
        st.circleTimer = (st.circleTimer ?? 1.6) - dt;
        if (st.circleTimer <= 0) { st.circleDir = -(st.circleDir ?? 1); st.circleTimer = 1.8 + Math.random() * 1.2; }
        want = (st.circleDir ?? 1) * speed * 0.38;
      } else if (st.type === "king") {
        // Heavy: advance, then plant and wait.
        st.paceTimer = (st.paceTimer ?? 0) + dt;
        want = (st.paceTimer % 3.2) < 2.0 && dist > near ? dir * speed * 0.8 : 0;
      } else {
        want = dist > near ? dir * speed * 0.6 : 0;
      }
      // Don't get pinned at arena walls: steer back toward arena center instead of freezing.
      if (boss.x <= minX + 42 && want <= 0) want = speed * 0.9;
      else if (boss.x >= maxX - 42 && want >= 0) want = -speed * 0.9;
      const accel = st.type === "king" ? 300 : st.type === "leviathan" ? 340 : st.type === "queen" ? 240 : 460;
      if (st.turnTimer > 0) want = 0;
      accelTo(want, accel);
      // Queen glides: a gentle hover of a couple of pixels, feet still reading as grounded.
      if (st.type === "queen" && boss.body.blocked.down) {
        st.glidePhase = (st.glidePhase ?? 0) + dt * 2.2;
      }
    }

    // No squash-and-stretch pulse: the puppet handles breathing, steps and turns.
    st.turnEase = 1;
    boss.setScale(st.scale, st.scale);

    if (st.windup > 0) {
      st.windup -= dt;
      boss.setTint(st.pending === "grab" ? 0xff6688 : 0xffe08a);
      if (st.telegraph?.active) st.telegraph.setPosition(boss.x, boss.y - boss.displayHeight * 0.72);
      if (st.windup > 0) return;
      boss.clearTint();
      if (st.telegraph) { st.telegraph.destroy(); st.telegraph = null; }
      const pending = st.pending;
      st.pending = null;
      this.executeBossAttack(boss, st, pending, px, py, dir, minX, maxX);
      return;
    }

    if (st.recoverTimer > 0 || st.hoverSweep > 0 || st.burrowTimer > 0) return;

    // Anti-corner escape: if a grounded boss is pinned near an arena wall with player close, break out toward center
    const atCorner = st.type !== "maw" && (boss.x <= minX + 34 || boss.x >= maxX - 34) && Math.abs(px - boss.x) < 280;
    if (atCorner) {
      st.cornerTime = (st.cornerTime || 0) + dt;
    } else {
      st.cornerTime = 0;
    }

    if (st.actionTimer > 5) st.actionTimer = 1.0;
    st.actionTimer -= dt;
    const forceEscape = st.cornerTime >= 1.2;
    if (st.actionTimer > 0 && !forceEscape) return;

    let pending;
    if (forceEscape) {
      st.cornerTime = 0;
      st.escapeDir = boss.x < (minX + maxX) * 0.5 ? 1 : -1;
      const escMap = {
        leviathan: ["burrow", "leap"],
        general: ["dash", "combo"],
        princess: ["blink", "fan"],
        queen: ["sweep", "fan"],
        king: ["slam", "cleave"],
      };
      const opts = escMap[st.type] || [];
      pending = opts.find((m) => m !== st.lastAttack) || this.pickBossAttack(boss, st, px, py, minX, maxX);
      st.secondLastAttack = st.lastAttack;
      st.lastAttack = pending;
    } else {
      st.escapeDir = 0;
      pending = this.pickBossAttack(boss, st, px, py, minX, maxX);
    }

    st.pending = pending;
    st.windup = st.enraged ? 0.38 : 0.52;
    st.actionTimer = 2.5;
    const markColor = pending === "grab" ? 0xff2266 : 0xff3355;
    const mark = this.add.circle(boss.x, boss.y - boss.displayHeight * 0.72, 18, markColor, 0.85).setDepth(14);
    st.telegraph = mark;
    this.tweens.add({ targets: mark, scale: 1.85, alpha: 0.18, duration: st.windup * 1000, yoyo: true });
  }

  executeBossAttack(boss, st, pending, px, py, dir, minX, maxX) {
    if (!boss || !boss.active || !boss.body) return;
    const rate = st.enraged ? 0.74 : 1.0;

    if (st.type === "leviathan") {
      if (pending === "grab" || pending === "bite") {
        st.grabReachTimer = 0.45;
        boss.body.setVelocity(dir * 350, -70);
        this.combatDelayedCall(185, () => {
          if (!boss.active || !boss.body) return;
          if (Math.abs(this.player.x - boss.x) < 134 && Math.abs(this.player.y - boss.y) < 96) {
            const grabbed = this.startPlayerGrab(boss, {
              duration: 1.45,
              dotDmg: 6,
              needed: 4,
              onExpireThrow: () => {
                const throwDir = boss.x < (minX + maxX) / 2 ? 1 : -1;
                const livesBeforeThrow = this.lives;
                this.damagePlayer(18, throwDir, true);
                if (!this.isGameOver && this.lives === livesBeforeThrow && this.respawnGraceTimer <= 0) this.player.body.setVelocity(throwDir * 390, -290);
              },
            });
            if (!grabbed) {
              this.triggerBiteFx(boss.x, boss.y - 68, dir, 1.35);
              this.damagePlayer(20, dir);
            }
          } else {
            this.triggerBiteFx(boss.x, boss.y - 68, dir, 1.15);
          }
        });
        st.recoverTimer = 0.72 * rate;
        st.actionTimer = 1.75 * rate;
      } else if (pending === "burrow") {
        st.burrowTimer = st.enraged ? 0.75 : 0.95;
        st.actionTimer = 2.0 * rate;
      } else {
        boss.body.setVelocity(dir * 200, -520);
        this.combatDelayedCall(620, () => {
          if (!boss.active || !boss.body) return;
          this.cameras.main.shake(200, 0.007);
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x - 400, this.levelData.groundY - 40, 385, 20, "fx_boss_wave");
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x + 400, this.levelData.groundY - 40, 385, 20, "fx_boss_wave");
        });
        st.recoverTimer = 0.7 * rate;
        st.actionTimer = 2.0 * rate;
      }
    } else if (st.type === "maw") {
      if (pending === "dive") {
        st.mawDive = { sx: boss.x, sy: boss.y, tx: Phaser.Math.Clamp(px + dir * 130, minX, maxX), t: 0, bit: false };
        st.actionTimer = 1.85 * rate;
      } else if (pending === "volley") {
        const count = st.enraged ? 4 : 3;
        for (let i = 0; i < count; i++) {
          this.combatDelayedCall(i * 180, () => {
            if (!boss.active || !boss.body) return;
            const spread = (i - (count - 1) / 2) * 28;
            this.fireEnemyOrb(boss.x, boss.y - 56, this.player.x + spread, this.player.y - 54, 370, 18);
          });
        }
        st.recoverTimer = 0.55 * rate;
        st.actionTimer = 1.75 * rate;
      } else {
        const half = st.enraged ? 3 : 2;
        for (let i = -half; i <= half; i++) {
          const a = Phaser.Math.Angle.Between(boss.x, boss.y - 60, px, py - 50) + i * 0.22;
          this.fireEnemyOrb(boss.x, boss.y - 60, boss.x + Math.cos(a) * 200, boss.y - 60 + Math.sin(a) * 200, 345, 18);
        }
        st.recoverTimer = 0.55 * rate;
        st.actionTimer = 1.85 * rate;
      }
    } else if (st.type === "general") {
      if (pending === "combo") {
        const hits = st.enraged ? 3 : 2;
        for (let i = 0; i < hits; i++) {
          this.combatDelayedCall(i * 210, () => {
            if (!boss.active || !boss.body) return;
            const d = this.player.x < boss.x ? -1 : 1;
            boss.body.setVelocityX(d * 230);
            const arc = this.add.image(boss.x + d * 68, boss.y - 108, "fx_slash_greatblade")
              .setFlipX(d < 0).setDepth(13).setBlendMode("ADD").setScale(0.9 + i * 0.14);
            this.tweens.add({ targets: arc, x: arc.x + d * 32, alpha: 0, duration: 170, onComplete: () => arc.destroy() });
            if (Math.abs(this.player.x - boss.x) < 135 && Math.abs(this.player.y - boss.y) < 110) {
              this.damagePlayer(18, d);
            }
            if (i === hits - 1) {
              this.fireEnemyOrb(boss.x + d * 45, boss.y - 98, this.player.x, this.player.y - 55, 445, 22, "fx_boss_wave");
            }
          });
        }
        st.recoverTimer = 0.72 * rate;
        st.actionTimer = 1.95 * rate;
      } else if (pending === "dash") {
        const dashDir = st.escapeDir || dir;
        boss.body.setVelocity(dashDir * 400, -60);
        for (let i = 0; i < 3; i++) {
          this.combatDelayedCall(i * 65, () => {
            if (!boss.active || !boss.body) return;
            const ghost = this.add.image(boss.x, boss.y, boss.texture.key).setOrigin(0.5, 1)
              .setScale(boss.scaleX, boss.scaleY).setFlipX(boss.flipX).setTint(0xff2244).setAlpha(0.45).setDepth(8);
            this.tweens.add({ targets: ghost, alpha: 0, duration: 220, onComplete: () => ghost.destroy() });
          });
        }
        st.recoverTimer = 0.55 * rate;
        st.actionTimer = 1.55 * rate;
      } else {
        // Vexor arm-reach grab lunge: seizes Zaryn, leans in to bite with blood spatter
        st.grabReachTimer = 0.45;
        boss.body.setVelocityX(dir * 320);
        this.combatDelayedCall(180, () => {
          if (!boss.active || !boss.body) return;
          if (Math.abs(this.player.x - boss.x) < 118 && Math.abs(this.player.y - boss.y) < 95) {
            this.startPlayerGrab(boss, {
              duration: 1.25,
              dotDmg: 6,
              needed: 3,
              onExpireThrow: () => {
                const throwDir = boss.x < (minX + maxX) / 2 ? 1 : -1;
                const livesBeforeThrow = this.lives;
                this.damagePlayer(18, throwDir, true);
                if (!this.isGameOver && this.lives === livesBeforeThrow && this.respawnGraceTimer <= 0) this.player.body.setVelocity(throwDir * 440, -340);
                this.cameras.main.shake(220, 0.01);
              },
            });
          }
        });
        st.recoverTimer = 0.8 * rate;
        st.actionTimer = 2.0 * rate;
      }
    } else if (st.type === "princess") {
      if (pending === "blink") {
        this.burstParticles(boss.x, boss.y - 90, 0xff2a55, 16);
        const mid = (minX + maxX) * 0.5;
        let nx = st.escapeDir
          ? Phaser.Math.Clamp(mid + st.escapeDir * 120, minX + 90, maxX - 90)
          : Phaser.Math.Clamp(px + (Math.random() < 0.5 ? 210 : -210), minX, maxX);
        if (Math.abs(nx - px) < 130) nx = Phaser.Math.Clamp(px + (nx >= px ? 190 : -190), minX, maxX);
        const reticle = this.add.circle(nx, this.levelData.groundY - 90, 24, 0xff2a55, 0.45).setDepth(13);
        // Vanish briefly, reappear at the new spot and fade back in cleanly (<0.3s low-alpha).
        this.tweens.killTweensOf(boss);
        this.tweens.add({ targets: boss, alpha: 0.15, duration: 110, ease: "Sine.easeIn" });
        this.tweens.add({ targets: reticle, scale: 0.4, alpha: 0.9, duration: 240, onComplete: () => reticle.destroy() });
        this.combatDelayedCall(170, () => {
          if (!boss.active || !boss.body) return;
          boss.setPosition(nx, this.levelData.groundY);
          boss.setAlpha(0.3);
          this.tweens.add({ targets: boss, alpha: 1, duration: 140, ease: "Sine.easeOut" });
          boss.body.setVelocity(0, 0);
          const d = this.player.x < boss.x ? -1 : 1;
          boss.setFlipX(d < 0);
          this.burstParticles(boss.x, boss.y - 90, 0xff2a55, 16);
          const slash = this.add.image(boss.x + d * 64, boss.y - 102, "fx_slash_daggers")
            .setFlipX(d < 0).setDepth(13).setBlendMode("ADD").setScale(1.35);
          this.tweens.add({ targets: slash, x: slash.x + d * 36, alpha: 0, duration: 180, onComplete: () => slash.destroy() });
          this.fireEnemyOrb(boss.x, boss.y - 100, this.player.x, this.player.y - 60, 425, 20);
        });
        st.recoverTimer = 0.6 * rate;
        st.actionTimer = 1.6 * rate;
      } else if (pending === "fan") {
        boss.body.setVelocityX(-dir * 150);
        const spread = st.enraged ? 2.0 : 1.5;
        for (let i = -spread; i <= spread; i += 1) {
          const a = Phaser.Math.Angle.Between(boss.x, boss.y - 90, px, py - 50) + i * 0.18;
          this.fireEnemyOrb(boss.x, boss.y - 90, boss.x + Math.cos(a) * 200, boss.y - 90 + Math.sin(a) * 200, 395, 18);
        }
        st.recoverTimer = 0.55 * rate;
        st.actionTimer = 1.75 * rate;
      } else {
        // Nyxara arm-reach grab & bite
        st.grabReachTimer = 0.44;
        boss.body.setVelocityX(dir * 370);
        this.combatDelayedCall(185, () => {
          if (!boss.active || !boss.body) return;
          if (Math.abs(this.player.x - boss.x) < 122 && Math.abs(this.player.y - boss.y) < 100) {
            this.startPlayerGrab(boss, {
              duration: 1.4,
              dotDmg: 6,
              needed: 4,
              onExpireThrow: () => {
                const throwDir = boss.x < (minX + maxX) / 2 ? 1 : -1;
                const livesBeforeThrow = this.lives;
                this.damagePlayer(18, throwDir, true);
                if (!this.isGameOver && this.lives === livesBeforeThrow && this.respawnGraceTimer <= 0) this.player.body.setVelocity(throwDir * 420, -310);
              },
            });
          }
        });
        st.recoverTimer = 0.72 * rate;
        st.actionTimer = 1.85 * rate;
      }
    } else if (st.type === "queen") {
      if (pending === "sweep") {
        st.hoverSweep = st.enraged ? 1.55 : 1.3;
        st.sweepDir = boss.x > (minX + maxX) / 2 ? -1 : 1;
        for (let i = 0; i < 4; i++) {
          this.combatDelayedCall(260 + i * 260, () => {
            if (!boss.active || !boss.body) return;
            this.fireEnemyOrb(boss.x, boss.y - 90, boss.x, this.levelData.groundY, 410, 20);
          });
        }
        st.actionTimer = 2.0 * rate;
      } else if (pending === "summon") {
        this.bossSummons = this.bossSummons.filter((m) => m && m.active);
        const toSpawn = Math.min(st.enraged ? 2 : 1, 2 - this.bossSummons.length);
        for (let i = 0; i < toSpawn; i++) {
          const sx = Phaser.Math.Clamp(boss.x + (i === 0 ? -120 : 120), minX + 40, maxX - 40);
          const m = this.enemyGroup.create(sx, this.levelData.groundY - 150, "creature_2", 0);
          m.setOrigin(0.5, 1).setScale(0.75).setDepth(8).setCollideWorldBounds(true);
          m.body.setAllowGravity(false);
          m.body.setSize(64 / 0.75, 76 / 0.75);
          m.body.setOffset((m.width - 64 / 0.75) / 2, m.height - 76 / 0.75);
          m.setData("ai", {
            key: "creature_2", animated: false, hp: 44, maxHp: 44, speed: 155, dmg: 14, score: 80,
            ranged: true, flyer: true, baseScale: 0.75, minX, maxX, homeY: this.levelData.groundY - 165,
            surface: "air", stun: 0, turnCd: 0, dir: -1, shootCd: 1.6, hitFlash: 0, bobPhase: Math.random() * 6,
            state: "patrol", stateTimer: 0, attackKind: null, attackCd: 1.4, grabCd: 9, alertMark: null,
            biteDone: false, diveStartX: sx, diveStartY: this.levelData.groundY - 150, diveTargetX: sx, diveTargetY: this.levelData.groundY - 60, diveProgress: 0, squash: 0, shadow: null,
            stateElapsed: 0, lastSupport: null, isSummon: true, summonAge: 0,
          });
          st.summonCd = st.enraged ? 9.5 : 12.0;
          this.burstParticles(sx, this.levelData.groundY - 150, 0xff2a55, 14);
          {
            const rig = rigForEnemy(this, "creature_2");
            if (rig) attachPuppet(this, m, rig);
          }
          this.bossSummons.push(m);
        }
        st.recoverTimer = 0.7 * rate;
        st.actionTimer = 2.1 * rate;
      } else if (pending === "fan") {
        for (let i = -2; i <= 2; i++) {
          const a = Phaser.Math.Angle.Between(boss.x, boss.y - 120, px, py - 60) + i * 0.2;
          this.fireEnemyOrb(boss.x, boss.y - 120, boss.x + Math.cos(a) * 200, boss.y - 120 + Math.sin(a) * 200, 415, 20, "fx_boss_wave");
        }
        st.recoverTimer = 0.55 * rate;
        st.actionTimer = 1.85 * rate;
      } else {
        // Queen Malveth gliding arm-reach grab & royal bite
        st.grabReachTimer = 0.46;
        boss.body.setVelocityX(dir * 340);
        this.combatDelayedCall(190, () => {
          if (!boss.active || !boss.body) return;
          if (Math.abs(this.player.x - boss.x) < 126 && Math.abs(this.player.y - boss.y) < 105) {
            this.startPlayerGrab(boss, {
              duration: 1.45,
              dotDmg: 7,
              needed: 4,
              onExpireThrow: () => {
                const throwDir = boss.x < (minX + maxX) / 2 ? 1 : -1;
                const livesBeforeThrow = this.lives;
                this.damagePlayer(20, throwDir, true);
                if (!this.isGameOver && this.lives === livesBeforeThrow && this.respawnGraceTimer <= 0) this.player.body.setVelocity(throwDir * 440, -330);
              },
            });
          }
        });
        st.recoverTimer = 0.78 * rate;
        st.actionTimer = 1.95 * rate;
      }
    } else if (st.type === "king") {
      if (pending === "cleave") {
        const swings = st.enraged ? 2 : 1;
        for (let i = 0; i < swings; i++) {
          this.combatDelayedCall(i * 260, () => {
            if (!boss.active || !boss.body) return;
            const d = this.player.x < boss.x ? -1 : 1;
            boss.body.setVelocity(d * 300, -60);
            const arc = this.add.image(boss.x + d * 82, boss.y - 120, "fx_slash_greatblade")
              .setFlipX(d < 0).setDepth(13).setBlendMode("ADD").setScale(1.35);
            this.tweens.add({ targets: arc, x: arc.x + d * 40, alpha: 0, duration: 200, onComplete: () => arc.destroy() });
            this.fireEnemyOrb(boss.x, boss.y - 110, this.player.x, this.player.y - 60, 485, 24, "fx_boss_wave");
          });
        }
        st.recoverTimer = 0.7 * rate;
        st.actionTimer = 1.65 * rate;
      } else if (pending === "slam") {
        const slamDir = st.escapeDir || dir;
        boss.body.setVelocity(slamDir * (st.escapeDir ? 260 : 170), -500);
        this.combatDelayedCall(580, () => {
          if (!boss.active || !boss.body) return;
          this.cameras.main.shake(280, 0.012);
          this.burstParticles(boss.x, this.levelData.groundY - 12, 0xff2238, 22);
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x - 420, this.levelData.groundY - 40, 410, 22, "fx_boss_wave");
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x + 420, this.levelData.groundY - 40, 410, 22, "fx_boss_wave");
          const count = st.enraged ? 6 : 4;
          for (let i = 0; i < count; i++) {
            const rx = minX + ((maxX - minX) * (i + 0.5)) / count;
            this.combatDelayedCall(i * 95, () => {
              if (!boss.active || !boss.body) return;
              this.fireEnemyOrb(rx, 24, rx + (Math.random() - 0.5) * 70, this.levelData.groundY, 445, 20);
            });
          }
        });
        st.recoverTimer = 0.85 * rate;
        st.actionTimer = 2.1 * rate;
      } else {
        // King Kthar arm-reach grab & bite
        st.grabReachTimer = 0.48;
        boss.body.setVelocityX(dir * 330);
        this.combatDelayedCall(190, () => {
          if (!boss.active || !boss.body) return;
          if (Math.abs(this.player.x - boss.x) < 126 && Math.abs(this.player.y - boss.y) < 105) {
            this.startPlayerGrab(boss, {
              duration: 1.35,
              dotDmg: 7,
              needed: 4,
              onExpireThrow: () => {
                const throwDir = boss.x < (minX + maxX) / 2 ? 1 : -1;
                const livesBeforeThrow = this.lives;
                this.damagePlayer(22, throwDir, true);
                if (!this.isGameOver && this.lives === livesBeforeThrow && this.respawnGraceTimer <= 0) this.player.body.setVelocity(throwDir * 460, -350);
                this.cameras.main.shake(260, 0.012);
              },
            });
          }
        });
        st.recoverTimer = 0.85 * rate;
        st.actionTimer = 2.05 * rate;
      }
    }
  }

  updateFallingRocks(dt) {
    if (this.respawnGraceTimer > 0) return;
    for (const rz of this.rockTimers) {
      if (Math.abs(this.player.x - rz.x) > 540) continue;
      rz.timer -= dt;
      if (rz.timer <= 0) {
        rz.timer = rz.cooldown;
        const warn = this.add.circle(rz.x, 38, 12, 0xff3048, 0.85).setDepth(15);
        this.tweens.add({
          targets: warn,
          alpha: 0,
          scale: 2.2,
          duration: 450,
          onComplete: () => {
            warn.destroy();
            if (this.isGameOver || this.isLevelComplete) return;
            const rock = this.fallingRocks.create(rz.x, 20, "fx_rock");
            rock.setDepth(9);
            rock.setAngularVelocity(Phaser.Math.Between(-180, 180));
            rock.body.setVelocityY(140);
          },
        });
      }
    }
  }

  cleanupProjectiles() {
    const camLeft = this.cameras.main.scrollX - 240;
    const camRight = this.cameras.main.scrollX + 1800;
    for (const grp of [this.playerBolts, this.enemyShots]) {
      for (const s of grp.getChildren()) {
        const born = s.getData("born") || 0;
        if (s.x < camLeft || s.x > camRight || s.y < -200 || s.y > 900 || this.elapsed - born > 4.2) {
          s.destroy();
        }
      }
    }
  }

  spawnEnemyDrop(x, y, kind, weaponId = null) {
    let tex = "fx_health";
    if (kind === "energy") tex = "fx_energy";
    else if (kind === "life") tex = "fx_life";
    else if (kind === "upgrade") tex = "fx_weapon_upgrade";
    else if (kind === "weapon") tex = getWeapon(weaponId || "greatblade").iconKey;

    const drop = this.pickupGroup.create(x, y - 22, tex);
    drop.setDepth(6);
    drop.setBounce(0.36);
    drop.setDragX(220);
    drop.setCollideWorldBounds(true);
    drop.body.setVelocity(Phaser.Math.Between(-85, 85), Phaser.Math.Between(-320, -255));
    drop.setData("kind", kind);
    if (weaponId) drop.setData("weaponId", weaponId);
    drop.setData("born", this.elapsed);
    drop.setData("ttl", 12.0);
    return drop;
  }

  rollEnemyDrops(enemy, ai) {
    const isElite = ai.key === "grunt_3" || ai.key === "grunt_4" || ai.key === "creature_3";
    if (Math.random() < (isElite ? 0.045 : 0.025)) {
      this.spawnEnemyDrop(enemy.x, enemy.y, "life");
    }
    if (Math.random() < 0.045) {
      if (Math.random() < 0.5) {
        const pool = WEAPON_IDS.filter((id) => id !== "blade");
        const pick = pool[Math.floor(Math.random() * pool.length)];
        this.spawnEnemyDrop(enemy.x, enemy.y, "weapon", pick);
      } else {
        this.spawnEnemyDrop(enemy.x, enemy.y, "upgrade");
      }
    }
    const hpRatio = this.playerStats.hp / Math.max(1, this.playerStats.maxHp);
    const spLow = this.playerStats.energy < 32;
    const healthRate = hpRatio <= 0.45 ? 0.46 : 0.32;
    const energyRate = spLow ? 0.32 : 0.24;
    const r = Math.random();
    if (r < healthRate) {
      this.spawnEnemyDrop(enemy.x, enemy.y, "health");
    } else if (r < healthRate + energyRate) {
      this.spawnEnemyDrop(enemy.x, enemy.y, "energy");
    }
  }

  grantWeaponReward(reward, fxX, fxY) {
    sfx.weaponPickup();
    if (reward === "upgrade") {
      if (this.weaponTier < MAX_WEAPON_TIER) {
        this.weaponTier += 1;
        this.showToast("WEAPON FORGED: " + formatWeaponLabel(this.weaponId, this.weaponTier) + "!");
      } else {
        this.score += 400;
        this.showToast("MAX WEAPON TIER • +400 SCORE");
      }
      this.burstParticles(fxX, fxY, 0xffd700, 22);
    } else {
      const targetId = getWeapon(reward).id;
      if (targetId === this.weaponId) {
        if (this.weaponTier < MAX_WEAPON_TIER) {
          this.weaponTier += 1;
          this.showToast("UPGRADED: " + formatWeaponLabel(this.weaponId, this.weaponTier) + "!");
        } else {
          this.score += 400;
          this.showToast(formatWeaponLabel(this.weaponId, this.weaponTier) + " • +400 SCORE");
        }
      } else {
        this.weaponId = targetId;
        this.showToast("EQUIPPED: " + formatWeaponLabel(this.weaponId, this.weaponTier) + "!");
      }
      this.burstParticles(fxX, fxY, getWeapon(this.weaponId).color, 22);
    }
    saveRunState({ lives: this.lives, weaponId: this.weaponId, weaponTier: this.weaponTier });
  }

  updateDrops(dt) {
    void dt;
    for (const item of [...this.pickupGroup.getChildren()]) {
      if (!item.active) continue;
      const born = item.getData("born") ?? this.elapsed;
      const ttl = item.getData("ttl") ?? 12.0;
      const age = this.elapsed - born;
      if (age >= ttl || item.y > 900) {
        item.destroy();
        continue;
      }
      if (age >= ttl - 3.0) {
        item.setAlpha(Math.sin(this.elapsed * 24) > 0 ? 1 : 0.2);
      }
    }
  }

  surfaceTopAt(x, feetY) {
    let best = null;
    for (const seg of this.levelData.groundSegments) {
      const top = seg.top ?? this.levelData.groundY;
      if (x >= seg.x - 4 && x <= seg.x + seg.w + 4 && top >= feetY - 12) {
        if (best === null || top < best) best = top;
      }
    }
    for (const p of this.levelData.platforms) {
      const top = p.top ?? (p.y - 13);
      if (x >= p.x - 4 && x <= p.x + p.w + 4 && top >= feetY - 12) {
        if (best === null || top < best) best = top;
      }
    }
    for (const mp of this.movingPlatforms) {
      const half = mp.displayWidth / 2;
      const top = mp.body.top;
      if (x >= mp.x - half && x <= mp.x + half && top >= feetY - 14) {
        if (best === null || top < best) best = top;
      }
    }
    return best;
  }

  updateShadows() {
    if (this.playerShadow?.active && this.player?.active) {
      const surf = this.surfaceTopAt(this.player.x, this.player.body.bottom);
      if (surf === null) {
        this.playerShadow.setVisible(false);
      } else {
        const lift = Math.max(0, surf - this.player.body.bottom);
        const factor = Phaser.Math.Clamp(1 - lift / 260, 0.25, 1);
        this.playerShadow.setVisible(true).setPosition(this.player.x, surf + 1)
          .setScale(0.68 * factor, 0.72 * factor).setAlpha(0.75 * factor);
      }
    }
    for (const enemy of this.enemyGroup.getChildren()) {
      const ai = enemy.getData("ai");
      if (!ai?.shadow) continue;
      if (!enemy.active) { ai.shadow.destroy(); ai.shadow = null; continue; }
      const surf = this.surfaceTopAt(enemy.x, enemy.body.bottom);
      if (surf === null) ai.shadow.setVisible(false);
      else {
        const lift = Math.max(0, surf - enemy.body.bottom);
        const factor = Phaser.Math.Clamp(1 - lift / 240, 0.25, 1);
        ai.shadow.setVisible(true).setPosition(enemy.x, surf + 1)
          .setScale(0.62 * factor, 0.65 * factor).setAlpha(0.65 * factor);
      }
    }
    if (this.bossShadow?.active) {
      if (this.bossEntity?.active) {
        const b = this.bossEntity;
        const surf = this.levelData.groundY;
        const lift = Math.max(0, surf - b.body.bottom);
        const factor = Phaser.Math.Clamp(1 - lift / 360, 0.35, 1);
        const base = b.getData("boss")?.type === "leviathan" ? 1.5 : 1.15;
        this.bossShadow.setVisible(true).setPosition(b.x, surf + 2)
          .setScale(base * factor, 0.95 * factor).setAlpha(0.72 * factor);
      } else {
        this.bossShadow.setVisible(false);
      }
    }
  }

  damageEnemy(enemy, amount, pushDir, knockMult = 1.0) {
    if (!enemy || !enemy.active || !enemy.body) return;
    const ai = enemy.getData("ai");
    if (!ai) return;
    ai.hp -= amount;
    ai.hitFlash = 0.14;
    ai.stun = 0.24;
    if (ai.state === "windup" || ai.state === "alert" || ai.state === "attack") {
      this.setEnemyState(enemy, ai, "recover", 0.3);
    }
    enemy.setTint(0xffffff);
    enemy.body.setVelocityX(pushDir * 220 * knockMult);
    if (!ai.flyer) enemy.body.setVelocityY(-155);
    sfx.hit();

    if (ai.hp <= 0) {
      if (this.grabState && this.grabState.holder === enemy) {
        this.releasePlayerGrab(false);
      }
      this.score += ai.score;
      sfx.enemyDie();
      this.burstParticles(enemy.x, enemy.y - 54, 0xff2238, 16);
      this.rollEnemyDrops(enemy, ai);
      if (ai.shadow?.active) ai.shadow.destroy();
      if (ai.alertMark?.active) ai.alertMark.destroy();
      enemy.destroy();
      this.emitHud();
    }
  }

  damageBoss(amount, pushDir, knockMult = 1.0) {
    if (!this.bossEntity || !this.bossEntity.active || !this.bossEntity.body) return;
    const st = this.bossEntity.getData("boss");
    st.hp = Math.max(0, st.hp - amount);
    st.hitFlash = 0.12;
    this.bossEntity.setTint(0xffffff);
    this.bossEntity.body.setVelocityX(pushDir * 115 * knockMult);
    sfx.hit();
    this.emitHud();

    if (st.hp <= 0) {
      if (this.grabState && this.grabState.holder === this.bossEntity) {
        this.releasePlayerGrab(false);
      }
      this.score += 1500 + this.levelId * 120;
      sfx.bossDefeat();
      this.cameras.main.shake(480, 0.014);
      this.burstParticles(this.bossEntity.x, this.bossEntity.y - 110, 0xff2238, 36);
      this.burstParticles(this.bossEntity.x, this.bossEntity.y - 110, 0x6ee7ff, 22);
      if (st.telegraph) { st.telegraph.destroy(); st.telegraph = null; }
      for (const m of this.bossSummons) {
        if (m?.active) {
          const mai = m.getData("ai");
          if (mai?.shadow?.active) mai.shadow.destroy();
          m.destroy();
        }
      }
      this.bossSummons = [];
      this.clearCombatQueue();
      this.enemyShots.clear(true, true);
      this.bossEntity.destroy();
      this.bossEntity = null;
      if (this.bossShadow?.active) this.bossShadow.setVisible(false);
      this.bossDefeated = true;
      this.unlockBossArenaCamera();
      if (this.bossIndicator) this.bossIndicator.setVisible(false);
      this.emitHud();

      if (this.levelId === 25) {
        recordLevelClear(25, this.score);
        this.isLevelComplete = true;
        this.time.delayedCall(1200, () => {
          this.scene.stop("UIScene");
          this.scene.start("VictoryScene", { score: this.score });
        });
      } else {
        this.portal.setVisible(true);
        this.portal.body.enable = true;
        this.showBanner("BOSS VANQUISHED!", "Enter the Celestial Portal to Advance");
      }
    }
  }

  damagePlayer(amount, pushDir, bypassInvuln = false, isPit = false) {
    const st = this.playerStats;
    if (this.isGameOver || this.isLevelComplete) return;
    if (!isPit && this.respawnProtectionTimer > 0) return;
    if (!bypassInvuln && st.invulnTimer > 0) return;

    st.hp = Math.max(0, st.hp - amount);
    st.invulnTimer = 1.05;
    st.hurtAnimTimer = 0.25;
    this.player.setTint(0xff3344);
    this.time.delayedCall(150, () => {
      if (this.player?.active) this.player.clearTint();
    });
    if (pushDir !== 0) {
      this.player.body.setVelocity(pushDir * 240, -280);
    }
    sfx.playerHurt();
    this.cameras.main.shake(180, 0.007);
    this.emitHud();

    if (st.hp <= 0) {
      this.lives = Math.max(0, this.lives - 1);
      if (this.lives > 0) {
        saveRunState({ lives: this.lives, weaponId: this.weaponId, weaponTier: this.weaponTier });
        st.hp = st.maxHp;
        st.energy = Math.max(st.energy, 65);
        this.respawnPlayer(true);
        this.showToast("LIFE LOST • " + this.lives + (this.lives === 1 ? " LIFE LEFT" : " LIVES LEFT"));
        this.emitHud();
      } else {
        resetRunState();
        this.isGameOver = true;
        if (this.grabState?.clawFx?.active) this.grabState.clawFx.destroy();
        this.grabState = null;
        this.events.emit("grab-state", { active: false, struggle: 0, needed: 4 });
        this.player.body.setVelocity(0, 0);
        this.physics.pause();
        this.emitHud();
        this.events.emit("game-over", { levelId: this.levelId, score: this.score });
      }
    }
  }

  // Phaser's postUpdate adds the physics delta to the sprite. Resetting only the
  // sprite leaves that delta behind and drops a falling player into the ground.
  placePlayerOnRespawn(x, y) {
    const p = this.player;
    const body = p.body;
    p.setActive(true).setVisible(true);
    body.enable = true;
    body.moves = true;
    body.directControl = false;
    body.allowGravity = true;
    body.checkCollision.none = false;
    body.checkCollision.up = true;
    body.checkCollision.down = true;
    body.checkCollision.left = true;
    body.checkCollision.right = true;
    p.setCollideWorldBounds(true);
    for (const collider of this.playerColliders || []) collider.active = true;
    body.reset(x, y);
    body.updateFromGameObject();
    body.prev.copy(body.position);
    body.prevFrame.copy(body.position);
    body.autoFrame.copy(body.position);
    body.stop();
    body.setVelocity(0, 0);
    body.resetFlags(true);
  }

  respawnPlayer(lostLife = true) {
    const p = this.player;
    const st = this.playerStats;
    const inArena = this.bossTriggered && !this.bossDefeated;
    const preferred = inArena ? this.levelData.arenaStart + 80 : this.respawnX;
    const threats = this.enemyGroup.getChildren()
      .filter((e) => e.active)
      .map((e) => ({ x: e.x, y: e.y, distance: 180 }));
    if (inArena && this.bossEntity?.active) {
      threats.push({ x: this.bossEntity.x, y: this.bossEntity.y, distance: 260 });
    }
    const spot = findSafeRespawn(this.levelData, preferred, { arena: inArena, threats });

    if (this.grabState?.clawFx?.active) this.grabState.clawFx.destroy();
    this.grabState = null;
    this.events.emit("grab-state", { active: false, struggle: 0, needed: 4 });

    this.tweens.killTweensOf(p);
    p.setAngle(0).setAlpha(1).clearTint();
    p.setScale(st.baseScale, st.baseScale);
    p.setFlipX(false);
    Object.assign(st, {
      facing: 1,
      flipEase: 1,
      jumpsLeft: 2,
      coyoteTimer: 0,
      jumpBuffer: 0,
      invulnTimer: 1.5,
      grabImmuneTimer: 3.6,
      attackAnimTimer: 0,
      castAnimTimer: 0,
      hurtAnimTimer: 0,
      landAnimTimer: 0,
      wasOnFloor: true,
      comboStep: 0,
      comboTimer: 0,
      swingState: null,
      lastStruggleDir: 0,
    });
    this.touchInput.jumpPressed = false;
    this.touchInput.attackPressed = false;
    this.touchInput.specialPressed = false;
    if (this.activeSwingVisual?.sprite?.active) this.activeSwingVisual.sprite.destroy();
    this.activeSwingVisual = null;
    for (const mp of this.movingPlatforms) mp.getData("cfg").rider = false;

    this.respawnSerial += 1;
    this.respawnPoint = { ...spot };
    this.respawnSafetyTimer = 1.0;
    this.respawnGraceTimer = 3.05;
    this.respawnProtectionTimer = 1.5;

    this.hitStopTimer = 0;
    this.placePlayerOnRespawn(spot.x, spot.y);
    if (!this.isPaused && !this.isGameOver && !this.isLevelComplete) this.physics.resume();
    p.anims.resume();
    p.play("zaryn_idle", true);

    this.clearCombatQueue();
    this.enemyShots.clear(true, true);
    this.fallingRocks.clear(true, true);
    this.clearRespawnArea(spot);

    const cam = this.cameras.main;
    if (inArena) this.updateBossCamera();
    else cam.centerOn(spot.x + 90, spot.y - 80);

    this.burstParticles(spot.x, spot.y - 48, 0x6ee7ff, lostLife ? 20 : 10);
  }

  clearRespawnArea(spot) {
    // Move enemies that are already on top of the respawn point to nearby solid ground.
    for (const enemy of this.enemyGroup.getChildren()) {
      if (!enemy.active || !enemy.body) continue;
      const ai = enemy.getData("ai");
      if (!ai) continue;
      if (Math.abs(enemy.x - spot.x) >= 360) continue;
      const preferredDir = enemy.x >= spot.x ? 1 : -1;
      let target = null;
      for (const distance of [420, 480, 560, 650, 380]) {
        for (const dir of [preferredDir, -preferredDir]) {
          const x = spot.x + dir * distance;
          if (x < 60 || x > this.levelData.length - 100) continue;
          if (this.bossTriggered && !this.bossDefeated && x < this.levelData.arenaStart + 80) continue;
          const seg = this.levelData.groundSegments.find((g) => x - 40 >= g.x && x + 40 <= g.x + g.w);
          if (!seg) continue;
          target = { x, y: ai.flyer ? Math.max(120, (seg.top ?? this.levelData.groundY) - 180) : (seg.top ?? this.levelData.groundY) };
          break;
        }
        if (target) break;
      }
      if (target) {
        enemy.body.reset(target.x, target.y);
        enemy.body.updateFromGameObject();
        enemy.body.prev.copy(enemy.body.position);
        enemy.body.prevFrame.copy(enemy.body.position);
        enemy.body.autoFrame.copy(enemy.body.position);
      } else {
        enemy.body.setVelocity(0, 0);
      }
      ai.state = "patrol";
      ai.stateTimer = 0;
      ai.attackKind = null;
      ai.biteDone = true;
      ai.attackCd = Math.max(ai.attackCd || 0, 1.2);
    }

    const boss = this.bossEntity;
    if (this.bossTriggered && !this.bossDefeated && boss?.active) {
      const bs = boss.getData("boss");
      if (bs.telegraph?.active) bs.telegraph.destroy();
      Object.assign(bs, {
        telegraph: null,
        pending: null,
        windup: 0,
        recoverTimer: 0,
        actionTimer: 0.8,
        mawDive: null,
        burrowTimer: 0,
        hoverSweep: 0,
        grabReachTimer: 0,
      });
      this.tweens.killTweensOf(boss);
      boss.setAlpha(1).setRotation(0).clearTint();
      if (bs.enraged) boss.setTint(0xff99a8);
      boss.body.setAllowGravity(bs.type !== "maw");
      const rightX = this.levelData.length - 230;
      const finalX = boss.x - spot.x >= 450 ? Math.min(boss.x, rightX) : Math.min(rightX, spot.x + 600);
      const by = bs.type === "maw" ? this.levelData.groundY - 210 : this.levelData.groundY;
      boss.body.reset(finalX, by);
      boss.body.updateFromGameObject();
      boss.body.prev.copy(boss.body.position);
      boss.body.prevFrame.copy(boss.body.position);
      boss.body.autoFrame.copy(boss.body.position);
      boss.setFlipX(finalX > spot.x);
      bs.facing = finalX > spot.x ? -1 : 1;
    }
  }

  correctRespawnPlacement() {
    if (!(this.respawnSafetyTimer > 0) || !this.respawnPoint || this.isGameOver || this.isLevelComplete) return false;
    const p = this.player;
    if (!p?.active || !p.body) return false;
    const surface = respawnSurfaceAt(this.levelData, p.x);
    const embedded = surface !== null && (p.body.bottom > surface + 2 || p.y > surface + 2);
    const belowWorld = p.y > 820 || p.body.bottom > 820;
    const fellIntoHole = surface === null && p.y > this.respawnPoint.y + 8;
    if (!embedded && !belowWorld && !fellIntoHole) return false;

    if (embedded && !belowWorld && isSafeRespawnPosition(this.levelData, p.x)) {
      this.placePlayerOnRespawn(p.x, surface);
    } else {
      this.placePlayerOnRespawn(this.respawnPoint.x, this.respawnPoint.y);
    }
    this.respawnCorrections += 1;
    return true;
  }

  completeLevel() {
    this.isLevelComplete = true;
    this.score += 500 + this.levelId * 50;
    recordLevelClear(this.levelId, this.score);
    saveRunState({ lives: this.lives, weaponId: this.weaponId, weaponTier: this.weaponTier });
    sfx.levelClear();
    this.physics.pause();
    this.events.emit("level-complete", {
      levelId: this.levelId,
      score: this.score,
      hasNext: this.levelId < 25,
    });
  }

  togglePause() {
    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      this.physics.pause();
    } else {
      this.physics.resume();
    }
    this.events.emit("pause-changed", this.isPaused);
  }

  burstParticles(x, y, tint, count = 12) {
    const p = this.add.particles(x, y, "fx_particle", {
      speed: { min: 60, max: 240 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.9, end: 0 },
      lifespan: 420,
      tint,
      blendMode: "ADD",
      emitting: false,
    }).setDepth(16);
    p.explode(count);
    this.time.delayedCall(500, () => p.destroy());
  }

  showBanner(title, subtitle) {
    this.events.emit("banner", title, subtitle);
  }

  showToast(msg) {
    this.events.emit("toast", msg);
  }

  emitHud() {
    const st = this.playerStats;
    const bossData = this.bossEntity?.active ? this.bossEntity.getData("boss") : null;
    this.events.emit("hud-update", {
      hp: st.hp,
      maxHp: st.maxHp,
      energy: st.energy,
      maxEnergy: st.maxEnergy,
      lives: this.lives,
      weaponId: this.weaponId,
      weaponTier: this.weaponTier,
      score: this.score,
      levelId: this.levelId,
      levelTitle: this.levelData.title,
      actName: this.levelData.actInfo.name,
      boss: bossData ? { name: bossData.name, subtitle: bossData.subtitle, hp: bossData.hp, maxHp: bossData.maxHp } : null,
    });
  }

  createTorches() {
    this.torches = [];
    const palette = {
      brazier: { halo: 0xff8a3a, flame: true, ember: [0xffb050, 0xff6a20, 0xffd080] },
      fungus: { halo: 0x4fe0d0, flame: false, ember: [0x7fffe8, 0x6aa8ff, 0xbffff4] },
      crystal: { halo: 0xd050c8, flame: false, ember: [0xff80c0, 0xc070ff, 0xffc0e0] },
    };
    if (this.levelData.act === 4) palette.crystal = { halo: 0xc050ff, flame: false, ember: [0xd890ff, 0xff70b0, 0xf0c0ff] };
    for (const t of this.levelData.torches || []) {
      const pal = palette[t.kind] || palette.brazier;
      const key = `torch_${t.kind}`;
      const baseY = t.kind === 'crystal' ? 70 : t.kind === 'fungus' ? 64 : 62;
      const standH = this.textures.get(key).getSourceImage().height;
      const stand = this.add.image(t.x, t.y, key).setOrigin(0.5, baseY / standH).setDepth(5);
      const flameY = t.kind === "brazier" ? t.y - 38 : t.kind === "fungus" ? t.y - 40 : t.y - 52;
      const halo = this.add.image(t.x, flameY + 6, "fx_light_halo")
        .setDepth(6).setBlendMode(Phaser.BlendModes.ADD).setTint(pal.halo).setAlpha(0.55).setScale(1.55);
      let flame = null;
      if (pal.flame) {
        flame = this.add.image(t.x, t.y - 36, "fx_flame_0").setOrigin(0.5, 1).setDepth(5.5).setScale(0.95);
      }
      const emitter = this.add.particles(t.x, flameY, "fx_ember", {
        lifespan: { min: 700, max: 1400 },
        speedY: { min: -46, max: -18 },
        speedX: { min: -12, max: 12 },
        scale: { start: 0.7, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: pal.ember,
        frequency: 260,
        quantity: 1,
        maxParticles: 6,
        blendMode: "ADD",
      }).setDepth(6);
      this.torches.push({
        x: t.x, y: t.y, kind: t.kind, stand, halo, flame, emitter,
        phase: Math.random() * Math.PI * 2,
        baseScale: t.kind === "brazier" ? 1.6 : 1.45,
        flameTick: 0,
      });
    }
  }

  updateTorches(dt) {
    if (!this.torches) return;
    const cam = this.cameras.main;
    const view = cam.worldView;
    const t = this.elapsed;
    for (const tr of this.torches) {
      const onScreen = tr.x > view.x - 260 && tr.x < view.right + 260 &&
        tr.y > view.y - 100 && tr.y < view.bottom + 260;
      if (!onScreen) {
        if (tr.stand.visible) {
          tr.stand.setVisible(false);
          tr.halo.setVisible(false);
          tr.flame?.setVisible(false);
          tr.emitter.stop();
          tr.emitter.setVisible(false);
        }
        continue;
      }
      if (!tr.stand.visible) {
        tr.stand.setVisible(true);
        tr.halo.setVisible(true);
        tr.flame?.setVisible(true);
        tr.emitter.setVisible(true);
        tr.emitter.start();
      }
      const f = Math.sin(t * 11 + tr.phase) * 0.5 + Math.sin(t * 17.3 + tr.phase * 2.1) * 0.3 + Math.sin(t * 5.1 + tr.phase) * 0.2;
      const pulse = tr.kind === "brazier" ? 1 : 0.6;
      tr.halo.setScale(tr.baseScale * (1 + f * 0.07 * pulse));
      tr.halo.setAlpha(0.5 + f * 0.1 * pulse + 0.06);
      if (tr.flame) {
        tr.flameTick += dt;
        if (tr.flameTick > 0.08) {
          tr.flameTick = 0;
          tr.flame.setTexture(`fx_flame_${Math.floor(Math.random() * 4)}`);
        }
        tr.flame.setScale(0.92 + f * 0.08, 1 + f * 0.14);
      } else {
        // crystal / fungus glow breathes
        tr.stand.setAlpha(0.9 + f * 0.1);
      }
    }
  }


  drawPlatformSupport(g, p, topY, act) {
    const anchor = p.anchor || "pillars";
    const botY = p.supportY ?? this.levelData.groundY;
    const xL = p.x + 14;
    const xR = p.x + p.w - 14;
    const underY = topY + 34;

    if (anchor === "wallRight") {
      const wx = p.x + p.w;
      g.fillStyle(act === 3 ? 0x1c202c : (act === 4 ? 0x260c16 : 0x1e1114), 0.95);
      g.fillTriangle(wx - 44, underY, wx + 4, underY, wx + 4, underY + 56);
      g.lineStyle(2, act === 4 ? 0xd9a844 : (act === 3 ? 0x626c84 : 0x663034), 0.85);
      g.lineBetween(wx - 40, underY + 2, wx + 2, underY + 52);
    } else if (anchor === "chains") {
      const chainCol = act === 4 ? 0xc89a3c : 0x525a6e;
      for (const cx of [xL + 4, xR - 4]) {
        g.fillStyle(0x160a10, 0.85);
        g.fillRect(cx - 3, 0, 6, topY + 6);
        g.lineStyle(2, chainCol, 0.85);
        for (let cy = 6; cy < topY; cy += 14) {
          g.strokeRect(cx - 3.5, cy, 7, 10);
        }
        g.fillStyle(chainCol, 1);
        g.fillCircle(cx, topY + 6, 4.5);
      }
    } else if (anchor === "stalactite") {
      for (const cx of [xL + 10, xR - 10]) {
        const h = Math.max(24, botY - underY);
        g.fillStyle(0x140b18, 0.92);
        g.fillPoints([
          { x: cx - 14, y: underY }, { x: cx + 14, y: underY },
          { x: cx + 7, y: underY + h * 0.5 }, { x: cx + 16, y: botY + 4 },
          { x: cx - 16, y: botY + 4 }, { x: cx - 8, y: underY + h * 0.5 },
        ], true);
        g.lineStyle(1.6, 0x32c8be, 0.42);
        g.lineBetween(cx - 2, underY + 8, cx + 3, botY - 12);
      }
    } else {
      const colBody = act === 3 ? 0x181c26 : (act === 4 ? 0x220a14 : 0x1c0f12);
      const colTrim = act === 3 ? 0x525c72 : (act === 4 ? 0xc89a3c : 0x5a282c);
      for (const cx of [xL + 10, xR - 10]) {
        const h = Math.max(20, botY - underY);
        g.fillStyle(colBody, 0.9);
        g.fillRect(cx - 8, underY, 16, h + 4);
        g.fillStyle(colTrim, 0.75);
        g.fillRect(cx - 12, underY, 24, 6);
        g.fillRect(cx - 12, botY - 6, 24, 8);
      }
    }
  }

  createPlants() {
    this.plantSprites = [];
    const list = this.levelData.plants || [];
    for (const p of list) {
      const key = `plant_act${p.act}_${p.variant}`;
      if (!this.textures.exists(key)) continue;
      const isFg = p.layer === "fg";
      const img = this.add.image(p.x, p.y, key)
        .setOrigin(0.5, 1)
        .setScale(p.scale)
        .setFlipX(p.flip)
        .setDepth(isFg ? 10.5 : 4.5);
      if (isFg) {
        img.setTint(0xc0b0b8);
        img.setAlpha(0.94);
      } else {
        img.setAlpha(0.88);
      }
      this.plantSprites.push({
        img,
        x: p.x,
        y: p.y,
        act: p.act,
        isFg,
        phase: p.phase,
        speed: p.speed,
        baseAlpha: isFg ? 0.94 : 0.88,
        rustleAngle: 0,
        rustleVel: 0,
      });
    }
  }

  updatePlants(dt) {
    if (!this.plantSprites || !this.plantSprites.length) return;
    const view = this.cameras.main.worldView;
    const t = this.elapsed;
    const px = this.player?.x ?? -9999;
    const py = this.player?.y ?? -9999;
    const pvx = this.player?.body?.velocity?.x ?? 0;

    let visiblePick = null;
    let visCount = 0;

    for (const pl of this.plantSprites) {
      const inView = pl.x >= view.x - 90 && pl.x <= view.right + 90;
      if (!inView) {
        if (pl.img.visible) pl.img.setVisible(false);
        continue;
      }
      if (!pl.img.visible) pl.img.setVisible(true);
      visCount++;
      if (!visiblePick || Math.random() < 1 / visCount) visiblePick = pl;

      const baseSway = Math.sin(t * pl.speed + pl.phase) * 0.048;
      const gRaw = Math.sin(t * 0.46 - pl.x * 0.0023);
      const gust = gRaw > 0.25 ? Math.pow((gRaw - 0.25) / 0.75, 2) * 0.068 : 0;

      const dxP = px - pl.x;
      const dyP = Math.abs(py - pl.y);
      const overlapPlayer = Math.abs(dxP) < 34 && dyP < 52;
      if (overlapPlayer && Math.abs(pvx) > 35) {
        pl.rustleVel += Math.sign(pvx) * Math.min(2.6, Math.abs(pvx) / 140) * dt * 14;
      }
      pl.rustleVel += (-pl.rustleAngle * 28 - pl.rustleVel * 6.5) * dt;
      pl.rustleAngle = Phaser.Math.Clamp(pl.rustleAngle + pl.rustleVel * dt, -0.26, 0.26);

      pl.img.setRotation(baseSway + gust + pl.rustleAngle);

      if (pl.isFg) {
        const targetAlpha = overlapPlayer ? 0.44 : pl.baseAlpha;
        pl.img.setAlpha(Phaser.Math.Linear(pl.img.alpha, targetAlpha, Math.min(1, dt * 10)));
      }
    }

    this.sporeTimer -= dt;
    if (this.sporeTimer <= 0 && visiblePick) {
      this.sporeTimer = 1.15 + Math.random() * 1.15;
      const tintMap = { 1: 0xff8c5a, 2: 0x5ef5e8, 3: 0xc28cff, 4: 0xff5a7a };
      const sp = this.add.image(visiblePick.x + (Math.random() - 0.5) * 20, visiblePick.y - 26 - Math.random() * 18, "fx_spore")
        .setDepth(10.6)
        .setTint(tintMap[visiblePick.act] || 0xffffff)
        .setScale(0.45 + Math.random() * 0.45)
        .setAlpha(0.72)
        .setBlendMode("ADD");
      this.tweens.add({
        targets: sp,
        x: sp.x + 55 + Math.random() * 65,
        y: sp.y - 22 - Math.random() * 28,
        alpha: 0,
        duration: 2100 + Math.random() * 900,
        ease: "Sine.easeInOut",
        onComplete: () => { if (sp?.active) sp.destroy(); },
      });
    }
  }

}
