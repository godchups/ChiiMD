import { areJidsSameUser, generateWAMessage, proto } from 'baileys'

/**
 * Re-emit incoming media that matches a stored sticker command as its mapped text command.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {*} chatUpdate - The `chatUpdate` argument.
 * @returns {Promise<any>}
 */
export async function all(m, chatUpdate) {
	if (m.isBaileys) return
	if (!m.message) return
	if (!m.msg?.fileSha256) return

	const hash = Buffer.from(m.msg.fileSha256).toString('base64')
	if (!(hash in global.db.data.sticker)) return

	const stickerCommand = global.db.data.sticker[hash]
	if (!stickerCommand) return

	const { text, mentionedJid } = stickerCommand
	const messages = await generateWAMessage(
		m.sender,
		{ text, mentions: mentionedJid },
		{
			userJid: this.user.jid,
			quoted: m.quoted && m.quoted.fakeObj,
		}
	)
	messages.key.remoteJid = m.chat
	messages.key.fromMe = areJidsSameUser(m.chat, this.user.id)
	messages.key.id = m.key.id
	messages.pushName = m.pushName
	if (m.isGroup) messages.key.participant = m.sender

	const msg = {
		...chatUpdate,
		messages: [proto.WebMessageInfo.create(messages)],
		type: 'append',
	}
	this.ev.emit('messages.upsert', msg)
}
