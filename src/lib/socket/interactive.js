import { delay, generateWAMessage, generateWAMessageFromContent, prepareWAMessageMedia } from 'baileys'

/**
 * Create the interactive/media-collection socket helpers.
 *
 * @param {import('baileys').WASocket} conn - WhatsApp connection being extended.
 * @returns {{ sendAlbum: Function, sendAlbumMessage: Function, sendButton: Function }} Interactive helpers.
 */
export function createInteractiveMethods(conn) {
	/**
	 * Load image/video sources and send them as a WhatsApp album.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {Array<string | { url: string, caption?: string }>} [medias=[]] - Album items; at least two are required.
	 * @param {Record<string, any>} [options={}] - Album send options.
	 * @returns {Promise<any>} The generated album message.
	 * @throws {Error} When fewer than two media items are supplied.
	 */
	async function sendAlbum(jid, medias = [], options = {}) {
		if (medias.length < 2) throw new Error('Album must contain at least 2 media items.')

		const media = []
		for (const item of medias) {
			const url = typeof item === 'string' ? item : item.url
			const caption = typeof item === 'object' ? item.caption : ''

			let file
			try {
				file = await conn.getFile(url)
			} catch {
				continue
			}

			const { mime, data } = file
			if (!mime || !data) continue

			const type = mime.split('/')[0]
			if (type === 'image') media.push({ image: data, caption })
			else if (type === 'video') media.push({ video: data, caption })
		}

		return conn.sendAlbumMessage(jid, media, options)
	}

	/**
	 * Relay an album container and each media item with an association key.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {Array<Record<string, any>>} medias - Media objects containing `image` or `video` data.
	 * @param {Record<string, any>} [options={}] - Album options; `delay` controls the pause between items.
	 * @returns {Promise<any>} The album message.
	 * @throws {Error} When fewer than two media items are supplied.
	 */
	async function sendAlbumMessage(jid, medias, options = {}) {
		const userJid = conn.user?.id
		if (!Array.isArray(medias) || medias.length < 2) throw new Error('Album must contain at least 2 media items.')

		const delayTime = options.delay || 5000
		const albumOptions = { ...options }
		delete albumOptions.delay

		const album = generateWAMessageFromContent(
			jid,
			{
				albumMessage: {
					expectedImageCount: medias.filter((m) => m.image).length,
					expectedVideoCount: medias.filter((m) => m.video).length,
					...albumOptions,
				},
			},
			{
				userJid,
				...albumOptions,
			}
		)

		await conn.relayMessage(jid, album.message, { messageId: album.key.id })

		for (const media of medias) {
			const content = media.image ? { image: media.image, ...media } : media.video ? { video: media.video, ...media } : null
			if (!content) continue

			const msg = await generateWAMessage(jid, content, {
				userJid,
				upload: (readStream, opts) => conn.waUploadToServer(readStream, opts),
				...albumOptions,
			})

			if (msg) {
				msg.message.messageContextInfo = {
					messageAssociation: {
						associationType: 1,
						parentMessageKey: album.key,
					},
				}
			}

			await conn.relayMessage(jid, msg.message, { messageId: msg.key.id })
			await delay(delayTime)
		}

		return album
	}

	/**
	 * Send an interactive native-flow message with buttons and optional media header.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {Record<string, any>} [content={}] - Title, body, footer, buttons, and optional media field.
	 * @param {Record<string, any>} [options={}] - Message generation options.
	 * @returns {Promise<any>} The generated interactive message.
	 */
	async function sendButton(jid, content = {}, options = {}) {
		let header = {}

		let mime = null
		if (content.image) mime = 'image'
		else if (content.video) mime = 'video'
		else if (content.document) mime = 'document'

		if (mime) {
			const media = await prepareWAMessageMedia({ [mime]: content[mime] }, { upload: conn.waUploadToServer })

			header = {
				hasMediaAttachment: true,
				[`${mime}Message`]: media[`${mime}Message`],
			}
		}

		const msg = generateWAMessageFromContent(
			jid,
			{
				interactiveMessage: {
					header: { title: content.title || '', ...header },
					body: { text: content.body || content.text || content.caption },
					footer: { text: content.footer },
					nativeFlowMessage: {
						buttons: content.buttons || [],
						...content,
					},
					...content,
				},
			},
			options
		)

		await conn.relayMessage(jid, msg.message, {
			messageId: msg.key.id,
			additionalNodes: [
				{
					tag: 'biz',
					attrs: {},
					content: [
						{
							tag: 'interactive',
							attrs: { type: 'native_flow', v: '1' },
							content: [{ tag: 'native_flow', attrs: { v: '9', name: 'mixed' } }],
						},
					],
				},
			],
		})

		return msg
	}

	return { sendAlbum, sendAlbumMessage, sendButton }
}
