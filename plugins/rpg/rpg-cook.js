const RECIPES = {
	grilledchicken: { ingredient: 'chicken', result: 'grilledChicken' },
	friedchicken: { ingredient: 'chicken', result: 'friedChicken' },
	chickenopor: { ingredient: 'chicken', result: 'chickenOpor' },
	chickengulai: { ingredient: 'chicken', result: 'chickenGulai' },
	steak: { ingredient: 'cow', result: 'steak' },
	rendang: { ingredient: 'cow', result: 'rendang' },
	roastedpork: { ingredient: 'pig', result: 'roastedPork' },
	grilledfish: { ingredient: 'fish', result: 'grilledFish' },
	grilledcatfish: { ingredient: 'catfish', result: 'grilledCatfish' },
	grilledtilapia: { ingredient: 'tilapia', result: 'grilledTilapia' },
	grilledpomfret: { ingredient: 'pomfret', result: 'grilledPomfret' },
	grilledshrimp: { ingredient: 'shrimp', result: 'grilledShrimp' },
	grilledwhale: { ingredient: 'whale', result: 'grilledWhale' },
	grilledcrab: { ingredient: 'crab', result: 'grilledCrab' },
}

const COOK_MENU = `
▧ GrilledChicken → 2 Chicken + 1 Coal
▧ FriedChicken → 2 Chicken + 1 Coal
▧ ChickenOpor → 2 Chicken + 1 Coal
▧ ChickenGulai → 2 Chicken + 1 Coal

▧ Steak → 2 Cow + 1 Coal
▧ Rendang → 2 Cow + 1 Coal

▧ RoastedPork → 2 Pig + 1 Coal

▧ GrilledFish → 2 Fish + 1 Coal
▧ GrilledCatfish → 2 Catfish + 1 Coal
▧ GrilledTilapia → 2 Tilapia + 1 Coal
▧ GrilledPomfret → 2 Pomfret + 1 Coal
▧ GrilledShrimp → 2 Shrimp + 1 Coal
▧ GrilledWhale → 2 Whale + 1 Coal
▧ GrilledCrab → 2 Crab + 1 Coal
`

/**
 * Handle the `cook <food> <amount>` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, args }) => {
	try {
		const user = global.db.data.users[m.sender]
		const type = (args[0] || '').toLowerCase()
		const requested = parseInt(args[1])
		const count = Number.isFinite(requested) ? Math.min(5, Math.max(1, requested)) : 1

		const recipe = RECIPES[type]
		if (!recipe) return conn.reply(m.chat, COOK_MENU, m)

		const { ingredient, result } = recipe

		if (user[ingredient] < count * 2 || user.coal < count) return m.reply(`❗ Not enough ingredients\nNeed: *${2 * count} ${ingredient}* and *${count} coal*`)

		user[ingredient] -= count * 2
		user.coal -= count
		user[result] += count

		m.reply(`✅ Successfully cooked *${count} ${type}* 🍽️`)
	} catch (e) {
		console.log(e)
		m.reply('Error')
	}
}

handler.help = ['cook <food> <amount>']
handler.tags = ['rpg']
handler.command = /^(cook)$/i
handler.group = true

export default handler
