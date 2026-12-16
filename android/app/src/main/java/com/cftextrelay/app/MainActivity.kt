package com.cftextrelay.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.size
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.cftextrelay.app.data.model.ThemePreference
import com.cftextrelay.app.ui.AuthStage
import com.cftextrelay.app.ui.RelayViewModel
import com.cftextrelay.app.ui.components.HudToastOverlay
import com.cftextrelay.app.ui.screens.AuthLockScreen
import com.cftextrelay.app.ui.screens.MainWorkspaceScreen
import com.cftextrelay.app.ui.theme.LocalRelayColors
import com.cftextrelay.app.ui.theme.TextRelayTheme

class MainActivity : ComponentActivity() {
    private val viewModel: RelayViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        setContent {
            val state by viewModel.uiState.collectAsStateWithLifecycle()
            val systemDark = isSystemInDarkTheme()
            val isDark = when (state.themePreference) {
                ThemePreference.SYSTEM -> systemDark
                ThemePreference.LIGHT -> false
                ThemePreference.DARK -> true
            }

            LaunchedEffect(isDark) {
                val transparent = Color.Transparent.toArgb()
                enableEdgeToEdge(
                    statusBarStyle = if (isDark) {
                        SystemBarStyle.dark(transparent)
                    } else {
                        SystemBarStyle.light(transparent, transparent)
                    },
                    navigationBarStyle = if (isDark) {
                        SystemBarStyle.dark(transparent)
                    } else {
                        SystemBarStyle.light(transparent, transparent)
                    },
                )
            }

            TextRelayTheme(preference = state.themePreference) {
                val c = LocalRelayColors.current
                Box(modifier = Modifier.fillMaxSize()) {
                    when (state.authStage) {
                        AuthStage.CHECKING -> {
                            Box(
                                modifier = Modifier.fillMaxSize().background(c.canvas),
                                contentAlignment = Alignment.Center,
                            ) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(26.dp),
                                    strokeWidth = 2.5.dp,
                                    color = c.accent,
                                )
                            }
                        }
                        AuthStage.LOCKED -> {
                            AuthLockScreen(
                                initialServerUrl = state.serverUrl,
                                isBusy = state.loginBusy,
                                errorText = state.loginError,
                                onLogin = viewModel::login,
                            )
                        }
                        AuthStage.AUTHENTICATED -> {
                            MainWorkspaceScreen(state = state, vm = viewModel)
                        }
                    }

                    HudToastOverlay(
                        toast = state.toast,
                        onDismiss = viewModel::dismissToast,
                        onOpenSavedFile = { saved -> viewModel.openSavedFile(this@MainActivity, saved) },
                        modifier = Modifier.align(Alignment.TopCenter),
                    )
                }
            }
        }
    }

    override fun onStart() {
        super.onStart()
        viewModel.onForegroundResume()
    }

    override fun onStop() {
        super.onStop()
        viewModel.onBackgroundPause()
    }
}
