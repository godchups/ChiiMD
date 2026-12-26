import { createHash } from 'crypto';

let handler = async function (m) {
	let sn = createHash('md5').update(m.sender).digest('hex');
	m.reply(`*SN:* ${sn}`);
};

handler.help = ['checksn'];
handler.tags = ['xp'];
handler.command = /^(checksn)$/i;
handler.register = true;
export default handler;
