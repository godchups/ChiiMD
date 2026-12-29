import './config.js'

import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'
import { createRequire } from 'module'
import fs from 'fs'
import { spawn } from 'child_process'
import { tmpdir } from 'os'
import { parentPort } from 'worker_threads'
import chalk from 'chalk'
import { fetchLatestWaWebVersion } from 'baileys'

import { paths } from './paths.js'
import { makeWASocket, protoType, serialize } from './lib/simple.js'
import { useAuthState } from './lib/auth-state.js'
import { createDatabaseStore } from './lib/database-store.js'
import { normalizeKind } from './lib/db/driver.js'
import { loadPlugins, reloadPlugin, pluginFilter } from './lib/plugin-loader.js'
import { buildConnectionOptions, createConnectionUpdateHandler } from './lib/connection.js'
import { debugLog, isDebugEnabled } from './lib/debug.js'

/**
 * Resolve a `file://` URL into a filesystem path, or convert a path into a file URL.
 *
 * @param {string} [pathURL=import.meta.url] - File URL or path to convert.
 * @param {boolean} [rmPrefix=process.platform !== 'win32'] - Strip the `file://` prefix when true.
 * @returns {string} The resolved path or URL.
 */
global.__filename = function filename(pathURL = import.meta.url, rmPrefix = process.platform !== 'win32') {
	return rmPrefix ? (/file:\/\/\//.test(pathURL) ? fileURLToPath(pathURL) : pathURL) : pathToFileURL(pathURL).toString()
}

/**
 * Resolve the directory name for a `file://` URL or path.
 *
 * @param {string} pathURL - File URL or path to inspect.
 * @returns {string} The containing directory path.
 */
global.__dirname = function dirname(pathURL) {
	return path.dirname(global.__filename(pathURL, true))
}

/**
 * Create a CommonJS `require` function scoped to a module URL.
 *
 * @param {string} [dir=import.meta.url] - Module URL used as the resolution base.
 * @returns {NodeRequire} A `require` function for that module.
 */
global.__require = function require(dir = import.meta.url) {
	return createRequire(dir)
}

protoType()
serialize()

global.prefix = new RegExp('^[' + '‎xzXZ/!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-'.replace(/[|\\{}[\]()^$+*?.-]/g, '\\$&') + ']')

/**
 * Resolve the effective storage backend configuration from `global.storage`.
 *
 * Falls back to SQLite for every key when `global.storage` is not defined.
 *
 * @returns {{ database: 'sqlite' | 'postgres', auth: 'sqlite' | 'postgres' }}
 */
function resolveStorage() {
	const storage = global.storage || {}
	return {
		database: normalizeKind(storage.database),
		auth: normalizeKind(storage.auth),
	}
}

const storageConfig = global.storage || {}
const storageKind = resolveStorage()

const databaseStore = await createDatabaseStore({
	kind: storageKind.database,
	dbFile: path.join(paths.data, 'database.db'),
	connectionString: storageConfig.connectionString,
	ssl: storageConfig.ssl,
	searchPath: storageConfig.databaseSearchPath,
})

global.db = databaseStore.db
global.loadDatabase = () => databaseStore.load()
await databaseStore.load()

if (storageKind.database === 'postgres' || storageKind.auth === 'postgres') {
	const usingPostgres = [storageKind.database === 'postgres' ? 'data' : null, storageKind.auth === 'postgres' ? 'auth' : null].filter(Boolean)
	console.log(chalk.cyan(`[DB] Using PostgreSQL for: ${usingPostgres.join(', ')}`))
}

const authState = await useAuthState({
	kind: storageKind.auth,
	folder: paths.sessions,
	connectionString: storageConfig.connectionString,
	ssl: storageConfig.ssl,
	searchPath: storageConfig.authSearchPath,
})
const { state, saveCreds, close: closeAuthState } = authState
const { version } = await fetchLatestWaWebVersion()
const connectionOptions = buildConnectionOptions({
	state,
	version,
	getChats: () => global.conn?.chats || {},
})

global.conn = makeWASocket(connectionOptions)

if (isDebugEnabled()) {
	debugLog('boot', 'Debug mode aktif: logging detail & raw event dimulai', {
		debug: global.debug,
		envDEBUG: process.env.DEBUG,
		envKYOO_DEBUG: process.env.KYOO_DEBUG,
		argv: process.argv,
	})
}

if (!global.conn.authState.creds.registered) {
	console.log(chalk.bgWhite(chalk.blue('Generating code...')))
	setTimeout(async () => {
		try {
			let code = await global.conn.requestPairingCode(global.pairingNumber)
			code = code?.match(/.{1,4}/g)?.join('-') || code
			console.log(chalk.black(chalk.bgGreen('Your Pairing Code : ')), chalk.black(chalk.white(code)))
		} catch (e) {
			console.log(e)
			fs.rmSync(paths.sessions, { recursive: true, force: true })
			parentPort?.postMessage('restart')
		}
	}, 3000)
}

const autoSaveTimer = databaseStore.startAutoSave({
	intervalMs: 5000,
	onTick: () => {
		if ((global.support || {}).find) {
			;[tmpdir(), 'tmp'].forEach((filename) => spawn('find', [filename, '-amin', '3', '-type', 'f', '-delete']))
		}
	},
})

const connectionUpdate = createConnectionUpdateHandler({
	getConn: () => global.conn,
	reloadHandler: (restart) => global.reloadHandler(restart),
	restart: () => parentPort?.postMessage('restart'),
	removeSession: () => fs.rmSync(paths.sessions, { recursive: true, force: true }),
	exit: (code) => process.exit(code),
})

let isInit = true
let handlerModule = await import('./handler.js')
let boundEvents = []
let callUpdateHandler = null

/**
 * Detach all listeners registered by {@link global.reloadHandler} from the current socket.
 *
 * @returns {void}
 */
function detachEvents() {
	if (!global.conn?.ev) return
	for (const [event, listener] of boundEvents) {
		try {
			global.conn.ev.off(event, listener)
		} catch {}
	}
	boundEvents = []
	if (callUpdateHandler) {
		try {
			global.conn.ev.off('call', callUpdateHandler)
		} catch {}
		callUpdateHandler = null
	}
}

/**
 * Reload the message handler module and bind its functions to the active connection.
 *
 * @param {boolean} [restatConn] - When true, recreate the Baileys socket before rebinding events.
 * @returns {Promise<boolean>} Resolves to `true` once the handler is bound.
 */
global.reloadHandler = async function reloadHandler(restatConn) {
	debugLog('handler.reload', { restatConn: Boolean(restatConn) })
	try {
		const Handler = await import(`./handler.js?update=${Date.now()}`).catch(console.error)
		if (Handler && Object.keys(Handler).length) handlerModule = Handler
	} catch (e) {
		console.error(e)
	}

	if (restatConn) {
		const oldChats = global.conn.chats
		detachEvents()
		try {
			global.conn.ws.close()
		} catch {}
		global.conn.ev.removeAllListeners()
		global.conn = makeWASocket(connectionOptions, { chats: oldChats })
		isInit = true
		callUpdateHandler = null
	}

	if (!isInit) detachEvents()

	const conn = global.conn
	conn.welcome =
		'✦━━━━━━[ *WELCOME* ]━━━━━━✦\n\n┏––––––━━━━━━━━•\n│⫹⫺ @subject\n┣━━━━━━━━┅┅┅\n│( 👋 Hello @user)\n├[ *INTRO* ]—\n│ *Name:* \n│ *Age:* \n│ *Gender:*\n┗––––––━━┅┅┅\n\n––––––┅┅ *DESCRIPTION* ┅┅––––––\n@desc'
	conn.bye = '✦━━━━━━[ *GOOD BYE* ]━━━━━━✦\nGoodbye *@user* 👋( ╹▽╹ )'
	conn.spromote = '@user is now an admin!'
	conn.sdemote = '@user is no longer an admin!'
	conn.sDesc = 'Description has been changed to \n@desc'
	conn.sSubject = 'Group subject has been changed to \n@subject'
	conn.sIcon = 'Group icon has been changed!'
	conn.sRevoke = 'Group link has been changed to \n@revoke'

	conn.handler = handlerModule.handler.bind(conn)
	conn.participantsUpdate = handlerModule.participantsUpdate.bind(conn)
	conn.groupsUpdate = handlerModule.groupsUpdate.bind(conn)
	conn.onDelete = handlerModule.deleteUpdate.bind(conn)
	conn.connectionUpdate = connectionUpdate.bind(conn)
	conn.credsUpdate = async (...args) => {
		debugLog('event:creds.update', 'credentials updated')
		return saveCreds.apply(conn, args)
	}

	callUpdateHandler = async (calls) => {
		debugLog('event:call', calls)
		for (const call of calls) {
			const { id, from, status } = call
			const settings = global.db.data.settings[conn.user.jid]
			if (status === 'offer' && settings?.anticall) {
				await conn.rejectCall(id, from)
				console.log('Rejecting call from', from)
			}
		}
	}

	boundEvents = [
		['call', callUpdateHandler],
		['messages.upsert', conn.handler],
		['group-participants.update', conn.participantsUpdate],
		['groups.update', conn.groupsUpdate],
		['message.delete', conn.onDelete],
		['connection.update', conn.connectionUpdate],
		['creds.update', conn.credsUpdate],
	]

	for (const [event, listener] of boundEvents) conn.ev.on(event, listener)

	isInit = false
	return true
}

const pluginFolder = paths.plugins
global.plugins = {}

/**
 * Format a timestamp as a human-readable relative age.
 *
 * @param {string | number | Date} time - Timestamp to compare with the current time.
 * @returns {string} Relative time text such as `5 minutes ago` or `2 years ago`.
 */
function toTime(time) {
	const ts = new Date(time).getTime()
	const now = Date.now()
	const diff = Math.floor((now - ts) / 1000)

	const minutes = Math.floor(diff / 60)
	const hours = Math.floor(diff / 3600)
	const days = Math.floor(diff / 86400)
	const months = Math.floor(diff / 2592000)
	const years = Math.floor(diff / 31536000)

	if (diff < 60) return `${diff} seconds ago`
	if (minutes < 60) return `${minutes} minutes ago`
	if (hours < 24) return `${hours} hours ago`
	if (days < 30) return `${days} days ago`
	if (months < 12) return `${months} months ago`
	return `${years} years ago`
}

/**
 * Fetch and reply with metadata for the KyooBot GitHub repository.
 *
 * @param {import('baileys').proto.IWebMessageInfo} m - Incoming command message.
 * @returns {Promise<any>} Resolves when the reply has been sent.
 */
async function script(m) {
	try {
		const raw = await fetch('https://api.github.com/repos/godchups/KyooBot')
		if (!raw.ok) return m.reply('Failed to Get Repository Info')
		const res = await raw.json()

		m.reply(`*Script Information*\n
✨ *Name:* ${res.name}
👤 *Owner:* ${res.owner.login ?? '-'}
⭐ *Star:* ${res.stargazers_count ?? 0}
🍴 *Forks:* ${res.forks ?? 0}
📅 *Created since:* ${toTime(res.created_at)}
♻️ *Last update:* ${toTime(res.updated_at)}
🚀 *Last publish:* ${toTime(res.pushed_at)}
🔗 *Link:* ${res.html_url}
`)
	} catch (err) {
		console.error(err)
		return m.reply('Please try again later.')
	}
}

script.help = ['script']
script.tags = ['info']
script.command = ['sc', 'script', 'esce']
global.plugins['__Sc__By__AgusXzz__'] = script

try {
	const loadedPlugins = await loadPlugins({
		pluginFolder,
		filter: pluginFilter,
		logger: global.conn.logger,
	})
	Object.assign(global.plugins, loadedPlugins)
	console.log(`Successfully Loaded ${Object.keys(global.plugins).length} Plugins`)
} catch (e) {
	console.error(e)
}

/**
 * Reload one plugin when a file in the plugins directory (or any subfolder) changes.
 *
 * @param {string} _ev - Watch event name, ignored.
 * @param {string} filename - Relative path of the changed plugin file.
 * @returns {Promise<void>}
 */
global.reload = async (_ev, filename) => {
	if (!filename) return
	global.plugins = await reloadPlugin({
		filename,
		pluginFolder,
		plugins: global.plugins,
		filter: pluginFilter,
		logger: global.conn.logger,
	})
}
Object.freeze(global.reload)
fs.watch(pluginFolder, { recursive: true }, global.reload)

await global.reloadHandler()

/**
 * Detect optional external binaries and expose the result through `global.support`.
 *
 * @returns {Promise<void>}
 */
async function _quickTest() {
	const results = await Promise.all(
		[
			spawn('ffmpeg'),
			spawn('ffprobe'),
			spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-filter_complex', 'color', '-frames:v', '1', '-f', 'webp', '-']),
			spawn('convert'),
			spawn('magick'),
			spawn('gm'),
			spawn('find', ['--version']),
		].map(
			(p) =>
				new Promise((resolve) => {
					p.on('error', () => resolve(false))
					p.on('close', (code) => resolve(code !== 127))
				})
		)
	)
	const [ffmpeg, ffprobe, ffmpegWebp, convert, magick, gm, find] = results
	const support = (global.support = {
		ffmpeg,
		ffprobe,
		ffmpegWebp,
		convert,
		magick,
		gm,
		find,
	})
	Object.freeze(global.support)

	if (!support.ffmpeg) global.conn.logger.warn('Please install ffmpeg for sending videos (apt install ffmpeg)')
	if (support.ffmpeg && !support.ffmpegWebp) global.conn.logger.warn('Stickers may not animated without libwebp on ffmpeg (--enable-ibwebp while compiling ffmpeg)')
	if (!support.convert && !support.magick && !support.gm) global.conn.logger.warn('Stickers may not work without imagemagick if libwebp on ffmpeg doesnt isntalled (apt install imagemagick)')
}

_quickTest()
	.then(() => global.conn.logger.info('☑️ Quick Test Done'))
	.catch(console.error)

let closed = false

/**
 * Stop the auto-save timer and close the database and auth-state connections.
 *
 * On SIGINT/SIGTERM the pending write is flushed before the process exits.
 * The synchronous `exit` handler only schedules a final save because async
 * work cannot complete during teardown.
 *
 * @param {{ flush?: boolean }} [options={}] - When true, await the final save and closures.
 * @returns {Promise<void>}
 */
async function closeDB({ flush = false } = {}) {
	if (closed) return
	closed = true
	try {
		clearInterval(autoSaveTimer)
		if (flush) await databaseStore.save().catch((e) => console.error(e))
		await databaseStore.close()
		await closeAuthState?.()
		console.log('Database closed')
	} catch (e) {
		console.error(e)
	}
}

process.on('uncaughtException', console.error)
process.on('exit', () => {
	databaseStore.save().catch(() => {})
})
process.on('SIGINT', () => {
	closeDB({ flush: true }).finally(() => process.exit(0))
})
process.on('SIGTERM', () => {
	closeDB({ flush: true }).finally(() => process.exit(0))
})
