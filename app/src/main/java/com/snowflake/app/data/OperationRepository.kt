package com.snowflake.app.data

import com.snowflake.app.data.local.TransactionDao
import com.snowflake.app.data.local.TransactionEntity
import com.snowflake.app.domain.model.Operation
import java.time.LocalDate
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

class OperationRepository(private val dao: TransactionDao) {
    val operations: Flow<List<Operation>> = dao.observeAll().map { list -> list.map { it.toModel() } }

    suspend fun save(operation: Operation) = dao.upsert(operation.toEntity())

    suspend fun delete(id: Long) = dao.delete(id)

    private fun TransactionEntity.toModel() =
        Operation(id, type, amount, category, LocalDate.ofEpochDay(date), note)

    private fun Operation.toEntity() =
        TransactionEntity(id, type, amount, category, date.toEpochDay(), note)
}
