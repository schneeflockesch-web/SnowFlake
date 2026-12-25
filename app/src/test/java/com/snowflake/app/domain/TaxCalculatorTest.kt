package com.snowflake.app.domain

import com.snowflake.app.domain.model.Categories
import com.snowflake.app.domain.model.Operation
import com.snowflake.app.domain.model.OperationType
import java.time.LocalDate
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TaxCalculatorTest {
    private val date = LocalDate.of(2026, 12, 25) // пятница

    private fun earned(amount: Long, on: LocalDate) =
        Operation(type = OperationType.INCOME, amount = amount, category = Categories.DELIVERY, date = on)

    @Test
    fun percentByPeriods() {
        val report = TaxCalculator.report(
            listOf(DayTax(date, 6_000), DayTax(date.minusDays(4), 4_000), DayTax(date.minusMonths(2), 30_000)),
            listOf(earned(1000, date), earned(1000, date.minusDays(4)), earned(6000, date.minusMonths(2))),
            date,
        )
        assertEquals(6.0, report.day.percent!!, 0.001)
        assertEquals(5.0, report.week.percent!!, 0.001)
        assertEquals(5.0, report.month.percent!!, 0.001)
        assertEquals(5.0, report.year.percent!!, 0.001)
        assertEquals(40_000, report.year.taxKopecks)
    }

    @Test
    fun noEarningsMeansNoPercent() {
        assertNull(TaxCalculator.report(listOf(DayTax(date, 100)), emptyList(), date).day.percent)
    }

    @Test
    fun parsesRublesAndKopecks() {
        assertEquals(14070L, TaxCalculator.parseKopecks("140,7"))
        assertEquals(10000L, TaxCalculator.parseKopecks("100"))
        assertNull(TaxCalculator.parseKopecks("1,234"))
        assertNull(TaxCalculator.parseKopecks(""))
    }
}
