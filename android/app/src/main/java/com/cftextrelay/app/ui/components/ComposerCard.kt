package com.cftextrelay.app.ui.components

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Send
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentPaste
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.PlayArrow
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import com.cftextrelay.app.data.model.PendingUploadItem
import com.cftextrelay.app.data.model.UploadItemStatus
import com.cftextrelay.app.data.util.FileClassifier
import com.cftextrelay.app.ui.theme.LocalRelayColors
import java.util.Locale

@Composable
fun ComposerCard(
    text: String,
    pendingQueue: List<PendingUploadItem>,
    isSubmitting: Boolean,
    submitLabel: String,
    isDragTargeted: Boolean = false,
    onTextChange: (String) -> Unit,
    onPickImages: () -> Unit,
    onPickFiles: () -> Unit,
    onPaste: () -> Unit,
    onRemovePending: (String) -> Unit,
    onClearPending: () -> Unit,
    onPauseUpload: (String) -> Unit = {},
    onResumeUpload: (String) -> Unit = {},
    onCancelUpload: (String) -> Unit = {},
    onSend: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    val pendingImages = pendingQueue.filter { it.isImage }
    val pendingFiles = pendingQueue.filterNot { it.isImage }
    val totalCount = pendingQueue.size
    val hasPausedOrResume = pendingQueue.any { it.status == UploadItemStatus.PAUSED || it.resumablePct > 0 }
    val canSend = !isSubmitting && (text.isNotBlank() || totalCount > 0)
    val effectiveSendLabel = when {
        isSubmitting -> submitLabel
        totalCount > 1 -> if (hasPausedOrResume) "续传 ($totalCount)" else "发送 ($totalCount)"
        hasPausedOrResume -> "继续上传"
        else -> "发送"
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = c.card,
        border = BorderStroke(
            width = if (isDragTargeted) 1.5.dp else 1.dp,
            color = if (isDragTargeted) c.accent else c.cardBorder,
        ),
        shadowElevation = if (c.isDark) 0.dp else 2.dp,
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            if (isDragTargeted) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 10.dp)
                        .background(c.accentSoft, RoundedCornerShape(10.dp))
                        .border(1.dp, c.accentBorder, RoundedCornerShape(10.dp))
                        .padding(vertical = 8.dp, horizontal = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = "松手即可导入（图片与文件自动分开归类）",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = c.accent,
                    )
                }
            }

            // Auto-separated multi-select pending queue
            if (totalCount > 0) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = 10.dp)
                        .background(c.surfaceSubtle, RoundedCornerShape(12.dp))
                        .border(1.dp, c.cardBorder, RoundedCornerShape(12.dp))
                        .padding(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        val summaryParts = buildList {
                            if (pendingImages.isNotEmpty()) add("${pendingImages.size} 张图片")
                            if (pendingFiles.isNotEmpty()) add("${pendingFiles.size} 个文件")
                        }.joinToString(" · ")
                        Text(
                            text = "待发送：$summaryParts（自动分开）",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = c.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f),
                        )
                        if (!isSubmitting) {
                            Text(
                                text = "清空",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = c.danger,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(6.dp))
                                    .clickable(onClick = onClearPending)
                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                            )
                        }
                    }

                    if (pendingImages.isNotEmpty()) {
                        Text(
                            text = "图片 · ${pendingImages.size} 张",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = c.textSubtle,
                        )
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(pendingImages, key = { it.id }) { item ->
                                PendingImageThumb(
                                    item = item,
                                    canRemove = !isSubmitting,
                                    onRemove = { onRemovePending(item.id) },
                                )
                            }
                        }
                    }

                    if (pendingFiles.isNotEmpty()) {
                        Text(
                            text = "文件 · ${pendingFiles.size} 个",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = c.textSubtle,
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            pendingFiles.forEach { item ->
                                PendingFileRow(
                                    item = item,
                                    canRemove = !isSubmitting,
                                    onRemove = { onRemovePending(item.id) },
                                    onPause = { onPauseUpload(item.id) },
                                    onResume = { onResumeUpload(item.id) },
                                    onCancel = { onCancelUpload(item.id) },
                                )
                            }
                        }
                    }
                }
            }

            // Text Composer Area
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 66.dp, max = 180.dp)
                    .background(c.surfaceSubtle, RoundedCornerShape(12.dp))
                    .padding(horizontal = 12.dp, vertical = 10.dp),
            ) {
                if (text.isEmpty()) {
                    Text(
                        text = "输入或粘贴文本，支持多选图片/文件自动分开流转...",
                        fontSize = 14.sp,
                        lineHeight = 20.sp,
                        color = c.textSubtle,
                    )
                }
                BasicTextField(
                    value = text,
                    onValueChange = onTextChange,
                    enabled = !isSubmitting,
                    modifier = Modifier.fillMaxWidth(),
                    textStyle = TextStyle(
                        fontSize = 14.5.sp,
                        lineHeight = 21.sp,
                        color = c.textMain,
                    ),
                    cursorBrush = SolidColor(c.accent),
                )
            }

            Spacer(Modifier.height(8.dp))

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "${text.length} 字符",
                    fontSize = 11.5.sp,
                    color = c.textSubtle,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
                if (totalCount > 0) {
                    val totalSize = pendingQueue.sumOf { it.sizeBytes }
                    Text(
                        text = "合计 ${FileClassifier.formatBytes(totalSize)}",
                        fontSize = 11.5.sp,
                        color = c.textSubtle,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
            }

            Spacer(Modifier.height(10.dp))

            // Toolbar: 3 neutral buttons + 1 primary Apple Blue CTA
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ComposerNeutralBtn(
                    icon = Icons.Outlined.Image,
                    label = "图片",
                    enabled = !isSubmitting,
                    onClick = onPickImages,
                )
                ComposerNeutralBtn(
                    icon = Icons.Outlined.Description,
                    label = "文件",
                    enabled = !isSubmitting,
                    onClick = onPickFiles,
                )
                ComposerNeutralBtn(
                    icon = Icons.Outlined.ContentPaste,
                    label = "粘贴",
                    enabled = !isSubmitting,
                    onClick = onPaste,
                )
                Spacer(Modifier.weight(1f))
                Button(
                    onClick = onSend,
                    enabled = canSend,
                    shape = RoundedCornerShape(10.dp),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 0.dp),
                    modifier = Modifier.height(36.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = c.accent,
                        contentColor = Color.White,
                        disabledContainerColor = c.accent.copy(alpha = 0.4f),
                        disabledContentColor = Color.White.copy(alpha = 0.85f),
                    ),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.Send,
                        contentDescription = null,
                        modifier = Modifier.size(14.dp),
                    )
                    Spacer(Modifier.width(5.dp))
                    Text(
                        text = effectiveSendLabel,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        maxLines = 1,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
            }
        }
    }
}

