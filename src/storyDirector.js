// Story director for Dark Crown of Kthar.
//
// Adds the opening cutscene, act cards, level story beats, boss dialogue,
// mid-level lore and the ending, WITHOUT modifying GameScene / TitleScene.
// It wraps a few GameScene prototype methods and the ScenePlugin.start used
// to reach the VictoryScene, and renders everything in its own overlay scene
// ("StoryScene") that sits above the game and the HUD.
//
// Music: the music director watches GameScene flags. While blocking story is
// on screen during a level, GameScene.isPaused is set (the HUD pause overlay
// is hidden meanwhile), so level music keeps playing and boss music starts
// when the boss dialogue ends and the fight begins.

import { GameScene } from "./scenes/GameScene.js";
import { TitleScene } from "./scenes/TitleScene.js";
import { getSafeInsets } from "./fullscreen.js";
import {
  SPEAKERS,
  OPENING,
  ACT_CARDS,
  LEVEL_STORY,
  BOSS_STORY,
  ENDING,
  MUSIC_CREDITS,
} from "./story.js";

const STORE_KEY = "dark_crown_of_kthar_story_v1";
const FONT = "'Cinzel', Georgia, serif";
const FONT_DECO = "'Cinzel Decorative', Georgia, serif";
const SEEN_AUTOSKIP_MS = 1100; // replays: a seen beat lingers briefly, tap skips at once
const TYPE_CPS = 48;

// ------------------------------------------------------------------ storage
function loadStorySave() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    return {
      introSeen: !!raw.introSeen,
      endingSeen: !!raw.endingSeen,
      skipAll: !!raw.skipAll,
      levels: raw.levels && typeof raw.levels === "object" ? raw.levels : {},
      bosses: raw.bosses && typeof raw.bosses === "object" ? raw.bosses : {},
    };
  } catch {
    return { introSeen: false, endingSeen: false, skipAll: false, levels: {}, bosses: {} };
  }
}

function saveStorySave(s) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(s));
  } catch {
    // ignore
  }
}

export const storyState = {
  data: loadStorySave(),
  reload() {
    this.data = loadStorySave();
    return this.data;
  },
  mark(kind, id) {
    if (kind === "level") this.data.levels[id] = true;
    else if (kind === "boss") this.data.bosses[id] = true;
    else if (kind === "intro") this.data.introSeen = true;
    else if (kind === "ending") this.data.endingSeen = true;
    saveStorySave(this.data);
  },
  setSkipAll(v) {
    this.data.skipAll = !!v;
    saveStorySave(this.data);
  },
};

// ------------------------------------------------------------------ overlay scene
class StoryScene extends Phaser.Scene {
  constructor() {
    super({ key: "StoryScene" });
  }

  create() {
    this.mode = null; // "block" | "lore" | null
    this.seq = null;
    this.root = this.add.container(0, 0).setDepth(1000);
    this.loreRoot = this.add.container(0, 0).setDepth(900);
    this.blocker = this.add.zone(0, 0, 10, 10).setOrigin(0).setDepth(990);
    this.blocker.on("pointerdown", (p) => this.onBlockerDown(p));
    this.blocker.on("pointerup", () => this.onBlockerUp());
    this.blocker.disableInteractive();

    this.scale.on("resize", this.layout, this);
    this.events.once("shutdown", () => this.scale.off("resize", this.layout, this));
    director.overlay = this;
    director.onOverlayReady(this);
  }

  update(_, delta) {
    if (this.mode === "block" && this.seq) {
      this.tickType(delta);
      const step = this.currentStep();
      if (step?.kind === "exchange" || step?.kind === "line") {
        if (director.reframingNeeded) {
          director.reframingNeeded = false;
          this.layout();
        }
      }
    }
    if (this.loreQueue) this.tickLore(delta);
  }

  // -------------------------------------------------------- blocking sequences
  /**
   * seq: { kind, steps: [...], seen, skippable, onDone, holdGame }
   * step: panel {bg, layers, cast, caption, text} | card {title, name, text, bg}
   *     | line {who, text} | exchange {lines:[...]} | credits {}
   */
  play(seq) {
    this.clearBlock();
    this.hideLore(true);
    this.seq = seq;
    this.mode = "block";
    this.stepIndex = -1;
    this.lineIndex = 0;
    this.blocker.setInteractive();
    this.buildChrome();
    this.nextStep();
    this.layout();
  }

  buildChrome() {
    const g = this.add.graphics();
    this.chrome = this.add.container(0, 0);
    this.chromeBg = g;
    this.root.add(this.chrome);

    // SKIP button (tap = skip this sequence, hold = toggle skip-all-story)
    this.skipBtn = this.add.container(0, 0);
    this.skipBg = this.add.rectangle(0, 0, 92, 34, 0x16070a, 0.92).setStrokeStyle(2, 0xa81d2d);
    this.skipLabel = this.add.text(0, 0, "SKIP ▸", {
      fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: "#f0d4d8",
    }).setOrigin(0.5);
    this.skipBtn.add([this.skipBg, this.skipLabel]);
    this.skipBtn.setSize(92, 34);
    this.skipZone = this.add.zone(0, 0, 104, 46).setInteractive({ useHandCursor: true });
    this.skipZone.on("pointerdown", (p, x, y, ev) => {
      ev?.stopPropagation?.();
      this.skipHeld = false;
      this.skipDownAt = performance.now();
      // Wall-clock hold, so a slow frame rate never stretches the long press.
      clearTimeout(this.skipHoldWall);
      this.skipHoldWall = setTimeout(() => {
        if (this.mode !== "block") return;
        this.skipHeld = true;
        this.toggleSkipAll();
      }, 750);
    });
    this.skipZone.on("pointerup", (p, x, y, ev) => {
      ev?.stopPropagation?.();
      this.skipHoldTimer?.remove(false);
      clearTimeout(this.skipHoldWall);
      if (!this.skipHeld) this.skipSequence();
    });
    this.skipZone.on("pointerout", () => { this.skipHoldTimer?.remove(false); clearTimeout(this.skipHoldWall); });
    this.skipHint = this.add.text(0, 0, "hold SKIP: turn off all story", {
      fontFamily: FONT, fontSize: "10px", color: "#b9929a",
    }).setOrigin(1, 0).setAlpha(0.8);
    this.root.add([this.skipBtn, this.skipZone, this.skipHint]);
    if (this.seq.skippable === false) {
      this.skipBtn.setVisible(false);
      this.skipZone.disableInteractive();
      this.skipHint.setVisible(false);
    }

    this.tapHint = this.add.text(0, 0, "TAP TO CONTINUE ▸", {
      fontFamily: FONT, fontSize: "12px", fontStyle: "bold", color: "#e6c5c9",
    }).setOrigin(1, 1).setAlpha(0);
    this.tweens.add({ targets: this.tapHint, alpha: { from: 0.35, to: 0.95 }, duration: 700, yoyo: true, repeat: -1 });
    this.root.add(this.tapHint);

    this.progress = this.add.text(0, 0, "", {
      fontFamily: FONT, fontSize: "12px", color: "#b9929a",
    }).setOrigin(0, 1);
    this.root.add(this.progress);
  }

