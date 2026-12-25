package com.snowflake.app.data.local

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Upsert
import kotlinx.coroutines.flow.Flow

@Dao
interface TransactionDao {
    @Query("SELECT * FROM transactions ORDER BY date DESC, id DESC")
    fun observeAll(): Flow<List<TransactionEntity>>

    @Upsert
    suspend fun upsert(entity: TransactionEntity)

    @Query("DELETE FROM transactions WHERE id = :id")
    suspend fun delete(id: Long)
}

@Dao
interface WorkDao {
    @Query("SELECT * FROM day_goals")
    fun observeDays(): Flow<List<DayGoalEntity>>

    @Query("SELECT * FROM month_goals")
    fun observeMonths(): Flow<List<MonthGoalEntity>>

    @Query("SELECT * FROM day_goals WHERE date = :date")
    suspend fun day(date: Long): DayGoalEntity?

    @Upsert
    suspend fun upsertDay(entity: DayGoalEntity)

    @Upsert
    suspend fun upsertMonth(entity: MonthGoalEntity)
}

@Dao
interface AchievementDao {
    @Query("SELECT id FROM achievements")
    fun observeIds(): Flow<List<String>>

    @Insert(onConflict = OnConflictStrategy.IGNORE)
    suspend fun insert(items: List<AchievementEntity>)
}

@Database(
    entities = [TransactionEntity::class, DayGoalEntity::class, MonthGoalEntity::class, AchievementEntity::class],
    version = 1,
    exportSchema = false,
)
abstract class SnowDatabase : RoomDatabase() {
    abstract fun transactionDao(): TransactionDao
    abstract fun workDao(): WorkDao
    abstract fun achievementDao(): AchievementDao
}
