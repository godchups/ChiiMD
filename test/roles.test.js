import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_ROLE, ROLE_TIERS, getRole } from '../lib/roles.js';

test('getRole preserves all level boundaries', () => {
	const expected = [
		[0, 'Newbie ㋡'],
		[2, 'Newbie ㋡'],
		[3, 'Beginner 1 ⚊¹'],
		[4, 'Beginner 1 ⚊¹'],
		[5, 'Beginner 2 ⚊²'],
		[10, 'Beginner 4 ⚊⁴'],
		[11, 'Adventurer 1 ⚌¹'],
		[20, 'Adventurer 1 ⚌¹'],
		[21, 'Adventurer 2 ⚌²'],
		[500, 'Brigadier Platinum ✬'],
		[501, 'Brigadier Diamond ✪'],
		[600, 'Brigadier Diamond ✪'],
		[601, 'Hero '],
		[700, 'Hero '],
		[1000, 'Demigod'],
		[1001, DEFAULT_ROLE],
		[9999, DEFAULT_ROLE],
	];

	for (const [level, role] of expected) {
		assert.equal(getRole(level), role, `level ${level}`);
	}
});

test('every tier boundary returns the tier role', () => {
	for (const tier of ROLE_TIERS) {
		assert.equal(getRole(tier.max), tier.role, `max ${tier.max}`);
	}
});

test('NaN falls back to default role', () => {
	assert.equal(getRole(NaN), DEFAULT_ROLE);
});
