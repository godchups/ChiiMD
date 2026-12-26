/**
 * Handle the `trade` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	const earnings = Math.floor(Math.random() * 5000);
	const who = m.mentionedJid[0];
	if (!who) throw 'Tag someone you want to trade with';

	if (!global.db.data.users[who]) return m.reply('The user is not in the database');

	const user = global.db.data.users[m.sender];
	const partner = global.db.data.users[who];

	const now = Date.now();
	const _timers = now - user.lastTrade;
	const timers = clockString(28800000 - _timers);

	if (now - user.lastTrade < 28800000) return m.reply(`You are already trading, wait ${timers} more.`);

	if (partner.money < 5000) throw 'The target has no capital, minimum 5000';
	if (user.money < 5000) throw 'You have no capital, minimum 5000';

	partner.money -= earnings;
	user.money -= earnings;
	partner.lastTrade = now;
	user.lastTrade = now;

	m.reply(
		`
Please wait..
You and @${who.split('@')[0]} are trading...
Both parties put up capital: -${earnings}
        `.trim()
	);

	setTimeout(() => {
		user.money += 15000;
		partner.money += 15000;

		m.reply(
			`
Congratulations! The first trade profit is ready.

You received +15000 (Total: ${user.money})
@${who.split('@')[0]} received +15000 (Total: ${partner.money})`
		);
	}, 3600000);

	setTimeout(() => {
		user.money += 15000;
		partner.money += 15000;

		m.reply(
			`
Congratulations! The second trade profit is ready.

You received +15000 (Total: ${user.money})
@${who.split('@')[0]} received +15000 (Total: ${partner.money})`
		);
	}, 7200000);
};

handler.help = ['trade'];
handler.tags = ['rpg'];
handler.command = /^trade$/i;
handler.register = true;
handler.group = true;

export default handler;

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	let h = Math.floor(ms / 3600000);
	let m = Math.floor(ms / 60000) % 60;
	let s = Math.floor(ms / 1000) % 60;
	return [h, m, s].map((v) => v.toString().padStart(2, 0)).join(':');
}
