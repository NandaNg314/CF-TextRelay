package com.cftextrelay.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.AssignmentTurnedIn
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil3.compose.AsyncImage
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import com.cftextrelay.app.data.model.PendingUploadItem
import com.cftextrelay.app.data.model.UploadItemStatus
import com.cftextrelay.app.data.remote.UnauthorizedException
import com.cftextrelay.app.data.util.FileClassifier
import com.cftextrelay.app.ui.theme.LocalRelayColors
import com.cftextrelay.app.ui.theme.TextRelayTheme
import java.util.Locale
import java.util.UUID

/**
 * Translucent native Share Target sheet for Android ACTION_SEND / ACTION_SEND_MULTIPLE.
 * Auto-separates mixed shared photos & files and uploads directly to relay.example.com.
 */
class ShareReceiverActivity : ComponentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val app = application as TextRelayApp
        val repo = app.repository
        val (sharedText, sharedUris) = extractSharedPayload(intent)

        setContent {
            TextRelayTheme(preference = repo.getThemePreference()) {
                ShareReceiverSheetContent(
                    hasSession = repo.hasSavedSession(),
                    initialText = sharedText,
                    initialUris = sharedUris,
                    onOpenMainToLogin = {
                        startActivity(
                            Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        )
                        finish()
                    },
                    onDismiss = { finish() },
                    onFinishedToast = { msg ->
                        Toast.makeText(applicationContext, msg, Toast.LENGTH_SHORT).show()
                        finish()
                    },
                )
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun extractSharedPayload(intent: Intent?): Pair<String, List<Uri>> {
        if (intent == null) return "" to emptyList()
        val action = intent.action
        val uris = mutableListOf<Uri>()
        var text = ""

        if (action == Intent.ACTION_SEND) {
            val subject = intent.getStringExtra(Intent.EXTRA_SUBJECT).orEmpty().trim()
            val body = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty().trim()
            text = listOf(subject, body).filter { it.isNotEmpty() }.distinct().joinToString("\n")

            val streamUri = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                intent.getParcelableExtra(Intent.EXTRA_STREAM)
            }
            if (streamUri != null) uris.add(streamUri)
        } else if (action == Intent.ACTION_SEND_MULTIPLE) {
            val body = intent.getStringExtra(Intent.EXTRA_TEXT).orEmpty().trim()
            text = body
            val list = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
            } else {
                intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
            }
            if (list != null) uris.addAll(list.filterNotNull())
        }

        // Also check ClipData fallback for apps sharing URIs only via ClipData
        if (uris.isEmpty()) {
            val clip = intent.clipData
            if (clip != null) {
                for (i in 0 until clip.itemCount) {
                    clip.getItemAt(i).uri?.let { uris.add(it) }
                }
            }
        }

        return text to uris.distinct().take(FileClassifier.MAX_QUEUE_FILES)
    }

    @Composable
    private fun ShareReceiverSheetContent(
        hasSession: Boolean,
        initialText: String,
        initialUris: List<Uri>,
        onOpenMainToLogin: () -> Unit,
        onDismiss: () -> Unit,
        onFinishedToast: (String) -> Unit,
    ) {
        val c = LocalRelayColors.current
        val repo = (application as TextRelayApp).repository
        val scope = rememberCoroutineScope()

        var noteText by remember { mutableStateOf(initialText) }
        var queue by remember { mutableStateOf<List<PendingUploadItem>>(emptyList()) }
        var isSubmitting by remember { mutableStateOf(false) }
        var statusMessage by remember { mutableStateOf<String?>(null) }

        LaunchedEffect(initialUris) {
            if (initialUris.isNotEmpty()) {
                val resolved = withContext(Dispatchers.IO) {
                    initialUris.map { uri -> uri to FileClassifier.resolveUri(applicationContext, uri) }
                }
                val valid = mutableListOf<PendingUploadItem>()
                var skipped = 0
                for ((uri, meta) in resolved) {
                    if (meta.sizeBytes > FileClassifier.MAX_UPLOAD_BYTES) {
                        skipped++
                        continue
                    }
                    valid.add(
                        PendingUploadItem(
                            id = UUID.randomUUID().toString(),
                            uri = uri,
                            displayName = meta.displayName,
                            mimeType = meta.mimeType,
                            sizeBytes = meta.sizeBytes,
                            isImage = meta.isImage,
                        )
                    )
                }
                queue = valid
                if (skipped > 0) {
                    statusMessage = "已跳过 $skipped 个超过 90 MB 的超大文件"
                }
            }
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = { if (!isSubmitting) onDismiss() },
                )
                .imePadding()
                .navigationBarsPadding(),
            contentAlignment = Alignment.BottomCenter,
        ) {
            Surface(
                modifier = Modifier
                    .widthIn(max = 520.dp)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {},
                    ),
                shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp),
                color = c.card,
                border = BorderStroke(1.dp, c.cardBorder),
                shadowElevation = 16.dp,
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = 20.dp, vertical = 18.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(30.dp)
                                    .background(c.accent, RoundedCornerShape(8.dp)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Icon(Icons.Outlined.AssignmentTurnedIn, null, tint = Color.White, modifier = Modifier.size(16.dp))
                            }
                            Text("流转到 CF-TextRelay", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = c.textMain)
                        }
                        IconButton(onClick = { if (!isSubmitting) onDismiss() }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Outlined.Close, "关闭", tint = c.textMuted, modifier = Modifier.size(18.dp))
                        }
                    }

                    if (!hasSession) {
                        Text(
                            text = "尚未解锁 CF-TextRelay 会话，请先打开主应用输入密码解锁后再使用系统分享流转。",
                            fontSize = 13.5.sp,
                            color = c.textSecondary,
                            lineHeight = 20.sp,
                        )
                        Button(
                            onClick = onOpenMainToLogin,
                            modifier = Modifier.fillMaxWidth().height(44.dp),
                            shape = RoundedCornerShape(11.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        ) {
                            Text("打开应用解锁", fontSize = 14.sp, fontWeight = FontWeight.Medium)
                        }
                        return@Column
                    }

                    val images = queue.filter { it.isImage }
                    val files = queue.filterNot { it.isImage }

                    if (images.isNotEmpty()) {
                        Text("图片 · ${images.size} 张（自动分开上传）", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items(images, key = { it.id }) { img ->
                                Box(
                                    modifier = Modifier
                                        .size(66.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(c.surfaceSubtle),
                                ) {
                                    AsyncImage(
                                        model = img.uri,
                                        contentDescription = img.displayName,
                                        contentScale = ContentScale.Crop,
                                        modifier = Modifier.fillMaxSize(),
                                    )
                                    if (img.status == UploadItemStatus.UPLOADING) {
                                        Box(
                                            modifier = Modifier.fillMaxSize().background(Color.Black.copy(alpha = 0.55f)),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Text(
                                                text = "${img.progress}%",
                                                color = Color.White,
                                                fontSize = 11.5.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                style = TextStyle(fontFeatureSettings = "tnum"),
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (files.isNotEmpty()) {
                        Text("文件 · ${files.size} 个（自动分开上传）", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = c.textMuted)
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            files.forEach { f ->
                                val ext = FileClassifier.extractExtension(f.displayName).ifBlank { "FILE" }.take(5).uppercase(Locale.ROOT)
                                Surface(
                                    shape = RoundedCornerShape(10.dp),
                                    color = c.surfaceSubtle,
                                    border = BorderStroke(1.dp, c.cardBorder),
                                ) {
                                    Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .background(c.accentSoft, RoundedCornerShape(6.dp))
                                                    .padding(horizontal = 6.dp, vertical = 2.dp),
                                            ) {
                                                Text(ext, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = c.accent)
                                            }
                                            Text(
                                                text = f.displayName,
                                                fontSize = 12.5.sp,
                                                color = c.textMain,
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis,
                                                modifier = Modifier.weight(1f),
                                            )
                                            Text(
                                                text = FileClassifier.formatBytes(f.sizeBytes),
                                                fontSize = 11.sp,
                                                color = c.textSubtle,
                                                style = TextStyle(fontFeatureSettings = "tnum"),
                                            )
                                        }
                                        if (f.status == UploadItemStatus.UPLOADING) {
                                            Spacer(Modifier.height(6.dp))
                                            LinearProgressIndicator(
                                                progress = { f.progress / 100f },
                                                modifier = Modifier.fillMaxWidth().height(3.dp),
                                                color = c.accent,
                                                trackColor = c.card,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }

                    OutlinedTextField(
                        value = noteText,
                        onValueChange = { noteText = it },
                        enabled = !isSubmitting,
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2,
                        maxLines = 5,
                        placeholder = {
                            Text(
                                if (queue.isEmpty()) "要同步的文本内容..." else "可选附言或说明...",
                                fontSize = 13.5.sp,
                                color = c.textSubtle,
                            )
                        },
                        shape = RoundedCornerShape(12.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedBorderColor = c.accent,
                            unfocusedBorderColor = c.cardBorder,
                            focusedContainerColor = c.surfaceSubtle,
                            unfocusedContainerColor = c.surfaceSubtle,
                            focusedTextColor = c.textMain,
                            unfocusedTextColor = c.textMain,
                        ),
                    )

                    if (!statusMessage.isNullOrBlank()) {
                        Text(statusMessage!!, fontSize = 12.sp, color = c.danger)
                    }

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        OutlinedButton(
                            onClick = { if (!isSubmitting) onDismiss() },
                            enabled = !isSubmitting,
                            modifier = Modifier.weight(1f).height(44.dp),
                            shape = RoundedCornerShape(11.dp),
                            border = BorderStroke(1.dp, c.cardBorder),
                        ) {
                            Text("取消", color = c.textMain)
                        }
                        Button(
                            onClick = {
                                if (isSubmitting) return@Button
                                val txt = noteText.trim()
                                if (txt.isEmpty() && queue.isEmpty()) return@Button
                                isSubmitting = true
                                statusMessage = null
                                scope.launch {
                                    var sentImg = 0
                                    var sentFile = 0
                                    var sentText = false
                                    var failed = 0
                                    try {
                                        if (queue.isEmpty()) {
                                            repo.sendText(txt)
                                            sentText = true
                                        } else if (queue.size == 1) {
                                            val item = queue[0]
                                            queue = queue.map { it.copy(status = UploadItemStatus.UPLOADING, progress = 2) }
                                            repo.uploadAttachment(
                                                item = item,
                                                caption = txt,
                                                onProgress = { pct ->
                                                    queue = queue.map { if (it.id == item.id) it.copy(progress = pct) else it }
                                                },
                                            )
                                            if (item.isImage) sentImg++ else sentFile++
                                        } else {
                                            if (txt.isNotEmpty()) {
                                                repo.sendText(txt)
                                                sentText = true
                                            }
                                            val ordered = queue.filter { it.isImage } + queue.filterNot { it.isImage }
                                            for (item in ordered) {
                                                queue = queue.map { if (it.id == item.id) it.copy(status = UploadItemStatus.UPLOADING, progress = 2) else it }
                                                try {
                                                    repo.uploadAttachment(
                                                        item = item,
                                                        caption = "",
                                                        onProgress = { pct ->
                                                            queue = queue.map { if (it.id == item.id) it.copy(progress = pct) else it }
                                                        },
                                                    )
                                                    queue = queue.map { if (it.id == item.id) it.copy(status = UploadItemStatus.DONE, progress = 100) else it }
                                                    if (item.isImage) sentImg++ else sentFile++
                                                } catch (e: UnauthorizedException) {
                                                    throw e
                                                } catch (_: Throwable) {
                                                    failed++
                                                    queue = queue.map { if (it.id == item.id) it.copy(status = UploadItemStatus.ERROR) else it }
                                                }
                                            }
                                        }
                                        val summary = buildList {
                                            if (sentText) add("1 条文本")
                                            if (sentImg > 0) add("$sentImg 张图片")
                                            if (sentFile > 0) add("$sentFile 个文件")
                                        }.joinToString("、")
                                        if (failed == 0) {
                                            onFinishedToast("已流转：$summary")
                                        } else {
                                            isSubmitting = false
                                            statusMessage = "已成功 $summary，$failed 项失败请重试"
                                        }
                                    } catch (e: UnauthorizedException) {
                                        isSubmitting = false
                                        repo.logout(clearRemote = false)
                                        statusMessage = "会话已失效，请打开主应用重新解锁"
                                    } catch (t: Throwable) {
                                        isSubmitting = false
                                        statusMessage = "流转失败：${t.message ?: "网络异常"}"
                                    }
                                }
                            },
                            enabled = !isSubmitting && (noteText.isNotBlank() || queue.isNotEmpty()),
                            modifier = Modifier.weight(1.5f).height(44.dp),
                            shape = RoundedCornerShape(11.dp),
                            colors = ButtonDefaults.buttonColors(containerColor = c.accent, contentColor = Color.White),
                        ) {
                            val label = when {
                                isSubmitting -> "流转中..."
                                queue.size > 1 -> "立即流转 (${queue.size})"
                                else -> "立即流转"
                            }
                            Text(label, fontWeight = FontWeight.Medium)
                        }
                    }
                }
            }
        }
    }
}
