/* ============================================================================
 * LA PORTEUSE — FAUNE & OISEAUX 100 % AUTORITAIRES CÔTÉ SERVEUR (7 ESPÈCES)
 * Espèces : Pigeon, Corbeau, Moineau, Mouette, Aigle, Perroquet, Canard
 * - Flocking Boids (séparation, alignement, cohésion par espèce)
 * - Évitement des obstacles de Valsourd + perchoirs réels sur les toits
 * - Marche, recherche de nourriture, repos, décollage, atterrissage, vol plané
 * - Réactions aux tirs, tirs manqués, proximité des joueurs et explosions
 * - Collisions balles/oiseaux autoritaires, mort, chute physique Rapier & récupération
 * ============================================================================ */
"use strict";

const { VALSOURD_COLLIDERS } = require("../shared/worldData");
const CFG = require("../shared/physicsConfig");
const { valsourdGround } = CFG;

const STATE_CODES = {
  fly_normal: 0,
  fly_fast: 1,
  glide: 2,
  takeoff: 3,
  land: 4,
  perch: 5,
  walk: 6,
  forage: 7,
  flee: 8,
  falling: 9,
  dead_ground: 10,
  picked_up: 11
};

const STATE_NAMES = Object.fromEntries(Object.entries(STATE_CODES).map(([k, v]) => [v, k]));

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function r2(n) { return Math.round(n * 100) / 100; }
function r1(n) { return Math.round(n * 10) / 10; }

// Extrait des perchoirs réels sur les toits des bâtiments de Valsourd
function extractRoofPerches() {
  const perches = [];
  for (const c of VALSOURD_COLLIDERS) {
    if (c.r !== undefined) continue;
    if (c.y1 >= 2.8 && c.y1 <= 12.5 && c.hw >= 1.5 && c.hd >= 1.5) {
      perches.push({ x: c.x, y: c.y1 + 0.08, z: c.z, hw: c.hw * 0.75, hd: c.hd * 0.75 });
    }
  }
  return perches;
}

class ServerBirdsSim {
  constructor(physEngine) {
    this.phys = physEngine;
    this.birds = new Map(); // id -> bird entity
    this.pendingEvents = [];
    this.perches = extractRoofPerches();
    this.seq = 0;
    this.respawnQueue = [];
    this.initFlocks();
  }

  // Peuple Valsourd avec des groupes naturels des 7 espèces
  initFlocks() {
    this.clearAllBodies();
    this.birds.clear();
    this.respawnQueue = [];
    this.seq = 0;

    const layout = [
      // Pigeons : troupeau urbain près de la place centrale
      { sp: "pigeon",  count: 5, cx: -1.5, cz: 20,  state: "forage" },
      { sp: "pigeon",  count: 4, cx: 4.0,  cz: -4,  state: "fly_normal" },
      // Corbeaux : perchés sur les toits / survol haut
      { sp: "crow",    count: 4, cx: -12,  cz: 11,  state: "perch" },
      { sp: "crow",    count: 3, cx: 12,   cz: -25, state: "fly_normal" },
      // Moineaux : petits nuées vives près du sol
      { sp: "sparrow", count: 6, cx: 2.5,  cz: 26,  state: "walk" },
      { sp: "sparrow", count: 5, cx: -4.5, cz: -14, state: "fly_normal" },
      // Mouettes : planent en cercle en altitude
      { sp: "seagull", count: 4, cx: 0,    cz: 0,   state: "glide" },
      // Aigles : 2 majestueux rapaces en vol thermique haut
      { sp: "eagle",   count: 2, cx: 8,    cz: -10, state: "glide" },
      // Perroquets : groupe coloré acrobate
      { sp: "parrot",  count: 4, cx: 13.5, cz: 20,  state: "fly_normal" },
      // Canards : marchent et volent bas autour des rues / fontaine
      { sp: "duck",    count: 4, cx: 0,    cz: 3.5, state: "walk" }
    ];

    for (const grp of layout) {
      for (let i = 0; i < grp.count; i++) {
        this.spawnBird(grp.sp, grp.cx, grp.cz, grp.state, i);
      }
    }
  }

