/**
 * Handle the `totag` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, participants: any[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, participants }) => {
	const users = participants.map((u) => u.id).filter((v) => v !== conn.user.jid)
	if (!m.quoted) throw `✳️ Reply to a message`
	conn.sendMessage(m.chat, { forward: m.quoted.fakeObj, mentions: users })
}

handler.help = ['totag']
handler.tags = ['group']
handler.command = /^(totag|tag)$/i

handler.admin = true
handler.group = true

export default handler
