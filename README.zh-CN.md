# CF-TextRelay

[English](README.md) | 简体中文

> **极速、优雅、零成本的个人跨端文本、图片与文件剪贴板中转站 —— Cloudflare Workers 版本，附带原生 Windows 与 Android 客户端。**
> 基于 **Cloudflare Workers + Cloudflare D1 (SQLite) + Cloudflare R2**，采用 Apple HIG / Linear 风格界面、**Auth v2 现代鉴权体系**与完整 **PWA** 体验。

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat&logo=cloudflare)](https://workers.cloudflare.com/)
[![Cloudflare D1](https://img.shields.io/badge/Database-Cloudflare%20D1%20(SQLite)-0051C3?style=flat&logo=sqlite)](https://developers.cloudflare.com/d1/)
[![Cloudflare R2](https://img.shields.io/badge/Storage-Cloudflare%20R2-F38020?style=flat&logo=cloudflare)](https://developers.cloudflare.com/r2/)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat&logo=pwa)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 核心特性

### Auth v2 鉴权与多端安全中心
- **HttpOnly 隔离会话**：不再把明文密码存入 `localStorage` 或通过 URL `?token=` 传递；登录签发 256-bit CSPRNG 不透明令牌，D1 仅保存其 SHA-256 哈希。
- **Web + 原生端 / CLI 双通道**：Web 端使用 `HttpOnly; Secure; SameSite=Lax` Cookie 并配合 `X-Requested-With` / 同源 CSRF 校验；原生 App 与 CLI 使用 `Authorization: Bearer tr_...`，支持自定义较短 TTL。
- **安全中心**：查看所有已登录设备及最近活跃时间，单设备下线、一键下线其他全部设备，在线修改主密码（`PBKDF2-SHA256` 100,000 次迭代 + 随机盐）。
- **跨 Isolate 防爆破限流**：失败次数持久化到 D1（连续 5 次锁定 5 分钟，10 次锁定 30 分钟）。

### 安全外链分享
- **128-bit 高熵随机链接**：单条文本、图片或文件均可生成外链，支持有效期（1 小时 / 24 小时 / 7 天 / 30 天 / 永久）、最大下载次数（含 1 次阅后即焚）、访问提取码及全局外链索引管理。
- **可选独立只读访客域**：配置 `SHARE_DOMAIN` 后，访客域仅响应 `/s/:token`，根路径返回 404，管理端与管理接口不会暴露给访客域。
- **文本外链通用编码导出**：支持 `UTF-8 BOM`（Windows 记事本 / Office 防乱码）或纯 `UTF-8` 下载。

### 跨端文本、图片与原文件流转
- **图片流转**：Windows / macOS 截图直接 `Ctrl+V` / `Cmd+V` 粘贴上传、拖拽上传、移动端拍照或相册选择、卡片全屏灯箱、原图复制到剪贴板与下载。
- **文本导出**：单条文本一键保存为 `UTF-8 BOM + CRLF` 的 `.txt`（根据首行内容智能生成文件名），支持多选合并导出。
- **原文件直传**：任意文档、代码、压缩包直接上传到 R2（默认上限 500 MB，保留原文件名与 MIME），文本 / 代码类文件支持卡片内预览。
- **大文件续传**：> 8 MB 自动走 R2 分片上传，支持暂停 / 继续 / 取消与断点恢复。
- **整理与清理**：置顶、收藏、实时搜索、多选批量删除、按时间段清理（1 小时 / 1 天 / 1 周 / 1 年 / 全部），同步删除关联 R2 对象并清理边缘缓存。

### 性能与 PWA
- **R2 鉴权后边缘缓存**：对 ≤ 50 MB 的不可变 R2 对象使用 `caches.default` 缓存，删除时自动清理。
- **弱 ETag (`304 Not Modified`)** 消息轮询，以及 D1 `data_rev` 单行短路，空轮询读取行数降至约 2 行。
- **自适应轮询退避**（10s / 30s / 60s），页面隐藏或 Windows 托盘休眠时自动暂停。
- **可选旧 R2 桶迁移兜底**（`LEGACY_BUCKET`）：新文件写主桶，旧文件只读回退，删除双清。
- **完整 PWA**：内置 manifest、Service Worker、Web Share Target，支持浅色 / 深色 / 跟随系统切换。

### 原生客户端
- **Windows**：轻量 Rust + WebView2 系统托盘客户端（单实例、开机自启、可选全局快捷键、原生托盘菜单，隐藏到托盘后低 CPU/GPU 占用）。
- **Android**：Jetpack Compose 客户端（Android 8.0+，`minSdk 26`），支持离线 SQLite 镜像、系统分享目标、可续传上传下载、底部下载坞与 Android Keystore 硬件加密会话存储。

---

## 仓库结构

```text
.
├── src/                    # Cloudflare Worker 入口 (app.js) + 前端 UI、外链页、Node 自托管适配器
├── deploy/                 # 可选的 Node 自托管 systemd 单元模板
├── schema.sql              # D1 / SQLite 表结构
├── wrangler.toml.example   # Cloudflare Worker 配置模板
├── .env.example            # 可选 Node 自托管配置模板
├── windows/                # Windows 原生客户端（Rust + WebView2 + Inno Setup 脚本）
└── android/                # Android 原生客户端（Kotlin + Jetpack Compose）
```

---

## 1. 部署你自己的后端（Cloudflare Workers）

### 前置条件
- 已开通 Workers、D1 和 R2 的 Cloudflare 账号
- Node.js 20+（若使用可选的 Node 自托管服务端则需要 Node.js 22.13+）
- `npx` / Wrangler（直接使用 `npx wrangler`，无需全局安装）

### 部署步骤
```bash
git clone https://github.com/NandaNg314/CF-TextRelay.git
cd CF-TextRelay

# 1. 登录 Cloudflare
npx wrangler login

# 2. 创建 D1 数据库，复制返回的 database_id
npx wrangler d1 create info-db

# 3. 创建 R2 存储桶（亚洲用户推荐指定 --location=apac）
npx wrangler r2 bucket create cf-textrelay-files --location=apac

# 4. 创建本地配置
cp wrangler.toml.example wrangler.toml
```

编辑 `wrangler.toml`，填入你自己的 `database_id` 与 R2 `bucket_name`。`wrangler.toml` 已被 git 忽略，请仅保存在本地。

```bash
# 5. 通过加密 Worker Secret 设置初始访问密码
npx wrangler secret put AUTH_PASSWORD

# 6. 初始化远程 D1 表结构
npx wrangler d1 execute info-db --remote --file=./schema.sql

# 7. 部署
npx wrangler deploy
```

打开分配的 `*.workers.dev` 域名（或绑定的自定义域名），输入 `AUTH_PASSWORD` 解锁，然后可在「安全中心」在线修改密码，修改后会自动以 PBKDF2-SHA256 哈希保存。

`wrangler.toml` 的 `[vars]` 可选配置：
- `SHARE_DOMAIN = "share.example.com"`：独立只读访客分享域名（在 Cloudflare 为该域名绑定指向同一 Worker 的 Custom Domain / Route）。
- `MAX_UPLOAD_MB = "500"`：单文件上传大小上限。
- `LEGACY_BUCKET` 绑定：旧 R2 桶只读兜底与同步删除，用于平滑迁移。

### 本地开发
```bash
cp wrangler.toml.example wrangler.toml   # 填入你的 D1 / R2 ID
npx wrangler d1 execute info-db --local --file=./schema.sql
# 创建 .dev.vars，写入：AUTH_PASSWORD=your-dev-password
npx wrangler dev
```

### 可选：Node.js 自托管
同一套代码也可通过内置 SQLite / 文件系统适配器运行在自己的服务器上（Node.js 22.13+）：

```bash
cp .env.example .env    # 修改 AUTH_PASSWORD、DATA_DIR 等
npm start
```
生产环境请使用 Caddy / Nginx 等反向代理提供 HTTPS。`deploy/cf-textrelay.service` 是可选的 systemd 模板，请按你的服务器调整 `User`、路径和 Node 路径。

---

## 2. 自行构建 Windows 客户端

### 前置条件
- Windows 10/11 x64
- [Rust](https://rustup.rs/) stable 工具链（MSVC 目标 `x86_64-pc-windows-msvc`）
- Visual Studio Build Tools（安装「使用 C++ 的桌面开发」工作负载，含 Windows SDK）
- Microsoft Edge WebView2 Runtime（Windows 11 和较新 Windows 10 通常已内置）
- 可选：[Inno Setup 6](https://jrsoftware.org/isinfo.php)，用于生成安装包

### 构建与测试
```powershell
cd windows
cargo test
cargo build --release
```
可执行文件输出在 `windows\target\release\CF-TextRelay.exe`。

### 将客户端指向你自己的 Worker
安装包会询问服务器地址并写入 `%APPDATA%\CF-TextRelay\config.json`。使用便携版可执行文件时，传入一次 `--server` 参数（会自动保存到配置）：

```powershell
.\target\release\CF-TextRelay.exe --server https://cf-text-relay.your-subdomain.workers.dev
```

也可以直接编辑 `%APPDATA%\CF-TextRelay\config.json`（`"server_url": "https://..."`）。默认占位地址 `https://relay.example.com` 不是可用的线上服务。托盘菜单支持显示/隐藏、刷新、开机自启、快捷键组合、语言切换与打开数据目录。

### 可选：生成安装包
先执行 `cargo build --release`，然后：
```powershell
& "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" windows\installer\CFTextRelay.iss
```
产物：`windows\dist\CF-TextRelay-Setup-v1.0.2.exe`。

---

## 3. 自行构建 Android 客户端

### 前置条件
- JDK 17 或更高版本
- 已安装 Android SDK Platform 36（API 36.1）与 Build-Tools（Android Studio 或命令行工具均可）
- 设置 `ANDROID_HOME` / `ANDROID_SDK_ROOT`，或创建 `android/local.properties` 写入 `sdk.dir=/path/to/Android/Sdk`
- 可访问 Maven 仓库（Gradle 配置同时包含阿里云镜像与 Google / Maven Central）

### 构建与测试
```bash
cd android
./gradlew :app:testDebugUnitTest
./gradlew :app:assembleRelease
```
Windows 下把 `./gradlew` 换成 `gradlew.bat`。APK 输出在 `android/app/build/outputs/apk/release/app-release.apk`。

### 签名（可选）
如果不存在 `android/signing/signing.properties`，release 构建会回退使用 debug 签名密钥，个人侧载安装足够使用。如需使用自己的密钥签名：

```bash
cd android
mkdir -p signing
keytool -genkeypair -v -keystore signing/release.jks -alias cftextrelay \
  -keyalg RSA -keysize 2048 -validity 10000
```
创建 `android/signing/signing.properties`（整个 `signing/` 目录已被 git 忽略）：
```properties
storeFile=signing/release.jks
storePassword=your_store_password
keyAlias=cftextrelay
keyPassword=your_key_password
```

### 配置服务器
在登录界面点击服务器地址一行展开输入框，填入你自己的 Worker 地址（例如 `https://cf-text-relay.your-subdomain.workers.dev`）。默认占位地址 `https://relay.example.com` 不是可用的线上服务。访客分享域名会自动从 Worker 响应中获取。

---

## 安全与隐私说明

- **数据完全自托管**：所有消息、文件、外链与会话都保存在你自己的 Cloudflare 账号（D1 + R2）或你自己的 Node 数据目录中。项目不包含分析统计、遥测或第三方追踪。
- **仓库不含凭据**：`wrangler.toml`、`.env`、`.dev.vars`、`signing/`、签名密钥与构建产物均被 git 忽略，请勿提交。
- **使用自己的域名与密码**：替换客户端中的占位地址，并通过 `wrangler secret put` 设置强 `AUTH_PASSWORD`。
- **外链本质是持有即可访问的链接**：敏感内容请配合有效期、下载次数限制与提取码使用，不再需要时可在外链索引中即时吊销。
- **修改 `src/html.js` 时请同步递增 `src/app.js` 中的 `SHELL_CACHE` 版本号**，确保已安装的 PWA 能获取新资源。

---

## 开源协议

[MIT](LICENSE)
