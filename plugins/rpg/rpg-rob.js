/**
 * Handle the `rob` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	let loot = Math.floor(Math.random() * 100000);
	let who = m.mentionedJid[0];
	if (!who) throw 'Tag Someone You Want To Rob';
	if (typeof db.data.users[who] == 'undefined') throw 'The User Is Not In The Database';
	let now = Date.now();
	let _timers = now - global.db.data.users[m.sender].lastRob;
	let timers = clockString(3600000 - _timers);
	let users = global.db.data.users;
	if (now - global.db.data.users[m.sender].lastRob > 3600000) {
		if (10000 > users[who].money) throw 'The Person You Tagged Has No Money\nHave You No Pity?';
		users[who].money -= loot;
		users[m.sender].money += loot;
		global.db.data.users[m.sender].lastRob = now;
		conn.reply(m.chat, `Successfully Robbed Their Money And You Received Rp.${loot}`, m);
	} else conn.reply(m.chat, `You Already Robbed Someone And Hid Successfully, Wait ${timers} To Rob Again`, m);
};
handler.help = ['rob'];
handler.tags = ['rpg'];
handler.command = /^rob$/;
handler.limit = true;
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
