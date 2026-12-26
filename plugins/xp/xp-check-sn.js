import { createHash } from 'crypto';

/**
 * Handle the `checksn` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async function (m) {
	let sn = createHash('md5').update(m.sender).digest('hex');
	m.reply(`*SN:* ${sn}`);
};

handler.help = ['checksn'];
handler.tags = ['xp'];
handler.command = /^(checksn)$/i;
handler.register = true;
export default handler;
