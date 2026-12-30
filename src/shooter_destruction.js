/* ============================================================================
 * LA PORTEUSE — MOTEUR DE DESTRUCTION VISUEL V4 (100 % SYNCHRONISÉ RAPIER)
 * - ZÉRO décision autoritaire côté client en multijoueur : le serveur décide TOUT
 * - Rendu des props destructibles & dynamiques (murs, portes, vitres, fenêtres,
 *   caisses, barrières, poteaux, décorations, barils explosifs)
 * - Fragments fracturés façon Voronoi (inspiré de three-pinata) avec POOLING mémoire
 * - Interpolation fluide des corps rigides Rapier (position + quaternion)
 * - Effets visuels multi-matériaux : éclats de verre transparents, échardes de bois,
 *   étincelles métal, blocs béton/brique, fissures progressives, ondes d'explosion
 * - Compatible WebGL2 MRT (location=0 + location=1) & optimisé PC + Mobile
 * ============================================================================ */
window.ShDestruction = class {
  constructor(LP, SH, audio) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.audio = audio;
    this.V = LP.V;
    this.ee = LP.ee;
    this.d = LP.d;
    this.clamp = LP.clamp;
    this.Color = LP.Color;

    this.cfg = window.SH_PHYS_CFG || {};
    this.materials = this.cfg.MATERIALS || {};

    this.props = new Map();        // id -> { mesh, hp, maxHp, stage, mat, kind, dyn, exp, tx,ty,tz, tq, x,y,z }
    this.fragments = new Map();    // id -> poolEntry
    this.grenades = new Map();     // id -> { mesh, tx,ty,tz, fuse }
    this.shockwaves = [];          // expanding explosion rings
    this.decals = [];
    this.cracks = [];
    this.destroyedIds = new Set(); // Anti-double destruction côté client
    this.lastEvSeq = 0;

    // Pool de fragments pour zéro garbage-collection (crucial sur mobile !)
    this.fragPool = [];
    this.fragGeos = {};
    this.activeFragList = [];

    this.meshCache = [];
    this.cachedGroup = null;
    this.destroyedCount = 0;
    this.craterCount = 0;

    const isMobile = (SH.device || "pc") !== "pc";
    this.maxShards = isMobile ? 42 : 120;
    this.maxDecals = isMobile ? 28 : 80;
    this.maxCracks = isMobile ? 34 : 85;
    this.GRAVITY = Math.abs(this.cfg.PHYSICS?.GRAVITY || -19.5);

    this.group = new LP.Group();
    this.group.userData.noDestruct = true;
    this.G.scene.add(this.group);

    this.initShaders();
    this.initFragmentGeometries();
    this.buildHUD();

    addEventListener("keydown", (e) => {
      if (e.code === "F9" && this.G.mode === "play") {
        if (this.SH.mp?.roomCode && this.SH.mp.connected) {
          this.SH.mp.send({ t: "rebuild_req" });
        } else {
          this.rebuildWorld();
        }
      }
    });
  }

  // PRNG déterministe identique au serveur pour générer des formes de fragments cohérentes
  seededRand(seed) {
    let a = (seed >>> 0) || 1;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  initShaders() {
    const LP = this.LP;
    // Shader MRT opaque gravé (pour props & fragments opaques)
    this.solidMat = new LP.ShaderMat({
      glslVersion: LP.GLSL3,
      side: LP.DoubleSide,
      vertexShader: `
        in vec3 col;
        out vec3 vCol;
        out vec3 vN;
        void main() {
          vCol = col;
          vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        layout(location=0) out highp vec4 o;
        layout(location=1) out highp vec4 g;
        in vec3 vCol;
        in vec3 vN;
        void main() {
          vec3 n = normalize(vN);
          float diff = 0.42 + 0.58 * max(0.0, abs(dot(n, normalize(vec3(0.45, 0.85, 0.5)))));
          vec3 c = vCol * diff;
          o = vec4(mix(c, vec3(0.06, 0.08, 0.08), 0.12), 1.0);
          g = vec4(0.0);
        }`
    });

    // Shader MRT verre transparent brillant (pour vitres, fenêtres & éclats de verre)
    this.glassMat = new LP.ShaderMat({
      glslVersion: LP.GLSL3,
      transparent: true,
      depthWrite: false,
      side: LP.DoubleSide,
      vertexShader: `
        in vec3 col;
        out vec3 vCol;
        out vec3 vN;
        out vec3 vV;
        void main() {
          vCol = col;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        layout(location=0) out highp vec4 o;
        layout(location=1) out highp vec4 g;
        in vec3 vCol;
        in vec3 vN;
        in vec3 vV;
        void main() {
          float fres = pow(1.0 - max(0.0, abs(dot(normalize(vN), normalize(vV)))), 2.0);
          vec3 c = mix(vCol, vec3(0.95, 0.99, 1.0), fres * 0.65);
          o = vec4(c, 0.36 + fres * 0.42);
          g = vec4(0.0);
        }`
    });

    // Shader onde de choc d'explosion (MRT compatible)
    this.blastMat = new LP.ShaderMat({
      glslVersion: LP.GLSL3,
      transparent: true,
      depthWrite: false,
      side: LP.DoubleSide,
      uniforms: { uAlpha: { value: 0.9 }, uCol: { value: LP.V(1.0, 0.62, 0.2) } },
      vertexShader: `
        out vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        layout(location=0) out highp vec4 o;
        layout(location=1) out highp vec4 g;
        uniform float uAlpha;
        uniform vec3 uCol;
        in vec3 vPos;
        void main() {
          o = vec4(uCol, uAlpha);
          g = vec4(uCol * uAlpha * 0.6, uAlpha);
        }`
    });

    this.shardMat = this.solidMat;
  }

  makeBlastMat() {
    const LP = this.LP;
    return new LP.ShaderMat({
      glslVersion: LP.GLSL3,
      transparent: true,
      depthWrite: false,
      side: LP.DoubleSide,
      uniforms: { uAlpha: { value: 0.9 }, uCol: { value: LP.V(1.0, 0.62, 0.2) } },
      vertexShader: `
        out vec3 vPos;
        void main() {
          vPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        layout(location=0) out highp vec4 o;
        layout(location=1) out highp vec4 g;
        uniform float uAlpha;
        uniform vec3 uCol;
        in vec3 vPos;
        void main() {
          o = vec4(uCol, uAlpha);
          g = vec4(uCol * uAlpha * 0.6, uAlpha);
        }`
    });
  }

  // Crée des géométries de fragments de type Voronoi / éclats irréguliers par matériau (pooling)
  buildIrregularChunkGeo(outerHex, innerHex, kind, seed) {
    const LP = this.LP;
    const rng = this.seededRand(seed);
    const oc = new this.Color(outerHex);
    const ic = new this.Color(innerHex);

    // Crée une pyramide/prisme tronqué irrégulier (plus réaliste que des cubes !)
    const rawPos = [];
    const rawCol = [];
    const pushTri = (a, b, c, color) => {
      rawPos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      rawCol.push(color.r, color.g, color.b, color.r, color.g, color.b, color.r, color.g, color.b);
    };

    const sides = kind === "glass" ? 3 : kind === "wood" ? 4 : 5;
    const top = [], bot = [];
    for (let i = 0; i < sides; i++) {
      const ang = (i / sides) * Math.PI * 2 + (rng() - 0.5) * 0.45;
      const rTop = kind === "wood" ? (0.42 + rng() * 0.2) : (0.34 + rng() * 0.26);
      const rBot = kind === "wood" ? (0.44 + rng() * 0.18) : (0.38 + rng() * 0.28);
      const hy = kind === "glass" ? 0.16 : 0.46;
      const xScale = kind === "wood" ? 1.55 : kind === "glass" ? 1.35 : 1.0;
      const zScale = kind === "wood" ? 0.42 : 1.0;
      top.push([Math.cos(ang) * rTop * xScale, hy + (rng() - 0.5) * 0.16, Math.sin(ang) * rTop * zScale]);
      bot.push([Math.cos(ang) * rBot * xScale, -hy + (rng() - 0.5) * 0.16, Math.sin(ang) * rBot * zScale]);
    }
    const cTop = [0, kind === "glass" ? 0.22 : 0.54, 0];
    const cBot = [0, kind === "glass" ? -0.22 : -0.54, 0];
    for (let i = 0; i < sides; i++) {
      const ni = (i + 1) % sides;
      pushTri(top[i], top[ni], bot[ni], ic);
      pushTri(top[i], bot[ni], bot[i], oc);
      pushTri(cTop, top[ni], top[i], oc);
      pushTri(cBot, bot[i], bot[ni], ic);
    }

    const geo = new LP.BufferGeo();
    geo.setAttribute("position", new LP.FloatAttr(new Float32Array(rawPos), 3));
    geo.setAttribute("col", new LP.FloatAttr(new Float32Array(rawCol), 3));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    return geo;
  }

  initFragmentGeometries() {
    const mats = ["glass", "wood", "decor", "brick", "concrete", "stone", "metal"];
    for (let i = 0; i < mats.length; i++) {
      const id = mats[i];
      const m = this.materials[id] || { outerColor: "#787872", innerColor: "#9c9c94" };
      this.fragGeos[id] = [
        this.buildIrregularChunkGeo(m.outerColor, m.innerColor, id, 101 + i * 31),
        this.buildIrregularChunkGeo(m.outerColor, m.innerColor, id, 203 + i * 47)
      ];
    }
  }

  buildHUD() {
    const el = document.createElement("div");
    el.id = "sh-destr-hud";
    el.innerHTML = `
      <div class="dh-row"><span>DÉTRUIT</span><strong id="sh-d-count">0</strong></div>
      <div class="dh-row"><span>IMPACTS</span><strong id="sh-d-craters">0</strong></div>
      <div class="dh-hint" id="sh-d-mat"></div>
      <div class="dh-bar" id="sh-d-bar"><i id="sh-d-fill"></i></div>
      <div class="dh-sub"><kbd>F9</kbd> Reconstruire · <kbd>G/V</kbd> Grenade</div>
    `;
    document.body.appendChild(el);
    this.elHud = el;
    this.elCount = document.getElementById("sh-d-count");
    this.elCraters = document.getElementById("sh-d-craters");
    this.elMat = document.getElementById("sh-d-mat");
    this.elBar = document.getElementById("sh-d-bar");
    this.elFill = document.getElementById("sh-d-fill");
    this.matTimer = 0;
  }

  // Construit un mesh 3D lisible & distinct pour chaque type de prop (vitre, caisse, porte, barrière, baril, urne, etc.)
  createPropMesh(def) {
    const LP = this.LP;
    const matDef = this.materials[def.mat] || { outerColor: "#7a766c", innerColor: "#a09a8e" };
    const isGlass = def.mat === "glass";
    const hw = def.hw || 0.45, hh = def.hh || 0.45, hd = def.hd || 0.45;
    const r = def.r || 0.32;

    let mesh;
    if (isGlass) {
      const geo = new LP.BoxGeo(hw * 2, hh * 2, hd * 2);
      const count = geo.attributes.position.count;
      const cols = new Float32Array(count * 3);
      const c = new this.Color(matDef.outerColor);
      for (let i = 0; i < count; i++) { cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
      geo.setAttribute("col", new LP.FloatAttr(cols, 3));
      const glassPane = new LP.Mesh(geo, this.glassMat);
      // Cadre en bois/métal autour de la vitre
      const frame = this.ee((b) => {
        const ft = 0.06;
        b.box(0, hh - ft * 0.5, 0, hw * 2 + ft, ft, hd * 2 + 0.04, this.d.wood, "#3a2c22", { bev: 0.008 });
        b.box(0, -hh + ft * 0.5, 0, hw * 2 + ft, ft, hd * 2 + 0.04, this.d.wood, "#3a2c22", { bev: 0.008 });
        b.box(-hw + ft * 0.5, 0, 0, ft, hh * 2, hd * 2 + 0.04, this.d.wood, "#3a2c22", { bev: 0.008 });
        b.box(hw - ft * 0.5, 0, 0, ft, hh * 2, hd * 2 + 0.04, this.d.wood, "#3a2c22", { bev: 0.008 });
        b.box(0, 0, 0, ft * 0.7, hh * 2, hd * 2 + 0.02, this.d.wood, "#3a2c22", { bev: 0.005 });
      });
      const g = new LP.Group();
      g.add(glassPane);
      g.add(frame);
      mesh = g;
    } else if (def.exp || def.kind === "barrel") {
      // Baril explosif rouge avec bandes métalliques jaunes
      mesh = this.ee((b) => {
        b.cyl(0, 0, 0, r, r, hh * 2, this.d.metal, "#b82d20", { seg: 12 });
        b.cyl(0, hh * 0.55, 0, r * 1.04, r * 1.04, 0.08, this.d.metal, "#f0b429", { seg: 12 });
        b.cyl(0, -hh * 0.55, 0, r * 1.04, r * 1.04, 0.08, this.d.metal, "#f0b429", { seg: 12 });
        b.cyl(0, hh * 0.98, 0, r * 0.92, r * 0.92, 0.05, this.d.metal, "#2c2e2c", { seg: 10 });
      });
    } else if (def.kind === "crate") {
      // Caisse en bois renforcée avec traverses diagonales
      mesh = this.ee((b) => {
        b.box(0, 0, 0, hw * 2, hh * 2, hd * 2, this.d.wood, matDef.outerColor, { bev: 0.02 });
        b.box(0, hh - 0.05, 0, hw * 2 + 0.04, 0.09, hd * 2 + 0.04, this.d.wood, "#4c321e", { bev: 0.01 });
        b.box(0, -hh + 0.05, 0, hw * 2 + 0.04, 0.09, hd * 2 + 0.04, this.d.wood, "#4c321e", { bev: 0.01 });
        b.box(0, 0, hd + 0.01, hw * 1.9, 0.08, 0.03, this.d.wood, "#593b24", { rz: 0.72, bev: 0 });
        b.box(0, 0, -hd - 0.01, hw * 1.9, 0.08, 0.03, this.d.wood, "#593b24", { rz: -0.72, bev: 0 });
      });
    } else if (def.kind === "door") {
      // Porte en bois avec poignée métallique
      mesh = this.ee((b) => {
        b.box(0, 0, 0, hw * 2, hh * 2, hd * 2, this.d.wood, "#6e472b", { bev: 0.02 });
        b.box(0, hh * 0.35, 0, hw * 1.5, hh * 0.55, hd * 2.25, this.d.wood, "#54351f", { bev: 0.01 });
        b.box(0, -hh * 0.35, 0, hw * 1.5, hh * 0.55, hd * 2.25, this.d.wood, "#54351f", { bev: 0.01 });
        b.ball(hw * 0.62, -0.05, hd + 0.06, 0.06, this.d.metal, "#d9b44a", { seg: 8, seg2: 6 });
        b.ball(hw * 0.62, -0.05, -hd - 0.06, 0.06, this.d.metal, "#d9b44a", { seg: 8, seg2: 6 });
      });
    } else if (def.kind === "pole") {
      mesh = this.ee((b) => {
        b.cyl(0, 0, 0, r * 0.85, r, hh * 2, def.mat === "metal" ? this.d.metal : this.d.wood, matDef.outerColor, { seg: 10 });
        b.box(0, hh - 0.25, 0, r * 3.2, 0.14, r * 1.2, this.d.metal, "#2f3636", { bev: 0.01 });
      });
    } else if (def.kind === "decor" && def.r) {
      // Urne en céramique décorative
      mesh = this.ee((b) => {
        b.cyl(0, -hh * 0.4, 0, r * 0.85, r * 0.6, hh * 1.1, this.d.plain, matDef.outerColor, { seg: 10 });
        b.cyl(0, hh * 0.35, 0, r * 0.58, r * 0.9, hh * 0.8, this.d.plain, "#b87450", { seg: 10 });
        b.cyl(0, hh * 0.85, 0, r * 0.72, r * 0.58, 0.12, this.d.plain, "#8c5032", { seg: 10 });
      });
    } else {
      // Mur brique/béton, barrière bois/métal/béton, caisse déco
      mesh = this.ee((b) => {
        b.box(0, 0, 0, hw * 2, hh * 2, hd * 2, this.d.plain, matDef.outerColor, { bev: 0.03 });
        if (def.mat === "concrete" || def.mat === "brick") {
          b.box(0, hh - 0.06, 0, hw * 2.04, 0.11, hd * 2.08, this.d.plain, matDef.innerColor, { bev: 0.015 });
        }
        if (def.kind === "barrier" && def.mat === "metal") {
          b.box(0, hh * 0.3, 0, hw * 2.02, 0.12, hd * 2.1, this.d.plain, "#f0b429", { bev: 0.01 });
        }
      });
    }

    mesh.position.set(def.p[0], def.p[1], def.p[2]);
    if (def.q) mesh.quaternion.set(def.q[0], def.q[1], def.q[2], def.q[3]);
    mesh.userData.noDestruct = true;
    mesh.userData.propId = def.id;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    this.group.add(mesh);
    return mesh;
  }

  // Applique le world_sync complet reçu du serveur (reconnexion / join / reset manche)
  applyWorldSync(physSync) {
    if (!physSync) return;
    this.clearDynamicVisuals();
    this.lastEvSeq = physSync.evSeq || 0;

    // 1. Marque les structures déjà détruites
    if (Array.isArray(physSync.destroyedStructures)) {
      for (const id of physSync.destroyedStructures) {
        this.destroyedIds.add(id);
        this.hideStaticColliderById(id);
      }
      this.destroyedCount = physSync.destroyedStructures.length;
      if (this.elCount) this.elCount.textContent = this.destroyedCount;
    }

    // 2. Crée tous les props vivants synchronisés avec Rapier
    if (Array.isArray(physSync.props)) {
      for (const pd of physSync.props) {
        if (this.destroyedIds.has(pd.id)) continue;
        const mesh = this.createPropMesh(pd);
        this.props.set(pd.id, {
          id: pd.id, mesh, kind: pd.kind, mat: pd.mat, dyn: pd.dyn, exp: pd.exp,
          hp: pd.hp, maxHp: pd.maxHp, stage: pd.stage || 0,
          tx: pd.p[0], ty: pd.p[1], tz: pd.p[2],
          tq: pd.q ? [...pd.q] : [0, 0, 0, 1]
        });
      }
    }

    // 3. Restaure les fragments actifs
    if (Array.isArray(physSync.frags)) {
      for (const fd of physSync.frags) {
        this.spawnPooledFragment(fd);
      }
    }
  }

  hideStaticColliderById(id) {
    if (!id?.startsWith("w_")) return;
    const idx = parseInt(id.slice(2), 10);
    const col = this.G.L?.colliders?.find?.((c, i) => (c.idx ?? i) === idx);
    if (col) col.off = () => true;
  }

  // Traite un événement validé provenant du serveur (dans l'ordre strict evSeq)
  applyServerEvent(ev) {
    if (!ev || !ev.t) return;
    if (ev.evSeq && ev.evSeq <= this.lastEvSeq) return; // Anti-doublon / hors-ordre
    if (ev.evSeq) this.lastEvSeq = ev.evSeq;

    if (ev.t === "destr_hit") {
      this.craterCount++;
      if (this.elCraters) this.elCraters.textContent = this.craterCount;
      const pt = this.V(ev.px, ev.py, ev.pz);
      const nrm = this.V(ev.nx || 0, ev.ny || 1, ev.nz || 0);
      const matDef = this.materials[ev.mat] || this.materials.stone || { dustColor: "#9c9484", sparkColor: "#ffe088" };

      if (ev.cracked && ev.kind !== "ground") {
        this.spawnCrackDecal(pt, nrm, 0.34 + (ev.stage || 1) * 0.25, ev.stage + 1);
      } else {
        this.spawnDecal(pt, nrm, 0.16, ev.mat);
      }

      // Étincelles / poussière selon matériau
      this.G.eff?.jet(ev.mat === "metal" ? 8 : 5, 1, pt.x, pt.y, pt.z, {
        v: [nrm.x * 2.4, 1.8, nrm.z * 2.4], a: 2.8, s: ev.mat === "glass" ? 0.045 : 0.055,
        vie: 0.32, g: 6, c: matDef.sparkColor
      });
      this.G.eff?.jet(4, 0, pt.x, pt.y, pt.z, {
        v: [nrm.x * 1.2, 1.0, nrm.z * 1.2], a: 1.5, s: 0.14, vie: 0.65, g: 1.0, c: matDef.dustColor
      });

      if (Array.isArray(ev.chips)) {
        for (const f of ev.chips) this.spawnPooledFragment(f);
      }
      this.playMatSound(ev.mat, false);
      const dist = pt.distanceTo(this.G.p);
      if (dist < 18) {
        this.showMaterialFeedback(ev.mat, ev.kind !== "ground" ? { hp: ev.hp, maxHp: ev.maxHp, collapsed: false, cracked: ev.cracked } : null);
      }
      return;
    }

    if (ev.t === "destr_break") {
      if (this.destroyedIds.has(ev.id)) return; // Garde anti-double destruction
      this.destroyedIds.add(ev.id);
      this.destroyedCount++;
      if (this.elCount) this.elCount.textContent = this.destroyedCount;

      const matDef = this.materials[ev.mat] || this.materials.stone || { dustColor: "#9c9484", sparkColor: "#ffe088" };
      const pt = this.V(ev.cx, ev.cy, ev.cz);

      // Retire le prop visuel ou le collider statique
      const pr = this.props.get(ev.id);
      if (pr) {
        this.group.remove(pr.mesh);
        this.props.delete(ev.id);
      } else if (ev.type === "structure") {
        this.hideStaticColliderById(ev.id);
        this.carveStaticVisualArea(ev);
      }

      // Fait apparaître les fragments physiques synchronisés avec Rapier (POOLING)
      if (Array.isArray(ev.frags)) {
        for (const f of ev.frags) this.spawnPooledFragment(f);
      }

      // Nuage de poussière + éclats directionnels
      this.G.eff?.jet(ev.mat === "glass" ? 14 : 18, 0, pt.x, pt.y, pt.z, {
        v: [0, 1.8, 0], a: 2.8, s: ev.mat === "glass" ? 0.14 : 0.34,
        vie: ev.mat === "glass" ? 0.65 : 1.35, g: ev.mat === "glass" ? 3.5 : 0.8, c: matDef.dustColor
      });
      this.G.eff?.jet(10, 1, pt.x, pt.y, pt.z, {
        v: [0, 3.0, 0], a: 4.5, s: 0.065, vie: 0.42, g: 8, c: matDef.sparkColor
      });

      this.playCollapseSound(ev.mat);
      const dist = pt.distanceTo(this.G.p);
      if (dist < 28) {
        this.G.secoue = Math.max(this.G.secoue || 0, 0.72 * Math.max(0.15, 1 - dist / 28) * (this.G.opt.fx || 1));
      }
      this.showMaterialFeedback(ev.mat, { hp: 0, maxHp: 100, collapsed: true });
      return;
    }

    if (ev.t === "grenade_spawn") {
      if (this.grenades.has(ev.id)) return;
      const mesh = this.ee((b) => {
        b.ball(0, 0, 0, 0.16, this.d.metal, "#2f3a36", { seg: 8, seg2: 6 });
        b.ball(0, 0.14, 0, 0.055, this.d.plain, "#ff3b1f", { em: 3.5, seg: 6, seg2: 4 });
      });
      mesh.position.set(ev.p[0], ev.p[1], ev.p[2]);
      this.group.add(mesh);
      this.grenades.set(ev.id, { mesh, tx: ev.p[0], ty: ev.p[1], tz: ev.p[2], fuse: ev.fuse || 1.7 });
      this.audio?.click?.(0, 0.35, 1200);
      return;
    }

    if (ev.t === "explosion") {
      if (ev.sourceId && this.grenades.has(ev.sourceId)) {
        const gr = this.grenades.get(ev.sourceId);
        this.group.remove(gr.mesh);
        this.grenades.delete(ev.sourceId);
      }
      this.spawnExplosionFX(ev.x, ev.y, ev.z, ev.r || 8.5);
    }
  }

  // Applique le snapshot delta (UNIQ. les corps éveillés/en mouvement reçus du serveur)
  applyPhysSnap(msg) {
    if (!msg) return;
    if (Array.isArray(msg.p)) {
      for (let i = 0; i < msg.p.length; i++) {
        const row = msg.p[i];
        const pr = this.props.get(row[0]);
        if (!pr) continue;
        pr.tx = row[1]; pr.ty = row[2]; pr.tz = row[3];
        pr.tq = [row[4], row[5], row[6], row[7]];
      }
    }
    if (Array.isArray(msg.f)) {
      for (let i = 0; i < msg.f.length; i++) {
        const row = msg.f[i];
        const fr = this.fragments.get(row[0]);
        if (!fr) continue;
        fr.tx = row[1]; fr.ty = row[2]; fr.tz = row[3];
        fr.tq = [row[4], row[5], row[6], row[7]];
        fr.hasServerTarget = true;
      }
    }
    if (Array.isArray(msg.g)) {
      for (let i = 0; i < msg.g.length; i++) {
        const row = msg.g[i];
        const gr = this.grenades.get(row[0]);
        if (!gr) continue;
        gr.tx = row[1]; gr.ty = row[2]; gr.tz = row[3];
      }
    }
  }

  // Obtient / recycle un fragment depuis le pool (zéro allocation GC en jeu !)
  spawnPooledFragment(fd) {
    if (this.fragments.has(fd.id)) return;
    while (this.activeFragList.length >= this.maxShards) {
      const oldest = this.activeFragList.shift();
      this.releaseFragment(oldest);
    }

    const matId = this.fragGeos[fd.m] ? fd.m : "stone";
    const geoArr = this.fragGeos[matId];
    const geo = geoArr[(fd.id.charCodeAt(fd.id.length - 1) || 0) % geoArr.length];
    const shaderMat = matId === "glass" ? this.glassMat : this.solidMat;

    let entry = this.fragPool.pop();
    if (!entry) {
      const mesh = new this.LP.Mesh(geo, shaderMat);
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      entry = { mesh, id: null, mat: matId, life: 8, age: 0, tx: 0, ty: 0, tz: 0, tq: [0, 0, 0, 1], hasServerTarget: false, lv: [0, 0, 0], av: [0, 0, 0], sinking: false, sinkDepth: 0 };
    } else {
      entry.mesh.geometry = geo;
      entry.mesh.material = shaderMat;
      entry.mesh.visible = true;
    }

    entry.id = fd.id;
    entry.mat = matId;
    entry.life = fd.life || 8.0;
    entry.age = 0;
    entry.sinking = false;
    entry.sinkDepth = 0;
    entry.hasServerTarget = false;
    const sx = fd.s?.[0] || 0.25, sy = fd.s?.[1] || 0.25, sz = fd.s?.[2] || 0.25;
    entry.sx = sx; entry.sy = sy; entry.sz = sz;
    entry.mesh.scale.set(sx, sy, sz);
    entry.mesh.position.set(fd.p[0], fd.p[1], fd.p[2]);
    if (fd.q) entry.mesh.quaternion.set(fd.q[0], fd.q[1], fd.q[2], fd.q[3]);
    entry.tx = fd.p[0]; entry.ty = fd.p[1]; entry.tz = fd.p[2];
    entry.tq = fd.q ? [...fd.q] : [0, 0, 0, 1];
    entry.lv = fd.lv ? [...fd.lv] : [0, 0, 0];
    entry.av = fd.av ? [...fd.av] : [0, 0, 0];

    this.group.add(entry.mesh);
    this.fragments.set(fd.id, entry);
    this.activeFragList.push(entry);
  }

  releaseFragment(entry) {
    if (!entry) return;
    if (entry.id) this.fragments.delete(entry.id);
    entry.id = null;
    entry.mesh.visible = false;
    this.group.remove(entry.mesh);
    if (this.fragPool.length < this.maxShards + 24) {
      this.fragPool.push(entry);
    }
  }

  // Onde de choc + fumée + flash + son d'explosion
  spawnExplosionFX(x, y, z, radius = 8.5) {
    const geo = new this.LP.CylGeo(0.25, 0.45, 0.14, 18, 1, true);
    const ring = new this.LP.Mesh(geo, this.makeBlastMat());
    ring.position.set(x, y + 0.12, z);
    ring.userData.noDestruct = true;
    this.group.add(ring);
    this.shockwaves.push({ mesh: ring, t: 0, maxT: 0.55, maxR: radius * 1.15 });

    this.G.eff?.jet(28, 0, x, y + 0.3, z, { v: [0, 3.6, 0], a: 4.8, s: 0.65, vie: 1.5, g: -0.6, c: "#3b3833" });
    this.G.eff?.jet(22, 1, x, y + 0.2, z, { v: [0, 4.8, 0], a: 6.2, s: 0.18, vie: 0.55, g: 7.5, c: "#ffae36" });
    this.G.eff?.jet(12, 1, x, y + 0.2, z, { v: [0, 3.2, 0], a: 4.0, s: 0.26, vie: 0.28, g: 0, c: "#fff2c2" });

    const dist = Math.hypot(x - this.G.p.x, z - this.G.p.z);
    this.G.secoue = Math.max(this.G.secoue || 0, 1.85 * Math.max(0.15, 1 - dist / 44) * (this.G.opt.fx || 1));
    this.playExplosionSound(dist);
  }

  // Carving purement visuel des murs statiques lorsqu'un serveur valide `destr_break`
  carveStaticVisualArea(ev) {
    const meshes = this.ensureMeshCache();
    const cx = ev.cx, cy = ev.cy, cz = ev.cz;
    const hw = ev.hw || ev.r || 1.2;
    const hh = ev.hh || 2.0;
    const hd = ev.hd || ev.r || 1.2;
    for (const obj of meshes) {
      const idxAttr = obj.geometry?.index;
      const pos = obj.geometry?.attributes?.position?.array;
      if (!idxAttr || !pos) continue;
      const idx = idxAttr.array;
      const nTris = (idx.length / 3) | 0;
      let changed = false;
      for (let i = 0; i < nTris; i++) {
        const i3 = i * 3;
        const a = idx[i3], b = idx[i3 + 1], c = idx[i3 + 2];
        if (a === b || b === c || a === c) continue;
        const vx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
        const vy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3;
        const vz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
        if (Math.abs(vx - cx) <= hw + 0.55 && Math.abs(vy - cy) <= hh + 0.65 && Math.abs(vz - cz) <= hd + 0.55 && vy > 0.08) {
          idx[i3] = idx[i3 + 1] = idx[i3 + 2] = a;
          changed = true;
        }
      }
      if (changed) idxAttr.needsUpdate = true;
    }
  }

  ensureMeshCache() {
    const L = this.G.L;
    if (!L?.group) return [];
    if (this.cachedGroup === L.group && this.meshCache.length > 0) return this.meshCache;
    this.cachedGroup = L.group;
    this.meshCache = [];
    L.group.traverse((obj) => {
      if (obj.userData?.noDestruct || obj.userData?.noGrapple) return;
      if (obj.isMesh && obj.visible && obj.geometry?.attributes?.position?.array && obj.geometry.index?.array) {
        if (obj.geometry.attributes.position.count >= 3) {
          if (!obj.geometry.boundingSphere) obj.geometry.computeBoundingSphere();
          obj.updateWorldMatrix(true, false);
          obj.userData._invMW = obj.matrixWorld.clone().invert();
          this.meshCache.push(obj);
        }
      }
    });
    return this.meshCache;
  }

  // Conserve raycastWorldMesh pour les toits solides et le grappin
  raycastWorldMesh(ro, rd, maxDist) {
    const meshes = this.ensureMeshCache();
    let best = null, bestT = maxDist;
    const rox = ro.x, roy = ro.y, roz = ro.z;
    const rdx = rd.x, rdy = rd.y, rdz = rd.z;

    for (let m = 0; m < meshes.length; m++) {
      const mesh = meshes[m];
      if (!mesh.visible) continue;
      const geo = mesh.geometry;
      const bs = geo.boundingSphere;
      if (!bs) continue;
      const mw = mesh.matrixWorld.elements;
      if (Math.abs(mw[0]) + Math.abs(mw[5]) + Math.abs(mw[10]) < 0.001) continue;
      const bcx = mw[0] * bs.center.x + mw[4] * bs.center.y + mw[8] * bs.center.z + mw[12];
      const bcy = mw[1] * bs.center.x + mw[5] * bs.center.y + mw[9] * bs.center.z + mw[13];
      const bcz = mw[2] * bs.center.x + mw[6] * bs.center.y + mw[10] * bs.center.z + mw[14];
      const sc = Math.max(Math.hypot(mw[0], mw[1], mw[2]), Math.hypot(mw[4], mw[5], mw[6]), Math.hypot(mw[8], mw[9], mw[10]));
      const br = bs.radius * sc;
      const ocx = rox - bcx, ocy = roy - bcy, ocz = roz - bcz;
      const b = ocx * rdx + ocy * rdy + ocz * rdz;
      const c = ocx * ocx + ocy * ocy + ocz * ocz - br * br;
      if (c > 0 && b > 0) continue;
      const disc = b * b - c;
      if (disc < 0) continue;
      if (Math.max(0, -b - Math.sqrt(disc)) > bestT) continue;

      const isId = Math.abs(mw[0] - 1) < 1e-4 && Math.abs(mw[5] - 1) < 1e-4 && Math.abs(mw[10] - 1) < 1e-4 &&
                   Math.abs(mw[12]) < 1e-4 && Math.abs(mw[13]) < 1e-4 && Math.abs(mw[14]) < 1e-4 &&
                   Math.abs(mw[1]) + Math.abs(mw[2]) + Math.abs(mw[4]) + Math.abs(mw[6]) + Math.abs(mw[8]) + Math.abs(mw[9]) < 1e-4;
      let lox = rox, loy = roy, loz = roz, ldx = rdx, ldy = rdy, ldz = rdz;
      if (!isId) {
        const inv = mesh.userData._invMW || mesh.matrixWorld.clone().invert();
        const roL = this.V(rox, roy, roz).applyMatrix4(inv);
        const rdL = this.V(rox + rdx, roy + rdy, roz + rdz).applyMatrix4(inv).sub(roL);
        lox = roL.x; loy = roL.y; loz = roL.z; ldx = rdL.x; ldy = rdL.y; ldz = rdL.z;
      }
      const posArr = geo.attributes.position.array;
      const idxArr = geo.index.array;
      const nTris = (idxArr.length / 3) | 0;
      for (let i = 0; i < nTris; i++) {
        const i3 = i * 3;
        const i0 = idxArr[i3], i1 = idxArr[i3 + 1], i2 = idxArr[i3 + 2];
        if (i0 === i1 || i1 === i2 || i0 === i2) continue;
        const ax = posArr[i0 * 3], ay = posArr[i0 * 3 + 1], az = posArr[i0 * 3 + 2];
        const e1x = posArr[i1 * 3] - ax, e1y = posArr[i1 * 3 + 1] - ay, e1z = posArr[i1 * 3 + 2] - az;
        const e2x = posArr[i2 * 3] - ax, e2y = posArr[i2 * 3 + 1] - ay, e2z = posArr[i2 * 3 + 2] - az;
        const px = ldy * e2z - ldz * e2y, py = ldz * e2x - ldx * e2z, pz = ldx * e2y - ldy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (det > -1e-6 && det < 1e-6) continue;
        const invDet = 1 / det;
        const tx = lox - ax, ty = loy - ay, tz = loz - az;
        const u = (tx * px + ty * py + tz * pz) * invDet;
        if (u < 0 || u > 1) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
        const v = (ldx * qx + ldy * qy + ldz * qz) * invDet;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * invDet;
        if (t > 0.25 && t < bestT) {
          let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
          const nlen = Math.hypot(nx, ny, nz) || 1;
          nx /= nlen; ny /= nlen; nz /= nlen;
          if (nx * ldx + ny * ldy + nz * ldz > 0) { nx = -nx; ny = -ny; nz = -nz; }
          const hx = lox + ldx * t, hy = loy + ldy * t, hz = loz + ldz * t;
          bestT = t;
          best = { mesh, dist: t, point: this.V(hx, hy, hz), normal: this.V(nx, ny, nz) };
        }
      }
    }
    return best;
  }

  // En mode multijoueur : NE DÉTRUIT RIEN localement ! Renvoie seulement un hit visuel pour le traceur.
  // En mode solo hors ligne : effet d'impact visuel immédiat.
  impact(ro, rd, maxDist, weapon, chargeMult = 0) {
    const hit = this.raycastWorldMesh(ro, rd, maxDist);
    if (this.SH.mp?.roomCode && this.SH.mp.connected) {
      return hit; // Le serveur validera et renverra destr_hit / destr_break !
    }
    if (!hit) return null;
    this.craterCount++;
    if (this.elCraters) this.elCraters.textContent = this.craterCount;
    this.spawnCrackDecal(hit.point, hit.normal, 0.36 + chargeMult * 0.25, 2);
    this.G.eff?.jet(6, 1, hit.point.x, hit.point.y, hit.point.z, { v: [hit.normal.x * 2, 1.5, hit.normal.z * 2], a: 2.5, s: 0.05, vie: 0.3, g: 6, c: weapon.theme || "#f0b429" });
    this.playMatSound("stone", false);
    return hit;
  }

  spawnDecal(pos, normal, size, mat) {
    const s = this.clamp(size, 0.08, 0.42);
    const col = mat === "metal" ? "#262d2c" : mat === "glass" ? "#c9eef5" : "#141210";
    const mesh = this.ee((b) => {
      b.box(0, 0, 0, s, s, 0.015, this.d.plain, col, { flat: 1, bev: 0 });
    });
    mesh.position.copy(pos).addScaledVector(normal, 0.022);
    mesh.lookAt(pos.clone().addScaledVector(normal, 2));
    mesh.castShadow = false;
    this.group.add(mesh);
    this.decals.push({ mesh, life: 20 });
    while (this.decals.length > this.maxDecals) {
      const old = this.decals.shift();
      this.group.remove(old.mesh);
      old.mesh.geometry?.dispose();
    }
  }

  spawnCrackDecal(pos, normal, size, hits = 1) {
    const s = this.clamp(size, 0.22, 1.2);
    const branches = Math.min(6, 3 + hits);
    const mesh = this.ee((b) => {
      b.box(0, 0, 0, s * 0.13, s * 0.13, 0.014, this.d.plain, "#0a0e0e", { flat: 1, bev: 0, rz: Math.random() * 3.14 });
      for (let i = 0; i < branches; i++) {
        const ang = (i / branches) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const len = s * (0.45 + Math.random() * 0.5);
        b.box(Math.cos(ang) * len * 0.45, Math.sin(ang) * len * 0.45, 0.003, len, s * 0.036, 0.01, this.d.plain, "#0d1212", { flat: 1, bev: 0, rz: ang });
      }
    });
    mesh.position.copy(pos).addScaledVector(normal, 0.026);
    mesh.lookAt(pos.clone().addScaledVector(normal, 2));
    mesh.castShadow = false;
    this.group.add(mesh);
    this.cracks.push({ mesh, life: 55 });
    while (this.cracks.length > this.maxCracks) {
      const old = this.cracks.shift();
      this.group.remove(old.mesh);
      old.mesh.geometry?.dispose();
    }
  }

  matLabel(mat) {
    return this.materials[mat]?.label || "STRUCTURE";
  }

  showMaterialFeedback(mat, colInfo) {
    if (!this.elMat) return;
    this.matTimer = 1.6;
    if (colInfo) {
      const pct = this.clamp((colInfo.hp / Math.max(1, colInfo.maxHp)) * 100, 0, 100);
      this.elMat.textContent = colInfo.collapsed ? `${this.matLabel(mat)} — DÉTRUIT !` : colInfo.cracked ? `${this.matLabel(mat)} FISSURÉ · ${Math.ceil(pct)}%` : `${this.matLabel(mat)} · ${Math.ceil(pct)}%`;
      this.elBar.style.display = "block";
      this.elFill.style.width = pct + "%";
    } else {
      this.elMat.textContent = this.matLabel(mat);
      this.elBar.style.display = "none";
    }
  }

  playMatSound(mat, heavy = false) {
    const c = this.audio?.ctx?.();
    if (!c || !this.audio.noiseBuf) return;
    const t = c.currentTime, dest = this.audio.out();
    const ns = c.createBufferSource(); ns.buffer = this.audio.noiseBuf;
    const flt = c.createBiquadFilter(), g = c.createGain();
    if (mat === "glass") {
      flt.type = "highpass"; flt.frequency.value = 2600;
      g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    } else if (mat === "metal") {
      flt.type = "bandpass"; flt.frequency.value = heavy ? 1500 : 2900; flt.Q.value = 3.5;
      g.gain.setValueAtTime(0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    } else if (mat === "wood" || mat === "decor") {
      flt.type = "bandpass"; flt.frequency.value = heavy ? 520 : 940; flt.Q.value = 1.4;
      g.gain.setValueAtTime(heavy ? 0.34 : 0.22, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    } else {
      flt.type = "lowpass"; flt.frequency.value = heavy ? 380 : 660;
      g.gain.setValueAtTime(heavy ? 0.40 : 0.24, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    }
    ns.connect(flt); flt.connect(g); g.connect(dest);
    ns.start(t); ns.stop(t + 0.3);
  }

  playCollapseSound(mat) {
    if (mat === "glass") {
      for (let i = 0; i < 4; i++) {
        this.audio?.tone?.(i * 0.035, 0.12, "triangle", 2200 + Math.random() * 1900, 900 + Math.random() * 500, 0.14);
      }
      this.playMatSound("glass", true);
      return;
    }
    const c = this.audio?.ctx?.();
    if (!c || !this.audio.noiseBuf) return;
    const t = c.currentTime, dest = this.audio.out();
    const osc = c.createOscillator(), og = c.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(mat === "wood" ? 105 : mat === "metal" ? 180 : 72, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + 0.65);
    og.gain.setValueAtTime(0.42, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    osc.connect(og); og.connect(dest); osc.start(t); osc.stop(t + 0.72);
    this.playMatSound(mat, true);
  }

  playExplosionSound(dist) {
    const k = Math.max(0.15, Math.min(1.0, 1 - dist / 65));
    this.audio?.tone?.(0, 0.85, "sawtooth", 115, 22, 0.55 * k, true);
    this.audio?.tone?.(0, 0.55, "sine", 82, 20, 0.65 * k, true);
    this.audio?.noiseBurst?.(0, 1.05, "lowpass", 1800, 120, 0.7, 0.62 * k);
  }

  // Interpolation fluide des props + fragments Rapier + animations ondes de choc
  tick(dt) {
    const show = this.G.mode === "play" && !this.SH.gameOver;
    if (this.elHud) this.elHud.classList.toggle("on", show);
    if (this.matTimer > 0) {
      this.matTimer -= dt;
      if (this.matTimer <= 0 && this.elMat) { this.elMat.textContent = ""; this.elBar.style.display = "none"; }
    }

    const kLerp = 1 - Math.exp(-16 * dt);

    // 1. Props dynamiques interpolés vers la pose autoritaire Rapier
    for (const pr of this.props.values()) {
      if (!pr.dyn) continue;
      pr.mesh.position.x += (pr.tx - pr.mesh.position.x) * kLerp;
      pr.mesh.position.y += (pr.ty - pr.mesh.position.y) * kLerp;
      pr.mesh.position.z += (pr.tz - pr.mesh.position.z) * kLerp;
      const q = pr.mesh.quaternion;
      const dot = q.x * pr.tq[0] + q.y * pr.tq[1] + q.z * pr.tq[2] + q.w * pr.tq[3];
      const sign = dot < 0 ? -1 : 1;
      q.x += (pr.tq[0] * sign - q.x) * kLerp;
      q.y += (pr.tq[1] * sign - q.y) * kLerp;
      q.z += (pr.tq[2] * sign - q.z) * kLerp;
      q.w += (pr.tq[3] * sign - q.w) * kLerp;
      const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1;
      q.x /= ql; q.y /= ql; q.z /= ql; q.w /= ql;
    }

    // 2. Fragments physiques interpolés depuis Rapier + enfoncement propre en fin de vie
    for (let i = this.activeFragList.length - 1; i >= 0; i--) {
      const fr = this.activeFragList[i];
      fr.age += dt;
      if (fr.sinking || fr.age >= fr.life - 1.2) {
        fr.sinking = true;
        fr.sinkDepth += dt * 0.9;
        fr.mesh.position.y -= dt * 0.32;
        const sc = Math.max(0.01, 1 - fr.sinkDepth * 0.8);
        fr.mesh.scale.set(fr.sx * sc, fr.sy * sc, fr.sz * sc);
        if (fr.sinkDepth >= 1.25) {
          this.activeFragList.splice(i, 1);
          this.releaseFragment(fr);
        }
        continue;
      }

      if (fr.hasServerTarget) {
        fr.mesh.position.x += (fr.tx - fr.mesh.position.x) * kLerp;
        fr.mesh.position.y += (fr.ty - fr.mesh.position.y) * kLerp;
        fr.mesh.position.z += (fr.tz - fr.mesh.position.z) * kLerp;
        const q = fr.mesh.quaternion;
        const dot = q.x * fr.tq[0] + q.y * fr.tq[1] + q.z * fr.tq[2] + q.w * fr.tq[3];
        const sign = dot < 0 ? -1 : 1;
        q.x += (fr.tq[0] * sign - q.x) * kLerp;
        q.y += (fr.tq[1] * sign - q.y) * kLerp;
        q.z += (fr.tq[2] * sign - q.z) * kLerp;
        q.w += (fr.tq[3] * sign - q.w) * kLerp;
        const ql = Math.hypot(q.x, q.y, q.z, q.w) || 1;
        q.x /= ql; q.y /= ql; q.z /= ql; q.w /= ql;
      }
    }

    // 3. Grenades en vol interpolées depuis Rapier
    for (const gr of this.grenades.values()) {
      gr.mesh.position.x += (gr.tx - gr.mesh.position.x) * kLerp;
      gr.mesh.position.y += (gr.ty - gr.mesh.position.y) * kLerp;
      gr.mesh.position.z += (gr.tz - gr.mesh.position.z) * kLerp;
      gr.mesh.rotation.x += dt * 7;
      gr.mesh.rotation.z += dt * 5;
    }

    // 4. Ondes de choc d'explosion
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.t += dt;
      const k = this.clamp(sw.t / sw.maxT, 0, 1);
      const r = 0.5 + k * sw.maxR;
      sw.mesh.scale.set(r, 1 + k * 0.4, r);
      sw.mesh.material.uniforms.uAlpha.value = (1 - k) * 0.85;
      if (k >= 1) {
        this.group.remove(sw.mesh);
        sw.mesh.geometry?.dispose();
        sw.mesh.material?.dispose();
        this.shockwaves.splice(i, 1);
      }
    }

    // 5. Nettoyage progressif des décals & fissures
    for (let i = this.decals.length - 1; i >= 0; i--) {
      this.decals[i].life -= dt;
      if (this.decals[i].life <= 0) { this.group.remove(this.decals[i].mesh); this.decals[i].mesh.geometry?.dispose(); this.decals.splice(i, 1); }
    }
    for (let i = this.cracks.length - 1; i >= 0; i--) {
      this.cracks[i].life -= dt;
      if (this.cracks[i].life <= 0) { this.group.remove(this.cracks[i].mesh); this.cracks[i].mesh.geometry?.dispose(); this.cracks.splice(i, 1); }
    }
  }

  clearDynamicVisuals() {
    for (const pr of this.props.values()) this.group.remove(pr.mesh);
    this.props.clear();
    while (this.activeFragList.length) this.releaseFragment(this.activeFragList.pop());
    for (const gr of this.grenades.values()) this.group.remove(gr.mesh);
    this.grenades.clear();
    for (const dc of this.decals) { this.group.remove(dc.mesh); dc.mesh.geometry?.dispose(); }
    for (const cr of this.cracks) { this.group.remove(cr.mesh); cr.mesh.geometry?.dispose(); }
    this.decals = [];
    this.cracks = [];
    this.destroyedIds.clear();
    this.lastEvSeq = 0;
  }

  rebuildWorld(silent = false) {
    this.clearDynamicVisuals();
    this.cachedGroup = null;
    this.meshCache = [];
    this.destroyedCount = 0;
    this.craterCount = 0;
    if (this.elCount) this.elCount.textContent = "0";
    if (this.elCraters) this.elCraters.textContent = "0";
    const curCh = this.G.S.ch >= 0 ? this.G.S.ch : 1;
    const savedPos = this.G.p.clone();
    this.G.load(curCh);
    this.G.p.copy(savedPos);
    if (!silent) this.G.ui?.toast?.("Monde reconstruit", "Toutes les structures & props sont restaurés");
  }
};
