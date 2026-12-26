import { smsg } from './lib/simple.js';
import { format } from 'util';
import { fileURLToPath } from 'url';
import path from 'path';
import { unwatchFile, watchFile } from 'fs';
import chalk from 'chalk';
import ensureMessageDatabase from './lib/database.js';
import printMessage from './lib/print.js';
import { findPrefixMatch, isCommandAccepted, parseCommand } from './lib/matcher.js';
import { debugEvent, debugLog } from './lib/debug.js';

const PLUGIN_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), './plugins');

/**
 * Send a message to every owner marked as a developer.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Message used as the quoting context.
 * @param {import('baileys').WASocket} conn - Active WhatsApp connection.
 * @param {string} text - Error report to deliver.
 * @returns {Promise<void>}
 */
async function notifyDevelopers(m, conn, text) {
	const developers = (global.owner || []).filter(([number, _, isDeveloper]) => isDeveloper && number);

	for (const [jid] of developers) {
		try {
			const data = (await conn.onWhatsApp(jid))[0] || {};
			if (data.exists) await m.reply(text, data.jid);
		} catch (e) {
			console.error(e);
		}
	}
}

/**
 * Handle Baileys `messages.upsert` events and dispatch commands to plugins.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').BaileysEventMap<unknown>['messages.upsert']} chatUpdate
 * @returns {Promise<void>}
 */
