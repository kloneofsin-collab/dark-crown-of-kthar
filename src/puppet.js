// Procedural limb puppets. The hidden physics sprite remains the gameplay object.
// A positive local angle swings a downward-pointing limb toward +x.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const frac = (v) => ((v % 1) + 1) % 1;
const vecAngle = (a, b) => Math.atan2(b[0] - a[0], b[1] - a[1]);
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
function rotate(x, y, a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [x * c + y * s, -x * s + y * c];
}
function rotateAround(pt, pivot, a) {
  const r = rotate(pt[0] - pivot[0], pt[1] - pivot[1], a);
  return [pivot[0] + r[0], pivot[1] + r[1]];
}

const GRUNT_RIGS = {
  grunt_1: {
    splitX: 74,
    backArm: [[45, 68], [59, 66], [60, 84], [58, 104], [59, 122], [54, 128], [49, 124], [49, 101], [46, 84]],
    frontArm: [[89, 76], [95, 83], [101, 104], [108, 113], [105, 127], [95, 126], [92, 105], [87, 88]],
    shoulderB: [57, 69], shoulderF: [89, 79],
    back: { hip: [65, 104], knee: [63, 136], ankle: [59, 180] },
    front: { hip: [81, 104], knee: [80, 132], ankle: [78, 176] },
  },
  grunt_2: {
    splitX: 75,
    backArm: [[51, 67], [64, 66], [64, 85], [62, 105], [65, 123], [58, 130], [54, 124], [54, 103]],
    frontArm: [[91, 76], [97, 82], [102, 103], [108, 113], [107, 128], [96, 128], [94, 106], [90, 89]],
    shoulderB: [60, 69], shoulderF: [92, 79],
    back: { hip: [68, 104], knee: [68, 136], ankle: [63, 179] },
    front: { hip: [83, 104], knee: [84, 132], ankle: [80, 174] },
  },
  grunt_3: {
    splitX: 82,
    backArm: [[60, 67], [71, 66], [72, 84], [70, 103], [73, 123], [65, 132], [62, 124], [63, 103]],
    frontArm: [[99, 76], [104, 85], [109, 105], [116, 113], [115, 127], [104, 128], [102, 106], [97, 89]],
    shoulderB: [67, 69], shoulderF: [100, 79],
    back: { hip: [75, 104], knee: [72, 136], ankle: [66, 179] },
    front: { hip: [91, 104], knee: [90, 132], ankle: [87, 175] },
  },
  grunt_4: {
    splitX: 78,
    backArm: [[49, 67], [63, 66], [64, 84], [62, 104], [64, 123], [56, 130], [52, 124], [52, 103]],
    frontArm: [[94, 76], [99, 84], [104, 104], [110, 112], [109, 127], [99, 128], [97, 105], [92, 88]],
    shoulderB: [60, 69], shoulderF: [95, 79],
    back: { hip: [72, 104], knee: [68, 136], ankle: [64, 179] },
    front: { hip: [86, 104], knee: [86, 132], ankle: [82, 174] },
  },
};

function canvasOf(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, w);
  c.height = Math.max(1, h);
  return c;
}
function readSource(scene, key, w, h) {
  const img = scene.textures.get(key).getSourceImage();
  const ctx = canvasOf(w, h).getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}
function polyMask(w, h, poly) {
  const ctx = canvasOf(w, h).getContext("2d", { willReadFrequently: true });
  ctx.beginPath();
  poly.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
  const d = ctx.getImageData(0, 0, w, h).data;
  const m = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) m[i] = d[i * 4 + 3] > 40 ? 1 : 0;
  return m;
}

// Trim transparent margins to reduce mobile GPU overdraw.
function makePart(scene, rig, name, src, test) {
  const { w, h } = rig;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (src.data[i * 4 + 3] > 8 && test(x, y, i)) {
      mask[i] = 1;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) x0 = y0 = x1 = y1 = 0;
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const c = canvasOf(cw, ch), ctx = c.getContext("2d");
  const out = ctx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const si = (y + y0) * w + x + x0, di = (y * cw + x) * 4;
    if (!mask[si]) continue;
    out.data[di] = src.data[si * 4];
    out.data[di + 1] = src.data[si * 4 + 1];
    out.data[di + 2] = src.data[si * 4 + 2];
    out.data[di + 3] = src.data[si * 4 + 3];
  }
  ctx.putImageData(out, 0, 0);
  const key = "pup_" + rig.key + "_" + name;
  scene.textures.addCanvas(key, c);
  rig.parts[name] = { key, x0, y0, w: cw, h: ch };
}
function newRig(key, kind, w, h, extra = {}) {
  return { key, kind, w, h, ...extra, parts: {} };
}
function copyImage(scene, src, w, h) {
  const ctx = canvasOf(w, h).getContext("2d");
  const out = ctx.createImageData(w, h);
  out.data.set(src.data);
  return out;
}

