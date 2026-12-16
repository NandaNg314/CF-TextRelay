package com.cftextrelay.app.ui.screens

import android.app.Activity
import android.content.ClipDescription
import android.net.Uri
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.draganddrop.dragAndDropTarget
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.staggeredgrid.LazyVerticalStaggeredGrid
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridCells
import androidx.compose.foundation.lazy.staggeredgrid.StaggeredGridItemSpan
import androidx.compose.foundation.lazy.staggeredgrid.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AssignmentTurnedIn
import androidx.compose.material.icons.outlined.CheckBox
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DarkMode
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.LightMode
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.SettingsBrightness
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.pulltorefresh.PullToRefreshDefaults
import androidx.compose.material3.pulltorefresh.rememberPullToRefreshState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draganddrop.DragAndDropEvent
import androidx.compose.ui.draganddrop.DragAndDropTarget
import androidx.compose.ui.draganddrop.toAndroidDragEvent
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cftextrelay.app.data.model.DownloadStatus
import com.cftextrelay.app.data.model.DownloadTaskState
import com.cftextrelay.app.data.model.FilterTab
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.model.ThemePreference
import com.cftextrelay.app.data.util.FileClassifier
import com.cftextrelay.app.ui.RelayUiState
import com.cftextrelay.app.ui.RelayViewModel
import com.cftextrelay.app.ui.SyncState
import com.cftextrelay.app.ui.components.ComposerCard
import com.cftextrelay.app.ui.components.GlobalSharesSheet
import com.cftextrelay.app.ui.components.ImageLightboxOverlay
import com.cftextrelay.app.ui.components.PartialCopySheet
import com.cftextrelay.app.ui.components.MessageCard
import com.cftextrelay.app.ui.components.SecurityCenterSheet
import com.cftextrelay.app.ui.components.ShareCreateSheet
import com.cftextrelay.app.ui.components.TimeDeleteSheet
import com.cftextrelay.app.ui.theme.LocalRelayColors

