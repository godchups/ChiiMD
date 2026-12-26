/**
 * Handle the `brat` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`, `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text, conn }) => {
	if (!text) throw 'Enter text\n\nExample:\n.brat abay and senn';
	try {
		const url = 'https://shinana-brat.hf.space/?text=' + encodeURIComponent(text);
		conn.sendSticker(m.chat, url, m);
	} catch (e) {
		console.error(e);
		m.reply('Brat error, please donate to the owner immediately');
	}
};

handler.help = ['brat'];
handler.tags = ['sticker'];
handler.command = /^brat$/i;
handler.register = true;

export default handler;
