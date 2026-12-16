package com.cftextrelay.app.ui

import android.app.Application
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import coil3.SingletonImageLoader
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.cftextrelay.app.TextRelayApp
import com.cftextrelay.app.data.SavedMediaResult
import com.cftextrelay.app.data.SyncOutcome
import com.cftextrelay.app.data.model.CreateShareRequest
import com.cftextrelay.app.data.model.DownloadStatus
import com.cftextrelay.app.data.model.DownloadTaskState
import com.cftextrelay.app.data.model.FilterTab
import com.cftextrelay.app.data.model.MessageKind
import com.cftextrelay.app.data.model.PendingUploadItem
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.model.SessionInfo
import com.cftextrelay.app.data.model.ShareRecord
import com.cftextrelay.app.data.model.ThemePreference
import com.cftextrelay.app.data.model.TypeCounts
import com.cftextrelay.app.data.model.UploadItemStatus
import com.cftextrelay.app.data.remote.UploadCancelHandle
import com.cftextrelay.app.data.remote.UploadCancelledException
import com.cftextrelay.app.data.remote.UnauthorizedException
import com.cftextrelay.app.data.util.FileClassifier
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

enum class AuthStage {
    CHECKING,
    LOCKED,
    AUTHENTICATED,
}

enum class SyncState {
    READY,
    SYNCING,
    OFFLINE,
    ERROR,
}

enum class ToastTone {
    INFO,
    SUCCESS,
    ERROR,
    DELETE,
}

data class HudToast(
    val id: String = UUID.randomUUID().toString(),
    val message: String,
    val tone: ToastTone = ToastTone.INFO,
    val actionLabel: String? = null,
    val savedFile: SavedMediaResult? = null,
)

data class GeneratedShareBanner(
    val url: String,
    val passcode: String,
    val copyPayload: String,
)

data class RelayUiState(
    val authStage: AuthStage = AuthStage.CHECKING,
    val serverUrl: String = "https://relay.example.com",
    val loginBusy: Boolean = false,
    val loginError: String? = null,
    val themePreference: ThemePreference = ThemePreference.SYSTEM,

    val syncState: SyncState = SyncState.READY,
    val isRefreshing: Boolean = false,
    val messages: List<RelayMessage> = emptyList(),
    val loadedLimit: Int = 200,
    val serverTotalCount: Int = 0,
    val hasMoreMessages: Boolean = false,
    val loadingMoreMessages: Boolean = false,
    val shareDomain: String = "",
    val activeSharesTotal: Int = 0,

    val filterTab: FilterTab = FilterTab.ALL,
    val serverTypeCounts: TypeCounts? = null,
    val searchQuery: String = "",
    val expandedIds: Set<String> = emptySet(),
    val armedDeleteId: String? = null,

    val selectMode: Boolean = false,
    val selectedIds: Set<String> = emptySet(),

    val composerText: String = "",
    val pendingQueue: List<PendingUploadItem> = emptyList(),
    val isSubmitting: Boolean = false,
    val submitButtonLabel: String = "发送",

    val lightboxMessage: RelayMessage? = null,
    val partialCopyMessage: RelayMessage? = null,
    val downloadedFiles: Map<String, SavedMediaResult> = emptyMap(),
    val downloadTasks: Map<String, DownloadTaskState> = emptyMap(),

    val shareSheetMessage: RelayMessage? = null,
    val shareBusy: Boolean = false,
    val generatedShareBanner: GeneratedShareBanner? = null,

    val showGlobalSharesSheet: Boolean = false,
    val globalSharesLoading: Boolean = false,
    val globalShares: List<ShareRecord> = emptyList(),

    val showTimeDeleteSheet: Boolean = false,
    val timeDeleteBusy: Boolean = false,

    val showSecuritySheet: Boolean = false,
    val securityLoading: Boolean = false,
    val sessions: List<SessionInfo> = emptyList(),
    val passwordHashed: Boolean = false,
    val passwordChangeBusy: Boolean = false,

    val toast: HudToast? = null,
) {
    val totalCount: Int get() = maxOf(serverTotalCount, messages.size)
    val textCount: Int get() = serverTypeCounts?.text?.takeIf { it > 0 } ?: messages.count { it.kind == MessageKind.TEXT }
    val imageCount: Int get() = serverTypeCounts?.image?.takeIf { it > 0 } ?: messages.count { it.kind == MessageKind.IMAGE }
    val fileCount: Int get() = serverTypeCounts?.file?.takeIf { it > 0 } ?: messages.count { it.kind == MessageKind.FILE }
    val starredCount: Int
        get() = serverTypeCounts?.starred?.takeIf { it > 0 } ?: messages.count { it.isStarred }

    val filteredMessages: List<RelayMessage>
        get() {
            val q = searchQuery.trim().lowercase(Locale.ROOT)
            return messages.filter { msg ->
                val tabOk = when (filterTab) {
                    FilterTab.ALL -> true
                    FilterTab.STARRED -> msg.isStarred
                    FilterTab.TEXT -> msg.kind == MessageKind.TEXT
                    FilterTab.IMAGE -> msg.kind == MessageKind.IMAGE
                    FilterTab.FILE -> msg.kind == MessageKind.FILE
                }
                if (!tabOk) return@filter false
                if (q.isEmpty()) return@filter true
                if (q == "图片" || q == "[图片]" || q == "image") return@filter msg.kind == MessageKind.IMAGE
                val inText = msg.displayTextBody.lowercase(Locale.ROOT).contains(q)
                val inName = msg.fileName?.lowercase(Locale.ROOT)?.contains(q) == true
                inText || inName
            }
        }
}

class RelayViewModel(application: Application) : AndroidViewModel(application) {
    private val app = application as TextRelayApp
    val repo = app.repository

    private val _uiState = MutableStateFlow(
        RelayUiState(
            serverUrl = repo.getServerUrl(),
            themePreference = repo.getThemePreference(),
            shareDomain = repo.getShareDomain(),
            passwordHashed = repo.isPasswordHashed(),
        )
    )
    val uiState: StateFlow<RelayUiState> = _uiState.asStateFlow()

    private var pollingJob: Job? = null
    private var toastJob: Job? = null
    private var armDeleteJob: Job? = null

    init {
        bootstrap()
    }

    private fun bootstrap() {
        viewModelScope.launch {
            if (!repo.hasSavedSession()) {
                _uiState.update { it.copy(authStage = AuthStage.LOCKED) }
                return@launch
            }
            // Instant 0ms cold-launch from local SQLite mirror
            val cached = repo.loadCachedMessages()
            _uiState.update {
                it.copy(
                    authStage = AuthStage.AUTHENTICATED,
                    messages = cached,
                    activeSharesTotal = cached.sumOf { m -> m.activeShareCount },
                )
            }
            syncMessages(silent = cached.isNotEmpty(), forceFresh = false)
            startPolling()
        }
    }

