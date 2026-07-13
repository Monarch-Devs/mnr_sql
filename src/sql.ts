import { requirePool } from './pool'
import { logError } from './logger'
import type { ExecuteValues, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise'

export interface SqlStatement {
	sql: string
	values: ExecuteValues[]
}

export interface QueryResult {
	rows: Record<string, unknown>[]
}

export interface MutationResult {
	insertId: number
	affectedRows: number
}

export type PreparedResult = Record<string, unknown>[] | MutationResult

function toPreparedResult(result: RowDataPacket[] | ResultSetHeader): PreparedResult {
	if (Array.isArray(result)) return result as Record<string, unknown>[]

	return { insertId: result.insertId, affectedRows: result.affectedRows }
}

export async function select(sql: string, values: ExecuteValues[], prepared: boolean): Promise<QueryResult> {
	const pool = requirePool()
	const [rows] = prepared ? await pool.execute<RowDataPacket[]>(sql, values) : await pool.query<RowDataPacket[]>(sql, values)

	return { rows: rows as Record<string, unknown>[] }
}

export async function mutate(sql: string, values: ExecuteValues[], prepared: boolean): Promise<MutationResult> {
	const pool = requirePool()
	const [result] = prepared ? await pool.execute<ResultSetHeader>(sql, values) : await pool.query<ResultSetHeader>(sql, values)

	return { insertId: result.insertId, affectedRows: result.affectedRows }
}

export async function prepareOne(sql: string, values: ExecuteValues[]): Promise<PreparedResult> {
	const [result] = await requirePool().execute<RowDataPacket[] | ResultSetHeader>(sql, values)

	return toPreparedResult(result)
}

async function withTransaction<T>(run: (connection: PoolConnection) => Promise<T>): Promise<T> {
	const connection = await requirePool().getConnection()

	try {
		await connection.beginTransaction()
		const result = await run(connection)
		await connection.commit()

		return result
	} catch (error) {
		try {
			await connection.rollback()
		} catch (rollbackError) {
			logError('rollback failed after transaction error', rollbackError)
		}

		throw error
	} finally {
		connection.release()
	}
}

export async function prepareBatch(sql: string, batches: ExecuteValues[][]): Promise<PreparedResult[]> {
	return withTransaction(async connection => {
		const results: PreparedResult[] = []

		for (const values of batches) {
			const [result] = await connection.execute<RowDataPacket[] | ResultSetHeader>(sql, values)
			results.push(toPreparedResult(result))
		}

		return results
	})
}

export async function transaction(steps: SqlStatement[]): Promise<void> {
	await withTransaction(async connection => {
		for (const step of steps) {
			await connection.execute<ResultSetHeader>(step.sql, step.values)
		}
	})
}