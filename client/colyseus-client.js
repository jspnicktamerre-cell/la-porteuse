/**
 * ============================================================================
 * LA PORTEUSE — ARCHITECTURE CLIENT MULTIJOUEUR COLYSEUS 0.18 + THREE.JS
 * ============================================================================
 * Séparation stricte en 6 couches indépendantes :
 *   1. NetworkTelemetryTracker     : Métriques réseau & graphiques temps réel (RTT, jitter, perte, octets, msg/s, drift, verdict)
 *   2. ColyseusNetworkAdapter      : SDK officiel @colyseus/sdk 0.18, Rooms, Schema, reconnexion & résilience mobile
 *   3. ClientSimulationController  : Predict 0.18, Reconciler local, Input buffering, stepPlayer déterministe partagé
 *   4. ThreeEntityTransformSystem  : Interpolation 3D sans téléportation (joueurs distants, câbles grappin, haches en vol)
 *   5. CharacterAnimationSystem    : Animations squelettiques Lou, traceurs, impacts, sons spatiaux, caméra FPS
 *   6. MultiplayerUI & DevOverlay  : Lobby LAN (IP:Port, code 4 lettres, salons) + Overlay développeur F3 complet
 */

const {
  Client,
  Callbacks,
  Predict,
  CloseCode,
  classifyDrift
} = require("@colyseus/sdk");

const {
  BTN_JUMP,
  BTN_SPRINT,
  BTN_CROUCH,
  BTN_ADS,
  BTN_SHOOT,
  BTN_RELOAD,
  BTN_GRAPPLE,
  AXE_HELD,
  AXE_FLYING,
  AXE_STUCK,
  AXE_RETURNING,
  PREDICTED_PLAYER_FIELDS,
  MoveInput,
  GameRoomState
} = require("../shared/schemas");

const { WEAPONS, getWeaponByIndex } = require("../shared/weapons");
const {
  SIM_CONSTANTS,
  clamp,
  wrapAngle,
  createSimWorld,
  stepPlayer
} = require("../shared/sim");

const ROOM_TYPE = "valsourd_fps";
const RECONN_STORAGE_KEY = "porteuse.colyseus.reconn.v1";

/* ============================================================================
 * 1. TÉLÉMÉTRIE RÉSEAU & GRAPHIQUE TEMPS RÉEL
 * ============================================================================ */
class NetworkTelemetryTracker {
  constructor() {
    this.connState = "HORS LIGNE";
    this.rttMs = null;
    this.smoothedRttMs = null;
    this.jitterMs = 0;
    this.lossPct = 0;

    // Compteurs de trames WebSocket réelles (octets & messages)
    this.txMsgsTotal = 0;
    this.rxMsgsTotal = 0;
    this.txBytesTotal = 0;
    this.rxBytesTotal = 0;
    this.lastTxBytes = 0;
    this.lastRxBytes = 0;
    this.avgTxBytes = 0;
    this.avgRxBytes = 0;
    this.txMsgPerSec = 0;
    this.rxMsgPerSec = 0;
    this.txKBps = 0;
    this.rxKBps = 0;
    this._winTxMsgs = 0;
    this._winRxMsgs = 0;
    this._winTxBytes = 0;
    this._winRxBytes = 0;
    this._lastRateTs = performance.now();

    // Sondes de perte applicative & gigue RTT
    this._probeSeq = 0;
    this._pendingProbes = new Map(); // seq -> sentPerfNow
    this._probesSent = 0;
    this._probesAcked = 0;
    this._probesLost = 0;
    this._lastProbeRtt = null;
    this._probeJitterEma = 0;

    // Métriques simulation & réconciliation
    this.serverTickRate = SIM_CONSTANTS.TICK_RATE;
    this.serverPatchRate = SIM_CONSTANTS.PATCH_RATE_HZ;
    this.serverSimMs = 0;
    this.clientSimMs = 0;
    this.sentInputs = 0;
    this.ackedInputs = 0;
    this.pendingInputs = 0;
    this.driftEma = 0;
    this.driftPeak = 0;
    this.lastCorrection = 0;
    this.driftVerdict = "SYNCHRO";

    // Métriques rendu graphique Three.js
    this.fps = 60;
    this.frameMs = 16.6;
    this.frameP95Ms = 16.6;
    this.cpuRenderMs = 1.5;
    this._frameSamples = [];
    this._lastRafTs = 0;
  }

  resetSession() {
    this.rttMs = null;
    this.smoothedRttMs = null;
    this.jitterMs = 0;
    this.lossPct = 0;
    this.txMsgsTotal = 0;
    this.rxMsgsTotal = 0;
    this.txBytesTotal = 0;
    this.rxBytesTotal = 0;
    this.lastTxBytes = 0;
    this.lastRxBytes = 0;
    this.avgTxBytes = 0;
    this.avgRxBytes = 0;
    this.txMsgPerSec = 0;
    this.rxMsgPerSec = 0;
    this.txKBps = 0;
    this.rxKBps = 0;
    this._winTxMsgs = 0;
    this._winRxMsgs = 0;
    this._winTxBytes = 0;
    this._winRxBytes = 0;
    this._pendingProbes.clear();
    this._probesSent = 0;
    this._probesAcked = 0;
    this._probesLost = 0;
    this._lastProbeRtt = null;
    this._probeJitterEma = 0;
    this.sentInputs = 0;
    this.ackedInputs = 0;
    this.pendingInputs = 0;
    this.driftEma = 0;
    this.driftPeak = 0;
    this.lastCorrection = 0;
    this.driftVerdict = "SYNCHRO";
  }

  byteLen(data) {
    if (!data) return 0;
    if (typeof data.byteLength === "number") return data.byteLength;
    if (typeof data.size === "number") return data.size;
    if (typeof data === "string") return data.length;
    return 0;
  }

  recordTx(bytes) {
    this.txMsgsTotal++;
    this.txBytesTotal += bytes;
    this.lastTxBytes = bytes;
    this.avgTxBytes = this.txMsgsTotal > 0 ? Math.round(this.txBytesTotal / this.txMsgsTotal) : bytes;
    this._winTxMsgs++;
    this._winTxBytes += bytes;
  }

  recordRx(bytes) {
    this.rxMsgsTotal++;
    this.rxBytesTotal += bytes;
    this.lastRxBytes = bytes;
    this.avgRxBytes = this.rxMsgsTotal > 0 ? Math.round(this.rxBytesTotal / this.rxMsgsTotal) : bytes;
    this._winRxMsgs++;
    this._winRxBytes += bytes;
  }

  instrumentRoomSocket(room) {
    try {
      const ws = room?.connection?.transport?.ws;
      if (!ws || ws.__lpInstrumented) return;
      ws.__lpInstrumented = true;

      const origSend = ws.send.bind(ws);
      ws.send = (data, ...rest) => {
        this.recordTx(this.byteLen(data));
        return origSend(data, ...rest);
      };

      ws.addEventListener("message", (ev) => {
        this.recordRx(this.byteLen(ev.data));
      });
    } catch {
      // Transport non-standard (tests mocks éventuels)
    }
  }

  sendProbe(room) {
    if (!room) return;
    const now = performance.now();
    // Expire les sondes sans réponse depuis > 3000 ms
    for (const [seq, sentAt] of this._pendingProbes.entries()) {
      if (now - sentAt > 3000) {
        this._pendingProbes.delete(seq);
        this._probesLost++;
      }
    }
    const seq = ++this._probeSeq;
    this._probesSent++;
    this._pendingProbes.set(seq, now);
    this._recalcLoss();
    try {
      room.send("net_probe", { seq, clientTs: now });
    } catch {}
  }

  onProbeAck(payload) {
    if (!payload) return;
    const seq = payload.seq | 0;
    const sentAt = this._pendingProbes.get(seq);
    if (sentAt === undefined) return;
    this._pendingProbes.delete(seq);
    this._probesAcked++;
    const rtt = Math.max(0, performance.now() - sentAt);
    if (this._lastProbeRtt !== null) {
      const delta = Math.abs(rtt - this._lastProbeRtt);
      this._probeJitterEma += (delta - this._probeJitterEma) / 16;
    }
    this._lastProbeRtt = rtt;
    if (this.rttMs === null) this.rttMs = Math.round(rtt);
    else this.rttMs = Math.round(this.rttMs * 0.7 + rtt * 0.3);
    this._recalcLoss();
  }

  _recalcLoss() {
    const completed = this._probesAcked + this._probesLost;
    this.lossPct = completed > 0 ? (this._probesLost / completed) * 100 : 0;
  }

  recordFrame(now, cpuMs, perfFps, perfFrameMs) {
    if (this._lastRafTs > 0) {
      const dtMs = now - this._lastRafTs;
      if (dtMs > 0 && dtMs < 500) {
        this._frameSamples.push(dtMs);
        if (this._frameSamples.length > 90) this._frameSamples.shift();
      }
    }
    this._lastRafTs = now;
    if (typeof perfFps === "number" && perfFps > 0) this.fps = perfFps;
    if (typeof perfFrameMs === "number" && perfFrameMs > 0) this.frameMs = perfFrameMs;
    if (typeof cpuMs === "number" && cpuMs >= 0) this.cpuRenderMs = cpuMs;

    if (this._frameSamples.length >= 10) {
      const sorted = [...this._frameSamples].sort((a, b) => a - b);
      this.frameP95Ms = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    } else {
      this.frameP95Ms = this.frameMs;
    }

    const elapsed = now - this._lastRateTs;
    if (elapsed >= 1000) {
      const sec = elapsed / 1000;
      this.txMsgPerSec = +(this._winTxMsgs / sec).toFixed(1);
      this.rxMsgPerSec = +(this._winRxMsgs / sec).toFixed(1);
      this.txKBps = +(this._winTxBytes / 1024 / sec).toFixed(2);
      this.rxKBps = +(this._winRxBytes / 1024 / sec).toFixed(2);
      this._winTxMsgs = 0;
      this._winRxMsgs = 0;
      this._winTxBytes = 0;
      this._winRxBytes = 0;
      this._lastRateTs = now;
    }
  }