    fun showToast(
        message: String,
        tone: ToastTone = ToastTone.INFO,
        actionLabel: String? = null,
        savedFile: SavedMediaResult? = null,
    ) {
        toastJob?.cancel()
        val toast = HudToast(
            message = message,
            tone = tone,
            actionLabel = actionLabel,
            savedFile = savedFile,
        )
        _uiState.update { it.copy(toast = toast) }
        val durationMs = if (actionLabel != null && savedFile != null) 6500L else 2600L
        toastJob = viewModelScope.launch {
            delay(durationMs)
            _uiState.update { if (it.toast?.id == toast.id) it.copy(toast = null) else it }
        }
    }

    fun dismissToast() {
        toastJob?.cancel()
        _uiState.update { it.copy(toast = null) }
    }

    fun cycleTheme() {
        val next = when (_uiState.value.themePreference) {
            ThemePreference.SYSTEM -> ThemePreference.LIGHT
            ThemePreference.LIGHT -> ThemePreference.DARK
            ThemePreference.DARK -> ThemePreference.SYSTEM
        }
        repo.setThemePreference(next)
        _uiState.update { it.copy(themePreference = next) }
        showToast("外观已切换：${next.label}", ToastTone.INFO)
    }

    fun login(password: String, serverUrl: String) {
        val cleanPw = password.trim()
        if (cleanPw.isEmpty()) {
            _uiState.update { it.copy(loginError = "请输入访问密码") }
            return
        }
        val cleanUrl = FileClassifier.normalizeServerUrl(serverUrl)
        viewModelScope.launch {
            _uiState.update { it.copy(loginBusy = true, loginError = null, serverUrl = cleanUrl) }
            try {
                val res = repo.login(cleanPw, cleanUrl)
                _uiState.update {
                    it.copy(
                        loginBusy = false,
                        loginError = null,
                        authStage = AuthStage.AUTHENTICATED,
                        passwordHashed = res.passwordHashed,
                    )
                }
                showToast("已安全解锁进入", ToastTone.SUCCESS)
                syncMessages(silent = false, forceFresh = true)
                startPolling()
            } catch (t: Throwable) {
                _uiState.update {
                    it.copy(
                        loginBusy = false,
                        loginError = t.message ?: "登录失败，请检查网络或密码",
                    )
                }
            }
        }
    }

    private fun handleUnauthorized(message: String = "会话已失效，请重新解锁") {
        stopPolling()
        viewModelScope.launch {
            repo.logout(clearRemote = false)
            clearCoilCache()
            _uiState.update {
                it.copy(
                    authStage = AuthStage.LOCKED,
                    messages = emptyList(),
                    pendingQueue = emptyList(),
                    downloadTasks = emptyMap(),
                    selectedIds = emptySet(),
                    selectMode = false,
                    showSecuritySheet = false,
                    showGlobalSharesSheet = false,
                    showTimeDeleteSheet = false,
                    shareSheetMessage = null,
                    lightboxMessage = null,
                    loginError = message,
                )
            }
        }
    }

    fun logout() {
        stopPolling()
        viewModelScope.launch {
            repo.logout(clearRemote = true)
            clearCoilCache()
            _uiState.update {
                it.copy(
                    authStage = AuthStage.LOCKED,
                    messages = emptyList(),
                    composerText = "",
                    pendingQueue = emptyList(),
                    downloadTasks = emptyMap(),
                    selectedIds = emptySet(),
                    selectMode = false,
                    showSecuritySheet = false,
                    showGlobalSharesSheet = false,
                    showTimeDeleteSheet = false,
                    shareSheetMessage = null,
                    lightboxMessage = null,
                    loginError = null,
                )
            }
            showToast("已安全锁定并注销会话", ToastTone.INFO)
        }
    }

    private fun clearCoilCache() {
        runCatching {
            val loader = SingletonImageLoader.get(app)
            loader.memoryCache?.clear()
            loader.diskCache?.clear()
        }
    }

    fun onForegroundResume() {
        if (_uiState.value.authStage == AuthStage.AUTHENTICATED) {
            syncMessages(silent = true, forceFresh = false)
            startPolling()
        }
    }

    fun onBackgroundPause() {
        stopPolling()
    }

    private fun startPolling() {
        pollingJob?.cancel()
        pollingJob = viewModelScope.launch {
            // 自适应退避：10s -> 25s -> 60s，减少 D1 无效轮询
            val backoffMs = longArrayOf(10_000L, 25_000L, 60_000L)
            var idleRounds = 0
            while (isActive) {
                val wait = backoffMs[idleRounds.coerceAtMost(backoffMs.lastIndex)]
                delay(wait)
                val st = _uiState.value
                if (st.authStage == AuthStage.AUTHENTICATED && !st.isSubmitting) {
                    val before = st.messages.size
                    syncMessages(silent = true, forceFresh = false)
                    // 同步到新记录时重置退避
                    if (_uiState.value.messages.size != before) idleRounds = 0 else idleRounds++
                }
            }
        }
    }

    private fun stopPolling() {
        pollingJob?.cancel()
        pollingJob = null
    }

    fun syncMessages(silent: Boolean = false, forceFresh: Boolean = false) {
        if (_uiState.value.authStage != AuthStage.AUTHENTICATED) return
        viewModelScope.launch {
            if (!silent) {
                _uiState.update { it.copy(syncState = SyncState.SYNCING, isRefreshing = true) }
            }
            try {
                val targetLimit = _uiState.value.loadedLimit.coerceAtLeast(200)
                when (val outcome = repo.syncMessages(forceFresh = forceFresh, limit = targetLimit)) {
                    is SyncOutcome.NotModified -> {
                        _uiState.update { it.copy(syncState = SyncState.READY, isRefreshing = false) }
                    }
                    is SyncOutcome.Updated -> {
                        _uiState.update { st ->
                            val updatedTarget = st.shareSheetMessage?.let { cur ->
                                outcome.messages.find { it.id == cur.id } ?: cur
                            }
                            st.copy(
                                syncState = SyncState.READY,
                                isRefreshing = false,
                                messages = outcome.messages,
                                loadedLimit = maxOf(st.loadedLimit, outcome.messages.size),
                                serverTotalCount = outcome.totalCount,
                                hasMoreMessages = outcome.hasMore,
                                shareDomain = outcome.shareDomain,
                                activeSharesTotal = outcome.activeSharesTotal,
                                serverTypeCounts = outcome.typeCounts ?: st.serverTypeCounts,
                                shareSheetMessage = updatedTarget,
                            )
                        }
                    }
                }
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效，请重新解锁")
            } catch (t: Throwable) {
                _uiState.update {
                    it.copy(
                        syncState = SyncState.OFFLINE,
                        isRefreshing = false,
                    )
                }
                if (!silent) {
                    showToast(t.message ?: "同步失败，当前显示本地缓存", ToastTone.ERROR)
                }
            }
        }
    }

