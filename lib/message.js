import { areJidsSameUser, extractMessageContent, proto } from 'baileys'

/**
 * Message content keys that represent downloadable media.
 *
 * @type {readonly string[]}
 */
export const MEDIA_TYPES = Object.freeze(['imageMessage', 'videoMessage', 'audioMessage', 'stickerMessage', 'documentMessage'])

/**
 * Classify a message ID by its device format.
 *
 * @param {string} id - Message ID.
 * @returns {'ios' | 'android' | 'desktop' | 'unknown'} Detected device platform.
 */
function getDevice(id) {
	if (/^3A|2A.{18}$/.test(id)) return 'ios'
	if (/^(.{21}|.{32})$/.test(id)) return 'android'
	if (/^(3F|.{18}$)/.test(id)) return 'desktop'
	return 'unknown'
}

/**
 * Find the message content key for a Baileys message object.
 *
 * @param {Record<string, any> | null | undefined} content - Message content object.
 * @returns {string | undefined} The content type key, or `undefined` when none is found.
 */
function getContentType(content) {
	if (!content) return undefined
	const keys = Object.keys(content)
	return keys.find((k) => (k === 'conversation' || k.endsWith('Message') || k.includes('V2') || k.includes('V3')) && k !== 'senderKeyDistributionMessage')
}

/**
 * Unwrap Baileys wrapper content (view-once, protocol, and nested messages).
 *
 * @param {Record<string, any>} content - Raw message content.
 * @returns {Record<string, any> | string | null} The underlying message content.
 */
export function parseMessage(content) {
	content = extractMessageContent(content)
	if (content && content.viewOnceMessageV2Extension) {
		content = content.viewOnceMessageV2Extension.message
	}
	if (content && content.protocolMessage && content.protocolMessage.type == 14) {
		const type = getContentType(content.protocolMessage)
		content = content.protocolMessage[type]
	}
	if (content && content.message) {
		const type = getContentType(content.message)
		content = content.message[type]
	}

	return content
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
	if (!m) return m
	const WebMessageInfo = proto.WebMessageInfo
	m = WebMessageInfo.create(m)
	m.message = parseMessage(m.message)
	Object.defineProperty(m, 'conn', {
		enumerable: false,
		writable: true,
		value: conn,
	})

	let protocolMessageKey
	if (m.message) {
		if (m.mtype == 'protocolMessage' && m.msg.key) {
			protocolMessageKey = m.msg.key
			if (protocolMessageKey == 'status@broadcast') protocolMessageKey.remoteJid = m.chat
			if (!protocolMessageKey.participant || protocolMessageKey.participant == 'status_me') protocolMessageKey.participant = m.sender
			protocolMessageKey.fromMe = conn.decodeJid(protocolMessageKey.participant) === conn.decodeJid(conn.user.id)
			if (!protocolMessageKey.fromMe && protocolMessageKey.remoteJid === conn.decodeJid(conn.user.id)) protocolMessageKey.remoteJid = m.sender
		}
		if (m.quoted && !m.quoted.mediaMessage) delete m.quoted.download
	}
	if (!m.mediaMessage) delete m.download

	try {
		if (protocolMessageKey && m.mtype == 'protocolMessage') conn.ev.emit('message.delete', protocolMessageKey)
	} catch (e) {
		console.error(e)
	}
	return m
}

/**
 * Attach lazy message accessors and helper methods to `proto.WebMessageInfo.prototype`.
 *
 * @returns {import('baileys').proto.WebMessageInfo} The extended message prototype descriptor.
 */
