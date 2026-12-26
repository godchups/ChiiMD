const timeout = 1800000;

/**
 * Handle the `gather` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	let user = global.db.data.users[m.sender];
	let now = Date.now();
	let wait = timeout - (now - user.lastGather);
	if (now - user.lastGather < timeout) throw `You are too tired to gather 😵\nWait *${clockString(wait)}* more`;

	let bottle = Math.floor(Math.random() * 100);
	let can = Math.floor(Math.random() * 40);
	let cardboard = Math.floor(Math.random() * 20);

	user.bottle += bottle;
	user.can += can;
	user.cardboard += cardboard;
	user.lastGather = now;

	m.reply(`*Your Gathering Results* :
- Bottle : *${bottle}*
- Cardboard : *${cardboard}*
- Can : *${can}*`);

	setTimeout(() => {
		conn.reply(m.chat, `♻️ Time to *gather again*!`, m);
	}, timeout);
};

handler.help = ['gather'];
handler.tags = ['rpg'];
handler.command = /^(gather)$/i;
handler.group = true;

export default handler;

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	let h = isNaN(ms) ? '--' : Math.floor(ms / 3600000) % 24;
	let m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60;
	let s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60;
	return ['\n' + h, ' *Hours*\n ', m, ' *Minutes*\n ', s, ' *Seconds* '].map((v) => v.toString().padStart(2, 0)).join('');
}