function buildGruntRig(scene, key) {
  const R = GRUNT_RIGS[key], w = 144, h = 200;
  const rig = newRig(key, "humanoid", w, h, { ...R, cycle: 76 });
  const src = readSource(scene, key + "_sheet", w, h);
  // Detached pixels below this foot would otherwise be mistaken for its sole.
  if (key === "grunt_4") {
    for (let y = 189; y < h; y++) for (let x = R.splitX; x < w; x++) src.data[(y * w + x) * 4 + 3] = 0;
  }
  const taken = new Uint8Array(w * h);
  for (const name of ["backArm", "frontArm"]) {
    const pm = polyMask(w, h, R[name]);
    makePart(scene, rig, name, src, (x, y, i) => pm[i]);
    for (let i = 0; i < w * h; i++) if (pm[i]) taken[i] = 1;
  }
  rig.legs = {};
  for (const side of ["back", "front"]) {
    const L = R[side];
    const belongs = (x, y) => {
      if (y < 102 || (side === "back" ? x >= R.splitX : x < R.splitX) || taken[y * w + x]) return false;
      // Keep trailing hair and tendrils with the upper body instead of attaching them to a leg.
      if (y >= 110 && y < 145) {
        const upper = segmentDistance(x, y, L.hip, L.knee);
        const lower = segmentDistance(x, y, L.knee, L.ankle);
        const centerDistance = Math.min(upper, lower);
        if (centerDistance > (y < 120 ? 11 : 8)) return false;
      }
      return true;
    };
    let sole = L.ankle[1] + 1;
    for (let y = 174; y < h; y++) for (let x = 0; x < w; x++) {
      if (belongs(x, y) && src.data[(y * w + x) * 4 + 3] > 100) sole = Math.max(sole, y + 1);
    }
    // The painted front foot sits slightly higher. Bring both soles to the same ground line.
    const factor = (h - L.hip[1]) / (sole - L.hip[1]);
    const mapY = (y) => L.hip[1] + (y - L.hip[1]) * factor;
    const legSrc = copyImage(scene, src, w, h);
    legSrc.data.fill(0);
    for (let y = 102; y < h; y++) {
      const sy = y < L.hip[1] ? y : Math.round(L.hip[1] + (y - L.hip[1]) / factor);
      if (sy < 0 || sy >= h) continue;
      for (let x = 0; x < w; x++) {
        if (!belongs(x, sy)) continue;
        const si = (sy * w + x) * 4, di = (y * w + x) * 4;
        for (let k = 0; k < 4; k++) legSrc.data[di + k] = src.data[si + k];
      }
    }
    for (let y = 104; y < h; y++) for (let x = 0; x < w; x++) {
      if (belongs(x, y) && y >= 110) taken[y * w + x] = 1;
    }
    const hip = [...L.hip];
    const knee = [L.knee[0], mapY(L.knee[1])];
    const ankle = [L.ankle[0], mapY(L.ankle[1])];
    rig.legs[side] = { hip, knee, ankle, l1: length(hip, knee), l2: length(knee, ankle) };
    makePart(scene, rig, side + "Leg", legSrc, (x, y) => y <= knee[1] + 3);
    makePart(scene, rig, side + "Shin", legSrc, (x, y) => y >= knee[1] - 3 && y <= ankle[1] + 2);
    makePart(scene, rig, side + "Foot", legSrc, (x, y) => y >= ankle[1] - 2);
  }
  makePart(scene, rig, "body", src, (x, y, i) => !taken[i]);
  // Preserve any lower hair/tentacles that hang behind the legs.
  return rig;
}

// Spider-like crawler: each curved leg is traced individually from hip to foot.
const CREATURE_RIGS = {
  creature_1: {
    kind: "crawler", w: 128, h: 128, cycle: 44,
    legs: [
      { hip: [39, 76], knee: [23, 91], foot: [7, 116], poly: [[39,74],[43,77],[31,88],[21,99],[15,111],[14,117],[0,118],[0,114],[9,106],[15,94],[27,82]] },
      { hip: [45, 80], knee: [31, 97], foot: [22, 120], poly: [[44,78],[50,80],[44,93],[33,103],[29,116],[30,121],[15,121],[20,116],[22,105],[29,93],[38,84]] },
      { hip: [49, 86], knee: [41, 101], foot: [35, 114], poly: [[48,84],[53,87],[45,99],[38,109],[40,114],[29,115],[31,109],[35,99]] },
      { hip: [57, 77], knee: [46, 102], foot: [43, 126], poly: [[55,74],[62,76],[57,90],[50,102],[48,119],[50,126],[33,127],[34,124],[39,121],[39,106],[45,93],[50,82]] },
      { hip: [64, 86], knee: [55, 103], foot: [53, 114], poly: [[63,84],[67,86],[61,100],[56,109],[60,114],[48,115],[47,109],[53,98]] },
      { hip: [72, 77], knee: [64, 101], foot: [73, 127], poly: [[69,74],[78,76],[74,91],[68,101],[76,116],[83,125],[82,128],[64,128],[65,122],[66,118],[59,105],[59,97],[64,85]] },
      { hip: [84, 96], knee: [85, 108], foot: [90, 116], poly: [[80,95],[88,96],[88,105],[91,111],[97,113],[97,117],[82,117],[81,108]] },
      { hip: [108, 99], knee: [115, 110], foot: [120, 119], poly: [[104,98],[111,98],[117,108],[121,115],[128,115],[128,121],[115,121],[111,113]] },
    ],
  },
  creature_3: {
    kind: "crawler", w: 128, h: 128, cycle: 38,
    legs: [
      { hip: [23, 85], knee: [10, 94], foot: [1, 112], poly: [[22,82],[27,88],[13,101],[4,114],[0,114],[0,101],[11,88]] },
      { hip: [29, 88], knee: [18, 99], foot: [12, 118], poly: [[28,86],[32,91],[21,103],[14,119],[11,118],[13,104],[20,92]] },
      { hip: [37, 91], knee: [27, 103], foot: [20, 120], poly: [[35,89],[40,94],[29,106],[21,121],[19,120],[22,104],[29,94]] },
      { hip: [44, 93], knee: [38, 108], foot: [37, 123], poly: [[43,90],[47,95],[40,110],[39,125],[35,122],[34,104]] },
      { hip: [48, 97], knee: [51, 112], foot: [68, 127], poly: [[43,95],[50,95],[56,111],[70,127],[62,127],[49,119],[44,107]] },
      { hip: [59, 99], knee: [64, 111], foot: [77, 127], poly: [[55,97],[63,97],[69,111],[79,122],[78,128],[69,118],[60,113],[56,105]] },
    ],
    tail: { poly: [[0,0],[54,0],[54,66],[44,75],[31,68],[29,76],[22,80],[12,78],[5,70],[0,60]], pivot: [24, 77] },
    claw: { poly: [[99,80],[128,80],[128,128],[112,128],[101,105],[97,91]], pivot: [102, 89] },
  },
  creature_2: { kind: "jelly", w: 128, h: 128 },
};

