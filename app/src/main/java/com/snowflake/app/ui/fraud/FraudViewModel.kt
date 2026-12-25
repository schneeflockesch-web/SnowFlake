package com.snowflake.app.ui.fraud

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider.AndroidViewModelFactory.Companion.APPLICATION_KEY
import androidx.lifecycle.viewModelScope
import androidx.lifecycle.viewmodel.initializer
import androidx.lifecycle.viewmodel.viewModelFactory
import com.snowflake.app.SnowflakeApplication
import com.snowflake.app.data.FraudRepository
import com.snowflake.app.domain.model.FraudOrder
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch

class FraudViewModel(private val repository: FraudRepository) : ViewModel() {
    val orders = repository.orders.stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    private val _editing = MutableStateFlow<FraudOrder?>(null)
    val editing = _editing.asStateFlow()

    fun edit(order: FraudOrder) {
        _editing.value = order
    }

    fun dismiss() {
        _editing.value = null
    }

    fun save(order: FraudOrder) {
        dismiss()
        viewModelScope.launch { repository.save(order) }
    }

    fun delete(id: Long) {
        dismiss()
        viewModelScope.launch { repository.delete(id) }
    }

    companion object {
        val Factory = viewModelFactory {
            initializer { FraudViewModel((this[APPLICATION_KEY] as SnowflakeApplication).locator.fraud) }
        }
    }
}
