/**
 * 解析 HTTP Range 头（仅支持单段 bytes=start-end / bytes=start- / bytes=-suffix）
 * 纯标准 JS 实现，无任何 Node.js 依赖，可在 Cloudflare Workers 与 Node.js 共用
 */
export function parseSingleByteRange(rangeHeader, totalSize) {
  if (!rangeHeader || typeof rangeHeader !== 'string' || totalSize <= 0) return null;
  const trimmed = rangeHeader.trim();
  if (!trimmed.startsWith('bytes=')) return null;
  const spec = trimmed.slice(6).trim();
  if (!spec || spec.includes(',')) return null;

  const [rawStart, rawEnd] = spec.split('-');
  let start;
  let end;

  if (rawStart === '') {
    const suffix = parseInt(rawEnd, 10);
    if (!Number.isFinite(suffix) || suffix <= 0) return { invalid: true };
    start = Math.max(0, totalSize - suffix);
    end = totalSize - 1;
  } else {
    start = parseInt(rawStart, 10);
    if (!Number.isFinite(start) || start < 0) return { invalid: true };
    if (rawEnd === '') {
      end = totalSize - 1;
    } else {
      end = parseInt(rawEnd, 10);
      if (!Number.isFinite(end)) return { invalid: true };
      end = Math.min(end, totalSize - 1);
    }
  }

  if (start >= totalSize || start > end) {
    return { invalid: true };
  }
  return { start, end, length: end - start + 1, totalSize };
}
