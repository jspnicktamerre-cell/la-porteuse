// ==============================================================================
// La Porteuse — Serveur Multijoueur 100 % Autoritaire (Node.js + Rapier 3D WASM)
// - HTTP + WebSocket RFC 6455 durci (fragmentation, ping/pong, reconnexion)
// - Physique Rapier autoritaire (pas fixe 60 Hz, corps rigides, sleeping, TTL)
// - Destruction progressive multi-matériaux & explosions en chaîne
// - Faune 7 espèces (Pigeon, Corbeau, Moineau, Mouette, Aigle, Perroquet, Canard)
// - Zéro confiance client sur les dégâts, impacts, morts ou destructions
// ==============================================================================
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");

const RAPIER = require("@dimforge/rapier3d-compat");
const CFG = require("./shared/physicsConfig");
const { ServerPhysicsEngine } = require("./server/physics_engine");
const { ServerBirdsSim } = require("./server/birds_sim");

const PORT = parseInt(process.env.SERVER_PORT || process.env.PORT || "8765", 10);
const ROOT = __dirname;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".glb": "model/gltf-binary",
  ".json": "application/json; charset=utf-8"
};

function lanIp() {
  const ifs = os.networkInterfaces();
  for (const name of Object.keys(ifs)) {
    for (const ni of ifs[name] || []) {
      if (ni.family === "IPv4" && !ni.internal) return ni.address;
    }
  }
  return "127.0.0.1";
}

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

function normalizeVec(x, y, z) {
  const len = Math.hypot(x, y, z);
  if (!len || !Number.isFinite(len)) return null;
  return { x: x / len, y: y / len, z: z / len };
}

// Test analytique rayon vs sphère (pour hitboxes PvP serveur autoritaires)
function raySphere(ro, rd, cx, cy, cz, r, maxDist) {
  const ocx = ro.x - cx, ocy = ro.y - cy, ocz = ro.z - cz;
  const b = ocx * rd.x + ocy * rd.y + ocz * rd.z;
  const c = ocx * ocx + ocy * ocy + ocz * ocz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t > 0.12 && t < maxDist ? t : -1;
}

// PRNG déterministe pour les plombs du fusil à pompe (serveur = vérité)
function seededRand(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wsFrame(str, opcode = 0x81) {
  const buf = Buffer.isBuffer(str) ? str : Buffer.from(str, "utf8");
  const len = buf.length;
  let head;
  if (len < 126) {
    head = Buffer.from([opcode, len]);
  } else if (len < 65536) {
    head = Buffer.alloc(4);
    head[0] = opcode;
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.alloc(10);
    head[0] = opcode;
    head[1] = 127;
    head.writeBigUInt64BE(BigInt(len), 2);
  }
  return Buffer.concat([head, buf]);
}

const rooms = new Map();
const clients = new Map();
const reconnectSessions = new Map(); // token -> { playerSnapshot, roomCode, expireTimer }
let seq = 0;
let rapierReady = false;
const serverMetrics = {
  startedAt: Date.now(),
  totalShotsValidated: 0,
  rejectedClientClaims: 0,
  totalReconnects: 0,
  bytesSent: 0
};

function genCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 4; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return rooms.has(c) ? genCode() : c;
}

function genToken() {
  return crypto.randomBytes(12).toString("hex");
}

function send(p, obj) {
  if (!p || !p.sock || p.sock.destroyed || !p.sock.writable) return;
  try {
    const raw = JSON.stringify(obj);
    serverMetrics.bytesSent += raw.length;
    p.sock.write(wsFrame(raw));
  } catch {}
}

function broadcast(room, obj, exceptId) {
  const raw = JSON.stringify(obj);
  const f = wsFrame(raw);
  for (const p of room.players.values()) {
    if (p.id === exceptId || !p.connected || !p.sock || p.sock.destroyed) continue;
    try {
      serverMetrics.bytesSent += raw.length;
      p.sock.write(f);
    } catch {}
  }
}

function sendRoomState(room) {
  broadcast(room, {
    t: "room_state",
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    pvp: room.pvp,
    round: room.round,
    players: [...room.players.values()].map((p) => ({
      id: p.id, name: p.name, device: p.device, hp: p.hp, maxHp: 100, alive: p.alive,
      kills: p.kills, deaths: p.deaths, score: p.score || 0, birds: p.birdKills || 0, wpn: p.wpn, connected: p.connected
    }))
  });
}

function sendWorldSync(p, room) {
  send(p, {
    t: "world_sync",
    round: room.round,
    timeLeft: Math.max(0, Math.ceil((room.roundEnd - Date.now()) / 1000)),
    phys: room.phys.getSyncState(),
    birds: room.birds.getSnapshot().b
  });
}

function createRoom(hostPlayer, name, pvp = true) {
  const code = genCode();
  const phys = new ServerPhysicsEngine(RAPIER);
  const birds = new ServerBirdsSim(phys);
  const r = {
    code,
    name: name || `Partie de ${hostPlayer.name}`,
    hostId: hostPlayer.id,
    pvp: pvp !== false,
    round: 1,
    roundEnd: Date.now() + CFG.PHYSICS.ROUND_DURATION_SEC * 1000,
    lastRoundTick: 0,
    lastSnapAt: 0,
    lastPhysAt: 0,
    lastBirdAt: 0,
    players: new Map([[hostPlayer.id, hostPlayer]]),
    phys,
    birds
  };
  rooms.set(code, r);
  resetPlayerForRoom(hostPlayer, code);
  sendRoomState(r);
  sendWorldSync(hostPlayer, r);
  return r;
}

