/**
 * GameRoom — Salle de jeu multijoueur autoritaire Colyseus 0.18 pour La Porteuse (Valsourd FPS).
 *
 * Responsabilités autoritaires du serveur :
 * - Codes de partie uniques à 4 caractères (via Presence API + this.roomId)
 * - Simulation physique déterministe à pas fixe (setFixedTimestep 50 Hz, 2 sous-pas = 100 Hz)
 * - File d'entrées client bornée et assainie (defineInput + sanitize)
 * - Lag compensation côté serveur (allowRewindState 500 ms + rewind.lastSeenBy)
 * - Validation stricte des tirs, rayons chargés, mêlée/lancer boomerang de Hache Viking, munitions,
 *   rechargements, dégâts, éliminations, respawns, manches de 60s et effondrements de structures
 * - Reconnexion transparente (allowReconnection 45s) pour PC et mobiles (changement réseau / veille)
 * - Limitation de débit des messages (anti-flood) et détection d'inactivité
 */

const { Room, CloseCode } = require("@colyseus/core");
const {
  BTN_RELOAD,
  BTN_SHOOT,
  AXE_HELD,
  AXE_FLYING,
  AXE_STUCK,
  AXE_RETURNING,
  MoveInput,
  PlayerState,
  ThrownAxeState,
  GameRoomState
} = require("../../shared/schemas");
const { WEAPONS, getWeaponByIndex } = require("../../shared/weapons");
const {
  SIM_CONSTANTS,
  clamp,
  wrapAngle,
  createSimWorld,
  valsourdGround,
  lookDirFromAngles,
  raycastWorldSim,
  testPlayerHitboxes,
  stepPlayer,
  pickSpawnPoint
} = require("../../shared/sim");

const ROOM_CODES_CHANNEL = "$laporteuse_room_codes";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_INPUTS_PER_TICK = 8;
const MAX_MSGS_PER_SEC = 45;
const MAX_IDLE_MS = 180000; // 3 minutes d'inactivité complète
const RECONNECT_GRACE_SEC = 45;

class GameRoom extends Room {
  constructor() {
    super();
    this.maxClients = 12;
    this.autoDispose = true;
    this.autoBatchMessages = true;
    this.state = new GameRoomState();

    // Buffer d'entrées client Colyseus 0.18 + assainissement automatique anti-NaN / anti-triche
    this.inputs = this.defineInput(MoveInput, {
      bufferMaxSize: 64,
      sanitize: (frame) => {
        frame.moveX = Number.isFinite(frame.moveX) ? clamp(frame.moveX, -1, 1) : 0;
        frame.moveZ = Number.isFinite(frame.moveZ) ? clamp(frame.moveZ, -1, 1) : 0;
        frame.yaw = Number.isFinite(frame.yaw) ? wrapAngle(frame.yaw) : 0;
        frame.pitch = Number.isFinite(frame.pitch) ? clamp(frame.pitch, -0.85, 1.05) : 0;
        frame.buttons = (Number.isFinite(frame.buttons) ? frame.buttons | 0 : 0) & 0x7f;
        frame.wpn = clamp(Number.isFinite(frame.wpn) ? frame.wpn | 0 : 0, 0, WEAPONS.length - 1);
      }
    });

    // Lag compensation Colyseus 0.18 : historique des positions synchronisé sur la timeline d'interpolation client
    this.rewind = this.allowRewindState({ maxRewindMs: 500 });

    // Métadonnées privées serveur par joueur (munitions par arme, timers précis, anti-flood, hache en vol)
    this.playerMeta = new Map();
    this.axeRuntime = new Map();
    this.colliderHp = new Map();
    this.world = createSimWorld();
    this.roundRemainingSec = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this._simUsEma = 120;
    this._metaSyncAccum = 0;
  }

  generateSingleCode() {
    let code = "";
    for (let i = 0; i < 4; i++) {
      code += CODE_CHARS.charAt(Math.floor(Math.random() * CODE_CHARS.length));
    }
    return code;
  }

  async allocateRoomCode(preferredCode) {
    const existing = await this.presence.smembers(ROOM_CODES_CHANNEL);
    if (
      preferredCode &&
      /^[A-Z0-9]{4}$/.test(preferredCode) &&
      !existing.includes(preferredCode)
    ) {
      await this.presence.sadd(ROOM_CODES_CHANNEL, preferredCode);
      return preferredCode;
    }
    let code = this.generateSingleCode();
    let guard = 0;
    while (existing.includes(code) && guard++ < 80) {
      code = this.generateSingleCode();
    }
    await this.presence.sadd(ROOM_CODES_CHANNEL, code);
    return code;
  }

  async onCreate(options = {}) {
    const code = await this.allocateRoomCode(
      typeof options.preferredCode === "string" ? options.preferredCode.toUpperCase() : null
    );
    this.roomId = code;

    this.state.code = code;
    this.state.roomName = this.sanitizeName(options.roomName || "Partie de Valsourd", 28);
    this.state.pvp = options.pvp !== false;
    this.state.phase = options.autoStart ? "playing" : "lobby";
    this.state.round = 1;
    this.state.roundTimeLeft = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this.state.tickRate = SIM_CONSTANTS.TICK_RATE;
    this.state.patchRateHz = SIM_CONSTANTS.PATCH_RATE_HZ;

    this.setPatchRate(SIM_CONSTANTS.PATCH_RATE_MS);
    this.seatReservationTimeout = 20;

    // Enregistre la collection des joueurs pour le rembobinage temporel (lag compensation)
    this.rewind.attachAll(this.state.players, {
      fields: ["x", "y", "z"],
      mode: "snapshot"
    });

    // Boucle de simulation autoritaire à pas de temps fixe (50 Hz, 2 sous-pas = 100 Hz)
    this.setFixedTimestep(
      (ctx) => this.step(ctx),
      SIM_CONSTANTS.TICK_RATE,
      { subSteps: SIM_CONSTANTS.SUB_STEPS }
    );

    this.registerMessageHandlers();
    await this.syncMatchmakerMetadata();
  }

