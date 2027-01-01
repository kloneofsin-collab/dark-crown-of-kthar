import { buildLevelData, getLevelMeta } from "../src/levels.js";

const SLAB = 42;
const MOVER_HALF = 21;
const SINGLE_JUMP_H = 148;
const DOUBLE_JUMP_H = 250;
const UNDER_MIN = 110;

// Measured from GameScene physics: maxRunSpeed=350, vy=-625, gravity=1280, extra fall gravity +620 -> 309px single run-jump
const MAX_RUN_JUMP = 309;
const MAX_HOLE_GAP = Math.floor(MAX_RUN_JUMP * 0.90); // 278px (90% of max single run-jump reach)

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
  return {
    l: mp.x - mp.dx - mp.w / 2,
    r: mp.x + mp.dx + mp.w / 2,
    t: moverTop(mp) - mp.dy,
    b: moverTop(mp) + mp.dy + SLAB,
  };
}
function groundRect(g) {
  return { l: g.x, r: g.x + g.w, t: g.top, b: 1400 };
}
function pitsOf(d) {
  const pits = [];
  const gs = d.groundSegments;
  for (let i = 0; i < gs.length - 1; i++) {
    const gap = gs[i + 1].x - (gs[i].x + gs[i].w);
    if (gap > 8) pits.push({ l: gs[i].x + gs[i].w, r: gs[i + 1].x, w: gap, leftTop: gs[i].top, rightTop: gs[i + 1].top });
  }
  return pits;
}

function surfacesOf(d) {
  const surfaces = [];
  d.groundSegments.forEach((g, i) => {
    surfaces.push({ id: "g" + i, kind: "ground", l: g.x + 6, r: g.x + g.w - 6, top: g.top });
  });
  d.platforms.forEach((p, i) => {
    surfaces.push({ id: "p" + i, kind: "ledge", l: p.x + 4, r: p.x + p.w - 4, top: p.top, role: p.role });
  });
  d.movingPlatforms.forEach((m, i) => {
    const samples = [];
    if (m.dy > 0) {
      samples.push({ top: moverTop(m) + m.dy, l: m.x - m.w / 2, r: m.x + m.w / 2 });
      samples.push({ top: moverTop(m) - m.dy, l: m.x - m.w / 2, r: m.x + m.w / 2 });
    } else {
      samples.push({ top: moverTop(m), l: m.x - m.dx - m.w / 2, r: m.x + m.dx + m.w / 2 });
      samples.push({ top: moverTop(m), l: m.x - m.w / 2, r: m.x + m.w / 2 });
    }
    samples.forEach((s, k) => {
      surfaces.push({ id: "m" + i + "_" + k, kind: "mover", l: s.l + 4, r: s.r - 4, top: s.top, group: "m" + i, role: m.role });
    });
  });
  return surfaces;
}

function horizGap(a, b) {
  if (a.r < b.l) return b.l - a.r;
  if (b.r < a.l) return a.l - b.r;
  return 0;
}

function canReach(a, b) {
  const rise = a.top - b.top; // positive if b is higher
  const gap = horizGap(a, b);
  if (rise > DOUBLE_JUMP_H) return false;
  if (rise > SINGLE_JUMP_H) return gap <= 165;
  if (rise > 100) return gap <= 185;
  if (rise > 40) return gap <= 215;
  if (rise >= -40) return gap <= MAX_HOLE_GAP;
  return gap <= MAX_RUN_JUMP; // dropping down
}

function reachable(d) {
  const surfaces = surfacesOf(d);
  const start = surfaces.find((s) => s.kind === "ground" && s.l <= 120 && s.r >= 120);
  if (!start) return { ok: false, reason: "no spawn surface" };
  const seen = new Set([start.id]);
  const q = [start];
  while (q.length) {
    const cur = q.shift();
    for (const nxt of surfaces) {
      if (seen.has(nxt.id)) continue;
      const sameMover = cur.group && cur.group === nxt.group;
      if (sameMover || canReach(cur, nxt)) {
        seen.add(nxt.id);
        q.push(nxt);
      }
    }
  }
  const goalX = d.boss ? d.arenaStart + 80 : d.portalX;
  const goal = surfaces.find((s) => seen.has(s.id) && s.kind === "ground" && goalX >= s.l && goalX <= s.r);
  const missed = surfaces.filter((s) => !seen.has(s.id));
  return { ok: !!goal, missed, seen: seen.size, total: surfaces.length, goalX };
}

