import fs from 'fs';
import path from 'path';
import Database from 'better-sqlite3';
import { createDefaultDatabase } from './defaults.js';

/**
 * Store SQLite sederhana untuk seluruh state bot (JSON di kolom `database.data`).
 * Modul ini memisahkan urusan I/O database dari bootstrap koneksi WhatsApp.
 *
 * @param {{ dbFile: string, defaultData?: () => Record<string, any> }} options
 */
export function createDatabaseStore({ dbFile, defaultData = createDefaultDatabase }) {
	/** @type {{ sqlite: import('better-sqlite3').Database | null, data: Record<string, any> | null }} */
	const db = {
		sqlite: null,
		data: null,
	};

	/** @type {import('better-sqlite3').Statement | null} */
	let updateStmt = null;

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

	function load() {
		const sqlite = open();
		if (db.data !== null) return db.data;

		db.data = defaultData();

		const row = sqlite.prepare('SELECT data FROM database WHERE id = 1').get();

		if (row?.data) {
			try {
				Object.assign(db.data, JSON.parse(row.data));
			} catch {
				console.error('[DB] JSON rusak, reset database');
			}
		} else {
			sqlite.prepare('INSERT OR IGNORE INTO database (id, data) VALUES (1, ?)').run(JSON.stringify(db.data));
		}

		return db.data;
	}

	function save() {
		if (!db.sqlite || !db.data) return false;
		if (!updateStmt) updateStmt = db.sqlite.prepare('UPDATE database SET data = ? WHERE id = 1');
		updateStmt.run(JSON.stringify(db.data));
		return true;
	}

	/**
	 * @param {{ intervalMs?: number, onTick?: () => void | Promise<void> }} [options]
	 */
	function startAutoSave({ intervalMs = 5000, onTick } = {}) {
		const timer = setInterval(async () => {
			try {
				save();
				if (onTick) await onTick();
			} catch (e) {
				console.error('[DB] Gagal menyimpan database:', e);
			}
		}, intervalMs);

		return timer;
	}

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
