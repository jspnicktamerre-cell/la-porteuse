/* ===== LA PORTEUSE — CLIENT MULTIJOUEUR LAN CROSS-PLATFORM (WebSocket) ===== */
window.ShMultiplayer = class {
  constructor(LP, SH, audio) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.audio = audio;

    this.ws = null;
    this.connected = false;
    this.myId = null;
    this.roomCode = null;
    this.hostId = null;
    this.pvp = true;
    this.players = new Map(); // id -> { info, mesh, tag, fill, tx,ty,tz,tyaw, x,y,z,yaw, cable }
    this.sendAccum = 0;
    this.pingMs = null;
    this.lossPct = 0;
    this._pingAccum = 0;
    this._sentPings = 0;
    this._recvPongs = 0;
    this._lastStateKey = "";
    this._tagV = LP.V(0, 0, 0);
    this._idleAccum = 0;
    this.myName = localStorage.getItem("porteuse.mp.name") || `Joueur-${Math.floor(100 + Math.random() * 899)}`;
    const savedAddr = (localStorage.getItem("porteuse.mp.addr") || "").trim();
    const isOldDefault = !savedAddr || savedAddr === "localhost" || savedAddr === "127.0.0.1" || savedAddr === "192.168.1.58:8765";
    const hostAddr = location.host && location.host !== "localhost" && location.host !== "127.0.0.1" ? location.host : "";
    const fallbackAddr = "151.240.30.16:10029";
    this.serverAddr = isOldDefault ? (hostAddr || fallbackAddr) : savedAddr;
    this.modalOpen = false;
    this.serverInfo = null;

    this.group = new LP.Group();
    this.G.scene.add(this.group);

    this.buildUI();
    this.fetchInfo();
  }

  deviceLabel(d) {
    return d === "phone" ? "TÉL" : d === "tablet" ? "TAB" : "PC";
  }

  buildUI() {
    const btn = document.createElement("button");
    btn.id = "sh-mp-btn";
    btn.textContent = "MULTIJOUEUR";
    btn.onclick = () => this.toggleModal(true);
    document.body.appendChild(btn);
    this.elBtn = btn;

    const wrap = document.createElement("div");
    wrap.id = "sh-mp-modal";
    wrap.innerHTML = `
      <div class="mp-sheet">
        <div class="mp-head">
          <h2>Multijoueur LAN</h2>
          <span class="mp-dev" id="mp-my-dev">${this.deviceLabel(this.SH.device || "pc")}</span>
        </div>

        <div id="mp-view-menu">
          <div class="mp-grid">
            <div class="mp-card">
              <h3>Profil & Connexion</h3>
              <label>Pseudo</label>
              <input id="mp-name" maxlength="18" value="${this.myName}">
              <label>Adresse IP : Port du serveur</label>
              <input id="mp-addr" value="${this.serverAddr}" placeholder="151.240.30.16:10029">
              <div class="mp-row">
                <button class="mp-btn sig" id="mp-create">Créer une partie</button>
                <button class="mp-btn out" id="mp-refresh">Actualiser</button>
              </div>
              <div class="mp-status" id="mp-lan-info">IP locale : recherche...</div>
            </div>

            <div class="mp-card">
              <h3>Rejoindre une partie</h3>
              <label>Code de partie (4 caractères)</label>
              <input id="mp-code" maxlength="4" style="text-transform:uppercase;letter-spacing:.2em" placeholder="ABCD">
              <div class="mp-row">
                <button class="mp-btn" id="mp-join-code">Rejoindre par code</button>
              </div>
              <label>Parties disponibles sur le réseau</label>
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
                <div style="font:700 11px Familjen;letter-spacing:.14em;text-transform:uppercase;color:#12201faa">Code de partie</div>
                <div class="mp-code-big" id="mp-lobby-code">----</div>
              </div>
              <div style="text-align:right">
                <div class="mp-status" id="mp-lobby-ip" style="margin:0"></div>
                <div class="mp-row" style="justify-content:flex-end">
                  <button class="mp-btn out" id="mp-toggle-pvp">Mode : PvP</button>
                </div>
              </div>
            </div>
            <label>Joueurs dans le lobby</label>
            <div class="mp-plist" id="mp-plist"></div>
            <div class="mp-row" style="justify-content:space-between;margin-top:16px">
              <button class="mp-btn out" id="mp-leave">Quitter le lobby</button>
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
    document.getElementById("mp-join-code").onclick = () => {
      const code = (document.getElementById("mp-code").value || "").trim().toUpperCase();
      if (code.length < 3) return this.setMsg("Entre un code valide.", true);
      this.joinRoom(code);
    };
    document.getElementById("mp-leave").onclick = () => {
      this.send({ t: "leave_room" });
      this.roomCode = null;
      this.clearRemotes();
      this.showView("menu");
    };
    document.getElementById("mp-toggle-pvp").onclick = () => {
      if (this.hostId !== this.myId) return;
      this.send({ t: "set_pvp", pvp: !this.pvp });
    };
    document.getElementById("mp-start").onclick = () => {
      if (this.hostId === this.myId) this.send({ t: "start_game" });
      else this.toggleModal(false);
    };

    const tagContainer = document.createElement("div");
    tagContainer.id = "sh-rtags";
    document.body.appendChild(tagContainer);
    this.elTags = tagContainer;
  }

  setMsg(txt, err = false) {
    if (!this.elMsg) return;
    this.elMsg.textContent = txt || "";
    this.elMsg.className = "mp-status" + (err ? " mp-err" : "");
  }

  showView(v) {
    this.elMenu.style.display = v === "menu" ? "block" : "none";
    this.elLobby.style.display = v === "lobby" ? "block" : "none";
  }

  toggleModal(open) {
    this.modalOpen = open ?? !this.modalOpen;
    this.SH.mpModalOpen = this.modalOpen;
    this.elModal.classList.toggle("on", this.modalOpen);
    document.getElementById("mp-my-dev").textContent = this.deviceLabel(this.SH.device || "pc");
    if (this.modalOpen) {
      document.exitPointerLock?.();
      if (this.G.mode === "play") this.G.mode = "note";
      this.refreshRooms();
    } else if (this.G.mode === "note" && !this.SH.arsenalOpen) {
      this.G.mode = "play";
      if (this.SH.device === "pc") this.G.lock?.();
    }
  }

  getAddr() {
    const inp = document.getElementById("mp-addr");
    const v = (inp?.value || location.host || "127.0.0.1:8765").trim().replace(/^https?:\/\//i, "").replace(/\/.*$/, "");
    this.serverAddr = v;
    localStorage.setItem("porteuse.mp.addr", v);
    return v;
  }

  getName() {
    const inp = document.getElementById("mp-name");
    const v = (inp?.value || this.myName).trim().slice(0, 18) || "Joueur";
    this.myName = v;
    localStorage.setItem("porteuse.mp.name", v);
    return v;
  }

  async fetchInfo() {
    try {
      const r = await fetch(`http://${this.getAddr()}/api/info`);
      const d = await r.json();
      if (d?.ok) {
        this.serverInfo = d;
        this.elLanInfo.textContent = `Serveur LAN : http://${d.ip}:${d.port}/LaPorteuse.html (${d.players} connecté(s))`;
      }
    } catch {
      this.elLanInfo.textContent = "Serveur LAN hors ligne — lance start_lan.bat sur le PC hôte.";
    }
  }

  async refreshRooms() {
    await this.fetchInfo();
    try {
      const r = await fetch(`http://${this.getAddr()}/api/rooms`);
      const d = await r.json();
      if (!d?.rooms?.length) {
        this.elRooms.innerHTML = `<div class="mp-status">Aucune partie en cours. Crée la première !</div>`;
        return;
      }
      this.elRooms.innerHTML = d.rooms.map(rm => `
        <div class="mp-room">
          <span><b>${rm.code}</b> — ${rm.name} (${rm.count} j · ${rm.pvp ? "PvP" : "Coop"})</span>
          <button class="mp-btn" style="margin:0;padding:4px 10px;min-height:28px" data-join="${rm.code}">Rejoindre</button>
        </div>
      `).join("");
      this.elRooms.querySelectorAll("[data-join]").forEach(b => {
        b.onclick = () => this.joinRoom(b.dataset.join);
      });
    } catch {
      this.elRooms.innerHTML = `<div class="mp-status mp-err">Impossible de joindre ${this.getAddr()}</div>`;
    }
  }

  ensureConnected() {
    return new Promise((resolve, reject) => {
      if (this.ws && this.ws.readyState === 1) return resolve();
      const addr = this.getAddr();
      const proto = location.protocol === "https:" ? "wss:" : "ws:";
      const url = `${proto}//${addr}/ws`;
      this.setMsg(`Connexion à ${url}...`);
      try {
        this.ws = new WebSocket(url);
      } catch (e) {
        this.setMsg("Adresse WebSocket invalide.", true);
        return reject(e);
      }
      const timer = setTimeout(() => { reject(new Error("timeout")); this.setMsg("Serveur LAN injoignable (lance start_lan.bat).", true); }, 4500);
      this.ws.onopen = () => {
        clearTimeout(timer);
        this.connected = true;
        this.send({ t: "hello", name: this.getName(), device: this.SH.device || "pc" });
        this.setMsg("Connecté au serveur LAN !");
        resolve();
      };
      this.ws.onmessage = (ev) => {
        try { this.onMessage(JSON.parse(ev.data)); } catch {}
      };
      this.ws.onerror = () => {
        clearTimeout(timer);
        this.setMsg("Erreur de connexion WebSocket. Vérifie IP:Port et start_lan.bat.", true);
        reject(new Error("ws error"));
      };
      this.ws.onclose = () => {
        this.connected = false;
        this.roomCode = null;
        this.clearRemotes();
        this.elBtn.textContent = "MULTIJOUEUR";
      };
    });
  }

  send(obj) {
    if (this.ws && this.ws.readyState === 1) {
      this.ws.send(JSON.stringify(obj));
    }
  }

  async createRoom() {
    try {
      await this.ensureConnected();
      this.send({ t: "hello", name: this.getName(), device: this.SH.device || "pc" });
      this.send({ t: "create_room", name: `Partie de ${this.getName()}`, pvp: true });
    } catch {}
  }

  async joinRoom(code) {
    try {
      await this.ensureConnected();
      this.send({ t: "hello", name: this.getName(), device: this.SH.device || "pc" });
      this.send({ t: "join_room", code: code.toUpperCase() });
    } catch {}
  }

  onMessage(m) {
    switch (m.t) {
      case "welcome":
        this.myId = m.id;
        this.serverInfo = { ip: m.ip, port: m.port };
        break;
      case "pong":
        this._recvPongs++;
        if (m.ts) this.pingMs = Math.max(0, Math.round(performance.now() - m.ts));
        this.lossPct = this._sentPings > 0 ? Math.max(0, ((this._sentPings - this._recvPongs) / this._sentPings) * 100) : 0;
        break;
      case "error":
        this.setMsg(m.msg || "Erreur", true);
        break;
      case "room_state":
        this.roomCode = m.code;
        this.hostId = m.hostId;
        this.pvp = !!m.pvp;
        this.elBtn.textContent = `LOBBY ${m.code} (${m.players.length})`;
        this.renderLobby(m);
        this.showView("lobby");
        break;
      case "game_start":
        this.pvp = !!m.pvp;
        if (m.round) this.SH.round = m.round;
        if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
        this.SH.mpDead = false;
        this.SH.hp = 100;
        this.toggleModal(false);
        if (this.G.mode !== "play") this.G.start?.(1);
        this.G.ui?.toast?.(`Partie ${m.code}`, this.pvp ? "Combat PvP lancé !" : "Mode Coop lancé !");
        break;
      case "round_sync":
        if (m.round) this.SH.round = m.round;
        if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
        break;
      case "round_reset":
        this.SH.round = m.round || (this.SH.round + 1);
        this.SH.roundTime = m.timeLeft ?? 60;
        this.SH.mpDead = false;
        this.SH.hp = this.SH.maxHp || 100;
        this.SH.api?.resetRound?.(this.SH.round);
        break;
      case "snapshot":
        this.applySnapshot(m.players || [], true);
        break;
      case "pstate":
        // Relais immédiat d'un joueur distant SANS supprimer les autres joueurs !
        this.applySnapshot([m], false);
        break;
      case "player_fire":
        this.onRemoteFire(m);
        break;
      case "player_hit":
        this.onPlayerHit(m);
        break;
      case "player_kill":
        this.SH.api?.addFeed?.(`${m.killerName} ◎ ${m.victimName}${m.hs ? " (TÊTE)" : ""}`, m.hs);
        if (m.killerId === this.myId) {
          this.SH.kills++;
          this.SH.score += 150;
          this.G.ui?.toast?.("Élimination !", `${m.victimName}${m.hs ? " (Tête)" : ""} +150`);
        } else if (m.victimId === this.myId) {
          this.SH.mpDead = true;
          this.SH.hp = 0;
          this.SH.shooting = false;
          this.SH.dmgFlashT = 0.85;
          this.G.ui?.toast?.("Éliminé !", `${m.killerName} t'a eu — Respawn dans 2,6s`);
        }
        break;
      case "player_respawn":
        if (m.id === this.myId) {
          this.SH.mpDead = false;
          this.SH.hp = m.hp || 100;
          if (this.SH.api?.respawnRandom) this.SH.api.respawnRandom();
          else {
            this.SH.jumpY = 0;
            this.SH.vy = 0;
            this.SH.grounded = true;
            this.G.place?.(this.G.L.spawn);
          }
          this.G.ui?.toast?.("Respawn", "De retour au combat !");
        }
        break;
      case "player_destr":
        if (this.SH.destr && window.SH_WEAPONS) {
          const w = window.SH_WEAPONS[m.wpn] || window.SH_WEAPONS[0];
          this.SH.destr.impact(this.LP.V(m.ox, m.oy, m.oz), this.LP.V(m.dx, m.dy, m.dz), w.range, w, m.charge || 0);
        }
        break;
      case "player_left":
        this.removeRemote(m.id);
        break;
    }
  }

  renderLobby(rm) {
    this.elLobbyCode.textContent = rm.code;
    this.elLobbyIp.textContent = this.serverInfo ? `Wi-Fi : http://${this.serverInfo.ip}:${this.serverInfo.port}/LaPorteuse.html` : "";
    this.elPvpBtn.textContent = `Mode : ${rm.pvp ? "PvP (Dégâts ON)" : "Coop (Dégâts OFF)"}`;
    this.elPvpBtn.disabled = rm.hostId !== this.myId;
    document.getElementById("mp-start").textContent = rm.hostId === this.myId ? "Lancer la partie" : "Entrer en jeu";
    this.elPlist.innerHTML = rm.players.map(p => `
      <div class="mp-pitem ${p.id === rm.hostId ? "host" : ""}">
        <span>${p.name} ${p.id === rm.hostId ? "★" : ""} ${p.id === this.myId ? "(toi)" : ""}</span>
        <span><span class="mp-badge ${p.device}">${this.deviceLabel(p.device)}</span> ${p.kills || 0}K / ${p.deaths || 0}M</span>
      </div>
    `).join("");
  }

  createRemoteAvatar(id, info) {
    const { ee, d, Group, LouClass } = this.LP;
    const g = new Group();
    let lou = null;
    if (LouClass) {
      // Utilise le VRAI personnage original de La Porteuse (Lou) agrandi à taille adulte FPS (~1.75 m) !
      try {
        lou = new LouClass(g);
        lou.show?.(true);
        lou.pose = "stand";
        g.scale.setScalar(1.65);
      } catch (e) {
        console.warn("Fallback avatar:", e);
        lou = null;
      }
    }
    if (!lou) {
      const col = info.device === "phone" ? "#2d6a4f" : info.device === "tablet" ? "#2a567a" : "#2e3533";
      const body = ee((b) => {
        b.box(0, 1.0, 0, 0.46, 0.72, 0.28, d.cloth, col, { bev: 0.04 });
        b.ball(0, 1.62, 0, 0.19, d.skin, "#d2c6b0", { seg: 10, seg2: 8 });
      });
      g.add(body);
    }
    this.group.add(g);

    const tag = document.createElement("div");
    tag.className = "sh-rtag";
    tag.innerHTML = `<b>${info.name} [${this.deviceLabel(info.device)}]</b><i><u></u></i>`;
    this.elTags.appendChild(tag);

    const rp = {
      id, info, mesh: g, lou, tag, fill: tag.querySelector("u"),
      x: 0, y: 0, z: 0, yaw: 0, tx: 0, ty: 0, tz: 0, tyaw: 0,
      speed: 0, crouch: false, hp: 100, alive: true, cable: null
    };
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

  applySnapshot(list, prune = true) {
    const aliveIds = new Set();
    for (const s of list) {
      if (s.id === this.myId) continue;
      aliveIds.add(s.id);
      let rp = this.players.get(s.id);
      if (!rp) rp = this.createRemoteAvatar(s.id, { name: s.name || s.id, device: s.device || "pc" });
      if (s.name && rp.info.name !== s.name) {
        rp.info.name = s.name;
        const b = rp.tag?.querySelector("b");
        if (b) b.textContent = `${s.name} [${this.deviceLabel(s.device || rp.info.device)}]`;
      }
      rp.tx = s.x; rp.ty = s.y; rp.tz = s.z; rp.tyaw = s.yaw;
      rp.speed = s.speed || 0;
      rp.crouch = !!s.crouch;
      rp.hp = s.hp ?? 100;
      rp.alive = s.alive !== false;
      rp.grappling = !!s.grappling;
      rp.gp = s.gp;
    }
    if (prune) {
      for (const id of [...this.players.keys()]) {
        if (!aliveIds.has(id)) this.removeRemote(id);
      }
    }
  }

  onRemoteFire(m) {
    const w = window.SH_WEAPONS?.[m.wpn] || window.SH_WEAPONS?.[0];
    const from = this.LP.V(m.ox, m.oy, m.oz);
    const to = from.clone().addScaledVector(this.LP.V(m.dx, m.dy, m.dz), 28);
    this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#4cff7a", m.charge > 0.3 ? 0.12 : 0.025);
    this.audio?.enemyShot?.(from.distanceTo(this.G.p));
  }

  onPlayerHit(m) {
    if (m.targetId === this.myId) {
      this.SH.hp = m.hp;
      this.SH.dmgFlashT = 0.28;
      this.SH.dmgArcT = 0.9;
      this.SH.dmgArcAngle = Math.atan2(m.fx - this.G.p.x, m.fz - this.G.p.z) - this.G.yaw;
      this.audio?.playerHurt?.();
    } else if (m.fromId === this.myId) {
      this.SH.api?.triggerHitmarker?.(m.hs, m.hp <= 0);
      this.audio?.hit?.(m.hs, m.hp <= 0);
    }
  }

  // Appelé par le moteur de tir local : capsule généreuse tête/torse/jambes pour que les balles touchent TOUJOURS !
  checkPvpHit(ro, rd, maxDist, dmg, weapon, charge) {
    if (!this.roomCode || !this.connected) return false;
    this.send({ t: "fire", wpn: this.SH.curIdx, ox: ro.x, oy: ro.y, oz: ro.z, dx: rd.x, dy: rd.y, dz: rd.z, charge });
    if (!this.pvp) return false;

    const tolMax = maxDist + 0.65;
    let best = null;
    for (const rp of this.players.values()) {
      if (!rp.alive) continue;
      const hDist = this.raySphere(ro, rd, this.LP.V(rp.x, rp.y + 1.62, rp.z), 0.38, tolMax);
      if (hDist > 0 && (!best || hDist < best.dist)) {
        best = { id: rp.id, dist: hDist, hs: true, dmg: Math.round(dmg * (weapon.hs || 1.8)) };
        continue;
      }
      const cDist = this.raySphere(ro, rd, this.LP.V(rp.x, rp.y + 1.05, rp.z), 0.58, tolMax);
      if (cDist > 0 && (!best || cDist < best.dist)) {
        best = { id: rp.id, dist: cDist, hs: false, dmg: Math.round(dmg) };
        continue;
      }
      const lDist = this.raySphere(ro, rd, this.LP.V(rp.x, rp.y + 0.45, rp.z), 0.52, tolMax);
      if (lDist > 0 && (!best || lDist < best.dist)) {
        best = { id: rp.id, dist: lDist, hs: false, dmg: Math.round(dmg * 0.85) };
      }
    }
    if (best) {
      this.send({ t: "hit", targetId: best.id, dmg: Math.max(1, best.dmg), hs: best.hs });
      return true;
    }
    return false;
  }

  // Touche de mêlée Hache Viking
  checkAxeMeleeHit(ro, rd, range, dmg) {
    if (!this.roomCode || !this.connected || !this.pvp) return false;
    for (const rp of this.players.values()) {
      if (!rp.alive) continue;
      const h = this.raySphere(ro, rd, this.LP.V(rp.x, rp.y + 1.55, rp.z), 0.65, range);
      const b = this.raySphere(ro, rd, this.LP.V(rp.x, rp.y + 0.95, rp.z), 0.95, range);
      if (h > 0 || b > 0) {
        const hs = h > 0;
        this.send({ t: "hit", targetId: rp.id, dmg: hs ? Math.round(dmg * 1.5) : Math.round(dmg), hs });
        return true;
      }
    }
    return false;
  }

  // Touche de la Hache Viking LANCÉE (ou au rappel !) — teste le segment complet [prevPos -> curPos]
  checkAxeProjectileHit(prevPos, curPos, dmg, hitSet) {
    if (!this.roomCode || !this.connected || !this.pvp) return false;
    const sx = curPos.x - prevPos.x, sy = curPos.y - prevPos.y, sz = curPos.z - prevPos.z;
    const segLenSq = Math.max(1e-6, sx * sx + sy * sy + sz * sz);
    for (const rp of this.players.values()) {
      if (!rp.alive || hitSet?.has(rp.id)) continue;
      const px = rp.x, py = rp.y + 1.05, pz = rp.z;
      const t = Math.max(0, Math.min(1, ((px - prevPos.x) * sx + (py - prevPos.y) * sy + (pz - prevPos.z) * sz) / segLenSq));
      const cx = prevPos.x + sx * t, cy = prevPos.y + sy * t, cz = prevPos.z + sz * t;
      const dBody = Math.hypot(cx - px, cy - py, cz - pz);
      const dHead = Math.hypot(cx - px, cy - (rp.y + 1.62), cz - pz);
      if (dHead <= 0.68 || dBody <= 1.05) {
        const hs = dHead <= 0.68;
        hitSet?.add(rp.id);
        this.send({ t: "hit", targetId: rp.id, dmg: hs ? Math.round(dmg * 1.6) : Math.round(dmg), hs });
        return rp;
      }
    }
    return null;
  }

  broadcastDestr(ro, rd, wpnIdx, charge) {
    if (!this.roomCode || !this.connected) return;
    this.send({ t: "destr", ox: ro.x, oy: ro.y, oz: ro.z, dx: rd.x, dy: rd.y, dz: rd.z, wpn: wpnIdx, charge: charge || 0 });
  }

  raySphere(ro, rd, c, r, maxD) {
    const ocx = ro.x - c.x, ocy = ro.y - c.y, ocz = ro.z - c.z;
    const b = ocx * rd.x + ocy * rd.y + ocz * rd.z;
    const disc = b * b - (ocx * ocx + ocy * ocy + ocz * ocz - r * r);
    if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc);
    return t > 0.1 && t < maxD ? t : -1;
  }

  tick(dt) {
    // Ping / perte de paquets (toutes les 2 s)
    if (this.connected) {
      this._pingAccum += dt;
      if (this._pingAccum >= 2.0) {
        this._pingAccum = 0;
        this._sentPings++;
        this.send({ t: "ping", ts: performance.now() });
      }
    }

    // Envoi ultra-rapide 60 Hz (16 ms) pour synchronisation quasi instantanée en LAN
    if (this.roomCode && this.connected && this.G.mode === "play") {
      this.sendAccum += dt;
      this._idleAccum += dt;
      if (this.sendAccum >= 0.016) {
        this.sendAccum = 0;
        const x = +this.G.p.x.toFixed(2), y = +this.G.p.y.toFixed(2), z = +this.G.p.z.toFixed(2);
        const yaw = +this.G.yaw.toFixed(3), pitch = +this.G.pitch.toFixed(3);
        const key = `${x},${y},${z},${yaw},${pitch},${this.SH.curIdx},${this.G.crouch?1:0},${this.SH.reloading?1:0},${this.SH.grapActive?1:0}`;
        if (key !== this._lastStateKey || this._idleAccum >= 0.25) {
          this._lastStateKey = key;
          this._idleAccum = 0;
          this.send({
            t: "state", x, y, z, yaw, pitch,
            speed: +Math.hypot(this.G.vel.x, this.G.vel.z).toFixed(2),
            wpn: this.SH.curIdx,
            crouch: !!this.G.crouch,
            reloading: !!this.SH.reloading,
            grappling: !!this.SH.grapActive,
            gp: this.SH.grapActive && this.SH.grapPoint ? [+this.SH.grapPoint.x.toFixed(2), +this.SH.grapPoint.y.toFixed(2), +this.SH.grapPoint.z.toFixed(2)] : null
          });
        }
      }
    }

    // Interpolation ultra-réactive (0 sensation de retard / 2s de lag)
    const k = 1 - Math.exp(-32 * dt);
    const tv = this._tagV;
    for (const rp of this.players.values()) {
      rp.x += (rp.tx - rp.x) * k;
      rp.y += (rp.ty - rp.y) * k;
      rp.z += (rp.tz - rp.z) * k;
      let dyaw = rp.tyaw - rp.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      rp.yaw += dyaw * k;
      rp.mesh.position.set(rp.x, rp.y, rp.z);
      rp.mesh.rotation.y = rp.yaw + Math.PI;
      rp.mesh.visible = rp.alive;
      if (rp.lou && rp.alive) {
        rp.lou.speed = rp.speed;
        rp.lou.pose = rp.crouch ? "crouch" : "stand";
        rp.lou.update(dt, this.G.wind);
      }

      tv.set(rp.x, rp.y + 2.35, rp.z).project(this.G.cam);
      const vis = rp.alive && this.G.mode === "play" && tv.z < 1 && Math.abs(tv.x) < 1.1 && Math.abs(tv.y) < 1.1;
      rp.tag.style.display = vis ? "block" : "none";
      if (vis) {
        rp.tag.style.left = ((tv.x * 0.5 + 0.5) * innerWidth) + "px";
        rp.tag.style.top = ((-tv.y * 0.5 + 0.5) * innerHeight) + "px";
        rp.fill.style.width = this.LP.clamp(rp.hp, 0, 100) + "%";
      }
    }
  }
};
