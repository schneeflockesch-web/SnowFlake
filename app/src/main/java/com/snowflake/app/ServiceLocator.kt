package com.snowflake.app

import android.content.Context
import androidx.room.Room
import com.snowflake.app.data.OperationRepository
import com.snowflake.app.data.local.SnowDatabase

/** Ручной DI: для приложения такого размера он проще и быстрее в сборке, чем Hilt. */
class ServiceLocator(context: Context) {
    private val database by lazy {
        Room.databaseBuilder(context.applicationContext, SnowDatabase::class.java, "snowflake.db").build()
    }
    val operations by lazy { OperationRepository(database.transactionDao()) }
}
