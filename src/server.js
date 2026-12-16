// CF-TextRelay Node.js HTTP 服务器入口（零外部依赖，配合 Caddy 443 反代）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createSqliteD1Adapter } from './adapters/sqlite-d1.js';
import { createFsBucketAdapter } from './adapters/fs-bucket.js';
import app, { ensureTable } from './app.js';

/**
 * 轻量 .env 加载器（仅补全 process.env 中未设置的键，避免引入外部 dotenv 依赖）
 */
function loadDotEnvIfPresent() {
  const envFile = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envFile)) return;
  const content = fs.readFileSync(envFile, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

loadDotEnvIfPresent();

const HOST = process.env.HOST || '127.0.0.1';
const PORT = parseInt(process.env.PORT || '31412', 10);
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
const DB_PATH = path.join(DATA_DIR, 'relay.db');
const FILES_DIR = path.join(DATA_DIR, 'files');
const TRUST_PROXY = String(process.env.TRUST_PROXY ?? 'true').toLowerCase() === 'true';
const MAX_UPLOAD_MB = Math.max(10, Math.min(2048, parseInt(process.env.MAX_UPLOAD_MB || '200', 10) || 200));

const db = createSqliteD1Adapter(DB_PATH);
const bucket = createFsBucketAdapter(FILES_DIR);

// 启动时确保全部 SQLite 表与索引已就绪
await ensureTable(db, true);

const env = {
  DB: db,
  BUCKET: bucket,
  AUTH_PASSWORD: process.env.AUTH_PASSWORD || '',
  AUTH_PASSWORD_HASH: process.env.AUTH_PASSWORD_HASH || '',
  SHARE_DOMAIN: (process.env.SHARE_DOMAIN || '').trim(),
  MAX_UPLOAD_BYTES: MAX_UPLOAD_MB * 1024 * 1024,
};

/**
 * 提取真实客户端 IP（仅在来自本机回环反代时信任 X-Forwarded-For）
 */
function extractClientIp(req) {
  const remote = req.socket?.remoteAddress || '';
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
  if (TRUST_PROXY && isLoopback) {
    const xff = req.headers['x-forwarded-for'];
    if (typeof xff === 'string' && xff.trim()) {
      return xff.split(',')[0].trim();
    }
    const xRealIp = req.headers['x-real-ip'];
    if (typeof xRealIp === 'string' && xRealIp.trim()) {
      return xRealIp.trim();
    }
  }
  return remote.replace(/^::ffff:/, '') || 'local';
}

/**
 * 将 Node IncomingMessage 流式转换为 Web Standard Request
 */
function nodeReqToWebRequest(req) {
  const remote = req.socket?.remoteAddress || '';
  const isLoopback = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';

  const rawProto = (TRUST_PROXY && isLoopback && typeof req.headers['x-forwarded-proto'] === 'string')
    ? req.headers['x-forwarded-proto'].split(',')[0].trim()
    : 'http';
  const proto = rawProto === 'https' ? 'https' : 'http';

  const rawHost = (TRUST_PROXY && isLoopback && typeof req.headers['x-forwarded-host'] === 'string')
    ? req.headers['x-forwarded-host'].split(',')[0].trim()
    : (req.headers.host || `${HOST}:${PORT}`);

  const fullUrl = `${proto}://${rawHost}${req.url || '/'}`;

  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v === undefined) continue;
    // 剥离外部伪造的 CF-Connecting-IP，统一由服务器根据可信反代重填
    if (k.toLowerCase() === 'cf-connecting-ip') continue;
    if (Array.isArray(v)) {
      for (const item of v) headers.append(k, item);
    } else {
      headers.set(k, v);
    }
  }
  headers.set('CF-Connecting-IP', extractClientIp(req));

  const method = (req.method || 'GET').toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  const init = { method, headers };
  if (hasBody) {
    init.body = Readable.toWeb(req);
    init.duplex = 'half';
  }
  return new Request(fullUrl, init);
}

/**
 * 将 Web Standard Response 流式写回 Node ServerResponse（完整保留多条 Set-Cookie）
 */
async function sendWebResponse(webRes, res) {
  const setCookies = typeof webRes.headers.getSetCookie === 'function'
    ? webRes.headers.getSetCookie()
    : [];

  for (const [k, v] of webRes.headers.entries()) {
    if (k.toLowerCase() === 'set-cookie') continue;
    res.setHeader(k, v);
  }
  if (setCookies.length > 0) {
    res.setHeader('Set-Cookie', setCookies);
  }

  res.statusCode = webRes.status;

  if (!webRes.body) {
    res.end();
    return;
  }

  try {
    const nodeStream = Readable.fromWeb(webRes.body);
    await pipeline(nodeStream, res);
  } catch (err) {
    // 客户端主动断开下载连接属于正常现象，静默收尾避免未捕获异常崩溃进程
    if (err?.code !== 'ERR_STREAM_PREMATURE_CLOSE' && err?.code !== 'ECONNRESET' && err?.code !== 'EPIPE') {
      console.error('[stream-write]', err?.message || err);
    }
    if (!res.writableEnded) {
      res.destroy();
    }
  }
}

const server = http.createServer(async (req, res) => {
  // 内部存活探针（仅供监控与本机校验使用）
  if (req.url === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ ok: true, service: "CF-TextRelay" }));
    return;
  }

  const ctx = {
    waitUntil(promise) {
      Promise.resolve(promise).catch((err) => {
        console.error('[waitUntil]', err?.message || err);
      });
    },
  };

  try {
    const webReq = nodeReqToWebRequest(req);
    const webRes = await app.fetch(webReq, env, ctx);
    await sendWebResponse(webRes, res);
  } catch (err) {
    console.error('[request-error]', err?.stack || err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ success: false, error: '服务器内部错误' }));
    } else if (!res.writableEnded) {
      res.destroy();
    }
  }
});

// 放宽大文件上传与长连接超时，避免慢网大文件传输中途被断开
server.requestTimeout = 10 * 60 * 1000;
server.headersTimeout = 30 * 1000;
server.keepAliveTimeout = 65 * 1000;

server.listen(PORT, HOST, () => {
  console.log(`[CF-TextRelay] listening on http://${HOST}:${PORT} | data=${DATA_DIR} | maxUpload=${MAX_UPLOAD_MB}MB | shareDomain=${env.SHARE_DOMAIN || '(same-host)'}`);
});

function shutdown(signal) {
  console.log(`[CF-TextRelay] received ${signal}, shutting down...`);
  server.close(() => {
    db.close();
    process.exit(0);
  });
  setTimeout(() => {
    db.close();
    process.exit(1);
  }, 5000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
