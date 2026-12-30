/* ===== LA PORTEUSE — DÉTECTION APPAREIL, OPTIMISATION MOBILE & COMMANDES TACTILES ===== */
window.ShMobile = class {
  constructor(LP, SH) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.device = this.detectDevice();
    this.isTouch = this.device !== "pc";
    this.editing = false;
    this.lookTouchId = null;
    this.lastLookX = 0;
    this.lastLookY = 0;
    this.joyTouchId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.scale = 1.0;

    SH.device = this.device;
    document.documentElement.dataset.device = this.device;

    this.buildUI();
    this.loadLayout();
    this.applyOrientation();
    addEventListener("resize", () => this.applyOrientation());
    addEventListener("orientationchange", () => setTimeout(() => this.applyOrientation(), 150));

    if (this.isTouch) {
      setTimeout(() => this.applyMobilePerf(), 350);
    }
  }

  detectDevice() {
    const coarse = window.matchMedia?.("(pointer: coarse)")?.matches || false;
    const touch = (navigator.maxTouchPoints || 0) > 0 || ("ontouchstart" in window);
    const ua = navigator.userAgent || "";
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && touch);
    const isTabletUA = /Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua));
    const isPhoneUA = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);
    if (isPhoneUA) return "phone";
    if (isIpad || isTabletUA) return "tablet";
    if ((coarse || touch) && minDim < 600) return "phone";
    if ((coarse || touch) && minDim < 920) return "tablet";
    return "pc";
  }

  applyMobilePerf() {
    const G = this.G;
    if (!G || !G.R) return;
    try {
      if (this.SH.perf?.applyAll) {
        this.SH.perf.applyAll(false);
      } else {
        const nativePR = window.devicePixelRatio || 1;
        const pr = Math.min(nativePR, this.device === "tablet" ? 1.75 : 1.5);
        G.R.maxPR = pr;
        G.R.scale = this.device === "tablet" ? 0.95 : 0.90;
        G.R.r.setPixelRatio(pr);
        G.R.resize();
      }
      if (G.sun) { G.sun.castShadow = false; G.sun.intensity = Math.max(G.sun.intensity || 2, 3.8); }
      if (G.hemi) { G.hemi.intensity = Math.max(G.hemi.intensity || 1.2, 2.5); }
      if (G.spot) { G.spot.castShadow = false; G.spot.intensity = 0; }
      if (G.pluie) G.pluie.visible = false;
      if (G.pool) for (const l of G.pool) l.intensity = 0;
      if (G.R.post) { G.R.post.ao = 0; G.R.post.ray = 0; G.R.post.dof = 0; G.R.post.fog = 0; G.R.post.gam = 0.84; }
      if (this.LP.gt?.uFog) this.LP.gt.uFog.value = 0.0;
      if (this.LP.gt?.uFogH) this.LP.gt.uFogH.value = 0.0;
      if (G.scene?.fog) G.scene.fog.density = 0;
      if (this.SH.destr) { this.SH.destr.maxShards = 28; this.SH.destr.maxDecals = 24; this.SH.destr.maxCracks = 32; }
      this.SH.mode4K = false;
    } catch (e) { console.warn("Mobile perf:", e); }
  }

  applyOrientation() {
    const portrait = window.innerHeight > window.innerWidth;
    if (this.elOrient) {
      this.elOrient.classList.toggle("on", this.isTouch && portrait && this.G.mode === "play");
    }
    this.updateVisibility();
  }

  buildUI() {
    const root = document.createElement("div");
    root.innerHTML = `
      <div id="sh-orient"><div><h2>Tourne ton appareil</h2><p>Mode paysage recommandé pour jouer à La Porteuse sur mobile.</p></div></div>
      <div id="sh-touch-bar">
        <span>Édition tactile</span>
        <label>Taille <input type="range" id="tb-scale" min="0.7" max="1.4" step="0.05" value="1"></label>
        <button id="tb-reset">Réinitialiser</button>
        <button class="sig" id="tb-done">Valider</button>
      </div>
      <div id="sh-touch">
        <div id="sh-look-zone"></div>
        <div id="sh-joy" data-drag="joy">
          <div class="joy-ring"></div>
          <div class="joy-arr n"></div><div class="joy-arr s"></div>
          <div class="joy-arr w"></div><div class="joy-arr e"></div>
          <div id="sh-joy-knob"></div>
        </div>
        <button class="sh-tbtn sprint" id="tb-sprint" data-drag="sprint" aria-label="Sprint">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 14l5-5 5 5"/><path d="M7 20l5-5 5 5"/></svg>
          <span>RUN</span>
        </button>
        <button class="sh-tbtn fire" id="tb-fire" data-drag="fire" aria-label="Tirer">
          <svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.2c-1.8 0-3 2.4-3 5.2V18h6V7.4c0-2.8-1.2-5.2-3-5.2zM8.4 19.2h7.2v2.2H8.4z"/></svg>
          <span>TIR</span>
        </button>
        <button class="sh-tbtn ads" id="tb-ads" data-drag="ads" aria-label="Viser">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="7.5"/><path d="M12 2v4.5M12 17.5V22M2 12h4.5M17.5 12H22"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/></svg>
          <span>VISER</span>
        </button>
        <button class="sh-tbtn swap" id="tb-swap" data-drag="swap" aria-label="Changer d'arme">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13l-3.5-3.5"/><path d="M20 16H7l3.5 3.5"/></svg>
          <span>1/2</span>
        </button>
        <button class="sh-tbtn jump" id="tb-jump" data-drag="jump" aria-label="Sauter">
          <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="14.2" cy="5.1" r="2.1"/><path d="M9.8 10.6l3.3-2 3.1 2.2 2.4-.9.6 1.7-3 1.2-1.8-1.2-1.5 2.7 3.3 2.3-1.1 1.6-3.7-2.6-1.8 3.6-1.9-.9 2-4.2-2.6-1.2-1.9 2.4-1.5-1.1 2.7-3.4 3.4 1.3z"/></svg>
          <span>SAUT</span>
        </button>
        <button class="sh-tbtn reload" id="tb-reload" data-drag="reload" aria-label="Recharger">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v4.5h-4.5"/></svg>
          <span>RECH</span>
        </button>
        <button class="sh-tbtn crouch" id="tb-crouch" data-drag="crouch" aria-label="Accroupir">
          <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="13.5" cy="6.2" r="2.1"/><path d="M9.8 11.4l2.8-1.9 3.6 1.5 1.8-.6.6 1.7-2.5.9-2.2-.8-1.4 2.4 3.7 1.3v4.4h-2v-2.9l-4.2-1.2-1.5 3.2-1.9-.9 2-4.6z"/></svg>
          <span>ACC</span>
        </button>
        <button class="sh-tbtn prone" id="tb-prone" data-drag="prone" aria-label="S'allonger">
          <svg viewBox="0 0 24 24" fill="currentColor"><circle cx="18.2" cy="13.8" r="2"/><path d="M3 16.5h13.5v2.2H3zM9.2 14l4.5-.8 1.5 2.4h-6z"/></svg>
          <span>ALL</span>
        </button>
      </div>
    `;
    document.body.appendChild(root);
    this.elTouch = document.getElementById("sh-touch");
    this.elOrient = document.getElementById("sh-orient");
    this.elBar = document.getElementById("sh-touch-bar");
    this.elJoy = document.getElementById("sh-joy");
    this.elKnob = document.getElementById("sh-joy-knob");
    this.elLook = document.getElementById("sh-look-zone");

    this.bindJoystick();
    this.bindLookZone();
    this.bindButtons();
    this.bindEditor();
  }

  updateVisibility() {
    if (!this.elTouch) return;
    const on = this.isTouch && this.G.mode === "play" && !this.SH.arsenalOpen && !this.SH.gameOver && !this.SH.mpModalOpen;
    this.elTouch.classList.toggle("on", on);
  }

  bindJoystick() {
    this.elJoy.addEventListener("touchstart", (e) => {
      if (this.editing) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const r = this.elJoy.getBoundingClientRect();
      this.joyCenter = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    this.elJoy.addEventListener("touchmove", (e) => {
      if (this.editing) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) this.updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.elKnob.style.transform = "translate(0,0)";
          this.G.keys.KeyW = this.G.keys.KeyS = this.G.keys.KeyA = this.G.keys.KeyD = 0;
        }
      }
    };
    this.elJoy.addEventListener("touchend", end);
    this.elJoy.addEventListener("touchcancel", end);
  }

  updateJoy(cx, cy) {
    const maxR = 46;
    let dx = cx - this.joyCenter.x;
    let dy = cy - this.joyCenter.y;
    const d = Math.hypot(dx, dy);
    if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
    this.elKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.G.keys.KeyA = dx < -14 ? 1 : 0;
    this.G.keys.KeyD = dx > 14 ? 1 : 0;
    this.G.keys.KeyW = dy < -14 ? 1 : 0;
    this.G.keys.KeyS = dy > 14 ? 1 : 0;
  }

  bindLookZone() {
    this.elLook.addEventListener("touchstart", (e) => {
      if (this.editing) return;
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastLookX = t.clientX;
      this.lastLookY = t.clientY;
    }, { passive: true });

    this.elLook.addEventListener("touchmove", (e) => {
      if (this.editing) return;
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          const dx = t.clientX - this.lastLookX;
          const dy = t.clientY - this.lastLookY;
          this.lastLookX = t.clientX;
          this.lastLookY = t.clientY;
          const cfg = this.SH.perfCfg || { sensX: 1, sensY: 0.9, sensAds: 0.6 };
          const adsM = this.SH.ads ? (cfg.sensAds || 0.6) : 1.0;
          const base = 0.0046 * (this.G.opt?.sens || 1) * adsM;
          this.G.yaw -= dx * base * (cfg.sensX || 1);
          this.G.pitch = this.LP.clamp(this.G.pitch + dy * base * (cfg.sensY || 0.9), -0.85, 1.05);
        }
      }
    }, { passive: false });

    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) this.lookTouchId = null;
      }
    };
    this.elLook.addEventListener("touchend", end);
    this.elLook.addEventListener("touchcancel", end);
  }

  bindButtons() {
    const bindTap = (id, onDown, onUp) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("touchstart", (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation(); el.classList.add("down"); onDown?.();
      }, { passive: false });
      const up = (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation(); el.classList.remove("down"); onUp?.();
      };
      el.addEventListener("touchend", up, { passive: false });
      el.addEventListener("touchcancel", up, { passive: false });
      el.addEventListener("click", (e) => { if (this.editing) return; e.preventDefault(); });
    };

    // Bouton TIR multi-touch + look intégré
    const fireEl = document.getElementById("tb-fire");
    if (fireEl) {
      let fId = null, fx = 0, fy = 0;
      fireEl.addEventListener("touchstart", (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation();
        for (const t of e.changedTouches) {
          if (fId === null) {
            fId = t.identifier; fx = t.clientX; fy = t.clientY;
            fireEl.classList.add("down");
            this.SH.api?.fireDown?.();
          }
        }
      }, { passive: false });
      fireEl.addEventListener("touchmove", (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === fId) {
            const adsM = this.SH.ads ? (this.SH.perfCfg?.sensAds || 0.65) : 1.0;
            const sens = 0.0052 * (this.G.opt?.sens || 1) * adsM;
            this.G.yaw -= (t.clientX - fx) * sens;
            this.G.pitch = this.LP.clamp(this.G.pitch + (t.clientY - fy) * sens, -0.85, 1.05);
            fx = t.clientX; fy = t.clientY;
          }
        }
      }, { passive: false });
      const fEnd = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === fId) {
            fId = null; fireEl.classList.remove("down");
            this.SH.api?.fireUp?.();
          }
        }
      };
      fireEl.addEventListener("touchend", fEnd, { passive: false });
      fireEl.addEventListener("touchcancel", fEnd, { passive: false });
      fireEl.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
    }

    // Bouton VISER toggle + look intégré
    const adsEl = document.getElementById("tb-ads");
    if (adsEl) {
      let aId = null, ax = 0, ay = 0;
      adsEl.addEventListener("touchstart", (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation();
        for (const t of e.changedTouches) {
          if (aId === null) {
            aId = t.identifier; ax = t.clientX; ay = t.clientY;
            const nextAds = !this.SH.ads;
            if (nextAds) this.SH.api?.adsDown?.();
            else this.SH.api?.adsUp?.();
            adsEl.classList.toggle("active", nextAds);
            adsEl.classList.add("down");
          }
        }
      }, { passive: false });
      adsEl.addEventListener("touchmove", (e) => {
        if (this.editing) return;
        e.preventDefault(); e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === aId) {
            const adsM = this.SH.ads ? (this.SH.perfCfg?.sensAds || 0.65) : 1.0;
            const sens = 0.0052 * (this.G.opt?.sens || 1) * adsM;
            this.G.yaw -= (t.clientX - ax) * sens;
            this.G.pitch = this.LP.clamp(this.G.pitch + (t.clientY - ay) * sens, -0.85, 1.05);
            ax = t.clientX; ay = t.clientY;
          }
        }
      }, { passive: false });
      const aEnd = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === aId) {
            aId = null; adsEl.classList.remove("down");
            adsEl.classList.toggle("active", !!this.SH.ads);
          }
        }
      };
      adsEl.addEventListener("touchend", aEnd, { passive: false });
      adsEl.addEventListener("touchcancel", aEnd, { passive: false });
      adsEl.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); });
    }

    bindTap("tb-jump", () => {
      if (this.SH.prone || this.G.crouchT) { this.SH.api?.setStance?.("stand"); }
      this.G.keys.Space = 1;
    }, () => { this.G.keys.Space = 0; });
    bindTap("tb-reload", () => this.SH.api?.reload?.());
    bindTap("tb-swap", () => this.SH.api?.swapSlot?.());
    bindTap("tb-crouch", () => this.SH.api?.toggleCrouch?.());
    bindTap("tb-prone", () => this.SH.api?.toggleProne?.());
    bindTap("tb-sprint", () => this.SH.api?.toggleSprint?.());
  }

  bindEditor() {
    const scaleInput = document.getElementById("tb-scale");
    scaleInput?.addEventListener("input", () => {
      this.scale = parseFloat(scaleInput.value) || 1;
      this.applyScale();
    });
    document.getElementById("tb-reset")?.addEventListener("click", () => {
      localStorage.removeItem("porteuse.touch.layout");
      location.reload();
    });
    document.getElementById("tb-done")?.addEventListener("click", () => {
      this.saveLayout();
      this.setEditing(false);
    });

    this.elTouch.querySelectorAll("[data-drag]").forEach((el) => {
      let dragging = false, ox = 0, oy = 0;
      const start = (cx, cy) => {
        if (!this.editing) return;
        dragging = true;
        const r = el.getBoundingClientRect();
        ox = cx - r.left; oy = cy - r.top;
      };
      const move = (cx, cy) => {
        if (!dragging || !this.editing) return;
        el.style.left = (cx - ox) + "px";
        el.style.top = (cy - oy) + "px";
        el.style.right = "auto";
        el.style.bottom = "auto";
      };
      const end = () => { dragging = false; };
      el.addEventListener("touchstart", (e) => { if (!this.editing) return; e.preventDefault(); const t = e.touches[0]; start(t.clientX, t.clientY); }, { passive: false });
      el.addEventListener("touchmove", (e) => { if (!this.editing) return; e.preventDefault(); const t = e.touches[0]; move(t.clientX, t.clientY); }, { passive: false });
      el.addEventListener("touchend", end);
      el.addEventListener("mousedown", (e) => start(e.clientX, e.clientY));
      addEventListener("mousemove", (e) => move(e.clientX, e.clientY));
      addEventListener("mouseup", end);
    });
  }

  setEditing(on) {
    this.editing = on;
    this.elTouch.classList.toggle("editing", on);
    this.elBar.classList.toggle("on", on);
  }

  applyScale() {
    this.elTouch.querySelectorAll("[data-drag]").forEach((el) => {
      el.style.transform = `scale(${this.scale})`;
      el.style.transformOrigin = "center";
    });
  }

  saveLayout() {
    const pos = {};
    this.elTouch.querySelectorAll("[data-drag]").forEach((el) => {
      const r = el.getBoundingClientRect();
      pos[el.dataset.drag] = { left: r.left, top: r.top };
    });
    localStorage.setItem("porteuse.touch.layout", JSON.stringify({ scale: this.scale, pos }));
  }

  loadLayout() {
    try {
      const data = JSON.parse(localStorage.getItem("porteuse.touch.layout") || "null");
      if (!data) return;
      if (data.scale) {
        this.scale = data.scale;
        const si = document.getElementById("tb-scale");
        if (si) si.value = data.scale;
        this.applyScale();
      }
      for (const [k, v] of Object.entries(data.pos || {})) {
        const el = this.elTouch.querySelector(`[data-drag="${k}"]`);
        if (el) {
          el.style.left = v.left + "px";
          el.style.top = v.top + "px";
          el.style.right = "auto";
          el.style.bottom = "auto";
        }
      }
    } catch {}
  }

  tick() {
    if (this.isTouch && this._lastMode !== this.G.mode) {
      this._lastMode = this.G.mode;
      if (this.G.mode === "play") this.applyMobilePerf();
    }
    const adsEl = document.getElementById("tb-ads");
    if (adsEl) adsEl.classList.toggle("active", !!this.SH.ads);
    const crEl = document.getElementById("tb-crouch");
    if (crEl) crEl.classList.toggle("active", !!(this.G.crouchT && !this.SH.prone));
    const prEl = document.getElementById("tb-prone");
    if (prEl) prEl.classList.toggle("active", !!this.SH.prone);
    const spEl = document.getElementById("tb-sprint");
    if (spEl) spEl.classList.toggle("active", !!this.SH.sprint);
    const relEl = document.getElementById("tb-reload");
    if (relEl) {
      const w = window.SH_WEAPONS?.[this.SH.curIdx];
      const a = w ? this.SH.ammo?.[w.id] : null;
      relEl.classList.toggle("low", !!(a && a.mag <= Math.ceil(w.mag * 0.25)));
    }
    this.updateVisibility();
  }
};
