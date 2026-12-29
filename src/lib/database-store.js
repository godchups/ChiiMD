import { createStorageDriver } from './db/driver.js'
import { createDefaultDatabase } from './defaults.js'

/**
 * Create the storage-backed store for all bot state.
 *
 * The database is persisted as JSON through a pluggable driver, currently
 * SQLite (`better-sqlite3`) or PostgreSQL (`pg`). This keeps database I/O
 * separate from the WhatsApp connection bootstrap and lets callers choose the
 * backend without touching store logic.
 *
 * @param {{ dbFile?: string, kind?: string, connectionString?: string, ssl?: boolean | object, pool?: object, searchPath?: string, defaultData?: () => Record<string, any> }} options - Backend selection, driver options, and default data factory.
 * @returns {Promise<{
 *   db: { sqlite: any, driver: import('./db/driver.js').StorageDriver | null, data: Record<string, any> | null },
 *   open: () => Promise<import('./db/driver.js').StorageDriver>,
 *   load: () => Promise<Record<string, any>>,
 *   save: () => Promise<boolean>,
 *   startAutoSave: (options?: { intervalMs?: number, onTick?: () => void | Promise<void> }) => NodeJS.Timeout,
 *   close: () => Promise<void>,
 * }>} Store API.
 */
export async function createDatabaseStore({ dbFile, kind, connectionString, ssl, pool, searchPath, defaultData = createDefaultDatabase }) {
	/** @type {{ sqlite: any, driver: import('./db/driver.js').StorageDriver | null, data: Record<string, any> | null }} */
	const db = {
		sqlite: null,
		driver: null,
		data: null,
	}

	let opening = null

	/**
	 * Open the storage driver and ensure the state table exists.
	 *
	 * @returns {Promise<import('./db/driver.js').StorageDriver>} The active driver.
	 */
	async function open() {
		if (db.driver) return db.driver
		if (opening) return opening

		opening = (async () => {
			const driver = await createStorageDriver({ kind, dbFile, connectionString, ssl, pool, searchPath })
			db.driver = driver
			// Keep the legacy `db.sqlite` field pointing at the native client for compatibility.
			db.sqlite = driver.native
			return driver
		})()

		try {
			return await opening
		} finally {
			opening = null
		}
	}

	/**
	 * Load persisted state into memory, creating default state when none exists.
	 *
	 * @returns {Promise<Record<string, any>>} The in-memory database data.
	 */
	async function load() {
		const driver = await open()
		if (db.data !== null) return db.data

		db.data = defaultData()

		const row = await driver.getState()

		if (row) {
			try {
				Object.assign(db.data, JSON.parse(row))
			} catch {
				console.error('[DB] Corrupted JSON, resetting database')
			}
		} else {
			await driver.seedState(JSON.stringify(db.data))
		}

		return db.data
	}

	/**
	 * Persist the current in-memory state.
	 *
	 * @returns {Promise<boolean>} `true` when a write was performed, otherwise `false`.
	 */
	async function save() {
		if (!db.driver || !db.data) return false
		await db.driver.setState(JSON.stringify(db.data))
		return true
	}

	/**
	 * Start a periodic timer that saves the database and optionally runs a task.
	 *
	 * The very first tick is skipped so it cannot collide with the initial load.
	 *
	 * @param {{ intervalMs?: number, onTick?: () => void | Promise<void> }} [options] - Interval and tick callback.
	 * @returns {NodeJS.Timeout} The timer handle, which can be cleared to stop auto-saving.
	 */
	function startAutoSave({ intervalMs = 5000, onTick } = {}) {
		let loaded = false
		const timer = setInterval(async () => {
			if (!loaded) {
				loaded = db.data !== null
				if (!loaded) return
			}
			try {
				await save()
				if (onTick) await onTick()
			} catch (e) {
				console.error('[DB] Failed to save database:', e)
			}
		}, intervalMs)

		return timer
	}

	/**
	 * Close the storage connection and clear cached references.
	 *
	 * @returns {Promise<void>}
	 */
	async function close() {
		const driver = db.driver
		db.driver = null
		db.sqlite = null
		try {
			if (driver) await driver.close()
		} finally {
			db.driver = null
			db.sqlite = null
		}
	}

	return {
		db,
		open,
		load,
		save,
		startAutoSave,
		close,
	}
}

export default createDatabaseStore
