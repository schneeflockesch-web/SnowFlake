package com.snowflake.app.domain

import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MotivationTest {
    private val today = LocalDate.of(2026, 12, 25)

    private fun day(ago: Long, orders: Int) = WorkDay(today.minusDays(ago), Goals(orders = 5), orders)

    private fun summary(days: List<WorkDay>, ops: List<Operation> = emptyList()) =
        Achievements.summary(days, emptyMap(), ops, today)

    @Test
    fun phrasePoolHasFifteenToTwentyItems() {
        assertTrue(Motivation.phrases.values.sumOf { it.size } in 15..20)
    }

    @Test
    fun unfinishedTodayKeepsStreak() {
        val result = summary(listOf(day(2, 5), day(1, 6), day(0, 1)))
        assertEquals(2, result.streak)
        assertFalse(result.todayMet)
    }

    @Test
    fun missedDayBreaksStreak() {
        assertEquals(1, summary(listOf(day(3, 5), day(1, 5))).streak)
    }

    @Test
    fun achievementsFollowOrdersAndSavings() {
        val saving = Operation(type = OperationType.SAVING, amount = 1000, category = "Накопления", date = today)
        val result = summary(listOf(day(0, 10)), listOf(saving))
        assertEquals(setOf("orders_1", "orders_10", "saved_1k", "day_goal"), result.earned)
    }

    @Test
    fun emptyDataEarnsNothing() {
        assertTrue(summary(emptyList()).earned.isEmpty())
    }

    @Test
    fun reminderDelayRollsOverToTomorrow() {
        val now = LocalDateTime.of(2026, 12, 25, 20, 0)
        assertEquals(Duration.ofHours(1), Motivation.delayUntil(now, 21, 0))
        assertEquals(Duration.ofHours(23), Motivation.delayUntil(now, 19, 0))
        assertEquals(Duration.ofHours(24), Motivation.delayUntil(now, 20, 0))
    }
}
