/**
 * Handle the `afk [reason]` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text }) => {
	const user = global.db.data.users[m.sender]
	user.afk = +new Date()
	user.afkReason = text
	m.reply(`
  ${conn.getName(m.sender)} is now AFK${text ? ': ' + text : ''}
  `)
}

handler.help = ['afk [reason]']
handler.tags = ['main']
handler.command = /^afk$/i

export default handler
