const TRANSFERABLES = {
	money: {
		field: 'money',
		success: (count) => `Successfully Transferred Money Amount ${count}`,
		insufficient: (count) => `Your Money Is Not Enough To Transfer ${count}`,
	},
	savings: {
		field: 'atm',
		success: (count) => `Successfully Transferred Money From The Bank Amount ${count}`,
		insufficient: (count) => `Not Enough Money In The Bank To Transfer ${count}`,
	},
	atm: {
		field: 'atm',
		success: (count) => `Successfully Transferred Money From The Bank Amount ${count}`,
		insufficient: (count) => `Not Enough Money In The Bank To Transfer ${count}`,
	},
	limit: {
		field: 'limit',
		success: (count) => `Successfully Transferred Limit Amount ${count}`,
		insufficient: (count) => `Your Limit Is Not Enough To Transfer ${count} Limit`,
	},
	potion: {
		field: 'potion',
		success: (count) => `Successfully Transferred ${count} Potion`,
		insufficient: () => `Your Potion Is Not Enough`,
	},
	trash: {
		field: 'trash',
		success: (count) => `Successfully Transferred ${count} Trash`,
		insufficient: () => `Your Trash Is Not Enough`,
	},
	diamond: {
		field: 'diamond',
		success: (count) => `Successfully Transferred ${count} Diamond`,
		insufficient: () => `Your Diamond Is Not Enough`,
	},
	common: {
		field: 'common',
		success: (count) => `Successfully Transferred ${count} Common Crate`,
		insufficient: () => `Your Common Crate Is Not Enough`,
	},
	uncommon: {
		field: 'uncommon',
		success: (count) => `Successfully Transferred ${count} Uncommon Crate`,
		insufficient: () => `Your Uncommon Crate Is Not Enough`,
	},
	mythic: {
		field: 'mythic',
		success: (count) => `Successfully Transferred ${count} Mythic Crate`,
		insufficient: () => `Your Mythic Crate Is Not Enough`,
	},
	legendary: {
		field: 'legendary',
		success: (count) => `Successfully Transferred ${count} Legendary Crate`,
		insufficient: () => `Your Legendary Crate Is Not Enough`,
	},
	string: {
		field: 'string',
		success: (count) => `Successfully Transferred String Amount ${count}`,
		insufficient: (count) => `Your String Is Not Enough To Transfer String Amount ${count}`,
	},
	rock: {
		field: 'rock',
		success: (count) => `Successfully Transferred Rock Amount ${count}`,
		insufficient: (count) => `Your Rock Is Not Enough To Transfer Rock Amount ${count}`,
	},
	wood: {
		field: 'wood',
		success: (count) => `Successfully Transferred Wood Amount ${count}`,
		insufficient: (count) => `Your Wood Is Not Enough To Transfer Wood Amount ${count}`,
	},
	iron: {
		field: 'iron',
		success: (count) => `Successfully Transferred Iron Amount ${count}`,
		insufficient: (count) => `Your Iron Is Not Enough To Transfer Iron Amount ${count}`,
	},
}

/**
 * Build the transfer command usage text.
 *
 * @param {string} usedPrefix - Active command prefix.
 * @returns {string}
 */
function buildUsage(usedPrefix) {
	return `Example: *${usedPrefix}transfer money 100 @tag*\n\n*List Of Transferable Items:*\n•》Money\n• Savings\n• Potion\n• Trash\n• Diamond\n• Common\n• Uncommon\n• Mythic\n• Legendary\n• String\n🪵 Wood\n• Rock\n• Iron`.trim()
}

/**
 * Handle the `transfer` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, args: string[], usedPrefix: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, args, usedPrefix }) => {
	const usage = () => buildUsage(usedPrefix)
	if (args.length < 3) {
		return conn.reply(m.chat, usage(), m)
	}

	try {
		const type = (args[0] || '').toLowerCase()
		const parsedCount = parseInt(args[1])
		const count = args[1] && args[1].length > 0 ? Math.min(9999999, Math.max(Number.isFinite(parsedCount) ? parsedCount : 1, 1)) : 1
		const mentioned = m.mentionedJid?.[0]
		const fallbackNumber = args[2] ? args[2].replace(/[@ .+-]/g, '').replace(' ', '') + '@s.whatsapp.net' : null
		const who = mentioned || fallbackNumber
		if (!who) throw 'Tag Someone, Or Type The Number!!'

		const entry = TRANSFERABLES[type]
		if (!entry) return conn.reply(m.chat, usage(), m)

		const sender = global.db.data.users[m.sender]
		const receiver = global.db.data.users[who]
		const field = entry.field

		if ((sender?.[field] ?? 0) >= count * 1) {
			try {
				sender[field] -= count * 1
				receiver[field] += count * 1
				conn.reply(m.chat, entry.success(count).trim(), m)
			} catch (e) {
				sender[field] += count * 1
				m.reply('Failed To Transfer')
				console.log(e)
			}
		} else {
			conn.reply(m.chat, entry.insufficient(count).trim(), m)
		}
	} catch (e) {
		conn.reply(m.chat, usage(), m)
		console.log(e)
	}
}

handler.help = ['transfer']
handler.tags = ['rpg']
handler.command = /^(transfer|tf)$/i
handler.group = true

export default handler
