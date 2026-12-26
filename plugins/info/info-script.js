/**
 * Handle the `script` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @returns {Promise<any>}
 */
let handler = async (m) => {
	try {
		const raw = await fetch('https://api.github.com/repos/godchups/KyooBot');
		if (!raw.ok) return m.reply('Failed to get repository info');
		const res = await raw.json();

		m.reply(`*Script Information*\n
✨ *Name:* ${res.name}
👤 *Owner:* ${res.owner.login ?? '-'}
⭐ *Stars:* ${res.stargazers_count ?? 0}
🍴 *Forks:* ${res.forks ?? 0}
📅 *Created:* ${toTime(res.created_at)}
♻️ *Last update:* ${toTime(res.updated_at)}
🚀 *Last publish:* ${toTime(res.pushed_at)}
🔗 *Link:* ${res.html_url}
`);
	} catch (err) {
		console.error(err);
		return m.reply('Try again later.');
	}
};

handler.help = ['script'];
handler.tags = ['info'];
handler.command = ['sc', 'script', 'esce'];

export default handler;

/**
 * Format a timestamp as a relative age such as `5 minutes ago`.
 * @param {string | number | Date} time - Timestamp to compare with now.
 * @returns {string}
 */
function toTime(time) {
	const ts = new Date(time).getTime();
	const now = Date.now();
	const diff = Math.floor((now - ts) / 1000);

	const m = Math.floor(diff / 60);
	const h = Math.floor(diff / 3600);
	const d = Math.floor(diff / 86400);
	const mn = Math.floor(diff / 2592000);
	const y = Math.floor(diff / 31536000);

	if (diff < 60) return `${diff} seconds ago`;
	if (m < 60) return `${m} minutes ago`;
	if (h < 24) return `${h} hours ago`;
	if (d < 30) return `${d} days ago`;
	if (mn < 12) return `${mn} months ago`;
	return `${y} years ago`;
}
