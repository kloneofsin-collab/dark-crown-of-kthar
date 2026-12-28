import { buildLevelData } from "../levels.js";
import { recordLevelClear } from "../storage.js";
import { sfx } from "../audio.js";

const ENEMY_CONFIGS = {
  grunt_1: { hp: 46, speed: 120, dmg: 14, score: 120, scale: 0.68, ranged: false, flyer: false, bodyW: 48, bodyH: 116 },
  grunt_2: { hp: 56, speed: 138, dmg: 16, score: 150, scale: 0.68, ranged: true, flyer: false, bodyW: 48, bodyH: 116 },
  grunt_3: { hp: 70, speed: 152, dmg: 18, score: 190, scale: 0.7, ranged: false, flyer: false, bodyW: 50, bodyH: 118 },
  grunt_4: { hp: 84, speed: 145, dmg: 20, score: 230, scale: 0.72, ranged: true, flyer: false, bodyW: 52, bodyH: 120 },
  creature_1: { hp: 42, speed: 158, dmg: 14, score: 130, scale: 0.78, ranged: false, flyer: false, bodyW: 72, bodyH: 52 },
  creature_2: { hp: 48, speed: 135, dmg: 15, score: 160, scale: 0.8, ranged: true, flyer: true, bodyW: 64, bodyH: 76 },
  creature_3: { hp: 60, speed: 148, dmg: 17, score: 175, scale: 0.76, ranged: false, flyer: false, bodyW: 74, bodyH: 56 },
};

