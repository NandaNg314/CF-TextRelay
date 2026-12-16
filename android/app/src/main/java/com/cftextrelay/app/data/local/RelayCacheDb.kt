package com.cftextrelay.app.data.local

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.model.ShareRecord

/**
 * Local SQLite offline mirror of Cloudflare D1 messages & active shares for 0ms cold start.
 */
class RelayCacheDb(context: Context) : SQLiteOpenHelper(context.applicationContext, DB_NAME, null, DB_VERSION) {

    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS cached_messages (
                id TEXT PRIMARY KEY,
                content TEXT NOT NULL,
                type TEXT NOT NULL,
                file_key TEXT,
                file_name TEXT,
                file_size INTEGER NOT NULL DEFAULT 0,
                mime_type TEXT,
                pinned INTEGER NOT NULL DEFAULT 0,
                starred INTEGER NOT NULL DEFAULT 0,
                created_at INTEGER NOT NULL,
                share_count INTEGER NOT NULL DEFAULT 0,
                shares_json TEXT NOT NULL DEFAULT '[]'
            )
            """.trimIndent()
        )
        db.execSQL("CREATE INDEX IF NOT EXISTS idx_cached_messages_order ON cached_messages(pinned DESC, created_at DESC)")
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        // 缓存表可直接重建：v2 起新增 starred 列
        db.execSQL("DROP TABLE IF EXISTS cached_messages")
        onCreate(db)
    }

    fun readAll(): List<RelayMessage> {
        val list = mutableListOf<RelayMessage>()
        readableDatabase.rawQuery(
            """
            SELECT id, content, type, file_key, file_name, file_size, mime_type, pinned, starred, created_at, share_count, shares_json
            FROM cached_messages
            ORDER BY pinned DESC, created_at DESC
            """.trimIndent(),
            null
        ).use { c ->
            while (c.moveToNext()) {
                val sharesRaw = c.getString(11).orEmpty()
                val shares = runCatching { json.decodeFromString<List<ShareRecord>>(sharesRaw) }.getOrDefault(emptyList())
                list.add(
                    RelayMessage(
                        id = c.getString(0),
                        content = c.getString(1),
                        type = c.getString(2),
                        fileKey = c.getString(3),
                        fileName = c.getString(4),
                        fileSize = c.getLong(5),
                        mimeType = c.getString(6),
                        pinned = c.getInt(7),
                        starred = c.getInt(8),
                        createdAt = c.getLong(9),
                        shareCount = c.getInt(10),
                        shares = shares,
                    )
                )
            }
        }
        return list
    }

    fun replaceAll(messages: List<RelayMessage>) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            db.delete("cached_messages", null, null)
            for (m in messages) {
                // Skip huge legacy inline base64 data URIs from overflowing SQLite cursor window
                val safeContent = if (m.content.startsWith("data:image/") && m.content.length > 200_000) {
                    ""
                } else {
                    m.content
                }
                val cv = ContentValues().apply {
                    put("id", m.id)
                    put("content", safeContent)
                    put("type", m.type)
                    put("file_key", m.fileKey)
                    put("file_name", m.fileName)
                    put("file_size", m.fileSize)
                    put("mime_type", m.mimeType)
                    put("pinned", m.pinned)
                    put("starred", m.starred)
                    put("created_at", m.createdAt)
                    put("share_count", m.activeShareCount)
                    put("shares_json", json.encodeToString(m.shares))
                }
                db.insertWithOnConflict("cached_messages", null, cv, SQLiteDatabase.CONFLICT_REPLACE)
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    /** 仅更新单条收藏状态（乐观更新落盘，避免全表重写） */
    fun updateStarred(id: String, starred: Int) {
        val cv = ContentValues().apply { put("starred", starred) }
        writableDatabase.update("cached_messages", cv, "id = ?", arrayOf(id))
    }

    fun clearAll() {
        writableDatabase.delete("cached_messages", null, null)
    }

    companion object {
        private const val DB_NAME = "cf_textrelay_cache.db"
        private const val DB_VERSION = 2
    }
}