function resetPlayerForRoom(p, code) {
  p.roomCode = code;
  p.hp = 100;
  p.alive = true;
  p.kills = 0;
  p.deaths = 0;
  p.score = 0;
  p.birdKills = 0;
  p.lastFireAt = 0;
  p.lastGrenadeAt = 0;
  p.lastAxeThrowAt = 0;
  p.axeThrown = false;
  p.ammo = {};
  for (const w of CFG.WEAPONS) {
    p.ammo[w.id] = { mag: w.mag, res: w.reserve };
  }
  p.reloadingUntil = 0;
  p.reloadWpnId = null;
  p.reloading = false;
  p.spawnReady = true;
  p.combatLocked = false;
  p.sprint = false;
  if (p.respawnTimer) { clearTimeout(p.respawnTimer); p.respawnTimer = null; }
}

function destroyRoom(r) {
  try { r.birds.clearAllBodies(); } catch {}
  try { r.phys.world?.free(); } catch {}
  try { r.phys.eventQueue?.free(); } catch {}
  rooms.delete(r.code);
}

function leaveRoom(p, isDisconnect = false) {
  if (!p.roomCode) return;
  const r = rooms.get(p.roomCode);
  if (!r) { p.roomCode = null; return; }

  if (isDisconnect && p.token) {
    // Réserve la session pour reconnexion fluide (ex: bascule Wi-Fi / 4G mobile)
    p.connected = false;
    p.sock = null;
    const expireTimer = setTimeout(() => {
      reconnectSessions.delete(p.token);
      if (rooms.has(r.code) && r.players.has(p.id) && !p.connected) {
        finalizeLeaveRoom(p, r);
      }
    }, CFG.PHYSICS.RECONNECT_GRACE_MS);
    reconnectSessions.set(p.token, { player: p, roomCode: r.code, expireTimer });
    broadcast(r, { t: "player_disconnect", id: p.id, name: p.name });
    return;
  }

  finalizeLeaveRoom(p, r);
}

function finalizeLeaveRoom(p, r) {
  p.roomCode = null;
  if (p.respawnTimer) { clearTimeout(p.respawnTimer); p.respawnTimer = null; }
  r.players.delete(p.id);
  broadcast(r, { t: "player_left", id: p.id, name: p.name });
  if (r.players.size === 0) {
    destroyRoom(r);
  } else {
    if (r.hostId === p.id) {
      const next = [...r.players.values()].find((x) => x.connected) || [...r.players.values()][0];
      r.hostId = next.id;
    }
    sendRoomState(r);
  }
}

// Applique des dégâts PvP 100 % validés par le serveur
function applyServerPlayerDamage(r, attacker, target, dmg, hs, weaponId, fx, fz) {
  if (!target || !target.alive || dmg <= 0) return;
  if (attacker && target.id === attacker.id && weaponId !== "explosion") return;

  const finalDmg = Math.max(1, Math.min(250, Math.round(dmg)));
  target.hp = Math.max(0, target.hp - finalDmg);

  broadcast(r, {
    t: "player_hit",
    fromId: attacker ? attacker.id : null,
    targetId: target.id,
    dmg: finalDmg,
    hs: !!hs,
    wpn: weaponId,
    hp: target.hp,
    fx: fx ?? (attacker ? attacker.x : target.x),
    fz: fz ?? (attacker ? attacker.z : target.z)
  });

  if (target.hp <= 0) {
    target.alive = false;
    target.deaths = (target.deaths || 0) + 1;
    if (attacker && attacker.id !== target.id) {
      attacker.kills = (attacker.kills || 0) + 1;
      attacker.score = (attacker.score || 0) + 150;
    }
    broadcast(r, {
      t: "player_kill",
      killerId: attacker ? attacker.id : null,
      killerName: attacker ? attacker.name : "Explosion",
      victimId: target.id,
      victimName: target.name,
      hs: !!hs,
      wpn: weaponId
    });
    sendRoomState(r);
    if (target.respawnTimer) clearTimeout(target.respawnTimer);
    target.respawnTimer = setTimeout(() => {
      if (!rooms.has(r.code) || !r.players.has(target.id)) return;
      target.hp = 100;
      target.alive = true;
      for (const w of CFG.WEAPONS) target.ammo[w.id] = { mag: w.mag, res: w.reserve };
      target.spawnReady = true;
      target.combatLocked = false;
      target.reloadingUntil = 0;
      target.reloading = false;
      send(target, { t: "ammo_sync", loadout: target.loadout || ["kestrel", "bizon"], activeSlot: target.activeSlot || 0, ammo: Object.fromEntries((target.loadout || ["kestrel", "bizon"]).map((id) => [id, target.ammo[id]])) });
      broadcast(r, { t: "player_respawn", id: target.id, hp: 100 });
      sendRoomState(r);
    }, CFG.PHYSICS.RESPAWN_DELAY_MS);
  }
}

// Exécute une explosion complète (physique Rapier + destruction + dégâts joueurs + oiseaux)
function handleExplosionSideEffects(r, ev, attacker) {
  const center = { x: ev.x, y: ev.y, z: ev.z };
  const radius = ev.r || CFG.GRENADE.radius;

  // Alerte / tue les oiseaux dans la zone
  r.birds.applyExplosion(center, radius * 1.15, CFG.GRENADE.maxBirdDmg, attacker ? attacker.id : null);

  // Dégâts joueurs autoritaires si PvP activé
  if (r.pvp) {
    for (const pl of r.players.values()) {
      if (!pl.alive) continue;
      const dist = Math.hypot(pl.x - center.x, (pl.y + 0.9) - center.y, pl.z - center.z);
      if (dist <= radius) {
        const k = 1 - dist / radius;
        const dmg = Math.round(CFG.GRENADE.maxPlayerDmg * k * (attacker && pl.id === attacker.id ? 0.55 : 1.0));
        if (dmg > 4) {
          applyServerPlayerDamage(r, attacker, pl, dmg, false, "explosion", center.x, center.z);
        }
      }
    }
  }
}