  sanitizeName(raw, maxLen = 18) {
    const clean = String(raw || "")
      .replace(/[\u0000-\u001f<>]/g, "")
      .trim()
      .slice(0, maxLen);
    return clean || "Joueur";
  }

  sanitizeDevice(raw) {
    const d = String(raw || "pc").toLowerCase();
    return d === "phone" || d === "tablet" ? d : "pc";
  }

  createFreshAmmoTable() {
    const ammo = {};
    for (const w of WEAPONS) {
      ammo[w.id] = { mag: w.mag, res: w.reserve };
    }
    return ammo;
  }

  syncPlayerAmmoFields(player, meta) {
    const w = getWeaponByIndex(player.wpn);
    const a = meta.ammo[w.id];
    if (a) {
      player.mag = a.mag;
      player.reserve = a.res;
    }
  }

  checkRateLimit(sid, cost = 1) {
    const meta = this.playerMeta.get(sid);
    if (!meta) return false;
    const now = Date.now();
    if (now - meta.rateWindowStart >= 1000) {
      meta.rateWindowStart = now;
      meta.rateCount = 0;
    }
    meta.rateCount += cost;
    meta.lastActiveAt = now;
    return meta.rateCount <= MAX_MSGS_PER_SEC;
  }

  async syncMatchmakerMetadata() {
    const playersList = [];
    for (const [sid, pl] of this.state.players.entries()) {
      playersList.push({
        id: sid,
        name: pl.name,
        device: pl.device,
        connected: pl.connected,
        kills: pl.kills,
        deaths: pl.deaths
      });
    }
    try {
      await this.setMetadata({
        code: this.state.code,
        name: this.state.roomName,
        pvp: this.state.pvp,
        phase: this.state.phase,
        round: this.state.round,
        hostId: this.state.hostId,
        count: this.state.players.size,
        players: playersList
      });
    } catch {
      // Ignore si la salle est en cours de fermeture
    }
  }

  registerMessageHandlers() {
    // Mise à jour du profil joueur (pseudo / type d'appareil)
    this.onMessage("update_profile", (client, payload) => {
      if (!this.checkRateLimit(client.sessionId, 2) || !payload || typeof payload !== "object") return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      if (payload.name) player.name = this.sanitizeName(payload.name, 18);
      if (payload.device) player.device = this.sanitizeDevice(payload.device);
      this.syncMatchmakerMetadata();
    });

    // Bascule PvP / Coop (réservé à l'hôte de la partie)
    this.onMessage("set_pvp", (client, payload) => {
      if (!this.checkRateLimit(client.sessionId, 2)) return;
      if (client.sessionId !== this.state.hostId) return;
      this.state.pvp = !!(payload && payload.pvp);
      this.syncMatchmakerMetadata();
    });

    // Lancement de la partie par l'hôte
    this.onMessage("start_game", (client) => {
      if (!this.checkRateLimit(client.sessionId, 3)) return;
      if (client.sessionId !== this.state.hostId) return;
      this.startNewMatch();
    });

    // Télémétrie RTT client -> mise à jour du ping public dans le tableau des scores
    this.onMessage("telemetry_ping", (client, payload) => {
      if (!this.checkRateLimit(client.sessionId, 1) || !payload) return;
      const player = this.state.players.get(client.sessionId);
      if (!player) return;
      const rtt = Number(payload.rtt);
      if (Number.isFinite(rtt) && rtt >= 0 && rtt < 10000) {
        player.ping = Math.round(rtt);
      }
    });

    // Intention de rechargement explicite
    this.onMessage("cmd_reload", (client) => {
      if (!this.checkRateLimit(client.sessionId, 2)) return;
      const player = this.state.players.get(client.sessionId);
      const meta = this.playerMeta.get(client.sessionId);
      if (!player || !meta || !player.alive) return;
      if (player.wpn === 3 && player.axeState !== AXE_HELD) {
        this.recallThrownAxe(client.sessionId, player);
        return;
      }
      this.tryStartReload(player, meta);
    });

    // Synchronisation initiale sur demande explicite du client (évite tout avertissement onMessage avant enregistrement)
    this.onMessage("client_ready", (client) => {
      if (!this.checkRateLimit(client.sessionId, 1)) return;
      client.send("world_sync", {
        code: this.state.code,
        tickRate: SIM_CONSTANTS.TICK_RATE,
        patchRateHz: SIM_CONSTANTS.PATCH_RATE_HZ,
        collapsed: [...this.world.collapsedSet],
        serverTs: Date.now()
      });
    });

    // Sonde ping dédiée pour mesurer précisément RTT, jitter et taux de perte applicatif
    this.onMessage("net_probe", (client, payload) => {
      if (!this.checkRateLimit(client.sessionId, 1) || !payload) return;
      client.send("net_probe_ack", {
        seq: payload.seq | 0,
        clientTs: payload.clientTs || 0,
        serverTs: Date.now()
      });
    });

    // Commande d'action d'arme / tir / mêlée / lancer de hache (100% validée côté serveur !)
    this.onMessage("cmd_fire", (client, payload) => {
      if (!this.checkRateLimit(client.sessionId, 2) || !payload || typeof payload !== "object") return;
      this.handleAuthoritativeFire(client, payload);
    });
  }