@OptIn(ExperimentalMaterial3Api::class, ExperimentalFoundationApi::class)
@Composable
fun MainWorkspaceScreen(
    state: RelayUiState,
    vm: RelayViewModel,
) {
    val c = LocalRelayColors.current
    val context = LocalContext.current
    val activity = context as? Activity

    // Multi-select Android Photo Picker (images)
    val pickImagesLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.PickMultipleVisualMedia(maxItems = 30),
    ) { uris ->
        if (uris.isNotEmpty()) vm.addPendingUris(uris)
    }

    // Multi-select SAF Document Picker (any files, auto-separated if images included)
    val pickFilesLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenMultipleDocuments(),
    ) { uris ->
        if (uris.isNotEmpty()) vm.addPendingUris(uris)
    }

    var isDragTargeted by remember { mutableStateOf(false) }
    var showBatchDeleteConfirm by remember { mutableStateOf(false) }

    // Tablet Split-Screen Drag & Drop Target (Files, Images, or Text from other apps)
    val dropTarget = remember(activity) {
        object : DragAndDropTarget {
            override fun onEntered(event: DragAndDropEvent) {
                isDragTargeted = true
            }

            override fun onExited(event: DragAndDropEvent) {
                isDragTargeted = false
            }

            override fun onEnded(event: DragAndDropEvent) {
                isDragTargeted = false
            }

            override fun onDrop(event: DragAndDropEvent): Boolean {
                isDragTargeted = false
                val dragEvent = event.toAndroidDragEvent()
                val clipData = dragEvent.clipData ?: return false
                val perm = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    activity?.requestDragAndDropPermissions(dragEvent)
                } else {
                    null
                }
                val droppedUris = mutableListOf<Uri>()
                val droppedTexts = mutableListOf<String>()
                for (i in 0 until clipData.itemCount) {
                    val item = clipData.getItemAt(i)
                    if (item.uri != null) {
                        droppedUris.add(item.uri)
                    } else {
                        val txt = item.coerceToText(context)?.toString()?.trim().orEmpty()
                        if (txt.isNotEmpty()) droppedTexts.add(txt)
                    }
                }
                if (droppedUris.isNotEmpty()) vm.addPendingUris(droppedUris)
                if (droppedTexts.isNotEmpty()) {
                    val existing = vm.uiState.value.composerText
                    val joined = droppedTexts.joinToString("\n")
                    vm.updateComposerText(if (existing.isBlank()) joined else "$existing\n$joined")
                }
                // Keep URI read permission alive until upload finishes or Activity destroys
                if (droppedUris.isEmpty()) perm?.release()
                return droppedUris.isNotEmpty() || droppedTexts.isNotEmpty()
            }
        }
    }

    val dragDropModifier = Modifier.dragAndDropTarget(
        shouldStartDragAndDrop = { event ->
            val desc = event.toAndroidDragEvent().clipDescription
            desc == null ||
                desc.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN) ||
                desc.hasMimeType("image/*") ||
                desc.hasMimeType("*/*")
        },
        target = dropTarget,
    )

    val launchPickImages = {
        pickImagesLauncher.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
    }
    val launchPickFiles = {
        pickFilesLauncher.launch(arrayOf("*/*"))
    }

    if (showBatchDeleteConfirm) {
        AlertDialog(
            onDismissRequest = { showBatchDeleteConfirm = false },
            containerColor = c.card,
            titleContentColor = c.textMain,
            textContentColor = c.textSecondary,
            title = { Text("批量删除 ${state.selectedIds.size} 条记录", fontWeight = FontWeight.SemiBold) },
            text = { Text("关联的 R2 文件与外链分享将同步彻底删除，确认继续吗？") },
            confirmButton = {
                TextButton(onClick = {
                    showBatchDeleteConfirm = false
                    vm.batchDeleteSelected()
                }) {
                    Text("确认删除", color = c.danger, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showBatchDeleteConfirm = false }) {
                    Text("取消", color = c.textMuted)
                }
            },
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(c.canvas)
            .then(dragDropModifier),
    ) {
        BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
            val isTablet = maxWidth >= 600.dp
            val isWideTablet = maxWidth >= 900.dp

            if (isTablet) {
                TabletWorkbenchLayout(
                    state = state,
                    vm = vm,
                    isWideTablet = isWideTablet,
                    isDragTargeted = isDragTargeted,
                    onPickImages = launchPickImages,
                    onPickFiles = launchPickFiles,
                    onRequestBatchDelete = { showBatchDeleteConfirm = true },
                )
            } else {
                PhoneStreamLayout(
                    state = state,
                    vm = vm,
                    isDragTargeted = isDragTargeted,
                    onPickImages = launchPickImages,
                    onPickFiles = launchPickFiles,
                    onRequestBatchDelete = { showBatchDeleteConfirm = true },
                )
            }
        }

        // Full-screen Image Lightbox
        state.lightboxMessage?.let { lbMsg ->
            val url = lbMsg.fileKey?.let { vm.buildProtectedFileUrl(it) } ?: lbMsg.content
            ImageLightboxOverlay(
                msg = lbMsg,
                imageUrl = url,
                onClose = vm::closeLightbox,
                onSave = { vm.saveMediaToDevice(lbMsg) },
                onShareSystem = { vm.shareMessageViaSystem(context, lbMsg) },
                onExternalShare = { vm.openShareSheet(lbMsg) },
            )
        }
    }

        // Bottom Sheets
        state.partialCopyMessage?.let { target ->
            PartialCopySheet(
                text = target.displayTextBody,
                onDismiss = vm::closePartialCopySheet,
                onCopySelected = { picked, toastMsg ->
                    vm.copyToClipboard(picked, toastMsg)
                    vm.closePartialCopySheet()
                },
            )
        }

        state.shareSheetMessage?.let { target ->
        ShareCreateSheet(
            msg = target,
            shareDomain = state.shareDomain,
            busy = state.shareBusy,
            generatedBanner = state.generatedShareBanner,
            onDismiss = vm::closeShareSheet,
            onCreate = { exp, maxDl, enc, code, title ->
                vm.createShare(target.id, exp, maxDl, enc, code, title)
            },
            onCopyText = vm::copyToClipboard,
            onRevokeShare = vm::revokeShare,
        )
    }

    if (state.showGlobalSharesSheet) {
        GlobalSharesSheet(
            shareDomain = state.shareDomain,
            loading = state.globalSharesLoading,
            shares = state.globalShares,
            onDismiss = vm::closeGlobalSharesSheet,
            onCopyUrl = { vm.copyToClipboard(it, "安全外链已复制") },
            onRevokeSingle = vm::revokeShare,
            onRevokeAll = vm::revokeAllShares,
        )
    }

    if (state.showTimeDeleteSheet) {
        TimeDeleteSheet(
            busy = state.timeDeleteBusy,
            onDismiss = vm::closeTimeDeleteSheet,
            onSelectRange = vm::executeTimeDelete,
        )
    }

    if (state.showSecuritySheet) {
        SecurityCenterSheet(
            loading = state.securityLoading,
            sessions = state.sessions,
            passwordHashed = state.passwordHashed,
            passwordChangeBusy = state.passwordChangeBusy,
            onDismiss = vm::closeSecuritySheet,
            onRevokeSession = vm::revokeSession,
            onRevokeOthers = vm::revokeOtherSessions,
            onChangePassword = vm::changePassword,
            onLogoutNow = vm::logout,
        )
    }
}

