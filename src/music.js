// Background music director for Dark Crown of Kthar.
// Self-contained: watches which scene is active and what the GameScene state is,
// and crossfades between tracks. GameScene itself needs no changes.

const MUSIC_PREF_KEY = "dark_crown_of_kthar_music_v1";

export const MUSIC_FILES = [
  "menu_theme",
  "act1_wasteland",
  "act2_caves",
  "act3_city",
  "act4_palace",
  "boss_battle",
  "boss_final",
  "stinger_victory",
  "stinger_gameover",
];

const ACT_TRACKS = {
  1: "act1_wasteland",
  2: "act2_caves",
  3: "act3_city",
  4: "act4_palace",
};

// Music sits under the sound effects.
const TRACK_VOLUME = {
  menu_theme: 0.36,
  act1_wasteland: 0.34,
  act2_caves: 0.36,
  act3_city: 0.34,
  act4_palace: 0.34,
  boss_battle: 0.38,
  boss_final: 0.38,
};
const STINGER_VOLUME = 0.5;
const FADE_MS = 1100;

function readPref() {
  try {
    return localStorage.getItem(MUSIC_PREF_KEY) === "off";
  } catch {
    return false;
  }
}

function writePref(muted) {
  try {
    localStorage.setItem(MUSIC_PREF_KEY, muted ? "off" : "on");
  } catch {
    // Ignore storage errors (private mode etc.)
  }
}

export function preloadMusic(scene) {
  for (const name of MUSIC_FILES) {
    scene.load.audio(`music_${name}`, [
      `./assets/music/${name}.ogg`,
      `./assets/music/${name}.mp3`,
    ]);
  }
}

class MusicDirector {
  constructor() {
    this.game = null;
    this.muted = readPref();
    this.unlocked = false;
    this.currentKey = null; // logical track name currently playing (or intended)
    this.current = null; // Phaser sound
    this.fading = []; // sounds fading out
    this.stingerPlayed = null; // "victory" | "gameover" | null for current end state
    this.listeners = new Set();
    this.duck = 1;
    this.lastTick = 0;
  }

  install(game) {
    if (this.game) return;
    this.game = game;
    window.__DARK_CROWN_MUSIC__ = this;

    const unlock = () => this.unlock();
    // Browser autoplay rules: audio may only start from a user gesture.
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("touchend", unlock, true);
    window.addEventListener("mousedown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    if (game.sound && typeof game.sound.once === "function") {
      game.sound.once("unlocked", unlock);
    }

    game.events.on("poststep", () => this.tick());
  }

  unlock() {
    const snd = this.game?.sound;
    if (snd && snd.context && snd.context.state === "suspended") {
      snd.context.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      // Start whatever the current screen wants.
      this.lastTick = 0;
      this.tick(true);
    } else if (this.current && !this.current.isPlaying && !this.muted && this.currentKey) {
      try { this.current.play(); } catch { /* ignore */ }
    }
  }

  isAudioReady() {
    const snd = this.game?.sound;
    if (!snd) return false;
    if (snd.locked) return false;
    if (snd.context && snd.context.state !== "running") return false;
    return true;
  }

  // ---------- state inspection ----------
  activeScene(key) {
    const s = this.game.scene.getScene(key);
    return s && this.game.scene.isActive(key) ? s : null;
  }

  computeDesired() {
    const g = this.game;
    if (this.activeScene("VictoryScene")) {
      return { track: null, end: "victory", scene: "victory" };
    }
    const gs = this.activeScene("GameScene");
    if (gs && gs.levelData) {
      if (gs.isGameOver) return { track: null, end: "gameover", scene: "game", gs };
      if (gs.isLevelComplete) return { track: null, end: "victory", scene: "game", gs };
      const act = gs.levelData.act || 1;
      let track = ACT_TRACKS[act] || "act1_wasteland";
      if (gs.levelData.boss && gs.bossTriggered && !gs.bossDefeated) {
        track = gs.levelId === 25 ? "boss_final" : "boss_battle";
      }
      return { track, end: null, scene: "game", gs };
    }
    if (this.activeScene("TitleScene") || this.activeScene("LevelSelectScene")) {
      return { track: "menu_theme", end: null, scene: "menu" };
    }
    // Transitional frame (e.g. scene restart): keep whatever is playing.
    return null;
  }

  tick(force = false) {
    if (!this.game) return;
    const now = performance.now();
    if (!force && now - this.lastTick < 120) return;
    this.lastTick = now;

    const want = this.computeDesired();
    if (!want) return;

    if (want.end) {
      this.handleEnd(want.end);
      return;
    }
    this.stingerPlayed = null;
    this.setDuck(1);

    if (want.track !== this.currentKey) {
      this.playTrack(want.track);
    } else if (this.current && this.isAudioReady() && !this.current.isPlaying && !this.current.pendingRemove) {
      // Track was requested before audio unlocked; start it now.
      try { this.current.play({ loop: true, volume: this.targetVolume(want.track) }); } catch { /* ignore */ }
    }
  }

