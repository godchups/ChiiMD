import './config.js';

import path, { join } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import { createRequire } from 'module';
import fs from 'fs';
import { spawn } from 'child_process';
import { tmpdir } from 'os';
import { parentPort } from 'worker_threads';
import { makeWASocket, protoType, serialize } from './lib/simple.js';
import chalk from 'chalk';
import { fetchLatestWaWebVersion } from 'baileys';

import useSQLiteAuthState from './lib/useSQLite.js';
import { createDatabaseStore } from './lib/database-store.js';
import { loadPlugins, reloadPlugin, pluginFilter } from './lib/plugin-loader.js';
import { buildConnectionOptions, createConnectionUpdateHandler } from './lib/connection.js';

global.__filename = function filename(pathURL = import.meta.url, rmPrefix = process.platform !== 'win32') {
	return rmPrefix ? (/file:\/\/\//.test(pathURL) ? fileURLToPath(pathURL) : pathURL) : pathToFileURL(pathURL).toString();
};
global.__dirname = function dirname(pathURL) {
	return path.dirname(global.__filename(pathURL, true));
};
global.__require = function require(dir = import.meta.url) {
	return createRequire(dir);
};

protoType();
serialize();

const __dirname = global.__dirname(import.meta.url);

global.prefix = new RegExp('^[' + '‎xzXZ/!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-'.replace(/[|\\{}[\]()^$+*?.-]/g, '\\$&') + ']');

// ---------------------------------------------------------------------------
// Database
// ---------------------------------------------------------------------------
const databaseStore = createDatabaseStore({
	dbFile: path.resolve('./data/database.db'),
});

global.db = databaseStore.db;
global.loadDatabase = () => databaseStore.load();
databaseStore.load();

// ---------------------------------------------------------------------------
// WhatsApp connection
// ---------------------------------------------------------------------------
const authState = await useSQLiteAuthState('sessions');
const { state, saveCreds, close: closeAuthState } = authState;
const { version } = await fetchLatestWaWebVersion();
const connectionOptions = buildConnectionOptions({
	state,
	version,
	getChats: () => global.conn?.chats || {},
});

global.conn = makeWASocket(connectionOptions);

if (!conn.authState.creds.registered) {
	console.log(chalk.bgWhite(chalk.blue('Generating code...')));
	setTimeout(async () => {
		try {
			let code = await conn.requestPairingCode(global.pairingNumber);
			code = code?.match(/.{1,4}/g)?.join('-') || code;
			console.log(chalk.black(chalk.bgGreen(`Your Pairing Code : `)), chalk.black(chalk.white(code)));
		} catch (e) {
			console.log(e);
			fs.rmSync('./sessions', { recursive: true, force: true });
			parentPort?.postMessage('restart');
		}
	}, 3000);
}

const autoSaveTimer = databaseStore.startAutoSave({
	intervalMs: 5000,
	onTick: () => {
		if ((global.support || {}).find) {
			const tmp = [tmpdir(), 'tmp'];
			tmp.forEach((filename) => spawn('find', [filename, '-amin', '3', '-type', 'f', '-delete']));
		}
	},
});

const connectionUpdate = createConnectionUpdateHandler({
	getConn: () => global.conn,
	reloadHandler: (restart) => global.reloadHandler(restart),
	restart: () => parentPort?.postMessage('restart'),
	removeSession: () => fs.rmSync('./sessions', { recursive: true, force: true }),
	exit: (code) => process.exit(code),
});

// ---------------------------------------------------------------------------
// Handler & plugins
// ---------------------------------------------------------------------------
let isInit = true;
let callUpdateHandler = null;
let handler = await import('./handler.js');

global.reloadHandler = async function (restatConn) {
	try {
		const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error);
		if (Object.keys(Handler || {}).length) handler = Handler;
	} catch (e) {
		console.error(e);
	}
	if (restatConn) {
		const oldChats = global.conn.chats;
		try {
			global.conn.ws.close();
		} catch {}
		global.conn.ev.removeAllListeners();
		global.conn = makeWASocket(connectionOptions, { chats: oldChats });
		isInit = true;
		callUpdateHandler = null;
	}
	if (!isInit) {
		conn.ev.off('messages.upsert', conn.handler);
		conn.ev.off('group-participants.update', conn.participantsUpdate);
		conn.ev.off('groups.update', conn.groupsUpdate);
		conn.ev.off('message.delete', conn.onDelete);
		conn.ev.off('connection.update', conn.connectionUpdate);
		conn.ev.off('creds.update', conn.credsUpdate);
		if (callUpdateHandler) conn.ev.off('call', callUpdateHandler);
	}

	conn.welcome =
		'✦━━━━━━[ *WELCOME* ]━━━━━━✦\n\n┏––––––━━━━━━━━•\n│⫹⫺ @subject\n┣━━━━━━━━┅┅┅\n│( 👋 Hello @user)\n├[ *INTRO* ]—\n│ *Name:* \n│ *Age:* \n│ *Gender:*\n┗––––––━━┅┅┅\n\n––––––┅┅ *DESCRIPTION* ┅┅––––––\n@desc';
	conn.bye = '✦━━━━━━[ *GOOD BYE* ]━━━━━━✦\nGoodbye *@user* 👋( ╹▽╹ )';
	conn.spromote = '@user is now an admin!';
	conn.sdemote = '@user is no longer an admin!';
	conn.sDesc = 'Description has been changed to \n@desc';
	conn.sSubject = 'Group subject has been changed to \n@subject';
	conn.sIcon = 'Group icon has been changed!';
	conn.sRevoke = 'Group link has been changed to \n@revoke';
	conn.handler = handler.handler.bind(global.conn);
	conn.participantsUpdate = handler.participantsUpdate.bind(global.conn);
	conn.groupsUpdate = handler.groupsUpdate.bind(global.conn);
	conn.onDelete = handler.deleteUpdate.bind(global.conn);
	conn.connectionUpdate = connectionUpdate.bind(global.conn);
	conn.credsUpdate = saveCreds.bind(global.conn);

	callUpdateHandler = async (calls) => {
		for (const call of calls) {
			const { id, from, status } = call;
			const settings = global.db.data.settings[conn.user.jid];
			if (status === 'offer' && settings.anticall) {
				await conn.rejectCall(id, from);
				console.log('Rejecting call from', from);
			}
		}
	};
	conn.ev.on('call', callUpdateHandler);

	conn.ev.on('messages.upsert', conn.handler);
	conn.ev.on('group-participants.update', conn.participantsUpdate);
	conn.ev.on('groups.update', conn.groupsUpdate);
	conn.ev.on('message.delete', conn.onDelete);
	conn.ev.on('connection.update', conn.connectionUpdate);
	conn.ev.on('creds.update', conn.credsUpdate);
	isInit = false;
	return true;
};

