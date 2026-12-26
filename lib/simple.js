import path from 'path';
import fs from 'fs';
import util from 'util';
import { fileURLToPath } from 'url';
import { createHash } from 'crypto';
import chalk from 'chalk';
import PhoneNumber from 'awesome-phonenumber';
import { fileTypeFromBuffer } from 'file-type';
import sizeOf from 'image-size';
import NodeCache from '@cacheable/node-cache';
import { LRUCache } from 'lru-cache';

import store from './store.js';
import { toAudio } from './converter.js';
import { debugLog, isDebugEnabled } from './debug.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));

import MakeWASocket, {
	proto,
	delay,
	downloadContentFromMessage,
	jidDecode,
	areJidsSameUser,
	generateForwardMessageContent,
	generateWAMessageFromContent,
	generateWAMessage,
	getBinaryNodeChild,
	WAMessageStubType,
	extractMessageContent,
	prepareWAMessageMedia,
} from 'baileys';

/**
 * Create a Baileys socket and attach the bot's compatibility helpers.
 *
 * @param {import('baileys').UserFacingSocketConfig} connectionOptions - Options passed to Baileys.
 * @param {{ chats?: Record<string, any> }} [options={}] - Initial socket options, including cached chats.
 * @returns {import('baileys').WASocket} The extended WhatsApp socket.
 */
