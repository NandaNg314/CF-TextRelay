package com.cftextrelay.app.data.local

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.cftextrelay.app.data.model.ThemePreference
import com.cftextrelay.app.data.util.FileClassifier
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Hardware-backed Android Keystore AES-256-GCM storage for the Auth v2 opaque session token.
 * Master password is never persisted on disk.
 */
class SecurePrefs(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    @Volatile
    private var cachedToken: String? = null

    fun getSessionToken(): String? {
        cachedToken?.let { return it }
        val encoded = prefs.getString(KEY_ENC_TOKEN, null) ?: return null
        val decrypted = decrypt(encoded)
        if (decrypted == null) {
            prefs.edit().remove(KEY_ENC_TOKEN).apply()
            return null
        }
        cachedToken = decrypted
        return decrypted
    }

    fun saveSessionToken(token: String, sessionId: String? = null, passwordHashed: Boolean? = null) {
        cachedToken = token
        val encrypted = encrypt(token)
        prefs.edit().apply {
            putString(KEY_ENC_TOKEN, encrypted)
            if (sessionId != null) putString(KEY_SESSION_ID, sessionId)
            if (passwordHashed != null) putBoolean(KEY_PASSWORD_HASHED, passwordHashed)
            apply()
        }
    }

    fun clearSession() {
        cachedToken = null
        prefs.edit()
            .remove(KEY_ENC_TOKEN)
            .remove(KEY_SESSION_ID)
            .remove(KEY_LAST_ETAG)
            .apply()
    }

    fun getServerUrl(): String =
        FileClassifier.normalizeServerUrl(prefs.getString(KEY_SERVER_URL, DEFAULT_SERVER_URL) ?: DEFAULT_SERVER_URL)

    fun setServerUrl(url: String) {
        prefs.edit().putString(KEY_SERVER_URL, FileClassifier.normalizeServerUrl(url)).apply()
    }

    fun getThemePreference(): ThemePreference =
        ThemePreference.fromKey(prefs.getString(KEY_THEME, ThemePreference.SYSTEM.key))

    fun setThemePreference(pref: ThemePreference) {
        prefs.edit().putString(KEY_THEME, pref.key).apply()
    }

    fun getLastEtag(): String? = prefs.getString(KEY_LAST_ETAG, null)

    fun setLastEtag(etag: String?) {
        prefs.edit().apply {
            if (etag.isNullOrBlank()) remove(KEY_LAST_ETAG) else putString(KEY_LAST_ETAG, etag)
            apply()
        }
    }

    fun getShareDomain(): String = prefs.getString(KEY_SHARE_DOMAIN, DEFAULT_SHARE_DOMAIN) ?: DEFAULT_SHARE_DOMAIN

    fun setShareDomain(domain: String) {
        if (domain.isNotBlank()) prefs.edit().putString(KEY_SHARE_DOMAIN, domain).apply()
    }

    fun isPasswordHashed(): Boolean = prefs.getBoolean(KEY_PASSWORD_HASHED, false)

    fun setPasswordHashed(hashed: Boolean) {
        prefs.edit().putBoolean(KEY_PASSWORD_HASHED, hashed).apply()
    }

    private fun getOrCreateKey(): SecretKey {
        val ks = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
        val existing = ks.getEntry(KEY_ALIAS, null) as? KeyStore.SecretKeyEntry
        if (existing != null) return existing.secretKey

        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
        val spec = KeyGenParameterSpec.Builder(
            KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        gen.init(spec)
        return gen.generateKey()
    }

    private fun encrypt(plainText: String): String {
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey())
        val iv = cipher.iv
        val ct = cipher.doFinal(plainText.toByteArray(StandardCharsets.UTF_8))
        val combined = ByteArray(1 + iv.size + ct.size)
        combined[0] = iv.size.toByte()
        System.arraycopy(iv, 0, combined, 1, iv.size)
        System.arraycopy(ct, 0, combined, 1 + iv.size, ct.size)
        return Base64.encodeToString(combined, Base64.NO_WRAP)
    }

    private fun decrypt(encoded: String): String? = runCatching {
        val combined = Base64.decode(encoded, Base64.NO_WRAP)
        val ivLen = combined[0].toInt() and 0xFF
        val iv = combined.copyOfRange(1, 1 + ivLen)
        val ct = combined.copyOfRange(1 + ivLen, combined.size)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), GCMParameterSpec(128, iv))
        String(cipher.doFinal(ct), StandardCharsets.UTF_8)
    }.getOrNull()

    companion object {
        const val DEFAULT_SERVER_URL = "https://relay.example.com"
        const val DEFAULT_SHARE_DOMAIN = ""

        private const val PREFS_NAME = "cf_textrelay_secure_v2"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "cf_textrelay_session_aes_gcm_v1"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"

        private const val KEY_ENC_TOKEN = "enc_session_token"
        private const val KEY_SESSION_ID = "session_id"
        private const val KEY_SERVER_URL = "server_url"
        private const val KEY_SHARE_DOMAIN = "share_domain"
        private const val KEY_THEME = "theme_pref"
        private const val KEY_LAST_ETAG = "last_etag"
        private const val KEY_PASSWORD_HASHED = "password_hashed"
    }
}
