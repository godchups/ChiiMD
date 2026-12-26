/**
 * Handle the `rvo` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	if (!m.quoted) return m.reply('Reply to the image/video you want to view')
	if (m.quoted.mediaMessage?.[m.quoted.mediaType]?.viewOnce) {
		const msg = await m.getQuotedObj()?.message
		const type = Object.keys(msg)[0]
		const media = (await m.quoted?.download()) || (await m.getQuotedObj().download())
		if (!media) return m.reply('Failed to process media!')

		await conn.sendFile(m.chat, media, 'error.mp4', msg[type]?.caption || '', m)
	} else m.reply('This is not a view-once message.')
}

handler.help = ['rvo']
handler.tags = ['tools']
handler.command = /^(rvo|read)$/i
handler.register = true

export default handler
