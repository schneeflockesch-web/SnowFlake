package com.snowflake.app.ui.achievements

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.GridItemSpan
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.snowflake.app.R
import com.snowflake.app.domain.Achievements

@Composable
fun AchievementsScreen(unlocked: Set<String>, streak: Int) {
    LazyVerticalGrid(
        columns = GridCells.Adaptive(100.dp),
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        item(span = { GridItemSpan(maxLineSpan) }) {
            val count = Achievements.all.count { it.id in unlocked }
            Text("Получено $count из ${Achievements.all.size}. Дней подряд с целью: $streak.")
        }
        items(Achievements.all, key = { it.id }) { achievement ->
            val earned = achievement.id in unlocked
            val tint = if (earned) MaterialTheme.colorScheme.onBackground else MaterialTheme.colorScheme.secondary.copy(alpha = 0.5f)
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        painterResource(if (earned) R.drawable.ic_snowflake else R.drawable.ic_snowflake_thin),
                        contentDescription = if (earned) "Получено" else "Закрыто",
                        modifier = Modifier.size(80.dp),
                        tint = tint,
                    )
                    Surface(shape = CircleShape, color = MaterialTheme.colorScheme.background, contentColor = tint) {
                        Text(achievement.badge, Modifier.padding(6.dp), style = MaterialTheme.typography.labelMedium)
                    }
                }
                Text(achievement.title, textAlign = TextAlign.Center, style = MaterialTheme.typography.bodySmall, color = tint)
            }
        }
    }
}
