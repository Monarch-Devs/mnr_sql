import type { ExecuteValues } from 'mysql2/promise'

export interface TransactionStep {
	query: string
	values?: ExecuteValues[]
}

export interface OperationEnvelope<T> {
	data: T | null
	error: number | null
}

export type NodeCallback = (result: OperationEnvelope<unknown>) => void

export type OperationKind = 'query' | 'single' | 'scalar' | 'insert' | 'update' | 'prepare'