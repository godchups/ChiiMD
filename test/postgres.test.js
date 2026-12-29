import test from 'node:test'
import assert from 'node:assert/strict'
import { createDatabaseStore } from '../src/lib/database-store.js'
import { createPostgresDriver } from '../src/lib/db/postgres-driver.js'
import { useAuthState } from '../src/lib/auth-state.js'

const url = process.env.TEST_DATABASE_URL
const skip = url ? false : 'set TEST_DATABASE_URL to run PostgreSQL tests'

test('postgres driver exposes the shared storage interface', { skip }, async () => {
	const driver = await createPostgresDriver({ connectionString: url })
	await driver.init()
	assert.equal(driver.kind, 'postgres')

	const state = `{"run":${Date.now()}}`
	await driver.setState(state)
	assert.equal(await driver.getState(), state)

	await driver.setKey('session', 'pg-key', '{"v":1}')
	assert.equal(await driver.getKey('session', 'pg-key'), '{"v":1}')
	await driver.deleteKey('session', 'pg-key')
	assert.equal(await driver.getKey('session', 'pg-key'), null)

	await driver.setCreds('{"me":true}')
	assert.equal(await driver.getCreds(), '{"me":true}')

	await driver.close()
})

test('database store round-trips through PostgreSQL', { skip }, async () => {
	const store = await createDatabaseStore({ kind: 'postgres', connectionString: url })
	const data = await store.load()
	data.users['pg@s.whatsapp.net'] = { name: 'PgUser', level: 3 }
	await store.save()
	await store.close()

	const reopened = await createDatabaseStore({ kind: 'postgres', connectionString: url })
	const restored = await reopened.load()
	assert.equal(restored.users['pg@s.whatsapp.net'].name, 'PgUser')
	await reopened.close()
})

test('auth state works on the postgres backend', { skip }, async () => {
	const auth = await useAuthState({ kind: 'postgres', connectionString: url })
	auth.state.creds.me = { id: '628111@s.whatsapp.net', name: 'PgAuth' }
	await auth.saveCreds()
	await auth.state.keys.set({ session: { pgkey: { token: 'abc' } } })
	assert.deepEqual(await auth.state.keys.get('session', ['pgkey']), { pgkey: { token: 'abc' } })
	await auth.close()
})
