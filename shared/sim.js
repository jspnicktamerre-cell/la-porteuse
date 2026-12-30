/**
 * Simulation physique FPS déterministe partagée (Serveur Node.js Colyseus + Client Three.js).
 * - Aucune dépendance à Three.js ou au DOM.
 * - Même fonction `stepPlayer` exécutée sur le serveur (setFixedTimestep) et dans le Reconciler client.
 * - Collision exacte avec le terrain de Valsourd, les 141 colliders, les 36 plateformes, les toits,
 *   la gravité, le saut, l'accroupissement, le sprint, le grappin et les bordures d'arène.
 * - Raycast analytique rapide (OBB + cylindres + plateformes + terrain) pour tir, grappin et ligne de vue.
 */

const {
  VALSOURD_SPAWN,
  VALSOURD_SPAWN_POINTS,
  VALSOURD_COLLIDERS,
  VALSOURD_PLATS
} = require("./worldData");

const {
  BTN_JUMP,
  BTN_SPRINT,
  BTN_CROUCH,
  BTN_GRAPPLE
} = require("./schemas");

const SIM_CONSTANTS = {
  TICK_RATE: 50,         // 50 Hz fixed simulation tick (20.0 ms exact)
  SUB_STEPS: 2,          // 2 sous-pas physiques = 100 Hz d'intégration collision/gravité
  PATCH_RATE_HZ: 25,     // 25 Hz patchs binaires différentiels (40 ms)
  PATCH_RATE_MS: 40,
  INTERP_DELAY_MS: 75,   // ~1.875 intervalle de patch pour une interpolation distante ultra-lisse
  WALK_SPEED: 2.55,
  SPRINT_SPEED: 4.45,
  CROUCH_SPEED: 1.25,
  ACCEL_RATE: 10.0,
  JUMP_VEL: 8.2,
  GRAVITY: 19.5,
  PLAYER_RADIUS: 0.27,
  EYE_STAND: 1.40,
  EYE_CROUCH: 0.94,
  MAX_Y: 21.0,
  MAX_R: 112.0,
  GRAPPLE_RANGE: 68.0,
  RESP_DELAY_MS: 2600,
  ROUND_DURATION_SEC: 60
};

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function wrapAngle(a) {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function noiseValsourd(x, z) {
  return (
    Math.sin(x * 0.31 + z * 0.17) * 0.5 +
    Math.sin(x * 0.13 - z * 0.27 + 2) * 0.5 +
    Math.sin(x * 0.9 + 1) * Math.sin(z * 0.83) * 0.3
  );
}

/** Hauteur exacte du terrain procédural de Valsourd (Chapitre 1, graine 23). */
function valsourdGround(x, z) {
  const m = Math.max(Math.abs(x) - 24, Math.abs(z) - 45, 0);
  if (m <= 0) return 0;
  return Math.min(9, m * m * 0.035) + noiseValsourd(x, z) * 0.4 * clamp(m / 6, 0, 1);
}

/** Crée une instance de monde physique (avec support des colliders effondrés par manche). */
function createSimWorld() {
  return {
    colliders: VALSOURD_COLLIDERS,
    plats: VALSOURD_PLATS,
    spawn: VALSOURD_SPAWN,
    spawns: VALSOURD_SPAWN_POINTS,
    collapsedSet: new Set()
  };
}

function isColliderOff(c, world) {
  return !!(world && world.collapsedSet && world.collapsedSet.has(c.idx));
}

/** Hauteur du sol + plateformes + toits des structures sous (x, z) à partir de curY. */
function computeSupportY(x, z, curY, world) {
  let gY = valsourdGround(x, z);
  const plats = world ? world.plats : VALSOURD_PLATS;
  for (let i = 0; i < plats.length; i++) {
    const p = plats[i];
    if (p.y1 <= curY + 0.92 && p.y1 > gY) {
      const ox = x - p.x;
      const oz = z - p.z;
      const lx = ox * p.c - oz * p.s;
      const lz = ox * p.s + oz * p.c;
      if (Math.abs(lx) <= p.hw + 0.3 && Math.abs(lz) <= p.hd + 0.3) {
        gY = p.y1;
      }
    }
  }
  const cols = world ? world.colliders : VALSOURD_COLLIDERS;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (isColliderOff(c, world)) continue;
    if (c.y1 <= curY + 0.78 && c.y1 > gY && c.y1 >= curY - 2.0) {
      if (c.r !== undefined) {
        if (Math.hypot(x - c.x, z - c.z) <= c.r + 0.34) gY = c.y1;
      } else {
        const ox = x - c.x;
        const oz = z - c.z;
        if (Math.abs(ox * c.c - oz * c.s) <= c.hw + 0.34 && Math.abs(ox * c.s + oz * c.c) <= c.hd + 0.34) {
          gY = c.y1;
        }
      }
    }
  }
  return gY;
}

