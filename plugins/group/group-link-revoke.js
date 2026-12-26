/**
 * Handle the `linkgc`, `revoke` commands.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, command }) => {
	if (command === 'linkgc') {
		m.reply('https://chat.whatsapp.com/' + (await conn.groupInviteCode(m.chat)))
	}
	if (command === 'revoke') {
		m.reply('Successfully reset linkgc\n\nLink : https://chat.whatsapp.com/' + (await conn.groupRevokeInvite(m.chat)))
	}
}

handler.help = ['linkgc', 'revoke']
handler.tags = ['group']
handler.command = /^(linkgc|revoke)$/i
handler.admin = true
handler.group = true
handler.botAdmin = true

export default handler
