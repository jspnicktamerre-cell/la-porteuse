# La Porteuse — Guide Technique & README (À LIRE EN PREMIER PAR TOUTE IA)

> [!IMPORTANT]
> **Toute IA ou développeur intervenant sur ce projet doit lire intégralement ce `README.md` avant de modifier le code.**  
> Ce fichier décrit l'architecture **réellement en production**, l'emplacement de chaque source, la chaîne de déploiement **Craftserv (SFTP)** et pourquoi **l'APK Android n'a plus besoin d'être recompilé** à chaque mise à jour du jeu.

---

## 1. Vue d'ensemble du projet

**La Porteuse** a été transformé en un **jeu de tir FPS multijoueur cross-platform (PC + Android/iOS)** tout en conservant son identité artistique originale (*Dark Hand-Drawn Engraving Art Style*, carte sèche du village **Valsourd**, chapitre `1`).

- **Moteur client** : Three.js (WebGL2 MRT) embarqué dans un fichier unique [LaPorteuse.html](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/LaPorteuse.html) (`~10,4 Mo`).
- **Parseur 3D** : chargeur **GLB 2.0 maison zéro-dépendance** compatible avec le pipeline WebGL2 MRT (`layout(location=0)` + `layout(location=1)`).
- **Serveur multijoueur en production** : [lan_server.js](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/lan_server.js) — serveur **HTTP + WebSocket RFC 6455 natif Node.js (zéro dépendance)** démarré par [index.js](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/index.js).
- **Application Android** : wrapper **Capacitor 8** ([LaPorteuse.apk](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/app/LaPorteuse.apk), `~14,8 Mo`) configuré en **mode live distant** (charge le jeu directement depuis Craftserv).
- **Direction UI** : style **Call of Duty: Mobile** (ardoise `#0c1417`, or tactique `#f0b429`, parchemin `#f0e7d0`), menus à onglets (`CRÉER` / `REJOINDRE` / `PARTIES`), dock d'armes à **silhouettes SVG**, commandes tactiles multi-touch.

---

## 2. L'APK Android qui ne se recompile plus (Live Auto-Update)

Dans [capacitor.config.json](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/android-app/capacitor.config.json) :

```json
{
  "appId": "com.laporteuse.game",
  "appName": "La Porteuse",
  "webDir": "www",
  "server": {
    "url": "http://151.240.30.16:10029/LaPorteuse.html",
    "androidScheme": "http",
    "cleartext": true,
    "allowNavigation": ["*"]
  }
}
```

### Conséquence importante
- **Pour mettre à jour le jeu (PC + mobile)** : il suffit de reconstruire `LaPorteuse.html` puis de l'envoyer sur **Craftserv via SFTP**. Au prochain lancement de l'app Android (ou rafraîchissement navigateur PC), la nouvelle version est chargée automatiquement. **Aucune recompilation ni réinstallation d'APK nécessaire.**
- **Quand faut-il recompiler l'APK ?** Uniquement si on modifie du code natif Android (`MainActivity.java`, `AndroidManifest.xml`, `styles.xml`, `capacitor.config.json`, ou les icônes natives).
- **Commande de compilation APK** (toujours utiliser `clean` pour éviter le gonflement résiduel de Gradle) :
  ```powershell
  $env:PATH = "C:\Program Files\nodejs;" + $env:PATH
  $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
  $env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
  Set-Location "C:\Users\firef\OneDrive\Bureau\jeux video\android-app"
  npx cap sync android
  Set-Location "android"
  .\gradlew.bat clean assembleDebug --no-daemon
  Copy-Item "app\build\outputs\apk\debug\app-debug.apk" "C:\Users\firef\OneDrive\Bureau\jeux video\app\LaPorteuse.apk" -Force
  ```
- **Configuration plein écran Android** (`MainActivity.java` + `styles.xml`) :
  - Mode immersif sans barres système (`WindowInsetsControllerCompat`, `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`).
  - `layoutInDisplayCutoutMode = SHORT_EDGES` (pas de bandes blanches/grises autour de l'encoche).
  - Orientation verrouillée en paysage (`sensorLandscape`).
  - `MIXED_CONTENT_ALWAYS_ALLOW` et `android:usesCleartextTraffic="true"`.

---

## 3. Serveur de production Craftserv & déploiement SFTP

### Informations publiques (sans mot de passe)
- **URL publique du jeu (PC & APK)** : `http://151.240.30.16:10029/LaPorteuse.html`
- **API de statut** : `http://151.240.30.16:10029/api/info`
- **API des salles** : `http://151.240.30.16:10029/api/rooms`
- **Endpoint WebSocket** : `ws://151.240.30.16:10029/ws`
- **SFTP** : `sftp://game04.craftserv.fr:2022`
- **Utilisateur SFTP** : `yun4icnt.3f13fdc9`
- **Mot de passe** : **NE JAMAIS l'écrire en clair dans le dépôt ni dans un script.** Le demander à l'utilisateur ou passer par une variable d'environnement locale. *(Pensez à effectuer une rotation du mot de passe dans le panel Craftserv s'il a déjà circulé en clair.)*
- **Runtime hébergeur** : Node.js (Pterodactyl / Craftserv, `index.js` exécute `require("./lan_server.js");`).
- **Port** : lu via `process.env.SERVER_PORT || process.env.PORT || "8765"`.

