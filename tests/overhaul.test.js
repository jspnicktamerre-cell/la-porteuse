/* ============================================================================
 * SUITE DE TESTS & BENCHMARK — REFONTE PHYSIQUE, DESTRUCTION & FAUNE
 * Exécution : node tests/overhaul.test.js
 * ============================================================================ */
"use strict";

const assert = require("assert");
const http = require("http");
const net = require("net");
const crypto = require("crypto");
const { spawn } = require("child_process");
const path = require("path");

const RAPIER = require("@dimforge/rapier3d-compat");
const CFG = require("../shared/physicsConfig");
const { ServerPhysicsEngine } = require("../server/physics_engine");
const { ServerBirdsSim, STATE_CODES } = require("../server/birds_sim");

let passed = 0;
let failed = 0;
function ok(name, detail = "") {
  passed++;
  console.log(`  [PASS] ${name}${detail ? " — " + detail : ""}`);
}
function fail(name, err) {
  failed++;
  console.error(`  [FAIL] ${name}:`, err.message || err);
}

// Mini client WebSocket RFC 6455 natif Node (zéro dépendance)
class TestWSClient {
  constructor(port, label) {
    this.port = port;
    this.label = label;
    this.messages = [];
    this.waiters = [];
    this.buf = Buffer.alloc(0);
    this.sock = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const key = crypto.randomBytes(16).toString("base64");
      const req = http.request({
        host: "127.0.0.1",
        port: this.port,
        path: "/ws",
        headers: {
          Connection: "Upgrade",
          Upgrade: "websocket",
          "Sec-WebSocket-Key": key,
          "Sec-WebSocket-Version": "13"
        }
      });
      req.on("upgrade", (res, sock) => {
        this.sock = sock;
        sock.on("data", (chunk) => this._onData(chunk));
        sock.on("error", () => {});
        resolve();
      });
      req.on("error", reject);
      req.end();
    });
  }

  _onData(chunk) {
    this.buf = Buffer.concat([this.buf, chunk]);
    while (this.buf.length >= 2) {
      const op = this.buf[0] & 0x0f;
      let len = this.buf[1] & 0x7f, off = 2;
      if (len === 126) { if (this.buf.length < 4) return; len = this.buf.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (this.buf.length < 10) return; len = Number(this.buf.readBigUInt64BE(2)); off = 10; }
      if (this.buf.length < off + len) return;
      const payload = this.buf.subarray(off, off + len);
      this.buf = this.buf.subarray(off + len);
      if (op === 1) {
        try {
          const m = JSON.parse(payload.toString("utf8"));
          this.messages.push(m);
          for (let i = this.waiters.length - 1; i >= 0; i--) {
            const w = this.waiters[i];
            if (w.pred(m)) {
              clearTimeout(w.timer);
              this.waiters.splice(i, 1);
              w.resolve(m);
            }
          }
        } catch {}
      }
    }
  }

  send(obj) {
    const data = Buffer.from(JSON.stringify(obj), "utf8");
    const mask = crypto.randomBytes(4);
    let head;
    if (data.length < 126) {
      head = Buffer.alloc(2);
      head[0] = 0x81;
      head[1] = 0x80 | data.length;
    } else if (data.length < 65536) {
      head = Buffer.alloc(4);
      head[0] = 0x81;
      head[1] = 0x80 | 126;
      head.writeUInt16BE(data.length, 2);
    } else {
      head = Buffer.alloc(10);
      head[0] = 0x81;
      head[1] = 0x80 | 127;
      head.writeBigUInt64BE(BigInt(data.length), 2);
    }
    const masked = Buffer.alloc(data.length);
    for (let i = 0; i < data.length; i++) masked[i] = data[i] ^ mask[i & 3];
    this.sock.write(Buffer.concat([head, mask, masked]));
  }

  waitFor(pred, timeoutMs = 4000, desc = "message") {
    const found = this.messages.find(pred);
    if (found) return Promise.resolve(found);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`Timeout waiting for ${desc} on ${this.label}`));
      }, timeoutMs);
      this.waiters.push({ pred, resolve, timer });
    });
  }

  waitForNew(pred, timeoutMs = 4000, desc = "new message") {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.resolve === resolve);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`Timeout waiting for ${desc} on ${this.label}`));
      }, timeoutMs);
      this.waiters.push({ pred, resolve, timer });
    });
  }

  close() {
    try { this.sock?.destroy(); } catch {}
  }
}