  clearBlock() {
    this.autoTimer?.remove(false);
    this.autoTimer = null;
    this.skipHoldTimer?.remove(false);
    clearTimeout(this.skipHoldWall);
    this.skipHoldWall = null;
    if (this.panelTweens) for (const t of this.panelTweens) t.stop();
    this.panelTweens = null;
    this.root.removeAll(true);
    this.stepView = null;
    this.seq = null;
    if (this.mode === "block") this.mode = null;
    if (this.blocker.input) this.blocker.disableInteractive();
  }

  currentStep() {
    return this.seq?.steps[this.stepIndex];
  }

  nextStep() {
    this.stepIndex += 1;
    this.lineIndex = 0;
    if (!this.seq || this.stepIndex >= this.seq.steps.length) {
      this.finishSequence(false);
      return;
    }
    this.buildStep(this.currentStep());
    this.layout();
    this.startTyping();
  }

  buildStep(step) {
    if (this.stepView) {
      this.stepView.destroy(true);
      this.stepView = null;
    }
    if (this.panelTweens) for (const t of this.panelTweens) t.stop();
    this.panelTweens = [];
    this.bgLayers = [];
    this.bgImg = null;
    this.bgDim = null;
    this.fullBg = null;
    this.castImgs = [];
    this.box = null;
    this.cardText = null;
    const c = this.add.container(0, 0);
    this.stepView = c;
    this.root.addAt(c, 0);
    const w = this.scale.width;
    const h = this.scale.height;

    if (step.kind === "panel" || step.kind === "card") {
      this.fullBg = this.add.rectangle(0, 0, w, h, 0x050103, 1).setOrigin(0);
      c.add(this.fullBg);
      const bgKey = step.bg && this.textures.exists(step.bg) ? step.bg : "bg_sky_redsun";
      this.bgImg = this.add.image(0, 0, bgKey);
      c.add(this.bgImg);
      this.bgLayers = [];
      for (const key of step.layers || []) {
        if (!this.textures.exists(key)) continue;
        const ts = this.add.tileSprite(0, 0, w, h, key).setAlpha(key === "bg_far_spires" ? 0.9 : 0.85);
        this.bgLayers.push(ts);
        c.add(ts);
      }
      this.bgDim = this.add.rectangle(0, 0, w, h, 0x070204, step.kind === "card" ? 0.5 : 0.22).setOrigin(0);
      c.add(this.bgDim);
      this.castImgs = [];
      for (const m of step.cast || []) {
        if (!this.textures.exists(m.key)) continue;
        const img = this.add.image(0, 0, m.key).setOrigin(0.5, 1);
        if (m.key === "hero_zaryn" && this.textures.exists("hero_zaryn_sheet")) {
          // static portrait is fine
        }
        if (m.dim) img.setTint(0xc8909a).setAlpha(0.95);
        if (m.fallen) img.setAngle(90).setAlpha(0.8).setTint(0x884455);
        img.__m = m;
        this.castImgs.push(img);
        c.add(img);
      }
      // slow ken-burns drift
      this.panelTweens.push(this.tweens.add({ targets: this.bgImg, scale: "*=1.0", duration: 1 }));

      if (step.kind === "card") {
        this.cardRule1 = this.add.rectangle(0, 0, 10, 2, 0xc0c6ce, 0.9);
        this.cardRule2 = this.add.rectangle(0, 0, 10, 2, 0xc0c6ce, 0.9);
        this.cardTitle = this.add.text(0, 0, step.title, {
          fontFamily: FONT, fontSize: "20px", fontStyle: "bold", color: "#ff4255", letterSpacing: 6,
          stroke: "#1c0306", strokeThickness: 4,
        }).setOrigin(0.5);
        this.cardName = this.add.text(0, 0, step.name, {
          fontFamily: FONT_DECO, fontSize: "40px", fontStyle: "bold", color: "#f7e7e9",
          stroke: "#7a0a16", strokeThickness: 8, align: "center",
          shadow: { offsetX: 0, offsetY: 5, color: "#000000", blur: 14, fill: true },
        }).setOrigin(0.5);
        this.cardText = this.add.text(0, 0, "", {
          fontFamily: FONT, fontSize: "18px", color: "#ecd2d6", align: "center",
          stroke: "#000000", strokeThickness: 4, wordWrap: { width: w - 60 },
        }).setOrigin(0.5);
        c.add([this.cardRule1, this.cardRule2, this.cardTitle, this.cardName, this.cardText]);
        this.fullText = step.text;
      } else {
        this.buildTextBox(c, null, step.caption || "");
        this.fullText = step.text;
      }
    } else if (step.kind === "credits") {
      this.fullBg = this.add.rectangle(0, 0, w, h, 0x050103, 1).setOrigin(0);
      c.add(this.fullBg);
      this.bgImg = this.add.image(0, 0, "bg_sky_redsun").setAlpha(0.3);
      c.add(this.bgImg);
      this.bgLayers = [];
      this.castImgs = [];
      this.creditsTitle = this.add.text(0, 0, "DARK CROWN OF KTHAR", {
        fontFamily: FONT_DECO, fontSize: "34px", fontStyle: "bold", color: "#f7e7e9",
        stroke: "#7a0a16", strokeThickness: 7,
      }).setOrigin(0.5);
      this.creditsSub = this.add.text(0, 0, "CREDITS", {
        fontFamily: FONT, fontSize: "16px", fontStyle: "bold", color: "#ff4255", letterSpacing: 5,
      }).setOrigin(0.5);
      const lines = [
        "A game by Philip McCann",
        "",
        "MUSIC  (OpenGameArt.org)",
        ...MUSIC_CREDITS.map(([use, credit]) => `${use}: ${credit}`),
        "",
        "CC-BY 3.0: creativecommons.org/licenses/by/3.0",
        "CC-BY 4.0: creativecommons.org/licenses/by/4.0",
        "",
        "Thank you for playing.",
      ];
      this.creditsBody = this.add.text(0, 0, lines.join("\n"), {
        fontFamily: FONT, fontSize: "14px", color: "#e2c7cb", align: "center", lineSpacing: 4,
      }).setOrigin(0.5, 0);
      c.add([this.creditsTitle, this.creditsSub, this.creditsBody]);
      this.fullText = "";
    } else {
      // dialogue line / exchange over gameplay: dim lightly, box at bottom
      this.fullBg = this.add.rectangle(0, 0, w, h, 0x050103, step.dim ?? 0.28).setOrigin(0);
      c.add(this.fullBg);
      this.bgImg = null;
      this.bgLayers = [];
      this.castImgs = [];
      const line = this.currentLine();
      this.buildTextBox(c, line?.who, step.heading || "");
      this.fullText = line?.text || "";
    }
    this.shownChars = 0;
    this.typingDone = false;
  }

