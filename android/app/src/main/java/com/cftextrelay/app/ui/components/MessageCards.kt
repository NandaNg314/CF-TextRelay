package com.cftextrelay.app.ui.components

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.OpenInNew
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.material.icons.outlined.SelectAll
import androidx.compose.material.icons.outlined.Share
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material.icons.rounded.Star
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.cftextrelay.app.data.model.DownloadStatus
import com.cftextrelay.app.data.model.DownloadTaskState
import com.cftextrelay.app.data.model.MessageKind
import com.cftextrelay.app.data.model.RelayMessage
import com.cftextrelay.app.data.util.FileClassifier
import com.cftextrelay.app.ui.theme.LocalRelayColors
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MessageCard(
    msg: RelayMessage,
    imageUrl: String?,
    selectMode: Boolean,
    isSelected: Boolean,
    isExpanded: Boolean,
    isDeleteArmed: Boolean,
    isDownloaded: Boolean = false,
    downloadTask: DownloadTaskState? = null,
    onToggleSelect: () -> Unit,
    onToggleExpand: () -> Unit,
    onOpenImage: () -> Unit,
    onCopyText: () -> Unit,
    onOpenPartialCopy: () -> Unit,
    onSaveOrDownload: () -> Unit,
    onOpenDownloadedFile: () -> Unit = {},
    onDownloadTxt: () -> Unit,
    onShareSystem: () -> Unit,
    onOpenExternalShare: () -> Unit,
    onTogglePin: () -> Unit,
    onToggleStar: () -> Unit = {},
    onDeleteTap: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    val context = LocalContext.current
    val kind = msg.kind
    val textBody = msg.displayTextBody
    val hasText = textBody.isNotBlank()
    val isCode = remember(textBody) { hasText && FileClassifier.looksLikeCode(textBody) }
    val urls = remember(textBody) { if (hasText) FileClassifier.extractUrls(textBody) else emptyList() }
    val isLongText = remember(textBody) { textBody.length > 320 || textBody.count { it == '\n' } >= 7 }

    val borderColor = when {
        isSelected -> c.accent
        msg.isPinned -> c.accentBorder
        else -> c.cardBorder
    }

    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(
                if (selectMode) Modifier.clickable(onClick = onToggleSelect) else Modifier
            ),
        shape = RoundedCornerShape(16.dp),
        color = c.card,
        border = BorderStroke(if (isSelected) 1.5.dp else 1.dp, borderColor),
        shadowElevation = if (c.isDark) 0.dp else 1.5.dp,
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            // Card Meta Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (selectMode) {
                    Checkbox(
                        checked = isSelected,
                        onCheckedChange = { onToggleSelect() },
                        modifier = Modifier.size(22.dp),
                        colors = CheckboxDefaults.colors(checkedColor = c.accent),
                    )
                }

                if (msg.isPinned) {
                    Box(
                        modifier = Modifier
                            .background(c.accentSoft, RoundedCornerShape(6.dp))
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                    ) {
                        Text(
                            text = "置顶",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = c.accent,
                        )
                    }
                }

                if (msg.isStarred) {
                    Box(
                        modifier = Modifier
                            .background(StarAmber.copy(alpha = if (c.isDark) 0.20f else 0.12f), RoundedCornerShape(6.dp))
                            .padding(horizontal = 5.dp, vertical = 2.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Star,
                            contentDescription = "已收藏",
                            tint = StarAmber,
                            modifier = Modifier.size(11.dp),
                        )
                    }
                }

                // Kind badge
                Row(
                    modifier = Modifier
                        .background(c.surfaceSubtle, RoundedCornerShape(6.dp))
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(3.dp),
                ) {
                    when (kind) {
                        MessageKind.IMAGE -> {
                            Icon(Icons.Outlined.Image, null, tint = c.textMuted, modifier = Modifier.size(11.dp))
                            Text(
                                text = buildString {
                                    append("图片")
                                    if (msg.fileSize > 0L) append(" · ${FileClassifier.formatBytes(msg.fileSize)}")
                                },
                                fontSize = 11.sp,
                                color = c.textMuted,
                                style = TextStyle(fontFeatureSettings = "tnum"),
                            )
                        }
                        MessageKind.FILE -> {
                            Icon(Icons.Outlined.Description, null, tint = c.textMuted, modifier = Modifier.size(11.dp))
                            Text(
                                text = "文件",
                                fontSize = 11.sp,
                                color = c.textMuted,
                            )
                        }
                        MessageKind.TEXT -> {
                            Text(
                                text = "${textBody.length} 字",
                                fontSize = 11.sp,
                                color = c.textMuted,
                                style = TextStyle(fontFeatureSettings = "tnum"),
                            )
                        }
                    }
                }

                if (msg.activeShareCount > 0) {
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(6.dp))
                            .background(c.accentSoft)
                            .clickable(enabled = !selectMode, onClick = onOpenExternalShare)
                            .padding(horizontal = 6.dp, vertical = 2.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        Icon(Icons.Outlined.Link, null, tint = c.accent, modifier = Modifier.size(11.dp))
                        Text(
                            text = "外链 ${msg.activeShareCount}",
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = c.accent,
                            style = TextStyle(fontFeatureSettings = "tnum"),
                        )
                    }
                }

                Spacer(Modifier.weight(1f))

                Text(
                    text = FileClassifier.formatRelativeTime(msg.createdAt),
                    fontSize = 11.sp,
                    color = c.textSubtle,
                    maxLines = 1,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }

            Spacer(Modifier.height(10.dp))

            // Image Preview Body
            if (kind == MessageKind.IMAGE && !imageUrl.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 120.dp, max = 280.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(c.surfaceSubtle)
                        .clickable(enabled = !selectMode, onClick = onOpenImage),
                ) {
                    AsyncImage(
                        model = imageUrl,
                        contentDescription = msg.fileName ?: "图片",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 140.dp, max = 280.dp),
                    )
                    if (downloadTask != null && !downloadTask.isTerminal) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomCenter)
                                .fillMaxWidth()
                                .background(Color.Black.copy(alpha = 0.55f))
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                        ) {
                            CardDownloadProgress(task = downloadTask, onDark = true)
                        }
                    }
                }
                if (hasText) Spacer(Modifier.height(8.dp))
            }

            // Binary File Attachment Tile
            if (kind == MessageKind.FILE) {
                val fName = msg.fileName?.takeIf { it.isNotBlank() } ?: "attachment.bin"
                val ext = FileClassifier.extractExtension(fName).ifBlank { "FILE" }.take(5).uppercase(Locale.ROOT)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(c.surfaceSubtle)
                        .border(1.dp, if (isDownloaded) c.accentBorder else c.cardBorder, RoundedCornerShape(12.dp))
                        .clickable(enabled = !selectMode, onClick = if (isDownloaded) onOpenDownloadedFile else onSaveOrDownload)
                        .padding(11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(width = 42.dp, height = 42.dp)
                            .background(c.accentSoft, RoundedCornerShape(10.dp)),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = ext,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = c.accent,
                            maxLines = 1,
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = fName,
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = c.textMain,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = buildString {
                                append(FileClassifier.formatBytes(msg.fileSize))
                                if (isDownloaded) {
                                    append(" · 已下载，点击打开")
                                } else if (!msg.mimeType.isNullOrBlank() && msg.mimeType != "application/octet-stream") {
                                    append(" · ${msg.mimeType}")
                                }
                            },
                            fontSize = 11.5.sp,
                            color = if (isDownloaded) c.accent else c.textSubtle,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            style = TextStyle(fontFeatureSettings = "tnum"),
                        )
                    }
                    if (isDownloaded) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(8.dp))
                                .background(c.accent)
                                .padding(horizontal = 9.dp, vertical = 5.dp),
                        ) {
                            Text(
                                text = "打开",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                            )
                        }
                    } else {
                        Icon(
                            imageVector = Icons.Outlined.Download,
                            contentDescription = "下载文件",
                            tint = c.accent,
                            modifier = Modifier.size(19.dp),
                        )
                    }
                }
                if (downloadTask != null && !downloadTask.isTerminal) {
                    Spacer(Modifier.height(7.dp))
                    CardDownloadProgress(task = downloadTask, onDark = false)
                }
                if (hasText) Spacer(Modifier.height(8.dp))
            }

            // Text / Code Body（非多选模式下支持原生长按划词）
            if (hasText) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .then(
                            if (isCode) {
                                Modifier
                                    .background(c.codeBg, RoundedCornerShape(10.dp))
                                    .border(1.dp, c.cardBorder, RoundedCornerShape(10.dp))
                                    .padding(10.dp)
                            } else {
                                Modifier
                            }
                        ),
                ) {
                    val renderBodyText: @Composable () -> Unit = {
                        Text(
                            text = textBody,
                            fontSize = if (isCode) 12.5.sp else 14.sp,
                            lineHeight = if (isCode) 19.sp else 21.sp,
                            fontFamily = if (isCode) FontFamily.Monospace else FontFamily.Default,
                            color = c.textMain,
                            maxLines = if (isLongText && !isExpanded) 7 else Int.MAX_VALUE,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (selectMode) {
                        renderBodyText()
                    } else {
                        SelectionContainer {
                            renderBodyText()
                        }
                    }
                }

                if (!selectMode) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        if (isLongText) {
                            Text(
                                text = if (isExpanded) "收起内容" else "展开全文",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.accent,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .clickable(onClick = onToggleExpand)
                                    .padding(vertical = 2.dp, horizontal = 4.dp),
                            )
                        }
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(6.dp))
                                .clickable(onClick = onOpenPartialCopy)
                                .padding(vertical = 2.dp, horizontal = 4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.SelectAll,
                                contentDescription = "自选部分复制",
                                tint = c.accent,
                                modifier = Modifier.size(13.dp),
                            )
                            Text(
                                text = "部分复制",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.accent,
                            )
                        }
                    }
                }

                // Extracted URL Quick Chips
                if (urls.isNotEmpty()) {
                    Spacer(Modifier.height(8.dp))
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                        verticalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        urls.forEach { link ->
                            Row(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(8.dp))
                                    .background(c.accentSoft)
                                    .border(1.dp, c.accentBorder, RoundedCornerShape(8.dp))
                                    .clickable {
                                        runCatching {
                                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(link)))
                                        }
                                    }
                                    .padding(horizontal = 8.dp, vertical = 4.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp),
                            ) {
                                Icon(
                                    imageVector = Icons.AutoMirrored.Outlined.OpenInNew,
                                    contentDescription = null,
                                    tint = c.accent,
                                    modifier = Modifier.size(11.dp),
                                )
                                Text(
                                    text = link.removePrefix("https://").removePrefix("http://"),
                                    fontSize = 11.5.sp,
                                    color = c.accent,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                        }
                    }
                }
            }

            // Card Footer Actions
            if (!selectMode) {
                Spacer(Modifier.height(10.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    when {
                        kind == MessageKind.IMAGE -> {
                            CardActionPill(
                                icon = Icons.Outlined.Download,
                                label = "保存",
                                onClick = onSaveOrDownload,
                            )
                        }
                        kind == MessageKind.FILE && !hasText -> {
                            if (isDownloaded) {
                                CardActionPill(
                                    icon = Icons.AutoMirrored.Outlined.OpenInNew,
                                    label = "打开",
                                    highlighted = true,
                                    onClick = onOpenDownloadedFile,
                                )
                            } else {
                                CardActionPill(
                                    icon = Icons.Outlined.Download,
                                    label = "下载",
                                    onClick = onSaveOrDownload,
                                )
                            }
                        }
                        else -> {
                            CardActionPill(
                                icon = Icons.Outlined.ContentCopy,
                                label = "复制",
                                onClick = onCopyText,
                            )
                        }
                    }

                    CardActionPill(
                        icon = Icons.Outlined.Link,
                        label = if (msg.activeShareCount > 0) "外链(${msg.activeShareCount})" else "外链",
                        highlighted = msg.activeShareCount > 0,
                        onClick = onOpenExternalShare,
                    )

                    if (kind == MessageKind.TEXT && hasText) {
                        CardIconBtn(
                            icon = Icons.Outlined.Download,
                            contentDescription = "保存为 TXT",
                            onClick = onDownloadTxt,
                        )
                    }

                    CardIconBtn(
                        icon = Icons.Outlined.Share,
                        contentDescription = "系统分享",
                        onClick = onShareSystem,
                    )

                    CardIconBtn(
                        icon = Icons.Outlined.PushPin,
                        contentDescription = if (msg.isPinned) "取消置顶" else "置顶",
                        highlighted = msg.isPinned,
                        onClick = onTogglePin,
                    )

                    CardIconBtn(
                        icon = if (msg.isStarred) Icons.Rounded.Star else Icons.Outlined.StarOutline,
                        contentDescription = if (msg.isStarred) "取消收藏" else "收藏",
                        highlighted = false,
                        tintOverride = if (msg.isStarred) StarAmber else null,
                        onClick = onToggleStar,
                    )

                    Spacer(Modifier.weight(1f))

                    if (isDeleteArmed) {
                        Surface(
                            onClick = onDeleteTap,
                            shape = RoundedCornerShape(8.dp),
                            color = c.danger,
                            modifier = Modifier.height(30.dp),
                        ) {
                            Box(
                                modifier = Modifier.padding(horizontal = 10.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = "确认删除",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = Color.White,
                                )
                            }
                        }
                    } else {
                        CardIconBtn(
                            icon = Icons.Outlined.DeleteOutline,
                            contentDescription = "删除",
                            tintOverride = c.textSubtle,
                            onClick = onDeleteTap,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CardActionPill(
    icon: ImageVector,
    label: String,
    highlighted: Boolean = false,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = if (highlighted) c.accentSoft else c.surfaceSubtle,
        border = BorderStroke(1.dp, if (highlighted) c.accentBorder else c.cardBorder),
        modifier = Modifier.height(30.dp),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (highlighted) c.accent else c.textSecondary,
                modifier = Modifier.size(13.5.dp),
            )
            Text(
                text = label,
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                color = if (highlighted) c.accent else c.textMain,
                maxLines = 1,
                style = TextStyle(fontFeatureSettings = "tnum"),
            )
        }
    }
}

@Composable
private fun CardIconBtn(
    icon: ImageVector,
    contentDescription: String,
    highlighted: Boolean = false,
    tintOverride: Color? = null,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        shape = RoundedCornerShape(8.dp),
        color = if (highlighted) c.accentSoft else Color.Transparent,
        modifier = Modifier.size(30.dp),
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                imageVector = icon,
                contentDescription = contentDescription,
                tint = tintOverride ?: if (highlighted) c.accent else c.textMuted,
                modifier = Modifier.size(16.dp),
            )
        }
    }
}

