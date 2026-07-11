const statementsByHandle: string[] = []
const handleByStatement = new Map<string, number>()

export function storeStatement(sql: string): number {
	const existingHandle = handleByStatement.get(sql)

	if (existingHandle !== undefined) return existingHandle

	statementsByHandle.push(sql)

	const handle = statementsByHandle.length
	handleByStatement.set(sql, handle)

	return handle
}

export function resolveStatement(queryOrHandle: string | number): string {
	if (typeof queryOrHandle === 'number') {
		const sql = statementsByHandle[queryOrHandle - 1]

		if (sql === undefined) throw new Error(`no stored statement registered under handle ${queryOrHandle}`)

		return sql
	}

	return queryOrHandle
}