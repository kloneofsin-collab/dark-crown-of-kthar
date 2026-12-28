import { buildLevelData, getLevelMeta } from "/workspace/dark-crown-of-kthar/src/levels.js";

const MOVE_H = 26;
const HEAD = 118;
const CLEAR = 6;
const SINGLE_JUMP = 145;
const DOUBLE_JUMP = 250;

function overlaps(a, b) {
  return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
}
function platRect(p) {
  return { l: p.x, r: p.x + p.w, t: p.top, b: p.top + 26 };
}
function sweepRect(mp) {
  const hw = mp.w / 2;
  const hh = MOVE_H / 2;
  return {
    l: mp.x - mp.dx - hw - CLEAR,
    r: mp.x + mp.dx + hw + CLEAR,
    t: mp.y - mp.dy - hh - HEAD,
    b: mp.y + mp.dy + hh + CLEAR,
  };
}
function groundRect(g) {
  return { l: g.x, r: g.x + g.w, t: g.top, b: 1400 };
}

let total = 0;
for (let id = 1; id <= 25; id++) {
  const d = buildLevelData(id);
  const meta = getLevelMeta(id);
  const issues = [];
  const tiers = new Set(d.groundSegments.map((s) => s.tier));

  if (tiers.size < 3) issues.push(`only ${tiers.size} ground tiers; expected low/mid/high`);
  const climbs = d.groundSegments.filter((s, i) => i > 0 && s.tier > d.groundSegments[i - 1].tier).length;
  if (climbs < 2) issues.push(`only ${climbs} climb transitions`);

  // Tier transitions reachable
  for (let i = 0; i < d.groundSegments.length - 1; i++) {
    const a = d.groundSegments[i];
    const b = d.groundSegments[i + 1];
    const gap = b.x - (a.x + a.w);
    if (gap > 2) {
      if (gap > 240) issues.push(`gap too wide: ${Math.round(gap)}`);
      const rise = a.top - b.top;
      if (rise > DOUBLE_JUMP) issues.push(`gap climb too high: ${Math.round(rise)}`);
      continue;
    }
    const rise = a.top - b.top; // positive if next is higher
    if (rise > SINGLE_JUMP) {
      // allow if a step ledge sits just before the cliff and is reachable
      const step = d.platforms.find((p) => p.tier === "step" && p.x + p.w >= b.x - 20 && p.x < b.x && a.top - p.top <= SINGLE_JUMP && p.top - b.top <= SINGLE_JUMP);
      if (!step) issues.push(`tier rise ${Math.round(rise)} at x=${Math.round(b.x)} not reachable`);
    }
  }

  if (d.movingPlatforms.length !== meta.moving) issues.push(`moving count ${d.movingPlatforms.length} != ${meta.moving}`);

  d.movingPlatforms.forEach((mp, i) => {
    const sw = sweepRect(mp);
    for (const g of d.groundSegments) {
      if (overlaps(sw, groundRect(g))) issues.push(`MP#${i} sweep/headroom hits ground tier ${g.tier} at x=${Math.round(g.x)}`);
    }
    for (const p of d.platforms) {
      if (overlaps(sw, platRect(p))) issues.push(`MP#${i} sweep/headroom hits ledge at x=${Math.round(p.x)}`);
    }
    for (const sp of d.spikes) {
      if (overlaps(sw, { l: sp.x - 40, r: sp.x + 40, t: sp.y - 36, b: sp.y })) issues.push(`MP#${i} sweep overlaps spike`);
    }
    d.movingPlatforms.forEach((o, j) => {
      if (j > i && overlaps(sw, sweepRect(o))) issues.push(`MP#${i} sweep overlaps MP#${j}`);
    });
    for (const rz of d.rockZones) {
      if (rz.x > sw.l && rz.x < sw.r) issues.push(`MP#${i} under falling rock`);
    }
    // reachable: lowest mover top within double jump of some ground below/near it
    const lowestTop = mp.y + mp.dy - MOVE_H / 2;
    const near = d.groundSegments.filter((g) => mp.x + mp.w > g.x - 220 && mp.x - mp.w < g.x + g.w + 220);
    const ok = near.some((g) => g.top - lowestTop <= DOUBLE_JUMP + 10);
    if (!ok) issues.push(`MP#${i} not reachable from nearby ground`);
  });

  d.platforms.forEach((p, i) => {
    // ledge reachable from ground beneath or adjacent tier
    const near = d.groundSegments.filter((g) => p.x + p.w > g.x - 40 && p.x < g.x + g.w + 40);
    const ok = near.some((g) => g.top - p.top <= DOUBLE_JUMP && g.top - p.top >= -10);
    if (!ok && p.x < d.arenaStart) issues.push(`ledge #${i} not reachable`);
    for (const g of d.groundSegments) {
      if (overlaps(platRect(p), groundRect(g))) issues.push(`ledge #${i} embedded in ground tier ${g.tier}`);
    }
  });

  d.enemies.forEach((e, i) => {
    if (e.key === "creature_2") {
      const box = { l: e.x - 32, r: e.x + 32, t: e.y - 64, b: e.y + 4 };
      if (d.platforms.some((p) => overlaps(box, platRect(p)))) issues.push(`flyer #${i} in ledge`);
      if (d.groundSegments.some((g) => overlaps(box, groundRect(g)))) issues.push(`flyer #${i} in ground`);
      return;
    }
    const onGround = d.groundSegments.some((s) => e.x >= s.x + 8 && e.x <= s.x + s.w - 8 && Math.abs(e.y - s.top) < 4);
    const onPlat = d.platforms.some((p) => e.x >= p.x + 6 && e.x <= p.x + p.w - 6 && Math.abs(e.y - p.top) < 4);
    if (!onGround && !onPlat) issues.push(`enemy #${i} ${e.key} not on its surface (${Math.round(e.x)},${Math.round(e.y)})`);
    if (onGround) {
      const s = d.groundSegments.find((s) => e.x >= s.x && e.x <= s.x + s.w && Math.abs(e.y - s.top) < 4);
      if (s && (e.minX < s.x - 1 || e.maxX > s.x + s.w + 1)) issues.push(`enemy #${i} patrol leaves its tier`);
    }
    if (e.minX > e.maxX - 12) issues.push(`enemy #${i} patrol too small`);
  });

  d.checkpoints.forEach((cp, i) => {
    const s = d.groundSegments.find((s) => cp.x >= s.x + 40 && cp.x <= s.x + s.w - 40 && Math.abs(cp.y - s.top) < 2);
    if (!s) issues.push(`checkpoint #${i} not on solid ground`);
    if (d.spikes.some((sp) => Math.abs(sp.x - cp.x) < 70 && Math.abs(sp.y - cp.y) < 4)) issues.push(`checkpoint #${i} on spikes`);
  });

  d.spikes.forEach((sp, i) => {
    const s = d.groundSegments.find((s) => sp.x >= s.x + 20 && sp.x <= s.x + s.w - 20 && Math.abs(sp.y - s.top) < 2);
    if (!s) issues.push(`spike #${i} not on solid ground`);
  });

  d.pickups.forEach((pk, i) => {
    const box = { l: pk.x - 10, r: pk.x + 10, t: pk.y - 10, b: pk.y + 10 };
    if (d.platforms.some((p) => overlaps(box, platRect(p)))) issues.push(`pickup #${i} inside ledge`);
    if (d.groundSegments.some((g) => overlaps(box, groundRect(g)))) issues.push(`pickup #${i} inside ground`);
  });

  if (d.boss) {
    const arena = d.groundSegments.find((s) => s.x <= d.arenaStart + 20 && s.x + s.w >= d.length - 20);
    if (!arena) issues.push("boss arena floor not continuous");
    else if (arena.tier !== 0) issues.push("boss arena is not flat valley floor");
  }
  const end = d.groundSegments[d.groundSegments.length - 1];
  if (end.tier !== 0) issues.push("end stretch is not valley floor");

  total += issues.length;
  console.log(`L${id}: tiers=${[...tiers].sort().join("")} climbs=${climbs} moving=${d.movingPlatforms.length} issues=${issues.length}`);
  for (const iss of issues) console.log("   - " + iss);
}
console.log("TOTAL_ISSUES", total);
process.exit(total ? 1 : 0);
