import { createDefaultChat, createDefaultSettings, createDefaultUser } from './defaults.js';

/**
 * Ensure a user exists with every default field without overwriting stored values.
 *
 * @param {Record<string, any>} data - Root database data object.
 * @param {string} sender - User JID; only `@s.whatsapp.net` JIDs are normalized.
 * @param {string} [name=''] - Default display name for new users.
 * @returns {Record<string, any> | null} The stored user object, or `null` for unsupported JIDs.
 */
export function ensureUser(data, sender, name = '') {
	if (!sender || !sender.endsWith('@s.whatsapp.net')) return null;
	if (!data.users) data.users = {};

	const existing = data.users[sender];
	data.users[sender] = {
		...createDefaultUser(name),
		...(existing || {}),
	};

	return data.users[sender];
}

/**
 * Ensure a chat or group exists with every default field without overwriting stored values.
 *
 * @param {Record<string, any>} data - Root database data object.
 * @param {string} chat - Chat/group JID.
 * @returns {Record<string, any> | null} The stored chat object, or `null` when no JID is provided.
 */
export function ensureChat(data, chat) {
	if (!chat) return null;
	if (!data.chats) data.chats = {};

	const existing = data.chats[chat];
	data.chats[chat] = {
		...createDefaultChat(),
		...(existing || {}),
	};

	return data.chats[chat];
}

/**
 * Ensure bot settings exist with every default field without overwriting stored values.
 *
 * @param {Record<string, any>} data - Root database data object.
 * @param {string} jid - Bot JID that owns the settings.
 * @returns {Record<string, any> | null} The stored settings object, or `null` when no JID is provided.
 */
export function ensureSettings(data, jid) {
	if (!jid) return null;
	if (!data.settings) data.settings = {};

	const existing = data.settings[jid];
	data.settings[jid] = {
		...createDefaultSettings(),
		...(existing || {}),
	};

	return data.settings[jid];
}

/**
 * Normalize all persistent records needed for one incoming message.
 *
 * @param {Record<string, any>} data - Root database data object.
 * @param {{ sender?: string, chat?: string, isGroup?: boolean, jid?: string, name?: string }} [context] - Message context used to select records.
 * @returns {Record<string, any>} The same database data object after normalization.
 */
export function ensureDatabaseDefaults(data, { sender, chat, isGroup = false, jid, name = '' } = {}) {
	if (!data) return data;

	ensureUser(data, sender, name);
	if (isGroup) ensureChat(data, chat);
	ensureSettings(data, jid);

	return data;
}

/**
 * Normalize the global database for the sender, chat, and bot behind an incoming message.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming message.
 * @param {import('baileys').WASocket} conn - Active WhatsApp connection.
 * @returns {void}
 */
export default function ensureMessageDatabase(m, conn) {
	try {
		if (!global.db?.data) return;
		ensureDatabaseDefaults(global.db.data, {
			sender: m.sender,
			chat: m.chat,
			isGroup: m.isGroup,
			jid: conn?.user?.jid,
			name: m.name,
		});
	} catch (e) {
		console.error(e);
	}
}
