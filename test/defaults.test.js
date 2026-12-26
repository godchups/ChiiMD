import test from 'node:test';
import assert from 'node:assert/strict';
import {
	DEFAULT_CHAT,
	DEFAULT_SETTINGS,
	DEFAULT_USER,
	createDefaultChat,
	createDefaultDatabase,
	createDefaultSettings,
	createDefaultUser,
} from '../lib/defaults.js';

test('default factories return fresh copies', () => {
	const a = createDefaultUser('Alice');
	const b = createDefaultUser('Bob');

	assert.equal(a.name, 'Alice');
	assert.equal(b.name, 'Bob');
	assert.notEqual(a, b);
	assert.notEqual(a, DEFAULT_USER);
	assert.equal(DEFAULT_USER.name, undefined);
});

test('default user keeps the original schema fields', () => {
	assert.equal(DEFAULT_USER.exp, 0);
	assert.equal(DEFAULT_USER.level, 1);
	assert.equal(DEFAULT_USER.limit, 20);
	assert.equal(DEFAULT_USER.role, 'Newbie');
	assert.equal(DEFAULT_USER.registered, false);
	assert.equal(DEFAULT_USER.lastmonthly, 0);
	assert.equal(DEFAULT_USER.legendary, 0);
});

test('chat and settings factories do not share references', () => {
	const chat = createDefaultChat();
	const settings = createDefaultSettings();

	assert.notEqual(chat, DEFAULT_CHAT);
	assert.notEqual(settings, DEFAULT_SETTINGS);
	assert.deepEqual(chat, DEFAULT_CHAT);
	assert.deepEqual(settings, DEFAULT_SETTINGS);
});

test('default database has the expected namespaces', () => {
	assert.deepEqual(Object.keys(createDefaultDatabase()), ['users', 'chats', 'stats', 'msgs', 'sticker', 'settings']);
});
