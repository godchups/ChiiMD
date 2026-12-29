/**
 * @file Config schema, validation, and environment overrides.
 *
 * The config system is layered, highest priority first:
 *
 * 1. Environment variables (see `ENV_OVERRIDES`)
 * 2. `config.json` in the repository root
 * 3. The defaults declared in this schema
 *
 * Every value is validated and coerced before it is handed to the runtime, so
 * a typo in `config.json` fails fast with a readable error instead of
 * crashing deep inside a plugin later on.
 *
 * This module is pure (no side effects on `global`) so it can be unit tested.
 */

import { normalizeKind } from './db/driver.js'

/**
 * Supported storage backends.
 * @type {ReadonlyArray<string>}
 */
export const STORAGE_KINDS = Object.freeze(['sqlite', 'postgres'])

export const DEFAULT_PREFIX_CHARS = '‎‍xzXZ/!#$%+£¢€¥^°=¶∆×÷π√✓©®:;?&.\\-'

/**
 * Split a list input into trimmed, non-empty strings.
 *
 * @param {unknown} value - Array, comma separated string, or nullish value.
 * @returns {string[]} Normalized list.
 */
function toStringList(value) {
	if (value == null) return []
	const list = Array.isArray(value) ? value : String(value).split(',')
	return list.map((item) => String(item).trim()).filter(Boolean)
}

/**
 * Coerce a value into a boolean.
 *
 * @param {unknown} value - Value to interpret.
 * @returns {boolean} Parsed boolean.
 */
function toBoolean(value) {
	if (typeof value === 'boolean') return value
	if (typeof value === 'number') return value !== 0
	if (value == null) return false
	return !['', '0', 'false', 'off', 'no', 'none'].includes(String(value).trim().toLowerCase())
}

/**
 * Coerce a value into a finite number.
 *
 * @param {unknown} value - Value to interpret.
 * @returns {number | typeof NaN} Parsed number, or `NaN` when invalid.
 */
function toNumber(value) {
	if (typeof value === 'number') return value
	return Number(String(value).trim())
}

/**
 * Coerce a phone number into a bare digits-only string.
 *
 * Empty values return an empty string; otherwise the first `@` segment is used
 * and every non-digit character is stripped.
 *
 * @param {unknown} value - Phone number in any common format.
 * @returns {string} Digits-only phone number, or an empty string.
 */
export function normalizePhone(value) {
	if (value == null) return ''
	const raw = String(value).trim().split('@')[0]
	return raw.replace(/[^0-9]/g, '')
}

/**
 * Normalize an owner entry.
 *
 * Accepts the canonical array form `[number, name, isDeveloper]`, an object
 * `{ number, name, isDeveloper }`, or a string. Strings may optionally use the
 * colon form `number:name:isDeveloper` for environment variables.
 *
 * @param {unknown} entry - Raw owner entry from config or env.
 * @returns {{ jid: string, number: string, name: string, isDeveloper: boolean }} Normalized owner.
 */
export function normalizeOwner(entry) {
	let number = ''
	let name = ''
	let isDeveloper = false

	if (Array.isArray(entry)) {
		;[number, name, isDeveloper] = entry
	} else if (entry && typeof entry === 'object') {
		number = entry.number ?? entry.jid ?? entry.id
		name = entry.name
		isDeveloper = entry.isDeveloper ?? entry.developer
	} else if (typeof entry === 'string' && entry.includes(':')) {
		;[number, name, isDeveloper] = entry.split(':')
	} else {
		number = entry
	}

	const digits = normalizePhone(number)
	const displayName = name == null || name.trim() === '' ? digits : String(name).trim()
	return {
		jid: digits ? `${digits}@s.whatsapp.net` : '',
		number: digits,
		name: displayName,
		isDeveloper: toBoolean(isDeveloper),
	}
}

/**
 * Parse a list of owner entries.
 *
 * @param {unknown} value - Array of entries or a comma separated string.
 * @returns {ReturnType<typeof normalizeOwner>[]} Normalized owners, empty entries removed.
 */
export function normalizeOwners(value) {
	if (value == null) return []
	const list = Array.isArray(value) ? value : String(value).split(',')
	return list.map(normalizeOwner).filter((owner) => owner.number)
}

/**
 * Normalize a storage backend name, accepting the same aliases as the drivers
 * (`postgres`, `postgresql`, `pg`).
 *
 * @param {unknown} value - Raw backend value such as `sqlite` or `postgres`.
 * @param {string} [fallback='sqlite'] - Value used when the input is empty.
 * @returns {'sqlite' | 'postgres'} Normalized backend, or the raw lowercased value when unknown.
 */