### Fichiers déployés à la racine de Craftserv (`/`)
| Fichier / Dossier | Rôle sur Craftserv |
|---|---|
| `index.js` | Point d'entrée Pterodactyl (`require("./lan_server.js")`). |
| `lan_server.js` | Serveur HTTP + WebSocket temps réel (zéro dépendance). |
| `package.json` | Métadonnées Node.js (`"start": "node lan_server.js"`). |
| `LaPorteuse.html` | Client complet du jeu (HTML + CSS + JS injecté). |
| `assets/menu_bg.jpg` | Arrière-plan 16:9 gravé de l'écran d'accueil. |
| `models/*.glb` | Modèles 3D des armes chargés à la volée. |
| `manifest.json`, `sw.js`, `icon*.png`, `icon.svg` | Ressources PWA / icônes. |

> [!NOTE]
> - Une modification de `LaPorteuse.html`, `assets/*` ou `models/*` est **active immédiatement** sans redémarrer Craftserv.
> - Une modification de `lan_server.js` nécessite un **Restart** dans le panel Craftserv.

### Serveur LAN local Windows (secours hors-ligne)
- [start_lan.bat](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/start_lan.bat) lance [lan_server.ps1](file:///C:/Users/firef/OneDrive/Bureau/jeux%20video/lan_server.ps1) (serveur `TcpListener` zéro-admin sur `0.0.0.0:8765`).
- Vérifie automatiquement si le port `8765` écoute déjà avant de démarrer.

---

## 4. Carte complète des fichiers

### Workspace principal (`C:\Users\firef\OneDrive\Bureau\jeux video\`)
| Chemin | Rôle |
|---|---|
| `README.md` | Ce guide de référence (obligatoire pour toute IA). |
| `LaPorteuse.html` | **Artefact généré** par `build.ps1` (ne pas éditer à la main : modifier les sources dans `scratch/`). |
| `index.js` | Lance `lan_server.js` pour l'egg Node.js de Craftserv. |
| `lan_server.js` | Serveur multijoueur **actif en production** (HTTP + WS RFC 6455, manches autoritatives 60 s, `pstate` immédiat + `snapshot` 20 Hz, `seq` anti-rollback, PvP/mort/respawn). |
| `lan_server.ps1` | Version PowerShell / C# zéro-admin pour hébergement LAN local Windows. |
| `start_lan.bat` | Lanceur Windows pour `lan_server.ps1`. |
| `setup_firewall.ps1` | Utilitaire pare-feu Windows pour le port LAN local. |
| `package.json` | Config Node.js (`"start": "node lan_server.js"`). |
| `manifest.json`, `sw.js`, `icon.svg`, `icon-192.png`, `icon-512.png` | Manifeste PWA, service worker et icônes. |
| `assets/menu_bg.jpg` | Image de fond gravée du menu principal (`16:9`, `~592 Ko`). |
| `app/LaPorteuse.apk` | APK Android compilé (`~14,8 Mo`) pointant sur `http://151.240.30.16:10029/LaPorteuse.html`. |
| `android-app/` | Projet Capacitor 8 / Gradle Android (`capacitor.config.json`, `www/index.html`, `android/`). |
| `android_apk_setup.md` | Notes historiques de mise en place Android/Capacitor. |
| `models/` | Modèles 3D GLB (voir tableau Arsenal ci-dessous). |

### Dossiers additionnels / expérimentaux (non utilisés par le runtime Craftserv actuel)
| Dossier / Fichier | Note |
|---|---|
| `MULTIPLAYER_COLYSEUS.md` | Documentation d'une architecture Colyseus alternative / précédente. |
| `server/`, `shared/`, `client/`, `scripts/`, `tests/` | Code de la variante Colyseus (`node_modules/` contient ses paquets). |
| `backups/` | Sauvegardes locales. |

### Sources modulaires du jeu (injectées dans `LaPorteuse.html` par `src/build.js`)
Emplacement actif dans le workspace : `C:\Users\firef\OneDrive\Bureau\jeux video\src\` *(extraites de `LaPorteuse.html` ; sauvegarde pré-refonte HUD dans `backups/LaPorteuse.pre-codm-hud.html`).*

| Fichier source | Rôle exact |
|---|---|
| `src/build.js` | Réinjecte tous les CSS/JS de `src/` dans `LaPorteuse.html` (`node src/build.js`). |
| `src/extract.js` | Utilitaire d'extraction initiale des modules depuis `LaPorteuse.html`. |
| `shooter_styles.css` | HUD gameplay style **Call of Duty: Mobile** (emblème + vie/armure haut-gauche, réticule fin blanc, hitmarker, barre de recharge centrée, chrono de manche minimaliste, masquage de `#sh-destr-hud` / `#sh-wpn` / `#sh-stats`). |
| `shooter_touch.css` | Commandes tactiles verre dépoli **COD:M** (zéro `backdrop-filter`) : joystick flottant gris-clair, arc `TIR` (balle) / `VISER` (réticule) / `SAUT` / `ACC` (glissade/accroupi) / `RECH` / `LANC` contextuel, icônes utilitaires compactes haut-gauche (`≡`, `⚙`). |
| `shooter_io.css` | Thème unifié **Call of Duty: Mobile** (or `#f0b429`, ardoise `#0c1417`) pour accueil, modals Multijoueur/Réglages, et dock d'armes bas-centre à **tiles autonomes** + **munitions intégrées dans le slot actif**. |
| `shooter_raygun.js` | Définition de l'arsenal (`SH_CATEGORIES`, `SH_WEAPONS`) + parseur **GLB 2.0** WebGL2 MRT (shader matte sans bloom/brillance, `URL.revokeObjectURL` anti-fuite mémoire). |
| `shooter_audio.js` | Synthèse **Web Audio API** multicouche (tirs, rechargements, impacts, clics, niveau, compresseur + saturation). |
| `shooter_destruction.js` | Moteur de destruction réelle **V3** : raycast triangle, **fissures progressives gravées** avant casse (`spawnCrackDecal`), résistance relevée des structures, vrais éclats avec gravité/rebonds/enfoncement au sol, rebuild complet à chaque manche de 60 s (`rebuildWorld`). |
| `shooter_mobile.js` | Détection `pc` / `phone` / `tablet`, profils de perf mobile, multi-touch indépendant (`TIR`, `VISER` toggle, joystick, zone regard), éditeur de position/taille des boutons, cooldown visuel de la Hache. |
| `shooter_mp.js` | Client WebSocket `ShMultiplayer` : IP par défaut `151.240.30.16:10029`, onglets `CRÉER` / `REJOINDRE` / `PARTIES`, synchronisation **manches (`round_sync`/`round_reset`)**, **`seq` anti-rollback**, envoi **25 Hz**, interpolation fluide, avatar original *Lou* (`1.65×`), pseudos visibles uniquement en **ligne de vue** (`!G.mur`), hitboxes PvP 3 sphères + mêlée/lancer/rappel Hache, killcam `killerId`. |
| `shooter_perf.js` | Menu **`RÉGLAGES` (`F10` / `⚙`)** et overlay **`F3`** : profils (`Performance`, `Équilibré`, `Qualité`, `Ultra 4K`), résolution, limite FPS, ombres (`autoUpdate` coupé quand OFF), distance d'affichage, sensibilités `HOR.`/`VERT.`/`ADS`, puce live `FPS · ms`. |
| `shooter_fun.js` | **30 fonctions addictives légères** : badge `K/D` + rang (`RECRUE`→`LÉGENDE`), **tableau des scores animé 4 s** avec `👑 MVP` en fin de manche, séries d'éliminations, combos, défis de manche, radar 2D (`6 Hz`), **cycle Jour/Nuit compétitif synchronisé** (`Date.now()`), dash (`Shift` / `DASH`), double saut, glissade (`C`), vibrations haptiques, respawn banner en bas. |
| `shooter_core.js` | Cœur du FPS : boucle `shooterTick` & `origTick`, vue 1re personne, **killcam vraie POV 1re personne du tueur**, **toits solides (`SH.playerY` + raycast vertical throttlé 120 ms)**, **couronne de montagnes gravées** (non grappinables/destructibles), plafond invisible (`y = 21 m`), mur d'arène (`r = 112 m`), **13 points de spawn variés & sûrs**, **aide à la visée douce** (mobile `~12°`, PC `~6.3°`), vitesse (`1.95×` PC / `2.55×` mobile), animations de tir uniques (dont *pump-rack* du fusil à pompe), écran d'accueil minimaliste `MULTIJOUEUR`. |

---

## 5. Arsenal actuel (4 armes actives)

| Slot | Arme | Fichier GLB | `rotY` | Caractéristiques principales |
|---|---|---|---|---|
| **1 (`PMP`)** | **Fusil à Pompe** | `models/fusil_a_pompe.glb` (`18,84 Mo` compressé) | `-Math.PI / 2` | 8 plombs × 14 dég., `8/48`, `72 CPM`, portée `58 m`, animation *pump-rack*. |
| **2 (`CAD`)** | **Cad Slop** | `models/cad_slop.glb` (`1,67 Mo`) | `Math.PI / 2` | Canon lourd semi-auto (`45` dég., `10/80`, forts dégâts structurels). |
| **3 (`AXE`)** | **Hache Viking** | `models/hache_viking.glb` (`0,57 Mo`) | `Math.PI / 2` | Mêlée (`55` dég.) + lancer boomerang (`85` dég.) + rappel (`65` dég.), CD mobile `1.8 s`. |
| **4 (`BIZ`)** | **PP-19 Bizon** | `models/pp19_bizon.glb` (`0,79 Mo`) | `Math.PI / 2` | Mitraillette longue portée (`64/256`, `780 CPM`, `11` dég., `8` dég. structurels). |

> Anciens modèles conservés dans `models/` mais retirés de l'arsenal actif : `ray_gun.glb`, `telemetry_gun.glb`.

---

## 6. Règles techniques critiques (À NE JAMAIS CASSER)

1. **Toujours modifier les fichiers de `scratch/` puis lancer `build.ps1`** — ne jamais éditer `LaPorteuse.html` directement (il serait écrasé).
2. **Toujours vérifier la syntaxe** avant de déployer :
   ```powershell
   node --check <fichier.js>
   ```
3. **Pipeline WebGL2 MRT obligatoire** : tout fragment shader personnalisé doit déclarer et écrire **à la fois** `layout(location=0) out highp vec4 o;` et `layout(location=1) out highp vec4 g;`.
4. **Ne jamais réintroduire de raycasts `5×` par frame** : le raycast vertical de secours pour les toits doit rester **1 seul rayon throttlé** (`>= 120 ms` et uniquement si `curY > gY + 0.35`). Sinon : chute brutale à **3 FPS** sur PC et mobile.
5. **Toujours préserver `SH.playerY`** : `origTick()` ramène `G.p.y` au niveau du sol (`0 m`). Si on ne sauvegarde/restaure pas `SH.playerY`, le joueur repasse immédiatement à travers les toits.
6. **Ne jamais retirer le `seq` anti-rollback** ni le test `!G.solid(...)` axe par axe sur le boost de vitesse.
7. **Ne jamais mettre `display: flex !important` sur `#sh-slots`** : sinon la barre d'armes apparaît sur l'écran d'accueil et derrière les modals.
8. **Ne jamais réintroduire `backdrop-filter: blur(...)`** sur les boutons tactiles ou modals (fort ralentissement GPU sur mobile).
9. **Ne jamais remettre de `border-top` épais avec `border-radius`** : utiliser `box-shadow: inset 0 3px 0 <couleur>` pour éviter les coins coupés.
10. **Toujours révoquer les Blob URLs** (`URL.revokeObjectURL`) dans le chargeur GLB.
11. **Déployer `LaPorteuse.html` sur Craftserv** après chaque build (et `lan_server.js` + **Restart** si le serveur a changé). Vérifier que `http://151.240.30.16:10029/LaPorteuse.html` répond `HTTP 200`.

---

## 7. Commandes rapides (Workflow quotidien)

```powershell
# 1. Valider les JS modifiés
$sc = "C:\Users\firef\.gemini\antigravity\brain\ec6696c3-f313-4d13-b48f-193230480ccc\scratch"
node --check "$sc\shooter_core.js"
node --check "$sc\shooter_mp.js"

# 2. Reconstruire LaPorteuse.html
powershell -NoProfile -ExecutionPolicy Bypass -File "$sc\build.ps1"

# 3. Uploader sur Craftserv (mot de passe saisi interactivement)
sftp -P 2022 yun4icnt.3f13fdc9@game04.craftserv.fr
# put LaPorteuse.html LaPorteuse.html
# put lan_server.js lan_server.js   (si modifié -> Restart panel)

# 4. Vérifier que la version live répond
Invoke-WebRequest -Uri "http://151.240.30.16:10029/LaPorteuse.html" -Method Head -UseBasicParsing
Invoke-RestMethod -Uri "http://151.240.30.16:10029/api/info"
```
