/* ===== LA PORTEUSE — ARSENAL TACTIQUE 5 CATÉGORIES (10 ARMES) + GLB 2.0 & MODÈLES 3D MRT ===== */
window.SH_CATEGORIES = [
  { id: "shotgun", name: "Fusils à pompe",  short: "POMPE"  },
  { id: "smg",     name: "Mitraillettes",   short: "SMG"    },
  { id: "ar",      name: "Fusils d'assaut", short: "AR"     },
  { id: "sniper",  name: "Snipers",         short: "SNIPER" },
  { id: "lmg",     name: "Mitrailleuses",   short: "LMG"    }
];

window.SH_WEAPONS = [
  /* ===== FUSILS À POMPE (SHOTGUNS) ===== */
  {
    id: "pompe",
    name: "Briseur-12",
    shortName: "BRISEUR-12",
    cat: "shotgun",
    catLabel: "Fusil à pompe · Action",
    glb: "./models/fusil_a_pompe.glb",
    theme: "#f0b429",
    themeRGB: [0.94, 0.71, 0.16],
    mode: "semi",
    dmg: 12,
    hs: 1.35,
    rpm: 58,
    pellets: 8,
    mag: 6,
    reserve: 30,
    reload: 2.55,
    range: 26,
    falloffStart: 6,
    falloffEnd: 18,
    minDmgMult: 0.2,
    spreadHip: 0.088,
    spreadAds: 0.052,
    recoilPitch: 0.088,
    recoilYaw: 0.02,
    kickZ: 0.21,
    kickRot: 0.30,
    fovAds: 48,
    scope: false,
    moveMult: 0.96,
    switchTime: 0.34,
    tracer: "#ffd479",
    muzzle: [0, 0.04, -0.44],
    audio: { type: "shotgun" },
    scale: 1.0,
    hold: [0.23, -0.22, -0.35],
    rotY: -Math.PI / 2,
    normLen: 0.62,
    desc: "8 plombs dévastateurs à courte portée. Rechargement pompe."
  },
  {
    id: "striker",
    name: "Valkyrie-S8",
    shortName: "VALKYRIE-S8",
    cat: "shotgun",
    catLabel: "Fusil à pompe · Semi-auto",
    glb: null,
    theme: "#e89c3c",
    themeRGB: [0.91, 0.61, 0.24],
    mode: "semi",
    dmg: 10,
    hs: 1.3,
    rpm: 150,
    pellets: 6,
    mag: 8,
    reserve: 32,
    reload: 2.35,
    range: 22,
    falloffStart: 5,
    falloffEnd: 16,
    minDmgMult: 0.2,
    spreadHip: 0.095,
    spreadAds: 0.058,
    recoilPitch: 0.068,
    recoilYaw: 0.022,
    kickZ: 0.16,
    kickRot: 0.24,
    fovAds: 49,
    scope: false,
    moveMult: 0.98,
    switchTime: 0.30,
    tracer: "#ffca6e",
    muzzle: [0, 0.04, -0.42],
    audio: { type: "shotgun_semi" },
    scale: 1.0,
    hold: [0.22, -0.20, -0.36],
    normLen: 0.56,
    desc: "Semi-automatique à tambour. Cadence rapide en combat rapproché."
  },

  /* ===== MITRAILLETTES (SMG) ===== */
  {
    id: "bizon",
    name: "PP-19 Bizon",
    shortName: "PP-19 BIZON",
    cat: "smg",
    catLabel: "Mitraillette · Chargeur large",
    glb: "./models/pp19_bizon.glb",
    theme: "#d8c468",
    themeRGB: [0.85, 0.77, 0.41],
    mode: "auto",
    dmg: 15,
    hs: 1.45,
    rpm: 780,
    pellets: 1,
    mag: 48,
    reserve: 144,
    reload: 1.95,
    range: 62,
    falloffStart: 16,
    falloffEnd: 46,
    minDmgMult: 0.45,
    spreadHip: 0.028,
    spreadAds: 0.008,
    recoilPitch: 0.015,
    recoilYaw: 0.006,
    kickZ: 0.04,
    kickRot: 0.065,
    fovAds: 44,
    scope: false,
    moveMult: 1.05,
    switchTime: 0.24,
    tracer: "#ffe08a",
    muzzle: [0, 0.03, -0.40],
    audio: { type: "smg" },
    scale: 1.0,
    hold: [0.23, -0.21, -0.35],
    rotY: Math.PI / 2,
    normLen: 0.56,
    desc: "Chargeur hélicoïdal 48 coups. Très maniable et régulière."
  },
  {
    id: "viper",
    name: "Vipère-9",
    shortName: "VIPÈRE-9",
    cat: "smg",
    catLabel: "Mitraillette · Haute cadence",
    glb: null,
    theme: "#5ad4e6",
    themeRGB: [0.35, 0.83, 0.90],
    mode: "auto",
    dmg: 17,
    hs: 1.45,
    rpm: 920,
    pellets: 1,
    mag: 32,
    reserve: 128,
    reload: 1.65,
    range: 48,
    falloffStart: 12,
    falloffEnd: 34,
    minDmgMult: 0.4,
    spreadHip: 0.034,
    spreadAds: 0.010,
    recoilPitch: 0.017,
    recoilYaw: 0.008,
    kickZ: 0.038,
    kickRot: 0.062,
    fovAds: 45,
    scope: false,
    moveMult: 1.08,
    switchTime: 0.22,
    tracer: "#9ef2ff",
    muzzle: [0, 0.035, -0.38],
    audio: { type: "smg_fast" },
    scale: 1.0,
    hold: [0.22, -0.20, -0.34],
    normLen: 0.46,
    desc: "Ultra-légère et foudroyante à courte distance. Silencieux intégré."
  },

  /* ===== FUSILS D'ASSAUT (AR) ===== */
  {
    id: "kestrel",
    name: "Kestrel-556",
    shortName: "KESTREL-556",
    cat: "ar",
    catLabel: "Fusil d'assaut · Polyvalent",
    glb: null,
    theme: "#7bd389",
    themeRGB: [0.48, 0.83, 0.54],
    mode: "auto",
    dmg: 26,
    hs: 1.6,
    rpm: 620,
    pellets: 1,
    mag: 30,
    reserve: 120,
    reload: 2.10,
    range: 115,
    falloffStart: 32,
    falloffEnd: 85,
    minDmgMult: 0.58,
    spreadHip: 0.024,
    spreadAds: 0.0045,
    recoilPitch: 0.024,
    recoilYaw: 0.007,
    kickZ: 0.065,
    kickRot: 0.10,
    fovAds: 40,
    scope: false,
    moveMult: 1.00,
    switchTime: 0.30,
    tracer: "#d8ffb8",
    muzzle: [0, 0.04, -0.46],
    audio: { type: "ar" },
    scale: 1.0,
    hold: [0.22, -0.20, -0.38],
    normLen: 0.58,
    desc: "Équilibre idéal entre précision, dégâts et contrôle."
  },
  {
    id: "nomad",
    name: "Nomade-762",
    shortName: "NOMADE-762",
    cat: "ar",
    catLabel: "Fusil d'assaut · Gros calibre",
    glb: null,
    theme: "#e39b56",
    themeRGB: [0.89, 0.61, 0.34],
    mode: "auto",
    dmg: 33,
    hs: 1.65,
    rpm: 480,
    pellets: 1,
    mag: 24,
    reserve: 96,
    reload: 2.35,
    range: 130,
    falloffStart: 38,
    falloffEnd: 98,
    minDmgMult: 0.62,
    spreadHip: 0.028,
    spreadAds: 0.004,
    recoilPitch: 0.036,
    recoilYaw: 0.011,
    kickZ: 0.088,
    kickRot: 0.135,
    fovAds: 39,
    scope: false,
    moveMult: 0.97,
    switchTime: 0.32,
    tracer: "#ffca94",
    muzzle: [0, 0.04, -0.48],
    audio: { type: "ar_heavy" },
    scale: 1.0,
    hold: [0.23, -0.21, -0.39],
    normLen: 0.62,
    desc: "Calibre 7.62 puissant à moyenne et longue portée. Recul marqué."
  },

  /* ===== FUSILS DE PRÉCISION (SNIPERS) ===== */
  {
    id: "cadslop",
    name: "Sentinelle-338",
    shortName: "SENT.-338",
    cat: "sniper",
    catLabel: "Sniper · Calibre .338",
    glb: "./models/cad_slop.glb",
    theme: "#ffb833",
    themeRGB: [1.0, 0.72, 0.2],
    mode: "semi",
    dmg: 88,
    hs: 2.1,
    rpm: 48,
    pellets: 1,
    mag: 5,
    reserve: 25,
    reload: 2.85,
    range: 220,
    falloffStart: 90,
    falloffEnd: 190,
    minDmgMult: 0.78,
    spreadHip: 0.055,
    spreadAds: 0.0007,
    recoilPitch: 0.105,
    recoilYaw: 0.018,
    kickZ: 0.19,
    kickRot: 0.28,
    fovAds: 22,
    scope: true,
    moveMult: 0.90,
    switchTime: 0.38,
    tracer: "#ffb833",
    muzzle: [0, 0.04, -0.36],
    audio: { type: "sniper" },
    scale: 1.0,
    hold: [0.24, -0.22, -0.36],
    rotY: Math.PI / 2,
    normLen: 0.46,
    desc: "Optique ×4. Dégâts létaux à la tête sur toute la carte."
  },
  {
    id: "faucon",
    name: "Faucon-50",
    shortName: "FAUCON-50",
    cat: "sniper",
    catLabel: "Sniper · Verrou .50",
    glb: null,
    theme: "#f26b4f",
    themeRGB: [0.95, 0.42, 0.31],
    mode: "semi",
    dmg: 105,
    hs: 2.2,
    rpm: 34,
    pellets: 1,
    mag: 4,
    reserve: 20,
    reload: 3.20,
    range: 260,
    falloffStart: 120,
    falloffEnd: 240,
    minDmgMult: 0.85,
    spreadHip: 0.068,
    spreadAds: 0.0004,
    recoilPitch: 0.135,
    recoilYaw: 0.022,
    kickZ: 0.24,
    kickRot: 0.35,
    fovAds: 18,
    scope: true,
    moveMult: 0.87,
    switchTime: 0.42,
    tracer: "#ff9d7a",
    muzzle: [0, 0.045, -0.58],
    audio: { type: "sniper_heavy" },
    scale: 1.0,
    hold: [0.23, -0.21, -0.40],
    normLen: 0.72,
    desc: "Fusil anti-matériel à verrou. Élimination en 1 balle bien placée."
  },

  /* ===== MITRAILLEUSES LÉGÈRES (LMG) ===== */
  {
    id: "bastion",
    name: "Bastion-249",
    shortName: "BASTION-249",
    cat: "lmg",
    catLabel: "LMG · Soutien tactique",
    glb: null,
    theme: "#a6b8c4",
    themeRGB: [0.65, 0.72, 0.77],
    mode: "auto",
    dmg: 22,
    hs: 1.5,
    rpm: 650,
    pellets: 1,
    mag: 80,
    reserve: 160,
    reload: 3.40,
    range: 115,
    falloffStart: 30,
    falloffEnd: 88,
    minDmgMult: 0.56,
    spreadHip: 0.042,
    spreadAds: 0.0075,
    recoilPitch: 0.024,
    recoilYaw: 0.011,
    kickZ: 0.062,
    kickRot: 0.095,
    fovAds: 41,
    scope: false,
    moveMult: 0.88,
    switchTime: 0.44,
    tracer: "#e6f0f5",
    muzzle: [0, 0.04, -0.50],
    audio: { type: "lmg" },
    scale: 1.0,
    hold: [0.24, -0.22, -0.40],
    normLen: 0.66,
    desc: "Boîte de 80 cartouches pour tenir les lignes et supprimer."
  },
  {
    id: "titan",
    name: "Titan-MG4",
    shortName: "TITAN-MG4",
    cat: "lmg",
    catLabel: "LMG · Appui lourd",
    glb: null,
    theme: "#c49f68",
    themeRGB: [0.77, 0.62, 0.41],
    mode: "auto",
    dmg: 19,
    hs: 1.5,
    rpm: 760,
    pellets: 1,
    mag: 100,
    reserve: 200,
    reload: 3.85,
    range: 100,
    falloffStart: 26,
    falloffEnd: 78,
    minDmgMult: 0.50,
    spreadHip: 0.048,
    spreadAds: 0.009,
    recoilPitch: 0.026,
    recoilYaw: 0.013,
    kickZ: 0.056,
    kickRot: 0.088,
    fovAds: 42,
    scope: false,
    moveMult: 0.85,
    switchTime: 0.48,
    tracer: "#ffdca8",
    muzzle: [0, 0.04, -0.52],
    audio: { type: "lmg" },
    scale: 1.0,
    hold: [0.24, -0.23, -0.40],
    normLen: 0.68,
    desc: "Bande de 100 balles à haute cadence. Rechargement long."
  }
];

