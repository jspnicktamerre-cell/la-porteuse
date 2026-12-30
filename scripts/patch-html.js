/**
 * Migre proprement LaPorteuse.html vers le bundle Colyseus 0.18 + Simulation déterministe partagée.
 * - Sauvegarde l'ancien client WebSocket dans backups/legacy-ws-client.js avant remplacement.
 * - Ne conserve PAS deux systèmes de synchronisation concurrents.
 * - Préserve intégralement le mode solo, l'arsenal 3D GLB, la destruction et le style graphique.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const htmlPath = path.join(ROOT, "LaPorteuse.html");
const backupDir = path.join(ROOT, "backups");
const legacyOut = path.join(backupDir, "legacy-ws-client.js");
const androidHtml = path.join(ROOT, "android-app", "www", "index.html");

let html = fs.readFileSync(htmlPath, "utf8");

if (html.includes('./client/colyseus-client.bundle.js')) {
  console.log("[patch-html] LaPorteuse.html est deja migre vers Colyseus 0.18.");
  process.exit(0);
}

function replaceExact(label, target, replacement) {
  const idx = html.indexOf(target);
  if (idx < 0) {
    throw new Error(`[patch-html] Bloc introuvable pour '${label}'`);
  }
  const second = html.indexOf(target, idx + target.length);
  if (second >= 0) {
    throw new Error(`[patch-html] Bloc ambigu (multiple occurrences) pour '${label}'`);
  }
  html = html.slice(0, idx) + replacement + html.slice(idx + target.length);
  console.log(`[patch-html] OK : ${label}`);
}

// 1. Insertion du bundle autonome Colyseus 0.18 avant shooter-js
replaceExact(
  "Injection colyseus-client.bundle.js",
  '<script id="shooter-js">',
  '<script src="./client/colyseus-client.bundle.js"></script>\n<script id="shooter-js">'
);

// 2. Sauvegarde puis retrait de l'ancien client WebSocket concurrent (ShMultiplayer)
const mpStartMarker = "/* ===== LA PORTEUSE — CLIENT MULTIJOUEUR LAN CROSS-PLATFORM (WebSocket) ===== */";
const mpEndMarker = "/* ===== LA PORTEUSE — OPTIMISATION, PARAMÈTRES GRAPHIQUES & DIAGNOSTIC (F3 / F10) =====";
const mpStart = html.indexOf(mpStartMarker);
const mpEnd = html.indexOf(mpEndMarker);
if (mpStart < 0 || mpEnd < 0 || mpEnd <= mpStart) {
  throw new Error("[patch-html] Impossible de localiser les bornes de l'ancien ShMultiplayer");
}
const legacyCode = html.slice(mpStart, mpEnd).trim();
fs.mkdirSync(backupDir, { recursive: true });
fs.writeFileSync(legacyOut, legacyCode + "\n", "utf8");
console.log(`[patch-html] Sauvegarde ancien client WebSocket -> ${legacyOut} (${legacyCode.length} octets)`);

html =
  html.slice(0, mpStart) +
  "/* ===== MULTIJOUEUR : fourni par ./client/colyseus-client.bundle.js (Colyseus 0.18) ===== */\n\n" +
  html.slice(mpEnd);
console.log("[patch-html] OK : Retrait ancien ShMultiplayer concurrent");

// 3. Exposition analogique joyX / joyY dans ShMobile (parité mobile / PC à 50 Hz)
replaceExact(
  "ShMobile joystick reset",
  `        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.elKnob.style.transform = "translate(0,0)";
          this.G.keys.KeyW = this.G.keys.KeyS = this.G.keys.KeyA = this.G.keys.KeyD = 0;
        }`,
  `        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.joyX = 0;
          this.joyY = 0;
          this.elKnob.style.transform = "translate(0,0)";
          this.G.keys.KeyW = this.G.keys.KeyS = this.G.keys.KeyA = this.G.keys.KeyD = 0;
        }`
);

replaceExact(
  "ShMobile joystick analog values",
  `    if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
    this.elKnob.style.transform = \`translate(\${dx}px, \${dy}px)\`;
    this.G.keys.KeyA = dx < -14 ? 1 : 0;`,
  `    if (d > maxR) { dx = dx / d * maxR; dy = dy / d * maxR; }
    this.joyX = dx / maxR;
    this.joyY = -dy / maxR;
    this.elKnob.style.transform = \`translate(\${dx}px, \${dy}px)\`;
    this.G.keys.KeyA = dx < -14 ? 1 : 0;`
);

