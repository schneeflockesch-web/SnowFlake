package com.snowflake.app.domain

import com.snowflake.app.domain.model.FraudOrder
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FraudOrderTest {
    @Test
    fun numberUpToTwentyDigits() {
        assertTrue(FraudOrder(number = "1").isValid)
        assertTrue(FraudOrder(number = "1".repeat(20)).isValid)
        assertTrue(FraudOrder(address = "ул. Снежная").isValid)
        assertFalse(FraudOrder(number = "1".repeat(21)).isValid)
        assertFalse(FraudOrder(number = "12a").isValid)
        assertFalse(FraudOrder().isValid)
    }

    @Test
    fun searchByNumberOrAddress() {
        val order = FraudOrder(number = "12345678901", address = "ул. Снежная, 5")
        assertTrue(order.matches("456"))
        assertTrue(order.matches("снежная"))
        assertFalse(order.matches("Лесная"))
    }
}