/* Helpers lookup */
window.shFindWeaponIdx = function (idOrIdx) {
  if (typeof idOrIdx === "number" && idOrIdx >= 0 && idOrIdx < window.SH_WEAPONS.length) return idOrIdx;
  const idx = window.SH_WEAPONS.findIndex(w => w.id === idOrIdx);
  return idx >= 0 ? idx : 0;
};

/* Silhouettes SVG originales par catégorie / arme */
window.shWeaponSvg = function (wOrCat) {
  const id = typeof wOrCat === "string" ? wOrCat : (wOrCat?.id || wOrCat?.cat || "ar");
  const cat = typeof wOrCat === "string" ? wOrCat : (wOrCat?.cat || id);
  const map = {
    shotgun: `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M2 9.5h76v3H42l-2.4 5h-7l1.2-5H16L11 19H5l3.5-7H2z"/><rect x="44" y="12.4" width="18" height="3.2" rx="1"/><rect x="6" y="7.5" width="4" height="2"/></svg>`,
    striker: `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M4 9h62v3.5H49v5H38v-5H16L12 19H6l3-6.5H4z"/><circle cx="43.5" cy="15.5" r="4.8"/><rect x="64" y="9.8" width="12" height="2.2"/></svg>`,
    smg:     `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M6 8.5h54l16 1.5v3.2L60 14.5H26l-2.5 6h-5.8l2.2-6H6z"/><rect x="33" y="13.5" width="24" height="4.4" rx="2"/><rect x="18" y="6.8" width="14" height="1.8"/></svg>`,
    viper:   `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M12 8.5h40l6 1h16v3.2H58l-4 1.3H38l-2 7h-5l1.6-7H20l-2 5h-5l2-5.5z"/><rect x="44" y="13.5" width="5.5" height="8" rx="1" transform="skewX(-12)"/><rect x="26" y="5.8" width="10" height="2.6"/></svg>`,
    ar:      `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M3 8.5h50l26 1.4v2.6L53 13.8H40l-2.5 7h-5.2l1.8-7H18L14 19H7l3-6.2H3z"/><rect x="43" y="13.4" width="5.5" height="8.2" rx="1" transform="skewX(-14)"/><rect x="25" y="5.2" width="16" height="3.2" rx=".8"/></svg>`,
    nomad:   `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M2 8.5h56l22 1.2v2.8L58 14H41l-2.2 6.8h-5l1.6-6.8H19l-5 5.4H6l4-6.2H2z"/><path d="M44 13.4h6l-1.5 8.5h-5.5z"/><rect x="23" y="5.4" width="19" height="3" rx=".6"/></svg>`,
    sniper:  `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M2 10.5h44l36 .8v1.8L46 14H28l-2.5 5.8h-4.6l1.5-5.8H12l-4 5H2l2.5-5.5z"/><rect x="24" y="4.5" width="24" height="3.8" rx="1.2"/><rect x="29" y="8.2" width="2.4" height="2.4"/><rect x="41" y="8.2" width="2.4" height="2.4"/><path d="M58 13.5l5 7h2l-4-7z"/></svg>`,
    faucon:  `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M2 10.5h42l32 .7v-1.2h6v4h-6v-1l-32 .9H29l-2.2 5.6H22l1.4-5.6H11l-4 4.8H2l2.2-5z"/><rect x="20" y="3.8" width="28" height="4.2" rx="1.2"/><rect x="26" y="8" width="2.5" height="2.5"/><rect x="40" y="8" width="2.5" height="2.5"/><path d="M56 13.5l6 7.5h2.2l-4.6-7.5z"/></svg>`,
    lmg:     `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M3 8.5h50l25 1.2v3L53 14.5H45v5.5H31v-5.5H19L15 20H8l3-6.5H3z"/><rect x="33" y="13.5" width="10" height="7" rx="1"/><rect x="23" y="5.8" width="14" height="2.6"/><path d="M62 13.2l5 7.2h2l-4-7.2z"/></svg>`,
    titan:   `<svg viewBox="0 0 84 24" fill="currentColor"><path d="M2 8.2h52l27 1v3.4L54 14.2H47v6.2H29v-6.2H17L13 20H6l3-6.8H2z"/><rect x="31" y="13.5" width="14" height="7.5" rx="1.2"/><rect x="20" y="5.2" width="16" height="2.8"/><path d="M64 13.2l5.5 7.4h2.2l-4.2-7.4z"/></svg>`
  };
  return map[id] || map[cat] || map.ar;
};

