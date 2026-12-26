import cp, { exec as _exec } from 'child_process';
import { promisify } from 'util';
let exec = promisify(_exec).bind(cp);
/**
 * Handle the `$` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `command`, `text`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, command, text }) => {
	if (global.conn.user.jid != conn.user.jid) return;
	const { key } = await m.reply('Executing...');
	let o;
	try {
		o = await exec(command.trimStart() + ' ' + text.trimEnd());
	} catch (e) {
		o = e;
	} finally {
		let { stdout, stderr } = o;
		if (stdout.trim()) m.edit(stdout, key);
		if (stderr.trim()) m.reply(stderr);
	}
};
handler.help = ['$'];
handler.tags = ['owner'];
handler.customPrefix = /^[$] /;
handler.command = new RegExp();
handler.owner = true;
export default handler;
