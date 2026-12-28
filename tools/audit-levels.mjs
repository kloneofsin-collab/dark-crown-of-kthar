import { buildLevelData, getLevelMeta } from "/workspace/dark-crown-of-kthar/src/levels.js";

const MOVE_H = 24;
const HEAD = 120;
const CLEAR = 8;

function overlaps(a, b) {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}
function staticRect(p) {
  return { l: p.x, r: p.x + p.w, t: p.y - 13, b: p.y + 13 };
}
function sweepRect(mp) {
  const hw = mp.w / 2;
  const hh = MOVE_H / 2;
  return {
    l: mp.x - mp.dx - hw - CLEAR,
    r: mp.x + mp.dx + hw + CLEAR,
    t: mp.y - mp.dy - hh - HEAD,
    b: mp.y + mp.dy + hh + 4,
  };
}

let total = 0;
const rows = [];
for (let id = 1; id <= 25; id++) {
  const d = buildLevelData(id);
  const meta = getLevelMeta(id);
  const gy = d.groundY;
  const issues = [];

  if (d.movingPlatforms.length !== meta.moving) {
    issues.push(`moving count ${d.movingPlatforms.length} != requested ${meta.moving}`);
  }

  d.movingPlatforms.forEach((mp, i) => {
    const sw = sweepRect(mp);
    for (const p of d.platforms) {
      if (overlaps(sw, staticRect(p))) {
        issues.push(`MP#${i} sweep/headroom overlaps static platform at x=${Math.round(p.x)} y=${Math.round(p.y)}`);
      }
    }
    if (sw.b > gy - 4) {
      for (const g of d.groundSegments) {
        if (sw.l < g.x + g.w && sw.r > g.x) {
          issues.push(`MP#${i} sweep dips into ground`);
          break;
        }
      }
    }
    for (const sp of d.spikes) {
      const sr = { l: sp.x - 40, r: sp.x + 40, t: sp.y - 36, b: sp.y };
      if (overlaps(sw, sr)) issues.push(`MP#${i} sweep overlaps spike`);
    }
    d.movingPlatforms.forEach((other, j) => {
      if (j <= i) return;
      if (overlaps(sw, sweepRect(other))) issues.push(`MP#${i} sweep overlaps MP#${j}`);
    });
    for (const rz of d.rockZones) {
      if (rz.x > sw.l && rz.x < sw.r) issues.push(`MP#${i} under falling rock x=${Math.round(rz.x)}`);
    }
    // reachable from ground: lowest top of moving platform
    const lowestTop = mp.y + mp.dy - MOVE_H / 2;
    const rise = gy - lowestTop;
    if (rise > 250) issues.push(`MP#${i} lowest point is ${Math.round(rise)}px above ground`);
  });

  for (let i = 0; i < d.platforms.length; i++) {
    for (let j = i + 1; j < d.platforms.length; j++) {
      if (overlaps(staticRect(d.platforms[i]), staticRect(d.platforms[j]))) {
        issues.push(`static platforms overlap #${i} #${j}`);
      }
    }
    const top = d.platforms[i].y - 13;
    const height = gy - top;
    if (height > 255) issues.push(`platform #${i} top is ${Math.round(height)}px up, beyond comfortable double jump`);
  }

  d.enemies.forEach((e, i) => {
    if (e.key === "creature_2") {
      const box = { l: e.x - 32, r: e.x + 32, t: e.y - 64, b: e.y + 4 };
      if (d.platforms.some((p) => overlaps(box, staticRect(p)))) issues.push(`flyer #${i} embedded in platform`);
      if (d.movingPlatforms.some((mp) => overlaps(box, sweepRect(mp)))) issues.push(`flyer #${i} embedded in moving sweep`);
      return;
    }
    const onGround = d.groundSegments.some((s) => e.x >= s.x + 10 && e.x <= s.x + s.w - 10 && Math.abs(e.y - gy) < 8);
    const onPlat = d.platforms.some((p) => e.x >= p.x + 8 && e.x <= p.x + p.w - 8 && Math.abs(e.y - (p.y - 13)) < 8);
    if (!onGround && !onPlat) issues.push(`enemy #${i} ${e.key} not on solid terrain at ${Math.round(e.x)},${Math.round(e.y)}`);
    if (e.minX > e.maxX - 12) issues.push(`enemy #${i} patrol range too small`);
  });

  d.checkpoints.forEach((cp, i) => {
    const ok = d.groundSegments.some((s) => cp.x >= s.x + 40 && cp.x <= s.x + s.w - 40);
    if (!ok) issues.push(`checkpoint #${i} not on solid ground`);
    if (d.spikes.some((sp) => Math.abs(sp.x - cp.x) < 70)) issues.push(`checkpoint #${i} on spikes`);
  });

  d.pickups.forEach((pk, i) => {
    const box = { l: pk.x - 10, r: pk.x + 10, t: pk.y - 10, b: pk.y + 10 };
    if (d.platforms.some((p) => overlaps(box, staticRect(p)))) issues.push(`pickup #${i} inside platform`);
  });

  for (let i = 0; i < d.groundSegments.length - 1; i++) {
    const gap = d.groundSegments[i + 1].x - (d.groundSegments[i].x + d.groundSegments[i].w);
    if (gap > 260) issues.push(`pit too wide: ${Math.round(gap)}`);
  }

  if (d.boss) {
    const arenaGround = d.groundSegments.some((s) => s.x <= d.arenaStart + 20 && s.x + s.w >= d.length - 20);
    if (!arenaGround) issues.push("boss arena floor is not continuous");
  }

  total += issues.length;
  rows.push({ id, issues, moving: d.movingPlatforms.length });
}

for (const r of rows) {
  console.log(`L${r.id}: moving=${r.moving} issues=${r.issues.length}`);
  for (const iss of r.issues) console.log("   - " + iss);
}
console.log("TOTAL_ISSUES", total);
process.exit(total ? 1 : 0);
