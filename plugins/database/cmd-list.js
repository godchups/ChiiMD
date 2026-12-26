/**
 * Handle the `listcmd` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const entries = Object.entries(global.db.data.sticker)
	const mentions = Object.values(global.db.data.sticker).flatMap((value) => value.mentionedJid || [])

	conn.reply(
		m.chat,
		`
*COMMAND LIST*
\`\`\`
${entries.map(([key, value], index) => `${index + 1}. ${value.locked ? `(Locked) ${key}` : key} : ${value.text}`).join('\n')}
\`\`\`
`.trim(),
		null,
		{ mentions }
	)
}

handler.help = ['listcmd']
handler.tags = ['database']
handler.command = ['listcmd']

export default handler
