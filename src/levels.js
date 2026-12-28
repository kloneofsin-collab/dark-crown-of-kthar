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
    const seg = mergedGround.find((s) => targetX >= s.x + 110 && targetX <= s.x + s.w - 110)
      || mergedGround.find((s) => s.x > targetX && s.w >= 260);
    if (seg) {
      const cx = Math.max(seg.x + 110, Math.min(seg.x + seg.w - 110, targetX));
      checkpoints.push({ x: cx, y: GROUND_Y });
    }
  }

  // Generate elevated platforms across the level.
  // Tier-2 tops are capped so a well-timed double jump (~270px) can always reach them.
  let px = 420;
  while (px < playEnd - 220) {
    const pw = Math.floor(170 + rand() * 170);
    const tier = rand() < 0.58 ? 1 : 2;
    const py = tier === 1
      ? GROUND_Y - (125 + Math.floor(rand() * 28))
      : GROUND_Y - (206 + Math.floor(rand() * 24));
    platforms.push({ x: px, y: py, w: pw, tier });
    px += Math.floor(300 + rand() * 250);
  }

  // Separate static platforms that overlap or sit too close to stack cleanly.
  platforms.sort((a, b) => a.x - b.x);
  for (let i = 0; i < platforms.length; i++) {
    for (let j = i + 1; j < platforms.length; j++) {
      const a = platforms[i];
      const b = platforms[j];
      const overlapX = a.x < b.x + b.w + 18 && a.x + a.w + 18 > b.x;
      const overlapY = Math.abs(a.y - b.y) < 40;
      if (overlapX && overlapY) {
        b.x = a.x + a.w + 28;
      }
    }
  }
  // Drop platforms pushed into the boss arena / end zone
  for (let i = platforms.length - 1; i >= 0; i--) {
    if (platforms[i].x + platforms[i].w > playEnd - 40 || platforms[i].x < 280) {
      platforms.splice(i, 1);
    }
  }

  // Pickups and platform patrol enemies, placed after platforms are separated.
  for (const p of platforms) {
    if (rand() < 0.36) {
      pickups.push({
        x: p.x + p.w * 0.5,
        y: p.y - 36,
        kind: rand() < 0.45 ? "health" : "energy",
      });
    }
    if (rand() < 0.42 * spec.enemyDensity && p.w >= 190) {
      let eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
      if (eKey === "creature_2") eKey = spec.enemies.find((k) => k !== "creature_2") || "creature_1";
      enemies.push({
        key: eKey,
        x: p.x + p.w * 0.5,
        y: p.y - 13,
        minX: p.x + 28,
        maxX: p.x + p.w - 28,
        surface: "platform",
        levelScale: 1 + (id - 1) * 0.055,
      });
    }
  }

  // Moving platforms: search for a clear sweep, including rider headroom,
  // so they never travel through another platform, the ground, spikes, or each other.
  const MOVE_W = 156;
  const MOVE_H = 24;
  const HEADROOM = 120;
  const CLEAR = 12;

  function sweepRect(mp) {
    const hw = mp.w / 2;
    const hh = MOVE_H / 2;
    return {
      l: mp.x - mp.dx - hw - CLEAR,
      r: mp.x + mp.dx + hw + CLEAR,
      t: mp.y - mp.dy - hh - HEADROOM,
      b: mp.y + mp.dy + hh + CLEAR,
    };
  }
  function overlaps(a, b) {
    return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  }
  function staticRect(p) {
    return { l: p.x, r: p.x + p.w, t: p.y - 13, b: p.y + 13 };
  }
  function sweepBlocked(mp) {
    const sw = sweepRect(mp);
    if (sw.b > GROUND_Y - 8) {
      // Allow the sweep to pass over pits, but not to sink into solid ground.
      const left = sw.l;
      const right = sw.r;
      for (const g of mergedGround) {
        if (left < g.x + g.w && right > g.x) return true;
      }
    }
    for (const p of platforms) {
      if (overlaps(sw, staticRect(p))) return true;
    }
    for (const sp of spikes) {
      const sr = { l: sp.x - 40, r: sp.x + 40, t: sp.y - 36, b: sp.y + 4 };
      if (overlaps(sw, sr)) return true;
    }
    for (const other of movingPlatforms) {
      if (overlaps(sw, sweepRect(other))) return true;
    }
    if (mp.x - mp.dx - mp.w / 2 < 360) return true;
    if (mp.x + mp.dx + mp.w / 2 > playEnd - 80) return true;
    return false;
  }

  const pitCenters = pitZones.map((p) => p.x + p.w * 0.5);
  const anchors = [];
  for (const c of pitCenters) anchors.push(c);
  for (let x = 980; x < playEnd - 260; x += 210) anchors.push(x);

  for (let i = 0; i < spec.moving; i++) {
    const preferVertical = rand() < 0.42;
    let placed = null;
    const order = anchors.slice().sort((a, b) => {
      const da = Math.abs(a - (pitCenters[i % Math.max(1, pitCenters.length)] || a));
      const db = Math.abs(b - (pitCenters[i % Math.max(1, pitCenters.length)] || b));
      return da - db;
    });

    const tries = [];
    for (const ax of order) {
      if (preferVertical) {
        for (const dy of [70, 56, 44]) {
          tries.push({ x: ax, y: GROUND_Y - 150, w: MOVE_W, dx: 0, dy, speed: 0.85 + rand() * 0.45, phase: rand() * Math.PI * 2, vertical: true });
        }
      }
      for (const yOff of [86, 104, 122, 70]) {
        for (const dx of [110, 86, 64]) {
          tries.push({ x: ax, y: GROUND_Y - yOff, w: MOVE_W, dx, dy: 0, speed: 0.8 + rand() * 0.5 + id * 0.012, phase: rand() * Math.PI * 2, vertical: false });
        }
      }
      if (!preferVertical) {
        for (const dy of [64, 48]) {
          tries.push({ x: ax, y: GROUND_Y - 146, w: MOVE_W, dx: 0, dy, speed: 0.85 + rand() * 0.4, phase: rand() * Math.PI * 2, vertical: true });
        }
      }
    }

    for (const cand of tries) {
      if (!sweepBlocked(cand)) {
        placed = cand;
        break;
      }
    }
    if (!placed) {
      for (let ax = 700; ax < playEnd - 220 && !placed; ax += 48) {
        for (const w of [140, 120, 104]) {
          for (const yOff of [78, 96, 118, 140, 64]) {
            for (const dx of [48, 32, 0]) {
              const cand = { x: ax, y: GROUND_Y - yOff, w, dx, dy: dx === 0 ? 36 : 0, speed: 0.9, phase: rand() * Math.PI * 2, vertical: dx === 0 };
              if (!sweepBlocked(cand)) { placed = cand; break; }
            }
            if (placed) break;
          }
          if (placed) break;
        }
      }
    }
    if (placed) movingPlatforms.push(placed);
  }

  // Spikes placed safely away from spawn, checkpoints, and pit edges
  let spikePlaced = 0;
  let attempts = 0;
  while (spikePlaced < spec.spikes && attempts < 160) {
    attempts++;
    const seg = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!seg || seg.w < 320) continue;
    const sx = Math.floor(seg.x + 120 + rand() * (seg.w - 240));
    if (sx < 620 || sx > playEnd - 220) continue;
    const nearCp = checkpoints.some((c) => Math.abs(c.x - sx) < 160);
    const nearSpike = spikes.some((s) => Math.abs(s.x - sx) < 220);
    const underMover = movingPlatforms.some((mp) => {
      const sw = sweepRect(mp);
      return sx > sw.l - 20 && sx < sw.r + 20;
    });
    if (nearCp || nearSpike || underMover) continue;
    spikes.push({ x: sx, y: GROUND_Y, w: 72 });
    spikePlaced++;
  }

  // Ground enemies distributed across the level
  const groundEnemyTarget = Math.floor((spec.length / 340) * spec.enemyDensity);
  let geCount = 0;
  attempts = 0;
  while (geCount < groundEnemyTarget && attempts < 320) {
    attempts++;
    const seg = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!seg || seg.w < 220) continue;
    const ex = Math.floor(seg.x + 90 + rand() * (seg.w - 180));
    if (ex < 560 || ex > playEnd - 140) continue;
    const nearCp = checkpoints.some((c) => Math.abs(c.x - ex) < 130);
    const nearOther = enemies.some((e) => Math.abs(e.x - ex) < 175 && Math.abs(e.y - GROUND_Y) < 80);
    if (nearCp || nearOther) continue;
    let eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
    const flyer = eKey === "creature_2";
    if (flyer) {
      // Keep flyers in open air, clear of platforms.
      let fy = GROUND_Y - (150 + Math.floor(rand() * 70));
      const flyerBox = (x, y) => ({ l: x - 36, r: x + 36, t: y - 64, b: y + 8 });
      let ok = false;
      for (let k = 0; k < 8; k++) {
        const box = flyerBox(ex, fy);
        const hitPlat = platforms.some((p) => overlaps(box, staticRect(p)));
        const hitMove = movingPlatforms.some((mp) => overlaps(box, sweepRect(mp)));
        if (!hitPlat && !hitMove && fy < GROUND_Y - 110 && fy > 160) { ok = true; break; }
        fy -= 28;
        if (fy < 180) fy = GROUND_Y - 130;
      }
      if (!ok) continue;
      enemies.push({
        key: eKey,
        x: ex,
        y: fy,
        minX: Math.max(seg.x + 40, ex - 180),
        maxX: Math.min(seg.x + seg.w - 40, ex + 180),
        surface: "air",
        levelScale: 1 + (id - 1) * 0.055,
      });
    } else {
      enemies.push({
        key: eKey,
        x: ex,
        y: GROUND_Y,
        minX: Math.max(seg.x + 40, ex - 200),
        maxX: Math.min(seg.x + seg.w - 40, ex + 200),
        surface: "ground",
        levelScale: 1 + (id - 1) * 0.055,
      });
    }
    geCount++;
  }

  for (const e of enemies) {
    if (e.key !== "creature_2") continue;
    for (let k = 0; k < 10; k++) {
      const box = { l: e.x - 34, r: e.x + 34, t: e.y - 68, b: e.y + 6 };
      const hit = platforms.some((p) => overlaps(box, staticRect(p)))
        || movingPlatforms.some((mp) => overlaps(box, sweepRect(mp)));
      if (!hit) break;
      e.y += 26;
      if (e.y > GROUND_Y - 90) e.y = 200;
    }
  }

  // Falling rock zones for cave & late palace levels, kept off moving-platform sweeps.
  if (spec.fallingRocks) {
    for (let rx = 850; rx < playEnd - 250; rx += Math.floor(420 + rand() * 280)) {
      let x = rx;
      for (let k = 0; k < 6; k++) {
        const blocked = movingPlatforms.some((mp) => {
          const sw = sweepRect(mp);
          return x > sw.l - 16 && x < sw.r + 16;
        });
        if (!blocked) break;
        x += 70;
      }
      const stillBlocked = movingPlatforms.some((mp) => {
        const sw = sweepRect(mp);
        return x > sw.l - 16 && x < sw.r + 16;
      });
      if (!stillBlocked && x < playEnd - 180) rockZones.push({ x, cooldown: 2.2 + rand() * 2.0 });
    }
  }

  // Boss arena platforms (2 side ledges for tactical dodging)
  if (spec.boss) {
    const arenaStart = playEnd;
    platforms.push({ x: arenaStart + 110, y: GROUND_Y - 155, w: 180, tier: 1 });
    platforms.push({ x: arenaStart + arenaWidth - 290, y: GROUND_Y - 155, w: 180, tier: 1 });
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