// Traitement 100 % autoritaire d'un tir (fire_req)
function handleAuthoritativeFire(r, p, m) {
  if (!p.alive) return;
  const now = Date.now();
  const w = CFG.getWeapon(m.wpn !== undefined ? m.wpn : m.wpnId);
  if (!w) return;

  // Vérification munition / rechargement / anti-spam autoritaires (jamais de munitions infinies !)
  if (p.reloadingUntil && now < p.reloadingUntil) return;
  if (p.reloadingUntil && now >= p.reloadingUntil) {
    const rw = CFG.getWeapon(p.reloadWpnId || p.wpn);
    p.reloadingUntil = 0; p.reloadWpnId = null; p.reloading = false;
    if (rw && p.ammo[rw.id] && p.ammo[rw.id].res > 0) {
      const take = Math.min(rw.mag - p.ammo[rw.id].mag, p.ammo[rw.id].res);
      p.ammo[rw.id].mag += take;
      p.ammo[rw.id].res -= take;
      send(p, { t: "ammo_sync", wpnId: rw.id, mag: p.ammo[rw.id].mag, res: p.ammo[rw.id].res });
    }
  }
  const ammoSlot = p.ammo[w.id];
  if (!ammoSlot || ammoSlot.mag <= 0) {
    send(p, { t: "ammo_sync", wpnId: w.id, mag: 0, res: ammoSlot ? ammoSlot.res : 0 });
    return;
  }
  const minIntervalMs = (60000 / w.rpm) * 0.78;
  if (p.lastFireAt && now - p.lastFireAt < minIntervalMs) return;
  p.lastFireAt = now;
  ammoSlot.mag -= 1;
  p.combatLocked = true;
  p.spawnReady = false;
  send(p, { t: "ammo_sync", wpnId: w.id, mag: ammoSlot.mag, res: ammoSlot.res });

  // Origine sécurisée (supporte debout 1.40 / accroupi 0.94 / allongé 0.48)
  const px = p.x || 0, py = (p.y || 0) + (p.prone ? 0.48 : p.crouch ? 0.94 : 1.40), pz = p.z || 0;
  let ro = { x: +m.ox, y: +m.oy, z: +m.oz };
  if (!Number.isFinite(ro.x) || !Number.isFinite(ro.y) || !Number.isFinite(ro.z) ||
      Math.hypot(ro.x - px, ro.y - py, ro.z - pz) > 3.2) {
    ro = { x: px, y: py, z: pz };
  }

  const baseDir = normalizeVec(+m.dx, +m.dy, +m.dz);
  if (!baseDir) return;
  const charge = clamp(+m.charge || 0, 0, 1);

  // Alerte les oiseaux proches du coup de feu
  r.birds.alertNoise(ro.x, ro.y, ro.z, w.loudness || 35, "shot", 1.1);

  serverMetrics.totalShotsValidated++;

  // Base ortonormée pour dispersion déterministe des plombs (ex: fusil à pompe)
  const upRef = Math.abs(baseDir.y) > 0.95 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const right = normalizeVec(
    baseDir.y * upRef.z - baseDir.z * upRef.y,
    baseDir.z * upRef.x - baseDir.x * upRef.z,
    baseDir.x * upRef.y - baseDir.y * upRef.x
  ) || { x: 1, y: 0, z: 0 };
  const up = {
    x: right.y * baseDir.z - right.z * baseDir.y,
    y: right.z * baseDir.x - right.x * baseDir.z,
    z: right.x * baseDir.y - right.y * baseDir.x
  };

  const spread = m.ads ? w.spreadAds : w.spreadHip;
  const rng = seededRand(((+m.seed) || (now & 0xffffff)) >>> 0);
  const pellets = w.pellets || 1;
  const traceDirs = [];

  for (let i = 0; i < pellets; i++) {
    let rd = baseDir;
    if (pellets > 1 || spread > 0) {
      const sx = (rng() * 2 - 1) * spread;
      const sy = (rng() * 2 - 1) * spread;
      rd = normalizeVec(
        baseDir.x + right.x * sx + up.x * sy,
        baseDir.y + right.y * sx + up.y * sy,
        baseDir.z + right.z * sx + up.z * sy
      ) || baseDir;
    }

    // 1. Raycast Rapier autoritaire sur le monde + props destructibles
    const wHit = r.phys.raycast(ro, rd, w.range);
    const maxD = wHit ? wHit.dist : w.range;

    // 2. Raycast autoritaire sur les oiseaux vivants
    const bHit = r.birds.raycastBullet(ro, rd, maxD);

    // 3. Raycast autoritaire sur les joueurs ennemis (3 sphères : tête, torse, jambes)
    let pHit = null;
    if (r.pvp) {
      const limit = bHit ? Math.min(maxD, bHit.dist) : maxD;
      for (const rp of r.players.values()) {
        if (rp.id === p.id || !rp.alive) continue;
        const headH = rp.prone ? 0.42 : rp.crouch ? 1.15 : 1.62;
        const bodyH = rp.prone ? 0.28 : rp.crouch ? 0.72 : 1.05;
        const hD = raySphere(ro, rd, rp.x, rp.y + headH, rp.z, 0.36, limit + 0.15);
        if (hD > 0 && (!pHit || hD < pHit.dist)) {
          pHit = { rp, dist: hD, hs: true, mult: w.hs || 1.7 };
          continue;
        }
        const cD = raySphere(ro, rd, rp.x, rp.y + bodyH, rp.z, 0.52, limit + 0.15);
        if (cD > 0 && (!pHit || cD < pHit.dist)) {
          pHit = { rp, dist: cD, hs: false, mult: 1.0 };
          continue;
        }
        if (!rp.prone) {
          const lD = raySphere(ro, rd, rp.x, rp.y + 0.45, rp.z, 0.46, limit + 0.15);
          if (lD > 0 && (!pHit || lD < pHit.dist)) {
            pHit = { rp, dist: lD, hs: false, mult: 0.85 };
          }
        }
      }
    }

    // Résout la collision la plus proche : Joueur > Oiseau > Monde/Prop
    if (pHit) {
      let falloff = 1.0;
      if (w.falloffStart !== undefined && w.falloffEnd !== undefined && pHit.dist > w.falloffStart) {
        const minM = w.minDmgMult ?? 0.2;
        if (pHit.dist >= w.falloffEnd) falloff = minM;
        else falloff = 1 - (1 - minM) * ((pHit.dist - w.falloffStart) / Math.max(0.01, w.falloffEnd - w.falloffStart));
      }
      const dmg = Math.max(1, Math.round(w.dmg * pHit.mult * falloff));
      applyServerPlayerDamage(r, p, pHit.rp, dmg, pHit.hs, w.id, p.x, p.z);
      traceDirs.push([rd.x, rd.y, rd.z, Math.round(pHit.dist * 100) / 100]);
    } else if (bHit) {
      const dmg = Math.round(w.dmg * (1 + charge * 1.4));
      const bEv = r.birds.damageBird(bHit.bird, dmg, rd, p.id, w.id);
      if (bEv?.t === "bird_kill") {
        p.birdKills = (p.birdKills || 0) + 1;
        p.score = (p.score || 0) + (bEv.score || 50);
      }
      traceDirs.push([rd.x, rd.y, rd.z, Math.round(bHit.dist * 100) / 100]);
    } else if (wHit) {
      r.phys.applyImpact(wHit, w, rd, p.id, charge);
      // Cad Slop : mini-onde de choc locale à l'impact !
      if (w.blastRadius > 0 && w.id === "cadslop") {
        r.birds.alertNoise(wHit.point.x, wHit.point.y, wHit.point.z, 26, "shot", 1.25);
      }
      traceDirs.push([rd.x, rd.y, rd.z, Math.round(wHit.dist * 100) / 100]);
    } else {
      traceDirs.push([rd.x, rd.y, rd.z, w.range]);
    }
  }

  // Diffuse l'animation & traceurs visuels de tir à tous les AUTRES joueurs
  broadcast(r, {
    t: "player_fire",
    id: p.id,
    wpn: w.idx,
    ox: ro.x, oy: ro.y, oz: ro.z,
    dx: baseDir.x, dy: baseDir.y, dz: baseDir.z,
    charge,
    dists: traceDirs.slice(0, 4).map((d) => d[3])
  }, p.id);
}

