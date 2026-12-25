package com.snowflake.app.data

import com.snowflake.app.data.local.DayTaxEntity
import com.snowflake.app.data.local.TaxDao
import com.snowflake.app.domain.DayTax
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class TaxRepository(private val dao: TaxDao) {
    val taxes: Flow<List<DayTax>> = dao.observeAll().map { list ->
        list.map { DayTax(LocalDate.ofEpochDay(it.date), it.kopecks) }
    }

    /** Одна запись на день; ноль удаляет её. */
    suspend fun set(date: LocalDate, kopecks: Long) {
        if (kopecks > 0) dao.upsert(DayTaxEntity(date.toEpochDay(), kopecks)) else dao.delete(date.toEpochDay())
    }
}