    fun loadMoreMessages(loadAll: Boolean = false, silent: Boolean = false) {
        val current = _uiState.value
        if (current.authStage != AuthStage.AUTHENTICATED) return
        if (current.loadingMoreMessages || !current.hasMoreMessages) return
        viewModelScope.launch {
            _uiState.update { it.copy(loadingMoreMessages = true) }
            try {
                val offset = _uiState.value.messages.size
                val remaining = (_uiState.value.serverTotalCount - offset).coerceAtLeast(200)
                val requestLimit = if (loadAll) remaining.coerceAtLeast(2000).coerceAtMost(10000) else 200
                val outcome = repo.fetchMoreMessages(offset = offset, limit = requestLimit)
                val existing = _uiState.value.messages
                val seen = existing.mapTo(HashSet(existing.size + outcome.messages.size)) { it.id }
                val merged = ArrayList<RelayMessage>(existing.size + outcome.messages.size)
                merged.addAll(existing)
                for (msg in outcome.messages) {
                    if (seen.add(msg.id)) {
                        merged.add(msg)
                    }
                }
                repo.saveCachedMessages(merged)
                val total = maxOf(outcome.totalCount, merged.size)
                val moreLeft = outcome.hasMore && outcome.messages.isNotEmpty() && merged.size < total
                _uiState.update { st ->
                    st.copy(
                        syncState = SyncState.READY,
                        messages = merged,
                        loadedLimit = maxOf(st.loadedLimit, merged.size),
                        serverTotalCount = total,
                        hasMoreMessages = moreLeft,
                        loadingMoreMessages = false,
                        shareDomain = outcome.shareDomain,
                        activeSharesTotal = outcome.activeSharesTotal,
                        serverTypeCounts = outcome.typeCounts ?: st.serverTypeCounts,
                    )
                }
            } catch (e: UnauthorizedException) {
                _uiState.update { it.copy(loadingMoreMessages = false) }
                handleUnauthorized(e.message ?: "会话已失效，请重新解锁")
            } catch (t: Throwable) {
                _uiState.update { it.copy(loadingMoreMessages = false) }
                if (!silent) {
                    showToast(t.message ?: "加载更多历史失败", ToastTone.ERROR)
                }
            }
        }
    }

    // ===== Filter & Search & Selection =====

    fun setFilterTab(tab: FilterTab) {
        _uiState.update { it.copy(filterTab = tab) }
        // 非「全部」分类需要完整历史才能统计/筛选准确，自动按原有逻辑拉全
        val st = _uiState.value
        if (tab != FilterTab.ALL && st.hasMoreMessages && !st.loadingMoreMessages) {
            loadMoreMessages(loadAll = true, silent = true)
        }
    }

    fun setSearchQuery(query: String) {
        _uiState.update { it.copy(searchQuery = query) }
        val st = _uiState.value
        if (query.isNotBlank() && st.hasMoreMessages && !st.loadingMoreMessages) {
            loadMoreMessages(loadAll = true, silent = true)
        }
    }

    fun toggleExpanded(messageId: String) {
        _uiState.update { st ->
            val next = st.expandedIds.toMutableSet()
            if (!next.add(messageId)) next.remove(messageId)
            st.copy(expandedIds = next)
        }
    }

    fun toggleSelectMode() {
        _uiState.update { st ->
            if (st.selectMode) st.copy(selectMode = false, selectedIds = emptySet())
            else st.copy(selectMode = true, selectedIds = emptySet())
        }
    }

    fun toggleSelectItem(messageId: String) {
        _uiState.update { st ->
            val next = st.selectedIds.toMutableSet()
            if (!next.add(messageId)) next.remove(messageId)
            st.copy(selectedIds = next)
        }
    }

    fun toggleSelectAllFiltered() {
        _uiState.update { st ->
            val visibleIds = st.filteredMessages.map { it.id }.toSet()
            val allSelected = visibleIds.isNotEmpty() && visibleIds.all { it in st.selectedIds }
            val next = if (allSelected) st.selectedIds - visibleIds else st.selectedIds + visibleIds
            st.copy(selectedIds = next)
        }
    }

    // ===== Composer & Multi-Select Mixed File/Image Auto-Separation =====

    fun updateComposerText(text: String) {
        _uiState.update { it.copy(composerText = text) }
    }

    fun addPendingUris(uris: List<Uri>) {
        if (uris.isEmpty()) return
        viewModelScope.launch {
            val current = _uiState.value.pendingQueue
            val remain = (FileClassifier.MAX_QUEUE_FILES - current.size).coerceAtLeast(0)
            if (remain == 0) {
                showToast("单次最多同时添加 ${FileClassifier.MAX_QUEUE_FILES} 个附件", ToastTone.ERROR)
                return@launch
            }
            val added = mutableListOf<PendingUploadItem>()
            var oversized = 0
            val resolvedList = withContext(Dispatchers.IO) {
                uris.take(remain).map { uri -> uri to FileClassifier.resolveUri(app, uri) }
            }
            for ((uri, meta) in resolvedList) {
                if (meta.sizeBytes > FileClassifier.MAX_UPLOAD_BYTES) {
                    oversized++
                    continue
                }
                val candidate = PendingUploadItem(
                    id = UUID.randomUUID().toString(),
                    uri = uri,
                    displayName = meta.displayName,
                    mimeType = meta.mimeType,
                    sizeBytes = meta.sizeBytes,
                    isImage = meta.isImage,
                )
                val resumePct = runCatching { repo.resumePctFor(candidate) }.getOrDefault(0)
                added.add(candidate.copy(resumablePct = resumePct))
            }
            if (added.isNotEmpty()) {
                _uiState.update { it.copy(pendingQueue = it.pendingQueue + added) }
                val imgC = added.count { it.isImage }
                val fileC = added.size - imgC
                val summary = when {
                    imgC > 0 && fileC > 0 -> "已自动归类：$imgC 张图片、$fileC 个文件"
                    imgC > 0 -> "已添加 $imgC 张图片"
                    else -> "已添加 $fileC 个文件"
                }
                val resumeCount = added.count { it.resumablePct > 0 }
                val suffix = if (resumeCount > 0) "（$resumeCount 项可断点续传）" else ""
                showToast(summary + suffix, ToastTone.INFO)
            }
            if (oversized > 0) {
                showToast("有 $oversized 个文件超过 500 MB 上限，已自动跳过", ToastTone.ERROR)
            }
        }
    }

    fun removePendingItem(itemId: String) {
        if (_uiState.value.isSubmitting) return
        _uiState.update { st -> st.copy(pendingQueue = st.pendingQueue.filterNot { it.id == itemId }) }
    }

