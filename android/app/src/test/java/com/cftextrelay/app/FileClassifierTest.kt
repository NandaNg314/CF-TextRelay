package com.cftextrelay.app

import kotlinx.serialization.json.Json
import com.cftextrelay.app.data.model.FilterTab
import com.cftextrelay.app.data.model.LoginResponse
import com.cftextrelay.app.data.model.MessageKind
import com.cftextrelay.app.data.model.MessagesResponse
import com.cftextrelay.app.data.model.StarResponse
import com.cftextrelay.app.data.util.FileClassifier
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FileClassifierTest {

    @Test
    fun classifyMedia_handlesImageExtensionsWithEmptyOrOctetMime() {
        val (isImg1, mime1) = FileClassifier.classifyMedia("IMG_20261129.JPG", "application/octet-stream")
        assertTrue(isImg1)
        assertEquals("image/jpeg", mime1)

        val (isImg2, mime2) = FileClassifier.classifyMedia("photo.heic", "")
        assertTrue(isImg2)
        assertEquals("image/heic", mime2)

        val (isImg3, mime3) = FileClassifier.classifyMedia("report.pdf", "application/pdf")
        assertFalse(isImg3)
        assertEquals("application/pdf", mime3)

        val (isImg4, mime4) = FileClassifier.classifyMedia("archive.zip", "application/octet-stream")
        assertFalse(isImg4)
        assertEquals("application/octet-stream", mime4)
    }

    @Test
    fun formatBytes_scalesUnitsCleanly() {
        assertEquals("0 B", FileClassifier.formatBytes(0))
        assertEquals("512 B", FileClassifier.formatBytes(512))
        assertEquals("1.5 KB", FileClassifier.formatBytes(1536))
        assertEquals("2.0 MB", FileClassifier.formatBytes(2L * 1024L * 1024L))
    }

    @Test
    fun extractUrls_andCodeDetection_workAsExpected() {
        val urls = FileClassifier.extractUrls("请看 https://share.example.com/s/abc1234567890123 和 https://relay.example.com。")
        assertEquals(2, urls.size)
        assertEquals("https://share.example.com/s/abc1234567890123", urls[0])

        assertTrue(FileClassifier.looksLikeCode("const x = 1;\nexport default x;"))
        assertFalse(FileClassifier.looksLikeCode("今天下午三点开会"))
    }

    @Test
    fun normalizeServerUrl_addsHttpsAndTrimsSlash() {
        assertEquals("https://relay.example.com", FileClassifier.normalizeServerUrl("relay.example.com/"))
        assertEquals("https://relay.example.com", FileClassifier.normalizeServerUrl("  https://relay.example.com/// "))
        assertEquals("https://relay.example.com", FileClassifier.normalizeServerUrl(""))
    }

    @Test
    fun generatePasscode_hasExpectedLengthAndCharset() {
        val code = FileClassifier.generatePasscode(6)
        assertEquals(6, code.length)
        assertTrue(code.all { it in "23456789ABCDEFGHJKLMNPQRSTUVWXYZ" })
    }

    @Test
    fun smartTxtExport_usesUtf8BomCrlfAndFirstLineName() {
        assertEquals("会议纪要_第一行.txt", FileClassifier.buildSmartTxtFilename("会议纪要/第一行\n第二行内容", 1000L))
        assertEquals("report.md", FileClassifier.buildSmartTxtFilename("report.md\nbody", 1000L))
        assertTrue(FileClassifier.buildSmartTxtFilename("   \n  ", 1700000000000L).startsWith("note-"))

        val bytes = FileClassifier.encodeUtf8BomCrlf("第一行\n第二行\r\n第三行")
        assertEquals(0xEF.toByte(), bytes[0])
        assertEquals(0xBB.toByte(), bytes[1])
        assertEquals(0xBF.toByte(), bytes[2])
        val decoded = String(bytes, 3, bytes.size - 3, Charsets.UTF_8)
        assertEquals("第一行\r\n第二行\r\n第三行", decoded)
    }

    @Test
    fun jsonModels_parseAuthV2AndMessagesPayload() {
        val json = Json { ignoreUnknownKeys = true; coerceInputValues = true }
        val loginRaw = """
            {"success":true,"token":"tr_abc123","password_hashed":true,"session":{"id":"s1","device_name":"Pixel 9","client_type":"android","ip_hint":"1.2.*.*","created_at":100,"last_seen_at":100,"expires_at":200}}
        """.trimIndent()
        val login = json.decodeFromString<LoginResponse>(loginRaw)
        assertTrue(login.success)
        assertEquals("tr_abc123", login.token)
        assertTrue(login.passwordHashed)
        assertEquals("Pixel 9", login.session?.deviceName)

        val msgsRaw = """
            {"messages":[{"id":"m1","content":"hello","type":"text","pinned":1,"created_at":1000,"shares":[],"share_count":0},{"id":"m2","content":"","type":"file","file_key":"files/a.pdf","file_name":"a.pdf","file_size":2048,"mime_type":"application/pdf","pinned":0,"created_at":900,"shares":[],"share_count":0}],"share_domain":"share.example.com","active_shares_total":0}
        """.trimIndent()
        val msgs = json.decodeFromString<MessagesResponse>(msgsRaw)
        assertEquals(2, msgs.messages.size)
        assertEquals(MessageKind.TEXT, msgs.messages[0].kind)
        assertTrue(msgs.messages[0].isPinned)
        assertEquals(MessageKind.FILE, msgs.messages[1].kind)
    }

    @Test
    fun partialCopy_splitsLinesAndTokenizesEntitiesCleanly() {
        val sample = "验证码：482910，请访问 https://share.example.com/s/abc123\n\n账号: admin@example.com\n服务器 203.0.113.10:31412"
        val lines = FileClassifier.splitLinesForPartialCopy(sample)
        assertEquals(3, lines.size)
        assertEquals("账号: admin@example.com", lines[1])

        val tokens = FileClassifier.tokenizeForPartialCopy(sample)
        assertTrue(tokens.contains("482910"))
        assertTrue(tokens.contains("https://share.example.com/s/abc123"))
        assertTrue(tokens.contains("admin@example.com"))
        assertTrue(tokens.contains("203.0.113.10:31412"))

        val joined = FileClassifier.joinSelectedTokens(listOf("ssh", "demo-host", "验证码", "482910"), setOf(0, 1))
        assertEquals("ssh demo-host", joined)
        val joinedCn = FileClassifier.joinSelectedTokens(listOf("验证码", "482910"), setOf(0, 1))
        assertEquals("验证码482910", joinedCn)
    }

    @Test
    fun resolveMimeType_recoversAccurateMimeFromExtensionWhenServerSendsOctetStream() {
        assertEquals(
            "application/vnd.android.package-archive",
            FileClassifier.resolveMimeType("CF-TextRelay-v1.0.4.apk", "application/octet-stream"),
        )
        assertEquals(
            "application/pdf",
            FileClassifier.resolveMimeType("report.pdf", "application/octet-stream"),
        )
        assertEquals(
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            FileClassifier.resolveMimeType("实验报告.docx", null),
        )
        assertEquals(
            "text/plain",
            FileClassifier.resolveMimeType("notes.md", "application/octet-stream"),
        )
        assertEquals(
            "video/mp4",
            FileClassifier.resolveMimeType("clip.mp4", ""),
        )
        assertEquals(
            "image/jpeg",
            FileClassifier.resolveMimeType("photo.jpg", "application/octet-stream", isImage = true),
        )
    }

    @Test
    fun v107_multipartLimits_speedAndEtaFormatting_andStarredJsonParse() {
        assertEquals(500L * 1024L * 1024L, FileClassifier.MAX_UPLOAD_BYTES)
        assertEquals(8L * 1024L * 1024L, FileClassifier.MULTIPART_THRESHOLD_BYTES)
        assertEquals(8L * 1024L * 1024L, FileClassifier.MULTIPART_CHUNK_BYTES)
        assertTrue(FileClassifier.formatSpeed(2L * 1024L * 1024L).contains("MB/s"))
        assertTrue(FileClassifier.formatEta(45L).contains("45"))
        assertTrue(FileClassifier.formatEta(125L).contains("2"))

        assertEquals(listOf(FilterTab.ALL, FilterTab.STARRED, FilterTab.TEXT, FilterTab.IMAGE, FilterTab.FILE), FilterTab.entries)

        val json = Json { ignoreUnknownKeys = true; coerceInputValues = true }
        val raw = """
            {"messages":[{"id":"m1","content":"fav note","type":"text","pinned":0,"starred":1,"created_at":1000}],"total_count":1,"type_counts":{"text":1,"image":0,"file":0,"starred":1}}
        """.trimIndent()
        val parsed = json.decodeFromString<MessagesResponse>(raw)
        assertTrue(parsed.messages[0].isStarred)
        assertEquals(1, parsed.typeCounts?.starred)

        val starResp = json.decodeFromString<StarResponse>("""{"success":true,"starred":1}""")
        assertTrue(starResp.success)
        assertEquals(1, starResp.starred)
    }
}
