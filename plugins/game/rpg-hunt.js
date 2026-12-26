/**
 * Handle the `hunter` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const monsters = [
		{ area: 1, name: 'Goblin' },
		{ area: 1, name: 'Slime' },
		{ area: 1, name: 'Wolf' },
		{ area: 2, name: 'Nymph' },
		{ area: 2, name: 'Skeleton' },
		{ area: 2, name: 'Wolf' },
		{ area: 3, name: 'Baby Demon' },
		{ area: 3, name: 'Ghost' },
		{ area: 3, name: 'Zombie' },
		{ area: 4, name: 'Imp' },
		{ area: 4, name: 'Witch' },
		{ area: 4, name: 'Zombie' },
		{ area: 5, name: 'Ghoul' },
		{ area: 5, name: 'Giant Scorpion' },
		{ area: 5, name: 'Unicorn' },
		{ area: 6, name: 'Baby Robot' },
		{ area: 6, name: 'Sorcerer' },
		{ area: 6, name: 'Unicorn' },
		{ area: 7, name: 'Cecaelia' },
		{ area: 7, name: 'Giant Piranha' },
		{ area: 7, name: 'Mermaid' },
		{ area: 8, name: 'Giant Crocodile' },
		{ area: 8, name: 'Nereid' },
		{ area: 8, name: 'Mermaid' },
		{ area: 9, name: 'Demon' },
		{ area: 9, name: 'Harpy' },
		{ area: 9, name: 'Killer Robot' },
		{ area: 10, name: 'Dullahan' },
		{ area: 10, name: 'Manticore' },
		{ area: 10, name: 'Killer Robot' },
		{ area: 11, name: 'Baby Dragon' },
		{ area: 11, name: 'Young Dragon' },
		{ area: 11, name: 'Scaled Baby Dragon' },
		{ area: 12, name: 'Kid Dragon' },
		{ area: 12, name: 'Not so young Dragon' },
		{ area: 12, name: 'Scaled Kid Dragon' },
		{ area: 13, name: 'Definitely not so young Dragon' },
		{ area: 13, name: 'Teen Dragon' },
		{ area: 13, name: 'Scaled Teen Dragon' },
	]
	const player = global.db.data.users[m.sender]
	const senderNumber = m.sender.split('@')[0]
	const __timers = new Date() - player.lasthunt
	const _timers = 1200000 - __timers
	const timers = clockString(_timers)

	const selectedMonster = monsters[Math.floor(Math.random() * monsters.length)]
	const monster = selectedMonster.name
	const monsterName = monster.toUpperCase()

	if (new Date() - player.lasthunt > 1200000) {
		const coins = parseInt(Math.floor(Math.random() * 100000))
		const exp = parseInt(Math.floor(Math.random() * 10000))
		const _healing = `${Math.floor(Math.random() * 100)}`.trim()
		const healing = _healing * 1
		player.health -= healing
		player.lasthunt = new Date() * 1

		if (player.health < 0) {
			let msg = `*@${senderNumber}* You Died Killed By ${monsterName}`
			if (player.level > 0) {
				if (player.sword > 0) {
					player.level -= 1
					player.sword -= 5
					player.exp -= exp * 1
					msg += `\nYour Level Decreased By 1 Because You Died While Hunting!\nYour Sword Decreased By 5 Because You Died While Hunting!`
				}
			}
			player.health = 100
			await conn.reply(m.chat, msg, m, { mentions: conn.parseMention(msg) })
			return
		}

		player.money += coins * 1
		player.exp += exp * 1
		global.db.data.users[m.sender].ticketCoin += 1

		const message = `Successfully Found *${monsterName}*
*@${senderNumber}* You Have Killed It
Received:
${new Intl.NumberFormat('en-US').format(coins)} Money
${new Intl.NumberFormat('en-US').format(exp)} XP
Reduced -${healing} Health, Remaining ${player.health} Health

+1 Ticketcoin`
		await conn.reply(m.chat, message, m, { mentions: conn.parseMention(message) })
	} else throw `Wait ${timers} To Hunt Again`
}

handler.help = ['hunter']
handler.tags = ['game']
handler.command = /^hunter/i
handler.limit = true
handler.group = true
handler.fail = null

export default handler

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	const d = isNaN(ms) ? '--' : Math.floor(ms / 86400000)
	const h = isNaN(ms) ? '--' : Math.floor(ms / 3600000) % 24
	const m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60
	const s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60
	return ['\n' + d, ' *Days*\n ', h, ' *Hours*\n ', m, ' *Minutes*\n ', s, ' *Seconds* '].map((v) => v.toString().padStart(2, 0)).join('')
}
