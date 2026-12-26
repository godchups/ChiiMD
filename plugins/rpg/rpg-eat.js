/**
 * Handle the `eat` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `command`, `args`).
 * @returns {Promise<any>}
 */
let handler = async (m, { command, args }) => {
	let user = global.db.data.users[m.sender];
	let type = (args[0] || '').toLowerCase();
	const list = `
╭──『 Food 』
│• *GrilledChicken*
│• *FriedChicken*
│• *Rendang*
│• *Steak*
│• *RoastedPork*
│• *ChickenGulai*
│• *ChickenOpor*
│• *GrilledFish*
│• *GrilledCatfish*
│• *GrilledTilapia*
│• *GrilledPomfret*
│• *GrilledShrimp*
│• *GrilledWhale*
│• *GrilledCrab*
╰───────────────
`.trim();
	if (/eat/i.test(command)) {
		const count = args[1] && args[1].length > 0 ? Math.min(99999999, Math.max(parseInt(args[1]), 1)) : !args[1] || args.length < 3 ? 1 : Math.min(1, count);
		const foods = {
			friedchicken: ['friedChicken', 'Fried chicken'],
			grilledchicken: ['grilledChicken', 'Grilled chicken'],
			chickenopor: ['chickenOpor', 'Chicken opor'],
			rendang: ['rendang', 'Rendang'],
			steak: ['steak', 'Steak'],
			chickengulai: ['chickenGulai', 'Chicken gulai'],
			roastedpork: ['roastedPork', 'Roasted pork'],
			grilledfish: ['grilledFish', 'Grilled fish'],
			grilledcatfish: ['grilledCatfish', 'Grilled catfish'],
			grilledtilapia: ['grilledTilapia', 'Grilled tilapia'],
			grilledpomfret: ['grilledPomfret', 'Grilled pomfret'],
			grilledshrimp: ['grilledShrimp', 'Grilled shrimp'],
			grilledwhale: ['grilledWhale', 'Grilled whale'],
			grilledcrab: ['grilledCrab', 'Grilled crab'],
		};
		const food = foods[type];
		if (!food) return conn.reply(m.chat, list, m);
		const [key, label] = food;

		if (user.stamina < 100) {
			if (user[key] >= count * 1) {
				user[key] -= count * 1;
				user.stamina += 20 * count;
				conn.reply(m.chat, `Yum yum`, m);
			} else conn.reply(m.chat, `You do not have enough ${label}`, m);
		} else conn.reply(m.chat, `Your stamina is already full`, m);
	}
};

handler.help = ['eat'];
handler.tags = ['rpg'];
handler.register = true;
handler.group = true;
handler.command = /^(eat)$/i;
export default handler;