const pluginFolder = join(__dirname, 'plugins');
global.plugins = {};

function toTime(time) {
	const ts = new Date(time).getTime();
	const now = Date.now();
	const diff = Math.floor((now - ts) / 1000);

	const minutes = Math.floor(diff / 60);
	const hours = Math.floor(diff / 3600);
	const days = Math.floor(diff / 86400);
	const months = Math.floor(diff / 2592000);
	const years = Math.floor(diff / 31536000);

	if (diff < 60) return `${diff} seconds ago`;
	if (minutes < 60) return `${minutes} minutes ago`;
	if (hours < 24) return `${hours} hours ago`;
	if (days < 30) return `${days} days ago`;
	if (months < 12) return `${months} months ago`;
	return `${years} years ago`;
}

async function script(m) {
	try {
		const raw = await fetch('https://api.github.com/repos/AgusXzz/ChiiMD');
		if (!raw.ok) return m.reply('Failed to Get Repository Info');
		const res = await raw.json();

		m.reply(`*Script Information*\n
✨ *Name:* ${res.name}
👤 *Owner:* ${res.owner.login ?? '-'}
⭐ *Star:* ${res.stargazers_count ?? 0}
🍴 *Forks:* ${res.forks ?? 0}
📅 *Created since:* ${toTime(res.created_at)}
♻️ *Last update:* ${toTime(res.updated_at)}
🚀 *Last publish:* ${toTime(res.pushed_at)}
🔗 *Link:* ${res.html_url}
`);
	} catch (err) {
		console.error(err);
		return m.reply('Please try again later.');
	}
}

script.help = ['script'];
script.tags = ['info'];
script.command = ['sc', 'script', 'esce'];
global.plugins['__Sc__By__AgusXzz__'] = script;

try {
	const loadedPlugins = await loadPlugins({
		pluginFolder,
		filter: pluginFilter,
		logger: conn.logger,
	});
	Object.assign(global.plugins, loadedPlugins);
	console.log(`Successfully Loaded ${Object.keys(global.plugins).length} Plugins`);
} catch (e) {
	console.error(e);
}

global.reload = async (_ev, filename) => {
	global.plugins = await reloadPlugin({
		filename,
		pluginFolder,
		plugins: global.plugins,
		filter: pluginFilter,
		logger: conn.logger,
	});
};
Object.freeze(global.reload);
fs.watch(pluginFolder, global.reload);

await global.reloadHandler();

async function _quickTest() {
	let test = await Promise.all(
		[
			spawn('ffmpeg'),
			spawn('ffprobe'),
			spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-filter_complex', 'color', '-frames:v', '1', '-f', 'webp', '-']),
			spawn('convert'),
			spawn('magick'),
			spawn('gm'),
			spawn('find', ['--version']),
		].map((p) => {
			return Promise.race([
				new Promise((resolve) => {
					p.on('close', (code) => {
						resolve(code !== 127);
					});
				}),
				new Promise((resolve) => {
					p.on('error', (_) => resolve(false));
				}),
			]);
		})
	);
	let [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = test;
	let s = (global.support = {
		ffmpeg,
		ffprobe,
		ffmpegWebp,
		convert,
		magick,
		gm,
		find,
	});
	Object.freeze(global.support);

	if (!s.ffmpeg) conn.logger.warn('Please install ffmpeg for sending videos (apt install ffmpeg)');
	if (s.ffmpeg && !s.ffmpegWebp) conn.logger.warn('Stickers may not animated without libwebp on ffmpeg (--enable-ibwebp while compiling ffmpeg)');
	if (!s.convert && !s.magick && !s.gm) conn.logger.warn('Stickers may not work without imagemagick if libwebp on ffmpeg doesnt isntalled (apt install imagemagick)');
}

_quickTest()
	.then(() => conn.logger.info('☑️ Quick Test Done'))
	.catch(console.error);

function closeDB() {
	try {
		clearInterval(autoSaveTimer);
		databaseStore.close();
		closeAuthState?.();
		console.log('Database closed');
	} catch (e) {
		console.error(e);
	}
}
process.on('uncaughtException', console.error);
process.on('exit', closeDB);
process.on('SIGINT', closeDB);
process.on('SIGTERM', closeDB);
