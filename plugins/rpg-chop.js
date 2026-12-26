/**
 * Handle the `chop` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `usedPrefix`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, usedPrefix }) => {
	let user = global.db.data.users[m.sender];
	let __timers = new Date() - user.lastChop;
	let lumberjack = conn.getName(m.sender);

	if (user.axe < 1) return m.reply('You do not have an Axe yet');
	if (user.stamina < 20) return m.reply(`Your Stamina Is Not Enough\nPlease Refill Your Stamina With *${usedPrefix}eat*`);
	if (user.lastChop > 10800000) throw m.reply(`You Are Still Exhausted\nPlease Wait ${clockString(10800000 - __timers)} More`);

	let wood1 = Math.floor(Math.random() * 300);
	let wood2 = Math.floor(Math.random() * 3000);
	let wood3 = Math.floor(Math.random() * 300);

	let route1 = `
🚶⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🌳🏘️🌳🌳  🌳 🏘️ 🌳🌳🌳

${lumberjack} 
Searching For An Area....
`;

	let route2 = `
⬛⬛⬛⬛⬛⬛🚶⬛⬛⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🌳🏘️🌳🌳  🌳 🏘️ 🌳🌳🌳

${lumberjack} 
Almost There....
`;

	let route3 = `
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛🚶
🌳🏘️🌳🌳  🌳 🏘️ 🌳🌳🌳

${lumberjack} 
Starting To Chop....
`;

	let route4 = `
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
⬛⬜⬜⬜⬛⬜⬜⬜⬛⬛
⬛⬛⬛⬛⬛⬛⬛⬛⬛⬛
🏘️ 🏘️ 🚶

${lumberjack}
Receiving The Results....
`;

	let result = `
*Chopping Results For ${lumberjack}*

Wood: ${wood1}
Money: ${wood2}
Exp: ${wood3}
 
 Your Stamina Decreased By -20
`;

	user.axedurability -= 5;
	user.stamina -= 20;
	user.money += wood2;
	user.wood += wood1;
	user.exp += wood3;

	const { key } = await m.reply(`${lumberjack} Searching For A Chopping Area.....`);

	setTimeout(() => {
		conn.reply(result, key);
	}, 27000);

	setTimeout(() => {
		m.edit(route4, key);
	}, 25000);

	setTimeout(() => {
		m.edit(route3, key);
	}, 20000);

	setTimeout(() => {
		m.edit(route2, key);
	}, 15000);

	setTimeout(() => {
		m.edit(route1, key);
	}, 10000);

	user.lastChop = Date.now();
};
handler.help = ['chop'];
handler.tags = ['rpg'];
handler.command = /^(chop)$/i;
handler.group = true;
export default handler;

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	let d = isNaN(ms) ? '--' : Math.floor(ms / 86400000);
	let h = isNaN(ms) ? '--' : Math.floor(ms / 3600000) % 24;
	let m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60;
	let s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60;
	return ['\n' + d, ' *Days*\n ', h, ' *Hours*\n ', m, ' *Minutes*\n ', s, ' *Seconds* '].map((v) => v.toString().padStart(2, 0)).join('');
}
