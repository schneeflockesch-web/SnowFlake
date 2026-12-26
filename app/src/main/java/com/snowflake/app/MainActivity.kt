package com.snowflake.app

import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Surface
import androidx.compose.ui.Modifier
import com.snowflake.app.ui.lock.LockScreen
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.snowflake.app.ui.AppViewModel
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.snowflake.app.ui.SnowflakeApp
import com.snowflake.app.ui.theme.SnowflakeTheme

class MainActivity : ComponentActivity() {
    private val appViewModel: AppViewModel by viewModels { AppViewModel.Factory }
    private var crashShown = false

    override fun onStart() {
        super.onStart()
        if (!crashShown) appViewModel.onReturn()
    }

    override fun onStop() {
        super.onStop()
        if (!crashShown && !isChangingConfigurations) appViewModel.onLeave()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        crashShown = CrashReport.show(this)
        if (crashShown) return
        enableEdgeToEdge()
        setContent {
            val app by appViewModel.state.collectAsStateWithLifecycle()
            val dark = app.settings.darkTheme
            LaunchedEffect(dark) {
                val transparent = android.graphics.Color.TRANSPARENT
                val bars = if (dark) SystemBarStyle.dark(transparent) else SystemBarStyle.light(transparent, transparent)
                enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
            }
            val locked by appViewModel.locked.collectAsStateWithLifecycle()
            val lock by appViewModel.pin.collectAsStateWithLifecycle()
            // Прячет содержимое в списке недавних приложений, не запрещая скриншоты.
            LaunchedEffect(lock) {
                if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(lock == null)
            }
            SnowflakeTheme(darkTheme = dark) {
                val current = lock
                when {
                    locked == null -> Surface(Modifier.fillMaxSize()) {}
                    locked == true && current != null -> LockScreen(
                        current,
                        onUnlock = appViewModel::unlock,
                        onForgot = {
                            appViewModel.removePin()
                            appViewModel.unlock()
                        },
                    )
                    else -> SnowflakeApp(appViewModel)
                }
            }
        }
    }
}
