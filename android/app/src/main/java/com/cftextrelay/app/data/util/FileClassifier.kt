package com.cftextrelay.app.data.util

import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import java.security.SecureRandom
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.abs

object FileClassifier {
    const val MAX_UPLOAD_BYTES: Long = 500L * 1024L * 1024L
    const val MAX_QUEUE_FILES: Int = 30

    /** 超过该阈值改走 R2 分片上传（单请求仅用于 <= 8 MB） */
    const val MULTIPART_THRESHOLD_BYTES: Long = 8L * 1024L * 1024L

    /** R2 multipart 分片大小（与 Worker chunk_size 对齐） */
    const val MULTIPART_CHUNK_BYTES: Long = 8L * 1024L * 1024L

    private val IMAGE_EXT_MIME = mapOf(
        "png" to "image/png",
        "jpg" to "image/jpeg",
        "jpeg" to "image/jpeg",
        "webp" to "image/webp",
        "gif" to "image/gif",
        "bmp" to "image/bmp",
        "avif" to "image/avif",
        "svg" to "image/svg+xml",
        "heic" to "image/heic",
        "heif" to "image/heif",
    )

    private val URL_REGEX = Regex("""https?://[^\s<>"'）)\]}]+""", RegexOption.IGNORE_CASE)

    fun extractExtension(fileName: String?): String {
        if (fileName.isNullOrBlank()) return ""
        val dot = fileName.lastIndexOf('.')
        if (dot <= 0 || dot == fileName.lastIndex) return ""
        val ext = fileName.substring(dot + 1).lowercase(Locale.ROOT)
        return if (ext.length in 1..10 && ext.all { it.isLetterOrDigit() }) ext else ""
    }