/** Teste si un cylindre joueur/objet de rayon `radius` entre [yMin, yMax] intersecte un collider solide. */
function isSolid(x, z, radius, yMin, yMax, world) {
  const cols = world ? world.colliders : VALSOURD_COLLIDERS;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (isColliderOff(c, world) || c.y1 < yMin || c.y0 > yMax) continue;
    const ox = x - c.x;
    const oz = z - c.z;
    if (c.r !== undefined) {
      const rr = c.r + radius;
      if (ox * ox + oz * oz < rr * rr) return c;
      continue;
    }
    if (Math.abs(ox) > c.R + radius || Math.abs(oz) > c.R + radius) continue;
    if (Math.abs(ox * c.c - oz * c.s) < c.hw + radius && Math.abs(ox * c.s + oz * c.c) < c.hd + radius) {
      return c;
    }
  }
  return null;
}

/** Repousse horizontalement `pos` ({x, y, z}) hors des colliders solides (glissement fluide contre les murs). */
function pushOut(pos, radius, world) {
  const cols = world ? world.colliders : VALSOURD_COLLIDERS;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (isColliderOff(c, world) || c.y1 < pos.y + 0.32 || c.y0 > pos.y + 1.1) continue;
    const ax = pos.x - c.x;
    const az = pos.z - c.z;
    if (c.r !== undefined) {
      const d = Math.hypot(ax, az);
      const minD = c.r + radius;
      if (d < minD && d > 1e-4) {
        pos.x += (ax / d) * (minD - d);
        pos.z += (az / d) * (minD - d);
      }
      continue;
    }
    if (Math.abs(ax) > c.R + radius || Math.abs(az) > c.R + radius) continue;
    const rx = ax * c.c - az * c.s;
    const rz = ax * c.s + az * c.c;
    const cx = clamp(rx, -c.hw, c.hw);
    const cz = clamp(rz, -c.hd, c.hd);
    let bx = rx - cx;
    let bz = rz - cz;
    const h = Math.hypot(bx, bz);
    if (h > radius) continue;
    let push;
    if (h < 1e-4) {
      const ux = c.hw - Math.abs(rx);
      const uz = c.hd - Math.abs(rz);
      if (ux < uz) {
        bx = Math.sign(rx) || 1;
        bz = 0;
        push = ux + radius;
      } else {
        bx = 0;
        bz = Math.sign(rz) || 1;
        push = uz + radius;
      }
    } else {
      bx /= h;
      bz /= h;
      push = radius - h;
    }
    pos.x += (bx * c.c + bz * c.s) * push;
    pos.z += (-bx * c.s + bz * c.c) * push;
  }
}

/**
 * Direction unitaire de visée 3D à partir de (yaw, pitch), exactement conforme
 * à la caméra Three.js de La Porteuse :
 *   cam.rotation.order = "YXZ"; cam.rotation.y = yaw; cam.rotation.x = -pitch;
 */
function lookDirFromAngles(yaw, pitch) {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: -Math.sin(pitch),
    z: -Math.cos(yaw) * cp
  };
}

