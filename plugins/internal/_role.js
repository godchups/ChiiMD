import { canLevelUp } from '../../src/lib/levelling.js'
import { getRole } from '../../src/lib/roles.js'

/**
 * Plugin entry point for `_role.js`; registers the lifecycle hook defined below.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
const handler = (m) => m

/**
 * Recalculate the sender's level and role, and announce level-ups when auto-level-up is enabled.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
handler.before = function before(m) {
	const user = global.db.data.users[m.sender]
	if (!user) return true

	const previousLevel = user.level * 1
	if (user.autolevelup) {
		while (canLevelUp(user.level, user.exp, global.multiplier)) user.level++
	}

	user.role = getRole(user.level)

	if (user.autolevelup && previousLevel !== user.level) {
		m.reply(`Congratulations, You Have Leveled Up!\n\n• Level Up : *${previousLevel}* -> *${user.level}*`)
	}

	return true
}

export default handler
