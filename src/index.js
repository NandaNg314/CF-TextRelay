import { renderHTML } from './html.js';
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

const DEFAULT_PASSWORD = 'your_secure_password';
const DEFAULT_SHARE_DOMAIN = '';
const MAX_UPLOAD_BYTES = 90 * 1024 * 1024; // 90 MB (safe ceiling under Cloudflare Free 100 MB request body limit)
const SESSION_COOKIE_NAME = 'cf_tr_session';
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
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, If-None-Match',
      'Access-Control-Expose-Headers': 'ETag',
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
  const secret = `${env.AUTH_PASSWORD || DEFAULT_PASSWORD}:${share.token}:${share.passcode_salt}`;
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
  const secret = `${env.AUTH_PASSWORD || DEFAULT_PASSWORD}:${share.token}:${share.passcode_salt}`;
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

async function deleteR2Keys(env, keys, adminHost, shareHost, ctx) {
  const validKeys = (keys || []).filter(Boolean);
  if (validKeys.length === 0) return;
  const primary = env.BUCKET || env.R2;
  const legacy = env.LEGACY_BUCKET;
  await Promise.all([
    deleteKeysFromBucket(primary, validKeys),
    deleteKeysFromBucket(legacy, validKeys),
  ]);
  if (ctx && typeof ctx.waitUntil === 'function') {
    ctx.waitUntil(
      Promise.all(validKeys.map((k) => purgeR2EdgeCache(k, adminHost, shareHost))).catch(() => {})
    );
  }
}

async function serveR2WithEdgeCache({ bucket, legacyBucket, fileKey, fallbackMime, hostname, responseHeaders, ctx }) {
  const canCache = typeof caches !== 'undefined' && !!caches.default && hostname && hostname !== 'localhost' && hostname !== '127.0.0.1';
  const cacheReq = canCache ? buildR2CacheRequest(hostname, fileKey) : null;

  if (cacheReq) {
    try {
      const hit = await caches.default.match(cacheReq);
      if (hit) {
        const headers = new Headers(responseHeaders);
        const ct = hit.headers.get('Content-Type') || fallbackMime || 'application/octet-stream';
        headers.set('Content-Type', ct);
        const cl = hit.headers.get('Content-Length');
        if (cl) headers.set('Content-Length', cl);
        const etag = hit.headers.get('ETag');
        if (etag) headers.set('ETag', etag);
        headers.set('X-Edge-Cache', 'HIT');
        return new Response(hit.body, { status: 200, headers });
      }
    } catch (_) {}
  }

  let object = bucket ? await bucket.get(fileKey) : null;
  let r2Origin = 'APAC';
  if (!object && legacyBucket) {
    object = await legacyBucket.get(fileKey);
    r2Origin = 'LEGACY';
  }
  if (!object) return null;

  const headers = new Headers(responseHeaders);
  object.writeHttpMetadata(headers);
  if (!headers.get('Content-Type')) {
    headers.set('Content-Type', fallbackMime || 'application/octet-stream');
  }
  if (object.size != null) {
    headers.set('Content-Length', String(object.size));
  }
  if (object.httpEtag) {
    headers.set('ETag', object.httpEtag);
  }
  headers.set('X-Edge-Cache', 'MISS');
  headers.set('X-R2-Origin', r2Origin);

  if (cacheReq && ctx && object.body && object.size != null && object.size <= MAX_EDGE_CACHE_BYTES) {
    const [clientStream, cacheStream] = object.body.tee();
    const cacheHeaders = new Headers();
    cacheHeaders.set('Content-Type', headers.get('Content-Type'));
    cacheHeaders.set('Content-Length', String(object.size));
    if (object.httpEtag) cacheHeaders.set('ETag', object.httpEtag);
    cacheHeaders.set('Cache-Control', 'public, max-age=604800, immutable');
    ctx.waitUntil(
      caches.default.put(cacheReq, new Response(cacheStream, { status: 200, headers: cacheHeaders })).catch(() => {})
    );
    return new Response(clientStream, { status: 200, headers });
  }

  return new Response(object.body, { status: 200, headers });
}

