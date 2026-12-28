import { sfx } from "../audio.js";

export class VictoryScene extends Phaser.Scene {
  constructor() {
    super("VictoryScene");
  }

  init(data) {
    this.finalScore = data?.score || 0;
  }

  create() {
    const { width, height } = this.scale;
    sfx.bossDefeat();

    this.add.image(width / 2, height / 2, "bg_sky_redsun").setDisplaySize(width, height);
    this.add.tileSprite(width / 2, height / 2 + 20, width, height, "bg_far_spires")
      .setTileScale(width / 1440, height / 810);
    this.add.rectangle(width / 2, height / 2, width, height, 0x070204, 0.52);

    this.add.particles(0, 0, "fx_particle", {
      x: { min: 0, max: width },
      y: height + 10,
      lifespan: 4200,
      speedY: { min: -90, max: -35 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.85, end: 0 },
      tint: [0x38bdf8, 0x7dd3fc, 0xff4255],
      frequency: 70,
      blendMode: "ADD",
    });

    this.add.image(width / 2, height - 110, "hero_zaryn")
      .setOrigin(0.5, 1)
      .setScale(1.25);

    this.add.text(width / 2, 118, "THE DARK CROWN HAS FALLEN", {
      fontFamily: "'Cinzel Decorative', Georgia, serif",
      fontSize: "52px",
      color: "#f7e7e9",
      stroke: "#7a0a16",
      strokeThickness: 8,
    }).setOrigin(0.5);

    this.add.text(width / 2, 196, "Zaryn, Warden of the Celestial Pact, has defeated General Vexor,\nPrincess Nyxara, Queen Malveth, and King Kthar himself.\nUnder the Red Sun, the planet is free at last.", {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "21px",
      color: "#e2c7cb",
      align: "center",
      lineSpacing: 8,
    }).setOrigin(0.5);

    this.add.text(width / 2, 312, `FINAL SCORE: ${this.finalScore.toLocaleString()}`, {
      fontFamily: "'Cinzel', Georgia, serif",
      fontSize: "30px",
      fontStyle: "bold",
      color: "#6ee7ff",
      stroke: "#092233",
      strokeThickness: 5,
    }).setOrigin(0.5);

    const menuBtn = this.add.image(width / 2, height - 64, "btn_menu")
      .setScale(0.6)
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