/** Intersection analytique rayon -> boîte orientée Y (OBB 2.5D). Retourne distance t > minT ou -1. */
function rayObbHit(ox, oy, oz, dx, dy, dz, box, minT, maxT) {
  // Transforme l'origine et la direction dans le repère local de la boîte
  // En local : lx = (wx - box.x)*c - (wz - box.z)*s, lz = (wx - box.x)*s + (wz - box.z)*c
  const relX = ox - box.x;
  const relZ = oz - box.z;
  const lox = relX * box.c - relZ * box.s;
  const loz = relX * box.s + relZ * box.c;
  const ldx = dx * box.c - dz * box.s;
  const ldz = dx * box.s + dz * box.c;

  let tMin = minT;
  let tMax = maxT;

  // Axe X [-hw, hw]
  if (Math.abs(ldx) < 1e-8) {
    if (lox < -box.hw || lox > box.hw) return -1;
  } else {
    let t1 = (-box.hw - lox) / ldx;
    let t2 = (box.hw - lox) / ldx;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }

  // Axe Y [y0, y1]
  if (Math.abs(dy) < 1e-8) {
    if (oy < box.y0 || oy > box.y1) return -1;
  } else {
    let t1 = (box.y0 - oy) / dy;
    let t2 = (box.y1 - oy) / dy;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }

  // Axe Z [-hd, hd]
  if (Math.abs(ldz) < 1e-8) {
    if (loz < -box.hd || loz > box.hd) return -1;
  } else {
    let t1 = (-box.hd - loz) / ldz;
    let t2 = (box.hd - loz) / ldz;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }

  return tMin >= minT && tMin <= maxT ? tMin : -1;
}

/** Intersection analytique rayon -> cylindre vertical fini [y0, y1] de rayon r. */
function rayCylinderHit(ox, oy, oz, dx, dy, dz, cyl, minT, maxT) {
  const rx = ox - cyl.x;
  const rz = oz - cyl.z;
  const a = dx * dx + dz * dz;
  let tMin = minT;
  let tMax = maxT;

  if (a < 1e-8) {
    if (rx * rx + rz * rz > cyl.r * cyl.r) return -1;
  } else {
    const b = rx * dx + rz * dz;
    const c = rx * rx + rz * rz - cyl.r * cyl.r;
    const disc = b * b - a * c;
    if (disc < 0) return -1;
    const sq = Math.sqrt(disc);
    const t1 = (-b - sq) / a;
    const t2 = (-b + sq) / a;
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return -1;
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < cyl.y0 || oy > cyl.y1) return -1;
  } else {
    let ty1 = (cyl.y0 - oy) / dy;
    let ty2 = (cyl.y1 - oy) / dy;
    if (ty1 > ty2) { const tmp = ty1; ty1 = ty2; ty2 = tmp; }
    if (ty1 > tMin) tMin = ty1;
    if (ty2 < tMax) tMax = ty2;
    if (tMin > tMax) return -1;
  }

  return tMin >= minT && tMin <= maxT ? tMin : -1;
}

/**
 * Raycast déterministe complet contre le monde de Valsourd (colliders + plateformes + terrain).
 * Retourne `{ hit: boolean, dist: number, x, y, z, type: "wall"|"plat"|"ground"|null, colliderIdx: number }`.
 */
function raycastWorldSim(ox, oy, oz, dx, dy, dz, maxDist, world) {
  let bestT = maxDist;
  let hitType = null;
  let colliderIdx = -1;
  const minT = 0.25;

  const cols = world ? world.colliders : VALSOURD_COLLIDERS;
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i];
    if (isColliderOff(c, world)) continue;
    const t =
      c.r !== undefined
        ? rayCylinderHit(ox, oy, oz, dx, dy, dz, c, minT, bestT)
        : rayObbHit(ox, oy, oz, dx, dy, dz, c, minT, bestT);
    if (t > 0 && t < bestT) {
      bestT = t;
      hitType = "wall";
      colliderIdx = c.idx;
    }
  }

  const plats = world ? world.plats : VALSOURD_PLATS;
  for (let i = 0; i < plats.length; i++) {
    const p = plats[i];
    const t = rayObbHit(ox, oy, oz, dx, dy, dz, p, minT, bestT);
    if (t > 0 && t < bestT) {
      bestT = t;
      hitType = "plat";
      colliderIdx = -1;
    }
  }

  // Marche fine sur le champ de hauteur du terrain (borné par bestT déjà trouvé)
  const step = 0.45;
  for (let t = 0.45; t < bestT; t += step) {
    const px = ox + dx * t;
    const py = oy + dy * t;
    const pz = oz + dz * t;
    const gy = valsourdGround(px, pz);
    if (py <= gy) {
      // Affinage par dichotomie (4 itérations -> précision ~3 cm)
      let lo = Math.max(0.25, t - step);
      let hi = t;
      for (let k = 0; k < 4; k++) {
        const mid = (lo + hi) * 0.5;
        if (oy + dy * mid <= valsourdGround(ox + dx * mid, oz + dz * mid)) hi = mid;
        else lo = mid;
      }
      if (hi < bestT) {
        bestT = hi;
        hitType = "ground";
        colliderIdx = -1;
      }
      break;
    }
  }

  return {
    hit: hitType !== null,
    dist: bestT,
    x: ox + dx * bestT,
    y: oy + dy * bestT,
    z: oz + dz * bestT,
    type: hitType,
    colliderIdx
  };
}

