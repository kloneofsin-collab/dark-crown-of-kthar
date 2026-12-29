import { sfx } from "../audio.js";

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super("VictoryScene");
  }

  init(data) {
    this.finalScore = data?.score || 0;
  }

  create() {
    sfx.bossDefeat();
    this.buildLayout();
    this.scale.on("resize", this.onResize, this);
    this.events.once("shutdown", () => {
      this.scale.off("resize", this.onResize, this);
    });
  }

  onResize() {
    this.children.removeAll(true);
    this.buildLayout();
  }

  buildLayout() {
    const { width: w, height: h } = this.scale;
    const skyScale = Math.max(w / 1440, h / 810);

    this.add.image(w / 2, h / 2, "bg_sky_redsun").setScale(skyScale);
    this.add.tileSprite(w / 2, h / 2 + 20, w, h, "bg_far_spires").setTileScale(skyScale);
    this.add.rectangle(w / 2, h / 2, w, h, 0x070204, 0.52);

    this.add.particles(0, 0, "fx_particle", {
      x: { min: 0, max: w },
      y: h + 10,
      lifespan: 4200,
      speedY: { min: -90, max: -35 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint: [0x38bdf8, 0x7dd3fc, 0xff4255],
      frequency: 70,
      blendMode: "ADD",
    });

    const hero = this.add.sprite(w > h ? w * 0.2 : w / 2, h - 95, "hero_zaryn_sheet", 0)
      .setOrigin(0.5, 1)
      .setScale(Math.max(0.7, Math.min(1.15, h / 640)));
    hero.play("zaryn_idle");

    const titlePx = Math.max(24, Math.min(50, Math.floor(w * 0.045)));
    this.add.text(w / 2, h * 0.16, "THE DARK CROWN HAS FALLEN", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: `${titlePx}px`,
      color: "#f7e7e9",
      stroke: "#7a0a16",
      strokeThickness: 8,
      align: "center",
      wordWrap: { width: w - 40 },
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.32, "Zaryn, Warden of the Celestial Pact, has defeated General Vexor,\nPrincess Nyxara, Queen Malveth, and King Kthar himself.\nUnder the Red Sun, the planet is free at last.", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: `${Math.max(13, Math.min(20, Math.floor(w * 0.022)))}px`,
      color: "#e2c7cb",
      align: "center",
      lineSpacing: 6,
      wordWrap: { width: w - 48 },
    }).setOrigin(0.5);

    this.add.text(w / 2, h * 0.48, `FINAL SCORE: ${this.finalScore.toLocaleString()}`, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: `${Math.max(18, Math.min(28, Math.floor(w * 0.032)))}px`,
      fontStyle: "bold",
      color: "#6ee7ff",
      stroke: "#092233",
      strokeThickness: 5,
    }).setOrigin(0.5);

    const menuBtn = this.add.image(w / 2, h - 48, "btn_menu")
      .setScale(Math.max(0.4, Math.min(0.6, (h * 0.12) / 140)))
      .setInteractive({ useHandCursor: true });
    menuBtn.on("pointerdown", () => menuBtn.setTexture("btn_menu_pressed"));
    menuBtn.on("pointerout", () => menuBtn.setTexture("btn_menu"));
    menuBtn.on("pointerup", () => {
      menuBtn.setTexture("btn_menu");
      sfx.click();
      this.scene.start("TitleScene");
    });
  }
}