// ===== Phone Compact Single-Column Layout (< 600dp) =====

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun PhoneStreamLayout(
    state: RelayUiState,
    vm: RelayViewModel,
    isDragTargeted: Boolean,
    onPickImages: () -> Unit,
    onPickFiles: () -> Unit,
    onRequestBatchDelete: () -> Unit,
) {
    val c = LocalRelayColors.current
    val context = LocalContext.current
    val filtered = state.filteredMessages
    val pullState = rememberPullToRefreshState()

    Box(modifier = Modifier.fillMaxSize()) {
        Column(modifier = Modifier.fillMaxSize()) {
            // Sticky Translucent Top Bar (Plan A: single row, all 5 actions directly visible)
            Surface(
                color = c.chromeBg,
                border = BorderStroke(0.5.dp, c.cardBorder),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .statusBarsPadding()
                        .padding(horizontal = 12.dp, vertical = 9.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    BrandStatusCluster(state = state, compact = true, modifier = Modifier.weight(1f))
                    HeaderActionRow(state = state, vm = vm, compact = true)
                }
            }

            PullToRefreshBox(
                isRefreshing = state.isRefreshing,
                onRefresh = { vm.syncMessages(silent = false, forceFresh = true) },
                state = pullState,
                indicator = {
                    PullToRefreshDefaults.Indicator(
                        state = pullState,
                        isRefreshing = state.isRefreshing,
                        containerColor = c.card,
                        color = c.accent,
                        modifier = Modifier.align(Alignment.TopCenter),
                    )
                },
                modifier = Modifier.weight(1f).fillMaxWidth(),
            ) {
                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = 12.dp,
                        end = 12.dp,
                        top = 12.dp,
                        bottom = when {
                            state.selectMode && state.downloadTasks.isNotEmpty() -> 184.dp
                            state.selectMode -> 96.dp
                            state.downloadTasks.isNotEmpty() -> 132.dp
                            else -> 28.dp
                        },
                    ),
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    item(key = "composer") {
                        ComposerCard(
                            text = state.composerText,
                            pendingQueue = state.pendingQueue,
                            isSubmitting = state.isSubmitting,
                            submitLabel = state.submitButtonLabel,
                            isDragTargeted = isDragTargeted,
                            onTextChange = vm::updateComposerText,
                            onPickImages = onPickImages,
                            onPickFiles = onPickFiles,
                            onPaste = vm::pasteFromClipboard,
                            onRemovePending = vm::removePendingItem,
                            onClearPending = vm::clearPendingQueue,
                            onPauseUpload = vm::pauseUpload,
                            onResumeUpload = vm::resumeUpload,
                            onCancelUpload = vm::cancelUpload,
                            onSend = vm::sendComposer,
                        )
                    }

                    item(key = "controls") {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            SegmentedFilterBar(state = state, onSelect = vm::setFilterTab)
                            SearchAndSelectRow(
                                query = state.searchQuery,
                                selectMode = state.selectMode,
                                onQueryChange = vm::setSearchQuery,
                                onToggleSelectMode = vm::toggleSelectMode,
                            )
                        }
                    }

                    if (filtered.isEmpty()) {
                        item(key = "empty") {
                            EmptyFeedCard(hasFilter = state.filterTab != FilterTab.ALL || state.searchQuery.isNotBlank())
                        }
                    } else {
                        items(filtered, key = { it.id }) { msg ->
                            RelayCardBinding(msg = msg, state = state, vm = vm, context = context)
                        }
                    }

                    if (state.hasMoreMessages) {
                        item(key = "load_more") {
                            LoadMoreFooterCard(
                                loadedCount = state.messages.size,
                                totalCount = state.totalCount,
                                loading = state.loadingMoreMessages,
                                onLoadMore = { vm.loadMoreMessages(loadAll = false) },
                                onLoadAll = { vm.loadMoreMessages(loadAll = true) },
                            )
                        }
                    }
                }
            }
        }

        if (state.downloadTasks.isNotEmpty()) {
            FloatingDownloadDock(
                tasks = state.downloadTasks.values.toList(),
                messages = state.messages,
                selectBarOpen = state.selectMode,
                onPause = vm::pauseDownload,
                onResume = vm::resumeDownload,
                onCancel = vm::cancelDownload,
                onDismiss = vm::dismissDownload,
                onOpen = { saved -> vm.openSavedFile(context, saved) },
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }

        if (state.selectMode) {
            FloatingSelectionBar(
                state = state,
                onToggleSelectAll = vm::toggleSelectAllFiltered,
                onExportTxt = vm::batchExportSelectedTxt,
                onDone = vm::toggleSelectMode,
                onDelete = onRequestBatchDelete,
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}

// ===== Tablet Dual-Pane Adaptive Workbench (>= 600dp) =====

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun TabletWorkbenchLayout(
    state: RelayUiState,
    vm: RelayViewModel,
    isWideTablet: Boolean,
    isDragTargeted: Boolean,
    onPickImages: () -> Unit,
    onPickFiles: () -> Unit,
    onRequestBatchDelete: () -> Unit,
) {
    val c = LocalRelayColors.current
    val context = LocalContext.current
    val filtered = state.filteredMessages
    val sidebarWidth = if (isWideTablet) 360.dp else 308.dp
    val gridCols = if (isWideTablet) 2 else 1

    Box(modifier = Modifier.fillMaxSize()) {
        Row(modifier = Modifier.fillMaxSize()) {
            // Left Fixed Workbench Rail (Brand + Composer + Vertical Filters + Actions)
            Surface(
                modifier = Modifier
                    .width(sidebarWidth)
                    .fillMaxHeight(),
                color = c.chromeBg,
                border = BorderStroke(0.5.dp, c.cardBorder),
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .statusBarsPadding()
                        .navigationBarsPadding()
                        .verticalScroll(rememberScrollState())
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(14.dp),
                ) {
                    BrandStatusCluster(state = state)

                    // Compact Action Toolbar inside Left Rail
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        HeaderActionRow(state = state, vm = vm)
                    }

                    // Permanent Composer with Split-Screen Drag & Drop
                    ComposerCard(
                        text = state.composerText,
                        pendingQueue = state.pendingQueue,
                        isSubmitting = state.isSubmitting,
                        submitLabel = state.submitButtonLabel,
                        isDragTargeted = isDragTargeted,
                        onTextChange = vm::updateComposerText,
                        onPickImages = onPickImages,
                        onPickFiles = onPickFiles,
                        onPaste = vm::pasteFromClipboard,
                        onRemovePending = vm::removePendingItem,
                        onClearPending = vm::clearPendingQueue,
                        onPauseUpload = vm::pauseUpload,
                        onResumeUpload = vm::resumeUpload,
                        onCancelUpload = vm::cancelUpload,
                        onSend = vm::sendComposer,
                    )

                    // Vertical Filter Nav
                    Column(verticalArrangement = Arrangement.spacedBy(5.dp)) {
                        Text(
                            text = "分类筛选",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = c.textSubtle,
                            modifier = Modifier.padding(horizontal = 4.dp),
                        )
                        val tabs = listOf(
                            FilterTab.ALL to state.totalCount,
                            FilterTab.STARRED to state.starredCount,
                            FilterTab.TEXT to state.textCount,
                            FilterTab.IMAGE to state.imageCount,
                            FilterTab.FILE to state.fileCount,
                        )
                        tabs.forEach { (tab, count) ->
                            val active = state.filterTab == tab
                            Surface(
                                onClick = { vm.setFilterTab(tab) },
                                shape = RoundedCornerShape(10.dp),
                                color = if (active) c.accentSoft else Color.Transparent,
                                border = if (active) BorderStroke(1.dp, c.accentBorder) else null,
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 9.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = tab.label,
                                        fontSize = 13.5.sp,
                                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                                        color = if (active) c.accent else c.textMain,
                                    )
                                    Text(
                                        text = "$count",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = if (active) c.accent else c.textSubtle,
                                        style = TextStyle(fontFeatureSettings = "tnum"),
                                    )
                                }
                            }
                        }
                    }

                    Text(
                        text = "提示：平板分屏时可直接从相册或文件管理器拖入图片、文件或文本到此区域。",
                        fontSize = 11.5.sp,
                        lineHeight = 17.sp,
                        color = c.textSubtle,
                        modifier = Modifier.padding(horizontal = 4.dp),
                    )
                }
            }

            // Right Adaptive Multi-Column Masonry Stream
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .statusBarsPadding(),
            ) {
                Box(modifier = Modifier.padding(horizontal = 18.dp, vertical = 12.dp)) {
                    SearchAndSelectRow(
                        query = state.searchQuery,
                        selectMode = state.selectMode,
                        onQueryChange = vm::setSearchQuery,
                        onToggleSelectMode = vm::toggleSelectMode,
                    )
                }

                val tabletPullState = rememberPullToRefreshState()
                PullToRefreshBox(
                    isRefreshing = state.isRefreshing,
                    onRefresh = { vm.syncMessages(silent = false, forceFresh = true) },
                    state = tabletPullState,
                    indicator = {
                        PullToRefreshDefaults.Indicator(
                            state = tabletPullState,
                            isRefreshing = state.isRefreshing,
                            containerColor = c.card,
                            color = c.accent,
                            modifier = Modifier.align(Alignment.TopCenter),
                        )
                    },
                    modifier = Modifier.weight(1f).fillMaxWidth(),
                ) {
                    if (filtered.isEmpty()) {
                        Column(
                            modifier = Modifier.fillMaxSize().padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(12.dp),
                        ) {
                            EmptyFeedCard(hasFilter = state.filterTab != FilterTab.ALL || state.searchQuery.isNotBlank())
                            if (state.hasMoreMessages) {
                                LoadMoreFooterCard(
                                    loadedCount = state.messages.size,
                                    totalCount = state.totalCount,
                                    loading = state.loadingMoreMessages,
                                    onLoadMore = { vm.loadMoreMessages(loadAll = false) },
                                    onLoadAll = { vm.loadMoreMessages(loadAll = true) },
                                )
                            }
                        }
                    } else {
                        LazyVerticalStaggeredGrid(
                            columns = StaggeredGridCells.Fixed(gridCols),
                            modifier = Modifier.fillMaxSize(),
                            contentPadding = PaddingValues(
                                start = 18.dp,
                                end = 18.dp,
                                top = 2.dp,
                                bottom = when {
                                    state.selectMode && state.downloadTasks.isNotEmpty() -> 184.dp
                                    state.selectMode -> 96.dp
                                    state.downloadTasks.isNotEmpty() -> 132.dp
                                    else -> 28.dp
                                },
                            ),
                            horizontalArrangement = Arrangement.spacedBy(12.dp),
                            verticalItemSpacing = 12.dp,
                        ) {
                            items(filtered, key = { it.id }) { msg ->
                                RelayCardBinding(msg = msg, state = state, vm = vm, context = context)
                            }
                            if (state.hasMoreMessages) {
                                item(key = "load_more", span = StaggeredGridItemSpan.FullLine) {
                                    LoadMoreFooterCard(
                                        loadedCount = state.messages.size,
                                        totalCount = state.totalCount,
                                        loading = state.loadingMoreMessages,
                                        onLoadMore = { vm.loadMoreMessages(loadAll = false) },
                                        onLoadAll = { vm.loadMoreMessages(loadAll = true) },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        if (state.downloadTasks.isNotEmpty()) {
            FloatingDownloadDock(
                tasks = state.downloadTasks.values.toList(),
                messages = state.messages,
                selectBarOpen = state.selectMode,
                onPause = vm::pauseDownload,
                onResume = vm::resumeDownload,
                onCancel = vm::cancelDownload,
                onDismiss = vm::dismissDownload,
                onOpen = { saved -> vm.openSavedFile(context, saved) },
                modifier = Modifier.align(Alignment.BottomEnd).widthIn(max = 380.dp),
            )
        }

        if (state.selectMode) {
            FloatingSelectionBar(
                state = state,
                onToggleSelectAll = vm::toggleSelectAllFiltered,
                onExportTxt = vm::batchExportSelectedTxt,
                onDone = vm::toggleSelectMode,
                onDelete = onRequestBatchDelete,
                modifier = Modifier.align(Alignment.BottomCenter),
            )
        }
    }
}

// ===== Shared Sub-Components =====

@Composable
private fun RelayCardBinding(
    msg: RelayMessage,
    state: RelayUiState,
    vm: RelayViewModel,
    context: android.content.Context,
) {
    val imageUrl = remember(msg.fileKey, msg.content) {
        when {
            !msg.fileKey.isNullOrBlank() -> vm.buildProtectedFileUrl(msg.fileKey)
            msg.content.startsWith("data:image/") -> msg.content
            else -> null
        }
    }
    val savedLocal = state.downloadedFiles[msg.id]
    MessageCard(
        msg = msg,
        imageUrl = imageUrl,
        selectMode = state.selectMode,
        isSelected = msg.id in state.selectedIds,
        isExpanded = msg.id in state.expandedIds,
        isDeleteArmed = state.armedDeleteId == msg.id,
        isDownloaded = savedLocal != null,
        downloadTask = state.downloadTasks[msg.id],
        onToggleSelect = { vm.toggleSelectItem(msg.id) },
        onToggleExpand = { vm.toggleExpanded(msg.id) },
        onOpenImage = { vm.openLightbox(msg) },
        onCopyText = { vm.copyToClipboard(msg.displayTextBody) },
        onOpenPartialCopy = { vm.openPartialCopySheet(msg) },
        onSaveOrDownload = { vm.saveMediaToDevice(msg) },
        onOpenDownloadedFile = { savedLocal?.let { vm.openSavedFile(context, it) } },
        onDownloadTxt = { vm.saveTextMessageAsTxt(msg) },
        onShareSystem = { vm.shareMessageViaSystem(context, msg) },
        onOpenExternalShare = { vm.openShareSheet(msg) },
        onTogglePin = { vm.togglePin(msg) },
        onToggleStar = { vm.toggleStar(msg.id) },
        onDeleteTap = { vm.onDeleteButtonTap(msg) },
    )
}

@Composable
private fun BrandStatusCluster(
    state: RelayUiState,
    compact: Boolean = false,
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    val (dotColor, statusLabel) = when (state.syncState) {
        SyncState.READY -> c.success to if (compact) "" else "云端已同步"
        SyncState.SYNCING -> c.accent to "同步中"
        SyncState.OFFLINE -> c.warning to "离线"
        SyncState.ERROR -> c.danger to "异常"
    }
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(if (compact) 7.dp else 9.dp),
    ) {
        Box(
            modifier = Modifier
                .size(if (compact) 30.dp else 34.dp)
                .background(c.accent, RoundedCornerShape(if (compact) 9.dp else 10.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Outlined.AssignmentTurnedIn,
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(if (compact) 16.dp else 18.dp),
            )
        }
        Column(modifier = Modifier.weight(1f, fill = false)) {
            Text(
                text = "CF-TextRelay",
                fontSize = if (compact) 13.5.sp else 15.5.sp,
                fontWeight = FontWeight.SemiBold,
                color = c.textMain,
                letterSpacing = (-0.25).sp,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Box(modifier = Modifier.size(6.dp).clip(CircleShape).background(dotColor))
                if (statusLabel.isNotEmpty()) {
                    Text(
                        text = statusLabel,
                        fontSize = 11.sp,
                        color = c.textMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                Text(
                    text = "${state.totalCount} 条",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = c.textMuted,
                    maxLines = 1,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }
        }
    }
}

@Composable
private fun HeaderActionRow(
    state: RelayUiState,
    vm: RelayViewModel,
    compact: Boolean = false,
) {
    val themeIcon = when (state.themePreference) {
        ThemePreference.SYSTEM -> Icons.Outlined.SettingsBrightness
        ThemePreference.LIGHT -> Icons.Outlined.LightMode
        ThemePreference.DARK -> Icons.Outlined.DarkMode
    }
    Row(
        horizontalArrangement = Arrangement.spacedBy(if (compact) 4.dp else 6.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        HeaderIconBtn(icon = themeIcon, desc = "切换外观", compact = compact, onClick = vm::cycleTheme)
        HeaderIconBtn(icon = Icons.Outlined.Refresh, desc = "立即同步", compact = compact, onClick = { vm.syncMessages(false, true) })
        HeaderIconBtn(
            icon = Icons.Outlined.Link,
            desc = "外链索引",
            showDot = state.activeSharesTotal > 0,
            compact = compact,
            onClick = vm::openGlobalSharesSheet,
        )
        HeaderIconBtn(icon = Icons.Outlined.Schedule, desc = "时段清理", compact = compact, onClick = vm::openTimeDeleteSheet)
        HeaderIconBtn(icon = Icons.Outlined.Shield, desc = "安全与设备", compact = compact, onClick = vm::openSecuritySheet)
    }
}

@Composable
private fun HeaderIconBtn(
    icon: ImageVector,
    desc: String,
    showDot: Boolean = false,
    compact: Boolean = false,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(if (compact) 9.dp else 10.dp),
        color = c.card,
        border = BorderStroke(1.dp, c.cardBorder),
        modifier = Modifier.size(if (compact) 32.dp else 34.dp),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(icon, desc, tint = c.textSecondary, modifier = Modifier.size(if (compact) 16.dp else 16.5.dp))
            if (showDot) {
                Box(
                    modifier = Modifier
                        .align(Alignment.TopEnd)
                        .padding(4.dp)
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(c.accent),
                )
            }
        }
    }
}

@Composable
private fun SegmentedFilterBar(
    state: RelayUiState,
    onSelect: (FilterTab) -> Unit,
) {
    val c = LocalRelayColors.current
    val entries = listOf(
        FilterTab.ALL to state.totalCount,
        FilterTab.STARRED to state.starredCount,
        FilterTab.TEXT to state.textCount,
        FilterTab.IMAGE to state.imageCount,
        FilterTab.FILE to state.fileCount,
    )
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(c.surfaceMuted, RoundedCornerShape(12.dp))
            .padding(3.dp),
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        entries.forEach { (tab, count) ->
            val active = state.filterTab == tab
            Surface(
                onClick = { onSelect(tab) },
                modifier = Modifier.weight(1f).height(34.dp),
                shape = RoundedCornerShape(9.dp),
                color = if (active) c.card else Color.Transparent,
                shadowElevation = if (active && !c.isDark) 1.5.dp else 0.dp,
            ) {
                // 5 段紧凑排版：360dp~412dp 窄屏不折行不溢出
                Row(
                    modifier = Modifier.fillMaxSize().padding(horizontal = 1.dp),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = tab.label,
                        fontSize = 11.5.sp,
                        fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                        color = if (active) c.textMain else c.textMuted,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Clip,
                    )
                    Spacer(Modifier.width(2.dp))
                    Text(
                        text = "$count",
                        fontSize = 10.sp,
                        color = if (active) c.accent else c.textSubtle,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Clip,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
            }
        }
    }
}

@Composable
private fun SearchAndSelectRow(
    query: String,
    selectMode: Boolean,
    onQueryChange: (String) -> Unit,
    onToggleSelectMode: () -> Unit,
) {
    val c = LocalRelayColors.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Surface(
            modifier = Modifier.weight(1f).height(38.dp),
            shape = RoundedCornerShape(11.dp),
            color = c.card,
            border = BorderStroke(1.dp, c.cardBorder),
        ) {
            Row(
                modifier = Modifier.fillMaxSize().padding(horizontal = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(7.dp),
            ) {
                Icon(Icons.Outlined.Search, null, tint = c.textSubtle, modifier = Modifier.size(16.dp))
                Box(modifier = Modifier.weight(1f)) {
                    if (query.isEmpty()) {
                        Text("搜索文本、链接或文件名...", fontSize = 13.sp, color = c.textSubtle, maxLines = 1)
                    }
                    BasicTextField(
                        value = query,
                        onValueChange = onQueryChange,
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        textStyle = TextStyle(fontSize = 13.5.sp, color = c.textMain),
                        cursorBrush = SolidColor(c.accent),
                    )
                }
                if (query.isNotEmpty()) {
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "清空搜索",
                        tint = c.textSubtle,
                        modifier = Modifier
                            .size(16.dp)
                            .clickable { onQueryChange("") },
                    )
                }
            }
        }

        Surface(
            onClick = onToggleSelectMode,
            shape = RoundedCornerShape(11.dp),
            color = if (selectMode) c.accentSoft else c.card,
            border = BorderStroke(1.dp, if (selectMode) c.accentBorder else c.cardBorder),
            modifier = Modifier.height(38.dp),
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 11.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.CheckBox,
                    contentDescription = "多选",
                    tint = if (selectMode) c.accent else c.textSecondary,
                    modifier = Modifier.size(15.dp),
                )
                Text(
                    text = if (selectMode) "取消" else "多选",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = if (selectMode) c.accent else c.textMain,
                )
            }
        }
    }
}

@Composable
private fun FloatingSelectionBar(
    state: RelayUiState,
    onToggleSelectAll: () -> Unit,
    onExportTxt: () -> Unit,
    onDone: () -> Unit,
    onDelete: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    val visible = state.filteredMessages
    val allChecked = visible.isNotEmpty() && visible.all { it.id in state.selectedIds }
    val count = state.selectedIds.size

    Surface(
        modifier = modifier
            .navigationBarsPadding()
            .padding(horizontal = 14.dp, vertical = 12.dp),
        shape = RoundedCornerShape(16.dp),
        color = c.chromeBg,
        border = BorderStroke(1.dp, c.cardBorder),
        shadowElevation = 10.dp,
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.clickable(onClick = onToggleSelectAll),
            ) {
                Checkbox(
                    checked = allChecked,
                    onCheckedChange = { onToggleSelectAll() },
                    modifier = Modifier.size(22.dp),
                    colors = CheckboxDefaults.colors(checkedColor = c.accent),
                )
                Spacer(Modifier.width(6.dp))
                Text(
                    text = "已选 $count 项",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = c.textMain,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }

            Spacer(Modifier.width(4.dp))

            Surface(
                onClick = onExportTxt,
                enabled = count > 0,
                shape = RoundedCornerShape(9.dp),
                color = c.card,
                border = BorderStroke(1.dp, c.cardBorder),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(Icons.Outlined.Download, null, tint = c.textSecondary, modifier = Modifier.size(14.dp))
                    Text("导出", fontSize = 12.sp, color = c.textMain, fontWeight = FontWeight.Medium)
                }
            }

            Surface(
                onClick = onDone,
                shape = RoundedCornerShape(9.dp),
                color = c.card,
                border = BorderStroke(1.dp, c.cardBorder),
            ) {
                Text(
                    text = "完成",
                    fontSize = 12.sp,
                    color = c.textMain,
                    fontWeight = FontWeight.Medium,
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                )
            }

            Surface(
                onClick = onDelete,
                enabled = count > 0,
                shape = RoundedCornerShape(9.dp),
                color = if (count > 0) c.danger else c.danger.copy(alpha = 0.4f),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    Icon(Icons.Outlined.DeleteOutline, null, tint = Color.White, modifier = Modifier.size(14.dp))
                    Text("删除", fontSize = 12.sp, color = Color.White, fontWeight = FontWeight.Medium)
                }
            }
        }
    }
}

@Composable
private fun EmptyFeedCard(hasFilter: Boolean) {
    val c = LocalRelayColors.current
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = c.card,
        border = BorderStroke(1.dp, c.cardBorder),
    ) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(vertical = 42.dp, horizontal = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Icon(
                imageVector = Icons.Outlined.AssignmentTurnedIn,
                contentDescription = null,
                tint = c.textSubtle,
                modifier = Modifier.size(34.dp),
            )
            Text(
                text = if (hasFilter) "没有匹配的记录" else "暂无流转记录",
                fontSize = 14.5.sp,
                fontWeight = FontWeight.Medium,
                color = c.textMain,
            )
            Text(
                text = if (hasFilter) "试试切换分类或清空搜索关键词" else "在上方输入文本或选择图片/文件即可跨端同步",
                fontSize = 12.5.sp,
                color = c.textMuted,
            )
        }
    }
}