let total = 0;
let totalLedges = 0;
let totalMovers = 0;
let totalPits = 0;
let minPitW = Infinity;
let maxPitW = 0;

for (let id = 1; id <= 25; id++) {
  const d = buildLevelData(id);
  const issues = [];
  const pits = pitsOf(d);

  totalLedges += d.platforms.length;
  totalMovers += d.movingPlatforms.length;
  totalPits += pits.length;

  const tiers = new Set(d.groundSegments.map((s) => s.tier));
  if (tiers.size < 3) issues.push(`only ${tiers.size} ground tiers`);

  // Rule: every hole must be cleared by a run-jump alone, and NO platform may cover/span/sit over any hole.
  for (const pit of pits) {
    if (pit.w < minPitW) minPitW = pit.w;
    if (pit.w > maxPitW) maxPitW = pit.w;
    const rise = pit.leftTop - pit.rightTop;
    const maxAllowed = rise > 10 ? 210 : MAX_HOLE_GAP;
    if (pit.w > maxAllowed) {
      issues.push(`hole at x=${Math.round(pit.l)} width ${Math.round(pit.w)}px exceeds run-jump limit ${maxAllowed}px`);
    }
    for (const p of d.platforms) {
      if (p.x < pit.r && p.x + p.w > pit.l) {
        issues.push(`static ledge at x=${Math.round(p.x)} covers hole [${Math.round(pit.l)},${Math.round(pit.r)}]`);
      }
    }
    d.movingPlatforms.forEach((mp, mi) => {
      const sw = sweepRect(mp);
      if (sw.l < pit.r && sw.r > pit.l) {
        issues.push(`moving platform #${mi} (${mp.role}) covers hole [${Math.round(pit.l)},${Math.round(pit.r)}]`);
      }
    });
  }

  for (const p of d.platforms) {
    if (!p.role) issues.push(`ledge at x=${Math.round(p.x)} has no set-piece role`);
    if (p.x < 700 && p.role !== "boss") issues.push(`ledge at x=${Math.round(p.x)} sits in the starting spawn zone`);
    if (!d.boss && p.x >= d.arenaStart - 20) issues.push(`stray ledge in end stretch at x=${Math.round(p.x)}`);
    for (const g of d.groundSegments) {
      if (overlaps(platRect(p), groundRect(g))) issues.push(`ledge x=${Math.round(p.x)} embedded in ground`);
      const cx = p.x + p.w / 2;
      if (cx >= g.x && cx <= g.x + g.w) {
        const clear = g.top - (p.top + SLAB);
        if (p.top < g.top && clear < UNDER_MIN) {
          issues.push(`ledge x=${Math.round(p.x)} underside clearance ${Math.round(clear)} < ${UNDER_MIN}`);
        }
      }
    }
  }

  d.movingPlatforms.forEach((mp, i) => {
    if (!mp.role) issues.push(`MP#${i} has no set-piece role`);
    if (mp.role === "bridge") issues.push(`MP#${i} is a disallowed chasm bridge`);
    if (mp.x < 700 && mp.role !== "lift") issues.push(`MP#${i} parked in starting zone`);
    const sw = sweepRect(mp);
    for (const g of d.groundSegments) {
      const slab = { l: sw.l, r: sw.r, t: sw.t, b: moverTop(mp) + mp.dy + SLAB };
      if (overlaps(slab, groundRect(g))) {
        issues.push(`MP#${i} (${mp.role}) clips cliff/ground at x=${Math.round(g.x)}`);
      }
    }
    for (const p of d.platforms) {
      if (overlaps(sw, platRect(p))) {
        issues.push(`MP#${i} (${mp.role}) sweeps through ledge at x=${Math.round(p.x)}`);
      }
    }
  });

  // Spikes: must be >= 80px from any segment edge AND >= 190px from any hole lip
  d.spikes.forEach((sp, i) => {
    const s = d.groundSegments.find((g) => sp.x >= g.x && sp.x <= g.x + g.w);
    if (!s) {
      issues.push(`spike #${i} at x=${sp.x} has no ground under it`);
    } else {
      const edge = Math.min(sp.x - s.x, s.x + s.w - sp.x);
      if (edge < 80) issues.push(`spike #${i} is ${Math.round(edge)}px from a landing edge`);
    }
    for (const pit of pits) {
      const dLip = Math.min(Math.abs(sp.x - pit.l), Math.abs(sp.x - pit.r));
      if (dLip < 190) {
        issues.push(`spike #${i} at x=${sp.x} is ${Math.round(dLip)}px from hole lip (< 190px)`);
      }
    }
  });

  // Checkpoints, the initial spawn and boss-arena respawns must stand on solid ground,
  // with the player's full width clear of holes, cliff edges and spikes.
  if (!d.checkpoints.length) issues.push("level has no checkpoints");
  const respawns = [
    { name: "initial spawn", x: 160, y: d.groundY },
    ...d.checkpoints.map((cp, i) => ({ name: "checkpoint #" + (i + 1), x: cp.x, y: cp.y })),
  ];
  if (d.boss) respawns.push({ name: "boss respawn", x: d.arenaStart + 80, y: null });
  for (const cp of respawns) {
    if (!Number.isFinite(cp.x) || (cp.y !== null && !Number.isFinite(cp.y))) {
      issues.push(cp.name + " has invalid coordinates");
      continue;
    }
    const seg = d.groundSegments.find((g) => cp.x - 36 >= g.x && cp.x + 36 <= g.x + g.w);
    if (!seg) {
      issues.push(cp.name + " at x=" + cp.x + " is not on solid ground clear of holes and edges");
      continue;
    }
    const top = seg.top ?? d.groundY;
    if (cp.y !== null && Math.abs(cp.y - top) > 0.5) {
      issues.push(cp.name + " at x=" + cp.x + " y=" + cp.y + " does not match ground top " + top);
    }
    for (const pit of pits) {
      if (cp.x + 36 > pit.l && cp.x - 36 < pit.r) {
        issues.push(cp.name + " at x=" + cp.x + " overlaps or is too close to hole [" + pit.l + "," + pit.r + "]");
      }
    }
    for (const sp of d.spikes) {
      if (Math.abs(sp.y - top) < 150 && Math.abs(sp.x - cp.x) < (sp.w || 72) / 2 + 56) {
        issues.push(cp.name + " at x=" + cp.x + " is too close to spikes at x=" + sp.x);
      }
    }
  }

  const reach = reachable(d);
  if (!reach.ok) issues.push(`start-to-finish reachability failed toward x=${Math.round(reach.goalX || 0)}`);
  const missedPlatforms = (reach.missed || []).filter((s) => s.kind !== "ground");
  if (missedPlatforms.length) {
    issues.push(`unreachable platforms: ${missedPlatforms.map((s) => s.id + "@" + Math.round(s.l)).join(", ")}`);
  }

  if (d.boss) {
    const arena = d.groundSegments.find((s) => s.x <= d.arenaStart + 20 && s.x + s.w >= d.length - 20);
    if (!arena) issues.push("boss arena floor not continuous");
    const bossX = d.length - 230;
    for (const p of d.platforms) {
      if (p.x < bossX + 80 && p.x + p.w > bossX - 80 && p.x >= d.arenaStart) {
        issues.push(`boss arena ledge overlaps boss spawn at x=${Math.round(p.x)}`);
      }
    }
  }

  total += issues.length;
  console.log(`L${id}: movers=${d.movingPlatforms.length} ledges=${d.platforms.length} holes=${pits.length} plants=${(d.plants || []).length} reach=${reach.seen}/${reach.total} issues=${issues.length}`);
  for (const iss of issues) console.log("   - " + iss);
}
console.log(`TOTALS: ledges=${totalLedges} movers=${totalMovers} holes=${totalPits} holeWidths=${minPitW === Infinity ? 0 : minPitW}..${maxPitW}px (maxRunJump=${MAX_RUN_JUMP}px, limit=${MAX_HOLE_GAP}px)`);
console.log("TOTAL_ISSUES", total);
process.exit(total ? 1 : 0);
