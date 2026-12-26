let handler = async (m) => {
	let total = Object.values(global.plugins).filter((v) => v.help && v.tags).length;
	conn.adReply(m.chat, `Total Bot Features Currently: ${total}`, './media/thumbnail.jpg', m, { title: 'Total My Love For You' });
};

handler.help = ['totalfeatures'];
handler.tags = ['info'];
handler.command = ['totalfeatures'];
export default handler;
