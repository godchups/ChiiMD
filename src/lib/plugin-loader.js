import fs from 'fs'
import path from 'path'
import { format } from 'util'
import { pathToFileURL } from 'url'
import syntaxError from 'syntax-error'

/**
 * Normalize a plugin path to a POSIX-style path relative to the plugin folder.
 *
 * @param {string} pluginFolder - Root plugin directory.
 * @param {string} filename - Plugin path, relative to the plugin folder or absolute.
 * @returns {string} The normalized relative plugin name.
 */
export function normalizePluginName(pluginFolder, filename) {
	return path.relative(path.resolve(pluginFolder), path.resolve(pluginFolder, filename)).split(path.sep).join('/')
}

/**
 * Resolve a user-provided plugin name to a loaded plugin key.
 *
 * Matches either the full relative path (for example `rpg/rpg-farm`) or a unique
 * file name (for example `rpg-farm`). A trailing `.js` and a leading `plugins/`
 * are optional.
 *
 * @param {string} name - Plugin name typed by a user.
 * @param {Record<string, any>} [plugins={}] - Currently loaded plugins keyed by relative path.
 * @returns {string | null} The matching plugin key, or `null` when not found or ambiguous.
 */
export function resolvePluginName(name, plugins = {}) {
	if (!name) return null
	const normalized = String(name)
		.replace(/\\/g, '/')
		.replace(/^plugins\//i, '')
		.replace(/\.js$/i, '')
	const keys = Object.keys(plugins)
	const exact = keys.find((key) => key.replace(/\.js$/i, '') === normalized)
	if (exact) return exact
	const matches = keys.filter((key) => path.posix.basename(key).replace(/\.js$/i, '') === normalized)
	return matches.length === 1 ? matches[0] : null
}

/**
 * Recursively collect plugin files below a directory.
 *
 * @param {string} directory - Directory to scan.
 * @param {string} [root=directory] - Root used to build relative paths.
 * @returns {string[]} Relative file paths using `/` separators.
 */
function collectPluginFiles(directory, root = directory) {
	const files = []
	for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
		const fullPath = path.join(directory, entry.name)
		if (entry.isDirectory()) files.push(...collectPluginFiles(fullPath, root))
		else if (entry.isFile()) files.push(path.relative(root, fullPath).split(path.sep).join('/'))
	}
	return files
}

/**
 * Filter plugin files: every `.js` file in the plugins folder (including subfolders) is loaded.
 *
 * @param {string} filename - Relative plugin path to test.
 * @returns {boolean} `true` for JavaScript files.
 */
export const pluginFilter = (filename) => /\.js$/.test(filename)

/**
 * Extract the plugin export: `export default` when present, otherwise the whole module namespace.
 *
 * @param {any} module - Imported plugin module.
 * @returns {any} The plugin object or function.
 */
function unwrapPlugin(module) {
	return module.default || module
}

/**
 * Sort plugin entries alphabetically by key.
 *
 * @param {Record<string, any>} plugins - Plugin map.
 * @returns {Record<string, any>} A new sorted plugin map.
 */
function sortPlugins(plugins) {
	return Object.fromEntries(Object.entries(plugins).sort(([a], [b]) => a.localeCompare(b)))
}

/**
 * Load all plugins recursively from the directory in isolation so one failure does not stop the rest.
 *
 * @param {{ pluginFolder: string, filter?: (filename: string) => boolean, logger?: Pick<Console, 'error'> }} options - Plugin directory, optional file filter, and logger.
 * @returns {Promise<Record<string, any>>} Loaded plugins keyed by relative path, sorted alphabetically.
 */
export async function loadPlugins({ pluginFolder, filter = pluginFilter, logger = console }) {
	const plugins = {}

	for (const filename of collectPluginFiles(pluginFolder).filter(filter).sort()) {
		try {
			const file = pathToFileURL(path.join(pluginFolder, filename)).href
			const module = await import(file)
			plugins[filename] = unwrapPlugin(module)
		} catch (error) {
			logger.error(`❌ Failed to load plugins ${filename}: ${error}`)
		}
	}

	return sortPlugins(plugins)
}

/**
 * Reload a single plugin after it is added, changed, or deleted.
 *
 * @param {{ filename: string, pluginFolder: string, plugins?: Record<string, any>, filter?: (filename: string) => boolean, logger?: Pick<Console, 'info' | 'warn' | 'error'> }} options - Plugin name, directory, current plugin map, filter, and logger.
 * @returns {Promise<Record<string, any>>} The updated plugin map.
 */
export async function reloadPlugin({ filename, pluginFolder, plugins = {}, filter = pluginFilter, logger = console }) {
	if (!filename) return plugins
	const name = normalizePluginName(pluginFolder, filename)
	if (!name || name.startsWith('..') || !filter(name)) return plugins

	const filePath = path.join(pluginFolder, name)
	const isLoaded = name in plugins

	if (!fs.existsSync(filePath)) {
		if (isLoaded) {
			logger.warn(`deleted plugin '${name}'`)
			delete plugins[name]
			return sortPlugins(plugins)
		}
		return plugins
	}

	if (isLoaded) logger.info(`re - require plugin '${name}'`)
	else logger.info(`requiring new plugin '${name}'`)

	let source
	try {
		source = fs.readFileSync(filePath)
	} catch (e) {
		logger.error(`error require plugin '${name}'\n${format(e)}`)
		return plugins
	}

	const error = syntaxError(source, name, {
		sourceType: 'module',
		allowAwaitOutsideFunction: true,
	})

	if (error) {
		logger.error(`syntax error while loading '${name}'\n${format(error)}`)
		return plugins
	}

	try {
		const url = `${pathToFileURL(filePath).href}?update=${Date.now()}`
		const module = await import(url)
		plugins[name] = unwrapPlugin(module)
	} catch (e) {
		logger.error(`error require plugin '${name}'\n${format(e)}`)
	}

	return sortPlugins(plugins)
}
