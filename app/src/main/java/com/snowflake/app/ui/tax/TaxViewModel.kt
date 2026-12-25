package com.snowflake.app.ui.tax

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.OperationRepository
import com.snowflake.app.data.TaxRepository
import com.snowflake.app.domain.DayTax
import com.snowflake.app.domain.TaxCalculator
import com.snowflake.app.domain.TaxReport
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class TaxUiState(val date: LocalDate, val report: TaxReport, val history: List<DayTax>)

class TaxViewModel(private val repository: TaxRepository, operations: OperationRepository) : ViewModel() {
    private val selected = MutableStateFlow(LocalDate.now())

    val state = combine(repository.taxes, operations.operations, selected) { taxes, ops, date ->
        TaxUiState(date, TaxCalculator.report(taxes, ops, date), taxes)
    }.flowOn(Dispatchers.Default).stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    fun select(date: LocalDate) {
        selected.value = minOf(date, LocalDate.now())
    }

    fun set(date: LocalDate, kopecks: Long) {
        viewModelScope.launch { repository.set(date, kopecks) }
    }

    companion object {
        val Factory = viewModelFactory {
            initializer {
                val locator = (this[APPLICATION_KEY] as SnowflakeApplication).locator
                TaxViewModel(locator.taxes, locator.operations)
            }
        }
    }
}
