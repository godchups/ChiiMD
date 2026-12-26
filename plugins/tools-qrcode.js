/**
 * Handle the `qrcode <text>` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `text`, `usedPrefix`, `command`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, text, usedPrefix, command }) => {
	if (!text) return conn.reply(m.chat, `Use example: \n${usedPrefix + command} <text>`, m);
	conn.sendFile(m.chat, `https://quickchart.io/qr?text=${encodeURIComponent(text)}`, 'qrcode.png', '¯\\_(ツ)_/¯', m);
};

handler.help = ['qrcode <text>'];
handler.tags = ['tools'];
handler.command = /^qr(code)?$/i;

export default handler;