@Composable
private fun ComposerNeutralBtn(
    icon: ImageVector,
    label: String,
    enabled: Boolean,
    onClick: () -> Unit,
) {
    val c = LocalRelayColors.current
    Surface(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(10.dp),
        color = c.card,
        border = BorderStroke(1.dp, c.cardBorder),
        modifier = Modifier.height(36.dp),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = c.textSecondary,
                modifier = Modifier.size(15.dp),
            )
            Text(
                text = label,
                fontSize = 12.5.sp,
                fontWeight = FontWeight.Medium,
                color = c.textMain,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun PendingImageThumb(
    item: PendingUploadItem,
    canRemove: Boolean,
    onRemove: () -> Unit,
) {
    val c = LocalRelayColors.current
    Box(
        modifier = Modifier
            .size(70.dp)
            .clip(RoundedCornerShape(10.dp))
            .background(c.card)
            .border(
                1.dp,
                if (item.status == UploadItemStatus.ERROR) c.danger else c.cardBorder,
                RoundedCornerShape(10.dp),
            ),
    ) {
        AsyncImage(
            model = item.uri,
            contentDescription = item.displayName,
            contentScale = ContentScale.Crop,
            modifier = Modifier.fillMaxSize(),
        )
        if (item.status == UploadItemStatus.UPLOADING || item.status == UploadItemStatus.PAUSED) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black.copy(alpha = 0.56f)),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = if (item.status == UploadItemStatus.PAUSED) "暂停 ${item.progress}%" else "${item.progress}%",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = if (item.status == UploadItemStatus.PAUSED) c.warning else Color.White,
                    style = TextStyle(fontFeatureSettings = "tnum"),
                )
            }
        } else if (item.status == UploadItemStatus.ERROR) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(c.danger.copy(alpha = 0.65f)),
                contentAlignment = Alignment.Center,
            ) {
                Text("重试", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }
        if (canRemove) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(3.dp)
                    .size(20.dp)
                    .clip(CircleShape)
                    .background(Color.Black.copy(alpha = 0.62f))
                    .clickable(onClick = onRemove),
                contentAlignment = Alignment.Center,
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "移除",
                    tint = Color.White,
                    modifier = Modifier.size(12.dp),
                )
            }
        }
    }
}

