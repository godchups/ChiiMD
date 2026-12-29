import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadPlugins } from '../src/lib/plugin-loader.js'

const pluginFolder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../plugins')

function collectJsFiles(dir) {
	return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const full = path.join(dir, entry.name)
		return entry.isDirectory() ? collectJsFiles(full) : entry.name.endsWith('.js') ? [full] : []
	})
}

test('every plugin file loads and exposes valid metadata', async () => {
	const expectedCount = collectJsFiles(pluginFolder).length
	const errors = []
	const logger = { error: (...args) => errors.push(args.join(' ')), info() {}, warn() {} }
	const plugins = await loadPlugins({ pluginFolder, logger })

	assert.deepEqual(errors, [])
	assert.equal(Object.keys(plugins).length, expectedCount)

	for (const [name, plugin] of Object.entries(plugins)) {
		if (name.startsWith('internal/')) {
			assert.ok(typeof plugin === 'object' || typeof plugin === 'function', `${name} should export a plugin`)
			assert.ok(plugin.before || plugin.all, `${name} should define before/all`)
		} else {
			assert.equal(typeof plugin, 'function', `${name} should export a handler function`)
			assert.ok(plugin.command, `${name} should define command metadata`)
			assert.ok(plugin.help, `${name} should define help metadata`)
			assert.ok(plugin.tags, `${name} should define tags metadata`)
		}
	}
})