const BOSS_RIGS = {
  general: {
    w: 160, h: 240, waist: 137, stride: 24, lift: 13, bob: 3.6, knee: 160, hem: 214, split: 100, soft: 9, sway: 5.0,
    limbs: [
      { name: "armR", poly: [[116,99],[133,99],[137,124],[141,139],[130,145],[123,130],[116,113]], pivot: [120,102], side: 1 },
      { name: "armL", poly: [[49,79],[64,79],[62,106],[59,127],[53,139],[44,135],[46,113]], pivot: [58,82], side: -1 },
    ],
  },
  princess: {
    w: 176, h: 264, waist: 150, stride: 24, lift: 13, bob: 3.4, knee: 184, hem: 238, split: 108, soft: 9, sway: 5.4,
    limbs: [
      { name: "armL", poly: [[53,82],[68,82],[69,108],[65,132],[59,147],[49,145],[51,119]], pivot: [63,85], side: -1 },
      { name: "armR", poly: [[119,96],[130,96],[139,124],[144,143],[133,151],[128,132],[120,115]], pivot: [122,99], side: 1 },
    ],
  },
  queen: {
    w: 192, h: 288, waist: 161, stride: 13, lift: 5, bob: 1.8, knee: 214, hem: 262, split: 118, soft: 12, sway: 9.0, glide: true,
    limbs: [
      { name: "armL", poly: [[57,91],[74,90],[72,125],[72,153],[65,174],[54,170],[54,137]], pivot: [68,93], side: -1 },
      { name: "armR", poly: [[133,103],[143,103],[153,137],[156,158],[145,164],[139,143],[132,122]], pivot: [136,106], side: 1 },
    ],
  },
  king: {
    w: 192, h: 288, waist: 164, stride: 27, lift: 14, bob: 4.0, knee: 200, hem: 260, split: 118, soft: 10, sway: 5.2,
    limbs: [
      { name: "armR", poly: [[137,108],[148,108],[158,137],[160,157],[148,163],[143,143],[136,124]], pivot: [140,111], side: 1 },
      { name: "armL", poly: [[55,91],[72,91],[73,125],[77,148],[68,161],[58,151],[54,124]], pivot: [66,94], side: -1 },
    ],
  },
};

function segmentDistance(x, y, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / Math.max(0.001, dx * dx + dy * dy), 0, 1);
  return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t);
}

function buildCreatureRig(scene, key) {
  const R = CREATURE_RIGS[key];
  const rig = newRig(key, R.kind, R.w, R.h, { ...JSON.parse(JSON.stringify(R)), loops: {} });
  const { w, h } = rig;
  const src = readSource(scene, key, w, h);
  if (R.kind === "jelly") {
    // Pre-render a seamless deformation loop; one image per flyer keeps rendering cheap.
    buildDeformedLoop(scene, rig, src, "wave", 24, (y, t) => {
      const pulse = Math.sin(t * Math.PI * 2);
      if (y < 47) {
        const weight = smooth(clamp((47 - y) / 15, 0, 1));
        return { dx: 0, dy: (47 - y) * pulse * 0.06 * weight, center: 64, scale: 1 - pulse * 0.085 * weight };
      }
      return { dx: 0, dy: -pulse * 2 * (y - 47) / 81, center: 64, scale: 1 };
    });
    return rig;
  }

  const owner = new Int8Array(w * h).fill(-1);
  const masks = R.legs.map((l) => polyMask(w, h, l.poly));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    let best = Infinity;
    R.legs.forEach((l, idx) => {
      if (!masks[idx][i]) return;
      const d = Math.min(segmentDistance(x, y, l.hip, l.knee), segmentDistance(x, y, l.knee, l.foot));
      if (d < best) { best = d; owner[i] = idx; }
    });
  }
  // Grow each leg into connected edge and foot pixels missed by its outline.
  {
    const queue = [];
    const reach = (x, y, idx) => {
      const l = R.legs[idx];
      return Math.min(segmentDistance(x, y, l.hip, l.knee), segmentDistance(x, y, l.knee, l.foot));
    };
    for (let i = 0; i < w * h; i++) if (owner[i] >= 0 && Math.floor(i / w) >= 96) queue.push(i);
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q], x = i % w, y = Math.floor(i / w), idx = owner[i];
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 100 || nx >= w || ny >= h) continue;
        if (key === "creature_3" && nx >= 99) continue;
        const j = ny * w + nx;
        if (owner[j] >= 0 || src.data[j * 4 + 3] <= 8) continue;
        if (reach(nx, ny, idx) > 14) continue;
        owner[j] = idx;
        queue.push(j);
      }
    }
    for (let y = 103; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (owner[i] >= 0 || src.data[i * 4 + 3] <= 8) continue;
      if (key === "creature_3" && x >= 99) continue;
      let best = 5, nearest = -1;
      R.legs.forEach((l, idx) => {
        const d = reach(x, y, idx);
        if (d < best) { best = d; nearest = idx; }
      });
      if (nearest >= 0) owner[i] = nearest;
    }
  }
  R.legs.forEach((leg, idx) => {
    const L = rig.legs[idx];
    L.l1 = length(leg.hip, leg.knee);
    L.l2 = length(leg.knee, leg.foot);
    const base = vecAngle(leg.hip, leg.foot);
    let delta = vecAngle(leg.hip, leg.knee) - base;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    L.bend = Math.abs(delta) > 0.03 ? Math.sign(delta) : (idx < 4 ? 1 : -1);
    makePart(scene, rig, "leg" + idx, src, (x, y, i) =>
      owner[i] === idx && (segmentDistance(x, y, leg.hip, leg.knee) <= segmentDistance(x, y, leg.knee, leg.foot) || length([x,y], leg.knee) < 4));
    makePart(scene, rig, "shin" + idx, src, (x, y, i) =>
      owner[i] === idx && (segmentDistance(x, y, leg.knee, leg.foot) < segmentDistance(x, y, leg.hip, leg.knee) || length([x,y], leg.knee) < 4));
  });
  const extras = new Uint8Array(w * h);
  for (const name of ["tail", "claw"]) {
    if (!R[name]) continue;
    const pm = polyMask(w, h, R[name].poly);
    makePart(scene, rig, name, src, (x, y, i) => pm[i] && owner[i] < 0);
    for (let i = 0; i < w * h; i++) if (pm[i] && owner[i] < 0) extras[i] = 1;
  }
  makePart(scene, rig, "body", src, (x, y, i) => {
    if (extras[i]) {
      const piv = R.tail && y < 85 && x < 50 ? R.tail.pivot : (R.claw ? R.claw.pivot : [0,0]);
      return length([x,y], piv) < 7;
    }
    if (owner[i] < 0) return true;
    return length([x,y], R.legs[owner[i]].hip) < 8;
  });
  return rig;
}

