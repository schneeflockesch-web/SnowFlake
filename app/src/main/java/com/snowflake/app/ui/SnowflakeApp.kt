package com.snowflake.app.ui

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.snowflake.app.R
import com.snowflake.app.ui.achievements.AchievementsScreen
import com.snowflake.app.ui.components.FallingSnow
import com.snowflake.app.ui.components.SnowBurst
import com.snowflake.app.ui.components.WinterBackground
import com.snowflake.app.ui.fraud.FraudScreen
import com.snowflake.app.ui.components.Snowflake
import com.snowflake.app.ui.savings.SavingsScreen
import com.snowflake.app.ui.settings.PinCard
import com.snowflake.app.ui.settings.SettingsScreen
import com.snowflake.app.ui.work.WorkSection

private enum class Tab(val route: String, @StringRes val title: Int, val icon: Int) {
    Savings("savings", R.string.tab_savings, R.drawable.ic_savings),
    Work("work", R.string.tab_work, R.drawable.ic_work),
    Fraud("fraud", R.string.tab_fraud, R.drawable.ic_fraud),
}

private const val ACHIEVEMENTS = "achievements"
private const val SETTINGS = "settings"

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SnowflakeApp(appViewModel: AppViewModel) {
    val app by appViewModel.state.collectAsStateWithLifecycle()
    val celebration by appViewModel.celebration.collectAsStateWithLifecycle()
    val navController = rememberNavController()
    val backStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = backStackEntry?.destination?.route
    val extraScreen = currentRoute == ACHIEVEMENTS || currentRoute == SETTINGS

    Box(Modifier.fillMaxSize()) {
        WinterBackground(app.settings.darkTheme)
        if (app.settings.snow) FallingSnow()
        Scaffold(
            containerColor = Color.Transparent,
            contentColor = MaterialTheme.colorScheme.onBackground,
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(containerColor = Color.Transparent),
                    navigationIcon = {
                        if (extraScreen) {
                            IconButton(onClick = { navController.popBackStack() }) {
                                Icon(painterResource(R.drawable.ic_back), contentDescription = "Назад")
                            }
                        }
                    },
                    title = {
                        when (currentRoute) {
                            ACHIEVEMENTS -> Text("Достижения")
                            SETTINGS -> Text("Настройки")
                            else -> Text(
                                stringResource(R.string.app_name).uppercase(),
                                style = MaterialTheme.typography.titleSmall,
                                letterSpacing = 4.sp,
                            )
                        }
                    },
                    actions = {
                        if (!extraScreen) {
                            IconButton(onClick = { navController.navigate(ACHIEVEMENTS) { launchSingleTop = true } }) {
                                Icon(painterResource(R.drawable.ic_star), contentDescription = "Достижения")
                            }
                            IconButton(onClick = { navController.navigate(SETTINGS) { launchSingleTop = true } }) {
                                Icon(painterResource(R.drawable.ic_snowflake), contentDescription = "Настройки")
                            }
                        }
                    },
                )
            },
            bottomBar = {
                if (!extraScreen) {
                    NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainerLowest.copy(alpha = 0.85f)) {
                        Tab.entries.forEach { tab ->
                            NavigationBarItem(
                                selected = currentRoute == tab.route,
                                onClick = {
                                    navController.navigate(tab.route) {
                                        popUpTo(navController.graph.findStartDestination().id) { saveState = true }
                                        launchSingleTop = true
                                        restoreState = true
                                    }
                                },
                                icon = { Icon(painterResource(tab.icon), contentDescription = null) },
                                label = { Text(stringResource(tab.title)) },
                            )
                        }
                    }
                }
            },
        ) { padding ->
            Column(Modifier.padding(padding)) {
                if (!extraScreen) Banner(app)
                NavHost(
                    navController = navController,
                    startDestination = Tab.Savings.route,
                    modifier = Modifier.weight(1f),
                ) {
                    composable(Tab.Savings.route) { SavingsScreen() }
                    composable(Tab.Work.route) { WorkSection() }
                    composable(Tab.Fraud.route) { FraudScreen() }
                    composable(ACHIEVEMENTS) { AchievementsScreen(app.unlocked, app.streak) }
                    composable(SETTINGS) {
                        SettingsScreen(app.settings, appViewModel::update, appViewModel::resetData) {
                            val lock by appViewModel.pin.collectAsStateWithLifecycle()
                            PinCard(lock, appViewModel::setPin, appViewModel::removePin)
                        }
                    }
                }
            }
        }
        SnowBurst(celebration)
    }
}

/** Фраза дня и серия: снежинка растёт и светлеет с каждым днём, до двух недель. */
@Composable
private fun Banner(app: AppState) {
    if (!app.settings.motivation && app.streak == 0) return
    val growth = app.streak.coerceAtMost(14) / 14f
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (app.streak > 0) {
            Snowflake(
                Modifier.size((20 + 20 * growth).dp),
                tint = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.4f + 0.6f * growth),
            )
            Text(" ${app.streak} дн.  ", style = MaterialTheme.typography.labelLarge)
        }
        if (app.settings.motivation) {
            Text(app.phrase, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.secondary)
        }
    }
}
