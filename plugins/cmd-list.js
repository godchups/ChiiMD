/**
 * Handle the `listcmd` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	conn.reply(
		m.chat,
		`
*COMMAND LIST*
\`\`\`
${Object.entries(global.db.data.sticker)
	.map(([key, value], index) => `${index + 1}. ${value.locked ? `(Locked) ${key}` : key} : ${value.text}`)
	.join('\n')}
\`\`\`
`.trim(),
		null,
		{
			mentions: Object.values(global.db.data.sticker)
				.map((x) => x.mentionedJid)
				.reduce((a, b) => [...a, ...b], []),
		}
	);
};

handler.help = ['listcmd'];
handler.tags = ['database'];
handler.command = ['listcmd'];

export default handler;
