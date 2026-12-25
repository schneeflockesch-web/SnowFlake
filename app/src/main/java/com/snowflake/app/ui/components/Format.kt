package com.snowflake.app.ui.components

import java.text.NumberFormat
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

private val ru = Locale("ru", "RU")

fun rubles(amount: Long): String = NumberFormat.getIntegerInstance(ru).format(amount) + " ₽"

fun dateText(date: LocalDate): String = date.format(DateTimeFormatter.ofPattern("d MMMM yyyy", ru))

fun monthShort(date: LocalDate): String = date.format(DateTimeFormatter.ofPattern("LLL", ru))

fun monthTitle(month: YearMonth): String =
    month.format(DateTimeFormatter.ofPattern("LLLL yyyy", ru)).replaceFirstChar { it.titlecase(ru) }

fun dateTimeText(value: LocalDateTime): String =
    value.format(DateTimeFormatter.ofPattern("d MMMM yyyy, HH:mm", ru))
