import pg from 'pg'

/**
 * @file PostgreSQL driver for the bot storage layer.
 *
 * Uses a small connection pool (`pg.Pool`) and keeps statements simple so the
 * driver can be tested against a real server through `DATABASE_URL`. The schema
 * mirrors the SQLite driver one-to-one (`database`, `creds`, `keys`).
 */

const SCHEMA = `
	CREATE TABLE IF NOT EXISTS database (
		id INTEGER PRIMARY KEY,
		data TEXT
	);

	CREATE TABLE IF NOT EXISTS creds (
		id INTEGER PRIMARY KEY CHECK (id = 1),
		data TEXT NOT NULL,
		updated_at BIGINT
	);

	CREATE TABLE IF NOT EXISTS keys (
		category TEXT NOT NULL,
		id TEXT NOT NULL,
		data TEXT,
		updated_at BIGINT,
		PRIMARY KEY (category, id)
	);
`

/**
 * Create a PostgreSQL storage driver.
 *
 * Connection settings come from the explicit `connectionString` or from the
 * standard `PG*`/`DATABASE_URL` environment variables understood by `pg`.
 *
 * When `searchPath` is set, that schema is created if needed and used for the
 * whole connection, so the bot data and the auth state can live in separate
 * schemas of the same PostgreSQL database.
 *
 * @param {{ connectionString?: string, ssl?: boolean | object, pool?: object, searchPath?: string }} [options={}] - Pool configuration.
 * @returns {import('./driver.js').StorageDriver} A lazy driver; call `init()` before use.
 */
export function createPostgresDriver({ connectionString, ssl, pool, searchPath } = {}) {
	const client = new pg.Pool({
		connectionString,
		ssl: ssl ?? (connectionString && /sslmode=require/.test(connectionString) ? { rejectUnauthorized: false } : undefined),
		...pool,
	})

	let ready = null

	/**
	 * Run a query once the schema is ready.
	 *
	 * @param {string} text - SQL statement with `$n` placeholders.
	 * @param {any[]} [params=[]] - Query parameters.
	 * @returns {Promise<import('pg').QueryResult>}
	 */
	async function query(text, params = []) {
		if (ready) await ready
		return client.query(text, params)
	}

	return {
		kind: 'postgres',
		native: client,

		async init() {
			if (ready) return ready
			ready = (async () => {
				if (searchPath) {
					const schema = String(searchPath).replace(/[^a-zA-Z0-9_]/g, '')
					if (!schema) throw new Error(`Invalid searchPath: ${searchPath}`)
					await client.query(`CREATE SCHEMA IF NOT EXISTS "${schema}"`)
					await client.query(`SET search_path TO "${schema}"`)
				}
				await client.query(SCHEMA)
			})().catch((error) => {
				ready = null
				throw error
			})
			return ready
		},

		async getState() {
			const result = await query('SELECT data FROM database WHERE id = 1')
			return result.rows[0] ? result.rows[0].data : null
		},

		async seedState(data) {
			await query('INSERT INTO database (id, data) VALUES (1, $1) ON CONFLICT (id) DO NOTHING', [data])
		},

		async setState(data) {
			await query(
				`INSERT INTO database (id, data) VALUES (1, $1)
				 ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
				[data]
			)
			return true
		},

		async getCreds() {
			const result = await query('SELECT data FROM creds WHERE id = 1')
			return result.rows[0] ? result.rows[0].data : null
		},

		async setCreds(data) {
			await query(
				`INSERT INTO creds (id, data, updated_at) VALUES (1, $1, $2)
				 ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
				[data, Date.now()]
			)
		},

		async getKey(category, id) {
			const result = await query('SELECT data FROM keys WHERE category = $1 AND id = $2', [category, id])
			return result.rows[0] ? result.rows[0].data : null
		},

		async setKey(category, id, data) {
			await query(
				`INSERT INTO keys (category, id, data, updated_at) VALUES ($1, $2, $3, $4)
				 ON CONFLICT (category, id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
				[category, id, data, Date.now()]
			)
		},

		async deleteKey(category, id) {
			await query('DELETE FROM keys WHERE category = $1 AND id = $2', [category, id])
		},

		async close() {
			try {
				await client.end()
			} catch {}
		},
	}
}

export default createPostgresDriver