@Composable
private fun LoadMoreFooterCard(
    loadedCount: Int,
    totalCount: Int,
    loading: Boolean,
    onLoadMore: () -> Unit,
    onLoadAll: () -> Unit,
) {
    val c = LocalRelayColors.current
    val remaining = (totalCount - loadedCount).coerceAtLeast(0)
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = c.card,
        border = BorderStroke(1.dp, c.cardBorder),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Text(
                text = if (loading) {
                    "正在加载更多历史记录…"
                } else {
                    "已加载 $loadedCount / $totalCount 条（还有 $remaining 条历史）"
                },
                fontSize = 12.5.sp,
                color = c.textMuted,
                style = TextStyle(fontFeatureSettings = "tnum"),
            )
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    onClick = onLoadMore,
                    enabled = !loading,
                    shape = RoundedCornerShape(10.dp),
                    color = c.surfaceSubtle,
                    border = BorderStroke(1.dp, c.cardBorder),
                ) {
                    Text(
                        text = if (loading) "加载中…" else "加载更多 (+200)",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (loading) c.textSubtle else c.textMain,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    )
                }
                Surface(
                    onClick = onLoadAll,
                    enabled = !loading,
                    shape = RoundedCornerShape(10.dp),
                    color = c.card,
                    border = BorderStroke(1.dp, c.cardBorder),
                ) {
                    Text(
                        text = "加载全部",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (loading) c.textSubtle else c.textSecondary,
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                    )
                }
            }
        }
    }
}

