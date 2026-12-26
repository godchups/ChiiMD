const FOOD_LIST = `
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
`.trim()

const FOODS = {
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
}

/**
 * Handle the `eat` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, command: string, args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, command, args }) => {
	const user = global.db.data.users[m.sender]
	const type = (args[0] || '').toLowerCase()

	if (/eat/i.test(command)) {
		const parsedCount = parseInt(args[1])
		const count = args[1] && args[1].length > 0 ? Math.min(99999999, Math.max(Number.isFinite(parsedCount) ? parsedCount : 1, 1)) : 1
		const food = FOODS[type]
		if (!food) return conn.reply(m.chat, FOOD_LIST, m)
		const [key, label] = food

		if (user.stamina < 100) {
			if (user[key] >= count * 1) {
				user[key] -= count * 1
				user.stamina += 20 * count
				conn.reply(m.chat, `Yum yum`, m)
			} else conn.reply(m.chat, `You do not have enough ${label}`, m)
		} else conn.reply(m.chat, `Your stamina is already full`, m)
	}
}

handler.help = ['eat']
handler.tags = ['rpg']
handler.register = true
handler.group = true
handler.command = /^(eat)$/i

export default handler
