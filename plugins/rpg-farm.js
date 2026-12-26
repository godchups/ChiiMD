const timeout = 1800000;

/**
 * Handle the `farm` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `usedPrefix`, `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { usedPrefix, conn }) => {
	const user = global.db.data.users[m.sender];

	const { appleSeed, grapeSeed, mangoSeed, bananaSeed, orangeSeed } = user;

	if (!appleSeed || !grapeSeed || !mangoSeed || !bananaSeed || !orangeSeed)
		return m.reply(
			`*Make Sure You Have All The Seeds*
• Apple Seed
• Mango Seed
• Orange Seed
• Banana Seed
• Grape Seed

Example:
${usedPrefix}shop buy mangoSeed 500`
		);

	const now = Date.now();
	const diff = user.lastFarming + timeout;

	if (now < diff)
		return m.reply(`
You have already planted before.
Wait ${msToTime(diff - now)} more.`);

	if (mangoSeed < 500) return m.reply(`Your Mango Seeds are less than *500*`);
	if (appleSeed < 500) return m.reply(`Your Apple Seeds are less than *500*`);
	if (bananaSeed < 500) return m.reply(`Your Banana Seeds are less than *500*`);
	if (orangeSeed < 500) return m.reply(`Your Orange Seeds are less than *500*`);
	if (grapeSeed < 500) return m.reply(`Your Grape Seeds are less than *500*`);

	const [bananaPoints, grapePoints, mangoPoints, orangePoints, applePoints] = Array.from({ length: 5 }, () => Math.floor(Math.random() * 500));

	user.banana += bananaPoints;
	user.grape += grapePoints;
	user.mango += mangoPoints;
	user.orange += orangePoints;
	user.apple += applePoints;

	user.appleSeed -= 500;
	user.grapeSeed -= 500;
	user.mangoSeed -= 500;
	user.bananaSeed -= 500;
	user.orangeSeed -= 500;

	user.ticketCoin += 1;
	user.lastFarming = now;

	m.reply(`
Congratulations ${conn.getName(m.sender)}!
You received:
+${bananaPoints} Banana
+${mangoPoints} Mango
+${grapePoints} Grape
+${orangePoints} Orange
+${applePoints} Apple

${usedPrefix}fruits To see the list.`);

	setTimeout(() => {
		m.reply(`Time to farm again, friend 🌱`);
	}, timeout);
};

handler.help = ['farm'];
handler.tags = ['rpg'];
handler.command = /^farm$/i;
handler.group = true;

export default handler;

/**
 * Format a duration in milliseconds as hours, minutes, and seconds.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function msToTime(ms) {
	let s = Math.floor((ms / 1000) % 60);
	let m = Math.floor((ms / (1000 * 60)) % 60);
	let h = Math.floor((ms / (1000 * 60 * 60)) % 24);
	return `${h} Hours ${m} Minutes ${s} Seconds`;
}
