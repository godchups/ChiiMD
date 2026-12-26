/**
 * Handle the `igdl` command.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, text: string, usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, text, usedPrefix, command }) => {
	try {
		const input = m.quoted ? m.quoted.text : text
		const regex = /(https?:\/\/(?:www\.)?instagram\.com\/(p|reel)\/[a-zA-Z0-9_-]+\/?)/
		const parseUrl = input.match(regex)?.[0]

		if (!parseUrl) throw '# How to Use\n\n' + '> Enter an Instagram URL to download content\n\n' + '# Usage Example\n' + `> *${usedPrefix + command} https://www.instagram.com/*`

		const res = await igdl(parseUrl)
		if (res.error) throw 'Failed to get content from Instagram~'

		const result = res.info

		if (res.media_type === 'photo') {
			if (result.length > 1) {
				const medias = result.map((v) => ({
					image: {
						url: v.url,
					},
				}))

				await conn.sendAlbumMessage(m.chat, medias, { quoted: m })
			}

			if (result.length === 1) {
				await conn.sendFile(m.chat, result[0].url, '', 'Here you go', m)
			}
		} else {
			await conn.sendFile(m.chat, result[0].url, '', 'Here you go', m)
		}
	} catch (err) {
		console.error('Instagram Error:', err.message)
		m.reply('An error occurred while fetching the IG media~')
	}
}

handler.help = ['igdl']
handler.tags = ['downloader']
handler.command = /^(igdl|instagdramdl)$/i
handler.limit = true

export default handler

/**
 * Resolve Instagram media from a post URL.
 *
 * @param {string} url - Instagram post URL.
 * @returns {Promise<any>}
 */
async function igdl(url) {
	const res = await fetch('https://vdraw.ai/api/v1/instagram/ins-info', {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({
			url,
			type: 'video',
		}),
	})

	if (!res.ok) {
		throw new Error(`HTTP error! Status: ${res.status}`)
	}

	const json = await res.json()
	return json?.data
}