  buildTextBox(c, who, caption) {
    this.boxShadow = this.add.rectangle(0, 0, 10, 10, 0x000000, 0.55);
    this.box = this.add.rectangle(0, 0, 10, 10, 0x0c0306, 0.94).setStrokeStyle(3, 0xb9c0c8);
    this.boxInner = this.add.rectangle(0, 0, 10, 10, 0x000000, 0).setStrokeStyle(1, 0xa81d2d);
    this.boxAccent = this.add.rectangle(0, 0, 10, 3, 0x8f0f1f, 1);
    c.add([this.boxShadow, this.box, this.boxInner, this.boxAccent]);

    this.portraitFrame = this.add.rectangle(0, 0, 10, 10, 0x140508, 1).setStrokeStyle(2, 0xb9c0c8);
    this.portrait = null;
    const sp = who ? SPEAKERS[who] : null;
    if (sp?.portrait && this.textures.exists(sp.portrait)) {
      this.portrait = this.add.image(0, 0, sp.portrait);
      if (sp.tint) this.portrait.setTint(sp.tint);
    }
    this.portraitGlyph = this.add.text(0, 0, "✦", {
      fontFamily: FONT, fontSize: "40px", color: "#ffb36b",
    }).setOrigin(0.5).setVisible(false);
    c.add([this.portraitFrame, this.portraitGlyph]);
    if (this.portrait) c.add(this.portrait);

    this.nameText = this.add.text(0, 0, sp ? sp.name : caption || "", {
      fontFamily: FONT, fontSize: "15px", fontStyle: "bold", color: sp ? sp.color : "#ff6b78", letterSpacing: 2,
    }).setOrigin(0, 0.5);
    this.bodyText = this.add.text(0, 0, "", {
      fontFamily: FONT, fontSize: "18px", color: "#f3e3e5", lineSpacing: 5, wordWrap: { width: 400 },
    }).setOrigin(0, 0);
    c.add([this.nameText, this.bodyText]);
    this.boxWho = who;
    this.boxCaption = caption;
  }

  currentLine() {
    const step = this.currentStep();
    if (!step) return null;
    if (step.kind === "exchange") return step.lines[this.lineIndex];
    if (step.kind === "line") return step;
    return null;
  }

  setLineSpeaker(line) {
    const sp = SPEAKERS[line.who] || SPEAKERS.narrator;
    this.nameText.setText(sp.name).setColor(sp.color);
    if (this.portrait) {
      this.portrait.destroy();
      this.portrait = null;
    }
    this.portraitGlyph.setVisible(false);
    if (sp.portrait && this.textures.exists(sp.portrait)) {
      this.portrait = this.add.image(0, 0, sp.portrait);
      if (sp.tint) this.portrait.setTint(sp.tint);
      this.stepView.add(this.portrait);
    } else if (line.who === "glyph") {
      this.portraitGlyph.setVisible(true);
    }
    this.fullText = line.text;
    this.layout();
  }

  startTyping() {
    this.shownChars = 0;
    this.typingDone = !this.fullText;
    this.applyTyped();
    if (this.typingDone) this.onTypedDone();
  }

  tickType(delta) {
    if (this.typingDone) return;
    this.shownChars += (delta / 1000) * TYPE_CPS;
    if (this.shownChars >= this.fullText.length) {
      this.shownChars = this.fullText.length;
      this.typingDone = true;
    }
    this.applyTyped();
    if (this.typingDone) this.onTypedDone();
  }

  applyTyped() {
    const step = this.currentStep();
    if (!step) return;
    const txt = this.fullText.slice(0, Math.floor(this.shownChars));
    if (step.kind === "card") this.cardText?.setText(txt);
    else if (step.kind !== "credits") this.bodyText?.setText(txt);
  }

  onTypedDone() {
    if (this.seq?.seen && !this.autoTimer) {
      this.autoTimer = this.time.delayedCall(SEEN_AUTOSKIP_MS, () => {
        this.autoTimer = null;
        this.advance();
      });
    }
  }

  advance() {
    if (this.mode !== "block" || !this.seq) return;
    this.autoTimer?.remove(false);
    this.autoTimer = null;
    if (!this.typingDone) {
      this.shownChars = this.fullText.length;
      this.typingDone = true;
      this.applyTyped();
      this.onTypedDone();
      return;
    }
    const step = this.currentStep();
    if (step?.kind === "exchange" && this.lineIndex < step.lines.length - 1) {
      this.lineIndex += 1;
      this.setLineSpeaker(step.lines[this.lineIndex]);
      this.startTyping();
      this.updateProgress();
      return;
    }
    this.nextStep();
  }

  skipSequence() {
    if (this.mode !== "block" || !this.seq) return;
    this.finishSequence(true);
  }

  toggleSkipAll() {
    const next = !storyState.data.skipAll;
    storyState.setSkipAll(next);
    this.showNotice(next ? "STORY: OFF. Hold SKIP again to turn it back on." : "STORY: ON");
    if (next) this.finishSequence(true);
  }

