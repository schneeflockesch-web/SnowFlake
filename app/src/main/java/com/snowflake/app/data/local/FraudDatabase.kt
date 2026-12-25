package com.snowflake.app.data.local

import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.RoomDatabase
import androidx.room.Upsert
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "fraud_orders")
data class FraudOrderEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val number: String,
    val address: String,
    val entrance: String,
    val apartment: String,
    val description: String,
    val createdAt: String?,
)

@Dao
interface FraudOrderDao {
    @Query("SELECT * FROM fraud_orders ORDER BY id DESC")
    fun observeAll(): Flow<List<FraudOrderEntity>>

    @Upsert
    suspend fun upsert(entity: FraudOrderEntity)

    @Query("DELETE FROM fraud_orders WHERE id = :id")
    suspend fun delete(id: Long)
}

@Database(entities = [FraudOrderEntity::class], version = 2, exportSchema = false)
abstract class FraudDatabase : RoomDatabase() {
    abstract fun dao(): FraudOrderDao
}

/** Добавляет дату и время заявки, старые записи сохраняются. */
val FRAUD_MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL("ALTER TABLE fraud_orders ADD COLUMN createdAt TEXT")
    }
}