export function makeWASocket(connectionOptions, options = {}) {
	/** @type {import('baileys').WASocket} */
	let conn = MakeWASocket(connectionOptions);

	const mediaCache = new LRUCache({
		maxSize: 150 * 1024 * 1024,
		ttl: 1000 * 60 * 10,
		ttlAutopurge: true,
		updateAgeOnGet: true,
		updateAgeOnHas: false,
		allowStale: false,
		sizeCalculation: (value) => (value == null ? 0 : Buffer.isBuffer(value) ? value.length : Buffer.byteLength(typeof value === 'object' ? JSON.stringify(value) || '' : String(value))),
	});

	conn.isLid = new NodeCache({
		stdTTL: 60 * 60,
	});

	const OrigMsg = conn.sendMessage.bind(conn);
	let sock = Object.defineProperties(conn, {
		chats: {
			value: { ...(options.chats || {}) },
			writable: true,
		},
		sendMessage: {
			/**
			 * Send a message with the bot's music annotation and automatic mention parsing.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {Record<string, any>} content - Message content to send.
			 * @param {Record<string, any>} [options={}] - Baileys send options.
			 * @returns {Promise<any>} The sent message result.
			 */
			value(jid, content, options = {}) {
				debugLog('sendMessage', { jid, content, options });
				return OrigMsg(
					jid,
					{
						...content,
						streamingSidecar: 'Omw4hLediba3yg==',
						annotations: [
							{
								embeddedContent: {
									embeddedMusic: {
										musicContentMediaId: 12,
										songId: 11,
										author: global.author,
										title: global.namebot,
										artistAttribution: 'https://github.com/godchups/KyooBot',
									},
								},
								embeddedAction: true,
							},
						],
						mentions: content.mentions || conn.parseMention(content?.text || content?.caption || ''),
					},
					{
						...options,
						useCachedGroupMetadata: options.useCachedGroupMetadata || true,
					}
				);
			},
		},
		decodeJid: {
			/**
			 * Normalize a JID by decoding its device suffix when present.
			 *
			 * @param {string} jid - JID to decode.
			 * @returns {string | null} The normalized JID, or `null` for an empty value.
			 */
			value(jid) {
				if (!jid || typeof jid !== 'string') return (!nullish(jid) && jid) || null;
				return jid.decodeJid();
			},
		},
		profilePictureUrl: {
			/**
			 * Fetch a profile picture URL or buffer, falling back to a default image.
			 *
			 * @param {string} jid - User or group JID.
			 * @param {string} [type='image'] - Picture type accepted by Baileys.
			 * @param {'url' | 'buffer' | string} [query='url'] - Requested result format.
			 * @returns {Promise<string | Buffer | undefined>} The picture URL, buffer, or fallback asset.
			 */
			async value(jid, type = 'image', query = 'url') {
				try {
					const result = await conn.query(
						{
							tag: 'iq',
							attrs: {
								target: jid,
								to: 's.whatsapp.net',
								type: 'get',
								xmlns: 'w:profile:picture',
							},
							content: [{ tag: 'picture', attrs: { type, query } }],
						},
						15000
					);
					const child = getBinaryNodeChild(result, 'picture');
					return child?.content || child?.attrs?.url;
				} catch {
					return query == 'buffer' ? fs.readFileSync(path.resolve(__dirname, '../assets/avatar_contact.png')) : 'https://telegra.ph/file/24fa902ead26340f3df2c.png';
				}
			},
		},
		getJid: {
			/**
			 * Resolve a `@lid` JID to its phone-number JID using chat metadata, with an hourly cache.
			 *
			 * @param {string} sender - JID to resolve.
			 * @returns {string | null} The resolved JID, or the input when no mapping is known.
			 */
			value(sender) {
				sender = conn.decodeJid(sender);
				if (!sender?.endsWith('@lid')) return sender;

				const cached = conn.isLid.get(sender);
				if (cached) return cached;

				for (const chat of Object.values(conn.chats)) {
					const user = chat?.metadata?.participants?.find((p) => p.lid === sender || p.id === sender);

					if (user) {
						const jid = user.phoneNumber || user.jid || user.id;
						conn.isLid.set(sender, jid);
						return jid;
					}
				}

				return sender;
			},
		},
		logger: {
			/**
			 * Create a colored console logger with timestamped log levels.
			 *
			 * @returns {{ info: (...args: any[]) => void, error: (...args: any[]) => void, warn: (...args: any[]) => void, trace: (...args: any[]) => void, debug: (...args: any[]) => void }} Logger methods.
			 */
			get() {
				let dates = new Date().toLocaleString('en-US', { timeZone: 'Asia/Jakarta' });
				return {
					info(...args) {
						console.log(chalk.bold.bgRgb(51, 204, 51)('INFO '), `[${chalk.rgb(255, 255, 255)(dates)}]:`, chalk.cyan(util.format(...args)));
					},
					error(...args) {
						console.log(chalk.bold.bgRgb(247, 38, 33)('ERROR '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.rgb(255, 38, 0)(util.format(...args)));
					},
					warn(...args) {
						console.log(chalk.bold.bgRgb(255, 153, 0)('WARNING '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.redBright(util.format(...args)));
					},
					trace(...args) {
						console.log(chalk.grey('TRACE '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.white(util.format(...args)));
					},
					debug(...args) {
						if (!isDebugEnabled()) return;
						console.log(chalk.bold.bgRgb(66, 167, 245)('DEBUG '), `[${chalk.rgb(255, 255, 255)(new Date().toUTCString())}]:`, chalk.white(util.format(...args)));
					},
				};
			},
			enumerable: true,
		},
		getFile: {
			/**
			 * Load a buffer from a Buffer, ArrayBuffer, data URL, HTTP URL, or local path.
			 *
			 * Results are cached by content key and include the detected MIME type and extension.
			 *
			 * @param {string | Buffer | ArrayBuffer} PATH - Media source.
			 * @param {boolean} [saveToFile=false] - Persist remote/in-memory media to the temporary folder.
			 * @returns {Promise<{ res?: any, filename?: string, mime: string, ext: string, data: Buffer, deleteFile: () => Promise<any> }>} Media descriptor with buffer and metadata.
			 */
			async value(PATH, saveToFile = false) {
				const mediaKey = getKey(typeof PATH === 'string' ? PATH : Buffer.isBuffer(PATH) ? PATH : String(PATH));
				const cached = mediaCache.get(mediaKey);
				if (cached) return cached;
				let res, filename;

				const data = Buffer.isBuffer(PATH)
					? PATH
					: PATH instanceof ArrayBuffer
						? PATH.toBuffer()
						: /^data:.*?\/.*?;base64,/i.test(PATH)
							? Buffer.from(PATH.split`,`[1], 'base64')
							: /^https?:\/\//.test(PATH)
								? (res = Buffer.from(await (await fetch(PATH)).arrayBuffer()))
								: fs.existsSync(PATH)
									? ((filename = PATH), fs.readFileSync(PATH))
									: typeof PATH === 'string'
										? PATH
										: Buffer.alloc(0);
				if (!Buffer.isBuffer(data)) throw new TypeError('Result is not a buffer');
				const type = (await fileTypeFromBuffer(data)) || { mime: 'application/octet-stream', ext: '.bin' };
				if (data && saveToFile && !filename) ((filename = path.join(__dirname, '../tmp/' + new Date() * 1 + '.' + type.ext)), await fs.promises.writeFile(filename, data));
				const result = {
					res,
					filename,
					...type,
					data,
					deleteFile() {
						return filename && fs.promises.unlink(filename);
					},
				};
				mediaCache.set(mediaKey, result);
				return result;
			},
			enumerable: true,
		},
		sendFile: {
			/**
			 * Send media or a file, choosing the WhatsApp message type from the detected MIME type.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string | Buffer} path - File path, URL, or buffer.
			 * @param {string} [filename=''] - Display file name.
			 * @param {string} [caption=''] - Media caption.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {boolean} [ptt=false] - Send audio as a voice note.
			 * @param {Record<string, any>} [options={}] - Additional send options.
			 * @returns {Promise<any>} The sent message.
			 */
			async value(jid, path, filename = '', caption = '', quoted, ptt = false, options = {}) {
				const mediaKey = getKey(path);
				const cached = mediaCache.get(mediaKey);
				if (cached) return conn.sendMessage(jid, { forward: cached }, { quoted });

				let type = await conn.getFile(path, true);
				let { res, data: file, filename: pathFile } = type;
				if ((res && res.status !== 200) || file.length <= 65536) {
					try {
						throw {
							json: JSON.parse(file.toString()),
						};
					} catch (e) {
						if (e.json) throw e.json;
					}
				}
				const fileSize = fs.statSync(pathFile).size / 1024 / 1024;
				if (fileSize >= 100) throw new Error('File size is too big!');
				let opt = {};
				if (quoted) opt.quoted = quoted;
				if (!type) options.asDocument = true;
				let mtype = '',
					mimetype = options.mimetype || type.mime,
					convert;
				if (/webp/.test(type.mime) || (/image/.test(type.mime) && options.asSticker)) mtype = 'sticker';
				else if (/image/.test(type.mime) || (/webp/.test(type.mime) && options.asImage)) mtype = 'image';
				else if (/video/.test(type.mime)) mtype = 'video';
				else if (/audio/.test(type.mime))
					((convert = await toAudio(file, type.ext)), (file = convert.data), (pathFile = convert.filename), (mtype = 'audio'), (mimetype = options.mimetype || 'audio/mpeg'));
				else mtype = 'document';
				if (options.asDocument) mtype = 'document';

				delete options.asSticker;
				delete options.asLocation;
				delete options.asVideo;
				delete options.asDocument;
				delete options.asImage;

				let message = {
					...options,
					caption,
					ptt,
					[mtype]: { url: pathFile },
					mimetype,
					fileName: filename || pathFile.split('/').pop(),
				};
				let m;
				try {
					m = await conn.sendMessage(jid, message, { ...opt, ...options });
				} catch (e) {
					console.error(e);
					m = null;
				} finally {
					if (!m) m = await conn.sendMessage(jid, { ...message, [mtype]: file }, { ...opt, ...options });
					file = null;
				}
				mediaCache.set(mediaKey, m);
				return m;
			},
			enumerable: true,
		},
		sendSticker: {
			/**
			 * Convert media to a WebP sticker and send it.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string | Buffer} path - Sticker source media.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {{ packname?: string, packpublish?: string }} [options={}] - Sticker EXIF metadata overrides.
			 * @returns {Promise<any>} The sent sticker message.
			 */
			async value(jid, path, quoted, options = {}) {
				const mediaKey = getKey(path);
				const cached = mediaCache.get(mediaKey);
				if (cached) return conn.sendMessage(jid, { forward: cached }, { quoted });
				const { data, mime } = await conn.getFile(path);
				if (data.length === 0) throw new TypeError('File not found');
				const exif = { packName: options.packname || global.stickpack, packPublish: options.packpublish || global.stickauth };
				const sticker = await (await import('./exif.js')).writeExif({ mimetype: mime, data }, exif);
				const m = await conn.sendMessage(jid, { sticker }, { quoted });
				mediaCache.set(mediaKey, m);
				return m;
			},
		},
		sendMedia: {
			/**
			 * Send media using the top-level MIME category as the WhatsApp message type.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string | Buffer} path - Media source.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {Record<string, any>} [options={}] - Additional send options.
			 * @returns {Promise<any>} The sent message.
			 */
			async value(jid, path, quoted, options = {}) {
				let { mime, data } = await conn.getFile(path);
				let messageType = mime.split('/')[0];
				let pase = messageType.replace('application', 'document') || messageType;
				return conn.sendMessage(jid, { [`${pase}`]: data, mimetype: mime, ...options }, { quoted });
			},
		},
		sendAlbum: {
			/**
			 * Load image/video sources and send them as a WhatsApp album.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {Array<string | { url: string, caption?: string }>} [medias=[]] - Album items; at least two are required.
			 * @param {Record<string, any>} [options={}] - Album send options.
			 * @returns {Promise<any>} The generated album message.
			 * @throws {Error} When fewer than two media items are supplied.
			 */
			async value(jid, medias = [], options = {}) {
				if (medias.length < 2) throw new Error('Album must contain at least 2 media items.');

				const media = [];

				for (const item of medias) {
					const url = typeof item === 'string' ? item : item.url;
					const caption = typeof item === 'object' ? item.caption : '';

					let file;
					try {
						file = await conn.getFile(url);
					} catch {
						continue;
					}

					const mime = file.mime;
					const data = file.data;
					if (!mime || !data) continue;

					const type = mime.split('/')[0];

					if (type === 'image') {
						media.push({
							image: data,
							caption,
						});
					} else if (type === 'video') {
						media.push({
							video: data,
							caption,
						});
					} else {
						continue;
					}
				}

				return conn.sendAlbumMessage(jid, media, options);
			},
		},
		sendAlbumMessage: {
			/**
			 * Relay an album container and each media item with an association key.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {Array<Record<string, any>>} medias - Media objects containing `image` or `video` data.
			 * @param {Record<string, any>} [options={}] - Album options; `delay` controls the pause between items.
			 * @returns {Promise<any>} The album message.
			 * @throws {Error} When fewer than two media items are supplied.
			 */
			async value(jid, medias, options = {}) {
				const userJid = conn.user?.id;
				if (!Array.isArray(medias) || medias.length < 2) throw new Error('Album must contain at least 2 media items.');

				const delayTime = options.delay || 5000;
				delete options.delay;

				const album = generateWAMessageFromContent(
					jid,
					{
						albumMessage: {
							expectedImageCount: medias.filter((m) => m.image).length,
							expectedVideoCount: medias.filter((m) => m.video).length,
							...options,
						},
					},
					{
						userJid,
						...options,
					}
				);

				await conn.relayMessage(jid, album.message, { messageId: album.key.id });

				for (const media of medias) {
					const content = media.image ? { image: media.image, ...media } : media.video ? { video: media.video, ...media } : null;

					if (!content) continue;

					const msg = await generateWAMessage(jid, content, {
						userJid,
						upload: (readStream, opts) => conn.waUploadToServer(readStream, opts),
						...options,
					});

					if (msg) {
						msg.message.messageContextInfo = {
							messageAssociation: {
								associationType: 1,
								parentMessageKey: album.key,
							},
						};
					}

					await conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
					await delay(delayTime);
				}

				return album;
			},
		},
		sendButton: {
			/**
			 * Send an interactive native-flow message with buttons and optional media header.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {Record<string, any>} [content={}] - Title, body, footer, buttons, and optional media field.
			 * @param {Record<string, any>} [options={}] - Message generation options.
			 * @returns {Promise<any>} The generated interactive message.
			 */
			async value(jid, content = {}, options = {}) {
				let header = {};

				let mime = null;
				if (content.image) mime = 'image';
				else if (content.video) mime = 'video';
				else if (content.document) mime = 'document';

				if (mime) {
					const media = await prepareWAMessageMedia({ [mime]: content[mime] }, { upload: conn.waUploadToServer });

					header = {
						hasMediaAttachment: true,
						[`${mime}Message`]: media[`${mime}Message`],
					};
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
				);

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
				});

				return msg;
			},
		},
		sendContact: {
			/**
			 * Send one or more contact cards as vCards.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string[][] | string[]} data - One `[number, name]` pair or an array of pairs.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {Record<string, any>} [options] - Additional send options.
			 * @returns {Promise<any>} The sent contact message.
			 */
			async value(jid, data, quoted, options) {
				if (!Array.isArray(data[0]) && typeof data[0] === 'string') data = [data];
				let contacts = [];
				for (let [number, name] of data) {
					number = number.replace(/[^0-9]/g, '');
					let njid = number + '@s.whatsapp.net';
					let biz = (await conn.getBusinessProfile(njid).catch((_) => null)) || {};
					let vcard = `
BEGIN:VCARD
VERSION:3.0
N:;${name.replace(/\n/g, '\\n')};;;
FN:${name.replace(/\n/g, '\\n')}
TEL;type=CELL;type=VOICE;waid=${number}:${PhoneNumber('+' + number).getNumber('international')}${
						biz.description
							? `
X-WA-BIZ-NAME:${(conn.chats[njid]?.vname || conn.getName(njid) || name).replace(/\n/, '\\n')}
X-WA-BIZ-DESCRIPTION:${biz.description.replace(/\n/g, '\\n')}
`.trim()
							: ''
					}
END:VCARD
        `.trim();
					contacts.push({ vcard, displayName: name });
				}
				return conn.sendMessage(
					jid,
					{
						...options,
						contacts: {
							...options,
							displayName: (contacts.length >= 2 ? `${contacts.length} contacts` : contacts[0].displayName) || null,
							contacts,
						},
					},
					{
						quoted,
						...options,
					}
				);
			},
			enumerable: true,
		},
		reply: {
			/**
			 * Reply with text or send a buffer as a file.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string | Buffer} [text=''] - Reply text or file buffer.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {Record<string, any>} [options] - Additional send options.
			 * @returns {Promise<any>} The sent message.
			 */
			value(jid, text = '', quoted, options) {
				return Buffer.isBuffer(text)
					? conn.sendFile(jid, text, 'file', '', quoted, false, options)
					: conn.sendMessage(
							jid,
							{
								text,
								...options,
							},
							{
								quoted,
								...options,
							}
						);
			},
		},
		adReply: {
			/**
			 * Send a link-preview style message with a custom thumbnail.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {string} text - Message text.
			 * @param {string | Buffer} path - Thumbnail image source.
			 * @param {import('baileys').proto.IWebMessageInfo} [quoted] - Message to quote.
			 * @param {{ source?: string, title?: string, description?: string }} [options={}] - Preview options.
			 * @returns {Promise<any>} The generated preview message.
			 */
			async value(jid, text, path, quoted, options = {}) {
				const mediaKey = getKey(path);
				const url = options.source || global.source || '';
				let cached = mediaCache.get(mediaKey);

				if (!cached) {
					const { data } = await conn.getFile(path);

					const { imageMessage: img } = await prepareWAMessageMedia(
						{ image: data },
						{
							upload: conn.waUploadToServer,
							mediaTypeOverride: 'thumbnail-link',
						}
					);

					const { width, height } = sizeOf(data);

					cached = {
						img,
						width: width || 192,
						height: height || 192,
					};

					mediaCache.set(mediaKey, cached);
				}

				const { img, width, height } = cached;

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
				);

				await conn.relayMessage(jid, msg.message, {
					messageId: msg.key.id,
				});
				return msg;
			},
		},
		cMod: {
			/**
			 * Clone a message with modified destination, text, sender, and mentions.
			 *
			 * @param {string} jid - New destination chat JID.
			 * @param {import('baileys').proto.IWebMessageInfo} message - Source message with a `toJSON` method.
			 * @param {string} [text=''] - Replacement text or caption.
			 * @param {string} [sender=conn.user.jid] - New sender JID.
			 * @param {{ mentions?: string | string[], [key: string]: any }} [options={}] - Message overrides.
			 * @returns {import('baileys').proto.WebMessageInfo} The modified message.
			 */
			value(jid, message, text = '', sender = conn.user.jid, options = {}) {
				if (options.mentions && !Array.isArray(options.mentions)) options.mentions = [options.mentions];
				let copy = message.toJSON();
				delete copy.message.messageContextInfo;
				delete copy.message.senderKeyDistributionMessage;
				let mtype = Object.keys(copy.message)[0];
				let msg = copy.message;
				let content = msg[mtype];
				if (typeof content === 'string') msg[mtype] = text || content;
				else if (content.caption) content.caption = text || content.caption;
				else if (content.text) content.text = text || content.text;
				if (typeof content !== 'string') {
					msg[mtype] = { ...content, ...options };
					msg[mtype].contextInfo = { ...(content.contextInfo || {}), mentionedJid: options.mentions || content.contextInfo?.mentionedJid || [] };
				}
				if (copy.participant) sender = copy.participant = sender || copy.participant;
				else if (copy.key.participant) sender = copy.key.participant = sender || copy.key.participant;
				if (copy.key.remoteJid.includes('@s.whatsapp.net')) sender = sender || copy.key.remoteJid;
				else if (copy.key.remoteJid.includes('@broadcast')) sender = sender || copy.key.remoteJid;
				copy.key.remoteJid = jid;
				copy.key.fromMe = areJidsSameUser(sender, conn.user.id) || false;
				return proto.WebMessageInfo.create(copy);
			},
			enumerable: true,
		},
		copyNForward: {
			/**
			 * Forward a message to a chat, optionally unwrapping view-once media.
			 *
			 * @param {string} jid - Destination chat JID.
			 * @param {import('baileys').proto.IWebMessageInfo} message - Message to forward.
			 * @param {boolean | number} [forwardingScore=true] - Forwarding flag or extra score.
			 * @param {{ readViewOnce?: boolean, [key: string]: any }} [options={}] - Forwarding options.
			 * @returns {Promise<any>} The forwarded message.
			 */
			async value(jid, message, forwardingScore = true, options = {}) {
				let vtype;
				if (options.readViewOnce && message.message.viewOnceMessage?.message) {
					vtype = Object.keys(message.message.viewOnceMessage.message)[0];
					delete message.message.viewOnceMessage.message[vtype].viewOnce;
					message.message = proto.Message.create(JSON.parse(JSON.stringify(message.message.viewOnceMessage.message)));
					message.message[vtype].contextInfo = message.message.viewOnceMessage.contextInfo;
				}
				let mtype = Object.keys(message.message)[0];
				let m = generateForwardMessageContent(message, !!forwardingScore);
				let ctype = Object.keys(m)[0];
				if (forwardingScore && typeof forwardingScore === 'number' && forwardingScore > 1) m[ctype].contextInfo.forwardingScore += forwardingScore;
				m[ctype].contextInfo = { ...(message.message[mtype].contextInfo || {}), ...(m[ctype].contextInfo || {}) };
				m = generateWAMessageFromContent(jid, m, { ...options, userJid: conn.user.jid });
				await conn.relayMessage(jid, m.message, {
					messageId: m.key.id,
					additionalAttributes: { ...options },
				});
				return m;
			},
			enumerable: true,
		},
		downloadM: {
			/**
			 * Download media content from a message, optionally saving it to a temporary file.
			 *
			 * @param {{ url?: string, directPath?: string, [key: string]: any }} m - Media content descriptor.
			 * @param {string} type - Media type, such as `image` or `video`.
			 * @param {boolean} [saveToFile] - Write the result to a temporary file.
			 * @returns {Promise<string | Buffer>} The saved file path or media buffer; an empty buffer when no media is present.
			 */
			async value(m, type, saveToFile) {
				let filename;
				if (!m || !(m.url || m.directPath)) return Buffer.alloc(0);
				const mediaKey = getKey(m.url);
				const cached = mediaCache.get(mediaKey);
				if (cached) return cached;
				const stream = await downloadContentFromMessage(m, type);
				let buffer = Buffer.from([]);
				for await (const chunk of stream) {
					buffer = Buffer.concat([buffer, chunk]);
				}
				if (saveToFile) ({ filename } = await conn.getFile(buffer, true));
				const res = saveToFile && fs.existsSync(filename) ? filename : buffer;
				mediaCache.set(mediaKey, res);
				return res;
			},
			enumerable: true,
		},
		parseMention: {
			/**
			 * Extract mentioned JIDs from message text, resolving known LID mappings.
			 *
			 * @param {string} text - Text containing `@number` mentions.
			 * @returns {string[]} Unique mentioned JIDs.
			 */
			value(text) {
				if (!text) return [];

				const match = [...text.matchAll(/@([0-9]{5,16}|0)/g)].map((m) => m[1]);
				const out = [];

				for (const id of match) {
					if (id.length < 10) continue;
					const lid = `${id}@lid`;
					const jid = conn.getJid(lid);

					if (conn.isLid.has(lid)) out.push(lid);
					else if (jid && jid !== lid && jid.includes(id)) out.push(jid);
					else out.push(`${id}@s.whatsapp.net`);
				}

				return [...new Set(out)];
			},
			enumerable: true,
		},
		getName: {
			/**
			 * Resolve a display name for a contact or group from the chat cache.
			 *
			 * @param {string} [jid=''] - Contact or group JID.
			 * @param {boolean} [withoutContact=false] - Skip contact names when true.
			 * @returns {string} Display name, subject, verified name, or formatted phone number.
			 */
			value(jid = '', withoutContact = false) {
				jid = conn.getJid(jid);
				withoutContact = conn.withoutContact || withoutContact;
				let v;

				if (jid.endsWith('@g.us')) {
					v = conn.chats[jid] || {};

					if (!(v.name || v.subject)) {
						v = (conn.chats[jid] || {}).metadata || {};
					}

					return v.name || v.subject || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international');
				}

				v = jid === '0@s.whatsapp.net' ? { jid, vname: 'WhatsApp' } : areJidsSameUser(jid, conn.user.jid) ? conn.user : conn.chats[jid] || {};

				return (!withoutContact && v.name) || v.subject || v.vname || v.notify || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international');
			},
			enumerable: true,
		},

		loadMessage: {
			/**
			 * Find a cached message by its message ID or key ID.
			 *
			 * @param {string} messageID - Message identifier to look up.
			 * @returns {any} The cached message, or `undefined` when not found.
			 */
			value(messageID) {
				return Object.entries(conn.chats)
					.filter(([_, { messages }]) => typeof messages === 'object')
					.find(([_, { messages }]) => Object.entries(messages).find(([k, v]) => k === messageID || v.key?.id === messageID))?.[1].messages?.[messageID];
			},
			enumerable: true,
		},
		sendGroupV4Invite: {
			/**
			 * Send a group invite message to a participant.
			 *
			 * @param {string} groupJid - Group being invited to.
			 * @param {string} participant - Recipient JID.
			 * @param {string} inviteCode - Group invite code.
			 * @param {number | string} inviteExpiration - Expiration timestamp in milliseconds.
			 * @param {string} groupName - Group display name.
			 * @param {string} caption - Invite caption.
			 * @param {string | Buffer} jpegThumbnail - Group thumbnail.
			 * @param {Record<string, any>} [options={}] - Additional message options.
			 * @returns {Promise<any>} The sent invite message.
			 */
			async value(groupJid, participant, inviteCode, inviteExpiration, groupName, caption, jpegThumbnail, options = {}) {
				const msg = generateWAMessageFromContent(
					participant,
					{
						groupInviteMessage: {
							inviteCode,
							inviteExpiration: parseInt(inviteExpiration) || Date.now() + 3 * 86400000,
							groupJid,
							groupName,
							jpegThumbnail,
							caption,
						},
					},
					{
						userJid: conn.user.id,
						...options,
					}
				);

				await conn.relayMessage(participant, msg.message, {
					messageId: msg.key.id,
				});
				return msg;
			},
			enumerable: true,
		},
		insertAllGroup: {
			/**
			 * Fetch all participating groups and store their metadata in the chat cache.
			 *
			 * @returns {Promise<Record<string, any>>} The updated chat cache.
			 */
			async value() {
				const groups = (await conn.groupFetchAllParticipating().catch((_) => null)) || {};
				for (const group in groups)
					conn.chats[group] = {
						...(conn.chats[group] || {}),
						id: group,
						subject: groups[group].subject,
						isChats: true,
						metadata: groups[group],
					};
				return conn.chats;
			},
		},
		pushMessage: {
			/**
			 * Store incoming messages and quoted context in the chat cache.
			 *
			 * @param {import('baileys').proto.IWebMessageInfo | import('baileys').proto.IWebMessageInfo[]} m - Message or messages to cache.
			 * @returns {Promise<void>}
			 */
			async value(m) {
				if (!m) return;
				if (!Array.isArray(m)) m = [m];
				for (const message of m) {
					try {
						if (!message) continue;
						const _mtype = Object.keys(message.message || {});
						const mtype =
							(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(_mtype[0]) && _mtype[0]) ||
							(_mtype.length >= 3 && _mtype[1] !== 'messageContextInfo' && _mtype[1]) ||
							_mtype[_mtype.length - 1];
						const chat = conn.getJid(message.key.remoteJid || message.message?.senderKeyDistributionMessage?.groupId || '');
						if (message.message?.[mtype]?.contextInfo?.quotedMessage) {
							let context = message.message[mtype].contextInfo;
							let participant = conn.getJid(context.participant);
							const remoteJid = conn.getJid(context.remoteJid || participant);
							let quoted = message.message[mtype].contextInfo.quotedMessage;
							if (remoteJid && remoteJid !== 'status@broadcast' && quoted) {
								const isGroup = remoteJid.endsWith('g.us');
								if (isGroup && !participant) participant = remoteJid;
								const qM = {
									key: {
										remoteJid,
										fromMe: areJidsSameUser(conn.user.jid, remoteJid),
										id: context.stanzaId,
										participant,
									},
									message: JSON.parse(JSON.stringify(quoted)),
									...(isGroup ? { participant } : {}),
								};
								let qChats = conn.chats[participant];
								if (!qChats)
									qChats = conn.chats[participant] = {
										id: participant,
										isChats: !isGroup,
									};
								if (!qChats.messages) qChats.messages = {};
								if (!qChats.messages[context.stanzaId] && !qM.key.fromMe) qChats.messages[context.stanzaId] = qM;
								let qChatsMessages;
								if ((qChatsMessages = Object.entries(qChats.messages)).length > 40) qChats.messages = Object.fromEntries(qChatsMessages.slice(30, qChatsMessages.length));
							}
						}
						if (!chat || chat === 'status@broadcast') continue;
						const isGroup = chat.endsWith('@g.us');
						let chats = conn.chats[chat];
						if (!chats) {
							if (isGroup) await conn.insertAllGroup().catch(console.error);
							chats = conn.chats[chat] = {
								id: chat,
								isChats: true,
								...(conn.chats[chat] || {}),
							};
						}
						let metadata, sender;
						if (isGroup) {
							if (!chats.subject || !chats.metadata) {
								metadata = (await conn.groupMetadata(chat).catch((_) => ({}))) || {};
								if (!chats.subject) chats.subject = metadata.subject || '';
								if (!chats.metadata) chats.metadata = metadata;
							}
							sender = conn.getJid((message.key?.fromMe && conn.user.id) || message.participant || message.key?.participant || chat);
							if (sender !== chat) {
								let chats = conn.chats[sender];
								if (!chats)
									chats = conn.chats[sender] = {
										id: sender,
									};
								if (!chats.name) chats.name = message.pushName || chats.name || '';
							}
						} else if (!chats.name) chats.name = message.pushName || chats.name || '';
						if (['senderKeyDistributionMessage', 'messageContextInfo'].includes(mtype)) continue;
						chats.isChats = true;
						if (!chats.messages) chats.messages = {};
						const fromMe = message.key.fromMe || areJidsSameUser(sender || chat, conn.user.id);
						if (!['protocolMessage'].includes(mtype) && !fromMe && message.messageStubType != WAMessageStubType.CIPHERTEXT && message.message) {
							delete message.message.messageContextInfo;
							delete message.message.senderKeyDistributionMessage;
							chats.messages[message.key.id] = JSON.parse(JSON.stringify(message, null, 2));
							let chatsMessages;
							if ((chatsMessages = Object.entries(chats.messages)).length > 40) chats.messages = Object.fromEntries(chatsMessages.slice(30, chatsMessages.length));
						}
					} catch (e) {
						console.error(e);
					}
				}
			},
		},
		serializeM: {
			/**
			 * Serialize a raw Baileys message with the bot's message helpers.
			 *
			 * @param {import('baileys').proto.IWebMessageInfo} m - Raw message.
			 * @returns {import('baileys').proto.IWebMessageInfo | undefined} The serialized message.
			 */
			value(m) {
				return smsg(conn, m);
			},
		},
		...(typeof conn.setStatus !== 'function'
			? {
					setStatus: {
						/**
						 * Update the bot's WhatsApp status text when Baileys does not provide `setStatus`.
						 *
						 * @param {string} status - New status text.
						 * @returns {Promise<any>} The IQ query result.
						 */
						value(status) {
							return conn.query({
								tag: 'iq',
								attrs: {
									to: S_WHATSAPP_NET,
									type: 'set',
									xmlns: 'status',
								},
								content: [
									{
										tag: 'status',
										attrs: {},
										content: Buffer.from(status, 'utf-8'),
									},
								],
							});
						},
						enumerable: true,
					},
				}
			: {}),
	});
	if (sock.user?.id) sock.user.jid = sock.decodeJid(sock.user.id);
	store.bind(sock);
	return sock;
}
/**
 * Normalize a raw Baileys message and attach the connection reference.
 *
 * Also emits `message.delete` for protocol messages and strips unavailable
 * download helpers from quoted/non-media messages.
 *
 * @param {import('baileys').WASocket} conn - Active WhatsApp connection.
 * @param {import('baileys').proto.IWebMessageInfo} m - Raw Baileys message.
 * @returns {import('baileys').proto.IWebMessageInfo | undefined} The normalized message.
 */
