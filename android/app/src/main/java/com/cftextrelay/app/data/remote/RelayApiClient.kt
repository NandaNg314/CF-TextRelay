package com.cftextrelay.app.data.remote

import android.content.Context
import android.os.Build
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import com.cftextrelay.app.BuildConfig
import com.cftextrelay.app.data.local.SecurePrefs
import com.cftextrelay.app.data.model.AuthMeResponse
import com.cftextrelay.app.data.model.BasicSuccessResponse
import com.cftextrelay.app.data.model.ChangePasswordRequest
import com.cftextrelay.app.data.model.ChangePasswordResponse
import com.cftextrelay.app.data.model.CreateShareRequest
import com.cftextrelay.app.data.model.CreateShareResponse
import com.cftextrelay.app.data.model.DownloadProgress
import com.cftextrelay.app.data.model.LoginRequest
import com.cftextrelay.app.data.model.LoginResponse
import com.cftextrelay.app.data.model.MessagesResponse
import com.cftextrelay.app.data.model.MultipartAbortRequest
import com.cftextrelay.app.data.model.MultipartCompleteRequest
import com.cftextrelay.app.data.model.MultipartCompletedPart
import com.cftextrelay.app.data.model.MultipartInitRequest
import com.cftextrelay.app.data.model.MultipartInitResponse
import com.cftextrelay.app.data.model.MultipartPartResponse
import com.cftextrelay.app.data.model.PendingUploadItem
import com.cftextrelay.app.data.model.PinResponse
import com.cftextrelay.app.data.model.SessionsResponse
import com.cftextrelay.app.data.model.SharesListResponse
import com.cftextrelay.app.data.model.SingleMessageResponse
import com.cftextrelay.app.data.model.StarResponse
import com.cftextrelay.app.data.util.FileClassifier
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.io.OutputStream
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.Locale
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean

class UnauthorizedException(message: String = "会话已失效，请重新解锁") : IOException(message)

class ApiException(message: String, val httpCode: Int = 0) : IOException(message)

/** 可中断的上传/下载句柄，供 ViewModel 毫秒级响应暂停/取消 */
class UploadCancelHandle {
    val flag = AtomicBoolean(false)
    @Volatile
    var activeCall: okhttp3.Call? = null

    fun cancel() {
        flag.set(true)
        runCatching { activeCall?.cancel() }
    }
}

/** 分片上传被取消（暂停/用户取消）时抛出的信号异常 */
class UploadCancelledException(message: String = "上传已暂停") : IOException(message)

sealed class FetchMessagesResult {
    data object NotModified : FetchMessagesResult()
    data class Updated(val payload: MessagesResponse, val etag: String?) : FetchMessagesResult()
}

@Serializable
private data class ErrorBody(val error: String? = null)

@Serializable
private data class SendTextBody(val content: String)

@Serializable
private data class BatchDeleteBody(val ids: List<String>)

@Serializable
private data class TimeDeleteBody(val range: String, val includePinned: Boolean = false)

class RelayApiClient(private val prefs: SecurePrefs) {

