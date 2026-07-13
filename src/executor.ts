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

function assertNever(value: never): never {
	throw new Error(`unhandled operation kind: ${value as string}`)
}

export async function execute(kind: OperationKind, queryOrHandle: string | number, params?: unknown): Promise<OperationEnvelope<unknown>> {
	try {
		const prepared = typeof queryOrHandle === 'number'
		const sql = resolveStatement(queryOrHandle)

		switch (kind) {
			case 'prepare': {
				if (isBatchOfParams(params)) return ok(await prepareBatch(sql, params))

				const { values } = normalizeParams(sql, params)

				return ok(await prepareOne(sql, values))
			}
			case 'insert': {
				const { values } = normalizeParams(sql, params)
				const result = await mutate(sql, values, prepared)

				return ok(result.insertId)
			}
			case 'update': {
				const { values } = normalizeParams(sql, params)
				const result = await mutate(sql, values, prepared)

				return ok(result.affectedRows)
			}
			case 'query':
			case 'single':
			case 'scalar': {
				const { values } = normalizeParams(sql, params)
				const { rows } = await select(sql, values, prepared)

				if (kind === 'single') return ok(rows[0] ?? null)
				if (kind === 'scalar') return ok(rows[0] ? firstColumnValue(rows[0]) : null)

				return ok(rows)
			}
			default:
				return assertNever(kind)
		}
	} catch (error) {
		const classified = classifyError(error)
		logError(`${kind} failed: ${classified.message}`, error)

		return fail(classified)
	}
}