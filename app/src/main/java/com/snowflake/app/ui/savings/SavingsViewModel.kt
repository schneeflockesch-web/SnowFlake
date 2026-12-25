package com.snowflake.app.ui.savings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.OperationRepository
import com.snowflake.app.domain.SavingsCalculator
import com.snowflake.app.domain.SavingsStats
import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

data class SavingsUiState(val stats: SavingsStats, val operations: List<Operation>)

class SavingsViewModel(private val repository: OperationRepository) : ViewModel() {
    /** null — данные ещё загружаются. */
    val state: StateFlow<SavingsUiState?> = repository.operations
        .map { SavingsUiState(SavingsCalculator.stats(it, LocalDate.now()), it) }
        .flowOn(Dispatchers.Default)
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), null)

    private val _editing = MutableStateFlow<Operation?>(null)
    val editing = _editing.asStateFlow()

    fun add(type: OperationType) {
        _editing.value = Operation(
            type = type,
            amount = 0,
            category = Categories.forType(type).first(),
            date = LocalDate.now(),
        )
    }

    fun edit(operation: Operation) {
        _editing.value = operation
    }

    fun dismiss() {
        _editing.value = null
    }

    fun save(operation: Operation) {
        dismiss()
        viewModelScope.launch { repository.save(operation) }
    }

    fun delete(id: Long) {
        dismiss()
        viewModelScope.launch { repository.delete(id) }
    }

    companion object {
        val Factory = viewModelFactory {
            initializer {
                val app = this[APPLICATION_KEY] as SnowflakeApplication
                SavingsViewModel(app.locator.operations)
            }
        }
    }
}
