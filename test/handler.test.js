import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { protoType, serialize } from '../lib/simple.js';
import { createDefaultDatabase, createDefaultSettings, createDefaultUser } from '../lib/defaults.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

global.__filename = (pathURL = import.meta.url) => (String(pathURL).startsWith('file://') ? fileURLToPath(pathURL) : pathURL);
global.prefix = /^[.]/;
global.owner = [['6280000000000', 'Owner', true]];
global.loadDatabase = async () => global.db?.data;

protoType();
serialize();

const { handler, participantsUpdate } = await import('../handler.js');

// Disable the watchers installed during test import so the test process does not hang.
fs.unwatchFile(path.join(root, 'handler.js'));
fs.unwatchFile(path.join(root, 'lib/print.js'));

function createConn() {
	const replies = [];
	const sent = [];
	const conn = {
		user: { id: '628999@s.whatsapp.net', jid: '628999@s.whatsapp.net', name: 'ChiiBot' },
		chats: {},
		prefix: '.',
		pushMessage: async () => {},
		decodeJid: (jid) => jid,
		getJid: (jid) => jid,
		getName: (jid) => (jid === '628999@s.whatsapp.net' ? 'ChiiBot' : jid.split('@')[0]),
		reply: async (jid, text, quoted, options) => {
			replies.push({ jid, text, quoted, options });
			return { key: { id: `reply-${replies.length}` } };
		},
		sendMessage: async (jid, content, options) => {
			sent.push({ jid, content, options });
			return { key: { id: `sent-${sent.length}` } };
		},
		readMessages: async () => {},
		isInit: false,
	};
	return { conn, replies, sent };
}

function createRawMessage(text, id = 'ABCDEFGHIJKLMNOPQRSTU') {
	return {
		key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id },
		message: { conversation: text },
		pushName: 'Alice',
		messageTimestamp: Math.floor(Date.now() / 1000),
	};
}

function setupDatabase(conn) {
	global.db = {
		data: {
			...createDefaultDatabase(),
			users: {
				'628111@s.whatsapp.net': { ...createDefaultUser('Alice'), registered: true },
			},
			settings: {
				[conn.user.jid]: { ...createDefaultSettings(), autoread: false, gconly: false },
			},
		},
	};
}

test('handler dispatches a command and updates exp, limit, stats', async () => {
	const sender = '628111@s.whatsapp.net';
	const { conn, replies } = createConn();
	setupDatabase(conn);

	let calls = [];
	const plugin = async (m, extra) => {
		calls.push({ m, extra });
	};
	plugin.help = ['ping'];
	plugin.tags = ['tools'];
	plugin.command = ['ping'];
	plugin.limit = 1;
	plugin.exp = 5;
	global.plugins = { 'test-ping.js': plugin };

	const oldLog = console.log;
	console.log = () => {};
	try {
		await handler.call(conn, { messages: [createRawMessage('.ping hello world')] });
	} finally {
		console.log = oldLog;
	}

	assert.equal(calls.length, 1);
	assert.equal(calls[0].extra.usedPrefix, '.');
	assert.equal(calls[0].extra.command, 'ping');
	assert.deepEqual(calls[0].extra.args, ['hello', 'world']);
	assert.equal(calls[0].extra.text, 'hello world');
	assert.equal(calls[0].extra.conn, conn);

	const user = global.db.data.users[sender];
	assert.equal(user.limit, 19);
	assert.ok(user.exp > 0);
	assert.equal(global.db.data.stats['test-ping.js'].total, 1);
	assert.equal(global.db.data.stats['test-ping.js'].success, 1);
	assert.ok(replies.some((r) => r.text === '1 Limit used ✔️'));
});

test('handler enforces owner-only plugins through dfail', async () => {
	const { conn, replies } = createConn();
	setupDatabase(conn);

	let called = 0;
	const plugin = async () => {
		called++;
	};
	plugin.command = /^secret$/;
	plugin.owner = true;
	global.plugins = { 'test-secret.js': plugin };

	const oldLog = console.log;
	console.log = () => {};
	try {
		await handler.call(conn, { messages: [createRawMessage('.secret')] });
	} finally {
		console.log = oldLog;
	}

	assert.equal(called, 0);
	assert.ok(replies.some((r) => r.text === 'Only Owner - This command is only for the bot owner'));
});

test('participantsUpdate sends welcome with the bound connection', async () => {
	const { conn, sent } = createConn();
	setupDatabase(conn);
	global.db.data.chats['group@g.us'] = { welcome: true };
	conn.chats['group@g.us'] = { metadata: { desc: 'Group description' } };
	conn.welcome = 'Hello @user in @subject\n@desc';
	conn.profilePictureUrl = async () => Buffer.from('fake-image');
	conn.adReply = async (...args) => {
		sent.push(args);
	};
	conn.isInit = false;

	await participantsUpdate.call(conn, {
		id: 'group@g.us',
		participants: [{ id: '628111@s.whatsapp.net' }],
		action: 'add',
		simulate: true,
	});

	assert.equal(sent.length, 1);
	const [jid, text] = sent[0];
	assert.equal(jid, 'group@g.us');
	assert.equal(text, 'Hello @628111 in group\nGroup description');
});
