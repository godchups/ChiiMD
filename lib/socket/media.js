import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { createHash } from 'crypto'
import { downloadContentFromMessage, generateWAMessageFromContent, prepareWAMessageMedia } from 'baileys'
import { fileTypeFromBuffer } from 'file-type'
import sizeOf from 'image-size'
import { LRUCache } from 'lru-cache'
import { toAudio } from '../converter.js'
import { writeExif } from '../exif.js'

const TMP_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../tmp')

/**
 * Create a stable cache key from a buffer or string input.
 *
 * @param {string | Buffer | any} input - Input to hash.
 * @returns {string} SHA-256 hex digest, or `'null'` for nullish input.
 */
export function getMediaKey(input) {
	if (input == null) return 'null'

	const hash = createHash('sha256')
	if (Buffer.isBuffer(input)) hash.update(input)
	else hash.update(String(input))

	return hash.digest('hex')
}

/**
 * Create an LRU cache sized in bytes with a 10 minute TTL.
 *
 * @returns {LRUCache<string, any>}
 */
function createMediaCache() {
	return new LRUCache({
		maxSize: 150 * 1024 * 1024,
		ttl: 1000 * 60 * 10,
		ttlAutopurge: true,
		updateAgeOnGet: true,
		updateAgeOnHas: false,
		allowStale: false,
		sizeCalculation: (value) => (value == null ? 0 : Buffer.isBuffer(value) ? value.length : Buffer.byteLength(typeof value === 'object' ? JSON.stringify(value) || '' : String(value))),
	})
}

/**
 * Resolve a media source into raw bytes.
 *
 * @param {string | Buffer | ArrayBuffer} source - Buffer, ArrayBuffer, data URL, HTTP URL, or local path.
 * @returns {Promise<{ res?: Response, filename?: string, data: Buffer }>}
 */
async function readMediaSource(source) {
	if (Buffer.isBuffer(source)) return { data: source }
	if (source instanceof ArrayBuffer) return { data: Buffer.from(new Uint8Array(source)) }
	if (typeof source !== 'string') return { data: Buffer.alloc(0) }
	if (/^data:.*?\/.*?;base64,/i.test(source)) return { data: Buffer.from(source.split(',')[1], 'base64') }
	if (/^https?:\/\//.test(source)) {
		const res = await fetch(source)
		return { res, data: Buffer.from(await res.arrayBuffer()) }
	}
	if (fs.existsSync(source)) return { filename: source, data: fs.readFileSync(source) }
	return { data: source }
}

/**
 * Create the media-related socket helpers.
 *
 * @param {import('baileys').WASocket} conn - WhatsApp connection being extended.
 * @returns {{ getFile: Function, sendFile: Function, sendSticker: Function, sendMedia: Function, downloadM: Function, adReply: Function }} Media helpers.
 */
