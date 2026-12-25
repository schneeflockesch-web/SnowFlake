package com.snowflake.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.snowflake.app.ui.AppViewModel
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.snowflake.app.ui.SnowflakeApp
import com.snowflake.app.ui.theme.SnowflakeTheme

class MainActivity : ComponentActivity() {
    private val appViewModel: AppViewModel by viewModels { AppViewModel.Factory }

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
        super.onCreate(savedInstanceState)
        if (CrashReport.show(this)) return
        enableEdgeToEdge()
        setContent {
            val app by appViewModel.state.collectAsStateWithLifecycle()
            val dark = app.settings.darkTheme
            LaunchedEffect(dark) {
                val transparent = android.graphics.Color.TRANSPARENT
                val bars = if (dark) SystemBarStyle.dark(transparent) else SystemBarStyle.light(transparent, transparent)
                enableEdgeToEdge(statusBarStyle = bars, navigationBarStyle = bars)
            }
            SnowflakeTheme(darkTheme = dark) {
                SnowflakeApp(appViewModel)
            }
        }
    }
}
