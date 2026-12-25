package com.snowflake.app.domain

import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime

enum class Mood { START, MIDDLE, DONE }

object Motivation {
    val phrases: Map<Mood, List<String>> = mapOf(
        Mood.START to listOf(
            "Каждая снежинка уникальна, как и твой прогресс",
            "Снегопад начинается с первой снежинки",
            "Свежий снег: самое время оставить первый след",
            "Даже сугроб когда-то был одним кристаллом",
            "Морозное утро бодрит. Начнём?",
            "Маленький шаг сегодня лучше большого «потом»",
        ),
        Mood.MIDDLE to listOf(
            "Ещё один кристалл в твоей копилке",
            "Снежный ком растёт, и твои накопления тоже",
            "Не тает — копится!",
            "Кристалл за кристаллом складывается узор",
            "Ты уже проложил лыжню, дальше легче",
            "Снежинки тихие, но их становится много",
        ),
        Mood.DONE to listOf(
            "Цель взята. Можно любоваться узором",
            "Сегодняшний сугроб впечатляет",
            "Чистая работа, как свежий снег",
            "Ты сиял ярче инея",
            "Этот кристалл прогресса уже не растает",
            "Отличный день. Теперь заслуженный отдых",
        ),
    )

    fun mood(orders: Int, saved: Long, goalMet: Boolean): Mood = when {
        goalMet -> Mood.DONE
        orders > 0 || saved > 0 -> Mood.MIDDLE
        else -> Mood.START
    }

    /** Одна фраза на день, чтобы она не прыгала при каждом обновлении экрана. */
    fun phrase(mood: Mood, date: LocalDate): String {
        val list = phrases.getValue(mood)
        return list[(date.toEpochDay() % list.size).toInt()]
    }

    fun reminderText(done: Int, goal: Int): String = when {
        goal <= 0 && done == 0 -> "Не забудь записать заказы за сегодня"
        goal <= 0 -> "Сегодня заказов: $done. Продолжай!"
        done == 0 -> "Осталось заказов до цели: $goal"
        done < goal -> "Сегодня уже $done, продолжай! Осталось: ${goal - done}"
        else -> "Цель по заказам выполнена: $done из $goal"
    }

    fun delayUntil(now: LocalDateTime, hour: Int, minute: Int): Duration {
        var next = now.toLocalDate().atTime(hour, minute)
        if (!next.isAfter(now)) next = next.plusDays(1)
        return Duration.between(now, next)
    }
}
