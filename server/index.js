/**
 * La Porteuse — Serveur Multijoueur LAN Autoritaire Node.js + Colyseus 0.18
 *
 * - Totalement indépendant du rendu Three.js / WebGL.
 * - Héberge la simulation autoritaire (GameRoom), le matchmaker Colyseus 0.18,
 *   l'API de découverte LAN (/api/info, /api/rooms) et les fichiers statiques du jeu
 *   pour les clients PC et mobiles connectés en Wi-Fi local (zéro connexion Internet requise).
 */

const http = require("http");
const path = require("path");
const fs = require("fs");
const os = require("os");
const express = require("express");
const { Server, matchMaker } = require("@colyseus/core");
const { WebSocketTransport } = require("@colyseus/ws-transport");
const { GameRoom } = require("./rooms/GameRoom");
const { SIM_CONSTANTS } = require("../shared/sim");

const ROOT_DIR = path.resolve(__dirname, "..");
const DEFAULT_PORT = parseInt(process.env.PORT || "8765", 10);
const ROOM_TYPE = "valsourd_fps";

/** Détecte toutes les adresses IPv4 locales non-loopback (Wi-Fi / Ethernet LAN). */
function getLanAddresses() {
  const ifs = os.networkInterfaces();
  const list = [];
  for (const name of Object.keys(ifs)) {
    for (const ni of ifs[name] || []) {
      if (ni.family === "IPv4" && !ni.internal && !ni.address.startsWith("169.254.")) {
        list.push({ name, address: ni.address });
      }
    }
  }
  // Priorise les interfaces Wi-Fi / LAN privées classiques (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  list.sort((a, b) => {
    const score = (x) =>
      /wi-?fi|wlan/i.test(x.name) ? 3 : x.address.startsWith("192.168.") ? 2 : 1;
    return score(b) - score(a);
  });
  return list;
}

function getPrimaryLanIp() {
  const list = getLanAddresses();
  return list.length > 0 ? list[0].address : "127.0.0.1";
}

