import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Database from 'better-sqlite3';
import { createDatabaseStore } from '../lib/database-store.js';

test('database store persists and restores data', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-db-'));
	const dbFile = path.join(dir, 'database.db');

	try {
		const store = createDatabaseStore({ dbFile });
		const data = store.load();

		assert.equal(data.users && typeof data.users, 'object');
		data.users['628111@s.whatsapp.net'] = { name: 'Alice', level: 7 };
		assert.equal(store.save(), true);
		store.close();

		const reopened = createDatabaseStore({ dbFile });
		const restored = reopened.load();
		assert.equal(restored.users['628111@s.whatsapp.net'].name, 'Alice');
		assert.equal(restored.users['628111@s.whatsapp.net'].level, 7);
		reopened.close();
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('database store resets corrupted JSON and seeds missing row', () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-db-'));
	const dbFile = path.join(dir, 'database.db');

	try {
		const store = createDatabaseStore({ dbFile });
		const data = store.load();
		data.chats['x@g.us'] = { welcome: true };
		store.save();
		store.close();

		// Intentionally corrupt the table contents.
		const raw = new Database(dbFile);
		raw.prepare('UPDATE database SET data = ? WHERE id = 1').run('{not json');
		raw.close();

		const reopened = createDatabaseStore({ dbFile });
		const restored = reopened.load();
		assert.deepEqual(restored.users, {});
		assert.deepEqual(restored.chats, {});
		reopened.close();
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