@Composable
private fun PendingFileRow(
    item: PendingUploadItem,
    canRemove: Boolean,
    onRemove: () -> Unit,
    onPause: () -> Unit,
    onResume: () -> Unit,
    onCancel: () -> Unit,
) {
    val c = LocalRelayColors.current
    val ext = FileClassifier.extractExtension(item.displayName).ifBlank { "FILE" }.take(5).uppercase(Locale.ROOT)
    val isMultipart = item.sizeBytes > FileClassifier.MULTIPART_THRESHOLD_BYTES
    val subLine = when (item.status) {
        UploadItemStatus.UPLOADING -> buildList {
            add("上传中 ${item.progress}%")
            if (item.speedBytesPerSec > 0L) add(FileClassifier.formatSpeed(item.speedBytesPerSec))
            if (item.etaSeconds > 0L) add(FileClassifier.formatEta(item.etaSeconds))
            add(FileClassifier.formatBytes(item.sizeBytes))
        }.joinToString(" · ")
        UploadItemStatus.PAUSED -> "已暂停 ${item.progress}% · 断点已保存 · ${FileClassifier.formatBytes(item.sizeBytes)}"
        UploadItemStatus.ERROR -> item.errorMsg ?: "上传中断，可点发送重试续传"
        else -> {
            val base = FileClassifier.formatBytes(item.sizeBytes)
            if (isMultipart) "$base · 自动 8MB 分片续传" else base
        }
    }

    Surface(
        shape = RoundedCornerShape(10.dp),
        color = c.card,
        border = BorderStroke(
            1.dp,
            when (item.status) {
                UploadItemStatus.ERROR -> c.danger
                UploadItemStatus.PAUSED -> c.warning.copy(alpha = 0.45f)
                else -> c.cardBorder
            },
        ),
    ) {
        Column(modifier = Modifier.fillMaxWidth().padding(horizontal = 9.dp, vertical = 7.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Box(
                    modifier = Modifier
                        .background(c.accentSoft, RoundedCornerShape(6.dp))
                        .padding(horizontal = 6.dp, vertical = 3.dp),
                ) {
                    Text(
                        text = ext,
                        fontSize = 10.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = c.accent,
                    )
                }
                Column(modifier = Modifier.weight(1f)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Text(
                            text = item.displayName,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = c.textMain,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        if (item.status == UploadItemStatus.QUEUED && item.resumablePct > 0) {
                            Box(
                                modifier = Modifier
                                    .background(c.accentSoft, RoundedCornerShape(99.dp))
                                    .padding(horizontal = 5.dp, vertical = 1.dp),
                            ) {
                                Text(
                                    text = "可续传 ${item.resumablePct}%",
                                    fontSize = 9.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = c.accent,
                                    maxLines = 1,
                                    style = TextStyle(fontFeatureSettings = "tnum"),
                                )
                            }
                        }
                    }
                    Text(
                        text = subLine,
                        fontSize = 11.sp,
                        color = when (item.status) {
                            UploadItemStatus.ERROR -> c.danger
                            UploadItemStatus.PAUSED -> c.warning
                            else -> c.textSubtle
                        },
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                    )
                }
                when (item.status) {
                    UploadItemStatus.UPLOADING -> {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            if (isMultipart) {
                                Surface(
                                    onClick = onPause,
                                    shape = RoundedCornerShape(7.dp),
                                    color = c.surfaceSubtle,
                                    border = BorderStroke(1.dp, c.cardBorder),
                                ) {
                                    Icon(
                                        imageVector = Icons.Outlined.Pause,
                                        contentDescription = "暂停上传",
                                        tint = c.textMain,
                                        modifier = Modifier.padding(4.dp).size(14.dp),
                                    )
                                }
                            }
                            Surface(
                                onClick = onCancel,
                                shape = RoundedCornerShape(7.dp),
                                color = c.dangerSoft,
                                border = BorderStroke(1.dp, c.dangerBorder),
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Close,
                                    contentDescription = "取消上传",
                                    tint = c.danger,
                                    modifier = Modifier.padding(4.dp).size(14.dp),
                                )
                            }
                        }
                    }
                    UploadItemStatus.PAUSED -> {
                        Row(
                            horizontalArrangement = Arrangement.spacedBy(4.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Surface(
                                onClick = onResume,
                                shape = RoundedCornerShape(7.dp),
                                color = c.accentSoft,
                                border = BorderStroke(1.dp, c.accentBorder),
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.PlayArrow,
                                    contentDescription = "继续上传",
                                    tint = c.accent,
                                    modifier = Modifier.padding(4.dp).size(14.dp),
                                )
                            }
                            Surface(
                                onClick = onCancel,
                                shape = RoundedCornerShape(7.dp),
                                color = c.dangerSoft,
                                border = BorderStroke(1.dp, c.dangerBorder),
                            ) {
                                Icon(
                                    imageVector = Icons.Outlined.Close,
                                    contentDescription = "取消上传",
                                    tint = c.danger,
                                    modifier = Modifier.padding(4.dp).size(14.dp),
                                )
                            }
                        }
                    }
                    else -> {
                        if (canRemove) {
                            Icon(
                                imageVector = Icons.Outlined.Close,
                                contentDescription = "移除文件",
                                tint = c.textSubtle,
                                modifier = Modifier
                                    .size(18.dp)
                                    .clip(CircleShape)
                                    .clickable(onClick = onRemove)
                                    .padding(2.dp),
                            )
                        }
                    }
                }
            }
            if (item.status == UploadItemStatus.UPLOADING || item.status == UploadItemStatus.PAUSED) {
                Spacer(Modifier.height(5.dp))
                LinearProgressIndicator(
                    progress = { (item.progress.coerceIn(0, 100)) / 100f },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(3.5.dp)
                        .clip(RoundedCornerShape(99.dp)),
                    color = if (item.status == UploadItemStatus.PAUSED) c.warning else c.accent,
                    trackColor = c.surfaceSubtle,
                )
            }
        }
    }
}
