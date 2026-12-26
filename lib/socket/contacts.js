import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import PhoneNumber from 'awesome-phonenumber'
import { areJidsSameUser, getBinaryNodeChild } from 'baileys'

const AVATAR_FALLBACK_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../assets/avatar_contact.png')
const DEFAULT_AVATAR_URL = 'https://telegra.ph/file/24fa902ead26340f3df2c.png'

/**
 * Create the contact and identity related socket helpers.
 *
 * @param {import('baileys').WASocket} conn - WhatsApp connection being extended.
 * @returns {{ profilePictureUrl: Function, getJid: Function, parseMention: Function, getName: Function }} Contact helpers.
 */
export function createContactMethods(conn) {
	/**
	 * Fetch a profile picture URL or buffer, falling back to a default image.
	 *
	 * @param {string} jid - User or group JID.
	 * @param {string} [type='image'] - Picture type accepted by Baileys.
	 * @param {'url' | 'buffer' | string} [query='url'] - Requested result format.
	 * @returns {Promise<string | Buffer | undefined>} The picture URL, buffer, or fallback asset.
	 */
	async function profilePictureUrl(jid, type = 'image', query = 'url') {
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
			)
			const child = getBinaryNodeChild(result, 'picture')
			return child?.content || child?.attrs?.url
		} catch {
			return query == 'buffer' ? fs.readFileSync(AVATAR_FALLBACK_PATH) : DEFAULT_AVATAR_URL
		}
	}

	/**
	 * Resolve a `@lid` JID to its phone-number JID using chat metadata, with an hourly cache.
	 *
	 * @param {string} sender - JID to resolve.
	 * @returns {string | null} The resolved JID, or the input when no mapping is known.
	 */
	function getJid(sender) {
		sender = conn.decodeJid(sender)
		if (!sender?.endsWith('@lid')) return sender

		const cached = conn.isLid.get(sender)
		if (cached) return cached

		for (const chat of Object.values(conn.chats)) {
			const user = chat?.metadata?.participants?.find((p) => p.lid === sender || p.id === sender)
			if (user) {
				const jid = user.phoneNumber || user.jid || user.id
				conn.isLid.set(sender, jid)
				return jid
			}
		}

		return sender
	}

	/**
	 * Extract mentioned JIDs from message text, resolving known LID mappings.
	 *
	 * @param {string} text - Text containing `@number` mentions.
	 * @returns {string[]} Unique mentioned JIDs.
	 */
	function parseMention(text) {
		if (!text) return []

		const matches = [...text.matchAll(/@([0-9]{5,16}|0)/g)].map((m) => m[1])
		const out = []

		for (const id of matches) {
			if (id.length < 10) continue
			const lid = `${id}@lid`
			const jid = conn.getJid(lid)

			if (conn.isLid.has(lid)) out.push(lid)
			else if (jid && jid !== lid && jid.includes(id)) out.push(jid)
			else out.push(`${id}@s.whatsapp.net`)
		}

		return [...new Set(out)]
	}

	/**
	 * Resolve a display name for a contact or group from the chat cache.
	 *
	 * @param {string} [jid=''] - Contact or group JID.
	 * @param {boolean} [withoutContact=false] - Skip contact names when true.
	 * @returns {string} Display name, subject, verified name, or formatted phone number.
	 */
	function getName(jid = '', withoutContact = false) {
		jid = conn.getJid(jid) || ''
		withoutContact = conn.withoutContact || withoutContact
		let v

		if (jid.endsWith('@g.us')) {
			v = conn.chats[jid] || {}
			if (!(v.name || v.subject)) {
				v = (conn.chats[jid] || {}).metadata || {}
			}
			return v.name || v.subject || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
		}

		v = jid === '0@s.whatsapp.net' ? { jid, vname: 'WhatsApp' } : areJidsSameUser(jid, conn.user.jid) ? conn.user : conn.chats[jid] || {}
		return (!withoutContact && v.name) || v.subject || v.vname || v.notify || v.verifiedName || PhoneNumber('+' + jid.replace('@s.whatsapp.net', '')).getNumber('international')
	}

	return { profilePictureUrl, getJid, parseMention, getName }
}
