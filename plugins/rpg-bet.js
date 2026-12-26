let confirm = {};

/**
 * Handle the `bet` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `args`).
 * @returns {Promise<any>}
 */
async function handler(m, { conn, args }) {
	if (m.sender in confirm) throw 'You are still gambling, wait until it finishes!';

	try {
		let user = global.db.data.users[m.sender];
		let amount = args[0] && number(parseInt(args[0])) ? Math.max(parseInt(args[0]), 1) : /all/i.test(args[0]) ? Math.floor(user.money) : 1;

		if (user.money < amount) return m.reply('You do not have enough money!');

		confirm[m.sender] = {
			count: amount,
			timeout: setTimeout(() => {
				m.reply('Time is up! Gambling cancelled.');
				delete confirm[m.sender];
			}, 60_000),
		};

		conn.reply(m.chat, `Are you sure you want to gamble?\n\n*Stake:* ${amount}\nTime: 60 seconds\nReply *Yes* to continue, *No* to cancel.`, m);
	} catch (e) {
		console.error(e);
		if (m.sender in confirm) {
			clearTimeout(confirm[m.sender].timeout);
			delete confirm[m.sender];
		}
		m.reply('An error occurred (cancelled).');
	}
}

/**
 * Complete or cancel a pending RPG bet when the user replies yes or no.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
handler.before = async (m) => {
	if (!(m.sender in confirm)) return;
	if (m.isBaileys) return;

	let session = confirm[m.sender];
	let user = global.db.data.users[m.sender];
	let txt = (m.msg?.selectedDisplayText || m.text || '').trim().toLowerCase();

	if (/^(y|yes)$/i.test(txt)) {
		clearTimeout(session.timeout);

		let stake = session.count;

		let bot = Math.ceil(Math.random() * 91);
		let you = Math.floor(Math.random() * 71);

		let status;
		let text;

		if (you > bot) {
			user.money += stake;
			status = 'Win';
			text = `Received Money Amount *+${stake}*`;
		} else if (you < bot) {
			user.money -= stake;
			status = 'Lose';
			text = `Lost Money Amount *-${stake}*`;
		} else {
			let bonus = Math.floor(stake / 1.5);
			user.money += bonus;
			status = 'Draw';
			text = `Received Money *+${bonus}*`;
		}

		m.reply(
			`
*Bot:*   ${bot}
*You:* ${you}

You *${status}*, You ${text}
            `.trim()
		);

		delete confirm[m.sender];
		return true;
	}

	if (/^(n|no)$/i.test(txt)) {
		clearTimeout(session.timeout);
		delete confirm[m.sender];
		m.reply('Cancelled.');
		return true;
	}

};

handler.help = ['bet'];
handler.tags = ['rpg'];
handler.command = /^(bet)$/i;

export default handler;

/**
 * Check whether a value is a valid number.
 * @param {any} [x] - Value to validate.
 * @returns {boolean}
 */
function number(x = 0) {
	x = parseInt(x);
	return !isNaN(x) && typeof x == 'number';
}
