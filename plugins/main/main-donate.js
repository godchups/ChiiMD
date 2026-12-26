import { delay } from 'baileys';

/**
 * Handle the `donate` command.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {Record<string, any>} context - Plugin context from handler.js (uses: `text`).
 * @returns {Promise<any>}
 */
let handler = async (m, { text }) => {
	const amount = parseInt(text);
	if (!amount) throw 'How much?';
	if (amount < 1000) throw 'Minimum is 1,000.';
	if (amount > 1000000) throw 'Are you serious?';

	if (!global.payment || !global.payment.slug || !global.payment.apikey) throw '`payment.slug` and `payment.apikey` are not filled in yet.';

	const cqris = await createQris(global.payment.slug, global.payment.apikey, amount);
	const expiredAt = new Date(cqris.expired_at);
	expiredAt.setHours(expiredAt.getHours() - 1);
	expiredAt.setMinutes(expiredAt.getMinutes() + (global.payment.expired || 1));
	const expiredTime = expiredAt.toLocaleTimeString('en-US', {
		hour: '2-digit',
		minute: '2-digit',
		hour12: false,
		timeZone: 'Asia/Jakarta',
	});

	const sentQris = await conn.sendMessage(
		m.chat,
		{
			image: { url: `https://quickchart.io/qr?text=${encodeURIComponent(cqris.payment_number)}` },
			caption:
				`💳 *QRIS DONATION ${global.namebot || 'BOT'}*\n\n` +
				`🕓 *Expired:* ${expiredTime} UTC+7\n` +
				`💸 *Admin Fee:* Rp${cqris.fee.toLocaleString('en-US')}\n` +
				`💰 *Total:* Rp${cqris.total_payment.toLocaleString('en-US')}\n` +
				`📦 *Order ID:* #${cqris.order_id}`,
		},
		{ quoted: m }
	);

	let status = '';
	while (status !== 'completed') {
		if (new Date() >= expiredAt) {
			await conn.sendMessage(m.chat, { delete: sentQris.key });
			return m.reply('⚠️ The QRIS has *expired*, please create a new one.');
		}

		const res = await checkStatus(global.payment.slug, global.payment.apikey, cqris.order_id, amount);
		if (res && res.status === 'completed') {
			status = 'completed';
			await conn.sendMessage(m.chat, { delete: sentQris.key });
			m.reply('✅ Payment successful!\nThank you for donating 🙏');
			break;
		}

		await delay(10000);
	}
};

handler.help = ['donate'];
handler.tags = ['main'];
handler.command = /^(donate)$/i;
export default handler;

/**
 * Create a QRIS payment transaction through the Pakasir API.
 * @param {string} project - Pakasir project slug.
 * @param {string} apikey - Pakasir API key.
 * @param {number} amount - Transaction amount.
 * @returns {Promise<any>}
 */
async function createQris(project, apikey, amount) {
	try {
		const orderId = (global.namebot || 'BOT').replace(/\s/g, '_') + '-' + Math.random().toString(36).substring(2, 10).toUpperCase();

		const res = await fetch('https://app.pakasir.com/api/transactioncreate/qris', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				project,
				order_id: orderId,
				amount,
				api_key: apikey,
			}),
		});
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const data = await res.json();

		if (!data?.payment) throw new Error('Failed to create QRIS.');

		return data.payment;
	} catch (e) {
		throw new Error('Failed to create QRIS: ' + e.message);
	}
}

/**
 * Check the Pakasir transaction status for a QRIS order.
 * @param {string} project - Pakasir project slug.
 * @param {string} apikey - Pakasir API key.
 * @param {string} orderId - Pakasir order ID.
 * @param {number} amount - Transaction amount.
 * @returns {Promise<any>}
 */
async function checkStatus(project, apikey, orderId, amount) {
	try {
		const res = await fetch(`https://app.pakasir.com/api/transactiondetail?project=${project}&amount=${amount}&order_id=${orderId}&api_key=${apikey}`);
		if (!res.ok) throw new Error(`HTTP ${res.status}`);

		const data = await res.json();

		return data?.transaction;
	} catch (e) {
		throw new Error('Failed to check QRIS status: ' + e.message);
	}
}
