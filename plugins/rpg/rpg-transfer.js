/**
 * Handle the `transfer` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `args`, `usedPrefix`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, args, usedPrefix }) => {
	/**
	 * Build the transfer command usage text.
	 * @returns {string}
	 */
	const usage = () =>
		`Example: *${usedPrefix}transfer money 100 @tag*\n\n*List Of Transferable Items:*\n•》Money\n• Savings\n• Potion\n• Trash\n• Diamond\n• Common\n• Uncommon\n• Mythic\n• Legendary\n• String\n🪵 Wood\n• Rock\n• Iron`.trim();
	if (args.length < 3) {
		return conn.reply(m.chat, usage(), m);
	} else
		try {
			let type = (args[0] || '').toLowerCase();
			let count = args[1] && args[1].length > 0 ? Math.min(9999999, Math.max(parseInt(args[1]), 1)) : Math.min(1);
			let who = m.mentionedJid ? m.mentionedJid[0] : args[2].replace(/[@ .+-]/g, '').replace(' ', '') + '@s.whatsapp.net';
			if (!m.mentionedJid || !args[2]) throw 'Tag Someone, Or Type The Number!!';
			switch (type) {
				case 'money':
					if (global.db.data.users[m.sender].money >= count * 1) {
						try {
							global.db.data.users[m.sender].money -= count * 1;
							global.db.data.users[who].money += count * 1;
							conn.reply(m.chat, `Successfully Transferred Money Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].money += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Money Is Not Enough To Transfer ${count}`.trim(), m);
					break;
				case 'savings':
				case 'atm':
					if (global.db.data.users[m.sender].atm >= count * 1) {
						try {
							global.db.data.users[m.sender].atm -= count * 1;
							global.db.data.users[who].atm += count * 1;
							conn.reply(m.chat, `Successfully Transferred Money From The Bank Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].atm += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Not Enough Money In The Bank To Transfer ${count}`.trim(), m);
					break;
				case 'limit':
					if (global.db.data.users[m.sender].limit >= count * 1) {
						try {
							global.db.data.users[m.sender].limit -= count * 1;
							global.db.data.users[who].limit += count * 1;
							conn.reply(m.chat, `Successfully Transferred Limit Amount ${count}`.trim(), m);
						} catch (e) {
							[m.sender].limit += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Limit Is Not Enough To Transfer ${count} Limit`.trim(), m);
					break;
				case 'potion':
					if (global.db.data.users[m.sender].potion >= count * 1) {
						try {
							global.db.data.users[m.sender].potion -= count * 1;
							global.db.data.users[who].potion += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Potion`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].potion += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Potion Is Not Enough`.trim(), m);
					break;
				case 'trash':
					if (global.db.data.users[m.sender].trash >= count * 1) {
						try {
							global.db.data.users[m.sender].trash -= count * 1;
							global.db.data.users[who].trash += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Trash`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].trash += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Trash Is Not Enough`.trim(), m);
					break;
				case 'diamond':
					if (global.db.data.users[m.sender].diamond >= count * 1) {
						try {
							global.db.data.users[m.sender].diamond -= count * 1;
							global.db.data.users[who].diamond += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Diamond`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].diamond += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Diamond Is Not Enough`.trim(), m);
					break;
				case 'common':
					if (global.db.data.users[m.sender].common >= count * 1) {
						try {
							global.db.data.users[m.sender].common -= count * 1;
							global.db.data.users[who].common += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Common Crate`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].common += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Common Crate Is Not Enough`.trim(), m);
					break;
				case 'uncommon':
					if (global.db.data.users[m.sender].uncommon >= count * 1) {
						try {
							global.db.data.users[m.sender].uncommon -= count * 1;
							global.db.data.users[who].uncommon += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Uncommon Crate`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].uncommon += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
							if (DevMode) {
								for (let jid of global.owner.map((v) => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').filter((v) => v != conn.user.jid)) {
									conn.reply(jid, 'Transfer.js error\nNo: *' + m.sender.split`@`[0] + '*\nCommand: *' + m.text + '*\n\n*' + e + '*', m);
								}
							}
						}
					} else conn.reply(m.chat, `Your Uncommon Crate Is Not Enough`.trim(), m);
					break;
				case 'mythic':
					if (global.db.data.users[m.sender].mythic >= count * 1) {
						try {
							global.db.data.users[m.sender].mythic -= count * 1;
							global.db.data.users[who].mythic += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Mythic Crate`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].mythic += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Mythic Crate Is Not Enough`.trim(), m);
					break;
				case 'legendary':
					if (global.db.data.users[m.sender].legendary >= count * 1) {
						try {
							global.db.data.users[m.sender].legendary -= count * 1;
							global.db.data.users[who].legendary += count * 1;
							conn.reply(m.chat, `Successfully Transferred ${count} Legendary Crate`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].legendary += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Legendary Crate Is Not Enough`.trim(), m);
					break;
				case 'string':
					if (global.db.data.users[m.sender].string >= count * 1) {
						try {
							global.db.data.users[m.sender].string -= count * 1;
							global.db.data.users[who].string += count * 1;
							conn.reply(m.chat, `Successfully Transferred String Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].string += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your String Is Not Enough To Transfer String Amount ${count}`.trim(), m);
					break;
				case 'rock':
					if (global.db.data.users[m.sender].rock >= count * 1) {
						try {
							global.db.data.users[m.sender].rock -= count * 1;
							global.db.data.users[who].rock += count * 1;
							conn.reply(m.chat, `Successfully Transferred Rock Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].rock += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Rock Is Not Enough To Transfer Rock Amount ${count}`.trim(), m);
					break;
				case 'wood':
					if (global.db.data.users[m.sender].wood >= count * 1) {
						try {
							global.db.data.users[m.sender].wood -= count * 1;
							global.db.data.users[who].wood += count * 1;
							conn.reply(m.chat, `Successfully Transferred Wood Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].wood += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Wood Is Not Enough To Transfer Wood Amount ${count}`.trim(), m);
					break;
				case 'iron':
					if (global.db.data.users[m.sender].iron >= count * 1) {
						try {
							global.db.data.users[m.sender].iron -= count * 1;
							global.db.data.users[who].iron += count * 1;
							conn.reply(m.chat, `Successfully Transferred Iron Amount ${count}`.trim(), m);
						} catch (e) {
							global.db.data.users[m.sender].iron += count * 1;
							m.reply('Failed To Transfer');
							console.log(e);
						}
					} else conn.reply(m.chat, `Your Iron Is Not Enough To Transfer Iron Amount ${count}`.trim(), m);
					break;
				default:
					return conn.reply(m.chat, usage(), m);
			}
		} catch (e) {
			conn.reply(m.chat, usage(), m);
			console.log(e);
		}
};

handler.help = ['transfer'];
handler.tags = ['rpg'];
handler.command = /^(transfer|tf)$/i;
handler.group = true;

export default handler;
