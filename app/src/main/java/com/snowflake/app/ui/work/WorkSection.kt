package com.snowflake.app.ui.work

import androidx.compose.foundation.layout.Column
import androidx.compose.material3.Tab
import androidx.compose.material3.TabRow
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.Color
import com.snowflake.app.ui.tax.TaxScreen

/** Вкладка «Работа»: заказы с заработком и отдельно налог. */
@Composable
fun WorkSection() {
    var page by rememberSaveable { mutableIntStateOf(0) }
    Column {
        TabRow(selectedTabIndex = page, containerColor = Color.Transparent) {
            listOf("Заказы", "Налог").forEachIndexed { index, title ->
                Tab(selected = page == index, onClick = { page = index }, text = { Text(title) })
            }
        }
        if (page == 0) WorkScreen() else TaxScreen()
    }
}
