package com.snowflake.app.data

import com.snowflake.app.data.local.DayGoalEntity
import com.snowflake.app.data.local.MonthGoalEntity
import com.snowflake.app.data.local.WorkDao
import com.snowflake.app.domain.Goals
import com.snowflake.app.domain.WorkDay
import java.time.LocalDate
import java.time.YearMonth
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock

class WorkRepository(private val dao: WorkDao) {
    private val mutex = Mutex()

    // Колонки earningsDone и saveDone не используются: суммы считаются по операциям.
    val days: Flow<List<WorkDay>> = dao.observeDays().map { list ->
        list.map {
            WorkDay(LocalDate.ofEpochDay(it.date), Goals(it.ordersGoal, it.earningsGoal, it.saveGoal), it.ordersDone)
        }
    }

    val monthGoals: Flow<Map<YearMonth, Goals>> = dao.observeMonths().map { list ->
        list.associate { YearMonth.parse(it.month) to Goals(it.ordersGoal, it.earningsGoal, it.saveGoal) }
    }

    suspend fun addOrders(date: LocalDate, delta: Int) =
        update(date) { it.copy(ordersDone = (it.ordersDone + delta).coerceAtLeast(0)) }

    suspend fun setOrders(date: LocalDate, orders: Int) = update(date) { it.copy(ordersDone = orders) }

    suspend fun setDayGoals(date: LocalDate, goals: Goals) =
        update(date) { it.copy(ordersGoal = goals.orders, earningsGoal = goals.earnings, saveGoal = goals.save) }

    suspend fun setMonthGoals(month: YearMonth, goals: Goals) =
        dao.upsertMonth(MonthGoalEntity(month.toString(), goals.orders, goals.earnings, goals.save))

    private suspend fun update(date: LocalDate, change: (DayGoalEntity) -> DayGoalEntity) = mutex.withLock {
        val day = date.toEpochDay()
        dao.upsertDay(change(dao.day(day) ?: DayGoalEntity(day, 0, 0, 0, 0, 0, 0)))
    }
}
