let allAmount = 1;
/**
 * Handle the `casino` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`, `args`, `command`, `usedPrefix`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn, args, command, usedPrefix }) => {
	conn.casino = conn.casino ? conn.casino : {};
	if (m.chat in conn.casino) return m.reply('Someone Is Still Playing Casino Here, Wait Until It Finishes!!');
	else conn.casino[m.chat] = true;
	if (args.length < 1) return conn.reply(m.chat, usedPrefix + command + ' <amount>\n' + usedPrefix + command + ' 1000', m);
	try {
		let randomMe = `${Math.floor(Math.random() * 101)}`.trim();
		let randomYou = `${Math.floor(Math.random() * 81)}`.trim();
		let Me = randomMe * 1;
		let You = randomYou * 1;
		let count = args[0];
		count = count ? (/all/i.test(count) ? Math.floor(global.db.data.users[m.sender].exp / allAmount) : parseInt(count)) : args[0] ? parseInt(args[0]) : 1;
		count = Math.max(1, count);
		if (global.db.data.users[m.sender].exp >= count * 1) {
			global.db.data.users[m.sender].exp -= count * 1;
			if (Me > You) {
				let caption = `*C A S I N O*
  
*@${m.sender.split('@')[0]}*
┗┅⭑ ${You} Point
*@${conn.user.jid.split('@')[0]}*
┗┅⭑ ${Me} Point

*Lose*
You Lost ${count} Money`.trim();
				conn.reply(m.chat, caption, m, { mentions: conn.parseMention(caption) });
			} else if (Me < You) {
				let caption = `*C A S I N O*
    
*@${m.sender.split('@')[0]}*
┗┅⭑ ${You} Point
*@${conn.user.jid.split('@')[0]}*
┗┅⭑ ${Me} Point

*Win*
You Received ${count * 2} Money`.trim();
				conn.reply(m.chat, caption, m, { mentions: conn.parseMention(caption) });
			} else {
				let caption = `*C A S I N O*
 
*@${m.sender.split('@')[0]}*
┗┅⭑ ${You} Point
*@${conn.user.jid.split('@')[0]}*
┗┅⭑ ${Me} Point

*Draw*
You Received ${count * 1}`.trim();
				conn.reply(m.chat, caption, m, { mentions: conn.parseMention(caption) });
			}
		} else conn.reply(m.chat, `Your Money Is Not Enough For Casino, Please Use *.claim* First!`.trim(), m);
	} catch (e) {
		console.log(e);
		m.reply('Error!!');
	} finally {
		delete conn.casino[m.chat];
	}
};
handler.help = ['casino'];
handler.tags = ['rpg'];
handler.command = /^(casino|csn)$/i;
handler.group = true;
export default handler;