    fun clearPendingQueue() {
        if (_uiState.value.isSubmitting) return
        _uiState.update { it.copy(pendingQueue = emptyList()) }
    }

    fun pasteFromClipboard() {
        val cm = app.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        val clip = cm.primaryClip
        if (clip == null || clip.itemCount == 0) {
            showToast("剪贴板为空", ToastTone.INFO)
            return
        }
        val uris = mutableListOf<Uri>()
        val texts = mutableListOf<String>()
        for (i in 0 until clip.itemCount) {
            val item = clip.getItemAt(i)
            val uri = item.uri
            if (uri != null) {
                uris.add(uri)
            } else {
                val txt = item.coerceToText(app)?.toString()?.trim().orEmpty()
                if (txt.isNotEmpty()) texts.add(txt)
            }
        }
        if (uris.isNotEmpty()) {
            addPendingUris(uris)
        }
        if (texts.isNotEmpty()) {
            val joined = texts.joinToString("\n")
            _uiState.update { st ->
                val merged = if (st.composerText.isBlank()) joined else "${st.composerText}\n$joined"
                st.copy(composerText = merged)
            }
            if (uris.isEmpty()) showToast("已读取剪贴板文本", ToastTone.SUCCESS)
        }
    }

    private enum class UploadOutcome { SUCCESS, PAUSED, CANCELLED, FAILED }

    private val uploadHandles = mutableMapOf<String, UploadCancelHandle>()
    private val uploadCancelRequested = mutableSetOf<String>()

    private suspend fun uploadOne(
        item: PendingUploadItem,
        caption: String,
        onLabel: (String) -> Unit = {},
    ): UploadOutcome {
        val handle = UploadCancelHandle()
        uploadHandles[item.id] = handle
        updateQueueItem(item.id) {
            it.copy(
                status = UploadItemStatus.UPLOADING,
                errorMsg = null,
                speedBytesPerSec = 0L,
                etaSeconds = -1L,
            )
        }
        return try {
            repo.uploadAttachment(
                item = item,
                caption = caption,
                onProgress = { pct ->
                    updateQueueItem(item.id) { it.copy(progress = pct) }
                    onLabel("$pct%")
                },
                onSpeed = { speed, eta, loaded ->
                    updateQueueItem(item.id) {
                        it.copy(
                            speedBytesPerSec = speed,
                            etaSeconds = eta,
                            loadedBytes = loaded,
                        )
                    }
                },
                cancelFlag = handle.flag,
                handle = handle,
            )
            updateQueueItem(item.id) {
                it.copy(
                    status = UploadItemStatus.DONE,
                    progress = 100,
                    loadedBytes = it.sizeBytes,
                    speedBytesPerSec = 0L,
                    etaSeconds = 0L,
                    resumablePct = 0,
                    errorMsg = null,
                )
            }
            UploadOutcome.SUCCESS
        } catch (e: UnauthorizedException) {
            throw e
        } catch (e: UploadCancelledException) {
            handleUploadInterruption(item, requestedCancel = uploadCancelRequested.contains(item.id))
        } catch (t: Throwable) {
            if (handle.flag.get() || t is kotlinx.coroutines.CancellationException) {
                handleUploadInterruption(item, requestedCancel = uploadCancelRequested.contains(item.id))
            } else {
                updateQueueItem(item.id) {
                    it.copy(
                        status = UploadItemStatus.ERROR,
                        errorMsg = t.message ?: "上传失败",
                        speedBytesPerSec = 0L,
                        etaSeconds = -1L,
                    )
                }
                UploadOutcome.FAILED
            }
        } finally {
            uploadHandles.remove(item.id)
        }
    }

    private suspend fun handleUploadInterruption(item: PendingUploadItem, requestedCancel: Boolean): UploadOutcome {
        return if (requestedCancel) {
            uploadCancelRequested.remove(item.id)
            runCatching { repo.abortMultipart(item) }
            repo.clearUploadCheckpoint(item)
            _uiState.update { st -> st.copy(pendingQueue = st.pendingQueue.filterNot { it.id == item.id }) }
            UploadOutcome.CANCELLED
        } else {
            val resumePct = runCatching { repo.resumePctFor(item) }.getOrDefault(0)
            updateQueueItem(item.id) {
                it.copy(
                    status = UploadItemStatus.PAUSED,
                    speedBytesPerSec = 0L,
                    etaSeconds = -1L,
                    resumablePct = resumePct,
                )
            }
            UploadOutcome.PAUSED
        }
    }

    /** 暂停上传：取消当前 Call，保留本地分片断点 */
    fun pauseUpload(itemId: String) {
        uploadCancelRequested.remove(itemId)
        val handle = uploadHandles[itemId]
        if (handle != null) {
            handle.cancel()
            updateQueueItem(itemId) { it.copy(status = UploadItemStatus.PAUSED, speedBytesPerSec = 0L, etaSeconds = -1L) }
        }
    }

    /** 取消上传：中止远端分片并清理断点 */
    fun cancelUpload(itemId: String) {
        val item = _uiState.value.pendingQueue.find { it.id == itemId } ?: return
        uploadCancelRequested.add(itemId)
        val handle = uploadHandles[itemId]
        if (handle != null) {
            handle.cancel()
        } else {
            viewModelScope.launch {
                runCatching { repo.abortMultipart(item) }
                repo.clearUploadCheckpoint(item)
                uploadCancelRequested.remove(itemId)
                _uiState.update { st -> st.copy(pendingQueue = st.pendingQueue.filterNot { it.id == itemId }) }
            }
        }
    }

    /** 继续续传单个已暂停的上传（复用断点） */
    fun resumeUpload(itemId: String) {
        if (_uiState.value.isSubmitting) return
        val item = _uiState.value.pendingQueue.find { it.id == itemId } ?: return
        if (item.status == UploadItemStatus.UPLOADING) return
        viewModelScope.launch {
            _uiState.update { it.copy(isSubmitting = true, submitButtonLabel = "续传中") }
            try {
                val outcome = uploadOne(item, caption = "") { pct ->
                    _uiState.update { it.copy(submitButtonLabel = pct) }
                }
                when (outcome) {
                    UploadOutcome.SUCCESS -> {
                        _uiState.update { st -> st.copy(pendingQueue = st.pendingQueue.filterNot { it.id == itemId }) }
                        showToast("已继续上传完成", ToastTone.SUCCESS)
                        syncMessages(silent = true, forceFresh = true)
                    }
                    UploadOutcome.PAUSED -> showToast("已暂停上传，断点已保存", ToastTone.INFO)
                    UploadOutcome.CANCELLED -> showToast("已取消上传", ToastTone.INFO)
                    UploadOutcome.FAILED -> showToast("上传失败，请稍后重试", ToastTone.ERROR)
                }
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效，请重新解锁")
            } catch (t: Throwable) {
                showToast("上传失败：${t.message ?: "网络异常"}", ToastTone.ERROR)
            } finally {
                _uiState.update { it.copy(isSubmitting = false, submitButtonLabel = "发送") }
            }
        }
    }

