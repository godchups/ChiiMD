import { createHash } from 'crypto'

const Reg = /\|?(.*)([.|] *?)([0-9]*)$/i

/**
 * Handle the `register <name>.<age>` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string, usedPrefix: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async function (m, { conn, text, usedPrefix }) {
	const user = global.db.data.users[m.sender]
	const pp = await conn.profilePictureUrl(m.sender, 'image', 'buffer')
	if (user.registered === true) throw `You Have Already Registered In The Database, Do You Want To Re-Register? *${usedPrefix}unreg*`
	if (!Reg.test(text)) throw `Enter your Name.Age\nExample: ${usedPrefix}register Vlyyyn.17`
	const [, name, , ageInput] = text.match(Reg)
	if (!name) throw 'Name Cannot Be Empty'
	if (!ageInput) throw 'Age Cannot Be Empty'
	const age = parseInt(ageInput)
	if (age > 50) throw 'Too old, damn'
	if (age < 12) throw 'Middle schoolers are not allowed to enter'
	user.name = name.trim()
	user.age = age
	user.regTime = Date.now()
	user.registered = true
	user.axe = 1
	user.axedurability = 30
	user.pickaxe = 1
	user.pickaxedurability = 40
	const sn = createHash('md5').update(m.sender).digest('hex')
	const cap = `
─── USER INFO ───
• Name: ${name}
• Age: ${age} Years
• Status: Success
• Serial: ${sn}

── STARTER PACK ──
• Axe: 1 ( 30 Durability )
• Pickaxe: 1 ( 40 Durability )
`
	conn.adReply(m.chat, cap, pp, m, {
		title: 'Registration Successful',
		body: 'You Are User Number ' + Object.values(global.db.data.users).filter((v) => v.registered == true).length,
	})
}

handler.help = ['register <name>.<age>']
handler.tags = ['xp']
handler.command = /^(register|verify|reg)$/i

export default handler
