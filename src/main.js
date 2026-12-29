import { BootScene } from "./scenes/BootScene.js";
import { TitleScene } from "./scenes/TitleScene.js";
import { LevelSelectScene } from "./scenes/LevelSelectScene.js";
import { GameScene } from "./scenes/GameScene.js";
import { UIScene } from "./scenes/UIScene.js";
import { VictoryScene } from "./scenes/VictoryScene.js";
import { music } from "./music.js";
import { installStory } from "./storyDirector.js";

const config = {
  type: Phaser.AUTO,
  parent: "game-container",
  width: window.innerWidth || 1280,
  height: window.innerHeight || 720,
  backgroundColor: "#070204",
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.NO_CENTER,
    fullscreenTarget: "game-container",
  },
  input: {
    activePointers: 5,
  },
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 1280 },
      debug: false,
    },
  },
  render: {
    antialias: true,
    pixelArt: false,
    roundPixels: false,
  },
  scene: [
    BootScene,
    TitleScene,
    LevelSelectScene,
    GameScene,
    UIScene,
    VictoryScene,
  ],
};

window.__DARK_CROWN_GAME__ = new Phaser.Game(config);
music.install(window.__DARK_CROWN_GAME__);
installStory(window.__DARK_CROWN_GAME__);
