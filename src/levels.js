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
  const LOW = 640;
  const STEP = 112; // one tier up; single jump reaches ~150
  const TIER_TOP = [LOW, LOW - STEP, LOW - STEP * 2];
  const GROUND_Y = LOW;
  const arenaWidth = spec.boss ? 1120 : 520;
  const playEnd = spec.length - arenaWidth;
  const act = spec.act;

  // Act pacing: how often motifs appear and how wide plateaus are.
  const actTune = {
    1: { chasmChance: 0.35, highChance: 0.55, plateau: [420, 620], ledgeChance: 0.45 },
    2: { chasmChance: 0.7, highChance: 0.75, plateau: [320, 500], ledgeChance: 0.8 },
    3: { chasmChance: 0.5, highChance: 0.85, plateau: [300, 460], ledgeChance: 0.7 },
    4: { chasmChance: 0.55, highChance: 0.9, plateau: [340, 520], ledgeChance: 0.75 },
  }[act];

  const groundSegments = [];
  const pitZones = [];
  const platforms = [];
  const movingPlatforms = [];
  const pickups = [];
  const spikes = [];
  const checkpoints = [];
  const enemies = [];
  const rockZones = [];
  const climbs = [];

  const seg = (x, w, tier) => ({ x, w, tier, top: TIER_TOP[tier] });

  // Safe starting runway on the valley floor.
  let cursor = 0;
  groundSegments.push(seg(0, 760, 0));
  cursor = 760;

  const pitW = () => Math.floor(120 + rand() * Math.min(80, 40 + id * 1.8));

  // Motifs repeat until the arena / end stretch.
  let motif = 0;
  while (cursor < playEnd - 1500) {
    motif++;
    const wantHigh = rand() < actTune.highChance || motif % 2 === 0;
    const [pMin, pMax] = actTune.plateau;

    // low approach
    const lowLen = Math.floor(240 + rand() * 200);
    groundSegments.push(seg(cursor, lowLen, 0));
    cursor += lowLen;

    // Sheer lift cliff: valley floor straight up to the high ridge (224px).
    // A vertical lift belongs here; the 112px stepped climbs stay open jumps.
    if (motif % 2 === 1 && cursor > 860 && cursor < playEnd - 1900) {
      const pad = Math.floor(380 + rand() * 60);
      groundSegments.push(seg(cursor, pad, 0));
      cursor += pad;
      const highStart = cursor;
      const highLen = Math.floor(360 + rand() * 140);
      groundSegments.push(seg(cursor, highLen, 2));
      climbs.push({ x: highStart, from: 0, to: 2 });
      cursor += highLen;
      const midDown = Math.floor(260 + rand() * 120);
      groundSegments.push(seg(cursor, midDown, 1));
      cursor += midDown;
      const lowDown = Math.floor(280 + rand() * 120);
      groundSegments.push(seg(cursor, lowDown, 0));
      cursor += lowDown;
      continue;
    }

    // climb: low -> mid plateau
    const midLen = Math.floor(pMin + rand() * (pMax - pMin));
    const midStart = cursor;
    groundSegments.push(seg(cursor, midLen, 1));
    cursor += midLen;
    climbs.push({ x: midStart, from: 0, to: 1 });

    if (wantHigh) {
      // mid -> high ridge
      const highLen = Math.floor(pMin + rand() * (pMax - pMin));
      const highStart = cursor;
      groundSegments.push(seg(cursor, highLen, 2));
      climbs.push({ x: highStart, from: 1, to: 2 });

      // elevated chasm between two high ridges, crossed by a hover bridge or a leap
      if (rand() < actTune.chasmChance && cursor + highLen < playEnd - 1700) {
        const gap = pitW();
        pitZones.push({ x: cursor + highLen, w: gap, tier: 2 });
        cursor += highLen + gap;
        const high2 = Math.floor(300 + rand() * 220);
        groundSegments.push(seg(cursor, high2, 2));
        cursor += high2;
      } else {
        cursor += highLen;
      }

      // descend high -> mid
      const mid2 = Math.floor(260 + rand() * 180);
      groundSegments.push(seg(cursor, mid2, 1));
      cursor += mid2;
    }

    // descend mid -> low
    const low2 = Math.floor(240 + rand() * 200);
    groundSegments.push(seg(cursor, low2, 0));
    cursor += low2;

    // valley chasm on the floor
    if (rand() < 0.45 + act * 0.05 && cursor < playEnd - 1700) {
      const gap = pitW();
      pitZones.push({ x: cursor, w: gap, tier: 0 });
      cursor += gap;
    }
  }

  // Finish on the valley floor through the arena / portal.
  // Drop or trim any raised terrain that would intrude into the flat arena / end stretch.
  const flatFrom = playEnd - 520;
  for (let i = groundSegments.length - 1; i >= 0; i--) {
    const g = groundSegments[i];
    if (g.x >= flatFrom) { groundSegments.splice(i, 1); continue; }
    if (g.x + g.w > flatFrom) g.w = flatFrom - g.x;
  }
  cursor = flatFrom;
  if (groundSegments.length && groundSegments[groundSegments.length - 1].tier !== 0) {
    const last = groundSegments[groundSegments.length - 1];
    if (last.tier === 2) {
      groundSegments.push(seg(cursor, 200, 1));
      cursor += 200;
    }
    groundSegments.push(seg(cursor, 220, 0));
    cursor += 220;
  }

  if (groundSegments[groundSegments.length - 1].tier !== 0) {
    const last = groundSegments[groundSegments.length - 1];
    // step down through a mid tier if ending high
    if (last.tier === 2) {
      groundSegments.push(seg(cursor, 260, 1));
      cursor += 260;
    }
  }
  groundSegments.push(seg(cursor, spec.length - cursor + 240, 0));

  // Fill any accidental gap wider than a jump with valley floor.
  groundSegments.sort((a, b) => a.x - b.x);
  for (let i = 0; i < groundSegments.length - 1; i++) {
    const a = groundSegments[i];
    const b = groundSegments[i + 1];
    const gap = b.x - (a.x + a.w);
    if (gap > 210) {
      groundSegments.splice(i + 1, 0, seg(a.x + a.w, gap, 0));
    }
  }

  // Merge same-tier touching segments.
  const mergedGround = [];
  for (const s of groundSegments) {
    const prev = mergedGround[mergedGround.length - 1];
    if (prev && prev.tier === s.tier && prev.x + prev.w >= s.x - 2) {
      prev.w = Math.max(prev.w, s.x + s.w - prev.x);
    } else {
      mergedGround.push({ ...s });
    }
  }

  const groundTopAt = (x) => {
    const s = mergedGround.find((g) => x >= g.x && x <= g.x + g.w);
    return s ? s.top : null;
  };

  // Platforming set pieces. Every ledge and mover is a bridge, a lift, or part of a high road.
  // Combat plateaus stay open: nothing floats over the fighting floor.
  const SLAB = 42; // drawn slab thickness below the standing surface
  const UNDER = 122; // clear air under a slab so Zaryn and grunts walk beneath it
  const MOVER_HALF = 21; // mover sprite is 42px tall, origin centered; body top matches visual top

  function overlaps(a, b) {
    return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
  }
  function platRect(p) {
    return { l: p.x, r: p.x + p.w, t: p.top, b: p.top + SLAB };
  }
  function moverTop(mp) {
    return mp.y - MOVER_HALF;
  }
  function sweepRect(mp) {
    const hw = mp.w / 2;
    return {
      l: mp.x - mp.dx - hw,
      r: mp.x + mp.dx + hw,
      t: moverTop(mp) - mp.dy,
      b: moverTop(mp) + mp.dy + SLAB,
    };
  }
  function groundAt(x) {
    return mergedGround.find((g) => x >= g.x && x <= g.x + g.w) || null;
  }

  const pits = [];
  for (let i = 0; i < mergedGround.length - 1; i++) {
    const a = mergedGround[i];
    const b = mergedGround[i + 1];
    const gap = b.x - (a.x + a.w);
    if (gap > 8) pits.push({ l: a.x + a.w, r: b.x, w: gap, leftTop: a.top, rightTop: b.top, left: a, right: b });
  }

  const cliffs = [];
  for (let i = 0; i < mergedGround.length - 1; i++) {
    const a = mergedGround[i];
    const b = mergedGround[i + 1];
    const gap = b.x - (a.x + a.w);
    if (gap > 4) continue;
    if (b.tier === a.tier) continue;
    const wallX = b.x;
    if (wallX < 780 || wallX > playEnd - 280) continue;
    cliffs.push({ x: wallX, lower: a.top > b.top ? a : b, upper: a.top > b.top ? b : a, rising: b.tier > a.tier });
  }

  let movingWanted = spec.moving;

  // Chasm bridges: horizontal movers level with both rims, kept inside the gap.
  for (const pit of pits) {
    if (movingWanted <= 0) break;
    if (pit.w < 100) continue; // short gaps are a clean jump, no bridge slab
    if (Math.abs(pit.leftTop - pit.rightTop) > 4) continue;
    const rim = pit.leftTop;
    const w = Math.max(96, Math.min(148, Math.floor(pit.w - 36)));
    const room = (pit.w - w) / 2 - 8;
    const dx = Math.max(6, Math.min(28, Math.floor(room)));
    const cx = (pit.l + pit.r) / 2;
    const cand = {
      x: cx,
      y: rim + MOVER_HALF,
      w,
      dx,
      dy: 0,
      speed: 0.7 + rand() * 0.25,
      phase: rand() * Math.PI * 2,
      bridge: true,
      role: "bridge",
    };
    movingPlatforms.push(cand);
    movingWanted--;
  }

  // If a wide chasm still has no bridge and the quota is used up, add stepping stones across it.
  for (const pit of pits) {
    if (pit.w < 150) continue;
    const bridged = movingPlatforms.some((m) => m.role === "bridge" && m.x > pit.l && m.x < pit.r);
    if (bridged) continue;
    const rim = Math.min(pit.leftTop, pit.rightTop);
    const w = 110;
    const top = rim - 100;
    const x = pit.l + pit.w / 2 - w / 2;
    platforms.push({ x, y: top + 13, w, tier: "step", top, role: "step" });
  }

  const reserved = []; // x ranges that already host a set piece
  function rangeFree(l, r, pad = 80) {
    return !reserved.some((z) => l < z.r + pad && r > z.l - pad);
  }
  function reserve(l, r) { reserved.push({ l, r }); }
  for (const m of movingPlatforms) reserve(m.x - m.w / 2 - m.dx, m.x + m.w / 2 + m.dx);
  for (const pit of pits) reserve(pit.l - 40, pit.r + 40);

  // Vertical lifts beside sheer rising cliffs (~224px): slab rests at the lower floor and rises to the upper rim.
  const liftCliffs = cliffs.filter((c) => c.rising && (c.lower.top - c.upper.top) >= 200 && c.lower.w >= 300 && c.upper.w >= 220);
  const liftBudget = Math.max(0, movingWanted - (movingWanted >= 2 ? 1 : 0));
  let liftsPlaced = 0;
  for (const c of liftCliffs) {
    if (movingWanted <= 0 || liftsPlaced >= liftBudget) break;
    const w = 128;
    const gap = 48;
    const right = c.x - gap;
    const left = right - w;
    if (left < c.lower.x + 70) continue;
    if (!rangeFree(left, right, 60)) continue;
    const lowTop = c.lower.top - SLAB; // slab bottom rests on the lower floor so Zaryn steps on
    const highTop = c.upper.top; // level with the upper rim so Zaryn steps off
    const midTop = (lowTop + highTop) / 2;
    const dy = Math.abs(lowTop - highTop) / 2;
    const cand = {
      x: (left + right) / 2,
      y: midTop + MOVER_HALF,
      w,
      dx: 0,
      dy,
      speed: 0.65 + rand() * 0.2,
      phase: rand() * Math.PI * 2,
      role: "lift",
      lowTop,
      highTop,
    };
    movingPlatforms.push(cand);
    reserve(left - 20, c.x + 30);
    movingWanted--;
    liftsPlaced++;
  }

  // High-road stretches: linked ledges high above a combat floor, reconnecting to the next plateau.
  const highRoadHosts = [];
  for (const s of mergedGround) {
    const left = Math.max(s.x, 860);
    const right = Math.min(s.x + s.w, playEnd - 48);
    if (right - left < 360) continue;
    highRoadHosts.push({ ...s, x: left, w: right - left, top: s.top });
  }

  function placeHighRoad(s, useMover) {
    const floor = s.top;
    const top = floor - (UNDER + SLAB); // underside clearance = UNDER
    const ledgeW = 120;
    const gap = 124;
    let count = 3;
    let total = count * ledgeW + (count - 1) * gap;
    if (total > s.w - 180) {
      count = 2;
      total = count * ledgeW + (count - 1) * gap;
    }
    if (total > s.w - 90) return false;
    let x0 = s.x + (s.w - total) / 2;
    // Keep the chain off cliff faces at either end of the host segment.
    const margin = 56;
    if (x0 < s.x + margin) x0 = s.x + margin;
    if (x0 + total > s.x + s.w - margin) x0 = s.x + s.w - margin - total;
    if (x0 < s.x + 40) return false;
    if (!rangeFree(x0, x0 + total, 12)) return false;

    const pieces = [];
    for (let i = 0; i < count; i++) {
      pieces.push({ x: x0 + i * (ledgeW + gap), w: ledgeW, top });
    }
    if (useMover && count >= 2) {
      // Middle or second piece becomes a short horizontal high-road mover.
      const idx = count === 3 ? 1 : 1;
      const p = pieces[idx];
      movingPlatforms.push({
        x: p.x + p.w / 2,
        y: top + MOVER_HALF,
        w: p.w,
        dx: 18,
        dy: 0,
        speed: 0.7 + rand() * 0.2,
        phase: rand() * Math.PI * 2,
        role: "highroad",
      });
      pieces.splice(idx, 1);
    }
    for (const p of pieces) {
      platforms.push({ x: p.x, y: p.top + 13, w: p.w, tier: "ledge", top: p.top, role: "highroad" });
    }
    reserve(x0, x0 + total);
    return true;
  }

  // Spend leftover movers as high-road links, then add static high roads on later combat stretches.
  for (const s of highRoadHosts) {
    if (movingWanted <= 0) break;
    if (placeHighRoad(s, true)) movingWanted--;
  }
  let roads = 0;
  for (const s of highRoadHosts) {
    if (roads >= 2) break;
    if (placeHighRoad(s, false)) roads++;
  }

  // If movers are still owed, add another lift on an unused cliff.
  for (const c of cliffs) {
    if (movingWanted <= 0) break;
    if (!c.rising || (c.lower.top - c.upper.top) < 200 || c.lower.w < 300) continue;
    const w = 124;
    const gap = 48;
    const right = c.x - gap;
    const left = right - w;
    if (left < c.lower.x + 60) continue;
    if (!rangeFree(left, right, 40)) continue;
    const lowTop = c.lower.top - SLAB;
    const highTop = c.upper.top;
    movingPlatforms.push({
      x: (left + right) / 2,
      y: (lowTop + highTop) / 2 + MOVER_HALF,
      w, dx: 0, dy: Math.abs(lowTop - highTop) / 2,
      speed: 0.65 + rand() * 0.2,
      phase: rand() * Math.PI * 2,
      role: "lift",
      lowTop, highTop,
    });
    reserve(left - 20, c.x + 30);
    movingWanted--;
  }

  // If a mover is still owed, build another linked high road on a free stretch of a long floor.
  function placeHighRoadAt(s, x0, useMover) {
    const floor = s.top;
    const top = floor - (UNDER + SLAB);
    const ledgeW = 120;
    const gap = 124;
    const count = 2;
    const total = count * ledgeW + (count - 1) * gap;
    if (x0 < s.x + 40 || x0 + total > s.x + s.w - 40) return false;
    if (!rangeFree(x0, x0 + total, 12)) return false;
    const pieces = [];
    for (let i = 0; i < count; i++) pieces.push({ x: x0 + i * (ledgeW + gap), w: ledgeW, top });
    if (useMover) {
      const p = pieces[1];
      movingPlatforms.push({
        x: p.x + p.w / 2,
        y: top + MOVER_HALF,
        w: p.w,
        dx: 18,
        dy: 0,
        speed: 0.7 + rand() * 0.2,
        phase: rand() * Math.PI * 2,
        role: "highroad",
      });
      pieces.splice(1, 1);
    }
    for (const p of pieces) {
      platforms.push({ x: p.x, y: p.top + 13, w: p.w, tier: "ledge", top: p.top, role: "highroad" });
    }
    reserve(x0, x0 + total);
    return true;
  }
  for (const s of highRoadHosts) {
    if (movingWanted <= 0) break;
    const total = 120 * 2 + 124;
    for (let x0 = s.x + 48; x0 + total <= s.x + s.w - 48 && movingWanted > 0; x0 += 40) {
      if (placeHighRoadAt(s, x0, true)) { movingWanted--; break; }
    }
  }

  // Checkpoints on solid ground, preferring mid/high plateaus so progress saves after climbs.
  const cpFractions = spec.length >= 7000 ? [0.34, 0.68] : [0.5];
  for (const frac of cpFractions) {
    const targetX = playEnd * frac;
    const candidates = mergedGround
      .filter((s) => s.w >= 260 && s.x > 700 && s.x + s.w < playEnd - 120)
      .sort((a, b) => Math.abs(a.x + a.w / 2 - targetX) - Math.abs(b.x + b.w / 2 - targetX));
    const pick = candidates.find((s) => s.tier > 0 && Math.abs(s.x + s.w / 2 - targetX) < 900) || candidates[0];
    if (pick) checkpoints.push({ x: Math.round(pick.x + pick.w / 2), y: pick.top });
  }

  for (const s of mergedGround) {
    if (s.tier > 0 && s.x < playEnd - 200 && rand() < 0.45) {
    }
  }

  // Spikes on solid ground tiers, away from spawn, checkpoints, cliff edges and movers.
  let spikePlaced = 0;
  let attempts = 0;
  while (spikePlaced < spec.spikes && attempts < 220) {
    attempts++;
    const s = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!s || s.w < 340) continue;
    const sx = Math.floor(s.x + 130 + rand() * (s.w - 260));
    if (sx < 640 || sx > playEnd - 220) continue;
    const nearPitLip = mergedGround.some((g, gi) => {
      const n = mergedGround[gi + 1];
      if (!n) return false;
      const gap = n.x - (g.x + g.w);
      if (gap <= 8) return false;
      return Math.abs(sx - (g.x + g.w)) < 190 || Math.abs(sx - n.x) < 190;
    });
    if (nearPitLip) continue;
    if (checkpoints.some((c) => Math.abs(c.x - sx) < 160)) continue;
    if (spikes.some((sp) => Math.abs(sp.x - sx) < 220)) continue;
    if (movingPlatforms.some((mp) => { const sw = sweepRect(mp); return sx > sw.l - 20 && sx < sw.r + 20; })) continue;
    // keep clear of stair ledges landing zones
    if (platforms.some((p) => p.tier === "step" && sx > p.x - 40 && sx < p.x + p.w + 40)) continue;
    spikes.push({ x: sx, y: s.top, w: 72 });
    spikePlaced++;
  }

  // Enemies on ground tiers and ledges.
  const addGroundEnemy = (s, ex) => {
    let eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
    if (eKey === "creature_2") {
      let fy = s.top - (150 + Math.floor(rand() * 60));
      let ok = false;
      for (let k = 0; k < 8; k++) {
        const box = { l: ex - 36, r: ex + 36, t: fy - 64, b: fy + 8 };
        const hit = platforms.some((p) => overlaps(box, platRect(p)))
          || movingPlatforms.some((mp) => overlaps(box, sweepRect(mp)))
          || mergedGround.some((g) => overlaps(box, { l: g.x, r: g.x + g.w, t: g.top, b: 1400 }));
        if (!hit && fy > 120) { ok = true; break; }
        fy -= 30;
      }
      if (!ok) return false;
      enemies.push({
        key: eKey, x: ex, y: fy,
        minX: Math.max(s.x + 40, ex - 180), maxX: Math.min(s.x + s.w - 40, ex + 180),
        surface: "air", levelScale: 1 + (id - 1) * 0.055,
      });
      return true;
    }
    let minX = Math.max(s.x + 40, ex - 200);
    let maxX = Math.min(s.x + s.w - 40, ex + 200);
    for (const mp of movingPlatforms) {
      if (mp.role !== "lift") continue;
      const l = mp.x - mp.w / 2 - 28;
      const r = mp.x + mp.w / 2 + 28;
      if (maxX > l && minX < r) {
        if (ex <= l) maxX = Math.min(maxX, l);
        else if (ex >= r) minX = Math.max(minX, r);
        else return false;
      }
    }
    if (maxX - minX < 40) return false;
    enemies.push({
      key: eKey, x: ex, y: s.top,
      minX, maxX,
      surface: "ground", levelScale: 1 + (id - 1) * 0.055,
    });
    return true;
  };

  const target = Math.floor((spec.length / 340) * spec.enemyDensity);
  let placedEnemies = 0;
  attempts = 0;
  while (placedEnemies < target && attempts < 500) {
    attempts++;
    const s = mergedGround[Math.floor(rand() * mergedGround.length)];
    if (!s || s.w < 240) continue;
    const ex = Math.floor(s.x + 90 + rand() * (s.w - 180));
    if (ex < 600 || ex > playEnd - 140) continue;
    if (checkpoints.some((c) => Math.abs(c.x - ex) < 130)) continue;
    if (spikes.some((sp) => Math.abs(sp.x - ex) < 90)) continue;
    if (enemies.some((e) => Math.abs(e.x - ex) < 170 && Math.abs(e.y - s.top) < 120)) continue;
    // Lifts drop to just above the lower floor, so keep ground enemies and their patrols out of the lift column.
    const inLift = movingPlatforms.some((mp) => {
      if (mp.role !== "lift") return false;
      const l = mp.x - mp.w / 2 - 36;
      const r = mp.x + mp.w / 2 + 36;
      return ex > l && ex < r;
    });
    if (inLift) continue;
    if (addGroundEnemy(s, ex)) placedEnemies++;
  }

  for (const p of platforms) {
    if (p.tier !== "ledge" || p.w < 170) continue;
    if (rand() < 0.35 * spec.enemyDensity) {
      let eKey = spec.enemies[Math.floor(rand() * spec.enemies.length)];
      if (eKey === "creature_2") eKey = spec.enemies.find((k) => k !== "creature_2") || "creature_1";
      enemies.push({
        key: eKey, x: p.x + p.w / 2, y: p.top,
        minX: p.x + 26, maxX: p.x + p.w - 26,
        surface: "platform", levelScale: 1 + (id - 1) * 0.055,
      });
    }
  }

  if (spec.fallingRocks) {
    for (let rx = 850; rx < playEnd - 250; rx += Math.floor(420 + rand() * 280)) {
      let x = rx;
      for (let k = 0; k < 8; k++) {
        const blocked = movingPlatforms.some((mp) => { const sw = sweepRect(mp); return x > sw.l - 16 && x < sw.r + 16; });
        if (!blocked) break;
        x += 70;
      }
      const still = movingPlatforms.some((mp) => { const sw = sweepRect(mp); return x > sw.l - 16 && x < sw.r + 16; });
      if (!still && x < playEnd - 180) rockZones.push({ x, cooldown: 2.2 + rand() * 2.0 });
    }
  }

  for (let i = spikes.length - 1; i >= 0; i--) {
    const sp = spikes[i];
    const sr = { l: sp.x - 40, r: sp.x + 40, t: sp.y - 36, b: sp.y + 4 };
    if (movingPlatforms.some((mp) => overlaps(sweepRect(mp), sr))) spikes.splice(i, 1);
  }

  // Drop pickups that ended up inside a ledge or a raised ground block.
  for (let i = pickups.length - 1; i >= 0; i--) {
    const pk = pickups[i];
    const box = { l: pk.x - 12, r: pk.x + 12, t: pk.y - 12, b: pk.y + 12 };
    const hit = platforms.some((p) => overlaps(box, platRect(p)))
      || mergedGround.some((g) => overlaps(box, { l: g.x, r: g.x + g.w, t: g.top, b: 1400 }));
    if (hit) pickups.splice(i, 1);
  }

  if (spec.boss) {
    const arenaStart = playEnd;
    // Boss-arena side ledges: high enough to walk under, and clear of the boss spawn on the right.
    const bossTop = LOW - 170;
    platforms.push({ x: arenaStart + 150, y: bossTop + 13, w: 170, tier: "ledge", top: bossTop, role: "boss" });
    platforms.push({ x: arenaStart + 500, y: bossTop + 13, w: 170, tier: "ledge", top: bossTop, role: "boss" });
  }

  // Weapon Altars / Crates placed in select levels so players discover new weapons & upgrades
  const weaponAltars = [];
  const ALTAR_PLAN = {
    1: "greatblade",
    2: "daggers",
    4: "lance",
    6: "upgrade",
    8: "greatblade",
    10: "daggers",
    12: "upgrade",
    14: "lance",
    16: "upgrade",
    18: "greatblade",
    20: "lance",
    22: "daggers",
    24: "upgrade",
  };
  if (ALTAR_PLAN[id]) {
    const targetX = id === 1 ? 1450 : playEnd * 0.38;
    const hosts = mergedGround
      .filter((g) => g.w >= 260 && g.x > 620 && g.x + g.w < playEnd - 180)
      .sort((a, b) => Math.abs(a.x + a.w * 0.5 - targetX) - Math.abs(b.x + b.w * 0.5 - targetX));
    for (const host of hosts) {
      let ax = Math.round(host.x + host.w * 0.5);
      // Avoid checkpoints, spikes, and moving platform sweeps
      const safe = (x) =>
        !checkpoints.some((c) => Math.abs(c.x - x) < 120) &&
        !spikes.some((sp) => Math.abs(sp.x - x) < 110) &&
        !movingPlatforms.some((mp) => { const sw = sweepRect(mp); return x > sw.l - 48 && x < sw.r + 48; });
      if (!safe(ax)) {
        for (const off of [-110, 110, -170, 170]) {
          if (ax + off > host.x + 70 && ax + off < host.x + host.w - 70 && safe(ax + off)) {
            ax += off;
            break;
          }
        }
      }
      if (safe(ax)) {
        weaponAltars.push({ x: ax, y: host.top, reward: ALTAR_PLAN[id] });
        break;
      }
    }
  }

  // Torches / crystal lamps: stand on solid ground or ledges, clear of spikes,
  // checkpoints, altars, lift columns and moving-platform sweeps.
  const torches = [];
  {
    const spacing = act === 2 ? 380 : 420;
    const blocked = (x, top) =>
      Math.abs(x - (spec.length - 140)) < 110 ||
      platforms.some((p) => x + 24 > p.x && x - 24 < p.x + p.w &&
        p.top < top - 1 && p.top + SLAB > top - 82) ||
      mergedGround.some((g) => x + 24 > g.x && x - 24 < g.x + g.w && g.top < top - 2) ||
      checkpoints.some((c) => Math.abs(c.x - x) < 90) ||
      spikes.some((sp) => Math.abs(sp.x - x) < 80 && Math.abs(sp.y - top) < 60) ||
      weaponAltars.some((a) => Math.abs(a.x - x) < 90 && Math.abs(a.y - top) < 40) ||
      movingPlatforms.some((mp) => { const sw = sweepRect(mp); return overlaps(sw, { l: x - 40, r: x + 40, t: top - 100, b: top + 40 }); }) ||
      torches.some((t) => Math.abs(t.x - x) < 150 && Math.abs(t.y - top) < 40);
    const kindFor = (i) => {
      if (act === 2) return i % 3 === 2 ? "fungus" : "brazier";
      if (act >= 3) return i % 2 === 1 ? "crystal" : "brazier";
      return "brazier";
    };
    let idx = 0;
    for (let tx = 300; tx < spec.length - 160; tx += spacing) {
      const cands = [];
      for (const off of [0, -60, 60, -120, 120, -180, 180]) cands.push(tx + off);
      let done = false;
      for (const x of cands) {
        if (x < 220 || x > spec.length - 150) continue;
        const g = mergedGround.find((s) => x > s.x + 46 && x < s.x + s.w - 46);
        if (!g) continue;
        if (blocked(x, g.top)) continue;
        torches.push({ x: Math.round(x), y: g.top, kind: kindFor(idx++), surface: "ground" });
        done = true;
        break;
      }
      if (!done) {
        // Try a ledge near this x instead.
        for (const p of platforms) {
          if (p.w < 120) continue;
          const x = p.x + p.w / 2;
          if (Math.abs(x - tx) > 260) continue;
          if (blocked(x, p.top)) continue;
          torches.push({ x: Math.round(x), y: p.top, kind: kindFor(idx++), surface: "ledge" });
          break;
        }
      }
    }
    // Guarantee at least a few per level.
    if (torches.length < 3) {
      for (const g of mergedGround) {
        if (torches.length >= 3) break;
        const x = g.x + g.w / 2;
        if (g.w < 140 || blocked(x, g.top)) continue;
        torches.push({ x: Math.round(x), y: g.top, kind: kindFor(idx++), surface: "ground" });
      }
    }
    torches.sort((a, b) => a.x - b.x);
  }

  return {
    ...spec,
    actInfo: ACTS[spec.act],
    torches,
    groundY: GROUND_Y,
    tierTops: TIER_TOP,
    arenaStart: playEnd,
    portalX: spec.length - 140,
    groundSegments: mergedGround,
    platforms,
    movingPlatforms,
    spikes,
    checkpoints,
    pickups,
    weaponAltars,
    enemies,
    rockZones,
    climbs,
  };
}
