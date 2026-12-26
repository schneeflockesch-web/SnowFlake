package com.snowflake.app.domain

import java.security.SecureRandom
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec

/** Пароль и ответ хранятся только в виде хеша с солью. Это замок на экране, а не шифрование базы. */
data class PinLock(val salt: String, val pinHash: String, val question: String, val answerHash: String) {
    fun matchesPin(pin: String) = hash(pin, salt) == pinHash

    fun matchesAnswer(answer: String) = hash(normalize(answer), salt) == answerHash

    companion object {
        const val LENGTH = 4

        fun create(pin: String, question: String, answer: String): PinLock {
            val salt = ByteArray(16).also { SecureRandom().nextBytes(it) }.toHex()
            return PinLock(salt, hash(pin, salt), question.trim(), hash(normalize(answer), salt))
        }

        private fun normalize(text: String) = text.trim().lowercase().replace('ё', 'е')

        private fun hash(value: String, salt: String): String {
            val spec = PBEKeySpec(value.toCharArray(), salt.toByteArray(), 10_000, 256)
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).encoded.toHex()
        }

        private fun ByteArray.toHex() = joinToString("") { "%02x".format(it) }
    }
}
