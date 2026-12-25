package com.snowflake.app

import android.content.Context
import androidx.room.Room
import com.snowflake.app.data.FraudRepository
import com.snowflake.app.data.OperationRepository
import com.snowflake.app.data.local.FRAUD_MIGRATION_1_2
import com.snowflake.app.data.local.FraudDatabase
import com.snowflake.app.data.SettingsRepository
import com.snowflake.app.data.TaxRepository
import com.snowflake.app.data.local.MIGRATION_1_2
import com.snowflake.app.data.WorkRepository
import com.snowflake.app.data.local.SnowDatabase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** Ручной DI: для приложения такого размера он проще и быстрее в сборке, чем Hilt. */
class ServiceLocator(context: Context) {
    private val appContext = context.applicationContext
    val settings = SettingsRepository(context.applicationContext)
    private val database by lazy {
        Room.databaseBuilder(context.applicationContext, SnowDatabase::class.java, "snowflake.db")
            .addMigrations(MIGRATION_1_2)
            .build()
    }
    val operations by lazy { OperationRepository(database.transactionDao()) }
    val work by lazy { WorkRepository(database.workDao()) }
    val taxes by lazy { TaxRepository(database.taxDao()) }
    val achievements by lazy { database.achievementDao() }

    private val fraudDatabase by lazy {
        Room.databaseBuilder(appContext, FraudDatabase::class.java, "fraud.db")
            .addMigrations(FRAUD_MIGRATION_1_2)
            .build()
    }
    val fraud by lazy { FraudRepository(fraudDatabase.dao()) }

    suspend fun resetData() = withContext(Dispatchers.IO) {
        database.clearAllTables()
        fraudDatabase.clearAllTables()
    }
}
