/**
 * Plugin entry point for `_premium.js`; registers the lifecycle hook defined below.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
const handler = (m) => m

/**
 * Expire premium status when the stored premium time has passed.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
handler.before = async function before(m) {
	const user = global.db.data.users[m.sender]
	if (!user) return
	if (user.premiumTime && user.premiumTime > 0 && new Date() - user.premiumTime > 0) {
		user.premiumTime = 0
		user.premium = false
	}
}

export default handler
