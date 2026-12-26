/**
 * Handle the `lockcmd` and `unlockcmd` commands.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `command`).
 * @returns {Promise<any>}
 */
let handler = async (m, { command }) => {
	if (!m.quoted) throw 'Tag a message!';
	if (!m.quoted.fileSha256) throw 'SHA256 Hash Missing';
	let sticker = db.data.sticker;
	let hash = m.quoted.fileSha256;
	if (!(hash in sticker)) throw 'Hash not found in database';
	sticker[hash].locked = !/^un/i.test(command);
	m.reply('Done!');
};
handler.help = ['un', ''].map((v) => v + 'lockcmd');
handler.tags = ['database'];
handler.command = /^(un)?lockcmd$/i;

export default handler;
