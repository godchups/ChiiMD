/**
 * Handle the `adventure` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	try {
		const user = global.db.data.users[m.sender];

		const cooldown = 3600000;
		const now = Date.now();

		const diff = now - user.lastadventure;
		const timers = clockString(cooldown - diff);

		if (user.health < 80)
			return m.reply(
				'You need at least 80 Health to go on an adventure\nYou can use a Potion with *.heal*\nIf you do not have a Potion, you can buy one with *.buy potion (amount)*'
			);

		if (diff < cooldown) return m.reply(`You Have Already Gone Adventuring Today, Rest For *${timers}*`);

		const health = Math.floor(Math.random() * 101);
		const exp = Math.floor(Math.random() * 10000);
		const money = Math.floor(Math.random() * 100000);
		const trashAmount = Math.floor(Math.random() * 10000);
		const emerald = Math.floor(Math.random() * 100);

		const _potion = makeInt('rand', 3);
		const _trash = makeInt('sequence', 50);
		const _diamond = makeInt('sequence', 10);
		const _common = makeInt('sequence', 3);
		const _uncommon = makeInt('rand', 4);
		const _mythic = makeInt('rand', 5, 3);
		const _legendary = makeInt('rand', 5, 3);

		const potion = pickRandom(_potion);
		const trash = pickRandom(_trash);
		const diamond = pickRandom(_diamond);
		const common = pickRandom(_common);
		const uncommon = pickRandom(_uncommon);
		const mythic = pickRandom(_mythic);
		const legendary = pickRandom(_legendary);

		const randomItems = [`*${mythic} Rare Mythic Crate*`, `*${legendary} Rare Legendary Crate*`];

		const text = `
Your Health Decreased By -${health} Because You Went Adventuring And Fought ${pickRandom(['a Giant', 'a Bear', 'a Tiger', 'a Panther', 'a Demon'])} But You Got:

*Exp:* ${exp} 
*Money:* ${money}
*Diamond:* ${diamond}
*Emerald:* ${emerald}
*Trash:* ${trash}
${potion == 0 ? '' : '*Potion:* ' + potion}
${common == 0 ? '' : '*Common crate:* ' + common}
${uncommon == 0 ? '' : '*Uncommon crate:* ' + uncommon}

And Got ${randomItems}
`.trim();

		conn.adReply(m.chat, text, 'https://c4.wallpaperflare.com/wallpaper/755/258/362/action-adventure-anime-chronicles-wallpaper-preview.jpg', m);

		user.health -= health;
		user.exp += exp;
		user.money += money;
		user.potion += potion;
		user.diamond += diamond;
		user.emerald += emerald;
		user.trash += trashAmount;
		user.common += common;
		user.uncommon += uncommon;
		user.mythic += mythic;
		user.legendary += legendary;
		user.lastadventure = now;
	} catch (e) {
		console.error(e);
		m.reply('Error');
	}
};

handler.help = ['adventure'];
handler.tags = ['rpg'];
handler.command = /^(adventure)$/i;
handler.group = true;

export default handler;

/**
 * Generate a sequence or a list of random integers.
 * @param {'sequence' | 'rand'} type - Generation mode.
 * @param {number} total - Number of values to generate.
 * @param {number} [maxNumber] - Upper bound for random values.
 * @returns {number[]}
 */
function makeInt(type, total, maxNumber = 3) {
	if (type === 'sequence') {
		return Array.from({ length: total }, (_, i) => i + 1);
	}

	if (type === 'rand') {
		return Array.from({ length: total }, () => Math.floor(Math.random() * maxNumber) + 1);
	}
}

/**
 * Pick a random item from a list.
 * @param {Array<any>} list - Items to choose from.
 * @returns {any}
 */
function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)];
}

/**
 * Format a duration in milliseconds as a day/hour/minute/second string.
 * @param {number} ms - Duration in milliseconds.
 * @returns {string}
 */
function clockString(ms) {
	let d = isNaN(ms) ? '--' : Math.floor(ms / 86400000);
	let h = isNaN(ms) ? '--' : Math.floor(ms / 3600000) % 24;
	let m = isNaN(ms) ? '--' : Math.floor(ms / 60000) % 60;
	let s = isNaN(ms) ? '--' : Math.floor(ms / 1000) % 60;
	return ['\n' + d, ' *Days*\n ', h, ' *Hours*\n ', m, ' *Minutes*\n ', s, ' *Seconds* '].map((v) => v.toString().padStart(2, 0)).join('');
}