// Build animation loops by drawing transformed rows. Native canvas drawing avoids
// expensive per-pixel work on phones, and each animated character then renders once.
function buildDeformedLoop(scene, rig, src, name, count, rowTransform) {
  const { w, h } = rig;
  const pad = 12;
  const fw = w + pad * 2, fh = h + pad;
  const cols = 6, rows = Math.ceil(count / cols);
  const source = canvasOf(w, h);
  source.getContext("2d").putImageData(src, 0, 0);
  const c = canvasOf(fw * cols, fh * rows);
  const ctx = c.getContext("2d");
  for (let f = 0; f < count; f++) {
    const ox = (f % cols) * fw, oy = Math.floor(f / cols) * fh;
    const t = f / count;
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, oy, fw, fh);
    ctx.clip();
    const map = (y) => y + rowTransform(y, t).dy;
    let y0 = 0;
    for (let y = 0; y < h; y += 2) {
      const end = Math.min(h, y + 2);
      const r0 = rowTransform(y, t);
      y0 = map(y);
      const y1 = map(end);
      if (rig.kind === "jelly" && y >= 47) {
        // Two continuous sections let the outer tentacles drift in different phases.
        for (const [a, b] of [[0, 64], [64, 128]]) {
          const fa = clamp((y - 47) / 81, 0, 1);
          const shift = (x) => Math.sin(t * Math.PI * 2 - fa * 4.8 + (x - 64) * 0.035) * 17 * fa * fa
            + Math.sin(t * Math.PI * 4 + fa * 2.2) * 3 * fa;
          const da = a + shift(a), db = b + shift(b);
          ctx.drawImage(source, a, y, b - a, end - y,
            ox + pad + da, oy + pad + y0, db - da, y1 - y0);
        }
      } else {
        ctx.drawImage(source, 0, y, w, end - y,
          ox + pad + r0.center + (0 - r0.center) * r0.scale + r0.dx,
          oy + pad + y0, w * r0.scale, y1 - y0);
      }
    }
    ctx.restore();
  }
  const key = "pup_" + rig.key + "_" + name;
  const tex = scene.textures.addCanvas(key, c);
  for (let f = 0; f < count; f++) tex.add(f, 0, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh);
  rig.loops[name] = { key, count, pad, fw, fh };
}

// Per-pixel inverse warp for the robed royal bosses. Row slicing cannot move the
// two feet independently, so each frame is resampled with a smooth displacement field.
function royalGait(p, stance = 0.6) {
  p = frac(p);
  if (p < stance) return { x: 1 - 2 * (p / stance), y: 0 };
  const t = (p - stance) / (1 - stance);
  return { x: -1 + 2 * smooth(t), y: -Math.sin(Math.PI * t) };
}

function buildRoyalLoop(scene, rig, body, name, count, walking) {
  const { w, h } = rig;
  const pad = 12;
  const fw = w + pad * 2, fh = h + pad;
  const cols = 6, rows = Math.ceil(count / cols);
  const c = canvasOf(fw * cols, fh * rows);
  const ctx = c.getContext("2d");
  const src = body.data;
  const pm = new Float32Array(src.length);
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3] / 255;
    pm[i] = src[i] * a; pm[i + 1] = src[i + 1] * a; pm[i + 2] = src[i + 2] * a; pm[i + 3] = src[i + 3];
  }
  const img = ctx.createImageData(fw, fh);
  for (let f = 0; f < count; f++) {
    const t = f / count, ph = t * Math.PI * 2;
    const gl = royalGait(t), gr = royalGait(t + 0.5);
    const bob = walking ? (1 - Math.cos(ph * 2)) * 0.5 * rig.bob : 0;
    const out = img.data;
    out.fill(0);
    for (let fy = 0; fy < fh; fy++) {
      const y = fy - pad;
      const yc = clamp(y, 0, h - 1);
      const low = smooth(clamp((yc - rig.knee) / (rig.hem - rig.knee), 0, 1));
      const upper = 1 - smooth(clamp((yc - rig.waist * 0.55) / (rig.hem - rig.waist * 0.55), 0, 1));
      const robe = clamp((yc - rig.waist) / (h - rig.waist), 0, 1);
      const swayMask = Math.sin(Math.PI * robe);
      for (let fx = 0; fx < fw; fx++) {
        const x = fx - pad;
        let dx = 0, dy = 0;
        if (walking) {
          const wl = 1 - smooth(clamp((x - (rig.split - rig.soft)) / (2 * rig.soft), 0, 1));
          dx = low * (wl * gl.x + (1 - wl) * gr.x) * rig.stride;
          dy = low * (wl * gl.y + (1 - wl) * gr.y) * rig.lift;
          dy -= bob * upper;
          dx += swayMask * Math.sin(ph * 2 - robe * 2.5) * rig.sway * 0.6;
          dx += upper * 1.2;
        } else {
          dy -= Math.sin(ph) * 1.7 * upper * (yc < rig.waist ? 1 : 0.35);
          dx += Math.sin(ph) * 1.3 * upper;
          dx += swayMask * Math.sin(ph - robe * 2.0) * rig.sway * 0.55;
        }
        const sx = x - dx, sy = y - dy;
        if (sx < 0 || sy < 0 || sx > w - 1 || sy > h - 1) continue;
        const x0 = Math.floor(sx), y0 = Math.floor(sy);
        const x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1);
        const ax = sx - x0, ay = sy - y0;
        const i00 = (y0 * w + x0) * 4, i10 = (y0 * w + x1) * 4, i01 = (y1 * w + x0) * 4, i11 = (y1 * w + x1) * 4;
        const di = (fy * fw + fx) * 4;
        for (let k = 0; k < 4; k++) {
          const top = pm[i00 + k] * (1 - ax) + pm[i10 + k] * ax;
          const bot = pm[i01 + k] * (1 - ax) + pm[i11 + k] * ax;
          out[di + k] = top * (1 - ay) + bot * ay;
        }
        const a = out[di + 3];
        if (a > 0.5) {
          out[di] = out[di] * 255 / a;
          out[di + 1] = out[di + 1] * 255 / a;
          out[di + 2] = out[di + 2] * 255 / a;
        }
      }
    }
    const ox = (f % cols) * fw, oy = Math.floor(f / cols) * fh;
    ctx.putImageData(img, ox, oy);
  }
  const key = "pup_" + rig.key + "_" + name;
  const tex = scene.textures.addCanvas(key, c);
  for (let f = 0; f < count; f++) tex.add(f, 0, (f % cols) * fw, Math.floor(f / cols) * fh, fw, fh);
  rig.loops[name] = { key, count, pad, fw, fh };
}

