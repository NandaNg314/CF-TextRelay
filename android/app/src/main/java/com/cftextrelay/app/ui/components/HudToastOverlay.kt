package com.cftextrelay.app.ui.components

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.cftextrelay.app.data.SavedMediaResult
import com.cftextrelay.app.ui.HudToast
import com.cftextrelay.app.ui.ToastTone
import com.cftextrelay.app.ui.theme.LocalRelayColors

@Composable
fun HudToastOverlay(
    toast: HudToast?,
    onDismiss: () -> Unit,
    onOpenSavedFile: (SavedMediaResult) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val c = LocalRelayColors.current
    Box(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(top = 12.dp, start = 16.dp, end = 16.dp),
        contentAlignment = Alignment.TopCenter,
    ) {
        AnimatedVisibility(
            visible = toast != null,
            enter = fadeIn() + slideInVertically { -it / 2 },
            exit = fadeOut() + slideOutVertically { -it / 2 },
        ) {
            if (toast != null) {
                val dotColor = when (toast.tone) {
                    ToastTone.SUCCESS -> c.success
                    ToastTone.ERROR -> c.danger
                    ToastTone.DELETE -> c.warning
                    ToastTone.INFO -> c.accent
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = c.chromeBg,
                    border = BorderStroke(1.dp, c.cardBorder),
                    shadowElevation = 10.dp,
                    modifier = Modifier.clickable(onClick = onDismiss),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(dotColor),
                        )
                        Text(
                            text = toast.message,
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = c.textMain,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f, fill = false),
                        )
                        val savedTarget = toast.savedFile
                        val actionText = toast.actionLabel
                        if (savedTarget != null && !actionText.isNullOrBlank()) {
                            Surface(
                                onClick = {
                                    onDismiss()
                                    onOpenSavedFile(savedTarget)
                                },
                                shape = RoundedCornerShape(999.dp),
                                color = c.accent,
                            ) {
                                Text(
                                    text = actionText,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = Color.White,
                                    modifier = Modifier.padding(horizontal = 11.dp, vertical = 4.dp),
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
