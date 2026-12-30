const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "LaPorteuse.html"), "utf8");

const cssTag = '<style id="shooter-css">\n';
const jsTag = '<script id="shooter-js">\n';
const cssStart = html.indexOf(cssTag);
const cssEnd = html.indexOf("\n</style>", cssStart);
const jsStart = html.indexOf(jsTag);
const jsEnd = html.indexOf("\n</script>", jsStart);

if (cssStart < 0 || cssEnd < 0 || jsStart < 0 || jsEnd < 0) {
  throw new Error(`Markers not found: css=${cssStart}:${cssEnd} js=${jsStart}:${jsEnd}`);
}

const cssAll = html.slice(cssStart + cssTag.length, cssEnd);
const jsAll = html.slice(jsStart + jsTag.length, jsEnd);

const jsMarkers = [
  ["shooter_raygun.js", "/* ===== LA PORTEUSE — ARSENAL 3D GLB"],
  ["shooter_audio.js", "/* ===== LA PORTEUSE — SYNTHÈSE AUDIO"],
  ["shooter_destruction.js", "/* ===== LA PORTEUSE — MOTEUR DE DESTRUCTION"],
  ["shooter_mobile.js", "/* ===== LA PORTEUSE — DÉTECTION APPAREIL"],
  ["shooter_mp.js", "/* ===== LA PORTEUSE — CLIENT MULTIJOUEUR"],
  ["shooter_perf.js", "/* ===== LA PORTEUSE — OPTIMISATION"],
  ["shooter_fun.js", "/* ===== LA PORTEUSE — 30 FONCTIONS"],
  ["shooter_core.js", "/* ===== LA PORTEUSE — MOTEUR SHOOTER COMPLET"]
];

console.log("CSS length:", cssAll.length);
console.log("JS length:", jsAll.length);
const positions = [];
for (const [name, marker] of jsMarkers) {
  const idx = jsAll.indexOf(marker);
  console.log("  JS", name, "->", idx);
  if (idx < 0) {
    // Print nearby header around window.ShAudio if audio marker differs
    if (name === "shooter_audio.js") {
      const alt = jsAll.indexOf("window.ShAudio");
      console.log("    alt window.ShAudio ->", alt, JSON.stringify(jsAll.slice(Math.max(0, alt - 80), alt + 20)));
    }
    positions.push([name, -1]);
  } else {
    positions.push([name, idx]);
  }
}

if (positions.some(([, i]) => i < 0)) {
  const altAudio = jsAll.indexOf("window.ShAudio");
  const idxAudio = positions.findIndex(([n]) => n === "shooter_audio.js");
  if (idxAudio >= 0 && positions[idxAudio][1] < 0 && altAudio >= 0) {
    const lineStart = jsAll.lastIndexOf("\n", altAudio - 1) + 1;
    // Check if previous line is a comment header
    const prevStart = jsAll.lastIndexOf("\n", Math.max(0, lineStart - 2)) + 1;
    const prevLine = jsAll.slice(prevStart, lineStart);
    positions[idxAudio][1] = prevLine.trimStart().startsWith("/*") ? prevStart : lineStart;
    console.log("  Resolved audio start ->", positions[idxAudio][1]);
  }
}

const cssMarkers = [
  ["shooter_styles.css", "/* ===== LA PORTEUSE — SHOOTER HUD"],
  ["shooter_touch.css", "/* Plein écran propre"],
  ["shooter_io.css", "/* ===== LA PORTEUSE — DESIGN SYSTÈME"]
];
const cssPos = cssMarkers.map(([n, m]) => {
  const idx = cssAll.indexOf(m);
  console.log("  CSS", n, "->", idx);
  return [n, idx];
});

if (positions.some(([, i]) => i < 0) || cssPos.some(([, i]) => i < 0)) {
  throw new Error("Could not locate all module boundaries");
}

for (let i = 0; i < positions.length; i++) {
  const [name, start] = positions[i];
  const end = i + 1 < positions.length ? positions[i + 1][1] : jsAll.length;
  const content = jsAll.slice(start, end).replace(/\n$/, "");
  const outPath = path.join(__dirname, name);
  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, content, "utf8");
    console.log("  Extracted", name, content.length);
  }
}

for (let i = 0; i < cssPos.length; i++) {
  const [name, start] = cssPos[i];
  const end = i + 1 < cssPos.length ? cssPos[i + 1][1] : cssAll.length;
  const content = cssAll.slice(start, end).replace(/\n$/, "");
  const outPath = path.join(__dirname, name);
  if (!fs.existsSync(outPath)) {
    fs.writeFileSync(outPath, content, "utf8");
    console.log("  Extracted", name, content.length);
  }
}

// Keep a backup of the exact pre-redesign LaPorteuse.html inside backups/
const backupPath = path.join(root, "backups", "LaPorteuse.pre-codm-hud.html");
if (!fs.existsSync(backupPath)) {
  fs.copyFileSync(path.join(root, "LaPorteuse.html"), backupPath);
  console.log("  Backed up LaPorteuse.html -> backups/LaPorteuse.pre-codm-hud.html");
}
