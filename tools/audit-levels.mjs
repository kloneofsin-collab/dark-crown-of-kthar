import { buildLevelData, getLevelMeta } from "../src/levels.js";

const SLAB = 42;
const MOVER_HALF = 21;
const SINGLE_JUMP = 148;
const DOUBLE_JUMP = 250;
const UNDER_MIN = 110;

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
  if (rise > DOUBLE_JUMP) return false;
  if (rise > SINGLE_JUMP) return gap <= 160;
  if (rise > 100) return gap <= 170;
  if (rise > 40) return gap <= 200;
  if (rise >= -40) return gap <= 230;
  return gap <= 260; // dropping down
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
for (let id = 1; id <= 25; id++) {
  const d = buildLevelData(id);
  const meta = getLevelMeta(id);
  const issues = [];
  const pits = pitsOf(d);

  const tiers = new Set(d.groundSegments.map((s) => s.tier));
  if (tiers.size < 3) issues.push(`only ${tiers.size} ground tiers`);

  if (d.movingPlatforms.length !== meta.moving) {
    issues.push(`moving count ${d.movingPlatforms.length} != ${meta.moving}`);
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
    if (mp.x < 700 && mp.role !== "lift") issues.push(`MP#${i} parked in starting zone`);
    const sw = sweepRect(mp);
    for (const g of d.groundSegments) {
      const body = { l: sw.l, r: sw.r, t: sw.t, b: moverTop(mp) + mp.dy + 8 };
      if (overlaps(body, groundRect(g)) && mp.role !== "lift") {
        issues.push(`MP#${i} ${mp.role} clips ground tier ${g.tier} at x=${Math.round(g.x)}`);
      }
      if (mp.role === "lift") {
        // Lift may sit beside a cliff, but must not enter the solid cliff body.
        const slab = { l: sw.l, r: sw.r, t: sw.t, b: moverTop(mp) + mp.dy + SLAB };
        if (overlaps({ l: slab.l, r: slab.r, t: slab.t, b: slab.b }, groundRect(g))) {
          issues.push(`lift #${i} clips cliff/ground at x=${Math.round(g.x)}`);
        }
      }
    }
    for (const p of d.platforms) {
      if (overlaps(sw, platRect(p))) issues.push(`MP#${i} overlaps ledge at x=${Math.round(p.x)}`);
      const pr = platRect(p);
      const near = { l: sw.l - 8, r: sw.r + 8, t: sw.t - 70, b: sw.b + 70 };
      if (overlaps(near, pr) && !overlaps(sw, pr)) {
        // vertical stacking
        const horiz = sw.l < pr.r && sw.r > pr.l;
        if (horiz) issues.push(`MP#${i} stacked near ledge x=${Math.round(p.x)}`);
      }
    }
    d.movingPlatforms.forEach((o, j) => {
      if (j > i && overlaps(sw, sweepRect(o))) issues.push(`MP#${i} overlaps MP#${j}`);
    });

    if (mp.role === "bridge") {
      const pit = pits.find((p) => mp.x > p.l && mp.x < p.r);
      if (!pit) issues.push(`bridge MP#${i} is not over a chasm`);
      else {
        const top = moverTop(mp);
        if (Math.abs(top - pit.leftTop) > 3 || Math.abs(top - pit.rightTop) > 3) {
          issues.push(`bridge MP#${i} top ${Math.round(top)} not level with rims ${pit.leftTop}/${pit.rightTop}`);
        }
        const leftExt = mp.x - mp.dx - mp.w / 2;
        const rightExt = mp.x + mp.dx + mp.w / 2;
        if (leftExt < pit.l - 1) issues.push(`bridge MP#${i} clips left rim`);
        if (rightExt > pit.r + 1) issues.push(`bridge MP#${i} clips right rim`);
        if (leftExt - pit.l > 70) issues.push(`bridge MP#${i} left endpoint ${Math.round(leftExt - pit.l)}px from rim`);
        if (pit.r - rightExt > 70) issues.push(`bridge MP#${i} right endpoint ${Math.round(pit.r - rightExt)}px from rim`);
      }
    } else if (mp.role === "lift") {
      const g = d.groundSegments.find((s) => mp.x >= s.x && mp.x <= s.x + s.w);
      if (!g) issues.push(`lift MP#${i} is not beside solid ground`);
      else {
        const lowTop = moverTop(mp) + mp.dy;
        const highTop = moverTop(mp) - mp.dy;
        const board = g.top - lowTop;
        if (board < 34 || board > 50) issues.push(`lift MP#${i} boarding height ${Math.round(board)} is not the lower-floor step-on (slab resting on the floor)`);
        const rise = g.top - highTop;
        if (rise < 200) issues.push(`lift MP#${i} serves a ${Math.round(rise)}px step, not a sheer ~224px cliff`);
        const upper = d.groundSegments.find((s) => Math.abs(s.top - highTop) <= 4 && (Math.abs(s.x - (mp.x + mp.w / 2)) < 220 || Math.abs(s.x + s.w - (mp.x - mp.w / 2)) < 220));
        if (!upper) issues.push(`lift MP#${i} high point ${Math.round(highTop)} is not level with a nearby plateau`);
      }
      for (const e of d.enemies) {
        if (e.surface === "ground" && e.maxX > sw.l - 8 && e.minX < sw.r + 8 && g && Math.abs(e.y - g.top) < 6) {
          issues.push(`enemy ${e.key} patrols under lift MP#${i}`);
        }
      }
    } else if (mp.role === "highroad") {
      const g = d.groundSegments.find((s) => mp.x >= s.x && mp.x <= s.x + s.w);
      if (g) {
        const clear = g.top - (moverTop(mp) + mp.dy + SLAB);
        if (clear < UNDER_MIN) issues.push(`high-road mover MP#${i} underside clearance ${Math.round(clear)}`);
      }
    } else {
      issues.push(`MP#${i} role ${mp.role} is not a bridge, lift, or high road`);
    }
  });

  for (const pit of pits) {
    if (pit.w < 100) continue;
    const bridged = d.movingPlatforms.some((m) => m.role === "bridge" && m.x > pit.l && m.x < pit.r);
    const stepped = d.platforms.some((p) => p.x + p.w > pit.l && p.x < pit.r);
    if (!bridged && !stepped && pit.w > 210) issues.push(`wide chasm ${Math.round(pit.l)}-${Math.round(pit.r)} has no bridge`);
  }

  d.spikes.forEach((sp, i) => {
    const s = d.groundSegments.find((g) => sp.x >= g.x && sp.x <= g.x + g.w && Math.abs(sp.y - g.top) < 2);
    if (!s) issues.push(`spike #${i} not on solid ground`);
    else {
      const edge = Math.min(sp.x - s.x, s.x + s.w - sp.x);
      if (edge < 80) issues.push(`spike #${i} is ${Math.round(edge)}px from a landing edge`);
    }
  });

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

  // High-road pieces must form linked chains of 2-3, never a lone floating bar.
  const hr = [];
  for (const p of d.platforms) if (p.role === "highroad") hr.push({ l: p.x, r: p.x + p.w, top: p.top });
  for (const m of d.movingPlatforms) if (m.role === "highroad") hr.push({ l: m.x - m.w / 2, r: m.x + m.w / 2, top: moverTop(m) });
  hr.sort((a, b) => a.l - b.l);
  const chains = [];
  for (const p of hr) {
    const c = chains[chains.length - 1];
    if (c && p.l - c.r < 230 && Math.abs(p.top - c.top) < 8) { c.n++; c.r = Math.max(c.r, p.r); }
    else chains.push({ n: 1, l: p.l, r: p.r, top: p.top });
  }
  for (const c of chains) {
    if (c.n < 2) issues.push(`lone high-road piece at x=${Math.round(c.l)}`);
  }

  total += issues.length;
  console.log(`L${id}: movers=${d.movingPlatforms.length} ledges=${d.platforms.length} reach=${reach.seen}/${reach.total} issues=${issues.length}`);
  for (const iss of issues) console.log("   - " + iss);
}
console.log("TOTAL_ISSUES", total);
process.exit(total ? 1 : 0);
