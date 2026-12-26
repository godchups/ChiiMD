const timeout = 1800000

/**
 * Handle the `gather` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const user = global.db.data.users[m.sender]
	const now = Date.now()
	const wait = timeout - (now - user.lastGather)
	if (now - user.lastGather < timeout) throw `You are too tired to gather 😵\nWait *${clockString(wait)}* more`

	const bottle = Math.floor(Math.random() * 100)
	const can = Math.floor(Math.random() * 40)
	const cardboard = Math.floor(Math.random() * 20)

	user.bottle += bottle
	user.can += can
	user.cardboard += cardboard
	user.lastGather = now

	m.reply(`*Your Gathering Results* :
- Bottle : *${bottle}*
- Cardboard : *${cardboard}*
- Can : *${can}*`)

	setTimeout(() => {
		conn.reply(m.chat, `♻️ Time to *gather again*!`, m)
	}, timeout)
}

handler.help = ['gather']
handler.tags = ['rpg']
handler.command = /^(gather)$/i
handler.group = true

export default handler

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	const h = isNaN(ms) ? '--' : Math.floor(ms / 3600000) % 24
	const m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
	const s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
	return ['\n' + h, ' *Hours*\n ', m, ' *Minutes*\n ', s, ' *Seconds* '].map((v) => v.toString().padStart(2, 0)).join('')
}