export function smsg(conn, m) {
	if (!m) return m;
	let M = proto.WebMessageInfo;
	m = M.create(m);
	m.message = parseMessage(m.message);
	Object.defineProperty(m, 'conn', {
		enumerable: false,
		writable: true,
		value: conn,
	});
	let protocolMessageKey;
	if (m.message) {
		if (m.mtype == 'protocolMessage' && m.msg.key) {
			protocolMessageKey = m.msg.key;
			if (protocolMessageKey == 'status@broadcast') protocolMessageKey.remoteJid = m.chat;
			if (!protocolMessageKey.participant || protocolMessageKey.participant == 'status_me') protocolMessageKey.participant = m.sender;
			protocolMessageKey.fromMe = conn.decodeJid(protocolMessageKey.participant) === conn.decodeJid(conn.user.id);
			if (!protocolMessageKey.fromMe && protocolMessageKey.remoteJid === conn.decodeJid(conn.user.id)) protocolMessageKey.remoteJid = m.sender;
		}
		if (m.quoted) if (!m.quoted.mediaMessage) delete m.quoted.download;
	}
	if (!m.mediaMessage) delete m.download;

	try {
		if (protocolMessageKey && m.mtype == 'protocolMessage') conn.ev.emit('message.delete', protocolMessageKey);
	} catch (e) {
		console.error(e);
	}
	return m;
}

