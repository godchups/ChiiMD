/**
 * Handle the `cook <food> <amount>` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `args`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, args }) => {
	try {
		let user = global.db.data.users[m.sender];
		let type = (args[0] || '').toLowerCase();
		let count = args[1] ? Math.min(5, Math.max(1, parseInt(args[1]))) : 1;

		const menu = `
▧ GrilledChicken → 2 Chicken + 1 Coal
▧ FriedChicken → 2 Chicken + 1 Coal
▧ ChickenOpor → 2 Chicken + 1 Coal
▧ ChickenGulai → 2 Chicken + 1 Coal

▧ Steak → 2 Cow + 1 Coal
▧ Rendang → 2 Cow + 1 Coal

▧ RoastedPork → 2 Pig + 1 Coal

▧ GrilledFish → 2 Fish + 1 Coal
▧ GrilledCatfish → 2 Catfish + 1 Coal
▧ GrilledTilapia → 2 Tilapia + 1 Coal
▧ GrilledPomfret → 2 Pomfret + 1 Coal
▧ GrilledShrimp → 2 Shrimp + 1 Coal
▧ GrilledWhale → 2 Whale + 1 Coal
▧ GrilledCrab → 2 Crab + 1 Coal
        `;

		let ingredient, result;

		switch (type) {
			case 'grilledchicken':
			case 'friedchicken':
			case 'chickenopor':
			case 'chickengulai':
				ingredient = 'chicken';
				result = type === 'grilledchicken' ? 'grilledChicken' : type === 'friedchicken' ? 'friedChicken' : type === 'chickenopor' ? 'chickenOpor' : 'chickenGulai';
				break;

			case 'steak':
			case 'rendang':
				ingredient = 'cow';
				result = type;
				break;

			case 'roastedpork':
				ingredient = 'pig';
				result = 'roastedPork';
				break;

			case 'grilledfish':
				ingredient = 'fish';
				result = 'grilledFish';
				break;

			case 'grilledcatfish':
				ingredient = 'catfish';
				result = 'grilledCatfish';
				break;

			case 'grilledtilapia':
				ingredient = 'tilapia';
				result = 'grilledTilapia';
				break;

			case 'grilledpomfret':
				ingredient = 'pomfret';
				result = 'grilledPomfret';
				break;

			case 'grilledshrimp':
				ingredient = 'shrimp';
				result = 'grilledShrimp';
				break;

			case 'grilledwhale':
				ingredient = 'whale';
				result = 'grilledWhale';
				break;

			case 'grilledcrab':
				ingredient = 'crab';
				result = 'grilledCrab';
				break;

			default:
				return conn.reply(m.chat, menu, m);
		}

		if (user[ingredient] < count * 2 || user.coal < count) return m.reply(`❗ Not enough ingredients\nNeed: *${2 * count} ${ingredient}* and *${count} coal*`);

		user[ingredient] -= count * 2;
		user.coal -= count;

		user[result] += count;

		m.reply(m.chat, `✅ Successfully cooked *${count} ${type}* 🍽️`, m);
	} catch (e) {
		console.log(e);
		m.reply('Error');
	}
};

handler.help = ['cook <food> <amount>'];
handler.tags = ['rpg'];
handler.command = /^(cook)$/i;
handler.group = true;

export default handler;
