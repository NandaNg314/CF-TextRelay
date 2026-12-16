package com.cftextrelay.app.ui.components

import android.content.Intent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Casino
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Lock
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.SelectAll
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.Shield
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.cftextrelay.app.data.model.MessageKind
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.model.SessionInfo
import com.cftextrelay.app.data.model.ShareRecord
import com.cftextrelay.app.data.util.FileClassifier
import com.cftextrelay.app.ui.GeneratedShareBanner
import com.cftextrelay.app.ui.theme.LocalRelayColors

// ===== Full-Screen Pinch-to-Zoom Image Lightbox =====

@Composable
fun ImageLightboxOverlay(
    msg: RelayMessage,
    imageUrl: String,
    onClose: () -> Unit,
    onSave: () -> Unit,
    onShareSystem: () -> Unit,
    onExternalShare: () -> Unit,
) {
    var scale by remember(msg.id) { mutableFloatStateOf(1f) }
    var offset by remember(msg.id) { mutableStateOf(Offset.Zero) }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black.copy(alpha = 0.94f)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .pointerInput(msg.id) {
                    detectTransformGestures { _, pan, zoom, _ ->
                        val nextScale = (scale * zoom).coerceIn(1f, 5f)
                        scale = nextScale
                        offset = if (nextScale > 1.01f) {
                            offset + pan
                        } else {
                            Offset.Zero
                        }
                    }
                }
                .pointerInput(msg.id) {
                    detectTapGestures(
                        onDoubleTap = {
                            if (scale > 1.2f) {
                                scale = 1f
                                offset = Offset.Zero
                            } else {
                                scale = 2.5f
                            }
                        },
                        onTap = { if (scale <= 1.05f) onClose() },
                    )
                },
            contentAlignment = Alignment.Center,
        ) {
            AsyncImage(
                model = imageUrl,
                contentDescription = msg.fileName ?: "原图预览",
                contentScale = ContentScale.Fit,
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer(
                        scaleX = scale,
                        scaleY = scale,
                        translationX = offset.x,
                        translationY = offset.y,
                    ),
            )
        }

        // Top Bar
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .statusBarsPadding()
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 12.dp)) {
                Text(
                    text = msg.fileName ?: "图片预览",
                    color = Color.White,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (msg.fileSize > 0L) {
                    Text(
                        text = FileClassifier.formatBytes(msg.fileSize),
                        color = Color.White.copy(alpha = 0.7f),
                        fontSize = 11.5.sp,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
            }
            Surface(
                onClick = onClose,
                shape = CircleShape,
                color = Color.White.copy(alpha = 0.16f),
                modifier = Modifier.size(36.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(Icons.Outlined.Close, "关闭预览", tint = Color.White, modifier = Modifier.size(18.dp))
                }
            }
        }

        // Bottom Actions
        Row(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .navigationBarsPadding()
                .padding(bottom = 18.dp, start = 16.dp, end = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            LightboxPillBtn(icon = Icons.Outlined.Download, label = "保存相册", onClick = onSave)
            LightboxPillBtn(icon = Icons.Outlined.Share, label = "系统分享", onClick = onShareSystem)
            LightboxPillBtn(icon = Icons.Outlined.Link, label = "生成外链", onClick = {
                onClose()
                onExternalShare()
            })
        }
    }
}

@Composable
private fun LightboxPillBtn(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit,
) {
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(999.dp),
        color = Color.White.copy(alpha = 0.16f),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f)),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 14.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Icon(icon, label, tint = Color.White, modifier = Modifier.size(15.dp))
            Text(label, color = Color.White, fontSize = 12.5.sp, fontWeight = FontWeight.Medium)
        }
    }
}

