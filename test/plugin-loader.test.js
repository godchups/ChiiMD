import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadPlugins, reloadPlugin } from '../lib/plugin-loader.js';

function createLogger() {
	const logs = { info: [], warn: [], error: [] };
	return {
		logs,
		logger: {
			info: (msg) => logs.info.push(msg),
			warn: (msg) => logs.warn.push(msg),
			error: (msg) => logs.error.push(msg),
		},
	};
}

test('loadPlugins loads valid plugins and isolates broken ones', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-plugins-'));
	try {
		fs.writeFileSync(path.join(dir, 'a.js'), "export default { help: ['a'], command: ['a'], value: 1 };\n");
		fs.writeFileSync(path.join(dir, 'b.js'), "export const help = ['b'];\nexport const command = ['b'];\n");
		fs.writeFileSync(path.join(dir, 'broken.js'), 'export default { ;\n');
		fs.writeFileSync(path.join(dir, 'notes.txt'), 'ignored');

		const { logger, logs } = createLogger();
		const plugins = await loadPlugins({ pluginFolder: dir, logger });

		assert.deepEqual(Object.keys(plugins), ['a.js', 'b.js']);
		assert.equal(plugins['a.js'].value, 1);
		assert.deepEqual(plugins['b.js'].help, ['b']);
		assert.equal(logs.error.length, 1);
		assert.match(logs.error[0], /Failed to load plugins broken\.js/);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('reloadPlugin handles update, new, delete, and syntax error', async () => {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'chiimd-plugins-'));
	try {
		const a = path.join(dir, 'a.js');
		const b = path.join(dir, 'b.js');
		const c = path.join(dir, 'c.js');
		fs.writeFileSync(a, "export default { value: 1 };\n");
		fs.writeFileSync(b, "export default { value: 1 };\n");

		const { logger, logs } = createLogger();
		let plugins = await loadPlugins({ pluginFolder: dir, logger });

		// Update the file contents to make sure cache busting works.
		await new Promise((r) => setTimeout(r, 5));
		fs.writeFileSync(a, "export default { value: 2 };\n");
		plugins = await reloadPlugin({ filename: 'a.js', pluginFolder: dir, plugins, logger });
		assert.equal(plugins['a.js'].value, 2);
		assert.match(logs.info.at(-1), /re - require plugin 'a\.js'/);

		// Add a new plugin.
		fs.writeFileSync(c, "export default { value: 3 };\n");
		plugins = await reloadPlugin({ filename: 'c.js', pluginFolder: dir, plugins, logger });
		assert.equal(plugins['c.js'].value, 3);
		assert.match(logs.info.at(-1), /requiring new plugin 'c\.js'/);

		// Delete the plugin file.
		fs.unlinkSync(b);
		plugins = await reloadPlugin({ filename: 'b.js', pluginFolder: dir, plugins, logger });
		assert.equal(plugins['b.js'], undefined);
		assert.match(logs.warn.at(-1), /deleted plugin 'b\.js'/);

		// Syntax error: the old plugin is still used.
		fs.writeFileSync(a, 'export default { ;\n');
		plugins = await reloadPlugin({ filename: 'a.js', pluginFolder: dir, plugins, logger });
		assert.equal(plugins['a.js'].value, 2);
		assert.match(logs.error.at(-1), /syntax error while loading 'a\.js'/);
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
});
