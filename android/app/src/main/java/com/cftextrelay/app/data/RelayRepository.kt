package com.cftextrelay.app.data

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import androidx.core.content.FileProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import com.cftextrelay.app.data.local.RelayCacheDb
import com.cftextrelay.app.data.local.SecurePrefs
import com.cftextrelay.app.data.local.UploadCheckpointStore
import com.cftextrelay.app.data.model.AuthMeResponse
import com.cftextrelay.app.data.model.CreateShareRequest
import com.cftextrelay.app.data.model.CreateShareResponse
import com.cftextrelay.app.data.model.DownloadProgress
import com.cftextrelay.app.data.model.LoginResponse
import com.cftextrelay.app.data.model.MultipartCompleteRequest
import com.cftextrelay.app.data.model.MultipartCompletedPart
import com.cftextrelay.app.data.model.PendingUploadItem
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.model.SessionsResponse
import com.cftextrelay.app.data.model.SharesListResponse
import com.cftextrelay.app.data.model.SingleMessageResponse
import com.cftextrelay.app.data.model.ThemePreference
import com.cftextrelay.app.data.model.TypeCounts
import com.cftextrelay.app.data.remote.ApiException
import com.cftextrelay.app.data.remote.FetchMessagesResult
import com.cftextrelay.app.data.remote.RelayApiClient
import com.cftextrelay.app.data.remote.UnauthorizedException
import com.cftextrelay.app.data.remote.UploadCancelHandle
import com.cftextrelay.app.data.remote.UploadCancelledException
import com.cftextrelay.app.data.util.FileClassifier
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest
import java.util.concurrent.atomic.AtomicBoolean

