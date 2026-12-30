const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const srcDir = __dirname;
const htmlPath = path.join(root, "LaPorteuse.html");

const cssFiles = ["shooter_styles.css", "shooter_touch.css", "shooter_io.css"];
const jsFiles = [
  "../shared/physicsConfig.js",
  "shooter_raygun.js",
  "shooter_audio.js",
  "shooter_destruction.js",
  "shooter_birds.js",
  "shooter_mobile.js",
  "shooter_mp.js",
  "shooter_perf.js",
  "shooter_fun.js",
  "shooter_core.js"
];

const read = (f) => fs.readFileSync(path.join(srcDir, f), "utf8");
const newCss = cssFiles.map(read).join("\n");
const newJs = jsFiles.map(read).join("\n");

let html = fs.readFileSync(htmlPath, "utf8");

const cssTag = '<style id="shooter-css">';
const cssStart = html.indexOf(cssTag);
const cssEnd = html.indexOf("</style>", cssStart);
if (cssStart < 0 || cssEnd < 0) throw new Error("Missing <style id=\"shooter-css\"> block");

html = html.slice(0, cssStart + cssTag.length) + "\n" + newCss + "\n" + html.slice(cssEnd);

const jsTag = '<script id="shooter-js">';
const jsStart = html.indexOf(jsTag);
const jsEnd = html.indexOf("</script>", jsStart);
if (jsStart < 0 || jsEnd < 0) throw new Error("Missing <script id=\"shooter-js\"> block");

html = html.slice(0, jsStart + jsTag.length) + "\n" + newJs + "\n" + html.slice(jsEnd);

fs.writeFileSync(htmlPath, html, "utf8");

const stat = fs.statSync(htmlPath);
console.log(`Rebuilt LaPorteuse.html from src/! Size: ${stat.size} bytes`);
for (const k of [
  "shLoadWeaponGLB", "ShMobile", "ShMultiplayer", "ShBirds", "SH_PHYS_CFG",
  "fire_req", "ev_batch", "birds_snap", "phys_snap", "world_sync",
  "sh-touch", "sh-mp-modal",
  "cad_slop.glb", "hache_viking.glb", "fusil_a_pompe.glb", "pp19_bizon.glb",
  "vt-emblem", "sl-ammo", "tb-crouch"
]) {
  console.log(`  ${k.padEnd(20)}: ${html.includes(k)}`);
}
const count = (re) => (html.match(re) || []).length;
console.log(`  <style>=${count(/<style/g)} </style>=${count(/<\/style>/g)}`);
console.log(`  <script>=${count(/<script/g)} </script>=${count(/<\/script>/g)}`);