  onJoin(client, options = {}) {
    const existingPlayers = [...this.state.players.values()];
    const sp = pickSpawnPoint(existingPlayers, this.world);

    const player = new PlayerState();
    player.name = this.sanitizeName(options.name || `Joueur-${this.state.players.size + 1}`, 18);
    player.device = this.sanitizeDevice(options.device);
    player.connected = true;
    player.x = Math.fround(sp.x);
    player.y = Math.fround(sp.y);
    player.z = Math.fround(sp.z);
    player.vx = 0;
    player.vy = 0;
    player.vz = 0;
    player.yaw = Math.fround(sp.yaw);
    player.pitch = 0;
    player.crouch = false;
    player.grounded = true;
    player.grappling = false;
    player.wpn = 0;
    player.hp = 100;
    player.maxHp = 100;
    player.armor = 0;
    player.maxArmor = 100;
    player.alive = true;
    player.reloading = false;
    player.charging = false;
    player.axeState = AXE_HELD;

    const meta = {
      ammo: this.createFreshAmmoTable(),
      fireCd: 0,
      reloadT: 0,
      reloadDur: 0,
      axeCd: 0,
      chargeHoldSec: 0,
      lastActiveAt: Date.now(),
      rateWindowStart: Date.now(),
      rateCount: 0,
      respawnTimer: null
    };
    this.syncPlayerAmmoFields(player, meta);

    if (!this.state.hostId || !this.state.players.has(this.state.hostId)) {
      this.state.hostId = client.sessionId;
      if (options.roomName) {
        this.state.roomName = this.sanitizeName(options.roomName, 28);
      }
    }

    this.playerMeta.set(client.sessionId, meta);
    this.state.players.set(client.sessionId, player);

    this.syncMatchmakerMetadata();
  }

  async onDrop(client, _code) {
    const player = this.state.players.get(client.sessionId);
    if (player) {
      player.connected = false;
      player.vx = 0;
      player.vz = 0;
      player.charging = false;
    }
    this.syncMatchmakerMetadata();
    try {
      await this.allowReconnection(client, RECONNECT_GRACE_SEC);
    } catch {
      // L'expiration est gérée par onLeave
    }
  }

  onReconnect(client) {
    const player = this.state.players.get(client.sessionId);
    const meta = this.playerMeta.get(client.sessionId);
    if (player) player.connected = true;
    if (meta) meta.lastActiveAt = Date.now();
    this.clock.setTimeout(() => {
      try {
        client.send("world_sync", {
          code: this.state.code,
          tickRate: SIM_CONSTANTS.TICK_RATE,
          patchRateHz: SIM_CONSTANTS.PATCH_RATE_HZ,
          collapsed: [...this.world.collapsedSet],
          serverTs: Date.now()
        });
      } catch {}
    }, 30);
    this.syncMatchmakerMetadata();
  }

  onLeave(client, _code) {
    const sid = client.sessionId;
    const meta = this.playerMeta.get(sid);
    if (meta && meta.respawnTimer) {
      meta.respawnTimer.clear();
    }
    this.playerMeta.delete(sid);
    this.axeRuntime.delete(sid);
    if (this.state.axes.has(sid)) {
      this.state.axes.delete(sid);
    }
    this.state.players.delete(sid);

    if (this.state.hostId === sid) {
      const nextHost = this.state.players.keys().next().value || "";
      this.state.hostId = nextHost;
    }
    this.syncMatchmakerMetadata();
  }

  async onDispose() {
    try {
      await this.presence.srem(ROOM_CODES_CHANNEL, this.roomId);
    } catch {}
  }

  startNewMatch() {
    this.state.phase = "playing";
    this.state.round = 1;
    this.roundRemainingSec = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this.state.roundTimeLeft = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this.resetWorldDestruction();

    const placed = [];
    for (const [sid, pl] of this.state.players.entries()) {
      const meta = this.playerMeta.get(sid);
      if (meta) {
        if (meta.respawnTimer) { meta.respawnTimer.clear(); meta.respawnTimer = null; }
        meta.ammo = this.createFreshAmmoTable();
        meta.fireCd = 0;
        meta.reloadT = 0;
        meta.axeCd = 0;
        meta.chargeHoldSec = 0;
      }
      const sp = pickSpawnPoint(placed, this.world);
      pl.x = Math.fround(sp.x);
      pl.y = Math.fround(sp.y);
      pl.z = Math.fround(sp.z);
      pl.vx = 0;
      pl.vy = 0;
      pl.vz = 0;
      pl.yaw = Math.fround(sp.yaw);
      pl.pitch = 0;
      pl.grounded = true;
      pl.grappling = false;
      pl.hp = pl.maxHp;
      pl.alive = true;
      pl.reloading = false;
      pl.charging = false;
      pl.axeState = AXE_HELD;
      pl.kills = 0;
      pl.deaths = 0;
      pl.score = 0;
      if (meta) this.syncPlayerAmmoFields(pl, meta);
      placed.push(pl);
    }
    this.axeRuntime.clear();
    this.state.axes.clear();

    this.broadcast("game_start", {
      code: this.state.code,
      pvp: this.state.pvp,
      round: this.state.round,
      timeLeft: this.state.roundTimeLeft,
      serverTs: Date.now()
    });
    this.syncMatchmakerMetadata();
  }

