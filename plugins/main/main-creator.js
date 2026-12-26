/**
 * Handle the `owner` command.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {any}
 */
function handler(m) {
	const data = (global.owner || []).filter(([id]) => id)
	this.sendContact(
		m.chat,
		data.map(([id, name]) => [id, name]),
		m
	)
}

handler.help = ['owner']
handler.tags = ['main']
handler.command = ['owner', 'creator']

export default handler
