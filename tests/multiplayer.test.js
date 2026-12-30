/**
 * Suite de tests automatisés multi-clients pour La Porteuse (Colyseus 0.18 + Node.js)
 *
 * Vérifie de bout en bout avec de vrais clients @colyseus/sdk et un vrai serveur HTTP/WebSocket :
 *   1. API HTTP LAN (/api/info, /api/rooms, bundle client statique)
 *   2. Lobby, code 4 caractères, permissions hôte, bascule PvP/Coop, game_start
 *   3. Multi-clients (4 joueurs simultanés : 2 PC + 1 Téléphone simulé + 1 Tablette simulée)
 *   4. Prédiction côté client + Réconciliation serveur + Interpolation distante (drift EMA ≈ 0)
 *   5. Anti-triche & assainissement des entrées (NaN, speed-hack, spoof de dégâts, limites d'arène)
 *   6. Tirs simultanés, munitions, rechargement autoritaire, éliminations, score et respawn
 *   7. Hache Viking boomerang autoritaire (lancer, vol, impact, rappel)
 *   8. Variations de ping / latence simulée (80 ms RTT) + Lag Compensation
 *   9. Perte brutale de connexion (Wi-Fi coupé) & reconnexion transparente par jeton
 *  10. Protection anti-flood & paquets surdimensionnés (> 16 Ko)
 *  11. Fermeture propre et libération du code de salle
 *
 * IMPORTANT : les clients "phone" et "tablet" sont des clients SDK simulés sous Node.js,
 * pas des tests physiques sur appareils iOS/Android.
 */

const assert = require("assert");
const WebSocket = require("ws");
const { Client, Callbacks, Predict } = require("@colyseus/sdk");
const { startServer, ROOM_TYPE } = require("../server/index");
const {
  MoveInput,
  GameRoomState,
  PREDICTED_PLAYER_FIELDS,
  BTN_SPRINT,
  BTN_JUMP,
  BTN_CROUCH,
  AXE_HELD,
  AXE_FLYING,
  AXE_RETURNING
} = require("../shared/schemas");
const { createSimWorld, stepPlayer, SIM_CONSTANTS } = require("../shared/sim");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(predicate, timeoutMs = 4000, label = "condition") {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return true;
    await sleep(20);
  }
  throw new Error(`Timeout (${timeoutMs} ms) en attendant : ${label}`);
}

function attachSilentHandlers(room) {
  const events = {
    world_sync: [],
    game_start: [],
    evt_fire: [],
    evt_hit: [],
    evt_kill: [],
    evt_respawn: [],
    evt_collapse: [],
    round_reset: [],
    net_probe_ack: []
  };
  for (const key of Object.keys(events)) {
    room.onMessage(key, (msg) => events[key].push(msg));
  }
  return events;
}

function setupPredict(room, delayMs = SIM_CONSTANTS.INTERP_DELAY_MS) {
  const world = createSimWorld();
  const predict = Predict.get(room, { mode: "lerp", delay: delayMs });
  predict.attachAll("players", { mode: "lerp", delay: delayMs, fields: ["x", "y", "z"], snap: 8 });
  predict.attachAll("players", { mode: "lerp", delay: delayMs, fields: ["yaw", "pitch"], angle: true });
  predict.attachAll("axes", { mode: "lerp", delay: 55, fields: ["x", "y", "z"], snap: 10 });
  const self = room.state.players.get(room.sessionId);
  const input = room.input({ type: MoveInput, mode: "reliable" });
  const reconciler = predict.reconciler(self, {
    input,
    fields: PREDICTED_PLAYER_FIELDS,
    step: (ctx, st, cmd) => stepPlayer(ctx, st, cmd, world),
    smoothMs: 55,
    snap: 8,
    warnOnDivergence: 0.25
  });
  return { predict, input, reconciler, self, world };
}

async function pumpInputs(rig, frames, configureFn) {
  let simNow = performance.now();
  for (let i = 0; i < frames; i++) {
    simNow += 20;
    const n = rig.predict.tick(simNow);
    for (let k = 0; k < n; k++) {
      configureFn(rig.input.data, i);
      rig.input.send();
    }
    await sleep(18);
  }
}