  resetRoundAuthoritative() {
    this.state.round += 1;
    this.roundRemainingSec = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this.state.roundTimeLeft = SIM_CONSTANTS.ROUND_DURATION_SEC;
    this.resetWorldDestruction();
    this.axeRuntime.clear();
    this.state.axes.clear();

    for (const [sid, pl] of this.state.players.entries()) {
      const meta = this.playerMeta.get(sid);
      if (meta) {
        if (meta.respawnTimer) { meta.respawnTimer.clear(); meta.respawnTimer = null; }
        meta.ammo = this.createFreshAmmoTable();
        meta.fireCd = 0;
        meta.reloadT = 0;
        meta.axeCd = 0;
        meta.chargeHoldSec = 0;
      }
      pl.hp = pl.maxHp;
      pl.alive = true;
      pl.reloading = false;
      pl.charging = false;
      pl.grappling = false;
      pl.axeState = AXE_HELD;
      if (meta) this.syncPlayerAmmoFields(pl, meta);
    }

    this.broadcast("round_reset", {
      round: this.state.round,
      timeLeft: this.state.roundTimeLeft,
      serverTs: Date.now()
    });
  }

  resetWorldDestruction() {
    this.world.collapsedSet.clear();
    this.colliderHp.clear();
  }

  tryStartReload(player, meta) {
    const w = getWeaponByIndex(player.wpn);
    if (w.mode === "grapple" || w.mode === "axe") return false;
    const a = meta.ammo[w.id];
    if (!a || player.reloading || a.mag >= w.mag || a.res <= 0) return false;
    player.reloading = true;
    player.charging = false;
    meta.chargeHoldSec = 0;
    meta.reloadDur = w.reload;
    meta.reloadT = w.reload;
    return true;
  }

  finishReload(player, meta) {
    const w = getWeaponByIndex(player.wpn);
    const a = meta.ammo[w.id];
    if (a) {
      const need = Math.max(0, w.mag - a.mag);
      const take = Math.min(need, a.res);
      a.mag += take;
      a.res -= take;
    }
    player.reloading = false;
    meta.reloadT = 0;
    this.syncPlayerAmmoFields(player, meta);
  }

  /** Boucle de simulation autoritaire à pas fixe (appelée à 50 Hz par Colyseus setFixedTimestep). */
  step(ctx) {
    const t0 = process.hrtime.bigint();
    const dt = ctx.dt;
    const nowMs = Date.now();

    for (const [sid, player] of this.state.players.entries()) {
      const meta = this.playerMeta.get(sid);
      if (!meta) continue;

      // Décrémente les timers d'arme au rythme de la simulation
      if (meta.fireCd > 0) meta.fireCd = Math.max(0, meta.fireCd - dt);
      if (meta.axeCd > 0) meta.axeCd = Math.max(0, meta.axeCd - dt);

      if (player.reloading) {
        meta.reloadT -= dt;
        if (meta.reloadT <= 0) {
          this.finishReload(player, meta);
        }
      }

      // Consomme les trames d'entrées client une par une pour préserver l'horodatage lag-comp par trame
      const chan = this.inputs.get(sid);
      let consumed = 0;
      for (const cmd of chan) {
        meta.lastActiveAt = nowMs;

        // Changement d'arme demandé par le joueur
        const wantedWpn = clamp(cmd.wpn | 0, 0, WEAPONS.length - 1);
        if (wantedWpn !== player.wpn) {
          if (player.axeState !== AXE_HELD && player.wpn === 3) {
            this.resetThrownAxeToHand(sid, player);
          }
          player.wpn = wantedWpn;
          player.reloading = false;
          player.charging = false;
          meta.reloadT = 0;
          meta.chargeHoldSec = 0;
          meta.fireCd = Math.max(meta.fireCd, 0.1);
          this.syncPlayerAmmoFields(player, meta);
        }

        // Suivi autoritaire de la durée de charge du Ray Gun
        if (player.wpn === 0 && !player.reloading && player.alive && (cmd.buttons & BTN_SHOOT)) {
          const rayAmmo = meta.ammo.raygun;
          if (rayAmmo && rayAmmo.mag > 0) {
            meta.chargeHoldSec = Math.min(WEAPONS[0].chargeMax, meta.chargeHoldSec + dt);
            player.charging = meta.chargeHoldSec > 0.08;
          }
        } else if (!(cmd.buttons & BTN_SHOOT)) {
          player.charging = false;
        }

        if ((cmd.buttons & BTN_RELOAD) && !player.reloading && player.alive) {
          if (player.wpn === 3 && player.axeState !== AXE_HELD) {
            this.recallThrownAxe(sid, player);
          } else {
            this.tryStartReload(player, meta);
          }
        }

        stepPlayer(ctx, player, cmd, this.world);

        consumed++;
        if (consumed >= MAX_INPUTS_PER_TICK) {
          // Vide l'excédent éventuel en cas de gros gel réseau client pour éviter tout speed-hack
          chan.drain();
          break;
        }
      }

      // Déconnexion propre des clients fantômes totalement inactifs (> 3 min)
      if (player.connected && nowMs - meta.lastActiveAt > MAX_IDLE_MS) {
        const cli = this.clients.get(sid);
        if (cli) cli.leave(CloseCode.NORMAL_CLOSURE, "Inactivité prolongée");
      }
    }

    // Simulation autoritaire des Haches Viking lancées (vol balistique + rappel boomerang)
    this.stepThrownAxes(dt);

    // Gestion autoritaire du chronomètre de manche (60 secondes)
    if (this.state.players.size > 0 && (this.state.phase === "playing" || this.state.players.size >= 1)) {
      this.roundRemainingSec -= dt;
      if (this.roundRemainingSec <= 0) {
        this.resetRoundAuthoritative();
      } else {
        const ceilSec = Math.max(0, Math.ceil(this.roundRemainingSec));
        if (ceilSec !== this.state.roundTimeLeft) {
          this.state.roundTimeLeft = ceilSec;
        }
      }
    }

    // Mesure réelle du temps CPU de simulation serveur en microsecondes (pour l'overlay diagnostic F3)
    const elapsedUs = Number(process.hrtime.bigint() - t0) / 1000;
    this._simUsEma = this._simUsEma * 0.88 + elapsedUs * 0.12;
    this._metaSyncAccum += dt;
    if (this._metaSyncAccum >= 0.5) {
      this._metaSyncAccum = 0;
      this.state.serverSimUs = clamp(Math.round(this._simUsEma), 1, 65000);
    }
  }

