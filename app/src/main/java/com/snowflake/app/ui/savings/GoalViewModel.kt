package com.snowflake.app.ui.savings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.SettingsRepository
import com.snowflake.app.domain.SavingsGoal
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class GoalViewModel(private val settings: SettingsRepository) : ViewModel() {
    val goal = settings.goal.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    fun set(goal: SavingsGoal?) {
        viewModelScope.launch { settings.setGoal(goal) }
    }

    companion object {
        val Factory = viewModelFactory {
            initializer { GoalViewModel((this[APPLICATION_KEY] as SnowflakeApplication).locator.settings) }
        }
    }
}