class RelayRepository(
    private val appContext: Context,
    val prefs: SecurePrefs,
    private val cacheDb: RelayCacheDb,
    val api: RelayApiClient,
) {
    val uploadCheckpoints: UploadCheckpointStore = UploadCheckpointStore(appContext)

    fun hasSavedSession(): Boolean = !prefs.getSessionToken().isNullOrBlank()

    fun getServerUrl(): String = prefs.getServerUrl()

    fun setServerUrl(url: String) = prefs.setServerUrl(url)

    fun getThemePreference(): ThemePreference = prefs.getThemePreference()

    fun setThemePreference(pref: ThemePreference) = prefs.setThemePreference(pref)

    fun getShareDomain(): String = prefs.getShareDomain()

    fun isPasswordHashed(): Boolean = prefs.isPasswordHashed()

    suspend fun loadCachedMessages(): List<RelayMessage> = withContext(Dispatchers.IO) {
        cacheDb.readAll()
    }

    suspend fun login(password: String, serverUrl: String): LoginResponse {
        prefs.setServerUrl(serverUrl)
        val res = api.login(password)
        val token = res.token ?: throw ApiException("登录成功但未返回会话令牌")
        prefs.saveSessionToken(token, res.session?.id, res.passwordHashed)
        prefs.setLastEtag(null)
        return res
    }

    suspend fun verifySession(): AuthMeResponse {
        val me = api.checkMe()
        prefs.setPasswordHashed(me.passwordHashed)
        return me
    }

    suspend fun logout(clearRemote: Boolean = true) {
        if (clearRemote && hasSavedSession()) {
            api.logout()
        }
        prefs.clearSession()
        withContext(Dispatchers.IO) {
            cacheDb.clearAll()
        }
    }

    suspend fun syncMessages(forceFresh: Boolean, limit: Int = 200): SyncOutcome {
        val etag = if (forceFresh) null else prefs.getLastEtag()
        return when (val res = api.fetchMessages(ifNoneMatch = etag, limit = limit, offset = 0)) {
            is FetchMessagesResult.NotModified -> SyncOutcome.NotModified
            is FetchMessagesResult.Updated -> {
                prefs.setLastEtag(res.etag)
                prefs.setShareDomain(res.payload.shareDomain)
                withContext(Dispatchers.IO) {
                    cacheDb.replaceAll(res.payload.messages)
                }
                val total = res.payload.totalCount ?: res.payload.messages.size
                val hasMore = res.payload.hasMore || res.payload.messages.size < total
                SyncOutcome.Updated(
                    messages = res.payload.messages,
                    totalCount = total,
                    hasMore = hasMore,
                    shareDomain = res.payload.shareDomain,
                    activeSharesTotal = res.payload.activeSharesTotal,
                    typeCounts = res.payload.typeCounts,
                )
            }
        }
    }

    suspend fun fetchMoreMessages(offset: Int, limit: Int = 200): SyncOutcome.Updated {
        val res = api.fetchMessages(ifNoneMatch = null, limit = limit, offset = offset)
        val updated = res as? FetchMessagesResult.Updated
            ?: throw ApiException("分页响应异常")
        prefs.setLastEtag(null)
        val total = updated.payload.totalCount ?: (offset + updated.payload.messages.size)
        val hasMore = updated.payload.hasMore || (offset + updated.payload.messages.size) < total
        return SyncOutcome.Updated(
            messages = updated.payload.messages,
            totalCount = total,
            hasMore = hasMore,
            shareDomain = updated.payload.shareDomain,
            activeSharesTotal = updated.payload.activeSharesTotal,
            typeCounts = updated.payload.typeCounts,
        )
    }

    suspend fun saveCachedMessages(messages: List<RelayMessage>) = withContext(Dispatchers.IO) {
        cacheDb.replaceAll(messages)
    }

    /** 乐观更新单条收藏状态落盘 */
    suspend fun updateCachedStarred(messageId: String, starred: Int) = withContext(Dispatchers.IO) {
        cacheDb.updateStarred(messageId, starred)
    }

    suspend fun sendText(content: String) {
        prefs.setLastEtag(null)
        api.sendText(content)
    }

    /**
     * 统一上传入口：
     * - <= 8 MB 走单请求 POST /api/messages（实时字节 + 滑动速率 + ETA）
     * - > 8 MB（上限 500 MB）自动走 R2 分片：先复用断点，2 路并发上传剩余分片，每片指数退避重试 3 次，
     *   全部完成后 /api/uploads/complete 并清理断点。
     */
    suspend fun uploadAttachment(
        item: PendingUploadItem,
        caption: String,
        onProgress: (Int) -> Unit,
        onSpeed: ((speedBytesPerSec: Long, etaSeconds: Long, loadedBytes: Long) -> Unit)? = null,
        cancelFlag: AtomicBoolean? = null,
        handle: UploadCancelHandle? = null,
    ): SingleMessageResponse {
        prefs.setLastEtag(null)
        if (item.sizeBytes > FileClassifier.MAX_UPLOAD_BYTES) {
            throw ApiException("单文件大小不能超过 500 MB")
        }
        return if (item.sizeBytes > FileClassifier.MULTIPART_THRESHOLD_BYTES) {
            uploadMultipart(item, caption, onProgress, onSpeed, cancelFlag, handle)
        } else {
            uploadSingleShot(item, caption, onProgress, onSpeed, cancelFlag)
        }
    }

    private suspend fun uploadSingleShot(
        item: PendingUploadItem,
        caption: String,
        onProgress: (Int) -> Unit,
        onSpeed: ((Long, Long, Long) -> Unit)?,
        cancelFlag: AtomicBoolean?,
    ): SingleMessageResponse = withContext(Dispatchers.IO) {
        val window = SpeedWindow()
        var lastSpeedEmit = 0L
        val res = api.uploadAttachment(
            context = appContext,
            item = item,
            caption = caption,
            onProgress = onProgress,
            onBytes = { loaded, total ->
                if (cancelFlag?.get() == true) throw UploadCancelledException("上传已取消")
                val now = System.currentTimeMillis()
                if (onSpeed != null && now - lastSpeedEmit >= 120L) {
                    lastSpeedEmit = now
                    val speed = window.record(loaded, now)
                    val eta = if (speed > 0L && total > loaded) (total - loaded) / speed else -1L
                    onSpeed(speed, eta, loaded)
                }
            },
        )
        res
    }

    /**
     * R2 Multipart：分片大小取 Worker 返回的 chunk_size（默认 8 MB）。
     */
    private suspend fun uploadMultipart(
        item: PendingUploadItem,
        caption: String,
        onProgress: (Int) -> Unit,
        onSpeed: ((Long, Long, Long) -> Unit)?,
        cancelFlag: AtomicBoolean?,
        handle: UploadCancelHandle?,
    ): SingleMessageResponse = withContext(Dispatchers.IO) {
        val fingerprint = uploadCheckpoints.fingerprint(item.displayName, item.sizeBytes, item.uri.toString())
        var reused = false

        var checkpoint = uploadCheckpoints.read(fingerprint)
        if (checkpoint != null) {
            reused = true
        } else {
            checkpoint = initNewMultipart(item)
            uploadCheckpoints.save(fingerprint, checkpoint)
        }

        try {
            val result = runMultipartWithCheckpoint(
                item = item,
                caption = caption,
                fingerprint = fingerprint,
                initial = checkpoint,
                onProgress = onProgress,
                onSpeed = onSpeed,
                cancelFlag = cancelFlag,
                handle = handle,
            )
            uploadCheckpoints.clear(fingerprint)
            result
        } catch (e: UploadCancelledException) {
            // 暂停/取消：断点已由分片回调写入，无需清除
            throw e
        } catch (e: UnauthorizedException) {
            throw e
        } catch (e: ApiException) {
            // 断点失效（400/404/NoSuchUpload）时自动清理并重建一次
            if (reused && (e.httpCode == 400 || e.httpCode == 404 || e.message?.contains("NoSuchUpload", ignoreCase = true) == true)) {
                uploadCheckpoints.clear(fingerprint)
                val fresh = initNewMultipart(item)
                uploadCheckpoints.save(fingerprint, fresh)
                val result = runMultipartWithCheckpoint(
                    item = item,
                    caption = caption,
                    fingerprint = fingerprint,
                    initial = fresh,
                    onProgress = onProgress,
                    onSpeed = onSpeed,
                    cancelFlag = cancelFlag,
                    handle = handle,
                )
                uploadCheckpoints.clear(fingerprint)
                result
            } else {
                throw e
            }
        }
    }

    private suspend fun initNewMultipart(item: PendingUploadItem): UploadCheckpointStore.Checkpoint {
        val init = api.multipartInit(
            fileName = item.displayName,
            fileSize = item.sizeBytes,
            mimeType = item.mimeType,
        )
        if (!init.success || init.uploadId.isBlank()) {
            throw ApiException(init.error ?: "初始化分片上传失败")
        }
        val chunk = if (init.chunkSize > 0L) init.chunkSize else FileClassifier.MULTIPART_CHUNK_BYTES
        val totalParts = ((item.sizeBytes + chunk - 1L) / chunk).toInt().coerceAtLeast(1)
        return UploadCheckpointStore.Checkpoint(
            uploadId = init.uploadId,
            fileKey = init.fileKey,
            chunkSize = chunk,
            totalParts = totalParts,
            uploadedParts = emptyMap(),
        )
    }

    private suspend fun runMultipartWithCheckpoint(
        item: PendingUploadItem,
        caption: String,
        fingerprint: String,
        initial: UploadCheckpointStore.Checkpoint,
        onProgress: (Int) -> Unit,
        onSpeed: ((Long, Long, Long) -> Unit)?,
        cancelFlag: AtomicBoolean?,
        handle: UploadCancelHandle?,
    ): SingleMessageResponse = withContext(Dispatchers.IO) {
        val chunkSize = initial.chunkSize.coerceAtLeast(1L)
        val totalParts = initial.totalParts
        val totalBytes = item.sizeBytes.coerceAtLeast(1L)
        val mutex = Mutex()
        val uploadedParts = LinkedHashMap<Int, String>()
        uploadedParts.putAll(initial.uploadedParts)
        val inFlightBytes = java.util.concurrent.ConcurrentHashMap<Int, Long>()
        val window = SpeedWindow()
        var lastSpeedEmit = 0L

        fun emitAggregate() {
            val doneBytes = uploadedParts.keys.sumOf { pn ->
                val off = (pn - 1) * chunkSize
                minOf(chunkSize, totalBytes - off).coerceAtLeast(0L)
            }
            val liveBytes = inFlightBytes.values.sum()
            val loaded = (doneBytes + liveBytes).coerceAtMost(totalBytes)
            val pct = ((loaded * 100L) / totalBytes).toInt().coerceIn(0, 100)
            onProgress(pct)
            val now = System.currentTimeMillis()
            if (onSpeed != null && now - lastSpeedEmit >= 120L) {
                lastSpeedEmit = now
                val speed = window.record(loaded, now)
                val eta = if (speed > 0L && totalBytes > loaded) (totalBytes - loaded) / speed else -1L
                onSpeed(speed, eta, loaded)
            }
        }

        val remaining = (1..totalParts).filter { it !in uploadedParts }
        emitAggregate()

        coroutineScope {
            remaining.map { partNumber ->
                async(Dispatchers.IO) {
                    if (cancelFlag?.get() == true) throw UploadCancelledException("上传已暂停")
                    val offset = (partNumber - 1) * chunkSize
                    val length = minOf(chunkSize, totalBytes - offset).coerceAtLeast(0L)
                    if (length <= 0L) return@async
                    val etag = uploadPartWithRetry(
                        item = item,
                        checkpoint = initial,
                        partNumber = partNumber,
                        offset = offset,
                        length = length,
                        onChunkBytes = { written ->
                            inFlightBytes[partNumber] = written
                            emitAggregate()
                        },
                        cancelFlag = cancelFlag,
                        handle = handle,
                    )
                    mutex.withLock {
                        uploadedParts[partNumber] = etag
                        inFlightBytes.remove(partNumber)
                        uploadCheckpoints.save(
                            fingerprint,
                            initial.copy(uploadedParts = LinkedHashMap(uploadedParts)),
                        )
                        emitAggregate()
                    }
                }
            }.awaitAll()
        }

        val parts = uploadedParts.entries
            .sortedBy { it.key }
            .map { MultipartCompletedPart(partNumber = it.key, etag = it.value) }
        val completed = api.multipartComplete(
            MultipartCompleteRequest(
                uploadId = initial.uploadId,
                fileKey = initial.fileKey,
                fileName = item.displayName,
                fileSize = item.sizeBytes,
                mimeType = item.mimeType.ifBlank { "application/octet-stream" },
                content = caption.trim(),
                parts = parts,
            )
        )
        if (!completed.success) {
            throw ApiException(completed.error ?: "分片合并失败")
        }
        onProgress(100)
        completed
    }

    private suspend fun uploadPartWithRetry(
        item: PendingUploadItem,
        checkpoint: UploadCheckpointStore.Checkpoint,
        partNumber: Int,
        offset: Long,
        length: Long,
        onChunkBytes: (Long) -> Unit,
        cancelFlag: AtomicBoolean?,
        handle: UploadCancelHandle?,
    ): String {
        val backoff = longArrayOf(800L, 1800L, 3200L)
        var lastError: Throwable? = null
        for (attempt in 0..backoff.size) {
            if (cancelFlag?.get() == true) throw UploadCancelledException("上传已暂停")
            try {
                val res = api.multipartUploadPart(
                    uploadId = checkpoint.uploadId,
                    fileKey = checkpoint.fileKey,
                    partNumber = partNumber,
                    context = appContext,
                    uri = item.uri,
                    mimeType = item.mimeType,
                    offset = offset,
                    length = length,
                    cancelFlag = cancelFlag,
                    handle = handle,
                    onChunkBytes = onChunkBytes,
                )
                if (res.success && res.etag.isNotBlank()) return res.etag
                lastError = ApiException(res.error ?: "分片 $partNumber 上传失败")
            } catch (e: UnauthorizedException) {
                throw e
            } catch (e: UploadCancelledException) {
                throw e
            } catch (e: ApiException) {
                // 401 已抛；404/400 交由上层断点重建处理
                if (e.httpCode == 400 || e.httpCode == 404) throw e
                lastError = e
            } catch (t: Throwable) {
                if (cancelFlag?.get() == true) throw UploadCancelledException("上传已暂停")
                lastError = t
            }
            if (attempt < backoff.size) {
                delay(backoff[attempt])
            }
        }
        throw lastError ?: ApiException("分片 $partNumber 上传失败")
    }

    /** 用户主动取消：调用 /api/uploads/abort 并清理本地断点 */
    suspend fun abortMultipart(item: PendingUploadItem) {
        val fingerprint = uploadCheckpoints.fingerprint(item.displayName, item.sizeBytes, item.uri.toString())
        val cp = uploadCheckpoints.read(fingerprint) ?: return
        runCatching { api.multipartAbort(cp.uploadId, cp.fileKey) }
        uploadCheckpoints.clear(fingerprint)
    }

    fun clearUploadCheckpoint(item: PendingUploadItem) {
        val fingerprint = uploadCheckpoints.fingerprint(item.displayName, item.sizeBytes, item.uri.toString())
        uploadCheckpoints.clear(fingerprint)
    }

    fun resumePctFor(item: PendingUploadItem): Int =
        uploadCheckpoints.getResumePct(item.displayName, item.sizeBytes, item.uri.toString())

    suspend fun togglePin(messageId: String): Boolean {
        prefs.setLastEtag(null)
        return api.togglePin(messageId).pinned != 0
    }

    suspend fun toggleStar(messageId: String): Int {
        prefs.setLastEtag(null)
        return api.toggleStar(messageId).starred
    }

    suspend fun deleteMessage(messageId: String) {
        prefs.setLastEtag(null)
        api.deleteMessage(messageId)
    }

    suspend fun batchDelete(ids: List<String>) {
        prefs.setLastEtag(null)
        api.batchDelete(ids)
    }

    suspend fun timeDelete(range: String): String {
        prefs.setLastEtag(null)
        val res = api.timeDelete(range, includePinned = false)
        return res.message ?: "清理完成"
    }

    suspend fun listShares(): SharesListResponse = api.listShares()

    suspend fun createShare(request: CreateShareRequest): CreateShareResponse {
        prefs.setLastEtag(null)
        return api.createShare(request)
    }

    suspend fun revokeShare(token: String) {
        prefs.setLastEtag(null)
        api.revokeShare(token)
    }

    suspend fun revokeAllShares() {
        prefs.setLastEtag(null)
        api.revokeAllShares()
    }

    suspend fun listSessions(): SessionsResponse {
        val res = api.listSessions()
        prefs.setPasswordHashed(res.passwordHashed)
        return res
    }

    suspend fun revokeSession(sessionId: String) = api.revokeSession(sessionId)

    suspend fun revokeOtherSessions() = api.revokeOtherSessions()

    suspend fun changePassword(currentPw: String, newPw: String, revokeOthers: Boolean) {
        val res = api.changePassword(currentPw, newPw, revokeOthers)
        prefs.setPasswordHashed(res.passwordHashed)
    }

    companion object {
        const val DOWNLOAD_SUBDIR = "CF-TextRelay"
        const val DOWNLOAD_TMP_DIR = "relay_dl_tmp"
    }

    /** 私有临时 .part 文件（按 sha256(fileKey) 命名），跨断点/暂停复用 */
    fun downloadTempFile(fileKey: String): File {
        val dir = File(appContext.cacheDir, DOWNLOAD_TMP_DIR).apply { mkdirs() }
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(fileKey.toByteArray(Charsets.UTF_8))
            .joinToString("") { String.format("%02x", it) }
        return File(dir, "$digest.part")
    }

    fun deleteDownloadTemp(fileKey: String) {
        runCatching { downloadTempFile(fileKey).delete() }
    }

    fun downloadTempExists(fileKey: String): Boolean {
        val f = downloadTempFile(fileKey)
        return f.isFile && f.length() > 0L
    }

    /**
     * 流式可续传下载：落盘到私有 .part，回调实时进度；暂停时保留 .part，取消时删除。
     */
    suspend fun downloadMessageToTemp(
        msg: RelayMessage,
        call: okhttp3.Call?,
        onProgress: (DownloadProgress) -> Unit,
    ): File = withContext(Dispatchers.IO) {
        val key = msg.fileKey ?: throw ApiException("该记录不含可下载文件")
        val target = downloadTempFile(key)
        api.downloadFileResumable(
            fileKey = key,
            target = target,
            knownTotalBytes = msg.fileSize,
            call = call,
            onProgress = onProgress,
        )
        target
    }

    /**
     * 将已下载完成的 .part 文件流式写入系统媒体库 / 公开目录（绝不读入内存），随后清理 .part。
     */
    suspend fun finalizeDownloadedFile(msg: RelayMessage, partFile: File): SavedMediaResult =
        withContext(Dispatchers.IO) {
            val isImage = msg.kind == com.cftextrelay.app.data.model.MessageKind.IMAGE
            val fallbackName = if (isImage) "textrelay_${msg.createdAt}.png" else "textrelay_${msg.createdAt}.bin"
            val fileName = FileClassifier.sanitizeDownloadFileName(msg.fileName, fallbackName)
            val mime = FileClassifier.resolveMimeType(fileName, msg.mimeType, isImage = isImage)
            val saved = writeBytesToPublicCollection(fileName, mime, isImage) { out ->
                FileInputStream(partFile).use { input ->
                    val buf = ByteArray(64 * 1024)
                    while (true) {
                        val n = input.read(buf)
                        if (n == -1) break
                        out.write(buf, 0, n)
                    }
                    out.flush()
                }
            }
            runCatching { partFile.delete() }
            saved
        }

    /**
     * 旧入口（保留供 Lightbox / 系统分享等一次性场景使用）：流式落盘到 .part 再搬运。
     */
    suspend fun saveMessageMediaToDevice(msg: RelayMessage): SavedMediaResult = withContext(Dispatchers.IO) {
        val isImage = msg.kind == com.cftextrelay.app.data.model.MessageKind.IMAGE
        val fallbackName = if (isImage) "textrelay_${msg.createdAt}.png" else "textrelay_${msg.createdAt}.bin"
        val fileName = FileClassifier.sanitizeDownloadFileName(msg.fileName, fallbackName)
        val mime = FileClassifier.resolveMimeType(fileName, msg.mimeType, isImage = isImage)

        // Legacy data:image base64 fallback
        if (msg.fileKey.isNullOrBlank() && msg.content.startsWith("data:image/")) {
            val comma = msg.content.indexOf(',')
            if (comma <= 0) throw ApiException("无效的图片数据")
            val rawBytes = Base64.decode(msg.content.substring(comma + 1), Base64.DEFAULT)
            return@withContext writeBytesToPublicCollection(fileName, mime, isImage) { out ->
                out.write(rawBytes)
            }
        }

        val key = msg.fileKey ?: throw ApiException("该记录不含可下载文件")
        val part = downloadTempFile(key)
        api.downloadFileResumable(
            fileKey = key,
            target = part,
            knownTotalBytes = msg.fileSize,
        )
        val saved = writeBytesToPublicCollection(fileName, mime, isImage) { out ->
            FileInputStream(part).use { input ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n == -1) break
                    out.write(buf, 0, n)
                }
                out.flush()
            }
        }
        runCatching { part.delete() }
        saved
    }

    suspend fun saveTextExportToDownloads(fileName: String, utf8BomBytes: ByteArray): SavedMediaResult =
        withContext(Dispatchers.IO) {
            val safeName = FileClassifier.sanitizeDownloadFileName(fileName, "note.txt")
            val mime = FileClassifier.resolveMimeType(safeName, "text/plain", isImage = false)
            writeBytesToPublicCollection(safeName, mime, isImage = false) { out ->
                out.write(utf8BomBytes)
            }
        }

    /**
     * Download into app cache directory for system share intent (FileProvider).
     */
    suspend fun downloadToShareCache(msg: RelayMessage): File = withContext(Dispatchers.IO) {
        val dir = File(appContext.cacheDir, "share_exports").apply { mkdirs() }
        val safeName = (msg.fileName ?: "relay_${msg.createdAt}.bin").replace(Regex("""[/\\:*?"<>|]"""), "_")
        val outFile = File(dir, safeName)
        if (msg.fileKey.isNullOrBlank() && msg.content.startsWith("data:image/")) {
            val comma = msg.content.indexOf(',')
            val rawBytes = Base64.decode(msg.content.substring(comma + 1), Base64.DEFAULT)
            FileOutputStream(outFile).use { it.write(rawBytes) }
            return@withContext outFile
        }
        val key = msg.fileKey ?: throw ApiException("没有可导出的附件")
        FileOutputStream(outFile).use { out ->
            api.downloadFileToStream(key, out)
        }
        outFile
    }

    private suspend fun writeBytesToPublicCollection(
        fileName: String,
        mimeType: String,
        isImage: Boolean,
        writer: suspend (java.io.OutputStream) -> Unit,
    ): SavedMediaResult {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val cr = appContext.contentResolver
            val collection = if (isImage) {
                MediaStore.Images.Media.EXTERNAL_CONTENT_URI
            } else {
                MediaStore.Downloads.EXTERNAL_CONTENT_URI
            }
            val relDir = if (isImage) {
                "${Environment.DIRECTORY_PICTURES}/$DOWNLOAD_SUBDIR"
            } else {
                "${Environment.DIRECTORY_DOWNLOADS}/$DOWNLOAD_SUBDIR"
            }
            val values = ContentValues().apply {
                put(MediaStore.MediaColumns.DISPLAY_NAME, fileName)
                put(MediaStore.MediaColumns.MIME_TYPE, mimeType)
                put(MediaStore.MediaColumns.RELATIVE_PATH, relDir)
                put(MediaStore.MediaColumns.IS_PENDING, 1)
            }
            val uri = cr.insert(collection, values) ?: throw ApiException("无法创建本地保存文件")
            try {
                cr.openOutputStream(uri, "w")?.use { out ->
                    writer(out)
                } ?: throw ApiException("无法打开输出流")
                values.clear()
                values.put(MediaStore.MediaColumns.IS_PENDING, 0)
                cr.update(uri, values, null, null)
                // 回查真实文件名（防同名文件被系统 MediaStore 自动追加 (1) 后展示与实际不一致）
                val actualName = runCatching {
                    cr.query(uri, arrayOf(MediaStore.MediaColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
                        if (cursor.moveToFirst()) cursor.getString(0) else null
                    }
                }.getOrNull()?.takeIf { it.isNotBlank() } ?: fileName
                return SavedMediaResult(
                    uri = uri,
                    fileName = actualName,
                    displayLocation = "$relDir/$actualName",
                    mimeType = mimeType,
                )
            } catch (t: Throwable) {
                cr.delete(uri, null, null)
                throw t
            }
        } else {
            val baseDir = appContext.getExternalFilesDir(
                if (isImage) Environment.DIRECTORY_PICTURES else Environment.DIRECTORY_DOWNLOADS
            ) ?: appContext.filesDir
            val targetDir = File(baseDir, DOWNLOAD_SUBDIR).apply { mkdirs() }
            val outFile = File(targetDir, fileName)
            FileOutputStream(outFile).use { out -> writer(out) }
            val safeUri = FileProvider.getUriForFile(
                appContext,
                "${appContext.packageName}.fileprovider",
                outFile,
            )
            return SavedMediaResult(
                uri = safeUri,
                fileName = outFile.name,
                displayLocation = "$DOWNLOAD_SUBDIR/${outFile.name}",
                mimeType = mimeType,
            )
        }
    }
    /**
     * 1.5s 滑动窗口测速器
     */
    private class SpeedWindow {
        private val samples = ArrayDeque<Pair<Long, Long>>() // (ts, bytes)

        fun record(bytes: Long, nowMs: Long): Long {
            samples.addLast(nowMs to bytes)
            while (samples.size > 2 && nowMs - samples.first().first > WINDOW_MS) {
                samples.removeFirst()
            }
            if (samples.size < 2) return 0L
            val first = samples.first()
            val dt = nowMs - first.first
            if (dt <= 0L) return 0L
            val dBytes = bytes - first.second
            if (dBytes <= 0L) return 0L
            return (dBytes * 1000L) / dt
        }

        companion object {
            private const val WINDOW_MS = 1500L
        }
    }
}

sealed class SyncOutcome {
    data object NotModified : SyncOutcome()
    data class Updated(
        val messages: List<RelayMessage>,
        val totalCount: Int,
        val hasMore: Boolean,
        val shareDomain: String,
        val activeSharesTotal: Int,
        val typeCounts: TypeCounts? = null,
    ) : SyncOutcome()
}

data class SavedMediaResult(
    val uri: Uri,
    val fileName: String,
    val displayLocation: String,
    val mimeType: String,
)