// Hache Viking (mêlée & lancer autoritaires)
function handleAxeAction(r, p, m) {
  if (!p.alive) return;
  const w = CFG.getWeapon("axe");
  const px = p.x || 0, py = (p.y || 0) + 1.35, pz = p.z || 0;
  const ro = { x: px, y: py, z: pz };
  const rd = normalizeVec(+m.dx, +m.dy, +m.dz);
  if (!rd) return;

  if (m.mode === "throw") {
    const now = Date.now();
    if (p.lastAxeThrowAt && now - p.lastAxeThrowAt < w.throwCooldownSec * 850) return;
    p.lastAxeThrowAt = now;
    const range = w.throwRange || 48;
    const wHit = r.phys.raycast(ro, rd, range);
    const maxD = wHit ? wHit.dist : range;
    const bHit = r.birds.raycastBullet(ro, rd, maxD);
    if (r.pvp) {
      for (const rp of r.players.values()) {
        if (rp.id === p.id || !rp.alive) continue;
        const hD = raySphere(ro, rd, rp.x, rp.y + 1.55, rp.z, 0.52, maxD + 0.3);
        const cD = raySphere(ro, rd, rp.x, rp.y + 1.0, rp.z, 0.72, maxD + 0.3);
        if (hD > 0 || cD > 0) {
          const hs = hD > 0;
          applyServerPlayerDamage(r, p, rp, hs ? Math.round(w.throwDmg * 1.45) : w.throwDmg, hs, "axe", p.x, p.z);
          return;
        }
      }
    }
    if (bHit) {
      const bEv = r.birds.damageBird(bHit.bird, w.throwDmg, rd, p.id, "axe");
      if (bEv?.t === "bird_kill") {
        p.birdKills = (p.birdKills || 0) + 1;
        p.score = (p.score || 0) + (bEv.score || 50);
      }
    } else if (wHit) {
      r.phys.applyImpact(wHit, { ...w, structDmg: 220, impulse: 24 }, rd, p.id, 0.7);
    }
  } else {
    // Mêlée
    const range = w.range || 4.8;
    const wHit = r.phys.raycast(ro, rd, range);
    const bHit = r.birds.raycastBullet(ro, rd, wHit ? wHit.dist : range);
    if (r.pvp) {
      for (const rp of r.players.values()) {
        if (rp.id === p.id || !rp.alive) continue;
        const hD = raySphere(ro, rd, rp.x, rp.y + 1.5, rp.z, 0.65, range);
        const cD = raySphere(ro, rd, rp.x, rp.y + 0.95, rp.z, 0.9, range);
        if (hD > 0 || cD > 0) {
          applyServerPlayerDamage(r, p, rp, hD > 0 ? Math.round(w.dmg * 1.4) : w.dmg, hD > 0, "axe", p.x, p.z);
          return;
        }
      }
    }
    if (bHit) {
      const bEv = r.birds.damageBird(bHit.bird, w.dmg, rd, p.id, "axe");
      if (bEv?.t === "bird_kill") {
        p.birdKills = (p.birdKills || 0) + 1;
        p.score = (p.score || 0) + (bEv.score || 50);
      }
    } else if (wHit) {
      r.phys.applyImpact(wHit, w, rd, p.id, 0);
    }
  }
}

