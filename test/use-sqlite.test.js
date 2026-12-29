import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { useSQLiteAuthState } from '../src/lib/useSQLite.js'
import { useAuthState } from '../src/lib/auth-state.js'
import { createStorageDriver } from '../src/lib/db/driver.js'

test('useAuthState honors the sqlite backend', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-auth-'))

	try {
		const auth = await useAuthState({ kind: 'sqlite', folder: dir })
		auth.state.creds.me = { id: '628222@s.whatsapp.net', name: 'Generic' }
		await auth.saveCreds()
		await auth.close()

		const reopened = await useAuthState({ kind: 'sqlite', folder: dir })
		assert.equal(reopened.state.creds.me.name, 'Generic')
		await reopened.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

test('createStorageDriver defaults to sqlite', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-driver-'))

	try {
		const driver = await createStorageDriver({ dbFile: path.join(dir, 'd.db') })
		assert.equal(driver.kind, 'sqlite')
		await driver.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})

test('useSQLiteAuthState stores creds and allowed keys', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-auth-'))

	try {
		const auth = await useSQLiteAuthState(dir)
		auth.state.creds.me = { id: '628111@s.whatsapp.net', name: 'Test' }
		await auth.saveCreds()

		await auth.state.keys.set({
			session: { key1: { token: 'abc' } },
			'sender-key-memory': { ignored: { token: 'x' } },
		})

		assert.deepEqual(await auth.state.keys.get('session', ['key1']), { key1: { token: 'abc' } })
		assert.deepEqual(await auth.state.keys.get('sender-key-memory', ['ignored']), { ignored: null })
		await auth.close()

		const reopened = await useSQLiteAuthState(dir)
		assert.equal(reopened.state.creds.me.name, 'Test')
		assert.deepEqual(await reopened.state.keys.get('session', ['key1']), { key1: { token: 'abc' } })
		await reopened.close()
	} finally {
		fs.rmSync(dir, { recursive: true, force: true })
	}
})
