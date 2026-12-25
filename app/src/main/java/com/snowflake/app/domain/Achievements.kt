package com.snowflake.app.domain

import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import java.time.YearMonth

enum class Metric { ORDERS, SAVED, STREAK, DAY_GOALS, MONTH_GOALS }

data class Achievement(val id: String, val title: String, val badge: String, val metric: Metric, val target: Long)

data class ProgressSummary(
    val todayMet: Boolean,
    val monthMet: Boolean,
    val streak: Int,
    val earned: Set<String>,
)

object Achievements {
    val all = listOf(
        Achievement("orders_1", "Первый заказ", "1", Metric.ORDERS, 1),
        Achievement("orders_10", "10 заказов", "10", Metric.ORDERS, 10),
        Achievement("orders_100", "100 заказов", "100", Metric.ORDERS, 100),
        Achievement("orders_500", "500 заказов", "500", Metric.ORDERS, 500),
        Achievement("saved_1k", "Отложена\n1\u00a0000\u00a0₽", "1к", Metric.SAVED, 1_000),
        Achievement("saved_10k", "Отложено\n10\u00a0000\u00a0₽", "10к", Metric.SAVED, 10_000),
        Achievement("saved_50k", "Отложено\n50\u00a0000\u00a0₽", "50к", Metric.SAVED, 50_000),
        Achievement("day_goal", "Первая цель дня", "✓", Metric.DAY_GOALS, 1),
        Achievement("month_goal", "Первая цель месяца", "★", Metric.MONTH_GOALS, 1),
        Achievement("streak_3", "3 дня подряд", "3", Metric.STREAK, 3),
        Achievement("streak_7", "7 дней подряд", "7", Metric.STREAK, 7),
        Achievement("streak_30", "30 дней подряд", "30", Metric.STREAK, 30),
    )

    /** Цель выполнена, если задана хотя бы одна и достигнуты все заданные. */
    private fun met(goals: Goals, orders: Int, earnings: Long, saved: Long) =
        !goals.isEmpty && orders >= goals.orders && earnings >= goals.earnings && saved >= goals.save

    fun summary(
        days: List<WorkDay>,
        monthGoals: Map<YearMonth, Goals>,
        operations: List<Operation>,
        today: LocalDate,
    ): ProgressSummary {
        val past = days.filter { !it.date.isAfter(today) }
        val ops = operations.filter { !it.date.isAfter(today) }
        val saved = ops.filter { it.type == OperationType.SAVING }
        val delivery = ops.filter { it.type == OperationType.INCOME && it.category in Categories.work }
        val savedByDay = saved.groupBy { it.date }.mapValues { e -> e.value.sumOf { it.amount } }
        val earnedByDay = delivery.groupBy { it.date }.mapValues { e -> e.value.sumOf { it.amount } }
        val ordersByDay = past.associate { it.date to it.orders }

        val start = (past.map { it.date } + ops.map { it.date }).minOrNull() ?: today
        var run = 0
        var best = 0
        var metDays = 0
        var streak = 0
        var date = start
        while (!date.isAfter(today)) {
            val isMet = met(
                WorkCalculator.dayGoals(days, date),
                ordersByDay[date] ?: 0,
                earnedByDay[date] ?: 0,
                savedByDay[date] ?: 0,
            )
            if (isMet) {
                run++
                metDays++
                best = maxOf(best, run)
            } else if (date != today) {
                run = 0 // незаконченный сегодняшний день серию не прерывает
            }
            streak = run
            date = date.plusDays(1)
        }

        fun monthMet(month: YearMonth) = met(
            WorkCalculator.monthGoals(monthGoals, month),
            past.filter { YearMonth.from(it.date) == month }.sumOf { it.orders },
            delivery.filter { YearMonth.from(it.date) == month }.sumOf { it.amount },
            saved.filter { YearMonth.from(it.date) == month }.sumOf { it.amount },
        )
        val months = (past.map { YearMonth.from(it.date) } + ops.map { YearMonth.from(it.date) }).toSet()

        val values = mapOf(
            Metric.ORDERS to past.sumOf { it.orders }.toLong(),
            Metric.SAVED to saved.sumOf { it.amount },
            Metric.STREAK to best.toLong(),
            Metric.DAY_GOALS to metDays.toLong(),
            Metric.MONTH_GOALS to months.count(::monthMet).toLong(),
        )
        return ProgressSummary(
            todayMet = met(
                WorkCalculator.dayGoals(days, today),
                ordersByDay[today] ?: 0,
                earnedByDay[today] ?: 0,
                savedByDay[today] ?: 0,
            ),
            monthMet = monthMet(YearMonth.from(today)),
            streak = streak,
            earned = all.filter { values.getValue(it.metric) >= it.target }.map { it.id }.toSet(),
        )
    }
}
