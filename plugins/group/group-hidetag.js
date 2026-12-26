/**
 * Handle the `hidetag` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `text`, `participants`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, text, participants }) => {
	conn.reply(m.chat, text, m, { mentions: participants.map((a) => a.id) });
};

handler.help = ['hidetag'];
handler.tags = ['group'];
handler.command = /^(hidetag)$/i;
handler.group = true;
handler.admin = true;

export default handler;
