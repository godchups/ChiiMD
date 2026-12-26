/**
 * Handle the `delprem` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text }) => {
	if (!text) throw 'Number?.'
	let who
	if (m.isGroup) {
		if (!m.mentionedJid) throw 'No user mentioned to ban.'
		who = m.mentionedJid[0]
	} else {
		const phoneNumber = text.replace(/[^0-9]/g, '')
		who = phoneNumber + '@s.whatsapp.net'
	}
	const users = global.db.data.users
	if (users[who]) {
		users[who].premium = false
		users[who].premiumTime = 0
		conn.reply(m.chat, 'Done!', m)
	} else {
		throw 'User not found.'
	}
}

handler.help = ['delprem']
handler.tags = ['owner']
handler.command = /^delprem(user)?$/i
handler.owner = true

export default handler