    val json: Json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
        coerceInputValues = true
    }

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(15, TimeUnit.MINUTES)
        .addInterceptor { chain ->
            val original = chain.request()
            val builder = original.newBuilder()
                .header("User-Agent", "CF-TextRelay-Android/${BuildConfig.VERSION_NAME}")
            if (original.header("Authorization") == null) {
                val token = prefs.getSessionToken()
                if (!token.isNullOrBlank()) {
                    builder.header("Authorization", "Bearer $token")
                }
            }
            chain.proceed(builder.build())
        }
        .build()

    private val jsonMediaType = "application/json; charset=utf-8".toMediaType()

    private fun baseUrl(): String = prefs.getServerUrl().trimEnd('/')

    fun buildFileUrl(fileKey: String, downloadName: String? = null): String {
        val encodedKey = URLEncoder.encode(fileKey, "UTF-8").replace("+", "%20")
        val base = "${baseUrl()}/api/files/$encodedKey"
        return if (!downloadName.isNullOrBlank()) {
            val encodedName = URLEncoder.encode(downloadName, "UTF-8").replace("+", "%20")
            "$base?download=$encodedName"
        } else {
            base
        }
    }

    fun currentDeviceLabel(): String {
        val brand = Build.MANUFACTURER.orEmpty().trim()
        val model = Build.MODEL.orEmpty().trim()
        val combined = when {
            model.startsWith(brand, ignoreCase = true) -> model
            brand.isNotEmpty() && model.isNotEmpty() -> "$brand $model"
            model.isNotEmpty() -> model
            else -> "Android 设备"
        }
        return combined.replaceFirstChar { if (it.isLowerCase()) it.titlecase(Locale.ROOT) else it.toString() }
    }

    private fun parseError(body: String, fallback: String): String {
        val parsed = runCatching { json.decodeFromString<ErrorBody>(body).error }.getOrNull()
        return parsed?.takeIf { it.isNotBlank() } ?: fallback
    }

    private inline fun <reified T> executeJson(request: Request, allow401Body: Boolean = false): T {
        httpClient.newCall(request).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            if (resp.code == 401 && !allow401Body) {
                throw UnauthorizedException(parseError(raw, "会话已失效，请重新解锁"))
            }
            if (!resp.isSuccessful) {
                throw ApiException(parseError(raw, "请求失败 (HTTP ${resp.code})"), resp.code)
            }
            return json.decodeFromString(raw)
        }
    }

    suspend fun login(password: String): LoginResponse = withContext(Dispatchers.IO) {
        val payload = json.encodeToString(
            LoginRequest(
                password = password,
                clientType = "android",
                deviceName = currentDeviceLabel(),
            )
        )
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/login")
            .header("Authorization", "")
            .post(payload.toRequestBody(jsonMediaType))
            .build()
        httpClient.newCall(req).execute().use { resp ->
            val raw = resp.body?.string().orEmpty()
            val parsed = runCatching { json.decodeFromString<LoginResponse>(raw) }.getOrNull()
            if (!resp.isSuccessful) {
                val msg = parsed?.error ?: parseError(raw, "解锁失败 (HTTP ${resp.code})")
                throw ApiException(msg, resp.code)
            }
            parsed ?: throw ApiException("服务端响应解析失败", resp.code)
        }
    }

    suspend fun checkMe(): AuthMeResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/me")
            .get()
            .build()
        executeJson(req)
    }

    suspend fun logout() = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/logout")
            .post("{}".toRequestBody(jsonMediaType))
            .build()
        runCatching {
            httpClient.newCall(req).execute().close()
        }
    }

    suspend fun listSessions(): SessionsResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/sessions")
            .get()
            .build()
        executeJson(req)
    }

    suspend fun revokeSession(sessionId: String): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/sessions/${URLEncoder.encode(sessionId, "UTF-8")}")
            .delete()
            .build()
        executeJson(req)
    }

    suspend fun revokeOtherSessions(): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/sessions/revoke-others")
            .post("{}".toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun changePassword(
        currentPassword: String,
        newPassword: String,
        revokeOthers: Boolean,
    ): ChangePasswordResponse = withContext(Dispatchers.IO) {
        val body = json.encodeToString(ChangePasswordRequest(currentPassword, newPassword, revokeOthers))
        val req = Request.Builder()
            .url("${baseUrl()}/api/auth/password")
            .post(body.toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun fetchMessages(
        ifNoneMatch: String? = null,
        limit: Int = 200,
        offset: Int = 0,
    ): FetchMessagesResult =
        withContext(Dispatchers.IO) {
            val rb = Request.Builder()
                .url("${baseUrl()}/api/messages?limit=$limit&offset=$offset")
                .get()
            if (!ifNoneMatch.isNullOrBlank()) {
                rb.header("If-None-Match", ifNoneMatch)
            }
            httpClient.newCall(rb.build()).execute().use { resp ->
                if (resp.code == 304) {
                    return@withContext FetchMessagesResult.NotModified
                }
                val raw = resp.body?.string().orEmpty()
                if (resp.code == 401) {
                    throw UnauthorizedException(parseError(raw, "会话已失效，请重新解锁"))
                }
                if (!resp.isSuccessful) {
                    throw ApiException(parseError(raw, "同步失败 (HTTP ${resp.code})"), resp.code)
                }
                val data = json.decodeFromString<MessagesResponse>(raw)
                FetchMessagesResult.Updated(data, resp.header("ETag"))
            }
        }

    suspend fun sendText(content: String): SingleMessageResponse = withContext(Dispatchers.IO) {
        val body = json.encodeToString(SendTextBody(content))
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages")
            .post(body.toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun uploadAttachment(
        context: Context,
        item: PendingUploadItem,
        caption: String = "",
        onProgress: (Int) -> Unit,
        onBytes: ((loaded: Long, total: Long) -> Unit)? = null,
    ): SingleMessageResponse = withContext(Dispatchers.IO) {
        if (item.sizeBytes > FileClassifier.MAX_UPLOAD_BYTES) {
            throw ApiException("单文件大小不能超过 500 MB")
        }
        val safeFileName = item.displayName.replace("\"", "_").replace("\r", "").replace("\n", "")
        val progressBody = UriProgressRequestBody(
            contentResolver = context.contentResolver,
            uri = item.uri,
            mimeType = item.mimeType,
            knownSize = item.sizeBytes,
            onProgress = onProgress,
            onBytes = onBytes,
        )
        val multipartBuilder = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart("file", safeFileName, progressBody)
        if (caption.isNotBlank()) {
            multipartBuilder.addFormDataPart("content", caption.trim())
        }
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages")
            .post(multipartBuilder.build())
            .build()
        executeJson(req)
    }

    // ===== R2 Multipart Upload (8 MB chunks) =====

    suspend fun multipartInit(fileName: String, fileSize: Long, mimeType: String): MultipartInitResponse =
        withContext(Dispatchers.IO) {
            val body = json.encodeToString(
                MultipartInitRequest(
                    fileName = fileName,
                    fileSize = fileSize,
                    mimeType = mimeType.ifBlank { "application/octet-stream" },
                )
            )
            val req = Request.Builder()
                .url("${baseUrl()}/api/uploads/init")
                .post(body.toRequestBody(jsonMediaType))
                .build()
            executeJson(req)
        }

    /**
     * PUT /api/uploads/part?upload_id=&key=&part_number=  —— 请求体为该分片原始二进制
     */
    suspend fun multipartUploadPart(
        uploadId: String,
        fileKey: String,
        partNumber: Int,
        context: Context,
        uri: android.net.Uri,
        mimeType: String,
        offset: Long,
        length: Long,
        cancelFlag: AtomicBoolean? = null,
        handle: UploadCancelHandle? = null,
        onChunkBytes: ((Long) -> Unit)? = null,
    ): MultipartPartResponse = withContext(Dispatchers.IO) {
        val encodedUploadId = URLEncoder.encode(uploadId, "UTF-8").replace("+", "%20")
        val encodedKey = URLEncoder.encode(fileKey, "UTF-8").replace("+", "%20")
        val url = "${baseUrl()}/api/uploads/part?upload_id=$encodedUploadId&key=$encodedKey&part_number=$partNumber"
        val chunkBody = UriChunkRequestBody(
            contentResolver = context.contentResolver,
            uri = uri,
            mimeType = "application/octet-stream",
            offset = offset,
            length = length,
            cancelFlag = cancelFlag,
            onBytes = onChunkBytes,
        )
        val req = Request.Builder()
            .url(url)
            .put(chunkBody)
            .build()
        val call = httpClient.newCall(req)
        handle?.activeCall = call
        try {
            call.execute().use { resp ->
                val raw = resp.body?.string().orEmpty()
                if (resp.code == 401) throw UnauthorizedException(parseError(raw, "会话已失效，请重新解锁"))
                if (!resp.isSuccessful) {
                    throw ApiException(parseError(raw, "分片上传失败 (HTTP ${resp.code})"), resp.code)
                }
                json.decodeFromString<MultipartPartResponse>(raw)
            }
        } finally {
            if (handle?.activeCall === call) handle.activeCall = null
        }
    }

    suspend fun multipartComplete(request: MultipartCompleteRequest): SingleMessageResponse =
        withContext(Dispatchers.IO) {
            val body = json.encodeToString(request)
            val req = Request.Builder()
                .url("${baseUrl()}/api/uploads/complete")
                .post(body.toRequestBody(jsonMediaType))
                .build()
            executeJson(req)
        }

    suspend fun multipartAbort(uploadId: String, fileKey: String): BasicSuccessResponse =
        withContext(Dispatchers.IO) {
            val body = json.encodeToString(MultipartAbortRequest(uploadId, fileKey))
            val req = Request.Builder()
                .url("${baseUrl()}/api/uploads/abort")
                .post(body.toRequestBody(jsonMediaType))
                .build()
            runCatching { executeJson<BasicSuccessResponse>(req) }
                .getOrElse { BasicSuccessResponse(success = false) }
        }

    suspend fun togglePin(messageId: String): PinResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages/$messageId/pin")
            .post("{}".toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    /** POST /api/messages/{id}/star -> { success, starred: 0|1 } */
    suspend fun toggleStar(messageId: String): StarResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages/$messageId/star")
            .post("{}".toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun deleteMessage(messageId: String): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages/$messageId")
            .delete()
            .build()
        executeJson(req)
    }

    suspend fun batchDelete(ids: List<String>): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val body = json.encodeToString(BatchDeleteBody(ids))
        val req = Request.Builder()
            .url("${baseUrl()}/api/messages/batch-delete")
            .post(body.toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun timeDelete(range: String, includePinned: Boolean = false): BasicSuccessResponse =
        withContext(Dispatchers.IO) {
            val body = json.encodeToString(TimeDeleteBody(range, includePinned))
            val req = Request.Builder()
                .url("${baseUrl()}/api/messages/time-delete")
                .post(body.toRequestBody(jsonMediaType))
                .build()
            executeJson(req)
        }

    suspend fun listShares(): SharesListResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/shares")
            .get()
            .build()
        executeJson(req)
    }

    suspend fun createShare(request: CreateShareRequest): CreateShareResponse = withContext(Dispatchers.IO) {
        val body = json.encodeToString(request)
        val req = Request.Builder()
            .url("${baseUrl()}/api/shares")
            .post(body.toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun revokeShare(token: String): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/shares/${URLEncoder.encode(token, "UTF-8")}")
            .delete()
            .build()
        executeJson(req)
    }

    suspend fun revokeAllShares(): BasicSuccessResponse = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url("${baseUrl()}/api/shares/revoke-all")
            .post("{}".toRequestBody(jsonMediaType))
            .build()
        executeJson(req)
    }

    suspend fun downloadFileToStream(
        fileKey: String,
        outputStream: OutputStream,
        onProgress: ((Int) -> Unit)? = null,
    ): String = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url(buildFileUrl(fileKey))
            .get()
            .build()
        httpClient.newCall(req).execute().use { resp ->
            if (resp.code == 401) throw UnauthorizedException()
            if (!resp.isSuccessful) {
                throw ApiException("下载失败 (HTTP ${resp.code})", resp.code)
            }
            val body = resp.body ?: throw ApiException("空文件响应")
            val total = body.contentLength()
            val mime = resp.header("Content-Type") ?: "application/octet-stream"
            body.byteStream().use { input ->
                val buf = ByteArray(32 * 1024)
                var readTotal = 0L
                var lastPct = -1
                while (true) {
                    val n = input.read(buf)
                    if (n == -1) break
                    outputStream.write(buf, 0, n)
                    readTotal += n
                    if (total > 0L && onProgress != null) {
                        val pct = ((readTotal * 100L) / total).toInt().coerceIn(0, 100)
                        if (pct != lastPct) {
                            lastPct = pct
                            onProgress(pct)
                        }
                    }
                }
                outputStream.flush()
            }
            mime
        }
    }

    // ===== Streaming Resumable Download (Range) =====

    /**
     * Streams [fileKey] into [target] (a private `.part` file) without ever materializing the
     * payload in heap. If [target] already holds bytes, resumes with `Range: bytes=<existing>-`,
     * validates 206 Content-Range, honors 200 full-body fallback and treats 416 + complete
     * length as success. Emits throttled [DownloadProgress] (>= 100ms) with a 1.5s sliding-window
     * speed estimate. Cancelling [call] (pause) keeps the `.part`; caller deletes it on cancel.
     */
    /**
     * 构建一个可被外部取消（暂停）的下载 Call；[rangeStart] > 0 时附带 `Range: bytes=N-`。
     */
    fun newDownloadCall(fileKey: String, rangeStart: Long = 0L): okhttp3.Call {
        val rb = Request.Builder()
            .url(buildFileUrl(fileKey))
            .get()
        if (rangeStart > 0L) rb.header("Range", "bytes=$rangeStart-")
        return httpClient.newCall(rb.build())
    }

    suspend fun downloadFileResumable(
        fileKey: String,
        target: File,
        knownTotalBytes: Long = 0L,
        call: okhttp3.Call? = null,
        onProgress: ((DownloadProgress) -> Unit)? = null,
    ): Long = withContext(Dispatchers.IO) {
        target.parentFile?.mkdirs()
        val existing = if (target.isFile) target.length() else 0L

        val requestBuilder = Request.Builder()
            .url(buildFileUrl(fileKey))
            .get()
        if (existing > 0L) {
            requestBuilder.header("Range", "bytes=$existing-")
        }
        val okCall = call ?: httpClient.newCall(requestBuilder.build())
        executeResumableDownload(okCall, target, existing, knownTotalBytes, onProgress)
    }

    private fun executeResumableDownload(
        call: okhttp3.Call,
        target: File,
        existing: Long,
        knownTotalBytes: Long,
        onProgress: ((DownloadProgress) -> Unit)?,
    ): Long {
        call.execute().use { resp ->
            if (resp.code == 401) throw UnauthorizedException()
            if (resp.code == 416 && existing > 0L && (knownTotalBytes <= 0L || existing >= knownTotalBytes)) {
                // 本地 .part 已完整
                onProgress?.invoke(
                    DownloadProgress(
                        loadedBytes = existing,
                        totalBytes = maxOf(existing, knownTotalBytes),
                        pct = 100,
                        speedBytesPerSec = 0L,
                        etaSeconds = 0L,
                    )
                )
                return existing
            }
            if (!resp.isSuccessful) {
                throw ApiException("下载失败 (HTTP ${resp.code})", resp.code)
            }
            val body = resp.body ?: throw ApiException("空文件响应")
            val isPartial = resp.code == 206
            var baseOffset = 0L
            if (isPartial) {
                val contentRange = resp.header("Content-Range").orEmpty()
                val start = parseContentRangeStart(contentRange)
                if (start != null && existing > 0L && start != existing) {
                    // 服务端返回的起始位置与本地不一致：放弃续传，从 0 重下
                    throw ApiException("续传位置不匹配（本地 $existing / 服务端 $start）", 206)
                }
                baseOffset = existing
            }
            val bodyLength = body.contentLength()
            val total = when {
                knownTotalBytes > 0L -> knownTotalBytes
                isPartial && bodyLength >= 0L -> baseOffset + bodyLength
                bodyLength > 0L -> bodyLength
                else -> 0L
            }
            FileOutputStream(target, isPartial && existing > 0L).use { out ->
                val window = SpeedWindow()
                var loaded = baseOffset
                var lastEmit = 0L
                val buf = ByteArray(64 * 1024)
                body.byteStream().use { input ->
                    while (true) {
                        val n = input.read(buf)
                        if (n == -1) break
                        out.write(buf, 0, n)
                        loaded += n
                        val now = System.currentTimeMillis()
                        if (now - lastEmit >= PROGRESS_THROTTLE_MS) {
                            lastEmit = now
                            val speed = window.record(loaded, now)
                            val pct = if (total > 0L) ((loaded * 100L) / total).toInt().coerceIn(0, 100) else 0
                            val eta = if (speed > 0L && total > loaded) (total - loaded) / speed else -1L
                            onProgress?.invoke(
                                DownloadProgress(
                                    loadedBytes = loaded,
                                    totalBytes = total,
                                    pct = pct,
                                    speedBytesPerSec = speed,
                                    etaSeconds = eta,
                                )
                            )
                        }
                    }
                }
                out.flush()
                val speed = window.record(loaded, System.currentTimeMillis())
                val pct = if (total > 0L) ((loaded * 100L) / total).toInt().coerceIn(0, 100) else 100
                onProgress?.invoke(
                    DownloadProgress(
                        loadedBytes = loaded,
                        totalBytes = total,
                        pct = pct,
                        speedBytesPerSec = speed,
                        etaSeconds = 0L,
                    )
                )
                return loaded
            }
        }
    }

    private fun parseContentRangeStart(header: String): Long? {
        // e.g. "bytes 1024-2047/4096"
        val m = CONTENT_RANGE_REGEX.find(header) ?: return null
        return m.groupValues[1].toLongOrNull()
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

    companion object {
        private const val PROGRESS_THROTTLE_MS = 100L
        private val CONTENT_RANGE_REGEX = Regex("""bytes\s+(\d+)-""")
    }
}
