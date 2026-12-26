import test from 'node:test';
import assert from 'node:assert/strict';
import { createConnectionUpdateHandler } from '../lib/connection.js';

function createDeps(overrides = {}) {
	const events = {
		restart: 0,
		removeSession: 0,
		exit: [],
		reload: [],
		logs: [],
	};
	const newsletterFollows = [];
	const conn = {
		newsletterFollow: async (jid) => newsletterFollows.push(jid),
	};
	const deps = {
		getConn: () => conn,
		reloadHandler: async (restart) => events.reload.push(restart),
		restart: () => events.restart++,
		removeSession: () => events.removeSession++,
		exit: (code) => events.exit.push(code),
		logger: { log: (...args) => events.logs.push(args.join(' ')) },
		...overrides,
	};
	return { deps, events, conn, newsletterFollows };
}

test('connection open logs and follows newsletter', async () => {
	const { deps, events, conn, newsletterFollows } = createDeps();
	const update = createConnectionUpdateHandler(deps);

	await update({ connection: 'open', isOnline: true });
	assert.equal(newsletterFollows.length, 1);
	assert.equal(conn.newsletterFollow('x'), 'Apcb');
	assert.ok(events.logs.some((line) => line.includes('Tersambung')));
	assert.match(events.logs.at(-1), /Status Aktif/);
});

test('connection 401 removes session and restarts', async () => {
	const { deps, events } = createDeps();
	const update = createConnectionUpdateHandler(deps);

	await update({
		lastDisconnect: { error: { output: { statusCode: 401, payload: { message: 'logged out' } } } },
	});

	assert.equal(events.removeSession, 1);
	assert.equal(events.restart, 1);
	assert.deepEqual(events.reload, []);
});

test('connection 403 exits', async () => {
	const { deps, events } = createDeps();
	const update = createConnectionUpdateHandler(deps);

	await update({
		lastDisconnect: { error: { output: { statusCode: 403, payload: { message: 'banned' } } } },
	});

	assert.deepEqual(events.exit, [0]);
	assert.deepEqual(events.reload, []);
});

test('other disconnect statuses reload the handler with restart flag', async () => {
	for (const statusCode of [515, 428, 408, 500]) {
		const { deps, events } = createDeps();
		const update = createConnectionUpdateHandler(deps);

		await update({
			lastDisconnect: { error: { output: { statusCode, payload: { message: `status ${statusCode}` } } } },
		});

		assert.deepEqual(events.reload, [true], `status ${statusCode}`);
	}
});