/** Intersection rayon -> sphère (tête / torse / jambes). */
function raySphereHit(ox, oy, oz, dx, dy, dz, cx, cy, cz, r, maxDist) {
  const ocx = ox - cx;
  const ocy = oy - cy;
  const ocz = oz - cz;
  const b = ocx * dx + ocy * dy + ocz * dz;
  const disc = b * b - (ocx * ocx + ocy * ocy + ocz * ocz - r * r);
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t > 0.08 && t < maxDist ? t : -1;
}

/**
 * Teste les 3 sphères de hitbox (tête, torse, jambes) d'une cible à la position (tx, ty, tz).
 * Tient compte de la posture accroupie (`crouch`).
 */
function testPlayerHitboxes(ox, oy, oz, dx, dy, dz, tx, ty, tz, crouch, maxDist, baseDmg, hsMult = 1.8, legMult = 0.85) {
  const headY = ty + (crouch ? 1.14 : 1.62);
  const chestY = ty + (crouch ? 0.72 : 1.05);
  const legY = ty + (crouch ? 0.36 : 0.45);

  const hDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, headY, tz, 0.38, maxDist);
  if (hDist > 0) {
    return { hit: true, dist: hDist, hs: true, part: "head", dmg: Math.max(1, Math.round(baseDmg * hsMult)) };
  }
  const cDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, chestY, tz, 0.58, maxDist);
  if (cDist > 0) {
    return { hit: true, dist: cDist, hs: false, part: "torso", dmg: Math.max(1, Math.round(baseDmg)) };
  }
  const lDist = raySphereHit(ox, oy, oz, dx, dy, dz, tx, legY, tz, 0.52, maxDist);
  if (lDist > 0) {
    return { hit: true, dist: lDist, hs: false, part: "legs", dmg: Math.max(1, Math.round(baseDmg * legMult)) };
  }
  return null;
}

/**
 * Fonction de pas de simulation déterministe PARTAGÉE entre le serveur Colyseus et le Reconciler client.
 * Signature compatible Colyseus 0.18 `ReconcilerOptions.step(ctx, state, cmd)`.
 */