/** 收藏星标琥珀金（Apple HIG 单色系强调色） */
private val StarAmber = Color(0xFFF59E0B)

/**
 * 卡片内联的极简下载进度：百分比 + 细进度条 + 状态标签。
 */
@Composable
private fun CardDownloadProgress(
    task: DownloadTaskState,
    onDark: Boolean,
) {
    val c = LocalRelayColors.current
    val barColor = if (onDark) Color.White else c.accent
    val trackColor = if (onDark) Color.White.copy(alpha = 0.28f) else c.surfaceSubtle
    val labelColor = if (onDark) Color.White else c.textMuted
    val paused = task.status == DownloadStatus.PAUSED
    Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(4.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = if (paused) "已暂停 · ${task.pct}%" else "下载中 ${task.pct}%",
                fontSize = 10.5.sp,
                fontWeight = FontWeight.Medium,
                color = labelColor,
                maxLines = 1,
                style = TextStyle(fontFeatureSettings = "tnum"),
            )
            if (!paused && task.totalBytes > 0L) {
                Text(
                    text = "${FileClassifier.formatBytes(task.loadedBytes)} / ${FileClassifier.formatBytes(task.totalBytes)}",
                    fontSize = 10.5.sp,
                    color = labelColor,
                    maxLines = 1,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }
        }
        LinearProgressIndicator(
            progress = { (task.pct.coerceIn(0, 100)) / 100f },
            modifier = Modifier
                .fillMaxWidth()
                .height(2.5.dp)
                .clip(RoundedCornerShape(99.dp)),
            color = barColor,
            trackColor = trackColor,
        )
    }
}