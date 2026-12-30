/* ============================================================================
 * LA PORTEUSE — MOTEUR PHYSIQUE & DESTRUCTION 100 % AUTORITAIRE (RAPIER 3D WASM)
 * - Corps rigides, gravité, friction, masse/densité, restitution, impulsions, sleeping
 * - Colliders simplifiés pour les 141 structures & 36 plateformes de Valsourd
 * - Props destructibles & dynamiques (murs, portes, fenêtres, vitres, caisses,
 *   barrières, poteaux, décorations, barils explosifs)
 * - Fragments physiques Rapier avec durée de vie (TTL), cap adaptatif & sommeil
 * - Zéro double destruction, événements ordonnés (evSeq), snapshots delta optimisés
 * ============================================================================ */
"use strict";

const { VALSOURD_COLLIDERS, VALSOURD_PLATS } = require("../shared/worldData");
const CFG = require("../shared/physicsConfig");
const { valsourdGround } = CFG;

const CG_STATIC = 0x0001;
const CG_PROP   = 0x0002;
const CG_FRAG   = 0x0004;
const CG_BIRD   = 0x0008;
const CG_PROJ   = 0x0010;

function makeGroups(member, filter) {
  return ((member & 0xffff) << 16) | (filter & 0xffff);
}

// PRNG déterministe rapide (Mulberry32) pour que serveur et client génèrent les mêmes formes de fragments
function seededRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function yawToQuat(yaw) {
  const h = yaw * 0.5;
  return { x: 0, y: Math.sin(h), z: 0, w: Math.cos(h) };
}