export async function handler(chatUpdate) {
	if (!chatUpdate) return;
	debugEvent('messages.upsert', chatUpdate);
	const conn = this;
	conn.pushMessage(chatUpdate.messages).catch(console.error);
	let m = chatUpdate.messages[chatUpdate.messages.length - 1];
	if (!m) return;
	if (global.db.data == null) await global.loadDatabase();
	try {
		m = smsg(conn, m) || m;
		if (!m) return;
		m.exp = 0;
		m.limit = false;
		debugLog('message.parsed', {
			key: m.key,
			chat: m.chat,
			sender: m.sender,
			pushName: m.pushName,
			mtype: m.mtype,
			isGroup: m.isGroup,
			fromMe: m.fromMe,
			isBaileys: m.isBaileys,
			text: m.text,
		});

		if (m.sender.endsWith('@broadcast') || m.sender.endsWith('@newsletter')) return;
		ensureMessageDatabase(m, conn);

		if (typeof m.text !== 'string') m.text = '';

		const isROwner = [conn.decodeJid(conn.user.id), ...(global.owner || []).map(([number]) => number)].map((v) => v.replace(/[^0-9]/g, '') + '@s.whatsapp.net').includes(m.sender);
		const isOwner = isROwner || m.fromMe;
		const isPrems = isROwner || global.db.data.users[m.sender]?.premiumTime > 0;

		const settings = global.db.data.settings[conn.user.jid] || {};
		if (settings.gconly && !m.isGroup && !isOwner && !isPrems) {
			debugLog('message.ignored', { reason: 'gconly', chat: m.chat, sender: m.sender });
			return;
		}
		if (!settings.public && !isOwner && !m.fromMe) {
			debugLog('message.ignored', { reason: 'self-mode', chat: m.chat, sender: m.sender });
			return;
		}

		if (m.isBaileys) {
			debugLog('message.ignored', { reason: 'baileys', chat: m.chat, sender: m.sender, id: m.id });
			return;
		}
		m.exp += Math.ceil(Math.random() * 10);

		let _user = global.db.data.users[m.sender];

		const groupMetadata = (m.isGroup ? (conn.chats[m.chat] || {}).metadata || (await conn.groupMetadata(m.chat).catch(() => null)) : {}) || {};
		const participants = (m.isGroup ? groupMetadata.participants : []) || [];
		const user = (m.isGroup ? participants.find((u) => conn.getJid(u.id) === m.sender) : {}) || {};
		const bot = (m.isGroup ? participants.find((u) => conn.getJid(u.id) == conn.user.jid) : {}) || {};
		const isRAdmin = user?.admin == 'superadmin' || false;
		const isAdmin = isRAdmin || user?.admin == 'admin' || false;
		const isBotAdmin = bot?.admin || false;

		const ___dirname = PLUGIN_DIR;
		for (let name in global.plugins) {
			let plugin = global.plugins[name];
			if (!plugin) continue;
			if (plugin.disabled) continue;
			const __filename = path.join(___dirname, name);
			if (typeof plugin.all === 'function') {
				try {
					await plugin.all.call(conn, m, {
						chatUpdate,
						__dirname: ___dirname,
						__filename,
					});
				} catch (e) {
					console.error(e);
					await notifyDevelopers(m, conn, `*Plugin:* ${name}\n*Sender:* ${m.sender}\n*Chat:* ${m.chat}\n*Command:* ${m.text}\n\n\`\`\`${format(e)}\`\`\``.trim());
				}
			}
			if (plugin.tags && plugin.tags.includes('admin')) {
				continue;
			}

			let _prefix = plugin.customPrefix ? plugin.customPrefix : conn.prefix ? conn.prefix : global.prefix;
			let match = findPrefixMatch(_prefix, m.text);

			if (typeof plugin.before === 'function') {
				if (
					await plugin.before.call(conn, m, {
						match,
						conn,
						participants,
						groupMetadata,
						user,
						bot,
						isROwner,
						isOwner,
						isRAdmin,
						isAdmin,
						isBotAdmin,
						isPrems,
						chatUpdate,
						__dirname: ___dirname,
						__filename,
					})
				)
					continue;
			}

			if (typeof plugin !== 'function') continue;

			const parsed = parseCommand(m.text, match);
			if (!parsed) continue;

			let { usedPrefix, noPrefix, command, args, _args, text } = parsed;
			let fail = plugin.fail || global.dfail;
			if (!isCommandAccepted(command, plugin.command)) continue;

			m.plugin = name;
			debugLog('plugin.dispatch', {
				plugin: name,
				command,
				usedPrefix,
				args: _args,
				chat: m.chat,
				sender: m.sender,
				isGroup: m.isGroup,
				isOwner,
				isROwner,
				isPrems,
				isAdmin,
				isBotAdmin,
			});
			if (!isOwner && (m.chat in global.db.data.chats || m.sender in global.db.data.users)) {
				let chat = global.db.data.chats[m.chat];
				if (path.basename(name) != 'tools-delete.js' && chat?.isBanned) return;
			}

			if (plugin.rowner && plugin.owner && !(isROwner || isOwner)) {
				fail('owner', m, conn);
				continue;
			}
			if (plugin.rowner && !isROwner) {
				fail('rowner', m, conn);
				continue;
			}
			if (plugin.owner && !isOwner) {
				fail('owner', m, conn);
				continue;
			}
			if (plugin.premium && !isPrems) {
				fail('premium', m, conn);
				continue;
			}
			if (plugin.group && !m.isGroup) {
				fail('group', m, conn);
				continue;
			} else if (plugin.botAdmin && !isBotAdmin) {
				fail('botAdmin', m, conn);
				continue;
			} else if (plugin.admin && !isAdmin) {
				fail('admin', m, conn);
				continue;
			}
			if (plugin.private && m.isGroup) {
				fail('private', m, conn);
				continue;
			}
			if (plugin.register == true && _user?.registered !== true) {
				fail('unreg', m, conn);
				continue;
			}

			m.isCommand = true;
			let xp = 'exp' in plugin ? parseInt(plugin.exp) : 17;
			if (xp > 200) m.reply('Cheating -_-');
			else m.exp += xp;

			if (!isPrems && plugin.limit && (_user?.limit ?? 0) < plugin.limit * 1) {
				conn.reply(m.chat, `[❗] Your limit is exhausted, please buy through *${usedPrefix}buy limit*`, m);
				continue;
			}
			if (plugin.level > (_user?.level ?? 0)) {
				conn.reply(m.chat, `[💬] Level ${plugin.level} is required to use this command\n*Your level:* ${_user?.level ?? 0} 📊`, m);
				continue;
			}

			let extra = {
				match,
				usedPrefix,
				noPrefix,
				_args,
				args,
				command,
				text,
				conn,
				participants,
				groupMetadata,
				user,
				bot,
				isROwner,
				isOwner,
				isRAdmin,
				isAdmin,
				isBotAdmin,
				isPrems,
				chatUpdate,
				__dirname: ___dirname,
				__filename,
			};
			const startedAt = Date.now();
			try {
				await plugin.call(conn, m, extra);
				if (!isPrems) m.limit = m.limit || plugin.limit || false;
				debugLog('plugin.done', { plugin: name, command, durationMs: Date.now() - startedAt });
			} catch (e) {
				m.error = e;
				console.error(e);
				debugLog('plugin.error', { plugin: name, command, durationMs: Date.now() - startedAt, error: format(e) });
				if (e) {
					let errorText = format(e);
					if (e.name) {
						await notifyDevelopers(
							m,
							conn,
							`*🗂️ Plugin:* ${m.plugin}\n*👤 Sender:* ${m.sender}\n*💬 Chat:* ${m.chat}\n*💻 Command:* ${usedPrefix}${command} ${args.join(' ')}\n📄 *Error Logs:*\n\n\`\`\`${errorText}\`\`\``.trim()
						);
					}
					m.reply(errorText);
				}
			} finally {
				if (typeof plugin.after === 'function') {
					try {
						await plugin.after.call(conn, m, extra);
					} catch (e) {
						console.error(e);
					}
				}
				if (m.limit) m.reply(+m.limit + ' Limit used ✔️');
			}
			break;
		}
	} catch (e) {
		console.error(e);
	} finally {
		let user,
			stats = global.db.data.stats;

		if (m) {
			if (m.sender && (user = global.db.data.users[m.sender])) {
				user.exp += Number(m.exp || 0);
				user.limit -= Number(m.limit || 0);
			}

			if (m.plugin) {
				const now = Date.now();

				stats[m.plugin] = {
					total: 0,
					success: 0,
					last: 0,
					lastSuccess: 0,
					...stats[m.plugin],
				};

				stats[m.plugin].total++;
				stats[m.plugin].last = now;

				if (!m.error) {
					stats[m.plugin].success++;
					stats[m.plugin].lastSuccess = now;
				}
			}
		}

		try {
			await printMessage(m, this);
		} catch (e) {
			console.log(m, m.quoted, e);
		}
		if (global.db.data.settings[conn.user.jid]?.autoread) await conn.readMessages([m.key]);
	}
}

