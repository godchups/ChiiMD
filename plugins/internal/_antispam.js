/**
 * Ban users temporarily when they send messages too quickly.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ isAdmin?: boolean, isOwner?: boolean, isBotAdmin?: boolean, conn?: import('baileys').WASocket }} [context] - Plugin context.
 * @returns {Promise<any>}
 */
export async function before(m, context = {}) {
	const { isAdmin, isOwner, isBotAdmin } = context
	const conn = context.conn || this
	const user = global.db.data.users[m.sender]
	const chat = global.db.data.chats[m.chat]

	if (!user || !chat) return
	if (m.isBaileys || m.mtype === 'protocolMessage' || m.mtype === 'pollUpdateMessage' || m.mtype === 'reactionMessage') return
	if (!m.msg || !m.message || m.key.remoteJid !== m.chat || user.banned || chat.isBanned) return

	conn.spam = conn.spam || {}
	conn.spam[m.sender] = conn.spam[m.sender] || { count: 0, lastspam: 0 }
	const now = m.messageTimestamp?.low || m.messageTimestamp
	const timeDifference = now - conn.spam[m.sender].lastspam

	if (timeDifference < 10) {
		conn.spam[m.sender].count++
		if (conn.spam[m.sender].count >= 5 && !isOwner && !isAdmin && !isBotAdmin) {
			user.banned = true
			conn.spam[m.sender].lastspam = now

			setTimeout(() => {
				user.banned = false
				conn.spam[m.sender].count = 0
				conn.sendMessage(m.chat, { react: { text: '✅', key: m.key } })
			}, 10000)

			return m.reply('⚠️ You have been banned, wait 10 seconds..')
		}
	} else {
		conn.spam[m.sender].count = 0
	}

	conn.spam[m.sender].lastspam = now
}
