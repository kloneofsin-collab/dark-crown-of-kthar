import { loadSave, setMuted } from "./storage.js";

class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = loadSave().muted;
    this.noiseBuffer = null;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.5, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    setMuted(this.muted);
    return this.muted;
  }

  tone(freq, endFreq, duration, type = "sawtooth", volume = 0.14, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration, filterFreq = 1200, volume = 0.12, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  jump() {
    this.tone(210, 460, 0.13, "triangle", 0.12);
  }

  doubleJump() {
    this.tone(320, 680, 0.14, "sine", 0.12);
  }

  spear() {
    this.noise(0.11, 2200, 0.13);
    this.tone(540, 180, 0.1, "sawtooth", 0.08);
  }

  crystalBolt() {
    this.tone(880, 320, 0.22, "sine", 0.14);
    this.tone(1320, 660, 0.18, "triangle", 0.09, 0.02);
  }

  hit() {
    this.noise(0.08, 900, 0.15);
    this.tone(190, 75, 0.09, "square", 0.11);
  }

  enemyDie() {
    this.noise(0.16, 600, 0.14);
    this.tone(240, 55, 0.22, "sawtooth", 0.11);
  }

  playerHurt() {
    this.tone(160, 60, 0.22, "sawtooth", 0.16);
    this.noise(0.14, 500, 0.14);
  }

  pickup() {
    this.tone(520, 780, 0.1, "sine", 0.11);
    this.tone(780, 1040, 0.12, "sine", 0.1, 0.08);
  }

  checkpoint() {
    this.tone(440, 440, 0.14, "triangle", 0.12, 0);
    this.tone(554, 554, 0.14, "triangle", 0.12, 0.1);
    this.tone(659, 880, 0.28, "sine", 0.13, 0.2);
  }

  bossRoar() {
    this.tone(130, 52, 0.45, "sawtooth", 0.18);
    this.noise(0.38, 350, 0.14);
  }

  bossDefeat() {
    const notes = [261, 329, 392, 523, 659, 784];
    notes.forEach((n, i) => {
      this.tone(n, n * 1.02, 0.24, "triangle", 0.12, i * 0.09);
    });
  }

  levelClear() {
    this.tone(392, 392, 0.15, "triangle", 0.12, 0);
    this.tone(494, 494, 0.15, "triangle", 0.12, 0.12);
    this.tone(587, 784, 0.32, "sine", 0.14, 0.24);
  }

  click() {
    this.tone(420, 260, 0.06, "triangle", 0.08);
  }

  heavySlash() {
    this.tone(240, 72, 0.22, "sawtooth", 0.2);
    this.noise(0.14, 0.14);
  }

  daggerSlash() {
    this.tone(760, 290, 0.08, "triangle", 0.13);
    this.noise(0.05, 0.08);
  }

  lanceThrust() {
    this.tone(540, 190, 0.14, "sine", 0.16);
    this.tone(860, 420, 0.09, "triangle", 0.1);
  }

  bite() {
    this.tone(180, 62, 0.13, "sawtooth", 0.18);
    this.noise(0.09, 0.14);
  }

  grab() {
    this.tone(150, 95, 0.18, "square", 0.14);
    this.tone(110, 70, 0.22, "sawtooth", 0.12);
  }

  grabBreak() {
    this.tone(320, 680, 0.16, "triangle", 0.18);
    this.noise(0.08, 0.1);
  }

  extraLife() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, f * 1.06, 0.14, "triangle", 0.18), i * 75);
    });
  }

  weaponPickup() {
    [392, 523, 659, 880].forEach((f, i) => {
      setTimeout(() => this.tone(f, f * 1.04, 0.13, "sawtooth", 0.14), i * 65);
    });
  }
}

export const sfx = new SoundFX();