/**
 * Attach lazy message accessors and helper methods to `proto.WebMessageInfo.prototype`.
 *
 * @returns {import('baileys').proto.WebMessageInfo} The extended message prototype descriptor.
 */
export function serialize() {
	/** Message types considered downloadable media. @type {string[]} */
	const MediaType = ['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'];
	/**
	 * Classify a message ID by its device format.
	 * @param {string} id - Message ID.
	 * @returns {'ios' | 'android' | 'desktop' | 'unknown'} Detected device platform.
	 */
	const getDevice = (id) => (/^3A|2A.{18}$/.test(id) ? 'ios' : /^(.{21}|.{32})$/.test(id) ? 'android' : /^(3F|.{18}$)/.test(id) ? 'desktop' : 'unknown');

	return Object.defineProperties(proto.WebMessageInfo.prototype, {
		conn: {
			/** @type {import('baileys').WASocket | undefined} Connection that serialized this message. */
			value: undefined,
			enumerable: false,
			writable: true,
		},
		id: {
			/**
			 * Message ID taken from `key.id`.
			 * @returns {string | undefined}
			 */
			get() {
				return this.key?.id;
			},
		},
		isBaileys: {
			/**
			 * Whether the message ID does not match a recognized mobile/desktop device format.
			 * @returns {boolean}
			 */
			get() {
				return getDevice(this.id) === 'unknown' || false;
			},
		},
		chat: {
			/**
			 * Remote chat JID, preferring the alternate phone-number JID when present.
			 * @returns {string | undefined}
			 */
			get() {
				return this.conn?.getJid(this.key?.remoteJidAlt?.endsWith('@s.whatsapp.net') ? this.key.remoteJidAlt : this.key?.remoteJid);
			},
		},
		isGroup: {
			/**
			 * Whether the message came from a group chat.
			 * @returns {boolean}
			 */
			get() {
				return this.chat?.endsWith('@g.us');
			},
			enumerable: true,
		},
		sender: {
			/**
			 * Sender JID resolved from participant fields or the chat.
			 * @returns {string | undefined}
			 */
			get() {
				return this.conn?.getJid(this?.key?.participantAlt || this?.participant || this?.key?.participant || this.chat);
			},
			enumerable: true,
		},
		fromMe: {
			/**
			 * Whether the message was sent by the bot account.
			 * @returns {boolean}
			 */
			get() {
				return areJidsSameUser(this.conn?.user.jid, this.sender) || this.key?.fromMe || false;
			},
		},
		mtype: {
			/**
			 * Effective message type, skipping Baileys wrapper metadata keys.
			 * @returns {string}
			 */
			get() {
				if (!this.message) return '';
				const type = Object.keys(this.message);
				return (
					(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(type[0]) && type[0]) ||
					(type.length >= 3 && type[1] !== 'messageContextInfo' && type[1]) ||
					type[type.length - 1]
				);
			},
			enumerable: true,
		},
		msg: {
			/**
			 * Parsed content of the effective message type.
			 * @returns {any}
			 */
			get() {
				if (!this.message) return null;
				return parseMessage(this.message[this.mtype]);
			},
		},
		mediaMessage: {
			/**
			 * Message content when it contains downloadable media.
			 * @returns {Record<string, any> | null}
			 */
			get() {
				if (!this.message) return null;
				const Message =
					(this.msg?.url || this.msg?.directPath
						? {
								...this.message,
							}
						: extractMessageContent(this.message)) || null;
				if (!Message) return null;
				const mtype = Object.keys(Message)[0];
				return MediaType.includes(mtype) ? Message : null;
			},
			enumerable: true,
		},
		mediaType: {
			/**
			 * Key of the media message content, or `null` when the message has no media.
			 * @returns {string | null}
			 */
			get() {
				let message;
				if (!(message = this.mediaMessage)) return null;
				return Object.keys(message)[0];
			},
			enumerable: true,
		},
		quoted: {
			/**
			 * Serialized representation of the quoted message with its own helpers.
			 * @returns {any}
			 */
			get() {
				const self = this;
				const msg = self.msg;
				const contextInfo = msg?.contextInfo;
				const quoted = parseMessage(contextInfo?.quotedMessage);
				if (!msg || !contextInfo || !quoted) return null;
				const type = Object.keys(quoted)[0];
				let q = quoted[type];
				const text = typeof q === 'string' ? q : q.text;
				return Object.defineProperties(JSON.parse(JSON.stringify(typeof q === 'string' ? { text: q } : q)), {
					mtype: {
						/** @returns {string} Message type of the quoted content. */
						get() {
							return type;
						},
						enumerable: true,
					},
					mediaMessage: {
						/** @returns {Record<string, any> | null} Media content of the quoted message, if any. */
						get() {
							const Message = (q.url || q.directPath ? { ...quoted } : extractMessageContent(quoted)) || null;
							if (!Message) return null;
							const mtype = Object.keys(Message)[0];
							return MediaType.includes(mtype) ? Message : null;
						},
						enumerable: true,
					},
					mediaType: {
						/** @returns {string | null} Media type key of the quoted message. */
						get() {
							let message;
							if (!(message = this.mediaMessage)) return null;
							return Object.keys(message)[0];
						},
						enumerable: true,
					},
					id: {
						/** @returns {string | undefined} Stanza ID of the quoted message. */
						get() {
							return contextInfo.stanzaId;
						},
						enumerable: true,
					},
					chat: {
						/** @returns {string | null | undefined} Chat JID where the quoted message was sent. */
						get() {
							return self.conn?.getJid(contextInfo.remoteJid || self.chat);
						},
						enumerable: true,
					},
					isBaileys: {
						/** @returns {boolean} Whether the quoted message ID is not a recognized device format. */
						get() {
							return getDevice(this.id) === 'unknown' || false;
						},
						enumerable: true,
					},
					sender: {
						/** @returns {string | null | undefined} Sender JID of the quoted message. */
						get() {
							return self.conn?.getJid(contextInfo.participant || this.chat);
						},
						enumerable: true,
					},
					fromMe: {
						/** @returns {boolean} Whether the quoted message was sent by the bot. */
						get() {
							return areJidsSameUser(this.sender, self.conn?.user.jid);
						},
						enumerable: true,
					},
					text: {
						/** @returns {string} Text or caption of the quoted message. */
						get() {
							return text || this.caption || this.contentText || this.selectedDisplayText || '';
						},
						enumerable: true,
					},
					mentionedJid: {
						/** @returns {string[]} Mentioned JIDs resolved inside the quoted message. */
						get() {
							let raw = q.contextInfo?.mentionedJid || self.getQuotedObj()?.mentionedJid || [];
							return raw.map((jid) => self.conn?.getJid(jid));
						},
						enumerable: true,
					},
					name: {
						/** @returns {string | null | undefined} Display name of the quoted sender. */
						get() {
							const sender = this.sender;
							return sender ? self.conn?.getName(sender) : null;
						},
						enumerable: true,
					},
					vM: {
						/** @returns {import('baileys').proto.WebMessageInfo} A synthetic WebMessageInfo for the quoted message. */
						get() {
							return proto.WebMessageInfo.create({
								key: {
									fromMe: this.fromMe,
									remoteJid: this.chat,
									id: this.id,
								},
								message: quoted,
								...(self.isGroup
									? {
											participant: this.sender,
										}
									: {}),
							});
						},
					},
					fakeObj: {
						/** @returns {import('baileys').proto.WebMessageInfo} Alias for {@link vM}. */
						get() {
							return this.vM;
						},
					},
					download: {
						/**
						 * Download the quoted media.
						 * @param {boolean} [saveToFile=false] - Save the media to a temporary file.
						 * @returns {Promise<string | Buffer>}
						 */
						value(saveToFile = false) {
							const mtype = this.mediaType;
							return self.conn?.downloadM(this.mediaMessage[mtype], mtype.replace(/message/i, ''), saveToFile);
						},
						enumerable: true,
						configurable: true,
					},
					reply: {
						/**
						 * Reply to the quoted message.
						 * @param {string | Buffer} text - Reply text or file buffer.
						 * @param {string} [chatId] - Destination chat JID, defaults to the current chat.
						 * @param {Record<string, any>} [options] - Extra send options.
						 * @returns {Promise<any>}
						 */
						value(text, chatId, options) {
							return self.conn?.reply(chatId ? chatId : this.chat, text, this.vM, options);
						},
						enumerable: true,
					},
					copy: {
						/**
						 * Create a serialized copy of the quoted message.
						 * @returns {import('baileys').proto.IWebMessageInfo}
						 */
						value() {
							const M = proto.WebMessageInfo;
							return smsg(self.conn, M.create(M.toObject(this.vM)));
						},
						enumerable: true,
					},
					forward: {
						/**
						 * Forward the quoted message to another chat.
						 * @param {string} jid - Destination chat JID.
						 * @param {boolean} [force=false] - Force forwarding.
						 * @param {Record<string, any>} [options] - Extra send options.
						 * @returns {Promise<any>}
						 */
						value(jid, force = false, options) {
							return self.conn?.sendMessage(
								jid,
								{
									forward: this.vM,
									force,
									...options,
								},
								{
									...options,
								}
							);
						},
						enumerable: true,
					},
					copyNForward: {
						/**
						 * Copy and forward the quoted message.
						 * @param {string} jid - Destination chat JID.
						 * @param {boolean} [forceForward=false] - Force forwarding.
						 * @param {Record<string, any>} [options] - Extra forwarding options.
						 * @returns {Promise<any>}
						 */
						value(jid, forceForward = false, options) {
							return self.conn?.copyNForward(jid, this.vM, forceForward, options);
						},
						enumerable: true,
					},
					cMod: {
						/**
						 * Clone the quoted message with modified text and sender.
						 * @param {string} jid - Destination chat JID.
						 * @param {string} [text=''] - Replacement text.
						 * @param {string} [sender=this.sender] - Replacement sender JID.
						 * @param {Record<string, any>} [options={}] - Message overrides.
						 * @returns {import('baileys').proto.WebMessageInfo}
						 */
						value(jid, text = '', sender = this.sender, options = {}) {
							return self.conn?.cMod(jid, this.vM, text, sender, options);
						},
						enumerable: true,
					},
					delete: {
						/**
						 * Delete the quoted message.
						 * @returns {Promise<any>}
						 */
						value() {
							return self.conn?.sendMessage(this.chat, {
								delete: this.vM.key,
							});
						},
						enumerable: true,
					},
				});
			},
			enumerable: true,
		},
		_text: {
			/** @type {string | null} Explicit text override set through `m.text`. */
			value: null,
			writable: true,
		},

		text: {
			/**
			 * Message text, caption, or hydrated template text, preferring an explicit override.
			 * @returns {string}
			 */
			get() {
				const msg = this.msg;
				const text = (typeof msg === 'string' ? msg : msg?.text) || msg?.caption || msg?.contentText || msg?.selectedDisplayText || msg?.hydratedTemplate?.hydratedContentText || '';
				if (typeof this._text === 'string') return this._text;
				return text;
			},

			/** @param {string} str - New text override. */
			set(str) {
				this._text = str;
			},

			enumerable: true,
		},

		mentionedJid: {
			/**
			 * Mentioned JIDs resolved inside this message.
			 * @returns {string[]}
			 */
			get() {
				let raw = (this.msg?.contextInfo?.mentionedJid?.length && this.msg.contextInfo.mentionedJid) || [];
				return raw.map((jid) => this.conn?.getJid(jid));
			},
			enumerable: true,
		},
		name: {
			/**
			 * Sender display name, preferring the push name.
			 * @returns {string}
			 */
			get() {
				return (!nullish(this.pushName) && this.pushName) || this.conn?.getName(this.sender);
			},
			enumerable: true,
		},
		download: {
			/**
			 * Download the media attached to this message.
			 * @param {boolean} [saveToFile=false] - Save the media to a temporary file.
			 * @returns {Promise<string | Buffer>}
			 */
			value(saveToFile = false) {
				const mtype = this.mediaType;
				return this.conn?.downloadM(this.mediaMessage[mtype], mtype.replace(/message/i, ''), saveToFile);
			},
			enumerable: true,
			configurable: true,
		},
		reply: {
			/**
			 * Reply to this message.
			 * @param {string | Buffer} text - Reply text or file buffer.
			 * @param {string} [chatId] - Destination chat JID, defaults to the current chat.
			 * @param {Record<string, any>} [options] - Extra send options.
			 * @returns {Promise<any>}
			 */
			value(text, chatId, options) {
				return this.conn?.reply(chatId ? chatId : this.chat, text, this, options);
			},
		},
		edit: {
			/**
			 * Edit a previously sent message.
			 * @param {string} text - New message text.
			 * @param {import('baileys').proto.IMessageKey} key - Key of the message to edit.
			 * @returns {Promise<any>}
			 */
			value(text, key) {
				return this.conn.sendMessage(this.chat, { text, edit: key });
			},
		},
		react: {
			/**
			 * React to this message with an emoji.
			 * @param {string} emoji - Reaction emoji.
			 * @returns {Promise<any>}
			 */
			value(emoji) {
				return this.conn.sendMessage(this.chat, {
					react: { text: emoji, key: this.key },
				});
			},
		},
		copy: {
			/**
			 * Create a serialized deep copy of this message.
			 * @returns {import('baileys').proto.IWebMessageInfo}
			 */
			value() {
				const M = proto.WebMessageInfo;
				return smsg(this.conn, M.create(M.toObject(this)));
			},
			enumerable: true,
		},
		forward: {
			/**
			 * Forward this message to another chat.
			 * @param {string} jid - Destination chat JID.
			 * @param {boolean} [force=false] - Force forwarding.
			 * @param {Record<string, any>} [options={}] - Extra send options.
			 * @returns {Promise<any>}
			 */
			value(jid, force = false, options = {}) {
				return this.conn?.sendMessage(
					jid,
					{
						forward: this,
						force,
						...options,
					},
					{
						...options,
					}
				);
			},
			enumerable: true,
		},
		copyNForward: {
			/**
			 * Copy and forward this message.
			 * @param {string} jid - Destination chat JID.
			 * @param {boolean} [forceForward=false] - Force forwarding.
			 * @param {Record<string, any>} [options={}] - Extra forwarding options.
			 * @returns {Promise<any>}
			 */
			value(jid, forceForward = false, options = {}) {
				return this.conn?.copyNForward(jid, this, forceForward, options);
			},
			enumerable: true,
		},
		cMod: {
			/**
			 * Clone this message with modified destination, text, and sender.
			 * @param {string} jid - Destination chat JID.
			 * @param {string} [text=''] - Replacement text or caption.
			 * @param {string} [sender=this.sender] - Replacement sender JID.
			 * @param {Record<string, any>} [options={}] - Message overrides.
			 * @returns {import('baileys').proto.WebMessageInfo}
			 */
			value(jid, text = '', sender = this.sender, options = {}) {
				return this.conn?.cMod(jid, this, text, sender, options);
			},
			enumerable: true,
		},
		getQuotedObj: {
			/**
			 * Serialize the quoted message, loading it from the cache when needed.
			 * @returns {import('baileys').proto.IWebMessageInfo | null}
			 */
			value() {
				if (!this.quoted.id) return null;
				const q = proto.WebMessageInfo.create(this.conn?.loadMessage(this.quoted.id) || this.quoted.vM);
				return smsg(this.conn, q);
			},
			enumerable: true,
		},
		getQuotedMessage: {
			/**
			 * Alias for {@link getQuotedObj}.
			 * @returns {import('baileys').proto.IWebMessageInfo | null}
			 */
			get() {
				return this.getQuotedObj;
			},
		},
		delete: {
			/**
			 * Delete this message from the chat.
			 * @returns {Promise<any>}
			 */
			value() {
				return this.conn?.sendMessage(this.chat, {
					delete: this.key,
				});
			},
			enumerable: true,
		},
	});
}

