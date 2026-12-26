import fs from 'fs';
import path from 'path';
import syntaxError from 'syntax-error';
import { resolvePluginName } from '../../lib/plugin-loader.js';

/**
 * Handle the `sfp <text>` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`, `usedPrefix`, `command`, `__dirname`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text, usedPrefix, command, __dirname }) => {
	if (!text) throw `uhm.. where is the text?\n\nusage:\n${usedPrefix + command} <text>\n\nexample:\n${usedPrefix + command} rpg/rpg-farm`;

	if (!m.quoted?.text) throw `reply to the message!`;

	let code = m.quoted.text;
	const requested = text.replace(/\\/g, '/').replace(/^plugins\//i, '');
	const pluginName = resolvePluginName(requested, plugins) || (requested.endsWith('.js') ? requested : `${requested}.js`);
	const root = path.resolve(__dirname);
	const filePath = path.resolve(root, pluginName);
	if (filePath === root || !filePath.startsWith(root + path.sep)) throw `invalid plugin path: ${text}`;

	let err = syntaxError(code, pluginName, {
		sourceType: 'module',
		allowAwaitOutsideFunction: true,
	});

	if (err)
		throw `❌ Syntax Error

Message : ${err.message}
Line : ${err.line}
Column : ${err.column}
Annotated : ${err.annotated}`;
	fs.mkdirSync(path.dirname(filePath), { recursive: true });
	fs.writeFileSync(filePath, code);
	m.reply(`✅ saved at plugins/${path.relative(root, filePath).split(path.sep).join('/')}`);
};

handler.help = ['sfp <text>'];
handler.tags = ['owner'];
handler.command = /^sfp$/i;
handler.owner = true;

export default handler;
