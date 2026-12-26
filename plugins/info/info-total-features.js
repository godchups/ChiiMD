/**
 * Handle the `totalfeatures` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	let total = Object.values(global.plugins).filter((v) => v.help && v.tags).length;
	conn.adReply(m.chat, `Total Bot Features Currently: ${total}`, './assets/thumbnail.jpg', m, { title: 'Total My Love For You' });
};

handler.help = ['totalfeatures'];
handler.tags = ['info'];
handler.command = ['totalfeatures'];
export default handler;
