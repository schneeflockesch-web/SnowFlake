package com.snowflake.app.domain

import com.snowflake.app.domain.model.FraudOrder
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class FraudOrderTest {
    @Test
    fun numberMustHaveElevenDigits() {
        assertTrue(FraudOrder(number = "12345678901").isValid)
        assertFalse(FraudOrder(number = "1234567890").isValid)
        assertFalse(FraudOrder(number = "1234567890a").isValid)
    }

    @Test
    fun searchByNumberOrAddress() {
        val order = FraudOrder(number = "12345678901", address = "ул. Снежная, 5")
        assertTrue(order.matches("456"))
        assertTrue(order.matches("снежная"))
        assertFalse(order.matches("Лесная"))
    }
}