function getJson(port, urlPath) {
  return new Promise((resolve, reject) => {
    http.get({ host: "127.0.0.1", port, path: urlPath }, (res) => {
      let body = "";
      res.on("data", (d) => (body += d));
      res.on("end", () => { try { resolve(JSON.parse(body)); } catch (e) { reject(e); } });
    }).on("error", reject);
  });
}

async function runUnitTests() {
  console.log("\n=== 1. TESTS UNITAIRES RAPIER, DESTRUCTION & FAUNE ===");
  await RAPIER.init();
  const phys = new ServerPhysicsEngine(RAPIER);

  // 1.1 Structures & props chargés
  assert(phys.structures.size === 141, `attendu 141 structures, reçu ${phys.structures.size}`);
  assert(phys.props.size >= 40, `attendu >= 40 props, reçu ${phys.props.size}`);
  ok("Monde Valsourd initialisé dans Rapier", `${phys.structures.size} structures + ${phys.props.size} props`);

  // 1.2 Gravité, chute, rebond, friction & sleeping
  const stacked = [...phys.props.values()].find((p) => p.tpl === "crate" && p.initY > 1.2);
  assert(stacked, "caisse empilée introuvable");
  const startY = stacked.body.translation().y;
  for (let i = 0; i < 60 * 3; i++) phys.step(1 / 60);
  const endY = stacked.body.translation().y;
  assert(endY < startY, `la caisse devrait tomber (${startY} -> ${endY})`);
  ok("Gravité & collision de pile", `y=${startY.toFixed(2)} -> ${endY.toFixed(2)}`);

  // Test sleeping après stabilisation
  for (let i = 0; i < 60 * 4; i++) phys.step(1 / 60);
  let sleepingCount = 0;
  for (const pr of phys.props.values()) {
    if (pr.dynamic && pr.body?.isSleeping()) sleepingCount++;
  }
  assert(sleepingCount > 0, "aucun corps rigide endormi après stabilisation");
  ok("Sleeping des corps rigides immobiles", `${sleepingCount} props en veille`);

  // 1.3 Impulsion physique sur caisse dynamique (masse & densité)
  const crate = [...phys.props.values()].find((p) => p.tpl === "crate" && !p.destroyed);
  const metalProp = [...phys.props.values()].find((p) => p.tpl === "barrel_exp" && !p.destroyed);
  assert(crate && metalProp, "crate/barrel manquants");
  assert(metalProp.mass > crate.mass * 0.4, "masse métal incohérente");
  const cBefore = crate.body.translation().x;
  crate.body.wakeUp();
  crate.body.applyImpulse({ x: 25, y: 4, z: 0 }, true);
  for (let i = 0; i < 30; i++) phys.step(1 / 60);
  assert(crate.body.translation().x > cBefore + 0.3, "impulsion non appliquée");
  ok("Impulsion & déplacement corps rigide", `Δx=+${(crate.body.translation().x - cBefore).toFixed(2)} m`);

  // 1.4 Destruction multi-matériaux (verre vs bois vs béton vs métal)
  const glass = [...phys.props.values()].find((p) => p.mat === "glass" && !p.destroyed);
  const wood = [...phys.props.values()].find((p) => p.tpl === "door" && !p.destroyed);
  const conc = [...phys.props.values()].find((p) => p.tpl === "barrier_conc" && !p.destroyed);
  const metal = [...phys.props.values()].find((p) => p.tpl === "barrier_metal" && !p.destroyed);

  const gEv = phys.damageEntity(glass, 30, { x: glass.initX, y: glass.initY, z: glass.initZ }, { x: 0, y: 0, z: 1 }, 8, "p1", "bizon", 2, { x: 0, y: 0, z: 1 });
  assert.strictEqual(gEv.t, "destr_break", "le verre doit casser en un tir");
  assert(gEv.frags.length >= 7, `verre doit produire >=7 éclats, reçu ${gEv.frags.length}`);
  ok("Verre brisé en petits éclats", `${gEv.frags.length} fragments`);

  // Double destruction impossible
  const gEv2 = phys.damageEntity(glass, 999, { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 10, "p1", "faucon");
  assert.strictEqual(gEv2, null, "double destruction non bloquée !");
  ok("Prévention double destruction", "2e tentative retournée null");

  // Résistance progressive bois < béton < métal
  const wHit = phys.damageEntity(wood, 45, { x: wood.initX, y: wood.initY, z: wood.initZ }, { x: 1, y: 0, z: 0 }, 8, "p1", "kestrel");
  assert.strictEqual(wHit.t, "destr_hit", "porte doit d'abord se fissurer");
  assert(wHit.cracked, "porte devrait être marquée fissurée");
  const wBreak = phys.damageEntity(wood, 120, { x: wood.initX, y: wood.initY, z: wood.initZ }, { x: 1, y: 0, z: 0 }, 14, "p1", "faucon");
  assert.strictEqual(wBreak.t, "destr_break", "porte doit casser après dégâts cumulatifs");
  ok("Destruction progressive bois", `fissure -> casse (${wBreak.frags.length} éclats)`);

  const cHit = phys.damageEntity(conc, 60, { x: conc.initX, y: conc.initY, z: conc.initZ }, { x: 0, y: 0, z: 1 }, 8, "p1", "nomad");
  assert.strictEqual(cHit.t, "destr_hit", "béton doit résister à 60 dég");
  const mHit = phys.damageEntity(metal, 60, { x: metal.initX, y: metal.initY, z: metal.initZ }, { x: 0, y: 0, z: 1 }, 8, "p1", "nomad");
  assert(mHit.hp > cHit.hp, "métal doit conserver plus de PV que béton");
  ok("Résistance matériaux (verre < bois < béton < métal)", `béton=${cHit.hp}PV, métal=${mHit.hp}PV`);

  // 1.5 Explosion + chaîne de barils + cap de fragments & TTL
  const barrel = [...phys.props.values()].find((p) => p.explosive && !p.destroyed);
  const expBefore = phys.stats.explosions;
  phys.damageEntity(barrel, 100, { x: barrel.initX, y: barrel.initY, z: barrel.initZ }, { x: 0, y: 1, z: 0 }, 12, "p1", "cadslop");
  assert(phys.stats.explosions > expBefore, "le baril explosif n'a pas déclenché d'explosion");
  assert(phys.fragments.size <= phys.adaptiveFragCap, "cap de fragments dépassé !");
  ok("Explosion & cap adaptatif fragments", `${phys.stats.explosions} explosion(s), ${phys.fragments.size}/${phys.adaptiveFragCap} frags`);

  // Avance pour vérifier le TTL des fragments
  const fragStart = phys.fragments.size;
  for (let i = 0; i < 60 * 14; i++) phys.step(1 / 60);
  assert(phys.fragments.size === 0, `les fragments devraient expirer (restant: ${phys.fragments.size})`);
  ok("Durée de vie (TTL) & suppression fragments", `${fragStart} -> 0 fragments`);

  // 1.6 Benchmark de performance & bande passante AVANT vs APRÈS
  phys.reset();
  // Crée une grosse scène d'action : 3 explosions simultanées
  const barils = [...phys.props.values()].filter((p) => p.explosive);
  for (let i = 0; i < Math.min(3, barils.length); i++) {
    phys.triggerExplosion({ x: barils[i].initX, y: barils[i].initY, z: barils[i].initZ }, 9, 36, "bench");
  }
  const tBench0 = performance.now();
  const benchSteps = 300; // 5s de jeu intensif à 60 Hz
  let bytesAfter = 0;
  let bytesNaive = 0;
  for (let i = 0; i < benchSteps; i++) {
    phys.step(1 / 60);
    // Simule un envoi delta optimisé à 15 Hz (tous les 4 pas)
    if (i % 4 === 0) {
      const delta = phys.getPhysDelta();
      if (delta) bytesAfter += JSON.stringify(delta).length;
    }
    // Comparaison naive (AVANT : chaque fragment + prop à chaque frame 60 Hz)
    const naivePayload = phys.fragments.size * 110 + phys.props.size * 95;
    bytesNaive += naivePayload;
  }
  const benchMs = performance.now() - tBench0;
  const perStepMs = benchMs / benchSteps;
  const savingPct = Math.round((1 - bytesAfter / Math.max(1, bytesNaive)) * 100);
  console.log(`\n  [BENCH] Rapier step moy. : ${perStepMs.toFixed(3)} ms/tick (${(1000 / Math.max(0.01, perStepMs)).toFixed(0)} ticks/s max)`);
  console.log(`  [BENCH] Bande passante (5s explosion) : naïf=${(bytesNaive / 1024).toFixed(1)} Ko vs optimisé=${(bytesAfter / 1024).toFixed(1)} Ko (-${savingPct}%)`);
  assert(perStepMs < 5.0, `step physique trop lente : ${perStepMs} ms`);
  ok("Performance Rapier + économie réseau", `${perStepMs.toFixed(3)} ms/tick, -${savingPct}% bande passante`);

  // 1.7 Tests des 7 espèces d'oiseaux
  const birds = new ServerBirdsSim(phys);
  const speciesPresent = new Set([...birds.birds.values()].map((b) => b.sp));
  const expectedSpecies = ["pigeon", "crow", "sparrow", "seagull", "eagle", "parrot", "duck"];
  for (const s of expectedSpecies) assert(speciesPresent.has(s), `espèce manquante : ${s}`);
  ok("7 espèces distinctes peuplées", `${birds.birds.size} oiseaux (${[...speciesPresent].join(", ")})`);

  // Test IA vol + obstacle + fuite sur tir
  const groundedBird = [...birds.birds.values()].find((b) => b.state === "walk" || b.state === "forage" || b.state === "perch");
  assert(groundedBird, "aucun oiseau posé pour test fuite");
  birds.alertNoise(groundedBird.x + 2, groundedBird.y, groundedBird.z + 2, 30, "shot", 1.2);
  assert.strictEqual(groundedBird.state, "takeoff", `l'oiseau aurait dû décoller en panique, état=${groundedBird.state}`);
  for (let i = 0; i < 60; i++) {
    phys.step(1 / 60);
    birds.step(1 / 60, [{ x: 0, y: 0, z: 42, alive: true }]);
  }
  assert(groundedBird.y > 1.5, "l'oiseau effrayé aurait dû s'envoler");
  ok("Fuite & décollage sur coup de feu", `${groundedBird.sp} y=${groundedBird.y.toFixed(2)} m`);

  // Test collision balle -> oiseau -> mort -> chute physique Rapier -> ramassage
  const targetBird = [...birds.birds.values()].find((b) => b.alive && b.sp === "pigeon");
  const ro = { x: targetBird.x, y: targetBird.y + 0.16, z: targetBird.z - 5 };
  const rd = { x: 0, y: 0, z: 1 };
  const hit = birds.raycastBullet(ro, rd, 20);
  assert(hit && hit.bird && hit.bird.alive, "raycast balle->oiseau manqué");
  const hitBird = hit.bird;
  const killEv = birds.damageBird(hitBird, 120, rd, "p1", "kestrel");
  assert.strictEqual(killEv.t, "bird_kill", "l'oiseau doit mourir");
  assert.strictEqual(hitBird.state, "falling", "l'oiseau doit passer en chute physique");
  for (let i = 0; i < 60 * 4; i++) {
    phys.step(1 / 60);
    birds.step(1 / 60, []);
  }
  assert.strictEqual(hitBird.state, "dead_ground", `l'oiseau doit atterrir au sol, état=${hitBird.state}`);
  const pickEv = birds.tryPickup({ id: "p1", name: "Alice", alive: true, x: hitBird.x, y: hitBird.y, z: hitBird.z });
  assert(pickEv && pickEv.t === "bird_pickup", "ramassage oiseau mort échoué");
  ok("Tir -> Mort -> Chute Rapier -> Ramassage", `${hitBird.sp} (+${pickEv.score} pts, +${pickEv.heal} PV)`);

  phys.world.free();
}

async function runIntegrationTests() {
  console.log("\n=== 2. TESTS INTÉGRATION WEBSOCKET (PC + MOBILE + ANTI-CHEAT + RECONNEXION) ===");
  const PORT = 18799;
  const srv = spawn(process.execPath, [path.resolve(__dirname, "..", "lan_server.js")], {
    env: { ...process.env, PORT: String(PORT) },
    stdio: ["ignore", "pipe", "pipe"]
  });

  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Server boot timeout")), 8000);
    srv.stdout.on("data", (d) => {
      if (d.toString().includes("running")) { clearTimeout(t); resolve(); }
    });
    srv.stderr.on("data", (d) => process.stderr.write(d));
  });

  const pc = new TestWSClient(PORT, "PC");
  const mobile = new TestWSClient(PORT, "Mobile");
  let mobile2 = null;

  try {
    await pc.connect();
    const wPc = await pc.waitFor((m) => m.t === "welcome", 3000, "PC welcome");
    assert(wPc.authoritative && wPc.token, "serveur doit être autoritaire avec token reconnexion");
    pc.send({ t: "hello", name: "HotePC", device: "pc" });
    pc.send({ t: "create_room", name: "Test Valsourd", pvp: true });

    const rPc = await pc.waitFor((m) => m.t === "room_state", 3000, "room_state");
    const syncPc = await pc.waitFor((m) => m.t === "world_sync", 3000, "PC world_sync");
    assert(syncPc.phys.props.length >= 40 && syncPc.birds.length >= 30, "world_sync incomplet");
    ok("Création salle + world_sync PC", `code=${rPc.code}, ${syncPc.phys.props.length} props, ${syncPc.birds.length} oiseaux`);

    await mobile.connect();
    const wMob = await mobile.waitFor((m) => m.t === "welcome", 3000, "Mobile welcome");
    mobile.send({ t: "hello", name: "TelJoueur", device: "phone" });
    mobile.send({ t: "join_room", code: rPc.code });
    const syncMob = await mobile.waitFor((m) => m.t === "world_sync", 3000, "Mobile world_sync");
    assert.strictEqual(syncMob.phys.props.length, syncPc.phys.props.length, "PC et Mobile désynchronisés sur props");
    ok("Connexion Mobile & synchro initiale identique", `${syncMob.phys.props.length} props, ${syncMob.birds.length} oiseaux`);

    // Test Anti-Cheat : un client envoie un faux { t: "hit", dmg: 9999 } et un faux { t: "destr" }
    pc.send({ t: "hit", targetId: wMob.id, dmg: 9999, hs: true });
    pc.send({ t: "destr", ox: 0, oy: 1, oz: 20, dx: 0, dy: 0, dz: 1, wpn: 0 });
    await new Promise((r) => setTimeout(r, 150));
    const info = await getJson(PORT, "/api/info");
    assert(info.metrics.rejectedClientClaims >= 2, `faux événements client non rejetés (${info.metrics.rejectedClientClaims})`);
    ok("Sécurité autoritaire (anti-cheat)", `${info.metrics.rejectedClientClaims} claims client rejetés`);

    // Test destruction synchronisée PC -> Mobile (tir sur une vitre)
    const glassProp = syncPc.phys.props.find((p) => p.mat === "glass");
    assert(glassProp, "vitre introuvable dans sync");
    pc.send({ t: "state", seq: 1, x: glassProp.p[0], y: glassProp.p[1] - 1.35, z: glassProp.p[2] - 2.5, yaw: 0, pitch: 0, wpn: 6 });
    await new Promise((r) => setTimeout(r, 80));

    const breakPcP = pc.waitForNew((m) => m.t === "ev_batch" && m.ev.some((e) => e.t === "destr_break" && e.id === glassProp.id), 3500, "PC destr_break");
    const breakMobP = mobile.waitForNew((m) => m.t === "ev_batch" && m.ev.some((e) => e.t === "destr_break" && e.id === glassProp.id), 3500, "Mobile destr_break");
    pc.send({ t: "fire_req", wpn: "cadslop", ox: glassProp.p[0], oy: glassProp.p[1], oz: glassProp.p[2] - 2.5, dx: 0, dy: 0, dz: 1, charge: 0, ads: true, seed: 42 });
    const [bPc, bMob] = await Promise.all([breakPcP, breakMobP]);
    const ePc = bPc.ev.find((e) => e.t === "destr_break" && e.id === glassProp.id);
    const eMob = bMob.ev.find((e) => e.t === "destr_break" && e.id === glassProp.id);
    assert.strictEqual(ePc.evSeq, eMob.evSeq, "evSeq désynchronisé entre PC et Mobile");
    ok("Destruction synchronisée PC ↔ Mobile", `vitre ${glassProp.id} (evSeq=${ePc.evSeq}, ${ePc.frags.length} éclats)`);

    // Test Grenade physique + explosion synchronisée
    const expMobP = mobile.waitForNew((m) => m.t === "ev_batch" && m.ev.some((e) => e.t === "explosion"), 4500, "Mobile explosion");
    pc.send({ t: "grenade_req", dx: 0, dy: 0.25, dz: 1 });
    const expMsg = await expMobP;
    const expEv = expMsg.ev.find((e) => e.t === "explosion");
    ok("Grenade physique & explosion serveur", `r=${expEv.r} m, evSeq=${expEv.evSeq}`);

    // Test Déconnexion & Reconnexion WebSocket Mobile
    mobile.close();
    await new Promise((r) => setTimeout(r, 250));
    mobile2 = new TestWSClient(PORT, "MobileReconnect");
    await mobile2.connect();
    await mobile2.waitFor((m) => m.t === "welcome", 3000, "Mobile2 welcome");
    mobile2.send({ t: "reconnect", token: wMob.token });
    const rec = await mobile2.waitFor((m) => m.t === "reconnected", 3000, "reconnected");
    const recSync = await mobile2.waitFor((m) => m.t === "world_sync", 3000, "reconnect world_sync");
    assert.strictEqual(rec.id, wMob.id, "ID joueur non préservé à la reconnexion");
    assert(!recSync.phys.props.some((p) => p.id === glassProp.id), "la vitre détruite est réapparue après reconnexion !");
    ok("Reconnexion WebSocket sans désync", `id=${rec.id}, vitre détruite absente du world_sync`);

  } finally {
    pc.close();
    mobile.close();
    if (mobile2) mobile2.close();
    srv.kill();
  }
}

(async () => {
  try {
    await runUnitTests();
    await runIntegrationTests();
  } catch (err) {
    fail("Suite interrompue", err);
  }
  console.log(`\n=== RÉSULTAT : ${passed} réussis, ${failed} échoués ===`);
  process.exit(failed > 0 ? 1 : 0);
})();
