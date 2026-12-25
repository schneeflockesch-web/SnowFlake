package com.snowflake.app.domain

import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class SavingsCalculatorTest {
    private val today = LocalDate.of(2026, 12, 25) // пятница

    private fun op(type: OperationType, amount: Long, daysAgo: Long, category: String = "Прочее") =
        Operation(type = type, amount = amount, category = category, date = today.minusDays(daysAgo))

    private fun saving(amount: Long, daysAgo: Long) = op(OperationType.SAVING, amount, daysAgo)

    @Test
    fun emptyHistoryGivesZeroForecast() {
        val forecast = SavingsCalculator.forecast(emptyList(), today)
        assertEquals(0, forecast.monthlyRate)
        assertTrue(forecast.points.all { it.amount == 0L })
    }

    @Test
    fun shortHistoryIsSpreadOverThirtyDays() {
        val forecast = SavingsCalculator.forecast(listOf(saving(3000, 0)), today)
        assertEquals(3000, forecast.monthlyRate)
        assertEquals(listOf(6000L, 12000L, 21000L, 39000L), forecast.points.map { it.amount })
        assertTrue(forecast.isRough)
    }

    @Test
    fun onlyLastNinetyDaysAffectRate() {
        val forecast = SavingsCalculator.forecast(listOf(saving(9000, 200), saving(9000, 10)), today)
        assertEquals(3000, forecast.monthlyRate)
        assertEquals(21000, forecast.points.first().amount)
        assertFalse(forecast.isRough)
    }

    @Test
    fun periodTotalsStartOnMondayAndFirstDayOfMonth() {
        val stats = SavingsCalculator.stats(
            listOf(saving(1, 0), saving(10, 4), saving(100, 5), saving(1000, 25)),
            today,
        )
        assertEquals(1, stats.savedToday)
        assertEquals(11, stats.savedWeek)
        assertEquals(111, stats.savedMonth)
        assertEquals(1111, stats.balance)
    }

    @Test
    fun expensesAreGroupedForCurrentMonth() {
        val stats = SavingsCalculator.stats(
            listOf(
                op(OperationType.EXPENSE, 100, 1, "Еда"),
                op(OperationType.EXPENSE, 200, 2, "Еда"),
                op(OperationType.EXPENSE, 500, 3, "Жильё"),
                op(OperationType.EXPENSE, 900, 40, "Еда"),
                op(OperationType.INCOME, 5000, 0),
            ),
            today,
        )
        assertEquals(listOf("Жильё" to 500L, "Еда" to 300L), stats.expensesByCategory)
        assertEquals(5000, stats.totalEarned)
        assertEquals(800, stats.months.last().spent)
        assertEquals(900, stats.months[4].spent)
        assertEquals(0, stats.balance)
    }
}
