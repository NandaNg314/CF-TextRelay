import { renderHTML } from './html.js';
import { parseSingleByteRange } from './range.js';
import {
  ICON_APPLE_180_B64,
  ICON_ANY_192_B64,
  ICON_ANY_512_B64,
  ICON_MASKABLE_512_B64,
  APP_ICON_SVG,
} from './icons.js';
import {
  renderShareLandingPage,
  renderSharePasscodePage,
  renderShareNotFoundPage,
} from './share-page.js';

const DEFAULT_SHARE_DOMAIN = '';
const DEFAULT_MAX_UPLOAD_BYTES = 500 * 1024 * 1024; // 单文件默认上限 500 MB（>8MB 自动走 R2 分片断点续传，突破单请求 100MB 限制）
const MULTIPART_CHUNK_SIZE = 8 * 1024 * 1024; // R2 规范要求非末片 >= 5MB，固定 8MB 兼顾断点粒度与吞吐

const IMAGE_EXT_MIME_MAP = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  bmp: 'image/bmp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  heic: 'image/heic',
  heif: 'image/heif',
};

function classifyUploadFile(fileName, rawType) {
  const safeName = String(fileName || 'file.bin').trim();
  const extMatch = safeName.match(/\.([a-zA-Z0-9]+)$/);
  const extLower = extMatch ? extMatch[1].toLowerCase() : '';
  const rawMime = String(rawType || '').trim().toLowerCase();
  const inferredImgMime = IMAGE_EXT_MIME_MAP[extLower] || '';
  const isImage = rawMime.startsWith('image/') || ((!rawMime || rawMime === 'application/octet-stream') && !!inferredImgMime);
  const mimeType = (rawMime && rawMime !== 'application/octet-stream')
    ? rawMime
    : (inferredImgMime || 'application/octet-stream');
  const ext = extLower || (isImage ? 'png' : 'bin');
  const folder = isImage ? 'images' : 'files';
  return {
    type: isImage ? 'image' : 'file',
    isImage,
    mimeType,
    ext,
    folder,
  };
}

function isSafeStorageKey(fileKey) {
  return (
    typeof fileKey === 'string' &&
    fileKey.length > 0 &&
    fileKey.length < 300 &&
    !fileKey.includes('..') &&
    !fileKey.includes('\\') &&
    !fileKey.includes('\0') &&
    (fileKey.startsWith('images/') || fileKey.startsWith('files/'))
  );
}

function getMaxUploadBytes(env) {
  const rawBytes = Number(env?.MAX_UPLOAD_BYTES);
  if (Number.isFinite(rawBytes) && rawBytes > 0) return rawBytes;
  const rawMb = Number(env?.MAX_UPLOAD_MB);
  if (Number.isFinite(rawMb) && rawMb > 0) return Math.round(rawMb * 1024 * 1024);
  return DEFAULT_MAX_UPLOAD_BYTES;
}
const SESSION_COOKIE_NAME = 'cf_tr_session'; // 保持 Cookie 名与迁移会话兼容
const ALLOWED_CSRF_HEADERS = new Set(["CF-TextRelay"]);
const DEFAULT_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const SESSION_SLIDING_WINDOW_MS = 15 * 24 * 60 * 60 * 1000;
const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const PBKDF2_ITERATIONS = 100000;

let schemaEnsured = false;
const passcodeFailMap = new Map();

function jsonResponse(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, If-None-Match, Range',
      'Access-Control-Expose-Headers': 'ETag, Content-Length, Content-Range, Accept-Ranges',
      ...headers,
    },
  });
}

function guestSecurityHeaders(extra = {}) {
  return {
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Cache-Control': 'private, no-store, max-age=0',
    ...extra,
  };
}

function shareNotFoundResponse() {
  return new Response(renderShareNotFoundPage(), {
    status: 404,
    headers: guestSecurityHeaders({ 'Content-Type': 'text/html; charset=utf-8' }),
  });
}

function decodeBase64Png(b64) {
  const binaryStr = atob(b64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return new Response(bytes, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=604800, stale-while-revalidate=86400',
    },
  });
}

// 128-bit CSPRNG URL-safe share token (22 chars, zero timestamp / sequential patterns)
function generateShareToken() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function generateSaltHex() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const enc = new TextEncoder();
  const ba = enc.encode(a);
  const bb = enc.encode(b);
  if (ba.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i];
  return diff === 0;
}

async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

function parseCookies(cookieHeader) {
  const map = {};
  if (!cookieHeader) return map;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) map[k] = v;
  }
  return map;
}

async function createShareGrantCookie(request, env, share) {
  const exp = Date.now() + 3600 * 1000;
  const secret = `${env.AUTH_PASSWORD || env.AUTH_PASSWORD_HASH || 'share-secret'}:${share.token}:${share.passcode_salt}`;
  const sig = await hmacHex(secret, `${share.token}.${exp}`);
  const secureFlag = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `cf_sg=${exp}.${sig}; Path=/s/${share.token}; HttpOnly; SameSite=Lax; Max-Age=3600${secureFlag}`;
}

async function hasValidShareGrant(request, env, share) {
  const cookies = parseCookies(request.headers.get('Cookie') || '');
  const raw = cookies.cf_sg;
  if (!raw) return false;
  const dot = raw.indexOf('.');
  if (dot === -1) return false;
  const exp = Number(raw.slice(0, dot));
  const sig = raw.slice(dot + 1);
  if (!Number.isFinite(exp) || exp < Date.now() || !sig) return false;
  const secret = `${env.AUTH_PASSWORD || env.AUTH_PASSWORD_HASH || 'share-secret'}:${share.token}:${share.passcode_salt}`;
  const expected = await hmacHex(secret, `${share.token}.${exp}`);
  return timingSafeEqualStr(sig, expected);
}

function checkPasscodeRateLimit(key) {
  const now = Date.now();
  const entry = passcodeFailMap.get(key);
  if (!entry) return { blocked: false };
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return { blocked: true, retrySec: Math.ceil((entry.lockedUntil - now) / 1000) };
  }
  if (entry.windowEnd < now) {
    passcodeFailMap.delete(key);
  }
  return { blocked: false };
}

function recordPasscodeFailure(key) {
  const now = Date.now();
  const entry = passcodeFailMap.get(key);
  if (!entry || entry.windowEnd < now) {
    passcodeFailMap.set(key, { count: 1, windowEnd: now + 5 * 60 * 1000, lockedUntil: 0 });
  } else {
    entry.count += 1;
    if (entry.count >= 5) {
      entry.lockedUntil = now + 5 * 60 * 1000;
    }
  }
  if (passcodeFailMap.size > 500) {
    for (const [k, v] of passcodeFailMap) {
      if (v.windowEnd < now) passcodeFailMap.delete(k);
    }
  }
}

