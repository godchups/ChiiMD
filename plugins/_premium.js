/**
 * Plugin entry point for `_premium.js`; registers the lifecycle hook defined below.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
let handler = (m) => m;

/**
 * Expire premium status when the stored premium time has passed.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
handler.before = async function (m) {
	let user = db.data.users[m.sender];
	if (new Date() - user.premiumTime > 0) {
		user.premiumTime = 0;
		user.premium = false;
	}
};

export default handler;