/**
 * Return the output paired with the first input deeply equal to `check`.
 *
 * @param {any} check - Value to compare against each input.
 * @param {any[]} inp - Candidate inputs.
 * @param {any[]} out - Outputs matching `inp` by index.
 * @returns {any | null} The matching output, or `null` when nothing matches.
 * @throws {Error} When `inp` and `out` have different lengths.
 */
export function logic(check, inp, out) {
	if (inp.length !== out.length) throw new Error('Input and Output must have same length');
	for (let i in inp) if (util.isDeepStrictEqual(check, inp[i])) return out[i];
	return null;
}

/**
 * Unwrap Baileys wrapper content (view-once, protocol, and nested messages).
 *
 * @param {Record<string, any>} content - Raw message content.
 * @returns {Record<string, any> | string | null} The underlying message content.
 */
function parseMessage(content) {
	content = extractMessageContent(content);
	if (content && content.viewOnceMessageV2Extension) {
		content = content.viewOnceMessageV2Extension.message;
	}
	if (content && content.protocolMessage && content.protocolMessage.type == 14) {
		let type = getContentType(content.protocolMessage);
		content = content.protocolMessage[type];
	}
	if (content && content.message) {
		let type = getContentType(content.message);
		content = content.message[type];
	}

	return content;
}