export function serialize() {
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
				return this.key?.id
			},
		},
		isBaileys: {
			/**
			 * Whether the message ID does not match a recognized mobile/desktop device format.
			 * @returns {boolean}
			 */
			get() {
				return getDevice(this.id) === 'unknown' || false
			},
		},
		chat: {
			/**
			 * Remote chat JID, preferring the alternate phone-number JID when present.
			 * @returns {string | undefined}
			 */
			get() {
				return this.conn?.getJid(this.key?.remoteJidAlt?.endsWith('@s.whatsapp.net') ? this.key.remoteJidAlt : this.key?.remoteJid)
			},
		},
		isGroup: {
			/**
			 * Whether the message came from a group chat.
			 * @returns {boolean}
			 */
			get() {
				return this.chat?.endsWith('@g.us')
			},
			enumerable: true,
		},
		sender: {
			/**
			 * Sender JID resolved from participant fields or the chat.
			 * @returns {string | undefined}
			 */
			get() {
				return this.conn?.getJid(this?.key?.participantAlt || this?.participant || this?.key?.participant || this.chat)
			},
			enumerable: true,
		},
		fromMe: {
			/**
			 * Whether the message was sent by the bot account.
			 * @returns {boolean}
			 */
			get() {
				return areJidsSameUser(this.conn?.user.jid, this.sender) || this.key?.fromMe || false
			},
		},
		mtype: {
			/**
			 * Effective message type, skipping Baileys wrapper metadata keys.
			 * @returns {string}
			 */
			get() {
				if (!this.message) return ''
				const type = Object.keys(this.message)
				return (
					(!['senderKeyDistributionMessage', 'messageContextInfo'].includes(type[0]) && type[0]) || (type.length >= 3 && type[1] !== 'messageContextInfo' && type[1]) || type[type.length - 1]
				)
			},
			enumerable: true,
		},
		msg: {
			/**
			 * Parsed content of the effective message type.
			 * @returns {any}
			 */
			get() {
				if (!this.message) return null
				return parseMessage(this.message[this.mtype])
			},
		},
		mediaMessage: {
			/**
			 * Message content when it contains downloadable media.
			 * @returns {Record<string, any> | null}
			 */
			get() {
				if (!this.message) return null
				const Message =
					this.msg?.url || this.msg?.directPath
						? {
								...this.message,
							}
						: extractMessageContent(this.message) || null
				if (!Message) return null
				const mtype = Object.keys(Message)[0]
				return MEDIA_TYPES.includes(mtype) ? Message : null
			},
			enumerable: true,
		},
		mediaType: {
			/**
			 * Key of the media message content, or `null` when the message has no media.
			 * @returns {string | null}
			 */
			get() {
				const message = this.mediaMessage
				if (!message) return null
				return Object.keys(message)[0]
			},
			enumerable: true,
		},
		quoted: {
			/**
			 * Serialized representation of the quoted message with its own helpers.
			 * @returns {any}
			 */
			get() {
				const self = this
				const msg = self.msg
				const contextInfo = msg?.contextInfo
				const quoted = parseMessage(contextInfo?.quotedMessage)
				if (!msg || !contextInfo || !quoted) return null
				const type = Object.keys(quoted)[0]
				const q = quoted[type]
				const text = typeof q === 'string' ? q : q.text
				return Object.defineProperties(JSON.parse(JSON.stringify(typeof q === 'string' ? { text: q } : q)), {
					mtype: {
						/** @returns {string} Message type of the quoted content. */
						get() {
							return type
						},
						enumerable: true,
					},
					mediaMessage: {
						/** @returns {Record<string, any> | null} Media content of the quoted message, if any. */
						get() {
							const Message = (q.url || q.directPath ? { ...quoted } : extractMessageContent(quoted)) || null
							if (!Message) return null
							const mtype = Object.keys(Message)[0]
							return MEDIA_TYPES.includes(mtype) ? Message : null
						},
						enumerable: true,
					},
					mediaType: {
						/** @returns {string | null} Media type key of the quoted message. */
						get() {
							const message = this.mediaMessage
							if (!message) return null
							return Object.keys(message)[0]
						},
						enumerable: true,
					},
					id: {
						/** @returns {string | undefined} Stanza ID of the quoted message. */
						get() {
							return contextInfo.stanzaId
						},
						enumerable: true,
					},
					chat: {
						/** @returns {string | null | undefined} Chat JID where the quoted message was sent. */
						get() {
							return self.conn?.getJid(contextInfo.remoteJid || self.chat)
						},
						enumerable: true,
					},
					isBaileys: {
						/** @returns {boolean} Whether the quoted message ID is not a recognized device format. */
						get() {
							return getDevice(this.id) === 'unknown' || false
						},
						enumerable: true,
					},
					sender: {
						/** @returns {string | null | undefined} Sender JID of the quoted message. */
						get() {
							return self.conn?.getJid(contextInfo.participant || this.chat)
						},
						enumerable: true,
					},
					fromMe: {
						/** @returns {boolean} Whether the quoted message was sent by the bot. */
						get() {
							return areJidsSameUser(this.sender, self.conn?.user.jid)
						},
						enumerable: true,
					},
					text: {
						/** @returns {string} Text or caption of the quoted message. */
						get() {
							return text || this.caption || this.contentText || this.selectedDisplayText || ''
						},
						enumerable: true,
					},
					mentionedJid: {
						/** @returns {string[]} Mentioned JIDs resolved inside the quoted message. */
						get() {
							const raw = q.contextInfo?.mentionedJid || self.getQuotedObj()?.mentionedJid || []
							return raw.map((jid) => self.conn?.getJid(jid))
						},
						enumerable: true,
					},
					name: {
						/** @returns {string | null | undefined} Display name of the quoted sender. */
						get() {
							const sender = this.sender
							return sender ? self.conn?.getName(sender) : null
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
							})
						},
					},
					fakeObj: {
						/** @returns {import('baileys').proto.WebMessageInfo} Alias for {@link vM}. */
						get() {
							return this.vM
						},
					},
					download: {
						/**
						 * Download the quoted media.
						 * @param {boolean} [saveToFile=false] - Save the media to a temporary file.
						 * @returns {Promise<string | Buffer>}
						 */
						value(saveToFile = false) {
							const mtype = this.mediaType
							return self.conn?.downloadM(this.mediaMessage[mtype], mtype.replace(/message/i, ''), saveToFile)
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
							return self.conn?.reply(chatId ? chatId : this.chat, text, this.vM, options)
						},
						enumerable: true,
					},
					copy: {
						/**
						 * Create a serialized copy of the quoted message.
						 * @returns {import('baileys').proto.IWebMessageInfo}
						 */
						value() {
							const M = proto.WebMessageInfo
							return smsg(self.conn, M.create(M.toObject(this.vM)))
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
							)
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
							return self.conn?.copyNForward(jid, this.vM, forceForward, options)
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
							return self.conn?.cMod(jid, this.vM, text, sender, options)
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
							})
						},
						enumerable: true,
					},
				})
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
				const msg = this.msg
				const text = (typeof msg === 'string' ? msg : msg?.text) || msg?.caption || msg?.contentText || msg?.selectedDisplayText || msg?.hydratedTemplate?.hydratedContentText || ''
				if (typeof this._text === 'string') return this._text
				return text
			},
			/** @param {string} str - New text override. */
			set(str) {
				this._text = str
			},
			enumerable: true,
		},
		mentionedJid: {
			/**
			 * Mentioned JIDs resolved inside this message.
			 * @returns {string[]}
			 */
			get() {
				const raw = (this.msg?.contextInfo?.mentionedJid?.length && this.msg.contextInfo.mentionedJid) || []
				return raw.map((jid) => this.conn?.getJid(jid))
			},
			enumerable: true,
		},
		name: {
			/**
			 * Sender display name, preferring the push name.
			 * @returns {string}
			 */
			get() {
				return (!nullish(this.pushName) && this.pushName) || this.conn?.getName(this.sender)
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
				const mtype = this.mediaType
				return this.conn?.downloadM(this.mediaMessage[mtype], mtype.replace(/message/i, ''), saveToFile)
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
				return this.conn?.reply(chatId ? chatId : this.chat, text, this, options)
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
				return this.conn.sendMessage(this.chat, { text, edit: key })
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
				})
			},
		},
		copy: {
			/**
			 * Create a serialized deep copy of this message.
			 * @returns {import('baileys').proto.IWebMessageInfo}
			 */
			value() {
				const M = proto.WebMessageInfo
				return smsg(this.conn, M.create(M.toObject(this)))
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
				)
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
				return this.conn?.copyNForward(jid, this, forceForward, options)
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
				return this.conn?.cMod(jid, this, text, sender, options)
			},
			enumerable: true,
		},
		getQuotedObj: {
			/**
			 * Serialize the quoted message, loading it from the cache when needed.
			 * @returns {import('baileys').proto.IWebMessageInfo | null}
			 */
			value() {
				if (!this.quoted.id) return null
				const q = proto.WebMessageInfo.create(this.conn?.loadMessage(this.quoted.id) || this.quoted.vM)
				return smsg(this.conn, q)
			},
			enumerable: true,
		},
		getQuotedMessage: {
			/**
			 * Alias for {@link getQuotedObj}.
			 * @returns {import('baileys').proto.IWebMessageInfo | null}
			 */
			get() {
				return this.getQuotedObj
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
				})
			},
			enumerable: true,
		},
	})
}

/**
 * Check whether a value is `null` or `undefined`.
 *
 * @param {any} value - Value to inspect.
 * @returns {boolean} `true` for nullish values.
 */
function nullish(value) {
	return !(value !== null && value !== undefined)
}