  showNotice(msg) {
    const t = this.add.text(this.scale.width / 2, this.scale.height * 0.2, msg, {
      fontFamily: FONT, fontSize: "14px", fontStyle: "bold", color: "#f7e7e9",
      backgroundColor: "#2d0b12", padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setDepth(1200);
    this.tweens.add({ targets: t, alpha: 0, delay: 1600, duration: 500, onComplete: () => t.destroy() });
  }

  finishSequence(skipped) {
    const seq = this.seq;
    this.clearBlock();
    if (seq?.onDone) seq.onDone(skipped);
  }

  onBlockerDown() {
    this.blockerDownAt = this.time.now;
  }

  onBlockerUp() {
    if (this.time.now - (this.blockerDownAt || 0) > 900) return; // long press ignored
    this.advance();
  }

  updateProgress() {
    if (!this.progress || !this.seq) return;
    const step = this.currentStep();
    if (this.seq.kind === "intro" || this.seq.kind === "ending") {
      const panels = this.seq.steps.filter((s) => s.kind === "panel").length;
      const idx = this.seq.steps.slice(0, this.stepIndex + 1).filter((s) => s.kind === "panel").length;
      this.progress.setText(step?.kind === "panel" ? `${idx} / ${panels}` : "");
    } else if (step?.kind === "exchange") {
      this.progress.setText(`${this.lineIndex + 1} / ${step.lines.length}`);
    } else {
      this.progress.setText("");
    }
  }

  // -------------------------------------------------------- non-blocking lore
  showLore(item) {
    if (this.mode === "block") return;
    this.hideLore(true);
    const sp = SPEAKERS[item.who] || SPEAKERS.narrator;
    const c = this.add.container(0, 0).setAlpha(0);
    const bg = this.add.rectangle(0, 0, 10, 10, 0x0c0306, 0.9).setStrokeStyle(2, 0xb9c0c8);
    const inner = this.add.rectangle(0, 0, 10, 10, 0, 0).setStrokeStyle(1, 0xa81d2d);
    const name = this.add.text(0, 0, sp.name, {
      fontFamily: FONT, fontSize: "11px", fontStyle: "bold", color: sp.color, letterSpacing: 1,
    }).setOrigin(0, 0);
    const body = this.add.text(0, 0, item.text, {
      fontFamily: FONT, fontSize: "14px", color: "#f3e3e5", wordWrap: { width: 300 },
    }).setOrigin(0, 0);
    let portrait = null;
    if (sp.portrait && this.textures.exists(sp.portrait)) {
      portrait = this.add.image(0, 0, sp.portrait);
      if (sp.tint) portrait.setTint(sp.tint);
    }
    c.add([bg, inner]);
    if (portrait) c.add(portrait);
    c.add([name, body]);
    this.loreRoot.add(c);
    this.lore = { c, bg, inner, name, body, portrait, t: 0, hold: item.hold || 4200 };
    this.layoutLore();
    this.tweens.add({ targets: c, alpha: 1, duration: 250 });
  }

  hideLore(immediate = false) {
    if (!this.lore) return;
    const l = this.lore;
    this.lore = null;
    if (immediate) {
      l.c.destroy(true);
      return;
    }
    this.tweens.add({ targets: l.c, alpha: 0, duration: 350, onComplete: () => l.c.destroy(true) });
  }

  tickLore(delta) {
    if (!this.lore) return;
    this.lore.t += delta;
    if (this.lore.t > this.lore.hold) this.hideLore(false);
  }

  layoutLore() {
    if (!this.lore) return;
    const { c, bg, inner, name, body, portrait } = this.lore;
    const w = this.scale.width;
    const h = this.scale.height;
    const safe = getSafeInsets();
    const boxW = Math.min(420, Math.max(260, w * 0.46));
    const pSize = portrait ? 40 : 0;
    body.setWordWrapWidth(boxW - 24 - pSize - (pSize ? 10 : 0));
    const textH = name.height + 3 + body.height;
    const boxH = Math.max(pSize, textH) + 16;
    bg.setSize(boxW, boxH);
    inner.setSize(boxW - 8, boxH - 8);
    // Top-centre, just under the HUD bar: never over the action area or controls.
    const ui = director.game?.scene.getScene("UIScene");
    let hudBottom = 58;
    if (ui?.hudPanel?.active) hudBottom = Math.max(hudBottom, ui.hudPanel.y + 104 * ui.hudPanel.scaleY);
    if (ui?.bossContainer?.active && ui.bossContainer.visible) {
      hudBottom = Math.max(hudBottom, ui.bossContainer.y + 28 * ui.bossContainer.scaleY);
    }
    const y = Math.max(58, safe.top + 56, hudBottom + 6) + boxH / 2;
    c.setPosition(w / 2, y);
    const left = -boxW / 2;
    if (portrait) {
      const src = portrait.frame;
      const cropTop = src.height * 0.0;
      portrait.setCrop(0, cropTop, src.width, src.height * 0.62);
      const s = pSize / (src.width * 0.62);
      portrait.setScale(s * 1.0);
      portrait.setOrigin(0.5, 0.0);
      portrait.setPosition(left + 10 + pSize / 2, -boxH / 2 + 8);
      // crop means origin is still full frame; adjust
      portrait.y = -boxH / 2 + 8 - cropTop * s;
    }
    const tx = left + 12 + (portrait ? pSize + 10 : 0);
    name.setPosition(tx, -boxH / 2 + 8);
    body.setPosition(tx, -boxH / 2 + 8 + name.height + 3);
  }

  // -------------------------------------------------------- layout
  layout() {
    const w = this.scale.width;
    const h = this.scale.height;
    this.blocker.setSize(w, h);
    if (this.blocker.input) this.blocker.input.hitArea.setSize(w, h);
    this.layoutLore();
    if (this.mode !== "block" || !this.seq || !this.stepView) return;
    const safe = getSafeInsets();
    const step = this.currentStep();
    const portrait = h > w;

    if (this.fullBg) this.fullBg.setSize(w, h);
    if (this.bgImg) {
      const s = Math.max(w / this.bgImg.width, h / this.bgImg.height);
      this.bgImg.setPosition(w / 2, h / 2).setScale(s);
    }
    for (const ts of this.bgLayers || []) {
      const tex = ts.texture.getSourceImage();
      const s = Math.max(w / 1440, h / 810);
      ts.setPosition(w / 2, h / 2).setSize(w, h).setTileScale(s * (tex ? 1 : 1));
    }
    if (this.bgDim) this.bgDim.setSize(w, h);

    // chrome
    const sx = w - Math.max(12, safe.right + 10);
    const sy = Math.max(10, safe.top + 8);
    this.skipBtn.setPosition(sx - 46, sy + 17);
    this.skipZone.setPosition(sx - 46, sy + 17);
    this.skipHint.setPosition(sx, sy + 38);
    this.tapHint.setPosition(w - Math.max(14, safe.right + 12), h - Math.max(6, safe.bottom + 4));
    this.progress.setPosition(Math.max(14, safe.left + 12), h - Math.max(6, safe.bottom + 4));
    this.updateProgress();

    // Characters stand with their feet just behind the top of the text box.
    const panelBoxH = Math.round(Math.max(104, Math.min(portrait ? 170 : 150, h * (portrait ? 0.2 : 0.33))));
    const feetY = h - Math.max(8, safe.bottom + 6) - panelBoxH + 14;
    const topLimit = Math.max(52, safe.top + 50);
    for (const img of this.castImgs || []) {
      const m = img.__m;
      const avail = Math.max(80, feetY - topLimit);
      const targetH = avail * (portrait ? 0.92 : 0.98) * m.s;
      img.setScale(targetH / img.height);
      img.setPosition(w * m.x, feetY);
      if (m.fallen) {
        // Lying on the throne floor, fully in view above the text box.
        img.setOrigin(0.5, 0.5).setAngle(90).setAlpha(0.95).setTint(0xd9a0a6);
        img.setPosition(w * m.x, feetY - img.displayWidth * 0.5 - 4);
      }
    }

    if (step.kind === "card") {
      const titlePx = portrait ? Math.max(26, Math.min(40, w * 0.08)) : Math.max(28, Math.min(54, h * 0.1));
      this.cardTitle.setFontSize(`${Math.round(Math.max(14, titlePx * 0.42))}px`);
      this.cardName.setFontSize(`${Math.round(titlePx)}px`).setPosition(w / 2, h * 0.4).setWordWrapWidth(w - 40);
      const ruleW = Math.min(w * 0.6, 520);
      this.cardRule1.setPosition(w / 2, h * 0.4 - this.cardName.height / 2 - 18).setSize(ruleW, 2);
      this.cardTitle.setPosition(w / 2, this.cardRule1.y - this.cardTitle.height / 2 - 10);
      this.cardRule2.setPosition(w / 2, h * 0.4 + this.cardName.height / 2 + 16).setSize(ruleW, 2);
      this.cardText.setFontSize(`${Math.round(Math.max(14, Math.min(21, h * 0.045)))}px`)
        .setWordWrapWidth(Math.min(w - 60, 820))
        .setPosition(w / 2, h * 0.4 + this.cardName.height / 2 + 16 + h * 0.1);
      return;
    }

    if (step.kind === "credits") {
      const tPx = Math.max(20, Math.min(38, h * 0.075));
      const mobileCredits = h < 500;
      const titleY = mobileCredits ? 8 + tPx * 0.65 : h * 0.08;
      this.creditsTitle.setFontSize(`${Math.round(tPx)}px`).setPosition(w / 2, titleY);
      this.creditsTitle.setScale(Math.min(1, Math.max(0.5, (w - 270) / this.creditsTitle.width)));
      this.creditsSub.setPosition(w / 2, titleY + this.creditsTitle.height / 2 + this.creditsSub.height / 2 + 1);
      const bodyPx = Math.max(9, Math.min(15, h * 0.03));
      const bodyY = this.creditsSub.y + this.creditsSub.height / 2 + 8;
      this.creditsBody.setFontSize(`${Math.round(bodyPx)}px`).setPosition(w / 2, bodyY)
        .setWordWrapWidth(w - 40).setLineSpacing(mobileCredits ? 0 : Math.max(1, Math.round(bodyPx * 0.25)));
      this.creditsBody.setScale(Math.min(1, (h - 25 - bodyY) / this.creditsBody.height));
      return;
    }

    // text box (panel caption or dialogue)
    const isPanel = step.kind === "panel";
    const margin = Math.max(10, safe.left + 8);
    const boxW = w - margin * 2;
    const boxH = isPanel
      ? Math.round(Math.max(104, Math.min(portrait ? 170 : 150, h * (portrait ? 0.2 : 0.33))))
      : Math.round(portrait ? 176 : Math.max(112, Math.min(136, h * 0.272)));
    // In-game dialogue sits at the top, leaving the characters below visible.
    const boxBottom = isPanel
      ? h - Math.max(8, safe.bottom + 6)
      : Math.max(8, safe.top + 6) + boxH;
    const cy = boxBottom - boxH / 2;
    const cx = w / 2;
    this.boxShadow.setPosition(cx + 3, cy + 4).setSize(boxW, boxH);
    this.box.setPosition(cx, cy).setSize(boxW, boxH);
    this.boxInner.setPosition(cx, cy).setSize(boxW - 10, boxH - 10);
    this.boxAccent.setPosition(cx, cy - boxH / 2 + 3).setSize(boxW - 12, 3);

    const line = this.currentLine();
    const who = line?.who;
    const sp = who ? SPEAKERS[who] : null;
    const wantPortrait = isPanel ? false : !!(sp && (sp.portrait || who === "glyph"));
    const pW = wantPortrait ? Math.round(portrait && !isPanel ? Math.min(64, boxH - 22) : boxH - 22) : 0;
    this.portraitFrame.setVisible(wantPortrait);
    if (wantPortrait) {
      const px = cx - boxW / 2 + 12 + pW / 2;
      this.portraitFrame.setPosition(px, cy).setSize(pW, boxH - 22);
      if (this.portrait) {
        const fr = this.portrait.frame;
        // Crop to head/upper body for tall characters; creatures show whole.
        const tall = fr.height > fr.width * 1.2;
        const cropH = tall ? fr.height * 0.5 : fr.height;
        this.portrait.setCrop(0, 0, fr.width, cropH);
        const s = Math.min((pW - 6) / fr.width, (boxH - 28) / cropH);
        this.portrait.setScale(s).setOrigin(0.5, 0);
        this.portrait.setPosition(px, cy - (boxH - 22) / 2 + 3);
      }
      this.portraitGlyph.setPosition(px, cy).setVisible(who === "glyph");
    } else {
      if (this.portrait) this.portrait.setVisible(false);
      this.portraitGlyph.setVisible(false);
    }

    const textLeft = cx - boxW / 2 + 16 + (wantPortrait ? pW + 14 : 0);
    const skipCol = !isPanel && !portrait ? 156 : 0;
    const textRight = cx + boxW / 2 - 16 - skipCol;
    const fontPx = Math.round(Math.max(14, Math.min(isPanel ? 21 : 19, h * 0.043)));
    this.nameText.setFontSize(`${Math.round(Math.max(12, fontPx * 0.82))}px`);
    this.nameText.setPosition(textLeft, cy - boxH / 2 + 12 + this.nameText.height / 2);
    const hasName = !!this.nameText.text;
    this.bodyText.setFontSize(`${fontPx}px`).setWordWrapWidth(textRight - textLeft);
    this.bodyText.setPosition(textLeft, hasName ? this.nameText.y + this.nameText.height / 2 + 6 : cy - boxH / 2 + 16);
    if (isPanel) {
      // centre panel text vertically
      this.bodyText.setY(cy - boxH / 2 + (hasName ? 34 : 16));
    }
    this.skipHint.setWordWrapWidth(0);
    if (!isPanel) {
      if (!portrait) {
        const right = cx + boxW / 2 - 14;
        this.skipBtn.setPosition(right - 72, cy - boxH / 2 + 29);
        this.skipZone.setPosition(this.skipBtn.x, this.skipBtn.y);
        this.skipHint.setPosition(right, cy - boxH / 2 + 54);
        this.skipHint.setWordWrapWidth(150).setAlign("right");
      } else {
        const right = cx + boxW / 2 - 12;
        this.skipBtn.setPosition(right - 46, cy - boxH / 2 + 25);
        this.skipZone.setPosition(this.skipBtn.x, this.skipBtn.y);
        this.bodyText.setY(Math.max(this.bodyText.y, cy - boxH / 2 + 48));
        this.skipHint.setPosition(right, cy + boxH / 2 - 38);
      }
    }

    // Fit the complete line above the progress and continue hints.
    const available = cy + boxH / 2 - 24 - this.bodyText.y;
    const current = this.bodyText.text;
    let fitted = fontPx;
    this.bodyText.setText(this.fullText || "");
    while (this.bodyText.height > available && fitted > 11) {
      fitted -= 1;
      this.bodyText.setFontSize(`${fitted}px`);
    }
    this.bodyText.setText(current);

    // keep tap hint above the box bottom-right, inside box
    this.tapHint.setPosition(textRight + 4, cy + boxH / 2 - 7);
    this.progress.setPosition(textLeft, cy + boxH / 2 - 7);
    if (!isPanel) director.frameDialogueCamera(boxBottom);
  }
}

// ------------------------------------------------------------------ director
const director = {
  game: null,
  overlay: null,
  gs: null,
  pending: [],
  holdActive: false,
  bossTalkActive: false,
  endingPlaying: false,
  log: [],

  installKeys() {
    if (this.keysInstalled) return;
    this.keysInstalled = true;
    window.addEventListener("keydown", (ev) => {
      const ov = this.overlay;
      if (!ov || !ov.scene.isActive() || ov.mode !== "block") return;
      if (ev.repeat) return;
      if (["Space", "Enter", "NumpadEnter", "ArrowRight", "KeyZ", "KeyX"].includes(ev.code)) {
        ev.preventDefault();
        ov.advance();
      } else if (ev.code === "Escape" && ov.seq?.skippable !== false) {
        ov.skipSequence();
      }
    }, true);
  },

  // Title screen STORY on/off toggle (lets players turn story back on after skip-all).
  addTitleToggle(ts) {
    const label = () => (storyState.reload().skipAll ? "STORY: OFF" : "STORY: ON");
    const btn = ts.add.text(0, 0, label(), {
      fontFamily: FONT, fontSize: "13px", fontStyle: "bold", color: "#e6c5c9",
      backgroundColor: "#1b080c", padding: { x: 10, y: 6 },
    }).setOrigin(0, 0).setInteractive({ useHandCursor: true }).setDepth(6);
    btn.on("pointerdown", () => {
      storyState.setSkipAll(!storyState.data.skipAll);
      btn.setText(label());
    });
    const place = () => {
      const safe = getSafeInsets();
      btn.setPosition(Math.max(12, safe.left + 10), Math.max(12, safe.top + 10));
    };
    place();
    ts.scale.on("resize", place);
    ts.events.once("shutdown", () => ts.scale.off("resize", place));
  },

  note(evt) {
    this.log.push({ t: Math.round(performance.now()), evt });
    if (this.log.length > 200) this.log.shift();
  },

  ensureOverlay(then) {
    const game = this.game;
    if (this.overlay && this.overlay.scene.isActive()) {
      then(this.overlay);
      return;
    }
    this.pending.push(then);
    if (!game.scene.getScene("StoryScene")) {
      game.scene.add("StoryScene", StoryScene, false);
    }
    if (!game.scene.isActive("StoryScene")) game.scene.run("StoryScene");
    game.scene.bringToTop("StoryScene");
  },

  onOverlayReady(scene) {
    const q = this.pending;
    this.pending = [];
    for (const fn of q) fn(scene);
  },

  // ---------------- hold gameplay ----------------
  hold(gs) {
    if (!gs) return;
    this.holdActive = true;
    gs.storyHold = true;
    if (!gs.isPaused) {
      gs.storyPrevPaused = false;
      gs.isPaused = true; // stops GameScene.update (player, enemies, boss AI, timers)
      gs.events.emit("pause-changed", true);
    } else {
      gs.storyPrevPaused = true;
    }
    try { gs.physics.pause(); } catch { /* ignore */ }
    this.hidePauseOverlay(gs);
  },

  release(gs) {
    if (!gs) return;
    this.holdActive = false;
    gs.storyHold = false;
    if (!gs.storyPrevPaused && !gs.isGameOver && !gs.isLevelComplete) {
      gs.isPaused = false;
      try { gs.physics.resume(); } catch { /* ignore */ }
      gs.events.emit("pause-changed", false);
    }
    gs.storyPrevPaused = false;
    this.showGameUI();
    this.restoreDialogueCamera();
  },
  frameDialogueCamera(boxBottom) {
    const gs = this.gs;
    this.restoreDialogueCamera();
    if (!gs || !gs.storyHold || !gs.player?.active) return;
    const cam = gs.cameras.main;
    const w = cam.width, h = cam.height;
    const actors = [gs.player];
    if (gs.bossEntity?.active) actors.push(gs.bossEntity);
    const boxes = actors.map((a) => a.getBounds());
    const left = Math.min(...boxes.map((b) => b.left));
    const right = Math.max(...boxes.map((b) => b.right));
    const top = Math.min(...boxes.map((b) => b.top));
    const bottom = Math.max(...boxes.map((b) => b.bottom));
    const oldZoom = cam.zoom;
    const oldX = cam.scrollX + w / 2;
    const oldY = cam.scrollY + h / 2;
    const safeTop = boxBottom + 10;
    const screenLeft = (left - oldX) * oldZoom + w / 2;
    const screenRight = (right - oldX) * oldZoom + w / 2;
    const screenTop = (top - oldY) * oldZoom + h / 2;
    const screenBottom = (bottom - oldY) * oldZoom + h / 2;
    if (screenTop >= safeTop && screenBottom <= h && screenLeft >= 0 && screenRight <= w) return;

    const backgrounds = [gs.skyBg, gs.caveBase, gs.caveOverlay, ...(gs.parallaxLayers || []).map((l) => l.sprite)]
      .filter(Boolean)
      .map((obj) => ({ obj, sx: obj.scaleX, sy: obj.scaleY }));
    const bounds = cam.getBounds();
    this.dialogueCamera = {
      gs, cam, zoom: oldZoom, scrollX: cam.scrollX, scrollY: cam.scrollY,
      follow: cam._follow, useBounds: cam.useBounds,
      bounds: { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height },
      backgrounds,
    };

    const safeBottom = h - Math.max(16, h * 0.07);
    const availableH = Math.max(80, safeBottom - safeTop);
    const zoom = Math.min(oldZoom, availableH / Math.max(1, bottom - top), (w - 40) / Math.max(1, right - left));
    let cx = oldX;
    if ((right - oldX) * zoom + w / 2 > w - 20 || (left - oldX) * zoom + w / 2 < 20) {
      cx = (left + right) / 2;
    }
    if (cam.useBounds && bounds.width > 0) {
      const half = w / zoom / 2;
      if (bounds.width >= half * 2) cx = Phaser.Math.Clamp(cx, bounds.x + half, bounds.right - half);
      else cx = bounds.x + bounds.width / 2;
      // If clamping to arena edges would hide an actor, keep both actors framed.
      if ((left - cx) * zoom + w / 2 < 0 || (right - cx) * zoom + w / 2 > w) cx = (left + right) / 2;
    }
    // Center the speaking characters in the area below the dialogue.
    const targetY = (safeTop + safeBottom) / 2;
    let cy = (top + bottom) / 2 - (targetY - h / 2) / zoom;
    // Keep the ground low on the screen while ensuring the tallest character clears the box.
    const lowCy = bottom - (safeBottom - h / 2) / zoom;
    if ((top - lowCy) * zoom + h / 2 >= safeTop) cy = lowCy;

    cam._follow = null;
    cam.useBounds = false;
    cam.setZoom(zoom);
    cam.centerOn(cx, cy);
    for (const b of backgrounds) b.obj.setScale(b.sx * oldZoom / zoom, b.sy * oldZoom / zoom);
  },

  restoreDialogueCamera() {
    const s = this.dialogueCamera;
    if (!s) return;
    this.dialogueCamera = null;
    const { cam } = s;
    cam.setZoom(s.zoom);
    if (cam._bounds) {
      if (s.useBounds) cam.setBounds(s.bounds.x, s.bounds.y, s.bounds.width, s.bounds.height);
      else cam.useBounds = false;
    }
    cam.setScroll(s.scrollX, s.scrollY);
    cam._follow = s.follow;
    for (const b of s.backgrounds) if (b.obj.active) b.obj.setScale(b.sx, b.sy);
  },

  showGameUI() {
    if (!this.hiddenUI) return;
    const ui = this.hiddenUI;
    this.hiddenUI = null;
    if (ui.cameras?.main) ui.cameras.main.setVisible(true);
    if (ui.input) ui.input.enabled = true;
  },

  hidePauseOverlay(gs) {
    const ui = this.game.scene.getScene("UIScene");
    if (ui && ui.pauseOverlay && gs.storyHold) ui.pauseOverlay.setVisible(false);
    // Hide gameplay controls and banners during paused story dialogue.
    if (gs.storyHold && ui && this.game.scene.isActive("UIScene") && ui.cameras?.main) {
      ui.cameras.main.setVisible(false);
      if (ui.input) ui.input.enabled = false;
      this.hiddenUI = ui;
    }
  },

  // ---------------- game scene lifecycle ----------------
  onGameCreated(gs) {
    this.gs = gs;
    gs.storyHold = false;
    const id = gs.levelId;
    gs.events.once("shutdown", () => {
      if (this.gs === gs) {
        this.gs = null;
        this.holdActive = false;
        this.bossTalkActive = false;
        this.showGameUI();
        this.restoreDialogueCamera();
        const ov = this.overlay;
        if (!this.endingPlaying) {
          try { this.game.scene.stop("StoryScene"); } catch { /* ignore */ }
          this.overlay = null;
        }
        if (ov && !this.endingPlaying && ov.sys.settings.status < 7) {
          ov.clearBlock();
          ov.hideLore(true);
          ov.loreShown = null;
        }
      }
    });

    storyState.reload();
    if (storyState.data.skipAll) return;

    const steps = [];
    let kind = "level";
    const showIntro = !storyState.data.introSeen && id === 1;
    if (showIntro) {
      kind = "intro";
      for (const p of OPENING) steps.push({ kind: "panel", ...p });
    }
    const levelSeen = !!storyState.data.levels[id];
    const act = gs.levelData?.act;
    const card = ACT_CARDS[act];
    if (card && card.level === id && !levelSeen) {
      steps.push({ kind: "card", title: card.title, name: card.name, text: card.text, bg: card.bg });
    }
    const ls = LEVEL_STORY[id];
    if (ls?.intro?.length) {
      steps.push({ kind: "exchange", lines: ls.intro, dim: 0.35 });
    }
    if (!steps.length) return;

    this.hold(gs);
    this.ensureOverlay((ov) => {
      if (this.gs !== gs) return;
      this.note(`level-story:${id}${showIntro ? "+intro" : ""}`);
      ov.loreShown = new Set();
      ov.play({
        kind,
        steps,
        seen: levelSeen && !showIntro,
        holdGame: true,
        onDone: () => {
          if (showIntro) storyState.mark("intro");
          storyState.mark("level", id);
          this.release(gs);
          this.note(`level-story-done:${id}`);
        },
      });
    });
  },

  onBossTriggered(gs) {
    const id = gs.levelId;
    const bs = BOSS_STORY[id];
    storyState.reload();
    if (!bs || storyState.data.skipAll) return;
    const seen = !!storyState.data.bosses[id];
    this.bossTalkActive = true;
    this.hold(gs);
    this.ensureOverlay((ov) => {
      if (this.gs !== gs) return;
      this.note(`boss-talk:${id}`);
      ov.play({
        kind: "boss",
        steps: [{ kind: "exchange", lines: bs.pre, dim: 0.22 }],
        seen,
        onDone: () => {
          storyState.mark("boss", id);
          this.bossTalkActive = false;
          this.release(gs);
          this.note(`boss-talk-done:${id}`);
        },
      });
    });
  },

  onBossDefeated(gs) {
    const id = gs.levelId;
    const bs = BOSS_STORY[id];
    if (!bs?.defeat || storyState.data.skipAll || id === 25) return;
    this.ensureOverlay((ov) => {
      if (this.gs !== gs) return;
      this.note(`boss-defeat-line:${id}`);
      ov.showLore({ ...bs.defeat, hold: 4600 });
    });
  },

  afterUpdate(gs) {
    if (gs.storyHold || storyState.data.skipAll) return;
    const ls = LEVEL_STORY[gs.levelId];
    if (!ls?.lore?.length || !gs.player) return;
    const ov = this.overlay;
    if (!ov) return;
    if (!ov.loreShown) ov.loreShown = new Set();
    const len = gs.levelData.length;
    ls.lore.forEach((item, i) => {
      if (ov.loreShown.has(i)) return;
      if (gs.player.x >= len * item.at) {
        ov.loreShown.add(i);
        if (gs.bossTriggered && !gs.bossDefeated) return;
        this.note(`lore:${gs.levelId}:${i}`);
        ov.showLore(item);
      }
    });
  },

  playEnding(plugin, data) {
    const game = this.game;
    this.endingPlaying = true;
    storyState.reload();
    const gs = game.scene.getScene("GameScene");
    try { game.scene.stop("UIScene"); } catch { /* ignore */ }
    this.ensureOverlay((ov) => {
      game.scene.bringToTop("StoryScene");
      this.note("ending");
      const steps = ENDING.map((p) => ({ kind: "panel", ...p }));
      steps.push({ kind: "credits" });
      ov.play({
        kind: "ending",
        steps,
        seen: false,
        onDone: () => {
          storyState.mark("ending");
          this.endingPlaying = false;
          this.note("ending-done");
          try { game.scene.stop("GameScene"); } catch { /* ignore */ }
          game.scene.stop("StoryScene");
          this.overlay = null;
          game.scene.start("VictoryScene", data);
        },
      });
    });
    void plugin;
    void gs;
  },
};

// ------------------------------------------------------------------ install
export function installStory(game) {
  if (!game || game.__storyInstalled) return;
  game.__storyInstalled = true;
  director.game = game;
  director.installKeys();
  window.__DARK_CROWN_STORY__ = {
    state: storyState,
    director,
    get overlay() { return director.overlay; },
  };

  const P = GameScene.prototype;

  const TP = TitleScene.prototype;
  const origTitleCreate = TP.create;
  TP.create = function (...args) {
    const r = origTitleCreate.apply(this, args);
    try { director.addTitleToggle(this); } catch (e) { console.warn("story title", e); }
    return r;
  };

  const origCreate = P.create;
  P.create = function (...args) {
    const r = origCreate.apply(this, args);
    try { director.onGameCreated(this); } catch (e) { console.warn("story create", e); }
    return r;
  };

  // The boss trigger starts dialogue partway through a game update.
  // Keep the rest of that update from moving the boss or resetting the camera.
  const origBossUpdate = P.updateBoss;
  P.updateBoss = function (...args) {
    if (this.storyHold) return undefined;
    return origBossUpdate.apply(this, args);
  };
  const origBossCamera = P.updateBossCamera;
  P.updateBossCamera = function (...args) {
    if (this.storyHold) return undefined;
    return origBossCamera.apply(this, args);
  };

  const origCameraLayout = P.applyCameraLayout;
  P.applyCameraLayout = function (...args) {
    if (director.dialogueCamera?.gs === this) director.restoreDialogueCamera();
    if (this.storyHold) director.reframingNeeded = true;
    return origCameraLayout.apply(this, args);
  };

  const origUpdate = P.update;
  P.update = function (time, delta) {
    if (this.storyHold) {
      // Keep the pause menu hidden while story is up; allow nothing else.
      director.hidePauseOverlay(this);
      return undefined;
    }
    const r = origUpdate.call(this, time, delta);
    try { director.afterUpdate(this); } catch (e) { /* ignore */ }
    return r;
  };

  const origTrigger = P.updateBossTrigger;
  P.updateBossTrigger = function (...args) {
    const was = this.bossTriggered;
    const r = origTrigger.apply(this, args);
    if (!was && this.bossTriggered && this.levelData?.boss) {
      try { director.onBossTriggered(this); } catch (e) { console.warn("story boss", e); }
    }
    return r;
  };

  const origDamageBoss = P.damageBoss;
  P.damageBoss = function (...args) {
    const was = this.bossDefeated;
    const r = origDamageBoss.apply(this, args);
    if (!was && this.bossDefeated) {
      try { director.onBossDefeated(this); } catch (e) { console.warn("story defeat", e); }
    }
    return r;
  };

  const origToggle = P.togglePause;
  P.togglePause = function (...args) {
    if (this.storyHold) return undefined;
    return origToggle.apply(this, args);
  };

  // Victory flow: play the ending before the VictoryScene.
  const SP = Phaser.Scenes.ScenePlugin.prototype;
  const origStart = SP.start;
  SP.start = function (key, data, ...rest) {
    if (key === "VictoryScene" && !director.endingPlaying) {
      storyState.reload();
      if (!storyState.data.skipAll) {
        try {
          director.playEnding(this, data);
          return this;
        } catch (e) {
          console.warn("story ending", e);
        }
      }
    }
    return origStart.call(this, key, data, ...rest);
  };
}
