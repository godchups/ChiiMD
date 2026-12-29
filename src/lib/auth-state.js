import { Mutex } from 'async-mutex'
import { BufferJSON, initAuthCreds, proto } from 'baileys'
import { createStorageDriver } from './db/driver.js'

const ALLOWED_KEYS = new Set(['pre-key', 'session', 'sender-key', 'app-state-sync-key', 'app-state-sync-version'])

/**
 * @file Backend-agnostic Baileys authentication state.
 *
 * Credentials and signal keys are persisted through a storage driver (SQLite or
 * PostgreSQL) and accessed through a mutex so concurrent writes stay serialized.
 */

/**
 * Create a Baileys auth state backed by any storage driver.
 *
 * @param {import('./db/driver.js').StorageDriver} driver - An initialized storage driver.
 * @returns {Promise<{
 *   state: { creds: any, keys: { get: (type: string, ids: string[]) => Promise<Record<string, any>>, set: (data: Record<string, Record<string, any>>) => Promise<void> } },
 *   saveCreds: () => Promise<void>,
 *   close: () => Promise<void>,
 * }>} Baileys auth state, credential saver, and close helper.
 */
export async function createAuthStateStore(driver) {
	const mutex = new Mutex()

	/**
	 * Read stored credentials under the database mutex.
	 *
	 * @returns {Promise<any | null>} The stored credentials, or `null` when none exist.
	 */
	const readCreds = async () =>
		mutex.runExclusive(async () => {
			const data = await driver.getCreds()
			return data ? JSON.parse(data, BufferJSON.reviver) : null
		})

	/**
	 * Write credentials under the database mutex.
	 *
	 * @param {any} creds - Credentials object to persist.
	 * @returns {Promise<void>}
	 */
	const writeCreds = async (creds) =>
		mutex.runExclusive(async () => {
			await driver.setCreds(JSON.stringify(creds, BufferJSON.replacer))
		})

	/**
	 * Read one signal key and revive protobuf app-state keys.
	 *
	 * @param {string} category - Key category.
	 * @param {string} id - Key identifier.
	 * @returns {Promise<any | null>} The stored key, or `null` when not found.
	 */
	const readKey = async (category, id) =>
		mutex.runExclusive(async () => {
			const data = await driver.getKey(category, id)
			if (!data) return null

			let value = JSON.parse(data, BufferJSON.reviver)

			if (category === 'app-state-sync-key') {
				value = proto.Message.AppStateSyncKeyData.fromObject(value)
			}

			return value
		})

	/**
	 * Write one signal key under the database mutex.
	 *
	 * @param {string} category - Key category.
	 * @param {string} id - Key identifier.
	 * @param {any} value - Value to persist.
	 * @returns {Promise<void>}
	 */
	const writeKey = async (category, id, value) =>
		mutex.runExclusive(async () => {
			await driver.setKey(category, id, JSON.stringify(value, BufferJSON.replacer))
		})

	/**
	 * Delete one signal key under the database mutex.
	 *
	 * @param {string} category - Key category.
	 * @param {string} id - Key identifier.
	 * @returns {Promise<void>}
	 */
	const removeKey = async (category, id) =>
		mutex.runExclusive(async () => {
			await driver.deleteKey(category, id)
		})

	const creds = (await readCreds()) || initAuthCreds()

	return {
		state: {
			creds,
			keys: {
				get: async (type, ids) => {
					const result = {}
					for (const id of ids) {
						result[id] = await readKey(type, id)
					}
					return result
				},

				set: async (data) => {
					const tasks = []
					for (const category in data) {
						if (!ALLOWED_KEYS.has(category)) continue

						for (const id in data[category]) {
							const value = data[category][id]
							tasks.push(value ? writeKey(category, id, value) : removeKey(category, id))
						}
					}
					await Promise.all(tasks)
				},
			},
		},

		saveCreds: async () => {
			await writeCreds(creds)
		},

		close: async () => {
			await driver.close()
		},
	}
}

/**
 * Create a Baileys auth state persisting to `folder/auth.db` using SQLite.
 *
 * @param {string} [folder='./sessions'] - Directory that contains `auth.db`.
 * @returns {Promise<ReturnType<typeof createAuthStateStore>>} Baileys auth state helpers.
 */
export async function useSQLiteAuthState(folder = './sessions') {
	const { default: createSqliteDriver } = await import('./db/sqlite-driver.js')
	const driver = await createSqliteDriver({ dbFile: `${folder}/auth.db` })
	return createAuthStateStore(driver)
}

/**
 * Create a Baileys auth state for the configured backend.
 *
 * @param {{ kind?: string, folder?: string, connectionString?: string, ssl?: boolean | object, pool?: object, searchPath?: string }} [options={}] - Backend selection and driver options.
 * @returns {Promise<ReturnType<typeof createAuthStateStore>>} Baileys auth state helpers.
 */
export async function useAuthState({ kind = 'sqlite', folder = './sessions', connectionString, ssl, pool, searchPath } = {}) {
	const driver = await createStorageDriver({ kind, dbFile: `${folder}/auth.db`, connectionString, ssl, pool, searchPath })
	return createAuthStateStore(driver)
}

export default useSQLiteAuthState
