// 将 Node.js 22+ 内置 node:sqlite (DatabaseSync) 封装为 Cloudflare D1 兼容接口
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * 规范化 SQLite 绑定参数，避免 node:sqlite 对 undefined / boolean 抛错
 */
function normalizeParam(value) {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

/**
 * 将 node:sqlite 返回的 null-prototype 行对象转为普通对象，确保属性检测兼容
 */
function toPlainRow(row) {
  if (!row || typeof row !== 'object') return null;
  return { ...row };
}

class SqlitePreparedStatement {
  constructor(db, sql, boundParams = []) {
    this._db = db;
    this._sql = sql;
    this._params = boundParams;
  }

  bind(...params) {
    return new SqlitePreparedStatement(this._db, this._sql, params.map(normalizeParam));
  }

  _executeSync(mode, column) {
    const stmt = this._db.prepare(this._sql);
    if (mode === 'first') {
      const row = toPlainRow(stmt.get(...this._params));
      if (!row) return null;
      return column ? row[column] : row;
    }
    if (mode === 'all') {
      const rows = stmt.all(...this._params).map(toPlainRow);
      return { success: true, results: rows, meta: {} };
    }
    const info = stmt.run(...this._params);
    return {
      success: true,
      results: [],
      meta: {
        changes: Number(info?.changes ?? 0),
        last_row_id: Number(info?.lastInsertRowid ?? 0),
      },
    };
  }

  async first(column) {
    return this._executeSync('first', column);
  }

  async all() {
    return this._executeSync('all');
  }

  async run() {
    return this._executeSync('run');
  }
}

/**
 * 创建 D1 兼容的本地 SQLite 数据库包装实例
 * @param {string} dbFilePath SQLite 文件路径（或 ':memory:'）
 */
export function createSqliteD1Adapter(dbFilePath) {
  if (dbFilePath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbFilePath), { recursive: true });
  }

  const db = new DatabaseSync(dbFilePath);
  // 开启 WAL 与忙等超时，保障并发读写稳定且低延迟
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA busy_timeout = 5000;');

  return {
    raw: db,

    prepare(sql) {
      return new SqlitePreparedStatement(db, sql);
    },

    async exec(sql) {
      db.exec(sql);
      return { count: 1 };
    },

    async batch(statements) {
      if (!Array.isArray(statements) || statements.length === 0) return [];
      const results = [];
      db.exec('BEGIN IMMEDIATE');
      try {
        for (const s of statements) {
          results.push(s._executeSync('all'));
        }
        db.exec('COMMIT');
        return results;
      } catch (err) {
        try {
          db.exec('ROLLBACK');
        } catch (_) {}
        throw err;
      }
    },

    close() {
      try {
        db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      } catch (_) {}
      try {
        db.close();
      } catch (_) {}
    },
  };
}
