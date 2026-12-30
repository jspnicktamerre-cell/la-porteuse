# La Porteuse — Documentation Multijoueur LAN (Colyseus 0.18 + Three.js)

Cette refonte remplace l'ancien relais WebSocket brut par une architecture FPS autoritaire professionnelle basée sur **Colyseus 0.18**, **`@colyseus/schema` v5**, **`@colyseus/sdk` 0.18** et une **simulation physique déterministe partagée** entre le serveur Node.js et les clients Three.js (PC et mobiles).

Aucune connexion Internet n'est requise pendant une partie : le serveur tourne sur le PC hôte en Wi-Fi local (LAN).

---

## 1. Dépendances exactes

Déclarées dans `package.json` (version Node.js testée : `v26.15.1`, npm `11.14.1`) :

| Package | Version | Rôle |
| --- | --- | --- |
| `@colyseus/core` | `^0.18.31` | Serveur de salles autoritaires, `setFixedTimestep`, `defineInput`, `allowRewindState`, `allowReconnection` |
| `@colyseus/schema` | `^5.0.53` | Sérialisation binaire différentielle (`schema()`, `t.*`) |
| `@colyseus/sdk` | `^0.18.11` | SDK client officiel Three.js (`Client`, `Callbacks`, `Predict`, `Reconciler`, `Room.clock`) |
| `@colyseus/ws-transport` | `^0.18.6` | Transport WebSocket configuré (heartbeat, timeout, `maxPayload: 16 Ko`) |
| `express` | `^4.21.2` | API découverte LAN (`/api/info`, `/api/rooms`) et distribution statique des fichiers/GLB |
| `esbuild` *(dev)* | `^0.25.0` | Bundling autonome `client/colyseus-client.bundle.js` (fonctionne hors-ligne sans CDN) |

---

## 2. Installation

Depuis la racine du projet (`c:\Users\firef\OneDrive\Bureau\jeux video`) :

```powershell
# Si node/npm n'est pas dans le PATH Windows :
$env:PATH = "C:\Program Files\nodejs;" + $env:PATH

npm install --ignore-scripts
npm run build:client
```

*(Note : `--ignore-scripts` évite l'erreur post-install `esbuild` si `node` n'est pas dans le `PATH` global Windows.)*

---

## 3. Démarrage du serveur hôte (PC)

### Option rapide (Windows)
Double-clique sur **`start_lan.bat`**.

### Option ligne de commande
```powershell
# Port par défaut 8765 :
npm start

# Ou sur un port personnalisé :
$env:PORT = "9000"; node server/index.js
```

Le terminal affiche automatiquement :
- L'adresse locale PC : `http://127.0.0.1:8765/LaPorteuse.html`
- L'adresse Wi-Fi pour les autres PC / téléphones : `http://<IP_LOCALE>:8765/LaPorteuse.html`
- L'endpoint WebSocket Colyseus : `ws://<IP_LOCALE>:8765`
- La cadence serveur (`50 Hz`, `2x sous-pas = 100 Hz`) et la cadence des patchs (`25 Hz`).

---

## 4. Connexion des clients (PC et Téléphone)

### Sur le PC hôte ou un autre PC
1. Ouvre `http://<IP_LOCALE>:8765/LaPorteuse.html` dans Chrome / Edge / Firefox.
2. Clique sur **MULTIJOUEUR**.
3. L'adresse `IP:Port` est automatiquement pré-remplie si tu ouvres la page depuis le serveur LAN.
4. Clique sur **Créer une partie** (génère un code à 4 caractères, ex. `A7K9`) ou rejoins une partie par **code** ou depuis la liste des salons actifs.

### Sur un téléphone Android ou iOS (même Wi-Fi local)
1. Assure-toi que le téléphone est sur **le même réseau Wi-Fi** que le PC hôte (pas en 4G/5G ni sur un Wi-Fi invité isolé).
2. Ouvre le navigateur du téléphone (Chrome sur Android, Safari sur iOS).
3. Saisis exactement l'adresse affichée par le serveur : `http://<IP_LOCALE>:8765/LaPorteuse.html` (ex. `http://192.168.1.58:8765/LaPorteuse.html`).
4. Clique sur **MULTIJOUEUR** → entre le **code à 4 caractères** affiché chez l'hôte (ou sélectionne la partie dans la liste).
5. Astuce PWA : sur Chrome Android, `⋮` → **Installer l'application** permet de jouer en plein écran paysage.

