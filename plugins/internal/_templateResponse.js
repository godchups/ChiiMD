import { areJidsSameUser, generateWAMessage, proto } from 'baileys'

/**
 * Resolve the text/id carried by an interactive response message.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {string} The response id or text.
 */
function resolveResponseId(m) {
	switch (m.mtype) {
		case 'conversation':
			return m.message.conversation
		case 'imageMessage':
			return m.message.imageMessage?.caption
		case 'videoMessage':
			return m.message.videoMessage?.caption
		case 'extendedTextMessage':
			return m.message.extendedTextMessage?.text
		case 'buttonsResponseMessage':
			return m.message.buttonsResponseMessage?.selectedButtonId
		case 'listResponseMessage':
			return m.message.listResponseMessage?.singleSelectReply?.selectedRowId
		case 'templateButtonReplyMessage':
			return m.message.templateButtonReplyMessage?.selectedId
		case 'interactiveResponseMessage':
			try {
				return JSON.parse(m.msg.nativeFlowResponseMessage.paramsJson).id
			} catch {
				return ''
			}
		case 'messageContextInfo':
			return m.message.buttonsResponseMessage?.selectedButtonId || m.message.listResponseMessage?.singleSelectReply?.selectedRowId || m.text
		default:
			return ''
	}
}

/**
 * Convert interactive button, list, template, and poll responses into normal text messages.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {*} chatUpdate - The `chatUpdate` argument.
 * @returns {Promise<any>}
 */
export async function all(m, chatUpdate) {
	if (m.isBaileys) return
	if (!m.message) return
	if (!(m.message.buttonsResponseMessage || m.message.templateButtonReplyMessage || m.message.listResponseMessage || m.message.interactiveResponseMessage || m.message.pollUpdateMessage)) return

	const id = resolveResponseId(m)

	const messages = await generateWAMessage(
		m.chat,
		{ text: id, mentions: m.mentionedJid },
		{
			userJid: this.user.jid,
			quoted: m.quoted && m.quoted.fakeObj,
		}
	)
	messages.key.remoteJid = m.chat
	messages.key.fromMe = areJidsSameUser(m.sender, this.user.id)
	messages.key.id = m.key.id
	messages.pushName = m.pushName
	if (m.isGroup) messages.key.participant = messages.participant = m.sender

	const msg = {
		...chatUpdate,
		messages: [proto.WebMessageInfo.create(messages)].map((v) => ((v.conn = this), v)),
		type: 'append',
	}
	this.ev.emit('messages.upsert', msg)
}
