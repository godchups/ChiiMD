/**
 * Handle the `sticker` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text }) => {
	const q = m.quoted ? m.quoted : m
	const mime = (q.msg || q).mimetype || ''

	if (/image|video|webp/.test(mime)) {
		if ((q.msg?.seconds || q.seconds) > 10) {
			return m.reply('Video must be under 10 seconds long.')
		}

		const media = await q.download()
		let exif
		if (text) {
			const [packname, author] = text.split(/[,|\-+&]/)
			exif = { packName: packname || '', packPublish: author || '' }
		}
		await conn.sendSticker(m.chat, media, m, exif)
	} else {
		m.reply('Send or reply to media to make it a sticker.')
	}
}

handler.help = ['sticker']
handler.tags = ['sticker']
handler.command = /^s(tic?ker)?(gif)?$/i
handler.register = true

export default handler
