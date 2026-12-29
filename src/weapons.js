export const MAX_WEAPON_TIER = 4;
export const TIER_NUMERALS = ["", "I", "II", "III", "IV"];

export const WEAPONS = {
  blade: {
    id: "blade",
    name: "Celestial Blade",
    shortName: "CELESTIAL BLADE",
    iconKey: "fx_weapon_blade",
    slashKey: "fx_slash",
    color: 0x55d6ff,
    accent: 0xd8f8ff,
    reach: 108,
    hitHeight: 118,
    cooldown: 0.26,
    windup: 0.06,
    swingTime: 0.11,
    followThrough: 0.10,
    lunge: 155,
    knockback: 1.0,
    hitStop: 0.055,
    cameraKick: 0.004,
    boltMult: 1.0,
    boltCooldown: 0.46,
    boltPierce: 2,
    boltTint: 0x6ee7ff,
    combo: [
      { dmg: 24, arcStart: -1.15, arcEnd: 0.95, scale: 0.95, lunge: 135, label: "light" },
      { dmg: 28, arcStart: 1.05, arcEnd: -0.95, scale: 1.05, lunge: 160, label: "light" },
      { dmg: 42, arcStart: -1.45, arcEnd: 1.25, scale: 1.28, lunge: 215, hitStop: 0.07, kick: 0.007, label: "heavy" },
    ],
  },
  greatblade: {
    id: "greatblade",
    name: "Crimson Greatblade",
    shortName: "CRIMSON GREATBLADE",
    iconKey: "fx_weapon_greatblade",
    slashKey: "fx_slash_greatblade",
    color: 0xff2a44,
    accent: 0xffc078,
    reach: 148,
    hitHeight: 142,
    cooldown: 0.42,
    windup: 0.10,
    swingTime: 0.14,
    followThrough: 0.14,
    lunge: 175,
    knockback: 1.65,
    hitStop: 0.072,
    cameraKick: 0.008,
    boltMult: 1.25,
    boltCooldown: 0.54,
    boltPierce: 3,
    boltTint: 0xff5a6e,
    combo: [
      { dmg: 46, arcStart: -1.65, arcEnd: 1.25, scale: 1.32, lunge: 165, label: "heavy" },
      { dmg: 68, arcStart: 1.45, arcEnd: -1.4, scale: 1.52, lunge: 230, hitStop: 0.085, kick: 0.011, label: "heavy" },
    ],
  },
  daggers: {
    id: "daggers",
    name: "Shadow Twin Daggers",
    shortName: "TWIN DAGGERS",
    iconKey: "fx_weapon_daggers",
    slashKey: "fx_slash_daggers",
    color: 0xd946ef,
    accent: 0xffa8e8,
    reach: 88,
    hitHeight: 106,
    cooldown: 0.16,
    windup: 0.035,
    swingTime: 0.08,
    followThrough: 0.06,
    lunge: 195,
    knockback: 0.72,
    hitStop: 0.045,
    cameraKick: 0.003,
    boltMult: 0.9,
    boltCooldown: 0.34,
    boltPierce: 2,
    boltTint: 0xe879f9,
    combo: [
      { dmg: 18, arcStart: -0.9, arcEnd: 0.85, scale: 0.84, lunge: 175, label: "light" },
      { dmg: 22, arcStart: 0.9, arcEnd: -0.85, scale: 0.92, lunge: 195, label: "light" },
      { dmg: 34, arcStart: -1.35, arcEnd: 1.35, scale: 1.18, lunge: 245, hitStop: 0.062, kick: 0.006, doubleHit: true, label: "heavy" },
    ],
  },
  lance: {
    id: "lance",
    name: "Astral Crystal Lance",
    shortName: "CRYSTAL LANCE",
    iconKey: "fx_weapon_lance",
    slashKey: "fx_slash_lance",
    color: 0x38bdf8,
    accent: 0xf0f9ff,
    reach: 166,
    hitHeight: 96,
    cooldown: 0.30,
    windup: 0.065,
    swingTime: 0.11,
    followThrough: 0.10,
    lunge: 210,
    knockback: 1.25,
    hitStop: 0.062,
    cameraKick: 0.0055,
    boltMult: 1.35,
    boltCooldown: 0.44,
    boltPierce: 4,
    boltTint: 0x7dd3fc,
    combo: [
      { dmg: 30, arcStart: -0.22, arcEnd: 0.18, scale: 1.05, lunge: 190, thrust: true, label: "light" },
      { dmg: 34, arcStart: 0.95, arcEnd: -0.85, scale: 1.12, lunge: 175, label: "light" },
      { dmg: 52, arcStart: -0.15, arcEnd: 0.15, scale: 1.38, lunge: 260, thrust: true, hitStop: 0.075, kick: 0.0085, label: "heavy" },
    ],
  },
};

export const WEAPON_IDS = Object.keys(WEAPONS);

export function getWeapon(id) {
  return WEAPONS[id] || WEAPONS.blade;
}

export function getWeaponDamage(weaponId, tier, stepIndex) {
  const w = getWeapon(weaponId);
  const step = w.combo[stepIndex % w.combo.length];
  const mult = 1 + (Math.max(1, Math.min(MAX_WEAPON_TIER, tier)) - 1) * 0.22;
  return Math.round(step.dmg * mult);
}

export function getBoltDamage(weaponId, tier, base = 42) {
  const w = getWeapon(weaponId);
  const mult = 1 + (Math.max(1, Math.min(MAX_WEAPON_TIER, tier)) - 1) * 0.18;
  return Math.round(base * w.boltMult * mult);
}

export function formatWeaponLabel(weaponId, tier) {
  const w = getWeapon(weaponId);
  const t = Math.max(1, Math.min(MAX_WEAPON_TIER, tier || 1));
  return `${w.shortName} ${TIER_NUMERALS[t]}`;
}