function scToQuat(s, c) {
  // La Porteuse utilise rot = (ox * c - oz * s, ox * s + oz * c) -> angle = atan2(s, c)
  const ang = Math.atan2(s || 0, c ?? 1);
  return yawToQuat(-ang);
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function r3(n) { return Math.round(n * 1000) / 1000; }
function r2(n) { return Math.round(n * 100) / 100; }

// Classe les 141 colliders de Valsourd en vrais matériaux & rôles structurels
function classifyValsourdCollider(c) {
  const h = Math.max(0.1, c.y1 - c.y0);
  if (c.r !== undefined) {
    if (c.r <= 0.22 && h >= 4.0) return { mat: "metal", kind: "pole" };
    if (c.r <= 0.42 && h <= 1.2) return { mat: "wood", kind: "decor" };
    if (c.r <= 0.65 && h >= 2.5) return { mat: "wood", kind: "pole" };
    return { mat: "stone", kind: "structure" };
  }
  const minD = Math.min(c.hw, c.hd);
  const maxD = Math.max(c.hw, c.hd);
  if (minD <= 0.22 && h >= 2.4 && maxD >= 2.2) return { mat: "brick", kind: "wall" };
  if (minD <= 0.25 && h <= 1.4 && maxD >= 2.0) return { mat: "wood", kind: "barrier" };
  if (minD <= 0.25 && h <= 1.1 && maxD <= 1.6) return { mat: "wood", kind: "decor" };
  if (minD <= 0.30 && h >= 1.5 && h <= 2.3) return { mat: "wood", kind: "door" };
  if (maxD <= 0.7 && h <= 1.2) return { mat: "wood", kind: "crate" };
  if (h >= 8.0) return { mat: "stone", kind: "building" };
  if (maxD >= 3.2 && h >= 4.0) return { mat: "concrete", kind: "building" };
  return { mat: "brick", kind: "wall" };
}

// Disposition riche de props interactifs & destructibles dans le village de Valsourd
function getValsourdPropSpawns() {
  return [
    // Place centrale & rues principales : vitres, caisses, barils explosifs, barrières, murs & décors
    { tpl: "crate",         x: -3.8, z: 24.5, yaw: 0.25 },
    { tpl: "crate",         x: -3.8, z: 23.4, yaw: -0.15 },
    { tpl: "crate_large",   x: -4.9, z: 24.0, yaw: 0.08 },
    { tpl: "crate",         x: -4.9, z: 24.0, yOff: 1.85, yaw: 0.42 }, // caisse empilée (gravité réelle !)
    { tpl: "barrel_exp",    x: -2.2, z: 23.2, yaw: 0 },

    { tpl: "barrier_conc",  x: 3.4,  z: 22.0, yaw: 0.12 },
    { tpl: "barrier_wood",  x: 2.8,  z: 14.5, yaw: -0.22 },
    { tpl: "barrier_metal", x: -2.6, z: 10.2, yaw: 0.18 },

    // Vitres / fenêtres destructibles (éclats transparents réalistes)
    { tpl: "glass_pane",    x: -6.2, z: 21.0, yOff: 1.25, yaw: Math.PI / 2 },
    { tpl: "glass_pane",    x: -6.2, z: 24.0, yOff: 1.25, yaw: Math.PI / 2 },
    { tpl: "window_tall",   x: 6.4,  z: 19.0, yOff: 1.45, yaw: Math.PI / 2 },
    { tpl: "window_tall",   x: 6.4,  z: 22.4, yOff: 1.45, yaw: Math.PI / 2 },
    { tpl: "glass_pane",    x: 6.8,  z: -4.5, yOff: 1.35, yaw: Math.PI / 2 },
    { tpl: "glass_pane",    x: 6.8,  z: -7.5, yOff: 1.35, yaw: Math.PI / 2 },
    { tpl: "glass_pane",    x: -5.4, z: 33.8, yOff: 1.30, yaw: 0.0 },
    { tpl: "window_tall",   x: 5.5,  z: 32.0, yOff: 1.40, yaw: 0.0 },

    // Portes destructibles en bois
    { tpl: "door",          x: -5.5, z: 17.5, yaw: Math.PI / 2 },
    { tpl: "door",          x: 5.8,  z: 15.2, yaw: Math.PI / 2 },
    { tpl: "door",          x: 5.2,  z: -12.0, yaw: 0.0 },
    { tpl: "door",          x: -5.2, z: -22.5, yaw: Math.PI / 2 },

    // Murs de couverture destructibles (brique & béton)
    { tpl: "wall_brick",    x: 0.0,  z: 18.0, yaw: 0.0 },
    { tpl: "wall_concrete", x: 0.0,  z: -10.5, yaw: 0.0 },
    { tpl: "wall_brick",    x: -7.2, z: 2.0,  yaw: 0.45 },
    { tpl: "wall_concrete", x: 6.5,  z: 5.0,  yaw: -0.35 },

    // Poteaux métalliques & bois
    { tpl: "pole",          x: -4.2, z: 29.0, yaw: 0 },
    { tpl: "pole",          x: 4.4,  z: 29.0, yaw: 0 },
    { tpl: "pole_wood",     x: -4.8, z: -6.5, yaw: 0 },
    { tpl: "pole",          x: 4.8,  z: -18.5, yaw: 0 },

    // Barils explosifs stratégiques (réactions en chaîne)
    { tpl: "barrel_exp",    x: 3.6,  z: 12.2, yaw: 0 },
    { tpl: "barrel_exp",    x: 4.5,  z: 11.4, yaw: 0 }, // duo chaîne !
    { tpl: "barrel_exp",    x: -3.2, z: -12.0, yaw: 0 },
    { tpl: "barrel_exp",    x: 2.2,  z: -21.5, yaw: 0 },
    { tpl: "barrel_exp",    x: -1.8, z: 34.5, yaw: 0 },

    // Caisses & décorations supplémentaires
    { tpl: "crate",         x: 3.8,  z: 30.8, yaw: -0.3 },
    { tpl: "crate_large",   x: 5.2,  z: 28.0, yaw: 0.5 },
    { tpl: "decor_urn",     x: -2.8, z: 31.8, yaw: 0 },
    { tpl: "decor_urn",     x: 2.9,  z: 31.8, yaw: 0 },
    { tpl: "decor_box",     x: -5.4, z: 7.2,  yaw: 0.2 },
    { tpl: "decor_urn",     x: 2.8,  z: 1.5,  yaw: 0 },
    { tpl: "decor_urn",     x: -2.8, z: -1.5, yaw: 0 },
    { tpl: "crate",         x: 2.6,  z: -15.5, yaw: 0.15 },
    { tpl: "crate",         x: -3.6, z: -16.2, yaw: -0.4 },
    { tpl: "decor_box",     x: 4.2,  z: -24.0, yaw: 0.7 },
    { tpl: "barrier_wood",  x: -2.2, z: -26.5, yaw: 0.1 },
    { tpl: "barrier_conc",  x: 3.5,  z: -29.0, yaw: -0.25 }
  ];
}

class ServerPhysicsEngine {
  constructor(RAPIER) {
    this.RAPIER = RAPIER;
    this.world = null;
    this.eventQueue = null;

    this.colliderMap = new Map();     // rapierHandle -> { type, ref }
    this.structures = new Map();      // id ("w_0") -> structure state
    this.props = new Map();           // id ("p_0") -> dynamic/static destructible prop
    this.fragments = new Map();       // id ("f_0") -> active rigid-body fragment
    this.grenades = [];               // active physical grenades
    this.pendingEvents = [];          // batched network events to emit
    this.pendingCollisions = [];      // collision impacts for audio/FX

    this.evSeq = 0;
    this.propSeq = 0;
    this.fragSeq = 0;
    this.grenadeSeq = 0;

    this.accumulator = 0;
    this.adaptiveFragCap = CFG.PHYSICS.MAX_ACTIVE_FRAGS;
    this.avgStepMs = 0.5;
    this.stats = {
      steps: 0,
      destructions: 0,
      impacts: 0,
      explosions: 0,
      fragmentsCreated: 0,
      activeBodies: 0,
      sleepingBodies: 0
    };

    this.buildWorld();
  }

  nextEvSeq() {
    return ++this.evSeq;
  }

  buildWorld() {
    const R = this.RAPIER;
    if (this.world) {
      try { this.world.free(); } catch {}
    }
    if (this.eventQueue) {
      try { this.eventQueue.free(); } catch {}
    }

    this.world = new R.World({ x: 0, y: CFG.PHYSICS.GRAVITY, z: 0 });
    this.eventQueue = new R.EventQueue(true);

    this.colliderMap.clear();
    this.structures.clear();
    this.props.clear();
    this.fragments.clear();
    this.grenades = [];
    this.pendingEvents = [];
    this.pendingCollisions = [];
    this.propSeq = 0;
    this.fragSeq = 0;
    this.grenadeSeq = 0;

    // 1. Sol principal plat (Valsourd intérieur y = 0) + bords montants simplifiés
    const groundDesc = R.ColliderDesc.cuboid(120, 0.5, 120)
      .setTranslation(0, -0.5, 0)
      .setFriction(0.85)
      .setRestitution(0.08)
      .setCollisionGroups(makeGroups(CG_STATIC, CG_STATIC | CG_PROP | CG_FRAG | CG_BIRD | CG_PROJ));
    const groundCol = this.world.createCollider(groundDesc);
    this.colliderMap.set(groundCol.handle, { type: "ground", mat: "stone" });

    // 2. Plateformes & toits statiques (36 plateformes exactes de Valsourd)
    for (let i = 0; i < VALSOURD_PLATS.length; i++) {
      const p = VALSOURD_PLATS[i];
      const hh = Math.max(0.04, (p.y1 - p.y0) * 0.5);
      const cy = (p.y0 + p.y1) * 0.5;
      const desc = R.ColliderDesc.cuboid(p.hw, hh, p.hd)
        .setTranslation(p.x, cy, p.z)
        .setRotation(scToQuat(p.s, p.c))
        .setFriction(0.8)
        .setRestitution(0.06)
        .setCollisionGroups(makeGroups(CG_STATIC, CG_PROP | CG_FRAG | CG_BIRD | CG_PROJ));
      const col = this.world.createCollider(desc);
      this.colliderMap.set(col.handle, { type: "platform", idx: p.idx, mat: "stone" });
    }

    // 3. Structures statiques destructibles (141 colliders exacts de Valsourd)
    for (let i = 0; i < VALSOURD_COLLIDERS.length; i++) {
      const c = VALSOURD_COLLIDERS[i];
      const cls = classifyValsourdCollider(c);
      const mat = CFG.getMaterial(cls.mat);
      const h = Math.max(0.2, c.y1 - c.y0);
      const cy = (c.y0 + c.y1) * 0.5;

      let desc;
      let vol;
      if (c.r !== undefined) {
        desc = R.ColliderDesc.cylinder(h * 0.5, c.r)
          .setTranslation(c.x, cy, c.z);
        vol = Math.PI * c.r * c.r * h;
      } else {
        desc = R.ColliderDesc.cuboid(c.hw, h * 0.5, c.hd)
          .setTranslation(c.x, cy, c.z)
          .setRotation(scToQuat(c.s, c.c));
        vol = (c.hw * 2) * (c.hd * 2) * h;
      }

      desc.setFriction(mat.friction)
        .setRestitution(mat.restitution)
        .setCollisionGroups(makeGroups(CG_STATIC, CG_PROP | CG_FRAG | CG_BIRD | CG_PROJ));

      const col = this.world.createCollider(desc);
      const id = "w_" + c.idx;
      const maxHp = Math.round(clamp(mat.hpBase + Math.sqrt(Math.max(0.2, vol)) * (45 * mat.resistance), 120, 1450));
      const st = {
        id,
        idx: c.idx,
        type: "structure",
        kind: cls.kind,
        mat: mat.id,
        x: c.x, y: cy, z: c.z,
        y0: c.y0, y1: c.y1,
        hw: c.hw, hd: c.hd, r: c.r, s: c.s, c: c.c,
        mass: Math.max(5, vol * mat.density * 10),
        hp: maxHp,
        maxHp,
        stage: 0, // 0: intact, 1: fissuré, 2: gravement fracturé, 3: détruit
        destroyed: false,
        collider: col
      };
      this.structures.set(id, st);
      this.colliderMap.set(col.handle, { type: "structure", ref: st });
    }

    // 4. Props interactifs & destructibles (caisses dynamiques, vitres, portes, murs, barrières, poteaux, décors, barils)
    const propSpawns = getValsourdPropSpawns();
    for (const sp of propSpawns) {
      this.spawnProp(sp.tpl, sp.x, sp.z, sp.yaw || 0, sp.yOff || 0);
    }

    // Initialise le query pipeline BVH de Rapier pour raycasts immédiats
    this.world.step(this.eventQueue);
    this.eventQueue.drainCollisionEvents(() => {});
  }

  spawnProp(tplKey, x, z, yaw = 0, yOff = 0) {
    const R = this.RAPIER;
    const tpl = CFG.PROP_TEMPLATES[tplKey] || CFG.PROP_TEMPLATES.crate;
    const mat = CFG.getMaterial(tpl.mat);
    const id = "p_" + (++this.propSeq);
    const gy = valsourdGround(x, z);
    const cy = gy + tpl.hh + yOff + (tpl.dynamic ? 0.03 : 0);
    const q = yawToQuat(yaw);

    let rbDesc = tpl.dynamic
      ? R.RigidBodyDesc.dynamic()
          .setTranslation(x, cy, z)
          .setRotation(q)
          .setLinearDamping(0.28)
          .setAngularDamping(0.45)
          .setCanSleep(true)
      : R.RigidBodyDesc.fixed()
          .setTranslation(x, cy, z)
          .setRotation(q);

    const body = this.world.createRigidBody(rbDesc);

    let colDesc;
    let vol;
    if (tpl.r !== undefined) {
      colDesc = R.ColliderDesc.cylinder(tpl.hh, tpl.r);
      vol = Math.PI * tpl.r * tpl.r * tpl.hh * 2;
    } else {
      colDesc = R.ColliderDesc.cuboid(tpl.hw, tpl.hh, tpl.hd);
      vol = (tpl.hw * 2) * (tpl.hh * 2) * (tpl.hd * 2);
    }

    colDesc
      .setDensity(mat.density)
      .setFriction(mat.friction)
      .setRestitution(mat.restitution)
      .setCollisionGroups(makeGroups(CG_PROP, CG_STATIC | CG_PROP | CG_FRAG | CG_PROJ))
      .setActiveEvents(R.ActiveEvents.COLLISION_EVENTS);

    const collider = this.world.createCollider(colDesc, body);
    const maxHp = tpl.hp || mat.hpBase;

    const prop = {
      id,
      tpl: tplKey,
      kind: tpl.kind,
      mat: mat.id,
      dynamic: !!tpl.dynamic,
      explosive: !!tpl.explosive,
      hw: tpl.hw, hh: tpl.hh, hd: tpl.hd, r: tpl.r,
      mass: tpl.dynamic ? Math.max(0.5, body.mass()) : Math.max(5, vol * mat.density * 2),
      hp: maxHp,
      maxHp,
      stage: 0,
      destroyed: false,
      body,
      collider,
      initX: x, initY: cy, initZ: z, initYaw: yaw
    };

    this.props.set(id, prop);
    this.colliderMap.set(collider.handle, { type: "prop", ref: prop });
    return prop;
  }

  // Avance la simulation Rapier à pas de temps fixe (fixed timestep)
  step(dt) {
    const clampedDt = clamp(dt, 0, CFG.PHYSICS.MAX_FRAME_DT);
    this.accumulator += clampedDt;
    const fixed = CFG.PHYSICS.FIXED_DT;
    let stepsDone = 0;
    const maxSubSteps = 4;

    const t0 = performance.now();
    while (this.accumulator >= fixed && stepsDone < maxSubSteps) {
      this.world.timestep = fixed;
      this.world.step(this.eventQueue);
      this.processCollisionEvents();
      this.tickGrenades(fixed);
      this.tickFragments(fixed);
      this.accumulator -= fixed;
      stepsDone++;
      this.stats.steps++;
    }
    if (stepsDone > 0) {
      const elapsed = performance.now() - t0;
      this.avgStepMs = this.avgStepMs * 0.85 + (elapsed / stepsDone) * 0.15;
      // Adaptation dynamique à la charge serveur : baisse la limite de fragments si la step dépasse 6 ms
      if (this.avgStepMs > 6.0) {
        this.adaptiveFragCap = Math.max(32, Math.floor(CFG.PHYSICS.MAX_ACTIVE_FRAGS * 0.55));
      } else if (this.avgStepMs < 2.5) {
        this.adaptiveFragCap = CFG.PHYSICS.MAX_ACTIVE_FRAGS;
      }
    }
  }

  processCollisionEvents() {
    this.eventQueue.drainCollisionEvents((h1, h2, started) => {
      if (!started) return;
      const a = this.colliderMap.get(h1);
      const b = this.colliderMap.get(h2);
      if (!a || !b) return;
      // Détecte les impacts importants entre corps dynamiques (props tombant/heurtant)
      if ((a.type === "prop" && a.ref?.dynamic) || (b.type === "prop" && b.ref?.dynamic)) {
        const pr = (a.type === "prop" && a.ref.dynamic) ? a.ref : b.ref;
        if (!pr.destroyed && pr.body) {
          const lv = pr.body.linvel();
          const spd = Math.hypot(lv.x, lv.y, lv.z);
          if (spd > 4.2) {
            const tr = pr.body.translation();
            this.pendingCollisions.push({
              id: pr.id, mat: pr.mat, x: r2(tr.x), y: r2(tr.y), z: r2(tr.z), spd: r2(spd)
            });
            // Dégâts de chute / impact violent sur objets fragiles (verre, décor, baril explosif)
            const dmg = spd * pr.mass * (pr.mat === "glass" ? 2.5 : pr.mat === "decor" ? 1.4 : 0.35);
            if (dmg > 14) {
              this.damageEntity(pr, dmg, tr, { x: 0, y: 1, z: 0 }, spd * 0.4, null, "impact");
            }
          }
        }
      }
    });
  }

  // Raycast Rapier 100% autoritaire pour les tirs & explosions
  raycast(ro, rd, maxDist) {
    const R = this.RAPIER;
    const len = Math.hypot(rd.x, rd.y, rd.z) || 1;
    const dir = { x: rd.x / len, y: rd.y / len, z: rd.z / len };
    const ray = new R.Ray(ro, dir);
    const hit = this.world.castRayAndGetNormal(ray, maxDist, true);
    if (!hit) return null;
    const meta = this.colliderMap.get(hit.collider.handle) || { type: "ground", mat: "stone" };
    const t = hit.timeOfImpact;
    return {
      dist: t,
      point: {
        x: ro.x + dir.x * t,
        y: ro.y + dir.y * t,
        z: ro.z + dir.z * t
      },
      normal: {
        x: hit.normal.x,
        y: hit.normal.y,
        z: hit.normal.z
      },
      meta,
      handle: hit.collider.handle
    };
  }

  // Applique une impulsion réaliste + dégâts progressifs à une entité (structure ou prop)
  applyImpact(hit, weapon, dir, attackerId, chargeMult = 0) {
    if (!hit || !hit.meta) return null;
    this.stats.impacts++;

    const meta = hit.meta;
    const mat = CFG.getMaterial(meta.mat || "stone");
    const powerScale = 1 + chargeMult * 1.4;
    const impulseMag = (weapon.impulse || 8) * powerScale;
    const baseStructDmg = (weapon.structDmg || 25) * powerScale;

    if (meta.type === "ground" || meta.type === "platform") {
      const ev = {
        t: "destr_hit",
        evSeq: this.nextEvSeq(),
        id: "ground",
        kind: "ground",
        mat: "stone",
        px: r3(hit.point.x), py: r3(hit.point.y), pz: r3(hit.point.z),
        nx: r2(hit.normal.x), ny: r2(hit.normal.y), nz: r2(hit.normal.z),
        wpn: weapon.idx,
        hp: 100, maxHp: 100, stage: 0, cracked: false
      };
      this.pendingEvents.push(ev);
      return ev;
    }

    const ent = meta.ref;
    if (!ent || ent.destroyed) return null;

    // Pousse physiquement le corps rigide dynamique avec une impulsion au point exact d'impact !
    if (ent.dynamic && ent.body) {
      ent.body.wakeUp();
      ent.body.applyImpulseAtPoint(
        { x: dir.x * impulseMag, y: dir.y * impulseMag + 0.8, z: dir.z * impulseMag },
        hit.point,
        true
      );
    }

    // Dégâts ajustés par la résistance du matériau & la pénétration de l'arme
    const effDmg = Math.max(2, Math.round(baseStructDmg * ((weapon.armorPiercing || 1) / Math.max(0.35, mat.resistance))));
    return this.damageEntity(ent, effDmg, hit.point, hit.normal, impulseMag, attackerId, weapon.id, weapon.idx, dir);
  }

  damageEntity(ent, dmg, hitPt, normal, impulseMag, attackerId, sourceId, wpnIdx = 0, dir = { x: 0, y: 0, z: 1 }) {
    if (!ent || ent.destroyed) return null; // Garde anti-double destruction !
    const mat = CFG.getMaterial(ent.mat);

    ent.hp = Math.max(0, ent.hp - dmg);
    const ratio = ent.hp / ent.maxHp;
    const prevStage = ent.stage;
    if (ent.hp <= 0 || (mat.shatterOnOneHit && dmg >= 10)) {
      ent.hp = 0;
      ent.stage = 3;
      return this.destroyEntity(ent, hitPt, normal, dir, impulseMag, attackerId, wpnIdx);
    } else if (ratio <= 0.38) {
      ent.stage = 2;
    } else if (ratio <= 0.78) {
      ent.stage = 1;
    }

    // Détache quelques petits éclats sur une fracture importante (pas à chaque balle légère)
    let chips = null;
    if (ent.stage > prevStage && ent.mat !== "metal") {
      const chipCount = ent.mat === "glass" ? 3 : 2;
      chips = this.spawnFragments(ent, hitPt, dir, impulseMag * 0.45, chipCount, 0.55);
    }

    const ev = {
      t: "destr_hit",
      evSeq: this.nextEvSeq(),
      id: ent.id,
      kind: ent.kind,
      mat: ent.mat,
      px: r3(hitPt.x), py: r3(hitPt.y), pz: r3(hitPt.z),
      nx: r2(normal.x), ny: r2(normal.y), nz: r2(normal.z),
      wpn: wpnIdx,
      hp: Math.round(ent.hp),
      maxHp: Math.round(ent.maxHp),
      stage: ent.stage,
      cracked: ent.stage >= 1,
      chips: chips && chips.length ? chips : undefined
    };
    this.pendingEvents.push(ev);
    return ev;
  }

  // Détruit un objet de façon 100% autoritaire, crée ses fragments physiques Rapier et empêche toute double destruction
  destroyEntity(ent, hitPt, normal, dir, impulseMag, attackerId, wpnIdx = 0) {
    if (!ent || ent.destroyed) return null;
    ent.destroyed = true;
    this.stats.destructions++;

    const mat = CFG.getMaterial(ent.mat);
    const tr = ent.body ? ent.body.translation() : { x: ent.x, y: ent.y, z: ent.z };
    const cx = tr.x, cy = tr.y, cz = tr.z;

    // Retire le collider principal du monde Rapier (plus de mur invisible !)
    if (ent.collider) {
      this.colliderMap.delete(ent.collider.handle);
      try { this.world.removeCollider(ent.collider, false); } catch {}
      ent.collider = null;
    }
    if (ent.body) {
      try { this.world.removeRigidBody(ent.body); } catch {}
      ent.body = null;
    }

    // Génère les vrais fragments physiques dans Rapier
    const countRange = mat.fragCountMax - mat.fragCountMin + 1;
    const seed = ((this.evSeq + 1) * 2654435761) >>> 0;
    const rng = seededRand(seed);
    const targetCount = mat.fragCountMin + Math.floor(rng() * countRange);
    const fragDefs = this.spawnFragments(ent, hitPt || tr, dir || { x: 0, y: 1, z: 0 }, impulseMag, targetCount, 1.0, seed);

    const ev = {
      t: "destr_break",
      evSeq: this.nextEvSeq(),
      id: ent.id,
      type: ent.type,
      kind: ent.kind,
      mat: ent.mat,
      seed,
      by: attackerId || null,
      wpn: wpnIdx,
      cx: r3(cx), cy: r3(cy), cz: r3(cz),
      px: r3(hitPt ? hitPt.x : cx), py: r3(hitPt ? hitPt.y : cy), pz: r3(hitPt ? hitPt.z : cz),
      nx: r2(normal ? normal.x : 0), ny: r2(normal ? normal.y : 1), nz: r2(normal ? normal.z : 0),
      hw: ent.hw ? r2(ent.hw) : undefined,
      hh: ent.hh ? r2(ent.hh) : undefined,
      hd: ent.hd ? r2(ent.hd) : undefined,
      r: ent.r ? r2(ent.r) : undefined,
      frags: fragDefs
    };
    this.pendingEvents.push(ev);

    // Effondrement en chaîne sur les objets dynamiques posés au-dessus !
    for (const pr of this.props.values()) {
      if (!pr.destroyed && pr.dynamic && pr.body) {
        const ptr = pr.body.translation();
        if (Math.hypot(ptr.x - cx, ptr.z - cz) < 3.5 && ptr.y >= cy - 0.5) {
          pr.body.wakeUp();
        }
      }
    }

    // Réaction en chaîne si baril explosif !
    if (ent.explosive) {
      this.triggerExplosion({ x: cx, y: cy + 0.3, z: cz }, CFG.GRENADE.radius * 0.92, CFG.GRENADE.impulse, attackerId, ent.id);
    }

    return ev;
  }

  // Crée des corps rigides de fragments dans Rapier avec cap adaptatif & TTL
  spawnFragments(ent, origin, dir, impulseMag, count, sizeScale = 1.0, seed = null) {
    const R = this.RAPIER;
    const mat = CFG.getMaterial(ent.mat);
    const rng = seededRand(seed !== null ? seed : (((this.fragSeq + 1) * 1597334677) >>> 0));
    const tr = ent.body ? ent.body.translation() : { x: ent.x, y: ent.y, z: ent.z };
    const spanX = ent.hw ? ent.hw : (ent.r || 0.45);
    const spanY = ent.hh ? ent.hh : Math.max(0.4, ((ent.y1 || 2) - (ent.y0 || 0)) * 0.45);
    const spanZ = ent.hd ? ent.hd : (ent.r || 0.45);

    const out = [];
    for (let i = 0; i < count; i++) {
      // Respecte le cap adaptatif de fragments actifs en recyclant les plus anciens
      while (this.fragments.size >= this.adaptiveFragCap) {
        const oldestKey = this.fragments.keys().next().value;
        this.removeFragment(oldestKey);
      }

      const id = "f_" + (++this.fragSeq);
      const sx = clamp((mat.fragSize * sizeScale) * (0.65 + rng() * 0.95), 0.08, 0.72);
      const sy = clamp((mat.fragSize * sizeScale) * (ent.mat === "glass" ? 0.14 : (0.5 + rng() * 0.85)), 0.03, 0.55);
      const sz = clamp((mat.fragSize * sizeScale) * (0.55 + rng() * 0.95), 0.08, 0.72);

      const fx = tr.x + (rng() * 2 - 1) * Math.min(spanX * 0.8, 1.4);
      const fy = Math.max(valsourdGround(tr.x, tr.z) + sy + 0.08, tr.y + (rng() * 2 - 1) * Math.min(spanY * 0.7, 1.8));
      const fz = tr.z + (rng() * 2 - 1) * Math.min(spanZ * 0.8, 1.4);

      const q = {
        x: (rng() - 0.5) * 0.6,
        y: (rng() - 0.5) * 0.6,
        z: (rng() - 0.5) * 0.6,
        w: 1
      };
      const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1;
      q.x /= ql; q.y /= ql; q.z /= ql; q.w /= ql;

      const rb = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(fx, fy, fz)
          .setRotation(q)
          .setLinearDamping(0.32)
          .setAngularDamping(0.45)
          .setCanSleep(true)
      );
      const col = this.world.createCollider(
        R.ColliderDesc.cuboid(sx * 0.5, sy * 0.5, sz * 0.5)
          .setDensity(mat.density)
          .setFriction(mat.friction)
          .setRestitution(mat.restitution)
          .setCollisionGroups(makeGroups(CG_FRAG, CG_STATIC | CG_PROP)), // ne sature pas frag-vs-frag !
        rb
      );

      // Impulsion radiale + direction de tir
      const ox = fx - origin.x, oy = fy - origin.y, oz = fz - origin.z;
      const oLen = Math.hypot(ox, oy, oz) || 1;
      const spd = clamp((impulseMag * 0.35 + 2.8) * (0.55 + rng() * 0.85), 1.8, 16.5);
      const lv = {
        x: (ox / oLen) * spd * 0.55 + (dir.x || 0) * spd * 0.38 + (rng() - 0.5) * 2.8,
        y: 2.2 + rng() * 4.8 + (oy / oLen) * 1.4,
        z: (oz / oLen) * spd * 0.55 + (dir.z || 0) * spd * 0.38 + (rng() - 0.5) * 2.8
      };
      const av = {
        x: (rng() - 0.5) * 11,
        y: (rng() - 0.5) * 11,
        z: (rng() - 0.5) * 11
      };
      rb.setLinvel(lv, true);
      rb.setAngvel(av, true);

      const life = mat.fragLife * (0.8 + rng() * 0.45);
      this.fragments.set(id, { id, mat: ent.mat, body: rb, collider: col, sx, sy, sz, life, age: 0 });
      this.stats.fragmentsCreated++;

      out.push({
        id,
        m: ent.mat,
        s: [r2(sx), r2(sy), r2(sz)],
        p: [r2(fx), r2(fy), r2(fz)],
        q: [r2(q.x), r2(q.y), r2(q.z), r2(q.w)],
        lv: [r2(lv.x), r2(lv.y), r2(lv.z)],
        av: [r2(av.x), r2(av.y), r2(av.z)],
        life: r2(life)
      });
    }
    return out;
  }

  removeFragment(id) {
    const f = this.fragments.get(id);
    if (!f) return;
    this.fragments.delete(id);
    try { this.world.removeCollider(f.collider, false); } catch {}
    try { this.world.removeRigidBody(f.body); } catch {}
  }

  tickFragments(dt) {
    for (const [id, f] of this.fragments) {
      f.age += dt;
      if (f.age >= f.life) {
        this.removeFragment(id);
        continue;
      }
      const tr = f.body.translation();
      if (tr.y < -8 || Math.hypot(tr.x, tr.z) > 130) {
        this.removeFragment(id);
      }
    }
  }

  // Grenade physique réelle lancée par un joueur (simulé 100% côté serveur dans Rapier)
  throwGrenade(origin, dir, attackerId) {
    const R = this.RAPIER;
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const dx = dir.x / len, dy = dir.y / len, dz = dir.z / len;
    const id = "g_" + (++this.grenadeSeq);

    const rb = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(origin.x + dx * 0.65, origin.y + dy * 0.4, origin.z + dz * 0.65)
        .setLinearDamping(0.15)
        .setAngularDamping(0.35)
        .setCanSleep(false)
    );
    const col = this.world.createCollider(
      R.ColliderDesc.ball(0.16)
        .setDensity(3.2)
        .setFriction(0.55)
        .setRestitution(0.46)
        .setCollisionGroups(makeGroups(CG_PROJ, CG_STATIC | CG_PROP)),
      rb
    );
    const spd = CFG.GRENADE.throwSpeed;
    rb.setLinvel({ x: dx * spd, y: dy * spd + 4.2, z: dz * spd }, true);
    rb.setAngvel({ x: 8, y: 4, z: -6 }, true);

    const g = { id, attackerId, body: rb, collider: col, fuse: CFG.GRENADE.fuseSec };
    this.grenades.push(g);
    this.pendingEvents.push({
      t: "grenade_spawn",
      evSeq: this.nextEvSeq(),
      id,
      by: attackerId,
      p: [r2(rb.translation().x), r2(rb.translation().y), r2(rb.translation().z)],
      lv: [r2(dx * spd), r2(dy * spd + 4.2), r2(dz * spd)],
      fuse: CFG.GRENADE.fuseSec
    });
    return g;
  }

  tickGrenades(dt) {
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.fuse -= dt;
      if (g.fuse <= 0) {
        const pos = g.body.translation();
        const center = { x: pos.x, y: pos.y + 0.15, z: pos.z };
        try { this.world.removeCollider(g.collider, false); } catch {}
        try { this.world.removeRigidBody(g.body); } catch {}
        this.grenades.splice(i, 1);
        this.triggerExplosion(center, CFG.GRENADE.radius, CFG.GRENADE.impulse, g.attackerId, g.id);
      }
    }
  }

  // Explosion autoritaire : onde de choc radiale Rapier + destruction + fragments + notification
  triggerExplosion(center, radius, impulsePower, attackerId, sourceId = null) {
    this.stats.explosions++;
    const ev = {
      t: "explosion",
      evSeq: this.nextEvSeq(),
      sourceId,
      by: attackerId || null,
      x: r3(center.x), y: r3(center.y), z: r3(center.z),
      r: r2(radius)
    };
    this.pendingEvents.push(ev);

    // 1. Props (impulsion + dégâts radiaux selon matériau)
    for (const pr of this.props.values()) {
      if (pr.destroyed || pr.id === sourceId) continue;
      const tr = pr.body ? pr.body.translation() : { x: pr.initX, y: pr.initY, z: pr.initZ };
      const dx = tr.x - center.x, dy = tr.y - center.y, dz = tr.z - center.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > radius) continue;
      const k = 1 - dist / radius;
      const invD = 1 / Math.max(0.25, dist);
      const dir = { x: dx * invD, y: (dy + 0.5) * invD, z: dz * invD };

      if (pr.dynamic && pr.body) {
        pr.body.wakeUp();
        const imp = impulsePower * k * k;
        pr.body.applyImpulse({ x: dir.x * imp, y: dir.y * imp + imp * 0.45, z: dir.z * imp }, true);
      }
      const mat = CFG.getMaterial(pr.mat);
      const dmg = Math.round(CFG.GRENADE.maxStructDmg * k * mat.blastMult);
      if (dmg > 8) {
        this.damageEntity(pr, dmg, tr, dir, impulsePower * k, attackerId, "explosion", 1, dir);
      }
    }

    // 2. Structures statiques de Valsourd proches
    for (const st of this.structures.values()) {
      if (st.destroyed) continue;
      const dx = st.x - center.x, dy = st.y - center.y, dz = st.z - center.z;
      const span = st.r !== undefined ? st.r : Math.max(st.hw, st.hd);
      const dist = Math.hypot(dx, dy, dz) - span * 0.5;
      if (dist > radius) continue;
      const k = clamp(1 - Math.max(0, dist) / radius, 0, 1);
      const invD = 1 / Math.max(0.25, Math.hypot(dx, dy, dz));
      const dir = { x: dx * invD, y: (dy + 0.4) * invD, z: dz * invD };
      const mat = CFG.getMaterial(st.mat);
      const dmg = Math.round(CFG.GRENADE.maxStructDmg * k * mat.blastMult);
      if (dmg > 20) {
        this.damageEntity(st, dmg, { x: st.x, y: Math.min(st.y1, center.y + 0.8), z: st.z }, dir, impulsePower * k, attackerId, "explosion", 1, dir);
      }
    }

    // 3. Projette aussi les fragments existants
    for (const f of this.fragments.values()) {
      const tr = f.body.translation();
      const dx = tr.x - center.x, dy = tr.y - center.y, dz = tr.z - center.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < radius) {
        const k = 1 - dist / radius;
        const invD = 1 / Math.max(0.25, dist);
        f.body.wakeUp();
        f.body.applyImpulse({ x: dx * invD * impulsePower * 0.25 * k, y: impulsePower * 0.2 * k, z: dz * invD * impulsePower * 0.25 * k }, true);
      }
    }

    return ev;
  }

  // Delta snapshot optimisé : n'envoie QUE les objets dynamiques éveillés/en mouvement !
  getPhysDelta() {
    const props = [];
    const frags = [];
    const grens = [];
    let sleeping = 0, active = 0;

    for (const pr of this.props.values()) {
      if (pr.destroyed || !pr.dynamic || !pr.body) continue;
      if (pr.body.isSleeping()) { sleeping++; continue; }
      active++;
      const tr = pr.body.translation();
      const rot = pr.body.rotation();
      props.push([pr.id, r2(tr.x), r2(tr.y), r2(tr.z), r2(rot.x), r2(rot.y), r2(rot.z), r2(rot.w)]);
    }

    for (const f of this.fragments.values()) {
      if (f.body.isSleeping()) { sleeping++; continue; }
      active++;
      const tr = f.body.translation();
      const rot = f.body.rotation();
      frags.push([f.id, r2(tr.x), r2(tr.y), r2(tr.z), r2(rot.x), r2(rot.y), r2(rot.z), r2(rot.w)]);
    }

    for (const g of this.grenades) {
      const tr = g.body.translation();
      grens.push([g.id, r2(tr.x), r2(tr.y), r2(tr.z)]);
    }

    this.stats.activeBodies = active;
    this.stats.sleepingBodies = sleeping;

    if (!props.length && !frags.length && !grens.length) return null;
    return { t: "phys_snap", p: props, f: frags, g: grens };
  }

  // Vide les événements accumulés pour envoi groupé (batching réseau)
  drainEvents() {
    const evs = this.pendingEvents;
    const cols = this.pendingCollisions;
    this.pendingEvents = [];
    this.pendingCollisions = [];
    return { events: evs, collisions: cols };
  }

  // État complet initial pour tout joueur qui rejoint ou se reconnecte
  getSyncState() {
    const destroyedStructures = [];
    const damagedStructures = [];
    for (const st of this.structures.values()) {
      if (st.destroyed) destroyedStructures.push(st.id);
      else if (st.stage > 0) damagedStructures.push({ id: st.id, hp: Math.round(st.hp), maxHp: Math.round(st.maxHp), stage: st.stage });
    }

    const props = [];
    for (const pr of this.props.values()) {
      if (pr.destroyed) continue;
      const tr = pr.body.translation();
      const rot = pr.body.rotation();
      props.push({
        id: pr.id, tpl: pr.tpl, kind: pr.kind, mat: pr.mat,
        dyn: pr.dynamic, exp: pr.explosive,
        hw: pr.hw, hh: pr.hh, hd: pr.hd, r: pr.r,
        hp: Math.round(pr.hp), maxHp: Math.round(pr.maxHp), stage: pr.stage,
        p: [r2(tr.x), r2(tr.y), r2(tr.z)],
        q: [r2(rot.x), r2(rot.y), r2(rot.z), r2(rot.w)]
      });
    }

    const frags = [];
    for (const f of this.fragments.values()) {
      const tr = f.body.translation();
      const rot = f.body.rotation();
      frags.push({
        id: f.id, m: f.mat,
        s: [r2(f.sx), r2(f.sy), r2(f.sz)],
        p: [r2(tr.x), r2(tr.y), r2(tr.z)],
        q: [r2(rot.x), r2(rot.y), r2(rot.z), r2(rot.w)],
        life: r2(Math.max(0.5, f.life - f.age))
      });
    }

    return {
      evSeq: this.evSeq,
      destroyedStructures,
      damagedStructures,
      props,
      frags
    };
  }

  getMetrics() {
    return {
      ...this.stats,
      avgStepMs: r3(this.avgStepMs),
      activeFragments: this.fragments.size,
      adaptiveFragCap: this.adaptiveFragCap,
      aliveProps: [...this.props.values()].filter((p) => !p.destroyed).length,
      destroyedStructures: [...this.structures.values()].filter((s) => s.destroyed).length
    };
  }

  reset() {
    this.buildWorld();
  }
}

module.exports = { ServerPhysicsEngine, classifyValsourdCollider, seededRand };
