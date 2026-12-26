/**
 * Handle the `dashboard` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
const handler = async (m) => {
	const stats = Object.entries(global.db.data.stats)
		.map(([key, val]) => {
			const name = Array.isArray(global.plugins[key]?.help) ? global.plugins[key].help.join(' , ') : global.plugins[key]?.help || key
			if (/exec/.test(name)) return null
			return { name, ...val }
		})
		.filter(Boolean)
		.sort((a, b) => b.total - a.total)

	const handlers = stats
		.slice(0, 50)
		.map(({ name, total, last, success, lastSuccess }, i) => {
			return `*${i + 1}.* *${name}*\n - *Hits* : ${total}\n - *Success* : ${success}\n - *Last Used* : ${getTime(last)}\n - *Last Success* : ${formatTime(lastSuccess)}`
		})
		.join('\n\n')
	m.reply(handlers)
}

handler.help = ['dashboard']
handler.command = ['dashboard', 'dash']
handler.tags = ['info']

export default handler

/**
 * Format a timestamp as `Month day, year`.
 *
 * @param {number} time - Timestamp in milliseconds.
 * @returns {string}
 */
function formatTime(time) {
	const date = new Date(time)
	const month = getMonthName(date.getMonth())
	const day = date.getDate()
	const year = date.getFullYear()

	return `${month} ${day}, ${year}`
}

/**
 * Return the English month name for a zero-based month index.
 *
 * @param {number} month - Zero-based month index.
 * @returns {string}
 */
function getMonthName(month) {
	const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
	return months[month]
}

/**
 * Format a past timestamp as a relative time such as `5 minutes ago`.
 *
 * @param {number} ms - Timestamp in milliseconds.
 * @returns {string}
 */
function getTime(ms) {
	const now = parseMs(+new Date() - ms)
	if (now.days) return `${now.days} days ago`
	else if (now.hours) return `${now.hours} hours ago`
	else if (now.minutes) return `${now.minutes} minutes ago`
	else return 'a few seconds ago'
}

/**
 * Split a millisecond duration into days, hours, minutes, seconds, and sub-second units.
 *
 * @param {number} ms - Duration in milliseconds.
 * @returns {Record<string, number>}
 */
function parseMs(ms) {
	if (typeof ms !== 'number') throw 'Parameters must be filled with numbers'
	return {
		days: Math.trunc(ms / 86400000),
		hours: Math.trunc(ms / 3600000) % 24,
		minutes: Math.trunc(ms / 60000) % 60,
		seconds: Math.trunc(ms / 1000) % 60,
		milliseconds: Math.trunc(ms) % 1000,
		microseconds: Math.trunc(ms * 1000) % 1000,
		nanoseconds: Math.trunc(ms * 1e6) % 1000,
	}
}