@Composable
private fun FloatingDownloadDock(
    tasks: List<DownloadTaskState>,
    messages: List<RelayMessage>,
    selectBarOpen: Boolean,
    onPause: (String) -> Unit,
    onResume: (RelayMessage) -> Unit,
    onCancel: (String) -> Unit,
    onDismiss: (String) -> Unit,
    onOpen: (com.cftextrelay.app.data.SavedMediaResult) -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    var collapsed by remember { mutableStateOf(false) }
    val activeCount = tasks.count { it.status == DownloadStatus.DOWNLOADING }
    val bottomExtra = if (selectBarOpen) 72.dp else 0.dp

    Surface(
        modifier = modifier
            .navigationBarsPadding()
            .padding(start = 12.dp, end = 12.dp, bottom = 12.dp + bottomExtra)
            .fillMaxWidth(),
        shape = RoundedCornerShape(16.dp),
        color = c.chromeBg,
        border = BorderStroke(1.dp, c.cardBorder),
        shadowElevation = 10.dp,
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Download,
                        contentDescription = null,
                        tint = c.accent,
                        modifier = Modifier.size(15.dp),
                    )
                    Text(
                        text = if (activeCount > 0) "下载中 ($activeCount/${tasks.size})" else "下载任务 (${tasks.size})",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = c.textMain,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
                Text(
                    text = if (collapsed) "展开" else "收起",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = c.textMuted,
                    modifier = Modifier
                        .clip(RoundedCornerShape(6.dp))
                        .clickable { collapsed = !collapsed }
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                )
            }

            if (!collapsed) {
                Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    tasks.take(3).forEach { task ->
                        val barColor = when (task.status) {
                            DownloadStatus.PAUSED -> c.warning
                            DownloadStatus.COMPLETED -> c.success
                            DownloadStatus.FAILED -> c.danger
                            DownloadStatus.DOWNLOADING -> c.accent
                        }
                        val bytesText = if (task.totalBytes > 0L) {
                            "${FileClassifier.formatBytes(task.loadedBytes)} / ${FileClassifier.formatBytes(task.totalBytes)}"
                        } else {
                            FileClassifier.formatBytes(task.loadedBytes)
                        }
                        val metaLine = when (task.status) {
                            DownloadStatus.DOWNLOADING -> buildList {
                                add(bytesText)
                                if (task.speedBytesPerSec > 0L) add(FileClassifier.formatSpeed(task.speedBytesPerSec))
                                if (task.etaSeconds > 0L) add(FileClassifier.formatEta(task.etaSeconds))
                            }.joinToString(" · ")
                            DownloadStatus.PAUSED -> "已暂停 · $bytesText"
                            DownloadStatus.COMPLETED -> "已完成 · $bytesText"
                            DownloadStatus.FAILED -> task.errorMsg ?: "连接中断，可点继续续传"
                        }

                        Surface(
                            shape = RoundedCornerShape(11.dp),
                            color = c.card,
                            border = BorderStroke(1.dp, c.cardBorder),
                        ) {
                            Column(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalArrangement = Arrangement.spacedBy(5.dp),
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = task.fileName,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Medium,
                                        color = c.textMain,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        modifier = Modifier.weight(1f),
                                    )
                                    Text(
                                        text = if (task.totalBytes > 0L || task.status == DownloadStatus.COMPLETED) {
                                            "${if (task.status == DownloadStatus.COMPLETED) 100 else task.pct}%"
                                        } else {
                                            FileClassifier.formatBytes(task.loadedBytes)
                                        },
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = barColor,
                                        style = TextStyle(fontFeatureSettings = "tnum"),
                                    )
                                }
                                LinearProgressIndicator(
                                    progress = {
                                        if (task.status == DownloadStatus.COMPLETED) 1f else (task.pct.coerceIn(0, 100) / 100f)
                                    },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(4.dp)
                                        .clip(RoundedCornerShape(99.dp)),
                                    color = barColor,
                                    trackColor = c.surfaceSubtle,
                                )
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text(
                                        text = metaLine,
                                        fontSize = 10.5.sp,
                                        color = if (task.status == DownloadStatus.FAILED) c.danger else c.textSubtle,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                        style = TextStyle(fontFeatureSettings = "tnum"),
                                        modifier = Modifier.weight(1f),
                                    )
                                    when (task.status) {
                                        DownloadStatus.DOWNLOADING -> {
                                            DockMiniBtn(icon = Icons.Outlined.Pause, desc = "暂停", onClick = { onPause(task.msgId) })
                                            DockMiniBtn(icon = Icons.Outlined.Close, desc = "取消", danger = true, onClick = { onCancel(task.msgId) })
                                        }
                                        DownloadStatus.PAUSED, DownloadStatus.FAILED -> {
                                            val targetMsg = messages.find { it.id == task.msgId }
                                            if (targetMsg != null) {
                                                DockMiniBtn(icon = Icons.Outlined.PlayArrow, desc = "继续", accent = true, onClick = { onResume(targetMsg) })
                                            }
                                            DockMiniBtn(icon = Icons.Outlined.Close, desc = "取消", danger = true, onClick = { onCancel(task.msgId) })
                                        }
                                        DownloadStatus.COMPLETED -> {
                                            task.savedFile?.let { saved ->
                                                DockMiniBtn(icon = Icons.AutoMirrored.Outlined.OpenInNew, desc = "打开", accent = true, onClick = { onOpen(saved) })
                                            }
                                            DockMiniBtn(icon = Icons.Outlined.Close, desc = "关闭", onClick = { onDismiss(task.msgId) })
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DockMiniBtn(
    icon: ImageVector,
    desc: String,
    accent: Boolean = false,
    danger: Boolean = false,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    val bg = when {
        danger -> c.dangerSoft
        accent -> c.accentSoft
        else -> c.surfaceSubtle
    }
    val border = when {
        danger -> c.dangerBorder
        accent -> c.accentBorder
        else -> c.cardBorder
    }
    val tint = when {
        danger -> c.danger
        accent -> c.accent
        else -> c.textSecondary
    }
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(7.dp),
        color = bg,
        border = BorderStroke(1.dp, border),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = desc,
            tint = tint,
            modifier = Modifier.padding(4.dp).size(14.dp),
        )
    }
}
