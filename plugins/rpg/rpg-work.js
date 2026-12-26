/**
 * Handle the `work` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	if (new Date() - global.db.data.users[m.sender].lastWork > 86400000) {
		global.db.data.users[m.sender].limit += 10;
		m.reply('_Congratulations, You Received +10 Limit_');
		global.db.data.users[m.sender].lastWork = Date.now();
	} else m.reply('You Have Already Claimed Your Work Wage Today');
};
handler.help = ['work'];
handler.tags = ['rpg'];
handler.command = /^(work)$/i;
handler.group = true;

export default handler;
