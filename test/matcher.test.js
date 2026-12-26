import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeRegExp, findPrefixMatch, isCommandAccepted, parseCommand } from '../lib/matcher.js';

test('escapeRegExp escapes regex special characters', () => {
	assert.equal(escapeRegExp('.!#'), '\\.!#');
	assert.equal(escapeRegExp('a+b?'), 'a\\+b\\?');
	assert.equal(escapeRegExp('[]()'), '\\[\\]\\(\\)');
});

test('findPrefixMatch supports string, RegExp, and array prefixes', () => {
	assert.equal(findPrefixMatch('.', '.help')[0][0], '.');

	const regexMatch = findPrefixMatch(/[.!]/, '!help');
	assert.equal(regexMatch[0][0], '!');
	assert.ok(regexMatch[0].input === '!help');

	const arrayMatch = findPrefixMatch(['.', '!'], '!help');
	assert.equal(arrayMatch[0][0], '!');

	const none = findPrefixMatch(['.', '!'], 'help');
	assert.equal(none[0], null);
});

test('parseCommand splits command, args, and raw text', () => {
	const parsed = parseCommand('.menu rpg test', findPrefixMatch('.', '.menu rpg test'));

	assert.deepEqual(parsed, {
		usedPrefix: '.',
		noPrefix: 'menu rpg test',
		command: 'menu',
		args: ['rpg', 'test'],
		_args: ['rpg', 'test'],
		text: 'rpg test',
	});
});

test('parseCommand preserves legacy multi-space behavior', () => {
	const parsed = parseCommand('.cmd  a b', findPrefixMatch('.', '.cmd  a b'));

	assert.equal(parsed.command, 'cmd');
	assert.deepEqual(parsed.args, ['a', 'b']);
	assert.deepEqual(parsed._args, ['', 'a', 'b']);
	assert.equal(parsed.text, ' a b');
});

test('parseCommand returns null when prefix does not match', () => {
	assert.equal(parseCommand('menu', findPrefixMatch('.', 'menu')), null);
});

test('isCommandAccepted supports string, RegExp, and array', () => {
	assert.equal(isCommandAccepted('menu', 'menu'), true);
	assert.equal(isCommandAccepted('menu', 'help'), false);
	assert.equal(isCommandAccepted('menu', /^(menu|help)$/i), true);
	assert.equal(isCommandAccepted('menu', ['help', 'menu']), true);
	assert.equal(isCommandAccepted('menu', ['help', /^men/]), true);
	assert.equal(isCommandAccepted('menu', undefined), false);
});
