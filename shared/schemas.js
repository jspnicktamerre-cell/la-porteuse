/**
 * Schémas réseau binaires différentiels Colyseus 0.18 (@colyseus/schema v5).
 * Aucun envoi redondant de coordonnées brutes côté client :
 * - MoveInput : intentions/commandes compactes delta-encodées (client -> serveur)
 * - PlayerState, ThrownAxeState, GameRoomState : état autoritaire synchronisé par patchs différentiels
 */

const { schema, t } = require("@colyseus/schema");

// Bitmask des boutons d'intention dans MoveInput.buttons (1 octet = uint8)
const BTN_JUMP    = 1 << 0; // 1
const BTN_SPRINT  = 1 << 1; // 2
const BTN_CROUCH  = 1 << 2; // 4
const BTN_ADS     = 1 << 3; // 8
const BTN_SHOOT   = 1 << 4; // 16
const BTN_RELOAD  = 1 << 5; // 32
const BTN_GRAPPLE = 1 << 6; // 64

// États de la Hache Viking
const AXE_HELD      = 0;
const AXE_FLYING    = 1;
const AXE_STUCK     = 2;
const AXE_RETURNING = 3;

// Liste explicite des champs cinématiques prédits par Reconciler côté client
const PREDICTED_PLAYER_FIELDS = [
  "x",
  "y",
  "z",
  "vx",
  "vy",
  "vz",
  "yaw",
  "pitch",
  "crouch",
  "grounded",
  "grappling",
  "gx",
  "gy",
  "gz",
  "prevButtons"
];

const MoveInput = schema(
  {
    moveX: t.float32().default(0),
    moveZ: t.float32().default(0),
    yaw: t.float32().default(0),
    pitch: t.float32().default(0),
    buttons: t.uint8().default(0),
    wpn: t.uint8().default(0)
  },
  "MoveInput"
);

const PlayerState = schema(
  {
    // Identité & connexion
    name: t.string().default("Joueur"),
    device: t.string().default("pc"),
    connected: t.boolean().default(true),

    // Cinématique prédite & réconciliée
    x: t.float32().default(0),
    y: t.float32().default(0),
    z: t.float32().default(42),
    vx: t.float32().default(0),
    vy: t.float32().default(0),
    vz: t.float32().default(0),
    yaw: t.float32().default(0),
    pitch: t.float32().default(0),
    crouch: t.boolean().default(false),
    grounded: t.boolean().default(true),
    grappling: t.boolean().default(false),
    gx: t.float32().default(0),
    gy: t.float32().default(0),
    gz: t.float32().default(0),
    prevButtons: t.uint8().default(0),

    // Combat autoritaire
    wpn: t.uint8().default(0),
    hp: t.uint16().default(100),
    maxHp: t.uint16().default(100),
    armor: t.uint16().default(50),
    maxArmor: t.uint16().default(100),
    alive: t.boolean().default(true),
    reloading: t.boolean().default(false),
    charging: t.boolean().default(false),
    axeState: t.uint8().default(0),
    mag: t.uint16().default(20),
    reserve: t.uint16().default(160),
    kills: t.uint16().default(0),
    deaths: t.uint16().default(0),
    score: t.uint32().default(0),
    ping: t.uint16().default(0)
  },
  "PlayerState"
);

const ThrownAxeState = schema(
  {
    ownerId: t.string().default(""),
    x: t.float32().default(0),
    y: t.float32().default(0),
    z: t.float32().default(0),
    yaw: t.float32().default(0),
    pitchRot: t.float32().default(0),
    state: t.uint8().default(0)
  },
  "ThrownAxeState"
);

const GameRoomState = schema(
  {
    code: t.string().default(""),
    roomName: t.string().default("Valsourd"),
    hostId: t.string().default(""),
    phase: t.string().default("lobby"), // "lobby" | "playing"
    pvp: t.boolean().default(true),
    round: t.uint16().default(1),
    roundTimeLeft: t.uint16().default(60),
    tickRate: t.uint8().default(50),
    patchRateHz: t.uint8().default(25),
    serverSimUs: t.uint16().default(0),
    players: t.map(PlayerState),
    axes: t.map(ThrownAxeState)
  },
  "GameRoomState"
);

module.exports = {
  BTN_JUMP,
  BTN_SPRINT,
  BTN_CROUCH,
  BTN_ADS,
  BTN_SHOOT,
  BTN_RELOAD,
  BTN_GRAPPLE,
  AXE_HELD,
  AXE_FLYING,
  AXE_STUCK,
  AXE_RETURNING,
  PREDICTED_PLAYER_FIELDS,
  MoveInput,
  PlayerState,
  ThrownAxeState,
  GameRoomState
};
