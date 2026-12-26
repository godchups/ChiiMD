import path from 'path';
import { unlinkSync } from 'fs';
import { resolvePluginName } from '../../lib/plugin-loader.js';

/**
 * Handle the `dfp` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `usedPrefix`, `command`, `__dirname`, `args`).
 * @returns {Promise<any>}
 */
let handler = async (m, { usedPrefix, command, __dirname, args }) => {
	let ar = Object.keys(plugins);
	if (!args[0]) throw `uhm.. where the text?\n\nexample:\n${usedPrefix + command} rpg/rpg-farm`;
	const pluginName = resolvePluginName(args[0], plugins);
	if (!pluginName) throw `*🗃️ NOT FOUND!*\n==================================\n\n${ar.map((v) => ' ' + v.replace(/\.js$/, '')).join`\n`}`;
	const file = path.join(__dirname, pluginName);
	unlinkSync(file);
	conn.reply(m.chat, `Succes deleted "plugins/${pluginName}"`, m);
};
handler.help = ['dfp'];
handler.tags = ['owner'];
handler.command = /^(dfp)$/i;
handler.owner = true;

export default handler;
