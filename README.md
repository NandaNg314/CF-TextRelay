# CF-TextRelay

> **极速、优雅、零成本的个人跨端文本、图片与文件剪贴板中转站（Cloudflare 最终归档版）**
> 基于 **Cloudflare Workers + Cloudflare D1 (SQLite) + Cloudflare R2 (对象存储)**，采用 **Apple HIG / Linear** 现代极简设计、**Auth v2 现代鉴权体系**与完整 **PWA** 原生应用体验。

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat&logo=cloudflare)](https://workers.cloudflare.com/)
[![Cloudflare D1](https://img.shields.io/badge/Database-Cloudflare%20D1%20(SQLite)-0051C3?style=flat&logo=sqlite)](https://developers.cloudflare.com/d1/)
[![Cloudflare R2](https://img.shields.io/badge/Storage-Cloudflare%20R2-F38020?style=flat&logo=cloudflare)](https://developers.cloudflare.com/r2/)
[![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat&logo=pwa)](https://web.dev/progressive-web-apps/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

---

## 核心特性（最终完整版）

### 1. 现代 Auth v2 鉴权与多端安全中心
- **HttpOnly 隔离会话**：彻底废弃明文密码存 `localStorage` 或 URL `?token=` 传参；登录签发 256-bit CSPRNG 不透明令牌，D1 仅存 SHA-256 哈希。
- **Web + 原生端 / CLI 双通道**：Web 端走 `HttpOnly; Secure; SameSite=Lax` Cookie + `X-Requested-With` / 同源 CSRF 双校验；原生 App 与 CLI 脚本通过 `Authorization: Bearer tr_...` 访问并支持自定义短 TTL。
- **安全中心（设备管理 & 在线改密）**：实时查看所有已登录设备与最近活跃时间，支持单设备踢下线、一键下线其他全部设备，以及在线升级/修改主密码（`PBKDF2-SHA256` 100,000 次迭代 + 随机盐）。
- **跨 Isolate 防爆破限流**：D1 持久化记录失败次数（连续 5 次锁 5 分钟，10 次锁 30 分钟）。

### 2. 安全外链分享（可选独立访客域名隔离）
- **128-bit 高熵随机链接**：单条文本、图片或文件均可一键生成分享链接，支持自定义有效期（1 小时 / 24 小时 / 7 天 / 30 天 / 永久）、最大下载次数（含 1 次阅后即焚）、访问提取码与全局外链索引管理。
- **独立只读访客域（可选）**：配置 `SHARE_DOMAIN` 后，访客域名严格隔离（根路径返回 404，绝不暴露管理端接口与其他记录）；未配置时自动复用当前域名提供 `/s/:token`。
- **文本外链通用编码导出**：支持选择 `UTF-8 BOM`（Windows 记事本 / Office / 移动端通用防乱码）或纯 `UTF-8` 下载。

### 3. 全能文本、图片与原文件跨端流转
- **图片跨端流转**：支持 Windows / macOS 截图直接 `Ctrl+V` / `Cmd+V` 粘贴秒传、拖拽上传、移动端拍照/相册选择、点击卡片全屏灯箱预览、原图一键复制入系统剪贴板与下载。
- **单条文本本地导出**：每条文本卡片支持一键保存为 `UTF-8 BOM + CRLF` 编码的 `.txt` 文件（基于首行内容智能生成文件名），同时支持多选合并导出。
- **原文件直传与下载**：支持任意文档、代码与压缩包直传至 R2（最高 90 MB，保留原文件名与 MIME 类型），文本类代码文件支持卡片内免下载预览。
- **置顶、实时搜索与联动清理**：支持单条置顶、多选批量删除、按时间段（1 小时 / 1 天 / 1 周 / 1 年 / 全部）清理，并同步物理删除关联 R2 对象与清理边缘缓存。

### 4. 边缘缓存与性能增强（可选能力）
- **R2 鉴权后边缘缓存**：通过会话或分享校验后，对 ≤50 MB 的不可变 R2 文件启用 `caches.default` POP 节点缓存，删除消息时自动 purge。
- **消息列表弱 ETag (`304 Not Modified`)**：客户端轮询刷新零冗余流量。
- **亚太区 R2 桶与双桶平滑迁移（可选）**：支持通过可选绑定 `LEGACY_BUCKET` 实现跨区域（如 `WNAM` → `APAC`）零停机双读兜底与同步双删。
- **完整 PWA 体验**：内置 `manifest.json`、Service Worker 与 Web Share Target，支持手机/桌面一键安装与浅/深色手动切换。

---

## 技术栈

- **Runtime**: Cloudflare Workers (ES Modules, Web Crypto API)
- **Database**: Cloudflare D1 (SQLite)
- **Object Storage**: Cloudflare R2
- **Frontend**: 零构建原生 HTML / CSS / ES6（单 Worker 零依赖交付）

---

## 快速部署指南

### 1. 克隆仓库并安装依赖
```bash
git clone https://github.com/NandaNg314/CF-TextRelay.git
cd CF-TextRelay
npm install
```

### 2. 登录 Cloudflare 并创建 D1 与 R2
```bash
npx wrangler login

# 创建 D1 数据库（复制返回的 database_id）
npx wrangler d1 create info-db

# 创建 R2 存储桶（亚洲用户推荐加上 --location=apac）
npx wrangler r2 bucket create info-bucket --location=apac
```

### 3. 配置 `wrangler.toml`
```bash
cp wrangler.toml.example wrangler.toml
```

编辑 `wrangler.toml` 填入上一步的 `database_id` 与 R2 桶名。生产环境建议用 Secret 设置初始访问密码：
```bash
npx wrangler secret put AUTH_PASSWORD
```

> **可选功能配置**：
> - **独立访客外链域**：在 `[vars]` 中取消注释 `SHARE_DOMAIN = "share.example.com"`，并在 Cloudflare 为该域名绑定指向本 Worker 的 Route / Custom Domain。
> - **旧 R2 桶平滑迁移兜底**：如需跨区域迁移 R2，可额外取消注释 `LEGACY_BUCKET` 绑定，实现新文件落主桶、旧文件只读回退与删除双清。

### 4. 初始化表结构并部署
```bash
npx wrangler d1 execute info-db --remote --file=./schema.sql
npm run deploy
```

部署完成后打开分配的域名（或绑定的自定义域名），输入密码解锁后可在右上角「安全中心」在线升级为 `PBKDF2-SHA256` 加密密码并管理多端设备会话。

---

## 开源协议

本项目基于 [MIT](LICENSE) 协议开源。