/**
 * Find the message content key for a Baileys message object.
 *
 * @param {Record<string, any> | null | undefined} content - Message content object.
 * @returns {string | undefined} The content type key, or `undefined` when none is found.
 */
const getContentType = (content) => {
	if (content) {
		const keys = Object.keys(content);
		const key = keys.find((k) => (k === 'conversation' || k.endsWith('Message') || k.includes('V2') || k.includes('V3')) && k !== 'senderKeyDistributionMessage');
		return key;
	}
};

/**
 * Install legacy prototype helpers used by plugins and Baileys utilities.
 *
 * Adds Buffer/ArrayBuffer conversions, file-type detection, string/JID helpers,
 * and duration formatting.
 *
 * @returns {void}
 */
export function protoType() {
	/**
	 * Convert this Buffer into an ArrayBuffer by copying its bytes.
	 *
	 * @this {Buffer}
	 * @returns {ArrayBuffer}
	 */
	Buffer.prototype.toArrayBuffer = function toArrayBufferV2() {
		const ab = new ArrayBuffer(this.length);
		const view = new Uint8Array(ab);
		for (let i = 0; i < this.length; ++i) {
			view[i] = this[i];
		}
		return ab;
	};
	/**
	 * Convert this Buffer into an ArrayBuffer view without copying.
	 *
	 * @this {Buffer}
	 * @returns {ArrayBuffer}
	 */
	Buffer.prototype.toArrayBufferV2 = function toArrayBuffer() {
		return this.buffer.slice(this.byteOffset, this.byteOffset + this.byteLength);
	};
	/**
	 * Convert this ArrayBuffer into a Buffer.
	 *
	 * @this {ArrayBuffer}
	 * @returns {Buffer}
	 */
	ArrayBuffer.prototype.toBuffer = function toBuffer() {
		return Buffer.from(new Uint8Array(this));
	};
	/**
	 * Detect the file type from the bytes of this Uint8Array, ArrayBuffer, or Buffer.
	 *
	 * @this {Uint8Array | ArrayBuffer | Buffer}
	 * @returns {Promise<import('file-type').FileTypeResult | undefined>}
	 */
	Uint8Array.prototype.getFileType =
		ArrayBuffer.prototype.getFileType =
		Buffer.prototype.getFileType =
			async function getFileType() {
				return await fileTypeFromBuffer(this);
			};
	/**
	 * Check whether this string or number parses as an integer.
	 *
	 * @this {string | number}
	 * @returns {boolean}
	 */
	String.prototype.isNumber = Number.prototype.isNumber = isNumber;
	/**
	 * Capitalize the first character of this string.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.capitalize = function capitalize() {
		return this.charAt(0).toUpperCase() + this.slice(1, this.length);
	};
	/**
	 * Capitalize the first character of every space-separated word.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.capitalizeV2 = function capitalizeV2() {
		const str = this.split(' ');
		return str.map((v) => v.capitalize()).join(' ');
	};
	/**
	 * Strip the device suffix from this JID and trim surrounding whitespace.
	 *
	 * @this {string}
	 * @returns {string}
	 */
	String.prototype.decodeJid = function decodeJid() {
		if (/:\d+@/gi.test(this)) {
			const decode = jidDecode(this) || {};
			return ((decode.user && decode.server && decode.user + '@' + decode.server) || this).trim();
		} else return this.trim();
	};
	/**
	 * Format this millisecond duration as a readable days/hours/minutes/seconds string.
	 *
	 * @this {number}
	 * @returns {string}
	 */
	Number.prototype.toTimeString = function toTimeString() {
		const seconds = Math.floor((this / 1000) % 60);
		const minutes = Math.floor((this / (60 * 1000)) % 60);
		const hours = Math.floor((this / (60 * 60 * 1000)) % 24);
		const days = Math.floor(this / (24 * 60 * 60 * 1000));
		return ((days ? `${days} days ` : '') + (hours ? `${hours} hours ` : '') + (minutes ? `${minutes} minutes ` : '') + (seconds ? `${seconds} seconds` : '')).trim();
	};
	/**
	 * Pick a random element from this string/array or a random integer below this number.
	 *
	 * @this {number | string | any[]}
	 * @returns {any}
	 */
	Number.prototype.getRandom = String.prototype.getRandom = Array.prototype.getRandom = getRandom;
}

