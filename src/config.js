import { watchFile, unwatchFile } from 'fs'
import chalk from 'chalk'
import { fileURLToPath, pathToFileURL } from 'url'
import { parseDebugFlag } from './lib/debug.js'

global.debug = process.argv.includes('--debug') || parseDebugFlag(process.env.DEBUG) || parseDebugFlag(process.env.KYOO_DEBUG)

global.pairingNumber = 6285185985868
global.owner = [['6287894187673', 'GODChups', true]]

global.namebot = 'KyooBot - MD'
global.author = 'Agus'
global.source = 'https://chat.whatsapp.com/LF76mRDRwLlI4pdbMi0d5A?mode=hqrc'

global.wait = 'Loading...'
global.error = 'An Error Occurred...'

global.payment = {
	slug: 'kilersbotz',
	apikey: 'bWDO2M8GcfruzXscdKNQJC3vw8Y8PV13',
	expired: 30,
}

global.stickpack = 'Created By'
global.stickauth = global.namebot

global.multiplier = 38

/**
 * Storage backend configuration.
 *
 * Both the bot data (`data/database.db`) and the WhatsApp auth state
 * (`sessions/auth.db`) can be persisted in SQLite or PostgreSQL.
 *
 * - `database` / `auth`: `'sqlite'` (default) or `'postgres'`.
 * - `connectionString`: PostgreSQL URL, for example
 *   `postgres://user:pass@localhost:5432/chiimd`. When omitted, the `pg`
 *   driver falls back to the standard `PG*` / `DATABASE_URL` env variables.
 *   Different logical databases can share one URL by supplying distinct
 *   `databaseSearchPath` / `authSearchPath` values below.
 * - `ssl`: Force TLS on/off. When omitted it is enabled automatically for
 *   connection strings containing `sslmode=require`.
 * - `databaseSearchPath` / `authSearchPath`: PostgreSQL schema to isolate the
 *   bot data vs auth tables when both use the same database.
 */
global.storage = {
	database: 'sqlite',
	auth: 'sqlite',
	connectionString: process.env.DATABASE_URL || '',
	ssl: undefined,
	databaseSearchPath: undefined,
	authSearchPath: undefined,
}

const RPG_EMOTICONS = Object.freeze({
	level: '📊',
	limit: '🎫',
	health: '❤️',
	stamina: '🔋',
	exp: '✨',
	money: '💹',
	bank: '🏦',
	potion: '🥤',
	diamond: '💎',
	common: '📦',
	uncommon: '🛍️',
	mythic: '🎁',
	legendary: '🗃️',
	superior: '💼',
	pet: '🔖',
	trash: '🗑',
	armor: '🥼',
	sword: '⚔️',
	pickaxe: '⛏️',
	fishingrod: '🎣',
	wood: '🪵',
	rock: '🪨',
	string: '🕸️',
	horse: '🐴',
	cat: '🐱',
	dog: '🐶',
	fox: '🦊',
	petFood: '🍖',
	iron: '⛓️',
	gold: '🪙',
	emerald: '❇️',
	upgrader: '🧰',
})

const RPG_EMOTICON_PATTERNS = Object.entries(RPG_EMOTICONS).map(([key, emoji]) => [new RegExp(key, 'gi'), emoji])

global.rpg = {
	/**
	 * Resolve the first known RPG resource keyword in a text string to its emoji.
	 *
	 * @param {string} string - Text to scan for a resource keyword.
	 * @returns {string} The matching emoji, or an empty string when no keyword matches.
	 */
	emoticon(string) {
		const text = String(string ?? '').toLowerCase()
		for (const [pattern, emoji] of RPG_EMOTICON_PATTERNS) {
			pattern.lastIndex = 0
			if (pattern.test(text)) return emoji
		}
		return ''
	},
}

const file = fileURLToPath(import.meta.url)
watchFile(file, () => {
	unwatchFile(file)
	console.log(chalk.redBright("Update 'config.js'"))
	import(`${pathToFileURL(file).href}?update=${Date.now()}`)
})
