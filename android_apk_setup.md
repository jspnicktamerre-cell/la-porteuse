# Générer l'APK Android de *La Porteuse*

Sur ce PC, `Android SDK`, `Gradle`, `Android Studio` et `Node.js` ne sont pas installés, donc le `.apk` ne peut pas être compilé automatiquement ici.

## Méthode 1 — Installation immédiate sans APK (PWA plein écran)
1. Ouvre **http://192.168.1.58:8765/LaPorteuse.html** dans **Chrome Android**.
2. Appuie sur **`⋮`** → **`Installer l'application`** (ou `Ajouter à l'écran d'accueil`).
3. Le jeu s'ouvre en **plein écran paysage** avec son icône grâce à `manifest.json` et `icon.svg`.

## Méthode 2 — Créer un vrai fichier `.apk` avec Capacitor
1. Installe **Node.js** et **Android Studio**.
2. Dans un terminal :
   ```powershell
   npm init -y
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap init "La Porteuse" "com.laporteuse.game" --web-dir www
   mkdir www
   copy LaPorteuse.html www\index.html
   xcopy /E /I models www\models
   copy manifest.json www\
   copy icon.svg www\
   npx cap add android
   npx cap sync android
   npx cap open android
   ```
3. Dans `android/app/src/main/AndroidManifest.xml`, ajoute `android:usesCleartextTraffic="true"` sur `<application>` pour autoriser `ws://192.168.x.x:8765`.
4. Dans **Android Studio** : **`Build → Build Bundle(s) / APK(s) → Build APK(s)`**.
