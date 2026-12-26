const cooldown = 300000;
/**
 * Handle the `mining` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	let user = global.db.data.users[m.sender];
	let now = Date.now();
	let timers = cooldown - (now - user.lastmining);
	if (user.stamina < 20) return m.reply('You Are Exhausted\nHeal first so you can mine.');
	if (user.pickaxe < 1) return m.reply('You want to mine without a pickaxe 🗿');
	if (now - user.lastmining <= cooldown) return m.reply(`You Already Mined!!, Wait For *🕐${timers.toTimeString()}*`);
	const rewards = reward();
	let text = 'You Mined And Got Lost';
	for (const item in rewards.lost)
		if (user[item]) {
			const total = rewards.lost[item].getRandom();
			user[item] -= total * 1;
			if (total) text += `\n*${global.rpg.emoticon(item)}${item}:* ${formatNumber(total)}`;
		}
	text += '\n\nBut You Received';
	for (const rewardItem in rewards.reward)
		if (rewardItem in user) {
			const total = rewards.reward[rewardItem].getRandom();
			user[rewardItem] += total * 1;
			if (total) text += `\n*${global.rpg.emoticon(rewardItem)}${rewardItem}:* ${formatNumber(total)}`;
		}
	m.reply(text);
	user.lastmining = now;
};
handler.help = ['mining'];
handler.tags = ['rpg'];
handler.command = /^(mining)$/i;
handler.register = true;
handler.group = true;
export default handler;

/**
 * Return the mining reward and item-loss tables.
 * @returns {Record<string, any>}
 */
function reward() {
	let rewards = {
		reward: {
			exp: 1000,
			trash: 101,
			string: 25,
			rock: 30,
			iron: 25,
			emerald: [1, 4, 0, 0, 3],
			common: [10, 40, 82, 100, 3],
			uncommon: [34, 5, 23, 81],
			mythic: [12, 4, 0, 1, 0],
			legendary: [0, 0, 5, 1, 6, 2, 0, 0],
			gold: [0, 0, 0, 0, 0, 1, 0],
			diamond: [7, 2, 5, 0, 3, 0, 1, 0],
		},
		lost: {
			stamina: 20,
			pickaxedurability: 10,
		},
	};
	return rewards;
}

/**
 * Format a number with locale grouping and dots as thousand separators.
 * @param {number} number - Number to format.
 * @returns {string}
 */
const formatNumber = (number) => parseInt(number).toLocaleString().replace(/,/gi, '.');
