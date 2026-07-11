import type { ExecuteValues } from 'mysql2/promise'
import type { SqlStatement } from './sql'

export class QueryValidationError extends Error {}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function normalizeParams(sql: string, params?: unknown): SqlStatement {
	if (params === undefined || params === null) return { sql, values: [] }
	if (Array.isArray(params)) return { sql, values: params as ExecuteValues[] }
	if (isPlainObject(params) && Object.keys(params).length === 0) return { sql, values: [] }
	if (isPlainObject(params)) throw new QueryValidationError('query parameters are not valid: expected an array of positional values')

	return { sql, values: [params as ExecuteValues] }
}

export function isBatchOfParams(params: unknown): params is ExecuteValues[][] {
	return Array.isArray(params) && params.length > 0 && params.every(entry => Array.isArray(entry))
}