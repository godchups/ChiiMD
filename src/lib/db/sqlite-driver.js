import fs from 'fs'
import path from 'path'
import Database from 'better-sqlite3'

/**
 * @file SQLite driver for the bot storage layer.
 *
 * `better-sqlite3` is synchronous, so the implementation opens the database
 * eagerly and wraps queries after the synchronous work is done. The async
 * surface matches the PostgreSQL driver so callers do not care which backend
 * is active.
 */

/**
 * Create a SQLite storage driver.
 *
 * @param {{ dbFile: string }} options - Path to the SQLite database file.
 * @returns {import('./driver.js').StorageDriver} A ready-to-use driver.
 */
export function createSqliteDriver({ dbFile }) {
	fs.mkdirSync(path.dirname(dbFile), { recursive: true })

	const database = new Database(dbFile)
	database.pragma('journal_mode = WAL')
	database.pragma('synchronous = NORMAL')
	database.pragma('wal_autocheckpoint = 1000')
	database.pragma('temp_store = MEMORY')
	database.pragma('foreign_keys = ON')

	database.exec(`
		CREATE TABLE IF NOT EXISTS database (
			id INTEGER PRIMARY KEY,
			data TEXT
		);

		CREATE TABLE IF NOT EXISTS creds (
			id INTEGER PRIMARY KEY CHECK (id = 1),
			data TEXT NOT NULL,
			updated_at INTEGER
		);

		CREATE TABLE IF NOT EXISTS keys (
			category TEXT NOT NULL,
			id TEXT NOT NULL,
			data TEXT,
			updated_at INTEGER,
			PRIMARY KEY (category, id)
		);
	`)

	const stmtGetState = database.prepare('SELECT data FROM database WHERE id = 1')
	const stmtInsertState = database.prepare('INSERT OR IGNORE INTO database (id, data) VALUES (1, ?)')
	const stmtSetState = database.prepare('INSERT OR REPLACE INTO database (id, data) VALUES (1, ?)')

	const stmtGetCreds = database.prepare('SELECT data FROM creds WHERE id = 1')
	const stmtSetCreds = database.prepare('INSERT OR REPLACE INTO creds (id, data, updated_at) VALUES (1, ?, ?)')
	const stmtGetKey = database.prepare('SELECT data FROM keys WHERE category = ? AND id = ?')
	const stmtSetKey = database.prepare('INSERT OR REPLACE INTO keys (category, id, data, updated_at) VALUES (?, ?, ?, ?)')
	const stmtDelKey = database.prepare('DELETE FROM keys WHERE category = ? AND id = ?')

	return {
		kind: 'sqlite',
		native: database,

		async init() {},

		async getState() {
			const row = stmtGetState.get()
			return row ? row.data : null
		},

		async seedState(data) {
			stmtInsertState.run(data)
		},

		async setState(data) {
			stmtSetState.run(data)
			return true
		},

		async getCreds() {
			const row = stmtGetCreds.get()
			return row ? row.data : null
		},

		async setCreds(data) {
			stmtSetCreds.run(data, Date.now())
		},

		async getKey(category, id) {
			const row = stmtGetKey.get(category, id)
			return row ? row.data : null
		},

		async setKey(category, id, data) {
			stmtSetKey.run(category, id, data, Date.now())
		},

		async deleteKey(category, id) {
			stmtDelKey.run(category, id)
		},

		async close() {
			try {
				database.close()
			} catch {}
		},
	}
}

export default createSqliteDriver