  spawnBird(speciesId, cx = 0, cz = 0, startState = "fly_normal", seedIdx = 0) {
    const sp = CFG.BIRD_SPECIES[speciesId] || CFG.BIRD_SPECIES.pigeon;
    const id = "b_" + (++this.seq);
    const ang = (seedIdx * 1.9 + Math.random() * 1.2) % (Math.PI * 2);
    const rad = 1.5 + Math.random() * 5.5;
    let x = clamp(cx + Math.cos(ang) * rad, -42, 42);
    let z = clamp(cz + Math.sin(ang) * rad, -48, 48);
    let y = sp.altitudeMin + Math.random() * (sp.altitudeMax - sp.altitudeMin);
    let state = startState;
    let perch = null;

    if (state === "perch" && this.perches.length) {
      perch = this.perches[Math.floor(Math.random() * this.perches.length)];
      x = perch.x + (Math.random() - 0.5) * perch.hw * 1.2;
      z = perch.z + (Math.random() - 0.5) * perch.hd * 1.2;
      y = perch.y;
    } else if (state === "walk" || state === "forage") {
      y = valsourdGround(x, z);
    }

    const yaw = Math.random() * Math.PI * 2;
    const bird = {
      id,
      sp: sp.id,
      hp: sp.hp,
      maxHp: sp.hp,
      alive: true,
      state,
      x, y, z,
      vx: Math.sin(yaw) * (state === "fly_normal" || state === "glide" ? sp.speedFly : 0),
      vy: 0,
      vz: Math.cos(yaw) * (state === "fly_normal" || state === "glide" ? sp.speedFly : 0),
      yaw,
      pitch: 0,
      bank: 0,
      flap: Math.random() * Math.PI * 2,
      stateTimer: sp.restMin + Math.random() * (sp.restMax - sp.restMin),
      target: null,
      perch,
      fleeTimer: 0,
      callCooldown: 2 + Math.random() * 7,
      corpseBody: null,
      corpseCol: null,
      corpseLife: 28,
      orbitSign: Math.random() < 0.5 ? 1 : -1,
      orbitRadius: 14 + Math.random() * 18,
      pickedUp: false
    };

    this.birds.set(id, bird);
    return bird;
  }

  clearAllBodies() {
    for (const b of this.birds.values()) {
      this.freeCorpseBody(b);
    }
  }

  freeCorpseBody(b) {
    if (!b) return;
    if (b.corpseCol && this.phys?.world) {
      try { this.phys.world.removeCollider(b.corpseCol, false); } catch {}
      b.corpseCol = null;
    }
    if (b.corpseBody && this.phys?.world) {
      try { this.phys.world.removeRigidBody(b.corpseBody); } catch {}
      b.corpseBody = null;
    }
  }

  // Avance l'IA, le flocking, l'évitement d'obstacles et la physique de chute des oiseaux
  step(dt, players) {
    const birdList = [...this.birds.values()];

    // Respawn progressif pour maintenir la faune vivante
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const rq = this.respawnQueue[i];
      rq.t -= dt;
      if (rq.t <= 0) {
        this.respawnQueue.splice(i, 1);
        const nb = this.spawnBird(rq.sp, (Math.random() - 0.5) * 32, (Math.random() - 0.5) * 38, "fly_normal");
        this.pendingEvents.push({
          t: "bird_spawn",
          bird: this.serializeFull(nb)
        });
      }
    }

