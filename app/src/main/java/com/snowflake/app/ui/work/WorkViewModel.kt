package com.snowflake.app.ui.work

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.OperationRepository
import com.snowflake.app.data.SettingsRepository
import com.snowflake.app.data.WorkRepository
import com.snowflake.app.domain.Goals
import com.snowflake.app.domain.OrderCounts
import com.snowflake.app.domain.WorkCalculator
import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import java.time.YearMonth
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class Progress(val orders: Int, val earnings: Long, val saved: Long, val goals: Goals)

data class WorkUiState(
    val today: LocalDate,
    val month: YearMonth,
    val selected: LocalDate,
    val markedDays: Set<LocalDate>,
    val day: Progress,
    val monthProgress: Progress,
    val counts: OrderCounts,
    /** Заработок выбранного дня по записям. */
    val dayEarnings: List<Operation>,
)

sealed interface WorkDialog {
    data class DayGoals(val date: LocalDate, val current: Goals) : WorkDialog
    data class MonthGoals(val month: YearMonth, val current: Goals) : WorkDialog
    data class Orders(val date: LocalDate, val current: Int) : WorkDialog
    data class Earnings(val date: LocalDate) : WorkDialog
    data class SaveOffer(val date: LocalDate, val earned: Long) : WorkDialog
}

class WorkViewModel(
    private val work: WorkRepository,
    private val operations: OperationRepository,
    private val settings: SettingsRepository,
) : ViewModel() {
    private val selection = MutableStateFlow(LocalDate.now())

    val state: StateFlow<WorkUiState?> = combine(
        work.days, work.monthGoals, operations.operations, selection,
    ) { days, monthGoals, ops, selected ->
        val today = LocalDate.now()
        val month = YearMonth.from(selected)
        fun sum(type: OperationType, matches: (Operation) -> Boolean) =
            ops.filter { it.type == type && matches(it) }.sumOf { it.amount }
        val delivery = { op: Operation -> op.category in Categories.work }
        WorkUiState(
            today = today,
            month = month,
            selected = selected,
            markedDays = days.filter { it.orders > 0 }.map { it.date }.toSet(),
            day = Progress(
                orders = days.firstOrNull { it.date == selected }?.orders ?: 0,
                earnings = sum(OperationType.INCOME) { delivery(it) && it.date == selected },
                saved = sum(OperationType.SAVING) { it.date == selected },
                goals = WorkCalculator.dayGoals(days, selected),
            ),
            monthProgress = Progress(
                orders = days.filter { YearMonth.from(it.date) == month }.sumOf { it.orders },
                earnings = sum(OperationType.INCOME) { delivery(it) && YearMonth.from(it.date) == month },
                saved = sum(OperationType.SAVING) { YearMonth.from(it.date) == month },
                goals = WorkCalculator.monthGoals(monthGoals, month),
            ),
            counts = WorkCalculator.orderCounts(days, today),
            dayEarnings = ops.filter { it.type == OperationType.INCOME && delivery(it) && it.date == selected },
        )
    }.flowOn(Dispatchers.Default).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    val savePercent = settings.savePercent.stateIn(viewModelScope, SharingStarted.Eagerly, 10)

    private val _dialog = MutableStateFlow<WorkDialog?>(null)
    val dialog = _dialog.asStateFlow()

    fun select(date: LocalDate) {
        selection.value = date
    }

    fun shiftMonth(delta: Long) = selection.update { it.plusMonths(delta) }

    fun open(dialog: WorkDialog) {
        _dialog.value = dialog
    }

    fun dismiss() {
        _dialog.value = null
    }

    fun addOrders(date: LocalDate, delta: Int) {
        viewModelScope.launch { work.addOrders(date, delta) }
    }

    fun setOrders(date: LocalDate, orders: Int) {
        dismiss()
        viewModelScope.launch { work.setOrders(date, orders) }
    }

    fun setDayGoals(date: LocalDate, goals: Goals) {
        dismiss()
        viewModelScope.launch { work.setDayGoals(date, goals) }
    }

    fun setMonthGoals(month: YearMonth, goals: Goals) {
        dismiss()
        viewModelScope.launch { work.setMonthGoals(month, goals) }
    }

    /** Заработок записывается доходом в «Накоплениях», затем предлагается отложить часть. */
    fun addEarnings(date: LocalDate, amount: Long, category: String, description: String) {
        val note = if (category == Categories.OTHER_WORK) description.trim() else ""
        _dialog.value = WorkDialog.SaveOffer(date, amount)
        viewModelScope.launch {
            operations.save(
                Operation(type = OperationType.INCOME, amount = amount, category = category, date = date, note = note),
            )
        }
    }

    fun saveShare(offer: WorkDialog.SaveOffer, percent: Int) {
        dismiss()
        val amount = WorkCalculator.share(offer.earned, percent)
        viewModelScope.launch {
            settings.setSavePercent(percent)
            if (amount > 0) {
                operations.save(
                    Operation(
                        type = OperationType.SAVING,
                        amount = amount,
                        category = Categories.SAVING,
                        date = offer.date,
                        note = "$percent% от заработка",
                    ),
                )
            }
        }
    }

    companion object {
        val Factory = viewModelFactory {
            initializer {
                val locator = (this[APPLICATION_KEY] as SnowflakeApplication).locator
                WorkViewModel(locator.work, locator.operations, locator.settings)
            }
        }
    }
}