function onMsg(p, m) {
  if (!m || !m.t) return;
  if (m.t === "ping") return send(p, { t: "pong", ts: m.ts || 0, srv: Date.now() });

  if (m.t === "reconnect" && m.token) {
    const saved = reconnectSessions.get(String(m.token));
    if (saved && rooms.has(saved.roomCode)) {
      clearTimeout(saved.expireTimer);
      reconnectSessions.delete(String(m.token));
      const old = saved.player;
      clients.delete(p.id);
      old.sock = p.sock;
      old.connected = true;
      p.reboundTo = old;
      clients.set(old.id, old);
      serverMetrics.totalReconnects++;
      const r = rooms.get(saved.roomCode);
      send(old, { t: "reconnected", id: old.id, token: old.token, code: r.code, round: r.round });
      sendRoomState(r);
      sendWorldSync(old, r);
      broadcast(r, { t: "player_reconnect", id: old.id, name: old.name }, old.id);
      return;
    }
    return send(p, { t: "error", msg: "Session expirée" });
  }

  if (m.t === "hello") {
    if (m.name) p.name = String(m.name).slice(0, 18);
    if (["pc", "phone", "tablet"].includes(m.device)) p.device = m.device;
    if (p.roomCode && rooms.has(p.roomCode)) sendRoomState(rooms.get(p.roomCode));
  } else if (m.t === "list_rooms") {
    send(p, {
      t: "rooms",
      rooms: [...rooms.values()].map((r) => ({ code: r.code, name: r.name, pvp: r.pvp, count: r.players.size, round: r.round }))
    });
  } else if (m.t === "create_room") {
    leaveRoom(p, false);
    createRoom(p, m.name, m.pvp);
  } else if (m.t === "join_room") {
    const r = rooms.get(String(m.code || "").toUpperCase());
    if (!r) return send(p, { t: "error", msg: "Partie introuvable" });
    leaveRoom(p, false);
    r.players.set(p.id, p);
    resetPlayerForRoom(p, r.code);
    sendRoomState(r);
    sendWorldSync(p, r);
  } else if (m.t === "leave_room") {
    leaveRoom(p, false);
    send(p, { t: "left" });
  } else if (p.roomCode && rooms.has(p.roomCode)) {
    const r = rooms.get(p.roomCode);

    if (m.t === "set_pvp" && r.hostId === p.id) {
      r.pvp = !!m.pvp;
      sendRoomState(r);
    } else if (m.t === "start_game" && r.hostId === p.id) {
      r.round = 1;
      r.roundEnd = Date.now() + CFG.PHYSICS.ROUND_DURATION_SEC * 1000;
      r.phys.reset();
      r.birds.reset();
      for (const pl of r.players.values()) resetPlayerForRoom(pl, r.code);
      broadcast(r, { t: "game_start", code: r.code, pvp: r.pvp, round: r.round, timeLeft: CFG.PHYSICS.ROUND_DURATION_SEC });
      sendRoomState(r);
      for (const pl of r.players.values()) sendWorldSync(pl, r);
    } else if (m.t === "state") {
      const sSeq = +m.seq || 0;
      if (sSeq && p.seq && sSeq < p.seq) return; // Anti-rollback
      Object.assign(p, {
        seq: sSeq || p.seq || 0,
        x: clamp(+m.x || 0, -CFG.PHYSICS.MAX_ARENA_R, CFG.PHYSICS.MAX_ARENA_R),
        y: clamp(+m.y || 0, -2, CFG.PHYSICS.MAX_PLAYER_Y),
        z: clamp(+m.z || 0, -CFG.PHYSICS.MAX_ARENA_R, CFG.PHYSICS.MAX_ARENA_R),
        yaw: +m.yaw || 0,
        pitch: clamp(+m.pitch || 0, -1.2, 1.2),
        speed: clamp(+m.speed || 0, 0, 25),
        wpn: clamp(+m.wpn || 0, 0, CFG.WEAPONS.length - 1),
        crouch: !!m.crouch,
        prone: !!m.prone,
        sprint: !!m.sprint && !m.prone,
        reloading: !!m.reloading,
        grappling: !!m.grappling,
        gp: Array.isArray(m.gp) ? m.gp.slice(0, 3) : null
      });
      if (r.players.size >= 2) {
        broadcast(r, {
          t: "pstate", id: p.id, seq: p.seq || 0, name: p.name, device: p.device,
          x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3),
          yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3),
          speed: +p.speed.toFixed(2), wpn: p.wpn, wpnId: CFG.getWeapon(p.wpn).id, activeSlot: p.activeSlot || 0, hp: p.hp,
          kills: p.kills, deaths: p.deaths, score: p.score || 0, birds: p.birdKills || 0,
          crouch: p.crouch, prone: p.prone, sprint: p.sprint, reloading: p.reloading, grappling: p.grappling, gp: p.gp, alive: p.alive
        }, p.id);
      }
    } else if (m.t === "fire_req") {
      handleAuthoritativeFire(r, p, m);
    } else if (m.t === "axe_req") {
      handleAxeAction(r, p, m);
    } else if (m.t === "grenade_req") {
      const now = Date.now();
      if (!p.alive || (p.lastGrenadeAt && now - p.lastGrenadeAt < CFG.GRENADE.cooldownSec * 900)) return;
      const rd = normalizeVec(+m.dx, +m.dy, +m.dz);
      if (!rd) return;
      p.lastGrenadeAt = now;
      r.phys.throwGrenade({ x: p.x, y: p.y + 1.35, z: p.z }, rd, p.id);
    } else if (m.t === "bird_pickup_req") {
      const ev = r.birds.tryPickup(p);
      if (ev) {
        p.hp = Math.min(100, p.hp + (ev.heal || 0));
        p.score = (p.score || 0) + (ev.score || 0);
        send(p, { t: "self_heal", hp: p.hp, score: p.score, reason: ev.name });
      }
    } else if (m.t === "set_loadout") {
      const validIds = CFG.WEAPONS.map((w) => w.id);
      const slots = Array.isArray(m.slots) ? m.slots.slice(0, 2).filter((id) => validIds.includes(id)) : [];
      if (slots.length === 2 && slots[0] !== slots[1]) {
        const canFresh = p.spawnReady || !p.combatLocked || !p.alive;
        p.loadout = slots;
        p.activeSlot = m.activeSlot === 1 ? 1 : 0;
        if (canFresh) {
          for (const wid of slots) {
            const w = CFG.getWeapon(wid);
            p.ammo[wid] = { mag: w.mag, res: w.reserve };
          }
          p.spawnReady = false;
        }
        const wid = slots[p.activeSlot];
        p.wpn = CFG.getWeapon(wid).idx;
        p.reloadingUntil = 0; p.reloadWpnId = null; p.reloading = false;
        const ammoSnap = {};
        for (const id of slots) ammoSnap[id] = p.ammo[id];
        send(p, { t: "loadout_ack", loadout: slots, slots, activeSlot: p.activeSlot, wpnId: wid, ammo: ammoSnap });
        broadcast(r, { t: "player_switch", id: p.id, wpn: p.wpn, wpnId: wid, activeSlot: p.activeSlot }, p.id);
      } else {
        send(p, { t: "error", msg: "Sélection d'armes invalide (2 armes distinctes requises)." });
      }
    } else if (m.t === "switch_wpn") {
      p.activeSlot = m.slot === 1 ? 1 : 0;
      p.reloadingUntil = 0; p.reloadWpnId = null; p.reloading = false;
      const wid = Array.isArray(p.loadout) && p.loadout[p.activeSlot] ? p.loadout[p.activeSlot] : CFG.getWeapon(p.wpn).id;
      p.wpn = CFG.getWeapon(wid).idx;
      const a = p.ammo[wid];
      if (a) send(p, { t: "ammo_sync", wpnId: wid, mag: a.mag, res: a.res, activeSlot: p.activeSlot });
      broadcast(r, { t: "player_switch", id: p.id, wpn: p.wpn, wpnId: wid, activeSlot: p.activeSlot, slot: p.activeSlot }, p.id);
    } else if (m.t === "reload") {
      const w = CFG.getWeapon(p.wpn);
      const a = w ? p.ammo[w.id] : null;
      if (!w || !a || a.mag >= w.mag || a.res <= 0 || (p.reloadingUntil && Date.now() < p.reloadingUntil)) return;
      p.reloading = true;
      p.reloadWpnId = w.id;
      const durMs = Math.round((w.reloadSec || 2.0) * 1000 * 0.94);
      p.reloadingUntil = Date.now() + durMs;
      broadcast(r, { t: "player_reload", id: p.id, wpnId: w.id, dur: w.reloadSec || 2.0 }, p.id);
      setTimeout(() => {
        if (!p.reloadingUntil || p.reloadWpnId !== w.id || Date.now() < p.reloadingUntil - 50) return;
        p.reloadingUntil = 0; p.reloadWpnId = null; p.reloading = false;
        const need = w.mag - a.mag;
        const take = Math.min(need, a.res);
        if (take > 0) { a.mag += take; a.res -= take; }
        send(p, { t: "ammo_sync", wpnId: w.id, mag: a.mag, res: a.res });
      }, durMs + 20);
    } else if (m.t === "rebuild_req" && r.hostId === p.id) {
      r.phys.reset();
      r.birds.reset();
      for (const pl of r.players.values()) sendWorldSync(pl, r);
    } else if (m.t === "fire") {
      if (!p.alive) return;
      const ox = +m.ox, oy = +m.oy, oz = +m.oz;
      const dx = +m.dx, dy = +m.dy, dz = +m.dz;
      if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite)) return;
      const rd = normalizeVec(dx, dy, dz);
      if (!rd) return;
      broadcast(r, {
        t: "player_fire",
        id: p.id,
        wpn: clamp(Math.floor(+m.wpn || 0), 0, CFG.WEAPONS.length - 1),
        ox: +ox.toFixed(3), oy: +oy.toFixed(3), oz: +oz.toFixed(3),
        dx: +rd.x.toFixed(4), dy: +rd.y.toFixed(4), dz: +rd.z.toFixed(4),
        charge: clamp(+m.charge || 0, 0, 1)
      }, p.id);
    } else if (m.t === "hit") {
      if (!r.pvp || !p.alive) {
        serverMetrics.rejectedClientClaims++;
        return;
      }
      const target = r.players.get(String(m.targetId || ""));
      if (!target || !target.alive || target.id === p.id) {
        serverMetrics.rejectedClientClaims++;
        return;
      }
      const rawDmg = +m.dmg;
      if (!Number.isFinite(rawDmg) || rawDmg <= 0) {
        serverMetrics.rejectedClientClaims++;
        return;
      }
      const dist = Math.hypot((target.x || 0) - (p.x || 0), (target.y || 0) - (p.y || 0), (target.z || 0) - (p.z || 0));
      if (dist > 195) {
        serverMetrics.rejectedClientClaims++;
        return;
      }
      const dmg = clamp(Math.round(rawDmg), 1, 240);
      const wpnId = m.wpn !== undefined ? CFG.getWeapon(m.wpn).id : CFG.getWeapon(p.wpn).id;
      serverMetrics.totalShotsValidated++;
      applyServerPlayerDamage(r, p, target, dmg, !!m.hs, wpnId, p.x, p.z);
    } else if (m.t === "destr") {
      const ox = +m.ox, oy = +m.oy, oz = +m.oz;
      const dx = +m.dx, dy = +m.dy, dz = +m.dz;
      if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite)) return;
      const rd = normalizeVec(dx, dy, dz);
      if (!rd) return;
      broadcast(r, {
        t: "player_destr",
        id: p.id,
        ox: +ox.toFixed(3), oy: +oy.toFixed(3), oz: +oz.toFixed(3),
        dx: +rd.x.toFixed(4), dy: +rd.y.toFixed(4), dz: +rd.z.toFixed(4),
        wpn: clamp(Math.floor(+m.wpn || 0), 0, CFG.WEAPONS.length - 1),
        charge: clamp(+m.charge || 0, 0, 1)
      }, p.id);
    } else if (m.t === "request_sync") {
      sendWorldSync(p, r);
    }
  }
}

