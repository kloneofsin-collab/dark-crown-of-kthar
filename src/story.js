// Story script data for Dark Crown of Kthar.
// Pure data: no Phaser dependency. Rendered by src/storyDirector.js.

export const SPEAKERS = {
  narrator: { name: "", portrait: null, color: "#e8d3d6" },
  zaryn: { name: "ZARYN", portrait: "hero_zaryn", color: "#8fdcff" },
  pact: { name: "THE CELESTIAL PACT", portrait: "hero_zaryn", color: "#b9a6ff", tint: 0xbfb0ff },
  glyph: { name: "GLYPH STONE", portrait: null, color: "#ffb36b" },
  grunt: { name: "KTHAR LEGION", portrait: "grunt_3", color: "#ff7a7a" },
  leviathan: { name: "OBSIDIAN LEVIATHAN", portrait: "creature_1", color: "#ff8a5c" },
  maw: { name: "ABYSSAL MAW", portrait: "creature_2", color: "#ff6f91" },
  general: { name: "GENERAL VEXOR", portrait: "general", color: "#ff5a5a" },
  princess: { name: "PRINCESS NYXARA", portrait: "princess", color: "#ff6fae" },
  queen: { name: "QUEEN MALVETH", portrait: "queen", color: "#ff4f7a" },
  king: { name: "KING KTHAR", portrait: "king", color: "#ff3b4f" },
};

// ---------------------------------------------------------------- opening
// Shown after START on a new game (first time through), before Level 1.
export const OPENING = [
  {
    bg: "bg_sky_redsun",
    layers: ["bg_far_spires", "bg_mid_ruins"],
    caption: "THE RED SUN",
    text: "On a dark world circling a red sun, the imaginary meets the unexpected.",
  },
  {
    bg: "bg_sky_redsun",
    layers: ["bg_far_spires"],
    cast: [
      { key: "queen", x: 0.66, s: 0.8, dim: true },
      { key: "princess", x: 0.9, s: 0.72, dim: true },
      { key: "king", x: 0.78, s: 1.0 },
    ],
    caption: "HOUSE KTHAR",
    text: "From beyond the stars came House Kthar: a King, a Queen, a Princess, and a General with a dark alien army.",
  },
  {
    bg: "bg_alien_homes",
    cast: [
      { key: "grunt_1", x: 0.7, s: 0.8 },
      { key: "grunt_3", x: 0.82, s: 0.85 },
      { key: "grunt_4", x: 0.93, s: 0.8 },
    ],
    caption: "THE INVASION",
    text: "They burned the borderlands and raised alien homes of black stone. They mean to take the whole planet.",
  },
  {
    bg: "bg_sky_redsun",
    layers: ["bg_mid_ruins"],
    cast: [{ key: "hero_zaryn", x: 0.24, s: 1.0 }],
    caption: "THE WARDEN",
    text: "Zaryn's people vowed to watch over young worlds. When darkness rises, a Warden of the Celestial Pact descends.",
  },
  {
    bg: "bg_cave",
    cast: [
      { key: "hero_zaryn", x: 0.22, s: 1.0 },
      { key: "king", x: 0.8, s: 1.0, dim: true },
    ],
    caption: "THE DARK CROWN",
    text: "The Pact whispers: the Dark Crown drinks the red sun. Stop the Crown, or this world goes dark forever.",
  },
];

// ---------------------------------------------------------------- acts
export const ACT_CARDS = {
  1: {
    level: 1,
    title: "ACT I",
    name: "RED-SUN WASTELAND",
    bg: "bg_sky_redsun",
    text: "The ash fields still smoke. Somewhere beyond the horizon, the alien army waits.",
  },
  2: {
    level: 7,
    title: "ACT II",
    name: "THE BLOOD CAVES",
    bg: "bg_cave",
    text: "Beneath the red stone lies a cave world of whispers, crystals, and hungry things.",
  },
  3: {
    level: 13,
    title: "ACT III",
    name: "GOTHIC ALIEN CITY",
    bg: "bg_alien_homes",
    text: "The Legion's city rises in black spires. At its heart, General Vexor commands.",
  },
  4: {
    level: 19,
    title: "ACT IV",
    name: "PALACE OF THE DARK CROWN",
    bg: "bg_far_spires",
    text: "Past the General stands the royal house. And above them all, the Dark Crown.",
  },
};

