import { parentPort } from 'worker_threads';

/**
 * Handle the `restart` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	if (!parentPort) throw 'Dont: node main.js\nDo: node index.js';
	if (global.conn.user.jid == conn.user.jid) {
		await m.reply('```R E S T A R T . . .```');
		parentPort.postMessage('restart');
	} else throw '_Wait a second..._';
};

handler.help = ['restart'];
handler.tags = ['owner'];
handler.command = /^(res(tart)?)$/i;
handler.owner = true;

export default handler;
