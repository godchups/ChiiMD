/**
 * @file Backend selector for the bot storage layer.
 *
 * Both drivers (SQLite and PostgreSQL) expose the same asynchronous interface,
 * so the database store and the Baileys auth state can be backed by either
 * engine without changes in call sites.
 *
 * @typedef {'sqlite' | 'postgres'} StorageKind
 *
 * @typedef {object} StorageDriver
 * @property {'sqlite' | 'postgres'} kind - Backend identifier.
 * @property {any} native - Underlying client (`better-sqlite3` or `pg.Pool`).
 * @property {() => Promise<void>} init - Open the connection and prepare the schema.
 * @property {() => Promise<string | null>} getState - Read the persisted bot JSON state.
 * @property {(data: string) => Promise<void>} seedState - Insert the initial bot JSON state if absent.
 * @property {(data: string) => Promise<boolean>} setState - Overwrite the bot JSON state.
 * @property {() => Promise<string | null>} getCreds - Read persisted Baileys credentials JSON.
 * @property {(data: string) => Promise<void>} setCreds - Write Baileys credentials JSON.
 * @property {(category: string, id: string) => Promise<string | null>} getKey - Read one signal key JSON.
 * @property {(category: string, id: string, data: string) => Promise<void>} setKey - Write one signal key JSON.
 * @property {(category: string, id: string) => Promise<void>} deleteKey - Delete one signal key.
 * @property {() => Promise<void>} close - Close the connection.
 */

/**
 * Normalize a backend identifier.
 *
 * Accepts `sqlite`/`sqlite3`/`better-sqlite3` and `postgres`/`postgresql`/`pg`
 * in any letter case. Unknown values fall back to `sqlite`.
 *
 * @param {string} [kind] - Configured backend name.
 * @returns {StorageKind} The normalized backend.
 */
export function normalizeKind(kind) {
	const value = String(kind || 'sqlite')
		.trim()
		.toLowerCase()
	if (['postgres', 'postgresql', 'pg'].includes(value)) return 'postgres'
	return 'sqlite'
}

/**
 * Create a storage driver for the requested backend.
 *
 * @param {{ kind?: string, dbFile?: string, connectionString?: string, ssl?: boolean | object, pool?: object, searchPath?: string }} options - Backend selection and driver options.
 * @returns {Promise<StorageDriver>} An initialized driver.
 */
export async function createStorageDriver(options = {}) {
	const kind = normalizeKind(options.kind)
	const driver =
		kind === 'postgres'
			? (await import('./postgres-driver.js')).default({
					connectionString: options.connectionString,
					ssl: options.ssl,
					pool: options.pool,
					searchPath: options.searchPath,
				})
			: (await import('./sqlite-driver.js')).default({ dbFile: options.dbFile })

	await driver.init()
	return driver
}

export default createStorageDriver
