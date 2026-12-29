const STORAGE_KEY = "dark_crown_of_kthar_save_v1";
const RUN_KEY = "dark_crown_of_kthar_run_v1";

const DEFAULT_SAVE = {
  unlockedLevel: 1,
  highScore: 0,
  bestScores: {},
  muted: false,
};

const DEFAULT_RUN = {
  lives: 3,
  weaponId: "blade",
  weaponTier: 1,
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, bestScores: {} };
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(25, Number(parsed.unlockedLevel) || 1)),
      highScore: Math.max(0, Number(parsed.highScore) || 0),
      bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_SAVE, bestScores: {} };
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function recordLevelClear(levelId, score) {
  const save = loadSave();
  if (levelId + 1 > save.unlockedLevel && levelId < 25) {
    save.unlockedLevel = levelId + 1;
  }
  const prevBest = Number(save.bestScores[levelId] || 0);
  if (score > prevBest) {
    save.bestScores[levelId] = score;
  }
  if (score > save.highScore) {
    save.highScore = score;
  }
  writeSave(save);
  return save;
}

export function setMuted(muted) {
  const save = loadSave();
  save.muted = Boolean(muted);
  writeSave(save);
  return save;
}

export function loadRunState() {
  try {
    const raw = localStorage.getItem(RUN_KEY);
    if (!raw) return { ...DEFAULT_RUN };
    const parsed = JSON.parse(raw);
    const validWeapons = new Set(["blade", "greatblade", "daggers", "lance"]);
    return {
      lives: Math.max(0, Math.min(9, Number.isFinite(Number(parsed.lives)) ? Number(parsed.lives) : 3)),
      weaponId: validWeapons.has(parsed.weaponId) ? parsed.weaponId : "blade",
      weaponTier: Math.max(1, Math.min(4, Number(parsed.weaponTier) || 1)),
    };
  } catch {
    return { ...DEFAULT_RUN };
  }
}

export function saveRunState(partial) {
  const next = { ...loadRunState(), ...partial };
  next.lives = Math.max(0, Math.min(9, Number(next.lives)));
  next.weaponTier = Math.max(1, Math.min(4, Number(next.weaponTier) || 1));
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

export function resetRunState() {
  const fresh = { ...DEFAULT_RUN };
  try {
    localStorage.setItem(RUN_KEY, JSON.stringify(fresh));
  } catch {
    // Ignore storage errors
  }
  return fresh;
}
