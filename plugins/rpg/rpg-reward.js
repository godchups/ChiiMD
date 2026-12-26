const rewardConfig = {
	daily: {
		cooldown: 86400000,
		lastKey: 'lastclaim',
		free: { exp: 500, money: 1000, limit: 5 },
		prem: { exp: 1000, money: 5000, limit: 10 },
	},

	weekly: {
		cooldown: 604800000,
		lastKey: 'lastweekly',
		free: { exp: 2999, money: 7000, limit: 15 },
		prem: { exp: 4999, money: 14000, limit: 30 },
	},

	monthly: {
		cooldown: 2592000000,
		lastKey: 'lastmonthly',
		free: { exp: 4999, money: 50000, limit: 30 },
		prem: { exp: 5999, money: 100000, limit: 50 },
	},
};

/**
 * Handle the `daily`, `weekly`, `monthly` commands.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `command`, `isPrems`).
 * @returns {Promise<any>}
 */
let handler = async (m, { command, isPrems }) => {
	const type = /daily|claim/i.test(command) ? 'daily' : /weekly/i.test(command) ? 'weekly' : /monthly/i.test(command) ? 'monthly' : null;

	if (!type) return;

	const user = global.db.data.users[m.sender];
	const cfg = rewardConfig[type];

	const now = Date.now();
	const remaining = user[cfg.lastKey] + cfg.cooldown - now;

	if (remaining > 0) {
		return m.reply(`⏳ You have already claimed *${type}*.\n` + `Wait *${formatTime(remaining)}* more.`);
	}

	const reward = isPrems ? cfg.prem : cfg.free;

	user.exp += reward.exp;
	user.money += reward.money;
	user.limit += reward.limit;

	user[cfg.lastKey] = now;

	m.reply(`🎁 *${type.charAt(0).toUpperCase() + type.slice(1)} Reward*\n` + `\n+ ${reward.exp} Exp` + `\n+ ${reward.money} Money` + `\n+ ${reward.limit} Limit`);
};

handler.help = ['daily', 'weekly', 'monthly'];
handler.tags = ['rpg'];
handler.command = /^(daily|claim|weekly|monthly)$/i;

export default handler;

/**
 * Format a duration in milliseconds as hours, minutes, and seconds.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function formatTime(ms) {
	let h = Math.floor(ms / 3600000);
	let m = Math.floor((ms % 3600000) / 60000);
	let s = Math.floor((ms % 60000) / 1000);

	return `${h} Hours ${m} Minutes ${s} Seconds`;
}
