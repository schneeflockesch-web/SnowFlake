package com.snowflake.app.data

import com.snowflake.app.data.local.FraudOrderDao
import com.snowflake.app.data.local.FraudOrderEntity
import com.snowflake.app.domain.model.FraudOrder
import java.time.LocalDateTime
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class FraudRepository(private val dao: FraudOrderDao) {
    val orders: Flow<List<FraudOrder>> = dao.observeAll().map { list ->
        list.map { FraudOrder(
                it.id, it.number, it.address, it.entrance, it.apartment, it.description,
                it.createdAt?.let(LocalDateTime::parse),
            ) }
    }

    suspend fun save(order: FraudOrder) = with(order) {
        dao.upsert(FraudOrderEntity(id, number, address, entrance, apartment, description, createdAt?.toString()))
    }

    suspend fun delete(id: Long) = dao.delete(id)
}