/**
 * Handle Baileys `group-participants.update` events and send welcome/goodbye/role messages.
 *
 * @this {import('baileys').WASocket}
 * @param {{ id: string, participants: any[], action: string, simulate?: boolean }} event - Group participant update payload.
 * @returns {Promise<void>}
 */
export async function participantsUpdate(event) {
	debugEvent('group-participants.update', event);
	const { id, participants, action, simulate = false } = event;
	const conn = this;
	if (conn.isInit && !simulate) return;
	if (global.db.data == null) await global.loadDatabase();
	let chat = global.db.data.chats[id] || {};
	let text = '';
	const groupMetadata = (conn.chats[id] || {}).metadata || (await conn.groupMetadata(id).catch(() => ({}))) || {};

	switch (action) {
		case 'add':
		case 'remove':
			if (chat.welcome) {
				for (let user of participants) {
					user = conn.getJid(user?.phoneNumber || user.id);
					const thumbnail = await conn.profilePictureUrl(user, 'image', 'buffer');
					text = (action === 'add' ? chat.sWelcome || conn.welcome || 'Welcome, @user!' : chat.sBye || conn.bye || 'Bye, @user!')
						.replace('@user', `@${user.split('@')[0]}`)
						.replace('@subject', conn.getName(id))
						.replace('@desc', groupMetadata.desc || '');
					await conn.adReply(id, text, thumbnail, null, { title: action == 'add' ? '💌 WELCOME' : '🐾 BYE', description: action == 'add' ? 'UGH, ONE MORE BURDEN IN THE GROUP :(' : 'BYE, BURDEN! :)' });
				}
			}
			break;
		case 'promote':
		case 'demote':
			for (let users of participants) {
				let user = conn.getJid(users?.phoneNumber || users.id);
				text = (action === 'promote' ? chat.sPromote || conn.spromote || '@user ```is now Admin```' : chat.sDemote || conn.sdemote || '@user ```is no longer Admin```')
					.replace('@user', '@' + user.split('@')[0])
					.replace('@subject', conn.getName(id))
					.replace('@desc', groupMetadata.desc || '');
				if (chat.detect) conn.sendMessage(id, { text, mentions: conn.parseMention(text) });
			}
			break;
	}
}

