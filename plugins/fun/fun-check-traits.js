import { pickRandom } from '../../src/lib/utils.js'

/**
 * Handle the `checktraits` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ text: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { text }) => {
	if (!text) throw 'Enter your name!'

	m.reply(
		`
╭━━━°「 *Traits of ${text}* 」°━━━
┃
┃• Name          : ${text}
┃• Good Character : ${randomPercent()}
┃• Bad Character  : ${randomPercent()}
┃• Person Who    : ${pickRandom(['Kind-Hearted', 'Arrogant', 'Stingy', 'Generous', 'Humble', 'Insecure', 'Shy', 'Cowardly', 'Prankster', 'Crybaby'])}
┃• Always        : ${pickRandom([
			'Diligent',
			'Lazy',
			'Helpful',
			'Gossiping',
			'Mischievous',
			'Unclear',
			'Shopping',
			'Chatting with their Partner',
			'Chatting on WA because Single',
			'Sad',
			'Lonely',
			'Happy',
			'Jerking off every day',
		])}
┃• Intelligence  : ${randomPercent()}
┃• Mischief      : ${randomPercent()}
┃• Courage       : ${randomPercent()}
┃• Fear          : ${randomPercent()}
╰━━━━━━━━━━━━━━━
`.trim()
	)
}

handler.help = ['checktraits']
handler.tags = ['fun']
handler.command = /^checktraits$/i

export default handler

/**
 * Return a random percentage between 0 and 100.
 *
 * @returns {string}
 */
function randomPercent() {
	return (Math.random() * 100).toFixed(1) + '%'
}
