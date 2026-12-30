/**
 * Script de bundling esbuild pour le client navigateur Three.js (PC & Mobile).
 * Empaquette le SDK officiel @colyseus/sdk 0.18 + @colyseus/schema v5 + la simulation partagée (shared/*)
 * dans un bundle autonome local `client/colyseus-client.bundle.js` (et le synchronise vers `android-app/www/client/`).
 * Garantit un fonctionnement 100% hors-ligne sur Wi-Fi local sans CDN Internet.
 */

const path = require("path");
const fs = require("fs");
const esbuild = require("esbuild");

const ROOT = path.resolve(__dirname, "..");
const entry = path.join(ROOT, "client", "colyseus-client.js");
const outfile = path.join(ROOT, "client", "colyseus-client.bundle.js");
const androidOutDir = path.join(ROOT, "android-app", "www", "client");

async function build() {
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    sourcemap: false,
    minify: false,
    define: {
      "process.env.NODE_ENV": '"production"'
    },
    logLevel: "info"
  });

  const stat = fs.statSync(outfile);
  console.log(`[build:client] Bundle genere : ${outfile} (${(stat.size / 1024).toFixed(1)} Ko)`);

  if (fs.existsSync(path.join(ROOT, "android-app", "www"))) {
    fs.mkdirSync(androidOutDir, { recursive: true });
    fs.copyFileSync(outfile, path.join(androidOutDir, "colyseus-client.bundle.js"));
    console.log(`[build:client] Synchronise vers android-app/www/client/colyseus-client.bundle.js`);
  }
}

build().catch((err) => {
  console.error("[build:client] Echec :", err);
  process.exit(1);
});
