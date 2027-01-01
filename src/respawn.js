// Find a fully supported place on solid terrain, never on a platform or over a hole.
export function respawnSurfaceAt(level, x) {
  if (!Number.isFinite(x)) return null;
  const seg = level.groundSegments.find((s) => x >= s.x && x <= s.x + s.w);
  return seg ? (seg.top ?? level.groundY) : null;
}

export function isSafeRespawn(level, x, bounds = {}) {
  if (!Number.isFinite(x)) return false;
  const minX = bounds.minX ?? 40;
  const maxX = bounds.maxX ?? level.length - 40;
  if (x < minX || x > maxX) return false;
  const margin = 36;
  const seg = level.groundSegments.find((s) => x - margin >= s.x && x + margin <= s.x + s.w);
  if (!seg) return false;
  const top = seg.top ?? level.groundY;
  for (const sp of level.spikes) {
    const half = (sp.w || 72) / 2;
    if (Math.abs((sp.y ?? top) - top) < 150 && Math.abs(x - sp.x) < half + 56) return false;
  }
  return true;
}

export function findSafeRespawn(level, preferredX, options = {}) {
  const bounds = options.arena
    ? { minX: level.arenaStart + 70, maxX: level.length - 70 }
    : {};
  const preferred = Number.isFinite(preferredX) ? preferredX : 160;
  const threats = options.threats || [];
  const clearOfThreats = (x) => {
    const y = respawnSurfaceAt(level, x);
    return threats.every((t) => Math.abs(t.x - x) >= (t.distance || 180) || Math.abs(t.y - y) > 260);
  };

  if (isSafeRespawn(level, preferred, bounds) && clearOfThreats(preferred)) {
    return { x: preferred, y: respawnSurfaceAt(level, preferred) };
  }

  const candidates = new Set([preferred]);
  for (const s of level.groundSegments) {
    const left = Math.max(s.x + 36, bounds.minX ?? 40);
    const right = Math.min(s.x + s.w - 36, bounds.maxX ?? level.length - 40);
    if (left > right) continue;
    candidates.add(left);
    candidates.add(right);
    candidates.add((left + right) / 2);
    candidates.add(Math.max(left, Math.min(right, preferred)));
    for (let x = left; x <= right; x += 8) candidates.add(x);
  }
  const safe = [...candidates]
    .filter((x) => isSafeRespawn(level, x, bounds))
    .sort((a, b) => Math.abs(a - preferred) - Math.abs(b - preferred));

  const nearest = safe[0];
  if (nearest === undefined) throw new Error("No safe respawn surface in level " + level.id);

  // Avoid enemies without abandoning the checkpoint or the tier the player reached.
  const anchor = isSafeRespawn(level, preferred, bounds) ? preferred : nearest;
  const anchorY = respawnSurfaceAt(level, anchor);
  const clear = safe.find((x) =>
    Math.abs(x - anchor) <= 320 &&
    Math.abs(respawnSurfaceAt(level, x) - anchorY) < 1 &&
    clearOfThreats(x)
  );
  const x = clear ?? nearest;
  return { x, y: respawnSurfaceAt(level, x) };
}