  updateFromNetcode(room, inputHandle, reconciler) {
    if (!room) return;
    if (room.clock) {
      const clockRtt = room.clock.smoothedRtt?.() || room.clock.rtt?.() || 0;
      const clockJit = room.clock.jitter?.() || 0;
      if (clockRtt > 0) {
        this.smoothedRttMs = Math.round(clockRtt);
        if (this.rttMs === null) this.rttMs = this.smoothedRttMs;
      }
      this.jitterMs = +(Math.max(clockJit, this._probeJitterEma)).toFixed(1);
    }
    if (room.state) {
      this.serverTickRate = room.state.tickRate || SIM_CONSTANTS.TICK_RATE;
      this.serverPatchRate = room.state.patchRateHz || SIM_CONSTANTS.PATCH_RATE_HZ;
      this.serverSimMs = +((room.state.serverSimUs || 0) / 1000).toFixed(2);
    }
    if (inputHandle) {
      this.sentInputs = inputHandle.sentCount || 0;
      this.ackedInputs = inputHandle.lastProcessed || 0;
      this.pendingInputs = inputHandle.pendingCount || 0;
    }
    if (reconciler && reconciler.drift) {
      this.driftEma = +(reconciler.drift.ema || 0).toFixed(4);
      this.driftPeak = +(reconciler.drift.peak || 0).toFixed(4);
      this.lastCorrection = +(reconciler.lastCorrectionMag || 0).toFixed(4);
      try {
        const st = classifyDrift ? classifyDrift(reconciler.drift, 0.25) : "matched";
        this.driftVerdict =
          st === "diverging" ? "DIVERGENCE" : st === "jitter" ? "GIGUE" : "SYNCHRO";
      } catch {
        this.driftVerdict = this.driftEma > 0.25 ? "DIVERGENCE" : "SYNCHRO";
      }
    }
  }

  /** Distingue explicitement les problèmes de rendu graphique 3D des problèmes réseau Wi-Fi. */
  computeDiagnosticVerdict(inRoom) {
    const gfxSlow = this.fps < 36 || this.frameP95Ms > 30;
    if (!inRoom) {
      return gfxSlow
        ? { level: "warn", tag: "GRAPHIQUE", text: "Rendu GPU/CPU lourd (baisse la résolution ou les ombres F10)" }
        : { level: "ok", tag: "SOLO OK", text: "Rendu 3D fluide · Multijoueur prêt" };
    }
    const rtt = this.smoothedRttMs ?? this.rttMs ?? 0;
    const netBad =
      this.connState.startsWith("RECONNEXION") ||
      rtt > 95 ||
      this.jitterMs > 24 ||
      this.lossPct > 2.0 ||
      this.pendingInputs > 14;

    if (gfxSlow && netBad) {
      return {
        level: "err",
        tag: "GRAPHIQUE + RÉSEAU",
        text: "Surcharge GPU locale ET latence/gigue Wi-Fi élevées"
      };
    }
    if (gfxSlow) {
      return {
        level: "warn",
        tag: "GRAPHIQUE LOCAL",
        text: "Réseau sain, mais FPS bas : goulot GPU/CPU (ajuste F10)"
      };
    }
    if (netBad) {
      return {
        level: "warn",
        tag: "RÉSEAU WI-FI",
        text: "Rendu 3D fluide, mais gigue/latence réseau détectée"
      };
    }
    return {
      level: "ok",
      tag: "NOMINAL",
      text: "Rendu 3D fluide & Synchronisation Colyseus optimale"
    };
  }
}

/* ============================================================================
 * 2 & 3. SIMULATEUR CLIENT PRÉDIT + COUCHE RÉSEAU COLYSEUS 0.18 + RENDU 3D
 * ============================================================================ */
class ShColyseusMultiplayer {
  constructor(LP, SH, audio) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.audio = audio;

    this.telemetry = new NetworkTelemetryTracker();
    this.world = createSimWorld();

    // État Colyseus 0.18
    this.client = null;
    this.room = null;
    this.callbacks = null;
    this.predict = null;
    this.inputHandle = null;
    this.reconciler = null;
    this.connected = false;
    this.inRoom = false;
    this.myId = null;
    this.roomCode = null;
    this.hostId = null;
    this.pvp = true;

    // Entités Three.js séparées de l'état réseau
    this.players = new Map();     // sessionId -> RemotePlayerEntity
    this.axeEntities = new Map(); // ownerId -> ThrownAxe3DEntity

    // Buffers & intentions locales
    this._fireSeq = 0;
    this._reloadQueued = false;
    this._grappleToggleQueued = false;
    this._probeAccum = 0;
    this._pingReportAccum = 0;
    this._reconnectingManual = false;
    this._smoothedEyeH = SIM_CONSTANTS.EYE_STAND;
    this._stepFootPhase = 0;
    this._tagV = LP.V(0, 0, 0);

    // Configuration utilisateur persistante
    this.myName =
      localStorage.getItem("porteuse.mp.name") ||
      `Joueur-${Math.floor(100 + Math.random() * 899)}`;
    const savedAddr = (localStorage.getItem("porteuse.mp.addr") || "").trim();
    const hostAddr =
      location.host && !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(location.host)
        ? location.host
        : location.port
          ? `${location.hostname}:${location.port}`
          : "";
    this.serverAddr = hostAddr || savedAddr || "127.0.0.1:8765";
    this.modalOpen = false;
    this.serverInfo = null;

    // Groupe 3D dédié aux entités multijoueurs
    this.group = new LP.Group();
    this.G.scene.add(this.group);

