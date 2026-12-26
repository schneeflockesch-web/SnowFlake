package com.snowflake.app.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.Settings
import com.snowflake.app.data.local.AchievementEntity
import com.snowflake.app.domain.Achievements
import com.snowflake.app.domain.Motivation
import com.snowflake.app.domain.model.OperationType
import com.snowflake.app.notifications.Reminders
import java.time.LocalDate
import com.snowflake.app.domain.PinLock
import android.os.SystemClock
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

data class AppState(
    val settings: Settings = Settings(snow = false),
    val streak: Int = 0,
    val phrase: String = "",
    val unlocked: Set<String> = emptySet(),
)

class AppViewModel(private val app: SnowflakeApplication) : ViewModel() {
    private val locator = app.locator
    private val _state = MutableStateFlow(AppState())
    val state = _state.asStateFlow()

    /** Растёт при каждом поводе для снежной вспышки. */
    private val _celebration = MutableStateFlow(0)
    val celebration = _celebration.asStateFlow()

    private var previousGoals: Pair<Boolean, Boolean>? = null

    val pin = locator.settings.pin.stateIn(viewModelScope, SharingStarted.Eagerly, null)

    /** null, пока не прочитано, есть ли пароль: до этого данные не показываются. */
    private val _locked = MutableStateFlow<Boolean?>(null)
    val locked = _locked.asStateFlow()
    private var leftAt: Long? = null

    fun onLeave() {
        leftAt = SystemClock.elapsedRealtime()
    }

    fun onReturn() {
        val left = leftAt ?: return
        leftAt = null
        if (pin.value != null && SystemClock.elapsedRealtime() - left > RELOCK_AFTER_MS) _locked.value = true
    }

    fun unlock() {
        _locked.value = false
    }

    fun setPin(code: String, question: String, answer: String) {
        viewModelScope.launch { locator.settings.setPin(PinLock.create(code, question, answer)) }
    }

    fun removePin() {
        viewModelScope.launch { locator.settings.setPin(null) }
    }

    init {
        viewModelScope.launch { _locked.value = locator.settings.pin.first() != null }
        viewModelScope.launch {
            var wasReached: Boolean? = null
            combine(locator.operations.operations, locator.settings.goal) { operations, goal ->
                val saved = operations.filter { it.type == OperationType.SAVING }.sumOf { it.amount }
                goal != null && saved >= goal.target
            }.collect { reached ->
                if (wasReached == false && reached) _celebration.value++
                wasReached = reached
            }
        }
        viewModelScope.launch { Reminders.schedule(app, locator.settings.values.first(), replace = false) }
        viewModelScope.launch {
            combine(
                locator.work.days,
                locator.work.monthGoals,
                locator.operations.operations,
                locator.achievements.observeIds(),
                locator.settings.values,
            ) { days, monthGoals, operations, stored, settings ->
                val today = LocalDate.now()
                val summary = Achievements.summary(days, monthGoals, operations, today)
                val saved = operations
                    .filter { it.type == OperationType.SAVING && it.date == today }
                    .sumOf { it.amount }
                val orders = days.firstOrNull { it.date == today }?.orders ?: 0
                val mood = Motivation.mood(orders, saved, summary.todayMet)
                val state = AppState(settings, summary.streak, Motivation.phrase(mood, today), stored.toSet())
                Triple(state, summary, summary.earned - stored.toSet())
            }.flowOn(Dispatchers.Default).collect { (state, summary, fresh) ->
                _state.value = state
                val goals = summary.todayMet to summary.monthMet
                val before = previousGoals
                previousGoals = goals
                val reached = before != null && (goals.first && !before.first || goals.second && !before.second)
                if (fresh.isNotEmpty()) {
                    val now = System.currentTimeMillis()
                    locator.achievements.insert(fresh.map { AchievementEntity(it, now) })
                }
                if (reached || fresh.isNotEmpty()) _celebration.value++
            }
        }
    }

    fun update(settings: Settings) {
        val old = state.value.settings
        viewModelScope.launch {
            locator.settings.save(settings)
            val timeChanged = old.reminders != settings.reminders ||
                old.hour != settings.hour || old.minute != settings.minute
            if (timeChanged) Reminders.schedule(app, settings, replace = true)
        }
    }

    fun resetData() {
        viewModelScope.launch {
            previousGoals = null
            locator.resetData()
            locator.settings.setGoal(null)
        }
    }

    companion object {
        private const val RELOCK_AFTER_MS = 30_000L

        val Factory = viewModelFactory {
            initializer { AppViewModel(this[APPLICATION_KEY] as SnowflakeApplication) }
        }
    }
}
