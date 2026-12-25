package com.snowflake.app

import android.app.Application

class SnowflakeApplication : Application() {
    val locator by lazy { ServiceLocator(this) }

    override fun onCreate() {
        super.onCreate()
        CrashReport.install(this)
    }
}
