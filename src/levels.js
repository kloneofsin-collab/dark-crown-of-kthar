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

  // 112px tier steps are a clean single jump, so no knee-height stub ledges against cliff faces.
  // Stepping ledges are only added for climbs of 200px or more, spaced away from the wall.
  for (const c of climbs) {
    const rise = TIER_TOP[c.from] - TIER_TOP[c.to];
    if (rise < 200) continue;
    const lowerTop = TIER_TOP[c.from];
    const w = 130;
    const gap = 110;
    const x = c.x - gap - w;
    if (x < 300) continue;
    const top = lowerTop - 105;
    platforms.push({ x, y: top + 13, w, tier: "step", top });
  }

  // Optional floating ledges above plateaus (upper routes / pickups), kept clear of cliff tops.
  for (const s of mergedGround) {
    if (s.x < 500 || s.x > playEnd - 300 || s.w < 300) continue;
    if (rand() < 0.5) {
      const w = Math.floor(150 + rand() * 90);
      const x = s.x + s.w * 0.5 - w * 0.5;
      const top = s.top - (118 + Math.floor(rand() * 18));
      platforms.push({ x, y: top + 13, w, tier: "ledge", top });
    }
  }

  // Remove ledges that overlap each other.
  platforms.sort((a, b) => a.x - b.x);
  for (let i = platforms.length - 1; i > 0; i--) {
    const a = platforms[i - 1];
    const b = platforms[i];
    if (a.x + a.w + 10 > b.x && Math.abs(a.top - b.top) < 40) platforms.splice(i, 1);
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

  // Pickups above ledges and on some plateaus.
  for (const p of platforms) {
    if (rand() < 0.4) pickups.push({ x: p.x + p.w / 2, y: p.top - 34, kind: rand() < 0.45 ? "health" : "energy" });
  }
  for (const s of mergedGround) {
    if (s.tier > 0 && s.x < playEnd - 200 && rand() < 0.45) {
      pickups.push({ x: s.x + s.w * 0.5, y: s.top - 40, kind: rand() < 0.5 ? "health" : "energy" });
    }
  }

  // Moving platforms: hover bridges across chasms first, then extra movers in open air.
  const MOVE_H = 26;
  const HEADROOM = 118;
  const CLEAR = 10;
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
  function platRect(p) {
    return { l: p.x, r: p.x + p.w, t: p.top, b: p.top + 26 };
  }
  function groundRects() {
    return mergedGround.map((g) => ({ l: g.x, r: g.x + g.w, t: g.top, b: 1400 }));
  }
  function sweepBlocked(mp) {
    const sw = sweepRect(mp);
    for (const g of groundRects()) if (overlaps(sw, g)) return true;
    for (const p of platforms) {
      if (overlaps(sw, platRect(p))) return true;
      // Keep hover platforms from stacking just above or below a static ledge.
      const pr = platRect(p);
      const near = {
        l: sw.l,
        r: sw.r,
        t: mp.y - mp.dy - 78,
        b: mp.y + mp.dy + 92,
      };
      if (overlaps(near, pr)) return true;
    }
    for (const sp of spikes) {
      if (overlaps(sw, { l: sp.x - 40, r: sp.x + 40, t: sp.y - 36, b: sp.y + 4 })) return true;
    }
    for (const o of movingPlatforms) if (overlaps(sw, sweepRect(o))) return true;
    if (sw.l < 360 || sw.r > playEnd - 60) return true;
    if (sw.t < 40) return true;
    return false;
  }

  let movingWanted = spec.moving;
  // Bridge each elevated chasm with a horizontal hover platform level with the ridge.
  for (const pit of pitZones) {
    if (movingWanted <= 0) break;
    const top = TIER_TOP[pit.tier];
    const cx = pit.x + pit.w / 2;
    const options = [
      { x: cx, y: top - 46 + MOVE_H / 2, w: Math.max(120, Math.min(156, pit.w + 10)), dx: Math.min(40, pit.w * 0.2), dy: 0 },
      { x: cx, y: top - 30 + MOVE_H / 2, w: 120, dx: 24, dy: 0 },
      { x: cx, y: top - 70 + MOVE_H / 2, w: 120, dx: 0, dy: 30 },
    ];
    for (const o of options) {
      const cand = { ...o, speed: 0.8 + rand() * 0.4, phase: rand() * Math.PI * 2, bridge: true };
      if (!sweepBlocked(cand)) {
        movingPlatforms.push(cand);
        movingWanted--;
        break;
      }
    }
  }

  for (let i = 0; i < movingWanted; i++) {
    let placed = null;
    for (let ax = 900; ax < playEnd - 260 && !placed; ax += 70) {
      const base = groundTopAt(ax);
      if (base == null) continue;
      const tries = [];
      for (const up of [156, 176, 196]) {
        for (const dx of [80, 56, 36]) {
          tries.push({ x: ax, y: base - up + MOVE_H / 2, w: 140, dx, dy: 0, speed: 0.8 + rand() * 0.5, phase: rand() * Math.PI * 2 });
        }
        tries.push({ x: ax, y: base - up - 20 + MOVE_H / 2, w: 130, dx: 0, dy: 40, speed: 0.85 + rand() * 0.4, phase: rand() * Math.PI * 2 });
      }
      for (const cand of tries) {
        if (!sweepBlocked(cand)) { placed = cand; break; }
      }
    }
    if (placed) movingPlatforms.push(placed);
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
    enemies.push({
      key: eKey, x: ex, y: s.top,
      minX: Math.max(s.x + 40, ex - 200), maxX: Math.min(s.x + s.w - 40, ex + 200),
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
    platforms.push({ x: arenaStart + 110, y: LOW - 155 + 13, w: 180, tier: "ledge", top: LOW - 155 });
    platforms.push({ x: arenaStart + arenaWidth - 290, y: LOW - 155 + 13, w: 180, tier: "ledge", top: LOW - 155 });
    pickups.push({ x: arenaStart + 200, y: LOW - 190, kind: "health" });
  }

  return {
    ...spec,
    actInfo: ACTS[spec.act],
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
    enemies,
    rockZones,
    climbs,
  };
}
