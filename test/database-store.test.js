import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import Database from 'better-sqlite3'
import { createDatabaseStore } from '../src/lib/database-store.js'
import { createSqliteDriver } from '../src/lib/db/sqlite-driver.js'
import { normalizeKind } from '../src/lib/db/driver.js'

test('database store persists and restores data', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-db-'))
	const dbFile = path.join(dir, 'database.db')

	try {
		const store = await createDatabaseStore({ dbFile })
		const data = await store.load()

		assert.equal(data.users && typeof data.users, 'object')
		data.users['628111@s.whatsapp.net'] = { name: 'Alice', level: 7 }
		assert.equal(await store.save(), true)
		await store.close()

		const reopened = await createDatabaseStore({ dbFile })
		const restored = await reopened.load()
		assert.equal(restored.users['628111@s.whatsapp.net'].name, 'Alice')
		assert.equal(restored.users['628111@s.whatsapp.net'].level, 7)
		await reopened.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

test('database store resets corrupted JSON and seeds missing row', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-db-'))
	const dbFile = path.join(dir, 'database.db')

	try {
		const store = await createDatabaseStore({ dbFile })
		const data = await store.load()
		data.chats['x@g.us'] = { welcome: true }
		await store.save()
		await store.close()

		const raw = new Database(dbFile)
		raw.prepare('UPDATE database SET data = ? WHERE id = 1').run('{not json')
		raw.close()

		const reopened = await createDatabaseStore({ dbFile })
		const restored = await reopened.load()
		assert.deepEqual(restored.users, {})
		assert.deepEqual(restored.chats, {})
		await reopened.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

test('sqlite driver exposes the shared storage interface', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-driver-'))

	try {
		const driver = await createSqliteDriver({ dbFile: path.join(dir, 'x.db') })
		assert.equal(driver.kind, 'sqlite')

		assert.equal(await driver.getState(), null)
		await driver.seedState('{"a":1}')
		await driver.seedState('{"a":2}')
		assert.equal(await driver.getState(), '{"a":1}')
		await driver.setState('{"a":3}')
		assert.equal(await driver.getState(), '{"a":3}')

		assert.equal(await driver.getKey('session', 'k'), null)
		await driver.setKey('session', 'k', '{"v":1}')
		assert.equal(await driver.getKey('session', 'k'), '{"v":1}')
		await driver.deleteKey('session', 'k')
		assert.equal(await driver.getKey('session', 'k'), null)

		await driver.setCreds('{"me":true}')
		assert.equal(await driver.getCreds(), '{"me":true}')

		await driver.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

test('normalizeKind maps backend aliases', () => {
	assert.equal(normalizeKind('postgres'), 'postgres')
	assert.equal(normalizeKind('PostgreSQL'), 'postgres')
	assert.equal(normalizeKind('pg'), 'postgres')
	assert.equal(normalizeKind('sqlite3'), 'sqlite')
	assert.equal(normalizeKind('better-sqlite3'), 'sqlite')
	assert.equal(normalizeKind(undefined), 'sqlite')
	assert.equal(normalizeKind('unknown'), 'sqlite')
})
