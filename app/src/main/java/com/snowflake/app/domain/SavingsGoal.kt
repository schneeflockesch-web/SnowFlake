package com.snowflake.app.domain

import java.time.LocalDate
import java.time.temporal.ChronoUnit

data class SavingsGoal(val name: String, val target: Long, val deadline: LocalDate? = null) {
    fun fraction(saved: Long): Float = (saved.toDouble() / target).toFloat().coerceIn(0f, 1f)

    fun remaining(saved: Long): Long = (target - saved).coerceAtLeast(0)

    /** Сколько откладывать в день, считая сегодня; null без срока, после него или когда цель достигнута. */
    fun perDay(saved: Long, today: LocalDate): Long? {
        val end = deadline ?: return null
        val days = ChronoUnit.DAYS.between(today, end) + 1
        val left = remaining(saved)
        return if (days <= 0 || left == 0L) null else (left + days - 1) / days
    }
}

enum class Building(val title: String, val price: Long) {
    SNOWMAN("Снеговик", 500),
    TREE("Ёлка", 2_000),
    HOUSE("Дом", 5_000),
    LANTERNS("Фонари", 10_000),
    SECOND_HOUSE("Второй дом", 25_000),
    TOWER("Башня с часами", 50_000),
    STAR("Звезда над городом", 100_000);

    companion object {
        fun built(saved: Long): List<Building> = entries.filter { saved >= it.price }

        fun next(saved: Long): Building? = entries.firstOrNull { saved < it.price }
    }
}
