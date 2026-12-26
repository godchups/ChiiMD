/**
 * Handle the `checktraits` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text }) => {
	if (!text) throw 'Enter your name!';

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
	);
};

handler.help = ['checktraits'];
handler.tags = ['fun'];
handler.command = /^checktraits$/i;

export default handler;

/**
 * Pick a random item from a list.
 * @param {Array<any>} list - Items to choose from.
 * @returns {any}
 */
function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

/**
 * Return a random percentage between 0 and 100.
 * @returns {number}
 */
function randomPercent() {
	return (Math.random() * 100).toFixed(1) + '%';
}
