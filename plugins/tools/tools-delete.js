/**
 * Handle the `del` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, isAdmin: boolean, isBotAdmin: boolean, usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, isAdmin, isBotAdmin, usedPrefix, command }) => {
	if (!m.quoted) return m.reply(`Reply to the message you want to delete with the caption ${usedPrefix + command}`)
	if (m.quoted.fromMe) {
		await m.quoted.delete()
	} else {
		if (!isBotAdmin) return global.dfail('botAdmin', m, conn)
		if (!isAdmin) return global.dfail('admin', m, conn)
		const contextInfo = m.message?.extendedTextMessage?.contextInfo || m.msg?.contextInfo || {}
		const participant = contextInfo.participant || m.quoted.sender
		const stanzaId = contextInfo.stanzaId || m.quoted.id
		await conn.sendMessage(m.chat, { delete: { remoteJid: m.chat, fromMe: false, id: stanzaId, participant } })
	}
}

handler.help = ['del']
handler.tags = ['tools']
handler.command = /^(del|delete)$/i
handler.limit = false

export default handler
