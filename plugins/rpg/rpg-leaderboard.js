const LEADERBOARD_IMAGE = 'https://files.cults3d.com/uploaders/21646250/illustration-file/4fcb5125-8c8b-40b1-ae64-62feea6cb2a2/ousamaall.png'

/**
 * Sort users descending by a numeric property.
 *
 * @param {Array<Record<string, any>>} users - User records including `jid`.
 * @param {string} property - Property to sort by.
 * @returns {Array<Record<string, any>>}
 */
function sortUsers(users, property) {
	return users.map((user) => ({ ...user, [property]: user[property] ?? 0 })).sort((a, b) => b[property] - a[property])
}

/**
 * Render one leaderboard section.
 *
 * @param {string} title - Section title.
 * @param {Array<Record<string, any>>} sorted - Sorted user records.
 * @param {string} property - Property displayed for each row.
 * @param {string} suffix - Unit appended after the value.
 * @param {number} len - Number of rows to show.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming message used to locate the sender.
 * @param {import('baileys').WASocket} conn - Active connection.
 * @param {any[]} participants - Group participants.
 * @returns {string}
 */
function renderSection(title, sorted, property, suffix, len, m, conn, participants) {
	const jids = sorted.map((user) => user.jid)
	const rows = sorted
		.slice(0, len)
		.map(
			({ jid, [property]: value }, i) =>
				`${i + 1}. ${participants.some((p) => jid === p.jid) ? `(${conn.getName(jid)}) wa.me/` : '@'}${jid.split`@`[0]} *${property === 'level' ? `Level ${value}` : `${value} ${suffix}`}*`
		)
		.join('\n')
	return `• *${title} Leaderboard Top ${len}* •\nYou: *${jids.indexOf(m.sender) + 1}* of *${jids.length}*\n\n${rows}`
}

/**
 * Handle the `leaderboard` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, args: string[], participants: any[] }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, args, participants }) => {
	const users = Object.entries(global.db.data.users).map(([key, value]) => ({ ...value, jid: key }))
	const sortedExp = sortUsers(users, 'exp')
	const sortedLim = sortUsers(users, 'limit')
	const sortedLevel = sortUsers(users, 'level')
	const sortedMoney = sortUsers(users, 'money')
	const usersExp = sortedExp.map((u) => u.jid)
	const usersLim = sortedLim.map((u) => u.jid)
	const usersLevel = sortedLevel.map((u) => u.jid)
	const usersMoney = sortedMoney.map((u) => u.jid)
	const len = args[0] && args[0].length > 0 ? Math.min(10, Math.max(parseInt(args[0]), 10)) : Math.min(10, sortedExp.length)
	const text = [
		renderSection('XP', sortedExp, 'exp', 'Exp', len, m, conn, participants),
		renderSection('Limit', sortedLim, 'limit', 'Limit', len, m, conn, participants),
		renderSection('Level', sortedLevel, 'level', 'Level', len, m, conn, participants),
		renderSection('Money', sortedMoney, 'money', 'Money', len, m, conn, participants),
	].join('\n\n')
	await conn.sendFile(m.chat, LEADERBOARD_IMAGE, '', text, m, {
		contextInfo: {
			mentionedJid: [...usersExp.slice(0, len), ...usersLim.slice(0, len), ...usersLevel.slice(0, len), ...usersMoney.slice(0, len)].filter((v) => !participants.some((p) => v === p.jid)),
		},
	})
}

handler.help = ['leaderboard']
handler.tags = ['rpg']
handler.command = /^(leaderboard|lb)$/i
handler.group = true
handler.exp = 0

export default handler
