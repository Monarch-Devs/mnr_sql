import mysql, { PoolOptions } from 'mysql2/promise'
import { logInfo, logError } from './logger'

const readyWaiters: Array<() => void> = []

let pool: mysql.Pool | undefined
let ready = false

function delay(ms: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, ms))
}

/*
> 	NOTE: I know you all like URI method (not me personally) but this avoids URI parsing and useless
> 	things that people puts just because is sick and doesn't read txAdmin docs or forcing everything
> 	to have retro-compatibility for the lazy community. (Also in mnr_core recipe I will set all)
*/
function getCredentials(): PoolOptions {
	const user = GetConvar('mnr_sql:user', '')
	const database = GetConvar('mnr_sql:database', '')

	if (user.length === 0) throw new Error('"mnr_sql:user" convar is required and was not set')
	if (database.length === 0) throw new Error('"mnr_sql:database" convar is required and was not set')

	return {
		host: GetConvar('mnr_sql:host', 'localhost'),
		port: GetConvarInt('mnr_sql:port', 3306),
		user,
		password: GetConvar('mnr_sql:password', ''),
		database,

		charset: GetConvar('mnr_sql:charset', 'utf8mb4'),
		connectionLimit: GetConvarInt('mnr_sql:connection_limit', 10),
		queueLimit: GetConvarInt('mnr_sql:queue_limit', 200),
		connectTimeout: GetConvarInt('mnr_sql:connect_timeout', 10_000),

		// mnr_sql hardened defaults, DON'T OVERWRITE PUTTING CONVARS OR CHANGING VALUES
		multipleStatements: false,
		dateStrings: true,
	}
}

function readMaxConnectionAttempts(): number {
	return GetConvarInt('mnr_sql:connect_attempts', 5)
}

export function requirePool(): mysql.Pool {
	if (!pool) throw new Error('mysql pool accessed before initialization')

	return pool
}

export function isReady(): boolean {
	return ready
}

export function whenReady(callback: () => void): void {
	if (ready) {
		callback()
		return
	}

	readyWaiters.push(callback)
}

async function ping(): Promise<void> {
	const connection = await requirePool().getConnection()
	await connection.ping()
	connection.release()
}

export async function connect(): Promise<void> {
	const credentials = getCredentials()
	pool = mysql.createPool(credentials)

	const maxAttempts = readMaxConnectionAttempts()
	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			await ping()
			break
		} catch (error) {
			const reason = error instanceof Error ? error.message : String(error)
			logError(`mysql connection attempt ${attempt}/${maxAttempts} failed: ${reason}`, error)

			if (attempt === maxAttempts) {
				await pool.end().catch(() => {})
				pool = undefined
				readyWaiters.length = 0

				throw error
			}

			await delay(Math.min(1000 * 2 ** (attempt - 1), 15_000))
		}
	}

	ready = true
	logInfo('ready')

	for (const callback of readyWaiters.splice(0)) callback()
}

export async function disconnect(): Promise<void> {
	try {
		await pool?.end()
	} finally {
		pool = undefined
		ready = false
	}
}