    this.installEngineHooks();
    this.buildUI();
    this.buildDiagnosticOverlay();
    this.installMobileAndNetworkLifecycle();
    this.fetchInfo();
  }

  // Compatibilité ascendante avec les propriétés lues par ShPerf / HUD
  get pingMs() {
    return this.telemetry.smoothedRttMs ?? this.telemetry.rttMs;
  }
  get lossPct() {
    return this.telemetry.lossPct;
  }

  isAuthoritativeActive() {
    return !!(this.inRoom && this.room && this.G.mode === "play");
  }

  deviceLabel(d) {
    return d === "phone" ? "TÉL" : d === "tablet" ? "TAB" : "PC";
  }

  /* ---------- Hooks propres sur la boucle moteur & caméra Three.js ---------- */
  installEngineHooks() {
    const G = this.G;
    const SH = this.SH;

    // Sépare complètement la simulation locale solo de la simulation prédite Colyseus :
    // quand une Room Colyseus est active, G.player() ne déplace plus G.p en parallèle !
    if (!G.__colyseusPlayerHooked && typeof G.player === "function") {
      G.__colyseusPlayerHooked = true;
      const origPlayer = G.player.bind(G);
      G.player = (dt) => {
        if (this.isAuthoritativeActive()) {
          this.stepLocalPredictedMovement(dt);
          return;
        }
        origPlayer(dt);
      };
    }

    // Note : le lissage caméra FPS (eyeH accroupi/debout) est branché directement dans LaPorteuse.html
    // via this.updateEyeHeight(dt) afin d'éviter toute course avec setTimeout.
  }

  getSmoothedEyeHeight(dt) {
    const targetEye = this.G.crouch ? SIM_CONSTANTS.EYE_CROUCH : SIM_CONSTANTS.EYE_STAND;
    const k = 1 - Math.exp(-16 * Math.min(dt || 0.016, 0.1));
    this._smoothedEyeH += (targetEye - this._smoothedEyeH) * k;
    return this._smoothedEyeH;
  }

  /* ---------- Gestion cycle de vie Mobile (iOS/Android), Wi-Fi & Orientation ---------- */
  installMobileAndNetworkLifecycle() {
    const clearStuckInputs = () => {
      if (this.G?.keys) {
        for (const k of Object.keys(this.G.keys)) this.G.keys[k] = 0;
      }
      if (this.SH) {
        this.SH.shooting = false;
        this.SH.semiLock = false;
      }
      if (this.SH?.mobile) {
        this.SH.mobile.joyTouchId = null;
        this.SH.mobile.lookTouchId = null;
        this.SH.mobile.joyX = 0;
        this.SH.mobile.joyY = 0;
        if (this.SH.mobile.elKnob) {
          this.SH.mobile.elKnob.style.transform = "translate(0,0)";
        }
      }
    };

    // Mise en arrière-plan / reprise sur Android & iOS
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearStuckInputs();
      } else {
        this.G.last = performance.now();
        try { this.audio?.ctx?.()?.resume?.(); } catch {}
        this.handleForegroundResume();
      }
    });

    window.addEventListener("pageshow", () => {
      this.G.last = performance.now();
      this.handleForegroundResume();
    });

    window.addEventListener("pagehide", () => {
      clearStuckInputs();
    });

    // Changements de réseau Wi-Fi / cellulaire
    window.addEventListener("offline", () => {
      clearStuckInputs();
      if (this.inRoom) {
        this.telemetry.connState = "RÉSEAU HORS LIGNE";
        this.showNetBanner("Wi-Fi coupé — en attente du réseau...", "warn");
      }
    });

    window.addEventListener("online", () => {
      if (this.inRoom || this.getSavedReconnection()) {
        this.showNetBanner("Wi-Fi détecté — reprise de la session Colyseus...", "info");
        this.handleForegroundResume();
      }
    });

    if (navigator.connection && typeof navigator.connection.addEventListener === "function") {
      navigator.connection.addEventListener("change", () => {
        if (this.room) {
          this.telemetry.sendProbe(this.room);
        }
      });
    }

    // Rotation d'écran & barre d'adresse mobile dynamique (visualViewport)
    const onViewportChange = () => {
      clearStuckInputs();
      try {
        this.G?.R?.resize?.();
        this.SH?.mobile?.applyOrientation?.();
      } catch {}
    };
    window.addEventListener("orientationchange", () => setTimeout(onViewportChange, 120));
    window.visualViewport?.addEventListener?.("resize", onViewportChange);
  }

  saveReconnectionToken(room) {
    if (!room?.reconnectionToken) return;
    try {
      sessionStorage.setItem(
        RECONN_STORAGE_KEY,
        JSON.stringify({
          token: room.reconnectionToken,
          addr: this.serverAddr,
          code: room.roomId,
          savedAt: Date.now()
        })
      );
    } catch {}
  }

  clearSavedReconnection() {
    try { sessionStorage.removeItem(RECONN_STORAGE_KEY); } catch {}
  }

  getSavedReconnection() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(RECONN_STORAGE_KEY) || "null");
      if (!raw || !raw.token) return null;
      // Fenêtre de grâce serveur = 45s
      if (Date.now() - raw.savedAt > 43000) {
        this.clearSavedReconnection();
        return null;
      }
      return raw;
    } catch {
      return null;
    }
  }

  async handleForegroundResume() {
    if (this._reconnectingManual) return;
    // Si la salle est déjà ouverte et saine, envoie juste une sonde immédiate
    if (this.room && this.connected) {
      this.telemetry.sendProbe(this.room);
      return;
    }
    // Si le système mobile a fermé le socket pendant la veille et que le SDK n'a pas encore repris
    if (this.room?.reconnection?.isReconnecting) return;
    const saved = this.getSavedReconnection();
    if (!saved) return;

    this._reconnectingManual = true;
    this.telemetry.connState = "RECONNEXION...";
    this.showNetBanner(`Reconnexion à la partie ${saved.code}...`, "warn");
    try {
      const cli = this.createSdkClient(saved.addr);
      const room = await cli.reconnect(saved.token, GameRoomState);
      this.bindRoom(cli, room);
      this.showNetBanner(`Reconnecté à la partie ${room.roomId} !`, "ok", 2200);
    } catch {
      this.clearSavedReconnection();
      this.showNetBanner("Session expirée après mise en veille prolongée.", "err", 3500);
    } finally {
      this._reconnectingManual = false;
    }
  }

  /* ---------- Résolution intelligente d'état de l'overlay ---------- */
  checkExistingOverlay() {
    // Masque tout ancien mini-overlay hérité pour n'avoir qu'une seule source de diagnostic F3
    if (this.SH.perf?.elOverlay && this.SH.perf.elOverlay.style.display !== "none") {
      this.SH.perf.elOverlay.style.display = "none";
    }
  }

  /* ---------- Connexion SDK Officiel @colyseus/sdk 0.18 ---------- */
  getAddr() {
    const inp = document.getElementById("mp-addr");
    const v = (inp?.value || this.serverAddr || location.host || "127.0.0.1:8765")
      .trim()
      .replace(/^(https?|wss?):\/\//i, "")
      .replace(/\/.*$/, "");
    this.serverAddr = v;
    try { localStorage.setItem("porteuse.mp.addr", v); } catch {}
    return v;
  }

  getName() {
    const inp = document.getElementById("mp-name");
    const v = (inp?.value || this.myName).trim().slice(0, 18) || "Joueur";
    this.myName = v;
    try { localStorage.setItem("porteuse.mp.name", v); } catch {}
    return v;
  }

  getHttpBase() {
    const proto = location.protocol === "https:" ? "https:" : "http:";
    return `${proto}//${this.getAddr()}`;
  }

  createSdkClient(addrOverride) {
    const proto = location.protocol === "https:" ? "https" : "http";
    const addr = addrOverride || this.getAddr();
    return new Client(`${proto}://${addr}`);
  }

  async fetchInfo() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch(`${this.getHttpBase()}/api/info`, { signal: ctrl.signal });
      clearTimeout(timer);
      const d = await r.json();
      if (d?.ok) {
        this.serverInfo = d;
        if (this.elLanInfo) {
          this.elLanInfo.innerHTML =
            `<b>Serveur Colyseus ${d.colyseusVersion || "0.18"} actif</b> · ` +
            `IP Hôte : <b>${d.ip}:${d.port}</b> (${d.players} j · ${d.tickRate} Hz)`;
        }
        return d;
      }
    } catch {
      if (this.elLanInfo) {
        this.elLanInfo.textContent =
          "Serveur Colyseus hors ligne — lance start_lan.bat (ou npm start) sur le PC hôte.";
      }
    }
    return null;
  }

  async refreshRooms() {
    await this.fetchInfo();
    if (!this.elRooms) return;
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const r = await fetch(`${this.getHttpBase()}/api/rooms`, { signal: ctrl.signal });
      clearTimeout(timer);
      const d = await r.json();
      if (!d?.rooms?.length) {
        this.elRooms.innerHTML = `<div class="mp-status">Aucune partie active. Clique sur « Créer une partie » !</div>`;
        return;
      }
      this.elRooms.innerHTML = d.rooms
        .map(
          (rm) => `
        <div class="mp-room">
          <span><b>${rm.code}</b> — ${this.escapeHtml(rm.name)} (${rm.count}/${rm.maxClients || 12} j · ${rm.pvp ? "PvP" : "Coop"})</span>
          <button class="mp-btn" style="margin:0;padding:4px 10px;min-height:28px" data-join="${rm.code}">Rejoindre</button>
        </div>`
        )
        .join("");
      this.elRooms.querySelectorAll("[data-join]").forEach((b) => {
        b.onclick = () => this.joinRoom(b.dataset.join);
      });
    } catch {
      this.elRooms.innerHTML = `<div class="mp-status mp-err">Impossible de joindre ${this.escapeHtml(this.getAddr())}</div>`;
    }
  }

  async createRoom() {
    this.setMsg("Création de la salle Colyseus 0.18...");
    this.telemetry.connState = "CONNEXION...";
    try {
      await this.leaveCurrentRoom(true);
      const cli = this.createSdkClient();
      const room = await cli.create(
        ROOM_TYPE,
        {
          name: this.getName(),
          roomName: `Partie de ${this.getName()}`,
          device: this.SH.device || "pc",
          pvp: true
        },
        GameRoomState
      );
      this.bindRoom(cli, room);
      this.setMsg(`Salle ${room.roomId} créée ! Partage ce code sur le Wi-Fi.`);
    } catch (err) {
      this.telemetry.connState = "ERREUR";
      this.setMsg(`Échec de création : ${err?.message || "Serveur injoignable"}`, true);
    }
  }

  async joinRoom(code) {
    const cleanCode = String(code || "").trim().toUpperCase();
    if (cleanCode.length < 3) {
      this.setMsg("Entre un code de partie à 4 caractères.", true);
      return;
    }
    this.setMsg(`Connexion à la salle ${cleanCode}...`);
    this.telemetry.connState = "CONNEXION...";
    try {
      await this.leaveCurrentRoom(true);
      const cli = this.createSdkClient();
      const room = await cli.joinById(
        cleanCode,
        {
          name: this.getName(),
          device: this.SH.device || "pc"
        },
        GameRoomState
      );
      this.bindRoom(cli, room);
      this.setMsg(`Connecté à la salle ${room.roomId} !`);
    } catch (err) {
      this.telemetry.connState = "ERREUR";
      this.setMsg(`Impossible de rejoindre ${cleanCode} : partie introuvable ou pleine.`, true);
    }
  }

  async leaveCurrentRoom(consented = true) {
    this.clearSavedReconnection();
    if (this.predict) {
      try { this.predict.dispose(); } catch {}
      this.predict = null;
    }
    this.reconciler = null;
    this.inputHandle = null;
    this.callbacks = null;
    if (this.room) {
      const r = this.room;
      this.room = null;
      try { await r.leave(consented); } catch {}
    }
    this.connected = false;
    this.inRoom = false;
    this.roomCode = null;
    this.hostId = null;
    this.myId = null;
    this.SH.mpDead = false;
    this.world.collapsedSet.clear();
    this.clearRemotes();
    this.clearAxeEntities();
    this.telemetry.resetSession();
    this.telemetry.connState = "HORS LIGNE";
    if (this.elBtn) this.elBtn.textContent = "MULTIJOUEUR";
  }

  /* ---------- Liaison Room Colyseus + Netcode Predict/Reconciler ---------- */
  bindRoom(cli, room) {
    this.client = cli;
    this.room = room;
    this.connected = true;
    this.inRoom = true;
    this.myId = room.sessionId;
    this.roomCode = room.roomId;
    this.telemetry.resetSession();
    this.telemetry.connState = "CONNECTÉ (COLYSEUS 0.18)";
    this.telemetry.instrumentRoomSocket(room);
    this.saveReconnectionToken(room);

    // Configuration de reconnexion résiliente (idéal Wi-Fi mobile & micro-coupures)
    if (room.reconnection) {
      room.reconnection.enabled = true;
      room.reconnection.maxRetries = 18;
      room.reconnection.minDelay = 300;
      room.reconnection.maxDelay = 3000;
      room.reconnection.minUptime = 0;
    }

    // Netcode Colyseus 0.18 : Predict + Interpolation des entités distantes
    this.predict = Predict.get(room, {
      mode: "lerp",
      delay: SIM_CONSTANTS.INTERP_DELAY_MS,
      name: "valsourd-fps"
    });

    // Séparation stricte des champs linéaires (x, y, z) et angulaires (yaw, pitch sur le plus court arc !)
    this.predict.attachAll("players", {
      mode: "lerp",
      delay: SIM_CONSTANTS.INTERP_DELAY_MS,
      fields: ["x", "y", "z"],
      snap: 8
    });
    this.predict.attachAll("players", {
      mode: "lerp",
      delay: SIM_CONSTANTS.INTERP_DELAY_MS,
      fields: ["yaw", "pitch"],
      angle: true
    });

    // Interpolation 3D des Haches Viking lancées en boomerang
    this.predict.attachAll("axes", {
      mode: "lerp",
      delay: 55,
      fields: ["x", "y", "z"],
      snap: 10
    });
    this.predict.attachAll("axes", {
      mode: "lerp",
      delay: 55,
      fields: ["yaw", "pitchRot"],
      angle: true
    });

    this.callbacks = Callbacks.get(room);
    this.bindSchemaCallbacks(room, this.callbacks);
    this.bindRoomMessages(room);
    this.bindLifecycleEvents(room);

    // Demande l'état initial des destructions de la manche une fois tous les onMessage enregistrés
    room.send("client_ready", {});
    this.telemetry.sendProbe(room);

    this.showView("lobby");
    this.refreshLobbyUI();
  }

  bindSchemaCallbacks(room, cb) {
    cb.listen("code", (val) => {
      if (val) this.roomCode = val;
      this.refreshLobbyUI();
    });
    cb.listen("hostId", (val) => {
      this.hostId = val;
      this.refreshLobbyUI();
    });
    cb.listen("pvp", (val) => {
      this.pvp = !!val;
      this.refreshLobbyUI();
    });
    cb.listen("round", (val) => {
      if (val) this.SH.round = val;
    });
    cb.listen("roundTimeLeft", (val) => {
      if (typeof val === "number") this.SH.roundTime = val;
    });

    cb.onAdd("players", (player, sessionId) => {
      if (sessionId === this.myId) {
        this.attachLocalReconciler(room, player, cb);
      } else {
        this.createRemoteAvatar(sessionId, player, cb);
      }
      this.refreshLobbyUI();
    });

    cb.onRemove("players", (_player, sessionId) => {
      if (sessionId !== this.myId) {
        this.removeRemote(sessionId);
      }
      this.refreshLobbyUI();
    });

    cb.onAdd("axes", (axeState, ownerId) => {
      this.createOrUpdateAxeEntity(ownerId, axeState);
    });

    cb.onRemove("axes", (_axeState, ownerId) => {
      this.removeAxeEntity(ownerId);
    });
  }

  attachLocalReconciler(room, selfPlayer, cb) {
    // Positionne immédiatement le joueur local sur son spawn autoritaire initial
    this.G.p.set(selfPlayer.x, selfPlayer.y, selfPlayer.z);
    this.SH.playerY = selfPlayer.y;
    this.G.yaw = selfPlayer.yaw;
    this.G.pitch = selfPlayer.pitch || 0;
    this.SH.jumpY = 0;
    this.SH.vy = 0;

    this.inputHandle = room.input({ type: MoveInput, mode: "reliable" });
    this.reconciler = this.predict.reconciler(selfPlayer, {
      input: this.inputHandle,
      fields: PREDICTED_PLAYER_FIELDS,
      step: (ctx, st, cmd) => stepPlayer(ctx, st, cmd, this.world),
      smoothMs: 55,
      snap: 8,
      warnOnDivergence: 0.25
    });

    // Synchronisation réactive des états de combat autoritaires (PV, munitions, mort, arme)
    const syncLocalCombat = () => {
      this.SH.hp = selfPlayer.hp;
      this.SH.maxHp = selfPlayer.maxHp || 100;
      this.SH.mpDead = !selfPlayer.alive;
      const w = getWeaponByIndex(selfPlayer.wpn);
      if (w && this.SH.ammo?.[w.id]) {
        this.SH.ammo[w.id].mag = selfPlayer.mag;
        this.SH.ammo[w.id].res = selfPlayer.reserve;
      }
      // Si l'état de la hache du joueur local revient en main côté serveur, restaure le viewmodel
      if (selfPlayer.axeState === AXE_HELD && this.SH.axeState !== "held") {
        this.SH.axeState = "held";
        if (this.SH.curModel) this.SH.curModel.visible = true;
      } else if (selfPlayer.axeState !== AXE_HELD) {
        this.SH.axeState = selfPlayer.axeState === AXE_RETURNING ? "returning" : "flying";
      }
      this.SH.api?.updateHUD?.();
    };

    syncLocalCombat();
    cb.listen(selfPlayer, "hp", () => { syncLocalCombat(); this.refreshLobbyUI(); });
    cb.listen(selfPlayer, "alive", () => { syncLocalCombat(); this.refreshLobbyUI(); });
    cb.listen(selfPlayer, "mag", () => syncLocalCombat());
    cb.listen(selfPlayer, "reserve", () => syncLocalCombat());
    cb.listen(selfPlayer, "reloading", (isRel) => {
      if (!isRel && this.SH.reloading) {
        this.SH.reloading = false;
        this.SH.reloadT = 0;
      }
      syncLocalCombat();
    });
    cb.listen(selfPlayer, "axeState", () => syncLocalCombat());
    cb.listen(selfPlayer, "kills", () => this.refreshLobbyUI());
    cb.listen(selfPlayer, "deaths", () => this.refreshLobbyUI());
    cb.listen(selfPlayer, "ping", () => this.refreshLobbyUI());
    cb.listen(selfPlayer, "connected", () => this.refreshLobbyUI());
  }

  bindRoomMessages(room) {
    room.onMessage("world_sync", (m) => {
      this.world.collapsedSet.clear();
      if (Array.isArray(m?.collapsed)) {
        for (const idx of m.collapsed) {
          this.world.collapsedSet.add(idx);
          const col = this.G.L?.colliders?.[idx];
          if (col && !col.off?.()) {
            this.SH.destr?.collapseCollider?.(col, this.LP.V(0, -1, 0), "stone", "#8a847c", 3);
          }
        }
      }
    });

    room.onMessage("net_probe_ack", (m) => {
      this.telemetry.onProbeAck(m);
    });

    room.onMessage("game_start", (m) => {
      this.pvp = !!m.pvp;
      if (m.round) this.SH.round = m.round;
      if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
      this.SH.mpDead = false;
      this.SH.hp = 100;
      this.world.collapsedSet.clear();
      this.toggleModal(false);
      if (this.G.mode !== "play") {
        this.G.start?.(1);
      } else {
        this.SH.destr?.rebuildWorld?.(true);
      }
      // Aligne immédiatement G.p sur la position de spawn attribuée par le serveur
      const me = room.state?.players?.get(this.myId);
      if (me) {
        this.G.p.set(me.x, me.y, me.z);
        this.SH.playerY = me.y;
        this.G.yaw = me.yaw;
      }
      this.G.ui?.toast?.(`Partie ${m.code}`, this.pvp ? "Combat PvP Autoritaire lancé !" : "Mode Coop lancé !");
    });

    room.onMessage("round_reset", (m) => {
      this.world.collapsedSet.clear();
      this.SH.round = m.round || this.SH.round + 1;
      this.SH.roundTime = m.timeLeft ?? 60;
      this.SH.mpDead = false;
      this.SH.hp = this.SH.maxHp || 100;
      this.SH.api?.resetRound?.(this.SH.round);
    });

    room.onMessage("evt_fire", (m) => {
      // Le tireur local a déjà affiché son traceur/son immédiatement à la commande
      if (m.id === this.myId) return;
      this.onRemoteFire(m);
    });

    room.onMessage("evt_collapse", (m) => {
      if (typeof m?.colliderIdx !== "number") return;
      this.world.collapsedSet.add(m.colliderIdx);
      const col = this.G.L?.colliders?.[m.colliderIdx];
      if (col && !col.off?.()) {
        this.SH.destr?.collapseCollider?.(
          col,
          this.LP.V(m.dx || 0, m.dy || -0.3, m.dz || -1),
          "stone",
          "#9a8f88",
          1
        );
      }
    });

    room.onMessage("evt_hit", (m) => {
      this.onPlayerHit(m);
    });

    room.onMessage("evt_kill", (m) => {
      this.SH.api?.addFeed?.(
        `${m.killerName} ◎ ${m.victimName}${m.hs ? " (TÊTE)" : ""}`,
        m.hs
      );
      if (m.killerId === this.myId) {
        this.SH.kills++;
        this.SH.score += m.hs ? 200 : 150;
        this.G.ui?.toast?.("Élimination !", `${m.victimName}${m.hs ? " (Tête) +200" : " +150"}`);
      } else if (m.victimId === this.myId) {
        this.SH.mpDead = true;
        this.SH.hp = 0;
        this.SH.shooting = false;
        this.SH.dmgFlashT = 0.85;
        this.G.ui?.toast?.("Éliminé !", `${m.killerName} t'a eu — Respawn dans 2,6s`);
      }
      this.refreshLobbyUI();
    });

    room.onMessage("evt_respawn", (m) => {
      if (m.id === this.myId) {
        this.SH.mpDead = false;
        this.SH.hp = m.hp || 100;
        this.SH.jumpY = 0;
        this.SH.vy = 0;
        this.SH.grounded = true;
        this.G.p.set(m.x, m.y, m.z);
        this.SH.playerY = m.y;
        if (typeof m.yaw === "number") this.G.yaw = m.yaw;
        this.G.ui?.toast?.("Respawn", "De retour au combat !");
      }
    });
  }

  bindLifecycleEvents(room) {
    room.onDrop((_code, _reason) => {
      this.connected = false;
      this.telemetry.connState = "RECONNEXION AUTO...";
      this.showNetBanner("Connexion interrompue — reconnexion automatique Colyseus...", "warn");
    });

    room.onReconnect(() => {
      this.connected = true;
      this.telemetry.connState = "CONNECTÉ (COLYSEUS 0.18)";
      this.telemetry.instrumentRoomSocket(room);
      this.saveReconnectionToken(room);
      this.showNetBanner("Connexion rétablie !", "ok", 2200);
      this.refreshLobbyUI();
    });

    room.onError((code, message) => {
      this.setMsg(`Erreur réseau (${code}) : ${message || "inconnue"}`, true);
    });

    room.onLeave((code, _reason) => {
      const unexpected =
        code !== CloseCode.CONSENTED && code !== CloseCode.NORMAL_CLOSURE;
      if (unexpected) {
        this.showNetBanner("Déconnecté du serveur multijoueur.", "err", 4000);
      }
      this.clearSavedReconnection();
      if (this.predict) {
        try { this.predict.dispose(); } catch {}
        this.predict = null;
      }
      this.room = null;
      this.reconciler = null;
      this.inputHandle = null;
      this.connected = false;
      this.inRoom = false;
      this.roomCode = null;
      this.SH.mpDead = false;
      this.clearRemotes();
      this.clearAxeEntities();
      this.telemetry.connState = "HORS LIGNE";
      if (this.elBtn) this.elBtn.textContent = "MULTIJOUEUR";
      this.showView("menu");
    });
  }

  /* ============================================================================
   * 3. BOUCLE DE PRÉDICTION & COMMANDES D'ENTRÉE À PAS FIXE (50 Hz)
   * ============================================================================ */
  sampleLocalInput(outData) {
    const G = this.G;
    const SH = this.SH;
    const keys = G.keys || {};

    let mx = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    let mz = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);

    // Support analogique fluide du joystick mobile tactile
    const mob = SH.mobile;
    if (mob?.isTouch && (Math.abs(mob.joyX || 0) > 0.05 || Math.abs(mob.joyY || 0) > 0.05)) {
      mx = clamp(mob.joyX, -1, 1);
      mz = clamp(mob.joyY, -1, 1);
    }

    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    const crouch = !!(G.crouchT || keys.ControlLeft);
    // Sur mobile, pousser le joystick à > 68% engage le sprint autoritaire (parité exacte avec Shift PC !)
    const mobileAutoSprint = !!(mob?.isTouch && len > 0.68);
    const sprint = !!(keys.ShiftLeft || mobileAutoSprint) && !crouch && len > 0.05;

    let buttons = 0;
    if (keys.Space) buttons |= BTN_JUMP;
    if (sprint) buttons |= BTN_SPRINT;
    if (crouch) buttons |= BTN_CROUCH;
    if (SH.ads) buttons |= BTN_ADS;
    if (SH.shooting) buttons |= BTN_SHOOT;
    if (this._reloadQueued) {
      buttons |= BTN_RELOAD;
      this._reloadQueued = false;
    }
    if (this._grappleToggleQueued) {
      buttons |= BTN_GRAPPLE;
      this._grappleToggleQueued = false;
    }

    outData.moveX = Math.fround(mx);
    outData.moveZ = Math.fround(mz);
    outData.yaw = Math.fround(wrapAngle(G.yaw));
    outData.pitch = Math.fround(clamp(G.pitch, -0.85, 1.05));
    outData.buttons = buttons;
    outData.wpn = clamp(SH.curIdx | 0, 0, WEAPONS.length - 1);
  }

  stepLocalPredictedMovement(dt) {
    if (!this.predict || !this.room) return;
    const tSim0 = performance.now();

    // 1. Avance l'accumulateur à pas fixe Colyseus 0.18 et récupère le budget d'entrées dues
    const dueSteps = this.predict.tick(tSim0);

    // 2. Émet uniquement les trames à cadence fixe (50 Hz) — JAMAIS à chaque frame de rendu !
    if (this.inputHandle && dueSteps > 0) {
      for (let i = 0; i < dueSteps; i++) {
        this.sampleLocalInput(this.inputHandle.data);
        this.inputHandle.send();
      }
    }

    // 3. Lit la pose prédite + réconciliée (interpolée entre les sous-pas à n'importe quel taux de FPS)
    const selfPlayer = this.room.state?.players?.get(this.myId);
    if (selfPlayer) {
      const px = this.predict.value(selfPlayer, "x");
      const py = this.predict.value(selfPlayer, "y");
      const pz = this.predict.value(selfPlayer, "z");

      if (Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz)) {
        this.G.p.set(px, py, pz);
        this.SH.playerY = py;
      }

      const simState = this.reconciler ? this.reconciler.state : selfPlayer;
      this.G.vel.set(simState.vx || 0, simState.vy || 0, simState.vz || 0);
      this.G.crouch = !!simState.crouch;
      this.SH.grounded = !!simState.grounded;
      this.SH.vy = simState.vy || 0;
      this.SH.jumpY = 0;

      // Synchronise l'état visuel du câble de grappin local avec la simulation déterministe
      const wasGrap = this.SH.grapActive;
      this.SH.grapActive = !!simState.grappling;
      if (this.SH.grapActive) {
        if (!this.SH.grapPoint) {
          this.SH.grapPoint = this.LP.V(simState.gx, simState.gy, simState.gz);
        } else {
          this.SH.grapPoint.set(simState.gx, simState.gy, simState.gz);
        }
        this.ensureLocalGrappleVisual(this.SH.grapPoint, !wasGrap);
      } else if (wasGrap) {
        if (this.SH.grapCable) this.SH.grapCable.visible = false;
        if (this.SH.grapHook) this.SH.grapHook.visible = false;
      }

      // Synchronise l'avatar local (ombre / jambes) et les bruits de pas
      const horizSpeed = Math.hypot(this.G.vel.x, this.G.vel.z);
      if (this.G.lou) {
        this.G.lou.g.position.copy(this.G.p);
        this.G.lou.g.rotation.y = this.G.yaw + Math.PI;
        this.G.lou.speed = horizSpeed;
        this.G.lou.pose = this.G.crouch ? "crouch" : "stand";
      }
      if (this.SH.grounded && horizSpeed > 0.65) {
        this._stepFootPhase += dt * (horizSpeed > 3.2 ? 3.1 : 2.1);
        if (this._stepFootPhase >= 1) {
          this._stepFootPhase = 0;
          const surf = this.G.L?.surface?.(this.G.p.x, this.G.p.z) || "stone";
          this.G.A?.play?.(surf, { g: this.G.crouch ? 0.18 : 0.45, rate: 0.95 + Math.random() * 0.1 });
        }
      }
    }

    const simElapsed = performance.now() - tSim0;
    this.telemetry.clientSimMs = +(this.telemetry.clientSimMs * 0.85 + simElapsed * 0.15).toFixed(3);
  }

  ensureLocalGrappleVisual(hitPt, playLatchFx) {
    const { ee, d } = this.LP;
    if (!this.SH.grapCable) {
      this.SH.grapCable = ee((b) => {
        b.box(0, 0, 0, 0.024, 0.024, 1.0, d.plain, "#232a2c", { flat: 1, bev: 0 });
      });
      this.SH.grapCable.castShadow = false;
      this.SH.worldGroup.add(this.SH.grapCable);
    }
    if (!this.SH.grapHook) {
      this.SH.grapHook = ee((b) => {
        b.ball(0, 0, 0, 0.11, d.metal, "#d0a24a", { seg: 8, seg2: 6 });
        b.box(0, 0, 0, 0.28, 0.04, 0.04, d.metal, "#3a4040");
      });
      this.SH.grapHook.castShadow = false;
      this.SH.worldGroup.add(this.SH.grapHook);
    }
    this.SH.grapCable.visible = true;
    this.SH.grapHook.visible = true;
    this.SH.grapHook.position.copy(hitPt);
    if (playLatchFx) {
      this.audio?.grappleLatch?.();
      this.G.eff?.jet(8, 1, hitPt.x, hitPt.y, hitPt.z, {
        v: [0, 1.5, 0],
        a: 2.5,
        s: 0.05,
        vie: 0.3,
        g: 6,
        c: "#38e0ff"
      });
    }
  }

  /* ---------- Envoi d'intentions de combat (zéro résultat choisi par le client !) ---------- */
  queueGrappleToggle() {
    if (!this.isAuthoritativeActive()) return false;
    this._grappleToggleQueued = true;
    return true;
  }

  queueReload() {
    if (!this.isAuthoritativeActive()) return false;
    this._reloadQueued = true;
    try { this.room?.send("cmd_reload", {}); } catch {}
    return true;
  }

  sendFireIntent(opts = {}) {
    if (!this.room || !this.inRoom) return false;
    const seq = ++this._fireSeq;
    try {
      this.room.send("cmd_fire", {
        seq,
        clientTs: Math.round(performance.now()),
        wpn: opts.wpn !== undefined ? opts.wpn : this.SH.curIdx,
        yaw: wrapAngle(opts.yaw !== undefined ? opts.yaw : this.G.yaw),
        pitch: clamp(opts.pitch !== undefined ? opts.pitch : this.G.pitch, -0.85, 1.05),
        charge: opts.charge || 0,
        action: opts.action || "shot"
      });
    } catch {}
    return true;
  }

  // Conservés comme stubs de compatibilité au cas où un ancien appel externe existerait :
  // aucun dégât client n'est jamais envoyé, tout passe par sendFireIntent !
  checkPvpHit() { return false; }
  checkAxeMeleeHit() { return false; }
  checkAxeProjectileHit() { return null; }
  broadcastDestr() {}

  /* ============================================================================
   * 4 & 5. TRANSFORMATIONS 3D & ANIMATIONS DES JOUEURS DISTANTS + HACHES
   * ============================================================================ */
  createRemoteAvatar(id, playerSchema, cb) {
    if (this.players.has(id)) return this.players.get(id);
    const { ee, d, Group, LouClass } = this.LP;
    const g = new Group();
    let lou = null;
    if (LouClass) {
      try {
        lou = new LouClass(g);
        lou.show?.(true);
        lou.pose = "stand";
        g.scale.setScalar(1.65);
      } catch {
        lou = null;
      }
    }
    if (!lou) {
      const col =
        playerSchema.device === "phone"
          ? "#2d6a4f"
          : playerSchema.device === "tablet"
            ? "#2a567a"
            : "#2e3533";
      const body = ee((b) => {
        b.box(0, 1.0, 0, 0.46, 0.72, 0.28, d.cloth, col, { bev: 0.04 });
        b.ball(0, 1.62, 0, 0.19, d.skin, "#d2c6b0", { seg: 10, seg2: 8 });
      });
      g.add(body);
    }
    g.position.set(playerSchema.x, playerSchema.y, playerSchema.z);
    g.rotation.y = playerSchema.yaw + Math.PI;
    this.group.add(g);

    // Câble de grappin 3D pour visualiser les joueurs distants qui se propulsent
    const cable = ee((b) => {
      b.box(0, 0, 0, 0.022, 0.022, 1.0, d.plain, "#38e0ff", { flat: 1, bev: 0, em: 1.2 });
    });
    cable.castShadow = false;
    cable.visible = false;
    this.group.add(cable);

    const tag = document.createElement("div");
    tag.className = "sh-rtag";
    tag.innerHTML = `<b></b><i><u></u></i>`;
    this.elTags.appendChild(tag);

    const rp = {
      id,
      schema: playerSchema,
      mesh: g,
      lou,
      cable,
      tag,
      labelEl: tag.querySelector("b"),
      fill: tag.querySelector("u"),
      lastX: playerSchema.x,
      lastZ: playerSchema.z,
      renderSpeed: 0
    };

    const refreshTag = () => {
      const offline = playerSchema.connected === false ? " ⚡" : "";
      rp.labelEl.textContent = `${playerSchema.name} [${this.deviceLabel(playerSchema.device)}]${offline}`;
    };
    refreshTag();

    if (cb) {
      cb.listen(playerSchema, "name", () => { refreshTag(); this.refreshLobbyUI(); });
      cb.listen(playerSchema, "device", () => { refreshTag(); this.refreshLobbyUI(); });
      cb.listen(playerSchema, "connected", () => { refreshTag(); this.refreshLobbyUI(); });
      cb.listen(playerSchema, "kills", () => this.refreshLobbyUI());
      cb.listen(playerSchema, "deaths", () => this.refreshLobbyUI());
      cb.listen(playerSchema, "ping", () => this.refreshLobbyUI());
    }

    this.players.set(id, rp);
    return rp;
  }

  removeRemote(id) {
    const rp = this.players.get(id);
    if (!rp) return;
    this.group.remove(rp.mesh);
    if (rp.cable) this.group.remove(rp.cable);
    rp.tag?.remove();
    this.players.delete(id);
  }

  clearRemotes() {
    for (const id of [...this.players.keys()]) this.removeRemote(id);
  }

  createOrUpdateAxeEntity(ownerId, axeSchema) {
    if (this.axeEntities.has(ownerId)) return;
    const { ee, d, Group } = this.LP;
    const g = new Group();
    // Modèle 3D léger de Hache Viking en vol (manche bois + lame acier gravé)
    const mesh = ee((b) => {
      b.box(0, 0, 0, 0.05, 0.62, 0.06, d.wood, "#6e4c32", { bev: 0.01 });
      b.box(0, 0.2, 0.14, 0.03, 0.24, 0.24, d.metal, "#cfd6d8", { bev: 0.01 });
      b.box(0, 0.2, 0.25, 0.02, 0.32, 0.05, d.plain, "#d95b38", { em: 1.4 });
    });
    mesh.scale.setScalar(1.35);
    g.add(mesh);
    g.position.set(axeSchema.x, axeSchema.y, axeSchema.z);
    this.group.add(g);
    this.axeEntities.set(ownerId, { ownerId, schema: axeSchema, mesh: g });
  }

  removeAxeEntity(ownerId) {
    const ent = this.axeEntities.get(ownerId);
    if (!ent) return;
    this.group.remove(ent.mesh);
    this.axeEntities.delete(ownerId);
  }

  clearAxeEntities() {
    for (const id of [...this.axeEntities.keys()]) this.removeAxeEntity(id);
  }

  onRemoteFire(m) {
    const w = window.SH_WEAPONS?.[m.wpn] || window.SH_WEAPONS?.[0];
    const from = this.LP.V(m.ox, m.oy, m.oz);
    const dist = Math.max(1, Number(m.dist) || 28);
    const dir = this.LP.V(m.dx, m.dy, m.dz);
    const to = from.clone().addScaledVector(dir, dist);

    if (m.wpn === 3) {
      // Son de mêlée Hache distant
      this.audio?.axeSwing?.();
    } else if (m.charge >= 0.3) {
      this.SH.api?.spawnTracer?.(from, to, "#ffffff", 0.045 + m.charge * 0.04);
      this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#4cff7a", 0.12 + m.charge * 0.12);
      this.audio?.enemyShot?.(from.distanceTo(this.G.p));
    } else {
      this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#4cff7a", m.wpn === 2 ? 0.035 : 0.024);
      this.audio?.enemyShot?.(from.distanceTo(this.G.p));
    }

    // Impact visuel dans le décor Three.js distant
    if (m.hitWorld && this.SH.destr && w) {
      this.SH.destr.impact(from, dir, dist + 1.0, w, m.charge || 0);
    }
  }

  onPlayerHit(m) {
    if (m.targetId === this.myId) {
      this.SH.hp = m.hp;
      this.SH.dmgFlashT = 0.28;
      this.SH.dmgArcT = 0.9;
      this.SH.dmgArcAngle = Math.atan2(m.fx - this.G.p.x, m.fz - this.G.p.z) - this.G.yaw;
      this.G.secoue = Math.max(this.G.secoue || 0, 0.38 * (this.G.opt?.fx || 1));
      this.audio?.playerHurt?.();
    } else if (m.fromId === this.myId) {
      this.SH.api?.triggerHitmarker?.(m.hs, m.hp <= 0);
      this.audio?.hit?.(m.hs, m.hp <= 0);
      if (typeof m.hx === "number") {
        // Affiche le chiffre de dégâts autoritaire flottant exactement au point d'impact !
        const hitPt = this.LP.V(m.hx, m.hy, m.hz);
        this.spawnAuthoritativeDmgNum(hitPt, m.dmg, m.hs);
      }
    }
  }

  spawnAuthoritativeDmgNum(pos, val, hs) {
    if (!this.SH.els?.worldUI) return;
    const el = document.createElement("div");
    el.className = "sh-dmg-num" + (hs ? " hs" : "");
    el.textContent = hs ? `${Math.round(val)}!` : Math.round(val);
    this.SH.els.worldUI.appendChild(el);
    this.SH.dmgNums.push({ el, pos: pos.clone(), vy: 1.8, life: 0.72, max: 0.72 });
  }

  /** Boucle de rendu Three.js : interpolation des entités distantes + mise à jour télémétrie. */
  tick(dt) {
    const now = performance.now();

    // Si on est dans le lobby (pas en mode "play"), avance quand même Predict pour garder l'horloge synchronisée
    if (this.predict && !this.isAuthoritativeActive()) {
      this.predict.tick(now);
    }

    // Sondes RTT / perte de paquets toutes les 1.5s + publication ping toutes les 2s
    if (this.room && this.connected && !document.hidden) {
      this._probeAccum += dt;
      if (this._probeAccum >= 1.5) {
        this._probeAccum = 0;
        this.telemetry.sendProbe(this.room);
      }
      this._pingReportAccum += dt;
      if (this._pingReportAccum >= 2.0) {
        this._pingReportAccum = 0;
        const rtt = this.pingMs;
        if (rtt != null) {
          try { this.room.send("telemetry_ping", { rtt }); } catch {}
        }
      }
    }

    // Mise à jour des transformations 3D des joueurs distants depuis le buffer d'interpolation Colyseus Predict
    const tv = this._tagV;
    for (const rp of this.players.values()) {
      const s = rp.schema;
      const ix = this.predict ? this.predict.value(s, "x") : s.x;
      const iy = this.predict ? this.predict.value(s, "y") : s.y;
      const iz = this.predict ? this.predict.value(s, "z") : s.z;
      const iyaw = this.predict ? this.predict.value(s, "yaw") : s.yaw;

      const instSpeed = dt > 1e-4 ? Math.hypot(ix - rp.lastX, iz - rp.lastZ) / dt : 0;
      rp.lastX = ix;
      rp.lastZ = iz;
      rp.renderSpeed += (Math.min(8, instSpeed) - rp.renderSpeed) * (1 - Math.exp(-14 * dt));

      rp.mesh.position.set(ix, iy, iz);
      rp.mesh.rotation.y = iyaw + Math.PI;
      rp.mesh.visible = !!s.alive;

      if (rp.lou && s.alive) {
        rp.lou.speed = rp.renderSpeed;
        rp.lou.pose = s.crouch ? "crouch" : "stand";
        rp.lou.update(dt, this.G.wind);
      }

      // Câble de grappin distant
      if (rp.cable) {
        if (s.alive && s.grappling) {
          const from = this.LP.V(ix, iy + 1.15, iz);
          const to = this.LP.V(s.gx, s.gy, s.gz);
          const vec = to.clone().sub(from);
          const len = Math.max(0.1, vec.length());
          rp.cable.visible = true;
          rp.cable.position.copy(from).addScaledVector(vec, 0.5);
          rp.cable.scale.set(1, 1, len);
          rp.cable.lookAt(to);
        } else {
          rp.cable.visible = false;
        }
      }

      // Étiquette nom + barre de vie projetée 3D -> 2D
      tv.set(ix, iy + (s.crouch ? 1.85 : 2.35), iz).project(this.G.cam);
      const vis =
        s.alive &&
        this.G.mode === "play" &&
        tv.z < 1 &&
        Math.abs(tv.x) < 1.1 &&
        Math.abs(tv.y) < 1.1;
      rp.tag.style.display = vis ? "block" : "none";
      if (vis) {
        rp.tag.style.left = (tv.x * 0.5 + 0.5) * innerWidth + "px";
        rp.tag.style.top = (-tv.y * 0.5 + 0.5) * innerHeight + "px";
        rp.fill.style.width = clamp((s.hp / Math.max(1, s.maxHp || 100)) * 100, 0, 100) + "%";
      }
    }

    // Transformations 3D interpolées des Haches Viking lancées
    for (const ent of this.axeEntities.values()) {
      const s = ent.schema;
      const ax = this.predict ? this.predict.value(s, "x") : s.x;
      const ay = this.predict ? this.predict.value(s, "y") : s.y;
      const az = this.predict ? this.predict.value(s, "z") : s.z;
      const ayaw = this.predict ? this.predict.value(s, "yaw") : s.yaw;
      const apitch = this.predict ? this.predict.value(s, "pitchRot") : s.pitchRot;
      ent.mesh.position.set(ax, ay, az);
      ent.mesh.rotation.order = "YXZ";
      ent.mesh.rotation.set(apitch, ayaw, 0);
      ent.mesh.visible = s.state !== AXE_HELD;
    }

    // Télémétrie & Overlay développeur F3
    this.telemetry.recordFrame(
      now,
      this.SH.perf?.cpuMs,
      this.SH.perf?.fps,
      this.SH.perf?.frameMs
    );
    this.telemetry.updateFromNetcode(this.room, this.inputHandle, this.reconciler);
    this.renderDiagnosticOverlay(now);
  }

  /* ============================================================================
   * 6. INTERFACE UTILISATEUR LOBBY & OVERLAY DÉVELOPPEUR DE DIAGNOSTIC RÉSEAU
   * ============================================================================ */
  escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  buildUI() {
    const btn = document.createElement("button");
    btn.id = "sh-mp-btn";
    btn.textContent = "MULTIJOUEUR";
    btn.onclick = () => this.toggleModal(true);
    document.body.appendChild(btn);
    this.elBtn = btn;

    // Bannière non-bloquante d'état de connexion / reconnexion mobile
    const netBanner = document.createElement("div");
    netBanner.id = "sh-net-banner";
    netBanner.style.cssText =
      "position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:88;padding:6px 16px;" +
      "background:#0b1414ee;border:1.5px solid #e3b04b;border-radius:6px;color:#f0e7d0;" +
      "font:700 12px Familjen,sans-serif;letter-spacing:.06em;pointer-events:none;display:none;" +
      "box-shadow:0 6px 20px #000a";
    document.body.appendChild(netBanner);
    this.elNetBanner = netBanner;

    const wrap = document.createElement("div");
    wrap.id = "sh-mp-modal";
    wrap.innerHTML = `
      <div class="mp-sheet">
        <div class="mp-head">
          <h2>Multijoueur LAN · Colyseus 0.18</h2>
          <div style="display:flex;gap:8px;align-items:center">
            <button type="button" class="mp-btn out" id="mp-diag-toggle" style="margin:0;padding:4px 10px;min-height:26px;font-size:10px">Diag Réseau (F3)</button>
            <span class="mp-dev" id="mp-my-dev">${this.deviceLabel(this.SH.device || "pc")}</span>
          </div>
        </div>

        <div id="mp-view-menu">
          <div class="mp-grid">
            <div class="mp-card">
              <h3>Profil & Serveur Hôte</h3>
              <label>Pseudo</label>
              <input id="mp-name" maxlength="18" value="${this.escapeHtml(this.myName)}">
              <label>Adresse IP : Port du serveur Colyseus</label>
              <input id="mp-addr" value="${this.escapeHtml(this.serverAddr)}" placeholder="192.168.1.58:8765">
              <div class="mp-row">
                <button class="mp-btn sig" id="mp-create">Créer une partie</button>
                <button class="mp-btn out" id="mp-refresh">Actualiser</button>
              </div>
              <div class="mp-status" id="mp-lan-info">Recherche du serveur Colyseus LAN...</div>
            </div>

            <div class="mp-card">
              <h3>Rejoindre une partie</h3>
              <label>Code de connexion (4 caractères)</label>
              <input id="mp-code" maxlength="4" style="text-transform:uppercase;letter-spacing:.2em" placeholder="ABCD">
              <div class="mp-row">
                <button class="mp-btn" id="mp-join-code">Rejoindre par code</button>
              </div>
              <label>Parties Colyseus disponibles sur le Wi-Fi</label>
              <div class="mp-rooms" id="mp-rooms"><div class="mp-status">Clique sur Actualiser</div></div>
            </div>
          </div>
          <div class="mp-status" id="mp-msg"></div>
          <div class="mp-row" style="justify-content:flex-end;margin-top:12px">
            <button class="mp-btn out" id="mp-close">Fermer</button>
          </div>
        </div>

        <div id="mp-view-lobby" style="display:none">
          <div class="mp-card">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
              <div>
                <div style="font:700 11px Familjen;letter-spacing:.14em;text-transform:uppercase;color:#12201faa">Code de connexion</div>
                <div class="mp-code-big" id="mp-lobby-code">----</div>
              </div>
              <div style="text-align:right">
                <div class="mp-status" id="mp-lobby-ip" style="margin:0;font-weight:700"></div>
                <div class="mp-row" style="justify-content:flex-end">
                  <button class="mp-btn out" id="mp-copy-url" style="padding:6px 12px;min-height:34px">Copier lien Wi-Fi</button>
                  <button class="mp-btn out" id="mp-toggle-pvp" style="padding:6px 12px;min-height:34px">Mode : PvP</button>
                </div>
              </div>
            </div>
            <label>Joueurs connectés (État synchronisé Colyseus Schema)</label>
            <div class="mp-plist" id="mp-plist"></div>
            <div class="mp-row" style="justify-content:space-between;margin-top:16px">
              <button class="mp-btn out" id="mp-leave">Quitter la salle</button>
              <button class="mp-btn sig" id="mp-start">Lancer la partie</button>
            </div>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    this.elModal = wrap;
    this.elMenu = document.getElementById("mp-view-menu");
    this.elLobby = document.getElementById("mp-view-lobby");
    this.elMsg = document.getElementById("mp-msg");
    this.elRooms = document.getElementById("mp-rooms");
    this.elPlist = document.getElementById("mp-plist");
    this.elLanInfo = document.getElementById("mp-lan-info");
    this.elLobbyCode = document.getElementById("mp-lobby-code");
    this.elLobbyIp = document.getElementById("mp-lobby-ip");
    this.elPvpBtn = document.getElementById("mp-toggle-pvp");

    document.getElementById("mp-close").onclick = () => this.toggleModal(false);
    document.getElementById("mp-refresh").onclick = () => this.refreshRooms();
    document.getElementById("mp-create").onclick = () => this.createRoom();
    document.getElementById("mp-diag-toggle").onclick = () => this.toggleDiagOverlay();
    document.getElementById("mp-join-code").onclick = () => {
      const code = (document.getElementById("mp-code").value || "").trim().toUpperCase();
      this.joinRoom(code);
    };
    document.getElementById("mp-copy-url").onclick = () => {
      const url = this.serverInfo
        ? `http://${this.serverInfo.ip}:${this.serverInfo.port}/LaPorteuse.html`
        : `${this.getHttpBase()}/LaPorteuse.html`;
      navigator.clipboard?.writeText?.(url).then(
        () => this.G.ui?.toast?.("Lien Wi-Fi copié", url),
        () => this.G.ui?.toast?.("Adresse Wi-Fi", url)
      );
    };
    document.getElementById("mp-leave").onclick = async () => {
      await this.leaveCurrentRoom(true);
      this.showView("menu");
    };
    document.getElementById("mp-toggle-pvp").onclick = () => {
      if (!this.room || this.hostId !== this.myId) return;
      this.room.send("set_pvp", { pvp: !this.pvp });
    };
    document.getElementById("mp-start").onclick = () => {
      if (this.room && this.hostId === this.myId) {
        this.room.send("start_game", {});
      } else {
        this.toggleModal(false);
        if (this.G.mode !== "play") this.G.start?.(1);
      }
    };

    const tagContainer = document.createElement("div");
    tagContainer.id = "sh-rtags";
    document.body.appendChild(tagContainer);
    this.elTags = tagContainer;
  }

  buildDiagnosticOverlay() {
    this._lastDiagRender = 0;

    // Permet d'ouvrir l'overlay de diagnostic complet aussi en tapant sur la puce FPS/Ping sur mobile !
    setTimeout(() => {
      const chip = document.getElementById("sh-net-chip");
      if (chip) {
        chip.style.pointerEvents = "auto";
        chip.style.cursor = "pointer";
        chip.title = "Cliquer ou F3 pour ouvrir le diagnostic développeur Réseau & Rendu";
        chip.addEventListener("click", (e) => {
          e.stopPropagation();
          this.toggleDiagOverlay();
        });
      }
    }, 50);

    const panel = document.createElement("div");
    panel.id = "sh-net-diag";
    panel.style.cssText =
      "position:fixed;left:max(14px,env(safe-area-inset-left));top:max(68px,calc(env(safe-area-inset-top) + 54px));" +
      "z-index:84;min-width:296px;max-width:345px;padding:10px 13px;background:rgba(9,17,17,0.92);" +
      "border:1px solid rgba(240,231,208,0.34);border-left:3.5px solid #4cff7a;border-radius:6px;" +
      "color:#f0e7d0;font:600 11px/1.52 Consolas,'Courier New',monospace;pointer-events:none;" +
      "box-shadow:0 10px 28px rgba(0,0,0,0.65);display:none;backdrop-filter:blur(4px)";

    panel.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(240,231,208,0.18);padding-bottom:4px;margin-bottom:5px">
        <span style="font-weight:700;color:#4cff7a;letter-spacing:.06em">DIAGNOSTIC COLYSEUS 0.18</span>
        <span id="nd-state" style="font-size:10px;padding:1px 6px;border-radius:3px;background:#182a28">HORS LIGNE</span>
      </div>
      <div id="nd-verdict" style="padding:3px 7px;margin-bottom:6px;border-radius:3px;background:#132820;color:#9ef7b8;font-size:10.5px;font-weight:700">
        [NOMINAL] Initialisation...
      </div>
      <div style="color:#e3b04b;font-size:10px;letter-spacing:.08em;text-transform:uppercase">Rendu Graphique Three.js</div>
      <div>FPS : <b id="nd-fps">--</b> · Frame : <b id="nd-ft">-- ms</b> (p95 <b id="nd-p95">-- ms</b>)</div>
      <div>CPU Rendu : <b id="nd-cpu">-- ms</b> · Échelle : <b id="nd-scale">100%</b></div>
      <div style="color:#38e0ff;font-size:10px;letter-spacing:.08em;text-transform:uppercase;margin-top:5px">Réseau & Simulation Autoritaire</div>
      <div>Ping RTT : <b id="nd-rtt">--</b> · Jitter : <b id="nd-jit">0.0 ms</b> · Perte : <b id="nd-loss">0.0%</b></div>
      <div>Tick Serveur : <b id="nd-tick">50 Hz</b> · Patchs : <b id="nd-patch">25 Hz</b></div>
      <div>Sim Serveur : <b id="nd-ssim">0.00 ms</b> · Sim Client : <b id="nd-csim">0.00 ms</b></div>
      <div>Inputs Ack : <b id="nd-ack">0/0</b> (attente <b id="nd-pend">0</b>) · Drift : <b id="nd-drift">0.000</b> (<b id="nd-dverd">SYNCHRO</b>)</div>
      <div>Messages TX/RX : <b id="nd-msgs">0 / 0</b> (<b id="nd-mps">0 / 0</b> msg/s)</div>
      <div>Taille Moy/Dern : <b id="nd-sz">0 / 0 o</b> · Débit : <b id="nd-bw">0.0 / 0.0 Ko/s</b></div>
    `;
    document.body.appendChild(panel);
    this.elDiag = panel;
  }

  isDiagVisible() {
    return !!(this.SH.perf?.cfg?.showPerf || this._forceDiagOpen);
  }

  toggleDiagOverlay(force) {
    if (this.SH.perf?.cfg) {
      const next = force !== undefined ? force : !this.SH.perf.cfg.showPerf;
      this.SH.perf.cfg.showPerf = next;
      this.SH.perf.save?.();
      if (this.SH.perf.elOverlay) {
        // Masque l'ancien petit mini-encart F3 pour éviter la duplication visuelle avec le nouvel overlay complet
        this.SH.perf.elOverlay.style.display = "none";
      }
      const chk = document.getElementById("pf-ov");
      if (chk) chk.checked = next;
    } else {
      this._forceDiagOpen = force !== undefined ? force : !this._forceDiagOpen;
    }
    this.renderDiagnosticOverlay(performance.now(), true);
  }

  renderDiagnosticOverlay(now, immediate = false) {
    if (!this.elDiag) return;
    // Masque l'ancien petit overlay pf-* s'il était actif, au profit du panneau complet
    if (this.SH.perf?.elOverlay && this.SH.perf.elOverlay.style.display !== "none") {
      this.SH.perf.elOverlay.style.display = "none";
    }

    const visible = this.isDiagVisible();
    this.elDiag.style.display = visible ? "block" : "none";
    if (!visible) return;
    if (!immediate && now - this._lastDiagRender < 220) return;
    this._lastDiagRender = now;

    const t = this.telemetry;
    const verdict = t.computeDiagnosticVerdict(this.inRoom);
    const $ = (id) => document.getElementById(id);

    const stEl = $("nd-state");
    if (stEl) {
      stEl.textContent = this.inRoom && this.roomCode ? `${t.connState} [${this.roomCode}]` : t.connState;
      stEl.style.color = this.connected ? "#4cff7a" : this.inRoom ? "#ffd060" : "#d6ccb2";
    }

    const vEl = $("nd-verdict");
    if (vEl) {
      vEl.textContent = `[${verdict.tag}] ${verdict.text}`;
      vEl.style.background =
        verdict.level === "err" ? "#3a1210" : verdict.level === "warn" ? "#33260e" : "#122b20";
      vEl.style.color =
        verdict.level === "err" ? "#ff8b78" : verdict.level === "warn" ? "#ffd875" : "#8ef7b0";
    }

    if ($("nd-fps")) $("nd-fps").textContent = `${t.fps}`;
    if ($("nd-ft")) $("nd-ft").textContent = `${t.frameMs.toFixed(1)} ms`;
    if ($("nd-p95")) $("nd-p95").textContent = `${t.frameP95Ms.toFixed(1)} ms`;
    if ($("nd-cpu")) $("nd-cpu").textContent = `${t.cpuRenderMs.toFixed(2)} ms`;
    if ($("nd-scale")) {
      const sc = Math.round((this.SH.perf?.dynScale || this.G.R?.scale || 1) * 100);
      $("nd-scale").textContent = `${sc}%`;
    }

    const rttVal = this.pingMs;
    if ($("nd-rtt")) $("nd-rtt").textContent = rttVal != null ? `${rttVal} ms` : "--";
    if ($("nd-jit")) $("nd-jit").textContent = `${t.jitterMs.toFixed(1)} ms`;
    if ($("nd-loss")) $("nd-loss").textContent = `${t.lossPct.toFixed(1)}%`;
    if ($("nd-tick")) $("nd-tick").textContent = `${t.serverTickRate} Hz`;
    if ($("nd-patch")) $("nd-patch").textContent = `${t.serverPatchRate} Hz`;
    if ($("nd-ssim")) $("nd-ssim").textContent = `${t.serverSimMs.toFixed(2)} ms`;
    if ($("nd-csim")) $("nd-csim").textContent = `${t.clientSimMs.toFixed(2)} ms`;
    if ($("nd-ack")) $("nd-ack").textContent = `${t.ackedInputs}/${t.sentInputs}`;
    if ($("nd-pend")) $("nd-pend").textContent = `${t.pendingInputs}`;
    if ($("nd-drift")) $("nd-drift").textContent = `${t.driftEma.toFixed(3)}m`;
    if ($("nd-dverd")) $("nd-dverd").textContent = t.driftVerdict;
    if ($("nd-msgs")) $("nd-msgs").textContent = `${t.txMsgsTotal}↑ / ${t.rxMsgsTotal}↓`;
    if ($("nd-mps")) $("nd-mps").textContent = `${t.txMsgPerSec}↑ / ${t.rxMsgPerSec}↓`;
    if ($("nd-sz")) $("nd-sz").textContent = `${t.avgRxBytes}o moy (${t.lastRxBytes}o)`;
    if ($("nd-bw")) $("nd-bw").textContent = `${t.txKBps}↑ / ${t.rxKBps}↓ Ko/s`;
  }

  showNetBanner(text, level = "info", autoHideMs = 0) {
    if (!this.elNetBanner) return;
    clearTimeout(this._bannerTimer);
    this.elNetBanner.textContent = text;
    this.elNetBanner.style.borderColor =
      level === "err" ? "#ff3b1f" : level === "ok" ? "#4cff7a" : "#e3b04b";
    this.elNetBanner.style.display = "block";
    if (autoHideMs > 0) {
      this._bannerTimer = setTimeout(() => {
        if (this.elNetBanner) this.elNetBanner.style.display = "none";
      }, autoHideMs);
    }
  }

  setMsg(txt, err = false) {
    if (!this.elMsg) return;
    this.elMsg.textContent = txt || "";
    this.elMsg.className = "mp-status" + (err ? " mp-err" : "");
  }

  showView(v) {
    if (this.elMenu) this.elMenu.style.display = v === "menu" ? "block" : "none";
    if (this.elLobby) this.elLobby.style.display = v === "lobby" ? "block" : "none";
  }

  toggleModal(open) {
    this.modalOpen = open ?? !this.modalOpen;
    this.SH.mpModalOpen = this.modalOpen;
    this.elModal.classList.toggle("on", this.modalOpen);
    const devBadge = document.getElementById("mp-my-dev");
    if (devBadge) devBadge.textContent = this.deviceLabel(this.SH.device || "pc");

    if (this.modalOpen) {
      document.exitPointerLock?.();
      if (this.G.mode === "play") this.G.mode = "note";
      if (this.inRoom && this.room) {
        this.showView("lobby");
        this.refreshLobbyUI();
      } else {
        this.showView("menu");
        this.refreshRooms();
      }
    } else if (this.G.mode === "note" && !this.SH.arsenalOpen && !this.SH.perfModalOpen) {
      this.G.mode = "play";
      if (this.SH.device === "pc") this.G.lock?.();
    }
  }

  refreshLobbyUI() {
    if (!this.room || !this.room.state) return;
    const st = this.room.state;
    const code = st.code || this.room.roomId || "----";
    this.roomCode = code;
    this.hostId = st.hostId;
    this.pvp = !!st.pvp;

    const playersArr = [];
    for (const [sid, p] of st.players.entries()) {
      playersArr.push({
        id: sid,
        name: p.name,
        device: p.device,
        connected: p.connected,
        kills: p.kills,
        deaths: p.deaths,
        ping: p.ping
      });
    }

    if (this.elBtn) {
      this.elBtn.textContent = `SALLE ${code} (${playersArr.length})`;
    }
    if (this.elLobbyCode) this.elLobbyCode.textContent = code;
    if (this.elLobbyIp) {
      this.elLobbyIp.textContent = this.serverInfo
        ? `Wi-Fi Mobile / PC : http://${this.serverInfo.ip}:${this.serverInfo.port}/LaPorteuse.html`
        : `Serveur : ${this.serverAddr}`;
    }
    if (this.elPvpBtn) {
      this.elPvpBtn.textContent = `Mode : ${this.pvp ? "PvP (Dégâts ON)" : "Coop (Dégâts OFF)"}`;
      this.elPvpBtn.disabled = this.hostId !== this.myId;
    }
    const startBtn = document.getElementById("mp-start");
    if (startBtn) {
      startBtn.textContent =
        this.hostId === this.myId ? "Lancer la partie" : "Entrer dans Valsourd";
    }
    if (this.elPlist) {
      this.elPlist.innerHTML = playersArr
        .map(
          (p) => `
        <div class="mp-pitem ${p.id === this.hostId ? "host" : ""}">
          <span>
            ${this.escapeHtml(p.name)}
            ${p.id === this.hostId ? "★" : ""}
            ${p.id === this.myId ? "(toi)" : ""}
            ${p.connected === false ? '<em style="color:#b02010"> (reconnexion...)</em>' : ""}
          </span>
          <span>
            <span class="mp-badge ${this.escapeHtml(p.device)}">${this.deviceLabel(p.device)}</span>
            ${p.ping ? `${p.ping}ms · ` : ""}${p.kills || 0}K / ${p.deaths || 0}M
          </span>
        </div>`
        )
        .join("");
    }
  }
}

window.ShMultiplayer = ShColyseusMultiplayer;
window.__LP_COLYSEUS_SDK = {
  Client,
  Callbacks,
  Predict,
  CloseCode,
  MoveInput,
  GameRoomState,
  SIM_CONSTANTS
};