function stepPlayer(ctx, state, cmd, world) {
  const totalDt = ctx && typeof ctx.dt === "number" && ctx.dt > 0 ? ctx.dt : 1 / SIM_CONSTANTS.TICK_RATE;
  const subSteps = ctx && typeof ctx.subSteps === "number" && ctx.subSteps >= 1 ? ctx.subSteps : SIM_CONSTANTS.SUB_STEPS;
  const subDt = totalDt / subSteps;

  const buttons = (cmd.buttons | 0) & 0xff;
  const prevButtons = (state.prevButtons | 0) & 0xff;
  const justPressed = buttons & ~prevButtons;
  state.prevButtons = buttons;

  if (!Number.isFinite(state.x)) state.x = 0;
  if (!Number.isFinite(state.y)) state.y = 0;
  if (!Number.isFinite(state.z)) state.z = 42;
  if (!Number.isFinite(state.vx)) state.vx = 0;
  if (!Number.isFinite(state.vy)) state.vy = 0;
  if (!Number.isFinite(state.vz)) state.vz = 0;
  if (!Number.isFinite(state.gx)) state.gx = 0;
  if (!Number.isFinite(state.gy)) state.gy = 0;
  if (!Number.isFinite(state.gz)) state.gz = 0;

  const wpn = (cmd.wpn | 0) & 0x03;
  const yaw = Number.isFinite(cmd.yaw) ? cmd.yaw : state.yaw || 0;
  const pitch = clamp(Number.isFinite(cmd.pitch) ? cmd.pitch : state.pitch || 0, -0.85, 1.05);
  state.yaw = Math.fround(yaw);
  state.pitch = Math.fround(pitch);

  // Si le joueur est éliminé (en attente de respawn), il reste immobile.
  if (state.alive === false) {
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.grappling = false;
    return;
  }

  let mx = Number.isFinite(cmd.moveX) ? clamp(cmd.moveX, -1, 1) : 0;
  let mz = Number.isFinite(cmd.moveZ) ? clamp(cmd.moveZ, -1, 1) : 0;
  const mLen = Math.hypot(mx, mz);
  if (mLen > 1) {
    mx /= mLen;
    mz /= mLen;
  }

  const crouch = !!(buttons & BTN_CROUCH);
  const sprint = !!(buttons & BTN_SPRINT) && !crouch && mLen > 0.05;
  state.crouch = crouch;

  // --- Gestion déterministe du Grappin (Arme index 1 : Telemetry) ---
  if (state.grappling) {
    if (wpn !== 1 || (justPressed & BTN_JUMP) || (justPressed & BTN_GRAPPLE)) {
      state.grappling = false;
      if (wpn === 1) {
        state.vy = Math.fround(Math.max(state.vy, 7.6));
        state.grounded = false;
      }
    }
  } else if ((justPressed & BTN_GRAPPLE) && wpn === 1) {
    const eyeY = state.y + (crouch ? SIM_CONSTANTS.EYE_CROUCH : SIM_CONSTANTS.EYE_STAND);
    const dir = lookDirFromAngles(state.yaw, state.pitch);
    const hit = raycastWorldSim(state.x, eyeY, state.z, dir.x, dir.y, dir.z, SIM_CONSTANTS.GRAPPLE_RANGE, world);
    if (
      hit.hit &&
      hit.y <= SIM_CONSTANTS.MAX_Y - 1.5 &&
      Math.hypot(hit.x, hit.z) <= SIM_CONSTANTS.MAX_R
    ) {
      state.grappling = true;
      state.gx = Math.fround(hit.x);
      state.gy = Math.fround(hit.y);
      state.gz = Math.fround(hit.z);
      state.grounded = false;
      state.vy = Math.fround(Math.max(state.vy, 3.2));
    }
  }

  let jumpPending = !!(buttons & BTN_JUMP);

  for (let s = 0; s < subSteps; s++) {
    if (state.grappling) {
      const tx = state.gx - state.x;
      const ty = state.gy - (state.y + 1.1);
      const tz = state.gz - state.z;
      const dist = Math.hypot(tx, ty, tz);
      if (dist < 2.2) {
        state.grappling = false;
        state.vy = Math.max(state.vy, 7.6);
        state.grounded = false;
      } else {
        const pullSpeed = Math.min(24, 14 + dist * 0.25);
        const dirX = tx / dist;
        const dirY = ty / dist;
        const dirZ = tz / dist;
        const nx = state.x + dirX * pullSpeed * subDt;
        const nz = state.z + dirZ * pullSpeed * subDt;
        if (Math.hypot(nx, state.z) < SIM_CONSTANTS.MAX_R && !isSolid(nx, state.z, 0.28, state.y + 0.4, state.y + 1.3, world)) {
          state.x = nx;
        }
        if (Math.hypot(state.x, nz) < SIM_CONSTANTS.MAX_R && !isSolid(state.x, nz, 0.28, state.y + 0.4, state.y + 1.3, world)) {
          state.z = nz;
        }
        state.y = Math.min(SIM_CONSTANTS.MAX_Y, state.y + dirY * pullSpeed * subDt + 1.4 * subDt);
        state.vx = dirX * pullSpeed;
        state.vz = dirZ * pullSpeed;
        state.vy = 0;
        state.grounded = false;
        if (state.y >= SIM_CONSTANTS.MAX_Y - 0.15) {
          state.grappling = false;
        }
        continue;
      }
    }

    // Vélocité horizontale cible (indépendante des FPS : filtre exponentiel exact)
    const maxSpd = sprint
      ? SIM_CONSTANTS.SPRINT_SPEED
      : crouch
        ? SIM_CONSTANTS.CROUCH_SPEED
        : SIM_CONSTANTS.WALK_SPEED;
    const sinY = Math.sin(state.yaw);
    const cosY = Math.cos(state.yaw);
    const targetVx = (mx * cosY - mz * sinY) * maxSpd;
    const targetVz = (-mx * sinY - mz * cosY) * maxSpd;
    const kVel = 1 - Math.exp(-SIM_CONSTANTS.ACCEL_RATE * subDt);
    state.vx += (targetVx - state.vx) * kVel;
    state.vz += (targetVz - state.vz) * kVel;

    // Intégration horizontale + franchissement de marches + pushOut contre les murs
    const oldX = state.x;
    const oldZ = state.z;
    const candX = oldX + state.vx * subDt;
    const candZ = oldZ + state.vz * subDt;

    const canStep = (tx, tz) => computeSupportY(tx, tz, state.y, world) - state.y < 0.88;
    if (canStep(candX, candZ)) {
      state.x = candX;
      state.z = candZ;
    } else if (canStep(candX, oldZ)) {
      state.x = candX;
    } else if (canStep(oldX, candZ)) {
      state.z = candZ;
    }

    pushOut(state, SIM_CONSTANTS.PLAYER_RADIUS, world);

    // Bordure circulaire d'arène
    const distCenter = Math.hypot(state.x, state.z);
    if (distCenter > SIM_CONSTANTS.MAX_R) {
      state.x = (state.x / distCenter) * SIM_CONSTANTS.MAX_R;
      state.z = (state.z / distCenter) * SIM_CONSTANTS.MAX_R;
    }

    // Support vertical (terrain + plateformes + toits)
    const gY = computeSupportY(state.x, state.z, state.y, world);

    if (jumpPending && state.grounded) {
      state.vy = SIM_CONSTANTS.JUMP_VEL;
      state.grounded = false;
      state.y += 0.03;
      jumpPending = false;
    } else if (state.grounded && state.y > gY + 0.22) {
      // Le joueur vient de quitter le bord d'un toit ou d'une plateforme -> chute libre
      state.grounded = false;
    }

    if (!state.grounded) {
      state.vy -= SIM_CONSTANTS.GRAVITY * subDt;
      state.y += state.vy * subDt;
      if (state.y >= SIM_CONSTANTS.MAX_Y) {
        state.y = SIM_CONSTANTS.MAX_Y;
        if (state.vy > 0) state.vy = 0;
      }
      if (state.y <= gY) {
        state.y = gY;
        state.vy = 0;
        state.grounded = true;
      }
    } else {
      // Suit doucement les escaliers/pentes montantes
      state.y = gY;
      state.vy = 0;
    }
  }

  // Alignement IEEE-754 float32 exact pour correspondre au codec binaire @colyseus/schema
  state.x = Math.fround(state.x);
  state.y = Math.fround(state.y);
  state.z = Math.fround(state.z);
  state.vx = Math.fround(state.vx);
  state.vy = Math.fround(state.vy);
  state.vz = Math.fround(state.vz);
}

