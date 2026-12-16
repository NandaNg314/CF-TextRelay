package com.cftextrelay.app.data.remote

import android.content.ContentResolver
import android.net.Uri
import android.os.ParcelFileDescriptor
import okhttp3.MediaType
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.RequestBody
import okio.BufferedSink
import java.io.FileInputStream
import java.io.IOException
import java.nio.channels.FileChannel
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Streams a ContentResolver Uri directly into OkHttp's network sink in 32 KB chunks,
 * preventing OOM on large uploads while emitting live progress percentages
 * and precise byte callbacks (used for sliding-window speed / ETA).
 */
class UriProgressRequestBody(
    private val contentResolver: ContentResolver,
    private val uri: Uri,
    private val mimeType: String,
    private val knownSize: Long,
    private val onProgress: (Int) -> Unit,
    private val onBytes: ((loaded: Long, total: Long) -> Unit)? = null,
) : RequestBody() {

    override fun contentType(): MediaType? =
        (mimeType.ifBlank { "application/octet-stream" }).toMediaTypeOrNull()

    override fun contentLength(): Long = if (knownSize > 0L) knownSize else -1L

    override fun writeTo(sink: BufferedSink) {
        val stream = contentResolver.openInputStream(uri)
            ?: throw IOException("无法读取所选文件流")
        stream.use { input ->
            val buffer = ByteArray(32 * 1024)
            var uploaded = 0L
            var lastReported = -1
            val total = knownSize
            while (true) {
                val read = input.read(buffer)
                if (read == -1) break
                sink.write(buffer, 0, read)
                uploaded += read
                onBytes?.invoke(uploaded, total)
                if (total > 0L) {
                    val pct = ((uploaded * 100L) / total).toInt().coerceIn(0, 99)
                    if (pct != lastReported) {
                        lastReported = pct
                        onProgress(pct)
                    }
                }
            }
            onBytes?.invoke(total.coerceAtLeast(uploaded), total)
            onProgress(100)
        }
    }
}

/**
 * Streams an exact byte range [offset, offset + length) of a ContentResolver Uri into OkHttp.
 * Uses ParcelFileDescriptor + FileChannel.position() when possible (zero-copy seek) and falls
 * back to bounded skip for non-seekable providers. Always writes through a 64 KiB buffer so a
 * 500 MB attachment never materializes in heap. Honors [cancelFlag] for sub-second abort.
 */
class UriChunkRequestBody(
    private val contentResolver: ContentResolver,
    private val uri: Uri,
    private val mimeType: String,
    private val offset: Long,
    private val length: Long,
    private val cancelFlag: AtomicBoolean? = null,
    private val onBytes: ((written: Long) -> Unit)? = null,
) : RequestBody() {

    override fun contentType(): MediaType? =
        (mimeType.ifBlank { "application/octet-stream" }).toMediaTypeOrNull()

    override fun contentLength(): Long = length

    override fun writeTo(sink: BufferedSink) {
        if (length <= 0L) return
        val pfd: ParcelFileDescriptor? = runCatching { contentResolver.openFileDescriptor(uri, "r") }.getOrNull()
        try {
            if (pfd != null) {
                FileInputStream(pfd.fileDescriptor).use { fis ->
                    val channel: FileChannel = fis.channel
                    runCatching { channel.position(offset) }
                        .onFailure { skipFully(fis, offset) }
                    copyRange(fis, sink)
                }
            } else {
                val input = contentResolver.openInputStream(uri) ?: throw IOException("无法读取所选文件流")
                input.use { stream ->
                    skipFully(stream, offset)
                    copyRange(stream, sink)
                }
            }
            sink.flush()
        } finally {
            runCatching { pfd?.close() }
        }
    }

    private fun copyRange(input: java.io.InputStream, sink: BufferedSink) {
        val buffer = ByteArray(BUFFER_SIZE)
        var remaining = length
        var written = 0L
        while (remaining > 0L) {
            if (cancelFlag?.get() == true) throw IOException("上传已取消")
            val want = minOf(buffer.size.toLong(), remaining).toInt()
            val n = input.read(buffer, 0, want)
            if (n == -1) break
            sink.write(buffer, 0, n)
            written += n
            remaining -= n
            onBytes?.invoke(written)
        }
        if (written < length) {
            throw IOException("分片读取不完整：期望 $length 字节，实际 $written 字节")
        }
    }

    private fun skipFully(input: java.io.InputStream, toSkip: Long) {
        var remaining = toSkip
        while (remaining > 0L) {
            if (cancelFlag?.get() == true) throw IOException("上传已取消")
            val skipped = input.skip(remaining)
            if (skipped > 0L) {
                remaining -= skipped
            } else {
                // 部分 provider 的 skip 可能返回 0，退化为逐字节读取
                if (input.read() == -1) throw IOException("无法定位分片偏移 $offset")
                remaining -= 1L
            }
        }
    }

    companion object {
        const val BUFFER_SIZE = 64 * 1024
    }
}
