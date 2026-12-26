import fs from 'fs';
import path from 'path';
import { format } from 'util';
import { pathToFileURL } from 'url';
import syntaxError from 'syntax-error';

/**
 * Filter plugin files. Every `.js` file in the plugins folder is loaded.
 * @param {string} filename
 */
export const pluginFilter = (filename) => /\.js$/.test(filename);

/**
 * Extract the plugin export: `export default` or the whole module.
 * @param {any} module
 */
function unwrapPlugin(module) {
	return module.default || module;
}

/**
 * Load all plugins from the directory in isolation.
 * One failing plugin does not stop the others.
 *
 * @param {{ pluginFolder: string, filter?: (filename: string) => boolean, logger?: Pick<Console, 'error'> }} options
 * @returns {Promise<Record<string, any>>}
 */
export async function loadPlugins({ pluginFolder, filter = pluginFilter, logger = console }) {
	const plugins = {};

	for (const filename of fs.readdirSync(pluginFolder).filter(filter)) {
		try {
			const file = pathToFileURL(path.join(pluginFolder, filename)).href;
			const module = await import(file);
			plugins[filename] = unwrapPlugin(module);
		} catch (error) {
			logger.error(`❌ Failed to load plugins ${filename}: ${error}`);
		}
	}

	return Object.fromEntries(Object.entries(plugins).sort(([a], [b]) => a.localeCompare(b)));
}

/**
 * Reload a single plugin (used by the `fs.watch` watcher).
 *
 * @param {{ filename: string, pluginFolder: string, plugins?: Record<string, any>, filter?: (filename: string) => boolean, logger?: Pick<Console, 'info' | 'warn' | 'error'> }} options
 * @returns {Promise<Record<string, any>>}
 */
export async function reloadPlugin({ filename, pluginFolder, plugins = {}, filter = pluginFilter, logger = console }) {
	if (!filter(filename)) return plugins;

	const filePath = path.join(pluginFolder, filename);

	if (filename in plugins) {
		if (fs.existsSync(filePath)) {
			logger.info(`re - require plugin '${filename}'`);
		} else {
			logger.warn(`deleted plugin '${filename}'`);
			delete plugins[filename];
			return plugins;
		}
	} else {
		logger.info(`requiring new plugin '${filename}'`);
	}

	const error = syntaxError(fs.readFileSync(filePath), filename, {
		sourceType: 'module',
		allowAwaitOutsideFunction: true,
	});

	if (error) {
		logger.error(`syntax error while loading '${filename}'\n${format(error)}`);
	} else {
		try {
			const url = `${pathToFileURL(filePath).href}?update=${Date.now()}`;
			const module = await import(url);
			plugins[filename] = unwrapPlugin(module);
		} catch (e) {
			logger.error(`error require plugin '${filename}'\n${format(e)}`);
		} finally {
			plugins = Object.fromEntries(Object.entries(plugins).sort(([a], [b]) => a.localeCompare(b)));
		}
	}

	return plugins;
}
