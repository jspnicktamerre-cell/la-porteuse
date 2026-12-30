/* ============================================================================
 * LA PORTEUSE — CONFIGURATION PHYSIQUE, MATÉRIAUX, ARMES & FAUNE PARTAGÉE
 * Source unique de vérité utilisée par le serveur (Node.js + Rapier) ET le client (Three.js).
 * ============================================================================ */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.SH_PHYS_CFG = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PHYSICS = {
    FIXED_DT: 1 / 60,
    MAX_FRAME_DT: 0.1,
    GRAVITY: -19.5,
    SNAPSHOT_HZ: 20,
    PHYS_DELTA_HZ: 15,
    BIRD_SYNC_HZ: 12,
    MAX_ACTIVE_FRAGS: 90,
    MAX_MOBILE_FRAGS: 36,
    MAX_CLIENT_FRAGS_PC: 120,
    MAX_CLIENT_FRAGS_MOBILE: 42,
    SLEEP_LINEAR_THRESH: 0.15,
    SLEEP_ANGULAR_THRESH: 0.25,
    MAX_ARENA_R: 112,
    MAX_PLAYER_Y: 21,
    ROUND_DURATION_SEC: 60,
    RESPAWN_DELAY_MS: 2600,
    RECONNECT_GRACE_MS: 20000
  };

  // Propriétés physiques réelles de chaque matériau
  const MATERIALS = {
    glass: {
      id: "glass",
      label: "VERRE",
      density: 2.5,
      friction: 0.22,
      restitution: 0.20,
      hpBase: 28,
      resistance: 0.35,
      solidity: 0.25,
      fragCountMin: 7,
      fragCountMax: 12,
      fragSize: 0.16,
      fragLife: 6.5,
      blastMult: 2.2,
      outerColor: "#9cc8d4",
      innerColor: "#cfeef5",
      dustColor: "#d9f4fa",
      sparkColor: "#e8fbff",
      transparent: true,
      shatterOnOneHit: true
    },
    wood: {
      id: "wood",
      label: "BOIS",
      density: 0.72,
      friction: 0.62,
      restitution: 0.24,
      hpBase: 110,
      resistance: 0.85,
      solidity: 0.65,
      fragCountMin: 5,
      fragCountMax: 8,
      fragSize: 0.28,
      fragLife: 9.0,
      blastMult: 1.35,
      outerColor: "#7a5335",
      innerColor: "#b88a5a",
      dustColor: "#9e7c58",
      sparkColor: "#d4a66a",
      transparent: false,
      shatterOnOneHit: false
    },
    decor: {
      id: "decor",
      label: "CÉRAMIQUE / DÉCOR",
      density: 1.4,
      friction: 0.55,
      restitution: 0.16,
      hpBase: 48,
      resistance: 0.55,
      solidity: 0.4,
      fragCountMin: 5,
      fragCountMax: 9,
      fragSize: 0.18,
      fragLife: 7.0,
      blastMult: 1.8,
      outerColor: "#a86848",
      innerColor: "#d49a74",
      dustColor: "#c49472",
      sparkColor: "#e8bc96",
      transparent: false,
      shatterOnOneHit: false
    },
    brick: {
      id: "brick",
      label: "BRIQUE",
      density: 1.9,
      friction: 0.78,
      restitution: 0.12,
      hpBase: 220,
      resistance: 1.25,
      solidity: 0.85,
      fragCountMin: 6,
      fragCountMax: 9,
      fragSize: 0.30,
      fragLife: 10.5,
      blastMult: 1.15,
      outerColor: "#8c4434",
      innerColor: "#b0624c",
      dustColor: "#a67966",
      sparkColor: "#cc866e",
      transparent: false,
      shatterOnOneHit: false
    },
    concrete: {
      id: "concrete",
      label: "BÉTON",
      density: 2.35,
      friction: 0.82,
      restitution: 0.10,
      hpBase: 320,
      resistance: 1.55,
      solidity: 0.92,
      fragCountMin: 5,
      fragCountMax: 8,
      fragSize: 0.36,
      fragLife: 11.0,
      blastMult: 1.0,
      outerColor: "#787c78",
      innerColor: "#9ca09c",
      dustColor: "#9e9e94",
      sparkColor: "#c4c6be",
      transparent: false,
      shatterOnOneHit: false
    },
    stone: {
      id: "stone",
      label: "PIERRE",
      density: 2.55,
      friction: 0.85,
      restitution: 0.11,
      hpBase: 340,
      resistance: 1.65,
      solidity: 0.95,
      fragCountMin: 5,
      fragCountMax: 8,
      fragSize: 0.34,
      fragLife: 11.0,
      blastMult: 0.95,
      outerColor: "#63625c",
      innerColor: "#8d8a80",
      dustColor: "#8f8b7e",
      sparkColor: "#b8b3a6",
      transparent: false,
      shatterOnOneHit: false
    },
    metal: {
      id: "metal",
      label: "MÉTAL",
      density: 5.2,
      friction: 0.44,
      restitution: 0.38,
      hpBase: 380,
      resistance: 2.1,
      solidity: 0.98,
      fragCountMin: 4,
      fragCountMax: 6,
      fragSize: 0.25,
      fragLife: 10.0,
      blastMult: 0.72,
      outerColor: "#3e4747",
      innerColor: "#7d8b8c",
      dustColor: "#646e6e",
      sparkColor: "#ffd266",
      transparent: false,
      shatterOnOneHit: false
    }
  };

  // Paramètres balistiques & destruction autoritaires des 10 armes actives (+ axe fallback)
  const WEAPONS = [
    {
      idx: 0, id: "pompe", name: "Briseur-12", cat: "shotgun",
      dmg: 12, hs: 1.35, rpm: 58, pellets: 8,
      mag: 6, reserve: 30, reloadSec: 2.55,
      range: 26, falloffStart: 6, falloffEnd: 18, minDmgMult: 0.2,
      spreadHip: 0.088, spreadAds: 0.052,
      structDmg: 26, impulse: 12.0, blastRadius: 0,
      loudness: 55, armorPiercing: 0.78
    },
    {
      idx: 1, id: "striker", name: "Valkyrie-S8", cat: "shotgun",
      dmg: 10, hs: 1.3, rpm: 150, pellets: 6,
      mag: 8, reserve: 32, reloadSec: 2.35,
      range: 22, falloffStart: 5, falloffEnd: 16, minDmgMult: 0.2,
      spreadHip: 0.095, spreadAds: 0.058,
      structDmg: 22, impulse: 9.5, blastRadius: 0,
      loudness: 52, armorPiercing: 0.72
    },
    {
      idx: 2, id: "bizon", name: "PP-19 Bizon", cat: "smg",
      dmg: 15, hs: 1.45, rpm: 780, pellets: 1,
      mag: 48, reserve: 144, reloadSec: 1.95,
      range: 62, falloffStart: 16, falloffEnd: 46, minDmgMult: 0.45,
      spreadHip: 0.028, spreadAds: 0.008,
      structDmg: 15, impulse: 4.5, blastRadius: 0,
      loudness: 38, armorPiercing: 0.85
    },
    {
      idx: 3, id: "viper", name: "Vipère-9", cat: "smg",
      dmg: 17, hs: 1.45, rpm: 920, pellets: 1,
      mag: 32, reserve: 128, reloadSec: 1.8,
      range: 48, falloffStart: 12, falloffEnd: 34, minDmgMult: 0.4,
      spreadHip: 0.034, spreadAds: 0.01,
      structDmg: 16, impulse: 4.8, blastRadius: 0,
      loudness: 36, armorPiercing: 0.88
    },
    {
      idx: 4, id: "kestrel", name: "Kestrel-556", cat: "ar",
      dmg: 26, hs: 1.6, rpm: 620, pellets: 1,
      mag: 30, reserve: 120, reloadSec: 2.1,
      range: 115, falloffStart: 32, falloffEnd: 85, minDmgMult: 0.58,
      spreadHip: 0.024, spreadAds: 0.0045,
      structDmg: 28, impulse: 7.5, blastRadius: 0,
      loudness: 46, armorPiercing: 1.05
    },
    {
      idx: 5, id: "nomad", name: "Nomade-762", cat: "ar",
      dmg: 33, hs: 1.65, rpm: 480, pellets: 1,
      mag: 24, reserve: 96, reloadSec: 2.25,
      range: 130, falloffStart: 38, falloffEnd: 98, minDmgMult: 0.62,
      spreadHip: 0.028, spreadAds: 0.004,
      structDmg: 38, impulse: 9.8, blastRadius: 0,
      loudness: 50, armorPiercing: 1.2
    },
    {
      idx: 6, id: "cadslop", name: "Sentinelle-338", cat: "sniper",
      dmg: 88, hs: 2.1, rpm: 48, pellets: 1,
      mag: 5, reserve: 25, reloadSec: 2.6,
      range: 220, falloffStart: 90, falloffEnd: 190, minDmgMult: 0.78,
      spreadHip: 0.055, spreadAds: 0.0007,
      structDmg: 125, impulse: 19.0, blastRadius: 2.2,
      loudness: 72, armorPiercing: 1.55
    },
    {
      idx: 7, id: "faucon", name: "Faucon-50", cat: "sniper",
      dmg: 105, hs: 2.2, rpm: 34, pellets: 1,
      mag: 4, reserve: 20, reloadSec: 2.9,
      range: 260, falloffStart: 120, falloffEnd: 240, minDmgMult: 0.85,
      spreadHip: 0.068, spreadAds: 0.0004,
      structDmg: 165, impulse: 24.5, blastRadius: 2.6,
      loudness: 84, armorPiercing: 1.85
    },
    {
      idx: 8, id: "bastion", name: "Bastion-249", cat: "lmg",
      dmg: 22, hs: 1.5, rpm: 650, pellets: 1,
      mag: 80, reserve: 160, reloadSec: 3.1,
      range: 115, falloffStart: 30, falloffEnd: 88, minDmgMult: 0.56,
      spreadHip: 0.042, spreadAds: 0.0075,
      structDmg: 26, impulse: 7.2, blastRadius: 0,
      loudness: 52, armorPiercing: 1.12
    },
    {
      idx: 9, id: "titan", name: "Titan-MG4", cat: "lmg",
      dmg: 19, hs: 1.5, rpm: 760, pellets: 1,
      mag: 100, reserve: 200, reloadSec: 3.3,
      range: 100, falloffStart: 26, falloffEnd: 78, minDmgMult: 0.5,
      spreadHip: 0.048, spreadAds: 0.009,
      structDmg: 24, impulse: 6.8, blastRadius: 0,
      loudness: 54, armorPiercing: 1.08
    },
    {
      idx: 10, id: "axe", name: "Hache Viking", cat: "melee",
      dmg: 55, hs: 1.6, rpm: 110, pellets: 1,
      mag: 1, reserve: 1, reloadSec: 0.5,
      range: 4.8, falloffStart: 4.8, falloffEnd: 4.8, minDmgMult: 1.0,
      spreadHip: 0, spreadAds: 0,
      structDmg: 150, impulse: 16.5, blastRadius: 0,
      throwDmg: 85, throwRange: 48, throwCooldownSec: 1.8,
      loudness: 18, armorPiercing: 1.25
    }
  ];

  // Grenade / charge explosive tactique (serveur-autoritaire)
  const GRENADE = {
    cooldownSec: 7.0,
    fuseSec: 1.7,
    throwSpeed: 17.5,
    radius: 8.5,
    maxPlayerDmg: 95,
    maxStructDmg: 360,
    maxBirdDmg: 200,
    impulse: 38.0,
    loudness: 95
  };

  // Catalogue des 7 espèces d'oiseaux avec modèles, tailles, vitesses, animations, sons et comportements uniques
  const BIRD_SPECIES = {
    pigeon: {
      id: "pigeon",
      name: "Pigeon",
      hp: 25,
      score: 60,
      heal: 8,
      size: 1.0,
      mass: 0.35,
      hitboxRadius: 0.30,
      speedFly: 9.5,
      speedFast: 16.0,
      speedWalk: 1.55,
      flapRate: 9.5,
      altitudeMin: 3.5,
      altitudeMax: 11.0,
      flockRadius: 7.5,
      hearingRadius: 28,
      fleeDist: 7.2,
      perchChance: 0.48,
      walkChance: 0.42,
      behavior: "flock_forager",
      restMin: 2.8,
      restMax: 7.0,
      bodyColor: "#7c838a",
      wingColor: "#5e656c",
      accentColor: "#488f7a",
      beakColor: "#33302c",
      legColor: "#b85c5c",
      callFreq: 420
    },
    crow: {
      id: "crow",
      name: "Corbeau",
      hp: 45,
      score: 95,
      heal: 10,
      size: 1.28,
      mass: 0.55,
      hitboxRadius: 0.36,
      speedFly: 11.2,
      speedFast: 18.5,
      speedWalk: 1.75,
      flapRate: 6.4,
      altitudeMin: 6.0,
      altitudeMax: 16.5,
      flockRadius: 11.0,
      hearingRadius: 36,
      fleeDist: 10.5,
      perchChance: 0.62,
      walkChance: 0.25,
      behavior: "watchful_percher",
      restMin: 4.0,
      restMax: 9.5,
      bodyColor: "#1a1e24",
      wingColor: "#101318",
      accentColor: "#2d3544",
      beakColor: "#222528",
      legColor: "#1c1f22",
      callFreq: 260
    },
    sparrow: {
      id: "sparrow",
      name: "Moineau",
      hp: 15,
      score: 50,
      heal: 6,
      size: 0.66,
      mass: 0.08,
      hitboxRadius: 0.22,
      speedFly: 10.6,
      speedFast: 19.2,
      speedWalk: 2.1,
      flapRate: 16.5,
      altitudeMin: 2.0,
      altitudeMax: 8.5,
      flockRadius: 5.2,
      hearingRadius: 24,
      fleeDist: 6.5,
      perchChance: 0.38,
      walkChance: 0.50,
      behavior: "darting_hopper",
      restMin: 1.6,
      restMax: 4.5,
      bodyColor: "#8f6f52",
      wingColor: "#5e432d",
      accentColor: "#d9ccb4",
      beakColor: "#3b3228",
      legColor: "#9c7258",
      callFreq: 1950
    },
    seagull: {
      id: "seagull",
      name: "Mouette",
      hp: 40,
      score: 90,
      heal: 10,
      size: 1.38,
      mass: 0.68,
      hitboxRadius: 0.40,
      speedFly: 12.0,
      speedFast: 20.0,
      speedWalk: 1.4,
      flapRate: 5.2,
      altitudeMin: 10.5,
      altitudeMax: 21.0,
      flockRadius: 14.0,
      hearingRadius: 34,
      fleeDist: 9.5,
      perchChance: 0.26,
      walkChance: 0.14,
      behavior: "coastal_glider",
      restMin: 2.5,
      restMax: 6.0,
      bodyColor: "#edeae0",
      wingColor: "#b8c0c4",
      accentColor: "#24282e",
      beakColor: "#e3aa29",
      legColor: "#d48c32",
      callFreq: 1120
    },
    eagle: {
      id: "eagle",
      name: "Aigle",
      hp: 95,
      score: 220,
      heal: 22,
      size: 2.15,
      mass: 4.2,
      hitboxRadius: 0.62,
      speedFly: 15.5,
      speedFast: 26.0,
      speedWalk: 1.3,
      flapRate: 3.1,
      altitudeMin: 14.0,
      altitudeMax: 26.0,
      flockRadius: 22.0,
      hearingRadius: 42,
      fleeDist: 12.0,
      perchChance: 0.14,
      walkChance: 0.05,
      behavior: "thermal_soarer",
      restMin: 4.0,
      restMax: 8.0,
      bodyColor: "#4a3220",
      wingColor: "#332215",
      accentColor: "#ede6d6",
      beakColor: "#e8b42c",
      legColor: "#d6a026",
      callFreq: 1680
    },
    parrot: {
      id: "parrot",
      name: "Perroquet",
      hp: 35,
      score: 130,
      heal: 14,
      size: 1.12,
      mass: 0.42,
      hitboxRadius: 0.32,
      speedFly: 11.8,
      speedFast: 20.5,
      speedWalk: 1.35,
      flapRate: 10.8,
      altitudeMin: 4.5,
      altitudeMax: 13.5,
      flockRadius: 8.5,
      hearingRadius: 30,
      fleeDist: 8.5,
      perchChance: 0.56,
      walkChance: 0.18,
      behavior: "acrobatic_percher",
      restMin: 3.0,
      restMax: 7.5,
      bodyColor: "#d9342b",
      wingColor: "#248f48",
      accentColor: "#2668c4",
      beakColor: "#f0d45c",
      legColor: "#4a4640",
      callFreq: 920
    },
    duck: {
      id: "duck",
      name: "Canard",
      hp: 40,
      score: 80,
      heal: 12,
      size: 1.18,
      mass: 1.15,
      hitboxRadius: 0.38,
      speedFly: 10.2,
      speedFast: 17.5,
      speedWalk: 1.25,
      flapRate: 11.4,
      altitudeMin: 2.8,
      altitudeMax: 9.0,
      flockRadius: 6.5,
      hearingRadius: 26,
      fleeDist: 7.5,
      perchChance: 0.08,
      walkChance: 0.62,
      behavior: "ground_waddler",
      restMin: 3.2,
      restMax: 7.8,
      bodyColor: "#7e6e58",
      wingColor: "#5e503f",
      accentColor: "#1d6e4c",
      beakColor: "#e6a324",
      legColor: "#de7f24",
      callFreq: 310
    }
  };

  const BIRD_SPECIES_LIST = Object.values(BIRD_SPECIES);

  // Types de props destructibles & dynamiques placés dans Valsourd
  const PROP_TEMPLATES = {
    crate:          { kind: "crate",          mat: "wood",     dynamic: true,  hw: 0.48, hh: 0.48, hd: 0.48, hp: 90  },
    crate_large:    { kind: "crate",          mat: "wood",     dynamic: true,  hw: 0.72, hh: 0.62, hd: 0.58, hp: 135 },
    door:           { kind: "door",           mat: "wood",     dynamic: false, hw: 0.68, hh: 1.18, hd: 0.09, hp: 120 },
    glass_pane:     { kind: "window",         mat: "glass",    dynamic: false, hw: 0.85, hh: 0.68, hd: 0.05, hp: 24  },
    window_tall:    { kind: "window",         mat: "glass",    dynamic: false, hw: 0.65, hh: 0.95, hd: 0.05, hp: 28  },
    barrier_wood:   { kind: "barrier",        mat: "wood",     dynamic: false, hw: 1.35, hh: 0.56, hd: 0.14, hp: 115 },
    barrier_conc:   { kind: "barrier",        mat: "concrete", dynamic: false, hw: 1.45, hh: 0.62, hd: 0.28, hp: 290 },
    barrier_metal:  { kind: "barrier",        mat: "metal",    dynamic: false, hw: 1.25, hh: 0.58, hd: 0.14, hp: 340 },
    pole:           { kind: "pole",           mat: "metal",    dynamic: false, r: 0.16,  hh: 2.20,           hp: 210 },
    pole_wood:      { kind: "pole",           mat: "wood",     dynamic: false, r: 0.18,  hh: 2.00,           hp: 130 },
    wall_brick:     { kind: "wall",           mat: "brick",    dynamic: false, hw: 1.65, hh: 1.45, hd: 0.24, hp: 240 },
    wall_concrete:  { kind: "wall",           mat: "concrete", dynamic: false, hw: 1.75, hh: 1.50, hd: 0.26, hp: 310 },
    decor_urn:      { kind: "decor",          mat: "decor",    dynamic: true,  r: 0.28,  hh: 0.42,           hp: 36  },
    decor_box:      { kind: "decor",          mat: "wood",     dynamic: true,  hw: 0.34, hh: 0.26, hd: 0.34, hp: 48  },
    barrel_exp:     { kind: "barrel",         mat: "metal",    dynamic: true,  r: 0.36,  hh: 0.56,           hp: 65, explosive: true }
  };

  function noiseValsourd(x, z) {
    return (
      Math.sin(x * 0.31 + z * 0.17) * 0.5 +
      Math.sin(x * 0.13 - z * 0.27 + 2) * 0.5 +
      Math.sin(x * 0.9 + 1) * Math.sin(z * 0.83) * 0.3
    );
  }

  function valsourdGround(x, z) {
    const m = Math.max(Math.abs(x) - 24, Math.abs(z) - 45, 0);
    if (m <= 0) return 0;
    const t = m / 6;
    const k = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.min(9, m * m * 0.035) + noiseValsourd(x, z) * 0.4 * k;
  }

  function getWeapon(idxOrId) {
    if (typeof idxOrId === "number") return WEAPONS[idxOrId] || WEAPONS[0];
    return WEAPONS.find((w) => w.id === idxOrId) || WEAPONS[0];
  }

  function getMaterial(id) {
    return MATERIALS[id] || MATERIALS.stone;
  }

  return {
    PHYSICS,
    MATERIALS,
    WEAPONS,
    GRENADE,
    BIRD_SPECIES,
    BIRD_SPECIES_LIST,
    PROP_TEMPLATES,
    valsourdGround,
    getWeapon,
    getMaterial
  };
});
