import test from 'node:test'
import assert from 'node:assert/strict'
import { canLevelUp, findLevel, growth, xpRange } from '../src/lib/levelling.js'

test('growth is a positive constant', () => {
	assert.equal(typeof growth, 'number')
	assert.ok(growth > 0 && Number.isFinite(growth))
})

test('xpRange rejects negative levels and returns a valid span', () => {
	assert.throws(() => xpRange(-1, 1), TypeError)
	assert.deepEqual(xpRange(0, 1), { min: 0, max: 1, xp: 1 })
	for (const level of [1, 2, 5, 10]) {
		const range = xpRange(level, 1)
		assert.ok(range.min <= range.max)
		assert.equal(range.xp, range.max - range.min)
	}
})

test('findLevel handles edge values', () => {
	assert.equal(findLevel(0, 1), -1)
	assert.equal(findLevel(-5, 1), -1)
	assert.equal(findLevel(Infinity, 1), Infinity)
	assert.ok(Number.isNaN(findLevel(NaN, 1)))
	assert.ok(findLevel(1000, 1) >= 0)
})

test('canLevelUp follows findLevel', () => {
	assert.equal(canLevelUp(-1, 100, 1), false)
	assert.equal(canLevelUp(0, 0, 1), false)
	assert.equal(canLevelUp(0, NaN, 1), false)
	assert.equal(canLevelUp(0, Infinity, 1), true)
	assert.equal(canLevelUp(0, 1000000, 1), true)
})