async function ensureTable(db, force = false) {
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
          created_at INTEGER NOT NULL
        )
      `),
      db.prepare(`CREATE INDEX IF NOT EXISTS idx_messages_created_at ON messages(created_at DESC)`),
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
  const expectedPassword = env.AUTH_PASSWORD || DEFAULT_PASSWORD;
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
  if (xrw !== 'CF-TextRelay') return false;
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

  if (!joined || !isShareActive(joined)) {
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

    // Atomically enforce download limits on actual downloads; async counter for unlimited shares
    if (!isInline) {
      if (share.max_downloads > 0) {
        const res = await db.prepare(
          'UPDATE shares SET download_count = download_count + 1 WHERE token = ? AND download_count < max_downloads'
        ).bind(token).run();
        if (!res.meta || res.meta.changes !== 1) {
          return shareNotFoundResponse();
        }
      } else {
        const countUpdate = db.prepare(
          'UPDATE shares SET download_count = download_count + 1 WHERE token = ?'
        ).bind(token).run().catch(() => {});
        if (ctx && typeof ctx.waitUntil === 'function') {
          ctx.waitUntil(countUpdate);
        } else {
          await countUpdate;
        }
      }
    }

    // R2-backed image or raw file (edge-cached at nearest POP after share verification)
    if (msg.file_key) {
      if (msg.file_key.includes('..') || (!msg.file_key.startsWith('images/') && !msg.file_key.startsWith('files/'))) {
        return shareNotFoundResponse();
      }
      const bucket = env.BUCKET || env.R2;
      const legacyBucket = env.LEGACY_BUCKET;
      if (!bucket && !legacyBucket) return shareNotFoundResponse();

      const disposition = isInline && isImage ? 'inline' : 'attachment';
      const resp = await serveR2WithEdgeCache({
        bucket,
        legacyBucket,
        fileKey: msg.file_key,
        fallbackMime: msg.mime_type,
        hostname: url.hostname,
        responseHeaders: guestSecurityHeaders({
          'Content-Disposition': buildContentDisposition(disposition, downloadName),
        }),
        ctx,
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
          'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
          'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With, If-None-Match',
          'Access-Control-Expose-Headers': 'ETag',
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
      return new Response(renderHTML({ shareDomain }), {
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
        name: 'CF-TextRelay',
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
const SHELL_CACHE = 'cf-textrelay-shell-v3.4.3';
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
      return jsonResponse({ status: 'ok', time: Date.now() });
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

    // Protected File Serving (Admin, edge-cached at nearest POP after session auth)
    if (path.startsWith('/api/files/')) {
      const db = env.DB || env.info_db;
      const auth = await verifyAuth(request, env, db, ctx);
      if (!auth) {
        return jsonResponse({ success: false, error: '会话已失效，请重新解锁' }, 401);
      }

      const bucket = env.BUCKET || env.R2;
      const legacyBucket = env.LEGACY_BUCKET;
      if (!bucket && !legacyBucket) {
        return jsonResponse({ success: false, error: '未检测到 R2 存储桶绑定 (BUCKET)' }, 500);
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
        const resp = await serveR2WithEdgeCache({
          bucket,
          legacyBucket,
          fileKey,
          fallbackMime: 'application/octet-stream',
          hostname: url.hostname,
          responseHeaders: extraHeaders,
          ctx,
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

      // GET /api/messages (with active share index attached + weak ETag)
      if (path === '/api/messages' && method === 'GET') {
        try {
          const limit = Math.min(parseInt(url.searchParams.get('limit') || '200', 10), 500);
          const now = Date.now();
          const [{ results: msgRows }, { results: shareRows }] = await Promise.all([
            db.prepare(
              'SELECT id, content, type, file_key, file_name, file_size, mime_type, COALESCE(pinned, 0) AS pinned, created_at FROM messages ORDER BY COALESCE(pinned, 0) DESC, created_at DESC LIMIT ?'
            ).bind(limit).all(),
            db.prepare(`
              SELECT token, message_id, title, encoding, max_downloads, download_count, expires_at, created_at,
                CASE WHEN passcode_hash IS NOT NULL THEN 1 ELSE 0 END AS has_passcode
              FROM shares
              WHERE (expires_at IS NULL OR expires_at > ?)
                AND (max_downloads = 0 OR download_count < max_downloads)
              ORDER BY created_at DESC
            `).bind(now).all(),
          ]);

          const sigParts = [
            (msgRows || []).map((m) => `${m.id}:${m.pinned}:${m.created_at}`).join(','),
            (shareRows || []).map((s) => `${s.token}:${s.download_count}:${s.expires_at || 0}`).join(','),
          ];
          const etagHash = (await sha256Hex(sigParts.join('|'))).slice(0, 16);
          const etag = `W/"${etagHash}"`;
          const ifNoneMatch = (request.headers.get('If-None-Match') || '').trim();
          if (ifNoneMatch && ifNoneMatch === etag) {
            return new Response(null, {
              status: 304,
              headers: {
                ETag: etag,
                'Cache-Control': 'no-cache',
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
              share_domain: shareDomain,
              active_shares_total: (shareRows || []).length,
            },
            200,
            { ETag: etag, 'Cache-Control': 'no-cache' }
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
              if (file.size > MAX_UPLOAD_BYTES) {
                return jsonResponse({ success: false, error: '单文件大小不能超过 90MB' }, 400);
              }
              const extMatch = file.name.match(/\.([a-zA-Z0-9]+)$/);
              const extLower = extMatch ? extMatch[1].toLowerCase() : '';
              const IMAGE_EXT_MIME = {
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
              const rawMime = (file.type || '').trim().toLowerCase();
              const inferredImgMime = IMAGE_EXT_MIME[extLower] || '';
              const isImage = rawMime.startsWith('image/') || ((!rawMime || rawMime === 'application/octet-stream') && !!inferredImgMime);
              mimeType = (rawMime && rawMime !== 'application/octet-stream')
                ? rawMime
                : (inferredImgMime || 'application/octet-stream');
              type = isImage ? 'image' : 'file';
              fileName = file.name;
              fileSize = file.size;

              if (bucket) {
                const ext = extLower || (isImage ? 'png' : 'bin');
                const folder = isImage ? 'images' : 'files';
                fileKey = `${folder}/${createdAt}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
                await bucket.put(fileKey, file.stream(), {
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
            INSERT INTO messages (id, content, type, file_key, file_name, file_size, mime_type, pinned, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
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
              shares: [],
              share_count: 0,
              created_at: createdAt,
            },
          });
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
            const pinClause = includePinned ? '' : ' WHERE COALESCE(pinned, 0) = 0';
            const r2Clause = includePinned
              ? 'SELECT file_key FROM messages WHERE file_key IS NOT NULL'
              : 'SELECT file_key FROM messages WHERE COALESCE(pinned, 0) = 0 AND file_key IS NOT NULL';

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
              await db.prepare('DELETE FROM shares WHERE message_id IN (SELECT id FROM messages WHERE COALESCE(pinned, 0) = 0)').run();
            }
            await db.prepare(`DELETE FROM messages${pinClause}`).run();
            return jsonResponse({
              success: true,
              message: includePinned ? '已清空所有历史信息与文件' : '已清空所有未置顶记录与文件',
            });
          } else {
            return jsonResponse({ success: false, error: '无效的时间范围参数' }, 400);
          }

          if (hasBucket) {
            const { results } = await db.prepare(
              'SELECT file_key FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0 AND file_key IS NOT NULL'
            ).bind(cutoff).all();
            if (results && results.length > 0) {
              const keysToDelete = results.map((r) => r.file_key).filter(Boolean);
              await deleteR2Keys(env, keysToDelete, reqHost, shareDomain, ctx);
            }
          }

          await db.prepare(
            'DELETE FROM shares WHERE message_id IN (SELECT id FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0)'
          ).bind(cutoff).run();

          await db.prepare('DELETE FROM messages WHERE created_at >= ? AND COALESCE(pinned, 0) = 0')
            .bind(cutoff)
            .run();

          return jsonResponse({
            success: true,
            message: `已清理 ${label} 的未置顶信息与文件`,
          });
        } catch (err) {
          return jsonResponse({ success: false, error: err.message }, 500);
        }
      }
    }

    return jsonResponse({ error: 'Not Found' }, 404);
  },
};