// Serveur HTTP (statiques + API statut/métriques)
const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  res.setHeader("Access-Control-Allow-Origin", "*");
  if (urlPath === "/api/info") {
    res.setHeader("Content-Type", "application/json");
    const roomMetrics = [...rooms.values()].map((r) => ({
      code: r.code,
      players: r.players.size,
      birds: r.birds.birds.size,
      phys: r.phys.getMetrics()
    }));
    return res.end(JSON.stringify({
      ok: true,
      authoritative: true,
      engine: "rapier3d-compat " + (rapierReady ? RAPIER.version() : "loading"),
      ip: lanIp(),
      port: PORT,
      wsUrl: `ws://${lanIp()}:${PORT}/ws`,
      rooms: rooms.size,
      players: clients.size,
      metrics: serverMetrics,
      roomMetrics
    }));
  }
  if (urlPath === "/api/rooms") {
    res.setHeader("Content-Type", "application/json");
    return res.end(JSON.stringify({
      ok: true,
      rooms: [...rooms.values()].map((r) => ({
        code: r.code, name: r.name, pvp: r.pvp, count: r.players.size, round: r.round,
        players: [...r.players.values()].map((p) => ({ id: p.id, name: p.name, device: p.device, kills: p.kills, birds: p.birdKills || 0 }))
      }))
    }));
  }
  const rel = urlPath === "/" ? "LaPorteuse.html" : urlPath.replace(/^\/+/, "");
  const full = path.join(ROOT, rel);
  if (!full.startsWith(ROOT) || !fs.existsSync(full)) { res.statusCode = 404; return res.end("Not found"); }
  const stat = fs.statSync(full);
  const ext = path.extname(full).toLowerCase();
  res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
  res.setHeader("Content-Length", stat.size);
  if (req.method === "HEAD") return res.end();
  fs.createReadStream(full).pipe(res);
});

