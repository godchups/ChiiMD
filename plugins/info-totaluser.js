/**
 * Handle the `totaluser` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	let totalUsers = Object.keys(global.db.data.users).length;
	let registeredUsers = Object.values(global.db.data.users).filter((user) => user.registered == true).length;
	let message = `乂 *U S E R*
    
╭╾• *Current Database ${totalUsers} User*
=
╰╾• *Currently Registered ${registeredUsers} User*`;
	await m.reply(message);
};
handler.help = ['totaluser'];
handler.tags = ['info'];
handler.command = /^(users|(total)?database|totaluser)$/i;

export default handler;
