# SOLO LEVELING — Mobile App & APK Build Guide

This package contains the **complete, free, subscription-free SOLO LEVELING source code**, your uploaded logo, wordmark banner, transition audio, PWA configuration, and Capacitor Android APK build files. All data is stored privately on-device using `localStorage` with JSON backup & program sharing.

---

## Option 1 — Instant Mobile Install (No Compilation Needed)
1. Open the hosted app link on Android Chrome or iOS Safari.
2. Tap **Install App** inside **Settings** (or use browser menu **Add to Home Screen**).
3. It runs offline with your exact app icon, full-screen midnight-blue interface, and transition sound.

---

## Option 2 — Build a Real `.apk` Automatically in the Cloud (Recommended — Zero Android Studio Needed)
1. Create a free GitHub account and upload this unzipped folder to a new repository.
2. Go to the **Actions** tab → select **Build SOLO LEVELING Android APK** → click **Run workflow**.
3. Wait ~3 minutes for it to finish, then download **`SOLO-LEVELING-APK`**.
4. Extract **`app-debug.apk`** and install/share it on any Android phone!

---

## Option 3 — Build `.apk` Locally on Your Computer
Requires **Node.js 22+** and **Android Studio** (with Java 21 + Android SDK).

- **Windows**: Double-click `build-apk.bat`
- **macOS / Linux**: Run `chmod +x build-apk.sh && ./build-apk.sh`

Your compiled installable APK will be saved to:
```
android/app/build/outputs/apk/debug/app-debug.apk
```
Share that `.apk` file with friends via WhatsApp, Telegram, or Google Drive so they can install it directly on Android (allow "Install from unknown sources" if prompted).