// 4. Correction touche F3 dans ShPerf -> délègue au nouvel overlay diagnostic Colyseus complet
replaceExact(
  "ShPerf F3 diagnostic toggle",
  `    addEventListener("keydown", (e) => {
      if (e.code === "F3") {
        e.preventDefault();
        this.cfg.showPerf = !this.cfg.showPerf;
        this.save();
        this.elOverlay.classList.toggle("on", this.cfg.showPerf);
      } else if (e.code === "F10") {`,
  `    addEventListener("keydown", (e) => {
      if (e.code === "F3") {
        e.preventDefault();
        if (this.SH.mp?.toggleDiagOverlay) {
          this.SH.mp.toggleDiagOverlay();
        } else {
          this.cfg.showPerf = !this.cfg.showPerf;
          this.save();
          if (this.elOverlay) this.elOverlay.style.display = this.cfg.showPerf ? "block" : "none";
        }
      } else if (e.code === "F10") {`
);

// 5. Rechargement autoritaire
replaceExact(
  "startReload Colyseus delegation",
  `  function startReload() {
    const w = curWeapon(), a = curAmmo();
    if (SH.reloading || a.mag >= w.mag || a.res <= 0) return;
    SH.reloading = true;`,
  `  function startReload() {
    const w = curWeapon(), a = curAmmo();
    if (SH.reloading || a.mag >= w.mag || a.res <= 0) return;
    if (SH.mp?.isAuthoritativeActive?.()) {
      SH.mp.queueReload();
    }
    SH.reloading = true;`
);

// 6. Tir autoritaire unique (intention cmd_fire avant boucle pellets)
replaceExact(
  "fireShot sendFireIntent",
  `    const spread = (SH.ads ? w.spreadAds : w.spreadHip) + SH.spreadDyn * (SH.ads ? 0.25 : 1);

    for (let i = 0; i < w.pellets; i++) {`,
  `    const spread = (SH.ads ? w.spreadAds : w.spreadHip) + SH.spreadDyn * (SH.ads ? 0.25 : 1);

    // Mode autoritaire Colyseus : le client envoie uniquement son intention de tir (zéro dégât auto-déclaré)
    const isAuthMp = !!SH.mp?.isAuthoritativeActive?.();
    if (isAuthMp) {
      SH.mp.sendFireIntent({
        wpn: SH.curIdx,
        yaw: G.yaw,
        pitch: G.pitch,
        charge: chargeMult,
        action: isLaser ? "laser" : "shot"
      });
    }

    for (let i = 0; i < w.pellets; i++) {`
);

replaceExact(
  "fireShot remove legacy client hit reporting",
  `      // Synchronisation multijoueur LAN : tir + dégâts PvP + destruction
      if (SH.mp) {
        const pvpHit = SH.mp.checkPvpHit(ro, rd, bestDist, w.dmg * (1 + chargeMult * 1.5), w, chargeMult);
        if (pvpHit) anyHit = true;
        if (dHit) SH.mp.broadcastDestr(ro, rd, SH.curIdx, chargeMult);
      }`,
  `      // En mode autoritaire Colyseus, les impacts PvP et destructions sont validés par le serveur.`
);

// 7. Désactivation de la physique solo concurrente dans shooterTick quand une Room Colyseus est active
replaceExact(
  "shooterTick defer movement/physics to Colyseus shared sim",
  `    const w = curWeapon();

    // Vitesse augmentée sur mobile (style Roblox fluide et rapide !)
    if (SH.mobile?.isTouch && !SH.grapActive) {`,
  `    const w = curWeapon();
    const isAuthMp = !!SH.mp?.isAuthoritativeActive?.();

    // Vitesse augmentée sur mobile UNIQUEMENT en solo (en multi, parité PC/Mobile via stepPlayer serveur !)
    if (!isAuthMp && SH.mobile?.isTouch && !SH.grapActive) {`
);

// 7b. Désactive la physique verticale solo quand une Room Colyseus est active
replaceExact(
  "shooterTick defer jump/gravity to Colyseus shared sim",
  `    if (SH.playerY === null || Number.isNaN(SH.playerY)) SH.playerY = G.p.y;
    if (!SH.grapActive) {`,
  `    if (SH.playerY === null || Number.isNaN(SH.playerY)) SH.playerY = G.p.y;
    if (!isAuthMp && !SH.grapActive) {`
);