// ---------------------------------------------------------------- levels
// intro: 1-3 short lines shown before play.
// lore: optional non-blocking mid-level moments (fraction of level length).
export const LEVEL_STORY = {
  1: {
    intro: [
      { who: "zaryn", text: "The red sun never sets here. It only watches." },
      { who: "pact", text: "Warden. House Kthar has landed. Hold the line." },
    ],
    lore: [{ at: 0.5, who: "zaryn", text: "Alien tracks. Hundreds of them. All heading east." }],
  },
  2: {
    intro: [
      { who: "zaryn", text: "Ash of the Pact. The old ward-stones are broken." },
      { who: "glyph", text: "Here the Wardens swore to guard this world." },
    ],
    lore: [{ at: 0.55, who: "glyph", text: "The Pact is light, bound to the red sun. Break one, and both fade." }],
  },
  3: {
    intro: [
      { who: "grunt", text: "The pale one walks the ridge! Bring him down!" },
      { who: "zaryn", text: "Let them come." },
    ],
  },
  4: {
    intro: [
      { who: "zaryn", text: "The monoliths are shattered. Something huge did this." },
      { who: "pact", text: "A guardian of the old Pact. Twisted. Chained." },
    ],
    lore: [{ at: 0.45, who: "glyph", text: "We carved the Leviathan from obsidian to guard the road. Forgive us." }],
  },
  5: {
    intro: [
      { who: "general", text: "Warden. Turn back, and I may let your world burn slowly." },
      { who: "zaryn", text: "I've heard better threats from the wind." },
    ],
  },
  6: {
    intro: [
      { who: "zaryn", text: "The ground is shaking. The lair is close." },
      { who: "leviathan", text: "...WARDEN..." },
    ],
  },
  7: {
    intro: [
      { who: "zaryn", text: "Down into the red stone. The air tastes of iron." },
      { who: "pact", text: "The caves remember us. Listen to the walls." },
    ],
  },
  8: {
    intro: [
      { who: "zaryn", text: "These crystals glow like Pact-light. But colder." },
      { who: "glyph", text: "The Crown's roots drink here. The crystals are its veins." },
    ],
    lore: [{ at: 0.5, who: "zaryn", text: "The crystals pulse. Like a heartbeat. Like something feeding." }],
  },
  9: {
    intro: [
      { who: "princess", text: "Can you hear us, Warden? The vaults carry every whisper." },
      { who: "princess", text: "Father says you'll kneel. I think you'll break first." },
    ],
  },
  10: {
    intro: [
      { who: "zaryn", text: "Stalactites like teeth. This whole cave is a mouth." },
      { who: "maw", text: "...hungry..." },
    ],
  },
  11: {
    intro: [
      { who: "pact", text: "Beyond this crossing lies the Heart. Be careful, Warden." },
      { who: "zaryn", text: "Careful is for people with more time." },
    ],
  },
  12: {
    intro: [
      { who: "zaryn", text: "The Heart of the Abyss. Something vast is breathing below." },
    ],
  },
  13: {
    intro: [
      { who: "zaryn", text: "The Gates of Kthar. Their city, built on our ruins." },
      { who: "grunt", text: "Close the gates! The Warden is here!" },
    ],
    lore: [{ at: 0.5, who: "zaryn", text: "Alien homes, stacked like tombs. Lights in every window." }],
  },
  14: {
    intro: [
      { who: "general", text: "Enjoy my city, Warden. Every spire is a blade pointed at you." },
    ],
    lore: [{ at: 0.6, who: "glyph", text: "The General serves the Crown. But the Crown does not serve him." }],
  },
  15: {
    intro: [
      { who: "zaryn", text: "A cathedral of tentacles. They worship something down here." },
      { who: "queen", text: "We worship the hunger, little Warden. And the hunger worships me." },
    ],
  },
  16: {
    intro: [
      { who: "zaryn", text: "Crimson viaducts. Rivers of red light run toward the palace." },
      { who: "pact", text: "That light is the sun's. They are draining it." },
    ],
  },
  17: {
    intro: [
      { who: "general", text: "My war-walk. My soldiers. My victory." },
      { who: "zaryn", text: "We'll see whose it is." },
    ],
  },
  18: {
    intro: [
      { who: "zaryn", text: "The General's Bastion. End of the line for Vexor." },
    ],
  },
  19: {
    intro: [
      { who: "zaryn", text: "The palace. Blades on every wall." },
      { who: "king", text: "Welcome, Warden. Few guests come this far. None leave." },
    ],
  },
  20: {
    intro: [
      { who: "glyph", text: "When the eclipse comes, the Crown will swallow the sun." },
      { who: "zaryn", text: "Then I stop it before the eclipse." },
    ],
    lore: [{ at: 0.5, who: "glyph", text: "Painted here: the first Wardens, kneeling to a crowned shadow." }],
  },
  21: {
    intro: [
      { who: "princess", text: "My sanctum, Warden. Mind the mirrors. They bite." },
    ],
  },
  22: {
    intro: [
      { who: "zaryn", text: "Royal Bloodways. The palace bleeds red light." },
      { who: "queen", text: "Come closer, Warden. I have a story for you." },
    ],
  },
  23: {
    intro: [
      { who: "zaryn", text: "The Chamber of the Queen. The air hums with stolen sunlight." },
    ],
  },
  24: {
    intro: [
      { who: "pact", text: "The Crown is above you. So is the King." },
      { who: "zaryn", text: "Then up I go." },
    ],
    lore: [{ at: 0.55, who: "zaryn", text: "The red sun is dimmer now. I can feel it fading." }],
  },
  25: {
    intro: [
      { who: "king", text: "The last stair, Warden. My throne waits." },
      { who: "zaryn", text: "So does the end of your reign." },
    ],
  },
};