// ===== Single-Item External Share Sheet =====

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun ShareCreateSheet(
    msg: RelayMessage,
    shareDomain: String,
    busy: Boolean,
    generatedBanner: GeneratedShareBanner?,
    onDismiss: () -> Unit,
    onCreate: (expiresIn: String, maxDownloads: Int, encoding: String, passcode: String, title: String) -> Unit,
    onCopyText: (String, String) -> Unit,
    onRevokeShare: (String) -> Unit,
) {
    val c = LocalRelayColors.current
    val context = LocalContext.current
    val isPlainText = msg.kind == MessageKind.TEXT

    var expiresIn by remember(msg.id) { mutableStateOf("24h") }
    var maxDownloads by remember(msg.id) { mutableIntStateOf(0) }
    var encoding by remember(msg.id) { mutableStateOf("utf8-bom") }
    var passcode by remember(msg.id) { mutableStateOf("") }
    var title by remember(msg.id) { mutableStateOf("") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = c.card,
        contentColor = c.textMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 26.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Outlined.Link, null, tint = c.accent, modifier = Modifier.size(20.dp))
                Text("生成安全外链分享", fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = c.textMain)
            }
            Text(
                text = "通过独立只读域 ${shareDomain.ifBlank { "当前服务器域名" }} 分发 128-bit 随机外链，不暴露后台地址与其他记录。",
                fontSize = 12.5.sp,
                color = c.textMuted,
                lineHeight = 18.sp,
            )

            // Existing shares for this record
            if (msg.shares.isNotEmpty()) {
                Text("当前生效的外链", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    msg.shares.forEach { sh ->
                        ShareListRow(
                            share = sh,
                            showTargetMeta = false,
                            onCopy = { onCopyText(sh.url, "外链已复制") },
                            onRevoke = { onRevokeShare(sh.token) },
                        )
                    }
                }
            }

            // Newly created result banner
            if (generatedBanner != null) {
                Surface(
                    shape = RoundedCornerShape(12.dp),
                    color = c.accentSoft,
                    border = BorderStroke(1.dp, c.accentBorder),
                ) {
                    Column(
                        modifier = Modifier.fillMaxWidth().padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Text("链接已生成并复制", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.accent)
                        Text(
                            text = if (generatedBanner.passcode.isNotBlank()) {
                                "${generatedBanner.url}\n提取码：${generatedBanner.passcode}"
                            } else {
                                generatedBanner.url
                            },
                            fontSize = 12.5.sp,
                            color = c.textMain,
                        )
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            SmallNeutralBtn(
                                icon = Icons.Outlined.ContentCopy,
                                label = "再复制",
                                onClick = { onCopyText(generatedBanner.copyPayload, "已复制分享信息") },
                            )
                            SmallNeutralBtn(
                                icon = Icons.Outlined.Share,
                                label = "发给好友",
                                onClick = {
                                    val send = Intent(Intent.ACTION_SEND).apply {
                                        type = "text/plain"
                                        putExtra(Intent.EXTRA_TEXT, generatedBanner.copyPayload)
                                    }
                                    context.startActivity(Intent.createChooser(send, "发送安全外链"))
                                },
                            )
                        }
                    }
                }
            }

            // Expiry chips
            Text("有效期", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("1h" to "1 小时", "24h" to "24 小时", "7d" to "7 天", "30d" to "30 天", "never" to "长期").forEach { (k, label) ->
                    OptionChip(label = label, selected = expiresIn == k, onClick = { expiresIn = k })
                }
            }

            // Max downloads chips
            Text("下载次数限制", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf(0 to "不限", 1 to "阅后即焚 (1次)", 3 to "3 次", 10 to "10 次").forEach { (cnt, label) ->
                    OptionChip(label = label, selected = maxDownloads == cnt, onClick = { maxDownloads = cnt })
                }
            }

            // Optional passcode + random generator
            Text("访问提取码（留空则免密）", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = passcode,
                    onValueChange = { if (it.length <= 32) passcode = it },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    placeholder = { Text("可选 2~32 位提取码", fontSize = 13.sp, color = c.textSubtle) },
                    shape = RoundedCornerShape(10.dp),
                    colors = relayFieldColors(),
                )
                OutlinedButton(
                    onClick = { passcode = FileClassifier.generatePasscode(6) },
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 14.dp),
                ) {
                    Icon(Icons.Outlined.Casino, null, tint = c.textSecondary, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("随机", fontSize = 12.5.sp, color = c.textMain)
                }
            }

            // Plain text .txt export encoding & custom filename
            if (isPlainText) {
                Text("纯文本 .txt 导出编码", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    OptionChip(
                        label = "UTF-8 BOM + CRLF（通用推荐）",
                        selected = encoding == "utf8-bom",
                        onClick = { encoding = "utf8-bom" },
                    )
                    OptionChip(
                        label = "纯 UTF-8 + LF（代码）",
                        selected = encoding == "utf8",
                        onClick = { encoding = "utf8" },
                    )
                }
                OutlinedTextField(
                    value = title,
                    onValueChange = { if (it.length <= 96) title = it },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    placeholder = { Text("自定义下载文件名（可选，默认自动取首行 .txt）", fontSize = 13.sp, color = c.textSubtle) },
                    shape = RoundedCornerShape(10.dp),
                    colors = relayFieldColors(),
                )
            }

            Spacer(Modifier.height(4.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    modifier = Modifier.weight(1f).height(44.dp),
                    shape = RoundedCornerShape(11.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                ) {
                    Text("关闭", color = c.textMain, fontSize = 14.sp)
                }
                Button(
                    onClick = { onCreate(expiresIn, maxDownloads, encoding, passcode, title) },
                    enabled = !busy,
                    modifier = Modifier.weight(1.5f).height(44.dp),
                    shape = RoundedCornerShape(11.dp),
                    colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                ) {
                    if (busy) {
                        CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp, color = Color.White)
                    } else {
                        Text("生成分享链接", fontSize = 14.sp, fontWeight = FontWeight.Medium)
                    }
                }
            }
        }
    }
}

