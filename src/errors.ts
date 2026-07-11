import { QueryValidationError } from './params'

export interface MysqlErrorShape {
	code?: string
	errno?: number
	sqlState?: string
	sqlMessage?: string
	message: string
}

export interface QueryError {
	code: number
	message: string
	sqlState: string | null
}

export const GENERIC_ERROR_CODE = -1

function isMysqlErrorShape(error: unknown): error is MysqlErrorShape {
	return typeof error === 'object' && error !== null && 'errno' in error && 'sqlState' in error
}

export function classifyError(error: unknown): QueryError {
	if (error instanceof QueryValidationError) return { code: GENERIC_ERROR_CODE, message: error.message, sqlState: null }
	if (!isMysqlErrorShape(error)) {
		const message = error instanceof Error ? error.message : String(error)

		return { code: GENERIC_ERROR_CODE, message, sqlState: null }
	}

	return { code: error.errno ?? GENERIC_ERROR_CODE, message: error.sqlMessage ?? error.message, sqlState: error.sqlState ?? null }
}