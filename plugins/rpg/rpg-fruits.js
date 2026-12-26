/**
 * Handle the `fruits` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ usedPrefix: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { usedPrefix }) => {
	const user = global.db.data.users[m.sender]
	let text = `[ *YOUR FRUIT STORAGE* ]\n\n`
	text += `${user.banana} Banana\n`
	text += `${user.grape} Grape\n`
	text += `${user.mango} Mango\n`
	text += `${user.orange} Orange\n`
	text += `${user.apple} Apple\n\n`
	text += `Type *${usedPrefix}sell* To Sell.`
	m.reply(text)
}

handler.help = ['fruits']
handler.tags = ['rpg']
handler.command = /^((list)?fruits?)$/i

export default handler