function buildBossRig(scene, key) {
  const R = BOSS_RIGS[key], { w, h } = R;
  const rig = newRig(key, "royal", w, h, { ...R, cycle: (2 * R.stride) / 0.6, loops: {} });
  const src = readSource(scene, key, w, h);
  const taken = new Uint8Array(w * h);
  for (const limb of R.limbs) {
    const pm = polyMask(w, h, limb.poly);
    makePart(scene, rig, limb.name, src, (x, y, i) => pm[i] && !taken[i]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (pm[i] && length([x, y], limb.pivot) > 12) taken[i] = 1;
    }
  }
  const body = copyImage(scene, src, w, h);
  for (let i = 0; i < w * h; i++) if (taken[i]) body.data[i * 4 + 3] = 0;

  // Walk: the hidden legs step under the robe. Each foot travels back while planted
  // (matching the ground speed) and swings forward lifted, so the feet never skate.
  buildRoyalLoop(scene, rig, body, "walk", 16, true);
  // Idle: breathing chest, slow weight shift and robe sway, feet planted.
  buildRoyalLoop(scene, rig, body, "idle", 12, false);
  return rig;
}

export function rigForEnemy(scene, key) {
  const cacheKey = "pup_" + key;
  const cached = scene.registry.get(cacheKey);
  if (cached) return cached;
  let rig = null;
  if (GRUNT_RIGS[key]) rig = buildGruntRig(scene, key);
  else if (BOSS_RIGS[key]) rig = buildBossRig(scene, key);
  else if (CREATURE_RIGS[key]) {
    rig = buildCreatureRig(scene, key);
  }
  if (rig) scene.registry.set(cacheKey, rig);
  return rig;
}

export function attachPuppet(scene, sprite, rig, opts = {}) {
  if (!rig) return null;
  const p = {
    rig, sprite, phase: Math.random(), lastX: sprite.x,
    time: Math.random() * 5, blend: 0, parts: {}, boss: !!opts.boss,
    culled: false, lean: 0, contacts: {},
  };
  const depth = sprite.depth;
  sprite.puppet = p;
  const mk = (name, pivot, d) => {
    const part = rig.parts[name];
    if (!part) return;
    const img = scene.add.image(0, 0, part.key);
    img.setOrigin((pivot[0] - part.x0) / part.w, (pivot[1] - part.y0) / part.h);
    img.setDepth(d);
    img.puppetPart = true;
    p.parts[name] = img;
  };
  const loop = (name) => {
    const L = rig.loops[name];
    const img = scene.add.image(0, 0, L.key, 0);
    img.setOrigin((rig.w / 2 + L.pad) / L.fw, (rig.h + L.pad) / L.fh);
    img.setDepth(depth);
    img.puppetPart = true;
    p.parts[name] = img;
  };
  if (rig.kind === "humanoid") {
    mk("backArm", rig.shoulderB, depth - 0.2);
    mk("backLeg", rig.legs.back.hip, depth - 0.3);
    mk("backShin", rig.legs.back.knee, depth - 0.29);
    mk("backFoot", rig.legs.back.ankle, depth - 0.28);
    mk("frontLeg", rig.legs.front.hip, depth + 0.1);
    mk("frontShin", rig.legs.front.knee, depth + 0.11);
    mk("frontFoot", rig.legs.front.ankle, depth + 0.12);
    mk("body", [rig.w / 2, 104], depth);
    mk("frontArm", rig.shoulderF, depth + 0.2);
  } else if (rig.kind === "crawler") {
    rig.legs.forEach((leg, idx) => {
      mk("leg" + idx, leg.hip, depth - 0.4 + idx * 0.01);
      mk("shin" + idx, leg.knee, depth - 0.395 + idx * 0.01);
    });
    if (rig.tail) mk("tail", rig.tail.pivot, depth - 0.2);
    if (rig.claw) mk("claw", rig.claw.pivot, depth + 0.1);
    mk("body", [rig.w / 2, rig.h], depth);
  } else if (rig.kind === "jelly") {
    loop("wave");
  } else if (rig.kind === "royal") {
    loop("idle");
    loop("walk");
    rig.limbs.forEach((limb) => mk(limb.name, limb.pivot, limb.side < 0 ? depth - 0.2 : depth + 0.2));
  }
  sprite.setVisible(false);
  sprite.once("destroy", () => destroyPuppet(sprite));
  updatePuppet(scene, sprite, 0, { state: "patrol" });
  return p;
}

function poseTransform(sprite) {
  const p = sprite.puppet;
  const ai = sprite.data?.get("ai");
  const boss = sprite.data?.get("boss");
  let sx = sprite.scaleX, sy = sprite.scaleY, rotation = sprite.rotation;
  if (p.rig.kind !== "jelly") {
    if (ai && !ai.flyer) {
      sx = sy = ai.baseScale;
      rotation = 0;
    } else if (boss) {
      sx = boss.scale * boss.turnEase;
      sy = boss.scale;
      if (Math.abs(sprite.y - sprite.scene.levelData.groundY) < 3) rotation = 0;
    }
  }
  p.transform = { sx, sy, rotation, flip: sprite.flipX ? -1 : 1 };
  return p.transform;
}