  handleEnd(kind) {
    if (this.stingerPlayed !== kind) {
      this.stingerPlayed = kind;
      this.playStinger(kind === "victory" ? "stinger_victory" : "stinger_gameover");
    }
    // Fade the loop out under the stinger.
    this.setDuck(0);
  }

  targetVolume(key) {
    if (this.muted) return 0;
    return (TRACK_VOLUME[key] ?? 0.34) * this.duck;
  }

  setDuck(v) {
    if (this.duck === v) return;
    this.duck = v;
    if (this.current) this.fadeTo(this.current, this.targetVolume(this.currentKey), 700);
  }

  playTrack(key) {
    const prev = this.current;
    this.currentKey = key;
    this.current = null;
    if (prev) this.fadeOutAndStop(prev, FADE_MS);

    const cacheKey = `music_${key}`;
    if (!this.game.cache.audio.exists(cacheKey)) return;
    const snd = this.game.sound.add(cacheKey, { loop: true, volume: 0 });
    this.current = snd;
    if (!this.isAudioReady()) return; // will start on unlock / next tick
    try {
      snd.play({ loop: true, volume: 0 });
    } catch { /* ignore */ }
    this.fadeTo(snd, this.targetVolume(key), prev ? FADE_MS : 900);
  }

  playStinger(name) {
    if (this.muted || !this.isAudioReady()) return;
    const cacheKey = `music_${name}`;
    if (!this.game.cache.audio.exists(cacheKey)) return;
    try {
      const s = this.game.sound.add(cacheKey, { loop: false, volume: STINGER_VOLUME });
      s.once("complete", () => s.destroy());
      s.play();
    } catch { /* ignore */ }
  }

  fadeTo(snd, target, ms) {
    if (!snd) return;
    if (snd.__fadeTimer) {
      clearInterval(snd.__fadeTimer);
      snd.__fadeTimer = null;
    }
    const start = snd.volume || 0;
    const t0 = performance.now();
    if (ms <= 0) {
      snd.setVolume(target);
      return;
    }
    snd.__fadeTimer = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      try { snd.setVolume(start + (target - start) * k); } catch { /* ignore */ }
      if (k >= 1) {
        clearInterval(snd.__fadeTimer);
        snd.__fadeTimer = null;
      }
    }, 40);
  }

  fadeOutAndStop(snd, ms) {
    this.fading.push(snd);
    this.fadeTo(snd, 0, ms);
    setTimeout(() => {
      if (snd.__fadeTimer) clearInterval(snd.__fadeTimer);
      try { snd.stop(); snd.destroy(); } catch { /* ignore */ }
      this.fading = this.fading.filter((s) => s !== snd);
    }, ms + 80);
  }

  // ---------- toggle ----------
  toggleMute() {
    this.muted = !this.muted;
    writePref(this.muted);
    this.unlock();
    if (this.current) this.fadeTo(this.current, this.targetVolume(this.currentKey), 250);
    if (this.muted) {
      for (const s of this.fading) {
        try { s.setVolume(0); } catch { /* ignore */ }
      }
    }
    for (const fn of this.listeners) fn(this.muted);
    return this.muted;
  }

  label() {
    return this.muted ? "MUSIC: OFF" : "MUSIC: ON";
  }

  /** Adds a music on/off text button in the bloody black/silver HUD style. */
  addToggleButton(scene, opts = {}) {
    const btn = scene.add.text(0, 0, this.label(), {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: opts.fontSize || "12px",
      fontStyle: "bold",
      color: opts.color || "#e6c5c9",
      backgroundColor: "#1b080c",
      padding: { x: opts.padX ?? 8, y: opts.padY ?? 4 },
    }).setOrigin(1, 0).setInteractive({ useHandCursor: true }).setDepth(opts.depth ?? 20);
    const refresh = () => {
      if (btn.active) btn.setText(this.label());
    };
    btn.on("pointerdown", () => {
      this.toggleMute();
      refresh();
    });
    this.listeners.add(refresh);
    scene.events.once("shutdown", () => this.listeners.delete(refresh));
    return btn;
  }

  debugState() {
    const playing = this.game.sound.getAllPlaying().map((s) => s.key);
    return { currentKey: this.currentKey, muted: this.muted, unlocked: this.unlocked, playing };
  }
}

export const music = new MusicDirector();
