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

function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

function randomPercent() {
	return (Math.random() * 100).toFixed(1) + '%';
}