// ===== Global Share Index Manager Sheet =====

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlobalSharesSheet(
    shareDomain: String,
    loading: Boolean,
    shares: List<ShareRecord>,
    onDismiss: () -> Unit,
    onCopyUrl: (String) -> Unit,
    onRevokeSingle: (String) -> Unit,
    onRevokeAll: () -> Unit,
) {
    val c = LocalRelayColors.current
    var showConfirmAll by remember { mutableStateOf(false) }

    if (showConfirmAll) {
        AlertDialog(
            onDismissRequest = { showConfirmAll = false },
            containerColor = c.card,
            titleContentColor = c.textMain,
            textContentColor = c.textSecondary,
            title = { Text("撤销全部外链分享", fontWeight = FontWeight.SemiBold) },
            text = { Text("所有已发出的 ${shareDomain.ifBlank { "外链" }} 链接将立即失效（不会删除你的原始记录），确认继续吗？") },
            confirmButton = {
                TextButton(onClick = {
                    showConfirmAll = false
                    onRevokeAll()
                }) {
                    Text("全部撤销", color = c.danger, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showConfirmAll = false }) {
                    Text("取消", color = c.textMuted)
                }
            },
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = c.card,
        contentColor = c.textMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 26.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Outlined.Link, null, tint = c.accent, modifier = Modifier.size(20.dp))
                Text("外链分享索引管理", fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = c.textMain)
            }
            Text(
                text = "全部对外只读链接均走 ${shareDomain.ifBlank { "当前服务器域名" }}，可一键复制或即时吊销。",
                fontSize = 12.5.sp,
                color = c.textMuted,
            )

            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 100.dp, max = 360.dp)
                    .verticalScroll(rememberScrollState()),
            ) {
                when {
                    loading -> {
                        Box(modifier = Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp, color = c.accent)
                        }
                    }
                    shares.isEmpty() -> {
                        Box(modifier = Modifier.fillMaxWidth().padding(28.dp), contentAlignment = Alignment.Center) {
                            Text("当前没有生效的外链分享", fontSize = 13.sp, color = c.textSubtle)
                        }
                    }
                    else -> {
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            shares.forEach { sh ->
                                ShareListRow(
                                    share = sh,
                                    showTargetMeta = true,
                                    onCopy = { onCopyUrl(sh.url) },
                                    onRevoke = { onRevokeSingle(sh.token) },
                                )
                            }
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                if (shares.isNotEmpty()) {
                    OutlinedButton(
                        onClick = { showConfirmAll = true },
                        shape = RoundedCornerShape(10.dp),
                        border = BorderStroke(1.dp, c.dangerBorder),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = c.danger),
                    ) {
                        Text("全部撤销", fontSize = 13.sp, fontWeight = FontWeight.Medium)
                    }
                } else {
                    Spacer(Modifier.width(1.dp))
                }
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                ) {
                    Text("关闭", color = c.textMain, fontSize = 13.sp)
                }
            }
        }
    }
}

@Composable
private fun ShareListRow(
    share: ShareRecord,
    showTargetMeta: Boolean,
    onCopy: () -> Unit,
    onRevoke: () -> Unit,
) {
    val c = LocalRelayColors.current
    val titleText = share.title?.takeIf { it.isNotBlank() }
        ?: share.msgFileName?.takeIf { it.isNotBlank() }
        ?: share.msgPreview?.takeIf { it.isNotBlank() }
        ?: share.token.take(12)
    val dlMeta = if (share.maxDownloads > 0) "${share.downloadCount}/${share.maxDownloads} 次" else "已下 ${share.downloadCount} 次"
    val lockMeta = if (share.hasPasscode != 0) " · 需提取码" else ""

    Surface(
        shape = RoundedCornerShape(11.dp),
        color = c.surfaceSubtle,
        border = BorderStroke(1.dp, c.cardBorder),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth().padding(horizontal = 11.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = if (showTargetMeta) titleText else share.url.removePrefix("https://"),
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = c.textMain,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = "${FileClassifier.formatShareRemaining(share.expiresAt)} · $dlMeta$lockMeta",
                    fontSize = 11.sp,
                    color = c.textSubtle,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }
            IconButton(onClick = onCopy, modifier = Modifier.size(30.dp)) {
                Icon(Icons.Outlined.ContentCopy, "复制外链", tint = c.textSecondary, modifier = Modifier.size(16.dp))
            }
            IconButton(onClick = onRevoke, modifier = Modifier.size(30.dp)) {
                Icon(Icons.Outlined.DeleteOutline, "撤销外链", tint = c.danger, modifier = Modifier.size(17.dp))
            }
        }
    }
}

