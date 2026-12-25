package com.snowflake.app.domain.model

import java.time.LocalDate

enum class OperationType { INCOME, EXPENSE, SAVING }

/** Сумма хранится в целых рублях. */
data class Operation(
    val id: Long = 0,
    val type: OperationType,
    val amount: Long,
    val category: String,
    val date: LocalDate,
    val note: String = "",
)

object Categories {
    const val DELIVERY = "Доставка"
    const val TIPS = "Чаевые"
    const val OTHER_WORK = "Другая работа"

    /** Доходы, которые считаются заработком во вкладке «Работа». */
    val work = listOf(DELIVERY, TIPS, OTHER_WORK)
    val expense = listOf(
        "Еда", "Транспорт", "Связь",
        "Жильё", "Коммуналка", "Покупки для дома",
        "Здоровье", "Развлечения", "Прочее",
    )
    val income = work + "Прочее"
    const val SAVING = "Накопления"

    fun forType(type: OperationType): List<String> = when (type) {
        OperationType.EXPENSE -> expense
        OperationType.INCOME -> income
        OperationType.SAVING -> listOf(SAVING)
    }
}
