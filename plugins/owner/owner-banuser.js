/**
 * Handle the `ban` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
const handler = async (m) => {
	let who
	if (m.isGroup) who = m.mentionedJid[0]
	else who = m.chat
	if (!who) throw 'Tag??'
	if (!global.db.data.users[who]) throw 'User not found.'
	global.db.data.users[who].banned = true
	m.reply('Success!')
}

handler.help = ['ban']
handler.tags = ['owner']
handler.command = /^ban(user)?$/i
handler.owner = true

export default handler