// 8. Lissage caméra accroupissement en mode Colyseus (sans race condition setTimeout)
replaceExact(
  "G.camera smoothed eyeH",
  `      // Vue FPS 1re personne nette (utilise SH.playerY réel pour les toits & sauts !)
      const eyeH = G.crouch ? 0.94 : 1.40;
      const py = (SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : G.p.y;
      G.cam.position.set(G.p.x, py + eyeH, G.p.z);`,
  `      // Vue FPS 1re personne nette (lissage accroupissement indépendant FPS en multi)
      const eyeH = SH.mp?.isAuthoritativeActive?.() && SH.mp.getSmoothedEyeHeight
        ? SH.mp.getSmoothedEyeHeight(dt)
        : (G.crouch ? 0.94 : 1.40);
      const py = (SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : G.p.y;
      G.cam.position.set(G.p.x, py + eyeH, G.p.z);`
);

// 9. Tick Colyseus permanent (même dans le lobby/modal) pour télémétrie, reconnexion & interpolation
replaceExact(
  "G.tick always tick SH.mp",
  `  G.tick = function (dt) {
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
  };`,
  `  G.tick = function (dt) {
    const now = performance.now();
    if (SH.perf?.shouldSkipFrame(now)) return;
    const cdt = Math.min(dt, 0.05);
    const isAuthMp = !!SH.mp?.isAuthoritativeActive?.();
    const savedY = (!isAuthMp && G.mode === "play" && SH.playerY !== null && !Number.isNaN(SH.playerY)) ? SH.playerY : null;
    SH._mpTickedThisFrame = false;
    origTick(cdt);
    if (savedY !== null && G.mode === "play") {
      G.p.y = savedY;
    }
    try { shooterTick(cdt); } catch (err) { console.error("Shooter tick error:", err); }
    if (!SH._mpTickedThisFrame) {
      try { SH.mp?.tick?.(cdt); } catch {}
    }
    SH.perf?.recordTick(now);
  };`
);

replaceExact(
  "shooterTick mark SH.mp ticked",
  `    SH.destr?.tick(dt);
    SH.mobile?.tick?.(dt);
    SH.mp?.tick?.(dt);`,
  `    SH.destr?.tick(dt);
    SH.mobile?.tick?.(dt);
    SH._mpTickedThisFrame = true;
    SH.mp?.tick?.(dt);`
);

// 10. Grappin déterministe via MoveInput en mode Colyseus
replaceExact(
  "fireGrapple Colyseus delegation",
  `  function fireGrapple() {
    const w = curWeapon();
    audio.grappleFire?.();
    SH.shotAnimT = 0.22; SH.shotAnimDur = 0.22;`,
  `  function fireGrapple() {
    const w = curWeapon();
    audio.grappleFire?.();
    SH.shotAnimT = 0.22; SH.shotAnimDur = 0.22;
    if (SH.mp?.isAuthoritativeActive?.()) {
      SH.mp.queueGrappleToggle();
      return;
    }`
);

replaceExact(
  "releaseGrapple Colyseus delegation",
  `  function releaseGrapple(jumpBoost = false) {
    if (!SH.grapActive) return;`,
  `  function releaseGrapple(jumpBoost = false) {
    if (SH.mp?.isAuthoritativeActive?.()) {
      SH.mp.queueGrappleToggle();
      return;
    }
    if (!SH.grapActive) return;`
);

replaceExact(
  "tickGrapple visual-only cable in Colyseus mode",
  `  function tickGrapple(dt) {
    if (!SH.grapActive || !SH.grapPoint) return;
    // Espace détache le grappin avec un boost de saut !`,
  `  function tickGrapple(dt) {
    if (!SH.grapActive || !SH.grapPoint) return;
    if (SH.mp?.isAuthoritativeActive?.()) {
      // En mode autoritaire, la traction est exécutée par stepPlayer() partagé :
      // on met uniquement à jour le câble visuel tendu entre le canon et l'ancre.
      if (SH.grapCable) {
        const muzzle = getMuzzleWorld();
        const cVec = SH.grapPoint.clone().sub(muzzle);
        const cLen = Math.max(0.1, cVec.length());
        SH.grapCable.position.copy(muzzle).addScaledVector(cVec, 0.5);
        SH.grapCable.scale.set(1, 1, cLen);
        SH.grapCable.lookAt(SH.grapPoint);
      }
      return;
    }
    // Espace détache le grappin avec un boost de saut !`
);

// 11. Hache Viking (mêlée, lancer, rappel boomerang) déléguée au serveur en mode Colyseus
replaceExact(
  "slashAxe Colyseus delegation",
  `    const ro = G.cam.position.clone();
    const rd = G.cam.getWorldDirection(V(0, 0, 0)).normalize();
    const pvpHit = SH.mp?.checkAxeMeleeHit?.(ro, rd, 4.6, 55);
    const hit = SH.destr?.impact(ro, rd, 4.5, curWeapon(), 0);`,
  `    const ro = G.cam.position.clone();
    const rd = G.cam.getWorldDirection(V(0, 0, 0)).normalize();
    const isAuthMp = !!SH.mp?.isAuthoritativeActive?.();
    if (isAuthMp) {
      SH.mp.sendFireIntent({ wpn: 3, yaw: G.yaw, pitch: G.pitch, action: "slash" });
    }
    const pvpHit = false;
    const hit = SH.destr?.impact(ro, rd, 4.5, curWeapon(), 0);`
);

