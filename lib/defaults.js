/**
 * @file Default schema for all persistent bot data.
 *
 * Objects in this file only contain initial values. Always create a new copy
 * through the factory functions so data between users/chats does not share references.
 */

/**
 * Initial user record fields.
 * @type {Readonly<Record<string, any>>}
 */
export const DEFAULT_USER = Object.freeze({
	exp: 0,
	money: 0,
	health: 100,
	stamina: 100,
	level: 1,
	limit: 20,
	age: -1,
	regTime: -1,
	afk: -1,
	afkReason: '',
	warn: 0,
	role: 'Newbie',
	premium: false,
	premiumTime: 0,
	registered: false,
	banned: false,
	autolevelup: false,

	appleSeed: 0,
	orangeSeed: 0,
	durianSeed: 0,
	mangoSeed: 0,
	bananaSeed: 0,
	grapeSeed: 0,

	apple: 0,
	orange: 0,
	durian: 0,
	mango: 0,
	banana: 0,
	grape: 0,

	bull: 0,
	tiger: 0,
	elephant: 0,
	goat: 0,
	panda: 0,
	crocodile: 0,
	waterBuffalo: 0,
	cow: 0,
	monkey: 0,
	wildBoar: 0,
	pig: 0,
	chicken: 0,

	fish: 0,
	catfish: 0,
	tilapia: 0,
	pomfret: 0,
	shrimp: 0,
	whale: 0,
	crab: 0,

	sword: 0,
	pickaxe: 0,
	axe: 0,
	fishingrod: 0,
	armor: 0,
	atm: 0,

	sworddurability: 0,
	pickaxedurability: 0,
	axedurability: 0,
	fishingroddurability: 0,
	armordurability: 0,
	fullatm: 0,

	potion: 0,
	string: 0,
	wood: 0,
	rock: 0,
	coal: 0,
	iron: 0,
	gold: 0,
	diamond: 0,
	emerald: 0,
	pet: 0,
	trash: 0,
	common: 0,
	uncommon: 0,
	mythic: 0,
	legendary: 0,

	grilledChicken: 0,
	friedChicken: 0,
	chickenOpor: 0,
	chickenGulai: 0,
	steak: 0,
	rendang: 0,
	roastedPork: 0,
	grilledFish: 0,
	grilledCatfish: 0,
	grilledTilapia: 0,
	grilledPomfret: 0,
	grilledShrimp: 0,
	grilledWhale: 0,
	grilledCrab: 0,

	lastadventure: 0,
	lastSocialAid: 0,
	lastHunt: 0,
	lastTrade: 0,
	lastduel: 0,
	lastRob: 0,
	lastmining: 0,
	lastChop: 0,
	lastWork: 0,
	lastclaim: 0,
	lastweekly: 0,
	lastmonthly: 0,
	lastFarming: 0,
	lastGather: 0,
	lastfishing: 0,
	lasthunt: 0,
	lastwar: 0,
	lastdungeon: 0,

	ticketCoin: 0,
	bottle: 0,
	can: 0,
	cardboard: 0,
})

/**
 * Initial chat/group record fields.
 * @type {Readonly<Record<string, any>>}
 */
export const DEFAULT_CHAT = Object.freeze({
	sWelcome: '',
	sBye: '',
	sPromote: '',
	sDemote: '',
	isBanned: false,
	welcome: false,
	detect: false,
	delete: false,
})

/**
 * Initial bot settings fields.
 * @type {Readonly<Record<string, any>>}
 */
export const DEFAULT_SETTINGS = Object.freeze({
	public: true,
	autoread: true,
	anticall: true,
	gconly: true,
})

/**
 * Create a fresh user record with default fields.
 *
 * @param {string} [name=''] - Initial display name.
 * @returns {Record<string, any>} A new user record.
 */
export function createDefaultUser(name = '') {
	return { ...DEFAULT_USER, name }
}

/**
 * Create a fresh chat/group record with default fields.
 *
 * @returns {Record<string, any>} A new chat record.
 */
export function createDefaultChat() {
	return { ...DEFAULT_CHAT }
}

/**
 * Create a fresh bot settings record with default fields.
 *
 * @returns {Record<string, any>} A new settings record.
 */
export function createDefaultSettings() {
	return { ...DEFAULT_SETTINGS }
}

/**
 * Create an empty database with all top-level namespaces.
 *
 * @returns {{ users: Record<string, any>, chats: Record<string, any>, stats: Record<string, any>, msgs: Record<string, any>, sticker: Record<string, any>, settings: Record<string, any> }} A new database object.
 */
export function createDefaultDatabase() {
	return {
		users: {},
		chats: {},
		stats: {},
		msgs: {},
		sticker: {},
		settings: {},
	}
}
