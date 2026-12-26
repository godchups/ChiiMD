import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { useSQLiteAuthState } from '../lib/useSQLite.js';

test('useSQLiteAuthState stores creds and allowed keys', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-auth-'));

	try {
		const auth = await useSQLiteAuthState(dir);
		auth.state.creds.me = { id: '628111@s.whatsapp.net', name: 'Test' };
		await auth.saveCreds();

		await auth.state.keys.set({
			session: { key1: { token: 'abc' } },
			'sender-key-memory': { ignored: { token: 'x' } },
		});

		assert.deepEqual(await auth.state.keys.get('session', ['key1']), { key1: { token: 'abc' } });
		assert.deepEqual(await auth.state.keys.get('sender-key-memory', ['ignored']), { ignored: null });
		auth.close();

		const reopened = await useSQLiteAuthState(dir);
		assert.equal(reopened.state.creds.me.name, 'Test');
		assert.deepEqual(await reopened.state.keys.get('session', ['key1']), { key1: { token: 'abc' } });
		reopened.close();
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
