package com.snowflake.app.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey
import com.snowflake.app.domain.model.OperationType

@Entity(tableName = "transactions")
data class TransactionEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val type: OperationType,
    val amount: Long,
    val category: String,
    val date: Long,
    val note: String,
)

// Таблицы вкладки «Работа» и достижений заведены сразу, чтобы обновления не требовали миграций.
@Entity(tableName = "day_goals")
data class DayGoalEntity(
    @PrimaryKey val date: Long,
    val ordersGoal: Int,
    val ordersDone: Int,
    val earningsGoal: Long,
    val earningsDone: Long,
    val saveGoal: Long,
    val saveDone: Long,
)

@Entity(tableName = "month_goals")
data class MonthGoalEntity(
    @PrimaryKey val month: String,
    val ordersGoal: Int,
    val earningsGoal: Long,
    val saveGoal: Long,
)

@Entity(tableName = "achievements")
data class AchievementEntity(
    @PrimaryKey val id: String,
    val unlockedAt: Long,
)