function placePart(sprite, img, lx, ly, angle = 0, alphaMul = 1) {
  if (!img) return;
  const tr = sprite.puppet.transform;
  const dx = (lx - sprite.width * sprite.originX) * tr.sx * tr.flip;
  const dy = (ly - sprite.height * sprite.originY) * tr.sy;
  const c = Math.cos(tr.rotation), s = Math.sin(tr.rotation);
  img.setPosition(sprite.x + dx * c - dy * s, sprite.y + dx * s + dy * c);
  // Phaser's positive rotation is clockwise; our local positive angle is counterclockwise.
  img.setRotation(tr.rotation - tr.flip * angle);
  img.setScale(tr.sx * tr.flip, tr.sy);
  const alpha = sprite.alpha * alphaMul;
  img.setAlpha(alpha);
  img.setVisible(sprite.active && alpha > 0 && !sprite.puppet.culled);
  const tint = sprite.isTinted ? sprite.tintTopLeft : 0xffffff;
  const mode = sprite.tintFill ? 1 : 0;
  if (img.puppetTint !== tint || img.puppetTintMode !== mode) {
    img.puppetTint = tint;
    img.puppetTintMode = mode;
    if (tint !== 0xffffff || mode) {
      img.setTint(tint);
      if (mode) img.setTintFill();
    } else img.clearTint();
  }
}

function solveLeg(hip, foot, l1, l2, bend = 1) {
  const dx = foot[0] - hip[0], dy = foot[1] - hip[1];
  const d = Math.hypot(dx, dy) || 0.001;
  const cl = clamp(d, Math.abs(l1 - l2) + 0.01, l1 + l2 - 0.01);
  const base = Math.atan2(dx, dy);
  const a = Math.acos(clamp((l1 * l1 + cl * cl - l2 * l2) / (2 * l1 * cl), -1, 1));
  const thigh = base + bend * a;
  const knee = [hip[0] + Math.sin(thigh) * l1, hip[1] + Math.cos(thigh) * l1];
  const end = [hip[0] + Math.sin(base) * cl, hip[1] + Math.cos(base) * cl];
  return { thigh, shin: vecAngle(knee, end), knee, end };
}

function gait(phase, half, lift, stance) {
  if (phase < stance) return { x: half - (phase / stance) * half * 2, y: 0, swing: 0, planted: true };
  const t = (phase - stance) / (1 - stance);
  return { x: -half + 2 * half * smooth(t), y: -lift * Math.sin(Math.PI * t), swing: Math.sin(Math.PI * t), planted: false };
}

export function updatePuppet(scene, sprite, dt, info = {}) {
  const p = sprite.puppet;
  if (!p) return;
  if (!sprite.active) { destroyPuppet(sprite); return; }
  const rig = p.rig;
  const tr = poseTransform(sprite);
  const dx = sprite.x - p.lastX;
  p.lastX = sprite.x;
  p.time += dt;
  const ai = sprite.data?.get("ai");
  const boss = sprite.data?.get("boss");
  const base = ai?.baseScale || boss?.scale || Math.abs(tr.sy) || 1;
  const moving = Math.abs(dx) < 80 && Math.abs(dx) > 0.001;
  const state = info.state || "patrol";
  const run = state === "approach" || !!info.run;
  const body = sprite.body;
  const airborne = rig.kind !== "jelly" && body &&
    !(body.blocked?.down || body.touching?.down) && Math.abs(body.velocity?.y || 0) > 80;

  // Ignore a single unchanged physics frame so the walking pose does not flicker to idle.
  if (moving) p.stoppedFor = 0;
  else p.stoppedFor = (p.stoppedFor || 0) + dt;
  const walking = moving || (Math.abs(dx) <= 0.001 && p.stoppedFor < 0.07 && Math.abs(body?.velocity?.x || 0) > 12);
  p.blend = lerp(p.blend, walking && !airborne ? 1 : 0, dt > 0 ? Math.min(1, dt * 14) : 0);
  if (p.blend < 0.002) p.blend = 0;
  if (p.blend > 0.998) p.blend = 1;
  const stance = rig.kind === "humanoid" ? 0.6 : 0.55;
  if (rig.cycle && moving) {
    // Convert world displacement into texture pixels so planted feet stay fixed.
    p.phase = frac(p.phase + (dx * tr.flip) / Math.max(0.1, base * rig.cycle));
  }
  const ctx = { ...info, state, run, moving, airborne, stance };
  if (rig.kind === "humanoid") updateHumanoid(sprite, p, dt, ctx);
  else if (rig.kind === "crawler") updateCrawler(sprite, p, dt, ctx);
  else if (rig.kind === "jelly") updateJelly(sprite, p, dt, ctx);
  else if (rig.kind === "royal") updateRoyal(sprite, p, dt, ctx);
}

