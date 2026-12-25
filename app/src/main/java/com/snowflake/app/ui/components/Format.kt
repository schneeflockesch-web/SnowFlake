package com.snowflake.app.ui.components

import java.text.NumberFormat
import java.time.LocalDate
import java.time.format.DateTimeFormatter
import java.util.Locale

private val ru = Locale("ru", "RU")

fun rubles(amount: Long): String = NumberFormat.getIntegerInstance(ru).format(amount) + " ₽"

fun dateText(date: LocalDate): String = date.format(DateTimeFormatter.ofPattern("d MMMM yyyy", ru))

fun monthShort(date: LocalDate): String = date.format(DateTimeFormatter.ofPattern("LLL", ru))
