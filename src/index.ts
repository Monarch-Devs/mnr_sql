import { registerBridge } from './bridge'
import { connect, disconnect } from './pool'
import { logError } from './logger'

registerBridge()

connect()
	.then(() => {
		emit('mnr_sql:ready')
	})
	.catch(error => {
		const reason = error instanceof Error ? error.message : String(error)
		logError(`unable to establish database connection, resource stopped: ${reason}`)
		StopResource(GetCurrentResourceName())
	})

on('onResourceStop', (resourceName: string) => {
	if (resourceName !== GetCurrentResourceName()) return

	disconnect().catch(error => {
		logError(`error while closing connection: ${error instanceof Error ? error.message : String(error)}`)
	})
})