// ===== Time-Range Cleanup Sheet =====

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TimeDeleteSheet(
    busy: Boolean,
    onDismiss: () -> Unit,
    onSelectRange: (String) -> Unit,
) {
    val c = LocalRelayColors.current
    var pendingRange by remember { mutableStateOf<Pair<String, String>?>(null) }

    pendingRange?.let { (range, label) ->
        AlertDialog(
            onDismissRequest = { pendingRange = null },
            containerColor = c.card,
            titleContentColor = c.textMain,
            textContentColor = c.textSecondary,
            title = { Text("确认清理$label", fontWeight = FontWeight.SemiBold) },
            text = { Text("将彻底删除该时段内的未置顶且未收藏记录、关联 R2 文件及外链（已置顶和已收藏的记录将自动保留），此操作不可撤销。") },
            confirmButton = {
                TextButton(onClick = {
                    val r = range
                    pendingRange = null
                    onSelectRange(r)
                }) {
                    Text("确认清理", color = c.danger, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { pendingRange = null }) {
                    Text("取消", color = c.textMuted)
                }
            },
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = c.card,
        contentColor = c.textMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 20.dp)
                .padding(bottom = 26.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Outlined.Schedule, null, tint = c.danger, modifier = Modifier.size(20.dp))
                Text("按时段批量清理", fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = c.textMain)
            }
            Text(
                text = "清理指定时段内的未置顶且未收藏记录及关联 R2 图片/文件（已置顶和已收藏的常用记录自动保留）。",
                fontSize = 12.5.sp,
                color = c.textMuted,
            )

            val options = listOf(
                Triple("1h", "清理最近 1 小时内记录", "1 小时"),
                Triple("1d", "清理最近 24 小时内记录", "1 天"),
                Triple("1w", "清理最近 7 天内记录", "1 周"),
                Triple("1y", "清理最近 1 年内记录", "1 年"),
                Triple("all", "清空全部未置顶且未收藏记录", "清空"),
            )
            options.forEach { (key, title, badge) ->
                val isAll = key == "all"
                Surface(
                    onClick = { if (!busy) pendingRange = key to badge },
                    shape = RoundedCornerShape(12.dp),
                    color = if (isAll) c.dangerSoft else c.surfaceSubtle,
                    border = BorderStroke(1.dp, if (isAll) c.dangerBorder else c.cardBorder),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 12.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(
                            text = title,
                            fontSize = 13.5.sp,
                            fontWeight = if (isAll) FontWeight.SemiBold else FontWeight.Medium,
                            color = if (isAll) c.danger else c.textMain,
                        )
                        Box(
                            modifier = Modifier
                                .background(c.dangerSoft, RoundedCornerShape(6.dp))
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            Text(badge, fontSize = 11.5.sp, fontWeight = FontWeight.Medium, color = c.danger)
                        }
                    }
                }
            }

            OutlinedButton(
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth().height(42.dp),
                shape = RoundedCornerShape(11.dp),
                border = BorderStroke(1.dp, c.cardBorder),
            ) {
                Text("取消", color = c.textMain)
            }
        }
    }
}