    for (let i = 0; i < birdList.length; i++) {
      const b = birdList[i];
      const sp = CFG.BIRD_SPECIES[b.sp];

      // Oiseau mort : géré par le corps rigide Rapier !
      if (!b.alive) {
        this.tickDeadBird(b, dt);
        continue;
      }

      // Réaction naturelle si un joueur vivant s'approche trop près d'un oiseau posé
      if (b.state === "walk" || b.state === "forage" || b.state === "perch") {
        for (const pl of players) {
          if (!pl.alive) continue;
          const d = Math.hypot(pl.x - b.x, pl.y - b.y, pl.z - b.z);
          if (d < sp.fleeDist) {
            this.scareBird(b, pl.x, pl.y, pl.z, 1.0, "proximity");
            break;
          }
        }
      }

      // Cri d'oiseau ambiant (throttlé, léger réseau)
      b.callCooldown -= dt;
      if (b.callCooldown <= 0) {
        b.callCooldown = 7 + Math.random() * 14;
        if (Math.random() < 0.35) {
          this.pendingEvents.push({ t: "bird_call", id: b.id, sp: b.sp, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
        }
      }

      b.stateTimer -= dt;
      if (b.fleeTimer > 0) b.fleeTimer -= dt;

      switch (b.state) {
        case "fly_normal":
        case "fly_fast":
        case "glide":
        case "flee":
          this.tickFlight(b, sp, birdList, dt);
          break;
        case "takeoff":
          this.tickTakeoff(b, sp, dt);
          break;
        case "land":
          this.tickLand(b, sp, dt);
          break;
        case "perch":
          b.vx = b.vy = b.vz = 0;
          b.bank *= 0.85;
          b.pitch *= 0.85;
          if (b.stateTimer <= 0) {
            b.state = "takeoff";
            b.stateTimer = 0.85;
            b.vy = 4.2 + sp.speedFly * 0.25;
            b.vx = Math.sin(b.yaw) * sp.speedFly * 0.45;
            b.vz = Math.cos(b.yaw) * sp.speedFly * 0.45;
          }
          break;
        case "walk":
          this.tickWalk(b, sp, dt);
          break;
        case "forage":
          b.vx *= 0.8;
          b.vz *= 0.8;
          b.vy = 0;
          b.y = valsourdGround(b.x, b.z);
          if (b.stateTimer <= 0) {
            if (Math.random() < 0.45) {
              b.state = "walk";
              b.stateTimer = 2.0 + Math.random() * 3.5;
              b.yaw += (Math.random() - 0.5) * 2.2;
            } else {
              b.state = "takeoff";
              b.stateTimer = 0.8;
              b.vy = 4.8;
              b.vx = Math.sin(b.yaw) * sp.speedFly * 0.5;
              b.vz = Math.cos(b.yaw) * sp.speedFly * 0.5;
            }
          }
          break;
      }

      // Animation des battements d'ailes
      const flapMult = b.state === "flee" || b.state === "fly_fast" ? 1.55
        : b.state === "takeoff" ? 1.8
        : b.state === "glide" ? 0.12
        : b.state === "land" ? 1.15
        : (b.state === "walk" || b.state === "forage" || b.state === "perch") ? 0
        : 1.0;
      b.flap = (b.flap + dt * sp.flapRate * flapMult) % (Math.PI * 2);
    }
  }

  tickFlight(b, sp, birdList, dt) {
    // 1. Boids flocking (même espèce uniquement)
    let sepX = 0, sepY = 0, sepZ = 0;
    let aliX = 0, aliY = 0, aliZ = 0;
    let cohX = 0, cohY = 0, cohZ = 0;
    let neighbors = 0;

    for (let j = 0; j < birdList.length; j++) {
      const o = birdList[j];
      if (o === b || !o.alive || o.sp !== b.sp) continue;
      if (o.state === "perch" || o.state === "walk" || o.state === "forage") continue;
      const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 0.01 && d < sp.flockRadius) {
        if (d < 2.8) {
          const push = (2.8 - d) / 2.8;
          sepX += (dx / d) * push;
          sepY += (dy / d) * push * 0.6;
          sepZ += (dz / d) * push;
        }
        aliX += o.vx; aliY += o.vy; aliZ += o.vz;
        cohX += o.x;  cohY += o.y;  cohZ += o.z;
        neighbors++;
      }
    }

    let ax = 0, ay = 0, az = 0;
    if (neighbors > 0) {
      ax += sepX * 6.5 + ((aliX / neighbors) - b.vx) * 0.65 + ((cohX / neighbors) - b.x) * 0.35;
      ay += sepY * 4.5 + ((aliY / neighbors) - b.vy) * 0.55 + ((cohY / neighbors) - b.y) * 0.25;
      az += sepZ * 6.5 + ((aliZ / neighbors) - b.vz) * 0.65 + ((cohZ / neighbors) - b.z) * 0.35;
    }

    // 2. Comportement orbital / exploration spécifique à l'espèce
    const distOrigin = Math.hypot(b.x, b.z);
    if (sp.behavior === "thermal_soarer" || sp.behavior === "coastal_glider") {
      // Cercles majestueux au-dessus de Valsourd
      const tangX = -b.z * b.orbitSign / Math.max(1, distOrigin);
      const tangZ = b.x * b.orbitSign / Math.max(1, distOrigin);
      ax += tangX * 4.2 + ((b.orbitRadius - distOrigin) * (b.x / Math.max(1, distOrigin))) * 0.4;
      az += tangZ * 4.2 + ((b.orbitRadius - distOrigin) * (b.z / Math.max(1, distOrigin))) * 0.4;
    } else if (distOrigin > 44) {
      // Ramène doucement vers le village
      ax -= (b.x / distOrigin) * 9.0;
      az -= (b.z / distOrigin) * 9.0;
    } else {
      // Légère dérive organique
      ax += Math.sin(b.flap * 0.4 + b.orbitSign * 2) * 1.4;
      az += Math.cos(b.flap * 0.35) * 1.4;
    }

    // 3. Maintien de l'altitude préférée
    const prefAlt = (sp.altitudeMin + sp.altitudeMax) * 0.5;
    if (b.y < sp.altitudeMin) ay += (sp.altitudeMin - b.y) * 4.0;
    else if (b.y > sp.altitudeMax) ay -= (b.y - sp.altitudeMax) * 3.5;
    else ay += (prefAlt - b.y) * 0.28;

    // 4. Évitement des obstacles (bâtiments de Valsourd)
    const lookX = b.x + b.vx * 0.75;
    const lookZ = b.z + b.vz * 0.75;
    for (let k = 0; k < VALSOURD_COLLIDERS.length; k++) {
      const c = VALSOURD_COLLIDERS[k];
      if (b.y > c.y1 + 1.2 || b.y < c.y0 - 0.5) continue;
      const rad = c.r !== undefined ? c.r : Math.max(c.hw, c.hd);
      if (rad < 1.2) continue;
      const dx = lookX - c.x, dz = lookZ - c.z;
      const d = Math.hypot(dx, dz);
      if (d < rad + 2.2) {
        const push = (rad + 2.2 - d) / (rad + 2.2);
        ax += (dx / Math.max(0.1, d)) * push * 20;
        az += (dz / Math.max(0.1, d)) * push * 20;
        ay += push * 9.0;
      }
    }

    // 5. Intégration vitesse & orientation
    const targetSpeed = (b.state === "flee" || b.state === "fly_fast") ? sp.speedFast : sp.speedFly;
    b.vx += ax * dt;
    b.vy += ay * dt;
    b.vz += az * dt;

    const spd = Math.hypot(b.vx, b.vy, b.vz) || 0.01;
    const smoothSpd = spd + (targetSpeed - spd) * Math.min(1, dt * 3.5);
    b.vx = (b.vx / spd) * smoothSpd;
    b.vy = clamp((b.vy / spd) * smoothSpd, -targetSpeed * 0.6, targetSpeed * 0.6);
    b.vz = (b.vz / spd) * smoothSpd;

    b.x += b.vx * dt;
    b.y = Math.max(valsourdGround(b.x, b.z) + 1.2, b.y + b.vy * dt);
    b.z += b.vz * dt;

    const hSpd = Math.hypot(b.vx, b.vz) || 0.01;
    const targetYaw = Math.atan2(b.vx, b.vz);
    let dyaw = targetYaw - b.yaw;
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    b.yaw += dyaw * Math.min(1, dt * 6.0);
    b.pitch = clamp(-Math.atan2(b.vy, hSpd), -0.65, 0.65);
    b.bank = clamp(-dyaw * 1.4, -0.75, 0.75);

    // Transitions d'état naturelles
    if (b.state === "flee" && b.fleeTimer <= 0) {
      b.state = (sp.behavior === "thermal_soarer" || sp.behavior === "coastal_glider") ? "glide" : "fly_normal";
      b.stateTimer = 4 + Math.random() * 6;
    } else if (b.stateTimer <= 0 && b.fleeTimer <= 0) {
      const r = Math.random();
      if (r < sp.perchChance && this.perches.length) {
        const p = this.perches[Math.floor(Math.random() * this.perches.length)];
        b.target = {
          kind: "perch",
          x: p.x + (Math.random() - 0.5) * p.hw * 1.1,
          y: p.y,
          z: p.z + (Math.random() - 0.5) * p.hd * 1.1
        };
        b.state = "land";
        b.stateTimer = 6.0;
      } else if (r < sp.perchChance + sp.walkChance) {
        const gx = clamp((Math.random() - 0.5) * 32, -20, 20);
        const gz = clamp((Math.random() - 0.5) * 52, -32, 34);
        b.target = { kind: "ground", x: gx, y: valsourdGround(gx, gz), z: gz };
        b.state = "land";
        b.stateTimer = 6.0;
      } else if (sp.behavior === "thermal_soarer" || sp.behavior === "coastal_glider") {
        b.state = b.state === "glide" ? "fly_normal" : "glide";
        b.stateTimer = 5 + Math.random() * 6;
      } else {
        b.state = Math.random() < 0.25 ? "fly_fast" : "fly_normal";
        b.stateTimer = 3.5 + Math.random() * 5.0;
      }
    }
  }

