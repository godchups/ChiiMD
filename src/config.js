/**
 * @file Runtime configuration.
 *
 * Loads (highest priority first): environment variables → `config.json` →
 * built-in defaults. The validated result is exposed through the typed
 * {@link config} object and, for backwards compatibility, through the
 * historical `global.*` settings used by plugins.
 *
 * Legacy globals (prefer importing {@link config} in new code):
 *
 * | Global           | Config path                     |
 * | ---------------- | ------------------------------- |
 * | `global.debug`   | `debug`                         |
 * | `global.owner`   | `owners` (array tuples)         |
 * | `global.namebot` | `bot.name`                      |
 * | `global.author`  | `bot.author`                    |
 * | `global.source`  | `bot.source`                    |
 * | `global.wait`    | `bot.waitMessage`               |
 * | `global.error`   | `bot.errorMessage`              |
 * | `global.stickpack`  | `stickers.packName`          |
 * | `global.stickauth`  | `stickers.packAuthor`        |
 * | `global.multiplier` | `leveling.multiplier`        |
 * | `global.payment`    | `payment`                    |
 * | `global.storage`    | `storage`                    |
 * | `global.prefix`     | `commands.prefixes` (regex)  |
 */

import fs from 'fs'
import path from 'path'
import chalk from 'chalk'
import { ROOT_DIR } from './paths.js'
import { buildConfig, buildPrefixRegExp, createDefaultConfig, ENV_OVERRIDES } from './lib/config-schema.js'

/** Path of the user-editable config file. */
export const CONFIG_FILE = path.join(ROOT_DIR, 'config.json')

/** Path of the committed example config. */
export const CONFIG_EXAMPLE_FILE = path.join(ROOT_DIR, 'config.example.json')

/**
 * Read and parse `config.json`.
 *
 * A missing file is not an error (defaults apply), but malformed JSON is, so
 * startup cannot silently ignore a broken configuration.
 *
 * @param {string} [file=CONFIG_FILE] - Config file to read.
 * @returns {Record<string, any>} Parsed document, or an empty object when absent.
 * @throws {SyntaxError} When the file exists but is not valid JSON.
 */
export function readConfigFile(file = CONFIG_FILE) {
	if (!fs.existsSync(file)) {
		console.log(chalk.yellow(`[config] ${path.basename(file)} not found, using defaults + environment`))
		return {}
	}
	const text = fs.readFileSync(file, 'utf8')
	try {
		return JSON.parse(text)
	} catch (error) {
		throw new SyntaxError(`[config] Failed to parse ${path.basename(file)}: ${error.message}`)
	}
}

const { config, errors, warnings } = buildConfig({
	defaults: createDefaultConfig(),
	file: readConfigFile(),
	env: process.env,
})

for (const warning of warnings) console.warn(chalk.yellow(`[config] ${warning}`))
for (const error of errors) console.error(chalk.red(`[config] ${error}`))

export { config }

/**
 * Raw owner number used to request the WhatsApp pairing code.
 * @returns {string}
 */
export const pairingNumber = config.bot.pairingNumber

/**
 * Regex used to detect command prefixes.
 * @type {RegExp}
 */
export const commandPrefix = buildPrefixRegExp(config.commands.prefixes)

/**
 * Whether debug logging is enabled from config/env.
 * @returns {boolean}
 */
export const configDebug = config.debug

/**
 * Deep-freeze an object so consumers cannot mutate shared settings.
 *
 * @template T
 * @param {T} value - Value to freeze.
 * @returns {T} The same value, frozen in place.
 */
function deepFreeze(value) {
	if (value && typeof value === 'object' && !Object.isFrozen(value)) {
		Object.freeze(value)
		for (const child of Object.values(value)) deepFreeze(child)
	}
	return value
}

deepFreeze(config)

/**
 * Publish the config through the legacy `global.*` names.
 *
 * @param {typeof config} value - Validated config.
 * @returns {void}
 */
export function applyConfigGlobals(value = config) {
	global.debug = value.debug
	global.pairingNumber = value.bot.pairingNumber
	global.owner = value.owners.map((owner) => [owner.number, owner.name, owner.isDeveloper])
	global.namebot = value.bot.name
	global.author = value.bot.author
	global.source = value.bot.source
	global.wait = value.bot.waitMessage
	global.error = value.bot.errorMessage
	global.stickpack = value.stickers.packName
	global.stickauth = value.stickers.packAuthor || value.bot.name
	global.multiplier = value.leveling.multiplier
	global.payment = { slug: value.payment.slug, apikey: value.payment.apiKey, expired: value.payment.expiryMinutes }
	global.storage = {
		database: value.storage.database,
		auth: value.storage.auth,
		connectionString: value.storage.connectionString,
		ssl: value.storage.ssl,
		databaseSearchPath: value.storage.databaseSearchPath || undefined,
		authSearchPath: value.storage.authSearchPath || undefined,
	}
	global.prefix = commandPrefix
}

applyConfigGlobals(config)

/**
 * Explain where an env-driven value came from, for startup diagnostics.
 *
 * @returns {string[]} Human-readable list such as `bot.name ← BOT_NAME`.
 */
export function describeEnvOverrides() {
	return ENV_OVERRIDES.filter(({ env }) => process.env[env] !== undefined && process.env[env] !== '').map(({ env, path }) => `${path} ← ${env}`)
}

export { DEFAULT_PREFIX_CHARS } from './lib/config-schema.js'
