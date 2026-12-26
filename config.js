import { watchFile, unwatchFile } from 'fs'
import chalk from 'chalk'
import { fileURLToPath } from 'url'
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
global.stickauth = namebot

global.multiplier = 38

global.rpg = {
	/**
	 * Resolve the first known RPG resource keyword in a text string to its emoji.
	 *
	 * @param {string} string - Text to scan for a resource keyword.
	 * @returns {string} The matching emoji, or an empty string when no keyword matches.
	 */
	emoticon(string) {
		string = string.toLowerCase()
		let emoticons = {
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
		}
		let results = Object.keys(emoticons)
			.map((v) => [v, new RegExp(v, 'gi')])
			.filter((v) => v[1].test(string))
		if (!results.length) return ''
		else return emoticons[results[0][0]]
	},
}

let file = fileURLToPath(import.meta.url)
watchFile(file, () => {
	unwatchFile(file)
	console.log(chalk.redBright("Update 'config.js'"))
	import(`${file}?update=${Date.now()}`)
})
