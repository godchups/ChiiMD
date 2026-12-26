const CRAFT_LIST = `
❏ *CRAFT LIST*

• Pickaxe
  - 10 Wood
  - 5 Rock
  - 5 Iron
  - 20 String

• Sword
  - 10 Wood
  - 15 Iron
  
• Axe
  - 5 Wood
  - 10 Iron

• Fishingrod
  - 10 Wood
  - 2 Iron
  - 20 String

• Armor
  - 30 Iron
  - 1 Emerald
  - 5 Diamond

• Atm
  - 3 Emerald
  - 6 Diamond
  - 10.000 Money

Example:
.craft sword
`

const CRAFT_RECIPES = {
	pickaxe: {
		haveKey: 'pickaxe',
		haveMessage: 'You already have a Pickaxe!',
		needMessage: 'Not enough ingredients!\nNeed: 10 Wood, 5 Rock, 5 Iron, 20 String',
		ingredients: { wood: 10, rock: 5, iron: 5, string: 20 },
		reward: { pickaxe: 1, pickaxedurability: 40 },
		successMessage: 'Successfully made 1 Pickaxe!',
	},
	sword: {
		haveKey: 'sword',
		haveMessage: 'You already have a Sword!',
		needMessage: 'Not enough ingredients!\nNeed: 10 Wood, 15 Iron',
		ingredients: { wood: 10, iron: 15 },
		reward: { sword: 1, sworddurability: 40 },
		successMessage: 'Successfully made 1 Sword!',
	},
	axe: {
		haveKey: 'axe',
		haveMessage: 'You already have an Axe!',
		needMessage: 'Not enough ingredients!\nNeed: 5 Wood, 10 Iron',
		ingredients: { wood: 5, iron: 10 },
		reward: { axe: 1, axedurability: 40 },
		successMessage: 'Successfully made 1 Axe!',
	},
	fishingrod: {
		haveKey: 'fishingrod',
		haveMessage: 'You already have a Fishing Rod!',
		needMessage: 'Not enough ingredients!\nNeed: 10 Wood, 2 Iron, 20 String',
		ingredients: { wood: 10, iron: 2, string: 20 },
		reward: { fishingrod: 1, fishingroddurability: 40 },
		successMessage: 'Successfully made 1 Fishing Rod!',
	},
	armor: {
		haveKey: 'armor',
		haveMessage: 'You already have Armor!',
		needMessage: 'Not enough ingredients!\nNeed: 30 Iron, 1 Emerald, 5 Diamond',
		ingredients: { iron: 30, emerald: 1, diamond: 5 },
		reward: { armor: 1, armordurability: 50 },
		successMessage: 'Successfully made 1 Armor!',
	},
	atm: {
		haveKey: 'atm',
		haveMessage: 'You already have an ATM!',
		needMessage: 'Not enough ingredients!\nNeed: 3 Emerald, 6 Diamond, 10.000 Money',
		ingredients: { emerald: 3, diamond: 6, money: 10000 },
		reward: { atm: 1, fullatm: 5000000 },
		successMessage: 'Successfully made an ATM!',
	},
}

/**
 * Handle the `craft` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ args: string[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { args }) => {
	const user = global.db.data.users[m.sender]
	const type = (args[0] || '').toLowerCase()

	if (!type) return m.reply(CRAFT_LIST)
	try {
		const recipe = CRAFT_RECIPES[type]
		if (!recipe) return m.reply(CRAFT_LIST)

		if (user[recipe.haveKey] > 0) return m.reply(recipe.haveMessage)

		const hasIngredients = Object.entries(recipe.ingredients).every(([key, amount]) => (user[key] ?? 0) >= amount)
		if (!hasIngredients) return m.reply(recipe.needMessage)

		for (const [key, amount] of Object.entries(recipe.ingredients)) {
			user[key] -= amount
		}
		Object.assign(user, recipe.reward)

		m.reply(recipe.successMessage)
	} catch (e) {
		console.log(e)
		m.reply('Error')
	}
}

handler.help = ['craft']
handler.tags = ['rpg']
handler.command = /^craft$/i

export default handler
