import fs from 'fs';
import path from 'path';
import { resolvePluginName } from '../../lib/plugin-loader.js';

/**
 * Handle the `getplugin` and `gp` commands.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `usedPrefix`, `command`, `text`, `__dirname`).
 * @returns {Promise<any>}
 */
let handler = async (m, { usedPrefix, command, text, __dirname }) => {
	let ar = Object.keys(plugins);
	if (!text) throw `uhm.. where the text?\n\nexample:\n${usedPrefix + command} rpg/rpg-farm`;
	const pluginName = resolvePluginName(text, plugins);
	if (!pluginName) throw `*🗃️ NOT FOUND!*\n==================================\n\n${ar.map((v) => ' ' + v.replace(/\.js$/, '')).join`\n`}`;
	try {
		const content = fs.readFileSync(path.join(__dirname, pluginName), 'utf8');
		m.reply(content);
	} catch (e) {
		m.reply(e.message || String(e));
	}
};
handler.help = ['getplugin'].map((v) => v + ' <text>');
handler.tags = ['owner'];
handler.command = /^(getplugin|gp)$/i;
handler.owner = true;

export default handler;
