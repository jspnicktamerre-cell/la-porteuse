/**
 * Définitions partagées des armes et capsules de collision de La Porteuse.
 * Utilisé à l'identique par le serveur autoritaire Colyseus et le client Three.js.
 */

const WEAPONS = [
  {
    index: 0,
    id: "raygun",
    name: "Ray Gun",
    mode: "charge",
    dmg: 28,
    hs: 1.8,
    legMult: 0.85,
    rpm: 240,
    pellets: 1,
    mag: 20,
    reserve: 160,
    reload: 2.0,
    range: 170,
    spreadHip: 0.007,
    spreadAds: 0.001,
    chargeMax: 1.6,
    laserExtraCd: 0.28
  },
  {
    index: 1,
    id: "telemetry",
    name: "Grappin",
    mode: "grapple",
    dmg: 18,
    hs: 1.4,
    legMult: 0.85,
    rpm: 120,
    pellets: 1,
    mag: 1,
    reserve: 1,
    reload: 0.4,
    range: 68,
    spreadHip: 0.0,
    spreadAds: 0.0
  },
  {
    index: 2,
    id: "cadslop",
    name: "Cad Slop",
    mode: "semi",
    dmg: 45,
    hs: 1.9,
    legMult: 0.85,
    rpm: 145,
    pellets: 1,
    mag: 10,
    reserve: 80,
    reload: 2.35,
    range: 185,
    spreadHip: 0.012,
    spreadAds: 0.002
  },
  {
    index: 3,
    id: "axe",
    name: "Hache Viking",
    mode: "axe",
    dmg: 40,
    hs: 1.8,
    legMult: 0.85,
    rpm: 110,
    pellets: 1,
    mag: 1,
    reserve: 1,
    reload: 0.6,
    range: 4.6,
    spreadHip: 0.0,
    spreadAds: 0.0,
    slashDmg: 55,
    slashHsMult: 1.5,
    slashCd: 0.55,
    throwDmg: 85,
    recallDmg: 65,
    throwHsMult: 1.6,
    throwCd: 1.8,
    throwSpeed: 34,
    throwLift: 1.4,
    throwGravity: 11.5,
    recallSpeed: 36
  }
];

function getWeaponByIndex(idx) {
  const n = Number(idx) | 0;
  return WEAPONS[((n % WEAPONS.length) + WEAPONS.length) % WEAPONS.length];
}

module.exports = {
  WEAPONS,
  getWeaponByIndex
};