/**
 * Check whether the bound string or number parses as an integer.
 *
 * @this {string | number}
 * @returns {boolean} `true` when `parseInt` produces a valid number.
 */
function isNumber() {
	const int = parseInt(this);
	return typeof int === 'number' && !isNaN(int);
}

/**
 * Pick a random element from an array/string or a random integer below a number.
 *
 * @this {number | string | any[]}
 * @returns {any} A random member or integer.
 */
function getRandom() {
	if (Array.isArray(this) || this instanceof String) return this[Math.floor(Math.random() * this.length)];
	return Math.floor(Math.random() * this);
}

/**
 * Create a stable cache key from a buffer or string input.
 *
 * @param {string | Buffer | any} input - Input to hash.
 * @returns {string} SHA-256 hex digest, or `'null'` for nullish input.
 */
function getKey(input) {
	if (input == null) return 'null';

	const hash = createHash('sha256');

	if (Buffer.isBuffer(input)) {
		hash.update(input);
	} else {
		hash.update(String(input));
	}

	return hash.digest('hex');
}

/**
 * Check whether a value is `null` or `undefined`.
 *
 * @param {any} args - Value to inspect.
 * @returns {boolean} `true` for nullish values.
 * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing_operator
 */
function nullish(args) {
	return !(args !== null && args !== undefined);
}
