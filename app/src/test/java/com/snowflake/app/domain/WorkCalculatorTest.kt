package com.snowflake.app.domain

import java.time.LocalDate
import java.time.YearMonth
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class WorkCalculatorTest {
    private val today = LocalDate.of(2026, 12, 25) // пятница

    @Test
    fun goalsAreInheritedFromEarlierDay() {
        val days = listOf(
            WorkDay(today.minusDays(3), Goals(orders = 10)),
            WorkDay(today.minusDays(1), orders = 4),
            WorkDay(today.plusDays(2), Goals(orders = 20)),
        )
        assertEquals(10, WorkCalculator.dayGoals(days, today).orders)
        assertEquals(Goals(), WorkCalculator.dayGoals(days, today.minusDays(10)))
    }

    @Test
    fun monthGoalsAreInherited() {
        val goals = mapOf(YearMonth.of(2026, 10) to Goals(orders = 200))
        assertEquals(200, WorkCalculator.monthGoals(goals, YearMonth.of(2026, 12)).orders)
        assertEquals(0, WorkCalculator.monthGoals(goals, YearMonth.of(2026, 9)).orders)
    }

    @Test
    fun ordersAreCountedByPeriod() {
        val days = listOf(0L, 4L, 5L, 25L).mapIndexed { i, ago ->
            WorkDay(today.minusDays(ago), orders = listOf(1, 10, 100, 1000)[i])
        }
        assertEquals(OrderCounts(1, 11, 111), WorkCalculator.orderCounts(days, today))
    }

    @Test
    fun calendarStartsOnMonday() {
        val cells = WorkCalculator.calendarCells(YearMonth.of(2026, 12)) // 1 декабря — вторник
        assertNull(cells[0])
        assertEquals(LocalDate.of(2026, 12, 1), cells[1])
        assertEquals(35, cells.size)
    }

    @Test
    fun percentAndShare() {
        assertEquals(0, WorkCalculator.percent(5, 0))
        assertEquals(150, WorkCalculator.percent(15, 10))
        assertEquals(99, WorkCalculator.share(999, 10))
    }
}
