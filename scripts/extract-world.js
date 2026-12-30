/**
 * Extraction déterministe de la géométrie physique de Valsourd (Chapitre 1, graine 23)
 * directement depuis le générateur procédural de LaPorteuse.html.
 * Produit shared/worldData.js utilisé à l'identique par le serveur Node.js et le client Three.js.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const htmlPath = path.join(__dirname, "..", "LaPorteuse.html");
const outPath = path.join(__dirname, "..", "shared", "worldData.js");

const html = fs.readFileSync(htmlPath, "utf8");
const marker = '<script type="module">';
const modStart = html.indexOf(marker);
const modEnd = html.lastIndexOf("</script>");
if (modStart < 0 || modEnd < 0) {
  throw new Error("Impossible de localiser <script type=\"module\"> dans LaPorteuse.html");
}

let code = html.slice(modStart + marker.length, modEnd);
const ehIdx = code.lastIndexOf("await Eh();");
if (ehIdx < 0) {
  throw new Error("Impossible de localiser 'await Eh();' dans le module moteur");
}

// Coupe juste avant l'instanciation WebGL `await Eh(); var zi = window.G = new ib;`
// et expose Eh + le générateur de niveau Ap[1] (Valsourd).
code = code.slice(0, ehIdx) + "\nglobalThis.__EXTRACTED_EH = Eh;\nglobalThis.__EXTRACTED_AP = Ap;\n";

function makeMock2DCtx() {
  const grad = { addColorStop() {} };
  return {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineCap: "round",
    lineJoin: "round",
    globalAlpha: 1,
    font: "16px serif",
    textAlign: "left",
    textBaseline: "alphabetic",
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    rect() {},
    fill() {},
    stroke() {},
    save() {},
    restore() {},
    clip() {},
    clearRect() {},
    fillRect() {},
    strokeRect() {},
    fillText() {},
    strokeText() {},
    translate() {},
    rotate() {},
    scale() {},
    setTransform() {},
    measureText(str) {
      return { width: String(str || "").length * 10 + 8 };
    },
    createLinearGradient() { return grad; },
    createRadialGradient() { return grad; },
    getImageData(x, y, w, h) {
      return { data: new Uint8ClampedArray(Math.max(1, w * h * 4)), width: w, height: h };
    },
    putImageData() {},
    drawImage() {}
  };
}

function makeMockElement(tag) {
  return {
    tagName: String(tag || "DIV").toUpperCase(),
    width: 256,
    height: 256,
    style: { setProperty() {} },
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    dataset: {},
    innerHTML: "",
    textContent: "",
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    remove() {},
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return makeMockElement("div"); },
    querySelectorAll() { return []; },
    getContext(type) {
      if (type === "2d") return makeMock2DCtx();
      return null;
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 256, height: 256 }; }
  };
}

const sandbox = {
  console,
  Math,
  Date,
  Uint8Array,
  Uint16Array,
  Uint32Array,
  Int8Array,
  Int16Array,
  Int32Array,
  Float32Array,
  Float64Array,
  Uint8ClampedArray,
  ArrayBuffer,
  DataView,
  Map,
  Set,
  WeakMap,
  WeakSet,
  Promise,
  Symbol,
  RegExp,
  Error,
  TypeError,
  RangeError,
  JSON,
  Number,
  String,
  Boolean,
  Object,
  Array,
  parseInt,
  parseFloat,
  isNaN,
  isFinite,
  encodeURIComponent,
  decodeURIComponent,
  Response,
  Blob,
  DecompressionStream,
  ReadableStream,
  TextDecoder,
  TextEncoder,
  URL,
  atob: (b64) => Buffer.from(b64, "base64").toString("binary"),
  btoa: (bin) => Buffer.from(bin, "binary").toString("base64"),
  performance: { now: () => Date.now() },
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  innerWidth: 1920,
  innerHeight: 1080,
  devicePixelRatio: 1,
  navigator: { userAgent: "NodeExtractor", maxTouchPoints: 0 },
  location: { host: "127.0.0.1:8765", protocol: "http:", hostname: "127.0.0.1" },
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  addEventListener: () => {},
  removeEventListener: () => {},
  document: {
    documentElement: { style: { setProperty() {} }, dataset: {} },
    body: makeMockElement("body"),
    fonts: { load: () => Promise.resolve() },
    createElement: (tag) => makeMockElement(tag),
    createElementNS: (_ns, tag) => makeMockElement(tag),
    getElementById: (id) => makeMockElement(id),
    querySelector: () => makeMockElement("div"),
    querySelectorAll: () => [],
    addEventListener: () => {}
  }
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;

vm.createContext(sandbox);
vm.runInContext(code, sandbox, { timeout: 30000 });

const Ap = sandbox.__EXTRACTED_AP;
if (!Ap || typeof Ap[1] !== "function") {
  throw new Error("Ap[1] (Valsourd) introuvable après exécution");
}

const mockGame = {
  p: { x: 0, y: 0, z: 42 },
  hierK: 0,
  S: { ch: 1, f: {} },
  has: () => false,
  flag: () => {},
  roofed: () => null,
  save: () => {},
  note: () => {},
  puzzle: () => {},
  solved: () => {},
  cine: () => Promise.resolve(),
  wake: () => {},
  noise: () => {},
  A: { play: () => ({ stop() {} }) },
  ui: { hint() {}, objective() {}, board() {}, hud() {} },
  lou: { show() {}, g: { position: { set() {} }, rotation: { y: 0 } } },
  po: { show() {}, g: { position: { set() {} }, rotation: { y: 0 } }, last: { copy() {} } }
};

(async () => {
if (typeof sandbox.__EXTRACTED_EH === "function") {
  await sandbox.__EXTRACTED_EH();
}
const level = Ap[1](mockGame, false);

const round4 = (n) => Math.round(Number(n) * 10000) / 10000;

const colliders = level.colliders.map((c, idx) => {
  // Certains murs/barrières ont une callback off() dynamique dans le mode histoire (ex: R.off = () => s.has("standard")).
  // En mode Shooter (s.has() === false), aucun n'est désactivé au départ.
  if (c.r !== undefined) {
    return {
      idx,
      x: round4(c.x),
      z: round4(c.z),
      y0: round4(c.y0),
      y1: round4(c.y1),
      r: round4(c.r)
    };
  }
  return {
    idx,
    x: round4(c.x),
    z: round4(c.z),
    y0: round4(c.y0),
    y1: round4(c.y1),
    hw: round4(c.hw),
    hd: round4(c.hd),
    s: round4(c.s),
    c: round4(c.c),
    R: round4(c.R)
  };
});

const plats = level.plats.map((p, idx) => ({
  idx,
  x: round4(p.x),
  z: round4(p.z),
  y0: round4(p.y0),
  y1: round4(p.y1),
  hw: round4(p.hw),
  hd: round4(p.hd),
  s: round4(p.s),
  c: round4(p.c),
  R: round4(p.R)
}));

const rooms = (level.rooms || []).map((r) => ({
  x: round4(r.x),
  z: round4(r.z),
  hw: round4(r.hw),
  hd: round4(r.hd),
  c: round4(r.c),
  s: round4(r.s),
  top: round4(r.top)
}));

const spawn = {
  x: round4(level.spawn?.x ?? 0),
  z: round4(level.spawn?.z ?? 42),
  ry: round4(level.spawn?.ry ?? 0)
};

// Points d'apparition PvP équilibrés et vérifiés sans collision dans Valsourd
const candidateSpawns = [
  { x: 0, z: 42, ry: 0 },
  { x: 0, z: 26, ry: 0 },
  { x: -3.5, z: 12, ry: 0 },
  { x: 3.8, z: -2, ry: 3.1416 },
  { x: -3.2, z: -18, ry: 3.1416 },
  { x: 2.5, z: -26, ry: 3.1416 },
  { x: -5.5, z: 31, ry: -0.4 },
  { x: 5.5, z: 18, ry: 0.4 }
];

fs.mkdirSync(path.dirname(outPath), { recursive: true });
const outContent = `/**
 * Géométrie physique déterministe du village de Valsourd (Chapitre 1, graine 23).
 * Généré automatiquement par scripts/extract-world.js depuis LaPorteuse.html.
 * Partagé entre le serveur autoritaire Node.js (Colyseus) et le client Three.js.
 */

const VALSOURD_SPAWN = ${JSON.stringify(spawn)};

const VALSOURD_SPAWN_POINTS = ${JSON.stringify(candidateSpawns, null, 2)};

const VALSOURD_COLLIDERS = ${JSON.stringify(colliders)};

const VALSOURD_PLATS = ${JSON.stringify(plats)};

const VALSOURD_ROOMS = ${JSON.stringify(rooms)};

module.exports = {
  VALSOURD_SPAWN,
  VALSOURD_SPAWN_POINTS,
  VALSOURD_COLLIDERS,
  VALSOURD_PLATS,
  VALSOURD_ROOMS
};
`;

fs.writeFileSync(outPath, outContent, "utf8");
console.log(
  `[extract-world] OK -> ${outPath} (${colliders.length} colliders, ${plats.length} plats, ${rooms.length} rooms, spawn=${JSON.stringify(spawn)})`
);
})().catch((err) => { console.error(err); process.exit(1); });
