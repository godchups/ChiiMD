/**
 * Handle the `deepseek` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string, usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text, usedPrefix, command }) => {
	const input = m.quoted ? m.quoted.text : text
	if (!input) throw `Enter a question or command!\n\nExample:\n${usedPrefix + command} what is AI`

	if (!conn.deepseek) conn.deepseek = {}
	if (!conn.deepseek[m.sender]) conn.deepseek[m.sender] = []
	conn.deepseek[m.sender].push({ role: 'user', content: input })

	try {
		const res = await deepinfra('deepseek-ai/DeepSeek-V3.2', conn.deepseek[m.sender])
		conn.deepseek[m.sender].push({ role: 'assistant', content: res })
		m.reply(res)
	} catch (err) {
		m.reply('An error occurred')
		console.error(err)
	}
}

handler.help = ['deepseek']
handler.tags = ['ai']
handler.command = /^(deepseek|depseek|deepsek|dipsek)$/i
handler.register = true
handler.limit = true

export default handler

/**
 * Send a chat history to DeepInfra and return the model reply.
 *
 * @param {string} model - DeepInfra model identifier.
 * @param {Array<Record<string, any>>} history - Conversation history to send.
 * @returns {Promise<string>}
 */
export async function deepinfra(model, history) {
	try {
		const res = await fetch('https://api.deepinfra.com/v1/openai/chat/completions', {
			method: 'POST',
			headers: {
				'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36',
				'Content-Type': 'application/json',
			},
			body: JSON.stringify({
				model,
				messages: history,
			}),
		})
		if (!res.ok) throw new Error(`HTTP Error ${res.status}`)
		const data = await res.json()

		const texts = []
		for (const out of data?.choices || []) {
			if (out.message?.content) texts.push(out.message.content)
		}

		return texts.join('\n')
	} catch (e) {
		throw new Error('Error' + e?.message)
	}
}