    fun sendComposer() {
        val snapshot = _uiState.value
        val text = snapshot.composerText.trim()
        val queue = snapshot.pendingQueue
        if ((text.isEmpty() && queue.isEmpty()) || snapshot.isSubmitting) return

        viewModelScope.launch {
            _uiState.update { it.copy(isSubmitting = true, submitButtonLabel = "发送中") }
            var sentImages = 0
            var sentFiles = 0
            var sentText = false
            var failed = 0
            var paused = 0

            try {
                if (queue.isEmpty()) {
                    repo.sendText(text)
                    sentText = true
                    _uiState.update { it.copy(composerText = "") }
                } else if (queue.size == 1) {
                    val single = queue[0]
                    val outcome = uploadOne(single, caption = text) { label ->
                        _uiState.update { it.copy(submitButtonLabel = label) }
                    }
                    when (outcome) {
                        UploadOutcome.SUCCESS -> {
                            if (single.isImage) sentImages++ else sentFiles++
                            _uiState.update { it.copy(composerText = "", pendingQueue = emptyList()) }
                        }
                        UploadOutcome.PAUSED -> paused++
                        UploadOutcome.CANCELLED -> Unit
                        UploadOutcome.FAILED -> failed++
                    }
                } else {
                    // Multi-select mixed upload: send text separately, then auto-separated images first & files next
                    if (text.isNotEmpty()) {
                        try {
                            _uiState.update { it.copy(submitButtonLabel = "发文本") }
                            repo.sendText(text)
                            sentText = true
                            _uiState.update { it.copy(composerText = "") }
                        } catch (e: UnauthorizedException) {
                            throw e
                        } catch (_: Throwable) {
                            failed++
                        }
                    }
                    val ordered = queue.filter { it.isImage } + queue.filterNot { it.isImage }
                    val total = ordered.size
                    val succeededIds = mutableSetOf<String>()
                    ordered.forEachIndexed { idx, item ->
                        _uiState.update { it.copy(submitButtonLabel = "${idx + 1}/$total") }
                        when (uploadOne(item, caption = "")) {
                            UploadOutcome.SUCCESS -> {
                                succeededIds.add(item.id)
                                if (item.isImage) sentImages++ else sentFiles++
                            }
                            UploadOutcome.PAUSED -> paused++
                            UploadOutcome.CANCELLED -> Unit
                            UploadOutcome.FAILED -> failed++
                        }
                    }
                    _uiState.update { st -> st.copy(pendingQueue = st.pendingQueue.filterNot { it.id in succeededIds }) }
                }

                val parts = mutableListOf<String>()
                if (sentText) parts.add("1 条文本")
                if (sentImages > 0) parts.add("$sentImages 张图片")
                if (sentFiles > 0) parts.add("$sentFiles 个文件")

                if (parts.isNotEmpty()) {
                    val summary = parts.joinToString("、")
                    val tail = buildString {
                        if (failed > 0) append("，$failed 项失败已保留重试")
                        if (paused > 0) append("，$paused 项已暂停可续传")
                    }
                    if (failed > 0) {
                        showToast("已流转 $summary$tail", ToastTone.ERROR)
                    } else {
                        showToast("已分开流转：$summary$tail", ToastTone.SUCCESS)
                    }
                    syncMessages(silent = true, forceFresh = true)
                } else if (paused > 0) {
                    showToast("已暂停 $paused 项上传，断点已保存", ToastTone.INFO)
                } else if (failed > 0) {
                    showToast("上传失败，请检查网络后重试", ToastTone.ERROR)
                }
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效，请重新解锁")
            } catch (t: Throwable) {
                showToast("发送失败：${t.message ?: "网络异常"}", ToastTone.ERROR)
            } finally {
                _uiState.update { it.copy(isSubmitting = false, submitButtonLabel = "发送") }
            }
        }
    }

    private fun updateQueueItem(id: String, transform: (PendingUploadItem) -> PendingUploadItem) {
        _uiState.update { st ->
            st.copy(pendingQueue = st.pendingQueue.map { if (it.id == id) transform(it) else it })
        }
    }
    // ===== Card Operations =====

    fun copyToClipboard(text: String, toastMessage: String = "已复制到剪贴板") {
        val cm = app.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return
        cm.setPrimaryClip(ClipData.newPlainText("CF-TextRelay", text))
        showToast(toastMessage, ToastTone.SUCCESS)
    }

    fun openPartialCopySheet(msg: RelayMessage) {
        if (msg.displayTextBody.isBlank()) return
        _uiState.update { it.copy(partialCopyMessage = msg) }
    }

    fun closePartialCopySheet() {
        _uiState.update { it.copy(partialCopyMessage = null) }
    }

