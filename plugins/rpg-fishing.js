/**
 * Handle the `fishing` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `usedPrefix`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, usedPrefix }) => {
	let user = global.db.data.users[m.sender];
	let angler = await conn.getName(m.sender);

	try {
		let now = Date.now();
		let cooldown = 240000;
		let diff = now - user.lastfishing;
		let timers = clockString(cooldown - diff);
		if (user.fishingrod <= 0) return m.reply(`*You Do Not Have A Fishing Rod And 100 Bait*`);

		if (user.stamina < 20) return m.reply(`Your Stamina Is Not Enough\nPlease Refill Your Stamina With *${usedPrefix}eat*`);

		if (diff < cooldown) return m.reply(`You Are Still Exhausted\nPlease Wait *${timers}* More`);

		let tilapia = Math.floor(Math.random() * 10);
		let pomfret = Math.floor(Math.random() * 10);
		let catfish = Math.floor(Math.random() * 15);
		let fish = Math.floor(Math.random() * 30);
		let shrimp = Math.floor(Math.random() * 39);
		let whale = Math.floor(Math.random() * 2);
		let crab = Math.floor(Math.random() * 27);

		setTimeout(() => conn.reply(m.chat, `${angler} Is Fishing...`, m), 0);
		setTimeout(() => conn.reply(m.chat, `${angler} Waiting..`, m), 8000);
		setTimeout(() => conn.reply(m.chat, `${angler} Seems To Have Caught Something..`, m), 28000);

		setTimeout(() => {
			let fishingResult = `
*Fishing Results For ${angler}!*

Tilapia : ${tilapia}
Pomfret : ${pomfret}
Catfish : ${catfish}
Fish : ${fish}
Shrimp : ${shrimp}
Whale : ${whale}
Crab : ${crab}

You Can Cook These, And Eat Them
_Example:_
${usedPrefix}cook
`.trim();

			conn.reply(m.chat, fishingResult);
		}, 38000);

		user.tilapia += tilapia;
		user.fish += fish;
		user.catfish += catfish;
		user.pomfret += pomfret;
		user.shrimp += shrimp;
		user.whale += whale;
		user.crab += crab;

		user.lastfishing = now;
	} catch (e) {
		conn.reply(m.chat, 'Error', m);
		console.log(e);
	}
};

handler.help = ['fishing'];
handler.tags = ['rpg'];
handler.command = /^(fishing)$/i;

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
