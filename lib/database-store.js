import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { createDefaultDatabase } from './defaults.js';

/**
 * Create the SQLite-backed store for all bot state.
 *
 * The database is persisted as JSON in the `database.data` column and
 * separates database I/O concerns from the WhatsApp connection bootstrap.
 *
 * @param {{ dbFile: string, defaultData?: () => Record<string, any> }} options - Database file path and default data factory.
 * @returns {{
 *   db: { sqlite: import('better-sqlite3').Database | null, data: Record<string, any> | null },
 *   open: () => import('better-sqlite3').Database,
 *   load: () => Record<string, any>,
 *   save: () => boolean,
 *   startAutoSave: (options?: { intervalMs?: number, onTick?: () => void | Promise<void> }) => NodeJS.Timeout,
 *   close: () => void,
 * }} Store API.
 */
export function createDatabaseStore({ dbFile, defaultData = createDefaultDatabase }) {
	/** @type {{ sqlite: import('better-sqlite3').Database | null, data: Record<string, any> | null }} */
	const db = {
		sqlite: null,
		data: null,
	};

	/** @type {import('better-sqlite3').Statement | null} */
	let updateStmt = null;

	/**
	 * Open the SQLite database and ensure the state table exists.
	 *
	 * @returns {import('better-sqlite3').Database} The open database connection.
	 */
	function open() {
		if (db.sqlite) return db.sqlite;

		fs.mkdirSync(path.dirname(dbFile), { recursive: true });

		db.sqlite = new Database(dbFile);
		db.sqlite.pragma('journal_mode = WAL');
		db.sqlite.pragma('synchronous = NORMAL');
		db.sqlite.pragma('wal_autocheckpoint = 1000');

		db.sqlite.exec(`
			CREATE TABLE IF NOT EXISTS database (
				id INTEGER PRIMARY KEY,
				data TEXT
			)
		`);

		updateStmt = db.sqlite.prepare('UPDATE database SET data = ? WHERE id = 1');
		return db.sqlite;
	}

	/**
	 * Load persisted state into memory, creating default state when none exists.
	 *
	 * @returns {Record<string, any>} The in-memory database data.
	 */
	function load() {
		const sqlite = open();
		if (db.data !== null) return db.data;

		db.data = defaultData();

		const row = sqlite.prepare('SELECT data FROM database WHERE id = 1').get();

		if (row?.data) {
			try {
				Object.assign(db.data, JSON.parse(row.data));
			} catch {
				console.error('[DB] Corrupted JSON, resetting database');
			}
		} else {
			sqlite.prepare('INSERT OR IGNORE INTO database (id, data) VALUES (1, ?)').run(JSON.stringify(db.data));
		}

		return db.data;
	}

	/**
	 * Persist the current in-memory state to SQLite.
	 *
	 * @returns {boolean} `true` when a write was performed, otherwise `false`.
	 */
	function save() {
		if (!db.sqlite || !db.data) return false;
		if (!updateStmt) updateStmt = db.sqlite.prepare('UPDATE database SET data = ? WHERE id = 1');
		updateStmt.run(JSON.stringify(db.data));
		return true;
	}

	/**
	 * Start a periodic timer that saves the database and optionally runs a task.
	 *
	 * @param {{ intervalMs?: number, onTick?: () => void | Promise<void> }} [options] - Interval and tick callback.
	 * @returns {NodeJS.Timeout} The timer handle, which can be cleared to stop auto-saving.
	 */
	function startAutoSave({ intervalMs = 5000, onTick } = {}) {
		const timer = setInterval(async () => {
			try {
				save();
				if (onTick) await onTick();
			} catch (e) {
				console.error('[DB] Failed to save database:', e);
			}
		}, intervalMs);

		return timer;
	}

	/**
	 * Close the SQLite connection and clear cached statements.
	 *
	 * @returns {void}
	 */
	function close() {
		try {
			db.sqlite?.close();
		} finally {
			db.sqlite = null;
			updateStmt = null;
		}
	}

	return {
		db,
		open,
		load,
		save,
		startAutoSave,
		close,
	};
}
