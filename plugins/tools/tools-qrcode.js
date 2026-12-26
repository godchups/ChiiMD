/**
 * Handle the `qrcode <text>` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string, usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text, usedPrefix, command }) => {
	if (!text) return conn.reply(m.chat, `Use example: \n${usedPrefix + command} <text>`, m)
	await conn.sendFile(m.chat, `https://quickchart.io/qr?text=${encodeURIComponent(text)}`, 'qrcode.png', '¯\\_(ツ)_/¯', m)
}

handler.help = ['qrcode <text>']
handler.tags = ['tools']
handler.command = /^qr(code)?$/i

export default handler
