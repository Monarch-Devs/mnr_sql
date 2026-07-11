export function logInfo(message: string): void {
	console.log(`[mnr_sql] ${message}`)
}

export function logWarn(message: string): void {
	console.warn(`[mnr_sql] ${message}`)
}

export function logError(message: string, cause?: unknown): void {
	if (cause instanceof Error && cause.stack) {
		console.error(`[mnr_sql] ${message}\n${cause.stack}`)
		return
	}

	console.error(`[mnr_sql] ${message}`)
}