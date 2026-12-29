import test from 'node:test'
import assert from 'node:assert/strict'
import { capitalize, formatBytes, isNumeric, pickRandom, randomInt } from '../src/lib/utils.js'

test('pickRandom returns a member or undefined for empty lists', () => {
	const list = ['a', 'b', 'c']
	for (let i = 0; i < 20; i++) assert.ok(list.includes(pickRandom(list)))
	assert.equal(pickRandom([]), undefined)
	assert.equal(pickRandom(null), undefined)
})

test('randomInt stays within the inclusive range', () => {
	for (let i = 0; i < 50; i++) {
		const value = randomInt(2, 5)
		assert.ok(value >= 2 && value <= 5)
		assert.equal(Number.isInteger(value), true)
	}
})

test('formatBytes formats readable sizes', () => {
	assert.equal(formatBytes(0), '0 Bytes')
	assert.equal(formatBytes(1024), '1 KB')
	assert.equal(formatBytes(1536), '1.5 KB')
	assert.equal(formatBytes(1024 * 1024), '1 MB')
})

test('capitalize only uppercases the first character', () => {
	assert.equal(capitalize('hello world'), 'Hello world')
	assert.equal(capitalize(''), '')
	assert.equal(capitalize(null), '')
})

test('isNumeric accepts numeric strings and rejects empty values', () => {
	assert.equal(isNumeric('12'), true)
	assert.equal(isNumeric(0), true)
	assert.equal(isNumeric('12abc'), true)
	assert.equal(isNumeric(''), false)
	assert.equal(isNumeric(null), false)
	assert.equal(isNumeric('abc'), false)
})
