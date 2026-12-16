package com.cftextrelay.app.data.model

import android.net.Uri
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import com.cftextrelay.app.data.SavedMediaResult

enum class MessageKind {
    TEXT,
    IMAGE,
    FILE,
}

enum class FilterTab(val label: String) {
    ALL("全部"),
    STARRED("收藏"),
    TEXT("文本"),
    IMAGE("图片"),
    FILE("文件"),
}

enum class ThemePreference(val key: String, val label: String) {
    SYSTEM("system", "跟随系统"),
    LIGHT("light", "浅色外观"),
    DARK("dark", "深色外观");

    companion object {
        fun fromKey(key: String?): ThemePreference = entries.find { it.key == key } ?: SYSTEM
    }
}

@Serializable
data class ShareRecord(
    val token: String = "",
    @SerialName("message_id") val messageId: String = "",
    val title: String? = null,
    val encoding: String = "utf8-bom",
    @SerialName("max_downloads") val maxDownloads: Int = 0,
    @SerialName("download_count") val downloadCount: Int = 0,
    @SerialName("expires_at") val expiresAt: Long? = null,
    @SerialName("has_passcode") val hasPasscode: Int = 0,
    @SerialName("created_at") val createdAt: Long = 0L,
    val url: String = "",
    @SerialName("msg_type") val msgType: String? = null,
    @SerialName("msg_file_name") val msgFileName: String? = null,
    @SerialName("msg_file_size") val msgFileSize: Long? = null,
    @SerialName("msg_preview") val msgPreview: String? = null,
)

@Serializable
data class RelayMessage(
    val id: String,
    val content: String = "",
    val type: String = "text",
    @SerialName("file_key") val fileKey: String? = null,
    @SerialName("file_name") val fileName: String? = null,
    @SerialName("file_size") val fileSize: Long = 0L,
    @SerialName("mime_type") val mimeType: String? = null,
    val pinned: Int = 0,
    val starred: Int = 0,
    @SerialName("created_at") val createdAt: Long = 0L,
    val shares: List<ShareRecord> = emptyList(),
    @SerialName("share_count") val shareCount: Int = 0,
) {
    val kind: MessageKind
        get() = when {
            type == "image" || content.startsWith("data:image/") -> MessageKind.IMAGE
            type == "file" || !fileKey.isNullOrBlank() -> MessageKind.FILE
            else -> MessageKind.TEXT
        }

    val isPinned: Boolean
        get() = pinned != 0

    val isStarred: Boolean
        get() = starred != 0

    val displayTextBody: String
        get() = if (content.startsWith("data:image/")) "" else content

    val activeShareCount: Int
        get() = maxOf(shareCount, shares.size)
}

@Serializable
data class TypeCounts(
    val text: Int = 0,
    val image: Int = 0,
    val file: Int = 0,
    val starred: Int = 0,
)

@Serializable
data class MessagesResponse(
    val messages: List<RelayMessage> = emptyList(),
    @SerialName("total_count") val totalCount: Int? = null,
    val offset: Int = 0,
    val limit: Int = 200,
    @SerialName("has_more") val hasMore: Boolean = false,
    @SerialName("share_domain") val shareDomain: String = "",
    @SerialName("active_shares_total") val activeSharesTotal: Int = 0,
    @SerialName("type_counts") val typeCounts: TypeCounts? = null,
)

@Serializable
data class StarResponse(
    val success: Boolean = false,
    val starred: Int = 0,
    val error: String? = null,
)

@Serializable
data class SingleMessageResponse(
    val success: Boolean = false,
    val message: RelayMessage? = null,
    val error: String? = null,
)

@Serializable
data class PinResponse(
    val success: Boolean = false,
    val pinned: Int = 0,
    val error: String? = null,
)

@Serializable
data class BasicSuccessResponse(
    val success: Boolean = false,
    val message: String? = null,
    val count: Int? = null,
    val error: String? = null,
)

@Serializable
data class SessionInfo(
    val id: String = "",
    @SerialName("device_name") val deviceName: String = "",
    @SerialName("client_type") val clientType: String = "web",
    @SerialName("ip_hint") val ipHint: String? = null,
    @SerialName("created_at") val createdAt: Long = 0L,
    @SerialName("last_seen_at") val lastSeenAt: Long = 0L,
    @SerialName("expires_at") val expiresAt: Long = 0L,
    @SerialName("is_current") val isCurrent: Boolean = false,
)

@Serializable
data class LoginRequest(
    val password: String,
    @SerialName("client_type") val clientType: String = "android",
    @SerialName("device_name") val deviceName: String,
)

@Serializable
data class LoginResponse(
    val success: Boolean = false,
    val token: String? = null,
    val session: SessionInfo? = null,
    @SerialName("password_hashed") val passwordHashed: Boolean = false,
    val error: String? = null,
    @SerialName("retry_after") val retryAfter: Int? = null,
)