  /** Traitement autoritaire d'une commande de tir / mêlée / lancer de hache avec Lag Compensation. */
  handleAuthoritativeFire(client, payload) {
    const sid = client.sessionId;
    const shooter = this.state.players.get(sid);
    const meta = this.playerMeta.get(sid);
    if (!shooter || !meta || !shooter.alive) return;

    const seq = Number.isFinite(payload.seq) ? payload.seq | 0 : 0;
    const clientTs = Number.isFinite(payload.clientTs) ? payload.clientTs : 0;
    const reqWpn = clamp(Number.isFinite(payload.wpn) ? payload.wpn | 0 : shooter.wpn, 0, WEAPONS.length - 1);
    if (reqWpn !== shooter.wpn) {
      shooter.wpn = reqWpn;
      shooter.reloading = false;
      meta.reloadT = 0;
      this.syncPlayerAmmoFields(shooter, meta);
    }
    const weapon = getWeaponByIndex(shooter.wpn);

    // Angles de visée validés et bornés
    const yaw = Number.isFinite(payload.yaw) ? wrapAngle(payload.yaw) : shooter.yaw;
    const pitch = Number.isFinite(payload.pitch) ? clamp(payload.pitch, -0.85, 1.05) : shooter.pitch;
    shooter.yaw = Math.fround(yaw);
    shooter.pitch = Math.fround(pitch);

    // Origine de tir calculée depuis la position autoritaire serveur des yeux du tireur
    const eyeY = shooter.y + (shooter.crouch ? SIM_CONSTANTS.EYE_CROUCH : SIM_CONSTANTS.EYE_STAND);
    const ox = shooter.x;
    const oy = eyeY;
    const oz = shooter.z;
    const dir = lookDirFromAngles(yaw, pitch);

    // --- Cas 1 : Hache Viking (Mêlée, Lancer ou Rappel) ---
    if (weapon.id === "axe") {
      const action = String(payload.action || "slash");
      if (action === "recall") {
        this.recallThrownAxe(sid, shooter);
        return;
      }
      if (action === "throw") {
        if (shooter.axeState !== AXE_HELD || meta.axeCd > 0.05) return;
        this.launchThrownAxe(sid, shooter, meta, ox, oy, oz, dir, yaw);
        return;
      }
      // Coup de taille en mêlée
      if (shooter.axeState !== AXE_HELD || meta.axeCd > 0.05) return;
      meta.axeCd = weapon.slashCd;
      const worldHit = raycastWorldSim(ox, oy, oz, dir.x, dir.y, dir.z, weapon.range, this.world);
      this.resolveHitscanAttack(client, shooter, weapon, {
        seq,
        clientTs,
        ox,
        oy,
        oz,
        dx: dir.x,
        dy: dir.y,
        dz: dir.z,
        maxDist: worldHit.dist,
        worldHit,
        baseDmg: weapon.slashDmg,
        hsMult: weapon.slashHsMult,
        charge: 0,
        action: "slash"
      });
      return;
    }

    // Le grappin est géré de manière déterministe dans MoveInput / stepPlayer
    if (weapon.id === "telemetry") return;

    // --- Cas 2 : Armes à feu / Plasma (Ray Gun & Cad Slop) ---
    if (shooter.reloading) return;
    const ammo = meta.ammo[weapon.id];
    if (!ammo || ammo.mag <= 0) {
      this.tryStartReload(shooter, meta);
      return;
    }

    let charge = 0;
    if (weapon.mode === "charge") {
      const reqCharge = Number.isFinite(payload.charge) ? clamp(payload.charge, 0, 1) : 0;
      // Borne la charge par le temps réellement maintenu (tolérance réseau +0.22s pour petits paquets groupés)
      const maxAllowedCharge = clamp((meta.chargeHoldSec + 0.22) / weapon.chargeMax, 0, 1);
      charge = reqCharge >= 0.25 ? Math.min(reqCharge, Math.max(0.25, maxAllowedCharge)) : 0;
      meta.chargeHoldSec = 0;
      shooter.charging = false;
    }

    // Tolérance de cadence légère (85% de l'intervalle théorique) pour absorber la gigue réseau sans rejeter un clic légitime
    if (charge === 0 && meta.fireCd > (60 / weapon.rpm) * 0.15) return;

    const isLaser = charge >= 0.3;
    const cost = isLaser ? Math.min(ammo.mag, Math.max(2, Math.round(charge * 4))) : 1;
    ammo.mag = Math.max(0, ammo.mag - cost);
    meta.fireCd = 60 / weapon.rpm + (isLaser ? weapon.laserExtraCd || 0.28 : 0);
    this.syncPlayerAmmoFields(shooter, meta);

    // Raycast monde + dégâts structurels autoritaires sur les colliders
    const worldHit = raycastWorldSim(ox, oy, oz, dir.x, dir.y, dir.z, weapon.range, this.world);
    const baseDmg = weapon.dmg * (1 + charge * 1.5);

    this.resolveHitscanAttack(client, shooter, weapon, {
      seq,
      clientTs,
      ox,
      oy,
      oz,
      dx: dir.x,
      dy: dir.y,
      dz: dir.z,
      maxDist: worldHit.dist,
      worldHit,
      baseDmg,
      hsMult: weapon.hs,
      charge,
      action: isLaser ? "laser" : "shot"
    });

    if (ammo.mag === 0 && ammo.res > 0) {
      this.tryStartReload(shooter, meta);
    }
  }