  tickTakeoff(b, sp, dt) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.vy += 2.2 * dt;
    b.pitch = -0.45;
    b.bank *= 0.85;
    if (b.stateTimer <= 0 || b.y >= sp.altitudeMin + 1.5) {
      b.state = b.fleeTimer > 0 ? "flee" : "fly_normal";
      b.stateTimer = 4 + Math.random() * 6;
    }
  }

  tickLand(b, sp, dt) {
    if (!b.target) { b.state = "fly_normal"; return; }
    const dx = b.target.x - b.x, dy = b.target.y - b.y, dz = b.target.z - b.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.75 || b.stateTimer <= 0) {
      if (dist < 1.8) {
        b.x = b.target.x; b.y = b.target.y; b.z = b.target.z;
        b.vx = b.vy = b.vz = 0;
        b.pitch = 0; b.bank = 0;
        b.state = b.target.kind === "perch" ? "perch" : (Math.random() < 0.5 ? "forage" : "walk");
        b.stateTimer = sp.restMin + Math.random() * (sp.restMax - sp.restMin);
      } else {
        b.state = "fly_normal";
        b.stateTimer = 4.0;
      }
      b.target = null;
      return;
    }
    const spd = Math.min(sp.speedFly * 0.85, Math.max(2.6, dist * 1.4));
    b.vx = (dx / dist) * spd;
    b.vy = (dy / dist) * spd;
    b.vz = (dz / dist) * spd;
    b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    b.yaw = Math.atan2(b.vx, b.vz);
    b.pitch = clamp(-Math.atan2(b.vy, Math.hypot(b.vx, b.vz) || 0.1), -0.5, 0.5);
    b.bank *= 0.9;
  }

  tickWalk(b, sp, dt) {
    const nx = b.x + Math.sin(b.yaw) * sp.speedWalk * dt;
    const nz = b.z + Math.cos(b.yaw) * sp.speedWalk * dt;
    // Évite les obstacles & limites de la rue
    let blocked = Math.abs(nx) > 22 || Math.abs(nz) > 40;
    if (!blocked) {
      for (let k = 0; k < VALSOURD_COLLIDERS.length; k++) {
        const c = VALSOURD_COLLIDERS[k];
        if (b.y > c.y1) continue;
        const rad = c.r !== undefined ? c.r : Math.max(c.hw, c.hd);
        if (Math.hypot(nx - c.x, nz - c.z) < rad + 0.45) { blocked = true; break; }
      }
    }
    if (blocked) {
      b.yaw += Math.PI * (0.65 + Math.random() * 0.7);
    } else {
      b.x = nx; b.z = nz;
    }
    b.y = valsourdGround(b.x, b.z);
    b.vx = Math.sin(b.yaw) * sp.speedWalk;
    b.vz = Math.cos(b.yaw) * sp.speedWalk;
    b.vy = 0;
    b.pitch = 0; b.bank = 0;

    if (b.stateTimer <= 0) {
      const r = Math.random();
      if (r < 0.45) { b.state = "forage"; b.stateTimer = 2.0 + Math.random() * 3.0; }
      else if (r < 0.75) { b.yaw += (Math.random() - 0.5) * 2.0; b.stateTimer = 2.0 + Math.random() * 3.5; }
      else {
        b.state = "takeoff"; b.stateTimer = 0.8;
        b.vy = 4.6;
        b.vx = Math.sin(b.yaw) * sp.speedFly * 0.45;
        b.vz = Math.cos(b.yaw) * sp.speedFly * 0.45;
      }
    }
  }

  // Fait fuir un oiseau loin d'une menace (tir, joueur proche, explosion)
  scareBird(b, tx, ty, tz, intensity = 1.0, reason = "shot") {
    if (!b.alive) return;
    const sp = CFG.BIRD_SPECIES[b.sp];
    const dx = b.x - tx, dz = b.z - tz;
    const len = Math.hypot(dx, dz) || 1;
    const wasGrounded = (b.state === "walk" || b.state === "forage" || b.state === "perch");
    b.yaw = Math.atan2(dx / len, dz / len) + (Math.random() - 0.5) * 0.45;
    b.fleeTimer = Math.max(b.fleeTimer, (3.2 + Math.random() * 2.4) * intensity);
    if (wasGrounded) {
      b.state = "takeoff";
      b.stateTimer = 0.75;
      b.vy = 6.2 + intensity * 2.5;
      b.vx = Math.sin(b.yaw) * sp.speedFast * 0.6;
      b.vz = Math.cos(b.yaw) * sp.speedFast * 0.6;
      this.pendingEvents.push({ t: "bird_scare", id: b.id, sp: b.sp, reason, x: r1(b.x), y: r1(b.y), z: r1(b.z) });
    } else {
      b.state = "flee";
      b.vx = Math.sin(b.yaw) * sp.speedFast;
      b.vy = Math.max(b.vy, 3.2 * intensity);
      b.vz = Math.cos(b.yaw) * sp.speedFast;
    }
  }

  // Alerte tous les oiseaux à portée auditive d'un tir ou d'une explosion
  alertNoise(x, y, z, radius, reason = "shot", intensity = 1.0) {
    let scared = 0;
    for (const b of this.birds.values()) {
      if (!b.alive) continue;
      const sp = CFG.BIRD_SPECIES[b.sp];
      const effR = Math.max(radius, sp.hearingRadius * (reason === "explosion" ? 1.8 : 0.9));
      const d = Math.hypot(b.x - x, b.y - y, b.z - z);
      if (d <= effR) {
        this.scareBird(b, x, y, z, intensity, reason);
        scared++;
      }
    }
    return scared;
  }

  // Test raycast balle vs hitboxes autoritaires de tous les oiseaux vivants
  raycastBullet(ro, rd, maxDist) {
    const len = Math.hypot(rd.x, rd.y, rd.z) || 1;
    const dx = rd.x / len, dy = rd.y / len, dz = rd.z / len;
    let best = null;

    for (const b of this.birds.values()) {
      if (!b.alive) continue;
      const sp = CFG.BIRD_SPECIES[b.sp];
      const cy = b.y + sp.size * 0.16;
      const ocx = ro.x - b.x, ocy = ro.y - cy, ocz = ro.z - b.z;
      const proj = ocx * dx + ocy * dy + ocz * dz;
      const c = ocx * ocx + ocy * ocy + ocz * ocz - sp.hitboxRadius * sp.hitboxRadius;
      const disc = proj * proj - c;
      if (disc < 0) continue;
      const t = -proj - Math.sqrt(disc);
      if (t > 0.15 && t < maxDist && (!best || t < best.dist)) {
        best = { bird: b, dist: t, point: { x: ro.x + dx * t, y: ro.y + dy * t, z: ro.z + dz * t } };
      }
    }
    return best;
  }

  // Applique les dégâts autoritaires à un oiseau touché
  damageBird(bird, dmg, dir, attackerId, weaponId = "gun") {
    if (!bird || !bird.alive) return null;
    const sp = CFG.BIRD_SPECIES[bird.sp];
    bird.hp = Math.max(0, bird.hp - Math.round(dmg));
    if (bird.hp <= 0) {
      return this.killBird(bird, dir, attackerId, weaponId);
    }
    // Blessé : fuit aussitôt en panique
    this.scareBird(bird, bird.x - (dir.x || 0) * 5, bird.y, bird.z - (dir.z || 0) * 5, 1.5, "hit");
    const ev = { t: "bird_hit", id: bird.id, sp: bird.sp, by: attackerId, hp: bird.hp, maxHp: bird.maxHp, x: r2(bird.x), y: r2(bird.y), z: r2(bird.z) };
    this.pendingEvents.push(ev);
    return ev;
  }

  // Tue un oiseau et crée son corps rigide Rapier pour une chute physique réaliste !
  killBird(bird, dir, attackerId, weaponId = "gun") {
    if (!bird || !bird.alive) return null;
    bird.alive = false;
    bird.hp = 0;
    bird.state = "falling";
    const sp = CFG.BIRD_SPECIES[bird.sp];

    if (this.phys?.RAPIER && this.phys?.world) {
      const R = this.phys.RAPIER;
      const rb = this.phys.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(bird.x, Math.max(valsourdGround(bird.x, bird.z) + 0.25, bird.y), bird.z)
          .setLinearDamping(1.6)
          .setAngularDamping(2.4)
          .setCanSleep(true)
      );
      const col = this.phys.world.createCollider(
        R.ColliderDesc.ball(Math.max(0.14, sp.hitboxRadius * 0.55))
          .setMass(sp.mass)
          .setFriction(0.95)
          .setRestitution(0.12)
          .setCollisionGroups((0x0008 << 16) | 0x0003), // collide avec sol & props
        rb
      );
      rb.setLinvel({
        x: (bird.vx || 0) * 0.5 + (dir.x || 0) * 6.5,
        y: Math.max(1.2, (bird.vy || 0) * 0.35 + 2.2),
        z: (bird.vz || 0) * 0.5 + (dir.z || 0) * 6.5
      }, true);
      rb.setAngvel({ x: (Math.random() - 0.5) * 14, y: (Math.random() - 0.5) * 10, z: (Math.random() - 0.5) * 14 }, true);
      bird.corpseBody = rb;
      bird.corpseCol = col;
    }

    const ev = {
      t: "bird_kill",
      id: bird.id,
      sp: bird.sp,
      name: sp.name,
      by: attackerId,
      wpn: weaponId,
      score: sp.score,
      x: r2(bird.x), y: r2(bird.y), z: r2(bird.z)
    };
    this.pendingEvents.push(ev);
    return ev;
  }

  // Explosion autoritaire : tue les oiseaux proches, fait fuir les autres
  applyExplosion(center, radius, maxDmg, attackerId) {
    const killed = [];
    for (const b of this.birds.values()) {
      if (!b.alive) continue;
      const dx = b.x - center.x, dy = b.y - center.y, dz = b.z - center.z;
      const d = Math.hypot(dx, dy, dz);
      if (d <= radius) {
        const k = 1 - d / radius;
        const dmg = Math.round(maxDmg * k);
        const inv = 1 / Math.max(0.2, d);
        const ev = this.damageBird(b, dmg, { x: dx * inv, y: 0.6, z: dz * inv }, attackerId, "explosion");
        if (ev?.t === "bird_kill") killed.push(ev);
      } else if (d <= radius * 4.5) {
        this.scareBird(b, center.x, center.y, center.z, 1.8, "explosion");
      }
    }
    return killed;
  }

  tickDeadBird(b, dt) {
    if (b.pickedUp) return;
    b.corpseLife -= dt;

    if (b.corpseBody) {
      const tr = b.corpseBody.translation();
      const lv = b.corpseBody.linvel();
      b.x = tr.x; b.y = tr.y; b.z = tr.z;
      b.vx = lv.x; b.vy = lv.y; b.vz = lv.z;
      const spd = Math.hypot(lv.x, lv.y, lv.z);
      if (b.state === "falling" && (b.corpseBody.isSleeping() || (b.corpseLife < 27.3 && spd < 0.35))) {
        b.state = "dead_ground";
      }
    } else {
      // Fallback léger si corps absent
      const gy = valsourdGround(b.x, b.z) + 0.14;
      if (b.y > gy) {
        b.vy -= 19.5 * dt;
        b.y = Math.max(gy, b.y + b.vy * dt);
      } else {
        b.state = "dead_ground";
        b.vy = 0;
      }
    }

    if (b.corpseLife <= 0) {
      this.freeCorpseBody(b);
      this.birds.delete(b.id);
      this.respawnQueue.push({ sp: b.sp, t: 3.5 + Math.random() * 4.0 });
    }
  }

  // Permet à un joueur de récupérer un oiseau mort au sol (soin + score)
  tryPickup(player) {
    if (!player?.alive) return null;
    for (const b of this.birds.values()) {
      if (b.alive || b.pickedUp || b.state !== "dead_ground") continue;
      const d = Math.hypot(player.x - b.x, player.y - b.y, player.z - b.z);
      if (d <= 2.4) {
        b.pickedUp = true;
        b.state = "picked_up";
        const sp = CFG.BIRD_SPECIES[b.sp];
        this.freeCorpseBody(b);
        this.birds.delete(b.id);
        this.respawnQueue.push({ sp: b.sp, t: 6.0 + Math.random() * 6.0 });
        const ev = { t: "bird_pickup", id: b.id, sp: b.sp, name: sp.name, by: player.id, byName: player.name, score: Math.round(sp.score * 0.5), heal: sp.heal };
        this.pendingEvents.push(ev);
        return ev;
      }
    }
    return null;
  }

  serializeFull(b) {
    return [b.id, b.sp, STATE_CODES[b.state] ?? 0, r2(b.x), r2(b.y), r2(b.z), r2(b.yaw), r2(b.pitch), r2(b.bank), r1(b.flap), b.hp, b.alive ? 1 : 0];
  }

  // Snapshot compact (envoie uniquement les valeurs numériques essentielles)
  getSnapshot() {
    const arr = [];
    for (const b of this.birds.values()) {
      if (b.pickedUp) continue;
      arr.push(this.serializeFull(b));
    }
    return { t: "birds_snap", b: arr };
  }

  drainEvents() {
    const evs = this.pendingEvents;
    this.pendingEvents = [];
    return evs;
  }

  reset() {
    this.pendingEvents = [];
    this.initFlocks();
  }
}

module.exports = { ServerBirdsSim, STATE_CODES, STATE_NAMES };