function updateHumanoid(sprite, p, dt, info) {
  const rig = p.rig, { state, run, stance } = info;
  const b = p.blend, t = p.time, ph = p.phase * Math.PI * 2;
  let leanTarget = b * (run ? 0.11 : 0.055);
  let crouch = 0;
  if (state === "alert") { leanTarget = -0.04; crouch = 2; }
  if (state === "windup") { leanTarget = -0.10; crouch = 5; }
  if (state === "attack") { leanTarget = 0.20; crouch = 3; }
  if (state === "recover") leanTarget = 0.04;
  const chomp = state === "grabbing" ? Math.pow(0.5 + 0.5 * Math.sin(t * 20), 2) : 0;
  if (state === "grabbing") { leanTarget = 0.28 + chomp * 0.16; crouch = 5 + chomp * 6; }
  const ease = dt > 0 ? Math.min(1, dt * (state === "grabbing" ? 18 : 12)) : 1;
  p.lean = lerp(p.lean, leanTarget, ease);
  const bob = 4 + b * (5 + (run ? 2 : 0) + (1 - Math.cos(ph * 2))) + crouch;

  for (const [side, offset] of [["back", 0.5], ["front", 0]]) {
    const L = rig.legs[side];
    const g = gait(frac(p.phase + offset), rig.cycle * stance * 0.5, run ? 15 : 11, stance);
    const center = rig.splitX + (side === "back" ? -5 : 4);
    let foot = [lerp(L.ankle[0], center + g.x, b), L.ankle[1] + g.y * b];
    if (info.airborne) foot = [L.hip[0] + (side === "front" ? 10 : -9), L.ankle[1] - (side === "front" ? 10 : 5)];
    const hip = [L.hip[0], L.hip[1] + bob];
    const sol = solveLeg(hip, foot, L.l1, L.l2, 1);
    placePart(sprite, p.parts[side + "Leg"], hip[0], hip[1], sol.thigh - vecAngle(L.hip, L.knee));
    placePart(sprite, p.parts[side + "Shin"], sol.knee[0], sol.knee[1], sol.shin - vecAngle(L.knee, L.ankle));
    placePart(sprite, p.parts[side + "Foot"], sol.end[0], sol.end[1], -g.swing * 0.22 * b);
    p.contacts[side] = { x: sol.end[0], y: sol.end[1], planted: b > 0.99 && g.planted && !info.airborne };
  }

  const lean = -p.lean, pivot = [rig.w / 2, 104];
  placePart(sprite, p.parts.body, pivot[0], pivot[1] + bob, lean);
  let backArm = -Math.cos(ph) * (run ? 0.52 : 0.36) * b + Math.sin(t * 2.3) * 0.035;
  let frontArm = Math.cos(ph) * (run ? 0.52 : 0.36) * b - Math.sin(t * 2.3) * 0.03;
  if (state === "alert") { backArm -= 0.15; frontArm += 0.25; }
  if (state === "windup") {
    backArm = -0.35;
    frontArm = info.attackKind === "grab" ? 0.85 : 0.55;
  } else if (state === "grabbing") {
    backArm = 1.18 + chomp * 0.18;
    frontArm = 1.48 + chomp * 0.22;
  } else if (state === "attack") {
    const grab = info.attackKind === "grab";
    backArm = grab ? 1.12 : -0.4;
    frontArm = grab ? 1.45 : 1.05;
  }
  const armEase = dt > 0 ? Math.min(1, dt * 18) : 1;
  p.backArm = lerp(p.backArm ?? backArm, backArm, armEase);
  p.frontArm = lerp(p.frontArm ?? frontArm, frontArm, armEase);
  for (const [name, shoulder, ang] of [
    ["backArm", rig.shoulderB, p.backArm],
    ["frontArm", rig.shoulderF, p.frontArm],
  ]) {
    const at = rotateAround(shoulder, pivot, lean);
    placePart(sprite, p.parts[name], at[0], at[1] + bob, ang + lean);
  }
}

function updateCrawler(sprite, p, dt, info) {
  const rig = p.rig, { state, stance } = info;
  const b = p.blend, t = p.time;
  const chomp = state === "grabbing" ? Math.pow(0.5 + 0.5 * Math.sin(t * 20), 2) : 0;
  const bob = b * (0.5 + 0.9 * (0.5 + 0.5 * Math.cos(p.phase * Math.PI * 4))) +
    (1 - b) * (0.4 + 0.4 * Math.sin(t * 2.4)) + (state === "windup" ? 2 : 0) + chomp * 6;
  rig.legs.forEach((L, idx) => {
    // Adjacent legs belong to alternating groups, half a cycle apart.
    const group = rig.key === "creature_1" ? [0, 1, 0, 1, 0, 0, 1, 0][idx] : idx % 2;
    const g = gait(frac(p.phase + group * 0.5), rig.cycle * stance * 0.5,
      rig.key === "creature_1" ? 8 : 5, stance);
    const foot = [L.foot[0] + g.x * b, L.foot[1] + g.y * b];
    if (b < 1) foot[1] -= Math.max(0, Math.sin(t * 2.7 + idx * 1.7)) * 1.3 * (1 - b);
    if (idx === rig.legs.length - 1 && (state === "windup" || state === "attack")) {
      foot[0] += state === "attack" ? 7 : 2;
      foot[1] -= state === "windup" ? 9 : 4;
    }
    if (info.airborne) {
      foot[1] -= 4 + 2 * Math.sin(t * 12 + idx);
      foot[0] += Math.sin(t * 10 + idx * Math.PI) * 3;
    }
    const hip = [L.hip[0], L.hip[1] + bob];
    // Shift the root slightly when needed so the foot reaches its planted target.
    const reach = L.l1 + L.l2 - 0.05;
    const d = length(hip, foot);
    if (d > reach) {
      const shift = (d - reach) / d;
      hip[0] += (foot[0] - hip[0]) * shift;
      hip[1] += (foot[1] - hip[1]) * shift;
    }
    const sol = solveLeg(hip, foot, L.l1, L.l2, L.bend);
    placePart(sprite, p.parts["leg" + idx], hip[0], hip[1], sol.thigh - vecAngle(L.hip, L.knee));
    placePart(sprite, p.parts["shin" + idx], sol.knee[0], sol.knee[1], sol.shin - vecAngle(L.knee, L.foot));
    p.contacts["leg" + idx] = { x: sol.end[0], y: sol.end[1], planted: b > 0.99 && g.planted };
  });
  if (p.parts.tail) {
    let ang = Math.sin(t * 3.1) * 0.10;
    if (state === "windup") ang = 0.15;
    if (state === "attack") ang = -0.28;
    placePart(sprite, p.parts.tail, rig.tail.pivot[0], rig.tail.pivot[1] + bob, ang);
  }
  const bodyTilt = state === "grabbing" ? -(0.16 + chomp * 0.14) : (state === "attack" ? -0.10 : 0);
  if (p.parts.claw) {
    const ang = Math.sin(t * 4) * 0.09 + (state === "windup" ? -0.24 : state === "grabbing" ? 0.28 + chomp * 0.18 : state === "attack" ? 0.22 : 0);
    placePart(sprite, p.parts.claw, rig.claw.pivot[0], rig.claw.pivot[1] + bob, ang);
  }
  placePart(sprite, p.parts.body, rig.w / 2, rig.h + bob, bodyTilt);
}

function updateJelly(sprite, p, dt, info) {
  const attacking = info.state === "dive" || info.state === "windup" || info.state === "attack";
  p.waveTime = (p.waveTime || 0) + dt * (attacking ? 1.65 : 0.8);
  const img = p.parts.wave, L = p.rig.loops.wave;
  img.setFrame(Math.floor(frac(p.waveTime) * L.count));
  placePart(sprite, img, p.rig.w / 2, p.rig.h, Math.sin(p.time * 1.8) * 0.035);
}

