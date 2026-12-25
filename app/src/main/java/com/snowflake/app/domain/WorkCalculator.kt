package com.snowflake.app.domain

import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.temporal.TemporalAdjusters

data class Goals(val orders: Int = 0, val earnings: Long = 0, val save: Long = 0) {
    val isEmpty get() = orders == 0 && earnings == 0L && save == 0L
}

data class WorkDay(val date: LocalDate, val goals: Goals = Goals(), val orders: Int = 0)

data class OrderCounts(val today: Int, val week: Int, val month: Int)

object WorkCalculator {
    /** Цели даты; если их не задавали, действуют последние заданные до неё. */
    fun dayGoals(days: List<WorkDay>, date: LocalDate): Goals =
        days.filter { !it.date.isAfter(date) && !it.goals.isEmpty }.maxByOrNull { it.date }?.goals ?: Goals()

    fun monthGoals(goals: Map<YearMonth, Goals>, month: YearMonth): Goals =
        goals.filterKeys { !it.isAfter(month) }.maxByOrNull { it.key }?.value ?: Goals()

    fun orderCounts(days: List<WorkDay>, today: LocalDate): OrderCounts {
        val weekStart = today.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        fun sumFrom(from: LocalDate) =
            days.filter { !it.date.isBefore(from) && !it.date.isAfter(today) }.sumOf { it.orders }
        return OrderCounts(sumFrom(today), sumFrom(weekStart), sumFrom(today.withDayOfMonth(1)))
    }

    /** Ячейки месяца по неделям с понедельника; null — пустая ячейка. */
    fun calendarCells(month: YearMonth): List<LocalDate?> {
        val blanks = month.atDay(1).dayOfWeek.value - 1
        val cells = List<LocalDate?>(blanks) { null } + (1..month.lengthOfMonth()).map { month.atDay(it) }
        return cells + List((7 - cells.size % 7) % 7) { null }
    }

    fun percent(done: Long, goal: Long): Int = if (goal <= 0) 0 else (done * 100 / goal).toInt()

    fun share(amount: Long, percent: Int): Long = amount * percent / 100
}
