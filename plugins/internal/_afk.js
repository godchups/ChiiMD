/**
 * Clear a sender's AFK flag and notify users who mention someone who is AFK.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn?: import('baileys').WASocket }} [context] - Plugin context.
 * @returns {any}
 */
export function before(m, context = {}) {
	const conn = context.conn || this
	const user = global.db.data.users[m.sender]

	if (user?.afk > -1) {
		m.reply(
			`
${conn.getName(m.sender)} stopped being AFK${user.afkReason ? ' after ' + user.afkReason : ''}
For ${(new Date() - user.afk).toTimeString()}
  `.trim()
		)
		user.afk = -1
		user.afkReason = ''
	}

	const jids = [...new Set([...(m.mentionedJid || []), ...(m.quoted ? [m.quoted.sender] : [])])]
	for (const jid of jids) {
		const mentionedUser = global.db.data.users[jid]
		if (!mentionedUser) continue
		const afkTime = mentionedUser.afk
		if (!afkTime || afkTime < 0) continue
		const reason = mentionedUser.afkReason
		m.reply(
			`
${conn.getName(m.sender)} Don't tag them!
They are AFK ${reason ? 'with the reason ' + reason : 'without a reason'}
For ${(new Date() - afkTime).toTimeString()}
  `.trim()
		)
	}
	return true
}
