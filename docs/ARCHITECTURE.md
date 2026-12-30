# Architecture — La Porteuse (FPS multijoueur PC + mobile)

## Vue d'ensemble
- **Client** : un seul `LaPorteuse.html` (Three.js + moteur shooter embarqué), style *Dark Hand-Drawn Engraving*. PC (clavier/souris) et mobile (tactile) détectés automatiquement.
- **Serveur** : `lan_server.js` (Node.js + WebSocket). Le serveur est l'autorité : validation des tirs (`hit`), dégâts, morts, respawn, manches, destruction.
- **Physique partagée** : `shared/` et `server/` (Rapier, config physique, simulation des oiseaux).
- **Mobile** : `app/LaPorteuse.apk` (WebView Capacitor) pointant sur le serveur.

## Dossiers
| Chemin | Rôle |
|---|---|
| `LaPorteuse.html` | Jeu complet (généré/bundlé) |
| `editor_in_game.js` | Éditeur 3D sur la vraie carte (`?editor=1`) |
| `map_editor.html` | Éditeur 3D à objets indépendants + import `.glb/.gltf/.json` |
| `lan_server.js`, `index.js` | Serveur WebSocket |
| `shared/`, `server/` | Physique et simulation côté serveur |
| `models/` | Armes `.glb` (pompe, CAD, hache viking, Bizon) |
| `assets/` | Images (fond de menu…) |
| `android-app/`, `app/` | Projet Android et APK |
| `docs/` | Documentation |

## Règles à ne jamais casser
- Shaders : sortie MRT obligatoire (`layout(location=0) out highp vec4 o;` et `layout(location=1) out highp vec4 g;`).
- Un seul raycast de toit limité (~120 ms) : plusieurs par frame font chuter les FPS.
- Anti-rollback `seq` et collision axe par axe conservés.
- `backdrop-filter: blur` à 0 (performances mobile).

## Réseau
Messages JSON : `fire`, `hit`, `destr`, `player_hit`, `player_kill`, `player_respawn`. Le client prédit localement, le serveur valide (distance ≤ 195 m, dégâts bornés 1..240, joueur vivant).

## Éditeurs de carte
- **`map_editor.html`** : chaque objet est indépendant (sélection verte, suppression, import GLB). Export `map.json`.
- **`?editor=1`** : édite la vraie scène. Limite : le moteur fusionne les décors statiques par matériau, donc les petits objets ne sont pas toujours individuellement supprimables.
