import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { protoType, serialize, smsg } from '../src/lib/simple.js'

protoType()
serialize()

function createConn() {
	const ev = new EventEmitter()
	const emitted = []
	ev.on('message.delete', (key) => emitted.push(key))
	return {
		user: { id: '628999@s.whatsapp.net', jid: '628999@s.whatsapp.net', name: 'Bot' },
		chats: {},
		ev,
		emitted,
		decodeJid: (jid) => jid,
		getJid: (jid) => jid,
		getName: (jid) => (jid === '628999@s.whatsapp.net' ? 'Bot' : String(jid).split('@')[0]),
		loadMessage: () => null,
	}
}

test('smsg exposes text, mtype, chat, sender and allows text overrides', () => {
	const conn = createConn()
	const m = smsg(conn, {
		key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id: 'ABCDEFGHIJKLMNOPQRSTU' },
		message: { conversation: 'hello' },
		pushName: 'Alice',
	})

	assert.equal(m.id, 'ABCDEFGHIJKLMNOPQRSTU')
	assert.equal(m.chat, '628111@s.whatsapp.net')
	assert.equal(m.sender, '628111@s.whatsapp.net')
	assert.equal(m.isGroup, false)
	assert.equal(m.fromMe, false)
	assert.equal(m.mtype, 'conversation')
	assert.equal(m.text, 'hello')
	assert.equal(m.name, 'Alice')
	assert.equal(m.isBaileys, false)

	m.text = 'override'
	assert.equal(m.text, 'override')
})

test('smsg resolves quoted message helpers', () => {
	const conn = createConn()
	const m = smsg(conn, {
		key: { remoteJid: 'group@g.us', participant: '628111@s.whatsapp.net', fromMe: false, id: 'ABCDEFGHIJKLMNOPQRSTU' },
		message: {
			extendedTextMessage: {
				text: 'replying',
				contextInfo: {
					stanzaId: 'quoted-id',
					participant: '628222@s.whatsapp.net',
					quotedMessage: { conversation: 'original text' },
				},
			},
		},
	})

	assert.equal(m.isGroup, true)
	assert.ok(m.quoted)
	assert.equal(m.quoted.id, 'quoted-id')
	assert.equal(m.quoted.text, 'original text')
	assert.equal(m.quoted.sender, '628222@s.whatsapp.net')
	assert.equal(m.quoted.chat, 'group@g.us')
})

test('smsg detects media messages', () => {
	const conn = createConn()
	const m = smsg(conn, {
		key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id: 'ABCDEFGHIJKLMNOPQRSTU' },
		message: { imageMessage: { url: 'https://example.com/image', mimetype: 'image/png', caption: 'caption text' } },
	})

	assert.equal(m.mtype, 'imageMessage')
	assert.equal(m.mediaType, 'imageMessage')
	assert.ok(m.mediaMessage.imageMessage)
	assert.equal(m.text, 'caption text')
})

test('protocol messages emit message.delete', () => {
	const conn = createConn()
	const m = smsg(conn, {
		key: { remoteJid: '628111@s.whatsapp.net', fromMe: false, id: 'ABCDEFGHIJKLMNOPQRSTU' },
		message: {
			protocolMessage: {
				type: 0,
				key: { remoteJid: '628111@s.whatsapp.net', id: 'target-id', fromMe: false },
			},
		},
	})

	assert.equal(m.mtype, 'protocolMessage')
	assert.equal(conn.emitted.length, 1)
	assert.equal(conn.emitted[0].id, 'target-id')
})

test('protoType string helpers work on primitives', () => {
	assert.equal('hello'.capitalize(), 'Hello')
	assert.equal('hello world'.capitalizeV2(), 'Hello World')
	assert.equal('123'.isNumber(), true)
	assert.equal('abc'.isNumber(), false)
	assert.equal('abc'.getRandom().length, 1)
	assert.ok(['a', 'b', 'c'].includes(['a', 'b', 'c'].getRandom()))
	assert.equal('123@s.whatsapp.net'.decodeJid(), '123@s.whatsapp.net')
	assert.equal((90061000).toTimeString(), '1 days 1 hours 1 minutes 1 seconds')
})
