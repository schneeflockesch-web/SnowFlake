package com.snowflake.app

import android.app.Application

class SnowflakeApplication : Application() {
    val locator by lazy { ServiceLocator(this) }
}