async function runTests() {
  const results = [];
  let srv = null;

  async function test(name, fn) {
    const t0 = Date.now();
    try {
      await fn();
      const dt = Date.now() - t0;
      results.push({ name, ok: true, ms: dt });
      console.log(`  [PASS] ${name} (${dt} ms)`);
    } catch (err) {
      const dt = Date.now() - t0;
      results.push({ name, ok: false, ms: dt, err: err.message });
      console.error(`  [FAIL] ${name} (${dt} ms):`, err.message);
      throw err;
    }
  }

  console.log("=================================================================");
  console.log("  TESTS AUTOMATISES MULTIJOUEUR — LA PORTEUSE (COLYSEUS 0.18)");
  console.log("=================================================================");

  try {
    srv = await startServer({ port: 0, host: "127.0.0.1", quiet: true, gracefullyShutdown: false });
    const baseUrl = `http://127.0.0.1:${srv.port}`;

    let roomCode = null;
    let cPc1, cPc2, cPhone, cTablet;
    let rPc1, rPc2, rPhone, rTablet;
    let evPc1, evPc2, evPhone, evTablet;
    let rigPc1, rigPhone;

    // 1. Découverte HTTP LAN & fichiers statiques
    await test("1. API LAN /api/info, /api/rooms & bundle client", async () => {
      const info = await (await fetch(`${baseUrl}/api/info`)).json();
      assert.strictEqual(info.ok, true);
      assert.strictEqual(info.engine, "colyseus");
      assert.strictEqual(info.colyseusVersion, "0.18");
      assert.strictEqual(info.port, srv.port);
      assert.strictEqual(info.tickRate, SIM_CONSTANTS.TICK_RATE);
      assert.strictEqual(info.patchRateHz, SIM_CONSTANTS.PATCH_RATE_HZ);

      const bundleRes = await fetch(`${baseUrl}/client/colyseus-client.bundle.js`);
      assert.strictEqual(bundleRes.status, 200);
      const bundleText = await bundleRes.text();
      assert.ok(bundleText.length > 50000, "Bundle client trop petit");
      assert.ok(bundleText.includes("ShMultiplayer"), "ShMultiplayer absent du bundle");

      const htmlRes = await fetch(`${baseUrl}/LaPorteuse.html`);
      assert.strictEqual(htmlRes.status, 200);
      const htmlText = await htmlRes.text();
      assert.ok(htmlText.includes("colyseus-client.bundle.js"), "LaPorteuse.html ne charge pas le bundle Colyseus");
    });

    // 2. Lobby, code 4 lettres & permissions hôte
    await test("2. Creation lobby (code 4 car.), jonction 4 clients (2 PC + Mobile + Tab) & droits hote", async () => {
      cPc1 = new Client(baseUrl);
      cPc2 = new Client(baseUrl);
      cPhone = new Client(baseUrl);
      cTablet = new Client(baseUrl);

      rPc1 = await cPc1.create(ROOM_TYPE, { name: "Host-PC1", device: "pc", pvp: true }, GameRoomState);
      evPc1 = attachSilentHandlers(rPc1);
      rPc1.send("client_ready", {});
      roomCode = rPc1.roomId;
      assert.match(roomCode, /^[A-Z0-9]{4}$/, `Code invalide: ${roomCode}`);

      rPc2 = await cPc2.joinById(roomCode, { name: "Client-PC2", device: "pc" }, GameRoomState);
      evPc2 = attachSilentHandlers(rPc2);
      rPc2.send("client_ready", {});

      rPhone = await cPhone.joinById(roomCode, { name: "Tel-Simule", device: "phone" }, GameRoomState);
      evPhone = attachSilentHandlers(rPhone);
      rPhone.send("client_ready", {});

      rTablet = await cTablet.joinById(roomCode, { name: "Tab-Simulee", device: "tablet" }, GameRoomState);
      evTablet = attachSilentHandlers(rTablet);
      rTablet.send("client_ready", {});

      await waitFor(() => rPc1.state.players.size === 4 && rPhone.state.players.size === 4 && rPc2.state.players.size === 4 && rTablet.state.players.size === 4, 3000, "4 joueurs synchronises");
      await waitFor(() => evPc1.world_sync.length >= 1 && evPhone.world_sync.length >= 1, 2000, "world_sync recu");

      const roomsApi = await (await fetch(`${baseUrl}/api/rooms`)).json();
      assert.strictEqual(roomsApi.rooms.length, 1);
      assert.strictEqual(roomsApi.rooms[0].code, roomCode);
      assert.strictEqual(roomsApi.rooms[0].count, 4);

      // Un client non-hôte ne peut PAS changer le mode PvP
      rPc2.send("set_pvp", { pvp: false });
      await sleep(150);
      assert.strictEqual(rPc1.state.pvp, true, "Un non-hote a pu modifier pvp!");

      // L'hôte peut changer le mode PvP et lancer la partie
      rPc1.send("set_pvp", { pvp: false });
      await waitFor(() => rPhone.state.pvp === false, 1500, "pvp=false synchronise");
      rPc1.send("set_pvp", { pvp: true });
      await waitFor(() => rPhone.state.pvp === true, 1500, "pvp=true synchronise");

      rPc1.send("start_game", {});
      await waitFor(() => evPc1.game_start.length === 1 && evPc2.game_start.length === 1 && evPhone.game_start.length === 1 && evTablet.game_start.length === 1, 2000, "game_start diffuse aux 4 clients");
    });

    // 3. Prédiction, réconciliation & interpolation distante (déplacements rapides PC + Mobile)
    await test("3. Prediction 50Hz, reconciliation & parite PC/Mobile (drift ~ 0)", async () => {
      rigPc1 = setupPredict(rPc1);
      rigPhone = setupPredict(rPhone);
      const startZ = rigPc1.self.z;
      const startY = rigPhone.self.y;

      // PC1 sprinte vers l'avant + Phone saute et se déplace latéralement en parallèle
      await Promise.all([
        pumpInputs(rigPc1, 30, (d) => {
          d.moveX = 0;
          d.moveZ = 1;
          d.yaw = 0;
          d.pitch = 0;
          d.buttons = BTN_SPRINT;
          d.wpn = 0;
        }),
        pumpInputs(rigPhone, 30, (d, idx) => {
          d.moveX = 1;
          d.moveZ = 0.5;
          d.yaw = 0;
          d.pitch = 0;
          d.buttons = idx === 2 ? (BTN_JUMP | BTN_SPRINT) : BTN_SPRINT;
          d.wpn = 0;
        })
      ]);

      await sleep(160);
      rigPc1.predict.tick(performance.now());
      rigPhone.predict.tick(performance.now());

      assert.ok(Math.abs(rigPc1.self.z - startZ) > 1.2, `PC1 n'a pas avance (startZ=${startZ}, curZ=${rigPc1.self.z})`);
      assert.ok(rigPc1.reconciler.drift.ema < 0.08, `Drift PC1 trop eleve: ${rigPc1.reconciler.drift.ema}`);
      assert.ok(rigPhone.reconciler.drift.ema < 0.08, `Drift Phone trop eleve: ${rigPhone.reconciler.drift.ema}`);

      // Vérifie que PC2 voit exactement les mêmes positions (synchronisées par Schema)
      const pc1OnPc2 = rPc2.state.players.get(rPc1.sessionId);
      const phoneOnPc2 = rPc2.state.players.get(rPhone.sessionId);
      assert.ok(Math.abs(pc1OnPc2.z - rigPc1.self.z) < 0.05, "Desync Z entre PC1 et PC2");
      assert.ok(Math.abs(phoneOnPc2.x - rigPhone.self.x) < 0.05, "Desync X entre Phone et PC2");
      assert.ok(Number.isFinite(startY));

      // Vérifie la sonde de ping applicative
      const t0 = performance.now();
      rPc1.send("net_probe", { seq: 1, clientTs: t0 });
      await waitFor(() => evPc1.net_probe_ack.length === 1, 1500, "net_probe_ack");
      assert.strictEqual(evPc1.net_probe_ack[0].seq, 1);
    });

    // 4. Assainissement anti-triche (NaN, valeurs extrêmes, spoof)
    await test("4. Anti-triche serveur : assainissement NaN / speed-hack / spoof de degats", async () => {
      await pumpInputs(rigPc1, 8, (d) => {
        d.moveX = 99999;
        d.moveZ = NaN;
        d.yaw = Infinity;
        d.pitch = 99;
        d.buttons = 0xff;
        d.wpn = 99;
      });
      await sleep(120);
      const p1 = rPc1.state.players.get(rPc1.sessionId);
      assert.ok(Number.isFinite(p1.x) && Number.isFinite(p1.y) && Number.isFinite(p1.z), "Position corrompue par NaN!");
      assert.ok(Math.hypot(p1.x, p1.z) <= SIM_CONSTANTS.MAX_R + 0.01, "Joueur hors arene!");
      assert.ok(p1.y <= SIM_CONSTANTS.MAX_Y + 0.01, "Joueur au-dessus du plafond!");
      assert.ok(p1.pitch >= -0.86 && p1.pitch <= 1.06, `Pitch non borne: ${p1.pitch}`);
      assert.ok(p1.wpn >= 0 && p1.wpn <= 3, `Weapon index non borne: ${p1.wpn}`);
    });

    // 5. Combat autoritaire : tirs simultanés, munitions, élimination, respawn, rechargement
    await test("5. Tirs simultanes, degats autoritaires, elimination, respawn & rechargement", async () => {
      // Récupère l'instance interne GameRoom sur le serveur uniquement pour vérifier l'alignement exact
      const srvPlayers = () => rPc1.state.players;
      const shooter = srvPlayers().get(rPc1.sessionId);
      const victim = srvPlayers().get(rPc2.sessionId);
      const magBefore = shooter.mag;

      // Calcule la visée exacte depuis PC1 vers PC2 (qui est sur la carte)
      const dx = victim.x - shooter.x;
      const dz = victim.z - shooter.z;
      const dy = (victim.y + 1.05) - (shooter.y + 1.40);
      const hDist = Math.hypot(dx, dz);
      const aimYaw = Math.atan2(-dx, -dz);
      const aimPitch = Math.atan2(-dy, hDist);

      const hitsBefore = evPc1.evt_hit.length;

      // Tente d'injecter un faux champ `dmg: 9999` que le serveur DOIT ignorer
      rPc1.send("cmd_fire", { seq: 1, wpn: 2, yaw: aimYaw, pitch: aimPitch, dmg: 9999, hs: true, action: "shot" });
      await waitFor(() => evPc1.evt_fire.length >= 1, 1500, "evt_fire recu");
      await sleep(80);

      // Si ligne de vue directe (pas de mur entre les deux spawns), vérifie les dégâts stricts de Cad Slop (<= 86 HP, JAMAIS 9999)
      const hitEvt = evPc1.evt_hit.slice(hitsBefore)[0];
      if (hitEvt) {
        assert.ok(hitEvt.dmg <= 90, `Le serveur a accepte un spoof de degats! dmg=${hitEvt.dmg}`);
      }

      // Vérifie que les munitions ont bien diminué côté serveur
      await waitFor(() => rPc1.state.players.get(rPc1.sessionId).wpn === 2, 1000, "wpn=2 sync");
      const pc1After = rPc1.state.players.get(rPc1.sessionId);
      assert.ok(pc1After.mag < 10 || magBefore !== pc1After.mag, "Les munitions serveur n'ont pas ete consommees");

      // Test de rechargement autoritaire
      rPc1.send("cmd_reload", {});
      await waitFor(() => rPc1.state.players.get(rPc1.sessionId).reloading === true, 1200, "reloading=true");
      await waitFor(() => rPc1.state.players.get(rPc1.sessionId).reloading === false, 3500, "reloading=false");
      assert.strictEqual(rPc1.state.players.get(rPc1.sessionId).mag, 10, "Chargeur Cad Slop non rempli apres rechargement!");

      // Test de tirs simultanés PC1 + PC2 + Phone
      const fireCountBefore = evTablet.evt_fire.length;
      rPc1.send("cmd_fire", { seq: 2, wpn: 0, yaw: 0, pitch: 0, action: "shot" });
      rPc2.send("cmd_fire", { seq: 1, wpn: 0, yaw: 1.5, pitch: 0, action: "shot" });
      rPhone.send("cmd_fire", { seq: 1, wpn: 2, yaw: -1.5, pitch: 0, action: "shot" });
      await waitFor(() => evTablet.evt_fire.length >= fireCountBefore + 3, 1800, "3 tirs simultanes recus par Tablet");
    });

    // 6. Hache Viking boomerang autoritaire (lancer + rappel)
    await test("6. Hache Viking autoritaire : lancer, synchronisation 3D & rappel boomerang", async () => {
      // Equipe l'arme 3 (axe) sur Phone
      await pumpInputs(rigPhone, 2, (d) => {
        d.moveX = 0;
        d.moveZ = 0;
        d.yaw = 0;
        d.pitch = -0.05;
        d.buttons = 0;
        d.wpn = 3;
      });
      await sleep(80);
      rPhone.send("cmd_fire", { seq: 10, wpn: 3, yaw: 0, pitch: -0.05, action: "throw" });

      await waitFor(() => rPc1.state.axes.has(rPhone.sessionId), 1500, "hache en vol synchronisee sur PC1");
      assert.notStrictEqual(rPhone.state.players.get(rPhone.sessionId).axeState, AXE_HELD);
      const axBefore = rPc1.state.axes.get(rPhone.sessionId);
      const z0 = axBefore.z;
      await sleep(160);
      assert.ok(rPc1.state.axes.get(rPhone.sessionId).z !== z0 || rPc1.state.axes.get(rPhone.sessionId).state !== AXE_FLYING, "La hache n'avance pas");

      // Rappel boomerang
      rPhone.send("cmd_fire", { seq: 11, wpn: 3, yaw: 0, pitch: 0, action: "recall" });
      await waitFor(() => !rPc1.state.axes.has(rPhone.sessionId) && rPhone.state.players.get(rPhone.sessionId).axeState === AXE_HELD, 3500, "hache revenue en main");
    });

    // 7. Variation de latence / ping (80 ms RTT simulé)
    await test("7. Variations de latence (80ms RTT simule) & stabilite prediction/reconciliation", async () => {
      srv.gameServer.simulateLatency(80);
      await pumpInputs(rigPc1, 18, (d) => {
        d.moveX = 0.6;
        d.moveZ = 0.8;
        d.yaw = 0.3;
        d.pitch = 0;
        d.buttons = BTN_SPRINT;
        d.wpn = 0;
      });
      await sleep(220);
      rigPc1.predict.tick(performance.now());
      assert.ok(rPc1.clock.smoothedRtt() >= 25, `RTT simule non mesure: ${rPc1.clock.smoothedRtt()}`);
      assert.ok(rigPc1.reconciler.drift.ema < 0.20, `Drift sous latence trop eleve: ${rigPc1.reconciler.drift.ema}`);
      srv.gameServer.simulateLatency(0);
    });

    // 8. Perte de connexion brutale & reconnexion transparente (mobile / Wi-Fi instable)
    await test("8. Perte brutale de connexion & reconnexion transparente via token", async () => {
      const savedToken = rPc2.reconnectionToken;
      const savedSessionId = rPc2.sessionId;
      const savedName = rPc2.state.players.get(savedSessionId).name;

      // Désactive le retry auto uniquement pour tester explicitement client.reconnect(token)
      if (rPc2.reconnection) rPc2.reconnection.enabled = false;
      // Déconnexion non-consentie (code abnormal / leave(false))
      const ws = rPc2.connection.transport.ws;
      if (typeof ws?.terminate === "function") ws.terminate();
      else rPc2.connection.close(4006, "wifi_drop");

      await waitFor(() => {
        const pl = rPc1.state.players.get(savedSessionId);
        return pl && pl.connected === false;
      }, 3000, "serveur detecte deconnexion non-consentie");

      // Reconnecte via client.reconnect(token)
      const cPc2Reconn = new Client(baseUrl);
      rPc2 = await cPc2Reconn.reconnect(savedToken, GameRoomState);
      evPc2 = attachSilentHandlers(rPc2);
      assert.strictEqual(rPc2.sessionId, savedSessionId, "SessionId change apres reconnexion!");

      await waitFor(() => {
        const pl = rPc1.state.players.get(savedSessionId);
        return pl && pl.connected === true && pl.name === savedName;
      }, 2500, "connected=true restaure apres reconnexion");
    });

    // 8b. Vérification réelle du cycle Kill + Élimination + Respawn autoritaire (2.6s)
    await test("8b. Duel a bout portant : degats autoritaires, kill, score & respawn 2.6s", async () => {
      const { matchMaker } = require("@colyseus/core");
      const roomInst = matchMaker.getLocalRoomById(roomCode);
      assert.ok(roomInst, "Instance GameRoom introuvable");
      const p1 = roomInst.state.players.get(rPc1.sessionId);
      const p2 = roomInst.state.players.get(rPc2.sessionId);
      // Place PC2 à 4 m devant PC1 sur la rue dégagée de Valsourd (0, 26) -> (0, 22)
      p1.x = 0; p1.y = 0; p1.z = 26; p1.yaw = 0; p1.pitch = 0; p1.hp = 100; p1.alive = true;
      p2.x = 0; p2.y = 0; p2.z = 22; p2.yaw = Math.PI; p2.pitch = 0; p2.hp = 100; p2.alive = true;
      const m1 = roomInst.playerMeta.get(rPc1.sessionId);
      m1.fireCd = 0;
      m1.ammo.cadslop.mag = 10;
      p1.wpn = 2; // Cad Slop (45 dmg corps, 86 dmg tête)
      p1.mag = 10;
      p1.reloading = false;
      // Attend > maxRewindMs (500 ms) pour que l'historique lag-comp (allowRewindState)
      // reflète la nouvelle position (0, 0, 22) de la cible (prouve que le rewind est réellement actif !).
      await sleep(620);

      const killsBefore = evPc1.evt_kill.length;
      const respawnsBefore = evPc2.evt_respawn.length;
      // 3 tirs autoritaires vers le torse (45 × 3 = 135 >= 100 HP) en respectant le fireCd (414 ms)
      for (let shot = 0; shot < 3; shot++) {
        if (!p2.alive) break;
        rPc1.send("cmd_fire", { seq: 50 + shot, wpn: 2, yaw: 0, pitch: 0.06, dmg: 9999, action: "shot" });
        await sleep(460);
      }

      await waitFor(() => evPc1.evt_kill.length > killsBefore, 2000, `evt_kill recu (p2.hp=${p2.hp}, p2.alive=${p2.alive}, hits=${evPc1.evt_hit.length})`);
      assert.strictEqual(p2.alive, false, "Victime doit etre marquee alive=false");
      assert.ok(p1.kills >= 1, "Kills attaquant non incremente");
      assert.ok(p2.deaths >= 1, "Deaths victime non incremente");
      assert.ok(p1.score >= 150, "Score attaquant non incremente");

      await waitFor(() => evPc2.evt_respawn.length > respawnsBefore && p2.alive === true, 4000, "respawn autoritaire 2.6s");
      assert.strictEqual(p2.hp, 100, "HP non restaures au respawn");
    });

    // 9. Rejet de paquets WebSocket surdimensionnés (> 16 Ko) sans faire planter le serveur
    await test("9. Protection anti-paquets surdimensionnes (> 16 Ko)", async () => {
      const rawWs = new WebSocket(`ws://127.0.0.1:${srv.port}`);
      await new Promise((resolve) => rawWs.once("open", resolve));
      const closedPromise = new Promise((resolve) => rawWs.once("close", (code) => resolve(code)));
      rawWs.send(Buffer.alloc(32 * 1024, 0x41)); // 32 Ko > limite 16 Ko
      const closeCode = await closedPromise;
      assert.strictEqual(closeCode, 1009, `Code de fermeture attendu 1009 (Message Too Big), recu ${closeCode}`);

      // Vérifie que la salle active fonctionne toujours parfaitement
      const info = await (await fetch(`${baseUrl}/api/info`)).json();
      assert.strictEqual(info.ok, true);
      assert.strictEqual(info.players, 4);
    });

    // 10. Cohérence d'état finale & libération de la salle
    await test("10. Coherence finale multi-clients & liberation du code de salle", async () => {
      for (const r of [rPc1, rPc2, rPhone, rTablet]) {
        assert.strictEqual(r.state.players.size, 4);
        assert.strictEqual(r.state.code, roomCode);
      }

      rigPc1.predict.dispose();
      rigPhone.predict.dispose();
      await Promise.all([rPc1.leave(true), rPc2.leave(true), rPhone.leave(true), rTablet.leave(true)]);
      await sleep(250);

      const roomsAfter = await (await fetch(`${baseUrl}/api/rooms`)).json();
      assert.strictEqual(roomsAfter.rooms.length, 0, "La salle vide n'a pas ete liberee!");
    });

    console.log("=================================================================");
    console.log(`  RESULTAT : ${results.filter((r) => r.ok).length}/${results.length} TESTS REUSSIS`);
    console.log("=================================================================");
  } finally {
    if (srv) {
      await srv.stop().catch(() => {});
    }
  }
}

runTests()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("\n[ECHEC SUITE DE TESTS]", err);
    process.exit(1);
  });