// ===== Security Center & Device Sessions Sheet (Auth v2) =====

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SecurityCenterSheet(
    loading: Boolean,
    sessions: List<SessionInfo>,
    passwordHashed: Boolean,
    passwordChangeBusy: Boolean,
    onDismiss: () -> Unit,
    onRevokeSession: (String) -> Unit,
    onRevokeOthers: () -> Unit,
    onChangePassword: (cur: String, next: String, confirm: String, revokeOthers: Boolean, onOk: () -> Unit) -> Unit,
    onLogoutNow: () -> Unit,
) {
    val c = LocalRelayColors.current
    var curPw by remember { mutableStateOf("") }
    var newPw by remember { mutableStateOf("") }
    var confirmPw by remember { mutableStateOf("") }
    var revokeOthersCheck by remember { mutableStateOf(true) }
    var showRevokeOthersConfirm by remember { mutableStateOf(false) }

    if (showRevokeOthersConfirm) {
        AlertDialog(
            onDismissRequest = { showRevokeOthersConfirm = false },
            containerColor = c.card,
            titleContentColor = c.textMain,
            textContentColor = c.textSecondary,
            title = { Text("下线其他全部设备", fontWeight = FontWeight.SemiBold) },
            text = { Text("除本设备外，其他所有 Web、安卓与 CLI 会话将立即失效。") },
            confirmButton = {
                TextButton(onClick = {
                    showRevokeOthersConfirm = false
                    onRevokeOthers()
                }) {
                    Text("全部下线", color = c.danger, fontWeight = FontWeight.SemiBold)
                }
            },
            dismissButton = {
                TextButton(onClick = { showRevokeOthersConfirm = false }) {
                    Text("取消", color = c.textMuted)
                }
            },
        )
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = c.card,
        contentColor = c.textMain,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Outlined.Shield, null, tint = c.accent, modifier = Modifier.size(20.dp))
                Text("安全中心与设备会话", fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = c.textMain)
            }

            // Status Banner
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = c.surfaceSubtle,
                border = BorderStroke(1.dp, c.cardBorder),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(c.success))
                        Text("Keystore AES-256 会话", fontSize = 12.sp, color = c.textSecondary)
                    }
                    Box(
                        modifier = Modifier
                            .background(if (passwordHashed) c.accentSoft else c.warning.copy(alpha = 0.14f), RoundedCornerShape(99.dp))
                            .padding(horizontal = 8.dp, vertical = 3.dp),
                    ) {
                        Text(
                            text = if (passwordHashed) "PBKDF2 加密保护" else "建议修改升级密码",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            color = if (passwordHashed) c.accent else c.warning,
                        )
                    }
                }
            }

            // Active Sessions List
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("已登录设备（Web / Android / CLI）", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
                val othersCount = sessions.count { !it.isCurrent }
                if (othersCount > 0) {
                    Text(
                        text = "下线其他 ($othersCount)",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = c.danger,
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .clickable { showRevokeOthersConfirm = true }
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    )
                }
            }

            if (loading) {
                Box(modifier = Modifier.fillMaxWidth().padding(16.dp), contentAlignment = Alignment.Center) {
                    CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp, color = c.accent)
                }
            } else {
                Column(verticalArrangement = Arrangement.spacedBy(7.dp)) {
                    sessions.forEach { s ->
                        val clientLabel = when (s.clientType) {
                            "android" -> "Android"
                            "cli" -> "CLI"
                            else -> "Web"
                        }
                        Surface(
                            shape = RoundedCornerShape(11.dp),
                            color = c.surfaceSubtle,
                            border = BorderStroke(1.dp, c.cardBorder),
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 11.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                    ) {
                                        Text(
                                            text = s.deviceName,
                                            fontSize = 13.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = c.textMain,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f, fill = false),
                                        )
                                        if (s.isCurrent) {
                                            Box(
                                                modifier = Modifier
                                                    .background(c.accentSoft, RoundedCornerShape(99.dp))
                                                    .padding(horizontal = 6.dp, vertical = 1.dp),
                                            ) {
                                                Text("当前设备", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = c.accent)
                                            }
                                        }
                                    }
                                    Text(
                                        text = "$clientLabel · ${s.ipHint ?: "-"} · ${FileClassifier.formatRelativeTime(s.lastSeenAt)}",
                                        fontSize = 11.sp,
                                        color = c.textSubtle,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                }
                                if (!s.isCurrent) {
                                    Surface(
                                        onClick = { onRevokeSession(s.id) },
                                        shape = RoundedCornerShape(8.dp),
                                        color = c.dangerSoft,
                                        border = BorderStroke(1.dp, c.dangerBorder),
                                    ) {
                                        Text(
                                            text = "下线",
                                            fontSize = 11.5.sp,
                                            fontWeight = FontWeight.Medium,
                                            color = c.danger,
                                            modifier = Modifier.padding(horizontal = 9.dp, vertical = 4.dp),
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Password Upgrade / Change Form
            Text("修改访问密码 (PBKDF2-SHA256)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
            Surface(
                shape = RoundedCornerShape(12.dp),
                color = c.surfaceSubtle,
                border = BorderStroke(1.dp, c.cardBorder),
            ) {
                Column(
                    modifier = Modifier.fillMaxWidth().padding(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = curPw,
                        onValueChange = { curPw = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        placeholder = { Text("当前访问密码", fontSize = 13.sp, color = c.textSubtle) },
                        shape = RoundedCornerShape(10.dp),
                        colors = relayFieldColors(),
                    )
                    OutlinedTextField(
                        value = newPw,
                        onValueChange = { newPw = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        placeholder = { Text("新密码（至少 8 位）", fontSize = 13.sp, color = c.textSubtle) },
                        shape = RoundedCornerShape(10.dp),
                        colors = relayFieldColors(),
                    )
                    OutlinedTextField(
                        value = confirmPw,
                        onValueChange = { confirmPw = it },
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true,
                        visualTransformation = PasswordVisualTransformation(),
                        placeholder = { Text("再次确认新密码", fontSize = 13.sp, color = c.textSubtle) },
                        shape = RoundedCornerShape(10.dp),
                        colors = relayFieldColors(),
                    )
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        modifier = Modifier.clickable { revokeOthersCheck = !revokeOthersCheck },
                    ) {
                        Checkbox(
                            checked = revokeOthersCheck,
                            onCheckedChange = { revokeOthersCheck = it },
                            colors = CheckboxDefaults.colors(checkedColor = c.accent),
                        )
                        Text("修改后强制下线其他所有设备", fontSize = 12.5.sp, color = c.textSecondary)
                    }
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        Button(
                            onClick = {
                                onChangePassword(curPw, newPw, confirmPw, revokeOthersCheck) {
                                    curPw = ""
                                    newPw = ""
                                    confirmPw = ""
                                }
                            },
                            enabled = !passwordChangeBusy,
                            shape = RoundedCornerShape(10.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        ) {
                            Text(if (passwordChangeBusy) "保存中..." else "保存新密码", fontSize = 13.sp)
                        }
                    }
                }
            }

            Spacer(Modifier.height(2.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                OutlinedButton(
                    onClick = onLogoutNow,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.dangerBorder),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = c.danger),
                ) {
                    Icon(Icons.Outlined.Lock, null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("锁定退出本设备", fontSize = 13.sp, fontWeight = FontWeight.Medium)
                }
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                ) {
                    Text("关闭", color = c.textMain, fontSize = 13.sp)
                }
            }
        }
    }
}

@Composable
private fun OptionChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(9.dp),
        color = if (selected) c.accentSoft else c.surfaceSubtle,
        border = BorderStroke(1.dp, if (selected) c.accentBorder else c.cardBorder),
    ) {
        Text(
            text = label,
            fontSize = 12.sp,
            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
            color = if (selected) c.accent else c.textMain,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
        )
    }
}

@Composable
private fun SmallNeutralBtn(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = c.card,
        border = BorderStroke(1.dp, c.cardBorder),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(icon, label, tint = c.textSecondary, modifier = Modifier.size(14.dp))
            Text(label, fontSize = 12.sp, fontWeight = FontWeight.Medium, color = c.textMain)
        }
    }
}