function sanitizeFilename(name, fallback) {
  const cleaned = String(name || '')
    .replace(/[\r\n\t\0/\\:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 96);
  return cleaned || fallback;
}

function buildShareNames(share, msg, isImage, isFile) {
  if (isImage) {
    const rawName = msg.file_name || 'image.png';
    const displayName = sanitizeFilename(share.title || rawName, rawName);
    return { displayName, downloadName: sanitizeFilename(rawName, 'image.png') };
  }
  if (isFile) {
    const rawName = msg.file_name || 'file.bin';
    const displayName = sanitizeFilename(share.title || rawName, rawName);
    return { displayName, downloadName: sanitizeFilename(rawName, 'file.bin') };
  }
  // Plain text exported as .txt
  let base = share.title ? share.title.trim() : '';
  if (!base && msg.content) {
    const firstLine = msg.content.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
    base = firstLine.slice(0, 32);
  }
  if (!base) {
    const d = new Date(msg.created_at || Date.now());
    const pad = (n) => String(n).padStart(2, '0');
    base = `note-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
  }
  base = sanitizeFilename(base, 'note');
  const downloadName = /\.[a-zA-Z0-9]{1,8}$/.test(base) ? base : `${base}.txt`;
  return { displayName: downloadName, downloadName };
}

function buildContentDisposition(disposition, filename) {
  const safeAscii = filename.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_') || 'download';
  const encoded = encodeURIComponent(filename);
  return `${disposition}; filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

function encodeTextBytes(text, encoding) {
  const normalized = String(text || '');
  if (encoding === 'utf8') {
    const lf = normalized.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
    return new TextEncoder().encode(lf);
  }
  // Default: UTF-8 with BOM + CRLF for universal cross-platform compatibility (Win Notepad/Office/WeChat/macOS/iOS/Android)
  const crlf = normalized.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n/g, '\r\n');
  const body = new TextEncoder().encode(crlf);
  const out = new Uint8Array(3 + body.length);
  out[0] = 0xef;
  out[1] = 0xbb;
  out[2] = 0xbf;
  out.set(body, 3);
  return out;
}

function decodeDataUrl(dataUrl) {
  const m = /^data:([^;,]+);base64,(.+)$/i.exec(dataUrl || '');
  if (!m) return null;
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { mime: m[1], bytes };
}

function isShareActive(share, now = Date.now()) {
  if (!share) return false;
  if (share.expires_at && share.expires_at <= now) return false;
  if (share.max_downloads > 0 && share.download_count >= share.max_downloads) return false;
  return true;
}

const MAX_EDGE_CACHE_BYTES = 50 * 1024 * 1024; // 50 MB safe ceiling for caches.default tee()

function buildR2CacheRequest(hostname, fileKey) {
  // Internal-only cache key on the zone; /__r2_edge_cache/* is never routed publicly
  return new Request(`https://${hostname}/__r2_edge_cache/${encodeURIComponent(fileKey)}`, {
    method: 'GET',
  });
}

async function purgeR2EdgeCache(fileKey, adminHost, shareHost) {
  if (!fileKey || typeof caches === 'undefined' || !caches.default) return;
  const hosts = new Set([adminHost, shareHost].filter(Boolean));
  for (const h of hosts) {
    try {
      await caches.default.delete(buildR2CacheRequest(h, fileKey));
    } catch (_) {}
  }
}

async function deleteKeysFromBucket(bucket, keys) {
  if (!bucket || !Array.isArray(keys) || keys.length === 0) return;
  for (let i = 0; i < keys.length; i += 50) {
    const slice = keys.slice(i, i + 50);
    try {
      await bucket.delete(slice);
    } catch (_) {
      for (const k of slice) {
        try { await bucket.delete(k); } catch (_) {}
      }
    }
  }
}

async function deleteR2Keys(env, keys) {
  const validKeys = (keys || []).filter(Boolean);
  if (validKeys.length === 0) return;
  const primary = env.BUCKET || env.R2;
  await deleteKeysFromBucket(primary, validKeys);
  if (env.LEGACY_BUCKET && env.LEGACY_BUCKET !== primary) {
    await deleteKeysFromBucket(env.LEGACY_BUCKET, validKeys);
  }
}

/**
 * 从对象存储（Cloudflare R2 主/旧桶 或 本地适配桶）流式响应文件，原生支持 HTTP Range 断点续传 (206 / 416)
 */
async function serveFileFromBucket({ env, bucket, fileKey, fallbackMime, rangeHeader, responseHeaders }) {
  const candidates = [];
  const primary = bucket || env?.BUCKET || env?.R2;
  if (primary) candidates.push(primary);
  if (env?.LEGACY_BUCKET && env.LEGACY_BUCKET !== primary) candidates.push(env.LEGACY_BUCKET);
  if (candidates.length === 0) return null;

  const backendTag = env?.STORAGE_BACKEND || (primary?.rootDir ? 'local' : 'r2');
  const hasRange = !!(rangeHeader && typeof rangeHeader === 'string' && rangeHeader.trim().startsWith('bytes='));

  for (const b of candidates) {
    if (!hasRange) {
      // 全量请求直接单次 GET，省掉多余的 HEAD 往返延迟
      const object = await b.get(fileKey);
      if (!object) continue;

      const baseHeaders = new Headers(responseHeaders);
      if (typeof object.writeHttpMetadata === 'function') {
        object.writeHttpMetadata(baseHeaders);
      }
      if (!baseHeaders.get('Content-Type')) {
        baseHeaders.set('Content-Type', fallbackMime || 'application/octet-stream');
      }
      baseHeaders.set('Accept-Ranges', 'bytes');
      if (object.httpEtag) {
        baseHeaders.set('ETag', object.httpEtag);
      }
      if (object.size != null) {
        baseHeaders.set('Content-Length', String(object.size));
      }
      baseHeaders.set('X-Storage-Backend', backendTag);
      return new Response(object.body, { status: 200, headers: baseHeaders });
    }

    const head = await b.head(fileKey);
    if (!head) continue;

    const baseHeaders = new Headers(responseHeaders);
    if (typeof head.writeHttpMetadata === 'function') {
      head.writeHttpMetadata(baseHeaders);
    }
    if (!baseHeaders.get('Content-Type')) {
      baseHeaders.set('Content-Type', fallbackMime || 'application/octet-stream');
    }
    baseHeaders.set('Accept-Ranges', 'bytes');
    if (head.httpEtag) {
      baseHeaders.set('ETag', head.httpEtag);
    }
    baseHeaders.set('X-Storage-Backend', backendTag);

    const parsedRange = parseSingleByteRange(rangeHeader, head.size);
    if (parsedRange?.invalid) {
      baseHeaders.set('Content-Range', `bytes */${head.size}`);
      return new Response(null, { status: 416, headers: baseHeaders });
    }

    if (parsedRange) {
      const partial = await b.get(fileKey, {
        range: { offset: parsedRange.start, length: parsedRange.length },
      });
      if (!partial) continue;
      baseHeaders.set('Content-Range', `bytes ${parsedRange.start}-${parsedRange.end}/${head.size}`);
      baseHeaders.set('Content-Length', String(parsedRange.length));
      return new Response(partial.body, { status: 206, headers: baseHeaders });
    }

    const object = await b.get(fileKey);
    if (!object) continue;
    if (object.size != null) {
      baseHeaders.set('Content-Length', String(object.size));
    }
    return new Response(object.body, { status: 200, headers: baseHeaders });
  }

  return null;
}

export async function ensureTable(db, force = false) {
  if (!force) return;
  if (schemaEnsured) return;
  try {
    await db.batch([
      db.prepare(`
        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,
          content TEXT NOT NULL,
          type TEXT DEFAULT 'text',
          file_key TEXT,
          file_name TEXT,
          file_size INTEGER,
          mime_type TEXT,
          pinned INTEGER DEFAULT 0,
          starred INTEGER DEFAULT 0,
          created_at INTEGER NOT NULL
        )
      `),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_messages_pinned_created ON messages(pinned DESC, created_at DESC)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_messages_starred_created ON messages(starred DESC, created_at DESC)`),
      db.prepare(`
        CREATE TABLE IF NOT EXISTS shares (
          token TEXT PRIMARY KEY,
          message_id TEXT NOT NULL,
          title TEXT,
          passcode_hash TEXT,
          passcode_salt TEXT,
          encoding TEXT DEFAULT 'utf8-bom',
          max_downloads INTEGER DEFAULT 0,
          download_count INTEGER DEFAULT 0,
          expires_at INTEGER,
          created_at INTEGER NOT NULL
        )
      `),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_shares_message_id ON shares(message_id)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_shares_expires_at ON shares(expires_at)`),
      db.prepare(`
        CREATE TABLE IF NOT EXISTS sessions (
          id TEXT PRIMARY KEY,
          token_hash TEXT NOT NULL UNIQUE,
          device_name TEXT NOT NULL,
          client_type TEXT DEFAULT 'web',
          ip_hint TEXT,
          created_at INTEGER NOT NULL,
          last_seen_at INTEGER NOT NULL,
          expires_at INTEGER NOT NULL
        )
      `),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash)`),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at)`),
      db.prepare(`
        CREATE TABLE IF NOT EXISTS auth_attempts (
          ip TEXT PRIMARY KEY,
          fail_count INTEGER DEFAULT 0,
          window_end INTEGER NOT NULL,
          locked_until INTEGER DEFAULT 0
        )
      `),
      db.prepare(`
        CREATE TABLE IF NOT EXISTS app_config (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        )
      `),
    ]);
    schemaEnsured = true;
  } catch (e) {
    console.error('Failed to auto-init schema:', e);
  }
}

const DATA_REV_KEY = 'data_rev';

function parseDataRev(raw) {
  if (!raw || typeof raw !== 'string') return { rev: '', nextExp: 0 };
  const [revPart, expPart] = raw.split('|');
  const nextExp = parseInt(expPart || '0', 10) || 0;
  return { rev: (revPart || '').trim(), nextExp };
}

function makeRevToken(now = Date.now()) {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  const rand = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${now}_${rand}`;
}

async function readDataRev(db) {
  try {
    const row = await db.prepare('SELECT value FROM app_config WHERE key = ?').bind(DATA_REV_KEY).first();
    return parseDataRev(row?.value);
  } catch (_) {
    return { rev: '', nextExp: 0 };
  }
}

async function writeDataRev(db, rev, nextExp = 0, now = Date.now()) {
  const val = `${rev}|${nextExp || 0}`;
  try {
    await db.prepare(
      'INSERT OR REPLACE INTO app_config (key, value, updated_at) VALUES (?, ?, ?)'
    ).bind(DATA_REV_KEY, val, now).run();
  } catch (_) {}
  return { rev, nextExp: nextExp || 0 };
}

/**
 * 所有变更 messages / shares 的写路径调用，递增单行主键版本号以支持 1 行点查短路 304
 */
async function bumpDataRevision(db) {
  const now = Date.now();
  return writeDataRev(db, makeRevToken(now), 0, now);
}

// 256-bit CSPRNG opaque session token
function generateSessionToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'tr_' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function hexToBytes(hex) {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function hashPasswordPBKDF2(password, saltHex = null, iterations = PBKDF2_ITERATIONS) {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const usedSaltHex = saltHex || bytesToHex(salt);
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    baseKey,
    256
  );
  return `v1$${iterations}$${usedSaltHex}$${bytesToHex(new Uint8Array(bits))}`;
}

async function verifyPasswordPBKDF2(password, encoded) {
  const parts = String(encoded || '').split('$');
  if (parts.length !== 4 || parts[0] !== 'v1') return false;
  const iterations = parseInt(parts[1], 10);
  const saltHex = parts[2];
  const expectedHex = parts[3];
  if (!Number.isFinite(iterations) || iterations < 10000 || iterations > PBKDF2_ITERATIONS || !saltHex || !expectedHex) {
    return false;
  }
  const derived = await hashPasswordPBKDF2(password, saltHex, iterations);
  return timingSafeEqualStr(derived, encoded);
}

async function getStoredPasswordHash(db, env) {
  if (db) {
    try {
      const row = await db.prepare('SELECT value FROM app_config WHERE key = ?').bind('auth_password_pbkdf2').first();
      if (row && row.value && row.value.startsWith('v1$')) return row.value;
    } catch (_) {}
  }
  if (env.AUTH_PASSWORD_HASH && String(env.AUTH_PASSWORD_HASH).startsWith('v1$')) {
    return String(env.AUTH_PASSWORD_HASH);
  }
  return null;
}

async function verifyMasterPassword(inputPassword, db, env) {
  if (!inputPassword) return false;
  const storedHash = await getStoredPasswordHash(db, env);
  if (storedHash) {
    return verifyPasswordPBKDF2(inputPassword, storedHash);
  }
  // 严格 fail-closed：未配置密码且无数据库哈希时一律拒绝登录，绝不回退弱默认口令
  const expectedPassword = env.AUTH_PASSWORD || '';
  if (!expectedPassword) return false;
  return timingSafeEqualStr(inputPassword, expectedPassword);
}

function maskIpHint(ip) {
  if (!ip) return 'unknown';
  if (ip.includes('.')) {
    const segs = ip.split('.');
    if (segs.length === 4) return `${segs[0]}.${segs[1]}.*.*`;
  }
  if (ip.includes(':')) {
    const segs = ip.split(':').filter(Boolean);
    if (segs.length >= 2) return `${segs[0]}:${segs[1]}::*`;
  }
  return ip.slice(0, 16);
}

function sanitizeDeviceName(raw, request) {
  const cleaned = String(raw || '').replace(/[\r\n\t\0<>]/g, '').trim().slice(0, 64);
  if (cleaned) return cleaned;
  const ua = request.headers.get('User-Agent') || '';
  let os = '未知设备';
  if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Macintosh|Mac OS/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';
  return `${os} · ${browser}`;
}

function buildSessionCookie(request, rawToken, maxAgeSec) {
  const secureFlag = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=${rawToken}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${secureFlag}`;
}

