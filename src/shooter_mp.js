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
    this.reconnectToken = null;
    this.roomCode = null;
    this.hostId = null;
    this.pvp = true;
    this._reconnecting = false;
    this._manualLeave = false;
    this.authoritative = false;
    this.players = new Map(); // id -> { info, mesh, tag, fill, tx,ty,tz,tyaw, x,y,z,yaw, cable }
    this.sendAccum = 0;
    this.pingMs = null;
    this.lossPct = 0;
    this._pingAccum = 0;
    this._sentPings = 0;
    this._recvPongs = 0;
    this._lastStateKey = "";
    this._stateSeq = 0;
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
    btn.title = "Multijoueur LAN";
    btn.setAttribute("aria-label", "Multijoueur LAN");
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>`;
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
          <div class="mp-tabs">
            <button type="button" class="mp-tab on" data-mptab="create">Créer</button>
            <button type="button" class="mp-tab" data-mptab="join">Rejoindre</button>
            <button type="button" class="mp-tab" data-mptab="rooms">Parties</button>
          </div>
          <div class="mp-grid">
            <div class="mp-card" data-mppane="create">
              <h3>Créer une partie</h3>
              <label>Pseudo</label>
              <input id="mp-name" maxlength="18" value="${this.myName}">
              <label>Adresse du serveur</label>
              <input id="mp-addr" value="${this.serverAddr}" placeholder="151.240.30.16:10029">
              <div class="mp-row">
                <button class="mp-btn sig" id="mp-create" style="flex:1">Créer la partie</button>
              </div>
              <div class="mp-status" id="mp-lan-info">Serveur : vérification...</div>
            </div>

            <div class="mp-card" data-mppane="join" style="display:none">
              <h3>Rejoindre par code</h3>
              <label>Code de partie (4 caractères)</label>
              <input id="mp-code" maxlength="4" style="text-transform:uppercase;letter-spacing:.24em;text-align:center;font-size:18px" placeholder="ABCD">
              <div class="mp-row">
                <button class="mp-btn sig" id="mp-join-code" style="flex:1">Entrer dans la partie</button>
              </div>
            </div>

            <div class="mp-card" data-mppane="rooms" style="display:none">
              <h3>Parties en ligne</h3>
              <div class="mp-row" style="margin-bottom:6px">
                <button class="mp-btn out" id="mp-refresh" style="margin:0;flex:1">Actualiser la liste</button>
              </div>
              <div class="mp-rooms" id="mp-rooms"><div class="mp-status">Clique sur Actualiser</div></div>
            </div>
          </div>
          <div class="mp-status" id="mp-msg"></div>
          <div class="mp-row" style="justify-content:flex-end;margin-top:10px">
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
    // Navigation par onglets .io (Créer / Rejoindre / Parties)
    wrap.querySelectorAll(".mp-tab").forEach(tab => {
      tab.onclick = () => {
        const key = tab.dataset.mptab;
        wrap.querySelectorAll(".mp-tab").forEach(t => t.classList.toggle("on", t === tab));
        wrap.querySelectorAll("[data-mppane]").forEach(p => p.style.display = p.dataset.mppane === key ? "block" : "none");
        if (key === "rooms") this.refreshRooms();
      };
    });
    document.getElementById("mp-join-code").onclick = () => {
      const code = (document.getElementById("mp-code").value || "").trim().toUpperCase();
      if (code.length < 3) return this.setMsg("Entre un code valide.", true);
      this.joinRoom(code);
    };
    document.getElementById("mp-leave").onclick = () => {
      this._manualLeave = true;
      this.send({ t: "leave_room" });
      this.roomCode = null;
      this.clearRemotes();
      this.SH.birds?.clear?.();
      this.SH.destr?.clearDynamicVisuals?.();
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
        this.elLanInfo.textContent = `Serveur en ligne : ${this.getAddr()} (${d.players} connecté(s))`;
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
        const hadRoom = !!this.roomCode;
        const canRetry = hadRoom && this.reconnectToken && !this._manualLeave && !this._reconnecting;
        this.connected = false;
        this._manualLeave = false;
        this.elBtn.title = canRetry ? "Reconnexion..." : "Multijoueur LAN";
        if (canRetry) {
          this._reconnecting = true;
          this.G.ui?.toast?.("Connexion perdue", "Tentative de reconnexion...");
          setTimeout(() => this.tryReconnect(), 900);
        } else {
          this.roomCode = null;
          this.clearRemotes();
        }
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
        if (m.token) this.reconnectToken = m.token;
        this.authoritative = !!m.authoritative;
        this.serverInfo = { ip: m.ip, port: m.port };
        break;
      case "reconnected":
        this._reconnecting = false;
        this.myId = m.id;
        if (m.token) this.reconnectToken = m.token;
        this.roomCode = m.code;
        if (m.round) this.SH.round = m.round;
        this.G.ui?.toast?.("Reconnecté !", `Partie ${m.code} restaurée`);
        break;
      case "world_sync":
        if (m.round) this.SH.round = m.round;
        if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
        this.SH.destr?.applyWorldSync?.(m.phys);
        this.SH.birds?.applySnapshot?.(m.birds);
        break;
      case "ev_batch":
        if (Array.isArray(m.ev)) {
          for (let i = 0; i < m.ev.length; i++) {
            const ev = m.ev[i];
            if (!ev?.t) continue;
            if (ev.t.startsWith("bird_")) this.SH.birds?.applyServerEvent?.(ev);
            else this.SH.destr?.applyServerEvent?.(ev);
          }
        }
        if (Array.isArray(m.col)) {
          for (let i = 0; i < m.col.length; i++) {
            const c = m.col[i];
            if (Math.hypot(c.x - this.G.p.x, c.z - this.G.p.z) < 22) {
              this.SH.destr?.playMatSound?.(c.mat, c.spd > 8);
            }
          }
        }
        break;
      case "phys_snap":
        this.SH.destr?.applyPhysSnap?.(m);
        break;
      case "birds_snap":
        this.SH.birds?.applySnapshot?.(m.b);
        break;
      case "self_heal":
        if (m.hp != null) this.SH.hp = m.hp;
        if (m.score != null) this.SH.score = m.score;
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
        this.elBtn.title = `Lobby ${m.code} (${m.players.length} joueur(s))`;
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
        else this.SH.api?.openLoadout?.(true);
        this.G.ui?.toast?.(`Partie ${m.code}`, this.pvp ? "Choisis 2 armes et déploie !" : "Mode Coop lancé !");
        break;
      case "ammo_sync":
        this.SH.api?.syncFromServer?.(m);
        break;
      case "loadout_ack":
        this.SH.api?.syncFromServer?.(m);
        break;
      case "player_switch": {
        const rp = this.players.get(m.id);
        if (rp) {
          rp.wpn = m.wpn ?? rp.wpn;
          rp.wpnId = m.wpnId || rp.wpnId;
          rp.activeSlot = m.activeSlot ?? rp.activeSlot;
          rp.reloading = false;
        }
        break;
      }
      case "player_reload": {
        const rp = this.players.get(m.id);
        if (rp) rp.reloading = true;
        break;
      }
      case "round_sync":
        if (m.round) this.SH.round = m.round;
        if (m.timeLeft != null) this.SH.roundTime = m.timeLeft;
        break;
      case "round_reset":
        this.SH.round = m.round || (this.SH.round + 1);
        this.SH.roundTime = m.timeLeft ?? 60;
        this.SH.mpDead = false;
        this.SH.hp = this.SH.maxHp || 100;
        this.SH.api?.stopKillcam?.();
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
          const wid = m.wpnId || window.SH_WEAPONS?.[this.SH.curIdx]?.id || "kestrel";
          this.SH.fun?.onKill?.(!!m.hs, wid);
          this.G.ui?.toast?.("Élimination !", `${m.victimName}${m.hs ? " (Tête)" : ""} +150`);
        } else if (m.victimId === this.myId) {
          this.SH.mpDead = true;
          this.SH.deaths = (this.SH.deaths || 0) + 1;
          this.SH.hp = 0;
          this.SH.shooting = false;
          this.SH.ads = false;
          this.SH.autoAdsHoldT = 0;
          this.SH.dmgFlashT = 0.72;
          this.SH.killerId = m.killerId || null;
          this.SH.killerName = m.killerName || "Adversaire";
          this.SH.killcamT = 2.6;
          this.startKillcam(m);
          this.G.ui?.toast?.("Éliminé !", `${m.killerName} t'a eu — Replay`);
        }
        break;
      case "player_respawn":
        if (m.id === this.myId) {
          this.SH.mpDead = false;
          this.SH.killerId = null;
          this.SH.killcamT = 0;
          this.SH.api?.stopKillcam?.();
          this.SH.hp = m.hp || 100;
          this.SH.api?.setStance?.("stand");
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
        // Ignoré en mode 100% autoritaire (les événements validés arrivent via ev_batch)
        if (!this.authoritative && this.SH.destr && window.SH_WEAPONS) {
          const widx = window.shFindWeaponIdx ? window.shFindWeaponIdx(m.wpnId || m.wpn) : (m.wpn || 0);
          const w = window.SH_WEAPONS[widx] || window.SH_WEAPONS[0];
          this.SH.destr.impact(this.LP.V(m.ox, m.oy, m.oz), this.LP.V(m.dx, m.dy, m.dz), w.range, w, m.charge || 0);
        }
        break;
      case "player_disconnect":
        this.G.ui?.toast?.("Connexion instable", `${m.name} reconnecte...`);
        break;
      case "player_reconnect":
        this.G.ui?.toast?.("De retour", `${m.name} est reconnecté`);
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
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, tx: 0, ty: 0, tz: 0, tyaw: 0, tpitch: 0,
      speed: 0, crouch: false, hp: 100, alive: true, cable: null,
      wpn: 0, hist: [], fireHist: [], _histT: 0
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
    this.SH.api?.stopKillcam?.();
    for (const id of [...this.players.keys()]) this.removeRemote(id);
  }

  applySnapshot(list, prune = true) {
    const aliveIds = new Set();
    for (const s of list) {
      if (s.id === this.myId) continue;
      aliveIds.add(s.id);
      let rp = this.players.get(s.id);
      if (!rp) rp = this.createRemoteAvatar(s.id, { name: s.name || s.id, device: s.device || "pc" });
      // Anti-rollback : ignore tout paquet plus ancien que le dernier déjà appliqué !
      if (s.seq && rp.lastSeq && s.seq < rp.lastSeq) continue;
      if (s.seq) rp.lastSeq = s.seq;
      if (s.name && rp.info.name !== s.name) {
        rp.info.name = s.name;
        const b = rp.tag?.querySelector("b");
        if (b) b.textContent = `${s.name} [${this.deviceLabel(s.device || rp.info.device)}]`;
      }
      rp.tx = s.x; rp.ty = s.y; rp.tz = s.z; rp.tyaw = s.yaw;
      if (s.pitch !== undefined) rp.tpitch = s.pitch;
      rp.speed = s.speed || 0;
      rp.crouch = !!s.crouch;
      rp.prone = !!s.prone;
      rp.sprint = !!s.sprint;
      if (s.wpn !== undefined) rp.wpn = s.wpn;
      if (s.wpnId) rp.wpnId = s.wpnId;
      if (s.activeSlot !== undefined) rp.activeSlot = s.activeSlot;
      rp.reloading = !!s.reloading;
      rp.hp = s.hp ?? 100;
      if (s.kills !== undefined) rp.kills = s.kills;
      if (s.deaths !== undefined) rp.deaths = s.deaths;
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
    const nowS = performance.now() / 1000;
    const widx = window.shFindWeaponIdx ? window.shFindWeaponIdx(m.wpnId || m.wpn) : (m.wpn ?? 0);
    const rp = this.players.get(m.id);
    if (rp) {
      rp.wpn = widx;
      if (m.wpnId) rp.wpnId = m.wpnId;
      const fe = {
        t: nowS,
        wpn: widx,
        wpnId: m.wpnId || window.SH_WEAPONS?.[widx]?.id,
        ox: m.ox, oy: m.oy, oz: m.oz,
        dx: m.dx, dy: m.dy, dz: m.dz,
        charge: m.charge || 0
      };
      rp.fireHist.push(fe);
      while (rp.fireHist.length && nowS - rp.fireHist[0].t > 3.2) rp.fireHist.shift();
      const kc = this.SH.killcam;
      if (kc?.active && kc.killerId === m.id) {
        kc.fires.push(fe);
      }
    }
    const w = window.SH_WEAPONS?.[widx] || window.SH_WEAPONS?.[0];
    const from = this.LP.V(m.ox, m.oy, m.oz);
    const to = from.clone().addScaledVector(this.LP.V(m.dx, m.dy, m.dz), Math.min(48, w?.range || 48));
    this.SH.api?.spawnTracer?.(from, to, w?.tracer || "#ffd479", w?.cat === "sniper" ? 0.042 : 0.024);
    this.audio?.enemyShot?.(from.distanceTo(this.G.p), w);
  }

  onPlayerHit(m) {
    if (m.targetId === this.myId) {
      this.SH.hp = m.hp;
      this.SH.dmgFlashT = 0.28;
      this.SH.dmgArcT = 0.9;
      this.SH.dmgArcAngle = Math.atan2(m.fx - this.G.p.x, m.fz - this.G.p.z) - this.G.yaw;
      this.SH.lastHitBy = { t: performance.now() / 1000, fromId: m.fromId, hs: !!m.hs, dmg: m.dmg, fx: m.fx, fz: m.fz };
      this.audio?.playerHurt?.();
    } else if (m.fromId === this.myId) {
      this.SH.api?.triggerHitmarker?.(m.hs, m.hp <= 0);
      this.SH.fun?.onHit?.(!!m.hs);
      this.audio?.hit?.(m.hs, m.hp <= 0);
    }
  }

  // Enregistre le moment exact où le tueur te tue pour le replay ralenti -> accéléré avec son arme
  startKillcam(m) {
    const nowS = performance.now() / 1000;
    const killerId = m.killerId || this.SH.lastHitBy?.fromId || null;
    const rp = killerId ? this.players.get(killerId) : null;
    const victimPos = { x: this.G.p.x, y: (this.SH.playerY !== null && !Number.isNaN(this.SH.playerY)) ? this.SH.playerY : this.G.p.y, z: this.G.p.z, yaw: this.G.yaw };

    // Détermine l'instant exact du tir mortel (dernier impact reçu ou tir proche du tueur)
    let tKill = nowS;
    if (this.SH.lastHitBy && this.SH.lastHitBy.fromId === killerId && nowS - this.SH.lastHitBy.t < 0.8) {
      tKill = this.SH.lastHitBy.t;
    }
    const clipStart = tKill - 0.98;
    let samples = rp ? rp.hist.filter(s => s.t >= clipStart - 0.35).map(s => ({ ...s })) : [];
    let fires = rp ? rp.fireHist.filter(f => f.t >= clipStart - 0.15).map(f => ({ ...f })) : [];

    // Choisit l'arme exacte du tueur (depuis son dernier tir enregistré, sinon son état)
    let wpnIdx = rp?.wpn ?? 0;
    if (fires.length) wpnIdx = fires[fires.length - 1].wpn ?? wpnIdx;

    // Fallback propre si le joueur a très peu d'historique enregistré (ex: kill instantané après connexion)
    const fallbackX = rp ? rp.x : victimPos.x - Math.sin(this.G.yaw) * 6;
    const fallbackY = rp ? rp.y : victimPos.y;
    const fallbackZ = rp ? rp.z : victimPos.z - Math.cos(this.G.yaw) * 6;
    const aimDx = victimPos.x - fallbackX;
    const aimDz = victimPos.z - fallbackZ;
    const aimDy = (victimPos.y + 1.15) - (fallbackY + 1.42);
    const aimYaw = Math.atan2(-aimDx, -aimDz);
    const aimPitch = -Math.atan2(aimDy, Math.hypot(aimDx, aimDz) || 0.01);

    if (samples.length === 0) {
      samples = [
        { t: clipStart, x: fallbackX, y: fallbackY, z: fallbackZ, yaw: aimYaw + 0.18, pitch: aimPitch, crouch: !!rp?.crouch, wpn: wpnIdx },
        { t: tKill, x: fallbackX, y: fallbackY, z: fallbackZ, yaw: aimYaw, pitch: aimPitch, crouch: !!rp?.crouch, wpn: wpnIdx }
      ];
    } else if (samples[0].t > clipStart) {
      const f0 = samples[0];
      samples.unshift({ ...f0, t: clipStart });
    }
    if (samples[samples.length - 1].t < tKill) {
      const fl = samples[samples.length - 1];
      samples.push({ ...fl, t: tKill });
    }

    const kc = {
      active: true,
      killerId,
      killerName: m.killerName || rp?.info?.name || "Adversaire",
      hs: !!m.hs,
      wpnIdx,
      tKill,
      relT: -0.98,
      endRelT: 0.78,
      speed: 1.45,
      samples,
      fires,
      firedSet: new Set(),
      killShotPlayed: false,
      victimPos,
      curPose: { ...samples[0] }
    };
    this.SH.killcam = kc;
    this.SH.api?.startKillcamFX?.(kc);
  }

  sendLoadout(slots, activeSlot = 0) {
    if (!this.roomCode || !this.connected) return;
    this.send({ t: "set_loadout", slots, activeSlot });
  }

  sendSwitch(slot) {
    if (!this.roomCode || !this.connected) return;
    this.send({ t: "switch_wpn", slot: slot === 1 ? 1 : 0 });
  }

  sendReload() {
    if (!this.roomCode || !this.connected) return;
    this.send({ t: "reload" });
  }

  // ===== REQUÊTES 100 % AUTORITAIRES (le client NE décide JAMAIS des dégâts ou de la destruction) =====
  tryReconnect() {
    if (!this.reconnectToken) { this._reconnecting = false; return; }
    const addr = this.getAddr();
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const url = `${proto}//${addr}/ws`;
    try {
      this.ws = new WebSocket(url);
    } catch {
      this._reconnecting = false;
      this.roomCode = null;
      this.clearRemotes();
      return;
    }
    this.ws.onopen = () => {
      this.connected = true;
      this.send({ t: "reconnect", token: this.reconnectToken });
    };
    this.ws.onmessage = (ev) => { try { this.onMessage(JSON.parse(ev.data)); } catch {} };
    this.ws.onerror = () => {
      this._reconnecting = false;
      this.roomCode = null;
      this.clearRemotes();
      this.setMsg("Reconnexion impossible.", true);
    };
    this.ws.onclose = () => {
      this.connected = false;
      this._reconnecting = false;
    };
  }

  sendFireReq(ro, rd, wpnIdx, charge, ads, seed) {
    if (!this.roomCode || !this.connected) return false;
    const w = window.SH_WEAPONS?.[wpnIdx];
    this.send({
      t: "fire_req",
      wpn: w?.id || wpnIdx,
      ox: +ro.x.toFixed(3), oy: +ro.y.toFixed(3), oz: +ro.z.toFixed(3),
      dx: +rd.x.toFixed(4), dy: +rd.y.toFixed(4), dz: +rd.z.toFixed(4),
      charge: +(charge || 0).toFixed(2),
      ads: !!ads,
      seed: seed >>> 0
    });
    return true;
  }

  sendAxeReq(mode, rd) {
    if (!this.roomCode || !this.connected) return false;
    this.send({ t: "axe_req", mode, dx: +rd.x.toFixed(4), dy: +rd.y.toFixed(4), dz: +rd.z.toFixed(4) });
    return true;
  }

  sendGrenadeReq(rd) {
    if (!this.roomCode || !this.connected) return false;
    this.send({ t: "grenade_req", dx: +rd.x.toFixed(4), dy: +rd.y.toFixed(4), dz: +rd.z.toFixed(4) });
    return true;
  }

  sendBirdPickupReq() {
    if (!this.roomCode || !this.connected) return false;
    this.send({ t: "bird_pickup_req" });
    return true;
  }

  checkPvpHit(ro, rd, maxDist, dmg, weapon, charge, emitFire = true, shotId = null) {
    if (!this.roomCode || !this.connected) return false;
    if (emitFire) this.sendFireReq(ro, rd, this.SH.curIdx, charge, this.SH.ads, Date.now() & 0xffffff);
    return false;
  }

  checkAxeMeleeHit(ro, rd, range, dmg) {
    return this.sendAxeReq("melee", rd);
  }

  checkAxeProjectileHit(prevPos, curPos, dmg, hitSet) {
    return null;
  }

  broadcastDestr(ro, rd, wpnIdx, charge) {
    // Plus de broadcast destr côté client : le serveur calcule et émet destr_hit / destr_break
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

    // Envoi optimisé 25 Hz (40 ms) avec numéro de séquence anti-rollback (zéro saturation TCP !)
    if (this.roomCode && this.connected && this.G.mode === "play") {
      this.sendAccum += dt;
      this._idleAccum += dt;
      if (this.sendAccum >= 0.04) {
        this.sendAccum = 0;
        const x = +this.G.p.x.toFixed(2), y = +this.G.p.y.toFixed(2), z = +this.G.p.z.toFixed(2);
        const yaw = +this.G.yaw.toFixed(3), pitch = +this.G.pitch.toFixed(3);
        const key = `${x},${y},${z},${yaw},${pitch},${this.SH.curIdx},${this.SH.activeSlot||0},${this.G.crouch?1:0},${this.SH.prone?1:0},${this.SH.sprint?1:0},${this.SH.reloading?1:0}`;
        if (key !== this._lastStateKey || this._idleAccum >= 0.35) {
          this._lastStateKey = key;
          this._idleAccum = 0;
          this._stateSeq++;
          this.send({
            t: "state", seq: this._stateSeq, x, y, z, yaw, pitch,
            speed: +Math.hypot(this.G.vel.x, this.G.vel.z).toFixed(2),
            wpn: this.SH.curIdx,
            wpnId: window.SH_WEAPONS?.[this.SH.curIdx]?.id || "kestrel",
            activeSlot: this.SH.activeSlot || 0,
            crouch: !!this.G.crouch,
            prone: !!this.SH.prone,
            sprint: !!this.SH.sprint,
            reloading: !!this.SH.reloading,
            grappling: !!this.SH.grapActive,
            gp: this.SH.grapActive && this.SH.grapPoint ? [+this.SH.grapPoint.x.toFixed(2), +this.SH.grapPoint.y.toFixed(2), +this.SH.grapPoint.z.toFixed(2)] : null
          });
        }
      }
    }

    // Interpolation fluide (anti-saccades / anti-téléportation) + enregistrement replay 30 Hz
    const nowS = performance.now() / 1000;
    const k = 1 - Math.exp(-18 * dt);
    const tv = this._tagV;
    const kc = this.SH.killcam;
    for (const rp of this.players.values()) {
      rp.x += (rp.tx - rp.x) * k;
      rp.y += (rp.ty - rp.y) * k;
      rp.z += (rp.tz - rp.z) * k;
      let dyaw = rp.tyaw - rp.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      rp.yaw += dyaw * k;
      rp.pitch = (rp.pitch || 0) + (((rp.tpitch ?? 0) - (rp.pitch || 0)) * k);

      rp._histT = (rp._histT || 0) + dt;
      if (rp._histT >= 0.032) {
        rp._histT = 0;
        const sample = {
          t: nowS,
          x: rp.x, y: rp.y, z: rp.z,
          yaw: rp.yaw, pitch: rp.pitch || 0,
          crouch: !!rp.crouch, wpn: rp.wpn ?? 0
        };
        rp.hist.push(sample);
        while (rp.hist.length && nowS - rp.hist[0].t > 3.2) rp.hist.shift();
        // Pendant le replay actif, ajoute la suite live pour la phase accélérée post-kill !
        if (kc?.active && kc.killerId === rp.id) {
          kc.samples.push(sample);
        }
      }

      rp.mesh.position.set(rp.x, rp.y, rp.z);
      rp.mesh.rotation.y = rp.yaw + Math.PI;
      rp.mesh.rotation.x = rp.prone ? -1.32 : 0;
      // Cache le modèle du tueur pendant qu'on regarde depuis ses propres yeux (vraie POV !)
      const viewingKiller = this.SH.mpDead && this.SH.killerId === rp.id;
      rp.mesh.visible = rp.alive && !viewingKiller;
      if (rp.lou && rp.alive) {
        rp.lou.speed = rp.speed;
        rp.lou.pose = rp.prone ? "crouch" : rp.crouch ? "crouch" : "stand";
        rp.lou.update(dt, this.G.wind);
      }

      tv.set(rp.x, rp.y + (rp.prone ? 1.1 : rp.crouch ? 1.85 : 2.35), rp.z).project(this.G.cam);
      const camPos = this.G.cam.position;
      const distP = Math.hypot(rp.x - camPos.x, rp.z - camPos.z);
      const hasLOS = distP < 85 && !this.G.mur?.(camPos.x, camPos.z, rp.x, rp.z);
      const vis = rp.alive && this.G.mode === "play" && hasLOS && tv.z < 1 && Math.abs(tv.x) < 1.05 && Math.abs(tv.y) < 1.05;
      rp.tag.style.display = vis ? "block" : "none";
      if (vis) {
        rp.tag.style.left = ((tv.x * 0.5 + 0.5) * innerWidth) + "px";
        rp.tag.style.top = ((-tv.y * 0.5 + 0.5) * innerHeight) + "px";
        rp.fill.style.width = this.LP.clamp(rp.hp, 0, 100) + "%";
      }
    }
  }
};
