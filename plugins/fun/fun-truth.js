import { pickRandom } from '../../src/lib/utils.js'

/**
 * Handle the `truth` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
const handler = async (m) => {
	const res = await fetch('https://raw.githubusercontent.com/BochilTeam/database/master/kata-kata/truth.json')
	const result = await res.json()

	const truth = pickRandom(result.data)
	m.reply(truth)
}

handler.help = ['truth']
handler.tags = ['fun']
handler.command = /^(truth)$/i

export default handler