function clearSessionCookie(request) {
  const secureFlag = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`;
}

async function checkLoginRateLimit(db, ip) {
  const now = Date.now();
  const row = await db.prepare('SELECT fail_count, window_end, locked_until FROM auth_attempts WHERE ip = ?').bind(ip).first();
  if (!row) return { blocked: false };
  if (row.locked_until && row.locked_until > now) {
    return { blocked: true, retrySec: Math.ceil((row.locked_until - now) / 1000) };
  }
  if (row.window_end < now) {
    await db.prepare('DELETE FROM auth_attempts WHERE ip = ?').bind(ip).run();
  }
  return { blocked: false };
}

async function recordLoginFailure(db, ip) {
  const now = Date.now();
  const row = await db.prepare('SELECT fail_count, window_end FROM auth_attempts WHERE ip = ?').bind(ip).first();
  const count = (!row || row.window_end < now) ? 1 : (row.fail_count + 1);
  const windowEnd = now + 30 * 60 * 1000;
  let lockedUntil = 0;
  if (count >= 10) lockedUntil = now + 30 * 60 * 1000;
  else if (count >= 5) lockedUntil = now + 5 * 60 * 1000;
  await db.prepare(`
    INSERT INTO auth_attempts (ip, fail_count, window_end, locked_until)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(ip) DO UPDATE SET fail_count = excluded.fail_count, window_end = excluded.window_end, locked_until = excluded.locked_until
  `).bind(ip, count, windowEnd, lockedUntil).run();
  return { count, lockedUntil };
}

async function clearLoginFailures(db, ip) {
  await db.prepare('DELETE FROM auth_attempts WHERE ip = ?').bind(ip).run();
}

function isSameOriginCsrfSafe(request) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const xrw = request.headers.get('X-Requested-With') || '';
  if (!ALLOWED_CSRF_HEADERS.has(xrw)) return false;
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  if (origin && origin !== url.origin) return false;
  const referer = request.headers.get('Referer');
  if (!origin && referer && !referer.startsWith(url.origin + '/')) return false;
  return true;
}

async function verifyAuth(request, env, db, ctx = null) {
  if (!db) return null;

  let rawToken = '';
  let viaCookie = false;

  const authHeader = request.headers.get('Authorization') || '';
  if (authHeader.startsWith('Bearer ')) {
    const candidate = authHeader.slice(7).trim();
    if (candidate.startsWith('tr_')) {
      rawToken = candidate;
    }
  }
  if (!rawToken) {
    const cookies = parseCookies(request.headers.get('Cookie') || '');
    if (cookies[SESSION_COOKIE_NAME]) {
      rawToken = cookies[SESSION_COOKIE_NAME];
      viaCookie = true;
    }
  }

  if (!rawToken || !rawToken.startsWith('tr_')) return null;
  if (viaCookie && !isSameOriginCsrfSafe(request)) return null;

  const tokenHash = await sha256Hex(rawToken);
  const now = Date.now();
  let session = null;
  try {
    session = await db.prepare(
      'SELECT id, device_name, client_type, ip_hint, created_at, last_seen_at, expires_at FROM sessions WHERE token_hash = ?'
    ).bind(tokenHash).first();
  } catch (err) {
    if (String(err.message || '').includes('no such table')) {
      await ensureTable(db, true);
      return null;
    }
    throw err;
  }

  if (!session || session.expires_at <= now) {
    return null;
  }

  // Sliding refresh in background via ctx.waitUntil (0ms added latency)
  if (now - session.last_seen_at > SESSION_TOUCH_INTERVAL_MS) {
    let nextExpires = session.expires_at;
    if (session.client_type !== 'cli' && (session.expires_at - now) < SESSION_SLIDING_WINDOW_MS) {
      nextExpires = now + DEFAULT_SESSION_TTL_MS;
    }
    const touchPromise = db.prepare('UPDATE sessions SET last_seen_at = ?, expires_at = ? WHERE id = ?')
      .bind(now, nextExpires, session.id)
      .run()
      .catch(() => {});
    if (ctx && typeof ctx.waitUntil === 'function') {
      ctx.waitUntil(touchPromise);
    } else {
      await touchPromise;
    }
    session.last_seen_at = now;
    session.expires_at = nextExpires;
  }

  return { session, viaCookie };
}

async function handleShareHostRequest(request, env, url, ctx = null) {
  const path = url.pathname;
  const method = request.method;

  if (path === '/robots.txt' && method === 'GET') {
    return new Response('User-agent: *\nDisallow: /\n', {
      headers: guestSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }),
    });
  }

  if ((path === '/favicon.ico' || path === '/icon-192.png') && method === 'GET') {
    return decodeBase64Png(ICON_ANY_192_B64);
  }
  if (path === '/icon.svg' && method === 'GET') {
    return new Response(APP_ICON_SVG, {
      headers: {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'public, max-age=604800',
      },
    });
  }

  // Strictly match /s/:token, /s/:token/verify, /s/:token/raw
  const match = /^\/s\/([A-Za-z0-9_-]{16,40})(?:\/(verify|raw))?$/.exec(path);
  if (!match) {
    return shareNotFoundResponse();
  }

  const token = match[1];
  const subAction = match[2] || '';

  const db = env.DB || env.info_db;
  if (!db) return shareNotFoundResponse();

  // Single JOIN query instead of 2 sequential cross-Pacific D1 round-trips
  const joined = await db.prepare(`
    SELECT
      s.token, s.message_id, s.title, s.passcode_hash, s.passcode_salt,
      s.encoding, s.max_downloads, s.download_count, s.expires_at, s.created_at,
      m.id AS m_id, m.content AS m_content, m.type AS m_type, m.file_key AS m_file_key,
      m.file_name AS m_file_name, m.file_size AS m_file_size, m.mime_type AS m_mime_type,
      m.created_at AS m_created_at
    FROM shares s
    INNER JOIN messages m ON m.id = s.message_id
    WHERE s.token = ?
  `).bind(token).first();

  const rangeHdrEarly = (request.headers.get('Range') || '').trim();
  const isResumeContinuation = subAction === 'raw' && method === 'GET' && /^bytes=[1-9]\d*-/i.test(rangeHdrEarly);
  const allowResumeOnExhausted = Boolean(
    joined &&
    !(joined.expires_at && joined.expires_at <= Date.now()) &&
    isResumeContinuation &&
    joined.max_downloads > 0 &&
    joined.download_count === joined.max_downloads
  );

  if (!joined || (!isShareActive(joined) && !allowResumeOnExhausted)) {
    return shareNotFoundResponse();
  }

  const share = {
    token: joined.token,
    message_id: joined.message_id,
    title: joined.title,
    passcode_hash: joined.passcode_hash,
    passcode_salt: joined.passcode_salt,
    encoding: joined.encoding,
    max_downloads: joined.max_downloads,
    download_count: joined.download_count,
    expires_at: joined.expires_at,
    created_at: joined.created_at,
  };
  const msg = {
    id: joined.m_id,
    content: joined.m_content,
    type: joined.m_type,
    file_key: joined.m_file_key,
    file_name: joined.m_file_name,
    file_size: joined.m_file_size,
    mime_type: joined.m_mime_type,
    created_at: joined.m_created_at,
  };

  // POST /s/:token/verify - Validate share passcode and issue scoped HttpOnly cookie
  if (subAction === 'verify' && method === 'POST') {
    if (!share.passcode_hash) {
      return jsonResponse({ success: true }, 200, guestSecurityHeaders());
    }
    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rlKey = `${token}:${clientIp}`;
    const rl = checkPasscodeRateLimit(rlKey);
    if (rl.blocked) {
      return jsonResponse(
        { success: false, error: `尝试次数过多，请 ${rl.retrySec} 秒后再试` },
        429,
        guestSecurityHeaders()
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch (_) {
      return jsonResponse({ success: false, error: '请求格式错误' }, 400, guestSecurityHeaders());
    }
    const inputCode = String(body.passcode || '').trim();
    const candidateHash = await sha256Hex(`${share.passcode_salt}:${inputCode}`);

    if (!timingSafeEqualStr(candidateHash, share.passcode_hash)) {
      recordPasscodeFailure(rlKey);
      return jsonResponse({ success: false, error: '提取码错误' }, 403, guestSecurityHeaders());
    }

    passcodeFailMap.delete(rlKey);
    const cookie = await createShareGrantCookie(request, env, share);
    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: guestSecurityHeaders({
        'Content-Type': 'application/json; charset=utf-8',
        'Set-Cookie': cookie,
      }),
    });
  }

  // Passcode gate for GET landing / raw stream
  if (share.passcode_hash) {
    const granted = await hasValidShareGrant(request, env, share);
    if (!granted) {
      if (subAction === 'raw') {
        return new Response('Passcode required', {
          status: 403,
          headers: guestSecurityHeaders({ 'Content-Type': 'text/plain; charset=utf-8' }),
        });
      }
      return new Response(renderSharePasscodePage(token), {
        status: 200,
        headers: guestSecurityHeaders({ 'Content-Type': 'text/html; charset=utf-8' }),
      });
    }
  }

  const isImage = msg.type === 'image' || (msg.content && msg.content.startsWith('data:image/'));
  const isFile = !isImage && (msg.type === 'file' || !!msg.file_key);
  const { displayName, downloadName } = buildShareNames(share, msg, isImage, isFile);

  // GET /s/:token - Landing page
  if (!subAction && method === 'GET') {
    const html = renderShareLandingPage({
      share,
      message: msg,
      displayName,
      downloadName,
      isImage,
      isFile,
    });
    return new Response(html, {
      status: 200,
      headers: guestSecurityHeaders({ 'Content-Type': 'text/html; charset=utf-8' }),
    });
  }

  // GET /s/:token/raw - Stream original file / image or encoded .txt download
  if (subAction === 'raw' && method === 'GET') {
    const isInline = url.searchParams.get('inline') === '1';

    // Atomically enforce download limits on initial download (skip counting on Range resume start > 0)
    const rangeHdr = (request.headers.get('Range') || '').trim();
    const isResumeContinuation = /^bytes=[1-9]\d*-/i.test(rangeHdr);
    if (!isInline && !isResumeContinuation) {
      if (share.max_downloads > 0) {
        const res = await db.prepare(
          'UPDATE shares SET download_count = download_count + 1 WHERE token = ? AND download_count < max_downloads'
        ).bind(token).run();
        if (!res.meta || res.meta.changes !== 1) {
          return shareNotFoundResponse();
        }
        const revTask = bumpDataRevision(db).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(revTask);
        else await revTask;
      } else {
        const countUpdate = Promise.all([
          db.prepare('UPDATE shares SET download_count = download_count + 1 WHERE token = ?').bind(token).run(),
          bumpDataRevision(db),
        ]).catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(countUpdate);
        } else {
          await countUpdate;
        }
      }
    }

    // Local-bucket-backed image or raw file (streaming + HTTP Range resume)
    if (msg.file_key) {
      if (msg.file_key.includes('..') || (!msg.file_key.startsWith('images/') && !msg.file_key.startsWith('files/'))) {
        return shareNotFoundResponse();
      }
      const bucket = env.BUCKET || env.R2;
      if (!bucket && !env.LEGACY_BUCKET) return shareNotFoundResponse();

      const disposition = isInline && isImage ? 'inline' : 'attachment';
      const resp = await serveFileFromBucket({
        env,
        bucket,
        fileKey: msg.file_key,
        fallbackMime: msg.mime_type,
        rangeHeader: request.headers.get('Range'),
        responseHeaders: guestSecurityHeaders({
          'Content-Disposition': buildContentDisposition(disposition, downloadName),
        }),
      });
      return resp || shareNotFoundResponse();
    }

    // Legacy base64 image in D1
    if (isImage && msg.content && msg.content.startsWith('data:image/')) {
      const decoded = decodeDataUrl(msg.content);
      if (!decoded) return shareNotFoundResponse();
      const disposition = isInline ? 'inline' : 'attachment';
      return new Response(decoded.bytes, {
        status: 200,
        headers: guestSecurityHeaders({
          'Content-Type': decoded.mime,
          'Content-Length': String(decoded.bytes.byteLength),
          'Content-Disposition': buildContentDisposition(disposition, downloadName),
        }),
      });
    }

    // Plain text rendered as universal-encoding .txt download
    const requestedEnc = url.searchParams.get('enc');
    const finalEnc = requestedEnc === 'utf8' || requestedEnc === 'utf8-bom'
      ? requestedEnc
      : (share.encoding || 'utf8-bom');
    const txtBytes = encodeTextBytes(msg.content || '', finalEnc);

    return new Response(txtBytes, {
      status: 200,
      headers: guestSecurityHeaders({
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Length': String(txtBytes.byteLength),
        'Content-Disposition': buildContentDisposition('attachment', downloadName),
      }),
    });
  }

  return shareNotFoundResponse();
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;
    const configuredShareDomain = (env.SHARE_DOMAIN || DEFAULT_SHARE_DOMAIN).trim().toLowerCase();
    const reqHost = url.hostname.toLowerCase();
    const shareDomain = configuredShareDomain || reqHost;

    // Strict host isolation when an independent guest share domain (SHARE_DOMAIN) is configured
    if (configuredShareDomain && reqHost === configuredShareDomain) {
      return handleShareHostRequest(request, env, url, ctx);
    }

    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, If-None-Match, Range',
          'Access-Control-Expose-Headers': 'ETag, Content-Length, Content-Range, Accept-Ranges',
          'Access-Control-Max-Age': '86400',
        },
      });
    }

    // Serve /s/* directly when no dedicated SHARE_DOMAIN is configured (or on localhost); otherwise redirect to SHARE_DOMAIN
    if (path.startsWith('/s/')) {
      if (!configuredShareDomain || reqHost === 'localhost' || reqHost === '127.0.0.1') {
        return handleShareHostRequest(request, env, url, ctx);
      }
      return Response.redirect(`https://${configuredShareDomain}${path}${url.search}`, 302);
    }

    // Serve Frontend HTML SPA
    if (path === '/' || path === '/index.html') {
      const maxUploadMb = Math.round(getMaxUploadBytes(env) / (1024 * 1024));
      return new Response(renderHTML({ shareDomain, maxUploadMb }), {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-cache, must-revalidate',
        },
      });
    }

    // Fallback Web Share Target handler when Service Worker hasn't claimed yet
    if (path === '/_share-target' && method === 'POST') {
      try {
        const formData = await request.formData();
        const title = (formData.get('title') || '').toString().trim();
        const text = (formData.get('text') || '').toString().trim();
        const sharedUrl = (formData.get('url') || '').toString().trim();
        const combined = [title, text, sharedUrl].filter(Boolean).join('\n');
        const dest = new URL('/', request.url);
        if (combined) {
          dest.searchParams.set('share_text', combined.slice(0, 4000));
        }
        return Response.redirect(dest.toString(), 303);
      } catch (_) {
        return Response.redirect(new URL('/', request.url).toString(), 303);
      }
    }

    // PWA Manifest
    if (path === '/manifest.json') {
      const manifest = {
        id: '/',
        name: "CF-TextRelay",
        short_name: 'TextRelay',
        description: '极速、优雅的个人跨端文本、图片与文件剪贴板中转站',
        lang: 'zh-CN',
        start_url: '/?source=pwa',
        scope: '/',
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        background_color: '#F5F5F7',
        theme_color: '#F5F5F7',
        categories: ['productivity', 'utilities'],
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
        shortcuts: [
          {
            name: '新建速记',
            short_name: '写速记',
            description: '打开输入框立即发送文本',
            url: '/?action=compose',
            icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '粘贴并流转',
            short_name: '粘贴发送',
            description: '读取剪贴板内容准备流转',
            url: '/?action=paste',
            icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
          {
            name: '发送图片 / 拍照',
            short_name: '发图片',
            description: '从相册选图或拍照发送',
            url: '/?action=image',
            icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }],
          },
        ],
        share_target: {
          action: '/_share-target',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [
              {
                name: 'files',
                accept: ['image/*', 'text/*', 'application/pdf', 'application/zip', '*/*'],
              },
            ],
          },
        },
      };
      return new Response(JSON.stringify(manifest), {
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': 'public, max-age=3600, must-revalidate',
        },
      });
    }

    // PWA Service Worker
    if (path === '/sw.js') {
      const swCode = `
const SHELL_CACHE = 'cf-textrelay-shell-v5.0.2';
const MEDIA_CACHE = 'cf-textrelay-media-v1';
const SHARE_CACHE = 'cf-textrelay-share-v1';
const SHELL_ASSETS = [
  '/',
  '/manifest.json',
  '/apple-touch-icon.png',
  '/icon-192.png',
  '/icon-512.png',
  '/icon.svg'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== MEDIA_CACHE && k !== SHARE_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'CLEAR_AUTH_CACHE') {
    caches.delete(MEDIA_CACHE);
    caches.delete(SHARE_CACHE);
  }
  if (e.data && e.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);

  if (url.origin !== self.location.origin) return;

  if (url.pathname === '/_share-target' && req.method === 'POST') {
    e.respondWith((async () => {
      try {
        const formData = await req.formData();
        const title = (formData.get('title') || '').toString().trim();
        const text = (formData.get('text') || '').toString().trim();
        const sharedUrl = (formData.get('url') || '').toString().trim();
        const files = formData.getAll('files').filter((f) => f && typeof f === 'object' && f.size > 0);

        const cache = await caches.open(SHARE_CACHE);
        const existingKeys = await cache.keys();
        await Promise.all(existingKeys.map((k) => cache.delete(k)));

        const maxFiles = Math.min(files.length, 30);
        for (let i = 0; i < maxFiles; i++) {
          const f = files[i];
          await cache.put(
            '/__shared-file-' + i,
            new Response(f, {
              headers: {
                'Content-Type': f.type || 'application/octet-stream',
                'X-File-Name': encodeURIComponent(f.name || ('shared-file-' + (i + 1))),
                'X-File-Size': String(f.size || 0),
              },
            })
          );
        }

        const payload = {
          text: [title, text, sharedUrl].filter(Boolean).join('\\n'),
          hasFile: maxFiles > 0,
          fileCount: maxFiles,
          ts: Date.now(),
        };
        await cache.put(
          '/__shared-meta',
          new Response(JSON.stringify(payload), {
            headers: { 'Content-Type': 'application/json' },
          })
        );
        return Response.redirect('/?shared=1', 303);
      } catch (_) {
        return Response.redirect('/', 303);
      }
    })());
    return;
  }

  if (req.method !== 'GET') return;

  if (url.pathname.startsWith('/api/files/images/') && !url.searchParams.has('download')) {
    e.respondWith((async () => {
      const cache = await caches.open(MEDIA_CACHE);
      const cacheKey = new Request(url.origin + url.pathname);
      const cached = await cache.match(cacheKey);
      if (cached) return cached;
      const netRes = await fetch(req);
      if (netRes && netRes.ok) {
        cache.put(cacheKey, netRes.clone()).then(async () => {
          const keys = await cache.keys();
          if (keys.length > 60) {
            await cache.delete(keys[0]);
          }
        }).catch(() => {});
      }
      return netRes;
    })());
    return;
  }

  if (url.pathname.startsWith('/api/')) return;

  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3800);
        const netRes = await fetch(req, { signal: ctrl.signal });
        clearTimeout(timer);
        if (netRes && netRes.ok) {
          cache.put('/', netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch (err) {
        const cachedShell = await cache.match('/');
        if (cachedShell) return cachedShell;
        throw err;
      }
    })());
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(SHELL_CACHE);
    const cached = await cache.match(url.pathname);
    const fetchPromise = fetch(req).then((res) => {
      if (res && res.ok) cache.put(url.pathname, res.clone()).catch(() => {});
      return res;
    }).catch(() => cached);
    return cached || fetchPromise;
  })());
});
`;
      return new Response(swCode, {
        headers: {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
        },
      });
    }

    // PWA Icons
    if (path === '/apple-touch-icon.png' || path === '/apple-touch-icon-precomposed.png') {
      return decodeBase64Png(ICON_APPLE_180_B64);
    }
    if (path === '/icon-192.png' || path === '/favicon.ico') {
      return decodeBase64Png(ICON_ANY_192_B64);
    }
    if (path === '/icon-512.png') {
      return decodeBase64Png(ICON_ANY_512_B64);
    }
    if (path === '/icon-maskable-512.png') {
      return decodeBase64Png(ICON_MASKABLE_512_B64);
    }
    if (path === '/icon.svg') {
      return new Response(APP_ICON_SVG, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=604800',
        },
      });
    }

    // Health check
    if (path === '/api/health') {
      return jsonResponse({
        status: 'ok',
        backend: env.STORAGE_BACKEND || 'local',
        time: Date.now(),
      });
    }

    // Auth v2 Endpoints (/api/auth/*)
    if (path.startsWith('/api/auth/')) {
      const db = env.DB || env.info_db;
      if (!db) {
        return jsonResponse({ success: false, error: '未检测到 D1 数据库绑定' }, 500);
      }

      // POST /api/auth/login
      if (path === '/api/auth/login' && method === 'POST') {
        try {
          const clientIp = request.headers.get('CF-Connecting-IP') || 'local';
          const rl = await checkLoginRateLimit(db, clientIp);
          if (rl.blocked) {
            return jsonResponse(
              { success: false, error: `密码错误次数过多，请 ${rl.retrySec} 秒后再试`, retry_after: rl.retrySec },
              429
            );
          }

          const body = await request.json();
          const inputPassword = String(body.password || '').trim();
          const clientType = ['web', 'android', 'cli'].includes(body.client_type) ? body.client_type : 'web';
          const deviceName = sanitizeDeviceName(body.device_name, request);
          const customTtlSec = parseInt(body.ttl_seconds || '0', 10);

          const valid = await verifyMasterPassword(inputPassword, db, env);
          if (!valid) {
            const failInfo = await recordLoginFailure(db, clientIp);
            if (failInfo.lockedUntil > Date.now()) {
              const retrySec = Math.ceil((failInfo.lockedUntil - Date.now()) / 1000);
              return jsonResponse(
                { success: false, error: `密码错误次数过多，已锁定 ${Math.ceil(retrySec / 60)} 分钟`, retry_after: retrySec },
                429
              );
            }
            const remaining = Math.max(1, 5 - failInfo.count);
            return jsonResponse(
              { success: false, error: failInfo.count >= 3 ? `访问密码错误（还可尝试 ${remaining} 次）` : '访问密码错误' },
              401
            );
          }

          await clearLoginFailures(db, clientIp);
          const now = Date.now();
          // Lazily prune expired sessions
          await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();

          let ttlMs = DEFAULT_SESSION_TTL_MS;
          if (clientType === 'cli') {
            ttlMs = (customTtlSec > 0 ? Math.min(customTtlSec, 86400) : 600) * 1000;
          } else if (customTtlSec >= 3600 && customTtlSec <= 90 * 86400) {
            ttlMs = customTtlSec * 1000;
          }

          const sessionId = crypto.randomUUID();
          const rawToken = generateSessionToken();
          const tokenHash = await sha256Hex(rawToken);
          const expiresAt = now + ttlMs;
          const ipHint = maskIpHint(clientIp);

          await db.prepare(`
            INSERT INTO sessions (id, token_hash, device_name, client_type, ip_hint, created_at, last_seen_at, expires_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `).bind(sessionId, tokenHash, deviceName, clientType, ipHint, now, now, expiresAt).run();

          const passwordHashed = !!(await getStoredPasswordHash(db, env));
          const sessionMeta = {
            id: sessionId,
            device_name: deviceName,
            client_type: clientType,
            ip_hint: ipHint,
            created_at: now,
            last_seen_at: now,
            expires_at: expiresAt,
          };

          if (clientType === 'web') {
            const cookie = buildSessionCookie(request, rawToken, Math.floor(ttlMs / 1000));
            return jsonResponse(
              { success: true, session: sessionMeta, password_hashed: passwordHashed },
              200,
              { 'Set-Cookie': cookie, 'Cache-Control': 'no-store' }
            );
          }

          return jsonResponse(
            { success: true, token: rawToken, session: sessionMeta, password_hashed: passwordHashed },
            200,
            { 'Cache-Control': 'no-store' }
          );
        } catch (_) {
          return jsonResponse({ success: false, error: '请求格式错误' }, 400);
        }
      }

      // GET /api/auth/me
      if (path === '/api/auth/me' && method === 'GET') {
        const auth = await verifyAuth(request, env, db, ctx);
        if (!auth) {
          return jsonResponse({ authenticated: false }, 401, { 'Cache-Control': 'no-store' });
        }
        const passwordHashed = !!(await getStoredPasswordHash(db, env));
        return jsonResponse(
          { authenticated: true, session: auth.session, password_hashed: passwordHashed },
          200,
          { 'Cache-Control': 'no-store' }
        );
      }

      // POST /api/auth/logout
      if (path === '/api/auth/logout' && method === 'POST') {
        const auth = await verifyAuth(request, env, db, ctx);
        if (auth) {
          await db.prepare('DELETE FROM sessions WHERE id = ?').bind(auth.session.id).run();
        }
        return jsonResponse(
          { success: true },
          200,
          { 'Set-Cookie': clearSessionCookie(request), 'Cache-Control': 'no-store' }
        );
      }

      // Protected session & password management endpoints
      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }

      // GET /api/auth/sessions
      if (path === '/api/auth/sessions' && method === 'GET') {
        const now = Date.now();
        const { results } = await db.prepare(`
          SELECT id, device_name, client_type, ip_hint, created_at, last_seen_at, expires_at
          FROM sessions
          WHERE expires_at > ?
          ORDER BY last_seen_at DESC
        `).bind(now).all();
        const sessions = (results || []).map((s) => ({
          ...s,
          is_current: s.id === auth.session.id,
        }));
        const passwordHashed = !!(await getStoredPasswordHash(db, env));
        return jsonResponse({ sessions, password_hashed: passwordHashed }, 200, { 'Cache-Control': 'no-store' });
      }

      // POST /api/auth/sessions/revoke-others
      if (path === '/api/auth/sessions/revoke-others' && method === 'POST') {
        await db.prepare('DELETE FROM sessions WHERE id != ?').bind(auth.session.id).run();
        return jsonResponse({ success: true });
      }

      // DELETE /api/auth/sessions/:id
      if (path.startsWith('/api/auth/sessions/') && method === 'DELETE') {
        const targetId = path.slice('/api/auth/sessions/'.length).trim();
        if (!targetId) {
          return jsonResponse({ success: false, error: '缺少会话 ID' }, 400);
        }
        await db.prepare('DELETE FROM sessions WHERE id = ?').bind(targetId).run();
        const extraHeaders = targetId === auth.session.id ? { 'Set-Cookie': clearSessionCookie(request) } : {};
        return jsonResponse({ success: true, revoked_current: targetId === auth.session.id }, 200, extraHeaders);
      }

      // POST /api/auth/password - Upgrade/change master password with PBKDF2-SHA256
      if (path === '/api/auth/password' && method === 'POST') {
        try {
          const body = await request.json();
          const currentPassword = String(body.current_password || '').trim();
          const newPassword = String(body.new_password || '').trim();
          const revokeOthers = body.revoke_others !== false;

          if (!currentPassword || !newPassword) {
            return jsonResponse({ success: false, error: '请填写当前密码与新密码' }, 400);
          }
          if (newPassword.length < 8 || newPassword.length > 128) {
            return jsonResponse({ success: false, error: '新密码长度需为 8 ~ 128 位' }, 400);
          }
          if (currentPassword === newPassword) {
            return jsonResponse({ success: false, error: '新密码不能与当前密码相同' }, 400);
          }

          const valid = await verifyMasterPassword(currentPassword, db, env);
          if (!valid) {
            return jsonResponse({ success: false, error: '当前密码验证失败' }, 403);
          }

          const encodedHash = await hashPasswordPBKDF2(newPassword);
          const now = Date.now();
          await db.prepare(`
            INSERT INTO app_config (key, value, updated_at)
            VALUES ('auth_password_pbkdf2', ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
          `).bind(encodedHash, now).run();

          if (revokeOthers) {
            await db.prepare('DELETE FROM sessions WHERE id != ?').bind(auth.session.id).run();
          }

          return jsonResponse({
            success: true,
            password_hashed: true,
            revoked_others: revokeOthers,
          });
        } catch (_) {
          return jsonResponse({ success: false, error: '请求格式错误' }, 400);
        }
      }

      return jsonResponse({ success: false, error: 'Not Found' }, 404);
    }

    // Protected Multipart Upload Endpoints (/api/uploads/* - Resumable R2 Chunked Upload up to 500MB)
    if (path.startsWith('/api/uploads/')) {
      const db = env.DB || env.info_db;
      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }
      const bucket = env.BUCKET || env.R2;
      if (!bucket || typeof bucket.createMultipartUpload !== 'function') {
        return jsonResponse({ success: false, error: '当前存储后端不支持分片断点续传' }, 501);
      }

      // POST /api/uploads/init
      if (path === '/api/uploads/init' && method === 'POST') {
        try {
          const body = await request.json();
          const fileName = String(body.file_name || '').trim();
          const fileSize = Number(body.file_size || 0);
          const rawMime = String(body.mime_type || '').trim();
          if (!fileName || !Number.isFinite(fileSize) || fileSize <= 0) {
            return jsonResponse({ success: false, error: '无效的文件元数据' }, 400);
          }
          const maxBytes = getMaxUploadBytes(env);
          if (fileSize > maxBytes) {
            const maxMb = Math.round(maxBytes / (1024 * 1024));
            return jsonResponse({ success: false, error: `单文件大小不能超过 ${maxMb}MB` }, 400);
          }
          const info = classifyUploadFile(fileName, rawMime);
          const createdAt = Date.now();
          const fileKey = `${info.folder}/${createdAt}-${crypto.randomUUID().slice(0, 8)}.${info.ext}`;
          const mpu = await bucket.createMultipartUpload(fileKey, {
            httpMetadata: { contentType: info.mimeType },
          });
          return jsonResponse({
            success: true,
            upload_id: mpu.uploadId,
            file_key: mpu.key,
            chunk_size: MULTIPART_CHUNK_SIZE,
            type: info.type,
            mime_type: info.mimeType,
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // PUT /api/uploads/part?upload_id=...&key=...&part_number=1
      if (path === '/api/uploads/part' && method === 'PUT') {
        try {
          const uploadId = (url.searchParams.get('upload_id') || '').trim();
          const fileKey = (url.searchParams.get('key') || '').trim();
          const partNumber = parseInt(url.searchParams.get('part_number') || '0', 10);
          if (!uploadId || !isSafeStorageKey(fileKey) || !Number.isFinite(partNumber) || partNumber < 1 || partNumber > 10000) {
            return jsonResponse({ success: false, error: '无效的分片参数' }, 400);
          }
          if (!request.body) {
            return jsonResponse({ success: false, error: '分片内容为空' }, 400);
          }
          const mpu = bucket.resumeMultipartUpload(fileKey, uploadId);
          const uploadedPart = await mpu.uploadPart(partNumber, request.body);
          return jsonResponse({
            success: true,
            partNumber: uploadedPart.partNumber,
            etag: uploadedPart.etag,
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message || '分片上传失败' }, 400);
        }
      }

      // POST /api/uploads/complete
      if (path === '/api/uploads/complete' && method === 'POST') {
        try {
          const body = await request.json();
          const uploadId = String(body.upload_id || '').trim();
          const fileKey = String(body.file_key || '').trim();
          const fileName = String(body.file_name || '').trim() || 'file.bin';
          const fileSize = Math.max(0, Number(body.file_size || 0));
          const rawMime = String(body.mime_type || '').trim();
          const caption = String(body.content || '').trim();
          const rawParts = Array.isArray(body.parts) ? body.parts : [];

          if (!uploadId || !isSafeStorageKey(fileKey) || rawParts.length === 0) {
            return jsonResponse({ success: false, error: '缺少合并分片所需参数' }, 400);
          }
          const maxBytes = getMaxUploadBytes(env);
          if (fileSize > maxBytes) {
            return jsonResponse({ success: false, error: '文件超出大小上限' }, 400);
          }

          const partMap = new Map();
          for (const p of rawParts) {
            const num = Number(p?.partNumber);
            const etag = String(p?.etag || '').trim();
            if (Number.isFinite(num) && num >= 1 && etag) {
              partMap.set(num, { partNumber: num, etag });
            }
          }
          const sortedParts = Array.from(partMap.values()).sort((a, b) => a.partNumber - b.partNumber);
          if (sortedParts.length === 0) {
            return jsonResponse({ success: false, error: '分片列表为空' }, 400);
          }

          const mpu = bucket.resumeMultipartUpload(fileKey, uploadId);
          const obj = await mpu.complete(sortedParts);
          const finalSize = Number(obj?.size || fileSize);
          const info = classifyUploadFile(fileName, rawMime);
          const id = crypto.randomUUID();
          const createdAt = Date.now();

          await db.prepare(`
            INSERT INTO messages (id, content, type, file_key, file_name, file_size, mime_type, pinned, starred, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
          `).bind(id, caption, info.type, fileKey, fileName, finalSize, info.mimeType, createdAt).run();
          await bumpDataRevision(db);

          return jsonResponse({
            success: true,
            message: {
              id,
              content: caption,
              type: info.type,
              file_key: fileKey,
              file_name: fileName,
              file_size: finalSize,
              mime_type: info.mimeType,
              pinned: 0,
              starred: 0,
              shares: [],
              share_count: 0,
              created_at: createdAt,
            },
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message || '合并分片失败' }, 500);
        }
      }

      // POST /api/uploads/abort
      if (path === '/api/uploads/abort' && method === 'POST') {
        try {
          const body = await request.json();
          const uploadId = String(body.upload_id || '').trim();
          const fileKey = String(body.file_key || '').trim();
          if (uploadId && isSafeStorageKey(fileKey)) {
            await bucket.resumeMultipartUpload(fileKey, uploadId).abort().catch(() => {});
          }
          return jsonResponse({ success: true });
        } catch (_) {
          return jsonResponse({ success: true });
        }
      }

      return jsonResponse({ success: false, error: 'Not Found' }, 404);
    }

    // Protected File Serving (Admin, edge-cached at nearest POP after session auth)
    if (path.startsWith('/api/files/')) {
      const db = env.DB || env.info_db;
      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }

      const bucket = env.BUCKET || env.R2;
      if (!bucket && !env.LEGACY_BUCKET) {
        return jsonResponse({ success: false, error: '未检测到对象存储绑定 (BUCKET)' }, 500);
      }

      const fileKey = decodeURIComponent(path.slice('/api/files/'.length));
      if (!fileKey) {
        return jsonResponse({ success: false, error: '缺少文件 key' }, 400);
      }

      if (fileKey.includes('..') || (!fileKey.startsWith('images/') && !fileKey.startsWith('files/'))) {
        return jsonResponse({ success: false, error: '非法的文件路径' }, 400);
      }

      try {
        const extraHeaders = {
          'Cache-Control': 'private, max-age=604800, immutable',
          'X-Content-Type-Options': 'nosniff',
        };
        const downloadName = url.searchParams.get('download');
        if (downloadName) {
          extraHeaders['Content-Disposition'] = buildContentDisposition('attachment', downloadName);
        }
        const resp = await serveFileFromBucket({
          env,
          bucket,
          fileKey,
          fallbackMime: 'application/octet-stream',
          rangeHeader: request.headers.get('Range'),
          responseHeaders: extraHeaders,
        });
        if (!resp) {
          return jsonResponse({ success: false, error: '文件不存在或已被删除' }, 404);
        }
        return resp;
      } catch (err) {
        return jsonResponse({ success: false, error: err.message }, 500);
      }
    }

    // Protected Share Index Management Endpoints (/api/shares)
    if (path.startsWith('/api/shares')) {
      const db = env.DB || env.info_db;
      if (!db) {
        return jsonResponse({ success: false, error: '未检测到 D1 数据库绑定' }, 500);
      }
      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }

      // GET /api/shares - List all active shares
      if (path === '/api/shares' && method === 'GET') {
        try {
          const now = Date.now();
          const { results } = await db.prepare(`
            SELECT
              s.token, s.message_id, s.title, s.encoding, s.max_downloads, s.download_count,
              s.expires_at, s.created_at,
              CASE WHEN s.passcode_hash IS NOT NULL THEN 1 ELSE 0 END AS has_passcode,
              m.type AS msg_type, m.file_name AS msg_file_name, m.file_size AS msg_file_size,
              SUBSTR(CASE WHEN m.content LIKE 'data:image/%' THEN '' ELSE m.content END, 1, 120) AS msg_preview
            FROM shares s
            INNER JOIN messages m ON m.id = s.message_id
            WHERE (s.expires_at IS NULL OR s.expires_at > ?)
              AND (s.max_downloads = 0 OR s.download_count < s.max_downloads)
            ORDER BY s.created_at DESC
          `).bind(now).all();

          const shares = (results || []).map((row) => ({
            ...row,
            url: `https://${shareDomain}/s/${row.token}`,
          }));
          return jsonResponse({ shares, share_domain: shareDomain });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/shares/revoke-all - Revoke all active shares
      if (path === '/api/shares/revoke-all' && method === 'POST') {
        try {
          await db.prepare('DELETE FROM shares').run();
          await bumpDataRevision(db);
          return jsonResponse({ success: true });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/shares - Create a high-entropy share index entry
      if (path === '/api/shares' && method === 'POST') {
        try {
          const body = await request.json();
          const messageId = String(body.message_id || '').trim();
          if (!messageId) {
            return jsonResponse({ success: false, error: '缺少目标记录 ID' }, 400);
          }

          const msg = await db.prepare('SELECT id, type, file_name FROM messages WHERE id = ?').bind(messageId).first();
          if (!msg) {
            return jsonResponse({ success: false, error: '目标记录不存在' }, 404);
          }

          const now = Date.now();
          const expiresMap = {
            '1h': 60 * 60 * 1000,
            '24h': 24 * 60 * 60 * 1000,
            '7d': 7 * 24 * 60 * 60 * 1000,
            '30d': 30 * 24 * 60 * 60 * 1000,
            never: null,
          };
          const expKey = Object.prototype.hasOwnProperty.call(expiresMap, body.expires_in) ? body.expires_in : '24h';
          const expiresAt = expiresMap[expKey] === null ? null : now + expiresMap[expKey];

          const maxDownloads = Math.max(0, Math.min(10000, parseInt(body.max_downloads || '0', 10) || 0));
          const encoding = body.encoding === 'utf8' ? 'utf8' : 'utf8-bom';
          const title = String(body.title || '').trim().slice(0, 120) || null;

          const passcodeRaw = String(body.passcode || '').trim();
          let passcodeHash = null;
          let passcodeSalt = null;
          if (passcodeRaw) {
            if (passcodeRaw.length < 2 || passcodeRaw.length > 32) {
              return jsonResponse({ success: false, error: '提取码长度需为 2~32 位' }, 400);
            }
            passcodeSalt = generateSaltHex();
            passcodeHash = await sha256Hex(`${passcodeSalt}:${passcodeRaw}`);
          }

          const token = generateShareToken();
          await db.prepare(`
            INSERT INTO shares (token, message_id, title, passcode_hash, passcode_salt, encoding, max_downloads, download_count, expires_at, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
          `).bind(
            token,
            messageId,
            title,
            passcodeHash,
            passcodeSalt,
            encoding,
            maxDownloads,
            expiresAt,
            now
          ).run();
          await bumpDataRevision(db);

          return jsonResponse({
            success: true,
            url: `https://${shareDomain}/s/${token}`,
            share: {
              token,
              message_id: messageId,
              title,
              encoding,
              max_downloads: maxDownloads,
              download_count: 0,
              expires_at: expiresAt,
              has_passcode: passcodeHash ? 1 : 0,
              created_at: now,
              url: `https://${shareDomain}/s/${token}`,
            },
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // DELETE /api/shares/:token - Revoke single share
      if (path.startsWith('/api/shares/') && method === 'DELETE') {
        const token = path.slice('/api/shares/'.length).trim();
        if (!token) {
          return jsonResponse({ success: false, error: '缺少分享令牌' }, 400);
        }
        try {
          await db.prepare('DELETE FROM shares WHERE token = ?').bind(token).run();
          await bumpDataRevision(db);
          return jsonResponse({ success: true });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }
    }

    // Protected Message Endpoints
    if (path.startsWith('/api/messages')) {
      const db = env.DB || env.info_db;
      if (!db) {
        return jsonResponse(
          {
            success: false,
            error: '未检测到 D1 数据库绑定。请检查 wrangler.toml 或 Cloudflare 后台配置。',
          },
          500
        );
      }

      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }

      // GET /api/messages (1 行主键 data_rev 短路 304 + 默认首屏 1000 条 + 复合索引 + 全库分类统计)
      if (path === '/api/messages' && method === 'GET') {
        try {
          const rawLimit = (url.searchParams.get('limit') || '1000').trim().toLowerCase();
          const limit = (rawLimit === 'all' || rawLimit === '0')
            ? 10000
            : Math.min(Math.max(parseInt(rawLimit, 10) || 1000, 1), 10000);
          const offset = Math.max(0, parseInt(url.searchParams.get('offset') || '0', 10) || 0);
          const now = Date.now();
          const ifNoneMatch = (request.headers.get('If-None-Match') || '').trim();

          // 第一步：仅主键点查 1 行 app_config('data_rev')，命中直接秒回 304（避免扫全表烧 D1 行读取限额）
          let revState = await readDataRev(db);
          const shareExpired = revState.nextExp > 0 && now >= revState.nextExp;
          if (revState.rev && !shareExpired && ifNoneMatch) {
            const fastEtag = `W/"r2-${revState.rev}-${offset}-${limit}"`;
            if (ifNoneMatch === fastEtag) {
              return new Response(null, {
                status: 304,
                headers: {
                  ETag: fastEtag,
                  'Cache-Control': 'no-cache',
                  'X-D1-Short-Circuit': '1',
                  'Access-Control-Allow-Origin': '*',
                  'Access-Control-Expose-Headers': 'ETag',
                },
              });
            }
          }

          // 若限时外链刚到期，顺手异步清理过期僵尸行，保持 shares 表极小
          if (shareExpired) {
            const pruneTask = db.prepare(
              'DELETE FROM shares WHERE (expires_at IS NOT NULL AND expires_at <= ?) OR (max_downloads > 0 AND download_count >= max_downloads)'
            ).bind(now).run().catch(() => {});
            if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(pruneTask);
            else await pruneTask;
          }

          const [countRow, { results: msgRows }, { results: shareRows }] = await Promise.all([
            db.prepare(`
              SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN type = 'image' OR content LIKE 'data:image/%' THEN 1 ELSE 0 END) AS image_count,
                SUM(CASE WHEN type = 'file' OR (file_key IS NOT NULL AND COALESCE(type, '') != 'image' AND content NOT LIKE 'data:image/%') THEN 1 ELSE 0 END) AS file_count,
                SUM(CASE WHEN COALESCE(starred, 0) = 1 THEN 1 ELSE 0 END) AS starred_count
              FROM messages
            `).first(),
            db.prepare(
              'SELECT id, content, type, file_key, file_name, file_size, mime_type, COALESCE(pinned, 0) AS pinned, COALESCE(starred, 0) AS starred, created_at FROM messages ORDER BY pinned DESC, created_at DESC LIMIT ? OFFSET ?'
            ).bind(limit, offset).all(),
            db.prepare(`
              SELECT token, message_id, title, encoding, max_downloads, download_count, expires_at, created_at,
                CASE WHEN passcode_hash IS NOT NULL THEN 1 ELSE 0 END AS has_passcode
              FROM shares
              WHERE (expires_at IS NULL OR expires_at > ?)
                AND (max_downloads = 0 OR download_count < max_downloads)
              ORDER BY created_at DESC
            `).bind(now).all(),
          ]);

          const totalCount = Number(countRow?.total ?? (msgRows || []).length);
          const imageCount = Number(countRow?.image_count || 0);
          const fileCount = Number(countRow?.file_count || 0);
          const starredCount = Number(countRow?.starred_count || 0);
          const textCount = Math.max(0, totalCount - imageCount - fileCount);
          const typeCounts = { text: textCount, image: imageCount, file: fileCount, starred: starredCount };
          const hasMore = (offset + (msgRows || []).length) < totalCount;

          // 计算活跃外链中最早的到期时间，写入 data_rev 供后续 304 精准过期判断
          let earliestShareExp = 0;
          for (const s of shareRows || []) {
            if (s.expires_at && s.expires_at > now) {
              if (earliestShareExp === 0 || s.expires_at < earliestShareExp) {
                earliestShareExp = Number(s.expires_at);
              }
            }
          }
          if (!revState.rev || shareExpired) {
            revState = await writeDataRev(db, makeRevToken(now), earliestShareExp, now);
          } else if (revState.nextExp !== earliestShareExp) {
            revState = await writeDataRev(db, revState.rev, earliestShareExp, now);
          }

          const etag = `W/"r2-${revState.rev}-${offset}-${limit}"`;
          if (ifNoneMatch && ifNoneMatch === etag) {
            return new Response(null, {
              status: 304,
              headers: {
                ETag: etag,
                'Cache-Control': 'no-cache',
                'X-D1-Short-Circuit': '0',
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Expose-Headers': 'ETag',
              },
            });
          }

          const sharesByMsg = new Map();
          for (const s of shareRows || []) {
            const enriched = { ...s, url: `https://${shareDomain}/s/${s.token}` };
            if (!sharesByMsg.has(s.message_id)) sharesByMsg.set(s.message_id, []);
            sharesByMsg.get(s.message_id).push(enriched);
          }

          const messages = (msgRows || []).map((m) => {
            const list = sharesByMsg.get(m.id) || [];
            return {
              ...m,
              shares: list,
              share_count: list.length,
            };
          });

          return jsonResponse(
            {
              messages,
              total_count: totalCount,
              type_counts: typeCounts,
              offset,
              limit,
              has_more: hasMore,
              share_domain: shareDomain,
              active_shares_total: (shareRows || []).length,
            },
            200,
            { ETag: etag, 'Cache-Control': 'no-cache', 'X-D1-Short-Circuit': '0' }
          );
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/messages
      if (path === '/api/messages' && method === 'POST') {
        try {
          const contentType = request.headers.get('content-type') || '';
          const id = crypto.randomUUID();
          const createdAt = Date.now();
          const bucket = env.BUCKET || env.R2;

          let content = '';
          let type = 'text';
          let fileKey = null;
          let fileName = null;
          let fileSize = 0;
          let mimeType = null;

          if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            content = (formData.get('content') || '').toString().trim();
            const file = formData.get('file');

            if (file && typeof file === 'object' && file.name) {
              const maxBytes = getMaxUploadBytes(env);
              if (file.size > maxBytes) {
                const maxMb = Math.round(maxBytes / (1024 * 1024));
                return jsonResponse({ success: false, error: `单文件大小不能超过 ${maxMb}MB` }, 400);
              }
              const info = classifyUploadFile(file.name, file.type);
              mimeType = info.mimeType;
              const isImage = info.isImage;
              type = info.type;
              fileName = file.name;
              fileSize = file.size;

              if (bucket) {
                fileKey = `${info.folder}/${createdAt}-${crypto.randomUUID().slice(0, 8)}.${info.ext}`;
                // 本地 fs 适配器走流式落盘省内存；Cloudflare R2 直接传 File(Blob) 携带精确长度，避免 ReadableStream KnownLength 报错
                const putPayload = bucket.rootDir ? file.stream() : file;
                await bucket.put(fileKey, putPayload, {
                  httpMetadata: { contentType: mimeType },
                });
              } else {
                const arrayBuffer = await file.arrayBuffer();
                const bytes = new Uint8Array(arrayBuffer);
                let binary = '';
                const len = bytes.byteLength;
                for (let i = 0; i < len; i++) {
                  binary += String.fromCharCode(bytes[i]);
                }
                content = `data:${mimeType};base64,${btoa(binary)}`;
              }
            } else {
              if (!content) {
                return jsonResponse({ success: false, error: '内容不能为空' }, 400);
              }
              type = 'text';
            }
          } else {
            const body = await request.json();
            content = (body.content || '').trim();
            type = body.type || (content.startsWith('data:image/') ? 'image' : 'text');

            if (!content) {
              return jsonResponse({ success: false, error: '内容不能为空' }, 400);
            }
          }

          if (type === 'text' && content.length > 500000) {
            return jsonResponse({ success: false, error: '单条文本长度不能超过 500,000 字符' }, 400);
          }

          await db.prepare(`
            INSERT INTO messages (id, content, type, file_key, file_name, file_size, mime_type, pinned, starred, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?)
          `).bind(
            id,
            content,
            type,
            fileKey,
            fileName,
            fileSize,
            mimeType,
            createdAt
          ).run();
          await bumpDataRevision(db);

          return jsonResponse({
            success: true,
            message: {
              id,
              content,
              type,
              file_key: fileKey,
              file_name: fileName,
              file_size: fileSize,
              mime_type: mimeType,
              pinned: 0,
              starred: 0,
              shares: [],
              share_count: 0,
              created_at: createdAt,
            },
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/messages/:id/star - Toggle favorite/star status
      if (path.endsWith('/star') && method === 'POST') {
        const parts = path.split('/');
        const id = parts[3];
        if (!id) {
          return jsonResponse({ success: false, error: '缺少消息 ID' }, 400);
        }
        try {
          const row = await db.prepare('SELECT COALESCE(starred, 0) AS starred FROM messages WHERE id = ?').bind(id).first();
          if (!row) {
            return jsonResponse({ success: false, error: '记录不存在' }, 404);
          }
          const nextStarred = row.starred ? 0 : 1;
          await db.prepare('UPDATE messages SET starred = ? WHERE id = ?').bind(nextStarred, id).run();
          await bumpDataRevision(db);
          return jsonResponse({ success: true, starred: nextStarred });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/messages/:id/pin
      if (path.endsWith('/pin') && method === 'POST') {
        const parts = path.split('/');
        const id = parts[3];
        if (!id) {
          return jsonResponse({ success: false, error: '缺少消息 ID' }, 400);
        }
        try {
          const row = await db.prepare('SELECT COALESCE(pinned, 0) AS pinned FROM messages WHERE id = ?').bind(id).first();
          if (!row) {
            return jsonResponse({ success: false, error: '记录不存在' }, 404);
          }
          const nextPinned = row.pinned ? 0 : 1;
          await db.prepare('UPDATE messages SET pinned = ? WHERE id = ?').bind(nextPinned, id).run();
          await bumpDataRevision(db);
          return jsonResponse({ success: true, pinned: nextPinned });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // DELETE /api/messages/:id (Cascade revoke shares)
      if (path.startsWith('/api/messages/') && method === 'DELETE') {
        const id = path.split('/')[3];
        if (!id) {
          return jsonResponse({ success: false, error: '缺少消息 ID' }, 400);
        }

        try {
          const msg = await db.prepare('SELECT file_key FROM messages WHERE id = ?').bind(id).first();
          if (msg && msg.file_key) {
            await deleteR2Keys(env, [msg.file_key], reqHost, shareDomain, ctx);
          }

          await db.prepare('DELETE FROM shares WHERE message_id = ?').bind(id).run();
          await db.prepare('DELETE FROM messages WHERE id = ?').bind(id).run();
          await bumpDataRevision(db);
          return jsonResponse({ success: true });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/messages/batch-delete (Cascade revoke shares)
      if (path === '/api/messages/batch-delete' && method === 'POST') {
        try {
          const body = await request.json();
          const ids = body.ids;

          if (!Array.isArray(ids) || ids.length === 0) {
            return jsonResponse({ success: true, count: 0 });
          }

          const hasBucket = !!(env.BUCKET || env.R2 || env.LEGACY_BUCKET);
          const chunkSize = 50;

          for (let i = 0; i < ids.length; i += chunkSize) {
            const chunk = ids.slice(i, i + chunkSize);
            const placeholders = chunk.map(() => '?').join(',');

            if (hasBucket) {
              const { results } = await db.prepare(`SELECT file_key FROM messages WHERE id IN (${placeholders}) AND file_key IS NOT NULL`)
                .bind(...chunk)
                .all();
              if (results && results.length > 0) {
                const keysToDelete = results.map((r) => r.file_key).filter(Boolean);
                await deleteR2Keys(env, keysToDelete, reqHost, shareDomain, ctx);
              }
            }

            await db.prepare(`DELETE FROM shares WHERE message_id IN (${placeholders})`).bind(...chunk).run();
            await db.prepare(`DELETE FROM messages WHERE id IN (${placeholders})`).bind(...chunk).run();
          }
          await bumpDataRevision(db);

          return jsonResponse({ success: true, count: ids.length });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }

      // POST /api/messages/time-delete (Cascade revoke shares for deleted messages)
      if (path === '/api/messages/time-delete' && method === 'POST') {
        try {
          const body = await request.json();
          const range = body.range;
          const includePinned = !!body.includePinned;
          const now = Date.now();
          const hasBucket = !!(env.BUCKET || env.R2 || env.LEGACY_BUCKET);

          let cutoff = null;
          let label = '';

          if (range === '1h') {
            cutoff = now - 60 * 60 * 1000;
            label = '最近 1 小时内';
          } else if (range === '1d') {
            cutoff = now - 24 * 60 * 60 * 1000;
            label = '最近 1 天内';
          } else if (range === '1w') {
            cutoff = now - 7 * 24 * 60 * 60 * 1000;
            label = '最近 1 周内';
          } else if (range === '1y') {
            cutoff = now - 365 * 24 * 60 * 60 * 1000;
            label = '最近 1 年内';
          } else if (range === 'all') {
            const pinClause = includePinned ? '' : ' WHERE COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0';
            const r2Clause = includePinned
              ? 'SELECT file_key FROM messages WHERE file_key IS NOT NULL'
              : 'SELECT file_key FROM messages WHERE COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0 AND file_key IS NOT NULL';

            if (hasBucket) {
              const { results } = await db.prepare(r2Clause).all();
              if (results && results.length > 0) {
                const keysToDelete = results.map((r) => r.file_key).filter(Boolean);
                await deleteR2Keys(env, keysToDelete, reqHost, shareDomain, ctx);
              }
            }
            if (includePinned) {
              await db.prepare('DELETE FROM shares').run();
            } else {
              await db.prepare('DELETE FROM shares WHERE message_id IN (SELECT id FROM messages WHERE COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0)').run();
            }
            await db.prepare(`DELETE FROM messages${pinClause}`).run();
            await bumpDataRevision(db);
            return jsonResponse({
              success: true,
              message: includePinned ? '已清空所有历史信息与文件' : '已清空所有未置顶且未收藏的记录与文件',
            });
          } else {
            return jsonResponse({ success: false, error: '无效的时间范围参数' }, 400);
          }

          if (hasBucket) {
            const { results } = await db.prepare(
              'SELECT file_key FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0 AND file_key IS NOT NULL'
            ).bind(cutoff).all();
            if (results && results.length > 0) {
              const keysToDelete = results.map((r) => r.file_key).filter(Boolean);
              await deleteR2Keys(env, keysToDelete, reqHost, shareDomain, ctx);
            }
          }

          await db.prepare(
            'DELETE FROM shares WHERE message_id IN (SELECT id FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0)'
          ).bind(cutoff).run();

          await db.prepare('DELETE FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0 AND COALESCE(starred, 0) = 0')
            .bind(cutoff)
            .run();
          await bumpDataRevision(db);

          return jsonResponse({
            success: true,
            message: `已清理 ${label} 的未置顶且未收藏记录与文件`,
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
