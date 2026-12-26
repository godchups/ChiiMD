/**
 * Handle the `barn` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `conn`).
 * @returns {Promise<any>}
 */
let handler = async (m, { conn }) => {
	let bull = global.db.data.users[m.sender].bull;
	let tiger = global.db.data.users[m.sender].tiger;
	let elephant = global.db.data.users[m.sender].elephant;
	let goat = global.db.data.users[m.sender].goat;
	let panda = global.db.data.users[m.sender].panda;
	let crocodile = global.db.data.users[m.sender].crocodile;
	let waterBuffalo = global.db.data.users[m.sender].waterBuffalo;
	let cow = global.db.data.users[m.sender].cow;
	let monkey = global.db.data.users[m.sender].monkey;
	let wildBoar = global.db.data.users[m.sender].wildBoar;
	let pig = global.db.data.users[m.sender].pig;
	let chicken = global.db.data.users[m.sender].chicken;

	let list = `List Of Animals In The Barn
    
• Bull: ${bull} Head
• Tiger: ${tiger} Head
• Elephant: ${elephant} Head
• Goat: ${goat} Head
• Panda: ${panda} Head
• Crocodile: ${crocodile} Head
• Water Buffalo: ${waterBuffalo} Head
• Cow: ${cow} Head
• Monkey: ${monkey} Head
• Wild Boar: ${wildBoar} Head
• Pig: ${pig} Head
• Chicken: ${chicken} Head
 
 `.trim();
	conn.reply(m.chat, list, m);
};
handler.help = ['barn'];
handler.tags = ['rpg'];
handler.command = /^(barn)$/i;

export default handler;
