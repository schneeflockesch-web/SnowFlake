package com.snowflake.app.domain.model

data class FraudOrder(
    val id: Long = 0,
    val number: String = "",
    val address: String = "",
    val entrance: String = "",
    val apartment: String = "",
    val description: String = "",
) {
    val isValid get() = number.length == NUMBER_LENGTH && number.all { it in '0'..'9' }

    fun matches(query: String): Boolean =
        query.isBlank() || number.contains(query.trim()) || address.contains(query.trim(), ignoreCase = true)

    companion object {
        const val NUMBER_LENGTH = 11
    }
}
