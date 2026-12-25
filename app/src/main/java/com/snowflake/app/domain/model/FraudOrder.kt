package com.snowflake.app.domain.model

import java.time.LocalDateTime

data class FraudOrder(
    val id: Long = 0,
    val number: String = "",
    val address: String = "",
    val entrance: String = "",
    val apartment: String = "",
    val description: String = "",
    /** Когда создана заявка на фрод; null — не указано. */
    val createdAt: LocalDateTime? = null,
) {
    /** Номер любой длины до 20 цифр; запрещена только пустая запись. */
    val isValid get() = number.length <= MAX_NUMBER_LENGTH && number.all { it in '0'..'9' } &&
        listOf(number, address, entrance, apartment, description).any { it.isNotBlank() }

    fun matches(query: String): Boolean =
        query.isBlank() || number.contains(query.trim()) || address.contains(query.trim(), ignoreCase = true)

    companion object {
        const val MAX_NUMBER_LENGTH = 20
    }
}
