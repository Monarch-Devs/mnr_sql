import { select, mutate, prepareOne, prepareBatch, transaction } from './sql'
import { normalizeParams, isBatchOfParams } from './params'
import { resolveStatement } from './statements'
import { classifyError } from './errors'
import { logError } from './logger'
import type { QueryError } from './errors'
import type { OperationEnvelope, OperationKind, TransactionStep } from './types'

function ok<T>(data: T): OperationEnvelope<T> {
	return { data, error: null }
}

function fail<T>(error: QueryError): OperationEnvelope<T> {
	return { data: null, error: error.code }
}

function firstColumnValue(row: Record<string, unknown>): unknown {
	for (const column in row) return row[column]

	return null
}

export async function runTransaction(steps: TransactionStep[]): Promise<OperationEnvelope<boolean>> {
	try {
		const normalizedSteps = steps.map(step => normalizeParams(resolveStatement(step.query), step.values))
		await transaction(normalizedSteps)

		return ok(true)
	} catch (error) {
		const classified = classifyError(error)
		logError(`transaction failed: ${classified.message}`, error)

		return fail(classified)
	}
}

export async function execute(kind: OperationKind, queryOrHandle: string | number, params?: unknown): Promise<OperationEnvelope<unknown>> {
	try {
		const sql = resolveStatement(queryOrHandle)

		if (kind === 'prepare' && isBatchOfParams(params)) {
			const results = await prepareBatch(sql, params)

			return ok(results)
		}

		const { sql: resolvedSql, values } = normalizeParams(sql, params)

		if (kind === 'prepare') {
			const result = await prepareOne(resolvedSql, values)

			return ok(result)
		}

		if (kind === 'insert') {
			const result = await mutate(resolvedSql, values)

			return ok(result.insertId)
		}

		if (kind === 'update') {
			const result = await mutate(resolvedSql, values)

			return ok(result.affectedRows)
		}

		const { rows } = await select(resolvedSql, values)

		if (kind === 'single') return ok(rows[0] ?? null)
		if (kind === 'scalar') return ok(rows[0] ? firstColumnValue(rows[0]) : null)

		return ok(rows)
	} catch (error) {
		const classified = classifyError(error)
		logError(`${kind} failed: ${classified.message}`, error)

		return fail(classified)
	}
}