export function normalizeStorageKind(value, fallback = 'sqlite') {
	const raw = String(value ?? '')
		.trim()
		.toLowerCase()
	if (!raw) return /** @type {'sqlite'} */ (fallback === 'postgres' ? 'postgres' : 'sqlite')
	if (['sqlite', 'postgres', 'postgresql', 'pg'].includes(raw)) return /** @type {'sqlite' | 'postgres'} */ (normalizeKind(raw))
	return /** @type {'sqlite' | 'postgres'} */ (/** @type {any} */ (raw))
}

/**
 * Build the regex used by the message matcher from a list of prefix characters.
 *
 * @param {string[]} chars - Prefix characters.
 * @returns {RegExp} Prefix matching regular expression.
 */
export function buildPrefixRegExp(chars) {
	const body = chars.join('').replace(/[|\\{}[\]()^$+*?.-]/g, '\\$&')
	return new RegExp('^[' + body + ']')
}

/**
 * Field definitions for `config.json`, grouped by section.
 *
 * Each field describes how the value is validated and coerced. `path` is the
 * dotted location inside the config document.
 *
 * @type {ReadonlyArray<{ section: string, path: string, type: 'string' | 'number' | 'boolean' | 'list' | 'owners' | 'storage' | 'prefix', default: any, min?: number, integer?: boolean, required?: boolean }>}
 */
const FIELDS = Object.freeze([
	{ section: 'bot', path: 'bot.pairingNumber', type: 'string', default: '' },
	{ section: 'bot', path: 'bot.name', type: 'string', default: 'KyooBot - MD' },
	{ section: 'bot', path: 'bot.author', type: 'string', default: 'Agus' },
	{ section: 'bot', path: 'bot.source', type: 'string', default: '' },
	{ section: 'bot', path: 'bot.waitMessage', type: 'string', default: 'Loading...' },
	{ section: 'bot', path: 'bot.errorMessage', type: 'string', default: 'An Error Occurred...' },

	{ section: 'owners', path: 'owners', type: 'owners', default: [] },

	{ section: 'commands', path: 'commands.prefixes', type: 'prefix', default: [...DEFAULT_PREFIX_CHARS] },

	{ section: 'leveling', path: 'leveling.multiplier', type: 'number', default: 38, min: 1 },

	{ section: 'stickers', path: 'stickers.packName', type: 'string', default: 'Created By' },
	{ section: 'stickers', path: 'stickers.packAuthor', type: 'string', default: '' },

	{ section: 'payment', path: 'payment.slug', type: 'string', default: '' },
	{ section: 'payment', path: 'payment.apiKey', type: 'string', default: '' },
	{ section: 'payment', path: 'payment.expiryMinutes', type: 'number', default: 30, min: 1, integer: true },

	{ section: 'storage', path: 'storage.database', type: 'storage', default: 'sqlite' },
	{ section: 'storage', path: 'storage.auth', type: 'storage', default: 'sqlite' },
	{ section: 'storage', path: 'storage.connectionString', type: 'string', default: '' },
	{ section: 'storage', path: 'storage.ssl', type: 'boolean', default: undefined },
	{ section: 'storage', path: 'storage.databaseSearchPath', type: 'string', default: '' },
	{ section: 'storage', path: 'storage.authSearchPath', type: 'string', default: '' },

	{ section: 'debug', path: 'debug', type: 'boolean', default: false },
])

/**
 * Environment variables that override `config.json`, highest priority.
 *
 * @type {ReadonlyArray<{ env: string, path: string }>}
 */
export const ENV_OVERRIDES = Object.freeze([
	{ env: 'BOT_PAIRING_NUMBER', path: 'bot.pairingNumber' },
	{ env: 'BOT_NAME', path: 'bot.name' },
	{ env: 'BOT_AUTHOR', path: 'bot.author' },
	{ env: 'BOT_SOURCE', path: 'bot.source' },
	{ env: 'OWNERS', path: 'owners' },
	{ env: 'COMMAND_PREFIXES', path: 'commands.prefixes' },
	{ env: 'LEVEL_MULTIPLIER', path: 'leveling.multiplier' },
	{ env: 'STICKER_PACK_NAME', path: 'stickers.packName' },
	{ env: 'STICKER_PACK_AUTHOR', path: 'stickers.packAuthor' },
	{ env: 'PAYMENT_SLUG', path: 'payment.slug' },
	{ env: 'PAYMENT_API_KEY', path: 'payment.apiKey' },
	{ env: 'PAYMENT_EXPIRY_MINUTES', path: 'payment.expiryMinutes' },
	{ env: 'STORAGE_DATABASE', path: 'storage.database' },
	{ env: 'STORAGE_AUTH', path: 'storage.auth' },
	{ env: 'DATABASE_URL', path: 'storage.connectionString' },
	{ env: 'PGSSLMODE', path: 'storage.ssl' },
	{ env: 'STORAGE_DATABASE_SCHEMA', path: 'storage.databaseSearchPath' },
	{ env: 'STORAGE_AUTH_SCHEMA', path: 'storage.authSearchPath' },
	{ env: 'DEBUG', path: 'debug' },
	{ env: 'KYOO_DEBUG', path: 'debug' },
])

