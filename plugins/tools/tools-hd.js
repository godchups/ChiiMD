import axios from 'axios'
import FormData from 'form-data'
import { delay } from 'baileys'

/**
 * Handle the `hd`, `hdr` commands.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming WhatsApp message.
 * @param {{ conn: import('baileys').WASocket, usedPrefix: string, command: string }} context - Plugin context.
 * @returns {Promise<any>}
 */
const handler = async (m, { conn, usedPrefix, command }) => {
	const quoted = m.quoted ? m.quoted : m
	const mime = (quoted.msg || quoted).mimetype
	if (!/image/.test(mime)) throw `Send/Reply Photo With Caption ${usedPrefix + command}`
	const media = await quoted.download()
	const ratio = /^hdr$/i.test(command) ? 4 : 2
	const res = await upscale(media, ratio)
	await conn.sendFile(m.chat, res?.data?.downloadUrls[0], 'hd.png', 'Here is the result', m)
}

handler.help = ['hd', 'hdr']
handler.tags = ['tools']
handler.command = /^(upscale|hd|hdr)$/i
handler.limit = true

export default handler

/**
 * Upload an image to ImgLarger and poll until the upscaled result is ready.
 *
 * @param {Buffer} buffer - Source image bytes.
 * @param {number} [ratio] - Upscale ratio.
 * @returns {Promise<any>}
 */
async function upscale(buffer, ratio = 2) {
	const form = new FormData()
	form.append('myfile', buffer, Date.now() + '.jpg')
	form.append('scaleRadio', ratio)

	const upload = await axios.post('https://get1.imglarger.com/api/UpscalerNew/UploadNew', form, {
		headers: {
			...form.getHeaders(),
			Origin: 'https://imgupscaler.com',
		},
	})

	if (upload.status !== 200) throw new Error('Failed to Upload Image')

	for (let i = 0; i < 20; i++) {
		const check = await axios.post(
			'https://get1.imglarger.com/api/UpscalerNew/CheckStatusNew',
			{
				code: upload.data?.data?.code,
				scaleRadio: ratio,
			},
			{
				headers: {
					'Content-Type': 'application/json',
				},
			}
		)

		const result = check.data
		if (result?.data?.status === 'success') return result

		await delay(5000)
	}

	throw new Error('Upscale Timeout')
}
