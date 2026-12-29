import { canLevelUp, xpRange } from '../../src/lib/levelling.js'

/**
 * Handle the `levelup` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const name = conn.getName(m.sender)
	const user = global.db.data.users[m.sender]
	const { min, xp, max } = xpRange(user.level, global.multiplier)

	if (!canLevelUp(user.level, user.exp, global.multiplier)) {
		await conn.reply(m.chat, `Level ${name} ${user.level} (${user.exp - min}/${xp})\nNeed ${max - user.exp} more EXP!`.trim(), m)
	}

	const before = user.level * 1

	while (canLevelUp(user.level, user.exp, global.multiplier)) {
		user.level++
	}

	if (before !== user.level) {
		await conn.reply(m.chat, `${name} Level Up!\n_${before}_ -> ${user.level}`.trim(), m)
	}
}

handler.help = ['levelup']
handler.tags = ['xp']
handler.command = /^levelup$/i

export default handler
