import { execute, runTransaction } from './executor'
import { storeStatement } from './statements'
import { classifyError } from './errors'
import { isReady, whenReady } from './pool'
import { logError } from './logger'
import type { NodeCallback, OperationEnvelope, TransactionStep } from './types'

function registerAsyncExport(name: string, handler: (query: string | number, params?: unknown) => Promise<OperationEnvelope<unknown>>): void {
	exports(name, (query: string | number, params: unknown, callback: NodeCallback) => {
		handler(query, params)
			.then(result => callback(result))
			.catch(error => {
				const classified = classifyError(error)
				logError(`export ${name} raised unexpectedly: ${classified.message}`, error)
				callback({ data: null, error: classified.code })
			})
	})
}

export function registerBridge(): void {
	registerAsyncExport('query', (query, params) => execute('query', query, params))
	registerAsyncExport('single', (query, params) => execute('single', query, params))
	registerAsyncExport('scalar', (query, params) => execute('scalar', query, params))
	registerAsyncExport('insert', (query, params) => execute('insert', query, params))
	registerAsyncExport('update', (query, params) => execute('update', query, params))
	registerAsyncExport('prepare', (query, params) => execute('prepare', query, params))

	exports('transaction', (steps: TransactionStep[], callback: NodeCallback) => {
		runTransaction(steps).then(callback)
	})

	exports('store', (sql: string) => storeStatement(sql))
	exports('isReady', () => isReady())
	exports('onReady', (callback: () => void) => whenReady(callback))
}