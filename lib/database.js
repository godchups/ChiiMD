import { createDefaultChat, createDefaultSettings, createDefaultUser } from './defaults.js';

/**
 * Ensure the user exists in the database and has every default field.
 * Stored fields are not overwritten; new fields from the schema are added.
 *
 * @param {Record<string, any>} data
 * @param {string} sender
 * @param {string} [name]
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
 * Ensure the chat/group exists in the database and has every default field.
 *
 * @param {Record<string, any>} data
 * @param {string} chat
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
 * Ensure the bot settings exist in the database and have every default field.
 *
 * @param {Record<string, any>} data
 * @param {string} jid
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
 * Normalize persistent data for one incoming message.
 *
 * @param {Record<string, any>} data
 * @param {{ sender?: string, chat?: string, isGroup?: boolean, jid?: string, name?: string }} context
 */
export function ensureDatabaseDefaults(data, { sender, chat, isGroup = false, jid, name = '' } = {}) {
	if (!data) return data;

	ensureUser(data, sender, name);
	if (isGroup) ensureChat(data, chat);
	ensureSettings(data, jid);

	return data;
}

/**
 * Legacy handler called from `handler.js`.
 *
 * @param {any} m
 * @param {any} conn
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