  resolveHitscanAttack(client, shooter, weapon, params) {
    const sid = client.sessionId;
    const {
      seq,
      clientTs,
      ox,
      oy,
      oz,
      dx,
      dy,
      dz,
      maxDist,
      worldHit,
      baseDmg,
      hsMult,
      charge,
      action
    } = params;

    let bestVictim = null;

    if (this.state.pvp) {
      // Lag Compensation Colyseus 0.18 : rembobine les cibles à l'instant exact vu par le tireur
      const seen = this.rewind.lastSeenBy(sid);
      const tolDist = maxDist + 0.45;

      for (const [targetId, target] of this.state.players.entries()) {
        if (targetId === sid || !target.alive) continue;
        const tx = seen.value(target, "x");
        const ty = seen.value(target, "y");
        const tz = seen.value(target, "z");

        const hit = testPlayerHitboxes(
          ox,
          oy,
          oz,
          dx,
          dy,
          dz,
          tx,
          ty,
          tz,
          target.crouch,
          tolDist,
          baseDmg,
          hsMult,
          weapon.legMult || 0.85
        );
        if (hit && (!bestVictim || hit.dist < bestVictim.dist)) {
          bestVictim = {
            targetId,
            target,
            dist: hit.dist,
            dmg: hit.dmg,
            hs: hit.hs,
            part: hit.part,
            hx: ox + dx * hit.dist,
            hy: oy + dy * hit.dist,
            hz: oz + dz * hit.dist
          };
        }
      }
    }

    const effectiveDist = bestVictim ? bestVictim.dist : maxDist;

    // Si le tir touche un décor (et pas un joueur devant), endommage le collider côté serveur
    if (!bestVictim && worldHit && worldHit.hit) {
      this.applyStructuralDamage(worldHit, weapon, charge, dx, dy, dz);
    }

    // Événement ponctuel compact pour les traceurs, sons et impacts 3D sur tous les clients
    this.broadcast("evt_fire", {
      id: sid,
      seq,
      clientTs,
      serverTs: Date.now(),
      wpn: weapon.index,
      action,
      ox: +ox.toFixed(3),
      oy: +oy.toFixed(3),
      oz: +oz.toFixed(3),
      dx: +dx.toFixed(4),
      dy: +dy.toFixed(4),
      dz: +dz.toFixed(4),
      dist: +effectiveDist.toFixed(2),
      charge: +charge.toFixed(2),
      hitWorld: !bestVictim && !!(worldHit && worldHit.hit)
    });

    if (bestVictim) {
      this.applyAuthoritativeDamage(
        sid,
        shooter,
        bestVictim.targetId,
        bestVictim.target,
        bestVictim.dmg,
        bestVictim.hs,
        weapon.name,
        { x: bestVictim.hx, y: bestVictim.hy, z: bestVictim.hz }
      );
    }
  }

  applyStructuralDamage(worldHit, weapon, charge, dx, dy, dz) {
    if (worldHit.colliderIdx < 0 || this.world.collapsedSet.has(worldHit.colliderIdx)) return;
    const col = this.world.colliders[worldHit.colliderIdx];
    if (!col) return;

    let entry = this.colliderHp.get(col.idx);
    if (!entry) {
      const vol =
        col.r !== undefined
          ? Math.PI * col.r * col.r * Math.max(0.5, col.y1 - col.y0)
          : col.hw * 2 * (col.hd * 2) * Math.max(0.5, col.y1 - col.y0);
      const maxHp = Math.round(clamp(210 + Math.sqrt(Math.max(0.2, vol)) * 85, 220, 1650));
      entry = { hp: maxHp, maxHp };
      this.colliderHp.set(col.idx, entry);
    }

    const structDmg =
      weapon.id === "raygun"
        ? (charge >= 0.3 ? 110 + charge * 220 : 48)
        : weapon.id === "cadslop"
          ? 125
          : weapon.id === "axe"
            ? 145
            : 40;

    entry.hp -= structDmg;
    if (entry.hp <= 0) {
      this.world.collapsedSet.add(col.idx);
      this.broadcast("evt_collapse", {
        colliderIdx: col.idx,
        dx: +dx.toFixed(3),
        dy: +dy.toFixed(3),
        dz: +dz.toFixed(3),
        serverTs: Date.now()
      });
    }
  }