export class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
  }

  init(data) {
    this.levelId = data?.levelId || 1;
    this.score = data?.score || 0;
  }

  create() {
    this.levelData = buildLevelData(this.levelId);
    this.isPaused = false;
    this.isGameOver = false;
    this.isLevelComplete = false;
    this.bossTriggered = false;
    this.bossDefeated = !this.levelData.boss;
    this.bossEntity = null;
    this.elapsed = 0;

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
    this.physics.world.setBounds(0, -200, worldW, worldH + 400);
    this.cameras.main.setBounds(0, 0, worldW, worldH);

    this.createBackgrounds();
    this.createWorldGeometry();
    this.createPlayer();
    this.createEnemies();
    this.createProjectilesAndHazards();
    this.createPortal();
    this.setupCollisions();
    this.setupKeyboard();

    // Camera follow with subtle lookahead
    this.cameras.main.startFollow(this.player, true, 0.1, 0.12);
    this.cameras.main.setDeadzone(140, 80);

    // Launch HUD / Touch UI overlay
    this.scene.launch("UIScene", { gameScene: this });
    this.events.once("shutdown", () => {
      if (this.scene.isActive("UIScene")) {
        this.scene.stop("UIScene");
      }
    });

    this.emitHud();
    this.showBanner(`LEVEL ${this.levelId}: ${this.levelData.title.toUpperCase()}`, this.levelData.actInfo.name);
  }

  createBackgrounds() {
    const { width, height } = this.scale;
    const mode = this.levelData.actInfo.bgMode;
    this.parallaxLayers = [];

    if (mode === "cave") {
      this.add.rectangle(width / 2, height / 2, width, height, 0x0b0305).setScrollFactor(0).setDepth(-30);
      const caveBg = this.add.tileSprite(width / 2, height / 2, width, height, "bg_cave")
        .setScrollFactor(0)
        .setTileScale(width / 1440, height / 810)
        .setDepth(-20);
      this.parallaxLayers.push({ sprite: caveBg, factor: 0.22 });
    } else {
      // Single red sun sky: fixed (never tiled so there is always ONE red sun!)
      const sky = this.add.image(width / 2, height / 2, "bg_sky_redsun")
        .setDisplaySize(width, height)
        .setScrollFactor(0)
        .setDepth(-30);
      if (mode === "palace") sky.setTint(0xff99a8);

      if (mode === "wasteland") {
        const spires = this.add.tileSprite(width / 2, height / 2 + 16, width, height, "bg_far_spires")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-20);
        const ruins = this.add.tileSprite(width / 2, height / 2 + 28, width, height, "bg_mid_ruins")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-15);
        this.parallaxLayers.push({ sprite: spires, factor: 0.14 }, { sprite: ruins, factor: 0.3 });
      } else if (mode === "city") {
        const homes = this.add.tileSprite(width / 2, height / 2 + 10, width, height, "bg_alien_homes")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-20).setAlpha(0.95);
        const ruins = this.add.tileSprite(width / 2, height / 2 + 34, width, height, "bg_mid_ruins")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-15).setAlpha(0.75);
        this.parallaxLayers.push({ sprite: homes, factor: 0.2 }, { sprite: ruins, factor: 0.36 });
      } else {
        // Palace
        const homes = this.add.tileSprite(width / 2, height / 2 + 8, width, height, "bg_alien_homes")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-20).setTint(0xd46a7a);
        const spires = this.add.tileSprite(width / 2, height / 2 + 26, width, height, "bg_far_spires")
          .setScrollFactor(0).setTileScale(width / 1440, height / 810).setDepth(-15).setTint(0x9e3545);
        this.parallaxLayers.push({ sprite: homes, factor: 0.18 }, { sprite: spires, factor: 0.34 });
      }
    }

    // Ambient floating red embers
    this.add.particles(0, 0, "fx_particle", {
      x: { min: 0, max: width },
      y: height + 10,
      lifespan: 3800,
      speedY: { min: -70, max: -25 },
      speedX: { min: -25, max: 15 },
      scale: { start: 0.38, end: 0 },
      alpha: { start: 0.55, end: 0 },
      tint: [0xff3048, 0xff7040, 0x991122],
      frequency: 150,
      blendMode: "ADD",
    }).setScrollFactor(0).setDepth(-10);

    // Dark cave atmosphere overlay for Act II & cave levels
    if (this.levelData.darkCave) {
      this.add.rectangle(width / 2, height / 2, width, height, 0x050103, 0.26)
        .setScrollFactor(0)
        .setDepth(18);
    }
  }

  createWorldGeometry() {
    this.groundGroup = this.physics.add.staticGroup();
    this.platformGroup = this.physics.add.staticGroup();
    this.movingPlatforms = [];
    this.spikeGroup = this.physics.add.staticGroup();
    this.checkpointGroup = this.physics.add.staticGroup();
    this.pickupGroup = this.physics.add.staticGroup();

    const gy = this.levelData.groundY;

    // Ground segments
    for (const seg of this.levelData.groundSegments) {
      const visual = this.add.tileSprite(seg.x + seg.w / 2, gy + 54, seg.w, 108, "ground_tile")
        .setDepth(2);
      // Dark obsidian bevel line along top edge
      this.add.rectangle(seg.x + seg.w / 2, gy + 2, seg.w, 4, 0x8c1b29, 0.75).setDepth(3);

      const zone = this.add.zone(seg.x + seg.w / 2, gy + 54, seg.w, 108);
      this.physics.add.existing(zone, true);
      this.groundGroup.add(zone);
      void visual;
    }

    // Elevated static platforms
    for (const p of this.levelData.platforms) {
      const plat = this.platformGroup.create(p.x + p.w / 2, p.y, "fx_platform");
      plat.setDisplaySize(p.w, 26);
      plat.refreshBody();
      plat.setDepth(3);
    }

    // Moving platforms
    for (const mp of this.levelData.movingPlatforms) {
      const plat = this.physics.add.image(mp.x, mp.y, "fx_platform");
      plat.setDisplaySize(mp.w, 24);
      plat.body.setAllowGravity(false);
      plat.body.setImmovable(true);
      plat.setDepth(3);
      plat.setData("cfg", { ...mp, prevX: mp.x, prevY: mp.y });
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

    // Health & Energy pickups
    for (const pk of this.levelData.pickups) {
      const key = pk.kind === "health" ? "fx_health" : "fx_energy";
      const item = this.pickupGroup.create(pk.x, pk.y, key);
      item.setDepth(5);
      item.setData("kind", pk.kind);
      this.tweens.add({
        targets: item,
        y: pk.y - 9,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    }
  }

  createPlayer() {
    this.respawnX = 160;
    this.respawnY = this.levelData.groundY - 40;

    this.player = this.physics.add.sprite(this.respawnX, this.respawnY, "hero_zaryn");
    this.player.setOrigin(0.5, 1);
    this.player.setScale(0.68);
    this.player.setDepth(10);
    this.player.setCollideWorldBounds(true);

    // Trim body and sink sprite ~2px into ground
    this.player.body.setSize(48, 152);
    this.player.body.setOffset(40, 36);

    this.playerStats = {
      hp: 100,
      maxHp: 100,
      energy: 100,
      maxEnergy: 100,
      facing: 1,
      jumpsLeft: 2,
      coyoteTimer: 0,
      jumpBuffer: 0,
      attackCooldown: 0,
      specialCooldown: 0,
      invulnTimer: 0,
      attackAnimTimer: 0,
      bobTime: 0,
      wasOnFloor: false,
    };
  }

  createEnemies() {
    this.enemyGroup = this.physics.add.group();

    for (const e of this.levelData.enemies) {
      const cfg = ENEMY_CONFIGS[e.key] || ENEMY_CONFIGS.grunt_1;
      const sprite = this.enemyGroup.create(e.x, e.y, e.key);
      sprite.setOrigin(0.5, 1);
      sprite.setScale(cfg.scale);
      sprite.setDepth(8);

      const texW = sprite.width;
      const texH = sprite.height;
      sprite.body.setSize(cfg.bodyW / cfg.scale, cfg.bodyH / cfg.scale);
      sprite.body.setOffset((texW - cfg.bodyW / cfg.scale) / 2, texH - cfg.bodyH / cfg.scale - 3);

      if (cfg.flyer) {
        sprite.body.setAllowGravity(false);
      }

      const hp = Math.round(cfg.hp * e.levelScale);
      sprite.setData("ai", {
        key: e.key,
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
        dir: -1,
        shootCd: 1.4 + Math.random() * 1.4,
        hitFlash: 0,
        bobPhase: Math.random() * Math.PI * 2,
      });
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
    this.physics.add.collider(this.player, this.groundGroup);
    this.physics.add.collider(this.player, this.platformGroup);
    for (const mp of this.movingPlatforms) {
      this.physics.add.collider(this.player, mp);
    }

    this.physics.add.collider(this.enemyGroup, this.groundGroup);
    this.physics.add.collider(this.enemyGroup, this.platformGroup);

    // Player touches spikes
    this.physics.add.overlap(this.player, this.spikeGroup, () => {
      this.damagePlayer(18, this.player.x < 100 ? 1 : -this.playerStats.facing);
    });

    // Player touches checkpoint
    this.physics.add.overlap(this.player, this.checkpointGroup, (_, shrine) => {
      if (shrine.getData("activated")) return;
      shrine.setData("activated", true);
      shrine.setTexture("fx_checkpoint_on");
      this.respawnX = shrine.x;
      this.respawnY = this.levelData.groundY - 40;
      this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 35);
      this.playerStats.energy = this.playerStats.maxEnergy;
      this.score += 200;
      sfx.checkpoint();
      this.burstParticles(shrine.x, shrine.y, 0x38bdf8, 16);
      this.showToast("CHECKPOINT REACHED  +35 HP");
      this.emitHud();
    });

    // Player collects pickups
    this.physics.add.overlap(this.player, this.pickupGroup, (_, item) => {
      const kind = item.getData("kind");
      if (kind === "health") {
        this.playerStats.hp = Math.min(this.playerStats.maxHp, this.playerStats.hp + 30);
        this.burstParticles(item.x, item.y, 0xff3b5c, 12);
        this.showToast("+30 HEALTH");
      } else {
        this.playerStats.energy = Math.min(this.playerStats.maxEnergy, this.playerStats.energy + 45);
        this.score += 100;
        this.burstParticles(item.x, item.y, 0x38bdf8, 12);
        this.showToast("+45 CRYSTAL ENERGY");
      }
      sfx.pickup();
      item.destroy();
      this.emitHud();
    });

    // Player touches enemies
    this.physics.add.overlap(this.player, this.enemyGroup, (_, enemy) => {
      if (!enemy.active) return;
      const ai = enemy.getData("ai");
      const pushDir = this.player.x < enemy.x ? -1 : 1;
      this.damagePlayer(ai ? ai.dmg : 15, pushDir);
    });

    // Crystal bolts hit enemies
    this.physics.add.overlap(this.playerBolts, this.enemyGroup, (bolt, enemy) => {
      if (!bolt.active || !enemy.active) return;
      const hitSet = bolt.getData("hitSet");
      if (hitSet && hitSet.has(enemy)) return;
      if (hitSet) hitSet.add(enemy);
      this.damageEnemy(enemy, 46, bolt.body.velocity.x >= 0 ? 1 : -1);
      this.burstParticles(bolt.x, bolt.y, 0x6ee7ff, 10);
      const pierce = (bolt.getData("pierce") || 0) - 1;
      bolt.setData("pierce", pierce);
      if (pierce < 0) bolt.destroy();
    });

    // Enemy projectiles hit player
    this.physics.add.overlap(this.player, this.enemyShots, (_, shot) => {
      if (!shot.active) return;
      const dmg = shot.getData("dmg") || 16;
      const pushDir = shot.body.velocity.x >= 0 ? 1 : -1;
      shot.destroy();
      this.damagePlayer(dmg, pushDir);
    });

    // Falling rocks hit player or ground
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

    // Portal clears level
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
    this.elapsed += dt;

    this.updateParallax();
    this.updateMovingPlatforms(dt);
    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updateBossTrigger();
    this.updateBoss(dt);
    this.updateFallingRocks(dt);
    this.cleanupProjectiles();
  }

  updateParallax() {
    const camX = this.cameras.main.scrollX;
    for (const layer of this.parallaxLayers) {
      layer.sprite.tilePositionX = camX * layer.factor;
    }
  }

  updateMovingPlatforms(dt) {
    for (const mp of this.movingPlatforms) {
      const cfg = mp.getData("cfg");
      const nx = cfg.x + Math.sin(this.elapsed * cfg.speed + cfg.phase) * cfg.dx;
      const ny = cfg.y + Math.sin(this.elapsed * cfg.speed + cfg.phase) * cfg.dy;
      const vx = (nx - cfg.prevX) / Math.max(0.001, dt);
      const vy = (ny - cfg.prevY) / Math.max(0.001, dt);
      mp.setPosition(nx, ny);
      mp.body.updateFromGameObject();

      // Carry player smoothly if standing on platform
      if (this.player.body.touching.down && mp.body.touching.up) {
        this.player.x += nx - cfg.prevX;
        this.player.y += ny - cfg.prevY;
      }
      cfg.prevX = nx;
      cfg.prevY = ny;
      void vx;
      void vy;
    }
  }

  updatePlayer(dt) {
    const st = this.playerStats;
    const body = this.player.body;
    const onFloor = body.blocked.down || body.touching.down;

    // Recharge special crystal energy passively
    if (st.energy < st.maxEnergy) {
      st.energy = Math.min(st.maxEnergy, st.energy + 9.5 * dt);
      this.events.emit("hud-energy", st.energy, st.maxEnergy);
    }

    if (st.attackCooldown > 0) st.attackCooldown -= dt;
    if (st.specialCooldown > 0) st.specialCooldown -= dt;
    if (st.attackAnimTimer > 0) st.attackAnimTimer -= dt;
    if (st.invulnTimer > 0) {
      st.invulnTimer -= dt;
      this.player.setAlpha(Math.sin(this.elapsed * 42) > 0 ? 1 : 0.4);
      if (st.invulnTimer <= 0) this.player.setAlpha(1);
    }

    if (onFloor) {
      if (!st.wasOnFloor) {
        // Subtle landing squash
        this.player.setScale(0.75, 0.62);
      }
      st.coyoteTimer = 0.12;
      st.jumpsLeft = 2;
    } else {
      st.coyoteTimer = Math.max(0, st.coyoteTimer - dt);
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

    if (keyJumpJust || this.touchInput.jumpPressed) {
      st.jumpBuffer = 0.14;
      this.touchInput.jumpPressed = false;
    } else {
      st.jumpBuffer = Math.max(0, st.jumpBuffer - dt);
    }

    const moveSpeed = 325;
    if (moveLeft && !moveRight) {
      body.setVelocityX(-moveSpeed);
      st.facing = -1;
      this.player.setFlipX(true);
    } else if (moveRight && !moveLeft) {
      body.setVelocityX(moveSpeed);
      st.facing = 1;
      this.player.setFlipX(false);
    } else {
      body.setVelocityX(body.velocity.x * Math.pow(0.0008, dt));
      if (Math.abs(body.velocity.x) < 12) body.setVelocityX(0);
    }

    // Jump & Double Jump
    if (st.jumpBuffer > 0) {
      if (st.coyoteTimer > 0) {
        body.setVelocityY(-610);
        st.coyoteTimer = 0;
        st.jumpsLeft = 1;
        st.jumpBuffer = 0;
        this.player.setScale(0.62, 0.75);
        sfx.jump();
      } else if (st.jumpsLeft > 0) {
        body.setVelocityY(-555);
        st.jumpsLeft = 0;
        st.jumpBuffer = 0;
        this.player.setScale(0.6, 0.76);
        this.burstParticles(this.player.x, this.player.y - 10, 0x6ee7ff, 8);
        sfx.doubleJump();
      }
    }

    // Variable jump height when releasing early
    const jumpHeld = this.touchInput.jumpHeld || this.keys?.up.isDown || this.keys?.w.isDown || this.keys?.space.isDown;
    if (!jumpHeld && body.velocity.y < -240) {
      body.setVelocityY(body.velocity.y * 0.88);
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

    // Procedural single-frame animation (bob, tilt, squash/stretch recovery)
    const speedRatio = Math.abs(body.velocity.x) / moveSpeed;
    if (onFloor && speedRatio > 0.15) {
      st.bobTime += dt * 13;
      const targetSx = 0.68 + Math.sin(st.bobTime) * 0.025;
      const targetSy = 0.68 - Math.sin(st.bobTime) * 0.03;
      this.player.scaleX = Phaser.Math.Linear(this.player.scaleX, targetSx, 0.28);
      this.player.scaleY = Phaser.Math.Linear(this.player.scaleY, targetSy, 0.28);
      this.player.angle = Phaser.Math.Linear(this.player.angle, st.facing * 5 * speedRatio, 0.25);
    } else {
      this.player.scaleX = Phaser.Math.Linear(this.player.scaleX, 0.68, 0.2);
      this.player.scaleY = Phaser.Math.Linear(this.player.scaleY, 0.68, 0.2);
      const airTilt = !onFloor ? st.facing * Phaser.Math.Clamp(body.velocity.y * 0.014, -8, 8) : 0;
      const atkTilt = st.attackAnimTimer > 0 ? st.facing * 12 : 0;
      this.player.angle = Phaser.Math.Linear(this.player.angle, airTilt + atkTilt, 0.28);
    }

    // Pit fall check
    if (this.player.y > 820) {
      this.damagePlayer(22, 0, true);
      if (!this.isGameOver) {
        this.player.setPosition(this.respawnX, this.respawnY);
        this.player.body.setVelocity(0, 0);
      }
    }

    // Arena lock clamp during boss fight
    if (this.bossTriggered && !this.bossDefeated) {
      const minX = this.levelData.arenaStart - 20;
      if (this.player.x < minX) {
        this.player.x = minX;
      }
    }
  }

  performSpearAttack() {
    const st = this.playerStats;
    st.attackCooldown = 0.28;
    st.attackAnimTimer = 0.16;
    sfx.spear();

    const dir = st.facing;
    const hitX = this.player.x + dir * 64;
    const hitY = this.player.y - 64;

    // Glowing spear slash visual
    const slash = this.add.image(hitX, hitY, "fx_slash")
      .setFlipX(dir < 0)
      .setScale(0.95)
      .setDepth(12)
      .setBlendMode("ADD");
    this.tweens.add({
      targets: slash,
      x: hitX + dir * 24,
      alpha: 0,
      scaleX: 1.25,
      scaleY: 1.15,
      duration: 150,
      onComplete: () => slash.destroy(),
    });

    // Hitbox check against enemies & boss
    const hitRect = new Phaser.Geom.Rectangle(hitX - 66, hitY - 58, 132, 116);
    const allTargets = [...this.enemyGroup.getChildren()];
    if (this.bossEntity && this.bossEntity.active) allTargets.push(this.bossEntity);

    for (const target of allTargets) {
      if (!target.active) continue;
      const bounds = target.getBounds();
      if (Phaser.Geom.Intersects.RectangleToRectangle(hitRect, bounds)) {
        if (target === this.bossEntity) {
          this.damageBoss(26, dir);
        } else {
          this.damageEnemy(target, 28, dir);
        }
        st.energy = Math.min(st.maxEnergy, st.energy + 8);
      }
    }
  }

  performCrystalBolt() {
    const st = this.playerStats;
    if (st.energy < 32) {
      this.showToast("CRYSTAL ENERGY RECHARGING");
      return;
    }
    st.energy -= 32;
    st.specialCooldown = 0.48;
    st.attackAnimTimer = 0.2;
    sfx.crystalBolt();

    const dir = st.facing;
    const bolt = this.playerBolts.create(this.player.x + dir * 52, this.player.y - 68, "fx_crystal_bolt");
    bolt.setFlipX(dir < 0);
    bolt.setDepth(12);
    bolt.setBlendMode("ADD");
    bolt.body.setVelocityX(dir * 720);
    bolt.setData("pierce", 2);
    bolt.setData("hitSet", new Set());
    bolt.setData("born", this.elapsed);

    this.burstParticles(this.player.x + dir * 44, this.player.y - 68, 0x6ee7ff, 8);
    this.emitHud();
  }

  updateEnemies(dt) {
    const px = this.player.x;
    const py = this.player.y;

    for (const enemy of this.enemyGroup.getChildren()) {
      if (!enemy.active) continue;
      const ai = enemy.getData("ai");
      if (!ai) continue;

      if (ai.hitFlash > 0) {
        ai.hitFlash -= dt;
        if (ai.hitFlash <= 0) enemy.clearTint();
      }

      const dist = Phaser.Math.Distance.Between(enemy.x, enemy.y, px, py);
      if (dist > 1100) {
        enemy.body.setVelocityX(0);
        continue;
      }

      if (ai.flyer) {
        // Floating void-jellyfish swoop & plasma spit
        const targetX = dist < 440 ? px : (ai.minX + ai.maxX) * 0.5 + Math.sin(this.elapsed * 1.4 + ai.bobPhase) * 140;
        const targetY = dist < 320 ? Math.min(this.levelData.groundY - 70, py - 90) : ai.homeY + Math.sin(this.elapsed * 2.6 + ai.bobPhase) * 34;
        const dx = targetX - enemy.x;
        const dy = targetY - enemy.y;
        enemy.body.setVelocity(
          Phaser.Math.Clamp(dx * 1.8, -ai.speed, ai.speed),
          Phaser.Math.Clamp(dy * 2.2, -130, 130)
        );
        enemy.setFlipX(dx < 0);
      } else {
        // Ground patrol or chase
        if (dist < 430 && Math.abs(py - enemy.y) < 150) {
          const chaseDir = px < enemy.x ? -1 : 1;
          if (ai.ranged && dist < 240) {
            enemy.body.setVelocityX(0);
          } else {
            enemy.body.setVelocityX(chaseDir * ai.speed);
          }
          enemy.setFlipX(chaseDir < 0);
        } else {
          if (enemy.x <= ai.minX) ai.dir = 1;
          if (enemy.x >= ai.maxX) ai.dir = -1;
          enemy.body.setVelocityX(ai.dir * ai.speed * 0.72);
          enemy.setFlipX(ai.dir < 0);
        }
      }

      // Procedural bob animation
      const moving = Math.abs(enemy.body.velocity.x) > 15;
      const b = ai.baseScale;
      if (moving) {
        const wave = Math.sin(this.elapsed * 10 + ai.bobPhase);
        enemy.setScale(b + wave * 0.02, b - wave * 0.025);
      } else {
        enemy.setScale(b, b);
      }

      // Ranged enemies fire crimson plasma orbs
      if (ai.ranged && dist < 520) {
        ai.shootCd -= dt;
        if (ai.shootCd <= 0) {
          ai.shootCd = Math.max(1.3, 2.5 - this.levelId * 0.04);
          this.fireEnemyOrb(enemy.x, enemy.y - 68, px, py - 58, 340 + this.levelId * 6, ai.dmg);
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
    const spawnY = b.type === "maw" ? this.levelData.groundY - 210 : this.levelData.groundY - 8;

    const boss = this.physics.add.sprite(spawnX, spawnY, b.key);
    boss.setOrigin(0.5, 1);
    boss.setScale(b.scale);
    boss.setFlipX(true);
    boss.setDepth(9);
    boss.setCollideWorldBounds(true);

    const bw = boss.width * 0.52;
    const bh = boss.height * 0.84;
    boss.body.setSize(bw, bh);
    boss.body.setOffset((boss.width - bw) / 2, boss.height - bh - 3);

    if (b.type === "maw") {
      boss.body.setAllowGravity(false);
    }

    this.physics.add.collider(boss, this.groundGroup);
    this.physics.add.overlap(this.player, boss, () => {
      if (!boss.active) return;
      this.damagePlayer(22, this.player.x < boss.x ? -1 : 1);
    });
    this.physics.add.overlap(this.playerBolts, boss, (bolt) => {
      if (!bolt.active || !boss.active) return;
      const hitSet = bolt.getData("hitSet");
      if (hitSet && hitSet.has(boss)) return;
      if (hitSet) hitSet.add(boss);
      this.damageBoss(42, bolt.body.velocity.x >= 0 ? 1 : -1);
      this.burstParticles(bolt.x, bolt.y, 0x6ee7ff, 12);
      bolt.destroy();
    });

    boss.setData("boss", {
      ...b,
      maxHp: b.hp,
      phase: 1,
      actionTimer: 1.4,
      hitFlash: 0,
      enraged: false,
    });

    this.bossEntity = boss;
    sfx.bossRoar();
    this.cameras.main.shake(320, 0.008);
    this.showBanner(b.name, b.subtitle);
    this.emitHud();
  }

  updateBoss(dt) {
    if (!this.bossEntity || !this.bossEntity.active) return;
    const boss = this.bossEntity;
    const st = boss.getData("boss");

    if (st.hitFlash > 0) {
      st.hitFlash -= dt;
      if (st.hitFlash <= 0) {
        boss.setTint(st.enraged ? 0xff99a8 : 0xffffff);
        if (!st.enraged) boss.clearTint();
      }
    }

    // Phase 2 rage at 50% HP
    if (!st.enraged && st.hp <= st.maxHp * 0.5) {
      st.enraged = true;
      st.phase = 2;
      sfx.bossRoar();
      this.cameras.main.shake(260, 0.01);
      this.burstParticles(boss.x, boss.y - 100, 0xff1a35, 24);
      this.showToast(`${st.name} ENRAGES!`);
    }

    const px = this.player.x;
    const py = this.player.y;
    const dir = px < boss.x ? -1 : 1;
    boss.setFlipX(dir < 0);

    // Arena clamp for boss
    const minX = this.levelData.arenaStart + 60;
    const maxX = this.levelData.length - 80;
    if (boss.x < minX) boss.x = minX;
    if (boss.x > maxX) boss.x = maxX;

    // Hover movement for Abyssal Maw
    if (st.type === "maw") {
      const hoverX = Phaser.Math.Clamp(px + Math.sin(this.elapsed * 1.4) * 260, minX, maxX);
      const hoverY = this.levelData.groundY - 220 + Math.sin(this.elapsed * 2.5) * 65;
      boss.body.setVelocity((hoverX - boss.x) * 1.7, (hoverY - boss.y) * 2.0);
    } else {
      // Gentle pursuit between attacks
      const dist = Math.abs(px - boss.x);
      if (dist > 170) {
        boss.body.setVelocityX(Phaser.Math.Linear(boss.body.velocity.x, dir * st.speed * (st.enraged ? 1.25 : 0.9), 0.08));
      } else {
        boss.body.setVelocityX(boss.body.velocity.x * 0.9);
      }
    }

    // Subtle boss breathing animation
    const pulse = Math.sin(this.elapsed * (st.enraged ? 9 : 5)) * 0.025;
    boss.setScale(st.scale + pulse, st.scale - pulse);

    st.actionTimer -= dt;
    if (st.actionTimer > 0) return;

    const rate = st.enraged ? 0.72 : 1.0;
    const roll = Math.random();

    if (st.type === "leviathan") {
      if (roll < 0.5) {
        // Charge dash
        boss.body.setVelocityX(dir * 460);
        st.actionTimer = 1.5 * rate;
      } else {
        // Leap & dual shockwave
        boss.body.setVelocity(dir * 260, -580);
        this.time.delayedCall(620, () => {
          if (!boss.active) return;
          this.cameras.main.shake(180, 0.006);
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x - 400, this.levelData.groundY - 40, 380, 20, "fx_boss_wave");
          this.fireEnemyOrb(boss.x, this.levelData.groundY - 40, boss.x + 400, this.levelData.groundY - 40, 380, 20, "fx_boss_wave");
        });
        st.actionTimer = 2.1 * rate;
      }
    } else if (st.type === "maw") {
      // 5-way radial crimson burst
      for (let i = -2; i <= 2; i++) {
        const a = Phaser.Math.Angle.Between(boss.x, boss.y - 60, px, py - 50) + i * 0.24;
        this.fireEnemyOrb(boss.x, boss.y - 60, boss.x + Math.cos(a) * 200, boss.y - 60 + Math.sin(a) * 200, 340, 18);
      }
      st.actionTimer = 1.9 * rate;
    } else if (st.type === "general") {
      if (roll < 0.45) {
        // Triple red energy slash wave
        for (let i = 0; i < 3; i++) {
          this.time.delayedCall(i * 150, () => {
            if (!boss.active) return;
            this.fireEnemyOrb(boss.x + dir * 40, boss.y - 95, px, py - 55, 440, 22, "fx_boss_wave");
          });
        }
        st.actionTimer = 2.0 * rate;
      } else {
        // Shield dash lunge
        boss.body.setVelocity(dir * 520, -240);
        st.actionTimer = 1.6 * rate;
      }
    } else if (st.type === "princess") {
      if (roll < 0.48) {
        // Shadow-blink teleport across arena
        this.burstParticles(boss.x, boss.y - 90, 0xff2a55, 16);
        const nx = Phaser.Math.Clamp(px + (Math.random() < 0.5 ? 260 : -260), minX, maxX);
        boss.setPosition(nx, this.levelData.groundY - 12);
        this.burstParticles(boss.x, boss.y - 90, 0xff2a55, 16);
        this.fireEnemyOrb(boss.x, boss.y - 100, px, py - 60, 420, 20);
        st.actionTimer = 1.5 * rate;
      } else {
        // Fan of 4 crimson orbs
        for (let i = -1.5; i <= 1.5; i += 1) {
          const a = Phaser.Math.Angle.Between(boss.x, boss.y - 90, px, py - 50) + i * 0.18;
          this.fireEnemyOrb(boss.x, boss.y - 90, boss.x + Math.cos(a) * 200, boss.y - 90 + Math.sin(a) * 200, 390, 18);
        }
        st.actionTimer = 1.8 * rate;
      }
    } else if (st.type === "queen") {
      if (roll < 0.5) {
        // Crimson barrage from above
        for (let i = 0; i < 5; i++) {
          const rx = Phaser.Math.Clamp(px - 220 + i * 110, minX, maxX);
          this.time.delayedCall(i * 110, () => {
            if (!boss.active) return;
            this.fireEnemyOrb(rx, 40, rx, this.levelData.groundY, 420, 20);
          });
        }
        st.actionTimer = 2.1 * rate;
      } else {
        // Sweeping dark-crystal fan
        for (let i = -2; i <= 2; i++) {
          const a = Phaser.Math.Angle.Between(boss.x, boss.y - 120, px, py - 60) + i * 0.2;
          this.fireEnemyOrb(boss.x, boss.y - 120, boss.x + Math.cos(a) * 200, boss.y - 120 + Math.sin(a) * 200, 410, 20, "fx_boss_wave");
        }
        st.actionTimer = 1.9 * rate;
      }
    } else if (st.type === "king") {
      // Final Boss: King Kthar
      if (roll < 0.34) {
        // Royal cleave dash + wave
        boss.body.setVelocity(dir * 540, -180);
        this.fireEnemyOrb(boss.x, boss.y - 110, px, py - 60, 480, 24, "fx_boss_wave");
        st.actionTimer = 1.5 * rate;
      } else if (roll < 0.68) {
        // Red-Sun meteor rain
        const count = st.enraged ? 7 : 5;
        for (let i = 0; i < count; i++) {
          const rx = minX + ((maxX - minX) * (i + 0.5)) / count;
          this.time.delayedCall(i * 100, () => {
            if (!boss.active) return;
            this.fireEnemyOrb(rx, 20, rx + (Math.random() - 0.5) * 80, this.levelData.groundY, 450, 22);
          });
        }
        st.actionTimer = 2.0 * rate;
      } else {
        // 8-way Dark Crown radial nova
        const rays = st.enraged ? 10 : 6;
        for (let i = 0; i < rays; i++) {
          const a = (Math.PI * 2 * i) / rays;
          this.fireEnemyOrb(boss.x, boss.y - 120, boss.x + Math.cos(a) * 200, boss.y - 120 + Math.sin(a) * 200, 390, 22);
        }
        st.actionTimer = 1.9 * rate;
      }
    }
  }

  updateFallingRocks(dt) {
    for (const rz of this.rockTimers) {
      if (Math.abs(this.player.x - rz.x) > 540) continue;
      rz.timer -= dt;
      if (rz.timer <= 0) {
        rz.timer = rz.cooldown;
        // Brief warning indicator at ceiling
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
    const camLeft = this.cameras.main.scrollX - 200;
    const camRight = this.cameras.main.scrollX + 1480;
    for (const grp of [this.playerBolts, this.enemyShots]) {
      for (const s of grp.getChildren()) {
        const born = s.getData("born") || 0;
        if (s.x < camLeft || s.x > camRight || s.y < -120 || s.y > 820 || this.elapsed - born > 4.2) {
          s.destroy();
        }
      }
    }
  }

  damageEnemy(enemy, amount, pushDir) {
    const ai = enemy.getData("ai");
    if (!ai) return;
    ai.hp -= amount;
    ai.hitFlash = 0.14;
    enemy.setTint(0xff5566);
    enemy.body.setVelocityX(pushDir * 210);
    if (!ai.flyer) enemy.body.setVelocityY(-160);
    sfx.hit();

    if (ai.hp <= 0) {
      this.score += ai.score;
      sfx.enemyDie();
      this.burstParticles(enemy.x, enemy.y - 54, 0xff2238, 16);
      // 18% chance to drop a health or energy crystal
      if (Math.random() < 0.18) {
        const kind = Math.random() < 0.5 ? "health" : "energy";
        const drop = this.pickupGroup.create(enemy.x, enemy.y - 26, kind === "health" ? "fx_health" : "fx_energy");
        drop.setDepth(5);
        drop.setData("kind", kind);
      }
      enemy.destroy();
      this.emitHud();
    }
  }

  damageBoss(amount, pushDir) {
    if (!this.bossEntity || !this.bossEntity.active) return;
    const st = this.bossEntity.getData("boss");
    st.hp = Math.max(0, st.hp - amount);
    st.hitFlash = 0.12;
    this.bossEntity.setTint(0xffffff);
    this.bossEntity.body.setVelocityX(pushDir * 110);
    sfx.hit();
    this.emitHud();

    if (st.hp <= 0) {
      this.score += 1500 + this.levelId * 120;
      sfx.bossDefeat();
      this.cameras.main.shake(480, 0.014);
      this.burstParticles(this.bossEntity.x, this.bossEntity.y - 110, 0xff2238, 36);
      this.burstParticles(this.bossEntity.x, this.bossEntity.y - 110, 0x6ee7ff, 22);
      this.bossEntity.destroy();
      this.bossEntity = null;
      this.bossDefeated = true;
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

  damagePlayer(amount, pushDir, bypassInvuln = false) {
    const st = this.playerStats;
    if ((!bypassInvuln && st.invulnTimer > 0) || this.isGameOver || this.isLevelComplete) return;

    st.hp = Math.max(0, st.hp - amount);
    st.invulnTimer = 1.05;
    this.player.setTint(0xff3344);
    this.time.delayedCall(140, () => {
      if (this.player?.active) this.player.clearTint();
    });
    if (pushDir !== 0) {
      this.player.body.setVelocity(pushDir * 240, -280);
    }
    sfx.playerHurt();
    this.cameras.main.shake(180, 0.007);
    this.emitHud();

    if (st.hp <= 0) {
      this.isGameOver = true;
      this.player.body.setVelocity(0, 0);
      this.physics.pause();
      this.events.emit("game-over", { levelId: this.levelId, score: this.score });
    }
  }

  completeLevel() {
    this.isLevelComplete = true;
    this.score += 500 + this.levelId * 50;
    recordLevelClear(this.levelId, this.score);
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
      score: this.score,
      levelId: this.levelId,
      levelTitle: this.levelData.title,
      actName: this.levelData.actInfo.name,
      boss: bossData ? { name: bossData.name, subtitle: bossData.subtitle, hp: bossData.hp, maxHp: bossData.maxHp } : null,
    });
  }
}
