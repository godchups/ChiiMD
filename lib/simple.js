import NodeCache from '@cacheable/node-cache'
import MakeWASocket, { S_WHATSAPP_NET } from 'baileys'

import store from './store.js'
import { createConsoleLogger } from './logger.js'
import { debugLog } from './debug.js'
import { smsg } from './message.js'
import { createMediaMethods } from './socket/media.js'
import { createInteractiveMethods } from './socket/interactive.js'
import { createContactMethods } from './socket/contacts.js'
import { createMessagingMethods } from './socket/messaging.js'

export { smsg, serialize } from './message.js'
export { protoType, logic } from './prototypes.js'

/**
 * Turn a map of socket methods into property descriptors.
 *
 * @param {Record<string, Function>} methods - Methods to attach.
 * @returns {Record<string, PropertyDescriptor>} Property descriptors.
 */
function toPropertyDescriptors(methods) {
	return Object.fromEntries(
		Object.entries(methods).map(([name, value]) => [
			name,
			{
				value,
				enumerable: true,
			},
		])
	)
}

/**
 * Create a Baileys socket and attach the bot's compatibility helpers.
 *
 * @param {import('baileys').UserFacingSocketConfig} connectionOptions - Options passed to Baileys.
 * @param {{ chats?: Record<string, any> }} [options={}] - Initial socket options, including cached chats.
 * @returns {import('baileys').WASocket} The extended WhatsApp socket.
 */
export function makeWASocket(connectionOptions, options = {}) {
	/** @type {import('baileys').WASocket} */
	const conn = MakeWASocket(connectionOptions)

	conn.isLid = new NodeCache({ stdTTL: 60 * 60 })

	const mediaMethods = createMediaMethods(conn)
	const interactiveMethods = createInteractiveMethods(conn)
	const contactMethods = createContactMethods(conn)
	const messagingMethods = createMessagingMethods(conn)

	const OriginalSendMessage = conn.sendMessage.bind(conn)

	const sock = Object.defineProperties(conn, {
		chats: {
			value: { ...(options.chats || {}) },
			writable: true,
		},
		sendMessage: {
			/**
			 * Send a message with the bot's music annotation and automatic mention parsing.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {Record<string, any>} content - Message content to send.
			 * @param {Record<string, any>} [sendOptions={}] - Baileys send options.
			 * @returns {Promise<any>} The sent message result.
			 */
			value(jid, content, sendOptions = {}) {
				debugLog('sendMessage', { jid, content, options: sendOptions })
				return OriginalSendMessage(
					jid,
					{
						...content,
						streamingSidecar: 'Omw4hLediba3yg==',
						annotations: [
							{
								embeddedContent: {
									embeddedMusic: {
										musicContentMediaId: 12,
										songId: 11,
										author: global.author,
										title: global.namebot,
										artistAttribution: 'https://github.com/godchups/KyooBot',
									},
								},
								embeddedAction: true,
							},
						],
						mentions: content.mentions || conn.parseMention(content?.text || content?.caption || ''),
					},
					{
						...sendOptions,
						useCachedGroupMetadata: sendOptions.useCachedGroupMetadata || true,
					}
				)
			},
		},
		decodeJid: {
			/**
			 * Normalize a JID by decoding its device suffix when present.
			 *
			 * @param {string} jid - JID to decode.
			 * @returns {string | null} The normalized JID, or `null` for an empty value.
			 */
			value(jid) {
				if (!jid || typeof jid !== 'string') return (!nullish(jid) && jid) || null
				return jid.decodeJid()
			},
		},
		logger: {
			/**
			 * Create a colored console logger with timestamped log levels.
			 *
			 * @returns {ReturnType<typeof createConsoleLogger>} Logger methods.
			 */
			get() {
				return createConsoleLogger()
			},
			enumerable: true,
		},
		...toPropertyDescriptors(mediaMethods),
		...toPropertyDescriptors(interactiveMethods),
		...toPropertyDescriptors(contactMethods),
		...toPropertyDescriptors(messagingMethods),
		serializeM: {
			/**
			 * Serialize a raw Baileys message with the bot's message helpers.
			 *
			 * @param {import('baileys').proto.IWebMessageInfo} m - Raw message.
			 * @returns {import('baileys').proto.IWebMessageInfo | undefined} The serialized message.
			 */
			value(m) {
				return smsg(conn, m)
			},
		},
		...(typeof conn.setStatus !== 'function'
			? {
					setStatus: {
						/**
						 * Update the bot's WhatsApp status text when Baileys does not provide `setStatus`.
						 *
						 * @param {string} status - New status text.
						 * @returns {Promise<any>} The IQ query result.
						 */
						value(status) {
							return conn.query({
								tag: 'iq',
								attrs: {
									to: S_WHATSAPP_NET,
									type: 'set',
									xmlns: 'status',
								},
								content: [
									{
										tag: 'status',
										attrs: {},
										content: Buffer.from(status, 'utf-8'),
									},
								],
							})
						},
						enumerable: true,
					},
				}
			: {}),
	})

	if (sock.user?.id) sock.user.jid = sock.decodeJid(sock.user.id)
	store.bind(sock)
	return sock
}

/**
 * Check whether a value is `null` or `undefined`.
 *
 * @param {any} value - Value to inspect.
 * @returns {boolean} `true` for nullish values.
 */
function nullish(value) {
	return !(value !== null && value !== undefined)
}
