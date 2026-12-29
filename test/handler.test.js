import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { protoType, serialize } from '../src/lib/simple.js'
import { createDefaultDatabase, createDefaultSettings, createDefaultUser } from '../src/lib/defaults.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

global.__filename = (pathURL = import.meta.url) => (String(pathURL).startsWith('file://') ? fileURLToPath(pathURL) : pathURL)
global.prefix = /^[.]/
global.owner = [['6280000000000', 'Owner', true]]
global.loadDatabase = async () => global.db?.data

protoType()
serialize()

const { handler, participantsUpdate } = await import('../src/handler.js')

fs.unwatchFile(path.join(root, 'src/handler.js'))
fs.unwatchFile(path.join(root, 'src/lib/print.js'))

function createConn() {
	const replies = []
	const sent = []
	const conn = {
		user: { id: '628999@s.whatsapp.net', jid: '628999@s.whatsapp.net', name: 'ChiiBot' },
		chats: {},
		prefix: '.',
		pushMessage: async () => {},
		decodeJid: (jid) => jid,
		getJid: (jid) => jid,
		getName: (jid) => (jid === '628999@s.whatsapp.net' ? 'ChiiBot' : jid.split('@')[0]),
		reply: async (jid, text, quoted, options) => {
			replies.push({ jid, text, quoted, options })
			return { key: { id: `reply-${replies.length}` } }
		},
		sendMessage: async (jid, content, options) => {
			sent.push({ jid, content, options })
			return { key: { id: `sent-${sent.length}` } }
		},
		readMessages: async () => {},
		isInit: false,
	}
	return { conn, replies, sent }
}

function createRawMessage(text, id = 'ABCDEFGHIJKLMNOPQRSTU') {
	return {
		key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id },
		message: { conversation: text },
		pushName: 'Alice',
		messageTimestamp: Math.floor(Date.now() / 1000),
	}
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
	}
}

test('handler dispatches a command and updates exp, limit, stats', async () => {
	const sender = '628111@s.whatsapp.net'
	const { conn, replies } = createConn()
	setupDatabase(conn)

	let calls = []
	const plugin = async (m, extra) => {
		calls.push({ m, extra })
	}
	plugin.help = ['ping']
	plugin.tags = ['tools']
	plugin.command = ['ping']
	plugin.limit = 1
	plugin.exp = 5
	global.plugins = { 'test-ping.js': plugin }

	const oldLog = console.log
	console.log = () => {}
	try {
		await handler.call(conn, { messages: [createRawMessage('.ping hello world')] })
	} finally {
		console.log = oldLog
	}

	assert.equal(calls.length, 1)
	assert.equal(calls[0].extra.usedPrefix, '.')
	assert.equal(calls[0].extra.command, 'ping')
	assert.deepEqual(calls[0].extra.args, ['hello', 'world'])
	assert.equal(calls[0].extra.text, 'hello world')
	assert.equal(calls[0].extra.conn, conn)

	const user = global.db.data.users[sender]
	assert.equal(user.limit, 19)
	assert.ok(user.exp > 0)
	assert.equal(global.db.data.stats['test-ping.js'].total, 1)
	assert.equal(global.db.data.stats['test-ping.js'].success, 1)
	assert.ok(replies.some((r) => r.text === '1 Limit used ✔️'))
})

test('handler enforces owner-only plugins through dfail', async () => {
	const { conn, replies } = createConn()
	setupDatabase(conn)

	let called = 0
	const plugin = async () => {
		called++
	}
	plugin.command = /^secret$/
	plugin.owner = true
	global.plugins = { 'test-secret.js': plugin }

	const oldLog = console.log
	console.log = () => {}
	try {
		await handler.call(conn, { messages: [createRawMessage('.secret')] })
	} finally {
		console.log = oldLog
	}

	assert.equal(called, 0)
	assert.ok(replies.some((r) => r.text === 'Only Owner - This command is only for the bot owner'))
})