// ---------------------------------------------------------------- bosses
export const BOSS_STORY = {
  6: {
    pre: [
      { who: "leviathan", text: "WARDEN... I WAS... GUARDIAN..." },
      { who: "zaryn", text: "Then let me set you free." },
    ],
    defeat: { who: "leviathan", text: "...below... the Crown's roots... go below..." },
  },
  12: {
    pre: [
      { who: "maw", text: "The Queen feeds me Wardens. You shine brightest." },
      { who: "zaryn", text: "Choke on it." },
    ],
    defeat: { who: "pact", text: "The Maw is silent. Above, the alien city waits." },
  },
  18: {
    pre: [
      { who: "general", text: "You crossed my wasteland, my caves, my city." },
      { who: "general", text: "No further. The Legion ends you here." },
      { who: "zaryn", text: "Your Legion said that too." },
    ],
    defeat: { who: "general", text: "Fool... the Crown needs a heart... ask the Princess whose..." },
  },
  21: {
    pre: [
      { who: "princess", text: "Vexor was a blunt instrument. I am the blade." },
      { who: "zaryn", text: "He said the Crown needs a heart. Whose, Nyxara?" },
      { who: "princess", text: "...Mine. Father promised me a throne. Mother promised him my heart." },
      { who: "princess", text: "So I'll take yours instead." },
    ],
    defeat: { who: "princess", text: "Go on, then. Ask my mother... what she did to the last Warden." },
  },
  23: {
    pre: [
      { who: "queen", text: "The last Warden came to us in peace, long ago." },
      { who: "queen", text: "He offered a Pact. We offered him a crown. He refused." },
      { who: "queen", text: "So we made the Dark Crown from his light." },
      { who: "zaryn", text: "Then I'll take his light back." },
    ],
    defeat: { who: "queen", text: "Kthar... will finish... the eclipse..." },
  },
  25: {
    pre: [
      { who: "king", text: "Kneel, Warden. The eclipse is almost here." },
      { who: "king", text: "Your Pact was a cage. My Crown will break it, and drink your sun." },
      { who: "zaryn", text: "The Pact isn't a cage. It's a promise." },
      { who: "zaryn", text: "And I keep my promises." },
    ],
    defeat: { who: "king", text: "The Crown... cannot... fall..." },
  },
};

// ---------------------------------------------------------------- ending
export const ENDING = [
  {
    bg: "bg_sky_redsun",
    layers: ["bg_far_spires"],
    cast: [
      { key: "king", x: 0.78, s: 1.0, fallen: true },
      { key: "hero_zaryn", x: 0.24, s: 1.0 },
    ],
    caption: "THE KING FALLS",
    text: "King Kthar falls upon his throne. The Dark Crown rolls across the obsidian floor.",
  },
  {
    bg: "bg_cave",
    cast: [{ key: "hero_zaryn", x: 0.3, s: 1.0 }],
    caption: "THE LAST WARDEN'S LIGHT",
    text: "Inside the Crown, Zaryn finds the light of the Warden who came before. He sets it free.",
  },
  {
    bg: "bg_sky_redsun",
    layers: ["bg_far_spires", "bg_mid_ruins"],
    cast: [{ key: "hero_zaryn", x: 0.5, s: 1.05 }],
    caption: "THE RED SUN RISES",
    text: "The stolen sunlight pours back into the sky. The red sun burns bright again.",
  },
  {
    bg: "bg_alien_homes",
    cast: [
      { key: "princess", x: 0.8, s: 0.8, dim: true },
      { key: "grunt_2", x: 0.92, s: 0.75, dim: true },
    ],
    caption: "THE HOUSE SCATTERS",
    text: "Without the Crown, the alien army flees to the stars. In the shadows, Princess Nyxara watches, and smiles.",
  },
  {
    bg: "bg_sky_redsun",
    layers: ["bg_mid_ruins"],
    cast: [{ key: "hero_zaryn", x: 0.26, s: 1.0 }],
    caption: "WARDEN OF THE CELESTIAL PACT",
    text: "\"Not from your stars, but for your worlds.\" The planet is free. The Pact endures.",
  },
];

export const MUSIC_CREDITS = [
  ["Menu theme", "\"Darkness March\" by Alexandr Zhelanov (CC-BY 4.0)"],
  ["Act I", "\"Desolate\" by Matthew Pablo (CC-BY 3.0)"],
  ["Act II", "\"Dark chamber\" by Marcelo Fernandez (CC-BY 4.0)"],
  ["Act III", "\"Dark City\" by Muncheybobo (CC-BY 3.0)"],
  ["Act IV", "\"Sinister Abode\" by Zane Little Music (CC0)"],
  ["Boss battles", "\"Determined Pursuit\" by Emma_MA (CC0)"],
  ["Final boss", "\"Blackmoor Colossus\" by Matthew Pablo (CC-BY 3.0)"],
  ["Victory", "\"Victory Fanfare Short\" by cynicmusic (CC0)"],
  ["Game over", "\"No Hope\" by CleytonKauffman (CC0)"],
];
