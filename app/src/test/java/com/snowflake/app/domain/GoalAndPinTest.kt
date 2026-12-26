package com.snowflake.app.domain

import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class GoalAndPinTest {
    private val today = LocalDate.of(2026, 12, 26)

    @Test
    fun goalProgressAndDailyAmount() {
        val goal = SavingsGoal("Цель", 1000, today.plusDays(2))
        assertEquals(0.5f, goal.fraction(500))
        assertEquals(167L, goal.perDay(500, today))
        assertNull(goal.perDay(1000, today))
        assertNull(goal.perDay(0, today.plusDays(3)))
    }

    @Test
    fun pinAndAnswerAreChecked() {
        val lock = PinLock.create("0123", "Вопрос?", " Ёжик ")
        assertTrue(lock.matchesPin("0123"))
        assertFalse(lock.matchesPin("3210"))
        assertTrue(lock.matchesAnswer("ежик"))
        assertFalse(lock.matchesAnswer("кот"))
    }
}
