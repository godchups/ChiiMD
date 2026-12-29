import { pickRandom } from '../../src/lib/utils.js'

/**
 * Handle the `dare` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
const handler = async (m) => {
	const res = await fetch('https://raw.githubusercontent.com/BochilTeam/database/master/kata-kata/dare.json')
	const result = await res.json()

	const dare = pickRandom(result.data)
	m.reply(dare)
}

handler.help = ['dare']
handler.tags = ['fun']
handler.command = /^(dare)$/i

export default handler
