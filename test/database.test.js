import test from 'node:test';
import assert from 'node:assert/strict';
import ensureMessageDatabase, { ensureChat, ensureDatabaseDefaults, ensureSettings, ensureUser } from '../lib/database.js';
import { createDefaultDatabase } from '../lib/defaults.js';

test('ensureUser creates a user with defaults and a name', () => {
	const data = createDefaultDatabase();
	const user = ensureUser(data, '628111@s.whatsapp.net', 'Alice');

	assert.equal(user.name, 'Alice');
	assert.equal(user.level, 1);
	assert.equal(data.users['628111@s.whatsapp.net'], user);
});

test('ensureUser preserves stored values and unknown fields', () => {
	const data = createDefaultDatabase();
	data.users['628111@s.whatsapp.net'] = {
		name: 'Old Name',
		level: 42,
		customField: 'keep me',
	};

	const user = ensureUser(data, '628111@s.whatsapp.net', 'New Push Name');

	assert.equal(user.name, 'Old Name');
	assert.equal(user.level, 42);
	assert.equal(user.customField, 'keep me');
	assert.equal(user.limit, 20);
});

test('ensureUser ignores non personal JIDs', () => {
	const data = createDefaultDatabase();
	const result = ensureUser(data, '120363000@newsletter', 'Bot');

	assert.equal(result, null);
	assert.deepEqual(data.users, {});
});

test('ensureChat and ensureSettings merge existing values', () => {
	const data = createDefaultDatabase();
	data.chats['g@g.us'] = { welcome: true, extra: 1 };
	data.settings['bot@s.whatsapp.net'] = { public: false };

	const chat = ensureChat(data, 'g@g.us');
	const settings = ensureSettings(data, 'bot@s.whatsapp.net');

	assert.equal(chat.welcome, true);
	assert.equal(chat.extra, 1);
	assert.equal(chat.detect, false);
	assert.equal(settings.public, false);
	assert.equal(settings.autoread, true);
});

test('ensureDatabaseDefaults normalizes user, group chat and settings', () => {
	const data = createDefaultDatabase();

	ensureDatabaseDefaults(data, {
		sender: '628111@s.whatsapp.net',
		chat: 'group@g.us',
		isGroup: true,
		jid: '628000@s.whatsapp.net',
		name: 'Alice',
	});

	assert.ok(data.users['628111@s.whatsapp.net']);
	assert.ok(data.chats['group@g.us']);
	assert.ok(data.settings['628000@s.whatsapp.net']);
});

test('default handler uses global.db.data', () => {
	const previous = global.db;
	try {
		global.db = { data: createDefaultDatabase() };
		ensureMessageDatabase(
			{
				sender: '628111@s.whatsapp.net',
				chat: 'group@g.us',
				isGroup: true,
				name: 'Alice',
			},
			{ user: { jid: '628000@s.whatsapp.net' } }
		);

		assert.equal(global.db.data.users['628111@s.whatsapp.net'].name, 'Alice');
		assert.ok(global.db.data.chats['group@g.us']);
		assert.ok(global.db.data.settings['628000@s.whatsapp.net']);
	} finally {
		global.db = previous;
	}
});