*(Si tu utilises l'APK Capacitor dans `android-app/`, le bundle `android-app/www/client/colyseus-client.bundle.js`, `android-app/www/index.html` et `android-app/www/sw.js` ont déjà été synchronisés.)*

---

## 5. Configuration du port & Pare-feu Windows

### Changer le port
- Via `start_lan.bat 9000`
- Ou via la variable d'environnement `PORT=9000` avant `node server/index.js`.

### Ouvrir le port dans le Pare-feu Windows
Exécute PowerShell **en tant qu'Administrateur** puis lance :

```powershell
powershell -ExecutionPolicy Bypass -File .\setup_firewall.ps1 -Port 8765
```

Ou en une commande directe (`netsh`) :
```powershell
netsh advfirewall firewall add rule name="La Porteuse Colyseus LAN (8765)" dir=in action=allow protocol=TCP localport=8765 profile=private
```

Si un téléphone n'arrive toujours pas à se connecter :
- Vérifie que le profil réseau Wi-Fi du PC est réglé sur **Privé** (Paramètres Windows → Réseau et Internet → Wi-Fi).
- Vérifie que la box/routeur n'a pas activé l'**isolation AP / clients Wi-Fi**.

---

## 6. Architecture & fichiers créés / modifiés

### Nouveaux fichiers créés
- `package.json` : dépendances exactes Colyseus 0.18, Express, esbuild et scripts (`start`, `build:client`, `extract:world`, `test`).
- `scripts/extract-world.js` : extrait la géométrie déterministe de Valsourd (141 colliders, 36 plateformes, 4 salles, spawn) depuis `LaPorteuse.html`.
- `shared/worldData.js` : données physiques partagées générées automatiquement.
- `shared/weapons.js` : caractéristiques autoritaires des 4 armes (`Ray Gun`, `Grappin`, `Cad Slop`, `Hache Viking`).
- `shared/schemas.js` : schémas `@colyseus/schema` v5 (`MoveInput`, `PlayerState`, `ThrownAxeState`, `GameRoomState`) et masques binaires.
- `shared/sim.js` : simulation physique déterministe partagée (`stepPlayer`, collisions OBB/cylindres/terrain, raycast analytique, hitboxes tête/torse/jambes, grappin, sélection de spawn).
- `server/index.js` : serveur Node.js indépendant du rendu (Colyseus 0.18, Express, CORS, `/api/info`, `/api/rooms`, heartbeat 4s, timeout ~12s, `maxPayload: 16 Ko`).
- `server/rooms/GameRoom.js` : salle autoritaire (`setFixedTimestep` 50 Hz / 2 sous-pas, `defineInput` + `sanitize`, `allowRewindState` 500 ms, `allowReconnection` 45s, gestion des tirs/munitions/rechargements/éliminations/respawns/manches 60s/hache boomerang/effondrements, rate-limit 45 msg/s, timeout inactivité 3 min).
- `client/colyseus-client.js` : client `@colyseus/sdk` 0.18 structuré en couches (télémétrie, réseau/reconnexion/cycle de vie mobile, prédiction/réconciliation `Predict`, interpolation 3D sans téléportation, animations, UI lobby & overlay développeur `F3`).
- `client/colyseus-client.bundle.js` : bundle autonome généré par esbuild (copié vers `android-app/www/client/`).
- `scripts/build-client.js` : script de compilation du bundle client.
- `scripts/patch-html.js` : script d'intégration propre dans `LaPorteuse.html`.
- `backups/legacy-ws-client.js` : sauvegarde de l'ancien client WebSocket retiré de `LaPorteuse.html`.
- `tests/multiplayer.test.js` : suite de tests automatisés multi-clients.
- `setup_firewall.ps1` : script d'ouverture du port TCP dans le Pare-feu Windows (profil Privé).
- `MULTIPLAYER_COLYSEUS.md` : cette documentation.

### Fichiers modifiés
- `LaPorteuse.html` : chargement de `./client/colyseus-client.bundle.js`, retrait de l'ancien `ShMultiplayer` WebSocket concurrent, délégation des commandes (`cmd_fire`, `cmd_reload`, `MoveInput`, grappin, hache boomerang), exposition analogique `joyX`/`joyY` mobile, lissage caméra `eyeH`, correction touche `F3`, protection des spawns autoritaires serveur.
- `sw.js` : mise en cache du bundle Colyseus et exclusion des routes `/api/`, `/matchmake/`, `/ws`.
- `start_lan.bat` : démarrage direct du serveur Node.js Colyseus 0.18 avec détection du PATH Node.
- `android-app/www/index.html`, `android-app/www/sw.js`, `android-app/www/client/colyseus-client.bundle.js` : synchronisés pour l'APK Capacitor.

### Anciens fichiers serveur conservés pour référence
- `lan_server.js` et `lan_server.ps1` ne sont plus lancés par `start_lan.bat` ni utilisés par le client, mais sont laissés intacts sur le disque par sécurité.

---

## 7. Migration de l'ancien protocole WebSocket vers Colyseus 0.18

| Ancien événement WebSocket | Équivalent Colyseus 0.18 | Type |
| --- | --- | --- |
| `welcome` | Handshake Colyseus + `room.sessionId` + `world_sync` | Protocole / Message |
| `hello` | Options `onJoin` + message `update_profile` | Join / Message |
| `list_rooms` | `GET /api/rooms` (`matchMaker.query`) | HTTP API |
| `create_room` / `join_room` | `client.create()` / `client.joinById(code)` | Matchmaker |
| `room_state` | `GameRoomState` (`players` MapSchema, `hostId`, `pvp`, `code`) | Schema delta |
| `state` (ancien envoi x/y/z brut) | `MoveInput` (50 Hz, delta-encodé, assaini serveur) | Input buffer |
| `snapshot` / `pstate` | Patchs binaires différentiels `GameRoomState` (25 Hz) | Schema delta |
| `fire` / `player_fire` | Intention `cmd_fire` → broadcast autoritaire `evt_fire` | Messages |
| `hit` (ancien dégât choisi client !) | Supprimé — calcul autoritaire + `allowRewindState` → `evt_hit` | Message autoritaire |
| `player_kill` / `player_respawn` | `evt_kill` / `evt_respawn` + mise à jour `PlayerState` | Messages + Schema |
| `destr` / `player_destr` | Validation serveur des colliders → `evt_collapse` | Message autoritaire |
| `round_sync` / `round_reset` | `state.round` / `state.roundTimeLeft` + `evt` `round_reset` | Schema + Message |
| `ping` / `pong` | `room.clock` (TIMED prefix Colyseus) + sonde `net_probe` / `net_probe_ack` | Horloge + Message |

---

## 8. Diagnostic développeur (`F3` ou clic sur la puce FPS/Ping)

L'overlay affiche en temps réel :
- État de connexion & code de salle
- Verdict automatique distinguant **GRAPHIQUE LOCAL**, **RÉSEAU WI-FI**, **GRAPHIQUE + RÉSEAU** ou **NOMINAL**
- `FPS`, `Frametime` moyen et `p95`, `CPU Rendu`, échelle de résolution
- `Ping RTT`, `Jitter` (RFC 3550), `Perte de paquets` applicative (%)
- `Tick rate` serveur (`50 Hz`), fréquence des patchs (`25 Hz`), temps CPU de simulation serveur & client (`ms`)
- Progression des inputs (`Ack / Envoyés`, en attente), `Drift EMA` et verdict (`SYNCHRO` / `GIGUE` / `DIVERGENCE`)
- Nombre et débit de messages `TX/RX` (`msg/s`, `Ko/s`) et taille moyenne / dernière trame en octets.

---

## 9. Tests automatisés & limites

Pour relancer la suite complète de tests :
```powershell
npm test
```

> **Transparence sur les tests mobiles :** les tests automatisés simulent des clients `phone` et `tablet` via `@colyseus/sdk` sous Node.js. Aucun test physique sur un véritable smartphone Android ou iOS n'a été effectué dans cet environnement. Il est recommandé d'effectuer un essai réel sur ton téléphone connecté au même Wi-Fi après avoir ouvert le port TCP `8765` avec `setup_firewall.ps1`.