test('participantsUpdate sends welcome with the bound connection', async () => {
	const { conn, sent } = createConn()
	setupDatabase(conn)
	global.db.data.chats['group@g.us'] = { welcome: true }
	conn.chats['group@g.us'] = { metadata: { desc: 'Group description' } }
	conn.welcome = 'Hello @user in @subject\n@desc'
	conn.profilePictureUrl = async () => Buffer.from('fake-image')
	conn.adReply = async (...args) => {
		sent.push(args)
	}
	conn.isInit = false

	await participantsUpdate.call(conn, {
		id: 'group@g.us',
		participants: [{ id: '628111@s.whatsapp.net' }],
		action: 'add',
		simulate: true,
	})

	assert.equal(sent.length, 1)
	const [jid, text] = sent[0]
	assert.equal(jid, 'group@g.us')
	assert.equal(text, 'Hello @628111 in group\nGroup description')
})

test('handler runs all, before, main, and after hooks in order', async () => {
	const { conn } = createConn()
	setupDatabase(conn)

	const events = []
	const plugin = async () => {
		events.push('main')
	}
	plugin.command = ['hooked']
	plugin.all = async () => {
		events.push('all')
	}
	plugin.before = async () => {
		events.push('before')
		return false
	}
	plugin.after = async () => {
		events.push('after')
	}
	global.plugins = { 'test-hooked.js': plugin }

	const oldLog = console.log
	console.log = () => {}
	try {
		await handler.call(conn, { messages: [createRawMessage('.hooked')] })
	} finally {
		console.log = oldLog
	}

	assert.deepEqual(events, ['all', 'before', 'main', 'after'])
})

test('handler skips a plugin main handler when before returns true', async () => {
	const { conn } = createConn()
	setupDatabase(conn)

	let mainCalled = 0
	const plugin = async () => {
		mainCalled++
	}
	plugin.command = ['skipped']
	plugin.before = async () => true
	global.plugins = { 'test-skipped.js': plugin }

	const oldLog = console.log
	console.log = () => {}
	try {
		await handler.call(conn, { messages: [createRawMessage('.skipped')] })
	} finally {
		console.log = oldLog
	}

	assert.equal(mainCalled, 0)
})

test('handler reports plugin errors and records failed stats', async () => {
	const { conn, replies } = createConn()
	setupDatabase(conn)
	conn.onWhatsApp = async () => [{ exists: false }]

	const plugin = async () => {
		throw new Error('boom')
	}
	plugin.command = ['boom']
	plugin.tags = ['tools']
	global.plugins = { 'test-boom.js': plugin }

	const oldLog = console.log
	const oldError = console.error
	console.log = () => {}
	console.error = () => {}
	try {
		await handler.call(conn, { messages: [createRawMessage('.boom')] })
	} finally {
		console.log = oldLog
		console.error = oldError
	}

	assert.ok(replies.some((r) => String(r.text).includes('boom')))
	assert.equal(global.db.data.stats['test-boom.js'].total, 1)
	assert.equal(global.db.data.stats['test-boom.js'].success, 0)
})

test('participantsUpdate sends promote message when detect is enabled', async () => {
	const { conn, sent } = createConn()
	setupDatabase(conn)
	global.db.data.chats['group@g.us'] = { detect: true }
	conn.chats['group@g.us'] = { metadata: { desc: 'Group description' } }
	conn.spromote = '@user is now an admin!'
	conn.parseMention = (text) => [...String(text).matchAll(/@(\d+)/g)].map((match) => `${match[1]}@s.whatsapp.net`)
	conn.isInit = false

	await participantsUpdate.call(conn, {
		id: 'group@g.us',
		participants: [{ id: '628111@s.whatsapp.net' }],
		action: 'promote',
		simulate: true,
	})

	assert.equal(sent.length, 1)
	assert.equal(sent[0].content.text, '@628111 is now an admin!')
	assert.deepEqual(sent[0].content.mentions, ['628111@s.whatsapp.net'])
})