function updateRoyal(sprite, p, dt, info) {
  const rig = p.rig, b = p.blend, t = p.time;
  const boss = sprite.data?.get("boss");
  const idle = rig.loops.idle, walk = rig.loops.walk;
  // Idle breathing runs at about the hero's idle pace (4 frames at 5 fps ~ 0.8 s,
  // slowed here to a calm ~2.4 s breath).
  p.idleTime = (p.idleTime ?? t) + dt;
  p.parts.idle.setFrame(Math.floor(frac(p.idleTime / (boss?.enraged ? 1.7 : 2.4)) * idle.count));
  p.parts.walk.setFrame(Math.floor(frac(p.phase) * walk.count));
  const chomp = info.state === "grabbing" ? Math.pow(0.5 + 0.5 * Math.sin(t * 20), 2) : 0;
  let target = 0.035 * b;
  if (info.state === "grabbing") target = 0.22 + chomp * 0.14;
  else if (info.state === "grab_reach") target = 0.16;
  else if (info.state === "windup") target = -0.09;
  else if (info.attacking) target = 0.12;
  else if (info.state === "recover") target = 0.02;
  const ease = dt > 0 ? Math.min(1, dt * (info.state === "grabbing" || info.state === "grab_reach" ? 16 : 9)) : 1;
  p.lean = lerp(p.lean, target, ease);
  // Smooth crossfade between the standing breath and the walk instead of a hard swap.
  p.walkMix = lerp(p.walkMix ?? b, b, dt > 0 ? Math.min(1, dt * 9) : 1);
  const mix = p.walkMix;
  // Turns: briefly narrow the figure as it pivots, then settle.
  const flip = sprite.flipX ? -1 : 1;
  if (p.lastFlip === undefined) p.lastFlip = flip;
  if (flip !== p.lastFlip) { p.lastFlip = flip; p.turn = 0; }
  p.turn = p.turn === undefined ? 1 : Math.min(1, p.turn + dt / 0.22);
  const pivot = p.turn < 1 ? 0.62 + 0.38 * smooth(p.turn) : 1;
  const lean = -p.lean;
  const chompBob = chomp * 7;
  const place = (img, alpha) => {
    placePart(sprite, img, rig.w / 2, rig.h + chompBob, lean, alpha);
    img.setScale(img.scaleX * pivot, img.scaleY);
  };
  place(p.parts.idle, 1 - mix);
  place(p.parts.walk, mix);
  const ph = p.phase * Math.PI * 2;
  const swing = rig.glide ? 0.24 : 0.52;
  rig.limbs.forEach((limb, idx) => {
    let ang = Math.sin(t * 1.7 + idx * 2.1) * 0.06 + Math.cos(ph + idx * Math.PI) * swing * mix;
    if (rig.glide) ang += Math.sin(t * 1.1 + idx) * 0.08;
    if (info.state === "grabbing") {
      ang = limb.side > 0 ? (1.38 + chomp * 0.22) : (1.08 + chomp * 0.18);
    } else if (info.state === "grab_reach") {
      ang = limb.side > 0 ? 1.55 : 1.25;
    } else if (info.state === "windup") {
      ang = limb.side > 0 ? 1.18 : -0.62;
    } else if (info.attacking) {
      ang = limb.side > 0 ? 1.46 : 0.78;
    }
    if (info.gesture) ang = limb.side > 0 ? ang - 0.15 : -0.2 - 0.75 * info.gesture;
    p[limb.name] = lerp(p[limb.name] ?? ang, ang, ease);
    const bob = -Math.abs(Math.sin(ph)) * rig.bob * mix + chompBob;
    const breath = -Math.sin(p.idleTime / 2.4 * Math.PI * 2) * 1.2 * (1 - mix);
    const at = rotateAround([limb.pivot[0], limb.pivot[1] + bob + breath], [rig.w / 2, rig.h], lean);
    placePart(sprite, p.parts[limb.name], at[0], at[1], p[limb.name] + lean);
    p.parts[limb.name].setScale(p.parts[limb.name].scaleX * pivot, p.parts[limb.name].scaleY);
  });
}

export function destroyPuppet(sprite) {
  const p = sprite?.puppet;
  if (!p) return;
  sprite.puppet = null;
  for (const img of Object.values(p.parts)) if (img?.scene) img.destroy();
}

export function updateAllPuppets(scene, dt) {
  const view = scene.cameras.main.worldView;
  for (const enemy of scene.enemyGroup.getChildren()) {
    const p = enemy.puppet;
    if (!p) continue;
    if (!enemy.active) { destroyPuppet(enemy); continue; }
    const off = enemy.x < view.x - 180 || enemy.x > view.right + 180 ||
      enemy.y < view.y - 180 || enemy.y > view.bottom + 260;
    if (off) {
      if (!p.culled) {
        p.culled = true;
        for (const img of Object.values(p.parts)) img.setVisible(false);
      }
      p.lastX = enemy.x;
      continue;
    }
    p.culled = false;
    const ai = enemy.getData("ai");
    const state = scene.grabState?.holder === enemy ? "grabbing" : ai?.state;
    updatePuppet(scene, enemy, dt, { state, attackKind: ai?.attackKind, run: state === "approach" });
  }
  const boss = scene.bossEntity;
  if (boss?.puppet) {
    if (!boss.active) destroyPuppet(boss);
    else {
      const st = boss.getData("boss");
      const isHolding = scene.grabState?.holder === boss;
      const state = isHolding ? "grabbing" : (st?.grabReachTimer > 0 ? "grab_reach" : (st?.windup > 0 ? "windup" : (st?.recoverTimer > 0 ? "recover" : "patrol")));
      const attacking = !!st && (st.recoverTimer > 0.3 || !!st.mawDive || st.hoverSweep > 0 || isHolding || st.grabReachTimer > 0);
      updatePuppet(scene, boss, dt, { state, attacking, run: Math.abs(boss.body.velocity.x) > 300 });
    }
  }
}
