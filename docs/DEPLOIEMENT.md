# Déploiement — Craftserv (Pterodactyl / SFTP)

> ⚠️ Le mot de passe SFTP **n'est jamais stocké dans le dépôt**. Il est identique au mot de passe du panel Craftserv. Saisis-le à la demande dans ton client SFTP.

## Accès SFTP
| Champ | Valeur |
|---|---|
| Hôte | `game04.craftserv.fr` |
| Port | `2022` |
| Utilisateur | `yun4icnt.3f13fdc9` |
| Mot de passe | *(celui du panel Craftserv)* |

## Serveur de jeu
- URL publique : `http://151.240.30.16:10029/LaPorteuse.html`
- Éditeur 3D : `http://151.240.30.16:10029/map_editor.html`
- Éditeur sur la vraie carte : `http://151.240.30.16:10029/LaPorteuse.html?editor=1`
- Démarrage Pterodactyl : `index.js` → `require("./lan_server.js")` (Node.js, WebSocket `ws`).

## Fichiers à téléverser à la racine du serveur
`index.js`, `lan_server.js`, `package.json`, `LaPorteuse.html`, `editor_in_game.js`, `map_editor.html`, `manifest.json`, `sw.js`, `icon-*.png`, `assets/`, `models/`, `shared/`, `server/`.

## Procédure de mise à jour
1. Modifier le code (le jeu est généré : éditer les sources, jamais `LaPorteuse.html` à la main si un build existe).
2. Téléverser les fichiers modifiés via SFTP.
3. Redémarrer le serveur depuis le panel si `lan_server.js`, `shared/` ou `server/` ont changé.
4. Recharger le jeu (`Ctrl+F5`).

## APK Android
`app/LaPorteuse.apk` charge directement l'URL du serveur : **aucune recompilation nécessaire** pour une mise à jour HTML/JS/CSS/assets. Reconstruire l'APK uniquement si la config Capacitor ou les icônes changent (voir `android_apk_setup.md`).

## Sécurité
- Change le mot de passe Craftserv s'il a été partagé.
- Ne commit jamais de mot de passe, de token ou de clé de signature.