@Serializable
data class AuthMeResponse(
    val authenticated: Boolean = false,
    val session: SessionInfo? = null,
    @SerialName("password_hashed") val passwordHashed: Boolean = false,
)

@Serializable
data class SessionsResponse(
    val sessions: List<SessionInfo> = emptyList(),
    @SerialName("password_hashed") val passwordHashed: Boolean = false,
)

@Serializable
data class ChangePasswordRequest(
    @SerialName("current_password") val currentPassword: String,
    @SerialName("new_password") val newPassword: String,
    @SerialName("revoke_others") val revokeOthers: Boolean = true,
)

@Serializable
data class ChangePasswordResponse(
    val success: Boolean = false,
    @SerialName("password_hashed") val passwordHashed: Boolean = false,
    @SerialName("revoked_others") val revokedOthers: Boolean = false,
    val error: String? = null,
)

@Serializable
data class CreateShareRequest(
    @SerialName("message_id") val messageId: String,
    @SerialName("expires_in") val expiresIn: String = "24h",
    @SerialName("max_downloads") val maxDownloads: Int = 0,
    val encoding: String = "utf8-bom",
    val passcode: String = "",
    val title: String = "",
)

@Serializable
data class CreateShareResponse(
    val success: Boolean = false,
    val url: String = "",
    val share: ShareRecord? = null,
    val error: String? = null,
)

@Serializable
data class SharesListResponse(
    val shares: List<ShareRecord> = emptyList(),
    @SerialName("share_domain") val shareDomain: String = "",
)

enum class UploadItemStatus {
    QUEUED,
    UPLOADING,
    PAUSED,
    DONE,
    ERROR,
}

data class PendingUploadItem(
    val id: String,
    val uri: Uri,
    val displayName: String,
    val mimeType: String,
    val sizeBytes: Long,
    val isImage: Boolean,
    val status: UploadItemStatus = UploadItemStatus.QUEUED,
    val progress: Int = 0,
    val errorMsg: String? = null,
    val speedBytesPerSec: Long = 0L,
    val etaSeconds: Long = -1L,
    val loadedBytes: Long = 0L,
    val resumablePct: Int = 0,
)

enum class DownloadStatus {
    DOWNLOADING,
    PAUSED,
    COMPLETED,
    FAILED,
}

data class DownloadTaskState(
    val msgId: String,
    val fileName: String,
    val isImage: Boolean,
    val loadedBytes: Long = 0L,
    val totalBytes: Long = 0L,
    val pct: Int = 0,
    val speedBytesPerSec: Long = 0L,
    val etaSeconds: Long = -1L,
    val status: DownloadStatus = DownloadStatus.DOWNLOADING,
    val errorMsg: String? = null,
    val savedFile: SavedMediaResult? = null,
) {
    val isTerminal: Boolean
        get() = status == DownloadStatus.COMPLETED || status == DownloadStatus.FAILED
}

/** 流式下载实时进度（每 100ms 节流上报） */
data class DownloadProgress(
    val loadedBytes: Long,
    val totalBytes: Long,
    val pct: Int,
    val speedBytesPerSec: Long,
    val etaSeconds: Long,
)

// ===== R2 Multipart Upload (8 MB chunks, up to 500 MB) =====

@Serializable
data class MultipartInitRequest(
    @SerialName("file_name") val fileName: String,
    @SerialName("file_size") val fileSize: Long,
    @SerialName("mime_type") val mimeType: String,
)

@Serializable
data class MultipartInitResponse(
    val success: Boolean = false,
    @SerialName("upload_id") val uploadId: String = "",
    @SerialName("file_key") val fileKey: String = "",
    @SerialName("chunk_size") val chunkSize: Long = 0L,
    val error: String? = null,
)

@Serializable
data class MultipartPartResponse(
    val success: Boolean = false,
    @SerialName("part_number") val partNumber: Int = 0,
    val etag: String = "",
    val error: String? = null,
)

@Serializable
data class MultipartCompletedPart(
    @SerialName("partNumber") val partNumber: Int,
    val etag: String,
)

@Serializable
data class MultipartCompleteRequest(
    @SerialName("upload_id") val uploadId: String,
    @SerialName("file_key") val fileKey: String,
    @SerialName("file_name") val fileName: String,
    @SerialName("file_size") val fileSize: Long,
    @SerialName("mime_type") val mimeType: String,
    val content: String = "",
    val parts: List<MultipartCompletedPart> = emptyList(),
)

@Serializable
data class MultipartAbortRequest(
    @SerialName("upload_id") val uploadId: String,
    @SerialName("file_key") val fileKey: String,
)
