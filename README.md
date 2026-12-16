# CF-TextRelay

English | [简体中文](README.zh-CN.md)

> **Fast, clean, zero-cost personal cross-device text, image and file relay — Cloudflare Workers edition, with native Windows and Android clients.**
> Built on **Cloudflare Workers + Cloudflare D1 (SQLite) + Cloudflare R2**, with an Apple HIG / Linear inspired interface, **Auth v2** security, and full **PWA** support.

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat&logo=cloudflare)](https://workers.cloudflare.com/)
[![Cloudflare D1](https://img.shields.io/badge/Database-Cloudflare%20D1%20(SQLite)-0051C3?style=flat&logo=sqlite)](https://developers.cloudflare.com/d1/)
[![Cloudflare R2](https://img.shields.io/badge/Storage-Cloudflare%20R2-F38020?style=flat&logo=cloudflare)](https://developers.cloudflare.com/r2/)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat&logo=pwa)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## Features

### Auth v2 security & multi-device security center
- **Isolated HttpOnly sessions**: no plaintext passwords in `localStorage` or `?token=` URLs. Login issues a 256-bit CSPRNG opaque token; only its SHA-256 hash is stored in D1.
- **Dual channels**: Web uses `HttpOnly; Secure; SameSite=Lax` cookies plus `X-Requested-With` / same-origin CSRF checks; native apps and CLI scripts use `Authorization: Bearer tr_...` with configurable short TTL.
- **Security center**: view active sessions and last-seen times, revoke one device or all other devices, and change the master password online (`PBKDF2-SHA256`, 100,000 iterations + random salt).
- **Persistent rate limiting**: failed login attempts are tracked in D1 across isolates (5 failures → 5 minute lock, 10 failures → 30 minute lock).

### Isolated guest shares
- **128-bit high-entropy links** for a single text, image, or file, with expiry (1h / 24h / 7d / 30d / forever), download limits (including one-time burn after reading), optional passcode, and a global share index.
- **Optional dedicated guest domain**: when `SHARE_DOMAIN` is configured, only `/s/:token` is served there and the root returns 404, keeping the admin endpoint completely separate.
- **Universal text export**: download as UTF-8 with BOM (Windows Notepad / Office friendly) or plain UTF-8.

### Cross-device text, images and files
- **Images**: paste screenshots with `Ctrl+V` / `Cmd+V`, drag and drop, mobile camera/gallery upload, fullscreen lightbox, copy original image to clipboard, and download.
- **Text**: one-click `.txt` export (`UTF-8 BOM + CRLF`, filename derived from the first line) and multi-select merged export.
- **Raw files**: upload documents, code and archives directly to R2 (up to 500 MB by default, original filename and MIME preserved); text/code files can be previewed in-card.
- **Large files**: resumable R2 multipart uploads in 8 MB chunks with pause / resume / cancel and checkpoint recovery.
- **Organize & clean up**: pin, star, live search, multi-select delete, and time-range cleanup (1h / 1d / 1w / 1y / all) that also deletes linked R2 objects and purges edge caches.

### Performance & PWA
- **Authenticated edge caching** for immutable R2 objects ≤ 50 MB (`caches.default`), purged automatically on deletion.
- **Weak ETag (`304 Not Modified`)** for message polling, plus a D1 `data_rev` single-row short-circuit that cuts idle polling to ~2 rows read.
- **Adaptive polling backoff** (10s / 30s / 60s) and pause when hidden or in the Windows tray.
- **Optional legacy R2 bucket fallback** (`LEGACY_BUCKET`) for zero-downtime bucket migration.
- **Full PWA**: manifest, service worker, Web Share Target, and manual light / dark / system theme switching.

### Native clients
- **Windows**: lightweight Rust + WebView2 system tray app (single instance, autostart, optional global hotkey, tray menu, low CPU/GPU usage when hidden).
- **Android**: Jetpack Compose app (Android 8.0+, `minSdk 26`) with offline SQLite mirror, share target, resumable uploads/downloads, download dock, and hardware-backed Android Keystore session storage.

---

## Repository layout

```text
.
├── src/                    # Cloudflare Worker entry (app.js) + UI, share pages, Node self-host adapters
├── deploy/                 # Optional systemd unit for Node self-hosting
├── schema.sql              # D1 / SQLite schema
├── wrangler.toml.example   # Cloudflare Worker configuration template
├── .env.example            # Optional Node self-host configuration template
├── windows/                # Windows native client (Rust + WebView2 + Inno Setup script)
└── android/                # Android native client (Kotlin + Jetpack Compose)
```

---

## 1. Deploy your own backend (Cloudflare Workers)

### Prerequisites
- A Cloudflare account with Workers, D1 and R2 enabled
- Node.js 20+ (Node.js 22.13+ if you also use the optional Node self-host server)
- `npx` / Wrangler (run via `npx wrangler`; no global install required)

### Steps
```bash
git clone https://github.com/NandaNg314/CF-TextRelay.git
cd CF-TextRelay

# 1. Log in to Cloudflare
npx wrangler login

# 2. Create the D1 database and copy the returned database_id
npx wrangler d1 create info-db

# 3. Create the R2 bucket (APAC location recommended for Asian users)
npx wrangler r2 bucket create cf-textrelay-files --location=apac

# 4. Create your local configuration
cp wrangler.toml.example wrangler.toml
```

Edit `wrangler.toml` and fill in your own `database_id` and R2 `bucket_name`. Keep your own file local — `wrangler.toml` is git-ignored.

```bash
# 5. Set the initial access password as an encrypted Worker secret
npx wrangler secret put AUTH_PASSWORD

# 6. Initialize the remote D1 schema
npx wrangler d1 execute info-db --remote --file=./schema.sql

# 7. Deploy
npx wrangler deploy
```

Open the assigned `*.workers.dev` URL (or your custom domain), unlock with `AUTH_PASSWORD`, then change the password in **Security Center**. It will be stored as a PBKDF2-SHA256 hash.

Optional configuration in `[vars]` of `wrangler.toml`:
- `SHARE_DOMAIN = "share.example.com"` — dedicated read-only guest share domain (bind a Custom Domain or Route to the same Worker).
- `MAX_UPLOAD_MB = "500"` — maximum single-file upload size.
- `LEGACY_BUCKET` binding — read fallback + mirrored deletes for migrating from an old R2 bucket.

### Local development
```bash
cp wrangler.toml.example wrangler.toml   # fill in your D1/R2 ids
npx wrangler d1 execute info-db --local --file=./schema.sql
# create .dev.vars containing: AUTH_PASSWORD=your-dev-password
npx wrangler dev
```

### Optional Node.js self-hosting
The same Worker code can run on your own server (Node.js 22.13+) using the bundled SQLite and filesystem adapters:

```bash
cp .env.example .env    # edit AUTH_PASSWORD, DATA_DIR, etc.
npm start
```
Use a reverse proxy such as Caddy or Nginx for HTTPS. `deploy/cf-textrelay.service` is an optional systemd unit template — adjust `User`, paths and Node path for your server.

---

## 2. Build the Windows client yourself

### Prerequisites
- Windows 10/11 x64
- [Rust](https://rustup.rs/) stable toolchain with the MSVC target (`x86_64-pc-windows-msvc`)
- Visual Studio Build Tools (Desktop development with C++ workload, including Windows SDK)
- Microsoft Edge WebView2 Runtime (preinstalled on Windows 11 and current Windows 10)
- Optional: [Inno Setup 6](https://jrsoftware.org/isinfo.php) to build the installer

### Build and test
```powershell
cd windows
cargo test
cargo build --release
```
The executable is produced at `windows\target\release\CF-TextRelay.exe`.

### Point the client to your own Worker
The installer asks for your server URL and writes it to `%APPDATA%\CF-TextRelay\config.json`. For the portable executable, pass `--server` once (it is saved to the config):

```powershell
.\target\release\CF-TextRelay.exe --server https://cf-text-relay.your-subdomain.workers.dev
```

You can also edit `%APPDATA%\CF-TextRelay\config.json` directly (`"server_url": "https://..."`). The default placeholder `https://relay.example.com` is not a live service. Tray menu options include show/hide, reload, autostart, hotkey preset, language, and opening the data folder.

### Optional installer
After `cargo build --release`:
```powershell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" windows\installer\CFTextRelay.iss
```
Output: `windows\dist\CF-TextRelay-Setup-v1.0.2.exe`.

---

## 3. Build the Android client yourself

### Prerequisites
- JDK 17 or newer
- Android SDK with Platform 36 (API 36.1) and Build-Tools (Android Studio or command-line tools)
- Set `ANDROID_HOME` / `ANDROID_SDK_ROOT`, or create `android/local.properties` containing `sdk.dir=/path/to/Android/Sdk`
- Internet access to Maven repositories (the Gradle config includes Aliyun mirrors as well as Google / Maven Central)

### Build and test
```bash
cd android
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleRelease
```
On Windows use `gradlew.bat` instead of `./gradlew`. The APK is written to `android/app/build/outputs/apk/release/app-release.apk`.

### Signing (optional)
If `android/signing/signing.properties` is absent, release builds fall back to the debug signing key, which is fine for personal sideloading. To sign with your own key:

```bash
cd android
mkdir -p signing
keytool -genkeypair -v -keystore signing/release.jks -alias cftextrelay \
  -keyalg RSA -keysize 2048 -validity 10000
```
Create `android/signing/signing.properties` (the whole `signing/` directory is git-ignored):
```properties
storeFile=signing/release.jks
storePassword=your_store_password
keyAlias=cftextrelay
keyPassword=your_key_password
```

### Configure the server
On the login screen, tap the server address row to expand it and enter your own Worker URL (for example `https://cf-text-relay.your-subdomain.workers.dev`). The default placeholder `https://relay.example.com` is not a live service. The guest share domain is learned automatically from your Worker response.

---

## Security & privacy notes

- **Self-hosted by design**: all messages, files, shares and sessions stay in your own Cloudflare account (D1 + R2) or your own Node data directory. The project contains no analytics, telemetry, or third-party tracking.
- **No credentials in the repository**: `wrangler.toml`, `.env`, `.dev.vars`, `signing/`, keystores and build outputs are git-ignored. Never commit them.
- **Use your own domain and password**: replace the placeholder URLs in the clients and set a strong `AUTH_PASSWORD` via `wrangler secret put`.
- **Public share links** are bearer links by design; use expiry, download limits and passcodes for sensitive content, and revoke them from the share index when no longer needed.
- **Keep `SHELL_CACHE` versioned** in `src/app.js` when changing `src/html.js` so installed PWAs pick up new assets.

---

## License

[MIT](LICENSE)
