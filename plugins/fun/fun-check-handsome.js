/**
 * Handle the `checkhandsome` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	conn.reply(m.chat, pickRandom(handsome), m);
};

handler.help = ['checkhandsome'];
handler.tags = ['fun'];
handler.command = /^checkhandsome$/i;

export default handler;

/**
 * Pick a random item from a list.
 * @param {Array<any>} list - Items to choose from.
 * @returns {any}
 */
function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

const handsome = [
	'Handsome Level : 1%\n\nDamn... hang in there bro, don\'t look in the mirror at noon.',
	'Handsome Level : 3%\n\nEven the mirror cries looking at your face 😭',
	'Handsome Level : 5%\n\nYour face is like public Wi-Fi: everyone can get it, but nobody wants to connect.',
	'Handsome Level : 10%\n\nThey say you\'re handsome, but when you look closely it starts lagging.',
	'Handsome Level : 15%\n\nIf you were a game character, you\'d definitely be in the "ugliest boss" category.',
	'Handsome Level : 22%\n\nYour face has a built-in blur effect.',
	'Handsome Level : 30%\n\nNot bad... for scaring off burglars.',
	'Handsome Level : 38%\n\nCool from afar, startling up close.',
	'Handsome Level : 45%\n\nSlightly handsome, like cell signal in the mountains.',
	'Handsome Level : 52%\n\nHalf handsome, half cursed.',
	'Handsome Level : 60%\n\nYou could pass if it\'s a bit dark and you use a filter.',
	'Handsome Level : 70%\n\nGirls like you… but only as a friend 😔',
	'Handsome Level : 77%\n\nWith a full-face helmet, 10/10',
	'Handsome Level : 83%\n\n100+ star big-bro energy makes the younger ones fall for you automatically.',
	'Handsome Level : 89%\n\nMakes girls forget their IG password.',
	'Handsome Level : 94%\n\nAutomatically trending among TikTok girls.',
	'Handsome Level : 97%\n\nWhen you show up, the mirror greets you first.',
	'Handsome Level : 100%\n\nYOU REALLY ARE THE MOST HANDSOME GUY IN THE ENTIRE UNIVERSE!! 😎🔥',
];
