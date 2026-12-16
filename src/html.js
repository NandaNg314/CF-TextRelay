// Apple HIG / Linear Design System & Native-Grade Mobile PWA for CF-TextRelay
export function renderHTML(options = {}) {
  const safeShareDomain = String(options.shareDomain || '').replace(/[^a-zA-Z0-9.-]/g, '');
  const shareDomainText = safeShareDomain || '独立访客分享域';
  const maxUploadMb = Math.max(10, parseInt(options.maxUploadMb || '500', 10) || 500);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <title>CF-TextRelay · 跨端剪贴板与文件中转站</title>
  <meta name="description" content="极速、优雅的个人跨端文本、图片与文件剪贴板中转站">
  <link rel="manifest" href="/manifest.json">
  <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
  <link rel="icon" type="image/svg+xml" href="/icon.svg">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <meta name="theme-color" content="#F5F5F7" id="metaThemeColor">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="apple-mobile-web-app-title" content="TextRelay">
  <meta name="format-detection" content="telephone=no">
  <style>
    /* ============================================================
       CF-TextRelay · Apple HIG / Linear Design Tokens
       Light (#F5F5F7) & Obsidian Dark (#09090B) · Native PWA Ready
       ============================================================ */
    :root {
      --bg: #F5F5F7;
      --bg-Wash: radial-gradient(900px 380px at 50% -120px, rgba(0, 113, 227, 0.055), transparent 70%);
      --card-bg: #FFFFFF;
      --card-bg-hover: #FFFFFF;
      --card-border: rgba(0, 0, 0, 0.06);
      --card-border-hover: rgba(0, 0, 0, 0.12);
      --card-inset: inset 0 1px 0 rgba(255, 255, 255, 0.8);
      --card-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 4px 12px rgba(0, 0, 0, 0.025);
      --card-shadow-hover: 0 6px 20px rgba(0, 0, 0, 0.065), 0 1px 3px rgba(0, 0, 0, 0.04);

      --chrome-bg: rgba(255, 255, 255, 0.82);
      --chrome-border: rgba(0, 0, 0, 0.065);
      --scrim-bg: rgba(9, 9, 11, 0.42);

      --text-main: #1D1D1F;
      --text-muted: #6E6E73;
      --text-subtle: #86868B;

      --accent: #0071E3;
      --accent-hover: #0077ED;
      --accent-soft: rgba(0, 113, 227, 0.09);
      --accent-border: rgba(0, 113, 227, 0.24);
      --accent-ring: rgba(0, 113, 227, 0.16);

      --btn-bg: #FFFFFF;
      --btn-bg-hover: #F2F2F5;
      --btn-border: rgba(0, 0, 0, 0.08);
      --btn-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);

      --seg-track: rgba(0, 0, 0, 0.05);
      --seg-thumb: #FFFFFF;
      --seg-shadow: 0 1px 3px rgba(0, 0, 0, 0.08), 0 1px 1px rgba(0, 0, 0, 0.04);

      --fill-subtle: rgba(0, 0, 0, 0.04);
      --fill-hover: rgba(0, 0, 0, 0.07);
      --separator: rgba(0, 0, 0, 0.06);

      --status-green: #30D158;
      --status-orange: #FF9F0A;
      --status-red: #FF453A;

      --danger: #FF3B30;
      --danger-soft: rgba(255, 59, 48, 0.09);
      --danger-border: rgba(255, 59, 48, 0.24);

      --pin-color: #FF9F0A;
      --pin-soft: rgba(255, 159, 10, 0.11);
      --star-color: #F59E0B;
      --star-soft: rgba(245, 158, 11, 0.12);

      --radius-xs: 6px;
      --radius-sm: 10px;
      --radius-md: 12px;
      --radius-lg: 16px;
      --radius-xl: 18px;
      --radius-2xl: 22px;

      --font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
      --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
      --ease-apple: cubic-bezier(0.22, 1, 0.36, 1);

      --safe-top: env(safe-area-inset-top, 0px);
      --safe-bottom: env(safe-area-inset-bottom, 0px);
      --safe-left: env(safe-area-inset-left, 0px);
      --safe-right: env(safe-area-inset-right, 0px);
    }

    html[data-theme="dark"] {
      --bg: #09090B;
      --bg-Wash: radial-gradient(900px 380px at 50% -120px, rgba(10, 132, 255, 0.075), transparent 70%);
      --card-bg: #121215;
      --card-bg-hover: #16161A;
      --card-border: rgba(255, 255, 255, 0.07);
      --card-border-hover: rgba(255, 255, 255, 0.13);
      --card-inset: inset 0 1px 0 rgba(255, 255, 255, 0.06);
      --card-shadow: 0 2px 8px rgba(0, 0, 0, 0.32);
      --card-shadow-hover: 0 8px 24px rgba(0, 0, 0, 0.48);

      --chrome-bg: rgba(18, 18, 21, 0.82);
      --chrome-border: rgba(255, 255, 255, 0.08);
      --scrim-bg: rgba(0, 0, 0, 0.65);

      --text-main: #EDEDEF;
      --text-muted: #A1A1AA;
      --text-subtle: #71717A;

      --accent: #0071E3;
      --accent-hover: #0A84FF;
      --accent-soft: rgba(10, 132, 255, 0.14);
      --accent-border: rgba(10, 132, 255, 0.32);
      --accent-ring: rgba(10, 132, 255, 0.22);

      --btn-bg: #18181C;
      --btn-bg-hover: #222228;
      --btn-border: rgba(255, 255, 255, 0.09);
      --btn-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);

      --seg-track: rgba(255, 255, 255, 0.06);
      --seg-thumb: #27272A;
      --seg-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);

      --fill-subtle: rgba(255, 255, 255, 0.05);
      --fill-hover: rgba(255, 255, 255, 0.09);
      --separator: rgba(255, 255, 255, 0.07);

      --danger: #FF453A;
      --danger-soft: rgba(255, 69, 58, 0.13);
      --danger-border: rgba(255, 69, 58, 0.3);

      --pin-color: #FF9F0A;
      --pin-soft: rgba(255, 159, 10, 0.14);
    }

    *, *::before, *::after {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-tap-highlight-color: transparent;
    }

    html {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: var(--font);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      text-size-adjust: 100%;
      -webkit-text-size-adjust: 100%;
      overflow-x: clip;
    }

    body {
      min-height: 100vh;
      min-height: 100dvh;
      width: 100%;
      max-width: 100%;
      background-color: var(--bg);
      background-image: var(--bg-Wash);
      background-repeat: no-repeat;
      color: var(--text-main);
      display: flex;
      flex-direction: column;
      align-items: center;
      position: relative;
      padding-bottom: calc(40px + var(--safe-bottom));
      line-height: 1.5;
      letter-spacing: -0.01em;
      overflow-x: clip;
      overscroll-behavior-y: contain;
    }

    .tabular {
      font-variant-numeric: tabular-nums;
    }

    /* ========= Safe-Area Top Frosted Scrim (iOS Standalone Notch / Dynamic Island) ========= */
    .safe-top-scrim {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: calc(var(--safe-top) + 10px);
      background: linear-gradient(to bottom, var(--bg) 65%, transparent 100%);
      z-index: 38;
      pointer-events: none;
    }

    /* ========= Pull-to-Refresh Pill ========= */
    .ptr-indicator {
      position: fixed;
      top: calc(var(--safe-top) + 64px);
      left: 50%;
      transform: translate3d(-50%, -48px, 0) scale(0.85);
      opacity: 0;
      z-index: 45;
      height: 32px;
      padding: 0 13px;
      border-radius: 9999px;
      background: var(--chrome-bg);
      backdrop-filter: blur(20px) saturate(180%);
      -webkit-backdrop-filter: blur(20px) saturate(180%);
      border: 1px solid var(--chrome-border);
      box-shadow: var(--card-shadow-hover);
      display: inline-flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      pointer-events: none;
      will-change: transform, opacity;
    }

    .ptr-indicator.releasing {
      transition: transform 0.28s var(--ease-apple), opacity 0.22s var(--ease-apple);
    }

    .ptr-spinner {
      width: 14px;
      height: 14px;
      color: var(--accent);
      transition: transform 0.15s linear;
    }

    .ptr-indicator.spinning .ptr-spinner {
      animation: spin 0.75s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    /* ========= Main Workspace Container ========= */
    .app-container {
      width: 100%;
      max-width: 1160px;
      padding-top: calc(var(--safe-top) + 14px);
      padding-left: calc(20px + var(--safe-left));
      padding-right: calc(20px + var(--safe-right));
      padding-bottom: 36px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      margin: 0 auto;
      z-index: 1;
    }

    @media (min-width: 1440px) {
      .app-container {
        max-width: 1240px;
      }
    }

    /* ========= Sticky Frosted Header ========= */
    header.top-bar {
      position: sticky;
      top: calc(var(--safe-top) + 10px);
      z-index: 40;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      height: 56px;
      padding: 0 14px;
      width: 100%;
      border-radius: var(--radius-xl);
      background: var(--chrome-bg);
      backdrop-filter: blur(24px) saturate(180%);
      -webkit-backdrop-filter: blur(24px) saturate(180%);
      border: 1px solid var(--chrome-border);
      box-shadow: var(--card-inset), var(--card-shadow);
      transition: box-shadow 0.2s var(--ease-apple);
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
      user-select: none;
    }

    .brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 9px;
      background: linear-gradient(180deg, #389BFF 0%, #0071E3 58%, #0051B8 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: #FFFFFF;
      box-shadow: 0 2px 8px rgba(0, 113, 227, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.4);
    }

    .brand-title {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
    }

    .brand-title h1 {
      font-size: 15px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--text-main);
      line-height: 1.2;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .brand-status {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 11.5px;
      color: var(--text-subtle);
      white-space: nowrap;
      line-height: 1;
      min-width: 0;
    }

    .status-dot {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--status-green);
      box-shadow: 0 0 0 3px rgba(48, 209, 88, 0.16);
      flex-shrink: 0;
    }

    /* 仅在短时主动同步中闪烁，静止就绪态零动画，杜绝 180Hz 屏幕下毛玻璃顶栏持续触发 GPU 合成 */
    .status-dot.is-syncing {
      animation: statusPulse 1.4s ease-in-out infinite;
    }

    @keyframes statusPulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.48; }
    }

    html.app-paused *,
    html.app-paused *::before,
    html.app-paused *::after {
      animation: none !important;
      transition: none !important;
    }

    .badge-capsule {
      padding: 2px 7px;
      font-size: 10.5px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: var(--text-muted);
      background: var(--fill-subtle);
      border-radius: 9999px;
      flex-shrink: 0;
    }

    .header-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-shrink: 0;
    }

    /* ========= Tactile Button Primitives ========= */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 0 13px;
      height: 34px;
      border-radius: var(--radius-sm);
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-main);
      cursor: pointer;
      border: 1px solid var(--btn-border);
      background: var(--btn-bg);
      box-shadow: var(--btn-shadow);
      transition: background-color 0.16s var(--ease-apple), border-color 0.16s var(--ease-apple), transform 0.12s var(--ease-apple), color 0.16s var(--ease-apple);
      user-select: none;
      outline: none;
      font-family: inherit;
      white-space: nowrap;
      -webkit-appearance: none;
      appearance: none;
    }

    .btn:hover:not(:disabled) {
      background: var(--btn-bg-hover);
      border-color: var(--card-border-hover);
    }

    .btn:active:not(:disabled) {
      transform: scale(0.98);
    }

    .btn:focus-visible {
      box-shadow: 0 0 0 3px var(--accent-ring);
      border-color: var(--accent);
    }

    .btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }

    /* Single Primary CTA per screen */
    .btn-primary {
      background: #0071E3;
      border-color: rgba(255, 255, 255, 0.12);
      color: #FFFFFF;
      box-shadow: 0 1px 2px rgba(0, 113, 227, 0.25), inset 0 1px 0 rgba(255, 255, 255, 0.22);
      font-weight: 500;
    }

    .btn-primary:hover:not(:disabled) {
      background: var(--accent-hover);
      border-color: rgba(255, 255, 255, 0.18);
      color: #FFFFFF;
    }

    .btn-danger {
      background: var(--danger-soft);
      border-color: var(--danger-border);
      color: var(--danger);
      box-shadow: none;
    }

    .btn-danger:hover:not(:disabled) {
      background: var(--danger);
      border-color: var(--danger);
      color: #FFFFFF;
    }

    .btn-header-icon {
      width: 34px;
      height: 34px;
      padding: 0;
      border-radius: 10px;
      color: var(--text-muted);
      background: var(--fill-subtle);
      border: 1px solid transparent;
      box-shadow: none;
    }

    .btn-header-icon:hover:not(:disabled) {
      color: var(--text-main);
      background: var(--fill-hover);
      border-color: var(--card-border);
    }

    .btn-header-icon.install-highlight {
      color: var(--accent);
      background: var(--accent-soft);
      border-color: var(--accent-border);
    }

    /* ========= Composer Card ========= */
    .composer-column {
      width: 100%;
      min-width: 0;
    }

    .composer-card {
      width: 100%;
      border-radius: var(--radius-xl);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), var(--card-shadow);
      transition: border-color 0.2s var(--ease-apple), box-shadow 0.2s var(--ease-apple);
    }

    .composer-card:focus-within,
    .composer-card.dragover {
      border-color: var(--accent-border);
      box-shadow: 0 0 0 3px var(--accent-ring), var(--card-inset), var(--card-shadow);
    }

    .composer-input {
      width: 100%;
      min-height: 132px;
      background: transparent;
      border: none;
      outline: none;
      color: var(--text-main);
      font-family: var(--font);
      font-size: 14.5px;
      line-height: 1.6;
      resize: none;
      scrollbar-width: thin;
      -webkit-appearance: none;
      appearance: none;
    }

    .composer-input::placeholder {
      color: var(--text-subtle);
    }

    /* Pending Attachment Banner + Upload Progress */
    .pending-image-container {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 10px 12px;
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      border-radius: var(--radius-md);
      animation: cardFadeIn 0.2s var(--ease-apple);
    }

    /* Pending Multi-File Auto-Grouped Upload Queue */
    .pending-queue-wrap {
      display: none;
      flex-direction: column;
      gap: 10px;
      padding: 11px 12px;
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      border-radius: var(--radius-md);
      animation: cardFadeIn 0.2s var(--ease-apple);
      min-width: 0;
    }

    .pending-queue-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .pending-queue-summary {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-main);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .pending-queue-clear {
      border: none;
      background: transparent;
      color: var(--text-subtle);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      padding: 2px 7px;
      border-radius: 6px;
      cursor: pointer;
      flex-shrink: 0;
      transition: background-color 0.15s, color 0.15s;
    }

    .pending-queue-clear:hover:not(:disabled) {
      background: var(--fill-hover);
      color: var(--danger);
    }

    .pending-queue-clear:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .pending-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
      min-width: 0;
    }

    .pending-group-label {
      font-size: 11px;
      font-weight: 600;
      color: var(--text-subtle);
      font-variant-numeric: tabular-nums;
      display: flex;
      align-items: center;
      gap: 5px;
    }

    .pending-img-strip {
      display: flex;
      flex-wrap: nowrap;
      gap: 8px;
      overflow-x: auto;
      padding-bottom: 2px;
      scrollbar-width: none;
    }

    .pending-img-strip::-webkit-scrollbar {
      display: none;
    }

    .pending-img-tile {
      position: relative;
      width: 60px;
      height: 60px;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      flex-shrink: 0;
    }

    .pending-img-tile.is-error {
      border-color: var(--danger);
    }

    .pending-img-tile img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    .pending-tile-remove {
      position: absolute;
      top: 3px;
      right: 3px;
      width: 19px;
      height: 19px;
      border-radius: 50%;
      border: none;
      background: rgba(9, 9, 11, 0.68);
      color: #FFFFFF;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
      z-index: 2;
    }

    .pending-tile-overlay {
      position: absolute;
      inset: 0;
      background: rgba(9, 9, 11, 0.56);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
    }

    .pending-tile-bar {
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 3px;
      background: rgba(255, 255, 255, 0.22);
    }

    .pending-tile-bar-fill {
      height: 100%;
      background: #0A84FF;
      transition: width 0.14s ease-out;
    }

    .pending-file-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      max-height: 168px;
      overflow-y: auto;
      scrollbar-width: none;
      min-width: 0;
    }

    .pending-file-list::-webkit-scrollbar {
      display: none;
    }

    .pending-file-row {
      display: flex;
      flex-direction: column;
      gap: 5px;
      padding: 7px 9px;
      border-radius: 10px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      min-width: 0;
    }

    .pending-file-row.is-error {
      border-color: var(--danger-border);
      background: var(--danger-soft);
    }

    .pending-row-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .pending-image-info {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
      flex: 1;
    }

    .pending-file-ext {
      width: 32px;
      height: 32px;
      border-radius: 7px;
      border: 1px solid var(--card-border);
      background: var(--fill-subtle);
      color: var(--accent-hover);
      font-size: 9.5px;
      font-weight: 700;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      text-transform: uppercase;
    }

    .pending-image-meta {
      display: flex;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
      flex: 1;
    }

    .pending-image-name {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-main);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .pending-image-size {
      font-size: 11px;
      color: var(--text-subtle);
      font-variant-numeric: tabular-nums;
    }

    .pending-image-size.is-error {
      color: var(--danger);
    }

    .upload-progress-track {
      width: 100%;
      height: 3px;
      border-radius: 9999px;
      background: var(--separator);
      overflow: hidden;
    }

    .upload-progress-fill {
      height: 100%;
      width: 0%;
      background: var(--accent);
      border-radius: 9999px;
      transition: width 0.14s ease-out;
    }

    .composer-meta-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11.5px;
      color: var(--text-subtle);
      min-height: 16px;
    }

    .shortcut-hint {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--text-subtle);
    }

    .kbd {
      padding: 1px 5px;
      border-radius: 5px;
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      font-family: var(--font);
      font-size: 10.5px;
      color: var(--text-muted);
    }

    .composer-footer {
      display: flex;
      align-items: center;
      padding-top: 10px;
      border-top: 1px solid var(--separator);
    }

    .composer-btns {
      display: flex;
      align-items: center;
      gap: 6px;
      width: 100%;
    }

    .composer-btns .btn {
      height: 33px;
      padding: 0 11px;
      border-radius: 9px;
      font-size: 12.5px;
      flex-shrink: 0;
    }

    .composer-btns #btnSend {
      margin-left: auto;
      padding: 0 15px;
    }

    /* ========= Unified Workbench Controls Bar ========= */
    .controls-bar {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-width: 0;
    }

    /* Apple HIG Segmented Control */
    .segmented-control {
      display: inline-flex;
      align-items: center;
      padding: 3px;
      border-radius: var(--radius-md);
      background: var(--seg-track);
      flex-shrink: 0;
      overflow-x: auto;
      scrollbar-width: none;
    }

    .segmented-control::-webkit-scrollbar {
      display: none;
    }

    .seg-btn {
      height: 32px;
      padding: 0 12px;
      border-radius: 9px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.18s var(--ease-apple);
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 5px;
    }

    .seg-btn:hover:not(.active) {
      color: var(--text-main);
    }

    .seg-btn.active {
      background: var(--seg-thumb);
      color: var(--text-main);
      box-shadow: var(--seg-shadow);
    }

    .seg-count {
      font-size: 10.5px;
      font-variant-numeric: tabular-nums;
      color: var(--text-subtle);
    }

    .seg-btn.active .seg-count {
      color: var(--text-muted);
    }

    .search-box {
      flex: 1;
      min-width: 0;
      position: relative;
      display: flex;
      align-items: center;
      height: 38px;
    }

    .search-icon {
      position: absolute;
      left: 12px;
      width: 15px;
      height: 15px;
      color: var(--text-subtle);
      pointer-events: none;
    }

    .search-input {
      width: 100%;
      height: 38px;
      padding: 0 34px 0 35px;
      border-radius: var(--radius-md);
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), var(--btn-shadow);
      color: var(--text-main);
      font-size: 13.5px;
      font-family: var(--font);
      outline: none;
      transition: border-color 0.18s var(--ease-apple), box-shadow 0.18s var(--ease-apple);
      -webkit-appearance: none;
      appearance: none;
    }

    .search-input:focus {
      border-color: var(--accent-border);
      box-shadow: 0 0 0 3px var(--accent-ring), var(--card-inset);
    }

    .search-input::placeholder {
      color: var(--text-subtle);
    }

    .search-clear {
      position: absolute;
      right: 8px;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: none;
      background: var(--fill-subtle);
      color: var(--text-muted);
      display: none;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: background-color 0.15s;
    }

    .search-clear:hover {
      background: var(--fill-hover);
      color: var(--text-main);
    }

    .btn-select-mode {
      height: 38px;
      padding: 0 13px;
      border-radius: var(--radius-md);
      flex-shrink: 0;
    }

    .btn-select-mode.active {
      border-color: var(--accent-border);
      background: var(--accent-soft);
      color: var(--accent-hover);
    }

    /* ========= Smart Height-Balanced Masonry Grid ========= */
    .stream-feed {
      display: flex;
      flex-direction: column;
      gap: 14px;
      width: 100%;
      min-width: 0;
    }

    @media (min-width: 768px) {
      .stream-feed {
        flex-direction: row;
        align-items: flex-start;
      }
    }

    .masonry-col {
      flex: 1 1 0;
      min-width: 0;
      display: none;
      flex-direction: column;
      gap: 14px;
    }

    .col-cards {
      display: flex;
      flex-direction: column;
      gap: 14px;
      min-width: 0;
    }

    /* ========= Clip Card ========= */
    .msg-card {
      width: 100%;
      min-width: 0;
      border-radius: var(--radius-xl);
      padding: 15px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), var(--card-shadow);
      transition: border-color 0.18s var(--ease-apple), box-shadow 0.18s var(--ease-apple), background-color 0.18s var(--ease-apple);
      position: relative;
      content-visibility: auto;
      contain-intrinsic-size: auto 220px;
    }

    .msg-card.card-enter {
      animation: cardFadeIn 0.26s var(--ease-apple);
    }

    @keyframes cardFadeIn {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    @media (hover: hover) {
      .msg-card:hover {
        background: var(--card-bg-hover);
        border-color: var(--card-border-hover);
        box-shadow: var(--card-inset), var(--card-shadow-hover);
      }
    }

    .msg-card.is-pinned {
      border-color: rgba(255, 159, 10, 0.26);
    }

    .msg-card.is-starred:not(.is-pinned) {
      border-color: rgba(245, 158, 11, 0.24);
    }

    .msg-card.dbl-copied {
      border-color: rgba(48, 209, 88, 0.45);
      box-shadow: 0 0 0 2px rgba(48, 209, 88, 0.18), var(--card-inset), var(--card-shadow);
    }

    .msg-card.selected {
      border-color: var(--accent);
      box-shadow: 0 0 0 2px var(--accent-ring), var(--card-inset), var(--card-shadow);
    }

    .msg-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }

    .msg-meta {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 12px;
      color: var(--text-subtle);
      min-width: 0;
      flex: 1;
      overflow: hidden;
    }

    .msg-checkbox {
      appearance: none;
      -webkit-appearance: none;
      width: 18px;
      height: 18px;
      border: 1.5px solid var(--card-border-hover);
      border-radius: 6px;
      background: var(--fill-subtle);
      cursor: pointer;
      display: grid;
      place-content: center;
      transition: all 0.15s var(--ease-apple);
      flex-shrink: 0;
    }

    .msg-checkbox:checked {
      background: var(--accent);
      border-color: var(--accent);
    }

    .msg-checkbox:checked::before {
      content: "";
      width: 8px;
      height: 4px;
      border-left: 2px solid #FFFFFF;
      border-bottom: 2px solid #FFFFFF;
      transform: rotate(-45deg) translate(1px, -1px);
    }

    .pin-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 9999px;
      background: var(--pin-soft);
      color: var(--pin-color);
      flex-shrink: 0;
    }

    .star-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      border-radius: 9999px;
      background: var(--star-soft);
      color: var(--star-color);
      flex-shrink: 0;
    }

    .msg-time {
      font-variant-numeric: tabular-nums;
      color: var(--text-subtle);
      white-space: nowrap;
      flex-shrink: 0;
    }

    .msg-tag {
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      border-radius: 999px;
      background: var(--fill-subtle);
      color: var(--text-muted);
      display: inline-flex;
      align-items: center;
      gap: 4px;
      min-width: 0;
      max-width: 180px;
    }

    .msg-tag-text {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .msg-tag.image-tag {
      background: var(--accent-soft);
      color: var(--accent-hover);
    }

    .msg-tag.file-tag {
      background: var(--fill-subtle);
      color: var(--text-main);
      border: 1px solid var(--card-border);
    }

    /* Card Action Bar */
    .msg-actions {
      display: flex;
      align-items: center;
      gap: 2px;
      padding: 2px;
      border-radius: 9999px;
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      flex-shrink: 0;
    }

    .btn-card-copy {
      height: 28px;
      padding: 0 10px;
      font-size: 12px;
      font-weight: 500;
      border-radius: 9999px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
      color: var(--text-main);
      display: inline-flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      transition: all 0.15s var(--ease-apple);
      font-family: inherit;
      white-space: nowrap;
    }

    .btn-card-copy:hover {
      border-color: var(--accent-border);
      color: var(--accent-hover);
    }

    .btn-card-copy:active {
      transform: scale(0.96);
    }

    .btn-card-copy.copied {
      background: rgba(48, 209, 88, 0.14);
      border-color: rgba(48, 209, 88, 0.3);
      color: var(--status-green);
    }

    .btn-card-icon {
      width: 28px;
      height: 28px;
      padding: 0;
      border-radius: 9999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--text-muted);
      background: transparent;
      border: none;
      cursor: pointer;
      transition: all 0.15s var(--ease-apple);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      white-space: nowrap;
    }

    .btn-card-icon:hover {
      color: var(--text-main);
      background: var(--fill-hover);
    }

    .btn-card-icon:active {
      transform: scale(0.93);
    }

    .btn-card-icon.pinned-active {
      color: var(--pin-color);
    }

    .btn-card-icon.starred-active {
      color: var(--star-color);
    }

    .btn-card-icon.shared-active {
      color: var(--accent-hover);
      background: var(--accent-soft);
    }

    .btn-header-icon {
      position: relative;
    }

    .header-dot {
      position: absolute;
      top: 6px;
      right: 6px;
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--accent-hover);
      display: none;
    }

    .share-pill-tag {
      padding: 2px 7px;
      font-size: 10.5px;
      font-weight: 500;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent-hover);
      white-space: nowrap;
      flex-shrink: 0;
    }

    /* Share Sheet & Index Manager */
    .share-section {
      display: flex;
      flex-direction: column;
      gap: 7px;
      min-width: 0;
    }

    .share-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--text-muted);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .share-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .share-pill-btn {
      height: 30px;
      padding: 0 11px;
      border-radius: 9px;
      border: 1px solid var(--card-border);
      background: var(--fill-subtle);
      color: var(--text-muted);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.15s var(--ease-apple);
    }

    .share-pill-btn:hover {
      color: var(--text-main);
      background: var(--fill-hover);
    }

    .share-pill-btn.active {
      background: var(--seg-thumb);
      color: var(--text-main);
      border-color: var(--accent-border);
      box-shadow: var(--seg-shadow);
    }

    .share-input-row {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }

    .share-input {
      width: 100%;
      min-width: 0;
      height: 38px;
      flex: 0 0 auto;
      padding: 0 12px;
      border-radius: var(--radius-sm);
      border: 1px solid var(--card-border);
      background: var(--fill-subtle);
      color: var(--text-main);
      font-family: inherit;
      font-size: 13.5px;
      outline: none;
      transition: border-color 0.16s var(--ease-apple), box-shadow 0.16s var(--ease-apple);
    }

    .share-input-row .share-input {
      flex: 1 1 0;
      width: auto;
    }

    .share-input:focus {
      border-color: var(--accent-border);
      box-shadow: 0 0 0 3px var(--accent-ring);
      background: var(--card-bg);
    }

    .share-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 46dvh;
      overflow-y: auto;
      min-width: 0;
    }

    .share-item-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      min-width: 0;
    }

    .share-item-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .share-item-title {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-main);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .share-item-url {
      font-size: 11.5px;
      color: var(--accent-hover);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      text-decoration: none;
    }

    .share-item-meta {
      font-size: 11px;
      color: var(--text-subtle);
      font-variant-numeric: tabular-nums;
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }

    .share-item-actions {
      display: flex;
      align-items: center;
      gap: 5px;
      flex-shrink: 0;
    }

    .share-result-box {
      padding: 11px 12px;
      border-radius: var(--radius-md);
      background: var(--accent-soft);
      border: 1px solid var(--accent-border);
      display: none;
      flex-direction: column;
      gap: 8px;
      min-width: 0;
    }

    .share-result-url {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--accent-hover);
      word-break: break-all;
      user-select: all;
    }

    @media (max-width: 767px) {
      .share-input {
        font-size: 16px;
      }
    }

    /* Two-step inline delete confirmation state */
    .btn-card-icon.confirm-armed {
      width: auto;
      padding: 0 9px;
      gap: 4px;
      background: var(--danger);
      color: #FFFFFF !important;
    }

    /* Message Body & Expandable Clamping */
    .msg-body-wrap {
      position: relative;
      min-width: 0;
    }

    .msg-content {
      font-size: 14px;
      line-height: 1.62;
      color: var(--text-main);
      white-space: pre-wrap;
      word-break: break-word;
      overflow-wrap: anywhere;
      user-select: text;
    }

    .msg-content.is-code {
      font-family: var(--mono);
      font-size: 12.5px;
      line-height: 1.55;
      padding: 10px 12px;
      border-radius: var(--radius-sm);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
    }

    .msg-content.clamped {
      display: -webkit-box;
      -webkit-line-clamp: 8;
      line-clamp: 8;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .btn-expand-text {
      margin-top: 6px;
      padding: 3px 9px;
      border-radius: 9999px;
      border: 1px solid var(--card-border);
      background: var(--fill-subtle);
      color: var(--text-muted);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s var(--ease-apple);
    }

    .btn-expand-text:hover {
      color: var(--text-main);
      background: var(--fill-hover);
    }

    .msg-body-actions {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }

    .msg-body-actions .btn-expand-text {
      margin-top: 0;
    }

    .btn-partial-copy {
      padding: 3px 9px;
      border-radius: 9999px;
      border: 1px solid var(--accent-border, rgba(0, 113, 227, 0.22));
      background: var(--accent-soft, rgba(0, 113, 227, 0.08));
      color: var(--accent-hover);
      font-family: inherit;
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s var(--ease-apple);
    }

    .btn-partial-copy:hover {
      filter: brightness(1.06);
      transform: translateY(-0.5px);
    }

    .btn-partial-copy:active {
      transform: scale(0.97);
    }

    /* Partial Copy Modal (Apple HIG Segmented Free-Select / Lines / Tokens) */
    .pc-seg {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 3px;
      padding: 3px;
      border-radius: 12px;
      background: var(--fill-subtle);
      margin-bottom: 10px;
    }

    .pc-seg-btn {
      border: 1px solid transparent;
      background: transparent;
      color: var(--text-muted);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 500;
      padding: 7px 6px;
      border-radius: 9px;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      font-variant-numeric: tabular-nums;
      transition: all 0.16s var(--ease-apple);
    }

    .pc-seg-btn.active {
      background: var(--card-bg);
      color: var(--text-main);
      border-color: var(--card-border);
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
      font-weight: 600;
    }

    .pc-hint {
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 10px;
    }

    .pc-body-box {
      border-radius: 12px;
      border: 1px solid var(--card-border);
      background: var(--fill-subtle);
      max-height: 320px;
      min-height: 140px;
      overflow-y: auto;
      margin-bottom: 10px;
      min-width: 0;
    }

    .pc-free-textarea {
      width: 100%;
      min-height: 200px;
      max-height: 316px;
      resize: vertical;
      border: none;
      outline: none;
      background: transparent;
      color: var(--text-main);
      font-family: inherit;
      font-size: 14.5px;
      line-height: 1.7;
      padding: 13px 14px;
      display: block;
      box-sizing: border-box;
      user-select: text;
    }

    .pc-free-textarea.is-code {
      font-family: var(--mono);
      font-size: 13px;
      line-height: 1.62;
    }

    .pc-lines-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 10px;
    }

    .pc-line-item {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      width: 100%;
      text-align: left;
      padding: 8px 10px;
      border-radius: 10px;
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      color: var(--text-main);
      font-family: inherit;
      font-size: 13px;
      line-height: 1.55;
      cursor: pointer;
      word-break: break-word;
      overflow-wrap: anywhere;
      transition: all 0.14s var(--ease-apple);
    }

    .pc-line-item.selected {
      background: var(--accent-soft, rgba(0, 113, 227, 0.09));
      border-color: var(--accent);
    }

    .pc-line-num {
      flex-shrink: 0;
      width: 20px;
      height: 20px;
      border-radius: 9999px;
      background: var(--fill-subtle);
      color: var(--text-muted);
      font-size: 10.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-top: 1px;
      font-variant-numeric: tabular-nums;
    }

    .pc-line-item.selected .pc-line-num {
      background: var(--accent);
      color: #FFFFFF;
    }

    .pc-tokens-wrap {
      display: flex;
      flex-wrap: wrap;
      gap: 7px;
      padding: 12px;
    }

    .pc-token-chip {
      border: 1px solid var(--card-border);
      background: var(--card-bg);
      color: var(--text-main);
      font-family: inherit;
      font-size: 13px;
      line-height: 1.35;
      padding: 6px 10px;
      border-radius: 9px;
      cursor: pointer;
      max-width: 100%;
      word-break: break-word;
      overflow-wrap: anywhere;
      transition: all 0.14s var(--ease-apple);
    }

    .pc-token-chip.selected {
      background: var(--accent);
      border-color: var(--accent);
      color: #FFFFFF;
      font-weight: 500;
    }

    .pc-preview {
      display: none;
      padding: 8px 11px;
      border-radius: 10px;
      border: 1px solid var(--accent-border, rgba(0, 113, 227, 0.25));
      background: var(--accent-soft, rgba(0, 113, 227, 0.08));
      margin-bottom: 10px;
      min-width: 0;
    }

    .pc-preview.visible {
      display: block;
    }

    .pc-preview-label {
      font-size: 10.5px;
      font-weight: 600;
      color: var(--accent-hover);
      margin-bottom: 3px;
    }

    .pc-preview-text {
      font-size: 12.5px;
      line-height: 1.5;
      color: var(--text-main);
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 58px;
      overflow: hidden;
    }

    /* Pagination Load-More Footer Bar */
    .load-more-bar {
      display: none;
      align-items: center;
      justify-content: center;
      flex-wrap: wrap;
      gap: 10px;
      margin: 18px auto 10px;
      padding: 12px 16px;
      border-radius: var(--radius-lg);
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--shadow-xs);
    }

    .load-more-bar.visible {
      display: flex;
    }

    .load-more-info {
      font-size: 12.5px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
    }

    /* File Card Body (Finder / iCloud Attachment Tile) */
    .msg-file-tile {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      text-decoration: none;
      color: inherit;
      transition: background-color 0.16s var(--ease-apple), border-color 0.16s var(--ease-apple);
      min-width: 0;
    }

    .msg-file-tile:hover {
      background: var(--fill-hover);
      border-color: var(--card-border-hover);
    }

    .msg-file-ext {
      width: 38px;
      height: 38px;
      border-radius: 9px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--btn-shadow);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: var(--accent-hover);
      flex-shrink: 0;
      text-transform: uppercase;
    }

    .msg-file-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 0;
      flex: 1;
    }

    .msg-file-name {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--text-main);
      line-height: 1.35;
      word-break: break-word;
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .msg-file-meta {
      font-size: 11.5px;
      color: var(--text-subtle);
      font-variant-numeric: tabular-nums;
    }

    /* Image Thumbnail */
    .msg-image-wrap {
      margin-top: 2px;
      border-radius: var(--radius-md);
      overflow: hidden;
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      position: relative;
      cursor: zoom-in;
      width: 100%;
      max-height: 220px;
    }

    .msg-image-img {
      width: 100%;
      height: 220px;
      max-height: 220px;
      object-fit: cover;
      object-position: top;
      display: block;
      transition: transform 0.3s var(--ease-apple);
    }

    @media (hover: hover) {
      .msg-image-wrap:hover .msg-image-img {
        transform: scale(1.018);
      }
    }

    .msg-image-badge {
      position: absolute;
      bottom: 8px;
      right: 8px;
      padding: 2px 8px;
      font-size: 10.5px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      border-radius: 9999px;
      background: rgba(9, 9, 11, 0.62);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      border: 1px solid rgba(255, 255, 255, 0.15);
      color: #FFFFFF;
      pointer-events: none;
    }

    /* URL Chip */
    .msg-url-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      margin: 1px 0;
      padding: 2px 9px;
      font-size: 12.5px;
      color: var(--accent-hover);
      background: var(--accent-soft);
      border-radius: 999px;
      text-decoration: none;
      vertical-align: baseline;
      max-width: min(100%, 380px);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      transition: background-color 0.15s;
    }

    .msg-url-chip:hover {
      background: var(--accent-ring);
    }

    /* ========= Floating Multi-select Action Bar ========= */
    .selection-bar {
      position: fixed;
      bottom: calc(20px + var(--safe-bottom));
      left: 50%;
      transform: translate3d(-50%, 130px, 0);
      z-index: 150;
      width: calc(100% - 28px);
      max-width: 580px;
      padding: 10px 14px;
      border-radius: var(--radius-xl);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      background: var(--chrome-bg);
      backdrop-filter: blur(24px) saturate(180%);
      -webkit-backdrop-filter: blur(24px) saturate(180%);
      border: 1px solid var(--chrome-border);
      box-shadow: var(--card-inset), 0 16px 36px rgba(0, 0, 0, 0.22);
      transition: transform 0.3s var(--ease-apple);
    }

    .selection-bar.active {
      transform: translate3d(-50%, 0, 0);
    }

    .selection-count {
      font-size: 13px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--text-main);
      display: flex;
      align-items: center;
      gap: 8px;
      white-space: nowrap;
    }

    .selection-actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: nowrap;
    }

    /* ========= Lightbox Modal (Touch Swipe-to-Dismiss Ready) ========= */
    .lightbox-overlay {
      position: fixed;
      inset: 0;
      z-index: 900;
      background: rgba(9, 9, 11, 0.84);
      backdrop-filter: blur(28px) saturate(180%);
      -webkit-backdrop-filter: blur(28px) saturate(180%);
      display: none;
      align-items: center;
      justify-content: center;
      padding: calc(16px + var(--safe-top)) 16px calc(20px + var(--safe-bottom));
      touch-action: none;
    }

    .lightbox-overlay.active {
      display: flex;
      animation: fadeOnly 0.2s ease-out;
    }

    @keyframes fadeOnly {
      from { opacity: 0; }
      to { opacity: 1; }
    }

    .lightbox-container {
      max-width: 96vw;
      max-height: 88dvh;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
      position: relative;
      will-change: transform;
    }

    .lightbox-img {
      max-width: 100%;
      max-height: 74dvh;
      object-fit: contain;
      border-radius: var(--radius-lg);
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
      user-select: none;
    }

    .lightbox-toolbar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 6px;
      border-radius: 9999px;
      background: rgba(24, 24, 28, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.12);
    }

    .lightbox-toolbar .btn:not(.btn-primary) {
      background: rgba(255, 255, 255, 0.08);
      border-color: rgba(255, 255, 255, 0.1);
      color: #EDEDEF;
    }

    .lightbox-close-btn {
      position: fixed;
      top: calc(14px + var(--safe-top));
      right: calc(16px + var(--safe-right));
      background: rgba(255, 255, 255, 0.12);
      border: 1px solid rgba(255, 255, 255, 0.16);
      border-radius: 50%;
      width: 36px;
      height: 36px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      cursor: pointer;
      z-index: 910;
      transition: transform 0.15s var(--ease-apple), background-color 0.15s;
    }

    .lightbox-close-btn:active {
      transform: scale(0.92);
    }

    /* ========= Sheets & Modals (Desktop Centered / Mobile Bottom Sheet) ========= */
    .modal-overlay {
      position: fixed;
      inset: 0;
      z-index: 600;
      background: var(--scrim-bg);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }

    .modal-overlay.active {
      display: flex;
      animation: fadeOnly 0.18s ease-out;
    }

    .modal-card {
      width: 100%;
      max-width: 420px;
      border-radius: var(--radius-2xl);
      padding: 22px;
      display: flex;
      flex-direction: column;
      gap: 14px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), 0 24px 48px rgba(0, 0, 0, 0.28);
      animation: modalPop 0.24s var(--ease-apple);
    }

    @keyframes modalPop {
      from { transform: scale(0.96) translateY(8px); opacity: 0; }
      to { transform: scale(1) translateY(0); opacity: 1; }
    }

    .sheet-grabber {
      display: none;
      width: 36px;
      height: 4px;
      border-radius: 999px;
      background: var(--fill-hover);
      margin: -6px auto 2px;
    }

    .modal-title {
      font-size: 16px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--text-main);
    }

    .modal-desc {
      font-size: 13px;
      color: var(--text-muted);
      line-height: 1.55;
    }

    .modal-options-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .time-option-btn {
      padding: 11px 14px;
      border-radius: var(--radius-md);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      color: var(--text-main);
      font-size: 13px;
      font-family: inherit;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      cursor: pointer;
      transition: all 0.15s var(--ease-apple);
      text-align: left;
    }

    .time-option-btn:hover {
      background: var(--danger-soft);
      border-color: var(--danger-border);
    }

    .time-option-btn:active {
      transform: scale(0.985);
    }

    .badge-danger {
      padding: 2px 8px;
      font-size: 10.5px;
      font-weight: 500;
      border-radius: 9999px;
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid var(--danger-border);
      white-space: nowrap;
    }

    .modal-footer-btns {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 4px;
    }

    /* iOS Install Guide Steps */
    .install-steps {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .install-step {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 11px 13px;
      border-radius: var(--radius-md);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      font-size: 13px;
      color: var(--text-main);
    }

    .step-num {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: var(--accent);
      color: #FFFFFF;
      font-size: 11.5px;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    /* ========= Auth Lock Screen ========= */
    .auth-overlay {
      position: fixed;
      inset: 0;
      z-index: 500;
      display: grid;
      place-items: center;
      padding: calc(20px + var(--safe-top)) 20px calc(20px + var(--safe-bottom));
      background: var(--bg);
      background-image: var(--bg-Wash);
    }

    .auth-card {
      width: 100%;
      max-width: 356px;
      border-radius: var(--radius-2xl);
      padding: 32px 26px;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 18px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), var(--card-shadow-hover);
    }

    .auth-icon {
      width: 54px;
      height: 54px;
      border-radius: 14px;
      background: linear-gradient(180deg, #389BFF 0%, #0071E3 58%, #0051B8 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      box-shadow: 0 6px 18px rgba(0, 113, 227, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.4);
    }

    .auth-input-group {
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .auth-input {
      width: 100%;
      height: 44px;
      padding: 0 16px;
      border-radius: var(--radius-md);
      background: var(--fill-subtle);
      border: 1px solid var(--card-border);
      color: var(--text-main);
      font-size: 16px;
      font-family: var(--font);
      text-align: center;
      outline: none;
      transition: border-color 0.18s var(--ease-apple), box-shadow 0.18s var(--ease-apple);
      letter-spacing: 2px;
      -webkit-appearance: none;
      appearance: none;
    }

    .auth-input:focus {
      border-color: var(--accent-border);
      box-shadow: 0 0 0 3px var(--accent-ring);
      background: var(--card-bg);
    }

    .shake {
      animation: shake 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
    }

    .auth-sec-note {
      font-size: 11.5px;
      color: var(--text-subtle);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      margin-top: 2px;
    }

    .sec-status-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: var(--radius-md);
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--text-secondary);
      margin-bottom: 14px;
      flex-wrap: wrap;
    }

    .sec-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 500;
      padding: 2px 8px;
      border-radius: 9999px;
      background: var(--accent-soft);
      color: var(--accent-hover);
      border: 1px solid var(--accent-border);
      white-space: nowrap;
    }

    .sec-pill.warn {
      background: rgba(255, 159, 10, 0.12);
      color: #D97706;
      border-color: rgba(255, 159, 10, 0.28);
    }

    [data-theme="dark"] .sec-pill.warn {
      color: #FF9F0A;
    }

    .sec-section-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin: 12px 0 8px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-muted);
    }

    .session-list {
      display: flex;
      flex-direction: column;
      gap: 7px;
      max-height: 210px;
      overflow-y: auto;
      margin-bottom: 10px;
    }

    .session-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 11px;
      border-radius: var(--radius-md);
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      min-width: 0;
    }

    .session-info {
      min-width: 0;
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .session-name {
      font-size: 13px;
      font-weight: 500;
      color: var(--text-main);
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }

    .session-name-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .session-meta {
      font-size: 11.5px;
      color: var(--text-subtle);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .pw-form-box {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: var(--radius-md);
      background: var(--surface-subtle);
      border: 1px solid var(--border);
    }

    .pw-check-row {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;
      color: var(--text-secondary);
      cursor: pointer;
    }

    @keyframes shake {
      10%, 90% { transform: translate3d(-1px, 0, 0); }
      20%, 80% { transform: translate3d(2px, 0, 0); }
      30%, 50%, 70% { transform: translate3d(-4px, 0, 0); }
      40%, 60% { transform: translate3d(4px, 0, 0); }
    }

    /* ========= Dynamic HUD Toast ========= */
    .toast-container {
      position: fixed;
      top: calc(var(--safe-top) + 14px);
      left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      pointer-events: none;
      width: max-content;
      max-width: calc(100vw - 28px);
    }

    .toast {
      padding: 8px 15px;
      border-radius: 9999px;
      font-size: 13px;
      font-weight: 500;
      color: var(--text-main);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: var(--chrome-bg);
      backdrop-filter: blur(24px) saturate(180%);
      -webkit-backdrop-filter: blur(24px) saturate(180%);
      border: 1px solid var(--chrome-border);
      box-shadow: var(--card-inset), 0 10px 26px rgba(0, 0, 0, 0.18);
      animation: toastIn 0.26s var(--ease-apple);
      pointer-events: auto;
      max-width: 100%;
    }

    .toast-text {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    @keyframes toastIn {
      from { opacity: 0; transform: translateY(-12px) scale(0.95); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .toast.hide {
      opacity: 0;
      transform: translateY(-8px) scale(0.96);
      transition: all 0.18s var(--ease-apple);
    }

    /* ========= Empty State ========= */
    .empty-state {
      width: 100%;
      padding: 48px 20px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      color: var(--text-muted);
      border-radius: var(--radius-xl);
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      box-shadow: var(--card-inset), var(--card-shadow);
    }

    .empty-icon {
      width: 42px;
      height: 42px;
      color: var(--text-subtle);
      opacity: 0.65;
      margin-bottom: 4px;
    }

    /* ========= Mobile & Standalone PWA Optimizations (< 768px) ========= */
    @media (max-width: 767px) {
      .app-container {
        padding-top: calc(var(--safe-top) + 10px);
        padding-left: calc(14px + var(--safe-left));
        padding-right: calc(14px + var(--safe-right));
        padding-bottom: 28px;
        gap: 12px;
      }

      header.top-bar {
        top: calc(var(--safe-top) + 6px);
        height: 52px;
        padding: 0 10px 0 12px;
        border-radius: var(--radius-lg);
      }

      .brand {
        gap: 9px;
      }

      .brand-icon {
        width: 32px;
        height: 32px;
        border-radius: 8px;
      }

      .brand-title h1 {
        font-size: 14.5px;
      }

      .header-actions {
        gap: 4px;
      }

      .btn-header-icon {
        width: 34px;
        height: 34px;
        border-radius: 9px;
      }

      /* Compact idle composer on mobile so clip #1 is visible above the fold */
      .composer-card {
        padding: 13px 14px;
        border-radius: var(--radius-lg);
        gap: 8px;
      }

      .composer-input {
        min-height: 70px;
        font-size: 16px; /* Prevents iOS Safari / WebView auto-zoom */
        transition: min-height 0.2s var(--ease-apple);
      }

      .composer-input:focus,
      .composer-input.has-content {
        min-height: 118px;
      }

      .shortcut-hint {
        display: none;
      }

      .composer-btns {
        gap: 6px;
      }

      .composer-btns .btn {
        height: 36px;
        flex: 1;
        padding: 0 8px;
        font-size: 13px;
        border-radius: 10px;
      }

      .composer-btns #btnSend {
        flex: 1.25;
        margin-left: 0;
      }

      /* Mobile two-tier clean toolbar: Filter + Select on row 1, Search on row 2 */
      .controls-bar {
        flex-wrap: wrap;
        gap: 8px;
      }

      .segmented-control {
        flex: 1 1 auto;
        min-width: 0;
      }

      .seg-btn {
        flex: 1;
        min-width: 0;
        justify-content: center;
        padding: 0 6px;
        height: 32px;
        font-size: 12px;
      }

      .btn-select-mode {
        height: 38px;
        padding: 0 11px;
        font-size: 12.5px;
      }

      .search-box {
        order: 3;
        flex: 1 1 100%;
        height: 40px;
      }

      .search-input {
        height: 40px;
        font-size: 16px; /* Prevents iOS auto-zoom */
      }

      /* Mobile cards: generous touch targets, crisp solid surfaces */
      .msg-card {
        padding: 13px 14px;
        border-radius: var(--radius-lg);
      }

      .msg-content.clamped {
        -webkit-line-clamp: 6;
        line-clamp: 6;
      }

      .btn-card-copy {
        height: 32px;
        padding: 0 11px;
      }

      .btn-card-icon {
        width: 32px;
        height: 32px;
      }

      .msg-image-wrap,
      .msg-image-img {
        height: 190px;
        max-height: 190px;
      }

      /* Native iOS Bottom Sheet feel for modals on mobile */
      .modal-overlay {
        align-items: flex-end;
        padding: 0;
      }

      .modal-card {
        max-width: 100%;
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
        border-bottom: none;
        padding: 16px 18px calc(20px + var(--safe-bottom));
        animation: sheetSlideUp 0.28s var(--ease-apple);
      }

      .sheet-grabber {
        display: block;
      }

      @keyframes sheetSlideUp {
        from { transform: translateY(100%); }
        to { transform: translateY(0); }
      }

      .selection-bar {
        bottom: calc(14px + var(--safe-bottom));
        width: calc(100% - 24px);
        padding: 10px 12px;
      }

      .selection-actions .btn {
        height: 34px;
        padding: 0 10px;
        font-size: 12px;
      }
    }

    @media (max-width: 420px) {
      #statusText {
        display: none;
      }
      .seg-count {
        display: none;
      }
      .msg-tag {
        max-width: 112px;
      }
    }

    /* ========= Accessibility: Reduced Motion & Reduced Transparency ========= */
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.1s !important;
      }
    }

    @media (prefers-reduced-transparency: reduce) {
      header.top-bar, .selection-bar, .toast, .ptr-indicator, .download-dock, .global-drop-overlay {
        background: var(--card-bg) !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
    }

    /* ========= v5.0: Resumable Upload Controls, Download Dock & Global Drop ========= */
    .dock-text-btn {
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-family: inherit;
      font-size: 12px;
      font-weight: 500;
      padding: 3px 7px;
      border-radius: 7px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: all 0.15s var(--ease-apple);
      white-space: nowrap;
    }
    .dock-text-btn:hover {
      color: var(--text-main);
      background: var(--fill-subtle);
    }

    /* Resumable Upload Controls inside Pending Queue */
    .pending-resume-tag {
      display: inline-flex;
      align-items: center;
      padding: 1px 6px;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent-hover);
      font-size: 10.5px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      margin-left: 4px;
      vertical-align: middle;
    }
    .pending-row-controls {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .pending-ctrl-btn {
      height: 24px;
      padding: 0 8px;
      border-radius: 7px;
      border: 1px solid var(--btn-border);
      background: var(--btn-bg);
      color: var(--text-main);
      font-family: inherit;
      font-size: 11px;
      font-weight: 500;
      cursor: pointer;
      white-space: nowrap;
      transition: background-color 0.14s var(--ease-apple), transform 0.1s var(--ease-apple);
    }
    .pending-ctrl-btn:hover { background: var(--btn-bg-hover); }
    .pending-ctrl-btn:active { transform: scale(0.97); }
    .pending-ctrl-btn.danger { color: var(--danger); }
    .upload-progress-fill.is-paused,
    .pending-tile-bar-fill.is-paused { background: var(--status-orange); }

    /* Progressive Batch Render Bar */
    .render-batch-bar {
      display: none;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 10px 14px;
      margin-top: 8px;
      font-size: 12px;
      color: var(--text-subtle);
      font-variant-numeric: tabular-nums;
    }
    .render-batch-bar.visible { display: flex; }

    /* Global Full-Window Drag & Drop Overlay */
    .global-drop-overlay {
      position: fixed;
      inset: 0;
      z-index: 220;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(9, 9, 11, 0.34);
      backdrop-filter: blur(12px) saturate(160%);
      -webkit-backdrop-filter: blur(12px) saturate(160%);
      opacity: 0;
      pointer-events: none;
      transition: opacity 0.18s var(--ease-apple);
    }
    .global-drop-overlay.active {
      opacity: 1;
      pointer-events: auto;
    }
    .global-drop-card {
      width: 100%;
      max-width: 440px;
      padding: 34px 24px;
      border-radius: 22px;
      background: var(--card-bg);
      border: 2px dashed var(--accent);
      box-shadow: var(--card-inset), 0 20px 56px rgba(0, 0, 0, 0.24);
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
    }
    .global-drop-icon {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: var(--accent-soft);
      color: var(--accent-hover);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .global-drop-title {
      font-size: 16px;
      font-weight: 600;
      color: var(--text-main);
    }
    .global-drop-sub {
      font-size: 12.5px;
      color: var(--text-muted);
      line-height: 1.5;
    }

    /* Floating Resumable Download Dock */
    .download-dock {
      position: fixed;
      right: 18px;
      bottom: calc(18px + var(--safe-bottom));
      width: 344px;
      max-width: calc(100vw - 24px);
      z-index: 165;
      display: none;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: 16px;
      background: var(--chrome-bg);
      backdrop-filter: blur(22px) saturate(180%);
      -webkit-backdrop-filter: blur(22px) saturate(180%);
      border: 1px solid var(--chrome-border);
      box-shadow: var(--card-inset), 0 12px 32px rgba(0, 0, 0, 0.16);
      min-width: 0;
    }
    .download-dock.visible { display: flex; }
    body.select-bar-open .download-dock { bottom: calc(74px + var(--safe-bottom)); }
    .download-dock.collapsed .dl-dock-list { display: none; }
    .dl-dock-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }
    .dl-dock-title {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: 12.5px;
      font-weight: 600;
      color: var(--text-main);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .dl-dock-actions {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .dl-dock-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-height: 290px;
      overflow-y: auto;
      min-width: 0;
    }
    .dl-task {
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding: 9px 10px;
      border-radius: 11px;
      background: var(--card-bg);
      border: 1px solid var(--card-border);
      min-width: 0;
    }
    .dl-task-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-width: 0;
    }
    .dl-task-name {
      font-size: 12.5px;
      font-weight: 500;
      color: var(--text-main);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
      flex: 1;
    }
    .dl-task-pct {
      font-size: 11.5px;
      font-weight: 600;
      color: var(--text-main);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .dl-task-bar {
      width: 100%;
      height: 5px;
      border-radius: 999px;
      background: var(--separator);
      overflow: hidden;
    }
    .dl-task-fill {
      height: 100%;
      width: 0%;
      border-radius: 999px;
      background: var(--accent);
      transition: width 0.14s var(--ease-apple), background-color 0.2s var(--ease-apple);
    }
    .dl-task-fill.is-paused { background: var(--status-orange); }
    .dl-task-fill.is-done { background: var(--status-green); }
    .dl-task-fill.is-error { background: var(--status-red); }
    .dl-task-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      font-size: 11px;
      color: var(--text-muted);
      font-variant-numeric: tabular-nums;
      min-width: 0;
    }
    .dl-task-stats {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      min-width: 0;
      flex: 1;
    }
    .dl-task-btns {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .dl-mini-btn {
      height: 22px;
      padding: 0 7px;
      border-radius: 6px;
      border: 1px solid var(--btn-border);
      background: var(--btn-bg);
      color: var(--text-main);
      font-family: inherit;
      font-size: 11px;
      font-weight: 500;
      text-decoration: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      white-space: nowrap;
    }
    .dl-mini-btn:hover { background: var(--btn-bg-hover); }

    @media (max-width: 767px) {
      .download-dock {
        left: 12px;
        right: 12px;
        width: auto;
        max-width: none;
        bottom: calc(12px + var(--safe-bottom));
      }
      .shortcut-extra { display: none; }
    }
  </style>
  <script>
    (function () {
      var pref = localStorage.getItem('sg_theme') || 'auto';
      var dark = pref === 'dark' || (pref === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      var meta = document.getElementById('metaThemeColor');
      if (meta) meta.setAttribute('content', dark ? '#09090B' : '#F5F5F7');
    })();
  </script>
</head>
<body>
  <div class="safe-top-scrim" aria-hidden="true"></div>

  <!-- Standalone Pull-to-Refresh Indicator -->
  <div class="ptr-indicator" id="ptrIndicator" aria-hidden="true">
    <svg class="ptr-spinner" id="ptrSpinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
    </svg>
    <span id="ptrText">下拉同步</span>
  </div>

  <!-- Toast HUD -->
  <div class="toast-container" id="toastContainer" role="status" aria-live="polite"></div>

  <!-- Fullscreen Image Lightbox -->
  <div class="lightbox-overlay" id="imageLightbox" role="dialog" aria-modal="true" aria-label="图片大图预览">
    <button class="lightbox-close-btn" id="btnCloseLightbox" aria-label="关闭预览" title="关闭 (Esc)">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"/>
        <line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </button>
    <div class="lightbox-container" id="lightboxContainer">
      <img src="" alt="大图预览" class="lightbox-img" id="lightboxImg">
      <div class="lightbox-toolbar">
        <button class="btn btn-primary" id="btnLightboxCopy">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          <span id="lightboxCopyText">复制图片</span>
        </button>
        <button class="btn" id="btnLightboxShare" style="display: none;">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
            <polyline points="16 6 12 2 8 6"/>
            <line x1="12" y1="2" x2="12" y2="15"/>
          </svg>
          分享
        </button>
        <button class="btn" id="btnLightboxDownload">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          保存原图
        </button>
      </div>
    </div>
  </div>

  <!-- Auth Lock Screen -->
  <div class="auth-overlay" id="authScreen" style="display: none;">
    <div class="auth-card">
      <div class="auth-icon" aria-hidden="true">
        <svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
          <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
        </svg>
      </div>
      <div>
        <h2 style="font-size: 19px; font-weight: 600; color: var(--text-main); margin-bottom: 4px; letter-spacing: -0.02em;">CF-TextRelay</h2>
        <p style="font-size: 13px; color: var(--text-muted);">输入访问密码解锁跨端中转站</p>
      </div>
      <div class="auth-input-group">
        <input type="password" id="authInput" class="auth-input" placeholder="访问密码" autocomplete="current-password" aria-label="访问密码">
        <button id="authBtn" class="btn btn-primary" style="height: 42px; border-radius: var(--radius-md); font-size: 14px;">
          解锁进入
        </button>
        <div class="auth-sec-note">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
          <span>HttpOnly 会话隔离 · 防爆破锁定</span>
        </div>
      </div>
    </div>
  </div>

  <!-- Main Workspace -->
  <div class="app-container" id="appMain" style="display: none;">
    <!-- Sticky Header -->
    <header class="top-bar">
      <div class="brand">
        <div class="brand-icon" aria-hidden="true">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
            <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
            <path d="m9 14 2 2 4-4"/>
          </svg>
        </div>
        <div class="brand-title">
          <h1>CF-TextRelay</h1>
          <div class="brand-status">
            <span class="status-dot" id="statusDot"></span>
            <span id="statusText">多端同步已就绪</span>
            <span id="msgCountBadge" class="badge-capsule">0 条</span>
          </div>
        </div>
      </div>

      <div class="header-actions">
        <button class="btn btn-header-icon install-highlight" id="btnInstallApp" style="display: none;" title="添加到主屏幕 / 安装应用" aria-label="添加到主屏幕">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <rect x="5" y="2" width="14" height="20" rx="2.5"/>
            <path d="M12 18h.01"/>
          </svg>
        </button>
        <button class="btn btn-header-icon" id="btnTheme" title="切换外观：跟随系统 / 浅色 / 深色" aria-label="切换外观主题">
          <svg id="themeIcon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"></svg>
        </button>
        <button class="btn btn-header-icon" id="btnRefresh" title="立即同步" aria-label="立即同步">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
            <path d="M3 3v5h5"/>
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/>
            <path d="M16 16h5v5"/>
          </svg>
        </button>
        <button class="btn btn-header-icon" id="btnSharesManager" title="外链分享索引管理" aria-label="外链分享索引管理">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
          </svg>
          <span class="header-dot" id="sharesHeaderDot"></span>
        </button>
        <button class="btn btn-header-icon" id="btnTimeDeleteModal" title="按时段清理" aria-label="按时段清理记录">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="9"/>
            <polyline points="12 7 12 12 15.5 14"/>
          </svg>
        </button>
        <button class="btn btn-header-icon" id="btnLogout" title="安全中心与设备会话" aria-label="安全中心与设备会话">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
          </svg>
        </button>
      </div>
    </header>

    <!-- Mobile Composer Slot (Above toolbar on < 768px) -->
    <div id="mobileComposerSlot">
      <div class="composer-column" id="composerSection">
        <div class="composer-card" id="composerCard">
          <!-- Pending Multi-Select Auto-Separated Queue -->
          <div id="pendingQueueWrap" class="pending-queue-wrap">
            <div class="pending-queue-head">
              <span id="pendingQueueSummary" class="pending-queue-summary">待发送</span>
              <button type="button" class="pending-queue-clear" id="btnClearPendingQueue">清空全部</button>
            </div>
            <div id="pendingImagesGroup" class="pending-group" style="display: none;">
              <div class="pending-group-label" id="pendingImagesLabel">图片</div>
              <div id="pendingImagesStrip" class="pending-img-strip"></div>
            </div>
            <div id="pendingFilesGroup" class="pending-group" style="display: none;">
              <div class="pending-group-label" id="pendingFilesLabel">文件</div>
              <div id="pendingFilesList" class="pending-file-list"></div>
            </div>
          </div>

          <textarea id="composerInput" class="composer-input" placeholder="输入或粘贴文本，支持多选图片/文件自动分开流转..." aria-label="输入要流转的文本"></textarea>

          <div class="composer-meta-row">
            <span id="charCount" class="tabular">0 字符</span>
            <span class="shortcut-hint">
              <span class="kbd">Ctrl</span>+<span class="kbd">Enter</span> 发送<span class="shortcut-extra"> · <span class="kbd">Ctrl</span>+<span class="kbd">Shift</span>+<span class="kbd">V</span> 速发</span>
            </span>
          </div>

          <div class="composer-footer">
            <div class="composer-btns">
              <input type="file" id="fileUploadInput" accept="*/*" multiple style="display: none;">
              <input type="file" id="imageUploadInput" accept="image/*" multiple style="display: none;">

              <button class="btn" id="btnUploadImage" title="多选图片 (支持拍照或相册批量选图，发送时自动分开)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                  <circle cx="8.5" cy="8.5" r="1.5"/>
                  <polyline points="21 15 16 10 5 21"/>
                </svg>
                图片
              </button>

              <button class="btn" id="btnUploadTxt" title="多选任意文件 (图片与文档自动识别分开，单文件 ≤ ${maxUploadMb}MB)">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                  <polyline points="14 2 14 8 20 8"/>
                </svg>
                文件
              </button>

              <button class="btn" id="btnPasteClipboard" title="读取剪贴板文本或图片">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>
                  <rect x="8" y="2" width="8" height="4" rx="1" ry="1"/>
                </svg>
                粘贴
              </button>

              <button class="btn btn-primary" id="btnSend">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
                <span id="btnSendLabel">发送</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Unified Workbench Controls Bar -->
    <div class="controls-bar">
      <div class="segmented-control" role="tablist" aria-label="内容类型筛选">
        <button class="seg-btn active" data-filter="all" role="tab" aria-selected="true">
          <span>全部</span>
          <span class="seg-count" id="countAll">0</span>
        </button>
        <button class="seg-btn" data-filter="starred" role="tab" aria-selected="false">
          <span>收藏</span>
          <span class="seg-count" id="countStarred">0</span>
        </button>
        <button class="seg-btn" data-filter="text" role="tab" aria-selected="false">
          <span>文本</span>
          <span class="seg-count" id="countText">0</span>
        </button>
        <button class="seg-btn" data-filter="image" role="tab" aria-selected="false">
          <span>图片</span>
          <span class="seg-count" id="countImage">0</span>
        </button>
        <button class="seg-btn" data-filter="file" role="tab" aria-selected="false">
          <span>文件</span>
          <span class="seg-count" id="countFile">0</span>
        </button>
      </div>

      <div class="search-box">
        <svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="11" cy="11" r="8"/>
          <line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input type="text" id="searchInput" class="search-input" placeholder="搜索文本、链接或文件名..." aria-label="搜索记录">
        <button class="search-clear" id="btnSearchClear" aria-label="清空搜索" title="清空搜索">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
            <line x1="18" y1="6" x2="6" y2="18"/>
            <line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
        </button>
      </div>

      <button class="btn btn-select-mode" id="btnToggleSelectMode">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2.5"/>
          <path d="m9 12 2 2 4-4"/>
        </svg>
        <span id="selectModeText">多选</span>
      </button>
    </div>

    <!-- Masonry Feed (Desktop Col 0 hosts Composer at top; Col 1 hosts Newest #1 at y=0) -->
    <div class="stream-feed" id="streamFeed">
      <div class="masonry-col" data-col="0">
        <div id="desktopComposerSlot"></div>
        <div class="col-cards"></div>
      </div>
      <div class="masonry-col" data-col="1">
        <div class="col-cards"></div>
      </div>
      <div class="masonry-col" data-col="2">
        <div class="col-cards"></div>
      </div>
    </div>

    <div class="render-batch-bar" id="renderBatchSentinel">
      <span id="renderBatchInfo"></span>
      <button type="button" class="btn" id="btnRenderNextBatch" style="height: 30px; padding: 0 11px; font-size: 12px;">显示更多</button>
    </div>

    <div class="load-more-bar" id="loadMoreBar">
      <span class="load-more-info" id="loadMoreInfo">已加载 0 / 0 条</span>
      <button type="button" class="btn" id="btnLoadMore">加载更多 (+500)</button>
      <button type="button" class="btn" id="btnLoadAll">加载全部</button>
    </div>
  </div>

  <!-- Floating Batch Selection Bar -->
  <div class="selection-bar" id="selectionBar">
    <label class="selection-count" style="cursor: pointer;">
      <input type="checkbox" id="selectAllCheckbox" class="msg-checkbox">
      <span id="selectedCountText">已选 0 项</span>
    </label>
    <div class="selection-actions">
      <button class="btn" id="btnBatchExportTxt" title="合并导出为 TXT">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        导出
      </button>
      <button class="btn" id="btnCancelSelection">完成</button>
      <button class="btn btn-danger" id="btnBatchDelete">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
        </svg>
        删除
      </button>
    </div>
  </div>

  <!-- Time-based Deletion Sheet / Modal -->
  <div class="modal-overlay" id="timeDeleteModal" role="dialog" aria-modal="true" aria-labelledby="timeModalTitle">
    <div class="modal-card">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="timeModalTitle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--danger)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9"/>
          <polyline points="12 7 12 12 15.5 14"/>
        </svg>
        按时段批量清理
      </div>
      <p class="modal-desc">
        清理指定时段内的未置顶且未收藏记录及关联 R2 图片/文件（已置顶和已收藏的常用记录将自动保留）。
      </p>

      <div class="modal-options-list">
        <button class="time-option-btn" data-range="1h">
          <span>清理最近 <strong>1 小时</strong> 内记录</span>
          <span class="badge-danger">1 小时</span>
        </button>
        <button class="time-option-btn" data-range="1d">
          <span>清理最近 <strong>24 小时</strong> 内记录</span>
          <span class="badge-danger">1 天</span>
        </button>
        <button class="time-option-btn" data-range="1w">
          <span>清理最近 <strong>7 天</strong> 内记录</span>
          <span class="badge-danger">1 周</span>
        </button>
        <button class="time-option-btn" data-range="1y">
          <span>清理最近 <strong>1 年</strong> 内记录</span>
          <span class="badge-danger">1 年</span>
        </button>
        <button class="time-option-btn" data-range="all" style="border-color: var(--danger-border); background: var(--danger-soft);">
          <span style="color: var(--danger); font-weight: 600;">清空全部未置顶且未收藏记录</span>
          <span class="badge-danger">清空</span>
        </button>
      </div>

      <div class="modal-footer-btns">
        <button class="btn" id="btnCloseTimeModal">取消</button>
      </div>
    </div>
  </div>

  <!-- Custom Apple Confirmation Sheet / Dialog (Zero native confirm/alert) -->
  <div class="modal-overlay" id="confirmModal" role="dialog" aria-modal="true" aria-labelledby="confirmModalTitle">
    <div class="modal-card" style="max-width: 380px;">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="confirmModalTitle">确认操作</div>
      <p class="modal-desc" id="confirmModalDesc"></p>
      <div class="modal-footer-btns">
        <button class="btn" id="btnConfirmCancel">取消</button>
        <button class="btn btn-danger" id="btnConfirmOk">确认删除</button>
      </div>
    </div>
  </div>

  <!-- iOS Home Screen PWA Install Guide Sheet -->
  <div class="modal-overlay" id="iosInstallModal" role="dialog" aria-modal="true" aria-labelledby="iosInstallTitle">
    <div class="modal-card">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="iosInstallTitle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="5" y="2" width="14" height="20" rx="2.5"/>
          <path d="M12 18h.01"/>
        </svg>
        安装为桌面独立应用
      </div>
      <p class="modal-desc">
        添加到主屏幕后可获得无地址栏全屏原生体验、离线秒开与独立图标。
      </p>
      <div class="install-steps">
        <div class="install-step">
          <span class="step-num">1</span>
          <span>点击浏览器底部工具栏的 <strong>分享</strong> 图标</span>
        </div>
        <div class="install-step">
          <span class="step-num">2</span>
          <span>在菜单中向上滑动，点击 <strong>添加到主屏幕</strong></span>
        </div>
        <div class="install-step">
          <span class="step-num">3</span>
          <span>点击右上角 <strong>添加</strong>，即可从桌面一键秒开</span>
        </div>
      </div>
      <div class="modal-footer-btns">
        <button class="btn btn-primary" id="btnCloseIosInstall">知道了</button>
      </div>
    </div>
  </div>

  <!-- Create / Manage Single-Item External Share Sheet -->
  <div class="modal-overlay" id="shareCreateModal" role="dialog" aria-modal="true" aria-labelledby="shareCreateTitle">
    <div class="modal-card" style="max-width: 460px;">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="shareCreateTitle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
        生成安全外链分享
      </div>
      <p class="modal-desc" id="shareTargetDesc">
        通过访客分享域 ${shareDomainText} 分发 128-bit 高熵随机链接，不暴露后台管理接口与其它记录。
      </p>

      <!-- Existing active shares for this item -->
      <div class="share-section" id="existingItemSharesWrap" style="display: none;">
        <div class="share-label"><span>当前生效的外链</span></div>
        <div class="share-list" id="existingItemSharesList" style="max-height: 140px;"></div>
      </div>

      <!-- Newly created link callout -->
      <div class="share-result-box" id="shareResultBox">
        <div class="share-label" style="color: var(--accent-hover);">
          <span>链接已生成并自动复制</span>
        </div>
        <div class="share-result-url" id="shareResultUrl"></div>
        <div style="display: flex; gap: 8px;">
          <button type="button" class="btn" id="btnCopyShareResult" style="height: 32px; font-size: 12px;">复制链接</button>
          <a class="btn" id="btnOpenShareResult" href="#" target="_blank" rel="noopener noreferrer" style="height: 32px; font-size: 12px; text-decoration: none;">打开预览</a>
        </div>
      </div>

      <div class="share-section">
        <div class="share-label"><span>有效期</span></div>
        <div class="share-pills" id="shareExpiryPills">
          <button type="button" class="share-pill-btn" data-val="1h">1 小时</button>
          <button type="button" class="share-pill-btn active" data-val="24h">24 小时</button>
          <button type="button" class="share-pill-btn" data-val="7d">7 天</button>
          <button type="button" class="share-pill-btn" data-val="30d">30 天</button>
          <button type="button" class="share-pill-btn" data-val="never">永久</button>
        </div>
      </div>

      <div class="share-section">
        <div class="share-label"><span>最大下载次数</span></div>
        <div class="share-pills" id="shareLimitPills">
          <button type="button" class="share-pill-btn active" data-val="0">不限</button>
          <button type="button" class="share-pill-btn" data-val="1">1 次 (阅后即焚)</button>
          <button type="button" class="share-pill-btn" data-val="5">5 次</button>
          <button type="button" class="share-pill-btn" data-val="20">20 次</button>
        </div>
      </div>

      <div class="share-section" id="shareTextOptsWrap" style="display: none;">
        <div class="share-label"><span>TXT 导出文件名与通用编码</span></div>
        <input type="text" id="shareTitleInput" class="share-input" placeholder="留空自动命名（如 note-20261128.txt）">
        <div class="share-pills" id="shareEncodingPills">
          <button type="button" class="share-pill-btn active" data-val="utf8-bom">UTF-8 BOM (跨端通用防乱码)</button>
          <button type="button" class="share-pill-btn" data-val="utf8">UTF-8 无 BOM (代码/脚本)</button>
        </div>
      </div>

      <div class="share-section">
        <div class="share-label"><span>访问提取码（可选）</span></div>
        <div class="share-input-row">
          <input type="text" id="sharePasscodeInput" class="share-input" placeholder="留空则凭链接直接访问" autocomplete="off">
          <button type="button" class="btn" id="btnGenPasscode" style="height: 38px; padding: 0 11px;">随机码</button>
        </div>
      </div>

      <div class="modal-footer-btns">
        <button type="button" class="btn" id="btnCloseShareCreate">关闭</button>
        <button type="button" class="btn btn-primary" id="btnSubmitShareCreate">生成分享链接</button>
      </div>
    </div>
  </div>

  <!-- Global Active Share Index Manager Modal -->
  <div class="modal-overlay" id="sharesManagerModal" role="dialog" aria-modal="true" aria-labelledby="sharesManagerTitle">
    <div class="modal-card" style="max-width: 500px;">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="sharesManagerTitle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
        外链分享索引管理
      </div>
      <p class="modal-desc">所有对外链接均通过访客只读域 ${shareDomainText} 分发，可随时一键复制或立即吊销。</p>
      <div class="share-list" id="globalSharesList"></div>
      <div class="modal-footer-btns" style="justify-content: space-between;">
        <button type="button" class="btn btn-danger" id="btnRevokeAllShares" style="display: none;">全部撤销</button>
        <button type="button" class="btn" id="btnCloseSharesManager" style="margin-left: auto;">关闭</button>
      </div>
    </div>
  </div>

  <!-- Security & Device Sessions Modal (Auth v2) -->
  <div class="modal-overlay" id="securityModal" role="dialog" aria-modal="true" aria-labelledby="securityModalTitle">
    <div class="modal-card" style="max-width: 480px;">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="securityModalTitle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
        </svg>
        安全中心与设备会话
      </div>

      <div class="sec-status-banner">
        <span style="display:inline-flex;align-items:center;gap:6px;">
          <span class="status-dot" style="background: var(--success);"></span>
          <span>HttpOnly 隔离会话</span>
        </span>
        <span class="sec-pill" id="secPasswordStatusPill">检测中...</span>
      </div>

      <div class="sec-section-head">
        <span>已登录设备</span>
        <button type="button" class="btn" id="btnRevokeOtherSessions" style="height: 26px; padding: 0 9px; font-size: 11.5px; display: none;">下线其他设备</button>
      </div>
      <div class="session-list" id="activeSessionsList"></div>

      <div class="sec-section-head" style="margin-top: 14px;">
        <span>修改访问密码 (PBKDF2-SHA256)</span>
      </div>
      <div class="pw-form-box">
        <input type="password" id="pwCurrentInput" class="share-input" placeholder="当前访问密码" autocomplete="current-password">
        <input type="password" id="pwNewInput" class="share-input" placeholder="新密码（至少 8 位）" autocomplete="new-password">
        <input type="password" id="pwConfirmInput" class="share-input" placeholder="再次确认新密码" autocomplete="new-password">
        <label class="pw-check-row">
          <input type="checkbox" id="pwRevokeOthersCheck" class="msg-checkbox" checked>
          <span>修改后强制下线其他所有设备</span>
        </label>
        <div style="display: flex; justify-content: flex-end; margin-top: 2px;">
          <button type="button" class="btn btn-primary" id="btnSubmitPasswordChange" style="height: 34px; font-size: 13px;">保存新密码</button>
        </div>
      </div>

      <div class="modal-footer-btns" style="justify-content: space-between; margin-top: 16px;">
        <button type="button" class="btn btn-danger" id="btnConfirmLogoutNow">锁定退出本设备</button>
        <button type="button" class="btn" id="btnCloseSecurityModal">关闭</button>
      </div>
    </div>
  </div>

  <!-- Partial / Selective Copy Modal -->
  <div class="modal-overlay" id="partialCopyModal" role="dialog" aria-modal="true" aria-labelledby="partialCopyTitle">
    <div class="modal-card" style="max-width: 540px;">
      <div class="sheet-grabber" aria-hidden="true"></div>
      <div class="modal-title" id="partialCopyTitle" style="justify-content: space-between;">
        <span style="display: inline-flex; align-items: center; gap: 8px;">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/>
            <path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/>
            <path d="M9 3h1"/><path d="M9 21h1"/><path d="M14 3h1"/><path d="M14 21h1"/>
            <path d="M3 9v1"/><path d="M21 9v1"/><path d="M3 14v1"/><path d="M21 14v1"/>
            <rect x="7" y="7" width="10" height="10" rx="1"/>
          </svg>
          <span>部分复制</span>
          <span id="pcTotalChars" style="font-size: 12px; font-weight: 500; color: var(--text-muted); font-variant-numeric: tabular-nums;"></span>
        </span>
        <button type="button" class="btn-card-icon" id="btnClosePartialCopy" title="关闭" aria-label="关闭">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>
      </div>

      <div class="pc-seg" id="pcSegBar">
        <button type="button" class="pc-seg-btn active" data-mode="free">自由划选</button>
        <button type="button" class="pc-seg-btn" data-mode="lines" id="pcTabLines">按行</button>
        <button type="button" class="pc-seg-btn" data-mode="tokens" id="pcTabTokens">分词</button>
      </div>

      <p class="pc-hint" id="pcHintText">用鼠标或手指划选所需片段，然后点下方按钮一键复制。</p>

      <div class="pc-body-box" id="pcFreeWrap">
        <textarea id="pcFreeTextarea" class="pc-free-textarea" readonly spellcheck="false"></textarea>
      </div>
      <div class="pc-body-box" id="pcLinesWrap" style="display: none;">
        <div class="pc-lines-list" id="pcLinesList"></div>
      </div>
      <div class="pc-body-box" id="pcTokensWrap" style="display: none;">
        <div class="pc-tokens-wrap" id="pcTokensList"></div>
      </div>

      <div class="pc-preview" id="pcPreviewBox">
        <div class="pc-preview-label">将复制内容预览</div>
        <div class="pc-preview-text" id="pcPreviewText"></div>
      </div>

      <div class="modal-footer-btns" style="gap: 8px;">
        <button type="button" class="btn" id="btnPcClear" disabled>清空</button>
        <button type="button" class="btn" id="btnPcCopyAll">全文</button>
        <button type="button" class="btn btn-primary" id="btnPcCopySelected" style="flex: 1;" disabled>请划选所需文字</button>
      </div>
    </div>
  </div>

  <!-- Floating Resumable Download Dock -->
  <aside class="download-dock" id="downloadDock" aria-label="下载任务管理器">
    <div class="dl-dock-head">
      <div class="dl-dock-title">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="7 10 12 15 17 10"/>
          <line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        <span id="dlDockSummary">下载任务</span>
      </div>
      <div class="dl-dock-actions">
        <button type="button" class="dock-text-btn" id="btnDlClearDone">清已完成</button>
        <button type="button" class="dock-text-btn" id="btnDlDockCollapse">收起</button>
      </div>
    </div>
    <div class="dl-dock-list" id="downloadDockList"></div>
  </aside>

  <!-- Global Full-Window Drag & Drop Overlay -->
  <div class="global-drop-overlay" id="globalDropOverlay" aria-hidden="true">
    <div class="global-drop-card">
      <div class="global-drop-icon">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
          <polyline points="17 8 12 3 7 8"/>
          <line x1="12" y1="3" x2="12" y2="15"/>
        </svg>
      </div>
      <div class="global-drop-title">松开即可加入上传队列</div>
      <div class="global-drop-sub">支持多图/多文件自动分类 · 超过 8 MB 自动分片并支持断点续传（单文件 ≤ ${maxUploadMb} MB）</div>
    </div>
  </div>

  <script>
    const SNAPSHOT_KEY = 'sg_messages_cache_v3';
    const THEME_KEY = 'sg_theme';
    // Purge legacy plaintext password storage from Auth v1
    try { localStorage.removeItem('sg_auth_token'); } catch (_) {}

    const STATE = {
      authenticated: false,
      currentSession: null,
      passwordHashed: false,
      lastEtag: '',
      messages: [],
      loadedLimit: 1000,
      totalCount: 0,
      typeCounts: null,
      hasMore: false,
      loadingMore: false,
      lastActivityAt: Date.now(),
      lastSilentSyncAt: 0,
      trayHidden: false,
      shareDomain: ${JSON.stringify(safeShareDomain)},
      activeSharesTotal: 0,
      currentShareMessageId: null,
      shareFormExpiry: '24h',
      shareFormLimit: 0,
      shareFormEncoding: 'utf8-bom',
      lastGeneratedShareCopy: '',
      selectedIds: new Set(),
      expandedIds: new Set(),
      selectMode: false,
      filterType: 'all',
      searchQuery: '',
      renderedBatchLimit: 48,
      searchDebounceTimer: null,
      downloadTasks: [],
      dlDockCollapsed: false,
      pollingInterval: null,
      isSubmitting: false,
      pendingQueue: [],
      currentLightboxImage: null,
      armedDeleteId: null,
      armedDeleteTimer: null,
    };

    const RENDER_BATCH_STEP = 48;
    const MULTIPART_CHUNK_SIZE = 8 * 1024 * 1024;
    const MULTIPART_THRESHOLD = 8 * 1024 * 1024;
    const UPLOAD_CKPT_PREFIX = 'tr_mpu_v1:';
    const UPLOAD_PAUSED_ERR = '__UPLOAD_PAUSED__';
    const UPLOAD_ABORTED_ERR = '__UPLOAD_ABORTED__';

    // DOM References
    const authScreen = document.getElementById('authScreen');
    const authInput = document.getElementById('authInput');
    const authBtn = document.getElementById('authBtn');
    const appMain = document.getElementById('appMain');
    const mobileComposerSlot = document.getElementById('mobileComposerSlot');
    const desktopComposerSlot = document.getElementById('desktopComposerSlot');
    const composerSection = document.getElementById('composerSection');
    const composerCard = document.getElementById('composerCard');
    const composerInput = document.getElementById('composerInput');
    const charCount = document.getElementById('charCount');
    const btnSend = document.getElementById('btnSend');
    const btnSendLabel = document.getElementById('btnSendLabel');
    const btnPasteClipboard = document.getElementById('btnPasteClipboard');
    const streamFeed = document.getElementById('streamFeed');
    const searchInput = document.getElementById('searchInput');
    const btnSearchClear = document.getElementById('btnSearchClear');
    const btnRefresh = document.getElementById('btnRefresh');
    const btnLogout = document.getElementById('btnLogout');
    const msgCountBadge = document.getElementById('msgCountBadge');
    const btnToggleSelectMode = document.getElementById('btnToggleSelectMode');
    const selectModeText = document.getElementById('selectModeText');
    const selectionBar = document.getElementById('selectionBar');
    const selectAllCheckbox = document.getElementById('selectAllCheckbox');
    const selectedCountText = document.getElementById('selectedCountText');
    const btnCancelSelection = document.getElementById('btnCancelSelection');
    const btnBatchDelete = document.getElementById('btnBatchDelete');
    const btnBatchExportTxt = document.getElementById('btnBatchExportTxt');
    const btnUploadTxt = document.getElementById('btnUploadTxt');
    const btnUploadImage = document.getElementById('btnUploadImage');
    const fileUploadInput = document.getElementById('fileUploadInput');
    const imageUploadInput = document.getElementById('imageUploadInput');
    const pendingQueueWrap = document.getElementById('pendingQueueWrap');
    const pendingQueueSummary = document.getElementById('pendingQueueSummary');
    const btnClearPendingQueue = document.getElementById('btnClearPendingQueue');
    const pendingImagesGroup = document.getElementById('pendingImagesGroup');
    const pendingImagesLabel = document.getElementById('pendingImagesLabel');
    const pendingImagesStrip = document.getElementById('pendingImagesStrip');
    const pendingFilesGroup = document.getElementById('pendingFilesGroup');
    const pendingFilesLabel = document.getElementById('pendingFilesLabel');
    const pendingFilesList = document.getElementById('pendingFilesList');
    const btnInstallApp = document.getElementById('btnInstallApp');
    const btnSharesManager = document.getElementById('btnSharesManager');
    const sharesHeaderDot = document.getElementById('sharesHeaderDot');
    const btnTimeDeleteModal = document.getElementById('btnTimeDeleteModal');
    const timeDeleteModal = document.getElementById('timeDeleteModal');
    const btnCloseTimeModal = document.getElementById('btnCloseTimeModal');
    const shareCreateModal = document.getElementById('shareCreateModal');
    const shareTargetDesc = document.getElementById('shareTargetDesc');
    const existingItemSharesWrap = document.getElementById('existingItemSharesWrap');
    const existingItemSharesList = document.getElementById('existingItemSharesList');
    const shareResultBox = document.getElementById('shareResultBox');
    const shareResultUrl = document.getElementById('shareResultUrl');
    const btnCopyShareResult = document.getElementById('btnCopyShareResult');
    const btnOpenShareResult = document.getElementById('btnOpenShareResult');
    const shareTextOptsWrap = document.getElementById('shareTextOptsWrap');
    const shareTitleInput = document.getElementById('shareTitleInput');
    const sharePasscodeInput = document.getElementById('sharePasscodeInput');
    const btnGenPasscode = document.getElementById('btnGenPasscode');
    const btnCloseShareCreate = document.getElementById('btnCloseShareCreate');
    const btnSubmitShareCreate = document.getElementById('btnSubmitShareCreate');
    const sharesManagerModal = document.getElementById('sharesManagerModal');
    const globalSharesList = document.getElementById('globalSharesList');
    const btnRevokeAllShares = document.getElementById('btnRevokeAllShares');
    const btnCloseSharesManager = document.getElementById('btnCloseSharesManager');
    const statusDot = document.getElementById('statusDot');
    const statusText = document.getElementById('statusText');
    const renderBatchSentinel = document.getElementById('renderBatchSentinel');
    const renderBatchInfo = document.getElementById('renderBatchInfo');
    const btnRenderNextBatch = document.getElementById('btnRenderNextBatch');
    const downloadDock = document.getElementById('downloadDock');
    const dlDockSummary = document.getElementById('dlDockSummary');
    const downloadDockList = document.getElementById('downloadDockList');
    const btnDlClearDone = document.getElementById('btnDlClearDone');
    const btnDlDockCollapse = document.getElementById('btnDlDockCollapse');
    const globalDropOverlay = document.getElementById('globalDropOverlay');
    const btnTheme = document.getElementById('btnTheme');
    const themeIcon = document.getElementById('themeIcon');

    // Confirm & iOS Install Modals
    const confirmModal = document.getElementById('confirmModal');
    const confirmModalTitle = document.getElementById('confirmModalTitle');
    const confirmModalDesc = document.getElementById('confirmModalDesc');
    const btnConfirmCancel = document.getElementById('btnConfirmCancel');
    const btnConfirmOk = document.getElementById('btnConfirmOk');
    const iosInstallModal = document.getElementById('iosInstallModal');
    const btnCloseIosInstall = document.getElementById('btnCloseIosInstall');

    // Lightbox
    const imageLightbox = document.getElementById('imageLightbox');
    const lightboxContainer = document.getElementById('lightboxContainer');
    const lightboxImg = document.getElementById('lightboxImg');
    const btnCloseLightbox = document.getElementById('btnCloseLightbox');
    const btnLightboxCopy = document.getElementById('btnLightboxCopy');
    const btnLightboxShare = document.getElementById('btnLightboxShare');
    const btnLightboxDownload = document.getElementById('btnLightboxDownload');
    const lightboxCopyText = document.getElementById('lightboxCopyText');

    // Pull to Refresh
    const ptrIndicator = document.getElementById('ptrIndicator');
    const ptrSpinner = document.getElementById('ptrSpinner');
    const ptrText = document.getElementById('ptrText');

    function haptic(ms = 8) {
      try {
        if (navigator.vibrate) navigator.vibrate(ms);
      } catch (_) {}
    }

    function isStandalonePWA() {
      return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }

    function isIOSDevice() {
      return /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function canNativeShare() {
      return typeof navigator.share === 'function';
    }

    // ===== Responsive Placement of Composer (Mobile Top vs Desktop Col 0) =====
    function getColumnCount() {
      if (!window.matchMedia('(min-width: 768px)').matches) return 1;
      if (window.matchMedia('(min-width: 1200px)').matches) return 3;
      return 2;
    }

    function syncComposerPlacement() {
      const colCount = getColumnCount();
      if (colCount === 1) {
        if (mobileComposerSlot && composerSection.parentElement !== mobileComposerSlot) {
          mobileComposerSlot.appendChild(composerSection);
        }
        if (mobileComposerSlot) mobileComposerSlot.style.display = 'block';
      } else {
        if (desktopComposerSlot && composerSection.parentElement !== desktopComposerSlot) {
          desktopComposerSlot.appendChild(composerSection);
        }
        if (mobileComposerSlot) mobileComposerSlot.style.display = 'none';
      }
    }
    syncComposerPlacement();

    // ===== Toast HUD (Monochromatic Linear SVG, Zero Emoji) =====
    function showToast(text, type = 'info') {
      const container = document.getElementById('toastContainer');
      const toast = document.createElement('div');
      toast.className = 'toast';

      let iconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--accent-hover)" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>';
      if (type === 'success') {
        iconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--status-green)" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';
      } else if (type === 'error') {
        iconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--status-red)" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
      } else if (type === 'delete') {
        iconSvg = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--status-red)" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';
      }

      toast.innerHTML = \`<span style="display:flex;align-items:center;flex-shrink:0;">\${iconSvg}</span><span class="toast-text">\${escapeHtml(text)}</span>\`;
      container.appendChild(toast);

      setTimeout(() => {
        toast.classList.add('hide');
        setTimeout(() => toast.remove(), 220);
      }, 2400);
    }

    // ===== Custom Promise-based Confirm Sheet (Zero alert/confirm) =====
    let confirmResolver = null;
    function showConfirmDialog({ title = '确认操作', desc = '', confirmText = '确认', danger = true }) {
      return new Promise((resolve) => {
        confirmResolver = resolve;
        confirmModalTitle.textContent = title;
        confirmModalDesc.textContent = desc;
        btnConfirmOk.textContent = confirmText;
        btnConfirmOk.className = danger ? 'btn btn-danger' : 'btn btn-primary';
        confirmModal.classList.add('active');
        btnConfirmOk.focus();
      });
    }

    function closeConfirmDialog(result) {
      confirmModal.classList.remove('active');
      if (confirmResolver) {
        const fn = confirmResolver;
        confirmResolver = null;
        fn(result);
      }
    }

    btnConfirmCancel.addEventListener('click', () => closeConfirmDialog(false));
    btnConfirmOk.addEventListener('click', () => closeConfirmDialog(true));
    confirmModal.addEventListener('click', (e) => {
      if (e.target === confirmModal) closeConfirmDialog(false);
    });

    // ===== Appearance: auto / light / dark =====
    const THEME_ICONS = {
      auto: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18"/>',
      light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      dark: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>',
    };

    function getThemePref() {
      return localStorage.getItem(THEME_KEY) || 'auto';
    }

    function applyTheme(pref) {
      const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const dark = pref === 'dark' || (pref === 'auto' && systemDark);
      document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
      if (themeIcon) themeIcon.innerHTML = THEME_ICONS[pref] || THEME_ICONS.auto;
      const meta = document.getElementById('metaThemeColor');
      if (meta) meta.setAttribute('content', dark ? '#09090B' : '#F5F5F7');
    }

    btnTheme.addEventListener('click', () => {
      const order = ['auto', 'light', 'dark'];
      const next = order[(order.indexOf(getThemePref()) + 1) % 3];
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
      showToast(next === 'auto' ? '外观：跟随系统' : (next === 'light' ? '外观：浅色模式' : '外观：深色模式'), 'info');
    });

    applyTheme(getThemePref());
    const schemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
    if (schemeQuery.addEventListener) {
      schemeQuery.addEventListener('change', () => {
        if (getThemePref() === 'auto') applyTheme('auto');
      });
    }

    // ===== Status Indicator Helper =====
    function setSyncStatus(mode, label) {
      statusDot.classList.toggle('is-syncing', mode === 'syncing');
      if (mode === 'ready') {
        statusDot.style.background = 'var(--status-green)';
        statusDot.style.boxShadow = '0 0 0 3px rgba(48, 209, 88, 0.16)';
      } else if (mode === 'syncing' || mode === 'offline') {
        statusDot.style.background = 'var(--status-orange)';
        statusDot.style.boxShadow = '0 0 0 3px rgba(255, 159, 10, 0.18)';
      } else {
        statusDot.style.background = 'var(--status-red)';
        statusDot.style.boxShadow = '0 0 0 3px rgba(255, 69, 58, 0.18)';
      }
      statusText.textContent = label;
    }

    window.addEventListener('offline', () => setSyncStatus('offline', '离线浏览缓存'));
    window.addEventListener('online', () => {
      if (STATE.authenticated) fetchMessages(true);
    });

    // ===== Local Instant Snapshot Cache (0ms PWA Cold Launch) =====
    function saveLocalSnapshot(messages) {
      try {
        const compact = messages.slice(0, 60).map(m => ({
          id: m.id,
          content: (m.content && m.content.startsWith('data:image/')) ? '' : (m.content || '').slice(0, 4000),
          type: m.type,
          file_key: m.file_key,
          file_name: m.file_name,
          file_size: m.file_size,
          mime_type: m.mime_type,
          pinned: m.pinned || 0,
          created_at: m.created_at,
        }));
        localStorage.setItem(SNAPSHOT_KEY, JSON.stringify(compact));
      } catch (_) {}
    }

    function loadLocalSnapshot() {
      try {
        const raw = localStorage.getItem(SNAPSHOT_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : null;
      } catch (_) {
        return null;
      }
    }

    // ===== Textarea Auto-Resize & Attachments =====
    composerInput.addEventListener('input', () => {
      composerInput.classList.toggle('has-content', composerInput.value.length > 0);
      composerInput.style.height = 'auto';
      composerInput.style.height = Math.min(composerInput.scrollHeight, 320) + 'px';
      charCount.textContent = \`\${composerInput.value.length} 字符\`;
    });

    function formatBytes(bytes) {
      if (!bytes || bytes <= 0) return '0 B';
      const k = 1024;
      const sizes = ['B', 'KB', 'MB', 'GB'];
      const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(k)));
      return parseFloat((bytes / Math.pow(k, i)).toFixed(i >= 2 ? 2 : 1)) + ' ' + sizes[i];
    }

    function formatSpeed(bps) {
      if (!bps || bps <= 0) return '';
      return formatBytes(bps) + '/s';
    }

    function formatEta(seconds) {
      if (!isFinite(seconds) || seconds <= 0 || seconds > 86400) return '';
      const s = Math.ceil(seconds);
      if (s < 60) return \`剩 \${s} 秒\`;
      const m = Math.floor(s / 60);
      const r = s % 60;
      return \`剩 \${m} 分 \${r} 秒\`;
    }

    function getUploadCheckpointKey(file) {
      return UPLOAD_CKPT_PREFIX + [file.name || 'file', file.size || 0, file.lastModified || 0].join('|');
    }

    function readUploadCheckpoint(file) {
      if (!file || file.size <= MULTIPART_THRESHOLD) return null;
      try {
        const raw = localStorage.getItem(getUploadCheckpointKey(file));
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || !parsed.uploadId || !parsed.fileKey || !parsed.totalParts) return null;
        // 断点超过 24 小时视为失效，避免 R2 过期后报无效
        if (Date.now() - (parsed.updatedAt || 0) > 24 * 60 * 60 * 1000) {
          localStorage.removeItem(getUploadCheckpointKey(file));
          return null;
        }
        return parsed;
      } catch (_) {
        return null;
      }
    }

    function writeUploadCheckpoint(file, data) {
      try {
        localStorage.setItem(getUploadCheckpointKey(file), JSON.stringify({ ...data, updatedAt: Date.now() }));
      } catch (_) {}
    }

    function clearUploadCheckpoint(file) {
      if (!file) return;
      try { localStorage.removeItem(getUploadCheckpointKey(file)); } catch (_) {}
    }

    function getUploadCheckpointPct(file) {
      const ck = readUploadCheckpoint(file);
      if (!ck || !ck.uploadedParts || !ck.totalParts) return 0;
      const doneCount = Object.keys(ck.uploadedParts).length;
      if (doneCount <= 0) return 0;
      return Math.min(99, Math.round((doneCount / ck.totalParts) * 100));
    }

    const IMAGE_EXT_RE = /\\.(png|jpe?g|webp|gif|bmp|avif|svg|heic|heif)$/i;

    function isUploadImageFile(file) {
      if (!file) return false;
      const mime = (file.type || '').toLowerCase();
      if (mime.startsWith('image/')) return true;
      return (!mime || mime === 'application/octet-stream') && IMAGE_EXT_RE.test(file.name || '');
    }

    function updateSendButtonIdleLabel() {
      if (STATE.isSubmitting) return;
      const count = STATE.pendingQueue.length;
      const hasPaused = STATE.pendingQueue.some(it => it.status === 'paused' || getUploadCheckpointPct(it.file) > 0);
      if (count > 1) btnSendLabel.textContent = hasPaused ? \`续传 (\${count})\` : \`发送 (\${count})\`;
      else btnSendLabel.textContent = hasPaused ? '继续上传' : '发送';
    }

    function formatPendingSubText(item) {
      const sizeStr = formatBytes(item.file.size);
      if (item.status === 'uploading') {
        const parts = [\`上传中 \${item.progress}%\`];
        if (item.speedBps > 0) parts.push(formatSpeed(item.speedBps));
        if (item.etaSec > 0) parts.push(formatEta(item.etaSec));
        parts.push(sizeStr);
        return parts.join(' · ');
      }
      if (item.status === 'paused') {
        const pct = item.progress || getUploadCheckpointPct(item.file);
        return \`已暂停 \${pct}% · 已保存断点，可随时续传 · \${sizeStr}\`;
      }
      if (item.status === 'error') {
        return item.errorMsg || '上传失败，可点发送重试';
      }
      const isMp = item.file.size > MULTIPART_THRESHOLD;
      return isMp ? \`\${sizeStr} · 自动 8MB 分片续传\` : sizeStr;
    }

    function renderPendingQueue() {
      const q = STATE.pendingQueue;
      if (q.length === 0) {
        pendingQueueWrap.style.display = 'none';
        pendingImagesGroup.style.display = 'none';
        pendingFilesGroup.style.display = 'none';
        pendingImagesStrip.innerHTML = '';
        pendingFilesList.innerHTML = '';
        updateSendButtonIdleLabel();
        return;
      }

      const imgs = q.filter(item => item.kind === 'image');
      const files = q.filter(item => item.kind === 'file');
      const totalBytes = q.reduce((sum, it) => sum + (it.file.size || 0), 0);

      const parts = [];
      if (imgs.length > 0) parts.push(\`\${imgs.length} 张图片\`);
      if (files.length > 0) parts.push(\`\${files.length} 个文件\`);
      pendingQueueSummary.textContent = \`待分开流转：\${parts.join(' · ')} · \${formatBytes(totalBytes)}\`;
      btnClearPendingQueue.disabled = STATE.isSubmitting;

      if (imgs.length > 0) {
        pendingImagesGroup.style.display = 'flex';
        pendingImagesLabel.textContent = \`图片 (\${imgs.length}) · 自动归入图片分类\`;
        pendingImagesStrip.innerHTML = imgs.map(item => \`
          <div class="pending-img-tile\${item.status === 'error' ? ' is-error' : ''}" data-qid="\${item.id}" title="\${escapeHtml(item.file.name)} (\${formatBytes(item.file.size)})">
            <img src="\${item.previewUrl}" alt="\${escapeHtml(item.file.name)}">
            \${!STATE.isSubmitting ? \`
              <button type="button" class="pending-tile-remove" data-remove-qid="\${item.id}" aria-label="移除图片" title="移除">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>\` : ''}
            \${item.status === 'uploading' || item.status === 'paused' ? \`
              <div class="pending-tile-overlay">\${item.status === 'paused' ? '暂停 ' : ''}\${item.progress}%</div>
              <div class="pending-tile-bar"><div class="pending-tile-bar-fill\${item.status === 'paused' ? ' is-paused' : ''}" style="width:\${item.progress}%;"></div></div>
            \` : (item.status === 'error' ? \`<div class="pending-tile-overlay" style="background:rgba(255,59,48,0.72);">失败</div>\` : '')}
          </div>
        \`).join('');
      } else {
        pendingImagesGroup.style.display = 'none';
        pendingImagesStrip.innerHTML = '';
      }

      if (files.length > 0) {
        pendingFilesGroup.style.display = 'flex';
        pendingFilesLabel.textContent = \`文件 (\${files.length}) · 自动归入文件分类\`;
        pendingFilesList.innerHTML = files.map(item => {
          const extM = (item.file.name || '').match(/\\.([a-zA-Z0-9]{1,6})$/);
          const extTxt = escapeHtml((extM ? extM[1] : 'FILE').slice(0, 5).toUpperCase());
          const resumePct = item.status === 'ready' ? getUploadCheckpointPct(item.file) : 0;
          const subText = formatPendingSubText(item);
          const isMp = item.file.size > MULTIPART_THRESHOLD;
          let ctrlHtml = '';
          if (item.status === 'uploading') {
            ctrlHtml = \`
              <div class="pending-row-controls">
                \${isMp ? \`<button type="button" class="pending-ctrl-btn" data-pause-qid="\${item.id}">暂停</button>\` : ''}
                <button type="button" class="pending-ctrl-btn danger" data-abort-qid="\${item.id}">取消</button>
              </div>
            \`;
          } else if (item.status === 'paused') {
            ctrlHtml = \`
              <div class="pending-row-controls">
                <button type="button" class="pending-ctrl-btn" data-resume-qid="\${item.id}">继续</button>
                <button type="button" class="pending-ctrl-btn danger" data-abort-qid="\${item.id}">取消</button>
              </div>
            \`;
          } else if (!STATE.isSubmitting) {
            ctrlHtml = \`
              <button type="button" class="btn-card-icon" data-remove-qid="\${item.id}" title="移除文件" aria-label="移除文件">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            \`;
          }
          return \`
            <div class="pending-file-row\${item.status === 'error' ? ' is-error' : ''}" data-qid="\${item.id}">
              <div class="pending-row-top">
                <div class="pending-image-info">
                  <div class="pending-file-ext">\${extTxt}</div>
                  <div class="pending-image-meta">
                    <span class="pending-image-name" title="\${escapeHtml(item.file.name)}">\${escapeHtml(item.file.name)}\${resumePct > 0 ? \`<span class="pending-resume-tag">可续传 \${resumePct}%</span>\` : ''}</span>
                    <span class="pending-image-size\${item.status === 'error' ? ' is-error' : ''}">\${escapeHtml(subText)}</span>
                  </div>
                </div>
                \${ctrlHtml}
              </div>
              \${item.status === 'uploading' || item.status === 'paused' ? \`
                <div class="upload-progress-track"><div class="upload-progress-fill\${item.status === 'paused' ? ' is-paused' : ''}" style="width:\${item.progress}%;"></div></div>
              \` : ''}
            </div>
          \`;
        }).join('');
      } else {
        pendingFilesGroup.style.display = 'none';
        pendingFilesList.innerHTML = '';
      }

      pendingQueueWrap.style.display = 'flex';
      updateSendButtonIdleLabel();
    }

    // 单点事件委托处理上传队列所有按钮（移除 / 暂停 / 继续 / 取消）
    pendingQueueWrap.addEventListener('click', async (e) => {
      const remBtn = e.target.closest('[data-remove-qid]');
      if (remBtn) {
        e.stopPropagation();
        removePendingItem(remBtn.getAttribute('data-remove-qid'));
        return;
      }
      const pauseBtn = e.target.closest('[data-pause-qid]');
      if (pauseBtn) {
        e.stopPropagation();
        const item = STATE.pendingQueue.find(it => it.id === pauseBtn.getAttribute('data-pause-qid'));
        if (item && item.status === 'uploading') {
          item.paused = true;
          (item.activeXhrs || []).forEach(x => { try { x.abort(); } catch (_) {} });
          item.activeXhrs = [];
          item.status = 'paused';
          renderPendingQueue();
          showToast('已暂停上传，断点进度已保留', 'info');
        }
        return;
      }
      const resumeBtn = e.target.closest('[data-resume-qid]');
      if (resumeBtn) {
        e.stopPropagation();
        if (!STATE.isSubmitting) sendMessage();
        return;
      }
      const abortBtn = e.target.closest('[data-abort-qid]');
      if (abortBtn) {
        e.stopPropagation();
        const qid = abortBtn.getAttribute('data-abort-qid');
        const idx = STATE.pendingQueue.findIndex(it => it.id === qid);
        if (idx === -1) return;
        const item = STATE.pendingQueue[idx];
        item.aborted = true;
        item.paused = false;
        (item.activeXhrs || []).forEach(x => { try { x.abort(); } catch (_) {} });
        item.activeXhrs = [];
        const ck = readUploadCheckpoint(item.file);
        if (ck && ck.uploadId && ck.fileKey) {
          apiRequest('/api/uploads/abort', 'POST', { upload_id: ck.uploadId, file_key: ck.fileKey }).catch(() => {});
        }
        clearUploadCheckpoint(item.file);
        if (!STATE.isSubmitting) {
          const [removed] = STATE.pendingQueue.splice(idx, 1);
          if (removed && removed.previewUrl) URL.revokeObjectURL(removed.previewUrl);
          renderPendingQueue();
        }
        showToast('已取消上传并清理临时分片', 'info');
      }
    });

    function removePendingItem(qid) {
      if (STATE.isSubmitting) return;
      const idx = STATE.pendingQueue.findIndex(it => it.id === qid);
      if (idx === -1) return;
      const [removed] = STATE.pendingQueue.splice(idx, 1);
      if (removed && removed.previewUrl) URL.revokeObjectURL(removed.previewUrl);
      renderPendingQueue();
    }

    function clearPendingQueue() {
      if (STATE.isSubmitting) return;
      STATE.pendingQueue.forEach(it => {
        if (it.previewUrl) URL.revokeObjectURL(it.previewUrl);
      });
      STATE.pendingQueue = [];
      imageUploadInput.value = '';
      fileUploadInput.value = '';
      renderPendingQueue();
    }

    function addPendingFiles(fileList, silent = false) {
      if (!fileList || fileList.length === 0) return;
      const files = Array.from(fileList).filter(Boolean);
      let addedImg = 0;
      let addedFile = 0;
      let skippedBig = 0;
      let resumeDetected = 0;

      const MAX_UPLOAD_MB = ${maxUploadMb};
      for (const file of files) {
        if (file.size > MAX_UPLOAD_MB * 1024 * 1024) {
          skippedBig++;
          continue;
        }
        const dup = STATE.pendingQueue.some(
          it => it.file.name === file.name && it.file.size === file.size && it.file.lastModified === file.lastModified
        );
        if (dup) continue;

        const isImg = isUploadImageFile(file);
        const ckPct = getUploadCheckpointPct(file);
        if (ckPct > 0) resumeDetected++;
        const item = {
          id: 'q-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7),
          file,
          kind: isImg ? 'image' : 'file',
          previewUrl: isImg ? URL.createObjectURL(file) : '',
          status: 'ready',
          progress: ckPct,
          speedBps: 0,
          etaSec: 0,
          paused: false,
          aborted: false,
          activeXhrs: [],
          errorMsg: '',
        };
        STATE.pendingQueue.push(item);
        if (isImg) addedImg++;
        else addedFile++;
      }

      if (skippedBig > 0) {
        showToast(\`有 \${skippedBig} 个文件超过 \${MAX_UPLOAD_MB}MB 上限已跳过\`, 'error');
      }

      // Single text-like file: preserve convenient inline text preview into empty composer
      if (STATE.pendingQueue.length === 1 && addedFile === 1 && !composerInput.value.trim()) {
        const onlyFile = STATE.pendingQueue[0].file;
        const isTextLike = (onlyFile.type && onlyFile.type.startsWith('text/')) ||
          /\\.(txt|md|json|js|ts|jsx|tsx|py|go|rs|c|cpp|h|html|css|sql|log|csv|xml|yaml|yml|toml|ini|sh|ps1)$/i.test(onlyFile.name || '');
        if (isTextLike && onlyFile.size <= 1.5 * 1024 * 1024) {
          const reader = new FileReader();
          reader.onload = (e) => {
            if (!composerInput.value.trim() && STATE.pendingQueue.length === 1) {
              composerInput.value = e.target.result;
              composerInput.dispatchEvent(new Event('input'));
            }
          };
          reader.readAsText(onlyFile, 'utf-8');
        }
      }

      renderPendingQueue();

      if (!silent && (addedImg > 0 || addedFile > 0)) {
        const segs = [];
        if (addedImg > 0) segs.push(\`\${addedImg} 张图片\`);
        if (addedFile > 0) segs.push(\`\${addedFile} 个文件\`);
        const extra = resumeDetected > 0 ? '（检测到未完成断点，点击发送将自动续传）' : '，按 Ctrl+Enter 或点发送即可同步';
        showToast(\`已加入 \${segs.join('、')}\${extra}\`, 'info');
      }
    }

    btnClearPendingQueue.addEventListener('click', clearPendingQueue);

    btnUploadImage.addEventListener('click', () => {
      imageUploadInput.value = '';
      imageUploadInput.click();
    });

    imageUploadInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) addPendingFiles(e.target.files);
    });

    btnUploadTxt.addEventListener('click', () => {
      fileUploadInput.value = '';
      fileUploadInput.click();
    });

    fileUploadInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files.length > 0) addPendingFiles(e.target.files);
    });

    // Clipboard Read (Image + Text)
    async function triggerPasteFromClipboard() {
      try {
        if (!navigator.clipboard) {
          composerInput.focus();
          showToast('请长按输入框选择粘贴，或按 Ctrl+V', 'info');
          return;
        }

        if (navigator.clipboard.read) {
          try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imageType = item.types.find(t => t.startsWith('image/'));
              if (imageType) {
                const blob = await item.getType(imageType);
                const file = new File([blob], \`clipboard-\${Date.now()}.png\`, { type: imageType });
                addPendingFiles([file], true);
                haptic(10);
                showToast('已粘贴剪贴板图片，点击发送同步', 'success');
                return;
              }
            }
          } catch (_) {}
        }

        if (navigator.clipboard.readText) {
          const text = await navigator.clipboard.readText();
          if (text) {
            composerInput.value = (composerInput.value ? composerInput.value + '\\n' : '') + text;
            composerInput.dispatchEvent(new Event('input'));
            haptic(8);
            showToast('已粘贴剪贴板文本', 'success');
          } else {
            showToast('剪贴板为空', 'info');
          }
        }
      } catch (_) {
        composerInput.focus();
        showToast('请允许剪贴板权限，或在输入框直接粘贴', 'info');
      }
    }

    btnPasteClipboard.addEventListener('click', triggerPasteFromClipboard);

    // Global Paste Interceptor: Files/Images anywhere + Smart Plain Text Capture
    window.addEventListener('paste', (e) => {
      if (!STATE.authenticated) return;
      if (document.querySelector('.modal-overlay.active')) return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;

      const pastedFiles = [];
      for (const item of items) {
        if (item.kind === 'file') {
          const f = item.getAsFile();
          if (f) pastedFiles.push(f);
        }
      }
      if (pastedFiles.length > 0) {
        e.preventDefault();
        addPendingFiles(pastedFiles, true);
        showToast(\`已捕获 \${pastedFiles.length} 个剪贴板附件，按 Ctrl+Enter 立即发送\`, 'success');
        return;
      }

      // 页面空白处按 Ctrl+V：直接承接纯文本到输入框并聚焦，免去先点输入框的麻烦
      const ae = document.activeElement;
      const isEditing = ae && (['INPUT', 'TEXTAREA'].includes(ae.tagName) || ae.isContentEditable);
      if (!isEditing) {
        const text = e.clipboardData.getData('text/plain');
        if (text && text.trim()) {
          e.preventDefault();
          composerInput.value = (composerInput.value ? composerInput.value + '\\n' : '') + text;
          composerInput.dispatchEvent(new Event('input'));
          composerInput.focus();
          composerInput.setSelectionRange(composerInput.value.length, composerInput.value.length);
          haptic(6);
          showToast('已承接剪贴板文本，按 Ctrl+Enter 发送', 'info');
        }
      }
    });

    // One-Key Clipboard Quick Send (Ctrl+Shift+V / Cmd+Shift+V)
    async function quickSendFromClipboard() {
      if (!STATE.authenticated || STATE.isSubmitting) return;
      if (document.querySelector('.modal-overlay.active')) return;
      try {
        if (!navigator.clipboard) {
          showToast('当前环境不支持直接读取剪贴板', 'info');
          return;
        }
        if (navigator.clipboard.read) {
          try {
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imgType = item.types.find(t => t.startsWith('image/'));
              if (imgType) {
                const blob = await item.getType(imgType);
                const file = new File([blob], \`clipboard-\${Date.now()}.png\`, { type: imgType });
                addPendingFiles([file], true);
                await sendMessage();
                return;
              }
            }
          } catch (_) {}
        }
        if (navigator.clipboard.readText) {
          const text = (await navigator.clipboard.readText() || '').trim();
          if (!text) {
            showToast('剪贴板为空', 'info');
            return;
          }
          STATE.isSubmitting = true;
          btnSend.disabled = true;
          btnSendLabel.textContent = '速发中';
          try {
            await apiRequest('/api/messages', 'POST', { content: text });
            haptic(10);
            await fetchMessages(true);
            showToast(\`已一键速发剪贴板文本 (\${text.length} 字)\`, 'success');
          } finally {
            STATE.isSubmitting = false;
            btnSend.disabled = false;
            updateSendButtonIdleLabel();
          }
        }
      } catch (err) {
        showToast('一键速发失败: ' + (err.message || '请允许剪贴板读取权限'), 'error');
      }
    }

    // Global Full-Window Drag & Drop Overlay + Composer Card Drop
    (function initGlobalDragDrop() {
      let dragDepth = 0;
      const hasFiles = (e) => {
        const dt = e.dataTransfer;
        return dt && dt.types && Array.from(dt.types).includes('Files');
      };
      const showOverlay = () => {
        if (globalDropOverlay) globalDropOverlay.classList.add('active');
        if (composerCard) composerCard.classList.add('dragover');
      };
      const hideOverlay = () => {
        dragDepth = 0;
        if (globalDropOverlay) globalDropOverlay.classList.remove('active');
        if (composerCard) composerCard.classList.remove('dragover');
      };

      window.addEventListener('dragenter', (e) => {
        if (!STATE.authenticated || !hasFiles(e)) return;
        e.preventDefault();
        dragDepth++;
        showOverlay();
      });
      window.addEventListener('dragover', (e) => {
        if (!STATE.authenticated || !hasFiles(e)) return;
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      });
      window.addEventListener('dragleave', (e) => {
        if (!STATE.authenticated) return;
        if (dragDepth > 0) dragDepth--;
        if (dragDepth === 0) hideOverlay();
      });
      window.addEventListener('drop', (e) => {
        if (!STATE.authenticated) return;
        if (!hasFiles(e)) { hideOverlay(); return; }
        e.preventDefault();
        const files = e.dataTransfer && e.dataTransfer.files;
        hideOverlay();
        if (files && files.length > 0) addPendingFiles(files);
      });
      window.addEventListener('blur', hideOverlay);
    })();

    // ===== Download & System Clipboard Image Copy =====
    function buildSmartTxtFilename(text, timestamp) {
      const firstLine = String(text || '')
        .split(/\\r?\\n/)
        .map((l) => l.trim())
        .find(Boolean) || '';
      const cleaned = firstLine
        .replace(/[\\r\\n\\t\\0\\/\\\\:*?"<>|]/g, '_')
        .replace(/\\s+/g, ' ')
        .trim()
        .slice(0, 28);
      if (cleaned) {
        return /\\.[a-zA-Z0-9]{1,8}$/.test(cleaned) ? cleaned : \`\${cleaned}.txt\`;
      }
      const d = new Date(Number(timestamp) || Date.now());
      const pad = (n) => String(n).padStart(2, '0');
      return \`note-\${d.getFullYear()}\${pad(d.getMonth() + 1)}\${pad(d.getDate())}-\${pad(d.getHours())}\${pad(d.getMinutes())}.txt\`;
    }

    function downloadTextAsFile(filename, text) {
      const crlf = String(text || '').replace(/\\r\\n/g, '\\n').replace(/\\r/g, '\\n').replace(/\\n/g, '\\r\\n');
      const bom = new Uint8Array([0xef, 0xbb, 0xbf]);
      const blob = new Blob([bom, crlf], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('已下载 ' + filename, 'success');
    }

    // ===== Resumable Streaming Download Manager (Speed / Progress / Range Resume) =====
    const MAX_STREAM_DL_BYTES = 520 * 1024 * 1024;

    function triggerBrowserDirectDownload(url, filename) {
      const a = document.createElement('a');
      a.href = url;
      if (filename) a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    }

    function renderDownloadDock() {
      if (!downloadDock || !downloadDockList) return;
      const tasks = STATE.downloadTasks;
      if (tasks.length === 0) {
        downloadDock.classList.remove('visible');
        downloadDockList.innerHTML = '';
        return;
      }
      downloadDock.classList.add('visible');
      downloadDock.classList.toggle('collapsed', STATE.dlDockCollapsed);
      if (btnDlDockCollapse) btnDlDockCollapse.textContent = STATE.dlDockCollapsed ? '展开' : '收起';

      const running = tasks.filter(t => t.status === 'running').length;
      const paused = tasks.filter(t => t.status === 'paused').length;
      if (dlDockSummary) {
        dlDockSummary.textContent = running > 0
          ? \`下载中 (\${running}/\${tasks.length})\`
          : (paused > 0 ? \`已暂停 (\${paused})\` : \`下载任务 (\${tasks.length})\`);
      }

      downloadDockList.innerHTML = tasks.map(t => {
        const pct = t.total > 0 ? Math.min(100, Math.round((t.loaded / t.total) * 100)) : (t.status === 'done' ? 100 : 0);
        const stateCls = t.status === 'paused' ? ' is-paused' : (t.status === 'done' ? ' is-done' : (t.status === 'error' ? ' is-error' : ''));
        const bytesTxt = t.total > 0 ? \`\${formatBytes(t.loaded)} / \${formatBytes(t.total)}\` : formatBytes(t.loaded);
        let statsTxt = bytesTxt;
        if (t.status === 'running') {
          const sp = formatSpeed(t.speedBps) || '测速中...';
          const eta = (t.total > t.loaded && t.speedBps > 0) ? formatEta((t.total - t.loaded) / t.speedBps) : '';
          statsTxt = [bytesTxt, sp, eta].filter(Boolean).join(' · ');
        } else if (t.status === 'paused') {
          statsTxt = \`已暂停 · \${bytesTxt}\`;
        } else if (t.status === 'done') {
          statsTxt = \`已完成 · \${bytesTxt}\`;
        } else if (t.status === 'error') {
          statsTxt = \`连接中断 · \${bytesTxt}\`;
        }
        return \`
          <div class="dl-task" data-dlid="\${t.id}">
            <div class="dl-task-top">
              <span class="dl-task-name" title="\${escapeHtml(t.filename)}">\${escapeHtml(t.filename)}</span>
              <span class="dl-task-pct">\${t.total > 0 || t.status === 'done' ? (pct + '%') : formatBytes(t.loaded)}</span>
            </div>
            <div class="dl-task-bar"><div class="dl-task-fill\${stateCls}" style="width:\${pct}%;"></div></div>
            <div class="dl-task-foot">
              <span class="dl-task-stats" title="\${escapeHtml(statsTxt)}">\${escapeHtml(statsTxt)}</span>
              <div class="dl-task-btns">
                \${t.status === 'running' ? \`<button type="button" class="dl-mini-btn" data-dl-toggle="\${t.id}">暂停</button>\` : ''}
                \${(t.status === 'paused' || t.status === 'error') ? \`<button type="button" class="dl-mini-btn" data-dl-toggle="\${t.id}">继续</button>\` : ''}
                \${t.status !== 'done' ? \`<a class="dl-mini-btn" href="\${escapeHtml(t.url)}" download="\${escapeHtml(t.filename)}" title="交给浏览器原生下载">直下</a>\` : ''}
                <button type="button" class="dl-mini-btn" data-dl-remove="\${t.id}">\${t.status === 'done' ? '清除' : '取消'}</button>
              </div>
            </div>
          </div>
        \`;
      }).join('');
    }

    function updateDownloadTaskDom(task) {
      if (!downloadDockList) return;
      const el = downloadDockList.querySelector(\`[data-dlid="\${task.id}"]\`);
      if (!el) { renderDownloadDock(); return; }
      const pct = task.total > 0 ? Math.min(100, Math.round((task.loaded / task.total) * 100)) : (task.status === 'done' ? 100 : 0);
      const pctEl = el.querySelector('.dl-task-pct');
      const fillEl = el.querySelector('.dl-task-fill');
      const statsEl = el.querySelector('.dl-task-stats');
      if (pctEl) pctEl.textContent = task.total > 0 ? (pct + '%') : formatBytes(task.loaded);
      if (fillEl) fillEl.style.width = pct + '%';
      if (statsEl) {
        const bytesTxt = task.total > 0 ? \`\${formatBytes(task.loaded)} / \${formatBytes(task.total)}\` : formatBytes(task.loaded);
        const sp = formatSpeed(task.speedBps) || '测速中...';
        const eta = (task.total > task.loaded && task.speedBps > 0) ? formatEta((task.total - task.loaded) / task.speedBps) : '';
        statsEl.textContent = [bytesTxt, sp, eta].filter(Boolean).join(' · ');
      }
    }

    async function pumpDownloadTask(task, resume) {
      if (!resume) {
        task.chunks = [];
        task.loaded = 0;
      }
      task.status = 'running';
      task.samples = [{ t: performance.now(), b: task.loaded }];
      task.speedBps = 0;
      const controller = new AbortController();
      task.controller = controller;
      renderDownloadDock();

      const headers = { 'X-Requested-With': 'CF-TextRelay' };
      const requestedFrom = task.loaded;
      if (requestedFrom > 0) {
        headers['Range'] = 'bytes=' + requestedFrom + '-';
      }

      try {
        const res = await fetch(task.url, { headers, credentials: 'same-origin', signal: controller.signal });
        if (res.status === 401) {
          handleSessionExpired();
          throw new Error('会话已失效');
        }
        if (res.status === 416 && task.total > 0 && task.loaded >= task.total) {
          finishDownloadTask(task);
          return;
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);

        const ct = res.headers.get('content-type');
        if (ct) task.mimeType = ct.split(';')[0].trim();

        if (res.status === 206) {
          const cr = res.headers.get('content-range') || '';
          const m = cr.match(/bytes\\s+(\\d+)-(\\d+)\\/(\\d+|\\*)/i);
          if (m) {
            const startPos = parseInt(m[1], 10);
            if (startPos !== requestedFrom) {
              task.chunks = [];
              task.loaded = 0;
            }
            if (m[3] !== '*') task.total = parseInt(m[3], 10);
          }
        } else if (res.status === 200) {
          if (requestedFrom > 0) {
            task.chunks = [];
            task.loaded = 0;
          }
          const cl = parseInt(res.headers.get('content-length') || '0', 10);
          if (cl > 0) task.total = cl;
        }

        if (!res.body || typeof res.body.getReader !== 'function') {
          const blob = await res.blob();
          task.chunks = [blob];
          task.loaded = blob.size;
          task.total = blob.size;
          finishDownloadTask(task);
          return;
        }

        const reader = res.body.getReader();
        let lastUi = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength) {
            task.chunks.push(value);
            task.loaded += value.byteLength;
            const now = performance.now();
            task.samples.push({ t: now, b: task.loaded });
            while (task.samples.length > 2 && now - task.samples[0].t > 1600) {
              task.samples.shift();
            }
            const dt = (now - task.samples[0].t) / 1000;
            if (dt >= 0.15) {
              task.speedBps = Math.max(0, (task.loaded - task.samples[0].b) / dt);
            }
            if (now - lastUi >= 95) {
              lastUi = now;
              updateDownloadTaskDom(task);
            }
          }
        }

        if (task.total > 0 && task.loaded < task.total) {
          throw new Error('下载流提前中断');
        }
        task.total = Math.max(task.total, task.loaded);
        finishDownloadTask(task);
      } catch (err) {
        if (controller.signal.aborted) return;
        task.status = 'error';
        renderDownloadDock();
        showToast(\`\${task.filename} 下载中断，可在右下角点继续续传\`, 'error');
      } finally {
        if (task.controller === controller) task.controller = null;
      }
    }

    function finishDownloadTask(task) {
      const blob = new Blob(task.chunks, { type: task.mimeType || 'application/octet-stream' });
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = task.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
      task.chunks = [];
      task.status = 'done';
      renderDownloadDock();
      haptic(8);
      showToast('已保存 ' + task.filename, 'success');
    }

    function startResumableDownload({ url, filename, totalSize = 0, mimeType = '' }) {
      if (!url) return;
      const safeName = filename || 'download';
      if (url.startsWith('data:') || totalSize > MAX_STREAM_DL_BYTES || typeof ReadableStream === 'undefined') {
        triggerBrowserDirectDownload(url, safeName);
        showToast('已开始下载 ' + safeName, 'success');
        return;
      }

      STATE.dlDockCollapsed = false;
      const existing = STATE.downloadTasks.find(t => t.url === url);
      if (existing) {
        if (existing.status === 'running') {
          renderDownloadDock();
          showToast('该文件已在下载中', 'info');
          return;
        }
        if (existing.status === 'paused' || existing.status === 'error') {
          pumpDownloadTask(existing, true);
          return;
        }
        STATE.downloadTasks = STATE.downloadTasks.filter(t => t.id !== existing.id);
      }

      const task = {
        id: 'dl-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
        url,
        filename: safeName,
        total: Number(totalSize || 0),
        loaded: 0,
        mimeType: mimeType || 'application/octet-stream',
        status: 'running',
        chunks: [],
        samples: [],
        speedBps: 0,
        controller: null,
      };
      STATE.downloadTasks.unshift(task);
      if (STATE.downloadTasks.length > 8) {
        const dropped = STATE.downloadTasks.pop();
        if (dropped && dropped.controller) dropped.controller.abort();
      }
      pumpDownloadTask(task, false);
    }

    if (downloadDockList) {
      downloadDockList.addEventListener('click', (e) => {
        const toggleBtn = e.target.closest('[data-dl-toggle]');
        if (toggleBtn) {
          const task = STATE.downloadTasks.find(t => t.id === toggleBtn.getAttribute('data-dl-toggle'));
          if (!task) return;
          if (task.status === 'running') {
            task.status = 'paused';
            if (task.controller) task.controller.abort();
            renderDownloadDock();
          } else if (task.status === 'paused' || task.status === 'error') {
            pumpDownloadTask(task, true);
          }
          return;
        }
        const removeBtn = e.target.closest('[data-dl-remove]');
        if (removeBtn) {
          const id = removeBtn.getAttribute('data-dl-remove');
          const task = STATE.downloadTasks.find(t => t.id === id);
          if (task) {
            if (task.controller) task.controller.abort();
            task.chunks = [];
          }
          STATE.downloadTasks = STATE.downloadTasks.filter(t => t.id !== id);
          renderDownloadDock();
        }
      });
    }
    if (btnDlClearDone) {
      btnDlClearDone.addEventListener('click', () => {
        STATE.downloadTasks = STATE.downloadTasks.filter(t => t.status !== 'done');
        renderDownloadDock();
      });
    }
    if (btnDlDockCollapse) {
      btnDlDockCollapse.addEventListener('click', () => {
        STATE.dlDockCollapsed = !STATE.dlDockCollapsed;
        renderDownloadDock();
      });
    }

    async function downloadImageFile(imageUrl, filename, totalSize = 0) {
      startResumableDownload({
        url: imageUrl,
        filename: filename || \`image-\${Date.now()}.png\`,
        totalSize: Number(totalSize || 0),
        mimeType: 'image/png',
      });
    }

    async function fetchImageAsPngBlob(imageUrl) {
      const res = await fetch(imageUrl);
      if (!res.ok) throw new Error('获取图片失败: ' + res.status);
      const blob = await res.blob();
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        const objUrl = URL.createObjectURL(blob);
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0);
          canvas.toBlob((b) => {
            if (b) resolve(b);
            else reject(new Error('PNG 转换失败'));
          }, 'image/png');
        };
        img.onerror = () => {
          URL.revokeObjectURL(objUrl);
          reject(new Error('图片解码失败'));
        };
        img.src = objUrl;
      });
    }

    async function copyImageToClipboard(imageUrl) {
      try {
        const isMac = /Macintosh|Mac OS X/i.test(navigator.userAgent);
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
        const shortcut = isMac ? '⌘V' : (isMobile ? '长按粘贴' : 'Ctrl+V');

        if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') {
          throw new Error('不支持剪贴板图片写入');
        }

        const pngPromise = fetchImageAsPngBlob(imageUrl);
        try {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngPromise })]);
        } catch (_) {
          const resolvedBlob = await pngPromise;
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': resolvedBlob })]);
        }

        haptic(10);
        showToast(\`图片已复制，可直接 \${shortcut} 粘贴\`, 'success');
        return true;
      } catch (_) {
        if (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)) {
          showToast('可点击图片打开大图后长按拷贝，或点分享按钮', 'info');
        } else {
          showToast('复制图片失败，请检查浏览器权限或保存原图', 'error');
        }
        return false;
      }
    }

    async function nativeShareItem({ title, text, imageUrl, fileName }) {
      if (!canNativeShare()) return;
      try {
        if (imageUrl) {
          const res = await fetch(imageUrl);
          const blob = await res.blob();
          const file = new File([blob], fileName || 'image.png', { type: blob.type || 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: title || fileName || "CF-TextRelay" });
            return;
          }
        }
        await navigator.share({ title: title || "CF-TextRelay", text: text || '' });
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          showToast('调起系统分享失败', 'error');
        }
      }
    }

    // ===== Lightbox + 1:1 Vertical Drag-to-Dismiss Gesture =====
    function openLightbox(imageUrl, filename) {
      STATE.currentLightboxImage = { url: imageUrl, filename };
      lightboxImg.src = imageUrl;
      lightboxContainer.style.transform = '';
      imageLightbox.style.backgroundColor = '';
      imageLightbox.classList.add('active');
      lightboxCopyText.textContent = '复制图片';
      btnLightboxShare.style.display = canNativeShare() ? 'inline-flex' : 'none';
    }

    function closeLightbox() {
      imageLightbox.classList.remove('active');
      lightboxImg.src = '';
      lightboxContainer.style.transform = '';
      imageLightbox.style.backgroundColor = '';
      STATE.currentLightboxImage = null;
    }

    btnCloseLightbox.addEventListener('click', closeLightbox);
    imageLightbox.addEventListener('click', (e) => {
      if (e.target === imageLightbox) closeLightbox();
    });

    btnLightboxCopy.addEventListener('click', async () => {
      if (!STATE.currentLightboxImage || btnLightboxCopy.disabled) return;
      btnLightboxCopy.disabled = true;
      lightboxCopyText.textContent = '转码中...';
      try {
        const ok = await copyImageToClipboard(STATE.currentLightboxImage.url);
        if (ok) {
          lightboxCopyText.textContent = '已复制';
          setTimeout(() => { lightboxCopyText.textContent = '复制图片'; }, 1800);
        } else {
          lightboxCopyText.textContent = '复制图片';
        }
      } finally {
        btnLightboxCopy.disabled = false;
      }
    });

    btnLightboxShare.addEventListener('click', () => {
      if (!STATE.currentLightboxImage) return;
      nativeShareItem({
        imageUrl: STATE.currentLightboxImage.url,
        fileName: STATE.currentLightboxImage.filename,
      });
    });

    btnLightboxDownload.addEventListener('click', () => {
      if (!STATE.currentLightboxImage) return;
      downloadImageFile(STATE.currentLightboxImage.url, STATE.currentLightboxImage.filename);
    });

    // Touch drag-down to dismiss Lightbox (Apple Fluid Interface 1:1 tracking)
    (function initLightboxSwipe() {
      let startY = 0;
      let dragging = false;
      let deltaY = 0;

      lightboxImg.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'touch') return;
        startY = e.clientY;
        deltaY = 0;
        dragging = true;
        lightboxContainer.style.transition = 'none';
        lightboxImg.setPointerCapture(e.pointerId);
      });

      lightboxImg.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        deltaY = e.clientY - startY;
        const scale = Math.max(0.86, 1 - Math.abs(deltaY) / 900);
        const alpha = Math.max(0.25, 0.84 - Math.abs(deltaY) / 420);
        lightboxContainer.style.transform = \`translate3d(0, \${deltaY}px, 0) scale(\${scale})\`;
        imageLightbox.style.backgroundColor = \`rgba(9, 9, 11, \${alpha})\`;
      });

      const finish = () => {
        if (!dragging) return;
        dragging = false;
        lightboxContainer.style.transition = 'transform 0.24s var(--ease-apple)';
        if (Math.abs(deltaY) > 110) {
          closeLightbox();
        } else {
          lightboxContainer.style.transform = '';
          imageLightbox.style.backgroundColor = '';
        }
      };

      lightboxImg.addEventListener('pointerup', finish);
      lightboxImg.addEventListener('pointercancel', finish);
    })();

    // Global Keyboard Shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (confirmModal.classList.contains('active')) { closeConfirmDialog(false); return; }
        if (imageLightbox.classList.contains('active')) { closeLightbox(); return; }
        if (timeDeleteModal.classList.contains('active')) { timeDeleteModal.classList.remove('active'); return; }
        if (shareCreateModal.classList.contains('active')) { shareCreateModal.classList.remove('active'); return; }
        if (sharesManagerModal.classList.contains('active')) { sharesManagerModal.classList.remove('active'); return; }
        if (iosInstallModal.classList.contains('active')) { iosInstallModal.classList.remove('active'); return; }
        if (STATE.searchQuery) {
          searchInput.value = '';
          STATE.searchQuery = '';
          btnSearchClear.style.display = 'none';
          renderFeed();
        }
      }
      if (e.key === '/' && STATE.authenticated && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        e.preventDefault();
        searchInput.focus();
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v' && STATE.authenticated) {
        const ae = document.activeElement;
        const isEditing = ae && (['INPUT', 'TEXTAREA'].includes(ae.tagName) || ae.isContentEditable);
        if (!isEditing) {
          e.preventDefault();
          quickSendFromClipboard();
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && STATE.pendingQueue.length > 0 && document.activeElement !== composerInput) {
        e.preventDefault();
        sendMessage();
      }
    });

    // ===== API Helper (HttpOnly Session Cookie + CSRF Header + ETag) =====
    async function apiRequest(endpoint, method = 'GET', body = null, isFormData = false, opts = {}) {
      const headers = {
        'X-Requested-With': 'CF-TextRelay',
      };
      if (!isFormData && body) {
        headers['Content-Type'] = 'application/json';
      }
      if (method === 'GET' && opts.etag) {
        headers['If-None-Match'] = opts.etag;
      }
      if (method !== 'GET') {
        STATE.lastEtag = '';
      }

      const res = await fetch(endpoint, {
        method,
        headers,
        credentials: 'same-origin',
        body: isFormData ? body : (body ? JSON.stringify(body) : null),
      });

      if (res.status === 304) {
        return { notModified: true, etag: res.headers.get('ETag') || opts.etag || '' };
      }

      if (res.status === 401) {
        handleSessionExpired();
        throw new Error('会话已失效，请重新解锁');
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '请求失败');
      }
      const nextEtag = res.headers.get('ETag');
      if (nextEtag) data._etag = nextEtag;
      return data;
    }

    function detectWebDeviceName() {
      const ua = navigator.userAgent || '';
      let os = 'Web';
      if (/Android/i.test(ua)) os = 'Android';
      else if (/iPhone/i.test(ua)) os = 'iPhone';
      else if (/iPad/i.test(ua)) os = 'iPad';
      else if (/Windows/i.test(ua)) os = 'Windows';
      else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
      else if (/Linux/i.test(ua)) os = 'Linux';
      let browser = '浏览器';
      if (ua.includes('Edg/')) browser = 'Edge';
      else if (ua.includes('Chrome/')) browser = 'Chrome';
      else if (ua.includes('Firefox/')) browser = 'Firefox';
      else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';
      const isPwa = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
      return \`\${os} · \${isPwa ? 'PWA' : browser}\`;
    }

    // ===== Auth & Cold Launch =====
    async function checkAuth() {
      try {
        const res = await fetch('/api/auth/me', {
          method: 'GET',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'CF-TextRelay' },
        });
        if (!res.ok) {
          STATE.authenticated = false;
          localStorage.removeItem(SNAPSHOT_KEY);
          showAuthScreen();
          return;
        }
        const me = await res.json();
        STATE.authenticated = true;
        STATE.currentSession = me.session || null;
        STATE.passwordHashed = !!me.password_hashed;
      } catch (_) {
        // Offline PWA fallback: allow browsing cached snapshot when offline
        if (!navigator.onLine) {
          const cached = loadLocalSnapshot();
          if (cached && cached.length > 0) {
            STATE.authenticated = true;
            showAppMain();
            STATE.messages = cached;
            updateCounts();
            renderFeed();
            setSyncStatus('offline', '离线浏览缓存');
            return;
          }
        }
        showAuthScreen();
        return;
      }

      showAppMain();
      const cached = loadLocalSnapshot();
      if (cached && cached.length > 0 && STATE.messages.length === 0) {
        STATE.messages = cached;
        updateCounts();
        renderFeed();
      }

      await fetchMessages(!!cached);
      startPolling();
      await consumeUrlAndShareActions();
    }

    function showAuthScreen() {
      authScreen.style.display = 'grid';
      appMain.style.display = 'none';
      stopPolling();
    }

    function showAppMain() {
      authScreen.style.display = 'none';
      appMain.style.display = 'flex';
    }

    async function handleLogin() {
      const password = authInput.value.trim();
      if (!password) {
        authInput.focus();
        return;
      }

      authBtn.disabled = true;
      authBtn.textContent = '正在解锁...';

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'CF-TextRelay',
          },
          body: JSON.stringify({
            password,
            client_type: 'web',
            device_name: detectWebDeviceName(),
          }),
        });
        const data = await res.json();

        if (res.ok && data.success) {
          STATE.authenticated = true;
          STATE.currentSession = data.session || null;
          STATE.passwordHashed = !!data.password_hashed;
          STATE.lastEtag = '';
          authInput.value = '';
          haptic(12);
          showToast('已安全解锁进入', 'success');
          showAppMain();
          await fetchMessages(false);
          startPolling();
          await consumeUrlAndShareActions();
        } else {
          shakeAuthCard();
          showToast(data.error || '密码错误', 'error');
        }
      } catch (_) {
        shakeAuthCard();
        showToast('网络连接异常，请重试', 'error');
      } finally {
        authBtn.disabled = false;
        authBtn.textContent = '解锁进入';
      }
    }

    function shakeAuthCard() {
      const card = document.querySelector('.auth-card');
      if (card) {
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
      }
    }

    function clearClientAuthState() {
      STATE.authenticated = false;
      STATE.currentSession = null;
      STATE.lastEtag = '';
      STATE.messages = [];
      localStorage.removeItem('sg_auth_token');
      localStorage.removeItem(SNAPSHOT_KEY);
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_AUTH_CACHE' });
      }
      stopPolling();
      const secModal = document.getElementById('securityModal');
      if (secModal) secModal.classList.remove('active');
      showAuthScreen();
    }

    function handleSessionExpired() {
      clearClientAuthState();
    }

    async function logout() {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'CF-TextRelay' },
        });
      } catch (_) {}
      clearClientAuthState();
      showToast('已安全锁定并注销会话', 'info');
    }

    authBtn.addEventListener('click', handleLogin);
    authInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleLogin();
    });
    btnLogout.addEventListener('click', () => {
      const secModal = document.getElementById('securityModal');
      if (secModal) {
        secModal.classList.add('active');
        loadSecurityCenter();
      }
    });

    // ===== Handle PWA Shortcuts & Android System Share Target =====
    async function consumeUrlAndShareActions() {
      const params = new URLSearchParams(window.location.search);
      let dirty = false;

      const shareText = params.get('share_text');
      if (shareText) {
        composerInput.value = shareText;
        composerInput.dispatchEvent(new Event('input'));
        showToast('已载入系统分享内容，点击发送即可同步', 'info');
        dirty = true;
      }

      if (params.get('shared') === '1' && 'caches' in window) {
        dirty = true;
        try {
          const cache = await caches.open('cf-textrelay-share-v1');
          const metaRes = await cache.match('/__shared-meta');
          if (metaRes) {
            const meta = await metaRes.json();
            if (meta.text) {
              composerInput.value = meta.text;
              composerInput.dispatchEvent(new Event('input'));
            }
            if (meta.hasFile) {
              const count = Math.max(1, Number(meta.fileCount || 1));
              const sharedFiles = [];
              for (let i = 0; i < count; i++) {
                const fileRes = (await cache.match('/__shared-file-' + i)) || (i === 0 ? await cache.match('/__shared-file') : null);
                if (fileRes) {
                  const blob = await fileRes.blob();
                  const name = decodeURIComponent(fileRes.headers.get('X-File-Name') || ('shared-file-' + (i + 1)));
                  sharedFiles.push(new File([blob], name, { type: blob.type || 'application/octet-stream' }));
                }
              }
              if (sharedFiles.length > 0) addPendingFiles(sharedFiles, true);
            }
            const keys = await cache.keys();
            await Promise.all(keys.map(k => cache.delete(k)));
            showToast('已接收分享内容，点击发送同步', 'success');
          }
        } catch (_) {}
      }

      const action = params.get('action');
      if (action === 'compose') {
        dirty = true;
        setTimeout(() => composerInput.focus(), 120);
      } else if (action === 'paste') {
        dirty = true;
        setTimeout(() => triggerPasteFromClipboard(), 150);
      } else if (action === 'image') {
        dirty = true;
        showToast('点击「图片」按钮即可拍照或选图', 'info');
      }

      if (dirty) {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, '', cleanUrl);
      }
    }

    // ===== Fetch & Sync Messages =====
    function getMsgKind(m) {
      if (m.type === 'image' || (m.content && m.content.startsWith('data:image/'))) return 'image';
      if (m.type === 'file' || m.file_key) return 'file';
      return 'text';
    }

    function updateCounts() {
      let textC = 0, imgC = 0, fileC = 0, starC = 0;
      if (STATE.typeCounts && STATE.totalCount >= STATE.messages.length) {
        textC = Number(STATE.typeCounts.text || 0);
        imgC = Number(STATE.typeCounts.image || 0);
        fileC = Number(STATE.typeCounts.file || 0);
        starC = Number(STATE.typeCounts.starred || 0);
      } else {
        for (const m of STATE.messages) {
          const k = getMsgKind(m);
          if (k === 'image') imgC++;
          else if (k === 'file') fileC++;
          else textC++;
          if (m.starred) starC++;
        }
      }
      const realTotal = Math.max(STATE.totalCount || 0, STATE.messages.length);
      msgCountBadge.textContent = \`\${realTotal} 条\`;
      document.getElementById('countAll').textContent = realTotal;
      const starCountEl = document.getElementById('countStarred');
      if (starCountEl) starCountEl.textContent = starC;
      document.getElementById('countText').textContent = textC;
      document.getElementById('countImage').textContent = imgC;
      document.getElementById('countFile').textContent = fileC;
      updateLoadMoreBar();
    }

    function updateLoadMoreBar() {
      const bar = document.getElementById('loadMoreBar');
      const info = document.getElementById('loadMoreInfo');
      const btnMore = document.getElementById('btnLoadMore');
      const btnAll = document.getElementById('btnLoadAll');
      if (!bar || !info || !btnMore || !btnAll) return;
      const remaining = Math.max(0, (STATE.totalCount || 0) - STATE.messages.length);
      if (STATE.hasMore && remaining > 0) {
        bar.classList.add('visible');
        info.textContent = \`已加载 \${STATE.messages.length} / \${STATE.totalCount} 条（还有 \${remaining} 条历史）\`;
        btnMore.disabled = STATE.loadingMore;
        btnAll.disabled = STATE.loadingMore;
        btnMore.textContent = STATE.loadingMore ? '加载中...' : \`加载更多 (+\${Math.min(500, remaining)})\`;
        btnAll.textContent = STATE.loadingMore ? '请稍候...' : \`加载全部 (\${STATE.totalCount} 条)\`;
      } else {
        bar.classList.remove('visible');
      }
    }

    async function fetchMessages(silent = false) {
      if (!navigator.onLine) {
        setSyncStatus('offline', '离线浏览缓存');
        return;
      }
      if (silent) {
        const nowTs = Date.now();
        if (nowTs - (STATE.lastSilentSyncAt || 0) < 600) return;
        STATE.lastSilentSyncAt = nowTs;
      } else {
        setSyncStatus('syncing', '正在同步...');
      }

      try {
        if (!silent) STATE.lastEtag = '';
        const queryLimit = STATE.loadedLimit || 1000;
        const data = await apiRequest(\`/api/messages?limit=\${queryLimit}&offset=0\`, 'GET', null, false, {
          etag: silent ? STATE.lastEtag : '',
        });
        if (data && data.notModified) {
          setSyncStatus('ready', '多端同步已就绪');
          return;
        }
        if (data && data._etag) STATE.lastEtag = data._etag;
        STATE.messages = data.messages || [];
        STATE.totalCount = Number(data.total_count ?? STATE.messages.length);
        if (data.type_counts) STATE.typeCounts = data.type_counts;
        STATE.hasMore = Boolean(data.has_more ?? (STATE.messages.length < STATE.totalCount));
        if (data.share_domain) STATE.shareDomain = data.share_domain;
        STATE.activeSharesTotal = Number(data.active_shares_total || 0);
        if (sharesHeaderDot) {
          sharesHeaderDot.style.display = STATE.activeSharesTotal > 0 ? 'block' : 'none';
        }
        saveLocalSnapshot(STATE.messages);
        updateCounts();
        renderFeed();
        setSyncStatus('ready', '多端同步已就绪');
      } catch (err) {
        if (!navigator.onLine) {
          setSyncStatus('offline', '离线浏览缓存');
        } else {
          setSyncStatus('error', '同步中断');
          if (!silent) showToast(err.message, 'error');
        }
      }
    }

    async function loadMoreHistory(loadAll = false) {
      if (STATE.loadingMore || !STATE.hasMore) return;
      STATE.loadingMore = true;
      updateLoadMoreBar();
      try {
        const offset = STATE.messages.length;
        const nextChunk = loadAll ? Math.max(STATE.totalCount - offset, 500) : 500;
        const data = await apiRequest(\`/api/messages?limit=\${nextChunk}&offset=\${offset}\`, 'GET');
        const incoming = data.messages || [];
        if (incoming.length > 0) {
          const seen = new Set(STATE.messages.map(m => m.id));
          for (const m of incoming) {
            if (!seen.has(m.id)) {
              STATE.messages.push(m);
              seen.add(m.id);
            }
          }
        }
        STATE.totalCount = Number(data.total_count ?? STATE.messages.length);
        if (data.type_counts) STATE.typeCounts = data.type_counts;
        STATE.hasMore = Boolean(data.has_more ?? (STATE.messages.length < STATE.totalCount));
        STATE.loadedLimit = Math.max(STATE.loadedLimit, STATE.messages.length);
        STATE.lastEtag = '';
        saveLocalSnapshot(STATE.messages);
        updateCounts();
        renderFeed(true);
      } catch (err) {
        showToast('加载更多历史失败: ' + err.message, 'error');
      } finally {
        STATE.loadingMore = false;
        updateLoadMoreBar();
      }
    }

    function getAdaptivePollDelayMs() {
      const idleMs = Date.now() - (STATE.lastActivityAt || 0);
      if (idleMs < 120000) return 10000;   // 活跃交互 2 分钟内：10 秒极速同步
      if (idleMs < 600000) return 30000;   // 静置 2~10 分钟：30 秒
      return 60000;                        // 长时间挂机：60 秒低功耗保活
    }

    function canPollInForeground() {
      return Boolean(
        STATE.authenticated &&
        navigator.onLine &&
        !document.hidden &&
        !STATE.trayHidden &&
        document.hasFocus()
      );
    }

    function scheduleNextPoll() {
      stopPolling();
      if (!canPollInForeground()) return;
      STATE.pollingInterval = setTimeout(async () => {
        STATE.pollingInterval = null;
        if (!canPollInForeground()) return;
        await fetchMessages(true);
        scheduleNextPoll();
      }, getAdaptivePollDelayMs());
    }

    function startPolling() {
      scheduleNextPoll();
    }

    function stopPolling() {
      if (STATE.pollingInterval) {
        clearTimeout(STATE.pollingInterval);
        STATE.pollingInterval = null;
      }
    }

    function markUserActivity() {
      const prevIdle = Date.now() - (STATE.lastActivityAt || 0);
      STATE.lastActivityAt = Date.now();
      // 从长时间静置恢复活跃时，重新按 10s 节奏调度
      if (prevIdle >= 120000 && canPollInForeground()) {
        scheduleNextPoll();
      }
    }

    ['pointerdown', 'keydown', 'input'].forEach((evt) => {
      window.addEventListener(evt, markUserActivity, { passive: true });
    });

    // 供 Windows 原生托盘客户端隐藏/唤起时调用：藏进托盘彻底停轮询与动画，唤起秒同步
    function syncAppPausedClass() {
      const paused = Boolean(STATE.trayHidden || document.hidden);
      document.documentElement.classList.toggle('app-paused', paused);
    }

    window.__textRelayOnTrayStateChange = (hidden) => {
      STATE.trayHidden = Boolean(hidden);
      syncAppPausedClass();
      if (STATE.trayHidden) {
        stopPolling();
      } else {
        STATE.lastActivityAt = Date.now();
        if (STATE.authenticated) {
          fetchMessages(true).finally(() => scheduleNextPoll());
        }
      }
    };

    document.addEventListener('visibilitychange', () => {
      syncAppPausedClass();
      if (document.hidden) {
        stopPolling();
      } else if (STATE.authenticated && !STATE.trayHidden) {
        STATE.lastActivityAt = Date.now();
        fetchMessages(true).finally(() => scheduleNextPoll());
      }
    });

    window.addEventListener('focus', () => {
      if (STATE.authenticated && !STATE.trayHidden) {
        STATE.lastActivityAt = Date.now();
        fetchMessages(true).finally(() => scheduleNextPoll());
      }
    });

    window.addEventListener('blur', () => {
      stopPolling();
    });

    let lastColCount = getColumnCount();
    window.addEventListener('resize', () => {
      const now = getColumnCount();
      if (now !== lastColCount) {
        lastColCount = now;
        syncComposerPlacement();
        if (STATE.authenticated) renderFeed(true);
      }
    });

    btnRefresh.addEventListener('click', () => {
      const svg = btnRefresh.querySelector('svg');
      if (svg) {
        svg.style.transition = 'transform 0.35s var(--ease-apple)';
        svg.style.transform = 'rotate(180deg)';
        setTimeout(() => { svg.style.transform = ''; }, 360);
      }
      haptic(8);
      fetchMessages(false);
    });

    // ===== Standalone / Mobile Pull-to-Refresh (Rubber-band Physics) =====
    (function initPullToRefresh() {
      let startY = 0;
      let startX = 0;
      let pulling = false;
      let pullDist = 0;
      let refreshing = false;

      function rubberband(d, dim = 120, k = 0.52) {
        return (d * dim * k) / (dim + k * Math.abs(d));
      }

      window.addEventListener('touchstart', (e) => {
        if (refreshing || !STATE.authenticated) return;
        if (window.scrollY > 2) return;
        const tag = e.target && e.target.tagName;
        if (tag === 'TEXTAREA' || tag === 'INPUT') return;
        if (e.target.closest('.modal-overlay.active') || e.target.closest('.lightbox-overlay.active')) return;
        startY = e.touches[0].clientY;
        startX = e.touches[0].clientX;
        pullDist = 0;
        pulling = true;
        ptrIndicator.classList.remove('releasing', 'spinning');
      }, { passive: true });

      window.addEventListener('touchmove', (e) => {
        if (!pulling || refreshing) return;
        const dy = e.touches[0].clientY - startY;
        const dx = Math.abs(e.touches[0].clientX - startX);
        if (dy <= 0 || dx > dy || window.scrollY > 2) {
          if (pullDist === 0) { pulling = false; return; }
        }
        if (dy > 8) {
          pullDist = rubberband(dy - 8);
          const progress = Math.min(1, pullDist / 52);
          ptrIndicator.style.opacity = String(progress);
          ptrIndicator.style.transform = \`translate3d(-50%, \${pullDist - 36}px, 0) scale(\${0.88 + 0.12 * progress})\`;
          ptrSpinner.style.transform = \`rotate(\${pullDist * 4}deg)\`;
          const ready = pullDist >= 52;
          if (ready && ptrText.textContent !== '松开立即同步') {
            ptrText.textContent = '松开立即同步';
            haptic(8);
          } else if (!ready && ptrText.textContent !== '下拉同步') {
            ptrText.textContent = '下拉同步';
          }
        }
      }, { passive: true });

      window.addEventListener('touchend', async () => {
        if (!pulling) return;
        pulling = false;
        ptrIndicator.classList.add('releasing');

        if (pullDist >= 52 && !refreshing) {
          refreshing = true;
          ptrIndicator.classList.add('spinning');
          ptrText.textContent = '同步中...';
          ptrIndicator.style.opacity = '1';
          ptrIndicator.style.transform = 'translate3d(-50%, 8px, 0) scale(1)';
          await fetchMessages(false);
          setTimeout(() => {
            ptrIndicator.style.opacity = '0';
            ptrIndicator.style.transform = 'translate3d(-50%, -48px, 0) scale(0.85)';
            ptrIndicator.classList.remove('spinning');
            refreshing = false;
            pullDist = 0;
          }, 260);
        } else {
          ptrIndicator.style.opacity = '0';
          ptrIndicator.style.transform = 'translate3d(-50%, -48px, 0) scale(0.85)';
          pullDist = 0;
        }
      }, { passive: true });
    })();

    // ===== Upload Engine: Small File XHR (Speed/ETA) + >8MB R2 Multipart Resumable =====
    function uploadWithProgress(formData, onProgress, onXhr) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        if (onXhr) onXhr(xhr);
        xhr.open('POST', '/api/messages');
        xhr.withCredentials = true;
        xhr.setRequestHeader('X-Requested-With', 'CF-TextRelay');
        xhr.timeout = 15 * 60 * 1000;
        const samples = [{ t: performance.now(), b: 0 }];
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && onProgress) {
            const now = performance.now();
            samples.push({ t: now, b: e.loaded });
            while (samples.length > 2 && now - samples[0].t > 1600) samples.shift();
            const dt = (now - samples[0].t) / 1000;
            const speedBps = dt >= 0.15 ? Math.max(0, (e.loaded - samples[0].b) / dt) : 0;
            const etaSec = speedBps > 0 ? Math.max(0, (e.total - e.loaded) / speedBps) : 0;
            onProgress({
              pct: Math.min(99, Math.round((e.loaded / e.total) * 100)),
              speedBps,
              etaSec,
              loaded: e.loaded,
              total: e.total,
            });
          }
        };
        xhr.onload = () => {
          STATE.lastEtag = '';
          let data = {};
          try { data = JSON.parse(xhr.responseText); } catch (_) {}
          if (xhr.status === 401) { handleSessionExpired(); reject(new Error('会话已失效，请重新解锁')); return; }
          if (xhr.status >= 200 && xhr.status < 300) resolve(data);
          else reject(new Error(data.error || ('上传失败 (HTTP ' + xhr.status + ')')));
        };
        xhr.onabort = () => reject(new Error(UPLOAD_ABORTED_ERR));
        xhr.onerror = () => reject(new Error('网络中断，上传失败'));
        xhr.ontimeout = () => reject(new Error('上传超时，请重试'));
        xhr.send(formData);
      });
    }

    function uploadSinglePartXhr(url, blob, item, onPartProgress) {
      return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        item.activeXhrs = item.activeXhrs || [];
        item.activeXhrs.push(xhr);
        const cleanup = () => {
          item.activeXhrs = (item.activeXhrs || []).filter(x => x !== xhr);
        };
        xhr.open('PUT', url);
        xhr.withCredentials = true;
        xhr.setRequestHeader('X-Requested-With', 'CF-TextRelay');
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.timeout = 5 * 60 * 1000;
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && onPartProgress) onPartProgress(e.loaded);
        };
        xhr.onload = () => {
          cleanup();
          let data = {};
          try { data = JSON.parse(xhr.responseText); } catch (_) {}
          if (xhr.status === 401) { handleSessionExpired(); reject(new Error('会话已失效，请重新解锁')); return; }
          if (xhr.status >= 200 && xhr.status < 300 && data.etag) {
            resolve(data);
          } else {
            const err = new Error(data.error || ('分片上传失败 (HTTP ' + xhr.status + ')'));
            err.httpStatus = xhr.status;
            reject(err);
          }
        };
        xhr.onabort = () => {
          cleanup();
          if (item.aborted) reject(new Error(UPLOAD_ABORTED_ERR));
          else if (item.paused) reject(new Error(UPLOAD_PAUSED_ERR));
          else reject(new Error('分片上传已中止'));
        };
        xhr.onerror = () => { cleanup(); reject(new Error('网络抖动，分片上传中断')); };
        xhr.ontimeout = () => { cleanup(); reject(new Error('分片上传超时')); };
        xhr.send(blob);
      });
    }

    async function uploadFileMultipartResumable(item, caption, onProgress, allowReinit = true) {
      const file = item.file;
      item.paused = false;
      item.aborted = false;
      item.activeXhrs = [];

      let ck = readUploadCheckpoint(file);
      let resumedFromCk = false;

      if (!ck) {
        const initRes = await apiRequest('/api/uploads/init', 'POST', {
          file_name: file.name || 'file',
          file_size: file.size,
          mime_type: file.type || 'application/octet-stream',
        });
        const chunkSize = Number(initRes.chunk_size || MULTIPART_CHUNK_SIZE);
        const totalParts = Math.max(1, Math.ceil(file.size / chunkSize));
        ck = {
          uploadId: initRes.upload_id,
          fileKey: initRes.file_key,
          chunkSize,
          totalParts,
          uploadedParts: {},
        };
        writeUploadCheckpoint(file, ck);
      } else {
        resumedFromCk = Object.keys(ck.uploadedParts || {}).length > 0;
        if (resumedFromCk) {
          const pct = Math.round((Object.keys(ck.uploadedParts).length / ck.totalParts) * 100);
          showToast(\`检测到断点，正从 \${pct}% 继续上传 \${file.name}\`, 'info');
        }
      }

      const chunkSize = ck.chunkSize || MULTIPART_CHUNK_SIZE;
      const totalParts = ck.totalParts || Math.max(1, Math.ceil(file.size / chunkSize));
      const uploadedParts = ck.uploadedParts || {};
      const partSizes = {};
      const partLoaded = {};
      const pendingNumbers = [];

      for (let p = 1; p <= totalParts; p++) {
        const start = (p - 1) * chunkSize;
        const end = Math.min(file.size, start + chunkSize);
        const len = end - start;
        partSizes[p] = len;
        if (uploadedParts[String(p)]) {
          partLoaded[p] = len;
        } else {
          partLoaded[p] = 0;
          pendingNumbers.push(p);
        }
      }

      const calcTotalLoaded = () => {
        let sum = 0;
        for (let p = 1; p <= totalParts; p++) sum += (partLoaded[p] || 0);
        return Math.min(file.size, sum);
      };

      const initialLoaded = calcTotalLoaded();
      const samples = [{ t: performance.now(), b: initialLoaded }];
      let lastReportAt = 0;

      const emitProgress = (force = false) => {
        const now = performance.now();
        if (!force && now - lastReportAt < 90) return;
        lastReportAt = now;
        const loaded = calcTotalLoaded();
        samples.push({ t: now, b: loaded });
        while (samples.length > 2 && now - samples[0].t > 1800) samples.shift();
        const dt = (now - samples[0].t) / 1000;
        const speedBps = dt >= 0.2 ? Math.max(0, (loaded - samples[0].b) / dt) : 0;
        const etaSec = speedBps > 0 ? Math.max(0, (file.size - loaded) / speedBps) : 0;
        const pct = Math.min(99, Math.round((loaded / Math.max(1, file.size)) * 100));
        if (onProgress) onProgress({ pct, speedBps, etaSec, loaded, total: file.size });
      };

      emitProgress(true);

      let cursor = 0;
      let fatalErr = null;
      let needReinit = false;
      const CONCURRENCY = 2;

      async function worker() {
        while (cursor < pendingNumbers.length && !fatalErr && !item.paused && !item.aborted) {
          const partNumber = pendingNumbers[cursor++];
          const start = (partNumber - 1) * chunkSize;
          const end = Math.min(file.size, start + chunkSize);
          const slice = file.slice(start, end);
          const url = \`/api/uploads/part?upload_id=\${encodeURIComponent(ck.uploadId)}&key=\${encodeURIComponent(ck.fileKey)}&part_number=\${partNumber}\`;

          let attempt = 0;
          while (attempt < 3) {
            if (item.aborted) throw new Error(UPLOAD_ABORTED_ERR);
            if (item.paused) throw new Error(UPLOAD_PAUSED_ERR);
            try {
              partLoaded[partNumber] = 0;
              const res = await uploadSinglePartXhr(url, slice, item, (loadedInPart) => {
                partLoaded[partNumber] = Math.min(partSizes[partNumber], loadedInPart);
                emitProgress(false);
              });
              partLoaded[partNumber] = partSizes[partNumber];
              uploadedParts[String(partNumber)] = res.etag;
              ck.uploadedParts = uploadedParts;
              writeUploadCheckpoint(file, ck);
              emitProgress(true);
              break;
            } catch (err) {
              if (err && (err.message === UPLOAD_PAUSED_ERR || err.message === UPLOAD_ABORTED_ERR)) {
                partLoaded[partNumber] = 0;
                throw err;
              }
              // 若复用的 R2 uploadId 已过期失效，清断点后允许自动重建一次
              if (resumedFromCk && allowReinit && err && (err.httpStatus === 404 || err.httpStatus === 400 || /NoSuchUpload|invalid|expired/i.test(err.message || ''))) {
                needReinit = true;
                throw err;
              }
              attempt++;
              partLoaded[partNumber] = 0;
              if (attempt >= 3) throw err;
              const delayMs = 800 * Math.pow(2, attempt - 1);
              await new Promise(r => setTimeout(r, delayMs));
            }
          }
        }
      }

      const workers = Array.from({ length: Math.min(CONCURRENCY, Math.max(1, pendingNumbers.length)) }, () =>
        worker().catch((err) => {
          if (!fatalErr) fatalErr = err;
        })
      );
      await Promise.all(workers);

      if (needReinit && allowReinit && !item.paused && !item.aborted) {
        clearUploadCheckpoint(file);
        return uploadFileMultipartResumable(item, caption, onProgress, false);
      }

      if (item.aborted) throw new Error(UPLOAD_ABORTED_ERR);
      if (item.paused) throw new Error(UPLOAD_PAUSED_ERR);
      if (fatalErr) throw fatalErr;

      const orderedParts = [];
      for (let p = 1; p <= totalParts; p++) {
        const etag = uploadedParts[String(p)];
        if (!etag) throw new Error(\`缺少第 \${p} 片校验信息，请重试续传\`);
        orderedParts.push({ partNumber: p, etag });
      }

      const doneRes = await apiRequest('/api/uploads/complete', 'POST', {
        upload_id: ck.uploadId,
        file_key: ck.fileKey,
        file_name: file.name || 'file',
        file_size: file.size,
        mime_type: file.type || 'application/octet-stream',
        content: caption || '',
        parts: orderedParts,
      });

      clearUploadCheckpoint(file);
      if (onProgress) onProgress({ pct: 100, speedBps: 0, etaSec: 0, loaded: file.size, total: file.size });
      return doneRes;
    }

    async function uploadFileSmart(item, caption, onProgress) {
      if (item.file.size > MULTIPART_THRESHOLD) {
        return uploadFileMultipartResumable(item, caption, onProgress);
      }
      const formData = new FormData();
      formData.append('file', item.file);
      if (caption) formData.append('content', caption);
      item.activeXhrs = [];
      return uploadWithProgress(formData, onProgress, (xhr) => {
        item.activeXhrs = [xhr];
      });
    }

    function updatePendingItemDomProgress(item, progressInfo, prefixLabel = '') {
      item.progress = progressInfo.pct;
      item.speedBps = progressInfo.speedBps || 0;
      item.etaSec = progressInfo.etaSec || 0;
      btnSendLabel.textContent = prefixLabel ? \`\${prefixLabel} \${item.progress}%\` : \`\${item.progress}%\`;
      const tile = pendingQueueWrap.querySelector(\`[data-qid="\${item.id}"]\`);
      if (tile) {
        const ov = tile.querySelector('.pending-tile-overlay');
        if (ov) ov.textContent = item.progress + '%';
        const fill = tile.querySelector('.pending-tile-bar-fill, .upload-progress-fill');
        if (fill) fill.style.width = item.progress + '%';
        const sz = tile.querySelector('.pending-image-size');
        if (sz) sz.textContent = formatPendingSubText(item);
      }
    }

    async function sendMessage() {
      const content = composerInput.value.trim();
      const queueCount = STATE.pendingQueue.length;

      if (!content && queueCount === 0) return;
      if (STATE.isSubmitting) return;

      STATE.isSubmitting = true;
      btnSend.disabled = true;

      let sentImages = 0;
      let sentFiles = 0;
      let sentText = false;
      let failedCount = 0;
      let pausedCount = 0;

      try {
        if (queueCount === 0) {
          btnSendLabel.textContent = '发送中';
          await apiRequest('/api/messages', 'POST', { content });
          sentText = true;
          composerInput.value = '';
          composerInput.classList.remove('has-content');
          composerInput.style.height = 'auto';
          charCount.textContent = '0 字符';
        } else if (queueCount === 1) {
          const item = STATE.pendingQueue[0];
          item.status = 'uploading';
          item.progress = Math.max(getUploadCheckpointPct(item.file), 1);
          item.speedBps = 0;
          item.etaSec = 0;
          item.errorMsg = '';
          renderPendingQueue();
          btnSendLabel.textContent = item.progress + '%';

          try {
            await uploadFileSmart(item, content, (info) => updatePendingItemDomProgress(item, info));
            if (item.kind === 'image') sentImages++;
            else sentFiles++;
            if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
            STATE.pendingQueue = [];
            composerInput.value = '';
            composerInput.classList.remove('has-content');
            composerInput.style.height = 'auto';
            charCount.textContent = '0 字符';
          } catch (err) {
            if (err && err.message === UPLOAD_PAUSED_ERR) {
              item.status = 'paused';
              pausedCount++;
            } else if (err && err.message === UPLOAD_ABORTED_ERR) {
              if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
              STATE.pendingQueue = STATE.pendingQueue.filter(x => x.id !== item.id);
            } else {
              item.status = 'error';
              const ckPct = getUploadCheckpointPct(item.file);
              item.errorMsg = ckPct > 0
                ? \`网络中断，已保留断点 \${ckPct}%（点发送续传）\`
                : (err.message || '上传失败');
              failedCount++;
            }
          }
        } else {
          if (content) {
            btnSendLabel.textContent = '发文本';
            await apiRequest('/api/messages', 'POST', { content });
            sentText = true;
            composerInput.value = '';
            composerInput.classList.remove('has-content');
            composerInput.style.height = 'auto';
            charCount.textContent = '0 字符';
          }

          const snapshot = [...STATE.pendingQueue];
          const total = snapshot.length;
          for (let i = 0; i < total; i++) {
            const item = snapshot[i];
            if (!STATE.pendingQueue.some(x => x.id === item.id)) continue;
            item.status = 'uploading';
            item.progress = Math.max(getUploadCheckpointPct(item.file), 1);
            item.speedBps = 0;
            item.etaSec = 0;
            item.errorMsg = '';
            renderPendingQueue();
            btnSendLabel.textContent = \`\${i + 1}/\${total}\`;

            try {
              await uploadFileSmart(item, '', (info) => updatePendingItemDomProgress(item, info, \`\${i + 1}/\${total}\`));
              if (item.kind === 'image') sentImages++;
              else sentFiles++;
              const remIdx = STATE.pendingQueue.findIndex(x => x.id === item.id);
              if (remIdx !== -1) {
                const [doneItem] = STATE.pendingQueue.splice(remIdx, 1);
                if (doneItem && doneItem.previewUrl) URL.revokeObjectURL(doneItem.previewUrl);
              }
              renderPendingQueue();
            } catch (err) {
              if (err && err.message === UPLOAD_PAUSED_ERR) {
                item.status = 'paused';
                pausedCount++;
                renderPendingQueue();
              } else if (err && err.message === UPLOAD_ABORTED_ERR) {
                const remIdx = STATE.pendingQueue.findIndex(x => x.id === item.id);
                if (remIdx !== -1) {
                  const [abItem] = STATE.pendingQueue.splice(remIdx, 1);
                  if (abItem && abItem.previewUrl) URL.revokeObjectURL(abItem.previewUrl);
                }
                renderPendingQueue();
              } else {
                item.status = 'error';
                const ckPct = getUploadCheckpointPct(item.file);
                item.errorMsg = ckPct > 0
                  ? \`网络中断，已保留断点 \${ckPct}%（点发送续传）\`
                  : (err.message || '上传失败');
                failedCount++;
                renderPendingQueue();
              }
            }
          }
        }

        const okParts = [];
        if (sentImages > 0) okParts.push(\`\${sentImages} 张图片\`);
        if (sentFiles > 0) okParts.push(\`\${sentFiles} 个文件\`);
        if (sentText) okParts.push('1 条文本');

        if (okParts.length > 0) {
          haptic(10);
          STATE.renderedBatchLimit = RENDER_BATCH_STEP;
          await fetchMessages(true);
        }

        if (failedCount > 0 && okParts.length > 0) {
          showToast(\`已同步 \${okParts.join('、')}，另有 \${failedCount} 项中断（已存断点可续传）\`, 'error');
        } else if (failedCount > 0) {
          showToast(\`\${failedCount} 项上传中断，断点进度已保留，恢复网络后点发送即可续传\`, 'error');
        } else if (pausedCount > 0 && okParts.length === 0) {
          // 暂停动作已在点击暂停时提示
        } else if (okParts.length > 0) {
          showToast(
            queueCount > 1 ? \`已自动分开同步：\${okParts.join('、')}\` : \`已同步 \${okParts.join('、')}\`,
            'success'
          );
        }
      } catch (err) {
        showToast('发送失败: ' + err.message, 'error');
      } finally {
        STATE.isSubmitting = false;
        btnSend.disabled = false;
        renderPendingQueue();
        updateSendButtonIdleLabel();
      }
    }

    btnSend.addEventListener('click', sendMessage);
    composerInput.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        sendMessage();
      }
    });

    // ===== Formatting & Heuristics =====
    function formatTime(timestamp) {
      const diff = Date.now() - timestamp;
      const s = Math.floor(diff / 1000);
      const m = Math.floor(s / 60);
      const h = Math.floor(m / 60);
      const d = Math.floor(h / 24);

      if (s < 20) return '刚刚';
      if (s < 60) return \`\${s} 秒前\`;
      if (m < 60) return \`\${m} 分钟前\`;
      if (h < 24) return \`\${h} 小时前\`;
      if (d === 1) return '昨天 ' + new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (d < 7) return \`\${d} 天前\`;
      return new Date(timestamp).toLocaleString([], { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    function escapeHtml(text) {
      if (!text) return '';
      return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function looksLikeCode(text) {
      if (!text || text.length < 18) return false;
      if (/^\\s*(\\{[\\s\\S]*\\}|\\[[\\s\\S]*\\])\\s*$/.test(text) && text.includes(':')) return true;
      const codeSignals = [
        /^\\s*(import |export |const |let |function |class |def |fn |SELECT |CREATE TABLE |<!DOCTYPE |#include )/m,
        /^\\s*(\\$ |sudo |docker |kubectl |git |curl |ssh |npm |pnpm )/m,
        /[{};]\\s*\\n.*[{}();]/,
      ];
      return codeSignals.some(re => re.test(text));
    }

    function isClampCandidate(text) {
      if (!text) return false;
      const lines = text.split('\\n').length;
      return text.length > 260 || lines > 6;
    }

    function escapeAndLinkify(text, isCode) {
      if (!text) return '';
      const escaped = escapeHtml(text);
      if (isCode) return escaped;

      const urlRegex = /(https?:\\/\\/[^\\s<>&"']+)/gi;
      return escaped.replace(urlRegex, (url) => {
        let cleanUrl = url;
        let suffix = '';
        while (/[.,;:!?)]$/.test(cleanUrl)) {
          suffix = cleanUrl.slice(-1) + suffix;
          cleanUrl = cleanUrl.slice(0, -1);
        }
        return \`<a href="\${cleanUrl}" target="_blank" rel="noopener noreferrer" class="msg-url-chip" title="\${cleanUrl}">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" style="flex-shrink:0;">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">\${cleanUrl.replace(/^https?:\\/\\//i, '')}</span>
        </a>\${suffix}\`;
      });
    }

    function getMessageImageUrl(msg) {
      if (msg.file_key) {
        return \`/api/files/\${encodeURIComponent(msg.file_key)}\`;
      }
      if (msg.content && msg.content.startsWith('data:image/')) {
        return msg.content;
      }
      return '';
    }

    // ===== Stream Feed Rendering (Signature-Guarded, Height-Balanced Masonry) =====
    let lastRenderKey = '';
    let renderedIds = new Set();

    function getFilteredMessages() {
      return STATE.messages.filter(m => {
        const kind = getMsgKind(m);
        if (STATE.filterType === 'starred') {
          if (!m.starred) return false;
        } else if (STATE.filterType !== 'all' && kind !== STATE.filterType) {
          return false;
        }
        if (STATE.searchQuery) {
          const q = STATE.searchQuery.toLowerCase();
          if (q === '图片' || q === '[图片]' || q === 'image') return kind === 'image';
          const matchContent = m.content && !m.content.startsWith('data:image/') && m.content.toLowerCase().includes(q);
          const matchName = m.file_name && m.file_name.toLowerCase().includes(q);
          return matchContent || matchName;
        }
        return true;
      });
    }

    function buildRenderKey() {
      const sig = STATE.messages.map(m => \`\${m.id}:\${m.pinned || 0}:\${m.starred || 0}:\${m.share_count || 0}:\${m.created_at}:\${m.file_name || ''}\`).join(',');
      const exp = Array.from(STATE.expandedIds).sort().join(',');
      return \`\${sig}|\${STATE.filterType}|\${STATE.searchQuery}|\${STATE.selectMode ? 1 : 0}|\${getColumnCount()}|\${STATE.renderedBatchLimit}|\${exp}\`;
    }

    function syncSelectionState() {
      document.querySelectorAll('.msg-card').forEach(card => {
        const on = STATE.selectedIds.has(card.getAttribute('data-id'));
        card.classList.toggle('selected', on);
        const cb = card.querySelector('.item-select-cb');
        if (cb) cb.checked = on;
      });
      updateSelectionBar();
    }

    function estimateCardHeight(msg) {
      const kind = getMsgKind(msg);
      if (kind === 'image') return 295 + (msg.content && !msg.content.startsWith('data:image/') ? 55 : 0);
      const len = (msg.content || '').length;
      const fileExtra = kind === 'file' ? 68 : 0;
      if (!len) return 80 + fileExtra;
      if (STATE.expandedIds.has(msg.id)) return Math.min(900, 95 + fileExtra + Math.ceil(len / 36) * 22);
      const lines = Math.min(8, Math.max(1, Math.ceil(len / 38), (msg.content || '').split('\\n').length));
      return 86 + fileExtra + lines * 22;
    }

    function renderFeed(force = false) {
      syncComposerPlacement();
      const renderKey = buildRenderKey();
      if (!force && renderKey === lastRenderKey) {
        syncSelectionState();
        return;
      }
      lastRenderKey = renderKey;

      const filtered = getFilteredMessages();
      if (filtered.length === 0) {
        renderEmptyState();
        if (renderBatchSentinel) renderBatchSentinel.classList.remove('visible');
        updateSelectionBar();
        return;
      }

      const shareSupported = canNativeShare();
      const visibleSlice = filtered.slice(0, STATE.renderedBatchLimit);

      const items = visibleSlice.map(msg => {
        const isSelected = STATE.selectedIds.has(msg.id);
        const kind = getMsgKind(msg);
        const isImage = kind === 'image';
        const isFile = kind === 'file';
        const isPinned = !!msg.pinned;
        const isStarred = !!msg.starred;
        const shareCount = Number(msg.share_count || (msg.shares ? msg.shares.length : 0));
        const isExpanded = STATE.expandedIds.has(msg.id);
        const imageUrl = isImage ? getMessageImageUrl(msg) : '';
        const fileName = msg.file_name || (isImage ? 'image.png' : 'file.txt');
        const safeFileName = escapeHtml(fileName);
        const extMatch = fileName.match(/\\.([a-zA-Z0-9]{1,6})$/);
        const fileExt = escapeHtml((extMatch ? extMatch[1] : 'FILE').slice(0, 5).toUpperCase());
        const fileUrl = isFile && msg.file_key
          ? (\`/api/files/\${encodeURIComponent(msg.file_key)}?download=\${encodeURIComponent(fileName)}\`)
          : '';
        const fileSizeNum = Number(msg.file_size || 0);

        const rawText = (msg.content && !msg.content.startsWith('data:image/')) ? msg.content : '';
        const hasTextBody = rawText.trim().length > 0;
        const isCode = hasTextBody && looksLikeCode(rawText);
        const clampable = hasTextBody && isClampCandidate(rawText);

        let tagInner = \`<span class="msg-tag-text">\${rawText.length} 字</span>\`;
        if (isImage) {
          tagInner = \`
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            <span class="msg-tag-text">图片\${msg.file_size ? ' · ' + formatBytes(msg.file_size) : ''}</span>
          \`;
        } else if (isFile) {
          tagInner = \`
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="flex-shrink:0;" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
            </svg>
            <span class="msg-tag-text">文件\${hasTextBody ? ' · ' + rawText.length + ' 字' : ''}</span>
          \`;
        }

        const html = \`
          <article class="msg-card\${isPinned ? ' is-pinned' : ''}\${isStarred ? ' is-starred' : ''}\${isSelected ? ' selected' : ''}\${renderedIds.size > 0 && !renderedIds.has(msg.id) ? ' card-enter' : ''}" data-id="\${msg.id}">
            <div class="msg-header">
              <div class="msg-meta">
                \${STATE.selectMode ? \`<input type="checkbox" class="msg-checkbox item-select-cb" data-id="\${msg.id}" \${isSelected ? 'checked' : ''} aria-label="选择此条记录">\` : ''}
                \${isPinned ? \`<span class="pin-badge" title="已置顶"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M16 3a1 1 0 0 1 .7.3l4 4a1 1 0 0 1-.45 1.66l-4.12 1.03-2.7 2.7.92 4.6a1 1 0 0 1-1.69.9L9 14.54l-4.3 4.3a1 1 0 0 1-1.4-1.42L7.58 13.1 3.93 9.46a1 1 0 0 1 .9-1.69l4.6.92 2.7-2.7 1.03-4.12A1 1 0 0 1 14.13 1.1L16 3z"/></svg></span>\` : ''}
                \${isStarred ? \`<span class="star-badge" title="已收藏"><svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></span>\` : ''}
                <span class="msg-time" title="\${new Date(msg.created_at).toLocaleString()}">\${formatTime(msg.created_at)}</span>
                <span class="msg-tag \${isImage ? 'image-tag' : (isFile ? 'file-tag' : '')}">\${tagInner}</span>
                \${shareCount > 0 ? \`<span class="share-pill-tag" title="已有 \${shareCount} 条有效外链">外链</span>\` : ''}
              </div>

              <div class="msg-actions">
                \${isImage ? \`
                  <button class="btn-card-copy btn-copy-image-card" data-img="\${encodeURIComponent(imageUrl)}" title="复制图片到系统剪贴板">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                    <span>复制</span>
                  </button>
                  \${shareSupported ? \`
                  <button class="btn-card-icon btn-share-card" data-img="\${encodeURIComponent(imageUrl)}" data-name="\${encodeURIComponent(fileName)}" title="系统分享" aria-label="系统分享">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
                      <polyline points="16 6 12 2 8 6"/>
                      <line x1="12" y1="2" x2="12" y2="15"/>
                    </svg>
                  </button>\` : ''}
                  <button class="btn-card-icon btn-download-image-card" data-img="\${encodeURIComponent(imageUrl)}" data-name="\${encodeURIComponent(fileName)}" data-size="\${fileSizeNum}" title="保存原图" aria-label="保存原图">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                  </button>
                \` : (isFile && !hasTextBody ? \`
                  <button class="btn-card-copy btn-download-file-card" data-url="\${encodeURIComponent(fileUrl)}" data-name="\${encodeURIComponent(fileName)}" data-size="\${fileSizeNum}" title="下载原文件 (\${safeFileName})">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                    <span>下载</span>
                  </button>
                \` : \`
                  <button class="btn-card-copy btn-copy-text-card" data-copy="\${encodeURIComponent(rawText)}" title="复制文本">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true">
                      <rect x="9" y="9" width="13" height="13" rx="2"/>
                      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
                    </svg>
                    <span>复制</span>
                  </button>
                  \${shareSupported ? \`
                  <button class="btn-card-icon btn-share-card" data-text="\${encodeURIComponent(msg.content || '')}" data-name="\${encodeURIComponent(fileName)}" title="系统分享" aria-label="系统分享">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
                      <polyline points="16 6 12 2 8 6"/>
                      <line x1="12" y1="2" x2="12" y2="15"/>
                    </svg>
                  </button>\` : ''}
                  \${isFile ? \`
                  <button class="btn-card-icon btn-download-file-card" data-url="\${encodeURIComponent(fileUrl)}" data-name="\${encodeURIComponent(fileName)}" data-size="\${fileSizeNum}" title="下载原文件 (\${safeFileName})" aria-label="下载原文件">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                  </button>\` : \`
                  <button class="btn-card-icon btn-download-text-card" data-content="\${encodeURIComponent(msg.content || '')}" data-time="\${msg.created_at}" title="导出为 .txt" aria-label="导出为 TXT">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                  </button>\`}
                \`)}
                <button class="btn-card-icon btn-link-share-card\${shareCount > 0 ? ' shared-active' : ''}" data-id="\${msg.id}" title="\${shareCount > 0 ? '管理外链分享 (已有 ' + shareCount + ' 条)' : '生成安全外链分享'}" aria-label="生成外链分享">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
                  </svg>
                </button>
                <button class="btn-card-icon btn-star-card\${isStarred ? ' starred-active' : ''}" data-id="\${msg.id}" title="\${isStarred ? '取消收藏' : '收藏记录'}" aria-label="\${isStarred ? '取消收藏' : '收藏记录'}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="\${isStarred ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </button>
                <button class="btn-card-icon btn-pin-card\${isPinned ? ' pinned-active' : ''}" data-id="\${msg.id}" title="\${isPinned ? '取消置顶' : '置顶记录'}" aria-label="\${isPinned ? '取消置顶' : '置顶记录'}">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="\${isPinned ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <line x1="12" y1="17" x2="12" y2="22"/>
                    <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
                  </svg>
                </button>
                <button class="btn-card-icon btn-single-delete" data-id="\${msg.id}" title="删除记录" aria-label="删除记录">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                  </svg>
                </button>
              </div>
            </div>

            \${isFile ? \`
              <a href="\${fileUrl}" download="\${safeFileName}" class="msg-file-tile" data-url="\${encodeURIComponent(fileUrl)}" data-name="\${encodeURIComponent(fileName)}" data-size="\${fileSizeNum}" title="点击流式下载（支持测速与断点续传）">
                <div class="msg-file-ext">\${fileExt}</div>
                <div class="msg-file-info">
                  <span class="msg-file-name">\${safeFileName}</span>
                  <span class="msg-file-meta">\${msg.file_size ? formatBytes(msg.file_size) : '原始文件'} · 点击流式下载（支持断点续传）</span>
                </div>
              </a>
            \` : ''}

            \${hasTextBody ? \`
              <div class="msg-body-wrap">
                <div class="msg-content\${isCode ? ' is-code' : ''}\${clampable && !isExpanded ? ' clamped' : ''}" data-id="\${msg.id}" title="双击正文快速复制全文">\${escapeAndLinkify(rawText, isCode)}</div>
                <div class="msg-body-actions">
                  \${clampable ? \`
                    <button class="btn-expand-text" data-id="\${msg.id}">
                      <span>\${isExpanded ? '收起内容' : '展开全文'}</span>
                    </button>
                  \` : ''}
                  <button class="btn-partial-copy" data-id="\${msg.id}" title="自由划选、按行或分词提取复制部分文字">
                    <svg width="11.5" height="11.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M5 3a2 2 0 0 0-2 2"/><path d="M19 3a2 2 0 0 1 2 2"/>
                      <path d="M21 19a2 2 0 0 1-2 2"/><path d="M5 21a2 2 0 0 1-2-2"/>
                      <rect x="7" y="7" width="10" height="10" rx="1"/>
                    </svg>
                    <span>部分复制</span>
                  </button>
                </div>
              </div>
            \` : ''}

            \${isImage ? \`
              <div class="msg-image-wrap" data-img="\${encodeURIComponent(imageUrl)}" data-name="\${encodeURIComponent(fileName)}" title="点击查看大图">
                <img src="\${imageUrl}" alt="流转图片" class="msg-image-img" loading="lazy" decoding="async">
                <div class="msg-image-badge">\${msg.file_size ? formatBytes(msg.file_size) : '高清大图'}</div>
              </div>
            \` : ''}
          </article>
        \`;

        return { html, height: estimateCardHeight(msg) };
      });

      layoutCards(items);
      renderedIds = new Set(STATE.messages.map(m => m.id));
      if (renderBatchSentinel && renderBatchInfo) {
        if (filtered.length > visibleSlice.length) {
          renderBatchSentinel.classList.add('visible');
          renderBatchInfo.textContent = \`已展示 \${visibleSlice.length} / \${filtered.length} 条 · 滚动自动加载\`;
        } else {
          renderBatchSentinel.classList.remove('visible');
        }
      }
      updateSelectionBar();
    }

    function layoutCards(items) {
      const colCount = getColumnCount();
      const colEls = [...streamFeed.querySelectorAll('.masonry-col')];
      const buckets = Array.from({ length: colCount }, () => []);
      // On desktop (2/3 cols), Col 0 starts with Composer (~260px) so Card #1 goes to Col 1 (y=0)!
      const heights = Array.from({ length: colCount }, (_, idx) => (colCount > 1 && idx === 0 ? 270 : 0));

      for (const item of items) {
        let minIdx = 0;
        for (let c = 1; c < colCount; c++) {
          if (heights[c] < heights[minIdx]) minIdx = c;
        }
        buckets[minIdx].push(item.html);
        heights[minIdx] += item.height + 14;
      }

      colEls.forEach((el, i) => {
        const on = i < colCount;
        el.style.display = on ? 'flex' : 'none';
        el.style.flex = '1 1 0';
        const box = el.querySelector('.col-cards');
        if (box) box.innerHTML = on ? buckets[i].join('') : '';
      });
    }

    function renderEmptyState() {
      const colCount = getColumnCount();
      const colEls = [...streamFeed.querySelectorAll('.masonry-col')];
      const isFiltering = STATE.filterType !== 'all' || !!STATE.searchQuery;
      const emptyHtml = \`
        <div class="empty-state">
          <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 12h-6l-2 3h-4l-2-3H2"/>
            <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>
          </svg>
          <div style="font-size: 15px; font-weight: 600; color: var(--text-main);">\${isFiltering ? '未找到匹配的记录' : '暂无流转记录'}</div>
          <p style="font-size: 13px; color: var(--text-muted);">\${isFiltering ? '尝试切换筛选分类或清空搜索词' : '输入文本、粘贴截图或拖入文件，即可在手机与电脑间实时同步'}</p>
        </div>
      \`;

      if (colCount === 1) {
        colEls.forEach((el, i) => {
          el.style.display = i === 0 ? 'flex' : 'none';
          const box = el.querySelector('.col-cards');
          if (box) box.innerHTML = i === 0 ? emptyHtml : '';
        });
      } else {
        colEls.forEach((el, i) => {
          if (i === 0) {
            el.style.display = 'flex';
            el.style.flex = colCount === 3 ? '1 1 0' : '1 1 0';
            const box = el.querySelector('.col-cards');
            if (box) box.innerHTML = '';
          } else if (i === 1) {
            el.style.display = 'flex';
            el.style.flex = colCount === 3 ? '2 1 14px' : '1 1 0';
            const box = el.querySelector('.col-cards');
            if (box) box.innerHTML = emptyHtml;
          } else {
            el.style.display = 'none';
            const box = el.querySelector('.col-cards');
            if (box) box.innerHTML = '';
          }
        });
      }
    }

    // ===== Card Interactions =====
    function fallbackCopy(text) {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        haptic(8);
        showToast('已复制到剪贴板', 'success');
      } catch (_) {
        showToast('复制失败，请长按手动选择', 'error');
      }
      document.body.removeChild(textarea);
    }

    // ===== Optimistic Star Toggle (Zero Full-Page Flicker) =====
    async function toggleStarMessage(id, btnEl) {
      const msg = STATE.messages.find(m => m.id === id);
      if (!msg) return;
      const prevStar = msg.starred ? 1 : 0;
      const nextStar = prevStar ? 0 : 1;

      const applyVisual = (starVal) => {
        msg.starred = starVal;
        const card = btnEl ? btnEl.closest('.msg-card') : streamFeed.querySelector(\`.msg-card[data-id="\${id}"]\`);
        if (card) {
          card.classList.toggle('is-starred', !!starVal);
          const starBtn = card.querySelector('.btn-star-card');
          if (starBtn) {
            starBtn.classList.toggle('starred-active', !!starVal);
            starBtn.title = starVal ? '取消收藏' : '收藏记录';
            const svg = starBtn.querySelector('svg');
            if (svg) svg.setAttribute('fill', starVal ? 'currentColor' : 'none');
          }
          const meta = card.querySelector('.msg-meta');
          if (meta) {
            const existingBadge = meta.querySelector('.star-badge');
            if (starVal && !existingBadge) {
              const span = document.createElement('span');
              span.className = 'star-badge';
              span.title = '已收藏';
              span.innerHTML = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>';
              const timeEl = meta.querySelector('.msg-time');
              if (timeEl) meta.insertBefore(span, timeEl);
              else meta.prepend(span);
            } else if (!starVal && existingBadge) {
              existingBadge.remove();
            }
          }
        }
      };

      // 局部乐观刷新：不触发整页闪烁，仅在「收藏」标签内取消收藏时移除卡片
      if (STATE.typeCounts) {
        STATE.typeCounts.starred = Math.max(0, Number(STATE.typeCounts.starred || 0) + (nextStar ? 1 : -1));
      }
      applyVisual(nextStar);
      updateCounts();
      lastRenderKey = buildRenderKey();
      if (STATE.filterType === 'starred' && !nextStar) {
        renderFeed(true);
      }
      haptic(8);

      try {
        const res = await apiRequest(\`/api/messages/\${id}/star\`, 'POST');
        msg.starred = res.starred ? 1 : 0;
        saveLocalSnapshot(STATE.messages);
        showToast(msg.starred ? '已加入收藏' : '已取消收藏', 'info');
      } catch (err) {
        if (STATE.typeCounts) {
          STATE.typeCounts.starred = Math.max(0, Number(STATE.typeCounts.starred || 0) + (prevStar ? 1 : -1));
        }
        applyVisual(prevStar);
        updateCounts();
        if (STATE.filterType === 'starred') renderFeed(true);
        showToast('收藏操作失败: ' + err.message, 'error');
      }
    }

    // ===== Single-Point Event Delegation for Feed (Replaces 3300+ per-card listeners) =====
    (function initFeedEventDelegation() {
      const DELETE_SVG = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>';

      streamFeed.addEventListener('click', async (e) => {
        // 1. Copy Text
        const copyTextBtn = e.target.closest('.btn-copy-text-card');
        if (copyTextBtn) {
          e.stopPropagation();
          const text = decodeURIComponent(copyTextBtn.getAttribute('data-copy') || '');
          try {
            await navigator.clipboard.writeText(text);
            haptic(8);
            const span = copyTextBtn.querySelector('span');
            copyTextBtn.classList.add('copied');
            if (span) span.textContent = '已复制';
            showToast('已复制到剪贴板', 'success');
            setTimeout(() => {
              copyTextBtn.classList.remove('copied');
              if (span) span.textContent = '复制';
            }, 1600);
          } catch (_) {
            fallbackCopy(text);
          }
          return;
        }

        // 2. Copy Image (with instant transcoding feedback)
        const copyImgBtn = e.target.closest('.btn-copy-image-card');
        if (copyImgBtn) {
          e.stopPropagation();
          if (copyImgBtn.disabled) return;
          const imgUrl = decodeURIComponent(copyImgBtn.getAttribute('data-img') || '');
          const span = copyImgBtn.querySelector('span');
          copyImgBtn.disabled = true;
          if (span) span.textContent = '转码中';
          try {
            const ok = await copyImageToClipboard(imgUrl);
            if (ok) {
              copyImgBtn.classList.add('copied');
              if (span) span.textContent = '已复制';
              setTimeout(() => {
                copyImgBtn.classList.remove('copied');
                if (span) span.textContent = '复制';
              }, 1800);
            } else if (span) {
              span.textContent = '复制';
            }
          } finally {
            copyImgBtn.disabled = false;
          }
          return;
        }

        // 3. Native System Share
        const shareBtn = e.target.closest('.btn-share-card');
        if (shareBtn) {
          e.stopPropagation();
          const img = shareBtn.getAttribute('data-img');
          const txt = shareBtn.getAttribute('data-text');
          const name = decodeURIComponent(shareBtn.getAttribute('data-name') || '');
          nativeShareItem({
            imageUrl: img ? decodeURIComponent(img) : '',
            text: txt ? decodeURIComponent(txt) : '',
            fileName: name,
          });
          return;
        }

        // 4. Expand / Collapse Long Text
        const expBtn = e.target.closest('.btn-expand-text');
        if (expBtn) {
          e.stopPropagation();
          const id = expBtn.getAttribute('data-id');
          if (STATE.expandedIds.has(id)) STATE.expandedIds.delete(id);
          else STATE.expandedIds.add(id);
          renderFeed();
          return;
        }

        // 5. Partial / Selective Copy Modal
        const pcBtn = e.target.closest('.btn-partial-copy');
        if (pcBtn) {
          e.stopPropagation();
          openPartialCopyModal(pcBtn.getAttribute('data-id'));
          return;
        }

        // 6. External Share Link Modal
        const linkBtn = e.target.closest('.btn-link-share-card');
        if (linkBtn) {
          e.stopPropagation();
          openShareCreateModal(linkBtn.getAttribute('data-id'));
          return;
        }

        // 7. Star / Unstar (Optimistic)
        const starBtn = e.target.closest('.btn-star-card');
        if (starBtn) {
          e.stopPropagation();
          toggleStarMessage(starBtn.getAttribute('data-id'), starBtn);
          return;
        }

        // 8. Pin / Unpin
        const pinBtn = e.target.closest('.btn-pin-card');
        if (pinBtn) {
          e.stopPropagation();
          const id = pinBtn.getAttribute('data-id');
          try {
            const res = await apiRequest(\`/api/messages/\${id}/pin\`, 'POST');
            haptic(8);
            showToast(res.pinned ? '已置顶到顶部' : '已取消置顶', 'info');
            await fetchMessages(true);
          } catch (err) {
            showToast('操作失败: ' + err.message, 'error');
          }
          return;
        }

        // 9. Download TXT / Image / Raw File (Streaming + Speed + Range Resume)
        const dlTxtBtn = e.target.closest('.btn-download-text-card');
        if (dlTxtBtn) {
          e.stopPropagation();
          const content = decodeURIComponent(dlTxtBtn.getAttribute('data-content') || '');
          const time = dlTxtBtn.getAttribute('data-time') || Date.now();
          downloadTextAsFile(buildSmartTxtFilename(content, time), content);
          return;
        }

        const dlImgBtn = e.target.closest('.btn-download-image-card');
        if (dlImgBtn) {
          e.stopPropagation();
          downloadImageFile(
            decodeURIComponent(dlImgBtn.getAttribute('data-img') || ''),
            decodeURIComponent(dlImgBtn.getAttribute('data-name') || ''),
            Number(dlImgBtn.getAttribute('data-size') || 0)
          );
          return;
        }

        const dlFileBtn = e.target.closest('.btn-download-file-card, .msg-file-tile');
        if (dlFileBtn) {
          if (STATE.selectMode && dlFileBtn.classList.contains('msg-file-tile')) {
            e.preventDefault();
            const card = dlFileBtn.closest('.msg-card');
            if (card) toggleSelectId(card.getAttribute('data-id'));
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          startResumableDownload({
            url: decodeURIComponent(dlFileBtn.getAttribute('data-url') || ''),
            filename: decodeURIComponent(dlFileBtn.getAttribute('data-name') || 'file'),
            totalSize: Number(dlFileBtn.getAttribute('data-size') || 0),
          });
          return;
        }

        // 10. Lightbox Trigger
        const imgWrap = e.target.closest('.msg-image-wrap');
        if (imgWrap && !STATE.selectMode) {
          e.stopPropagation();
          openLightbox(
            decodeURIComponent(imgWrap.getAttribute('data-img') || ''),
            decodeURIComponent(imgWrap.getAttribute('data-name') || '')
          );
          return;
        }

        // 11. Inline Two-Tap Single Delete
        const delBtn = e.target.closest('.btn-single-delete');
        if (delBtn) {
          e.stopPropagation();
          const id = delBtn.getAttribute('data-id');

          if (STATE.armedDeleteId !== id) {
            streamFeed.querySelectorAll('.btn-single-delete.confirm-armed').forEach(other => {
              other.classList.remove('confirm-armed');
              other.innerHTML = DELETE_SVG;
            });
            clearTimeout(STATE.armedDeleteTimer);
            STATE.armedDeleteId = id;
            delBtn.classList.add('confirm-armed');
            delBtn.innerHTML = '<span>确认?</span>';
            haptic(10);
            STATE.armedDeleteTimer = setTimeout(() => {
              if (STATE.armedDeleteId === id) STATE.armedDeleteId = null;
              if (delBtn.isConnected) {
                delBtn.classList.remove('confirm-armed');
                delBtn.innerHTML = DELETE_SVG;
              }
            }, 3000);
            return;
          }

          clearTimeout(STATE.armedDeleteTimer);
          STATE.armedDeleteId = null;
          delBtn.disabled = true;
          try {
            await apiRequest('/api/messages/' + id, 'DELETE');
            haptic(12);
            showToast('记录已删除', 'delete');
            STATE.selectedIds.delete(id);
            STATE.expandedIds.delete(id);
            await fetchMessages(true);
          } catch (err) {
            delBtn.disabled = false;
            showToast('删除失败: ' + err.message, 'error');
          }
          return;
        }

        // 12. Multi-Select Card Body Click
        if (STATE.selectMode) {
          const card = e.target.closest('.msg-card');
          if (card && !e.target.closest('a') && !e.target.closest('button') && !e.target.closest('input')) {
            toggleSelectId(card.getAttribute('data-id'));
          }
        }
      });

      // Double-click text card body to copy full text instantly (Desktop UX boost)
      streamFeed.addEventListener('dblclick', async (e) => {
        if (STATE.selectMode) return;
        const contentEl = e.target.closest('.msg-content');
        if (!contentEl || e.target.closest('a')) return;
        const id = contentEl.getAttribute('data-id');
        const msg = STATE.messages.find(m => m.id === id);
        if (!msg || !msg.content || msg.content.startsWith('data:image/')) return;

        try {
          const sel = window.getSelection();
          if (sel) sel.removeAllRanges();
        } catch (_) {}

        await copyTextQuietly(msg.content, '已双击复制全文（局部提取可点「部分复制」）');
        const card = contentEl.closest('.msg-card');
        if (card) {
          card.classList.add('dbl-copied');
          setTimeout(() => card.classList.remove('dbl-copied'), 650);
        }
      });

      // Multi-Select Checkbox Change Delegation
      streamFeed.addEventListener('change', (e) => {
        const cb = e.target.closest('.item-select-cb');
        if (!cb) return;
        e.stopPropagation();
        const id = cb.getAttribute('data-id');
        if (cb.checked) STATE.selectedIds.add(id);
        else STATE.selectedIds.delete(id);
        syncSelectionState();
      });
    })();

    function toggleSelectId(id) {
      if (STATE.selectedIds.has(id)) STATE.selectedIds.delete(id);
      else STATE.selectedIds.add(id);
      haptic(6);
      syncSelectionState();
    }

    // ===== Segmented Filter, Debounced Search & Progressive Render Observer =====
    document.querySelectorAll('.seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const next = btn.getAttribute('data-filter') || 'all';
        if (STATE.filterType === next) return;
        STATE.filterType = next;
        STATE.renderedBatchLimit = RENDER_BATCH_STEP;
        document.querySelectorAll('.seg-btn').forEach(b => {
          const active = b.getAttribute('data-filter') === next;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', active ? 'true' : 'false');
        });
        haptic(6);
        if (next !== 'all' && STATE.hasMore && !STATE.loadingMore) {
          loadMoreHistory(true);
        }
        renderFeed();
      });
    });

    searchInput.addEventListener('input', (e) => {
      const val = e.target.value.trim();
      btnSearchClear.style.display = val ? 'inline-flex' : 'none';
      if (STATE.searchDebounceTimer) clearTimeout(STATE.searchDebounceTimer);
      STATE.searchDebounceTimer = setTimeout(() => {
        STATE.searchQuery = val;
        STATE.renderedBatchLimit = RENDER_BATCH_STEP;
        if (STATE.searchQuery && STATE.hasMore && !STATE.loadingMore) {
          loadMoreHistory(true);
        }
        renderFeed();
      }, 140);
    });

    function expandRenderBatch() {
      const totalFiltered = getFilteredMessages().length;
      if (STATE.renderedBatchLimit < totalFiltered) {
        STATE.renderedBatchLimit += RENDER_BATCH_STEP;
        renderFeed();
      }
    }

    if (btnRenderNextBatch) {
      btnRenderNextBatch.addEventListener('click', expandRenderBatch);
    }
    if (renderBatchSentinel && 'IntersectionObserver' in window) {
      const batchObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && STATE.authenticated) {
            expandRenderBatch();
          }
        }
      }, { rootMargin: '420px 0px' });
      batchObserver.observe(renderBatchSentinel);
    }

    const btnLoadMoreEl = document.getElementById('btnLoadMore');
    const btnLoadAllEl = document.getElementById('btnLoadAll');
    if (btnLoadMoreEl) btnLoadMoreEl.addEventListener('click', () => loadMoreHistory(false));
    if (btnLoadAllEl) btnLoadAllEl.addEventListener('click', () => loadMoreHistory(true));

    // 触底自动无感加载更多（超过 1000 条时滚动到列表底部自动续拉，无需手点）
    const loadMoreBarEl = document.getElementById('loadMoreBar');
    if (loadMoreBarEl && 'IntersectionObserver' in window) {
      const loadMoreObserver = new IntersectionObserver((entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && STATE.authenticated && STATE.hasMore && !STATE.loadingMore) {
            loadMoreHistory(false);
          }
        }
      }, { rootMargin: '260px 0px' });
      loadMoreObserver.observe(loadMoreBarEl);
    }

    btnSearchClear.addEventListener('click', () => {
      if (STATE.searchDebounceTimer) clearTimeout(STATE.searchDebounceTimer);
      searchInput.value = '';
      STATE.searchQuery = '';
      STATE.renderedBatchLimit = RENDER_BATCH_STEP;
      btnSearchClear.style.display = 'none';
      searchInput.focus();
      renderFeed();
    });

    // ===== Multi-Select & Batch Operations =====
    btnToggleSelectMode.addEventListener('click', () => {
      STATE.selectMode = !STATE.selectMode;
      if (!STATE.selectMode) STATE.selectedIds.clear();
      selectModeText.textContent = STATE.selectMode ? '退出' : '多选';
      btnToggleSelectMode.classList.toggle('active', STATE.selectMode);
      renderFeed();
    });

    function updateSelectionBar() {
      document.body.classList.toggle('select-bar-open', !!STATE.selectMode);
      if (!STATE.selectMode) {
        selectionBar.classList.remove('active');
        return;
      }
      selectionBar.classList.add('active');
      selectedCountText.textContent = \`已选 \${STATE.selectedIds.size} 项\`;
      const filtered = getFilteredMessages();
      selectAllCheckbox.checked = filtered.length > 0 && filtered.every(m => STATE.selectedIds.has(m.id));
    }

    selectAllCheckbox.addEventListener('change', () => {
      const filtered = getFilteredMessages();
      if (selectAllCheckbox.checked) {
        filtered.forEach(m => STATE.selectedIds.add(m.id));
      } else {
        filtered.forEach(m => STATE.selectedIds.delete(m.id));
      }
      syncSelectionState();
    });

    btnBatchExportTxt.addEventListener('click', () => {
      const selected = STATE.messages.filter(m => STATE.selectedIds.has(m.id));
      if (selected.length === 0) {
        showToast('请先勾选要导出的记录', 'info');
        return;
      }
      const combinedText = selected.map((m, idx) => {
        const timeStr = new Date(m.created_at).toLocaleString();
        const contentStr = getMsgKind(m) === 'image'
          ? \`[图片文件: \${m.file_name || 'image.png'}]\`
          : (m.content || \`[文件: \${m.file_name || 'file'}]\`);
        return \`[#\${idx + 1} · \${timeStr}]\\n\${contentStr}\\n----------------------------------------\\n\`;
      }).join('\\n');

      const dateStr = new Date().toISOString().slice(0, 10);
      downloadTextAsFile(\`relay-export-\${dateStr}.txt\`, combinedText);
    });

    btnCancelSelection.addEventListener('click', () => {
      STATE.selectMode = false;
      STATE.selectedIds.clear();
      selectModeText.textContent = '多选';
      btnToggleSelectMode.classList.remove('active');
      renderFeed();
    });

    btnBatchDelete.addEventListener('click', async () => {
      const ids = Array.from(STATE.selectedIds);
      if (ids.length === 0) {
        showToast('请先选择要删除的记录', 'info');
        return;
      }

      const ok = await showConfirmDialog({
        title: \`删除选中的 \${ids.length} 项记录\`,
        desc: '关联的云端图片与原始文件也将一并物理删除，此操作不可撤销。',
        confirmText: \`删除 \${ids.length} 项\`,
        danger: true,
      });
      if (!ok) return;

      btnBatchDelete.disabled = true;
      try {
        await apiRequest('/api/messages/batch-delete', 'POST', { ids });
        haptic(14);
        showToast(\`已删除 \${ids.length} 条记录\`, 'delete');
        STATE.selectedIds.clear();
        await fetchMessages(true);
      } catch (err) {
        showToast('批量删除失败: ' + err.message, 'error');
      } finally {
        btnBatchDelete.disabled = false;
      }
    });

    // ===== Time-Range Cleanup =====
    btnTimeDeleteModal.addEventListener('click', () => {
      timeDeleteModal.classList.add('active');
    });

    btnCloseTimeModal.addEventListener('click', () => {
      timeDeleteModal.classList.remove('active');
    });

    timeDeleteModal.addEventListener('click', (e) => {
      if (e.target === timeDeleteModal) timeDeleteModal.classList.remove('active');
    });

    document.querySelectorAll('.time-option-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const range = btn.getAttribute('data-range');
        const labels = {
          '1h': '最近 1 小时内',
          '1d': '最近 24 小时内',
          '1w': '最近 7 天内',
          '1y': '最近 1 年内',
          'all': '全部未置顶',
        };
        timeDeleteModal.classList.remove('active');

        const ok = await showConfirmDialog({
          title: \`清理\${labels[range] || ''}记录\`,
          desc: range === 'all'
            ? '将永久清空所有未置顶记录及关联 R2 存储文件（已置顶记录保留），确认继续吗？'
            : \`将永久删除\${labels[range]}的所有未置顶记录与关联文件，此操作无法撤销。\`,
          confirmText: '确认清理',
          danger: true,
        });
        if (!ok) return;

        try {
          const res = await apiRequest('/api/messages/time-delete', 'POST', { range });
          haptic(14);
          showToast(res.message || '清理完成', 'delete');
          STATE.selectedIds.clear();
          await fetchMessages(true);
        } catch (err) {
          showToast('清理失败: ' + err.message, 'error');
        }
      });
    });

    // ===== PWA Service Worker & Android/iOS Installation =====
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js').then(reg => {
          reg.update().catch(() => {});
        }).catch(() => {});
      });
    }

    let deferredPrompt = null;

    if (!isStandalonePWA() && isIOSDevice()) {
      btnInstallApp.style.display = 'inline-flex';
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (!isStandalonePWA()) {
        btnInstallApp.style.display = 'inline-flex';
      }
    });

    btnInstallApp.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          btnInstallApp.style.display = 'none';
          showToast('已添加到主屏幕', 'success');
        }
        deferredPrompt = null;
        return;
      }
      if (isIOSDevice()) {
        iosInstallModal.classList.add('active');
      } else {
        showToast('请在浏览器菜单中选择「安装应用 / 添加到主屏幕」', 'info');
      }
    });

    btnCloseIosInstall.addEventListener('click', () => {
      iosInstallModal.classList.remove('active');
    });
    iosInstallModal.addEventListener('click', (e) => {
      if (e.target === iosInstallModal) iosInstallModal.classList.remove('active');
    });

    window.addEventListener('appinstalled', () => {
      btnInstallApp.style.display = 'none';
      showToast('已安装为独立桌面应用', 'success');
    });

    // ===== External Share Index =====
    function formatShareRemaining(expiresAt) {
      if (!expiresAt) return '永久有效';
      const diff = expiresAt - Date.now();
      if (diff <= 0) return '已过期';
      const mins = Math.floor(diff / 60000);
      const hours = Math.floor(mins / 60);
      const days = Math.floor(hours / 24);
      if (days >= 1) return \`剩 \${days} 天\`;
      if (hours >= 1) return \`剩 \${hours} 小时\`;
      return \`剩 \${Math.max(1, mins)} 分钟\`;
    }

    async function copyTextQuietly(text, tip = '已复制到剪贴板') {
      try {
        await navigator.clipboard.writeText(text);
        haptic(8);
        showToast(tip, 'success');
      } catch (_) {
        fallbackCopy(text);
      }
    }
    const copyText = copyTextQuietly;

    function setActivePillGroup(containerId, val) {
      const box = document.getElementById(containerId);
      if (!box) return;
      box.querySelectorAll('.share-pill-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-val') === String(val));
      });
    }

    function renderShareRows(container, shares, showTargetTitle = false) {
      if (!shares || shares.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; font-size: 13px; color: var(--text-subtle);">暂无生效中的外链分享</div>';
        return;
      }
      container.innerHTML = shares.map(s => {
        const dlMeta = s.max_downloads > 0 ? \`下载 \${s.download_count}/\${s.max_downloads}\` : \`已下载 \${s.download_count} 次\`;
        const lockMeta = s.has_passcode ? ' · 需提取码' : '';
        const label = s.title || s.msg_file_name || (s.msg_preview ? s.msg_preview.slice(0, 28) : '分享记录');
        return \`
          <div class="share-item-row">
            <div class="share-item-info">
              \${showTargetTitle ? \`<span class="share-item-title" title="\${escapeHtml(label)}">\${escapeHtml(label)}</span>\` : ''}
              <a class="share-item-url" href="\${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" title="\${escapeHtml(s.url)}">\${escapeHtml(s.url.replace(/^https?:\\/\\//, ''))}</a>
              <div class="share-item-meta">
                <span>\${formatShareRemaining(s.expires_at)}</span>
                <span>· \${dlMeta}\${lockMeta}</span>
              </div>
            </div>
            <div class="share-item-actions">
              <button type="button" class="btn btn-copy-share-row" data-url="\${encodeURIComponent(s.url)}" style="height: 30px; padding: 0 10px; font-size: 12px;">复制</button>
              <button type="button" class="btn btn-danger btn-revoke-share-row" data-token="\${encodeURIComponent(s.token)}" style="height: 30px; padding: 0 10px; font-size: 12px;">撤销</button>
            </div>
          </div>
        \`;
      }).join('');

      container.querySelectorAll('.btn-copy-share-row').forEach(btn => {
        btn.addEventListener('click', () => {
          copyTextQuietly(decodeURIComponent(btn.getAttribute('data-url')), '分享链接已复制');
        });
      });

      container.querySelectorAll('.btn-revoke-share-row').forEach(btn => {
        btn.addEventListener('click', async () => {
          const token = decodeURIComponent(btn.getAttribute('data-token'));
          btn.disabled = true;
          try {
            await apiRequest('/api/shares/' + encodeURIComponent(token), 'DELETE');
            haptic(10);
            showToast('外链已立即吊销', 'delete');
            await fetchMessages(true);
            if (shareCreateModal.classList.contains('active') && STATE.currentShareMessageId) {
              refreshCurrentItemShares();
            }
            if (sharesManagerModal.classList.contains('active')) {
              loadGlobalSharesList();
            }
          } catch (err) {
            btn.disabled = false;
            showToast('撤销失败: ' + err.message, 'error');
          }
        });
      });
    }

    function refreshCurrentItemShares() {
      const msg = STATE.messages.find(m => m.id === STATE.currentShareMessageId);
      const list = (msg && msg.shares) ? msg.shares : [];
      if (list.length > 0) {
        existingItemSharesWrap.style.display = 'flex';
        renderShareRows(existingItemSharesList, list, false);
      } else {
        existingItemSharesWrap.style.display = 'none';
        existingItemSharesList.innerHTML = '';
      }
    }

    function openShareCreateModal(messageId) {
      const msg = STATE.messages.find(m => m.id === messageId);
      if (!msg) return;
      STATE.currentShareMessageId = messageId;
      const kind = getMsgKind(msg);
      const isText = kind === 'text';

      STATE.shareFormExpiry = '24h';
      STATE.shareFormLimit = 0;
      const isCodeText = isText && looksLikeCode(msg.content || '');
      STATE.shareFormEncoding = isCodeText ? 'utf8' : 'utf8-bom';

      setActivePillGroup('shareExpiryPills', STATE.shareFormExpiry);
      setActivePillGroup('shareLimitPills', STATE.shareFormLimit);
      setActivePillGroup('shareEncodingPills', STATE.shareFormEncoding);

      sharePasscodeInput.value = '';
      shareResultBox.style.display = 'none';
      STATE.lastGeneratedShareCopy = '';

      if (isText) {
        shareTextOptsWrap.style.display = 'flex';
        const firstLine = (msg.content || '').split(/\\r?\\n/).map(l => l.trim()).find(Boolean) || '';
        const suggested = firstLine.replace(/[\\/\\\\:*?"<>|]/g, '').slice(0, 24).trim();
        shareTitleInput.value = suggested ? (suggested + '.txt') : '';
        shareTargetDesc.textContent = \`纯文本将通过 \${STATE.shareDomain} 提供在线阅读、复制与 .txt 下载（128-bit 高熵随机链接）。\`;
      } else {
        shareTextOptsWrap.style.display = 'none';
        shareTitleInput.value = '';
        shareTargetDesc.textContent = \`「\${msg.file_name || (kind === 'image' ? '图片' : '文件')}」将通过 \${STATE.shareDomain} 生成高熵随机只读外链，不暴露后台地址。\`;
      }

      refreshCurrentItemShares();
      shareCreateModal.classList.add('active');
    }

    document.querySelectorAll('#shareExpiryPills .share-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        STATE.shareFormExpiry = btn.getAttribute('data-val') || '24h';
        setActivePillGroup('shareExpiryPills', STATE.shareFormExpiry);
      });
    });

    document.querySelectorAll('#shareLimitPills .share-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        STATE.shareFormLimit = parseInt(btn.getAttribute('data-val') || '0', 10) || 0;
        setActivePillGroup('shareLimitPills', STATE.shareFormLimit);
      });
    });

    document.querySelectorAll('#shareEncodingPills .share-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        STATE.shareFormEncoding = btn.getAttribute('data-val') || 'utf8-bom';
        setActivePillGroup('shareEncodingPills', STATE.shareFormEncoding);
      });
    });

    btnGenPasscode.addEventListener('click', () => {
      const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
      const arr = new Uint8Array(6);
      crypto.getRandomValues(arr);
      sharePasscodeInput.value = Array.from(arr, n => alphabet[n % alphabet.length]).join('');
      haptic(6);
    });

    btnCloseShareCreate.addEventListener('click', () => shareCreateModal.classList.remove('active'));
    shareCreateModal.addEventListener('click', (e) => {
      if (e.target === shareCreateModal) shareCreateModal.classList.remove('active');
    });

    btnCopyShareResult.addEventListener('click', () => {
      if (STATE.lastGeneratedShareCopy) {
        copyTextQuietly(STATE.lastGeneratedShareCopy, '分享信息已复制');
      }
    });

    btnSubmitShareCreate.addEventListener('click', async () => {
      if (!STATE.currentShareMessageId) return;
      btnSubmitShareCreate.disabled = true;
      btnSubmitShareCreate.textContent = '生成中...';
      try {
        const passcode = sharePasscodeInput.value.trim();
        const title = shareTextOptsWrap.style.display !== 'none' ? shareTitleInput.value.trim() : '';
        const res = await apiRequest('/api/shares', 'POST', {
          message_id: STATE.currentShareMessageId,
          expires_in: STATE.shareFormExpiry,
          max_downloads: STATE.shareFormLimit,
          encoding: STATE.shareFormEncoding,
          passcode,
          title,
        });

        const shareUrl = res.url;
        const copyPayload = passcode ? \`\${shareUrl}\\n提取码：\${passcode}\` : shareUrl;
        STATE.lastGeneratedShareCopy = copyPayload;
        shareResultUrl.textContent = passcode ? \`\${shareUrl}（提取码：\${passcode}）\` : shareUrl;
        btnOpenShareResult.href = shareUrl;
        shareResultBox.style.display = 'flex';

        await copyTextQuietly(copyPayload, passcode ? '外链与提取码已复制' : '安全分享链接已复制');
        await fetchMessages(true);
        refreshCurrentItemShares();
      } catch (err) {
        showToast('生成失败: ' + err.message, 'error');
      } finally {
        btnSubmitShareCreate.disabled = false;
        btnSubmitShareCreate.textContent = '生成分享链接';
      }
    });

    async function loadGlobalSharesList() {
      globalSharesList.innerHTML = '<div style="padding: 18px; text-align: center; font-size: 13px; color: var(--text-subtle);">加载分享索引...</div>';
      try {
        const data = await apiRequest('/api/shares');
        const list = data.shares || [];
        renderShareRows(globalSharesList, list, true);
        btnRevokeAllShares.style.display = list.length > 0 ? 'inline-flex' : 'none';
      } catch (err) {
        globalSharesList.innerHTML = \`<div style="padding: 18px; text-align: center; font-size: 13px; color: var(--danger);">加载失败: \${escapeHtml(err.message)}</div>\`;
      }
    }

    btnSharesManager.addEventListener('click', () => {
      sharesManagerModal.classList.add('active');
      loadGlobalSharesList();
    });

    btnCloseSharesManager.addEventListener('click', () => sharesManagerModal.classList.remove('active'));
    sharesManagerModal.addEventListener('click', (e) => {
      if (e.target === sharesManagerModal) sharesManagerModal.classList.remove('active');
    });

    btnRevokeAllShares.addEventListener('click', async () => {
      const ok = await showConfirmDialog({
        title: '撤销全部外链分享',
        desc: '所有已发出的外链分享链接将立即全部失效（不会删除你的原始记录），确认继续吗？',
        confirmText: '全部撤销',
        danger: true,
      });
      if (!ok) return;
      try {
        await apiRequest('/api/shares/revoke-all', 'POST');
        haptic(14);
        showToast('已撤销全部外链分享', 'delete');
        await fetchMessages(true);
        await loadGlobalSharesList();
      } catch (err) {
        showToast('撤销失败: ' + err.message, 'error');
      }
    });

    // ===== Security Center & Device Sessions (Auth v2) =====
    const securityModal = document.getElementById('securityModal');
    const secPasswordStatusPill = document.getElementById('secPasswordStatusPill');
    const activeSessionsList = document.getElementById('activeSessionsList');
    const btnRevokeOtherSessions = document.getElementById('btnRevokeOtherSessions');
    const pwCurrentInput = document.getElementById('pwCurrentInput');
    const pwNewInput = document.getElementById('pwNewInput');
    const pwConfirmInput = document.getElementById('pwConfirmInput');
    const pwRevokeOthersCheck = document.getElementById('pwRevokeOthersCheck');
    const btnSubmitPasswordChange = document.getElementById('btnSubmitPasswordChange');
    const btnConfirmLogoutNow = document.getElementById('btnConfirmLogoutNow');
    const btnCloseSecurityModal = document.getElementById('btnCloseSecurityModal');

    function formatClientTypeLabel(type) {
      if (type === 'android') return 'Android';
      if (type === 'cli') return 'CLI';
      return 'Web';
    }

    function updatePasswordStatusPill(hashed) {
      STATE.passwordHashed = !!hashed;
      if (!secPasswordStatusPill) return;
      if (hashed) {
        secPasswordStatusPill.className = 'sec-pill';
        secPasswordStatusPill.textContent = 'PBKDF2 加密保护';
      } else {
        secPasswordStatusPill.className = 'sec-pill warn';
        secPasswordStatusPill.textContent = '建议修改升级密码';
      }
    }

    async function loadSecurityCenter() {
      if (!activeSessionsList) return;
      activeSessionsList.innerHTML = '<div style="padding: 14px; text-align: center; font-size: 12.5px; color: var(--text-subtle);">加载设备会话...</div>';
      try {
        const data = await apiRequest('/api/auth/sessions');
        updatePasswordStatusPill(data.password_hashed);
        const list = data.sessions || [];
        const othersCount = list.filter((s) => !s.is_current).length;
        btnRevokeOtherSessions.style.display = othersCount > 0 ? 'inline-flex' : 'none';

        if (list.length === 0) {
          activeSessionsList.innerHTML = '<div style="padding: 14px; text-align: center; font-size: 12.5px; color: var(--text-subtle);">暂无活跃会话</div>';
          return;
        }

        activeSessionsList.innerHTML = list.map((s) => {
          const typeLabel = formatClientTypeLabel(s.client_type);
          const curTag = s.is_current ? '<span class="sec-pill" style="padding:1px 6px;font-size:10.5px;">当前设备</span>' : '';
          const actionBtn = s.is_current
            ? ''
            : \`<button type="button" class="btn btn-danger btn-revoke-session" data-sid="\${escapeHtml(s.id)}" style="height:26px;padding:0 8px;font-size:11.5px;flex-shrink:0;">下线</button>\`;
          return \`
            <div class="session-row">
              <div class="session-info">
                <div class="session-name">
                  <span class="session-name-text" title="\${escapeHtml(s.device_name)}">\${escapeHtml(s.device_name)}</span>
                  \${curTag}
                </div>
                <div class="session-meta">\${typeLabel} · \${escapeHtml(s.ip_hint || '-')} · 最近活跃 \${formatTime(s.last_seen_at)}</div>
              </div>
              \${actionBtn}
            </div>
          \`;
        }).join('');
      } catch (err) {
        activeSessionsList.innerHTML = \`<div style="padding: 14px; text-align: center; font-size: 12.5px; color: var(--danger);">加载失败: \${escapeHtml(err.message)}</div>\`;
      }
    }

    activeSessionsList.addEventListener('click', async (e) => {
      const btn = e.target.closest('.btn-revoke-session');
      if (!btn) return;
      const sid = btn.getAttribute('data-sid');
      if (!sid) return;
      btn.disabled = true;
      try {
        await apiRequest(\`/api/auth/sessions/\${encodeURIComponent(sid)}\`, 'DELETE');
        haptic(10);
        showToast('已将该设备远程下线', 'success');
        await loadSecurityCenter();
      } catch (err) {
        btn.disabled = false;
        showToast('下线失败: ' + err.message, 'error');
      }
    });

    btnRevokeOtherSessions.addEventListener('click', async () => {
      const ok = await showConfirmDialog({
        title: '下线其他全部设备',
        desc: '除当前浏览器外，其他所有 Web、安卓与 CLI 会话将立即失效，需要重新输入密码解锁。',
        confirmText: '全部下线',
        danger: true,
      });
      if (!ok) return;
      try {
        await apiRequest('/api/auth/sessions/revoke-others', 'POST');
        haptic(12);
        showToast('其他设备已全部下线', 'success');
        await loadSecurityCenter();
      } catch (err) {
        showToast('操作失败: ' + err.message, 'error');
      }
    });

    btnSubmitPasswordChange.addEventListener('click', async () => {
      const cur = pwCurrentInput.value.trim();
      const next = pwNewInput.value.trim();
      const confirmPw = pwConfirmInput.value.trim();
      if (!cur || !next) {
        showToast('请完整填写当前密码与新密码', 'error');
        return;
      }
      if (next.length < 8) {
        showToast('新密码长度至少为 8 位', 'error');
        return;
      }
      if (next !== confirmPw) {
        showToast('两次输入的新密码不一致', 'error');
        return;
      }
      btnSubmitPasswordChange.disabled = true;
      btnSubmitPasswordChange.textContent = '加密保存中...';
      try {
        await apiRequest('/api/auth/password', 'POST', {
          current_password: cur,
          new_password: next,
          revoke_others: !!pwRevokeOthersCheck.checked,
        });
        pwCurrentInput.value = '';
        pwNewInput.value = '';
        pwConfirmInput.value = '';
        haptic(14);
        showToast('访问密码已升级为 PBKDF2-SHA256 加密存储', 'success');
        await loadSecurityCenter();
      } catch (err) {
        showToast(err.message || '修改密码失败', 'error');
      } finally {
        btnSubmitPasswordChange.disabled = false;
        btnSubmitPasswordChange.textContent = '保存新密码';
      }
    });

    btnConfirmLogoutNow.addEventListener('click', () => logout());
    btnCloseSecurityModal.addEventListener('click', () => securityModal.classList.remove('active'));
    securityModal.addEventListener('click', (e) => {
      if (e.target === securityModal) securityModal.classList.remove('active');
    });

    // ===== Partial / Selective Copy Modal Logic =====
    const partialCopyModal = document.getElementById('partialCopyModal');
    const pcTotalChars = document.getElementById('pcTotalChars');
    const btnClosePartialCopy = document.getElementById('btnClosePartialCopy');
    const pcSegBar = document.getElementById('pcSegBar');
    const pcTabLines = document.getElementById('pcTabLines');
    const pcTabTokens = document.getElementById('pcTabTokens');
    const pcHintText = document.getElementById('pcHintText');
    const pcFreeWrap = document.getElementById('pcFreeWrap');
    const pcLinesWrap = document.getElementById('pcLinesWrap');
    const pcTokensWrap = document.getElementById('pcTokensWrap');
    const pcFreeTextarea = document.getElementById('pcFreeTextarea');
    const pcLinesList = document.getElementById('pcLinesList');
    const pcTokensList = document.getElementById('pcTokensList');
    const pcPreviewBox = document.getElementById('pcPreviewBox');
    const pcPreviewText = document.getElementById('pcPreviewText');
    const btnPcClear = document.getElementById('btnPcClear');
    const btnPcCopyAll = document.getElementById('btnPcCopyAll');
    const btnPcCopySelected = document.getElementById('btnPcCopySelected');

    const PC_STATE = {
      text: '',
      mode: 'free',
      lines: [],
      tokens: [],
      selectedLines: new Set(),
      selectedTokens: new Set(),
    };

    function splitLinesForPartialCopy(text) {
      return String(text || '').replace(/\\r\\n/g, '\\n').replace(/\\r/g, '\\n').split('\\n').map(s => s.trim()).filter(Boolean);
    }

    function tokenizeForPartialCopy(text, maxTokens = 240) {
      const re = new RegExp('https?:\\\\/\\\\/[^\\\\s<>"\\x27）)\\\\]\\\\}]+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\\\.[A-Za-z]{2,}|[A-Za-z0-9_./:@#\\\\-+~=%]+|[\\\\u4E00-\\\\u9FFF\\\\u3400-\\\\u4DBF]+', 'g');
      const out = [];
      let m;
      while ((m = re.exec(String(text || ''))) !== null) {
        let tok = m[0];
        while (tok.length && '.,;!?:)]}）'.includes(tok[tok.length - 1])) tok = tok.slice(0, -1);
        while (tok.length && '([{（'.includes(tok[0])) tok = tok.slice(1);
        if (!tok) continue;
        out.push(tok);
        if (out.length >= maxTokens) break;
      }
      return out;
    }

    function joinSelectedPartialTokens(tokens, idxSet) {
      const sorted = [...idxSet].sort((a, b) => a - b);
      let out = '';
      for (let i = 0; i < sorted.length; i++) {
        const cur = tokens[sorted[i]];
        if (!cur) continue;
        if (out.length > 0) {
          const prevCode = out.charCodeAt(out.length - 1);
          const curCode = cur.charCodeAt(0);
          if (prevCode < 128 && curCode < 128) out += ' ';
        }
        out += cur;
      }
      return out;
    }

    function getCurrentPartialSelection() {
      if (PC_STATE.mode === 'free') {
        const start = pcFreeTextarea.selectionStart || 0;
        const end = pcFreeTextarea.selectionEnd || 0;
        return end > start ? PC_STATE.text.slice(start, end) : '';
      }
      if (PC_STATE.mode === 'lines') {
        return [...PC_STATE.selectedLines].sort((a, b) => a - b).map(i => PC_STATE.lines[i]).filter(Boolean).join('\\n');
      }
      return joinSelectedPartialTokens(PC_STATE.tokens, PC_STATE.selectedTokens);
    }

    function updatePartialCopyControls() {
      const picked = getCurrentPartialSelection();
      const hasSel = picked.length > 0;
      btnPcClear.disabled = !hasSel;
      btnPcCopySelected.disabled = !hasSel;

      if (!hasSel) {
        btnPcCopySelected.textContent = PC_STATE.mode === 'free'
          ? '请划选所需文字'
          : (PC_STATE.mode === 'lines' ? '请点选需要的行' : '请点选需要的词块');
      } else if (PC_STATE.mode === 'lines') {
        btnPcCopySelected.textContent = '复制已选 ' + PC_STATE.selectedLines.size + ' 行 (' + picked.length + ' 字)';
      } else if (PC_STATE.mode === 'tokens') {
        btnPcCopySelected.textContent = '复制已选 ' + PC_STATE.selectedTokens.size + ' 项 (' + picked.length + ' 字)';
      } else {
        btnPcCopySelected.textContent = '复制已选 (' + picked.length + ' 字)';
      }

      if (PC_STATE.mode !== 'free' && hasSel) {
        pcPreviewText.textContent = picked;
        pcPreviewBox.classList.add('visible');
      } else {
        pcPreviewBox.classList.remove('visible');
      }
    }

    function setPartialCopyMode(mode) {
      PC_STATE.mode = mode;
      pcSegBar.querySelectorAll('.pc-seg-btn').forEach(b => {
        b.classList.toggle('active', b.getAttribute('data-mode') === mode);
      });
      pcFreeWrap.style.display = mode === 'free' ? 'block' : 'none';
      pcLinesWrap.style.display = mode === 'lines' ? 'block' : 'none';
      pcTokensWrap.style.display = mode === 'tokens' ? 'block' : 'none';
      pcHintText.textContent = mode === 'free'
        ? '用鼠标或手指划选所需片段，然后点下方按钮一键复制。'
        : (mode === 'lines' ? '轻点单行或多行（支持跳行选），按原文顺序自动换行拼接。' : '轻点需要提取的词块、网址或验证码，自动按顺序拼接。');
      updatePartialCopyControls();
    }

    function renderPartialCopyLists() {
      pcLinesList.innerHTML = PC_STATE.lines.length === 0
        ? '<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">没有可选文本行</div>'
        : PC_STATE.lines.map((line, i) => {
            const sel = PC_STATE.selectedLines.has(i);
            return '<button type="button" class="pc-line-item' + (sel ? ' selected' : '') + '" data-idx="' + i + '">'
              + '<span class="pc-line-num">' + (sel ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : (i + 1)) + '</span>'
              + '<span style="flex:1;min-width:0;">' + escapeHtml(line) + '</span>'
              + '</button>';
          }).join('');

      pcTokensList.innerHTML = PC_STATE.tokens.length === 0
        ? '<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:13px;">未能提取出分词片段，请切回「自由划选」</div>'
        : PC_STATE.tokens.map((tok, i) => {
            const sel = PC_STATE.selectedTokens.has(i);
            return '<button type="button" class="pc-token-chip' + (sel ? ' selected' : '') + '" data-idx="' + i + '">'
              + escapeHtml(tok)
              + '</button>';
          }).join('');
    }

    function openPartialCopyModal(msgId) {
      const msg = STATE.messages.find(m => m.id === msgId);
      const rawText = (msg && msg.content && !msg.content.startsWith('data:image/')) ? msg.content : '';
      if (!rawText.trim()) return;
      PC_STATE.text = rawText;
      PC_STATE.lines = splitLinesForPartialCopy(rawText);
      PC_STATE.tokens = tokenizeForPartialCopy(rawText);
      PC_STATE.selectedLines = new Set();
      PC_STATE.selectedTokens = new Set();

      pcTotalChars.textContent = '共 ' + rawText.length + ' 字';
      pcTabLines.textContent = '按行 (' + PC_STATE.lines.length + ')';
      pcTabTokens.textContent = '分词 (' + PC_STATE.tokens.length + ')';
      pcFreeTextarea.value = rawText;
      pcFreeTextarea.classList.toggle('is-code', looksLikeCode(rawText));
      pcFreeTextarea.setSelectionRange(0, 0);
      renderPartialCopyLists();
      setPartialCopyMode('free');
      partialCopyModal.classList.add('active');
    }

    pcSegBar.addEventListener('click', (e) => {
      const btn = e.target.closest('.pc-seg-btn');
      if (!btn) return;
      setPartialCopyMode(btn.getAttribute('data-mode') || 'free');
    });

    pcLinesList.addEventListener('click', (e) => {
      const item = e.target.closest('.pc-line-item');
      if (!item) return;
      const idx = parseInt(item.getAttribute('data-idx'), 10);
      if (PC_STATE.selectedLines.has(idx)) PC_STATE.selectedLines.delete(idx);
      else PC_STATE.selectedLines.add(idx);
      renderPartialCopyLists();
      updatePartialCopyControls();
    });

    pcTokensList.addEventListener('click', (e) => {
      const chip = e.target.closest('.pc-token-chip');
      if (!chip) return;
      const idx = parseInt(chip.getAttribute('data-idx'), 10);
      if (PC_STATE.selectedTokens.has(idx)) PC_STATE.selectedTokens.delete(idx);
      else PC_STATE.selectedTokens.add(idx);
      renderPartialCopyLists();
      updatePartialCopyControls();
    });

    ['select', 'keyup', 'mouseup', 'touchend'].forEach(evt => {
      pcFreeTextarea.addEventListener(evt, updatePartialCopyControls);
    });
    document.addEventListener('selectionchange', () => {
      if (partialCopyModal.classList.contains('active') && PC_STATE.mode === 'free') {
        updatePartialCopyControls();
      }
    });

    btnPcClear.addEventListener('click', () => {
      if (PC_STATE.mode === 'free') {
        pcFreeTextarea.setSelectionRange(0, 0);
      } else if (PC_STATE.mode === 'lines') {
        PC_STATE.selectedLines.clear();
        renderPartialCopyLists();
      } else {
        PC_STATE.selectedTokens.clear();
        renderPartialCopyLists();
      }
      updatePartialCopyControls();
    });

    btnPcCopyAll.addEventListener('click', async () => {
      if (!PC_STATE.text) return;
      await copyText(PC_STATE.text, '已复制全文 (' + PC_STATE.text.length + ' 字)');
      partialCopyModal.classList.remove('active');
    });

    btnPcCopySelected.addEventListener('click', async () => {
      const picked = getCurrentPartialSelection();
      if (!picked) return;
      await copyText(picked, '已复制已选部分 (' + picked.length + ' 字)');
      partialCopyModal.classList.remove('active');
    });

    btnClosePartialCopy.addEventListener('click', () => partialCopyModal.classList.remove('active'));
    partialCopyModal.addEventListener('click', (e) => {
      if (e.target === partialCopyModal) partialCopyModal.classList.remove('active');
    });

    // Boot
    checkAuth();
  </script>
</body>
</html>`;
}