/**
 * Handle Baileys `groups.update` events and notify groups whose metadata changed.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').BaileysEventMap<unknown>['groups.update']} groupsUpdate
 * @returns {Promise<void>}
 */
export async function groupsUpdate(groupsUpdate) {
	debugEvent('groups.update', groupsUpdate);
	const conn = this;
	if (global.db.data == null) await global.loadDatabase();

	for (const groupUpdate of groupsUpdate) {
		const id = groupUpdate.id;
		if (!id) continue;
		let chats = global.db.data.chats[id],
			text = '';
		if (!chats?.detect) continue;
		if (groupUpdate.desc) text = (chats.sDesc || conn.sDesc || '```Description has been changed to```\n@desc').replace('@desc', groupUpdate.desc);
		if (groupUpdate.subject) text = (chats.sSubject || conn.sSubject || '```Subject has been changed to```\n@subject').replace('@subject', groupUpdate.subject);
		if (groupUpdate.icon) text = (chats.sIcon || conn.sIcon || '```Icon has been changed to```').replace('@icon', groupUpdate.icon);
		if (groupUpdate.revoke) text = (chats.sRevoke || conn.sRevoke || '```Group link has been changed to```\n@revoke').replace('@revoke', groupUpdate.revoke);
		if (!text) continue;
		await conn.sendMessage(id, { text, mentions: conn.parseMention(text) });
	}
}

/**
 * Handle Baileys `message.delete` events and report deleted messages when enabled.
 *
 * @this {import('baileys').WASocket}
 * @param {import('baileys').proto.IWebMessageInfo} message - Deleted message reference.
 * @returns {Promise<void>}
 */
export async function deleteUpdate(message) {
	debugEvent('message.delete', message);
	try {
		const { fromMe, id, participant } = message;
		if (fromMe) return;
		let msg = this.serializeM(this.loadMessage(id));
		if (!msg) return;
		let chat = global.db.data.chats[msg.chat];
		if (!chat.delete) return;
		await this.reply(
			msg.chat,
			`
Detected that @${participant.split`@`[0]} deleted a message
To disable this feature, type
*.disable delete*
`.trim(),
			msg,
			{
				mentions: [participant],
			}
		);
		this.copyNForward(msg.chat, msg).catch((e) => console.log(e, msg));
	} catch (e) {
		console.error(e);
	}
}

/**
 * Reply with the standard permission failure message for a plugin requirement.
 *
 * @param {string} type - Requirement key such as `owner`, `premium`, or `group`.
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming message to reply to.
 * @param {import('baileys').WASocket} conn - Active WhatsApp connection.
 * @returns {Promise<any> | undefined} The send result when a message is defined.
 */
global.dfail = (type, m, conn) => {
	let msg = {
		rowner: 'Only Developer - This command is only for the bot developer',
		owner: 'Only Owner - This command is only for the bot owner',
		premium: 'Only Premium - This command is only for premium users',
		group: 'Group Chat - This command can only be used inside a group',
		private: 'Private Chat - This command can only be used in a private chat',
		admin: 'Only Admin - This command is only for group admins',
		botAdmin: 'Only Bot Admin - This command can only be used when the bot is an admin',
		unreg: 'Hello there! 👋 You must register in the bot database before using this feature\nTo register, type .register Name.age',
		restrict: 'Restrict - The restrict feature has not been enabled in this chat',
	}[type];
	if (msg) return conn.reply(m.chat, msg, m);
};

let file = global.__filename(import.meta.url, true);
watchFile(file, async () => {
	unwatchFile(file);
	console.log(chalk.redBright("Update 'handler.js'"));
	if (global.reloadHandler) console.log(await global.reloadHandler());
});