  applyAuthoritativeDamage(attackerId, attacker, targetId, target, rawDmg, hs, weaponName, hitPos) {
    if (!target.alive || attackerId === targetId) return;
    const dmg = clamp(Math.round(rawDmg), 1, 400);
    target.hp = Math.max(0, target.hp - dmg);

    this.broadcast("evt_hit", {
      fromId: attackerId,
      targetId,
      dmg,
      hs: !!hs,
      hp: target.hp,
      fx: +attacker.x.toFixed(2),
      fz: +attacker.z.toFixed(2),
      hx: +(hitPos?.x ?? target.x).toFixed(2),
      hy: +(hitPos?.y ?? target.y + 1.1).toFixed(2),
      hz: +(hitPos?.z ?? target.z).toFixed(2),
      serverTs: Date.now()
    });

    if (target.hp <= 0) {
      target.alive = false;
      target.grappling = false;
      target.reloading = false;
      target.charging = false;
      target.vx = 0;
      target.vy = 0;
      target.vz = 0;
      target.deaths += 1;

      attacker.kills += 1;
      attacker.score += hs ? 200 : 150;

      this.broadcast("evt_kill", {
        killerId: attackerId,
        killerName: attacker.name,
        victimId: targetId,
        victimName: target.name,
        weaponName,
        hs: !!hs,
        serverTs: Date.now()
      });

      this.syncMatchmakerMetadata();

      // Planifie le respawn autoritaire avec l'horloge Colyseus de la salle
      const targetMeta = this.playerMeta.get(targetId);
      if (targetMeta) {
        if (targetMeta.respawnTimer) targetMeta.respawnTimer.clear();
        targetMeta.respawnTimer = this.clock.setTimeout(() => {
          targetMeta.respawnTimer = null;
          const curTarget = this.state.players.get(targetId);
          if (!curTarget) return;
          const others = [];
          for (const [oid, opl] of this.state.players.entries()) {
            if (oid !== targetId && opl.alive) others.push(opl);
          }
          const sp = pickSpawnPoint(others, this.world);
          curTarget.x = Math.fround(sp.x);
          curTarget.y = Math.fround(sp.y);
          curTarget.z = Math.fround(sp.z);
          curTarget.vx = 0;
          curTarget.vy = 0;
          curTarget.vz = 0;
          curTarget.yaw = Math.fround(sp.yaw);
          curTarget.grounded = true;
          curTarget.grappling = false;
          curTarget.hp = curTarget.maxHp;
          curTarget.alive = true;
          curTarget.reloading = false;
          curTarget.charging = false;
          // Recharge le chargeur actif au respawn
          for (const w of WEAPONS) {
            const a = targetMeta.ammo[w.id];
            if (a && a.mag < w.mag) {
              a.mag = w.mag;
              a.res = Math.max(a.res, w.mag * 2);
            }
          }
          this.syncPlayerAmmoFields(curTarget, targetMeta);

          this.broadcast("evt_respawn", {
            id: targetId,
            x: curTarget.x,
            y: curTarget.y,
            z: curTarget.z,
            yaw: curTarget.yaw,
            hp: curTarget.hp,
            serverTs: Date.now()
          });
        }, SIM_CONSTANTS.RESP_DELAY_MS);
      }
    }
  }

  /* ---------- Hache Viking Boomerang Autoritaire ---------- */
  launchThrownAxe(sid, shooter, meta, ox, oy, oz, dir, yaw) {
    const w = WEAPONS[3];
    meta.axeCd = w.throwCd;
    shooter.axeState = AXE_FLYING;

    const startX = ox + Math.cos(yaw) * 0.22 + dir.x * 0.35;
    const startY = oy - 0.12 + dir.y * 0.35;
    const startZ = oz - Math.sin(yaw) * 0.22 + dir.z * 0.35;
    const aimX = ox + dir.x * 14 - startX;
    const aimY = oy + dir.y * 14 - startY;
    const aimZ = oz + dir.z * 14 - startZ;
    const aimLen = Math.hypot(aimX, aimY, aimZ) || 1;

    const axeState = new ThrownAxeState();
    axeState.ownerId = sid;
    axeState.x = Math.fround(startX);
    axeState.y = Math.fround(startY);
    axeState.z = Math.fround(startZ);
    axeState.yaw = Math.fround(yaw);
    axeState.pitchRot = 0;
    axeState.state = AXE_FLYING;
    this.state.axes.set(sid, axeState);

    this.axeRuntime.set(sid, {
      vx: (aimX / aimLen) * w.throwSpeed,
      vy: (aimY / aimLen) * w.throwSpeed + w.throwLift,
      vz: (aimZ / aimLen) * w.throwSpeed,
      hitSet: new Set()
    });
  }

  recallThrownAxe(sid, shooter) {
    const axe = this.state.axes.get(sid);
    const rt = this.axeRuntime.get(sid);
    if (!axe || !rt || shooter.axeState === AXE_HELD) return;
    shooter.axeState = AXE_RETURNING;
    axe.state = AXE_RETURNING;
    rt.hitSet.clear();
  }

  resetThrownAxeToHand(sid, shooter) {
    shooter.axeState = AXE_HELD;
    this.axeRuntime.delete(sid);
    if (this.state.axes.has(sid)) {
      this.state.axes.delete(sid);
    }
  }

