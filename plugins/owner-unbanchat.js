/**
 * Handle the `unbanchat` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	global.db.data.chats[m.chat].isBanned = false;
	m.reply('Done!');
};
handler.help = ['unbanchat'];
handler.tags = ['owner'];
handler.command = /^(unbanchat|ubnc)$/i;
handler.owner = true;
handler.group = true;

export default handler;