/* Parseur GLB 2.0 générique zéro-dépendance compatible WebGL2 MRT */
window.shLoadWeaponGLB = async function (LP, w) {
  const { BufferGeo, FloatAttr, ShaderMat, Texture, GLSL3, Group, Mesh, DoubleSide } = LP;
  const res = await fetch(w.glb);
  if (!res.ok) throw new Error(`HTTP ${res.status} en chargeant ${w.glb}`);
  const buf = await res.arrayBuffer();
  const dv = new DataView(buf);

  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error("Fichier GLB invalide");
  let offset = 12, gltf = null, binOffset = 0, binLength = 0;
  while (offset < buf.byteLength) {
    const chunkLen = dv.getUint32(offset, true);
    const chunkType = dv.getUint32(offset + 4, true);
    if (chunkType === 0x4E4F534A) {
      gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, offset + 8, chunkLen)));
    } else if (chunkType === 0x004E4942) {
      binOffset = offset + 8;
      binLength = chunkLen;
    }
    offset += 8 + chunkLen;
  }
  if (!gltf) throw new Error("JSON GLB manquant");
  const binBuf = buf.slice(binOffset, binOffset + binLength);

  function readAccessor(accIdx) {
    const acc = gltf.accessors[accIdx];
    const bv = gltf.bufferViews[acc.bufferView];
    const byteOff = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[acc.type] || 1;
    const count = acc.count * comps;
    const ct = acc.componentType;
    if (ct === 5126) return new Float32Array(binBuf, byteOff, count);
    if (ct === 5123) return new Uint16Array(binBuf, byteOff, count);
    if (ct === 5125) return new Uint32Array(binBuf, byteOff, count);
    if (ct === 5121) return new Uint8Array(binBuf, byteOff, count);
    return new Float32Array(binBuf, byteOff, count);
  }

  const texCache = new Map();
  async function loadTex(texIdx) {
    if (texIdx === undefined || texIdx === null) return null;
    if (texCache.has(texIdx)) return texCache.get(texIdx);
    const texDef = gltf.textures?.[texIdx];
    const imgDef = texDef && gltf.images?.[texDef.source];
    if (!imgDef || imgDef.bufferView === undefined) return null;
    const bv = gltf.bufferViews[imgDef.bufferView];
    const blob = new Blob([new Uint8Array(binBuf, bv.byteOffset || 0, bv.byteLength)], { type: imgDef.mimeType || "image/png" });
    const imgUrl = URL.createObjectURL(blob);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => { URL.revokeObjectURL(imgUrl); resolve(el); };
      el.onerror = (err) => { URL.revokeObjectURL(imgUrl); reject(err); };
      el.src = imgUrl;
    });
    const tex = new Texture(img);
    tex.flipY = false;
    tex.needsUpdate = true;
    texCache.set(texIdx, tex);
    return tex;
  }

  const whiteCv = document.createElement("canvas");
  whiteCv.width = whiteCv.height = 2;
  const wctx = whiteCv.getContext("2d");
  wctx.fillStyle = "#ffffff";
  wctx.fillRect(0, 0, 2, 2);
  const whiteTex = new Texture(whiteCv);
  whiteTex.needsUpdate = true;

  const blackCv = document.createElement("canvas");
  blackCv.width = blackCv.height = 2;
  const bctx = blackCv.getContext("2d");
  bctx.fillStyle = "#000000";
  bctx.fillRect(0, 0, 2, 2);
  const blackTex = new Texture(blackCv);
  blackTex.needsUpdate = true;

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const m of gltf.meshes || []) {
    for (const prim of m.primitives || []) {
      const p = readAccessor(prim.attributes.POSITION);
      for (let i = 0; i < p.length; i += 3) {
        if (p[i] < minX) minX = p[i]; if (p[i] > maxX) maxX = p[i];
        if (p[i + 1] < minY) minY = p[i + 1]; if (p[i + 1] > maxY) maxY = p[i + 1];
        if (p[i + 2] < minZ) minZ = p[i + 2]; if (p[i + 2] > maxZ) maxZ = p[i + 2];
      }
    }
  }
  const cx = (minX + maxX) * 0.5, cy = (minY + maxY) * 0.5, cz = (minZ + maxZ) * 0.5;
  const maxSpan = Math.max(maxX - minX, maxY - minY, maxZ - minZ) || 1;
  const normScale = (w.normLen || 0.62) / maxSpan;
  const [tr, tg, tb] = w.themeRGB || [0.94, 0.71, 0.16];

  const root = new Group();
  const bodyWrap = new Group();
  root.add(bodyWrap);

  const sharedUniforms = {
    uTime: { value: 0 },
    uCharge: { value: 1.0 },
    uPulse: { value: 0.0 },
    uOvercharge: { value: 0.0 },
    uTheme: { value: LP.V(tr, tg, tb) }
  };

  for (let mi = 0; mi < (gltf.meshes || []).length; mi++) {
    const m = gltf.meshes[mi];
    for (const prim of m.primitives || []) {
      const geo = new BufferGeo();
      const posRaw = readAccessor(prim.attributes.POSITION);
      const pos = new Float32Array(posRaw.length);
      for (let i = 0; i < posRaw.length; i += 3) {
        pos[i]     = (posRaw[i] - cx) * normScale;
        pos[i + 1] = (posRaw[i + 1] - cy) * normScale;
        pos[i + 2] = (posRaw[i + 2] - cz) * normScale;
      }
      geo.setAttribute("position", new FloatAttr(pos, 3));
      if (prim.attributes.NORMAL !== undefined) geo.setAttribute("normal", new FloatAttr(readAccessor(prim.attributes.NORMAL), 3));
      if (prim.attributes.TEXCOORD_0 !== undefined) geo.setAttribute("uv", new FloatAttr(readAccessor(prim.attributes.TEXCOORD_0), 2));
      if (prim.indices !== undefined) geo.setIndex(new FloatAttr(readAccessor(prim.indices), 1));
      geo.computeBoundingSphere();

      const matDef = gltf.materials?.[prim.material] || {};
      const matName = (matDef.name || "").toLowerCase();
      const meshName = (m.name || "").toLowerCase();
      const isGlass = matDef.alphaMode === "BLEND" || matName.includes("glass") || matName.includes("blinn") || meshName.includes("glass");
      const isOutline = !isGlass && !matDef.pbrMetallicRoughness?.baseColorTexture && (matName.includes("lambert") || matName.includes("outline"));
      if (isOutline) continue;

      let shader;
      if (isGlass) {
        shader = new ShaderMat({
          glslVersion: GLSL3,
          transparent: true,
          depthWrite: false,
          side: DoubleSide,
          uniforms: { ...sharedUniforms },
          vertexShader: `
            out vec2 vUv; out vec3 vN; out vec3 vV;
            void main(){
              vUv = uv;
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vN = normalize(normalMatrix * normal);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `
            layout(location=0) out highp vec4 o;
            layout(location=1) out highp vec4 g;
            in vec2 vUv; in vec3 vN; in vec3 vV;
            uniform float uTime, uCharge, uPulse, uOvercharge;
            uniform vec3 uTheme;
            void main(){
              float fres = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.4);
              vec3 lowCol = vec3(0.75, 0.2, 0.12);
              vec3 base = mix(lowCol, uTheme * 0.72, clamp(uCharge, 0.0, 1.0));
              float a = clamp(0.18 + fres * 0.25, 0.0, 0.45);
              o = vec4(base, a);
              g = vec4(0.0);
            }`
        });
      } else {
        const bTex = (await loadTex(matDef.pbrMetallicRoughness?.baseColorTexture?.index)) || whiteTex;
        const eTex = (await loadTex(matDef.emissiveTexture?.index)) || blackTex;
        shader = new ShaderMat({
          glslVersion: GLSL3,
          side: DoubleSide,
          uniforms: { ...sharedUniforms, uBase: { value: bTex }, uEm: { value: eTex } },
          vertexShader: `
            out vec2 vUv; out vec3 vN; out vec3 vV;
            void main(){
              vUv = uv;
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vN = normalize(normalMatrix * normal);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }`,
          fragmentShader: `
            layout(location=0) out highp vec4 o;
            layout(location=1) out highp vec4 g;
            in vec2 vUv; in vec3 vN; in vec3 vV;
            uniform float uTime, uCharge, uPulse, uOvercharge;
            uniform vec3 uTheme;
            uniform sampler2D uBase, uEm;
            void main(){
              vec3 tex = texture(uBase, vUv).rgb;
              vec3 n = normalize(vN);
              if (!gl_FrontFacing) n = -n;
              vec3 l1 = normalize(vec3(0.55, 0.85, 0.7));
              vec3 l2 = normalize(vec3(-0.65, 0.3, -0.4));
              float diff = max(dot(n, l1), 0.0) * 0.58 + max(dot(n, l2), 0.0) * 0.22 + 0.42;
              vec3 col = tex * diff;
              o = vec4(col, 1.0);
              g = vec4(0.0);
            }`
        });
      }

      const mesh = new Mesh(geo, shader);
      mesh.castShadow = false;
      mesh.userData.isGlass = !!isGlass;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      bodyWrap.add(mesh);
    }
  }

  bodyWrap.rotation.y = w.rotY ?? Math.PI;

  const mz = w.muzzle || [0, 0.04, -0.44];
  const flash = buildMuzzleFlash(LP, w);
  flash.position.set(mz[0], mz[1], mz[2]);
  root.add(flash);

  root.userData.flash = flash;
  root.userData.muzzle = mz;
  root.userData.uniforms = sharedUniforms;
  root.userData.isGLB = true;
  return root;
};

function buildMuzzleFlash(LP, w) {
  const flash = LP.ee((b) => {
    const col = w.theme || "#ffd479";
    b.box(0, 0, 0, 0.24, 0.032, 0.02, LP.d.plain, col, { em: 4.0, flat: 1 });
    b.box(0, 0, 0, 0.032, 0.24, 0.02, LP.d.plain, col, { em: 4.0, flat: 1 });
    b.box(0, 0, 0, 0.16, 0.026, 0.02, LP.d.plain, "#ffffff", { em: 3.6, rz: 0.785, flat: 1 });
    b.box(0, 0, 0, 0.16, 0.026, 0.02, LP.d.plain, "#ffffff", { em: 3.6, rz: -0.785, flat: 1 });
    b.ball(0, 0, -0.035, 0.068, LP.d.plain, col, { em: 4.2, seg: 8, seg2: 6 });
  });
  flash.visible = false;
  flash.castShadow = false;
  return flash;
}

/* Modèles 3D tactiques procéduraux détaillés (WebGL2 MRT safe, zéro téléchargement) */
window.shBuildWeaponModel = function (LP, w) {
  const g = new LP.Group();
  const M = LP.d.metal;
  const W = LP.d.wood;
  const P = LP.d.plain;
  const acc = w.theme || "#f0b429";
  const body = LP.ee((b) => {
    if (w.id === "striker") {
      // Fusil à pompe semi-auto compact avec tambour
      b.box(0, 0.02, -0.05, 0.068, 0.095, 0.36, M, "#2c343a", { bev: 0.01 });
      b.box(0, 0.05, -0.29, 0.036, 0.036, 0.30, M, "#1e2428", { bev: 0.008 }); // canon lourd
      b.box(0, 0.01, -0.27, 0.028, 0.028, 0.24, M, "#364047", { bev: 0.006 }); // tube gaz
      b.box(0, -0.06, -0.08, 0.12, 0.11, 0.09, M, "#22292e", { bev: 0.02 }); // tambour
      b.box(0, -0.055, -0.08, 0.124, 0.018, 0.024, P, acc, { flat: 1 });
      b.box(0, -0.01, 0.20, 0.052, 0.085, 0.20, W, "#3b3a36", { bev: 0.01 }); // crosse
      b.box(0, -0.06, 0.07, 0.044, 0.11, 0.052, W, "#1f2428", { rx: 0.25 }); // poignée
      b.box(0, 0.075, -0.03, 0.032, 0.022, 0.18, M, "#151a1e"); // rail
      b.box(0, 0.085, -0.20, 0.03, 0.025, 0.05, M, "#444e55"); // guidon
    } else if (w.id === "viper") {
      // Mitraillette compacte moderne + silencieux
      b.box(0, 0.02, -0.04, 0.052, 0.078, 0.28, M, "#252f36", { bev: 0.008 });
      b.box(0, 0.036, -0.27, 0.038, 0.038, 0.22, M, "#141a1e", { bev: 0.012 }); // silencieux
      b.box(0, 0.02, -0.18, 0.056, 0.056, 0.14, M, "#323f48", { bev: 0.006 }); // garde-main
      b.box(0, 0.02, -0.18, 0.059, 0.012, 0.09, P, acc, { flat: 1 });
      b.box(0, -0.095, -0.08, 0.032, 0.15, 0.048, M, "#182026", { rx: -0.16 }); // chargeur 9mm
      b.box(0, -0.065, 0.06, 0.038, 0.10, 0.046, W, "#1a2024", { rx: 0.24 }); // poignée
      b.box(0, -0.055, -0.18, 0.03, 0.07, 0.03, W, "#1d2428"); // poignée avant
      b.box(0, 0.072, -0.04, 0.032, 0.032, 0.055, M, "#171d22"); // viseur holo
      b.ball(0, 0.076, -0.035, 0.007, P, "#ff3b2f", { em: 2.5 });
      b.box(0, 0.018, 0.16, 0.034, 0.048, 0.16, M, "#2c363e", { bev: 0.006 }); // crosse rétractable
    } else if (w.id === "kestrel") {
      // Fusil d'assaut 5.56 tactique moderne
      b.box(0, 0.02, -0.03, 0.058, 0.082, 0.34, M, "#2f3938", { bev: 0.008 });
      b.box(0, 0.026, -0.27, 0.052, 0.054, 0.22, M, "#3e4a47", { bev: 0.006 }); // garde-main
      b.box(0, 0.035, -0.43, 0.022, 0.022, 0.18, M, "#192020", { bev: 0.004 }); // canon
      b.box(0, 0.035, -0.52, 0.030, 0.030, 0.045, M, "#252c2d"); // cache-flamme
      b.box(0, 0.032, -0.22, 0.056, 0.010, 0.14, P, acc, { flat: 1 }); // bande tactique
      b.box(0, -0.095, -0.10, 0.036, 0.145, 0.056, M, "#202726", { rx: -0.22 }); // chargeur courbe
      b.box(0, -0.06, 0.075, 0.04, 0.105, 0.048, W, "#1a2022", { rx: 0.26 }); // poignée
      b.box(0, -0.038, -0.23, 0.032, 0.065, 0.032, W, "#22292b", { rx: -0.12 }); // grip avant
      b.box(0, 0.012, 0.22, 0.046, 0.082, 0.20, W, "#2c3434", { bev: 0.01 }); // crosse
      b.box(0, 0.072, -0.02, 0.032, 0.014, 0.28, M, "#1a2020"); // rail picatinny
      b.box(0, 0.092, -0.04, 0.036, 0.038, 0.07, M, "#14191b"); // optique point rouge
      b.ball(0, 0.092, -0.02, 0.006, P, "#ff3b2f", { em: 2.8 });
    } else if (w.id === "nomad") {
      // Fusil d'assaut lourd 7.62
      b.box(0, 0.022, -0.04, 0.064, 0.088, 0.36, M, "#322e2b", { bev: 0.008 });
      b.box(0, 0.026, -0.28, 0.056, 0.058, 0.24, W, "#5a4230", { bev: 0.008 }); // garde-main bois/tan
      b.box(0, 0.036, -0.45, 0.026, 0.026, 0.20, M, "#1b1d1e", { bev: 0.005 }); // canon lourd
      b.box(0, 0.036, -0.54, 0.036, 0.032, 0.05, M, "#2d2a28"); // frein de bouche
      b.box(0, 0.04, -0.04, 0.068, 0.012, 0.14, P, acc, { flat: 1 });
      b.box(0, -0.105, -0.11, 0.04, 0.165, 0.062, M, "#201e1c", { rx: -0.26 }); // chargeur 7.62
      b.box(0, -0.062, 0.08, 0.042, 0.11, 0.052, W, "#3c2e22", { rx: 0.26 });
      b.box(0, 0.005, 0.24, 0.05, 0.095, 0.24, W, "#4f3a2a", { bev: 0.012 }); // crosse pleine
      b.box(0, 0.086, -0.05, 0.038, 0.042, 0.09, M, "#171819"); // optique tactique
      b.ball(0, 0.088, -0.03, 0.007, P, "#f0b429", { em: 2.6 });
    } else if (w.id === "faucon") {
      // Sniper anti-matériel .50 à verrou avec lunette ×6 et bipied
      b.box(0, 0.02, -0.02, 0.064, 0.09, 0.36, M, "#2d3230", { bev: 0.008 });
      b.box(0, 0.038, -0.38, 0.028, 0.028, 0.44, M, "#1b1f20", { bev: 0.006 }); // long canon
      b.box(0, 0.038, -0.60, 0.052, 0.042, 0.075, M, "#2a2d2c"); // gros frein de bouche
      b.box(0, 0.025, -0.26, 0.054, 0.048, 0.24, M, "#3e423e", { bev: 0.006 }); // châssis avant
      b.box(0, 0.026, -0.24, 0.058, 0.010, 0.16, P, acc, { flat: 1 });
      b.box(0, 0.105, -0.08, 0.048, 0.048, 0.26, M, "#16191a", { bev: 0.014 }); // lunette ×6
      b.box(0, 0.105, -0.22, 0.06, 0.06, 0.04, M, "#1c2022", { bev: 0.01 }); // objectif avant
      b.box(0, 0.074, -0.02, 0.028, 0.032, 0.026, M, "#262b2c");
      b.box(0, 0.074, -0.14, 0.028, 0.032, 0.026, M, "#262b2c");
      b.box(0, -0.065, -0.10, 0.04, 0.09, 0.078, M, "#1b1f20"); // chargeur .50
      b.box(0, -0.062, 0.09, 0.042, 0.105, 0.05, W, "#1f2322", { rx: 0.25 });
      b.box(0, 0.012, 0.24, 0.052, 0.086, 0.24, M, "#303532", { bev: 0.01 }); // crosse lourde
      b.box(-0.045, -0.05, -0.35, 0.016, 0.12, 0.016, M, "#202424", { rz: 0.35 }); // bipied gauche
      b.box(0.045, -0.05, -0.35, 0.016, 0.12, 0.016, M, "#202424", { rz: -0.35 }); // bipied droit
      b.box(0.055, 0.042, 0.06, 0.05, 0.016, 0.016, M, "#c8a96e"); // levier de verrou
    } else if (w.id === "bastion" || w.id === "titan") {
      // Mitrailleuse légère LMG (boîte chargeur, canon perforé, poignée transport)
      const isTitan = w.id === "titan";
      b.box(0, 0.028, -0.04, 0.078, 0.105, 0.40, M, isTitan ? "#35312a" : "#2c353d", { bev: 0.01 });
      b.box(0, 0.042, -0.34, 0.064, 0.064, 0.28, M, "#3d474e", { bev: 0.008 }); // dissipateur
      b.box(0, 0.042, -0.52, 0.028, 0.028, 0.22, M, "#171c20", { bev: 0.005 }); // canon
      b.box(0, 0.042, -0.62, 0.036, 0.036, 0.045, M, "#2a3238"); // cache-flamme
      b.box(0, -0.095, -0.11, isTitan ? 0.145 : 0.115, 0.13, 0.12, M, isTitan ? "#4a3e2c" : "#26333c", { bev: 0.014 }); // boîte munition
      b.box(0, -0.045, -0.11, isTitan ? 0.15 : 0.12, 0.016, 0.09, P, acc, { flat: 1 }); // bande dorée
      b.box(0, -0.068, 0.09, 0.044, 0.11, 0.054, W, "#1a2024", { rx: 0.24 });
      b.box(0, 0.015, 0.24, 0.058, 0.096, 0.22, W, "#2b3236", { bev: 0.012 }); // crosse lourde
      b.box(0, 0.095, -0.04, 0.028, 0.024, 0.20, M, "#1a2024"); // rail / poignée
      b.box(0, 0.112, -0.12, 0.034, 0.034, 0.06, M, "#14191d"); // optique
      b.box(-0.05, -0.045, -0.34, 0.016, 0.11, 0.016, M, "#22292e", { rz: 0.35 });
      b.box(0.05, -0.045, -0.34, 0.016, 0.11, 0.016, M, "#22292e", { rz: -0.35 });
    } else {
      // Placeholder générique pendant chargement GLB
      b.box(0, 0, -0.08, 0.06, 0.088, 0.36, M, "#2a3338", { bev: 0.012 });
      b.box(0, 0.025, -0.28, 0.026, 0.026, 0.20, M, "#171c20", { bev: 0.005 });
      b.box(0, 0.038, -0.06, 0.064, 0.012, 0.12, P, acc, { flat: 1 });
    }
  });
  body.castShadow = false;
  g.add(body);

  const flash = buildMuzzleFlash(LP, w);
  flash.position.set(...(w.muzzle || [0, 0.04, -0.44]));
  g.add(flash);
  g.userData.flash = flash;
  g.userData.muzzle = w.muzzle || [0, 0.04, -0.44];
  return g;
};