    // Mirror Web & Worker classification: treat image MIME or unknown/octet-stream with image extension as image.
    fun classifyMedia(fileName: String?, rawMime: String?): Pair<Boolean, String> {
        val cleanMime = rawMime?.trim()?.lowercase(Locale.ROOT).orEmpty()
        val ext = extractExtension(fileName)
        val inferredImgMime = IMAGE_EXT_MIME[ext].orEmpty()
        val isImage = cleanMime.startsWith("image/") ||
            ((cleanMime.isEmpty() || cleanMime == "application/octet-stream") && inferredImgMime.isNotEmpty())
        val resolvedMime = when {
            cleanMime.isNotEmpty() && cleanMime != "application/octet-stream" -> cleanMime
            inferredImgMime.isNotEmpty() -> inferredImgMime
            ext.isNotEmpty() -> runCatching { MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) }.getOrNull() ?: "application/octet-stream"
            else -> "application/octet-stream"
        }
        return isImage to resolvedMime
    }

    data class ResolvedUriMeta(
        val displayName: String,
        val sizeBytes: Long,
        val mimeType: String,
        val isImage: Boolean,
    )

    fun resolveUri(context: Context, uri: Uri): ResolvedUriMeta {
        val cr: ContentResolver = context.contentResolver
        var name = ""
        var size = -1L

        runCatching {
            cr.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE), null, null, null)?.use { c ->
                if (c.moveToFirst()) {
                    val nameIdx = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                    val sizeIdx = c.getColumnIndex(OpenableColumns.SIZE)
                    if (nameIdx >= 0) name = c.getString(nameIdx).orEmpty()
                    if (sizeIdx >= 0 && !c.isNull(sizeIdx)) size = c.getLong(sizeIdx)
                }
            }
        }

        if (size < 0L) {
            runCatching {
                cr.openAssetFileDescriptor(uri, "r")?.use { afd ->
                    if (afd.length >= 0L) size = afd.length
                }
            }
        }

        val rawMime = runCatching { cr.getType(uri) }.getOrNull()
        if (name.isBlank()) {
            val seg = uri.lastPathSegment?.substringAfterLast('/')?.substringAfterLast(':').orEmpty()
            val extFromMime = rawMime?.let { MimeTypeMap.getSingleton().getExtensionFromMimeType(it) }
            name = when {
                seg.isNotBlank() && seg.contains('.') -> seg
                !extFromMime.isNullOrBlank() -> "attachment_${System.currentTimeMillis()}.$extFromMime"
                else -> "file_${System.currentTimeMillis()}"
            }
        }

        val (isImage, resolvedMime) = classifyMedia(name, rawMime)
        return ResolvedUriMeta(
            displayName = name,
            sizeBytes = size.coerceAtLeast(0L),
            mimeType = resolvedMime,
            isImage = isImage,
        )
    }

    fun formatBytes(bytes: Long): String {
        if (bytes <= 0L) return "0 B"
        val units = arrayOf("B", "KB", "MB", "GB")
        var v = bytes.toDouble()
        var idx = 0
        while (v >= 1024.0 && idx < units.lastIndex) {
            v /= 1024.0
            idx++
        }
        return if (idx == 0) "${bytes} B" else String.format(Locale.US, "%.1f %s", v, units[idx])
    }

    /**
     * 实时速率文案：0.0 KB/s ~ 12.3 MB/s（等宽数字友好，固定 1 位小数）
     */
    fun formatSpeed(bytesPerSec: Long): String {
        if (bytesPerSec <= 0L) return "0 KB/s"
        val kb = bytesPerSec / 1024.0
        return when {
            kb < 1024.0 -> String.format(Locale.US, "%.1f KB/s", kb)
            kb < 1024.0 * 1024.0 -> String.format(Locale.US, "%.1f MB/s", kb / 1024.0)
            else -> String.format(Locale.US, "%.2f GB/s", kb / (1024.0 * 1024.0))
        }
    }

    /**
     * 剩余时间文案：<= 0 表示未知/计算中，按秒 -> 分秒 -> 时分秒逐级收敛
     */
    fun formatEta(seconds: Long): String {
        if (seconds <= 0L) return "计算中"
        if (seconds < 60L) return "${seconds} 秒"
        if (seconds < 3600L) {
            val m = seconds / 60L
            val s = seconds % 60L
            return if (s > 0L) "${m} 分 ${s} 秒" else "${m} 分钟"
        }
        val h = seconds / 3600L
        val m = (seconds % 3600L) / 60L
        return if (m > 0L) "${h} 小时 ${m} 分" else "${h} 小时"
    }

    fun formatRelativeTime(timestampMs: Long, nowMs: Long = System.currentTimeMillis()): String {
        if (timestampMs <= 0L) return "刚刚"
        val diff = nowMs - timestampMs
        if (diff < 60_000L) return "刚刚"
        if (diff < 3_600_000L) return "${diff / 60_000L} 分钟前"
        if (diff < 86_400_000L) return "${diff / 3_600_000L} 小时前"
        val days = diff / 86_400_000L
        if (days < 7L) return "$days 天前"
        val fmt = SimpleDateFormat("MM-dd HH:mm", Locale.CHINA)
        return fmt.format(Date(timestampMs))
    }

    fun formatShareRemaining(expiresAt: Long?, nowMs: Long = System.currentTimeMillis()): String {
        if (expiresAt == null || expiresAt <= 0L) return "长期有效"
        val diff = expiresAt - nowMs
        if (diff <= 0L) return "已过期"
        val mins = diff / 60_000L
        if (mins < 60L) return "剩 ${maxOf(1L, mins)} 分钟"
        val hours = mins / 60L
        if (hours < 48L) return "剩 $hours 小时"
        return "剩 ${hours / 24L} 天"
    }

    fun looksLikeCode(text: String): Boolean {
        val trimmed = text.trim()
        if (trimmed.length < 18) return false
        val lines = trimmed.lines()
        if (lines.size < 2 && !(trimmed.startsWith("{") && trimmed.endsWith("}"))) return false
        val codeHints = listOf(
            "fun ", "function ", "const ", "import ", "export ", "class ", "def ", "SELECT ",
            "CREATE TABLE", "curl ", "ssh ", "docker ", "kubectl ", "=>", "{\n", "```", "#!/"
        )
        return codeHints.any { trimmed.contains(it) }
    }

    fun extractUrls(text: String): List<String> =
        URL_REGEX.findAll(text).map { it.value.trimEnd('.', ',', ';', '!', '?') }.distinct().take(6).toList()

    fun generatePasscode(length: Int = 6): String {
        val alphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"
        val rng = SecureRandom()
        return buildString(length) {
            repeat(length) {
                append(alphabet[abs(rng.nextInt()) % alphabet.length])
            }
        }
    }

    fun normalizeServerUrl(raw: String): String {
        val trimmed = raw.trim().trimEnd('/')
        if (trimmed.isEmpty()) return "https://relay.example.com"
        return if (trimmed.startsWith("https://", ignoreCase = true) || trimmed.startsWith("http://", ignoreCase = true)) {
            trimmed
        } else {
            "https://$trimmed"
        }
    }

    fun buildSmartTxtFilename(text: String, timestampMs: Long = System.currentTimeMillis()): String {
        val firstLine = text.lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }.orEmpty()
        val cleaned = firstLine
            .replace(Regex("""[\r\n\t\u0000/\\:*?"<>|]"""), "_")
            .replace(Regex("""\s+"""), " ")
            .trim()
            .take(28)
        if (cleaned.isNotEmpty()) {
            return if (Regex("""\.[a-zA-Z0-9]{1,8}$""").containsMatchIn(cleaned)) cleaned else "$cleaned.txt"
        }
        val ts = SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date(if (timestampMs > 0L) timestampMs else System.currentTimeMillis()))
        return "note-$ts.txt"
    }

    private val TOKENIZE_REGEX = Regex(
        """https?://[^\s<>"'）)\]}]+""" +
            """|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}""" +
            """|[A-Za-z0-9_./:@#\-+~=%]+""" +
            """|[\u4E00-\u9FFF\u3400-\u4DBF]+""",
    )

    private val EXTENSION_MIME_MAP = mapOf(
        // 安装包与压缩包
        "apk" to "application/vnd.android.package-archive",
        "zip" to "application/zip",
        "rar" to "application/vnd.rar",
        "7z" to "application/x-7z-compressed",
        "tar" to "application/x-tar",
        "gz" to "application/gzip",
        // 文档与电子书
        "pdf" to "application/pdf",
        "doc" to "application/msword",
        "docx" to "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "xls" to "application/vnd.ms-excel",
        "xlsx" to "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "ppt" to "application/vnd.ms-powerpoint",
        "pptx" to "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "epub" to "application/epub+zip",
        // 纯文本与代码（统一走 text/plain 确保手机文本编辑器/WPS 可直接打开）
        "txt" to "text/plain",
        "md" to "text/plain",
        "markdown" to "text/plain",
        "log" to "text/plain",
        "csv" to "text/csv",
        "json" to "application/json",
        "xml" to "application/xml",
        "html" to "text/html",
        "htm" to "text/html",
        "yaml" to "text/plain",
        "yml" to "text/plain",
        "toml" to "text/plain",
        "ini" to "text/plain",
        "conf" to "text/plain",
        "sh" to "text/plain",
        "py" to "text/plain",
        "js" to "text/plain",
        "mjs" to "text/plain",
        "ts" to "text/plain",
        "kt" to "text/plain",
        "java" to "text/plain",
        "sql" to "text/plain",
        "c" to "text/plain",
        "cpp" to "text/plain",
        "h" to "text/plain",
        // 音视频
        "mp4" to "video/mp4",
        "m4v" to "video/mp4",
        "mkv" to "video/x-matroska",
        "mov" to "video/quicktime",
        "webm" to "video/webm",
        "mp3" to "audio/mpeg",
        "wav" to "audio/wav",
        "flac" to "audio/flac",
        "m4a" to "audio/mp4",
        "ogg" to "audio/ogg",
        "aac" to "audio/aac",
    )

    /**
     * 按扩展名优先解析精确标准 MIME，避免 MediaStore 写入 application/octet-stream 导致系统无法识别或乱改扩展名
     */
    fun resolveMimeType(fileName: String?, serverMime: String? = null, isImage: Boolean = false): String {
        val ext = extractExtension(fileName)
        if (ext.isNotEmpty()) {
            IMAGE_EXT_MIME[ext]?.let { return it }
            EXTENSION_MIME_MAP[ext]?.let { return it }
            val sysMime = runCatching { MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) }.getOrNull()
            if (!sysMime.isNullOrBlank() && sysMime != "application/octet-stream") {
                return sysMime
            }
        }
        val cleanedServer = serverMime?.substringBefore(';')?.trim()?.lowercase(Locale.ROOT).orEmpty()
        if (cleanedServer.isNotEmpty() && cleanedServer != "application/octet-stream") {
            return cleanedServer
        }
        return if (isImage) "image/png" else "application/octet-stream"
    }

    fun sanitizeDownloadFileName(rawName: String?, fallback: String): String {
        val cleaned = rawName.orEmpty()
            .replace(Regex("""[\r\n\t\u0000/\\:*?"<>|]"""), "_")
            .trim()
        return cleaned.ifEmpty { fallback }
    }

    fun encodeUtf8BomCrlf(text: String): ByteArray {
        val crlf = text.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\r\n")
        val body = crlf.toByteArray(Charsets.UTF_8)
        return ByteArray(3 + body.size).apply {
            this[0] = 0xEF.toByte()
            this[1] = 0xBB.toByte()
            this[2] = 0xBF.toByte()
            System.arraycopy(body, 0, this, 3, body.size)
        }
    }

    /**
     * 按非空行切分文本，供「按行点选」模式使用
     */
    fun splitLinesForPartialCopy(text: String): List<String> =
        text.replace("\r\n", "\n")
            .replace("\r", "\n")
            .split('\n')
            .map { it.trim() }
            .filter { it.isNotEmpty() }

    /**
     * 智能词块切分：完整保留 URL、邮箱、代码/路径/数字/验证码，按中英文标点与空白拆分短语
     */
    fun tokenizeForPartialCopy(text: String, maxTokens: Int = 240): List<String> {
        if (text.isBlank()) return emptyList()
        val result = ArrayList<String>()
        for (match in TOKENIZE_REGEX.findAll(text)) {
            val cleaned = match.value.trimEnd('.', ',', ';', '!', '?', ':', ')', ']', '}', '）')
                .trimStart('(', '[', '{', '（')
            if (cleaned.isEmpty()) continue
            result.add(cleaned)
            if (result.size >= maxTokens) break
        }
        return result
    }

    /**
     * 按原文索引顺序智能拼接已选词块（英文/数字之间自动补空格，中文片段自然连接）
     */
    fun joinSelectedTokens(tokens: List<String>, selectedIndices: Set<Int>): String {
        val picked = selectedIndices.sorted().mapNotNull { tokens.getOrNull(it) }
        if (picked.isEmpty()) return ""
        val sb = StringBuilder()
        for (i in picked.indices) {
            val cur = picked[i]
            if (i > 0) {
                val prev = picked[i - 1]
                val prevAscii = prev.lastOrNull()?.let { it.code < 128 } == true
                val curAscii = cur.firstOrNull()?.let { it.code < 128 } == true
                if (prevAscii && curAscii) sb.append(' ')
            }
            sb.append(cur)
        }
        return sb.toString()
    }
}
