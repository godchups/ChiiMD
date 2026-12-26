/**
 * Bind Baileys chat, contact, group, and presence events to the connection cache.
 *
 * @param {import('baileys').WASocket | import('baileys').WALegacySocket} conn - WhatsApp connection whose `chats` cache is maintained.
 * @returns {void}
 */
function bind(conn) {
	if (!conn.chats) conn.chats = {}

	/**
	 * Merge contact/group updates into the connection chat cache.
	 *
	 * @param {import('baileys').Contact[] | { contacts: import('baileys').Contact[] }} contacts - Contact list or wrapped contact payload.
	 * @returns {void}
	 */
	function updateNameToDb(contacts) {
		if (!contacts) return
		try {
			contacts = contacts.contacts || contacts
			for (const contact of contacts) {
				const id = conn.decodeJid(contact.id)
				if (!id || id === 'status@broadcast') continue
				const existing = conn.chats[id] || { ...contact, id }
				conn.chats[id] = {
					...existing,
					...{
						...contact,
						id,
						...(id.endsWith('@g.us')
							? { subject: contact.subject || contact.name || existing.subject || '' }
							: { name: contact.notify || contact.name || existing.name || existing.notify || '' }),
					},
				}
			}
		} catch (e) {
			console.error(e)
		}
	}

	conn.ev.on('contacts.upsert', updateNameToDb)
	conn.ev.on('groups.update', updateNameToDb)
	conn.ev.on('contacts.set', updateNameToDb)

	conn.ev.on('chats.set', async ({ chats }) => {
		try {
			for (let { id, name, readOnly } of chats) {
				id = conn.decodeJid(id)
				if (!id || id === 'status@broadcast') continue
				const isGroup = id.endsWith('@g.us')
				const chat = (conn.chats[id] ||= { id })
				chat.isChats = !readOnly
				if (name) chat[isGroup ? 'subject' : 'name'] = name
				if (isGroup) {
					const metadata = await conn.groupMetadata(id).catch(() => null)
					if (name || metadata?.subject) chat.subject = name || metadata.subject
					if (!metadata) continue
					chat.metadata = metadata
				}
			}
		} catch (e) {
			console.error(e)
		}
	})

	conn.ev.on('group-participants.update', async ({ id, participants, action }) => {
		if (!id) return
		id = conn.decodeJid(id)
		if (id === 'status@broadcast') return

		const chat = (conn.chats[id] ||= { id })
		chat.isChats = true

		let metadata = chat.metadata
		if (!metadata) {
			try {
				metadata = await conn.groupMetadata(id)
				chat.metadata = metadata
				chat.subject = metadata.subject
			} catch (e) {
				console.error('Failed to fetch group metadata:', e)
				return
			}
		}
		if (!metadata.participants) metadata.participants = []

		const normalizedParticipants = participants.map((participant) => (typeof participant === 'string' ? { id: participant } : participant))

		switch (action) {
			case 'add':
			case 'revoked_membership_requests':
				for (const p of normalizedParticipants) {
					if (!metadata.participants.find((x) => x.id === p.id)) metadata.participants.push(p)
				}
				break

			case 'promote':
			case 'demote':
				for (const p of normalizedParticipants) {
					const target = metadata.participants.find((x) => x.id === p.id)
					if (target) target.admin = action === 'promote' ? 'admin' : null
				}
				break

			case 'remove':
				metadata.participants = metadata.participants.filter((a) => !normalizedParticipants.find((b) => b.id === a.id))
				break
		}
	})

	conn.ev.on('groups.update', (updates) => {
		for (const update of updates) {
			const id = conn.decodeJid(update.id)
			if (!id || id === 'status@broadcast' || !id.endsWith('@g.us')) continue
			const chat = (conn.chats[id] ||= { id })
			chat.isChats = true
			chat.metadata = {
				...(chat.metadata || {}),
				...update,
			}
			if (update.subject) chat.subject = update.subject
		}
	})

	conn.ev.on('chats.upsert', (payload) => {
		try {
			const items = Array.isArray(payload) ? payload : [payload]
			for (const item of items) {
				const { id } = item || {}
				if (!id || id === 'status@broadcast') continue
				conn.chats[id] = { ...(conn.chats[id] || {}), ...item, isChats: true }
				if (id.endsWith('@g.us')) conn.insertAllGroup().catch(() => null)
			}
		} catch (e) {
			console.error(e)
		}
	})

	conn.ev.on('presence.update', async ({ id, presences }) => {
		try {
			const sender = Object.keys(presences)[0] || id
			const decodedSender = conn.decodeJid(sender)
			const presence = presences[sender]?.lastKnownPresence || 'composing'
			const chat = (conn.chats[decodedSender] ||= { id: sender })
			chat.presences = presence
			if (id.endsWith('@g.us') && !conn.chats[id]) conn.chats[id] = { id }
		} catch (e) {
			console.error(e)
		}
	})
}

export default {
	bind,
}
