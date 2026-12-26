/**
 * Handle the `hunt` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	const user = global.db.data.users[m.sender];
	const cooldown = 500000;
	const now = Date.now();
	const diff = now - user.lastHunt;

	if (diff < cooldown) return m.reply(`*It Seems You Are Already Exhausted*\n*Please Rest For A While* ${clockString(cooldown - diff)}`);

	const [hunt1, hunt2, hunt3, hunt4, hunt5, hunt6, hunt7, hunt8, hunt9, hunt10, hunt11, hunt12] = Array.from({ length: 12 }, () => Math.floor(Math.random() * 9) + 1);

	const result = `Hunting Results

 🐂 > ${hunt1}              🐃 > ${hunt7}
 🐅 > ${hunt2}              🐮 > ${hunt8}
 🐘 > ${hunt3}              🐒 > ${hunt9}
 🐐 > ${hunt4}              🐗 > ${hunt10}
 🐼 > ${hunt5}              🐖 > ${hunt11}
 🐊 > ${hunt6}              🐓 > ${hunt12}

*Type: .barn To See The Results*
`;

	user.bull += hunt1;
	user.tiger += hunt2;
	user.elephant += hunt3;
	user.goat += hunt4;
	user.panda += hunt5;
	user.crocodile += hunt6;
	user.waterBuffalo += hunt7;
	user.cow += hunt8;
	user.monkey += hunt9;
	user.wildBoar += hunt10;
	user.pig += hunt11;
	user.chicken += hunt12;

	m.reply('Searching For Prey..');
	setTimeout(() => m.reply('You Found Prey And Are Waiting For The Right Moment To Attack'), 14000);
	setTimeout(() => m.reply('Boom, You Fight Your Prey In The Exp Lane'), 15000);
	setTimeout(() => m.reply('Here It Is...\n\nYou Won The Fight, Even Though Your Prey Used Immortal :v'), 18000);
	setTimeout(() => m.reply(result), 20000);

	user.lastHunt = now;
};

handler.help = ['hunt'];
handler.tags = ['rpg'];
handler.command = /^(hunt)$/i;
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
