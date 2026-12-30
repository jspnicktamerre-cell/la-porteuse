/* ===== LA PORTEUSE — MOTEUR SHOOTER COMPLET ===== */
window.initLaPorteuseShooter = function (LP) {
  const { G, V, Group, Mesh, Color, BoxGeo, CylGeo, BasicMat, PointLight, ee, d, clamp, lerp } = LP;
  if (!G || window.__SH_READY) return;
  window.__SH_READY = true;

  const audio = new window.ShAudio(G);
  const weapons = window.SH_WEAPONS;
  const categories = window.SH_CATEGORIES;
  const byId = (id) => weapons.find(w => w.id === id) || weapons[0];
  const idxById = (id) => { const i = weapons.findIndex(w => w.id === id); return i >= 0 ? i : 0; };
  function loadSavedLoadout() {
    try {
      const saved = JSON.parse(localStorage.getItem("porteuse.loadout.v1") || "null");
      if (Array.isArray(saved) && saved.length === 2 && saved[0] !== saved[1] && weapons.some(w => w.id === saved[0]) && weapons.some(w => w.id === saved[1])) {
        return saved;
      }
    } catch {}
    return ["kestrel", "bizon"];
  }
  const initLoadout = loadSavedLoadout();

  /* ---------- État global du Shooter ---------- */
  const SH = window.SH = {
    active: false,
    hp: 100, maxHp: 100,
    armor: 50, maxArmor: 100,
    xp: 0, xpNext: 100, level: 1,
    score: 0, kills: 0, deaths: 0, headshots: 0,
    round: 1, roundTime: 60, roundDuration: 60,
    maxPlayerY: 21, maxArenaR: 112,
    wave: 0, waveState: "idle", waveTimer: 0,
    toSpawn: 0, spawnTimer: 0, waveTotal: 0,
    dmgMult: 1, rofMult: 1, speedMult: 1, reloadMult: 1,
    // Système 2 armes (Loadout)
    loadout: [...initLoadout],
    draftLoadout: [...initLoadout],
    activeSlot: 0,
    editingSlot: 0,
    curIdx: idxById(initLoadout[0]),
    spawnFresh: true,
    loadoutFromSpawn: false,
    // Posture & Sprint
    prone: false,
    sprint: false,
    sprintHeld: false,
    eyeHCur: 1.40,
    modelCache: {},
    inspectT: 0,
    charging: false, chargeT: 0, chargeMax: 1.6,
    shotAnimT: 0, shotAnimDur: 0.25, telAlt: 1,
    axeState: "held", axePos: null, axeVel: null, axeModel: null, axeSlashT: 0, axeCd: 0, axeCdMax: 1.8, axeHitSet: new Set(),
    mpDead: false,
    grapActive: false, grapPoint: null, grapCable: null, grapHook: null,
    ammo: {},  // id -> { mag, res }
    fireCd: 0, burstLeft: 0, burstCd: 0,
    reloading: false, reloadT: 0, reloadDur: 1,
    shooting: false, semiLock: false,
    ads: false, adsK: 0, autoAdsHoldT: 0,
    killcam: null, kcModel: null, kcModelId: null, kcFlashT: 0, kcShotAnimT: 0, kcShotAnimDur: 0.35, kcVignette: null,
    // Viewmodel & caméra
    kickZ: 0, kickRot: 0, recoilP: 0, recoilY: 0,
    spreadDyn: 0, bobT: 0, switchT: 0, switchDur: 0.30,
    flashT: 0, flashLight: null,
    vy: 0, grounded: true, jumpY: 0, playerY: null, lastSpawnIdx: -1,
    // Entités
    enemies: [], enemyProjs: [], tracers: [], crates: [], dmgNums: [],
    // UI
    arsenalOpen: false, arsenalCat: "ar",
    upgradeOpen: false, gameOver: false,
    hitT: 0, dmgFlashT: 0, dmgArcT: 0, dmgArcAngle: 0,
    bannerT: 0,
    // Groupes Three.js
    vmGroup: new Group(),
    kcVmGroup: new Group(),
    worldGroup: new Group(),
    curModel: null,
    els: {}
  };

  // Init munitions réalistes limitées pour toutes les armes
  for (const w of weapons) {
    SH.ammo[w.id] = { mag: w.mag, res: w.reserve };
  }

  // Attache du viewmodel à la caméra + groupe killcam + groupe monde à la scène
  SH.kcVmGroup.visible = false;
  G.cam.add(SH.vmGroup);
  G.cam.add(SH.kcVmGroup);
  G.scene.add(G.cam);
  G.scene.add(SH.worldGroup);

  // Lumière de muzzle flash
  SH.flashLight = new PointLight("#ffbb55", 0, 12, 1.8);
  SH.flashLight.position.set(0, 0, -0.5);
  SH.vmGroup.add(SH.flashLight);

  /* ---------- Construction de l'interface HTML (Style gravure / papier) ---------- */
  function buildUI() {
    const root = document.createElement("div");
    root.innerHTML = `
      <div id="sh-dmg-flash"></div>
      <div id="sh-scope"><div class="sc-ring"></div><div class="sc-dot"></div><div class="sc-label">×4 / OPTIQUE</div></div>
      <div id="sh-world-ui"></div>
      <div id="sh-hud">
        <div id="sh-cross">
          <div class="dot"></div>
          <div class="tick t-u"></div><div class="tick t-d"></div>
          <div class="tick t-l"></div><div class="tick t-r"></div>
        </div>
        <div id="sh-charge-wrap"><div id="sh-charge-fill"></div></div>
        <div id="sh-hit"><span></span><span></span><span></span><span></span></div>
        <div id="sh-dmg-arc"></div>

        <div id="sh-boss"><small>L'Entité — La Porteuse</small><div class="track"><div class="fill" id="sh-boss-fill"></div></div></div>

        <div id="sh-round-pill">
          <span class="rp-round" id="sh-rp-round">MANCHE 1</span>
          <span class="rp-sep"></span>
          <span class="rp-time" id="sh-rp-time">01:00</span>
        </div>

        <div id="sh-feed"></div>
        <div id="sh-banner"><small id="sh-banner-sub">VAGUE</small><h2 id="sh-banner-title">VAGUE 1</h2></div>

        <div id="sh-stats">
          <div class="sh-stat wave"><small>Vague</small><strong id="sh-st-wave">1</strong></div>
          <div class="sh-stat"><small>Éliminations</small><strong id="sh-st-kills">0</strong></div>
          <div class="sh-stat"><small>Score</small><strong id="sh-st-score">0</strong></div>
        </div>

        <div id="sh-vitals">
          <div class="vt-emblem" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5C7.6 2.5 4.5 5.6 4.5 9.8c0 2.7 1.2 4.9 3 6.2v2.4c0 .9.7 1.6 1.6 1.6h5.8c.9 0 1.6-.7 1.6-1.6V16c1.8-1.3 3-3.5 3-6.2 0-4.2-3.1-7.3-7.5-7.3zM9.2 12.6a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zm5.6 0a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4zm-3.6 3.9l.8-1.7.8 1.7h-1.6z"/></svg>
          </div>
          <div class="vt-bars">
            <div class="sh-bar-row"><span class="sh-bar-lbl">PV</span><div class="sh-bar-track"><div class="sh-bar-fill" id="sh-hp-fill"></div></div><span class="sh-bar-val" id="sh-hp-val">100</span></div>
            <div class="sh-bar-row ar"><span class="sh-bar-lbl">ARM</span><div class="sh-bar-track"><div class="sh-bar-fill" id="sh-ar-fill"></div></div><span class="sh-bar-val" id="sh-ar-val">50</span></div>
          </div>
          <div id="sh-xp-row"><div id="sh-xp-fill"></div></div>
          <div id="sh-lvl-tag"><span id="sh-lvl-txt">Niveau 1</span><span id="sh-rem-txt">Ennemis : 0</span></div>
        </div>

        <div id="sh-reload-bar"><div id="sh-reload-fill"></div></div>
        <div id="sh-reload-lbl">RECHARGEMENT</div>

        <div id="sh-slots"></div>

        <div id="sh-wpn">
          <div id="sh-wpn-cat">Fusil d'assaut</div>
          <div id="sh-wpn-name">Kestrel-556</div>
          <div id="sh-ammo-wrap">
            <span id="sh-stance-tag">DEBOUT</span>
            <span id="sh-fire-mode">AUTO</span>
            <span id="sh-ammo-cur">30</span>
            <span id="sh-ammo-res">/ 120</span>
          </div>
          <div id="sh-wpn-keys"><kbd>1</kbd><kbd>2</kbd> Armes · <kbd>R</kbd> Rech. · <kbd>Shift</kbd> Sprint · <kbd>C</kbd> Acc. · <kbd>Z</kbd> Allongé · <kbd>B</kbd> Équip.</div>
        </div>
      </div>

      <div id="sh-arsenal">
        <div class="ar-sheet">
          <div class="ar-head">
            <div>
              <h2>Choix de l'équipement</h2>
              <span class="ar-sub">Sélectionne exactement 2 armes dans les 5 catégories</span>
            </div>
            <span class="ar-sub" id="sh-ar-hint">Emplacement actif</span>
          </div>
          <div class="ar-slots" id="sh-ar-slots"></div>
          <div class="ar-tabs" id="sh-ar-tabs"></div>
          <div class="ar-grid" id="sh-ar-grid"></div>
          <div class="ar-foot">
            <div class="ar-combo" id="sh-ar-combo">Combo : <b>AR + SMG</b></div>
            <div class="ar-acts">
              <button type="button" class="ar-btn" id="sh-ar-cancel">Fermer</button>
              <button type="button" class="ar-btn sig" id="sh-ar-close">Déployer</button>
            </div>
          </div>
        </div>
      </div>

      <div id="sh-upgrade">
        <div class="up-sheet">
          <h2>Vague terminée !</h2>
          <p>Choisis une amélioration avant la prochaine vague.</p>
          <div class="up-cards" id="sh-up-cards"></div>
        </div>
      </div>

      <div id="sh-gameover">
        <div class="go-sheet">
          <h2>Tu es tombée</h2>
          <p>Les ombres de Valsourd ont repris la station.</p>
          <div class="go-stats">
            <div>Vague atteinte<b id="sh-go-wave">1</b></div>
            <div>Éliminations<b id="sh-go-kills">0</b></div>
            <div>Tirs à la tête<b id="sh-go-hs">0</b></div>
            <div>Score final<b id="sh-go-score">0</b></div>
          </div>
          <div class="go-acts">
            <button class="sig" id="sh-go-retry">Recommencer</button>
            <button id="sh-go-title">Écran titre</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    const q = (id) => document.getElementById(id);
    SH.els = {
      hud: q("sh-hud"), cross: q("sh-cross"), hit: q("sh-hit"), scope: q("sh-scope"),
      chargeWrap: q("sh-charge-wrap"), chargeFill: q("sh-charge-fill"),
      dmgFlash: q("sh-dmg-flash"), dmgArc: q("sh-dmg-arc"), worldUI: q("sh-world-ui"),
      boss: q("sh-boss"), bossFill: q("sh-boss-fill"),
      roundPill: q("sh-round-pill"), rpRound: q("sh-rp-round"), rpTime: q("sh-rp-time"),
      feed: q("sh-feed"), banner: q("sh-banner"), bannerSub: q("sh-banner-sub"), bannerTitle: q("sh-banner-title"),
      stWave: q("sh-st-wave"), stKills: q("sh-st-kills"), stScore: q("sh-st-score"),
      hpFill: q("sh-hp-fill"), hpVal: q("sh-hp-val"),
      arFill: q("sh-ar-fill"), arVal: q("sh-ar-val"),
      xpFill: q("sh-xp-fill"), lvlTxt: q("sh-lvl-txt"), remTxt: q("sh-rem-txt"),
      slots: q("sh-slots"),
      wpnCat: q("sh-wpn-cat"), wpnName: q("sh-wpn-name"),
      ammoCur: q("sh-ammo-cur"), ammoRes: q("sh-ammo-res"), fireMode: q("sh-fire-mode"),
      stanceTag: q("sh-stance-tag"),
      reloadBar: q("sh-reload-bar"), reloadFill: q("sh-reload-fill"), reloadLbl: q("sh-reload-lbl"),
      arsenal: q("sh-arsenal"), arSlots: q("sh-ar-slots"), arTabs: q("sh-ar-tabs"), arGrid: q("sh-ar-grid"),
      arCombo: q("sh-ar-combo"), arHint: q("sh-ar-hint"), arClose: q("sh-ar-close"), arCancel: q("sh-ar-cancel"),
      upgrade: q("sh-upgrade"), upCards: q("sh-up-cards"),
      gameover: q("sh-gameover"), goWave: q("sh-go-wave"), goKills: q("sh-go-kills"),
      goHs: q("sh-go-hs"), goScore: q("sh-go-score"), goRetry: q("sh-go-retry"), goTitle: q("sh-go-title")
    };

    // Déplace la barre d'armes hors du stacking-context #sh-hud pour que le tactile passe TOUJOURS au-dessus !
    if (SH.els.slots) {
      document.body.appendChild(SH.els.slots);
    }
    // Bouton utilitaire Équipement (haut gauche à côté de MP et Réglages)
    const lBtn = document.createElement("button");
    lBtn.id = "sh-loadout-btn";
    lBtn.title = "Changer d'équipement (2 armes · B / Tab)";
    lBtn.setAttribute("aria-label", "Équipement");
    lBtn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16v4H4z"/><path d="M8 11v6M16 11v6M12 11v4"/><path d="M6 17h12"/></svg>`;
    lBtn.onclick = () => toggleArsenal(true, false);
    document.body.appendChild(lBtn);
    SH.els.loadoutBtn = lBtn;

    renderWeaponDock();

    // Events modals
    SH.els.arClose.onclick = () => confirmLoadout();
    SH.els.arCancel.onclick = () => toggleArsenal(false);
    SH.els.goRetry.onclick = () => restartShooter();
    SH.els.goTitle.onclick = () => { SH.els.gameover.classList.remove("on"); SH.gameOver = false; G.action("title"); };

    renderLoadoutModal();
  }

  function renderWeaponDock() {
    if (!SH.els.slots) return;
    SH.els.slots.innerHTML = [0, 1].map((slot) => {
      const w = byId(SH.loadout[slot]);
      const a = SH.ammo[w.id] || { mag: w.mag, res: w.reserve };
      const isOn = SH.activeSlot === slot;
      const svg = window.shWeaponSvg ? window.shWeaponSvg(w) : "";
      return `<button type="button" class="sh-slot${isOn ? " on" : ""}" data-slot="${slot}">
        <span class="sl-num">${slot + 1}</span>
        <span class="sl-top"><span class="sl-ammo${a.mag === 0 ? " empty" : ""}">${a.mag}/${a.res}</span></span>
        ${svg}
        <span class="sl-lbl">${w.shortName || w.name}</span>
      </button>`;
    }).join("");
    SH.els.slots.querySelectorAll(".sh-slot").forEach((el) => {
      const slot = parseInt(el.dataset.slot, 10);
      el.addEventListener("click", (ev) => { ev.stopPropagation(); switchToSlot(slot); });
      el.addEventListener("touchstart", (ev) => { ev.preventDefault(); ev.stopPropagation(); switchToSlot(slot); }, { passive: false });
    });
  }

  function renderLoadoutSlots() {
    if (!SH.els.arSlots) return;
    SH.els.arSlots.innerHTML = [0, 1].map((slot) => {
      const w = byId(SH.draftLoadout[slot]);
      const a = SH.ammo[w.id] || { mag: w.mag, res: w.reserve };
      const isOn = SH.editingSlot === slot;
      const svg = window.shWeaponSvg ? window.shWeaponSvg(w) : "";
      const role = slot === 0 ? "EMPLACEMENT 1 · PRINCIPAL" : "EMPLACEMENT 2 · SECONDAIRE";
      return `<button type="button" class="ar-slot-pick${isOn ? " on" : ""}" data-pick="${slot}">
        <span class="sp-num">${slot + 1}</span>
        ${svg}
        <span class="sp-info">
          <div class="sp-tag">${role}</div>
          <div class="sp-name">${w.name}</div>
        </span>
        <span class="sp-ammo">${SH.spawnFresh ? `${w.mag}/${w.reserve}` : `${a.mag}/${a.res}`}</span>
      </button>`;
    }).join("");
    SH.els.arSlots.querySelectorAll("[data-pick]").forEach((btn) => {
      btn.onclick = () => {
        SH.editingSlot = parseInt(btn.dataset.pick, 10);
        const curW = byId(SH.draftLoadout[SH.editingSlot]);
        if (curW?.cat) SH.arsenalCat = curW.cat;
        renderLoadoutModal();
      };
    });
    if (SH.els.arCombo) {
      const w0 = byId(SH.draftLoadout[0]);
      const w1 = byId(SH.draftLoadout[1]);
      const c0 = categories.find(c => c.id === w0.cat)?.short || w0.cat;
      const c1 = categories.find(c => c.id === w1.cat)?.short || w1.cat;
      SH.els.arCombo.innerHTML = `Équipement : <b>${w0.name}</b> (${c0}) + <b>${w1.name}</b> (${c1})`;
    }
    if (SH.els.arHint) {
      SH.els.arHint.textContent = `Sélection : Emplacement ${SH.editingSlot + 1}`;
    }
  }

  function renderArsenalTabs() {
    SH.els.arTabs.innerHTML = categories.map(c =>
      `<button type="button" class="ar-tab${SH.arsenalCat === c.id ? " on" : ""}" data-tab="${c.id}">${c.short}</button>`
    ).join("");
    SH.els.arTabs.querySelectorAll(".ar-tab").forEach(btn => {
      btn.onclick = () => { SH.arsenalCat = btn.dataset.tab; renderArsenalTabs(); renderArsenalGrid(); };
    });
  }

  function renderArsenalGrid() {
    const list = weapons.filter(w => w.cat === SH.arsenalCat);
    SH.els.arGrid.innerHTML = list.map(w => {
      const inSlot1 = SH.draftLoadout[0] === w.id;
      const inSlot2 = SH.draftLoadout[1] === w.id;
      const totalDmg = w.dmg * (w.pellets > 1 ? w.pellets : 1);
      const dmgPct = clamp((totalDmg / 110) * 100, 12, 100);
      const rofPct = clamp((w.rpm / 960) * 100, 8, 100);
      const accPct = clamp((1 - w.spreadAds / 0.07) * 100, 18, 100);
      const rngPct = clamp((w.range / 240) * 100, 12, 100);
      const mobPct = clamp(((w.moveMult - 0.78) / 0.34) * 100, 20, 100);
      const dmgTxt = w.pellets > 1 ? `${w.dmg}×${w.pellets}` : `${w.dmg}`;
      const badge = inSlot1 ? `<span class="c-badge">Empl. 1</span>` : inSlot2 ? `<span class="c-badge">Empl. 2</span>` : "";
      return `<button type="button" class="ar-card${inSlot1 ? " eq1" : inSlot2 ? " eq2" : ""}" data-wid="${w.id}">
        ${badge}
        <div class="c-cat">${w.catLabel} · ${w.mode === "auto" ? "AUTO" : "SEMI"}</div>
        <div class="c-sil">${window.shWeaponSvg ? window.shWeaponSvg(w) : ""}</div>
        <div class="c-name">${w.name}</div>
        <div class="c-desc">${w.desc || ""}</div>
        <div class="c-meta">Dég. ${dmgTxt} · ${w.rpm} CPM · ${w.mag}/${w.reserve} · Rech. ${w.reload.toFixed(1)}s</div>
        <div class="st-row"><span>Dégâts</span><div class="st-track"><div class="st-fill" style="width:${dmgPct}%"></div></div></div>
        <div class="st-row"><span>Cadence</span><div class="st-track"><div class="st-fill" style="width:${rofPct}%"></div></div></div>
        <div class="st-row"><span>Précision</span><div class="st-track"><div class="st-fill" style="width:${accPct}%"></div></div></div>
        <div class="st-row"><span>Portée</span><div class="st-track"><div class="st-fill" style="width:${rngPct}%"></div></div></div>
        <div class="st-row"><span>Mobilité</span><div class="st-track"><div class="st-fill" style="width:${mobPct}%"></div></div></div>
      </button>`;
    }).join("");
    SH.els.arGrid.querySelectorAll(".ar-card").forEach(card => {
      card.onclick = () => {
        const wid = card.dataset.wid;
        const other = SH.editingSlot === 0 ? 1 : 0;
        if (SH.draftLoadout[other] === wid) {
          // Échange proprement les 2 emplacements si on choisit déjà l'arme de l'autre slot
          SH.draftLoadout[other] = SH.draftLoadout[SH.editingSlot];
        }
        SH.draftLoadout[SH.editingSlot] = wid;
        audio.click(0, 0.2, 1300);
        renderLoadoutModal();
      };
    });
  }

  function renderLoadoutModal() {
    renderLoadoutSlots();
    renderArsenalTabs();
    renderArsenalGrid();
    if (SH.els.arClose) SH.els.arClose.textContent = SH.loadoutFromSpawn ? "Déployer" : "Valider l'équipement";
    if (SH.els.arCancel) SH.els.arCancel.style.display = SH.loadoutFromSpawn ? "none" : "inline-block";
  }

  function confirmLoadout() {
    SH.loadout = [...SH.draftLoadout];
    try { localStorage.setItem("porteuse.loadout.v1", JSON.stringify(SH.loadout)); } catch {}
    if (SH.spawnFresh) {
      for (const wid of SH.loadout) {
        const w = byId(wid);
        SH.ammo[wid] = { mag: w.mag, res: w.reserve };
      }
      SH.spawnFresh = false;
    }
    SH.activeSlot = 0;
    equipWeapon(idxById(SH.loadout[0]), false);
    renderWeaponDock();
    SH.mp?.sendLoadout?.(SH.loadout, 0);
    SH.loadoutFromSpawn = false;
    SH.arsenalOpen = false;
    SH.els.arsenal.classList.remove("on");
    G.mode = "play";
    if (SH.device === "pc") G.lock?.();
    audio.swapWeapon?.();
    updateHUD();
  }

  function toggleArsenal(open, fromSpawn = false) {
    if (SH.gameOver || SH.upgradeOpen) return;
    SH.arsenalOpen = open ?? !SH.arsenalOpen;
    if (SH.arsenalOpen) {
      SH.loadoutFromSpawn = !!fromSpawn;
      SH.draftLoadout = [...SH.loadout];
      SH.editingSlot = 0;
      SH.arsenalCat = byId(SH.draftLoadout[0])?.cat || "ar";
      SH.shooting = false;
      SH.ads = false;
      SH.sprint = false;
      SH.sprintHeld = false;
      G.mode = "note";
      document.exitPointerLock?.();
      renderLoadoutModal();
      SH.els.arsenal.classList.add("on");
    } else {
      if (SH.loadoutFromSpawn) return confirmLoadout();
      SH.els.arsenal.classList.remove("on");
      G.mode = "play";
      if (SH.device === "pc") G.lock?.();
    }
  }

  /* ---------- Gestion des armes & viewmodel ---------- */
  function curWeapon() { return weapons[SH.curIdx]; }
  function curAmmo() { return SH.ammo[curWeapon().id] || (SH.ammo[curWeapon().id] = { mag: curWeapon().mag, res: curWeapon().reserve }); }

  function switchToSlot(slot) {
    slot = slot === 1 ? 1 : 0;
    const wid = SH.loadout[slot];
    if (!wid) return;
    if (slot === SH.activeSlot && curWeapon().id === wid) return;
    SH.activeSlot = slot;
    equipWeapon(idxById(wid), true);
  }

  function swapSlot() {
    switchToSlot(SH.activeSlot === 0 ? 1 : 0);
  }

  function syncFromServer(m) {
    if (!m) return;
    const nextLoadout = Array.isArray(m.loadout) && m.loadout.length === 2 ? m.loadout : (Array.isArray(m.slots) && m.slots.length === 2 ? m.slots : null);
    if (nextLoadout) {
      SH.loadout = [...nextLoadout];
    }
    if (m.ammo && typeof m.ammo === "object") {
      for (const [wid, st] of Object.entries(m.ammo)) {
        if (st && Number.isFinite(st.mag) && Number.isFinite(st.res)) {
          SH.ammo[wid] = { mag: st.mag, res: st.res };
        }
      }
    } else if (m.wpnId && Number.isFinite(m.mag) && Number.isFinite(m.res)) {
      SH.ammo[m.wpnId] = { mag: m.mag, res: m.res };
    }
    if (m.activeSlot !== undefined && (m.activeSlot === 0 || m.activeSlot === 1)) {
      SH.activeSlot = m.activeSlot;
    }
    if (m.wpnId && curWeapon().id !== m.wpnId && !SH.reloading) {
      equipWeapon(idxById(m.wpnId), false);
    }
    renderWeaponDock();
    updateHUD();
  }

  function setStance(mode) {
    if (mode === "prone") {
      SH.prone = true;
      SH.sprint = false;
      SH.sprintHeld = false;
      G.crouchT = false;
    } else if (mode === "crouch") {
      SH.prone = false;
      SH.sprint = false;
      SH.sprintHeld = false;
      G.crouchT = true;
    } else {
      SH.prone = false;
      G.crouchT = false;
    }
    updateHUD();
  }
  function toggleCrouch() { setStance((G.crouchT && !SH.prone) ? "stand" : "crouch"); }
  function toggleProne() { setStance(SH.prone ? "stand" : "prone"); }
  function toggleSprint() {
    if (SH.prone || G.crouchT) setStance("stand");
    SH.sprint = !SH.sprint;
    if (SH.sprint) SH.ads = false;
    updateHUD();
  }

  function equipWeapon(idx, sendNet = false) {
    idx = (idx + weapons.length) % weapons.length;
    SH.curIdx = idx;
    SH.reloading = false;
    SH.reloadT = 0;
    SH.burstLeft = 0;
    SH.charging = false; SH.chargeT = 0;
    audio.updateCharge?.(0);
    const w = curWeapon();
    SH.switchDur = w.switchTime || 0.30;
    SH.switchT = SH.switchDur;
    SH.fireCd = Math.max(0.14, SH.switchDur * 0.8);
    SH.ads = false;
    SH.autoAdsHoldT = 0;
    if (SH.curModel) {
      SH.vmGroup.remove(SH.curModel);
      SH.curModel = null;
    }
    SH.flashLight.color.set(w.theme || "#f0b429");
    if (SH.modelCache[w.id]) {
      SH.curModel = SH.modelCache[w.id];
      SH.vmGroup.add(SH.curModel);
    } else {
      const ph = window.shBuildWeaponModel(LP, w);
      SH.curModel = ph;
      SH.vmGroup.add(ph);
      if (!w.glb) SH.modelCache[w.id] = ph;
      if (w.glb && window.shLoadWeaponGLB) {
        window.shLoadWeaponGLB(LP, w).then((mdl) => {
          SH.modelCache[w.id] = mdl;
          if (curWeapon().id === w.id) {
            if (SH.curModel) SH.vmGroup.remove(SH.curModel);
            SH.curModel = mdl;
            SH.vmGroup.add(mdl);
          }
        }).catch((err) => console.error(`Erreur chargement ${w.glb}:`, err));
      }
    }
    if (sendNet) SH.mp?.sendSwitch?.(SH.activeSlot);
    const scLbl = SH.els.scope?.querySelector(".sc-label");
    if (scLbl && w.scope) scLbl.textContent = w.id === "faucon" ? "×6 / OPTIQUE .50" : "×4 / OPTIQUE .338";
    audio.swapWeapon ? audio.swapWeapon() : audio.click(0, 0.25, 1100);
    renderWeaponDock();
    updateHUD();
    if (curAmmo().mag === 0 && curAmmo().res > 0) startReload();
  }

  function startReload() {
    const w = curWeapon(), a = curAmmo();
    if (SH.reloading || a.mag >= w.mag || a.res <= 0) return;
    SH.reloading = true;
    SH.ads = false;
    SH.reloadDur = w.reload / SH.reloadMult;
    SH.reloadT = SH.reloadDur;
    SH.burstLeft = 0;
    audio.reload(SH.reloadDur);
    SH.mp?.sendReload?.();
  }

  function finishReload() {
    const w = curWeapon(), a = curAmmo();
    const need = w.mag - a.mag;
    const take = Math.min(need, a.res);
    a.mag += take;
    a.res -= take;
    SH.reloading = false;
    SH.reloadT = 0;
    updateHUD();
  }

  /* ---------- Pool de traceurs (ZÉRO allocation / dispose en combat !) ---------- */
  const tracerPool = [];
  function getTracerFromPool(color) {
    let slot = tracerPool.find(x => !x.active);
    if (!slot) {
      if (tracerPool.length < 28) {
        const mesh = new Mesh(new LP.BoxGeo(1, 1, 1), new LP.BasicMat({ color: "#ffffff" }));
        mesh.castShadow = false;
        mesh.frustumCulled = false;
        mesh.visible = false;
        SH.worldGroup.add(mesh);
        slot = { mesh, active: false, life: 0, max: 0.085, w: 0.02 };
        tracerPool.push(slot);
      } else {
        slot = tracerPool[0];
      }
    }
    slot.mesh.material.color.set(color);
    slot.active = true;
    slot.mesh.visible = true;
    return slot;
  }

  function spawnTracer(from, to, color, width = 0.025) {
    const dir = to.clone().sub(from);
    const len = Math.max(0.2, dir.length());
    const slot = getTracerFromPool(color);
    slot.mesh.position.copy(from).addScaledVector(dir, 0.5);
    slot.mesh.scale.set(width * 2, width * 2, len);
    slot.mesh.lookAt(to);
    slot.w = width * 2;
    slot.life = 0.085;
    slot.max = 0.085;
    slot.len = len;
  }

  function spawnDmgNumber(pos, val, hs = false) {
    const el = document.createElement("div");
    el.className = "sh-dmg-num" + (hs ? " hs" : "");
    el.textContent = hs ? `${Math.round(val)}!` : Math.round(val);
    SH.els.worldUI.appendChild(el);
    SH.dmgNums.push({ el, pos: pos.clone(), vy: 1.8, life: 0.72, max: 0.72 });
  }

  function addFeed(txt, hs = false) {
    const el = document.createElement("div");
    el.className = "sh-fk" + (hs ? " hs" : "");
    el.textContent = txt;
    SH.els.feed.prepend(el);
    while (SH.els.feed.children.length > 4) SH.els.feed.lastChild.remove();
    setTimeout(() => el.remove(), 3400);
  }

  function showBanner(sub, title, dur = 2.6) {
    SH.els.bannerSub.textContent = sub;
    SH.els.bannerTitle.textContent = title;
    SH.els.banner.classList.add("on");
    SH.bannerT = dur;
  }

  function triggerHitmarker(hs, kill) {
    SH.hitT = 0.16;
    const h = SH.els.hit;
    h.classList.add("on");
    h.classList.toggle("hs", !!hs);
    h.classList.toggle("kill", !!kill);
    SH.els.cross.classList.add("hit");
  }

  /* ---------- Raycast & Tir ---------- */
  function raySphereHit(ro, rd, center, radius, maxDist) {
    const ocx = ro.x - center.x, ocy = ro.y - center.y, ocz = ro.z - center.z;
    const b = ocx * rd.x + ocy * rd.y + ocz * rd.z;
    const c = ocx * ocx + ocy * ocy + ocz * ocz - radius * radius;
    const disc = b * b - c;
    if (disc < 0) return -1;
    const t = -b - Math.sqrt(disc);
    if (t > 0.1 && t < maxDist) return t;
    return -1;
  }

  function raycastWorld(ro, rd, maxDist) {
    const step = 0.45;
    let dHit = maxDist;
    let hitType = null;
    for (let t = 0.6; t < maxDist; t += step) {
      const px = ro.x + rd.x * t;
      const py = ro.y + rd.y * t;
      const pz = ro.z + rd.z * t;
      const gy = G.ground(px, pz, py);
      if (py <= gy) {
        dHit = t;
        hitType = G.L?.water?.(px, pz) ? "water" : "ground";
        break;
      }
      if (G.solid(px, pz, 0.06, py - 0.05, py + 0.05)) {
        dHit = t;
        hitType = "wall";
        break;
      }
    }
    return { dist: dHit, type: hitType };
  }

  function getMuzzleWorld() {
    const m = SH.curModel?.userData?.muzzle || [0, 0, -0.4];
    const p = V(m[0], m[1], m[2]);
    if (SH.curModel) return p.applyMatrix4(SH.curModel.matrixWorld);
    return G.cam.position.clone().addScaledVector(G.cam.getWorldDirection(V(0, 0, 0)), 0.6);
  }

  function fireShot(chargeMult = 0) {
    if (SH.mpDead || SH.switchT > 0.06) return;
    const w = curWeapon(), a = curAmmo();
    if (SH.reloading || (chargeMult === 0 && SH.fireCd > 0)) return;
    if (a.mag <= 0) {
      audio.empty();
      startReload();
      return;
    }
    const stanceRec = SH.prone ? 0.66 : G.crouchT ? 0.82 : 1.0;
    a.mag = Math.max(0, a.mag - 1);
    SH.fireCd = (60 / w.rpm) / SH.rofMult;
    audio.shot(w);
    SH.fun?.onShot?.();

    // Déclenche l'auto-visée douce (un peu) lors du tir au jugé — pour TOUTES les armes à feu
    if (w.mode !== "axe" && !SH.ads) {
      SH.autoAdsHoldT = w.mode === "auto" ? 0.28 : 0.62;
    }

    // Déclenche l'animation de tir UNIQUE de chaque arme (Pompe = gros recul + rack !)
    SH.sprint = false;
    SH.shotAnimT = w.id === "pompe" ? 0.62 : w.cat === "sniper" ? 0.50 : w.cat === "shotgun" ? 0.30 : w.cat === "lmg" ? 0.09 : w.cat === "smg" ? 0.075 : 0.11;
    if (w.id === "pompe") setTimeout(() => audio.click?.(0, 0.28, 360), 220);
    SH.shotAnimDur = SH.shotAnimT;
    SH.telAlt *= -1;
    const pcEase = SH.mobile?.isTouch ? 1.0 : 0.78;
    SH.kickZ = Math.min(0.28, SH.kickZ + w.kickZ * pcEase * stanceRec);
    SH.kickRot = Math.min(0.4, SH.kickRot + w.kickRot * pcEase * stanceRec);
    const adsScale = SH.ads ? 0.52 : 1.0;
    SH.recoilP += w.recoilPitch * adsScale * pcEase * stanceRec;
    SH.recoilY += (Math.random() - 0.5) * 2 * w.recoilYaw * adsScale * pcEase * stanceRec;
    SH.spreadDyn = Math.min(0.065, SH.spreadDyn + w.spreadHip * 0.34 * pcEase * stanceRec);
    G.secoue = Math.max(G.secoue || 0, Math.min(1.3, w.kickRot * 2.2 * stanceRec) * (G.opt.fx || 1));

    SH.flashT = w.cat === "sniper" ? 0.08 : 0.045;
    if (SH.curModel?.userData?.flash) {
      const f = SH.curModel.userData.flash;
      f.visible = true;
      f.rotation.z = Math.random() * Math.PI;
      f.scale.setScalar((0.8 + Math.random() * 0.5) * (w.cat === "sniper" ? 1.35 : 1));
    }
    SH.flashLight.intensity = w.cat === "sniper" ? 6.5 : 4.2;

    // Alert enemy AI to gunshot
    for (const e of SH.enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - G.p.x, e.z - G.p.z) < 42) {
        e.alerted = true;
        e.lastKnown = { x: G.p.x, z: G.p.z };
      }
    }

    // Raycast per pellet
    const ro = G.cam.position.clone();
    const baseDir = G.cam.getWorldDirection(V(0, 0, 0)).normalize();
    const right = V(1, 0, 0).applyQuaternion(G.cam.quaternion).normalize();
    const up = V(0, 1, 0).applyQuaternion(G.cam.quaternion).normalize();
    const muzzlePos = getMuzzleWorld();
    let anyHit = false, anyHs = false, anyKill = false;

    // En mode multijoueur : envoi fire + hit autoritaire (shotId validé serveur)
    const shotId = `${SH.mp?.myId || "l"}_${++SH._shotSeq || (SH._shotSeq = 1)}`;
    const spread = ((w.spreadHip + (w.spreadAds - w.spreadHip) * SH.adsK) + SH.spreadDyn * (1 - 0.72 * SH.adsK)) * (SH.prone ? 0.66 : G.crouchT ? 0.82 : 1.0);
    SH.sprint = false;

    for (let i = 0; i < w.pellets; i++) {
      const sx = (Math.random() - 0.5) * 2 * spread;
      const sy = (Math.random() - 0.5) * 2 * spread;
      const rd = baseDir.clone().addScaledVector(right, sx).addScaledVector(up, sy).normalize();

      const dHit = SH.destr ? SH.destr.impact(ro, rd, w.range, w, chargeMult) : null;
      let bestDist = dHit ? dHit.dist : w.range;
      let worldType = dHit ? null : raycastWorld(ro, rd, w.range).type;
      if (!dHit && worldType) {
        bestDist = raycastWorld(ro, rd, w.range).dist;
      }

      if (SH.mp) {
        const pvpHit = SH.mp.checkPvpHit(ro, rd, bestDist, w.dmg, w, chargeMult, i === 0, shotId);
        if (pvpHit) anyHit = true;
        if (dHit && i === 0) SH.mp.broadcastDestr(ro, rd, SH.curIdx, chargeMult);
      }

      const hitPos = ro.clone().addScaledVector(rd, bestDist);
      if (i < 4 || w.pellets === 1) {
        spawnTracer(muzzlePos, hitPos, w.tracer, w.cat === "sniper" ? 0.038 : w.cat === "lmg" ? 0.026 : 0.020);
      }

      if (dHit) {
        anyHit = true;
      } else if (worldType === "water") {
        G.eff?.onde(hitPos.x, hitPos.z, 0.4);
        G.eff?.jet(6, 2, hitPos.x, hitPos.y + 0.05, hitPos.z, { v: [0, 2.2, 0], a: 1.1, s: 0.04, vie: 0.45, g: 9, c: "#cfe0e4" });
      }
    }

    if (anyHit) {
      triggerHitmarker(anyHs, anyKill);
    }

    if (a.mag === 0 && a.res > 0) {
      startReload();
    }
    updateHUD();
  }

  /* ---------- Ennemis : 4 archétypes + Boss gravés ---------- */
  const ENEMY_TYPES = {
    scout: {
      name: "Rôdeur", hp: 55, speed: 4.5, dmg: 8, range: 16, rof: 1.4,
      headY: 1.6, headR: 0.24, bodyY1: 1.15, bodyY2: 0.68, bodyR: 0.36,
      xp: 25, score: 100, color: "#2d3b38", eye: "#ff9b4a", scale: 0.95
    },
    soldier: {
      name: "Sentinelle", hp: 95, speed: 3.1, dmg: 12, range: 26, rof: 1.8,
      headY: 1.68, headR: 0.25, bodyY1: 1.2, bodyY2: 0.72, bodyR: 0.4,
      xp: 40, score: 160, color: "#252f33", eye: "#ff4422", scale: 1.02
    },
    sniper: {
      name: "Tireur", hp: 70, speed: 2.6, dmg: 26, range: 48, rof: 3.2,
      headY: 1.72, headR: 0.24, bodyY1: 1.22, bodyY2: 0.72, bodyR: 0.36,
      xp: 55, score: 220, color: "#3d2f2b", eye: "#ff2211", scale: 1.05
    },
    heavy: {
      name: "Porteur Lourd", hp: 220, speed: 2.1, dmg: 18, range: 20, rof: 2.2,
      headY: 2.05, headR: 0.32, bodyY1: 1.45, bodyY2: 0.85, bodyR: 0.56,
      xp: 85, score: 350, color: "#1f2424", eye: "#ffd060", scale: 1.25
    },
    boss: {
      name: "L'Entité", hp: 750, speed: 2.9, dmg: 22, range: 32, rof: 1.7,
      headY: 3.0, headR: 0.45, bodyY1: 2.1, bodyY2: 1.15, bodyR: 0.78,
      xp: 260, score: 1200, color: "#161d1c", eye: "#ff3b1f", scale: 1.75
    }
  };

  function buildEnemyMesh(typeKey, def) {
    const g = new Group();
    const body = ee((b) => {
      const c = def.color;
      // Jambes
      b.box(-0.16, 0.38, 0, 0.17, 0.76, 0.2, d.cloth, c, { bev: 0.03 });
      b.box(0.16, 0.38, 0, 0.17, 0.76, 0.2, d.cloth, c, { bev: 0.03 });
      // Torse / manteau gravé
      b.box(0, 1.1, 0, typeKey === "heavy" || typeKey === "boss" ? 0.72 : 0.48, 0.72, 0.34, d.cloth, c, { bev: 0.04 });
      // Épaules / col
      b.box(0, 1.42, 0, typeKey === "heavy" || typeKey === "boss" ? 0.86 : 0.62, 0.14, 0.36, d.wood, "#403832", { bev: 0.03 });
      // Tête
      b.ball(0, 1.68, 0, 0.2, d.skin, typeKey === "boss" ? "#d8d0c0" : "#b8ae9c", { seg: 10, seg2: 8 });
      // Yeux lumineux
      b.ball(-0.07, 1.7, 0.16, 0.038, d.plain, def.eye, { em: 3.5, seg: 6, seg2: 4 });
      b.ball(0.07, 1.7, 0.16, 0.038, d.plain, def.eye, { em: 3.5, seg: 6, seg2: 4 });
      // Arme ennemie (fusil simple)
      b.box(0.32, 1.15, 0.28, 0.07, 0.09, 0.62, d.metal, "#2c3130");
      if (typeKey === "heavy" || typeKey === "boss") {
        // Lanterne / cœur incandescent sur le torse
        b.ball(0, 1.18, 0.22, 0.11, d.plain, "#ffaa44", { em: 2.8, seg: 8, seg2: 6 });
      }
      if (typeKey === "boss") {
        // Cornes / couronne gravée de l'Entité
        b.box(-0.22, 1.98, 0, 0.06, 0.38, 0.06, d.wood, "#1e1a18", { rz: 0.32 });
        b.box(0.22, 1.98, 0, 0.06, 0.38, 0.06, d.wood, "#1e1a18", { rz: -0.32 });
      }
    });
    body.scale.setScalar(def.scale);
    body.castShadow = true;
    g.add(body);
    return g;
  }

  function findSpawnPos(minDist = 14, maxDist = 28) {
    for (let i = 0; i < 24; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = minDist + Math.random() * (maxDist - minDist);
      const x = G.p.x + Math.cos(ang) * dist;
      const z = G.p.z + Math.sin(ang) * dist;
      const y = G.ground(x, z, G.p.y);
      if (!G.L?.blocked?.(x, z) && !G.solid(x, z, 0.6, y + 0.4, y + 1.8)) {
        return { x, y, z };
      }
    }
    const ang = Math.random() * Math.PI * 2;
    const x = G.p.x + Math.cos(ang) * 16;
    const z = G.p.z + Math.sin(ang) * 16;
    return { x, y: G.ground(x, z, G.p.y), z };
  }

  function spawnEnemy(typeKey) {
    // Tous les ennemis sont supprimés
    return;
  }
  function _disabledSpawnEnemy(typeKey) {
    const def = ENEMY_TYPES[typeKey] || ENEMY_TYPES.soldier;
    const scale = 1 + (SH.wave - 1) * 0.14;
    const pos = findSpawnPos(typeKey === "sniper" ? 20 : 12, typeKey === "sniper" ? 34 : 26);
    const mesh = buildEnemyMesh(typeKey, def);
    mesh.position.set(pos.x, pos.y, pos.z);
    SH.worldGroup.add(mesh);

    const barEl = document.createElement("div");
    barEl.className = "sh-ebar" + (typeKey === "boss" ? " boss" : "");
    barEl.innerHTML = `<i></i>`;
    SH.els.worldUI.appendChild(barEl);

    SH.enemies.push({
      type: typeKey, name: def.name, mesh, barEl, barFill: barEl.querySelector("i"),
      x: pos.x, y: pos.y, z: pos.z, yaw: 0,
      hp: Math.round(def.hp * scale), maxHp: Math.round(def.hp * scale),
      speed: def.speed, dmg: Math.round(def.dmg * (1 + (SH.wave - 1) * 0.08)),
      range: def.range, rof: def.rof, cd: 0.8 + Math.random() * 1.2,
      headY: def.headY, headR: def.headR, bodyY1: def.bodyY1, bodyY2: def.bodyY2, bodyR: def.bodyR,
      xp: def.xp, score: def.score,
      alerted: true, lastKnown: { x: G.p.x, z: G.p.z },
      state: "chase", stateT: 1 + Math.random() * 2,
      strafeDir: Math.random() < 0.5 ? -1 : 1,
      coverPos: null, dead: false, deathT: 0, telegraph: 0, hitFlash: 0
    });
  }

  function findCoverPoint(e) {
    const cols = G.L?.colliders || [];
    let best = null, bestD = 999;
    for (const c of cols) {
      const dist = Math.hypot(c.x - e.x, c.z - e.z);
      if (dist > 14 || dist < 1.5) continue;
      const awayX = c.x - G.p.x, awayZ = c.z - G.p.z;
      const len = Math.hypot(awayX, awayZ) || 1;
      const rad = (c.r ?? c.R ?? 1) + 0.9;
      const cx = c.x + (awayX / len) * rad;
      const cz = c.z + (awayZ / len) * rad;
      if (G.solid(cx, cz, 0.4, e.y + 0.4, e.y + 1.4)) continue;
      if (dist < bestD) { bestD = dist; best = { x: cx, z: cz }; }
    }
    return best;
  }

  function damageEnemy(e, dmg, isHead, hitPos, wpnName) {
    if (e.dead) return false;
    e.hp -= dmg;
    e.alerted = true;
    e.hitFlash = 0.12;
    spawnDmgNumber(hitPos, dmg, isHead);
    G.eff?.jet(isHead ? 10 : 6, 1, hitPos.x, hitPos.y, hitPos.z, { v: [0, 1.8, 0], a: 2.8, s: 0.055, vie: 0.35, g: 8, c: isHead ? "#ff3b1f" : "#ffaa55" });
    G.eff?.jet(4, 0, hitPos.x, hitPos.y, hitPos.z, { v: [0, 1.0, 0], a: 1.2, s: 0.12, vie: 0.5, g: 2, c: "#181d1d" });

    // Se met à couvert quand blessé (Sentinelle / Tireur)
    if (e.hp > 0 && e.hp < e.maxHp * 0.45 && (e.type === "soldier" || e.type === "sniper") && !e.coverPos) {
      e.coverPos = findCoverPoint(e);
      if (e.coverPos) { e.state = "cover"; e.stateT = 2.8; }
    }

    if (e.hp <= 0) {
      killEnemy(e, isHead, wpnName);
      return true;
    }
    return false;
  }

  function killEnemy(e, isHead, wpnName) {
    e.dead = true;
    e.hp = 0;
    e.deathT = 0.65;
    e.barEl.remove();
    SH.kills++;
    if (isHead) SH.headshots++;
    const bonus = isHead ? 1.5 : 1;
    SH.score += Math.round(e.score * bonus);
    gainXP(Math.round(e.xp * bonus));
    addFeed(`${wpnName} ${isHead ? "◎" : "▸"} ${e.name}${isHead ? " (TÊTE)" : ""}`, isHead);

    G.eff?.jet(18, 0, e.x, e.y + 1.1, e.z, { v: [0, 2.2, 0], a: 2.4, s: 0.22, vie: 0.9, g: 2, c: "#18201f" });
    G.eff?.jet(10, 1, e.x, e.y + 1.2, e.z, { v: [0, 2.6, 0], a: 3.0, s: 0.08, vie: 0.5, g: 6, c: "#ff5a36" });

    // Chance de loot (Soin ou Munitions)
    if (Math.random() < (e.type === "boss" ? 1 : 0.42)) {
      spawnCrate(e.x, e.y, e.z, Math.random() < 0.5 ? "med" : "ammo");
    }
    updateHUD();
  }

  function gainXP(amount) {
    SH.xp += amount;
    while (SH.xp >= SH.xpNext) {
      SH.xp -= SH.xpNext;
      SH.level++;
      SH.xpNext = Math.round(SH.xpNext * 1.32);
      SH.maxHp += 10;
      SH.hp = Math.min(SH.maxHp, SH.hp + 25);
      SH.dmgMult *= 1.05;
      audio.levelUp();
      G.ui?.toast?.("Niveau supérieur !", `Niveau ${SH.level} — +10 PV Max & +5% Dégâts`);
    }
  }

  /* ---------- Caisses de ravitaillement (Soin / Munitions) ---------- */
  function spawnCrate(x, y, z, kind) {
    const col = kind === "med" ? "#ff3b1f" : "#e3b04b";
    const mesh = ee((b) => {
      b.box(0, 0.22, 0, 0.5, 0.36, 0.5, d.wood, kind === "med" ? "#f0e7d0" : "#5a4d3c", { bev: 0.04 });
      b.box(0, 0.42, 0, 0.22, 0.08, 0.06, d.plain, col, { em: 1.8 });
      b.box(0, 0.42, 0, 0.06, 0.08, 0.22, d.plain, col, { em: 1.8 });
    });
    mesh.position.set(x, y, z);
    SH.worldGroup.add(mesh);
    SH.crates.push({ kind, mesh, x, y, z, t: 0, life: 28 });
  }

  /* ---------- Projectiles ennemis ---------- */
  function fireEnemyProjectile(e, dmg) {
    const from = V(e.x, e.y + (e.type === "boss" ? 1.9 : 1.3), e.z);
    const target = V(G.p.x, G.p.y + 1.15, G.p.z);
    const dir = target.sub(from).normalize();
    // Légère imprécision selon le type
    const acc = e.type === "sniper" ? 0.015 : e.type === "scout" ? 0.09 : 0.055;
    dir.x += (Math.random() - 0.5) * acc;
    dir.y += (Math.random() - 0.5) * acc;
    dir.z += (Math.random() - 0.5) * acc;
    dir.normalize();

    const mesh = ee((b) => {
      b.ball(0, 0, 0, 0.09, d.plain, e.type === "boss" ? "#ff3b1f" : "#ff9b4a", { em: 4.0, seg: 6, seg2: 4 });
      b.box(0, 0, 0.28, 0.06, 0.06, 0.56, d.plain, e.type === "boss" ? "#ff6633" : "#ffcc77", { em: 3.0, flat: 1, bev: 0 });
    });
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    mesh.castShadow = false;
    SH.worldGroup.add(mesh);

    const speed = e.type === "sniper" ? 38 : e.type === "boss" ? 20 : 24;
    SH.enemyProjs.push({ mesh, pos: from, vel: dir.multiplyScalar(speed), dmg, life: 3.2, fromX: e.x, fromZ: e.z });
    audio.enemyShot(Math.hypot(e.x - G.p.x, e.z - G.p.z));
  }

  function hurtPlayer(dmg, fromX, fromZ) {
    if (SH.gameOver || !SH.active) return;
    let rem = dmg;
    if (SH.armor > 0) {
      const absorb = Math.min(SH.armor, rem * 0.6);
      SH.armor = Math.max(0, SH.armor - absorb);
      rem -= absorb;
    }
    SH.hp = Math.max(0, SH.hp - rem);
    SH.dmgFlashT = 0.28;
    SH.dmgArcT = 0.9;
    SH.dmgArcAngle = Math.atan2(fromX - G.p.x, fromZ - G.p.z) - G.yaw;
    G.secoue = Math.max(G.secoue || 0, 0.45 * (G.opt.fx || 1));
    audio.playerHurt();

    if (SH.hp <= 0) {
      triggerGameOver();
    }
    updateHUD();
  }

  /* ---------- Vagues désactivées (mode sans ennemis) ---------- */
  function startWave(num) {
    SH.wave = num;
    SH.waveState = "idle";
    SH.toSpawn = 0;
    SH.waveTotal = 0;
    SH.spawnTimer = 0;
    clearEntities();
    SH.els.boss?.classList.remove("on");
    updateHUD();
  }

  function pickWaveEnemyType() {
    const r = Math.random();
    if (SH.wave === 1) return r < 0.55 ? "scout" : "soldier";
    if (SH.wave === 2) return r < 0.35 ? "scout" : r < 0.8 ? "soldier" : "sniper";
    return r < 0.26 ? "scout" : r < 0.58 ? "soldier" : r < 0.78 ? "sniper" : "heavy";
  }

  const UPGRADES = [
    { t: "+20% Dégâts", p: "Toutes tes armes frappent plus fort.", fn: () => { SH.dmgMult *= 1.2; } },
    { t: "+25 PV & Soin", p: "Augmente la santé max et soigne.", fn: () => { SH.maxHp += 25; SH.hp = SH.maxHp; } },
    { t: "+40 Armure", p: "Recharge et renforce ton gilet.", fn: () => { SH.maxArmor = Math.min(150, SH.maxArmor + 20); SH.armor = SH.maxArmor; } },
    { t: "+18% Cadence", p: "Tire plus vite avec tout l'arsenal.", fn: () => { SH.rofMult *= 1.18; } },
    { t: "Recharge éclair", p: "Recharge 28% plus rapidement.", fn: () => { SH.reloadMult *= 1.28; } },
    { t: "Munitions pleines", p: "Remplit toutes tes réserves à fond.", fn: () => { for (const w of weapons) SH.ammo[w.id] = { mag: w.mag, res: w.reserve }; } }
  ];

  function openWaveUpgrade() {
    SH.upgradeOpen = true;
    SH.shooting = false;
    SH.ads = false;
    G.mode = "note";
    document.exitPointerLock?.();
    const pool = [...UPGRADES].sort(() => Math.random() - 0.5).slice(0, 3);
    SH.els.upCards.innerHTML = pool.map((u, i) =>
      `<button class="up-card" data-u="${i}"><h3>${u.t}</h3><p>${u.p}</p></button>`
    ).join("");
    SH.els.upCards.querySelectorAll(".up-card").forEach((btn, i) => {
      btn.onclick = () => {
        pool[i].fn();
        audio.levelUp();
        SH.upgradeOpen = false;
        SH.els.upgrade.classList.remove("on");
        G.mode = "play";
        G.lock();
        startWave(SH.wave + 1);
      };
    });
    SH.els.upgrade.classList.add("on");
  }

  function clearEntities() {
    for (const e of SH.enemies) { SH.worldGroup.remove(e.mesh); e.barEl?.remove(); }
    for (const p of SH.enemyProjs) SH.worldGroup.remove(p.mesh);
    for (const t of SH.tracers) SH.worldGroup.remove(t.mesh);
    for (const c of SH.crates) SH.worldGroup.remove(c.mesh);
    for (const d of SH.dmgNums) d.el.remove();
    SH.enemies = []; SH.enemyProjs = []; SH.tracers = []; SH.crates = []; SH.dmgNums = [];
  }

  function triggerGameOver() {
    SH.gameOver = true;
    SH.shooting = false;
    SH.ads = false;
    G.mode = "note";
    document.exitPointerLock?.();
    SH.els.goWave.textContent = SH.wave;
    SH.els.goKills.textContent = SH.kills;
    SH.els.goHs.textContent = SH.headshots;
    SH.els.goScore.textContent = SH.score;
    SH.els.gameover.classList.add("on");
  }

  function restartShooter() {
    SH.els.gameover.classList.remove("on");
    SH.gameOver = false;
    clearEntities();
    SH.hp = SH.maxHp = 100;
    SH.armor = 50; SH.maxArmor = 100;
    SH.xp = 0; SH.xpNext = 100; SH.level = 1;
    SH.score = 0; SH.kills = 0; SH.headshots = 0;
    SH.dmgMult = SH.rofMult = SH.speedMult = SH.reloadMult = 1;
    for (const w of weapons) SH.ammo[w.id] = { mag: w.mag, res: w.reserve };
    G.mode = "play";
    G.lock();
    startWave(1);
    updateHUD();
  }

  /* ---------- Mise à jour HUD ---------- */
  function updateHUD() {
    const w = curWeapon(), a = curAmmo();
    SH.els.wpnCat.textContent = w.catLabel;
    SH.els.wpnCat.style.color = w.theme || "#f0b429";
    SH.els.wpnName.textContent = w.name;
    SH.els.ammoCur.textContent = a.mag;
    SH.els.ammoCur.classList.toggle("empty", a.mag === 0);
    SH.els.ammoCur.classList.toggle("low", a.mag > 0 && a.mag <= Math.ceil(w.mag * 0.25));
    SH.els.ammoRes.textContent = `/ ${a.res}`;
    SH.els.fireMode.textContent = w.mode === "auto" ? "AUTO" : "SEMI";
    if (SH.els.stanceTag) {
      SH.els.stanceTag.textContent = SH.prone ? "ALLONGÉ" : G.crouchT ? "ACCROUPI" : SH.sprint ? "SPRINT" : "DEBOUT";
    }
    if (SH.els.reloadFill) SH.els.reloadFill.style.background = w.theme || "#f0b429";

    SH.els.hpVal.textContent = Math.ceil(SH.hp);
    const hpPct = clamp(SH.hp / SH.maxHp * 100, 0, 100);
    SH.els.hpFill.style.width = hpPct + "%";
    SH.els.hpFill.classList.toggle("low", hpPct < 28);

    SH.els.arVal.textContent = Math.ceil(SH.armor);
    SH.els.arFill.style.width = clamp(SH.armor / SH.maxArmor * 100, 0, 100) + "%";

    if (SH.els.xpFill) SH.els.xpFill.style.width = clamp(SH.xp / SH.xpNext * 100, 0, 100) + "%";
    if (SH.els.stWave) SH.els.stWave.textContent = SH.wave || 1;
    if (SH.els.stKills) SH.els.stKills.textContent = SH.kills;
    if (SH.els.stScore) SH.els.stScore.textContent = SH.score;

    SH.els.slots.querySelectorAll(".sh-slot").forEach(el => {
      const slot = parseInt(el.dataset.slot, 10);
      const sw = byId(SH.loadout[slot]);
      const sa = SH.ammo[sw.id] || { mag: sw.mag, res: sw.reserve };
      el.classList.toggle("on", slot === SH.activeSlot);
      const ammoEl = el.querySelector(".sl-ammo");
      if (ammoEl) {
        ammoEl.textContent = `${sa.mag}/${sa.res}`;
        ammoEl.classList.toggle("empty", sa.mag === 0);
      }
    });
  }

  /* ---------- Boucle principale du Shooter ---------- */
  function shooterTick(dt) {
    const playing = G.mode === "play" && !SH.arsenalOpen && !SH.upgradeOpen && !SH.gameOver;
    SH.active = playing || SH.arsenalOpen || SH.upgradeOpen;
    document.body.classList.toggle("on-title", G.mode === "title");
    document.body.classList.toggle("modal-open", !!(SH.mpModalOpen || SH.perfModalOpen || SH.arsenalOpen || SH.fun?.scoreboardOpen));

    // Affiche/masque HUD & viewmodel selon le mode (masque notre arme pendant le replay killcam)
    const inKillcam = !!(SH.mpDead && SH.killcam?.active);
    const showHud = G.mode === "play" && !SH.gameOver;
    SH.els.hud.classList.toggle("on", showHud);
    if (SH.els.slots) SH.els.slots.style.display = (showHud && !inKillcam) ? "flex" : "none";
    SH.vmGroup.visible = showHud && !inKillcam && !(SH.ads && curWeapon().scope && SH.adsK > 0.72);
    SH.kcVmGroup.visible = showHud && inKillcam;
    SH.els.scope.classList.toggle("on", showHud && !inKillcam && SH.ads && curWeapon().scope && SH.adsK > 0.72);
    SH.els.cross.classList.toggle("hidden", !showHud || inKillcam || (SH.ads && curWeapon().scope && SH.adsK > 0.72));

    // Cache l'entité originale & supprime tout ennemi actif
    if (showHud && (G.brain || G.po?.g?.visible)) {
      G.brain = null;
      G.po.show(false);
    }
    if (SH.enemies.length || SH.enemyProjs.length || SH.toSpawn > 0) {
      SH.toSpawn = 0;
      SH.waveState = "idle";
      clearEntities();
      SH.els.boss?.classList.remove("on");
    }

    // Timers visuels
    if (SH.bannerT > 0) { SH.bannerT -= dt; if (SH.bannerT <= 0) SH.els.banner.classList.remove("on"); }
    if (SH.hitT > 0) { SH.hitT -= dt; if (SH.hitT <= 0) { SH.els.hit.classList.remove("on", "hs", "kill"); SH.els.cross.classList.remove("hit"); } }
    if (SH.dmgFlashT > 0) { SH.dmgFlashT -= dt; SH.els.dmgFlash.style.opacity = clamp(SH.dmgFlashT * 2.5, 0, 0.8); } else SH.els.dmgFlash.style.opacity = 0;
    if (SH.dmgArcT > 0) {
      SH.dmgArcT -= dt;
      SH.els.dmgArc.style.opacity = clamp(SH.dmgArcT * 1.4, 0, 0.95);
      SH.els.dmgArc.style.transform = `rotate(${-SH.dmgArcAngle}rad)`;
    } else SH.els.dmgArc.style.opacity = 0;

    // Traceurs & flash
    if (SH.flashT > 0) {
      SH.flashT -= dt;
      if (SH.flashT <= 0) {
        if (SH.curModel?.userData?.flash) SH.curModel.userData.flash.visible = false;
        SH.flashLight.intensity = 0;
      }
    }
    for (let i = 0; i < tracerPool.length; i++) {
      const tr = tracerPool[i];
      if (!tr.active) continue;
      tr.life -= dt;
      if (tr.life <= 0) {
        tr.active = false;
        tr.mesh.visible = false;
      } else {
        const k = clamp(tr.life / tr.max, 0, 1);
        tr.mesh.scale.set(tr.w * k, tr.w * k, tr.len);
      }
    }

    if (!playing) return;

    // Pendant le replay killcam : joue la scène enregistrée au ralenti puis en accéléré avec l'arme du tueur
    if (SH.mpDead && SH.killcam?.active) {
      tickKillcam(dt);
      SH.mp?.tick?.(dt);
      SH.fun?.tick?.(dt);
      return;
    }

    const w = curWeapon();

    // Vitesse adaptée à la posture (Sprint / Debout / Accroupi / Allongé) & à la mobilité de l'arme
    const movingFwd = !!(G.keys.KeyW);
    if (SH.sprintHeld && movingFwd && !SH.prone && !G.crouchT && !SH.ads && !SH.shooting) {
      SH.sprint = true;
    } else if (!SH.mobile?.isTouch && !SH.sprintHeld) {
      SH.sprint = false;
    } else if (SH.ads || SH.shooting || SH.prone || !movingFwd) {
      if (!SH.mobile?.isTouch || SH.prone || SH.ads || SH.shooting) SH.sprint = false;
    }
    const stanceMult = SH.prone ? 0.42 : G.crouchT ? 0.72 : SH.sprint ? 1.38 : 1.0;
    const wpnMob = w.moveMult || 1.0;
    if (!SH.grapActive) {
      const baseBoost = SH.mobile?.isTouch ? 2.45 : 1.90;
      const boost = baseBoost * stanceMult * wpnMob;
      const moveLen = Math.hypot(G.vel.x, G.vel.z);
      if (moveLen > 0.25 && moveLen < 12.5) {
        const dx = G.vel.x * (boost - 1) * dt;
        const dz = G.vel.z * (boost - 1) * dt;
        const curY = (SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : G.p.y;
        const nx = G.p.x + dx;
        const nz = G.p.z + dz;
        if (!G.solid(nx, G.p.z, 0.30, curY + 0.35, curY + 1.35)) G.p.x = nx;
        if (!G.solid(G.p.x, nz, 0.30, curY + 0.35, curY + 1.35)) G.p.z = nz;
      }
    }
    if (SH.els.stanceTag) {
      const sTxt = SH.prone ? "ALLONGÉ" : G.crouchT ? "ACCROUPI" : SH.sprint ? "SPRINT" : "DEBOUT";
      if (SH.els.stanceTag.textContent !== sTxt) SH.els.stanceTag.textContent = sTxt;
    }

    // ===== PHYSIQUE VERTICALE & TOITS SOLIDES (indépendant du ground-snap de origTick !) =====
    const MAX_Y = SH.maxPlayerY || 21;
    const MAX_R = SH.maxArenaR || 112;
    if (SH.playerY === null || Number.isNaN(SH.playerY)) SH.playerY = G.p.y;
    if (!SH.grapActive) {
      // Utilise NOTRE altitude réelle (SH.playerY), jamais le snap sol d'origTick !
      const curY = SH.playerY;
      let gY = G.ground(G.p.x, G.p.z, curY + 0.9);
      for (const c of (G.L?.colliders || [])) {
        if (c.off?.()) continue;
        if (c.y1 <= curY + 0.85 && c.y1 > gY && c.y1 >= curY - 2.2) {
          if (c.r !== void 0) {
            if (Math.hypot(G.p.x - c.x, G.p.z - c.z) <= c.r + 0.36) gY = c.y1;
          } else {
            const ox = G.p.x - c.x, oz = G.p.z - c.z;
            if (Math.abs(ox * c.c - oz * c.s) <= c.hw + 0.36 && Math.abs(ox * c.s + oz * c.c) <= c.hd + 0.36) gY = c.y1;
          }
        }
      }
      // Raycast triangle vertical UNIQUE (1 seul rayon, max 1x / 120 ms si surélevé — ZÉRO lag 3 FPS !)
      if (SH.destr && curY > gY + 0.35) {
        const nowMs = performance.now();
        const rc = SH._roofCache;
        const needCheck = !rc || (nowMs - rc.t > 120 && (Math.hypot(G.p.x - rc.x, G.p.z - rc.z) > 0.35 || Math.abs(curY - rc.py) > 0.45));
        if (needCheck) {
          const startY = Math.min(MAX_Y + 2, curY + 1.35);
          const h = SH.destr.raycastWorldMesh(V(G.p.x, startY, G.p.z), V(0, -1, 0), 3.6);
          const bestRoof = (h && h.normal.y > 0.22 && h.point.y <= curY + 0.92) ? h.point.y : -999;
          SH._roofCache = { x: G.p.x, z: G.p.z, py: curY, y: bestRoof, t: nowMs };
        }
        if (SH._roofCache.y > gY && SH._roofCache.y <= curY + 0.92) {
          gY = SH._roofCache.y;
        }
      }

      if (G.keys.Space && SH.grounded) {
        SH.vy = 8.4;
        SH.grounded = false;
        audio.click(0, 0.16, 320);
      }

      if (SH.grounded && curY > gY + 0.55) {
        // Le joueur vient de marcher hors d'un toit : chute fluide avec gravité !
        SH.grounded = false;
        SH.vy = 0;
      }

      let nextY = curY;
      // Chute & atterrissage punchy (micro-secousse si chute rapide !)
      if (!SH.grounded) {
        const prevVy = SH.vy;
        SH.vy -= 19.5 * dt;
        nextY = curY + SH.vy * dt;
        if (nextY >= MAX_Y) {
          nextY = MAX_Y;
          if (SH.vy > 0) SH.vy = 0;
        }
        if (nextY <= gY && SH.vy <= 0) {
          if (prevVy < -7.5) {
            G.secoue = Math.max(G.secoue || 0, Math.min(0.45, Math.abs(prevVy) * 0.032) * (G.opt.fx || 1));
            audio.click?.(0, 0.14, 150);
          }
          nextY = gY;
          SH.vy = 0;
          SH.grounded = true;
        }
      } else {
        // Monte doucement les pentes de toit ou reste parfaitement posé dessus
        nextY = Math.min(MAX_Y, gY);
      }

      SH.playerY = nextY;
      SH.jumpY = Math.max(0, nextY - G.ground(G.p.x, G.p.z, nextY + 0.5));
      G.p.y = nextY;
    } else {
      SH.playerY = G.p.y;
    }
    // Plafond invisible + bordure d'arène circulaire (invisible wall avant les montagnes)
    if (G.p.y > MAX_Y) { G.p.y = MAX_Y; if (SH.vy > 0) SH.vy = 0; }
    const distCenter = Math.hypot(G.p.x, G.p.z);
    if (distCenter > MAX_R) {
      G.p.x = (G.p.x / distCenter) * MAX_R;
      G.p.z = (G.p.z / distCenter) * MAX_R;
    }

    // Manche de 1 minute : en multijoueur LAN, le SERVEUR décide du reset (100% synchronisé !)
    if (!SH.mp?.roomCode) {
      SH.roundTime -= dt;
      if (SH.roundTime <= 0) {
        SH.round++;
        SH.roundTime = SH.roundDuration || 60;
        resetRoundLocal(SH.round);
      }
    }
    if (SH.axeCd > 0) SH.axeCd = Math.max(0, SH.axeCd - dt);
    if (SH.els.rpRound && SH.els.rpTime) {
      const sec = Math.max(0, Math.ceil(SH.roundTime));
      if (sec !== SH._lastRoundSec) {
        SH._lastRoundSec = sec;
        const mm = String(Math.floor(sec / 60)).padStart(2, "0");
        const ss = String(sec % 60).padStart(2, "0");
        SH.els.rpRound.textContent = `MANCHE ${SH.round}`;
        SH.els.rpTime.textContent = `${mm}:${ss}`;
        SH.els.roundPill?.classList.toggle("warn", sec <= 10);
      }
    }

    // Rechargement automatique immédiat quand le chargeur est vide
    if (!SH.reloading && curAmmo().mag === 0 && curAmmo().res > 0) {
      startReload();
    }

    // Rechargement
    if (SH.reloading) {
      SH.reloadT -= dt;
      SH.els.reloadBar.classList.add("on");
      SH.els.reloadLbl?.classList.add("on");
      SH.els.reloadFill.style.width = clamp((1 - SH.reloadT / SH.reloadDur) * 100, 0, 100) + "%";
      if (SH.reloadT <= 0) finishReload();
    } else {
      SH.els.reloadBar.classList.remove("on");
      SH.els.reloadLbl?.classList.remove("on");
    }

    // Cadence & tir (Auto / Semi / Hold-to-Charge Laser pour le Ray Gun!)
    SH.fireCd = Math.max(0, SH.fireCd - dt);
    if (w.mode === "charge" && !SH.reloading) {
      if (SH.shooting && curAmmo().mag > 0) {
        SH.charging = true;
        SH.chargeT = Math.min(SH.chargeMax, SH.chargeT + dt);
        const k = SH.chargeT / SH.chargeMax;
        audio.updateCharge?.(k);
        if (SH.els.chargeWrap) {
          SH.els.chargeWrap.classList.toggle("on", k > 0.08);
          SH.els.chargeFill.style.width = Math.round(k * 100) + "%";
        }
        if (k > 0.35) G.secoue = Math.max(G.secoue || 0, 0.08 * k);
      } else if (SH.charging) {
        const k = SH.chargeT / SH.chargeMax;
        SH.charging = false;
        SH.chargeT = 0;
        audio.updateCharge?.(0);
        if (SH.els.chargeWrap) SH.els.chargeWrap.classList.remove("on");
        fireShot(k >= 0.25 ? k : 0);
      }
    } else {
      if (SH.charging) { SH.charging = false; SH.chargeT = 0; audio.updateCharge?.(0); }
      if (SH.els.chargeWrap) SH.els.chargeWrap.classList.remove("on");
      if (SH.burstLeft > 0 && !SH.reloading) {
        SH.burstCd -= dt;
        if (SH.burstCd <= 0) { SH.burstLeft--; SH.burstCd = 0.065; SH.fireCd = 0; fireShot(0); }
      } else if (SH.shooting && !SH.reloading) {
        if (w.mode === "auto") fireShot(0);
        else if (w.mode === "semi" && !SH.semiLock) { SH.semiLock = true; fireShot(0); }
      }
    }

    // Récupération recul & spread (indépendante des FPS : lissage exponentiel pur)
    const recK = 1 - Math.exp(-15 * dt);
    const rP = SH.recoilP * recK;
    const rY = SH.recoilY * recK;
    G.pitch = clamp(G.pitch - rP, -0.85, 1.05);
    G.yaw += rY;
    SH.recoilP -= rP;
    SH.recoilY -= rY;
    SH.spreadDyn = Math.max(0, SH.spreadDyn - dt * 0.14);
    SH.kickZ *= Math.exp(-16 * dt);
    SH.kickRot *= Math.exp(-14 * dt);
    SH.switchT = Math.max(0, SH.switchT - dt);

    // ===== AIDE À LA VISÉE (UNIQUEMENT DE PROCHE sur mobile, jamais de loin !) =====
    if (!SH.mpDead && (SH.ads || SH.shooting) && SH.mp?.players?.size > 0) {
      const isMob = !!SH.mobile?.isTouch;
      const maxCone = isMob ? 0.105 : 0.07;  // ~6° mobile (avant 12°), ~4° PC
      const strength = isMob ? 2.0 : 1.2;    // léger coup de pouce (avant 4.8)
      const fadeStart = isMob ? 7.0 : 10.0;  // pleine efficacité de proche seulement
      const maxDist = isMob ? 16.0 : 22.0;   // ZÉRO aim-assist au loin !
      const camPos = G.cam.position;
      let bestAng = maxCone, bestDy = 0, bestDp = 0, bestDistFactor = 0;

      for (const rp of SH.mp.players.values()) {
        if (!rp.alive) continue;
        const tx = rp.x - camPos.x;
        const ty = (rp.y + 1.15) - camPos.y;
        const tz = rp.z - camPos.z;
        const dist = Math.hypot(tx, ty, tz);
        if (dist < 1.2 || dist > maxDist) continue;
        if (G.mur?.(camPos.x, camPos.z, rp.x, rp.z)) continue; // Jamais à travers les murs !

        const targetYaw = Math.atan2(-tx, -tz);
        let dYaw = targetYaw - G.yaw;
        dYaw = Math.atan2(Math.sin(dYaw), Math.cos(dYaw));

        const horiz = Math.hypot(tx, tz) || 0.01;
        const targetPitch = -Math.atan2(ty, horiz);
        const dPitch = targetPitch - G.pitch;

        const ang = Math.hypot(dYaw, dPitch);
        if (ang < bestAng) {
          bestAng = ang;
          bestDy = dYaw;
          bestDp = dPitch;
          bestDistFactor = dist <= fadeStart ? 1 : Math.max(0, 1 - (dist - fadeStart) / (maxDist - fadeStart));
        }
      }
      if (bestAng < maxCone && bestDistFactor > 0) {
        const angFactor = Math.max(0, 1 - bestAng / maxCone);
        const k = Math.min(0.35, strength * dt * bestDistFactor * angFactor);
        G.yaw += bestDy * k;
        G.pitch = clamp(G.pitch + bestDp * k, -0.85, 1.05);
      }
    }

    // Auto-ADS doux au tir au jugé (toutes les armes à feu) puis retour fluide quand on arrête
    if (SH.autoAdsHoldT > 0) {
      if (SH.reloading || SH.mpDead || w.mode === "axe") SH.autoAdsHoldT = 0;
      else if (!SH.shooting) SH.autoAdsHoldT = Math.max(0, SH.autoAdsHoldT - dt);
    }
    const autoAdsTarget = (!SH.ads && SH.autoAdsHoldT > 0 && w.mode !== "axe") ? 0.62 : 0;
    const adsTarget = SH.ads ? 1.0 : autoAdsTarget;
    const adsRate = SH.ads ? 16 : (adsTarget > SH.adsK ? 6.5 : 5.0);
    SH.adsK += (adsTarget - SH.adsK) * (1 - Math.exp(-adsRate * dt));
    if (SH.adsK < 0.002 && adsTarget === 0) SH.adsK = 0;

    // Réticule dynamique (suit progressivement l'ADS manuel ou auto-ADS)
    const speed = Math.hypot(G.vel.x, G.vel.z);
    const spreadMul = 180 + (35 - 180) * SH.adsK;
    const gap = Math.round(clamp(6 + (w.spreadHip * spreadMul) + SH.spreadDyn * 220 + speed * 2.2, 4, 30));
    SH.els.cross.style.setProperty("--gap", gap + "px");

    // ADS Zoom FOV (rapide en visée manuelle, lent & fluide en auto-ADS au tir)
    const targetFov = 54 + (w.fovAds - 54) * SH.adsK;
    if (Math.abs(G.cam.fov - targetFov) > 0.05) {
      G.cam.fov = lerp(G.cam.fov, targetFov, 18, dt);
      G.cam.updateProjectionMatrix();
    }

    // Animation Viewmodel UNIQUE par arme !
    SH.bobT += dt * (speed > 0.4 ? 9.5 : 1.8);
    const bobA = speed > 0.4 ? 0.013 : 0.0035;
    const h = w.hold || [0.22, -0.15, -0.46];
    const relP = SH.reloading ? Math.sin(clamp(SH.reloadT / SH.reloadDur, 0, 1) * Math.PI) : 0;
    const inspP = SH.inspectT > 0 ? Math.sin(clamp(SH.inspectT / 2.6, 0, 1) * Math.PI) : 0;
    if (SH.inspectT > 0) SH.inspectT = Math.max(0, SH.inspectT - dt);
    if (SH.shotAnimT > 0) SH.shotAnimT = Math.max(0, SH.shotAnimT - dt);
    const sp = SH.shotAnimDur > 0 ? Math.sin(clamp(SH.shotAnimT / SH.shotAnimDur, 0, 1) * Math.PI) : 0;

    let animX = 0, animY = 0, animZ = 0, animRx = 0, animRy = 0, animRz = 0;
    if (w.id === "pompe") {
      const p = SH.shotAnimDur > 0 ? (1 - clamp(SH.shotAnimT / SH.shotAnimDur, 0, 1)) : 1;
      if (p < 0.35) {
        const k = Math.sin((p / 0.35) * Math.PI);
        animZ = k * 0.21; animY = k * 0.055; animRx = k * 0.42;
      } else if (p < 0.92) {
        const rk = Math.sin(((p - 0.35) / 0.57) * Math.PI);
        animZ = rk * 0.075; animX = -rk * 0.03; animY = -rk * 0.035; animRx = -rk * 0.16; animRz = rk * 0.22;
      }
    } else if (w.cat === "shotgun") {
      animZ = sp * 0.16; animY = sp * 0.04; animRx = sp * 0.28; animRz = sp * 0.08;
    } else if (w.cat === "sniper") {
      animZ = sp * 0.24; animY = sp * 0.06; animRx = sp * 0.42; animRz = sp * -0.14;
    } else if (w.cat === "smg") {
      animZ = sp * 0.042; animX = sp * 0.008 * SH.telAlt; animRx = sp * 0.055; animRz = sp * 0.03 * SH.telAlt;
    } else if (w.cat === "lmg") {
      animZ = sp * 0.068; animY = sp * 0.016; animRx = sp * 0.095; animRz = sp * 0.035 * SH.telAlt;
    } else {
      animZ = sp * 0.058; animY = sp * 0.012; animRx = sp * 0.082; animRz = sp * 0.02 * SH.telAlt;
    }

    const swP = SH.switchDur > 0 ? clamp(SH.switchT / SH.switchDur, 0, 1) : 0;
    const sprintK = SH.sprint && speed > 0.6 ? 1 : 0;
    const ax = h[0] * (1 - SH.adsK) * (1 - inspP * 0.65) + 0.0 * SH.adsK + animX - sprintK * 0.055;
    const ay = h[1] * (1 - SH.adsK) + (-0.165) * SH.adsK - relP * 0.22 - swP * 0.26 + inspP * 0.06 + animY - sprintK * 0.045;
    const az = h[2] + SH.kickZ * 0.35 - SH.adsK * 0.05 + inspP * 0.08 + animZ + sprintK * 0.03;
    if (SH.curModel) {
      const hideGlass = SH.adsK > 0.28;
      SH.curModel.traverse?.((o) => {
        if (o.userData?.isGlass) o.visible = !hideGlass;
      });
    }
    const bobScale = (1 - 0.8 * SH.adsK) * (sprintK ? 1.65 : 1.0);
    SH.vmGroup.position.set(
      ax + Math.cos(SH.bobT) * bobA * bobScale,
      ay + Math.abs(Math.sin(SH.bobT)) * bobA * bobScale,
      az
    );
    const inspYaw = inspP > 0 ? Math.sin((1 - SH.inspectT / 2.6) * Math.PI * 2) * 0.85 : 0;
    SH.vmGroup.rotation.set(
      animRx - relP * 0.72 - swP * 0.62 + inspP * 0.22 - sprintK * 0.20,
      0.08 * (1 - SH.adsK) + inspYaw + relP * 0.48 + animRy + sprintK * 0.36,
      -relP * 0.42 + Math.cos(SH.bobT * 0.5) * 0.014 + inspP * 0.28 + animRz + sprintK * 0.14
    );

    // Cache la hache en main si elle est lancée dans le décor
    if (w.id === "axe" && SH.curModel) {
      SH.curModel.visible = SH.axeState === "held";
    }
    tickAxe(dt);
    tickGrapple(dt);

    // Anime l'énergie plasma / surcharge dans le shader GLB
    const u = SH.curModel?.userData?.uniforms;
    if (u) {
      u.uTime.value = G.t;
      const charge = SH.reloading ? clamp(1 - SH.reloadT / SH.reloadDur, 0, 1) : clamp(curAmmo().mag / curWeapon().mag, 0, 1);
      u.uCharge.value = charge;
      u.uPulse.value = clamp(SH.flashT / 0.06, 0, 1);
      if (u.uOvercharge) u.uOvercharge.value = SH.charging ? clamp(SH.chargeT / SH.chargeMax, 0, 1) : 0;
    }

    // Physique de destruction (débris, marques, HUD) + Faune + Mobile + Multijoueur LAN + Fun
    SH.destr?.tick(dt);
    SH.birds?.tick(dt);
    SH.mobile?.tick?.(dt);
    SH.mp?.tick?.(dt);
    SH.fun?.tick?.(dt);

    // Logique principale shooter

    // IA Ennemis
    let boss = null;
    for (let i = SH.enemies.length - 1; i >= 0; i--) {
      const e = SH.enemies[i];
      if (e.dead) {
        e.deathT -= dt;
        e.mesh.rotation.x += dt * 2.4;
        e.mesh.position.y -= dt * 0.8;
        if (e.deathT <= 0) { SH.worldGroup.remove(e.mesh); SH.enemies.splice(i, 1); }
        continue;
      }
      if (e.type === "boss") boss = e;

      const dx = G.p.x - e.x, dz = G.p.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.01;
      e.yaw = Math.atan2(dx, dz);
      e.mesh.rotation.y = e.yaw;
      e.stateT -= dt;

      const hasLOS = !G.mur?.(e.x, e.z, G.p.x, G.p.z);
      let mx = 0, mz = 0;

      if (e.state === "cover" && e.coverPos) {
        const cdx = e.coverPos.x - e.x, cdz = e.coverPos.z - e.z;
        const cd = Math.hypot(cdx, cdz);
        if (cd > 0.6 && e.stateT > 0) {
          mx = (cdx / cd) * e.speed * 1.15;
          mz = (cdz / cd) * e.speed * 1.15;
        } else {
          e.state = "chase"; e.coverPos = null; e.stateT = 2;
        }
      } else {
        if (e.stateT <= 0) { e.strafeDir *= -1; e.stateT = 1.6 + Math.random() * 1.8; }
        const prefDist = e.type === "sniper" ? 20 : e.type === "scout" ? 5 : 10;
        if (dist > prefDist + 2 || !hasLOS) {
          mx += (dx / dist) * e.speed;
          mz += (dz / dist) * e.speed;
        } else if (dist < prefDist - 2 && e.type !== "scout") {
          mx -= (dx / dist) * e.speed * 0.6;
          mz -= (dz / dist) * e.speed * 0.6;
        }
        // Strafe latéral tactique
        const sx = -dz / dist, sz = dx / dist;
        mx += sx * e.speed * 0.55 * e.strafeDir;
        mz += sz * e.speed * 0.55 * e.strafeDir;
      }

      // Déplacement + collision monde
      const nx = e.x + mx * dt, nz = e.z + mz * dt;
      if (!G.solid(nx, e.z, 0.35, e.y + 0.4, e.y + 1.4)) e.x = nx;
      if (!G.solid(e.x, nz, 0.35, e.y + 0.4, e.y + 1.4)) e.z = nz;
      e.y = G.ground(e.x, e.z, e.y);
      e.mesh.position.set(e.x, e.y + Math.sin(G.t * 6 + i) * 0.04, e.z);

      // Attaque à distance
      e.cd -= dt;
      if (hasLOS && dist < e.range && e.cd <= 0) {
        if (e.type === "heavy") {
          fireEnemyProjectile(e, e.dmg);
          fireEnemyProjectile(e, e.dmg);
          e.cd = e.rof;
        } else if (e.type === "boss") {
          fireEnemyProjectile(e, e.dmg);
          setTimeout(() => { if (!e.dead && G.mode === "play") fireEnemyProjectile(e, e.dmg); }, 200);
          e.cd = e.rof;
        } else {
          fireEnemyProjectile(e, e.dmg);
          e.cd = e.rof * (0.85 + Math.random() * 0.3);
        }
      }

      // Attaque de mêlée si très proche
      if (dist < 1.5 && e.cd <= 0.4) {
        hurtPlayer(e.dmg, e.x, e.z);
        e.cd = 1.2;
      }

      // Barre de vie projetée 3D -> 2D
      const bp = V(e.x, e.y + e.headY + 0.45, e.z).project(G.cam);
      const vis = bp.z < 1 && Math.abs(bp.x) < 1.1 && Math.abs(bp.y) < 1.1 && (e.hp < e.maxHp || e.type === "boss");
      e.barEl.style.display = vis && e.type !== "boss" ? "block" : "none";
      if (vis) {
        e.barEl.style.left = ((bp.x * 0.5 + 0.5) * innerWidth) + "px";
        e.barEl.style.top = ((-bp.y * 0.5 + 0.5) * innerHeight) + "px";
        e.barFill.style.width = clamp(e.hp / e.maxHp * 100, 0, 100) + "%";
      }
    }

    // Boss bar top
    if (boss) {
      SH.els.boss.classList.add("on");
      SH.els.bossFill.style.width = clamp(boss.hp / boss.maxHp * 100, 0, 100) + "%";
    } else {
      SH.els.boss.classList.remove("on");
    }

    // Projectiles ennemis
    for (let i = SH.enemyProjs.length - 1; i >= 0; i--) {
      const p = SH.enemyProjs[i];
      p.life -= dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      const dp = Math.hypot(p.pos.x - G.p.x, p.pos.z - G.p.z);
      if (dp < 0.72 && Math.abs(p.pos.y - (G.p.y + 1.05)) < 1.05) {
        hurtPlayer(p.dmg, p.fromX, p.fromZ);
        SH.worldGroup.remove(p.mesh); p.mesh.geometry?.dispose();
        SH.enemyProjs.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || G.solid(p.pos.x, p.pos.z, 0.08, p.pos.y, p.pos.y)) {
        SH.worldGroup.remove(p.mesh); p.mesh.geometry?.dispose();
        SH.enemyProjs.splice(i, 1);
      }
    }

    // Caisses de ravitaillement
    for (let i = SH.crates.length - 1; i >= 0; i--) {
      const c = SH.crates[i];
      c.t += dt; c.life -= dt;
      c.mesh.rotation.y += dt * 1.4;
      c.mesh.position.y = c.y + Math.sin(c.t * 3) * 0.08;
      if (Math.hypot(c.x - G.p.x, c.z - G.p.z) < 1.65) {
        if (c.kind === "med") {
          SH.hp = Math.min(SH.maxHp, SH.hp + 35);
          SH.armor = Math.min(SH.maxArmor, SH.armor + 20);
          G.ui?.toast?.("Ravitaillement", "+35 PV · +20 Armure");
        } else {
          for (const w2 of weapons) {
            SH.ammo[w2.id].res = Math.min(w2.reserve * 2, SH.ammo[w2.id].res + Math.ceil(w2.mag * 1.5));
          }
          G.ui?.toast?.("Munitions", "Réserves rechargées !");
        }
        audio.pickup();
        SH.worldGroup.remove(c.mesh);
        SH.crates.splice(i, 1);
        updateHUD();
        continue;
      }
      if (c.life <= 0) { SH.worldGroup.remove(c.mesh); SH.crates.splice(i, 1); }
    }

    // Chiffres de dégâts flottants
    for (let i = SH.dmgNums.length - 1; i >= 0; i--) {
      const d = SH.dmgNums[i];
      d.life -= dt;
      d.pos.y += d.vy * dt;
      d.vy *= 0.92;
      const sp = d.pos.clone().project(G.cam);
      if (sp.z < 1) {
        d.el.style.left = ((sp.x * 0.5 + 0.5) * innerWidth) + "px";
        d.el.style.top = ((-sp.y * 0.5 + 0.5) * innerHeight) + "px";
        d.el.style.opacity = clamp(d.life / d.max * 1.4, 0, 1);
      }
      if (d.life <= 0) { d.el.remove(); SH.dmgNums.splice(i, 1); }
    }
  }

  /* ---------- Entrées clavier / souris (PC complet : Tir, ADS, 1/2, R, Espace, Shift, C, Z, B) ---------- */
  addEventListener("keydown", (e) => {
    if (SH.arsenalOpen) {
      if (e.code === "Enter") { e.preventDefault(); e.stopImmediatePropagation(); confirmLoadout(); return; }
      if (e.code === "Tab" || e.code === "KeyB" || e.code === "Escape") {
        e.preventDefault(); e.stopImmediatePropagation(); toggleArsenal(false); return;
      }
      return;
    }
    if (G.mode !== "play" || SH.gameOver || SH.upgradeOpen) return;
    if (e.code === "Tab" || e.code === "KeyB") {
      e.preventDefault(); e.stopImmediatePropagation(); toggleArsenal(true, false); return;
    }
    if (e.code === "KeyR") {
      e.preventDefault(); e.stopImmediatePropagation(); startReload(); return;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      SH.sprintHeld = true;
      if (SH.prone || G.crouchT) setStance("stand");
      return;
    }
    if (e.code === "KeyC") {
      e.stopImmediatePropagation();
      toggleCrouch();
      return;
    }
    if (e.code === "KeyZ" || e.code === "ControlLeft") {
      e.stopImmediatePropagation();
      toggleProne();
      return;
    }
    if (e.code === "Space" && (SH.prone || G.crouchT)) {
      setStance("stand");
    }
    if (e.code === "KeyF") { e.preventDefault(); e.stopImmediatePropagation(); SH.inspectT = 2.6; audio.click(0, 0.22, 1600); return; }
    if (e.code === "F8") { e.preventDefault(); e.stopImmediatePropagation(); toggle4K(); return; }
    if (e.code === "Digit1") { e.stopImmediatePropagation(); switchToSlot(0); return; }
    if (e.code === "Digit2") { e.stopImmediatePropagation(); switchToSlot(1); return; }
    if (e.code === "KeyQ") { e.stopImmediatePropagation(); swapSlot(); return; }
  }, true);

  addEventListener("keyup", (e) => {
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      SH.sprintHeld = false;
      if (!SH.mobile?.isTouch) SH.sprint = false;
    }
  }, true);

  G.R.r.domElement.addEventListener("mousedown", (e) => {
    if (G.mode !== "play" || SH.arsenalOpen || SH.upgradeOpen || SH.gameOver) return;
    if (!document.pointerLockElement) G.lock();
    if (e.button === 0) {
      e.stopImmediatePropagation();
      SH.shooting = true;
      SH.semiLock = false;
      SH.sprint = false;
      audio.ctx();
    } else if (e.button === 2) {
      e.stopImmediatePropagation();
      SH.ads = !SH.ads;
      if (SH.ads) SH.sprint = false;
      else SH.autoAdsHoldT = 0;
    }
  }, true);

  addEventListener("mouseup", (e) => {
    if (e.button === 0) { SH.shooting = false; SH.semiLock = false; }
  }, true);

  addEventListener("wheel", (e) => {
    if (G.mode !== "play" || SH.arsenalOpen || SH.upgradeOpen || SH.gameOver) return;
    e.stopImmediatePropagation();
    swapSlot();
  }, { capture: true, passive: true });

  /* ---------- Hook caméra ultra-fluide (indépendante FPS + sensibilité H/V/ADS) ---------- */
  addEventListener("mousemove", (e) => {
    if (G.mode !== "play" || SH.mpModalOpen || SH.perfModalOpen || SH.arsenalOpen) return;
    e.stopImmediatePropagation();
    const cfg = SH.perfCfg || { sensX: 1, sensY: 1, sensAds: 0.55 };
    const adsM = SH.ads ? (cfg.sensAds || 0.55) : 1.0;
    const mx = clamp(e.movementX, -180, 180);
    const my = clamp(e.movementY, -180, 180);
    G.yaw -= mx * 0.0021 * (cfg.sensX || 1) * (G.opt?.sens || 1) * adsM;
    G.pitch = clamp(G.pitch + my * 0.0021 * (cfg.sensY || 1) * (G.opt?.sens || 1) * (G.opt?.inv ? -1 : 1) * adsM, -0.85, 1.05);
  }, true);

  const origCamera = G.camera.bind(G);
  G.camera = function (dt) {
    if (G.mode === "play" && !SH.gameOver) {
      // REPLAY KILLCAM : vraie caméra enregistrée du tueur au moment où il te tue (ralenti -> accéléré) !
      if (SH.mpDead && SH.killcam?.active) {
        const kc = SH.killcam;
        const p = kc.curPose;
        if (p) {
          const eyePos = V(p.x, p.y + (p.crouch ? 0.94 : 1.42), p.z);
          G.cam.position.copy(eyePos);
          G.cam.rotation.order = "YXZ";
          G.cam.rotation.y = p.yaw;
          G.cam.rotation.x = -(p.pitch || 0);
          G.cam.rotation.z = 0;
          const isSlow = kc.speed <= 0.55;
          const targetFov = isSlow ? 47 : 54;
          if (Math.abs(G.cam.fov - targetFov) > 0.1) {
            G.cam.fov = lerp(G.cam.fov, targetFov, isSlow ? 10 : 8, dt);
            G.cam.updateProjectionMatrix();
          }
        }
        // Affiche notre propre avatar (Lou) à l'endroit où on meurt pour le voir se faire tuer !
        if (G.lou?.head) G.lou.head.visible = true;
        if (G.lou?.spine) G.lou.spine.visible = true;
        return;
      }
      if (SH.mpDead && SH.killerId && SH.mp?.players?.has(SH.killerId)) {
        const kp = SH.mp.players.get(SH.killerId);
        const eyePos = V(kp.x, kp.y + (kp.crouch ? 0.94 : 1.42), kp.z);
        G.cam.position.lerp(eyePos, 1 - Math.exp(-16 * dt));
        G.cam.rotation.order = "YXZ";
        const dy = Math.atan2(Math.sin(kp.yaw - G.cam.rotation.y), Math.cos(kp.yaw - G.cam.rotation.y));
        G.cam.rotation.y += dy * (1 - Math.exp(-14 * dt));
        const targetRx = -(kp.pitch || 0);
        G.cam.rotation.x += (targetRx - G.cam.rotation.x) * (1 - Math.exp(-14 * dt));
        G.cam.rotation.z = 0;
        if (Math.abs(G.cam.fov - 52) > 0.2) {
          G.cam.fov = lerp(G.cam.fov, 52, 8, dt);
          G.cam.updateProjectionMatrix();
        }
        if (G.lou?.head) G.lou.head.visible = false;
        if (G.lou?.spine) G.lou.spine.visible = false;
        return;
      }
      const fxOn = SH.perfCfg ? SH.perfCfg.camFx !== false : true;
      // Vue FPS 1re personne nette (utilise SH.playerY réel pour les toits & sauts !)
      const targetEyeH = SH.prone ? 0.48 : G.crouchT ? 0.94 : 1.40;
      SH.eyeHCur += (targetEyeH - (SH.eyeHCur ?? 1.40)) * (1 - Math.exp(-12 * dt));
      const py = (SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : G.p.y;
      G.cam.position.set(G.p.x, py + SH.eyeHCur, G.p.z);
      G.cam.rotation.order = "YXZ";
      G.cam.rotation.y = G.yaw;
      G.cam.rotation.x = -G.pitch;
      G.cam.rotation.z = 0;

      if (fxOn && G.secoue > 0.01) {
        const s = Math.min(0.8, G.secoue) * 0.018;
        G.cam.position.x += Math.sin(G.t * 42) * s;
        G.cam.position.y += Math.cos(G.t * 37) * s;
      }
      if (G.lou?.head) G.lou.head.visible = false;
      if (G.lou?.spine) G.lou.spine.visible = false;
      return;
    }
    if (G.lou?.head) G.lou.head.visible = true;
    if (G.lou?.spine) G.lou.spine.visible = true;
    origCamera(dt);
  };

  /* ---------- Hook boucle tick (limite FPS + préservation altitude toits + CPU ms) ---------- */
  const origTick = G.tick.bind(G);
  G.tick = function (dt) {
    const now = performance.now();
    if (SH.perf?.shouldSkipFrame(now)) return;
    const savedY = (G.mode === "play" && SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : null;
    origTick(Math.min(dt, 0.05));
    // Empêche origTick d'écraser notre position Y quand on est sur un toit ou en l'air !
    if (savedY !== null && G.mode === "play") {
      G.p.y = savedY;
    }
    try { shooterTick(Math.min(dt, 0.05)); } catch (err) { console.error("Shooter tick error:", err); }
    SH.perf?.recordTick(now);
  };

  /* ---------- Grappin (Weapon 2) : Câble 3D, traction aérienne & saut slingshot ---------- */
  function fireGrapple() {
    const w = curWeapon();
    audio.grappleFire?.();
    SH.shotAnimT = 0.22; SH.shotAnimDur = 0.22;
    const ro = G.cam.position.clone();
    const rd = G.cam.getWorldDirection(V(0, 0, 0)).normalize();

    // Utilise le raycast triangle précis (ou fallback monde)
    let hitPt = null;
    if (SH.destr) {
      const h = SH.destr.raycastWorldMesh(ro, rd, w.range);
      if (h) hitPt = h.point.clone();
    }
    if (!hitPt) {
      const wr = raycastWorld(ro, rd, w.range);
      if (wr.type) hitPt = ro.clone().addScaledVector(rd, wr.dist);
    }
    if (!hitPt) {
      audio.empty();
      return;
    }
    // Bloque le grappin sur le plafond invisible et les montagnes de bordure
    const maxY = (SH.maxPlayerY || 21) - 1.5;
    const maxR = SH.maxArenaR || 112;
    if (hitPt.y > maxY || Math.hypot(hitPt.x, hitPt.z) > maxR) {
      audio.empty();
      G.ui?.toast?.("Zone bloquée", "Impossible d'accrocher le plafond ou les montagnes");
      return;
    }

    SH.grapActive = true;
    SH.grapPoint = hitPt;
    SH.grounded = false;
    SH.vy = Math.max(SH.vy, 3.2);
    audio.grappleLatch?.();
    G.eff?.jet(8, 1, hitPt.x, hitPt.y, hitPt.z, { v: [0, 1.5, 0], a: 2.5, s: 0.05, vie: 0.3, g: 6, c: "#38e0ff" });
    G.secoue = Math.max(G.secoue || 0, 0.25 * (G.opt.fx || 1));

    // Crée le câble 3D + crochet à l'extrémité
    if (!SH.grapCable) {
      SH.grapCable = ee((b) => {
        b.box(0, 0, 0, 0.024, 0.024, 1.0, d.plain, "#232a2c", { flat: 1, bev: 0 });
      });
      SH.grapCable.castShadow = false;
      SH.worldGroup.add(SH.grapCable);
    }
    if (!SH.grapHook) {
      SH.grapHook = ee((b) => {
        b.ball(0, 0, 0, 0.11, d.metal, "#d0a24a", { seg: 8, seg2: 6 });
        b.box(0, 0, 0, 0.28, 0.04, 0.04, d.metal, "#3a4040");
      });
      SH.grapHook.castShadow = false;
      SH.worldGroup.add(SH.grapHook);
    }
    SH.grapCable.visible = true;
    SH.grapHook.visible = true;
    SH.grapHook.position.copy(hitPt);
    updateHUD();
  }

  function releaseGrapple(jumpBoost = false) {
    if (!SH.grapActive) return;
    SH.grapActive = false;
    if (SH.grapCable) SH.grapCable.visible = false;
    if (SH.grapHook) SH.grapHook.visible = false;
    if (jumpBoost) {
      SH.vy = Math.max(SH.vy, 7.6);
      SH.grounded = false;
    }
    audio.grappleRelease?.();
    updateHUD();
  }

  function tickGrapple(dt) {
    if (!SH.grapActive || !SH.grapPoint) return;
    // Espace détache le grappin avec un boost de saut !
    if (G.keys.Space) {
      G.keys.Space = 0;
      releaseGrapple(true);
      return;
    }
    const muzzle = getMuzzleWorld();
    const target = SH.grapPoint;
    const toTarget = target.clone().sub(G.p.clone().add(V(0, 1.1, 0)));
    const dist = toTarget.length();

    if (dist < 2.2) {
      releaseGrapple(true);
      return;
    }

    // Traction rapide vers le point d'accroche
    const dir = toTarget.divideScalar(dist);
    const pullSpeed = Math.min(24, 14 + dist * 0.25);
    const nx = G.p.x + dir.x * pullSpeed * dt;
    const nz = G.p.z + dir.z * pullSpeed * dt;
    const maxY = SH.maxPlayerY || 21;
    const maxR = SH.maxArenaR || 112;
    if (Math.hypot(nx, G.p.z) < maxR && !G.solid(nx, G.p.z, 0.28, G.p.y + 0.4, G.p.y + 1.3)) G.p.x = nx;
    if (Math.hypot(G.p.x, nz) < maxR && !G.solid(G.p.x, nz, 0.28, G.p.y + 0.4, G.p.y + 1.3)) G.p.z = nz;
    G.p.y = Math.min(maxY, G.p.y + dir.y * pullSpeed * dt + 1.4 * dt); // léger lift plafonné
    if (G.p.y >= maxY - 0.15) {
      releaseGrapple(false);
      return;
    }
    SH.vy = 0;
    SH.grounded = false;

    // Aligne le câble 3D tendu entre le canon du Grappin et le crochet
    if (SH.grapCable) {
      const cVec = target.clone().sub(muzzle);
      const cLen = Math.max(0.1, cVec.length());
      SH.grapCable.position.copy(muzzle).addScaledVector(cVec, 0.5);
      SH.grapCable.scale.set(1, 1, cLen);
      SH.grapCable.lookAt(target);
    }
  }

  /* ---------- Hache Viking : Coup de taille, Lancer & Rappel Boomerang (PvP + Cooldown) ---------- */
  function slashAxe() {
    if (SH.mpDead || SH.axeState !== "held" || SH.axeSlashT > 0 || SH.axeCd > 0.05) return;
    SH.axeSlashT = 0.34;
    SH.axeCd = 0.55;
    audio.axeSwing?.();
    const ro = G.cam.position.clone();
    const rd = G.cam.getWorldDirection(V(0, 0, 0)).normalize();
    const pvpHit = SH.mp?.checkAxeMeleeHit?.(ro, rd, 4.6, 55);
    const hit = SH.destr?.impact(ro, rd, 4.5, curWeapon(), 0);
    if (pvpHit || hit) {
      audio.axeHit?.();
      G.secoue = Math.max(G.secoue || 0, 0.42 * (G.opt.fx || 1));
      triggerHitmarker(false, false);
    }
  }

  function throwAxe() {
    if (SH.mpDead || SH.axeState !== "held" || !SH.curModel) return;
    if (SH.axeCd > 0) {
      audio.empty();
      return;
    }
    SH.axeState = "flying";
    SH.axeCd = SH.axeCdMax || 1.8;
    SH.axeHitSet = new Set();
    audio.axeSwing?.();
    // Point de départ = position réelle de la main droite pour la VOIR partir !
    const startPos = V(0, 0, 0);
    SH.curModel.getWorldPosition(startPos);
    const dir = G.cam.getWorldDirection(V(0, 0, 0)).normalize();
    // Vise le point central devant la caméra (arc naturel depuis la main droite vers le réticule)
    const aimPt = G.cam.position.clone().addScaledVector(dir, 14);
    const launchDir = aimPt.sub(startPos).normalize();

    SH.axeModel = SH.curModel;
    SH.vmGroup.remove(SH.axeModel);
    SH.worldGroup.add(SH.axeModel);
    SH.axeModel.visible = true;
    SH.axeModel.scale.setScalar(1.55); // Plus lisible en vol !
    SH.axePos = startPos.clone();
    SH.axeVel = launchDir.multiplyScalar(34).add(V(0, 1.4, 0));
    SH.axeModel.position.copy(SH.axePos);
    SH.axeModel.rotation.order = "YXZ";
    SH.axeModel.rotation.set(0, G.yaw, 0);
    SH.mp?.sendAxeReq?.("throw", launchDir);
    G.secoue = Math.max(G.secoue || 0, 0.18 * (G.opt.fx || 1));
    updateHUD();
  }

  function recallAxe() {
    if (SH.axeState === "held" || !SH.axeModel) return;
    SH.axeState = "returning";
    SH.axeHitSet = new Set();
    audio.axeRecall?.();
  }

  function tickAxe(dt) {
    if (SH.axeState === "held" || !SH.axeModel) return;
    if (SH.axeState === "flying") {
      const prev = SH.axePos.clone();
      SH.axeVel.y -= 11.5 * dt;
      const step = SH.axeVel.clone().multiplyScalar(dt);
      const next = SH.axePos.clone().add(step);
      const dir = SH.axeVel.clone().normalize();
      // Dégâts PvP de la hache lancée (ne traverse PLUS les joueurs !)
      const pvpRp = SH.mp?.checkAxeProjectileHit?.(prev, next, 85, SH.axeHitSet);
      if (pvpRp) {
        audio.axeHit?.();
        triggerHitmarker(false, false);
        G.secoue = Math.max(G.secoue || 0, 0.45 * (G.opt.fx || 1));
      }
      // Raycast monde throttlé (1x / 60 ms) pour zéro drop FPS pendant le lancer de hache
      const nowAxe = performance.now();
      let dHit = null;
      if (!SH._axeDestrT || nowAxe - SH._axeDestrT > 60) {
        SH._axeDestrT = nowAxe;
        dHit = SH.destr?.impact(SH.axePos, dir, step.length() + 0.85, curWeapon(), 0.85);
      }
      const gy = G.ground(next.x, next.z, next.y);
      // Traînée d'air bien visible pendant le vol !
      G.eff?.jet(2, 0, SH.axePos.x, SH.axePos.y, SH.axePos.z, { v: [0, 0.2, 0], a: 0.25, s: 0.11, vie: 0.28, g: 0, c: "#e0b088" });
      if (pvpRp || dHit || next.y <= gy + 0.18) {
        SH.axePos.copy(pvpRp ? next : dHit ? dHit.point : V(next.x, gy + 0.18, next.z));
        SH.axeModel.position.copy(SH.axePos);
        SH.axeModel.scale.setScalar(1.35);
        SH.axeState = "stuck";
        audio.axeHit?.();
        G.eff?.jet(8, 0, SH.axePos.x, SH.axePos.y, SH.axePos.z, { v: [0, 1.1, 0], a: 1.5, s: 0.18, vie: 0.6, g: 1.2, c: "#c8b290" });
        G.secoue = Math.max(G.secoue || 0, 0.5 * (G.opt.fx || 1));
      } else {
        SH.axePos.copy(next);
        SH.axeModel.position.copy(SH.axePos);
        SH.axeModel.rotation.x -= dt * 16;
      }
    } else if (SH.axeState === "returning") {
      const prev = SH.axePos.clone();
      const hand = G.cam.position.clone();
      const toHand = hand.sub(SH.axePos);
      const dist = toHand.length();
      G.eff?.jet(2, 1, SH.axePos.x, SH.axePos.y, SH.axePos.z, { v: [0, 0.1, 0], a: 0.2, s: 0.06, vie: 0.22, g: 0, c: "#d95b38" });
      if (dist < 1.2) {
        SH.worldGroup.remove(SH.axeModel);
        SH.axeModel.position.set(0, 0, 0);
        SH.axeModel.rotation.set(0, 0, 0);
        SH.axeModel.scale.setScalar(1.0);
        if (curWeapon().id === "axe") {
          SH.vmGroup.add(SH.axeModel);
          SH.curModel = SH.axeModel;
          SH.axeModel.visible = true;
        }
        SH.axeState = "held";
        audio.axeHit?.();
        updateHUD();
      } else {
        SH.axePos.addScaledVector(toHand.normalize(), Math.min(dist, 36 * dt));
        // La hache inflige aussi des dégâts au rappel !
        const pvpRp = SH.mp?.checkAxeProjectileHit?.(prev, SH.axePos, 65, SH.axeHitSet);
        if (pvpRp) {
          audio.axeHit?.();
          triggerHitmarker(false, false);
        }
        SH.axeModel.position.copy(SH.axePos);
        SH.axeModel.rotation.x += dt * 20;
      }
    }
  }

  /* ---------- Écran & Barre de Chargement ---------- */
  function showLoader() {
    const ld = document.createElement("div");
    ld.id = "sh-loader";
    ld.innerHTML = `<div class="ld-box">
      <h1>La Porteuse</h1>
      <div class="ld-tag">Shooter · Destruction & Gravité · 4K</div>
      <div class="ld-track"><div class="ld-fill" id="sh-ld-fill"></div></div>
      <div class="ld-meta"><span id="sh-ld-lbl">Initialisation du moteur 3D...</span><span class="ld-pct" id="sh-ld-pct">0%</span></div>
    </div>`;
    document.body.appendChild(ld);
    const fill = ld.querySelector("#sh-ld-fill");
    const lbl = ld.querySelector("#sh-ld-lbl");
    const pct = ld.querySelector("#sh-ld-pct");
    const steps = [
      [18, "Préparation du rendu 4K..."],
      [42, "Assemblage des 15 armes gravées..."],
      [68, "Activation de la physique & gravité..."],
      [88, "Suppression du mode histoire (Sandbox)..."],
      [100, "Prêt à jouer !"]
    ];
    let i = 0;
    const step = () => {
      if (i >= steps.length) {
        setTimeout(() => ld.classList.add("done"), 260);
        return;
      }
      const [p, t] = steps[i++];
      fill.style.width = p + "%";
      pct.textContent = p + "%";
      lbl.textContent = t;
      setTimeout(step, 180);
    };
    setTimeout(step, 100);
  }

  /* ---------- Mode 4K / Perf (F8) ---------- */
  SH.mode4K = true;
  function apply4K(on) {
    SH.mode4K = on;
    try {
      const targetPR = on ? Math.min(Math.max(window.devicePixelRatio || 1, 2), 3) : 1;
      G.R.maxPR = targetPR;
      G.R.scale = on ? 1 : 0.85;
      G.R.r.setPixelRatio(targetPR);
      const sm = on ? 4096 : 1536;
      if (G.sun?.shadow && G.sun.shadow.mapSize.x !== sm) {
        G.sun.shadow.mapSize.set(sm, sm);
        G.sun.shadow.map?.dispose();
        G.sun.shadow.map = null;
      }
      G.R.post.ao = 1;
      G.R.resize();
      G.ui?.toast?.(on ? "Rendu 4K Ultra" : "Mode Performance", on ? "Résolution maximale · Ombres 4K" : "Optimisé 60 FPS");
    } catch (e) { console.warn("4K toggle:", e); }
  }
  function toggle4K() { apply4K(!SH.mode4K); }

  /* ---------- Suppression totale de l'histoire & des cinématiques ---------- */
  const origLoad = G.load.bind(G);
  G.load = function (ch, isTitle) {
    if (isTitle && (ch === 0 || ch === undefined)) ch = 1;
    origLoad(ch, isTitle);
    // Vide tous les éléments narratifs (interactions, échos, déclencheurs, herbier, entité)
    if (G.L) {
      G.L.inter = [];
      G.L.echoes = [];
      G.L.triggers = [];
      G.L.intro = null;
      G.L.entOn = () => false;
    }
    G.brain = null;
    G.po?.show(false);
    if (G.herbier) G.herbier.fl = [];
    // Supprime TOUT le brouillard globalement (PC & Mobile) pour une visibilité cristalline !
    if (LP.gt?.uFog) LP.gt.uFog.value = 0.0;
    if (LP.gt?.uFogH) LP.gt.uFogH.value = 0.0;
    if (G.scene?.fog) G.scene.fog.density = 0;
    if (G.R?.post) G.R.post.fog = 0;
    G.L?.group?.traverse?.((o) => {
      if (o.material?.uniforms?.uFog) o.material.uniforms.uFog.value = 0.0;
      if (o.isMesh && o.material?.transparent && !o.geometry?.index && o.geometry?.attributes?.position?.count > 100) {
        // Masque les nappes de brume / poussière flottantes
        if (o.position.y > 0.1 && o.scale.x > 10) o.visible = false;
      }
    });
    if (SH.destr) { SH.destr.cachedGroup = null; SH.destr.meshCache = []; }
    ensureMountainRing();
  };

  /* ---------- Couronne de montagnes gravées (bordure visuelle — NON grappinable, NON destructible) ---------- */
  function ensureMountainRing() {
    if (SH._mountainRing) return;
    const segs = 72;
    const positions = [];
    const normals = [];
    const heights = [];
    const indices = [];

    const hash = (a, b) => {
      const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };

    const rings = [
      { r: 128, base: -20, amp: 14, freq: 1 },
      { r: 158, base: 18,  amp: 28, freq: 2 },
      { r: 196, base: 34,  amp: 34, freq: 3 },
      { r: 240, base: -28, amp: 6,  freq: 1 }
    ];

    for (let ri = 0; ri < rings.length; ri++) {
      const rg = rings[ri];
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const n1 = Math.sin(ang * 5 + ri * 1.4) * 0.5 + 0.5;
        const n2 = Math.sin(ang * 13 - ri * 2.1) * 0.5 + 0.5;
        const n3 = hash(i % segs, ri + 7);
        const ridge = (n1 * 0.55 + n2 * 0.30 + n3 * 0.15);
        const rad = rg.r + (ri === 1 || ri === 2 ? (ridge - 0.5) * 18 : 0);
        const y = ri === 0 || ri === 3 ? rg.base : rg.base + ridge * rg.amp;
        positions.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
        normals.push(-Math.cos(ang) * 0.5, 0.85, -Math.sin(ang) * 0.5);
        heights.push(y);
      }
    }

    const row = segs + 1;
    for (let ri = 0; ri < rings.length - 1; ri++) {
      for (let i = 0; i < segs; i++) {
        const a = ri * row + i;
        const b = a + 1;
        const c = a + row;
        const dIdx = c + 1;
        indices.push(a, c, b, b, c, dIdx);
      }
    }

    const geo = new LP.BufferGeo();
    geo.setAttribute("position", new LP.FloatAttr(new Float32Array(positions), 3));
    geo.setAttribute("normal", new LP.FloatAttr(new Float32Array(normals), 3));
    geo.setAttribute("aH", new LP.FloatAttr(new Float32Array(heights), 1));
    geo.setIndex(new LP.FloatAttr(new Uint32Array(indices), 1));
    geo.computeVertexNormals();

    const mat = new LP.ShaderMat({
      glslVersion: LP.GLSL3,
      side: LP.DoubleSide,
      vertexShader: `
        in float aH;
        out vec3 vN;
        out vec3 vW;
        out float vH;
        void main() {
          vH = aH;
          vN = normalize(normalMatrix * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: `
        layout(location=0) out highp vec4 o;
        layout(location=1) out highp vec4 g;
        in vec3 vN;
        in vec3 vW;
        in float vH;
        void main() {
          vec3 n = normalize(vN);
          float diff = 0.42 + 0.58 * max(dot(n, normalize(vec3(0.45, 0.8, 0.35))), 0.0);
          float k = clamp((vH + 8.0) / 68.0, 0.0, 1.0);
          vec3 lowCol = vec3(0.10, 0.16, 0.15);
          vec3 midCol = vec3(0.20, 0.25, 0.23);
          vec3 topCol = vec3(0.56, 0.55, 0.48);
          vec3 col = mix(lowCol, midCol, smoothstep(0.0, 0.55, k));
          col = mix(col, topCol, smoothstep(0.58, 0.96, k));
          // Hachures gravées horizontales subtiles
          float hatch = smoothstep(0.45, 0.55, abs(fract(vW.y * 0.28) - 0.5) * 2.0);
          col *= mix(1.0, 0.84, hatch * 0.38);
          o = vec4(col * diff, 1.0);
          g = vec4(0.0);
        }`
    });

    const ring = new Mesh(geo, mat);
    ring.castShadow = false;
    ring.receiveShadow = false;
    ring.frustumCulled = false;
    ring.userData.noGrapple = true;
    ring.userData.noDestruct = true;
    G.scene.add(ring);
    SH._mountainRing = ring;
  }

  /* ---------- Points de spawn variés & sûrs autour de Valsourd ---------- */
  function pickSpawnPoint() {
    const base = G.L?.spawn || { x: 0, z: 0, y: 0 };
    const bx = base.x || 0, bz = base.z || 0;
    const candidates = [
      { x: bx,      z: bz,      a: Math.PI },
      { x: bx + 16, z: bz + 10, a: -2.2 },
      { x: bx - 16, z: bz + 12, a: 2.3 },
      { x: bx + 24, z: bz - 14, a: -0.9 },
      { x: bx - 22, z: bz - 12, a: 0.9 },
      { x: bx + 6,  z: bz + 28, a: Math.PI },
      { x: bx - 8,  z: bz - 28, a: 0.2 },
      { x: bx + 34, z: bz + 6,  a: -1.5 },
      { x: bx - 34, z: bz + 4,  a: 1.5 },
      { x: bx + 28, z: bz + 26, a: -2.4 },
      { x: bx - 26, z: bz + 28, a: 2.4 },
      { x: bx + 20, z: bz - 30, a: -0.5 },
      { x: bx - 20, z: bz - 30, a: 0.5 }
    ];
    const remotePts = SH.mp?.players ? [...SH.mp.players.values()].filter(p => p.alive) : [];
    const valid = [];
    for (let i = 0; i < candidates.length; i++) {
      if (i === SH.lastSpawnIdx && candidates.length > 1) continue;
      const c = candidates[i];
      if (Math.hypot(c.x, c.z) > (SH.maxArenaR || 112) - 10) continue;
      const y = G.ground(c.x, c.z, 2);
      if (G.L?.water?.(c.x, c.z) || G.L?.blocked?.(c.x, c.z)) continue;
      if (G.solid(c.x, c.z, 0.55, y + 0.35, y + 1.6)) continue;
      let minRemote = 999;
      for (const rp of remotePts) {
        const d = Math.hypot(rp.x - c.x, rp.z - c.z);
        if (d < minRemote) minRemote = d;
      }
      if (minRemote < 7) continue;
      valid.push({ idx: i, x: c.x, y, z: c.z, a: c.a });
    }
    const chosen = valid.length ? valid[Math.floor(Math.random() * valid.length)] : { idx: 0, x: bx, y: G.ground(bx, bz, 2), z: bz, a: base.a ?? Math.PI };
    SH.lastSpawnIdx = chosen.idx;
    return chosen;
  }

  function applySpawn(sp) {
    const pt = sp || pickSpawnPoint();
    G.place?.(pt);
    G.p.y = pt.y;
    SH.playerY = pt.y;
    SH.jumpY = 0;
    SH.vy = 0;
    SH.grounded = true;
    SH._roofCache = null;
    if (pt.a !== undefined) G.yaw = pt.a;
    G.snapCam?.();
  }

  // Lancement direct en mode jeu libre sur le VILLAGE (ch 1 = Valsourd, sec, maisons & toits !)
  G.start = async function (ch) {
    if (ch === undefined || ch === null || ch === 0) ch = 1;
    G.mode = "cine";
    G.skip = true;
    G.S.ch = ch;
    G.S.cp = null;
    G.ui?.show("title", false);
    G.ui?.cine(false);
    G.herbier?.ferme();
    G.load(ch);
    applySpawn(pickSpawnPoint());
    G.lou?.show(true);
    G.mode = "play";
    G.fadeT = 0;
    SH.spawnFresh = true;
    SH.prone = false;
    SH.sprint = false;
    SH.sprintHeld = false;
    G.crouchT = false;
    G.ui?.hud(true);
    G.snapCam();
    toggleArsenal(true, true);
  };

  // Ne jamais afficher de notes / cinématiques narratives
  G.cine = async function () { return; };

  /* ---------- Killcam Replay : arme du tueur + ralenti au tir mortel + accélération ---------- */
  function ensureKillcamVignette() {
    if (SH.kcVignette) return SH.kcVignette;
    const el = document.createElement("div");
    el.id = "sh-kc-fx";
    el.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:22;opacity:0;transition:opacity .12s;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 42%,rgba(14,8,6,0.72) 100%)";
    document.body.appendChild(el);
    SH.kcVignette = el;
    return el;
  }

  function attachKillcamWeapon(wpnIdx) {
    const kw = weapons[wpnIdx] || weapons[0];
    if (SH.kcModel) {
      SH.kcVmGroup.remove(SH.kcModel);
      if (SH.kcModelId && SH.kcModelId === curWeapon().id) {
        SH.vmGroup.add(SH.kcModel);
        SH.curModel = SH.kcModel;
      }
      SH.kcModel = null;
      SH.kcModelId = null;
    }
    const existing = SH.modelCache[kw.id];
    if (existing) {
      existing.parent?.remove(existing);
      existing.position.set(0, 0, 0);
      existing.rotation.set(0, 0, 0);
      existing.scale.setScalar(1);
      existing.visible = true;
      SH.kcVmGroup.add(existing);
      SH.kcModel = existing;
      SH.kcModelId = kw.id;
    } else if (window.shBuildWeaponModel) {
      const ph = window.shBuildWeaponModel(LP, kw);
      SH.kcVmGroup.add(ph);
      SH.kcModel = ph;
      SH.kcModelId = "__ph__";
      if (kw.glb && window.shLoadWeaponGLB) {
        window.shLoadWeaponGLB(LP, kw).then((mdl) => {
          SH.modelCache[kw.id] = mdl;
          if (SH.killcam?.active && SH.killcam.wpnIdx === wpnIdx) {
            attachKillcamWeapon(wpnIdx);
          }
        }).catch(() => {});
      }
    }
  }

  function startKillcamFX(kc) {
    ensureKillcamVignette();
    SH.autoAdsHoldT = 0;
    SH.adsK = 0;
    SH.kcShotAnimT = 0;
    SH.kcShotAnimDur = 0.45;
    SH.kcFlashT = 0;
    attachKillcamWeapon(kc.wpnIdx);
    SH.kcVmGroup.visible = true;
    SH.vmGroup.visible = false;
    if (G.lou?.g) {
      SH._louSavedRotX = G.lou.g.rotation.x;
      G.lou.pose = "stand";
    }
  }

  function stopKillcam() {
    if (SH.kcModel) {
      SH.kcVmGroup.remove(SH.kcModel);
      if (SH.kcModel.userData?.flash) SH.kcModel.userData.flash.visible = false;
      SH.kcModel.position.set(0, 0, 0);
      SH.kcModel.rotation.set(0, 0, 0);
      SH.kcModel.scale.setScalar(1);
      SH.kcModel.visible = true;
      if (SH.kcModelId && SH.kcModelId === curWeapon().id) {
        SH.vmGroup.add(SH.kcModel);
        SH.curModel = SH.kcModel;
      }
      SH.kcModel = null;
      SH.kcModelId = null;
    }
    // S'assure que notre arme est bien rattachée au viewmodel principal
    const cw = curWeapon();
    if (SH.modelCache[cw.id] && SH.modelCache[cw.id].parent !== SH.vmGroup) {
      SH.modelCache[cw.id].parent?.remove(SH.modelCache[cw.id]);
      SH.vmGroup.add(SH.modelCache[cw.id]);
      SH.curModel = SH.modelCache[cw.id];
    }
    SH.kcVmGroup.visible = false;
    SH.kcFlashT = 0;
    SH.kcShotAnimT = 0;
    SH.flashLight.intensity = 0;
    if (SH.kcVignette) SH.kcVignette.style.opacity = 0;
    if (G.lou?.g && SH._louSavedRotX !== undefined) {
      G.lou.g.rotation.x = SH._louSavedRotX;
      SH._louSavedRotX = undefined;
    }
    SH.killcam = null;
  }

  function sampleKillcamPose(kc, tAbs) {
    const arr = kc.samples;
    if (!arr || !arr.length) return null;
    if (tAbs <= arr[0].t) return { ...arr[0] };
    const last = arr[arr.length - 1];
    if (tAbs >= last.t) return { ...last };
    let i = 0;
    while (i < arr.length - 2 && arr[i + 1].t < tAbs) i++;
    const a = arr[i], b = arr[i + 1];
    const span = Math.max(0.0001, b.t - a.t);
    const f = clamp((tAbs - a.t) / span, 0, 1);
    const dyaw = Math.atan2(Math.sin(b.yaw - a.yaw), Math.cos(b.yaw - a.yaw));
    return {
      t: tAbs,
      x: a.x + (b.x - a.x) * f,
      y: a.y + (b.y - a.y) * f,
      z: a.z + (b.z - a.z) * f,
      yaw: a.yaw + dyaw * f,
      pitch: (a.pitch || 0) + ((b.pitch || 0) - (a.pitch || 0)) * f,
      crouch: f < 0.5 ? a.crouch : b.crouch,
      wpn: f < 0.5 ? a.wpn : b.wpn
    };
  }

  function triggerKillcamShotFX(kc, kw, isKillShot, fe) {
    SH.kcShotAnimDur = kw.id === "pompe" ? 0.55 : kw.id === "cadslop" ? 0.42 : kw.id === "axe" ? 0.36 : 0.14;
    SH.kcShotAnimT = SH.kcShotAnimDur;
    SH.kcFlashT = isKillShot ? 0.22 : 0.11;
    if (SH.kcModel?.userData?.flash) {
      const f = SH.kcModel.userData.flash;
      f.visible = true;
      f.rotation.z = Math.random() * Math.PI;
      f.scale.setScalar(isKillShot ? 1.45 : 1.0);
    }
    SH.flashLight.color.set(kw.theme || "#ffd479");
    SH.flashLight.intensity = isKillShot ? 7.5 : 4.0;
    // Traceur bien visible depuis l'arme du tueur jusqu'à notre corps
    const vp = kc.victimPos;
    G.cam.updateMatrixWorld?.(true);
    SH.kcVmGroup.updateMatrixWorld?.(true);
    const muzzle = SH.kcModel?.userData?.muzzle || [0, 0.04, -0.42];
    const from = V(muzzle[0], muzzle[1], muzzle[2]);
    if (SH.kcModel) from.applyMatrix4(SH.kcModel.matrixWorld);
    else from.copy(G.cam.position);
    const to = fe
      ? V(fe.ox + fe.dx * Math.min(28, kw.range || 28), fe.oy + fe.dy * Math.min(28, kw.range || 28), fe.oz + fe.dz * Math.min(28, kw.range || 28))
      : V(vp.x, vp.y + (kc.hs ? 1.55 : 1.05), vp.z);
    if (isKillShot && vp) to.set(vp.x, vp.y + (kc.hs ? 1.55 : 1.05), vp.z);
    spawnTracer(from, to, kw.tracer || "#ffd479", isKillShot ? 0.055 : 0.032);
    // Son grave de tir au ralenti
    if (isKillShot) {
      audio.tone?.(0, 0.34, "sawtooth", 145, 32, 0.34, true);
      audio.noiseBurst?.(0, 0.32, "lowpass", 1100, 140, 0.8, 0.32);
    } else {
      audio.noiseBurst?.(0, 0.14, "lowpass", 1200, 220, 0.9, 0.14);
    }
  }

  function tickKillcam(dt) {
    const kc = SH.killcam;
    if (!kc?.active) return;

    // Courbe de vitesse : approche vive -> RALENTI au moment du kill -> ACCÉLÉRATION après !
    if (kc.relT < -0.28) {
      kc.speed = 1.45;
    } else if (kc.relT <= 0.08) {
      kc.speed = 0.32;
    } else {
      const kAcc = clamp((kc.relT - 0.08) / 0.24, 0, 1);
      kc.speed = 0.32 + (2.15 - 0.32) * (kAcc * kAcc);
    }
    kc.relT = Math.min(kc.endRelT, kc.relT + dt * kc.speed);
    const tAbs = kc.tKill + kc.relT;
    const pose = sampleKillcamPose(kc, tAbs);
    if (pose) kc.curPose = pose;

    // Change l'arme affichée si le tueur a switch d'arme pendant le replay
    const kw = weapons[kc.wpnIdx] || weapons[0];
    if (SH.kcModel === null) attachKillcamWeapon(kc.wpnIdx);

    // Vignette : s'assombrit légèrement pendant le ralenti puis s'éclaircit quand ça s'accélère
    if (SH.kcVignette) {
      const slowK = kc.speed <= 0.55 ? 1.0 : clamp(1 - (kc.speed - 0.55) / 1.1, 0, 1);
      SH.kcVignette.style.opacity = (0.15 + slowK * 0.65).toFixed(2);
    }

    // Rejoue les tirs enregistrés du tueur à la bonne seconde (au ralenti !)
    for (let i = 0; i < kc.fires.length; i++) {
      if (kc.firedSet.has(i)) continue;
      const fe = kc.fires[i];
      if (tAbs >= fe.t) {
        kc.firedSet.add(i);
        const isKillShot = Math.abs(fe.t - kc.tKill) < 0.22 && !kc.killShotPlayed;
        if (isKillShot) kc.killShotPlayed = true;
        triggerKillcamShotFX(kc, weapons[fe.wpn] || kw, isKillShot, fe);
      }
    }
    // Garantit un tir visuel au moment exact relT >= 0 même si l'event réseau fire est arrivé juste en retard
    if (!kc.killShotPlayed && kc.relT >= 0) {
      kc.killShotPlayed = true;
      triggerKillcamShotFX(kc, kw, true, null);
    }

    // Positionne et anime l'arme du tueur en 1re personne (vise légèrement + recul au ralenti)
    const h = kw.hold || [0.23, -0.22, -0.35];
    const adsBlend = kc.relT > -0.65 && kc.relT < 0.25 ? 0.72 : 0.25;
    if (SH.kcShotAnimT > 0) SH.kcShotAnimT = Math.max(0, SH.kcShotAnimT - dt * Math.max(0.32, kc.speed));
    const sp = SH.kcShotAnimDur > 0 ? Math.sin(clamp(SH.kcShotAnimT / SH.kcShotAnimDur, 0, 1) * Math.PI) : 0;
    const isAxe = kw.id === "axe";
    SH.kcVmGroup.position.set(
      h[0] * (1 - adsBlend) - (isAxe ? sp * 0.30 : 0),
      h[1] * (1 - adsBlend) + (-0.165) * adsBlend + sp * (isAxe ? 0.06 : 0.045),
      h[2] - adsBlend * 0.05 + sp * (isAxe ? -0.15 : 0.16)
    );
    SH.kcVmGroup.rotation.set(
      isAxe ? -sp * 0.85 : sp * 0.28,
      0.06 * (1 - adsBlend) + (isAxe ? sp * 0.5 : 0),
      isAxe ? sp * 0.6 : 0
    );

    if (SH.kcFlashT > 0) {
      SH.kcFlashT -= dt * Math.max(0.4, kc.speed);
      if (SH.kcFlashT <= 0) {
        if (SH.kcModel?.userData?.flash) SH.kcModel.userData.flash.visible = false;
        SH.flashLight.intensity = 0;
      }
    }

    // Fait basculer légèrement notre avatar victime (Lou) au moment du tir mortel
    if (G.lou?.g && kc.relT >= 0) {
      const fallK = clamp(kc.relT / 0.22, 0, 1);
      G.lou.g.rotation.x = -fallK * 1.15;
    }
  }

  /* ---------- Reset de manche synchronisé (Solo + Serveur LAN) ---------- */
  function resetRoundLocal(num) {
    SH.round = num || SH.round;
    SH.roundTime = SH.roundDuration || 60;
    SH.mpDead = false;
    SH.spawnFresh = true;
    setStance("stand");
    stopKillcam();
    SH.destr?.rebuildWorld(true);
    for (const wp of weapons) SH.ammo[wp.id] = { mag: wp.mag, res: wp.reserve };
    SH.hp = SH.maxHp;
    applySpawn(pickSpawnPoint());
    SH._lastRoundSec = -1;
    showBanner("CARTE RESTAURÉE", `MANCHE ${SH.round}`, 2.4);
    audio.levelUp?.();
    SH.fun?.onRoundEnd?.(SH.round);
    renderWeaponDock();
    updateHUD();
  }

  /* ---------- API interne pour commandes tactiles & multijoueur ---------- */
  SH.api = {
    resetRound: resetRoundLocal,
    respawnRandom: () => applySpawn(pickSpawnPoint()),
    startKillcamFX,
    stopKillcam,
    openLoadout: (fromSpawn = false) => toggleArsenal(true, fromSpawn),
    syncFromServer,
    switchToSlot,
    swapSlot,
    setStance,
    toggleCrouch,
    toggleProne,
    toggleSprint,
    fireDown: () => { SH.shooting = true; SH.semiLock = false; SH.sprint = false; audio.ctx(); },
    fireUp: () => { SH.shooting = false; SH.semiLock = false; },
    adsDown: () => { SH.ads = true; SH.sprint = false; },
    adsUp: () => { SH.ads = false; SH.autoAdsHoldT = 0; },
    reload: () => startReload(),
    recallOrUse: () => {},
    throwAxe: () => {},
    prevWpn: () => swapSlot(),
    nextWpn: () => swapSlot(),
    spawnTracer, triggerHitmarker, addFeed
  };

  /* ---------- Écran d'accueil style jeu .io (ultra-propre & simple) ---------- */
  function setupMinimalTitle() {
    const titleEl = document.getElementById("title");
    if (!titleEl || titleEl.querySelector(".io-home")) return;
    const savedName = localStorage.getItem("porteuse.mp.name") || `Joueur-${Math.floor(100 + Math.random() * 899)}`;
    const card = document.createElement("div");
    card.className = "io-home";
    card.innerHTML = `
      <div class="io-brand">La Porteuse</div>
      <div class="io-tag">Arène FPS · PC & Mobile</div>
      <div class="io-pill"><i></i><span id="io-online">Serveur prêt</span></div>
      <input class="io-name" id="io-name-inp" maxlength="18" placeholder="Ton pseudo..." value="${savedName}">
      <button type="button" class="io-play" id="io-play-btn">MULTIJOUEUR</button>
      <div class="io-row-acts">
        <button type="button" class="io-sec" id="io-cfg-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          Réglages
        </button>
        <button type="button" class="io-sec" id="io-rank-btn">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v3a3 3 0 0 1-3 3M7 5H4v3a3 3 0 0 0 3 3"/></svg>
          Scores
        </button>
      </div>
    `;
    titleEl.appendChild(card);
    const inp = card.querySelector("#io-name-inp");
    inp.addEventListener("input", () => {
      const v = inp.value.trim().slice(0, 18);
      if (v) {
        localStorage.setItem("porteuse.mp.name", v);
        const mpInp = document.getElementById("mp-name");
        if (mpInp) mpInp.value = v;
        if (SH.mp) SH.mp.myName = v;
      }
    });
    card.querySelector("#io-play-btn").onclick = () => {
      audio.ctx?.();
      const v = (inp.value || "").trim().slice(0, 18);
      if (v) {
        localStorage.setItem("porteuse.mp.name", v);
        const mpInp = document.getElementById("mp-name");
        if (mpInp) mpInp.value = v;
        if (SH.mp) SH.mp.myName = v;
      }
      SH.mp?.toggleModal?.(true);
    };
    card.querySelector("#io-cfg-btn").onclick = () => SH.perf?.toggleModal?.(true);
    card.querySelector("#io-rank-btn").onclick = () => SH.fun?.toggleScoreboard?.(true);
    // Met à jour le nombre de joueurs en ligne
    setTimeout(async () => {
      try {
        const addr = SH.mp?.getAddr?.() || "151.240.30.16:10029";
        const r = await fetch(`http://${addr}/api/info`);
        const d = await r.json();
        const el = card.querySelector("#io-online");
        if (el && d?.ok) el.textContent = `${d.players} en ligne · ${d.rooms} partie(s)`;
      } catch {}
    }, 600);
  }

  /* ---------- Initialisation ---------- */
  showLoader();
  buildUI();
  setupMinimalTitle();
  SH.destr = window.ShDestruction ? new window.ShDestruction(LP, SH, audio) : null;
  SH.birds = window.ShBirds ? new window.ShBirds(LP, SH, audio) : null;
  SH.mobile = window.ShMobile ? new window.ShMobile(LP, SH) : null;
  SH.mp = window.ShMultiplayer ? new window.ShMultiplayer(LP, SH, audio) : null;
  SH.perf = window.ShPerf ? new window.ShPerf(LP, SH) : null;
  SH.fun = window.ShFun ? new window.ShFun(LP, SH, audio) : null;
  equipWeapon(idxById(SH.loadout[0]), false);
  const preloadRest = async () => {
    for (const w of weapons) {
      if (SH.modelCache[w.id] || !w.glb || !window.shLoadWeaponGLB) continue;
      if (SH.mobile?.isTouch && !SH.loadout.includes(w.id)) continue;
      try {
        const mdl = await window.shLoadWeaponGLB(LP, w);
        SH.modelCache[w.id] = mdl;
        if (curWeapon().id === w.id && SH.curModel !== mdl) {
          if (SH.curModel) SH.vmGroup.remove(SH.curModel);
          SH.curModel = mdl;
          SH.vmGroup.add(mdl);
        }
      } catch {}
    }
  };
  setTimeout(preloadRest, 400);
  if (!SH.mobile?.isTouch && !SH.perf) setTimeout(() => apply4K(false), 250);
  // Enregistre le Service Worker pour rendre l'app installable (PWA / PWABuilder APK)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
  console.log("%c[La Porteuse — Cross-Platform LAN PC/Mobile Prêt !]", "color:#4cff7a;font-weight:bold");
};