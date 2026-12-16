package com.cftextrelay.app

import android.app.Application
import coil3.ImageLoader
import coil3.PlatformContext
import coil3.SingletonImageLoader
import coil3.disk.DiskCache
import coil3.disk.directory
import coil3.memory.MemoryCache
import coil3.network.okhttp.OkHttpNetworkFetcherFactory
import coil3.request.crossfade
import com.cftextrelay.app.data.RelayRepository
import com.cftextrelay.app.data.local.RelayCacheDb
import com.cftextrelay.app.data.local.SecurePrefs
import com.cftextrelay.app.data.remote.RelayApiClient
import java.io.File

class TextRelayApp : Application(), SingletonImageLoader.Factory {

    lateinit var repository: RelayRepository
        private set

    override fun onCreate() {
        super.onCreate()
        val prefs = SecurePrefs(this)
        val cacheDb = RelayCacheDb(this)
        val api = RelayApiClient(prefs)
        repository = RelayRepository(
            appContext = this,
            prefs = prefs,
            cacheDb = cacheDb,
            api = api,
        )
    }

    override fun newImageLoader(context: PlatformContext): ImageLoader {
        return ImageLoader.Builder(context)
            .components {
                add(OkHttpNetworkFetcherFactory(callFactory = { repository.api.httpClient }))
            }
            .memoryCache {
                MemoryCache.Builder()
                    .maxSizePercent(context, 0.25)
                    .build()
            }
            .diskCache {
                DiskCache.Builder()
                    .directory(File(cacheDir, "relay_image_cache"))
                    .maxSizeBytes(128L * 1024L * 1024L)
                    .build()
            }
            .crossfade(true)
            .build()
    }
}
