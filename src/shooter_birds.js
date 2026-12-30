/* ============================================================================
 * LA PORTEUSE — FAUNE 3D CLIENT (7 ESPÈCES DISTINCTES, MODÈLES ARTICULÉS)
 * Espèces : Pigeon, Corbeau, Moineau, Mouette, Aigle, Perroquet, Canard
 * - Chaque espèce possède une anatomie 3D unique (corps, tête, bec, crête, queue, ailes)
 * - Animations fluides : vol normal, vol rapide, plané, décollage, atterrissage,
 *   marche/sautillement/dandinement, picorage, repos, fuite, chute de mort
 * - 100 % synchronisé avec le serveur (aucune décision locale de mort/dégâts)
 * - Compatible WebGL2 MRT (location=0 + location=1) & léger sur mobile
 * ============================================================================ */
window.ShBirds = class {
  constructor(LP, SH, audio) {
    this.LP = LP;
    this.G = LP.G;
    this.SH = SH;
    this.audio = audio;
    this.cfg = window.SH_PHYS_CFG || {};
    this.speciesCfg = this.cfg.BIRD_SPECIES || {};

    this.birds = new Map(); // id -> { mesh, sp, parts, state, tx,ty,tz,tyaw,tpitch,tbank, flap, alive, ... }
    this.group = new LP.Group();
    this.group.userData.noDestruct = true;
    this.group.userData.noGrapple = true;
    this.G.scene.add(this.group);

    this.isMobile = (SH.device || "pc") !== "pc";
    this.cullDist = this.isMobile ? 75 : 135;

    this.stateNames = [
      "fly_normal", "fly_fast", "glide", "takeoff", "land",
      "perch", "walk", "forage", "flee", "falling", "dead_ground", "picked_up"
    ];

    this.mat = new LP.ShaderMat({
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
          float diff = 0.48 + 0.52 * max(0.0, abs(dot(n, normalize(vec3(0.4, 0.9, 0.45)))));
          o = vec4(vCol * diff, 1.0);
          g = vec4(0.0);
        }`
    });
  }

  // Petit utilitaire géométrique compatible LP (boîtes colorées par sommets)
  partBox(w, h, d, hex, ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0) {
    const LP = this.LP;
    const geo = new LP.BoxGeo(w, h, d);
    const count = geo.attributes.position.count;
    const colArr = new Float32Array(count * 3);
    const c = new LP.Color(hex);
    for (let i = 0; i < count; i++) {
      colArr[i * 3] = c.r;
      colArr[i * 3 + 1] = c.g;
      colArr[i * 3 + 2] = c.b;
    }
    geo.setAttribute("col", new LP.FloatAttr(colArr, 3));
    const mesh = new LP.Mesh(geo, this.mat);
    mesh.position.set(ox, oy, oz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.userData.noDestruct = true;
    return mesh;
  }

  // Construit un modèle 3D anatomiquement DISTINCT pour chacune des 7 espèces
  buildSpeciesModel(spId) {
    const LP = this.LP;
    const sp = this.speciesCfg[spId] || this.speciesCfg.pigeon || {
      size: 1, bodyColor: "#7c838a", wingColor: "#5e656c", accentColor: "#488f7a", beakColor: "#333", legColor: "#b85c5c"
    };
    const root = new LP.Group();
    const body = new LP.Group();
    const head = new LP.Group();
    const wingL = new LP.Group();
    const wingR = new LP.Group();
    const tipL = new LP.Group();
    const tipR = new LP.Group();
    const tail = new LP.Group();
    const legL = new LP.Group();
    const legR = new LP.Group();

    root.add(body);
    body.add(head, wingL, wingR, tail, legL, legR);
    wingL.add(tipL);
    wingR.add(tipR);

    if (spId === "pigeon") {
      // PIGEON : poitrine rebondie, collier irisé vert/violet, petite tête, bec fin, queue éventail
      body.add(this.partBox(0.18, 0.16, 0.28, "#7d858c", 0, 0.18, 0));
      body.add(this.partBox(0.16, 0.11, 0.14, "#4b917c", 0, 0.22, 0.11)); // collier irisé
      head.position.set(0, 0.27, 0.15);
      head.add(this.partBox(0.10, 0.10, 0.11, "#6f777e", 0, 0.03, 0));
      head.add(this.partBox(0.032, 0.025, 0.08, "#2b2826", 0, 0.02, 0.08)); // bec
      head.add(this.partBox(0.02, 0.02, 0.02, "#ff9933", 0.052, 0.04, 0.03)); // yeux
      head.add(this.partBox(0.02, 0.02, 0.02, "#ff9933", -0.052, 0.04, 0.03));
      wingL.position.set(0.09, 0.22, 0.02);
      wingL.add(this.partBox(0.24, 0.03, 0.18, "#60676e", 0.12, 0, -0.01));
      wingL.add(this.partBox(0.08, 0.032, 0.16, "#2c3136", 0.18, 0.005, -0.02));
      tipL.position.set(0.22, 0, -0.02);
      tipL.add(this.partBox(0.16, 0.022, 0.12, "#464c52", 0.08, 0, -0.02));
      wingR.position.set(-0.09, 0.22, 0.02);
      wingR.add(this.partBox(0.24, 0.03, 0.18, "#60676e", -0.12, 0, -0.01));
      wingR.add(this.partBox(0.08, 0.032, 0.16, "#2c3136", -0.18, 0.005, -0.02));
      tipR.position.set(-0.22, 0, -0.02);
      tipR.add(this.partBox(0.16, 0.022, 0.12, "#464c52", -0.08, 0, -0.02));
      tail.position.set(0, 0.17, -0.14);
      tail.add(this.partBox(0.15, 0.026, 0.18, "#52585e", 0, 0, -0.08, 0.12));
      tail.add(this.partBox(0.16, 0.028, 0.05, "#23272b", 0, 0.002, -0.16, 0.12));
      legL.position.set(0.05, 0.10, 0.02); legL.add(this.partBox(0.024, 0.11, 0.024, "#b85c5c", 0, -0.05, 0));
      legR.position.set(-0.05, 0.10, 0.02); legR.add(this.partBox(0.024, 0.11, 0.024, "#b85c5c", 0, -0.05, 0));

    } else if (spId === "crow") {
      // CORBEAU : silhouette noire élancée, long bec pointu, épaules robustes, queue en coin
      body.add(this.partBox(0.19, 0.18, 0.34, "#171b21", 0, 0.22, 0, 0.15));
      head.position.set(0, 0.31, 0.17);
      head.add(this.partBox(0.12, 0.11, 0.14, "#12151a", 0, 0.02, 0));
      head.add(this.partBox(0.04, 0.042, 0.15, "#272b30", 0, 0.0, 0.13, 0.08)); // long bec corvidé
      head.add(this.partBox(0.022, 0.022, 0.022, "#090a0c", 0.062, 0.04, 0.03));
      head.add(this.partBox(0.022, 0.022, 0.022, "#090a0c", -0.062, 0.04, 0.03));
      wingL.position.set(0.10, 0.26, 0.02);
      wingL.add(this.partBox(0.32, 0.034, 0.22, "#14181e", 0.16, 0, -0.02));
      tipL.position.set(0.30, 0, -0.02);
      tipL.add(this.partBox(0.24, 0.024, 0.17, "#202733", 0.12, 0, -0.02));
      wingR.position.set(-0.10, 0.26, 0.02);
      wingR.add(this.partBox(0.32, 0.034, 0.22, "#14181e", -0.16, 0, -0.02));
      tipR.position.set(-0.30, 0, -0.02);
      tipR.add(this.partBox(0.24, 0.024, 0.17, "#202733", -0.12, 0, -0.02));
      tail.position.set(0, 0.18, -0.17);
      tail.add(this.partBox(0.16, 0.03, 0.18, "#101318", 0, 0, -0.09, 0.08));
      tail.add(this.partBox(0.09, 0.03, 0.10, "#101318", 0, 0, -0.22, 0.08)); // queue en coin
      legL.position.set(0.06, 0.13, 0.01); legL.add(this.partBox(0.026, 0.14, 0.026, "#1f2226", 0, -0.07, 0));
      legR.position.set(-0.06, 0.13, 0.01); legR.add(this.partBox(0.026, 0.14, 0.026, "#1f2226", 0, -0.07, 0));

    } else if (spId === "sparrow") {
      // MOINEAU : minuscule boule vive, bec conique court, queue dressée, ventre beige
      body.add(this.partBox(0.14, 0.13, 0.20, "#8f6f52", 0, 0.14, 0));
      body.add(this.partBox(0.12, 0.07, 0.15, "#dfd2bc", 0, 0.11, 0.01)); // ventre clair
      head.position.set(0, 0.21, 0.09);
      head.add(this.partBox(0.11, 0.10, 0.10, "#6e4e34", 0, 0.02, 0));
      head.add(this.partBox(0.04, 0.035, 0.055, "#3a3128", 0, 0.005, 0.065)); // bec conique court
      wingL.position.set(0.07, 0.16, 0.0);
      wingL.add(this.partBox(0.17, 0.026, 0.12, "#5e432d", 0.085, 0, -0.01));
      wingR.position.set(-0.07, 0.16, 0.0);
      wingR.add(this.partBox(0.17, 0.026, 0.12, "#5e432d", -0.085, 0, -0.01));
      tail.position.set(0, 0.15, -0.10);
      tail.add(this.partBox(0.07, 0.022, 0.13, "#4d3624", 0, 0.02, -0.06, -0.25)); // queue relevée
      legL.position.set(0.04, 0.08, 0.0); legL.add(this.partBox(0.018, 0.08, 0.018, "#9c7258", 0, -0.04, 0));
      legR.position.set(-0.04, 0.08, 0.0); legR.add(this.partBox(0.018, 0.08, 0.018, "#9c7258", 0, -0.04, 0));

    } else if (spId === "seagull") {
      // MOUETTE : longues ailes coudées blanches/grises à pointes noires, bec jaune à pointe rouge
      body.add(this.partBox(0.18, 0.14, 0.36, "#f2efe8", 0, 0.20, 0));
      body.add(this.partBox(0.17, 0.05, 0.26, "#b8c0c4", 0, 0.26, -0.02)); // manteau gris
      head.position.set(0, 0.27, 0.19);
      head.add(this.partBox(0.11, 0.10, 0.12, "#f2efe8", 0, 0.02, 0));
      head.add(this.partBox(0.036, 0.032, 0.11, "#e6ae28", 0, 0.005, 0.10));
      head.add(this.partBox(0.034, 0.02, 0.025, "#c82d20", 0, -0.005, 0.14)); // tache rouge du bec
      // Ailes coudées typiques des mouettes (bras montant, pointe descendante noire)
      wingL.position.set(0.09, 0.24, 0.02);
      wingL.add(this.partBox(0.38, 0.028, 0.19, "#c4cbd0", 0.19, 0.03, -0.01, 0, -0.1, 0.14));
      tipL.position.set(0.36, 0.055, -0.03);
      tipL.add(this.partBox(0.34, 0.022, 0.12, "#1f242b", 0.17, -0.03, -0.06, 0, -0.25, -0.22));
      wingR.position.set(-0.09, 0.24, 0.02);
      wingR.add(this.partBox(0.38, 0.028, 0.19, "#c4cbd0", -0.19, 0.03, -0.01, 0, 0.1, -0.14));
      tipR.position.set(-0.36, 0.055, -0.03);
      tipR.add(this.partBox(0.34, 0.022, 0.12, "#1f242b", -0.17, -0.03, -0.06, 0, 0.25, 0.22));
      tail.position.set(0, 0.19, -0.19);
      tail.add(this.partBox(0.16, 0.022, 0.14, "#f2efe8", 0, 0, -0.07));
      legL.position.set(0.05, 0.12, -0.02); legL.add(this.partBox(0.024, 0.12, 0.024, "#d48c32", 0, -0.06, 0));
      legR.position.set(-0.05, 0.12, -0.02); legR.add(this.partBox(0.024, 0.12, 0.024, "#d48c32", 0, -0.06, 0));

    } else if (spId === "eagle") {
      // AIGLE : rapace massif, tête blanche, bec crochu doré, immenses ailes digitées, queue blanche
      body.add(this.partBox(0.28, 0.22, 0.48, "#472f1d", 0, 0.26, 0));
      head.position.set(0, 0.34, 0.25);
      head.add(this.partBox(0.17, 0.15, 0.18, "#f0eadc", 0, 0.03, 0)); // tête blanche pygargue
      head.add(this.partBox(0.06, 0.065, 0.11, "#ebb428", 0, 0.015, 0.12));
      head.add(this.partBox(0.045, 0.055, 0.04, "#d4981c", 0, -0.028, 0.16, 0.35)); // bec crochu
      head.add(this.partBox(0.026, 0.022, 0.022, "#f0d040", 0.088, 0.045, 0.04));
      head.add(this.partBox(0.026, 0.022, 0.022, "#f0d040", -0.088, 0.045, 0.04));
      // Ailes larges majestueuses avec rémiges digitées
      wingL.position.set(0.14, 0.31, 0.04);
      wingL.add(this.partBox(0.56, 0.042, 0.30, "#3b2718", 0.28, 0, -0.02));
      tipL.position.set(0.54, 0, -0.02);
      tipL.add(this.partBox(0.32, 0.028, 0.22, "#24170e", 0.16, 0.02, -0.02, 0, 0, 0.12));
      tipL.add(this.partBox(0.16, 0.022, 0.04, "#1a110a", 0.35, 0.04, 0.06, 0, 0.22, 0.2));
      tipL.add(this.partBox(0.16, 0.022, 0.04, "#1a110a", 0.35, 0.04, -0.04, 0, -0.1, 0.2));
      wingR.position.set(-0.14, 0.31, 0.04);
      wingR.add(this.partBox(0.56, 0.042, 0.30, "#3b2718", -0.28, 0, -0.02));
      tipR.position.set(-0.54, 0, -0.02);
      tipR.add(this.partBox(0.32, 0.028, 0.22, "#24170e", -0.16, 0.02, -0.02, 0, 0, -0.12));
      tipR.add(this.partBox(0.16, 0.022, 0.04, "#1a110a", -0.35, 0.04, 0.06, 0, -0.22, -0.2));
      tipR.add(this.partBox(0.16, 0.022, 0.04, "#1a110a", -0.35, 0.04, -0.04, 0, 0.1, -0.2));
      tail.position.set(0, 0.24, -0.25);
      tail.add(this.partBox(0.26, 0.03, 0.24, "#f0eadc", 0, 0, -0.12)); // queue blanche
      legL.position.set(0.08, 0.15, -0.02); legL.add(this.partBox(0.042, 0.14, 0.042, "#d6a026", 0, -0.07, 0));
      legR.position.set(-0.08, 0.15, -0.02); legR.add(this.partBox(0.042, 0.14, 0.042, "#d6a026", 0, -0.07, 0));

    } else if (spId === "parrot") {
      // PERROQUET : ara tropical vif (rouge/vert/bleu), crête sur la tête, gros bec crochu, TRÈS longue queue
      body.add(this.partBox(0.15, 0.17, 0.26, "#d9342b", 0, 0.22, 0, 0.25));
      head.position.set(0, 0.32, 0.12);
      head.add(this.partBox(0.13, 0.12, 0.13, "#e03a2f", 0, 0.02, 0));
      head.add(this.partBox(0.04, 0.08, 0.09, "#f2c63d", 0, 0.10, -0.02, -0.35)); // crête !
      head.add(this.partBox(0.06, 0.07, 0.09, "#f2db6b", 0, -0.005, 0.09, 0.25)); // gros bec courbe
      head.add(this.partBox(0.05, 0.05, 0.03, "#1f1e1c", 0, -0.04, 0.11));
      wingL.position.set(0.08, 0.25, 0.02);
      wingL.add(this.partBox(0.24, 0.032, 0.18, "#229148", 0.12, 0, -0.01));
      tipL.position.set(0.22, 0, -0.02);
      tipL.add(this.partBox(0.20, 0.024, 0.14, "#2466c7", 0.10, 0, -0.02));
      wingR.position.set(-0.08, 0.25, 0.02);
      wingR.add(this.partBox(0.24, 0.032, 0.18, "#229148", -0.12, 0, -0.01));
      tipR.position.set(-0.22, 0, -0.02);
      tipR.add(this.partBox(0.20, 0.024, 0.14, "#2466c7", -0.10, 0, -0.02));
      tail.position.set(0, 0.17, -0.13);
      tail.add(this.partBox(0.10, 0.024, 0.28, "#2466c7", 0, -0.02, -0.14, 0.18)); // longue queue étagée
      tail.add(this.partBox(0.06, 0.022, 0.42, "#e03a2f", 0, -0.04, -0.22, 0.18));
      legL.position.set(0.05, 0.12, 0.02); legL.add(this.partBox(0.025, 0.11, 0.025, "#4a4640", 0, -0.055, 0));
      legR.position.set(-0.05, 0.12, 0.02); legR.add(this.partBox(0.025, 0.11, 0.025, "#4a4640", 0, -0.055, 0));

    } else {
      // CANARD : corps ovale bas, tête vert émeraude, collier blanc, large bec plat orange, pattes palmées
      body.add(this.partBox(0.24, 0.15, 0.36, "#7e6e58", 0, 0.14, 0));
      body.add(this.partBox(0.22, 0.06, 0.28, "#5e503f", 0, 0.20, -0.02));
      body.add(this.partBox(0.14, 0.06, 0.10, "#f2efe8", 0, 0.21, 0.14)); // collier blanc
      head.position.set(0, 0.26, 0.17);
      head.add(this.partBox(0.12, 0.11, 0.14, "#1c6e4b", 0, 0.03, 0)); // tête émeraude colvert
      head.add(this.partBox(0.09, 0.032, 0.13, "#e8a422", 0, 0.005, 0.11)); // large bec plat !
      wingL.position.set(0.12, 0.19, 0.0);
      wingL.add(this.partBox(0.24, 0.032, 0.18, "#5a4d3c", 0.12, 0, -0.01));
      wingL.add(this.partBox(0.10, 0.034, 0.10, "#2457a6", 0.16, 0.004, -0.02)); // miroir bleu
      wingR.position.set(-0.12, 0.19, 0.0);
      wingR.add(this.partBox(0.24, 0.032, 0.18, "#5a4d3c", -0.12, 0, -0.01));
      wingR.add(this.partBox(0.10, 0.034, 0.10, "#2457a6", -0.16, 0.004, -0.02));
      tail.position.set(0, 0.17, -0.19);
      tail.add(this.partBox(0.11, 0.032, 0.10, "#24282b", 0, 0.02, -0.05, -0.35));
      legL.position.set(0.07, 0.08, -0.02);
      legL.add(this.partBox(0.03, 0.08, 0.03, "#de7f24", 0, -0.04, 0));
      legL.add(this.partBox(0.07, 0.018, 0.09, "#de7f24", 0, -0.08, 0.03)); // patte palmée
      legR.position.set(-0.07, 0.08, -0.02);
      legR.add(this.partBox(0.03, 0.08, 0.03, "#de7f24", 0, -0.04, 0));
      legR.add(this.partBox(0.07, 0.018, 0.09, "#de7f24", 0, -0.08, 0.03));
    }

    root.scale.setScalar(sp.size || 1.0);
    return {
      root,
      parts: { body, head, wingL, wingR, tipL, tipR, tail, legL, legR }
    };
  }

  // Applique un snapshot complet ou delta venant du serveur (`birds_snap`)
  applySnapshot(rows) {
    if (!Array.isArray(rows)) return;
    const seen = new Set();

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const id = r[0];
      const spId = r[1];
      const stateCode = r[2];
      const x = r[3], y = r[4], z = r[5];
      const yaw = r[6], pitch = r[7], bank = r[8];
      const flap = r[9], hp = r[10], alive = r[11] === 1;

      seen.add(id);
      let b = this.birds.get(id);
      if (!b) {
        const built = this.buildSpeciesModel(spId);
        built.root.position.set(x, y, z);
        this.group.add(built.root);
        b = {
          id, sp: spId,
          mesh: built.root,
          parts: built.parts,
          state: this.stateNames[stateCode] || "fly_normal",
          x, y, z, tx: x, ty: y, tz: z,
          yaw, tyaw: yaw, pitch, tpitch: pitch, bank, tbank: bank,
          flap, tflap: flap, hp, alive,
          localPhase: Math.random() * Math.PI * 2,
          fallSpinX: (Math.random() - 0.5) * 9,
          fallSpinZ: (Math.random() - 0.5) * 9
        };
        this.birds.set(id, b);
      } else {
        b.state = this.stateNames[stateCode] || "fly_normal";
        b.tx = x; b.ty = y; b.tz = z;
        b.tyaw = yaw; b.tpitch = pitch; b.tbank = bank;
        b.tflap = flap;
        b.hp = hp;
        b.alive = alive;
      }
    }

    // Supprime les oiseaux ramassés ou despawnés
    for (const [id, b] of this.birds) {
      if (!seen.has(id)) {
        this.group.remove(b.mesh);
        this.birds.delete(id);
      }
    }
  }

  // Traite les événements discrets d'oiseaux (cris, frayeurs, impacts, morts, ramassages)
  applyServerEvent(ev) {
    if (!ev || !ev.t) return;
    if (ev.t === "bird_spawn" && ev.bird) {
      this.applySnapshot([ev.bird]);
      return;
    }
    if (ev.t === "bird_call") {
      const dist = Math.hypot(ev.x - this.G.p.x, ev.y - this.G.p.y, ev.z - this.G.p.z);
      if (dist < 42) this.audio?.birdCall?.(ev.sp, dist);
      return;
    }
    if (ev.t === "bird_scare") {
      const dist = Math.hypot(ev.x - this.G.p.x, ev.z - this.G.p.z);
      if (dist < 28) this.audio?.wingFlutter?.(dist);
      return;
    }
    if (ev.t === "bird_hit") {
      const sp = this.speciesCfg[ev.sp] || { bodyColor: "#aaa" };
      this.G.eff?.jet(8, 0, ev.x, ev.y + 0.15, ev.z, { v: [0, 1.4, 0], a: 2.2, s: 0.08, vie: 0.9, g: 3.5, c: sp.bodyColor });
      if (ev.by === this.SH.mp?.myId) {
        this.SH.api?.triggerHitmarker?.(false, false);
        this.audio?.hit?.(false, false);
      }
      return;
    }
    if (ev.t === "bird_kill") {
      const sp = this.speciesCfg[ev.sp] || { bodyColor: "#aaa", wingColor: "#666", name: "Oiseau" };
      this.G.eff?.jet(16, 0, ev.x, ev.y + 0.15, ev.z, { v: [0, 2.2, 0], a: 3.4, s: 0.11, vie: 1.4, g: 2.8, c: sp.bodyColor });
      this.G.eff?.jet(10, 0, ev.x, ev.y + 0.15, ev.z, { v: [0, 1.5, 0], a: 2.8, s: 0.09, vie: 1.6, g: 2.0, c: sp.wingColor });
      const dist = Math.hypot(ev.x - this.G.p.x, ev.z - this.G.p.z);
      if (dist < 38) this.audio?.birdCall?.(ev.sp, dist, true);
      if (ev.by === this.SH.mp?.myId) {
        this.SH.api?.triggerHitmarker?.(true, true);
        this.SH.score += ev.score || 60;
        this.audio?.hit?.(true, true);
        this.G.ui?.toast?.(`${sp.name} abattu !`, `+${ev.score || 60} pts · Approche pour récupérer`);
      }
      return;
    }
    if (ev.t === "bird_pickup") {
      const b = this.birds.get(ev.id);
      if (b) { this.group.remove(b.mesh); this.birds.delete(ev.id); }
      if (ev.by === this.SH.mp?.myId) {
        this.audio?.pickup?.();
        this.G.ui?.toast?.(`${ev.name} récupéré !`, `+${ev.score} pts · +${ev.heal} PV`);
      }
    }
  }

  // Interpolation fluide & animations articulées pour chaque espèce et chaque état
  tick(dt) {
    const camPos = this.G.cam?.position || this.G.p;
    const kLerp = 1 - Math.exp(-14 * dt);

    for (const b of this.birds.values()) {
      b.x += (b.tx - b.x) * kLerp;
      b.y += (b.ty - b.y) * kLerp;
      b.z += (b.tz - b.z) * kLerp;
      let dyaw = b.tyaw - b.yaw;
      dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
      b.yaw += dyaw * kLerp;
      b.pitch += (b.tpitch - b.pitch) * kLerp;
      b.bank += (b.tbank - b.bank) * kLerp;

      const dist = Math.hypot(b.x - camPos.x, b.z - camPos.z);
      b.mesh.visible = dist < this.cullDist;
      if (!b.mesh.visible) continue;

      b.localPhase += dt;
      b.mesh.position.set(b.x, b.y, b.z);
      const { body, head, wingL, wingR, tipL, tipR, tail, legL, legR } = b.parts;
      const sp = this.speciesCfg[b.sp] || { flapRate: 9 };

      if (!b.alive) {
        if (b.state === "falling") {
          // Tourbillonne naturellement pendant la chute physique Rapier
          b.mesh.rotation.x += b.fallSpinX * dt;
          b.mesh.rotation.z += b.fallSpinZ * dt;
          wingL.rotation.z = 0.6;
          wingR.rotation.z = -0.6;
        } else {
          // Mort au sol, sur le flanc
          b.mesh.rotation.set(0.25, b.yaw, Math.PI * 0.48);
          wingL.rotation.z = -0.15;
          wingR.rotation.z = 0.15;
        }
        continue;
      }

      b.mesh.rotation.order = "YXZ";
      b.mesh.rotation.set(b.pitch, b.yaw, b.bank);

      if (b.state === "perch") {
        // Repos perché : ailes pliées le long du corps, tête qui regarde autour
        wingL.rotation.set(0, 0, -1.25);
        wingR.rotation.set(0, 0, 1.25);
        tipL.rotation.z = -0.4;
        tipR.rotation.z = 0.4;
        head.rotation.set(Math.sin(b.localPhase * 1.1) * 0.08, Math.sin(b.localPhase * 0.85 + b.x) * 0.55, 0);
        body.position.y = 0;
        tail.rotation.x = 0.1 + Math.sin(b.localPhase * 2.2) * 0.06;
        legL.rotation.x = 0; legR.rotation.x = 0;

      } else if (b.state === "walk") {
        wingL.rotation.set(0, 0, -1.22);
        wingR.rotation.set(0, 0, 1.22);
        tipL.rotation.z = -0.35; tipR.rotation.z = 0.35;
        if (b.sp === "sparrow") {
          // Sautillement vif du moineau
          const hop = Math.abs(Math.sin(b.localPhase * 11));
          body.position.y = hop * 0.09;
          head.rotation.set(0.1, Math.sin(b.localPhase * 3) * 0.35, 0);
        } else if (b.sp === "duck") {
          // Dandinement typique du canard
          body.position.y = 0;
          body.rotation.z = Math.sin(b.localPhase * 6.5) * 0.16;
          head.rotation.set(0, Math.sin(b.localPhase * 2.1) * 0.25, 0);
        } else {
          // Marche avec hochement de tête (pigeon, corbeau...)
          body.position.y = 0;
          body.rotation.z = 0;
          head.rotation.set(Math.sin(b.localPhase * 9.5) * 0.24, 0, 0);
        }
        legL.rotation.x = Math.sin(b.localPhase * 9.5) * 0.5;
        legR.rotation.x = -Math.sin(b.localPhase * 9.5) * 0.5;

      } else if (b.state === "forage") {
        wingL.rotation.set(0, 0, -1.24);
        wingR.rotation.set(0, 0, 1.24);
        const peck = Math.pow(Math.max(0, Math.sin(b.localPhase * 5.2 + b.z)), 3);
        body.rotation.x = peck * 0.42;
        head.rotation.set(peck * 0.72, Math.sin(b.localPhase * 1.4) * 0.25, 0);
        legL.rotation.x = 0; legR.rotation.x = 0;

      } else {
        // Vol (normal, rapide, plané, décollage, atterrissage, fuite)
        body.position.y = 0;
        body.rotation.x = 0;
        body.rotation.z = 0;
        legL.rotation.x = -0.9; // pattes repliées en vol
        legR.rotation.x = -0.9;
        head.rotation.set(-0.08, 0, 0);

        const isGlide = b.state === "glide";
        const isFast = b.state === "flee" || b.state === "fly_fast" || b.state === "takeoff";
        b.flap += dt * sp.flapRate * (isFast ? 1.55 : isGlide ? 0.12 : 1.0);

        const amp = isGlide ? 0.08 : isFast ? 0.92 : (b.sp === "eagle" ? 0.52 : 0.74);
        const angle = Math.sin(b.flap) * amp;
        wingL.rotation.set(0, 0, angle);
        wingR.rotation.set(0, 0, -angle);
        const tipLag = Math.sin(b.flap - 0.65) * (amp * 0.55);
        tipL.rotation.z = isGlide ? 0.06 : tipLag;
        tipR.rotation.z = isGlide ? -0.06 : -tipLag;
        tail.rotation.x = b.state === "land" ? 0.42 : (Math.sin(b.flap) * 0.08);
      }
    }
  }

  clear() {
    for (const b of this.birds.values()) this.group.remove(b.mesh);
    this.birds.clear();
  }
};
