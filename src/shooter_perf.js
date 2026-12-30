/* ===== LA PORTEUSE — OPTIMISATION, PARAMÈTRES GRAPHIQUES & DIAGNOSTIC (F3 / F10) =====
 * - Vrais paramètres persistants (qualité, résolution, limite FPS, ombres, distance d'affichage,
 *   upscaling spatial + DynRes, effets caméra, sensibilité H / V / Visée)
 * - Evaluation honnête WebGL2 : DLSS / XeSS sont des API natives RTX/Vulkan non exposées par les navigateurs.
 *   Le mode "FSR / DynRes" utilise un vrai scaling de résolution dynamique + netteté WebGL2 compatible tous GPU.
 * - Overlay temps réel (F3) : FPS, Frametime ms, CPU ms, Ping ms, Perte paquets %, Joueurs, Mémoire JS MB.
 */
window.ShPerf = class {
  constructor(LP, SH) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.isTouch = (SH.device || "pc") !== "pc";

    const defaults = this.isTouch ? {
      preset: "balanced",
      resScale: 0.90,
      fpsCap: 60,
      shadow: 0,
      viewDist: 650,
      upscale: "off",
      camFx: false,
      sensX: 1.0,
      sensY: 0.9,
      sensAds: 0.6,
      showPerf: false
    } : {
      preset: "high",
      resScale: 0.95,
      fpsCap: 0,
      shadow: 1024,
      viewDist: 600,
      upscale: "off",
      camFx: true,
      sensX: 1.0,
      sensY: 1.0,
      sensAds: 0.55,
      showPerf: false
    };

    try {
      const saved = JSON.parse(localStorage.getItem("porteuse.perf.v2") || "null");
      this.cfg = saved ? { ...defaults, ...saved } : { ...defaults };
    } catch {
      this.cfg = { ...defaults };
    }
    // Empêche le flou extrême si une vieille config traîne
    if (this.isTouch && this.cfg.resScale < 0.78) this.cfg.resScale = 0.85;

    SH.perfCfg = this.cfg;
    this.modalOpen = false;
    this.fps = 60;
    this.frameMs = 16.6;
    this.cpuMs = 2.0;
    this.frames = 0;
    this.lastStatT = performance.now();
    this.lastFrameT = 0;
    this.lastDynT = 0;
    this.dynScale = this.cfg.resScale;
    this.dynSlow = 0;

    this.buildUI();
    this.applyAll(false);

    addEventListener("keydown", (e) => {
      if (e.code === "F3") {
        e.preventDefault();
        this.cfg.showPerf = !this.cfg.showPerf;
        this.save();
        this.elOverlay.classList.toggle("on", this.cfg.showPerf);
      } else if (e.code === "F10") {
        e.preventDefault();
        this.toggleModal(!this.modalOpen);
      }
    });
  }

  save() {
    try { localStorage.setItem("porteuse.perf.v2", JSON.stringify(this.cfg)); } catch {}
  }

  buildUI() {
    // Bouton RÉGLAGES compact (icône ⚙ discrète en haut à gauche)
    const btn = document.createElement("button");
    btn.id = "sh-perf-btn";
    btn.textContent = "⚙";
    btn.title = "Paramètres & Optimisation (F10)";
    btn.setAttribute("aria-label", "Réglages");
    btn.onclick = () => this.toggleModal(!this.modalOpen);
    document.body.appendChild(btn);
    this.elBtn = btn;

    // Puce live compacte FPS + Ping (toujours visible sur mobile en haut à droite sous munitions)
    const chip = document.createElement("div");
    chip.id = "sh-net-chip";
    chip.innerHTML = `<span id="nc-fps">60 FPS</span><span class="nc-dot">·</span><span id="nc-ping">LAN --</span>`;
    document.body.appendChild(chip);
    this.elChip = chip;

    // Overlay de diagnostic temps réel (F3)
    const ov = document.createElement("div");
    ov.id = "sh-perf-ov";
    ov.style.cssText = "position:fixed;left:28px;top:72px;z-index:34;min-width:190px;padding:8px 12px;background:#0b1414cc;border:1px solid #f0e7d044;border-left:3px solid #4cff7a;color:#f0e7d0;font:600 11px/1.55 monospace;pointer-events:none;display:none";
    ov.innerHTML = `
      <div>FPS : <b id="pf-fps">--</b> · <b id="pf-ms">-- ms</b></div>
      <div>CPU : <b id="pf-cpu">-- ms</b> · Éch : <b id="pf-sc">100%</b></div>
      <div>Ping : <b id="pf-ping">--</b> · Perte : <b id="pf-loss">0%</b></div>
      <div>Joueurs : <b id="pf-pl">1</b> · RAM : <b id="pf-mem">n/d</b></div>
    `;
    document.body.appendChild(ov);
    this.elOverlay = ov;
    this.elOverlay.style.display = this.cfg.showPerf ? "block" : "none";

    // Modal de paramètres graphiques & caméra
    const m = document.createElement("div");
    m.id = "sh-perf-modal";
    m.style.cssText = "position:fixed;inset:0;z-index:82;display:none;place-items:center;background:#0b1414e0;pointer-events:auto;padding:16px";
    m.innerHTML = `
      <div style="width:min(680px,96vw);max-height:90vh;overflow:auto;background:var(--paper,#f0e7d0);color:var(--ink,#12201f);padding:24px 28px;clip-path:polygon(0 1%,34% 0,72% .8%,100% 0,99.6% 52%,100% 99%,58% 100%,0 99%);box-shadow:0 24px 80px #000c;font-family:Familjen,sans-serif">
        <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #12201f33;padding-bottom:8px;margin-bottom:14px">
          <h2 style="font:400 30px Young Serif,serif;margin:0">Paramètres & Optimisation</h2>
          <span style="font:700 11px Familjen;opacity:.7">F10 Menu · F3 Stats</span>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;font-size:12px">
          <div>
            <label style="display:block;font-weight:700;margin-top:8px">Profil de qualité</label>
            <select id="pf-preset" style="width:100%;padding:7px;border:1.5px solid #12201f55;background:#fff8">
              <option value="perf">Performance (Net & Fluide Mobile)</option>
              <option value="balanced">Équilibré (Recommandé Mobile)</option>
              <option value="high">Qualité (Tablette / PC)</option>
              <option value="ultra">Ultra 4K (PC puissant)</option>
            </select>

            <label style="display:block;font-weight:700;margin-top:10px">Résolution de rendu : <span id="pf-res-v">90%</span></label>
            <input type="range" id="pf-res" min="0.75" max="1.0" step="0.05" style="width:100%">

            <label style="display:block;font-weight:700;margin-top:10px">Limite de FPS</label>
            <select id="pf-cap" style="width:100%;padding:7px;border:1.5px solid #12201f55;background:#fff8">
              <option value="0">Illimité (V-Sync écran)</option>
              <option value="144">144 FPS</option>
              <option value="120">120 FPS</option>
              <option value="60">60 FPS</option>
              <option value="30">30 FPS (Éco batterie)</option>
            </select>

            <label style="display:block;font-weight:700;margin-top:10px">Qualité des ombres</label>
            <select id="pf-shd" style="width:100%;padding:7px;border:1.5px solid #12201f55;background:#fff8">
              <option value="0">Désactivées</option>
              <option value="512">Basse (512)</option>
              <option value="1024">Moyenne (1024)</option>
              <option value="2048">Élevée (2048)</option>
              <option value="4096">Ultra 4K (4096)</option>
            </select>
          </div>

          <div>
            <label style="display:block;font-weight:700;margin-top:8px">Upscaling (Compatibilité WebGL2)</label>
            <select id="pf-up" style="width:100%;padding:7px;border:1.5px solid #12201f55;background:#fff8">
              <option value="off">Désactivé (Image native)</option>
              <option value="dynres">DynRes Spatial (WebGL2 réel, tous GPU)</option>
            </select>
            <div style="font-size:10px;opacity:.72;margin-top:3px">DLSS / XeSS ne sont pas exposés par les navigateurs WebGL2 (uniquement API natives RTX/Vulkan). Aucune fausse option n'est activée.</div>

            <label style="display:block;font-weight:700;margin-top:10px">Distance d'affichage : <span id="pf-dist-v">650 m</span></label>
            <input type="range" id="pf-dist" min="200" max="900" step="50" style="width:100%">

            <label style="display:block;font-weight:700;margin-top:10px">Sensibilité</label>
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-top:4px">
              <div><span class="pf-sublbl">Hor.</span><input type="number" id="pf-sx" min="0.2" max="4" step="0.1" style="width:100%;padding:6px"></div>
              <div><span class="pf-sublbl">Vert.</span><input type="number" id="pf-sy" min="0.2" max="4" step="0.1" style="width:100%;padding:6px"></div>
              <div><span class="pf-sublbl">ADS</span><input type="number" id="pf-sa" min="0.1" max="2" step="0.1" style="width:100%;padding:6px"></div>
            </div>

            <label style="display:flex;align-items:center;gap:8px;font-weight:700;margin-top:12px;cursor:pointer">
              <input type="checkbox" id="pf-fx"> Effets caméra (secousse / head-bob)
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-weight:700;margin-top:6px;cursor:pointer">
              <input type="checkbox" id="pf-ov"> Overlay diagnostic temps réel (F3)
            </label>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-top:18px;border-top:1.5px solid #12201f33;padding-top:12px">
          <button id="pf-edit-touch" style="display:${this.isTouch ? "inline-block" : "none"};padding:9px 16px;background:transparent;color:#12201f;border:1.5px solid #12201f;font:700 12px Familjen;letter-spacing:.08em;text-transform:uppercase;cursor:pointer">Personnaliser les boutons</button>
          <button id="pf-close" style="padding:9px 20px;background:#ff3b1f;color:#f0e7d0;border:0;font:700 12px Familjen;letter-spacing:.1em;text-transform:uppercase;cursor:pointer;margin-left:auto">Appliquer & Fermer</button>
        </div>
      </div>
    `;
    document.body.appendChild(m);
    this.elModal = m;

    const $ = (id) => m.querySelector("#" + id);
    $("pf-preset").value = this.cfg.preset;
    $("pf-res").value = this.cfg.resScale;
    $("pf-res-v").textContent = Math.round(this.cfg.resScale * 100) + "%";
    $("pf-cap").value = this.cfg.fpsCap;
    $("pf-shd").value = this.cfg.shadow;
    $("pf-up").value = this.cfg.upscale;
    $("pf-dist").value = this.cfg.viewDist;
    $("pf-dist-v").textContent = this.cfg.viewDist + " m";
    $("pf-sx").value = this.cfg.sensX;
    $("pf-sy").value = this.cfg.sensY;
    $("pf-sa").value = this.cfg.sensAds;
    $("pf-fx").checked = !!this.cfg.camFx;
    $("pf-ov").checked = !!this.cfg.showPerf;

    $("pf-preset").onchange = () => {
      const p = $("pf-preset").value;
      const presets = {
        perf:     { resScale: 0.85, shadow: 0,    viewDist: 500, upscale: "off",    camFx: false },
        balanced: { resScale: 0.90, shadow: 0,    viewDist: 650, upscale: "off",    camFx: false },
        high:     { resScale: 1.00, shadow: 1024, viewDist: 650, upscale: "off",    camFx: true  },
        ultra:    { resScale: 1.00, shadow: 4096, viewDist: 750, upscale: "off",    camFx: true  }
      };
      Object.assign(this.cfg, { preset: p, ...(presets[p] || presets.balanced) });
      this.dynScale = this.cfg.resScale;
      $("pf-res").value = this.cfg.resScale;
      $("pf-res-v").textContent = Math.round(this.cfg.resScale * 100) + "%";
      $("pf-shd").value = this.cfg.shadow;
      $("pf-up").value = this.cfg.upscale;
      $("pf-dist").value = this.cfg.viewDist;
      $("pf-dist-v").textContent = this.cfg.viewDist + " m";
      $("pf-fx").checked = !!this.cfg.camFx;
      this.save();
      this.applyAll(true);
    };

    $("pf-edit-touch")?.addEventListener("click", () => {
      this.toggleModal(false);
      this.SH.mobile?.setEditing?.(true);
    });

    $("pf-res").oninput = () => { this.cfg.resScale = parseFloat($("pf-res").value); $("pf-res-v").textContent = Math.round(this.cfg.resScale * 100) + "%"; };
    $("pf-dist").oninput = () => { this.cfg.viewDist = parseInt($("pf-dist").value, 10); $("pf-dist-v").textContent = this.cfg.viewDist + " m"; };

    $("pf-close").onclick = () => {
      this.cfg.fpsCap = parseInt($("pf-cap").value, 10) || 0;
      this.cfg.shadow = parseInt($("pf-shd").value, 10) || 0;
      this.cfg.upscale = $("pf-up").value;
      this.cfg.sensX = Math.max(0.2, Math.min(4, parseFloat($("pf-sx").value) || 1));
      this.cfg.sensY = Math.max(0.2, Math.min(4, parseFloat($("pf-sy").value) || 1));
      this.cfg.sensAds = Math.max(0.1, Math.min(2, parseFloat($("pf-sa").value) || 0.55));
      this.cfg.camFx = $("pf-fx").checked;
      this.cfg.showPerf = $("pf-ov").checked;
      this.dynScale = this.cfg.resScale;
      this.save();
      this.applyAll(true);
      this.toggleModal(false);
    };
  }

  toggleModal(open) {
    this.modalOpen = open;
    this.SH.perfModalOpen = open;
    this.elModal.style.display = open ? "grid" : "none";
    if (open) {
      document.exitPointerLock?.();
      if (this.G.mode === "play") this.G.mode = "note";
    } else if (this.G.mode === "note" && !this.SH.mpModalOpen && !this.SH.arsenalOpen) {
      this.G.mode = "play";
      if (!this.isTouch) this.G.lock?.();
    }
  }

  applyAll(notify = false) {
    const G = this.G;
    if (!G?.R) return;
    try {
      const nativePR = window.devicePixelRatio || 1;
      let targetPR;
      if (this.cfg.preset === "ultra") targetPR = Math.min(Math.max(nativePR, 2), 3);
      else if (this.isTouch) {
        const cap = this.cfg.preset === "high" ? 1.75 : this.cfg.preset === "perf" ? 1.25 : 1.5;
        targetPR = Math.min(nativePR, cap);
      } else {
        targetPR = Math.min(nativePR, 2);
      }
      G.R.maxPR = targetPR;
      G.R.scale = Math.max(this.isTouch ? 0.78 : 0.65, this.dynScale);
      G.R.r.setPixelRatio(targetPR);
      if (G.R.post) {
        const lightPost = this.isTouch || this.cfg.preset === "perf";
        G.R.post.ao = lightPost ? 0 : 1;
        G.R.post.ray = lightPost ? 0 : (G.R.post.ray ?? 0);
        G.R.post.dof = lightPost ? 0 : (G.R.post.dof ?? 0);
        G.R.post.fog = 0;
        if (this.isTouch) G.R.post.gam = 0.84;
      }

      if (G.sun) {
        G.sun.castShadow = this.cfg.shadow > 0;
        if (G.R?.r?.shadowMap) {
          G.R.r.shadowMap.enabled = this.cfg.shadow > 0;
          G.R.r.shadowMap.autoUpdate = this.cfg.shadow > 0;
        }
        if (this.cfg.shadow > 0 && G.sun.shadow.mapSize.x !== this.cfg.shadow) {
          G.sun.shadow.mapSize.set(this.cfg.shadow, this.cfg.shadow);
          G.sun.shadow.map?.dispose();
          G.sun.shadow.map = null;
        }
        if (this.isTouch) G.sun.intensity = Math.max(G.sun.intensity || 2, 3.8);
      }
      if (this.isTouch && G.hemi) {
        G.hemi.intensity = Math.max(G.hemi.intensity || 1.2, 2.5);
      }
      if (G.cam && G.cam.far !== this.cfg.viewDist) {
        G.cam.far = this.cfg.viewDist;
        G.cam.updateProjectionMatrix();
      }
      G.opt.fx = this.cfg.camFx ? 1 : 0;
      G.R.resize();
      this.elOverlay.style.display = this.cfg.showPerf ? "block" : "none";
      if (notify) G.ui?.toast?.("Paramètres appliqués", `${this.cfg.preset.toUpperCase()} · ${Math.round(G.R.scale * 100)}%`);
    } catch (e) { console.warn("applyAll:", e); }
  }

  shouldSkipFrame(now) {
    if (!this.cfg.fpsCap || this.cfg.fpsCap <= 0) return false;
    const minMs = 1000 / this.cfg.fpsCap;
    if (now - this.lastFrameT < minMs - 0.5) return true;
    this.lastFrameT = now;
    return false;
  }

  recordTick(cpuStartMs) {
    const now = performance.now();
    this.cpuMs = this.cpuMs * 0.85 + (now - cpuStartMs) * 0.15;
    this.frames++;
    const elapsed = now - this.lastStatT;
    if (elapsed >= 500) {
      this.fps = Math.round((this.frames * 1000) / elapsed);
      this.frameMs = elapsed / Math.max(1, this.frames);
      this.frames = 0;
      this.lastStatT = now;

      // DynRes réel (uniquement si activé, plancher 0.78 pour rester NET + cooldown 4s pour zéro saccade !)
      if (this.cfg.upscale === "dynres" && now - this.lastDynT > 4000) {
        if (this.fps < 38 && this.dynScale > 0.78) {
          this.dynScale = Math.max(0.78, +(this.dynScale - 0.05).toFixed(2));
          this.G.R.scale = this.dynScale; this.G.R.resize();
          this.lastDynT = now;
        } else if (this.fps > 55 && this.dynScale < this.cfg.resScale) {
          this.dynScale = Math.min(this.cfg.resScale, +(this.dynScale + 0.05).toFixed(2));
          this.G.R.scale = this.dynScale; this.G.R.resize();
          this.lastDynT = now;
        }
      }

      // Puce compacte FPS + Ping (toujours lisible en haut à droite)
      const ncFps = document.getElementById("nc-fps");
      const ncPing = document.getElementById("nc-ping");
      if (ncFps) ncFps.textContent = `${this.fps} FPS`;
      if (ncPing) ncPing.textContent = this.SH.mp?.pingMs != null ? `${this.SH.mp.pingMs} ms` : "SOLO";

      if (this.cfg.showPerf) {
        const $ = (id) => document.getElementById(id);
        if ($("pf-fps")) $("pf-fps").textContent = this.fps;
        if ($("pf-ms")) $("pf-ms").textContent = this.frameMs.toFixed(1) + " ms";
        if ($("pf-cpu")) $("pf-cpu").textContent = this.cpuMs.toFixed(1) + " ms";
        if ($("pf-sc")) $("pf-sc").textContent = Math.round(this.dynScale * 100) + "%";
        if ($("pf-ping")) $("pf-ping").textContent = this.SH.mp?.pingMs != null ? this.SH.mp.pingMs + " ms" : "--";
        if ($("pf-loss")) $("pf-loss").textContent = (this.SH.mp?.lossPct ?? 0).toFixed(1) + "%";
        if ($("pf-pl")) $("pf-pl").textContent = this.SH.mp?.roomCode ? (this.SH.mp.players.size + 1) : 1;
        if ($("pf-mem")) {
          const mem = performance.memory?.usedJSHeapSize;
          $("pf-mem").textContent = mem ? Math.round(mem / 1048576) + " MB" : "n/d";
        }
      }
    }
  }
};