export function createMediaMethods(conn) {
	const fileCache = createMediaCache()
	const sentFileCache = createMediaCache()
	const sentStickerCache = createMediaCache()
	const previewCache = createMediaCache()
	const downloadCache = createMediaCache()

	/**
	 * Load a buffer from a Buffer, ArrayBuffer, data URL, HTTP URL, or local path.
	 *
	 * Results are cached by content key and include the detected MIME type and extension.
	 *
	 * @param {string | Buffer | ArrayBuffer} PATH - Media source.
	 * @param {boolean} [saveToFile=false] - Persist remote/in-memory media to the temporary folder.
	 * @returns {Promise<{ res?: any, filename?: string, mime: string, ext: string, data: Buffer, deleteFile: () => Promise<any> }>} Media descriptor with buffer and metadata.
	 */
	async function getFile(PATH, saveToFile = false) {
		const mediaKey = getMediaKey(typeof PATH === 'string' ? PATH : Buffer.isBuffer(PATH) ? PATH : String(PATH))
		const cached = fileCache.get(mediaKey)
		if (cached) {
			if (!saveToFile || cached.filename) return cached
			const filename = path.join(TMP_DIR, `${Date.now()}.${cached.ext}`)
			fs.mkdirSync(TMP_DIR, { recursive: true })
			await fs.promises.writeFile(filename, cached.data)
			cached.filename = filename
			cached.deleteFile = () => filename && fs.promises.unlink(filename)
			return cached
		}

		const { res, filename: sourceFile, data } = await readMediaSource(PATH)
		if (!Buffer.isBuffer(data)) throw new TypeError('Result is not a buffer')

		const type = (await fileTypeFromBuffer(data)) || { mime: 'application/octet-stream', ext: '.bin' }
		let filename = sourceFile
		if (data && saveToFile && !filename) {
			filename = path.join(TMP_DIR, `${Date.now()}.${type.ext}`)
			fs.mkdirSync(TMP_DIR, { recursive: true })
			await fs.promises.writeFile(filename, data)
		}

		const result = {
			res,
			filename,
			...type,
			data,
			deleteFile() {
				return filename && fs.promises.unlink(filename)
			},
		}
		fileCache.set(mediaKey, result)
		return result
	}

	/**
	 * Send media or a file, choosing the WhatsApp message type from the detected MIME type.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string | Buffer} mediaPath - File path, URL, or buffer.
	 * @param {string} [filename=''] - Display file name.
	 * @param {string} [caption=''] - Media caption.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {boolean} [ptt=false] - Send audio as a voice note.
	 * @param {Record<string, any>} [options={}] - Additional send options.
	 * @returns {Promise<any>} The sent message.
	 */
	async function sendFile(jid, mediaPath, filename = '', caption = '', quoted, ptt = false, options = {}) {
		const mediaKey = getMediaKey(mediaPath)
		const cached = sentFileCache.get(mediaKey)
		if (cached) return conn.sendMessage(jid, { forward: cached }, { quoted })

		const type = await getFile(mediaPath, true)
		let { res, data: file, filename: pathFile } = type
		if ((res && res.status !== 200) || file.length <= 65536) {
			try {
				throw {
					json: JSON.parse(file.toString()),
				}
			} catch (e) {
				if (e.json) throw e.json
			}
		}

		const fileSize = fs.statSync(pathFile).size / 1024 / 1024
		if (fileSize >= 100) throw new Error('File size is too big!')

		const opt = quoted ? { quoted } : {}
		const sendOptions = { ...options }
		if (!type) sendOptions.asDocument = true
		let mtype = ''
		let mimetype = sendOptions.mimetype || type.mime
		let convert
		if (/webp/.test(type.mime) || (/image/.test(type.mime) && sendOptions.asSticker)) mtype = 'sticker'
		else if (/image/.test(type.mime) || (/webp/.test(type.mime) && sendOptions.asImage)) mtype = 'image'
		else if (/video/.test(type.mime)) mtype = 'video'
		else if (/audio/.test(type.mime)) {
			convert = await toAudio(file, type.ext)
			file = convert.data
			pathFile = convert.filename
			mtype = 'audio'
			mimetype = sendOptions.mimetype || 'audio/mpeg'
		} else mtype = 'document'
		if (sendOptions.asDocument) mtype = 'document'

		delete sendOptions.asSticker
		delete sendOptions.asLocation
		delete sendOptions.asVideo
		delete sendOptions.asDocument
		delete sendOptions.asImage

		const message = {
			...sendOptions,
			caption,
			ptt,
			[mtype]: { url: pathFile },
			mimetype,
			fileName: filename || pathFile.split('/').pop(),
		}

		let m
		try {
			m = await conn.sendMessage(jid, message, { ...opt, ...sendOptions })
		} catch (e) {
			console.error(e)
			m = null
		} finally {
			if (!m) m = await conn.sendMessage(jid, { ...message, [mtype]: file }, { ...opt, ...sendOptions })
			file = null
		}
		sentFileCache.set(mediaKey, m)
		return m
	}

	/**
	 * Convert media to a WebP sticker and send it.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string | Buffer} mediaPath - Sticker source media.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {{ packname?: string, packpublish?: string }} [options={}] - Sticker EXIF metadata overrides.
	 * @returns {Promise<any>} The sent sticker message.
	 */
	async function sendSticker(jid, mediaPath, quoted, options = {}) {
		const mediaKey = getMediaKey(mediaPath)
		const cached = sentStickerCache.get(mediaKey)
		if (cached) return conn.sendMessage(jid, { forward: cached }, { quoted })

		const { data, mime } = await getFile(mediaPath)
		if (data.length === 0) throw new TypeError('File not found')
		const exif = { packName: options.packname || global.stickpack, packPublish: options.packpublish || global.stickauth }
		const sticker = await writeExif({ mimetype: mime, data }, exif)
		const m = await conn.sendMessage(jid, { sticker }, { quoted })
		sentStickerCache.set(mediaKey, m)
		return m
	}

	/**
	 * Send media using the top-level MIME category as the WhatsApp message type.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string | Buffer} mediaPath - Media source.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {Record<string, any>} [options={}] - Additional send options.
	 * @returns {Promise<any>} The sent message.
	 */
	async function sendMedia(jid, mediaPath, quoted, options = {}) {
		const { mime, data } = await getFile(mediaPath)
		const messageType = mime.split('/')[0]
		const type = messageType.replace('application', 'document') || messageType
		return conn.sendMessage(jid, { [`${type}`]: data, mimetype: mime, ...options }, { quoted })
	}

	/**
	 * Download media content from a message, optionally saving it to a temporary file.
	 *
	 * @param {{ url?: string, directPath?: string, [key: string]: any }} media - Media content descriptor.
	 * @param {string} type - Media type, such as `image` or `video`.
	 * @param {boolean} [saveToFile] - Write the result to a temporary file.
	 * @returns {Promise<string | Buffer>} The saved file path or media buffer; an empty buffer when no media is present.
	 */
	async function downloadM(media, type, saveToFile) {
		if (!media || !(media.url || media.directPath)) return Buffer.alloc(0)
		const mediaKey = getMediaKey(media.url || media.directPath)
		const cached = downloadCache.get(mediaKey)
		if (cached) return cached

		const stream = await downloadContentFromMessage(media, type)
		let buffer = Buffer.from([])
		for await (const chunk of stream) {
			buffer = Buffer.concat([buffer, chunk])
		}
		let filename
		if (saveToFile) ({ filename } = await getFile(buffer, true))
		const result = saveToFile && filename && fs.existsSync(filename) ? filename : buffer
		downloadCache.set(mediaKey, result)
		return result
	}

	/**
	 * Send a link-preview style message with a custom thumbnail.
	 *
	 * @param {string} jid - Destination chat JID.
	 * @param {string} text - Message text.
	 * @param {string | Buffer} mediaPath - Thumbnail image source.
	 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
	 * @param {{ source?: string, title?: string, description?: string }} [options={}] - Preview options.
	 * @returns {Promise<any>} The generated preview message.
	 */
	async function adReply(jid, text, mediaPath, quoted, options = {}) {
		const mediaKey = getMediaKey(mediaPath)
		const url = options.source || global.source || ''
		let cached = previewCache.get(mediaKey)

		if (!cached) {
			const { data } = await getFile(mediaPath)

			const { imageMessage: img } = await prepareWAMessageMedia(
				{ image: data },
				{
					upload: conn.waUploadToServer,
					mediaTypeOverride: 'thumbnail-link',
				}
			)

			const { width, height } = sizeOf(data)

			cached = {
				img,
				width: width || 192,
				height: height || 192,
			}

			previewCache.set(mediaKey, cached)
		}

		const { img, width, height } = cached

		const msg = generateWAMessageFromContent(
			jid,
			{
				extendedTextMessage: {
					text: url + '\n' + text,
					matchedText: url,
					jpegThumbnail: '/AgusXzz',
					title: options.title || global.namebot,
					description: options.description || '',
					previewType: 0,
					thumbnailDirectPath: img.directPath,
					mediaKey: img.mediaKey,
					mediaKeyTimestamp: img.mediaKeyTimestamp,
					thumbnailWidth: width,
					thumbnailHeight: height,
					thumbnailSha256: img.fileSha256,
					thumbnailEncSha256: img.fileEncSha256,
				},
			},
			{ quoted }
		)

		await conn.relayMessage(jid, msg.message, {
			messageId: msg.key.id,
		})
		return msg
	}

	return {
		getFile,
		sendFile,
		sendSticker,
		sendMedia,
		downloadM,
		adReply,
	}
}