replaceExact(
  "throwAxe Colyseus delegation",
  `  function throwAxe() {
    if (SH.mpDead || SH.axeState !== "held" || !SH.curModel) return;
    if (SH.axeCd > 0) {
      audio.empty();
      return;
    }`,
  `  function throwAxe() {
    if (SH.mpDead || SH.axeState !== "held" || !SH.curModel) return;
    if (SH.axeCd > 0) {
      audio.empty();
      return;
    }
    if (SH.mp?.isAuthoritativeActive?.()) {
      SH.axeCd = SH.axeCdMax || 1.8;
      SH.axeState = "flying";
      audio.axeSwing?.();
      SH.mp.sendFireIntent({ wpn: 3, yaw: G.yaw, pitch: G.pitch, action: "throw" });
      updateHUD();
      return;
    }`
);

replaceExact(
  "recallAxe Colyseus delegation",
  `  function recallAxe() {
    if (SH.axeState === "held" || !SH.axeModel) return;`,
  `  function recallAxe() {
    if (SH.mp?.isAuthoritativeActive?.()) {
      if (SH.axeState === "held") return;
      SH.axeState = "returning";
      audio.axeRecall?.();
      SH.mp.sendFireIntent({ wpn: 3, yaw: G.yaw, pitch: G.pitch, action: "recall" });
      return;
    }
    if (SH.axeState === "held" || !SH.axeModel) return;`
);

replaceExact(
  "tickAxe skip local physics in Colyseus mode",
  `  function tickAxe(dt) {
    if (SH.axeState === "held" || !SH.axeModel) return;`,
  `  function tickAxe(dt) {
    if (SH.mp?.isAuthoritativeActive?.()) return;
    if (SH.axeState === "held" || !SH.axeModel) return;`
);

// 12. Expose updateHUD sur SH.api pour rafraîchir munitions/PV à chaque patch serveur
replaceExact(
  "Expose updateHUD on SH.api",
  `    spawnTracer, triggerHitmarker, addFeed
  };`,
  `    spawnTracer, triggerHitmarker, addFeed, updateHUD
  };`
);

// 13. Préserve le spawn autoritaire serveur lors du resetRoundLocal en mode Colyseus (garde random spawn en solo !)
if (html.includes(`    applySpawn(pickSpawnPoint());\n    SH._lastRoundSec = -1;`)) {
  replaceExact(
    "Guard resetRoundLocal spawn in Colyseus mode",
    `    applySpawn(pickSpawnPoint());
    SH._lastRoundSec = -1;`,
    `    if (!SH.mp?.isAuthoritativeActive?.()) applySpawn(pickSpawnPoint());
    SH._lastRoundSec = -1;`
  );
} else if (html.includes(`    applySpawn(pickSpawnPoint());\r\n    SH._lastRoundSec = -1;`)) {
  replaceExact(
    "Guard resetRoundLocal spawn in Colyseus mode (CRLF)",
    `    applySpawn(pickSpawnPoint());\r\n    SH._lastRoundSec = -1;`,
    `    if (!SH.mp?.isAuthoritativeActive?.()) applySpawn(pickSpawnPoint());\r\n    SH._lastRoundSec = -1;`
  );
}

// 14. Même garde pour respawnRandom (en multi Colyseus, evt_respawn positionne le joueur)
if (html.includes(`    respawnRandom: () => applySpawn(pickSpawnPoint()),`)) {
  replaceExact(
    "Guard respawnRandom in Colyseus mode",
    `    respawnRandom: () => applySpawn(pickSpawnPoint()),`,
    `    respawnRandom: () => { if (!SH.mp?.isAuthoritativeActive?.()) applySpawn(pickSpawnPoint()); },`
  );
}

// Also normalize line-ending check inside replaceExact by matching cleanly
fs.writeFileSync(htmlPath, html, "utf8");
console.log(`[patch-html] LaPorteuse.html mis a jour (${html.length} octets).`);

// Synchronisation vers l'APK Capacitor si présent
if (fs.existsSync(path.dirname(androidHtml))) {
  fs.writeFileSync(androidHtml, html, "utf8");
  console.log(`[patch-html] Synchronise -> ${androidHtml}`);
}