async function startServer(opts = {}) {
  const port = opts.port !== undefined ? opts.port : DEFAULT_PORT;
  const host = opts.host || "0.0.0.0";
  const quiet = !!opts.quiet;
  const startedAt = Date.now();

  const app = express();
  app.disable("x-powered-by");

  // CORS complet pour permettre au PC local, aux mobiles Wi-Fi et à l'APK Capacitor de requêter le serveur
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, Accept");
    if (req.method === "OPTIONS") {
      return res.status(204).end();
    }
    next();
  });

  app.use(express.json({ limit: "32kb" }));

  // Endpoint d'information hôte LAN (IP locale, port, version Colyseus, cadence tick/patch)
  app.get("/api/info", async (_req, res) => {
    try {
      const rooms = await matchMaker.query({ name: ROOM_TYPE });
      const totalPlayers = rooms.reduce((sum, r) => sum + (r.clients || 0), 0);
      const ip = getPrimaryLanIp();
      const actualPort = httpServer.address()?.port || port;
      res.json({
        ok: true,
        engine: "colyseus",
        colyseusVersion: "0.18",
        ip,
        ips: getLanAddresses(),
        port: actualPort,
        httpUrl: `http://${ip}:${actualPort}/LaPorteuse.html`,
        wsUrl: `ws://${ip}:${actualPort}`,
        rooms: rooms.length,
        players: totalPlayers,
        tickRate: SIM_CONSTANTS.TICK_RATE,
        patchRateHz: SIM_CONSTANTS.PATCH_RATE_HZ,
        uptimeSec: Math.round((Date.now() - startedAt) / 1000)
      });
    } catch (err) {
      res.status(500).json({ ok: false, error: String(err?.message || err) });
    }
  });

  // Endpoint de découverte des salons actifs sur le réseau local
  app.get("/api/rooms", async (_req, res) => {
    try {
      const rooms = await matchMaker.query({ name: ROOM_TYPE });
      const formatted = rooms
        .filter((r) => !r.private && !r.locked)
        .map((r) => {
          const meta = r.metadata || {};
          return {
            code: meta.code || r.roomId,
            roomId: r.roomId,
            name: meta.name || `Partie ${r.roomId}`,
            pvp: meta.pvp !== false,
            phase: meta.phase || "lobby",
            round: meta.round || 1,
            hostId: meta.hostId || "",
            count: r.clients || 0,
            maxClients: r.maxClients || 12,
            players: Array.isArray(meta.players) ? meta.players : []
          };
        });
      res.json({ ok: true, rooms: formatted });
    } catch (err) {
      res.status(500).json({ ok: false, rooms: [], error: String(err?.message || err) });
    }
  });

  // Redirection racine vers LaPorteuse.html
  app.get("/", (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, "LaPorteuse.html"));
  });

  // Fichiers statiques avec cache intelligent (modèles GLB mis en cache 24h sur mobile, code HTML/JS toujours frais)
  app.use(
    express.static(ROOT_DIR, {
      etag: true,
      setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === ".glb") {
          res.setHeader("Content-Type", "model/gltf-binary");
          res.setHeader("Cache-Control", "public, max-age=86400");
        } else if (ext === ".html" || ext === ".js") {
          res.setHeader("Cache-Control", "no-cache");
        }
      }
    })
  );

  const httpServer = http.createServer(app);

  // Configuration réseau WebSocket robuste (Heartbeat, Timeout, Limite stricte de taille de paquet)
  const transport = new WebSocketTransport({
    server: httpServer,
    pingInterval: 4000,       // Heartbeat toutes les 4s
    pingMaxRetries: 3,        // Détection de perte de lien en ~12s -> bascule en onDrop + allowReconnection(45s)
    maxPayload: 16 * 1024,    // Plafond strict de 16 Ko par trame WebSocket (protection anti-paquets volumineux)
    perMessageDeflate: false  // Désactivé : latence minimale sur les petits deltas binaires @colyseus/schema
  });

  const gameServer = new Server({
    transport,
    greet: false,
    gracefullyShutdown: opts.gracefullyShutdown !== false
  });

  gameServer.define(ROOM_TYPE, GameRoom);

  await gameServer.listen(port, host);
  const actualPort = httpServer.address()?.port || port;

  if (!quiet) {
    const ip = getPrimaryLanIp();
    const allIps = getLanAddresses();
    console.log("====================================================================");
    console.log("  LA PORTEUSE — SERVEUR MULTIJOUEUR AUTORITAIRE COLYSEUS 0.18");
    console.log("====================================================================");
    console.log(`  Port d'ecoute      : ${actualPort} (${host})`);
    console.log(`  PC Hote (local)    : http://127.0.0.1:${actualPort}/LaPorteuse.html`);
    console.log(`  Wi-Fi / Telephone  : http://${ip}:${actualPort}/LaPorteuse.html`);
    if (allIps.length > 1) {
      for (const item of allIps) {
        console.log(`  Interface [${item.name}] : http://${item.address}:${actualPort}/LaPorteuse.html`);
      }
    }
    console.log(`  Endpoint Colyseus  : ws://${ip}:${actualPort}`);
    console.log(
      `  Simulation Serveur : ${SIM_CONSTANTS.TICK_RATE} Hz (${SIM_CONSTANTS.SUB_STEPS}x sous-pas) | Patchs Schema : ${SIM_CONSTANTS.PATCH_RATE_HZ} Hz`
    );
    console.log("  Netcode Actif      : Prediction + Reconciliation + Interpolation + LagComp 500ms");
    console.log("====================================================================");
  }

  return {
    app,
    httpServer,
    transport,
    gameServer,
    port: actualPort,
    ip: getPrimaryLanIp(),
    async stop() {
      await gameServer.gracefullyShutdown(false);
    }
  };
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error("[Erreur fatale serveur Colyseus]", err);
    process.exit(1);
  });
}

module.exports = {
  startServer,
  ROOM_TYPE,
  getLanAddresses,
  getPrimaryLanIp
};
