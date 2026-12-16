// Isolated Guest Share Pages (Apple HIG / Linear Design, Zero Admin Leakage)

function escapeHtml(text) {
  if (!text) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatRemaining(expiresAt) {
  if (!expiresAt) return '长期有效';
  const diff = expiresAt - Date.now();
  if (diff <= 0) return '已过期';
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days >= 1) return `${days} 天后过期`;
  if (hours >= 1) return `${hours} 小时后过期`;
  return `${Math.max(1, mins)} 分钟后过期`;
}

function looksLikeCode(text) {
  if (!text || text.length < 18) return false;
  if (/^\s*(\{[\s\S]*\}|\[[\s\S]*\])\s*$/.test(text) && text.includes(':')) return true;
  const signals = [
    /^\s*(import |export |const |let |function |class |def |fn |SELECT |CREATE TABLE |<!DOCTYPE |#include )/m,
    /^\s*(\$ |sudo |docker |kubectl |git |curl |ssh |npm |pnpm )/m,
    /[{};]\s*\n.*[{}();]/,
  ];
  return signals.some((re) => re.test(text));
}

function linkifyText(text, isCode) {
  const escaped = escapeHtml(text);
  if (isCode) return escaped;
  return escaped.replace(/(https?:\/\/[^\s<>&"']+)/gi, (url) => {
    let clean = url;
    let suffix = '';
    while (/[.,;:!?)]$/.test(clean)) {
      suffix = clean.slice(-1) + suffix;
      clean = clean.slice(0, -1);
    }
    return `<a href="${clean}" target="_blank" rel="noopener noreferrer" class="url-chip">${clean.replace(/^https?:\/\//i, '')}</a>${suffix}`;
  });
}

const SHARED_STYLES = `
  :root {
    --bg: #F5F5F7;
    --card-bg: #FFFFFF;
    --card-border: rgba(0, 0, 0, 0.06);
    --card-shadow: 0 1px 2px rgba(0, 0, 0, 0.04), 0 8px 24px rgba(0, 0, 0, 0.04);
    --text-main: #1D1D1F;
    --text-muted: #6E6E73;
    --text-subtle: #86868B;
    --accent: #0071E3;
    --accent-hover: #0077ED;
    --accent-soft: rgba(0, 113, 227, 0.09);
    --accent-ring: rgba(0, 113, 227, 0.18);
    --btn-bg: #FFFFFF;
    --btn-bg-hover: #F2F2F5;
    --btn-border: rgba(0, 0, 0, 0.09);
    --fill-subtle: rgba(0, 0, 0, 0.04);
    --separator: rgba(0, 0, 0, 0.06);
    --green: #30D158;
    --amber: #FF9F0A;
    --red: #FF3B30;
    --font: -apple-system, BlinkMacSystemFont, "SF Pro Text", "SF Pro Display", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif;
    --mono: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
    --ease: cubic-bezier(0.22, 1, 0.36, 1);
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: #09090B;
      --card-bg: #121215;
      --card-border: rgba(255, 255, 255, 0.08);
      --card-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 12px 32px rgba(0, 0, 0, 0.45);
      --text-main: #EDEDEF;
      --text-muted: #A1A1AA;
      --text-subtle: #71717A;
      --accent: #0071E3;
      --accent-hover: #0A84FF;
      --accent-soft: rgba(10, 132, 255, 0.14);
      --accent-ring: rgba(10, 132, 255, 0.24);
      --btn-bg: #18181C;
      --btn-bg-hover: #222228;
      --btn-border: rgba(255, 255, 255, 0.1);
      --fill-subtle: rgba(255, 255, 255, 0.05);
      --separator: rgba(255, 255, 255, 0.07);
      --red: #FF453A;
    }
  }
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
  html, body {
    min-height: 100vh;
    min-height: 100dvh;
    width: 100%;
    background: var(--bg);
    color: var(--text-main);
    font-family: var(--font);
    -webkit-font-smoothing: antialiased;
    overflow-x: clip;
  }
  body {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: calc(24px + env(safe-area-inset-top, 0px)) 16px calc(32px + env(safe-area-inset-bottom, 0px));
    line-height: 1.55;
  }
  .shell {
    width: 100%;
    max-width: 680px;
    background: var(--card-bg);
    border: 1px solid var(--card-border);
    border-radius: 20px;
    box-shadow: var(--card-shadow);
    padding: 22px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
  }
  .shell-narrow {
    max-width: 390px;
    text-align: center;
    align-items: center;
    padding: 30px 24px;
  }
  .top-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
  }
  .file-head {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1;
  }
  .ext-badge {
    width: 44px;
    height: 44px;
    border-radius: 11px;
    background: var(--accent-soft);
    color: var(--accent-hover);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.02em;
    flex-shrink: 0;
    text-transform: uppercase;
  }
  .title-wrap {
    display: flex;
    flex-direction: column;
    gap: 3px;
    min-width: 0;
    flex: 1;
  }
  .title {
    font-size: 16.5px;
    font-weight: 600;
    letter-spacing: -0.02em;
    color: var(--text-main);
    word-break: break-word;
    overflow-wrap: anywhere;
  }
  .meta {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: var(--text-subtle);
    font-variant-numeric: tabular-nums;
  }
  .meta-pill {
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--fill-subtle);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .preview-box {
    width: 100%;
    border-radius: 14px;
    border: 1px solid var(--card-border);
    background: var(--fill-subtle);
    padding: 14px 16px;
    max-height: 58dvh;
    overflow-y: auto;
    font-size: 14px;
    line-height: 1.65;
    color: var(--text-main);
    white-space: pre-wrap;
    word-break: break-word;
    overflow-wrap: anywhere;
    user-select: text;
  }
  .preview-box.is-code {
    font-family: var(--mono);
    font-size: 12.5px;
    line-height: 1.55;
  }
  .img-box {
    width: 100%;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid var(--card-border);
    background: var(--fill-subtle);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .img-box img {
    max-width: 100%;
    max-height: 62dvh;
    object-fit: contain;
    display: block;
  }
  .url-chip {
    display: inline-block;
    padding: 1px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent-hover);
    text-decoration: none;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    vertical-align: bottom;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    padding-top: 12px;
    border-top: 1px solid var(--separator);
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    height: 38px;
    padding: 0 15px;
    border-radius: 10px;
    font-size: 13.5px;
    font-weight: 500;
    font-family: inherit;
    color: var(--text-main);
    background: var(--btn-bg);
    border: 1px solid var(--btn-border);
    text-decoration: none;
    cursor: pointer;
    transition: background-color 0.16s var(--ease), transform 0.12s var(--ease);
    white-space: nowrap;
  }
  .btn:hover { background: var(--btn-bg-hover); }
  .btn:active { transform: scale(0.98); }
  .btn-primary {
    background: var(--accent);
    border-color: transparent;
    color: #FFFFFF;
  }
  .btn-primary:hover { background: var(--accent-hover); }
  .pass-input {
    width: 100%;
    height: 44px;
    padding: 0 14px;
    border-radius: 11px;
    border: 1px solid var(--btn-border);
    background: var(--fill-subtle);
    color: var(--text-main);
    font-size: 16px;
    font-family: inherit;
    text-align: center;
    letter-spacing: 2px;
    outline: none;
  }
  .pass-input:focus {
    border-color: var(--accent);
    box-shadow: 0 0 0 3px var(--accent-ring);
    background: var(--card-bg);
  }
  .err-msg {
    font-size: 12.5px;
    color: var(--red);
    min-height: 18px;
  }
  .icon-circle {
    width: 50px;
    height: 50px;
    border-radius: 14px;
    background: var(--fill-subtle);
    border: 1px solid var(--card-border);
    color: var(--text-muted);
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .toast {
    position: fixed;
    top: calc(16px + env(safe-area-inset-top, 0px));
    left: 50%;
    transform: translateX(-50%) translateY(-16px);
    opacity: 0;
    pointer-events: none;
    padding: 8px 16px;
    border-radius: 999px;
    background: var(--card-bg);
    border: 1px solid var(--card-border);
    box-shadow: var(--card-shadow);
    font-size: 13px;
    font-weight: 500;
    color: var(--text-main);
    transition: all 0.22s var(--ease);
    z-index: 99;
  }
  .toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
  .dl-panel {
    width: 100%;
    border-radius: 14px;
    border: 1px solid var(--card-border);
    background: var(--fill-subtle);
    padding: 13px 15px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
  }
  .dl-panel[hidden] { display: none; }
  .dl-head-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    min-width: 0;
    font-size: 12.5px;
  }
  .dl-status-wrap {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    min-width: 0;
    color: var(--text-main);
    font-weight: 500;
  }
  .dl-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    flex-shrink: 0;
  }
  .dl-dot.is-paused { background: var(--amber); }
  .dl-dot.is-done { background: var(--green); }
  .dl-dot.is-error { background: var(--red); }
  .dl-pct {
    font-variant-numeric: tabular-nums;
    font-weight: 600;
    color: var(--text-main);
    white-space: nowrap;
  }
  .dl-bar-track {
    width: 100%;
    height: 6px;
    border-radius: 999px;
    background: var(--separator);
    overflow: hidden;
  }
  .dl-bar-fill {
    height: 100%;
    width: 0%;
    border-radius: 999px;
    background: var(--accent);
    transition: width 0.16s var(--ease), background-color 0.2s var(--ease);
  }
  .dl-bar-fill.is-paused { background: var(--amber); }
  .dl-bar-fill.is-done { background: var(--green); }
  .dl-bar-fill.is-error { background: var(--red); }
  .dl-foot-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    font-size: 12px;
    color: var(--text-muted);
    font-variant-numeric: tabular-nums;
  }
  .dl-metrics {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    min-width: 0;
  }
  .dl-controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
  .dl-ctrl-btn {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 28px;
    padding: 0 10px;
    border-radius: 8px;
    border: 1px solid var(--btn-border);
    background: var(--btn-bg);
    color: var(--text-main);
    font-size: 12px;
    font-weight: 500;
    font-family: inherit;
    cursor: pointer;
    transition: background-color 0.15s var(--ease), transform 0.12s var(--ease);
    white-space: nowrap;
  }
  .dl-ctrl-btn:hover { background: var(--btn-bg-hover); }
  .dl-ctrl-btn:active { transform: scale(0.98); }
  @media (max-width: 520px) {
    .shell { padding: 16px; border-radius: 16px; }
    .actions .btn { flex: 1 1 auto; }
  }
`;

const BASE_HEAD = (title) => `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
  <meta name="referrer" content="no-referrer">
  <title>${escapeHtml(title)}</title>
  <style>${SHARED_STYLES}</style>
</head>`;

export function renderShareNotFoundPage() {
  return `${BASE_HEAD('链接不可用')}
<body>
  <main class="shell shell-narrow">
    <div class="icon-circle" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9"/>
        <line x1="15" y1="9" x2="9" y2="15"/>
        <line x1="9" y1="9" x2="15" y2="15"/>
      </svg>
    </div>
    <h1 class="title">该分享链接不存在或已失效</h1>
    <p style="font-size: 13px; color: var(--text-muted);">链接可能已过期、达到下载次数上限或已被分享者撤销。</p>
  </main>
</body>
</html>`;
}

export function renderSharePasscodePage(token) {
  return `${BASE_HEAD('需要提取码')}
<body>
  <main class="shell shell-narrow">
    <div class="icon-circle" style="background: var(--accent-soft); color: var(--accent-hover); border-color: transparent;" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
      </svg>
    </div>
    <div>
      <h1 class="title" style="margin-bottom: 4px;">受保护的临时分享</h1>
      <p style="font-size: 13px; color: var(--text-muted);">请输入分享者提供的访问提取码</p>
    </div>
    <form id="passForm" style="width: 100%; display: flex; flex-direction: column; gap: 10px;">
      <input type="password" id="passInput" class="pass-input" placeholder="输入提取码" autocomplete="off" autofocus required>
      <div class="err-msg" id="errMsg"></div>
      <button type="submit" id="submitBtn" class="btn btn-primary" style="width: 100%; height: 42px;">验证并查看</button>
    </form>
  </main>
  <script>
    const form = document.getElementById('passForm');
    const input = document.getElementById('passInput');
    const errMsg = document.getElementById('errMsg');
    const btn = document.getElementById('submitBtn');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const code = input.value.trim();
      if (!code) return;
      btn.disabled = true;
      btn.textContent = '验证中...';
      errMsg.textContent = '';
      try {
        const res = await fetch('/s/${encodeURIComponent(token)}/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: code }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          location.reload();
        } else {
          errMsg.textContent = data.error || '提取码错误';
          input.select();
        }
      } catch (_) {
        errMsg.textContent = '网络异常，请重试';
      } finally {
        btn.disabled = false;
        btn.textContent = '验证并查看';
      }
    });
  </script>
</body>
</html>`;
}

export function renderShareLandingPage({ share, message, displayName, downloadName, isImage, isFile }) {
  const tokenEnc = encodeURIComponent(share.token);
  const rawDownloadUrl = `/s/${tokenEnc}/raw?dl=1`;
  const rawInlineUrl = `/s/${tokenEnc}/raw?inline=1`;
  const rawText = (message.content && !message.content.startsWith('data:image/')) ? message.content : '';
  const hasText = rawText.trim().length > 0;
  const isCode = hasText && looksLikeCode(rawText);

  const extMatch = (downloadName || displayName || '').match(/\.([a-zA-Z0-9]{1,6})$/);
  const extLabel = (extMatch ? extMatch[1] : (isImage ? 'IMG' : (isFile ? 'FILE' : 'TXT'))).slice(0, 5).toUpperCase();

  const sizeLabel = (isImage || isFile) && message.file_size
    ? formatBytes(message.file_size)
    : `${rawText.length} 字符`;

  const remainingDl = share.max_downloads > 0
    ? `剩余下载 ${Math.max(0, share.max_downloads - share.download_count)}/${share.max_downloads} 次`
    : '';

  const encodingLabel = !isImage && !isFile
    ? (share.encoding === 'utf8' ? 'UTF-8 (无 BOM)' : 'UTF-8 BOM (通用)')
    : '';

  return `${BASE_HEAD(displayName)}
<body>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <main class="shell">
    <div class="top-row">
      <div class="file-head">
        <div class="ext-badge" aria-hidden="true">${escapeHtml(extLabel)}</div>
        <div class="title-wrap">
          <h1 class="title">${escapeHtml(displayName)}</h1>
          <div class="meta">
            <span class="meta-pill">${escapeHtml(sizeLabel)}</span>
            <span class="meta-pill">${escapeHtml(formatRemaining(share.expires_at))}</span>
            ${remainingDl ? `<span class="meta-pill">${escapeHtml(remainingDl)}</span>` : ''}
            ${encodingLabel ? `<span class="meta-pill">${escapeHtml(encodingLabel)}</span>` : ''}
          </div>
        </div>
      </div>
    </div>

    ${isImage ? `
      <div class="img-box">
        <img src="${rawInlineUrl}" alt="${escapeHtml(displayName)}">
      </div>
    ` : ''}

    ${hasText ? `
      <div class="preview-box${isCode ? ' is-code' : ''}" id="textPreview">${linkifyText(rawText, isCode)}</div>
    ` : ''}

    ${!isImage && !hasText ? `
      <div style="padding: 18px 16px; border-radius: 14px; background: var(--fill-subtle); border: 1px solid var(--card-border); font-size: 13.5px; color: var(--text-muted);">
        二进制或压缩包文件无法在线预览，请点击下方按钮直接下载原文件（支持实时测速与断点续传）。
      </div>
    ` : ''}

    ${(isImage || isFile) ? `
      <section class="dl-panel" id="dlPanel" hidden aria-live="polite">
        <div class="dl-head-row">
          <div class="dl-status-wrap">
            <span class="dl-dot" id="dlDot"></span>
            <span id="dlStatusText">准备下载</span>
          </div>
          <span class="dl-pct" id="dlPct">0%</span>
        </div>
        <div class="dl-bar-track">
          <div class="dl-bar-fill" id="dlBarFill"></div>
        </div>
        <div class="dl-foot-row">
          <div class="dl-metrics">
            <span id="dlBytesText">0 B</span>
            <span id="dlSpeedText">--</span>
            <span id="dlEtaText"></span>
          </div>
          <div class="dl-controls">
            <button type="button" class="dl-ctrl-btn" id="btnDlToggle">暂停</button>
            <button type="button" class="dl-ctrl-btn" id="btnDlCancel">取消</button>
          </div>
        </div>
      </section>
    ` : ''}

    <div class="actions">
      ${(isImage || isFile) ? `
        <button type="button" class="btn btn-primary" id="btnStreamDownload">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          <span id="btnStreamDownloadLabel">${isImage ? '保存原图' : '下载原文件'}</span>
        </button>
        <a class="btn" href="${rawDownloadUrl}" download="${escapeHtml(downloadName)}" id="btnDirectDownload" title="交由浏览器或系统下载器接管">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
            <polyline points="15 3 21 3 21 9"/>
            <line x1="10" y1="14" x2="21" y2="3"/>
          </svg>
          浏览器直下
        </a>
      ` : `
        <a class="btn btn-primary" href="${rawDownloadUrl}" download="${escapeHtml(downloadName)}">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
            <polyline points="7 10 12 15 17 10"/>
            <line x1="12" y1="15" x2="12" y2="3"/>
          </svg>
          下载 .txt 文件
        </a>
        <a class="btn" href="/s/${tokenEnc}/raw?dl=1&enc=${share.encoding === 'utf8' ? 'utf8-bom' : 'utf8'}" download="${escapeHtml(downloadName)}" title="切换另一种 UTF-8 编码下载">
          ${share.encoding === 'utf8' ? '下载 BOM 通用版' : '下载无 BOM 代码版'}
        </a>
      `}

      ${hasText ? `
        <button type="button" class="btn" id="btnCopyAll">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <rect x="9" y="9" width="13" height="13" rx="2"/>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
          </svg>
          复制全文
        </button>
      ` : ''}
    </div>
  </main>
  ${(hasText || isImage || isFile) ? `
  <script>
    const toast = document.getElementById('toast');
    let toastTimer = null;
    function showTip(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add('show');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
    }
    ${hasText ? `
    const rawContent = ${JSON.stringify(rawText).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')};
    const btnCopyAll = document.getElementById('btnCopyAll');
    if (btnCopyAll) {
      btnCopyAll.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(rawContent);
          showTip('已复制到剪贴板');
        } catch (_) {
          const ta = document.createElement('textarea');
          ta.value = rawContent;
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
          showTip('已复制到剪贴板');
        }
      });
    }` : ''}
    ${(isImage || isFile) ? `
    (() => {
      const DL_URL = ${JSON.stringify(rawDownloadUrl).replace(/</g, '\\u003c')};
      const DL_NAME = ${JSON.stringify(downloadName || displayName || 'download').replace(/</g, '\\u003c')};
      const KNOWN_SIZE = ${Number(message.file_size || 0)};
      const DEFAULT_LABEL = ${JSON.stringify(isImage ? '保存原图' : '下载原文件')};
      const MAX_IN_MEMORY = 520 * 1024 * 1024;

      const btnStart = document.getElementById('btnStreamDownload');
      const btnStartLabel = document.getElementById('btnStreamDownloadLabel');
      const btnDirect = document.getElementById('btnDirectDownload');
      const panel = document.getElementById('dlPanel');
      const dot = document.getElementById('dlDot');
      const statusText = document.getElementById('dlStatusText');
      const pctEl = document.getElementById('dlPct');
      const barFill = document.getElementById('dlBarFill');
      const bytesText = document.getElementById('dlBytesText');
      const speedText = document.getElementById('dlSpeedText');
      const etaText = document.getElementById('dlEtaText');
      const btnToggle = document.getElementById('btnDlToggle');
      const btnCancel = document.getElementById('btnDlCancel');
      if (!btnStart || !panel) return;

      const state = {
        status: 'idle',
        chunks: [],
        loaded: 0,
        total: KNOWN_SIZE > 0 ? KNOWN_SIZE : 0,
        mimeType: ${JSON.stringify(message.mime_type || 'application/octet-stream').replace(/</g, '\\u003c')},
        controller: null,
        samples: [],
        speedBps: 0,
      };

      function fmtBytes(b) {
        if (!b || b <= 0) return '0 B';
        const k = 1024;
        const units = ['B', 'KB', 'MB', 'GB'];
        const i = Math.min(units.length - 1, Math.floor(Math.log(b) / Math.log(k)));
        return (b / Math.pow(k, i)).toFixed(i >= 2 ? 2 : 1) + ' ' + units[i];
      }
      function fmtSpeed(bps) {
        if (!bps || bps <= 0) return '测速中...';
        return fmtBytes(bps) + '/s';
      }
      function fmtEta(sec) {
        if (!isFinite(sec) || sec <= 0 || sec > 86400) return '';
        const s = Math.ceil(sec);
        if (s < 60) return '约 ' + s + ' 秒';
        const m = Math.floor(s / 60);
        const r = s % 60;
        return '约 ' + m + ' 分 ' + r + ' 秒';
      }

      function renderProgress() {
        if (state.status === 'idle') {
          panel.hidden = true;
          btnStartLabel.textContent = DEFAULT_LABEL;
          return;
        }
        panel.hidden = false;
        const pct = state.total > 0 ? Math.min(100, Math.round((state.loaded / state.total) * 100)) : 0;
        pctEl.textContent = state.total > 0 ? (pct + '%') : fmtBytes(state.loaded);
        barFill.style.width = (state.status === 'done' ? 100 : pct) + '%';
        barFill.className = 'dl-bar-fill' + (state.status === 'paused' ? ' is-paused' : state.status === 'done' ? ' is-done' : state.status === 'error' ? ' is-error' : '');
        dot.className = 'dl-dot' + (state.status === 'paused' ? ' is-paused' : state.status === 'done' ? ' is-done' : state.status === 'error' ? ' is-error' : '');
        bytesText.textContent = state.total > 0 ? (fmtBytes(state.loaded) + ' / ' + fmtBytes(state.total)) : fmtBytes(state.loaded);

        if (state.status === 'running') {
          statusText.textContent = state.loaded > 0 ? '正在下载（支持断点续传）' : '连接节点中...';
          speedText.textContent = fmtSpeed(state.speedBps);
          etaText.textContent = (state.total > state.loaded && state.speedBps > 0) ? fmtEta((state.total - state.loaded) / state.speedBps) : '';
          btnToggle.hidden = false;
          btnToggle.textContent = '暂停';
          btnCancel.textContent = '取消';
          btnStartLabel.textContent = '下载中 ' + (state.total > 0 ? pct + '%' : '');
        } else if (state.status === 'paused') {
          statusText.textContent = '已暂停，可随时断点续传';
          speedText.textContent = '已暂停';
          etaText.textContent = '';
          btnToggle.hidden = false;
          btnToggle.textContent = '继续下载';
          btnCancel.textContent = '取消';
          btnStartLabel.textContent = '继续下载 (' + pct + '%)';
        } else if (state.status === 'done') {
          statusText.textContent = '下载完成，已保存';
          speedText.textContent = state.speedBps > 0 ? ('均速 ' + fmtSpeed(state.speedBps)) : '已完成';
          etaText.textContent = '';
          btnToggle.hidden = true;
          btnCancel.textContent = '关闭';
          btnStartLabel.textContent = '重新下载';
        } else if (state.status === 'error') {
          statusText.textContent = '下载中断，可点击重试续传';
          speedText.textContent = '连接异常';
          etaText.textContent = '';
          btnToggle.hidden = false;
          btnToggle.textContent = '重试续传';
          btnCancel.textContent = '取消';
          btnStartLabel.textContent = '重试续传';
        }
      }

      function pushSample(now, loaded) {
        state.samples.push({ t: now, b: loaded });
        while (state.samples.length > 2 && now - state.samples[0].t > 1600) {
          state.samples.shift();
        }
        const first = state.samples[0];
        const dt = (now - first.t) / 1000;
        if (dt >= 0.15) {
          state.speedBps = Math.max(0, (loaded - first.b) / dt);
        }
      }

      function saveCompletedBlob() {
        const blob = new Blob(state.chunks, { type: state.mimeType || 'application/octet-stream' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = DL_NAME;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        state.chunks = [];
      }

      async function pumpDownload(resume) {
        if (!resume) {
          state.chunks = [];
          state.loaded = 0;
          state.total = KNOWN_SIZE > 0 ? KNOWN_SIZE : 0;
        }
        state.status = 'running';
        state.samples = [{ t: performance.now(), b: state.loaded }];
        state.speedBps = 0;
        const controller = new AbortController();
        state.controller = controller;
        renderProgress();

        const headers = {};
        const requestedFrom = state.loaded;
        if (requestedFrom > 0) {
          headers['Range'] = 'bytes=' + requestedFrom + '-';
        }

        try {
          const res = await fetch(DL_URL, { headers, signal: controller.signal, credentials: 'same-origin' });
          if (res.status === 416 && state.total > 0 && state.loaded >= state.total) {
            state.status = 'done';
            saveCompletedBlob();
            renderProgress();
            showTip('文件已保存');
            return;
          }
          if (!res.ok) {
            throw new Error('HTTP ' + res.status);
          }

          const ct = res.headers.get('content-type');
          if (ct) state.mimeType = ct.split(';')[0].trim();

          if (res.status === 206) {
            const cr = res.headers.get('content-range') || '';
            const m = cr.match(/bytes\\s+(\\d+)-(\\d+)\\/(\\d+|\\*)/i);
            if (m) {
              const startPos = parseInt(m[1], 10);
              if (startPos !== requestedFrom) {
                state.chunks = [];
                state.loaded = 0;
              }
              if (m[3] !== '*') {
                state.total = parseInt(m[3], 10);
              }
            }
          } else if (res.status === 200) {
            if (requestedFrom > 0) {
              state.chunks = [];
              state.loaded = 0;
            }
            const cl = parseInt(res.headers.get('content-length') || '0', 10);
            if (cl > 0) state.total = cl;
          }

          if (!res.body || typeof res.body.getReader !== 'function') {
            const blob = await res.blob();
            state.chunks = [blob];
            state.loaded = blob.size;
            state.total = blob.size;
            state.status = 'done';
            saveCompletedBlob();
            renderProgress();
            showTip('文件已保存');
            return;
          }

          const reader = res.body.getReader();
          let lastUi = 0;
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.byteLength) {
              state.chunks.push(value);
              state.loaded += value.byteLength;
              const now = performance.now();
              pushSample(now, state.loaded);
              if (now - lastUi >= 90) {
                lastUi = now;
                renderProgress();
              }
            }
          }

          if (state.total > 0 && state.loaded < state.total) {
            throw new Error('流提前中断');
          }
          state.total = Math.max(state.total, state.loaded);
          state.status = 'done';
          saveCompletedBlob();
          renderProgress();
          showTip('文件下载完成');
        } catch (err) {
          if (controller.signal.aborted) {
            return;
          }
          state.status = 'error';
          renderProgress();
          showTip('连接中断，可点击「重试续传」从断点继续');
        } finally {
          if (state.controller === controller) state.controller = null;
        }
      }

      btnStart.addEventListener('click', () => {
        if (KNOWN_SIZE > MAX_IN_MEMORY || typeof ReadableStream === 'undefined') {
          if (btnDirect) btnDirect.click();
          return;
        }
        if (state.status === 'running') {
          state.status = 'paused';
          if (state.controller) state.controller.abort();
          renderProgress();
          return;
        }
        if (state.status === 'paused' || state.status === 'error') {
          pumpDownload(true);
          return;
        }
        pumpDownload(false);
      });

      btnToggle.addEventListener('click', () => {
        if (state.status === 'running') {
          state.status = 'paused';
          if (state.controller) state.controller.abort();
          renderProgress();
        } else if (state.status === 'paused' || state.status === 'error') {
          pumpDownload(true);
        }
      });

      btnCancel.addEventListener('click', () => {
        if (state.controller) state.controller.abort();
        state.chunks = [];
        state.loaded = 0;
        state.status = 'idle';
        renderProgress();
      });
    })();` : ''}
  </script>` : ''}
</body>
</html>`;
}