/** Sélectionne un point de spawn libre éloigné des adversaires vivants. */
function pickSpawnPoint(existingPlayers, world) {
  const pts = (world && world.spawns) || VALSOURD_SPAWN_POINTS;
  if (!existingPlayers || existingPlayers.length === 0) {
    const p0 = pts[0];
    return { x: p0.x, y: computeSupportY(p0.x, p0.z, 2, world), z: p0.z, yaw: p0.ry || 0 };
  }
  let best = pts[0];
  let bestMinDist = -1;
  for (let i = 0; i < pts.length; i++) {
    const sp = pts[i];
    let minD = Infinity;
    for (let j = 0; j < existingPlayers.length; j++) {
      const pl = existingPlayers[j];
      if (!pl || pl.alive === false) continue;
      const d = Math.hypot(pl.x - sp.x, pl.z - sp.z);
      if (d < minD) minD = d;
    }
    if (minD > bestMinDist) {
      bestMinDist = minD;
      best = sp;
    }
  }
  return {
    x: best.x,
    y: computeSupportY(best.x, best.z, 2, world),
    z: best.z,
    yaw: best.ry || 0
  };
}

module.exports = {
  SIM_CONSTANTS,
  clamp,
  wrapAngle,
  valsourdGround,
  createSimWorld,
  computeSupportY,
  isSolid,
  pushOut,
  lookDirFromAngles,
  raycastWorldSim,
  raySphereHit,
  testPlayerHitboxes,
  stepPlayer,
  pickSpawnPoint
};
