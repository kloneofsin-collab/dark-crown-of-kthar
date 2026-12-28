// Seeded deterministic PRNG (Mulberry32)
function makeRng(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const ACTS = {
  1: { name: "Act I: Red-Sun Wasteland", color: "#d93829", bgMode: "wasteland" },
  2: { name: "Act II: The Blood Caves", color: "#a82442", bgMode: "cave" },
  3: { name: "Act III: Gothic Alien City", color: "#c42b1c", bgMode: "city" },
  4: { name: "Act IV: Palace of the Dark Crown", color: "#ff2a4b", bgMode: "palace" },
};

const LEVEL_SPECS = [
  // ACT I: RED-SUN WASTELAND (1-6)
  { id: 1, act: 1, title: "Crimson Horizon", length: 5000, pits: 2, spikes: 4, moving: 0, fallingRocks: false, darkCave: false, enemyDensity: 0.75, enemies: ["grunt_1", "creature_1"] },
  { id: 2, act: 1, title: "Ash of the Pact", length: 5400, pits: 3, spikes: 5, moving: 1, fallingRocks: false, darkCave: false, enemyDensity: 0.85, enemies: ["grunt_1", "grunt_2", "creature_1"] },
  { id: 3, act: 1, title: "Obsidian Ridge", length: 5800, pits: 4, spikes: 6, moving: 2, fallingRocks: false, darkCave: false, enemyDensity: 0.92, enemies: ["grunt_1", "grunt_2", "creature_3"] },
  { id: 4, act: 1, title: "Shattered Monoliths", length: 6200, pits: 5, spikes: 7, moving: 2, fallingRocks: false, darkCave: false, enemyDensity: 1.0, enemies: ["grunt_1", "grunt_2", "creature_1", "creature_3"] },
  { id: 5, act: 1, title: "Bloodplain Gauntlet", length: 6600, pits: 5, spikes: 8, moving: 3, fallingRocks: false, darkCave: false, enemyDensity: 1.08, enemies: ["grunt_2", "grunt_3", "creature_1", "creature_3"] },
  {
    id: 6, act: 1, title: "Lair of the Leviathan", length: 5800, pits: 4, spikes: 6, moving: 2, fallingRocks: false, darkCave: false, enemyDensity: 0.95,
    enemies: ["grunt_2", "creature_1", "creature_3"],
    boss: { key: "creature_1", name: "OBSIDIAN LEVIATHAN", subtitle: "Wasteland Mini-Boss", hp: 320, scale: 1.85, type: "leviathan", speed: 185 },
  },

  // ACT II: THE BLOOD CAVES (7-12)
  { id: 7, act: 2, title: "Descent Under Red Stone", length: 6000, pits: 5, spikes: 7, moving: 2, fallingRocks: true, darkCave: true, enemyDensity: 1.0, enemies: ["creature_1", "creature_2", "creature_3"] },
  { id: 8, act: 2, title: "Crystal Chasm", length: 6400, pits: 6, spikes: 8, moving: 3, fallingRocks: true, darkCave: true, enemyDensity: 1.06, enemies: ["creature_1", "creature_2", "grunt_2"] },
  { id: 9, act: 2, title: "The Whispering Vaults", length: 6800, pits: 6, spikes: 9, moving: 4, fallingRocks: true, darkCave: true, enemyDensity: 1.12, enemies: ["creature_2", "creature_3", "grunt_2", "grunt_3"] },
  { id: 10, act: 2, title: "Stalactite Crucible", length: 7200, pits: 7, spikes: 10, moving: 4, fallingRocks: true, darkCave: true, enemyDensity: 1.18, enemies: ["creature_1", "creature_2", "creature_3", "grunt_3"] },
  { id: 11, act: 2, title: "Abyssal Crossing", length: 7600, pits: 8, spikes: 10, moving: 5, fallingRocks: true, darkCave: true, enemyDensity: 1.24, enemies: ["creature_2", "creature_3", "grunt_3", "grunt_4"] },
  {
    id: 12, act: 2, title: "Heart of the Abyss", length: 6400, pits: 6, spikes: 8, moving: 3, fallingRocks: true, darkCave: true, enemyDensity: 1.05,
    enemies: ["creature_1", "creature_2", "creature_3"],
    boss: { key: "creature_2", name: "ABYSSAL MAW", subtitle: "Cave World Mini-Boss", hp: 420, scale: 1.9, type: "maw", speed: 165 },
  },

  // ACT III: GOTHIC ALIEN CITY (13-18)
  { id: 13, act: 3, title: "Gates of Kthar", length: 7000, pits: 6, spikes: 9, moving: 4, fallingRocks: false, darkCave: false, enemyDensity: 1.2, enemies: ["grunt_1", "grunt_2", "grunt_3"] },
  { id: 14, act: 3, title: "Spire Districts", length: 7400, pits: 7, spikes: 10, moving: 5, fallingRocks: false, darkCave: false, enemyDensity: 1.25, enemies: ["grunt_2", "grunt_3", "grunt_4", "creature_2"] },
  { id: 15, act: 3, title: "Cathedral of Tentacles", length: 7800, pits: 7, spikes: 11, moving: 5, fallingRocks: false, darkCave: false, enemyDensity: 1.3, enemies: ["grunt_1", "grunt_3", "grunt_4", "creature_3"] },
  { id: 16, act: 3, title: "Crimson Viaducts", length: 8200, pits: 8, spikes: 12, moving: 6, fallingRocks: false, darkCave: false, enemyDensity: 1.35, enemies: ["grunt_2", "grunt_3", "grunt_4", "creature_2"] },
  { id: 17, act: 3, title: "Citadel War-Walk", length: 8600, pits: 9, spikes: 12, moving: 6, fallingRocks: false, darkCave: false, enemyDensity: 1.4, enemies: ["grunt_1", "grunt_2", "grunt_3", "grunt_4"] },
  {
    id: 18, act: 3, title: "The General's Bastion", length: 7200, pits: 6, spikes: 9, moving: 4, fallingRocks: false, darkCave: false, enemyDensity: 1.2,
    enemies: ["grunt_2", "grunt_3", "grunt_4"],
    boss: { key: "general", name: "GENERAL VEXOR", subtitle: "Commander of the Dark Legion", hp: 560, scale: 1.12, type: "general", speed: 215 },
  },

  // ACT IV: PALACE OF THE DARK CROWN (19-25)
  { id: 19, act: 4, title: "Hall of Obsidian Blades", length: 8200, pits: 8, spikes: 12, moving: 6, fallingRocks: false, darkCave: false, enemyDensity: 1.42, enemies: ["grunt_3", "grunt_4", "creature_2", "creature_3"] },
  { id: 20, act: 4, title: "Gallery of the Eclipse", length: 8600, pits: 9, spikes: 13, moving: 7, fallingRocks: true, darkCave: false, enemyDensity: 1.48, enemies: ["grunt_2", "grunt_3", "grunt_4", "creature_2"] },
  {
    id: 21, act: 4, title: "Sanctum of the Princess", length: 7600, pits: 7, spikes: 10, moving: 5, fallingRocks: false, darkCave: false, enemyDensity: 1.3,
    enemies: ["grunt_3", "grunt_4", "creature_2"],
    boss: { key: "princess", name: "PRINCESS NYXARA", subtitle: "Heir of House Kthar", hp: 660, scale: 1.08, type: "princess", speed: 245 },
  },
  { id: 22, act: 4, title: "Royal Bloodways", length: 9000, pits: 9, spikes: 14, moving: 7, fallingRocks: true, darkCave: false, enemyDensity: 1.54, enemies: ["grunt_1", "grunt_2", "grunt_3", "grunt_4", "creature_2"] },
  {
    id: 23, act: 4, title: "Chamber of the Queen", length: 7800, pits: 7, spikes: 11, moving: 5, fallingRocks: false, darkCave: false, enemyDensity: 1.35,
    enemies: ["grunt_3", "grunt_4", "creature_2", "creature_3"],
    boss: { key: "queen", name: "QUEEN MALVETH", subtitle: "Sovereign of the Red Sun", hp: 780, scale: 1.06, type: "queen", speed: 210 },
  },
  { id: 24, act: 4, title: "Ascent to the Dark Crown", length: 9600, pits: 10, spikes: 15, moving: 8, fallingRocks: true, darkCave: true, enemyDensity: 1.6, enemies: ["grunt_2", "grunt_3", "grunt_4", "creature_1", "creature_2", "creature_3"] },
  {
    id: 25, act: 4, title: "Throne of King Kthar", length: 8400, pits: 8, spikes: 12, moving: 6, fallingRocks: true, darkCave: false, enemyDensity: 1.45,
    enemies: ["grunt_3", "grunt_4", "creature_2", "creature_3"],
    boss: { key: "king", name: "KING KTHAR", subtitle: "Lord of the Dark Crown", hp: 1050, scale: 1.12, type: "king", speed: 225 },
  },
];

export function getLevelMeta(id) {
  return LEVEL_SPECS.find((l) => l.id === id) || LEVEL_SPECS[0];
}

export function getAllLevelMetas() {
  return LEVEL_SPECS;
}

export function buildLevelData(id) {
  const spec = getLevelMeta(id);
  const rand = makeRng(id * 9973 + 1337);
  const GROUND_Y = 620;
  const arenaWidth = spec.boss ? 1120 : 520;
  const playEnd = spec.length - arenaWidth;

  // Build ground segments with jumpable pits
  const groundSegments = [];
  const pitZones = [];
  let cursor = 0;

  // Safe starting runway
  const startLen = 780;
  groundSegments.push({ x: 0, w: startLen });
  cursor = startLen;

  const pitCount = spec.pits;
  const usable = Math.max(1200, playEnd - startLen - 400);
  const step = usable / Math.max(1, pitCount + 1);

  for (let i = 0; i < pitCount; i++) {
    const segLen = Math.floor(step * (0.62 + rand() * 0.45));
    const pitW = Math.floor(135 + rand() * Math.min(95, 45 + id * 2.2)); // Always clearable with double jump
    if (cursor + segLen + pitW < playEnd - 240) {
      groundSegments.push({ x: cursor, w: segLen });
      pitZones.push({ x: cursor + segLen, w: pitW });
      cursor += segLen + pitW;
    }
  }
  // Remaining ground through boss arena / end portal
  groundSegments.push({ x: cursor, w: spec.length - cursor + 200 });

  // Merge adjacent segments if touching
  const mergedGround = [];
  for (const seg of groundSegments) {
    const prev = mergedGround[mergedGround.length - 1];
    if (prev && prev.x + prev.w >= seg.x - 2) {
      prev.w = Math.max(prev.w, seg.x + seg.w - prev.x);
    } else {
      mergedGround.push({ ...seg });
    }
  }

  // Elevated platforms (hand-tuned height tiers reachable by jump/double-jump)
  const platforms = [];
  const movingPlatforms = [];
  const pickups = [];
  const spikes = [];
  const checkpoints = [];
  const enemies = [];
  const rockZones = [];

  // Place 2 checkpoints on long levels (around 36% and 70% of playEnd)
  const cpFractions = spec.length >= 7000 ? [0.34, 0.68] : [0.5];
  for (const frac of cpFractions) {
    const targetX = Math.floor(playEnd * frac);
    // Snap onto a solid ground segment
    const seg = mergedGround.find((s) => targetX >= s.x + 110 && targetX <= s.x + s.w - 110)
      || mergedGround.find((s) => s.x > targetX && s.w >= 260);
    if (seg) {
      const cx = Math.max(seg.x + 110, Math.min(seg.x + seg.w - 110, targetX));
      checkpoints.push({ x: cx, y: GROUND_Y });
    }
  }

  // Generate elevated platforms across the level
  let px = 420;
  while (px < playEnd - 220) {
    const pw = Math.floor(170 + rand() * 170);
    const tier = rand() < 0.58 ? 1 : 2;
    const py = tier === 1 ? GROUND_Y - (125 + Math.floor(rand() * 40)) : GROUND_Y - (245 + Math.floor(rand() * 45));
    platforms.push({ x: px, y: py, w: pw });

    // Chance of health or energy shard on platform
    if (rand() < 0.36) {
      pickups.push({
        x: px + pw * 0.5,
        y: py - 34,
        kind: rand() < 0.45 ? "health" : "energy",
      });
    }

    // Chance of an enemy patrolling this platform
    if (rand() < 0.42 * spec.enemyDensity && pw >= 190) {
      const eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
      enemies.push({
        key: eKey,
        x: px + pw * 0.5,
        y: py - 10,
        minX: px + 24,
        maxX: px + pw - 24,
        levelScale: 1 + (id - 1) * 0.055,
      });
    }

    px += Math.floor(290 + rand() * 240);
  }

  // Moving platforms (often near pits or high paths)
  for (let i = 0; i < spec.moving; i++) {
    const pit = pitZones[i % Math.max(1, pitZones.length)];
    const mx = pit
      ? pit.x + pit.w * 0.5
      : Math.floor(900 + ((playEnd - 1200) * (i + 0.5)) / Math.max(1, spec.moving));
    const vertical = rand() < 0.45;
    movingPlatforms.push({
      x: mx,
      y: vertical ? GROUND_Y - 135 : GROUND_Y - (115 + Math.floor(rand() * 75)),
      w: 156,
      dx: vertical ? 0 : Math.floor(85 + rand() * 65),
      dy: vertical ? Math.floor(75 + rand() * 55) : 0,
      speed: 0.9 + rand() * 0.7 + id * 0.02,
      phase: rand() * Math.PI * 2,
    });
  }

  // Spikes placed safely away from spawn, checkpoints, and pit edges
  let spikePlaced = 0;
  let attempts = 0;
  while (spikePlaced < spec.spikes && attempts < 120) {
    attempts++;
    const seg = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!seg || seg.w < 320) continue;
    const sx = Math.floor(seg.x + 120 + rand() * (seg.w - 240));
    if (sx < 620 || sx > playEnd - 220) continue;
    const nearCp = checkpoints.some((c) => Math.abs(c.x - sx) < 160);
    const nearSpike = spikes.some((s) => Math.abs(s.x - sx) < 220);
    if (nearCp || nearSpike) continue;
    spikes.push({ x: sx, y: GROUND_Y, w: 72 });
    spikePlaced++;
  }

  // Ground enemies distributed across the level
  const groundEnemyTarget = Math.floor((spec.length / 340) * spec.enemyDensity);
  let geCount = 0;
  attempts = 0;
  while (geCount < groundEnemyTarget && attempts < 260) {
    attempts++;
    const seg = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!seg || seg.w < 200) continue;
    const ex = Math.floor(seg.x + 80 + rand() * (seg.w - 160));
    if (ex < 560 || ex > playEnd - 140) continue;
    const nearCp = checkpoints.some((c) => Math.abs(c.x - ex) < 130);
    const nearOther = enemies.some((e) => Math.abs(e.x - ex) < 175 && Math.abs(e.y - GROUND_Y) < 80);
    if (nearCp || nearOther) continue;
    const eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
    const isFlyer = eKey === "creature_2";
    enemies.push({
      key: eKey,
      x: ex,
      y: isFlyer ? GROUND_Y - (170 + Math.floor(rand() * 110)) : GROUND_Y - 10,
      minX: Math.max(seg.x + 36, ex - 220),
      maxX: Math.min(seg.x + seg.w - 36, ex + 220),
      levelScale: 1 + (id - 1) * 0.055,
    });
    geCount++;
  }

  // Falling rock zones for cave & late palace levels
  if (spec.fallingRocks) {
    for (let rx = 850; rx < playEnd - 250; rx += Math.floor(420 + rand() * 280)) {
      rockZones.push({ x: rx, cooldown: 2.2 + rand() * 2.0 });
    }
  }

  // Boss arena platforms (2 side ledges for tactical dodging)
  if (spec.boss) {
    const arenaStart = playEnd;
    platforms.push({ x: arenaStart + 110, y: GROUND_Y - 155, w: 180 });
    platforms.push({ x: arenaStart + arenaWidth - 290, y: GROUND_Y - 155, w: 180 });
    pickups.push({ x: arenaStart + 200, y: GROUND_Y - 190, kind: "health" });
  }

  return {
    ...spec,
    actInfo: ACTS[spec.act],
    groundY: GROUND_Y,
    arenaStart: playEnd,
    portalX: spec.length - 140,
    groundSegments: mergedGround,
    platforms,
    movingPlatforms,
    spikes,
    checkpoints,
    pickups,
    enemies,
    rockZones,
  };
}
