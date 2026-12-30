/* ===== LA PORTEUSE — MOTEUR SFX STUDIO MULTI-COUCHES (5 CATÉGORIES D'ARMES) ===== */
window.ShAudio = class {
  constructor(G) {
    this.G = G;
    this.noiseBuf = null;
    this.distCurve = null;
    this._chgOsc = null;
    this._chgGain = null;
    this._bus = null;
  }

  ctx() {
    const c = this.G.A?.c;
    if (!c) return null;
    if (c.state === "suspended") c.resume().catch(() => {});
    if (!this.noiseBuf) {
      const len = Math.floor(c.sampleRate * 1.4);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    if (!this.distCurve) {
      const n = 256, cv = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        cv[i] = Math.tanh(x * 2.8);
      }
      this.distCurve = cv;
    }
    if (!this._bus) {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 5;
      comp.attack.value = 0.002;
      comp.release.value = 0.14;
      const g = c.createGain();
      g.gain.value = 0.92;
      comp.connect(g);
      g.connect(this.G.A?.sfx || this.G.A?.master || c.destination);
      this._bus = comp;
    }
    return c;
  }

  out() { return this._bus || this.G.A?.sfx || this.G.A?.master || this.ctx()?.destination; }

  noiseBurst(delay, dur, type, freqStart, freqEnd, q, vol) {
    const c = this.ctx(); if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const ns = c.createBufferSource(); ns.buffer = this.noiseBuf;
    const flt = c.createBiquadFilter(); flt.type = type; flt.Q.value = q;
    flt.frequency.setValueAtTime(Math.max(40, freqStart), t);
    if (freqEnd && freqEnd !== freqStart) {
      flt.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), t + dur);
    }
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    ns.connect(flt); flt.connect(g); g.connect(this.out());
    ns.start(t); ns.stop(t + dur + 0.02);
  }

  tone(delay, dur, type, fStart, fEnd, vol, drive = false) {
    const c = this.ctx(); if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(Math.max(20, fStart), t);
    if (fEnd && fEnd !== fStart) o.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(Math.max(0.001, vol), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    if (drive && this.distCurve) {
      const ws = c.createWaveShaper(); ws.curve = this.distCurve;
      o.connect(ws); ws.connect(g);
    } else {
      o.connect(g);
    }
    g.connect(this.out());
    o.start(t); o.stop(t + dur + 0.03);
  }

  shot(w) {
    const c = this.ctx(); if (!c) return;
    const type = w.audio?.type || w.cat || w.id;
    const rnd = (Math.random() - 0.5) * 0.08;

    // Fusils à pompe : gros impact grave + claquement métallique
    if (type === "shotgun") {
      this.tone(0, 0.24, "sawtooth", 145 * (1 + rnd), 28, 0.58, true);
      this.tone(0, 0.19, "triangle", 95, 22, 0.55);
      this.noiseBurst(0, 0.30, "lowpass", 2400, 220, 0.8, 0.58);
      this.noiseBurst(0, 0.08, "bandpass", 1500, 480, 1.3, 0.42);
      return;
    }
    if (type === "shotgun_semi") {
      this.tone(0, 0.18, "sawtooth", 165 * (1 + rnd), 34, 0.50, true);
      this.noiseBurst(0, 0.22, "lowpass", 2600, 310, 0.9, 0.48);
      this.click(0.05, 0.20, 1100);
      return;
    }

    // Mitraillettes (SMG) : secs, rapides, claquants
    if (type === "smg") {
      this.tone(0, 0.075, "triangle", 260 * (1 + rnd), 68, 0.30, true);
      this.noiseBurst(0, 0.085, "bandpass", 2200, 520, 1.2, 0.32);
      this.noiseBurst(0, 0.035, "highpass", 2800, 1100, 0.9, 0.18);
      return;
    }
    if (type === "smg_fast") {
      // Silencieux tactique
      this.tone(0, 0.06, "triangle", 220 * (1 + rnd), 82, 0.24);
      this.noiseBurst(0, 0.065, "bandpass", 1650, 420, 1.8, 0.26);
      this.click(0.015, 0.16, 2200);
      return;
    }

    // Fusils d'assaut (AR) : punch équilibré militaire
    if (type === "ar") {
      this.tone(0, 0.11, "sawtooth", 210 * (1 + rnd), 46, 0.38, true);
      this.noiseBurst(0, 0.13, "bandpass", 2100, 380, 0.95, 0.42);
      this.noiseBurst(0, 0.045, "highpass", 2400, 900, 0.8, 0.22);
      return;
    }
    if (type === "ar_heavy") {
      this.tone(0, 0.15, "sawtooth", 175 * (1 + rnd), 38, 0.46, true);
      this.noiseBurst(0, 0.18, "lowpass", 2400, 290, 0.8, 0.46);
      this.click(0.02, 0.22, 1320);
      return;
    }

    // Fusils de précision (Snipers) : détonation lourde + écho long + verrou
    if (type === "sniper" || type === "cadslop") {
      this.tone(0, 0.42, "sawtooth", 170 * (1 + rnd), 26, 0.58, true);
      this.tone(0, 0.28, "triangle", 112, 22, 0.62);
      this.noiseBurst(0, 0.42, "lowpass", 2400, 160, 0.7, 0.58);
      this.noiseBurst(0, 0.10, "bandpass", 1700, 560, 1.2, 0.40);
      this.click(0.32, 0.20, 980);
      this.click(0.46, 0.18, 1450);
      return;
    }
    if (type === "sniper_heavy") {
      this.tone(0, 0.54, "sawtooth", 132 * (1 + rnd), 20, 0.68, true);
      this.tone(0, 0.36, "sine", 88, 18, 0.68);
      this.noiseBurst(0, 0.56, "lowpass", 2200, 130, 0.65, 0.65);
      this.noiseBurst(0.08, 0.42, "bandpass", 920, 220, 0.9, 0.28);
      this.click(0.48, 0.22, 820);
      this.click(0.68, 0.22, 1280);
      return;
    }

    // Mitrailleuses légères (LMG) : grave, métallique, puissant
    if (type === "lmg") {
      this.tone(0, 0.13, "sawtooth", 168 * (1 + rnd), 38, 0.44, true);
      this.noiseBurst(0, 0.15, "lowpass", 2100, 320, 0.85, 0.44);
      this.click(0.025, 0.20, 1620);
      return;
    }

    // Fallback
    this.tone(0, 0.14, "triangle", 160, 42, 0.38, true);
    this.noiseBurst(0, 0.16, "bandpass", 1800, 320, 0.9, 0.32);
  }

  swapWeapon() {
    this.click(0, 0.18, 920);
    this.click(0.07, 0.22, 1480);
  }

  laserBeam(charge = 1) {
    const c = this.ctx(); if (!c) return;
    const k = 0.75 + charge * 0.65;
    this.tone(0, 0.65, "sawtooth", 480 + charge * 780, 68, 0.34 * k, true);
    this.tone(0, 0.54, "sine", 135, 26, 0.58 * k, true);
    this.noiseBurst(0, 0.58, "bandpass", 3600, 320, 1.4, 0.42 * k);
  }

  updateCharge(k) {
    const c = this.ctx(); if (!c) return;
    if (k <= 0.01) {
      if (this._chgOsc) { try { this._chgOsc.stop(); } catch {} this._chgOsc = null; this._chgGain = null; }
      return;
    }
    if (!this._chgOsc) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = "sawtooth";
      const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 950;
      o.frequency.value = 180; g.gain.value = 0.01;
      o.connect(f); f.connect(g); g.connect(this.out());
      o.start();
      this._chgOsc = o; this._chgGain = g; this._chgFlt = f;
    }
    this._chgOsc.frequency.setTargetAtTime(180 + k * 980, c.currentTime, 0.04);
    this._chgFlt?.frequency.setTargetAtTime(600 + k * 2800, c.currentTime, 0.04);
    this._chgGain.gain.setTargetAtTime(0.05 + k * 0.16, c.currentTime, 0.04);
  }

  grappleFire() { this.noiseBurst(0, 0.16, "bandpass", 1200, 3800, 1.8, 0.38); this.click(0.01, 0.34, 2100); }
  grappleLatch() { this.click(0, 0.48, 1250); this.tone(0, 0.14, "triangle", 320, 72, 0.42, true); }
  grappleRelease() { this.click(0, 0.26, 1550); }
  axeSwing() { this.noiseBurst(0, 0.26, "bandpass", 280, 1150, 1.9, 0.38); }
  axeHit() { this.tone(0, 0.22, "triangle", 160, 34, 0.58, true); this.click(0, 0.36, 780); }
  axeRecall() { this.tone(0, 0.32, "sine", 190, 620, 0.22); }

  enemyShot(dist, w) {
    const k = Math.max(0.05, Math.min(0.45, 1 - dist / 65));
    const isSniper = w?.cat === "sniper";
    const isShotgun = w?.cat === "shotgun";
    this.tone(0, isSniper ? 0.26 : 0.12, "triangle", isSniper ? 140 : 190, isSniper ? 32 : 52, (isSniper ? 0.42 : 0.28) * k, true);
    this.noiseBurst(0, isShotgun ? 0.22 : isSniper ? 0.26 : 0.11, "bandpass", isShotgun ? 1200 : 1700, 360, 1.0, (isSniper ? 0.38 : 0.24) * k);
  }

  click(delay = 0, vol = 0.22, freq = 1400) {
    this.noiseBurst(delay, 0.045, "highpass", freq, freq * 0.7, 1.0, vol);
  }

  reload(dur) {
    this.click(0.06, 0.26, 860);
    this.click(dur * 0.44, 0.28, 1280);
    this.tone(dur * 0.78, 0.12, "triangle", 340, 680, 0.14);
    this.click(dur * 0.86, 0.34, 1850);
  }

  empty() { this.click(0, 0.32, 2500); }

  hit(hs = false, kill = false) {
    this.tone(0, kill ? 0.16 : 0.075, hs || kill ? "sine" : "triangle",
      kill ? 940 : hs ? 1420 : 540,
      kill ? 420 : hs ? 1920 : 280,
      kill ? 0.30 : hs ? 0.24 : 0.17);
  }

  playerHurt() {
    this.tone(0, 0.22, "sawtooth", 110, 32, 0.34, true);
    this.noiseBurst(0, 0.14, "lowpass", 650, 160, 0.8, 0.26);
  }

  pickup() {
    [520, 680, 880].forEach((f, i) => this.tone(i * 0.055, 0.14, "triangle", f, f * 1.02, 0.14));
  }

  levelUp() {
    [440, 554, 659, 880].forEach((f, i) => this.tone(i * 0.07, 0.26, "sine", f, f * 1.01, 0.16));
  }

  /* ---------- Sons dédiés aux 7 espèces d'oiseaux ---------- */
  wingFlutter(dist = 5) {
    const k = Math.max(0.05, Math.min(0.45, 1 - dist / 28));
    for (let i = 0; i < 4; i++) {
      this.noiseBurst(i * 0.065, 0.055, "bandpass", 600 + i * 90, 320, 1.4, 0.22 * k);
    }
  }

  birdCall(spId, dist = 10, dying = false) {
    const k = Math.max(0.04, Math.min(0.42, 1 - dist / 45));
    if (dying) {
      this.tone(0, 0.22, "sawtooth", 920, 210, 0.24 * k, true);
      this.noiseBurst(0, 0.12, "highpass", 1400, 500, 1.0, 0.16 * k);
      return;
    }
    switch (spId) {
      case "pigeon":
        // Roucoulement doux
        this.tone(0, 0.18, "sine", 420, 360, 0.18 * k);
        this.tone(0.18, 0.24, "sine", 460, 390, 0.14 * k);
        break;
      case "crow":
        // Croassement rauque
        this.tone(0, 0.28, "sawtooth", 310, 215, 0.22 * k, true);
        this.noiseBurst(0, 0.25, "bandpass", 780, 520, 2.5, 0.16 * k);
        break;
      case "sparrow":
        // Piaillements rapides aigus
        this.tone(0, 0.07, "sine", 2300, 3100, 0.12 * k);
        this.tone(0.09, 0.07, "sine", 2600, 1950, 0.10 * k);
        break;
      case "seagull":
        // Cri de mouette côtier
        this.tone(0, 0.34, "triangle", 1180, 1520, 0.18 * k);
        this.tone(0.28, 0.32, "triangle", 1480, 880, 0.14 * k);
        break;
      case "eagle":
        // Cri perçant d'aigle royal
        this.tone(0, 0.52, "sawtooth", 2100, 1380, 0.18 * k);
        this.noiseBurst(0, 0.45, "bandpass", 2400, 1600, 3.0, 0.12 * k);
        break;
      case "parrot":
        // Jacassement tropical
        this.tone(0, 0.14, "square", 880, 1320, 0.12 * k);
        this.tone(0.12, 0.16, "sawtooth", 1120, 620, 0.10 * k);
        break;
      case "duck":
        // Coin-coin
        this.tone(0, 0.16, "sawtooth", 340, 270, 0.18 * k, true);
        this.noiseBurst(0, 0.15, "bandpass", 620, 460, 2.2, 0.14 * k);
        break;
      default:
        this.tone(0, 0.12, "sine", 1400, 1800, 0.10 * k);
    }
  }
};