@Composable
private fun relayFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = LocalRelayColors.current.accent,
    unfocusedBorderColor = LocalRelayColors.current.cardBorder,
    focusedContainerColor = LocalRelayColors.current.card,
    unfocusedContainerColor = LocalRelayColors.current.card,
    focusedTextColor = LocalRelayColors.current.textMain,
    unfocusedTextColor = LocalRelayColors.current.textMain,
)

// ===== 自选部分复制底部面板（自由划选 / 按行点选 / 分词点选）=====

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun PartialCopySheet(
    text: String,
    onDismiss: () -> Unit,
    onCopySelected: (selectedText: String, toastMsg: String) -> Unit,
) {
    val c = LocalRelayColors.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isCode = remember(text) { FileClassifier.looksLikeCode(text) }
    val lines = remember(text) { FileClassifier.splitLinesForPartialCopy(text) }
    val tokens = remember(text) { FileClassifier.tokenizeForPartialCopy(text) }

    // 0 = 自由划选, 1 = 按行点选, 2 = 分词点选
    var mode by remember(text) { mutableIntStateOf(0) }
    var textFieldValue by remember(text) { mutableStateOf(TextFieldValue(text = text)) }
    var selectedLineIndices by remember(text) { mutableStateOf(setOf<Int>()) }
    var selectedTokenIndices by remember(text) { mutableStateOf(setOf<Int>()) }

    // 计算当前选中的部分文本
    val selectedText = remember(mode, textFieldValue.selection, selectedLineIndices, selectedTokenIndices, text, lines, tokens) {
        when (mode) {
            0 -> {
                val sel = textFieldValue.selection
                if (sel.collapsed) "" else text.substring(sel.min.coerceIn(0, text.length), sel.max.coerceIn(0, text.length))
            }
            1 -> selectedLineIndices.sorted().mapNotNull { lines.getOrNull(it) }.joinToString("\n")
            else -> FileClassifier.joinSelectedTokens(tokens, selectedTokenIndices)
        }
    }

    val primaryButtonLabel = remember(mode, selectedText, selectedLineIndices.size, selectedTokenIndices.size) {
        when {
            selectedText.isEmpty() -> when (mode) {
                0 -> "请长按拖选所需文字"
                1 -> "请点选需要的行"
                else -> "请点选需要的词块"
            }
            mode == 1 -> "复制已选 ${selectedLineIndices.size} 行 (${selectedText.length} 字)"
            mode == 2 -> "复制已选 ${selectedTokenIndices.size} 项 (${selectedText.length} 字)"
            else -> "复制已选 (${selectedText.length} 字)"
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = c.card,
        contentColor = c.textMain,
        shape = RoundedCornerShape(topStart = 22.dp, topEnd = 22.dp),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 18.dp)
                .padding(bottom = 18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Icon(Icons.Outlined.SelectAll, null, tint = c.accent, modifier = Modifier.size(18.dp))
                    Text(
                        text = "部分复制",
                        fontSize = 16.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = c.textMain,
                    )
                    Text(
                        text = "共 ${text.length} 字",
                        fontSize = 12.sp,
                        color = c.textSubtle,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
                IconButton(onClick = onDismiss, modifier = Modifier.size(30.dp)) {
                    Icon(Icons.Outlined.Close, "关闭", tint = c.textMuted, modifier = Modifier.size(18.dp))
                }
            }

            // Apple HIG 三档内凹分段控制器
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(12.dp))
                    .background(c.surfaceSubtle)
                    .padding(3.dp),
                horizontalArrangement = Arrangement.spacedBy(3.dp),
            ) {
                val tabs = listOf(
                    0 to "自由划选",
                    1 to "按行 (${lines.size})",
                    2 to "分词 (${tokens.size})",
                )
                tabs.forEach { (idx, label) ->
                    val active = mode == idx
                    Surface(
                        onClick = { mode = idx },
                        shape = RoundedCornerShape(9.dp),
                        color = if (active) c.card else Color.Transparent,
                        shadowElevation = if (active && !c.isDark) 1.dp else 0.dp,
                        border = if (active) BorderStroke(1.dp, c.cardBorder) else null,
                        modifier = Modifier.weight(1f),
                    ) {
                        Box(
                            modifier = Modifier.padding(vertical = 7.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.5.sp,
                                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                                color = if (active) c.textMain else c.textMuted,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                style = TextStyle(fontFeatureSettings = "tnum"),
                            )
                        }
                    }
                }
            }

            // 提示引导
            Text(
                text = when (mode) {
                    0 -> "长按任意文字拖动手柄精确选择片段，可直接点下方按钮复制。"
                    1 -> "轻点单行或多行（支持隔行跳选），按原文顺序自动换行拼接。"
                    else -> "轻点需要提取的词块、网址或验证码，自动按顺序拼接。"
                },
                fontSize = 12.sp,
                color = c.textSubtle,
            )

            // 主内容区（可滚动）
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 140.dp, max = 340.dp)
                    .clip(RoundedCornerShape(14.dp))
                    .background(if (mode == 0 && isCode) c.codeBg else c.surfaceSubtle)
                    .border(1.dp, c.cardBorder, RoundedCornerShape(14.dp)),
            ) {
                when (mode) {
                    0 -> {
                        // readOnly BasicTextField：既支持原生水滴手柄选词，又可实时同步 selection 供一键复制
                        Box(
                            modifier = Modifier
                                .fillMaxWidth()
                                .verticalScroll(rememberScrollState())
                                .padding(14.dp),
                        ) {
                            BasicTextField(
                                value = textFieldValue,
                                onValueChange = { incoming ->
                                    // 只读保护：仅同步选区，忽略任何内容篡改
                                    textFieldValue = textFieldValue.copy(selection = incoming.selection)
                                },
                                readOnly = true,
                                textStyle = TextStyle(
                                    color = c.textMain,
                                    fontSize = if (isCode) 13.5.sp else 15.sp,
                                    lineHeight = if (isCode) 22.sp else 25.sp,
                                    fontFamily = if (isCode) FontFamily.Monospace else FontFamily.Default,
                                ),
                                cursorBrush = SolidColor(c.accent),
                                modifier = Modifier.fillMaxWidth(),
                            )
                        }
                    }
                    1 -> {
                        if (lines.isEmpty()) {
                            Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                                Text("没有可选的文本行", fontSize = 13.sp, color = c.textSubtle)
                            }
                        } else {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .verticalScroll(rememberScrollState())
                                    .padding(10.dp),
                                verticalArrangement = Arrangement.spacedBy(7.dp),
                            ) {
                                lines.forEachIndexed { idx, line ->
                                    val picked = idx in selectedLineIndices
                                    Surface(
                                        onClick = {
                                            selectedLineIndices = if (picked) {
                                                selectedLineIndices - idx
                                            } else {
                                                selectedLineIndices + idx
                                            }
                                        },
                                        shape = RoundedCornerShape(10.dp),
                                        color = if (picked) c.accentSoft else c.card,
                                        border = BorderStroke(
                                            if (picked) 1.25.dp else 1.dp,
                                            if (picked) c.accent else c.cardBorder,
                                        ),
                                        modifier = Modifier.fillMaxWidth(),
                                    ) {
                                        Row(
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                                            verticalAlignment = Alignment.Top,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .padding(top = 1.dp)
                                                    .size(20.dp)
                                                    .clip(CircleShape)
                                                    .background(if (picked) c.accent else c.surfaceSubtle),
                                                contentAlignment = Alignment.Center,
                                            ) {
                                                if (picked) {
                                                    Icon(Icons.Outlined.Check, null, tint = Color.White, modifier = Modifier.size(12.dp))
                                                } else {
                                                    Text(
                                                        text = "${idx + 1}",
                                                        fontSize = 10.5.sp,
                                                        fontWeight = FontWeight.Medium,
                                                        color = c.textSubtle,
                                                        style = TextStyle(fontFeatureSettings = "tnum"),
                                                    )
                                                }
                                            }
                                            Text(
                                                text = line,
                                                fontSize = if (isCode) 12.5.sp else 13.5.sp,
                                                lineHeight = 20.sp,
                                                fontFamily = if (isCode) FontFamily.Monospace else FontFamily.Default,
                                                color = c.textMain,
                                                modifier = Modifier.weight(1f),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                    else -> {
                        if (tokens.isEmpty()) {
                            Box(Modifier.fillMaxWidth().padding(24.dp), contentAlignment = Alignment.Center) {
                                Text("未能提取出可分词片段，请切回「自由划选」", fontSize = 13.sp, color = c.textSubtle)
                            }
                        } else {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .verticalScroll(rememberScrollState())
                                    .padding(12.dp),
                            ) {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                                    verticalArrangement = Arrangement.spacedBy(7.dp),
                                ) {
                                    tokens.forEachIndexed { idx, token ->
                                        val picked = idx in selectedTokenIndices
                                        Surface(
                                            onClick = {
                                                selectedTokenIndices = if (picked) {
                                                    selectedTokenIndices - idx
                                                } else {
                                                    selectedTokenIndices + idx
                                                }
                                            },
                                            shape = RoundedCornerShape(9.dp),
                                            color = if (picked) c.accent else c.card,
                                            border = BorderStroke(1.dp, if (picked) c.accent else c.cardBorder),
                                        ) {
                                            Text(
                                                text = token,
                                                fontSize = 13.sp,
                                                fontWeight = if (picked) FontWeight.Medium else FontWeight.Normal,
                                                color = if (picked) Color.White else c.textMain,
                                                maxLines = 2,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // 按行/分词模式实时预览条（让用户明确看到即将复制的拼接结果）
            if (mode != 0 && selectedText.isNotEmpty()) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(10.dp))
                        .background(c.accentSoft)
                        .border(1.dp, c.accentBorder, RoundedCornerShape(10.dp))
                        .padding(horizontal = 11.dp, vertical = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    Text("将复制内容预览", fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, color = c.accent)
                    Text(
                        text = selectedText,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp,
                        color = c.textMain,
                        maxLines = 3,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }

            // 底部统一操作栏（单主按钮 + 中性次按钮）
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedButton(
                    onClick = {
                        when (mode) {
                            0 -> textFieldValue = textFieldValue.copy(selection = TextRange.Zero)
                            1 -> selectedLineIndices = emptySet()
                            else -> selectedTokenIndices = emptySet()
                        }
                    },
                    enabled = selectedText.isNotEmpty(),
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(40.dp),
                ) {
                    Text("清空", fontSize = 13.sp, color = if (selectedText.isNotEmpty()) c.textMain else c.textSubtle)
                }

                OutlinedButton(
                    onClick = { onCopySelected(text, "已复制全文 (${text.length} 字)") },
                    shape = RoundedCornerShape(10.dp),
                    border = BorderStroke(1.dp, c.cardBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.height(40.dp),
                ) {
                    Text("全文", fontSize = 13.sp, color = c.textMain)
                }

                Button(
                    onClick = {
                        if (selectedText.isNotEmpty()) {
                            onCopySelected(selectedText, "已复制已选部分 (${selectedText.length} 字)")
                        }
                    },
                    enabled = selectedText.isNotEmpty(),
                    shape = RoundedCornerShape(10.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = c.accent,
                        contentColor = Color.White,
                        disabledContainerColor = c.surfaceSubtle,
                        disabledContentColor = c.textSubtle,
                    ),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 0.dp),
                    modifier = Modifier.weight(1f).height(40.dp),
                ) {
                    Icon(Icons.Outlined.ContentCopy, null, modifier = Modifier.size(14.5.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(
                        text = primaryButtonLabel,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}
