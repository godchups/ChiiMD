/**
 * Handle the `listpremium` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
const handler = async (m) => {
	let response = '• *PREMIUM SUBSCRIPTION*\n\n'
	let totalPremium = 0

	for (const user in global.db.data.users) {
		const record = global.db.data.users[user]
		if (!record.premium) continue

		const number = user.split('@')[0]
		const name = record.name || ''
		const days = Math.abs(Math.floor((record.premiumTime - new Date()) / (24 * 60 * 60 * 1000)))
		const hours = Math.abs(Math.floor((record.premiumTime - new Date()) / (60 * 60 * 1000))) % 24
		const minutes = Math.abs(Math.floor((record.premiumTime - new Date()) / (60 * 1000))) % 60

		response += `∝───────•••───────\n◦  *${number}*\n•  ${name}\n*Active period*: ${days} Days ${hours} Hours ${minutes} Minutes\n∝───────•••───────\n`
		totalPremium++
	}

	response += `┌  ◦  Total Premium : *${totalPremium}*\n`
	response += '└  ◦  Upgrade Premium: *.owner*'

	m.reply(response, m.from, {
		contextInfo: {
			mentionedJid: Object.keys(global.db.data.users).filter((jid) => global.db.data.users[jid].premium),
		},
	})
}

handler.help = ['listpremium']
handler.command = /^(listprem(ium|iums)?)$/i
handler.tags = ['info']

export default handler
