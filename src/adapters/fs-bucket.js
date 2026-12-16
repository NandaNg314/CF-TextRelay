// 本地磁盘对象存储适配器（兼容 R2 Bucket 常用接口 + 原生 HTTP Range 流式断点续传）
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
export { parseSingleByteRange } from '../range.js';

/**
 * 严格校验对象 Key，彻底杜绝路径穿越与绝对路径注入
 */
function resolveSafePaths(rootDir, key) {
  const normalizedKey = String(key || '').replace(/^\/+/, '');
  if (!normalizedKey || normalizedKey.includes('..') || normalizedKey.includes('\0') || normalizedKey.includes('\\')) {
    throw new Error('非法的文件对象键');
  }
  const resolvedRoot = path.resolve(rootDir);
  const dataPath = path.resolve(resolvedRoot, normalizedKey);
  if (!dataPath.startsWith(resolvedRoot + path.sep)) {
    throw new Error('非法的文件存储路径');
  }
  const metaPath = `${dataPath}.meta.json`;
  return { normalizedKey, dataPath, metaPath };
}

async function readMetaFile(metaPath) {
  try {
    const text = await fsp.readFile(metaPath, 'utf8');
    return JSON.parse(text);
  } catch (_) {
    return {};
  }
}

function buildObjectMetadata(key, stat, meta) {
  const etag = meta.etag || `${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}`;
  const httpMetadata = meta.httpMetadata || {};
  const customMetadata = meta.customMetadata || {};
  return {
    key,
    size: stat.size,
    etag,
    httpEtag: `"${etag}"`,
    uploaded: new Date(stat.mtimeMs),
    httpMetadata,
    customMetadata,
    writeHttpMetadata(headers) {
      if (httpMetadata.contentType) headers.set('Content-Type', httpMetadata.contentType);
      if (httpMetadata.contentDisposition) headers.set('Content-Disposition', httpMetadata.contentDisposition);
      if (httpMetadata.contentEncoding) headers.set('Content-Encoding', httpMetadata.contentEncoding);
      if (httpMetadata.contentLanguage) headers.set('Content-Language', httpMetadata.contentLanguage);
      if (httpMetadata.cacheControl) headers.set('Cache-Control', httpMetadata.cacheControl);
    },
  };
}

/**
 * 创建本地文件存储桶适配器
 * @param {string} rootDir 对象存储根目录
 */
export function createFsBucketAdapter(rootDir) {
  fs.mkdirSync(rootDir, { recursive: true });

  return {
    rootDir: path.resolve(rootDir),

    /**
     * 原子写入文件对象及元数据（流式写入临时文件后 rename，避免半截文件）
     */
    async put(key, value, options = {}) {
      const { normalizedKey, dataPath, metaPath } = resolveSafePaths(rootDir, key);
      await fsp.mkdir(path.dirname(dataPath), { recursive: true });

      const tmpDataPath = `${dataPath}.tmp-${process.pid}-${crypto.randomBytes(6).toString('hex')}`;
      const hash = crypto.createHash('md5');
      let byteLength = 0;

      try {
        if (value instanceof ReadableStream) {
          const nodeReadable = Readable.fromWeb(value);
          const writer = fs.createWriteStream(tmpDataPath);
          nodeReadable.on('data', (chunk) => {
            byteLength += chunk.length;
            hash.update(chunk);
          });
          await pipeline(nodeReadable, writer);
        } else {
          let buf;
          if (Buffer.isBuffer(value)) {
            buf = value;
          } else if (value instanceof ArrayBuffer) {
            buf = Buffer.from(value);
          } else if (ArrayBuffer.isView(value)) {
            buf = Buffer.from(value.buffer, value.byteOffset, value.byteLength);
          } else if (typeof value === 'string') {
            buf = Buffer.from(value, 'utf8');
          } else if (value && typeof value.arrayBuffer === 'function') {
            buf = Buffer.from(await value.arrayBuffer());
          } else {
            throw new Error('不支持的写入数据类型');
          }
          byteLength = buf.byteLength;
          hash.update(buf);
          await fsp.writeFile(tmpDataPath, buf);
        }

        await fsp.rename(tmpDataPath, dataPath);
      } catch (err) {
        await fsp.unlink(tmpDataPath).catch(() => {});
        throw err;
      }

      const etag = hash.digest('hex');
      const meta = {
        key: normalizedKey,
        size: byteLength,
        etag,
        httpMetadata: options.httpMetadata || {},
        customMetadata: options.customMetadata || {},
        uploadedAt: Date.now(),
      };
      const tmpMetaPath = `${metaPath}.tmp-${crypto.randomBytes(4).toString('hex')}`;
      await fsp.writeFile(tmpMetaPath, JSON.stringify(meta), 'utf8');
      await fsp.rename(tmpMetaPath, metaPath);

      const stat = await fsp.stat(dataPath);
      return buildObjectMetadata(normalizedKey, stat, meta);
    },

    async head(key) {
      const { normalizedKey, dataPath, metaPath } = resolveSafePaths(rootDir, key);
      let stat;
      try {
        stat = await fsp.stat(dataPath);
        if (!stat.isFile()) return null;
      } catch (_) {
        return null;
      }
      const meta = await readMetaFile(metaPath);
      return buildObjectMetadata(normalizedKey, stat, meta);
    },

    /**
     * 读取文件对象（支持传入 { range: { start, end } } 进行零内存区间流式读取）
     */
    async get(key, options = {}) {
      const { normalizedKey, dataPath, metaPath } = resolveSafePaths(rootDir, key);
      let stat;
      try {
        stat = await fsp.stat(dataPath);
        if (!stat.isFile()) return null;
      } catch (_) {
        return null;
      }
      const meta = await readMetaFile(metaPath);
      const base = buildObjectMetadata(normalizedKey, stat, meta);

      const streamOpts = {};
      if (options.range) {
        if (Number.isFinite(options.range.offset) && Number.isFinite(options.range.length) && options.range.length > 0) {
          streamOpts.start = options.range.offset;
          streamOpts.end = options.range.offset + options.range.length - 1;
        } else if (Number.isFinite(options.range.start) && Number.isFinite(options.range.end)) {
          streamOpts.start = options.range.start;
          streamOpts.end = options.range.end;
        }
      }

      const nodeStream = fs.createReadStream(dataPath, streamOpts);
      const webStream = Readable.toWeb(nodeStream);

      return {
        ...base,
        body: webStream,
        async arrayBuffer() {
          const buf = await fsp.readFile(dataPath);
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        },
        async text() {
          return fsp.readFile(dataPath, 'utf8');
        },
      };
    },

    async delete(keys) {
      const list = Array.isArray(keys) ? keys : [keys];
      for (const k of list) {
        if (!k) continue;
        try {
          const { dataPath, metaPath } = resolveSafePaths(rootDir, k);
          await fsp.unlink(dataPath).catch(() => {});
          await fsp.unlink(metaPath).catch(() => {});
        } catch (_) {}
      }
    },
  };
}
