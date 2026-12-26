import { createHash } from 'crypto';
/**
 * Handle the `unregister <SN|SERIAL NUMBER>` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `args`).
 * @returns {Promise<any>}
 */
let handler = async function (m, { args }) {
	if (!args[0]) throw 'Serial Number is empty';
	let user = global.db.data.users[m.sender];
	let sn = createHash('md5').update(m.sender).digest('hex');
	if (args[0] !== sn) throw 'Invalid Serial Number';
	user.registered = false;
	m.reply('```Success Unreg !```');
};
handler.help = ['unregister <SN|SERIAL NUMBER>'];
handler.tags = ['xp'];
handler.command = /^unreg(ister)?$/i;
handler.register = true;

export default handler;
