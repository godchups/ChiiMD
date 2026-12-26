/**
 * Handle the `addprem`, `delprem` commands.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, args: string[], usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, args, usedPrefix, command }) => {
	let who
	if (m.quoted) {
		who = m.quoted.sender
	} else if (m.isGroup) {
		who = m.mentionedJid[0] ? m.mentionedJid[0] : m.quoted ? m.quoted.sender : args[1] ? args[1] : false
	} else if (args[1]) {
		who = args[1] + '@s.whatsapp.net'
	}

	if (!who) throw `Who do you want to change the premium status of?`

	const user = global.db.data.users[who]
	if (!user) throw 'User not found.'

	switch (command) {
		case 'addprem':
		case '+prem':
			if (!args[0]) throw `How many days??`

			if (args[0] == 'permanent') {
				user.premium = true
				user.premiumTime = null
				await m.reply(`✅ *Success* \n\n*Name:* ${user.name}\n*Premium Status:* Permanent\n*Date:* ${new Date().toLocaleDateString()}`)
				await conn.reply(who, `✨ *Premium Info*\n\n*Name:* ${user.name}\n*Premium Status:* Permanent\n*Date:* ${new Date().toLocaleDateString()}`, null)
			} else {
				if (isNaN(args[0])) throw `⚠️ Numbers Only!\n\nExample:\n${usedPrefix + command} 30 @${m.sender.split`@`[0]}`
				const daysInput = args[0]
				const days = 86400000 * daysInput

				const now = new Date()
				if (now < user.premiumTime) {
					user.premiumTime += days
				} else {
					user.premiumTime = now.getTime() + days
				}
				user.premium = true

				const expiryDate = new Date(user.premiumTime).toLocaleDateString()

				await m.reply(`✅ *Success* \n\n*Name:* ${user.name}\n*Duration:* ${daysInput} Days\n*Start:* ${now.toLocaleDateString()}\n*Ends:* ${expiryDate}`)
				await conn.reply(who, `✨ *Premium Info*\n\n*Name:* ${user.name}\n*Duration:* ${daysInput} Days\n*Start:* ${now.toLocaleDateString()}\n*Ends:* ${expiryDate}`, null)
			}
			break

		case 'delprem':
		case '-prem':
			user.premium = false
			user.premiumTime = 0
			await m.reply(`⚠️ *Success* \n\n*Name:* ${user.name}\nPremium status removed on ${new Date().toLocaleDateString()}.`)
			await conn.reply(who, `✨ *Premium Info*\n\n*Name:* ${user.name}\nPremium status removed on ${new Date().toLocaleDateString()}.`, null)
			break

		default:
			throw `Invalid command. Use addprem or delprem.`
	}
}

handler.help = ['addprem', 'delprem']
handler.tags = ['owner']
handler.command = /^(add|\+|del|-)p(rem)?$/i
handler.group = false
handler.owner = true

export default handler
