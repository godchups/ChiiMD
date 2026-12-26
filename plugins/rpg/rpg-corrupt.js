/**
 * Handle the `corrupt` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	try {
		const user = global.db.data.users[m.sender];
		const randomMe = Math.floor(Math.random() * 101);
		const randomYou = Math.floor(Math.random() * 81);

		const now = Date.now();
		const cooldown = 604800000;
		const diff = now - user.lastSocialAid;
		const timers = clockString(cooldown - diff);

		if (diff < cooldown) return m.reply(`You Have Already Embezzled Public Funds!\nWait For:\n${timers}\nSo You Are Not Caught By The Corruption Eradication Commission`);
		if (randomMe > randomYou) {
			m.reply('You Were Caught After Embezzling Public Funds,\nAnd You Must Pay A Fine Of *Rp. 5.000.000* To Get Out Of Prison');
			user.money -= 5000000;
			user.lastSocialAid = now;
		} else if (randomMe < randomYou) {
			user.money += 2000000;
			m.reply('You Successfully Embezzled Public Funds!\nYou Received *Rp. 2.000.000*');
			user.lastSocialAid = now;
		} else {
			m.reply('You Failed To Embezzle Funds,\nBut You Did Not Go To Prison Because You *Bribed Certain Parties*.');
			user.lastSocialAid = now;
		}
	} catch (e) {
		console.error(e);
		m.reply('Error');
	}
};

handler.help = ['corrupt'];
handler.tags = ['rpg'];
handler.command = /^(corrupt)$/i;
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