    fun togglePin(msg: RelayMessage) {
        viewModelScope.launch {
            try {
                val pinned = repo.togglePin(msg.id)
                showToast(if (pinned) "已置顶该记录" else "已取消置顶", ToastTone.SUCCESS)
                syncMessages(silent = true, forceFresh = true)
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("置顶失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    /**
     * 收藏切换：先乐观更新本地 messages / serverTypeCounts / cacheDb（零闪烁），
     * 再 POST /api/messages/{id}/star；失败自动回滚并提示。
     */
    fun toggleStar(messageId: String) {
        val st = _uiState.value
        val target = st.messages.find { it.id == messageId } ?: return
        val prevStarred = target.starred
        val optimistic = if (target.isStarred) 0 else 1

        applyStarLocally(messageId, optimistic, prevStarred)
        viewModelScope.launch {
            try {
                val serverStarred = repo.toggleStar(messageId)
                val finalStarred = if (serverStarred != 0) 1 else 0
                if (finalStarred != optimistic) {
                    applyStarLocally(messageId, finalStarred, optimistic)
                }
                showToast(if (finalStarred == 1) "已加入收藏" else "已取消收藏", ToastTone.SUCCESS)
            } catch (e: UnauthorizedException) {
                applyStarLocally(messageId, prevStarred, optimistic)
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                applyStarLocally(messageId, prevStarred, optimistic)
                showToast("收藏失败：${t.message ?: "网络异常"}", ToastTone.ERROR)
            }
        }
    }

    private fun applyStarLocally(messageId: String, starred: Int, prevStarred: Int) {
        _uiState.update { s ->
            s.copy(
                messages = s.messages.map { if (it.id == messageId) it.copy(starred = starred) else it },
                serverTypeCounts = s.serverTypeCounts?.let { tc ->
                    val delta = (if (starred != 0) 1 else 0) - (if (prevStarred != 0) 1 else 0)
                    tc.copy(starred = (tc.starred + delta).coerceAtLeast(0))
                },
                shareSheetMessage = s.shareSheetMessage?.let {
                    if (it.id == messageId) it.copy(starred = starred) else it
                },
                lightboxMessage = s.lightboxMessage?.let {
                    if (it.id == messageId) it.copy(starred = starred) else it
                },
            )
        }
        viewModelScope.launch {
            withContext(Dispatchers.IO) { runCatching { repo.updateCachedStarred(messageId, starred) } }
        }
    }

    fun onDeleteButtonTap(msg: RelayMessage) {
        val curArmed = _uiState.value.armedDeleteId
        if (curArmed == msg.id) {
            armDeleteJob?.cancel()
            _uiState.update { it.copy(armedDeleteId = null) }
            viewModelScope.launch {
                try {
                    repo.deleteMessage(msg.id)
                    showToast("记录已彻底删除", ToastTone.DELETE)
                    syncMessages(silent = true, forceFresh = true)
                } catch (e: UnauthorizedException) {
                    handleUnauthorized(e.message ?: "会话已失效")
                } catch (t: Throwable) {
                    showToast("删除失败：${t.message}", ToastTone.ERROR)
                }
            }
        } else {
            armDeleteJob?.cancel()
            _uiState.update { it.copy(armedDeleteId = msg.id) }
            armDeleteJob = viewModelScope.launch {
                delay(3200)
                _uiState.update { if (it.armedDeleteId == msg.id) it.copy(armedDeleteId = null) else it }
            }
        }
    }

    // ===== Streaming Download with Live Progress / Pause / Resume =====

    private val downloadCalls = mutableMapOf<String, okhttp3.Call>()
    private val downloadJobs = mutableMapOf<String, Job>()
    private val downloadCancelled = mutableSetOf<String>()

    private fun updateDownloadTask(msgId: String, transform: (DownloadTaskState) -> DownloadTaskState) {
        _uiState.update { st ->
            val cur = st.downloadTasks[msgId] ?: return@update st
            st.copy(downloadTasks = st.downloadTasks + (msgId to transform(cur)))
        }
    }

    /**
     * 开始 / 自动续传下载：流式落盘到私有 .part（不读进内存），实时更新进度、速率与 ETA。
     */
    fun saveMediaToDevice(msg: RelayMessage) {
        // 兼容历史内联 base64 图片（无 fileKey）
        if (msg.fileKey.isNullOrBlank()) {
            if (!msg.content.startsWith("data:image/")) {
                showToast("该记录不含可下载文件", ToastTone.ERROR)
                return
            }
            viewModelScope.launch {
                try {
                    val saved = repo.saveMessageMediaToDevice(msg)
                    _uiState.update { it.copy(downloadedFiles = it.downloadedFiles + (msg.id to saved)) }
                    showToast("已保存至 ${saved.displayLocation}", ToastTone.SUCCESS, actionLabel = "打开", savedFile = saved)
                } catch (t: Throwable) {
                    showToast("保存失败：${t.message}", ToastTone.ERROR)
                }
            }
            return
        }
        val key = msg.fileKey
        val existingTask = _uiState.value.downloadTasks[msg.id]
        if (existingTask?.status == DownloadStatus.DOWNLOADING) return

        val isImage = msg.kind == MessageKind.IMAGE
        val fallbackName = if (isImage) "textrelay_${msg.createdAt}.png" else "textrelay_${msg.createdAt}.bin"
        val fileName = FileClassifier.sanitizeDownloadFileName(msg.fileName, fallbackName)
        val existingLen = runCatching {
            val f = repo.downloadTempFile(key)
            if (f.isFile) f.length() else 0L
        }.getOrDefault(0L)
        val total = maxOf(msg.fileSize, existingLen)
        val startPct = if (total > 0L) ((existingLen * 100L) / total).toInt().coerceIn(0, 100) else 0

        _uiState.update { st ->
            st.copy(
                downloadTasks = st.downloadTasks + (
                    msg.id to DownloadTaskState(
                        msgId = msg.id,
                        fileName = fileName,
                        isImage = isImage,
                        loadedBytes = existingLen,
                        totalBytes = total,
                        pct = startPct,
                        speedBytesPerSec = 0L,
                        etaSeconds = -1L,
                        status = DownloadStatus.DOWNLOADING,
                    )
                )
            )
        }
        downloadCancelled.remove(msg.id)
        val call = repo.api.newDownloadCall(key, existingLen)
        downloadCalls[msg.id] = call
        downloadJobs[msg.id]?.cancel()
        downloadJobs[msg.id] = viewModelScope.launch {
            try {
                val part = repo.downloadMessageToTemp(msg, call) { p ->
                    updateDownloadTask(msg.id) { cur ->
                        cur.copy(
                            loadedBytes = p.loadedBytes,
                            totalBytes = if (p.totalBytes > 0L) p.totalBytes else cur.totalBytes,
                            pct = p.pct,
                            speedBytesPerSec = p.speedBytesPerSec,
                            etaSeconds = p.etaSeconds,
                            status = DownloadStatus.DOWNLOADING,
                        )
                    }
                }
                val saved = repo.finalizeDownloadedFile(msg, part)
                _uiState.update { st -> st.copy(downloadedFiles = st.downloadedFiles + (msg.id to saved)) }
                updateDownloadTask(msg.id) { cur ->
                    cur.copy(
                        status = DownloadStatus.COMPLETED,
                        pct = 100,
                        loadedBytes = cur.totalBytes.coerceAtLeast(part.length()),
                        speedBytesPerSec = 0L,
                        etaSeconds = 0L,
                        savedFile = saved,
                    )
                }
                showToast(
                    message = "已保存至 ${saved.displayLocation}",
                    tone = ToastTone.SUCCESS,
                    actionLabel = "打开",
                    savedFile = saved,
                )
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                if (downloadCancelled.contains(msg.id)) {
                    repo.deleteDownloadTemp(key)
                    downloadCancelled.remove(msg.id)
                    _uiState.update { st -> st.copy(downloadTasks = st.downloadTasks - msg.id) }
                } else if (call.isCanceled() || t is kotlinx.coroutines.CancellationException) {
                    val loaded = runCatching {
                        val f = repo.downloadTempFile(key)
                        if (f.isFile) f.length() else 0L
                    }.getOrDefault(0L)
                    updateDownloadTask(msg.id) { cur ->
                        val totalNow = cur.totalBytes.coerceAtLeast(loaded)
                        cur.copy(
                            status = DownloadStatus.PAUSED,
                            loadedBytes = loaded,
                            pct = if (totalNow > 0L) ((loaded * 100L) / totalNow).toInt().coerceIn(0, 100) else cur.pct,
                            speedBytesPerSec = 0L,
                            etaSeconds = -1L,
                        )
                    }
                } else {
                    updateDownloadTask(msg.id) { cur ->
                        cur.copy(
                            status = DownloadStatus.FAILED,
                            errorMsg = t.message ?: "下载失败",
                            speedBytesPerSec = 0L,
                            etaSeconds = -1L,
                        )
                    }
                    showToast("下载失败：${t.message ?: "网络异常"}", ToastTone.ERROR)
                }
            } finally {
                downloadCalls.remove(msg.id)
            }
        }
    }

    /** 暂停下载：取消 Call，保留 .part 断点 */
    fun pauseDownload(msgId: String) {
        downloadCancelled.remove(msgId)
        downloadCalls[msgId]?.cancel()
        updateDownloadTask(msgId) { it.copy(status = DownloadStatus.PAUSED, speedBytesPerSec = 0L, etaSeconds = -1L) }
    }

    /** 继续下载：按 .part 长度自动发 Range 续传 */
    fun resumeDownload(msg: RelayMessage) {
        val cur = _uiState.value.downloadTasks[msg.id]
        if (cur?.status == DownloadStatus.DOWNLOADING) return
        saveMediaToDevice(msg)
    }

    /** 取消下载：取消 Call 并删除 .part 文件 */
    fun cancelDownload(msgId: String) {
        downloadCancelled.add(msgId)
        downloadCalls[msgId]?.cancel()
        val msg = _uiState.value.messages.find { it.id == msgId }
        val key = msg?.fileKey
        if (key.isNullOrBlank()) {
            _uiState.update { st -> st.copy(downloadTasks = st.downloadTasks - msgId) }
            downloadCancelled.remove(msgId)
        } else {
            repo.deleteDownloadTemp(key)
            _uiState.update { st -> st.copy(downloadTasks = st.downloadTasks - msgId) }
            downloadCancelled.remove(msgId)
        }
    }

    /** 关闭已结束的下载面板项（进行中则视为取消） */
    fun dismissDownload(msgId: String) {
        val task = _uiState.value.downloadTasks[msgId] ?: return
        if (task.status == DownloadStatus.DOWNLOADING) {
            cancelDownload(msgId)
        } else {
            _uiState.update { st -> st.copy(downloadTasks = st.downloadTasks - msgId) }
        }
    }

    /** 重新尝试失败的下载任务 */
    fun retryDownload(msg: RelayMessage) {
        _uiState.update { st -> st.copy(downloadTasks = st.downloadTasks - msg.id) }
        saveMediaToDevice(msg)
    }
    /**
     * 通过系统 ACTION_VIEW 直接打开刚下载或已保存的文件；若为 APK 且未授未知来源安装权限则引导授权
     */
    fun openSavedFile(context: Context, saved: SavedMediaResult) {
        val isApk = saved.mimeType == "application/vnd.android.package-archive" ||
            saved.fileName.endsWith(".apk", ignoreCase = true)

        if (isApk && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !context.packageManager.canRequestPackageInstalls()) {
            showToast("请先允许本应用安装未知应用，授权后再点打开", ToastTone.INFO)
            runCatching {
                val settingsIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${context.packageName}"),
                ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                context.startActivity(settingsIntent)
            }
            return
        }

        val primaryIntent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(saved.uri, saved.mimeType)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        try {
            context.startActivity(primaryIntent)
        } catch (_: ActivityNotFoundException) {
            // 精确 MIME 无默认打开器时，优雅降级为通配选择器由用户挑应用打开
            val fallbackIntent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(saved.uri, "*/*")
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            try {
                context.startActivity(
                    Intent.createChooser(fallbackIntent, "选择应用打开 ${saved.fileName}")
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
                )
            } catch (_: Throwable) {
                showToast("未找到可打开此类型文件的应用（位置：${saved.displayLocation}）", ToastTone.ERROR)
            }
        } catch (t: Throwable) {
            showToast("打开文件失败：${t.message}", ToastTone.ERROR)
        }
    }

    fun shareMessageViaSystem(context: Context, msg: RelayMessage) {
        if (msg.kind == MessageKind.TEXT) {
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_TEXT, msg.displayTextBody)
            }
            context.startActivity(Intent.createChooser(intent, "分享文本"))
            return
        }
        viewModelScope.launch {
            showToast("正在准备系统分享...", ToastTone.INFO)
            try {
                val file = repo.downloadToShareCache(msg)
                val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                val intent = Intent(Intent.ACTION_SEND).apply {
                    type = msg.mimeType ?: if (msg.kind == MessageKind.IMAGE) "image/*" else "*/*"
                    putExtra(Intent.EXTRA_STREAM, uri)
                    if (msg.displayTextBody.isNotBlank()) {
                        putExtra(Intent.EXTRA_TEXT, msg.displayTextBody)
                    }
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }
                context.startActivity(Intent.createChooser(intent, "分享到其他应用"))
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("准备分享失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun batchDeleteSelected() {
        val ids = _uiState.value.selectedIds.toList()
        if (ids.isEmpty()) return
        viewModelScope.launch {
            try {
                repo.batchDelete(ids)
                _uiState.update { it.copy(selectMode = false, selectedIds = emptySet()) }
                showToast("已批量删除 ${ids.size} 条记录", ToastTone.DELETE)
                syncMessages(silent = true, forceFresh = true)
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("批量删除失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun saveTextMessageAsTxt(msg: RelayMessage) {
        val body = msg.displayTextBody
        if (body.isBlank()) {
            showToast("该记录没有可导出的文本", ToastTone.INFO)
            return
        }
        viewModelScope.launch {
            try {
                val fileName = FileClassifier.buildSmartTxtFilename(body, msg.createdAt)
                val bomBytes = FileClassifier.encodeUtf8BomCrlf(body)
                val saved = repo.saveTextExportToDownloads(fileName, bomBytes)
                showToast(
                    message = "已保存至 ${saved.displayLocation}",
                    tone = ToastTone.SUCCESS,
                    actionLabel = "打开",
                    savedFile = saved,
                )
            } catch (t: Throwable) {
                showToast("保存 TXT 失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun batchExportSelectedTxt() {
        val ids = _uiState.value.selectedIds
        val items = _uiState.value.messages.filter { it.id in ids }
        if (items.isEmpty()) return
        viewModelScope.launch {
            try {
                val fmt = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.CHINA)
                val sb = StringBuilder()
                items.forEachIndexed { idx, m ->
                    if (idx > 0) sb.append("\n\n====================\n\n")
                    sb.append("[${fmt.format(Date(m.createdAt))}]")
                    if (!m.fileName.isNullOrBlank()) sb.append(" ${m.fileName}")
                    sb.append("\n")
                    sb.append(m.displayTextBody.ifBlank { "[附件: ${m.fileName ?: m.type}]" })
                }
                val bomBytes = FileClassifier.encodeUtf8BomCrlf(sb.toString())
                val ts = SimpleDateFormat("yyyyMMdd-HHmm", Locale.US).format(Date())
                val saved = repo.saveTextExportToDownloads("TextRelay-Export-$ts.txt", bomBytes)
                _uiState.update { it.copy(selectMode = false, selectedIds = emptySet()) }
                showToast(
                    message = "已导出至 ${saved.displayLocation}",
                    tone = ToastTone.SUCCESS,
                    actionLabel = "打开",
                    savedFile = saved,
                )
            } catch (t: Throwable) {
                showToast("导出失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    // ===== Lightbox =====

    fun openLightbox(msg: RelayMessage) {
        _uiState.update { it.copy(lightboxMessage = msg) }
    }

    fun closeLightbox() {
        _uiState.update { it.copy(lightboxMessage = null) }
    }

    // ===== External Share =====

    fun openShareSheet(msg: RelayMessage) {
        _uiState.update { it.copy(shareSheetMessage = msg, generatedShareBanner = null) }
    }

    fun closeShareSheet() {
        _uiState.update { it.copy(shareSheetMessage = null, generatedShareBanner = null) }
    }

    fun createShare(
        messageId: String,
        expiresIn: String,
        maxDownloads: Int,
        encoding: String,
        passcode: String,
        title: String,
    ) {
        viewModelScope.launch {
            _uiState.update { it.copy(shareBusy = true) }
            try {
                val res = repo.createShare(
                    CreateShareRequest(
                        messageId = messageId,
                        expiresIn = expiresIn,
                        maxDownloads = maxDownloads,
                        encoding = encoding,
                        passcode = passcode.trim(),
                        title = title.trim(),
                    )
                )
                val cleanPass = passcode.trim()
                val copyText = if (cleanPass.isNotEmpty()) "${res.url}\n提取码：$cleanPass" else res.url
                copyToClipboard(copyText, if (cleanPass.isNotEmpty()) "外链与提取码已复制" else "安全外链已复制")
                _uiState.update {
                    it.copy(
                        shareBusy = false,
                        generatedShareBanner = GeneratedShareBanner(res.url, cleanPass, copyText),
                    )
                }
                syncMessages(silent = true, forceFresh = true)
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                _uiState.update { it.copy(shareBusy = false) }
                showToast("生成外链失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun revokeShare(token: String) {
        viewModelScope.launch {
            try {
                repo.revokeShare(token)
                showToast("外链已立即吊销", ToastTone.DELETE)
                syncMessages(silent = true, forceFresh = true)
                if (_uiState.value.showGlobalSharesSheet) loadGlobalShares()
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("撤销失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun openGlobalSharesSheet() {
        _uiState.update { it.copy(showGlobalSharesSheet = true) }
        loadGlobalShares()
    }

    fun closeGlobalSharesSheet() {
        _uiState.update { it.copy(showGlobalSharesSheet = false) }
    }

    fun loadGlobalShares() {
        viewModelScope.launch {
            _uiState.update { it.copy(globalSharesLoading = true) }
            try {
                val res = repo.listShares()
                _uiState.update {
                    it.copy(
                        globalSharesLoading = false,
                        globalShares = res.shares,
                        shareDomain = res.shareDomain,
                        activeSharesTotal = res.shares.size,
                    )
                }
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                _uiState.update { it.copy(globalSharesLoading = false) }
                showToast("加载分享索引失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun revokeAllShares() {
        viewModelScope.launch {
            try {
                repo.revokeAllShares()
                showToast("已撤销全部外链分享", ToastTone.DELETE)
                syncMessages(silent = true, forceFresh = true)
                loadGlobalShares()
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("全部撤销失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    // ===== Time Delete =====

    fun openTimeDeleteSheet() {
        _uiState.update { it.copy(showTimeDeleteSheet = true) }
    }

    fun closeTimeDeleteSheet() {
        _uiState.update { it.copy(showTimeDeleteSheet = false) }
    }

    fun executeTimeDelete(range: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(timeDeleteBusy = true) }
            try {
                val msg = repo.timeDelete(range)
                _uiState.update { it.copy(timeDeleteBusy = false, showTimeDeleteSheet = false) }
                showToast(msg, ToastTone.DELETE)
                syncMessages(silent = true, forceFresh = true)
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                _uiState.update { it.copy(timeDeleteBusy = false) }
                showToast("清理失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    // ===== Security Center & Device Sessions (Auth v2) =====

    fun openSecuritySheet() {
        _uiState.update { it.copy(showSecuritySheet = true) }
        loadSessions()
    }

    fun closeSecuritySheet() {
        _uiState.update { it.copy(showSecuritySheet = false) }
    }

    fun loadSessions() {
        viewModelScope.launch {
            _uiState.update { it.copy(securityLoading = true) }
            try {
                val res = repo.listSessions()
                _uiState.update {
                    it.copy(
                        securityLoading = false,
                        sessions = res.sessions,
                        passwordHashed = res.passwordHashed,
                    )
                }
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                _uiState.update { it.copy(securityLoading = false) }
                showToast("加载设备列表失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun revokeSession(sessionId: String) {
        viewModelScope.launch {
            try {
                repo.revokeSession(sessionId)
                showToast("已将该设备远程下线", ToastTone.SUCCESS)
                loadSessions()
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("操作失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun revokeOtherSessions() {
        viewModelScope.launch {
            try {
                repo.revokeOtherSessions()
                showToast("其他所有设备已全部下线", ToastTone.SUCCESS)
                loadSessions()
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                showToast("操作失败：${t.message}", ToastTone.ERROR)
            }
        }
    }

    fun changePassword(
        currentPw: String,
        newPw: String,
        confirmPw: String,
        revokeOthers: Boolean,
        onSuccess: () -> Unit,
    ) {
        val cur = currentPw.trim()
        val nxt = newPw.trim()
        if (cur.isEmpty() || nxt.isEmpty()) {
            showToast("请完整填写当前密码与新密码", ToastTone.ERROR)
            return
        }
        if (nxt.length < 8) {
            showToast("新密码长度至少为 8 位", ToastTone.ERROR)
            return
        }
        if (nxt != confirmPw.trim()) {
            showToast("两次输入的新密码不一致", ToastTone.ERROR)
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(passwordChangeBusy = true) }
            try {
                repo.changePassword(cur, nxt, revokeOthers)
                _uiState.update { it.copy(passwordChangeBusy = false, passwordHashed = true) }
                showToast("密码已升级为 PBKDF2-SHA256 加密存储", ToastTone.SUCCESS)
                onSuccess()
                loadSessions()
            } catch (e: UnauthorizedException) {
                handleUnauthorized(e.message ?: "会话已失效")
            } catch (t: Throwable) {
                _uiState.update { it.copy(passwordChangeBusy = false) }
                showToast(t.message ?: "修改密码失败", ToastTone.ERROR)
            }
        }
    }

    fun buildProtectedFileUrl(fileKey: String): String = repo.api.buildFileUrl(fileKey)
}
