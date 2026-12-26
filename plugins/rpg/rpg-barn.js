const BARN_ANIMALS = [
	['bull', 'Bull'],
	['tiger', 'Tiger'],
	['elephant', 'Elephant'],
	['goat', 'Goat'],
	['panda', 'Panda'],
	['crocodile', 'Crocodile'],
	['waterBuffalo', 'Water Buffalo'],
	['cow', 'Cow'],
	['monkey', 'Monkey'],
	['wildBoar', 'Wild Boar'],
	['pig', 'Pig'],
	['chicken', 'Chicken'],
]

/**
 * Handle the `barn` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn }) => {
	const user = global.db.data.users[m.sender]
	const list = `List Of Animals In The Barn
    
${BARN_ANIMALS.map(([key, label]) => `• ${label}: ${user[key]} Head`).join('\n')}
 
 `.trim()
	conn.reply(m.chat, list, m)
}

handler.help = ['barn']
handler.tags = ['rpg']
handler.command = /^(barn)$/i

export default handler
