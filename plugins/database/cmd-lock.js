/**
 * Handle the `lockcmd` and `unlockcmd` commands.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { command }) => {
	if (!m.quoted) throw 'Tag a message!'
	if (!m.quoted.fileSha256) throw 'SHA256 Hash Missing'
	const sticker = global.db.data.sticker
	const hash = m.quoted.fileSha256
	if (!(hash in sticker)) throw 'Hash not found in database'
	sticker[hash].locked = !/^un/i.test(command)
	m.reply('Done!')
}

handler.help = ['un', ''].map((v) => v + 'lockcmd')
handler.tags = ['database']
handler.command = /^(un)?lockcmd$/i

export default handler
