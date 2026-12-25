package com.snowflake.app.domain

import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.temporal.TemporalAdjusters

/** Налог хранится в копейках, заработок в операциях — в рублях. */
data class DayTax(val date: LocalDate, val kopecks: Long)

data class TaxPeriod(val taxKopecks: Long, val earnings: Long) {
    /** null, если заработок за период не записан. */
    val percent: Double? get() = if (earnings <= 0) null else taxKopecks.toDouble() / earnings
}

data class TaxReport(val day: TaxPeriod, val week: TaxPeriod, val month: TaxPeriod, val year: TaxPeriod)

object TaxCalculator {
    /** Календарные день, неделя (с понедельника), месяц и год, в которые входит дата. */
    fun report(taxes: List<DayTax>, operations: List<Operation>, date: LocalDate): TaxReport {
        val earnings = operations.filter {
            it.type == OperationType.INCOME && it.category == Categories.DELIVERY
        }
        fun period(from: LocalDate, to: LocalDate) = TaxPeriod(
            taxes.filter { it.date in from..to }.sumOf { it.kopecks },
            earnings.filter { it.date in from..to }.sumOf { it.amount },
        )
        val monday = date.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY))
        return TaxReport(
            day = period(date, date),
            week = period(monday, monday.plusDays(6)),
            month = period(date.withDayOfMonth(1), date.withDayOfMonth(date.lengthOfMonth())),
            year = period(date.withDayOfYear(1), date.withDayOfYear(date.lengthOfYear())),
        )
    }

    /** "140,7" -> 14070. null для пустой или неверной строки. */
    fun parseKopecks(text: String): Long? {
        val match = Regex("""(\d{1,9})([.,](\d{0,2}))?""").matchEntire(text.trim()) ?: return null
        val (rubles, _, fraction) = match.destructured
        return rubles.toLong() * 100 + fraction.padEnd(2, '0').toLong()
    }
}
