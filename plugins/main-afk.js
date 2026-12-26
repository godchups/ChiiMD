/**
 * Handle the `afk [reason]` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text }) => {
	let user = global.db.data.users[m.sender];
	user.afk = +new Date();
	user.afkReason = text;
	m.reply(`
  ${conn.getName(m.sender)} is now AFK${text ? ': ' + text : ''}
  `);
};
handler.help = ['afk [reason]'];
handler.tags = ['main'];
handler.command = /^afk$/i;

export default handler;
