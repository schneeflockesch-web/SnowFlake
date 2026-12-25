package com.snowflake.app.domain

import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.ChronoUnit
import java.time.temporal.TemporalAdjusters

data class ForecastPoint(val months: Int, val amount: Long)

data class Forecast(
    val monthlyRate: Long,
    val points: List<ForecastPoint>,
    /** Истории меньше 30 дней, прогноз приблизительный. */
    val isRough: Boolean,
)

data class MonthTotal(val month: YearMonth, val saved: Long, val spent: Long)

data class SavingsStats(
    val balance: Long,
    val savedToday: Long,
    val savedWeek: Long,
    val savedMonth: Long,
    val totalEarned: Long,
    val expensesByCategory: List<Pair<String, Long>>,
    val months: List<MonthTotal>,
    val forecast: Forecast,
)

object SavingsCalculator {
    private const val MIN_WINDOW = 30L
    private const val MAX_WINDOW = 90L
    val horizons = listOf(1, 3, 6, 12)

    /**
     * Темп = пополнения за последние 90 дней (или с первого пополнения),
     * делённые на длину периода (не меньше 30 дней) и умноженные на 30.
     */
    fun forecast(operations: List<Operation>, today: LocalDate): Forecast {
        val savings = operations.filter { it.type == OperationType.SAVING && !it.date.isAfter(today) }
        val balance = savings.sumOf { it.amount }
        val first = savings.minOfOrNull { it.date }
        val history = if (first == null) 0L else ChronoUnit.DAYS.between(first, today) + 1
        val window = history.coerceIn(MIN_WINDOW, MAX_WINDOW)
        val from = today.minusDays(window - 1)
        val rate = savings.filter { !it.date.isBefore(from) }.sumOf { it.amount } * 30 / window
        return Forecast(
            monthlyRate = rate,
            points = horizons.map { ForecastPoint(it, balance + rate * it) },
            isRough = history < MIN_WINDOW,
        )
    }

    fun stats(operations: List<Operation>, today: LocalDate): SavingsStats {
        val actual = operations.filter { !it.date.isAfter(today) }
        val savings = actual.filter { it.type == OperationType.SAVING }
        val weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        val month = YearMonth.from(today)
        fun savedSince(from: LocalDate) = savings.filter { !it.date.isBefore(from) }.sumOf { it.amount }

        val byCategory = actual
            .filter { it.type == OperationType.EXPENSE && YearMonth.from(it.date) == month }
            .groupBy { it.category }
            .map { (category, list) -> category to list.sumOf { it.amount } }
            .sortedByDescending { it.second }

        val months = (5 downTo 0).map { back ->
            val m = month.minusMonths(back.toLong())
            val inMonth = actual.filter { YearMonth.from(it.date) == m }
            MonthTotal(
                month = m,
                saved = inMonth.filter { it.type == OperationType.SAVING }.sumOf { it.amount },
                spent = inMonth.filter { it.type == OperationType.EXPENSE }.sumOf { it.amount },
            )
        }

        return SavingsStats(
            balance = savings.sumOf { it.amount },
            savedToday = savedSince(today),
            savedWeek = savedSince(weekStart),
            savedMonth = savedSince(month.atDay(1)),
            totalEarned = actual.filter { it.type == OperationType.INCOME }.sumOf { it.amount },
            expensesByCategory = byCategory,
            months = months,
            forecast = forecast(operations, today),
        )
    }
}
