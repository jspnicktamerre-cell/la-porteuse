/* ===== LA PORTEUSE — 30 FONCTIONS ADDICTIVES LÉGÈRES + SCOREBOARD ANIMÉ (ZÉRO LAG) ===== */
window.ShFun = class {
  constructor(LP, SH, audio) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.audio = audio;
    this.isTouch = (SH.device || "pc") !== "pc";

    // (6) Stats de carrière persistantes
    try {
      this.career = Object.assign({
        totalKills: 0, totalHs: 0, totalRounds: 0, bestStreak: 0, maxCombo: 0, xp: 0, wpnKills: {}
      }, JSON.parse(localStorage.getItem("porteuse.career.v1") || "{}"));
    } catch {
      this.career = { totalKills: 0, totalHs: 0, totalRounds: 0, bestStreak: 0, maxCombo: 0, xp: 0, wpnKills: {} };
    }

    // États temps réel ultra-légers
    this.streak = 0;         // (1) Killstreak
    this.combo = 0;          // (2) Combo
    this.comboT = 0;
    this.hitStreak = 0;      // (17) Pitch montant sur hits consécutifs
    this.firstBloodDone = false;
    this.dashCd = 0;         // (7) Dash
    this.doubleJumpReady = true; // (9) Double saut
    this.slideT = 0;         // (8) Glissade
    this.roundKills = 0;
    this.roundHs = 0;
    this.roundAxeKills = 0;
    this.roundChallenge = null; // (21) Défi de manche
    this.challengeDone = false;
    this.scoreboardOpen = false;
    this.endTimer = 0;
    this.radarAccum = 0;
    this.lastSecTick = -1;
    this.respawnLeft = 0;
    this.wasDead = false;

    this.pickChallenge();
    this.buildUI();
    this.bindKeys();
  }

  saveCareer() {
    try { localStorage.setItem("porteuse.career.v1", JSON.stringify(this.career)); } catch {}
  }

  // (5) Rang du joueur selon l'XP
  getRank(xp = this.career.xp) {
    if (xp >= 5000) return { name: "LÉGENDE", col: "#ffd060" };
    if (xp >= 2500) return { name: "ÉLITE", col: "#ff6b4a" };
    if (xp >= 1000) return { name: "TIREUR", col: "#4cff7a" };
    if (xp >= 350)  return { name: "SOLDAT", col: "#38e0ff" };
    return { name: "RECRUE", col: "#d6ccb2" };
  }

  // (21) Défi rapide par manche
  pickChallenge() {
    const pool = [
      { id: "hs",    label: "Défi : 2 Têtes",       goal: 2,  reward: 120, get: () => this.roundHs },
      { id: "kills", label: "Défi : 3 Élim.",       goal: 3,  reward: 150, get: () => this.roundKills },
      { id: "score", label: "Défi : 400 pts",       goal: 400, reward: 120, get: () => this.SH.score % 400 || (this.roundKills > 0 ? 150 : 0) },
      { id: "axe",   label: "Défi : 1 Kill Hache",  goal: 1,  reward: 180, get: () => this.roundAxeKills }
    ];
    this.roundChallenge = pool[Math.floor(Math.random() * pool.length)];
    this.challengeDone = false;
  }

  // (28) Vibration haptique mobile ultra-légère
  vib(ms = 12) {
    if (this.isTouch && navigator.vibrate) {
      try { navigator.vibrate(ms); } catch {}
    }
  }

  buildUI() {
    const style = document.createElement("style");
    style.textContent = `
      /* Badge K/D ultra-fin sous l'emblème haut-gauche (style COD:M, discret) */
      #sf-kd{position:fixed;left:max(12px,env(safe-area-inset-left));top:max(54px,calc(env(safe-area-inset-top) + 46px));z-index:32;display:none;align-items:center;gap:6px;padding:2px 9px;background:rgba(10,16,22,0.58);border:1px solid rgba(255,255,255,0.16);border-left:2px solid #f0b429;border-radius:2px;color:#f4f7f9;font:700 9.5px/1.2 Familjen,sans-serif;pointer-events:auto;cursor:pointer}
      #sf-kd.on{display:flex}
      #sf-kd b{color:#f0b429;font-size:10px}
      #sf-kd .sf-rk{color:#cbd6dc;opacity:.85;letter-spacing:.08em}
      #sf-kd .sf-fl{color:#ff6b4a;display:none}
      #sf-kd .sf-fl.on{display:inline}

      /* Défi de manche masqué en jeu pour garder l'écran propre (le popup reste actif) */
      #sf-chal{display:none!important}

      /* Minimap carrée tactique COD:M (haut droite, ÉPURÉE : zéro icônes sociales/emote/chat/ping/audio !) */
      #sf-radar{
        position:fixed;right:max(10px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));
        width:92px;height:106px;border-radius:2px;
        background:rgba(16,24,34,0.68);
        border:1px solid rgba(255,255,255,0.28);
        box-shadow:0 4px 16px rgba(0,0,0,0.45);
        z-index:24;pointer-events:none;display:none;overflow:hidden;
      }
      #sf-radar.on{display:block}
      #sf-radar canvas{width:92px;height:92px;display:block}
      #sf-radar .rd-loc{
        height:14px;line-height:14px;text-align:center;
        background:rgba(8,12,18,0.82);border-top:1px solid rgba(255,255,255,0.12);
        font:700 7.5px/14px Familjen,sans-serif;letter-spacing:.16em;color:rgba(240,245,250,0.82);text-transform:uppercase;
      }

      /* Médaille / Streak / Score popup animé */
      #sf-pop{position:fixed;left:50%;top:26%;transform:translate(-50%,-50%) scale(.8);z-index:38;pointer-events:none;text-align:center;opacity:0;transition:opacity .18s,transform .22s}
      #sf-pop.on{opacity:1;transform:translate(-50%,-50%) scale(1)}
      #sf-pop b{display:block;font:800 clamp(22px,3.8vw,32px)/1 Familjen,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#f0b429;text-shadow:0 3px 16px #000}
      #sf-pop span{display:block;font:700 11px Familjen,sans-serif;letter-spacing:.16em;text-transform:uppercase;color:#f4f7f9;margin-top:3px;text-shadow:0 2px 8px #000}

      /* (19) Vignette pouls bas PV */
      #sf-lowhp{position:fixed;inset:0;pointer-events:none;z-index:16;opacity:0;background:radial-gradient(ellipse at center,transparent 50%,#b81f1277 100%)}
      #sf-lowhp.on{opacity:1;animation:sh-pulse .75s ease-in-out infinite}

      /* (22) Overlay Respawn 2.6s discret en bas pour voir la POV du tueur */
      #sf-respawn{position:fixed;left:50%;bottom:max(58px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:65;display:none;padding:9px 20px;border-radius:6px;background:rgba(10,16,22,0.88);border:1px solid rgba(255,70,51,0.85);pointer-events:none;text-align:center;color:#f4f7f9;box-shadow:0 8px 30px #000b}
      #sf-respawn.on{display:block}
      #sf-respawn b{font:800 26px/1 Familjen,sans-serif;color:#ff4633}
      #sf-respawn span{display:block;font:700 10px Familjen;letter-spacing:.14em;margin-top:3px;text-transform:uppercase;color:#dce6ec}

      /* Bouton Sprint / Dash discret AU-DESSUS du joystick (exactement comme le chevron COD:M) */
      #tb-dash{
        position:fixed;
        left:calc(max(34px,env(safe-area-inset-left)) + 41px);
        bottom:calc(max(42px,env(safe-area-inset-bottom)) + 124px);
        width:36px;height:28px;border-radius:14px;
        background:rgba(12,18,24,0.38);border:1px solid rgba(255,255,255,0.42);
        color:#ffffff;font:800 11px/1 Familjen,sans-serif;
        display:none;place-items:center;z-index:30;touch-action:none;pointer-events:auto;
        box-shadow:0 2px 8px rgba(0,0,0,0.32);
      }
      #tb-dash svg{width:18px;height:18px;display:block;pointer-events:none}
      #tb-dash.on{display:grid}
      #tb-dash.cd{opacity:.42;border-color:rgba(255,255,255,0.22);color:#cbd6dc;font-size:9px}

      /* Tableau des scores & Animation fin de manche (4s) */
      #sf-sb{position:fixed;inset:0;z-index:88;display:none;place-items:center;background:#0b1414d8;padding:14px;pointer-events:auto}
      #sf-sb.on{display:grid;animation:sf-fade .25s ease-out}
      #sf-sb .sb-card{width:min(620px,95vw);max-height:88dvh;overflow:auto;background:#111a20;color:#f2f5f7;padding:20px 24px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);box-shadow:inset 0 3px 0 #f0b429,0 24px 80px #000d;font-family:Familjen,sans-serif;animation:sf-pop .32s cubic-bezier(.2,1.25,.4,1)}
      #sf-sb .sb-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid rgba(255,255,255,0.14);padding-bottom:8px;margin-bottom:10px}
      #sf-sb h2{font:800 clamp(20px,3.2vw,28px)/1 Familjen,sans-serif;text-transform:uppercase;letter-spacing:.06em;margin:0}
      #sf-sb .sb-mvp{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;background:#16222a;border:1px solid rgba(240,180,41,0.5);color:#f0b429;border-radius:4px;font:700 11px Familjen;letter-spacing:.1em;text-transform:uppercase;margin-bottom:10px}
      #sf-sb table{width:100%;border-collapse:collapse;font-size:13px}
      #sf-sb th{text-align:left;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#9fb0b8;padding:5px 8px;border-bottom:1px solid rgba(255,255,255,0.18)}
      #sf-sb td{padding:7px 8px;border-bottom:1px solid rgba(255,255,255,0.08);font-weight:700}
      #sf-sb tr.me{background:rgba(240,180,41,0.14)}
      #sf-sb tr.mvp-row{background:rgba(240,180,41,0.2)}
      #sf-sb .sb-foot{display:flex;justify-content:space-between;align-items:center;margin-top:12px;gap:10px;font-size:11px;color:#9fb0b8}
      #sf-sb .sb-bar{flex:1;height:4px;background:rgba(255,255,255,0.14);border-radius:2px;overflow:hidden}
      #sf-sb .sb-bar i{display:block;height:100%;background:#f0b429;width:100%;transition:width .1s linear}
      #sf-sb button{padding:7px 14px;background:#f0b429;color:#10161b;border:0;border-radius:4px;font:800 11px Familjen;letter-spacing:.1em;text-transform:uppercase;cursor:pointer}
      .sf-spark{position:fixed;width:7px;height:7px;border-radius:1px;pointer-events:none;z-index:89;animation:sf-fall 1.4s ease-out forwards}
      @keyframes sf-fade{from{opacity:0}to{opacity:1}}
      @keyframes sf-pop{from{transform:scale(.84) translateY(18px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}
      @keyframes sf-fall{to{transform:translate(var(--dx),var(--dy)) rotate(320deg);opacity:0}}
      html[data-device="phone"] #sf-radar{width:76px;height:90px}
      html[data-device="phone"] #sf-radar canvas{width:76px;height:76px}
      html[data-device="phone"] #tb-dash{left:calc(max(24px,env(safe-area-inset-left)) + 34px);bottom:calc(max(34px,env(safe-area-inset-bottom)) + 110px)}
      html[data-device="phone"] #sf-kd{top:max(48px,calc(env(safe-area-inset-top) + 40px))}
    `;
    document.head.appendChild(style);

    const wrap = document.createElement("div");
    wrap.innerHTML = `
      <div id="sf-kd" title="Tableau des scores (Tab)">
        <span class="sf-rk" id="sf-rank">RECRUE</span>
        <b id="sf-kd-val">0 / 0</b>
        <span class="sf-fl" id="sf-streak">🔥0</span>
      </div>
      <div id="sf-chal"></div>
      <div id="sf-radar"><canvas id="sf-radar-cv" width="92" height="92"></canvas><div class="rd-loc">VALSOURD</div></div>
      <div id="sf-pop"><b id="sf-pop-t"></b><span id="sf-pop-s"></span></div>
      <div id="sf-lowhp"></div>
      <div id="sf-respawn"><div><b id="sf-rsp-t">2.6</b><span>Respawn imminent</span></div></div>
      <button type="button" id="tb-dash" aria-label="Sprint / Dash"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14l5-5 5 5"/><path d="M9 19l3-3 3 3"/></svg></button>
      <div id="sf-sb">
        <div class="sb-card">
          <div class="sb-head">
            <h2 id="sb-title">Tableau des scores</h2>
            <span id="sb-round" style="font:700 12px Familjen;letter-spacing:.12em;color:var(--sig)">MANCHE 1</span>
          </div>
          <div class="sb-mvp" id="sb-mvp">👑 MVP — --</div>
          <table>
            <thead><tr><th>#</th><th>Joueur</th><th>App.</th><th>Élim.</th><th>Morts</th><th>Score</th></tr></thead>
            <tbody id="sb-rows"></tbody>
          </table>
          <div class="sb-foot">
            <div class="sb-bar" id="sb-bar-wrap"><i id="sb-bar-fill"></i></div>
            <span id="sb-sub">Carrière : 0K</span>
            <button type="button" id="sb-close">Fermer</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    this.elKd = document.getElementById("sf-kd");
    this.elKdVal = document.getElementById("sf-kd-val");
    this.elRank = document.getElementById("sf-rank");
    this.elStreak = document.getElementById("sf-streak");
    this.elChal = document.getElementById("sf-chal");
    this.elRadar = document.getElementById("sf-radar");
    this.radarCtx = document.getElementById("sf-radar-cv").getContext("2d");
    this.elPop = document.getElementById("sf-pop");
    this.elPopT = document.getElementById("sf-pop-t");
    this.elPopS = document.getElementById("sf-pop-s");
    this.elLowHp = document.getElementById("sf-lowhp");
    this.elRespawn = document.getElementById("sf-respawn");
    this.elRspT = document.getElementById("sf-rsp-t");
    this.elDash = document.getElementById("tb-dash");
    this.elSb = document.getElementById("sf-sb");
    this.elSbRows = document.getElementById("sb-rows");
    this.elSbMvp = document.getElementById("sb-mvp");
    this.elSbBar = document.getElementById("sb-bar-fill");
    this.elSbBarWrap = document.getElementById("sb-bar-wrap");
    this.elSbTitle = document.getElementById("sb-title");
    this.elSbRound = document.getElementById("sb-round");
    this.elSbSub = document.getElementById("sb-sub");

    this.elKd.onclick = () => this.toggleScoreboard(!this.scoreboardOpen);
    document.getElementById("sb-close").onclick = () => this.toggleScoreboard(false);
    this.elDash.addEventListener("touchstart", (e) => { e.preventDefault(); e.stopPropagation(); this.doDash(); }, { passive: false });
    this.elDash.addEventListener("click", (e) => { e.preventDefault(); this.doDash(); });
  }

  bindKeys() {
    addEventListener("keydown", (e) => {
      if (this.G.mode !== "play" || this.SH.mpModalOpen || this.SH.perfModalOpen || this.SH.arsenalOpen) return;
      if (e.code === "Space" && !this.SH.grounded && this.doubleJumpReady && !this.SH.grapActive) {
        // Double saut en l'air
        this.doubleJumpReady = false;
        this.SH.vy = 7.6;
        this.audio?.click?.(0, 0.16, 480);
        this.G.eff?.jet(6, 0, this.G.p.x, this.G.p.y, this.G.p.z, { v: [0, -0.6, 0], a: 0.9, s: 0.12, vie: 0.35, g: 0, c: "#d6ccb2" });
      } else if (e.code === "KeyC" && Math.hypot(this.G.vel.x, this.G.vel.z) > 3.2 && this.SH.sprint && this.slideT <= 0) {
        // Glissade tactique depuis le sprint
        this.slideT = 0.45;
        this.SH.sprint = false;
        this.G.crouchT = true;
      } else if (e.code === "KeyU") {
        this.toggleScoreboard(!this.scoreboardOpen);
      }
    });
  }

  // (7) Dash rapide
  doDash() {
    if (this.dashCd > 0 || this.G.mode !== "play" || this.SH.mpDead) return;
    this.dashCd = 3.2;
    const fx = -Math.sin(this.G.yaw), fz = -Math.cos(this.G.yaw);
    const nx = this.G.p.x + fx * 4.4, nz = this.G.p.z + fz * 4.4;
    const maxR = this.SH.maxArenaR || 112;
    if (Math.hypot(nx, nz) < maxR && !this.G.solid(nx, nz, 0.3, this.G.p.y + 0.4, this.G.p.y + 1.3)) {
      this.G.p.x = nx; this.G.p.z = nz;
    }
    this.G.secoue = Math.max(this.G.secoue || 0, 0.18);
    this.audio?.click?.(0, 0.2, 240);
    this.vib(18);
  }

  popup(title, sub = "", dur = 1.65) {
    if (!this.elPop) return;
    this.elPopT.textContent = title;
    this.elPopS.textContent = sub;
    this.elPop.classList.add("on");
    clearTimeout(this._popTimer);
    this._popTimer = setTimeout(() => this.elPop.classList.remove("on"), dur * 1000);
  }

  // (30) Pluie d'étincelles encre/or à la fin d'une manche
  burstSparks() {
    const cols = ["#ffd060", "#ff3b1f", "#4cff7a", "#f0e7d0"];
    for (let i = 0; i < 18; i++) {
      const s = document.createElement("div");
      s.className = "sf-spark";
      s.style.left = (20 + Math.random() * 60) + "vw";
      s.style.top = (25 + Math.random() * 25) + "vh";
      s.style.background = cols[i % cols.length];
      s.style.setProperty("--dx", ((Math.random() - 0.5) * 260) + "px");
      s.style.setProperty("--dy", (120 + Math.random() * 190) + "px");
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1450);
    }
  }

  onShot() {
    this.vib(6);
  }

  onHit(hs = false) {
    this.hitStreak++;
    // (17) Pitch montant sur les touches consécutives
    const pitch = Math.min(2200, 780 + this.hitStreak * 110);
    this.audio?.click?.(0, 0.16, pitch);
    this.vib(hs ? 22 : 10);
    if (hs) this.popup("TÊTE !", "Tir critique", 0.9);
  }

  onKill(hs = false, wpnId = "raygun") {
    this.streak++;
    this.combo++;
    this.comboT = 5.0;
    this.roundKills++;
    if (hs) this.roundHs++;
    if (wpnId === "axe") this.roundAxeKills++;

    // (23) Maîtrise d'arme + carrière persistante
    this.career.totalKills++;
    if (hs) this.career.totalHs++;
    if (this.streak > this.career.bestStreak) this.career.bestStreak = this.streak;
    if (this.combo > this.career.maxCombo) this.career.maxCombo = this.combo;
    this.career.wpnKills[wpnId] = (this.career.wpnKills[wpnId] || 0) + 1;
    const mult = this.combo >= 4 ? 2 : this.combo >= 2 ? 1.5 : 1;
    const xpGain = Math.round((hs ? 80 : 50) * mult);
    this.career.xp += xpGain;
    this.SH.xp += xpGain;
    this.saveCareer();

    // (13) Soin instantané + (14) Siphon munitions
    this.SH.hp = Math.min(this.SH.maxHp, this.SH.hp + 15);
    const w = window.SH_WEAPONS?.[this.SH.curIdx];
    const a = w ? this.SH.ammo?.[w.id] : null;
    if (w && a && w.mag > 1) a.mag = Math.min(w.mag, a.mag + Math.ceil(w.mag * 0.25));

    // (18) Bass thump + (25) Médailles
    this.audio?.click?.(0, 0.35, 110);
    this.vib(36);
    if (!this.firstBloodDone) {
      this.firstBloodDone = true;
      this.popup("PREMIER SANG", `+${xpGain} XP`, 1.7);
    } else if (this.streak === 2) {
      this.popup("DOUBLE ÉLIM.", `COMBO ×${mult} · +15 PV`, 1.6);
    } else if (this.streak === 3) {
      this.popup("TRIPLE ÉLIM.", `VITESSE +12% · +15 PV`, 1.8);
    } else if (this.streak >= 4) {
      this.popup("INARRÊTABLE !", `SÉRIE ${this.streak} · +${xpGain} XP`, 2.0);
    } else if (wpnId === "axe") {
      this.popup("BOUCHER", "Élimination à la Hache !", 1.5);
    }

    // (21) Validation du défi de manche
    if (!this.challengeDone && this.roundChallenge && this.roundChallenge.get() >= this.roundChallenge.goal) {
      this.challengeDone = true;
      this.career.xp += this.roundChallenge.reward;
      this.saveCareer();
      this.popup("DÉFI RÉUSSI !", `+${this.roundChallenge.reward} XP`, 2.0);
    }
  }

  onDeath() {
    this.streak = 0;
    this.combo = 0;
    this.comboT = 0;
    this.hitStreak = 0;
    this.respawnLeft = 2.6;
  }

  renderScoreboard(isEndRound = false, roundNum = 1) {
    const rows = [];
    const myName = this.SH.mp?.myName || "Toi";
    rows.push({
      me: true,
      name: myName,
      device: this.SH.device || "pc",
      kills: this.SH.kills || 0,
      deaths: this.SH.deaths || 0,
      score: this.SH.score || 0
    });
    if (this.SH.mp?.players) {
      for (const rp of this.SH.mp.players.values()) {
        rows.push({
          me: false,
          name: rp.info?.name || rp.id,
          device: rp.info?.device || "pc",
          kills: rp.kills || 0,
          deaths: rp.deaths || 0,
          score: (rp.kills || 0) * 150
        });
      }
    }
    rows.sort((a, b) => (b.kills - a.kills) || (b.score - a.score));
    const mvp = rows[0];
    this.elSbTitle.textContent = isEndRound ? `Fin de manche ${roundNum}` : "Tableau des scores";
    this.elSbRound.textContent = `MANCHE ${this.SH.round || 1}`;
    this.elSbMvp.textContent = `👑 MVP — ${mvp.name} (${mvp.kills}K)`;
    this.elSbSub.textContent = `Carrière : ${this.career.totalKills}K · Meilleure série ${this.career.bestStreak}`;
    const devLbl = (d) => d === "phone" ? "TÉL" : d === "tablet" ? "TAB" : "PC";
    this.elSbRows.innerHTML = rows.map((r, i) => `
      <tr class="${r.me ? "me" : ""} ${i === 0 ? "mvp-row" : ""}">
        <td>${i + 1}</td>
        <td>${r.name}${r.me ? " (toi)" : ""}${i === 0 ? " 👑" : ""}</td>
        <td>${devLbl(r.device)}</td>
        <td>${r.kills}</td>
        <td>${r.deaths}</td>
        <td>${r.score}</td>
      </tr>
    `).join("");
  }

  toggleScoreboard(open) {
    this.scoreboardOpen = !!open;
    if (this.scoreboardOpen) {
      this.endTimer = 0;
      this.elSbBarWrap.style.display = "none";
      this.renderScoreboard(false, this.SH.round || 1);
      this.elSb.classList.add("on");
    } else {
      this.elSb.classList.remove("on");
    }
  }

  // Appelé automatiquement à la fin de chaque manche de 60 s !
  onRoundEnd(newRound) {
    this.career.totalRounds++;
    this.saveCareer();
    this.renderScoreboard(true, Math.max(1, newRound - 1));
    this.elSbBarWrap.style.display = "block";
    this.elSbBar.style.width = "100%";
    this.elSb.classList.add("on");
    this.scoreboardOpen = true;
    this.endTimer = 4.0;
    this.burstSparks();
    this.roundKills = 0;
    this.roundHs = 0;
    this.roundAxeKills = 0;
    this.firstBloodDone = false;
    this.pickChallenge();
  }

  drawRadar() {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const w = 92, h = 92, cx = 46, cy = 46;
    ctx.clearRect(0, 0, w, h);
    // Fond tactique carré sombre semi-transparent (style COD:M, épuré)
    ctx.fillStyle = "rgba(18,26,36,0.38)";
    ctx.fillRect(0, 0, w, h);
    // Légère grille croisée + anneau de portée
    ctx.strokeStyle = "rgba(255,255,255,0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, 0); ctx.lineTo(cx, h);
    ctx.moveTo(0, cy); ctx.lineTo(w, cy);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.arc(cx, cy, 26, 0, Math.PI * 2);
    ctx.stroke();
    // Coins tactiques discrets
    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = 1.5;
    const c = 8;
    ctx.beginPath();
    ctx.moveTo(1, c); ctx.lineTo(1, 1); ctx.lineTo(c, 1);
    ctx.moveTo(w - c, 1); ctx.lineTo(w - 1, 1); ctx.lineTo(w - 1, c);
    ctx.moveTo(1, h - c); ctx.lineTo(1, h - 1); ctx.lineTo(c, h - 1);
    ctx.moveTo(w - c, h - 1); ctx.lineTo(w - 1, h - 1); ctx.lineTo(w - 1, h - c);
    ctx.stroke();

    const yaw = this.G.yaw || 0;
    const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
    if (this.SH.mp?.players) {
      for (const rp of this.SH.mp.players.values()) {
        if (!rp.alive) continue;
        const dx = rp.x - this.G.p.x, dz = rp.z - this.G.p.z;
        const rx = (dx * cos - dz * sin) * 0.85;
        const rz = (dx * sin + dz * cos) * 0.85;
        const px = Math.max(7, Math.min(w - 7, cx + rx));
        const py = Math.max(7, Math.min(h - 7, cy + rz));
        ctx.fillStyle = "#ff3b2f";
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Chevron joueur local orienté vers le haut
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5.5);
    ctx.lineTo(cx + 4, cy + 4);
    ctx.lineTo(cx, cy + 1.8);
    ctx.lineTo(cx - 4, cy + 4);
    ctx.closePath();
    ctx.fill();
  }

  tick(dt) {
    const play = this.G.mode === "play" && !this.SH.gameOver;
    this.elKd.classList.toggle("on", play);
    this.elChal.classList.toggle("on", play && !!this.roundChallenge);
    this.elRadar.classList.toggle("on", play);
    this.elDash.classList.toggle("on", play && this.isTouch);

    // Fin de manche auto-close 4 s
    if (this.endTimer > 0) {
      this.endTimer = Math.max(0, this.endTimer - dt);
      this.elSbBar.style.width = ((this.endTimer / 4.0) * 100) + "%";
      if (this.endTimer <= 0) this.toggleScoreboard(false);
    }

    if (!play) return;

    // Reset double-saut au sol
    if (this.SH.grounded) this.doubleJumpReady = true;
    if (this.dashCd > 0) this.dashCd = Math.max(0, this.dashCd - dt);
    this.elDash.classList.toggle("cd", this.dashCd > 0.05);
    const dashCdActive = this.dashCd > 0.05;
    if (dashCdActive) {
      this.elDash.textContent = this.dashCd.toFixed(1);
    } else if (!this.elDash.querySelector("svg")) {
      this.elDash.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14l5-5 5 5"/><path d="M9 19l3-3 3 3"/></svg>`;
    }

    // (8) Glissade
    if (this.slideT > 0) {
      this.slideT = Math.max(0, this.slideT - dt);
      const fx = -Math.sin(this.G.yaw), fz = -Math.cos(this.G.yaw);
      const nx = this.G.p.x + fx * 6.5 * dt, nz = this.G.p.z + fz * 6.5 * dt;
      if (!this.G.solid(nx, nz, 0.28, this.G.p.y + 0.4, this.G.p.y + 1.2)) {
        this.G.p.x = nx; this.G.p.z = nz;
      }
      if (this.slideT <= 0) this.G.crouchT = false;
    }

    // (12) Boost de vitesse après 3 kills d'affilée
    if (this.streak >= 3 && Math.hypot(this.G.vel.x, this.G.vel.z) > 0.5) {
      this.G.p.x += this.G.vel.x * 0.12 * dt;
      this.G.p.z += this.G.vel.z * 0.12 * dt;
    }

    // Combo decay
    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) { this.combo = 0; this.hitStreak = 0; }
    }

    // (19) Low-HP pulse
    this.elLowHp.classList.toggle("on", this.SH.hp > 0 && this.SH.hp <= 28);

    // (22) Respawn countdown + nom du tueur (POV ralenti)
    if (this.SH.mpDead) {
      if (!this.wasDead) { this.wasDead = true; this.onDeath(); }
      this.respawnLeft = Math.max(0, this.respawnLeft - dt);
      this.elRespawn.classList.add("on");
      const kName = this.SH.killerName || "Adversaire";
      this.elRspT.textContent = this.respawnLeft.toFixed(1);
      const subSpan = this.elRespawn.querySelector("span");
      if (subSpan) {
        const kc = this.SH.killcam;
        if (kc?.active) {
          const sp = kc.speed || 1;
          const phaseLbl = sp <= 0.55 ? `RALENTI ×${sp.toFixed(1)}` : sp >= 1.15 ? `ACCÉLÉRÉ ×${sp.toFixed(1)}` : `REPLAY`;
          subSpan.textContent = `${phaseLbl} · ${kName}`;
        } else {
          subSpan.textContent = `POV · ${kName}`;
        }
      }
    } else if (this.wasDead) {
      this.wasDead = false;
      this.elRespawn.classList.remove("on");
    }

    // (20) Tension des 10 dernières secondes
    const sec = Math.max(0, Math.ceil(this.SH.roundTime || 60));
    if (sec <= 10 && sec > 0 && sec !== this.lastSecTick) {
      this.lastSecTick = sec;
      this.audio?.click?.(0, 0.12, 920);
    }

    // (11) Radar 6 Hz + Cycle Jour / Nuit + HUD K/D/Défi (zéro DOM thrashing 60 Hz !)
    this.radarAccum += dt;
    if (this.radarAccum >= 0.16) {
      this.radarAccum = 0;
      const rk = this.getRank();
      if (this._lastRk !== rk.name) { this._lastRk = rk.name; this.elRank.textContent = rk.name; this.elRank.style.color = rk.col; }
      const kdStr = `${this.SH.kills || 0}K / ${this.SH.deaths || 0}M`;
      if (this._lastKd !== kdStr) { this._lastKd = kdStr; this.elKdVal.textContent = kdStr; }
      const stStr = `🔥${this.streak}`;
      if (this._lastSt !== stStr) { this._lastSt = stStr; this.elStreak.textContent = stStr; this.elStreak.classList.toggle("on", this.streak >= 2); }
      if (this.roundChallenge) {
        const cur = Math.min(this.roundChallenge.goal, this.roundChallenge.get());
        const chStr = this.challengeDone ? `✓ ${this.roundChallenge.label} (+${this.roundChallenge.reward} XP)` : `${this.roundChallenge.label} (${cur}/${this.roundChallenge.goal})`;
        if (this._lastCh !== chStr) { this._lastCh = chStr; this.elChal.textContent = chStr; this.elChal.classList.toggle("done", this.challengeDone); }
      }
      this.drawRadar();
      this.updateDayNight();
    }
  }

  // Cycle Jour / Nuit stylé synchronisé par l'horloge mondiale (identique sur PC et Mobile !)
  updateDayNight() {
    const G = this.G;
    if (!G?.sun || !G?.hemi) return;
    // Cycle complet de 180 secondes (3 min)
    const phase = ((Date.now() / 1000) % 180) / 180; // 0 -> 1
    const ang = phase * Math.PI * 2;
    const sunH = Math.sin(ang); // -1 nuit, 0 aube/crépuscule, +1 midi
    const isMob = this.isTouch;

    // Position douce du soleil / lune
    const r = 80;
    G.sun.position.set(Math.cos(ang) * r, Math.max(14, Math.abs(sunH) * r), Math.sin(ang * 0.5) * 35);

    const lerp = (a, b, t) => a + (b - a) * t;
    const lerpRGB = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
    const kDay = Math.max(0, Math.min(1, sunH * 0.5 + 0.5)); // 0 nuit, 1 jour
    const kDusk = Math.max(0, 1 - Math.abs(sunH) * 2.6);    // pic à l'aube / crépuscule

    let sunCol = lerpRGB([0.55, 0.68, 0.92], [1.0, 0.96, 0.86], kDay);
    if (kDusk > 0.05) sunCol = lerpRGB(sunCol, [1.0, 0.56, 0.34], kDusk * 0.72);
    G.sun.color.setRGB(sunCol[0], sunCol[1], sunCol[2]);

    const hemiCol = lerpRGB([0.28, 0.38, 0.54], [0.85, 0.90, 0.88], kDay);
    G.hemi.color.setRGB(hemiCol[0], hemiCol[1], hemiCol[2]);

    // Intensités compétitives (toujours très lisible même la nuit — style Call of Duty !)
    const minSun = isMob ? 2.9 : 2.3;
    const maxSun = isMob ? 4.6 : 3.9;
    G.sun.intensity = lerp(minSun, maxSun, kDay);
    G.hemi.intensity = lerp(isMob ? 2.3 : 1.65, isMob ? 3.1 : 2.35, kDay);

    if (G.scene?.background?.setRGB) {
      let sky = lerpRGB([0.14, 0.21, 0.28], [0.58, 0.68, 0.72], kDay);
      if (kDusk > 0.05) sky = lerpRGB(sky, [0.60, 0.36, 0.28], kDusk * 0.62);
      G.scene.background.setRGB(sky[0], sky[1], sky[2]);
    }
  }
};
