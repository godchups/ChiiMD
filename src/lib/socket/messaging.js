import PhoneNumber from 'awesome-phonenumber'
import { WAMessageStubType, areJidsSameUser, generateForwardMessageContent, generateWAMessageFromContent, proto } from 'baileys'

/**
 * Keep the cached message map bounded, dropping the oldest entries.
 *
 * @param {Record<string, any>} messages - Cached messages keyed by message ID.
 * @returns {void}
 */
function trimMessageCache(messages) {
	const entries = Object.entries(messages)
	if (entries.length > 40) {
		const trimmed = Object.fromEntries(entries.slice(entries.length - 10))
		for (const key of Object.keys(messages)) delete messages[key]
		Object.assign(messages, trimmed)
	}
}

/**
 * Create the general messaging helpers.
 *
 * @param {import('baileys').WASocket} conn - WhatsApp connection being extended.
 * @returns {{ reply: Function, sendContact: Function, cMod: Function, copyNForward: Function, loadMessage: Function, insertAllGroup: Function, pushMessage: Function, sendGroupV4Invite: Function }} Messaging helpers.
 */
export function createMessagingMethods(conn) {
	/**
	 * Reply with text or send a buffer as a file.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string | Buffer} [text=''] - Reply text or file buffer.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {Record<string, any>} [options] - Additional send options.
	 * @returns {Promise<any>} The sent message.
	 */
	function reply(jid, text = '', quoted, options) {
		return Buffer.isBuffer(text)
			? conn.sendFile(jid, text, 'file', '', quoted, false, options)
			: conn.sendMessage(
					jid,
					{
						text,
						...options,
					},
					{
						quoted,
						...options,
					}
				)
	}

	/**
	 * Send one or more contact cards as vCards.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string[][] | string[]} data - One `[number, name]` pair or an array of pairs.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {Record<string, any>} [options] - Additional send options.
	 * @returns {Promise<any>} The sent contact message.
	 */
	async function sendContact(jid, data, quoted, options = {}) {
		if (!Array.isArray(data[0]) && typeof data[0] === 'string') data = [data]
		const contacts = []
		for (let [number, name] of data) {
			number = number.replace(/[^0-9]/g, '')
			const njid = number + '@s.whatsapp.net'
			const biz = (await conn.getBusinessProfile(njid).catch(() => null)) || {}
			const vcard = `
BEGIN:VCARD
VERSION:3.0
N:;${name.replace(/\n/g, '\\n')};;;
FN:${name.replace(/\n/g, '\\n')}
TEL;type=CELL;type=VOICE;waid=${number}:${PhoneNumber('+' + number).getNumber('international')}${
				biz.description
					? `
X-WA-BIZ-NAME:${(conn.chats[njid]?.vname || conn.getName(njid) || name).replace(/\n/, '\\n')}
X-WA-BIZ-DESCRIPTION:${biz.description.replace(/\n/g, '\\n')}
`.trim()
					: ''
			}
END:VCARD
		`.trim()
			contacts.push({ vcard, displayName: name })
		}
		return conn.sendMessage(
			jid,
			{
				...options,
				contacts: {
					...options,
					displayName: (contacts.length >= 2 ? `${contacts.length} contacts` : contacts[0].displayName) || null,
					contacts,
				},
			},
			{
				quoted,
				...options,
			}
		)
	}

	/**
	 * Clone a message with modified destination, text, sender, and mentions.
	 *
	 * @param {string} jid - New destination chat JID.
	 * @param {import('baileys').proto.IWebMessageInfo} message - Source message with a `toJSON` method.
	 * @param {string} [text=''] - Replacement text or caption.
	 * @param {string} [sender=conn.user.jid] - New sender JID.
	 * @param {{ mentions?: string | string[], [key: string]: any }} [options={}] - Message overrides.
	 * @returns {import('baileys').proto.WebMessageInfo} The modified message.
	 */
	function cMod(jid, message, text = '', sender = conn.user.jid, options = {}) {
		if (options.mentions && !Array.isArray(options.mentions)) options.mentions = [options.mentions]
		const copy = message.toJSON()
		delete copy.message.messageContextInfo
		delete copy.message.senderKeyDistributionMessage
		const mtype = Object.keys(copy.message)[0]
		const msg = copy.message
		const content = msg[mtype]
		if (typeof content === 'string') msg[mtype] = text || content
		else if (content.caption) content.caption = text || content.caption
		else if (content.text) content.text = text || content.text
		if (typeof content !== 'string') {
			msg[mtype] = { ...content, ...options }
			msg[mtype].contextInfo = { ...(content.contextInfo || {}), mentionedJid: options.mentions || content.contextInfo?.mentionedJid || [] }
		}
		if (copy.participant) sender = copy.participant = sender || copy.participant
		else if (copy.key.participant) sender = copy.key.participant = sender || copy.key.participant
		if (copy.key.remoteJid.includes('@s.whatsapp.net')) sender = sender || copy.key.remoteJid
		else if (copy.key.remoteJid.includes('@broadcast')) sender = sender || copy.key.remoteJid
		copy.key.remoteJid = jid
		copy.key.fromMe = areJidsSameUser(sender, conn.user.id) || false
		return proto.WebMessageInfo.create(copy)
	}

	/**
	 * Forward a message to a chat, optionally unwrapping view-once media.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {import('baileys').proto.IWebMessageInfo} message - Message to forward.
	 * @param {boolean | number} [forwardingScore=true] - Forwarding flag or extra score.
	 * @param {{ readViewOnce?: boolean, [key: string]: any }} [options={}] - Forwarding options.
	 * @returns {Promise<any>} The forwarded message.
	 */
	async function copyNForward(jid, message, forwardingScore = true, options = {}) {
		let vtype
		if (options.readViewOnce && message.message.viewOnceMessage?.message) {
			vtype = Object.keys(message.message.viewOnceMessage.message)[0]
			delete message.message.viewOnceMessage.message[vtype].viewOnce
			message.message = proto.Message.create(JSON.parse(JSON.stringify(message.message.viewOnceMessage.message)))
			message.message[vtype].contextInfo = message.message.viewOnceMessage.contextInfo
		}
		const mtype = Object.keys(message.message)[0]
		let m = generateForwardMessageContent(message, !!forwardingScore)
		const ctype = Object.keys(m)[0]
		if (forwardingScore && typeof forwardingScore === 'number' && forwardingScore > 1) m[ctype].contextInfo.forwardingScore += forwardingScore
		m[ctype].contextInfo = { ...(message.message[mtype].contextInfo || {}), ...(m[ctype].contextInfo || {}) }
		m = generateWAMessageFromContent(jid, m, { ...options, userJid: conn.user.jid })
		await conn.relayMessage(jid, m.message, {
			messageId: m.key.id,
			additionalAttributes: { ...options },
		})
		return m
	}

	/**
	 * Find a cached message by its message ID or key ID.
	 *
	 * @param {string} messageID - Message identifier to look up.
	 * @returns {any} The cached message, or `undefined` when not found.
	 */
	function loadMessage(messageID) {
		return Object.entries(conn.chats)
			.filter(([, { messages }]) => typeof messages === 'object')
			.find(([, { messages }]) => Object.entries(messages).find(([k, v]) => k === messageID || v.key?.id === messageID))?.[1].messages?.[messageID]
	}

	/**
	 * Fetch all participating groups and store their metadata in the chat cache.
	 *
	 * @returns {Promise<Record<string, any>>} The updated chat cache.
	 */
	async function insertAllGroup() {
		const groups = (await conn.groupFetchAllParticipating().catch(() => null)) || {}
		for (const group in groups) {
			conn.chats[group] = {
				...(conn.chats[group] || {}),
				id: group,
				subject: groups[group].subject,
				isChats: true,
				metadata: groups[group],
			}
		}
		return conn.chats
	}

	/**
	 * Store incoming messages and quoted context in the chat cache.
	 *
	 * @param {import('baileys').proto.IWebMessageInfo | import('baileys').proto.IWebMessageInfo[]} messages - Message or messages to cache.
	 * @returns {Promise<void>}
	 */
	async function pushMessage(messages) {
		if (!messages) return
		if (!Array.isArray(messages)) messages = [messages]
		for (const message of messages) {
			try {
				if (!message) continue
				const messageTypes = Object.keys(message.message || {})
				const mtype =
					(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(messageTypes[0]) && messageTypes[0]) ||
					(messageTypes.length >= 3 && messageTypes[1] !== 'messageContextInfo' && messageTypes[1]) ||
					messageTypes[messageTypes.length - 1]
				const chat = conn.getJid(message.key.remoteJid || message.message?.senderKeyDistributionMessage?.groupId || '')
				if (message.message?.[mtype]?.contextInfo?.quotedMessage) {
					const context = message.message[mtype].contextInfo
					let participant = conn.getJid(context.participant)
					const remoteJid = conn.getJid(context.remoteJid || participant)
					const quoted = message.message[mtype].contextInfo.quotedMessage
					if (remoteJid && remoteJid !== 'status@broadcast' && quoted) {
						const isGroup = remoteJid.endsWith('g.us')
						if (isGroup && !participant) participant = remoteJid
						const qM = {
							key: {
								remoteJid,
								fromMe: areJidsSameUser(conn.user.jid, remoteJid),
								id: context.stanzaId,
								participant,
							},
							message: JSON.parse(JSON.stringify(quoted)),
							...(isGroup ? { participant } : {}),
						}
						let qChats = conn.chats[participant]
						if (!qChats) qChats = conn.chats[participant] = { id: participant, isChats: !isGroup }
						if (!qChats.messages) qChats.messages = {}
						if (!qChats.messages[context.stanzaId] && !qM.key.fromMe) qChats.messages[context.stanzaId] = qM
						trimMessageCache(qChats.messages)
					}
				}
				if (!chat || chat === 'status@broadcast') continue
				const isGroup = chat.endsWith('@g.us')
				let chats = conn.chats[chat]
				if (!chats) {
					if (isGroup) await conn.insertAllGroup().catch(console.error)
					chats = conn.chats[chat] = {
						id: chat,
						isChats: true,
						...(conn.chats[chat] || {}),
					}
				}
				let metadata, sender
				if (isGroup) {
					if (!chats.subject || !chats.metadata) {
						metadata = (await conn.groupMetadata(chat).catch(() => ({}))) || {}
						if (!chats.subject) chats.subject = metadata.subject || ''
						if (!chats.metadata) chats.metadata = metadata
					}
					sender = conn.getJid((message.key?.fromMe && conn.user.id) || message.participant || message.key?.participant || chat)
					if (sender !== chat) {
						let senderChat = conn.chats[sender]
						if (!senderChat) senderChat = conn.chats[sender] = { id: sender }
						if (!senderChat.name) senderChat.name = message.pushName || senderChat.name || ''
					}
				} else if (!chats.name) chats.name = message.pushName || chats.name || ''
				if (['senderKeyDistributionMessage', 'messageContextInfo'].includes(mtype)) continue
				chats.isChats = true
				if (!chats.messages) chats.messages = {}
				const fromMe = message.key.fromMe || areJidsSameUser(sender || chat, conn.user.id)
				if (!['protocolMessage'].includes(mtype) && !fromMe && message.messageStubType != WAMessageStubType.CIPHERTEXT && message.message) {
					delete message.message.messageContextInfo
					delete message.message.senderKeyDistributionMessage
					chats.messages[message.key.id] = JSON.parse(JSON.stringify(message, null, 2))
					trimMessageCache(chats.messages)
				}
			} catch (e) {
				console.error(e)
			}
		}
	}

	/**
	 * Send a group invite message to a participant.
	 *
	 * @param {string} groupJid - Group being invited to.
	 * @param {string} participant - Recipient JID.
	 * @param {string} inviteCode - Group invite code.
	 * @param {number | string} inviteExpiration - Expiration timestamp in milliseconds.
	 * @param {string} groupName - Group display name.
	 * @param {string} caption - Invite caption.
	 * @param {string | Buffer} jpegThumbnail - Group thumbnail.
	 * @param {Record<string, any>} [options={}] - Additional message options.
	 * @returns {Promise<any>} The sent invite message.
	 */
	async function sendGroupV4Invite(groupJid, participant, inviteCode, inviteExpiration, groupName, caption, jpegThumbnail, options = {}) {
		const msg = generateWAMessageFromContent(
			participant,
			{
				groupInviteMessage: {
					inviteCode,
					inviteExpiration: parseInt(inviteExpiration) || Date.now() + 3 * 86400000,
					groupJid,
					groupName,
					jpegThumbnail,
					caption,
				},
			},
			{
				userJid: conn.user.id,
				...options,
			}
		)

		await conn.relayMessage(participant, msg.message, {
			messageId: msg.key.id,
		})
		return msg
	}

	return { reply, sendContact, cMod, copyNForward, loadMessage, insertAllGroup, pushMessage, sendGroupV4Invite }
}
