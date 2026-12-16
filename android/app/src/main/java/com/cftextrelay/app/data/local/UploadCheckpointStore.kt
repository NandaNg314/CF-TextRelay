package com.cftextrelay.app.data.local

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.Locale

/**
 * Persists R2 multipart upload checkpoints in SharedPreferences so a paused upload or an
 * interrupted one (network drop / process death) can resume with the same uploadId and skip
 * already-uploaded parts. Checkpoints older than [MAX_AGE_MS] are treated as expired and purged.
 */
class UploadCheckpointStore(context: Context) {

    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }

    @Serializable
    data class Checkpoint(
        val uploadId: String = "",
        val fileKey: String = "",
        val chunkSize: Long = 0L,
        val totalParts: Int = 0,
        val uploadedParts: Map<Int, String> = emptyMap(),
        val updatedAt: Long = 0L,
    ) {
        val uploadedCount: Int get() = uploadedParts.size
        val uploadedBytes: Long get() = uploadedParts.size.toLong() * chunkSize
    }

    /** 指纹：displayName|sizeBytes|uri —— 同名同大小但不同 Uri 视为不同文件 */
    fun fingerprint(displayName: String, sizeBytes: Long, uri: String): String =
        "$displayName|$sizeBytes|$uri"

    fun read(fingerprint: String, nowMs: Long = System.currentTimeMillis()): Checkpoint? {
        val raw = prefs.getString(keyOf(fingerprint), null) ?: return null
        val cp = runCatching { json.decodeFromString<Checkpoint>(raw) }.getOrNull()
        if (cp == null || cp.uploadId.isBlank() || cp.totalParts <= 0) {
            prefs.edit().remove(keyOf(fingerprint)).apply()
            return null
        }
        if (nowMs - cp.updatedAt > MAX_AGE_MS) {
            prefs.edit().remove(keyOf(fingerprint)).apply()
            return null
        }
        return cp
    }

    fun save(fingerprint: String, checkpoint: Checkpoint, nowMs: Long = System.currentTimeMillis()) {
        val stamped = checkpoint.copy(updatedAt = nowMs)
        prefs.edit().putString(keyOf(fingerprint), json.encodeToString(stamped)).apply()
    }

    fun clear(fingerprint: String) {
        prefs.edit().remove(keyOf(fingerprint)).apply()
    }

    /** 已传百分比（0..100），用于入队时展示「可续传 XX%」标签 */
    fun getResumePct(
        displayName: String,
        sizeBytes: Long,
        uri: String,
        nowMs: Long = System.currentTimeMillis(),
    ): Int {
        val fp = fingerprint(displayName, sizeBytes, uri)
        val cp = read(fp, nowMs) ?: return 0
        if (cp.totalParts <= 0) return 0
        return ((cp.uploadedParts.size * 100L) / cp.totalParts).toInt().coerceIn(0, 99)
    }

    /** 清理所有过期断点（可在冷启动时调用） */
    fun purgeExpired(nowMs: Long = System.currentTimeMillis()) {
        val edit = prefs.edit()
        var removed = false
        for (entry in prefs.all) {
            val raw = entry.value as? String ?: continue
            val cp = runCatching { json.decodeFromString<Checkpoint>(raw) }.getOrNull()
            if (cp == null || nowMs - cp.updatedAt > MAX_AGE_MS) {
                edit.remove(entry.key)
                removed = true
            }
        }
        if (removed) edit.apply()
    }

    private fun keyOf(fingerprint: String): String =
        "ck_" + fingerprint.hashCode().toUInt().toString(16) + "_" + fingerprint.length

    companion object {
        private const val PREFS_NAME = "cf_textrelay_upload_checkpoints_v1"
        const val MAX_AGE_MS: Long = 24L * 60L * 60L * 1000L

        @Suppress("unused")
        private fun String.normalize(): String = trim().lowercase(Locale.ROOT)
    }
}