/**
 * Read a nested value from a plain object using a dotted path.
 *
 * @param {Record<string, any>} source - Object to read from.
 * @param {string} path - Dotted path such as `bot.name`.
 * @returns {unknown} The value, or `undefined` when missing.
 */
function getPath(source, path) {
	return path.split('.').reduce((current, key) => (current == null ? undefined : current[key]), source)
}

/**
 * Write a nested value into a plain object using a dotted path, creating parents.
 *
 * @param {Record<string, any>} target - Object to write into.
 * @param {string} path - Dotted path such as `bot.name`.
 * @param {unknown} value - Value to assign.
 * @returns {void}
 */
function setPath(target, path, value) {
	const keys = path.split('.')
	const leaf = keys.pop()
	const parent = keys.reduce((current, key) => (current[key] ??= {}), target)
	parent[leaf] = value
}

/**
 * Validate and coerce a single field value.
 *
 * @param {{ path: string, type: string, min?: number, integer?: boolean, required?: boolean }} field - Field definition.
 * @param {unknown} value - Raw value.
 * @returns {unknown} Coerced value.
 * @throws {TypeError} When the value cannot be coerced.
 */
function coerceField(field, value) {
	if (value === undefined) return undefined

	switch (field.type) {
		case 'string': {
			const text = String(value).trim()
			if (field.required && !text) throw new TypeError(`\`${field.path}\` is required`)
			return text
		}
		case 'number': {
			const number = toNumber(value)
			if (!Number.isFinite(number)) throw new TypeError(`\`${field.path}\` must be a number, received ${JSON.stringify(value)}`)
			if (field.min !== undefined && number < field.min) throw new TypeError(`\`${field.path}\` must be >= ${field.min}, received ${number}`)
			if (field.integer && !Number.isInteger(number)) throw new TypeError(`\`${field.path}\` must be an integer, received ${number}`)
			return number
		}
		case 'boolean':
			return toBoolean(value)
		case 'list':
			return toStringList(value)
		case 'prefix': {
			const chars = [...new Set(toStringList(value).join('').split(''))]
			if (!chars.length) throw new TypeError(`\`${field.path}\` needs at least one character`)
			return chars
		}
		case 'owners':
			return normalizeOwners(value)
		case 'storage': {
			const kind = normalizeStorageKind(value)
			if (!STORAGE_KINDS.includes(kind)) {
				throw new TypeError(`\`${field.path}\` must be one of ${STORAGE_KINDS.join(', ')}, received ${JSON.stringify(value)}`)
			}
			return kind
		}
		default:
			return value
	}
}

/**
 * Deep-merge the raw sources (defaults < file < env) and validate the result.
 *
 * @param {{ defaults?: Record<string, any>, file?: Record<string, any>, env?: Record<string, string | undefined> }} [sources={}] - Layered sources.
 * @returns {{ config: Record<string, any>, errors: string[], warnings: string[] }} Validated config plus diagnostics.
 */
export function buildConfig({ defaults = {}, file = {}, env = {} } = {}) {
	const errors = []
	const warnings = []

	if (file && (typeof file !== 'object' || Array.isArray(file))) {
		errors.push('config.json must contain a JSON object')
		file = {}
	}

	const merged = structuredClone(defaults && typeof defaults === 'object' ? defaults : {})
	for (const [key, value] of Object.entries(file || {})) {
		if (key.startsWith('$')) continue // comments such as "$schema" or "$comment"
		merged[key] = value && typeof value === 'object' && !Array.isArray(value) ? { ...(merged[key] || {}), ...value } : value
	}

	// Load env overrides on top, keeping the order of ENV_OVERRIDES.
	for (const { env: name, path } of ENV_OVERRIDES) {
		const value = env[name]
		if (value === undefined || value === '') continue
		setPath(merged, path, value)
	}

	const result = {}
	const knownSections = new Set(FIELDS.map((field) => field.section))
	for (const section of Object.keys(merged)) {
		if (!knownSections.has(section)) warnings.push(`Unknown config section \`${section}\` ignored`)
	}

	for (const field of FIELDS) {
		const raw = getPath(merged, field.path)
		try {
			const value = raw === undefined ? coerceField(field, field.default) : coerceField(field, raw)
			setPath(result, field.path, value)
		} catch (error) {
			errors.push(`Invalid config: ${error.message}`)
			setPath(result, field.path, coerceField(field, field.default))
		}
	}

	return { config: result, errors, warnings }
}

/**
 * Build the config document with every default value filled in.
 *
 * @returns {Record<string, any>} Default config document.
 */
export function createDefaultConfig() {
	return buildConfig().config
}
