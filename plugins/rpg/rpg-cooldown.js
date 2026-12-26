/**
 * Handle the `cooldown` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	let user = global.db.data.users[m.sender];

	let { lastHunt, lastSocialAid, lastadventure, lastfishing, lastwar, lastduel, lastmining, lastdungeon, lastclaim, lastweekly, lastmonthly } = user;

	let text = `
*—「 Cooldown 」—*
*Last Hunt :* ${lastHunt > 0 ? '❌' : '✅'}
*Last Fishing :* ${lastfishing > 0 ? '❌' : '✅'}
*Last Adventure :* ${lastadventure > 0 ? '❌' : '✅'}
*Last Duel :* ${lastduel > 0 ? '❌' : '✅'}
*Last War :* ${lastwar > 0 ? '❌' : '✅'}
*Last Dungeon :* ${lastdungeon > 0 ? '❌' : '✅'}
*Last Mining :* ${lastmining > 0 ? '❌' : '✅'}
*Last Social Aid :* ${lastSocialAid > 0 ? '❌' : '✅'}
*Last Claim :* ${lastclaim > 0 ? '❌' : '✅'}
*Last Weekly :* ${lastweekly > 0 ? '❌' : '✅'}
*Last Monthly :* ${lastmonthly > 0 ? '❌' : '✅'}
`.trim();

	conn.reply(m.chat, text, m);
};

handler.help = ['cooldown'];
handler.tags = ['rpg'];
handler.command = /^(cd|cooldown)$/i;
handler.group = true;
export default handler;