  stepThrownAxes(dt) {
    if (this.state.axes.size === 0) return;
    const w = WEAPONS[3];

    for (const [sid, axe] of [...this.state.axes.entries()]) {
      const owner = this.state.players.get(sid);
      const rt = this.axeRuntime.get(sid);
      if (!owner || !rt) {
        this.state.axes.delete(sid);
        this.axeRuntime.delete(sid);
        continue;
      }

      if (axe.state === AXE_FLYING) {
        const px = axe.x;
        const py = axe.y;
        const pz = axe.z;
        rt.vy -= w.throwGravity * dt;
        const nx = px + rt.vx * dt;
        const ny = py + rt.vy * dt;
        const nz = pz + rt.vz * dt;

        // Collision PvP sur le segment [prev -> next]
        const victim = this.state.pvp
          ? this.checkAxeSegmentHit(sid, px, py, pz, nx, ny, nz, w.throwDmg, w.throwHsMult, rt.hitSet)
          : null;

        const segDx = nx - px;
        const segDy = ny - py;
        const segDz = nz - pz;
        const segLen = Math.hypot(segDx, segDy, segDz) || 1e-4;
        const worldHit = raycastWorldSim(
          px,
          py,
          pz,
          segDx / segLen,
          segDy / segLen,
          segDz / segLen,
          segLen + 0.45,
          this.world
        );
        const gy = valsourdGround(nx, nz);

        if (victim) {
          this.applyAuthoritativeDamage(sid, owner, victim.targetId, victim.target, victim.dmg, victim.hs, w.name, {
            x: nx,
            y: ny,
            z: nz
          });
          axe.x = Math.fround(nx);
          axe.y = Math.fround(ny);
          axe.z = Math.fround(nz);
          axe.state = AXE_STUCK;
          owner.axeState = AXE_STUCK;
        } else if ((worldHit.hit && worldHit.dist <= segLen + 0.35) || ny <= gy + 0.18) {
          if (worldHit.hit && worldHit.dist <= segLen + 0.35) {
            axe.x = Math.fround(worldHit.x);
            axe.y = Math.fround(worldHit.y);
            axe.z = Math.fround(worldHit.z);
            this.applyStructuralDamage(worldHit, w, 0.85, segDx / segLen, segDy / segLen, segDz / segLen);
          } else {
            axe.x = Math.fround(nx);
            axe.y = Math.fround(gy + 0.18);
            axe.z = Math.fround(nz);
          }
          axe.state = AXE_STUCK;
          owner.axeState = AXE_STUCK;
        } else {
          axe.x = Math.fround(nx);
          axe.y = Math.fround(ny);
          axe.z = Math.fround(nz);
          axe.pitchRot = Math.fround(axe.pitchRot - dt * 16);
        }
      } else if (axe.state === AXE_RETURNING) {
        const px = axe.x;
        const py = axe.y;
        const pz = axe.z;
        const handX = owner.x;
        const handY = owner.y + (owner.crouch ? SIM_CONSTANTS.EYE_CROUCH : SIM_CONSTANTS.EYE_STAND) - 0.1;
        const handZ = owner.z;
        const dx = handX - px;
        const dy = handY - py;
        const dz = handZ - pz;
        const dist = Math.hypot(dx, dy, dz);

        if (dist < 1.25) {
          this.resetThrownAxeToHand(sid, owner);
        } else {
          const stepLen = Math.min(dist, w.recallSpeed * dt);
          const nx = px + (dx / dist) * stepLen;
          const ny = py + (dy / dist) * stepLen;
          const nz = pz + (dz / dist) * stepLen;

          if (this.state.pvp) {
            const victim = this.checkAxeSegmentHit(sid, px, py, pz, nx, ny, nz, w.recallDmg, w.throwHsMult, rt.hitSet);
            if (victim) {
              this.applyAuthoritativeDamage(sid, owner, victim.targetId, victim.target, victim.dmg, victim.hs, w.name, {
                x: nx,
                y: ny,
                z: nz
              });
            }
          }
          axe.x = Math.fround(nx);
          axe.y = Math.fround(ny);
          axe.z = Math.fround(nz);
          axe.pitchRot = Math.fround(axe.pitchRot + dt * 20);
        }
      }
    }
  }

  checkAxeSegmentHit(ownerId, x0, y0, z0, x1, y1, z1, baseDmg, hsMult, hitSet) {
    const sx = x1 - x0;
    const sy = y1 - y0;
    const sz = z1 - z0;
    const segLenSq = Math.max(1e-6, sx * sx + sy * sy + sz * sz);

    for (const [tid, target] of this.state.players.entries()) {
      if (tid === ownerId || !target.alive || hitSet.has(tid)) continue;
      const bodyY = target.y + (target.crouch ? 0.72 : 1.05);
      const headY = target.y + (target.crouch ? 1.14 : 1.62);
      const t = clamp(((target.x - x0) * sx + (bodyY - y0) * sy + (target.z - z0) * sz) / segLenSq, 0, 1);
      const cx = x0 + sx * t;
      const cy = y0 + sy * t;
      const cz = z0 + sz * t;
      const dHead = Math.hypot(cx - target.x, cy - headY, cz - target.z);
      const dBody = Math.hypot(cx - target.x, cy - bodyY, cz - target.z);
      if (dHead <= 0.68 || dBody <= 1.05) {
        const hs = dHead <= 0.68;
        hitSet.add(tid);
        return {
          targetId: tid,
          target,
          hs,
          dmg: hs ? Math.round(baseDmg * hsMult) : Math.round(baseDmg)
        };
      }
    }
    return null;
  }
}

module.exports = {
  GameRoom,
  ROOM_CODES_CHANNEL
};