// Serveur WebSocket RFC 6455 (avec fragmentation, ping/pong, reconnexion)
server.on("upgrade", (req, sock) => {
  const key = req.headers["sec-websocket-key"];
  if (!key) return sock.destroy();
  const accept = crypto.createHash("sha1").update(key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64");
  sock.write("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n");

  const p = {
    id: "p" + (++seq),
    token: genToken(),
    name: "Joueur " + seq,
    device: "pc",
    sock,
    connected: true,
    roomCode: null,
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, wpn: 0,
    hp: 100, alive: true, kills: 0, deaths: 0, score: 0, birdKills: 0,
    ammo: {}, lastFireAt: 0, lastGrenadeAt: 0, lastAxeThrowAt: 0
  };
  for (const w of CFG.WEAPONS) p.ammo[w.id] = { mag: w.mag, res: w.reserve };
  clients.set(p.id, p);

  send(p, {
    t: "welcome",
    id: p.id,
    token: p.token,
    authoritative: true,
    engine: "rapier3d-compat",
    ip: lanIp(),
    port: PORT
  });

  const activePlayer = () => p.reboundTo || p;

  let buf = Buffer.alloc(0);
  let fragChunks = [];
  let fragOp = 0;

  sock.on("data", (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    while (buf.length >= 2) {
      const fin = (buf[0] & 0x80) !== 0;
      const op = buf[0] & 0x0f;
      if (op === 8) { try { sock.end(); } catch {} return; }
      const masked = (buf[1] & 0x80) !== 0;
      let len = buf[1] & 0x7f, off = 2;
      if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
      if (len > 1024 * 1024) { sock.destroy(); return; } // Protection DoS 1 Mo max
      const need = off + (masked ? 4 : 0) + len;
      if (buf.length < need) return;

      let payload = buf.subarray(off + (masked ? 4 : 0), need);
      if (masked) {
        const mask = buf.subarray(off, off + 4);
        const out = Buffer.alloc(len);
        for (let i = 0; i < len; i++) out[i] = payload[i] ^ mask[i & 3];
        payload = out;
      }
      buf = buf.subarray(need);

      if (op === 9) { // Ping -> Pong
        try { sock.write(wsFrame(payload, 0x8a)); } catch {}
        continue;
      }
      if (op === 10) continue; // Pong

      if (op === 1 || op === 0) {
        if (op === 1 && !fin) {
          fragOp = 1;
          fragChunks = [payload];
          continue;
        }
        if (op === 0) {
          fragChunks.push(payload);
          if (!fin) continue;
          payload = Buffer.concat(fragChunks);
          fragChunks = [];
          fragOp = 0;
        }
        try {
          onMsg(activePlayer(), JSON.parse(payload.toString("utf8")));
        } catch {}
      }
    }
  });

  const handleClose = () => {
    const cur = activePlayer();
    if (cur.sock === sock) {
      leaveRoom(cur, true);
      if (!cur.roomCode) clients.delete(cur.id);
    }
  };
  sock.on("close", handleClose);
  sock.on("error", handleClose);
});

// Boucle de simulation autoritaire à pas fixe (Rapier 60 Hz + IA Oiseaux + batch réseau)
let lastLoopAt = Date.now();
function startSimLoop() {
  setInterval(() => {
    const now = Date.now();
    const dt = clamp((now - lastLoopAt) / 1000, 0.001, CFG.PHYSICS.MAX_FRAME_DT);
    lastLoopAt = now;

    for (const r of rooms.values()) {
      // 1. Step physique Rapier autoritaire
      r.phys.step(dt);

      // 2. Step IA / Flocking / Chutes physiques des 7 espèces d'oiseaux
      const playerArr = [...r.players.values()];
      r.birds.step(dt, playerArr);

      // 3. Auto-collecte des oiseaux morts si un joueur marche juste dessus
      for (const pl of playerArr) {
        if (!pl.alive || !pl.connected) continue;
        const pick = r.birds.tryPickup(pl);
        if (pick) {
          pl.hp = Math.min(100, pl.hp + (pick.heal || 0));
          pl.score = (pl.score || 0) + (pick.score || 0);
          send(pl, { t: "self_heal", hp: pl.hp, score: pl.score, reason: pick.name });
        }
      }

      // 4. Vide et regroupe les événements physique + oiseaux (batching réseau)
      const { events: pEvents, collisions } = r.phys.drainEvents();
      const bEvents = r.birds.drainEvents();

      // Applique les effets secondaires d'explosion (dégâts joueurs & oiseaux)
      for (const ev of pEvents) {
        if (ev.t === "explosion") {
          const attacker = ev.by ? r.players.get(ev.by) : null;
          handleExplosionSideEffects(r, ev, attacker);
        }
      }
      // Si des explosions ont généré des morts d'oiseaux supplémentaires, inclut-les dans le batch !
      const extraBirdEvents = r.birds.drainEvents();
      const allEvents = pEvents.concat(bEvents, extraBirdEvents);

      if (allEvents.length || collisions.length) {
        broadcast(r, { t: "ev_batch", ev: allEvents, col: collisions.length ? collisions : undefined });
      }

      // 5. Gestion autoritaire des manches (reset complet carte + props + oiseaux)
      const rem = (r.roundEnd - now) / 1000;
      if (rem <= 0) {
        r.round = (r.round || 1) + 1;
        r.roundEnd = now + CFG.PHYSICS.ROUND_DURATION_SEC * 1000;
        r.lastRoundTick = now;
        r.phys.reset();
        r.birds.reset();
        for (const pl of r.players.values()) {
          pl.hp = 100;
          pl.alive = true;
          for (const w of CFG.WEAPONS) pl.ammo[w.id] = { mag: w.mag, res: w.reserve };
        }
        broadcast(r, { t: "round_reset", round: r.round, timeLeft: CFG.PHYSICS.ROUND_DURATION_SEC });
        sendRoomState(r);
        for (const pl of r.players.values()) sendWorldSync(pl, r);
      } else if (now - (r.lastRoundTick || 0) >= 1000) {
        r.lastRoundTick = now;
        broadcast(r, { t: "round_sync", round: r.round || 1, timeLeft: Math.ceil(rem) });
      }

      // 6. Snapshot delta physique (15 Hz — uniquement les corps réveillés !)
      if (now - r.lastPhysAt >= 1000 / CFG.PHYSICS.PHYS_DELTA_HZ) {
        r.lastPhysAt = now;
        const pDelta = r.phys.getPhysDelta();
        if (pDelta) broadcast(r, pDelta);
      }

      // 7. Snapshot faune/oiseaux (12 Hz)
      if (now - r.lastBirdAt >= 1000 / CFG.PHYSICS.BIRD_SYNC_HZ) {
        r.lastBirdAt = now;
        if (r.birds.birds.size > 0) {
          broadcast(r, r.birds.getSnapshot());
        }
      }

      // 8. Snapshot joueurs (20 Hz)
      if (r.players.size >= 2 && now - r.lastSnapAt >= 1000 / CFG.PHYSICS.SNAPSHOT_HZ) {
        r.lastSnapAt = now;
        broadcast(r, {
          t: "snapshot",
          players: playerArr.map((p) => ({
            id: p.id, seq: p.seq || 0, name: p.name, device: p.device,
            x: +p.x.toFixed(3), y: +p.y.toFixed(3), z: +p.z.toFixed(3),
            yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3),
            speed: +p.speed.toFixed(2), wpn: p.wpn, hp: p.hp,
            kills: p.kills, deaths: p.deaths, score: p.score || 0, birds: p.birdKills || 0,
            crouch: p.crouch, prone: p.prone, reloading: p.reloading, grappling: p.grappling, gp: p.gp, alive: p.alive
          }))
        });
      }
    }
  }, 16);
}

async function boot() {
  await RAPIER.init();
  rapierReady = true;
  startSimLoop();
  server.listen(PORT, "0.0.0.0", () => {
    console.log(`La Porteuse authoritative server (Rapier ${RAPIER.version()}) running: http://${lanIp()}:${PORT}/LaPorteuse.html`);
  });
}

boot().catch((err) => {
  console.error("Failed to initialize Rapier server:", err);
  process.exit(1);
});
